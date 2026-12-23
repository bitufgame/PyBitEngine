/*
 * pbe_sprite.c - scena delle sprite: immagini PNG e JPG con trasparenze
 * (canale alpha premoltiplicato), ridimensionamento, tint/alpha, animazioni
 * native (QPC) e corsie batch / MAX omogenee con Rect e Text.
 *
 * Architettura identica a pbe_rect.c e pbe_text.c:
 *  - memoria SoA in un unico blocco, mappa diretta ID->slot con hash pigro
 *    come ripiego, lista libera, bitset dirty, lista densa degli slot animati;
 *  - decodifica PNG/JPG nativa in C tramite Windows Imaging Component (WIC)
 *    con cache per percorso canonico, alpha premoltiplicato e catena mipmap;
 *  - zero dipendenze circolari (non importa Rect ne' Text ne' DX12).
 *
 * Build: eseguire Cfiles/build_all.sh da MSYS2 UCRT64.
 */
#define PBE_SPRITE_BUILD
#define WIN32_LEAN_AND_MEAN
#define COBJMACROS
#define INITGUID
#include <windows.h>
#include <objbase.h>
#include <wincodec.h>
#include <float.h>
#include <math.h>
#include <wchar.h>
#include "pbe_scene.h"
#include "pbe_mem.inc"
#include "pbe_clip.inc"
#include "pbe_anim_ext.inc"

static PbeAnimExtTable g_anim_ext;
static HANDLE g_preload_threads[2];

/* Lazy raw float UV storage for sprites with PBE_SPRITE_WRAP */
typedef struct SpriteWrapUv {
    int32_t id;
    float u0, v0, u1, v1;
} SpriteWrapUv;
static SpriteWrapUv *g_wrap_uvs;
static uint32_t g_wrap_uv_count;
static uint32_t g_wrap_uv_cap;

static inline uint32_t PackUVPairWrap(float u, float v)
{
    float nu = (u + 32.0f) * (1.0f / 64.0f);
    float nv = (v + 32.0f) * (1.0f / 64.0f);
    if (nu < 0.0f) nu = 0.0f; else if (nu > 1.0f) nu = 1.0f;
    if (nv < 0.0f) nv = 0.0f; else if (nv > 1.0f) nv = 1.0f;
    uint32_t uq = (uint32_t)(nu * 65535.0f + 0.5f);
    uint32_t vq = (uint32_t)(nv * 65535.0f + 0.5f);
    return (uq & 0xFFFFu) | ((vq & 0xFFFFu) << 16);
}

static SpriteWrapUv *WrapUvFindLocked(int32_t id)
{
    for (uint32_t i = 0u; i < g_wrap_uv_count; ++i)
        if (g_wrap_uvs[i].id == id) return &g_wrap_uvs[i];
    return NULL;
}

static SpriteWrapUv *WrapUvEnsureLocked(int32_t id)
{
    SpriteWrapUv *e = WrapUvFindLocked(id);
    if (e) return e;
    if (g_wrap_uv_count == g_wrap_uv_cap) {
        uint32_t nc = g_wrap_uv_cap ? g_wrap_uv_cap * 2u : 16u;
        SpriteWrapUv *nx = (SpriteWrapUv *)realloc(g_wrap_uvs, (size_t)nc * sizeof(SpriteWrapUv));
        if (!nx) return NULL;
        g_wrap_uvs = nx; g_wrap_uv_cap = nc;
    }
    e = &g_wrap_uvs[g_wrap_uv_count++];
    e->id = id;
    e->u0 = 0.0f; e->v0 = 0.0f; e->u1 = 1.0f; e->v1 = 1.0f;
    return e;
}

static void WrapUvClearAllLocked(void)
{
    free(g_wrap_uvs);
    g_wrap_uvs = NULL; g_wrap_uv_count = 0u; g_wrap_uv_cap = 0u;
}

/* Collisioni native (pbe_collide.inc, incluso a fine file). */
static void ColOpen(void);
static void ColClose(void);
static void ColCheck(void);
static void ColClearAll(void);
static void SpriteBatchFreeScratch(void);
static volatile LONG g_col_active;   /* definita in pbe_collide.inc */

#define SPRITE_MAX_TEX_DIM 16384u
#define PBE_SPRITE_LIMIT_SLOTS      0u
#define PBE_SPRITE_LIMIT_TEXTURES   1u
#define PBE_SPRITE_LIMIT_TEX_DIM    2u
#define PBE_SPRITE_LIMIT_ALPHA_GRID 3u
static uint32_t g_limit_slots;
static uint32_t g_limit_textures;
static uint32_t g_limit_tex_dim = SPRITE_MAX_TEX_DIM;
static uint32_t g_limit_alpha_grid = 1024u;
static uint8_t g_sprite_block_vm;
static size_t g_sprite_block_bytes;
static uint64_t g_sprite_peak_bytes;
static uint16_t g_sprite_active_tag;
static uint16_t *g_sprite_tags;
static UINT32 g_sprite_tags_cap;
#define SPRITE_UV_FULL     0xFFFFFFFFu
#define SPRITE_FLAGS_MASK  (PBE_SPRITE_FLIP_X | PBE_SPRITE_FLIP_Y | PBE_SPRITE_NEAREST | PBE_SPRITE_WRAP)

/* ------------------------------------------------------------------------- */
/* Memoria della scena (SoA, un solo blocco)                                  */
/* ------------------------------------------------------------------------- */
#define SPRITE_SOA(X) \
    X(int32_t,   ids) \
    X(float,     x)  X(float, y)  X(float, w)  X(float, h) X(float, rotation) \
    X(int32_t,   z_index) \
    X(float,     r)  X(float, g)  X(float, b)  X(float, a) \
    X(uint32_t,  rgba8) \
    X(uint32_t,  tex_id) X(uint32_t, normal_tex_id) X(uint32_t, flags) X(uint32_t, uv0) X(uint32_t, uv1) \
    X(float,     vx) X(float, vy) X(float, sw) X(float, sh) \
    X(float,     alpha_target) X(float, alpha_speed) \
    X(float,     path_x) X(float, path_y) X(float, path_speed) \
    X(int32_t,   path_target_id) X(uint32_t, path_mask) X(uint8_t, path_mode) \
    X(float *,   col_data) X(float, col_interval) X(float, col_timer) \
    X(uint32_t,  col_count) X(uint32_t, col_index) \
    X(uint8_t,   anim) X(uint8_t, live) \
    X(int32_t,   free_next) X(int32_t, order_pos) X(int32_t, moving_pos)

typedef struct SpriteMem {
    void *block;
#define X(type, name) type *name;
    SPRITE_SOA(X)
#undef X
} SpriteMem;

typedef struct SpriteTexMeta {
    wchar_t *canon_path;
    uint64_t path_hash;
    uint32_t ref_count;
    uint8_t implicit;    /* caricata da Sprite(path)/SpriteImage: liberata a ref 0 */
    uint8_t is_normal_map;
    uint16_t tag;
} SpriteTexMeta;

typedef struct SpriteAlphaOutline {
    UINT32 tex_id, uv0, uv1, flags, threshold;
    UINT32 vertex_count, contour_count;
    float *xy;
    UINT32 *contour_counts;
    int valid;
} SpriteAlphaOutline;

typedef struct SpriteAlphaEdge {
    UINT32 x, y, next;
    uint8_t direction, used;
} SpriteAlphaEdge;

enum { SPRITE_ALPHA_GRID_MAX = 1024, SPRITE_ALPHA_BUFFER_SMALL = 1 };

static PbeSpriteScene g_sp;
static SpriteMem M;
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

static SpriteTexMeta *g_tex_meta;
static SpriteAlphaOutline *g_alpha_outlines;
static UINT32 g_alpha_outline_capacity;
static uint32_t g_random_state;
static int g_z_order_dirty;
typedef void (*PbeSpriteRemoveHook)(const int32_t *ids, UINT32 count);
static PVOID volatile g_remove_hook;

void PbeSpriteSetRemoveHook(PbeSpriteRemoveHook hook)
{
    InterlockedExchangePointer(&g_remove_hook, (PVOID)hook);
}

static void SpriteNotifyRemoved(const int32_t *ids, UINT32 count)
{
    PbeSpriteRemoveHook hook = (PbeSpriteRemoveHook)
        InterlockedCompareExchangePointer(&g_remove_hook, NULL, NULL);
    if (hook && ids && count) hook(ids, count);
}

static inline int IsAttached(void)
{
    return InterlockedCompareExchange(&g_sp.attached, 0, 0) != 0;
}

static inline int Notify(unsigned what)
{
    PbeNotifyFn fn = g_sp.notify;
    return fn ? fn(g_sp.notify_ctx, what) : 1;
}

static inline int FiniteF(float v) { return isfinite(v); }

static inline uint32_t SpriteColorByte(float v)
{
    if (!(v > 0.0f)) return 0u;
    if (v >= 1.0f) return 255u;
    return (uint32_t)(v * 255.0f + 0.5f);
}

static inline uint32_t SpritePackRGBA8(float r, float g, float b, float a)
{
    return SpriteColorByte(r) |
           (SpriteColorByte(g) << 8) |
           (SpriteColorByte(b) << 16) |
           (SpriteColorByte(a) << 24);
}

static inline uint32_t PackUVPair(float u, float v)
{
    uint32_t qu = (uint32_t)(u <= 0.0f ? 0.0f : (u >= 1.0f ? 65535.0f : u * 65535.0f + 0.5f));
    uint32_t qv = (uint32_t)(v <= 0.0f ? 0.0f : (v >= 1.0f ? 65535.0f : v * 65535.0f + 0.5f));
    return qu | (qv << 16);
}

static void AlphaOutlineFree(SpriteAlphaOutline *outline)
{
    if (!outline) return;
    free(outline->xy);
    free(outline->contour_counts);
    memset(outline, 0, sizeof(*outline));
}

static int AlphaOutlineEnsureSlot(UINT32 slot)
{
    UINT32 cap;
    SpriteAlphaOutline *next;
    if (slot < g_alpha_outline_capacity) return 1;
    cap = g_alpha_outline_capacity ? g_alpha_outline_capacity : 64u;
    while (cap <= slot) {
        if (cap > UINT32_MAX / 2u) { cap = slot + 1u; break; }
        cap *= 2u;
    }
    next = (SpriteAlphaOutline *)realloc(g_alpha_outlines, (size_t)cap * sizeof(*next));
    if (!next) return 0;
    memset(next + g_alpha_outline_capacity, 0,
           (size_t)(cap - g_alpha_outline_capacity) * sizeof(*next));
    g_alpha_outlines = next;
    g_alpha_outline_capacity = cap;
    return 1;
}

static int AlphaEdgeAdd(SpriteAlphaEdge *edges, UINT32 capacity, UINT32 *count,
                        int32_t *head, UINT32 stride, UINT32 x, UINT32 y, uint8_t direction)
{
    const UINT32 index = *count;
    const size_t key = (size_t)y * stride + x;
    if (index >= capacity || key > SIZE_MAX / sizeof(*head)) return 0;
    edges[index].x = x; edges[index].y = y; edges[index].direction = direction;
    edges[index].used = 0u; edges[index].next = (UINT32)head[key];
    head[key] = (int32_t)index;
    *count = index + 1u;
    return 1;
}

/* Estrae tutti i contorni alpha della porzione UV visibile. I pixel diventano
   celle di una griglia fino a 1024 px per lato; i vertici collineari vengono
   rimossi, senza un limite artificiale al numero finale di vertici. */
static int AlphaOutlineBuild(const PbeSpriteTexCpu *tex, UINT32 uv0, UINT32 uv1,
                             UINT32 flags, UINT32 threshold, SpriteAlphaOutline *out)
{
    const UINT32 u0q = uv0 & 0xFFFFu, v0q = uv0 >> 16;
    const UINT32 u1q = uv1 & 0xFFFFu, v1q = uv1 >> 16;
    const float u0 = (float)u0q * (1.0f / 65535.0f);
    const float v0 = (float)v0q * (1.0f / 65535.0f);
    const float u1 = (float)u1q * (1.0f / 65535.0f);
    const float v1 = (float)v1q * (1.0f / 65535.0f);
    const float du = fabsf(u1 - u0), dv = fabsf(v1 - v0);
    UINT32 gw, gh;
    uint8_t *mask = NULL;
    SpriteAlphaEdge *edges = NULL;
    int32_t *head = NULL;
    UINT32 *loop = NULL, *counts = NULL;
    float *xy = NULL;
    UINT32 edge_capacity = 0u, edge_count = 0u, vertex_count = 0u, contour_count = 0u;
    size_t cells, head_count, edge_bytes;
    int ok = 0;

    memset(out, 0, sizeof(*out));
    if (!tex || !tex->live || !tex->width || !tex->height || !threshold || threshold > 255u)
        return 0;
    gw = (UINT32)ceilf(du * (float)tex->width);
    gh = (UINT32)ceilf(dv * (float)tex->height);
    if (!gw) gw = 1u;
    if (!gh) gh = 1u;
    if (gw > g_limit_alpha_grid || gh > g_limit_alpha_grid) {
        const float max_g = (float)g_limit_alpha_grid;
        const float scale = fmaxf((float)gw / max_g, (float)gh / max_g);
        gw = (UINT32)fmaxf(1.0f, floorf((float)gw / scale));
        gh = (UINT32)fmaxf(1.0f, floorf((float)gh / scale));
    }
    cells = (size_t)gw * gh;
    head_count = (size_t)(gw + 1u) * (gh + 1u);
    mask = (uint8_t *)calloc(cells, 1u);
    if (!mask) goto done;

    if (!tex->has_alpha || !tex->alpha) {
        mask[0] = 1u;
        gw = gh = 1u;
    } else {
        for (UINT32 y = 0; y < gh; ++y) for (UINT32 x = 0; x < gw; ++x) {
            float lx = ((float)x + 0.5f) / (float)gw;
            float ly = ((float)y + 0.5f) / (float)gh;
            if (flags & PBE_SPRITE_FLIP_X) lx = 1.0f - lx;
            if (flags & PBE_SPRITE_FLIP_Y) ly = 1.0f - ly;
            const float tu = u0 + (u1 - u0) * lx;
            const float tv = v0 + (v1 - v0) * ly;
            UINT32 sx = (UINT32)fminf((float)tex->width - 1.0f,
                                      floorf(tu * (float)tex->width));
            UINT32 sy = (UINT32)fminf((float)tex->height - 1.0f,
                                      floorf(tv * (float)tex->height));
            mask[(size_t)y * gw + x] = tex->alpha[(size_t)sy * tex->width + sx] >= threshold;
        }
    }

    /* Conta il bordo prima di allocare: una sagoma piena richiede solo il suo perimetro. */
    for (UINT32 y = 0; y < gh; ++y) for (UINT32 x = 0; x < gw; ++x) {
        if (!mask[(size_t)y * gw + x]) continue;
        if (!y || !mask[(size_t)(y - 1u) * gw + x]) ++edge_count;
        if (x + 1u == gw || !mask[(size_t)y * gw + x + 1u]) ++edge_count;
        if (y + 1u == gh || !mask[(size_t)(y + 1u) * gw + x]) ++edge_count;
        if (!x || !mask[(size_t)y * gw + x - 1u]) ++edge_count;
    }
    edge_capacity = edge_count;
    if (!edge_count) { ok = 1; goto publish; }
    edge_bytes = (size_t)edge_count * sizeof(*edges);
    edges = (SpriteAlphaEdge *)malloc(edge_bytes);
    head = (int32_t *)malloc(head_count * sizeof(*head));
    loop = (UINT32 *)malloc((size_t)edge_count * sizeof(*loop));
    counts = (UINT32 *)malloc((size_t)edge_count * sizeof(*counts));
    xy = (float *)malloc((size_t)edge_count * 2u * sizeof(*xy));
    if (!edges || !head || !loop || !counts || !xy) goto done;
    memset(head, 0xFF, head_count * sizeof(*head));

    edge_count = 0u;
    for (UINT32 y = 0; y < gh; ++y) for (UINT32 x = 0; x < gw; ++x) {
        if (!mask[(size_t)y * gw + x]) continue;
        if (!y || !mask[(size_t)(y - 1u) * gw + x])
            if (!AlphaEdgeAdd(edges, edge_capacity, &edge_count, head, gw + 1u, x, y, 0u)) goto done;
        if (x + 1u == gw || !mask[(size_t)y * gw + x + 1u])
            if (!AlphaEdgeAdd(edges, edge_capacity, &edge_count, head, gw + 1u, x + 1u, y, 1u)) goto done;
        if (y + 1u == gh || !mask[(size_t)(y + 1u) * gw + x])
            if (!AlphaEdgeAdd(edges, edge_capacity, &edge_count, head, gw + 1u, x + 1u, y + 1u, 2u)) goto done;
        if (!x || !mask[(size_t)y * gw + x - 1u])
            if (!AlphaEdgeAdd(edges, edge_capacity, &edge_count, head, gw + 1u, x, y + 1u, 3u)) goto done;
    }

    for (UINT32 first = 0u; first < edge_count; ++first) {
        UINT32 current = first, nloop = 0u;
        int closed = 0;
        if (edges[first].used) continue;
        while (nloop < edge_count) {
            SpriteAlphaEdge *e = &edges[current];
            UINT32 ex = e->x, ey = e->y, key, candidate = UINT32_MAX;
            uint8_t preferred[4] = {
                (uint8_t)((e->direction + 1u) & 3u), e->direction,
                (uint8_t)((e->direction + 3u) & 3u),
                (uint8_t)((e->direction + 2u) & 3u)
            };
            e->used = 1u; loop[nloop++] = current;
            if (e->direction == 0u) ++ex;
            else if (e->direction == 1u) ++ey;
            else if (e->direction == 2u) --ex;
            else --ey;
            key = ey * (gw + 1u) + ex;
            for (UINT32 p = 0u; p < 4u && candidate == UINT32_MAX; ++p) {
                for (int32_t k = head[key]; k >= 0; k = (int32_t)edges[(UINT32)k].next) {
                    if (edges[(UINT32)k].direction == preferred[p] &&
                        (!edges[(UINT32)k].used || (UINT32)k == first)) {
                        candidate = (UINT32)k; break;
                    }
                }
            }
            if (candidate == first) { closed = 1; break; }
            if (candidate == UINT32_MAX) break;
            current = candidate;
        }
        if (closed && nloop >= 4u) {
            UINT32 saved = vertex_count;
            uint8_t prev = edges[loop[nloop - 1u]].direction;
            for (UINT32 k = 0u; k < nloop; ++k) {
                const SpriteAlphaEdge *e = &edges[loop[k]];
                if (e->direction != prev) {
                    xy[2u * vertex_count] = (float)e->x / (float)gw;
                    xy[2u * vertex_count + 1u] = (float)e->y / (float)gh;
                    ++vertex_count;
                    prev = e->direction;
                }
            }
            if (vertex_count - saved >= 3u)
                counts[contour_count++] = vertex_count - saved;
            else vertex_count = saved;
        }
    }
    ok = 1;
publish:
    if (ok) {
        out->xy = xy; xy = NULL;
        out->contour_counts = counts; counts = NULL;
        out->vertex_count = vertex_count;
        out->contour_count = contour_count;
    }
done:
    free(mask); free(edges); free(head); free(loop); free(counts); free(xy);
    return ok;
}

static int AlphaOutlineGetLocked(UINT32 slot, UINT32 threshold)
{
    SpriteAlphaOutline *outline;
    const UINT32 tex_id = M.tex_id[slot];
    if (!AlphaOutlineEnsureSlot(slot) || tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live)
        return PBE_ERR_OUT_OF_MEMORY;
    outline = &g_alpha_outlines[slot];
    if (outline->valid && outline->tex_id == tex_id && outline->uv0 == M.uv0[slot] &&
        outline->uv1 == M.uv1[slot] && outline->flags == M.flags[slot] &&
        outline->threshold == threshold) return PBE_OK;
    SpriteAlphaOutline next;
    if (!AlphaOutlineBuild(&g_sp.textures[tex_id], M.uv0[slot], M.uv1[slot],
                           M.flags[slot], threshold, &next))
        return PBE_ERR_OUT_OF_MEMORY;
    next.tex_id = tex_id; next.uv0 = M.uv0[slot]; next.uv1 = M.uv1[slot];
    next.flags = M.flags[slot]; next.threshold = threshold; next.valid = 1;
    AlphaOutlineFree(outline);
    *outline = next;
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Materializzazione della corsia MAX borrow                                  */
/* ------------------------------------------------------------------------- */
static void SpriteBorrowMaterializeLocked(void)
{
    if (!g_sp.borrow_active) return;
    if (g_sp.borrow_x && g_sp.borrow_y && g_sp.used) {
        const size_t bytes = (size_t)g_sp.used * sizeof(float);
        memcpy(M.x, g_sp.borrow_x, bytes);
        memcpy(M.y, g_sp.borrow_y, bytes);
    }
    if (g_sp.borrow_rgba8 && g_sp.used) {
        const uint32_t *src = g_sp.borrow_rgba8;
        for (UINT32 i = 0; i < g_sp.used; ++i) {
            const uint32_t c = src[i];
            M.r[i] = (float)(c & 255u) * (1.0f / 255.0f);
            M.g[i] = (float)((c >> 8) & 255u) * (1.0f / 255.0f);
            M.b[i] = (float)((c >> 16) & 255u) * (1.0f / 255.0f);
            M.a[i] = (float)(c >> 24) * (1.0f / 255.0f);
            M.rgba8[i] = c;
        }
        g_sp.rgba8_valid = 1;
    }
    g_sp.borrow_x = NULL;
    g_sp.borrow_y = NULL;
    g_sp.borrow_rgba8 = NULL;
    g_sp.borrow_active = 0;
    g_sp.instance_full_dirty = 1;
    g_sp.render_pending = 1;
}

static inline void SpriteLock(void)
{
    EnterCriticalSection(&g_sp.lock);
    SpriteBorrowMaterializeLocked();
}

/* ------------------------------------------------------------------------- */
/* Memoria SoA, dirty bitset e render order                                   */
/* ------------------------------------------------------------------------- */
static int SpriteMemBuild(UINT32 capacity, SpriteMem *m,
                          uint8_t *out_vm, size_t *out_bytes)
{
    size_t total = 0, bytes, offsets[64];
    unsigned n = 0;
    memset(m, 0, sizeof(*m));
#define X(type, name) \
    do { size_t arr_align = _Alignof(type) < 64u ? 64u : _Alignof(type); \
         size_t aligned = AlignSize(total, arr_align); \
         if (total && !aligned) return 0; \
         total = aligned; offsets[n++] = total; \
         if (!CheckedMulSize((size_t)capacity, sizeof(type), &bytes) || \
             !CheckedAddSize(total, bytes, &total)) return 0; } while (0);
    SPRITE_SOA(X)
#undef X
    m->block = PbeMemAllocZero(total, out_vm);
    if (!m->block) return 0;
    if (out_bytes) *out_bytes = total;
    n = 0;
#define X(type, name) m->name = (type *)((uint8_t *)m->block + offsets[n++]);
    SPRITE_SOA(X)
#undef X
    memset(m->free_next, 0xFF, (size_t)capacity * sizeof(int32_t));
    memset(m->order_pos, 0xFF, (size_t)capacity * sizeof(int32_t));
    memset(m->moving_pos, 0xFF, (size_t)capacity * sizeof(int32_t));
    return 1;
}

static void PublishPointers(void)
{
    g_sp.x = M.x; g_sp.y = M.y; g_sp.w = M.w; g_sp.h = M.h;
    g_sp.rotation = M.rotation;
    g_sp.z_index = M.z_index;
    g_sp.r = M.r; g_sp.g = M.g; g_sp.b = M.b; g_sp.a = M.a;
    g_sp.rgba8 = M.rgba8;
    g_sp.tex_id = M.tex_id;
    g_sp.normal_tex_id = M.normal_tex_id;
    g_sp.flags = M.flags;
    g_sp.uv0 = M.uv0;
    g_sp.uv1 = M.uv1;
    g_sp.order_pos = M.order_pos;
}

static uint64_t SpriteCurrentBytesLocked(void);

static int SpriteEnsureTagsLocked(UINT32 need)
{
    if (!g_sprite_active_tag && !g_sprite_tags) return 1;
    if (need <= g_sprite_tags_cap) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_sprite_tags, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_sprite_tags_cap, 0, (size_t)(cap - g_sprite_tags_cap) * sizeof(uint16_t));
    g_sprite_tags = nx;
    g_sprite_tags_cap = cap;
    return 1;
}

