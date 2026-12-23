/*
 * pbe_line.c - scena nativa delle linee e curve 2D (segmenti, Bezier
 * quadratiche/cubiche, percorsi multi-segmento e chiusi).
 *
 * Architettura identica a Rect, Text e Sprite:
 *  - memoria SoA, hash ID -> slot con corsia diretta O(1), lista libera,
 *    render order ordinato per z_index, pool condiviso di vertici GPU
 *    PbeLineGpuVertex letto direttamente da pbe_dx12.dll sotto lock;
 *  - tessellazione adattiva scale-aware senza limiti artificiali di 16384 px,
 *    32M px, 2048 segmenti o 4096 px di spessore (limitata solo da budget
 *    sicuri di memoria e GPU);
 *  - geometria unificata per rendering antialiasato, hit test, intersezioni
 *    precise (Line, Rect, Text SDF, Sprite/GIF alpha), contorni d'ombra
 *    (inclusi fori) e collider nativi senza polling Python.
 *
 * Build: eseguire Cfiles/build_all.sh da MSYS2 UCRT64.
 */
#define PBE_LINE_BUILD
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <float.h>
#include <limits.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "pbe_scene.h"
#include "pbe_world.h"
#include "pbe_mem.inc"
#include "pbe_anim_ext.inc"

static PbeAnimExtTable g_anim_ext;

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

#define LINE_MAX_MITER_LIMIT   1000.0f
#define LINE_MIN_TOLERANCE     0.001f
#define LINE_MAX_TOLERANCE     64.0f
#define LINE_MAX_DASH_PATTERN  256u
#define LINE_MAX_GRADIENT_STOPS 256u
#define LINE_CHUNK_TRIS        16u
#define LINE_MAX_CURVE_DEPTH   18u
#define PBE_LINE_LIMIT_SLOTS          0u
#define PBE_LINE_LIMIT_VERTICES       1u
#define PBE_LINE_LIMIT_POLY_POINTS    2u
#define PBE_LINE_LIMIT_CURVE_DEPTH    3u
#define PBE_LINE_LIMIT_GRADIENT_STOPS 4u
#define PBE_LINE_LIMIT_DASH_SEGMENTS  5u
static uint32_t g_limit_slots;
static uint32_t g_limit_vertices = PBE_LINE_MAX_VERTICES;
static uint32_t g_limit_poly_points = PBE_LINE_MAX_POLY_POINTS;
static uint32_t g_limit_curve_depth = LINE_MAX_CURVE_DEPTH;
static uint32_t g_limit_gradient_stops;
static uint32_t g_limit_dash_segments;
static uint8_t g_line_block_vm;
static size_t g_line_block_bytes;
static uint8_t g_line_vtx_vm;
static uint64_t g_line_peak_bytes;
static uint16_t g_line_active_tag;
static uint16_t *g_line_tags;
static UINT32 g_line_tags_cap;
static uint64_t LineCurrentBytesLocked(void);
static void ColClearAll(void);
static inline uint32_t LineLimitVertices(void)
{ return g_limit_vertices ? g_limit_vertices : (UINT32_MAX / 2u); }
static inline uint32_t LineLimitPolyPoints(void)
{ return g_limit_poly_points ? g_limit_poly_points : (UINT32_MAX / 2u); }
#define PBE_BATCH_STAGGER      0x01u

typedef struct LineGradStop {
    float t;
    float r, g, b, a;
} LineGradStop;

typedef struct LinePathPt {
    float x, y;
    float t; /* posizione normalizzata lungo l'intero percorso [0, 1] */
} LinePathPt;

typedef struct LineSubpath {
    uint32_t start;
    uint32_t count;
    uint8_t closed;
} LineSubpath;

typedef struct LineSlotData {
    uint64_t gen;

    /* Percorso parametrico originale (coordinate path-space) */
    uint8_t *seg_types;
    uint32_t seg_count;
    float *seg_coords;
    uint32_t coord_count;
    uint8_t path_closed;

    /* Parametri stile e tolleranza */
    float width;
    uint8_t cap;
    uint8_t join;
    float miter_limit;
    float tolerance;

    /* Gradiente e tratteggio opzionali */
    LineGradStop *grad_stops;
    uint32_t grad_count;
    float *dash_pattern;
    uint32_t dash_count;
    float dash_offset;

    /* Bounds locali (a scale 1,1 prima della rotazione) e trasformazioni */
    float local_bx, local_by, local_bw, local_bh;
    float local_cx, local_cy;
    float world_cx, world_cy;
    float scale_x, scale_y;
    float world_aabb[4];

    /* Geometria mondo per hit test / collisioni / contorni */
    float *core_tris;     /* 6 float per triangolo */
    uint32_t tri_count;
    float *chunk_aabbs;   /* 4 float per blocco di LINE_CHUNK_TRIS triangoli */
    uint32_t chunk_count;
    float *outline_xy;    /* 2 float per vertice contorno */
    uint32_t outline_vtx_count;
    uint32_t *outline_counts;
    uint32_t outline_contour_count;
} LineSlotData;

#define LINE_SOA(X) \
    X(int32_t,  ids) \
    X(float,    x)  X(float, y)  X(float, w)  X(float, h)  X(float, rotation) \
    X(int32_t,  z_index) \
    X(float,    r)  X(float, g)  X(float, b)  X(float, a) \
    X(uint32_t, rgba8) \
    X(uint8_t,  material) \
    X(uint8_t,  live) \
    X(float,    vx) X(float, vy) \
    X(float,    sw) X(float, sh) \
    X(float,    alpha_target) X(float, alpha_speed) \
    X(float,    path_x) X(float, path_y) X(float, path_speed) \
    X(int32_t,  path_target_id) \
    X(uint32_t, path_mask) \
    X(uint8_t,  path_mode) \
    X(float *,  col_data) \
    X(float,    col_interval) X(float, col_timer) \
    X(uint32_t, col_count) X(uint32_t, col_index) \
    X(uint8_t,  anim) \
    X(int32_t,  free_next) \
    X(int32_t,  order_pos) \
    X(int32_t,  moving_pos) \
    X(uint32_t, vtx_first) \
    X(uint32_t, vtx_count) \
    X(uint32_t, vtx_cap)

typedef struct LineMem {
    void *block;
#define X(type, name) type *name;
    LINE_SOA(X)
#undef X
} LineMem;

static PbeLineScene g_ln;
static LineMem M;
static LineSlotData *g_data;
static UINT32 g_capacity;
static int32_t g_free_top = EMPTY_SLOT;
static UINT32 g_free_count;

static int32_t *g_hash_block, *g_hash_ids, *g_hash_slots;
static UINT32 g_hash_capacity, g_hash_count;
static int g_direct;
static int64_t g_direct_base;

static UINT32 g_render_capacity;
static UINT32 *g_moving_slots;
static UINT32 g_moving_capacity;
static uint64_t g_next_gen = 1u;
static int g_z_order_dirty;
static uint32_t g_random_state;
static int32_t *g_bslots;
static UINT32 g_bslots_cap;

/* Collisioni native (pbe_collide.inc, incluso a fine file) */
static void ColOpen(void);
static void ColClose(void);
static void ColCheck(void);
static void WidgetColOpen(void);
static void WidgetColClose(void);
static void WidgetColCheck(void);
static void WidgetColForgetLine(int32_t line_id);

static inline int IsAttached(void)
{
    return InterlockedCompareExchange(&g_ln.attached, 0, 0) != 0;
}

static inline int Notify(unsigned what)
{
    PbeNotifyFn fn = g_ln.notify;
    return fn ? fn(g_ln.notify_ctx, what) : 1;
}

static inline int FiniteF(float v) { return isfinite(v); }

static inline uint32_t ColorByte(float v)
{
    if (!(v > 0.0f)) return 0u;
    if (v >= 1.0f) return 255u;
    return (uint32_t)(v * 255.0f + 0.5f);
}

static inline uint32_t PackRGBA8(float r, float g, float b, float a)
{
    return ColorByte(r) | (ColorByte(g) << 8) |
           (ColorByte(b) << 16) | (ColorByte(a) << 24);
}

static int ValidColor01(float v) { return isfinite(v) && v >= 0.0f && v <= 1.0f; }

/* ------------------------------------------------------------------------- */
/* Hash ID -> slot (con corsia diretta O(1) per ID contigui)                */
/* ------------------------------------------------------------------------- */
static uint32_t HashMix(int32_t id)
{
    uint32_t h = (uint32_t)id;
    h ^= h >> 16; h *= 0x7FEB352Du;
    h ^= h >> 15; h *= 0x846CA68Bu;
    h ^= h >> 16;
    return h;
}

static int32_t HashFindEntry(int32_t id)
{
    UINT32 mask, index, probes;
    if (!g_hash_capacity) return EMPTY_SLOT;
    mask = g_hash_capacity - 1u;
    index = HashMix(id) & mask;
    for (probes = 0; probes < g_hash_capacity; ++probes) {
        if (g_hash_slots[index] == EMPTY_SLOT) return EMPTY_SLOT;
        if (g_hash_ids[index] == id) return (int32_t)index;
        index = (index + 1u) & mask;
    }
    return EMPTY_SLOT;
}

static int32_t HashFindSlot(int32_t id)
{
    int32_t found;
    if (g_direct) {
        int64_t slot = (int64_t)id - g_direct_base;
        if (slot < 0 || (uint64_t)slot >= g_ln.used) return EMPTY_SLOT;
        if (!M.live[(UINT32)slot] || M.ids[(UINT32)slot] != id) return EMPTY_SLOT;
        return (int32_t)slot;
    }
    found = HashFindEntry(id);
    return found == EMPTY_SLOT ? EMPTY_SLOT : g_hash_slots[found];
}

static int HashResize(UINT32 new_cap)
{
    size_t ids_bytes, slots_bytes;
    int32_t *block, *nids, *nslots;
    UINT32 mask;
    if (new_cap < MIN_CAPACITY) new_cap = MIN_CAPACITY;
    if (!CheckedMulSize((size_t)new_cap, sizeof(int32_t), &ids_bytes) ||
        !CheckedAddSize(ids_bytes, ids_bytes, &slots_bytes))
        return 0;
    block = (int32_t *)malloc(slots_bytes);
    if (!block) return 0;
    nids = block;
    nslots = block + new_cap;
    memset(nslots, 0xFF, ids_bytes);
    mask = new_cap - 1u;
    for (UINT32 i = 0; i < g_ln.used; ++i) {
        UINT32 idx;
        if (!M.live[i]) continue;
        idx = HashMix(M.ids[i]) & mask;
        while (nslots[idx] != EMPTY_SLOT) idx = (idx + 1u) & mask;
        nids[idx] = M.ids[i];
        nslots[idx] = (int32_t)i;
    }
    free(g_hash_block);
    g_hash_block = block;
    g_hash_ids = nids;
    g_hash_slots = nslots;
    g_hash_capacity = new_cap;
    return 1;
}

static int HashEnsureForInsert(void)
{
    UINT32 need;
    if (g_direct) return 1;
    if (g_hash_count + 1u <= g_hash_capacity / 2u) return 1;
    need = g_hash_capacity ? g_hash_capacity * 2u : MIN_CAPACITY;
    while (need <= (g_ln.count + 1u) * 2u) {
        if (need > UINT32_MAX / 2u) return 0;
        need *= 2u;
    }
    return HashResize(need);
}

static int HashInsert(int32_t id, int32_t slot)
{
    UINT32 mask, index, probes;
    if (g_ln.count == 1u) {
        g_direct = 1;
        g_direct_base = (int64_t)id - (int64_t)slot;
        g_hash_count = 0;
        return 1;
    }
    if (g_direct) {
        UINT32 capacity;
        if ((int64_t)id - (int64_t)slot == g_direct_base) return 1;
        capacity = NextPowerOfTwo(g_ln.count * 2u + 2u);
        if (!capacity || !HashResize(capacity)) return 0;
        g_hash_count = g_ln.count;
        g_direct = 0;
        return 1;
    }
    if (!g_hash_capacity || g_hash_count >= g_hash_capacity / 2u) return 0;
    mask = g_hash_capacity - 1u;
    index = HashMix(id) & mask;
    for (probes = 0; probes < g_hash_capacity; ++probes) {
        if (g_hash_slots[index] == EMPTY_SLOT) {
            g_hash_ids[index] = id;
            g_hash_slots[index] = slot;
            ++g_hash_count;
            return 1;
        }
        index = (index + 1u) & mask;
    }
    return 0;
}

static void HashRemove(int32_t id)
{
    int32_t found;
    UINT32 mask, hole, scan;
    if (g_direct) return;
    found = HashFindEntry(id);
    if (found == EMPTY_SLOT) return;
    if (g_hash_count) --g_hash_count;
    mask = g_hash_capacity - 1u;
    hole = (UINT32)found;
    scan = (hole + 1u) & mask;
    while (g_hash_slots[scan] != EMPTY_SLOT) {
        UINT32 home = HashMix(g_hash_ids[scan]) & mask;
        if (((scan - home) & mask) >= ((hole - home) & mask)) {
            g_hash_ids[hole] = g_hash_ids[scan];
            g_hash_slots[hole] = g_hash_slots[scan];
            hole = scan;
        }
        scan = (scan + 1u) & mask;
    }
    g_hash_slots[hole] = EMPTY_SLOT;
}

/* ------------------------------------------------------------------------- */
/* Memoria SoA, vertex pool e render order                                   */
/* ------------------------------------------------------------------------- */
static void SlotDataFree(LineSlotData *d)
{
    if (!d) return;
    free(d->seg_types);
    free(d->seg_coords);
    free(d->grad_stops);
    free(d->dash_pattern);
    free(d->core_tris);
    free(d->chunk_aabbs);
    free(d->outline_xy);
    free(d->outline_counts);
    memset(d, 0, sizeof(*d));
}

static void PublishPointers(void)
{
    g_ln.x = M.x; g_ln.y = M.y; g_ln.w = M.w; g_ln.h = M.h;
    g_ln.rotation = M.rotation;
    g_ln.z_index = M.z_index;
    g_ln.r = M.r; g_ln.g = M.g; g_ln.b = M.b; g_ln.a = M.a;
    g_ln.rgba8 = M.rgba8;
    g_ln.material = M.material;
    g_ln.live = M.live;
    g_ln.order_pos = M.order_pos;
    g_ln.vtx_first = M.vtx_first;
    g_ln.vtx_count = M.vtx_count;
}

static int LineMemBuild(UINT32 capacity, LineMem *m,
                        uint8_t *out_vm, size_t *out_bytes)
{
    size_t total = 0, bytes, offsets[48];
    unsigned n = 0;
    memset(m, 0, sizeof(*m));
#define X(type, name) \
    do { size_t arr_align = _Alignof(type) < 64u ? 64u : _Alignof(type); \
         size_t aligned = AlignSize(total, arr_align); \
         if (total && !aligned) return 0; \
         total = aligned; offsets[n++] = total; \
         if (!CheckedMulSize((size_t)capacity, sizeof(type), &bytes) || \
             !CheckedAddSize(total, bytes, &total)) return 0; } while (0);
    LINE_SOA(X)
#undef X
    m->block = PbeMemAllocZero(total, out_vm);
    if (!m->block) return 0;
    if (out_bytes) *out_bytes = total;
    n = 0;
#define X(type, name) m->name = (type *)((uint8_t *)m->block + offsets[n++]);
    LINE_SOA(X)
#undef X
    memset(m->free_next, 0xFF, (size_t)capacity * sizeof(int32_t));
    memset(m->order_pos, 0xFF, (size_t)capacity * sizeof(int32_t));
    memset(m->moving_pos, 0xFF, (size_t)capacity * sizeof(int32_t));
    return 1;
}

static int LineEnsureTagsLocked(UINT32 need)
{
    if (!g_line_active_tag && !g_line_tags) return 1;
    if (need <= g_line_tags_cap) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_line_tags, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_line_tags_cap, 0, (size_t)(cap - g_line_tags_cap) * sizeof(uint16_t));
    g_line_tags = nx;
    g_line_tags_cap = cap;
    return 1;
}

