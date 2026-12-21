/*
 * pbe_collide.inc - collisioni native condivise da Text e Sprite (e quindi
 * dalle GIF, che sono Sprite animati da pbe_media.dll).
 *
 * Stessa filosofia e stesso contratto di Rect (pbe_rect.c):
 *   - coppia sorgente -> hitbox, una sola hitbox per sorgente (registrare di
 *     nuovo la sostituisce); variante dinamica e statica;
 *   - senza debug la hitbox non viene disegnata; con debug viene colorata;
 *     Stop ripristina visibilita' e colore originali;
 *   - controllo swept: al primo ingresso la sorgente viene riportata al punto
 *     di contatto e la componente di velocita' normale viene azzerata, prima
 *     della callback; la callback scatta una volta per ingresso;
 *   - collider di finestra con maschera dei bordi RECT_EDGE_*;
 *   - nessun polling Python: il controllo gira nel tick nativo, dopo ogni
 *     registrazione e prima di ogni frame (PbeXColliderStep dal renderer).
 *   - callback chiamate fuori da tutti i lock: possono richiamare l'API.
 *
 * L'unita' di compilazione che lo include deve definire, PRIMA dell'include:
 *   COL_SCENE_LOCK() / COL_SCENE_UNLOCK()
 *   static int32_t ColHostFind(int32_t id);                 slot o EMPTY_SLOT
 *   static void ColHostBounds(UINT32 slot, float b[4]);     x, y, w, h
 *   static void ColHostShift(UINT32 slot, float dx, float dy);
 *   static void ColHostVelocity(UINT32 slot, float *vx, float *vy);
 *   static void ColHostStopAxes(UINT32 slot, int stop_x, int stop_y);
 *   static void ColHostSave(UINT32 slot, ColSaved *s);
 *   static int  ColHostApply(UINT32 slot, int debug, const float rgba[4]);
 *   static int  ColHostRestore(UINT32 slot, const ColSaved *s);
 *   static void ColHostWake(void);
 * Le funzioni Host sono chiamate con il lock di scena acquisito.
 */
#ifndef PBE_COLLIDE_INC
#define PBE_COLLIDE_INC

#ifndef RECT_EDGE_LEFT
#define RECT_EDGE_LEFT   0x01u
#define RECT_EDGE_RIGHT  0x02u
#define RECT_EDGE_TOP    0x04u
#define RECT_EDGE_BOTTOM 0x08u
#endif

typedef void (*ColPairFn)(int32_t id, int32_t collider_id);
typedef void (*ColWindowFn)(int32_t id, uint32_t sides);

#include "pbe_colindex.inc"

typedef struct ColPair {
    int32_t id;
    int32_t target_id;          /* 0 per il collider di finestra */
    float prev_a[4];
    float prev_b[4];
    ColSaved saved;
    ColPairFn callback;
    ColWindowFn window_callback;
    HWND window;
    uint8_t static_target;
    uint8_t window_target;
    uint8_t overlapping;
    uint8_t debug;
} ColPair;

typedef struct ColEvent {
    ColPairFn callback;
    ColWindowFn window_callback;
    int32_t id;
    int32_t target_id;
    uint32_t sides;
} ColEvent;

static CRITICAL_SECTION g_col_lock;
static _Atomic int g_col_lock_ready;
static _Atomic int g_col_in_flight;
static ColPair *g_col;
static UINT32 g_col_count, g_col_capacity;
static volatile LONG g_col_active;
static HWND volatile g_col_window;

static void ColOpen(void)
{
    if (!__atomic_load_n(&g_col_lock_ready, __ATOMIC_ACQUIRE)) {
        InitializeCriticalSection(&g_col_lock);
        __atomic_store_n(&g_col_lock_ready, 1, __ATOMIC_RELEASE);
    }
    g_col_count = 0u;
    ColIndexClear();
    InterlockedExchange(&g_col_active, 0);
}

/* Chiamata dalla chiusura della scena: libera tutte le coppie. */
static void ColClose(void)
{
    int had_lock;
    InterlockedExchange(&g_col_active, 0);
    InterlockedExchangePointer((PVOID volatile *)&g_col_window, NULL);
    had_lock = __atomic_exchange_n(&g_col_lock_ready, 0, __ATOMIC_ACQ_REL);
    if (had_lock) EnterCriticalSection(&g_col_lock);
    free(g_col);
    g_col = NULL;
    g_col_count = g_col_capacity = 0u;
    ColIndexFree();
    if (had_lock) {
        LeaveCriticalSection(&g_col_lock);
        while (__atomic_load_n(&g_col_in_flight, __ATOMIC_ACQUIRE) > 0)
            SwitchToThread();
        DeleteCriticalSection(&g_col_lock);
    }
}

