/*
 * pbe_rect.c - scena dei rettangoli: creazione, spostamento, ridimensionamento,
 * colore, velocita' e rimozione.
 *
 * Possiede la memoria della scena (array SoA, hash id->slot, bitset dirty,
 * lista degli oggetti in movimento). Non conosce Direct3D: il renderer
 * (pbe_dx12.dll) legge gli array direttamente tramite PbeScene e viene
 * avvisato dei cambiamenti con un solo puntatore a funzione (Notify).
 *
 * Build: eseguire Cfiles/build_all.sh da MSYS2 UCRT64. Va compilato PRIMA
 * di pbe_dx12.dll (serve la sua import library).
 */
#define PBE_RECT_BUILD
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <float.h>
#include <math.h>
#include "pbe_scene.h"

typedef void (*PbeRectWindowColliderFn)(int32_t rect_id, uint32_t sides);

/* Stato originale di una hitbox (condiviso da tutte le coppie che la usano). */
typedef struct ColSaved { float r, g, b, a; uint8_t visible; } ColSaved;
#include <stdlib.h>
#include <string.h>
#include "pbe_mem.inc"
#include "pbe_colindex.inc"
#include "pbe_anim_ext.inc"

static PbeAnimExtTable g_anim_ext;

typedef struct PbeCollider {
    int32_t rect_id;          /* Rect da controllare, ad esempio il player */
    int32_t collider_id;      /* Rect che definisce la hitbox                */
    int32_t rect_slot;        /* slot nativi memorizzati: nessun lookup per tick */
    int32_t collider_slot;
    float prev_ax, prev_ay, prev_aw, prev_ah;
    float prev_bx, prev_by, prev_bw, prev_bh;
    PbeColliderFn callback;
    PbeRectWindowColliderFn window_callback;
    HWND window;
    RECT window_client;
    uint8_t overlapping;
    uint8_t solver_hit;
    uint8_t static_target;   /* 1: il secondo Rect non contribuisce alla velocita' relativa */
    uint8_t window_target;
    uint8_t window_bounds_valid;
} PbeCollider;

typedef struct PbeColliderEvent {
    PbeColliderFn callback;
    PbeRectWindowColliderFn window_callback;
    int32_t rect_id;
    int32_t collider_id;
    uint32_t window_sides;
    uint8_t window_target;
} PbeColliderEvent;

typedef void (*PbeRectWindowEventHook)(HWND window, int32_t id,
                                       uint32_t contact_now,
                                       uint32_t contact_swept,
                                       uint32_t outside_now);

typedef struct PbeRectBoundsUpdate {
    int32_t rect_id;
    float old_x, old_y, old_w, old_h;
    uint32_t contact_now, contact_swept, outside_now;
} PbeRectBoundsUpdate;

static PbeScene g_scene;
static uint8_t g_scene_block_vm;
static size_t g_scene_block_bytes;
static uint32_t g_limit_slots;
static uint32_t g_limit_colliders;
static uint32_t g_limit_palette;
static uint64_t g_rect_peak_bytes;
static uint16_t g_rect_active_tag;
static uint16_t *g_rect_tags;
static UINT32 g_rect_tags_cap;
#define PBE_RECT_LIMIT_SLOTS     0u
#define PBE_RECT_LIMIT_COLLIDERS 1u
#define PBE_RECT_LIMIT_PALETTE   2u
static HWND volatile g_scene_window;
static PVOID volatile g_rect_window_event_hook;
static PbeRectBoundsUpdate *g_rect_bounds_updates;
static UINT32 g_rect_bounds_update_capacity;
static int g_z_order_dirty;

static void NotifyRectWindowBoundsChange(int32_t id,
                                         float old_x, float old_y,
                                         float old_w, float old_h,
                                         int force);
static void ResetRectWindowBoundaryState(int32_t id);
static void BatchScratchFree(void);

#define COLLIDER_STACK_EVENTS 16u
#define COLLISION_SOLVER_MIN_PASSES 8u
#define RECT_EDGE_LEFT   0x01u
#define RECT_EDGE_RIGHT  0x02u
#define RECT_EDGE_TOP    0x04u
#define RECT_EDGE_BOTTOM 0x08u

static inline int IsAttached(PbeScene *d)
{
    return InterlockedCompareExchange(&d->attached, 0, 0) != 0;
}

/* La modalita' palette evita di espandere un colore per Rect nel frame caldo.
   Qualsiasi API generale che acquisisce il lock materializza una volta i colori
   negli array SoA tradizionali prima di leggere/modificare la scena. */
static inline uint32_t PbeRectColor8(float v)
{
    if (!(v > 0.0f)) return 0u;
    if (v >= 1.0f) return 255u;
    return (uint32_t)(v * 255.0f + 0.5f);
}

static void PbeRectPaletteMaterializeLocked(PbeScene *d)
{
    SceneMemory *S;
    UINT32 count;
    if (!d || (!d->palette_active && !d->borrow_active)) return;
    S = &d->scene;

    /* La corsia palette prende in prestito i buffer X/Y Python. Il renderer
       li copia direttamente nell'upload heap; prima di una qualsiasi API Rect
       generale materializziamo una sola volta la scena CPU e rilasciamo i puntatori. */
    if (d->palette_source_x && d->palette_source_y && d->used) {
        const size_t bytes = (size_t)d->used * sizeof(float);
        memcpy(S->x, d->palette_source_x, bytes);
        memcpy(S->y, d->palette_source_y, bytes);
    }
    d->palette_source_x = NULL;
    d->palette_source_y = NULL;

    if (d->borrow_active) {
        /* Colori pieni presi in prestito: scomponi RGBA8 nei float della scena. */
        const uint32_t *src = d->borrow_rgba8;
        if (src) {
            for (UINT32 i = 0; i < d->used; ++i) {
                const uint32_t c = src[i];
                S->r[i] = (float)(c & 255u) * (1.0f / 255.0f);
                S->g[i] = (float)((c >> 8) & 255u) * (1.0f / 255.0f);
                S->b[i] = (float)((c >> 16) & 255u) * (1.0f / 255.0f);
                S->a[i] = (float)(c >> 24) * (1.0f / 255.0f);
                S->rgba8[i] = c;
            }
        }
        d->borrow_rgba8 = NULL;
        d->borrow_active = 0;
        d->palette_active = 0;
        d->palette_count = 0u;
        d->rgba8_valid = src != NULL;
        d->instance_full_dirty = 1;
        d->render_pending = 1;
        return;
    }

    count = d->palette_count;
    if (!count || !d->palette_rgba) {
        d->palette_active = 0;
        d->palette_count = 0u;
        d->rgba8_valid = 0;
        d->instance_full_dirty = 1;
        d->render_pending = 1;
        return;
    }
    for (UINT32 i = 0; i < d->used; ++i) {
        const float *c = d->palette_rgba[i % count];
        UINT32 r = PbeRectColor8(c[0]);
        UINT32 g = PbeRectColor8(c[1]);
        UINT32 b = PbeRectColor8(c[2]);
        UINT32 a = PbeRectColor8(c[3]);
        S->r[i] = c[0]; S->g[i] = c[1];
        S->b[i] = c[2]; S->a[i] = c[3];
        S->rgba8[i] = r | (g << 8) | (b << 16) | (a << 24);
    }
    d->palette_active = 0;
    d->palette_count = 0u;
    d->rgba8_valid = 1;
    d->instance_full_dirty = 1;
    d->render_pending = 1;
}

static inline void PbeSceneLock(PbeScene *d)
{
    EnterCriticalSection(&d->lock);
    PbeRectPaletteMaterializeLocked(d);
}

static inline int Notify(PbeScene *d, unsigned what)
{
    PbeNotifyFn fn = d->notify;
    return fn ? fn(d->notify_ctx, what) : 1;
}

static PbeRectWindowEventHook GetRectWindowEventHook(void)
{
    return (PbeRectWindowEventHook)InterlockedCompareExchangePointer(
        &g_rect_window_event_hook, NULL, NULL);
}

static void RectBoundsNormalize(float x, float y, float w, float h,
                                float *left, float *top,
                                float *right, float *bottom)
{
    *left = x;
    *right = x + w;
    *top = y;
    *bottom = y + h;
    if (*right < *left) { float value = *left; *left = *right; *right = value; }
    if (*bottom < *top) { float value = *top; *top = *bottom; *bottom = value; }
}

static uint32_t RectWindowTouchMask(const RECT *client,
                                   float x, float y, float w, float h)
{
    float left, top, right, bottom;
    uint32_t mask = 0u;
    RectBoundsNormalize(x, y, w, h, &left, &top, &right, &bottom);
    if (left <= (float)client->left && right >= (float)client->left)
        mask |= RECT_EDGE_LEFT;
    if (left <= (float)client->right && right >= (float)client->right)
        mask |= RECT_EDGE_RIGHT;
    if (top <= (float)client->top && bottom >= (float)client->top)
        mask |= RECT_EDGE_TOP;
    if (top <= (float)client->bottom && bottom >= (float)client->bottom)
        mask |= RECT_EDGE_BOTTOM;
    return mask;
}

static uint32_t RectWindowSweptTouchMask(const RECT *client,
                                        float old_x, float old_y,
                                        float old_w, float old_h,
                                        float x, float y, float w, float h)
{
    float old_left, old_top, old_right, old_bottom;
    float left, top, right, bottom;
    float swept_left, swept_top, swept_right, swept_bottom;
    uint32_t old_mask, current_mask, mask = 0u;
    RectBoundsNormalize(old_x, old_y, old_w, old_h,
                        &old_left, &old_top, &old_right, &old_bottom);
    RectBoundsNormalize(x, y, w, h, &left, &top, &right, &bottom);
    old_mask = RectWindowTouchMask(client, old_x, old_y, old_w, old_h);
    current_mask = RectWindowTouchMask(client, x, y, w, h);
    swept_left = old_left < left ? old_left : left;
    swept_right = old_right > right ? old_right : right;
    swept_top = old_top < top ? old_top : top;
    swept_bottom = old_bottom > bottom ? old_bottom : bottom;

    if (!(old_mask & RECT_EDGE_LEFT) && !(current_mask & RECT_EDGE_LEFT) &&
        swept_left <= (float)client->left &&
        swept_right >= (float)client->left)
        mask |= RECT_EDGE_LEFT;
    if (!(old_mask & RECT_EDGE_RIGHT) && !(current_mask & RECT_EDGE_RIGHT) &&
        swept_left <= (float)client->right &&
        swept_right >= (float)client->right)
        mask |= RECT_EDGE_RIGHT;
    if (!(old_mask & RECT_EDGE_TOP) && !(current_mask & RECT_EDGE_TOP) &&
        swept_top <= (float)client->top &&
        swept_bottom >= (float)client->top)
        mask |= RECT_EDGE_TOP;
    if (!(old_mask & RECT_EDGE_BOTTOM) && !(current_mask & RECT_EDGE_BOTTOM) &&
        swept_top <= (float)client->bottom &&
        swept_bottom >= (float)client->bottom)
        mask |= RECT_EDGE_BOTTOM;
    return mask;
}

static uint32_t RectWindowOutsideMask(const RECT *client,
                                      float x, float y, float w, float h)
{
    float left, top, right, bottom;
    uint32_t mask = 0u;
    RectBoundsNormalize(x, y, w, h, &left, &top, &right, &bottom);
    if (right < (float)client->left) mask |= RECT_EDGE_LEFT;
    if (left > (float)client->right) mask |= RECT_EDGE_RIGHT;
    if (bottom < (float)client->top) mask |= RECT_EDGE_TOP;
    if (top > (float)client->bottom) mask |= RECT_EDGE_BOTTOM;
    return mask;
}

static int EnsureRectBoundsUpdateCapacity(UINT32 required)
{
    UINT32 capacity;
    size_t bytes;
    PbeRectBoundsUpdate *updates;
    if (required <= g_rect_bounds_update_capacity) return 1;
    capacity = g_rect_bounds_update_capacity ? g_rect_bounds_update_capacity : 16u;
    while (capacity < required) {
        if (capacity > UINT32_MAX / 2u) {
            capacity = required;
            break;
        }
        capacity *= 2u;
    }
    if (!CheckedMulSize((size_t)capacity, sizeof(*updates), &bytes)) return 0;
    updates = (PbeRectBoundsUpdate *)realloc(g_rect_bounds_updates, bytes);
    if (!updates) return 0;
    g_rect_bounds_updates = updates;
    g_rect_bounds_update_capacity = capacity;
    return 1;
}

static int BuildSceneMemory(UINT32 capacity, SceneMemory *m,
                            uint8_t *out_vm, size_t *out_bytes)
{
    size_t total = 0, bytes;
    size_t o_ids, o_x, o_y, o_w, o_h, o_corner_radius, o_z_index, o_border_style;
    size_t o_r, o_g, o_b, o_a, o_rgba8;
    size_t o_vx, o_vy, o_free, o_order, o_moving, o_dirty, o_summary;
    size_t o_sw, o_sh, o_alpha_target, o_alpha_speed;
    size_t o_path_x, o_path_y, o_path_speed, o_path_target_id, o_path_mask, o_path_mode;
    size_t o_cdata, o_cint, o_ctim, o_ccnt, o_cidx, o_anim, o_internal, o_material;
    UINT32 words = (capacity + 63u) / 64u;
    UINT32 summary_words = (words + 63u) / 64u;

#define LAYOUT_ARRAY(offset, type, count) \
    do { \
        do { size_t arr_align = _Alignof(type) < 64u ? 64u : _Alignof(type); \
             size_t aligned = AlignSize(total, arr_align); \
             if (total && !aligned) return 0; \
             total = aligned; } while (0); \
        (offset) = total; \
        if (!CheckedMulSize((size_t)(count), sizeof(type), &bytes) || \
            !CheckedAddSize(total, bytes, &total)) return 0; \
    } while (0)

    memset(m, 0, sizeof(*m));
    LAYOUT_ARRAY(o_ids, int32_t, capacity);
    LAYOUT_ARRAY(o_x, float, capacity);
    LAYOUT_ARRAY(o_y, float, capacity);
    LAYOUT_ARRAY(o_w, float, capacity);
    LAYOUT_ARRAY(o_h, float, capacity);
    LAYOUT_ARRAY(o_corner_radius, float, capacity);
    LAYOUT_ARRAY(o_z_index, int32_t, capacity);
    LAYOUT_ARRAY(o_material, uint8_t, capacity);
    LAYOUT_ARRAY(o_border_style, PbeRectBorderStyle, capacity);
    LAYOUT_ARRAY(o_r, float, capacity);
    LAYOUT_ARRAY(o_g, float, capacity);
    LAYOUT_ARRAY(o_b, float, capacity);
    LAYOUT_ARRAY(o_a, float, capacity);
    LAYOUT_ARRAY(o_rgba8, uint32_t, capacity);
    LAYOUT_ARRAY(o_vx, float, capacity);
    LAYOUT_ARRAY(o_vy, float, capacity);
    LAYOUT_ARRAY(o_sw, float, capacity);
    LAYOUT_ARRAY(o_sh, float, capacity);
    LAYOUT_ARRAY(o_alpha_target, float, capacity);
    LAYOUT_ARRAY(o_alpha_speed, float, capacity);
    LAYOUT_ARRAY(o_path_x, float, capacity);
    LAYOUT_ARRAY(o_path_y, float, capacity);
    LAYOUT_ARRAY(o_path_speed, float, capacity);
    LAYOUT_ARRAY(o_path_target_id, int32_t, capacity);
    LAYOUT_ARRAY(o_path_mask, uint32_t, capacity);
    LAYOUT_ARRAY(o_path_mode, uint8_t, capacity);
    LAYOUT_ARRAY(o_cdata, float *, capacity);
    LAYOUT_ARRAY(o_cint, float, capacity);
    LAYOUT_ARRAY(o_ctim, float, capacity);
    LAYOUT_ARRAY(o_ccnt, uint32_t, capacity);
    LAYOUT_ARRAY(o_cidx, uint32_t, capacity);
    LAYOUT_ARRAY(o_anim, uint8_t, capacity);
    LAYOUT_ARRAY(o_internal, uint8_t, capacity);
    LAYOUT_ARRAY(o_free, int32_t, capacity);
    LAYOUT_ARRAY(o_order, int32_t, capacity);
    LAYOUT_ARRAY(o_moving, int32_t, capacity);
    LAYOUT_ARRAY(o_dirty, uint64_t, words);
    LAYOUT_ARRAY(o_summary, uint64_t, summary_words);
#undef LAYOUT_ARRAY

    m->block = PbeMemAllocZero(total, out_vm);
    if (!m->block) return 0;
    if (out_bytes) *out_bytes = total;
    m->ids = (int32_t *)((uint8_t *)m->block + o_ids);
    m->x = (float *)((uint8_t *)m->block + o_x);
    m->y = (float *)((uint8_t *)m->block + o_y);
    m->w = (float *)((uint8_t *)m->block + o_w);
    m->h = (float *)((uint8_t *)m->block + o_h);
    m->corner_radius = (float *)((uint8_t *)m->block + o_corner_radius);
    m->z_index = (int32_t *)((uint8_t *)m->block + o_z_index);
    m->material = (uint8_t *)m->block + o_material;
    m->border_style = (PbeRectBorderStyle *)((uint8_t *)m->block + o_border_style);
    m->r = (float *)((uint8_t *)m->block + o_r);
    m->g = (float *)((uint8_t *)m->block + o_g);
    m->b = (float *)((uint8_t *)m->block + o_b);
    m->a = (float *)((uint8_t *)m->block + o_a);
    m->rgba8 = (uint32_t *)((uint8_t *)m->block + o_rgba8);
    m->vx = (float *)((uint8_t *)m->block + o_vx);
    m->vy = (float *)((uint8_t *)m->block + o_vy);
    m->sw = (float *)((uint8_t *)m->block + o_sw);
    m->sh = (float *)((uint8_t *)m->block + o_sh);
    m->alpha_target = (float *)((uint8_t *)m->block + o_alpha_target);
    m->alpha_speed = (float *)((uint8_t *)m->block + o_alpha_speed);
    m->path_x = (float *)((uint8_t *)m->block + o_path_x);
    m->path_y = (float *)((uint8_t *)m->block + o_path_y);
    m->path_speed = (float *)((uint8_t *)m->block + o_path_speed);
    m->path_target_id = (int32_t *)((uint8_t *)m->block + o_path_target_id);
    m->path_mask = (uint32_t *)((uint8_t *)m->block + o_path_mask);
    m->path_mode = (uint8_t *)((uint8_t *)m->block + o_path_mode);
    m->col_data = (float **)((uint8_t *)m->block + o_cdata);
    m->col_interval = (float *)((uint8_t *)m->block + o_cint);
    m->col_timer = (float *)((uint8_t *)m->block + o_ctim);
    m->col_count = (uint32_t *)((uint8_t *)m->block + o_ccnt);
    m->col_index = (uint32_t *)((uint8_t *)m->block + o_cidx);
    m->anim = (uint8_t *)((uint8_t *)m->block + o_anim);
    m->internal = (uint8_t *)((uint8_t *)m->block + o_internal);
    m->free_next = (int32_t *)((uint8_t *)m->block + o_free);
    m->order_pos = (int32_t *)((uint8_t *)m->block + o_order);
    m->moving_pos = (int32_t *)((uint8_t *)m->block + o_moving);
    m->dirty_bits = (uint64_t *)((uint8_t *)m->block + o_dirty);
    m->dirty_summary = (uint64_t *)((uint8_t *)m->block + o_summary);
    /* Le sentinelle vengono inizializzate quando uno slot diventa attivo.
       Non toccare l'intera capacita' riservata: la coda non usata resta fredda. */
    return 1;
}

static void RectNotePeakLocked(PbeScene *d, uint64_t bytes)
{
    (void)d;
    if (bytes > g_rect_peak_bytes) g_rect_peak_bytes = bytes;
}

static uint64_t RectCurrentBytesLocked(PbeScene *d)
{
    uint64_t bytes = (uint64_t)g_scene_block_bytes;
    bytes += (uint64_t)d->render_capacity * sizeof(UINT32);
    bytes += (uint64_t)d->collider_capacity * sizeof(PbeCollider);
    bytes += (uint64_t)d->palette_capacity * (4u * sizeof(float) + sizeof(uint32_t));
    bytes += (uint64_t)d->hash_capacity * (sizeof(int32_t) * 2u);
    bytes += (uint64_t)d->extrude_capacity * sizeof(PbeRectExtrude);
    bytes += (uint64_t)d->blend_capacity * sizeof(uint8_t);
    bytes += (uint64_t)d->clip_capacity * sizeof(uint16_t);
    bytes += (uint64_t)g_rect_tags_cap * sizeof(uint16_t);
    return bytes;
}

static int RectEnsureTagsLocked(UINT32 need)
{
    if (!g_rect_active_tag && !g_rect_tags) return 1;
    if (need <= g_rect_tags_cap) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_rect_tags, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_rect_tags_cap, 0, (size_t)(cap - g_rect_tags_cap) * sizeof(uint16_t));
    g_rect_tags = nx;
    g_rect_tags_cap = cap;
    return 1;
}

