#define PBE_WORLD_BUILD
#include "pbe_world.h"

#include <math.h>
#include <float.h>
#include <limits.h>
#include "pbe_mem.inc"

#define WORLD_TYPE_COUNT 4u
#define WORLD_RECORD_FLOATS 8u
#define WORLD_MIN_DISTANCE 0.5f
#define PBE_WORLD_LIMIT_ORBITS        0u
#define PBE_WORLD_LIMIT_CHAINS        1u
#define PBE_WORLD_LIMIT_CHAIN_HISTORY 2u
#define PBE_QUERY_RECT           0x01u
#define PBE_QUERY_TEXT           0x02u
#define PBE_QUERY_SPRITE         0x04u
#define PBE_QUERY_LINE           0x08u
#define PBE_QUERY_ALL            0x0Fu
#define PBE_QUERY_INCLUDE_HIDDEN 0x100u

static uint32_t g_limit_orbits;
static uint32_t g_limit_chains;
static uint32_t g_limit_chain_history;
static uint16_t g_world_active_tag;
static uint64_t g_world_peak_bytes;

typedef struct WorldAttachRecord {
    uint32_t child_type;
    int32_t child_id;
    uint32_t parent_type;
    int32_t parent_id;
    float off_x;
    float off_y;
    float off_rot; /* radians */
    uint32_t flags; /* PBE_ATTACH_POS / PBE_ATTACH_ROT / PBE_ATTACH_ALL */
    uint32_t child_snapshot;
    uint32_t parent_snapshot;
    uint16_t tag;
} WorldAttachRecord;

typedef struct WorldAttachRotUpdate {
    uint32_t type;
    int32_t id;
    float degrees;
} WorldAttachRotUpdate;

PBE_SCENE_API int RectRotation(int32_t id, float degrees);
PBE_TEXT_API int TextRotation(int32_t id, float degrees);
PBE_SPRITE_API int SpriteRotation(int32_t id, float degrees);
PBE_LINE_API int LineRotation(int32_t id, float degrees);

static WorldAttachRecord *g_attaches;
static uint32_t g_attach_count;
static uint32_t g_attach_capacity;
static WorldAttachRotUpdate *g_attach_rot_updates;
static uint32_t g_attach_rot_count;
static uint32_t g_attach_rot_capacity;

static int SetRotationOne(uint32_t type, int32_t id, float degrees)
{
    switch (type) {
    case PBE_WORLD_RECT:   return RectRotation(id, degrees);
    case PBE_WORLD_TEXT:   return TextRotation(id, degrees);
    case PBE_WORLD_SPRITE: return SpriteRotation(id, degrees);
    case PBE_WORLD_LINE:   return LineRotation(id, degrees);
    default: return PBE_ERR_INVALID_ARG;
    }
}

static void AttachRemoveAt(uint32_t idx)
{
    if (idx < g_attach_count) {
        g_attaches[idx] = g_attaches[--g_attach_count];
    }
}

static int AttachFindLocked(uint32_t child_type, int32_t child_id)
{
    for (uint32_t i = 0u; i < g_attach_count; ++i) {
        if (g_attaches[i].child_type == child_type && g_attaches[i].child_id == child_id)
            return (int)i;
    }
    return -1;
}

typedef struct WorldOrbitRecord {
    int32_t object_id;
    int32_t target_id;
    uint32_t object_type;
    uint32_t target_type;
    float radius;
    float speed;
    double phase;
    uint32_t object_snapshot;
    uint32_t target_snapshot;
    uint16_t tag;
} WorldOrbitRecord;

typedef struct WorldPoint {
    float x;
    float y;
    double distance;
} WorldPoint;

typedef struct WorldChainRecord {
    int32_t chain_id;
    int32_t head_id;
    uint32_t type;
    uint32_t segment_count;
    uint32_t segment_capacity;
    int32_t *segment_ids;
    uint32_t *segment_snapshots;
    float spacing;
    WorldPoint *history;
    uint32_t history_count;
    uint32_t history_capacity;
    double total_distance;
    uint32_t head_snapshot;
    uint16_t tag;
} WorldChainRecord;

typedef struct WorldSnapshotSet {
    int32_t *ids;
    float *xywh;
    uint8_t *state;
    uint32_t count;
    uint32_t capacity;
} WorldSnapshotSet;

typedef struct WorldMoveSet {
    int32_t *ids;
    float *data;
    uint32_t count;
    uint32_t capacity;
} WorldMoveSet;

typedef struct WorldOrbitHashSlot {
    uint32_t type;
    int32_t id;
    uint32_t orbit_index; /* UINT32_MAX = empty */
} WorldOrbitHashSlot;

typedef struct WorldSnapHashSlot {
    uint32_t gen;
    uint32_t type;
    int32_t id;
    uint32_t snap_index;
} WorldSnapHashSlot;

PBE_LINE_API int LineIntersectsWidget(int32_t id, uint32_t kind,
                                      int32_t target_id, uint32_t threshold);

static INIT_ONCE g_once = INIT_ONCE_STATIC_INIT;
static CRITICAL_SECTION g_lock;
static CRITICAL_SECTION g_step_lock;
static WorldOrbitRecord *g_orbits;
static uint32_t g_orbit_count;
static uint32_t g_orbit_capacity;
static WorldOrbitHashSlot *g_orbit_hash;
static uint32_t g_orbit_hash_capacity;
static uint32_t g_orbit_hash_count;
static WorldSnapHashSlot *g_snap_hash;
static uint32_t g_snap_hash_capacity;
static uint32_t g_snap_hash_count;
static uint32_t g_snap_gen;
static WorldChainRecord *g_chains;
static uint32_t g_chain_count;
static uint32_t g_chain_capacity;
static WorldSnapshotSet g_snapshots[WORLD_TYPE_COUNT];
static WorldMoveSet g_moves[WORLD_TYPE_COUNT];
static PbeNotifyFn g_notify;
static void *g_notify_ctx;
static LARGE_INTEGER g_qpc_frequency;
static LARGE_INTEGER g_last_counter;
static int g_clock_valid;
static volatile LONG g_has_motion = 0;

static BOOL CALLBACK WorldInitialize(PINIT_ONCE once, PVOID parameter, PVOID *context)
{
    (void)once;
    (void)parameter;
    (void)context;
    InitializeCriticalSection(&g_lock);
    InitializeCriticalSection(&g_step_lock);
    if (!QueryPerformanceFrequency(&g_qpc_frequency) ||
        g_qpc_frequency.QuadPart <= 0) {
        DeleteCriticalSection(&g_step_lock);
        DeleteCriticalSection(&g_lock);
        return FALSE;
    }
    return TRUE;
}

static int WorldEnsure(void)
{
    return InitOnceExecuteOnce(&g_once, WorldInitialize, NULL, NULL) != 0;
}

static int WorldTypeValid(uint32_t type)
{
    return type < WORLD_TYPE_COUNT;
}

static int WorldFinite(float value)
{
    return value <= FLT_MAX && value >= -FLT_MAX;
}