static int LineEnsureBlendLocked(UINT32 need)
{
    if (need <= g_ln.blend_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint8_t *nx = (uint8_t *)realloc(g_ln.blend_mode, (size_t)cap * sizeof(uint8_t));
    if (!nx) return 0;
    memset(nx + g_ln.blend_capacity, 0, (size_t)(cap - g_ln.blend_capacity) * sizeof(uint8_t));
    g_ln.blend_mode = nx;
    g_ln.blend_capacity = cap;
    return 1;
}

static int LineEnsureClipLocked(UINT32 need)
{
    if (need <= g_ln.clip_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_ln.clip_id, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_ln.clip_capacity, 0, (size_t)(cap - g_ln.clip_capacity) * sizeof(uint16_t));
    g_ln.clip_id = nx;
    g_ln.clip_capacity = cap;
    return 1;
}

static int SlotsEnsureCapacity(UINT32 required)
{
    LineMem next;
    LineSlotData *ndata;
    UINT32 new_capacity;
    uint8_t new_vm = 0u;
    size_t new_bytes = 0u;
    if (g_limit_slots && required > g_limit_slots) return 0;
    if (required <= g_capacity) return 1;
    new_capacity = NextPowerOfTwo(required);
    if (!new_capacity) return 0;
    if (g_limit_slots && new_capacity > g_limit_slots) new_capacity = g_limit_slots;
    if (!LineMemBuild(new_capacity, &next, &new_vm, &new_bytes)) return 0;
    ndata = (LineSlotData *)calloc(new_capacity, sizeof(LineSlotData));
    if (!ndata) { PbeMemFree(next.block, new_vm); return 0; }
    if (g_ln.used) {
#define X(type, name) memcpy(next.name, M.name, (size_t)g_ln.used * sizeof(type));
        LINE_SOA(X)
#undef X
        memcpy(ndata, g_data, (size_t)g_ln.used * sizeof(LineSlotData));
    }
    if (g_ln.extrude) {
        PbeExtrude *ne = (PbeExtrude *)calloc(new_capacity, sizeof(PbeExtrude));
        if (!ne) { PbeMemFree(next.block, new_vm); free(ndata); return 0; }
        if (g_ln.used && g_ln.extrude_capacity) {
            UINT32 cp = g_ln.used < g_ln.extrude_capacity ? g_ln.used : g_ln.extrude_capacity;
            memcpy(ne, g_ln.extrude, (size_t)cp * sizeof(PbeExtrude));
        }
        free(g_ln.extrude);
        g_ln.extrude = ne;
        g_ln.extrude_capacity = new_capacity;
        g_ln.extrude_dirty = 1;
    }
    PbeMemFree(M.block, g_line_block_vm);
    g_line_block_vm = new_vm;
    g_line_block_bytes = new_bytes;
    free(g_data);
    M = next;
    g_data = ndata;
    g_capacity = new_capacity;
    PublishPointers();
    if (g_ln.blend_mode && new_capacity > g_ln.blend_capacity) (void)LineEnsureBlendLocked(new_capacity);
    if (g_ln.clip_id && new_capacity > g_ln.clip_capacity) (void)LineEnsureClipLocked(new_capacity);
    if (g_line_tags && new_capacity > g_line_tags_cap) (void)LineEnsureTagsLocked(new_capacity);
    {
        uint64_t b = LineCurrentBytesLocked();
        if (b > g_line_peak_bytes) g_line_peak_bytes = b;
    }
    return 1;
}

static int RenderEnsureCapacity(UINT32 required)
{
    UINT32 new_cap;
    UINT32 *next;
    size_t bytes;
    if (required <= g_render_capacity) return 1;
    new_cap = NextPowerOfTwo(required);
    if (!new_cap || !CheckedMulSize((size_t)new_cap, sizeof(UINT32), &bytes)) return 0;
    next = (UINT32 *)realloc(g_ln.render_order, bytes);
    if (!next) return 0;
    g_ln.render_order = next;
    g_ln.render_capacity = new_cap;
    g_render_capacity = new_cap;
    return 1;
}

static int MovingEnsureCapacity(UINT32 required)
{
    UINT32 new_cap;
    UINT32 *next;
    size_t bytes;
    if (required <= g_moving_capacity) return 1;
    new_cap = NextPowerOfTwo(required);
    if (!new_cap || !CheckedMulSize((size_t)new_cap, sizeof(UINT32), &bytes)) return 0;
    next = (UINT32 *)realloc(g_moving_slots, bytes);
    if (!next) return 0;
    g_moving_slots = next;
    g_moving_capacity = new_cap;
    return 1;
}

static void VertexDirtyRange(UINT32 lo, UINT32 hi)
{
    if (lo >= hi) return;
    if (lo < g_ln.vertex_dirty_lo) g_ln.vertex_dirty_lo = lo;
    if (hi > g_ln.vertex_dirty_hi) g_ln.vertex_dirty_hi = hi;
}

static int VertexPoolReserve(UINT32 extra)
{
    UINT32 max_v = LineLimitVertices();
    UINT32 need;
    UINT32 cap;
    size_t old_bytes, bytes;
    PbeLineGpuVertex *next;
    if (extra > max_v || g_ln.vertex_used > max_v - extra)
        return 0;
    need = g_ln.vertex_used + extra;
    if (need <= g_ln.vertex_capacity) return 1;
    cap = g_ln.vertex_capacity ? g_ln.vertex_capacity : 1024u;
    while (cap < need) {
        if (cap > max_v / 2u) { cap = max_v; break; }
        cap *= 2u;
    }
    if (cap < need ||
        !CheckedMulSize((size_t)g_ln.vertex_capacity, sizeof(PbeLineGpuVertex), &old_bytes) ||
        !CheckedMulSize((size_t)cap, sizeof(PbeLineGpuVertex), &bytes))
        return 0;
    next = (PbeLineGpuVertex *)PbeMemReallocBytes(g_ln.vertices, old_bytes, bytes, &g_line_vtx_vm);
    if (!next) return 0;
    g_ln.vertices = next;
    g_ln.vertex_capacity = cap;
    g_ln.vertex_full_dirty = 1;
    return 1;
}

static void VertexPoolKillSlice(UINT32 first, UINT32 cap)
{
    if (!cap || !g_ln.vertices) return;
    memset(g_ln.vertices + first, 0, (size_t)cap * sizeof(PbeLineGpuVertex));
    VertexDirtyRange(first, first + cap);
}

static int VertexPoolWriteSlot(UINT32 slot, const PbeLineGpuVertex *verts, UINT32 count)
{
    if (!count) {
        if (M.vtx_count[slot]) {
            VertexPoolKillSlice(M.vtx_first[slot], M.vtx_count[slot]);
            M.vtx_count[slot] = 0u;
        }
        return 1;
    }
    if (count <= M.vtx_cap[slot]) {
        const UINT32 first = M.vtx_first[slot];
        const UINT32 old_count = M.vtx_count[slot];
        memcpy(g_ln.vertices + first, verts, (size_t)count * sizeof(PbeLineGpuVertex));
        if (old_count > count)
            memset(g_ln.vertices + first + count, 0,
                   (size_t)(old_count - count) * sizeof(PbeLineGpuVertex));
        M.vtx_count[slot] = count;
        VertexDirtyRange(first, first + (old_count > count ? old_count : count));
        return 1;
    }
    {
        UINT32 new_cap = count + (count >> 2) + 32u;
        if (new_cap < count || new_cap > LineLimitVertices()) new_cap = count;
        if (!VertexPoolReserve(new_cap)) {
            if (!VertexPoolReserve(count)) return 0;
            new_cap = count;
        }
        if (M.vtx_cap[slot])
            VertexPoolKillSlice(M.vtx_first[slot], M.vtx_count[slot]);
        M.vtx_first[slot] = g_ln.vertex_used;
        M.vtx_cap[slot] = new_cap;
        M.vtx_count[slot] = count;
        g_ln.vertex_used += new_cap;
        memcpy(g_ln.vertices + M.vtx_first[slot], verts,
               (size_t)count * sizeof(PbeLineGpuVertex));
        if (new_cap > count)
            memset(g_ln.vertices + M.vtx_first[slot] + count, 0,
                   (size_t)(new_cap - count) * sizeof(PbeLineGpuVertex));
        VertexDirtyRange(M.vtx_first[slot], M.vtx_first[slot] + count);
        return 1;
    }
}

static int LineZCompare(const void *pa, const void *pb)
{
    UINT32 a = *(const UINT32 *)pa, b = *(const UINT32 *)pb;
    int32_t za = M.z_index[a], zb = M.z_index[b];
    if (za != zb) return za < zb ? -1 : 1;
    if (M.order_pos[a] != M.order_pos[b])
        return M.order_pos[a] < M.order_pos[b] ? -1 : 1;
    return 0;
}

static void LineZSortLocked(void)
{
    if (g_ln.render_used > g_ln.render_count) {
        UINT32 dst = 0u;
        for (UINT32 i = 0u; i < g_ln.render_used; ++i) {
            UINT32 slot = g_ln.render_order[i];
            if (slot != INVALID_SLOT) {
                M.order_pos[slot] = (int32_t)dst;
                g_ln.render_order[dst++] = slot;
            }
        }
        g_ln.render_used = dst;
    }
    if (g_ln.render_count > 1u) {
        qsort(g_ln.render_order, g_ln.render_count, sizeof(*g_ln.render_order), LineZCompare);
        for (UINT32 i = 0u; i < g_ln.render_count; ++i)
            M.order_pos[g_ln.render_order[i]] = (int32_t)i;
    }
    g_ln.render_pending = 1;
}

void PbeLineCompact(PbeLineScene *s)
{
    UINT32 live_verts = 0u;
    UINT32 cursor = 0u;
    if (!s || s != &g_ln) return;
    if (g_z_order_dirty) {
        LineZSortLocked();
        g_z_order_dirty = 0;
    } else if (s->render_used - s->render_count > (s->render_count >> 1) + 64u) {
        UINT32 dst = 0u;
        for (UINT32 i = 0u; i < s->render_used; ++i) {
            UINT32 slot = s->render_order[i];
            if (slot != INVALID_SLOT) {
                M.order_pos[slot] = (int32_t)dst;
                s->render_order[dst++] = slot;
            }
        }
        s->render_used = dst;
    }
    for (UINT32 i = 0u; i < s->used; ++i)
        if (M.live[i]) live_verts += M.vtx_count[i];
    if (s->vertex_used <= live_verts + (live_verts >> 1) + 4096u) return;
    if (!live_verts) {
        s->vertex_used = 0u;
        s->vertex_dirty_lo = 0u;
        s->vertex_dirty_hi = 0u;
        for (UINT32 i = 0u; i < s->used; ++i)
            M.vtx_first[i] = M.vtx_count[i] = M.vtx_cap[i] = 0u;
        return;
    }
    uint8_t cvm = 0u;
    PbeLineGpuVertex *compact = (PbeLineGpuVertex *)PbeMemAllocZero(
        (size_t)live_verts * sizeof(PbeLineGpuVertex), &cvm);
    if (!compact) return;
    for (UINT32 i = 0u; i < s->used; ++i) {
        if (!M.live[i] || !M.vtx_count[i]) {
            M.vtx_first[i] = M.vtx_count[i] = M.vtx_cap[i] = 0u;
            continue;
        }
        memcpy(compact + cursor, s->vertices + M.vtx_first[i],
               (size_t)M.vtx_count[i] * sizeof(PbeLineGpuVertex));
        M.vtx_first[i] = cursor;
        M.vtx_cap[i] = M.vtx_count[i];
        cursor += M.vtx_count[i];
    }
    memcpy(s->vertices, compact, (size_t)live_verts * sizeof(PbeLineGpuVertex));
    PbeMemFree(compact, cvm);
    s->vertex_used = live_verts;
    s->vertex_full_dirty = 1;
    s->vertex_dirty_lo = 0u;
    s->vertex_dirty_hi = live_verts;
}

static int LineHideSlotLocked(UINT32 slot)
{
    int32_t pos = M.order_pos[slot];
    if (pos < 0 || (UINT32)pos >= g_ln.render_used) return 0;
    g_ln.render_order[pos] = INVALID_SLOT;
    M.order_pos[slot] = HIDDEN_SLOT;
    --g_ln.render_count;
    g_ln.render_pending = 1;
    return 1;
}

static int LineShowSlotLocked(UINT32 slot)
{
    if (M.order_pos[slot] != HIDDEN_SLOT) return 0;
    if (!RenderEnsureCapacity(g_ln.render_used + 1u)) return 0;
    M.order_pos[slot] = (int32_t)g_ln.render_used;
    g_ln.render_order[g_ln.render_used++] = slot;
    ++g_ln.render_count;
    if (g_ln.z_nonzero_count) g_z_order_dirty = 1;
    g_ln.render_pending = 1;
    return 1;
}

/* ------------------------------------------------------------------------- */
/* Buffer dinamici e matematica vettoriale 2D                                */
/* ------------------------------------------------------------------------- */
typedef struct DynBuf {
    void *data;
    uint32_t count;
    uint32_t cap;
    size_t elem_size;
} DynBuf;

static int DynReserve(DynBuf *b, uint32_t need)
{
    uint32_t cap;
    size_t bytes;
    void *next;
    if (need <= b->cap) return 1;
    cap = b->cap ? b->cap : 64u;
    while (cap < need) {
        if (cap > UINT32_MAX / 2u) { cap = need; break; }
        cap *= 2u;
    }
    if (!CheckedMulSize((size_t)cap, b->elem_size, &bytes)) return 0;
    next = realloc(b->data, bytes);
    if (!next) return 0;
    b->data = next;
    b->cap = cap;
    return 1;
}

static int DynPush(DynBuf *b, const void *elem)
{
    if (b->count == UINT32_MAX || !DynReserve(b, b->count + 1u)) return 0;
    memcpy((uint8_t *)b->data + (size_t)b->count * b->elem_size, elem, b->elem_size);
    ++b->count;
    return 1;
}

typedef struct Vec2 { float x, y; } Vec2;

static inline Vec2 VAdd(Vec2 a, Vec2 b) { return (Vec2){a.x + b.x, a.y + b.y}; }
static inline Vec2 VSub(Vec2 a, Vec2 b) { return (Vec2){a.x - b.x, a.y - b.y}; }
static inline Vec2 VMul(Vec2 a, float s) { return (Vec2){a.x * s, a.y * s}; }
static inline float VDot(Vec2 a, Vec2 b) { return a.x * b.x + a.y * b.y; }
static inline float VCross(Vec2 a, Vec2 b) { return a.x * b.y - a.y * b.x; }
static inline float VLen(Vec2 a) { return hypotf(a.x, a.y); }

static inline Vec2 VNorm(Vec2 a)
{
    float l = VLen(a);
    return l > 1e-8f ? (Vec2){a.x / l, a.y / l} : (Vec2){1.0f, 0.0f};
}

static void EvalGradient(const LineSlotData *d, float r0, float g0, float b0, float a0,
                         float t, uint32_t *out_rgba)
{
    float r = r0, g = g0, b = b0, a = a0;
    if (d->grad_count >= 2u && d->grad_stops) {
        const LineGradStop *s = d->grad_stops;
        const uint32_t n = d->grad_count;
        if (t <= s[0].t) {
            r = s[0].r; g = s[0].g; b = s[0].b; a = s[0].a * a0;
        } else if (t >= s[n - 1u].t) {
            r = s[n - 1u].r; g = s[n - 1u].g; b = s[n - 1u].b; a = s[n - 1u].a * a0;
        } else {
            uint32_t i = 0u;
            while (i + 1u < n && t > s[i + 1u].t) ++i;
            const float span = s[i + 1u].t - s[i].t;
            const float f = span > 1e-7f ? (t - s[i].t) / span : 0.0f;
            r = s[i].r + (s[i + 1u].r - s[i].r) * f;
            g = s[i].g + (s[i + 1u].g - s[i].g) * f;
            b = s[i].b + (s[i + 1u].b - s[i].b) * f;
            a = (s[i].a + (s[i + 1u].a - s[i].a) * f) * a0;
        }
    }
    *out_rgba = PackRGBA8(r, g, b, a);
}

/* ------------------------------------------------------------------------- */
/* Appiattimento adattivo Bezier (scale-aware, nessun tetto a 2048)          */
/* ------------------------------------------------------------------------- */
static int CurveFlatEnough(const Vec2 *ctrl, int n, float sx, float sy, float tol)
{
    Vec2 a = {ctrl[0].x * sx, ctrl[0].y * sy};
    Vec2 b = {ctrl[n - 1].x * sx, ctrl[n - 1].y * sy};
    float dx = b.x - a.x, dy = b.y - a.y;
    float chord = hypotf(dx, dy);
    float dev = 0.0f;
    for (int i = 1; i < n - 1; ++i) {
        Vec2 p = {ctrl[i].x * sx, ctrl[i].y * sy};
        float d;
        if (chord < 1e-6f) d = hypotf(p.x - a.x, p.y - a.y);
        else d = fabsf(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / chord;
        if (d > dev) dev = d;
    }
    return dev <= tol;
}

static int FlattenCurveRec(DynBuf *pts, const Vec2 *ctrl, int n,
                           float sx, float sy, float tol, uint32_t depth)
{
    if (pts->count >= LineLimitPolyPoints()) return PBE_ERR_OUT_OF_MEMORY;
    if (depth >= g_limit_curve_depth || CurveFlatEnough(ctrl, n, sx, sy, tol)) {
        LinePathPt pt = {ctrl[n - 1].x, ctrl[n - 1].y, 0.0f};
        return DynPush(pts, &pt) ? PBE_OK : PBE_ERR_OUT_OF_MEMORY;
    }
    Vec2 left[4], right[4], work[4];
    for (int i = 0; i < n; ++i) work[i] = ctrl[i];
    left[0] = work[0];
    right[n - 1] = work[n - 1];
    for (int step = 1; step < n; ++step) {
        for (int i = 0; i < n - step; ++i) {
            work[i].x = 0.5f * (work[i].x + work[i + 1].x);
            work[i].y = 0.5f * (work[i].y + work[i + 1].y);
        }
        left[step] = work[0];
        right[n - 1 - step] = work[n - 1 - step];
    }
    int rc = FlattenCurveRec(pts, left, n, sx, sy, tol, depth + 1u);
    if (rc != PBE_OK) return rc;
    return FlattenCurveRec(pts, right, n, sx, sy, tol, depth + 1u);
}

static int BuildFlattenedSubpaths(const LineSlotData *d, float sx, float sy,
                                  DynBuf *pts_out, DynBuf *subs_out,
                                  double *total_len_out)
{
    uint32_t ci = 0u;
    int has_cur = 0;
    Vec2 cur = {0.0f, 0.0f}, start = {0.0f, 0.0f};
    uint32_t sub_start = 0u;
    double total_len = 0.0;

    pts_out->elem_size = sizeof(LinePathPt);
    subs_out->elem_size = sizeof(LineSubpath);
    for (uint32_t s = 0u; s < d->seg_count; ++s) {
        const uint8_t type = d->seg_types[s];
        if (type == PBE_LINE_SEG_MOVE) {
            if (has_cur && pts_out->count > sub_start + 1u) {
                LineSubpath sub = {sub_start, pts_out->count - sub_start, 0u};
                if (!DynPush(subs_out, &sub)) return PBE_ERR_OUT_OF_MEMORY;
            }
            cur.x = d->seg_coords[ci++];
            cur.y = d->seg_coords[ci++];
            start = cur;
            has_cur = 1;
            sub_start = pts_out->count;
            LinePathPt pt = {cur.x, cur.y, 0.0f};
            if (!DynPush(pts_out, &pt)) return PBE_ERR_OUT_OF_MEMORY;
        } else if (type == PBE_LINE_SEG_LINE) {
            if (!has_cur) return PBE_ERR_INVALID_ARG;
            cur.x = d->seg_coords[ci++];
            cur.y = d->seg_coords[ci++];
            LinePathPt pt = {cur.x, cur.y, 0.0f};
            if (!DynPush(pts_out, &pt)) return PBE_ERR_OUT_OF_MEMORY;
        } else if (type == PBE_LINE_SEG_QUAD) {
            if (!has_cur) return PBE_ERR_INVALID_ARG;
            Vec2 ctrl[3] = {
                cur,
                {d->seg_coords[ci], d->seg_coords[ci + 1u]},
                {d->seg_coords[ci + 2u], d->seg_coords[ci + 3u]}
            };
            ci += 4u;
            int rc = FlattenCurveRec(pts_out, ctrl, 3, sx, sy, d->tolerance, 0u);
            if (rc != PBE_OK) return rc;
            cur = ctrl[2];
        } else if (type == PBE_LINE_SEG_CUBIC) {
            if (!has_cur) return PBE_ERR_INVALID_ARG;
            Vec2 ctrl[4] = {
                cur,
                {d->seg_coords[ci], d->seg_coords[ci + 1u]},
                {d->seg_coords[ci + 2u], d->seg_coords[ci + 3u]},
                {d->seg_coords[ci + 4u], d->seg_coords[ci + 5u]}
            };
            ci += 6u;
            int rc = FlattenCurveRec(pts_out, ctrl, 4, sx, sy, d->tolerance, 0u);
            if (rc != PBE_OK) return rc;
            cur = ctrl[3];
        } else if (type == PBE_LINE_SEG_CLOSE) {
            if (has_cur && pts_out->count > sub_start) {
                LinePathPt *arr = (LinePathPt *)pts_out->data;
                const LinePathPt *first = &arr[sub_start];
                const LinePathPt *last = &arr[pts_out->count - 1u];
                if (hypotf(last->x - first->x, last->y - first->y) > 1e-5f) {
                    LinePathPt pt = {start.x, start.y, 0.0f};
                    if (!DynPush(pts_out, &pt)) return PBE_ERR_OUT_OF_MEMORY;
                }
                if (pts_out->count > sub_start + 1u) {
                    LineSubpath sub = {sub_start, pts_out->count - sub_start, 1u};
                    if (!DynPush(subs_out, &sub)) return PBE_ERR_OUT_OF_MEMORY;
                }
                cur = start;
                sub_start = pts_out->count;
                has_cur = 0;
            }
        }
    }
    if (has_cur && pts_out->count > sub_start + 1u) {
        LineSubpath sub = {sub_start, pts_out->count - sub_start, d->path_closed ? 1u : 0u};
        if (!DynPush(subs_out, &sub)) return PBE_ERR_OUT_OF_MEMORY;
    }

    /* Deduplica punti coincidenti e assegna lunghezza cumulata */
    LinePathPt *pts = (LinePathPt *)pts_out->data;
    LineSubpath *subs = (LineSubpath *)subs_out->data;
    uint32_t valid_subs = 0u;
    for (uint32_t i = 0u; i < subs_out->count; ++i) {
        LineSubpath sub = subs[i];
        uint32_t w = sub.start;
        for (uint32_t k = 0u; k < sub.count; ++k) {
            LinePathPt p = pts[sub.start + k];
            if (w > sub.start && hypotf(p.x - pts[w - 1u].x, p.y - pts[w - 1u].y) <= 1e-5f)
                continue;
            pts[w++] = p;
        }
        uint32_t cnt = w - sub.start;
        if (sub.closed && cnt > 2u &&
            hypotf(pts[sub.start + cnt - 1u].x - pts[sub.start].x,
                   pts[sub.start + cnt - 1u].y - pts[sub.start].y) <= 1e-5f) {
            --cnt;
        }
        if (cnt < 2u) continue;
        sub.count = cnt;
        if (sub.closed && cnt < 3u) sub.closed = 0u;
        for (uint32_t k = 0u; k < cnt; ++k) {
            uint32_t nxt = (k + 1u) % cnt;
            if (k + 1u < cnt || sub.closed) {
                total_len += hypot(pts[sub.start + nxt].x - pts[sub.start + k].x,
                                   pts[sub.start + nxt].y - pts[sub.start + k].y);
            }
        }
        subs[valid_subs++] = sub;
    }
    subs_out->count = valid_subs;
    if (valid_subs == 0u || total_len <= 1e-6) return PBE_ERR_INVALID_ARG;

    double accum = 0.0;
    for (uint32_t i = 0u; i < subs_out->count; ++i) {
        const LineSubpath *sub = &subs[i];
        for (uint32_t k = 0u; k < sub->count; ++k) {
            pts[sub->start + k].t = (float)(accum / total_len);
            if (k + 1u < sub->count) {
                accum += hypot(pts[sub->start + k + 1u].x - pts[sub->start + k].x,
                               pts[sub->start + k + 1u].y - pts[sub->start + k].y);
            } else if (sub->closed) {
                accum += hypot(pts[sub->start].x - pts[sub->start + k].x,
                               pts[sub->start].y - pts[sub->start + k].y);
            }
        }
    }
    *total_len_out = total_len;
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Suddivisione tratteggio e fermate gradiente                                */
/* ------------------------------------------------------------------------- */
static int ApplyDashAndGradient(const LineSlotData *d,
                                const DynBuf *in_pts_buf, const DynBuf *in_subs_buf,
                                double total_len,
                                DynBuf *out_pts, DynBuf *out_subs)
{
    const LinePathPt *in_pts = (const LinePathPt *)in_pts_buf->data;
    const LineSubpath *in_subs = (const LineSubpath *)in_subs_buf->data;
    DynBuf mid_pts = {0}, mid_subs = {0};
    float stack_pat[512];
    float *pat = stack_pat;
    mid_pts.elem_size = sizeof(LinePathPt);
    mid_subs.elem_size = sizeof(LineSubpath);

    if (d->dash_count && d->dash_pattern) {
        /* Espande eventuali pattern dispari a pari */
        uint32_t pat_n = (d->dash_count & 1u) ? d->dash_count * 2u : d->dash_count;
        pat = (pat_n <= 512u) ? stack_pat : (float *)malloc((size_t)pat_n * sizeof(float));
        if (!pat) { pat = stack_pat; goto dash_fail; }
        double period = 0.0;
        for (uint32_t i = 0u; i < pat_n; ++i) {
            pat[i] = d->dash_pattern[i % d->dash_count];
            period += pat[i];
        }
        if (period <= 1e-4) {
            if (pat != stack_pat) free(pat);
            free(mid_pts.data); free(mid_subs.data);
            return 0;
        }
        double phase0 = fmod((double)d->dash_offset, period);
        if (phase0 < 0.0) phase0 += period;

        for (uint32_t si = 0u; si < in_subs_buf->count; ++si) {
            const LineSubpath *sub = &in_subs[si];
            const uint32_t segs = sub->closed ? sub->count : sub->count - 1u;
            uint32_t pat_idx = 0u;
            double rem = phase0;
            for (uint32_t guard = 0u; guard < pat_n && rem >= (double)pat[pat_idx]; ++guard) {
                rem -= (double)pat[pat_idx];
                pat_idx = (pat_idx + 1u) % pat_n;
            }
            if (rem >= (double)pat[pat_idx]) rem = 0.0;
            double pat_left = (double)pat[pat_idx] - rem;
            for (uint32_t skip = 0u; pat_left <= 1e-7 && skip < d->dash_count; ++skip) {
                pat_idx = (pat_idx + 1u) % pat_n;
                pat_left = (double)pat[pat_idx];
            }
            int on = (pat_idx & 1u) == 0u;
            uint32_t cur_start = mid_pts.count;
            int active = 0;

            for (uint32_t k = 0u; k < segs; ++k) {
                const LinePathPt a = in_pts[sub->start + k];
                const LinePathPt b = in_pts[sub->start + ((k + 1u) % sub->count)];
                const double dx = b.x - a.x, dy = b.y - a.y;
                const double seg_len = hypot(dx, dy);
                double seg_pos = 0.0;
                const double t_a = (double)a.t;
                const double t_b = (k + 1u < sub->count) ? (double)b.t
                                   : (t_a + seg_len / total_len);
                if (seg_len <= 1e-7) continue;

                while (seg_pos < seg_len - 1e-7) {
                    const double step = fmin(seg_len - seg_pos, pat_left);
                    const double f0 = seg_pos / seg_len;
                    const double f1 = (seg_pos + step) / seg_len;
                    if (on && step > 1e-6) {
                        if (!active) {
                            cur_start = mid_pts.count;
                            LinePathPt p0 = {
                                (float)(a.x + dx * f0), (float)(a.y + dy * f0),
                                (float)(t_a + (t_b - t_a) * f0)
                            };
                            if (!DynPush(&mid_pts, &p0)) goto dash_fail;
                            active = 1;
                        }
                        LinePathPt p1 = {
                            (float)(a.x + dx * f1), (float)(a.y + dy * f1),
                            (float)(t_a + (t_b - t_a) * f1)
                        };
                        if (!DynPush(&mid_pts, &p1)) goto dash_fail;
                    }
                    seg_pos += step;
                    pat_left -= step;
                    if (pat_left <= 1e-7) {
                        if (on && active) {
                            if (mid_pts.count > cur_start + 1u) {
                                LineSubpath ds = {cur_start, mid_pts.count - cur_start, 0u};
                                if (!DynPush(&mid_subs, &ds)) goto dash_fail;
                            } else if (d->cap != PBE_LINE_CAP_BUTT && mid_pts.count == cur_start + 1u) {
                                LinePathPt *p = &((LinePathPt *)mid_pts.data)[cur_start];
                                LinePathPt p_dot = {p->x + (float)(dx / seg_len) * 1e-3f,
                                                    p->y + (float)(dy / seg_len) * 1e-3f, p->t};
                                if (!DynPush(&mid_pts, &p_dot)) goto dash_fail;
                                LineSubpath ds = {cur_start, 2u, 0u};
                                if (!DynPush(&mid_subs, &ds)) goto dash_fail;
                            }
                            active = 0;
                        }
                        pat_idx = (pat_idx + 1u) % pat_n;
                        pat_left = (double)pat[pat_idx];
                        on = (pat_idx & 1u) == 0u;
                        for (uint32_t skip = 0u; pat_left <= 1e-7 && skip < d->dash_count; ++skip) {
                            if (on && d->cap != PBE_LINE_CAP_BUTT) {
                                const double f = seg_pos / seg_len;
                                const double ux = dx / seg_len, uy = dy / seg_len;
                                uint32_t ds_start = mid_pts.count;
                                LinePathPt p0 = {(float)(a.x + dx * f), (float)(a.y + dy * f),
                                                 (float)(t_a + (t_b - t_a) * f)};
                                LinePathPt p1 = {(float)(p0.x + ux * 1e-3), (float)(p0.y + uy * 1e-3), p0.t};
                                if (!DynPush(&mid_pts, &p0) || !DynPush(&mid_pts, &p1)) goto dash_fail;
                                LineSubpath ds = {ds_start, 2u, 0u};
                                if (!DynPush(&mid_subs, &ds)) goto dash_fail;
                            }
                            pat_idx = (pat_idx + 1u) % pat_n;
                            pat_left = (double)pat[pat_idx];
                            on = (pat_idx & 1u) == 0u;
                        }
                        if (pat_left <= 1e-7) break;
                    }
                }
            }
            if (on && active && mid_pts.count > cur_start + 1u) {
                LineSubpath ds = {cur_start, mid_pts.count - cur_start, 0u};
                if (!DynPush(&mid_subs, &ds)) goto dash_fail;
            }
        }
        if (pat != stack_pat) { free(pat); pat = stack_pat; }
    } else {
        if (!DynReserve(&mid_pts, in_pts_buf->count) || !DynReserve(&mid_subs, in_subs_buf->count))
            goto dash_fail;
        memcpy(mid_pts.data, in_pts_buf->data, (size_t)in_pts_buf->count * sizeof(LinePathPt));
        memcpy(mid_subs.data, in_subs_buf->data, (size_t)in_subs_buf->count * sizeof(LineSubpath));
        mid_pts.count = in_pts_buf->count;
        mid_subs.count = in_subs_buf->count;
    }

    out_pts->elem_size = sizeof(LinePathPt);
    out_subs->elem_size = sizeof(LineSubpath);
    if (d->grad_count >= 2u && d->grad_stops) {
        const LinePathPt *mpts = (const LinePathPt *)mid_pts.data;
        const LineSubpath *msubs = (const LineSubpath *)mid_subs.data;
        for (uint32_t si = 0u; si < mid_subs.count; ++si) {
            const LineSubpath *sub = &msubs[si];
            const uint32_t start_out = out_pts->count;
            const uint32_t segs = sub->closed ? sub->count : sub->count - 1u;
            if (!DynPush(out_pts, &mpts[sub->start])) goto dash_fail;
            for (uint32_t k = 0u; k < segs; ++k) {
                const LinePathPt a = mpts[sub->start + k];
                const LinePathPt b = mpts[sub->start + ((k + 1u) % sub->count)];
                const double seg_len = hypot(b.x - a.x, b.y - a.y);
                const float ta = a.t;
                const float tb = (k + 1u < sub->count) ? b.t : (ta + (float)(seg_len / total_len));
                if (tb > ta + 1e-6f) {
                    for (uint32_t gi = 0u; gi < d->grad_count; ++gi) {
                        const float gt = d->grad_stops[gi].t;
                        if (gt > ta + 1e-5f && gt < tb - 1e-5f) {
                            const float f = (gt - ta) / (tb - ta);
                            LinePathPt mp = {
                                a.x + (b.x - a.x) * f,
                                a.y + (b.y - a.y) * f,
                                gt
                            };
                            if (!DynPush(out_pts, &mp)) goto dash_fail;
                        }
                    }
                }
                if (k + 1u < sub->count) {
                    if (!DynPush(out_pts, &b)) goto dash_fail;
                }
            }
            LineSubpath os = {start_out, out_pts->count - start_out, sub->closed};
            if (!DynPush(out_subs, &os)) goto dash_fail;
        }
        free(mid_pts.data);
        free(mid_subs.data);
    } else {
        *out_pts = mid_pts;
        *out_subs = mid_subs;
    }
    return 1;

dash_fail:
    if (pat != stack_pat) free(pat);
    free(mid_pts.data);
    free(mid_subs.data);
    return 0;
}

/* ------------------------------------------------------------------------- */
/* Tessellatore non-overlapping + contorni + AA skirt world-space            */
/* ------------------------------------------------------------------------- */
typedef struct StrokeTri {
    Vec2 a, b, c;
    uint32_t ca, cb, cc;
} StrokeTri;

typedef struct ContourVert {
    Vec2 p;
    uint32_t rgba;
} ContourVert;

typedef struct ContourLoop {
    uint32_t start;
    uint32_t count;
} ContourLoop;

static uint32_t RoundSteps(float r_world, float angle_rad)
{
    float err = 0.2f;
    float max_step = 2.0f * acosf(fmaxf(-1.0f, 1.0f - err / fmaxf(r_world, 1.0f)));
    if (!(max_step > 0.05f)) max_step = 0.05f;
    uint32_t n = (uint32_t)ceilf(fabsf(angle_rad) / max_step);
    if (n < 2u) n = 2u;
    if (n > 128u) n = 128u;
    return n;
}

static int EmitCoreTri(DynBuf *tris, Vec2 a, Vec2 b, Vec2 c,
                       uint32_t ca, uint32_t cb, uint32_t cc)
{
    if (fabsf(VCross(VSub(b, a), VSub(c, a))) <= 1e-8f) return 1;
    if (tris->count >= LineLimitVertices() / 3u) return 0;
    StrokeTri t = {a, b, c, ca, cb, cc};
    return DynPush(tris, &t);
}

static int EmitContourPt(DynBuf *cverts, Vec2 p, uint32_t rgba)
{
    if (cverts->count >= LineLimitPolyPoints()) return 0;
    ContourVert cv = {p, rgba};
    return DynPush(cverts, &cv);
}

static int EmitRoundArcFan(DynBuf *tris, DynBuf *cverts, Vec2 center,
                           Vec2 from_pt, Vec2 to_pt, float r, float r_world,
                           uint32_t col, int ccw_dir)
{
    float a0 = atan2f(from_pt.y - center.y, from_pt.x - center.x);
    float a1 = atan2f(to_pt.y - center.y, to_pt.x - center.x);
    float da = a1 - a0;
    if (ccw_dir > 0) {
        while (da <= 0.0f) da += 2.0f * (float)M_PI;
    } else {
        while (da >= 0.0f) da -= 2.0f * (float)M_PI;
    }
    uint32_t steps = RoundSteps(r_world, da);
    Vec2 prev = from_pt;
    for (uint32_t s = 1u; s <= steps; ++s) {
        Vec2 cur = (s == steps) ? to_pt : (Vec2){
            center.x + r * cosf(a0 + da * ((float)s / (float)steps)),
            center.y + r * sinf(a0 + da * ((float)s / (float)steps))
        };
        if (!EmitCoreTri(tris, center, prev, cur, col, col, col)) return 0;
        if (s < steps && !EmitContourPt(cverts, cur, col)) return 0;
        prev = cur;
    }
    return 1;
}

static int TessellateSubpath(const LineSlotData *d, const LinePathPt *pts,
                             const LineSubpath *sub, float r, float sx, float sy,
                             float r_color, float g_color, float b_color, float a_color,
                             DynBuf *tris, DynBuf *cverts, DynBuf *cloops)
{
    const uint32_t n = sub->count;
    const uint32_t segs = sub->closed ? n : n - 1u;
    const float r_world = r * fmaxf(sx, sy);

    typedef struct SegGeom {
        Vec2 t, n;
        float len;
        uint32_t col0, col1;
        Vec2 l0, l1, r0, r1;
        int join_side; /* +1 inner left, -1 inner right, 0 none */
        Vec2 join_in_prev, join_in_curr;
        Vec2 join_out_prev, join_out_curr;
        float d_prev, d_curr;
        int clamped;
        Vec2 m_in;
    } SegGeom;

    SegGeom *sg = (SegGeom *)calloc(segs, sizeof(SegGeom));
    if (!sg) return 0;

    for (uint32_t i = 0u; i < segs; ++i) {
        const LinePathPt pa = pts[sub->start + i];
        const LinePathPt pb = pts[sub->start + ((i + 1u) % n)];
        Vec2 a = {pa.x, pa.y}, b = {pb.x, pb.y};
        Vec2 delta = VSub(b, a);
        sg[i].len = VLen(delta);
        sg[i].t = VNorm(delta);
        sg[i].n = (Vec2){-sg[i].t.y, sg[i].t.x};
        EvalGradient(d, r_color, g_color, b_color, a_color, pa.t, &sg[i].col0);
        float tb = (i + 1u < n) ? pb.t : 1.0f;
        EvalGradient(d, r_color, g_color, b_color, a_color, tb, &sg[i].col1);
        sg[i].l0 = VAdd(a, VMul(sg[i].n, r));
        sg[i].r0 = VSub(a, VMul(sg[i].n, r));
        sg[i].l1 = VAdd(b, VMul(sg[i].n, r));
        sg[i].r1 = VSub(b, VMul(sg[i].n, r));
    }

    /* Risolve i raccordi tra segmenti adiacenti con cerniera interna senza overlap */
    const uint32_t jcount = sub->closed ? segs : (segs > 1u ? segs - 1u : 0u);
    for (uint32_t ji = 0u; ji < jcount; ++ji) {
        const uint32_t prev = ji;
        const uint32_t curr = (ji + 1u) % segs;
        const Vec2 P = {pts[sub->start + curr].x, pts[sub->start + curr].y};
        const Vec2 t0 = sg[prev].t, t1 = sg[curr].t;
        const Vec2 n0 = sg[prev].n, n1 = sg[curr].n;
        const float cross = VCross(t0, t1);
        const float dot = VDot(t0, t1);
        if (fabsf(cross) <= 1e-5f && dot > 0.0f) continue;

        const float s = cross >= 0.0f ? 1.0f : -1.0f;
        float denom = 1.0f + dot;
        float dist = denom > 1e-4f ? r * fabsf(cross) / denom : r * 100.0f;
        float max_d = 0.49f * fminf(sg[prev].len, sg[curr].len);
        int clamped = 0;
        float d0 = dist, d1 = dist;
        if (denom <= 0.05f || dist > max_d) {
            clamped = 1;
            d0 = fminf(dist, 0.49f * sg[prev].len);
            d1 = fminf(dist, 0.49f * sg[curr].len);
        }
        Vec2 p_back = VSub(P, VMul(t0, d0));
        Vec2 p_fwd = VAdd(P, VMul(t1, d1));
        Vec2 in_prev = VAdd(p_back, VMul(n0, s * r));
        Vec2 out_back = VSub(p_back, VMul(n0, s * r));
        Vec2 in_curr = VAdd(p_fwd, VMul(n1, s * r));
        Vec2 out_fwd = VSub(p_fwd, VMul(n1, s * r));

        if (s > 0.0f) {
            sg[prev].l1 = in_prev;
            sg[prev].r1 = out_back;
            sg[curr].l0 = in_curr;
            sg[curr].r0 = out_fwd;
        } else {
            sg[prev].r1 = in_prev;
            sg[prev].l1 = out_back;
            sg[curr].r0 = in_curr;
            sg[curr].l0 = out_fwd;
        }
        sg[prev].join_side = (int)s;
        sg[prev].join_in_prev = in_prev;
        sg[prev].join_in_curr = in_curr;
        sg[prev].join_out_prev = VSub(P, VMul(n0, s * r));
        sg[prev].join_out_curr = VSub(P, VMul(n1, s * r));
        sg[prev].d_prev = d0;
        sg[prev].d_curr = d1;
        sg[prev].clamped = clamped;
        sg[prev].m_in = clamped ? P : in_prev;
    }

    /* Estensioni SQUARE cap per inizio/fine subpath aperto */
    if (!sub->closed && d->cap == PBE_LINE_CAP_SQUARE) {
        sg[0].l0 = VSub(sg[0].l0, VMul(sg[0].t, r));
        sg[0].r0 = VSub(sg[0].r0, VMul(sg[0].t, r));
        sg[segs - 1u].l1 = VAdd(sg[segs - 1u].l1, VMul(sg[segs - 1u].t, r));
        sg[segs - 1u].r1 = VAdd(sg[segs - 1u].r1, VMul(sg[segs - 1u].t, r));
    }

    int ok = 1;
    /* 1) Emetti i quad dei segmenti */
    for (uint32_t i = 0u; i < segs && ok; ++i) {
        ok = EmitCoreTri(tris, sg[i].l0, sg[i].r0, sg[i].r1, sg[i].col0, sg[i].col0, sg[i].col1) &&
             EmitCoreTri(tris, sg[i].l0, sg[i].r1, sg[i].l1, sg[i].col0, sg[i].col1, sg[i].col1);
    }

    /* 2) Contorni + triangoli dei giunti e dei terminali (cap) */
    DynBuf dummy_c = {0};
    dummy_c.elem_size = sizeof(ContourVert);

    if (!sub->closed) {
        const uint32_t loop_start = cverts->count;
        const Vec2 P0 = {pts[sub->start].x, pts[sub->start].y};
        const Vec2 PN = {pts[sub->start + n - 1u].x, pts[sub->start + n - 1u].y};
        const uint32_t col_start = sg[0].col0;
        const uint32_t col_end = sg[segs - 1u].col1;

        /* Start cap: r0 -> l0 (semicerchio verso l'esterno: angolo decrescente in screen-space) */
        ok = ok && EmitContourPt(cverts, sg[0].r0, col_start);
        if (ok && d->cap == PBE_LINE_CAP_ROUND) {
            ok = EmitRoundArcFan(tris, cverts, P0, sg[0].r0, sg[0].l0,
                                 r, r_world, col_start, -1);
        }
        ok = ok && EmitContourPt(cverts, sg[0].l0, col_start);

        /* Lato sinistro (+n) in avanti: 0 .. segs-1 */
        for (uint32_t i = 0u; i < segs && ok; ++i) {
            ok = EmitContourPt(cverts, sg[i].l1, sg[i].col1);
            if (ok && i + 1u < segs && sg[i].join_side != 0) {
                const uint32_t next = i + 1u;
                const Vec2 P = {pts[sub->start + next].x, pts[sub->start + next].y};
                const uint32_t jcol = sg[i].col1;
                if (sg[i].join_side < 0) {
                    /* Sinistra (+n) e' il lato ESTERNO */
                    const Vec2 o_back = sg[i].l1;
                    const Vec2 o_prev = sg[i].join_out_prev;
                    const Vec2 o_curr = sg[i].join_out_curr;
                    const Vec2 o_fwd = sg[next].l0;
                    const Vec2 hinge = sg[i].clamped ? P : sg[i].m_in;
                    ok = EmitCoreTri(tris, hinge, o_back, o_prev, jcol, jcol, jcol);
                    if (ok && sg[i].clamped) {
                        ok = EmitCoreTri(tris, hinge, sg[i].join_in_prev, o_back, jcol, jcol, jcol) &&
                             EmitCoreTri(tris, hinge, o_fwd, sg[i].join_in_curr, jcol, jcol, jcol);
                    }
                    ok = ok && EmitContourPt(cverts, o_prev, jcol);
                    if (ok) {
                        if (d->join == PBE_LINE_JOIN_ROUND) {
                            ok = EmitCoreTri(tris, hinge, o_prev, P, jcol, jcol, jcol) &&
                                 EmitCoreTri(tris, hinge, P, o_curr, jcol, jcol, jcol) &&
                                 EmitRoundArcFan(tris, cverts, P, o_prev, o_curr, r, r_world, jcol, -1);
                        } else if (d->join == PBE_LINE_JOIN_MITER) {
                            const float dot = VDot(sg[i].t, sg[next].t);
                            const float denom = 1.0f + dot;
                            const float miter_ratio = denom > 1e-6f ? 1.0f / sqrtf(0.5f * denom) : 1e6f;
                            if (miter_ratio <= d->miter_limit && denom > 1e-4f) {
                                const Vec2 nsum = VAdd(sg[i].n, sg[next].n);
                                const Vec2 m_out = VAdd(P, VMul(nsum, r / denom));
                                ok = EmitCoreTri(tris, hinge, o_prev, m_out, jcol, jcol, jcol) &&
                                     EmitCoreTri(tris, hinge, m_out, o_curr, jcol, jcol, jcol) &&
                                     EmitContourPt(cverts, m_out, jcol);
                            } else {
                                ok = EmitCoreTri(tris, hinge, o_prev, o_curr, jcol, jcol, jcol);
                            }
                        } else {
                            ok = EmitCoreTri(tris, hinge, o_prev, o_curr, jcol, jcol, jcol);
                        }
                    }
                    ok = ok && EmitCoreTri(tris, hinge, o_curr, o_fwd, jcol, jcol, jcol) &&
                         EmitContourPt(cverts, o_curr, jcol) &&
                         EmitContourPt(cverts, o_fwd, jcol);
                } else {
                    /* Sinistra (+n) e' il lato INTERNO */
                    if (sg[i].clamped)
                        ok = EmitContourPt(cverts, sg[i].join_in_curr, jcol);
                }
            }
        }

        /* End cap: l1 -> r1 (semicerchio verso l'esterno: angolo decrescente in screen-space) */
        if (ok && d->cap == PBE_LINE_CAP_ROUND) {
            ok = EmitRoundArcFan(tris, cverts, PN, sg[segs - 1u].l1,
                                 sg[segs - 1u].r1, r, r_world, col_end, -1);
        }
        ok = ok && EmitContourPt(cverts, sg[segs - 1u].r1, col_end);

        /* Lato destro (-n) all'indietro: segs-1 .. 0 */
        for (uint32_t ii = segs; ii-- > 0u && ok; ) {
            if (ii + 1u < segs && sg[ii].join_side != 0) {
                const uint32_t next = ii + 1u;
                const Vec2 P = {pts[sub->start + next].x, pts[sub->start + next].y};
                const uint32_t jcol = sg[ii].col1;
                if (sg[ii].join_side > 0) {
                    /* Destra (-n) e' il lato ESTERNO */
                    const Vec2 o_back = sg[ii].r1;
                    const Vec2 o_prev = sg[ii].join_out_prev;
                    const Vec2 o_curr = sg[ii].join_out_curr;
                    const Vec2 o_fwd = sg[next].r0;
                    const Vec2 hinge = sg[ii].clamped ? P : sg[ii].m_in;
                    ok = EmitCoreTri(tris, hinge, o_prev, o_back, jcol, jcol, jcol);
                    if (ok && sg[ii].clamped) {
                        ok = EmitCoreTri(tris, hinge, o_back, sg[ii].join_in_prev, jcol, jcol, jcol) &&
                             EmitCoreTri(tris, hinge, sg[ii].join_in_curr, o_fwd, jcol, jcol, jcol);
                    }
                    ok = ok && EmitContourPt(cverts, o_curr, jcol);
                    if (ok) {
                        if (d->join == PBE_LINE_JOIN_ROUND) {
                            ok = EmitCoreTri(tris, hinge, P, o_prev, jcol, jcol, jcol) &&
                                 EmitCoreTri(tris, hinge, o_curr, P, jcol, jcol, jcol) &&
                                 EmitRoundArcFan(tris, cverts, P, o_curr, o_prev, r, r_world, jcol, -1);
                        } else if (d->join == PBE_LINE_JOIN_MITER) {
                            const float dot = VDot(sg[ii].t, sg[next].t);
                            const float denom = 1.0f + dot;
                            const float miter_ratio = denom > 1e-6f ? 1.0f / sqrtf(0.5f * denom) : 1e6f;
                            if (miter_ratio <= d->miter_limit && denom > 1e-4f) {
                                const Vec2 nsum = VAdd(sg[ii].n, sg[next].n);
                                const Vec2 m_out = VSub(P, VMul(nsum, r / denom));
                                ok = EmitCoreTri(tris, hinge, m_out, o_prev, jcol, jcol, jcol) &&
                                     EmitCoreTri(tris, hinge, o_curr, m_out, jcol, jcol, jcol) &&
                                     EmitContourPt(cverts, m_out, jcol);
                            } else {
                                ok = EmitCoreTri(tris, hinge, o_curr, o_prev, jcol, jcol, jcol);
                            }
                        } else {
                            ok = EmitCoreTri(tris, hinge, o_curr, o_prev, jcol, jcol, jcol);
                        }
                    }
                    ok = ok && EmitCoreTri(tris, hinge, o_fwd, o_curr, jcol, jcol, jcol) &&
                         EmitContourPt(cverts, o_prev, jcol);
                } else {
                    /* Destra (-n) e' il lato INTERNO */
                    if (sg[ii].clamped)
                        ok = EmitContourPt(cverts, sg[ii].join_in_prev, jcol);
                }
            }
            ok = ok && EmitContourPt(cverts, sg[ii].r0, sg[ii].col0);
        }

        if (ok && cverts->count - loop_start >= 3u) {
            ContourLoop cl = {loop_start, cverts->count - loop_start};
            ok = DynPush(cloops, &cl);
        }
    } else {
        /* Subpath chiuso: emette due loop chiusi (lato +n e lato -n) */
        const uint32_t left_start = cverts->count;
        for (uint32_t i = 0u; i < segs && ok; ++i) {
            const uint32_t next = (i + 1u) % segs;
            const Vec2 P = {pts[sub->start + next].x, pts[sub->start + next].y};
            const uint32_t jcol = sg[i].col1;
            ok = EmitContourPt(cverts, sg[i].l1, jcol);
            if (ok && sg[i].join_side != 0) {
                if (sg[i].join_side < 0) {
                    const Vec2 o_back = sg[i].l1, o_prev = sg[i].join_out_prev;
                    const Vec2 o_curr = sg[i].join_out_curr, o_fwd = sg[next].l0;
                    const Vec2 hinge = sg[i].clamped ? P : sg[i].m_in;
                    ok = EmitCoreTri(tris, hinge, o_back, o_prev, jcol, jcol, jcol);
                    if (ok && sg[i].clamped) {
                        ok = EmitCoreTri(tris, hinge, sg[i].join_in_prev, o_back, jcol, jcol, jcol) &&
                             EmitCoreTri(tris, hinge, o_fwd, sg[i].join_in_curr, jcol, jcol, jcol);
                    }
                    ok = ok && EmitContourPt(cverts, o_prev, jcol);
                    if (ok) {
                        if (d->join == PBE_LINE_JOIN_ROUND) {
                            ok = EmitCoreTri(tris, hinge, o_prev, P, jcol, jcol, jcol) &&
                                 EmitCoreTri(tris, hinge, P, o_curr, jcol, jcol, jcol) &&
                                 EmitRoundArcFan(tris, cverts, P, o_prev, o_curr, r, r_world, jcol, -1);
                        } else if (d->join == PBE_LINE_JOIN_MITER) {
                            const float dot = VDot(sg[i].t, sg[next].t);
                            const float denom = 1.0f + dot;
                            const float miter_ratio = denom > 1e-6f ? 1.0f / sqrtf(0.5f * denom) : 1e6f;
                            if (miter_ratio <= d->miter_limit && denom > 1e-4f) {
                                const Vec2 m_out = VAdd(P, VMul(VAdd(sg[i].n, sg[next].n), r / denom));
                                ok = EmitCoreTri(tris, hinge, o_prev, m_out, jcol, jcol, jcol) &&
                                     EmitCoreTri(tris, hinge, m_out, o_curr, jcol, jcol, jcol) &&
                                     EmitContourPt(cverts, m_out, jcol);
                            } else {
                                ok = EmitCoreTri(tris, hinge, o_prev, o_curr, jcol, jcol, jcol);
                            }
                        } else {
                            ok = EmitCoreTri(tris, hinge, o_prev, o_curr, jcol, jcol, jcol);
                        }
                    }
                    ok = ok && EmitCoreTri(tris, hinge, o_curr, o_fwd, jcol, jcol, jcol) &&
                         EmitContourPt(cverts, o_curr, jcol) &&
                         EmitContourPt(cverts, o_fwd, jcol);
                } else {
                    if (sg[i].clamped)
                        ok = EmitContourPt(cverts, sg[i].join_in_curr, jcol);
                }
            }
        }
        if (ok && cverts->count - left_start >= 3u) {
            ContourLoop cl = {left_start, cverts->count - left_start};
            ok = DynPush(cloops, &cl);
        }

        const uint32_t right_start = cverts->count;
        for (uint32_t ii = segs; ii-- > 0u && ok; ) {
            const uint32_t next = (ii + 1u) % segs;
            const Vec2 P = {pts[sub->start + next].x, pts[sub->start + next].y};
            const uint32_t jcol = sg[ii].col1;
            if (sg[ii].join_side > 0) {
                const Vec2 o_back = sg[ii].r1, o_prev = sg[ii].join_out_prev;
                const Vec2 o_curr = sg[ii].join_out_curr, o_fwd = sg[next].r0;
                const Vec2 hinge = sg[ii].clamped ? P : sg[ii].m_in;
                ok = EmitCoreTri(tris, hinge, o_prev, o_back, jcol, jcol, jcol);
                if (ok && sg[ii].clamped) {
                    ok = EmitCoreTri(tris, hinge, o_back, sg[ii].join_in_prev, jcol, jcol, jcol) &&
                         EmitCoreTri(tris, hinge, sg[ii].join_in_curr, o_fwd, jcol, jcol, jcol);
                }
                ok = ok && EmitContourPt(cverts, o_curr, jcol);
                if (ok) {
                    if (d->join == PBE_LINE_JOIN_ROUND) {
                        ok = EmitCoreTri(tris, hinge, P, o_prev, jcol, jcol, jcol) &&
                             EmitCoreTri(tris, hinge, o_curr, P, jcol, jcol, jcol) &&
                             EmitRoundArcFan(tris, cverts, P, o_curr, o_prev, r, r_world, jcol, -1);
                    } else if (d->join == PBE_LINE_JOIN_MITER) {
                        const float dot = VDot(sg[ii].t, sg[next].t);
                        const float denom = 1.0f + dot;
                        const float miter_ratio = denom > 1e-6f ? 1.0f / sqrtf(0.5f * denom) : 1e6f;
                        if (miter_ratio <= d->miter_limit && denom > 1e-4f) {
                            const Vec2 m_out = VSub(P, VMul(VAdd(sg[ii].n, sg[next].n), r / denom));
                            ok = EmitCoreTri(tris, hinge, m_out, o_prev, jcol, jcol, jcol) &&
                                 EmitCoreTri(tris, hinge, o_curr, m_out, jcol, jcol, jcol) &&
                                 EmitContourPt(cverts, m_out, jcol);
                        } else {
                            ok = EmitCoreTri(tris, hinge, o_curr, o_prev, jcol, jcol, jcol);
                        }
                    } else {
                        ok = EmitCoreTri(tris, hinge, o_curr, o_prev, jcol, jcol, jcol);
                    }
                }
                ok = ok && EmitCoreTri(tris, hinge, o_fwd, o_curr, jcol, jcol, jcol) &&
                     EmitContourPt(cverts, o_prev, jcol);
            } else if (sg[ii].join_side < 0 && sg[ii].clamped) {
                ok = EmitContourPt(cverts, sg[ii].join_in_prev, jcol);
            }
            ok = ok && EmitContourPt(cverts, sg[ii].r0, sg[ii].col0);
        }
        if (ok && cverts->count - right_start >= 3u) {
            ContourLoop cl = {right_start, cverts->count - right_start};
            ok = DynPush(cloops, &cl);
        }
    }

    (void)dummy_c;
    free(sg);
    return ok;
}

static int EmitGpuSkirtForLoop(const ContourVert *cv, uint32_t n, float aa_width,
                               float peak_cov, uint32_t gpu_flags, DynBuf *gpu_verts)
{
    if (n < 3u) return 1;
    ContourVert *clean = (ContourVert *)malloc((size_t)n * sizeof(ContourVert));
    Vec2 *norms = (Vec2 *)malloc((size_t)n * sizeof(Vec2));
    if (!clean || !norms) { free(clean); free(norms); return 0; }

    uint32_t m = 0u;
    for (uint32_t i = 0u; i < n; ++i) {
        if (m && hypotf(cv[i].p.x - clean[m - 1u].p.x,
                        cv[i].p.y - clean[m - 1u].p.y) <= 1e-4f)
            continue;
        clean[m++] = cv[i];
    }
    if (m > 2u && hypotf(clean[m - 1u].p.x - clean[0].p.x,
                         clean[m - 1u].p.y - clean[0].p.y) <= 1e-4f) {
        --m;
    }
    if (m < 3u) { free(clean); free(norms); return 1; }

    for (uint32_t i = 0u; i < m; ++i) {
        const uint32_t j = (i + 1u) % m;
        const float dx = clean[j].p.x - clean[i].p.x;
        const float dy = clean[j].p.y - clean[i].p.y;
        const float len = hypotf(dx, dy);
        norms[i] = len > 1e-6f ? (Vec2){-dy / len, dx / len} : (Vec2){0.0f, -1.0f};
    }

    int ok = 1;
    for (uint32_t i = 0u; i < m && ok; ++i) {
        const uint32_t prev_e = (i + m - 1u) % m;
        const uint32_t next_v = (i + 1u) % m;
        const Vec2 n0 = norms[prev_e];
        const Vec2 n1 = norms[i];
        const Vec2 n2 = norms[next_v];
        Vec2 out_a, out_b;
        const float c_start = VCross(n0, n1);
        const float d_start = VDot(n0, n1);
        if (c_start > 1e-4f && d_start > -0.7f) {
            /* Angolo concavo: condivide il bisettore per evitare overlap della frangia */
            float s = aa_width / (1.0f + d_start);
            out_a = VAdd(clean[i].p, VMul(VAdd(n0, n1), s));
        } else {
            out_a = VAdd(clean[i].p, VMul(n1, aa_width));
            if (c_start < -1e-4f || d_start <= -0.7f) {
                /* Cuneo smussato sull'angolo convesso */
                Vec2 prev_out = VAdd(clean[i].p, VMul(n0, aa_width));
                PbeLineGpuVertex w0 = {clean[i].p.x, clean[i].p.y, peak_cov, clean[i].rgba, gpu_flags, 0u};
                PbeLineGpuVertex w1 = {prev_out.x, prev_out.y, 0.0f, clean[i].rgba, gpu_flags, 0u};
                PbeLineGpuVertex w2 = {out_a.x, out_a.y, 0.0f, clean[i].rgba, gpu_flags, 0u};
                if (gpu_verts->count + 3u > LineLimitVertices() ||
                    !DynPush(gpu_verts, &w0) || !DynPush(gpu_verts, &w1) || !DynPush(gpu_verts, &w2))
                    ok = 0;
            }
        }
        const float c_end = VCross(n1, n2);
        const float d_end = VDot(n1, n2);
        if (c_end > 1e-4f && d_end > -0.7f) {
            float s = aa_width / (1.0f + d_end);
            out_b = VAdd(clean[next_v].p, VMul(VAdd(n1, n2), s));
        } else {
            out_b = VAdd(clean[next_v].p, VMul(n1, aa_width));
        }
        if (ok) {
            PbeLineGpuVertex p0 = {clean[i].p.x, clean[i].p.y, peak_cov, clean[i].rgba, gpu_flags, 0u};
            PbeLineGpuVertex p1 = {clean[next_v].p.x, clean[next_v].p.y, peak_cov, clean[next_v].rgba, gpu_flags, 0u};
            PbeLineGpuVertex o0 = {out_a.x, out_a.y, 0.0f, clean[i].rgba, gpu_flags, 0u};
            PbeLineGpuVertex o1 = {out_b.x, out_b.y, 0.0f, clean[next_v].rgba, gpu_flags, 0u};
            if (gpu_verts->count + 6u > LineLimitVertices() ||
                !DynPush(gpu_verts, &p0) || !DynPush(gpu_verts, &p1) || !DynPush(gpu_verts, &o1) ||
                !DynPush(gpu_verts, &p0) || !DynPush(gpu_verts, &o1) || !DynPush(gpu_verts, &o0))
                ok = 0;
        }
    }

    free(clean);
    free(norms);
    return ok;
}

static int RebuildGeometryForSlot(UINT32 slot, int reset_center_from_local)
{
    LineSlotData *d = &g_data[slot];
    DynBuf flat_pts = {0}, flat_subs = {0};
    DynBuf final_pts = {0}, final_subs = {0};
    DynBuf tris = {0}, cverts = {0}, cloops = {0};
    DynBuf gpu_verts = {0};
    double total_len = 0.0;
    const float r = d->width * 0.5f;
    const float sx = d->scale_x > 0.0f ? d->scale_x : 1.0f;
    const float sy = d->scale_y > 0.0f ? d->scale_y : 1.0f;
    int err = PBE_ERR_OUT_OF_MEMORY;
    int rc;

    tris.elem_size = sizeof(StrokeTri);
    cverts.elem_size = sizeof(ContourVert);
    cloops.elem_size = sizeof(ContourLoop);
    gpu_verts.elem_size = sizeof(PbeLineGpuVertex);

    rc = BuildFlattenedSubpaths(d, sx, sy, &flat_pts, &flat_subs, &total_len);
    if (rc != PBE_OK) { err = rc; goto fail; }
    if (!ApplyDashAndGradient(d, &flat_pts, &flat_subs, total_len, &final_pts, &final_subs)) {
        err = PBE_ERR_OUT_OF_MEMORY;
        goto fail;
    }

    if (final_subs.count == 0u && d->dash_count > 0u) {
        /* Tutti i tratteggi cadono negli spazi vuoti: mantiene bounds dal path appiattito */
        const LinePathPt *fpts = (const LinePathPt *)flat_pts.data;
        float lmin_x = FLT_MAX, lmin_y = FLT_MAX, lmax_x = -FLT_MAX, lmax_y = -FLT_MAX;
        for (uint32_t i = 0u; i < flat_pts.count; ++i) {
            if (fpts[i].x - r < lmin_x) lmin_x = fpts[i].x - r;
            if (fpts[i].y - r < lmin_y) lmin_y = fpts[i].y - r;
            if (fpts[i].x + r > lmax_x) lmax_x = fpts[i].x + r;
            if (fpts[i].y + r > lmax_y) lmax_y = fpts[i].y + r;
        }
        free(flat_pts.data); flat_pts.data = NULL;
        free(flat_subs.data); flat_subs.data = NULL;
        free(final_pts.data); final_pts.data = NULL;
        free(final_subs.data); final_subs.data = NULL;
        if (lmax_x - lmin_x < 1.0f) {
            const float mid = 0.5f * (lmin_x + lmax_x);
            lmin_x = mid - 0.5f; lmax_x = mid + 0.5f;
        }
        if (lmax_y - lmin_y < 1.0f) {
            const float mid = 0.5f * (lmin_y + lmax_y);
            lmin_y = mid - 0.5f; lmax_y = mid + 0.5f;
        }
        const float new_lcx = 0.5f * (lmin_x + lmax_x);
        const float new_lcy = 0.5f * (lmin_y + lmax_y);
        const float new_lbw = lmax_x - lmin_x;
        const float new_lbh = lmax_y - lmin_y;
        const float rot = M.rotation[slot];
        const float cs = cosf(rot), sn = sinf(rot);
        if (reset_center_from_local) {
            d->world_cx = new_lcx;
            d->world_cy = new_lcy;
        } else if (d->local_bw > 0.0f && d->local_bh > 0.0f) {
            const float dlx = (new_lcx - d->local_cx) * sx;
            const float dly = (new_lcy - d->local_cy) * sy;
            d->world_cx += dlx * cs - dly * sn;
            d->world_cy += dlx * sn + dly * cs;
        }
        (void)VertexPoolWriteSlot(slot, NULL, 0u);
        free(d->core_tris); d->core_tris = NULL; d->tri_count = 0u;
        free(d->chunk_aabbs); d->chunk_aabbs = NULL; d->chunk_count = 0u;
        free(d->outline_xy); d->outline_xy = NULL; d->outline_vtx_count = 0u;
        free(d->outline_counts); d->outline_counts = NULL; d->outline_contour_count = 0u;
        d->local_bx = lmin_x; d->local_by = lmin_y;
        d->local_bw = new_lbw; d->local_bh = new_lbh;
        d->local_cx = new_lcx; d->local_cy = new_lcy;
        M.w[slot] = new_lbw * sx;
        M.h[slot] = new_lbh * sy;
        M.x[slot] = d->world_cx - 0.5f * M.w[slot];
        M.y[slot] = d->world_cy - 0.5f * M.h[slot];
        d->world_aabb[0] = M.x[slot];
        d->world_aabb[1] = M.y[slot];
        d->world_aabb[2] = fmaxf(1.0f, M.w[slot]);
        d->world_aabb[3] = fmaxf(1.0f, M.h[slot]);
        g_ln.render_pending = 1;
        return PBE_OK;
    }

    free(flat_pts.data); flat_pts.data = NULL;
    free(flat_subs.data); flat_subs.data = NULL;

    const LinePathPt *pts = (const LinePathPt *)final_pts.data;
    const LineSubpath *subs = (const LineSubpath *)final_subs.data;
    for (uint32_t i = 0u; i < final_subs.count; ++i) {
        if (!TessellateSubpath(d, pts, &subs[i], r, sx, sy,
                               M.r[slot], M.g[slot], M.b[slot], M.a[slot],
                               &tris, &cverts, &cloops)) {
            err = PBE_ERR_OUT_OF_MEMORY;
            goto fail;
        }
    }
    free(final_pts.data); final_pts.data = NULL;
    free(final_subs.data); final_subs.data = NULL;
    if (!tris.count) { err = PBE_ERR_INVALID_ARG; goto fail; }

    /* Calcola bounds locali non ruotati (a scale 1,1) dalla geometria locale */
    const StrokeTri *tarr = (const StrokeTri *)tris.data;
    float lmin_x = FLT_MAX, lmin_y = FLT_MAX, lmax_x = -FLT_MAX, lmax_y = -FLT_MAX;
    for (uint32_t i = 0u; i < tris.count; ++i) {
        const Vec2 v[3] = {tarr[i].a, tarr[i].b, tarr[i].c};
        for (int k = 0; k < 3; ++k) {
            if (v[k].x < lmin_x) lmin_x = v[k].x;
            if (v[k].y < lmin_y) lmin_y = v[k].y;
            if (v[k].x > lmax_x) lmax_x = v[k].x;
            if (v[k].y > lmax_y) lmax_y = v[k].y;
        }
    }
    if (lmax_x - lmin_x < 1.0f) {
        const float mid = 0.5f * (lmin_x + lmax_x);
        lmin_x = mid - 0.5f;
        lmax_x = mid + 0.5f;
    }
    if (lmax_y - lmin_y < 1.0f) {
        const float mid = 0.5f * (lmin_y + lmax_y);
        lmin_y = mid - 0.5f;
        lmax_y = mid + 0.5f;
    }
    const float new_lcx = 0.5f * (lmin_x + lmax_x);
    const float new_lcy = 0.5f * (lmin_y + lmax_y);
    const float new_lbw = lmax_x - lmin_x;
    const float new_lbh = lmax_y - lmin_y;
    const float rot = M.rotation[slot];
    const float cs = cosf(rot), sn = sinf(rot);
    float new_world_cx = d->world_cx;
    float new_world_cy = d->world_cy;

    if (reset_center_from_local) {
        new_world_cx = new_lcx;
        new_world_cy = new_lcy;
    } else if (d->local_bw > 0.0f && d->local_bh > 0.0f) {
        /* Mantiene fisso il centrolinea in coordinate mondo quando cambia width/style */
        const float dlx = (new_lcx - d->local_cx) * sx;
        const float dly = (new_lcy - d->local_cy) * sy;
        new_world_cx += dlx * cs - dly * sn;
        new_world_cy += dlx * sn + dly * cs;
    }

    /* Trasforma core_tris e contours da path-space -> world-space esatto */
    const uint32_t tri_floats = tris.count * 6u;
    const uint32_t chunk_count = (tris.count + LINE_CHUNK_TRIS - 1u) / LINE_CHUNK_TRIS;
    float *core_tris = (float *)malloc((size_t)tri_floats * sizeof(float));
    float *chunk_aabbs = (float *)malloc((size_t)chunk_count * 4u * sizeof(float));
    float *outline_xy = cverts.count ? (float *)malloc((size_t)cverts.count * 2u * sizeof(float)) : NULL;
    uint32_t *outline_counts = cloops.count ? (uint32_t *)malloc((size_t)cloops.count * sizeof(uint32_t)) : NULL;
    if (!core_tris || !chunk_aabbs || (cverts.count && !outline_xy) || (cloops.count && !outline_counts)) {
        free(core_tris); free(chunk_aabbs); free(outline_xy); free(outline_counts);
        goto fail;
    }

    float wmin_x = FLT_MAX, wmin_y = FLT_MAX, wmax_x = -FLT_MAX, wmax_y = -FLT_MAX;
    for (uint32_t c = 0u; c < chunk_count; ++c) {
        const uint32_t t0 = c * LINE_CHUNK_TRIS;
        const uint32_t t1 = (t0 + LINE_CHUNK_TRIS < tris.count) ? t0 + LINE_CHUNK_TRIS : tris.count;
        float cmin_x = FLT_MAX, cmin_y = FLT_MAX, cmax_x = -FLT_MAX, cmax_y = -FLT_MAX;
        for (uint32_t ti = t0; ti < t1; ++ti) {
            const Vec2 v[3] = {tarr[ti].a, tarr[ti].b, tarr[ti].c};
            for (int k = 0; k < 3; ++k) {
                const float lx = (v[k].x - new_lcx) * sx;
                const float ly = (v[k].y - new_lcy) * sy;
                const float wx = new_world_cx + lx * cs - ly * sn;
                const float wy = new_world_cy + lx * sn + ly * cs;
                core_tris[ti * 6u + (uint32_t)(k * 2)] = wx;
                core_tris[ti * 6u + (uint32_t)(k * 2 + 1)] = wy;
                if (wx < cmin_x) cmin_x = wx;
                if (wy < cmin_y) cmin_y = wy;
                if (wx > cmax_x) cmax_x = wx;
                if (wy > cmax_y) cmax_y = wy;
            }
        }
        chunk_aabbs[c * 4u + 0u] = cmin_x;
        chunk_aabbs[c * 4u + 1u] = cmin_y;
        chunk_aabbs[c * 4u + 2u] = cmax_x;
        chunk_aabbs[c * 4u + 3u] = cmax_y;
        if (cmin_x < wmin_x) wmin_x = cmin_x;
        if (cmin_y < wmin_y) wmin_y = cmin_y;
        if (cmax_x > wmax_x) wmax_x = cmax_x;
        if (cmax_y > wmax_y) wmax_y = cmax_y;
    }

    /* Trasforma i contorni in world-space per PbeLineOutlineCopy e AA skirt */
    ContourVert *cvarr = (ContourVert *)cverts.data;
    const ContourLoop *clarr = (const ContourLoop *)cloops.data;
    for (uint32_t i = 0u; i < cverts.count; ++i) {
        const float lx = (cvarr[i].p.x - new_lcx) * sx;
        const float ly = (cvarr[i].p.y - new_lcy) * sy;
        const float wx = new_world_cx + lx * cs - ly * sn;
        const float wy = new_world_cy + lx * sn + ly * cs;
        cvarr[i].p.x = wx;
        cvarr[i].p.y = wy;
        outline_xy[2u * i] = wx;
        outline_xy[2u * i + 1u] = wy;
    }
    for (uint32_t i = 0u; i < cloops.count; ++i)
        outline_counts[i] = clarr[i].count;

    /* Costruisce i vertici GPU: core + frangia AA in pixel mondo */
    const uint32_t gpu_flags = (uint32_t)(M.material[slot] & 3u);
    const float min_world_w = d->width * fminf(sx, sy);
    const float peak_cov = min_world_w < 1.0f ? fmaxf(0.05f, min_world_w) : 1.0f;
    const float aa_width = min_world_w < 1.0f ? (1.0f - 0.15f * min_world_w) : 0.85f;
    if (!DynReserve(&gpu_verts, tris.count * 3u)) {
        free(core_tris); free(chunk_aabbs); free(outline_xy); free(outline_counts);
        goto fail;
    }
    for (uint32_t i = 0u; i < tris.count; ++i) {
        const float *w = core_tris + i * 6u;
        PbeLineGpuVertex v0 = {w[0], w[1], peak_cov, tarr[i].ca, gpu_flags, 0u};
        PbeLineGpuVertex v1 = {w[2], w[3], peak_cov, tarr[i].cb, gpu_flags, 0u};
        PbeLineGpuVertex v2 = {w[4], w[5], peak_cov, tarr[i].cc, gpu_flags, 0u};
        if (!DynPush(&gpu_verts, &v0) || !DynPush(&gpu_verts, &v1) || !DynPush(&gpu_verts, &v2)) {
            free(core_tris); free(chunk_aabbs); free(outline_xy); free(outline_counts);
            goto fail;
        }
    }
    for (uint32_t i = 0u; i < cloops.count; ++i) {
        if (!EmitGpuSkirtForLoop(cvarr + clarr[i].start, clarr[i].count,
                                 aa_width, peak_cov, gpu_flags, &gpu_verts)) {
            free(core_tris); free(chunk_aabbs); free(outline_xy); free(outline_counts);
            goto fail;
        }
    }

    if (!VertexPoolWriteSlot(slot, (const PbeLineGpuVertex *)gpu_verts.data, gpu_verts.count)) {
        free(core_tris); free(chunk_aabbs); free(outline_xy); free(outline_counts);
        goto fail;
    }

    free(d->core_tris); free(d->chunk_aabbs);
    free(d->outline_xy); free(d->outline_counts);
    d->core_tris = core_tris;
    d->tri_count = tris.count;
    d->chunk_aabbs = chunk_aabbs;
    d->chunk_count = chunk_count;
    d->outline_xy = outline_xy;
    d->outline_vtx_count = cverts.count;
    d->outline_counts = outline_counts;
    d->outline_contour_count = cloops.count;
    d->local_bx = lmin_x; d->local_by = lmin_y;
    d->local_bw = new_lbw; d->local_bh = new_lbh;
    d->local_cx = new_lcx; d->local_cy = new_lcy;
    d->world_cx = new_world_cx;
    d->world_cy = new_world_cy;
    d->world_aabb[0] = wmin_x;
    d->world_aabb[1] = wmin_y;
    d->world_aabb[2] = fmaxf(1.0f, wmax_x - wmin_x);
    d->world_aabb[3] = fmaxf(1.0f, wmax_y - wmin_y);

    M.w[slot] = new_lbw * sx;
    M.h[slot] = new_lbh * sy;
    M.x[slot] = d->world_cx - 0.5f * M.w[slot];
    M.y[slot] = d->world_cy - 0.5f * M.h[slot];
    g_ln.render_pending = 1;

    free(tris.data); free(cverts.data); free(cloops.data); free(gpu_verts.data);
    return PBE_OK;

fail:
    free(flat_pts.data); free(flat_subs.data);
    free(final_pts.data); free(final_subs.data);
    free(tris.data); free(cverts.data); free(cloops.data); free(gpu_verts.data);
    return err;
}

static void ShiftGeometryLocked(UINT32 slot, float dx, float dy)
{
    LineSlotData *d = &g_data[slot];
    if (dx == 0.0f && dy == 0.0f) return;
    d->world_cx += dx;
    d->world_cy += dy;
    M.x[slot] += dx;
    M.y[slot] += dy;
    d->world_aabb[0] += dx;
    d->world_aabb[1] += dy;
    for (uint32_t i = 0u; i < d->tri_count * 3u; ++i) {
        d->core_tris[2u * i] += dx;
        d->core_tris[2u * i + 1u] += dy;
    }
    for (uint32_t i = 0u; i < d->chunk_count; ++i) {
        d->chunk_aabbs[4u * i + 0u] += dx;
        d->chunk_aabbs[4u * i + 1u] += dy;
        d->chunk_aabbs[4u * i + 2u] += dx;
        d->chunk_aabbs[4u * i + 3u] += dy;
    }
    for (uint32_t i = 0u; i < d->outline_vtx_count; ++i) {
        d->outline_xy[2u * i] += dx;
        d->outline_xy[2u * i + 1u] += dy;
    }
    if (M.vtx_count[slot]) {
        const UINT32 first = M.vtx_first[slot];
        const UINT32 cnt = M.vtx_count[slot];
        for (UINT32 i = 0u; i < cnt; ++i) {
            g_ln.vertices[first + i].x += dx;
            g_ln.vertices[first + i].y += dy;
        }
        VertexDirtyRange(first, first + cnt);
    }
    g_ln.render_pending = 1;
}

static void UpdateVertexMaterialLocked(UINT32 slot)
{
    const UINT32 cnt = M.vtx_count[slot];
    const UINT32 first = M.vtx_first[slot];
    const uint32_t flags = (uint32_t)(M.material[slot] & 3u);
    if (!cnt) return;
    for (UINT32 i = 0u; i < cnt; ++i)
        g_ln.vertices[first + i].flags = flags;
    VertexDirtyRange(first, first + cnt);
    g_ln.render_pending = 1;
}

static int UpdateUniformVertexColorsLocked(UINT32 slot)
{
    LineSlotData *d = &g_data[slot];
    if (d->grad_count >= 2u) {
        /* Ricolora i vertici con il gradiente modulato da M.a[slot] */
        return RebuildGeometryForSlot(slot, 0);
    }
    const uint32_t rgba = M.rgba8[slot];
    const UINT32 first = M.vtx_first[slot];
    const UINT32 cnt = M.vtx_count[slot];
    for (UINT32 i = 0u; i < cnt; ++i)
        g_ln.vertices[first + i].rgba = rgba;
    if (cnt) VertexDirtyRange(first, first + cnt);
    g_ln.render_pending = 1;
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Validazione percorsi                                                      */
/* ------------------------------------------------------------------------- */
static int ValidateAndCopyPath(const uint8_t *seg_types, uint32_t seg_count,
                               const float *coords, uint32_t coord_count,
                               uint8_t closed,
                               uint8_t **out_types, float **out_coords,
                               uint32_t *out_coord_count)
{
    uint32_t need_coords = 0u;
    int has_move = 0;
    int has_draw = 0;
    if (!seg_types || !seg_count || seg_count > LineLimitPolyPoints())
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < seg_count; ++i) {
        const uint8_t t = seg_types[i];
        if (t == PBE_LINE_SEG_MOVE) {
            need_coords += 2u;
            has_move = 1;
        } else if (t == PBE_LINE_SEG_LINE) {
            if (!has_move) return PBE_ERR_INVALID_ARG;
            need_coords += 2u;
            has_draw = 1;
        } else if (t == PBE_LINE_SEG_QUAD) {
            if (!has_move) return PBE_ERR_INVALID_ARG;
            need_coords += 4u;
            has_draw = 1;
        } else if (t == PBE_LINE_SEG_CUBIC) {
            if (!has_move) return PBE_ERR_INVALID_ARG;
            need_coords += 6u;
            has_draw = 1;
        } else if (t == PBE_LINE_SEG_CLOSE) {
            if (!has_move) return PBE_ERR_INVALID_ARG;
        } else {
            return PBE_ERR_INVALID_ARG;
        }
        if ((uint64_t)need_coords > (uint64_t)LineLimitPolyPoints() * 6u) return PBE_ERR_OUT_OF_MEMORY;
    }
    if (!has_draw || need_coords != coord_count || !coords)
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < coord_count; ++i) {
        if (!isfinite(coords[i])) return PBE_ERR_INVALID_ARG;
    }
    (void)closed;

    uint8_t *nt = (uint8_t *)malloc(seg_count);
    float *nc = (float *)malloc((size_t)coord_count * sizeof(float));
    if (!nt || !nc) { free(nt); free(nc); return PBE_ERR_OUT_OF_MEMORY; }
    memcpy(nt, seg_types, seg_count);
    memcpy(nc, coords, (size_t)coord_count * sizeof(float));
    *out_types = nt;
    *out_coords = nc;
    *out_coord_count = coord_count;
    return PBE_OK;
}

static int PointsToSegments(const float *xy, uint32_t point_count, uint8_t closed,
                            uint8_t **out_types, uint32_t *out_seg_count,
                            float **out_coords, uint32_t *out_coord_count)
{
    if (!xy || point_count < 2u || point_count > LineLimitPolyPoints())
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < point_count * 2u; ++i)
        if (!isfinite(xy[i])) return PBE_ERR_INVALID_ARG;

    uint32_t sc = point_count + (closed ? 1u : 0u);
    uint8_t *types = (uint8_t *)malloc(sc);
    float *coords = (float *)malloc((size_t)point_count * 2u * sizeof(float));
    if (!types || !coords) { free(types); free(coords); return PBE_ERR_OUT_OF_MEMORY; }
    types[0] = PBE_LINE_SEG_MOVE;
    if (!closed && point_count == 3u) {
        types[1] = PBE_LINE_SEG_QUAD;
        sc = 2u;
    } else if (!closed && point_count == 4u) {
        types[1] = PBE_LINE_SEG_CUBIC;
        sc = 2u;
    } else {
        for (uint32_t i = 1u; i < point_count; ++i) types[i] = PBE_LINE_SEG_LINE;
        if (closed) types[point_count] = PBE_LINE_SEG_CLOSE;
    }
    memcpy(coords, xy, (size_t)point_count * 2u * sizeof(float));
    *out_types = types;
    *out_seg_count = sc;
    *out_coords = coords;
    *out_coord_count = point_count * 2u;
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Gestione movimento continuo (QPC)                                         */
/* ------------------------------------------------------------------------- */
static int MovingInsertLocked(UINT32 slot)
{
    if (M.moving_pos[slot] >= 0) return 1;
    if (g_ln.moving_count == 0u)
        (void)QueryPerformanceCounter(&g_ln.motion_last_counter);
    if (!MovingEnsureCapacity(g_ln.moving_count + 1u)) return 0;
    M.moving_pos[slot] = (int32_t)g_ln.moving_count;
    g_moving_slots[g_ln.moving_count++] = slot;
    return 1;
}

static void MovingRemoveLocked(UINT32 slot)
{
    int32_t pos = M.moving_pos[slot];
    if (pos < 0) return;
    const UINT32 last = --g_ln.moving_count;
    if ((UINT32)pos != last) {
        const UINT32 moved = g_moving_slots[last];
        g_moving_slots[pos] = moved;
        M.moving_pos[moved] = pos;
    }
    M.moving_pos[slot] = -1;
}

static int AnimSyncLocked(UINT32 slot)
{
    uint8_t f = 0u;
    if (M.vx[slot] != 0.0f || M.vy[slot] != 0.0f) f |= ANIM_MOVE;
    if (M.sw[slot] != 0.0f || M.sh[slot] != 0.0f) f |= ANIM_SIZE;
    if (M.col_data[slot]) f |= ANIM_COLOR;
    if (M.alpha_speed[slot] != 0.0f) f |= ANIM_ALPHA;
    if (M.path_mode[slot] != PATH_NONE) f |= ANIM_PATH;

    if (f && M.moving_pos[slot] < 0) {
        if (!MovingInsertLocked(slot)) return 0;
    } else if (!f) {
        MovingRemoveLocked(slot);
    }
    M.anim[slot] = f;
    return 1;
}

static void ColoringClearLocked(UINT32 slot)
{
    free(M.col_data[slot]);
    M.col_data[slot] = NULL;
    M.col_count[slot] = 0u;
    M.col_index[slot] = 0u;
    M.col_interval[slot] = 0.0f;
    M.col_timer[slot] = 0.0f;
}

typedef struct LineAnimSnap {
    float vx, vy, sw, sh, alpha_target, alpha_speed;
    float path_x, path_y, path_speed;
    int32_t path_target_id;
    uint32_t path_mask;
    uint8_t path_mode;
} LineAnimSnap;

static void SnapSave(LineAnimSnap *s, UINT32 slot)
{
    s->vx = M.vx[slot]; s->vy = M.vy[slot];
    s->sw = M.sw[slot]; s->sh = M.sh[slot];
    s->alpha_target = M.alpha_target[slot];
    s->alpha_speed = M.alpha_speed[slot];
    s->path_x = M.path_x[slot]; s->path_y = M.path_y[slot];
    s->path_speed = M.path_speed[slot];
    s->path_target_id = M.path_target_id[slot];
    s->path_mask = M.path_mask[slot];
    s->path_mode = M.path_mode[slot];
}

static void SnapRestore(UINT32 slot, const LineAnimSnap *s)
{
    M.vx[slot] = s->vx; M.vy[slot] = s->vy;
    M.sw[slot] = s->sw; M.sh[slot] = s->sh;
    M.alpha_target[slot] = s->alpha_target;
    M.alpha_speed[slot] = s->alpha_speed;
    M.path_x[slot] = s->path_x; M.path_y[slot] = s->path_y;
    M.path_speed[slot] = s->path_speed;
    M.path_target_id[slot] = s->path_target_id;
    M.path_mask[slot] = s->path_mask;
    M.path_mode[slot] = s->path_mode;
}

static int MotionCommit(int32_t id, UINT32 slot, const LineAnimSnap *old, int want_render)
{
    if (!AnimSyncLocked(slot)) {
        SnapRestore(slot, old);
        (void)AnimSyncLocked(slot);
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (!Notify(PBE_NOTIFY_MOTION)) {
        int32_t again;
        EnterCriticalSection(&g_ln.lock);
        again = HashFindSlot(id);
        if (again != EMPTY_SLOT) {
            SnapRestore((UINT32)again, old);
            (void)AnimSyncLocked((UINT32)again);
        }
        LeaveCriticalSection(&g_ln.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (want_render) (void)Notify(PBE_NOTIFY_RENDER);
    return PBE_OK;
}

static int MoveMaskAxes(UINT32 mask, int *allow_x, int *allow_y, int *axis_only)
{
    const UINT32 normal = MOVE_X | MOVE_Y;
    const UINT32 only = MOVE_X_ONLY | MOVE_Y_ONLY;
    UINT32 selected_normal, selected_only;
    if (!mask || (mask & ~(normal | only))) return 0;
    selected_normal = mask & normal;
    selected_only = mask & only;
    if (selected_normal && selected_only) return 0;
    *allow_x = (mask & (MOVE_X | MOVE_X_ONLY)) != 0u;
    *allow_y = (mask & (MOVE_Y | MOVE_Y_ONLY)) != 0u;
    *axis_only = selected_only != 0u;
    return *allow_x || *allow_y;
}

static void PathAbortLocked(UINT32 slot)
{
    M.path_mode[slot] = PATH_NONE;
    M.vx[slot] = M.vy[slot] = 0.0f;
    M.anim[slot] &= (uint8_t)~ANIM_MOVE;
}

static void PathUpdateLocked(double dt)
{
    for (UINT32 i = 0u; i < g_ln.moving_count; ++i) {
        UINT32 slot = g_moving_slots[i];
        uint8_t mode = M.path_mode[slot];
        int allow_x, allow_y, axis_only;
        float tx, ty, dx, dy, distance, speed;
        int32_t target_slot;

        if (mode == PATH_NONE) continue;
        if (mode == PATH_GOTO && g_anim_ext.count) {
            float ex, ey; int edone = 0;
            if (PbeAnimExtStepGotoLocked(&g_anim_ext, M.ids[slot], dt, &ex, &ey, &edone)) {
                float dx = ex - M.x[slot];
                float dy = ey - M.y[slot];
                if (dx != 0.0f || dy != 0.0f) ShiftGeometryLocked(slot, dx, dy);
                M.vx[slot] = M.vy[slot] = 0.0f;
                M.anim[slot] &= (uint8_t)~ANIM_MOVE;
                if (edone) M.path_mode[slot] = PATH_NONE;
                continue;
            }
        }
        if (!MoveMaskAxes(M.path_mask[slot], &allow_x, &allow_y, &axis_only)) {
            PathAbortLocked(slot);
            continue;
        }
        if (mode == PATH_FOLLOW) {
            target_slot = HashFindSlot(M.path_target_id[slot]);
            if (target_slot == EMPTY_SLOT) { PathAbortLocked(slot); continue; }
            tx = M.x[target_slot];
            ty = M.y[target_slot];
        } else {
            tx = M.path_x[slot];
            ty = M.path_y[slot];
        }
        dx = allow_x ? tx - M.x[slot] : 0.0f;
        dy = allow_y ? ty - M.y[slot] : 0.0f;
        if (axis_only && allow_x && allow_y) {
            const float eps = 0.0001f;
            if (fabsf(dx) > eps && fabsf(dy) > eps) {
                float vx_cur = M.vx[slot];
                float vy_cur = M.vy[slot];
                /* Mantieni l'asse gia' attivo finche' non raggiunge il target,
                   evitando lo zig-zag ad ogni frame quando |dx| ~= |dy|. */
                if (vx_cur != 0.0f && vy_cur == 0.0f) {
                    dy = 0.0f;
                } else if (vy_cur != 0.0f && vx_cur == 0.0f) {
                    dx = 0.0f;
                } else if (fabsf(dx) >= fabsf(dy)) {
                    dy = 0.0f;
                } else {
                    dx = 0.0f;
                }
            } else if (fabsf(dx) > eps) {
                dy = 0.0f;
            } else {
                dx = 0.0f;
            }
        }
        distance = (float)sqrt((double)dx * dx + (double)dy * dy);
        speed = M.path_speed[slot];
        if (distance <= 0.0001f || !(speed > 0.0f)) {
            M.vx[slot] = M.vy[slot] = 0.0f;
            M.anim[slot] &= (uint8_t)~ANIM_MOVE;
            if (mode == PATH_GOTO) M.path_mode[slot] = PATH_NONE;
            continue;
        }
        if ((mode == PATH_GOTO || mode == PATH_FOLLOW) && dt > 0.0 && (double)distance <= (double)speed * dt) {
            M.vx[slot] = (float)((double)dx / dt);
            M.vy[slot] = (float)((double)dy / dt);
        } else {
            float scale = speed / distance;
            M.vx[slot] = dx * scale;
            M.vy[slot] = dy * scale;
        }
        if (M.vx[slot] != 0.0f || M.vy[slot] != 0.0f) M.anim[slot] |= ANIM_MOVE;
        else M.anim[slot] &= (uint8_t)~ANIM_MOVE;
    }
}

static uint32_t RandomNext(void)
{
    if (!g_random_state) {
        LARGE_INTEGER qpc;
        (void)QueryPerformanceCounter(&qpc);
        g_random_state = (uint32_t)qpc.LowPart ^ (uint32_t)qpc.HighPart ^ 0x9E3779B9u;
        if (!g_random_state) g_random_state = 0xA341316Cu;
    }
    g_random_state ^= g_random_state << 13;
    g_random_state ^= g_random_state >> 17;
    g_random_state ^= g_random_state << 5;
    return g_random_state;
}

static void RandomDirVel(uint32_t dir, int ax, int ay, int only, float speed,
                         float *vx, float *vy)
{
    const float k = 0.70710678118f;
    *vx = 0.0f; *vy = 0.0f;
    if (ax && ay && !only) {
        switch (dir & 7u) {
            case 0u: *vx = -speed; break;
            case 1u: *vx = speed; break;
            case 2u: *vy = -speed; break;
            case 3u: *vy = speed; break;
            case 4u: *vx = -speed * k; *vy = -speed * k; break;
            case 5u: *vx = speed * k;  *vy = -speed * k; break;
            case 6u: *vx = -speed * k; *vy = speed * k; break;
            default: *vx = speed * k;  *vy = speed * k; break;
        }
    } else if (ax && ay) {
        switch (dir & 3u) {
            case 0u: *vx = -speed; break;
            case 1u: *vx = speed; break;
            case 2u: *vy = -speed; break;
            default: *vy = speed; break;
        }
    } else if (ax) *vx = (dir & 1u) ? speed : -speed;
    else *vy = (dir & 1u) ? speed : -speed;
}

static int BatchSlots(const int32_t *ids, UINT32 count)
{
    if (count > g_bslots_cap) {
        UINT32 cap = NextPowerOfTwo(count);
        size_t bytes;
        int32_t *p;
        if (!cap || !CheckedMulSize((size_t)cap, sizeof(int32_t), &bytes)) return 0;
        p = (int32_t *)realloc(g_bslots, bytes);
        if (!p) return 0;
        g_bslots = p;
        g_bslots_cap = cap;
    }
    for (UINT32 i = 0u; i < count; ++i)
        g_bslots[i] = HashFindSlot(ids[i]);
    return 1;
}

static void BatchCancelLocked(UINT32 slot, UINT32 what)
{
    if (what & ANIM_PATH) PathAbortLocked(slot);
    if (what & ANIM_MOVE) { M.vx[slot] = M.vy[slot] = 0.0f; }
    if (what & ANIM_SIZE) { M.sw[slot] = M.sh[slot] = 0.0f; }
    if (what & ANIM_ALPHA) M.alpha_speed[slot] = 0.0f;
    if (what & ANIM_COLOR) ColoringClearLocked(slot);
    (void)AnimSyncLocked(slot);
}

static int BatchMotionDone(const int32_t *ids, UINT32 count, UINT32 what,
                           int render, int applied)
{
    if (applied <= 0) return applied;
    if (!Notify(PBE_NOTIFY_MOTION)) {
        EnterCriticalSection(&g_ln.lock);
        if (BatchSlots(ids, count))
            for (UINT32 i = 0u; i < count; ++i)
                if (g_bslots[i] != EMPTY_SLOT) BatchCancelLocked((UINT32)g_bslots[i], what);
        LeaveCriticalSection(&g_ln.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (render) (void)Notify(PBE_NOTIFY_RENDER);
    return applied;
}

static int BArrFinite(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!isfinite(v[i])) return 0;
    return 1;
}
static int BArrPositive(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!(v[i] > 0.0f && v[i] <= FLT_MAX)) return 0;
    return 1;
}
static int BArrColor01(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!ValidColor01(v[i])) return 0;
    return 1;
}

/* ------------------------------------------------------------------------- */
/* Creazione, rimozione, ciclo vita                                          */
/* ------------------------------------------------------------------------- */
PbeLineScene *PbeLineOpen(PbeNotifyFn fn, void *ctx)
{
    if (g_ln.open) return NULL;
    memset(&g_ln, 0, sizeof(g_ln));
    memset(&M, 0, sizeof(M));
    g_data = NULL;
    g_capacity = 0u;
    g_free_top = EMPTY_SLOT;
    g_free_count = 0u;
    g_hash_block = g_hash_ids = g_hash_slots = NULL;
    g_hash_capacity = g_hash_count = 0u;
    g_direct = 0; g_direct_base = 0;
    g_render_capacity = 0u;
    g_moving_slots = NULL;
    g_moving_capacity = 0u;
    g_z_order_dirty = 0;
    g_bslots = NULL;
    g_bslots_cap = 0u;
    if (!QueryPerformanceFrequency(&g_ln.qpc_frequency) ||
        g_ln.qpc_frequency.QuadPart <= 0)
        return NULL;
    InitializeCriticalSection(&g_ln.lock);
    g_ln.notify = fn;
    g_ln.notify_ctx = ctx;
    g_ln.open = 1;
    ColOpen();
    WidgetColOpen();
    return &g_ln;
}

void PbeLineActivate(void)
{
    InterlockedExchange(&g_ln.attached, 1);
}

void PbeLineClose(void)
{
    InterlockedExchange(&g_ln.attached, 0);
    ColClose();
    WidgetColClose();
    if (!g_ln.open) return;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < g_ln.used; ++i) {
        if (M.block) free(M.col_data[i]);
        if (M.live && M.live[i]) SlotDataFree(&g_data[i]);
    }
    PbeMemFree(M.block, g_line_block_vm); memset(&M, 0, sizeof(M));
    g_line_block_vm = 0u; g_line_block_bytes = 0u;
    free(g_data); g_data = NULL;
    free(g_hash_block); g_hash_block = g_hash_ids = g_hash_slots = NULL;
    free(g_ln.render_order); g_ln.render_order = NULL;
    PbeMemFree(g_ln.vertices, g_line_vtx_vm); g_ln.vertices = NULL;
    g_line_vtx_vm = 0u;
    free(g_ln.extrude); g_ln.extrude = NULL;
    g_ln.extrude_capacity = g_ln.extrude_count = 0u;
    g_ln.extrude_dirty = 0;
    free(g_ln.blend_mode); g_ln.blend_mode = NULL; g_ln.blend_capacity = g_ln.blend_nonzero_count = 0u;
    free(g_ln.clip_id); g_ln.clip_id = NULL; g_ln.clip_capacity = g_ln.clip_nonzero_count = 0u;
    free(g_line_tags); g_line_tags = NULL; g_line_tags_cap = 0u; g_line_active_tag = 0u;
    PbeAnimExtClearLocked(&g_anim_ext);
    free(g_moving_slots); g_moving_slots = NULL;
    free(g_bslots); g_bslots = NULL;
    g_capacity = g_hash_capacity = g_hash_count = g_render_capacity = g_moving_capacity = g_bslots_cap = 0u;
    g_free_top = EMPTY_SLOT; g_free_count = 0u;
    g_direct = 0; g_direct_base = 0;
    g_z_order_dirty = 0;
    LeaveCriticalSection(&g_ln.lock);
    DeleteCriticalSection(&g_ln.lock);
    memset(&g_ln, 0, sizeof(g_ln));
}

static int LineCreateInternal(int32_t id, uint8_t *seg_types, uint32_t seg_count,
                              float *seg_coords, uint32_t coord_count, uint8_t closed,
                              float width, float r, float g, float b, float a,
                              uint32_t cap, uint32_t join, float miter_limit,
                              float tolerance, int32_t z)
{
    UINT32 slot;
    if (!IsAttached()) { free(seg_types); free(seg_coords); return PBE_ERR_NOT_INITIALIZED; }
    if (!isfinite(width) || width <= 0.0f ||
        !ValidColor01(r) || !ValidColor01(g) || !ValidColor01(b) || !ValidColor01(a) ||
        cap > PBE_LINE_CAP_SQUARE || join > PBE_LINE_JOIN_BEVEL ||
        !isfinite(miter_limit) || miter_limit < 1.0f ||
        !isfinite(tolerance) || tolerance < LINE_MIN_TOLERANCE) {
        free(seg_types); free(seg_coords);
        return PBE_ERR_INVALID_ARG;
    }

    EnterCriticalSection(&g_ln.lock);
    if (HashFindSlot(id) != EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        free(seg_types); free(seg_coords);
        return PBE_ERR_DUPLICATE_ID;
    }
    if (g_free_top != EMPTY_SLOT) {
        slot = (UINT32)g_free_top;
        g_free_top = M.free_next[slot];
        --g_free_count;
    } else {
        if (!SlotsEnsureCapacity(g_ln.used + 1u)) {
            LeaveCriticalSection(&g_ln.lock);
            free(seg_types); free(seg_coords);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        slot = g_ln.used++;
    }
    if (!HashEnsureForInsert() || !RenderEnsureCapacity(g_ln.render_used + 1u)) {
        M.free_next[slot] = g_free_top;
        g_free_top = (int32_t)slot;
        ++g_free_count;
        LeaveCriticalSection(&g_ln.lock);
        free(seg_types); free(seg_coords);
        return PBE_ERR_OUT_OF_MEMORY;
    }

    memset(&g_data[slot], 0, sizeof(LineSlotData));
    g_data[slot].gen = g_next_gen++;
    g_data[slot].seg_types = seg_types;
    g_data[slot].seg_count = seg_count;
    g_data[slot].seg_coords = seg_coords;
    g_data[slot].coord_count = coord_count;
    g_data[slot].path_closed = closed ? 1u : 0u;
    g_data[slot].width = width;
    g_data[slot].cap = (uint8_t)cap;
    g_data[slot].join = (uint8_t)join;
    g_data[slot].miter_limit = miter_limit;
    g_data[slot].tolerance = tolerance;
    g_data[slot].scale_x = 1.0f;
    g_data[slot].scale_y = 1.0f;

    M.ids[slot] = id;
    M.rotation[slot] = 0.0f;
    M.z_index[slot] = z;
    M.r[slot] = r; M.g[slot] = g; M.b[slot] = b; M.a[slot] = a;
    M.rgba8[slot] = PackRGBA8(r, g, b, a);
    M.material[slot] = PBE_MATERIAL_LIT;
    M.vx[slot] = M.vy[slot] = 0.0f;
    M.sw[slot] = M.sh[slot] = 0.0f;
    M.alpha_target[slot] = a;
    M.alpha_speed[slot] = 0.0f;
    M.path_x[slot] = M.path_y[slot] = M.path_speed[slot] = 0.0f;
    M.path_target_id[slot] = 0;
    M.path_mask[slot] = 0u;
    M.path_mode[slot] = PATH_NONE;
    M.col_data[slot] = NULL;
    M.col_interval[slot] = M.col_timer[slot] = 0.0f;
    M.col_count[slot] = M.col_index[slot] = 0u;
    M.anim[slot] = 0u;
    M.moving_pos[slot] = -1;
    M.vtx_first[slot] = M.vtx_count[slot] = M.vtx_cap[slot] = 0u;
    M.live[slot] = 1u;
    if (g_ln.blend_mode && slot < g_ln.blend_capacity) {
        if (g_ln.blend_mode[slot] && g_ln.blend_nonzero_count) --g_ln.blend_nonzero_count;
        g_ln.blend_mode[slot] = 0u;
    }
    if (g_ln.clip_id && slot < g_ln.clip_capacity) {
        if (g_ln.clip_id[slot] && g_ln.clip_nonzero_count) --g_ln.clip_nonzero_count;
        g_ln.clip_id[slot] = 0u;
    }
    if (g_line_active_tag || g_line_tags) {
        if (LineEnsureTagsLocked(slot + 1u))
            g_line_tags[slot] = g_line_active_tag;
    }

    {
        int build_rc = RebuildGeometryForSlot(slot, 1);
        if (build_rc != PBE_OK) {
            SlotDataFree(&g_data[slot]);
            M.live[slot] = 0u;
            M.free_next[slot] = g_free_top;
            g_free_top = (int32_t)slot;
            ++g_free_count;
            LeaveCriticalSection(&g_ln.lock);
            return build_rc;
        }
    }
    M.path_x[slot] = M.x[slot];
    M.path_y[slot] = M.y[slot];

    ++g_ln.count;
    if (!HashInsert(id, (int32_t)slot)) {
        --g_ln.count;
        VertexPoolKillSlice(M.vtx_first[slot], M.vtx_count[slot]);
        SlotDataFree(&g_data[slot]);
        M.live[slot] = 0u;
        M.vtx_first[slot] = M.vtx_count[slot] = M.vtx_cap[slot] = 0u;
        M.free_next[slot] = g_free_top;
        g_free_top = (int32_t)slot;
        ++g_free_count;
        if (!g_ln.count) {
            g_direct = 0;
            g_direct_base = 0;
        }
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    M.order_pos[slot] = (int32_t)g_ln.render_used;
    g_ln.render_order[g_ln.render_used++] = slot;
    ++g_ln.render_count;
    if (z != 0) ++g_ln.z_nonzero_count;
    if (g_ln.z_nonzero_count) g_z_order_dirty = 1;
    g_ln.render_pending = 1;
    LeaveCriticalSection(&g_ln.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LinePath(int32_t id, const uint8_t *seg_types, uint32_t seg_count,
             const float *coords, uint32_t coord_count, uint8_t closed,
             float width, float r, float g, float b, float a,
             uint32_t cap, uint32_t join, float miter_limit,
             float tolerance, int32_t z)
{
    uint8_t *nt = NULL;
    float *nc = NULL;
    uint32_t ncc = 0u;
    int rc = ValidateAndCopyPath(seg_types, seg_count, coords, coord_count,
                                 closed, &nt, &nc, &ncc);
    if (rc != PBE_OK) return rc;
    return LineCreateInternal(id, nt, seg_count, nc, ncc, closed, width,
                              r, g, b, a, cap, join, miter_limit, tolerance, z);
}

int LinePolyline(int32_t id, const float *xy, uint32_t point_count, uint8_t closed,
                 float width, float r, float g, float b, float a,
                 uint32_t cap, uint32_t join, float miter_limit,
                 float tolerance, int32_t z)
{
    uint8_t *nt = NULL;
    float *nc = NULL;
    uint32_t nsc = 0u, ncc = 0u;
    int rc = PointsToSegments(xy, point_count, closed, &nt, &nsc, &nc, &ncc);
    if (rc != PBE_OK) return rc;
    return LineCreateInternal(id, nt, nsc, nc, ncc, closed, width,
                              r, g, b, a, cap, join, miter_limit, tolerance, z);
}

int Line(int32_t id, const float *xy, uint32_t point_count, float width,
         float r, float g, float b, float a, int32_t z)
{
    return LinePolyline(id, xy, point_count, 0u, width, r, g, b, a,
                        PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND, 4.0f,
                        PBE_LINE_DEFAULT_TOLERANCE, z);
}

static void SlotReleaseLocked(UINT32 slot)
{
    const int32_t id = M.ids[slot];
    const int32_t pos = M.order_pos[slot];
    if (pos >= 0 && (UINT32)pos < g_ln.render_used) {
        g_ln.render_order[pos] = INVALID_SLOT;
        --g_ln.render_count;
    }
    if (M.z_index[slot] != 0 && g_ln.z_nonzero_count) --g_ln.z_nonzero_count;
    MovingRemoveLocked(slot);
    ColoringClearLocked(slot);
    M.vx[slot] = M.vy[slot] = 0.0f;
    M.sw[slot] = M.sh[slot] = 0.0f;
    M.alpha_target[slot] = M.alpha_speed[slot] = 0.0f;
    M.path_x[slot] = M.path_y[slot] = M.path_speed[slot] = 0.0f;
    M.path_target_id[slot] = 0;
    M.path_mask[slot] = 0u;
    M.path_mode[slot] = PATH_NONE;
    M.anim[slot] = 0u;
    M.z_index[slot] = 0;
    VertexPoolKillSlice(M.vtx_first[slot], M.vtx_count[slot]);
    SlotDataFree(&g_data[slot]);
    if (g_ln.extrude && slot < g_ln.extrude_capacity) {
        if (g_ln.extrude[slot].height > 0.0f && g_ln.extrude_count) --g_ln.extrude_count;
        memset(&g_ln.extrude[slot], 0, sizeof(PbeExtrude));
        g_ln.extrude_dirty = 1;
    }
    if (g_ln.blend_mode && slot < g_ln.blend_capacity && g_ln.blend_mode[slot]) {
        if (g_ln.blend_nonzero_count) --g_ln.blend_nonzero_count;
        g_ln.blend_mode[slot] = 0u;
    }
    if (g_ln.clip_id && slot < g_ln.clip_capacity && g_ln.clip_id[slot]) {
        if (g_ln.clip_nonzero_count) --g_ln.clip_nonzero_count;
        g_ln.clip_id[slot] = 0u;
    }
    if (g_line_tags && slot < g_line_tags_cap) g_line_tags[slot] = 0u;
    HashRemove(id);
    M.live[slot] = 0u;
    M.order_pos[slot] = EMPTY_SLOT;
    M.vtx_first[slot] = M.vtx_count[slot] = M.vtx_cap[slot] = 0u;
    M.free_next[slot] = g_free_top;
    g_free_top = (int32_t)slot;
    ++g_free_count;
    --g_ln.count;
    if (!g_ln.count) {
        g_direct = 0;
        g_direct_base = 0;
    }
    g_ln.render_pending = 1;
}

int LineRemove(int32_t id)
{
    int32_t slot;
    int motion_stopped;
    UINT32 moving_before;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_NOT_FOUND;
    }
    moving_before = g_ln.moving_count;
    SlotReleaseLocked((UINT32)slot);
    motion_stopped = moving_before != 0u && g_ln.moving_count == 0u;
    LeaveCriticalSection(&g_ln.lock);
    WidgetColForgetLine(id);
    ColCheck();
    if (motion_stopped) (void)Notify(PBE_NOTIFY_MOTION);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineRemoveBatch(const int32_t *ids, UINT32 count)
{
    int removed = 0;
    int motion_stopped;
    UINT32 moving_before;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && !ids) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    EnterCriticalSection(&g_ln.lock);
    moving_before = g_ln.moving_count;
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        SlotReleaseLocked((UINT32)slot);
        ++removed;
    }
    motion_stopped = moving_before != 0u && g_ln.moving_count == 0u;
    LeaveCriticalSection(&g_ln.lock);
    if (removed) {
        for (UINT32 i = 0u; i < count; ++i) WidgetColForgetLine(ids[i]);
        ColCheck();
        if (motion_stopped) (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return removed;
}

int LineExists(int32_t id)
{
    int found;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_ln.lock);
    found = HashFindSlot(id) != EMPTY_SLOT;
    LeaveCriticalSection(&g_ln.lock);
    return found;
}

int LineExistsBatch(const int32_t *ids, UINT32 count, uint8_t *out)
{
    int hits = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !out)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        uint8_t ex = HashFindSlot(ids[i]) != EMPTY_SLOT ? 1u : 0u;
        out[i] = ex;
        hits += ex;
    }
    LeaveCriticalSection(&g_ln.lock);
    return hits;
}

/* ------------------------------------------------------------------------- */
/* Modifica percorso, trasformazioni e stile                                 */
/* ------------------------------------------------------------------------- */
static int LineReplacePathLocked(UINT32 slot, uint8_t *nt, uint32_t nsc,
                                 float *nc, uint32_t ncc, uint8_t closed)
{
    LineSlotData *d = &g_data[slot];
    uint8_t *old_types = d->seg_types;
    float *old_coords = d->seg_coords;
    uint32_t old_sc = d->seg_count, old_cc = d->coord_count;
    uint8_t old_closed = d->path_closed;
    float old_sx = d->scale_x, old_sy = d->scale_y;

    d->seg_types = nt; d->seg_count = nsc;
    d->seg_coords = nc; d->coord_count = ncc;
    d->path_closed = closed ? 1u : 0u;
    d->scale_x = 1.0f; d->scale_y = 1.0f;

    {
        int build_rc = RebuildGeometryForSlot(slot, 1);
        if (build_rc != PBE_OK) {
            d->seg_types = old_types; d->seg_count = old_sc;
            d->seg_coords = old_coords; d->coord_count = old_cc;
            d->path_closed = old_closed;
            d->scale_x = old_sx; d->scale_y = old_sy;
            free(nt); free(nc);
            return build_rc;
        }
    }
    free(old_types);
    free(old_coords);
    return PBE_OK;
}

int LineSetPath(int32_t id, const uint8_t *seg_types, uint32_t seg_count,
                const float *coords, uint32_t coord_count, uint8_t closed)
{
    uint8_t *nt = NULL;
    float *nc = NULL;
    uint32_t ncc = 0u;
    int rc;
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    rc = ValidateAndCopyPath(seg_types, seg_count, coords, coord_count,
                               closed, &nt, &nc, &ncc);
    if (rc != PBE_OK) return rc;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        free(nt); free(nc);
        return PBE_ERR_NOT_FOUND;
    }
    rc = LineReplacePathLocked((UINT32)slot, nt, seg_count, nc, ncc, closed);
    LeaveCriticalSection(&g_ln.lock);
    if (rc == PBE_OK) {
        ColCheck();
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return rc;
}

int LineSetPoints(int32_t id, const float *xy, uint32_t point_count, uint8_t closed)
{
    uint8_t *nt = NULL;
    float *nc = NULL;
    uint32_t nsc = 0u, ncc = 0u;
    int rc;
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    rc = PointsToSegments(xy, point_count, closed, &nt, &nsc, &nc, &ncc);
    if (rc != PBE_OK) return rc;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        free(nt); free(nc);
        return PBE_ERR_NOT_FOUND;
    }
    rc = LineReplacePathLocked((UINT32)slot, nt, nsc, nc, ncc, closed);
    LeaveCriticalSection(&g_ln.lock);
    if (rc == PBE_OK) {
        ColCheck();
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return rc;
}

int LineMove(int32_t id, uint32_t mask, float x, float y)
{
    int32_t slot;
    float dx = 0.0f, dy = 0.0f;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    if ((mask & MOVE_X) && !isfinite(x)) return PBE_ERR_INVALID_ARG;
    if ((mask & MOVE_Y) && !isfinite(y)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (mask & MOVE_X) dx = x - M.x[slot];
    if (mask & MOVE_Y) dy = y - M.y[slot];
    ShiftGeometryLocked((UINT32)slot, dx, dy);
    LeaveCriticalSection(&g_ln.lock);
    if (dx != 0.0f || dy != 0.0f) {
        ColCheck();
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return PBE_OK;
}

int LineSize(int32_t id, uint32_t mask, float w, float h)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    if ((mask & SIZE_W) && (!isfinite(w) || w <= 0.0f)) return PBE_ERR_INVALID_ARG;
    if ((mask & SIZE_H) && (!isfinite(h) || h <= 0.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    {
        LineSlotData *d = &g_data[slot];
        const float old_x = M.x[slot], old_y = M.y[slot];
        const float old_sx = d->scale_x, old_sy = d->scale_y;
        const float old_wcx = d->world_cx, old_wcy = d->world_cy;
        const float nw = (mask & SIZE_W) ? w : M.w[slot];
        const float nh = (mask & SIZE_H) ? h : M.h[slot];
        int build_rc;
        d->scale_x = nw / d->local_bw;
        d->scale_y = nh / d->local_bh;
        d->world_cx = old_x + 0.5f * nw;
        d->world_cy = old_y + 0.5f * nh;
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            d->scale_x = old_sx; d->scale_y = old_sy;
            d->world_cx = old_wcx; d->world_cy = old_wcy;
            LeaveCriticalSection(&g_ln.lock);
            return build_rc;
        }
        ShiftGeometryLocked((UINT32)slot, old_x - M.x[slot], old_y - M.y[slot]);
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineScale(int32_t id, uint32_t mask, float sx, float sy)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    if ((mask & SIZE_W) && (!isfinite(sx) || sx <= 0.0f)) return PBE_ERR_INVALID_ARG;
    if ((mask & SIZE_H) && (!isfinite(sy) || sy <= 0.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    {
        LineSlotData *d = &g_data[slot];
        const float old_sx = d->scale_x, old_sy = d->scale_y;
        int build_rc;
        if (mask & SIZE_W) d->scale_x = sx;
        if (mask & SIZE_H) d->scale_y = sy;
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            d->scale_x = old_sx; d->scale_y = old_sy;
            LeaveCriticalSection(&g_ln.lock);
            return build_rc;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineWidth(int32_t id, float width)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(width) || width <= 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    {
        LineSlotData *d = &g_data[slot];
        const float old_w = d->width;
        if (old_w != width) {
            int build_rc;
            d->width = width;
            build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
            if (build_rc != PBE_OK) {
                d->width = old_w;
                LeaveCriticalSection(&g_ln.lock);
                return build_rc;
            }
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineRotation(int32_t id, float degrees)
{
    int32_t slot;
    float radians;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(degrees)) return PBE_ERR_INVALID_ARG;
    radians = degrees * (float)(M_PI / 180.0);
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (M.rotation[slot] != radians) {
        const float old_rot = M.rotation[slot];
        int build_rc;
        M.rotation[slot] = radians;
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            M.rotation[slot] = old_rot;
            LeaveCriticalSection(&g_ln.lock);
            return build_rc;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineStyle(int32_t id, uint32_t cap, uint32_t join, float miter_limit)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (cap > PBE_LINE_CAP_SQUARE || join > PBE_LINE_JOIN_BEVEL ||
        !isfinite(miter_limit) || miter_limit < 1.0f)
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    {
        LineSlotData *d = &g_data[slot];
        const uint8_t old_cap = d->cap, old_join = d->join;
        const float old_miter = d->miter_limit;
        int build_rc;
        d->cap = (uint8_t)cap;
        d->join = (uint8_t)join;
        d->miter_limit = miter_limit;
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            d->cap = old_cap; d->join = old_join; d->miter_limit = old_miter;
            LeaveCriticalSection(&g_ln.lock);
            return build_rc;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineCap(int32_t id, uint32_t cap)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (cap > PBE_LINE_CAP_SQUARE) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (g_data[slot].cap != (uint8_t)cap) {
        const uint8_t old_cap = g_data[slot].cap;
        int build_rc;
        g_data[slot].cap = (uint8_t)cap;
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            g_data[slot].cap = old_cap;
            LeaveCriticalSection(&g_ln.lock);
            return build_rc;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineJoin(int32_t id, uint32_t join, float miter_limit)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (join > PBE_LINE_JOIN_BEVEL ||
        !isfinite(miter_limit) || miter_limit < 1.0f)
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    {
        LineSlotData *d = &g_data[slot];
        if (d->join != (uint8_t)join || d->miter_limit != miter_limit) {
            const uint8_t old_join = d->join;
            const float old_miter = d->miter_limit;
            int build_rc;
            d->join = (uint8_t)join;
            d->miter_limit = miter_limit;
            build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
            if (build_rc != PBE_OK) {
                d->join = old_join;
                d->miter_limit = old_miter;
                LeaveCriticalSection(&g_ln.lock);
                return build_rc;
            }
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineGetStyle(int32_t id, uint32_t *cap, uint32_t *join, float *miter)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (cap) *cap = (uint32_t)g_data[slot].cap;
    if (join) *join = (uint32_t)g_data[slot].join;
    if (miter) *miter = g_data[slot].miter_limit;
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

int LineSetTolerance(int32_t id, float tolerance)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(tolerance) || tolerance < LINE_MIN_TOLERANCE)
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    {
        LineSlotData *d = &g_data[slot];
        const float old_tol = d->tolerance;
        if (old_tol != tolerance) {
            int build_rc;
            d->tolerance = tolerance;
            build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
            if (build_rc != PBE_OK) {
                d->tolerance = old_tol;
                LeaveCriticalSection(&g_ln.lock);
                return build_rc;
            }
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    ColCheck();
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineColor(int32_t id, uint32_t mask, float r, float g, float b, float a)
{
    int32_t slot;
    int rc = PBE_OK, fade_cancelled = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(COLOR_R | COLOR_G | COLOR_B | COLOR_A))) return PBE_ERR_INVALID_ARG;
    if ((mask & COLOR_R) && !ValidColor01(r)) return PBE_ERR_INVALID_ARG;
    if ((mask & COLOR_G) && !ValidColor01(g)) return PBE_ERR_INVALID_ARG;
    if ((mask & COLOR_B) && !ValidColor01(b)) return PBE_ERR_INVALID_ARG;
    if ((mask & COLOR_A) && !ValidColor01(a)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (mask & COLOR_R) M.r[slot] = r;
    if (mask & COLOR_G) M.g[slot] = g;
    if (mask & COLOR_B) M.b[slot] = b;
    if (mask & COLOR_A) {
        M.a[slot] = a;
        M.alpha_target[slot] = a;
        if (M.alpha_speed[slot] != 0.0f) {
            M.alpha_speed[slot] = 0.0f;
            (void)AnimSyncLocked((UINT32)slot);
            fade_cancelled = 1;
        }
    }
    M.rgba8[slot] = PackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
    if (g_data[slot].grad_count) {
        free(g_data[slot].grad_stops);
        g_data[slot].grad_stops = NULL;
        g_data[slot].grad_count = 0u;
        rc = RebuildGeometryForSlot((UINT32)slot, 0);
    } else {
        rc = UpdateUniformVertexColorsLocked((UINT32)slot);
    }
    LeaveCriticalSection(&g_ln.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int LineTransparency(int32_t id, float a)
{
    int32_t slot;
    int rc = PBE_OK, motion_changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!ValidColor01(a)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    M.a[slot] = a;
    M.alpha_target[slot] = a;
    if (M.alpha_speed[slot] != 0.0f) {
        M.alpha_speed[slot] = 0.0f;
        (void)AnimSyncLocked((UINT32)slot);
        motion_changed = 1;
    }
    M.rgba8[slot] = PackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
    rc = UpdateUniformVertexColorsLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (motion_changed) (void)Notify(PBE_NOTIFY_MOTION);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int LineTransparencyBatch(const int32_t *ids, UINT32 count, const float *alphas, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, visual = 0, motion_changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !alphas || !nvalues || !BArrColor01(alphas, nvalues))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float a = alphas[k];
            if (M.a[s] != a) {
                M.a[s] = a;
                M.rgba8[s] = PackRGBA8(M.r[s], M.g[s], M.b[s], a);
                (void)UpdateUniformVertexColorsLocked((UINT32)s);
                visual = 1;
            }
            M.alpha_target[s] = a;
            if (M.alpha_speed[s] != 0.0f) {
                M.alpha_speed[s] = 0.0f;
                (void)AnimSyncLocked((UINT32)s);
                motion_changed = 1;
            }
            ++applied;
        }
        if (++k == nvalues) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (motion_changed) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineTransparencyTo(int32_t id, float alpha, float speed)
{
    int32_t slot;
    LineAnimSnap old;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!ValidColor01(alpha) || !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    SnapSave(&old, (UINT32)slot);
    M.alpha_target[slot] = alpha;
    M.alpha_speed[slot] = M.a[slot] == alpha ? 0.0f : speed;
    if (g_anim_ext.count && M.a[slot] != alpha)
        (void)PbeAnimExtBeginAlphaLocked(&g_anim_ext, id, M.a[slot], alpha, speed);
    changed = M.alpha_speed[slot] != old.alpha_speed || old.alpha_target != alpha;
    return MotionCommit(id, (UINT32)slot, &old, changed);
}

int LineTransparencyToBatch(const int32_t *ids, UINT32 count,
                            const float *alpha_speed, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !alpha_speed || !nvalues ||
        !CheckedMulSize((size_t)nvalues, 2u, &n2))
        return PBE_ERR_INVALID_ARG;
    for (UINT32 j = 0u; j < nvalues; ++j) {
        if (!ValidColor01(alpha_speed[2u * j]) ||
            !(alpha_speed[2u * j + 1u] > 0.0f && alpha_speed[2u * j + 1u] <= FLT_MAX))
            return PBE_ERR_INVALID_ARG;
    }
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float alpha = alpha_speed[2u * k], speed = alpha_speed[2u * k + 1u];
            const float old_target = M.alpha_target[s], old_speed = M.alpha_speed[s];
            M.alpha_target[s] = alpha;
            M.alpha_speed[s] = M.a[s] == alpha ? 0.0f : speed;
            if (!AnimSyncLocked((UINT32)s)) {
                M.alpha_target[s] = old_target; M.alpha_speed[s] = old_speed;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if (M.alpha_speed[s] != old_speed || old_target != alpha) render = 1;
            ++applied;
        }
        if (++k == nvalues) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_ALPHA, render, applied);
}

int LineGradient(int32_t id, const float *offsets, const float *rgba, uint32_t count)
{
    int32_t slot;
    LineGradStop *stops;
    int rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!offsets || !rgba || count < 2u || count > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    if (g_limit_gradient_stops && count > g_limit_gradient_stops)
        return PBE_ERR_OUT_OF_MEMORY;
    for (uint32_t i = 0u; i < count; ++i) {
        if (!isfinite(offsets[i]) || offsets[i] < 0.0f || offsets[i] > 1.0f)
            return PBE_ERR_INVALID_ARG;
        if (i && offsets[i] < offsets[i - 1u]) return PBE_ERR_INVALID_ARG;
        for (int c = 0; c < 4; ++c)
            if (!ValidColor01(rgba[i * 4u + (uint32_t)c])) return PBE_ERR_INVALID_ARG;
    }
    stops = (LineGradStop *)malloc((size_t)count * sizeof(LineGradStop));
    if (!stops) return PBE_ERR_OUT_OF_MEMORY;
    for (uint32_t i = 0u; i < count; ++i) {
        stops[i].t = offsets[i];
        stops[i].r = rgba[i * 4u + 0u];
        stops[i].g = rgba[i * 4u + 1u];
        stops[i].b = rgba[i * 4u + 2u];
        stops[i].a = rgba[i * 4u + 3u];
    }
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        free(stops);
        return PBE_ERR_NOT_FOUND;
    }
    {
        LineSlotData *d = &g_data[slot];
        LineGradStop *old_stops = d->grad_stops;
        uint32_t old_count = d->grad_count;
        d->grad_stops = stops;
        d->grad_count = count;
        rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (rc != PBE_OK) {
            d->grad_stops = old_stops;
            d->grad_count = old_count;
            free(stops);
        } else {
            free(old_stops);
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int LineGradientClear(int32_t id)
{
    int32_t slot;
    int rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (g_data[slot].grad_count) {
        free(g_data[slot].grad_stops);
        g_data[slot].grad_stops = NULL;
        g_data[slot].grad_count = 0u;
        rc = RebuildGeometryForSlot((UINT32)slot, 0);
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int LineDash(int32_t id, const float *pattern, uint32_t count, float offset)
{
    int32_t slot;
    float *pat;
    double sum = 0.0;
    int rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!pattern || !count || count > INT32_MAX || count > UINT32_MAX / 2u ||
        !isfinite(offset))
        return PBE_ERR_INVALID_ARG;
    if (g_limit_dash_segments && count > g_limit_dash_segments)
        return PBE_ERR_OUT_OF_MEMORY;
    for (uint32_t i = 0u; i < count; ++i) {
        if (!isfinite(pattern[i]) || pattern[i] < 0.0f) return PBE_ERR_INVALID_ARG;
        if (pattern[i] > 0.0f && pattern[i] < 1e-5f) return PBE_ERR_INVALID_ARG;
        sum += (double)pattern[i];
    }
    if (sum <= 1e-4) return PBE_ERR_INVALID_ARG;
    pat = (float *)malloc((size_t)count * sizeof(float));
    if (!pat) return PBE_ERR_OUT_OF_MEMORY;
    memcpy(pat, pattern, (size_t)count * sizeof(float));

    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        free(pat);
        return PBE_ERR_NOT_FOUND;
    }
    {
        LineSlotData *d = &g_data[slot];
        float *old_pat = d->dash_pattern;
        uint32_t old_cnt = d->dash_count;
        float old_off = d->dash_offset;
        d->dash_pattern = pat;
        d->dash_count = count;
        d->dash_offset = offset;
        rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (rc != PBE_OK) {
            d->dash_pattern = old_pat;
            d->dash_count = old_cnt;
            d->dash_offset = old_off;
            free(pat);
        } else {
            free(old_pat);
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc == PBE_OK) {
        ColCheck();
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return rc;
}

int LineDashClear(int32_t id)
{
    int32_t slot;
    int rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (g_data[slot].dash_count) {
        free(g_data[slot].dash_pattern);
        g_data[slot].dash_pattern = NULL;
        g_data[slot].dash_count = 0u;
        g_data[slot].dash_offset = 0.0f;
        rc = RebuildGeometryForSlot((UINT32)slot, 0);
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc == PBE_OK) {
        ColCheck();
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return rc;
}

int LineZ(int32_t id, int32_t z)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (M.z_index[slot] != z) {
        if (M.z_index[slot] == 0 && z != 0) ++g_ln.z_nonzero_count;
        else if (M.z_index[slot] != 0 && z == 0 && g_ln.z_nonzero_count) --g_ln.z_nonzero_count;
        M.z_index[slot] = z;
        if (M.order_pos[slot] >= 0) g_z_order_dirty = 1;
        g_ln.render_pending = 1;
        changed = 1;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineHide(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    changed = LineHideSlotLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (changed) {
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return PBE_OK;
}

int LineShow(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (M.order_pos[slot] != HIDDEN_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_OK; }
    changed = LineShowSlotLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (!changed) return PBE_ERR_OUT_OF_MEMORY;
    WidgetColCheck();
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineHideBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && !ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        (void)LineHideSlotLocked((UINT32)slot);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) {
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return applied;
}

int LineShowBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, changed = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        if (M.order_pos[slot] == HIDDEN_SLOT) {
            if (!LineShowSlotLocked((UINT32)slot)) {
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            changed = 1;
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) {
        WidgetColCheck();
        Notify(PBE_NOTIFY_WAKE);
    }
    return rc != PBE_OK ? rc : applied;
}

int LineMaterial(int32_t id, uint32_t material)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (material > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if ((uint32_t)(M.material[slot] & 1u) != material) {
        M.material[slot] = (uint8_t)((M.material[slot] & ~1u) | (material & 1u));
        UpdateVertexMaterialLocked((UINT32)slot);
        changed = 1;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

static int LineMaterialMany(const int32_t *ids, int32_t first_id, uint32_t count,
                            const uint32_t *materials, uint32_t nmaterials, int range)
{
    int applied = 0, changed = 0;
    uint32_t k = 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !materials || !nmaterials || (!range && !ids) ||
        (range && (int64_t)first_id + count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < nmaterials; ++i)
        if (materials[i] > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (uint32_t i = 0u; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        int32_t slot = HashFindSlot(id);
        if (slot != EMPTY_SLOT) {
            if ((uint32_t)(M.material[slot] & 1u) != materials[k]) {
                M.material[slot] = (uint8_t)((M.material[slot] & ~1u) | (materials[k] & 1u));
                UpdateVertexMaterialLocked((UINT32)slot);
                changed = 1;
            }
            ++applied;
        }
        if (++k == nmaterials) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineMaterialBatch(const int32_t *ids, uint32_t count,
                      const uint32_t *materials, uint32_t nmaterials)
{
    return LineMaterialMany(ids, 0, count, materials, nmaterials, 0);
}

int LineMaterialRange(int32_t first_id, uint32_t count,
                      const uint32_t *materials, uint32_t nmaterials)
{
    return LineMaterialMany(NULL, first_id, count, materials, nmaterials, 1);
}

int LineSpace(int32_t id, uint32_t space)
{
    int32_t slot;
    int changed = 0;
    uint8_t bit = space ? PBE_LINE_FLAG_HUD : 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (space > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if ((M.material[slot] & PBE_LINE_FLAG_HUD) != bit) {
        M.material[slot] = (uint8_t)((M.material[slot] & ~PBE_LINE_FLAG_HUD) | bit);
        UpdateVertexMaterialLocked((UINT32)slot);
        changed = 1;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

static int LineSpaceMany(const int32_t *ids, int32_t first_id, uint32_t count,
                         const uint32_t *spaces, uint32_t nspaces, int range)
{
    int applied = 0, changed = 0;
    uint32_t k = 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !spaces || !nspaces || (!range && !ids) ||
        (range && (int64_t)first_id + count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < nspaces; ++i)
        if (spaces[i] > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (uint32_t i = 0u; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        int32_t slot = HashFindSlot(id);
        if (slot != EMPTY_SLOT) {
            uint8_t bit = spaces[k] ? PBE_LINE_FLAG_HUD : 0u;
            if ((M.material[slot] & PBE_LINE_FLAG_HUD) != bit) {
                M.material[slot] = (uint8_t)((M.material[slot] & ~PBE_LINE_FLAG_HUD) | bit);
                UpdateVertexMaterialLocked((UINT32)slot);
                changed = 1;
            }
            ++applied;
        }
        if (++k == nspaces) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineSpaceBatch(const int32_t *ids, uint32_t count,
                   const uint32_t *spaces, uint32_t nspaces)
{
    return LineSpaceMany(ids, 0, count, spaces, nspaces, 0);
}

int LineSpaceRange(int32_t first_id, uint32_t count,
                   const uint32_t *spaces, uint32_t nspaces)
{
    return LineSpaceMany(NULL, first_id, count, spaces, nspaces, 1);
}

int PbeLineGetSpace(int32_t id)
{
    int32_t slot;
    int res = PBE_SPACE_WORLD;
    if (!IsAttached()) return PBE_SPACE_WORLD;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && (M.material[slot] & PBE_LINE_FLAG_HUD))
        res = (int)PBE_SPACE_HUD;
    LeaveCriticalSection(&g_ln.lock);
    return res;
}

int PbeLineGetZ(int32_t id)
{
    int32_t slot;
    int z = 0;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT)
        z = (int)M.z_index[slot];
    LeaveCriticalSection(&g_ln.lock);
    return z;
}

int LineMoving(int32_t id, uint32_t mask, float speed)
{
    int32_t slot;
    LineAnimSnap old;
    float base_vx, base_vy, nvx, nvy;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask ||
        (mask & ~(MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY)) ||
        ((mask & (MOVE_X_ONLY | MOVE_Y_ONLY)) &&
         mask != MOVE_X_ONLY && mask != MOVE_Y_ONLY) ||
        !isfinite(speed))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    SnapSave(&old, (UINT32)slot);
    base_vx = M.path_mode[slot] == PATH_NONE ? old.vx : 0.0f;
    base_vy = M.path_mode[slot] == PATH_NONE ? old.vy : 0.0f;
    M.path_mode[slot] = PATH_NONE;
    M.path_speed[slot] = 0.0f; M.path_target_id[slot] = 0; M.path_mask[slot] = 0u;
    if (mask == MOVE_X_ONLY) { nvx = speed; nvy = 0.0f; }
    else if (mask == MOVE_Y_ONLY) { nvx = 0.0f; nvy = speed; }
    else {
        nvx = (mask & MOVE_X) ? speed : base_vx;
        nvy = (mask & MOVE_Y) ? speed : base_vy;
    }
    changed = nvx != old.vx || nvy != old.vy;
    M.vx[slot] = nvx; M.vy[slot] = nvy;
    return MotionCommit(id, (UINT32)slot, &old, changed && (nvx != 0.0f || nvy != 0.0f));
}

int LineMovingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                    const float *speeds, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask ||
        (mask & ~(MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY)) ||
        ((mask & (MOVE_X_ONLY | MOVE_Y_ONLY)) &&
         mask != MOVE_X_ONLY && mask != MOVE_Y_ONLY))
        return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !speeds || !nvalues || !BArrFinite(speeds, nvalues))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float speed = speeds[k];
            const float ovx = M.vx[s], ovy = M.vy[s];
            const float base_vx = M.path_mode[s] == PATH_NONE ? ovx : 0.0f;
            const float base_vy = M.path_mode[s] == PATH_NONE ? ovy : 0.0f;
            float nvx, nvy;
            M.path_mode[s] = PATH_NONE;
            M.path_speed[s] = 0.0f; M.path_target_id[s] = 0; M.path_mask[s] = 0u;
            if (mask == MOVE_X_ONLY) { nvx = speed; nvy = 0.0f; }
            else if (mask == MOVE_Y_ONLY) { nvx = 0.0f; nvy = speed; }
            else {
                nvx = (mask & MOVE_X) ? speed : base_vx;
                nvy = (mask & MOVE_Y) ? speed : base_vy;
            }
            M.vx[s] = nvx; M.vy[s] = nvy;
            if (!AnimSyncLocked((UINT32)s)) {
                M.vx[s] = ovx; M.vy[s] = ovy;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if ((nvx != ovx || nvy != ovy) && (nvx != 0.0f || nvy != 0.0f)) render = 1;
            ++applied;
        }
        if (++k == nvalues) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_MOVE | ANIM_PATH, render, applied);
}

int LineStop(int32_t id, uint32_t mask)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (mask & MOVE_X) { changed |= M.vx[slot] != 0.0f; M.vx[slot] = 0.0f; }
    if (mask & MOVE_Y) { changed |= M.vy[slot] != 0.0f; M.vy[slot] = 0.0f; }
    if (M.path_mode[slot] != PATH_NONE) {
        UINT32 before = M.path_mask[slot];
        if (mask & MOVE_X) M.path_mask[slot] &= ~(MOVE_X | MOVE_X_ONLY);
        if (mask & MOVE_Y) M.path_mask[slot] &= ~(MOVE_Y | MOVE_Y_ONLY);
        if (M.path_mask[slot] != before) changed = 1;
        if (!(M.path_mask[slot] & (MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY))) {
            M.path_mode[slot] = PATH_NONE;
            M.path_speed[slot] = 0.0f;
            M.path_target_id[slot] = 0;
        }
    }
    (void)AnimSyncLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int LineStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    int applied = 0, changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        if (mask & MOVE_X) { changed |= M.vx[slot] != 0.0f; M.vx[slot] = 0.0f; }
        if (mask & MOVE_Y) { changed |= M.vy[slot] != 0.0f; M.vy[slot] = 0.0f; }
        if (M.path_mode[slot] != PATH_NONE) {
            UINT32 before = M.path_mask[slot];
            if (mask & MOVE_X) M.path_mask[slot] &= ~(MOVE_X | MOVE_X_ONLY);
            if (mask & MOVE_Y) M.path_mask[slot] &= ~(MOVE_Y | MOVE_Y_ONLY);
            if (M.path_mask[slot] != before) changed = 1;
            if (!(M.path_mask[slot] & (MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY))) {
                M.path_mode[slot] = PATH_NONE;
                M.path_speed[slot] = 0.0f;
                M.path_target_id[slot] = 0;
            }
        }
        (void)AnimSyncLocked((UINT32)slot);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int LineMovingStop(int32_t id, uint32_t mask) { return LineStop(id, mask); }

int LineMovingStopBatch(const int32_t *ids, UINT32 count, uint32_t mask)
{
    return LineStopBatch(ids, count, mask);
}

static int LinePathSet(int32_t id, int32_t target_id, UINT32 mask, float speed, uint8_t mode)
{
    int32_t slot, target_slot;
    int ax, ay, only;
    LineAnimSnap old;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (id == target_id || !MoveMaskAxes(mask, &ax, &ay, &only) ||
        !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    target_slot = HashFindSlot(target_id);
    if (slot == EMPTY_SLOT || target_slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SnapSave(&old, (UINT32)slot);
    M.path_mode[slot] = mode;
    M.path_target_id[slot] = mode == PATH_FOLLOW ? target_id : 0;
    M.path_x[slot] = M.x[target_slot];
    M.path_y[slot] = M.y[target_slot];
    M.path_speed[slot] = speed;
    M.path_mask[slot] = mask;
    M.vx[slot] = M.vy[slot] = 0.0f;
    if (mode == PATH_GOTO && g_anim_ext.count) {
        (void)PbeAnimExtBeginGotoLocked(&g_anim_ext, id,
            M.x[slot], M.y[slot], M.path_x[slot], M.path_y[slot], speed);
    } else if (g_anim_ext.count) {
        PbeAnimExtCancelGotoLocked(&g_anim_ext, id);
    }
    return MotionCommit(id, (UINT32)slot, &old, 1);
}

static int LinePathBatch(const int32_t *ids, UINT32 count,
                         const int32_t *targets, UINT32 ntargets, UINT32 mask,
                         const float *speeds, UINT32 nspeeds, uint8_t mode)
{
    UINT32 tk = 0u, sk = 0u;
    int ax, ay, only, applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !targets || !ntargets || !speeds || !nspeeds ||
        !MoveMaskAxes(mask, &ax, &ay, &only) || !BArrPositive(speeds, nspeeds))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT && ids[i] != targets[tk]) {
            int32_t ts = HashFindSlot(targets[tk]);
            if (ts != EMPTY_SLOT) {
                M.path_mode[s] = mode;
                M.path_target_id[s] = mode == PATH_FOLLOW ? targets[tk] : 0;
                M.path_x[s] = M.x[ts];
                M.path_y[s] = M.y[ts];
                M.path_speed[s] = speeds[sk];
                M.path_mask[s] = mask;
                M.vx[s] = M.vy[s] = 0.0f;
                if (!AnimSyncLocked((UINT32)s)) {
                    PathAbortLocked((UINT32)s);
                    rc = PBE_ERR_OUT_OF_MEMORY;
                    break;
                }
                ++applied;
            }
        }
        if (++tk == ntargets) tk = 0u;
        if (++sk == nspeeds) sk = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_PATH, 1, applied);
}

int LineGoTo(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return LinePathSet(id, target_id, mask, speed, PATH_GOTO);
}

int LineGoToBatch(const int32_t *ids, UINT32 count, const int32_t *targets,
                  UINT32 ntargets, UINT32 mask, const float *speeds, UINT32 nspeeds)
{
    return LinePathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_GOTO);
}

int LineFollow(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return LinePathSet(id, target_id, mask, speed, PATH_FOLLOW);
}

int LineFollowBatch(const int32_t *ids, UINT32 count, const int32_t *targets,
                    UINT32 ntargets, UINT32 mask, const float *speeds, UINT32 nspeeds)
{
    return LinePathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_FOLLOW);
}

int LinePathStop(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    changed = M.path_mode[slot] != PATH_NONE || M.vx[slot] != 0.0f || M.vy[slot] != 0.0f;
    M.path_mode[slot] = PATH_NONE;
    M.path_target_id[slot] = 0; M.path_speed[slot] = 0.0f; M.path_mask[slot] = 0u;
    M.vx[slot] = M.vy[slot] = 0.0f;
    (void)AnimSyncLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int LinePathStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, changed_any = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        changed_any |= M.path_mode[s] != PATH_NONE || M.vx[s] != 0.0f || M.vy[s] != 0.0f;
        M.path_mode[s] = PATH_NONE; M.path_target_id[s] = 0;
        M.path_speed[s] = 0.0f; M.path_mask[s] = 0u;
        M.vx[s] = M.vy[s] = 0.0f;
        (void)AnimSyncLocked((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int LineRandomMove(int32_t id, UINT32 mask, float speed)
{
    int32_t slot;
    int ax, ay, only;
    float vx, vy;
    LineAnimSnap old;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!MoveMaskAxes(mask, &ax, &ay, &only) || !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    RandomDirVel(RandomNext(), ax, ay, only, speed, &vx, &vy);
    SnapSave(&old, (UINT32)slot);
    M.path_mode[slot] = PATH_NONE;
    M.path_target_id[slot] = 0; M.path_speed[slot] = 0.0f; M.path_mask[slot] = 0u;
    M.vx[slot] = vx; M.vy[slot] = vy;
    return MotionCommit(id, (UINT32)slot, &old, 1);
}

int LineRandomMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                        const float *speeds, UINT32 nvalues)
{
    UINT32 k = 0u;
    int ax, ay, only, applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !speeds || !nvalues ||
        !MoveMaskAxes(mask, &ax, &ay, &only) || !BArrPositive(speeds, nvalues))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            float vx, vy;
            RandomDirVel(RandomNext(), ax, ay, only, speeds[k], &vx, &vy);
            M.path_mode[s] = PATH_NONE; M.path_target_id[s] = 0;
            M.path_speed[s] = 0.0f; M.path_mask[s] = 0u;
            M.vx[s] = vx; M.vy[s] = vy;
            if (!AnimSyncLocked((UINT32)s)) {
                M.vx[s] = M.vy[s] = 0.0f;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            ++applied;
        }
        if (++k == nvalues) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_MOVE | ANIM_PATH, 1, applied);
}

int LineSizing(int32_t id, UINT32 mask, float sw, float sh)
{
    int32_t slot;
    LineAnimSnap old;
    float nsw, nsh;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H)) ||
        ((mask & SIZE_W) && !FiniteF(sw)) ||
        ((mask & SIZE_H) && !FiniteF(sh)))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    SnapSave(&old, (UINT32)slot);
    nsw = (mask & SIZE_W) ? sw : old.sw;
    nsh = (mask & SIZE_H) ? sh : old.sh;
    changed = nsw != old.sw || nsh != old.sh;
    M.sw[slot] = nsw; M.sh[slot] = nsh;
    return MotionCommit(id, (UINT32)slot, &old, changed && (nsw != 0.0f || nsh != 0.0f));
}

int LineSizingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                    const float *swsh, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !swsh || !nvalues ||
        !CheckedMulSize((size_t)nvalues, 2u, &n2) || !BArrFinite(swsh, n2))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float osw = M.sw[s], osh = M.sh[s];
            const float nsw = (mask & SIZE_W) ? swsh[2u * k] : osw;
            const float nsh = (mask & SIZE_H) ? swsh[2u * k + 1u] : osh;
            M.sw[s] = nsw; M.sh[s] = nsh;
            if (!AnimSyncLocked((UINT32)s)) {
                M.sw[s] = osw; M.sh[s] = osh;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if ((nsw != osw || nsh != osh) && (nsw != 0.0f || nsh != 0.0f)) render = 1;
            ++applied;
        }
        if (++k == nvalues) k = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_SIZE, render, applied);
}

int LineSizingStop(int32_t id, UINT32 mask)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (mask & SIZE_W) { changed |= M.sw[slot] != 0.0f; M.sw[slot] = 0.0f; }
    if (mask & SIZE_H) { changed |= M.sh[slot] != 0.0f; M.sh[slot] = 0.0f; }
    (void)AnimSyncLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int LineSizingStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    int applied = 0, changed_any = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        if (mask & SIZE_W) { changed_any |= M.sw[s] != 0.0f; M.sw[s] = 0.0f; }
        if (mask & SIZE_H) { changed_any |= M.sh[s] != 0.0f; M.sh[s] = 0.0f; }
        (void)AnimSyncLocked((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int LineColoring(int32_t id, float interval, const float *colors, UINT32 count)
{
    int32_t slot;
    float *copy = NULL;
    size_t bytes;
    int ok, visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!colors || !count || !(interval > 0.0f && interval <= FLT_MAX) ||
        !CheckedMulSize((size_t)count, 4u * sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    if (!BArrColor01(colors, (size_t)count * 4u))
        return PBE_ERR_INVALID_ARG;
    if (count > 1u) {
        copy = (float *)malloc(bytes);
        if (!copy) return PBE_ERR_OUT_OF_MEMORY;
        memcpy(copy, colors, bytes);
    }
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); free(copy); return PBE_ERR_NOT_FOUND; }
    ColoringClearLocked((UINT32)slot);
    M.r[slot] = colors[0]; M.g[slot] = colors[1];
    M.b[slot] = colors[2]; M.a[slot] = colors[3];
    M.rgba8[slot] = PackRGBA8(colors[0], colors[1], colors[2], colors[3]);
    if (g_data[slot].grad_count) {
        free(g_data[slot].grad_stops);
        g_data[slot].grad_stops = NULL;
        g_data[slot].grad_count = 0u;
        (void)RebuildGeometryForSlot((UINT32)slot, 0);
    } else {
        (void)UpdateUniformVertexColorsLocked((UINT32)slot);
    }
    if (M.order_pos[slot] >= 0) visual = 1;
    if (copy) {
        M.col_data[slot] = copy;
        M.col_count[slot] = count;
        M.col_interval[slot] = interval;
    }
    ok = AnimSyncLocked((UINT32)slot);
    if (!ok) ColoringClearLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (!ok) return PBE_ERR_OUT_OF_MEMORY;
    if (!Notify(PBE_NOTIFY_MOTION)) {
        EnterCriticalSection(&g_ln.lock);
        slot = HashFindSlot(id);
        if (slot != EMPTY_SLOT) { ColoringClearLocked((UINT32)slot); (void)AnimSyncLocked((UINT32)slot); }
        LeaveCriticalSection(&g_ln.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineColoringBatch(const int32_t *ids, UINT32 count,
                      const float *intervals, UINT32 nintervals,
                      const float *colors, UINT32 ncolors, UINT32 flags)
{
    size_t n4, bytes;
    UINT32 ik = 0u, ck = 0u;
    int applied = 0, visual = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (flags & ~PBE_BATCH_STAGGER) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !intervals || !nintervals || !colors || !ncolors ||
        !CheckedMulSize((size_t)ncolors, 4u, &n4) ||
        !BArrPositive(intervals, nintervals) || !BArrColor01(colors, n4) ||
        !CheckedMulSize(n4, sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const UINT32 start = (flags & PBE_BATCH_STAGGER) ? ck : 0u;
            const float *c = colors + (size_t)start * 4u;
            float *copy = NULL;
            if (ncolors > 1u) {
                copy = (float *)malloc(bytes);
                if (!copy) { rc = PBE_ERR_OUT_OF_MEMORY; break; }
                memcpy(copy, colors, bytes);
            }
            ColoringClearLocked((UINT32)s);
            M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; M.a[s] = c[3];
            M.rgba8[s] = PackRGBA8(c[0], c[1], c[2], c[3]);
            if (g_data[s].grad_count) {
                free(g_data[s].grad_stops);
                g_data[s].grad_stops = NULL;
                g_data[s].grad_count = 0u;
                (void)RebuildGeometryForSlot((UINT32)s, 0);
            } else {
                (void)UpdateUniformVertexColorsLocked((UINT32)s);
            }
            if (M.order_pos[s] >= 0) visual = 1;
            if (copy) {
                M.col_data[s] = copy; M.col_count[s] = ncolors;
                M.col_index[s] = start; M.col_interval[s] = intervals[ik];
            }
            if (!AnimSyncLocked((UINT32)s)) {
                ColoringClearLocked((UINT32)s);
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            ++applied;
        }
        if (++ik == nintervals) ik = 0u;
        if (++ck == ncolors) ck = 0u;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (rc != PBE_OK) {
        if (applied) { (void)Notify(PBE_NOTIFY_MOTION); if (visual) Notify(PBE_NOTIFY_WAKE); }
        return rc;
    }
    if (applied) {
        int done = BatchMotionDone(ids, count, ANIM_COLOR, 0, applied);
        if (done < 0) return done;
        if (visual) Notify(PBE_NOTIFY_WAKE);
    }
    return applied;
}

int LineColoringStop(int32_t id)
{
    int32_t slot;
    int was;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    was = M.col_data[slot] != NULL;
    ColoringClearLocked((UINT32)slot);
    (void)AnimSyncLocked((UINT32)slot);
    LeaveCriticalSection(&g_ln.lock);
    if (was) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int LineColoringStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, was_any = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (!BatchSlots(ids, count)) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        was_any |= M.col_data[s] != NULL;
        ColoringClearLocked((UINT32)s);
        (void)AnimSyncLocked((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (was_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int PbeLineMotionStepDt(PbeLineScene *s, double dt)
{
    LARGE_INTEGER now;
    int changed = 0, geom_changed = 0, motion_stopped;
    UINT32 moving_before;
    if (!s || s != &g_ln || !IsAttached()) return 0;
    if (!isfinite(dt) || dt <= 0.0) return 0;
    if (dt > 0.05) dt = 0.05;
    EnterCriticalSection(&g_ln.lock);
    if (!g_ln.moving_count) {
        if (QueryPerformanceCounter(&now))
            g_ln.motion_last_counter = now;
        LeaveCriticalSection(&g_ln.lock);
        return 0;
    }
    moving_before = g_ln.moving_count;
    if (QueryPerformanceCounter(&now))
        g_ln.motion_last_counter = now;

    PbeAnimDoneEvent done_evs[64];
    uint32_t done_n = 0u;
    PathUpdateLocked(dt);
    if (g_anim_ext.count) {
        for (UINT32 k = 0; k < g_ln.moving_count; ++k) {
            UINT32 ks = g_moving_slots[k];
            if ((M.anim[ks] & ANIM_PATH) && M.path_mode[ks] == PATH_NONE) {
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[ks], PBE_ANIM_DONE_GOTO);
                changed = 1;
                geom_changed = 1;
            }
        }
    }

    for (UINT32 i = 0u; i < g_ln.moving_count; ) {
        UINT32 slot = g_moving_slots[i];
        uint8_t f = M.anim[slot];
        int sync = 0, color_dirty = 0;

        if (f & ANIM_MOVE) {
            float dx = (float)((double)M.vx[slot] * dt);
            float dy = (float)((double)M.vy[slot] * dt);
            if (dx != 0.0f || dy != 0.0f) {
                ShiftGeometryLocked(slot, dx, dy);
                geom_changed = 1;
                changed = 1;
            }
        }
        if (f & ANIM_SIZE) {
            float ow = M.w[slot], oh = M.h[slot];
            float nw = (float)((double)ow + (double)M.sw[slot] * dt);
            float nh = (float)((double)oh + (double)M.sh[slot] * dt);
            int size_done = 0;
            if (nw <= 1e-4f && M.sw[slot] < 0.0f) { nw = 1e-4f; M.sw[slot] = 0.0f; sync = 1; size_done = 1; }
            if (nh <= 1e-4f && M.sh[slot] < 0.0f) { nh = 1e-4f; M.sh[slot] = 0.0f; sync = 1; size_done = 1; }
            if (size_done && g_anim_ext.count)
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[slot], PBE_ANIM_DONE_SIZE);
            if (nw != ow || nh != oh) {
                LineSlotData *d = &g_data[slot];
                const float old_x = M.x[slot], old_y = M.y[slot];
                const float old_sx = d->scale_x, old_sy = d->scale_y;
                const float old_wcx = d->world_cx, old_wcy = d->world_cy;
                d->scale_x = nw / d->local_bw;
                d->scale_y = nh / d->local_bh;
                d->world_cx = old_x + 0.5f * nw;
                d->world_cy = old_y + 0.5f * nh;
                if (RebuildGeometryForSlot(slot, 0) == PBE_OK) {
                    ShiftGeometryLocked(slot, old_x - M.x[slot], old_y - M.y[slot]);
                    geom_changed = 1;
                    changed = 1;
                } else {
                    d->scale_x = old_sx; d->scale_y = old_sy;
                    d->world_cx = old_wcx; d->world_cy = old_wcy;
                    M.sw[slot] = 0.0f; M.sh[slot] = 0.0f;
                    sync = 1;
                }
            }
        }
        if (f & ANIM_COLOR) {
            double interval = (double)M.col_interval[slot];
            double tt = (double)M.col_timer[slot] + dt;
            if (tt >= interval) {
                double q = floor(tt / interval);
                UINT32 count = M.col_count[slot];
                UINT32 adv = (UINT32)fmod(q, (double)count);
                tt -= q * interval;
                if (tt < 0.0) tt = 0.0;
                if (adv) {
                    UINT32 idx = (M.col_index[slot] + adv) % count;
                    const float *c = M.col_data[slot] + (size_t)idx * 4u;
                    M.col_index[slot] = idx;
                    M.r[slot] = c[0]; M.g[slot] = c[1];
                    M.b[slot] = c[2]; M.a[slot] = c[3];
                    color_dirty = 1;
                    changed = 1;
                }
            }
            M.col_timer[slot] = (float)tt;
        }
        if (f & ANIM_ALPHA) {
            float oa = M.a[slot], target = M.alpha_target[slot];
            float na = oa;
            int edone = 0;
            if (g_anim_ext.count &&
                PbeAnimExtStepAlphaLocked(&g_anim_ext, M.ids[slot], dt, &na, &edone)) {
                /* handled by eased tween */
            } else {
                float step = M.alpha_speed[slot] * (float)dt;
                if (oa < target) { na = oa + step; if (na >= target) na = target; }
                else if (oa > target) { na = oa - step; if (na <= target) na = target; }
                edone = (na == target);
            }
            if (na != oa) { M.a[slot] = na; color_dirty = 1; changed = 1; }
            if (edone) {
                M.alpha_speed[slot] = 0.0f;
                sync = 1;
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[slot], PBE_ANIM_DONE_ALPHA);
            }
        }
        if ((f & ANIM_PATH) && M.path_mode[slot] == PATH_NONE) sync = 1;

        if (color_dirty) {
            M.rgba8[slot] = PackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
            (void)UpdateUniformVertexColorsLocked(slot);
        }
        if (sync) {
            (void)AnimSyncLocked(slot);
            if (M.moving_pos[slot] < 0) continue;
        }
        ++i;
    }
    motion_stopped = moving_before != 0u && g_ln.moving_count == 0u;
    LeaveCriticalSection(&g_ln.lock);
    if (done_n) PbeAnimExtDispatchDone(done_evs, done_n);
    if (motion_stopped) (void)Notify(PBE_NOTIFY_MOTION);
    if (geom_changed) {
        ColCheck();
        WidgetColCheck();
    }
    return changed;
}

int PbeLineMotionStep(PbeLineScene *s)
{
    LARGE_INTEGER now;
    double dt;
    if (!s || s != &g_ln || !IsAttached()) return 0;
    if (!QueryPerformanceCounter(&now)) return -1;
    EnterCriticalSection(&g_ln.lock);
    if (!g_ln.moving_count) {
        g_ln.motion_last_counter = now;
        LeaveCriticalSection(&g_ln.lock);
        return 0;
    }
    if (g_ln.motion_last_counter.QuadPart == 0) {
        g_ln.motion_last_counter = now;
        LeaveCriticalSection(&g_ln.lock);
        return 0;
    }
    dt = (double)(now.QuadPart - g_ln.motion_last_counter.QuadPart) /
         (double)g_ln.qpc_frequency.QuadPart;
    g_ln.motion_last_counter = now;
    LeaveCriticalSection(&g_ln.lock);
    if (dt <= 0.0) return 0;
    return PbeLineMotionStepDt(s, dt);
}

int LineBounds(int32_t id, float out_xywh[4])
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!out_xywh) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    memcpy(out_xywh, g_data[slot].world_aabb, 4u * sizeof(float));
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Batch operations                                                          */
/* ------------------------------------------------------------------------- */
static int LineDataBatchCore(const int32_t *ids, int32_t first_id, int is_range,
                             UINT32 count, UINT32 mask, const float *data,
                             const float *xy, UINT32 nxy,
                             const float *wh, UINT32 nwh,
                             const float *colors, UINT32 ncolors, int is_soa)
{
    const int trusted = (mask & PBE_DATA_TRUSTED) != 0u;
    const uint32_t m = mask & ~PBE_DATA_TRUSTED;
    int applied = 0, geom_changed = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!m || (m & ~PBE_DATA_ALL)) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    if (is_range) {
        if ((int64_t)first_id + (int64_t)count - 1 > INT32_MAX)
            return PBE_ERR_INVALID_ARG;
    } else if (!ids) {
        return PBE_ERR_INVALID_ARG;
    }
    if (is_soa) {
        if (((m & PBE_DATA_POSITION) && (!xy || !nxy || nxy > UINT32_MAX / 2u)) ||
            ((m & PBE_DATA_SIZE) && (!wh || !nwh || nwh > UINT32_MAX / 2u)) ||
            ((m & PBE_DATA_COLOR) && (!colors || !ncolors || ncolors > UINT32_MAX / 4u)))
            return PBE_ERR_INVALID_ARG;
    } else if (!data) {
        return PBE_ERR_INVALID_ARG;
    }
    if (!trusted) {
        if (is_soa) {
            if (m & PBE_DATA_POSITION) for (UINT32 i = 0u; i < nxy; ++i) {
                if (!isfinite(xy[(size_t)i * 2u]) || !isfinite(xy[(size_t)i * 2u + 1u]))
                    return PBE_ERR_INVALID_ARG;
            }
            if (m & PBE_DATA_SIZE) for (UINT32 i = 0u; i < nwh; ++i) {
                const float w = wh[(size_t)i * 2u], h = wh[(size_t)i * 2u + 1u];
                if (!isfinite(w) || !isfinite(h) || w <= 0.0f || h <= 0.0f)
                    return PBE_ERR_INVALID_ARG;
            }
            if (m & PBE_DATA_COLOR) for (UINT32 i = 0u; i < ncolors; ++i) {
                const float *c = colors + (size_t)i * 4u;
                if (!ValidColor01(c[0]) || !ValidColor01(c[1]) ||
                    !ValidColor01(c[2]) || !ValidColor01(c[3]))
                    return PBE_ERR_INVALID_ARG;
            }
        } else for (UINT32 i = 0u; i < count; ++i) {
            const float *p = data + (size_t)i * 8u;
            if ((m & PBE_DATA_POSITION) && (!isfinite(p[0]) || !isfinite(p[1])))
                return PBE_ERR_INVALID_ARG;
            if ((m & PBE_DATA_SIZE) &&
                (!isfinite(p[2]) || !isfinite(p[3]) || p[2] <= 0.0f || p[3] <= 0.0f))
                return PBE_ERR_INVALID_ARG;
            if ((m & PBE_DATA_COLOR) &&
                (!ValidColor01(p[4]) || !ValidColor01(p[5]) ||
                 !ValidColor01(p[6]) || !ValidColor01(p[7])))
                return PBE_ERR_INVALID_ARG;
        }
    }
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        const int32_t id = is_range
            ? (int32_t)((int64_t)first_id + (int64_t)i) : ids[i];
        int32_t slot = HashFindSlot(id);
        const float *p = is_soa ? NULL : data + (size_t)i * 8u;
        const float x = (m & PBE_DATA_POSITION)
            ? (is_soa ? xy[(size_t)(i % nxy) * 2u] : p[0]) : 0.0f;
        const float y = (m & PBE_DATA_POSITION)
            ? (is_soa ? xy[(size_t)(i % nxy) * 2u + 1u] : p[1]) : 0.0f;
        const float w = (m & PBE_DATA_SIZE)
            ? (is_soa ? wh[(size_t)(i % nwh) * 2u] : p[2]) : 0.0f;
        const float h = (m & PBE_DATA_SIZE)
            ? (is_soa ? wh[(size_t)(i % nwh) * 2u + 1u] : p[3]) : 0.0f;
        const size_t ci = (is_soa && (m & PBE_DATA_COLOR))
            ? ((size_t)i % ncolors) * 4u : 0u;
        const float *c = is_soa
            ? ((m & PBE_DATA_COLOR) ? colors + ci : NULL) : p + 4;
        float target_x, target_y;
        if (slot == EMPTY_SLOT) continue;
        target_x = (m & PBE_DATA_POSITION) ? x : M.x[slot];
        target_y = (m & PBE_DATA_POSITION) ? y : M.y[slot];
        if ((m & PBE_DATA_SIZE) && (M.w[slot] != w || M.h[slot] != h)) {
            LineSlotData *d = &g_data[slot];
            const float old_sx = d->scale_x, old_sy = d->scale_y;
            const float old_wcx = d->world_cx, old_wcy = d->world_cy;
            int build_rc;
            d->scale_x = w / d->local_bw;
            d->scale_y = h / d->local_bh;
            d->world_cx = target_x + 0.5f * w;
            d->world_cy = target_y + 0.5f * h;
            build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
            if (build_rc != PBE_OK) {
                d->scale_x = old_sx; d->scale_y = old_sy;
                d->world_cx = old_wcx; d->world_cy = old_wcy;
                rc = build_rc;
                break;
            }
            ShiftGeometryLocked((UINT32)slot, target_x - M.x[slot], target_y - M.y[slot]);
            geom_changed = 1;
        } else if (m & PBE_DATA_POSITION) {
            float dx = x - M.x[slot];
            float dy = y - M.y[slot];
            if (dx != 0.0f || dy != 0.0f) {
                ShiftGeometryLocked((UINT32)slot, dx, dy);
                geom_changed = 1;
            }
        }
        if (m & PBE_DATA_COLOR) {
            M.r[slot] = c[0]; M.g[slot] = c[1]; M.b[slot] = c[2]; M.a[slot] = c[3];
            M.alpha_target[slot] = c[3];
            if (M.alpha_speed[slot] != 0.0f) {
                M.alpha_speed[slot] = 0.0f;
                (void)AnimSyncLocked((UINT32)slot);
            }
            M.rgba8[slot] = PackRGBA8(c[0], c[1], c[2], c[3]);
            free(g_data[slot].grad_stops);
            g_data[slot].grad_stops = NULL;
            g_data[slot].grad_count = 0u;
            (void)UpdateUniformVertexColorsLocked((UINT32)slot);
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (geom_changed) { ColCheck(); WidgetColCheck(); }
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return rc != PBE_OK ? rc : applied;
}

int LineDataBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *data)
{
    return LineDataBatchCore(ids, 0, 0, count, mask, data,
                             NULL, 0u, NULL, 0u, NULL, 0u, 0);
}

int LineMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *xy, UINT32 nxy)
{
    int applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !xy || !nxy || (nxy % 2u)) return PBE_ERR_INVALID_ARG;
    const UINT32 pairs = nxy / 2u;
    for (UINT32 i = 0u; i < pairs; ++i) {
        if ((mask & MOVE_X) && !isfinite(xy[2u * i])) return PBE_ERR_INVALID_ARG;
        if ((mask & MOVE_Y) && !isfinite(xy[2u * i + 1u])) return PBE_ERR_INVALID_ARG;
    }
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        const UINT32 k = i % pairs;
        float dx = 0.0f, dy = 0.0f;
        if (slot == EMPTY_SLOT) continue;
        if (mask & MOVE_X) dx = xy[2u * k] - M.x[slot];
        if (mask & MOVE_Y) dy = xy[2u * k + 1u] - M.y[slot];
        ShiftGeometryLocked((UINT32)slot, dx, dy);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) { ColCheck(); WidgetColCheck(); Notify(PBE_NOTIFY_WAKE); }
    return applied;
}

int LineDataBatchRange(int32_t first_id, UINT32 count, UINT32 mask, const float *data)
{
    return LineDataBatchCore(NULL, first_id, 1, count, mask, data,
                             NULL, 0u, NULL, 0u, NULL, 0u, 0);
}

int LineDataBatchRangeSoA(int32_t first_id, UINT32 count, UINT32 mask,
                          const float *xy, UINT32 nxy,
                          const float *wh, UINT32 nwh,
                          const float *colors, UINT32 ncolors)
{
    return LineDataBatchCore(NULL, first_id, 1, count, mask, NULL,
                             xy, nxy, wh, nwh, colors, ncolors, 1);
}

int LineSizeBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *wh, UINT32 nwh)
{
    int applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !wh || !nwh || (nwh % 2u)) return PBE_ERR_INVALID_ARG;
    const UINT32 pairs = nwh / 2u;
    for (UINT32 i = 0u; i < pairs; ++i) {
        if ((mask & SIZE_W) && (!isfinite(wh[2u * i]) || wh[2u * i] <= 0.0f)) return PBE_ERR_INVALID_ARG;
        if ((mask & SIZE_H) && (!isfinite(wh[2u * i + 1u]) || wh[2u * i + 1u] <= 0.0f)) return PBE_ERR_INVALID_ARG;
    }
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        const UINT32 k = i % pairs;
        if (slot == EMPTY_SLOT) continue;
        LineSlotData *d = &g_data[slot];
        const float old_x = M.x[slot], old_y = M.y[slot];
        const float old_sx = d->scale_x, old_sy = d->scale_y;
        const float old_wcx = d->world_cx, old_wcy = d->world_cy;
        const float nw = (mask & SIZE_W) ? wh[2u * k] : M.w[slot];
        const float nh = (mask & SIZE_H) ? wh[2u * k + 1u] : M.h[slot];
        int build_rc;
        d->scale_x = nw / d->local_bw;
        d->scale_y = nh / d->local_bh;
        d->world_cx = old_x + 0.5f * nw;
        d->world_cy = old_y + 0.5f * nh;
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            d->scale_x = old_sx; d->scale_y = old_sy;
            d->world_cx = old_wcx; d->world_cy = old_wcy;
            rc = build_rc;
            break;
        }
        ShiftGeometryLocked((UINT32)slot, old_x - M.x[slot], old_y - M.y[slot]);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) { ColCheck(); WidgetColCheck(); Notify(PBE_NOTIFY_WAKE); }
    return rc != PBE_OK ? rc : applied;
}

int LineScaleBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *sxy, UINT32 nsxy)
{
    int applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !sxy || !nsxy || (nsxy % 2u)) return PBE_ERR_INVALID_ARG;
    const UINT32 pairs = nsxy / 2u;
    for (UINT32 i = 0u; i < pairs; ++i) {
        if ((mask & SIZE_W) && (!isfinite(sxy[2u * i]) || sxy[2u * i] <= 0.0f)) return PBE_ERR_INVALID_ARG;
        if ((mask & SIZE_H) && (!isfinite(sxy[2u * i + 1u]) || sxy[2u * i + 1u] <= 0.0f)) return PBE_ERR_INVALID_ARG;
    }
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        const UINT32 k = i % pairs;
        if (slot == EMPTY_SLOT) continue;
        LineSlotData *d = &g_data[slot];
        const float old_sx = d->scale_x, old_sy = d->scale_y;
        int build_rc;
        if (mask & SIZE_W) d->scale_x = sxy[2u * k];
        if (mask & SIZE_H) d->scale_y = sxy[2u * k + 1u];
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            d->scale_x = old_sx; d->scale_y = old_sy;
            rc = build_rc;
            break;
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) { ColCheck(); WidgetColCheck(); Notify(PBE_NOTIFY_WAKE); }
    return rc != PBE_OK ? rc : applied;
}

int LineStyleBatch(const int32_t *ids, UINT32 count, const uint32_t *caps, UINT32 ncaps,
                   const uint32_t *joins, UINT32 njoins, const float *miters, UINT32 nmiters)
{
    int applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !caps || !ncaps || !joins || !njoins || !miters || !nmiters)
        return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0u; i < ncaps; ++i) if (caps[i] > PBE_LINE_CAP_SQUARE) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0u; i < njoins; ++i) if (joins[i] > PBE_LINE_JOIN_BEVEL) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0u; i < nmiters; ++i)
        if (!isfinite(miters[i]) || miters[i] < 1.0f)
            return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        LineSlotData *d = &g_data[slot];
        const uint8_t oc = d->cap, oj = d->join;
        const float om = d->miter_limit;
        int build_rc;
        d->cap = (uint8_t)caps[i % ncaps];
        d->join = (uint8_t)joins[i % njoins];
        d->miter_limit = miters[i % nmiters];
        build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
        if (build_rc != PBE_OK) {
            d->cap = oc; d->join = oj; d->miter_limit = om;
            rc = build_rc;
            break;
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) { ColCheck(); WidgetColCheck(); Notify(PBE_NOTIFY_WAKE); }
    return rc != PBE_OK ? rc : applied;
}

int LineRotationBatch(const int32_t *ids, UINT32 count, const float *degrees, UINT32 nvalues)
{
    int applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !degrees || !nvalues) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0u; i < nvalues; ++i)
        if (!isfinite(degrees[i])) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        float rad = degrees[i % nvalues] * (float)(M_PI / 180.0);
        if (slot == EMPTY_SLOT) continue;
        if (M.rotation[slot] != rad) {
            float old_rot = M.rotation[slot];
            int build_rc;
            M.rotation[slot] = rad;
            build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
            if (build_rc != PBE_OK) {
                M.rotation[slot] = old_rot;
                rc = build_rc;
                break;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) { ColCheck(); WidgetColCheck(); Notify(PBE_NOTIFY_WAKE); }
    return rc != PBE_OK ? rc : applied;
}

int LineWidthBatch(const int32_t *ids, UINT32 count, const float *widths, UINT32 nvalues)
{
    int applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !widths || !nvalues) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0u; i < nvalues; ++i)
        if (!isfinite(widths[i]) || widths[i] <= 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        float w = widths[i % nvalues];
        if (slot == EMPTY_SLOT) continue;
        if (g_data[slot].width != w) {
            float old_w = g_data[slot].width;
            int build_rc;
            g_data[slot].width = w;
            build_rc = RebuildGeometryForSlot((UINT32)slot, 0);
            if (build_rc != PBE_OK) {
                g_data[slot].width = old_w;
                rc = build_rc;
                break;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (applied) { ColCheck(); WidgetColCheck(); Notify(PBE_NOTIFY_WAKE); }
    return rc != PBE_OK ? rc : applied;
}

int LineColorBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *rgba, UINT32 nvalues)
{
    int applied = 0, fade_cancelled = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(COLOR_R | COLOR_G | COLOR_B | COLOR_A))) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !rgba || !nvalues || (nvalues % 4u)) return PBE_ERR_INVALID_ARG;
    const UINT32 cols = nvalues / 4u;
    for (UINT32 i = 0u; i < cols; ++i) {
        const float *c = rgba + 4u * i;
        if ((mask & COLOR_R) && !ValidColor01(c[0])) return PBE_ERR_INVALID_ARG;
        if ((mask & COLOR_G) && !ValidColor01(c[1])) return PBE_ERR_INVALID_ARG;
        if ((mask & COLOR_B) && !ValidColor01(c[2])) return PBE_ERR_INVALID_ARG;
        if ((mask & COLOR_A) && !ValidColor01(c[3])) return PBE_ERR_INVALID_ARG;
    }
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        const float *c = rgba + 4u * (i % cols);
        if (slot == EMPTY_SLOT) continue;
        if (mask & COLOR_R) M.r[slot] = c[0];
        if (mask & COLOR_G) M.g[slot] = c[1];
        if (mask & COLOR_B) M.b[slot] = c[2];
        if (mask & COLOR_A) {
            M.a[slot] = c[3];
            M.alpha_target[slot] = c[3];
            if (M.alpha_speed[slot] != 0.0f) {
                M.alpha_speed[slot] = 0.0f;
                (void)AnimSyncLocked((UINT32)slot);
                fade_cancelled = 1;
            }
        }
        M.rgba8[slot] = PackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
        free(g_data[slot].grad_stops);
        g_data[slot].grad_stops = NULL;
        g_data[slot].grad_count = 0u;
        (void)UpdateUniformVertexColorsLocked((UINT32)slot);
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineZBatch(const int32_t *ids, UINT32 count, const int32_t *zs, UINT32 nvalues)
{
    int applied = 0, changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !zs || !nvalues) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        int32_t z = zs[i % nvalues];
        if (slot == EMPTY_SLOT) continue;
        if (M.z_index[slot] != z) {
            if (M.z_index[slot] == 0 && z != 0) ++g_ln.z_nonzero_count;
            else if (M.z_index[slot] != 0 && z == 0 && g_ln.z_nonzero_count) --g_ln.z_nonzero_count;
            M.z_index[slot] = z;
            if (M.order_pos[slot] >= 0) changed = 1;
        }
        ++applied;
    }
    if (changed) {
        g_z_order_dirty = 1;
        g_ln.render_pending = 1;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineBatch(const int32_t *ids, UINT32 count, const float *p0p1_xy, UINT32 ncoords,
              const float *widths, UINT32 nwidths,
              const float *rgba, UINT32 ncolors,
              const int32_t *zs, UINT32 nzs)
{
    int created = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !p0p1_xy || ncoords < 4u || (ncoords % 4u) ||
        !widths || !nwidths || !rgba || ncolors < 4u || (ncolors % 4u))
        return PBE_ERR_INVALID_ARG;
    const UINT32 segs = ncoords / 4u;
    const UINT32 cols = ncolors / 4u;
    for (UINT32 i = 0u; i < count; ++i) {
        const float *pts = p0p1_xy + (size_t)(i % segs) * 4u;
        const float w = widths[i % nwidths];
        const float *c = rgba + (size_t)(i % cols) * 4u;
        const int32_t z = (zs && nzs) ? zs[i % nzs] : 0;
        int rc = Line(ids[i], pts, 2u, w, c[0], c[1], c[2], c[3], z);
        if (rc == PBE_OK) ++created;
        else if (rc != PBE_ERR_DUPLICATE_ID) return rc;
    }
    return created;
}

int LineBatchRange(int32_t first_id, uint32_t count,
                   const float *segments, uint32_t ncoords,
                   const float *widths, uint32_t nwidths,
                   const float *rgba, uint32_t nvalues,
                   const int32_t *zs, uint32_t nzs)
{
    int created = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX ||
        (int64_t)first_id + (int64_t)count - 1 > INT32_MAX ||
        !segments || ncoords < 4u || (ncoords % 4u) ||
        !widths || !nwidths ||
        !rgba || nvalues < 4u || (nvalues % 4u) ||
        (nzs && !zs))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < ncoords; ++i)
        if (!isfinite(segments[i])) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < nwidths; ++i)
        if (!isfinite(widths[i]) || widths[i] <= 0.0f) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0u; i < nvalues; ++i)
        if (!ValidColor01(rgba[i])) return PBE_ERR_INVALID_ARG;
    const uint32_t segs = ncoords / 4u;
    const uint32_t cols = nvalues / 4u;
    for (uint32_t i = 0u; i < count; ++i) {
        const float *pts = segments + (size_t)(i % segs) * 4u;
        const float w = widths[i % nwidths];
        const float *c = rgba + (size_t)(i % cols) * 4u;
        const int32_t z = (zs && nzs) ? zs[i % nzs] : 0;
        const int32_t id = (int32_t)((int64_t)first_id + (int64_t)i);
        int rc = Line(id, pts, 2u, w, c[0], c[1], c[2], c[3], z);
        if (rc == PBE_OK) ++created;
        else if (rc != PBE_ERR_DUPLICATE_ID) return rc;
    }
    return created;
}

/* ------------------------------------------------------------------------- */
/* Snapshot, generazione, contorni per ombre                                 */
/* ------------------------------------------------------------------------- */
uint64_t PbeLineGetGeneration(int32_t id)
{
    uint64_t gen = 0u;
    int32_t slot;
    if (!IsAttached()) return 0u;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT) gen = g_data[slot].gen;
    LeaveCriticalSection(&g_ln.lock);
    return gen;
}

int PbeLineSnapshotBatch(const int32_t *ids, UINT32 count, float *xywh, uint8_t *state)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !xywh || !state)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        const int32_t slot = HashFindSlot(ids[i]);
        float x = 0.0f, y = 0.0f, w = 0.0f, h = 0.0f;
        state[i] = 0u;
        if (slot != EMPTY_SLOT) {
            x = M.x[slot]; y = M.y[slot];
            w = M.w[slot]; h = M.h[slot];
            state[i] = (uint8_t)(1u | (M.order_pos[slot] >= 0 ? 2u : 0u));
        }
        xywh[i * 4u + 0u] = x;
        xywh[i * 4u + 1u] = y;
        xywh[i * 4u + 2u] = w;
        xywh[i * 4u + 3u] = h;
    }
    LeaveCriticalSection(&g_ln.lock);
    return (int)count;
}

