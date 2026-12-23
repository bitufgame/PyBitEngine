#define PBE_PARTICLE_BUILD
#include "pbe_particle.h"
#include "pbe_mem.inc"
#include <math.h>
#include <float.h>

#define PBE_PARTICLE_LIMIT_EMITTERS  0u
#define PBE_PARTICLE_LIMIT_PARTICLES 1u

#define DEG2RAD 0.01745329251994329577f
#define TWO_PI  6.28318530717958647692f

typedef struct Emitter {
    int32_t id;
    float x, y;
    float cone_angle_rad;
    float cone_spread_rad;
    float speed_min, speed_max;
    float gx, gy;
    float size0, size1;
    float c0[4], c1[4];
    float life_min, life_max;
    float rate;
    float spawn_accum;
    uint32_t max_particles;
    uint32_t alive_count;
    int32_t z_index;
    uint8_t blend_mode;
    uint8_t material;
    uint8_t space;
    uint8_t emitting;
    uint16_t clip_id;
    uint16_t tag;
    uint64_t rng;
} Emitter;

typedef struct ParticleSoA {
    void *block;
    uint8_t is_vm;
    size_t bytes;
    uint32_t cap;
    float *x, *y, *vx, *vy;
    float *age, *life;
    float *size0, *size1;
    float *r0, *g0, *b0, *a0;
    float *r1, *g1, *b1, *a1;
    int32_t *emitter_idx;
    int32_t *z_index;
    uint16_t *clip_id;
    uint8_t *blend_mode;
    uint8_t *flags; /* bit 0 = unlit, bit 1 = hud */
} ParticleSoA;

static INIT_ONCE g_once = INIT_ONCE_STATIC_INIT;
static CRITICAL_SECTION g_lock;
static PbeNotifyFn g_notify;
static void *g_notify_ctx;
static int g_attached;
static LARGE_INTEGER g_qpc_freq;
static LARGE_INTEGER g_last_qpc;
static int g_clock_valid;

static Emitter *g_emitters;
static uint32_t g_emitter_count;
static uint32_t g_emitter_cap;
static ParticleSoA g_p;
static uint32_t g_p_count;

static uint32_t g_limit_emitters;
static uint32_t g_limit_particles;
static uint64_t g_peak_bytes;
static uint16_t g_active_tag;
static volatile LONG g_has_motion;

static BOOL CALLBACK ParticleInitOnce(PINIT_ONCE once, PVOID param, PVOID *ctx)
{
    (void)once; (void)param; (void)ctx;
    InitializeCriticalSection(&g_lock);
    QueryPerformanceFrequency(&g_qpc_freq);
    return TRUE;
}

static inline int EnsureLock(void)
{
    return InitOnceExecuteOnce(&g_once, ParticleInitOnce, NULL, NULL) != 0;
}

static inline uint64_t XorShift64(uint64_t *s)
{
    uint64_t x = *s;
    if (!x) x = 0x9E3779B97F4A7C15ULL;
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    *s = x;
    return x;
}

static inline float Rng01(uint64_t *s)
{
    return (float)(XorShift64(s) >> 40) * (1.0f / 16777216.0f);
}

static inline uint32_t PackRGBA8(float r, float g, float b, float a)
{
    int ri = (int)(r * 255.0f + 0.5f);
    int gi = (int)(g * 255.0f + 0.5f);
    int bi = (int)(b * 255.0f + 0.5f);
    int ai = (int)(a * 255.0f + 0.5f);
    if (ri < 0) ri = 0; else if (ri > 255) ri = 255;
    if (gi < 0) gi = 0; else if (gi > 255) gi = 255;
    if (bi < 0) bi = 0; else if (bi > 255) bi = 255;
    if (ai < 0) ai = 0; else if (ai > 255) ai = 255;
    return (uint32_t)ri | ((uint32_t)gi << 8) | ((uint32_t)bi << 16) | ((uint32_t)ai << 24);
}

static uint64_t CurrentBytesLocked(void)
{
    return (uint64_t)g_emitter_cap * sizeof(Emitter) + (uint64_t)g_p.bytes;
}

