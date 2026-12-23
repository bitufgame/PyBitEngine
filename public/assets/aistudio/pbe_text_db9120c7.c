/*
 * pbe_text.c - scena dei testi: creazione, spostamento, dimensione, colore,
 * trasparenza, movimento, GoTo/Follow, movimento casuale e animazioni.
 *
 * Stessa architettura di pbe_rect.c:
 *  - memoria SoA in un unico blocco, ID -> slot tramite hash a indirizzamento
 *    aperto, lista libera per riusare gli slot degli elementi eliminati,
 *    bitset dei record modificati, lista densa degli slot animati;
 *  - il renderer (pbe_dx12.dll) legge la scena direttamente tramite il
 *    puntatore PbeTextScene ricevuto una sola volta (PbeTextOpen) ed e'
 *    avvisato dei cambiamenti con un solo puntatore a funzione (Notify);
 *  - nessun ciclo e nessun aggiornamento passa da Python: movimenti, fade,
 *    ridimensionamento e cambio colore sono integrati qui, con dt reale (QPC).
 *
 * Rendering del testo (vedi la seconda meta' del file):
 *  - DirectWrite rasterizza ogni carattere UNA volta (a 48 px) e il risultato
 *    viene convertito in un campo di distanza con segno (SDF) 8 bit dentro un
 *    atlas condiviso: lo stesso glifo vale per qualsiasi dimensione, quindi
 *    TextSize/TextSizing non rigenerano mai nulla;
 *  - ogni testo e' un intervallo di istanze-glifo in un pool unico espresso
 *    in unita' em; posizione, dimensione, colore e alpha stanno in un solo
 *    record per testo, letto dalla GPU, quindi animare un testo con 200
 *    caratteri aggiorna 32 byte e non 200 istanze.
 *
 * Non dipende ne' da pbe_rect.dll ne' da pbe_dx12.dll. Build: build_all.sh.
 */
#define PBE_TEXT_BUILD
#define WIN32_LEAN_AND_MEAN
#define COBJMACROS
#define INITGUID            /* definisce gli IID di DirectWrite in questa DLL */
#include <windows.h>
#include <dwrite.h>
#include <dwrite_1.h>
#include <float.h>
#include <math.h>
#include <wchar.h>
#include "pbe_scene.h"
#include "pbe_clip.inc"
#include "pbe_anim_ext.inc"

static PbeAnimExtTable g_anim_ext;

/* Lazy per-ID multiline layout options (zero cost when unused) */
typedef struct TextLayoutOpt {
    int32_t id;
    float max_width_px;
    float line_spacing;
    uint8_t align;
    uint8_t pad[3];
} TextLayoutOpt;

static TextLayoutOpt *g_layout_opts;
static uint32_t g_layout_opts_count;
static uint32_t g_layout_opts_cap;

static TextLayoutOpt *LayoutOptFindLocked(int32_t id)
{
    for (uint32_t i = 0u; i < g_layout_opts_count; ++i)
        if (g_layout_opts[i].id == id) return &g_layout_opts[i];
    return NULL;
}

static TextLayoutOpt *LayoutOptEnsureLocked(int32_t id)
{
    TextLayoutOpt *o = LayoutOptFindLocked(id);
    if (o) return o;
    if (g_layout_opts_count == g_layout_opts_cap) {
        uint32_t nc = g_layout_opts_cap ? g_layout_opts_cap * 2u : 16u;
        TextLayoutOpt *nx = (TextLayoutOpt *)realloc(
            g_layout_opts, (size_t)nc * sizeof(TextLayoutOpt));
        if (!nx) return NULL;
        g_layout_opts = nx;
        g_layout_opts_cap = nc;
    }
    o = &g_layout_opts[g_layout_opts_count++];
    o->id = id;
    o->max_width_px = 0.0f;
    o->line_spacing = 1.0f;
    o->align = 0u;
    o->pad[0] = o->pad[1] = o->pad[2] = 0u;
    return o;
}

/* Collisioni native (pbe_collide.inc, incluso a fine file). */
static void ColOpen(void);
static void ColClose(void);
static void ColCheck(void);
void TextHiddenFreeAll(void);
typedef struct TextHidden { int32_t id; float alpha; } TextHidden;
static TextHidden *g_hidden;            /* testi nascosti: id -> alpha */
static UINT32 g_hidden_count, g_hidden_cap;
/* Indice id -> posizione in g_hidden (indirizzamento aperto): Hide/Show/Remove
   di gruppo non scorrono piu' l'elenco dei nascosti (era O(N^2)). */
typedef struct HidEnt { int32_t key; uint32_t index; uint8_t used; } HidEnt;
static HidEnt *g_hid_idx;
static UINT32 g_hid_cap, g_hid_n;
static int TextHiddenFind(int32_t id);
static void TextHiddenForget(int32_t id);
static float TextHiddenGetAlphaLocked(int32_t id, UINT32 slot);
static int TextSetAlphaLocked(UINT32 slot, float alpha);
static void BatchSlotsFree(void);

/* ------------------------------------------------------------------------- */
/* Parametri                                                                  */
/* ------------------------------------------------------------------------- */
#define TEXT_RASTER_EM    48.0f   /* corpo a cui DirectWrite rasterizza i glifi */
#define TEXT_SDF_BUFFER   6       /* margine SDF in pixel di raster             */
#define TEXT_SDF_RADIUS   6.0f    /* distanza massima codificata (pixel)        */
#define TEXT_SDF_CUTOFF   0.25f   /* bordo del glifo = 1 - cutoff = 0.75        */
#define ATLAS_MIN_SIZE    1024u   /* multiplo di 256: pitch D3D12 senza padding */
#define ATLAS_MAX_SIZE    16384u  /* 16-bit per coordinata nei record glifo     */
#define PBE_TEXT_LIMIT_SLOTS     0u
#define PBE_TEXT_LIMIT_GLYPHS    1u
#define PBE_TEXT_LIMIT_ATLAS_MAX 2u
#define PBE_TEXT_LIMIT_CELL_MAX  3u
static uint32_t g_limit_slots;
static uint32_t g_limit_glyphs;
static uint32_t g_limit_atlas_max = ATLAS_MAX_SIZE;
static uint32_t g_limit_cell_max = 512u;
static uint8_t g_text_block_vm;
static size_t g_text_block_bytes;
static uint8_t g_atlas_vm;
static uint64_t g_text_peak_bytes;
static uint64_t g_atlas_epoch;
static uint16_t g_text_active_tag;
static uint16_t *g_text_tags;
static UINT32 g_text_tags_cap;
#include "pbe_mem.inc"
#define GLYPH_ALIGN       8u      /* margine (in glifi) per TextContent in sede */
#define FONT_NAME_CHARS   64
#define TAB_SPACES        4.0f
#define DEFAULT_FONT      L"Segoe UI"

/* ------------------------------------------------------------------------- */
/* Memoria della scena (SoA, un solo blocco)                                  */
/* ------------------------------------------------------------------------- */
#define TEXT_SOA(X) \
    X(int32_t,   ids) \
    X(float,     x)  X(float, y)  X(float, size) X(float, material) X(float, rotation) \
    X(int32_t,   z_index) \
    X(float,     r)  X(float, g)  X(float, b)  X(float, a) \
    X(float,     vx) X(float, vy) X(float, ssz) \
    X(float,     alpha_target) X(float, alpha_speed) \
    X(float,     path_x) X(float, path_y) X(float, path_speed) \
    X(int32_t,   path_target_id) X(uint32_t, path_mask) X(uint8_t, path_mode) \
    X(float *,   col_data) X(float, col_interval) X(float, col_timer) \
    X(uint32_t,  col_count) X(uint32_t, col_index) \
    X(wchar_t *, counter_format) X(int64_t, counter_value) \
    X(uint8_t,   anim) X(uint8_t, live) X(uint8_t, hidden) \
    X(wchar_t *, str) X(uint32_t, str_len) X(uint32_t, font) \
    X(uint32_t,  glyph_first) X(uint32_t, glyph_count) X(uint32_t, glyph_cap) \
    X(int32_t,   free_next) X(int32_t, moving_pos) X(int32_t, order_pos)

typedef struct TextMem {
    void *block;
#define X(type, name) type *name;
    TEXT_SOA(X)
#undef X
} TextMem;

static PbeTextScene g_t;
static TextMem M;
static UINT32 g_capacity;              /* capacita' degli array SoA            */
static int32_t g_free_top = EMPTY_SLOT;
static UINT32 g_free_count;

static int32_t *g_hash_block, *g_hash_ids, *g_hash_slots;
static UINT32 g_hash_capacity, g_hash_count;

/* Mappa diretta ID -> slot (stessa idea di Rect: direct_id_map). Vale finche'
   TUTTI i testi vivi hanno id == g_direct_base + slot (creazione sequenziale
   su scena vuota): la ricerca diventa una sottrazione, senza probe.
   Con la mappa diretta valida l'hash NON viene mantenuto (nessun costo per
   creare o rimuovere); appena un id viola l'invariante (es. slot riusato dalla
   lista libera) l'hash viene ricostruito una volta da tutti i testi vivi e da
   quel momento e' l'unica fonte. Vale: g_direct == 0  =>  hash completo. */
static int g_direct;
static int64_t g_direct_base;

/* Stringhe di contenuto: immutabili e con conteggio dei riferimenti. Piu' testi
   possono condividere la stessa (creazione di massa); nessun punto le modifica
   sul posto, si sostituiscono per intero. Il conteggio e' atomico perche' le
   liberazioni avvengono anche fuori dal lock. L'intestazione e' prima del testo:
   un puntatore wchar_t* resta usabile ovunque. Formati dei contatori e dati dei
   colori NON passano da qui (restano malloc/free). */
typedef struct TextStrHeader { uint32_t refs; uint32_t reserved; } TextStrHeader;

/* chars include il terminatore. refs = 1, contenuto non inizializzato. */
static wchar_t *StrAlloc(size_t chars)
{
    TextStrHeader *h;
    if (chars > (SIZE_MAX - sizeof(TextStrHeader)) / sizeof(wchar_t)) return NULL;
    h = (TextStrHeader *)malloc(sizeof(TextStrHeader) + chars * sizeof(wchar_t));
    if (!h) return NULL;
    h->refs = 1u; h->reserved = 0u;
    return (wchar_t *)(h + 1);
}
static wchar_t *StrNew(const wchar_t *src, size_t len)
{
    wchar_t *s = StrAlloc(len + 1u);
    if (s) memcpy(s, src, (len + 1u) * sizeof(wchar_t));
    return s;
}
static void StrRelease(wchar_t *s)
{
    TextStrHeader *h;
    if (!s) return;
    h = (TextStrHeader *)s - 1;
    if (__atomic_fetch_sub(&h->refs, 1u, __ATOMIC_ACQ_REL) == 1u) free(h);
}
/* Solo prima che la stringa sia visibile ad altri (sotto lock, appena creata). */
static void StrSetRefs(wchar_t *s, uint32_t refs) { ((TextStrHeader *)s - 1)->refs = refs; }

static UINT32 *g_moving_slots;
static UINT32 g_moving_capacity;

static UINT32 g_glyph_alive;           /* glifi vivi (somma dei glyph_count)   */
static uint32_t g_random_state;
static int g_z_order_dirty;

static inline int IsAttached(void)
{
    return InterlockedCompareExchange(&g_t.attached, 0, 0) != 0;
}

static inline int Notify(unsigned what)
{
    PbeNotifyFn fn = g_t.notify;
    return fn ? fn(g_t.notify_ctx, what) : 1;
}

static int TextMemBuild(UINT32 capacity, TextMem *m,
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
    TEXT_SOA(X)
#undef X
    m->block = PbeMemAllocZero(total, out_vm);
    if (!m->block) return 0;
    if (out_bytes) *out_bytes = total;
    n = 0;
#define X(type, name) m->name = (type *)((uint8_t *)m->block + offsets[n++]);
    TEXT_SOA(X)
#undef X
    memset(m->free_next, 0xFF, (size_t)capacity * sizeof(int32_t));
    memset(m->moving_pos, 0xFF, (size_t)capacity * sizeof(int32_t));
    memset(m->order_pos, 0xFF, (size_t)capacity * sizeof(int32_t));
    return 1;
}

/* Pubblica verso il renderer i puntatori che legge direttamente. */
static void PublishPointers(void)
{
    g_t.x = M.x; g_t.y = M.y; g_t.size = M.size; g_t.material = M.material;
    g_t.rotation = M.rotation;
    g_t.z_index = M.z_index;
    g_t.glyph_first = M.glyph_first;
    g_t.glyph_count = M.glyph_count;
    g_t.live = M.live;
    g_t.order_pos = M.order_pos;
    g_t.r = M.r; g_t.g = M.g; g_t.b = M.b; g_t.a = M.a;
}

static int TextRenderEnsure(UINT32 required)
{
    UINT32 cap = g_t.render_capacity ? g_t.render_capacity : 64u;
    UINT32 *next;
    size_t bytes;
    if (required <= g_t.render_capacity) return 1;
    while (cap < required) {
        if (cap > UINT32_MAX / 2u) { cap = required; break; }
        cap *= 2u;
    }
    if (!CheckedMulSize((size_t)cap, sizeof(*next), &bytes)) return 0;
    next = (UINT32 *)realloc(g_t.render_order, bytes);
    if (!next) return 0;
    g_t.render_order = next;
    g_t.render_capacity = cap;
    return 1;
}

static void TextRenderCompactOrder(void)
{
    UINT32 read, write = 0u;
    if (g_t.render_used == g_t.render_count) return;
    for (read = 0; read < g_t.render_used; ++read) {
        UINT32 slot = g_t.render_order[read];
        if (slot == INVALID_SLOT) continue;
        g_t.render_order[write] = slot;
        M.order_pos[slot] = (int32_t)write++;
    }
    g_t.render_used = write;
}

static void TextZRepositionLocked(UINT32 slot)
{
    int32_t pos = M.order_pos[slot];
    if (pos < 0 || !g_t.render_count) return;
    TextRenderCompactOrder();
    pos = M.order_pos[slot];
    while (pos > 0) {
        UINT32 prev = g_t.render_order[(UINT32)pos - 1u];
        if (M.z_index[prev] <= M.z_index[slot]) break;
        g_t.render_order[pos] = prev;
        M.order_pos[prev] = pos--;
    }
    while ((UINT32)pos + 1u < g_t.render_count) {
        UINT32 next = g_t.render_order[(UINT32)pos + 1u];
        if (M.z_index[next] >= M.z_index[slot]) break;
        g_t.render_order[pos] = next;
        M.order_pos[next] = pos++;
    }
    g_t.render_order[pos] = slot;
    M.order_pos[slot] = pos;
}

static int TextZCompare(const void *pa, const void *pb)
{
    UINT32 a = *(const UINT32 *)pa, b = *(const UINT32 *)pb;
    if (M.z_index[a] != M.z_index[b])
        return M.z_index[a] < M.z_index[b] ? -1 : 1;
    if (M.order_pos[a] != M.order_pos[b])
        return M.order_pos[a] < M.order_pos[b] ? -1 : 1;
    return 0;
}

static void TextZSortLocked(void)
{
    TextRenderCompactOrder();
    qsort(g_t.render_order, g_t.render_count,
          sizeof(*g_t.render_order), TextZCompare);
    for (UINT32 i = 0; i < g_t.render_count; ++i)
        M.order_pos[g_t.render_order[i]] = (int32_t)i;
    g_z_order_dirty = 0;
}

static uint64_t TextCurrentBytesLocked(void);

static int TextEnsureTagsLocked(UINT32 need)
{
    if (!g_text_active_tag && !g_text_tags) return 1;
    if (need <= g_text_tags_cap) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_text_tags, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_text_tags_cap, 0, (size_t)(cap - g_text_tags_cap) * sizeof(uint16_t));
    g_text_tags = nx;
    g_text_tags_cap = cap;
    return 1;
}