int PbeLineSnapshotRotationBatch(const int32_t *ids, UINT32 count, float *rotation)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !rotation)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        const int32_t slot = HashFindSlot(ids[i]);
        rotation[i] = slot == EMPTY_SLOT ? 0.0f : M.rotation[slot];
    }
    LeaveCriticalSection(&g_ln.lock);
    return (int)count;
}

int PbeLineOutlineCopy(int32_t id, UINT32 threshold, float *xy, UINT32 xy_capacity,
                       UINT32 *contour_counts, UINT32 contour_capacity,
                       UINT32 *vertex_count, UINT32 *contour_count)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!vertex_count || !contour_count || !threshold || threshold > 255u)
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_NOT_FOUND;
    }
    const LineSlotData *d = &g_data[slot];
    float max_alpha = M.a[slot];
    if (d->grad_count >= 2u && d->grad_stops) {
        float stop_max = 0.0f;
        for (uint32_t i = 0u; i < d->grad_count; ++i) {
            if (d->grad_stops[i].a > stop_max) stop_max = d->grad_stops[i].a;
        }
        max_alpha *= stop_max;
    }
    if (max_alpha * 255.0f < (float)threshold) {
        *vertex_count = 0u;
        *contour_count = 0u;
        LeaveCriticalSection(&g_ln.lock);
        return PBE_OK;
    }
    *vertex_count = d->outline_vtx_count;
    *contour_count = d->outline_contour_count;
    if ((d->outline_vtx_count && (!xy || xy_capacity < d->outline_vtx_count)) ||
        (d->outline_contour_count && (!contour_counts || contour_capacity < d->outline_contour_count))) {
        LeaveCriticalSection(&g_ln.lock);
        return 1; /* buffer small */
    }
    if (d->outline_vtx_count)
        memcpy(xy, d->outline_xy, (size_t)d->outline_vtx_count * 2u * sizeof(float));
    if (d->outline_contour_count)
        memcpy(contour_counts, d->outline_counts,
               (size_t)d->outline_contour_count * sizeof(UINT32));
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Intersezioni geometriche esatte (Line, Rect, Text, Sprite/GIF)            */
/* ------------------------------------------------------------------------- */
static inline int AabbOverlap(const float a[4], const float b[4])
{
    return a[0] <= b[0] + b[2] + PBE_LINE_HIT_TOLERANCE &&
           b[0] <= a[0] + a[2] + PBE_LINE_HIT_TOLERANCE &&
           a[1] <= b[1] + b[3] + PBE_LINE_HIT_TOLERANCE &&
           b[1] <= a[1] + a[3] + PBE_LINE_HIT_TOLERANCE;
}