static void SyncMotionLocked(void)
{
    int m = (g_p_count > 0u);
    if (!m) {
        for (uint32_t i = 0; i < g_emitter_count; ++i) {
            if (g_emitters[i].emitting && g_emitters[i].rate > 0.0f) { m = 1; break; }
        }
    }
    InterlockedExchange(&g_has_motion, m);
}

static void NotifyWake(void)
{
    PbeNotifyFn fn = NULL;
    void *ctx = NULL;
    if (!EnsureLock()) return;
    EnterCriticalSection(&g_lock);
    fn = g_notify; ctx = g_notify_ctx;
    LeaveCriticalSection(&g_lock);
    if (fn) {
        (void)fn(ctx, PBE_NOTIFY_MOTION);
        (void)fn(ctx, PBE_NOTIFY_WAKE);
    }
}

static int ParticleSoABuild(uint32_t cap, ParticleSoA *out)
{
    size_t n = (size_t)cap, off = 0u;
    size_t o_x, o_y, o_vx, o_vy, o_age, o_life, o_s0, o_s1;
    size_t o_r0, o_g0, o_b0, o_a0, o_r1, o_g1, o_b1, o_a1;
    size_t o_ei, o_z, o_clip, o_blend, o_flags;
    memset(out, 0, sizeof(*out));
    if (!cap) return 1;
#define ADD(o, T) do { off = AlignSize(off, 16u); if (!off && cap) {} o = off; size_t sz; if (!CheckedMulSize(n, sizeof(T), &sz) || !CheckedAddSize(off, sz, &off)) return 0; } while (0)
    ADD(o_x, float); ADD(o_y, float); ADD(o_vx, float); ADD(o_vy, float);
    ADD(o_age, float); ADD(o_life, float); ADD(o_s0, float); ADD(o_s1, float);
    ADD(o_r0, float); ADD(o_g0, float); ADD(o_b0, float); ADD(o_a0, float);
    ADD(o_r1, float); ADD(o_g1, float); ADD(o_b1, float); ADD(o_a1, float);
    ADD(o_ei, int32_t); ADD(o_z, int32_t); ADD(o_clip, uint16_t);
    ADD(o_blend, uint8_t); ADD(o_flags, uint8_t);
#undef ADD
    uint8_t vm = 0u;
    void *blk = PbeMemAllocZero(off, &vm);
    if (!blk) return 0;
    uint8_t *b = (uint8_t *)blk;
    out->block = blk; out->is_vm = vm; out->bytes = off; out->cap = cap;
    out->x = (float *)(b + o_x); out->y = (float *)(b + o_y);
    out->vx = (float *)(b + o_vx); out->vy = (float *)(b + o_vy);
    out->age = (float *)(b + o_age); out->life = (float *)(b + o_life);
    out->size0 = (float *)(b + o_s0); out->size1 = (float *)(b + o_s1);
    out->r0 = (float *)(b + o_r0); out->g0 = (float *)(b + o_g0);
    out->b0 = (float *)(b + o_b0); out->a0 = (float *)(b + o_a0);
    out->r1 = (float *)(b + o_r1); out->g1 = (float *)(b + o_g1);
    out->b1 = (float *)(b + o_b1); out->a1 = (float *)(b + o_a1);
    out->emitter_idx = (int32_t *)(b + o_ei);
    out->z_index = (int32_t *)(b + o_z);
    out->clip_id = (uint16_t *)(b + o_clip);
    out->blend_mode = (uint8_t *)(b + o_blend);
    out->flags = (uint8_t *)(b + o_flags);
    return 1;
}

