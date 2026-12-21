/* Point Light 2D: archivio CPU delle sorgenti, condiviso da NORMAL e MAX.
 * Nessuna dipendenza D3D12: pbe_dx12.c lo include e lo collega alla GPU,
 * i test nativi lo compilano da solo. Nessun calcolo per pixel: qui si
 * gestiscono solo ID, parametri, aggancio ai widget e impacchettamento del
 * buffer letto dallo shader. Memoria dinamica, nessun limite fisso.
 *
 * Record dati (stessa firma canonica di Rect/Text/Sprite):
 *   PBE_DATA_POSITION: x, y            (pixel, origine in alto a sinistra)
 *   PBE_DATA_SIZE    : radius, falloff (pixel > 0, esponente > 0)
 *   PBE_DATA_COLOR   : r, g, b, intensity (colore 0..1, intensita' >= 0)
 * Un record completo occupa 8 float in quest'ordine.
 */
#define PBE_LIGHT_FREE        0xFFu  /* non agganciata a un widget */
#define PBE_LIGHT_KIND_COUNT  4u     /* PBE_WORLD_RECT/TEXT/SPRITE/LINE */
#define PBE_LIGHT_RECORD      8u     /* float per record point light */
#define PBE_SPOT_LIGHT_RECORD 11u    /* float per record spot light */
#define PBE_LIGHT_GPU_BYTES   48u    /* float4 pos+rad+falloff, float4 rgbI+cosIn, float4 dir+cosOut+pad */

/* Stessi flag dei record dati dei widget (pbe_scene.h): un solo contratto. */
#define PBE_LIGHT_DATA_POSITION PBE_DATA_POSITION
#define PBE_LIGHT_DATA_SIZE     PBE_DATA_SIZE
#define PBE_LIGHT_DATA_COLOR    PBE_DATA_COLOR
#define PBE_LIGHT_DATA_ALL      PBE_DATA_ALL
#define PBE_LIGHT_DATA_TRUSTED  PBE_DATA_TRUSTED

typedef struct PbeLight {
    int32_t id;
    float x, y;            /* libera: posizione; agganciata: offset dal centro */
    float radius, falloff;
    float r, g, b, intensity;
    float dir_x, dir_y;    /* direzione normalizzata del fascio spot */
    float angle_deg;
    float cos_inner;       /* < -1.5 = point light omnidirezionale */
    float cos_outer;
    float px, py;          /* posizione effettiva usata dalla GPU */
    int32_t target_id;
    uint64_t target_gen;   /* generazione opzionale (per Line) */
    uint8_t kind;          /* PBE_LIGHT_FREE o tipo del widget */
    uint8_t visible;       /* 0 se il widget agganciato e' nascosto */
} PbeLight;

typedef struct PbeLightStore {
    PbeLight *items;
    uint32_t count, cap;
    uint32_t *table;       /* indice + 1, 0 = vuoto; capacita' potenza di 2 */
    uint32_t table_cap;
    uint32_t attached;     /* luci con kind != PBE_LIGHT_FREE */
    uint64_t version;      /* cambia a ogni modifica visibile alla GPU */
    /* scratch riutilizzati dalla risoluzione degli agganci */
    int32_t *snap_ids;
    uint32_t *snap_index;
    float *snap_xywh;
    uint8_t *snap_state;
    uint32_t snap_cap;
} PbeLightStore;

typedef int (*PbeLightSnapshotFn)(unsigned kind, const int32_t *ids, uint32_t count,
                                  float *xywh, uint8_t *state);
typedef uint64_t (*PbeLightGenFn)(unsigned kind, int32_t id);

static int LightFinite01(float v) { return isfinite(v) && v >= 0.0f && v <= 1.0f; }