static int ColEnsure(UINT32 need)
{
    UINT32 cap;
    ColPair *next;
    if (need <= g_col_capacity) return 1;
    cap = g_col_capacity ? g_col_capacity : 8u;
    while (cap < need) {
        if (cap > UINT32_MAX / 2u) return 0;
        cap *= 2u;
    }
    next = (ColPair *)realloc(g_col, (size_t)cap * sizeof(ColPair));
    if (!next) return 0;
    g_col = next;
    g_col_capacity = cap;
    return 1;
}

/* Ripristina la hitbox solo se nessun'altra coppia la usa ancora. */
static int ColRestoreTargetLocked(UINT32 index)
{
    const ColPair *c = &g_col[index];
    const ColTgtEnt *t;
    int32_t slot;
    if (c->window_target) return 0;
    t = ColTgtFind(c->target_id);
    if (!t || t->refs > 1u) return 0;     /* la coppia stessa conta come 1 */
    slot = ColHostFind(c->target_id);
    if (slot == EMPTY_SLOT) return 0;
    return ColHostRestore((UINT32)slot, &t->saved);
}

static int ColRemoveAtLocked(UINT32 index, int restore)
{
    int visual = restore ? ColRestoreTargetLocked(index) : 0;
    int32_t id = g_col[index].id;
    if (!g_col[index].window_target) ColTgtUnref(g_col[index].target_id);
    ColSrcDel(id);
    --g_col_count;
    if (index != g_col_count) {
        g_col[index] = g_col[g_col_count];
        (void)ColSrcSet(g_col[index].id, index);   /* voce esistente: nessuna allocazione */
    }
    if (!g_col_count) InterlockedExchange(&g_col_active, 0);
    return visual;
}

#ifndef COL_PRECISE_PAIR
#define COL_PRECISE_PAIR(id_a, id_b, slot_a, slot_b) 1
#endif
#ifndef COL_USE_SWEEP
#define COL_USE_SWEEP 1
#endif

static inline int ColOverlap(const float a[4], const float b[4])
{
    double al = a[0], at = a[1], ar = (double)a[0] + a[2], ab = (double)a[1] + a[3];
    double bl = b[0], bt = b[1], br = (double)b[0] + b[2], bb = (double)b[1] + b[3];
    if (ar < al) { double t = al; al = ar; ar = t; }
    if (ab < at) { double t = at; at = ab; ab = t; }
    if (br < bl) { double t = bl; bl = br; br = t; }
    if (bb < bt) { double t = bt; bt = bb; bb = t; }
    return al < ar && at < ab && bl < br && bt < bb &&
           al < br && bl < ar && at < bb && bt < ab;
}