static int ParticleReserveLocked(uint32_t need)
{
    if (g_limit_particles && need > g_limit_particles) return 0;
    if (need <= g_p.cap) return 1;
    uint32_t cap = g_p.cap ? g_p.cap : 256u;
    while (cap < need) {
        if (cap > UINT32_MAX / 2u) { cap = need; break; }
        cap *= 2u;
    }
    if (g_limit_particles && cap > g_limit_particles) cap = g_limit_particles;
    ParticleSoA next;
    if (!ParticleSoABuild(cap, &next)) return 0;
    if (g_p_count) {
        size_t n = (size_t)g_p_count;
#define CP(f, T) memcpy(next.f, g_p.f, n * sizeof(T))
        CP(x, float); CP(y, float); CP(vx, float); CP(vy, float);
        CP(age, float); CP(life, float); CP(size0, float); CP(size1, float);
        CP(r0, float); CP(g0, float); CP(b0, float); CP(a0, float);
        CP(r1, float); CP(g1, float); CP(b1, float); CP(a1, float);
        CP(emitter_idx, int32_t); CP(z_index, int32_t); CP(clip_id, uint16_t);
        CP(blend_mode, uint8_t); CP(flags, uint8_t);
#undef CP
    }
    PbeMemFree(g_p.block, g_p.is_vm);
    g_p = next;
    uint64_t b = CurrentBytesLocked();
    if (b > g_peak_bytes) g_peak_bytes = b;
    return 1;
}

static void ParticleSwapRemoveLocked(uint32_t i)
{
    int32_t ei = g_p.emitter_idx[i];
    if (ei >= 0 && (uint32_t)ei < g_emitter_count && g_emitters[ei].alive_count)
        --g_emitters[ei].alive_count;
    uint32_t last = --g_p_count;
    if (i != last) {
#define MV(f) g_p.f[i] = g_p.f[last]
        MV(x); MV(y); MV(vx); MV(vy); MV(age); MV(life);
        MV(size0); MV(size1);
        MV(r0); MV(g0); MV(b0); MV(a0);
        MV(r1); MV(g1); MV(b1); MV(a1);
        MV(emitter_idx); MV(z_index); MV(clip_id); MV(blend_mode); MV(flags);
#undef MV
    }
}

static void SpawnOneLocked(uint32_t eidx)
{
    Emitter *e = &g_emitters[eidx];
    if (e->max_particles && e->alive_count >= e->max_particles) return;
    if (g_limit_particles && g_p_count >= g_limit_particles) return;
    if (!ParticleReserveLocked(g_p_count + 1u)) return;
    uint32_t i = g_p_count++;
    float a = e->cone_angle_rad + (Rng01(&e->rng) - 0.5f) * e->cone_spread_rad;
    float sp = e->speed_min + Rng01(&e->rng) * (e->speed_max - e->speed_min);
    float lf = e->life_min + Rng01(&e->rng) * (e->life_max - e->life_min);
    if (lf < 0.01f) lf = 0.01f;
    g_p.x[i] = e->x; g_p.y[i] = e->y;
    g_p.vx[i] = cosf(a) * sp; g_p.vy[i] = sinf(a) * sp;
    g_p.age[i] = 0.0f; g_p.life[i] = lf;
    g_p.size0[i] = e->size0; g_p.size1[i] = e->size1;
    g_p.r0[i] = e->c0[0]; g_p.g0[i] = e->c0[1]; g_p.b0[i] = e->c0[2]; g_p.a0[i] = e->c0[3];
    g_p.r1[i] = e->c1[0]; g_p.g1[i] = e->c1[1]; g_p.b1[i] = e->c1[2]; g_p.a1[i] = e->c1[3];
    g_p.emitter_idx[i] = (int32_t)eidx;
    g_p.z_index[i] = e->z_index;
    g_p.clip_id[i] = e->clip_id;
    g_p.blend_mode[i] = e->blend_mode;
    g_p.flags[i] = (uint8_t)((e->material ? 1u : 0u) | (e->space ? 2u : 0u));
    ++e->alive_count;
}

static int FindEmitterLocked(int32_t id)
{
    for (uint32_t i = 0; i < g_emitter_count; ++i)
        if (g_emitters[i].id == id) return (int)i;
    return -1;
}

static void RemoveEmitterAtLocked(uint32_t idx)
{
    for (uint32_t i = 0; i < g_p_count; ) {
        if (g_p.emitter_idx[i] == (int32_t)idx) { ParticleSwapRemoveLocked(i); continue; }
        ++i;
    }
    uint32_t last = --g_emitter_count;
    if (idx != last) {
        g_emitters[idx] = g_emitters[last];
        for (uint32_t i = 0; i < g_p_count; ++i)
            if (g_p.emitter_idx[i] == (int32_t)last) g_p.emitter_idx[i] = (int32_t)idx;
    }
}