static int SpriteEnsureBlendLocked(UINT32 need)
{
    if (need <= g_sp.blend_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint8_t *nx = (uint8_t *)realloc(g_sp.blend_mode, (size_t)cap * sizeof(uint8_t));
    if (!nx) return 0;
    memset(nx + g_sp.blend_capacity, 0, (size_t)(cap - g_sp.blend_capacity) * sizeof(uint8_t));
    g_sp.blend_mode = nx;
    g_sp.blend_capacity = cap;
    return 1;
}

static int SpriteEnsureClipLocked(UINT32 need)
{
    if (need <= g_sp.clip_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_sp.clip_id, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_sp.clip_capacity, 0, (size_t)(cap - g_sp.clip_capacity) * sizeof(uint16_t));
    g_sp.clip_id = nx;
    g_sp.clip_capacity = cap;
    return 1;
}

static int SlotsEnsureCapacity(UINT32 required)
{
    SpriteMem next;
    UINT32 new_capacity, words, sum_words;
    uint8_t new_vm = 0u;
    size_t new_bytes = 0u;
    uint64_t *bits, *summary;
    if (g_limit_slots && required > g_limit_slots) return 0;
    if (required <= g_capacity) return 1;
    new_capacity = NextPowerOfTwo(required);
    if (!new_capacity) return 0;
    if (g_limit_slots && new_capacity > g_limit_slots) new_capacity = g_limit_slots;
    if (!SpriteMemBuild(new_capacity, &next, &new_vm, &new_bytes)) return 0;
    words = (new_capacity + 63u) / 64u;
    sum_words = (words + 63u) / 64u;
    bits = (uint64_t *)calloc(words, sizeof(uint64_t));
    summary = (uint64_t *)calloc(sum_words, sizeof(uint64_t));
    if (!bits || !summary) {
        PbeMemFree(next.block, new_vm); free(bits); free(summary);
        return 0;
    }
    if (g_sp.used) {
#define X(type, name) memcpy(next.name, M.name, (size_t)g_sp.used * sizeof(type));
        SPRITE_SOA(X)
#undef X
    }
    if (g_sp.dirty_words)
        memcpy(bits, g_sp.dirty_bits, (size_t)g_sp.dirty_words * sizeof(uint64_t));
    if (g_sp.dirty_summary_words)
        memcpy(summary, g_sp.dirty_summary, (size_t)g_sp.dirty_summary_words * sizeof(uint64_t));
    if (g_sp.extrude) {
        PbeExtrude *ne = (PbeExtrude *)calloc(new_capacity, sizeof(PbeExtrude));
        if (!ne) { PbeMemFree(next.block, new_vm); free(bits); free(summary); return 0; }
        if (g_sp.used && g_sp.extrude_capacity) {
            UINT32 cp = g_sp.used < g_sp.extrude_capacity ? g_sp.used : g_sp.extrude_capacity;
            memcpy(ne, g_sp.extrude, (size_t)cp * sizeof(PbeExtrude));
        }
        free(g_sp.extrude);
        g_sp.extrude = ne;
        g_sp.extrude_capacity = new_capacity;
        g_sp.extrude_dirty = 1;
    }
    PbeMemFree(M.block, g_sprite_block_vm);
    g_sprite_block_vm = new_vm;
    g_sprite_block_bytes = new_bytes;
    free(g_sp.dirty_bits);
    free(g_sp.dirty_summary);
    M = next;
    g_sp.dirty_bits = bits;
    g_sp.dirty_summary = summary;
    g_sp.dirty_words = words;
    g_sp.dirty_summary_words = sum_words;
    g_capacity = new_capacity;
    PublishPointers();
    if (g_sp.blend_mode && new_capacity > g_sp.blend_capacity) (void)SpriteEnsureBlendLocked(new_capacity);
    if (g_sp.clip_id && new_capacity > g_sp.clip_capacity) (void)SpriteEnsureClipLocked(new_capacity);
    if (g_sprite_tags && new_capacity > g_sprite_tags_cap) (void)SpriteEnsureTagsLocked(new_capacity);
    {
        uint64_t b = SpriteCurrentBytesLocked();
        if (b > g_sprite_peak_bytes) g_sprite_peak_bytes = b;
    }
    g_sp.instance_full_dirty = 1;
    return 1;
}

static int RenderEnsureCapacity(UINT32 required)
{
    UINT32 cap;
    size_t bytes;
    UINT32 *next;
    if (required <= g_render_capacity) return 1;
    cap = NextPowerOfTwo(required);
    if (!cap || !CheckedMulSize((size_t)cap, sizeof(UINT32), &bytes)) return 0;
    next = (UINT32 *)realloc(g_sp.render_order, bytes);
    if (!next) return 0;
    g_sp.render_order = next;
    g_render_capacity = cap;
    return 1;
}

static void DirtyMark(UINT32 slot)
{
    UINT32 word = slot >> 6;
    uint64_t bit = UINT64_C(1) << (slot & 63u);
    if (!(g_sp.dirty_bits[word] & bit)) {
        g_sp.dirty_bits[word] |= bit;
        g_sp.dirty_summary[word >> 6] |= UINT64_C(1) << (word & 63u);
        ++g_sp.dirty_count;
    }
}

static void DirtyClearSlot(UINT32 slot)
{
    UINT32 word = slot >> 6;
    uint64_t bit = UINT64_C(1) << (slot & 63u);
    if (g_sp.dirty_bits[word] & bit) {
        g_sp.dirty_bits[word] &= ~bit;
        if (!g_sp.dirty_bits[word])
            g_sp.dirty_summary[word >> 6] &= ~(UINT64_C(1) << (word & 63u));
        --g_sp.dirty_count;
    }
}

/* ------------------------------------------------------------------------- */
/* Hash ID -> slot + mappa diretta                                            */
/* ------------------------------------------------------------------------- */
static UINT32 HashMix(int32_t id)
{
    uint32_t v = (uint32_t)id;
    v ^= v >> 16; v *= 0x7FEB352Du;
    v ^= v >> 15; v *= 0x846CA68Bu;
    v ^= v >> 16;
    return v;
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
    int32_t entry;
    if (g_direct) {
        int64_t slot = (int64_t)id - g_direct_base;
        return (slot >= 0 && (uint64_t)slot < g_sp.used && M.live[slot])
            ? (int32_t)slot : EMPTY_SLOT;
    }
    entry = HashFindEntry(id);
    return entry == EMPTY_SLOT ? EMPTY_SLOT : g_hash_slots[entry];
}

static int HashResize(UINT32 new_capacity)
{
    size_t entries, bytes;
    int32_t *block, *ids, *slots;
    if (new_capacity < MIN_CAPACITY) new_capacity = MIN_CAPACITY;
    if (new_capacity > UINT32_C(0x40000000) ||
        (new_capacity & (new_capacity - 1u)) != 0u) return 0;
    if (!CheckedMulSize((size_t)new_capacity, 2u, &entries) ||
        !CheckedMulSize(entries, sizeof(int32_t), &bytes)) return 0;
    block = (int32_t *)malloc(bytes);
    if (!block) return 0;
    ids = block;
    slots = block + new_capacity;
    for (UINT32 i = 0; i < new_capacity; ++i) slots[i] = EMPTY_SLOT;
    for (UINT32 slot = 0; slot < g_sp.used; ++slot) {
        UINT32 mask, index;
        if (!M.live[slot]) continue;
        mask = new_capacity - 1u;
        index = HashMix(M.ids[slot]) & mask;
        while (slots[index] != EMPTY_SLOT) index = (index + 1u) & mask;
        ids[index] = M.ids[slot];
        slots[index] = (int32_t)slot;
    }
    free(g_hash_block);
    g_hash_block = block; g_hash_ids = ids; g_hash_slots = slots;
    g_hash_capacity = new_capacity;
    return 1;
}

static int HashEnsureInsert(void)
{
    if (g_direct || g_sp.count == 0u) return 1;
    if (g_hash_count >= UINT32_C(0x40000000)) return 0;
    if (!g_hash_capacity) return HashResize(MIN_CAPACITY);
    if (g_hash_count + 1u <= g_hash_capacity / 2u) return 1;
    if (g_hash_capacity >= UINT32_C(0x40000000)) return 0;
    return HashResize(g_hash_capacity * 2u);
}

static int HashInsert(int32_t id, int32_t slot)
{
    UINT32 mask, index, probes;
    if (g_sp.count == 1u) {
        g_direct = 1;
        g_direct_base = (int64_t)id - (int64_t)slot;
        g_hash_count = 0;
        return 1;
    }
    if (g_direct) {
        UINT32 capacity;
        if ((int64_t)id - (int64_t)slot == g_direct_base) return 1;
        capacity = NextPowerOfTwo(g_sp.count * 2u + 2u);
        if (!capacity || !HashResize(capacity)) return 0;
        g_hash_count = g_sp.count;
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
/* Decodifica PNG / JPG (WIC), premoltiplicazione alpha e catena mipmap       */
/* ------------------------------------------------------------------------- */
static uint64_t PathHashI(const wchar_t *s)
{
    uint64_t h = UINT64_C(14695981039346656037);
    for (; *s; ++s) {
        wchar_t c = *s;
        if (c >= L'A' && c <= L'Z') c = (wchar_t)(c + (L'a' - L'A'));
        else if (c == L'/') c = L'\\';
        h ^= (uint16_t)c;
        h *= UINT64_C(1099511628211);
    }
    return h;
}

static int CanonicalPathDup(const wchar_t *path, wchar_t **out_canon, uint64_t *out_hash)
{
    DWORD need, got;
    wchar_t stack_buf[MAX_PATH];
    wchar_t *buf = stack_buf;
    wchar_t *copy;
    if (!path || !path[0]) return 0;
    need = GetFullPathNameW(path, MAX_PATH, stack_buf, NULL);
    if (need == 0) return 0;
    if (need >= MAX_PATH) {
        buf = (wchar_t *)malloc((size_t)need * sizeof(wchar_t));
        if (!buf) return 0;
        got = GetFullPathNameW(path, need, buf, NULL);
        if (got == 0 || got >= need) { free(buf); return 0; }
        need = got;
    }
    copy = (wchar_t *)malloc(((size_t)need + 1u) * sizeof(wchar_t));
    if (!copy) {
        if (buf != stack_buf) free(buf);
        return 0;
    }
    memcpy(copy, buf, ((size_t)need + 1u) * sizeof(wchar_t));
    if (buf != stack_buf) free(buf);
    *out_canon = copy;
    *out_hash = PathHashI(copy);
    return 1;
}

static int BuildPremulMipChain(const uint8_t *straight_rgba, UINT32 w, UINT32 h,
                               UINT32 stride, uint8_t **out_pixels,
                               UINT32 *out_mips, UINT32 *out_total_bytes,
                               uint8_t *out_has_alpha)
{
    UINT32 mips = 1u, mw = w, mh = h;
    size_t total = 0, level_bytes;
    uint8_t *buf;
    uint8_t has_alpha = 0u;

    if (!w || !h || w > g_limit_tex_dim || h > g_limit_tex_dim) return 0;
    while (mw > 1u || mh > 1u) {
        if (!CheckedMulSize((size_t)mw * 4u, (size_t)mh, &level_bytes) ||
            !CheckedAddSize(total, level_bytes, &total)) return 0;
        mw = mw > 1u ? mw >> 1 : 1u;
        mh = mh > 1u ? mh >> 1 : 1u;
        ++mips;
    }
    if (!CheckedMulSize((size_t)mw * 4u, (size_t)mh, &level_bytes) ||
        !CheckedAddSize(total, level_bytes, &total) || total > UINT32_MAX)
        return 0;

    buf = (uint8_t *)malloc(total);
    if (!buf) return 0;

    /* Livello 0: premoltiplica RGB * alpha (0 -> 0, 255 -> identita'). */
    for (UINT32 y = 0; y < h; ++y) {
        const uint8_t *src = straight_rgba + (size_t)y * stride;
        uint8_t *dst = buf + (size_t)y * w * 4u;
        UINT32 x = 0;
        for (; x + 4u <= w; x += 4u) {
            uint32_t p0, p1, p2, p3;
            memcpy(&p0, src + x * 4u, 4u);
            memcpy(&p1, src + (x + 1u) * 4u, 4u);
            memcpy(&p2, src + (x + 2u) * 4u, 4u);
            memcpy(&p3, src + (x + 3u) * 4u, 4u);
            if (((p0 & p1 & p2 & p3) & 0xFF000000u) == 0xFF000000u) {
                memcpy(dst + x * 4u, src + x * 4u, 16u);
                continue;
            }
            for (UINT32 k = 0; k < 4u; ++k) {
                const uint8_t *s = src + (size_t)(x + k) * 4u;
                uint8_t *d = dst + (size_t)(x + k) * 4u;
                const uint32_t a = s[3];
                if (a == 255u) {
                    d[0] = s[0]; d[1] = s[1]; d[2] = s[2]; d[3] = 255u;
                } else if (a == 0u) {
                    d[0] = 0u; d[1] = 0u; d[2] = 0u; d[3] = 0u;
                    has_alpha = 1u;
                } else {
                    d[0] = (uint8_t)((s[0] * a + 127u) / 255u);
                    d[1] = (uint8_t)((s[1] * a + 127u) / 255u);
                    d[2] = (uint8_t)((s[2] * a + 127u) / 255u);
                    d[3] = (uint8_t)a;
                    has_alpha = 1u;
                }
            }
        }
        for (; x < w; ++x) {
            const uint8_t *s = src + (size_t)x * 4u;
            uint8_t *d = dst + (size_t)x * 4u;
            const uint32_t a = s[3];
            if (a == 255u) {
                d[0] = s[0]; d[1] = s[1]; d[2] = s[2]; d[3] = 255u;
            } else if (a == 0u) {
                d[0] = 0u; d[1] = 0u; d[2] = 0u; d[3] = 0u;
                has_alpha = 1u;
            } else {
                d[0] = (uint8_t)((s[0] * a + 127u) / 255u);
                d[1] = (uint8_t)((s[1] * a + 127u) / 255u);
                d[2] = (uint8_t)((s[2] * a + 127u) / 255u);
                d[3] = (uint8_t)a;
                has_alpha = 1u;
            }
        }
    }

    /* Livelli mip 1..mips-1: box filter 2x2 su RGBA premoltiplicato (zero aloni). */
    {
        const uint8_t *prev = buf;
        UINT32 pw = w, ph = h;
        uint8_t *cur = buf + (size_t)w * h * 4u;
        for (UINT32 m = 1u; m < mips; ++m) {
            UINT32 cw = pw > 1u ? pw >> 1 : 1u;
            UINT32 ch = ph > 1u ? ph >> 1 : 1u;
            for (UINT32 y = 0; y < ch; ++y) {
                const UINT32 sy0 = (y * 2u < ph) ? y * 2u : ph - 1u;
                const UINT32 sy1 = (sy0 + 1u < ph) ? sy0 + 1u : sy0;
                const uint8_t *r0 = prev + (size_t)sy0 * pw * 4u;
                const uint8_t *r1 = prev + (size_t)sy1 * pw * 4u;
                uint8_t *dst = cur + (size_t)y * cw * 4u;
                for (UINT32 x = 0; x < cw; ++x) {
                    const UINT32 sx0 = (x * 2u < pw) ? x * 2u : pw - 1u;
                    const UINT32 sx1 = (sx0 + 1u < pw) ? sx0 + 1u : sx0;
                    const uint8_t *p00 = r0 + (size_t)sx0 * 4u;
                    const uint8_t *p01 = r0 + (size_t)sx1 * 4u;
                    const uint8_t *p10 = r1 + (size_t)sx0 * 4u;
                    const uint8_t *p11 = r1 + (size_t)sx1 * 4u;
                    for (UINT32 c = 0; c < 4u; ++c) {
                        dst[x * 4u + c] = (uint8_t)((
                            (uint32_t)p00[c] + (uint32_t)p01[c] +
                            (uint32_t)p10[c] + (uint32_t)p11[c] + 2u) >> 2);
                    }
                }
            }
            prev = cur;
            pw = cw; ph = ch;
            cur += (size_t)cw * ch * 4u;
        }
    }

    *out_pixels = buf;
    *out_mips = mips;
    *out_total_bytes = (UINT32)total;
    *out_has_alpha = has_alpha;
    return 1;
}

static void NormalMapEncode(float nx, float ny, float nz, uint8_t *dst)
{
    const float len2 = nx * nx + ny * ny + nz * nz;
    if (!(len2 > 1.0e-12f) || !isfinite(len2)) {
        nx = 0.0f; ny = 0.0f; nz = 1.0f;
    } else {
        const float inv = 1.0f / sqrtf(len2);
        nx *= inv; ny *= inv; nz *= inv;
    }
    dst[0] = (uint8_t)lrintf((nx * 0.5f + 0.5f) * 255.0f);
    dst[1] = (uint8_t)lrintf((ny * 0.5f + 0.5f) * 255.0f);
    dst[2] = (uint8_t)lrintf((nz * 0.5f + 0.5f) * 255.0f);
    dst[3] = 255u;
}

/* Normal maps stay linear and premultiplied-alpha is not applied. Each mip
   averages decoded vectors then renormalizes them to prevent lighting seams. */
static int BuildNormalMipChain(const uint8_t *rgba, UINT32 w, UINT32 h,
                               UINT32 stride, uint8_t **out_pixels,
                               UINT32 *out_mips, UINT32 *out_total_bytes)
{
    UINT32 mips = 1u, mw = w, mh = h;
    size_t total = 0u, level_bytes;
    uint8_t *buf, *dst;
    if (!rgba || !out_pixels || !out_mips || !out_total_bytes || !w || !h ||
        w > g_limit_tex_dim || h > g_limit_tex_dim || stride < (size_t)w * 4u)
        return 0;
    while (mw > 1u || mh > 1u) {
        if (!CheckedMulSize((size_t)mw * 4u, (size_t)mh, &level_bytes) ||
            !CheckedAddSize(total, level_bytes, &total)) return 0;
        mw = mw > 1u ? mw >> 1 : 1u;
        mh = mh > 1u ? mh >> 1 : 1u;
        ++mips;
    }
    if (!CheckedMulSize((size_t)mw * 4u, (size_t)mh, &level_bytes) ||
        !CheckedAddSize(total, level_bytes, &total) || total > UINT32_MAX)
        return 0;
    buf = (uint8_t *)malloc(total);
    if (!buf) return 0;
    dst = buf;
    for (UINT32 y = 0u; y < h; ++y) {
        const uint8_t *src = rgba + (size_t)y * stride;
        for (UINT32 x = 0u; x < w; ++x) {
            const uint8_t *p = src + (size_t)x * 4u;
            NormalMapEncode((float)p[0] * (2.0f / 255.0f) - 1.0f,
                            (float)p[1] * (2.0f / 255.0f) - 1.0f,
                            (float)p[2] * (2.0f / 255.0f) - 1.0f,
                            dst + ((size_t)y * w + x) * 4u);
        }
    }
    {
        const uint8_t *prev = buf;
        UINT32 pw = w, ph = h;
        dst += (size_t)w * h * 4u;
        for (UINT32 m = 1u; m < mips; ++m) {
            const UINT32 cw = pw > 1u ? pw >> 1 : 1u;
            const UINT32 ch = ph > 1u ? ph >> 1 : 1u;
            for (UINT32 y = 0u; y < ch; ++y) {
                const UINT32 sy0 = y * 2u < ph ? y * 2u : ph - 1u;
                const UINT32 sy1 = sy0 + 1u < ph ? sy0 + 1u : sy0;
                for (UINT32 x = 0u; x < cw; ++x) {
                    const UINT32 sx0 = x * 2u < pw ? x * 2u : pw - 1u;
                    const UINT32 sx1 = sx0 + 1u < pw ? sx0 + 1u : sx0;
                    const uint8_t *p[4] = {
                        prev + ((size_t)sy0 * pw + sx0) * 4u,
                        prev + ((size_t)sy0 * pw + sx1) * 4u,
                        prev + ((size_t)sy1 * pw + sx0) * 4u,
                        prev + ((size_t)sy1 * pw + sx1) * 4u
                    };
                    float nx = 0.0f, ny = 0.0f, nz = 0.0f;
                    for (UINT32 k = 0u; k < 4u; ++k) {
                        nx += (float)p[k][0] * (2.0f / 255.0f) - 1.0f;
                        ny += (float)p[k][1] * (2.0f / 255.0f) - 1.0f;
                        nz += (float)p[k][2] * (2.0f / 255.0f) - 1.0f;
                    }
                    NormalMapEncode(nx, ny, nz,
                        dst + ((size_t)y * cw + x) * 4u);
                }
            }
            prev = dst;
            dst += (size_t)cw * ch * 4u;
            pw = cw; ph = ch;
        }
    }
    *out_pixels = buf;
    *out_mips = mips;
    *out_total_bytes = (UINT32)total;
    return 1;
}

static uint8_t *AlphaPlaneCopy(const uint8_t *rgba, UINT32 w, UINT32 h,
                               UINT32 stride, uint8_t has_alpha)
{
    size_t bytes;
    uint8_t *alpha;
    if (!has_alpha) return NULL;
    if (!CheckedMulSize((size_t)w, (size_t)h, &bytes)) return NULL;
    alpha = (uint8_t *)malloc(bytes);
    if (!alpha) return NULL;
    for (UINT32 y = 0u; y < h; ++y) {
        const uint8_t *src = rgba + (size_t)y * stride;
        for (UINT32 x = 0u; x < w; ++x)
            alpha[(size_t)y * w + x] = src[(size_t)x * 4u + 3u];
    }
    return alpha;
}

static int WicDecodeDecoder(IWICImagingFactory *wic, IWICBitmapDecoder *decoder,
                            PbeSpriteTexCpu *out_tex, int normal_map)
{
    IWICBitmapFrameDecode *frame = NULL;
    IWICMetadataQueryReader *meta = NULL;
    IWICBitmapFlipRotator *rotator = NULL;
    IWICBitmapSource *src = NULL;
    IWICFormatConverter *conv = NULL;
    UINT w = 0, h = 0;
    size_t stride, bytes;
    uint8_t *tmp = NULL;
    HRESULT hr;
    int ok = 0;
    WICBitmapTransformOptions xform = WICBitmapTransformRotate0;

    hr = IWICBitmapDecoder_GetFrame(decoder, 0, &frame);
    if (FAILED(hr) || !frame) goto done;
    src = (IWICBitmapSource *)frame;

    /* EXIF System.Photo.Orientation auto-rotation (JPEG smartphone photos) */
    if (!normal_map && SUCCEEDED(IWICBitmapFrameDecode_GetMetadataQueryReader(frame, &meta)) && meta) {
        PROPVARIANT pv;
        PropVariantInit(&pv);
        HRESULT qhr = IWICMetadataQueryReader_GetMetadataByName(meta, L"/app1/ifd/{ushort=274}", &pv);
        if (FAILED(qhr)) {
            PropVariantClear(&pv);
            PropVariantInit(&pv);
            qhr = IWICMetadataQueryReader_GetMetadataByName(meta, L"/ifd/{ushort=274}", &pv);
        }
        if (SUCCEEDED(qhr) && (pv.vt == VT_UI2 || pv.vt == VT_UI4 || pv.vt == VT_I4)) {
            USHORT ori = (pv.vt == VT_UI2) ? pv.uiVal : (USHORT)pv.ulVal;
            switch (ori) {
            case 2: xform = WICBitmapTransformFlipHorizontal; break;
            case 3: xform = WICBitmapTransformRotate180; break;
            case 4: xform = WICBitmapTransformFlipVertical; break;
            case 5: xform = (WICBitmapTransformOptions)(WICBitmapTransformRotate90 | WICBitmapTransformFlipHorizontal); break;
            case 6: xform = WICBitmapTransformRotate90; break;
            case 7: xform = (WICBitmapTransformOptions)(WICBitmapTransformRotate270 | WICBitmapTransformFlipHorizontal); break;
            case 8: xform = WICBitmapTransformRotate270; break;
            default: break;
            }
        }
        PropVariantClear(&pv);
        IWICMetadataQueryReader_Release(meta);
        meta = NULL;
    }

    if (xform != WICBitmapTransformRotate0) {
        hr = IWICImagingFactory_CreateBitmapFlipRotator(wic, &rotator);
        if (SUCCEEDED(hr) && rotator &&
            SUCCEEDED(IWICBitmapFlipRotator_Initialize(rotator, src, xform))) {
            src = (IWICBitmapSource *)rotator;
        }
    }

    hr = IWICBitmapSource_GetSize(src, &w, &h);
    if (FAILED(hr) || !w || !h || w > g_limit_tex_dim || h > g_limit_tex_dim)
        goto done;
    if (!CheckedMulSize((size_t)w, 4u, &stride) ||
        !CheckedMulSize(stride, (size_t)h, &bytes) ||
        stride > UINT32_MAX || bytes > UINT32_MAX)
        goto done;
    hr = IWICImagingFactory_CreateFormatConverter(wic, &conv);
    if (FAILED(hr) || !conv) goto done;
    hr = IWICFormatConverter_Initialize(conv, src,
                                        &GUID_WICPixelFormat32bppRGBA,
                                        WICBitmapDitherTypeNone, NULL, 0.0,
                                        WICBitmapPaletteTypeMedianCut);
    if (FAILED(hr)) goto done;
    tmp = (uint8_t *)malloc(bytes);
    if (!tmp) goto done;
    hr = IWICFormatConverter_CopyPixels(conv, NULL, (UINT)stride, (UINT)bytes, tmp);
    if (FAILED(hr)) goto done;

    memset(out_tex, 0, sizeof(*out_tex));
    if (normal_map
            ? BuildNormalMipChain(tmp, w, h, (UINT32)stride, &out_tex->pixels,
                                  &out_tex->mip_levels, &out_tex->total_bytes)
            : BuildPremulMipChain(tmp, w, h, (UINT32)stride,
                                  &out_tex->pixels, &out_tex->mip_levels,
                                  &out_tex->total_bytes, &out_tex->has_alpha)) {
        if (!normal_map) {
            out_tex->alpha = AlphaPlaneCopy(tmp, w, h, (UINT32)stride, out_tex->has_alpha);
            if (out_tex->has_alpha && !out_tex->alpha) {
                free(out_tex->pixels); memset(out_tex, 0, sizeof(*out_tex)); goto done;
            }
        }
        out_tex->width = w;
        out_tex->height = h;
        out_tex->live = 1u;
        out_tex->gpu_dirty = 1u;
        out_tex->is_normal_map = (uint8_t)(normal_map != 0);
        ok = 1;
    }
done:
    free(tmp);
    if (conv) IWICFormatConverter_Release(conv);
    if (rotator) IWICBitmapFlipRotator_Release(rotator);
    if (meta) IWICMetadataQueryReader_Release(meta);
    if (frame) IWICBitmapFrameDecode_Release(frame);
    return ok;
}

static int WicDecodeFile(const wchar_t *path, PbeSpriteTexCpu *out_tex,
                         int *out_err, int normal_map)
{
    IWICImagingFactory *wic = NULL;
    IWICBitmapDecoder *decoder = NULL;
    HRESULT hr;
    int need_uninit = 0;
    int ok = 0;

    *out_err = PBE_ERR_INVALID_ARG;
    hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                          &IID_IWICImagingFactory, (void **)&wic);
    if (hr == CO_E_NOTINITIALIZED) {
        HRESULT chr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
        if (chr == S_OK || chr == S_FALSE) need_uninit = 1;
        hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                              &IID_IWICImagingFactory, (void **)&wic);
    }
    if (FAILED(hr) || !wic) {
        *out_err = PBE_ERR_NOT_INITIALIZED;
        goto done;
    }
    hr = IWICImagingFactory_CreateDecoderFromFilename(
        wic, path, NULL, GENERIC_READ, WICDecodeMetadataCacheOnDemand, &decoder);
    if (FAILED(hr) || !decoder) {
        if (hr == HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND) ||
            hr == HRESULT_FROM_WIN32(ERROR_PATH_NOT_FOUND) ||
            hr == STG_E_FILENOTFOUND)
            *out_err = PBE_ERR_NOT_FOUND;
        else
            *out_err = PBE_ERR_INVALID_ARG;
        goto done;
    }
    if (WicDecodeDecoder(wic, decoder, out_tex, normal_map)) {
        *out_err = PBE_OK;
        ok = 1;
    } else {
        *out_err = PBE_ERR_OUT_OF_MEMORY;
    }
done:
    if (decoder) IWICBitmapDecoder_Release(decoder);
    if (wic) IWICImagingFactory_Release(wic);
    if (need_uninit) CoUninitialize();
    return ok;
}