/* Interseca [lo, hi] con i tempi in cui f(t)<=0, con f lineare. */
static int ColSweepRestrictLEZero(double f0, double f1,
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

static int ColSweepEdges(const float bounds[4], double edges[4])
{
    double x = bounds[0], y = bounds[1];
    double x2 = x + (double)bounds[2];
    double y2 = y + (double)bounds[3];
    if (!isfinite(x) || !isfinite(y) ||
        !isfinite((double)bounds[2]) || !isfinite((double)bounds[3]))
        return 0;
    edges[0] = x < x2 ? x : x2;
    edges[1] = y < y2 ? y : y2;
    edges[2] = x > x2 ? x : x2;
    edges[3] = y > y2 ? y : y2;
    return 1;
}

static double ColSweepEntryTime(double f0, double f1)
{
    if (f0 > 0.0 && f1 <= 0.0) return -f0 / (f1 - f0);
    if (f0 == 0.0 && f1 < 0.0) return 0.0;
    return -INFINITY;
}

/* Primo istante di contatto [0,1] fra A (a0 -> a1) e B (b0 -> b1).
   Interpola tutti e quattro i bordi, quindi gestisce resize/scale nello stesso
   aggiornamento del movimento. normal: 1 = asse X, 2 = asse Y. */
static int ColSweep(const float a0[4], const float a1[4],
                    const float b0[4], const float b1[4],
                    double *t_out, int *normal)
{
    double ae0[4], ae1[4], be0[4], be1[4];
    double lo = 0.0, hi = 1.0;
    double f0, f1, x_entry = -INFINITY, y_entry = -INFINITY;
    if (!t_out || !normal ||
        !ColSweepEdges(a0, ae0) || !ColSweepEdges(a1, ae1) ||
        !ColSweepEdges(b0, be0) || !ColSweepEdges(b1, be1))
        return 0;

    /* A.left <= B.right */
    f0 = ae0[0] - be0[2]; f1 = ae1[0] - be1[2];
    x_entry = ColSweepEntryTime(f0, f1);
    if (!ColSweepRestrictLEZero(f0, f1, &lo, &hi)) return 0;
    /* B.left <= A.right */
    f0 = be0[0] - ae0[2]; f1 = be1[0] - ae1[2];
    {
        double entry = ColSweepEntryTime(f0, f1);
        if (entry > x_entry) x_entry = entry;
    }
    if (!ColSweepRestrictLEZero(f0, f1, &lo, &hi)) return 0;
    /* A.top <= B.bottom */
    f0 = ae0[1] - be0[3]; f1 = ae1[1] - be1[3];
    y_entry = ColSweepEntryTime(f0, f1);
    if (!ColSweepRestrictLEZero(f0, f1, &lo, &hi)) return 0;
    /* B.top <= A.bottom */
    f0 = be0[1] - ae0[3]; f1 = be1[1] - ae1[3];
    {
        double entry = ColSweepEntryTime(f0, f1);
        if (entry > y_entry) y_entry = entry;
    }
    if (!ColSweepRestrictLEZero(f0, f1, &lo, &hi) ||
        lo > 1.0 || hi < 0.0)
        return 0;

    *t_out = lo;
    *normal = x_entry > y_entry ? 1 : 2;
    return 1;
}

static uint32_t ColTouchMask(const RECT *c, const float b[4])
{
    float l = b[0], t = b[1], r = b[0] + b[2], bo = b[1] + b[3];
    uint32_t m = 0u;
    if (l <= (float)c->left && r >= (float)c->left) m |= RECT_EDGE_LEFT;
    if (l <= (float)c->right && r >= (float)c->right) m |= RECT_EDGE_RIGHT;
    if (t <= (float)c->top && bo >= (float)c->top) m |= RECT_EDGE_TOP;
    if (t <= (float)c->bottom && bo >= (float)c->bottom) m |= RECT_EDGE_BOTTOM;
    return m;
}

static uint32_t ColOutsideMask(const RECT *c, const float b[4], int partial)
{
    float l = b[0], t = b[1], r = b[0] + b[2], bo = b[1] + b[3];
    uint32_t m = 0u;
    if (partial) {
        if (l < (float)c->left) m |= RECT_EDGE_LEFT;
        if (r > (float)c->right) m |= RECT_EDGE_RIGHT;
        if (t < (float)c->top) m |= RECT_EDGE_TOP;
        if (bo > (float)c->bottom) m |= RECT_EDGE_BOTTOM;
    } else {
        if (r < (float)c->left) m |= RECT_EDGE_LEFT;
        if (l > (float)c->right) m |= RECT_EDGE_RIGHT;
        if (bo < (float)c->top) m |= RECT_EDGE_TOP;
        if (t > (float)c->bottom) m |= RECT_EDGE_BOTTOM;
    }
    return m;
}

/* Controllo completo. Nessun costo se non ci sono coppie attive. */
static void ColCheck(void)
{
    if (!InterlockedCompareExchange(&g_col_active, 0, 0) ||
        !__atomic_load_n(&g_col_lock_ready, __ATOMIC_ACQUIRE))
        return;
    for (;;) {
        ColEvent stack_events[16];
        ColEvent *events = stack_events;
        UINT32 n = 0u, cap = 16u;
        int more = 0, visual = 0;

        __atomic_fetch_add(&g_col_in_flight, 1, __ATOMIC_ACQ_REL);
        if (!__atomic_load_n(&g_col_lock_ready, __ATOMIC_ACQUIRE)) {
            __atomic_fetch_sub(&g_col_in_flight, 1, __ATOMIC_RELEASE);
            break;
        }
        EnterCriticalSection(&g_col_lock);
        COL_SCENE_LOCK();
        for (UINT32 i = 0; i < g_col_count; ) {
            ColPair *c = &g_col[i];
            int32_t a = ColHostFind(c->id);
            float ab[4], bb[4];
            int current = 0, swept = 0;
            uint32_t sides = 0u;
            if (a == EMPTY_SLOT) {               /* sorgente rimossa: coppia chiusa */
                visual |= ColRemoveAtLocked(i, 1);
                continue;
            }
            ColHostBounds((UINT32)a, ab);
            if (c->window_target) {
                RECT client;
                if (!c->window || !GetClientRect(c->window, &client)) {
                    c->overlapping = 0u; ++i; continue;
                }
                {
                    /* Fermata sul bordo: riporta dentro solo gli assi usciti
                       mentre si muoveva verso l'esterno. */
                    uint32_t out = ColOutsideMask(&client, ab, 1);
                    uint32_t was = ColOutsideMask(&client, c->prev_a, 1);
                    float sx = 0.0f, sy = 0.0f;
                    int stop_x = 0, stop_y = 0;
                    if ((out & RECT_EDGE_LEFT) && !(was & RECT_EDGE_LEFT) && ab[0] < c->prev_a[0])
                    { sx = (float)client.left - ab[0]; stop_x = 1; }
                    if ((out & RECT_EDGE_RIGHT) && !(was & RECT_EDGE_RIGHT) && ab[0] > c->prev_a[0])
                    { sx = (float)client.right - (ab[0] + ab[2]); stop_x = 1; }
                    if ((out & RECT_EDGE_TOP) && !(was & RECT_EDGE_TOP) && ab[1] < c->prev_a[1])
                    { sy = (float)client.top - ab[1]; stop_y = 1; }
                    if ((out & RECT_EDGE_BOTTOM) && !(was & RECT_EDGE_BOTTOM) && ab[1] > c->prev_a[1])
                    { sy = (float)client.bottom - (ab[1] + ab[3]); stop_y = 1; }
                    if (stop_x || stop_y) {
                        ColHostShift((UINT32)a, sx, sy);
                        ColHostStopAxes((UINT32)a, stop_x, stop_y);
                        ColHostBounds((UINT32)a, ab);
                    }
                }
                sides = ColTouchMask(&client, ab) | ColOutsideMask(&client, ab, 0);
                current = sides != 0u;
            } else {
                int32_t b = ColHostFind(c->target_id);
                if (b == EMPTY_SLOT) {           /* hitbox rimossa: coppia chiusa */
                    visual |= ColRemoveAtLocked(i, 0);
                    continue;
                }
                ColHostBounds((UINT32)b, bb);
                if (COL_USE_SWEEP && !c->overlapping && !ColOverlap(c->prev_a, c->prev_b)) {
                    double t;
                    int normal;
                    const float *b0 = c->static_target ? bb : c->prev_b;
                    if (ColSweep(c->prev_a, ab, b0, bb, &t, &normal)) {
                        float hx = (float)((double)c->prev_a[0] + ((double)ab[0] - c->prev_a[0]) * t);
                        float hy = (float)((double)c->prev_a[1] + ((double)ab[1] - c->prev_a[1]) * t);
                        float sx = hx - ab[0], sy = hy - ab[1];
                        float bsx = 0.0f, bsy = 0.0f;
                        if (!c->static_target) {
                            float bhx = (float)((double)c->prev_b[0] + ((double)bb[0] - c->prev_b[0]) * t);
                            float bhy = (float)((double)c->prev_b[1] + ((double)bb[1] - c->prev_b[1]) * t);
                            bsx = bhx - bb[0];
                            bsy = bhy - bb[1];
                        }
                        if (sx != 0.0f || sy != 0.0f) ColHostShift((UINT32)a, sx, sy);
                        if (bsx != 0.0f || bsy != 0.0f) ColHostShift((UINT32)b, bsx, bsy);
                        if (COL_PRECISE_PAIR(c->id, c->target_id, (UINT32)a, (UINT32)b)) {
                            swept = 1;
                            ColHostStopAxes((UINT32)a, normal == 1, normal == 2);
                            if (!c->static_target) {
                                float bvx = 0.0f, bvy = 0.0f;
                                ColHostVelocity((UINT32)b, &bvx, &bvy);
                                if ((normal == 1 && bvx != 0.0f) || (normal == 2 && bvy != 0.0f))
                                    ColHostStopAxes((UINT32)b, normal == 1, normal == 2);
                            }
                            ColHostBounds((UINT32)a, ab);
                            if (bsx != 0.0f || bsy != 0.0f) ColHostBounds((UINT32)b, bb);
                        } else {
                            if (sx != 0.0f || sy != 0.0f) ColHostShift((UINT32)a, -sx, -sy);
                            if (bsx != 0.0f || bsy != 0.0f) ColHostShift((UINT32)b, -bsx, -bsy);
                        }
                    }
                }
                current = ColOverlap(ab, bb) &&
                    COL_PRECISE_PAIR(c->id, c->target_id, (UINT32)a, (UINT32)b);
                memcpy(c->prev_b, bb, sizeof(bb));
            }
            if ((current || swept) && !c->overlapping) {
                if (n == cap) {
                    ColEvent *grown = (cap <= UINT32_MAX / 2u)
                        ? (ColEvent *)malloc((size_t)cap * 2u * sizeof(ColEvent))
                        : NULL;
                    if (!grown) { more = 1; break; }
                    memcpy(grown, events, (size_t)n * sizeof(ColEvent));
                    if (events != stack_events) free(events);
                    events = grown;
                    cap *= 2u;
                }
                events[n].callback = c->callback;
                events[n].window_callback = c->window_callback;
                events[n].id = c->id;
                events[n].target_id = c->target_id;
                events[n].sides = sides;
                ++n;
            }
            c->overlapping = (uint8_t)(current || swept);
            memcpy(c->prev_a, ab, sizeof(ab));
            ++i;
        }
        COL_SCENE_UNLOCK();
        LeaveCriticalSection(&g_col_lock);
        __atomic_fetch_sub(&g_col_in_flight, 1, __ATOMIC_RELEASE);
        if (visual) ColHostWake();

        for (UINT32 i = 0; i < n; ++i) {
            if (events[i].window_callback)
                events[i].window_callback(events[i].id, events[i].sides);
            else if (events[i].callback)
                events[i].callback(events[i].id, events[i].target_id);
        }
        if (events != stack_events) free(events);
        if (!more) break;
    }
}

/* Registra (o sostituisce) la coppia; lock di collisione e scena acquisiti.
   Se sorgente o hitbox non esistono ritorna PBE_ERR_NOT_FOUND senza toccare
   nulla: l'eventuale coppia precedente della sorgente resta attiva. */
static int ColRegisterLocked(int32_t id, int32_t target_id, UINT32 debug,
                             const float rgba[4], ColPairFn cb,
                             uint8_t static_target, int *visual)
{
    int32_t a = ColHostFind(id), b = ColHostFind(target_id);
    int index;
    ColPair *c;
    if (a == EMPTY_SLOT || b == EMPTY_SLOT) return PBE_ERR_NOT_FOUND;
    index = ColFindIndex(id);
    if (index >= 0 && (g_col[index].window_target || g_col[index].target_id != target_id)) {
        *visual |= ColRemoveAtLocked((UINT32)index, 1);
        index = -1;
    }
    if (index < 0) {
        ColSaved original;
        const ColTgtEnt *shared = ColTgtFind(target_id);
        ColTgtEnt *ref;
        if (shared) original = shared->saved;
        else ColHostSave((UINT32)b, &original);
        if (!ColEnsure(g_col_count + 1u)) return PBE_ERR_OUT_OF_MEMORY;
        ref = ColTgtRef(target_id, &original);
        if (!ref) return PBE_ERR_OUT_OF_MEMORY;
        if (!ColSrcSet(id, g_col_count)) {
            ColTgtUnref(target_id);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        index = (int)g_col_count++;
        c = &g_col[index];
        memset(c, 0, sizeof(*c));
        c->id = id;
        c->target_id = target_id;
        c->saved = ref->saved;
    } else {
        c = &g_col[index];
        if (c->debug && !debug) {
            const ColTgtEnt *t = ColTgtFind(target_id);
            if (t && t->refs <= 1u)
                *visual |= ColHostRestore((UINT32)b, &t->saved);
        }
    }
    c->callback = cb;
    c->window_callback = NULL;
    c->window = NULL;
    c->static_target = static_target;
    c->window_target = 0u;
    c->overlapping = 0u;
    c->debug = (uint8_t)(debug != 0u);
    *visual |= ColHostApply((UINT32)b, (int)c->debug, rgba);
    ColHostBounds((UINT32)a, c->prev_a);
    ColHostBounds((UINT32)b, c->prev_b);
    InterlockedExchange(&g_col_active, 1);
    return PBE_OK;
}

static int ColWindowRegisterLocked(int32_t id, HWND window, ColWindowFn cb, int *visual)
{
    int32_t a = ColHostFind(id);
    int index;
    ColPair *c;
    if (a == EMPTY_SLOT) return PBE_ERR_NOT_FOUND;
    index = ColFindIndex(id);
    if (index >= 0 && !g_col[index].window_target) {
        *visual |= ColRemoveAtLocked((UINT32)index, 1);
        index = -1;
    }
    if (index < 0) {
        if (!ColEnsure(g_col_count + 1u) || !ColSrcSet(id, g_col_count))
            return PBE_ERR_OUT_OF_MEMORY;
        index = (int)g_col_count++;
    }
    c = &g_col[index];
    memset(c, 0, sizeof(*c));
    c->id = id;
    c->window_callback = cb;
    c->window = window;
    c->window_target = 1u;
    c->static_target = 1u;
    ColHostBounds((UINT32)a, c->prev_a);
    InterlockedExchange(&g_col_active, 1);
    return PBE_OK;
}

static int ColArgsValid(UINT32 debug, const float rgba[4], const void *cb)
{
    if (!cb || debug > 1u) return 0;
    if (debug)
        for (int i = 0; i < 4; ++i)
            if (!isfinite(rgba[i])) return 0;
    return 1;
}

/* ---- API comuni (le DLL le esportano con il proprio prefisso) ---------- */
/* applied (facoltativo): applied[i] = 1 se la coppia i e' stata registrata, 0 se
   saltata (ID uguali o inesistenti) o non raggiunta per errore. Permette a
   Python di tenere le callback allineate allo stato nativo. Con ID ripetuti
   nel batch vince l'ultima coppia applicata di quella sorgente. */
static int ColPairBatch(const int32_t *ids, const int32_t *targets, UINT32 count,
                        UINT32 debug, float r, float g, float b, float a,
                        ColPairFn cb, uint8_t static_target, uint8_t *applied_mask)
{
    const float rgba[4] = {r, g, b, a};
    int applied = 0, visual = 0, rc = PBE_OK;
    if (!COL_ATTACHED()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !targets || !ColArgsValid(debug, rgba, (const void *)cb))
        return PBE_ERR_INVALID_ARG;
    if (applied_mask) memset(applied_mask, 0, count);
    EnterCriticalSection(&g_col_lock);
    COL_SCENE_LOCK();
    for (UINT32 i = 0; i < count; ++i) {
        if (ids[i] == targets[i]) continue;
        rc = ColRegisterLocked(ids[i], targets[i], debug, rgba, cb, static_target, &visual);
        if (rc == PBE_OK) { ++applied; if (applied_mask) applied_mask[i] = 1u; }
        else if (rc == PBE_ERR_NOT_FOUND) rc = PBE_OK;
        else break;
    }
    COL_SCENE_UNLOCK();
    LeaveCriticalSection(&g_col_lock);
    if (visual) ColHostWake();
    if (applied) ColCheck();
    return rc == PBE_OK ? applied : rc;
}

static int ColPairOne(int32_t id, int32_t target, UINT32 debug,
                      float r, float g, float b, float a,
                      ColPairFn cb, uint8_t static_target)
{
    int rc;
    if (!COL_ATTACHED()) return PBE_ERR_NOT_INITIALIZED;
    if (id == target) return PBE_ERR_INVALID_ARG;
    rc = ColPairBatch(&id, &target, 1u, debug, r, g, b, a, cb, static_target, NULL);
    if (rc < 0) return rc;
    return rc == 1 ? PBE_OK : PBE_ERR_NOT_FOUND;
}

static int ColPairStopBatch(const int32_t *ids, const int32_t *targets, UINT32 count)
{
    int applied = 0, visual = 0;
    if (!COL_ATTACHED()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !targets) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_col_lock);
    COL_SCENE_LOCK();
    for (UINT32 i = 0; i < count; ++i) {
        int index = ColFindIndex(ids[i]);
        if (index < 0 || g_col[index].window_target || g_col[index].target_id != targets[i])
            continue;
        visual |= ColRemoveAtLocked((UINT32)index, 1);
        ++applied;
    }
    COL_SCENE_UNLOCK();
    LeaveCriticalSection(&g_col_lock);
    if (visual) ColHostWake();
    return applied;
}

static int ColWindowBatch(const int32_t *ids, UINT32 count, HWND window, ColWindowFn cb,
                          uint8_t *applied_mask)
{
    int applied = 0, visual = 0, rc = PBE_OK;
    if (!COL_ATTACHED()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !cb || !window || !IsWindow(window)) return PBE_ERR_INVALID_ARG;
    if (applied_mask) memset(applied_mask, 0, count);
    EnterCriticalSection(&g_col_lock);
    COL_SCENE_LOCK();
    for (UINT32 i = 0; i < count; ++i) {
        rc = ColWindowRegisterLocked(ids[i], window, cb, &visual);
        if (rc == PBE_OK) { ++applied; if (applied_mask) applied_mask[i] = 1u; }
        else if (rc == PBE_ERR_NOT_FOUND) rc = PBE_OK;
        else break;
    }
    COL_SCENE_UNLOCK();
    LeaveCriticalSection(&g_col_lock);
    if (visual) ColHostWake();
    if (applied) ColCheck();
    return rc == PBE_OK ? applied : rc;
}

static int ColWindowStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0;
    if (!COL_ATTACHED()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_col_lock);
    COL_SCENE_LOCK();
    for (UINT32 i = 0; i < count; ++i) {
        int index = ColFindIndex(ids[i]);
        if (index < 0 || !g_col[index].window_target) continue;
        (void)ColRemoveAtLocked((UINT32)index, 0);
        ++applied;
    }
    COL_SCENE_UNLOCK();
    LeaveCriticalSection(&g_col_lock);
    return applied;
}