static int RectEnsureBlendLocked(PbeScene *d, UINT32 need)
{
    if (need <= d->blend_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint8_t *nx = (uint8_t *)realloc(d->blend_mode, (size_t)cap * sizeof(uint8_t));
    if (!nx) return 0;
    memset(nx + d->blend_capacity, 0, (size_t)(cap - d->blend_capacity) * sizeof(uint8_t));
    d->blend_mode = nx;
    d->blend_capacity = cap;
    return 1;
}

static int RectEnsureClipLocked(PbeScene *d, UINT32 need)
{
    if (need <= d->clip_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(d->clip_id, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + d->clip_capacity, 0, (size_t)(cap - d->clip_capacity) * sizeof(uint16_t));
    d->clip_id = nx;
    d->clip_capacity = cap;
    return 1;
}

static void SceneRelease(PbeScene *d)
{
    if (d->scene.col_data)
        for (UINT32 i = 0; i < d->used; ++i) free(d->scene.col_data[i]);
    PbeMemFree(d->scene.block, g_scene_block_vm);
    g_scene_block_vm = 0u;
    g_scene_block_bytes = 0u;
    memset(&d->scene, 0, sizeof(d->scene));
    d->scene_capacity = 0;
    d->dirty_words = 0;
    d->dirty_summary_words = 0;
    d->dirty_count = 0;
    d->rgba8_valid = 0;
}

static void SceneInstall(PbeScene *d, SceneMemory *m, UINT32 capacity,
                         uint8_t new_vm, size_t new_bytes)
{
    PbeMemFree(d->scene.block, g_scene_block_vm);
    d->scene = *m;
    g_scene_block_vm = new_vm;
    g_scene_block_bytes = new_bytes;
    memset(m, 0, sizeof(*m));
    d->scene_capacity = capacity;
    d->dirty_words = (capacity + 63u) / 64u;
    d->dirty_summary_words = (d->dirty_words + 63u) / 64u;
}

static int SceneEnsureCapacity(PbeScene *d, UINT32 required)
{
    SceneMemory next;
    UINT32 new_capacity;
    uint8_t new_vm = 0u;
    size_t new_bytes = 0u;
    size_t copy_bytes;
    if (g_limit_slots && required > g_limit_slots) return 0;
    if (required <= d->scene_capacity) return 1;
    new_capacity = NextPowerOfTwo(required);
    if (!new_capacity) return 0;
    if (g_limit_slots && new_capacity > g_limit_slots) new_capacity = g_limit_slots;
    if (!BuildSceneMemory(new_capacity, &next, &new_vm, &new_bytes)) return 0;
    if (d->used) {
#define COPY_SCENE(field, type) \
        do { copy_bytes = (size_t)d->used * sizeof(type); \
             memcpy(next.field, d->scene.field, copy_bytes); } while (0)
        COPY_SCENE(ids, int32_t);
        COPY_SCENE(x, float); COPY_SCENE(y, float);
        COPY_SCENE(w, float); COPY_SCENE(h, float);
        COPY_SCENE(corner_radius, float);
        COPY_SCENE(z_index, int32_t);
        COPY_SCENE(material, uint8_t);
        COPY_SCENE(border_style, PbeRectBorderStyle);
        COPY_SCENE(r, float); COPY_SCENE(g, float);
        COPY_SCENE(b, float); COPY_SCENE(a, float);
        COPY_SCENE(rgba8, uint32_t);
        COPY_SCENE(vx, float); COPY_SCENE(vy, float);
        COPY_SCENE(sw, float); COPY_SCENE(sh, float);
        COPY_SCENE(alpha_target, float); COPY_SCENE(alpha_speed, float);
        COPY_SCENE(path_x, float); COPY_SCENE(path_y, float);
        COPY_SCENE(path_speed, float); COPY_SCENE(path_target_id, int32_t);
        COPY_SCENE(path_mask, uint32_t); COPY_SCENE(path_mode, uint8_t);
        COPY_SCENE(col_data, float *);
        COPY_SCENE(col_interval, float); COPY_SCENE(col_timer, float);
        COPY_SCENE(col_count, uint32_t); COPY_SCENE(col_index, uint32_t);
        COPY_SCENE(anim, uint8_t);
        COPY_SCENE(internal, uint8_t);
        COPY_SCENE(free_next, int32_t);
        COPY_SCENE(order_pos, int32_t);
        COPY_SCENE(moving_pos, int32_t);
#undef COPY_SCENE
    }
    if (d->dirty_words) {
        memcpy(next.dirty_bits, d->scene.dirty_bits,
               (size_t)d->dirty_words * sizeof(uint64_t));
        memcpy(next.dirty_summary, d->scene.dirty_summary,
               (size_t)d->dirty_summary_words * sizeof(uint64_t));
    }
    SceneInstall(d, &next, new_capacity, new_vm, new_bytes);
    if (d->extrude && new_capacity > d->extrude_capacity) {
        PbeRectExtrude *nx = (PbeRectExtrude *)realloc(
            d->extrude, (size_t)new_capacity * sizeof(*d->extrude));
        if (nx) {
            memset(nx + d->extrude_capacity, 0,
                   (size_t)(new_capacity - d->extrude_capacity) * sizeof(*nx));
            d->extrude = nx;
            d->extrude_capacity = new_capacity;
            d->extrude_dirty = 1;
        }
    }
    if (d->blend_mode && new_capacity > d->blend_capacity) (void)RectEnsureBlendLocked(d, new_capacity);
    if (d->clip_id && new_capacity > d->clip_capacity) (void)RectEnsureClipLocked(d, new_capacity);
    if (g_rect_tags && new_capacity > g_rect_tags_cap) (void)RectEnsureTagsLocked(new_capacity);
    RectNotePeakLocked(d, RectCurrentBytesLocked(d));
    return 1;
}

static int SceneShrinkCapacity(PbeScene *d, UINT32 new_capacity)
{
    SceneMemory next;
    uint8_t new_vm = 0u;
    size_t new_bytes = 0u;
    if (!new_capacity || new_capacity >= d->scene_capacity) return 1;
    if (!BuildSceneMemory(new_capacity, &next, &new_vm, &new_bytes)) return 0;
    if (d->count) {
#define COPY_ACTIVE(field, type) \
        memcpy(next.field, d->scene.field, (size_t)d->count * sizeof(type))
        COPY_ACTIVE(ids, int32_t);
        COPY_ACTIVE(x, float); COPY_ACTIVE(y, float);
        COPY_ACTIVE(w, float); COPY_ACTIVE(h, float);
        COPY_ACTIVE(corner_radius, float);
        COPY_ACTIVE(z_index, int32_t);
        COPY_ACTIVE(material, uint8_t);
        COPY_ACTIVE(border_style, PbeRectBorderStyle);
        COPY_ACTIVE(r, float); COPY_ACTIVE(g, float);
        COPY_ACTIVE(b, float); COPY_ACTIVE(a, float);
        COPY_ACTIVE(rgba8, uint32_t);
        COPY_ACTIVE(vx, float); COPY_ACTIVE(vy, float);
        COPY_ACTIVE(sw, float); COPY_ACTIVE(sh, float);
        COPY_ACTIVE(alpha_target, float); COPY_ACTIVE(alpha_speed, float);
        COPY_ACTIVE(path_x, float); COPY_ACTIVE(path_y, float);
        COPY_ACTIVE(path_speed, float); COPY_ACTIVE(path_target_id, int32_t);
        COPY_ACTIVE(path_mask, uint32_t); COPY_ACTIVE(path_mode, uint8_t);
        COPY_ACTIVE(col_data, float *);
        COPY_ACTIVE(col_interval, float); COPY_ACTIVE(col_timer, float);
        COPY_ACTIVE(col_count, uint32_t); COPY_ACTIVE(col_index, uint32_t);
        COPY_ACTIVE(anim, uint8_t);
        COPY_ACTIVE(internal, uint8_t);
        COPY_ACTIVE(free_next, int32_t);
        COPY_ACTIVE(order_pos, int32_t);
        COPY_ACTIVE(moving_pos, int32_t);
#undef COPY_ACTIVE
    }
    SceneInstall(d, &next, new_capacity, new_vm, new_bytes);
    d->used = d->count;
    d->free_top = EMPTY_SLOT;
    d->free_count = 0;
    d->dirty_count = 0;
    memset(d->scene.dirty_bits, 0, (size_t)d->dirty_words * sizeof(uint64_t));
    memset(d->scene.dirty_summary, 0,
           (size_t)d->dirty_summary_words * sizeof(uint64_t));
    d->instance_full_dirty = 1;
    if (d->border_count || d->material_used || d->rotation_count)
        d->border_style_dirty = 1;
    if (d->extrude && new_capacity < d->extrude_capacity) {
        PbeRectExtrude *nx = (PbeRectExtrude *)realloc(
            d->extrude, (size_t)new_capacity * sizeof(*d->extrude));
        if (nx) {
            d->extrude = nx;
            d->extrude_capacity = new_capacity;
        }
        d->extrude_dirty = 1;
    }
    return 1;
}

static UINT32 HashMix(int32_t id)
{
    uint32_t x = (uint32_t)id;
    x ^= x >> 16;
    x *= 0x7FEB352Du;
    x ^= x >> 15;
    x *= 0x846CA68Bu;
    x ^= x >> 16;
    return x;
}

static int32_t HashFindEntry(const PbeScene *d, int32_t id)
{
    UINT32 mask, index, probes;
    if (!d->hash_capacity) return EMPTY_SLOT;
    mask = d->hash_capacity - 1u;
    index = HashMix(id) & mask;
    for (probes = 0; probes < d->hash_capacity; ++probes) {
        int32_t slot = d->hash_slots[index];
        if (slot == EMPTY_SLOT) return EMPTY_SLOT;
        if (d->hash_ids[index] == id) return (int32_t)index;
        index = (index + 1u) & mask;
    }
    return EMPTY_SLOT;
}

static int32_t HashFindSlot(const PbeScene *d, int32_t id)
{
    if (d->direct_id_map) {
        int64_t slot = (int64_t)id - d->direct_id_base;
        if (slot >= 0 && (uint64_t)slot < d->used &&
            d->scene.order_pos[(UINT32)slot] != EMPTY_SLOT &&
            !d->scene.internal[(UINT32)slot])
            return (int32_t)slot;
        return EMPTY_SLOT;
    }
    int32_t entry = HashFindEntry(d, id);
    return entry == EMPTY_SLOT ? EMPTY_SLOT : d->hash_slots[entry];
}

static void HashInsertRaw(int32_t *ids, int32_t *slots, UINT32 capacity,
                          int32_t id, int32_t slot)
{
    UINT32 mask = capacity - 1u;
    UINT32 index = HashMix(id) & mask;
    while (slots[index] != EMPTY_SLOT) index = (index + 1u) & mask;
    ids[index] = id;
    slots[index] = slot;
}

static int HashResize(PbeScene *d, UINT32 new_capacity)
{
    size_t entries, bytes;
    int32_t *block;
    UINT32 slot;
    if (new_capacity < MIN_CAPACITY) new_capacity = MIN_CAPACITY;
    if (new_capacity > UINT32_C(0x40000000) ||
        (new_capacity & (new_capacity - 1u)) != 0u) return 0;
    if (!CheckedMulSize((size_t)new_capacity, 2u, &entries) ||
        !CheckedMulSize(entries, sizeof(int32_t), &bytes)) return 0;
    block = (int32_t *)malloc(bytes);
    if (!block) return 0;
    int32_t *ids = block;
    int32_t *slots = block + new_capacity;
    for (UINT32 i = 0; i < new_capacity; ++i) slots[i] = EMPTY_SLOT;
    for (slot = 0; slot < d->used; ++slot) {
        if (d->scene.order_pos[slot] != EMPTY_SLOT && !d->scene.internal[slot])
            HashInsertRaw(ids, slots, new_capacity, d->scene.ids[slot], (int32_t)slot);
    }
    free(d->hash_block);
    d->hash_block = block;
    d->hash_ids = ids;
    d->hash_slots = slots;
    d->hash_capacity = new_capacity;
    return 1;
}

static int HashEnsureInsert(PbeScene *d)
{
    UINT32 required = d->hash_count + 1u;
    UINT32 target;
    if (d->hash_count >= UINT32_C(0x40000000)) return 0;
    if (!d->hash_capacity) return HashResize(d, MIN_CAPACITY);
    if (required <= d->hash_capacity / 2u) return 1;
    if (d->hash_capacity >= UINT32_C(0x40000000)) return 0;
    target = d->hash_capacity * 2u;
    return HashResize(d, target);
}

static int HashInsert(PbeScene *d, int32_t id, int32_t slot)
{
    UINT32 mask, index, probes;
    if (!d->hash_capacity || d->hash_count >= d->hash_capacity / 2u) return 0;
    mask = d->hash_capacity - 1u;
    index = HashMix(id) & mask;
    for (probes = 0; probes < d->hash_capacity; ++probes) {
        if (d->hash_slots[index] == EMPTY_SLOT) {
            d->hash_ids[index] = id;
            d->hash_slots[index] = slot;
            ++d->hash_count;
            return 1;
        }
        index = (index + 1u) & mask;
    }
    return 0;
}

static void HashRemove(PbeScene *d, int32_t id)
{
    int32_t found;
    UINT32 mask, hole, scan;

    /* In direct-ID mode the hash table is not on the lookup path and may be
       absent (or stale from a previous hashed scene). Keep only the public
       object count; HashResize rebuilds the table if a non-contiguous ID is
       inserted later. */
    if (d->direct_id_map) {
        if (d->hash_count) --d->hash_count;
        return;
    }

    found = HashFindEntry(d, id);
    if (found == EMPTY_SLOT) return;
    if (d->hash_count) --d->hash_count;
    mask = d->hash_capacity - 1u;
    hole = (UINT32)found;
    scan = (hole + 1u) & mask;
    while (d->hash_slots[scan] != EMPTY_SLOT) {
        UINT32 home = HashMix(d->hash_ids[scan]) & mask;
        UINT32 scan_distance = (scan - home) & mask;
        UINT32 hole_distance = (hole - home) & mask;
        if (scan_distance >= hole_distance) {
            d->hash_ids[hole] = d->hash_ids[scan];
            d->hash_slots[hole] = d->hash_slots[scan];
            hole = scan;
        }
        scan = (scan + 1u) & mask;
    }
    d->hash_slots[hole] = EMPTY_SLOT;
}

static void HashUpdateSlot(PbeScene *d, int32_t id, int32_t new_slot)
{
    int32_t entry = HashFindEntry(d, id);
    if (entry != EMPTY_SLOT) d->hash_slots[entry] = new_slot;
}

static void DirtyMark(PbeScene *d, UINT32 slot)
{
    UINT32 word = slot >> 6;
    uint64_t bit = UINT64_C(1) << (slot & 63u);
    if (!d->scene.dirty_bits[word])
        d->scene.dirty_summary[word >> 6] |= UINT64_C(1) << (word & 63u);
    if (!(d->scene.dirty_bits[word] & bit)) {
        d->scene.dirty_bits[word] |= bit;
        ++d->dirty_count;
    }
}

static void DirtyClear(PbeScene *d, UINT32 slot)
{
    UINT32 word = slot >> 6;
    uint64_t bit = UINT64_C(1) << (slot & 63u);
    if (d->scene.dirty_bits[word] & bit) {
        d->scene.dirty_bits[word] &= ~bit;
        if (!d->scene.dirty_bits[word])
            d->scene.dirty_summary[word >> 6] &=
                ~(UINT64_C(1) << (word & 63u));
        --d->dirty_count;
    }
}

static int RenderEnsureCapacity(PbeScene *d, UINT32 required)
{
    UINT32 capacity;
    size_t bytes;
    UINT32 *next;
    if (required <= d->render_capacity) return 1;
    if (!required) return 0;
    capacity = NextPowerOfTwo(required);
    if (!capacity || !CheckedMulSize((size_t)capacity, sizeof(UINT32), &bytes)) return 0;
    next = (UINT32 *)realloc(d->render_order, bytes);
    if (!next) return 0;
    d->render_order = next;
    d->render_capacity = capacity;
    return 1;
}

static int ColliderEnsureCapacity(PbeScene *d, UINT32 required)
{
    UINT32 capacity;
    size_t bytes;
    PbeCollider *next;
    if (g_limit_colliders && required > g_limit_colliders) return 0;
    if (required <= d->collider_capacity) return 1;
    if (d->collider_capacity > UINT32_MAX / 2u) return 0;
    capacity = d->collider_capacity ? d->collider_capacity * 2u : 8u;
    if (capacity < required) capacity = NextPowerOfTwo(required);
    if (g_limit_colliders && capacity > g_limit_colliders) capacity = g_limit_colliders;
    if (!capacity ||
        !CheckedMulSize((size_t)capacity, sizeof(PbeCollider), &bytes)) return 0;
    next = (PbeCollider *)realloc(d->colliders, bytes);
    if (!next) return 0;
    d->colliders = next;
    d->collider_capacity = capacity;
    return 1;
}

static int ColliderFindPairIndex(const PbeScene *d, int32_t rect_id, int32_t target_id, uint8_t win)
{
    (void)d;
    return ColFindPairIndex(rect_id, target_id, win);
}

static int ColliderRemoveAtLocked(PbeScene *d, UINT32 index, int restore_target);
static int AnimSync(PbeScene *d, UINT32 slot);

/* Converte un Rect nei suoi bordi geometrici reali. I confronti sono in
   double per evitare che x+w/y+h perdano precisione vicino ai bordi. */
static int AabbEdges(float x, float y, float w, float h, double e[4])
{
    double x2, y2;
    if (!isfinite(x) || !isfinite(y) || !isfinite(w) || !isfinite(h))
        return 0;
    x2 = (double)x + (double)w;
    y2 = (double)y + (double)h;
    e[0] = (double)x < x2 ? (double)x : x2; /* left   */
    e[1] = (double)y < y2 ? (double)y : y2; /* top    */
    e[2] = (double)x > x2 ? (double)x : x2; /* right  */
    e[3] = (double)y > y2 ? (double)y : y2; /* bottom */
    return 1; /* anche un Rect di area zero puo' allargarsi nel tratto swept */
}

/* Rettangoli semi-aperti [left,right) x [top,bottom): il semplice contatto
   tra due bordi non e' una collisione; basta invece una sovrapposizione
   positiva, anche inferiore a un pixel. */
static int AabbOverlaps(float ax, float ay, float aw, float ah,
                        float bx, float by, float bw, float bh)
{
    double a[4], b[4];
    if (!AabbEdges(ax, ay, aw, ah, a) ||
        !AabbEdges(bx, by, bw, bh, b))
        return 0;
    return a[0] < a[2] && a[1] < a[3] &&
           b[0] < b[2] && b[1] < b[3] &&
           a[0] < b[2] && b[0] < a[2] &&
           a[1] < b[3] && b[1] < a[3];
}

/* Interseca [lo, hi] con i tempi in cui f(t)<=0, con f lineare.
   La forma inclusiva serve a rilevare anche il primo contatto esatto a t=1:
   il Rect viene fermato sul bordo prima che entri nella hitbox. */
static int RestrictLinearLessOrEqualZero(double f0, double f1,
                                         double *lo, double *hi)
{
    double delta = f1 - f0;
    double crossing;
    if (delta == 0.0) return f0 <= 0.0;
    crossing = -f0 / delta;
    if (delta > 0.0) {
        if (crossing < *lo) return 0;
        if (crossing < *hi) *hi = crossing;
    } else {
        if (crossing > *hi) return 0;
        if (crossing > *lo) *lo = crossing;
    }
    return *lo <= *hi;
}

/* Calcola il primo istante d'impatto tra due AABB che si muovono linearmente
   dal precedente al nuovo stato. Restituisce t in [0,1].

   A differenza del solo test swept, restituisce anche il tempo di ingresso:
   CollidersCheck puo' cosi' riportare il Rect sorgente al punto di contatto
   prima di chiamare Python. Il flag entering evita di trattare come impatto
   un contatto statico tra due bordi che non si stanno avvicinando. */
static int AabbSweptTimeOfImpact(
    float ax0, float ay0, float aw0, float ah0,
    float ax1, float ay1, float aw1, float ah1,
    float bx0, float by0, float bw0, float bh0,
    float bx1, float by1, float bw1, float bh1,
    double *time_of_impact)
{
    double a0[4], a1[4], b0[4], b1[4];
    double lo = 0.0, hi = 1.0;
    double f0, f1;
    int entering = 0;

    if (!time_of_impact ||
        !AabbEdges(ax0, ay0, aw0, ah0, a0) ||
        !AabbEdges(ax1, ay1, aw1, ah1, a1) ||
        !AabbEdges(bx0, by0, bw0, bh0, b0) ||
        !AabbEdges(bx1, by1, bw1, bh1, b1))
        return 0;

    /* A.left <= B.right */
    f0 = a0[0] - b0[2]; f1 = a1[0] - b1[2];
    if (f0 > 0.0 && f1 <= 0.0) entering = 1;
    if (f0 == 0.0 && f1 < 0.0) entering = 1;
    if (!RestrictLinearLessOrEqualZero(f0, f1, &lo, &hi)) return 0;

    /* B.left <= A.right */
    f0 = b0[0] - a0[2]; f1 = b1[0] - a1[2];
    if (f0 > 0.0 && f1 <= 0.0) entering = 1;
    if (f0 == 0.0 && f1 < 0.0) entering = 1;
    if (!RestrictLinearLessOrEqualZero(f0, f1, &lo, &hi)) return 0;

    /* A.top <= B.bottom */
    f0 = a0[1] - b0[3]; f1 = a1[1] - b1[3];
    if (f0 > 0.0 && f1 <= 0.0) entering = 1;
    if (f0 == 0.0 && f1 < 0.0) entering = 1;
    if (!RestrictLinearLessOrEqualZero(f0, f1, &lo, &hi)) return 0;

    /* B.top <= A.bottom */
    f0 = b0[1] - a0[3]; f1 = b1[1] - a1[3];
    if (f0 > 0.0 && f1 <= 0.0) entering = 1;
    if (f0 == 0.0 && f1 < 0.0) entering = 1;
    if (!RestrictLinearLessOrEqualZero(f0, f1, &lo, &hi)) return 0;

    if (!entering || lo > hi) return 0;
    if (lo < 0.0) lo = 0.0;
    if (lo > 1.0) lo = 1.0;
    *time_of_impact = lo;
    return 1;
}

/* Swept AABB per il solver: lavora sulle velocita' relative e restituisce
   anche l'asse (o gli assi, per un angolo) che non puo' oltrepassare.
   I Rect restano semi-aperti: il contatto esatto e' consentito, la
   penetrazione no. */
static int AabbSweptVelocityImpact(float ax, float ay, float aw, float ah,
                                   float avx, float avy,
                                   float bx, float by, float bw, float bh,
                                   float bvx, float bvy, double seconds,
                                   double *time_of_impact, UINT32 *normal_mask)
{
    double a[4], b[4];
    double dx, dy, x_entry, x_exit, y_entry, y_exit, entry, exit;

    if (!time_of_impact || !normal_mask || seconds <= 0.0 ||
        !AabbEdges(ax, ay, aw, ah, a) || !AabbEdges(bx, by, bw, bh, b) ||
        AabbOverlaps(ax, ay, aw, ah, bx, by, bw, bh))
        return 0;

    dx = ((double)avx - (double)bvx) * seconds;
    dy = ((double)avy - (double)bvy) * seconds;

    if (dx > 0.0) {
        x_entry = (b[0] - a[2]) / dx;
        x_exit  = (b[2] - a[0]) / dx;
    } else if (dx < 0.0) {
        x_entry = (b[2] - a[0]) / dx;
        x_exit  = (b[0] - a[2]) / dx;
    } else {
        if (a[2] <= b[0] || b[2] <= a[0]) return 0;
        x_entry = -INFINITY;
        x_exit = INFINITY;
    }

    if (dy > 0.0) {
        y_entry = (b[1] - a[3]) / dy;
        y_exit  = (b[3] - a[1]) / dy;
    } else if (dy < 0.0) {
        y_entry = (b[3] - a[1]) / dy;
        y_exit  = (b[1] - a[3]) / dy;
    } else {
        if (a[3] <= b[1] || b[3] <= a[1]) return 0;
        y_entry = -INFINITY;
        y_exit = INFINITY;
    }

    entry = x_entry > y_entry ? x_entry : y_entry;
    exit = x_exit < y_exit ? x_exit : y_exit;
    if (entry < 0.0 || entry > 1.0 || entry > exit) return 0;

    *time_of_impact = entry;
    if (x_entry > y_entry) *normal_mask = MOVE_X;
    else if (y_entry > x_entry) *normal_mask = MOVE_Y;
    else *normal_mask = MOVE_X | MOVE_Y; /* angolo esatto */
    return 1;
}

static int WindowBoundsVelocityImpact(float x, float y, float w, float h,
                                      float vx, float vy, const RECT *client,
                                      double seconds, double *time_of_impact,
                                      UINT32 *normal_mask)
{
    double edges[4];
    double dx = (double)vx * seconds;
    double dy = (double)vy * seconds;
    double tx = INFINITY, ty = INFINITY;

    if (!client ||
        !AabbEdges(x, y, w, h, edges))
        return 0;

    if (dx > 0.0) {
        if (edges[2] >= (double)client->right)
            tx = 0.0;
        else if (edges[2] + dx >= (double)client->right)
            tx = ((double)client->right - edges[2]) / dx;
    } else if (dx < 0.0) {
        if (edges[0] <= (double)client->left)
            tx = 0.0;
        else if (edges[0] + dx <= (double)client->left)
            tx = ((double)client->left - edges[0]) / dx;
    }

    if (dy > 0.0) {
        if (edges[3] >= (double)client->bottom)
            ty = 0.0;
        else if (edges[3] + dy >= (double)client->bottom)
            ty = ((double)client->bottom - edges[3]) / dy;
    } else if (dy < 0.0) {
        if (edges[1] <= (double)client->top)
            ty = 0.0;
        else if (edges[1] + dy <= (double)client->top)
            ty = ((double)client->top - edges[1]) / dy;
    }

    if (tx > 1.0 && ty > 1.0)
        return 0;
    if (tx <= ty) {
        *time_of_impact = tx;
        *normal_mask = MOVE_X;
    } else {
        *time_of_impact = ty;
        *normal_mask = MOVE_Y;
    }
    return 1;
}

static double RectEffectiveRadius(float w, float h, float r)
{
    double aw = fabs((double)w);
    double ah = fabs((double)h);
    double max_r;
    if (!(r > 0.0f) || !isfinite((double)r) || aw <= 0.0 || ah <= 0.0)
        return 0.0;
    max_r = (aw < ah ? aw : ah) * 0.5;
    return (double)r < max_r ? (double)r : max_r;
}

static double RectSlotAngle(const PbeScene *d, UINT32 slot)
{
    const UINT32 code = (d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >>
                        PBE_RECT_ROTATION_SHIFT;
    return code ? (double)code * (6.28318530717958647692 / 4096.0) : 0.0;
}

static double PointToObbDistSq(double px, double py,
                               double cx, double cy,
                               double hx, double hy,
                               double cs, double sn)
{
    double rx = px - cx;
    double ry = py - cy;
    double lx = fabs(rx * cs + ry * sn) - hx;
    double ly = fabs(-rx * sn + ry * cs) - hy;
    if (lx < 0.0) lx = 0.0;
    if (ly < 0.0) ly = 0.0;
    return lx * lx + ly * ly;
}

/* Distanza euclidea al quadrato tra due core OBB (accetta anche hx==0 o hy==0
   per cerchi e pillole, dove il core degenera in punto o segmento). */
static double CoreObbDistanceSq(double cxa, double cya, double hxa, double hya,
                                double csa, double sna,
                                double cxb, double cyb, double hxb, double hyb,
                                double csb, double snb)
{
    const double dx = cxb - cxa;
    const double dy = cyb - cya;
    const double axes[4][2] = {
        { csa, sna }, { -sna, csa },
        { csb, snb }, { -snb, csb }
    };
    int separated = 0;
    for (int i = 0; i < 4; ++i) {
        const double ax = axes[i][0], ay = axes[i][1];
        const double dist = fabs(dx * ax + dy * ay);
        const double pa = hxa * fabs(csa * ax + sna * ay) +
                          hya * fabs(-sna * ax + csa * ay);
        const double pb = hxb * fabs(csb * ax + snb * ay) +
                          hyb * fabs(-snb * ax + csb * ay);
        if (dist > pa + pb) {
            separated = 1;
            break;
        }
    }
    if (!separated) return 0.0;

    {
        double best = INFINITY;
        const double sx[4] = { -1.0,  1.0,  1.0, -1.0 };
        const double sy[4] = { -1.0, -1.0,  1.0,  1.0 };
        for (int i = 0; i < 4; ++i) {
            double vx = cxa + sx[i] * hxa * csa - sy[i] * hya * sna;
            double vy = cya + sx[i] * hxa * sna + sy[i] * hya * csa;
            double d2 = PointToObbDistSq(vx, vy, cxb, cyb, hxb, hyb, csb, snb);
            if (d2 < best) best = d2;
        }
        for (int i = 0; i < 4; ++i) {
            double vx = cxb + sx[i] * hxb * csb - sy[i] * hyb * snb;
            double vy = cyb + sx[i] * hxb * snb + sy[i] * hyb * csb;
            double d2 = PointToObbDistSq(vx, vy, cxa, cya, hxa, hya, csa, sna);
            if (d2 < best) best = d2;
        }
        return best;
    }
}

static double RectShapeSignedDistance(float ax, float ay, float aw, float ah,
                                      float ar, double arot,
                                      float bx, float by, float bw, float bh,
                                      float br, double brot)
{
    double a[4], b[4];
    double waw, wah, wbw, wbh;
    double ra, rb, R;
    double cxa, cya, cxb, cyb;
    if (!AabbEdges(ax, ay, aw, ah, a) || !AabbEdges(bx, by, bw, bh, b))
        return 1e30;
    waw = a[2] - a[0];
    wah = a[3] - a[1];
    wbw = b[2] - b[0];
    wbh = b[3] - b[1];
    if (!(waw > 0.0) || !(wah > 0.0) || !(wbw > 0.0) || !(wbh > 0.0))
        return 1e30;

    ra = RectEffectiveRadius((float)waw, (float)wah, ar);
    rb = RectEffectiveRadius((float)wbw, (float)wbh, br);
    R = ra + rb;
    cxa = (a[0] + a[2]) * 0.5;
    cya = (a[1] + a[3]) * 0.5;
    cxb = (b[0] + b[2]) * 0.5;
    cyb = (b[1] + b[3]) * 0.5;

    if (arot == 0.0 && brot == 0.0) {
        double hxa = waw * 0.5 - ra;
        double hya = wah * 0.5 - ra;
        double hxb = wbw * 0.5 - rb;
        double hyb = wbh * 0.5 - rb;
        double dx = fabs(cxa - cxb) - (hxa + hxb);
        double dy = fabs(cya - cyb) - (hya + hyb);
        if (dx > 0.0 && dy > 0.0) return hypot(dx, dy) - R;
        return (dx > dy ? dx : dy) - R;
    }

    {
        double hxa = waw * 0.5 - ra;
        double hya = wah * 0.5 - ra;
        double hxb = wbw * 0.5 - rb;
        double hyb = wbh * 0.5 - rb;
        double csa = cos(arot), sna = sin(arot);
        double csb = cos(brot), snb = sin(brot);
        double d2 = CoreObbDistanceSq(cxa, cya, hxa, hya, csa, sna,
                                      cxb, cyb, hxb, hyb, csb, snb);
        if (d2 == 0.0) return -R - 1e-6;
        return sqrt(d2) - R;
    }
}

static int RectShapeOverlaps(float ax, float ay, float aw, float ah,
                             float ar, double arot,
                             float bx, float by, float bw, float bh,
                             float br, double brot)
{
    if (ar <= 0.0f && br <= 0.0f && arot == 0.0 && brot == 0.0)
        return AabbOverlaps(ax, ay, aw, ah, bx, by, bw, bh);
    return RectShapeSignedDistance(ax, ay, aw, ah, ar, arot,
                                   bx, by, bw, bh, br, brot) < 0.0;
}

static void RayTestMinkowskiAabb(double px, double py, double dx, double dy,
                                 double hx, double hy,
                                 double *best_t, double *best_nx, double *best_ny)
{
    double tx0 = -INFINITY, tx1 = INFINITY, ty0 = -INFINITY, ty1 = INFINITY;
    double nxs = 0.0, nys = 0.0;
    double t_enter, t_exit;
    if (dx == 0.0) {
        if (fabs(px) >= hx) return;
    } else {
        double t1 = (-hx - px) / dx;
        double t2 = ( hx - px) / dx;
        if (t1 <= t2) { tx0 = t1; tx1 = t2; } else { tx0 = t2; tx1 = t1; }
        nxs = (dx > 0.0) ? -1.0 : 1.0;
    }
    if (dy == 0.0) {
        if (fabs(py) >= hy) return;
    } else {
        double t1 = (-hy - py) / dy;
        double t2 = ( hy - py) / dy;
        if (t1 <= t2) { ty0 = t1; ty1 = t2; } else { ty0 = t2; ty1 = t1; }
        nys = (dy > 0.0) ? -1.0 : 1.0;
    }
    t_enter = tx0 > ty0 ? tx0 : ty0;
    t_exit  = tx1 < ty1 ? tx1 : ty1;
    if (t_enter <= t_exit && t_enter >= 0.0 && t_enter <= 1.0 && t_enter < *best_t) {
        if (tx0 > ty0 && nxs != 0.0) {
            if (dx * nxs < 0.0) { *best_t = t_enter; *best_nx = nxs; *best_ny = 0.0; }
        } else if (ty0 > tx0 && nys != 0.0) {
            if (dy * nys < 0.0) { *best_t = t_enter; *best_nx = 0.0; *best_ny = nys; }
        } else {
            double nx = nxs, ny = nys;
            double len = hypot(nx, ny);
            if (len > 0.0) {
                nx /= len; ny /= len;
                if (dx * nx + dy * ny < 0.0) {
                    *best_t = t_enter; *best_nx = nx; *best_ny = ny;
                }
            }
        }
    }
}

static void RayTestMinkowskiCircle(double px, double py, double dx, double dy,
                                   double cx, double cy, double r,
                                   double *best_t, double *best_nx, double *best_ny)
{
    double ox = px - cx, oy = py - cy;
    double a = dx * dx + dy * dy;
    double hb, c, disc, t0, hx, hy, len;
    if (r <= 0.0 || a <= 0.0) return;
    hb = ox * dx + oy * dy;
    c = ox * ox + oy * oy - r * r;
    disc = hb * hb - a * c;
    if (disc < 0.0) return;
    t0 = (-hb - sqrt(disc)) / a;
    if (t0 < 0.0 || t0 > 1.0 || t0 >= *best_t) return;
    hx = ox + t0 * dx;
    hy = oy + t0 * dy;
    if (hx * dx + hy * dy >= 0.0) return;
    len = hypot(hx, hy);
    *best_t = t0;
    if (len > 1e-12) { *best_nx = hx / len; *best_ny = hy / len; }
    else { *best_nx = 1.0; *best_ny = 0.0; }
}

static int RoundedAabbSweptRay(double cxa, double cya, double waw, double wah, double ra,
                               double cxb, double cyb, double wbw, double wbh, double rb,
                               double dx, double dy,
                               double *time_of_impact, double *out_nx, double *out_ny)
{
    double R = ra + rb;
    double Hx = (waw + wbw) * 0.5;
    double Hy = (wah + wbh) * 0.5;
    double Ex = Hx - R;
    double Ey = Hy - R;
    double px = cxa - cxb;
    double py = cya - cyb;
    double best_t = 2.0, best_nx = 0.0, best_ny = 0.0;

    if (Ex < 0.0) Ex = 0.0;
    if (Ey < 0.0) Ey = 0.0;
    if (Ey > 0.0) RayTestMinkowskiAabb(px, py, dx, dy, Hx, Ey, &best_t, &best_nx, &best_ny);
    if (Ex > 0.0) RayTestMinkowskiAabb(px, py, dx, dy, Ex, Hy, &best_t, &best_nx, &best_ny);
    if (R > 0.0) {
        RayTestMinkowskiCircle(px, py, dx, dy, -Ex, -Ey, R, &best_t, &best_nx, &best_ny);
        RayTestMinkowskiCircle(px, py, dx, dy,  Ex, -Ey, R, &best_t, &best_nx, &best_ny);
        RayTestMinkowskiCircle(px, py, dx, dy, -Ex,  Ey, R, &best_t, &best_nx, &best_ny);
        RayTestMinkowskiCircle(px, py, dx, dy,  Ex,  Ey, R, &best_t, &best_nx, &best_ny);
    }
    if (best_t > 1.0) return 0;
    *time_of_impact = best_t;
    *out_nx = best_nx;
    *out_ny = best_ny;
    return 1;
}

static void RotatedAabb(double x, double y, double w, double h, double rot,
                        float out_box[4])
{
    double aw = fabs(w), ah = fabs(h);
    double cx = x + w * 0.5, cy = y + h * 0.5;
    double cs = fabs(cos(rot)), sn = fabs(sin(rot));
    double bw = aw * cs + ah * sn;
    double bh = aw * sn + ah * cs;
    out_box[0] = (float)(cx - bw * 0.5);
    out_box[1] = (float)(cy - bh * 0.5);
    out_box[2] = (float)bw;
    out_box[3] = (float)bh;
}

static int RectSweptTimeOfImpact(
    float ax0, float ay0, float aw0, float ah0,
    float ax1, float ay1, float aw1, float ah1,
    float ar, double arot,
    float bx0, float by0, float bw0, float bh0,
    float bx1, float by1, float bw1, float bh1,
    float br, double brot,
    double *time_of_impact)
{
    if (ar <= 0.0f && br <= 0.0f && arot == 0.0 && brot == 0.0) {
        return AabbSweptTimeOfImpact(ax0, ay0, aw0, ah0, ax1, ay1, aw1, ah1,
                                     bx0, by0, bw0, bh0, bx1, by1, bw1, bh1,
                                     time_of_impact);
    }
    if (!time_of_impact) return 0;
    if (arot == 0.0 && brot == 0.0 &&
        aw0 == aw1 && ah0 == ah1 && bw0 == bw1 && bh0 == bh1) {
        double a0[4], b0[4], a1[4], b1[4];
        double waw, wah, wbw, wbh, ra, rb, nx, ny;
        double dx, dy;
        if (!AabbEdges(ax0, ay0, aw0, ah0, a0) || !AabbEdges(bx0, by0, bw0, bh0, b0) ||
            !AabbEdges(ax1, ay1, aw1, ah1, a1) || !AabbEdges(bx1, by1, bw1, bh1, b1))
            return 0;
        waw = a0[2] - a0[0]; wah = a0[3] - a0[1];
        wbw = b0[2] - b0[0]; wbh = b0[3] - b0[1];
        if (!(waw > 0.0) || !(wah > 0.0) || !(wbw > 0.0) || !(wbh > 0.0)) return 0;
        ra = RectEffectiveRadius((float)waw, (float)wah, ar);
        rb = RectEffectiveRadius((float)wbw, (float)wbh, br);
        dx = ((a1[0] + a1[2]) - (a0[0] + a0[2])) * 0.5 -
             ((b1[0] + b1[2]) - (b0[0] + b0[2])) * 0.5;
        dy = ((a1[1] + a1[3]) - (a0[1] + a0[3])) * 0.5 -
             ((b1[1] + b1[3]) - (b0[1] + b0[3])) * 0.5;
        return RoundedAabbSweptRay(
            (a0[0] + a0[2]) * 0.5, (a0[1] + a0[3]) * 0.5, waw, wah, ra,
            (b0[0] + b0[2]) * 0.5, (b0[1] + b0[3]) * 0.5, wbw, wbh, rb,
            dx, dy, time_of_impact, &nx, &ny);
    }
    /* Percorso generale (resize o rotazione): broadphase AABB + bisezione SD. */
    {
        float ab0[4], ab1[4], bb0[4], bb1[4];
        double broad_t = 0.0;
        double sd0, sd1;
        RotatedAabb(ax0, ay0, aw0, ah0, arot, ab0);
        RotatedAabb(ax1, ay1, aw1, ah1, arot, ab1);
        RotatedAabb(bx0, by0, bw0, bh0, brot, bb0);
        RotatedAabb(bx1, by1, bw1, bh1, brot, bb1);
        if (!AabbOverlaps(ab0[0], ab0[1], ab0[2], ab0[3], bb0[0], bb0[1], bb0[2], bb0[3]) &&
            !AabbSweptTimeOfImpact(ab0[0], ab0[1], ab0[2], ab0[3],
                                   ab1[0], ab1[1], ab1[2], ab1[3],
                                   bb0[0], bb0[1], bb0[2], bb0[3],
                                   bb1[0], bb1[1], bb1[2], bb1[3], &broad_t))
            return 0;

        sd0 = RectShapeSignedDistance(ax0, ay0, aw0, ah0, ar, arot,
                                      bx0, by0, bw0, bh0, br, brot);
        sd1 = RectShapeSignedDistance(ax1, ay1, aw1, ah1, ar, arot,
                                      bx1, by1, bw1, bh1, br, brot);
        if (sd0 >= 0.0 && sd1 <= 0.0) {
            double lo = broad_t, hi = 1.0;
            for (int it = 0; it < 48; ++it) {
                double mid = (lo + hi) * 0.5;
                float mx = (float)((double)ax0 + ((double)ax1 - ax0) * mid);
                float my = (float)((double)ay0 + ((double)ay1 - ay0) * mid);
                float mw = (float)((double)aw0 + ((double)aw1 - aw0) * mid);
                float mh = (float)((double)ah0 + ((double)ah1 - ah0) * mid);
                float nx = (float)((double)bx0 + ((double)bx1 - bx0) * mid);
                float ny = (float)((double)by0 + ((double)by1 - by0) * mid);
                float nw = (float)((double)bw0 + ((double)bw1 - bw0) * mid);
                float nh = (float)((double)bh0 + ((double)bh1 - bh0) * mid);
                if (RectShapeSignedDistance(mx, my, mw, mh, ar, arot,
                                            nx, ny, nw, nh, br, brot) <= 0.0)
                    hi = mid;
                else
                    lo = mid;
            }
            *time_of_impact = hi;
            return 1;
        }
        /* Cerca un possibile passaggio completo dentro/fuori tra t=0 e t=1. */
        {
            const int N = 32;
            double prev_t = broad_t;
            double prev_sd = sd0;
            for (int i = 1; i <= N; ++i) {
                double t = broad_t + (1.0 - broad_t) * ((double)i / N);
                float mx = (float)((double)ax0 + ((double)ax1 - ax0) * t);
                float my = (float)((double)ay0 + ((double)ay1 - ay0) * t);
                float mw = (float)((double)aw0 + ((double)aw1 - aw0) * t);
                float mh = (float)((double)ah0 + ((double)ah1 - ah0) * t);
                float nx = (float)((double)bx0 + ((double)bx1 - bx0) * t);
                float ny = (float)((double)by0 + ((double)by1 - by0) * t);
                float nw = (float)((double)bw0 + ((double)bw1 - bw0) * t);
                float nh = (float)((double)bh0 + ((double)bh1 - bh0) * t);
                double sd = RectShapeSignedDistance(mx, my, mw, mh, ar, arot,
                                                    nx, ny, nw, nh, br, brot);
                if (prev_sd >= 0.0 && sd <= 0.0) {
                    double lo = prev_t, hi = t;
                    for (int it = 0; it < 48; ++it) {
                        double mid = (lo + hi) * 0.5;
                        float px = (float)((double)ax0 + ((double)ax1 - ax0) * mid);
                        float py = (float)((double)ay0 + ((double)ay1 - ay0) * mid);
                        float pw = (float)((double)aw0 + ((double)aw1 - aw0) * mid);
                        float ph = (float)((double)ah0 + ((double)ah1 - ah0) * mid);
                        float qx = (float)((double)bx0 + ((double)bx1 - bx0) * mid);
                        float qy = (float)((double)by0 + ((double)by1 - by0) * mid);
                        float qw = (float)((double)bw0 + ((double)bw1 - bw0) * mid);
                        float qh = (float)((double)bh0 + ((double)bh1 - bh0) * mid);
                        if (RectShapeSignedDistance(px, py, pw, ph, ar, arot,
                                                    qx, qy, qw, qh, br, brot) <= 0.0)
                            hi = mid;
                        else
                            lo = mid;
                    }
                    *time_of_impact = hi;
                    return 1;
                }
                prev_t = t;
                prev_sd = sd;
            }
        }
        return 0;
    }
}

static int RectSweptVelocityImpact(float ax, float ay, float aw, float ah,
                                   float ar, double arot,
                                   float avx, float avy,
                                   float bx, float by, float bw, float bh,
                                   float br, double brot,
                                   float bvx, float bvy, double seconds,
                                   double *time_of_impact, UINT32 *normal_mask,
                                   double *out_nx, double *out_ny)
{
    if (ar <= 0.0f && br <= 0.0f && arot == 0.0 && brot == 0.0) {
        int hit = AabbSweptVelocityImpact(ax, ay, aw, ah, avx, avy,
                                          bx, by, bw, bh, bvx, bvy,
                                          seconds, time_of_impact, normal_mask);
        if (hit && out_nx && out_ny) {
            if (*normal_mask == MOVE_X) {
                *out_nx = ((double)avx - (double)bvx) > 0.0 ? -1.0 : 1.0;
                *out_ny = 0.0;
            } else if (*normal_mask == MOVE_Y) {
                *out_nx = 0.0;
                *out_ny = ((double)avy - (double)bvy) > 0.0 ? -1.0 : 1.0;
            } else {
                *out_nx = 0.0;
                *out_ny = 0.0;
            }
        }
        return hit;
    }
    if (!time_of_impact || !normal_mask || seconds <= 0.0) return 0;
    if (RectShapeOverlaps(ax, ay, aw, ah, ar, arot, bx, by, bw, bh, br, brot))
        return 0;

    if (arot == 0.0 && brot == 0.0) {
        double a[4], b[4], waw, wah, wbw, wbh, ra, rb;
        double dx = ((double)avx - (double)bvx) * seconds;
        double dy = ((double)avy - (double)bvy) * seconds;
        double nx = 0.0, ny = 0.0;
        if (!AabbEdges(ax, ay, aw, ah, a) || !AabbEdges(bx, by, bw, bh, b))
            return 0;
        waw = a[2] - a[0]; wah = a[3] - a[1];
        wbw = b[2] - b[0]; wbh = b[3] - b[1];
        if (!(waw > 0.0) || !(wah > 0.0) || !(wbw > 0.0) || !(wbh > 0.0)) return 0;
        ra = RectEffectiveRadius((float)waw, (float)wah, ar);
        rb = RectEffectiveRadius((float)wbw, (float)wbh, br);
        if (!RoundedAabbSweptRay(
                (a[0] + a[2]) * 0.5, (a[1] + a[3]) * 0.5, waw, wah, ra,
                (b[0] + b[2]) * 0.5, (b[1] + b[3]) * 0.5, wbw, wbh, rb,
                dx, dy, time_of_impact, &nx, &ny))
            return 0;
        if (fabs(nx) > 0.9999) *normal_mask = MOVE_X;
        else if (fabs(ny) > 0.9999) *normal_mask = MOVE_Y;
        else *normal_mask = MOVE_X | MOVE_Y;
        if (out_nx) *out_nx = nx;
        if (out_ny) *out_ny = ny;
        return 1;
    }

    /* Ruotato: usa swept TOI + gradiente numerico della SDF. */
    {
        float ax1 = (float)((double)ax + (double)avx * seconds);
        float ay1 = (float)((double)ay + (double)avy * seconds);
        float bx1 = (float)((double)bx + (double)bvx * seconds);
        float by1 = (float)((double)by + (double)bvy * seconds);
        double t_hit = 0.0;
        float hax, hay, hbx, hby;
        double eps = 1e-3, gx, gy, len;
        if (!RectSweptTimeOfImpact(ax, ay, aw, ah, ax1, ay1, aw, ah, ar, arot,
                                   bx, by, bw, bh, bx1, by1, bw, bh, br, brot,
                                   &t_hit))
            return 0;
        hax = (float)((double)ax + (double)avx * seconds * t_hit);
        hay = (float)((double)ay + (double)avy * seconds * t_hit);
        hbx = (float)((double)bx + (double)bvx * seconds * t_hit);
        hby = (float)((double)by + (double)bvy * seconds * t_hit);
        gx = RectShapeSignedDistance((float)(hax + eps), hay, aw, ah, ar, arot,
                                     hbx, hby, bw, bh, br, brot) -
             RectShapeSignedDistance((float)(hax - eps), hay, aw, ah, ar, arot,
                                     hbx, hby, bw, bh, br, brot);
        gy = RectShapeSignedDistance(hax, (float)(hay + eps), aw, ah, ar, arot,
                                     hbx, hby, bw, bh, br, brot) -
             RectShapeSignedDistance(hax, (float)(hay - eps), aw, ah, ar, arot,
                                     hbx, hby, bw, bh, br, brot);
        len = hypot(gx, gy);
        if (len > 1e-12) { gx /= len; gy /= len; }
        else { gx = 0.0; gy = 0.0; }
        if ((((double)avx - (double)bvx) * gx + ((double)avy - (double)bvy) * gy) >= 0.0)
            return 0;
        *time_of_impact = t_hit;
        if (fabs(gx) > 0.9999) *normal_mask = MOVE_X;
        else if (fabs(gy) > 0.9999) *normal_mask = MOVE_Y;
        else *normal_mask = MOVE_X | MOVE_Y;
        if (out_nx) *out_nx = gx;
        if (out_ny) *out_ny = gy;
        return 1;
    }
}

/* Le maschere normali permettono il moto simultaneo sugli assi selezionati.
   Le maschere *_ONLY impongono invece un percorso ortogonale a zig-zag:
   GoTo/Follow scelgono un solo asse per tick. Le famiglie non si mescolano. */
static int MoveMaskAxes(UINT32 mask, int *allow_x, int *allow_y,
                        int *axis_only)
{
    const UINT32 normal = MOVE_X | MOVE_Y;
    const UINT32 only = MOVE_X_ONLY | MOVE_Y_ONLY;
    const UINT32 valid = normal | only;
    UINT32 selected_normal, selected_only;

    if (!mask || (mask & ~valid)) return 0;
    selected_normal = mask & normal;
    selected_only = mask & only;
    if (selected_normal && selected_only) return 0;

    *allow_x = (mask & (MOVE_X | MOVE_X_ONLY)) != 0u;
    *allow_y = (mask & (MOVE_Y | MOVE_Y_ONLY)) != 0u;
    *axis_only = selected_only != 0u;
    return *allow_x || *allow_y;
}

/* Ricalcola la velocita' delle animazioni GoTo/Follow nel tick nativo.
   GoTo usa una destinazione fotografata all'avvio; Follow legge il target
   corrente tramite ID->slot. Nessun callback o passaggio Python per frame. */
static void PathUpdateLocked(PbeScene *d, double dt)
{
    for (UINT32 i = 0; i < d->moving_count; ++i) {
        UINT32 slot = d->moving_slots[i];
        uint8_t mode = d->scene.path_mode[slot];
        int allow_x, allow_y, axis_only;
        float tx, ty, dx, dy, distance, speed;
        int32_t target_slot;

        if (mode == PATH_NONE) continue;
        if (mode == PATH_GOTO && g_anim_ext.count) {
            float ex, ey; int edone = 0;
            if (PbeAnimExtStepGotoLocked(&g_anim_ext, d->scene.ids[slot], dt, &ex, &ey, &edone)) {
                d->scene.x[slot] = ex;
                d->scene.y[slot] = ey;
                d->scene.vx[slot] = d->scene.vy[slot] = 0.0f;
                d->scene.anim[slot] &= (uint8_t)~ANIM_MOVE;
                if (d->scene.order_pos[slot] >= 0) DirtyMark(d, slot);
                if (edone) d->scene.path_mode[slot] = PATH_NONE;
                continue;
            }
        }
        if (!MoveMaskAxes(d->scene.path_mask[slot], &allow_x, &allow_y,
                          &axis_only)) {
            d->scene.path_mode[slot] = PATH_NONE;
            d->scene.vx[slot] = d->scene.vy[slot] = 0.0f;
            d->scene.anim[slot] &= (uint8_t)~ANIM_MOVE;
            continue;
        }
        if (mode == PATH_FOLLOW) {
            target_slot = HashFindSlot(d, d->scene.path_target_id[slot]);
            if (target_slot == EMPTY_SLOT) {
                d->scene.path_mode[slot] = PATH_NONE;
                d->scene.vx[slot] = d->scene.vy[slot] = 0.0f;
                d->scene.anim[slot] &= (uint8_t)~ANIM_MOVE;
                continue;
            }
            tx = d->scene.x[target_slot];
            ty = d->scene.y[target_slot];
        } else {
            tx = d->scene.path_x[slot];
            ty = d->scene.path_y[slot];
        }

        dx = allow_x ? tx - d->scene.x[slot] : 0.0f;
        dy = allow_y ? ty - d->scene.y[slot] : 0.0f;

        /* Con *_ONLY | *_ONLY si muove un asse per volta (percorso a L):
           l'asse gia' attivo viene completato prima di girare a 90 gradi,
           evitando lo zig-zag ad ogni frame quando |dx| ~= |dy|. */
        if (axis_only && allow_x && allow_y) {
            const float eps = 0.0001f;
            if (fabsf(dx) > eps && fabsf(dy) > eps) {
                float vx_cur = d->scene.vx[slot];
                float vy_cur = d->scene.vy[slot];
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
        speed = d->scene.path_speed[slot];
        if (distance <= 0.0001f || !(speed > 0.0f)) {
            d->scene.vx[slot] = d->scene.vy[slot] = 0.0f;
            d->scene.anim[slot] &= (uint8_t)~ANIM_MOVE;
            if (mode == PATH_GOTO) d->scene.path_mode[slot] = PATH_NONE;
            continue;
        }

        /* Se il target e' raggiungibile in questo tick, scala la velocita'
           per arrivare esattamente alla coordinata senza superarla. */
        if ((mode == PATH_GOTO || mode == PATH_FOLLOW) && dt > 0.0 && (double)distance <= (double)speed * dt) {
            d->scene.vx[slot] = (float)((double)dx / dt);
            d->scene.vy[slot] = (float)((double)dy / dt);
        } else {
            float scale = speed / distance;
            d->scene.vx[slot] = dx * scale;
            d->scene.vy[slot] = dy * scale;
        }
        if (d->scene.vx[slot] != 0.0f || d->scene.vy[slot] != 0.0f)
            d->scene.anim[slot] |= ANIM_MOVE;
        else
            d->scene.anim[slot] &= (uint8_t)~ANIM_MOVE;
    }
}

/* Avanza la sola lista densa degli oggetti con velocita', senza mai iterare
   l'intera scena. Chiamante: scene_lock acquisito. */
static int MotionAdvanceLocked(PbeScene *d, double seconds)
{
    int changed = 0;
    if (seconds <= 0.0) return 0;
    for (UINT32 i = 0; i < d->moving_count; ++i) {
        UINT32 slot = d->moving_slots[i];
        if (!(d->scene.anim[slot] & ANIM_MOVE)) continue;
        {
            float old_x = d->scene.x[slot];
            float old_y = d->scene.y[slot];
            float new_x = (float)((double)old_x + (double)d->scene.vx[slot] * seconds);
            float new_y = (float)((double)old_y + (double)d->scene.vy[slot] * seconds);
            if (new_x == old_x && new_y == old_y) continue;
            d->scene.x[slot] = new_x;
            d->scene.y[slot] = new_y;
            if (d->scene.order_pos[slot] >= 0) DirtyMark(d, slot);
            changed = 1;
        }
    }
    return changed;
}

static void RefreshWindowColliderBoundsLocked(PbeScene *d)
{
    for (UINT32 i = 0; i < d->collider_count; ++i) {
        PbeCollider *c = &d->colliders[i];
        if (c->window_target)
            c->window_bounds_valid = (uint8_t)GetClientRect(
                c->window, &c->window_client);
    }
}

/* Risoluzione continua globale per il tick. Si sceglie ogni volta il primo
   TOI, si avanza tutta la scena fino a quel punto e si azzera solo la
   componente normale della velocita': quella tangenziale continua.
   Il caso statico non calcola ne' modifica la velocita' del secondo Rect. */
static void ColliderSnapshot(PbeCollider *c, const PbeScene *d);

static int MotionResolveCollisionsLocked(PbeScene *d, double dt)
{
    double remaining = dt;
    UINT32 pass = 0u;
    UINT32 max_passes = d->collider_count > (UINT32_MAX - COLLISION_SOLVER_MIN_PASSES) / 2u
        ? UINT32_MAX : d->collider_count * 2u + COLLISION_SOLVER_MIN_PASSES;
    int changed = 0;

    while (remaining > 0.0 && pass++ < max_passes) {
        int best = -1;
        double best_time = 1.0;
        UINT32 best_normal = 0u;
        double best_nx = 0.0, best_ny = 0.0;

        for (UINT32 i = 0; i < d->collider_count; ++i) {
            PbeCollider *c = &d->colliders[i];
            int32_t a = c->rect_slot, b = c->collider_slot;
            double hit_time;
            UINT32 normal;
            double nx = 0.0, ny = 0.0;
            float bvx, bvy;
            if (a < 0 || (UINT32)a >= d->used ||
                d->scene.order_pos[a] == EMPTY_SLOT)
                continue;
            if (c->window_target) {
                if (!c->window_bounds_valid ||
                    !WindowBoundsVelocityImpact(
                        d->scene.x[a], d->scene.y[a],
                        d->scene.w[a], d->scene.h[a],
                        d->scene.vx[a], d->scene.vy[a], &c->window_client,
                        remaining, &hit_time, &normal))
                    continue;
            } else {
                if (b < 0 || (UINT32)b >= d->used ||
                    d->scene.order_pos[b] == EMPTY_SLOT)
                    continue;
                if (!ColLayersMatch(c->rect_id, c->collider_id)) {
                    c->overlapping = 0u;
                    ColliderSnapshot(c, d);
                    continue;
                }
                bvx = c->static_target ? 0.0f : d->scene.vx[b];
                bvy = c->static_target ? 0.0f : d->scene.vy[b];
                if (!RectSweptVelocityImpact(
                        d->scene.x[a], d->scene.y[a],
                        d->scene.w[a], d->scene.h[a],
                        d->scene.corner_radius[a], RectSlotAngle(d, (UINT32)a),
                        d->scene.vx[a], d->scene.vy[a],
                        d->scene.x[b], d->scene.y[b],
                        d->scene.w[b], d->scene.h[b],
                        d->scene.corner_radius[b], RectSlotAngle(d, (UINT32)b),
                        bvx, bvy, remaining, &hit_time, &normal, &nx, &ny))
                    continue;
            }
            if (best < 0 || hit_time < best_time) {
                best = (int)i;
                best_time = hit_time;
                best_normal = normal;
                best_nx = nx;
                best_ny = ny;
            }
        }

        if (best < 0) {
            changed |= MotionAdvanceLocked(d, remaining);
            return changed;
        }

        changed |= MotionAdvanceLocked(d, remaining * best_time);
        remaining *= 1.0 - best_time;
        {
            PbeCollider *c = &d->colliders[(UINT32)best];
            UINT32 a = (UINT32)c->rect_slot;
            if (!c->window_target) c->solver_hit = 1u;
            if (!c->window_target && best_normal == (MOVE_X | MOVE_Y) &&
                fabs(best_nx) > 1e-6 && fabs(best_ny) > 1e-6) {
                double bvx = c->static_target ? 0.0 : (double)d->scene.vx[(UINT32)c->collider_slot];
                double bvy = c->static_target ? 0.0 : (double)d->scene.vy[(UINT32)c->collider_slot];
                double vn = ((double)d->scene.vx[a] - bvx) * best_nx +
                            ((double)d->scene.vy[a] - bvy) * best_ny;
                if (vn < 0.0) {
                    if (c->static_target) {
                        d->scene.vx[a] = (float)((double)d->scene.vx[a] - vn * best_nx);
                        d->scene.vy[a] = (float)((double)d->scene.vy[a] - vn * best_ny);
                    } else {
                        UINT32 b = (UINT32)c->collider_slot;
                        double half_vn = 0.5 * vn;
                        d->scene.vx[a] = (float)((double)d->scene.vx[a] - half_vn * best_nx);
                        d->scene.vy[a] = (float)((double)d->scene.vy[a] - half_vn * best_ny);
                        d->scene.vx[b] = (float)((double)d->scene.vx[b] + half_vn * best_nx);
                        d->scene.vy[b] = (float)((double)d->scene.vy[b] + half_vn * best_ny);
                    }
                }
            } else {
                if (best_normal & MOVE_X) {
                    d->scene.vx[a] = 0.0f;
                    if (!c->window_target && !c->static_target)
                        d->scene.vx[(UINT32)c->collider_slot] = 0.0f;
                }
                if (best_normal & MOVE_Y) {
                    d->scene.vy[a] = 0.0f;
                    if (!c->window_target && !c->static_target)
                        d->scene.vy[(UINT32)c->collider_slot] = 0.0f;
                }
            }
            (void)AnimSync(d, a);
            if (!c->window_target && !c->static_target)
                (void)AnimSync(d, (UINT32)c->collider_slot);
        }
    }

    /* Il limite e' raggiungibile solo con una catena patologica di contatti
       simultanei. Non integriamo alla cieca il tempo residuo: e' preferibile
       un frame fermo a una penetrazione. */
    return changed;
}

static void ColliderSnapshot(PbeCollider *c, const PbeScene *d)
{
    int32_t a = c->rect_slot, b = c->collider_slot;
    c->prev_ax = d->scene.x[a]; c->prev_ay = d->scene.y[a];
    c->prev_aw = d->scene.w[a]; c->prev_ah = d->scene.h[a];
    if (c->window_target) return;
    c->prev_bx = d->scene.x[b]; c->prev_by = d->scene.y[b];
    c->prev_bw = d->scene.w[b]; c->prev_bh = d->scene.h[b];
}

/* Nessun polling Python: viene chiamata solo dopo una modifica geometrica
   oppure dal tick nativo mentre esistono Rect in movimento. */
static void CollidersCheck(PbeScene *d, int refresh_window_bounds)
{
    if (!InterlockedCompareExchange(&d->collider_active, 0, 0)) return;
    if (refresh_window_bounds) {
        PbeSceneLock(d);
        RefreshWindowColliderBoundsLocked(d);
        LeaveCriticalSection(&d->lock);
    }

    /* Il percorso normale resta stack-only. L'allocazione serve soltanto se
       oltre 16 collider entrano in collisione nello stesso controllo. */
    for (;;) {
        PbeColliderEvent stack_events[COLLIDER_STACK_EVENTS];
        PbeColliderEvent *events = stack_events;
        UINT32 event_count = 0u, event_capacity = COLLIDER_STACK_EVENTS;
        int more_events = 0;

        EnterCriticalSection(&d->callback_lock);
        PbeSceneLock(d);
        for (UINT32 i = 0; i < d->collider_count; ++i) {
            PbeCollider *c = &d->colliders[i];
            int32_t a = c->rect_slot, b = c->collider_slot;
            int current, start_overlap, swept;
            double hit_time = 1.0;
            uint32_t window_sides = 0u;
            if (a < 0 || (UINT32)a >= d->used ||
                d->scene.order_pos[a] == EMPTY_SLOT)
                continue;

            if (c->window_target) {
                uint32_t outside_sides;
                if (!c->window_bounds_valid) {
                    c->overlapping = 0u;
                    continue;
                }
                if (c->prev_aw == d->scene.w[a] &&
                    c->prev_ah == d->scene.h[a] &&
                    (c->prev_ax != d->scene.x[a] ||
                     c->prev_ay != d->scene.y[a])) {
                    double impact_time;
                    UINT32 normal;
                    float dx = d->scene.x[a] - c->prev_ax;
                    float dy = d->scene.y[a] - c->prev_ay;
                    if (WindowBoundsVelocityImpact(
                            c->prev_ax, c->prev_ay,
                            c->prev_aw, c->prev_ah, dx, dy,
                            &c->window_client, 1.0,
                            &impact_time, &normal)) {
                        float hit_x = (float)((double)c->prev_ax +
                            (double)dx * impact_time);
                        float hit_y = (float)((double)c->prev_ay +
                            (double)dy * impact_time);
                        (void)normal;
                        if (hit_x != d->scene.x[a] ||
                            hit_y != d->scene.y[a]) {
                            d->scene.x[a] = hit_x;
                            d->scene.y[a] = hit_y;
                            if (d->scene.order_pos[a] >= 0)
                                DirtyMark(d, (UINT32)a);
                            d->render_pending = 1;
                        }
                    }
                }
                window_sides = RectWindowTouchMask(
                        &c->window_client, d->scene.x[a], d->scene.y[a],
                        d->scene.w[a], d->scene.h[a]);
                outside_sides = RectWindowOutsideMask(
                        &c->window_client, d->scene.x[a], d->scene.y[a],
                        d->scene.w[a], d->scene.h[a]);
                current = (window_sides | outside_sides) != 0u;
                window_sides |= outside_sides;
                start_overlap = 0;
                swept = 0;
            } else {
                if (b < 0 || (UINT32)b >= d->used ||
                    d->scene.order_pos[b] == EMPTY_SLOT)
                    continue;
                if (!ColLayersMatch(c->rect_id, c->collider_id)) {
                    c->overlapping = 0u;
                    ColliderSnapshot(c, d);
                    continue;
                }
                {
                    float ra = d->scene.corner_radius[a];
                    float rb = d->scene.corner_radius[b];
                    double arot = RectSlotAngle(d, (UINT32)a);
                    double brot = RectSlotAngle(d, (UINT32)b);
                    start_overlap = RectShapeOverlaps(
                        c->prev_ax, c->prev_ay, c->prev_aw, c->prev_ah, ra, arot,
                        c->prev_bx, c->prev_by, c->prev_bw, c->prev_bh, rb, brot);
                    swept = !start_overlap && RectSweptTimeOfImpact(
                        c->prev_ax, c->prev_ay, c->prev_aw, c->prev_ah,
                        d->scene.x[a], d->scene.y[a], d->scene.w[a], d->scene.h[a],
                        ra, arot,
                        c->prev_bx, c->prev_by, c->prev_bw, c->prev_bh,
                        d->scene.x[b], d->scene.y[b], d->scene.w[b], d->scene.h[b],
                        rb, brot,
                        &hit_time);
                }
            }

            /* La posizione viene integrata con il dt completo prima di questo
               controllo. Al primo ingresso riportiamo il Rect sorgente
               all'istante d'impatto, prima della callback. Non blocchiamo in
               modo permanente i trigger: se la callback non ferma il moto,
               potra' proseguire dopo il primo evento. */
            if (!c->window_target && swept && !c->overlapping) {
                float old_x = d->scene.x[a];
                float old_y = d->scene.y[a];
                float old_w = d->scene.w[a];
                float old_h = d->scene.h[a];
                float hit_x = (float)((double)c->prev_ax +
                    ((double)old_x - (double)c->prev_ax) * hit_time);
                float hit_y = (float)((double)c->prev_ay +
                    ((double)old_y - (double)c->prev_ay) * hit_time);
                float hit_w = (float)((double)c->prev_aw +
                    ((double)old_w - (double)c->prev_aw) * hit_time);
                float hit_h = (float)((double)c->prev_ah +
                    ((double)old_h - (double)c->prev_ah) * hit_time);

                d->scene.x[a] = hit_x;
                d->scene.y[a] = hit_y;
                d->scene.w[a] = hit_w;
                d->scene.h[a] = hit_h;
                if (hit_w != old_w || hit_h != old_h) ++d->size_version;

                /* La conversione finale a float puo' arrotondare di una ULP
                   dentro il collider. In quel solo caso facciamo un passo
                   minimo verso l'esterno, non un margine visibile in pixel. */
                if (RectShapeOverlaps(d->scene.x[a], d->scene.y[a],
                                      d->scene.w[a], d->scene.h[a],
                                      d->scene.corner_radius[a], RectSlotAngle(d, (UINT32)a),
                                      d->scene.x[b], d->scene.y[b],
                                      d->scene.w[b], d->scene.h[b],
                                      d->scene.corner_radius[b], RectSlotAngle(d, (UINT32)b))) {
                    if (old_x != c->prev_ax)
                        d->scene.x[a] = nextafterf(hit_x,
                            old_x > c->prev_ax ? -FLT_MAX : FLT_MAX);
                    if (RectShapeOverlaps(d->scene.x[a], d->scene.y[a],
                                          d->scene.w[a], d->scene.h[a],
                                          d->scene.corner_radius[a], RectSlotAngle(d, (UINT32)a),
                                          d->scene.x[b], d->scene.y[b],
                                          d->scene.w[b], d->scene.h[b],
                                          d->scene.corner_radius[b], RectSlotAngle(d, (UINT32)b)) &&
                        old_y != c->prev_ay)
                        d->scene.y[a] = nextafterf(hit_y,
                            old_y > c->prev_ay ? -FLT_MAX : FLT_MAX);
                }

                if (d->scene.x[a] != old_x || d->scene.y[a] != old_y ||
                    d->scene.w[a] != old_w || d->scene.h[a] != old_h) {
                    if (d->scene.order_pos[a] >= 0) {
                        DirtyMark(d, (UINT32)a);
                        d->render_pending = 1;
                    }
                }
            }

            if (!c->window_target)
                current = RectShapeOverlaps(d->scene.x[a], d->scene.y[a],
                                            d->scene.w[a], d->scene.h[a],
                                            d->scene.corner_radius[a], RectSlotAngle(d, (UINT32)a),
                                            d->scene.x[b], d->scene.y[b],
                                            d->scene.w[b], d->scene.h[b],
                                            d->scene.corner_radius[b], RectSlotAngle(d, (UINT32)b));

            {
                const int solver_hit = !c->window_target && c->solver_hit != 0u;
                c->solver_hit = 0u;
                if ((current || swept || solver_hit) && !c->overlapping) {
                if (event_count == event_capacity) {
                    UINT32 next_capacity = event_capacity * 2u;
                    PbeColliderEvent *next = (PbeColliderEvent *)malloc(
                        (size_t)next_capacity * sizeof(PbeColliderEvent));
                    if (!next) {
                        more_events = 1;
                        break;
                    }
                    memcpy(next, events, (size_t)event_count * sizeof(PbeColliderEvent));
                    if (events != stack_events) free(events);
                    events = next;
                    event_capacity = next_capacity;
                }
                events[event_count].callback = c->callback;
                events[event_count].window_callback = c->window_callback;
                events[event_count].rect_id = c->rect_id;
                events[event_count].collider_id = c->collider_id;
                events[event_count].window_sides = window_sides;
                events[event_count].window_target = c->window_target;
                ++event_count;
            }

            /* Lo stato resta attivo durante la sovrapposizione e per il
               contatto appena raggiunto. Si riattiva quando il Rect esce. */
            c->overlapping = (uint8_t)(current || swept);
            ColliderSnapshot(c, d);
            }
        }
        LeaveCriticalSection(&d->lock);
        LeaveCriticalSection(&d->callback_lock);

        /* Callback fuori da entrambi i lock: puo' richiamare l'API, fermare
           il collider o modificare/rimuovere i Rect senza deadlock. */
        for (UINT32 i = 0; i < event_count; ++i) {
            if (events[i].window_target)
                events[i].window_callback(events[i].rect_id,
                                          events[i].window_sides);
            else
                events[i].callback(events[i].rect_id, events[i].collider_id);
        }
        if (events != stack_events) free(events);
        if (!more_events ||
            !InterlockedCompareExchange(&d->collider_active, 0, 0))
            break;
    }
}

static void RenderCompactOrder(PbeScene *d)
{
    UINT32 read, write = 0;
    if (d->render_used == d->render_count) return;
    for (read = 0; read < d->render_used; ++read) {
        UINT32 slot = d->render_order[read];
        if (slot == INVALID_SLOT) continue;
        if (write != read) d->render_order[write] = slot;
        d->scene.order_pos[slot] = (int32_t)write;
        ++write;
    }
    d->render_used = write;
    d->order_full_dirty = 1;
    d->render_order_identity = 0; /* ricontrollato solo dopo una compattazione scena */
}

static void RectZRepositionLocked(PbeScene *d, UINT32 slot);


/* Rende invisibile un Rect pubblico senza cancellarlo dalla hash o dalla
   memoria di scena. HIDDEN_SLOT distingue un oggetto vivo da uno rimosso. */
static int RenderHideRectLocked(PbeScene *d, UINT32 slot)
{
    int32_t pos = d->scene.order_pos[slot];
    if (pos == HIDDEN_SLOT) return 0;
    if (pos < 0 || (UINT32)pos >= d->render_used) return 0;
    d->render_order[(UINT32)pos] = INVALID_SLOT;
    d->scene.order_pos[slot] = HIDDEN_SLOT;
    DirtyClear(d, slot);
    --d->render_count;
    d->order_full_dirty = 1;
    d->render_order_identity = 0;
    d->render_pending = 1;
    return 1;
}

/* Riporta nel render order un Rect nascosto. Il compattamento riguarda solo
   l'array degli indici visibili e non cambia gli slot della memoria scena. */
static int RenderShowRectLocked(PbeScene *d, UINT32 slot)
{
    if (d->scene.order_pos[slot] != HIDDEN_SLOT) return 0;
    /* Compattazione ammortizzata: solo quando i buchi superano meta' dei
       visibili. Compattare a ogni Show rendeva quadratico mostrare molti
       Rect nascosti (ripristino di hitbox, Show di gruppo) tra rimozioni. */
    if (d->render_used - d->render_count > (d->render_count >> 1) + 64u)
        RenderCompactOrder(d);
    if (!RenderEnsureCapacity(d, d->render_used + 1u)) return 0;
    d->scene.order_pos[slot] = (int32_t)d->render_used;
    if (d->blend_mode && (UINT32)slot < d->blend_capacity) {
        if (d->blend_mode[slot] && d->blend_nonzero_count) --d->blend_nonzero_count;
        d->blend_mode[slot] = 0u;
    }
    if (d->clip_id && (UINT32)slot < d->clip_capacity) {
        if (d->clip_id[slot] && d->clip_nonzero_count) --d->clip_nonzero_count;
        d->clip_id[slot] = 0u;
    }
    if (g_rect_active_tag || g_rect_tags) {
        if (RectEnsureTagsLocked((UINT32)slot + 1u))
            g_rect_tags[slot] = g_rect_active_tag;
    }
    d->render_order[d->render_used++] = slot;
    ++d->render_count;
    if (d->z_nonzero_count) g_z_order_dirty = 1;
    DirtyMark(d, slot);
    d->order_full_dirty = 1;
    d->render_order_identity = 0;
    d->render_pending = 1;
    return 1;
}

/* Sposta lo slot in ordine crescente di Z; a parita' conserva l'ordine
   relativo gia' presente nello stream (ordinamento stabile). */
static void RectZRepositionLocked(PbeScene *d, UINT32 slot)
{
    int32_t pos = d->scene.order_pos[slot];
    if (pos < 0 || !d->render_count) return;
    RenderCompactOrder(d);
    pos = d->scene.order_pos[slot];
    while (pos > 0) {
        UINT32 prev = d->render_order[(UINT32)pos - 1u];
        if (d->scene.z_index[prev] <= d->scene.z_index[slot]) break;
        d->render_order[pos] = prev;
        d->scene.order_pos[prev] = pos;
        --pos;
    }
    while ((UINT32)pos + 1u < d->render_count) {
        UINT32 next = d->render_order[(UINT32)pos + 1u];
        if (d->scene.z_index[next] >= d->scene.z_index[slot]) break;
        d->render_order[pos] = next;
        d->scene.order_pos[next] = pos;
        ++pos;
    }
    d->render_order[pos] = slot;
    d->scene.order_pos[slot] = pos;
    d->render_order_identity = 0;
    d->order_full_dirty = 1;
}

static int RectZCompare(const void *pa, const void *pb)
{
    UINT32 a = *(const UINT32 *)pa, b = *(const UINT32 *)pb;
    int32_t za = g_scene.scene.z_index[a], zb = g_scene.scene.z_index[b];
    if (za != zb) return za < zb ? -1 : 1;
    if (g_scene.scene.order_pos[a] != g_scene.scene.order_pos[b])
        return g_scene.scene.order_pos[a] < g_scene.scene.order_pos[b] ? -1 : 1;
    return 0;
}

static void RectZSortLocked(PbeScene *d)
{
    RenderCompactOrder(d);
    qsort(d->render_order, d->render_count, sizeof(*d->render_order), RectZCompare);
    for (UINT32 i = 0; i < d->render_count; ++i)
        d->scene.order_pos[d->render_order[i]] = (int32_t)i;
    d->render_order_identity = 0;
    d->order_full_dirty = 1;
    g_z_order_dirty = 0;
}

/* Ripristina la hitbox solo se questa e' l'ultima coppia che la usa: una
   hitbox statica puo' servire molti Rect e deve restare nello stato da
   collider finche' esiste almeno un'altra coppia. */
static int ColliderRestoreTargetLocked(PbeScene *d, const PbeCollider *c)
{
    const ColTgtEnt *t = ColTgtFind(c->collider_id);
    int32_t slot;
    int visual_changed = 0;
    if (!t || t->refs > 1u) return 0;          /* la coppia stessa conta come 1 */
    slot = HashFindSlot(d, c->collider_id);
    if (slot == EMPTY_SLOT) return 0;

    d->scene.r[slot] = t->saved.r;
    d->scene.g[slot] = t->saved.g;
    d->scene.b[slot] = t->saved.b;
    d->scene.a[slot] = t->saved.a;
    d->rgba8_valid = 0;

    if (t->saved.visible) {
        if (d->scene.order_pos[slot] == HIDDEN_SLOT)
            visual_changed |= RenderShowRectLocked(d, (UINT32)slot);
        else if (d->scene.order_pos[slot] >= 0) {
            DirtyMark(d, (UINT32)slot);
            d->render_pending = 1;
            visual_changed = 1;
        }
    } else {
        visual_changed |= RenderHideRectLocked(d, (UINT32)slot);
    }
    return visual_changed;
}

/* Una modifica di colore su una hitbox nascosta diventa il suo nuovo colore
   originale. Ricerca O(1) per ID: prima ogni modifica (anche a ogni frame per
   un colore animato) scorreva tutti i collider. */
static void ColliderSavedColorLocked(PbeScene *d, int32_t slot,
                                     float r, float g, float b, float a)
{
    ColTgtEnt *t;
    if (!g_col_tgt_n) return;
    t = ColTgtFind(d->scene.ids[slot]);
    if (t) { t->saved.r = r; t->saved.g = g; t->saved.b = b; t->saved.a = a; }
}

static int ColliderRemoveAtLocked(PbeScene *d, UINT32 index, int restore_target)
{
    int visual_changed = 0;
    int32_t rect_id = d->colliders[index].rect_id;
    int32_t target_id = d->colliders[index].collider_id;
    uint8_t win = d->colliders[index].window_target;
    if (restore_target && !win)
        visual_changed = ColliderRestoreTargetLocked(d, &d->colliders[index]);
    if (!win) ColTgtUnref(target_id);
    ColPairIndexDel(rect_id, target_id, win);
    --d->collider_count;
    if (!d->collider_count) InterlockedExchange(&d->collider_active, 0);
    if (index != d->collider_count) {
        d->colliders[index] = d->colliders[d->collider_count];
        (void)ColPairIndexSet(d->colliders[index].rect_id, d->colliders[index].collider_id,
                              d->colliders[index].window_target, index);
    }
    return visual_changed;
}

/* Lista densa degli slot realmente in movimento. Tutte queste funzioni
   vengono chiamate con scene_lock acquisito. Rimozione O(1) tramite swap-last. */
static int MotionEnsureCapacity(PbeScene *d, UINT32 required)
{
    UINT32 capacity;
    size_t bytes;
    UINT32 *next;
    if (required <= d->moving_capacity) return 1;
    capacity = d->moving_capacity ? d->moving_capacity : 16u;
    while (capacity < required) {
        if (capacity > UINT32_MAX / 2u) return 0;
        capacity *= 2u;
    }
    if (!CheckedMulSize((size_t)capacity, sizeof(UINT32), &bytes)) return 0;
    next = (UINT32 *)realloc(d->moving_slots, bytes);
    if (!next) return 0;
    d->moving_slots = next;
    d->moving_capacity = capacity;
    return 1;
}

static int MotionAddSlot(PbeScene *d, UINT32 slot)
{
    if (d->scene.moving_pos[slot] >= 0) return 1;
    if (!MotionEnsureCapacity(d, d->moving_count + 1u)) return 0;
    d->scene.moving_pos[slot] = (int32_t)d->moving_count;
    d->moving_slots[d->moving_count++] = slot;
    return 1;
}

static void MotionRemoveSlot(PbeScene *d, UINT32 slot)
{
    int32_t position = d->scene.moving_pos[slot];
    if (position < 0) return;
    UINT32 last_index = --d->moving_count;
    UINT32 last_slot = d->moving_slots[last_index];
    if ((UINT32)position != last_index) {
        d->moving_slots[(UINT32)position] = last_slot;
        d->scene.moving_pos[last_slot] = position;
    }
    d->scene.moving_pos[slot] = EMPTY_SLOT;
}

/* Azzeramento delle singole animazioni (scene_lock acquisito). */
static void SizingClear(PbeScene *d, UINT32 slot)
{
    d->scene.sw[slot] = 0.0f;
    d->scene.sh[slot] = 0.0f;
}

static void ColoringClear(PbeScene *d, UINT32 slot)
{
    free(d->scene.col_data[slot]);
    d->scene.col_data[slot] = NULL;
    d->scene.col_count[slot] = 0u;
    d->scene.col_index[slot] = 0u;
    d->scene.col_interval[slot] = 0.0f;
    d->scene.col_timer[slot] = 0.0f;
}

/* Ricalcola i flag ANIM_* dello slot e tiene allineata la lista densa:
   lo slot e' in lista se e solo se almeno un'animazione e' attiva.
   Ritorna 0 solo se manca memoria per aggiungerlo (scene_lock acquisito). */
static int AnimSync(PbeScene *d, UINT32 slot)
{
    uint8_t f = 0;
    if (d->scene.vx[slot] != 0.0f || d->scene.vy[slot] != 0.0f) f |= ANIM_MOVE;
    if (d->scene.sw[slot] != 0.0f || d->scene.sh[slot] != 0.0f) f |= ANIM_SIZE;
    if (d->scene.col_data[slot]) f |= ANIM_COLOR;
    if (d->scene.alpha_speed[slot] != 0.0f) f |= ANIM_ALPHA;
    if (d->scene.path_mode[slot] != PATH_NONE) f |= ANIM_PATH;

    if (f && d->scene.moving_pos[slot] < 0) {
        /* Primo oggetto animato: riparti da un dt pulito, altrimenti il
           primo frame integrerebbe tutto il tempo passato da fermo. */
        if (d->moving_count == 0u)
            (void)QueryPerformanceCounter(&d->motion_last_counter);
        if (!MotionAddSlot(d, slot)) return 0;
    } else if (!f) {
        MotionRemoveSlot(d, slot);
    }
    d->scene.anim[slot] = f;
    return 1;
}

void PbeSceneCompact(PbeScene *d)
{
    UINT32 src, dst = 0, old_used = d->used;
    UINT32 target;
    int sparse;

    RenderCompactOrder(d);
    if (d->count == 0u) {
        d->used = 0;
        d->hash_count = 0u;
        d->free_top = EMPTY_SLOT;
        d->free_count = 0;
        if (d->scene_capacity) {
            memset(d->scene.free_next, 0xFF,
                   (size_t)d->scene_capacity * sizeof(int32_t));
            memset(d->scene.order_pos, 0xFF,
                   (size_t)d->scene_capacity * sizeof(int32_t));
            memset(d->scene.internal, 0,
                   (size_t)d->scene_capacity * sizeof(uint8_t));
            memset(d->scene.corner_radius, 0,
                   (size_t)d->scene_capacity * sizeof(float));
            memset(d->scene.z_index, 0,
                   (size_t)d->scene_capacity * sizeof(int32_t));
            memset(d->scene.material, 0,
                   (size_t)d->scene_capacity * sizeof(uint8_t));
            memset(d->scene.border_style, 0,
                   (size_t)d->scene_capacity * sizeof(PbeRectBorderStyle));
            memset(d->scene.dirty_bits, 0,
                   (size_t)d->dirty_words * sizeof(uint64_t));
            memset(d->scene.dirty_summary, 0,
                   (size_t)d->dirty_summary_words * sizeof(uint64_t));
        }
        d->dirty_count = 0;
        d->moving_count = 0;
        d->z_nonzero_count = 0u;
        g_z_order_dirty = 0;
        d->rounded_count = 0u;
        d->border_count = 0u;
        d->rotation_count = 0u;
        d->extrude_count = 0u;
        if (d->extrude && d->extrude_capacity) {
            memset(d->extrude, 0, (size_t)d->extrude_capacity * sizeof(*d->extrude));
            d->extrude_dirty = 1;
        }
        d->instance_full_dirty = 1;
        d->order_full_dirty = 1;
        d->render_order_identity = 1;
        d->direct_id_map = 1;
        d->direct_id_base = 0;
        if (d->scene_capacity > MIN_CAPACITY)
            (void)SceneShrinkCapacity(d, MIN_CAPACITY);
    } else {
        if (g_z_order_dirty) RectZSortLocked(d);
        sparse = (uint64_t)d->used > (uint64_t)d->count * 2u;
        if (!sparse && d->used == d->count) {
            /* Nessun buco: se serve, ridimensiona direttamente senza
               scansionare e riscrivere tutti gli oggetti a ogni frame. */
            if (d->scene_capacity > MIN_CAPACITY &&
                (uint64_t)d->count * 4u <= d->scene_capacity) {
                UINT32 compact_target = NextPowerOfTwo(
                    d->count > UINT32_MAX / 2u ? UINT32_MAX : d->count * 2u);
                if (compact_target && compact_target < d->scene_capacity)
                    (void)SceneShrinkCapacity(d, compact_target);
            }
            goto shrink_tables;
        }
        if (!sparse && (d->scene_capacity <= MIN_CAPACITY ||
                        (uint64_t)d->count * 4u > d->scene_capacity))
            goto shrink_tables;
    }
    if (d->count == 0u) goto shrink_tables;

    /* In direct-ID mode the hash table is intentionally lazy. Compaction can
       close deleted slots and make IDs non-contiguous (for example 10, 12
       becoming slots 0, 1). Build the table from the old slots BEFORE moving
       them so HashUpdateSlot can keep every entry aligned during compaction.
       If allocation fails, leave the scene untouched and retry next render. */
    if (d->direct_id_map && old_used != d->count) {
        uint64_t required64 = (uint64_t)d->hash_count * 2u;
        UINT32 hash_target;
        if (required64 > UINT32_C(0x40000000)) return;
        hash_target = NextPowerOfTwo((UINT32)required64);
        if (!hash_target) return;
        if (hash_target < d->hash_capacity) hash_target = d->hash_capacity;
        if (!HashResize(d, hash_target)) return;
    }

    for (src = 0; src < old_used; ++src) {
        int32_t pos = d->scene.order_pos[src];
        if (pos == EMPTY_SLOT) continue;
        if (src != dst) {
            int32_t id = d->scene.ids[src];
            d->scene.ids[dst] = id;
            d->scene.x[dst] = d->scene.x[src];
            d->scene.y[dst] = d->scene.y[src];
            d->scene.w[dst] = d->scene.w[src];
            d->scene.h[dst] = d->scene.h[src];
            d->scene.corner_radius[dst] = d->scene.corner_radius[src];
            d->scene.z_index[dst] = d->scene.z_index[src];
            d->scene.material[dst] = d->scene.material[src];
            d->scene.border_style[dst] = d->scene.border_style[src];
            if (d->extrude && dst < d->extrude_capacity && src < d->extrude_capacity) {
                d->extrude[dst] = d->extrude[src];
                memset(&d->extrude[src], 0, sizeof(d->extrude[src]));
                d->extrude_dirty = 1;
            }
            if (d->blend_mode && dst < d->blend_capacity && src < d->blend_capacity) {
                d->blend_mode[dst] = d->blend_mode[src];
                d->blend_mode[src] = 0u;
            }
            if (d->clip_id && dst < d->clip_capacity && src < d->clip_capacity) {
                d->clip_id[dst] = d->clip_id[src];
                d->clip_id[src] = 0u;
            }
            if (g_rect_tags && dst < g_rect_tags_cap && src < g_rect_tags_cap) {
                g_rect_tags[dst] = g_rect_tags[src];
                g_rect_tags[src] = 0u;
            }
            d->scene.r[dst] = d->scene.r[src];
            d->scene.g[dst] = d->scene.g[src];
            d->scene.b[dst] = d->scene.b[src];
            d->scene.a[dst] = d->scene.a[src];
            d->scene.rgba8[dst] = d->scene.rgba8[src];
            d->scene.vx[dst] = d->scene.vx[src];
            d->scene.vy[dst] = d->scene.vy[src];
            d->scene.sw[dst] = d->scene.sw[src];
            d->scene.sh[dst] = d->scene.sh[src];
            d->scene.alpha_target[dst] = d->scene.alpha_target[src];
            d->scene.alpha_speed[dst] = d->scene.alpha_speed[src];
            d->scene.path_x[dst] = d->scene.path_x[src];
            d->scene.path_y[dst] = d->scene.path_y[src];
            d->scene.path_speed[dst] = d->scene.path_speed[src];
            d->scene.path_target_id[dst] = d->scene.path_target_id[src];
            d->scene.path_mask[dst] = d->scene.path_mask[src];
            d->scene.path_mode[dst] = d->scene.path_mode[src];
            d->scene.col_data[dst] = d->scene.col_data[src];
            d->scene.col_interval[dst] = d->scene.col_interval[src];
            d->scene.col_timer[dst] = d->scene.col_timer[src];
            d->scene.col_count[dst] = d->scene.col_count[src];
            d->scene.col_index[dst] = d->scene.col_index[src];
            d->scene.anim[dst] = d->scene.anim[src];
            d->scene.internal[dst] = d->scene.internal[src];
            d->scene.moving_pos[dst] = d->scene.moving_pos[src];
            if (d->scene.moving_pos[dst] >= 0)
                d->moving_slots[(UINT32)d->scene.moving_pos[dst]] = dst;
            d->scene.order_pos[dst] = pos;
            if (pos >= 0)
                d->render_order[(UINT32)pos] = dst;
            if (!d->scene.internal[dst])
                HashUpdateSlot(d, id, (int32_t)dst);
            d->scene.order_pos[src] = EMPTY_SLOT;
            d->scene.moving_pos[src] = EMPTY_SLOT;
            d->scene.corner_radius[src] = 0.0f;
            d->scene.z_index[src] = 0;
            d->scene.material[src] = PBE_MATERIAL_LIT;
            memset(&d->scene.border_style[src], 0, sizeof(d->scene.border_style[src]));
            d->scene.vx[src] = 0.0f;
            d->scene.vy[src] = 0.0f;
            d->scene.sw[src] = 0.0f;
            d->scene.sh[src] = 0.0f;
            d->scene.alpha_speed[src] = 0.0f;
            d->scene.path_mode[src] = PATH_NONE;
            d->scene.path_speed[src] = 0.0f;
            d->scene.path_target_id[src] = 0;
            d->scene.path_mask[src] = 0u;
            d->scene.col_data[src] = NULL;   /* ora appartiene a dst */
            d->scene.col_count[src] = 0u;
            d->scene.anim[src] = 0u;
            d->scene.internal[src] = 0u;
        }
        ++dst;
    }
    d->used = d->count;
    d->direct_id_map = 1;
    d->direct_id_base = d->used ? (int64_t)d->scene.ids[0] : 0;
    for (UINT32 i = 0; i < d->used; ++i) {
        if ((int64_t)d->scene.ids[i] != d->direct_id_base + (int64_t)i) {
            d->direct_id_map = 0;
            break;
        }
    }
    d->render_order_identity = (d->render_count == d->used);
    if (d->render_order_identity) {
        for (UINT32 i = 0; i < d->render_count; ++i) {
            if (d->render_order[i] != i) {
                d->render_order_identity = 0;
                break;
            }
        }
    }
    /* La compattazione cambia gli slot: riallinea una volta i riferimenti
       dei collider, evitando lookup nella hash durante i controlli normali. */
    for (UINT32 i = 0; i < d->collider_count; ++i) {
        d->colliders[i].rect_slot = HashFindSlot(d, d->colliders[i].rect_id);
        d->colliders[i].collider_slot = HashFindSlot(d, d->colliders[i].collider_id);
    }
    d->free_top = EMPTY_SLOT;
    d->free_count = 0;
    for (src = 0; src < d->scene_capacity; ++src) {
        d->scene.free_next[src] = EMPTY_SLOT;
        if (src >= d->used) {
            d->scene.order_pos[src] = EMPTY_SLOT;
            d->scene.moving_pos[src] = EMPTY_SLOT;
            d->scene.corner_radius[src] = 0.0f;
            d->scene.z_index[src] = 0;
            d->scene.material[src] = PBE_MATERIAL_LIT;
            memset(&d->scene.border_style[src], 0, sizeof(d->scene.border_style[src]));
            d->scene.vx[src] = 0.0f;
            d->scene.vy[src] = 0.0f;
            d->scene.sw[src] = 0.0f;
            d->scene.sh[src] = 0.0f;
            d->scene.alpha_speed[src] = 0.0f;
            d->scene.path_mode[src] = PATH_NONE;
            d->scene.path_speed[src] = 0.0f;
            d->scene.path_target_id[src] = 0;
            d->scene.path_mask[src] = 0u;
            d->scene.col_data[src] = NULL;
            d->scene.col_count[src] = 0u;
            d->scene.anim[src] = 0u;
            d->scene.internal[src] = 0u;
        }
    }
    memset(d->scene.dirty_bits, 0, (size_t)d->dirty_words * sizeof(uint64_t));
    memset(d->scene.dirty_summary, 0,
           (size_t)d->dirty_summary_words * sizeof(uint64_t));
    d->dirty_count = 0;
    d->instance_full_dirty = 1;
    d->order_full_dirty = 1;
    if (d->border_count || d->material_used || d->rotation_count)
        d->border_style_dirty = 1;
    if (d->extrude && d->used < d->extrude_capacity) {
        memset(d->extrude + d->used, 0,
               (size_t)(d->extrude_capacity - d->used) * sizeof(*d->extrude));
        d->extrude_dirty = 1;
    }

    target = d->count
        ? NextPowerOfTwo(d->count > UINT32_MAX / 2u ? UINT32_MAX : d->count * 2u)
        : MIN_CAPACITY;
    if (target && target < d->scene_capacity) (void)SceneShrinkCapacity(d, target);

shrink_tables:
    if (d->hash_capacity > MIN_CAPACITY &&
        (uint64_t)d->hash_count * 4u <= d->hash_capacity) {
        UINT32 hash_target = d->hash_count
            ? NextPowerOfTwo(d->hash_count > UINT32_MAX / 2u ? UINT32_MAX : d->hash_count * 2u)
            : MIN_CAPACITY;
        if (hash_target && hash_target < d->hash_capacity) (void)HashResize(d, hash_target);
    }
    if (d->render_capacity > MIN_CAPACITY &&
        (uint64_t)d->render_count * 4u <= d->render_capacity) {
        UINT32 order_target = d->render_count
            ? NextPowerOfTwo(d->render_count > UINT32_MAX / 2u ? UINT32_MAX : d->render_count * 2u)
            : MIN_CAPACITY;
        if (order_target && order_target < d->render_capacity) {
            size_t bytes = (size_t)order_target * sizeof(UINT32);
            UINT32 *p = (UINT32 *)realloc(d->render_order, bytes);
            if (p) {
                d->render_order = p;
                d->render_capacity = order_target;
            }
        }
    }
}

/* ------------------------------------------------------------------------- */
/* Ciclo di vita, usato solo da pbe_dx12.dll                                  */
/* ------------------------------------------------------------------------- */
PbeScene *PbeSceneOpen(PbeNotifyFn fn, void *ctx)
{
    PbeScene *d = &g_scene;
    if (d->open) return NULL;
    memset(d, 0, sizeof(*d));
    if (!QueryPerformanceFrequency(&d->qpc_frequency) ||
        d->qpc_frequency.QuadPart <= 0)
        return NULL;
    InitializeCriticalSection(&d->lock);
    InitializeCriticalSection(&d->callback_lock);
    d->free_top = EMPTY_SLOT;
    d->render_pending = 1;
    d->order_full_dirty = 1;
    d->render_order_identity = 1;
    d->direct_id_map = 1;
    d->direct_id_base = 0;
    d->notify = fn;
    d->notify_ctx = ctx;
    g_z_order_dirty = 0;
    ColIndexClear();
    d->open = 1;
    return d;
}

void PbeSceneActivate(void)
{
    InterlockedExchange(&g_scene.attached, 1);
}

void PbeSceneClose(void)
{
    PbeScene *d = &g_scene;
    if (!d->open) return;
    InterlockedExchangePointer((PVOID volatile *)&g_scene_window, NULL);
    EnterCriticalSection(&d->callback_lock);
    EnterCriticalSection(&d->lock);
    InterlockedExchange(&d->attached, 0);
    d->notify = NULL;
    free(d->colliders);
    d->colliders = NULL;
    d->collider_count = d->collider_capacity = 0u;
    ColIndexFree();
    InterlockedExchange(&d->collider_active, 0);
    free(d->render_order);
    d->render_order = NULL;
    d->render_capacity = d->render_used = d->render_count = 0u;
    free(d->moving_slots);
    d->moving_slots = NULL;
    d->moving_capacity = d->moving_count = 0u;
    free(d->hash_block);
    d->hash_block = d->hash_ids = d->hash_slots = NULL;
    d->hash_capacity = d->hash_count = 0u;
    d->used = d->count = 0u;
    free(d->extrude);
    d->extrude = NULL;
    d->extrude_capacity = d->extrude_count = 0u;
    PbeAnimExtClearLocked(&g_anim_ext);
    d->extrude_dirty = 0;
    free(d->blend_mode);
    d->blend_mode = NULL;
    d->blend_capacity = d->blend_nonzero_count = 0u;
    free(d->clip_id);
    d->clip_id = NULL;
    d->clip_capacity = d->clip_nonzero_count = 0u;
    free(g_rect_tags);
    g_rect_tags = NULL;
    g_rect_tags_cap = 0u;
    g_rect_active_tag = 0u;
    free(d->palette_rgba);
    d->palette_rgba = NULL;
    free(d->palette_rgba8);
    d->palette_rgba8 = NULL;
    d->palette_capacity = d->palette_count = 0u;
    SceneRelease(d);
    free(g_rect_bounds_updates);
    g_rect_bounds_updates = NULL;
    g_rect_bounds_update_capacity = 0u;
    BatchScratchFree();
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    DeleteCriticalSection(&d->callback_lock);
    DeleteCriticalSection(&d->lock);
    memset(d, 0, sizeof(*d));
    g_z_order_dirty = 0;
}

/* Aggiorna esclusivamente gli slot in movimento: nessuna scansione della scena.
   Usa il dt gia' calcolato dal renderer per mantenere sincronizzati tutti i moduli. */
int PbeSceneMotionStepDt(PbeScene *d, double dt)
{
    LARGE_INTEGER now;
    PbeRectWindowEventHook bounds_hook = GetRectWindowEventHook();
    HWND bounds_window = NULL;
    RECT bounds_client;
    int changed = 0;
    int geometry_changed = 0;
    int motion_stopped = 0;
    int has_translation = 0;
    int track_bounds = 0;
    UINT32 moving_before;
    UINT32 bounds_sample_count = 0u;

    if (!d) return -1;
    if (!isfinite(dt) || dt <= 0.0) return 0;
    /* Dopo uno stallo (callback lenta, breakpoint) niente salto: al massimo 50 ms. */
    if (dt > 0.05) dt = 0.05;
    if (bounds_hook) {
        bounds_window = (HWND)InterlockedCompareExchangePointer(
            (PVOID volatile *)&g_scene_window, NULL, NULL);
        track_bounds = bounds_window &&
            GetClientRect(bounds_window, &bounds_client);
    }

    EnterCriticalSection(&d->lock);
    if (!d->moving_count) {
        LeaveCriticalSection(&d->lock);
        return 0;
    }
    PbeRectPaletteMaterializeLocked(d);

    moving_before = d->moving_count;
    if (QueryPerformanceCounter(&now))
        d->motion_last_counter = now;
    RefreshWindowColliderBoundsLocked(d);

    if (track_bounds) {
        if (!EnsureRectBoundsUpdateCapacity(d->moving_count)) {
            LeaveCriticalSection(&d->lock);
            return -1;
        }
        bounds_sample_count = d->moving_count;
        for (UINT32 i = 0; i < bounds_sample_count; ++i) {
            UINT32 slot = d->moving_slots[i];
            PbeRectBoundsUpdate *sample = &g_rect_bounds_updates[i];
            sample->rect_id = d->scene.ids[slot];
            sample->old_x = d->scene.x[slot];
            sample->old_y = d->scene.y[slot];
            sample->old_w = d->scene.w[slot];
            sample->old_h = d->scene.h[slot];
        }
    }

    /* GoTo/Follow aggiornano la velocita' qui, ancora nel thread nativo. */
    PbeAnimDoneEvent done_evs[64];
    uint32_t done_n = 0u;
    PathUpdateLocked(d, dt);
    if (g_anim_ext.count) {
        for (UINT32 k = 0; k < d->moving_count; ++k) {
            UINT32 ks = d->moving_slots[k];
            if ((d->scene.anim[ks] & ANIM_PATH) && d->scene.path_mode[ks] == PATH_NONE) {
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, d->scene.ids[ks], PBE_ANIM_DONE_GOTO);
                changed = 1;
                geometry_changed = 1;
            }
        }
    }

    /* Il solver collisioni gira solo se almeno un Rect trasla. Fade e resize
       non devono scandire inutilmente tutte le hitbox a ogni tick. */
    for (UINT32 i = 0; i < d->moving_count; ++i) {
        UINT32 slot = d->moving_slots[i];
        if ((d->scene.anim[slot] & ANIM_MOVE) &&
            (d->scene.vx[slot] != 0.0f || d->scene.vy[slot] != 0.0f)) {
            has_translation = 1;
            break;
        }
    }

    /* Il moto passa sempre dal solver continuo prima di aggiornare il frame:
       il primo contatto viene quindi raggiunto, non superato e corretto dopo. */
    if (has_translation && MotionResolveCollisionsLocked(d, dt)) {
        changed = 1;
        geometry_changed = 1;
    }

    for (UINT32 i = 0; i < d->moving_count; ) {
        UINT32 slot = d->moving_slots[i];
        uint8_t f = d->scene.anim[slot];
        int dirty = 0;
        int stopped = 0;
        int sync = 0;

        if (f & ANIM_SIZE) {
            float old_w = d->scene.w[slot];
            float old_h = d->scene.h[slot];
            float rate_w = d->scene.sw[slot];
            float rate_h = d->scene.sh[slot];
            float new_w = (float)((double)old_w + (double)rate_w * dt);
            float new_h = (float)((double)old_h + (double)rate_h * dt);
            /* Mai sotto zero: arrivato a 0 l'asse smette di rimpicciolire. */
            int size_done = 0;
            if (new_w <= 0.0f && rate_w < 0.0f) {
                new_w = 0.0f; d->scene.sw[slot] = 0.0f; stopped = 1; size_done = 1;
            }
            if (new_h <= 0.0f && rate_h < 0.0f) {
                new_h = 0.0f; d->scene.sh[slot] = 0.0f; stopped = 1; size_done = 1;
            }
            if (size_done && g_anim_ext.count)
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, d->scene.ids[slot], PBE_ANIM_DONE_SIZE);
            if (new_w != old_w || new_h != old_h) {
                d->scene.w[slot] = new_w;
                d->scene.h[slot] = new_h;
                ++d->size_version;
                dirty = 1;
                geometry_changed = 1;
            }
        }

        if (f & ANIM_COLOR) {
            double interval = (double)d->scene.col_interval[slot];
            double t = (double)d->scene.col_timer[slot] + dt;
            if (t >= interval) {
                /* O(1) anche con intervalli piccolissimi: niente while. */
                double q = floor(t / interval);
                UINT32 count = d->scene.col_count[slot];
                UINT32 adv = (UINT32)fmod(q, (double)count);
                t -= q * interval;
                if (t < 0.0) t = 0.0;
                if (adv) {
                    UINT32 idx = (d->scene.col_index[slot] + adv) % count;
                    const float *c = d->scene.col_data[slot] + (size_t)idx * 4u;
                    d->scene.col_index[slot] = idx;
                    d->scene.r[slot] = c[0]; d->scene.g[slot] = c[1];
                    d->scene.b[slot] = c[2]; d->scene.a[slot] = c[3];
                    d->rgba8_valid = 0;
                    if (d->scene.order_pos[slot] == HIDDEN_SLOT)
                        ColliderSavedColorLocked(d, (int32_t)slot, c[0], c[1], c[2], c[3]);
                    dirty = 1;
                }
            }
            d->scene.col_timer[slot] = (float)t;
        }

        if (f & ANIM_ALPHA) {
            float old_a = d->scene.a[slot];
            float target = d->scene.alpha_target[slot];
            float next_a = old_a;
            int edone = 0;
            if (g_anim_ext.count &&
                PbeAnimExtStepAlphaLocked(&g_anim_ext, d->scene.ids[slot], dt, &next_a, &edone)) {
                /* handled by eased tween */
            } else {
                float step = d->scene.alpha_speed[slot] * (float)dt;
                if (old_a < target) {
                    next_a = old_a + step;
                    if (next_a >= target) next_a = target;
                } else if (old_a > target) {
                    next_a = old_a - step;
                    if (next_a <= target) next_a = target;
                } else {
                    next_a = target;
                }
                edone = (next_a == target);
            }
            if (next_a != old_a) {
                d->scene.a[slot] = next_a;
                d->rgba8_valid = 0;
                if (d->scene.order_pos[slot] == HIDDEN_SLOT)
                    ColliderSavedColorLocked(d, (int32_t)slot,
                        d->scene.r[slot], d->scene.g[slot],
                        d->scene.b[slot], next_a);
                dirty = 1;
            }
            if (edone) {
                d->scene.alpha_speed[slot] = 0.0f;
                stopped = 1;
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, d->scene.ids[slot], PBE_ANIM_DONE_ALPHA);
            }
        }

        /* GoTo termina quando raggiunge il punto; Follow resta registrato
           anche quando e' fermo, per ripartire se il target si muove. */
        if ((f & ANIM_PATH) && d->scene.path_mode[slot] == PATH_NONE)
            sync = 1;
        if (stopped) sync = 1;

        if (dirty && d->scene.order_pos[slot] >= 0) {
            DirtyMark(d, slot);
            changed = 1;
        }
        if (sync) {
            /* Puo' togliere lo slot dalla lista (swap-last): rileggi la
               stessa posizione, ora ci sta un altro slot. */
            (void)AnimSync(d, slot);
            if (d->scene.moving_pos[slot] < 0) continue;
        }
        ++i;
    }

    if (changed)
        d->render_pending = 1;
    motion_stopped = moving_before != 0u && d->moving_count == 0u;
    LeaveCriticalSection(&d->lock);
    if (done_n) PbeAnimExtDispatchDone(done_evs, done_n);
    if (geometry_changed) CollidersCheck(d, 0);
    if (track_bounds && bounds_sample_count) {
        UINT32 event_count = 0u;
        PbeSceneLock(d);
        for (UINT32 i = 0; i < bounds_sample_count; ++i) {
            PbeRectBoundsUpdate *sample = &g_rect_bounds_updates[i];
            int32_t rect_id = sample->rect_id;
            float old_x = sample->old_x, old_y = sample->old_y;
            float old_w = sample->old_w, old_h = sample->old_h;
            int32_t slot = HashFindSlot(d, rect_id);
            float x, y, w, h;
            if (slot == EMPTY_SLOT) continue;
            x = d->scene.x[slot];
            y = d->scene.y[slot];
            w = d->scene.w[slot];
            h = d->scene.h[slot];
            if (x == old_x && y == old_y && w == old_w && h == old_h)
                continue;
            sample = &g_rect_bounds_updates[event_count++];
            sample->rect_id = rect_id;
            sample->contact_now = RectWindowTouchMask(
                &bounds_client, x, y, w, h);
            sample->contact_swept = RectWindowSweptTouchMask(
                &bounds_client, old_x, old_y, old_w, old_h, x, y, w, h);
            sample->outside_now = RectWindowOutsideMask(
                &bounds_client, x, y, w, h);
        }
        LeaveCriticalSection(&d->lock);
        for (UINT32 i = 0; i < event_count; ++i) {
            PbeRectBoundsUpdate *event = &g_rect_bounds_updates[i];
            bounds_hook(bounds_window, event->rect_id,
                        event->contact_now, event->contact_swept,
                        event->outside_now);
        }
    }
    if (motion_stopped) (void)Notify(d, PBE_NOTIFY_MOTION);
    return changed;
}

int PbeSceneMotionStep(PbeScene *d)
{
    LARGE_INTEGER now;
    double dt;
    if (!d) return -1;
    if (!QueryPerformanceCounter(&now)) return -1;
    EnterCriticalSection(&d->lock);
    if (!d->moving_count) {
        LeaveCriticalSection(&d->lock);
        return 0;
    }
    dt = (double)(now.QuadPart - d->motion_last_counter.QuadPart) /
         (double)d->qpc_frequency.QuadPart;
    d->motion_last_counter = now;
    LeaveCriticalSection(&d->lock);
    if (dt <= 0.0) return 0;
    return PbeSceneMotionStepDt(d, dt);
}

/* Crea un Rect con scene->lock acquisito. L'ID non deve esistere. Non
   notifica: lo fa il chiamante (una volta sola anche per i batch). */
static int RectCreateLocked(PbeScene *d, int32_t id, float x, float y,
                            float w, float h, float r, float g, float b, float a,
                            int mark_dirty)
{
    int32_t slot;
    int direct_insert = 0;

    if (d->free_top == EMPTY_SLOT && d->used == d->scene_capacity) {
        if (d->used >= UINT32_C(0x40000000) || !SceneEnsureCapacity(d, d->used + 1u))
            return PBE_ERR_OUT_OF_MEMORY;
    }
    if (d->render_used > d->render_count &&
        (d->render_used == d->render_capacity ||
         d->render_used - d->render_count >= d->render_capacity / 4u))
        RenderCompactOrder(d);
    if (d->render_used >= UINT32_C(0x40000000) ||
        !RenderEnsureCapacity(d, d->render_used + 1u))
        return PBE_ERR_OUT_OF_MEMORY;

    /* Determine the slot before reserving hash storage. A contiguous ID map
       needs no hash table at all: ID -> slot is a subtraction. This is the
       normal path for RectBatch with FPackIdRange and keeps creation O(N)
       with sequential scene writes instead of O(N) hash insertion work. */
    slot = d->free_top != EMPTY_SLOT
        ? d->free_top : (int32_t)d->used;

    if (d->direct_id_map) {
        int64_t base = d->count ? d->direct_id_base
                               : (int64_t)id - (int64_t)slot;
        direct_insert = ((int64_t)id - (int64_t)slot) == base;
        if (!direct_insert) {
            uint64_t required64 = (uint64_t)d->hash_count + 1u;
            UINT32 hash_target;
            if (required64 > UINT32_C(0x20000000)) return PBE_ERR_OUT_OF_MEMORY;
            hash_target = NextPowerOfTwo((UINT32)(required64 * 2u));
            if (!hash_target) return PBE_ERR_OUT_OF_MEMORY;
            if (hash_target < d->hash_capacity) hash_target = d->hash_capacity;
            if (!HashResize(d, hash_target)) return PBE_ERR_OUT_OF_MEMORY;
            d->direct_id_map = 0;
        }
    }

    if (!direct_insert && !HashEnsureInsert(d))
        return PBE_ERR_OUT_OF_MEMORY;

    if (d->free_top != EMPTY_SLOT) {
        d->free_top = d->scene.free_next[slot];
        d->scene.free_next[slot] = EMPTY_SLOT;
        --d->free_count;
    } else {
        ++d->used;
    }

    d->scene.ids[slot] = id;
    if (d->count == 0u)
        d->direct_id_base = (int64_t)id - (int64_t)slot;
    else if ((int64_t)id - (int64_t)slot != d->direct_id_base)
        d->direct_id_map = 0;
    d->scene.x[slot] = x; d->scene.y[slot] = y;
    d->scene.w[slot] = w; d->scene.h[slot] = h;
    d->scene.corner_radius[slot] = 0.0f;
    d->scene.z_index[slot] = 0;
    d->scene.material[slot] = PBE_MATERIAL_LIT;
    memset(&d->scene.border_style[slot], 0, sizeof(d->scene.border_style[slot]));
    if (d->border_count || d->material_used || d->rotation_count)
        d->border_style_dirty = 1;
    ++d->size_version;
    d->scene.r[slot] = r; d->scene.g[slot] = g;
    d->scene.b[slot] = b; d->scene.a[slot] = a;
    d->rgba8_valid = 0;
    d->scene.vx[slot] = 0.0f; d->scene.vy[slot] = 0.0f;
    d->scene.sw[slot] = 0.0f; d->scene.sh[slot] = 0.0f;
    d->scene.alpha_target[slot] = a; d->scene.alpha_speed[slot] = 0.0f;
    d->scene.path_x[slot] = x; d->scene.path_y[slot] = y;
    d->scene.path_speed[slot] = 0.0f;
    d->scene.path_target_id[slot] = 0;
    d->scene.path_mask[slot] = 0u; d->scene.path_mode[slot] = PATH_NONE;
    d->scene.col_data[slot] = NULL; d->scene.col_count[slot] = 0u;
    d->scene.col_index[slot] = 0u; d->scene.col_interval[slot] = 0.0f;
    d->scene.col_timer[slot] = 0.0f; d->scene.anim[slot] = 0u;
    d->scene.internal[slot] = 0u;
    d->scene.moving_pos[slot] = EMPTY_SLOT;
    d->scene.order_pos[slot] = (int32_t)d->render_used;
    if (d->blend_mode && (UINT32)slot < d->blend_capacity) {
        if (d->blend_mode[slot] && d->blend_nonzero_count) --d->blend_nonzero_count;
        d->blend_mode[slot] = 0u;
    }
    if (d->clip_id && (UINT32)slot < d->clip_capacity) {
        if (d->clip_id[slot] && d->clip_nonzero_count) --d->clip_nonzero_count;
        d->clip_id[slot] = 0u;
    }
    if (g_rect_active_tag || g_rect_tags) {
        if (RectEnsureTagsLocked((UINT32)slot + 1u))
            g_rect_tags[slot] = g_rect_active_tag;
    }
    if ((UINT32)slot != d->render_used) d->render_order_identity = 0;
    d->render_order[d->render_used++] = (UINT32)slot;
    ++d->render_count;
    if (d->z_nonzero_count) {
        g_z_order_dirty = 1;
        d->render_order_identity = 0;
        d->order_full_dirty = 1;
    }
    ++d->count;

    if (direct_insert) {
        ++d->hash_count;
    } else if (!HashInsert(d, id, slot)) {
        /* Le riserve preventive rendono questo ramo una protezione di
           consistenza; in caso di fallimento il nuovo slot torna libero. */
        int32_t pos = d->scene.order_pos[slot];
        if (pos >= 0 && (UINT32)pos < d->render_used) {
            if ((UINT32)pos + 1u == d->render_used) {
                --d->render_used;
            } else {
                d->render_order[(UINT32)pos] = INVALID_SLOT;
                d->order_full_dirty = 1;
                d->render_order_identity = 0;
            }
        }
        --d->render_count; --d->count;
        d->scene.order_pos[slot] = EMPTY_SLOT;
        d->scene.free_next[slot] = d->free_top;
        d->free_top = slot; ++d->free_count;
        return PBE_ERR_OUT_OF_MEMORY;
    }

    if (mark_dirty) DirtyMark(d, (UINT32)slot);
    d->render_pending = 1;
    return PBE_OK;
}

int RectCornerRadius(int32_t id, float radius)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float previous;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(radius) || radius < 0.0f) return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    previous = d->scene.corner_radius[slot];
    if (previous != radius) {
        if (previous <= 0.0f && radius > 0.0f) ++d->rounded_count;
        else if (previous > 0.0f && radius <= 0.0f) --d->rounded_count;
        d->scene.corner_radius[slot] = radius;
        DirtyMark(d, (UINT32)slot);
        d->render_pending = 1;
    }
    LeaveCriticalSection(&d->lock);
    if (previous != radius) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

static int RectBorderStyleSetLocked(PbeScene *d, UINT32 slot, float width,
                                    float r, float g, float b, float a,
                                    int filled)
{
    PbeRectBorderStyle next = {0};
    PbeRectBorderStyle *current = &d->scene.border_style[slot];
    next.flags = current->flags & PBE_RECT_ROTATION_MASK;
    if (width > 0.0f || !filled) {
        next.width = width;
        next.r = r; next.g = g; next.b = b; next.a = a;
        next.flags |= PBE_RECT_BORDER_ENABLED |
            (filled ? PBE_RECT_BORDER_FILL : 0u);
    }
    if (memcmp(current, &next, sizeof(next)) == 0) return 0;
    if (current->flags & PBE_RECT_BORDER_ENABLED) --d->border_count;
    if (next.flags & PBE_RECT_BORDER_ENABLED) ++d->border_count;
    *current = next;
    d->border_style_dirty = 1;
    DirtyMark(d, slot);
    d->render_pending = 1;
    return 1;
}

static UINT32 RectRotationCode(float degrees)
{
    float wrapped = fmodf(degrees, 360.0f);
    UINT32 code;
    if (wrapped < 0.0f) wrapped += 360.0f;
    code = (UINT32)(wrapped * (4096.0f / 360.0f) + 0.5f);
    return code & 4095u;
}

int RectRotation(int32_t id, float degrees)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    UINT32 old_code, new_code;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(degrees)) return PBE_ERR_INVALID_ARG;
    new_code = RectRotationCode(degrees);
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    old_code = (d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >>
               PBE_RECT_ROTATION_SHIFT;
    if (old_code != new_code) {
        if (!old_code && new_code) ++d->rotation_count;
        else if (old_code && !new_code) --d->rotation_count;
        d->scene.border_style[slot].flags =
            (d->scene.border_style[slot].flags & ~PBE_RECT_ROTATION_MASK) |
            (new_code << PBE_RECT_ROTATION_SHIFT);
        d->border_style_dirty = 1;
        d->render_pending = 1;
    }
    LeaveCriticalSection(&d->lock);
    if (old_code != new_code) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectRotationBatch(const int32_t *ids, UINT32 count,
                      const float *degrees, UINT32 ndegrees)
{
    PbeScene *d = &g_scene;
    UINT32 i, k = 0u, applied = 0u;
    int changed = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !degrees || !ndegrees || count > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    for (i = 0; i < ndegrees; ++i)
        if (!isfinite(degrees[i])) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(d, ids[i]);
        if (slot != EMPTY_SLOT) {
            UINT32 old_code = (d->scene.border_style[slot].flags &
                               PBE_RECT_ROTATION_MASK) >> PBE_RECT_ROTATION_SHIFT;
            UINT32 new_code = RectRotationCode(degrees[k]);
            ++applied;
            if (old_code != new_code) {
                if (!old_code && new_code) ++d->rotation_count;
                else if (old_code && !new_code) --d->rotation_count;
                d->scene.border_style[slot].flags =
                    (d->scene.border_style[slot].flags & ~PBE_RECT_ROTATION_MASK) |
                    (new_code << PBE_RECT_ROTATION_SHIFT);
                changed = 1;
            }
        }
        if (++k == ndegrees) k = 0u;
    }
    if (changed) { d->border_style_dirty = 1; d->render_pending = 1; }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return (int)applied;
}