static inline int ChunkOverlap(const float a[4], const float b[4])
{
    return a[0] <= b[2] + PBE_LINE_HIT_TOLERANCE &&
           b[0] <= a[2] + PBE_LINE_HIT_TOLERANCE &&
           a[1] <= b[3] + PBE_LINE_HIT_TOLERANCE &&
           b[1] <= a[3] + PBE_LINE_HIT_TOLERANCE;
}

static inline float Orient2D(float ax, float ay, float bx, float by, float cx, float cy)
{
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

static int PointInTri(float px, float py, const float t[6])
{
    float o0 = Orient2D(t[0], t[1], t[2], t[3], px, py);
    float o1 = Orient2D(t[2], t[3], t[4], t[5], px, py);
    float o2 = Orient2D(t[4], t[5], t[0], t[1], px, py);
    float area = fabsf(Orient2D(t[0], t[1], t[2], t[3], t[4], t[5]));
    float eps = PBE_LINE_HIT_TOLERANCE * fmaxf(1.0f, sqrtf(area));
    return (o0 >= -eps && o1 >= -eps && o2 >= -eps) ||
           (o0 <= eps && o1 <= eps && o2 <= eps);
}

static int SegsIntersect(float ax, float ay, float bx, float by,
                         float cx, float cy, float dx, float dy)
{
    float o1 = Orient2D(ax, ay, bx, by, cx, cy);
    float o2 = Orient2D(ax, ay, bx, by, dx, dy);
    float o3 = Orient2D(cx, cy, dx, dy, ax, ay);
    float o4 = Orient2D(cx, cy, dx, dy, bx, by);
    float eps = 1e-6f;
    if (((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
        ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps)))
        return 1;
    if (fabsf(o1) <= eps && cx >= fminf(ax, bx) - eps && cx <= fmaxf(ax, bx) + eps &&
        cy >= fminf(ay, by) - eps && cy <= fmaxf(ay, by) + eps) return 1;
    if (fabsf(o2) <= eps && dx >= fminf(ax, bx) - eps && dx <= fmaxf(ax, bx) + eps &&
        dy >= fminf(ay, by) - eps && dy <= fmaxf(ay, by) + eps) return 1;
    if (fabsf(o3) <= eps && ax >= fminf(cx, dx) - eps && ax <= fmaxf(cx, dx) + eps &&
        ay >= fminf(cy, dy) - eps && ay <= fmaxf(cy, dy) + eps) return 1;
    if (fabsf(o4) <= eps && bx >= fminf(cx, dx) - eps && bx <= fmaxf(cx, dx) + eps &&
        by >= fminf(cy, dy) - eps && by <= fmaxf(cy, dy) + eps) return 1;
    return 0;
}

static int TriTriIntersect(const float a[6], const float b[6])
{
    float aminx = fminf(a[0], fminf(a[2], a[4])), amaxx = fmaxf(a[0], fmaxf(a[2], a[4]));
    float aminy = fminf(a[1], fminf(a[3], a[5])), amaxy = fmaxf(a[1], fmaxf(a[3], a[5]));
    float bminx = fminf(b[0], fminf(b[2], b[4])), bmaxx = fmaxf(b[0], fmaxf(b[2], b[4]));
    float bminy = fminf(b[1], fminf(b[3], b[5])), bmaxy = fmaxf(b[1], fmaxf(b[3], b[5]));
    if (amaxx < bminx - PBE_LINE_HIT_TOLERANCE || bmaxx < aminx - PBE_LINE_HIT_TOLERANCE ||
        amaxy < bminy - PBE_LINE_HIT_TOLERANCE || bmaxy < aminy - PBE_LINE_HIT_TOLERANCE)
        return 0;
    for (int i = 0; i < 3; ++i) {
        if (PointInTri(a[2 * i], a[2 * i + 1], b)) return 1;
        if (PointInTri(b[2 * i], b[2 * i + 1], a)) return 1;
    }
    for (int i = 0; i < 3; ++i) {
        const int i2 = (i + 1) % 3;
        for (int j = 0; j < 3; ++j) {
            const int j2 = (j + 1) % 3;
            if (SegsIntersect(a[2 * i], a[2 * i + 1], a[2 * i2], a[2 * i2 + 1],
                              b[2 * j], b[2 * j + 1], b[2 * j2], b[2 * j2 + 1]))
                return 1;
        }
    }
    return 0;
}

static int TriBoxIntersect(const float t[6], float bx0, float by0, float bx1, float by1)
{
    float tminx = fminf(t[0], fminf(t[2], t[4])), tmaxx = fmaxf(t[0], fmaxf(t[2], t[4]));
    float tminy = fminf(t[1], fminf(t[3], t[5])), tmaxy = fmaxf(t[1], fmaxf(t[3], t[5]));
    if (tmaxx < bx0 - PBE_LINE_HIT_TOLERANCE || tminx > bx1 + PBE_LINE_HIT_TOLERANCE ||
        tmaxy < by0 - PBE_LINE_HIT_TOLERANCE || tminy > by1 + PBE_LINE_HIT_TOLERANCE)
        return 0;
    for (int i = 0; i < 3; ++i) {
        if (t[2 * i] >= bx0 - PBE_LINE_HIT_TOLERANCE && t[2 * i] <= bx1 + PBE_LINE_HIT_TOLERANCE &&
            t[2 * i + 1] >= by0 - PBE_LINE_HIT_TOLERANCE && t[2 * i + 1] <= by1 + PBE_LINE_HIT_TOLERANCE)
            return 1;
    }
    if (PointInTri(bx0, by0, t) || PointInTri(bx1, by0, t) ||
        PointInTri(bx1, by1, t) || PointInTri(bx0, by1, t))
        return 1;
    const float edges[4][4] = {
        {bx0, by0, bx1, by0}, {bx1, by0, bx1, by1},
        {bx1, by1, bx0, by1}, {bx0, by1, bx0, by0}
    };
    for (int i = 0; i < 3; ++i) {
        const int i2 = (i + 1) % 3;
        for (int e = 0; e < 4; ++e) {
            if (SegsIntersect(t[2 * i], t[2 * i + 1], t[2 * i2], t[2 * i2 + 1],
                              edges[e][0], edges[e][1], edges[e][2], edges[e][3]))
                return 1;
        }
    }
    return 0;
}

static float PointSegDistSq(float px, float py, float ax, float ay, float bx, float by)
{
    float dx = bx - ax, dy = by - ay;
    float d = dx * dx + dy * dy;
    if (d <= 1e-12f) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
    float u = ((px - ax) * dx + (py - ay) * dy) / d;
    if (u < 0.0f) u = 0.0f;
    else if (u > 1.0f) u = 1.0f;
    float qx = ax + u * dx, qy = ay + u * dy;
    return (px - qx) * (px - qx) + (py - qy) * (py - qy);
}

static int TriIntersectsCircle(const float t[6], float cx, float cy, float r)
{
    if (r <= 0.0f) return 0;
    if (PointInTri(cx, cy, t)) return 1;
    const float rsq = r * r;
    for (int i = 0; i < 3; ++i) {
        const int j = (i + 1) % 3;
        if (PointSegDistSq(cx, cy, t[2 * i], t[2 * i + 1],
                           t[2 * j], t[2 * j + 1]) <= rsq)
            return 1;
    }
    return 0;
}

static float RoundedRectSdf(float px, float py, float hw, float hh, float r)
{
    float dx = fabsf(px) - (hw - r);
    float dy = fabsf(py) - (hh - r);
    float ox = fmaxf(dx, 0.0f), oy = fmaxf(dy, 0.0f);
    return hypotf(ox, oy) + fminf(fmaxf(dx, dy), 0.0f) - r;
}

static int TriIntersectsRoundedRect(const float t[6], float hw, float hh, float r)
{
    if (r <= 1e-5f) return TriBoxIntersect(t, -hw, -hh, hw, hh);
    if (!TriBoxIntersect(t, -hw, -hh, hw, hh)) return 0;
    if (TriBoxIntersect(t, -hw + r, -hh, hw - r, hh)) return 1;
    if (TriBoxIntersect(t, -hw, -hh + r, hw, hh - r)) return 1;
    const float cx = hw - r, cy = hh - r;
    return TriIntersectsCircle(t, -cx, -cy, r) ||
           TriIntersectsCircle(t,  cx, -cy, r) ||
           TriIntersectsCircle(t,  cx,  cy, r) ||
           TriIntersectsCircle(t, -cx,  cy, r);
}

static int LineHitSlotLocked(UINT32 slot, float x, float y)
{
    const LineSlotData *d = &g_data[slot];
    if (x < d->world_aabb[0] - PBE_LINE_HIT_TOLERANCE ||
        x > d->world_aabb[0] + d->world_aabb[2] + PBE_LINE_HIT_TOLERANCE ||
        y < d->world_aabb[1] - PBE_LINE_HIT_TOLERANCE ||
        y > d->world_aabb[1] + d->world_aabb[3] + PBE_LINE_HIT_TOLERANCE)
        return 0;
    for (uint32_t c = 0u; c < d->chunk_count; ++c) {
        const float *cb = d->chunk_aabbs + c * 4u;
        if (x < cb[0] - PBE_LINE_HIT_TOLERANCE || x > cb[2] + PBE_LINE_HIT_TOLERANCE ||
            y < cb[1] - PBE_LINE_HIT_TOLERANCE || y > cb[3] + PBE_LINE_HIT_TOLERANCE)
            continue;
        const uint32_t t0 = c * LINE_CHUNK_TRIS;
        const uint32_t t1 = (t0 + LINE_CHUNK_TRIS < d->tri_count) ? t0 + LINE_CHUNK_TRIS : d->tri_count;
        for (uint32_t ti = t0; ti < t1; ++ti)
            if (PointInTri(x, y, d->core_tris + ti * 6u)) return 1;
    }
    return 0;
}

static int LineSlotsIntersectLocked(UINT32 sa, UINT32 sb)
{
    const LineSlotData *da = &g_data[sa];
    const LineSlotData *db = &g_data[sb];
    if (!AabbOverlap(da->world_aabb, db->world_aabb)) return 0;
    for (uint32_t ca = 0u; ca < da->chunk_count; ++ca) {
        const float *cba = da->chunk_aabbs + ca * 4u;
        const uint32_t ta0 = ca * LINE_CHUNK_TRIS;
        const uint32_t ta1 = (ta0 + LINE_CHUNK_TRIS < da->tri_count) ? ta0 + LINE_CHUNK_TRIS : da->tri_count;
        for (uint32_t cb = 0u; cb < db->chunk_count; ++cb) {
            const float *cbb = db->chunk_aabbs + cb * 4u;
            if (!ChunkOverlap(cba, cbb)) continue;
            const uint32_t tb0 = cb * LINE_CHUNK_TRIS;
            const uint32_t tb1 = (tb0 + LINE_CHUNK_TRIS < db->tri_count) ? tb0 + LINE_CHUNK_TRIS : db->tri_count;
            for (uint32_t ia = ta0; ia < ta1; ++ia) {
                for (uint32_t ib = tb0; ib < tb1; ++ib) {
                    if (TriTriIntersect(da->core_tris + ia * 6u, db->core_tris + ib * 6u))
                        return 1;
                }
            }
        }
    }
    return 0;
}

static int LineIntersectsRectShapeLocked(UINT32 slot, const PbeRectShape *rs)
{
    const LineSlotData *d = &g_data[slot];
    if ((rs->state & 3u) != 3u || rs->w <= 0.0f || rs->h <= 0.0f) return 0;
    const int has_border = (rs->border_flags & PBE_RECT_BORDER_ENABLED) != 0u;
    const int filled = !has_border || ((rs->border_flags & PBE_RECT_BORDER_FILL) != 0u);
    if (!filled && rs->border_width <= 0.0f) return 0;
    const float hw = 0.5f * rs->w, hh = 0.5f * rs->h;
    const float cx = rs->x + hw, cy = rs->y + hh;
    const float r = fminf(fmaxf(0.0f, rs->corner_radius), fminf(hw, hh));
    const float bw = has_border ? fminf(fmaxf(0.0f, rs->border_width), fminf(hw, hh)) : 0.0f;
    const float cs = cosf(rs->rotation), sn = sinf(rs->rotation);

    for (uint32_t ti = 0u; ti < d->tri_count; ++ti) {
        const float *wt = d->core_tris + ti * 6u;
        float lt[6];
        for (int k = 0; k < 3; ++k) {
            const float dx = wt[2 * k] - cx;
            const float dy = wt[2 * k + 1] - cy;
            lt[2 * k] = dx * cs + dy * sn;
            lt[2 * k + 1] = -dx * sn + dy * cs;
        }
        if (!TriIntersectsRoundedRect(lt, hw, hh, r)) continue;
        if (!filled && bw > 0.0f && hw > bw && hh > bw) {
            const float ihw = hw - bw, ihh = hh - bw;
            const float ir = fmaxf(0.0f, r - bw);
            int all_in = 1;
            for (int k = 0; k < 3; ++k) {
                if (RoundedRectSdf(lt[2 * k], lt[2 * k + 1], ihw, ihh, ir) >= -PBE_LINE_HIT_TOLERANCE) {
                    all_in = 0;
                    break;
                }
            }
            if (all_in) continue;
        }
        return 1;
    }
    return 0;
}

static int LineIntersectsWidgetLocked(UINT32 slot, uint32_t kind, int32_t target_id,
                                      uint32_t threshold)
{
    const LineSlotData *d = &g_data[slot];
    if (kind == PBE_WORLD_LINE) {
        int32_t sb = HashFindSlot(target_id);
        if (sb == EMPTY_SLOT || M.order_pos[sb] < 0) return 0;
        return LineSlotsIntersectLocked(slot, (UINT32)sb);
    }
    if (kind == PBE_WORLD_RECT) {
        PbeRectShape rs;
        if (PbeRectSnapshotShape(target_id, &rs) != PBE_OK) return 0;
        return LineIntersectsRectShapeLocked(slot, &rs);
    }
    if (kind == PBE_WORLD_TEXT) {
        int hit = PbeTextIntersectsTriangles(target_id, threshold, d->core_tris, d->tri_count);
        return hit > 0 ? 1 : 0;
    }
    if (kind == PBE_WORLD_SPRITE) {
        int hit = PbeSpriteIntersectsTriangles(target_id, threshold, d->core_tris, d->tri_count);
        return hit > 0 ? 1 : 0;
    }
    return 0;
}

int LineHitTest(int32_t id, float x, float y)
{
    int hit = 0;
    int32_t slot;
    if (!IsAttached() || !isfinite(x) || !isfinite(y)) return 0;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && M.order_pos[slot] >= 0)
        hit = LineHitSlotLocked((UINT32)slot, x, y);
    LeaveCriticalSection(&g_ln.lock);
    return hit;
}