static int LightValidPosition(float x, float y) { return isfinite(x) && isfinite(y); }
static int LightValidSize(float radius, float falloff)
{
    return isfinite(radius) && radius > 0.0f && isfinite(falloff) && falloff > 0.0f;
}
static int LightValidColor(float r, float g, float b, float intensity)
{
    return LightFinite01(r) && LightFinite01(g) && LightFinite01(b) &&
           isfinite(intensity) && intensity >= 0.0f;
}
static int LightValidAmbient(int enabled, float r, float g, float b, float intensity)
{
    return (enabled == 0 || enabled == 1) && LightValidColor(r, g, b, intensity);
}
static int LightValidRecord(const float *v)
{
    return LightValidPosition(v[0], v[1]) && LightValidSize(v[2], v[3]) &&
           LightValidColor(v[4], v[5], v[6], v[7]);
}
static int LightValidSpot(float angle_deg, float inner_deg, float outer_deg)
{
    return isfinite(angle_deg) && isfinite(inner_deg) && isfinite(outer_deg) &&
           inner_deg >= 0.0f && outer_deg > 0.0f && outer_deg <= 360.0f &&
           inner_deg <= outer_deg;
}
static void LightFillSpot(PbeLight *l, float angle_deg, float inner_deg, float outer_deg)
{
    const float rad = angle_deg * (3.14159265358979323846f / 180.0f);
    const float half_in = inner_deg * 0.5f * (3.14159265358979323846f / 180.0f);
    const float half_out = outer_deg * 0.5f * (3.14159265358979323846f / 180.0f);
    float cos_in = cosf(half_in);
    float cos_out = cosf(half_out);
    if (cos_in <= cos_out + 1e-5f) cos_in = cos_out + 1e-5f;
    l->dir_x = cosf(rad);
    l->dir_y = sinf(rad);
    l->angle_deg = angle_deg;
    l->cos_inner = cos_in;
    l->cos_outer = cos_out;
}

static uint32_t LightHash(int32_t id)
{
    uint32_t h = (uint32_t)id;
    h ^= h >> 16; h *= 0x7FEB352Du;
    h ^= h >> 15; h *= 0x846CA68Bu;
    h ^= h >> 16;
    return h;
}

static int32_t LightFind(const PbeLightStore *s, int32_t id)
{
    if (!s->table_cap) return -1;
    const uint32_t mask = s->table_cap - 1u;
    for (uint32_t i = LightHash(id) & mask;; i = (i + 1u) & mask) {
        const uint32_t e = s->table[i];
        if (!e) return -1;
        if (s->items[e - 1u].id == id) return (int32_t)(e - 1u);
    }
}

static void LightTablePut(PbeLightStore *s, int32_t id, uint32_t index)
{
    const uint32_t mask = s->table_cap - 1u;
    uint32_t i = LightHash(id) & mask;
    while (s->table[i] && s->items[s->table[i] - 1u].id != id) i = (i + 1u) & mask;
    s->table[i] = index + 1u;
}

/* Garantisce spazio per `extra` nuove luci (array e tabella, carico <= 1/2). */
static int LightReserve(PbeLightStore *s, uint32_t extra)
{
    if (extra > UINT32_MAX / 4u - s->count) return PBE_ERR_OUT_OF_MEMORY;
    const uint32_t need = s->count + extra;
    if (need > s->cap) {
        uint32_t cap = s->cap ? s->cap : 16u;
        while (cap < need) cap *= 2u;
        PbeLight *next = (PbeLight *)realloc(s->items, (size_t)cap * sizeof(*next));
        if (!next) return PBE_ERR_OUT_OF_MEMORY;
        s->items = next;
        s->cap = cap;
    }
    if ((uint64_t)need * 2u > s->table_cap) {
        uint32_t tcap = s->table_cap ? s->table_cap : 32u;
        while ((uint64_t)need * 2u > tcap) tcap *= 2u;
        uint32_t *table = (uint32_t *)calloc(tcap, sizeof(*table));
        if (!table) return PBE_ERR_OUT_OF_MEMORY;
        free(s->table);
        s->table = table;
        s->table_cap = tcap;
        for (uint32_t i = 0; i < s->count; ++i) LightTablePut(s, s->items[i].id, i);
    }
    return PBE_OK;
}

/* Inserimento senza controlli: spazio gia' riservato e ID assente. */
static void LightInsertReserved(PbeLightStore *s, int32_t id, const float *v)
{
    PbeLight *l = &s->items[s->count];
    memset(l, 0, sizeof(*l));
    l->id = id;
    l->x = v[0]; l->y = v[1];
    l->radius = v[2]; l->falloff = v[3];
    l->r = v[4]; l->g = v[5]; l->b = v[6]; l->intensity = v[7];
    l->dir_x = 1.0f; l->dir_y = 0.0f; l->angle_deg = 0.0f;
    l->cos_inner = -2.0f; l->cos_outer = -2.0f;
    l->px = l->x; l->py = l->y;
    l->kind = (uint8_t)PBE_LIGHT_FREE;
    l->visible = 1u;
    LightTablePut(s, id, s->count);
    ++s->count;
}