int RectZ(int32_t id, int32_t z)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (d->scene.z_index[slot] != z) {
        if (!d->scene.z_index[slot] && z) ++d->z_nonzero_count;
        else if (d->scene.z_index[slot] && !z) --d->z_nonzero_count;
        d->scene.z_index[slot] = z;
        if (g_z_order_dirty) RectZSortLocked(d);
        RectZRepositionLocked(d, (UINT32)slot);
        d->render_pending = 1;
        changed = 1;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectZBatch(const int32_t *ids, UINT32 count, const int32_t *z_values,
               UINT32 nz)
{
    PbeScene *d = &g_scene;
    UINT32 i, k = 0u, applied = 0u;
    int changed = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !z_values || !nz || count > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(d, ids[i]);
        if (slot != EMPTY_SLOT && d->scene.z_index[slot] != z_values[k]) {
            const int32_t old_z = d->scene.z_index[slot];
            const int32_t new_z = z_values[k];
            if (!old_z && new_z) ++d->z_nonzero_count;
            else if (old_z && !new_z) --d->z_nonzero_count;
            d->scene.z_index[slot] = new_z;
            d->render_pending = 1;
            changed = 1;
        }
        if (slot != EMPTY_SLOT) ++applied;
        if (++k == nz) k = 0u;
    }
    if (changed || g_z_order_dirty) RectZSortLocked(d);
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return (int)applied;
}