int PbeParticleOpen(PbeNotifyFn fn, void *ctx)
{
    if (!EnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    g_notify = fn;
    g_notify_ctx = ctx;
    g_attached = 1;
    g_clock_valid = 0;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

void PbeParticleClose(void)
{
    if (!EnsureLock()) return;
    EnterCriticalSection(&g_lock);
    g_attached = 0;
    g_notify = NULL;
    g_notify_ctx = NULL;
    free(g_emitters); g_emitters = NULL;
    g_emitter_count = g_emitter_cap = 0u;
    PbeMemFree(g_p.block, g_p.is_vm);
    memset(&g_p, 0, sizeof(g_p));
    g_p_count = 0u;
    InterlockedExchange(&g_has_motion, 0);
    g_clock_valid = 0;
    LeaveCriticalSection(&g_lock);
}

int PbeParticleHasMotion(void)
{
    return InterlockedCompareExchange(&g_has_motion, 0, 0) != 0;
}

void PbeParticleResetClock(void)
{
    if (!EnsureLock()) return;
    EnterCriticalSection(&g_lock);
    QueryPerformanceCounter(&g_last_qpc);
    g_clock_valid = 1;
    LeaveCriticalSection(&g_lock);
}

int PbeParticleMotionStepDt(double dt_in)
{
    if (!EnsureLock() || !g_attached) return 0;
    if (!(dt_in > 0.0)) return 0;
    float dt = (float)(dt_in > 0.25 ? 0.25 : dt_in);
    int changed = 0;
    EnterCriticalSection(&g_lock);
    /* Integrate existing particles */
    for (uint32_t i = 0; i < g_p_count; ) {
        g_p.age[i] += dt;
        if (g_p.age[i] >= g_p.life[i]) {
            ParticleSwapRemoveLocked(i);
            changed = 1;
            continue;
        }
        int32_t ei = g_p.emitter_idx[i];
        if (ei >= 0 && (uint32_t)ei < g_emitter_count) {
            g_p.vx[i] += g_emitters[ei].gx * dt;
            g_p.vy[i] += g_emitters[ei].gy * dt;
        }
        g_p.x[i] += g_p.vx[i] * dt;
        g_p.y[i] += g_p.vy[i] * dt;
        changed = 1;
        ++i;
    }
    /* Spawn new particles */
    for (uint32_t e = 0; e < g_emitter_count; ++e) {
        Emitter *em = &g_emitters[e];
        if (!em->emitting || !(em->rate > 0.0f)) continue;
        em->spawn_accum += em->rate * dt;
        int n = (int)em->spawn_accum;
        if (n > 0) {
            if (n > 4096) n = 4096;
            em->spawn_accum -= (float)n;
            for (int k = 0; k < n; ++k) SpawnOneLocked(e);
            changed = 1;
        }
    }
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    return changed;
}

int PbeParticleMotionStep(void)
{
    LARGE_INTEGER now;
    double dt;
    if (!EnsureLock() || !g_attached) return 0;
    QueryPerformanceCounter(&now);
    EnterCriticalSection(&g_lock);
    if (!g_clock_valid || g_qpc_freq.QuadPart <= 0) {
        g_last_qpc = now;
        g_clock_valid = 1;
        LeaveCriticalSection(&g_lock);
        return 0;
    }
    dt = (double)(now.QuadPart - g_last_qpc.QuadPart) / (double)g_qpc_freq.QuadPart;
    g_last_qpc = now;
    LeaveCriticalSection(&g_lock);
    return PbeParticleMotionStepDt(dt);
}

UINT32 PbeParticleBuildGpuQuads(PbeParticleGpuQuad *out, UINT32 cap,
                                int32_t *out_z, uint8_t *out_blend,
                                uint16_t *out_clip, UINT32 *out_total)
{
    UINT32 written = 0u;
    if (out_total) *out_total = 0u;
    if (!EnsureLock()) return 0u;
    EnterCriticalSection(&g_lock);
    if (out_total) *out_total = g_p_count;
    if (out && cap) {
        uint32_t n = g_p_count < cap ? g_p_count : cap;
        for (uint32_t i = 0; i < n; ++i) {
            float t = g_p.life[i] > 0.0f ? (g_p.age[i] / g_p.life[i]) : 1.0f;
            if (t < 0.0f) t = 0.0f; else if (t > 1.0f) t = 1.0f;
            float inv = 1.0f - t;
            float sz = g_p.size0[i] * inv + g_p.size1[i] * t;
            float r = g_p.r0[i] * inv + g_p.r1[i] * t;
            float g = g_p.g0[i] * inv + g_p.g1[i] * t;
            float b = g_p.b0[i] * inv + g_p.b1[i] * t;
            float a = g_p.a0[i] * inv + g_p.a1[i] * t;
            out[i].x = g_p.x[i] - sz * 0.5f;
            out[i].y = g_p.y[i] - sz * 0.5f;
            out[i].w = sz;
            out[i].h = sz;
            out[i].rgba8 = PackRGBA8(r, g, b, a);
            out[i].corner_radius = 0.0f;
            out[i].flags = ((g_p.flags[i] & 1u) ? PBE_RECT_GPU_UNLIT : 0u) |
                           ((g_p.flags[i] & 2u) ? PBE_RECT_GPU_HUD : 0u);
            if (out_z) out_z[i] = g_p.z_index[i];
            if (out_blend) out_blend[i] = g_p.blend_mode[i];
            if (out_clip) out_clip[i] = g_p.clip_id[i];
        }
        written = n;
    }
    LeaveCriticalSection(&g_lock);
    return written;
}

int ParticleEmitterCreate(int32_t id, float x, float y, uint32_t max_particles)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(x) || !isfinite(y)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    if (FindEmitterLocked(id) >= 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_DUPLICATE_ID; }
    if (g_limit_emitters && g_emitter_count >= g_limit_emitters) {
        LeaveCriticalSection(&g_lock); return PBE_ERR_OUT_OF_MEMORY;
    }
    if (g_emitter_count == g_emitter_cap) {
        uint32_t nc = g_emitter_cap ? g_emitter_cap * 2u : 16u;
        Emitter *nx = (Emitter *)realloc(g_emitters, (size_t)nc * sizeof(Emitter));
        if (!nx) { LeaveCriticalSection(&g_lock); return PBE_ERR_OUT_OF_MEMORY; }
        g_emitters = nx; g_emitter_cap = nc;
    }
    Emitter *e = &g_emitters[g_emitter_count++];
    memset(e, 0, sizeof(*e));
    e->id = id; e->x = x; e->y = y;
    e->cone_angle_rad = -1.57079632679f; /* up */
    e->cone_spread_rad = TWO_PI;
    e->speed_min = 40.0f; e->speed_max = 120.0f;
    e->size0 = 6.0f; e->size1 = 2.0f;
    e->c0[0] = 1.0f; e->c0[1] = 0.8f; e->c0[2] = 0.3f; e->c0[3] = 1.0f;
    e->c1[0] = 1.0f; e->c1[1] = 0.2f; e->c1[2] = 0.0f; e->c1[3] = 0.0f;
    e->life_min = 0.4f; e->life_max = 1.0f;
    e->rate = 60.0f;
    e->max_particles = max_particles ? max_particles : 1024u;
    e->material = PBE_MATERIAL_UNLIT;
    e->tag = g_active_tag;
    e->rng = ((uint64_t)(uint32_t)id * 6364136223846793005ULL) ^ 0xA5A5A5A5ULL;
    uint64_t b = CurrentBytesLocked();
    if (b > g_peak_bytes) g_peak_bytes = b;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterConfig(int32_t id, float cone_angle_deg, float cone_spread_deg,
                          float speed_min, float speed_max,
                          float life_min, float life_max, float rate)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(cone_angle_deg) || !isfinite(cone_spread_deg) ||
        !isfinite(speed_min) || !isfinite(speed_max) || speed_min < 0.0f || speed_max < speed_min ||
        !isfinite(life_min) || !isfinite(life_max) || life_min <= 0.0f || life_max < life_min ||
        !isfinite(rate) || rate < 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    Emitter *e = &g_emitters[idx];
    e->cone_angle_rad = cone_angle_deg * DEG2RAD;
    e->cone_spread_rad = cone_spread_deg * DEG2RAD;
    e->speed_min = speed_min; e->speed_max = speed_max;
    e->life_min = life_min; e->life_max = life_max;
    e->rate = rate;
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterColor(int32_t id,
                         float r0, float g0, float b0, float a0,
                         float r1, float g1, float b1, float a1)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    Emitter *e = &g_emitters[idx];
    e->c0[0] = r0; e->c0[1] = g0; e->c0[2] = b0; e->c0[3] = a0;
    e->c1[0] = r1; e->c1[1] = g1; e->c1[2] = b1; e->c1[3] = a1;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterSize(int32_t id, float size0, float size1)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(size0) || !isfinite(size1) || size0 < 0.0f || size1 < 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].size0 = size0;
    g_emitters[idx].size1 = size1;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterGravity(int32_t id, float gx, float gy)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(gx) || !isfinite(gy)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].gx = gx;
    g_emitters[idx].gy = gy;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterMove(int32_t id, float x, float y)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(x) || !isfinite(y)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].x = x;
    g_emitters[idx].y = y;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterStart(int32_t id)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].emitting = 1u;
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    NotifyWake();
    return PBE_OK;
}

