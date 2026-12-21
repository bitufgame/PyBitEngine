/*
 * pbe_colindex.inc - indici O(1) per i motori di collisione (Text/Sprite/GIF
 * tramite pbe_collide.inc, e Rect in pbe_rect.c).
 *
 *   sorgente -> posizione   una sola coppia (o collider di finestra) per sorgente
 *   hitbox   -> riferimenti quante coppie la usano + il suo stato originale
 *                           (colore/visibilita') da ripristinare all'ultima Stop
 *
 * Senza questi indici ogni registrazione/arresto di un batch e ogni modifica di
 * colore di una hitbox nascosta scorrevano tutte le coppie (O(N^2) sui batch).
 * Indirizzamento aperto, probe lineare, cancellazione con spostamento
 * all'indietro: nessuna lapide e nessun costo dopo molte rimozioni.
 *
 * Prima dell'include l'unita' di compilazione deve definire ColSaved (stato
 * originale della hitbox, copiabile con =) e includere <stdlib.h>/<string.h>.
 * Tutte le funzioni vanno chiamate con il lock delle collisioni acquisito.
 */
#ifndef PBE_COLINDEX_INC
#define PBE_COLINDEX_INC

typedef struct ColSrcEnt { int32_t key; uint32_t index; uint8_t used; } ColSrcEnt;
typedef struct ColTgtEnt { int32_t key; uint32_t refs; ColSaved saved; uint8_t used; } ColTgtEnt;

static ColSrcEnt *g_col_src;
static uint32_t g_col_src_cap, g_col_src_n;
static ColTgtEnt *g_col_tgt;
static uint32_t g_col_tgt_cap, g_col_tgt_n;

static inline uint32_t ColHash(int32_t key)
{
    uint32_t x = (uint32_t)key;
    x ^= x >> 16; x *= 0x7feb352du;
    x ^= x >> 15; x *= 0x846ca68bu;
    x ^= x >> 16;
    return x;
}

/* ---- sorgente -> posizione -------------------------------------------- */
static int ColFindIndex(int32_t id)
{
    uint32_t mask, h;
    if (!g_col_src_cap) return -1;
    mask = g_col_src_cap - 1u;
    for (h = ColHash(id) & mask; g_col_src[h].used; h = (h + 1u) & mask)
        if (g_col_src[h].key == id) return (int)g_col_src[h].index;
    return -1;
}

static int ColSrcGrow(void)
{
    uint32_t cap = g_col_src_cap ? g_col_src_cap * 2u : 64u, mask;
    ColSrcEnt *next;
    if (g_col_src_cap && g_col_src_cap > UINT32_MAX / 4u) return 0;
    next = (ColSrcEnt *)calloc(cap, sizeof(ColSrcEnt));
    if (!next) return 0;
    mask = cap - 1u;
    for (uint32_t i = 0; i < g_col_src_cap; ++i) {
        uint32_t h;
        if (!g_col_src[i].used) continue;
        for (h = ColHash(g_col_src[i].key) & mask; next[h].used; h = (h + 1u) & mask) {}
        next[h] = g_col_src[i];
    }
    free(g_col_src);
    g_col_src = next;
    g_col_src_cap = cap;
    return 1;
}

/* Inserisce o aggiorna id -> index. 0 solo per memoria esaurita. */
static int ColSrcSet(int32_t id, uint32_t index)
{
    uint32_t mask, h;
    if (!g_col_src_cap || (g_col_src_n + 1u) * 2u > g_col_src_cap)
        if (!ColSrcGrow()) return 0;
    mask = g_col_src_cap - 1u;
    for (h = ColHash(id) & mask; g_col_src[h].used; h = (h + 1u) & mask)
        if (g_col_src[h].key == id) { g_col_src[h].index = index; return 1; }
    g_col_src[h].key = id; g_col_src[h].index = index; g_col_src[h].used = 1u;
    ++g_col_src_n;
    return 1;
}

static void ColSrcDel(int32_t id)
{
    uint32_t mask, h, hole, j;
    if (!g_col_src_cap) return;
    mask = g_col_src_cap - 1u;
    for (h = ColHash(id) & mask; g_col_src[h].used; h = (h + 1u) & mask)
        if (g_col_src[h].key == id) goto found;
    return;
found:
    hole = h;
    for (j = (hole + 1u) & mask; g_col_src[j].used; j = (j + 1u) & mask) {
        uint32_t home = ColHash(g_col_src[j].key) & mask;
        /* sposta j nel buco se il suo posto naturale non sta fra (hole, j] */
        if (((j - home) & mask) >= ((j - hole) & mask)) {
            g_col_src[hole] = g_col_src[j];
            hole = j;
        }
    }
    memset(&g_col_src[hole], 0, sizeof(ColSrcEnt));
    --g_col_src_n;
}