int RectBorder(int32_t id, float width, float r, float g, float b, float a,
               int filled)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(width) || width < 0.0f ||
        !isfinite(r) || !isfinite(g) || !isfinite(b) || !isfinite(a) ||
        (filled != 0 && filled != 1))
        return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = RectBorderStyleSetLocked(d, (UINT32)slot, width, r, g, b, a, filled);
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

static inline int RectCreateArgsValid(float x, float y, float w, float h,
                                      float r, float g, float b, float a)
{
    return isfinite(x) && isfinite(y) &&
           isfinite(w) && isfinite(h) && w > 0.0f && h > 0.0f &&
           isfinite(r) && isfinite(g) && isfinite(b) && isfinite(a);
}

int Rect(int32_t id, float x, float y, float w, float h,
         float r, float g, float b, float a);

int RectRounded(int32_t id, float x, float y, float w, float h, float radius,
                float r, float g, float b, float a)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!RectCreateArgsValid(x, y, w, h, r, g, b, a) ||
        !isfinite(radius) || radius < 0.0f)
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    if (HashFindSlot(d, id) != EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    rc = RectCreateLocked(d, id, x, y, w, h, r, g, b, a, radius == 0.0f);
    if (rc == PBE_OK && radius > 0.0f) {
        slot = HashFindSlot(d, id);
        d->scene.corner_radius[slot] = radius;
        ++d->rounded_count;
        DirtyMark(d, (UINT32)slot);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) return rc;
    Notify(d, PBE_NOTIFY_WAKE);
    NotifyRectWindowBoundsChange(id, x, y, w, h, 1);
    return PBE_OK;
}