int ParticleEmitterStop(int32_t id)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].emitting = 0u;
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterBurst(int32_t id, uint32_t count)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    uint32_t before = g_p_count;
    for (uint32_t k = 0; k < count; ++k) SpawnOneLocked((uint32_t)idx);
    uint32_t spawned = g_p_count - before;
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    if (spawned) NotifyWake();
    return (int)spawned;
}

int ParticleEmitterBlend(int32_t id, uint32_t blend_mode)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (blend_mode >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].blend_mode = (uint8_t)blend_mode;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterClip(int32_t id, uint32_t clip_id)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].clip_id = (uint16_t)clip_id;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterZ(int32_t id, int32_t z)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].z_index = z;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterMaterial(int32_t id, uint32_t material)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (material > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].material = (uint8_t)material;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterSpace(int32_t id, uint32_t space)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    if (space > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    g_emitters[idx].space = (uint8_t)space;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleEmitterRemove(int32_t id)
{
    if (!EnsureLock() || !g_attached) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_lock);
    int idx = FindEmitterLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    RemoveEmitterAtLocked((uint32_t)idx);
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    NotifyWake();
    return PBE_OK;
}

uint32_t ParticleCount(void)
{
    if (!EnsureLock()) return 0u;
    EnterCriticalSection(&g_lock);
    uint32_t n = g_p_count;
    LeaveCriticalSection(&g_lock);
    return n;
}