static int WicDecodeMemory(const uint8_t *data, UINT32 size,
                           PbeSpriteTexCpu *out_tex, int *out_err, int normal_map)
{
    IWICImagingFactory *wic = NULL;
    IWICStream *stream = NULL;
    IWICBitmapDecoder *decoder = NULL;
    HRESULT hr;
    int need_uninit = 0;
    int ok = 0;

    *out_err = PBE_ERR_INVALID_ARG;
    hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                          &IID_IWICImagingFactory, (void **)&wic);
    if (hr == CO_E_NOTINITIALIZED) {
        HRESULT chr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
        if (chr == S_OK || chr == S_FALSE) need_uninit = 1;
        hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                              &IID_IWICImagingFactory, (void **)&wic);
    }
    if (FAILED(hr) || !wic) {
        *out_err = PBE_ERR_NOT_INITIALIZED;
        goto done;
    }
    hr = IWICImagingFactory_CreateStream(wic, &stream);
    if (FAILED(hr) || !stream) goto done;
    hr = IWICStream_InitializeFromMemory(stream, (BYTE *)(uintptr_t)data, (DWORD)size);
    if (FAILED(hr)) goto done;
    hr = IWICImagingFactory_CreateDecoderFromStream(
        wic, (IStream *)stream, NULL, WICDecodeMetadataCacheOnDemand, &decoder);
    if (FAILED(hr) || !decoder) goto done;
    if (WicDecodeDecoder(wic, decoder, out_tex, normal_map)) {
        *out_err = PBE_OK;
        ok = 1;
    } else {
        *out_err = PBE_ERR_OUT_OF_MEMORY;
    }
done:
    if (decoder) IWICBitmapDecoder_Release(decoder);
    if (stream) IWICStream_Release(stream);
    if (wic) IWICImagingFactory_Release(wic);
    if (need_uninit) CoUninitialize();
    return ok;
}

static int32_t TexFindByPathLocked(const wchar_t *canon, uint64_t hash, int normal_map)
{
    for (UINT32 i = 0; i < g_sp.tex_count; ++i) {
        if (g_sp.textures[i].live && g_tex_meta[i].canon_path &&
            g_tex_meta[i].path_hash == hash &&
            g_tex_meta[i].is_normal_map == (uint8_t)(normal_map != 0) &&
            _wcsicmp(g_tex_meta[i].canon_path, canon) == 0)
            return (int32_t)i;
    }
    return -1;
}

static int TexEnsureCapacityLocked(UINT32 required)
{
    UINT32 cap;
    PbeSpriteTexCpu *t;
    SpriteTexMeta *m;
    if (required > UINT32_C(0x00FFFFFF)) return 0;
    if (g_limit_textures && required > g_limit_textures) return 0;
    if (required <= g_sp.tex_capacity) return 1;
    cap = g_sp.tex_capacity ? g_sp.tex_capacity : 32u;
    while (cap < required) {
        if (cap > UINT32_C(0x00800000)) { cap = required; break; }
        cap *= 2u;
    }
    if (cap > UINT32_C(0x01000000)) cap = UINT32_C(0x01000000);
    if (g_limit_textures && cap > g_limit_textures) cap = g_limit_textures;
    t = (PbeSpriteTexCpu *)realloc(g_sp.textures, (size_t)cap * sizeof(PbeSpriteTexCpu));
    if (!t) return 0;
    g_sp.textures = t;
    m = (SpriteTexMeta *)realloc(g_tex_meta, (size_t)cap * sizeof(SpriteTexMeta));
    if (!m) return 0;
    g_tex_meta = m;
    memset(g_sp.textures + g_sp.tex_capacity, 0,
           (size_t)(cap - g_sp.tex_capacity) * sizeof(PbeSpriteTexCpu));
    memset(g_tex_meta + g_sp.tex_capacity, 0,
           (size_t)(cap - g_sp.tex_capacity) * sizeof(SpriteTexMeta));
    g_sp.tex_capacity = cap;
    return 1;
}

static int TexAllocSlotLocked(UINT32 *out_id)
{
    for (UINT32 i = 0; i < g_sp.tex_count; ++i) {
        if (!g_sp.textures[i].live) { *out_id = i; return 1; }
    }
    if (!TexEnsureCapacityLocked(g_sp.tex_count + 1u)) return 0;
    *out_id = g_sp.tex_count++;
    return 1;
}

/* Carica e mette in cache per percorso canonico. Rilascia temporaneamente il
   lock durante la decodifica WIC su disco. Ritorna tex_id >= 0 o errore < 0. */