/* Cancellazione con backward-shift: nessuna tombstone, ricerche sempre brevi. */
static void LightTableErase(PbeLightStore *s, int32_t id)
{
    const uint32_t mask = s->table_cap - 1u;
    uint32_t i = LightHash(id) & mask;
    while (s->items[s->table[i] - 1u].id != id) i = (i + 1u) & mask;
    uint32_t j = i;
    for (;;) {
        j = (j + 1u) & mask;
        const uint32_t e = s->table[j];
        if (!e) break;
        const uint32_t home = LightHash(s->items[e - 1u].id) & mask;
        /* sposta e in i se la sua posizione naturale non sta in (i, j] */
        if ((j > i && (home <= i || home > j)) || (j < i && (home <= i && home > j))) {
            s->table[i] = e;
            i = j;
        }
    }
    s->table[i] = 0u;
}

static void LightRemoveAt(PbeLightStore *s, uint32_t index)
{
    PbeLight *l = &s->items[index];
    if (l->kind != PBE_LIGHT_FREE) --s->attached;
    LightTableErase(s, l->id);
    const uint32_t last = s->count - 1u;
    if (index != last) {
        s->items[index] = s->items[last];
        LightTablePut(s, s->items[index].id, index);
    }
    --s->count;
}

static void LightStoreFree(PbeLightStore *s)
{
    free(s->items); free(s->table);
    free(s->snap_ids); free(s->snap_index); free(s->snap_xywh); free(s->snap_state);
    memset(s, 0, sizeof(*s));
}

/* --- operazioni singole: valori di ritorno PBE_* come i widget ------------ */

static int LightCreate(PbeLightStore *s, int32_t id, const float *v)
{
    if (!LightValidRecord(v)) return PBE_ERR_INVALID_ARG;
    if (LightFind(s, id) >= 0) return PBE_ERR_DUPLICATE_ID;
    int rc = LightReserve(s, 1u);
    if (rc != PBE_OK) return rc;
    LightInsertReserved(s, id, v);
    ++s->version;
    return PBE_OK;
}

static int LightCreateSpot(PbeLightStore *s, int32_t id, const float *v,
                           float angle_deg, float inner_deg, float outer_deg)
{
    if (!LightValidRecord(v) || !LightValidSpot(angle_deg, inner_deg, outer_deg))
        return PBE_ERR_INVALID_ARG;
    if (LightFind(s, id) >= 0) return PBE_ERR_DUPLICATE_ID;
    int rc = LightReserve(s, 1u);
    if (rc != PBE_OK) return rc;
    LightInsertReserved(s, id, v);
    LightFillSpot(&s->items[s->count - 1u], angle_deg, inner_deg, outer_deg);
    ++s->version;
    return PBE_OK;
}