static int TextEnsureBlendLocked(UINT32 need)
{
    if (need <= g_t.blend_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint8_t *nx = (uint8_t *)realloc(g_t.blend_mode, (size_t)cap * sizeof(uint8_t));
    if (!nx) return 0;
    memset(nx + g_t.blend_capacity, 0, (size_t)(cap - g_t.blend_capacity) * sizeof(uint8_t));
    g_t.blend_mode = nx;
    g_t.blend_capacity = cap;
    return 1;
}

static int TextEnsureClipLocked(UINT32 need)
{
    if (need <= g_t.clip_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    uint16_t *nx = (uint16_t *)realloc(g_t.clip_id, (size_t)cap * sizeof(uint16_t));
    if (!nx) return 0;
    memset(nx + g_t.clip_capacity, 0, (size_t)(cap - g_t.clip_capacity) * sizeof(uint16_t));
    g_t.clip_id = nx;
    g_t.clip_capacity = cap;
    return 1;
}

static int TextEnsureEffectsLocked(UINT32 need)
{
    if (need <= g_t.effect_capacity) return 1;
    UINT32 cap = NextPowerOfTwo(need);
    if (!cap) return 0;
    PbeTextEffect *nx = (PbeTextEffect *)realloc(g_t.effects, (size_t)cap * sizeof(PbeTextEffect));
    if (!nx) return 0;
    memset(nx + g_t.effect_capacity, 0, (size_t)(cap - g_t.effect_capacity) * sizeof(PbeTextEffect));
    g_t.effects = nx;
    g_t.effect_capacity = cap;
    return 1;
}

static uint32_t TextPackRGBA8(float r, float g, float b, float a)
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

static int SlotsEnsureCapacity(UINT32 required)
{
    TextMem next;
    UINT32 new_capacity, words;
    uint8_t new_vm = 0u;
    size_t new_bytes = 0u;
    uint64_t *bits;
    if (g_limit_slots && required > g_limit_slots) return 0;
    if (required <= g_capacity) return 1;
    new_capacity = NextPowerOfTwo(required);
    if (!new_capacity) return 0;
    if (g_limit_slots && new_capacity > g_limit_slots) new_capacity = g_limit_slots;
    if (!TextMemBuild(new_capacity, &next, &new_vm, &new_bytes)) return 0;
    words = (new_capacity + 63u) / 64u;
    bits = (uint64_t *)calloc(words, sizeof(uint64_t));
    if (!bits) { PbeMemFree(next.block, new_vm); return 0; }
    if (g_t.used) {
#define X(type, name) memcpy(next.name, M.name, (size_t)g_t.used * sizeof(type));
        TEXT_SOA(X)
#undef X
    }
    if (g_t.dirty_words)
        memcpy(bits, g_t.dirty_bits, (size_t)g_t.dirty_words * sizeof(uint64_t));
    if (g_t.extrude) {
        PbeExtrude *ne = (PbeExtrude *)calloc(new_capacity, sizeof(PbeExtrude));
        if (!ne) { PbeMemFree(next.block, new_vm); free(bits); return 0; }
        if (g_t.used && g_t.extrude_capacity) {
            UINT32 cp = g_t.used < g_t.extrude_capacity ? g_t.used : g_t.extrude_capacity;
            memcpy(ne, g_t.extrude, (size_t)cp * sizeof(PbeExtrude));
        }
        free(g_t.extrude);
        g_t.extrude = ne;
        g_t.extrude_capacity = new_capacity;
        g_t.extrude_dirty = 1;
    }
    PbeMemFree(M.block, g_text_block_vm);
    g_text_block_vm = new_vm;
    g_text_block_bytes = new_bytes;
    free(g_t.dirty_bits);
    M = next;
    g_t.dirty_bits = bits;
    g_t.dirty_words = words;
    g_capacity = new_capacity;
    PublishPointers();
    if (g_t.blend_mode && new_capacity > g_t.blend_capacity) (void)TextEnsureBlendLocked(new_capacity);
    if (g_t.clip_id && new_capacity > g_t.clip_capacity) (void)TextEnsureClipLocked(new_capacity);
    if (g_t.effects && new_capacity > g_t.effect_capacity) (void)TextEnsureEffectsLocked(new_capacity);
    if (g_text_tags && new_capacity > g_text_tags_cap) (void)TextEnsureTagsLocked(new_capacity);
    {
        uint64_t b = TextCurrentBytesLocked();
        if (b > g_text_peak_bytes) g_text_peak_bytes = b;
    }
    g_t.record_full_dirty = 1;   /* la GPU confronta le capacita' e si adegua */
    return 1;
}

/* ------------------------------------------------------------------------- */
/* Hash ID -> slot (indirizzamento aperto, cancellazione senza tombstone)      */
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
        return (slot >= 0 && (uint64_t)slot < g_t.used && M.live[slot])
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
    for (UINT32 slot = 0; slot < g_t.used; ++slot) {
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
    if (g_direct || g_t.count == 0u) return 1;     /* nessun hash da mantenere */
    if (g_hash_count >= UINT32_C(0x40000000)) return 0;
    if (!g_hash_capacity) return HashResize(MIN_CAPACITY);
    if (g_hash_count + 1u <= g_hash_capacity / 2u) return 1;
    if (g_hash_capacity >= UINT32_C(0x40000000)) return 0;
    return HashResize(g_hash_capacity * 2u);
}

/* Chiamata con lo slot gia' vivo e g_t.count gia' incrementato. */
static int HashInsert(int32_t id, int32_t slot)
{
    UINT32 mask, index, probes;
    if (g_t.count == 1u) {                         /* unico testo vivo: riparte la mappa diretta */
        g_direct = 1;
        g_direct_base = (int64_t)id - (int64_t)slot;
        g_hash_count = 0;
        return 1;
    }
    if (g_direct) {
        UINT32 capacity;
        if ((int64_t)id - (int64_t)slot == g_direct_base) return 1;   /* resta diretta */
        /* Invariante violata: l'hash riparte da tutti i vivi (il nuovo e' gia' incluso). */
        capacity = NextPowerOfTwo(g_t.count * 2u + 2u);
        if (!capacity || !HashResize(capacity)) return 0;
        g_hash_count = g_t.count;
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
    if (g_direct) return;                          /* hash non mantenuto */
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
/* Record modificati                                                          */
/* ------------------------------------------------------------------------- */
static void DirtyMark(UINT32 slot)
{
    UINT32 word = slot >> 6;
    uint64_t bit = UINT64_C(1) << (slot & 63u);
    if (!(g_t.dirty_bits[word] & bit)) {
        g_t.dirty_bits[word] |= bit;
        ++g_t.dirty_count;
    }
}

static void DirtyClearSlot(UINT32 slot)
{
    UINT32 word = slot >> 6;
    uint64_t bit = UINT64_C(1) << (slot & 63u);
    if (g_t.dirty_bits[word] & bit) {
        g_t.dirty_bits[word] &= ~bit;
        --g_t.dirty_count;
    }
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
    if (!MovingEnsureCapacity(g_t.moving_count + 1u)) return 0;
    M.moving_pos[slot] = (int32_t)g_t.moving_count;
    g_moving_slots[g_t.moving_count++] = slot;
    return 1;
}

static void MovingRemove(UINT32 slot)
{
    int32_t position = M.moving_pos[slot];
    UINT32 last_index, last_slot;
    if (position < 0) return;
    last_index = --g_t.moving_count;
    last_slot = g_moving_slots[last_index];
    if ((UINT32)position != last_index) {
        g_moving_slots[(UINT32)position] = last_slot;
        M.moving_pos[last_slot] = position;
    }
    M.moving_pos[slot] = EMPTY_SLOT;
}

/* Lo slot e' in lista se e solo se almeno un'animazione e' attiva. Ritorna 0
   solo se manca memoria per aggiungerlo (lock acquisito). */
static int AnimSync(UINT32 slot)
{
    uint8_t f = 0;
    if (M.vx[slot] != 0.0f || M.vy[slot] != 0.0f) f |= ANIM_MOVE;
    if (M.ssz[slot] != 0.0f) f |= ANIM_SIZE;
    if (M.col_data[slot]) f |= ANIM_COLOR;
    if (M.alpha_speed[slot] != 0.0f) f |= ANIM_ALPHA;
    if (M.path_mode[slot] != PATH_NONE) f |= ANIM_PATH;

    if (f && M.moving_pos[slot] < 0) {
        /* Primo oggetto animato: riparti da un dt pulito. */
        if (g_t.moving_count == 0u)
            (void)QueryPerformanceCounter(&g_t.motion_last_counter);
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

/* Fotografia dello stato di animazione: permette di annullare un comando
   quando non si riesce ad avviare il timer nativo (PBE_ERR_TIMER). */
typedef struct AnimSnap {
    float vx, vy, ssz, alpha_target, alpha_speed;
    float path_x, path_y, path_speed;
    int32_t path_target_id;
    uint32_t path_mask;
    uint8_t path_mode;
} AnimSnap;

static void SnapSave(AnimSnap *s, UINT32 slot)
{
    s->vx = M.vx[slot]; s->vy = M.vy[slot]; s->ssz = M.ssz[slot];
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
    M.vx[slot] = s->vx; M.vy[slot] = s->vy; M.ssz[slot] = s->ssz;
    M.alpha_target[slot] = s->alpha_target;
    M.alpha_speed[slot] = s->alpha_speed;
    M.path_x[slot] = s->path_x; M.path_y[slot] = s->path_y;
    M.path_speed[slot] = s->path_speed;
    M.path_target_id[slot] = s->path_target_id;
    M.path_mask[slot] = s->path_mask;
    M.path_mode[slot] = s->path_mode;
}

/* Chiamata con il lock acquisito: lo rilascia sempre. Registra l'animazione
   nella lista nativa e avvisa il renderer; se il timer non parte, annulla. */
static int MotionCommit(int32_t id, UINT32 slot, const AnimSnap *old,
                        int want_render)
{
    if (!AnimSync(slot)) {
        SnapRestore(slot, old);
        (void)AnimSync(slot);
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_t.lock);
    if (!Notify(PBE_NOTIFY_MOTION)) {
        int32_t again;
        EnterCriticalSection(&g_t.lock);
        again = HashFindSlot(id);
        if (again != EMPTY_SLOT) {
            SnapRestore((UINT32)again, old);
            (void)AnimSync((UINT32)again);
        }
        LeaveCriticalSection(&g_t.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (want_render) (void)Notify(PBE_NOTIFY_RENDER);
    return PBE_OK;
}

/* Le maschere normali permettono il moto simultaneo sugli assi selezionati.
   Le maschere *_ONLY impongono un percorso ortogonale a zig-zag. Le famiglie
   non si mescolano (identico a Rect). */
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

/* GoTo usa una destinazione fotografata all'avvio; Follow legge il target
   corrente tramite ID -> slot. Tutto nel tick nativo. */
static void PathUpdateLocked(double dt)
{
    for (UINT32 i = 0; i < g_t.moving_count; ++i) {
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
                DirtyMark(slot);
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
        /* GoTo/Follow raggiungibile nel tick: scala la velocita' per arrivare
           esattamente sul punto senza superarlo. */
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

/* ========================================================================= */
/* Font, glifi, atlas SDF                                                     */
/* ========================================================================= */
typedef struct FaceInfo {
    IDWriteFontFace *face;
    IDWriteFontFace1 *face1;          /* NULL se non disponibile: niente kerning */
    float inv_upem, ascent, line;     /* in em */
    wchar_t family[FONT_NAME_CHARS];  /* nome richiesto, per riusare la faccia  */
} FaceInfo;

typedef struct FontInfo {
    wchar_t name[FONT_NAME_CHARS];
    UINT32 face;
} FontInfo;

typedef struct GlyphEntry {
    uint64_t key;                     /* ((faccia+1) << 32) | codepoint; 0=vuoto */
    float adv;                        /* avanzamento, in em                      */
    float ox, oy, gw, gh;             /* quad rispetto a origine/baseline, in em */
    uint32_t uv0, uv1;
    uint32_t face;                    /* faccia che ha fornito il glifo          */
    uint16_t gi;
    uint8_t has_quad;
} GlyphEntry;

static IDWriteFactory *g_dw;
static IDWriteFontCollection *g_collection;
static FaceInfo *g_faces;
static UINT32 g_face_count, g_face_cap;
static FontInfo *g_fonts;
static UINT32 g_font_count, g_font_cap;

/* Ordine di ricerca per i caratteri assenti dal font scelto. */
static const wchar_t *const k_fallback[] = {
    L"Segoe UI", L"Segoe UI Symbol", L"Microsoft YaHei", L"Yu Gothic",
    L"Malgun Gothic", L"Microsoft JhengHei", L"Nirmala UI", L"Leelawadee UI",
    L"Segoe UI Historic", L"Segoe UI Emoji", L"Arial Unicode MS",
    L"Cambria Math", L"Arial", L"Tahoma"
};
#define FALLBACK_COUNT ((UINT32)(sizeof(k_fallback) / sizeof(k_fallback[0])))
static int32_t g_fb_face[FALLBACK_COUNT];     /* -2 = non ancora risolto */

static GlyphEntry *g_ge;
static UINT32 g_ge_count, g_ge_cap;
static int32_t *g_ge_hash;
static UINT32 g_ge_hash_cap;

/* Atlas: packer a scaffali. */
static UINT32 g_shelf_x, g_shelf_y, g_shelf_h;
static int g_atlas_exhausted;         /* pieno al massimo: serve un reset       */
static int g_atlas_saturated;         /* anche i soli glifi vivi non entrano:   */
                                      /* niente reset a raffica finche' non si  */
                                      /* libera qualcosa (rimozione/contenuto)  */
static int g_in_reset;

#define CELL_MAX (512 + 2 * TEXT_SDF_BUFFER)
static float s_outer[CELL_MAX * CELL_MAX];
static float s_inner[CELL_MAX * CELL_MAX];
static float s_f[CELL_MAX + 1], s_z[CELL_MAX + 2];
static int s_v[CELL_MAX + 1];
static float *s_dyn_outer, *s_dyn_inner, *s_dyn_f, *s_dyn_z;
static int *s_dyn_v;
static int s_dyn_side;

static int ScratchEnsure(void **ptr, UINT32 *cap, UINT32 need, size_t elem)
{
    size_t bytes;
    void *next;
    UINT32 c;
    if (need <= *cap) return 1;
    c = *cap ? *cap : 64u;
    while (c < need) {
        if (c > UINT32_MAX / 2u) return 0;
        c *= 2u;
    }
    if (!CheckedMulSize((size_t)c, elem, &bytes)) return 0;
    next = realloc(*ptr, bytes);
    if (!next) return 0;
    *ptr = next;
    *cap = c;
    return 1;
}

static int DwEnsure(void)
{
    if (g_dw) return 1;
    if (FAILED(DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED, &IID_IDWriteFactory,
                                   (IUnknown **)&g_dw))) {
        g_dw = NULL;
        return 0;
    }
    if (FAILED(IDWriteFactory_GetSystemFontCollection(g_dw, &g_collection, FALSE))) {
        IDWriteFactory_Release(g_dw);
        g_dw = NULL;
        g_collection = NULL;
        return 0;
    }
    for (UINT32 i = 0; i < FALLBACK_COUNT; ++i) g_fb_face[i] = -2;
    return 1;
}

static int32_t FaceRegister(IDWriteFontFace *face, const wchar_t *family)
{
    DWRITE_FONT_METRICS fm;
    FaceInfo *fi;
    if (!ScratchEnsure((void **)&g_faces, &g_face_cap, g_face_count + 1u,
                       sizeof(FaceInfo))) {
        IDWriteFontFace_Release(face);
        return -1;
    }
    IDWriteFontFace_GetMetrics(face, &fm);
    if (!fm.designUnitsPerEm) {
        IDWriteFontFace_Release(face);
        return -1;
    }
    fi = &g_faces[g_face_count];
    memset(fi, 0, sizeof(*fi));
    fi->face = face;
    fi->inv_upem = 1.0f / (float)fm.designUnitsPerEm;
    fi->ascent = (float)fm.ascent * fi->inv_upem;
    fi->line = (float)(fm.ascent + fm.descent + fm.lineGap) * fi->inv_upem;
    if (FAILED(IDWriteFontFace_QueryInterface(face, &IID_IDWriteFontFace1,
                                              (void **)&fi->face1)))
        fi->face1 = NULL;
    wcsncpy(fi->family, family, FONT_NAME_CHARS - 1);
    fi->family[FONT_NAME_CHARS - 1] = 0;
    return (int32_t)g_face_count++;
}

static int32_t FaceByFamily(const wchar_t *family)
{
    UINT32 index = 0;
    BOOL exists = FALSE;
    IDWriteFontFamily *fam = NULL;
    IDWriteFont *font = NULL;
    IDWriteFontFace *face = NULL;
    HRESULT hr;
    for (UINT32 i = 0; i < g_face_count; ++i)
        if (_wcsicmp(g_faces[i].family, family) == 0) return (int32_t)i;
    if (FAILED(IDWriteFontCollection_FindFamilyName(g_collection, family,
                                                    &index, &exists)) || !exists)
        return -1;
    if (FAILED(IDWriteFontCollection_GetFontFamily(g_collection, index, &fam)))
        return -1;
    hr = IDWriteFontFamily_GetFirstMatchingFont(fam, DWRITE_FONT_WEIGHT_NORMAL,
            DWRITE_FONT_STRETCH_NORMAL, DWRITE_FONT_STYLE_NORMAL, &font);
    IDWriteFontFamily_Release(fam);
    if (FAILED(hr) || !font) return -1;
    hr = IDWriteFont_CreateFontFace(font, &face);
    IDWriteFont_Release(font);
    if (FAILED(hr) || !face) return -1;
    return FaceRegister(face, family);
}

static int32_t FallbackFace(UINT32 k)
{
    if (g_fb_face[k] == -2) g_fb_face[k] = FaceByFamily(k_fallback[k]);
    return g_fb_face[k];
}

/* Nome -> id font. Un nome sconosciuto ripiega su Segoe UI / Arial / Tahoma
   (come un browser): non e' un errore, il testo viene comunque disegnato. */
static int32_t FontGet(const wchar_t *name)
{
    wchar_t key[FONT_NAME_CHARS];
    int32_t face;
    static const wchar_t *const defaults[] = {
        DEFAULT_FONT, L"Arial", L"Tahoma", L"Verdana", L"Calibri"
    };
    if (!name || !name[0]) name = DEFAULT_FONT;
    wcsncpy(key, name, FONT_NAME_CHARS - 1);
    key[FONT_NAME_CHARS - 1] = 0;
    for (UINT32 i = 0; i < g_font_count; ++i)
        if (_wcsicmp(g_fonts[i].name, key) == 0) return (int32_t)i;
    face = FaceByFamily(key);
    for (UINT32 i = 0; face < 0 && i < sizeof(defaults) / sizeof(defaults[0]); ++i)
        face = FaceByFamily(defaults[i]);
    if (face < 0) return -1;
    if (!ScratchEnsure((void **)&g_fonts, &g_font_cap, g_font_count + 1u,
                       sizeof(FontInfo)))
        return -1;
    wcscpy(g_fonts[g_font_count].name, key);
    g_fonts[g_font_count].face = (UINT32)face;
    return (int32_t)g_font_count++;
}

/* ------------------------------------------------------------------------- */
/* Atlas                                                                      */
/* ------------------------------------------------------------------------- */
static void AtlasDirtyRows(UINT32 y0, UINT32 y1)
{
    if (y0 < g_t.atlas_dirty_y0) g_t.atlas_dirty_y0 = y0;
    if (y1 > g_t.atlas_dirty_y1) g_t.atlas_dirty_y1 = y1;
}

static int AtlasGrowTo(UINT32 target_side)
{
    UINT32 nw, nh;
    uint8_t *next;
    uint8_t next_vm = 0u;
    if (!target_side) {
        if (!g_t.atlas) nw = nh = ATLAS_MIN_SIZE;
        else {
            if (g_t.atlas_w >= g_limit_atlas_max) return 0;
            nw = g_t.atlas_w * 2u;
            nh = g_t.atlas_h * 2u;
            if (nw > g_limit_atlas_max) nw = nh = g_limit_atlas_max;
        }
    } else {
        if (target_side <= g_t.atlas_w && g_t.atlas) return 1;
        if (target_side > g_limit_atlas_max) return 0;
        nw = nh = target_side;
    }
    next = (uint8_t *)PbeMemAllocZero((size_t)nw * nh, &next_vm);
    if (!next) return 0;
    /* Le coordinate dei glifi sono assolute: restano valide dopo la crescita. */
    for (UINT32 row = 0; g_t.atlas && row < g_t.atlas_h; ++row)
        memcpy(next + (size_t)row * nw, g_t.atlas + (size_t)row * g_t.atlas_w,
               g_t.atlas_w);
    PbeMemFree(g_t.atlas, g_atlas_vm);
    g_t.atlas = next;
    g_atlas_vm = next_vm;
    g_t.atlas_w = nw;
    g_t.atlas_h = nh;
    g_t.atlas_full_dirty = 1;
    return 1;
}

static int AtlasGrow(void) { return AtlasGrowTo(0u); }

static int AtlasAlloc(UINT32 w, UINT32 h, UINT32 *px, UINT32 *py)
{
    w += 1u; h += 1u;                 /* un pixel di separazione */
    for (;;) {
        if (!g_t.atlas && !AtlasGrow()) return 0;
        if (g_shelf_x + w > g_t.atlas_w) {
            g_shelf_y += g_shelf_h;
            g_shelf_x = 0u;
            g_shelf_h = 0u;
        }
        if (w > g_t.atlas_w) return 0;
        if (g_shelf_y + h > g_t.atlas_h) {
            if (!AtlasGrow()) { g_atlas_exhausted = 1; return 0; }
            continue;
        }
        *px = g_shelf_x;
        *py = g_shelf_y;
        g_shelf_x += w;
        if (h > g_shelf_h) g_shelf_h = h;
        return 1;
    }
}

/* Trasformata di distanza euclidea 1D (Felzenszwalb-Huttenlocher). */
static void Edt1dBuf(float *grid, int offset, int stride, int length,
                     float *bf, float *bz, int *bv)
{
    const float inf = 1e20f;
    int k = 0;
    bv[0] = 0;
    bz[0] = -inf;
    bz[1] = inf;
    bf[0] = grid[offset];
    for (int q = 1; q < length; ++q) {
        float s;
        bf[q] = grid[offset + q * stride];
        do {
            int r = bv[k];
            s = ((bf[q] + (float)q * (float)q) - (bf[r] + (float)r * (float)r)) /
                (float)(q - r) / 2.0f;
        } while (s <= bz[k] && --k > -1);
        ++k;
        bv[k] = q;
        bz[k] = s;
        bz[k + 1] = inf;
    }
    k = 0;
    for (int q = 0; q < length; ++q) {
        int r;
        float d;
        while (bz[k + 1] < (float)q) ++k;
        r = bv[k];
        d = (float)(q - r);
        grid[offset + q * stride] = bf[r] + d * d;
    }
}

static void EdtBuf(float *data, int width, int height,
                   float *bf, float *bz, int *bv)
{
    for (int x = 0; x < width; ++x) Edt1dBuf(data, x, width, height, bf, bz, bv);
    for (int y = 0; y < height; ++y) Edt1dBuf(data, y * width, 1, width, bf, bz, bv);
}

/* Rasterizza un glifo con DirectWrite e lo converte in SDF dentro l'atlas.
   Ritorna 1 se il glifo ha un quad visibile (e quindi riempie e->*). */
static int GlyphRasterize(IDWriteFontFace *face, UINT16 gi, GlyphEntry *e)
{
    DWRITE_GLYPH_RUN run;
    IDWriteGlyphRunAnalysis *an = NULL;
    RECT b;
    int w, h, cw, ch;
    uint8_t *tex;
    UINT32 ax, ay;
    HRESULT hr;
    const float inf = 1e20f;

    memset(&run, 0, sizeof(run));
    run.fontFace = face;
    run.fontEmSize = TEXT_RASTER_EM;
    run.glyphCount = 1;
    run.glyphIndices = &gi;
    hr = IDWriteFactory_CreateGlyphRunAnalysis(g_dw, &run, 1.0f, NULL,
            DWRITE_RENDERING_MODE_NATURAL_SYMMETRIC, DWRITE_MEASURING_MODE_NATURAL,
            0.0f, 0.0f, &an);
    if (FAILED(hr) || !an) return 0;
    hr = IDWriteGlyphRunAnalysis_GetAlphaTextureBounds(an,
            DWRITE_TEXTURE_CLEARTYPE_3x1, &b);
    w = (int)(b.right - b.left);
    h = (int)(b.bottom - b.top);
    if (FAILED(hr) || w <= 0 || h <= 0 || (uint32_t)w > g_limit_cell_max || (uint32_t)h > g_limit_cell_max) {
        IDWriteGlyphRunAnalysis_Release(an);
        return 0;
    }
    tex = (uint8_t *)malloc((size_t)w * (size_t)h * 3u);
    if (!tex) { IDWriteGlyphRunAnalysis_Release(an); return 0; }
    hr = IDWriteGlyphRunAnalysis_CreateAlphaTexture(an,
            DWRITE_TEXTURE_CLEARTYPE_3x1, &b, tex, (UINT32)((size_t)w * h * 3u));
    IDWriteGlyphRunAnalysis_Release(an);
    if (FAILED(hr)) { free(tex); return 0; }

    cw = w + 2 * TEXT_SDF_BUFFER;
    ch = h + 2 * TEXT_SDF_BUFFER;
    if (!AtlasAlloc((UINT32)cw, (UINT32)ch, &ax, &ay)) { free(tex); return 0; }

    {
        float *g_out = s_outer, *g_in = s_inner, *bf = s_f, *bz = s_z;
        int *bv = s_v;
        int need_side = cw > ch ? cw : ch;
        if (need_side > CELL_MAX) {
            if (need_side > s_dyn_side) {
                float *no = (float *)realloc(s_dyn_outer, (size_t)need_side * need_side * sizeof(float));
                float *ni = (float *)realloc(s_dyn_inner, (size_t)need_side * need_side * sizeof(float));
                float *nf = (float *)realloc(s_dyn_f, (size_t)(need_side + 1) * sizeof(float));
                float *nz = (float *)realloc(s_dyn_z, (size_t)(need_side + 2) * sizeof(float));
                int *nv = (int *)realloc(s_dyn_v, (size_t)(need_side + 1) * sizeof(int));
                if (!no || !ni || !nf || !nz || !nv) {
                    if (no) s_dyn_outer = no;
                    if (ni) s_dyn_inner = ni;
                    if (nf) s_dyn_f = nf;
                    if (nz) s_dyn_z = nz;
                    if (nv) s_dyn_v = nv;
                    free(tex);
                    return 0;
                }
                s_dyn_outer = no; s_dyn_inner = ni; s_dyn_f = nf; s_dyn_z = nz; s_dyn_v = nv;
                s_dyn_side = need_side;
            }
            g_out = s_dyn_outer; g_in = s_dyn_inner; bf = s_dyn_f; bz = s_dyn_z; bv = s_dyn_v;
        }
        /* Copertura 0..1 (media dei tre canali ClearType) -> griglie interna/esterna. */
        for (int i = 0; i < cw * ch; ++i) { g_out[i] = inf; g_in[i] = 0.0f; }
        for (int j = 0; j < h; ++j) {
            for (int i = 0; i < w; ++i) {
                const uint8_t *p = tex + ((size_t)j * w + i) * 3u;
                float a = (float)(p[0] + p[1] + p[2]) / (3.0f * 255.0f);
                int idx = (j + TEXT_SDF_BUFFER) * cw + (i + TEXT_SDF_BUFFER);
                if (a >= 1.0f)      { g_out[idx] = 0.0f; g_in[idx] = inf; }
                else if (a <= 0.0f) { g_out[idx] = inf;  g_in[idx] = 0.0f; }
                else {
                    float d = 0.5f - a;
                    g_out[idx] = d > 0.0f ? d * d : 0.0f;
                    g_in[idx] = d < 0.0f ? d * d : 0.0f;
                }
            }
        }
        free(tex);
        EdtBuf(g_out, cw, ch, bf, bz, bv);
        EdtBuf(g_in, cw, ch, bf, bz, bv);
        for (int j = 0; j < ch; ++j) {
            uint8_t *dst = g_t.atlas + (size_t)(ay + (UINT32)j) * g_t.atlas_w + ax;
            for (int i = 0; i < cw; ++i) {
                float d = sqrtf(g_out[j * cw + i]) - sqrtf(g_in[j * cw + i]);
                float v = 255.0f - 255.0f * (d / TEXT_SDF_RADIUS + TEXT_SDF_CUTOFF);
                dst[i] = (uint8_t)(v < 0.0f ? 0.0f : (v > 255.0f ? 255.0f : v + 0.5f));
            }
        }
    }
    AtlasDirtyRows(ay, ay + (UINT32)ch);

    e->ox = (float)(b.left - TEXT_SDF_BUFFER) / TEXT_RASTER_EM;
    e->oy = (float)(b.top - TEXT_SDF_BUFFER) / TEXT_RASTER_EM;
    e->gw = (float)cw / TEXT_RASTER_EM;
    e->gh = (float)ch / TEXT_RASTER_EM;
    e->uv0 = ax | (ay << 16);
    e->uv1 = (ax + (UINT32)cw) | ((ay + (UINT32)ch) << 16);
    return 1;
}

/* ------------------------------------------------------------------------- */
/* Cache glifi: (faccia primaria, codepoint) -> GlyphEntry                    */
/* ------------------------------------------------------------------------- */
static UINT32 KeyHash(uint64_t key)
{
    key ^= key >> 33; key *= UINT64_C(0xFF51AFD7ED558CCD);
    key ^= key >> 33; key *= UINT64_C(0xC4CEB9FE1A85EC53);
    key ^= key >> 33;
    return (UINT32)key;
}

static int GlyphHashRebuild(UINT32 capacity)
{
    int32_t *table = (int32_t *)malloc((size_t)capacity * sizeof(int32_t));
    if (!table) return 0;
    for (UINT32 i = 0; i < capacity; ++i) table[i] = -1;
    for (UINT32 i = 0; i < g_ge_count; ++i) {
        UINT32 index = KeyHash(g_ge[i].key) & (capacity - 1u);
        while (table[index] >= 0) index = (index + 1u) & (capacity - 1u);
        table[index] = (int32_t)i;
    }
    free(g_ge_hash);
    g_ge_hash = table;
    g_ge_hash_cap = capacity;
    return 1;
}

static int32_t GlyphFind(uint64_t key)
{
    UINT32 index;
    if (!g_ge_hash_cap) return -1;
    index = KeyHash(key) & (g_ge_hash_cap - 1u);
    while (g_ge_hash[index] >= 0) {
        if (g_ge[g_ge_hash[index]].key == key) return g_ge_hash[index];
        index = (index + 1u) & (g_ge_hash_cap - 1u);
    }
    return -1;
}

static void GlyphCacheClear(void)
{
    g_ge_count = 0;
    for (UINT32 i = 0; i < g_ge_hash_cap; ++i) g_ge_hash[i] = -1;
}

static int32_t GlyphBuild(UINT32 font, UINT32 cp, uint64_t key)
{
    UINT32 primary = g_fonts[font].face;
    UINT32 face = primary;
    UINT16 gi = 0;
    GlyphEntry *e;
    DWRITE_GLYPH_METRICS gm;
    UINT32 c = cp;
    UINT32 index;

    if (!ScratchEnsure((void **)&g_ge, &g_ge_cap, g_ge_count + 1u, sizeof(GlyphEntry)))
        return -1;
    if (g_ge_count + 1u > g_ge_hash_cap / 2u &&
        !GlyphHashRebuild(g_ge_hash_cap ? g_ge_hash_cap * 2u : 1024u))
        return -1;

    (void)IDWriteFontFace_GetGlyphIndices(g_faces[primary].face, &c, 1, &gi);
    for (UINT32 k = 0; gi == 0 && k < FALLBACK_COUNT; ++k) {
        int32_t f = FallbackFace(k);
        UINT16 alt = 0;
        if (f < 0 || (UINT32)f == primary) continue;
        (void)IDWriteFontFace_GetGlyphIndices(g_faces[f].face, &c, 1, &alt);
        if (alt) { gi = alt; face = (UINT32)f; }
    }

    e = &g_ge[g_ge_count];
    memset(e, 0, sizeof(*e));
    e->key = key;
    e->gi = gi;
    e->face = face;
    memset(&gm, 0, sizeof(gm));
    if (SUCCEEDED(IDWriteFontFace_GetDesignGlyphMetrics(g_faces[face].face, &gi, 1,
                                                        &gm, FALSE)))
        e->adv = (float)gm.advanceWidth * g_faces[face].inv_upem;
    e->has_quad = (uint8_t)GlyphRasterize(g_faces[face].face, gi, e);

    index = KeyHash(key) & (g_ge_hash_cap - 1u);
    while (g_ge_hash[index] >= 0) index = (index + 1u) & (g_ge_hash_cap - 1u);
    g_ge_hash[index] = (int32_t)g_ge_count;
    return (int32_t)g_ge_count++;
}

static int32_t GlyphLookup(UINT32 font, UINT32 cp)
{
    uint64_t key = ((uint64_t)(g_fonts[font].face + 1u) << 32) | cp;
    int32_t found = GlyphFind(key);
    return found >= 0 ? found : GlyphBuild(font, cp, key);
}

/* ========================================================================= */
/* Pool dei glifi                                                             */
/* ========================================================================= */
static void GlyphDirty(UINT32 lo, UINT32 hi)
{
    if (lo < g_t.glyph_dirty_lo) g_t.glyph_dirty_lo = lo;
    if (hi > g_t.glyph_dirty_hi) g_t.glyph_dirty_hi = hi;
}

static void PoolKill(UINT32 first, UINT32 count)
{
    PbeTextGlyph dead;
    if (!count) return;
    memset(&dead, 0, sizeof(dead));
    dead.slot = PBE_TEXT_GLYPH_DEAD;
    for (UINT32 i = 0; i < count; ++i) g_t.glyphs[first + i] = dead;
    GlyphDirty(first, first + count);
}

/* Compatta i blocchi dei testi; il renderer applica lo Z dal render_order. */
static void PoolCompact(void)
{
    UINT32 write = 0;
    for (UINT32 i = 0; i < g_t.glyph_used; ++i) {
        PbeTextGlyph g = g_t.glyphs[i];
        UINT32 slot;
        if (g.slot & PBE_TEXT_GLYPH_DEAD) continue;
        slot = g.slot;
        if (M.glyph_first[slot] == i) {
            M.glyph_first[slot] = write;
            M.glyph_cap[slot] = M.glyph_count[slot];
        }
        g_t.glyphs[write++] = g;
    }
    g_t.glyph_used = write;
    g_t.glyph_full_dirty = 1;
    /* Un testo portato a zero glifi (TextContent con stringa vuota) conserva il
       proprio intervallo riservato: dopo la compattazione quell'intervallo
       appartiene ad altri testi. Senza questo azzeramento una successiva
       rimozione o un cambio di contenuto cancellerebbe o sovrascriverebbe i
       glifi dei vicini. */
    for (UINT32 slot = 0; slot < g_t.used; ++slot) {
        if (M.live[slot] && M.glyph_count[slot] == 0u) {
            M.glyph_first[slot] = 0u;
            M.glyph_cap[slot] = 0u;
        }
    }
}

static int PoolReserve(UINT32 extra)
{
    UINT32 need, capacity;
    PbeTextGlyph *next;
    size_t bytes;
    if (g_t.glyph_used > UINT32_MAX - extra) return 0;
    need = g_t.glyph_used + extra;
    if (g_limit_glyphs && need > g_limit_glyphs) {
        if (g_t.glyph_used > g_glyph_alive) {
            PoolCompact();
            need = g_t.glyph_used + extra;
        }
        if (need > g_limit_glyphs) return 0;
    }
    if (need <= g_t.glyph_capacity) return 1;
    if (g_t.glyph_used > g_glyph_alive) {
        PoolCompact();
        need = g_t.glyph_used + extra;
        if (need <= g_t.glyph_capacity) return 1;
    }
    capacity = NextPowerOfTwo(need);
    if (!capacity) return 0;
    if (g_limit_glyphs && capacity > g_limit_glyphs) capacity = g_limit_glyphs;
    if (!CheckedMulSize((size_t)capacity, sizeof(PbeTextGlyph), &bytes))
        return 0;
    next = (PbeTextGlyph *)realloc(g_t.glyphs, bytes);
    if (!next) return 0;
    g_t.glyphs = next;
    g_t.glyph_capacity = capacity;
    return 1;
}

/* Scrive i n glifi dello slot. In sede se entrano nello spazio gia' riservato
   (TextContent con testo simile), altrimenti in coda al pool. */
static int PoolCommit(UINT32 slot, const PbeTextGlyph *src, UINT32 n)
{
    UINT32 first, count, cap;
    if (n > M.glyph_cap[slot] || !M.glyph_cap[slot]) {
        UINT32 new_cap = n + (n >> 2) + 1u;
        UINT32 old_first, old_cap;
        if (!n) goto release_only;
        if (!PoolReserve(new_cap)) return 0;   /* puo' compattare: rileggi sotto */
        old_first = M.glyph_first[slot];
        old_cap = M.glyph_cap[slot];
        g_glyph_alive -= M.glyph_count[slot];
        PoolKill(old_first, old_cap);
        M.glyph_first[slot] = g_t.glyph_used;
        M.glyph_cap[slot] = new_cap;
        M.glyph_count[slot] = 0;
        g_t.glyph_used += new_cap;
        PoolKill(M.glyph_first[slot], new_cap);
    }
    first = M.glyph_first[slot];
    count = M.glyph_count[slot];
    cap = M.glyph_cap[slot];
    for (UINT32 i = 0; i < n; ++i) {
        g_t.glyphs[first + i] = src[i];
        g_t.glyphs[first + i].slot = slot;
    }
    if (n) {
        float min_x = g_t.glyphs[first].ox;
        float min_y = g_t.glyphs[first].oy;
        float max_x = min_x + g_t.glyphs[first].gw;
        float max_y = min_y + g_t.glyphs[first].gh;
        for (UINT32 i = 1u; i < n; ++i) {
            const PbeTextGlyph *g = &g_t.glyphs[first + i];
            if (g->ox < min_x) min_x = g->ox;
            if (g->oy < min_y) min_y = g->oy;
            if (g->ox + g->gw > max_x) max_x = g->ox + g->gw;
            if (g->oy + g->gh > max_y) max_y = g->oy + g->gh;
        }
        for (UINT32 i = 0u; i < n; ++i) {
            PbeTextGlyph *g = &g_t.glyphs[first + i];
            g->reserved = 0u;
            memcpy(&g->reserved, &M.rotation[slot], sizeof(g->reserved));
            g->pivot_x = 0.5f * (min_x + max_x);
            g->pivot_y = 0.5f * (min_y + max_y);
        }
    }
    PoolKill(first + n, cap - n);
    GlyphDirty(first, first + n);
    g_glyph_alive = g_glyph_alive - count + n;
    M.glyph_count[slot] = n;
    return 1;

release_only:
    g_glyph_alive -= M.glyph_count[slot];
    PoolKill(M.glyph_first[slot], M.glyph_cap[slot]);
    M.glyph_first[slot] = M.glyph_count[slot] = M.glyph_cap[slot] = 0;
    return 1;
}

/* ========================================================================= */
/* Layout                                                                     */
/* ========================================================================= */
typedef struct LayItem {
    int32_t entry;     /* >= 0: indice GlyphEntry; -1 = a capo; -2 = tab */
    float kern;        /* correzione dopo il glifo, in em                */
} LayItem;

static LayItem *g_items;
static UINT32 g_items_cap;
static PbeTextGlyph *g_lay;
static UINT32 g_lay_cap;
static UINT16 *g_run_gi;
static INT32 *g_run_adj;
static UINT32 g_run_cap, g_run_adj_cap;

static int IsIgnorable(UINT32 cp)
{
    return (cp >= 0x200B && cp <= 0x200F) || (cp >= 0x202A && cp <= 0x202E) ||
           (cp >= 0x2060 && cp <= 0x2064) || (cp >= 0xFE00 && cp <= 0xFE0F) ||
           cp == 0xFEFF || (cp >= 0xE0100 && cp <= 0xE01EF);
}

/* Costruisce in g_lay i quad del testo. Posizioni in em, origine = angolo
   alto-sinistro del testo; la prima baseline sta a "ascent" dal bordo. */
static int LayoutBuildText(const wchar_t *s, UINT32 len, UINT32 font,
                           UINT32 slot, UINT32 *out_count)
{
    UINT32 primary = g_fonts[font].face;
    float ascent = g_faces[primary].ascent;
    float line_h = g_faces[primary].line;
    UINT32 n = 0, emitted = 0;
    float pen_x = 0.0f, baseline;
    float space_adv = 0.25f;
    int32_t space;

    if (!ScratchEnsure((void **)&g_items, &g_items_cap, len + 1u, sizeof(LayItem)) ||
        !ScratchEnsure((void **)&g_lay, &g_lay_cap, len + 1u, sizeof(PbeTextGlyph)))
        return 0;
    if (!(line_h > 0.0f)) line_h = 1.2f;

    for (UINT32 i = 0; i < len; ++i) {
        UINT32 cp = (UINT32)s[i];
        if (cp >= 0xD800u && cp < 0xDC00u && i + 1u < len &&
            (UINT32)s[i + 1u] >= 0xDC00u && (UINT32)s[i + 1u] < 0xE000u) {
            cp = 0x10000u + ((cp - 0xD800u) << 10) + ((UINT32)s[i + 1u] - 0xDC00u);
            ++i;
        } else if (cp >= 0xD800u && cp < 0xE000u) {
            cp = 0xFFFDu;                      /* surrogato isolato */
        }
        if (cp == '\n') { g_items[n].entry = -1; g_items[n++].kern = 0.0f; continue; }
        if (cp == '\t') { g_items[n].entry = -2; g_items[n++].kern = 0.0f; continue; }
        if (cp < 0x20u || (cp >= 0x7Fu && cp < 0xA0u) || IsIgnorable(cp)) continue;
        {
            int32_t idx = GlyphLookup(font, cp);
            if (idx < 0) return 0;
            g_items[n].entry = idx;
            g_items[n++].kern = 0.0f;
        }
    }

    /* Kerning a coppie sui tratti consecutivi della stessa faccia: una sola
       chiamata DirectWrite per tratto. */
    for (UINT32 i = 0; i < n; ) {
        UINT32 j, face, run;
        if (g_items[i].entry < 0) { ++i; continue; }
        face = g_ge[g_items[i].entry].face;
        j = i + 1u;
        while (j < n && g_items[j].entry >= 0 && g_ge[g_items[j].entry].face == face) ++j;
        run = j - i;
        if (run > 1u && g_faces[face].face1 &&
            ScratchEnsure((void **)&g_run_gi, &g_run_cap, run, sizeof(UINT16))) {
            if (ScratchEnsure((void **)&g_run_adj, &g_run_adj_cap, run, sizeof(INT32))) {
                for (UINT32 k = 0; k < run; ++k)
                    g_run_gi[k] = g_ge[g_items[i + k].entry].gi;
                if (SUCCEEDED(IDWriteFontFace1_GetKerningPairAdjustments(
                        g_faces[face].face1, run, g_run_gi, g_run_adj))) {
                    for (UINT32 k = 0; k + 1u < run; ++k)
                        g_items[i + k].kern = (float)g_run_adj[k] * g_faces[face].inv_upem;
                }
            }
        }
        i = j;
    }

    space = GlyphLookup(font, ' ');
    if (space >= 0) space_adv = g_ge[space].adv;

    /* Optional per-ID multiline layout options (word wrap, align, line spacing) */
    float max_width_em = 0.0f;
    float line_mult = 1.0f;
    uint8_t align = 0u;
    if (g_layout_opts_count && slot < g_t.used && M.ids) {
        TextLayoutOpt *lo = LayoutOptFindLocked(M.ids[slot]);
        if (lo) {
            if (lo->line_spacing > 0.0f) line_mult = lo->line_spacing;
            align = lo->align;
            if (lo->max_width_px > 0.0f && M.size[slot] > 0.0f)
                max_width_em = lo->max_width_px / M.size[slot];
        }
    }
    line_h *= line_mult;

    /* Track line boundaries in emitted glyphs for alignment */
    UINT32 line_start_arr[256];
    float line_width_arr[256];
    UINT32 line_n = 0u;
    UINT32 cur_line_start = 0u;
    float max_line_w = 0.0f;

    baseline = ascent;
    for (UINT32 i = 0; i < n; ) {
        int32_t entry = g_items[i].entry;
        if (entry == -1) {
            if (line_n < 256u) {
                line_start_arr[line_n] = cur_line_start;
                line_width_arr[line_n] = pen_x;
                ++line_n;
            }
            if (pen_x > max_line_w) max_line_w = pen_x;
            pen_x = 0.0f;
            baseline += line_h;
            cur_line_start = emitted;
            ++i;
            continue;
        }
        /* Word-wrap lookahead if max_width_em > 0 */
        if (max_width_em > 0.0f && pen_x > 0.0f && entry >= 0 && (g_ge[entry].key & 0xFFFFFFFFu) != ' ') {
            float word_w = 0.0f;
            UINT32 j = i;
            while (j < n && g_items[j].entry >= 0 && (g_ge[g_items[j].entry].key & 0xFFFFFFFFu) != ' ') {
                word_w += g_ge[g_items[j].entry].adv + g_items[j].kern;
                ++j;
            }
            if (pen_x + word_w > max_width_em) {
                if (line_n < 256u) {
                    line_start_arr[line_n] = cur_line_start;
                    line_width_arr[line_n] = pen_x;
                    ++line_n;
                }
                if (pen_x > max_line_w) max_line_w = pen_x;
                pen_x = 0.0f;
                baseline += line_h;
                cur_line_start = emitted;
            }
        }
        if (entry == -2) { pen_x += space_adv * TAB_SPACES; ++i; continue; }
        {
            const GlyphEntry *e = &g_ge[entry];
            if (e->has_quad) {
                PbeTextGlyph *g = &g_lay[emitted++];
                g->slot = slot;
                g->ox = pen_x + e->ox;
                g->oy = baseline + e->oy;
                g->gw = e->gw;
                g->gh = e->gh;
                g->uv0 = e->uv0;
                g->uv1 = e->uv1;
                g->reserved = 0;
            }
            pen_x += e->adv + g_items[i].kern;
            ++i;
        }
    }
    if (line_n < 256u) {
        line_start_arr[line_n] = cur_line_start;
        line_width_arr[line_n] = pen_x;
        ++line_n;
    }
    if (pen_x > max_line_w) max_line_w = pen_x;

    if (align != 0u && line_n > 0u) {
        float box_w = (max_width_em > max_line_w) ? max_width_em : max_line_w;
        for (UINT32 li = 0u; li < line_n; ++li) {
            UINT32 a0 = line_start_arr[li];
            UINT32 a1 = (li + 1u < line_n) ? line_start_arr[li + 1u] : emitted;
            float lw = line_width_arr[li];
            float dx = (align == PBE_TEXT_ALIGN_CENTER) ? 0.5f * (box_w - lw) : (box_w - lw);
            if (dx != 0.0f) {
                for (UINT32 gi = a0; gi < a1; ++gi)
                    g_lay[gi].ox += dx;
            }
        }
    }
    if (emitted) {
        float min_x = g_lay[0].ox;
        float min_y = g_lay[0].oy;
        float max_x = min_x + g_lay[0].gw;
        float max_y = min_y + g_lay[0].gh;
        float px, py;
        for (UINT32 i = 1u; i < emitted; ++i) {
            const PbeTextGlyph *g = &g_lay[i];
            if (g->ox < min_x) min_x = g->ox;
            if (g->oy < min_y) min_y = g->oy;
            if (g->ox + g->gw > max_x) max_x = g->ox + g->gw;
            if (g->oy + g->gh > max_y) max_y = g->oy + g->gh;
        }
        px = 0.5f * (min_x + max_x);
        py = 0.5f * (min_y + max_y);
        for (UINT32 i = 0u; i < emitted; ++i) {
            g_lay[i].pivot_x = px;
            g_lay[i].pivot_y = py;
        }
    }
    *out_count = emitted;
    return 1;
}

static int LayoutBuild(UINT32 slot, UINT32 *out_count)
{
    return LayoutBuildText(M.str[slot], M.str_len[slot], M.font[slot], slot, out_count);
}

static void AtlasResetRelayout(void)
{
    g_in_reset = 1;
    GlyphCacheClear();
    if (g_t.atlas) memset(g_t.atlas, 0, (size_t)g_t.atlas_w * g_t.atlas_h);
    g_shelf_x = g_shelf_y = g_shelf_h = 0u;
    g_t.atlas_full_dirty = 1;
    g_atlas_exhausted = 0;
    for (UINT32 slot = 0; slot < g_t.used; ++slot) {
        UINT32 n;
        if (!M.live[slot]) continue;
        if (LayoutBuild(slot, &n)) (void)PoolCommit(slot, g_lay, n);
    }
    /* Se gia' i testi vivi saturano l'atlas, ripetere il reset a ogni nuovo
       testo sarebbe quadratico: si accetta di perdere i glifi in eccesso. */
    g_atlas_saturated = g_atlas_exhausted;
    g_atlas_exhausted = 0;
    g_in_reset = 0;
}

/* Layout + scrittura nel pool. Se l'atlas e' saturo al massimo, lo si azzera
   e si ricostruiscono i soli testi vivi: restano solo i glifi in uso. */
static int LayoutAndCommit(UINT32 slot)
{
    UINT32 n;
    if (!LayoutBuild(slot, &n)) return 0;
    if (!PoolCommit(slot, g_lay, n)) return 0;
    if (g_atlas_exhausted && !g_in_reset) {
        if (!g_atlas_saturated) AtlasResetRelayout();
        else g_atlas_exhausted = 0;
    }
    return 1;
}

/* ========================================================================= */
/* Ciclo di vita e tick: usati SOLO da pbe_dx12.dll                           */
/* ========================================================================= */
PbeTextScene *PbeTextOpen(PbeNotifyFn fn, void *ctx)
{
    PbeTextScene *d = &g_t;
    if (d->open) return NULL;
    memset(d, 0, sizeof(*d));
    memset(&M, 0, sizeof(M));
    g_capacity = 0; g_free_top = EMPTY_SLOT; g_free_count = 0;
    g_hash_count = g_hash_capacity = 0;
    g_direct = 0; g_direct_base = 0;
    g_glyph_alive = 0;
    g_shelf_x = g_shelf_y = g_shelf_h = 0u;
    g_atlas_exhausted = g_in_reset = g_atlas_saturated = 0;
    g_z_order_dirty = 0;
    if (!QueryPerformanceFrequency(&d->qpc_frequency) || d->qpc_frequency.QuadPart <= 0)
        return NULL;
    InitializeCriticalSection(&d->lock);
    d->glyph_dirty_lo = UINT32_MAX;
    d->atlas_dirty_y0 = UINT32_MAX;
    d->notify = fn;
    d->notify_ctx = ctx;
    d->open = 1;
    ColOpen();
    return d;
}

void PbeTextActivate(void)
{
    InterlockedExchange(&g_t.attached, 1);
}

void PbeTextClose(void)
{
    PbeTextScene *d = &g_t;
    if (!d->open) return;
    ColClose();   /* coppie di collisione liberate prima della scena */
    EnterCriticalSection(&d->lock);
    InterlockedExchange(&d->attached, 0);
    d->notify = NULL;
    TextHiddenFreeAll();
    BatchSlotsFree();

    for (UINT32 i = 0; i < d->used && M.block; ++i) {
        free(M.col_data[i]);
        free(M.counter_format[i]);
        StrRelease(M.str[i]);
    }
    PbeMemFree(M.block, g_text_block_vm);
    g_text_block_vm = 0u;
    g_text_block_bytes = 0u;
    free(d->dirty_bits);
    free(g_hash_block);
    free(g_moving_slots);
    free(d->glyphs);
    free(d->render_order);
    PbeMemFree(d->atlas, g_atlas_vm);
    g_atlas_vm = 0u;
    free(s_dyn_outer); free(s_dyn_inner); free(s_dyn_f); free(s_dyn_z); free(s_dyn_v);
    s_dyn_outer = NULL; s_dyn_inner = NULL; s_dyn_f = NULL; s_dyn_z = NULL; s_dyn_v = NULL;
    s_dyn_side = 0;
    free(d->extrude);
    d->extrude = NULL; d->extrude_capacity = d->extrude_count = 0; d->extrude_dirty = 0;
    free(d->blend_mode); d->blend_mode = NULL; d->blend_capacity = d->blend_nonzero_count = 0u;
    free(d->clip_id); d->clip_id = NULL; d->clip_capacity = d->clip_nonzero_count = 0u;
    free(d->effects); d->effects = NULL; d->effect_capacity = d->effect_count = 0u; d->effect_dirty = 0;
    free(g_text_tags); g_text_tags = NULL; g_text_tags_cap = 0u; g_text_active_tag = 0u;
    free(g_layout_opts); g_layout_opts = NULL; g_layout_opts_count = 0u; g_layout_opts_cap = 0u;
    PbeAnimExtClearLocked(&g_anim_ext);
    free(g_items); free(g_lay); free(g_run_gi); free(g_run_adj);
    free(g_ge); free(g_ge_hash);
    for (UINT32 i = 0; i < g_face_count; ++i) {
        if (g_faces[i].face1) IDWriteFontFace1_Release(g_faces[i].face1);
        if (g_faces[i].face) IDWriteFontFace_Release(g_faces[i].face);
    }
    free(g_faces); free(g_fonts);
    if (g_collection) IDWriteFontCollection_Release(g_collection);
    if (g_dw) IDWriteFactory_Release(g_dw);
    g_collection = NULL; g_dw = NULL;
    g_faces = NULL; g_fonts = NULL; g_ge = NULL; g_ge_hash = NULL;
    g_items = NULL; g_lay = NULL; g_run_gi = NULL; g_run_adj = NULL;
    g_face_count = g_face_cap = g_font_count = g_font_cap = 0;
    g_ge_count = g_ge_cap = g_ge_hash_cap = 0;
    g_items_cap = g_lay_cap = g_run_cap = g_run_adj_cap = 0;
    g_hash_block = NULL; g_moving_slots = NULL;
    g_hash_capacity = g_hash_count = g_moving_capacity = 0;
    g_direct = 0; g_direct_base = 0;
    memset(&M, 0, sizeof(M));
    d->open = 0;
    LeaveCriticalSection(&d->lock);
    DeleteCriticalSection(&d->lock);
    memset(d, 0, sizeof(*d));
    g_capacity = 0;
    g_z_order_dirty = 0;
}

/* Chiamata dal renderer con il lock acquisito, a ogni frame. */
void PbeTextCompact(PbeTextScene *t)
{
    (void)t;
    if (!g_t.count) {
        /* Scena vuota: riparte da zero senza rilasciare la capacita'. */
        if (g_t.used || g_t.glyph_used) {
            g_t.used = 0;
            g_t.glyph_used = 0;
            g_glyph_alive = 0;
            g_t.render_used = g_t.render_count = 0u;
            g_free_top = EMPTY_SLOT;
            g_free_count = 0;
            if (g_capacity) {
                memset(M.free_next, 0xFF, (size_t)g_capacity * sizeof(int32_t));
                memset(g_t.dirty_bits, 0, (size_t)g_t.dirty_words * sizeof(uint64_t));
            }
            g_t.dirty_count = 0;
            g_t.record_full_dirty = 1;
            g_t.glyph_full_dirty = 1;
        }
        g_z_order_dirty = 0;
        return;
    }
    if (g_z_order_dirty) TextZSortLocked();
    TextRenderCompactOrder();
    if (g_t.glyph_used - g_glyph_alive > g_glyph_alive &&
        g_t.glyph_used - g_glyph_alive >= 64u)
        PoolCompact();
    if (g_t.glyph_capacity > 256u && (uint64_t)g_t.glyph_used * 4u <= g_t.glyph_capacity) {
        UINT32 target = NextPowerOfTwo(g_t.glyph_used * 2u);
        if (target >= 256u && target < g_t.glyph_capacity) {
            PbeTextGlyph *p = (PbeTextGlyph *)realloc(g_t.glyphs,
                                  (size_t)target * sizeof(PbeTextGlyph));
            if (p) { g_t.glyphs = p; g_t.glyph_capacity = target; }
        }
    }
}

/* Avanza le sole animazioni attive (nessuna scansione della scena). */
int PbeTextMotionStepDt(PbeTextScene *t, double dt)
{
    LARGE_INTEGER now;
    int changed = 0, motion_stopped;
    UINT32 moving_before;
    (void)t;
    if (!isfinite(dt) || dt <= 0.0) return 0;
    if (dt > 0.05) dt = 0.05;          /* dopo uno stallo: al massimo 50 ms */
    EnterCriticalSection(&g_t.lock);
    if (!g_t.moving_count) { LeaveCriticalSection(&g_t.lock); return 0; }
    moving_before = g_t.moving_count;
    if (QueryPerformanceCounter(&now))
        g_t.motion_last_counter = now;

    PbeAnimDoneEvent done_evs[64];
    uint32_t done_n = 0u;
    PathUpdateLocked(dt);
    if (g_anim_ext.count) {
        for (UINT32 k = 0; k < g_t.moving_count; ++k) {
            UINT32 ks = g_moving_slots[k];
            if ((M.anim[ks] & ANIM_PATH) && M.path_mode[ks] == PATH_NONE) {
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[ks], PBE_ANIM_DONE_GOTO);
                changed = 1;
            }
        }
    }

    for (UINT32 i = 0; i < g_t.moving_count; ) {
        UINT32 slot = g_moving_slots[i];
        uint8_t f = M.anim[slot];
        int dirty = 0, sync = 0;

        if (f & ANIM_MOVE) {
            float ox = M.x[slot], oy = M.y[slot];
            float nx = (float)((double)ox + (double)M.vx[slot] * dt);
            float ny = (float)((double)oy + (double)M.vy[slot] * dt);
            if (nx != ox || ny != oy) { M.x[slot] = nx; M.y[slot] = ny; dirty = 1; }
        }
        if (f & ANIM_SIZE) {
            float os = M.size[slot], rate = M.ssz[slot];
            float ns = (float)((double)os + (double)rate * dt);
            if (ns <= 0.0f && rate < 0.0f) {   /* mai sotto zero */
                ns = 0.0f; M.ssz[slot] = 0.0f; sync = 1;
                if (g_anim_ext.count)
                    PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[slot], PBE_ANIM_DONE_SIZE);
            }
            if (ns != os) { M.size[slot] = ns; dirty = 1; }
        }
        if (f & ANIM_COLOR) {
            double interval = (double)M.col_interval[slot];
            double tt = (double)M.col_timer[slot] + dt;
            if (tt >= interval) {
                double q = floor(tt / interval);          /* O(1), niente while */
                UINT32 count = M.col_count[slot];
                UINT32 adv = (UINT32)fmod(q, (double)count);
                tt -= q * interval;
                if (tt < 0.0) tt = 0.0;
                if (adv) {
                    UINT32 idx = (M.col_index[slot] + adv) % count;
                    const float *c = M.col_data[slot] + (size_t)idx * 4u;
                    M.col_index[slot] = idx;
                    M.r[slot] = c[0]; M.g[slot] = c[1]; M.b[slot] = c[2];
                    (void)TextSetAlphaLocked(slot, c[3]);
                    dirty = 1;
                }
            }
            M.col_timer[slot] = (float)tt;
        }
        if (f & ANIM_ALPHA) {
            float oa = TextHiddenGetAlphaLocked(M.ids[slot], slot), target = M.alpha_target[slot];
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
            if (na != oa && TextSetAlphaLocked(slot, na)) dirty = 1;
            if (edone) {
                M.alpha_speed[slot] = 0.0f;
                sync = 1;
                PbeAnimExtPushDone(done_evs, &done_n, 64u, &g_anim_ext, M.ids[slot], PBE_ANIM_DONE_ALPHA);
            }
        }
        if ((f & ANIM_PATH) && M.path_mode[slot] == PATH_NONE) sync = 1;

        if (dirty) { DirtyMark(slot); changed = 1; }
        if (sync) {
            (void)AnimSync(slot);          /* puo' fare swap-last: rileggi i */
            if (M.moving_pos[slot] < 0) continue;
        }
        ++i;
    }
    motion_stopped = moving_before != 0u && g_t.moving_count == 0u;
    LeaveCriticalSection(&g_t.lock);
    if (done_n) PbeAnimExtDispatchDone(done_evs, done_n);
    if (motion_stopped) (void)Notify(PBE_NOTIFY_MOTION);
    /* Collisioni Text: stesso tick nativo di Rect, fuori dal lock. */
    ColCheck();
    return changed;
}

int PbeTextMotionStep(PbeTextScene *t)
{
    LARGE_INTEGER now;
    double dt;
    if (!QueryPerformanceCounter(&now)) return -1;
    EnterCriticalSection(&g_t.lock);
    if (!g_t.moving_count) { LeaveCriticalSection(&g_t.lock); return 0; }
    dt = (double)(now.QuadPart - g_t.motion_last_counter.QuadPart) /
         (double)g_t.qpc_frequency.QuadPart;
    g_t.motion_last_counter = now;
    LeaveCriticalSection(&g_t.lock);
    if (dt <= 0.0) return 0;
    return PbeTextMotionStepDt(t, dt);
}

/* ========================================================================= */
/* API pubblica                                                               */
/* ========================================================================= */
static int FiniteF(float v) { return isfinite(v); }

/* Libera tutto cio' che uno slot possiede e lo rimette nella lista libera. */
static void SlotRelease(UINT32 slot)
{
    int32_t id = M.ids[slot];
    int32_t render_pos = M.order_pos[slot];
    if (M.hidden[slot]) {
        TextHiddenForget(id);
        M.hidden[slot] = 0u;
    }
    (void)PoolCommit(slot, NULL, 0);
    MovingRemove(slot);
    ColoringClear(slot);
    StrRelease(M.str[slot]);
    M.str[slot] = NULL; M.str_len[slot] = 0;
    free(M.counter_format[slot]);
    M.counter_format[slot] = NULL;
    M.counter_value[slot] = 0;
    g_atlas_saturated = 0;                 /* qualcosa si e' liberato */
    M.vx[slot] = M.vy[slot] = M.ssz[slot] = 0.0f;
    M.alpha_speed[slot] = 0.0f;
    M.path_mode[slot] = PATH_NONE; M.path_speed[slot] = 0.0f;
    M.path_target_id[slot] = 0; M.path_mask[slot] = 0u;
    M.anim[slot] = 0u;
    M.hidden[slot] = 0u;
    M.live[slot] = 0u;
    if (M.z_index[slot] && g_t.z_nonzero_count) --g_t.z_nonzero_count;
    M.z_index[slot] = 0;
    if (render_pos >= 0 && (UINT32)render_pos < g_t.render_used) {
        g_t.render_order[render_pos] = INVALID_SLOT;
        --g_t.render_count;
    }
    M.order_pos[slot] = EMPTY_SLOT;
    DirtyClearSlot(slot);
    if (g_t.extrude && slot < g_t.extrude_capacity) {
        if (g_t.extrude[slot].height > 0.0f && g_t.extrude_count) --g_t.extrude_count;
        memset(&g_t.extrude[slot], 0, sizeof(PbeExtrude));
        g_t.extrude_dirty = 1;
    }
    if (g_t.blend_mode && slot < g_t.blend_capacity && g_t.blend_mode[slot]) {
        if (g_t.blend_nonzero_count) --g_t.blend_nonzero_count;
        g_t.blend_mode[slot] = 0u;
    }
    if (g_t.clip_id && slot < g_t.clip_capacity && g_t.clip_id[slot]) {
        if (g_t.clip_nonzero_count) --g_t.clip_nonzero_count;
        g_t.clip_id[slot] = 0u;
    }
    if (g_t.effects && slot < g_t.effect_capacity) {
        if ((g_t.effects[slot].outline_width > 0.0f || g_t.effects[slot].shadow_rgba != 0u) && g_t.effect_count)
            --g_t.effect_count;
        memset(&g_t.effects[slot], 0, sizeof(PbeTextEffect));
        g_t.effect_dirty = 1;
    }
    if (g_text_tags && slot < g_text_tags_cap) g_text_tags[slot] = 0u;
    HashRemove(id);
    M.free_next[slot] = g_free_top;
    g_free_top = (int32_t)slot;
    ++g_free_count;
    --g_t.count;
}

/* Crea un testo con il lock acquisito. L'ID non deve esistere ancora e il
   sistema font deve essere gia' pronto (font_id valido). Non notifica: lo fa
   il chiamante, una volta sola anche per i batch. */
static int TextCreateLocked(int32_t id, float x, float y, const wchar_t *text,
                            size_t len, int32_t font_id, float size,
                            float r, float g, float b, float a)
{
    int32_t slot;
    wchar_t *copy;
    if (g_t.render_used > g_t.render_count &&
        (g_t.render_used == g_t.render_capacity ||
         g_t.render_used - g_t.render_count >= g_t.render_capacity / 4u))
        TextRenderCompactOrder();
    if (g_t.render_used >= UINT32_C(0x40000000) ||
        !TextRenderEnsure(g_t.render_used + 1u)) return PBE_ERR_OUT_OF_MEMORY;
    copy = StrNew(text, len);
    if (!copy || !HashEnsureInsert() ||
        (g_free_top == EMPTY_SLOT && g_t.used == g_capacity &&
         (g_t.used >= UINT32_C(0x40000000) || !SlotsEnsureCapacity(g_t.used + 1u)))) {
        StrRelease(copy);
        return PBE_ERR_OUT_OF_MEMORY;
    }

    if (g_free_top != EMPTY_SLOT) {
        slot = g_free_top;
        g_free_top = M.free_next[slot];
        M.free_next[slot] = EMPTY_SLOT;
        --g_free_count;
    } else {
        slot = (int32_t)g_t.used++;
    }
    M.ids[slot] = id;
    M.material[slot] = (float)PBE_MATERIAL_LIT;
    M.rotation[slot] = 0.0f;
    M.z_index[slot] = 0;
    M.x[slot] = x; M.y[slot] = y; M.size[slot] = size;
    M.r[slot] = r; M.g[slot] = g; M.b[slot] = b; M.a[slot] = a;
    M.vx[slot] = M.vy[slot] = M.ssz[slot] = 0.0f;
    M.alpha_target[slot] = a; M.alpha_speed[slot] = 0.0f;
    M.path_x[slot] = x; M.path_y[slot] = y; M.path_speed[slot] = 0.0f;
    M.path_target_id[slot] = 0; M.path_mask[slot] = 0u; M.path_mode[slot] = PATH_NONE;
    M.col_data[slot] = NULL; M.col_count[slot] = 0u; M.col_index[slot] = 0u;
    M.col_interval[slot] = 0.0f; M.col_timer[slot] = 0.0f;
    M.counter_format[slot] = NULL; M.counter_value[slot] = 0;
    M.anim[slot] = 0u;
    M.hidden[slot] = 0u;
    M.str[slot] = copy; M.str_len[slot] = (uint32_t)len;
    M.font[slot] = (uint32_t)font_id;
    M.glyph_first[slot] = M.glyph_count[slot] = M.glyph_cap[slot] = 0u;
    M.moving_pos[slot] = EMPTY_SLOT;
    M.order_pos[slot] = (int32_t)g_t.render_used;
    M.live[slot] = 1u;
    if (g_t.blend_mode && (UINT32)slot < g_t.blend_capacity) {
        if (g_t.blend_mode[slot] && g_t.blend_nonzero_count) --g_t.blend_nonzero_count;
        g_t.blend_mode[slot] = 0u;
    }
    if (g_t.clip_id && (UINT32)slot < g_t.clip_capacity) {
        if (g_t.clip_id[slot] && g_t.clip_nonzero_count) --g_t.clip_nonzero_count;
        g_t.clip_id[slot] = 0u;
    }
    if (g_t.effects && (UINT32)slot < g_t.effect_capacity) {
        memset(&g_t.effects[slot], 0, sizeof(PbeTextEffect));
    }
    if (g_text_active_tag || g_text_tags) {
        if (TextEnsureTagsLocked((UINT32)slot + 1u))
            g_text_tags[slot] = g_text_active_tag;
    }
    g_t.render_order[g_t.render_used++] = (UINT32)slot;
    ++g_t.render_count;
    if (g_t.z_nonzero_count) g_z_order_dirty = 1;
    ++g_t.count;
    if (!HashInsert(id, slot) || !LayoutAndCommit((UINT32)slot)) {
        SlotRelease((UINT32)slot);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    DirtyMark((UINT32)slot);
    return PBE_OK;
}

int Text(int32_t id, float x, float y, const wchar_t *text, const wchar_t *font,
         float size, float r, float g, float b, float a)
{
    PbeTextScene *d = &g_t;
    int32_t font_id;
    size_t len;
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!text || !FiniteF(x) || !FiniteF(y) || !FiniteF(size) || size < 0.0f ||
        !FiniteF(r) || !FiniteF(g) || !FiniteF(b) || !FiniteF(a))
        return PBE_ERR_INVALID_ARG;
    len = wcslen(text);
    if (len > UINT32_C(0x3FFFFFFF)) return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&d->lock);
    if (HashFindSlot(id) != EMPTY_SLOT) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    if (!DwEnsure() || (font_id = FontGet(font)) < 0) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_NOT_INITIALIZED;      /* sistema font non disponibile */
    }
    rc = TextCreateLocked(id, x, y, text, len, font_id, size, r, g, b, a);
    LeaveCriticalSection(&d->lock);
    if (rc == PBE_OK) Notify(PBE_NOTIFY_WAKE);
    return rc;
}

int TextRemove(int32_t id)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SlotRelease((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    (void)Notify(PBE_NOTIFY_MOTION);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextExists(int32_t id)
{
    int found;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_t.lock);
    found = HashFindSlot(id) != EMPTY_SLOT;
    LeaveCriticalSection(&g_t.lock);
    return found;
}

/* Sostituisce il contenuto: font, posizione, colore e animazioni restano. */
int TextContent(int32_t id, const wchar_t *text)
{
    int32_t slot;
    wchar_t *copy, *old, *old_counter_format = NULL;
    uint32_t old_len;
    size_t len;
    int ok;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!text) return PBE_ERR_INVALID_ARG;
    len = wcslen(text);
    if (len > UINT32_C(0x3FFFFFFF)) return PBE_ERR_INVALID_ARG;
    copy = StrNew(text, len);
    if (!copy) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        StrRelease(copy);
        return PBE_ERR_NOT_FOUND;
    }
    old = M.str[slot]; old_len = M.str_len[slot];
    M.str[slot] = copy; M.str_len[slot] = (uint32_t)len;
    ok = LayoutAndCommit((UINT32)slot);
    if (!ok) {
        M.str[slot] = old; M.str_len[slot] = old_len;
    } else {
        old_counter_format = M.counter_format[slot];
        M.counter_format[slot] = NULL;
        M.counter_value[slot] = 0;
        g_atlas_saturated = 0;
    }
    LeaveCriticalSection(&g_t.lock);
    free(old_counter_format);
    StrRelease(ok ? old : copy);
    if (!ok) return PBE_ERR_OUT_OF_MEMORY;
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Modifica immediata di x/y o dei canali colore selezionati dalla maschera. */
static int UpdateFields(int32_t id, UINT32 mask, UINT32 valid, const float *values,
                        UINT32 n, int color)
{
    int32_t slot;
    int changed = 0, fade_cancelled = 0;
    float *fields[4];
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (mask & ~valid) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < n; ++i)
        if ((mask & (1u << i)) && !FiniteF(values[i])) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (color) { fields[0] = M.r; fields[1] = M.g; fields[2] = M.b; fields[3] = NULL; }
    else       { fields[0] = M.x; fields[1] = M.y; fields[2] = fields[3] = NULL; }
    for (UINT32 i = 0; i < n; ++i) {
        if (!(mask & (1u << i))) continue;
        if (color && i == 3u) {
            changed |= TextSetAlphaLocked((UINT32)slot, values[3]);
        } else if (fields[i][slot] != values[i]) {
            fields[i][slot] = values[i];
            changed = 1;
        }
    }
    /* Un alpha esplicito sostituisce un fade in corso. */
    if (color && (mask & COLOR_A) && M.alpha_speed[slot] != 0.0f) {
        M.alpha_speed[slot] = 0.0f;
        (void)AnimSync((UINT32)slot);
        fade_cancelled = 1;
    }
    if (changed) DirtyMark((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextMove(int32_t id, UINT32 mask, float x, float y)
{
    const float v[2] = {x, y};
    return UpdateFields(id, mask, MOVE_X | MOVE_Y, v, 2, 0);
}

int TextColor(int32_t id, UINT32 mask, float r, float g, float b, float a)
{
    const float v[4] = {r, g, b, a};
    return UpdateFields(id, mask, COLOR_R | COLOR_G | COLOR_B | COLOR_A, v, 4, 1);
}

/* Formato counter: un solo placeholder letterale "{}" per un int64. */
static int CounterFormatBuild(const wchar_t *format, int64_t value,
                              wchar_t **out_text, uint32_t *out_len)
{
    const wchar_t *marker;
    wchar_t number[32];
    size_t prefix_len, number_len, suffix_len, total, chars, bytes;
    wchar_t *text;
    int written;
    if (!format || !out_text || !out_len) return -1;
    marker = wcsstr(format, L"{}");
    if (!marker || wcsstr(marker + 2, L"{}")) return -1;
    written = swprintf(number, sizeof(number) / sizeof(number[0]), L"%lld",
                       (long long)value);
    if (written < 0 || (size_t)written >= sizeof(number) / sizeof(number[0]))
        return -1;
    prefix_len = (size_t)(marker - format);
    number_len = (size_t)written;
    suffix_len = wcslen(marker + 2);
    if (!CheckedAddSize(prefix_len, number_len, &total) ||
        !CheckedAddSize(total, suffix_len, &total) || total > UINT32_MAX ||
        !CheckedAddSize(total, 1u, &chars) ||
        !CheckedMulSize(chars, sizeof(wchar_t), &bytes))
        return -1;
    (void)bytes;
    text = StrAlloc(chars);
    if (!text) return 0;
    memcpy(text, format, prefix_len * sizeof(wchar_t));
    memcpy(text + prefix_len, number, number_len * sizeof(wchar_t));
    memcpy(text + prefix_len + number_len, marker + 2,
           (suffix_len + 1u) * sizeof(wchar_t));
    *out_text = text;
    *out_len = (uint32_t)total;
    return 1;
}

int TextCounter(int32_t id, const wchar_t *format, int64_t initial_value)
{
    int32_t slot;
    wchar_t *format_copy, *text, *old_text, *old_format;
    uint32_t text_len, old_len;
    int64_t old_value;
    size_t format_len;
    int built, ok;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!format) return PBE_ERR_INVALID_ARG;
    format_len = wcslen(format);
    if (format_len > UINT32_C(0x3FFFFFFF)) return PBE_ERR_INVALID_ARG;
    built = CounterFormatBuild(format, initial_value, &text, &text_len);
    if (built < 0) return PBE_ERR_INVALID_ARG;
    if (!built) return PBE_ERR_OUT_OF_MEMORY;
    format_copy = (wchar_t *)malloc((format_len + 1u) * sizeof(wchar_t));
    if (!format_copy) { StrRelease(text); return PBE_ERR_OUT_OF_MEMORY; }
    memcpy(format_copy, format, (format_len + 1u) * sizeof(wchar_t));

    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        free(format_copy); StrRelease(text);
        return PBE_ERR_NOT_FOUND;
    }
    old_text = M.str[slot]; old_len = M.str_len[slot];
    old_format = M.counter_format[slot]; old_value = M.counter_value[slot];
    M.str[slot] = text; M.str_len[slot] = text_len;
    M.counter_format[slot] = format_copy;
    M.counter_value[slot] = initial_value;
    ok = LayoutAndCommit((UINT32)slot);
    if (!ok) {
        M.str[slot] = old_text; M.str_len[slot] = old_len;
        M.counter_format[slot] = old_format;
        M.counter_value[slot] = old_value;
    } else {
        g_atlas_saturated = 0;
    }
    LeaveCriticalSection(&g_t.lock);
    if (!ok) {
        free(format_copy); StrRelease(text);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    StrRelease(old_text); free(old_format);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextCounterAdd(int32_t id, int64_t amount)
{
    int32_t slot;
    int64_t next_value;
    wchar_t *text, *old_text;
    uint32_t text_len, old_len;
    int built, ok;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (!M.counter_format[slot]) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_INVALID_ARG;
    }
    if (amount == 0) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_OK;
    }
    if ((amount > 0 && M.counter_value[slot] > INT64_MAX - amount) ||
        (amount < 0 && M.counter_value[slot] < INT64_MIN - amount)) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_INVALID_ARG;
    }
    next_value = M.counter_value[slot] + amount;
    built = CounterFormatBuild(M.counter_format[slot], next_value, &text, &text_len);
    if (built <= 0) {
        LeaveCriticalSection(&g_t.lock);
        return built < 0 ? PBE_ERR_INVALID_ARG : PBE_ERR_OUT_OF_MEMORY;
    }
    old_text = M.str[slot]; old_len = M.str_len[slot];
    M.str[slot] = text; M.str_len[slot] = text_len;
    ok = LayoutAndCommit((UINT32)slot);
    if (!ok) {
        M.str[slot] = old_text; M.str_len[slot] = old_len;
    } else {
        M.counter_value[slot] = next_value;
        g_atlas_saturated = 0;
    }
    LeaveCriticalSection(&g_t.lock);
    if (!ok) {
        StrRelease(text);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    StrRelease(old_text);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Dimensione del font in pixel, immediata: i glifi non vengono toccati. */
int TextSize(int32_t id, float size)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(size) || size < 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = M.size[slot] != size;
    M.size[slot] = size;
    if (changed) {
        if (g_layout_opts_count) {
            TextLayoutOpt *lo = LayoutOptFindLocked(id);
            if (lo && lo->max_width_px > 0.0f)
                (void)LayoutAndCommit((UINT32)slot);
        }
        DirtyMark((UINT32)slot);
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextScale(int32_t id, float factor)
{
    int32_t slot;
    float new_size;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(factor) || !(factor > 0.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    new_size = M.size[slot] * factor;
    if (!FiniteF(new_size) || new_size < 0.0f) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_INVALID_ARG;
    }
    changed = M.size[slot] != new_size;
    M.size[slot] = new_size;
    if (changed) DirtyMark((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextRotation(int32_t id, float degrees)
{
    int32_t slot;
    float radians;
    UINT32 first, count;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(degrees)) return PBE_ERR_INVALID_ARG;
    radians = fmodf(degrees, 360.0f) * 0.01745329251994329577f;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (M.rotation[slot] == radians) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_OK;
    }
    M.rotation[slot] = radians;
    first = M.glyph_first[slot];
    count = M.glyph_count[slot];
    for (UINT32 i = 0u; i < count; ++i)
        memcpy(&g_t.glyphs[first + i].reserved, &radians, sizeof(radians));
    if (count) GlyphDirty(first, first + count);
    LeaveCriticalSection(&g_t.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextRotationBatch(const int32_t *ids, UINT32 count,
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
    EnterCriticalSection(&g_t.lock);
    for (i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot != EMPTY_SLOT) {
            float radians = fmodf(degrees[k], 360.0f) *
                            0.01745329251994329577f;
            UINT32 first = M.glyph_first[slot], glyph_count = M.glyph_count[slot];
            ++applied;
            if (M.rotation[slot] != radians) {
                M.rotation[slot] = radians;
                for (UINT32 j = 0u; j < glyph_count; ++j)
                    memcpy(&g_t.glyphs[first + j].reserved, &radians, sizeof(radians));
                if (glyph_count) GlyphDirty(first, first + glyph_count);
                changed = 1;
            }
        }
        if (++k == ndegrees) k = 0u;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return (int)applied;
}

int TextZ(int32_t id, int32_t z)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (M.z_index[slot] != z) {
        if (!M.z_index[slot] && z) ++g_t.z_nonzero_count;
        else if (M.z_index[slot] && !z) --g_t.z_nonzero_count;
        M.z_index[slot] = z;
        if (g_z_order_dirty) TextZSortLocked();
        TextZRepositionLocked((UINT32)slot);
        changed = 1;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_RENDER);
    return PBE_OK;
}

int TextZBatch(const int32_t *ids, UINT32 count,
               const int32_t *z_values, UINT32 nz)
{
    UINT32 i, k = 0u, applied = 0u;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !z_values || !nz || count > INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot != EMPTY_SLOT) {
            int32_t old_z = M.z_index[slot], new_z = z_values[k];
            ++applied;
            if (old_z != new_z) {
                if (!old_z && new_z) ++g_t.z_nonzero_count;
                else if (old_z && !new_z) --g_t.z_nonzero_count;
                M.z_index[slot] = new_z;
                changed = 1;
            }
        }
        if (++k == nz) k = 0u;
    }
    if (changed || g_z_order_dirty) TextZSortLocked();
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_RENDER);
    return (int)applied;
}

/* Alpha: 0 = invisibile, 1 = opaco. */
int TextTransparency(int32_t id, float alpha)
{
    int32_t slot;
    int changed, motion_changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!(alpha >= 0.0f && alpha <= 1.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = TextSetAlphaLocked((UINT32)slot, alpha);
    motion_changed = M.alpha_speed[slot] != 0.0f;
    M.alpha_target[slot] = alpha;
    M.alpha_speed[slot] = 0.0f;
    if (motion_changed) (void)AnimSync((UINT32)slot);
    if (changed) DirtyMark((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (motion_changed) (void)Notify(PBE_NOTIFY_MOTION);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Fade a velocita' costante (alpha al secondo). */
int TextTransparencyTo(int32_t id, float alpha, float speed)
{
    int32_t slot;
    AnimSnap old;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!(alpha >= 0.0f && alpha <= 1.0f) || !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SnapSave(&old, (UINT32)slot);
    M.alpha_target[slot] = alpha;
    M.alpha_speed[slot] = TextHiddenGetAlphaLocked(id, (UINT32)slot) == alpha ? 0.0f : speed;
    if (g_anim_ext.count && TextHiddenGetAlphaLocked(id, (UINT32)slot) != alpha)
        (void)PbeAnimExtBeginAlphaLocked(&g_anim_ext, id, TextHiddenGetAlphaLocked(id, (UINT32)slot), alpha, speed);
    changed = M.alpha_speed[slot] != old.alpha_speed || old.alpha_target != alpha;
    return MotionCommit(id, (UINT32)slot, &old, changed);
}

/* Velocita' costante in px/s sugli assi selezionati; MOVE_*_ONLY azzera l'altro. */
int TextMoving(int32_t id, UINT32 mask, float speed)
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
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SnapSave(&old, (UINT32)slot);
    base_vx = M.path_mode[slot] == PATH_NONE ? old.vx : 0.0f;
    base_vy = M.path_mode[slot] == PATH_NONE ? old.vy : 0.0f;
    M.path_mode[slot] = PATH_NONE;           /* Moving prende il controllo */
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

/* Ferma solo gli assi selezionati; l'altro asse continua. */
int TextStop(int32_t id, UINT32 mask)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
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
    (void)AnimSync((UINT32)slot);            /* in rimozione non alloca */
    LeaveCriticalSection(&g_t.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int TextMovingStop(int32_t id, UINT32 mask)
{
    return TextStop(id, mask);
}

static int TextPathSet(int32_t id, int32_t target_id, UINT32 mask, float speed,
                       uint8_t mode)
{
    int32_t slot, target_slot;
    int ax, ay, only;
    AnimSnap old;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (id == target_id || !MoveMaskAxes(mask, &ax, &ay, &only) ||
        !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    target_slot = HashFindSlot(target_id);
    if (slot == EMPTY_SLOT || target_slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SnapSave(&old, (UINT32)slot);
    M.path_mode[slot] = mode;
    M.path_target_id[slot] = mode == PATH_FOLLOW ? target_id : 0;
    M.path_x[slot] = M.x[target_slot];       /* GoTo: posizione fotografata */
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

int TextGoTo(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return TextPathSet(id, target_id, mask, speed, PATH_GOTO);
}

int TextFollow(int32_t id, int32_t target_id, UINT32 mask, float speed)
{
    return TextPathSet(id, target_id, mask, speed, PATH_FOLLOW);
}

int TextPathStop(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = M.path_mode[slot] != PATH_NONE || M.vx[slot] != 0.0f || M.vy[slot] != 0.0f;
    M.path_mode[slot] = PATH_NONE;
    M.path_target_id[slot] = 0; M.path_speed[slot] = 0.0f; M.path_mask[slot] = 0u;
    M.vx[slot] = M.vy[slot] = 0.0f;
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

int TextRandomMove(int32_t id, UINT32 mask, float speed)
{
    int32_t slot;
    int ax, ay, only;
    float vx = 0.0f, vy = 0.0f;
    uint32_t dir;
    AnimSnap old;
    const float k = 0.70710678118f;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!MoveMaskAxes(mask, &ax, &ay, &only) || !(speed > 0.0f && speed <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    dir = RandomNext();
    if (ax && ay && !only) {                  /* X|Y: otto direzioni */
        switch (dir & 7u) {
            case 0u: vx = -speed; break;
            case 1u: vx = speed; break;
            case 2u: vy = -speed; break;
            case 3u: vy = speed; break;
            case 4u: vx = -speed * k; vy = -speed * k; break;
            case 5u: vx = speed * k;  vy = -speed * k; break;
            case 6u: vx = -speed * k; vy = speed * k; break;
            default: vx = speed * k;  vy = speed * k; break;
        }
    } else if (ax && ay) {                    /* *_ONLY: quattro cardinali */
        switch (dir & 3u) {
            case 0u: vx = -speed; break;
            case 1u: vx = speed; break;
            case 2u: vy = -speed; break;
            default: vy = speed; break;
        }
    } else if (ax) vx = (dir & 1u) ? speed : -speed;
    else vy = (dir & 1u) ? speed : -speed;
    SnapSave(&old, (UINT32)slot);
    M.path_mode[slot] = PATH_NONE;
    M.path_target_id[slot] = 0; M.path_speed[slot] = 0.0f; M.path_mask[slot] = 0u;
    M.vx[slot] = vx; M.vy[slot] = vy;
    return MotionCommit(id, (UINT32)slot, &old, 1);
}

/* Ridimensionamento continuo: unita' di dimensione al secondo, + ingrandisce,
   - rimpicciolisce; si ferma da solo a 0. */
int TextSizing(int32_t id, float speed)
{
    int32_t slot;
    AnimSnap old;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!(speed <= FLT_MAX && speed >= -FLT_MAX)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    SnapSave(&old, (UINT32)slot);
    changed = old.ssz != speed;
    M.ssz[slot] = speed;
    return MotionCommit(id, (UINT32)slot, &old, changed && speed != 0.0f);
}

int TextSizingStop(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    changed = M.ssz[slot] != 0.0f;
    M.ssz[slot] = 0.0f;
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (changed) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

/* Cambio colore ciclico: "colors" = count colori RGBA piatti (4 float).
   L'array viene copiato; il primo colore e' applicato subito. */
int TextColoring(int32_t id, float interval, const float *colors, UINT32 count)
{
    int32_t slot;
    float *copy = NULL;
    size_t bytes;
    int ok;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!colors || !count || !(interval > 0.0f && interval <= FLT_MAX) ||
        !CheckedMulSize((size_t)count, 4u * sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    for (size_t i = 0, nfloats = (size_t)count * 4u; i < nfloats; ++i)
        if (!FiniteF(colors[i])) return PBE_ERR_INVALID_ARG;
    if (count > 1u) {
        copy = (float *)malloc(bytes);
        if (!copy) return PBE_ERR_OUT_OF_MEMORY;
        memcpy(copy, colors, bytes);
    }
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        free(copy);
        return PBE_ERR_NOT_FOUND;
    }
    ColoringClear((UINT32)slot);
    M.r[slot] = colors[0]; M.g[slot] = colors[1];
    M.b[slot] = colors[2];
    (void)TextSetAlphaLocked((UINT32)slot, colors[3]);
    DirtyMark((UINT32)slot);
    if (copy) {
        M.col_data[slot] = copy;
        M.col_count[slot] = count;
        M.col_interval[slot] = interval;
    }
    ok = AnimSync((UINT32)slot);
    if (!ok) ColoringClear((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (!ok) return PBE_ERR_OUT_OF_MEMORY;
    if (!Notify(PBE_NOTIFY_MOTION)) {
        EnterCriticalSection(&g_t.lock);
        slot = HashFindSlot(id);
        if (slot != EMPTY_SLOT) { ColoringClear((UINT32)slot); (void)AnimSync((UINT32)slot); }
        LeaveCriticalSection(&g_t.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextColoringStop(int32_t id)
{
    int32_t slot;
    int was;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    was = M.col_data[slot] != NULL;
    ColoringClear((UINT32)slot);
    (void)AnimSync((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    if (was) (void)Notify(PBE_NOTIFY_MOTION);
    return PBE_OK;
}

/* Versioni batch di tutte le funzioni Text (stessa unita' di compilazione). */
#include "pbe_text_batch.inc"

static void TextSlotBounds(UINT32 slot, float *x, float *y, float *w, float *h);

int PbeTextSnapshotBatch(const int32_t *ids, UINT32 count,
                         float *xywh, uint8_t *state)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !xywh || !state)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (UINT32 i = 0; i < count; ++i) {
        const int32_t slot = HashFindSlot(ids[i]);
        float x = 0.0f, y = 0.0f, w = 0.0f, h = 0.0f;
        state[i] = 0u;
        if (slot != EMPTY_SLOT) {
            TextSlotBounds((UINT32)slot, &x, &y, &w, &h);
            /* bit 1 = visibile, come Rect e Sprite: TextHide azzera solo l'alpha. */
            state[i] = M.hidden[slot] ? 1u : 3u;
        }
        xywh[i * 4u] = x;
        xywh[i * 4u + 1u] = y;
        xywh[i * 4u + 2u] = w;
        xywh[i * 4u + 3u] = h;
    }
    LeaveCriticalSection(&g_t.lock);
    return (int)count;
}

int PbeTextSnapshotRotationBatch(const int32_t *ids, UINT32 count, float *rotation)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !rotation)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (UINT32 i = 0u; i < count; ++i) {
        const int32_t slot = HashFindSlot(ids[i]);
        rotation[i] = slot == EMPTY_SLOT ? 0.0f : M.rotation[slot];
    }
    LeaveCriticalSection(&g_t.lock);
    return (int)count;
}

static float TextBilerpAtlasLocked(UINT32 ax, UINT32 ay, UINT32 cw, UINT32 ch,
                                   float px, float py)
{
    float fx = px - 0.5f;
    float fy = py - 0.5f;
    const float max_x = (float)(ax + cw - 1u);
    const float max_y = (float)(ay + ch - 1u);
    if (fx < (float)ax) fx = (float)ax;
    if (fy < (float)ay) fy = (float)ay;
    if (fx > max_x) fx = max_x;
    if (fy > max_y) fy = max_y;
    const UINT32 x0 = (UINT32)fx;
    const UINT32 y0 = (UINT32)fy;
    const UINT32 x1 = x0 + 1u < ax + cw ? x0 + 1u : x0;
    const UINT32 y1 = y0 + 1u < ay + ch ? y0 + 1u : y0;
    const float tx = fx - (float)x0;
    const float ty = fy - (float)y0;
    const float a00 = (float)g_t.atlas[(size_t)y0 * g_t.atlas_w + x0];
    const float a10 = (float)g_t.atlas[(size_t)y0 * g_t.atlas_w + x1];
    const float a01 = (float)g_t.atlas[(size_t)y1 * g_t.atlas_w + x0];
    const float a11 = (float)g_t.atlas[(size_t)y1 * g_t.atlas_w + x1];
    const float r0 = a00 + (a10 - a00) * tx;
    const float r1 = a01 + (a11 - a01) * tx;
    return (r0 + (r1 - r0) * ty) * (1.0f / 255.0f);
}

static float TextSdfAlphaAtLocked(UINT32 ax, UINT32 ay, UINT32 cw, UINT32 ch,
                                  float px, float py, float size, float slot_alpha)
{
    const float d = TextBilerpAtlasLocked(ax, ay, cw, ch, px, py);
    const float w = fmaxf(0.0001f, (TEXT_RASTER_EM / size) / TEXT_SDF_RADIUS);
    const float edge0 = (1.0f - TEXT_SDF_CUTOFF) - w;
    const float edge1 = (1.0f - TEXT_SDF_CUTOFF) + w;
    float t = (d - edge0) / (edge1 - edge0);
    if (t < 0.0f) t = 0.0f;
    else if (t > 1.0f) t = 1.0f;
    const float cov = t * t * (3.0f - 2.0f * t);
    return cov * slot_alpha * 255.0f;
}

static int TextSlotLiveTransformLocked(int32_t id, UINT32 slot, float *pivot_x,
                                       float *pivot_y, float *cs, float *sn)
{
    const UINT32 first = M.glyph_first[slot];
    const UINT32 n = M.glyph_count[slot];
    (void)id;
    if (M.hidden[slot]) return 0;
    if (M.size[slot] <= 0.0f || M.a[slot] <= 0.0f || !g_t.atlas) return 0;
    for (UINT32 j = 0u; j < n; ++j) {
        const PbeTextGlyph *g = &g_t.glyphs[first + j];
        if (g->slot & PBE_TEXT_GLYPH_DEAD) continue;
        *pivot_x = M.x[slot] + g->pivot_x * M.size[slot];
        *pivot_y = M.y[slot] + g->pivot_y * M.size[slot];
        const float rot = M.rotation[slot];
        *cs = cosf(rot);
        *sn = sinf(rot);
        return 1;
    }
    return 0;
}

int PbeTextAlphaHit(int32_t id, float x, float y, UINT32 threshold)
{
    int hit = 0;
    int32_t slot;
    float px_piv, py_piv, cs, sn;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!threshold || threshold > 255u || !isfinite(x) || !isfinite(y))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT &&
        TextSlotLiveTransformLocked(id, (UINT32)slot, &px_piv, &py_piv, &cs, &sn) &&
        M.a[slot] * 255.0f >= (float)threshold) {
        const float size = M.size[slot];
        const float dx = x - px_piv, dy = y - py_piv;
        const float ux = px_piv + dx * cs + dy * sn;
        const float uy = py_piv - dx * sn + dy * cs;
        const float ex = (ux - M.x[slot]) / size;
        const float ey = (uy - M.y[slot]) / size;
        const UINT32 first = M.glyph_first[slot];
        const UINT32 n = M.glyph_count[slot];
        for (UINT32 j = 0u; j < n; ++j) {
            const PbeTextGlyph *g = &g_t.glyphs[first + j];
            if (g->slot & PBE_TEXT_GLYPH_DEAD) continue;
            if (g->gw <= 0.0f || g->gh <= 0.0f) continue;
            if (ex < g->ox || ex > g->ox + g->gw || ey < g->oy || ey > g->oy + g->gh)
                continue;
            const UINT32 ax = g->uv0 & 0xFFFFu, ay = g->uv0 >> 16;
            const UINT32 bx = g->uv1 & 0xFFFFu, by = g->uv1 >> 16;
            if (bx <= ax || by <= ay || bx > g_t.atlas_w || by > g_t.atlas_h) continue;
            const UINT32 cw = bx - ax, ch = by - ay;
            const float tx = (float)ax + ((ex - g->ox) / g->gw) * (float)cw;
            const float ty = (float)ay + ((ey - g->oy) / g->gh) * (float)ch;
            if (TextSdfAlphaAtLocked(ax, ay, cw, ch, tx, ty, size, M.a[slot]) >= (float)threshold) {
                hit = 1;
                break;
            }
        }
    }
    LeaveCriticalSection(&g_t.lock);
    return hit;
}

/* Sutherland-Hodgman clip uses shared PbeClipPolyToBox (pbe_clip.inc). */

int PbeTextIntersectsTriangles(int32_t id, UINT32 threshold,
                               const float *tri_xy, UINT32 tri_count)
{
    int hit = 0;
    int32_t slot;
    float px_piv, py_piv, cs, sn;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!threshold || threshold > 255u || (tri_count && !tri_xy))
        return PBE_ERR_INVALID_ARG;
    if (!tri_count) return 0;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT &&
        TextSlotLiveTransformLocked(id, (UINT32)slot, &px_piv, &py_piv, &cs, &sn) &&
        M.a[slot] * 255.0f >= (float)threshold) {
        const float size = M.size[slot];
        const float tx0 = M.x[slot], ty0 = M.y[slot];
        const UINT32 first = M.glyph_first[slot];
        const UINT32 n = M.glyph_count[slot];
        float bx, by, bw, bh;
        TextSlotBounds((UINT32)slot, &bx, &by, &bw, &bh);
        const float em_min_x = (bx - tx0) / size;
        const float em_min_y = (by - ty0) / size;
        const float em_max_x = em_min_x + bw / size;
        const float em_max_y = em_min_y + bh / size;

        for (UINT32 t = 0u; t < tri_count && !hit; ++t) {
            const float *src = tri_xy + (size_t)t * 6u;
            float em_tri[6];
            float tmin_x = FLT_MAX, tmin_y = FLT_MAX;
            float tmax_x = -FLT_MAX, tmax_y = -FLT_MAX;
            for (int k = 0; k < 3; ++k) {
                const float dx = src[2 * k] - px_piv;
                const float dy = src[2 * k + 1] - py_piv;
                const float ux = px_piv + dx * cs + dy * sn;
                const float uy = py_piv - dx * sn + dy * cs;
                const float ex = (ux - tx0) / size;
                const float ey = (uy - ty0) / size;
                em_tri[2 * k] = ex;
                em_tri[2 * k + 1] = ey;
                if (ex < tmin_x) tmin_x = ex;
                if (ey < tmin_y) tmin_y = ey;
                if (ex > tmax_x) tmax_x = ex;
                if (ey > tmax_y) tmax_y = ey;
            }
            if (tmax_x < em_min_x || tmin_x > em_max_x ||
                tmax_y < em_min_y || tmin_y > em_max_y)
                continue;

            for (UINT32 j = 0u; j < n && !hit; ++j) {
                const PbeTextGlyph *g = &g_t.glyphs[first + j];
                if (g->slot & PBE_TEXT_GLYPH_DEAD) continue;
                if (g->gw <= 0.0f || g->gh <= 0.0f) continue;
                if (tmax_x < g->ox || tmin_x > g->ox + g->gw ||
                    tmax_y < g->oy || tmin_y > g->oy + g->gh)
                    continue;
                const UINT32 ax = g->uv0 & 0xFFFFu, ay = g->uv0 >> 16;
                const UINT32 gx1 = g->uv1 & 0xFFFFu, gy1 = g->uv1 >> 16;
                if (gx1 <= ax || gy1 <= ay || gx1 > g_t.atlas_w || gy1 > g_t.atlas_h)
                    continue;
                const UINT32 cw = gx1 - ax, ch = gy1 - ay;
                float atl_tri[6];
                float amin_x = FLT_MAX, amin_y = FLT_MAX;
                float amax_x = -FLT_MAX, amax_y = -FLT_MAX;
                for (int k = 0; k < 3; ++k) {
                    const float px = (float)ax + ((em_tri[2 * k] - g->ox) / g->gw) * (float)cw;
                    const float py = (float)ay + ((em_tri[2 * k + 1] - g->oy) / g->gh) * (float)ch;
                    atl_tri[2 * k] = px;
                    atl_tri[2 * k + 1] = py;
                    if (px < amin_x) amin_x = px;
                    if (py < amin_y) amin_y = py;
                    if (px > amax_x) amax_x = px;
                    if (py > amax_y) amax_y = py;
                }
                int ix0 = (int)floorf(amin_x), iy0 = (int)floorf(amin_y);
                int ix1 = (int)floorf(amax_x), iy1 = (int)floorf(amax_y);
                if (ix0 < (int)ax) ix0 = (int)ax;
                if (iy0 < (int)ay) iy0 = (int)ay;
                if (ix1 >= (int)gx1) ix1 = (int)gx1 - 1;
                if (iy1 >= (int)gy1) iy1 = (int)gy1 - 1;
                for (int iy = iy0; iy <= iy1 && !hit; ++iy) {
                    for (int ix = ix0; ix <= ix1 && !hit; ++ix) {
                        float poly[16];
                        const int nv = PbeClipPolyToBox(
                            atl_tri, 3, (float)ix, (float)iy,
                            (float)(ix + 1), (float)(iy + 1), poly, 8);
                        if (nv < 3) continue;
                        float cx_p = 0.0f, cy_p = 0.0f;
                        for (int v = 0; v < nv; ++v) {
                            cx_p += poly[2 * v];
                            cy_p += poly[2 * v + 1];
                            if (TextSdfAlphaAtLocked(ax, ay, cw, ch,
                                    poly[2 * v], poly[2 * v + 1], size, M.a[slot]) >= (float)threshold) {
                                hit = 1;
                                break;
                            }
                        }
                        if (!hit) {
                            cx_p /= (float)nv;
                            cy_p /= (float)nv;
                            if (TextSdfAlphaAtLocked(ax, ay, cw, ch,
                                    cx_p, cy_p, size, M.a[slot]) >= (float)threshold)
                                hit = 1;
                        }
                    }
                }
            }
        }
    }
    LeaveCriticalSection(&g_t.lock);
    return hit;
}

static void TextSlotBounds(UINT32 slot, float *x, float *y, float *w, float *h)
{
    const UINT32 first = M.glyph_first[slot];
    const UINT32 glyph_count = M.glyph_count[slot];
    float min_x = FLT_MAX, min_y = FLT_MAX;
    float max_x = -FLT_MAX, max_y = -FLT_MAX;
    *x = M.x[slot];
    *y = M.y[slot];
    *w = 0.0f;
    *h = 0.0f;
    for (UINT32 j = 0; j < glyph_count; ++j) {
        const PbeTextGlyph *glyph = &g_t.glyphs[first + j];
        const float gx0 = glyph->ox;
        const float gy0 = glyph->oy;
        const float gx1 = gx0 + glyph->gw;
        const float gy1 = gy0 + glyph->gh;
        if (glyph->slot & PBE_TEXT_GLYPH_DEAD) continue;
        if (gx0 < min_x) min_x = gx0;
        if (gy0 < min_y) min_y = gy0;
        if (gx1 > max_x) max_x = gx1;
        if (gy1 > max_y) max_y = gy1;
    }
    if (min_x != FLT_MAX) {
        const float size = M.size[slot];
        *x += min_x * size;
        *y += min_y * size;
        *w = (max_x - min_x) * size;
        *h = (max_y - min_y) * size;
    }
}

static int TextSlotHitPointLocked(UINT32 slot, int x, int y)
{
    float left, top, width, height;
    float px = (float)x, py = (float)y;
    if (M.hidden[slot]) return 0;
    TextSlotBounds(slot, &left, &top, &width, &height);
    if (width <= 0.0f || height <= 0.0f) return 0;
    if (M.rotation[slot] != 0.0f) {
        const float px_piv = left + 0.5f * width;
        const float py_piv = top + 0.5f * height;
        const float rot = M.rotation[slot];
        const float cs = cosf(rot), sn = sinf(rot);
        const float dx = px - px_piv, dy = py - py_piv;
        px = px_piv + dx * cs + dy * sn;
        py = py_piv - dx * sn + dy * cs;
    }
    return px >= left && px < left + width &&
           py >= top && py < top + height;
}

int TextHitTest(int32_t id, int x, int y)
{
    int hit = 0;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_t.lock);
    {
        const int32_t slot = HashFindSlot(id);
        if (slot != EMPTY_SLOT)
            hit = TextSlotHitPointLocked((UINT32)slot, x, y);
    }
    LeaveCriticalSection(&g_t.lock);
    return hit;
}

static void TextSlotWorldBounds(UINT32 slot, float *x, float *y, float *w, float *h)
{
    const float size = M.size[slot];
    const float rot = M.rotation[slot];
    if (size <= 0.0f) {
        *x = M.x[slot];
        *y = M.y[slot];
        *w = 0.0f;
        *h = 0.0f;
        return;
    }
    if (rot == 0.0f) {
        TextSlotBounds(slot, x, y, w, h);
        return;
    }
    const UINT32 first = M.glyph_first[slot];
    const UINT32 glyph_count = M.glyph_count[slot];
    const float cs = cosf(rot), sn = sinf(rot);
    const float acs = fabsf(cs), asn = fabsf(sn);
    float min_rx = FLT_MAX, min_ry = FLT_MAX;
    float max_rx = -FLT_MAX, max_ry = -FLT_MAX;
    float piv_x = 0.0f, piv_y = 0.0f;
    for (UINT32 j = 0u; j < glyph_count; ++j) {
        const PbeTextGlyph *g = &g_t.glyphs[first + j];
        if (g->slot & PBE_TEXT_GLYPH_DEAD) continue;
        if (min_rx == FLT_MAX) {
            piv_x = g->pivot_x;
            piv_y = g->pivot_y;
        }
        const float cx = g->ox + 0.5f * g->gw - g->pivot_x;
        const float cy = g->oy + 0.5f * g->gh - g->pivot_y;
        const float rx = cx * cs - cy * sn;
        const float ry = cx * sn + cy * cs;
        const float ehx = 0.5f * g->gw * acs + 0.5f * g->gh * asn;
        const float ehy = 0.5f * g->gw * asn + 0.5f * g->gh * acs;
        if (rx - ehx < min_rx) min_rx = rx - ehx;
        if (ry - ehy < min_ry) min_ry = ry - ehy;
        if (rx + ehx > max_rx) max_rx = rx + ehx;
        if (ry + ehy > max_ry) max_ry = ry + ehy;
    }
    if (min_rx == FLT_MAX) {
        *x = M.x[slot];
        *y = M.y[slot];
        *w = 0.0f;
        *h = 0.0f;
        return;
    }
    *x = M.x[slot] + (piv_x + min_rx) * size;
    *y = M.y[slot] + (piv_y + min_ry) * size;
    *w = (max_rx - min_rx) * size;
    *h = (max_ry - min_ry) * size;
}

int TextBounds(int32_t id, float *x, float *y, float *w, float *h)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!x || !y || !w || !h) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_NOT_FOUND;
    }
    TextSlotWorldBounds((UINT32)slot, x, y, w, h);
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
}

int TextHitTestBatch(const int32_t *ids, UINT32 count, const int32_t *xy,
                     UINT32 nvalues, uint8_t *out)
{
    size_t point_values;
    UINT32 k = 0u;
    int hits = 0;
    BATCH_PROLOGUE(ids, count);
    if (!xy || !out || !BGroups(nvalues, 2u, &point_values))
        return PBE_ERR_INVALID_ARG;
    (void)point_values;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        const int32_t slot = g_bslots[i];
        uint8_t hit = 0u;
        if (slot != EMPTY_SLOT)
            hit = (uint8_t)TextSlotHitPointLocked((UINT32)slot, xy[k * 2u], xy[k * 2u + 1u]);
        out[i] = hit;
        hits += hit;
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    return hits;
}


/* ------------------------------------------------------------------------- */
/* Collisioni Text: stesse funzioni, argomenti e semantica di Rect e Sprite.  */
/* La hitbox di un testo e' il riquadro dei glifi visibili (TextSlotBounds).  */
/* Una hitbox senza debug viene resa trasparente (alpha 0) e ripristinata da  */
/* Stop, come Rect/Sprite la nascondono.                                      */
/* ------------------------------------------------------------------------- */
typedef struct ColSaved { float r, g, b, a; } ColSaved;

#define COL_SCENE_LOCK()   EnterCriticalSection(&g_t.lock)
#define COL_SCENE_UNLOCK() LeaveCriticalSection(&g_t.lock)
#define COL_ATTACHED()     IsAttached()

static int32_t ColHostFind(int32_t id) { return HashFindSlot(id); }

static void ColHostBounds(UINT32 slot, float b[4])
{
    TextSlotBounds(slot, &b[0], &b[1], &b[2], &b[3]);
}

static void ColHostShift(UINT32 slot, float dx, float dy)
{
    M.x[slot] += dx;
    M.y[slot] += dy;
    DirtyMark(slot);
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

static void ColHostSave(UINT32 slot, ColSaved *s)
{
    s->r = M.r[slot]; s->g = M.g[slot]; s->b = M.b[slot];
    s->a = TextHiddenGetAlphaLocked(M.ids[slot], slot);
}

static int TextSetColorSlot(UINT32 slot, float r, float g, float b, float a)
{
    int ch = 0;
    if (M.r[slot] != r || M.g[slot] != g || M.b[slot] != b) {
        M.r[slot] = r; M.g[slot] = g; M.b[slot] = b;
        ch = 1;
    }
    ch |= TextSetAlphaLocked(slot, a);
    if (ch) DirtyMark(slot);
    return ch;
}

static int ColHostApply(UINT32 slot, int debug, const float rgba[4])
{
    if (!debug) {
        if (M.hidden[slot]) return 0;
        if (M.a[slot] == 0.0f) return 0;
        M.a[slot] = 0.0f;
        DirtyMark(slot);
        return 1;
    }
    return TextSetColorSlot(slot, rgba[0], rgba[1], rgba[2], rgba[3]);
}

static int ColHostRestore(UINT32 slot, const ColSaved *s)
{
    return TextSetColorSlot(slot, s->r, s->g, s->b, s->a);
}

static void ColHostWake(void) { (void)Notify(PBE_NOTIFY_WAKE); }

#include "pbe_collide.inc"

void PbeTextSetWindow(HWND window)
{
    InterlockedExchangePointer((PVOID volatile *)&g_col_window, window);
}

/* Chiamata dal renderer prima di ogni frame: copre gli spostamenti diretti. */
void PbeTextColliderStep(void) { ColCheck(); }

int TextCollider(int32_t id, int32_t collider_id, UINT32 debug,
                 float r, float g, float b, float a, ColPairFn callback)
{ return ColPairOne(id, collider_id, debug, r, g, b, a, callback, 0u); }

int TextColliderStatic(int32_t id, int32_t collider_id, UINT32 debug,
                       float r, float g, float b, float a, ColPairFn callback)
{ return ColPairOne(id, collider_id, debug, r, g, b, a, callback, 1u); }

int TextColliderStop(int32_t id, int32_t collider_id)
{
    int rc = ColPairStopBatch(&id, &collider_id, 1u);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}

int TextWindowCollider(int32_t id, HWND window, ColWindowFn callback)
{
    int rc = ColWindowBatch(&id, 1u, window, callback, NULL);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}

int TextWindowColliderStop(int32_t id)
{
    int rc = ColWindowStopBatch(&id, 1u);
    return rc < 0 ? rc : (rc ? PBE_OK : PBE_ERR_NOT_FOUND);
}

int TextWindowEdgeContact(int32_t id) { return ColBoundsOne(id, 0); }
int TextWindowOutOfBounds(int32_t id) { return ColBoundsOne(id, 1); }

int TextColliderBatch(const int32_t *ids, const int32_t *collider_ids, UINT32 count,
                      UINT32 debug, float r, float g, float b, float a, ColPairFn callback, uint8_t *applied)
{ return ColPairBatch(ids, collider_ids, count, debug, r, g, b, a, callback, 0u, applied); }

int TextColliderStaticBatch(const int32_t *ids, const int32_t *collider_ids, UINT32 count,
                            UINT32 debug, float r, float g, float b, float a, ColPairFn callback, uint8_t *applied)
{ return ColPairBatch(ids, collider_ids, count, debug, r, g, b, a, callback, 1u, applied); }

int TextColliderStopBatch(const int32_t *ids, const int32_t *collider_ids, UINT32 count)
{ return ColPairStopBatch(ids, collider_ids, count); }

int TextWindowColliderBatch(const int32_t *ids, UINT32 count, HWND window, ColWindowFn callback,
                      uint8_t *applied)
{ return ColWindowBatch(ids, count, window, callback, applied); }

int TextCollisionMask(int32_t id, uint32_t layer, uint32_t mask)
{ return ColMaskSetOne(id, layer, mask); }
int TextCollisionMaskBatch(const int32_t *ids, uint32_t count, const uint32_t *layers, const uint32_t *masks)
{ return ColMaskSetBatch(ids, count, layers, masks); }
int TextGetCollisionMask(int32_t id, uint32_t *out_layer, uint32_t *out_mask)
{ return ColMaskGetOne(id, out_layer, out_mask); }

int TextWindowColliderStopBatch(const int32_t *ids, UINT32 count)
{ return ColWindowStopBatch(ids, count); }

int TextWindowEdgeContactBatch(const int32_t *ids, UINT32 count, int32_t *out)
{ return ColBoundsBatch(ids, count, out, 0); }

int TextWindowOutOfBoundsBatch(const int32_t *ids, UINT32 count, int32_t *out)
{ return ColBoundsBatch(ids, count, out, 1); }

/* ------------------------------------------------------------------------- */
/* Corsia MAX XYFast (come RectDataBatchRangeXYFast / SpriteDataBatchRangeXYFast):
   scena densa, ID consecutivi da first_id, nessun movimento ne' collider.
   X[] e Y[] separati vengono copiati a blocchi; i colori RGBA (float) sono una
   palette ciclica di nrgba voci. Un solo flag di record sporchi.            */
/* ------------------------------------------------------------------------- */
int TextDataBatchRangeXYFast(int32_t first_id, UINT32 count,
                             const float *x, const float *y,
                             const float *rgba, UINT32 nrgba)
{
    int64_t first_slot;
    size_t bytes;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !x || !y || !rgba || !nrgba || nrgba > UINT32_MAX / 4u)
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    first_slot = (int64_t)first_id - g_direct_base;
    if (!g_direct || g_t.moving_count ||
        InterlockedCompareExchange(&g_col_active, 0, 0) ||
        g_t.used != g_t.count || first_slot != 0 || count != g_t.used) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_INVALID_ARG;
    }
    bytes = (size_t)count * sizeof(float);
    memcpy(M.x, x, bytes);
    memcpy(M.y, y, bytes);
    if (!g_hidden_count) {
        for (UINT32 i = 0, k = 0; i < count; ++i) {
            const float *c = rgba + (size_t)k * 4u;
            M.r[i] = c[0]; M.g[i] = c[1]; M.b[i] = c[2]; M.a[i] = c[3];
            if (++k == nrgba) k = 0;
        }
    } else {
        for (UINT32 i = 0, k = 0; i < count; ++i) {
            const float *c = rgba + (size_t)k * 4u;
            M.r[i] = c[0]; M.g[i] = c[1]; M.b[i] = c[2];
            (void)TextSetAlphaLocked(i, c[3]);
            if (++k == nrgba) k = 0;
        }
    }
    g_t.record_full_dirty = 1;
    LeaveCriticalSection(&g_t.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return (int)count;
}

/* ------------------------------------------------------------------------- */
/* Hide / Show (come Sprite e Rect). Un testo nascosto conserva posizione,    */
/* animazioni e collisioni; il suo alpha viene salvato e azzerato e Show lo   */
/* ripristina. Tabella id -> alpha liberata da Show, da Remove e alla chiusura.*/
/* ------------------------------------------------------------------------- */

static int TextHiddenFind(int32_t id)
{
    UINT32 mask, h;
    if (!g_hid_cap) return -1;
    mask = g_hid_cap - 1u;
    for (h = ColHash(id) & mask; g_hid_idx[h].used; h = (h + 1u) & mask)
        if (g_hid_idx[h].key == id) return (int)g_hid_idx[h].index;
    return -1;
}

static int TextHiddenIdxGrow(void)
{
    UINT32 cap = g_hid_cap ? g_hid_cap * 2u : 64u, mask;
    HidEnt *next;
    if (g_hid_cap > UINT32_MAX / 4u) return 0;
    next = (HidEnt *)calloc(cap, sizeof(HidEnt));
    if (!next) return 0;
    mask = cap - 1u;
    for (UINT32 i = 0; i < g_hid_cap; ++i) {
        UINT32 h;
        if (!g_hid_idx[i].used) continue;
        for (h = ColHash(g_hid_idx[i].key) & mask; next[h].used; h = (h + 1u) & mask) {}
        next[h] = g_hid_idx[i];
    }
    free(g_hid_idx);
    g_hid_idx = next;
    g_hid_cap = cap;
    return 1;
}

static int TextHiddenIdxSet(int32_t id, UINT32 index)
{
    UINT32 mask, h;
    if (!g_hid_cap || (g_hid_n + 1u) * 2u > g_hid_cap)
        if (!TextHiddenIdxGrow()) return 0;
    mask = g_hid_cap - 1u;
    for (h = ColHash(id) & mask; g_hid_idx[h].used; h = (h + 1u) & mask)
        if (g_hid_idx[h].key == id) { g_hid_idx[h].index = index; return 1; }
    g_hid_idx[h].key = id; g_hid_idx[h].index = index; g_hid_idx[h].used = 1u;
    ++g_hid_n;
    return 1;
}

static void TextHiddenIdxDel(int32_t id)
{
    UINT32 mask, h, hole, j;
    if (!g_hid_cap) return;
    mask = g_hid_cap - 1u;
    for (h = ColHash(id) & mask; g_hid_idx[h].used; h = (h + 1u) & mask)
        if (g_hid_idx[h].key == id) goto found;
    return;
found:
    hole = h;
    for (j = (hole + 1u) & mask; g_hid_idx[j].used; j = (j + 1u) & mask) {
        UINT32 home = ColHash(g_hid_idx[j].key) & mask;
        if (((j - home) & mask) >= ((j - hole) & mask)) {
            g_hid_idx[hole] = g_hid_idx[j];
            hole = j;
        }
    }
    memset(&g_hid_idx[hole], 0, sizeof(HidEnt));
    --g_hid_n;
}

/* Toglie la voce `index` (swap con l'ultima) e aggiorna l'indice. */
static void TextHiddenRemoveAt(int index)
{
    TextHiddenIdxDel(g_hidden[index].id);
    --g_hidden_count;
    if ((UINT32)index != g_hidden_count) {
        g_hidden[index] = g_hidden[g_hidden_count];
        (void)TextHiddenIdxSet(g_hidden[index].id, (UINT32)index);   /* voce esistente */
    }
}

void TextHiddenFreeAll(void)
{
    free(g_hidden);
    g_hidden = NULL;
    g_hidden_count = g_hidden_cap = 0u;
    free(g_hid_idx);
    g_hid_idx = NULL;
    g_hid_cap = g_hid_n = 0u;
}

static float TextHiddenGetAlphaLocked(int32_t id, UINT32 slot)
{
    int index;
    if (!M.hidden[slot]) return M.a[slot];
    index = TextHiddenFind(id);
    return index >= 0 ? g_hidden[index].alpha : M.a[slot];
}

static int TextSetAlphaLocked(UINT32 slot, float alpha)
{
    if (M.hidden[slot]) {
        int index = TextHiddenFind(M.ids[slot]);
        if (index >= 0) g_hidden[index].alpha = alpha;
        if (M.a[slot] != 0.0f) {
            M.a[slot] = 0.0f;
            return 1;
        }
        return 0;
    }
    if (M.a[slot] != alpha) {
        M.a[slot] = alpha;
        return 1;
    }
    return 0;
}

/* Nasconde lo slot (lock acquisito). Ritorna 1 se cambiato, 0 se gia' nascosto,
   -1 se la memoria e' esaurita. */
static int TextHideSlotLocked(int32_t id, int32_t slot)
{
    if (M.hidden[slot]) return 0;
    if (g_hidden_count == g_hidden_cap) {
        UINT32 cap = g_hidden_cap ? g_hidden_cap * 2u : 16u;
        TextHidden *next = (TextHidden *)realloc(g_hidden, (size_t)cap * sizeof(*next));
        if (!next) return -1;
        g_hidden = next; g_hidden_cap = cap;
    }
    if (!TextHiddenIdxSet(id, g_hidden_count)) return -1;
    g_hidden[g_hidden_count].id = id;
    g_hidden[g_hidden_count].alpha = M.a[slot];
    ++g_hidden_count;
    M.hidden[slot] = 1u;
    M.a[slot] = 0.0f;
    DirtyMark((UINT32)slot);
    return 1;
}

/* Mostra lo slot (lock acquisito). Ritorna 1 se era nascosto. */
static int TextShowSlotLocked(int32_t id, int32_t slot)
{
    int index;
    float alpha;
    if (slot == EMPTY_SLOT || !M.hidden[slot]) return 0;
    index = TextHiddenFind(id);
    alpha = index >= 0 ? g_hidden[index].alpha : 1.0f;
    if (index >= 0) TextHiddenRemoveAt(index);
    M.hidden[slot] = 0u;
    M.a[slot] = alpha;
    DirtyMark((UINT32)slot);
    return 1;
}

int TextHide(int32_t id)
{
    int32_t slot;
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    rc = TextHideSlotLocked(id, slot);
    LeaveCriticalSection(&g_t.lock);
    if (rc < 0) return PBE_ERR_OUT_OF_MEMORY;
    if (rc) {
        (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return PBE_OK;
}

int TextShow(int32_t id)
{
    int32_t slot;
    int changed;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    changed = TextShowSlotLocked(id, slot);
    LeaveCriticalSection(&g_t.lock);
    if (slot == EMPTY_SLOT) return PBE_ERR_NOT_FOUND;
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Hide/Show di gruppo: un solo lock e una sola notifica. Ritorna quanti ID
   esistono (gia' nascosti/visibili contano); PBE_ERR_OUT_OF_MEMORY se la
   tabella dei nascosti non cresce (i precedenti restano applicati). */
static int TextVisibilityBatch(const int32_t *ids, UINT32 count, int show)
{
    int applied = 0, changed = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        int r;
        if (slot == EMPTY_SLOT) continue;
        ++applied;
        r = show ? TextShowSlotLocked(ids[i], slot) : TextHideSlotLocked(ids[i], slot);
        if (r < 0) { rc = PBE_ERR_OUT_OF_MEMORY; break; }
        changed |= r;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) {
        if (!show) (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return rc == PBE_OK ? applied : rc;
}

int TextHideBatch(const int32_t *ids, UINT32 count) { return TextVisibilityBatch(ids, count, 0); }
int TextShowBatch(const int32_t *ids, UINT32 count) { return TextVisibilityBatch(ids, count, 1); }

/* Chiamata da TextRemove: nessuna voce resta per un ID non piu' vivo. */
static void TextHiddenForget(int32_t id)
{
    int index = TextHiddenFind(id);
    if (index >= 0) TextHiddenRemoveAt(index);
}

static int TextExtrudeValid(float height, float lean_x, float shade_front,
                            float shade_side, float bevel)
{
    return isfinite(height) && height >= 0.0f &&
           isfinite(lean_x) &&
           isfinite(shade_front) && shade_front >= 0.0f && shade_front <= 2.0f &&
           isfinite(shade_side) && shade_side >= 0.0f && shade_side <= 2.0f &&
           isfinite(bevel) && bevel >= 0.0f && bevel <= 1.0f;
}

static int TextEnsureExtrudeCapacityLocked(UINT32 need)
{
    UINT32 cap = need > g_capacity ? need : g_capacity;
    if (!cap) return 1;
    if (g_t.extrude && g_t.extrude_capacity >= cap) return 1;
    PbeExtrude *ne = (PbeExtrude *)calloc(cap, sizeof(PbeExtrude));
    if (!ne) return 0;
    if (g_t.extrude && g_t.used) {
        UINT32 cp = g_t.used < g_t.extrude_capacity ? g_t.used : g_t.extrude_capacity;
        memcpy(ne, g_t.extrude, (size_t)cp * sizeof(PbeExtrude));
    }
    free(g_t.extrude);
    g_t.extrude = ne;
    g_t.extrude_capacity = cap;
    g_t.extrude_dirty = 1;
    return 1;
}

static int TextExtrudeSetLocked(int32_t id, float height, float lean_x,
                                float shade_front, float shade_side, float bevel,
                                int *changed)
{
    int32_t slot = HashFindSlot(id);
    int was_active, now_active;
    if (slot == EMPTY_SLOT) return 0;
    if (height <= 0.0f) {
        if (!g_t.extrude || (UINT32)slot >= g_t.extrude_capacity) return 1;
        was_active = g_t.extrude[slot].height > 0.0f;
        if (was_active) {
            memset(&g_t.extrude[slot], 0, sizeof(PbeExtrude));
            if (g_t.extrude_count) --g_t.extrude_count;
            g_t.extrude_dirty = 1;
            *changed = 1;
        }
        return 1;
    }
    if (!TextEnsureExtrudeCapacityLocked((UINT32)slot + 1u)) return -1;
    {
        PbeExtrude *e = &g_t.extrude[slot];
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
            if (!was_active && now_active) ++g_t.extrude_count;
            g_t.extrude_dirty = 1;
            *changed = 1;
        }
    }
    return 1;
}

int TextExtrude(int32_t id, float height, float lean_x,
                float shade_front, float shade_side, float bevel)
{
    int changed = 0, rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!TextExtrudeValid(height, lean_x, shade_front, shade_side, bevel))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    if (height > 0.0f && !TextEnsureExtrudeCapacityLocked(g_capacity)) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    rc = TextExtrudeSetLocked(id, height, lean_x, shade_front, shade_side, bevel, &changed);
    LeaveCriticalSection(&g_t.lock);
    if (rc < 0) return PBE_ERR_OUT_OF_MEMORY;
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return rc ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int TextExtrudeMany(const int32_t *ids, int32_t first_id, uint32_t count,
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
        if (!TextExtrudeValid(p[0], p[1], p[2], p[3], p[4]))
            return PBE_ERR_INVALID_ARG;
        if (p[0] > 0.0f) need_alloc = 1;
    }
    EnterCriticalSection(&g_t.lock);
    if (need_alloc && !TextEnsureExtrudeCapacityLocked(g_capacity)) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + (int64_t)i) : ids[i];
        const float *p = params + (size_t)k * 5u;
        int rc = TextExtrudeSetLocked(id, p[0], p[1], p[2], p[3], p[4], &changed);
        if (rc < 0) {
            LeaveCriticalSection(&g_t.lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        applied += rc;
        if (++k == nparams) k = 0;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int TextExtrudeBatch(const int32_t *ids, uint32_t count,
                     const float *params, uint32_t nparams)
{ return TextExtrudeMany(ids, 0, count, params, nparams, 0); }

int TextExtrudeRange(int32_t first_id, uint32_t count,
                     const float *params, uint32_t nparams)
{ return TextExtrudeMany(NULL, first_id, count, params, nparams, 1); }

/* Runtime limits & hardware-direct pre-allocation (before Material anchor). */
int TextSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_TEXT_LIMIT_SLOTS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_slots = (uint32_t)value;
        return PBE_OK;
    case PBE_TEXT_LIMIT_GLYPHS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_glyphs = (uint32_t)value;
        return PBE_OK;
    case PBE_TEXT_LIMIT_ATLAS_MAX:
        if (value == 0u) { g_limit_atlas_max = ATLAS_MAX_SIZE; return PBE_OK; }
        if (value < ATLAS_MIN_SIZE || value > ATLAS_MAX_SIZE || (value & (value - 1u)) != 0u)
            return PBE_ERR_INVALID_ARG;
        g_limit_atlas_max = (uint32_t)value;
        return PBE_OK;
    case PBE_TEXT_LIMIT_CELL_MAX:
        if (value == 0u) { g_limit_cell_max = 2048u; return PBE_OK; }
        if (value < 64u || value > 2048u) return PBE_ERR_INVALID_ARG;
        g_limit_cell_max = (uint32_t)value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int TextGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_TEXT_LIMIT_SLOTS: *out_value = (uint64_t)g_limit_slots; return PBE_OK;
    case PBE_TEXT_LIMIT_GLYPHS: *out_value = (uint64_t)g_limit_glyphs; return PBE_OK;
    case PBE_TEXT_LIMIT_ATLAS_MAX: *out_value = (uint64_t)g_limit_atlas_max; return PBE_OK;
    case PBE_TEXT_LIMIT_CELL_MAX: *out_value = (uint64_t)g_limit_cell_max; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int TextReserve(uint32_t slots, uint32_t glyphs, uint32_t atlas_size)
{
    if (!g_t.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    if (slots && (!SlotsEnsureCapacity(slots) || !TextRenderEnsure(slots))) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (glyphs && glyphs > g_t.glyph_used) {
        if (!PoolReserve(glyphs - g_t.glyph_used)) {
            LeaveCriticalSection(&g_t.lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (atlas_size) {
        UINT32 target = ATLAS_MIN_SIZE;
        while (target < atlas_size && target < g_limit_atlas_max) target *= 2u;
        if (target > g_limit_atlas_max || !AtlasGrowTo(target)) {
            LeaveCriticalSection(&g_t.lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
}

static uint64_t TextCurrentBytesLocked(void)
{
    uint64_t bytes = (uint64_t)g_text_block_bytes;
    if (g_t.atlas) bytes += (uint64_t)g_t.atlas_w * (uint64_t)g_t.atlas_h;
    bytes += (uint64_t)g_t.glyph_capacity * sizeof(PbeTextGlyph);
    bytes += (uint64_t)g_t.render_capacity * sizeof(UINT32);
    bytes += (uint64_t)g_t.extrude_capacity * sizeof(PbeExtrude);
    bytes += (uint64_t)g_t.blend_capacity * sizeof(uint8_t);
    bytes += (uint64_t)g_t.clip_capacity * sizeof(uint16_t);
    bytes += (uint64_t)g_t.effect_capacity * sizeof(PbeTextEffect);
    bytes += (uint64_t)g_text_tags_cap * sizeof(uint16_t);
    return bytes;
}

static void TextAtlasPurgeLocked(void)
{
    ++g_atlas_epoch;
    g_atlas_saturated = 0;
    g_atlas_exhausted = 0;
    g_shelf_x = g_shelf_y = g_shelf_h = 0u;
    GlyphCacheClear();
    if (!g_t.count) {
        PbeMemFree(g_t.atlas, g_atlas_vm);
        g_t.atlas = NULL;
        g_atlas_vm = 0u;
        g_t.atlas_w = 0u;
        g_t.atlas_h = 0u;
        g_t.atlas_dirty_y0 = 0u;
        g_t.atlas_dirty_y1 = 0u;
        g_t.atlas_full_dirty = 1;
        g_t.glyph_used = 0u;
        g_glyph_alive = 0u;
        g_t.glyph_full_dirty = 1;
        return;
    }
    if (g_t.atlas_w > ATLAS_MIN_SIZE || g_t.atlas_h > ATLAS_MIN_SIZE) {
        uint8_t new_vm = 0u;
        uint8_t *na = (uint8_t *)PbeMemAllocZero((size_t)ATLAS_MIN_SIZE * ATLAS_MIN_SIZE, &new_vm);
        if (na) {
            PbeMemFree(g_t.atlas, g_atlas_vm);
            g_t.atlas = na;
            g_atlas_vm = new_vm;
            g_t.atlas_w = ATLAS_MIN_SIZE;
            g_t.atlas_h = ATLAS_MIN_SIZE;
        }
    }
    if (g_t.atlas) memset(g_t.atlas, 0, (size_t)g_t.atlas_w * g_t.atlas_h);
    g_t.glyph_used = 0u;
    g_glyph_alive = 0u;
    for (UINT32 slot = 0; slot < g_t.used; ++slot) {
        if (!M.live[slot]) continue;
        M.glyph_first[slot] = M.glyph_count[slot] = M.glyph_cap[slot] = 0u;
        UINT32 n = 0u;
        if (LayoutBuild(slot, &n)) (void)PoolCommit(slot, g_lay, n);
        DirtyMark(slot);
    }
    g_t.atlas_full_dirty = 1;
    g_t.glyph_full_dirty = 1;
    g_t.record_full_dirty = 1;
}

int TextAtlasPurge(void)
{
    if (!g_t.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    TextAtlasPurgeLocked();
    ++g_t.generation;
    LeaveCriticalSection(&g_t.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextMemoryTrim(void)
{
    if (!g_t.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    if (!g_t.count) {
        TextHiddenFreeAll();
        BatchSlotsFree();
        for (UINT32 i = 0; i < g_t.used && M.block; ++i) {
            free(M.col_data[i]); free(M.counter_format[i]); StrRelease(M.str[i]);
        }
        PbeMemFree(M.block, g_text_block_vm);
        g_text_block_vm = 0u; g_text_block_bytes = 0u;
        memset(&M, 0, sizeof(M));
        free(g_t.dirty_bits); g_t.dirty_bits = NULL; g_t.dirty_words = g_t.dirty_count = 0u;
        free(g_hash_block); g_hash_block = g_hash_ids = g_hash_slots = NULL; g_hash_capacity = g_hash_count = 0u;
        free(g_moving_slots); g_moving_slots = NULL; g_moving_capacity = g_t.moving_count = 0u;
        free(g_t.glyphs); g_t.glyphs = NULL; g_t.glyph_capacity = g_t.glyph_used = 0u; g_glyph_alive = 0u;
        free(g_t.render_order); g_t.render_order = NULL; g_t.render_capacity = g_t.render_used = g_t.render_count = 0u;
        free(g_t.extrude); g_t.extrude = NULL; g_t.extrude_capacity = g_t.extrude_count = 0u; g_t.extrude_dirty = 1;
        free(g_t.blend_mode); g_t.blend_mode = NULL; g_t.blend_capacity = g_t.blend_nonzero_count = 0u;
        free(g_t.clip_id); g_t.clip_id = NULL; g_t.clip_capacity = g_t.clip_nonzero_count = 0u;
        free(g_t.effects); g_t.effects = NULL; g_t.effect_capacity = g_t.effect_count = 0u; g_t.effect_dirty = 1;
        free(g_text_tags); g_text_tags = NULL; g_text_tags_cap = 0u;
        g_t.used = 0u; g_t.z_nonzero_count = 0u; g_z_order_dirty = 0;
        g_free_top = EMPTY_SLOT; g_free_count = 0u;
        g_direct = 1; g_direct_base = 0;
        g_capacity = 0u;
        PublishPointers();
        TextAtlasPurgeLocked();
    } else {
        /* Compact live slots to 0..count-1 */
        UINT32 dst = 0u;
        for (UINT32 src = 0u; src < g_t.used; ++src) {
            if (!M.live[src]) continue;
            if (src != dst) {
#define X(type, name) M.name[dst] = M.name[src];
                TEXT_SOA(X)
#undef X
                if (M.order_pos[dst] >= 0 && (UINT32)M.order_pos[dst] < g_t.render_used)
                    g_t.render_order[M.order_pos[dst]] = dst;
                if (M.moving_pos[dst] >= 0 && (UINT32)M.moving_pos[dst] < g_t.moving_count)
                    g_moving_slots[M.moving_pos[dst]] = dst;
                if (g_t.blend_mode && dst < g_t.blend_capacity && src < g_t.blend_capacity) {
                    g_t.blend_mode[dst] = g_t.blend_mode[src]; g_t.blend_mode[src] = 0u;
                }
                if (g_t.clip_id && dst < g_t.clip_capacity && src < g_t.clip_capacity) {
                    g_t.clip_id[dst] = g_t.clip_id[src]; g_t.clip_id[src] = 0u;
                }
                if (g_t.effects && dst < g_t.effect_capacity && src < g_t.effect_capacity) {
                    g_t.effects[dst] = g_t.effects[src];
                    memset(&g_t.effects[src], 0, sizeof(PbeTextEffect));
                }
                if (g_t.extrude && dst < g_t.extrude_capacity && src < g_t.extrude_capacity) {
                    g_t.extrude[dst] = g_t.extrude[src];
                    memset(&g_t.extrude[src], 0, sizeof(PbeExtrude));
                }
                if (g_text_tags && dst < g_text_tags_cap && src < g_text_tags_cap) {
                    g_text_tags[dst] = g_text_tags[src]; g_text_tags[src] = 0u;
                }
                M.live[src] = 0u; M.str[src] = NULL; M.str_len[src] = 0u;
                M.col_data[src] = NULL; M.counter_format[src] = NULL;
                M.glyph_first[src] = M.glyph_count[src] = M.glyph_cap[src] = 0u;
                M.order_pos[src] = EMPTY_SLOT; M.moving_pos[src] = EMPTY_SLOT;
            }
            ++dst;
        }
        g_t.used = dst;
        g_free_top = EMPTY_SLOT; g_free_count = 0u;
        TextRenderCompactOrder();
        /* Rebuild direct/hash */
        g_direct = 1;
        g_direct_base = g_t.used ? (int64_t)M.ids[0] : 0;
        for (UINT32 i = 0; i < g_t.used; ++i) {
            if ((int64_t)M.ids[i] != g_direct_base + (int64_t)i) { g_direct = 0; break; }
        }
        if (!g_direct) {
            UINT32 hcap = NextPowerOfTwo(g_t.count < 32u ? MIN_CAPACITY : g_t.count * 2u);
            if (hcap) {
                int32_t *nb = (int32_t *)malloc((size_t)hcap * 2u * sizeof(int32_t));
                if (nb) {
                    int32_t *ids = nb, *slots = nb + hcap;
                    memset(slots, 0xFF, (size_t)hcap * sizeof(int32_t));
                    UINT32 mask = hcap - 1u;
                    for (UINT32 i = 0; i < g_t.used; ++i) {
                        UINT32 idx = HashMix(M.ids[i]) & mask;
                        while (slots[idx] != EMPTY_SLOT) idx = (idx + 1u) & mask;
                        ids[idx] = M.ids[i]; slots[idx] = (int32_t)i;
                    }
                    free(g_hash_block); g_hash_block = nb; g_hash_ids = ids; g_hash_slots = slots;
                    g_hash_capacity = hcap; g_hash_count = g_t.count;
                }
            }
        }
        /* Shrink SoA */
        UINT32 target = NextPowerOfTwo(g_t.count < MIN_CAPACITY ? MIN_CAPACITY : g_t.count);
        if (target && target < g_capacity) {
            TextMem next; uint8_t new_vm = 0u; size_t new_bytes = 0u;
            if (TextMemBuild(target, &next, &new_vm, &new_bytes)) {
                UINT32 words = (target + 63u) / 64u;
                uint64_t *bits = (uint64_t *)calloc(words, sizeof(uint64_t));
                if (bits) {
#define X(type, name) memcpy(next.name, M.name, (size_t)g_t.count * sizeof(type));
                    TEXT_SOA(X)
#undef X
                    PbeMemFree(M.block, g_text_block_vm);
                    g_text_block_vm = new_vm; g_text_block_bytes = new_bytes;
                    M = next;
                    free(g_t.dirty_bits); g_t.dirty_bits = bits; g_t.dirty_words = words; g_t.dirty_count = 0u;
                    g_capacity = target;
                    PublishPointers();
                } else {
                    PbeMemFree(next.block, new_vm); free(bits);
                }
            }
        }
        TextAtlasPurgeLocked();
        if (g_t.glyph_capacity > 64u) {
            UINT32 gcap = NextPowerOfTwo(g_t.glyph_used < 64u ? 64u : g_t.glyph_used);
            if (gcap && gcap < g_t.glyph_capacity) {
                PbeTextGlyph *gp = (PbeTextGlyph *)realloc(g_t.glyphs, (size_t)gcap * sizeof(PbeTextGlyph));
                if (gp) { g_t.glyphs = gp; g_t.glyph_capacity = gcap; }
            }
        }
        if (g_t.render_capacity > target) {
            UINT32 *rp = (UINT32 *)realloc(g_t.render_order, (size_t)target * sizeof(UINT32));
            if (rp) { g_t.render_order = rp; g_t.render_capacity = target; }
        }
        if (g_t.blend_mode && !g_t.blend_nonzero_count) {
            free(g_t.blend_mode); g_t.blend_mode = NULL; g_t.blend_capacity = 0u;
        }
        if (g_t.clip_id && !g_t.clip_nonzero_count) {
            free(g_t.clip_id); g_t.clip_id = NULL; g_t.clip_capacity = 0u;
        }
        if (g_t.effects && !g_t.effect_count) {
            free(g_t.effects); g_t.effects = NULL; g_t.effect_capacity = 0u; g_t.effect_dirty = 1;
        }
        if (g_t.extrude && !g_t.extrude_count) {
            free(g_t.extrude); g_t.extrude = NULL; g_t.extrude_capacity = 0u; g_t.extrude_dirty = 1;
        }
        g_t.record_full_dirty = 1;
        g_t.glyph_full_dirty = 1;
        g_t.effect_dirty = 1;
    }
    ++g_t.generation;
    LeaveCriticalSection(&g_t.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

uint64_t TextMemoryPeakBytes(void)
{
    uint64_t peak;
    if (!g_t.open) return g_text_peak_bytes;
    EnterCriticalSection(&g_t.lock);
    uint64_t cur = TextCurrentBytesLocked();
    if (cur > g_text_peak_bytes) g_text_peak_bytes = cur;
    peak = g_text_peak_bytes;
    LeaveCriticalSection(&g_t.lock);
    return peak;
}

static void ColClearAll(void);

int TextClearAll(void)
{
    if (!g_t.open) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    TextHiddenFreeAll();
    for (UINT32 i = 0; i < g_t.used && M.block; ++i) {
        if (M.live[i]) {
            free(M.col_data[i]); M.col_data[i] = NULL;
            free(M.counter_format[i]); M.counter_format[i] = NULL;
            StrRelease(M.str[i]); M.str[i] = NULL; M.str_len[i] = 0u;
            M.live[i] = 0u;
        }
    }
    g_t.used = 0u; g_t.count = 0u;
    g_t.glyph_used = 0u; g_glyph_alive = 0u;
    g_t.render_used = 0u; g_t.render_count = 0u;
    g_t.moving_count = 0u;
    g_t.z_nonzero_count = 0u; g_z_order_dirty = 0;
    g_t.extrude_count = 0u;
    g_t.blend_nonzero_count = 0u;
    g_t.clip_nonzero_count = 0u;
    g_t.effect_count = 0u;
    free(g_layout_opts); g_layout_opts = NULL; g_layout_opts_count = 0u; g_layout_opts_cap = 0u;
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
        if (g_t.dirty_bits && g_t.dirty_words)
            memset(g_t.dirty_bits, 0, (size_t)g_t.dirty_words * sizeof(uint64_t));
    }
    if (g_t.extrude && g_t.extrude_capacity) {
        memset(g_t.extrude, 0, (size_t)g_t.extrude_capacity * sizeof(PbeExtrude));
        g_t.extrude_dirty = 1;
    }
    if (g_t.blend_mode && g_t.blend_capacity) memset(g_t.blend_mode, 0, (size_t)g_t.blend_capacity);
    if (g_t.clip_id && g_t.clip_capacity) memset(g_t.clip_id, 0, (size_t)g_t.clip_capacity * sizeof(uint16_t));
    if (g_t.effects && g_t.effect_capacity) {
        memset(g_t.effects, 0, (size_t)g_t.effect_capacity * sizeof(PbeTextEffect));
        g_t.effect_dirty = 1;
    }
    if (g_text_tags && g_text_tags_cap) memset(g_text_tags, 0, (size_t)g_text_tags_cap * sizeof(uint16_t));
    g_t.dirty_count = 0u;
    g_t.record_full_dirty = 1;
    g_t.glyph_full_dirty = 1;
    g_atlas_saturated = 0;
    ++g_t.generation;
    LeaveCriticalSection(&g_t.lock);
    ColClearAll();
    (void)Notify(PBE_NOTIFY_MOTION);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextSetActiveTag(uint16_t tag)
{
    if (!g_t.open) { g_text_active_tag = tag; return PBE_OK; }
    EnterCriticalSection(&g_t.lock);
    g_text_active_tag = tag;
    if (tag && g_capacity && !g_text_tags)
        (void)TextEnsureTagsLocked(g_capacity);
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
}

uint16_t TextGetActiveTag(void)
{
    return g_text_active_tag;
}

int TextFreeTagIds(uint16_t tag, int32_t *out_ids, uint32_t cap, uint32_t *out_count)
{
    uint32_t removed = 0u;
    int32_t stack_ids[128];
    int32_t *ids = stack_ids;
    uint32_t id_cap = 128u;
    if (out_count) *out_count = 0u;
    if (!tag || !IsAttached()) return 0;
    EnterCriticalSection(&g_t.lock);
    if (g_text_tags) {
        UINT32 n = g_t.used < g_text_tags_cap ? g_t.used : g_text_tags_cap;
        for (UINT32 i = 0; i < n; ++i) {
            if (M.live[i] && g_text_tags[i] == tag) {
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
    LeaveCriticalSection(&g_t.lock);
    if (ids != stack_ids) free(ids);
    if (out_count) *out_count = removed;
    if (removed) {
        (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return (int)removed;
}

int TextFreeTag(uint16_t tag)
{
    return TextFreeTagIds(tag, NULL, 0u, NULL);
}

int TextGetState(int32_t id, float *out12)
{
    const float k_rad_to_deg = 57.2957795130823208768f;
    int32_t slot;
    float bx = 0.0f, by = 0.0f, bw = 0.0f, bh = 0.0f;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!out12) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    TextSlotBounds((UINT32)slot, &bx, &by, &bw, &bh);
    uint32_t mf = (uint32_t)M.material[slot];
    uint32_t blend = (g_t.blend_mode && (UINT32)slot < g_t.blend_capacity) ? g_t.blend_mode[slot] : 0u;
    int hidden = M.hidden[slot] != 0u;
    float alpha = hidden ? TextHiddenGetAlphaLocked(id, (UINT32)slot) : M.a[slot];
    uint32_t flags = (!hidden ? 1u : 0u) |
                     ((mf & 1u) ? 2u : 0u) |
                     ((mf & 2u) ? 4u : 0u) |
                     ((blend & 3u) << 4) |
                     (hidden ? PBE_FLAG_HIDDEN : 0u);
    out12[0] = M.x[slot]; out12[1] = M.y[slot]; out12[2] = bw; out12[3] = bh;
    out12[4] = M.rotation[slot] * k_rad_to_deg;
    out12[5] = (float)M.z_index[slot];
    out12[6] = M.r[slot]; out12[7] = M.g[slot]; out12[8] = M.b[slot]; out12[9] = alpha;
    out12[10] = (float)flags;
    out12[11] = (mf & 2u) ? 1.0f : 0.0f;
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
}

int TextVisible(int32_t id, int visible)
{
    int32_t slot;
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    rc = visible ? TextShowSlotLocked(id, slot) : TextHideSlotLocked(id, slot);
    LeaveCriticalSection(&g_t.lock);
    if (rc < 0) return PBE_ERR_OUT_OF_MEMORY;
    if (rc) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextIsVisible(int32_t id)
{
    int32_t slot;
    int vis;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    vis = M.hidden[slot] ? 0 : 1;
    LeaveCriticalSection(&g_t.lock);
    return vis;
}

int TextVisibleBatch(const int32_t *ids, uint32_t count, int visible)
{
    int changed = 0, applied = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        if (slot == EMPTY_SLOT) continue;
        int rc = visible ? TextShowSlotLocked(ids[i], slot) : TextHideSlotLocked(ids[i], slot);
        if (rc > 0) changed = 1;
        if (rc >= 0) ++applied;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int TextBlend(int32_t id, uint32_t blend_mode)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (blend_mode >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    if (blend_mode || g_t.blend_mode) {
        if (!TextEnsureBlendLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint8_t old = g_t.blend_mode[slot];
        if (old != (uint8_t)blend_mode) {
            if (!old && blend_mode) ++g_t.blend_nonzero_count;
            else if (old && !blend_mode && g_t.blend_nonzero_count) --g_t.blend_nonzero_count;
            g_t.blend_mode[slot] = (uint8_t)blend_mode;
            g_t.record_full_dirty = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextBlendBatch(const int32_t *ids, uint32_t count, const uint32_t *modes, uint32_t nmodes)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !modes || !nmodes || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nmodes; ++i)
        if (modes[i] >= PBE_BLEND_MODE_COUNT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        uint32_t m = modes[k]; if (++k == nmodes) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (m || g_t.blend_mode) {
            if (!TextEnsureBlendLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint8_t old = g_t.blend_mode[slot];
            if (old != (uint8_t)m) {
                if (!old && m) ++g_t.blend_nonzero_count;
                else if (old && !m && g_t.blend_nonzero_count) --g_t.blend_nonzero_count;
                g_t.blend_mode[slot] = (uint8_t)m;
                g_t.record_full_dirty = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int TextClip(int32_t id, uint32_t clip_id)
{
    int32_t slot;
    int changed = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    if (clip_id || g_t.clip_id) {
        if (!TextEnsureClipLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        uint16_t old = g_t.clip_id[slot];
        if (old != (uint16_t)clip_id) {
            if (!old && clip_id) ++g_t.clip_nonzero_count;
            else if (old && !clip_id && g_t.clip_nonzero_count) --g_t.clip_nonzero_count;
            g_t.clip_id[slot] = (uint16_t)clip_id;
            g_t.record_full_dirty = 1;
            changed = 1;
        }
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextClipBatch(const int32_t *ids, uint32_t count, const uint32_t *clips, uint32_t nclips)
{
    int changed = 0, applied = 0;
    uint32_t k = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !clips || !nclips || count > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < nclips; ++i)
        if (clips[i] >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(ids[i]);
        uint32_t c = clips[k]; if (++k == nclips) k = 0;
        if (slot == EMPTY_SLOT) continue;
        if (c || g_t.clip_id) {
            if (!TextEnsureClipLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
                LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY;
            }
            uint16_t old = g_t.clip_id[slot];
            if (old != (uint16_t)c) {
                if (!old && c) ++g_t.clip_nonzero_count;
                else if (old && !c && g_t.clip_nonzero_count) --g_t.clip_nonzero_count;
                g_t.clip_id[slot] = (uint16_t)c;
                g_t.record_full_dirty = 1;
                changed = 1;
            }
        }
        ++applied;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int PbeTextSnapshotAll(int32_t *ids, float *xywh, float *rot,
                       uint8_t *state, UINT32 cap, UINT32 *out_total)
{
    UINT32 total = 0u, copied = 0u;
    if (out_total) *out_total = 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    for (UINT32 s = 0; s < g_t.used; ++s) {
        if (!M.live[s]) continue;
        if (copied < cap) {
            float bx = 0.0f, by = 0.0f, bw = 0.0f, bh = 0.0f;
            TextSlotBounds(s, &bx, &by, &bw, &bh);
            if (ids) ids[copied] = M.ids[s];
            if (xywh) {
                xywh[copied * 4u] = bx; xywh[copied * 4u + 1u] = by;
                xywh[copied * 4u + 2u] = bw; xywh[copied * 4u + 3u] = bh;
            }
            if (rot) rot[copied] = M.rotation[s];
            if (state) state[copied] = (uint8_t)(1u | (M.hidden[s] ? 0u : 2u));
            ++copied;
        }
        ++total;
    }
    LeaveCriticalSection(&g_t.lock);
    if (out_total) *out_total = total;
    return (int)copied;
}

int TextLoadFont(const wchar_t *path, const wchar_t *alias)
{
#ifdef FAKE_WINDOWS_H
    (void)path; (void)alias;
    return PBE_ERR_NOT_INITIALIZED;
#else
    IDWriteFontFile *file = NULL;
    IDWriteFontFace *face = NULL;
    BOOL supported = FALSE;
    DWRITE_FONT_FILE_TYPE file_type = DWRITE_FONT_FILE_TYPE_UNKNOWN;
    DWRITE_FONT_FACE_TYPE face_type = DWRITE_FONT_FACE_TYPE_UNKNOWN;
    UINT32 face_count = 0u;
    HRESULT hr;
    wchar_t key[FONT_NAME_CHARS];
    int32_t fi;
    if (!path || !path[0] || !alias || !alias[0]) return PBE_ERR_INVALID_ARG;
    if (!g_t.open) return PBE_ERR_NOT_INITIALIZED;
    wcsncpy(key, alias, FONT_NAME_CHARS - 1);
    key[FONT_NAME_CHARS - 1] = 0;
    EnterCriticalSection(&g_t.lock);
    if (!DwEnsure()) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_INITIALIZED; }
    hr = IDWriteFactory_CreateFontFileReference(g_dw, path, NULL, &file);
    if (FAILED(hr) || !file) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    hr = IDWriteFontFile_Analyze(file, &supported, &file_type, &face_type, &face_count);
    if (FAILED(hr) || !supported || !face_count) {
        IDWriteFontFile_Release(file);
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_INVALID_ARG;
    }
    hr = IDWriteFactory_CreateFontFace(g_dw, face_type, 1u, &file, 0u,
                                       DWRITE_FONT_SIMULATIONS_NONE, &face);
    IDWriteFontFile_Release(file);
    if (FAILED(hr) || !face) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_INVALID_ARG; }
    fi = FaceRegister(face, key);
    if (fi < 0) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY; }
    for (UINT32 i = 0; i < g_font_count; ++i) {
        if (_wcsicmp(g_fonts[i].name, key) == 0) {
            g_fonts[i].face = (UINT32)fi;
            LeaveCriticalSection(&g_t.lock);
            return PBE_OK;
        }
    }
    if (!ScratchEnsure((void **)&g_fonts, &g_font_cap, g_font_count + 1u, sizeof(FontInfo))) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    wcscpy(g_fonts[g_font_count].name, key);
    g_fonts[g_font_count].face = (UINT32)fi;
    ++g_font_count;
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
#endif
}

int TextMeasure(const wchar_t *text, const wchar_t *font, float size,
                float max_width, float *out_wh)
{
    if (!out_wh || !text || !FiniteF(size) || size <= 0.0f || !FiniteF(max_width) || max_width < 0.0f)
        return PBE_ERR_INVALID_ARG;
    out_wh[0] = 0.0f; out_wh[1] = 0.0f;
    if (!g_t.open) return PBE_ERR_NOT_INITIALIZED;
    size_t len = wcslen(text);
    if (!len) return PBE_OK;
    EnterCriticalSection(&g_t.lock);
    if (!DwEnsure()) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_INITIALIZED; }
    int32_t font_id = FontGet(font);
    if (font_id < 0) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_INITIALIZED; }
    UINT32 primary = g_fonts[font_id].face;
    float line_h = g_faces[primary].line > 0.0f ? g_faces[primary].line : 1.2f;
    float space_adv = 0.25f;
    int32_t space_idx = GlyphLookup((UINT32)font_id, ' ');
    if (space_idx >= 0) space_adv = g_ge[space_idx].adv;
    float wrap_em = max_width > 0.0f ? (max_width / size) : 0.0f;
    float cur_w = 0.0f, max_w = 0.0f;
    UINT32 lines = 1u;
    int prev_entry = -1;
    for (size_t i = 0; i < len; ++i) {
        UINT32 cp = (UINT32)text[i];
        if (cp >= 0xD800u && cp < 0xDC00u && i + 1u < len &&
            (UINT32)text[i + 1u] >= 0xDC00u && (UINT32)text[i + 1u] < 0xE000u) {
            cp = 0x10000u + ((cp - 0xD800u) << 10) + ((UINT32)text[i + 1u] - 0xDC00u);
            ++i;
        } else if (cp >= 0xD800u && cp < 0xE000u) {
            cp = 0xFFFDu;
        }
        if (cp == '\n') {
            if (cur_w > max_w) max_w = cur_w;
            cur_w = 0.0f; ++lines; prev_entry = -1;
            continue;
        }
        if (cp == '\t') {
            float adv = space_adv * TAB_SPACES;
            if (wrap_em > 0.0f && cur_w > 0.0f && cur_w + adv > wrap_em) {
                if (cur_w > max_w) max_w = cur_w;
                cur_w = 0.0f; ++lines;
            }
            cur_w += adv; prev_entry = -1;
            continue;
        }
        if (cp < 0x20u || (cp >= 0x7Fu && cp < 0xA0u) || IsIgnorable(cp)) continue;
        int32_t idx = GlyphLookup((UINT32)font_id, cp);
        if (idx < 0) continue;
        float adv = g_ge[idx].adv;
        if (prev_entry >= 0 && g_ge[prev_entry].face == g_ge[idx].face && g_faces[g_ge[idx].face].face1) {
            UINT16 pair[2] = { g_ge[prev_entry].gi, g_ge[idx].gi };
            INT32 adj[2] = { 0, 0 };
            if (SUCCEEDED(IDWriteFontFace1_GetKerningPairAdjustments(g_faces[g_ge[idx].face].face1, 2u, pair, adj)))
                adv += (float)adj[0] * g_faces[g_ge[idx].face].inv_upem;
        }
        if (wrap_em > 0.0f && cur_w > 0.0f && cur_w + adv > wrap_em) {
            if (cur_w > max_w) max_w = cur_w;
            cur_w = adv; ++lines;
        } else {
            cur_w += adv;
        }
        prev_entry = idx;
    }
    if (cur_w > max_w) max_w = cur_w;
    out_wh[0] = max_w * size;
    out_wh[1] = (float)lines * line_h * size;
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
}

int TextOutline(int32_t id, float width, float r, float g, float b, float a)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(width) || width < 0.0f || width > 0.45f ||
        !FiniteF(r) || !FiniteF(g) || !FiniteF(b) || !FiniteF(a))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    if (width > 0.0f || g_t.effects) {
        if (!TextEnsureEffectsLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        PbeTextEffect *ef = &g_t.effects[slot];
        int was_active = (ef->outline_width > 0.0f || ef->shadow_rgba != 0u);
        ef->outline_width = width;
        ef->outline_rgba = width > 0.0f ? TextPackRGBA8(r, g, b, a) : 0u;
        int is_active = (ef->outline_width > 0.0f || ef->shadow_rgba != 0u);
        if (!was_active && is_active) ++g_t.effect_count;
        else if (was_active && !is_active && g_t.effect_count) --g_t.effect_count;
        uint32_t mf = (uint32_t)M.material[slot];
        M.material[slot] = (float)(is_active ? (mf | PBE_TEXT_FLAG_EFFECT) : (mf & ~PBE_TEXT_FLAG_EFFECT));
        g_t.effect_dirty = 1;
        DirtyMark((UINT32)slot);
    }
    LeaveCriticalSection(&g_t.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextShadow(int32_t id, float dx, float dy, float r, float g, float b, float a, float softness)
{
    int32_t slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(dx) || !FiniteF(dy) || !FiniteF(softness) || softness < 0.0f || softness > 0.45f ||
        !FiniteF(r) || !FiniteF(g) || !FiniteF(b) || !FiniteF(a))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    int enable = (a > 0.0f && (dx != 0.0f || dy != 0.0f || softness > 0.0f));
    if (enable || g_t.effects) {
        if (!TextEnsureEffectsLocked(g_capacity ? g_capacity : (UINT32)slot + 1u)) {
            LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY;
        }
        PbeTextEffect *ef = &g_t.effects[slot];
        int was_active = (ef->outline_width > 0.0f || ef->shadow_rgba != 0u);
        ef->shadow_dx = dx;
        ef->shadow_dy = dy;
        ef->shadow_rgba = enable ? TextPackRGBA8(r, g, b, a) : 0u;
        ef->shadow_softness = softness;
        int is_active = (ef->outline_width > 0.0f || ef->shadow_rgba != 0u);
        if (!was_active && is_active) ++g_t.effect_count;
        else if (was_active && !is_active && g_t.effect_count) --g_t.effect_count;
        uint32_t mf = (uint32_t)M.material[slot];
        M.material[slot] = (float)(is_active ? (mf | PBE_TEXT_FLAG_EFFECT) : (mf & ~PBE_TEXT_FLAG_EFFECT));
        g_t.effect_dirty = 1;
        DirtyMark((UINT32)slot);
    }
    LeaveCriticalSection(&g_t.lock);
    Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, vm_bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!g_t.open) return PBE_OK;
    EnterCriticalSection(&g_t.lock);
    bytes = TextCurrentBytesLocked();
    if (g_text_block_vm) { vm_bytes += (uint64_t)g_text_block_bytes; flags |= 1u; }
    if (g_t.atlas && g_atlas_vm) {
        vm_bytes += (uint64_t)g_t.atlas_w * (uint64_t)g_t.atlas_h;
        flags |= 1u;
    }
    if (bytes > g_text_peak_bytes) g_text_peak_bytes = bytes;
    flags |= 2u;
    out8[0] = bytes;
    out8[1] = vm_bytes;
    out8[2] = (uint64_t)g_capacity;
    out8[3] = (uint64_t)g_t.count;
    out8[4] = (uint64_t)g_t.glyph_capacity;
    out8[5] = (uint64_t)g_t.glyph_used;
    out8[6] = (uint64_t)g_limit_slots;
    out8[7] = flags;
    LeaveCriticalSection(&g_t.lock);
    return PBE_OK;
}

int TextSetEase(int32_t id, uint32_t ease_mode)
{
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    if (HashFindSlot(id) == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetEaseLocked(&g_anim_ext, id, ease_mode);
    LeaveCriticalSection(&g_t.lock);
    return rc;
}

uint32_t TextGetEase(int32_t id)
{
    uint32_t mode = 0u;
    if (!IsAttached()) return 0u;
    EnterCriticalSection(&g_t.lock);
    mode = PbeAnimExtGetEaseLocked(&g_anim_ext, id);
    LeaveCriticalSection(&g_t.lock);
    return mode;
}

int TextSetAnimCallback(int32_t id, PbeAnimDoneFn cb)
{
    int rc;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    EnterCriticalSection(&g_t.lock);
    if (HashFindSlot(id) == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    rc = PbeAnimExtSetCallbackLocked(&g_anim_ext, id, cb);
    LeaveCriticalSection(&g_t.lock);
    return rc;
}

int TextSetMaxWidth(int32_t id, float max_width_px)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(max_width_px) || max_width_px < 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    int32_t slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    TextLayoutOpt *lo = LayoutOptEnsureLocked(id);
    if (!lo) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY; }
    lo->max_width_px = max_width_px;
    (void)LayoutAndCommit((UINT32)slot);
    DirtyMark((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextSetAlign(int32_t id, uint32_t align)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (align > PBE_TEXT_ALIGN_RIGHT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    int32_t slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    TextLayoutOpt *lo = LayoutOptEnsureLocked(id);
    if (!lo) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY; }
    lo->align = (uint8_t)align;
    (void)LayoutAndCommit((UINT32)slot);
    DirtyMark((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

int TextSetLineSpacing(int32_t id, float mult)
{
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!FiniteF(mult) || mult <= 0.0f) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    int32_t slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_NOT_FOUND; }
    TextLayoutOpt *lo = LayoutOptEnsureLocked(id);
    if (!lo) { LeaveCriticalSection(&g_t.lock); return PBE_ERR_OUT_OF_MEMORY; }
    lo->line_spacing = mult;
    (void)LayoutAndCommit((UINT32)slot);
    DirtyMark((UINT32)slot);
    LeaveCriticalSection(&g_t.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return PBE_OK;
}

/* Material belongs to the instance, including GIF sprites. Missing IDs are
   skipped by batch/range; duplicate IDs are applied in input order. Validate
   the complete cyclic enum buffer before touching any object. */
static int TextMaterialSetLocked(int32_t id, uint32_t material, int *changed)
{
    
    int32_t slot = HashFindSlot(id);
    if (slot == EMPTY_SLOT) return 0;
    {
        uint32_t cur = (uint32_t)M.material[slot];
        if ((cur & 1u) != material) {
            M.material[slot] = (float)((cur & ~1u) | (material & 1u));
            DirtyMark((UINT32)slot);
            *changed = 1;
        }
    }
    return 1;
}

int TextMaterial(int32_t id, uint32_t material)
{
    
    int changed = 0, found;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (material > PBE_MATERIAL_UNLIT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    found = TextMaterialSetLocked(id, material, &changed);
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int TextMaterialMany(const int32_t *ids, int32_t first_id, uint32_t count,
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
    EnterCriticalSection(&g_t.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        applied += TextMaterialSetLocked(id, materials[k], &changed);
        if (++k == nmaterials) k = 0;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int TextMaterialBatch(const int32_t *ids, uint32_t count,
                          const uint32_t *materials, uint32_t nmaterials)
{ return TextMaterialMany(ids, 0, count, materials, nmaterials, 0); }
int TextMaterialRange(int32_t first_id, uint32_t count,
                          const uint32_t *materials, uint32_t nmaterials)
{ return TextMaterialMany(NULL, first_id, count, materials, nmaterials, 1); }

static int TextSpaceSetLocked(int32_t id, uint32_t space, int *changed)
{
    int32_t slot = HashFindSlot(id);
    uint32_t bit = space ? 2u : 0u;
    if (slot == EMPTY_SLOT) return 0;
    {
        uint32_t cur = (uint32_t)M.material[slot];
        if ((cur & 2u) != bit) {
            M.material[slot] = (float)((cur & ~2u) | bit);
            DirtyMark((UINT32)slot);
            *changed = 1;
        }
    }
    return 1;
}

int TextSpace(int32_t id, uint32_t space)
{
    int changed = 0, found;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (space > PBE_SPACE_HUD) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_t.lock);
    found = TextSpaceSetLocked(id, space, &changed);
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return found ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int TextSpaceMany(const int32_t *ids, int32_t first_id, uint32_t count,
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
    EnterCriticalSection(&g_t.lock);
    for (uint32_t i = 0; i < count; ++i) {
        int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        applied += TextSpaceSetLocked(id, spaces[k], &changed);
        if (++k == nspaces) k = 0;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int TextSpaceBatch(const int32_t *ids, uint32_t count,
                   const uint32_t *spaces, uint32_t nspaces)
{ return TextSpaceMany(ids, 0, count, spaces, nspaces, 0); }
int TextSpaceRange(int32_t first_id, uint32_t count,
                   const uint32_t *spaces, uint32_t nspaces)
{ return TextSpaceMany(NULL, first_id, count, spaces, nspaces, 1); }

int PbeTextGetSpace(int32_t id)
{
    int32_t slot;
    int res = PBE_SPACE_WORLD;
    if (!IsAttached()) return PBE_SPACE_WORLD;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT && (((uint32_t)M.material[slot]) & 2u))
        res = (int)PBE_SPACE_HUD;
    LeaveCriticalSection(&g_t.lock);
    return res;
}

int PbeTextGetZ(int32_t id)
{
    int32_t slot;
    int z = 0;
    if (!IsAttached()) return 0;
    EnterCriticalSection(&g_t.lock);
    slot = HashFindSlot(id);
    if (slot != EMPTY_SLOT)
        z = (int)M.z_index[slot];
    LeaveCriticalSection(&g_t.lock);
    return z;
}