int LineHitTestBatch(const int32_t *ids, UINT32 count, const float *xy,
                     UINT32 nvalues, uint8_t *out)
{
    int hits = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !xy || !out || !nvalues || (nvalues % 2u))
        return PBE_ERR_INVALID_ARG;
    const UINT32 pairs = nvalues / 2u;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        const float px = xy[2u * (i % pairs)];
        const float py = xy[2u * (i % pairs) + 1u];
        int32_t slot = HashFindSlot(ids[i]);
        uint8_t hit = (slot != EMPTY_SLOT && M.order_pos[slot] >= 0 &&
                       isfinite(px) && isfinite(py) &&
                       LineHitSlotLocked((UINT32)slot, px, py)) ? 1u : 0u;
        out[i] = hit;
        hits += hit;
    }
    LeaveCriticalSection(&g_ln.lock);
    return hits;
}

int LineIntersectsLine(int32_t id_a, int32_t id_b)
{
    int hit = 0;
    int32_t sa, sb;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_ln.lock);
    sa = HashFindSlot(id_a);
    sb = HashFindSlot(id_b);
    if (sa != EMPTY_SLOT && sb != EMPTY_SLOT &&
        M.order_pos[sa] >= 0 && M.order_pos[sb] >= 0)
        hit = LineSlotsIntersectLocked((UINT32)sa, (UINT32)sb);
    LeaveCriticalSection(&g_ln.lock);
    return hit;
}