static int LightSetSpotDirection(PbeLightStore *s, int32_t id, float angle_deg, int *changed)
{
    if (changed) *changed = 0;
    if (!isfinite(angle_deg)) return PBE_ERR_INVALID_ARG;
    const int32_t index = LightFind(s, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    PbeLight *l = &s->items[index];
    if (l->cos_outer <= -1.5f) return PBE_ERR_INVALID_ARG;
    const float rad = angle_deg * (3.14159265358979323846f / 180.0f);
    const float dx = cosf(rad), dy = sinf(rad);
    if (l->dir_x != dx || l->dir_y != dy || l->angle_deg != angle_deg) {
        l->dir_x = dx; l->dir_y = dy; l->angle_deg = angle_deg;
        ++s->version;
        if (changed) *changed = 1;
    }
    return PBE_OK;
}

static int LightSetSpotCone(PbeLightStore *s, int32_t id,
                          float inner_deg, float outer_deg, int *changed)
{
    if (changed) *changed = 0;
    if (!LightValidSpot(0.0f, inner_deg, outer_deg)) return PBE_ERR_INVALID_ARG;
    const int32_t index = LightFind(s, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    PbeLight *l = &s->items[index];
    if (l->cos_outer <= -1.5f) return PBE_ERR_INVALID_ARG;
    const float half_in = inner_deg * 0.5f * (3.14159265358979323846f / 180.0f);
    const float half_out = outer_deg * 0.5f * (3.14159265358979323846f / 180.0f);
    float cos_in = cosf(half_in);
    float cos_out = cosf(half_out);
    if (cos_in <= cos_out + 1e-5f) cos_in = cos_out + 1e-5f;
    if (l->cos_inner != cos_in || l->cos_outer != cos_out) {
        l->cos_inner = cos_in; l->cos_outer = cos_out;
        ++s->version;
        if (changed) *changed = 1;
    }
    return PBE_OK;
}

/* Applica i gruppi di `mask` a una luce. Ritorna 1 se qualcosa e' cambiato. */
static int LightApply(PbeLightStore *s, PbeLight *l, uint32_t mask, const float *v)
{
    int changed = 0;
    const float *p = v;
    if (mask & PBE_LIGHT_DATA_POSITION) {
        if (l->x != p[0] || l->y != p[1]) {
            if (l->kind == PBE_LIGHT_FREE) { l->px = p[0]; l->py = p[1]; }
            else { l->px += p[0] - l->x; l->py += p[1] - l->y; }
            l->x = p[0]; l->y = p[1];
            changed = 1;
        }
        p += 2;
    }
    if (mask & PBE_LIGHT_DATA_SIZE) {
        if (l->radius != p[0] || l->falloff != p[1]) {
            l->radius = p[0]; l->falloff = p[1]; changed = 1;
        }
        p += 2;
    }
    if (mask & PBE_LIGHT_DATA_COLOR) {
        if (l->r != p[0] || l->g != p[1] || l->b != p[2] || l->intensity != p[3]) {
            l->r = p[0]; l->g = p[1]; l->b = p[2]; l->intensity = p[3]; changed = 1;
        }
    }
    if (changed) ++s->version;
    return changed;
}

static uint32_t LightMaskFloats(uint32_t mask)
{
    return ((mask & PBE_LIGHT_DATA_POSITION) ? 2u : 0u) +
           ((mask & PBE_LIGHT_DATA_SIZE) ? 2u : 0u) +
           ((mask & PBE_LIGHT_DATA_COLOR) ? 4u : 0u);
}

static int LightValidMasked(uint32_t mask, const float *v)
{
    const float *p = v;
    if (mask & PBE_LIGHT_DATA_POSITION) { if (!LightValidPosition(p[0], p[1])) return 0; p += 2; }
    if (mask & PBE_LIGHT_DATA_SIZE) { if (!LightValidSize(p[0], p[1])) return 0; p += 2; }
    if (mask & PBE_LIGHT_DATA_COLOR) { if (!LightValidColor(p[0], p[1], p[2], p[3])) return 0; }
    return 1;
}

/* Ritorna PBE_OK, PBE_ERR_NOT_FOUND o PBE_ERR_INVALID_ARG; *changed opzionale. */
static int LightUpdate(PbeLightStore *s, int32_t id, uint32_t mask, const float *v, int *changed)
{
    if (!LightValidMasked(mask, v)) return PBE_ERR_INVALID_ARG;
    const int32_t index = LightFind(s, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    const int c = LightApply(s, &s->items[index], mask, v);
    if (changed) *changed = c;
    return PBE_OK;
}

static int LightRemove(PbeLightStore *s, int32_t id)
{
    const int32_t index = LightFind(s, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    LightRemoveAt(s, (uint32_t)index);
    ++s->version;
    return PBE_OK;
}

/* Aggancio: la luce segue il centro del widget + (offset_x, offset_y). */
static int LightAttach(PbeLightStore *s, int32_t id, uint32_t kind, int32_t target,
                       float offset_x, float offset_y)
{
    if (kind >= PBE_LIGHT_KIND_COUNT || !LightValidPosition(offset_x, offset_y))
        return PBE_ERR_INVALID_ARG;
    const int32_t index = LightFind(s, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    PbeLight *l = &s->items[index];
    if (l->kind == PBE_LIGHT_FREE) ++s->attached;
    l->kind = (uint8_t)kind;
    l->target_id = target;
    l->target_gen = 0u;
    l->x = offset_x;
    l->y = offset_y;
    l->visible = 0u; /* fino alla prima risoluzione: nessun frame nella posizione sbagliata */
    ++s->version;
    return PBE_OK;
}

static void LightSetTargetGen(PbeLightStore *s, int32_t id, uint64_t gen)
{
    const int32_t index = LightFind(s, id);
    if (index >= 0) s->items[index].target_gen = gen;
}

/* Sgancio: la luce resta dov'era (nessun salto), torna libera. */
static int LightDetach(PbeLightStore *s, int32_t id)
{
    const int32_t index = LightFind(s, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    PbeLight *l = &s->items[index];
    if (l->kind == PBE_LIGHT_FREE) return PBE_OK;
    --s->attached;
    l->kind = (uint8_t)PBE_LIGHT_FREE;
    l->x = l->px;
    l->y = l->py;
    l->visible = 1u;
    ++s->version;
    return PBE_OK;
}

/* --- batch MAX: un passaggio Python->C per gruppo ------------------------ */

static int LightBatchCountOk(uint32_t count) { return count <= (uint32_t)INT_MAX; }

/* Creazione atomica: tutto o niente (validazione, duplicati, memoria). */
static int LightCreateBatch(PbeLightStore *s, const int32_t *ids, int32_t first_id,
                            int range, uint32_t count, const float *data)
{
    if (!LightBatchCountOk(count)) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (!data || (!range && !ids)) return PBE_ERR_INVALID_ARG;
    if (range && (int64_t)first_id + (int64_t)count - 1 > (int64_t)INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i)
        if (!LightValidRecord(data + (size_t)i * PBE_LIGHT_RECORD)) return PBE_ERR_INVALID_ARG;
    int rc = LightReserve(s, count);
    if (rc != PBE_OK) return rc;
    const uint32_t before = s->count;
    for (uint32_t i = 0; i < count; ++i) {
        const int32_t id = range ? (int32_t)(first_id + (int32_t)i) : ids[i];
        if (LightFind(s, id) >= 0) {
            /* rollback: rimuove solo quanto creato da questa chiamata */
            while (s->count > before) LightRemoveAt(s, s->count - 1u);
            return PBE_ERR_DUPLICATE_ID;
        }
        LightInsertReserved(s, id, data + (size_t)i * PBE_LIGHT_RECORD);
    }
    ++s->version;
    return (int)count;
}

static int LightCreateSpotBatch(PbeLightStore *s, const int32_t *ids, int32_t first_id,
                                int range, uint32_t count, const float *data)
{
    if (!LightBatchCountOk(count)) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (!data || (!range && !ids)) return PBE_ERR_INVALID_ARG;
    if (range && (int64_t)first_id + (int64_t)count - 1 > (int64_t)INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const float *rec = data + (size_t)i * PBE_SPOT_LIGHT_RECORD;
        if (!LightValidRecord(rec) || !LightValidSpot(rec[8], rec[9], rec[10]))
            return PBE_ERR_INVALID_ARG;
    }
    int rc = LightReserve(s, count);
    if (rc != PBE_OK) return rc;
    const uint32_t before = s->count;
    for (uint32_t i = 0; i < count; ++i) {
        const int32_t id = range ? (int32_t)(first_id + (int32_t)i) : ids[i];
        const float *rec = data + (size_t)i * PBE_SPOT_LIGHT_RECORD;
        if (LightFind(s, id) >= 0) {
            while (s->count > before) LightRemoveAt(s, s->count - 1u);
            return PBE_ERR_DUPLICATE_ID;
        }
        LightInsertReserved(s, id, rec);
        LightFillSpot(&s->items[s->count - 1u], rec[8], rec[9], rec[10]);
    }
    ++s->version;
    return (int)count;
}

/* Aggiornamento: ID assenti ignorati; ritorna il numero di luci trovate. */
static int LightDataBatch(PbeLightStore *s, const int32_t *ids, int32_t first_id,
                          int range, uint32_t count, uint32_t mask, const float *data,
                          int *changed)
{
    const int trusted = (mask & PBE_LIGHT_DATA_TRUSTED) != 0u;
    if (changed) *changed = 0;
    if ((mask & ~(PBE_LIGHT_DATA_ALL | PBE_LIGHT_DATA_TRUSTED)) != 0u)
        return PBE_ERR_INVALID_ARG;
    mask &= PBE_LIGHT_DATA_ALL;
    const uint32_t stride = LightMaskFloats(mask);
    int applied = 0, any = 0;
    if (!LightBatchCountOk(count) || !stride) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (!data || (!range && !ids)) return PBE_ERR_INVALID_ARG;
    if (range && (int64_t)first_id + (int64_t)count - 1 > (int64_t)INT32_MAX)
        return PBE_ERR_INVALID_ARG;
    if (!trusted)
        for (uint32_t i = 0; i < count; ++i)
            if (!LightValidMasked(mask, data + (size_t)i * stride)) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const int32_t id = range ? (int32_t)((int64_t)first_id + i) : ids[i];
        const int32_t index = LightFind(s, id);
        if (index < 0) continue;
        any |= LightApply(s, &s->items[index], mask, data + (size_t)i * stride);
        ++applied;
    }
    if (changed) *changed = any;
    return applied;
}

static int LightRemoveBatch(PbeLightStore *s, const int32_t *ids, uint32_t count)
{
    int removed = 0;
    if (!LightBatchCountOk(count)) return PBE_ERR_INVALID_ARG;
    if (count && !ids) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const int32_t index = LightFind(s, ids[i]);
        if (index < 0) continue;
        LightRemoveAt(s, (uint32_t)index);
        ++removed;
    }
    if (removed) ++s->version;
    return removed;
}

/* offsets_xy opzionale (NULL = centro esatto); ritorna le luci agganciate. */
static int LightAttachBatch(PbeLightStore *s, const int32_t *ids, uint32_t count,
                            uint32_t kind, const int32_t *targets, const float *offsets_xy)
{
    int applied = 0;
    if (!LightBatchCountOk(count) || kind >= PBE_LIGHT_KIND_COUNT) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (!ids || !targets) return PBE_ERR_INVALID_ARG;
    if (offsets_xy)
        for (uint32_t i = 0; i < count; ++i)
            if (!LightValidPosition(offsets_xy[2u * i], offsets_xy[2u * i + 1u]))
                return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const float ox = offsets_xy ? offsets_xy[2u * i] : 0.0f;
        const float oy = offsets_xy ? offsets_xy[2u * i + 1u] : 0.0f;
        if (LightAttach(s, ids[i], kind, targets[i], ox, oy) == PBE_OK) ++applied;
    }
    return applied;
}

/* --- per frame: aggancio ai widget, poi impacchettamento GPU ------------- */

static int LightSnapReserve(PbeLightStore *s, uint32_t need)
{
    if (need <= s->snap_cap) return 1;
    uint32_t cap = s->snap_cap ? s->snap_cap : 16u;
    while (cap < need) { if (cap > UINT32_MAX / 2u) return 0; cap *= 2u; }
    int32_t *ids = (int32_t *)realloc(s->snap_ids, (size_t)cap * sizeof(*ids));
    if (ids) s->snap_ids = ids;
    uint32_t *index = (uint32_t *)realloc(s->snap_index, (size_t)cap * sizeof(*index));
    if (index) s->snap_index = index;
    float *xywh = (float *)realloc(s->snap_xywh, (size_t)cap * 4u * sizeof(*xywh));
    if (xywh) s->snap_xywh = xywh;
    uint8_t *state = (uint8_t *)realloc(s->snap_state, (size_t)cap);
    if (state) s->snap_state = state;
    if (!ids || !index || !xywh || !state) return 0;
    s->snap_cap = cap;
    return 1;
}

/* Una chiamata nativa per tipo di widget, mai una per luce. Le luci il cui
 * widget non esiste piu' vengono rimosse (come le coppie collider); un widget
 * nascosto spegne la luce finche' non torna visibile. Ritorna 1 se qualcosa
 * e' cambiato, 0 se no, -1 se mancano memoria o scene. */
static int LightResolveTargetsEx(PbeLightStore *s, PbeLightSnapshotFn snapshot,
                                 PbeLightGenFn gen_fn)
{
    int changed = 0, failed = 0;
    if (!s->attached) return 0;
    if (!LightSnapReserve(s, s->attached)) return -1;
    for (unsigned kind = 0; kind < PBE_LIGHT_KIND_COUNT; ++kind) {
        uint32_t n = 0;
        for (uint32_t i = 0; i < s->count; ++i) {
            if (s->items[i].kind != kind) continue;
            s->snap_ids[n] = s->items[i].target_id;
            s->snap_index[n] = i;
            ++n;
        }
        if (!n) continue;
        if (snapshot(kind, s->snap_ids, n, s->snap_xywh, s->snap_state) != (int)n) {
            failed = 1;
            continue;
        }
        for (uint32_t k = 0; k < n; ++k) {
            PbeLight *l = &s->items[s->snap_index[k]];
            const float *b = s->snap_xywh + (size_t)k * 4u;
            const uint8_t st = s->snap_state[k];
            uint64_t cur_gen = gen_fn ? gen_fn(kind, l->target_id) : 0u;
            if ((st & 1u) && gen_fn && l->target_gen == 0u && cur_gen != 0u)
                l->target_gen = cur_gen;
            if (!(st & 1u) || (gen_fn && l->target_gen && cur_gen != l->target_gen)) {
                l->kind = (uint8_t)(PBE_LIGHT_FREE - 1u);
                continue;
            }
            const float px = b[0] + b[2] * 0.5f + l->x;
            const float py = b[1] + b[3] * 0.5f + l->y;
            const uint8_t vis = (st & 2u) ? 1u : 0u;
            if (l->px != px || l->py != py || l->visible != vis) {
                l->px = px; l->py = py; l->visible = vis; changed = 1;
            }
        }
    }
    /* rimozioni in coda, dall'ultima alla prima: gli indici restano validi */
    for (uint32_t i = s->count; i-- > 0;) {
        if (s->items[i].kind == (uint8_t)(PBE_LIGHT_FREE - 1u)) {
            s->items[i].kind = 0u; /* LightRemoveAt decrementa attached */
            LightRemoveAt(s, i);
            changed = 1;
        }
    }
    if (changed) ++s->version;
    return failed ? -1 : changed;
}

static inline int LightResolveTargets(PbeLightStore *s, PbeLightSnapshotFn snapshot)
{
    return LightResolveTargetsEx(s, snapshot, NULL);
}

/* Scrive le luci che contribuiscono al rettangolo mondo [min_x,max_x]x[min_y,max_y]:
 * intensita'/colore nulli, widget nascosto o cerchio fuori dal frustum non costano nulla alla GPU. */
static uint32_t LightVisibleCountBounds(const PbeLightStore *s,
                                        float min_x, float min_y,
                                        float max_x, float max_y)
{
    uint32_t n = 0u;
    for (uint32_t i = 0u; i < s->count; ++i) {
        const PbeLight *l = &s->items[i];
        if (!l->visible || l->intensity == 0.0f ||
            (l->r == 0.0f && l->g == 0.0f && l->b == 0.0f)) continue;
        if (l->px + l->radius <= min_x || l->py + l->radius <= min_y ||
            l->px - l->radius >= max_x || l->py - l->radius >= max_y) continue;
        ++n;
    }
    return n;
}

static uint32_t LightPackBounds(const PbeLightStore *s, uint8_t *out,
                                float min_x, float min_y,
                                float max_x, float max_y)
{
    uint32_t n = 0;
    for (uint32_t i = 0; i < s->count; ++i) {
        const PbeLight *l = &s->items[i];
        float rec[12];
        if (!l->visible || l->intensity == 0.0f ||
            (l->r == 0.0f && l->g == 0.0f && l->b == 0.0f)) continue;
        if (l->px + l->radius <= min_x || l->py + l->radius <= min_y ||
            l->px - l->radius >= max_x || l->py - l->radius >= max_y) continue;
        rec[0] = l->px; rec[1] = l->py; rec[2] = l->radius; rec[3] = l->falloff;
        rec[4] = l->r * l->intensity; rec[5] = l->g * l->intensity;
        rec[6] = l->b * l->intensity; rec[7] = l->cos_inner;
        rec[8] = l->dir_x; rec[9] = l->dir_y; rec[10] = l->cos_outer; rec[11] = 0.0f;
        memcpy(out + (size_t)n * PBE_LIGHT_GPU_BYTES, rec, PBE_LIGHT_GPU_BYTES);
        ++n;
    }
    return n;
}

static uint32_t LightPack(const PbeLightStore *s, uint8_t *out, float vw, float vh)
{
    return LightPackBounds(s, out, 0.0f, 0.0f, vw, vh);
}