static int32_t TexGetOrLoadLocked(const wchar_t *path, int implicit_load, int normal_map)
{
    wchar_t *canon = NULL;
    uint64_t hash = 0;
    int32_t found;
    PbeSpriteTexCpu decoded;
    int dec_err = PBE_ERR_INVALID_ARG;
    UINT32 slot;
    UINT32 next_gen;

    if (!CanonicalPathDup(path, &canon, &hash)) return PBE_ERR_INVALID_ARG;
    found = TexFindByPathLocked(canon, hash, normal_map);
    if (found >= 0) {
        free(canon);
        if (!implicit_load) g_tex_meta[found].implicit = 0u;   /* SpriteLoad la fissa */
        return found;
    }

    LeaveCriticalSection(&g_sp.lock);
    if (!WicDecodeFile(canon, &decoded, &dec_err, normal_map)) {
        free(canon);
        EnterCriticalSection(&g_sp.lock);
        return dec_err;
    }
    EnterCriticalSection(&g_sp.lock);

    /* Controlla se un altro thread l'ha caricata nel frattempo. */
    found = TexFindByPathLocked(canon, hash, normal_map);
    if (found >= 0) {
        free(decoded.alpha);
        free(decoded.pixels);
        free(canon);
        if (!implicit_load) g_tex_meta[found].implicit = 0u;
        return found;
    }
    if (!TexAllocSlotLocked(&slot)) {
        free(decoded.alpha);
        free(decoded.pixels);
        free(canon);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    next_gen = g_sp.textures[slot].gen + 1u;
    free(g_sp.textures[slot].alpha);
    free(g_sp.textures[slot].pixels);
    free(g_tex_meta[slot].canon_path);
    g_sp.textures[slot] = decoded;
    g_sp.textures[slot].gen = next_gen;
    g_tex_meta[slot].canon_path = canon;
    g_tex_meta[slot].path_hash = hash;
    g_tex_meta[slot].is_normal_map = (uint8_t)(normal_map != 0);
    g_tex_meta[slot].ref_count = 0u;
    g_tex_meta[slot].implicit = (uint8_t)(implicit_load != 0);
    g_tex_meta[slot].tag = g_sprite_active_tag;
    g_sp.tex_dirty = 1;
    return (int32_t)slot;
}

/* Rilascio CPU+GPU di una texture: stesso effetto di SpriteUnload. */
static void TexDropLocked(UINT32 tex_id)
{
    free(g_sp.textures[tex_id].alpha);
    g_sp.textures[tex_id].alpha = NULL;
    free(g_sp.textures[tex_id].pixels);
    g_sp.textures[tex_id].pixels = NULL;
    g_sp.textures[tex_id].live = 0u;
    g_sp.textures[tex_id].gpu_dirty = 1u;
    ++g_sp.textures[tex_id].gen;
    free(g_tex_meta[tex_id].canon_path);
    g_tex_meta[tex_id].canon_path = NULL;
    g_tex_meta[tex_id].path_hash = 0u;
    g_tex_meta[tex_id].implicit = 0u;
    g_tex_meta[tex_id].is_normal_map = 0u;
    g_sp.tex_dirty = 1;
}

/* Un riferimento in meno. Le texture caricate implicitamente da un percorso
   (Sprite, SpriteImage, batch con percorsi) vengono liberate, anche in GPU,
   quando nessuno Sprite le usa piu': prima restavano in memoria fino alla
   chiusura. Quelle di SpriteLoad/LoadMemory/LoadRGBA (e le GIF) restano
   finche' il programma non chiama SpriteUnload. */
static void TexRefRelease(UINT32 tex_id)
{
    if (tex_id >= g_sp.tex_count || !g_tex_meta[tex_id].ref_count) return;
    if (--g_tex_meta[tex_id].ref_count == 0u && g_tex_meta[tex_id].implicit &&
        g_sp.textures[tex_id].live)
        TexDropLocked(tex_id);
}

static void TexReleaseUnusedImplicitLocked(UINT32 tex_id)
{
    if (tex_id < g_sp.tex_count && g_tex_meta[tex_id].ref_count == 0u &&
        g_tex_meta[tex_id].implicit && g_sp.textures[tex_id].live)
        TexDropLocked(tex_id);
}

static int ResolveSpriteDims(UINT32 tex_id, float w_in, float h_in,
                             float *out_w, float *out_h)
{
    float tw, th;
    if (tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) return 0;
    tw = (float)g_sp.textures[tex_id].width;
    th = (float)g_sp.textures[tex_id].height;
    if (w_in == PBE_SPRITE_AUTO_SIZE && h_in == PBE_SPRITE_AUTO_SIZE) {
        *out_w = tw; *out_h = th;
        return 1;
    }
    if (w_in == PBE_SPRITE_AUTO_SIZE) {
        if (!FiniteF(h_in) || h_in < 0.0f) return 0;
        *out_w = th > 0.0f ? h_in * (tw / th) : 0.0f;
        *out_h = h_in;
        return 1;
    }
    if (h_in == PBE_SPRITE_AUTO_SIZE) {
        if (!FiniteF(w_in) || w_in < 0.0f) return 0;
        *out_w = w_in;
        *out_h = tw > 0.0f ? w_in * (th / tw) : 0.0f;
        return 1;
    }
    if (!FiniteF(w_in) || w_in < 0.0f || !FiniteF(h_in) || h_in < 0.0f) return 0;
    *out_w = w_in;
    *out_h = h_in;
    return 1;
}

/* ------------------------------------------------------------------------- */
/* Lista densa degli slot animati e sincronizzazione dei flag ANIM_*          */
/* ------------------------------------------------------------------------- */
static int MovingEnsureCapacity(UINT32 required)
{
    UINT32 capacity;
    size_t bytes;
    UINT32 *next;
    if (required <= g_moving_capacity) return 1;
    capacity = g_moving_capacity ? g_moving_capacity : 16u;
    while (capacity < required) {
        if (capacity > UINT32_MAX / 2u) return 0;
        capacity *= 2u;
    }
    if (!CheckedMulSize((size_t)capacity, sizeof(UINT32), &bytes)) return 0;
    next = (UINT32 *)realloc(g_moving_slots, bytes);
    if (!next) return 0;
    g_moving_slots = next;
    g_moving_capacity = capacity;
    return 1;
}

static int MovingAdd(UINT32 slot)
{
    if (M.moving_pos[slot] >= 0) return 1;
    if (!MovingEnsureCapacity(g_sp.moving_count + 1u)) return 0;
    M.moving_pos[slot] = (int32_t)g_sp.moving_count;
    g_moving_slots[g_sp.moving_count++] = slot;
    return 1;
}

static void MovingRemove(UINT32 slot)
{
    int32_t position = M.moving_pos[slot];
    UINT32 last_index, last_slot;
    if (position < 0) return;
    last_index = --g_sp.moving_count;
    last_slot = g_moving_slots[last_index];
    if ((UINT32)position != last_index) {
        g_moving_slots[(UINT32)position] = last_slot;
        M.moving_pos[last_slot] = position;
    }
    M.moving_pos[slot] = EMPTY_SLOT;
}

static int AnimSync(UINT32 slot)
{
    uint8_t f = 0;
    if (M.vx[slot] != 0.0f || M.vy[slot] != 0.0f) f |= ANIM_MOVE;
    if (M.sw[slot] != 0.0f || M.sh[slot] != 0.0f) f |= ANIM_SIZE;
    if (M.col_data[slot]) f |= ANIM_COLOR;
    if (M.alpha_speed[slot] != 0.0f) f |= ANIM_ALPHA;
    if (M.path_mode[slot] != PATH_NONE) f |= ANIM_PATH;

    if (f && M.moving_pos[slot] < 0) {
        if (g_sp.moving_count == 0u)
            (void)QueryPerformanceCounter(&g_sp.motion_last_counter);
        if (!MovingAdd(slot)) return 0;
    } else if (!f) {
        MovingRemove(slot);
    }
    M.anim[slot] = f;
    return 1;
}

static void ColoringClear(UINT32 slot)
{
    free(M.col_data[slot]);
    M.col_data[slot] = NULL;
    M.col_count[slot] = 0u;
    M.col_index[slot] = 0u;
    M.col_interval[slot] = 0.0f;
    M.col_timer[slot] = 0.0f;
}

typedef struct AnimSnap {
    float vx, vy, sw, sh, alpha_target, alpha_speed;
    float path_x, path_y, path_speed;
    int32_t path_target_id;
    uint32_t path_mask;
    uint8_t path_mode;
} AnimSnap;

static void SnapSave(AnimSnap *s, UINT32 slot)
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

static void SnapRestore(UINT32 slot, const AnimSnap *s)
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

static int MotionCommit(int32_t id, UINT32 slot, const AnimSnap *old, int want_render)
{
    if (!AnimSync(slot)) {
        SnapRestore(slot, old);
        (void)AnimSync(slot);
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (!Notify(PBE_NOTIFY_MOTION)) {
        int32_t again;
        SpriteLock();
        again = HashFindSlot(id);
        if (again != EMPTY_SLOT) {
            SnapRestore((UINT32)again, old);
            (void)AnimSync((UINT32)again);
        }
        LeaveCriticalSection(&g_sp.lock);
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

static void PathAbort(UINT32 slot)
{
    M.path_mode[slot] = PATH_NONE;
    M.vx[slot] = M.vy[slot] = 0.0f;
    M.anim[slot] &= (uint8_t)~ANIM_MOVE;
}

static void PathUpdateLocked(double dt)
{
    for (UINT32 i = 0; i < g_sp.moving_count; ++i) {
        UINT32 slot = g_moving_slots[i];
        uint8_t mode = M.path_mode[slot];
        int allow_x, allow_y, axis_only;
        float tx, ty, dx, dy, distance, speed;
        int32_t target_slot;

        if (mode == PATH_NONE) continue;
        if (mode == PATH_GOTO && g_anim_ext.count) {
            float ex, ey; int edone = 0;
            if (PbeAnimExtStepGotoLocked(&g_anim_ext, M.ids[slot], dt, &ex, &ey, &edone)) {
                M.x[slot] = ex;
                M.y[slot] = ey;
                M.vx[slot] = M.vy[slot] = 0.0f;
                M.anim[slot] &= (uint8_t)~ANIM_MOVE;
                if (M.order_pos[slot] >= 0) DirtyMark(slot);
                if (edone) M.path_mode[slot] = PATH_NONE;
                continue;
            }
        }
        if (!MoveMaskAxes(M.path_mask[slot], &allow_x, &allow_y, &axis_only)) {
            PathAbort(slot);
            continue;
        }
        if (mode == PATH_FOLLOW) {
            target_slot = HashFindSlot(M.path_target_id[slot]);
            if (target_slot == EMPTY_SLOT) { PathAbort(slot); continue; }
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

static void RenderCompactOrder(void)
{
    UINT32 read, write = 0;
    if (g_sp.render_used == g_sp.render_count) return;
    for (read = 0; read < g_sp.render_used; ++read) {
        UINT32 slot = g_sp.render_order[read];
        if (slot == INVALID_SLOT) continue;
        if (write != read) g_sp.render_order[write] = slot;
        M.order_pos[slot] = (int32_t)write;
        ++write;
    }
    g_sp.render_used = write;
    g_sp.order_full_dirty = 1;
    g_sp.render_order_identity = 0;
}

static void SpriteZRepositionLocked(UINT32 slot)
{
    int32_t pos = M.order_pos[slot];
    if (pos < 0 || !g_sp.render_count) return;
    RenderCompactOrder();
    pos = M.order_pos[slot];
    while (pos > 0) {
        UINT32 prev = g_sp.render_order[(UINT32)pos - 1u];
        if (M.z_index[prev] <= M.z_index[slot]) break;
        g_sp.render_order[pos] = prev;
        M.order_pos[prev] = pos--;
    }
    while ((UINT32)pos + 1u < g_sp.render_count) {
        UINT32 next = g_sp.render_order[(UINT32)pos + 1u];
        if (M.z_index[next] >= M.z_index[slot]) break;
        g_sp.render_order[pos] = next;
        M.order_pos[next] = pos++;
    }
    g_sp.render_order[pos] = slot;
    M.order_pos[slot] = pos;
    g_sp.order_full_dirty = 1;
    g_sp.render_order_identity = 0;
}

static int SpriteZCompare(const void *pa, const void *pb)
{
    UINT32 a = *(const UINT32 *)pa, b = *(const UINT32 *)pb;
    if (M.z_index[a] != M.z_index[b])
        return M.z_index[a] < M.z_index[b] ? -1 : 1;
    if (M.order_pos[a] != M.order_pos[b])
        return M.order_pos[a] < M.order_pos[b] ? -1 : 1;
    return 0;
}

static void SpriteZSortLocked(void)
{
    RenderCompactOrder();
    qsort(g_sp.render_order, g_sp.render_count,
          sizeof(*g_sp.render_order), SpriteZCompare);
    for (UINT32 i = 0; i < g_sp.render_count; ++i)
        M.order_pos[g_sp.render_order[i]] = (int32_t)i;
    g_sp.order_full_dirty = 1;
    g_sp.render_order_identity = 0;
    g_z_order_dirty = 0;
}

/* ------------------------------------------------------------------------- */
/* Ciclo di vita e tick: usati SOLO da pbe_dx12.dll                           */
/* ------------------------------------------------------------------------- */
PbeSpriteScene *PbeSpriteOpen(PbeNotifyFn fn, void *ctx)
{
    PbeSpriteScene *d = &g_sp;
    if (d->open) return NULL;
    memset(d, 0, sizeof(*d));
    memset(&M, 0, sizeof(M));
    g_capacity = 0; g_free_top = EMPTY_SLOT; g_free_count = 0;
    g_hash_count = g_hash_capacity = 0;
    g_direct = 1; g_direct_base = 0;
    g_render_capacity = 0;
    g_moving_slots = NULL; g_moving_capacity = 0;
    g_tex_meta = NULL;
    g_alpha_outlines = NULL; g_alpha_outline_capacity = 0u;
    if (!QueryPerformanceFrequency(&d->qpc_frequency) || d->qpc_frequency.QuadPart <= 0)
        return NULL;
    InitializeCriticalSection(&d->lock);
    d->render_order_identity = 1;
    d->rgba8_valid = 1;
    d->notify = fn;
    d->notify_ctx = ctx;
    d->open = 1;
    g_z_order_dirty = 0;
    ColOpen();
    return d;
}

void PbeSpriteActivate(void)
{
    InterlockedExchange(&g_sp.attached, 1);
}

static void SpriteResetEmptyLocked(void)
{
    UINT32 old_used = g_sp.used;
    g_sp.borrow_active = 0;
    g_sp.borrow_x = g_sp.borrow_y = NULL;
    g_sp.borrow_rgba8 = NULL;
    g_sp.used = 0u;
    g_sp.render_used = 0u;
    g_sp.render_count = 0u;
    g_sp.z_nonzero_count = 0u;
    g_z_order_dirty = 0;
    g_free_top = EMPTY_SLOT;
    g_free_count = 0u;
    if (g_capacity) {
        if (old_used) {
            memset(M.free_next, 0xFF, (size_t)old_used * sizeof(int32_t));
            memset(M.order_pos, 0xFF, (size_t)old_used * sizeof(int32_t));
            memset(M.moving_pos, 0xFF, (size_t)old_used * sizeof(int32_t));
        }
        if (g_sp.dirty_words)
            memset(g_sp.dirty_bits, 0, (size_t)g_sp.dirty_words * sizeof(uint64_t));
        if (g_sp.dirty_summary_words)
            memset(g_sp.dirty_summary, 0, (size_t)g_sp.dirty_summary_words * sizeof(uint64_t));
    }
    g_sp.extrude_count = 0u;
    g_sp.blend_nonzero_count = 0u;
    if (g_sp.blend_mode && g_sp.blend_capacity) memset(g_sp.blend_mode, 0, (size_t)g_sp.blend_capacity);
    g_sp.clip_nonzero_count = 0u;
    if (g_sp.clip_id && g_sp.clip_capacity) memset(g_sp.clip_id, 0, (size_t)g_sp.clip_capacity * sizeof(uint16_t));
    if (g_sprite_tags && g_sprite_tags_cap) memset(g_sprite_tags, 0, (size_t)g_sprite_tags_cap * sizeof(uint16_t));
    if (g_sp.extrude && g_sp.extrude_capacity && old_used) {
        UINT32 cp = old_used < g_sp.extrude_capacity ? old_used : g_sp.extrude_capacity;
        memset(g_sp.extrude, 0, (size_t)cp * sizeof(PbeExtrude));
        g_sp.extrude_dirty = 1;
    }
    if (g_hash_capacity && g_hash_slots)
        memset(g_hash_slots, 0xFF, (size_t)g_hash_capacity * sizeof(int32_t));
    g_sp.dirty_count = 0u;
    g_sp.moving_count = 0u;
    g_direct = 1;
    g_direct_base = 0;
    g_hash_count = 0u;
    g_sp.render_order_identity = 1;
    g_sp.instance_full_dirty = 1;
    g_sp.order_full_dirty = 1;
    g_sp.rgba8_valid = 1;
    g_sp.render_pending = 1;
}

void PbeSpriteClose(void)
{
    PbeSpriteScene *d = &g_sp;
    if (!d->open) return;
    /* Join async preload workers before closing scene lock */
    InterlockedExchange(&d->attached, 0);
    for (int t = 0; t < 2; ++t) {
        if (g_preload_threads[t]) {
            WaitForSingleObject(g_preload_threads[t], INFINITE);
            CloseHandle(g_preload_threads[t]);
            g_preload_threads[t] = NULL;
        }
    }
    ColClose();   /* coppie di collisione liberate prima della scena */
    EnterCriticalSection(&d->lock);
    InterlockedExchange(&d->attached, 0);
    d->notify = NULL;

    for (UINT32 i = 0; i < d->used && M.block; ++i)
        free(M.col_data[i]);
    PbeMemFree(M.block, g_sprite_block_vm);
    g_sprite_block_vm = 0u;
    g_sprite_block_bytes = 0u;
    free(d->dirty_bits);
    free(d->dirty_summary);
    free(d->render_order);
    free(d->extrude);
    d->extrude = NULL; d->extrude_capacity = d->extrude_count = 0u; d->extrude_dirty = 0;
    free(d->blend_mode); d->blend_mode = NULL; d->blend_capacity = d->blend_nonzero_count = 0u;
    free(d->clip_id); d->clip_id = NULL; d->clip_capacity = d->clip_nonzero_count = 0u;
    free(g_sprite_tags); g_sprite_tags = NULL; g_sprite_tags_cap = 0u; g_sprite_active_tag = 0u;
    /* Tilemaps freed inside PbeSpriteClose */
    extern void TilemapFreeAllLocked(void);
    TilemapFreeAllLocked();
    WrapUvClearAllLocked();
    PbeAnimExtClearLocked(&g_anim_ext);
    free(g_hash_block);
    free(g_moving_slots);
    for (UINT32 i = 0; i < g_alpha_outline_capacity; ++i)
        AlphaOutlineFree(&g_alpha_outlines[i]);
    free(g_alpha_outlines);
    for (UINT32 i = 0; i < d->tex_count; ++i) {
        if (d->textures) { free(d->textures[i].pixels); free(d->textures[i].alpha); }
        if (g_tex_meta) free(g_tex_meta[i].canon_path);
    }
    free(d->textures);
    free(g_tex_meta);
    SpriteBatchFreeScratch();
    g_hash_block = NULL; g_moving_slots = NULL; g_tex_meta = NULL;
    g_alpha_outlines = NULL; g_alpha_outline_capacity = 0u;
    g_hash_capacity = g_hash_count = g_moving_capacity = g_render_capacity = 0;
    g_direct = 1; g_direct_base = 0;
    memset(&M, 0, sizeof(M));
    g_capacity = 0;
    LeaveCriticalSection(&d->lock);
    DeleteCriticalSection(&d->lock);
    memset(d, 0, sizeof(*d));
    g_z_order_dirty = 0;
}

void PbeSpriteTexUploaded(PbeSpriteScene *s, UINT32 tex_id)
{
    (void)s;
    if (tex_id >= g_sp.tex_count) return;
    free(g_sp.textures[tex_id].pixels);
    g_sp.textures[tex_id].pixels = NULL;
    g_sp.textures[tex_id].gpu_dirty = 0u;
}

void PbeSpriteCompact(PbeSpriteScene *s)
{
    UINT32 dst = 0;
    int sparse, can_direct = 1;
    int64_t direct_base = 0;
    int32_t *new_hash_block = NULL;
    UINT32 new_hash_cap = 0u;
    (void)s;

    if (g_sp.count == 0u) {
        if (g_sp.used || g_sp.render_used || g_sp.borrow_active ||
            !g_direct || g_free_top != EMPTY_SLOT || !g_sp.render_order_identity ||
            g_sp.z_nonzero_count || g_hash_count)
            SpriteResetEmptyLocked();
        return;
    }

    RenderCompactOrder();
    if (g_z_order_dirty) SpriteZSortLocked();
    sparse = (uint64_t)g_sp.used > (uint64_t)g_sp.count * 2u;
    if (!sparse) {
        if (!g_sp.render_order_identity && g_sp.render_count == g_sp.used) {
            int id_ok = 1;
            for (UINT32 i = 0; i < g_sp.render_count; ++i) {
                if (g_sp.render_order[i] != i) { id_ok = 0; break; }
            }
            g_sp.render_order_identity = id_ok;
        }
        return;
    }

    /* Determina prima di mutare lo stato se gli ID compattati richiedono hash.
       Alloca il blocco hash prima della compattazione: su OOM lascia la scena intatta. */
    {
        int first = 1;
        UINT32 idx = 0u;
        for (UINT32 src = 0; src < g_sp.used; ++src) {
            if (!M.live[src]) continue;
            if (first) {
                direct_base = (int64_t)M.ids[src];
                first = 0;
            } else if ((int64_t)M.ids[src] - (int64_t)idx != direct_base) {
                can_direct = 0;
                break;
            }
            ++idx;
        }
    }
    if (!can_direct) {
        uint64_t req64 = (uint64_t)g_sp.count * 2u + 2u;
        size_t entries, bytes;
        if (req64 > UINT32_C(0x40000000)) return;
        new_hash_cap = NextPowerOfTwo((UINT32)req64);
        if (new_hash_cap < MIN_CAPACITY) new_hash_cap = MIN_CAPACITY;
        if (new_hash_cap > UINT32_C(0x40000000) ||
            !CheckedMulSize((size_t)new_hash_cap, 2u, &entries) ||
            !CheckedMulSize(entries, sizeof(int32_t), &bytes))
            return;
        new_hash_block = (int32_t *)malloc(bytes);
        if (!new_hash_block) return;
    }

    if (g_sp.borrow_active) SpriteBorrowMaterializeLocked();

    for (UINT32 src = 0; src < g_sp.used; ++src) {
        if (!M.live[src]) {
            if (src < g_alpha_outline_capacity)
                AlphaOutlineFree(&g_alpha_outlines[src]);
            continue;
        }
        if (src != dst) {
#define X(type, name) M.name[dst] = M.name[src];
            SPRITE_SOA(X)
#undef X
            if (M.order_pos[dst] >= 0)
                g_sp.render_order[M.order_pos[dst]] = dst;
            if (M.moving_pos[dst] >= 0)
                g_moving_slots[M.moving_pos[dst]] = dst;
            if (g_sp.blend_mode && dst < g_sp.blend_capacity && src < g_sp.blend_capacity) {
                g_sp.blend_mode[dst] = g_sp.blend_mode[src]; g_sp.blend_mode[src] = 0u;
            }
            if (g_sp.clip_id && dst < g_sp.clip_capacity && src < g_sp.clip_capacity) {
                g_sp.clip_id[dst] = g_sp.clip_id[src]; g_sp.clip_id[src] = 0u;
            }
            if (g_sprite_tags && dst < g_sprite_tags_cap && src < g_sprite_tags_cap) {
                g_sprite_tags[dst] = g_sprite_tags[src]; g_sprite_tags[src] = 0u;
            }
            if (g_sp.extrude && dst < g_sp.extrude_capacity && src < g_sp.extrude_capacity) {
                g_sp.extrude[dst] = g_sp.extrude[src];
                memset(&g_sp.extrude[src], 0, sizeof(PbeExtrude));
                g_sp.extrude_dirty = 1;
            }
            if (src < g_alpha_outline_capacity) {
                AlphaOutlineFree(&g_alpha_outlines[dst]);
                g_alpha_outlines[dst] = g_alpha_outlines[src];
                memset(&g_alpha_outlines[src], 0, sizeof(g_alpha_outlines[src]));
            } else if (dst < g_alpha_outline_capacity) {
                AlphaOutlineFree(&g_alpha_outlines[dst]);
            }
            M.live[src] = 0u;
            M.col_data[src] = NULL;
            M.order_pos[src] = EMPTY_SLOT;
            M.moving_pos[src] = EMPTY_SLOT;
            M.z_index[src] = 0;
        }
        ++dst;
    }
    g_sp.used = dst;
    g_free_top = EMPTY_SLOT;
    g_free_count = 0u;
    memset(M.free_next, 0xFF, (size_t)g_capacity * sizeof(int32_t));
    memset(g_sp.dirty_bits, 0, (size_t)g_sp.dirty_words * sizeof(uint64_t));
    memset(g_sp.dirty_summary, 0, (size_t)g_sp.dirty_summary_words * sizeof(uint64_t));
    g_sp.dirty_count = 0u;
    g_sp.instance_full_dirty = 1;
    g_sp.order_full_dirty = 1;

    /* Ricalcola direct/hash e identity su 0..used-1. */
    if (can_direct) {
        g_direct = 1;
        g_direct_base = direct_base;
        g_hash_count = 0u;
    } else {
        int32_t *ids = new_hash_block;
        int32_t *slots = new_hash_block + new_hash_cap;
        const UINT32 mask = new_hash_cap - 1u;
        memset(slots, 0xFF, (size_t)new_hash_cap * sizeof(int32_t));
        for (UINT32 slot = 0; slot < g_sp.used; ++slot) {
            UINT32 index = HashMix(M.ids[slot]) & mask;
            while (slots[index] != EMPTY_SLOT) index = (index + 1u) & mask;
            ids[index] = M.ids[slot];
            slots[index] = (int32_t)slot;
        }
        free(g_hash_block);
        g_hash_block = new_hash_block;
        g_hash_ids = ids;
        g_hash_slots = slots;
        g_hash_capacity = new_hash_cap;
        g_hash_count = g_sp.count;
        g_direct = 0;
    }
    if (g_sp.render_count == g_sp.used) {
        int id_ok = 1;
        for (UINT32 i = 0; i < g_sp.render_count; ++i) {
            if (g_sp.render_order[i] != i) { id_ok = 0; break; }
        }
        g_sp.render_order_identity = id_ok;
    } else {
        g_sp.render_order_identity = 0;
    }
}

int PbeSpriteMotionStepDt(PbeSpriteScene *s, double dt)
{
    LARGE_INTEGER now;
    int changed = 0, motion_stopped;
    UINT32 moving_before;
    (void)s;
    if (!isfinite(dt) || dt <= 0.0) return 0;
    if (dt > 0.05) dt = 0.05;
    EnterCriticalSection(&g_sp.lock);
    if (!g_sp.moving_count) { LeaveCriticalSection(&g_sp.lock); return 0; }
    if (g_sp.borrow_active) SpriteBorrowMaterializeLocked();
    moving_before = g_sp.moving_count;
    if (QueryPerformanceCounter(&now))
        g_sp.motion_last_counter = now;

    PbeAnimDoneEvent done_evs[64];
    uint32_t done_n = 0u;
    PathUpdateLocked(dt);
    if (g_anim_ext.count) {
        for (UINT32 k = 0; k < g_sp.moving_count; ++k) {
            UINT32 ks = g_moving_slots[k];
            if ((M.anim[ks] & ANIM_PATH) && M.path_mode[ks] == PATH_NONE) {
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[ks], PBE_ANIM_DONE_GOTO);
                changed = 1;
            }
        }
    }

    for (UINT32 i = 0; i < g_sp.moving_count; ) {
        UINT32 slot = g_moving_slots[i];
        uint8_t f = M.anim[slot];
        int dirty = 0, sync = 0, color_dirty = 0;

        if (f & ANIM_MOVE) {
            float ox = M.x[slot], oy = M.y[slot];
            float nx = (float)((double)ox + (double)M.vx[slot] * dt);
            float ny = (float)((double)oy + (double)M.vy[slot] * dt);
            if (nx != ox || ny != oy) { M.x[slot] = nx; M.y[slot] = ny; dirty = 1; }
        }
        if (f & ANIM_SIZE) {
            float ow = M.w[slot], oh = M.h[slot];
            float nw = (float)((double)ow + (double)M.sw[slot] * dt);
            float nh = (float)((double)oh + (double)M.sh[slot] * dt);
            int size_done = 0;
            if (nw <= 0.0f && M.sw[slot] < 0.0f) { nw = 0.0f; M.sw[slot] = 0.0f; sync = 1; size_done = 1; }
            if (nh <= 0.0f && M.sh[slot] < 0.0f) { nh = 0.0f; M.sh[slot] = 0.0f; sync = 1; size_done = 1; }
            if (size_done && g_anim_ext.count)
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[slot], PBE_ANIM_DONE_SIZE);
            if (nw != ow || nh != oh) { M.w[slot] = nw; M.h[slot] = nh; dirty = 1; }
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
                    dirty = 1; color_dirty = 1;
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
            if (na != oa) { M.a[slot] = na; dirty = 1; color_dirty = 1; }
            if (edone) {
                M.alpha_speed[slot] = 0.0f;
                sync = 1;
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[slot], PBE_ANIM_DONE_ALPHA);
            }
        }
        if ((f & ANIM_PATH) && M.path_mode[slot] == PATH_NONE) sync = 1;

        if (color_dirty) {
            M.rgba8[slot] = SpritePackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
        }
        if (dirty) {
            if (M.order_pos[slot] >= 0) DirtyMark(slot);
            changed = 1;
        }
        if (sync) {
            (void)AnimSync(slot);
            if (M.moving_pos[slot] < 0) continue;
        }
        ++i;
    }
    motion_stopped = moving_before != 0u && g_sp.moving_count == 0u;
    LeaveCriticalSection(&g_sp.lock);
    if (done_n) PbeAnimExtDispatchDone(done_evs, done_n);
    if (motion_stopped) (void)Notify(PBE_NOTIFY_MOTION);
    /* Collisioni Sprite/GIF: stesso tick nativo di Rect, fuori dal lock. */
    ColCheck();
    return changed;
}

int PbeSpriteMotionStep(PbeSpriteScene *s)
{
    LARGE_INTEGER now;
    double dt;
    if (!QueryPerformanceCounter(&now)) return -1;
    EnterCriticalSection(&g_sp.lock);
    if (!g_sp.moving_count) { LeaveCriticalSection(&g_sp.lock); return 0; }
    dt = (double)(now.QuadPart - g_sp.motion_last_counter.QuadPart) /
         (double)g_sp.qpc_frequency.QuadPart;
    g_sp.motion_last_counter = now;
    LeaveCriticalSection(&g_sp.lock);
    if (dt <= 0.0) return 0;
    return PbeSpriteMotionStepDt(s, dt);
}

/* ------------------------------------------------------------------------- */
/* API pubblica: gestione texture                                             */
/* ------------------------------------------------------------------------- */
int32_t SpriteLoad(const wchar_t *path)
{
    int32_t tex_id;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_sp.lock);
    tex_id = TexGetOrLoadLocked(path, 0, 0);
    LeaveCriticalSection(&g_sp.lock);
    return tex_id;
}

static int32_t TexInsertFromCpu(PbeSpriteTexCpu *decoded)
{
    UINT32 slot, next_gen;
    EnterCriticalSection(&g_sp.lock);
    if (!TexAllocSlotLocked(&slot)) {
        LeaveCriticalSection(&g_sp.lock);
        free(decoded->alpha);
        free(decoded->pixels);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    next_gen = g_sp.textures[slot].gen + 1u;
    free(g_sp.textures[slot].alpha);
    free(g_sp.textures[slot].pixels);
    free(g_tex_meta[slot].canon_path);
    g_sp.textures[slot] = *decoded;
    g_sp.textures[slot].gen = next_gen;
    g_tex_meta[slot].canon_path = NULL;
    g_tex_meta[slot].path_hash = 0u;
    g_tex_meta[slot].ref_count = 0u;
    g_tex_meta[slot].implicit = 0u;
    g_tex_meta[slot].is_normal_map = decoded->is_normal_map;
    g_sp.tex_dirty = 1;
    LeaveCriticalSection(&g_sp.lock);
    return (int32_t)slot;
}

int32_t SpriteLoadMemory(const uint8_t *data, UINT32 size)
{
    PbeSpriteTexCpu decoded;
    int err = PBE_ERR_INVALID_ARG;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!data || !size) return PBE_ERR_INVALID_ARG;
    if (!WicDecodeMemory(data, size, &decoded, &err, 0)) return err;
    return TexInsertFromCpu(&decoded);
}

int32_t SpriteLoadRGBA(const uint8_t *rgba, UINT32 w, UINT32 h, UINT32 stride)
{
    PbeSpriteTexCpu decoded;
    size_t min_stride;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!rgba || !w || !h || w > g_limit_tex_dim || h > g_limit_tex_dim)
        return PBE_ERR_INVALID_ARG;
    if (!CheckedMulSize((size_t)w, 4u, &min_stride) || min_stride > UINT32_MAX)
        return PBE_ERR_INVALID_ARG;
    if (!stride) stride = (UINT32)min_stride;
    else if ((size_t)stride < min_stride) return PBE_ERR_INVALID_ARG;
    memset(&decoded, 0, sizeof(decoded));
    if (!BuildPremulMipChain(rgba, w, h, stride, &decoded.pixels,
                             &decoded.mip_levels, &decoded.total_bytes,
                             &decoded.has_alpha))
        return PBE_ERR_OUT_OF_MEMORY;
    decoded.alpha = AlphaPlaneCopy(rgba, w, h, stride, decoded.has_alpha);
    if (decoded.has_alpha && !decoded.alpha) {
        free(decoded.pixels);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    decoded.width = w;
    decoded.height = h;
    decoded.live = 1u;
    decoded.gpu_dirty = 1u;
    return TexInsertFromCpu(&decoded);
}

int32_t SpriteNormalMapLoad(const wchar_t *path)
{
    int32_t tex_id;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_sp.lock);
    tex_id = TexGetOrLoadLocked(path, 0, 1);
    LeaveCriticalSection(&g_sp.lock);
    return tex_id;
}

int32_t SpriteNormalMapLoadMemory(const uint8_t *data, UINT32 size)
{
    PbeSpriteTexCpu decoded;
    int err = PBE_ERR_INVALID_ARG;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!data || !size) return PBE_ERR_INVALID_ARG;
    if (!WicDecodeMemory(data, size, &decoded, &err, 1)) return err;
    return TexInsertFromCpu(&decoded);
}

int32_t SpriteNormalMapLoadRGBA(const uint8_t *rgba, UINT32 w, UINT32 h, UINT32 stride)
{
    PbeSpriteTexCpu decoded;
    size_t min_stride;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!rgba || !w || !h || w > g_limit_tex_dim || h > g_limit_tex_dim)
        return PBE_ERR_INVALID_ARG;
    if (!CheckedMulSize((size_t)w, 4u, &min_stride) || min_stride > UINT32_MAX)
        return PBE_ERR_INVALID_ARG;
    if (!stride) stride = (UINT32)min_stride;
    else if ((size_t)stride < min_stride) return PBE_ERR_INVALID_ARG;
    memset(&decoded, 0, sizeof(decoded));
    if (!BuildNormalMipChain(rgba, w, h, stride, &decoded.pixels,
                             &decoded.mip_levels, &decoded.total_bytes))
        return PBE_ERR_OUT_OF_MEMORY;
    decoded.width = w;
    decoded.height = h;
    decoded.live = 1u;
    decoded.gpu_dirty = 1u;
    decoded.is_normal_map = 1u;
    return TexInsertFromCpu(&decoded);
}

int SpriteImageSize(int32_t tex_id, UINT32 *out_w, UINT32 *out_h)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0 || !out_w || !out_h) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_sp.lock);
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    *out_w = g_sp.textures[tex_id].width;
    *out_h = g_sp.textures[tex_id].height;
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

int SpriteUnload(int32_t tex_id)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_sp.lock);
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (g_tex_meta[tex_id].ref_count != 0u) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    TexDropLocked((UINT32)tex_id);
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* API pubblica: singole sprite                                               */
/* ------------------------------------------------------------------------- */
static void SlotRelease(UINT32 slot)
{
    int32_t id = M.ids[slot];
    int32_t pos = M.order_pos[slot];
    UINT32 tid = M.tex_id[slot];
    UINT32 normal_tid = M.normal_tex_id[slot];
    if (slot < g_alpha_outline_capacity) AlphaOutlineFree(&g_alpha_outlines[slot]);
    TexRefRelease(tid);
    if (normal_tid != PBE_SPRITE_NORMAL_NONE) TexRefRelease(normal_tid);
    MovingRemove(slot);
    ColoringClear(slot);
    M.vx[slot] = M.vy[slot] = M.sw[slot] = M.sh[slot] = 0.0f;
    M.alpha_speed[slot] = 0.0f;
    M.path_mode[slot] = PATH_NONE; M.path_speed[slot] = 0.0f;
    M.path_target_id[slot] = 0; M.path_mask[slot] = 0u;
    M.anim[slot] = 0u;
    M.normal_tex_id[slot] = PBE_SPRITE_NORMAL_NONE;
    M.live[slot] = 0u;
    if (pos >= 0 && (UINT32)pos < g_sp.render_used)
        g_sp.render_order[pos] = INVALID_SLOT;
    M.order_pos[slot] = EMPTY_SLOT;
    DirtyClearSlot(slot);
    if (g_sp.extrude && slot < g_sp.extrude_capacity) {
        if (g_sp.extrude[slot].height > 0.0f && g_sp.extrude_count) --g_sp.extrude_count;
        memset(&g_sp.extrude[slot], 0, sizeof(PbeExtrude));
        g_sp.extrude_dirty = 1;
    }
    if (g_sp.blend_mode && slot < g_sp.blend_capacity && g_sp.blend_mode[slot]) {
        if (g_sp.blend_nonzero_count) --g_sp.blend_nonzero_count;
        g_sp.blend_mode[slot] = 0u;
    }
    if (g_sp.clip_id && slot < g_sp.clip_capacity && g_sp.clip_id[slot]) {
        if (g_sp.clip_nonzero_count) --g_sp.clip_nonzero_count;
        g_sp.clip_id[slot] = 0u;
    }
    if (g_sprite_tags && slot < g_sprite_tags_cap)
        g_sprite_tags[slot] = 0u;
    HashRemove(id);
    M.free_next[slot] = g_free_top;
    g_free_top = (int32_t)slot;
    ++g_free_count;
    --g_sp.count;
    if (M.z_index[slot] && g_sp.z_nonzero_count) --g_sp.z_nonzero_count;
    M.z_index[slot] = 0;
    if (pos >= 0) --g_sp.render_count;
    if (g_sp.count == 0u) {
        SpriteResetEmptyLocked();
        return;
    }
    g_sp.order_full_dirty = 1;
    g_sp.render_order_identity = 0;
    g_sp.render_pending = 1;
}