int LineIntersectsRect(int32_t id, float x, float y, float w, float h)
{
    int hit = 0;
    int32_t slot;
    float bx0, by0, bx1, by1;
    if (!IsAttached() || !isfinite(x) || !isfinite(y) || !isfinite(w) || !isfinite(h))
        return 0;
    bx0 = w >= 0.0f ? x : x + w;
    bx1 = w >= 0.0f ? x + w : x;
    by0 = h >= 0.0f ? y : y + h;
    by1 = h >= 0.0f ? y + h : y;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && M.order_pos[slot] >= 0) {
        const LineSlotData *d = &g_data[slot];
        const float rb[4] = {bx0, by0, bx1 - bx0, by1 - by0};
        if (AabbOverlap(d->world_aabb, rb)) {
            for (uint32_t c = 0u; c < d->chunk_count && !hit; ++c) {
                const float *cb = d->chunk_aabbs + c * 4u;
                if (cb[2] < bx0 - PBE_LINE_HIT_TOLERANCE || cb[0] > bx1 + PBE_LINE_HIT_TOLERANCE ||
                    cb[3] < by0 - PBE_LINE_HIT_TOLERANCE || cb[1] > by1 + PBE_LINE_HIT_TOLERANCE)
                    continue;
                const uint32_t t0 = c * LINE_CHUNK_TRIS;
                const uint32_t t1 = (t0 + LINE_CHUNK_TRIS < d->tri_count) ? t0 + LINE_CHUNK_TRIS : d->tri_count;
                for (uint32_t ti = t0; ti < t1; ++ti) {
                    if (TriBoxIntersect(d->core_tris + ti * 6u, bx0, by0, bx1, by1)) {
                        hit = 1;
                        break;
                    }
                }
            }
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    return hit;
}

int LineIntersectsWidget(int32_t id, uint32_t kind, int32_t target_id, uint32_t threshold)
{
    int hit = 0;
    int32_t slot;
    if (!IsAttached() || !threshold || threshold > 255u) return 0;
    if (kind > PBE_WORLD_LINE) return 0;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && M.order_pos[slot] >= 0)
        hit = LineIntersectsWidgetLocked((UINT32)slot, kind, target_id, threshold);
    LeaveCriticalSection(&g_ln.lock);
    return hit;
}