/* outside = 0: bordi toccati; 1: bordi superati (stessa semantica di Rect). */
static int ColBoundsMaskLocked(int32_t id, const RECT *client, int outside)
{
    int32_t slot = ColHostFind(id);
    float b[4], l, r, t, bo;
    unsigned m = 0u;
    if (slot == EMPTY_SLOT) return PBE_ERR_NOT_FOUND;
    ColHostBounds((UINT32)slot, b);
    l = b[0]; r = b[0] + b[2]; t = b[1]; bo = b[1] + b[3];
    if (outside) {
        if (l < (float)client->left) m |= RECT_EDGE_LEFT;
        if (r > (float)client->right) m |= RECT_EDGE_RIGHT;
        if (t < (float)client->top) m |= RECT_EDGE_TOP;
        if (bo > (float)client->bottom) m |= RECT_EDGE_BOTTOM;
    } else {
        if (l == (float)client->left || r == (float)client->left) m |= RECT_EDGE_LEFT;
        if (l == (float)client->right || r == (float)client->right) m |= RECT_EDGE_RIGHT;
        if (t == (float)client->top || bo == (float)client->top) m |= RECT_EDGE_TOP;
        if (t == (float)client->bottom || bo == (float)client->bottom) m |= RECT_EDGE_BOTTOM;
    }
    return (int)m;
}

static int ColBoundsBatch(const int32_t *ids, UINT32 count, int32_t *out, int outside)
{
    HWND window;
    RECT client;
    int found = 0;
    if (!COL_ATTACHED()) return PBE_ERR_NOT_INITIALIZED;
    if (count && (!ids || !out)) return PBE_ERR_INVALID_ARG;
    window = (HWND)InterlockedCompareExchangePointer((PVOID volatile *)&g_col_window, NULL, NULL);
    if (!window || !GetClientRect(window, &client)) return PBE_ERR_NOT_INITIALIZED;
    COL_SCENE_LOCK();
    for (UINT32 i = 0; i < count; ++i) {
        out[i] = ColBoundsMaskLocked(ids[i], &client, outside);
        if (out[i] >= 0) ++found;
    }
    COL_SCENE_UNLOCK();
    return found;
}

static int ColBoundsOne(int32_t id, int outside)
{
    int32_t out = 0;
    int rc = ColBoundsBatch(&id, 1u, &out, outside);
    return rc < 0 ? rc : out;
}

#endif /* PBE_COLLIDE_INC */