/* ---- hitbox -> riferimenti + stato originale --------------------------- */
static ColTgtEnt *ColTgtFind(int32_t target)
{
    uint32_t mask, h;
    if (!g_col_tgt_cap) return NULL;
    mask = g_col_tgt_cap - 1u;
    for (h = ColHash(target) & mask; g_col_tgt[h].used; h = (h + 1u) & mask)
        if (g_col_tgt[h].key == target) return &g_col_tgt[h];
    return NULL;
}

static int ColTgtGrow(void)
{
    uint32_t cap = g_col_tgt_cap ? g_col_tgt_cap * 2u : 64u, mask;
    ColTgtEnt *next;
    if (g_col_tgt_cap && g_col_tgt_cap > UINT32_MAX / 4u) return 0;
    next = (ColTgtEnt *)calloc(cap, sizeof(ColTgtEnt));
    if (!next) return 0;
    mask = cap - 1u;
    for (uint32_t i = 0; i < g_col_tgt_cap; ++i) {
        uint32_t h;
        if (!g_col_tgt[i].used) continue;
        for (h = ColHash(g_col_tgt[i].key) & mask; next[h].used; h = (h + 1u) & mask) {}
        next[h] = g_col_tgt[i];
    }
    free(g_col_tgt);
    g_col_tgt = next;
    g_col_tgt_cap = cap;
    return 1;
}

/* Aggiunge un riferimento a target; alla prima volta memorizza *original.
   Ritorna la voce (con lo stato originale condiviso) o NULL per OOM. */
static ColTgtEnt *ColTgtRef(int32_t target, const ColSaved *original)
{
    uint32_t mask, h;
    if (!g_col_tgt_cap || (g_col_tgt_n + 1u) * 2u > g_col_tgt_cap)
        if (!ColTgtGrow()) return NULL;
    mask = g_col_tgt_cap - 1u;
    for (h = ColHash(target) & mask; g_col_tgt[h].used; h = (h + 1u) & mask)
        if (g_col_tgt[h].key == target) { ++g_col_tgt[h].refs; return &g_col_tgt[h]; }
    g_col_tgt[h].key = target; g_col_tgt[h].refs = 1u; g_col_tgt[h].used = 1u;
    g_col_tgt[h].saved = *original;
    ++g_col_tgt_n;
    return &g_col_tgt[h];
}

static void ColTgtUnref(int32_t target)
{
    uint32_t mask, h, hole, j;
    if (!g_col_tgt_cap) return;
    mask = g_col_tgt_cap - 1u;
    for (h = ColHash(target) & mask; g_col_tgt[h].used; h = (h + 1u) & mask)
        if (g_col_tgt[h].key == target) goto found;
    return;
found:
    if (--g_col_tgt[h].refs) return;
    hole = h;
    for (j = (hole + 1u) & mask; g_col_tgt[j].used; j = (j + 1u) & mask) {
        uint32_t home = ColHash(g_col_tgt[j].key) & mask;
        if (((j - home) & mask) >= ((j - hole) & mask)) {
            g_col_tgt[hole] = g_col_tgt[j];
            hole = j;
        }
    }
    memset(&g_col_tgt[hole], 0, sizeof(ColTgtEnt));
    --g_col_tgt_n;
}

/* Svuota gli indici (scena riaperta) mantenendo la memoria. */
static void ColIndexClear(void)
{
    if (g_col_src) memset(g_col_src, 0, (size_t)g_col_src_cap * sizeof(ColSrcEnt));
    if (g_col_tgt) memset(g_col_tgt, 0, (size_t)g_col_tgt_cap * sizeof(ColTgtEnt));
    g_col_src_n = g_col_tgt_n = 0u;
}

/* Libera gli indici (chiusura della scena). */
static void ColIndexFree(void)
{
    free(g_col_src);
    free(g_col_tgt);
    g_col_src = NULL; g_col_tgt = NULL;
    g_col_src_cap = g_col_src_n = g_col_tgt_cap = g_col_tgt_n = 0u;
}

#endif /* PBE_COLINDEX_INC */