static int SnapshotBatch(uint32_t type, const int32_t *ids, uint32_t count,
                         float *xywh, uint8_t *state)
{
    switch (type) {
    case PBE_WORLD_RECT:
        return PbeRectSnapshotBatch(ids, count, xywh, state);
    case PBE_WORLD_TEXT:
        return PbeTextSnapshotBatch(ids, count, xywh, state);
    case PBE_WORLD_SPRITE:
        return PbeSpriteSnapshotBatch(ids, count, xywh, state);
    case PBE_WORLD_LINE:
        return PbeLineSnapshotBatch(ids, count, xywh, state);
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

static int SnapshotRotationBatch(uint32_t type, const int32_t *ids, uint32_t count,
                                 float *rotation)
{
    switch (type) {
    case PBE_WORLD_RECT:
        return PbeRectSnapshotRotationBatch(ids, count, rotation);
    case PBE_WORLD_TEXT:
        return PbeTextSnapshotRotationBatch(ids, count, rotation);
    case PBE_WORLD_SPRITE:
        return PbeSpriteSnapshotRotationBatch(ids, count, rotation);
    case PBE_WORLD_LINE:
        return PbeLineSnapshotRotationBatch(ids, count, rotation);
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

static int DataBatch(uint32_t type, const int32_t *ids, uint32_t count,
                     const float *data)
{
    switch (type) {
    case PBE_WORLD_RECT:
        return RectDataBatch(ids, count, PBE_DATA_POSITION, data);
    case PBE_WORLD_TEXT:
        return TextDataBatch(ids, count, PBE_DATA_POSITION, data);
    case PBE_WORLD_SPRITE:
        return SpriteDataBatch(ids, count, PBE_DATA_POSITION, data);
    case PBE_WORLD_LINE:
        return LineDataBatch(ids, count, PBE_DATA_POSITION, data);
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

static int StopBatch(uint32_t type, const int32_t *ids, uint32_t count)
{
    switch (type) {
    case PBE_WORLD_RECT:
        return RectStopBatch(ids, count, MOVE_X | MOVE_Y);
    case PBE_WORLD_TEXT:
        return TextStopBatch(ids, count, MOVE_X | MOVE_Y);
    case PBE_WORLD_SPRITE:
        return SpriteStopBatch(ids, count, MOVE_X | MOVE_Y);
    case PBE_WORLD_LINE:
        return LineStopBatch(ids, count, MOVE_X | MOVE_Y);
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

static int PathStopBatch(uint32_t type, const int32_t *ids, uint32_t count)
{
    switch (type) {
    case PBE_WORLD_RECT:
        return RectPathStopBatch(ids, count);
    case PBE_WORLD_TEXT:
        return TextPathStopBatch(ids, count);
    case PBE_WORLD_SPRITE:
        return SpritePathStopBatch(ids, count);
    case PBE_WORLD_LINE:
        return LinePathStopBatch(ids, count);
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

static int EnsureArray(void **memory, uint32_t *capacity, uint32_t needed,
                       size_t element_size)
{
    uint32_t next;
    void *grown;
    if (needed <= *capacity) return 1;
    next = *capacity ? *capacity : 16u;
    while (next < needed) {
        if (next > UINT32_MAX / 2u) {
            next = needed;
            break;
        }
        next *= 2u;
    }
    if ((size_t)next > SIZE_MAX / element_size) return 0;
    grown = realloc(*memory, (size_t)next * element_size);
    if (!grown) return 0;
    *memory = grown;
    *capacity = next;
    return 1;
}

static void ChainClear(WorldChainRecord *chain)
{
    free(chain->segment_ids);
    free(chain->segment_snapshots);
    free(chain->history);
    memset(chain, 0, sizeof(*chain));
}

static void WorldSyncHasMotionLocked(void)
{
    LONG active = (g_attach_count != 0u) ? 1 : 0;
    for (uint32_t i = 0; !active && i < g_chain_count; ++i) {
        if (g_chains[i].segment_count != 0u) {
            active = 1;
            break;
        }
    }
    if (!active) {
        for (uint32_t i = 0; i < g_orbit_count; ++i) {
            if (g_orbits[i].speed != 0.0f) {
                active = 1;
                break;
            }
        }
    }
    InterlockedExchange(&g_has_motion, active);
}

static void WorldClearLocked(void)
{
    uint32_t i;
    for (i = 0; i < g_chain_count; ++i) ChainClear(&g_chains[i]);
    free(g_chains);
    free(g_orbits);
    free(g_orbit_hash);
    free(g_snap_hash);
    g_chains = NULL;
    g_chain_count = g_chain_capacity = 0u;
    g_orbits = NULL;
    g_orbit_count = g_orbit_capacity = 0u;
    g_orbit_hash = NULL;
    g_orbit_hash_capacity = g_orbit_hash_count = 0u;
    g_snap_hash = NULL;
    g_snap_hash_capacity = g_snap_hash_count = g_snap_gen = 0u;
    /* Anche i buffer di lavoro per tipo (istantanee e movimenti di frame):
       prima restavano allocati dopo la chiusura del renderer. */
    for (i = 0; i < WORLD_TYPE_COUNT; ++i) {
        free(g_snapshots[i].ids); free(g_snapshots[i].xywh); free(g_snapshots[i].state);
        free(g_moves[i].ids); free(g_moves[i].data);
        memset(&g_snapshots[i], 0, sizeof(g_snapshots[i]));
        memset(&g_moves[i], 0, sizeof(g_moves[i]));
    }
    g_clock_valid = 0;
    InterlockedExchange(&g_has_motion, 0);
}

static void WorldNotifyMotion(void)
{
    PbeNotifyFn notify;
    void *ctx;
    EnterCriticalSection(&g_lock);
    notify = g_notify;
    ctx = g_notify_ctx;
    LeaveCriticalSection(&g_lock);
    if (notify) {
        (void)notify(ctx, PBE_NOTIFY_RENDER);
        (void)notify(ctx, PBE_NOTIFY_MOTION);
    }
}

static int SnapshotEnsure(uint32_t type, uint32_t needed)
{
    WorldSnapshotSet *set = &g_snapshots[type];
    uint32_t next;
    int32_t *ids;
    float *xywh;
    uint8_t *state;
    size_t xywh_bytes;
    if (needed <= set->capacity) return 1;
    next = set->capacity ? set->capacity : 16u;
    while (next < needed) {
        if (next > UINT32_MAX / 2u) { next = needed; break; }
        next *= 2u;
    }
    if (!CheckedMulSize((size_t)next, 4u * sizeof(float), &xywh_bytes)) return 0;
    ids = (int32_t *)realloc(set->ids, (size_t)next * sizeof(int32_t));
    if (!ids) return 0;
    set->ids = ids;
    xywh = (float *)realloc(set->xywh, xywh_bytes);
    if (!xywh) return 0;
    set->xywh = xywh;
    state = (uint8_t *)realloc(set->state, (size_t)next);
    if (!state) return 0;
    set->state = state;
    set->capacity = next;
    return 1;
}

static int MoveEnsure(uint32_t type, uint32_t needed)
{
    WorldMoveSet *set = &g_moves[type];
    uint32_t next;
    int32_t *ids;
    float *data;
    size_t data_bytes;
    if (needed <= set->capacity) return 1;
    next = set->capacity ? set->capacity : 16u;
    while (next < needed) {
        if (next > UINT32_MAX / 2u) { next = needed; break; }
        next *= 2u;
    }
    if (!CheckedMulSize((size_t)next,
                        WORLD_RECORD_FLOATS * sizeof(float), &data_bytes))
        return 0;
    ids = (int32_t *)realloc(set->ids, (size_t)next * sizeof(int32_t));
    if (!ids) return 0;
    set->ids = ids;
    data = (float *)realloc(set->data, data_bytes);
    if (!data) return 0;
    set->data = data;
    set->capacity = next;
    return 1;
}

static uint32_t SnapshotAppend(uint32_t type, int32_t id)
{
    WorldSnapshotSet *set = &g_snapshots[type];
    uint32_t index = set->count++;
    set->ids[index] = id;
    return index;
}

static uint32_t MoveAppend(uint32_t type, int32_t id, float x, float y)
{
    WorldMoveSet *set = &g_moves[type];
    uint32_t index = set->count++;
    float *record = set->data + (size_t)index * WORLD_RECORD_FLOATS;
    set->ids[index] = id;
    record[0] = x;
    record[1] = y;
    record[2] = record[3] = 0.0f;
    record[4] = record[5] = record[6] = record[7] = 0.0f;
    return index;
}

static int CompareI32(const void *left, const void *right)
{
    const int32_t a = *(const int32_t *)left;
    const int32_t b = *(const int32_t *)right;
    return (a > b) - (a < b);
}

typedef struct WorldObjectKey {
    uint32_t type;
    int32_t id;
} WorldObjectKey;

static int CompareWorldObjectKey(const void *left, const void *right)
{
    const WorldObjectKey *a = (const WorldObjectKey *)left;
    const WorldObjectKey *b = (const WorldObjectKey *)right;
    if (a->type != b->type) return (a->type > b->type) - (a->type < b->type);
    return (a->id > b->id) - (a->id < b->id);
}

static uint32_t OrbitHashMix(uint32_t type, int32_t id)
{
    uint32_t h = (uint32_t)id ^ (type * 0x9E3779B9u);
    h ^= h >> 16; h *= 0x7FEB352Du;
    h ^= h >> 15; h *= 0x846CA68Bu;
    h ^= h >> 16;
    return h;
}

static uint32_t OrbitHashFindEntry(uint32_t type, int32_t id)
{
    uint32_t mask, idx, probes;
    if (!g_orbit_hash_capacity) return UINT32_MAX;
    mask = g_orbit_hash_capacity - 1u;
    idx = OrbitHashMix(type, id) & mask;
    for (probes = 0u; probes < g_orbit_hash_capacity; ++probes) {
        const WorldOrbitHashSlot *slot = &g_orbit_hash[idx];
        if (slot->orbit_index == UINT32_MAX) return UINT32_MAX;
        if (slot->type == type && slot->id == id) return idx;
        idx = (idx + 1u) & mask;
    }
    return UINT32_MAX;
}

static uint32_t OrbitHashFind(uint32_t type, int32_t id)
{
    uint32_t entry = OrbitHashFindEntry(type, id);
    return entry == UINT32_MAX ? UINT32_MAX : g_orbit_hash[entry].orbit_index;
}

static int OrbitHashResize(uint32_t new_cap)
{
    size_t bytes;
    WorldOrbitHashSlot *slots;
    uint32_t mask;
    if (new_cap < MIN_CAPACITY) new_cap = MIN_CAPACITY;
    if (!CheckedMulSize((size_t)new_cap, sizeof(*slots), &bytes)) return 0;
    slots = (WorldOrbitHashSlot *)malloc(bytes);
    if (!slots) return 0;
    for (uint32_t i = 0u; i < new_cap; ++i)
        slots[i].orbit_index = UINT32_MAX;
    mask = new_cap - 1u;
    for (uint32_t i = 0u; i < g_orbit_count; ++i) {
        const uint32_t type = g_orbits[i].object_type;
        const int32_t id = g_orbits[i].object_id;
        uint32_t idx = OrbitHashMix(type, id) & mask;
        while (slots[idx].orbit_index != UINT32_MAX)
            idx = (idx + 1u) & mask;
        slots[idx].type = type;
        slots[idx].id = id;
        slots[idx].orbit_index = i;
    }
    free(g_orbit_hash);
    g_orbit_hash = slots;
    g_orbit_hash_capacity = new_cap;
    g_orbit_hash_count = g_orbit_count;
    return 1;
}

static int OrbitHashEnsure(uint32_t total_needed)
{
    uint32_t need;
    if (!total_needed) return 1;
    if (total_needed <= g_orbit_hash_capacity / 2u) return 1;
    need = g_orbit_hash_capacity ? g_orbit_hash_capacity * 2u : MIN_CAPACITY;
    while (need / 2u < total_needed) {
        if (need > UINT32_C(0x40000000) / 2u) return 0;
        need *= 2u;
    }
    return OrbitHashResize(need);
}

static void OrbitHashSet(uint32_t type, int32_t id, uint32_t orbit_index)
{
    const uint32_t mask = g_orbit_hash_capacity - 1u;
    uint32_t idx = OrbitHashMix(type, id) & mask;
    for (;;) {
        WorldOrbitHashSlot *slot = &g_orbit_hash[idx];
        if (slot->orbit_index == UINT32_MAX) {
            slot->type = type;
            slot->id = id;
            slot->orbit_index = orbit_index;
            ++g_orbit_hash_count;
            return;
        }
        if (slot->type == type && slot->id == id) {
            slot->orbit_index = orbit_index;
            return;
        }
        idx = (idx + 1u) & mask;
    }
}

static void OrbitHashRemove(uint32_t type, int32_t id)
{
    uint32_t hole = OrbitHashFindEntry(type, id);
    uint32_t mask, scan;
    if (hole == UINT32_MAX) return;
    if (g_orbit_hash_count) --g_orbit_hash_count;
    mask = g_orbit_hash_capacity - 1u;
    scan = (hole + 1u) & mask;
    while (g_orbit_hash[scan].orbit_index != UINT32_MAX) {
        const uint32_t home = OrbitHashMix(g_orbit_hash[scan].type, g_orbit_hash[scan].id) & mask;
        if (((scan - home) & mask) >= ((hole - home) & mask)) {
            g_orbit_hash[hole] = g_orbit_hash[scan];
            hole = scan;
        }
        scan = (scan + 1u) & mask;
    }
    g_orbit_hash[hole].orbit_index = UINT32_MAX;
}

static int SnapHashGrow(void)
{
    uint32_t new_cap = g_snap_hash_capacity ? g_snap_hash_capacity * 2u : MIN_CAPACITY;
    size_t bytes;
    WorldSnapHashSlot *slots;
    uint32_t mask;
    if (g_snap_hash_capacity && new_cap <= g_snap_hash_capacity) return 0;
    if (new_cap > UINT32_C(0x40000000)) return 0;
    if (!CheckedMulSize((size_t)new_cap, sizeof(*slots), &bytes)) return 0;
    slots = (WorldSnapHashSlot *)calloc(1u, bytes);
    if (!slots) return 0;
    mask = new_cap - 1u;
    for (uint32_t i = 0u; i < g_snap_hash_capacity; ++i) {
        if (g_snap_hash[i].gen != g_snap_gen) continue;
        uint32_t idx = OrbitHashMix(g_snap_hash[i].type, g_snap_hash[i].id) & mask;
        while (slots[idx].gen == g_snap_gen) idx = (idx + 1u) & mask;
        slots[idx] = g_snap_hash[i];
    }
    free(g_snap_hash);
    g_snap_hash = slots;
    g_snap_hash_capacity = new_cap;
    return 1;
}

static int SnapTargetFindOrAppend(uint32_t type, int32_t id, uint32_t *out_snap)
{
    uint32_t mask, idx;
    if (g_snap_hash_count + 1u > g_snap_hash_capacity / 2u) {
        if (!SnapHashGrow()) return 0;
    }
    mask = g_snap_hash_capacity - 1u;
    idx = OrbitHashMix(type, id) & mask;
    while (g_snap_hash[idx].gen == g_snap_gen) {
        if (g_snap_hash[idx].type == type && g_snap_hash[idx].id == id) {
            *out_snap = g_snap_hash[idx].snap_index;
            return 1;
        }
        idx = (idx + 1u) & mask;
    }
    if (!SnapshotEnsure(type, g_snapshots[type].count + 1u)) return 0;
    {
        uint32_t snap = SnapshotAppend(type, id);
        g_snap_hash[idx].gen = g_snap_gen;
        g_snap_hash[idx].type = type;
        g_snap_hash[idx].id = id;
        g_snap_hash[idx].snap_index = snap;
        ++g_snap_hash_count;
        *out_snap = snap;
    }
    return 1;
}

/* Crea una copia ordinata degli ID. Ritorna 1, 0 su OOM, -1 se duplicati. */
static int SortedIdsCreate(const int32_t *ids, uint32_t count, int32_t **sorted)
{
    uint32_t i;
    int32_t *copy;
    *sorted = NULL;
    if (!count) return 1;
    if (!ids) return 0;
    copy = (int32_t *)malloc((size_t)count * sizeof(*copy));
    if (!copy) return 0;
    memcpy(copy, ids, (size_t)count * sizeof(*copy));
    qsort(copy, count, sizeof(*copy), CompareI32);
    for (i = 1u; i < count; ++i) {
        if (copy[i] == copy[i - 1u]) {
            free(copy);
            return -1;
        }
    }
    *sorted = copy;
    return 1;
}

static int SortedIdContains(const int32_t *ids, uint32_t count, int32_t value)
{
    return count && bsearch(&value, ids, count, sizeof(*ids), CompareI32) != NULL;
}

/* Chiamare con g_lock acquisito. Include tutte le entita' gia' assegnate a
   orbite/catene del tipo richiesto, potendo escludere la catena modificata. */
static int BuildClaimedIds(uint32_t type, int ignore_chain, int include_orbits,
                           int32_t **ids_out, uint32_t *count_out)
{
    uint64_t total = 0u;
    uint32_t i, out = 0u;
    int32_t *ids = NULL;
    *ids_out = NULL;
    *count_out = 0u;
    if (include_orbits) {
        for (i = 0; i < g_orbit_count; ++i)
            if (g_orbits[i].object_type == type) ++total;
    }
    for (i = 0; i < g_chain_count; ++i) {
        const WorldChainRecord *chain = &g_chains[i];
        if ((int)i == ignore_chain || chain->type != type) continue;
        total += (uint64_t)chain->segment_count + 1u;
    }
    if (total > UINT32_MAX || total > SIZE_MAX / sizeof(*ids)) return 0;
    if (total) {
        ids = (int32_t *)malloc((size_t)total * sizeof(*ids));
        if (!ids) return 0;
    }
    if (include_orbits) {
        for (i = 0; i < g_orbit_count; ++i) {
            if (g_orbits[i].object_type == type)
                ids[out++] = g_orbits[i].object_id;
        }
    }
    for (i = 0; i < g_chain_count; ++i) {
        const WorldChainRecord *chain = &g_chains[i];
        if ((int)i == ignore_chain || chain->type != type) continue;
        ids[out++] = chain->head_id;
        if (chain->segment_count) {
            memcpy(ids + out, chain->segment_ids,
                   (size_t)chain->segment_count * sizeof(*ids));
            out += chain->segment_count;
        }
    }
    if (out > 1u) qsort(ids, out, sizeof(*ids), CompareI32);
    *ids_out = ids;
    *count_out = out;
    return 1;
}

static int ChainFind(int32_t chain_id)
{
    uint32_t i;
    for (i = 0; i < g_chain_count; ++i)
        if (g_chains[i].chain_id == chain_id) return (int)i;
    return -1;
}

static void OrbitRemoveAt(uint32_t index)
{
    uint32_t last;
    OrbitHashRemove(g_orbits[index].object_type, g_orbits[index].object_id);
    last = --g_orbit_count;
    if (index != last) {
        g_orbits[index] = g_orbits[last];
        OrbitHashSet(g_orbits[index].object_type, g_orbits[index].object_id, index);
    }
}

static void ChainRemoveAt(uint32_t index)
{
    uint32_t last;
    ChainClear(&g_chains[index]);
    last = --g_chain_count;
    if (index != last) {
        g_chains[index] = g_chains[last];
        memset(&g_chains[last], 0, sizeof(g_chains[last]));
    }
}

static int ChainHistoryAppend(WorldChainRecord *chain, float x, float y)
{
    WorldPoint point;
    if (chain->history_count) {
        const WorldPoint *last = &chain->history[chain->history_count - 1u];
        const float dx = x - last->x;
        const float dy = y - last->y;
        const float distance = sqrtf(dx * dx + dy * dy);
        if (distance < WORLD_MIN_DISTANCE) return 1;
        chain->total_distance += (double)distance;
    }
    if ((g_limit_chain_history && chain->history_count + 1u > g_limit_chain_history) ||
        !EnsureArray((void **)&chain->history, &chain->history_capacity,
                     chain->history_count + 1u, sizeof(WorldPoint)))
        return 0;
    point.x = x;
    point.y = y;
    point.distance = chain->total_distance;
    chain->history[chain->history_count++] = point;
    return 1;
}

static void ChainHistoryPrune(WorldChainRecord *chain)
{
    const double keep_from = chain->total_distance -
        (double)(chain->segment_count + 2u) * (double)chain->spacing;
    uint32_t remove = 0u;
    while (remove + 1u < chain->history_count &&
           chain->history[remove + 1u].distance < keep_from)
        ++remove;
    if (remove) {
        memmove(chain->history, chain->history + remove,
                (size_t)(chain->history_count - remove) * sizeof(WorldPoint));
        chain->history_count -= remove;
    }
}

static int ChainHistoryExtend(WorldChainRecord *chain)
{
    while (chain->history_count &&
           chain->total_distance - chain->history[0].distance <
               (double)(chain->segment_count + 1u) * (double)chain->spacing) {
        WorldPoint old = chain->history[0];
        float dx = 0.0f, dy = 0.0f, length = 0.0f;
        WorldPoint extended;
        if (chain->history_count >= 2u) {
            const WorldPoint next = chain->history[1];
            dx = next.x - old.x;
            dy = next.y - old.y;
            length = sqrtf(dx * dx + dy * dy);
        }
        if (length <= 0.0001f) {
            dx = 1.0f;
            dy = 0.0f;
            length = 1.0f;
        }
        if ((g_limit_chain_history && chain->history_count + 1u > g_limit_chain_history) ||
            !EnsureArray((void **)&chain->history, &chain->history_capacity,
                         chain->history_count + 1u, sizeof(WorldPoint)))
            return 0;
        memmove(chain->history + 1u, chain->history,
                (size_t)chain->history_count * sizeof(WorldPoint));
        extended.x = old.x - dx * (chain->spacing / length);
        extended.y = old.y - dy * (chain->spacing / length);
        extended.distance = old.distance - (double)chain->spacing;
        chain->history[0] = extended;
        ++chain->history_count;
    }
    return 1;
}

static void ChainSample(const WorldChainRecord *chain, double distance,
                        float *x, float *y)
{
    uint32_t lo = 0u, hi;
    if (!chain->history_count) { *x = *y = 0.0f; return; }
    if (distance <= chain->history[0].distance) {
        *x = chain->history[0].x;
        *y = chain->history[0].y;
        return;
    }
    hi = chain->history_count - 1u;
    if (distance >= chain->history[hi].distance) {
        *x = chain->history[hi].x;
        *y = chain->history[hi].y;
        return;
    }
    while (lo + 1u < hi) {
        const uint32_t mid = lo + (hi - lo) / 2u;
        if (chain->history[mid].distance < distance) lo = mid;
        else hi = mid;
    }
    {
        const WorldPoint *a = &chain->history[lo];
        const WorldPoint *b = &chain->history[hi];
        const double length = b->distance - a->distance;
        const float ratio = length > 0.0
            ? (float)((distance - a->distance) / length) : 0.0f;
        *x = a->x + (b->x - a->x) * ratio;
        *y = a->y + (b->y - a->y) * ratio;
    }
}

static int WorldEntityExistsMany(uint32_t type, const int32_t *ids,
                                 uint32_t count, float *xywh)
{
    uint8_t *state;
    int result;
    if (!count) return 1;
    state = (uint8_t *)malloc(count);
    if (!state) return PBE_ERR_OUT_OF_MEMORY;
    result = SnapshotBatch(type, ids, count, xywh, state);
    if (result == (int)count) {
        for (uint32_t i = 0; i < count; ++i) {
            if (!(state[i] & 1u)) {
                result = PBE_ERR_NOT_FOUND;
                break;
            }
        }
    }
    free(state);
    return result == (int)count ? 1 :
           (result < 0 ? result : PBE_ERR_NOT_FOUND);
}

int PbeWorldAttach(PbeNotifyFn notify, void *ctx)
{
    if (!WorldEnsure()) return 0;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    WorldClearLocked();
    g_notify = notify;
    g_notify_ctx = ctx;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    return 1;
}

void PbeWorldDetach(void)
{
    if (!WorldEnsure()) return;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    WorldClearLocked();
    g_notify = NULL;
    g_notify_ctx = NULL;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
}

void PbeWorldResetClock(void)
{
    LARGE_INTEGER now;
    if (!WorldEnsure() || !QueryPerformanceCounter(&now)) return;
    EnterCriticalSection(&g_lock);
    g_last_counter = now;
    g_clock_valid = 1;
    LeaveCriticalSection(&g_lock);
}

int PbeWorldHasMotion(void)
{
    return InterlockedCompareExchange(&g_has_motion, 0, 0) != 0;
}

int WorldOrbitBatch(uint32_t count, const uint32_t *object_types,
                    const int32_t *object_ids, const uint32_t *target_types,
                    const int32_t *target_ids, const float *radii,
                    const float *speeds, const float *phases)
{
    uint32_t i, type_count[WORLD_TYPE_COUNT] = {0};
    int32_t **typed_ids = NULL;
    float **typed_bounds = NULL;
    uint8_t **typed_state = NULL;
    int32_t *chain_claims[WORLD_TYPE_COUNT] = {0};
    uint32_t chain_claim_count[WORLD_TYPE_COUNT] = {0};
    WorldObjectKey *sorted_object_keys = NULL;
    uint32_t *orbit_indices = NULL;
    uint32_t new_orbit_count = 0u;
    int result = PBE_ERR_INVALID_ARG;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (count > INT_MAX) return PBE_ERR_INVALID_ARG;
    if (!object_types || !object_ids || !target_types || !target_ids ||
        !radii || !speeds || !phases)
        return PBE_ERR_INVALID_ARG;
    if (count > 1u) {
        sorted_object_keys = (WorldObjectKey *)malloc((size_t)count * sizeof(*sorted_object_keys));
        if (!sorted_object_keys) return PBE_ERR_OUT_OF_MEMORY;
    }
    orbit_indices = (uint32_t *)malloc((size_t)count * sizeof(*orbit_indices));
    if (!orbit_indices) {
        free(sorted_object_keys);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (i = 0; i < count; ++i) {
        if (!WorldTypeValid(object_types[i]) || !WorldTypeValid(target_types[i]) ||
            (object_types[i] == target_types[i] && object_ids[i] == target_ids[i]) ||
            !WorldFinite(radii[i]) || radii[i] < 0.0f ||
            !WorldFinite(speeds[i]) || !WorldFinite(phases[i]))
            goto orbit_batch_done;
        if (type_count[object_types[i]] == UINT32_MAX ||
            type_count[target_types[i]] == UINT32_MAX ||
            (object_types[i] == target_types[i] &&
             type_count[object_types[i]] > UINT32_MAX - 2u)) {
            result = PBE_ERR_INVALID_ARG;
            goto orbit_batch_done;
        }
        ++type_count[object_types[i]];
        ++type_count[target_types[i]];
        if (sorted_object_keys) {
            sorted_object_keys[i].type = object_types[i];
            sorted_object_keys[i].id = object_ids[i];
        }
    }
    if (count > 1u) {
        qsort(sorted_object_keys, count, sizeof(*sorted_object_keys),
              CompareWorldObjectKey);
        for (i = 1u; i < count; ++i) {
            if (CompareWorldObjectKey(&sorted_object_keys[i - 1u],
                                      &sorted_object_keys[i]) == 0) {
                result = PBE_ERR_DUPLICATE_ID;
                goto orbit_batch_done;
            }
        }
    }

    typed_ids = (int32_t **)calloc(WORLD_TYPE_COUNT, sizeof(*typed_ids));
    typed_bounds = (float **)calloc(WORLD_TYPE_COUNT, sizeof(*typed_bounds));
    typed_state = (uint8_t **)calloc(WORLD_TYPE_COUNT, sizeof(*typed_state));
    if (!typed_ids || !typed_bounds || !typed_state) {
        result = PBE_ERR_OUT_OF_MEMORY;
        goto orbit_batch_done;
    }
    for (i = 0; i < WORLD_TYPE_COUNT; ++i) {
        if (type_count[i]) {
            typed_ids[i] = (int32_t *)malloc((size_t)type_count[i] * sizeof(int32_t));
            typed_bounds[i] = (float *)malloc((size_t)type_count[i] * 4u * sizeof(float));
            typed_state[i] = (uint8_t *)malloc((size_t)type_count[i]);
            if (!typed_ids[i] || !typed_bounds[i] || !typed_state[i]) {
                result = PBE_ERR_OUT_OF_MEMORY;
                goto orbit_batch_done;
            }
        }
    }
    {
        uint32_t cursor[WORLD_TYPE_COUNT] = {0};
        uint32_t seen_type[256] = {0};
        int32_t seen_id[256] = {0};
        uint8_t seen_valid[256] = {0};
        for (i = 0; i < count; ++i) {
            uint32_t t = object_types[i], k = cursor[t]++;
            uint32_t tt = target_types[i];
            int32_t tid = target_ids[i];
            uint32_t h = OrbitHashMix(tt, tid) & 255u;
            typed_ids[t][k] = object_ids[i];
            if (!seen_valid[h] || seen_type[h] != tt || seen_id[h] != tid) {
                seen_valid[h] = 1u;
                seen_type[h] = tt;
                seen_id[h] = tid;
                k = cursor[tt]++;
                typed_ids[tt][k] = tid;
            }
        }
        for (i = 0; i < WORLD_TYPE_COUNT; ++i) {
            if (cursor[i] && SnapshotBatch(i, typed_ids[i], cursor[i],
                                           typed_bounds[i], typed_state[i]) !=
                              (int)cursor[i]) {
                result = PBE_ERR_NOT_INITIALIZED;
                goto orbit_batch_done;
            }
            for (uint32_t j = 0; j < cursor[i]; ++j) {
                if (!(typed_state[i][j] & 1u)) {
                    result = PBE_ERR_NOT_FOUND;
                    goto orbit_batch_done;
                }
            }
        }
    }

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    for (i = 0; i < WORLD_TYPE_COUNT; ++i) {
        if (!BuildClaimedIds(i, -1, 0, &chain_claims[i], &chain_claim_count[i])) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            result = PBE_ERR_OUT_OF_MEMORY;
            goto orbit_batch_done;
        }
    }
    for (i = 0; i < count; ++i) {
        if (SortedIdContains(chain_claims[object_types[i]],
                             chain_claim_count[object_types[i]], object_ids[i])) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            result = PBE_ERR_DUPLICATE_ID;
            goto orbit_batch_done;
        }
    }
    for (i = 0; i < count; ++i) {
        uint32_t found = OrbitHashFind(object_types[i], object_ids[i]);
        orbit_indices[i] = found;
        if (found == UINT32_MAX) ++new_orbit_count;
    }
    if (new_orbit_count > UINT32_MAX - g_orbit_count ||
        (g_limit_orbits && g_orbit_count + new_orbit_count > g_limit_orbits) ||
        !EnsureArray((void **)&g_orbits, &g_orbit_capacity,
                     g_orbit_count + new_orbit_count, sizeof(*g_orbits)) ||
        !OrbitHashEnsure(g_orbit_count + new_orbit_count)) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_OUT_OF_MEMORY;
        goto orbit_batch_done;
    }
    LeaveCriticalSection(&g_lock);

    for (i = 0; i < WORLD_TYPE_COUNT; ++i) {
        uint32_t out = 0u;
        for (uint32_t j = 0; j < count; ++j)
            if (object_types[j] == i) typed_ids[i][out++] = object_ids[j];
        if (out) {
            (void)StopBatch(i, typed_ids[i], out);
            (void)PathStopBatch(i, typed_ids[i], out);
        }
    }

    EnterCriticalSection(&g_lock);
    for (i = 0; i < count; ++i) {
        uint32_t index = orbit_indices[i];
        WorldOrbitRecord *orbit;
        if (index == UINT32_MAX) {
            index = g_orbit_count++;
            OrbitHashSet(object_types[i], object_ids[i], index);
        }
        orbit = &g_orbits[index];
        orbit->object_type = object_types[i];
        orbit->object_id = object_ids[i];
        orbit->target_type = target_types[i];
        orbit->target_id = target_ids[i];
        orbit->radius = radii[i];
        orbit->speed = speeds[i];
        orbit->phase = (double)phases[i];
        orbit->tag = g_world_active_tag;
    }
    WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    WorldNotifyMotion();
    result = (int)count;

orbit_batch_done:
    for (i = 0; i < WORLD_TYPE_COUNT; ++i) free(chain_claims[i]);
    if (typed_ids) {
        for (i = 0; i < WORLD_TYPE_COUNT; ++i) free(typed_ids[i]);
    }
    if (typed_bounds) {
        for (i = 0; i < WORLD_TYPE_COUNT; ++i) free(typed_bounds[i]);
    }
    if (typed_state) {
        for (i = 0; i < WORLD_TYPE_COUNT; ++i) free(typed_state[i]);
    }
    free(typed_ids);
    free(typed_bounds);
    free(typed_state);
    free(sorted_object_keys);
    free(orbit_indices);
    return result;
}

int WorldOrbit(uint32_t object_type, int32_t object_id,
               uint32_t target_type, int32_t target_id,
               float radius, float speed, float phase)
{
    return WorldOrbitBatch(1u, &object_type, &object_id, &target_type,
                           &target_id, &radius, &speed, &phase);
}

int WorldOrbitDeg(uint32_t object_type, int32_t object_id,
                  uint32_t target_type, int32_t target_id,
                  float radius, float speed_deg_per_sec, float phase_deg)
{
    const float k_deg_to_rad = 0.01745329251994329577f;
    return WorldOrbit(object_type, object_id, target_type, target_id,
                      radius, speed_deg_per_sec * k_deg_to_rad, phase_deg * k_deg_to_rad);
}

int WorldOrbitStopBatch(uint32_t count, const uint32_t *types,
                        const int32_t *ids)
{
    uint32_t i;
    int removed = 0;
    WorldObjectKey *keys = NULL;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (count > INT_MAX || !types || !ids) return PBE_ERR_INVALID_ARG;
    if (count == 1u) {
        if (!WorldTypeValid(types[0])) return PBE_ERR_INVALID_ARG;
    } else {
        keys = (WorldObjectKey *)malloc((size_t)count * sizeof(*keys));
        if (!keys) return PBE_ERR_OUT_OF_MEMORY;
        for (i = 0; i < count; ++i) {
            if (!WorldTypeValid(types[i])) {
                free(keys);
                return PBE_ERR_INVALID_ARG;
            }
            keys[i].type = types[i];
            keys[i].id = ids[i];
        }
        qsort(keys, count, sizeof(*keys), CompareWorldObjectKey);
        for (i = 1u; i < count; ++i) {
            if (CompareWorldObjectKey(&keys[i - 1u], &keys[i]) == 0) {
                free(keys);
                return PBE_ERR_DUPLICATE_ID;
            }
        }
        free(keys);
    }

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    for (i = 0; i < count; ++i) {
        uint32_t index = OrbitHashFind(types[i], ids[i]);
        if (index != UINT32_MAX) {
            OrbitRemoveAt(index);
            ++removed;
        }
    }
    if (removed) WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    if (removed) WorldNotifyMotion();
    return removed;
}

int WorldOrbitStop(uint32_t type, int32_t id)
{
    return WorldOrbitStopBatch(1u, &type, &id);
}

static int ChainInitialHistory(WorldChainRecord *chain, const float *bounds)
{
    uint32_t i;
    chain->history_count = 0u;
    chain->total_distance = 0.0;
    for (i = chain->segment_count; i > 0u; --i) {
        const float *b = bounds + (size_t)i * 4u;
        if (!ChainHistoryAppend(chain, b[0] + b[2] * 0.5f,
                                b[1] + b[3] * 0.5f))
            return 0;
    }
    if (!ChainHistoryAppend(chain, bounds[0] + bounds[2] * 0.5f,
                            bounds[1] + bounds[3] * 0.5f))
        return 0;
    return ChainHistoryExtend(chain);
}

int WorldChainCreate(int32_t chain_id, uint32_t type, int32_t head_id,
                     const int32_t *segment_ids, uint32_t segment_count,
                     float spacing)
{
    WorldChainRecord chain;
    int32_t *all_ids = NULL, *sorted_segments = NULL, *claimed_ids = NULL;
    uint32_t claimed_count = 0u;
    float *bounds = NULL;
    int result;
    uint32_t i;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!WorldTypeValid(type) || !WorldFinite(spacing) || spacing <= 0.0f ||
        (segment_count && !segment_ids) ||
        segment_count > (UINT32_MAX / 4u) - 1u)
        return PBE_ERR_INVALID_ARG;
    memset(&chain, 0, sizeof(chain));
    result = SortedIdsCreate(segment_ids, segment_count, &sorted_segments);
    if (result == 0) return PBE_ERR_OUT_OF_MEMORY;
    if (result < 0) return PBE_ERR_DUPLICATE_ID;
    if (SortedIdContains(sorted_segments, segment_count, head_id)) {
        free(sorted_segments);
        return PBE_ERR_DUPLICATE_ID;
    }
    all_ids = (int32_t *)malloc((size_t)(segment_count + 1u) * sizeof(int32_t));
    bounds = (float *)malloc((size_t)(segment_count + 1u) * 4u * sizeof(float));
    if (!all_ids || !bounds) {
        result = PBE_ERR_OUT_OF_MEMORY;
        goto chain_create_done;
    }
    all_ids[0] = head_id;
    if (segment_count)
        memcpy(all_ids + 1u, segment_ids, (size_t)segment_count * sizeof(int32_t));
    result = WorldEntityExistsMany(type, all_ids, segment_count + 1u, bounds);
    if (result < 0) goto chain_create_done;

    chain.chain_id = chain_id;
    chain.head_id = head_id;
    chain.type = type;
    chain.spacing = spacing;
    chain.segment_count = segment_count;
    chain.segment_capacity = segment_count;
    if (segment_count) {
        chain.segment_ids = (int32_t *)malloc((size_t)segment_count * sizeof(int32_t));
        chain.segment_snapshots = (uint32_t *)malloc((size_t)segment_count *
                                                     sizeof(uint32_t));
        if (!chain.segment_ids || !chain.segment_snapshots) {
            result = PBE_ERR_OUT_OF_MEMORY;
            goto chain_create_done;
        }
        memcpy(chain.segment_ids, segment_ids,
               (size_t)segment_count * sizeof(int32_t));
    }
    if (!ChainInitialHistory(&chain, bounds)) {
        result = PBE_ERR_OUT_OF_MEMORY;
        goto chain_create_done;
    }

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (ChainFind(chain_id) >= 0) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_DUPLICATE_ID;
        goto chain_create_done;
    }
    if (!BuildClaimedIds(type, -1, 1, &claimed_ids, &claimed_count)) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_OUT_OF_MEMORY;
        goto chain_create_done;
    }
    for (i = 0; i < segment_count + 1u; ++i) {
        if (SortedIdContains(claimed_ids, claimed_count, all_ids[i])) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            result = PBE_ERR_DUPLICATE_ID;
            goto chain_create_done;
        }
    }
    if (g_chain_count == UINT32_MAX ||
        (g_limit_chains && g_chain_count + 1u > g_limit_chains) ||
        !EnsureArray((void **)&g_chains, &g_chain_capacity,
                     g_chain_count + 1u, sizeof(*g_chains))) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_OUT_OF_MEMORY;
        goto chain_create_done;
    }
    chain.tag = g_world_active_tag;
    g_chains[g_chain_count++] = chain;
    memset(&chain, 0, sizeof(chain));
    WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);

    if (segment_count) {
        (void)StopBatch(type, segment_ids, segment_count);
        (void)PathStopBatch(type, segment_ids, segment_count);
    }
    WorldNotifyMotion();
    result = PBE_OK;

chain_create_done:
    ChainClear(&chain);
    free(all_ids);
    free(sorted_segments);
    free(claimed_ids);
    free(bounds);
    return result;
}

int WorldChainAppendBatch(int32_t chain_id, const int32_t *segment_ids,
                          uint32_t count)
{
    uint32_t type = 0u, claimed_count = 0u, old_count;
    int32_t *sorted_input = NULL, *claimed_ids = NULL;
    float *bounds = NULL;
    int result, lock_step = 0, lock_world = 0;
    int sorted_result;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (count > INT_MAX || !segment_ids) return PBE_ERR_INVALID_ARG;
    sorted_result = SortedIdsCreate(segment_ids, count, &sorted_input);
    if (sorted_result == 0) return PBE_ERR_OUT_OF_MEMORY;
    if (sorted_result < 0) return PBE_ERR_DUPLICATE_ID;

    EnterCriticalSection(&g_step_lock);
    lock_step = 1;
    EnterCriticalSection(&g_lock);
    lock_world = 1;
    {
        int index = ChainFind(chain_id);
        WorldChainRecord *chain;
        int32_t *own_sorted = NULL;
        int own_sorted_result;
        if (index < 0) {
            result = PBE_ERR_NOT_FOUND;
            goto chain_append_done;
        }
        chain = &g_chains[index];
        type = chain->type;
        own_sorted_result = SortedIdsCreate(chain->segment_ids,
                                            chain->segment_count, &own_sorted);
        if (own_sorted_result == 0) {
            result = PBE_ERR_OUT_OF_MEMORY;
            free(own_sorted);
            goto chain_append_done;
        }
        if (own_sorted_result < 0) {
            result = PBE_ERR_DUPLICATE_ID;
            free(own_sorted);
            goto chain_append_done;
        }
        if (!BuildClaimedIds(chain->type, index, 1, &claimed_ids,
                             &claimed_count)) {
            result = PBE_ERR_OUT_OF_MEMORY;
            free(own_sorted);
            goto chain_append_done;
        }
        for (uint32_t i = 0; i < count; ++i) {
            if (segment_ids[i] == chain->head_id ||
                SortedIdContains(own_sorted, chain->segment_count, segment_ids[i]) ||
                SortedIdContains(claimed_ids, claimed_count, segment_ids[i])) {
                result = PBE_ERR_DUPLICATE_ID;
                free(own_sorted);
                goto chain_append_done;
            }
        }
        free(own_sorted);
    }
    LeaveCriticalSection(&g_lock);
    lock_world = 0;

    /* Snapshot di scena sempre fuori da g_lock per evitare deadlock AB-BA. */
    bounds = (float *)malloc((size_t)count * 4u * sizeof(float));
    if (!bounds) {
        result = PBE_ERR_OUT_OF_MEMORY;
        goto chain_append_done;
    }
    result = WorldEntityExistsMany(type, segment_ids, count, bounds);
    if (result < 0) goto chain_append_done;

    EnterCriticalSection(&g_lock);
    lock_world = 1;
    {
        int index = ChainFind(chain_id);
        WorldChainRecord *chain;
        if (index < 0) {
            result = PBE_ERR_NOT_FOUND;
            goto chain_append_done;
        }
        chain = &g_chains[index];
        if (count > UINT32_MAX - chain->segment_count ||
            !EnsureArray((void **)&chain->segment_ids, &chain->segment_capacity,
                         chain->segment_count + count, sizeof(int32_t))) {
            result = PBE_ERR_OUT_OF_MEMORY;
            goto chain_append_done;
        }
        {
            uint32_t new_capacity = chain->segment_capacity;
            uint32_t *snapshots = (uint32_t *)realloc(
                chain->segment_snapshots, (size_t)new_capacity * sizeof(uint32_t));
            if (!snapshots) {
                result = PBE_ERR_OUT_OF_MEMORY;
                goto chain_append_done;
            }
            chain->segment_snapshots = snapshots;
        }
        old_count = chain->segment_count;
        memcpy(chain->segment_ids + old_count, segment_ids,
               (size_t)count * sizeof(int32_t));
        chain->segment_count += count;
        if (!ChainHistoryExtend(chain)) {
            chain->segment_count = old_count;
            result = PBE_ERR_OUT_OF_MEMORY;
            goto chain_append_done;
        }
        WorldSyncHasMotionLocked();
    }
    LeaveCriticalSection(&g_lock);
    lock_world = 0;
    LeaveCriticalSection(&g_step_lock);
    lock_step = 0;
    free(sorted_input);
    free(claimed_ids);
    free(bounds);
    (void)StopBatch(type, segment_ids, count);
    (void)PathStopBatch(type, segment_ids, count);
    WorldNotifyMotion();
    return (int)count;

chain_append_done:
    if (lock_world) LeaveCriticalSection(&g_lock);
    if (lock_step) LeaveCriticalSection(&g_step_lock);
    free(sorted_input);
    free(claimed_ids);
    free(bounds);
    return result;
}

int WorldChainAppend(int32_t chain_id, int32_t segment_id)
{
    return WorldChainAppendBatch(chain_id, &segment_id, 1u);
}

int WorldChainRemoveBatch(uint32_t count, const int32_t *chain_ids)
{
    uint32_t read, write = 0u;
    int removed = 0;
    int32_t *sorted_ids = NULL;
    int sorted_result;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (count > INT_MAX || !chain_ids) return PBE_ERR_INVALID_ARG;
    sorted_result = SortedIdsCreate(chain_ids, count, &sorted_ids);
    if (sorted_result == 0) return PBE_ERR_OUT_OF_MEMORY;
    if (sorted_result < 0) return PBE_ERR_DUPLICATE_ID;

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    for (read = 0; read < g_chain_count; ++read) {
        WorldChainRecord *chain = &g_chains[read];
        if (SortedIdContains(sorted_ids, count, chain->chain_id)) {
            ChainClear(chain);
            ++removed;
        } else {
            if (write != read) {
                g_chains[write] = *chain;
                memset(chain, 0, sizeof(*chain));
            }
            ++write;
        }
    }
    g_chain_count = write;
    if (removed) WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    free(sorted_ids);
    if (removed) WorldNotifyMotion();
    return removed;
}

int WorldChainRemove(int32_t chain_id)
{
    return WorldChainRemoveBatch(1u, &chain_id);
}

int PbeWorldMotionStepDt(double dt_in)
{
    uint32_t i, t, move_counts[WORLD_TYPE_COUNT] = {0};
    LARGE_INTEGER now;
    double dt = 0.0;
    int changed = 0;
    int stale_relations = 0;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (isfinite(dt_in) && dt_in > 0.0) {
        dt = dt_in > 0.25 ? 0.25 : dt_in;
    }
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (QueryPerformanceCounter(&now)) {
        g_last_counter = now;
        g_clock_valid = 1;
    }

    for (t = 0; t < WORLD_TYPE_COUNT; ++t) {
        g_snapshots[t].count = 0u;
        g_moves[t].count = 0u;
    }
    if (++g_snap_gen == 0u) {
        if (g_snap_hash)
            memset(g_snap_hash, 0, (size_t)g_snap_hash_capacity * sizeof(*g_snap_hash));
        g_snap_gen = 1u;
    }
    g_snap_hash_count = 0u;
    {
        int has_last_target = 0;
        uint32_t last_target_type = 0u, last_target_snap = 0u;
        int32_t last_target_id = 0;
        for (i = 0; i < g_orbit_count; ++i) {
            WorldOrbitRecord *orbit = &g_orbits[i];
            WorldSnapshotSet *objects = &g_snapshots[orbit->object_type];
            if (!SnapshotEnsure(orbit->object_type, objects->count + 1u)) {
                LeaveCriticalSection(&g_lock);
                LeaveCriticalSection(&g_step_lock);
                return PBE_ERR_OUT_OF_MEMORY;
            }
            orbit->object_snapshot = SnapshotAppend(orbit->object_type, orbit->object_id);
            if (has_last_target &&
                last_target_type == orbit->target_type &&
                last_target_id == orbit->target_id) {
                orbit->target_snapshot = last_target_snap;
            } else {
                if (!SnapTargetFindOrAppend(orbit->target_type, orbit->target_id,
                                            &orbit->target_snapshot)) {
                    LeaveCriticalSection(&g_lock);
                    LeaveCriticalSection(&g_step_lock);
                    return PBE_ERR_OUT_OF_MEMORY;
                }
                has_last_target = 1;
                last_target_type = orbit->target_type;
                last_target_id = orbit->target_id;
                last_target_snap = orbit->target_snapshot;
            }
        }
    }
    for (i = 0; i < g_chain_count; ++i) {
        WorldChainRecord *chain = &g_chains[i];
        WorldSnapshotSet *set = &g_snapshots[chain->type];
        if (!SnapshotEnsure(chain->type,
                           set->count + chain->segment_count + 1u) ||
            (chain->segment_count &&
             !EnsureArray((void **)&chain->segment_snapshots,
                          &chain->segment_capacity, chain->segment_count,
                          sizeof(uint32_t)))) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        chain->head_snapshot = SnapshotAppend(chain->type, chain->head_id);
        for (uint32_t j = 0; j < chain->segment_count; ++j)
            chain->segment_snapshots[j] = SnapshotAppend(chain->type,
                                                          chain->segment_ids[j]);
    }
    for (i = 0; i < g_attach_count; ++i) {
        WorldAttachRecord *at = &g_attaches[i];
        if (!SnapTargetFindOrAppend(at->parent_type, at->parent_id, &at->parent_snapshot) ||
            !SnapTargetFindOrAppend(at->child_type, at->child_id, &at->child_snapshot)) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    g_attach_rot_count = 0u;
    LeaveCriticalSection(&g_lock);

    for (t = 0; t < WORLD_TYPE_COUNT; ++t) {
        WorldSnapshotSet *set = &g_snapshots[t];
        if (set->count && SnapshotBatch(t, set->ids, set->count,
                                        set->xywh, set->state) != (int)set->count) {
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_NOT_INITIALIZED;
        }
    }
    for (i = 0; i < g_orbit_count; ++i)
        ++move_counts[g_orbits[i].object_type];
    for (i = 0; i < g_chain_count; ++i) {
        if (g_chains[i].segment_count >
            UINT32_MAX - move_counts[g_chains[i].type]) {
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        move_counts[g_chains[i].type] += g_chains[i].segment_count;
    }
    for (i = 0; i < g_attach_count; ++i) {
        ++move_counts[g_attaches[i].child_type];
    }
    for (t = 0; t < WORLD_TYPE_COUNT; ++t) {
        if (!MoveEnsure(t, move_counts[t])) {
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }

    EnterCriticalSection(&g_lock);
    for (i = 0; i < g_orbit_count; ) {
        WorldOrbitRecord *orbit = &g_orbits[i];
        WorldSnapshotSet *objects = &g_snapshots[orbit->object_type];
        WorldSnapshotSet *targets = &g_snapshots[orbit->target_type];
        float *object = objects->xywh + (size_t)orbit->object_snapshot * 4u;
        float *target = targets->xywh + (size_t)orbit->target_snapshot * 4u;
        const uint8_t object_state = objects->state[orbit->object_snapshot];
        const uint8_t target_state = targets->state[orbit->target_snapshot];
        if (!(object_state & 1u) || !(target_state & 1u)) {
            OrbitRemoveAt(i);
            stale_relations = 1;
            continue;
        }
        {
            double phase = fmod(orbit->phase +
                                (double)orbit->speed * dt,
                                6.2831853071795864769);
            if (phase < 0.0) phase += 6.2831853071795864769;
            orbit->phase = phase;
        }
        {
            const double cx = (double)target[0] + (double)target[2] * 0.5;
            const double cy = (double)target[1] + (double)target[3] * 0.5;
            const float x = (float)(cx + cos(orbit->phase) * (double)orbit->radius - (double)object[2] * 0.5);
            const float y = (float)(cy + sin(orbit->phase) * (double)orbit->radius - (double)object[3] * 0.5);
            if (WorldFinite(x) && WorldFinite(y)) {
                MoveAppend(orbit->object_type, orbit->object_id, x, y);
                changed = 1;
            }
        }
        ++i;
    }
    for (i = 0; i < g_chain_count; ) {
        WorldChainRecord *chain = &g_chains[i];
        WorldSnapshotSet *set = &g_snapshots[chain->type];
        float *head = set->xywh + (size_t)chain->head_snapshot * 4u;
        const uint8_t head_state = set->state[chain->head_snapshot];
        if (!(head_state & 1u)) {
            ChainRemoveAt(i);
            stale_relations = 1;
            continue;
        }
        if (!ChainHistoryAppend(chain, head[0] + head[2] * 0.5f,
                                head[1] + head[3] * 0.5f)) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        ChainHistoryPrune(chain);
        for (uint32_t j = 0; j < chain->segment_count; ) {
            const uint32_t snapshot = chain->segment_snapshots[j];
            float *segment = set->xywh + (size_t)snapshot * 4u;
            float x, y;
            if (!(set->state[snapshot] & 1u)) {
                if (j + 1u < chain->segment_count) {
                    memmove(chain->segment_ids + j, chain->segment_ids + j + 1u,
                            (size_t)(chain->segment_count - j - 1u) *
                                sizeof(int32_t));
                    memmove(chain->segment_snapshots + j,
                            chain->segment_snapshots + j + 1u,
                            (size_t)(chain->segment_count - j - 1u) *
                                sizeof(uint32_t));
                }
                --chain->segment_count;
                stale_relations = 1;
                continue;
            }
            ChainSample(chain, chain->total_distance -
                        (double)(j + 1u) * (double)chain->spacing, &x, &y);
            MoveAppend(chain->type, chain->segment_ids[j],
                       x - segment[2] * 0.5f, y - segment[3] * 0.5f);
            changed = 1;
            ++j;
        }
        ++i;
    }
    /* Parent-Child hierarchy step (position + optional rotation) */
    if (g_attach_count) {
        float *parent_rots = NULL;
        if (g_attach_count) {
            parent_rots = (float *)malloc((size_t)g_attach_count * sizeof(float));
        }
        if (parent_rots) {
            for (i = 0; i < g_attach_count; ++i) {
                WorldAttachRecord *at = &g_attaches[i];
                parent_rots[i] = 0.0f;
                if (at->flags & PBE_ATTACH_ROT) {
                    (void)SnapshotRotationBatch(at->parent_type, &at->parent_id, 1u, &parent_rots[i]);
                }
            }
        }
        for (i = 0; i < g_attach_count; ) {
            WorldAttachRecord *at = &g_attaches[i];
            WorldSnapshotSet *parents = &g_snapshots[at->parent_type];
            WorldSnapshotSet *children = &g_snapshots[at->child_type];
            if (!(parents->state[at->parent_snapshot] & 1u) ||
                !(children->state[at->child_snapshot] & 1u)) {
                AttachRemoveAt(i);
                stale_relations = 1;
                continue;
            }
            const float *p = parents->xywh + (size_t)at->parent_snapshot * 4u;
            const float pr = (parent_rots && (at->flags & PBE_ATTACH_ROT)) ? parent_rots[i] : 0.0f;
            float rx = at->off_x, ry = at->off_y;
            if (at->flags & PBE_ATTACH_ROT) {
                const float cs = cosf(pr), sn = sinf(pr);
                rx = at->off_x * cs - at->off_y * sn;
                ry = at->off_x * sn + at->off_y * cs;
            }
            if (at->flags & PBE_ATTACH_POS) {
                const float nx = p[0] + rx;
                const float ny = p[1] + ry;
                if (WorldFinite(nx) && WorldFinite(ny)) {
                    MoveAppend(at->child_type, at->child_id, nx, ny);
                    changed = 1;
                }
            }
            if (at->flags & PBE_ATTACH_ROT) {
                if (EnsureArray((void **)&g_attach_rot_updates, &g_attach_rot_capacity,
                                g_attach_rot_count + 1u, sizeof(WorldAttachRotUpdate))) {
                    const float deg = (pr + at->off_rot) * 57.29577951308232f;
                    g_attach_rot_updates[g_attach_rot_count].type = at->child_type;
                    g_attach_rot_updates[g_attach_rot_count].id = at->child_id;
                    g_attach_rot_updates[g_attach_rot_count].degrees = deg;
                    ++g_attach_rot_count;
                    changed = 1;
                }
            }
            ++i;
        }
        free(parent_rots);
    }
    if (stale_relations) WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);

    for (t = 0; t < WORLD_TYPE_COUNT; ++t) {
        WorldMoveSet *set = &g_moves[t];
        if (set->count) {
            int applied = DataBatch(t, set->ids, set->count, set->data);
            if (applied < 0) {
                LeaveCriticalSection(&g_step_lock);
                return applied;
            }
        }
    }
    for (i = 0; i < g_attach_rot_count; ++i) {
        (void)SetRotationOne(g_attach_rot_updates[i].type,
                             g_attach_rot_updates[i].id,
                             g_attach_rot_updates[i].degrees);
    }
    g_attach_rot_count = 0u;
    LeaveCriticalSection(&g_step_lock);
    if (stale_relations) WorldNotifyMotion();
    return changed;
}

int PbeWorldMotionStep(void)
{
    LARGE_INTEGER now;
    double dt = 0.0;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!QueryPerformanceCounter(&now)) return PBE_ERR_TIMER;
    EnterCriticalSection(&g_lock);
    if (g_clock_valid && now.QuadPart >= g_last_counter.QuadPart) {
        dt = (double)(now.QuadPart - g_last_counter.QuadPart) /
             (double)g_qpc_frequency.QuadPart;
        if (dt > 0.25) dt = 0.25;
    }
    g_last_counter = now;
    g_clock_valid = 1;
    LeaveCriticalSection(&g_lock);
    return PbeWorldMotionStepDt(dt);
}

static double WorldRectEffectiveRadius(double w, double h, float r)
{
    double max_r;
    if (!(r > 0.0f) || !isfinite((double)r) || w <= 0.0 || h <= 0.0) return 0.0;
    max_r = (w < h ? w : h) * 0.5;
    return (double)r < max_r ? (double)r : max_r;
}

static double WorldPointToObbDistSq(double px, double py,
                                    double cx, double cy,
                                    double hx, double hy,
                                    double cs, double sn)
{
    double rx = px - cx, ry = py - cy;
    double lx = fabs(rx * cs + ry * sn) - hx;
    double ly = fabs(-rx * sn + ry * cs) - hy;
    if (lx < 0.0) lx = 0.0;
    if (ly < 0.0) ly = 0.0;
    return lx * lx + ly * ly;
}

static int WorldRoundedObbIntersect(const float a[4], float rot_a, float rad_a,
                                    const float b[4], float rot_b, float rad_b)
{
    const double wa = (double)a[2], ha = (double)a[3];
    const double wb = (double)b[2], hb = (double)b[3];
    if (wa <= 0.0 || ha <= 0.0 || wb <= 0.0 || hb <= 0.0) return 0;
    const double ra = WorldRectEffectiveRadius(wa, ha, rad_a);
    const double rb = WorldRectEffectiveRadius(wb, hb, rad_b);
    const double R = ra + rb;
    const double hxa = wa * 0.5 - ra, hya = ha * 0.5 - ra;
    const double hxb = wb * 0.5 - rb, hyb = hb * 0.5 - rb;
    const double cxa = (double)a[0] + wa * 0.5, cya = (double)a[1] + ha * 0.5;
    const double cxb = (double)b[0] + wb * 0.5, cyb = (double)b[1] + hb * 0.5;
    const double dx = cxb - cxa, dy = cyb - cya;
    const double csa = cos((double)rot_a), sna = sin((double)rot_a);
    const double csb = cos((double)rot_b), snb = sin((double)rot_b);
    const double axes[4][2] = {
        { csa, sna }, { -sna, csa }, { csb, snb }, { -snb, csb }
    };
    if (R <= 0.0) {
        for (int i = 0; i < 4; ++i) {
            const double ax = axes[i][0], ay = axes[i][1];
            const double dist = fabs(dx * ax + dy * ay);
            const double pa = hxa * fabs(csa * ax + sna * ay) +
                              hya * fabs(-sna * ax + csa * ay);
            const double pb = hxb * fabs(csb * ax + snb * ay) +
                              hyb * fabs(-snb * ax + csb * ay);
            if (dist >= pa + pb) return 0;
        }
        return 1;
    }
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
    if (!separated) return 1;
    {
        double best = INFINITY;
        const double sx[4] = { -1.0,  1.0,  1.0, -1.0 };
        const double sy[4] = { -1.0, -1.0,  1.0,  1.0 };
        for (int i = 0; i < 4; ++i) {
            double vx = cxa + sx[i] * hxa * csa - sy[i] * hya * sna;
            double vy = cya + sx[i] * hxa * sna + sy[i] * hya * csa;
            double d2 = WorldPointToObbDistSq(vx, vy, cxb, cyb, hxb, hyb, csb, snb);
            if (d2 < best) best = d2;
        }
        for (int i = 0; i < 4; ++i) {
            double vx = cxb + sx[i] * hxb * csb - sy[i] * hyb * snb;
            double vy = cyb + sx[i] * hxb * snb + sy[i] * hyb * csb;
            double d2 = WorldPointToObbDistSq(vx, vy, cxa, cya, hxa, hya, csa, sna);
            if (d2 < best) best = d2;
        }
        return best < R * R;
    }
}

int WorldIntersects(uint32_t kind_a, int32_t id_a,
                    uint32_t kind_b, int32_t id_b, uint32_t threshold)
{
    float xywh_a[4], xywh_b[4], rot_a = 0.0f, rot_b = 0.0f;
    float rad_a = 0.0f, rad_b = 0.0f;
    uint8_t state_a = 0u, state_b = 0u;
    int rc;
    if (!WorldTypeValid(kind_a) || !WorldTypeValid(kind_b) ||
        !threshold || threshold > 255u)
        return PBE_ERR_INVALID_ARG;
    if (kind_a == PBE_WORLD_LINE)
        return LineIntersectsWidget(id_a, kind_b, id_b, threshold);
    if (kind_b == PBE_WORLD_LINE)
        return LineIntersectsWidget(id_b, kind_a, id_a, threshold);
    if (kind_a == kind_b) {
        const int32_t ids[2] = {id_a, id_b};
        float xywh[8], rots[2];
        uint8_t states[2];
        rc = SnapshotBatch(kind_a, ids, 2u, xywh, states);
        if (rc < 0) return rc;
        if (rc != 2 || (states[0] & 3u) != 3u || (states[1] & 3u) != 3u) return 0;
        rc = SnapshotRotationBatch(kind_a, ids, 2u, rots);
        if (rc < 0) return rc;
        if (rc != 2) return 0;
        if (kind_a == PBE_WORLD_RECT) {
            PbeRectShape sa, sb;
            if (PbeRectSnapshotShape(id_a, &sa) == PBE_OK && (sa.state & 1u))
                rad_a = sa.corner_radius;
            if (PbeRectSnapshotShape(id_b, &sb) == PBE_OK && (sb.state & 1u))
                rad_b = sb.corner_radius;
        }
        return WorldRoundedObbIntersect(xywh, rots[0], rad_a, xywh + 4u, rots[1], rad_b);
    }
    rc = SnapshotBatch(kind_a, &id_a, 1u, xywh_a, &state_a);
    if (rc < 0) return rc;
    if (rc != 1 || (state_a & 3u) != 3u) return 0;
    rc = SnapshotBatch(kind_b, &id_b, 1u, xywh_b, &state_b);
    if (rc < 0) return rc;
    if (rc != 1 || (state_b & 3u) != 3u) return 0;
    rc = SnapshotRotationBatch(kind_a, &id_a, 1u, &rot_a);
    if (rc < 0) return rc;
    if (rc != 1) return 0;
    rc = SnapshotRotationBatch(kind_b, &id_b, 1u, &rot_b);
    if (rc < 0) return rc;
    if (rc != 1) return 0;
    if (kind_a == PBE_WORLD_RECT) {
        PbeRectShape sa;
        if (PbeRectSnapshotShape(id_a, &sa) == PBE_OK && (sa.state & 1u))
            rad_a = sa.corner_radius;
    }
    if (kind_b == PBE_WORLD_RECT) {
        PbeRectShape sb;
        if (PbeRectSnapshotShape(id_b, &sb) == PBE_OK && (sb.state & 1u))
            rad_b = sb.corner_radius;
    }
    return WorldRoundedObbIntersect(xywh_a, rot_a, rad_a, xywh_b, rot_b, rad_b);
}

int WorldSetLimit(uint32_t kind, uint64_t value)
{
    if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_WORLD_LIMIT_ORBITS: g_limit_orbits = (uint32_t)value; return PBE_OK;
    case PBE_WORLD_LIMIT_CHAINS: g_limit_chains = (uint32_t)value; return PBE_OK;
    case PBE_WORLD_LIMIT_CHAIN_HISTORY: g_limit_chain_history = (uint32_t)value; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int WorldGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_WORLD_LIMIT_ORBITS: *out_value = (uint64_t)g_limit_orbits; return PBE_OK;
    case PBE_WORLD_LIMIT_CHAINS: *out_value = (uint64_t)g_limit_chains; return PBE_OK;
    case PBE_WORLD_LIMIT_CHAIN_HISTORY: *out_value = (uint64_t)g_limit_chain_history; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int WorldReserve(uint32_t orbits, uint32_t chains, uint32_t snapshot_items)
{
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (orbits) {
        if ((g_limit_orbits && orbits > g_limit_orbits) ||
            !EnsureArray((void **)&g_orbits, &g_orbit_capacity, orbits, sizeof(*g_orbits)) ||
            !OrbitHashEnsure(orbits)) {
            LeaveCriticalSection(&g_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (chains) {
        if ((g_limit_chains && chains > g_limit_chains) ||
            !EnsureArray((void **)&g_chains, &g_chain_capacity, chains, sizeof(*g_chains))) {
            LeaveCriticalSection(&g_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (snapshot_items) {
        for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
            if (!SnapshotEnsure(t, snapshot_items) ||
                !MoveEnsure(t, snapshot_items)) {
                LeaveCriticalSection(&g_lock);
                return PBE_ERR_OUT_OF_MEMORY;
            }
        }
    }
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

static uint64_t WorldCurrentBytesLocked(void)
{
    uint64_t bytes = 0u;
    bytes += (uint64_t)g_orbit_capacity * sizeof(WorldOrbitRecord);
    bytes += (uint64_t)g_orbit_hash_capacity * sizeof(WorldOrbitHashSlot);
    bytes += (uint64_t)g_snap_hash_capacity * sizeof(WorldSnapHashSlot);
    bytes += (uint64_t)g_chain_capacity * sizeof(WorldChainRecord);
    bytes += (uint64_t)g_attach_capacity * sizeof(WorldAttachRecord);
    bytes += (uint64_t)g_attach_rot_capacity * sizeof(WorldAttachRotUpdate);
    for (uint32_t i = 0; i < g_chain_count; ++i) {
        bytes += (uint64_t)g_chains[i].segment_capacity * (sizeof(int32_t) + sizeof(uint32_t));
        bytes += (uint64_t)g_chains[i].history_capacity * sizeof(WorldPoint);
    }
    for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
        bytes += (uint64_t)g_snapshots[t].capacity * (sizeof(int32_t) + 4u * sizeof(float) + 1u);
        bytes += (uint64_t)g_moves[t].capacity * (sizeof(int32_t) + WORLD_RECORD_FLOATS * sizeof(float));
    }
    return bytes;
}

static void WorldTrimArray(void **ptr, uint32_t *cap, uint32_t count, size_t elem)
{
    if (!count) {
        free(*ptr);
        *ptr = NULL;
        *cap = 0u;
        return;
    }
    uint32_t target = NextPowerOfTwo(count);
    if (!target) target = count;
    if (target < *cap) {
        void *next = realloc(*ptr, (size_t)target * elem);
        if (next) { *ptr = next; *cap = target; }
    }
}

/* Spatial query helpers & scratch buffer (reusable across calls). */
typedef struct WorldQueryScratch {
    int32_t *ids;
    float *xywh;
    float *rot;
    uint8_t *state;
    uint32_t cap;
} WorldQueryScratch;
static WorldQueryScratch g_query_scratch;

static int WorldQueryScratchEnsure(uint32_t need)
{
    if (need <= g_query_scratch.cap) return 1;
    uint32_t cap = g_query_scratch.cap ? g_query_scratch.cap * 2u : 256u;
    while (cap < need) {
        if (cap > UINT32_MAX / 2u) { cap = need; break; }
        cap *= 2u;
    }
    int32_t *ni = (int32_t *)realloc(g_query_scratch.ids, (size_t)cap * sizeof(int32_t));
    if (!ni) return 0;
    g_query_scratch.ids = ni;
    float *nx = (float *)realloc(g_query_scratch.xywh, (size_t)cap * 4u * sizeof(float));
    if (!nx) return 0;
    g_query_scratch.xywh = nx;
    float *nr = (float *)realloc(g_query_scratch.rot, (size_t)cap * sizeof(float));
    if (!nr) return 0;
    g_query_scratch.rot = nr;
    uint8_t *ns = (uint8_t *)realloc(g_query_scratch.state, (size_t)cap);
    if (!ns) return 0;
    g_query_scratch.state = ns;
    g_query_scratch.cap = cap;
    return 1;
}

static void WorldQueryScratchFree(void)
{
    free(g_query_scratch.ids);
    free(g_query_scratch.xywh);
    free(g_query_scratch.rot);
    free(g_query_scratch.state);
    memset(&g_query_scratch, 0, sizeof(g_query_scratch));
}

static int SnapshotAllByType(uint32_t type, int32_t *ids, float *xywh, float *rot,
                             uint8_t *state, uint32_t cap, uint32_t *out_total)
{
    switch (type) {
    case PBE_WORLD_RECT:   return PbeRectSnapshotAll(ids, xywh, rot, state, cap, out_total);
    case PBE_WORLD_TEXT:   return PbeTextSnapshotAll(ids, xywh, rot, state, cap, out_total);
    case PBE_WORLD_SPRITE: return PbeSpriteSnapshotAll(ids, xywh, rot, state, cap, out_total);
    case PBE_WORLD_LINE:   return PbeLineSnapshotAll(ids, xywh, rot, state, cap, out_total);
    default: return PBE_ERR_INVALID_ARG;
    }
}

static int WorldGatherTypeLocked(uint32_t type, uint32_t *out_count)
{
    uint32_t total = 0u;
    int rc;
    *out_count = 0u;
    if (!g_query_scratch.cap && !WorldQueryScratchEnsure(256u)) return 0;
    rc = SnapshotAllByType(type, g_query_scratch.ids, g_query_scratch.xywh,
                           g_query_scratch.rot, g_query_scratch.state,
                           g_query_scratch.cap, &total);
    if (rc < 0) return 0;
    if (total > g_query_scratch.cap) {
        if (!WorldQueryScratchEnsure(total)) return 0;
        rc = SnapshotAllByType(type, g_query_scratch.ids, g_query_scratch.xywh,
                               g_query_scratch.rot, g_query_scratch.state,
                               g_query_scratch.cap, &total);
        if (rc < 0) return 0;
    }
    *out_count = (uint32_t)rc;
    return 1;
}

static int WorldRayObb(double ox, double oy, double dx, double dy, double max_dist,
                       const float b[4], float rot, double *out_t)
{
    const double w = (double)b[2], h = (double)b[3];
    if (w <= 0.0 || h <= 0.0) return 0;
    const double hx = w * 0.5, hy = h * 0.5;
    const double cx = (double)b[0] + hx, cy = (double)b[1] + hy;
    const double cs = cos((double)rot), sn = sin((double)rot);
    const double rx = ox - cx, ry = oy - cy;
    const double lox = rx * cs + ry * sn;
    const double loy = -rx * sn + ry * cs;
    const double ldx = dx * cs + dy * sn;
    const double ldy = -dx * sn + dy * cs;
    double tmin = 0.0, tmax = max_dist;
    if (fabs(ldx) < 1e-12) {
        if (lox < -hx || lox > hx) return 0;
    } else {
        double inv = 1.0 / ldx;
        double t1 = (-hx - lox) * inv;
        double t2 = (hx - lox) * inv;
        if (t1 > t2) { double tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return 0;
    }
    if (fabs(ldy) < 1e-12) {
        if (loy < -hy || loy > hy) return 0;
    } else {
        double inv = 1.0 / ldy;
        double t1 = (-hy - loy) * inv;
        double t2 = (hy - loy) * inv;
        if (t1 > t2) { double tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return 0;
    }
    if (tmin < 0.0 || tmin > max_dist) return 0;
    *out_t = tmin;
    return 1;
}

typedef struct WorldRayHit {
    int32_t id;
    uint32_t type;
    float dist;
} WorldRayHit;

static int CompareRayHit(const void *a, const void *b)
{
    const WorldRayHit *ha = (const WorldRayHit *)a;
    const WorldRayHit *hb = (const WorldRayHit *)b;
    if (ha->dist < hb->dist) return -1;
    if (ha->dist > hb->dist) return 1;
    if (ha->type < hb->type) return -1;
    if (ha->type > hb->type) return 1;
    return (ha->id < hb->id) ? -1 : (ha->id > hb->id ? 1 : 0);
}

int WorldQueryRect(float x, float y, float w, float h, uint32_t type_mask,
                   int32_t *out_ids, uint32_t *out_types,
                   uint32_t max_results, uint32_t *out_count)
{
    uint32_t found = 0u;
    int include_hidden = (type_mask & PBE_QUERY_INCLUDE_HIDDEN) != 0u;
    float qbox[4];
    if (out_count) *out_count = 0u;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!WorldFinite(x) || !WorldFinite(y) || !WorldFinite(w) || !WorldFinite(h))
        return PBE_ERR_INVALID_ARG;
    if (w < 0.0f) { x += w; w = -w; }
    if (h < 0.0f) { y += h; h = -h; }
    qbox[0] = x; qbox[1] = y; qbox[2] = w; qbox[3] = h;
    EnterCriticalSection(&g_step_lock);
    for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
        if (!(type_mask & (1u << t))) continue;
        uint32_t n = 0u;
        if (!WorldGatherTypeLocked(t, &n)) continue;
        for (uint32_t i = 0; i < n; ++i) {
            if (!include_hidden && !(g_query_scratch.state[i] & 2u)) continue;
            if (WorldRoundedObbIntersect(qbox, 0.0f, 0.0f,
                                         g_query_scratch.xywh + i * 4u,
                                         g_query_scratch.rot[i], 0.0f)) {
                if (found < max_results) {
                    if (out_ids) out_ids[found] = g_query_scratch.ids[i];
                    if (out_types) out_types[found] = t;
                }
                ++found;
            }
        }
    }
    LeaveCriticalSection(&g_step_lock);
    if (out_count) *out_count = found;
    return (int)(found < max_results ? found : max_results);
}

int WorldQueryCircle(float cx, float cy, float radius, uint32_t type_mask,
                     int32_t *out_ids, uint32_t *out_types,
                     uint32_t max_results, uint32_t *out_count)
{
    uint32_t found = 0u;
    int include_hidden = (type_mask & PBE_QUERY_INCLUDE_HIDDEN) != 0u;
    double r2;
    if (out_count) *out_count = 0u;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!WorldFinite(cx) || !WorldFinite(cy) || !WorldFinite(radius) || radius < 0.0f)
        return PBE_ERR_INVALID_ARG;
    r2 = (double)radius * (double)radius;
    EnterCriticalSection(&g_step_lock);
    for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
        if (!(type_mask & (1u << t))) continue;
        uint32_t n = 0u;
        if (!WorldGatherTypeLocked(t, &n)) continue;
        for (uint32_t i = 0; i < n; ++i) {
            const float *b = g_query_scratch.xywh + i * 4u;
            double hx, hy, ox, oy, cs, sn, d2;
            if (!include_hidden && !(g_query_scratch.state[i] & 2u)) continue;
            if (b[2] <= 0.0f || b[3] <= 0.0f) continue;
            hx = (double)b[2] * 0.5;
            hy = (double)b[3] * 0.5;
            ox = (double)b[0] + hx;
            oy = (double)b[1] + hy;
            cs = cos((double)g_query_scratch.rot[i]);
            sn = sin((double)g_query_scratch.rot[i]);
            d2 = WorldPointToObbDistSq((double)cx, (double)cy, ox, oy, hx, hy, cs, sn);
            if (d2 <= r2) {
                if (found < max_results) {
                    if (out_ids) out_ids[found] = g_query_scratch.ids[i];
                    if (out_types) out_types[found] = t;
                }
                ++found;
            }
        }
    }
    LeaveCriticalSection(&g_step_lock);
    if (out_count) *out_count = found;
    return (int)(found < max_results ? found : max_results);
}

int WorldRaycast(float ox, float oy, float dx, float dy, float max_dist,
                 uint32_t type_mask, int32_t *out_id, uint32_t *out_type,
                 float *out_hit_xy, float *out_dist)
{
    double len, ndx, ndy, best_t;
    int hit = 0;
    int32_t best_id = 0;
    uint32_t best_type = 0u;
    int include_hidden = (type_mask & PBE_QUERY_INCLUDE_HIDDEN) != 0u;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!WorldFinite(ox) || !WorldFinite(oy) || !WorldFinite(dx) || !WorldFinite(dy) ||
        !WorldFinite(max_dist) || max_dist < 0.0f)
        return PBE_ERR_INVALID_ARG;
    len = hypot((double)dx, (double)dy);
    if (len <= 1e-12) return PBE_ERR_INVALID_ARG;
    ndx = (double)dx / len;
    ndy = (double)dy / len;
    best_t = (double)max_dist;
    EnterCriticalSection(&g_step_lock);
    for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
        if (!(type_mask & (1u << t))) continue;
        uint32_t n = 0u;
        if (!WorldGatherTypeLocked(t, &n)) continue;
        for (uint32_t i = 0; i < n; ++i) {
            double ht = 0.0;
            if (!include_hidden && !(g_query_scratch.state[i] & 2u)) continue;
            if (WorldRayObb((double)ox, (double)oy, ndx, ndy, best_t,
                            g_query_scratch.xywh + i * 4u,
                            g_query_scratch.rot[i], &ht)) {
                if (!hit || ht < best_t) {
                    hit = 1;
                    best_t = ht;
                    best_id = g_query_scratch.ids[i];
                    best_type = t;
                }
            }
        }
    }
    LeaveCriticalSection(&g_step_lock);
    if (hit) {
        if (out_id) *out_id = best_id;
        if (out_type) *out_type = best_type;
        if (out_dist) *out_dist = (float)best_t;
        if (out_hit_xy) {
            out_hit_xy[0] = (float)((double)ox + ndx * best_t);
            out_hit_xy[1] = (float)((double)oy + ndy * best_t);
        }
    }
    return hit;
}

int WorldRaycastAll(float ox, float oy, float dx, float dy, float max_dist,
                    uint32_t type_mask, int32_t *out_ids, uint32_t *out_types,
                    float *out_dists, uint32_t max_results, uint32_t *out_count)
{
    double len, ndx, ndy;
    int include_hidden = (type_mask & PBE_QUERY_INCLUDE_HIDDEN) != 0u;
    WorldRayHit *hits = NULL;
    uint32_t hit_count = 0u, hit_cap = 0u;
    if (out_count) *out_count = 0u;
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!WorldFinite(ox) || !WorldFinite(oy) || !WorldFinite(dx) || !WorldFinite(dy) ||
        !WorldFinite(max_dist) || max_dist < 0.0f)
        return PBE_ERR_INVALID_ARG;
    len = hypot((double)dx, (double)dy);
    if (len <= 1e-12) return PBE_ERR_INVALID_ARG;
    ndx = (double)dx / len;
    ndy = (double)dy / len;
    EnterCriticalSection(&g_step_lock);
    for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
        if (!(type_mask & (1u << t))) continue;
        uint32_t n = 0u;
        if (!WorldGatherTypeLocked(t, &n)) continue;
        for (uint32_t i = 0; i < n; ++i) {
            double ht = 0.0;
            if (!include_hidden && !(g_query_scratch.state[i] & 2u)) continue;
            if (WorldRayObb((double)ox, (double)oy, ndx, ndy, (double)max_dist,
                            g_query_scratch.xywh + i * 4u,
                            g_query_scratch.rot[i], &ht)) {
                if (hit_count == hit_cap) {
                    uint32_t nc = hit_cap ? hit_cap * 2u : 32u;
                    WorldRayHit *tmp = (WorldRayHit *)realloc(hits, (size_t)nc * sizeof(*tmp));
                    if (!tmp) continue;
                    hits = tmp;
                    hit_cap = nc;
                }
                hits[hit_count].id = g_query_scratch.ids[i];
                hits[hit_count].type = t;
                hits[hit_count].dist = (float)ht;
                ++hit_count;
            }
        }
    }
    LeaveCriticalSection(&g_step_lock);
    if (hit_count > 1u) qsort(hits, hit_count, sizeof(*hits), CompareRayHit);
    uint32_t ncopy = hit_count < max_results ? hit_count : max_results;
    for (uint32_t i = 0; i < ncopy; ++i) {
        if (out_ids) out_ids[i] = hits[i].id;
        if (out_types) out_types[i] = hits[i].type;
        if (out_dists) out_dists[i] = hits[i].dist;
    }
    free(hits);
    if (out_count) *out_count = hit_count;
    return (int)ncopy;
}

int WorldMemoryTrim(void)
{
    if (!WorldEnsure()) return PBE_OK;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    WorldTrimArray((void **)&g_orbits, &g_orbit_capacity, g_orbit_count, sizeof(*g_orbits));
    if (!g_orbit_count) {
        free(g_orbit_hash);
        g_orbit_hash = NULL;
        g_orbit_hash_capacity = 0u;
        g_orbit_hash_count = 0u;
    }
    WorldTrimArray((void **)&g_chains, &g_chain_capacity, g_chain_count, sizeof(*g_chains));
    WorldTrimArray((void **)&g_attaches, &g_attach_capacity, g_attach_count, sizeof(*g_attaches));
    WorldTrimArray((void **)&g_attach_rot_updates, &g_attach_rot_capacity, 0u, sizeof(*g_attach_rot_updates));
    for (uint32_t t = 0; t < WORLD_TYPE_COUNT; ++t) {
        free(g_snapshots[t].ids); free(g_snapshots[t].xywh); free(g_snapshots[t].state);
        memset(&g_snapshots[t], 0, sizeof(g_snapshots[t]));
        free(g_moves[t].ids); free(g_moves[t].data);
        memset(&g_moves[t], 0, sizeof(g_moves[t]));
    }
    free(g_snap_hash); g_snap_hash = NULL; g_snap_hash_capacity = g_snap_hash_count = 0u;
    WorldQueryScratchFree();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    return PBE_OK;
}

uint64_t WorldMemoryPeakBytes(void)
{
    uint64_t peak = 0u;
    if (!WorldEnsure()) return 0u;
    EnterCriticalSection(&g_lock);
    uint64_t cur = WorldCurrentBytesLocked();
    if (cur > g_world_peak_bytes) g_world_peak_bytes = cur;
    peak = g_world_peak_bytes;
    LeaveCriticalSection(&g_lock);
    return peak;
}

int WorldClearAll(void)
{
    if (!WorldEnsure()) return PBE_OK;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    for (uint32_t i = 0; i < g_chain_count; ++i) ChainClear(&g_chains[i]);
    g_chain_count = 0u;
    g_orbit_count = 0u;
    if (g_orbit_hash && g_orbit_hash_capacity) {
        for (uint32_t i = 0; i < g_orbit_hash_capacity; ++i)
            g_orbit_hash[i].orbit_index = UINT32_MAX;
    }
    g_orbit_hash_count = 0u;
    g_attach_count = 0u;
    g_attach_rot_count = 0u;
    WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    return PBE_OK;
}

int WorldSetActiveTag(uint16_t tag)
{
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    g_world_active_tag = tag;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

uint16_t WorldGetActiveTag(void)
{
    return g_world_active_tag;
}

int WorldFreeTag(uint16_t tag)
{
    int removed = 0;
    if (!tag || !WorldEnsure()) return 0;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    for (uint32_t i = g_orbit_count; i > 0u; --i) {
        if (g_orbits[i - 1u].tag == tag) {
            OrbitRemoveAt(i - 1u);
            ++removed;
        }
    }
    for (uint32_t i = g_chain_count; i > 0u; --i) {
        if (g_chains[i - 1u].tag == tag) {
            ChainRemoveAt(i - 1u);
            ++removed;
        }
    }
    for (uint32_t i = g_attach_count; i > 0u; --i) {
        if (g_attaches[i - 1u].tag == tag) {
            AttachRemoveAt(i - 1u);
            ++removed;
        }
    }
    WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    return removed;
}

int WorldMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!WorldEnsure()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    bytes = WorldCurrentBytesLocked();
    if (bytes > g_world_peak_bytes) g_world_peak_bytes = bytes;
    if (g_notify) flags |= 2u;
    out8[0] = bytes;
    out8[1] = 0u;
    out8[2] = (uint64_t)g_orbit_capacity;
    out8[3] = (uint64_t)g_orbit_count;
    out8[4] = (uint64_t)g_chain_capacity;
    out8[5] = (uint64_t)g_chain_count;
    out8[6] = (uint64_t)g_limit_orbits;
    out8[7] = flags;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

/* ========================================================================= */
/* Cross-module Parent-Child Hierarchy (WorldAttach / WorldDetach)           */
/* ========================================================================= */
int WorldAttach(uint32_t child_type, int32_t child_id,
                uint32_t parent_type, int32_t parent_id,
                float off_x, float off_y, float off_rot, uint32_t flags)
{
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (child_type >= WORLD_TYPE_COUNT || parent_type >= WORLD_TYPE_COUNT)
        return PBE_ERR_INVALID_ARG;
    if (child_type == parent_type && child_id == parent_id)
        return PBE_ERR_INVALID_ARG;
    if (!WorldFinite(off_x) || !WorldFinite(off_y) || !WorldFinite(off_rot))
        return PBE_ERR_INVALID_ARG;
    if (!flags) flags = PBE_ATTACH_ALL;
    flags &= PBE_ATTACH_ALL;
    if (!flags) return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&g_lock);
    int idx = AttachFindLocked(child_type, child_id);
    if (idx < 0) {
        if (!EnsureArray((void **)&g_attaches, &g_attach_capacity,
                         g_attach_count + 1u, sizeof(WorldAttachRecord))) {
            LeaveCriticalSection(&g_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        idx = (int)g_attach_count++;
    }
    WorldAttachRecord *at = &g_attaches[idx];
    at->child_type = child_type;
    at->child_id = child_id;
    at->parent_type = parent_type;
    at->parent_id = parent_id;
    at->off_x = off_x;
    at->off_y = off_y;
    at->off_rot = off_rot;
    at->flags = flags;
    at->child_snapshot = 0u;
    at->parent_snapshot = 0u;
    at->tag = g_world_active_tag;
    WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    WorldNotifyMotion();
    return PBE_OK;
}

int WorldDetach(uint32_t child_type, int32_t child_id)
{
    if (!WorldEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    int idx = AttachFindLocked(child_type, child_id);
    if (idx < 0) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    AttachRemoveAt((uint32_t)idx);
    WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    WorldNotifyMotion();
    return PBE_OK;
}

int WorldAttachBatch(uint32_t child_type, const int32_t *child_ids, uint32_t count,
                     uint32_t parent_type, int32_t parent_id,
                     const float *offsets, uint32_t flags)
{
    if (!count) return 0;
    if (!child_ids) return PBE_ERR_INVALID_ARG;
    int applied = 0;
    for (uint32_t i = 0u; i < count; ++i) {
        float ox = offsets ? offsets[i * 3u + 0u] : 0.0f;
        float oy = offsets ? offsets[i * 3u + 1u] : 0.0f;
        float orot = offsets ? offsets[i * 3u + 2u] : 0.0f;
        if (WorldAttach(child_type, child_ids[i], parent_type, parent_id, ox, oy, orot, flags) == PBE_OK)
            ++applied;
    }
    return applied;
}

int WorldDetachBatch(uint32_t child_type, const int32_t *child_ids, uint32_t count)
{
    if (!count) return 0;
    if (!child_ids) return PBE_ERR_INVALID_ARG;
    int removed = 0;
    EnterCriticalSection(&g_lock);
    for (uint32_t i = 0u; i < count; ++i) {
        int idx = AttachFindLocked(child_type, child_ids[i]);
        if (idx >= 0) {
            AttachRemoveAt((uint32_t)idx);
            ++removed;
        }
    }
    if (removed) WorldSyncHasMotionLocked();
    LeaveCriticalSection(&g_lock);
    if (removed) WorldNotifyMotion();
    return removed;
}