int Rect(int32_t id, float x, float y, float w, float h,
             float r, float g, float b, float a)
{
    PbeScene *d = &g_scene;
    int rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!RectCreateArgsValid(x, y, w, h, r, g, b, a))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    if (HashFindSlot(d, id) != EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    rc = RectCreateLocked(d, id, x, y, w, h, r, g, b, a, 1);
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) return rc;
    Notify(d, PBE_NOTIFY_WAKE);
    NotifyRectWindowBoundsChange(id, x, y, w, h, 1);
    return PBE_OK;
}

enum RectFieldGroup {
    RECT_FIELDS_MOVE = 1,
    RECT_FIELDS_SIZE = 2,
    RECT_FIELDS_COLOR = 3
};

static int UpdateRectFields(int32_t id, UINT32 mask, UINT32 valid_mask,
                            const float *values, UINT32 field_count,
                            enum RectFieldGroup group)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed = 0;
    int visual_changed = 0;
    int motion_changed = 0;
    float old_x, old_y, old_w, old_h;
    float *fields[4] = {NULL, NULL, NULL, NULL};
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (mask & ~valid_mask) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < field_count; ++i) {
        if (mask & (1u << i)) {
            if (!isfinite(values[i])) return PBE_ERR_INVALID_ARG;
            if (group == RECT_FIELDS_SIZE && !(values[i] > 0.0f))
                return PBE_ERR_INVALID_ARG;
        }
    }

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    old_x = d->scene.x[slot];
    old_y = d->scene.y[slot];
    old_w = d->scene.w[slot];
    old_h = d->scene.h[slot];
    if (group == RECT_FIELDS_MOVE) {
        fields[0] = d->scene.x; fields[1] = d->scene.y;
    } else if (group == RECT_FIELDS_SIZE) {
        fields[0] = d->scene.w; fields[1] = d->scene.h;
    } else {
        fields[0] = d->scene.r; fields[1] = d->scene.g;
        fields[2] = d->scene.b; fields[3] = d->scene.a;
    }
    for (UINT32 i = 0; i < field_count; ++i) {
        if (mask & (1u << i)) {
            float *field = &fields[i][slot];
            if (*field != values[i]) {
                *field = values[i];
                changed = 1;
            }
        }
    }
    /* Un cambio esplicito di alpha sostituisce un eventuale fade in corso. */
    if (group == RECT_FIELDS_COLOR && (mask & COLOR_A) &&
        d->scene.alpha_speed[slot] != 0.0f) {
        d->scene.alpha_speed[slot] = 0.0f;
        (void)AnimSync(d, (UINT32)slot);
        motion_changed = 1;
    }
    if (changed && group == RECT_FIELDS_SIZE) ++d->size_version;
    if (changed && group == RECT_FIELDS_COLOR) d->rgba8_valid = 0;
    if (changed && d->scene.order_pos[slot] >= 0) {
        DirtyMark(d, (UINT32)slot);
        d->render_pending = 1;
        visual_changed = 1;
    }
    /* Se il Rect collider e' nascosto, una modifica colore diventa il suo
       nuovo colore originale da ripristinare quando si arresta il collider. */
    if (changed && group == RECT_FIELDS_COLOR &&
        d->scene.order_pos[slot] == HIDDEN_SLOT) {
        ColliderSavedColorLocked(d, slot, d->scene.r[slot], d->scene.g[slot],
                                 d->scene.b[slot], d->scene.a[slot]);
    }
    LeaveCriticalSection(&d->lock);
    if (motion_changed) (void)Notify(d, PBE_NOTIFY_MOTION);
    if (visual_changed) Notify(d, PBE_NOTIFY_WAKE);
    if (changed && group != RECT_FIELDS_COLOR) {
        CollidersCheck(d, 1);
        NotifyRectWindowBoundsChange(id, old_x, old_y, old_w, old_h, 0);
    }
    return PBE_OK;
}