static int SpriteCreateLocked(int32_t id, float x, float y, UINT32 tex_id,
                              float w, float h, float r, float g, float b, float a)
{
    int32_t slot;
    if (!HashEnsureInsert() ||
        (g_free_top == EMPTY_SLOT && g_sp.used == g_capacity &&
         (g_sp.used >= UINT32_C(0x40000000) || !SlotsEnsureCapacity(g_sp.used + 1u))) ||
        !RenderEnsureCapacity(g_sp.render_used + 1u)) {
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (g_free_top != EMPTY_SLOT) {
        slot = g_free_top;
        g_free_top = M.free_next[slot];
        M.free_next[slot] = EMPTY_SLOT;
        --g_free_count;
    } else {
        slot = (int32_t)g_sp.used++;
    }

    M.ids[slot] = id;
    M.x[slot] = x; M.y[slot] = y; M.w[slot] = w; M.h[slot] = h;
    M.rotation[slot] = 0.0f;
    M.z_index[slot] = 0;
    M.r[slot] = r; M.g[slot] = g; M.b[slot] = b; M.a[slot] = a;
    M.rgba8[slot] = SpritePackRGBA8(r, g, b, a);
    M.tex_id[slot] = tex_id;
    M.normal_tex_id[slot] = PBE_SPRITE_NORMAL_NONE;
    M.flags[slot] = 0u;
    M.uv0[slot] = 0u;
    M.uv1[slot] = SPRITE_UV_FULL;
    M.vx[slot] = M.vy[slot] = M.sw[slot] = M.sh[slot] = 0.0f;
    M.alpha_target[slot] = a; M.alpha_speed[slot] = 0.0f;
    M.path_x[slot] = x; M.path_y[slot] = y; M.path_speed[slot] = 0.0f;
    M.path_target_id[slot] = 0; M.path_mask[slot] = 0u; M.path_mode[slot] = PATH_NONE;
    M.col_data[slot] = NULL; M.col_count[slot] = 0u; M.col_index[slot] = 0u;
    M.col_interval[slot] = 0.0f; M.col_timer[slot] = 0.0f;
    M.anim[slot] = 0u;
    M.moving_pos[slot] = EMPTY_SLOT;
    M.live[slot] = 1u;
    if (g_sp.blend_mode && (UINT32)slot < g_sp.blend_capacity) {
        if (g_sp.blend_mode[slot] && g_sp.blend_nonzero_count) --g_sp.blend_nonzero_count;
        g_sp.blend_mode[slot] = 0u;
    }
    if (g_sp.clip_id && (UINT32)slot < g_sp.clip_capacity) {
        if (g_sp.clip_id[slot] && g_sp.clip_nonzero_count) --g_sp.clip_nonzero_count;
        g_sp.clip_id[slot] = 0u;
    }
    if (g_sprite_active_tag || g_sprite_tags) {
        if (SpriteEnsureTagsLocked((UINT32)slot + 1u))
            g_sprite_tags[slot] = g_sprite_active_tag;
    }

    M.order_pos[slot] = (int32_t)g_sp.render_used;
    g_sp.render_order[g_sp.render_used++] = (UINT32)slot;
    ++g_sp.render_count;
    ++g_sp.count;
    if (g_sp.z_nonzero_count) {
        g_z_order_dirty = 1;
        g_sp.render_order_identity = 0;
    }
    ++g_tex_meta[tex_id].ref_count;

    if (g_sp.render_order_identity &&
        ((UINT32)slot != g_sp.render_used - 1u ||
         g_sp.render_count != g_sp.render_used))
        g_sp.render_order_identity = 0;

    if (!HashInsert(id, slot)) {
        SlotRelease((UINT32)slot);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    DirtyMark((UINT32)slot);
    g_sp.order_full_dirty = 1;
    g_sp.render_pending = 1;
    return PBE_OK;
}

int Sprite(int32_t id, float x, float y, const wchar_t *path,
           float w, float h, float r, float g, float b, float a)
{
    int32_t tid;
    float rw, rh;
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!path || !path[0] || !FiniteF(x) || !FiniteF(y) ||
        !FiniteF(w) || !FiniteF(h) ||
        !FiniteF(r) || !FiniteF(g) || !FiniteF(b) || !FiniteF(a))
        return PBE_ERR_INVALID_ARG;

    SpriteLock();
    if (HashFindSlot(id) != EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    tid = TexGetOrLoadLocked(path, 1, 0);
    if (tid < 0) {
        LeaveCriticalSection(&g_sp.lock);
        return tid;
    }
    /* Nel frattempo un altro thread puo' aver inserito lo stesso ID. */
    if (HashFindSlot(id) != EMPTY_SLOT) {
        TexReleaseUnusedImplicitLocked((UINT32)tid);
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    if (!ResolveSpriteDims((UINT32)tid, w, h, &rw, &rh)) {
        TexReleaseUnusedImplicitLocked((UINT32)tid);
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    rc = SpriteCreateLocked(id, x, y, (UINT32)tid, rw, rh, r, g, b, a);
    if (rc != PBE_OK) TexReleaseUnusedImplicitLocked((UINT32)tid);
    LeaveCriticalSection(&g_sp.lock);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int SpriteTex(int32_t id, float x, float y, int32_t tex_id,
              float w, float h, float r, float g, float b, float a)
{
    float rw, rh;
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0 || !FiniteF(x) || !FiniteF(y) ||
        !FiniteF(w) || !FiniteF(h) ||
        !FiniteF(r) || !FiniteF(g) || !FiniteF(b) || !FiniteF(a))
        return PBE_ERR_INVALID_ARG;

    SpriteLock();
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (HashFindSlot(id) != EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    if (!ResolveSpriteDims((UINT32)tex_id, w, h, &rw, &rh)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    rc = SpriteCreateLocked(id, x, y, (UINT32)tex_id, rw, rh, r, g, b, a);
    LeaveCriticalSection(&g_sp.lock);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int SpriteRemove(int32_t id)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SlotRelease((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    SpriteNotifyRemoved(&id, 1u);
    (void)Notify(PBE_NOTIFY_MOTION);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteExists(int32_t id)
{
    int found;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_sp.lock);
    found = HashFindSlot(id) != EMPTY_SLOT;
    LeaveCriticalSection(&g_sp.lock);
    return found;
}

static inline int SpriteSlotHitTest(UINT32 slot, float px, float py)
{
    const float x0 = M.x[slot], y0 = M.y[slot];
    const float w = M.w[slot], h = M.h[slot];
    const float rot = M.rotation[slot];
    if (rot == 0.0f) {
        return px >= x0 && px < x0 + w &&
               py >= y0 && py < y0 + h;
    }
    {
        const float hw = 0.5f * w, hh = 0.5f * h;
        const float dx = px - (x0 + hw);
        const float dy = py - (y0 + hh);
        const float cs = cosf(rot), sn = sinf(rot);
        const float lx = dx * cs + dy * sn;
        const float ly = -dx * sn + dy * cs;
        return lx >= -hw && lx < hw && ly >= -hh && ly < hh;
    }
}

int SpriteHitTest(int32_t id, int x, int y)
{
    int hit = 0;
    int32_t slot;
    if (!IsAttached()) return 0;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && M.order_pos[slot] >= 0)
        hit = SpriteSlotHitTest((UINT32)slot, (float)x, (float)y);
    LeaveCriticalSection(&g_sp.lock);
    return hit;
}

int SpriteBounds(int32_t id, float *x, float *y, float *w, float *h)
{
    int32_t slot;
    float sx, sy, sw, sh, rot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!x || !y || !w || !h) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    sx = M.x[slot];
    sy = M.y[slot];
    sw = M.w[slot];
    sh = M.h[slot];
    rot = M.rotation[slot];
    LeaveCriticalSection(&g_sp.lock);
    if (rot == 0.0f) {
        *x = sx;
        *y = sy;
        *w = sw;
        *h = sh;
    } else {
        const float cs = fabsf(cosf(rot));
        const float sn = fabsf(sinf(rot));
        const float bw = sw * cs + sh * sn;
        const float bh = sw * sn + sh * cs;
        *x = (sx + 0.5f * sw) - 0.5f * bw;
        *y = (sy + 0.5f * sh) - 0.5f * bh;
        *w = bw;
        *h = bh;
    }
    return PBE_OK;
}

int SpriteImage(int32_t id, const wchar_t *path)
{
    int32_t slot, tid;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    tid = TexGetOrLoadLocked(path, 1, 0);
    if (tid < 0) {
        LeaveCriticalSection(&g_sp.lock);
        return tid;
    }
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        TexReleaseUnusedImplicitLocked((UINT32)tid);
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (M.tex_id[slot] != (UINT32)tid) {
        UINT32 old_tid = M.tex_id[slot];
        TexRefRelease(old_tid);
        M.tex_id[slot] = (UINT32)tid;
        ++g_tex_meta[tid].ref_count;
        if (M.order_pos[slot] >= 0) DirtyMark((UINT32)slot);
        g_sp.render_pending = 1;
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteSetTex(int32_t id, int32_t tex_id)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (M.tex_id[slot] != (UINT32)tex_id) {
        UINT32 old_tid = M.tex_id[slot];
        TexRefRelease(old_tid);
        M.tex_id[slot] = (UINT32)tex_id;
        ++g_tex_meta[tex_id].ref_count;
        if (M.order_pos[slot] >= 0) DirtyMark((UINT32)slot);
        g_sp.render_pending = 1;
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Normal map per istanza: l'ID texture appartiene allo stesso archivio delle
   texture Sprite, ma deve essere stato caricato esplicitamente come normal map. */
static int SpriteNormalMapValidLocked(UINT32 slot, int32_t normal_tex_id)
{
    UINT32 next;
    (void)slot;
    if (normal_tex_id == -1) return 1;
    if (normal_tex_id < 0) return 0;
    next = (UINT32)normal_tex_id;
    if (next >= g_sp.tex_count || !g_sp.textures[next].live ||
        !g_tex_meta[next].is_normal_map)
        return 0;
    return 1;
}

static int SpriteNormalMapSetLocked(int32_t id, int32_t normal_tex_id, int *changed)
{
    int32_t slot = HashFindSlot(id);
    UINT32 next = PBE_SPRITE_NORMAL_NONE;
    if (slot == EMPTY_SLOT) return 0;
    if (normal_tex_id >= 0) {
        next = (UINT32)normal_tex_id;
        if (!SpriteNormalMapValidLocked((UINT32)slot, normal_tex_id)) return PBE_ERR_INVALID_ARG;
    } else if (normal_tex_id != -1) return PBE_ERR_INVALID_ARG;
    if (M.normal_tex_id[slot] != next) {
        UINT32 old = M.normal_tex_id[slot];
        if (old != PBE_SPRITE_NORMAL_NONE) TexRefRelease(old);
        M.normal_tex_id[slot] = next;
        if (next != PBE_SPRITE_NORMAL_NONE) ++g_tex_meta[next].ref_count;
        if (M.order_pos[slot] >= 0) DirtyMark((UINT32)slot);
        g_sp.render_pending = 1;
        *changed = 1;
    }
    return 1;
}

int SpriteNormalMap(int32_t id, int32_t normal_tex_id)
{
    int changed = 0, rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (normal_tex_id < -1) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    rc = SpriteNormalMapSetLocked(id, normal_tex_id, &changed);
    LeaveCriticalSection(&g_sp.lock);
    if (rc < 0) return rc;
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return rc ? PBE_OK : PBE_ERR_NOT_FOUND;
}

int SpriteNormalMapBatch(const int32_t *ids, uint32_t count,
                         const int32_t *normal_tex_ids)
{
    int changed = 0, applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !ids || !normal_tex_ids) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i)
        if (normal_tex_ids[i] < -1) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot != EMPTY_SLOT && !SpriteNormalMapValidLocked((UINT32)slot, normal_tex_ids[i])) {
            LeaveCriticalSection(&g_sp.lock);
            return PBE_ERR_INVALID_ARG;
        }
    }
    for (uint32_t i = 0; i < count; ++i) {
        int rc = SpriteNormalMapSetLocked(ids[i], normal_tex_ids[i], &changed);
        if (rc < 0) { LeaveCriticalSection(&g_sp.lock); return rc; }
        applied += rc;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteNormalMapRange(int32_t first_id, uint32_t count, int32_t normal_tex_id)
{
    int changed = 0, applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || normal_tex_id < -1 ||
        (int64_t)first_id + (int64_t)count - 1 > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot((int32_t)((int64_t)first_id + i));
        if (slot != EMPTY_SLOT && !SpriteNormalMapValidLocked((UINT32)slot, normal_tex_id)) {
            LeaveCriticalSection(&g_sp.lock);
            return PBE_ERR_INVALID_ARG;
        }
    }
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = (int32_t)((int64_t)first_id + i);
        int rc = SpriteNormalMapSetLocked(id, normal_tex_id, &changed);
        if (rc < 0) { LeaveCriticalSection(&g_sp.lock); return rc; }
        applied += rc;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

static int SpriteHideSlotLocked(UINT32 slot);
static int SpriteShowSlotLocked(UINT32 slot);

int SpriteHide(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    changed = SpriteHideSlotLocked((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteShow(int32_t id)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (M.order_pos[slot] != HIDDEN_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_OK;
    }
    if (!SpriteShowSlotLocked((UINT32)slot)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Hide/Show di gruppo (anche per le GIF, che sono Sprite): un solo lock e
   una sola notifica. Ritorna quanti ID esistono; PBE_ERR_OUT_OF_MEMORY se un
   Show non trova spazio (i precedenti restano applicati). */
static int SpriteVisibilityBatch(const int32_t *ids, UINT32 count, int show)
{
    int applied = 0, changed = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (UINT32 i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        ++applied;
        if (show) {
            if (M.order_pos[slot] != HIDDEN_SLOT) continue;
            if (!SpriteShowSlotLocked((UINT32)slot)) { rc = PBE_ERR_OUT_OF_MEMORY; break; }
            changed = 1;
        } else {
            changed |= SpriteHideSlotLocked((UINT32)slot);
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

int SpriteHideBatch(const int32_t *ids, UINT32 count) { return SpriteVisibilityBatch(ids, count, 0); }
int SpriteShowBatch(const int32_t *ids, UINT32 count) { return SpriteVisibilityBatch(ids, count, 1); }

static int UpdateFields(int32_t id, UINT32 mask, UINT32 valid, const float *values,
                        UINT32 n, int kind) /* 0=xy, 1=wh, 2=rgba */
{
    int32_t slot;
    int changed = 0, visual = 0, fade_cancelled = 0;
    float *fields[4];
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~valid)) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < n; ++i) {
        if (mask & (1u << i)) {
            if (!FiniteF(values[i])) return PBE_ERR_INVALID_ARG;
            if (kind == 1 && values[i] < 0.0f) return PBE_ERR_INVALID_ARG;
        }
    }
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (kind == 2)      { fields[0] = M.r; fields[1] = M.g; fields[2] = M.b; fields[3] = M.a; }
    else if (kind == 1) { fields[0] = M.w; fields[1] = M.h; fields[2] = fields[3] = NULL; }
    else                { fields[0] = M.x; fields[1] = M.y; fields[2] = fields[3] = NULL; }

    for (UINT32 i = 0; i < n; ++i) {
        if ((mask & (1u << i)) && fields[i][slot] != values[i]) {
            fields[i][slot] = values[i];
            changed = 1;
        }
    }
    if (kind == 2 && (mask & COLOR_A) && M.alpha_speed[slot] != 0.0f) {
        M.alpha_speed[slot] = 0.0f;
        (void)AnimSync((UINT32)slot);
        fade_cancelled = 1;
    }
    if (changed) {
        if (kind == 2)
            M.rgba8[slot] = SpritePackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
            visual = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteMove(int32_t id, UINT32 mask, float x, float y)
{
    const float v[2] = {x, y};
    return UpdateFields(id, mask, MOVE_X | MOVE_Y, v, 2u, 0);
}

int SpriteSize(int32_t id, UINT32 mask, float w, float h)
{
    const float v[2] = {w, h};
    return UpdateFields(id, mask, SIZE_W | SIZE_H, v, 2u, 1);
}

int SpriteScale(int32_t id, float sx, float sy)
{
    int32_t slot;
    float ox, oy, ow, oh, nw, nh, nx, ny;
    int visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(sx) || !(sx > 0.0f) || !FiniteF(sy) || !(sy > 0.0f))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    ox = M.x[slot]; oy = M.y[slot];
    ow = M.w[slot]; oh = M.h[slot];
    nw = ow * sx; nh = oh * sy;
    if (!FiniteF(nw) || nw < 0.0f || !FiniteF(nh) || nh < 0.0f) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    nx = (ox + 0.5f * ow) - 0.5f * nw;
    ny = (oy + 0.5f * oh) - 0.5f * nh;
    if (nx != ox || ny != oy || nw != ow || nh != oh) {
        M.x[slot] = nx; M.y[slot] = ny;
        M.w[slot] = nw; M.h[slot] = nh;
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
            visual = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteRotation(int32_t id, float degrees)
{
    int32_t slot;
    float radians;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(degrees)) return PBE_ERR_INVALID_ARG;
    radians = fmodf(degrees, 360.0f) * 0.01745329251994329577f;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (M.rotation[slot] != radians) {
        M.rotation[slot] = radians;
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteRotationBatch(const int32_t *ids, UINT32 count,
                        const float *degrees, UINT32 ndegrees)
{
    UINT32 i, k = 0u, applied = 0u;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !degrees || !ndegrees || count > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    for (i = 0; i < ndegrees; ++i)
        if (!FiniteF(degrees[i])) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot != EMPTY_SLOT) {
            float radians = fmodf(degrees[k], 360.0f) *
                            0.01745329251994329577f;
            ++applied;
            if (M.rotation[slot] != radians) {
                M.rotation[slot] = radians;
                if (M.order_pos[slot] >= 0) DirtyMark((UINT32)slot);
                changed = 1;
            }
        }
        if (++k == ndegrees) k = 0u;
    }
    if (changed) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return (int)applied;
}

int SpriteZ(int32_t id, int32_t z)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (M.z_index[slot] != z) {
        if (!M.z_index[slot] && z) ++g_sp.z_nonzero_count;
        else if (M.z_index[slot] && !z) --g_sp.z_nonzero_count;
        M.z_index[slot] = z;
        if (g_z_order_dirty) SpriteZSortLocked();
        SpriteZRepositionLocked((UINT32)slot);
        if (M.order_pos[slot] >= 0) g_sp.render_pending = 1;
        changed = 1;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteZBatch(const int32_t *ids, UINT32 count,
                 const int32_t *z_values, UINT32 nz)
{
    UINT32 i, k = 0u, applied = 0u;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !z_values || !nz || count > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot != EMPTY_SLOT) {
            int32_t old_z = M.z_index[slot], new_z = z_values[k];
            ++applied;
            if (old_z != new_z) {
                if (!old_z && new_z) ++g_sp.z_nonzero_count;
                else if (old_z && !new_z) --g_sp.z_nonzero_count;
                M.z_index[slot] = new_z;
                changed = 1;
            }
        }
        if (++k == nz) k = 0u;
    }
    if (changed || g_z_order_dirty) SpriteZSortLocked();
    if (changed) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return (int)applied;
}

int SpriteColor(int32_t id, UINT32 mask, float r, float g, float b, float a)
{
    const float v[4] = {r, g, b, a};
    return UpdateFields(id, mask, COLOR_R | COLOR_G | COLOR_B | COLOR_A, v, 4u, 2);
}

int SpriteTransparency(int32_t id, float alpha)
{
    int32_t slot;
    int changed, motion_changed, visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!(alpha >= 0.0f && alpha <= 1.0f)) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    changed = M.a[slot] != alpha;
    motion_changed = M.alpha_speed[slot] != 0.0f;
    M.a[slot] = alpha;
    M.alpha_target[slot] = alpha;
    M.alpha_speed[slot] = 0.0f;
    if (motion_changed) (void)AnimSync((UINT32)slot);
    if (changed) {
        M.rgba8[slot] = SpritePackRGBA8(M.r[slot], M.g[slot], M.b[slot], M.a[slot]);
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
            visual = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (motion_changed) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteTransparencyTo(int32_t id, float alpha, float speed)
{
    int32_t slot;
    AnimSnap old;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!(alpha >= 0.0f && alpha <= 1.0f) || !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    SnapSave(&old, (UINT32)slot);
    M.alpha_target[slot] = alpha;
    M.alpha_speed[slot] = M.a[slot] == alpha ? 0.0f : speed;
    if (g_anim_ext.count && M.a[slot] != alpha)
        (void)PbeAnimExtBeginAlphaLocked(&g_anim_ext, id, M.a[slot], alpha, speed);
    changed = M.alpha_speed[slot] != old.alpha_speed || old.alpha_target != alpha;
    return MotionCommit(id, (UINT32)slot, &old, changed);
}

int SpriteFlags(int32_t id, UINT32 mask, UINT32 flags)
{
    int32_t slot;
    uint32_t next;
    int visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~SPRITE_FLAGS_MASK) || (flags & ~SPRITE_FLAGS_MASK))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    next = (M.flags[slot] & ~mask) | (flags & mask);
    if (next != M.flags[slot]) {
        uint32_t old_wrap = M.flags[slot] & PBE_SPRITE_WRAP;
        uint32_t new_wrap = next & PBE_SPRITE_WRAP;
        M.flags[slot] = next;
        if (old_wrap != new_wrap) {
            SpriteWrapUv *wuv = WrapUvFindLocked(id);
            float u0 = 0.0f, v0 = 0.0f, u1 = 1.0f, v1 = 1.0f;
            if (wuv) {
                u0 = wuv->u0; v0 = wuv->v0; u1 = wuv->u1; v1 = wuv->v1;
            } else if (old_wrap) {
                u0 = (float)(M.uv0[slot] & 0xFFFFu) * (64.0f / 65535.0f) - 32.0f;
                v0 = (float)(M.uv0[slot] >> 16) * (64.0f / 65535.0f) - 32.0f;
                u1 = (float)(M.uv1[slot] & 0xFFFFu) * (64.0f / 65535.0f) - 32.0f;
                v1 = (float)(M.uv1[slot] >> 16) * (64.0f / 65535.0f) - 32.0f;
            } else {
                u0 = (float)(M.uv0[slot] & 0xFFFFu) * (1.0f / 65535.0f);
                v0 = (float)(M.uv0[slot] >> 16) * (1.0f / 65535.0f);
                u1 = (float)(M.uv1[slot] & 0xFFFFu) * (1.0f / 65535.0f);
                v1 = (float)(M.uv1[slot] >> 16) * (1.0f / 65535.0f);
            }
            if (new_wrap) {
                M.uv0[slot] = PackUVPairWrap(u0, v0);
                M.uv1[slot] = PackUVPairWrap(u1, v1);
            } else {
                M.uv0[slot] = PackUVPair(u0, v0);
                M.uv1[slot] = PackUVPair(u1, v1);
            }
        }
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
            visual = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteUv(int32_t id, float u0, float v0, float u1, float v1)
{
    int32_t slot;
    uint32_t p0, p1;
    int visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(u0) || !isfinite(v0) || !isfinite(u1) || !isfinite(v1))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (M.flags[slot] & PBE_SPRITE_WRAP) {
        if (u0 < -32.0f || u0 > 32.0f || v0 < -32.0f || v0 > 32.0f ||
            u1 < -32.0f || u1 > 32.0f || v1 < -32.0f || v1 > 32.0f) {
            LeaveCriticalSection(&g_sp.lock);
            return PBE_ERR_INVALID_ARG;
        }
        SpriteWrapUv *wuv = WrapUvEnsureLocked(id);
        if (wuv) { wuv->u0 = u0; wuv->v0 = v0; wuv->u1 = u1; wuv->v1 = v1; }
        p0 = PackUVPairWrap(u0, v0);
        p1 = PackUVPairWrap(u1, v1);
    } else {
        if (!(u0 >= 0.0f && u0 <= 1.0f) || !(v0 >= 0.0f && v0 <= 1.0f) ||
            !(u1 >= 0.0f && u1 <= 1.0f) || !(v1 >= 0.0f && v1 <= 1.0f)) {
            LeaveCriticalSection(&g_sp.lock);
            return PBE_ERR_INVALID_ARG;
        }
        SpriteWrapUv *wuv = WrapUvFindLocked(id);
        if (wuv) { wuv->u0 = u0; wuv->v0 = v0; wuv->u1 = u1; wuv->v1 = v1; }
        p0 = PackUVPair(u0, v0);
        p1 = PackUVPair(u1, v1);
    }
    if (M.uv0[slot] != p0 || M.uv1[slot] != p1) {
        M.uv0[slot] = p0;
        M.uv1[slot] = p1;
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
            visual = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteCrop(int32_t id, float px, float py, float pw, float ph)
{
    int32_t slot;
    uint32_t p0, p1;
    UINT32 tid;
    float tw, th;
    int visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(px) || !FiniteF(py) || !FiniteF(pw) || !FiniteF(ph))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    tid = M.tex_id[slot];
    if (tid >= g_sp.tex_count || !g_sp.textures[tid].live) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    tw = (float)g_sp.textures[tid].width;
    th = (float)g_sp.textures[tid].height;
    if (pw == PBE_SPRITE_AUTO_SIZE || ph == PBE_SPRITE_AUTO_SIZE) {
        p0 = 0u;
        p1 = SPRITE_UV_FULL;
    } else {
        if (px < 0.0f || py < 0.0f || pw <= 0.0f || ph <= 0.0f ||
            px + pw > tw + 0.001f || py + ph > th + 0.001f) {
            LeaveCriticalSection(&g_sp.lock);
            return PBE_ERR_INVALID_ARG;
        }
        p0 = PackUVPair(px / tw, py / th);
        p1 = PackUVPair((px + pw) / tw, (py + ph) / th);
    }
    if (M.uv0[slot] != p0 || M.uv1[slot] != p1) {
        M.uv0[slot] = p0;
        M.uv1[slot] = p1;
        if (M.order_pos[slot] >= 0) {
            DirtyMark((UINT32)slot);
            g_sp.render_pending = 1;
            visual = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteMoving(int32_t id, UINT32 mask, float speed)
{
    int32_t slot;
    AnimSnap old;
    float base_vx, base_vy, nvx, nvy;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY)) ||
        ((mask & (MOVE_X_ONLY | MOVE_Y_ONLY)) && mask != MOVE_X_ONLY && mask != MOVE_Y_ONLY) ||
        !(speed <= FLT_MAX && speed >= -FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    SnapSave(&old, (UINT32)slot);
    base_vx = M.path_mode[slot] == PATH_NONE ? old.vx : 0.0f;
    base_vy = M.path_mode[slot] == PATH_NONE ? old.vy : 0.0f;
    M.path_mode[slot] = PATH_NONE;
    M.path_speed[slot] = 0.0f; M.path_target_id[slot] = 0; M.path_mask[slot] = 0u;
    if (mask == MOVE_X_ONLY)      { nvx = speed; nvy = 0.0f; }
    else if (mask == MOVE_Y_ONLY) { nvx = 0.0f;  nvy = speed; }
    else {
        nvx = (mask & MOVE_X) ? speed : base_vx;
        nvy = (mask & MOVE_Y) ? speed : base_vy;
    }
    changed = nvx != old.vx || nvy != old.vy;
    M.vx[slot] = nvx; M.vy[slot] = nvy;
    return MotionCommit(id, (UINT32)slot, &old, changed && (nvx != 0.0f || nvy != 0.0f));
}

int SpriteStop(int32_t id, UINT32 mask)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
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
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int SpriteMovingStop(int32_t id, UINT32 mask) { return SpriteStop(id, mask); }

static int SpritePathSet(int32_t id, int32_t target_id, UINT32 mask, float speed, uint8_t mode)
{
    int32_t slot, target_slot;
    int ax, ay, only;
    AnimSnap old;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (id == target_id || !MoveMaskAxes(mask, &ax, &ay, &only) ||
        !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    target_slot = HashFindSlot(target_id);
    if (slot == EMPTY_SLOT || target_slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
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

int SpriteGoTo(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return SpritePathSet(id, target_id, mask, speed, PATH_GOTO);
}

int SpriteFollow(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return SpritePathSet(id, target_id, mask, speed, PATH_FOLLOW);
}

int SpritePathStop(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    changed = M.path_mode[slot] != PATH_NONE || M.vx[slot] != 0.0f || M.vy[slot] != 0.0f;
    M.path_mode[slot] = PATH_NONE;
    M.path_target_id[slot] = 0; M.path_speed[slot] = 0.0f; M.path_mask[slot] = 0u;
    M.vx[slot] = M.vy[slot] = 0.0f;
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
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

int SpriteRandomMove(int32_t id, UINT32 mask, float speed)
{
    int32_t slot;
    int ax, ay, only;
    float vx, vy;
    AnimSnap old;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!MoveMaskAxes(mask, &ax, &ay, &only) || !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    RandomDirVel(RandomNext(), ax, ay, only, speed, &vx, &vy);
    SnapSave(&old, (UINT32)slot);
    M.path_mode[slot] = PATH_NONE;
    M.path_target_id[slot] = 0; M.path_speed[slot] = 0.0f; M.path_mask[slot] = 0u;
    M.vx[slot] = vx; M.vy[slot] = vy;
    return MotionCommit(id, (UINT32)slot, &old, 1);
}

int SpriteSizing(int32_t id, UINT32 mask, float sw, float sh)
{
    int32_t slot;
    AnimSnap old;
    float nsw, nsh;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H)) ||
        ((mask & SIZE_W) && !FiniteF(sw)) ||
        ((mask & SIZE_H) && !FiniteF(sh)))
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    SnapSave(&old, (UINT32)slot);
    nsw = (mask & SIZE_W) ? sw : old.sw;
    nsh = (mask & SIZE_H) ? sh : old.sh;
    changed = nsw != old.sw || nsh != old.sh;
    M.sw[slot] = nsw; M.sh[slot] = nsh;
    return MotionCommit(id, (UINT32)slot, &old, changed && (nsw != 0.0f || nsh != 0.0f));
}

int SpriteSizingStop(int32_t id, UINT32 mask)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (mask & SIZE_W) { changed |= M.sw[slot] != 0.0f; M.sw[slot] = 0.0f; }
    if (mask & SIZE_H) { changed |= M.sh[slot] != 0.0f; M.sh[slot] = 0.0f; }
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int SpriteColoring(int32_t id, float interval, const float *colors, UINT32 count)
{
    int32_t slot;
    float *copy = NULL;
    size_t bytes;
    int ok, visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!colors || !count || !(interval > 0.0f && interval <= FLT_MAX) ||
        !CheckedMulSize((size_t)count, 4u * sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    for (size_t i = 0; i < (size_t)count * 4u; ++i)
        if (!FiniteF(colors[i])) return PBE_ERR_INVALID_ARG;
    if (count > 1u) {
        copy = (float *)malloc(bytes);
        if (!copy) return PBE_ERR_OUT_OF_MEMORY;
        memcpy(copy, colors, bytes);
    }
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); free(copy); return PBE_ERR_NOT_FOUND; }
    ColoringClear((UINT32)slot);
    M.r[slot] = colors[0]; M.g[slot] = colors[1];
    M.b[slot] = colors[2]; M.a[slot] = colors[3];
    M.rgba8[slot] = SpritePackRGBA8(colors[0], colors[1], colors[2], colors[3]);
    if (M.order_pos[slot] >= 0) {
        DirtyMark((UINT32)slot);
        g_sp.render_pending = 1;
        visual = 1;
    }
    if (copy) {
        M.col_data[slot] = copy;
        M.col_count[slot] = count;
        M.col_interval[slot] = interval;
    }
    ok = AnimSync((UINT32)slot);
    if (!ok) ColoringClear((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    if (!ok) return PBE_ERR_OUT_OF_MEMORY;
    if (!Notify(PBE_NOTIFY_MOTION)) {
        SpriteLock();
        slot = HashFindSlot(id);
        if (slot != EMPTY_SLOT) { ColoringClear((UINT32)slot); (void)AnimSync((UINT32)slot); }
        LeaveCriticalSection(&g_sp.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteColoringStop(int32_t id)
{
    int32_t slot;
    int was;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    was = M.col_data[slot] != NULL;
    ColoringClear((UINT32)slot);
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_sp.lock);
    if (was) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

/* Versioni batch di tutte le funzioni Sprite (stessa unita' di compilazione). */
#include "pbe_sprite_batch.inc"

int PbeSpriteSnapshotBatch(const int32_t *ids, UINT32 count,
                           float *xywh, uint8_t *state)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !xywh || !state)) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (UINT32 i = 0; i < count; ++i) {
        const int32_t slot = HashFindSlot(ids[i]);
        float x = 0.0f, y = 0.0f, w = 0.0f, h = 0.0f;
        state[i] = 0u;
        if (slot != EMPTY_SLOT) {
            x = M.x[slot];
            y = M.y[slot];
            w = M.w[slot];
            h = M.h[slot];
            if (w < 0.0f) { x += w; w = -w; }
            if (h < 0.0f) { y += h; h = -h; }
            state[i] = (uint8_t)(1u | (M.order_pos[slot] >= 0 ? 2u : 0u));
        }
        xywh[i * 4u] = x;
        xywh[i * 4u + 1u] = y;
        xywh[i * 4u + 2u] = w;
        xywh[i * 4u + 3u] = h;
    }
    LeaveCriticalSection(&g_sp.lock);
    return (int)count;
}

int PbeSpriteSnapshotRotationBatch(const int32_t *ids, UINT32 count, float *rotation)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !rotation)) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (UINT32 i = 0u; i < count; ++i) {
        const int32_t slot = HashFindSlot(ids[i]);
        rotation[i] = slot == EMPTY_SLOT ? 0.0f : M.rotation[slot];
    }
    LeaveCriticalSection(&g_sp.lock);
    return (int)count;
}

int PbeSpriteAlphaOutlineCopy(int32_t id, UINT32 threshold, float *xy,
                              UINT32 xy_capacity, UINT32 *contour_counts,
                              UINT32 contour_capacity, UINT32 *vertex_count,
                              UINT32 *contour_count)
{
    int32_t slot;
    int rc;
    SpriteAlphaOutline *outline;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!vertex_count || !contour_count || !threshold || threshold > 255u)
        return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    rc = AlphaOutlineGetLocked((UINT32)slot, threshold);
    if (rc != PBE_OK) {
        LeaveCriticalSection(&g_sp.lock);
        return rc;
    }
    outline = &g_alpha_outlines[(UINT32)slot];
    *vertex_count = outline->vertex_count;
    *contour_count = outline->contour_count;
    if ((outline->vertex_count && (!xy || xy_capacity < outline->vertex_count)) ||
        (outline->contour_count &&
         (!contour_counts || contour_capacity < outline->contour_count))) {
        LeaveCriticalSection(&g_sp.lock);
        return SPRITE_ALPHA_BUFFER_SMALL;
    }
    if (outline->vertex_count)
        memcpy(xy, outline->xy, (size_t)outline->vertex_count * 2u * sizeof(float));
    if (outline->contour_count)
        memcpy(contour_counts, outline->contour_counts,
               (size_t)outline->contour_count * sizeof(UINT32));
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

static int SpritePolyOverlapsBox(const float *poly_xy, int poly_n,
                                 float bx0, float by0, float bx1, float by1)
{
    float clipped[32];
    return PbeClipPolyToBox(poly_xy, poly_n, bx0, by0, bx1, by1, clipped, 16) >= 3;
}

int PbeSpriteIntersectsTriangles(int32_t id, UINT32 threshold,
                                 const float *tri_xy, UINT32 tri_count)
{
    int hit = 0;
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!threshold || threshold > 255u || (tri_count && !tri_xy))
        return PBE_ERR_INVALID_ARG;
    if (!tri_count) return 0;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && M.order_pos[slot] >= 0 &&
        M.w[slot] != 0.0f && M.h[slot] != 0.0f && M.a[slot] > 0.0f) {
        const UINT32 tex_id = M.tex_id[slot];
        if (tex_id < g_sp.tex_count && g_sp.textures[tex_id].live) {
            const PbeSpriteTexCpu *tex = &g_sp.textures[tex_id];
            const float need_f = (float)threshold / M.a[slot];
            if (need_f <= 255.0f && tex->width && tex->height) {
                const UINT32 eff_thresh = (UINT32)ceilf(need_f);
                const float w = M.w[slot], h = M.h[slot];
                const float cx = M.x[slot] + 0.5f * w;
                const float cy = M.y[slot] + 0.5f * h;
                const float rot = M.rotation[slot];
                const float cs = cosf(rot), sn = sinf(rot);
                const UINT32 flags = M.flags[slot];
                const float u0 = (float)(M.uv0[slot] & 0xFFFFu) * (1.0f / 65535.0f);
                const float v0 = (float)(M.uv0[slot] >> 16) * (1.0f / 65535.0f);
                const float u1 = (float)(M.uv1[slot] & 0xFFFFu) * (1.0f / 65535.0f);
                const float v1 = (float)(M.uv1[slot] >> 16) * (1.0f / 65535.0f);
                const float du = u1 - u0, dv = v1 - v0;
                const float fw = (float)tex->width, fh = (float)tex->height;

                for (UINT32 t = 0u; t < tri_count && !hit; ++t) {
                    const float *src = tri_xy + (size_t)t * 6u;
                    float local_tri[6];
                    float clipped[32];
                    for (int k = 0; k < 3; ++k) {
                        const float dx = src[2 * k] - cx;
                        const float dy = src[2 * k + 1] - cy;
                        const float lx = dx * cs + dy * sn;
                        const float ly = -dx * sn + dy * cs;
                        float ux = lx / w + 0.5f;
                        float uy = ly / h + 0.5f;
                        if (flags & PBE_SPRITE_FLIP_X) ux = 1.0f - ux;
                        if (flags & PBE_SPRITE_FLIP_Y) uy = 1.0f - uy;
                        local_tri[2 * k] = ux;
                        local_tri[2 * k + 1] = uy;
                    }
                    const int nv = PbeClipPolyToBox(
                        local_tri, 3, 0.0f, 0.0f, 1.0f, 1.0f, clipped, 16);
                    if (nv < 3) continue;
                    if (!tex->has_alpha || !tex->alpha) {
                        hit = 1;
                        break;
                    }
                    float px_poly[32];
                    float pmin_x = FLT_MAX, pmin_y = FLT_MAX;
                    float pmax_x = -FLT_MAX, pmax_y = -FLT_MAX;
                    for (int v = 0; v < nv; ++v) {
                        const float px = (u0 + du * clipped[2 * v]) * fw;
                        const float py = (v0 + dv * clipped[2 * v + 1]) * fh;
                        px_poly[2 * v] = px;
                        px_poly[2 * v + 1] = py;
                        if (px < pmin_x) pmin_x = px;
                        if (py < pmin_y) pmin_y = py;
                        if (px > pmax_x) pmax_x = px;
                        if (py > pmax_y) pmax_y = py;
                    }
                    int tx0 = (int)floorf(pmin_x), ty0 = (int)floorf(pmin_y);
                    int tx1 = (int)floorf(pmax_x), ty1 = (int)floorf(pmax_y);
                    if (tx0 < 0) tx0 = 0;
                    if (ty0 < 0) ty0 = 0;
                    if (tx1 >= (int)tex->width) tx1 = (int)tex->width - 1;
                    if (ty1 >= (int)tex->height) ty1 = (int)tex->height - 1;
                    for (int ty = ty0; ty <= ty1 && !hit; ++ty) {
                        const uint8_t *row = tex->alpha + (size_t)ty * tex->width;
                        for (int tx = tx0; tx <= tx1 && !hit; ++tx) {
                            if ((UINT32)row[tx] < eff_thresh) continue;
                            if (SpritePolyOverlapsBox(px_poly, nv,
                                    (float)tx, (float)ty,
                                    (float)(tx + 1), (float)(ty + 1)))
                                hit = 1;
                        }
                    }
                }
            }
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    return hit;
}


/* ------------------------------------------------------------------------- */
/* Collisioni Sprite (anche GIF: ogni GIF e' uno Sprite)                      */
/* Stesse funzioni, stessi argomenti e stessa semantica di Rect.              */
/* ------------------------------------------------------------------------- */
typedef struct ColSaved { float r, g, b, a; uint8_t visible; } ColSaved;

#define COL_SCENE_LOCK()   SpriteLock()
#define COL_SCENE_UNLOCK() LeaveCriticalSection(&g_sp.lock)
#define COL_ATTACHED()     IsAttached()

static int32_t ColHostFind(int32_t id) { return HashFindSlot(id); }

static void ColHostBounds(UINT32 slot, float b[4])
{
    float x = M.x[slot], y = M.y[slot], w = M.w[slot], h = M.h[slot];
    if (w < 0.0f) { x += w; w = -w; }
    if (h < 0.0f) { y += h; h = -h; }
    b[0] = x; b[1] = y; b[2] = w; b[3] = h;
}

static void ColHostShift(UINT32 slot, float dx, float dy)
{
    M.x[slot] += dx;
    M.y[slot] += dy;
    if (M.order_pos[slot] >= 0) DirtyMark(slot);
    g_sp.render_pending = 1;
}

static void ColHostVelocity(UINT32 slot, float *vx, float *vy)
{
    *vx = M.vx[slot]; *vy = M.vy[slot];
}

static void ColHostStopAxes(UINT32 slot, int stop_x, int stop_y)
{
    if (stop_x) M.vx[slot] = 0.0f;
    if (stop_y) M.vy[slot] = 0.0f;
    (void)AnimSync(slot);
}

static int SpriteHideSlotLocked(UINT32 slot)
{
    int32_t pos = M.order_pos[slot];
    if (pos < 0 || (UINT32)pos >= g_sp.render_used) return 0;
    g_sp.render_order[pos] = INVALID_SLOT;
    M.order_pos[slot] = HIDDEN_SLOT;
    DirtyClearSlot(slot);
    --g_sp.render_count;
    g_sp.order_full_dirty = 1;
    g_sp.render_order_identity = 0;
    g_sp.render_pending = 1;
    return 1;
}

static int SpriteShowSlotLocked(UINT32 slot)
{
    if (M.order_pos[slot] != HIDDEN_SLOT) return 0;
    /* Compattazione ammortizzata (vedi RenderShowRectLocked in pbe_rect.c). */
    if (g_sp.render_used - g_sp.render_count > (g_sp.render_count >> 1) + 64u)
        RenderCompactOrder();
    if (!RenderEnsureCapacity(g_sp.render_used + 1u)) return 0;
    M.order_pos[slot] = (int32_t)g_sp.render_used;
    g_sp.render_order[g_sp.render_used++] = slot;
    ++g_sp.render_count;
    if (g_sp.z_nonzero_count) g_z_order_dirty = 1;
    DirtyMark(slot);
    g_sp.order_full_dirty = 1;
    g_sp.render_order_identity = 0;
    g_sp.render_pending = 1;
    return 1;
}

static void ColHostSave(UINT32 slot, ColSaved *s)
{
    s->r = M.r[slot]; s->g = M.g[slot]; s->b = M.b[slot]; s->a = M.a[slot];
    s->visible = (uint8_t)(M.order_pos[slot] >= 0);
}

static void SpriteSetColorSlot(UINT32 slot, float r, float g, float b, float a)
{
    M.r[slot] = r; M.g[slot] = g; M.b[slot] = b; M.a[slot] = a;
    M.rgba8[slot] = SpritePackRGBA8(r, g, b, a);
    if (M.order_pos[slot] >= 0) DirtyMark(slot);
    g_sp.render_pending = 1;
}

static int ColHostApply(UINT32 slot, int debug, const float rgba[4])
{
    if (!debug) return SpriteHideSlotLocked(slot);
    SpriteSetColorSlot(slot, rgba[0], rgba[1], rgba[2], rgba[3]);
    (void)SpriteShowSlotLocked(slot);
    return 1;
}

static int ColHostRestore(UINT32 slot, const ColSaved *s)
{
    SpriteSetColorSlot(slot, s->r, s->g, s->b, s->a);
    if (s->visible) (void)SpriteShowSlotLocked(slot);
    else (void)SpriteHideSlotLocked(slot);
    return 1;
}

static void ColHostWake(void) { (void)Notify(PBE_NOTIFY_WAKE); }

#include "pbe_collide.inc"

void PbeSpriteSetWindow(HWND window)
{
    InterlockedExchangePointer((PVOID volatile *)&g_col_window, window);
}

/* Chiamata dal renderer prima di ogni frame: copre gli spostamenti diretti
   (Move, Size, batch, dati) anche a scena ferma. */
void PbeSpriteColliderStep(void) { ColCheck(); }

int SpriteCollider(int32_t id, int32_t collider_id, UINT32 debug,
                   float r, float g, float b, float a, ColPairFn callback)
{ return ColPairOne(id, collider_id, debug, r, g, b, a, callback, 0u); }

int SpriteColliderStatic(int32_t id, int32_t collider_id, UINT32 debug,
                         float r, float g, float b, float a, ColPairFn callback)
{ return ColPairOne(id, collider_id, debug, r, g, b, a, callback, 1u); }

int SpriteColliderStop(int32_t id, int32_t collider_id)
{
    int rc = ColPairStopBatch(&id, &collider_id, 1u);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}

int SpriteWindowCollider(int32_t id, HWND window, ColWindowFn callback)
{
    int rc = ColWindowBatch(&id, 1u, window, callback, NULL);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}

int SpriteWindowColliderStop(int32_t id)
{
    int rc = ColWindowStopBatch(&id, 1u);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}

int SpriteWindowEdgeContact(int32_t id) { return ColBoundsOne(id, 0); }
int SpriteWindowOutOfBounds(int32_t id) { return ColBoundsOne(id, 1); }

int SpriteColliderBatch(const int32_t *ids, const int32_t *collider_ids, UINT32 count,
                        UINT32 debug, float r, float g, float b, float a, ColPairFn callback, uint8_t *applied)
{ return ColPairBatch(ids, collider_ids, count, debug, r, g, b, a, callback, 0u, applied); }

int SpriteColliderStaticBatch(const int32_t *ids, const int32_t *collider_ids, UINT32 count,
                              UINT32 debug, float r, float g, float b, float a, ColPairFn callback, uint8_t *applied)
{ return ColPairBatch(ids, collider_ids, count, debug, r, g, b, a, callback, 1u, applied); }

int SpriteColliderStopBatch(const int32_t *ids, const int32_t *collider_ids, UINT32 count)
{ return ColPairStopBatch(ids, collider_ids, count); }

int SpriteWindowColliderBatch(const int32_t *ids, UINT32 count, HWND window, ColWindowFn callback,
                      uint8_t *applied)
{ return ColWindowBatch(ids, count, window, callback, applied); }

int SpriteCollisionMask(int32_t id, uint32_t layer, uint32_t mask)
{ return ColMaskSetOne(id, layer, mask); }
int SpriteCollisionMaskBatch(const int32_t *ids, uint32_t count, const uint32_t *layers, const uint32_t *masks)
{ return ColMaskSetBatch(ids, count, layers, masks); }
int SpriteGetCollisionMask(int32_t id, uint32_t *out_layer, uint32_t *out_mask)
{ return ColMaskGetOne(id, out_layer, out_mask); }

int SpriteWindowColliderStopBatch(const int32_t *ids, UINT32 count)
{ return ColWindowStopBatch(ids, count); }

int SpriteWindowEdgeContactBatch(const int32_t *ids, UINT32 count, int32_t *out)
{ return ColBoundsBatch(ids, count, out, 0); }

int SpriteWindowOutOfBoundsBatch(const int32_t *ids, UINT32 count, int32_t *out)
{ return ColBoundsBatch(ids, count, out, 1); }

static int SpriteExtrudeValid(float height, float lean_x, float shade_front,
                              float shade_side, float bevel)
{
    return isfinite(height) && height >= 0.0f &&
           isfinite(lean_x) &&
           isfinite(shade_front) && shade_front >= 0.0f && shade_front <= 2.0f &&
           isfinite(shade_side) && shade_side >= 0.0f && shade_side <= 2.0f &&
           isfinite(bevel) && bevel >= 0.0f && bevel <= 1.0f;
}

static int SpriteEnsureExtrudeCapacityLocked(UINT32 need)
{
    UINT32 cap = need > g_capacity ? need : g_capacity;
    if (!cap) return 1;
    if (g_sp.extrude && g_sp.extrude_capacity >= cap) return 1;
    PbeExtrude *ne = (PbeExtrude *)calloc(cap, sizeof(PbeExtrude));
    if (!ne) return 0;
    if (g_sp.extrude && g_sp.used) {
        UINT32 cp = g_sp.used < g_sp.extrude_capacity ? g_sp.used : g_sp.extrude_capacity;
        memcpy(ne, g_sp.extrude, (size_t)cp * sizeof(PbeExtrude));
    }
    free(g_sp.extrude);
    g_sp.extrude = ne;
    g_sp.extrude_capacity = cap;
    g_sp.extrude_dirty = 1;
    return 1;
}

static int SpriteExtrudeSetLocked(int32_t id, float height, float lean_x,
                                  float shade_front, float shade_side, float bevel,
                                  int *changed)
{
    int32_t slot = HashFindSlot(id);
    int was_active, now_active;
    if (slot == EMPTY_SLOT) return 0;
    if (height <= 0.0f) {
        if (!g_sp.extrude || (UINT32)slot >= g_sp.extrude_capacity) return 1;
        was_active = g_sp.extrude[slot].height > 0.0f;
        if (was_active) {
            memset(&g_sp.extrude[slot], 0, sizeof(PbeExtrude));
            if (g_sp.extrude_count) --g_sp.extrude_count;
            g_sp.extrude_dirty = 1;
            g_sp.render_pending = 1;
            *changed = 1;
        }
        return 1;
    }
    if (!SpriteEnsureExtrudeCapacityLocked((UINT32)slot + 1u)) return -1;
    {
        PbeExtrude *e = &g_sp.extrude[slot];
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
            if (!was_active && now_active) ++g_sp.extrude_count;
            g_sp.extrude_dirty = 1;
            g_sp.render_pending = 1;
            *changed = 1;
        }
    }
    return 1;
}

int SpriteExtrude(int32_t id, float height, float lean_x,
                  float shade_front, float shade_side, float bevel)
{
    int changed = 0, rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!SpriteExtrudeValid(height, lean_x, shade_front, shade_side, bevel))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_sp.lock);
    if (height > 0.0f && !SpriteEnsureExtrudeCapacityLocked(g_capacity)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    rc = SpriteExtrudeSetLocked(id, height, lean_x, shade_front, shade_side, bevel, &changed);
    LeaveCriticalSection(&g_sp.lock);
    if (rc < 0) return PBE_ERR_OUT_OF_MEMORY;
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return rc ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int SpriteExtrudeMany(const int32_t *ids, int32_t first_id, uint32_t count,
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
        if (!SpriteExtrudeValid(p[0], p[1], p[2], p[3], p[4]))
            return PBE_ERR_INVALID_ARG;
        if (p[0] > 0.0f) need_alloc = 1;
    }
    EnterCriticalSection(&g_sp.lock);
    if (need_alloc && !SpriteEnsureExtrudeCapacityLocked(g_capacity)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + (int64_t)i) : ids[i];
        const float *p = params + (size_t)k * 5u;
        int rc = SpriteExtrudeSetLocked(id, p[0], p[1], p[2], p[3], p[4], &changed);
        if (rc < 0) {
            LeaveCriticalSection(&g_sp.lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        applied += rc;
        if (++k == nparams) k = 0;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteExtrudeBatch(const int32_t *ids, uint32_t count,
                       const float *params, uint32_t nparams)
{ return SpriteExtrudeMany(ids, 0, count, params, nparams, 0); }

int SpriteExtrudeRange(int32_t first_id, uint32_t count,
                       const float *params, uint32_t nparams)
{ return SpriteExtrudeMany(NULL, first_id, count, params, nparams, 1); }

/* Runtime limits & hardware-direct pre-allocation (before Material anchor). */
int SpriteSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_SPRITE_LIMIT_SLOTS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_slots = (uint32_t)value;
        return PBE_OK;
    case PBE_SPRITE_LIMIT_TEXTURES:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_textures = (uint32_t)value;
        return PBE_OK;
    case PBE_SPRITE_LIMIT_TEX_DIM:
        if (value == 0u) { g_limit_tex_dim = SPRITE_MAX_TEX_DIM; return PBE_OK; }
        if (value > (uint64_t)SPRITE_MAX_TEX_DIM) return PBE_ERR_INVALID_ARG;
        g_limit_tex_dim = (uint32_t)value;
        return PBE_OK;
    case PBE_SPRITE_LIMIT_ALPHA_GRID:
        if (value == 0u) { g_limit_alpha_grid = SPRITE_MAX_TEX_DIM; return PBE_OK; }
        if (value < 64u || value > (uint64_t)SPRITE_MAX_TEX_DIM) return PBE_ERR_INVALID_ARG;
        g_limit_alpha_grid = (uint32_t)value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int SpriteGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_SPRITE_LIMIT_SLOTS: *out_value = (uint64_t)g_limit_slots; return PBE_OK;
    case PBE_SPRITE_LIMIT_TEXTURES: *out_value = (uint64_t)g_limit_textures; return PBE_OK;
    case PBE_SPRITE_LIMIT_TEX_DIM: *out_value = (uint64_t)g_limit_tex_dim; return PBE_OK;
    case PBE_SPRITE_LIMIT_ALPHA_GRID: *out_value = (uint64_t)g_limit_alpha_grid; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int SpriteReserve(uint32_t slots, uint32_t textures)
{
    if (!g_sp.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_sp.lock);
    if (slots && (!SlotsEnsureCapacity(slots) || !RenderEnsureCapacity(slots))) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (textures && !TexEnsureCapacityLocked(textures)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

/* ========================================================================= */
/* Native Frustum-Culled Tilemap Store                                       */
/* ========================================================================= */
typedef struct PbeTilemap {
    int32_t id;
    uint32_t tex_id;
    float origin_x, origin_y;
    float tile_w, tile_h;
    uint32_t cols, rows;
    uint32_t atlas_cols, atlas_rows;
    int32_t *tiles; /* -1 = empty, >=0 = atlas index */
    int32_t z_index;
    uint32_t flags;
    uint8_t blend_mode;
    uint8_t visible;
    uint16_t clip_id;
    uint16_t tag;
} PbeTilemap;

static PbeTilemap *g_tilemaps;
static UINT32 g_tilemap_count;
static UINT32 g_tilemap_cap;

static int TilemapFindLocked(int32_t id)
{
    for (UINT32 i = 0; i < g_tilemap_count; ++i)
        if (g_tilemaps[i].id == id) return (int)i;
    return -1;
}

static void TilemapRemoveAtLocked(UINT32 idx)
{
    PbeTilemap *tm = &g_tilemaps[idx];
    if (tm->tex_id < g_sp.tex_count) TexRefRelease(tm->tex_id);
    if (tm->z_index && g_sp.z_nonzero_count) --g_sp.z_nonzero_count;
    if (tm->blend_mode && g_sp.blend_nonzero_count) --g_sp.blend_nonzero_count;
    if (tm->clip_id && g_sp.clip_nonzero_count) --g_sp.clip_nonzero_count;
    free(tm->tiles);
    if (idx + 1u < g_tilemap_count)
        g_tilemaps[idx] = g_tilemaps[g_tilemap_count - 1u];
    --g_tilemap_count;
}

void TilemapFreeAllLocked(void)
{
    for (UINT32 i = 0; i < g_tilemap_count; ++i) free(g_tilemaps[i].tiles);
    free(g_tilemaps);
    g_tilemaps = NULL;
    g_tilemap_count = g_tilemap_cap = 0u;
}

static uint64_t TilemapBytesLocked(void)
{
    uint64_t bytes = (uint64_t)g_tilemap_cap * sizeof(PbeTilemap);
    for (UINT32 i = 0; i < g_tilemap_count; ++i)
        bytes += (uint64_t)g_tilemaps[i].cols * g_tilemaps[i].rows * sizeof(int32_t);
    return bytes;
}

int TilemapCreate(int32_t id, int32_t tex_id, float origin_x, float origin_y,
                  float tile_w, float tile_h, uint32_t cols, uint32_t rows,
                  uint32_t atlas_cols, uint32_t atlas_rows)
{
    size_t cells;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0 || !FiniteF(origin_x) || !FiniteF(origin_y) ||
        !FiniteF(tile_w) || !FiniteF(tile_h) || tile_w <= 0.0f || tile_h <= 0.0f ||
        !cols || !rows || !atlas_cols || !atlas_rows)
        return PBE_ERR_INVALID_ARG;
    if (!CheckedMulSize((size_t)cols, (size_t)rows, &cells) || cells > (size_t)UINT32_MAX / sizeof(int32_t))
        return PBE_ERR_OUT_OF_MEMORY;
    SpriteLock();
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND;
    }
    if (TilemapFindLocked(id) >= 0) {
        LeaveCriticalSection(&g_sp.lock); return PBE_ERR_DUPLICATE_ID;
    }
    if (g_tilemap_count == g_tilemap_cap) {
        UINT32 nc = g_tilemap_cap ? g_tilemap_cap * 2u : 8u;
        PbeTilemap *nx = (PbeTilemap *)realloc(g_tilemaps, (size_t)nc * sizeof(*nx));
        if (!nx) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY; }
        g_tilemaps = nx; g_tilemap_cap = nc;
    }
    int32_t *tiles = (int32_t *)malloc(cells * sizeof(int32_t));
    if (!tiles) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (size_t i = 0; i < cells; ++i) tiles[i] = -1;
    PbeTilemap *tm = &g_tilemaps[g_tilemap_count++];
    memset(tm, 0, sizeof(*tm));
    tm->id = id; tm->tex_id = (uint32_t)tex_id;
    tm->origin_x = origin_x; tm->origin_y = origin_y;
    tm->tile_w = tile_w; tm->tile_h = tile_h;
    tm->cols = cols; tm->rows = rows;
    tm->atlas_cols = atlas_cols; tm->atlas_rows = atlas_rows;
    tm->tiles = tiles;
    tm->flags = PBE_SPRITE_NEAREST;
    tm->visible = 1u;
    tm->tag = g_sprite_active_tag;
    ++g_tex_meta[tex_id].ref_count;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapSetTile(int32_t id, uint32_t col, uint32_t row, int32_t tile_idx)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    PbeTilemap *tm = &g_tilemaps[idx];
    if (col >= tm->cols || row >= tm->rows) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_INVALID_ARG; }
    tm->tiles[(size_t)row * tm->cols + col] = tile_idx;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapSetRegion(int32_t id, uint32_t col0, uint32_t row0,
                     uint32_t w, uint32_t h, const int32_t *tiles)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if ((w && h) && !tiles) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    PbeTilemap *tm = &g_tilemaps[idx];
    if (col0 >= tm->cols || row0 >= tm->rows || w > tm->cols - col0 || h > tm->rows - row0) {
        LeaveCriticalSection(&g_sp.lock); return PBE_ERR_INVALID_ARG;
    }
    for (uint32_t r = 0; r < h; ++r)
        memcpy(tm->tiles + (size_t)(row0 + r) * tm->cols + col0,
               tiles + (size_t)r * w, (size_t)w * sizeof(int32_t));
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapGetTile(int32_t id, uint32_t col, uint32_t row, int32_t *out_tile)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!out_tile) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    PbeTilemap *tm = &g_tilemaps[idx];
    if (col >= tm->cols || row >= tm->rows) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_INVALID_ARG; }
    *out_tile = tm->tiles[(size_t)row * tm->cols + col];
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

int TilemapMove(int32_t id, float origin_x, float origin_y)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(origin_x) || !FiniteF(origin_y)) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    g_tilemaps[idx].origin_x = origin_x;
    g_tilemaps[idx].origin_y = origin_y;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapVisible(int32_t id, int visible)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    g_tilemaps[idx].visible = visible ? 1u : 0u;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapZ(int32_t id, int32_t z)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    int32_t old = g_tilemaps[idx].z_index;
    if (old != z) {
        if (!old && z) ++g_sp.z_nonzero_count;
        else if (old && !z && g_sp.z_nonzero_count) --g_sp.z_nonzero_count;
        g_tilemaps[idx].z_index = z;
        g_sp.render_pending = 1;
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapBlend(int32_t id, uint32_t blend_mode)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (blend_mode >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    uint8_t old = g_tilemaps[idx].blend_mode;
    if (old != (uint8_t)blend_mode) {
        if (!old && blend_mode) ++g_sp.blend_nonzero_count;
        else if (old && !blend_mode && g_sp.blend_nonzero_count) --g_sp.blend_nonzero_count;
        g_tilemaps[idx].blend_mode = (uint8_t)blend_mode;
        g_sp.render_pending = 1;
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapClip(int32_t id, uint32_t clip_id)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    uint16_t old = g_tilemaps[idx].clip_id;
    if (old != (uint16_t)clip_id) {
        if (!old && clip_id) ++g_sp.clip_nonzero_count;
        else if (old && !clip_id && g_sp.clip_nonzero_count) --g_sp.clip_nonzero_count;
        g_tilemaps[idx].clip_id = (uint16_t)clip_id;
        g_sp.render_pending = 1;
    }
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapRemove(int32_t id)
{
    int idx;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    idx = TilemapFindLocked(id);
    if (idx < 0) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    TilemapRemoveAtLocked((UINT32)idx);
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TilemapClearAll(void)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    while (g_tilemap_count) TilemapRemoveAtLocked(g_tilemap_count - 1u);
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int PbeSpriteTilemapCount(void)
{
    int n;
    if (!g_sp.open) return 0;
    SpriteLock();
    n = (int)g_tilemap_count;
    LeaveCriticalSection(&g_sp.lock);
    return n;
}

UINT32 PbeSpriteTilemapCollect(PbeTilemapGpuEntry *out, UINT32 cap)
{
    UINT32 n = 0u;
    if (!g_sp.open || !out || !cap) return 0u;
    for (UINT32 i = 0; i < g_tilemap_count && n < cap; ++i) {
        const PbeTilemap *tm = &g_tilemaps[i];
        out[n].id = tm->id;
        out[n].tex_id = tm->tex_id;
        out[n].origin_x = tm->origin_x;
        out[n].origin_y = tm->origin_y;
        out[n].tile_w = tm->tile_w;
        out[n].tile_h = tm->tile_h;
        out[n].cols = tm->cols;
        out[n].rows = tm->rows;
        out[n].atlas_cols = tm->atlas_cols;
        out[n].atlas_rows = tm->atlas_rows;
        out[n].tiles = tm->tiles;
        out[n].z_index = tm->z_index;
        out[n].flags = tm->flags;
        out[n].blend_mode = tm->blend_mode;
        out[n].visible = tm->visible;
        out[n].clip_id = tm->clip_id;
        ++n;
    }
    return n;
}

/* Note: caller holds g_sp.lock when calling PbeSpriteBuildVisibleTilemaps. */
int PbeSpriteBuildVisibleTilemaps(float view_l, float view_t,
                                  float view_r, float view_b,
                                  uint32_t *out_count,
                                  PbeSpriteGpu *dst, uint32_t cap,
                                  int32_t *out_z, uint8_t *out_blend, uint16_t *out_clip)
{
    uint32_t n = 0u, total = 0u;
    for (UINT32 i = 0; i < g_tilemap_count; ++i) {
        const PbeTilemap *tm = &g_tilemaps[i];
        if (!tm->visible || tm->tex_id >= g_sp.tex_count || !g_sp.textures[tm->tex_id].live) continue;
        float fc0 = (view_l - tm->origin_x) / tm->tile_w;
        float fr0 = (view_t - tm->origin_y) / tm->tile_h;
        float fc1 = (view_r - tm->origin_x) / tm->tile_w;
        float fr1 = (view_b - tm->origin_y) / tm->tile_h;
        if (fc1 < 0.0f || fr1 < 0.0f || fc0 >= (float)tm->cols || fr0 >= (float)tm->rows) continue;
        uint32_t c0 = fc0 <= 0.0f ? 0u : (uint32_t)floorf(fc0);
        uint32_t r0 = fr0 <= 0.0f ? 0u : (uint32_t)floorf(fr0);
        uint32_t c1 = fc1 >= (float)(tm->cols - 1u) ? tm->cols - 1u : (uint32_t)floorf(fc1);
        uint32_t r1 = fr1 >= (float)(tm->rows - 1u) ? tm->rows - 1u : (uint32_t)floorf(fr1);
        uint32_t max_tile = tm->atlas_cols * tm->atlas_rows;
        float inv_ac = 1.0f / (float)tm->atlas_cols;
        float inv_ar = 1.0f / (float)tm->atlas_rows;
        uint32_t tf = (tm->tex_id & 0x00FFFFFFu) | ((tm->flags & 0x7Fu) << 24);
        for (uint32_t r = r0; r <= r1; ++r) {
            const int32_t *row_ptr = tm->tiles + (size_t)r * tm->cols;
            float py = tm->origin_y + (float)r * tm->tile_h;
            for (uint32_t c = c0; c <= c1; ++c) {
                int32_t t = row_ptr[c];
                if (t < 0 || (uint32_t)t >= max_tile) continue;
                ++total;
                if (n < cap && dst) {
                    uint32_t ac = (uint32_t)t % tm->atlas_cols;
                    uint32_t ar = (uint32_t)t / tm->atlas_cols;
                    uint32_t u0 = (uint32_t)((float)ac * inv_ac * 65535.0f + 0.5f);
                    uint32_t v0 = (uint32_t)((float)ar * inv_ar * 65535.0f + 0.5f);
                    uint32_t u1 = (uint32_t)((float)(ac + 1u) * inv_ac * 65535.0f + 0.5f);
                    uint32_t v1 = (uint32_t)((float)(ar + 1u) * inv_ar * 65535.0f + 0.5f);
                    if (u0 > 65535u) u0 = 65535u;
                    if (v0 > 65535u) v0 = 65535u;
                    if (u1 > 65535u) u1 = 65535u;
                    if (v1 > 65535u) v1 = 65535u;
                    dst[n].x = tm->origin_x + (float)c * tm->tile_w;
                    dst[n].y = py;
                    dst[n].w = tm->tile_w;
                    dst[n].h = tm->tile_h;
                    dst[n].rgba = 0xFFFFFFFFu;
                    dst[n].tex_flags = tf;
                    dst[n].uv0 = (u0 & 0xFFFFu) | ((v0 & 0xFFFFu) << 16);
                    dst[n].uv1 = (u1 & 0xFFFFu) | ((v1 & 0xFFFFu) << 16);
                    dst[n].rotation = 0.0f;
                    dst[n].normal_tex_id = PBE_SPRITE_NORMAL_NONE;
                    if (out_z) out_z[n] = tm->z_index;
                    if (out_blend) out_blend[n] = tm->blend_mode;
                    if (out_clip) out_clip[n] = tm->clip_id;
                    ++n;
                }
            }
        }
    }
    if (out_count) *out_count = total;
    return (int)n;
}

static uint64_t SpriteCurrentBytesLocked(void)
{
    uint64_t bytes = (uint64_t)g_sprite_block_bytes;
    bytes += (uint64_t)g_render_capacity * sizeof(UINT32);
    bytes += (uint64_t)g_sp.tex_capacity * (sizeof(PbeSpriteTexCpu) + sizeof(SpriteTexMeta));
    for (UINT32 i = 0; i < g_sp.tex_count; ++i) {
        if (g_sp.textures && g_sp.textures[i].live)
            bytes += (uint64_t)g_sp.textures[i].total_bytes;
    }
    bytes += (uint64_t)g_sp.extrude_capacity * sizeof(PbeExtrude);
    bytes += (uint64_t)g_sp.blend_capacity * sizeof(uint8_t);
    bytes += (uint64_t)g_sp.clip_capacity * sizeof(uint16_t);
    bytes += (uint64_t)g_sprite_tags_cap * sizeof(uint16_t);
    bytes += (uint64_t)g_hash_capacity * sizeof(int32_t) * 2u;
    bytes += TilemapBytesLocked();
    return bytes;
}

int SpriteMemoryTrim(void)
{
    if (!g_sp.open) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    if (g_sp.borrow_active && g_sp.count) SpriteBorrowMaterializeLocked();
    if (g_sp.count == 0u) {
        SpriteResetEmptyLocked();
        for (UINT32 i = 0; i < g_sp.used && M.block; ++i) free(M.col_data[i]);
        PbeMemFree(M.block, g_sprite_block_vm);
        g_sprite_block_vm = 0u; g_sprite_block_bytes = 0u;
        memset(&M, 0, sizeof(M));
        free(g_sp.dirty_bits); g_sp.dirty_bits = NULL;
        free(g_sp.dirty_summary); g_sp.dirty_summary = NULL;
        g_sp.dirty_words = g_sp.dirty_summary_words = 0u;
        free(g_sp.render_order); g_sp.render_order = NULL; g_render_capacity = 0u;
        free(g_hash_block); g_hash_block = g_hash_ids = g_hash_slots = NULL; g_hash_capacity = g_hash_count = 0u;
        free(g_moving_slots); g_moving_slots = NULL; g_moving_capacity = 0u;
        free(g_sp.extrude); g_sp.extrude = NULL; g_sp.extrude_capacity = g_sp.extrude_count = 0u; g_sp.extrude_dirty = 1;
        free(g_sp.blend_mode); g_sp.blend_mode = NULL; g_sp.blend_capacity = g_sp.blend_nonzero_count = 0u;
        free(g_sp.clip_id); g_sp.clip_id = NULL; g_sp.clip_capacity = g_sp.clip_nonzero_count = 0u;
        free(g_sprite_tags); g_sprite_tags = NULL; g_sprite_tags_cap = 0u;
        for (UINT32 i = 0; i < g_alpha_outline_capacity; ++i) AlphaOutlineFree(&g_alpha_outlines[i]);
        free(g_alpha_outlines); g_alpha_outlines = NULL; g_alpha_outline_capacity = 0u;
        g_capacity = 0u;
        PublishPointers();
    } else {
        /* Force slot compaction */
        UINT32 dst = 0u;
        for (UINT32 src = 0u; src < g_sp.used; ++src) {
            if (!M.live[src]) {
                if (src < g_alpha_outline_capacity) AlphaOutlineFree(&g_alpha_outlines[src]);
                continue;
            }
            if (src != dst) {
#define X(type, name) M.name[dst] = M.name[src];
                SPRITE_SOA(X)
#undef X
                if (M.order_pos[dst] >= 0) g_sp.render_order[M.order_pos[dst]] = dst;
                if (M.moving_pos[dst] >= 0) g_moving_slots[M.moving_pos[dst]] = dst;
                if (g_sp.blend_mode && dst < g_sp.blend_capacity && src < g_sp.blend_capacity) {
                    g_sp.blend_mode[dst] = g_sp.blend_mode[src]; g_sp.blend_mode[src] = 0u;
                }
                if (g_sp.clip_id && dst < g_sp.clip_capacity && src < g_sp.clip_capacity) {
                    g_sp.clip_id[dst] = g_sp.clip_id[src]; g_sp.clip_id[src] = 0u;
                }
                if (g_sprite_tags && dst < g_sprite_tags_cap && src < g_sprite_tags_cap) {
                    g_sprite_tags[dst] = g_sprite_tags[src]; g_sprite_tags[src] = 0u;
                }
                if (g_sp.extrude && dst < g_sp.extrude_capacity && src < g_sp.extrude_capacity) {
                    g_sp.extrude[dst] = g_sp.extrude[src];
                    memset(&g_sp.extrude[src], 0, sizeof(PbeExtrude));
                }
                if (src < g_alpha_outline_capacity) {
                    AlphaOutlineFree(&g_alpha_outlines[dst]);
                    g_alpha_outlines[dst] = g_alpha_outlines[src];
                    memset(&g_alpha_outlines[src], 0, sizeof(g_alpha_outlines[src]));
                }
                M.live[src] = 0u; M.col_data[src] = NULL;
                M.order_pos[src] = EMPTY_SLOT; M.moving_pos[src] = EMPTY_SLOT;
            }
            ++dst;
        }
        g_sp.used = dst;
        g_free_top = EMPTY_SLOT; g_free_count = 0u;
        RenderCompactOrder();
        /* Rebuild direct/hash */
        g_direct = 1;
        g_direct_base = g_sp.used ? (int64_t)M.ids[0] : 0;
        for (UINT32 i = 0; i < g_sp.used; ++i) {
            if ((int64_t)M.ids[i] != g_direct_base + (int64_t)i) { g_direct = 0; break; }
        }
        if (!g_direct) {
            UINT32 hcap = NextPowerOfTwo(g_sp.count < 32u ? MIN_CAPACITY : g_sp.count * 2u);
            if (hcap) {
                int32_t *nb = (int32_t *)malloc((size_t)hcap * 2u * sizeof(int32_t));
                if (nb) {
                    int32_t *ids = nb, *slots = nb + hcap;
                    memset(slots, 0xFF, (size_t)hcap * sizeof(int32_t));
                    UINT32 mask = hcap - 1u;
                    for (UINT32 i = 0; i < g_sp.used; ++i) {
                        UINT32 idx = HashMix(M.ids[i]) & mask;
                        while (slots[idx] != EMPTY_SLOT) idx = (idx + 1u) & mask;
                        ids[idx] = M.ids[i]; slots[idx] = (int32_t)i;
                    }
                    free(g_hash_block); g_hash_block = nb; g_hash_ids = ids; g_hash_slots = slots;
                    g_hash_capacity = hcap; g_hash_count = g_sp.count;
                }
            }
        }
        /* Shrink SoA block if smaller Po2 */
        UINT32 target = NextPowerOfTwo(g_sp.count < MIN_CAPACITY ? MIN_CAPACITY : g_sp.count);
        if (target && target < g_capacity) {
            SpriteMem next; uint8_t new_vm = 0u; size_t new_bytes = 0u;
            if (SpriteMemBuild(target, &next, &new_vm, &new_bytes)) {
                UINT32 words = (target + 63u) / 64u, sum_words = (words + 63u) / 64u;
                uint64_t *bits = (uint64_t *)calloc(words, sizeof(uint64_t));
                uint64_t *summary = (uint64_t *)calloc(sum_words, sizeof(uint64_t));
                if (bits && summary) {
#define X(type, name) memcpy(next.name, M.name, (size_t)g_sp.count * sizeof(type));
                    SPRITE_SOA(X)
#undef X
                    PbeMemFree(M.block, g_sprite_block_vm);
                    g_sprite_block_vm = new_vm; g_sprite_block_bytes = new_bytes;
                    M = next;
                    free(g_sp.dirty_bits); free(g_sp.dirty_summary);
                    g_sp.dirty_bits = bits; g_sp.dirty_summary = summary;
                    g_sp.dirty_words = words; g_sp.dirty_summary_words = sum_words;
                    g_sp.dirty_count = 0u;
                    g_capacity = target;
                    PublishPointers();
                } else {
                    PbeMemFree(next.block, new_vm); free(bits); free(summary);
                }
            }
        }
        if (g_render_capacity > target) {
            UINT32 *p = (UINT32 *)realloc(g_sp.render_order, (size_t)target * sizeof(UINT32));
            if (p) { g_sp.render_order = p; g_render_capacity = target; }
        }
        if (g_sp.blend_mode && !g_sp.blend_nonzero_count) {
            free(g_sp.blend_mode); g_sp.blend_mode = NULL; g_sp.blend_capacity = 0u;
        }
        if (g_sp.clip_id && !g_sp.clip_nonzero_count) {
            free(g_sp.clip_id); g_sp.clip_id = NULL; g_sp.clip_capacity = 0u;
        }
        if (g_sp.extrude && !g_sp.extrude_count) {
            free(g_sp.extrude); g_sp.extrude = NULL; g_sp.extrude_capacity = 0u; g_sp.extrude_dirty = 1;
        }
        g_sp.instance_full_dirty = 1;
        g_sp.order_full_dirty = 1;
    }
    /* Trim trailing dead texture slots */
    while (g_sp.tex_count > 0u && !g_sp.textures[g_sp.tex_count - 1u].live)
        --g_sp.tex_count;
    if (!g_sp.tex_count && g_sp.textures) {
        free(g_sp.textures); g_sp.textures = NULL;
        free(g_tex_meta); g_tex_meta = NULL;
        g_sp.tex_capacity = 0u;
        g_sp.tex_dirty = 1;
    }
    if (!g_tilemap_count && g_tilemaps) {
        free(g_tilemaps); g_tilemaps = NULL; g_tilemap_cap = 0u;
    }
    SpriteBatchFreeScratch();
    ++g_sp.generation;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

uint64_t SpriteMemoryPeakBytes(void)
{
    uint64_t peak;
    if (!g_sp.open) return g_sprite_peak_bytes;
    SpriteLock();
    uint64_t cur = SpriteCurrentBytesLocked();
    if (cur > g_sprite_peak_bytes) g_sprite_peak_bytes = cur;
    peak = g_sprite_peak_bytes;
    LeaveCriticalSection(&g_sp.lock);
    return peak;
}

int SpriteClearAll(void)
{
    if (!g_sp.open) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    for (UINT32 i = 0; i < g_sp.used && M.block; ++i) {
        if (M.live[i]) {
            if (i < g_alpha_outline_capacity) AlphaOutlineFree(&g_alpha_outlines[i]);
            TexRefRelease(M.tex_id[i]);
            if (M.normal_tex_id[i] != PBE_SPRITE_NORMAL_NONE) TexRefRelease(M.normal_tex_id[i]);
            free(M.col_data[i]); M.col_data[i] = NULL;
            M.live[i] = 0u;
        }
    }
    g_sp.count = 0u;
    while (g_tilemap_count) TilemapRemoveAtLocked(g_tilemap_count - 1u);
    WrapUvClearAllLocked();
    PbeAnimExtClearLocked(&g_anim_ext);
    SpriteResetEmptyLocked();
    ++g_sp.generation;
    LeaveCriticalSection(&g_sp.lock);
    ColClearAll();
    (void)Notify(PBE_NOTIFY_MOTION);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteSetActiveTag(uint16_t tag)
{
    if (!g_sp.open) { g_sprite_active_tag = tag; return PBE_OK; }
    SpriteLock();
    g_sprite_active_tag = tag;
    if (tag && g_capacity && !g_sprite_tags)
        (void)SpriteEnsureTagsLocked(g_capacity);
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

uint16_t SpriteGetActiveTag(void)
{
    return g_sprite_active_tag;
}

int SpriteFreeTagIds(uint16_t tag, int32_t *out_ids, uint32_t cap, uint32_t *out_count)
{
    uint32_t removed = 0u;
    int32_t stack_ids[128];
    int32_t *ids = stack_ids;
    uint32_t id_cap = 128u;
    if (out_count) *out_count = 0u;
    if (!tag || !IsAttached()) return 0;
    SpriteLock();
    if (g_sprite_tags) {
        UINT32 n = g_sp.used < g_sprite_tags_cap ? g_sp.used : g_sprite_tags_cap;
        for (UINT32 i = 0; i < n; ++i) {
            if (M.live[i] && g_sprite_tags[i] == tag) {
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
        for (uint32_t i = 0; i < removed; ++i) {
            if (out_ids && i < cap) out_ids[i] = ids[i];
            int32_t slot = HashFindSlot(ids[i]);
            if (slot != EMPTY_SLOT) SlotRelease((UINT32)slot);
        }
    }
    for (UINT32 i = g_tilemap_count; i > 0u; --i) {
        if (g_tilemaps[i - 1u].tag == tag)
            TilemapRemoveAtLocked(i - 1u);
    }
    for (UINT32 i = 0; i < g_sp.tex_count; ++i) {
        if (g_sp.textures[i].live && g_tex_meta[i].tag == tag && g_tex_meta[i].ref_count == 0u) {
            free(g_sp.textures[i].pixels); free(g_sp.textures[i].alpha);
            memset(&g_sp.textures[i], 0, sizeof(g_sp.textures[i]));
            free(g_tex_meta[i].canon_path);
            memset(&g_tex_meta[i], 0, sizeof(g_tex_meta[i]));
            g_sp.tex_dirty = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (removed) SpriteNotifyRemoved(ids, removed);
    if (ids != stack_ids) free(ids);
    if (out_count) *out_count = removed;
    if (removed) {
        (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return (int)removed;
}

int SpriteFreeTag(uint16_t tag)
{
    return SpriteFreeTagIds(tag, NULL, 0u, NULL);
}

int SpriteGetState(int32_t id, float *out12)
{
    const float k_rad_to_deg = 57.2957795130823208768f;
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!out12) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    uint32_t sf = M.flags[slot];
    uint32_t blend = (g_sp.blend_mode && (UINT32)slot < g_sp.blend_capacity) ? g_sp.blend_mode[slot] : 0u;
    int vis = M.order_pos[slot] >= 0 ? 1 : 0;
    uint32_t flags = (vis ? 1u : 0u) |
                     ((sf & PBE_SPRITE_MATERIAL_BIT) ? 2u : 0u) |
                     ((sf & PBE_SPRITE_HUD_BIT) ? 4u : 0u) |
                     ((blend & 3u) << 4) |
                     (sf & PBE_FLAG_HIDDEN);
    out12[0] = M.x[slot]; out12[1] = M.y[slot]; out12[2] = M.w[slot]; out12[3] = M.h[slot];
    out12[4] = M.rotation[slot] * k_rad_to_deg;
    out12[5] = (float)M.z_index[slot];
    out12[6] = M.r[slot]; out12[7] = M.g[slot]; out12[8] = M.b[slot]; out12[9] = M.a[slot];
    out12[10] = (float)flags;
    out12[11] = (sf & PBE_SPRITE_HUD_BIT) ? 1.0f : 0.0f;
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

int SpriteVisible(int32_t id, int visible)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (visible) {
        M.flags[slot] &= ~PBE_FLAG_HIDDEN;
        changed = SpriteShowSlotLocked((UINT32)slot);
    } else {
        M.flags[slot] |= PBE_FLAG_HIDDEN;
        changed = SpriteHideSlotLocked((UINT32)slot);
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteIsVisible(int32_t id)
{
    int32_t slot;
    int vis;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    vis = (M.order_pos[slot] >= 0 && !(M.flags[slot] & PBE_FLAG_HIDDEN)) ? 1 : 0;
    LeaveCriticalSection(&g_sp.lock);
    return vis;
}

int SpriteVisibleBatch(const int32_t *ids, uint32_t count, int visible)
{
    int changed = 0, applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        if (visible) {
            M.flags[slot] &= ~PBE_FLAG_HIDDEN;
            changed |= SpriteShowSlotLocked((UINT32)slot);
        } else {
            M.flags[slot] |= PBE_FLAG_HIDDEN;
            changed |= SpriteHideSlotLocked((UINT32)slot);
        }
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteBlend(int32_t id, uint32_t blend_mode)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (blend_mode >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (blend_mode || g_sp.blend_mode) {
        if (!SpriteEnsureBlendLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint8_t old = g_sp.blend_mode[slot];
        if (old != (uint8_t)blend_mode) {
            if (!old && blend_mode) ++g_sp.blend_nonzero_count;
            else if (old && !blend_mode && g_sp.blend_nonzero_count) --g_sp.blend_nonzero_count;
            g_sp.blend_mode[slot] = (uint8_t)blend_mode;
            g_sp.order_full_dirty = 1; g_sp.render_order_identity = 0; g_sp.render_pending = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteBlendBatch(const int32_t *ids, uint32_t count, const uint32_t *modes, uint32_t nmodes)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !modes || !nmodes || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nmodes; ++i)
        if (modes[i] >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        uint32_t m = modes[k]; if (++k == nmodes) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (m || g_sp.blend_mode) {
            if (!SpriteEnsureBlendLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint8_t old = g_sp.blend_mode[slot];
            if (old != (uint8_t)m) {
                if (!old && m) ++g_sp.blend_nonzero_count;
                else if (old && !m && g_sp.blend_nonzero_count) --g_sp.blend_nonzero_count;
                g_sp.blend_mode[slot] = (uint8_t)m;
                g_sp.order_full_dirty = 1; g_sp.render_order_identity = 0; g_sp.render_pending = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteClip(int32_t id, uint32_t clip_id)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    if (clip_id || g_sp.clip_id) {
        if (!SpriteEnsureClipLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint16_t old = g_sp.clip_id[slot];
        if (old != (uint16_t)clip_id) {
            if (!old && clip_id) ++g_sp.clip_nonzero_count;
            else if (old && !clip_id && g_sp.clip_nonzero_count) --g_sp.clip_nonzero_count;
            g_sp.clip_id[slot] = (uint16_t)clip_id;
            g_sp.order_full_dirty = 1; g_sp.render_order_identity = 0; g_sp.render_pending = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteClipBatch(const int32_t *ids, uint32_t count, const uint32_t *clips, uint32_t nclips)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !clips || !nclips || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nclips; ++i)
        if (clips[i] >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        uint32_t c = clips[k]; if (++k == nclips) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (c || g_sp.clip_id) {
            if (!SpriteEnsureClipLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint16_t old = g_sp.clip_id[slot];
            if (old != (uint16_t)c) {
                if (!old && c) ++g_sp.clip_nonzero_count;
                else if (old && !c && g_sp.clip_nonzero_count) --g_sp.clip_nonzero_count;
                g_sp.clip_id[slot] = (uint16_t)c;
                g_sp.order_full_dirty = 1; g_sp.render_order_identity = 0; g_sp.render_pending = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int PbeSpriteSnapshotAll(int32_t *ids, float *xywh, float *rot,
                         uint8_t *state, UINT32 cap, UINT32 *out_total)
{
    UINT32 total = 0u, copied = 0u;
    if (out_total) *out_total = 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    for (UINT32 s = 0; s < g_sp.used; ++s) {
        if (!M.live[s]) continue;
        if (copied < cap) {
            float x = M.x[s], y = M.y[s], w = M.w[s], h = M.h[s];
            if (w < 0.0f) { x += w; w = -w; }
            if (h < 0.0f) { y += h; h = -h; }
            if (ids) ids[copied] = M.ids[s];
            if (xywh) {
                xywh[copied * 4u] = x; xywh[copied * 4u + 1u] = y;
                xywh[copied * 4u + 2u] = w; xywh[copied * 4u + 3u] = h;
            }
            if (rot) rot[copied] = M.rotation[s];
            if (state) state[copied] = (uint8_t)(1u | ((M.order_pos[s] >= 0 && !(M.flags[s] & PBE_FLAG_HIDDEN)) ? 2u : 0u));
            ++copied;
        }
        ++total;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (out_total) *out_total = total;
    return (int)copied;
}

int SpriteMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, vm_bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!g_sp.open) return PBE_OK;
    EnterCriticalSection(&g_sp.lock);
    bytes = SpriteCurrentBytesLocked();
    if (g_sprite_block_vm) {
        vm_bytes = (uint64_t)g_sprite_block_bytes;
        flags |= 1u;
    }
    if (bytes > g_sprite_peak_bytes) g_sprite_peak_bytes = bytes;
    flags |= 2u;
    out8[0] = bytes;
    out8[1] = vm_bytes;
    out8[2] = (uint64_t)g_capacity;
    out8[3] = (uint64_t)g_sp.count;
    out8[4] = (uint64_t)g_sp.tex_capacity;
    out8[5] = (uint64_t)g_sp.tex_count;
    out8[6] = (uint64_t)g_limit_slots;
    out8[7] = flags;
    LeaveCriticalSection(&g_sp.lock);
    return PBE_OK;
}

int SpriteSetEase(int32_t id, uint32_t ease_mode)
{
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    if (HashFindSlot(id) == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetEaseLocked(&g_anim_ext, id, ease_mode);
    LeaveCriticalSection(&g_sp.lock);
    return rc;
}

uint32_t SpriteGetEase(int32_t id)
{
    uint32_t mode = 0u;
    if (!IsAttached()) return 0u;
    SpriteLock();
    mode = PbeAnimExtGetEaseLocked(&g_anim_ext, id);
    LeaveCriticalSection(&g_sp.lock);
    return mode;
}

int SpriteSetAnimCallback(int32_t id, PbeAnimDoneFn cb)
{
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    SpriteLock();
    if (HashFindSlot(id) == EMPTY_SLOT) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetCallbackLocked(&g_anim_ext, id, cb);
    LeaveCriticalSection(&g_sp.lock);
    return rc;
}

/* ========================================================================= */
/* Hot-Reload, Device-Lost Re-Dirty, Video Texture Push & Async Preload      */
/* ========================================================================= */
void PbeSpriteMarkAllTexturesDirty(void)
{
    if (!g_sp.open) return;
    /* Re-decode file-backed textures whose CPU pixels were freed after upload,
       and re-mark in-memory textures (RGBA/GIF/Video) dirty. */
    typedef struct ReloadItem { UINT32 slot; wchar_t *path; int is_normal; } ReloadItem;
    ReloadItem *items = NULL;
    UINT32 nitems = 0u;
    EnterCriticalSection(&g_sp.lock);
    for (UINT32 i = 0u; i < g_sp.tex_count; ++i) {
        if (!g_sp.textures[i].live) continue;
        if (g_sp.textures[i].pixels) {
            g_sp.textures[i].gpu_dirty = 1u;
            ++g_sp.textures[i].gen;
            g_sp.tex_dirty = 1;
        } else if (g_tex_meta && g_tex_meta[i].canon_path) {
            size_t plen = wcslen(g_tex_meta[i].canon_path);
            wchar_t *dup = (wchar_t *)malloc((plen + 1u) * sizeof(wchar_t));
            if (dup) {
                ReloadItem *nx = (ReloadItem *)realloc(items, (size_t)(nitems + 1u) * sizeof(ReloadItem));
                if (nx) {
                    memcpy(dup, g_tex_meta[i].canon_path, (plen + 1u) * sizeof(wchar_t));
                    items = nx;
                    items[nitems].slot = i;
                    items[nitems].path = dup;
                    items[nitems].is_normal = g_tex_meta[i].is_normal_map;
                    ++nitems;
                } else {
                    free(dup);
                }
            }
        }
    }
    LeaveCriticalSection(&g_sp.lock);
    for (UINT32 k = 0u; k < nitems; ++k) {
        PbeSpriteTexCpu decoded;
        int err = 0;
        if (WicDecodeFile(items[k].path, &decoded, &err, items[k].is_normal)) {
            EnterCriticalSection(&g_sp.lock);
            UINT32 s = items[k].slot;
            if (s < g_sp.tex_count && g_sp.textures[s].live) {
                UINT32 next_gen = g_sp.textures[s].gen + 1u;
                free(g_sp.textures[s].pixels);
                free(g_sp.textures[s].alpha);
                g_sp.textures[s] = decoded;
                g_sp.textures[s].gen = next_gen;
                g_sp.textures[s].gpu_dirty = 1u;
                g_sp.tex_dirty = 1;
            } else {
                free(decoded.pixels);
                free(decoded.alpha);
            }
            LeaveCriticalSection(&g_sp.lock);
        }
        free(items[k].path);
    }
    free(items);
}

int PbeSpriteUpdateTextureRGBA(int32_t tex_id, const uint8_t *rgba,
                               UINT32 w, UINT32 h, UINT32 stride)
{
    PbeSpriteTexCpu decoded;
    size_t min_stride;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0 || !rgba || !w || !h || w > g_limit_tex_dim || h > g_limit_tex_dim)
        return PBE_ERR_INVALID_ARG;
    if (!CheckedMulSize((size_t)w, 4u, &min_stride) || min_stride > UINT32_MAX)
        return PBE_ERR_INVALID_ARG;
    if (!stride) stride = (UINT32)min_stride;
    else if ((size_t)stride < min_stride) return PBE_ERR_INVALID_ARG;
    memset(&decoded, 0, sizeof(decoded));
    if (!BuildPremulMipChain(rgba, w, h, stride, &decoded.pixels,
                             &decoded.mip_levels, &decoded.total_bytes, &decoded.has_alpha))
        return PBE_ERR_OUT_OF_MEMORY;
    decoded.width = w;
    decoded.height = h;
    decoded.live = 1u;
    decoded.gpu_dirty = 1u;
    int notify = 0;
    EnterCriticalSection(&g_sp.lock);
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        free(decoded.pixels);
        return PBE_ERR_NOT_FOUND;
    }
    UINT32 next_gen = g_sp.textures[tex_id].gen + 1u;
    free(g_sp.textures[tex_id].pixels);
    free(g_sp.textures[tex_id].alpha);
    decoded.gen = next_gen;
    g_sp.textures[tex_id] = decoded;
    g_sp.tex_dirty = 1;
    g_sp.render_pending = 1;
    notify = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (notify) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteReloadId(int32_t tex_id)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (tex_id < 0) return PBE_ERR_INVALID_ARG;
    wchar_t *path = NULL;
    int is_normal = 0;
    EnterCriticalSection(&g_sp.lock);
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live ||
        !g_tex_meta || !g_tex_meta[tex_id].canon_path) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    size_t plen = wcslen(g_tex_meta[tex_id].canon_path);
    path = (wchar_t *)malloc((plen + 1u) * sizeof(wchar_t));
    if (!path) { LeaveCriticalSection(&g_sp.lock); return PBE_ERR_OUT_OF_MEMORY; }
    memcpy(path, g_tex_meta[tex_id].canon_path, (plen + 1u) * sizeof(wchar_t));
    is_normal = g_tex_meta[tex_id].is_normal_map;
    LeaveCriticalSection(&g_sp.lock);

    PbeSpriteTexCpu decoded;
    int err = PBE_ERR_INVALID_ARG;
    if (!WicDecodeFile(path, &decoded, &err, is_normal)) {
        free(path);
        return err;
    }
    free(path);
    EnterCriticalSection(&g_sp.lock);
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        free(decoded.pixels);
        free(decoded.alpha);
        return PBE_ERR_NOT_FOUND;
    }
    UINT32 next_gen = g_sp.textures[tex_id].gen + 1u;
    free(g_sp.textures[tex_id].pixels);
    free(g_sp.textures[tex_id].alpha);
    decoded.gen = next_gen;
    decoded.gpu_dirty = 1u;
    g_sp.textures[tex_id] = decoded;
    g_sp.tex_dirty = 1;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int SpriteReload(const wchar_t *path)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    wchar_t *canon = NULL;
    uint64_t hash = 0u;
    if (!CanonicalPathDup(path, &canon, &hash)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_sp.lock);
    int32_t found = TexFindByPathLocked(canon, hash, 0);
    if (found < 0) found = TexFindByPathLocked(canon, hash, 1);
    LeaveCriticalSection(&g_sp.lock);
    free(canon);
    if (found < 0) return PBE_ERR_NOT_FOUND;
    return SpriteReloadId(found);
}

typedef struct PreloadJob {
    wchar_t *path;
    struct PreloadJob *next;
} PreloadJob;

static CRITICAL_SECTION g_preload_lock;
static INIT_ONCE g_preload_once = INIT_ONCE_STATIC_INIT;
static PreloadJob *g_preload_head;
static PreloadJob *g_preload_tail;
static volatile LONG g_preload_pending;

static BOOL CALLBACK PreloadInitOnce(PINIT_ONCE once, PVOID p, PVOID *ctx)
{
    (void)once; (void)p; (void)ctx;
    InitializeCriticalSection(&g_preload_lock);
    return TRUE;
}

static DWORD WINAPI PreloadWorkerProc(LPVOID param)
{
    (void)param;
    HRESULT hr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    int com_init = SUCCEEDED(hr);
    for (;;) {
        EnterCriticalSection(&g_preload_lock);
        PreloadJob *job = g_preload_head;
        if (job) {
            g_preload_head = job->next;
            if (!g_preload_head) g_preload_tail = NULL;
        }
        LeaveCriticalSection(&g_preload_lock);
        if (!job) break;
        if (IsAttached()) {
            EnterCriticalSection(&g_sp.lock);
            (void)TexGetOrLoadLocked(job->path, 0, 0);
            LeaveCriticalSection(&g_sp.lock);
        }
        free(job->path);
        free(job);
        InterlockedDecrement(&g_preload_pending);
    }
    if (com_init) CoUninitialize();
    return 0;
}

int SpritePreloadAsync(const wchar_t *const *paths, UINT32 count)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!paths || !count) return PBE_OK;
    InitOnceExecuteOnce(&g_preload_once, PreloadInitOnce, NULL, NULL);
    UINT32 queued = 0u;
    EnterCriticalSection(&g_preload_lock);
    for (UINT32 i = 0u; i < count; ++i) {
        if (!paths[i] || !paths[i][0]) continue;
        size_t len = wcslen(paths[i]);
        PreloadJob *job = (PreloadJob *)malloc(sizeof(PreloadJob));
        wchar_t *dup = (wchar_t *)malloc((len + 1u) * sizeof(wchar_t));
        if (!job || !dup) { free(job); free(dup); continue; }
        memcpy(dup, paths[i], (len + 1u) * sizeof(wchar_t));
        job->path = dup;
        job->next = NULL;
        if (g_preload_tail) g_preload_tail->next = job;
        else g_preload_head = job;
        g_preload_tail = job;
        InterlockedIncrement(&g_preload_pending);
        ++queued;
    }
    for (int t = 0; t < 2; ++t) {
        if (g_preload_threads[t]) {
            if (WaitForSingleObject(g_preload_threads[t], 0) == WAIT_OBJECT_0) {
                CloseHandle(g_preload_threads[t]);
                g_preload_threads[t] = NULL;
            }
        }
        if (!g_preload_threads[t] && queued > (UINT32)t) {
            g_preload_threads[t] = CreateThread(NULL, 0, PreloadWorkerProc, NULL, 0, NULL);
        }
    }
    LeaveCriticalSection(&g_preload_lock);
    return (int)queued;
}

int SpritePreloadPending(void)
{
    return (int)InterlockedCompareExchange(&g_preload_pending, 0, 0);
}

/* Material belongs to the instance, including GIF sprites. Missing IDs are
   skipped by batch/range; duplicate IDs are applied in input order. Validate
   the complete cyclic enum buffer before touching any object. */
static int SpriteMaterialSetLocked(int32_t id, uint32_t material, int *changed)
{
    
    int32_t slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) return 0;
    if ((uint32_t)((M.flags[slot] & PBE_SPRITE_MATERIAL_BIT) != 0u) != material) {
        M.flags[slot] = (M.flags[slot] & ~PBE_SPRITE_MATERIAL_BIT) |
            (material ? PBE_SPRITE_MATERIAL_BIT : 0u);
        DirtyMark((UINT32)slot); g_sp.render_pending = 1;
        *changed = 1;
    }
    return 1;
}

int SpriteMaterial(int32_t id, uint32_t material)
{
    
    int changed = 0, found;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (material > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    found = SpriteMaterialSetLocked(id, material, &changed);
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int SpriteMaterialMany(const int32_t *ids, int32_t first_id, uint32_t count,
                              const uint32_t *materials, uint32_t nmaterials, int range)
{
    
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !materials || !nmaterials || (!range && !ids) ||
        (range && (int64_t)first_id + count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nmaterials; ++i)
        if (materials[i] > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        applied += SpriteMaterialSetLocked(id, materials[k], &changed);
        if (++k == nmaterials) k = 0;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteMaterialBatch(const int32_t *ids, uint32_t count,
                          const uint32_t *materials, uint32_t nmaterials)
{ return SpriteMaterialMany(ids, 0, count, materials, nmaterials, 0); }
int SpriteMaterialRange(int32_t first_id, uint32_t count,
                          const uint32_t *materials, uint32_t nmaterials)
{ return SpriteMaterialMany(NULL, first_id, count, materials, nmaterials, 1); }

static int SpriteSpaceSetLocked(int32_t id, uint32_t space, int *changed)
{
    int32_t slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) return 0;
    if ((uint32_t)((M.flags[slot] & PBE_SPRITE_HUD_BIT) != 0u) != space) {
        M.flags[slot] = (M.flags[slot] & ~PBE_SPRITE_HUD_BIT) |
            (space ? PBE_SPRITE_HUD_BIT : 0u);
        DirtyMark((UINT32)slot); g_sp.render_pending = 1;
        *changed = 1;
    }
    return 1;
}

int SpriteSpace(int32_t id, uint32_t space)
{
    int changed = 0, found;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (space > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    found = SpriteSpaceSetLocked(id, space, &changed);
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int SpriteSpaceMany(const int32_t *ids, int32_t first_id, uint32_t count,
                           const uint32_t *spaces, uint32_t nspaces, int range)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !spaces || !nspaces || (!range && !ids) ||
        (range && (int64_t)first_id + count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nspaces; ++i)
        if (spaces[i] > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    SpriteLock();
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        applied += SpriteSpaceSetLocked(id, spaces[k], &changed);
        if (++k == nspaces) k = 0;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteSpaceBatch(const int32_t *ids, uint32_t count,
                     const uint32_t *spaces, uint32_t nspaces)
{ return SpriteSpaceMany(ids, 0, count, spaces, nspaces, 0); }
int SpriteSpaceRange(int32_t first_id, uint32_t count,
                     const uint32_t *spaces, uint32_t nspaces)
{ return SpriteSpaceMany(NULL, first_id, count, spaces, nspaces, 1); }

int PbeSpriteGetSpace(int32_t id)
{
    int32_t slot;
    int res = PBE_SPACE_WORLD;
    if (!IsAttached()) return PBE_SPACE_WORLD;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && (M.flags[slot] & PBE_SPRITE_HUD_BIT))
        res = (int)PBE_SPACE_HUD;
    LeaveCriticalSection(&g_sp.lock);
    return res;
}

int PbeSpriteGetZ(int32_t id)
{
    int32_t slot;
    int z = 0;
    if (!IsAttached()) return 0;
    SpriteLock();
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT)
        z = (int)M.z_index[slot];
    LeaveCriticalSection(&g_sp.lock);
    return z;
}