/* ------------------------------------------------------------------------- */
/* Collider nativi Line <-> Widget (Rect, Text, Sprite/GIF, Line)            */
/* ------------------------------------------------------------------------- */
typedef void (*LineWidgetColFn)(int32_t line_id, uint32_t kind, int32_t target_id);

typedef struct LineWidgetColPair {
    int32_t line_id;
    uint32_t kind;
    int32_t target_id;
    uint32_t threshold;
    LineWidgetColFn callback;
    uint8_t overlapping;
} LineWidgetColPair;

typedef struct LineWidgetColEvent {
    LineWidgetColFn callback;
    int32_t line_id;
    uint32_t kind;
    int32_t target_id;
} LineWidgetColEvent;

static CRITICAL_SECTION g_wcol_lock;
static int g_wcol_ready;
static LineWidgetColPair *g_wcol;
static UINT32 g_wcol_count, g_wcol_cap;
static volatile LONG g_wcol_active;

static void WidgetColOpen(void)
{
    if (!g_wcol_ready) {
        InitializeCriticalSection(&g_wcol_lock);
        g_wcol_ready = 1;
    }
    g_wcol_count = 0u;
    InterlockedExchange(&g_wcol_active, 0);
}

static void WidgetColClose(void)
{
    if (g_wcol_ready) EnterCriticalSection(&g_wcol_lock);
    free(g_wcol);
    g_wcol = NULL;
    g_wcol_count = g_wcol_cap = 0u;
    InterlockedExchange(&g_wcol_active, 0);
    if (g_wcol_ready) {
        LeaveCriticalSection(&g_wcol_lock);
        DeleteCriticalSection(&g_wcol_lock);
        g_wcol_ready = 0;
    }
}

static void WidgetColClearAll(void)
{
    if (!g_wcol_ready) return;
    EnterCriticalSection(&g_wcol_lock);
    g_wcol_count = 0u;
    InterlockedExchange(&g_wcol_active, 0);
    LeaveCriticalSection(&g_wcol_lock);
}

static void WidgetColForgetLine(int32_t line_id)
{
    if (!g_wcol_ready || !InterlockedCompareExchange(&g_wcol_active, 0, 0)) return;
    EnterCriticalSection(&g_wcol_lock);
    for (UINT32 i = 0u; i < g_wcol_count; ) {
        if (g_wcol[i].line_id == line_id ||
            (g_wcol[i].kind == PBE_WORLD_LINE && g_wcol[i].target_id == line_id)) {
            g_wcol[i] = g_wcol[--g_wcol_count];
            continue;
        }
        ++i;
    }
    if (!g_wcol_count) InterlockedExchange(&g_wcol_active, 0);
    LeaveCriticalSection(&g_wcol_lock);
}

static int WidgetExistsCheck(uint32_t kind, int32_t target_id)
{
    if (kind == PBE_WORLD_LINE) return HashFindSlot(target_id) != EMPTY_SLOT;
    if (kind == PBE_WORLD_RECT) {
        PbeRectShape rs;
        return PbeRectSnapshotShape(target_id, &rs) == PBE_OK && (rs.state & 1u) != 0u;
    }
    if (kind == PBE_WORLD_TEXT) {
        float xywh[4]; uint8_t st = 0u;
        return PbeTextSnapshotBatch(&target_id, 1u, xywh, &st) == 1 && (st & 1u) != 0u;
    }
    if (kind == PBE_WORLD_SPRITE) {
        float xywh[4]; uint8_t st = 0u;
        return PbeSpriteSnapshotBatch(&target_id, 1u, xywh, &st) == 1 && (st & 1u) != 0u;
    }
    return 0;
}

static void WidgetColCheck(void)
{
    if (!g_wcol_ready || !InterlockedCompareExchange(&g_wcol_active, 0, 0)) return;
    LineWidgetColEvent stack_ev[16];
    LineWidgetColEvent *ev = stack_ev;
    UINT32 n = 0u, cap = 16u;

    EnterCriticalSection(&g_wcol_lock);
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < g_wcol_count; ) {
        LineWidgetColPair *p = &g_wcol[i];
        int32_t slot = HashFindSlot(p->line_id);
        if (slot == EMPTY_SLOT || !WidgetExistsCheck(p->kind, p->target_id)) {
            g_wcol[i] = g_wcol[--g_wcol_count];
            continue;
        }
        int current = (M.order_pos[slot] >= 0) &&
            LineIntersectsWidgetLocked((UINT32)slot, p->kind, p->target_id, p->threshold);
        if (current && !p->overlapping) {
            if (n == cap) {
                LineWidgetColEvent *grown = (LineWidgetColEvent *)malloc(
                    (size_t)cap * 2u * sizeof(LineWidgetColEvent));
                if (grown) {
                    memcpy(grown, ev, (size_t)n * sizeof(LineWidgetColEvent));
                    if (ev != stack_ev) free(ev);
                    ev = grown;
                    cap *= 2u;
                }
            }
            if (n < cap) {
                ev[n].callback = p->callback;
                ev[n].line_id = p->line_id;
                ev[n].kind = p->kind;
                ev[n].target_id = p->target_id;
                ++n;
            }
        }
        p->overlapping = (uint8_t)current;
        ++i;
    }
    if (!g_wcol_count) InterlockedExchange(&g_wcol_active, 0);
    LeaveCriticalSection(&g_ln.lock);
    LeaveCriticalSection(&g_wcol_lock);

    for (UINT32 i = 0u; i < n; ++i)
        if (ev[i].callback)
            ev[i].callback(ev[i].line_id, ev[i].kind, ev[i].target_id);
    if (ev != stack_ev) free(ev);
}

int LineWidgetCollider(int32_t line_id, uint32_t kind, int32_t target_id,
                       uint32_t threshold, LineWidgetColFn cb)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (kind > PBE_WORLD_LINE || !threshold || threshold > 255u || !cb)
        return PBE_ERR_INVALID_ARG;
    if (kind == PBE_WORLD_LINE && line_id == target_id) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_wcol_lock);
    EnterCriticalSection(&g_ln.lock);
    if (HashFindSlot(line_id) == EMPTY_SLOT || !WidgetExistsCheck(kind, target_id)) {
        LeaveCriticalSection(&g_ln.lock);
        LeaveCriticalSection(&g_wcol_lock);
        return PBE_ERR_NOT_FOUND;
    }
    UINT32 idx = g_wcol_count;
    for (UINT32 i = 0u; i < g_wcol_count; ++i) {
        if (g_wcol[i].line_id == line_id && g_wcol[i].kind == kind &&
            g_wcol[i].target_id == target_id) {
            idx = i;
            break;
        }
    }
    if (idx == g_wcol_count) {
        if (g_wcol_count == g_wcol_cap) {
            UINT32 cap = g_wcol_cap ? g_wcol_cap * 2u : 16u;
            LineWidgetColPair *next = (LineWidgetColPair *)realloc(
                g_wcol, (size_t)cap * sizeof(LineWidgetColPair));
            if (!next) {
                LeaveCriticalSection(&g_ln.lock);
                LeaveCriticalSection(&g_wcol_lock);
                return PBE_ERR_OUT_OF_MEMORY;
            }
            g_wcol = next;
            g_wcol_cap = cap;
        }
        ++g_wcol_count;
    }
    g_wcol[idx].line_id = line_id;
    g_wcol[idx].kind = kind;
    g_wcol[idx].target_id = target_id;
    g_wcol[idx].threshold = threshold;
    g_wcol[idx].callback = cb;
    g_wcol[idx].overlapping = 0u;
    InterlockedExchange(&g_wcol_active, 1);
    LeaveCriticalSection(&g_ln.lock);
    LeaveCriticalSection(&g_wcol_lock);
    WidgetColCheck();
    return PBE_OK;
}

int LineWidgetColliderStop(int32_t line_id, uint32_t kind, int32_t target_id)
{
    int found = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (kind > PBE_WORLD_LINE) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_wcol_lock);
    for (UINT32 i = 0u; i < g_wcol_count; ++i) {
        if (g_wcol[i].line_id == line_id && g_wcol[i].kind == kind &&
            g_wcol[i].target_id == target_id) {
            g_wcol[i] = g_wcol[--g_wcol_count];
            found = 1;
            break;
        }
    }
    if (!g_wcol_count) InterlockedExchange(&g_wcol_active, 0);
    LeaveCriticalSection(&g_wcol_lock);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

/* ------------------------------------------------------------------------- */
/* Collisioni Line <-> Line / Window tramite pbe_collide.inc                 */
/* ------------------------------------------------------------------------- */
typedef struct ColSaved { float r, g, b, a; uint8_t visible; } ColSaved;

#define COL_SCENE_LOCK()   EnterCriticalSection(&g_ln.lock)
#define COL_SCENE_UNLOCK() LeaveCriticalSection(&g_ln.lock)
#define COL_ATTACHED()     IsAttached()
#define COL_USE_SWEEP      0
#define COL_PRECISE_PAIR(id_a, id_b, slot_a, slot_b) \
    LineSlotsIntersectLocked((slot_a), (slot_b))

static int32_t ColHostFind(int32_t id) { return HashFindSlot(id); }

static void ColHostBounds(UINT32 slot, float b[4])
{
    memcpy(b, g_data[slot].world_aabb, 4u * sizeof(float));
}

static void ColHostShift(UINT32 slot, float dx, float dy)
{
    ShiftGeometryLocked(slot, dx, dy);
}

static void ColHostVelocity(UINT32 slot, float *vx, float *vy)
{
    *vx = M.vx[slot]; *vy = M.vy[slot];
}

static void ColHostStopAxes(UINT32 slot, int stop_x, int stop_y)
{
    if (stop_x) M.vx[slot] = 0.0f;
    if (stop_y) M.vy[slot] = 0.0f;
    AnimSyncLocked(slot);
}

static void ColHostSave(UINT32 slot, ColSaved *s)
{
    s->r = M.r[slot]; s->g = M.g[slot]; s->b = M.b[slot]; s->a = M.a[slot];
    s->visible = (uint8_t)(M.order_pos[slot] >= 0);
}

static int ColHostApply(UINT32 slot, int debug, const float rgba[4])
{
    if (!debug) return LineHideSlotLocked(slot);
    M.r[slot] = rgba[0]; M.g[slot] = rgba[1]; M.b[slot] = rgba[2]; M.a[slot] = rgba[3];
    M.rgba8[slot] = PackRGBA8(rgba[0], rgba[1], rgba[2], rgba[3]);
    (void)UpdateUniformVertexColorsLocked(slot);
    (void)LineShowSlotLocked(slot);
    return 1;
}

static int ColHostRestore(UINT32 slot, const ColSaved *s)
{
    M.r[slot] = s->r; M.g[slot] = s->g; M.b[slot] = s->b; M.a[slot] = s->a;
    M.rgba8[slot] = PackRGBA8(s->r, s->g, s->b, s->a);
    (void)UpdateUniformVertexColorsLocked(slot);
    if (s->visible) (void)LineShowSlotLocked(slot);
    else (void)LineHideSlotLocked(slot);
    return 1;
}

static void ColHostWake(void) { Notify(PBE_NOTIFY_WAKE); }

#include "pbe_collide.inc"

void PbeLineSetWindow(HWND window)
{
    InterlockedExchangePointer((PVOID volatile *)&g_col_window, (PVOID)window);
}

void PbeLineColliderStep(void)
{
    ColCheck();
    WidgetColCheck();
}

int LineCollider(int32_t id, int32_t collider_id, UINT32 debug,
                 float r, float g, float b, float a, ColPairFn cb)
{ return ColPairOne(id, collider_id, debug, r, g, b, a, cb, 0u); }
int LineColliderStatic(int32_t id, int32_t collider_id, UINT32 debug,
                       float r, float g, float b, float a, ColPairFn cb)
{ return ColPairOne(id, collider_id, debug, r, g, b, a, cb, 1u); }
int LineColliderStop(int32_t id, int32_t collider_id)
{
    int rc = ColPairStopBatch(&id, &collider_id, 1u);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}
int LineWindowCollider(int32_t id, HWND window, ColWindowFn cb)
{
    uint8_t m = 0u;
    int rc = ColWindowBatch(&id, 1u, window, cb, &m);
    return rc < 0 ? rc : (m ? PBE_OK : PBE_ERR_NOT_FOUND);
}
int LineWindowColliderStop(int32_t id)
{
    int rc = ColWindowStopBatch(&id, 1u);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}
int LineWindowEdgeContact(int32_t id) { return ColBoundsOne(id, 0); }
int LineWindowOutOfBounds(int32_t id) { return ColBoundsOne(id, 1); }

int LineColliderBatch(const int32_t *ids, const int32_t *targets, UINT32 count,
                      UINT32 debug, float r, float g, float b, float a,
                      ColPairFn cb, uint8_t *applied_mask)
{ return ColPairBatch(ids, targets, count, debug, r, g, b, a, cb, 0u, applied_mask); }
int LineColliderStaticBatch(const int32_t *ids, const int32_t *targets, UINT32 count,
                            UINT32 debug, float r, float g, float b, float a,
                            ColPairFn cb, uint8_t *applied_mask)
{ return ColPairBatch(ids, targets, count, debug, r, g, b, a, cb, 1u, applied_mask); }
int LineColliderStopBatch(const int32_t *ids, const int32_t *targets, UINT32 count)
{ return ColPairStopBatch(ids, targets, count); }
int LineWindowColliderBatch(const int32_t *ids, UINT32 count, HWND window,
                            ColWindowFn cb, uint8_t *applied_mask)
{ return ColWindowBatch(ids, count, window, cb, applied_mask); }
int LineCollisionMask(int32_t id, uint32_t layer, uint32_t mask)
{ return ColMaskSetOne(id, layer, mask); }
int LineCollisionMaskBatch(const int32_t *ids, uint32_t count, const uint32_t *layers, const uint32_t *masks)
{ return ColMaskSetBatch(ids, count, layers, masks); }
int LineGetCollisionMask(int32_t id, uint32_t *out_layer, uint32_t *out_mask)
{ return ColMaskGetOne(id, out_layer, out_mask); }