int RectMove(int32_t id, UINT32 mask, float x, float y)
{
    const float values[2] = {x, y};
    return UpdateRectFields(id, mask, MOVE_X | MOVE_Y, values, 2, RECT_FIELDS_MOVE);
}

int RectSize(int32_t id, UINT32 mask, float w, float h)
{
    const float values[2] = {w, h};
    return UpdateRectFields(id, mask, SIZE_W | SIZE_H, values, 2, RECT_FIELDS_SIZE);
}

int RectScale(int32_t id, float sx, float sy)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float old_x, old_y, old_w, old_h;
    float new_w, new_h, new_x, new_y;
    int changed = 0, visual_changed = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(sx) || !(sx > 0.0f) || !isfinite(sy) || !(sy > 0.0f))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    old_x = d->scene.x[slot];
    old_y = d->scene.y[slot];
    old_w = d->scene.w[slot];
    old_h = d->scene.h[slot];
    new_w = old_w * sx;
    new_h = old_h * sy;
    if (!isfinite(new_w) || !(new_w > 0.0f) || !isfinite(new_h) || !(new_h > 0.0f)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    new_x = (old_x + 0.5f * old_w) - 0.5f * new_w;
    new_y = (old_y + 0.5f * old_h) - 0.5f * new_h;
    if (new_x != old_x || new_y != old_y || new_w != old_w || new_h != old_h) {
        d->scene.x[slot] = new_x;
        d->scene.y[slot] = new_y;
        d->scene.w[slot] = new_w;
        d->scene.h[slot] = new_h;
        ++d->size_version;
        changed = 1;
        if (d->scene.order_pos[slot] >= 0) {
            DirtyMark(d, (UINT32)slot);
            d->render_pending = 1;
            visual_changed = 1;
        }
    }
    LeaveCriticalSection(&d->lock);
    if (visual_changed) Notify(d, PBE_NOTIFY_WAKE);
    if (changed) {
        CollidersCheck(d, 1);
        NotifyRectWindowBoundsChange(id, old_x, old_y, old_w, old_h, 0);
    }
    return PBE_OK;
}

int RectColor(int32_t id, UINT32 mask, float r, float g, float b, float a)
{
    const float values[4] = {r, g, b, a};
    return UpdateRectFields(id, mask, COLOR_R | COLOR_G | COLOR_B | COLOR_A,
                            values, 4, RECT_FIELDS_COLOR);
}

/* Alpha: 0 = completamente trasparente, 1 = completamente opaco. */
int RectTransparency(int32_t id, float alpha)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed;
    int motion_changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!(alpha >= 0.0f && alpha <= 1.0f)) return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = d->scene.a[slot] != alpha;
    motion_changed = d->scene.alpha_speed[slot] != 0.0f;
    d->scene.a[slot] = alpha;
    if (changed) d->rgba8_valid = 0;
    d->scene.alpha_target[slot] = alpha;
    d->scene.alpha_speed[slot] = 0.0f;
    if (motion_changed) (void)AnimSync(d, (UINT32)slot);
    if (changed && d->scene.order_pos[slot] >= 0) {
        DirtyMark(d, (UINT32)slot);
        d->render_pending = 1;
    } else if (changed && d->scene.order_pos[slot] == HIDDEN_SLOT) {
        ColliderSavedColorLocked(d, slot, d->scene.r[slot], d->scene.g[slot],
                                 d->scene.b[slot], d->scene.a[slot]);
    }
    LeaveCriticalSection(&d->lock);
    if (motion_changed) (void)Notify(d, PBE_NOTIFY_MOTION);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Fade alpha a velocita' costante (unita' alpha al secondo). */
int RectTransparencyTo(int32_t id, float alpha, float speed)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float old_target, old_speed;
    int changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!(alpha >= 0.0f && alpha <= 1.0f) ||
        !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    old_target = d->scene.alpha_target[slot];
    old_speed = d->scene.alpha_speed[slot];
    d->scene.alpha_target[slot] = alpha;
    d->scene.alpha_speed[slot] = d->scene.a[slot] == alpha ? 0.0f : speed;
    if (g_anim_ext.count && d->scene.a[slot] != alpha)
        (void)PbeAnimExtBeginAlphaLocked(&g_anim_ext, id, d->scene.a[slot], alpha, speed);
    changed = d->scene.alpha_speed[slot] != old_speed || old_target != alpha;
    if (!AnimSync(d, (UINT32)slot)) {
        d->scene.alpha_target[slot] = old_target;
        d->scene.alpha_speed[slot] = old_speed;
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&d->lock);

    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        PbeSceneLock(d);
        slot = HashFindSlot(d, id);
        if (slot != EMPTY_SLOT) {
            d->scene.alpha_target[slot] = old_target;
            d->scene.alpha_speed[slot] = old_speed;
            (void)AnimSync(d, (UINT32)slot);
        }
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (changed) Notify(d, PBE_NOTIFY_RENDER);
    return PBE_OK;
}

/*
 * Imposta una velocita' costante in pixel/secondo sugli assi selezionati.
 * MOVE_X_ONLY e MOVE_Y_ONLY azzerano anche la velocita' dell'altro asse.
 * Se entrambi gli assi sono selezionati, speed viene applicata a entrambi.
 * La funzione non muove subito il rettangolo: lo aggiorna il timer nativo.
 */
int RectMoving(int32_t id, UINT32 mask, float speed)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float old_vx, old_vy, base_vx, base_vy, next_vx, next_vy;
    float old_path_x, old_path_y, old_path_speed;
    int32_t old_target_id;
    UINT32 old_path_mask;
    uint8_t old_mode;
    int changed;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!mask ||
        (mask & ~(MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY)) ||
        ((mask & (MOVE_X_ONLY | MOVE_Y_ONLY)) &&
         mask != MOVE_X_ONLY && mask != MOVE_Y_ONLY) ||
        !(speed <= FLT_MAX && speed >= -FLT_MAX))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }

    old_vx = d->scene.vx[slot];
    old_vy = d->scene.vy[slot];
    old_path_x = d->scene.path_x[slot];
    old_path_y = d->scene.path_y[slot];
    old_path_speed = d->scene.path_speed[slot];
    old_target_id = d->scene.path_target_id[slot];
    old_path_mask = d->scene.path_mask[slot];
    old_mode = d->scene.path_mode[slot];
    base_vx = old_mode == PATH_NONE ? old_vx : 0.0f;
    base_vy = old_mode == PATH_NONE ? old_vy : 0.0f;
    /* Un comando Moving manuale prende il controllo del Rect. */
    d->scene.path_mode[slot] = PATH_NONE;
    d->scene.path_speed[slot] = 0.0f;
    d->scene.path_target_id[slot] = 0;
    d->scene.path_mask[slot] = 0u;
    if (mask == MOVE_X_ONLY) {
        next_vx = speed;
        next_vy = 0.0f;
    } else if (mask == MOVE_Y_ONLY) {
        next_vx = 0.0f;
        next_vy = speed;
    } else {
        next_vx = (mask & MOVE_X) ? speed : base_vx;
        next_vy = (mask & MOVE_Y) ? speed : base_vy;
    }
    changed = next_vx != old_vx || next_vy != old_vy;

    d->scene.vx[slot] = next_vx;
    d->scene.vy[slot] = next_vy;
    if (!AnimSync(d, (UINT32)slot)) {
        d->scene.vx[slot] = old_vx;
        d->scene.vy[slot] = old_vy;
        d->scene.path_x[slot] = old_path_x;
        d->scene.path_y[slot] = old_path_y;
        d->scene.path_speed[slot] = old_path_speed;
        d->scene.path_target_id[slot] = old_target_id;
        d->scene.path_mask[slot] = old_path_mask;
        d->scene.path_mode[slot] = old_mode;
        (void)AnimSync(d, (UINT32)slot);
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&d->lock);

    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        /* Se non si riesce ad avviare il timer, ripristina lo stato precedente. */
        PbeSceneLock(d);
        slot = HashFindSlot(d, id);
        if (slot != EMPTY_SLOT) {
            d->scene.vx[slot] = old_vx;
            d->scene.vy[slot] = old_vy;
            d->scene.path_x[slot] = old_path_x;
            d->scene.path_y[slot] = old_path_y;
            d->scene.path_speed[slot] = old_path_speed;
            d->scene.path_target_id[slot] = old_target_id;
            d->scene.path_mask[slot] = old_path_mask;
            d->scene.path_mode[slot] = old_mode;
            (void)AnimSync(d, (UINT32)slot);
        }
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }

    if (changed && (next_vx != 0.0f || next_vy != 0.0f))
        Notify(d, PBE_NOTIFY_RENDER);
    return PBE_OK;
}

/* Ferma soltanto gli assi selezionati; l'altro asse continua a muoversi. */
int RectStop(int32_t id, UINT32 mask)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed = 0;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y)))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (mask & MOVE_X) {
        changed |= d->scene.vx[slot] != 0.0f;
        d->scene.vx[slot] = 0.0f;
    }
    if (mask & MOVE_Y) {
        changed |= d->scene.vy[slot] != 0.0f;
        d->scene.vy[slot] = 0.0f;
    }
    if (d->scene.path_mode[slot] != PATH_NONE) {
        UINT32 old_path_mask = d->scene.path_mask[slot];
        if (mask & MOVE_X) d->scene.path_mask[slot] &= ~(MOVE_X | MOVE_X_ONLY);
        if (mask & MOVE_Y) d->scene.path_mask[slot] &= ~(MOVE_Y | MOVE_Y_ONLY);
        if (d->scene.path_mask[slot] != old_path_mask) changed = 1;
        if (!(d->scene.path_mask[slot] &
              (MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY))) {
            d->scene.path_mode[slot] = PATH_NONE;
            d->scene.path_speed[slot] = 0.0f;
            d->scene.path_target_id[slot] = 0;
        }
    }
    (void)AnimSync(d, (UINT32)slot);   /* in rimozione non alloca: non fallisce */
    LeaveCriticalSection(&d->lock);

    if (changed)
        (void)Notify(d, PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int RectMovingStop(int32_t id, UINT32 mask)
{
    return RectStop(id, mask);
}

static int RectPathSet(int32_t id, int32_t target_id, UINT32 mask,
                       float speed, uint8_t mode)
{
    PbeScene *d = &g_scene;
    int32_t slot, target_slot;
    int allow_x, allow_y, axis_only;
    float old_vx, old_vy, old_x, old_y, old_speed;
    int32_t old_target_id;
    UINT32 old_mask;
    uint8_t old_mode;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (id == target_id ||
        !MoveMaskAxes(mask, &allow_x, &allow_y, &axis_only) ||
        !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    (void)allow_x; (void)allow_y; (void)axis_only;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    target_slot = HashFindSlot(d, target_id);
    if (slot == EMPTY_SLOT || target_slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }

    old_vx = d->scene.vx[slot]; old_vy = d->scene.vy[slot];
    old_x = d->scene.path_x[slot]; old_y = d->scene.path_y[slot];
    old_speed = d->scene.path_speed[slot];
    old_target_id = d->scene.path_target_id[slot];
    old_mask = d->scene.path_mask[slot];
    old_mode = d->scene.path_mode[slot];

    d->scene.path_mode[slot] = mode;
    d->scene.path_target_id[slot] = mode == PATH_FOLLOW ? target_id : 0;
    d->scene.path_x[slot] = d->scene.x[target_slot];
    d->scene.path_y[slot] = d->scene.y[target_slot];
    d->scene.path_speed[slot] = speed;
    d->scene.path_mask[slot] = mask;
    d->scene.vx[slot] = d->scene.vy[slot] = 0.0f;
    if (mode == PATH_GOTO && g_anim_ext.count) {
        (void)PbeAnimExtBeginGotoLocked(&g_anim_ext, id,
            d->scene.x[slot], d->scene.y[slot],
            d->scene.path_x[slot], d->scene.path_y[slot], speed);
    } else if (g_anim_ext.count) {
        PbeAnimExtCancelGotoLocked(&g_anim_ext, id);
    }
    if (!AnimSync(d, (UINT32)slot)) {
        d->scene.vx[slot] = old_vx; d->scene.vy[slot] = old_vy;
        d->scene.path_x[slot] = old_x; d->scene.path_y[slot] = old_y;
        d->scene.path_speed[slot] = old_speed;
        d->scene.path_target_id[slot] = old_target_id;
        d->scene.path_mask[slot] = old_mask;
        d->scene.path_mode[slot] = old_mode;
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&d->lock);

    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        PbeSceneLock(d);
        slot = HashFindSlot(d, id);
        if (slot != EMPTY_SLOT) {
            d->scene.vx[slot] = old_vx; d->scene.vy[slot] = old_vy;
            d->scene.path_x[slot] = old_x; d->scene.path_y[slot] = old_y;
            d->scene.path_speed[slot] = old_speed;
            d->scene.path_target_id[slot] = old_target_id;
            d->scene.path_mask[slot] = old_mask;
            d->scene.path_mode[slot] = old_mode;
            (void)AnimSync(d, (UINT32)slot);
        }
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    Notify(d, PBE_NOTIFY_RENDER);
    return PBE_OK;
}

int RectGoTo(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return RectPathSet(id, target_id, mask, speed, PATH_GOTO);
}

int RectFollow(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return RectPathSet(id, target_id, mask, speed, PATH_FOLLOW);
}

int RectPathStop(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = d->scene.path_mode[slot] != PATH_NONE ||
              d->scene.vx[slot] != 0.0f || d->scene.vy[slot] != 0.0f;
    d->scene.path_mode[slot] = PATH_NONE;
    d->scene.path_target_id[slot] = 0;
    d->scene.path_speed[slot] = 0.0f;
    d->scene.path_mask[slot] = 0u;
    d->scene.vx[slot] = d->scene.vy[slot] = 0.0f;
    (void)AnimSync(d, (UINT32)slot);
    LeaveCriticalSection(&d->lock);
    if (changed) (void)Notify(d, PBE_NOTIFY_MOTION);
    return PBE_OK;
}

static uint32_t g_random_state;

static uint32_t RandomNextLocked(void)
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

int RectRandomMove(int32_t id, UINT32 mask, float speed)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int allow_x, allow_y, axis_only;
    float vx = 0.0f, vy = 0.0f;
    float old_vx, old_vy, old_path_x, old_path_y, old_path_speed;
    int32_t old_target_id;
    UINT32 old_path_mask;
    uint8_t old_mode;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!MoveMaskAxes(mask, &allow_x, &allow_y, &axis_only) ||
        !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    {
        uint32_t direction = RandomNextLocked();
        if (allow_x && allow_y && !axis_only) {
            /* Maschera normale X|Y: otto direzioni, diagonali normalizzate. */
            switch (direction & 7u) {
                case 0u: vx = -speed; break;
                case 1u: vx =  speed; break;
                case 2u: vy = -speed; break;
                case 3u: vy =  speed; break;
                case 4u: vx = -speed * 0.70710678118f; vy = -speed * 0.70710678118f; break;
                case 5u: vx =  speed * 0.70710678118f; vy = -speed * 0.70710678118f; break;
                case 6u: vx = -speed * 0.70710678118f; vy =  speed * 0.70710678118f; break;
                default: vx = speed * 0.70710678118f; vy = speed * 0.70710678118f; break;
            }
        } else if (allow_x && allow_y) {
            /* Maschera *_ONLY: solo cardinali, mai una diagonale. */
            switch (direction & 3u) {
                case 0u: vx = -speed; break;
                case 1u: vx =  speed; break;
                case 2u: vy = -speed; break;
                default: vy =  speed; break;
            }
        } else if (allow_x) {
            vx = (direction & 1u) ? speed : -speed;
        } else {
            vy = (direction & 1u) ? speed : -speed;
        }
    }

    old_vx = d->scene.vx[slot]; old_vy = d->scene.vy[slot];
    old_path_x = d->scene.path_x[slot]; old_path_y = d->scene.path_y[slot];
    old_path_speed = d->scene.path_speed[slot];
    old_target_id = d->scene.path_target_id[slot];
    old_path_mask = d->scene.path_mask[slot];
    old_mode = d->scene.path_mode[slot];
    d->scene.path_mode[slot] = PATH_NONE;
    d->scene.path_target_id[slot] = 0;
    d->scene.path_speed[slot] = 0.0f;
    d->scene.path_mask[slot] = 0u;
    d->scene.vx[slot] = vx; d->scene.vy[slot] = vy;
    if (!AnimSync(d, (UINT32)slot)) {
        d->scene.vx[slot] = old_vx; d->scene.vy[slot] = old_vy;
        d->scene.path_x[slot] = old_path_x; d->scene.path_y[slot] = old_path_y;
        d->scene.path_speed[slot] = old_path_speed;
        d->scene.path_target_id[slot] = old_target_id;
        d->scene.path_mask[slot] = old_path_mask;
        d->scene.path_mode[slot] = old_mode;
        (void)AnimSync(d, (UINT32)slot);
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&d->lock);

    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        PbeSceneLock(d);
        slot = HashFindSlot(d, id);
        if (slot != EMPTY_SLOT) {
            d->scene.vx[slot] = old_vx; d->scene.vy[slot] = old_vy;
            d->scene.path_x[slot] = old_path_x; d->scene.path_y[slot] = old_path_y;
            d->scene.path_speed[slot] = old_path_speed;
            d->scene.path_target_id[slot] = old_target_id;
            d->scene.path_mask[slot] = old_path_mask;
            d->scene.path_mode[slot] = old_mode;
            (void)AnimSync(d, (UINT32)slot);
        }
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    Notify(d, PBE_NOTIFY_RENDER);
    return PBE_OK;
}

/*
 * Controparte di RectMoving per la dimensione: w e h cambiano di sw / sh
 * unita' al secondo (positivo = ingrandisce, negativo = rimpicciolisce),
 * ogni asse con il proprio valore. Gli assi non selezionati dalla maschera
 * conservano la loro velocita'. L'angolo (x, y) non si muove.
 * Un asse che rimpicciolisce si ferma da solo a 0: la dimensione non
 * diventa mai negativa. Il timer nativo aggiorna con dt reale (QPC).
 */
int RectSizing(int32_t id, UINT32 mask, float sw, float sh)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float old_sw, old_sh, next_sw, next_sh;
    int changed;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H)) ||
        ((mask & SIZE_W) && !(sw <= FLT_MAX && sw >= -FLT_MAX)) ||
        ((mask & SIZE_H) && !(sh <= FLT_MAX && sh >= -FLT_MAX)))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }

    old_sw = d->scene.sw[slot];
    old_sh = d->scene.sh[slot];
    next_sw = (mask & SIZE_W) ? sw : old_sw;
    next_sh = (mask & SIZE_H) ? sh : old_sh;
    changed = next_sw != old_sw || next_sh != old_sh;

    d->scene.sw[slot] = next_sw;
    d->scene.sh[slot] = next_sh;
    if (!AnimSync(d, (UINT32)slot)) {
        d->scene.sw[slot] = old_sw;
        d->scene.sh[slot] = old_sh;
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&d->lock);

    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        PbeSceneLock(d);
        slot = HashFindSlot(d, id);
        if (slot != EMPTY_SLOT) {
            d->scene.sw[slot] = old_sw;
            d->scene.sh[slot] = old_sh;
            (void)AnimSync(d, (UINT32)slot);
        }
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }

    if (changed && (next_sw != 0.0f || next_sh != 0.0f))
        Notify(d, PBE_NOTIFY_RENDER);
    return PBE_OK;
}

/* Ferma soltanto gli assi di dimensione selezionati (SIZE_W / SIZE_H). */
int RectSizingStop(int32_t id, UINT32 mask)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed = 0;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H)))
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (mask & SIZE_W) {
        changed |= d->scene.sw[slot] != 0.0f;
        d->scene.sw[slot] = 0.0f;
    }
    if (mask & SIZE_H) {
        changed |= d->scene.sh[slot] != 0.0f;
        d->scene.sh[slot] = 0.0f;
    }
    (void)AnimSync(d, (UINT32)slot);
    LeaveCriticalSection(&d->lock);

    if (changed)
        (void)Notify(d, PBE_NOTIFY_MOTION);
    return PBE_OK;
}

/*
 * Cambio colore ciclico: "colors" e' un array piatto di count colori RGBA
 * (4 float ciascuno: r, g, b, a) e ogni "interval" secondi il rettangolo
 * passa al colore successivo, tornando al primo dopo l'ultimo.
 * Il primo colore viene applicato subito. L'array viene copiato: il
 * chiamante puo' liberarlo appena la funzione ritorna. Chiamarla di nuovo
 * sostituisce la lista precedente. Con count == 1 il colore e' solo
 * impostato, senza animazione. Il tempo usa lo stesso dt (QPC) del moto.
 */
int RectColoring(int32_t id, float interval, const float *colors, UINT32 count)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float *copy = NULL;
    size_t bytes;
    int moved_ok;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!colors || !count || !(interval > 0.0f && interval <= FLT_MAX) ||
        !CheckedMulSize((size_t)count, 4u * sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    for (size_t i = 0; i < (size_t)count * 4u; ++i)
        if (!isfinite(colors[i])) return PBE_ERR_INVALID_ARG;

    if (count > 1u) {
        copy = (float *)malloc(bytes);
        if (!copy) return PBE_ERR_OUT_OF_MEMORY;
        memcpy(copy, colors, bytes);
    }

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        free(copy);
        return PBE_ERR_NOT_FOUND;
    }

    ColoringClear(d, (UINT32)slot);          /* libera la lista precedente */
    d->scene.r[slot] = colors[0]; d->scene.g[slot] = colors[1];
    d->scene.b[slot] = colors[2]; d->scene.a[slot] = colors[3];
    d->rgba8_valid = 0;
    if (d->scene.order_pos[slot] >= 0) {
        DirtyMark(d, (UINT32)slot);
        d->render_pending = 1;
    } else if (d->scene.order_pos[slot] == HIDDEN_SLOT) {
        ColliderSavedColorLocked(d, slot, colors[0], colors[1],
                                 colors[2], colors[3]);
    }
    if (copy) {
        d->scene.col_data[slot] = copy;
        d->scene.col_count[slot] = count;
        d->scene.col_interval[slot] = interval;
    }
    moved_ok = AnimSync(d, (UINT32)slot);
    if (!moved_ok) ColoringClear(d, (UINT32)slot);
    LeaveCriticalSection(&d->lock);

    if (!moved_ok) return PBE_ERR_OUT_OF_MEMORY;

    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        PbeSceneLock(d);
        slot = HashFindSlot(d, id);
        if (slot != EMPTY_SLOT) {
            ColoringClear(d, (UINT32)slot);
            (void)AnimSync(d, (UINT32)slot);
        }
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Ferma il cambio colore: il rettangolo resta con il colore corrente. */
int RectColoringStop(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int was_active;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    was_active = d->scene.col_data[slot] != NULL;
    ColoringClear(d, (UINT32)slot);
    (void)AnimSync(d, (UINT32)slot);
    LeaveCriticalSection(&d->lock);

    if (was_active)
        (void)Notify(d, PBE_NOTIFY_MOTION);
    return PBE_OK;
}

/*
 * Collega due Rect gia' esistenti. Tutta la geometria resta nella scena nativa:
 * il collider conserva gli slot dei due Rect e non esegue lookup nella hash
 * durante i controlli. Senza debug il secondo Rect viene escluso dal rendering
 * ma resta vivo nella hash e puo' essere spostato/ridimensionato normalmente.
 */
/* Argomenti validi? (nessun lock necessario) */
static int RectColliderArgsValid(int32_t rect_id, int32_t collider_id,
                                 UINT32 debug, float r, float g, float b, float a,
                                 const void *callback)
{
    if (!callback || rect_id == collider_id || debug > 1u ||
        (debug && (!(r <= FLT_MAX && r >= -FLT_MAX) ||
                   !(g <= FLT_MAX && g >= -FLT_MAX) ||
                   !(b <= FLT_MAX && b >= -FLT_MAX) ||
                   !(a <= FLT_MAX && a >= -FLT_MAX))))
        return 0;
    return 1;
}

/* Registra la coppia con callback_lock e scene->lock acquisiti. Non notifica
   e non controlla le collisioni: lo fa il chiamante (una volta sola nei batch).
   *visual_changed viene messo a 1 se serve una notifica WAKE. */
static int RectColliderRegisterLocked(int32_t rect_id, int32_t collider_id,
                                      UINT32 debug, float r, float g, float b, float a,
                                      PbeColliderFn callback, uint8_t static_target,
                                      int *visual_out)
{
    PbeScene *d = &g_scene;
    int32_t rect_slot, collider_slot;
    int index;
    int new_binding = 0;
    int visual_changed = 0;
    PbeCollider *c;

    rect_slot = HashFindSlot(d, rect_id);
    collider_slot = HashFindSlot(d, collider_id);
    if (rect_slot == EMPTY_SLOT || collider_slot == EMPTY_SLOT)
        return PBE_ERR_NOT_FOUND;

    index = ColliderFindPairIndex(d, rect_id, collider_id, 0u);
    if (index < 0 || new_binding) {
        ColSaved original;
        const ColTgtEnt *shared = ColTgtFind(collider_id);
        if (shared) {
            original = shared->saved;
        } else {
            original.r = d->scene.r[collider_slot];
            original.g = d->scene.g[collider_slot];
            original.b = d->scene.b[collider_slot];
            original.a = d->scene.a[collider_slot];
            original.visible = (uint8_t)(d->scene.order_pos[collider_slot] >= 0);
        }
        if (index < 0) {
            if (!ColliderEnsureCapacity(d, d->collider_count + 1u) ||
                !ColPairIndexSet(rect_id, collider_id, 0u, d->collider_count))
                return PBE_ERR_OUT_OF_MEMORY;
            index = (int)d->collider_count++;
            memset(&d->colliders[index], 0, sizeof(PbeCollider));
            new_binding = 1;
        }
        if (!ColTgtRef(collider_id, &original)) {
            ColPairIndexDel(rect_id, collider_id, 0u);
            --d->collider_count;
            if (index != (int)d->collider_count) {
                d->colliders[index] = d->colliders[d->collider_count];
                (void)ColPairIndexSet(d->colliders[index].rect_id, d->colliders[index].collider_id,
                                      d->colliders[index].window_target, (UINT32)index);
            }
            if (!d->collider_count) InterlockedExchange(&d->collider_active, 0);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        c = &d->colliders[index];
        c->rect_id = rect_id;
        c->collider_id = collider_id;
        c->rect_slot = rect_slot;
        c->collider_slot = collider_slot;
    } else {
        c = &d->colliders[index];
        c->rect_slot = rect_slot;
        c->collider_slot = collider_slot;
    }

    c->callback = callback;
    c->window_callback = NULL;
    c->window = NULL;
    c->overlapping = 0u;
    c->static_target = static_target;
    c->window_target = 0u;

    if (debug) {
        d->scene.r[collider_slot] = r;
        d->scene.g[collider_slot] = g;
        d->scene.b[collider_slot] = b;
        d->scene.a[collider_slot] = a;
        d->rgba8_valid = 0;
        if (d->scene.order_pos[collider_slot] == HIDDEN_SLOT)
            visual_changed |= RenderShowRectLocked(d, (UINT32)collider_slot);
        else if (d->scene.order_pos[collider_slot] >= 0) {
            DirtyMark(d, (UINT32)collider_slot);
            d->render_pending = 1;
            visual_changed = 1;
        }
    } else {
        /* L'eventuale colore debug precedente non deve restare applicato. */
        const ColTgtEnt *orig = ColTgtFind(collider_id);
        d->scene.r[collider_slot] = orig->saved.r;
        d->scene.g[collider_slot] = orig->saved.g;
        d->scene.b[collider_slot] = orig->saved.b;
        d->scene.a[collider_slot] = orig->saved.a;
        d->rgba8_valid = 0;
        visual_changed |= RenderHideRectLocked(d, (UINT32)collider_slot);
    }

    ColliderSnapshot(c, d);
    InterlockedExchange(&d->collider_active, 1);
    if (visual_changed) *visual_out = 1;
    return PBE_OK;
}

static int RectColliderRegister(int32_t rect_id, int32_t collider_id,
                                UINT32 debug, float r, float g, float b, float a,
                                PbeColliderFn callback, uint8_t static_target)
{
    PbeScene *d = &g_scene;
    int visual_changed = 0, rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!RectColliderArgsValid(rect_id, collider_id, debug, r, g, b, a,
                               (const void *)callback))
        return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    rc = RectColliderRegisterLocked(rect_id, collider_id, debug, r, g, b, a,
                                    callback, static_target, &visual_changed);
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (rc != PBE_OK) return rc;

    if (visual_changed) Notify(d, PBE_NOTIFY_WAKE);
    CollidersCheck(d, 1); /* controllo immediato, anche con scena ferma */
    return PBE_OK;
}