uint32_t ParticleEmitterCount(void)
{
    if (!EnsureLock()) return 0u;
    EnterCriticalSection(&g_lock);
    uint32_t n = g_emitter_count;
    LeaveCriticalSection(&g_lock);
    return n;
}

int ParticleClearAll(void)
{
    if (!EnsureLock()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    g_emitter_count = 0u;
    g_p_count = 0u;
    InterlockedExchange(&g_has_motion, 0);
    LeaveCriticalSection(&g_lock);
    NotifyWake();
    return PBE_OK;
}

int ParticleMemoryTrim(void)
{
    if (!EnsureLock()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    if (!g_emitter_count) {
        free(g_emitters); g_emitters = NULL; g_emitter_cap = 0u;
    } else if (g_emitter_count < g_emitter_cap) {
        uint32_t nc = NextPowerOfTwo(g_emitter_count < 16u ? 16u : g_emitter_count);
        if (nc && nc < g_emitter_cap) {
            Emitter *nx = (Emitter *)realloc(g_emitters, (size_t)nc * sizeof(Emitter));
            if (nx) { g_emitters = nx; g_emitter_cap = nc; }
        }
    }
    if (!g_p_count) {
        PbeMemFree(g_p.block, g_p.is_vm);
        memset(&g_p, 0, sizeof(g_p));
    } else {
        uint32_t target = NextPowerOfTwo(g_p_count < 64u ? 64u : g_p_count);
        if (target && target < g_p.cap) {
            ParticleSoA next;
            if (ParticleSoABuild(target, &next)) {
                size_t n = (size_t)g_p_count;
#define CP(f, T) memcpy(next.f, g_p.f, n * sizeof(T))
                CP(x, float); CP(y, float); CP(vx, float); CP(vy, float);
                CP(age, float); CP(life, float); CP(size0, float); CP(size1, float);
                CP(r0, float); CP(g0, float); CP(b0, float); CP(a0, float);
                CP(r1, float); CP(g1, float); CP(b1, float); CP(a1, float);
                CP(emitter_idx, int32_t); CP(z_index, int32_t); CP(clip_id, uint16_t);
                CP(blend_mode, uint8_t); CP(flags, uint8_t);
#undef CP
                PbeMemFree(g_p.block, g_p.is_vm);
                g_p = next;
            }
        }
    }
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleReserve(uint32_t emitters, uint32_t particles)
{
    if (!EnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (emitters > g_emitter_cap) {
        if (g_limit_emitters && emitters > g_limit_emitters) {
            LeaveCriticalSection(&g_lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        Emitter *nx = (Emitter *)realloc(g_emitters, (size_t)emitters * sizeof(Emitter));
        if (!nx) { LeaveCriticalSection(&g_lock); return PBE_ERR_OUT_OF_MEMORY; }
        g_emitters = nx; g_emitter_cap = emitters;
    }
    if (particles && !ParticleReserveLocked(particles)) {
        LeaveCriticalSection(&g_lock); return PBE_ERR_OUT_OF_MEMORY;
    }
    uint64_t b = CurrentBytesLocked();
    if (b > g_peak_bytes) g_peak_bytes = b;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int ParticleSetLimit(uint32_t kind, uint64_t value)
{
    if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_PARTICLE_LIMIT_EMITTERS: g_limit_emitters = (uint32_t)value; return PBE_OK;
    case PBE_PARTICLE_LIMIT_PARTICLES: g_limit_particles = (uint32_t)value; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int ParticleGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_PARTICLE_LIMIT_EMITTERS: *out_value = g_limit_emitters; return PBE_OK;
    case PBE_PARTICLE_LIMIT_PARTICLES: *out_value = g_limit_particles; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int ParticleMemoryStats(uint64_t *out8)
{
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!EnsureLock()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    uint64_t bytes = CurrentBytesLocked();
    if (bytes > g_peak_bytes) g_peak_bytes = bytes;
    uint64_t flags = (g_p.is_vm ? 1u : 0u) | (g_attached ? 2u : 0u);
    out8[0] = bytes;
    out8[1] = g_p.is_vm ? (uint64_t)g_p.bytes : 0u;
    out8[2] = (uint64_t)g_p.cap;
    out8[3] = (uint64_t)g_p_count;
    out8[4] = (uint64_t)g_emitter_cap;
    out8[5] = (uint64_t)g_emitter_count;
    out8[6] = (uint64_t)g_limit_particles;
    out8[7] = flags;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

uint64_t ParticleMemoryPeakBytes(void)
{
    if (!EnsureLock()) return g_peak_bytes;
    EnterCriticalSection(&g_lock);
    uint64_t cur = CurrentBytesLocked();
    if (cur > g_peak_bytes) g_peak_bytes = cur;
    uint64_t peak = g_peak_bytes;
    LeaveCriticalSection(&g_lock);
    return peak;
}

int ParticleSetActiveTag(uint16_t tag)
{
    if (!EnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    g_active_tag = tag;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

uint16_t ParticleGetActiveTag(void)
{
    return g_active_tag;
}

int ParticleFreeTag(uint16_t tag)
{
    int removed = 0;
    if (!tag || !EnsureLock()) return 0;
    EnterCriticalSection(&g_lock);
    for (uint32_t i = g_emitter_count; i > 0u; --i) {
        if (g_emitters[i - 1u].tag == tag) {
            RemoveEmitterAtLocked(i - 1u);
            ++removed;
        }
    }
    SyncMotionLocked();
    LeaveCriticalSection(&g_lock);
    if (removed) NotifyWake();
    return removed;
}