int LineWindowColliderStopBatch(const int32_t *ids, UINT32 count)
{ return ColWindowStopBatch(ids, count); }
int LineWindowEdgeContactBatch(const int32_t *ids, UINT32 count, int32_t *out)
{ return ColBoundsBatch(ids, count, out, 0); }
int LineWindowOutOfBoundsBatch(const int32_t *ids, UINT32 count, int32_t *out)
{ return ColBoundsBatch(ids, count, out, 1); }

static int LineExtrudeValid(float height, float lean_x, float shade_front,
                            float shade_side, float bevel)
{
    return isfinite(height) && height >= 0.0f &&
           isfinite(lean_x) &&
           isfinite(shade_front) && shade_front >= 0.0f && shade_front <= 2.0f &&
           isfinite(shade_side) && shade_side >= 0.0f && shade_side <= 2.0f &&
           isfinite(bevel) && bevel >= 0.0f && bevel <= 1.0f;
}

static int LineEnsureExtrudeCapacityLocked(UINT32 need)
{
    UINT32 cap = need > g_capacity ? need : g_capacity;
    if (!cap) return 1;
    if (g_ln.extrude && g_ln.extrude_capacity >= cap) return 1;
    PbeExtrude *ne = (PbeExtrude *)calloc(cap, sizeof(PbeExtrude));
    if (!ne) return 0;
    if (g_ln.extrude && g_ln.used) {
        UINT32 cp = g_ln.used < g_ln.extrude_capacity ? g_ln.used : g_ln.extrude_capacity;
        memcpy(ne, g_ln.extrude, (size_t)cp * sizeof(PbeExtrude));
    }
    free(g_ln.extrude);
    g_ln.extrude = ne;
    g_ln.extrude_capacity = cap;
    g_ln.extrude_dirty = 1;
    return 1;
}

static int LineExtrudeSetLocked(int32_t id, float height, float lean_x,
                                float shade_front, float shade_side, float bevel,
                                int *changed)
{
    int32_t slot = HashFindSlot(id);
    int was_active, now_active;
    if (slot == EMPTY_SLOT) return 0;
    if (height <= 0.0f) {
        if (!g_ln.extrude || (UINT32)slot >= g_ln.extrude_capacity) return 1;
        was_active = g_ln.extrude[slot].height > 0.0f;
        if (was_active) {
            memset(&g_ln.extrude[slot], 0, sizeof(PbeExtrude));
            if (g_ln.extrude_count) --g_ln.extrude_count;
            g_ln.extrude_dirty = 1;
            g_ln.render_pending = 1;
            *changed = 1;
        }
        return 1;
    }
    if (!LineEnsureExtrudeCapacityLocked((UINT32)slot + 1u)) return -1;
    {
        PbeExtrude *e = &g_ln.extrude[slot];
        was_active = e->height > 0.0f;
        now_active = height > 0.0f;
        if (e->height != height || e->lean_x != lean_x ||
            e->shade_front != shade_front || e->shade_side != shade_side ||
            e->bevel != bevel) {
            e->height = height;
            e->lean_x = lean_x;
            e->shade_front = shade_front;
            e->shade_side = shade_side;
            e->bevel = bevel;
            e->pad = 0.0f;
            if (!was_active && now_active) ++g_ln.extrude_count;
            g_ln.extrude_dirty = 1;
            g_ln.render_pending = 1;
            *changed = 1;
        }
    }
    return 1;
}

int LineExtrude(int32_t id, float height, float lean_x,
                float shade_front, float shade_side, float bevel)
{
    int changed = 0, rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!LineExtrudeValid(height, lean_x, shade_front, shade_side, bevel))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    if (height > 0.0f && !LineEnsureExtrudeCapacityLocked(g_capacity)) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    rc = LineExtrudeSetLocked(id, height, lean_x, shade_front, shade_side, bevel, &changed);
    LeaveCriticalSection(&g_ln.lock);
    if (rc < 0) return PBE_ERR_OUT_OF_MEMORY;
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return rc ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int LineExtrudeMany(const int32_t *ids, int32_t first_id, uint32_t count,
                           const float *params, uint32_t nparams, int range)
{
    int changed = 0, applied = 0, need_alloc = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !params || !nparams || (!range && !ids) ||
        (range && (int64_t)first_id + (int64_t)count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nparams; ++i) {
        const float *p = params + (size_t)i * 5u;
        if (!LineExtrudeValid(p[0], p[1], p[2], p[3], p[4]))
            return PBE_ERR_INVALID_ARG;
        if (p[0] > 0.0f) need_alloc = 1;
    }
    EnterCriticalSection(&g_ln.lock);
    if (need_alloc && !LineEnsureExtrudeCapacityLocked(g_capacity)) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + (int64_t)i) : ids[i];
        const float *p = params + (size_t)k * 5u;
        int rc = LineExtrudeSetLocked(id, p[0], p[1], p[2], p[3], p[4], &changed);
        if (rc < 0) {
            LeaveCriticalSection(&g_ln.lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        applied += rc;
        if (++k == nparams) k = 0;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineExtrudeBatch(const int32_t *ids, uint32_t count,
                     const float *params, uint32_t nparams)
{ return LineExtrudeMany(ids, 0, count, params, nparams, 0); }

int LineExtrudeRange(int32_t first_id, uint32_t count,
                     const float *params, uint32_t nparams)
{ return LineExtrudeMany(NULL, first_id, count, params, nparams, 1); }

/* Runtime limits & hardware-direct pre-allocation. */
int LineSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_LINE_LIMIT_SLOTS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_slots = (uint32_t)value;
        return PBE_OK;
    case PBE_LINE_LIMIT_VERTICES:
        if (value > (uint64_t)(UINT32_MAX / 2u)) return PBE_ERR_INVALID_ARG;
        g_limit_vertices = (uint32_t)value;
        return PBE_OK;
    case PBE_LINE_LIMIT_POLY_POINTS:
        if (value > (uint64_t)(UINT32_MAX / 2u)) return PBE_ERR_INVALID_ARG;
        g_limit_poly_points = (uint32_t)value;
        return PBE_OK;
    case PBE_LINE_LIMIT_CURVE_DEPTH:
        if (value == 0u) { g_limit_curve_depth = LINE_MAX_CURVE_DEPTH; return PBE_OK; }
        if (value < 1u || value > 24u) return PBE_ERR_INVALID_ARG;
        g_limit_curve_depth = (uint32_t)value;
        return PBE_OK;
    case PBE_LINE_LIMIT_GRADIENT_STOPS:
        if (value > (uint64_t)INT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_gradient_stops = (uint32_t)value;
        return PBE_OK;
    case PBE_LINE_LIMIT_DASH_SEGMENTS:
        if (value > (uint64_t)INT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_dash_segments = (uint32_t)value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int LineGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_LINE_LIMIT_SLOTS: *out_value = (uint64_t)g_limit_slots; return PBE_OK;
    case PBE_LINE_LIMIT_VERTICES: *out_value = (uint64_t)g_limit_vertices; return PBE_OK;
    case PBE_LINE_LIMIT_POLY_POINTS: *out_value = (uint64_t)g_limit_poly_points; return PBE_OK;
    case PBE_LINE_LIMIT_CURVE_DEPTH: *out_value = (uint64_t)g_limit_curve_depth; return PBE_OK;
    case PBE_LINE_LIMIT_GRADIENT_STOPS: *out_value = (uint64_t)g_limit_gradient_stops; return PBE_OK;
    case PBE_LINE_LIMIT_DASH_SEGMENTS: *out_value = (uint64_t)g_limit_dash_segments; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int LineReserve(uint32_t slots, uint32_t vertices)
{
    if (!g_ln.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    if (slots && (!SlotsEnsureCapacity(slots) || !RenderEnsureCapacity(slots))) {
        LeaveCriticalSection(&g_ln.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (vertices && vertices > g_ln.vertex_used) {
        if (!VertexPoolReserve(vertices - g_ln.vertex_used)) {
            LeaveCriticalSection(&g_ln.lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

static uint64_t LineCurrentBytesLocked(void)
{
    uint64_t bytes = (uint64_t)g_line_block_bytes;
    bytes += (uint64_t)g_ln.vertex_capacity * sizeof(PbeLineGpuVertex);
    bytes += (uint64_t)g_capacity * sizeof(LineSlotData);
    bytes += (uint64_t)g_ln.render_capacity * sizeof(UINT32);
    bytes += (uint64_t)g_ln.extrude_capacity * sizeof(PbeExtrude);
    bytes += (uint64_t)g_ln.blend_capacity * sizeof(uint8_t);
    bytes += (uint64_t)g_ln.clip_capacity * sizeof(uint16_t);
    bytes += (uint64_t)g_line_tags_cap * sizeof(uint16_t);
    return bytes;
}

int LineMemoryTrim(void)
{
    if (!g_ln.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    if (!g_ln.count) {
        for (UINT32 i = 0u; i < g_ln.used; ++i) {
            if (M.block) free(M.col_data[i]);
            if (M.live && M.live[i]) SlotDataFree(&g_data[i]);
        }
        PbeMemFree(M.block, g_line_block_vm); memset(&M, 0, sizeof(M));
        g_line_block_vm = 0u; g_line_block_bytes = 0u;
        free(g_data); g_data = NULL;
        free(g_hash_block); g_hash_block = g_hash_ids = g_hash_slots = NULL;
        free(g_ln.render_order); g_ln.render_order = NULL;
        PbeMemFree(g_ln.vertices, g_line_vtx_vm); g_ln.vertices = NULL; g_line_vtx_vm = 0u;
        g_ln.vertex_used = g_ln.vertex_capacity = g_ln.vertex_dirty_lo = g_ln.vertex_dirty_hi = 0u;
        g_ln.vertex_full_dirty = 1;
        free(g_ln.extrude); g_ln.extrude = NULL; g_ln.extrude_capacity = g_ln.extrude_count = 0u; g_ln.extrude_dirty = 1;
        free(g_ln.blend_mode); g_ln.blend_mode = NULL; g_ln.blend_capacity = g_ln.blend_nonzero_count = 0u;
        free(g_ln.clip_id); g_ln.clip_id = NULL; g_ln.clip_capacity = g_ln.clip_nonzero_count = 0u;
        free(g_line_tags); g_line_tags = NULL; g_line_tags_cap = 0u;
        free(g_moving_slots); g_moving_slots = NULL; g_moving_capacity = g_ln.moving_count = 0u;
        free(g_bslots); g_bslots = NULL; g_bslots_cap = 0u;
        g_capacity = g_hash_capacity = g_hash_count = g_render_capacity = 0u;
        g_ln.used = g_ln.render_used = g_ln.render_count = g_ln.z_nonzero_count = 0u;
        g_free_top = EMPTY_SLOT; g_free_count = 0u;
        g_direct = 1; g_direct_base = 0; g_z_order_dirty = 0;
        PublishPointers();
    } else {
        /* Force vertex compaction */
        UINT32 live_verts = 0u;
        for (UINT32 i = 0u; i < g_ln.used; ++i)
            if (M.live[i]) live_verts += M.vtx_count[i];
        if (!live_verts) {
            PbeMemFree(g_ln.vertices, g_line_vtx_vm);
            g_ln.vertices = NULL; g_line_vtx_vm = 0u;
            g_ln.vertex_used = g_ln.vertex_capacity = 0u;
            for (UINT32 i = 0u; i < g_ln.used; ++i) M.vtx_first[i] = M.vtx_count[i] = M.vtx_cap[i] = 0u;
        } else {
            uint8_t cvm = 0u;
            PbeLineGpuVertex *compact = (PbeLineGpuVertex *)PbeMemAllocZero((size_t)live_verts * sizeof(PbeLineGpuVertex), &cvm);
            if (compact) {
                UINT32 cursor = 0u;
                for (UINT32 i = 0u; i < g_ln.used; ++i) {
                    if (!M.live[i] || !M.vtx_count[i]) { M.vtx_first[i] = M.vtx_count[i] = M.vtx_cap[i] = 0u; continue; }
                    memcpy(compact + cursor, g_ln.vertices + M.vtx_first[i], (size_t)M.vtx_count[i] * sizeof(PbeLineGpuVertex));
                    M.vtx_first[i] = cursor; M.vtx_cap[i] = M.vtx_count[i];
                    cursor += M.vtx_count[i];
                }
                UINT32 target_v = NextPowerOfTwo(live_verts < 1024u ? 1024u : live_verts);
                if (target_v && target_v < g_ln.vertex_capacity) {
                    uint8_t nvm = 0u;
                    PbeLineGpuVertex *nv = (PbeLineGpuVertex *)PbeMemAllocZero((size_t)target_v * sizeof(PbeLineGpuVertex), &nvm);
                    if (nv) {
                        memcpy(nv, compact, (size_t)live_verts * sizeof(PbeLineGpuVertex));
                        PbeMemFree(g_ln.vertices, g_line_vtx_vm);
                        g_ln.vertices = nv; g_line_vtx_vm = nvm; g_ln.vertex_capacity = target_v;
                    } else {
                        memcpy(g_ln.vertices, compact, (size_t)live_verts * sizeof(PbeLineGpuVertex));
                    }
                } else {
                    memcpy(g_ln.vertices, compact, (size_t)live_verts * sizeof(PbeLineGpuVertex));
                }
                PbeMemFree(compact, cvm);
                g_ln.vertex_used = live_verts;
            }
        }
        /* Compact slots */
        UINT32 dst = 0u;
        for (UINT32 src = 0u; src < g_ln.used; ++src) {
            if (!M.live[src]) continue;
            if (src != dst) {
#define X(type, name) M.name[dst] = M.name[src];
                LINE_SOA(X)
#undef X
                g_data[dst] = g_data[src];
                memset(&g_data[src], 0, sizeof(LineSlotData));
                if (M.order_pos[dst] >= 0 && (UINT32)M.order_pos[dst] < g_ln.render_used)
                    g_ln.render_order[M.order_pos[dst]] = dst;
                if (M.moving_pos[dst] >= 0 && (UINT32)M.moving_pos[dst] < g_ln.moving_count)
                    g_moving_slots[M.moving_pos[dst]] = dst;
                if (g_ln.blend_mode && dst < g_ln.blend_capacity && src < g_ln.blend_capacity) {
                    g_ln.blend_mode[dst] = g_ln.blend_mode[src]; g_ln.blend_mode[src] = 0u;
                }
                if (g_ln.clip_id && dst < g_ln.clip_capacity && src < g_ln.clip_capacity) {
                    g_ln.clip_id[dst] = g_ln.clip_id[src]; g_ln.clip_id[src] = 0u;
                }
                if (g_ln.extrude && dst < g_ln.extrude_capacity && src < g_ln.extrude_capacity) {
                    g_ln.extrude[dst] = g_ln.extrude[src];
                    memset(&g_ln.extrude[src], 0, sizeof(PbeExtrude));
                }
                if (g_line_tags && dst < g_line_tags_cap && src < g_line_tags_cap) {
                    g_line_tags[dst] = g_line_tags[src]; g_line_tags[src] = 0u;
                }
                M.live[src] = 0u; M.col_data[src] = NULL;
                M.order_pos[src] = EMPTY_SLOT; M.moving_pos[src] = EMPTY_SLOT;
                M.vtx_first[src] = M.vtx_count[src] = M.vtx_cap[src] = 0u;
            }
            ++dst;
        }
        g_ln.used = dst;
        g_free_top = EMPTY_SLOT; g_free_count = 0u;
        /* Compact render_order */
        UINT32 rdst = 0u;
        for (UINT32 i = 0u; i < g_ln.render_used; ++i) {
            UINT32 s = g_ln.render_order[i];
            if (s != INVALID_SLOT) { M.order_pos[s] = (int32_t)rdst; g_ln.render_order[rdst++] = s; }
        }
        g_ln.render_used = rdst;
        /* Rebuild direct/hash */
        g_direct = 1;
        g_direct_base = g_ln.used ? (int64_t)M.ids[0] : 0;
        for (UINT32 i = 0u; i < g_ln.used; ++i) {
            if ((int64_t)M.ids[i] != g_direct_base + (int64_t)i) { g_direct = 0; break; }
        }
        if (!g_direct) {
            UINT32 hcap = NextPowerOfTwo(g_ln.count < 32u ? MIN_CAPACITY : g_ln.count * 2u);
            if (hcap) {
                int32_t *nb = (int32_t *)malloc((size_t)hcap * 2u * sizeof(int32_t));
                if (nb) {
                    int32_t *ids = nb, *slots = nb + hcap;
                    memset(slots, 0xFF, (size_t)hcap * sizeof(int32_t));
                    UINT32 mask = hcap - 1u;
                    for (UINT32 i = 0u; i < g_ln.used; ++i) {
                        UINT32 idx = HashMix(M.ids[i]) & mask;
                        while (slots[idx] != EMPTY_SLOT) idx = (idx + 1u) & mask;
                        ids[idx] = M.ids[i]; slots[idx] = (int32_t)i;
                    }
                    free(g_hash_block); g_hash_block = nb; g_hash_ids = ids; g_hash_slots = slots;
                    g_hash_capacity = hcap; g_hash_count = g_ln.count;
                }
            }
        }
        UINT32 target = NextPowerOfTwo(g_ln.count < MIN_CAPACITY ? MIN_CAPACITY : g_ln.count);
        if (target && target < g_capacity) {
            LineMem next; uint8_t nvm = 0u; size_t nb = 0u;
            LineSlotData *nd = (LineSlotData *)calloc(target, sizeof(LineSlotData));
            if (nd && LineMemBuild(target, &next, &nvm, &nb)) {
#define X(type, name) memcpy(next.name, M.name, (size_t)g_ln.count * sizeof(type));
                LINE_SOA(X)
#undef X
                memcpy(nd, g_data, (size_t)g_ln.count * sizeof(LineSlotData));
                PbeMemFree(M.block, g_line_block_vm);
                g_line_block_vm = nvm; g_line_block_bytes = nb;
                free(g_data); g_data = nd; M = next; g_capacity = target;
                PublishPointers();
            } else {
                free(nd);
            }
        }
        if (g_render_capacity > target) {
            UINT32 *rp = (UINT32 *)realloc(g_ln.render_order, (size_t)target * sizeof(UINT32));
            if (rp) { g_ln.render_order = rp; g_render_capacity = target; }
        }
        if (g_ln.blend_mode && !g_ln.blend_nonzero_count) {
            free(g_ln.blend_mode); g_ln.blend_mode = NULL; g_ln.blend_capacity = 0u;
        }
        if (g_ln.clip_id && !g_ln.clip_nonzero_count) {
            free(g_ln.clip_id); g_ln.clip_id = NULL; g_ln.clip_capacity = 0u;
        }
        if (g_ln.extrude && !g_ln.extrude_count) {
            free(g_ln.extrude); g_ln.extrude = NULL; g_ln.extrude_capacity = 0u; g_ln.extrude_dirty = 1;
        }
        g_ln.vertex_full_dirty = 1;
        g_ln.vertex_dirty_lo = 0u;
        g_ln.vertex_dirty_hi = g_ln.vertex_used;
    }
    ++g_ln.generation;
    g_ln.render_pending = 1;
    LeaveCriticalSection(&g_ln.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

uint64_t LineMemoryPeakBytes(void)
{
    uint64_t peak;
    if (!g_ln.open) return g_line_peak_bytes;
    EnterCriticalSection(&g_ln.lock);
    uint64_t cur = LineCurrentBytesLocked();
    if (cur > g_line_peak_bytes) g_line_peak_bytes = cur;
    peak = g_line_peak_bytes;
    LeaveCriticalSection(&g_ln.lock);
    return peak;
}

int LineClearAll(void)
{
    if (!g_ln.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 i = 0u; i < g_ln.used; ++i) {
        if (M.block) { free(M.col_data[i]); M.col_data[i] = NULL; }
        if (M.live && M.live[i]) {
            SlotDataFree(&g_data[i]);
            M.live[i] = 0u;
        }
    }
    g_ln.used = 0u; g_ln.count = 0u;
    g_ln.vertex_used = 0u; g_ln.vertex_dirty_lo = 0u; g_ln.vertex_dirty_hi = 0u;
    g_ln.vertex_full_dirty = 1;
    g_ln.render_used = 0u; g_ln.render_count = 0u;
    g_ln.moving_count = 0u;
    g_ln.z_nonzero_count = 0u; g_z_order_dirty = 0;
    g_ln.extrude_count = 0u;
    g_ln.blend_nonzero_count = 0u;
    g_ln.clip_nonzero_count = 0u;
    PbeAnimExtClearLocked(&g_anim_ext);
    g_free_top = EMPTY_SLOT; g_free_count = 0u;
    g_direct = 1; g_direct_base = 0;
    g_hash_count = 0u;
    if (g_hash_slots && g_hash_capacity)
        memset(g_hash_slots, 0xFF, (size_t)g_hash_capacity * sizeof(int32_t));
    if (g_capacity) {
        memset(M.free_next, 0xFF, (size_t)g_capacity * sizeof(int32_t));
        memset(M.order_pos, 0xFF, (size_t)g_capacity * sizeof(int32_t));
        memset(M.moving_pos, 0xFF, (size_t)g_capacity * sizeof(int32_t));
    }
    if (g_ln.extrude && g_ln.extrude_capacity) {
        memset(g_ln.extrude, 0, (size_t)g_ln.extrude_capacity * sizeof(PbeExtrude));
        g_ln.extrude_dirty = 1;
    }
    if (g_ln.blend_mode && g_ln.blend_capacity) memset(g_ln.blend_mode, 0, (size_t)g_ln.blend_capacity);
    if (g_ln.clip_id && g_ln.clip_capacity) memset(g_ln.clip_id, 0, (size_t)g_ln.clip_capacity * sizeof(uint16_t));
    if (g_line_tags && g_line_tags_cap) memset(g_line_tags, 0, (size_t)g_line_tags_cap * sizeof(uint16_t));
    ++g_ln.generation;
    g_ln.render_pending = 1;
    LeaveCriticalSection(&g_ln.lock);
    WidgetColClearAll();
    ColClearAll();
    (void)Notify(PBE_NOTIFY_MOTION);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineSetActiveTag(uint16_t tag)
{
    if (!g_ln.open) { g_line_active_tag = tag; return PBE_OK; }
    EnterCriticalSection(&g_ln.lock);
    g_line_active_tag = tag;
    if (tag && g_capacity && !g_line_tags) (void)LineEnsureTagsLocked(g_capacity);
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

uint16_t LineGetActiveTag(void)
{
    return g_line_active_tag;
}

int LineFreeTagIds(uint16_t tag, int32_t *out_ids, uint32_t cap, uint32_t *out_count)
{
    uint32_t removed = 0u;
    int32_t stack_ids[128];
    int32_t *ids = stack_ids;
    uint32_t id_cap = 128u;
    if (out_count) *out_count = 0u;
    if (!tag || !IsAttached()) return 0;
    EnterCriticalSection(&g_ln.lock);
    if (g_line_tags) {
        UINT32 n = g_ln.used < g_line_tags_cap ? g_ln.used : g_line_tags_cap;
        for (UINT32 i = 0u; i < n; ++i) {
            if (M.live[i] && g_line_tags[i] == tag) {
                if (removed == id_cap) {
                    uint32_t nc = id_cap * 2u;
                    int32_t *tmp = (int32_t *)(ids == stack_ids ? malloc((size_t)nc * sizeof(int32_t))
                                                                : realloc(ids, (size_t)nc * sizeof(int32_t)));
                    if (!tmp) break;
                    if (ids == stack_ids) memcpy(tmp, stack_ids, (size_t)removed * sizeof(int32_t));
                    ids = tmp; id_cap = nc;
                }
                ids[removed++] = M.ids[i];
            }
        }
        for (uint32_t i = 0u; i < removed; ++i) {
            if (out_ids && i < cap) out_ids[i] = ids[i];
            int32_t slot = HashFindSlot(ids[i]);
            if (slot != EMPTY_SLOT) SlotReleaseLocked((UINT32)slot);
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    for (uint32_t i = 0u; i < removed; ++i) WidgetColForgetLine(ids[i]);
    if (ids != stack_ids) free(ids);
    if (out_count) *out_count = removed;
    if (removed) {
        (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return (int)removed;
}

int LineFreeTag(uint16_t tag)
{
    return LineFreeTagIds(tag, NULL, 0u, NULL);
}

int LineGetState(int32_t id, float *out12)
{
    const float k_rad_to_deg = 57.2957795130823208768f;
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!out12) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    uint32_t mf = M.material[slot];
    uint32_t blend = (g_ln.blend_mode && (UINT32)slot < g_ln.blend_capacity) ? g_ln.blend_mode[slot] : 0u;
    int vis = M.order_pos[slot] >= 0 ? 1 : 0;
    uint32_t flags = (vis ? 1u : 0u) |
                     ((mf & PBE_LINE_FLAG_UNLIT) ? 2u : 0u) |
                     ((mf & PBE_LINE_FLAG_HUD) ? 4u : 0u) |
                     ((blend & 3u) << 4) |
                     (mf & PBE_FLAG_HIDDEN);
    out12[0] = M.x[slot]; out12[1] = M.y[slot]; out12[2] = M.w[slot]; out12[3] = M.h[slot];
    out12[4] = M.rotation[slot] * k_rad_to_deg;
    out12[5] = (float)M.z_index[slot];
    out12[6] = M.r[slot]; out12[7] = M.g[slot]; out12[8] = M.b[slot]; out12[9] = M.a[slot];
    out12[10] = (float)flags;
    out12[11] = (mf & PBE_LINE_FLAG_HUD) ? 1.0f : 0.0f;
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

int LineVisible(int32_t id, int visible)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (visible) {
        M.material[slot] &= (uint8_t)~PBE_FLAG_HIDDEN;
        changed = LineShowSlotLocked((UINT32)slot);
    } else {
        M.material[slot] |= (uint8_t)PBE_FLAG_HIDDEN;
        changed = LineHideSlotLocked((UINT32)slot);
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineIsVisible(int32_t id)
{
    int32_t slot;
    int vis;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    vis = (M.order_pos[slot] >= 0 && !(M.material[slot] & PBE_FLAG_HIDDEN)) ? 1 : 0;
    LeaveCriticalSection(&g_ln.lock);
    return vis;
}

int LineVisibleBatch(const int32_t *ids, uint32_t count, int visible)
{
    int changed = 0, applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (uint32_t i = 0u; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        if (visible) {
            M.material[slot] &= (uint8_t)~PBE_FLAG_HIDDEN;
            changed |= LineShowSlotLocked((UINT32)slot);
        } else {
            M.material[slot] |= (uint8_t)PBE_FLAG_HIDDEN;
            changed |= LineHideSlotLocked((UINT32)slot);
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineBlend(int32_t id, uint32_t blend_mode)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (blend_mode >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (blend_mode || g_ln.blend_mode) {
        if (!LineEnsureBlendLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint8_t old = g_ln.blend_mode[slot];
        if (old != (uint8_t)blend_mode) {
            if (!old && blend_mode) ++g_ln.blend_nonzero_count;
            else if (old && !blend_mode && g_ln.blend_nonzero_count) --g_ln.blend_nonzero_count;
            g_ln.blend_mode[slot] = (uint8_t)blend_mode;
            g_ln.render_pending = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineBlendBatch(const int32_t *ids, uint32_t count, const uint32_t *modes, uint32_t nmodes)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !modes || !nmodes || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nmodes; ++i)
        if (modes[i] >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        uint32_t m = modes[k]; if (++k == nmodes) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (m || g_ln.blend_mode) {
            if (!LineEnsureBlendLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint8_t old = g_ln.blend_mode[slot];
            if (old != (uint8_t)m) {
                if (!old && m) ++g_ln.blend_nonzero_count;
                else if (old && !m && g_ln.blend_nonzero_count) --g_ln.blend_nonzero_count;
                g_ln.blend_mode[slot] = (uint8_t)m;
                g_ln.render_pending = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int LineClip(int32_t id, uint32_t clip_id)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    if (clip_id || g_ln.clip_id) {
        if (!LineEnsureClipLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint16_t old = g_ln.clip_id[slot];
        if (old != (uint16_t)clip_id) {
            if (!old && clip_id) ++g_ln.clip_nonzero_count;
            else if (old && !clip_id && g_ln.clip_nonzero_count) --g_ln.clip_nonzero_count;
            g_ln.clip_id[slot] = (uint16_t)clip_id;
            g_ln.render_pending = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int LineClipBatch(const int32_t *ids, uint32_t count, const uint32_t *clips, uint32_t nclips)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !clips || !nclips || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nclips; ++i)
        if (clips[i] >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_ln.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        uint32_t c = clips[k]; if (++k == nclips) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (c || g_ln.clip_id) {
            if (!LineEnsureClipLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&g_ln.lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint16_t old = g_ln.clip_id[slot];
            if (old != (uint16_t)c) {
                if (!old && c) ++g_ln.clip_nonzero_count;
                else if (old && !c && g_ln.clip_nonzero_count) --g_ln.clip_nonzero_count;
                g_ln.clip_id[slot] = (uint16_t)c;
                g_ln.render_pending = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int PbeLineSnapshotAll(int32_t *ids, float *xywh, float *rot,
                       uint8_t *state, UINT32 cap, UINT32 *out_total)
{
    UINT32 total = 0u, copied = 0u;
    if (out_total) *out_total = 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    for (UINT32 s = 0u; s < g_ln.used; ++s) {
        if (!M.live[s]) continue;
        if (copied < cap) {
            if (ids) ids[copied] = M.ids[s];
            if (xywh) {
                xywh[copied * 4u] = M.x[s]; xywh[copied * 4u + 1u] = M.y[s];
                xywh[copied * 4u + 2u] = M.w[s]; xywh[copied * 4u + 3u] = M.h[s];
            }
            if (rot) rot[copied] = M.rotation[s];
            if (state) state[copied] = (uint8_t)(1u | ((M.order_pos[s] >= 0 && !(M.material[s] & PBE_FLAG_HIDDEN)) ? 2u : 0u));
            ++copied;
        }
        ++total;
    }
    LeaveCriticalSection(&g_ln.lock);
    if (out_total) *out_total = total;
    return (int)copied;
}

int LineMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, vm_bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!g_ln.open) return PBE_OK;
    EnterCriticalSection(&g_ln.lock);
    bytes = LineCurrentBytesLocked();
    if (g_line_block_vm) { vm_bytes += (uint64_t)g_line_block_bytes; flags |= 1u; }
    if (g_ln.vertices && g_line_vtx_vm) {
        vm_bytes += (uint64_t)g_ln.vertex_capacity * sizeof(PbeLineGpuVertex);
        flags |= 1u;
    }
    if (bytes > g_line_peak_bytes) g_line_peak_bytes = bytes;
    flags |= 2u;
    out8[0] = bytes;
    out8[1] = vm_bytes;
    out8[2] = (uint64_t)g_capacity;
    out8[3] = (uint64_t)g_ln.count;
    out8[4] = (uint64_t)g_ln.vertex_capacity;
    out8[5] = (uint64_t)g_ln.vertex_used;
    out8[6] = (uint64_t)g_limit_vertices;
    out8[7] = flags;
    LeaveCriticalSection(&g_ln.lock);
    return PBE_OK;
}

int LineSetEase(int32_t id, uint32_t ease_mode)
{
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    if (HashFindSlot(id) == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetEaseLocked(&g_anim_ext, id, ease_mode);
    LeaveCriticalSection(&g_ln.lock);
    return rc;
}

uint32_t LineGetEase(int32_t id)
{
    uint32_t mode = 0u;
    if (!IsAttached()) return 0u;
    EnterCriticalSection(&g_ln.lock);
    mode = PbeAnimExtGetEaseLocked(&g_anim_ext, id);
    LeaveCriticalSection(&g_ln.lock);
    return mode;
}

int LineSetAnimCallback(int32_t id, PbeAnimDoneFn cb)
{
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_ln.lock);
    if (HashFindSlot(id) == EMPTY_SLOT) { LeaveCriticalSection(&g_ln.lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetCallbackLocked(&g_anim_ext, id, cb);
    LeaveCriticalSection(&g_ln.lock);
    return rc;
}