/* Compatibilita': RectCollider esistente resta la variante dinamica. */
int RectCollider(int32_t rect_id, int32_t collider_id,
                 UINT32 debug, float r, float g, float b, float a,
                 PbeColliderFn callback)
{
    return RectColliderRegister(rect_id, collider_id, debug, r, g, b, a,
                                callback, 0u);
}

/* Variante ottimizzata: il secondo Rect e' immobile per il calcolo TOI. */
int RectColliderStatic(int32_t rect_id, int32_t collider_id,
                       UINT32 debug, float r, float g, float b, float a,
                       PbeColliderFn callback)
{
    return RectColliderRegister(rect_id, collider_id, debug, r, g, b, a,
                                callback, 1u);
}

/* Registra il collider di finestra con callback_lock e scene->lock acquisiti.
   client = rettangolo client gia' letto dal chiamante. Non notifica. */
static int RectWindowColliderLocked(int32_t rect_id, HWND window,
                                    const RECT *client,
                                    PbeRectWindowColliderFn callback,
                                    int *visual_out)
{
    PbeScene *d = &g_scene;
    int32_t rect_slot;
    int index;
    int visual_changed = 0;
    PbeCollider *c;

    rect_slot = HashFindSlot(d, rect_id);
    if (rect_slot == EMPTY_SLOT) return PBE_ERR_NOT_FOUND;

    index = ColliderFindPairIndex(d, rect_id, 0, 1u);
    if (index < 0 && (!ColliderEnsureCapacity(d, d->collider_count + 1u) ||
                      !ColPairIndexSet(rect_id, 0, 1u, d->collider_count)))
        return PBE_ERR_OUT_OF_MEMORY;
    if (index < 0) {
        index = (int)d->collider_count++;
        memset(&d->colliders[index], 0, sizeof(PbeCollider));
    }

    c = &d->colliders[index];
    c->rect_id = rect_id;
    c->collider_id = 0;
    c->rect_slot = rect_slot;
    c->collider_slot = EMPTY_SLOT;
    c->callback = NULL;
    c->window_callback = callback;
    c->window = window;
    c->window_client = *client;
    c->window_bounds_valid = 1u;
    c->overlapping = 0u;
    c->static_target = 1u;
    c->window_target = 1u;
    ColliderSnapshot(c, d);
    InterlockedExchange(&d->collider_active, 1);
    if (visual_changed) *visual_out = 1;
    return PBE_OK;
}

int RectWindowCollider(int32_t rect_id, HWND window,
                       PbeRectWindowColliderFn callback)
{
    PbeScene *d = &g_scene;
    RECT client;
    int visual_changed = 0, rc;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!callback || !window || !IsWindow(window) ||
        !GetClientRect(window, &client))
        return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    rc = RectWindowColliderLocked(rect_id, window, &client, callback,
                                  &visual_changed);
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (rc != PBE_OK) return rc;

    if (visual_changed) Notify(d, PBE_NOTIFY_WAKE);
    CollidersCheck(d, 1);
    return PBE_OK;
}

/* Arresta esclusivamente la coppia richiesta e ripristina il secondo Rect
   com'era prima della registrazione (visibilita' e colore compresi). */
int RectColliderStop(int32_t rect_id, int32_t collider_id)
{
    PbeScene *d = &g_scene;
    int index;
    int visual_changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;

    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    index = ColliderFindPairIndex(d, rect_id, collider_id, 0u);
    if (index < 0) {
        LeaveCriticalSection(&d->lock);
        LeaveCriticalSection(&d->callback_lock);
        return PBE_ERR_NOT_FOUND;
    }
    visual_changed = ColliderRemoveAtLocked(d, (UINT32)index, 1);
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);

    if (visual_changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectWindowColliderStop(int32_t rect_id)
{
    PbeScene *d = &g_scene;
    int index;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;

    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    index = ColliderFindPairIndex(d, rect_id, 0, 1u);
    if (index < 0) {
        LeaveCriticalSection(&d->lock);
        LeaveCriticalSection(&d->callback_lock);
        return PBE_ERR_NOT_FOUND;
    }
    (void)ColliderRemoveAtLocked(d, (UINT32)index, 0);
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    return PBE_OK;
}

/* Rimuove un Rect con callback_lock e scene->lock acquisiti. Non notifica. */
static int RectRemoveLocked(PbeScene *d, int32_t id)
{
    int32_t slot;
    int32_t pos;
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) return PBE_ERR_NOT_FOUND;
    /* Rimuovi ogni coppia che usa questo ID. Come sorgente: ripristina la
       hitbox (ricerca O(1)). Come hitbox: la scansione completa serve solo se
       l'ID e' davvero usato da qualche coppia (tabella riferimenti). */
    for (UINT32 i = 0; i < d->collider_count; ) {
        const PbeCollider *c = &d->colliders[i];
        if (c->rect_id == id)
            (void)ColliderRemoveAtLocked(d, i, !c->window_target);
        else if (!c->window_target && c->collider_id == id)
            (void)ColliderRemoveAtLocked(d, i, 0);
        else
            ++i;
    }
    ColMaskDel(id);
    pos = d->scene.order_pos[slot];
    if (d->scene.z_index[slot] && d->z_nonzero_count) --d->z_nonzero_count;
    d->scene.z_index[slot] = 0;
    MotionRemoveSlot(d, (UINT32)slot);
    d->scene.vx[slot] = 0.0f;
    d->scene.vy[slot] = 0.0f;
    SizingClear(d, (UINT32)slot);
    ColoringClear(d, (UINT32)slot);
    d->scene.alpha_speed[slot] = 0.0f;
    d->scene.path_mode[slot] = PATH_NONE;
    d->scene.path_speed[slot] = 0.0f;
    d->scene.path_target_id[slot] = 0;
    d->scene.path_mask[slot] = 0u;
    d->scene.anim[slot] = 0u;
    d->scene.internal[slot] = 0u;
    if (pos >= 0 && (UINT32)pos < d->render_used)
        d->render_order[pos] = INVALID_SLOT;
    d->scene.order_pos[slot] = EMPTY_SLOT;
    if (d->scene.corner_radius[slot] > 0.0f) --d->rounded_count;
    d->scene.corner_radius[slot] = 0.0f;
    d->scene.material[slot] = PBE_MATERIAL_LIT;
    if (d->scene.border_style[slot].flags & PBE_RECT_BORDER_ENABLED) {
        --d->border_count;
        d->border_style_dirty = 1;
    }
    if (((d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >>
         PBE_RECT_ROTATION_SHIFT) != 0u && d->rotation_count)
        --d->rotation_count;
    memset(&d->scene.border_style[slot], 0, sizeof(d->scene.border_style[slot]));
    if (d->extrude && (UINT32)slot < d->extrude_capacity) {
        if (d->extrude[slot].height > 0.0f && d->extrude_count)
            --d->extrude_count;
        memset(&d->extrude[slot], 0, sizeof(d->extrude[slot]));
        d->extrude_dirty = 1;
    }
    if (d->blend_mode && (UINT32)slot < d->blend_capacity && d->blend_mode[slot]) {
        if (d->blend_nonzero_count) --d->blend_nonzero_count;
        d->blend_mode[slot] = 0u;
    }
    if (d->clip_id && (UINT32)slot < d->clip_capacity && d->clip_id[slot]) {
        if (d->clip_nonzero_count) --d->clip_nonzero_count;
        d->clip_id[slot] = 0u;
    }
    if (g_rect_tags && (UINT32)slot < g_rect_tags_cap)
        g_rect_tags[slot] = 0u;
    DirtyClear(d, (UINT32)slot);
    HashRemove(d, id);
    d->scene.free_next[slot] = d->free_top;
    d->free_top = slot;
    ++d->free_count;
    --d->count;
    if (pos >= 0) --d->render_count;
    d->order_full_dirty = 1;
    d->render_order_identity = 0;
    if (d->count == 0u) {
        d->blend_nonzero_count = 0u;
        if (d->blend_mode && d->blend_capacity) memset(d->blend_mode, 0, (size_t)d->blend_capacity);
        d->clip_nonzero_count = 0u;
        if (d->clip_id && d->clip_capacity) memset(d->clip_id, 0, (size_t)d->clip_capacity * sizeof(uint16_t));
        if (g_rect_tags && g_rect_tags_cap) memset(g_rect_tags, 0, (size_t)g_rect_tags_cap * sizeof(uint16_t));
        d->used = 0u;
        d->free_top = EMPTY_SLOT;
        d->free_count = 0u;
        d->hash_count = 0u;
        d->render_used = 0u;
        d->render_count = 0u;
        d->direct_id_map = 1;
        d->direct_id_base = 0;
        d->render_order_identity = 1;
        d->z_nonzero_count = 0u;
        d->extrude_count = 0u;
        if (d->extrude && d->extrude_capacity) {
            memset(d->extrude, 0, (size_t)d->extrude_capacity * sizeof(*d->extrude));
            d->extrude_dirty = 1;
        }
        g_z_order_dirty = 0;
        d->instance_full_dirty = 1;
        if (d->hash_slots && d->hash_capacity) {
            for (UINT32 hi = 0; hi < d->hash_capacity; ++hi)
                d->hash_slots[hi] = EMPTY_SLOT;
        }
    }
    d->render_pending = 1;
    return PBE_OK;
}

int RectRemove(int32_t id)
{
    PbeScene *d = &g_scene;
    int rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    rc = RectRemoveLocked(d, id);
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (rc != PBE_OK) return rc;
    ResetRectWindowBoundaryState(id);
    (void)Notify(d, PBE_NOTIFY_MOTION);
    Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}


// Build completo: vedi Cfiles/build_all.sh.

/* Finestra proprietaria della scena DX12: usata dal dispatcher input per i Rect target. */
void PbeRectSetWindow(HWND window)
{
    InterlockedExchangePointer((PVOID volatile *)&g_scene_window, window);
}

HWND PbeRectGetWindow(void)
{
    return (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_scene_window, NULL, NULL);
}

void PbeRectSetWindowEventHook(PbeRectWindowEventHook hook)
{
    InterlockedExchangePointer(
        &g_rect_window_event_hook, (PVOID)hook);
}

int PbeRectWindowEventState(int32_t id, uint32_t *contact_mask,
                         uint32_t *outside_mask)
{
    PbeScene *d = &g_scene;
    HWND window;
    RECT client;
    int32_t slot;
    float x, y, w, h;
    if (!contact_mask || !outside_mask) return PBE_ERR_INVALID_ARG;
    *contact_mask = 0u;
    *outside_mask = 0u;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    window = PbeRectGetWindow();
    if (!window || !GetClientRect(window, &client))
        return PBE_ERR_NOT_INITIALIZED;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    x = d->scene.x[slot];
    y = d->scene.y[slot];
    w = d->scene.w[slot];
    h = d->scene.h[slot];
    LeaveCriticalSection(&d->lock);

    *contact_mask = RectWindowTouchMask(&client, x, y, w, h);
    *outside_mask = RectWindowOutsideMask(&client, x, y, w, h);
    return PBE_OK;
}

static void NotifyRectWindowBoundsChange(int32_t id,
                                         float old_x, float old_y,
                                         float old_w, float old_h,
                                         int force)
{
    PbeScene *d = &g_scene;
    PbeRectWindowEventHook hook = GetRectWindowEventHook();
    HWND window;
    RECT client;
    int32_t slot;
    float x, y, w, h;
    if (!hook) return;
    window = PbeRectGetWindow();
    if (!window || !GetClientRect(window, &client)) return;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return;
    }
    x = d->scene.x[slot];
    y = d->scene.y[slot];
    w = d->scene.w[slot];
    h = d->scene.h[slot];
    LeaveCriticalSection(&d->lock);

    if (!force && x == old_x && y == old_y && w == old_w && h == old_h)
        return;
    hook(window, id,
         RectWindowTouchMask(&client, x, y, w, h),
         RectWindowSweptTouchMask(&client, old_x, old_y, old_w, old_h,
                                  x, y, w, h),
         RectWindowOutsideMask(&client, x, y, w, h));
}

static void ResetRectWindowBoundaryState(int32_t id)
{
    PbeRectWindowEventHook hook = GetRectWindowEventHook();
    HWND window;
    if (!hook) return;
    window = PbeRectGetWindow();
    if (window) hook(window, id, 0u, 0u, 0u);
}

int RectExists(int32_t id)
{
    PbeScene *d = &g_scene;
    int found;
    if (!IsAttached(d)) return 0;
    PbeSceneLock(d);
    found = HashFindSlot(d, id) != EMPTY_SLOT;
    LeaveCriticalSection(&d->lock);
    return found;
}

static int RectHitTestSlotLocked(const PbeScene *d, UINT32 slot, int x, int y)
{
    float x0 = d->scene.x[slot];
    float y0 = d->scene.y[slot];
    float x1 = x0 + d->scene.w[slot];
    float y1 = y0 + d->scene.h[slot];
    float px = (float)x;
    float py = (float)y;
    UINT32 code;
    int hit;
    float radius;
    if (x1 < x0) { float t = x0; x0 = x1; x1 = t; }
    if (y1 < y0) { float t = y0; y0 = y1; y1 = t; }
    code = (d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >>
           PBE_RECT_ROTATION_SHIFT;
    if (code != 0u) {
        const float k_rad = 6.28318530717958647692f / 4096.0f;
        float angle = (float)code * k_rad;
        float cs = cosf(angle);
        float sn = sinf(angle);
        float mx = (x0 + x1) * 0.5f;
        float my = (y0 + y1) * 0.5f;
        float dx = px - mx;
        float dy = py - my;
        px = mx + dx * cs + dy * sn;
        py = my - dx * sn + dy * cs;
    }
    hit = px >= x0 && px < x1 && py >= y0 && py < y1;
    radius = d->scene.corner_radius[slot];
    if (hit && radius > 0.0f) {
        float max_radius = fminf(x1 - x0, y1 - y0) * 0.5f;
        if (radius > max_radius) radius = max_radius;
        float cx = px < x0 + radius ? x0 + radius :
                   (px > x1 - radius ? x1 - radius : px);
        float cy = py < y0 + radius ? y0 + radius :
                   (py > y1 - radius ? y1 - radius : py);
        float rdx = px - cx;
        float rdy = py - cy;
        hit = rdx * rdx + rdy * rdy <= radius * radius;
    }
    return hit;
}

/* Coordinate client della finestra DX12; i Rect nascosti non ricevono input. */
int RectHitTest(int32_t id, int x, int y)
{
    PbeScene *d = &g_scene;
    int hit = 0;
    int32_t slot;
    if (!IsAttached(d)) return 0;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot != EMPTY_SLOT && d->scene.order_pos[slot] >= 0)
        hit = RectHitTestSlotLocked(d, (UINT32)slot, x, y);
    LeaveCriticalSection(&d->lock);
    return hit;
}

int RectBounds(int32_t id, float *x, float *y, float *w, float *h)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    float rx, ry, rw, rh;
    UINT32 code;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!x || !y || !w || !h) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }
    rx = d->scene.x[slot];
    ry = d->scene.y[slot];
    rw = d->scene.w[slot];
    rh = d->scene.h[slot];
    code = (d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >>
           PBE_RECT_ROTATION_SHIFT;
    LeaveCriticalSection(&d->lock);
    if (code == 0u) {
        *x = rx;
        *y = ry;
        *w = rw;
        *h = rh;
    } else {
        const float k_rad = 6.28318530717958647692f / 4096.0f;
        const float angle = (float)code * k_rad;
        const float cs = fabsf(cosf(angle));
        const float sn = fabsf(sinf(angle));
        const float bw = rw * cs + rh * sn;
        const float bh = rw * sn + rh * cs;
        *x = (rx + 0.5f * rw) - 0.5f * bw;
        *y = (ry + 0.5f * rh) - 0.5f * bh;
        *w = bw;
        *h = bh;
    }
    return PBE_OK;
}

static int RectWindowBoundsMask(int32_t id, int outside)
{
    PbeScene *d = &g_scene;
    HWND window;
    RECT client;
    int32_t slot;
    float left, right, top, bottom;
    float window_left, window_right, window_top, window_bottom;
    unsigned mask = 0u;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    window = PbeRectGetWindow();
    if (!window || !GetClientRect(window, &client))
        return PBE_ERR_NOT_INITIALIZED;

    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_FOUND;
    }

    left = d->scene.x[slot];
    right = left + d->scene.w[slot];
    top = d->scene.y[slot];
    bottom = top + d->scene.h[slot];
    if (right < left) { float value = left; left = right; right = value; }
    if (bottom < top) { float value = top; top = bottom; bottom = value; }

    window_left = (float)client.left;
    window_right = (float)client.right;
    window_top = (float)client.top;
    window_bottom = (float)client.bottom;
    if (outside) {
        if (left < window_left) mask |= RECT_EDGE_LEFT;
        if (right > window_right) mask |= RECT_EDGE_RIGHT;
        if (top < window_top) mask |= RECT_EDGE_TOP;
        if (bottom > window_bottom) mask |= RECT_EDGE_BOTTOM;
    } else {
        if (left == window_left || right == window_left) mask |= RECT_EDGE_LEFT;
        if (left == window_right || right == window_right) mask |= RECT_EDGE_RIGHT;
        if (top == window_top || bottom == window_top) mask |= RECT_EDGE_TOP;
        if (top == window_bottom || bottom == window_bottom) mask |= RECT_EDGE_BOTTOM;
    }
    LeaveCriticalSection(&d->lock);
    return (int)mask;
}

int RectWindowEdgeContact(int32_t id)
{
    return RectWindowBoundsMask(id, 0);
}

int RectWindowOutOfBounds(int32_t id)
{
    return RectWindowBoundsMask(id, 1);
}


/* Versioni batch di tutte le funzioni Rect (stessa unita' di compilazione). */
#include "pbe_rect_batch.inc"

int PbeRectSnapshotBatch(const int32_t *ids, UINT32 count,
                         float *xywh, uint8_t *state)
{
    PbeScene *d = &g_scene;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !xywh || !state)) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i) {
        const int32_t slot = HashFindSlot(d, ids[i]);
        float x = 0.0f, y = 0.0f, w = 0.0f, h = 0.0f;
        state[i] = 0u;
        if (slot != EMPTY_SLOT) {
            x = d->scene.x[slot];
            y = d->scene.y[slot];
            w = d->scene.w[slot];
            h = d->scene.h[slot];
            if (w < 0.0f) { x += w; w = -w; }
            if (h < 0.0f) { y += h; h = -h; }
            state[i] = (uint8_t)(1u | (d->scene.order_pos[slot] >= 0 ? 2u : 0u));
        }
        xywh[i * 4u] = x;
        xywh[i * 4u + 1u] = y;
        xywh[i * 4u + 2u] = w;
        xywh[i * 4u + 3u] = h;
    }
    LeaveCriticalSection(&d->lock);
    return (int)count;
}

int PbeRectSnapshotRotationBatch(const int32_t *ids, UINT32 count, float *rotation)
{
    PbeScene *d = &g_scene;
    const float k_rad = 6.28318530717958647692f / 4096.0f;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !rotation)) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (UINT32 i = 0u; i < count; ++i) {
        const int32_t slot = HashFindSlot(d, ids[i]);
        if (slot == EMPTY_SLOT) {
            rotation[i] = 0.0f;
        } else {
            const UINT32 code = (d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >>
                                PBE_RECT_ROTATION_SHIFT;
            rotation[i] = (float)code * k_rad;
        }
    }
    LeaveCriticalSection(&d->lock);
    return (int)count;
}

int PbeRectSnapshotShape(int32_t id, PbeRectShape *out)
{
    PbeScene *d = &g_scene;
    const float k_rad = 6.28318530717958647692f / 4096.0f;
    int32_t slot;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!out) return PBE_ERR_INVALID_ARG;
    memset(out, 0, sizeof(*out));
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot != EMPTY_SLOT) {
        float x = d->scene.x[slot], y = d->scene.y[slot];
        float w = d->scene.w[slot], h = d->scene.h[slot];
        const PbeRectBorderStyle *bs = &d->scene.border_style[slot];
        const UINT32 code = (bs->flags & PBE_RECT_ROTATION_MASK) >> PBE_RECT_ROTATION_SHIFT;
        if (w < 0.0f) { x += w; w = -w; }
        if (h < 0.0f) { y += h; h = -h; }
        out->x = x;
        out->y = y;
        out->w = w;
        out->h = h;
        out->rotation = (float)code * k_rad;
        out->corner_radius = d->scene.corner_radius[slot];
        out->border_width = bs->width;
        out->alpha = d->scene.a[slot];
        out->border_alpha = bs->a;
        out->border_flags = bs->flags;
        out->state = (uint8_t)(1u | (d->scene.order_pos[slot] >= 0 ? 2u : 0u));
    }
    LeaveCriticalSection(&d->lock);
    return PBE_OK;
}

/* ------------------------------------------------------------------------- */
/* Hide / Show (come SpriteHide / SpriteShow): l'oggetto resta vivo, con le   */
/* sue animazioni e collisioni, ma esce dal rendering.                        */
/* ------------------------------------------------------------------------- */
int RectHide(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    changed = RenderHideRectLocked(d, (UINT32)slot);
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectShow(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    if (d->scene.order_pos[slot] != HIDDEN_SLOT) { LeaveCriticalSection(&d->lock); return PBE_OK; }
    changed = RenderShowRectLocked(d, (UINT32)slot);
    LeaveCriticalSection(&d->lock);
    if (!changed) return PBE_ERR_OUT_OF_MEMORY;
    Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

static int EnsureExtrudeCapacityLocked(PbeScene *d, UINT32 required)
{
    UINT32 cap;
    PbeRectExtrude *next;
    if (required <= d->extrude_capacity) return 1;
    cap = d->extrude_capacity ? d->extrude_capacity : d->scene_capacity;
    if (cap < required) cap = required;
    if (cap > UINT32_MAX / (UINT32)sizeof(*next)) return 0;
    next = (PbeRectExtrude *)realloc(d->extrude, (size_t)cap * sizeof(*next));
    if (!next) return 0;
    memset(next + d->extrude_capacity, 0,
           (size_t)(cap - d->extrude_capacity) * sizeof(*next));
    d->extrude = next;
    d->extrude_capacity = cap;
    return 1;
}

static int RectExtrudeValid(float height, float lean_x, float shade_front,
                            float shade_side, float bevel)
{
    return isfinite(height) && height >= 0.0f &&
           isfinite(lean_x) &&
           isfinite(shade_front) && shade_front >= 0.0f && shade_front <= 2.0f &&
           isfinite(shade_side) && shade_side >= 0.0f && shade_side <= 2.0f &&
           isfinite(bevel) && bevel >= 0.0f && bevel <= 1.0f;
}

static int RectExtrudeSetLocked(PbeScene *d, int32_t id,
                                float height, float lean_x, float shade_front,
                                float shade_side, float bevel, int *changed)
{
    int32_t slot = HashFindSlot(d, id);
    PbeRectExtrude *ex;
    int had, has;
    if (slot == EMPTY_SLOT) return 0;
    if ((UINT32)slot >= d->extrude_capacity && !EnsureExtrudeCapacityLocked(d, d->scene_capacity))
        return -1;
    ex = &d->extrude[slot];
    had = ex->height > 0.0f;
    has = height > 0.0f;
    if (ex->height != height || ex->lean_x != lean_x ||
        ex->shade_front != shade_front || ex->shade_side != shade_side ||
        ex->bevel != bevel) {
        if (!had && has) ++d->extrude_count;
        else if (had && !has && d->extrude_count) --d->extrude_count;
        ex->height = height;
        ex->lean_x = has ? lean_x : 0.0f;
        ex->shade_front = shade_front;
        ex->shade_side = shade_side;
        ex->bevel = bevel;
        ex->pad = 0.0f;
        d->extrude_dirty = 1;
        d->render_pending = 1;
        *changed = 1;
    }
    return 1;
}

int RectExtrude(int32_t id, float height, float lean_x,
                float shade_front, float shade_side, float bevel)
{
    PbeScene *d = &g_scene;
    int changed = 0, rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!RectExtrudeValid(height, lean_x, shade_front, shade_side, bevel))
        return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    if (height > 0.0f && !EnsureExtrudeCapacityLocked(d, d->scene_capacity)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    rc = RectExtrudeSetLocked(d, id, height, lean_x, shade_front, shade_side, bevel, &changed);
    LeaveCriticalSection(&d->lock);
    if (rc < 0) return PBE_ERR_OUT_OF_MEMORY;
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return rc ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int RectExtrudeMany(const int32_t *ids, int32_t first_id, uint32_t count,
                           const float *params, uint32_t nparams, int range)
{
    PbeScene *d = &g_scene;
    int changed = 0, applied = 0, need_alloc = 0;
    uint32_t k = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !params || !nparams || (!range && !ids) ||
        (range && (int64_t)first_id + (int64_t)count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nparams; ++i) {
        const float *p = params + (size_t)i * 5u;
        if (!RectExtrudeValid(p[0], p[1], p[2], p[3], p[4]))
            return PBE_ERR_INVALID_ARG;
        if (p[0] > 0.0f) need_alloc = 1;
    }
    PbeSceneLock(d);
    if (need_alloc && !EnsureExtrudeCapacityLocked(d, d->scene_capacity)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + (int64_t)i) : ids[i];
        const float *p = params + (size_t)k * 5u;
        int rc = RectExtrudeSetLocked(d, id, p[0], p[1], p[2], p[3], p[4], &changed);
        if (rc < 0) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        applied += rc;
        if (++k == nparams) k = 0;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int RectExtrudeBatch(const int32_t *ids, uint32_t count,
                     const float *params, uint32_t nparams)
{ return RectExtrudeMany(ids, 0, count, params, nparams, 0); }

int RectExtrudeRange(int32_t first_id, uint32_t count,
                     const float *params, uint32_t nparams)
{ return RectExtrudeMany(NULL, first_id, count, params, nparams, 1); }

/* Runtime limits & hardware-direct pre-allocation (before Material anchor). */
int RectSetLimit(uint32_t kind, uint64_t value)
{
    if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_RECT_LIMIT_SLOTS:
        g_limit_slots = (uint32_t)value;
        return PBE_OK;
    case PBE_RECT_LIMIT_COLLIDERS:
        g_limit_colliders = (uint32_t)value;
        return PBE_OK;
    case PBE_RECT_LIMIT_PALETTE:
        g_limit_palette = (uint32_t)value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int RectGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_RECT_LIMIT_SLOTS:
        *out_value = (uint64_t)g_limit_slots;
        return PBE_OK;
    case PBE_RECT_LIMIT_COLLIDERS:
        *out_value = (uint64_t)g_limit_colliders;
        return PBE_OK;
    case PBE_RECT_LIMIT_PALETTE:
        *out_value = (uint64_t)g_limit_palette;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int RectReserve(uint32_t slots, uint32_t colliders, uint32_t palette_colors)
{
    PbeScene *d = &g_scene;
    if (!d->open) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    if (slots) {
        if (!SceneEnsureCapacity(d, slots) || !RenderEnsureCapacity(d, slots)) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (colliders) {
        if (!ColliderEnsureCapacity(d, colliders)) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (palette_colors) {
        if (!SceneEnsurePaletteCapacity(d, palette_colors)) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    LeaveCriticalSection(&d->lock);
    return PBE_OK;
}

int RectMemoryTrim(void)
{
    PbeScene *d = &g_scene;
    if (!d->open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    if (d->count == 0u) {
        d->used = 0u;
        d->hash_count = 0u;
        d->free_top = EMPTY_SLOT;
        d->free_count = 0u;
        d->render_used = 0u;
        d->render_count = 0u;
        d->moving_count = 0u;
        d->z_nonzero_count = 0u;
        g_z_order_dirty = 0;
        d->rounded_count = 0u;
        d->border_count = 0u;
        d->rotation_count = 0u;
        d->extrude_count = 0u;
        d->blend_nonzero_count = 0u;
        d->clip_nonzero_count = 0u;
        d->direct_id_map = 1;
        d->direct_id_base = 0;
        d->render_order_identity = 1;
        d->borrow_active = 0;
        d->palette_active = 0;
        SceneRelease(d);
        free(d->hash_block); d->hash_block = d->hash_ids = d->hash_slots = NULL; d->hash_capacity = 0u;
        free(d->render_order); d->render_order = NULL; d->render_capacity = 0u;
        free(d->moving_slots); d->moving_slots = NULL; d->moving_capacity = 0u;
        free(d->extrude); d->extrude = NULL; d->extrude_capacity = 0u; d->extrude_dirty = 1;
        free(d->blend_mode); d->blend_mode = NULL; d->blend_capacity = 0u;
        free(d->clip_id); d->clip_id = NULL; d->clip_capacity = 0u;
        free(g_rect_tags); g_rect_tags = NULL; g_rect_tags_cap = 0u;
        if (!d->collider_count) {
            free(d->colliders); d->colliders = NULL; d->collider_capacity = 0u;
            ColIndexFree();
            InterlockedExchange(&d->collider_active, 0);
        }
        free(d->palette_rgba); d->palette_rgba = NULL;
        free(d->palette_rgba8); d->palette_rgba8 = NULL;
        d->palette_capacity = d->palette_count = 0u;
        d->instance_full_dirty = 1;
        d->order_full_dirty = 1;
        ++d->generation;
        LeaveCriticalSection(&d->lock);
        LeaveCriticalSection(&d->callback_lock);
        Notify(d, PBE_NOTIFY_WAKE);
        return PBE_OK;
    }
    /* Force full slot compaction even if not sparse */
    if (d->used != d->count) {
        if (d->direct_id_map) {
            uint64_t required64 = (uint64_t)d->hash_count * 2u;
            UINT32 hash_target = NextPowerOfTwo(required64 > UINT32_C(0x40000000) ? UINT32_C(0x40000000) : (UINT32)required64);
            if (hash_target && hash_target < d->hash_capacity) hash_target = d->hash_capacity;
            if (hash_target && HashResize(d, hash_target)) {
                d->direct_id_map = 0;
            }
        }
        UINT32 dst = 0u, old_used = d->used;
        for (UINT32 src = 0u; src < old_used; ++src) {
            int32_t pos = d->scene.order_pos[src];
            if (pos == EMPTY_SLOT) continue;
            if (src != dst) {
                int32_t id = d->scene.ids[src];
                d->scene.ids[dst] = id;
                d->scene.x[dst] = d->scene.x[src]; d->scene.y[dst] = d->scene.y[src];
                d->scene.w[dst] = d->scene.w[src]; d->scene.h[dst] = d->scene.h[src];
                d->scene.corner_radius[dst] = d->scene.corner_radius[src];
                d->scene.z_index[dst] = d->scene.z_index[src];
                d->scene.material[dst] = d->scene.material[src];
                d->scene.border_style[dst] = d->scene.border_style[src];
                if (d->extrude && dst < d->extrude_capacity && src < d->extrude_capacity) {
                    d->extrude[dst] = d->extrude[src];
                    memset(&d->extrude[src], 0, sizeof(d->extrude[src]));
                }
                if (d->blend_mode && dst < d->blend_capacity && src < d->blend_capacity) {
                    d->blend_mode[dst] = d->blend_mode[src]; d->blend_mode[src] = 0u;
                }
                if (d->clip_id && dst < d->clip_capacity && src < d->clip_capacity) {
                    d->clip_id[dst] = d->clip_id[src]; d->clip_id[src] = 0u;
                }
                if (g_rect_tags && dst < g_rect_tags_cap && src < g_rect_tags_cap) {
                    g_rect_tags[dst] = g_rect_tags[src]; g_rect_tags[src] = 0u;
                }
                d->scene.r[dst] = d->scene.r[src]; d->scene.g[dst] = d->scene.g[src];
                d->scene.b[dst] = d->scene.b[src]; d->scene.a[dst] = d->scene.a[src];
                d->scene.rgba8[dst] = d->scene.rgba8[src];
                d->scene.vx[dst] = d->scene.vx[src]; d->scene.vy[dst] = d->scene.vy[src];
                d->scene.sw[dst] = d->scene.sw[src]; d->scene.sh[dst] = d->scene.sh[src];
                d->scene.alpha_target[dst] = d->scene.alpha_target[src];
                d->scene.alpha_speed[dst] = d->scene.alpha_speed[src];
                d->scene.path_x[dst] = d->scene.path_x[src]; d->scene.path_y[dst] = d->scene.path_y[src];
                d->scene.path_speed[dst] = d->scene.path_speed[src];
                d->scene.path_target_id[dst] = d->scene.path_target_id[src];
                d->scene.path_mask[dst] = d->scene.path_mask[src];
                d->scene.path_mode[dst] = d->scene.path_mode[src];
                d->scene.col_data[dst] = d->scene.col_data[src]; d->scene.col_data[src] = NULL;
                d->scene.col_interval[dst] = d->scene.col_interval[src];
                d->scene.col_timer[dst] = d->scene.col_timer[src];
                d->scene.col_count[dst] = d->scene.col_count[src]; d->scene.col_count[src] = 0u;
                d->scene.col_index[dst] = d->scene.col_index[src];
                d->scene.anim[dst] = d->scene.anim[src]; d->scene.anim[src] = 0u;
                d->scene.internal[dst] = d->scene.internal[src]; d->scene.internal[src] = 0u;
                d->scene.moving_pos[dst] = d->scene.moving_pos[src];
                if (d->scene.moving_pos[dst] >= 0)
                    d->moving_slots[(UINT32)d->scene.moving_pos[dst]] = dst;
                d->scene.order_pos[dst] = pos;
                if (pos >= 0) d->render_order[(UINT32)pos] = dst;
                if (!d->scene.internal[dst] && !d->direct_id_map)
                    HashUpdateSlot(d, id, (int32_t)dst);
                d->scene.order_pos[src] = EMPTY_SLOT;
                d->scene.moving_pos[src] = EMPTY_SLOT;
                d->scene.free_next[src] = EMPTY_SLOT;
            }
            ++dst;
        }
        d->used = d->count;
        d->free_top = EMPTY_SLOT;
        d->free_count = 0u;
        d->direct_id_map = 1;
        d->direct_id_base = d->used ? (int64_t)d->scene.ids[0] : 0;
        for (UINT32 i = 0; i < d->used; ++i) {
            if ((int64_t)d->scene.ids[i] != d->direct_id_base + (int64_t)i) {
                d->direct_id_map = 0;
                break;
            }
        }
        if (!d->direct_id_map) {
            UINT32 hcap = NextPowerOfTwo(d->hash_count ? d->hash_count * 2u : MIN_CAPACITY);
            if (hcap) (void)HashResize(d, hcap);
        }
        for (UINT32 i = 0; i < d->collider_count; ++i) {
            d->colliders[i].rect_slot = HashFindSlot(d, d->colliders[i].rect_id);
            d->colliders[i].collider_slot = HashFindSlot(d, d->colliders[i].collider_id);
        }
    }
    RenderCompactOrder(d);
    {
        UINT32 target_cap = NextPowerOfTwo(d->count < MIN_CAPACITY ? MIN_CAPACITY : d->count);
        if (target_cap && target_cap < d->scene_capacity)
            (void)SceneShrinkCapacity(d, target_cap);
        if (d->render_capacity > target_cap) {
            UINT32 rcap = NextPowerOfTwo(d->render_count < MIN_CAPACITY ? MIN_CAPACITY : d->render_count);
            if (rcap && rcap < d->render_capacity) {
                UINT32 *p = (UINT32 *)realloc(d->render_order, (size_t)rcap * sizeof(UINT32));
                if (p) { d->render_order = p; d->render_capacity = rcap; }
            }
        }
        if (d->hash_capacity > MIN_CAPACITY && d->hash_count * 2u < d->hash_capacity) {
            UINT32 hcap = NextPowerOfTwo(d->hash_count ? d->hash_count * 2u : MIN_CAPACITY);
            if (hcap && hcap < d->hash_capacity) (void)HashResize(d, hcap);
        }
        if (d->blend_mode && !d->blend_nonzero_count) {
            free(d->blend_mode); d->blend_mode = NULL; d->blend_capacity = 0u;
        } else if (d->blend_mode && d->blend_capacity > target_cap) {
            uint8_t *p = (uint8_t *)realloc(d->blend_mode, (size_t)target_cap);
            if (p) { d->blend_mode = p; d->blend_capacity = target_cap; }
        }
        if (d->clip_id && !d->clip_nonzero_count) {
            free(d->clip_id); d->clip_id = NULL; d->clip_capacity = 0u;
        } else if (d->clip_id && d->clip_capacity > target_cap) {
            uint16_t *p = (uint16_t *)realloc(d->clip_id, (size_t)target_cap * sizeof(uint16_t));
            if (p) { d->clip_id = p; d->clip_capacity = target_cap; }
        }
        if (g_rect_tags && g_rect_tags_cap > target_cap) {
            uint16_t *p = (uint16_t *)realloc(g_rect_tags, (size_t)target_cap * sizeof(uint16_t));
            if (p) { g_rect_tags = p; g_rect_tags_cap = target_cap; }
        }
        if (!d->extrude_count && d->extrude) {
            free(d->extrude); d->extrude = NULL; d->extrude_capacity = 0u; d->extrude_dirty = 1;
        }
        if (!d->collider_count && d->colliders) {
            free(d->colliders); d->colliders = NULL; d->collider_capacity = 0u;
            ColIndexFree();
            InterlockedExchange(&d->collider_active, 0);
        }
        if (!d->moving_count && d->moving_slots) {
            free(d->moving_slots); d->moving_slots = NULL; d->moving_capacity = 0u;
        }
    }
    d->instance_full_dirty = 1;
    d->order_full_dirty = 1;
    if (d->border_count || d->material_used || d->rotation_count)
        d->border_style_dirty = 1;
    if (d->extrude_count) d->extrude_dirty = 1;
    d->render_pending = 1;
    ++d->generation;
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

uint64_t RectMemoryPeakBytes(void)
{
    PbeScene *d = &g_scene;
    uint64_t peak;
    if (!d->open) return g_rect_peak_bytes;
    PbeSceneLock(d);
    RectNotePeakLocked(d, RectCurrentBytesLocked(d));
    peak = g_rect_peak_bytes;
    LeaveCriticalSection(&d->lock);
    return peak;
}

int RectClearAll(void)
{
    PbeScene *d = &g_scene;
    if (!d->open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    if (d->scene.col_data) {
        for (UINT32 i = 0; i < d->used; ++i) {
            free(d->scene.col_data[i]);
            d->scene.col_data[i] = NULL;
        }
    }
    d->used = 0u;
    d->count = 0u;
    d->hash_count = 0u;
    d->free_top = EMPTY_SLOT;
    d->free_count = 0u;
    d->render_used = 0u;
    d->render_count = 0u;
    d->moving_count = 0u;
    d->collider_count = 0u;
    ColIndexClear();
    InterlockedExchange(&d->collider_active, 0);
    d->dirty_count = 0u;
    d->z_nonzero_count = 0u;
    g_z_order_dirty = 0;
    d->rounded_count = 0u;
    d->border_count = 0u;
    d->rotation_count = 0u;
    d->extrude_count = 0u;
    d->blend_nonzero_count = 0u;
    d->clip_nonzero_count = 0u;
    PbeAnimExtClearLocked(&g_anim_ext);
    d->borrow_active = 0;
    d->palette_active = 0;
    d->direct_id_map = 1;
    d->direct_id_base = 0;
    d->render_order_identity = 1;
    if (d->hash_slots && d->hash_capacity) {
        for (UINT32 i = 0; i < d->hash_capacity; ++i) d->hash_slots[i] = EMPTY_SLOT;
    }
    if (d->scene_capacity) {
        memset(d->scene.free_next, 0xFF, (size_t)d->scene_capacity * sizeof(int32_t));
        memset(d->scene.order_pos, 0xFF, (size_t)d->scene_capacity * sizeof(int32_t));
        memset(d->scene.moving_pos, 0xFF, (size_t)d->scene_capacity * sizeof(int32_t));
        memset(d->scene.internal, 0, (size_t)d->scene_capacity);
        memset(d->scene.anim, 0, (size_t)d->scene_capacity);
        memset(d->scene.material, 0, (size_t)d->scene_capacity);
        memset(d->scene.z_index, 0, (size_t)d->scene_capacity * sizeof(int32_t));
        memset(d->scene.corner_radius, 0, (size_t)d->scene_capacity * sizeof(float));
        memset(d->scene.border_style, 0, (size_t)d->scene_capacity * sizeof(PbeRectBorderStyle));
        if (d->scene.dirty_bits && d->dirty_words)
            memset(d->scene.dirty_bits, 0, (size_t)d->dirty_words * sizeof(uint64_t));
        if (d->scene.dirty_summary && d->dirty_summary_words)
            memset(d->scene.dirty_summary, 0, (size_t)d->dirty_summary_words * sizeof(uint64_t));
    }
    if (d->extrude && d->extrude_capacity) {
        memset(d->extrude, 0, (size_t)d->extrude_capacity * sizeof(*d->extrude));
        d->extrude_dirty = 1;
    }
    if (d->blend_mode && d->blend_capacity) memset(d->blend_mode, 0, (size_t)d->blend_capacity);
    if (d->clip_id && d->clip_capacity) memset(d->clip_id, 0, (size_t)d->clip_capacity * sizeof(uint16_t));
    if (g_rect_tags && g_rect_tags_cap) memset(g_rect_tags, 0, (size_t)g_rect_tags_cap * sizeof(uint16_t));
    d->instance_full_dirty = 1;
    d->order_full_dirty = 1;
    d->border_style_dirty = 1;
    d->render_pending = 1;
    ++d->generation;
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    (void)Notify(d, PBE_NOTIFY_MOTION);
    Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectSetActiveTag(uint16_t tag)
{
    PbeScene *d = &g_scene;
    if (!d->open) { g_rect_active_tag = tag; return PBE_OK; }
    PbeSceneLock(d);
    g_rect_active_tag = tag;
    if (tag && d->scene_capacity && !g_rect_tags)
        (void)RectEnsureTagsLocked(d->scene_capacity);
    LeaveCriticalSection(&d->lock);
    return PBE_OK;
}

uint16_t RectGetActiveTag(void)
{
    return g_rect_active_tag;
}

int RectFreeTagIds(uint16_t tag, int32_t *out_ids, uint32_t cap, uint32_t *out_count)
{
    PbeScene *d = &g_scene;
    uint32_t removed = 0u;
    if (out_count) *out_count = 0u;
    if (!tag || !IsAttached(d)) return 0;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    if (g_rect_tags) {
        UINT32 n = d->used < g_rect_tags_cap ? d->used : g_rect_tags_cap;
        /* Collect IDs first because RectRemoveLocked can compact when count==0 */
        int32_t stack_ids[128];
        int32_t *ids = stack_ids;
        uint32_t id_cap = 128u;
        for (UINT32 i = 0; i < n; ++i) {
            if (d->scene.order_pos[i] != EMPTY_SLOT && !d->scene.internal[i] &&
                g_rect_tags[i] == tag) {
                if (removed == id_cap) {
                    uint32_t nc = id_cap * 2u;
                    int32_t *tmp = (int32_t *)(ids == stack_ids ? malloc((size_t)nc * sizeof(int32_t))
                                                                : realloc(ids, (size_t)nc * sizeof(int32_t)));
                    if (!tmp) break;
                    if (ids == stack_ids) memcpy(tmp, stack_ids, (size_t)removed * sizeof(int32_t));
                    ids = tmp;
                    id_cap = nc;
                }
                ids[removed++] = d->scene.ids[i];
            }
        }
        for (uint32_t i = 0; i < removed; ++i) {
            if (out_ids && i < cap) out_ids[i] = ids[i];
            (void)RectRemoveLocked(d, ids[i]);
        }
        if (ids != stack_ids) free(ids);
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (out_count) *out_count = removed;
    if (removed) {
        (void)Notify(d, PBE_NOTIFY_MOTION);
        Notify(d, PBE_NOTIFY_WAKE);
    }
    return (int)removed;
}

int RectFreeTag(uint16_t tag)
{
    return RectFreeTagIds(tag, NULL, 0u, NULL);
}

int RectGetState(int32_t id, float *out12)
{
    PbeScene *d = &g_scene;
    const float k_deg = 360.0f / 4096.0f;
    int32_t slot;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!out12) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    uint32_t code = (d->scene.border_style[slot].flags & PBE_RECT_ROTATION_MASK) >> PBE_RECT_ROTATION_SHIFT;
    uint32_t blend = (d->blend_mode && (UINT32)slot < d->blend_capacity) ? d->blend_mode[slot] : 0u;
    uint32_t mat = d->scene.material[slot];
    int vis = d->scene.order_pos[slot] >= 0 ? 1 : 0;
    uint32_t flags = (vis ? 1u : 0u) |
                     ((mat & 1u) ? 2u : 0u) |
                     ((mat & 2u) ? 4u : 0u) |
                     ((blend & 3u) << 4) |
                     (mat & PBE_FLAG_HIDDEN);
    out12[0] = d->scene.x[slot];
    out12[1] = d->scene.y[slot];
    out12[2] = d->scene.w[slot];
    out12[3] = d->scene.h[slot];
    out12[4] = (float)code * k_deg;
    out12[5] = (float)d->scene.z_index[slot];
    out12[6] = d->scene.r[slot];
    out12[7] = d->scene.g[slot];
    out12[8] = d->scene.b[slot];
    out12[9] = d->scene.a[slot];
    out12[10] = (float)flags;
    out12[11] = (mat & 2u) ? 1.0f : 0.0f;
    LeaveCriticalSection(&d->lock);
    return PBE_OK;
}

int PbeRectVisible(int32_t id, int visible)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    if (visible) {
        d->scene.material[slot] &= (uint8_t)~PBE_FLAG_HIDDEN;
        changed = RenderShowRectLocked(d, (UINT32)slot);
    } else {
        d->scene.material[slot] |= (uint8_t)PBE_FLAG_HIDDEN;
        changed = RenderHideRectLocked(d, (UINT32)slot);
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectIsVisible(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int vis;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    vis = (d->scene.order_pos[slot] >= 0 && !(d->scene.material[slot] & PBE_FLAG_HIDDEN)) ? 1 : 0;
    LeaveCriticalSection(&d->lock);
    return vis;
}

int RectVisibleBatch(const int32_t *ids, uint32_t count, int visible)
{
    PbeScene *d = &g_scene;
    int changed = 0, applied = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(d, ids[i]);
        if (slot == EMPTY_SLOT) continue;
        if (visible) {
            d->scene.material[slot] &= (uint8_t)~PBE_FLAG_HIDDEN;
            changed |= RenderShowRectLocked(d, (UINT32)slot);
        } else {
            d->scene.material[slot] |= (uint8_t)PBE_FLAG_HIDDEN;
            changed |= RenderHideRectLocked(d, (UINT32)slot);
        }
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int RectBlend(int32_t id, uint32_t blend_mode)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (blend_mode >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    if (blend_mode || d->blend_mode) {
        if (!RectEnsureBlendLocked(d, d->scene_capacity ? d->scene_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&d->lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint8_t old = d->blend_mode[slot];
        if (old != (uint8_t)blend_mode) {
            if (!old && blend_mode) ++d->blend_nonzero_count;
            else if (old && !blend_mode && d->blend_nonzero_count) --d->blend_nonzero_count;
            d->blend_mode[slot] = (uint8_t)blend_mode;
            d->order_full_dirty = 1;
            d->render_order_identity = 0;
            d->render_pending = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectBlendBatch(const int32_t *ids, uint32_t count, const uint32_t *modes, uint32_t nmodes)
{
    PbeScene *d = &g_scene;
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !modes || !nmodes || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nmodes; ++i)
        if (modes[i] >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(d, ids[i]);
        uint32_t m = modes[k];
        if (++k == nmodes) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (m || d->blend_mode) {
            if (!RectEnsureBlendLocked(d, d->scene_capacity ? d->scene_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&d->lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint8_t old = d->blend_mode[slot];
            if (old != (uint8_t)m) {
                if (!old && m) ++d->blend_nonzero_count;
                else if (old && !m && d->blend_nonzero_count) --d->blend_nonzero_count;
                d->blend_mode[slot] = (uint8_t)m;
                d->order_full_dirty = 1;
                d->render_order_identity = 0;
                d->render_pending = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int RectClip(int32_t id, uint32_t clip_id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int changed = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    if (clip_id || d->clip_id) {
        if (!RectEnsureClipLocked(d, d->scene_capacity ? d->scene_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&d->lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint16_t old = d->clip_id[slot];
        if (old != (uint16_t)clip_id) {
            if (!old && clip_id) ++d->clip_nonzero_count;
            else if (old && !clip_id && d->clip_nonzero_count) --d->clip_nonzero_count;
            d->clip_id[slot] = (uint16_t)clip_id;
            d->order_full_dirty = 1;
            d->render_order_identity = 0;
            d->render_pending = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int RectClipBatch(const int32_t *ids, uint32_t count, const uint32_t *clips, uint32_t nclips)
{
    PbeScene *d = &g_scene;
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !clips || !nclips || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nclips; ++i)
        if (clips[i] >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(d, ids[i]);
        uint32_t c = clips[k];
        if (++k == nclips) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (c || d->clip_id) {
            if (!RectEnsureClipLocked(d, d->scene_capacity ? d->scene_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&d->lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint16_t old = d->clip_id[slot];
            if (old != (uint16_t)c) {
                if (!old && c) ++d->clip_nonzero_count;
                else if (old && !c && d->clip_nonzero_count) --d->clip_nonzero_count;
                d->clip_id[slot] = (uint16_t)c;
                d->order_full_dirty = 1;
                d->render_order_identity = 0;
                d->render_pending = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int PbeRectSnapshotAll(int32_t *ids, float *xywh, float *rot,
                       uint8_t *state, UINT32 cap, UINT32 *out_total)
{
    PbeScene *d = &g_scene;
    const float k_rad = 6.28318530717958647692f / 4096.0f;
    UINT32 total = 0u, copied = 0u;
    if (out_total) *out_total = 0u;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    for (UINT32 s = 0; s < d->used; ++s) {
        if (d->scene.order_pos[s] == EMPTY_SLOT || d->scene.internal[s]) continue;
        if (copied < cap) {
            float x = d->scene.x[s], y = d->scene.y[s], w = d->scene.w[s], h = d->scene.h[s];
            if (w < 0.0f) { x += w; w = -w; }
            if (h < 0.0f) { y += h; h = -h; }
            if (ids) ids[copied] = d->scene.ids[s];
            if (xywh) {
                xywh[copied * 4u] = x; xywh[copied * 4u + 1u] = y;
                xywh[copied * 4u + 2u] = w; xywh[copied * 4u + 3u] = h;
            }
            if (rot) {
                UINT32 code = (d->scene.border_style[s].flags & PBE_RECT_ROTATION_MASK) >> PBE_RECT_ROTATION_SHIFT;
                rot[copied] = (float)code * k_rad;
            }
            if (state) {
                state[copied] = (uint8_t)(1u | ((d->scene.order_pos[s] >= 0 && !(d->scene.material[s] & PBE_FLAG_HIDDEN)) ? 2u : 0u));
            }
            ++copied;
        }
        ++total;
    }
    LeaveCriticalSection(&d->lock);
    if (out_total) *out_total = total;
    return (int)copied;
}

int RectCollisionMask(int32_t id, uint32_t layer, uint32_t mask)
{
    PbeScene *d = &g_scene;
    int ok = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    if (HashFindSlot(d, id) != EMPTY_SLOT) ok = ColMaskSet(id, layer, mask) ? 1 : -1;
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    return ok == 1 ? PBE_OK : (ok < 0 ? PBE_ERR_OUT_OF_MEMORY : PBE_ERR_NOT_FOUND);
}

int RectCollisionMaskBatch(const int32_t *ids, uint32_t count,
                           const uint32_t *layers, const uint32_t *masks)
{
    PbeScene *d = &g_scene;
    int applied = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !layers || !masks) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    for (uint32_t i = 0; i < count; ++i) {
        if (HashFindSlot(d, ids[i]) != EMPTY_SLOT && ColMaskSet(ids[i], layers[i], masks[i]))
            ++applied;
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    return applied;
}

int RectGetCollisionMask(int32_t id, uint32_t *out_layer, uint32_t *out_mask)
{
    PbeScene *d = &g_scene;
    int found = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!out_layer || !out_mask) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    if (HashFindSlot(d, id) != EMPTY_SLOT) {
        ColMaskGet(id, out_layer, out_mask);
        found = 1;
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

int RectMemoryStats(uint64_t *out8)
{
    PbeScene *d = &g_scene;
    uint64_t bytes = 0u, vm_bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!d->open) return PBE_OK;
    PbeSceneLock(d);
    bytes = RectCurrentBytesLocked(d);
    if (g_scene_block_vm) {
        vm_bytes = (uint64_t)g_scene_block_bytes;
        flags |= 1u;
    }
    RectNotePeakLocked(d, bytes);
    flags |= 2u;
    out8[0] = bytes;
    out8[1] = vm_bytes;
    out8[2] = (uint64_t)d->scene_capacity;
    out8[3] = (uint64_t)d->count;
    out8[4] = (uint64_t)d->collider_capacity;
    out8[5] = (uint64_t)d->collider_count;
    out8[6] = (uint64_t)g_limit_slots;
    out8[7] = flags;
    LeaveCriticalSection(&d->lock);
    return PBE_OK;
}

int RectSetEase(int32_t id, uint32_t ease_mode)
{
    PbeScene *d = &g_scene;
    int rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    if (HashFindSlot(d, id) == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetEaseLocked(&g_anim_ext, id, ease_mode);
    LeaveCriticalSection(&d->lock);
    return rc;
}

uint32_t RectGetEase(int32_t id)
{
    PbeScene *d = &g_scene;
    uint32_t mode = 0u;
    if (!IsAttached(d)) return 0u;
    PbeSceneLock(d);
    mode = PbeAnimExtGetEaseLocked(&g_anim_ext, id);
    LeaveCriticalSection(&d->lock);
    return mode;
}

int RectSetAnimCallback(int32_t id, PbeAnimDoneFn cb)
{
    PbeScene *d = &g_scene;
    int rc;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    PbeSceneLock(d);
    if (HashFindSlot(d, id) == EMPTY_SLOT) { LeaveCriticalSection(&d->lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetCallbackLocked(&g_anim_ext, id, cb);
    LeaveCriticalSection(&d->lock);
    return rc;
}

/* Material belongs to the instance, including GIF sprites. Missing IDs are
   skipped by batch/range; duplicate IDs are applied in input order. Validate
   the complete cyclic enum buffer before touching any object. */
static int RectMaterialSetLocked(int32_t id, uint32_t material, int *changed)
{
    PbeScene *d = &g_scene;
    int32_t slot = HashFindSlot(d, id);
    if (slot == EMPTY_SLOT) return 0;
    if ((uint32_t)(d->scene.material[slot] & 1u) != material) {
        d->scene.material[slot] = (uint8_t)((d->scene.material[slot] & ~1u) | (material & 1u));
        d->material_used = 1; d->border_style_dirty = 1;
        DirtyMark(d, (UINT32)slot); d->render_pending = 1;
        *changed = 1;
    }
    return 1;
}

int RectMaterial(int32_t id, uint32_t material)
{
    PbeScene *d = &g_scene;
    int changed = 0, found;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (material > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    found = RectMaterialSetLocked(id, material, &changed);
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int RectMaterialMany(const int32_t *ids, int32_t first_id, uint32_t count,
                              const uint32_t *materials, uint32_t nmaterials, int range)
{
    PbeScene *d = &g_scene;
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !materials || !nmaterials || (!range && !ids) ||
        (range && (int64_t)first_id + count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nmaterials; ++i)
        if (materials[i] > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        applied += RectMaterialSetLocked(id, materials[k], &changed);
        if (++k == nmaterials) k = 0;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int RectMaterialBatch(const int32_t *ids, uint32_t count,
                          const uint32_t *materials, uint32_t nmaterials)
{ return RectMaterialMany(ids, 0, count, materials, nmaterials, 0); }
int RectMaterialRange(int32_t first_id, uint32_t count,
                          const uint32_t *materials, uint32_t nmaterials)
{ return RectMaterialMany(NULL, first_id, count, materials, nmaterials, 1); }

static int RectSpaceSetLocked(int32_t id, uint32_t space, int *changed)
{
    PbeScene *d = &g_scene;
    int32_t slot = HashFindSlot(d, id);
    uint8_t bit = space ? 2u : 0u;
    if (slot == EMPTY_SLOT) return 0;
    if ((d->scene.material[slot] & 2u) != bit) {
        d->scene.material[slot] = (uint8_t)((d->scene.material[slot] & ~2u) | bit);
        d->material_used = 1; d->border_style_dirty = 1;
        DirtyMark(d, (UINT32)slot); d->render_pending = 1;
        *changed = 1;
    }
    return 1;
}

int RectSpace(int32_t id, uint32_t space)
{
    PbeScene *d = &g_scene;
    int changed = 0, found;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (space > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    found = RectSpaceSetLocked(id, space, &changed);
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int RectSpaceMany(const int32_t *ids, int32_t first_id, uint32_t count,
                         const uint32_t *spaces, uint32_t nspaces, int range)
{
    PbeScene *d = &g_scene;
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !spaces || !nspaces || (!range && !ids) ||
        (range && (int64_t)first_id + count - 1 > INT32_MAX))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nspaces; ++i)
        if (spaces[i] > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        applied += RectSpaceSetLocked(id, spaces[k], &changed);
        if (++k == nspaces) k = 0;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int RectSpaceBatch(const int32_t *ids, uint32_t count,
                   const uint32_t *spaces, uint32_t nspaces)
{ return RectSpaceMany(ids, 0, count, spaces, nspaces, 0); }
int RectSpaceRange(int32_t first_id, uint32_t count,
                   const uint32_t *spaces, uint32_t nspaces)
{ return RectSpaceMany(NULL, first_id, count, spaces, nspaces, 1); }

int PbeRectGetSpace(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int res = PBE_SPACE_WORLD;
    if (!IsAttached(d)) return PBE_SPACE_WORLD;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot != EMPTY_SLOT && (d->scene.material[slot] & 2u))
        res = (int)PBE_SPACE_HUD;
    LeaveCriticalSection(&d->lock);
    return res;
}

int PbeRectGetZ(int32_t id)
{
    PbeScene *d = &g_scene;
    int32_t slot;
    int z = 0;
    if (!IsAttached(d)) return 0;
    PbeSceneLock(d);
    slot = HashFindSlot(d, id);
    if (slot != EMPTY_SLOT)
        z = (int)d->scene.z_index[slot];
    LeaveCriticalSection(&d->lock);
    return z;
}
