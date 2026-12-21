/*
 * pbe_rect_batch.inc - versioni BATCH di tutte le funzioni Rect.
 * Incluso alla fine di pbe_rect.c: stessa unita' di compilazione, stessa
 * scena, stessa hash, stessi helper. Nessun nuovo file da compilare.
 *
 * Perche' un batch e' piu' veloce di N chiamate singole
 * -----------------------------------------------------
 *  - UNA chiamata ctypes e UN lock per tutto il gruppo (invece di N);
 *  - gli ID sono risolti in slot in un primo passaggio, con prefetch della
 *    hash, e poi applicati in un secondo passaggio che e' un ciclo stretto
 *    sugli array SoA (nessuna chiamata, nessuna allocazione per elemento);
 *  - UNA sola notifica al renderer e UN solo controllo collisioni alla fine;
 *  - tutti i valori sono validati PRIMA di toccare la scena: un valore non
 *    valido rifiuta l'intero batch e non cambia nulla.
 *
 * Contratto comune (identico a pbe_text_batch.inc)
 * ------------------------------------------------
 *  - ids e' un array int32_t[count]. Gli array di valori sono piatti.
 *  - Regola del riciclo: l'elemento i usa il gruppo di valori (i % nvalues).
 *      nvalues == 1      -> lo stesso valore a tutti (broadcast);
 *      nvalues == count  -> un valore per elemento;
 *      1 < nvalues < count -> i valori si ripetono (es. 30 colori su 1000
 *                             Rect: il Rect i prende il colore i % 30).
 *  - Ritorno: >= 0 = numero di elementi applicati; < 0 = codice PBE_ERR_*
 *    (errore globale: nulla e' stato modificato, salvo PBE_ERR_OUT_OF_MEMORY
 *    e PBE_ERR_TIMER che possono arrivare a lavoro parzialmente fatto).
 *    Un ID inesistente (o duplicato, nei batch di creazione) viene saltato e
 *    non e' contato: se il ritorno e' minore di count, qualcosa e' stato
 *    saltato (RectExistsBatch dice quali).
 *  - count == 0 e' valido e ritorna 0.
 */

#define PBE_BATCH_STAGGER 0x01u   /* Coloring: ogni elemento parte da un colore diverso */
#define BATCH_PREFETCH    8u      /* quanti ID in anticipo si precarica la hash */

static int32_t *g_bslots;          /* scratch: slot risolti (protetto dal lock) */
static UINT32 g_bslots_cap;

static void BatchScratchFree(void)
{
    free(g_bslots);
    g_bslots = NULL;
    g_bslots_cap = 0u;
}

/* Con scene->lock acquisito: slot[i] = slot dell'ID i, oppure EMPTY_SLOT. */
static int BatchSlots(PbeScene *d, const int32_t *ids, UINT32 count)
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
    if (d->direct_id_map) {
        const SceneMemory *S = &d->scene;
        for (UINT32 i = 0; i < count; ++i) {
            int64_t slot = (int64_t)ids[i] - d->direct_id_base;
            g_bslots[i] = (slot >= 0 && (uint64_t)slot < d->used &&
                           S->order_pos[(UINT32)slot] != EMPTY_SLOT &&
                           !S->internal[(UINT32)slot])
                ? (int32_t)slot : EMPTY_SLOT;
        }
        return 1;
    }
    if (!d->hash_capacity) {
        for (UINT32 i = 0; i < count; ++i) g_bslots[i] = EMPTY_SLOT;
        return 1;
    }
    {
        const UINT32 mask = d->hash_capacity - 1u;
        for (UINT32 i = 0; i < count; ++i) {
            if (i + BATCH_PREFETCH < count) {
                UINT32 h = HashMix(ids[i + BATCH_PREFETCH]) & mask;
                __builtin_prefetch(&d->hash_ids[h]);
                __builtin_prefetch(&d->hash_slots[h]);
            }
            g_bslots[i] = HashFindSlot(d, ids[i]);
        }
    }
    return 1;
}

#define BOLD_STACK_COUNT 16u

/* Scratch locale dei vecchi bordi: evita accessi globali dopo LeaveCriticalSection. */
static float *OldBoundsAlloc(UINT32 count, float *stack_buf)
{
    size_t bytes;
    if (count <= BOLD_STACK_COUNT) return stack_buf;
    if (!CheckedMulSize((size_t)count, 4u * sizeof(float), &bytes)) return NULL;
    return (float *)malloc(bytes);
}

static void OldBoundsFree(float *buf, float *stack_buf)
{
    if (buf && buf != stack_buf) free(buf);
}

static int BArrFinite(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!isfinite(v[i])) return 0;
    return 1;
}
static int BArrNonnegative(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (v[i] < 0.0f) return 0;
    return 1;
}
static int BArrAlpha(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!(v[i] >= 0.0f && v[i] <= 1.0f)) return 0;
    return 1;
}
static int BArrPositive(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!(v[i] > 0.0f && v[i] <= FLT_MAX)) return 0;
    return 1;
}
static int BGroups(UINT32 nvalues, UINT32 per_group, size_t *total)
{
    return nvalues && CheckedMulSize((size_t)nvalues, per_group, total);
}

/* Se il timer nativo non parte, l'animazione appena richiesta viene annullata
   (come fanno le funzioni singole). */
static void BatchCancel(PbeScene *d, UINT32 slot, UINT32 what)
{
    SceneMemory *S = &d->scene;
    if (what & ANIM_PATH) {
        S->path_mode[slot] = PATH_NONE; S->path_speed[slot] = 0.0f;
        S->path_target_id[slot] = 0;    S->path_mask[slot] = 0u;
    }
    if (what & ANIM_MOVE)  { S->vx[slot] = S->vy[slot] = 0.0f; }
    if (what & ANIM_SIZE)  SizingClear(d, slot);
    if (what & ANIM_ALPHA) S->alpha_speed[slot] = 0.0f;
    if (what & ANIM_COLOR) ColoringClear(d, slot);
    (void)AnimSync(d, slot);
}

/* Dopo il batch, fuori dal lock: una sola notifica di movimento. */
static int BatchMotionDone(PbeScene *d, const int32_t *ids, UINT32 count,
                           UINT32 what, int render, int applied)
{
    if (applied <= 0) return applied;
    if (!Notify(d, PBE_NOTIFY_MOTION)) {
        PbeSceneLock(d);
        if (BatchSlots(d, ids, count))
            for (UINT32 i = 0; i < count; ++i)
                if (g_bslots[i] != EMPTY_SLOT) BatchCancel(d, (UINT32)g_bslots[i], what);
        LeaveCriticalSection(&d->lock);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (render) (void)Notify(d, PBE_NOTIFY_RENDER);
    return applied;
}

#define BATCH_PROLOGUE(ids, count)                         \
    PbeScene *d = &g_scene;                                \
    SceneMemory *S = &d->scene;                            \
    (void)S;                                               \
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;    \
    if (!(count)) return 0;                                \
    if (!(ids)) return PBE_ERR_INVALID_ARG

#define BATCH_LOCK_SLOTS(ids, count)                       \
    PbeSceneLock(d);                        \
    if (!BatchSlots(d, (ids), (count))) {                  \
        LeaveCriticalSection(&d->lock);                    \
        return PBE_ERR_OUT_OF_MEMORY;                      \
    }

#define BATCH_NEXT(k, n) do { if (++(k) == (n)) (k) = 0u; } while (0)

/* Espansione palette ciclica senza un loop per ogni Rect.
   Si convertono solo i colori della palette; il prefisso gia' scritto viene
   replicato con memcpy doubling, mantenendo esattamente il ciclo i % ncolors. */
static inline uint32_t PbeRectColorByte(float v)
{
    if (!(v > 0.0f)) return 0u;
    if (v >= 1.0f) return 255u;
    return (uint32_t)(v * 255.0f + 0.5f);
}

static inline uint32_t PbeRectPackColor8(const float *c)
{
    return PbeRectColorByte(c[0]) |
           (PbeRectColorByte(c[1]) << 8) |
           (PbeRectColorByte(c[2]) << 16) |
           (PbeRectColorByte(c[3]) << 24);
}

static void PbeRectRepeatPrefix(void *base, size_t item_size,
                                UINT32 count, UINT32 seed)
{
    uint8_t *dst = (uint8_t *)base;
    UINT32 filled = seed;
    while (filled < count) {
        UINT32 chunk = filled;
        if (chunk > count - filled) chunk = count - filled;
        memcpy(dst + (size_t)filled * item_size, dst,
               (size_t)chunk * item_size);
        filled += chunk;
    }
}

static void PbeRectWritePalette(PbeScene *d, UINT32 first, UINT32 count,
                                const float *rgba, UINT32 ncolors,
                                int write_alpha_target)
{
    SceneMemory *S = &d->scene;
    UINT32 seed = count < ncolors ? count : ncolors;
    for (UINT32 i = 0; i < seed; ++i) {
        const float *c = rgba + (size_t)i * 4u;
        UINT32 slot = first + i;
        S->r[slot] = c[0]; S->g[slot] = c[1];
        S->b[slot] = c[2]; S->a[slot] = c[3];
        S->rgba8[slot] = PbeRectPackColor8(c);
        if (write_alpha_target) S->alpha_target[slot] = c[3];
    }
    PbeRectRepeatPrefix(S->r + first, sizeof(float), count, seed);
    PbeRectRepeatPrefix(S->g + first, sizeof(float), count, seed);
    PbeRectRepeatPrefix(S->b + first, sizeof(float), count, seed);
    PbeRectRepeatPrefix(S->a + first, sizeof(float), count, seed);
    PbeRectRepeatPrefix(S->rgba8 + first, sizeof(uint32_t), count, seed);
    if (write_alpha_target)
        PbeRectRepeatPrefix(S->alpha_target + first, sizeof(float), count, seed);
}

/* ========================================================================= */
/* Creazione / rimozione / esistenza                                          */
/* ========================================================================= */

/* xy: 2 float per Rect (count coppie). wh e rgba sono riciclati
   (nwh coppie, ncolors colori da 4 float). */
int RectBatch(const int32_t *ids, UINT32 count, const float *xy,
              const float *wh, UINT32 nwh, const float *rgba, UINT32 ncolors)
{
    size_t n2, nwh2, nrgba;
    UINT32 wk = 0u, ck = 0u;
    int applied = 0, rc = PBE_OK, hook_active;
    BATCH_PROLOGUE(ids, count);
    if (!xy || !wh || !rgba || !CheckedMulSize((size_t)count, 2u, &n2) ||
        !BGroups(nwh, 2u, &nwh2) || !BGroups(ncolors, 4u, &nrgba) ||
        !BArrFinite(xy, n2) || !BArrPositive(wh, nwh2) || !BArrFinite(rgba, nrgba))
        return PBE_ERR_INVALID_ARG;

    hook_active = GetRectWindowEventHook() != NULL;
    PbeSceneLock(d);
    /* Riserva una volta sola: niente ricrescite durante il ciclo. */
    if (count <= UINT32_C(0x3FFFFFFF) - d->used &&
        (d->free_count >= count || SceneEnsureCapacity(d, d->used + count - d->free_count)))
        (void)RenderEnsureCapacity(d, d->render_used + count);
    for (UINT32 i = 0; i < count; ++i) {
        const float *c = rgba + (size_t)ck * 4u;
        if (HashFindSlot(d, ids[i]) == EMPTY_SLOT) {
            rc = RectCreateLocked(d, ids[i], xy[2u * i], xy[2u * i + 1u],
                                  wh[2u * wk], wh[2u * wk + 1u],
                                  c[0], c[1], c[2], c[3], 0);
            if (rc == PBE_OK) ++applied;
            else break;                       /* memoria esaurita: si ferma */
        }
        BATCH_NEXT(wk, nwh); BATCH_NEXT(ck, ncolors);
    }
    /* La creazione batch sostituisce/estende una porzione della scena: una
       singola full upload e' piu' economica di N DirtyMark e dei bitset. */
    if (applied) d->instance_full_dirty = 1;
    LeaveCriticalSection(&d->lock);
    if (applied) Notify(d, PBE_NOTIFY_WAKE);
    if (applied && hook_active) {
        UINT32 wk2 = 0u;
        for (UINT32 i = 0; i < count; ++i) {
            NotifyRectWindowBoundsChange(ids[i], xy[2u * i], xy[2u * i + 1u],
                                         wh[2u * wk2], wh[2u * wk2 + 1u], 1);
            BATCH_NEXT(wk2, nwh);
        }
    }
    return rc == PBE_OK ? applied : rc;
}

/* Crea Rect arrotondati con la stessa semantica ciclica del batch standard. */
int RectRoundedBatch(const int32_t *ids, UINT32 count, const float *xy,
                     const float *wh, UINT32 nwh,
                     const float *radii, UINT32 nradii,
                     const float *rgba, UINT32 ncolors)
{
    size_t n2, nwh2, nr, nrgba;
    UINT32 wk = 0u, rk = 0u, ck = 0u;
    int applied = 0, rc = PBE_OK, hook_active;
    BATCH_PROLOGUE(ids, count);
    if (!xy || !wh || !radii || !rgba ||
        !CheckedMulSize((size_t)count, 2u, &n2) ||
        !BGroups(nwh, 2u, &nwh2) || !BGroups(nradii, 1u, &nr) ||
        !BGroups(ncolors, 4u, &nrgba) ||
        !BArrFinite(xy, n2) || !BArrPositive(wh, nwh2) ||
        !BArrFinite(radii, nr) || !BArrNonnegative(radii, nr) ||
        !BArrFinite(rgba, nrgba))
        return PBE_ERR_INVALID_ARG;

    hook_active = GetRectWindowEventHook() != NULL;
    PbeSceneLock(d);
    if (count <= UINT32_C(0x3FFFFFFF) - d->used &&
        (d->free_count >= count || SceneEnsureCapacity(
            d, d->used + count - d->free_count)))
        (void)RenderEnsureCapacity(d, d->render_used + count);
    for (UINT32 i = 0; i < count; ++i) {
        const float *c = rgba + (size_t)ck * 4u;
        if (HashFindSlot(d, ids[i]) == EMPTY_SLOT) {
            rc = RectCreateLocked(d, ids[i], xy[2u * i], xy[2u * i + 1u],
                                  wh[2u * wk], wh[2u * wk + 1u],
                                  c[0], c[1], c[2], c[3], 0);
            if (rc != PBE_OK) break;
            {
                int32_t slot = HashFindSlot(d, ids[i]);
                float radius = radii[rk];
                d->scene.corner_radius[slot] = radius;
                if (radius > 0.0f) ++d->rounded_count;
            }
            ++applied;
        }
        BATCH_NEXT(wk, nwh); BATCH_NEXT(rk, nradii); BATCH_NEXT(ck, ncolors);
    }
    if (applied) d->instance_full_dirty = 1;
    LeaveCriticalSection(&d->lock);
    if (applied) Notify(d, PBE_NOTIFY_WAKE);
    if (applied && hook_active) {
        UINT32 wk2 = 0u;
        for (UINT32 i = 0; i < count; ++i) {
            NotifyRectWindowBoundsChange(ids[i], xy[2u * i], xy[2u * i + 1u],
                                         wh[2u * wk2], wh[2u * wk2 + 1u], 1);
            BATCH_NEXT(wk2, nwh);
        }
    }
    return rc == PBE_OK ? applied : rc;
}

/* Crea un range di ID contigui senza array ID e senza lookup per elemento.
   La corsia diretta e' valida solo quando la scena e' densa, l'ordine visivo
   coincide con gli slot e il range viene aggiunto in coda. In ogni altro caso
   conserva la semantica generale di RectBatch tramite RectCreateLocked. */
int RectBatchRange(int32_t first_id, UINT32 count, const float *xy,
                   const float *wh, UINT32 nwh,
                   const float *rgba, UINT32 ncolors)
{
    size_t n2, nwh2, nrgba;
    UINT32 wk = 0u, ck = 0u;
    int applied = 0, rc = PBE_OK, hook_active;
    int direct_dense;
    UINT32 capacity_before;
    int64_t last_id;
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    last_id = (int64_t)first_id + (int64_t)count - 1;
    if (last_id > INT32_MAX || last_id < INT32_MIN ||
        !xy || !wh || !rgba ||
        !CheckedMulSize((size_t)count, 2u, &n2) ||
        !BGroups(nwh, 2u, &nwh2) || !BGroups(ncolors, 4u, &nrgba) ||
        !BArrFinite(xy, n2) || !BArrPositive(wh, nwh2) ||
        !BArrFinite(rgba, nrgba))
        return PBE_ERR_INVALID_ARG;
    hook_active = GetRectWindowEventHook() != NULL;

    PbeSceneLock(d);
    direct_dense = d->direct_id_map &&
                   d->free_top == EMPTY_SLOT &&
                   d->used == d->count && d->hash_count == d->used &&
                   d->render_order_identity && !d->z_nonzero_count &&
                   d->render_used == d->used && d->render_count == d->used &&
                   (d->count == 0u ||
                    (int64_t)first_id - d->direct_id_base == (int64_t)d->used);

    if (direct_dense) {
        UINT32 old_used = d->used;
        UINT32 old_render_used = d->render_used;
        uint64_t required_scene = (uint64_t)old_used + count;
        uint64_t required_render = (uint64_t)old_render_used + count;
        int fresh_tail;
        int cache_can_stay_valid = d->rgba8_valid || old_used == 0u;

        capacity_before = d->scene_capacity;
        if (required_scene > UINT32_C(0x3FFFFFFF) ||
            required_render > UINT32_C(0x3FFFFFFF) ||
            !SceneEnsureCapacity(d, (UINT32)required_scene) ||
            !RenderEnsureCapacity(d, (UINT32)required_render)) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        fresh_tail = d->scene_capacity != capacity_before;

        if (!d->count) d->direct_id_base = first_id;

        /* SceneEnsureCapacity crea un blocco calloc e copia soltanto gli slot
           attivi. Se la capacita' non cambia, la coda puo' contenere slot
           riciclati: azzera in blocco solo lo stato secondario che deve partire
           inattivo. moving_pos richiede invece EMPTY_SLOT anche sui nuovi slot. */
        if (!fresh_tail) {
            const size_t fbytes = (size_t)count * sizeof(float);
            const size_t ibytes = (size_t)count * sizeof(int32_t);
            const size_t ubytes = (size_t)count * sizeof(UINT32);
            const size_t pbytes = (size_t)count * sizeof(float *);
            memset(S->corner_radius + old_used, 0, fbytes);
            memset(S->z_index + old_used, 0, ibytes);
            memset(S->border_style + old_used, 0,
                   (size_t)count * sizeof(PbeRectBorderStyle));
            memset(S->vx + old_used, 0, fbytes);
            memset(S->vy + old_used, 0, fbytes);
            memset(S->sw + old_used, 0, fbytes);
            memset(S->sh + old_used, 0, fbytes);
            memset(S->alpha_speed + old_used, 0, fbytes);
            memset(S->path_speed + old_used, 0, fbytes);
            memset(S->path_target_id + old_used, 0, ibytes);
            memset(S->path_mask + old_used, 0, ubytes);
            memset(S->path_mode + old_used, 0, (size_t)count);
            memset(S->col_data + old_used, 0, pbytes);
            memset(S->col_interval + old_used, 0, fbytes);
            memset(S->col_timer + old_used, 0, fbytes);
            memset(S->col_count + old_used, 0, ubytes);
            memset(S->col_index + old_used, 0, ubytes);
            memset(S->anim + old_used, 0, (size_t)count);
            memset(S->internal + old_used, 0, (size_t)count);
            memset(S->material + old_used, 0, (size_t)count);
        }
        {
            const size_t ibytes = (size_t)count * sizeof(int32_t);
            memset(S->moving_pos + old_used, 0xFF, ibytes);
        }

        PbeRectWritePalette(d, old_used, count, rgba, ncolors, 1);
        for (UINT32 i = 0; i < count; ++i) {
            UINT32 slot = old_used + i;
            const float *p = xy + (size_t)i * 2u;
            const float *z = wh + (size_t)wk * 2u;
            float x = p[0], y = p[1];

            S->ids[slot] = (int32_t)((int64_t)first_id + i);
            S->x[slot] = x; S->y[slot] = y;
            S->w[slot] = z[0]; S->h[slot] = z[1];
            S->path_x[slot] = x; S->path_y[slot] = y;
            S->order_pos[slot] = (int32_t)(old_render_used + i);
            d->render_order[old_render_used + i] = slot;

            BATCH_NEXT(wk, nwh);
        }
        d->rgba8_valid = cache_can_stay_valid;
        d->used = (UINT32)required_scene;
        ++d->size_version;
        d->count += count;
        d->hash_count += count;
        d->render_used = (UINT32)required_render;
        d->render_count += count;
        d->render_order_identity = 1;
        d->instance_full_dirty = 1;
        if (d->border_count || d->material_used || d->rotation_count)
            d->border_style_dirty = 1;
        d->render_pending = 1;
        applied = (int)count;
    } else {
        if ((uint64_t)count <= UINT32_C(0x3FFFFFFF) - d->used &&
            (uint64_t)d->render_used + count <= UINT32_C(0x3FFFFFFF)) {
            if (d->free_count >= count ||
                SceneEnsureCapacity(d, d->used + count - d->free_count))
                (void)RenderEnsureCapacity(d, d->render_used + count);
        }
        for (UINT32 i = 0; i < count; ++i) {
            int32_t id = (int32_t)((int64_t)first_id + i);
            const float *c = rgba + (size_t)ck * 4u;
            if (HashFindSlot(d, id) == EMPTY_SLOT) {
                const float *p = xy + (size_t)i * 2u;
                const float *z = wh + (size_t)wk * 2u;
                rc = RectCreateLocked(d, id, p[0], p[1], z[0], z[1],
                                      c[0], c[1], c[2], c[3], 0);
                if (rc == PBE_OK) ++applied;
                else break;
            }
            BATCH_NEXT(wk, nwh);
            BATCH_NEXT(ck, ncolors);
        }
        if (applied) {
            d->instance_full_dirty = 1;
            d->render_pending = 1;
        }
    }
    LeaveCriticalSection(&d->lock);

    if (applied) Notify(d, PBE_NOTIFY_WAKE);
    if (applied && hook_active) {
        wk = 0u;
        for (UINT32 i = 0; i < count; ++i) {
            NotifyRectWindowBoundsChange((int32_t)((int64_t)first_id + i),
                xy[(size_t)i * 2u], xy[(size_t)i * 2u + 1u],
                wh[(size_t)wk * 2u], wh[(size_t)wk * 2u + 1u], 1);
            BATCH_NEXT(wk, nwh);
        }
    }
    return rc == PBE_OK ? applied : rc;
}

/* Creazione dense-only con coordinate SoA e dimensione condivisa.
   Evita il gather AoS->SoA del batch generico e la lettura di w/h/colori
   da array per ogni elemento. Contratto Fast: x/y e rgba devono essere
   finiti e leggibili per tutta la chiamata; il range ID deve poter essere
   aggiunto in coda a una scena densa con mapping diretto ID->slot. */
int RectBatchRangeXYFast(int32_t first_id, UINT32 count,
                         const float *x, const float *y,
                         float w, float h,
                         const float *rgba, UINT32 ncolors)
{
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;
    UINT32 old_used, old_render_used;
    uint64_t required_scene, required_render;
    int fresh_tail, hook_active;
    int cache_can_stay_valid;
    int64_t last_id;
    size_t bytes;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    last_id = (int64_t)first_id + (int64_t)count - 1;
    if (count > INT32_MAX || last_id > INT32_MAX || last_id < INT32_MIN ||
        !x || !y || !rgba || !ncolors || ncolors > UINT32_MAX / 4u ||
        !(w > 0.0f && w <= FLT_MAX) || !(h > 0.0f && h <= FLT_MAX))
        return PBE_ERR_INVALID_ARG;
    hook_active = GetRectWindowEventHook() != NULL;

    PbeSceneLock(d);
    if (!d->direct_id_map || d->free_top != EMPTY_SLOT ||
        d->used != d->count || d->hash_count != d->used ||
        !d->render_order_identity || d->z_nonzero_count ||
        d->render_used != d->used || d->render_count != d->used ||
        (d->count && (int64_t)first_id - d->direct_id_base != (int64_t)d->used)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }

    old_used = d->used;
    old_render_used = d->render_used;
    cache_can_stay_valid = d->rgba8_valid || old_used == 0u;
    required_scene = (uint64_t)old_used + count;
    required_render = (uint64_t)old_render_used + count;
    if (required_scene > UINT32_C(0x3FFFFFFF) ||
        required_render > UINT32_C(0x3FFFFFFF)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }

    {
        UINT32 capacity_before = d->scene_capacity;
        if (!SceneEnsureCapacity(d, (UINT32)required_scene) ||
            !RenderEnsureCapacity(d, (UINT32)required_render)) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        fresh_tail = d->scene_capacity != capacity_before;
    }

    if (!d->count) d->direct_id_base = first_id;

    /* Un blocco Scene appena riallocato nasce gia' azzerato da calloc.
       Le code riutilizzate richiedono il reset dello stato secondario.
       moving_pos deve partire da EMPTY_SLOT; free_next non viene letto finche'
       lo slot e' attivo e viene scritto quando lo slot entra nella free-list. */
    if (!fresh_tail) {
        const size_t fbytes = (size_t)count * sizeof(float);
        const size_t ibytes = (size_t)count * sizeof(int32_t);
        const size_t ubytes = (size_t)count * sizeof(UINT32);
        const size_t pbytes = (size_t)count * sizeof(float *);
        memset(S->corner_radius + old_used, 0, fbytes);
        memset(S->z_index + old_used, 0, ibytes);
        memset(S->border_style + old_used, 0,
               (size_t)count * sizeof(PbeRectBorderStyle));
        memset(S->vx + old_used, 0, fbytes);
        memset(S->vy + old_used, 0, fbytes);
        memset(S->sw + old_used, 0, fbytes);
        memset(S->sh + old_used, 0, fbytes);
        memset(S->alpha_speed + old_used, 0, fbytes);
        memset(S->path_speed + old_used, 0, fbytes);
        memset(S->path_target_id + old_used, 0, ibytes);
        memset(S->path_mask + old_used, 0, ubytes);
        memset(S->path_mode + old_used, 0, (size_t)count);
        memset(S->col_data + old_used, 0, pbytes);
        memset(S->col_interval + old_used, 0, fbytes);
        memset(S->col_timer + old_used, 0, fbytes);
        memset(S->col_count + old_used, 0, ubytes);
        memset(S->col_index + old_used, 0, ubytes);
        memset(S->anim + old_used, 0, (size_t)count);
        memset(S->internal + old_used, 0, (size_t)count);
            memset(S->material + old_used, 0, (size_t)count);
    }
    {
        const size_t ibytes = (size_t)count * sizeof(int32_t);
        memset(S->moving_pos + old_used, 0xFF, ibytes);
    }

    bytes = (size_t)count * sizeof(float);
    memcpy(S->x + old_used, x, bytes);
    memcpy(S->y + old_used, y, bytes);
    memcpy(S->path_x + old_used, x, bytes);
    memcpy(S->path_y + old_used, y, bytes);

    PbeRectWritePalette(d, old_used, count, rgba, ncolors, 1);
    S->w[old_used] = w;
    S->h[old_used] = h;
    PbeRectRepeatPrefix(S->w + old_used, sizeof(float), count, 1u);
    PbeRectRepeatPrefix(S->h + old_used, sizeof(float), count, 1u);
    for (UINT32 i = 0; i < count; ++i) {
        UINT32 slot = old_used + i;
        S->ids[slot] = (int32_t)((int64_t)first_id + i);
        S->order_pos[slot] = (int32_t)(old_render_used + i);
        d->render_order[old_render_used + i] = slot;
    }

    d->rgba8_valid = cache_can_stay_valid;
    d->used = (UINT32)required_scene;
    ++d->size_version;
    d->count += count;
    d->hash_count += count;
    d->render_used = (UINT32)required_render;
    d->render_count += count;
    d->render_order_identity = 1;
    d->instance_full_dirty = 1;
    if (d->border_count || d->material_used || d->rotation_count)
        d->border_style_dirty = 1;
    d->render_pending = 1;
    LeaveCriticalSection(&d->lock);

    (void)Notify(d, PBE_NOTIFY_WAKE);
    if (hook_active) {
        for (UINT32 i = 0; i < count; ++i)
            NotifyRectWindowBoundsChange((int32_t)((int64_t)first_id + i),
                                         x[i], y[i], w, h, 1);
    }
    return (int)count;
}

int RectRemoveBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0;
    BATCH_PROLOGUE(ids, count);
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i)
        if (RectRemoveLocked(d, ids[i]) == PBE_OK) ++applied;
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (applied) {
        for (UINT32 i = 0; i < count; ++i) ResetRectWindowBoundaryState(ids[i]);
        (void)Notify(d, PBE_NOTIFY_MOTION);
        Notify(d, PBE_NOTIFY_WAKE);
    }
    return applied;
}

/* Hide/Show di gruppo: una sola acquisizione del lock e una sola notifica.
   Ritorna quanti ID esistono (come le altre batch); gia' nascosti/visibili
   contano e non cambiano nulla. PBE_ERR_OUT_OF_MEMORY se un Show non trova
   spazio nell'ordine di rendering (i precedenti restano applicati). */
static int RectVisibilityBatch(const int32_t *ids, UINT32 count, int show)
{
    int applied = 0, changed = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t slot = HashFindSlot(d, ids[i]);
        if (slot == EMPTY_SLOT) continue;
        ++applied;
        if (show) {
            if (d->scene.order_pos[slot] != HIDDEN_SLOT) continue;
            if (!RenderShowRectLocked(d, (UINT32)slot)) { rc = PBE_ERR_OUT_OF_MEMORY; break; }
            changed = 1;
        } else {
            changed |= RenderHideRectLocked(d, (UINT32)slot);
        }
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

int RectHideBatch(const int32_t *ids, UINT32 count) { return RectVisibilityBatch(ids, count, 0); }
int RectShowBatch(const int32_t *ids, UINT32 count) { return RectVisibilityBatch(ids, count, 1); }

/* out[i] = 1 se l'ID i esiste, 0 altrimenti. Ritorna quanti esistono. */
int RectExistsBatch(const int32_t *ids, UINT32 count, uint8_t *out)
{
    int found = 0;
    PbeScene *d = &g_scene;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !out) return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    if (!BatchSlots(d, ids, count)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (UINT32 i = 0; i < count; ++i) {
        out[i] = g_bslots[i] != EMPTY_SLOT;
        found += out[i];
    }
    LeaveCriticalSection(&d->lock);
    return found;
}

/* ========================================================================= */
/* Modifiche immediate: posizione, dimensione, colore, alpha                  */
/* ========================================================================= */

/* Move e Size condividono tutto: i campi sono (x, y) oppure (w, h). */
static int RectGeomBatch(PbeScene *d, const int32_t *ids, UINT32 count,
                         UINT32 mask, const float *v, UINT32 nvalues, int size_group)
{
    SceneMemory *S = &d->scene;
    float *f0 = size_group ? S->w : S->x, *f1 = size_group ? S->h : S->y;
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, changed_any = 0, visual = 0, track;
    float old_stack[BOLD_STACK_COUNT * 4u];
    float *old_bounds = NULL;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (mask & ~0x03u) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (!ids || !v || !BGroups(nvalues, 2u, &n2) || !BArrFinite(v, n2))
        return PBE_ERR_INVALID_ARG;
    if (size_group) {
        for (UINT32 i = 0; i < nvalues; ++i) {
            if (((mask & SIZE_W) && !(v[2u * i] > 0.0f)) ||
                ((mask & SIZE_H) && !(v[2u * i + 1u] > 0.0f)))
                return PBE_ERR_INVALID_ARG;
        }
    }

    track = GetRectWindowEventHook() != NULL;       /* vecchi bordi solo se servono */
    if (track) {
        old_bounds = OldBoundsAlloc(count, old_stack);
        if (!old_bounds) return PBE_ERR_OUT_OF_MEMORY;
    }
    PbeSceneLock(d);
    if (!BatchSlots(d, ids, count)) {
        LeaveCriticalSection(&d->lock);
        OldBoundsFree(old_bounds, old_stack);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            int ch = 0;
            if (track) {
                old_bounds[4u * i] = S->x[s]; old_bounds[4u * i + 1u] = S->y[s];
                old_bounds[4u * i + 2u] = S->w[s]; old_bounds[4u * i + 3u] = S->h[s];
            }
            if ((mask & 0x01u) && f0[s] != v[2u * k])      { f0[s] = v[2u * k];      ch = 1; }
            if ((mask & 0x02u) && f1[s] != v[2u * k + 1u]) { f1[s] = v[2u * k + 1u]; ch = 1; }
            if (ch) {
                changed_any = 1;
                if (S->order_pos[s] >= 0) { DirtyMark(d, (UINT32)s); visual = 1; }
            }
            ++applied;
        } else if (track) {
            old_bounds[4u * i] = NAN;                 /* marca: ID non trovato */
        }
        BATCH_NEXT(k, nvalues);
    }
    if (changed_any && size_group) ++d->size_version;
    if (visual) d->render_pending = 1;
    LeaveCriticalSection(&d->lock);
    if (visual) Notify(d, PBE_NOTIFY_WAKE);
    if (changed_any) {
        CollidersCheck(d, 1);                         /* una sola volta per il gruppo */
        if (track)
            for (UINT32 i = 0; i < count; ++i)
                if (!isnan(old_bounds[4u * i]))
                    NotifyRectWindowBoundsChange(ids[i], old_bounds[4u * i], old_bounds[4u * i + 1u],
                                                 old_bounds[4u * i + 2u], old_bounds[4u * i + 3u], 0);
    }
    OldBoundsFree(old_bounds, old_stack);
    return applied;
}

/* xy: nvalues coppie (x, y). mask RECT_MOVE_X / RECT_MOVE_Y come RectMove. */
int RectMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                  const float *xy, UINT32 nvalues)
{
    return RectGeomBatch(&g_scene, ids, count, mask, xy, nvalues, 0);
}

/* wh: nvalues coppie (w, h). mask RECT_SIZE_W / RECT_SIZE_H come RectSize. */
int RectSizeBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                  const float *wh, UINT32 nvalues)
{
    return RectGeomBatch(&g_scene, ids, count, mask, wh, nvalues, 1);
}

/* sxy: nsxy coppie (sx, sy) positive e finite. Scala w/h mantenendo il centro. */
int RectScaleBatch(const int32_t *ids, UINT32 count, const float *sxy, UINT32 nsxy)
{
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, changed_any = 0, visual = 0, track;
    float old_stack[BOLD_STACK_COUNT * 4u];
    float *old_bounds = NULL;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !sxy || !BGroups(nsxy, 2u, &n2) || !BArrPositive(sxy, n2))
        return PBE_ERR_INVALID_ARG;

    track = GetRectWindowEventHook() != NULL;
    if (track) {
        old_bounds = OldBoundsAlloc(count, old_stack);
        if (!old_bounds) return PBE_ERR_OUT_OF_MEMORY;
    }
    PbeSceneLock(d);
    if (!BatchSlots(d, ids, count)) {
        LeaveCriticalSection(&d->lock);
        OldBoundsFree(old_bounds, old_stack);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float ox = S->x[s], oy = S->y[s], ow = S->w[s], oh = S->h[s];
            const float nw = ow * sxy[2u * k], nh = oh * sxy[2u * k + 1u];
            if (track) {
                old_bounds[4u * i] = ox; old_bounds[4u * i + 1u] = oy;
                old_bounds[4u * i + 2u] = ow; old_bounds[4u * i + 3u] = oh;
            }
            if (isfinite(nw) && nw > 0.0f && isfinite(nh) && nh > 0.0f) {
                const float nx = (ox + 0.5f * ow) - 0.5f * nw;
                const float ny = (oy + 0.5f * oh) - 0.5f * nh;
                if (nx != ox || ny != oy || nw != ow || nh != oh) {
                    S->x[s] = nx; S->y[s] = ny; S->w[s] = nw; S->h[s] = nh;
                    changed_any = 1;
                    if (S->order_pos[s] >= 0) { DirtyMark(d, (UINT32)s); visual = 1; }
                }
            }
            ++applied;
        } else if (track) {
            old_bounds[4u * i] = NAN;
        }
        BATCH_NEXT(k, nsxy);
    }
    if (changed_any) ++d->size_version;
    if (visual) d->render_pending = 1;
    LeaveCriticalSection(&d->lock);
    if (visual) Notify(d, PBE_NOTIFY_WAKE);
    if (changed_any) {
        CollidersCheck(d, 1);
        if (track)
            for (UINT32 i = 0; i < count; ++i)
                if (!isnan(old_bounds[4u * i]))
                    NotifyRectWindowBoundsChange(ids[i], old_bounds[4u * i], old_bounds[4u * i + 1u],
                                                 old_bounds[4u * i + 2u], old_bounds[4u * i + 3u], 0);
    }
    OldBoundsFree(old_bounds, old_stack);
    return applied;
}

/* rgba: nvalues colori (4 float). mask RECT_COLOR_R/G/B/A come RectColor.
   Con 30 colori e 1000 Rect, il Rect i prende il colore i % 30. */
/* Aggiornamento completo per frame: un ID lookup, un lock e una notifica.
   Ogni Rect occupa 8 float consecutivi: x,y,w,h,r,g,b,a.
   mask seleziona i gruppi da applicare. */
/* Valori condivisi con Text (pbe_scene.h). mask puo' includere PBE_DATA_TRUSTED. */
#define PBE_RECT_DATA_POSITION PBE_DATA_POSITION
#define PBE_RECT_DATA_SIZE     PBE_DATA_SIZE
#define PBE_RECT_DATA_COLOR    PBE_DATA_COLOR
#define PBE_RECT_DATA_ALL      PBE_DATA_ALL

static int RectDataValidate(const float *data, UINT32 count, UINT32 mask)
{
    for (UINT32 i = 0; i < count; ++i) {
        const float *v = data + (size_t)i * 8u;
        if ((mask & PBE_RECT_DATA_POSITION) &&
            (!isfinite(v[0]) || !isfinite(v[1]))) return 0;
        if ((mask & PBE_RECT_DATA_SIZE) &&
            (!(v[2] > 0.0f) || !(v[3] > 0.0f) ||
             !isfinite(v[2]) || !isfinite(v[3]))) return 0;
        if ((mask & PBE_RECT_DATA_COLOR) &&
            (!isfinite(v[4]) || !isfinite(v[5]) ||
             !isfinite(v[6]) || !isfinite(v[7]))) return 0;
    }
    return 1;
}

static int RectDataBatchApply(const int32_t *ids, int32_t first_id,
                              UINT32 count, const float *data,
                              UINT32 mask, int range_mode, int trusted)
{
    int applied = 0, visual = 0, geometry_changed = 0, size_changed = 0;
    int fade_cancelled = 0, track, full_overwrite = 0;
    int64_t first_slot = 0;
    float old_stack[BOLD_STACK_COUNT * 4u];
    float *old_bounds = NULL;
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!data || !mask || (mask & ~PBE_RECT_DATA_ALL) ||
        (!range_mode && !ids))
        return PBE_ERR_INVALID_ARG;
    if (!trusted && !RectDataValidate(data, count, mask))
        return PBE_ERR_INVALID_ARG;

    track = (mask & (PBE_RECT_DATA_POSITION | PBE_RECT_DATA_SIZE)) &&
            GetRectWindowEventHook() != NULL;
    PbeSceneLock(d);

    if (range_mode) {
        int64_t end;
        if (!d->direct_id_map) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_INVALID_ARG;
        }
        first_slot = (int64_t)first_id - d->direct_id_base;
        end = first_slot + (int64_t)count;
        if (first_slot < 0 || end < first_slot || end > (int64_t)d->used) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_INVALID_ARG;
        }
        /* Caso ottimale: tutto lo storage e' denso e viene sostituito.
           Evita g_bslots, DirtyMark per elemento e i relativi bitset. */
        full_overwrite = first_slot == 0 && count == d->used && count == d->count;
    } else if (!BatchSlots(d, ids, count)) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (track) {
        old_bounds = OldBoundsAlloc(count, old_stack);
        if (!old_bounds) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (mask & PBE_RECT_DATA_COLOR) d->rgba8_valid = 0;

    for (UINT32 i = 0; i < count; ++i) {
        int32_t slot = range_mode ? (int32_t)(first_slot + (int64_t)i) : g_bslots[i];
        const float *v = data + (size_t)i * 8u;
        int changed = 0, geometry = 0, color_changed = 0;

        if (slot == EMPTY_SLOT || S->order_pos[slot] == EMPTY_SLOT ||
            S->internal[slot]) {
            if (track) old_bounds[4u * i] = NAN;
            continue;
        }

        if (track) {
            old_bounds[4u * i] = S->x[slot];
            old_bounds[4u * i + 1u] = S->y[slot];
            old_bounds[4u * i + 2u] = S->w[slot];
            old_bounds[4u * i + 3u] = S->h[slot];
        }

        if (mask & PBE_RECT_DATA_POSITION) {
            if (trusted || S->x[slot] != v[0]) { S->x[slot] = v[0]; changed = geometry = 1; }
            if (trusted || S->y[slot] != v[1]) { S->y[slot] = v[1]; changed = geometry = 1; }
        }
        if (mask & PBE_RECT_DATA_SIZE) {
            if (trusted || S->w[slot] != v[2]) { S->w[slot] = v[2]; changed = geometry = size_changed = 1; }
            if (trusted || S->h[slot] != v[3]) { S->h[slot] = v[3]; changed = geometry = size_changed = 1; }
        }
        if (mask & PBE_RECT_DATA_COLOR) {
            if (trusted || S->r[slot] != v[4]) { S->r[slot] = v[4]; changed = color_changed = 1; }
            if (trusted || S->g[slot] != v[5]) { S->g[slot] = v[5]; changed = color_changed = 1; }
            if (trusted || S->b[slot] != v[6]) { S->b[slot] = v[6]; changed = color_changed = 1; }
            if (trusted || S->a[slot] != v[7]) { S->a[slot] = v[7]; changed = color_changed = 1; }
            /* Un colore esplicito sostituisce sempre un fade attivo. */
            if (S->alpha_speed[slot] != 0.0f) {
                S->alpha_speed[slot] = 0.0f;
                (void)AnimSync(d, (UINT32)slot);
                fade_cancelled = 1;
            }
            if (color_changed && S->order_pos[slot] == HIDDEN_SLOT)
                ColliderSavedColorLocked(d, (int32_t)slot, S->r[slot], S->g[slot],
                                         S->b[slot], S->a[slot]);
        }

        if (changed && S->order_pos[slot] >= 0) {
            if (!full_overwrite) DirtyMark(d, (UINT32)slot);
            visual = 1;
        }
        geometry_changed |= geometry;
        ++applied;
    }

    if (size_changed) ++d->size_version;
    if (full_overwrite && visual) d->instance_full_dirty = 1;
    if (visual) d->render_pending = 1;
    LeaveCriticalSection(&d->lock);

    if (fade_cancelled) (void)Notify(d, PBE_NOTIFY_MOTION);
    if (visual) (void)Notify(d, PBE_NOTIFY_WAKE);
    if (geometry_changed) CollidersCheck(d, 1);
    if (track) {
        for (UINT32 i = 0; i < count; ++i) {
            if (!isnan(old_bounds[4u * i])) {
                int32_t rect_id = range_mode ? first_id + (int32_t)i : ids[i];
                NotifyRectWindowBoundsChange(rect_id, old_bounds[4u * i],
                    old_bounds[4u * i + 1u], old_bounds[4u * i + 2u],
                    old_bounds[4u * i + 3u], 0);
            }
        }
    }
    OldBoundsFree(old_bounds, old_stack);
    return applied;
}

/* Firma canonica dei record dati (identica a TextDataBatch*):
   (ids | first_id, count, mask, dati...). mask include PBE_DATA_TRUSTED per
   saltare validazione e confronti: una sola funzione, nessuna variante Fast. */
int RectDataBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *data)
{
    return RectDataBatchApply(ids, 0, count, data, mask & ~PBE_DATA_TRUSTED, 0,
                              (mask & PBE_DATA_TRUSTED) != 0u);
}

/* Range: ID contigui con slot = ID - direct_id_base. Nessun puntatore agli
   ID, hash lookup o scratch g_bslots. Con PBE_DATA_TRUSTED in mask ci si fida
   dei float in ingresso (tutti finiti, w/h positivi): percorso per frame pieno. */
int RectDataBatchRange(int32_t first_id, UINT32 count, UINT32 mask, const float *data)
{
    return RectDataBatchApply(NULL, first_id, count, data, mask & ~PBE_DATA_TRUSTED, 1,
                              (mask & PBE_DATA_TRUSTED) != 0u);
}

/* Range SoA: un'unica chiamata per aggiornare i gruppi da array separati.
   Evita di ricomporre prima i dati in AoS: xy[2*n], wh[2*nwh], rgba[4*ncolor].
   I gruppi wh e rgba si riciclano come negli altri batch. */
static int RectDataRangeSoAValidate(UINT32 mask,
                                    const float *xy, UINT32 nxy,
                                    const float *wh, UINT32 nwh,
                                    const float *rgba, UINT32 nrgba)
{
    size_t n;
    if (mask & PBE_RECT_DATA_POSITION) {
        if (!xy || !BGroups(nxy, 2u, &n) || !BArrFinite(xy, n)) return 0;
    }
    if (mask & PBE_RECT_DATA_SIZE) {
        if (!wh || !BGroups(nwh, 2u, &n) || !BArrFinite(wh, n)) return 0;
        for (size_t i = 0; i < n; i += 2u)
            if (!(wh[i] > 0.0f) || !(wh[i + 1u] > 0.0f)) return 0;
    }
    if (mask & PBE_RECT_DATA_COLOR) {
        if (!rgba || !BGroups(nrgba, 4u, &n) || !BArrFinite(rgba, n)) return 0;
    }
    return 1;
}

static int RectBorderBatchValidate(const float *widths, UINT32 nwidths,
                                   const float *rgba, UINT32 ncolors,
                                   const int32_t *filled, UINT32 nfilled)
{
    size_t color_values;
    if (!widths || !rgba || !filled ||
        !BGroups(nwidths, 1u, &color_values) ||
        !BArrFinite(widths, color_values) ||
        !BArrNonnegative(widths, color_values) ||
        !BGroups(ncolors, 4u, &color_values) ||
        !BArrFinite(rgba, color_values) || !nfilled)
        return 0;
    for (UINT32 i = 0; i < nfilled; ++i)
        if (filled[i] != 0 && filled[i] != 1) return 0;
    return 1;
}

int RectBorderBatch(const int32_t *ids, UINT32 count,
                    const float *widths, UINT32 nwidths,
                    const float *rgba, UINT32 ncolors,
                    const int32_t *filled, UINT32 nfilled)
{
    BATCH_PROLOGUE(ids, count);
    int applied = 0, changed = 0;
    if (!RectBorderBatchValidate(widths, nwidths, rgba, ncolors,
                                 filled, nfilled))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t slot = g_bslots[i];
        if (slot == EMPTY_SLOT || S->internal[slot]) continue;
        size_t ci = (size_t)(i % ncolors) * 4u;
        changed |= RectBorderStyleSetLocked(
            d, (UINT32)slot, widths[i % nwidths],
            rgba[ci], rgba[ci + 1u], rgba[ci + 2u], rgba[ci + 3u],
            filled[i % nfilled]);
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

int RectBorderRange(int32_t first_id, UINT32 count,
                    const float *widths, UINT32 nwidths,
                    const float *rgba, UINT32 ncolors,
                    const int32_t *filled, UINT32 nfilled)
{
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;
    int applied = 0, changed = 0;
    int64_t first_slot, end_slot;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!RectBorderBatchValidate(widths, nwidths, rgba, ncolors,
                                 filled, nfilled))
        return PBE_ERR_INVALID_ARG;
    PbeSceneLock(d);
    if (!d->direct_id_map) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    first_slot = (int64_t)first_id - d->direct_id_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot < 0 || end_slot < first_slot || end_slot > (int64_t)d->used) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    for (UINT32 i = 0; i < count; ++i) {
        UINT32 slot = (UINT32)(first_slot + (int64_t)i);
        if (S->order_pos[slot] == EMPTY_SLOT || S->internal[slot]) continue;
        size_t ci = (size_t)(i % ncolors) * 4u;
        changed |= RectBorderStyleSetLocked(
            d, slot, widths[i % nwidths],
            rgba[ci], rgba[ci + 1u], rgba[ci + 2u], rgba[ci + 3u],
            filled[i % nfilled]);
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (changed) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

static int RectDataBatchRangeSoAApply(int32_t first_id, UINT32 count,
                                      UINT32 mask,
                                      const float *xy, UINT32 nxy,
                                      const float *wh, UINT32 nwh,
                                      const float *rgba, UINT32 nrgba,
                                      int trusted)
{
    int applied = 0, visual = 0, geometry_changed = 0, size_changed = 0;
    int fade_cancelled = 0, track, full_overwrite, dense_visible;
    UINT32 xy_k = 0u, wh_k = 0u, rgba_k = 0u;
    const int use_xy = (mask & PBE_RECT_DATA_POSITION) != 0u;
    const int use_wh = (mask & PBE_RECT_DATA_SIZE) != 0u;
    const int use_rgba = (mask & PBE_RECT_DATA_COLOR) != 0u;
    const int xy_linear = use_xy && nxy >= count;
    const int wh_linear = use_wh && nwh >= count;
    const int rgba_linear = use_rgba && nrgba >= count;
    const int xy_broadcast = use_xy && nxy == 1u;
    const int wh_broadcast = use_wh && nwh == 1u;
    const int rgba_broadcast = use_rgba && nrgba == 1u;
    int64_t first_slot, end_slot;
    float old_stack[BOLD_STACK_COUNT * 4u];
    float *old_bounds = NULL;
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!mask || (mask & ~PBE_RECT_DATA_ALL) ||
        (use_xy && (!xy || !nxy)) ||
        (use_wh && (!wh || !nwh)) ||
        (use_rgba && (!rgba || !nrgba)))
        return PBE_ERR_INVALID_ARG;
    if (!trusted && !RectDataRangeSoAValidate(mask, xy, nxy, wh, nwh,
                                               rgba, nrgba))
        return PBE_ERR_INVALID_ARG;

    track = (use_xy || use_wh) && GetRectWindowEventHook() != NULL;
    PbeSceneLock(d);
    if (!d->direct_id_map) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    first_slot = (int64_t)first_id - d->direct_id_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot < 0 || end_slot < first_slot || end_slot > (int64_t)d->used) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    full_overwrite = first_slot == 0 && count == d->used && count == d->count;
    /* Fast lane: tutti gli slot sono pubblici, vivi e visibili nello stesso
       ordine; nessuna animazione e nessun hook richiede bookkeeping per Rect.
       Queste invarianti sono gia' mantenute dalla scena, quindi si controllano
       una volta sola fuori dal ciclo caldo. */
    dense_visible = trusted && full_overwrite && !track &&
                    d->hash_count == d->used &&
                    d->render_order_identity &&
                    d->render_count == d->used &&
                    d->moving_count == 0u;
    if (track) {
        old_bounds = OldBoundsAlloc(count, old_stack);
        if (!old_bounds) {
            LeaveCriticalSection(&d->lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (use_rgba) d->rgba8_valid = 0;

    /* Caso massimo: scena densa e interamente visibile, ID -> slot diretto,
       nessuna animazione/hook. Non serve leggere order_pos/internal/alpha_speed,
       non serve cercare collider nascosti e non serve DirtyMark per elemento.
       Il ciclo scrive direttamente le sei SoA, con cursori lineari e wrap della
       palette tramite un solo confronto sul puntatore. */
    if (dense_visible && mask == (PBE_RECT_DATA_POSITION | PBE_RECT_DATA_COLOR) &&
        xy_linear) {
        const float *p = xy;
        if (rgba_linear) {
            const float *c = rgba;
            for (UINT32 i = 0; i < count; ++i, p += 2u, c += 4u) {
                UINT32 slot = (UINT32)first_slot + i;
                S->x[slot] = p[0]; S->y[slot] = p[1];
                S->r[slot] = c[0]; S->g[slot] = c[1];
                S->b[slot] = c[2]; S->a[slot] = c[3];
            }
        } else if (rgba_broadcast) {
            const float cr = rgba[0], cg = rgba[1];
            const float cb = rgba[2], ca = rgba[3];
            for (UINT32 i = 0; i < count; ++i, p += 2u) {
                UINT32 slot = (UINT32)first_slot + i;
                S->x[slot] = p[0]; S->y[slot] = p[1];
                S->r[slot] = cr; S->g[slot] = cg;
                S->b[slot] = cb; S->a[slot] = ca;
            }
        } else {
            const float *c = rgba;
            const float *c_end = rgba + (size_t)nrgba * 4u;
            for (UINT32 i = 0; i < count; ++i, p += 2u) {
                UINT32 slot = (UINT32)first_slot + i;
                S->x[slot] = p[0]; S->y[slot] = p[1];
                S->r[slot] = c[0]; S->g[slot] = c[1];
                S->b[slot] = c[2]; S->a[slot] = c[3];
                c += 4u;
                if (c == c_end) c = rgba;
            }
        }
        applied = (int)count;
        visual = 1;
        geometry_changed = 1;
    } else if (trusted && mask == (PBE_RECT_DATA_POSITION | PBE_RECT_DATA_COLOR)) {
        for (UINT32 i = 0; i < count; ++i) {
            UINT32 slot = (UINT32)(first_slot + (int64_t)i);
            UINT32 pi = xy_linear ? i : (xy_broadcast ? 0u : xy_k);
            UINT32 ci = rgba_linear ? i : (rgba_broadcast ? 0u : rgba_k);
            const float *p = xy + (size_t)pi * 2u;
            const float *c = rgba + (size_t)ci * 4u;
            int32_t order_pos = S->order_pos[slot];

            if (order_pos == EMPTY_SLOT || S->internal[slot]) {
                if (track) old_bounds[4u * i] = NAN;
                if (use_xy && !xy_linear && !xy_broadcast) BATCH_NEXT(xy_k, nxy);
                if (use_rgba && !rgba_linear && !rgba_broadcast) BATCH_NEXT(rgba_k, nrgba);
                continue;
            }
            if (track) {
                old_bounds[4u * i] = S->x[slot];
                old_bounds[4u * i + 1u] = S->y[slot];
                old_bounds[4u * i + 2u] = S->w[slot];
                old_bounds[4u * i + 3u] = S->h[slot];
            }

            S->x[slot] = p[0];
            S->y[slot] = p[1];
            S->r[slot] = c[0];
            S->g[slot] = c[1];
            S->b[slot] = c[2];
            S->a[slot] = c[3];
            geometry_changed = 1;
            if (S->alpha_speed[slot] != 0.0f) {
                S->alpha_speed[slot] = 0.0f;
                (void)AnimSync(d, slot);
                fade_cancelled = 1;
            }
            if (order_pos == HIDDEN_SLOT) {
                ColliderSavedColorLocked(d, (int32_t)slot, c[0], c[1], c[2], c[3]);
            } else if (order_pos >= 0) {
                if (!full_overwrite) DirtyMark(d, slot);
                visual = 1;
            }
            ++applied;
            if (use_xy && !xy_linear && !xy_broadcast) BATCH_NEXT(xy_k, nxy);
            if (use_rgba && !rgba_linear && !rgba_broadcast) BATCH_NEXT(rgba_k, nrgba);
        }
    } else {
        for (UINT32 i = 0; i < count; ++i) {
            UINT32 slot = (UINT32)(first_slot + (int64_t)i);
            UINT32 pi = xy_linear ? i : (xy_broadcast ? 0u : xy_k);
            UINT32 wi = wh_linear ? i : (wh_broadcast ? 0u : wh_k);
            UINT32 ci = rgba_linear ? i : (rgba_broadcast ? 0u : rgba_k);
            const float *p = use_xy ? xy + (size_t)pi * 2u : NULL;
            const float *z = use_wh ? wh + (size_t)wi * 2u : NULL;
            const float *c = use_rgba ? rgba + (size_t)ci * 4u : NULL;
            int changed = 0, geometry = 0, color_changed = 0;

            if (S->order_pos[slot] == EMPTY_SLOT || S->internal[slot]) {
                if (track) old_bounds[4u * i] = NAN;
                if (use_xy && !xy_linear && !xy_broadcast) BATCH_NEXT(xy_k, nxy);
                if (use_wh && !wh_linear && !wh_broadcast) BATCH_NEXT(wh_k, nwh);
                if (use_rgba && !rgba_linear && !rgba_broadcast) BATCH_NEXT(rgba_k, nrgba);
                continue;
            }
            if (track) {
                old_bounds[4u * i] = S->x[slot];
                old_bounds[4u * i + 1u] = S->y[slot];
                old_bounds[4u * i + 2u] = S->w[slot];
                old_bounds[4u * i + 3u] = S->h[slot];
            }

            if (p) {
                if (trusted || S->x[slot] != p[0]) { S->x[slot] = p[0]; changed = geometry = 1; }
                if (trusted || S->y[slot] != p[1]) { S->y[slot] = p[1]; changed = geometry = 1; }
            }
            if (z) {
                if (trusted || S->w[slot] != z[0]) { S->w[slot] = z[0]; changed = geometry = size_changed = 1; }
                if (trusted || S->h[slot] != z[1]) { S->h[slot] = z[1]; changed = geometry = size_changed = 1; }
            }
            if (c) {
                if (trusted || S->r[slot] != c[0]) { S->r[slot] = c[0]; changed = color_changed = 1; }
                if (trusted || S->g[slot] != c[1]) { S->g[slot] = c[1]; changed = color_changed = 1; }
                if (trusted || S->b[slot] != c[2]) { S->b[slot] = c[2]; changed = color_changed = 1; }
                if (trusted || S->a[slot] != c[3]) { S->a[slot] = c[3]; changed = color_changed = 1; }
                if (S->alpha_speed[slot] != 0.0f) {
                    S->alpha_speed[slot] = 0.0f;
                    (void)AnimSync(d, slot);
                    fade_cancelled = 1;
                }
                if (color_changed && S->order_pos[slot] == HIDDEN_SLOT)
                    ColliderSavedColorLocked(d, (int32_t)slot, S->r[slot], S->g[slot],
                                             S->b[slot], S->a[slot]);
            }

            if (changed && S->order_pos[slot] >= 0) {
                if (!full_overwrite) DirtyMark(d, slot);
                visual = 1;
            }
            geometry_changed |= geometry;
            ++applied;
            if (use_xy && !xy_linear && !xy_broadcast) BATCH_NEXT(xy_k, nxy);
            if (use_wh && !wh_linear && !wh_broadcast) BATCH_NEXT(wh_k, nwh);
            if (use_rgba && !rgba_linear && !rgba_broadcast) BATCH_NEXT(rgba_k, nrgba);
        }
    }

    if (size_changed) ++d->size_version;
    if (full_overwrite && visual) d->instance_full_dirty = 1;
    if (visual) d->render_pending = 1;
    LeaveCriticalSection(&d->lock);

    if (fade_cancelled) (void)Notify(d, PBE_NOTIFY_MOTION);
    if (visual) (void)Notify(d, PBE_NOTIFY_WAKE);
    if (geometry_changed) CollidersCheck(d, 1);
    if (track) {
        for (UINT32 i = 0; i < count; ++i) {
            if (!isnan(old_bounds[4u * i])) {
                int32_t rect_id = (int32_t)((int64_t)first_id + (int64_t)i);
                NotifyRectWindowBoundsChange(rect_id, old_bounds[4u * i],
                    old_bounds[4u * i + 1u], old_bounds[4u * i + 2u],
                    old_bounds[4u * i + 3u], 0);
            }
        }
    }
    OldBoundsFree(old_bounds, old_stack);
    return applied;
}

int RectDataBatchRangeSoA(int32_t first_id, UINT32 count, UINT32 mask,
                          const float *xy, UINT32 nxy,
                          const float *wh, UINT32 nwh,
                          const float *rgba, UINT32 nrgba)
{
    return RectDataBatchRangeSoAApply(first_id, count, mask & ~PBE_DATA_TRUSTED, xy, nxy,
                                      wh, nwh, rgba, nrgba,
                                      (mask & PBE_DATA_TRUSTED) != 0u);
}

/* Percorso dense-only: input realmente SoA x[], y[] + palette RGBA.
   Le coordinate vengono copiate con due memcpy (nessun gather/interleave),
   il colore viene espanso nel ciclo nativo. Richiede l'intera scena densa,
   visibile, senza animazioni/collider/hook: in ogni altro caso usare
   RectDataBatchRangeSoA con PBE_DATA_TRUSTED, che conserva il fallback generale. */
int RectDataBatchRangeXYFast(int32_t first_id, UINT32 count,
                             const float *x, const float *y,
                             const float *rgba, UINT32 nrgba)
{
    PbeScene *d = &g_scene;
    SceneMemory *S = &d->scene;
    int64_t first_slot, end_slot;
    size_t bytes;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !x || !y || !rgba || !nrgba ||
        nrgba > UINT32_MAX / 4u || GetRectWindowEventHook() != NULL)
        return PBE_ERR_INVALID_ARG;

    PbeSceneLock(d);
    if (!d->direct_id_map || d->moving_count ||
        InterlockedCompareExchange(&d->collider_active, 0, 0) ||
        d->used != d->count || d->hash_count != d->used ||
        d->render_count != d->used || d->render_used != d->used ||
        !d->render_order_identity) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }

    first_slot = (int64_t)first_id - d->direct_id_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot != 0 || count != d->used || end_slot != (int64_t)d->used) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }

    bytes = (size_t)count * sizeof(float);
    memcpy(S->x, x, bytes);
    memcpy(S->y, y, bytes);

    PbeRectWritePalette(d, 0u, count, rgba, nrgba, 0);
    d->rgba8_valid = 1;

    d->instance_full_dirty = 1;
    d->render_pending = 1;
    LeaveCriticalSection(&d->lock);
    (void)Notify(d, PBE_NOTIFY_WAKE);
    return (int)count;
}


/* Palette GPU indicizzata: prende in prestito X[], Y[] e copia una piccola palette RGBA.
   Il renderer copia X/Y direttamente nell'upload heap del frame: niente copia
   intermedia in SceneMemory. Il wrapper Python mantiene vivi i puntatori; ogni
   API generale materializza X/Y e colori sotto lock prima dell'accesso. */
int RectPaletteBatchRangeXYFast(int32_t first_id, UINT32 count,
                                const float *x, const float *y,
                                const float *rgba, UINT32 ncolors)
{
    PbeScene *d = &g_scene;
    int64_t first_slot, end_slot;
    size_t palette_bytes;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !x || !y || !rgba || !ncolors ||
        ncolors > PBE_RECT_PALETTE_MAX || GetRectWindowEventHook() != NULL)
        return PBE_ERR_INVALID_ARG;
    if (!CheckedMulSize((size_t)ncolors, 4u * sizeof(float), &palette_bytes))
        return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < ncolors * 4u; ++i)
        if (!isfinite(rgba[i])) return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&d->lock); /* non materializzare: e' proprio la corsia palette */
    if (!d->palette_gpu_enabled || !d->direct_id_map || d->moving_count ||
        InterlockedCompareExchange(&d->collider_active, 0, 0) ||
        d->used != d->count || d->hash_count != d->used ||
        d->render_count != d->used || d->render_used != d->used ||
        !d->render_order_identity) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }

    first_slot = (int64_t)first_id - d->direct_id_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot != 0 || count != d->used || end_slot != (int64_t)d->used) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }

    /* Zero-copy lato scena: i puntatori restano validi grazie al wrapper Python.
       Dx12Draw li copia una sola volta nel buffer upload mappato del frame.
       Le API Rect generali materializzano X/Y prima di accedere alla scena. */
    d->borrow_rgba8 = NULL;
    d->borrow_active = 0;
    d->palette_source_x = x;
    d->palette_source_y = y;
    memcpy(d->palette_rgba, rgba, palette_bytes);
    for (UINT32 i = 0; i < ncolors; ++i)
        d->palette_rgba8[i] = PbeRectPackColor8(rgba + (size_t)i * 4u);
    d->palette_count = ncolors;
    d->palette_active = 1;
    d->rgba8_valid = 0;
    d->instance_full_dirty = 1;
    d->render_pending = 1;
    LeaveCriticalSection(&d->lock);
    (void)Notify(d, PBE_NOTIFY_WAKE);
    return (int)count;
}

/* MAX a colori pieni: X[], Y[] e RGBA8[] (un uint32 per Rect, R nel byte basso)
   restano del chiamante; il renderer li copia UNA volta nell'upload heap del
   frame. Nessuna SoA intermedia, nessuna espansione colore, nessuna validazione
   per elemento. Stesse precondizioni della corsia palette (scena densa,
   contigua, ordine identita', niente movimento nativo/collider/hook finestra).
   I buffer devono restare vivi e non essere scritti durante Dx12Draw. */
int RectBorrowRangeXYC(int32_t first_id, UINT32 count,
                       const float *x, const float *y, const uint32_t *rgba8)
{
    PbeScene *d = &g_scene;
    int64_t first_slot, end_slot;

    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !x || !y || !rgba8 ||
        GetRectWindowEventHook() != NULL)
        return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&d->lock); /* niente materializzazione: e' la corsia MAX */
    if (!d->palette_gpu_enabled || !d->direct_id_map || d->moving_count ||
        InterlockedCompareExchange(&d->collider_active, 0, 0) ||
        d->used != d->count || d->hash_count != d->used ||
        d->render_count != d->used || d->render_used != d->used ||
        !d->render_order_identity) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    first_slot = (int64_t)first_id - d->direct_id_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot != 0 || count != d->used || end_slot != (int64_t)d->used) {
        LeaveCriticalSection(&d->lock);
        return PBE_ERR_INVALID_ARG;
    }
    d->palette_source_x = x;
    d->palette_source_y = y;
    d->borrow_rgba8 = rgba8;
    d->borrow_active = 1;
    d->palette_active = 0;
    d->palette_count = 0u;
    d->rgba8_valid = 0;
    d->instance_full_dirty = 1;
    d->render_pending = 1;
    LeaveCriticalSection(&d->lock);
    (void)Notify(d, PBE_NOTIFY_WAKE);
    return (int)count;
}

int RectPaletteIsActive(void)
{
    PbeScene *d = &g_scene;
    int active;
    if (!IsAttached(d)) return 0;
    EnterCriticalSection(&d->lock);
    active = d->palette_active;
    LeaveCriticalSection(&d->lock);
    return active;
}

int RectColorBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                   const float *rgba, UINT32 nvalues)
{
    size_t n4;
    UINT32 k = 0u;
    int applied = 0, visual = 0, fade_cancelled = 0;
    float *f[4];
    PbeScene *d0 = &g_scene;
    if (!IsAttached(d0)) return PBE_ERR_NOT_INITIALIZED;
    if (mask & ~(COLOR_R | COLOR_G | COLOR_B | COLOR_A)) return PBE_ERR_INVALID_ARG;
    {
        BATCH_PROLOGUE(ids, count);
        if (!rgba || !BGroups(nvalues, 4u, &n4) || !BArrFinite(rgba, n4))
            return PBE_ERR_INVALID_ARG;
        f[0] = S->r; f[1] = S->g; f[2] = S->b; f[3] = S->a;
        BATCH_LOCK_SLOTS(ids, count);
        d->rgba8_valid = 0;
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            if (s != EMPTY_SLOT) {
                const float *c = rgba + (size_t)k * 4u;
                int ch = 0;
                if (mask == (COLOR_R | COLOR_G | COLOR_B | COLOR_A)) {
                    ch = f[0][s] != c[0] || f[1][s] != c[1] || f[2][s] != c[2] || f[3][s] != c[3];
                    f[0][s] = c[0]; f[1][s] = c[1]; f[2][s] = c[2]; f[3][s] = c[3];
                } else {
                    for (UINT32 j = 0; j < 4u; ++j)
                        if ((mask & (1u << j)) && f[j][s] != c[j]) { f[j][s] = c[j]; ch = 1; }
                }
                /* Un alpha esplicito sostituisce un fade in corso. */
                if ((mask & COLOR_A) && S->alpha_speed[s] != 0.0f) {
                    S->alpha_speed[s] = 0.0f;
                    (void)AnimSync(d, (UINT32)s);
                    fade_cancelled = 1;
                }
                if (ch) {
                    if (S->order_pos[s] >= 0) { DirtyMark(d, (UINT32)s); visual = 1; }
                    else if (S->order_pos[s] == HIDDEN_SLOT) {
                        /* Hitbox nascosta: il nuovo colore diventa l'originale. */
                        ColliderSavedColorLocked(d, (int32_t)s, S->r[s], S->g[s],
                                                 S->b[s], S->a[s]);
                    }
                }
                ++applied;
            }
            BATCH_NEXT(k, nvalues);
        }
        if (visual) d->render_pending = 1;
        LeaveCriticalSection(&d->lock);
        if (fade_cancelled) (void)Notify(d, PBE_NOTIFY_MOTION);
        if (visual) Notify(d, PBE_NOTIFY_WAKE);
        return applied;
    }
}

/* alphas: nvalues valori in [0, 1]. */
int RectTransparencyBatch(const int32_t *ids, UINT32 count,
                          const float *alphas, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, changed_any = 0, motion_changed = 0;
    BATCH_PROLOGUE(ids, count);
    if (!alphas || !nvalues || !BArrAlpha(alphas, nvalues)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    d->rgba8_valid = 0;
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float a = alphas[k];
            if (S->a[s] != a) {
                changed_any = 1;
                if (S->order_pos[s] >= 0) { DirtyMark(d, (UINT32)s); d->render_pending = 1; }
                else if (S->order_pos[s] == HIDDEN_SLOT) {
                    ColliderSavedColorLocked(d, s, S->r[s], S->g[s],
                                             S->b[s], a);
                }
            }
            S->a[s] = a;
            S->alpha_target[s] = a;
            if (S->alpha_speed[s] != 0.0f) {
                S->alpha_speed[s] = 0.0f;
                (void)AnimSync(d, (UINT32)s);
                motion_changed = 1;
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&d->lock);
    if (motion_changed) (void)Notify(d, PBE_NOTIFY_MOTION);
    if (changed_any) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

/* ========================================================================= */
/* Animazioni                                                                 */
/* ========================================================================= */

/* alpha_speed: nvalues coppie (alpha_finale, velocita'). */
int RectTransparencyToBatch(const int32_t *ids, UINT32 count,
                            const float *alpha_speed, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!alpha_speed || !BGroups(nvalues, 2u, &n2)) return PBE_ERR_INVALID_ARG;
    for (UINT32 j = 0; j < nvalues; ++j)
        if (!(alpha_speed[2u * j] >= 0.0f && alpha_speed[2u * j] <= 1.0f) ||
            !(alpha_speed[2u * j + 1u] > 0.0f && alpha_speed[2u * j + 1u] <= FLT_MAX))
            return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float alpha = alpha_speed[2u * k], speed = alpha_speed[2u * k + 1u];
            const float old_target = S->alpha_target[s], old_speed = S->alpha_speed[s];
            S->alpha_target[s] = alpha;
            S->alpha_speed[s] = S->a[s] == alpha ? 0.0f : speed;
            if (!AnimSync(d, (UINT32)s)) {
                S->alpha_target[s] = old_target; S->alpha_speed[s] = old_speed;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if (S->alpha_speed[s] != old_speed || old_target != alpha) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(d, PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(d, ids, count, ANIM_ALPHA, render, applied);
}

/* speeds: nvalues velocita' (px/s). mask come RectMoving. */
int RectMovingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                    const float *speeds, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!mask || (mask & ~(MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY)) ||
        ((mask & (MOVE_X_ONLY | MOVE_Y_ONLY)) && mask != MOVE_X_ONLY && mask != MOVE_Y_ONLY) ||
        !speeds || !nvalues || !BArrFinite(speeds, nvalues))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float speed = speeds[k];
            const float ovx = S->vx[s], ovy = S->vy[s];
            const float base_vx = S->path_mode[s] == PATH_NONE ? ovx : 0.0f;
            const float base_vy = S->path_mode[s] == PATH_NONE ? ovy : 0.0f;
            float nvx, nvy;
            S->path_mode[s] = PATH_NONE;          /* Moving prende il controllo */
            S->path_speed[s] = 0.0f; S->path_target_id[s] = 0; S->path_mask[s] = 0u;
            if (mask == MOVE_X_ONLY)      { nvx = speed; nvy = 0.0f; }
            else if (mask == MOVE_Y_ONLY) { nvx = 0.0f;  nvy = speed; }
            else {
                nvx = (mask & MOVE_X) ? speed : base_vx;
                nvy = (mask & MOVE_Y) ? speed : base_vy;
            }
            S->vx[s] = nvx; S->vy[s] = nvy;
            if (!AnimSync(d, (UINT32)s)) {
                S->vx[s] = ovx; S->vy[s] = ovy;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if ((nvx != ovx || nvy != ovy) && (nvx != 0.0f || nvy != 0.0f)) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(d, PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(d, ids, count, ANIM_MOVE | ANIM_PATH, render, applied);
}

/* Ferma solo gli assi selezionati (RECT_MOVE_X / RECT_MOVE_Y). */
int RectStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    int applied = 0, changed_any = 0;
    PbeScene *d0 = &g_scene;
    if (!IsAttached(d0)) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    {
        BATCH_PROLOGUE(ids, count);
        BATCH_LOCK_SLOTS(ids, count);
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            if (s == EMPTY_SLOT) continue;
            if (mask & MOVE_X) { changed_any |= S->vx[s] != 0.0f; S->vx[s] = 0.0f; }
            if (mask & MOVE_Y) { changed_any |= S->vy[s] != 0.0f; S->vy[s] = 0.0f; }
            if (S->path_mode[s] != PATH_NONE) {
                UINT32 before = S->path_mask[s];
                if (mask & MOVE_X) S->path_mask[s] &= ~(MOVE_X | MOVE_X_ONLY);
                if (mask & MOVE_Y) S->path_mask[s] &= ~(MOVE_Y | MOVE_Y_ONLY);
                if (S->path_mask[s] != before) changed_any = 1;
                if (!(S->path_mask[s] & (MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY))) {
                    S->path_mode[s] = PATH_NONE;
                    S->path_speed[s] = 0.0f;
                    S->path_target_id[s] = 0;
                }
            }
            (void)AnimSync(d, (UINT32)s);
            ++applied;
        }
        LeaveCriticalSection(&d->lock);
        if (changed_any) (void)Notify(d, PBE_NOTIFY_MOTION);
        return applied;
    }
}

int RectMovingStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    return RectStopBatch(ids, count, mask);
}

/* GoTo / Follow: targets e speeds sono riciclati (ntargets, nspeeds >= 1).
   Un elemento che coincide con il proprio target, o con target inesistente,
   viene saltato. */
static int RectPathBatch(const int32_t *ids, UINT32 count,
                         const int32_t *targets, UINT32 ntargets, UINT32 mask,
                         const float *speeds, UINT32 nspeeds, uint8_t mode)
{
    UINT32 tk = 0u, sk = 0u;
    int ax, ay, only, applied = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!targets || !ntargets || !speeds || !nspeeds ||
        !MoveMaskAxes(mask, &ax, &ay, &only) || !BArrPositive(speeds, nspeeds))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT && ids[i] != targets[tk]) {
            int32_t ts = HashFindSlot(d, targets[tk]);
            if (ts != EMPTY_SLOT) {
                S->path_mode[s] = mode;
                S->path_target_id[s] = mode == PATH_FOLLOW ? targets[tk] : 0;
                S->path_x[s] = S->x[ts];         /* GoTo: posizione fotografata */
                S->path_y[s] = S->y[ts];
                S->path_speed[s] = speeds[sk];
                S->path_mask[s] = mask;
                S->vx[s] = S->vy[s] = 0.0f;
                if (!AnimSync(d, (UINT32)s)) {
                    BatchCancel(d, (UINT32)s, ANIM_PATH | ANIM_MOVE);
                    rc = PBE_ERR_OUT_OF_MEMORY;
                    break;
                }
                ++applied;
            }
        }
        BATCH_NEXT(tk, ntargets); BATCH_NEXT(sk, nspeeds);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(d, PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(d, ids, count, ANIM_PATH | ANIM_MOVE, 1, applied);
}

int RectGoToBatch(const int32_t *ids, UINT32 count,
                  const int32_t *targets, UINT32 ntargets, UINT32 mask,
                  const float *speeds, UINT32 nspeeds)
{
    return RectPathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_GOTO);
}

int RectFollowBatch(const int32_t *ids, UINT32 count,
                    const int32_t *targets, UINT32 ntargets, UINT32 mask,
                    const float *speeds, UINT32 nspeeds)
{
    return RectPathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_FOLLOW);
}

int RectPathStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, changed_any = 0;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        changed_any |= S->path_mode[s] != PATH_NONE || S->vx[s] != 0.0f || S->vy[s] != 0.0f;
        S->path_mode[s] = PATH_NONE;
        S->path_target_id[s] = 0; S->path_speed[s] = 0.0f; S->path_mask[s] = 0u;
        S->vx[s] = S->vy[s] = 0.0f;
        (void)AnimSync(d, (UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (changed_any) (void)Notify(d, PBE_NOTIFY_MOTION);
    return applied;
}

/* Ogni elemento sceglie una direzione propria (stesso generatore di
   RectRandomMove). speeds riciclate. */
int RectRandomMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                        const float *speeds, UINT32 nvalues)
{
    const float kd = 0.70710678118f;
    UINT32 k = 0u;
    int ax, ay, only, applied = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!speeds || !nvalues || !MoveMaskAxes(mask, &ax, &ay, &only) ||
        !BArrPositive(speeds, nvalues))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float speed = speeds[k];
            const uint32_t dir = RandomNextLocked();
            float vx = 0.0f, vy = 0.0f;
            if (ax && ay && !only) {              /* X|Y: otto direzioni */
                switch (dir & 7u) {
                    case 0u: vx = -speed; break;
                    case 1u: vx = speed; break;
                    case 2u: vy = -speed; break;
                    case 3u: vy = speed; break;
                    case 4u: vx = -speed * kd; vy = -speed * kd; break;
                    case 5u: vx = speed * kd;  vy = -speed * kd; break;
                    case 6u: vx = -speed * kd; vy = speed * kd; break;
                    default: vx = speed * kd;  vy = speed * kd; break;
                }
            } else if (ax && ay) {                /* *_ONLY: quattro cardinali */
                switch (dir & 3u) {
                    case 0u: vx = -speed; break;
                    case 1u: vx = speed; break;
                    case 2u: vy = -speed; break;
                    default: vy = speed; break;
                }
            } else if (ax) vx = (dir & 1u) ? speed : -speed;
            else vy = (dir & 1u) ? speed : -speed;
            S->path_mode[s] = PATH_NONE;
            S->path_target_id[s] = 0; S->path_speed[s] = 0.0f; S->path_mask[s] = 0u;
            S->vx[s] = vx; S->vy[s] = vy;
            if (!AnimSync(d, (UINT32)s)) {
                S->vx[s] = S->vy[s] = 0.0f;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(d, PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(d, ids, count, ANIM_MOVE | ANIM_PATH, 1, applied);
}

/* swsh: nvalues coppie (sw, sh) di velocita' di ridimensionamento.
   mask RECT_SIZE_W / RECT_SIZE_H come RectSizing: gli assi non selezionati
   conservano la loro velocita'. */
int RectSizingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                    const float *swsh, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!mask || (mask & ~(SIZE_W | SIZE_H)) || !swsh || !BGroups(nvalues, 2u, &n2) ||
        !BArrFinite(swsh, n2))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float osw = S->sw[s], osh = S->sh[s];
            const float nsw = (mask & SIZE_W) ? swsh[2u * k] : osw;
            const float nsh = (mask & SIZE_H) ? swsh[2u * k + 1u] : osh;
            S->sw[s] = nsw; S->sh[s] = nsh;
            if (!AnimSync(d, (UINT32)s)) {
                S->sw[s] = osw; S->sh[s] = osh;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if ((nsw != osw || nsh != osh) && (nsw != 0.0f || nsh != 0.0f)) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(d, PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(d, ids, count, ANIM_SIZE, render, applied);
}

int RectSizingStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    int applied = 0, changed_any = 0;
    PbeScene *d0 = &g_scene;
    if (!IsAttached(d0)) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    {
        BATCH_PROLOGUE(ids, count);
        BATCH_LOCK_SLOTS(ids, count);
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            if (s == EMPTY_SLOT) continue;
            if (mask & SIZE_W) { changed_any |= S->sw[s] != 0.0f; S->sw[s] = 0.0f; }
            if (mask & SIZE_H) { changed_any |= S->sh[s] != 0.0f; S->sh[s] = 0.0f; }
            (void)AnimSync(d, (UINT32)s);
            ++applied;
        }
        LeaveCriticalSection(&d->lock);
        if (changed_any) (void)Notify(d, PBE_NOTIFY_MOTION);
        return applied;
    }
}

/* Cambio colore ciclico per un gruppo. intervals riciclati (nintervals),
   colors = ncolors colori RGBA piatti, copiati una volta per Rect.
   flags & PBE_BATCH_STAGGER: il Rect i parte dal colore (i % ncolors),
   cosi' il gruppo non cambia colore tutto insieme; senza il flag parte tutto
   dal primo colore, come RectColoring. */
int RectColoringBatch(const int32_t *ids, UINT32 count,
                      const float *intervals, UINT32 nintervals,
                      const float *colors, UINT32 ncolors, UINT32 flags)
{
    size_t n4, bytes;
    UINT32 ik = 0u, ck = 0u;
    int applied = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (flags & ~PBE_BATCH_STAGGER) return PBE_ERR_INVALID_ARG;
    if (!intervals || !nintervals || !colors || !BGroups(ncolors, 4u, &n4) ||
        !BArrPositive(intervals, nintervals) || !BArrFinite(colors, n4) ||
        !CheckedMulSize(n4, sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    d->rgba8_valid = 0;
    for (UINT32 i = 0; i < count; ++i) {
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
            ColoringClear(d, (UINT32)s);
            S->r[s] = c[0]; S->g[s] = c[1]; S->b[s] = c[2]; S->a[s] = c[3];
            if (S->order_pos[s] >= 0) {
                DirtyMark(d, (UINT32)s);
                d->render_pending = 1;
            } else if (S->order_pos[s] == HIDDEN_SLOT) {
                ColliderSavedColorLocked(d, s, c[0], c[1], c[2], c[3]);
            }
            if (copy) {
                S->col_data[s] = copy;
                S->col_count[s] = ncolors;
                S->col_index[s] = start;
                S->col_interval[s] = intervals[ik];
            }
            if (!AnimSync(d, (UINT32)s)) {
                ColoringClear(d, (UINT32)s);
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            ++applied;
        }
        BATCH_NEXT(ik, nintervals); BATCH_NEXT(ck, ncolors);
    }
    LeaveCriticalSection(&d->lock);
    if (rc != PBE_OK) {
        if (applied) { (void)Notify(d, PBE_NOTIFY_MOTION); Notify(d, PBE_NOTIFY_WAKE); }
        return rc;
    }
    if (applied) {
        int done = BatchMotionDone(d, ids, count, ANIM_COLOR, 0, applied);
        if (done < 0) return done;
        Notify(d, PBE_NOTIFY_WAKE);
    }
    return applied;
}

int RectColoringStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, was_any = 0;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        was_any |= S->col_data[s] != NULL;
        ColoringClear(d, (UINT32)s);
        (void)AnimSync(d, (UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    if (was_any) (void)Notify(d, PBE_NOTIFY_MOTION);
    return applied;
}

/* ========================================================================= */
/* Collider                                                                   */
/* ========================================================================= */

/* Coppie (rect_ids[i], collider_ids[i]); debug, colore e callback sono
   condivisi da tutte le coppie. Una sola passata di controllo collisioni
   alla fine. Le coppie con ID inesistente o uguali tra loro sono saltate. */
static int RectColliderBatchImpl(const int32_t *rect_ids, const int32_t *collider_ids,
                                 UINT32 count, UINT32 debug,
                                 float r, float g, float b, float a,
                                 PbeColliderFn callback, uint8_t static_target,
                                 uint8_t *applied_mask)
{
    PbeScene *d = &g_scene;
    int applied = 0, visual = 0, rc = PBE_OK;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!rect_ids || !collider_ids ||
        !RectColliderArgsValid(1, 2, debug, r, g, b, a, (const void *)callback))
        return PBE_ERR_INVALID_ARG;
    if (applied_mask) memset(applied_mask, 0, count);
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i) {
        if (rect_ids[i] == collider_ids[i]) continue;
        rc = RectColliderRegisterLocked(rect_ids[i], collider_ids[i], debug,
                                        r, g, b, a, callback, static_target, &visual);
        if (rc == PBE_OK) { ++applied; if (applied_mask) applied_mask[i] = 1u; }
        else if (rc == PBE_ERR_NOT_FOUND) rc = PBE_OK;
        else break;
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (visual) Notify(d, PBE_NOTIFY_WAKE);
    if (applied) CollidersCheck(d, 1);
    return rc == PBE_OK ? applied : rc;
}

/* Collider dinamico (TOI con la velocita' relativa di entrambi i Rect).
   applied (facoltativo): applied[i] = 1 se la coppia i e' stata registrata. */
int RectColliderBatch(const int32_t *rect_ids, const int32_t *collider_ids,
                      UINT32 count, UINT32 debug,
                      float r, float g, float b, float a, PbeColliderFn callback,
                      uint8_t *applied)
{
    return RectColliderBatchImpl(rect_ids, collider_ids, count, debug,
                                 r, g, b, a, callback, 0u, applied);
}

/* Collider statico: la hitbox e' immobile nel TOI (muri, pavimenti...). */
int RectColliderStaticBatch(const int32_t *rect_ids, const int32_t *collider_ids,
                            UINT32 count, UINT32 debug,
                            float r, float g, float b, float a, PbeColliderFn callback,
                            uint8_t *applied)
{
    return RectColliderBatchImpl(rect_ids, collider_ids, count, debug,
                                 r, g, b, a, callback, 1u, applied);
}

int RectColliderStopBatch(const int32_t *rect_ids, const int32_t *collider_ids,
                          UINT32 count)
{
    PbeScene *d = &g_scene;
    int applied = 0, visual = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!rect_ids || !collider_ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i) {
        int index = ColliderFindIndex(d, rect_ids[i]);
        if (index < 0 || d->colliders[index].window_target ||
            d->colliders[index].collider_id != collider_ids[i])
            continue;
        visual |= ColliderRemoveAtLocked(d, (UINT32)index, 1);
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (visual) Notify(d, PBE_NOTIFY_WAKE);
    return applied;
}

/* Collider di finestra per un gruppo di Rect: stessa finestra, stessa callback. */
int RectWindowColliderBatch(const int32_t *rect_ids, UINT32 count, HWND window,
                            PbeRectWindowColliderFn callback, uint8_t *applied_mask)
{
    PbeScene *d = &g_scene;
    RECT client;
    int applied = 0, visual = 0, rc = PBE_OK;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!rect_ids || !callback || !window || !IsWindow(window) ||
        !GetClientRect(window, &client))
        return PBE_ERR_INVALID_ARG;
    if (applied_mask) memset(applied_mask, 0, count);
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i) {
        rc = RectWindowColliderLocked(rect_ids[i], window, &client, callback, &visual);
        if (rc == PBE_OK) { ++applied; if (applied_mask) applied_mask[i] = 1u; }
        else if (rc == PBE_ERR_NOT_FOUND) rc = PBE_OK;
        else break;
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    if (visual) Notify(d, PBE_NOTIFY_WAKE);
    if (applied) CollidersCheck(d, 1);
    return rc == PBE_OK ? applied : rc;
}

int RectWindowColliderStopBatch(const int32_t *rect_ids, UINT32 count)
{
    PbeScene *d = &g_scene;
    int applied = 0;
    if (!IsAttached(d)) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!rect_ids) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&d->callback_lock);
    PbeSceneLock(d);
    for (UINT32 i = 0; i < count; ++i) {
        int index = ColliderFindIndex(d, rect_ids[i]);
        if (index < 0 || !d->colliders[index].window_target) continue;
        (void)ColliderRemoveAtLocked(d, (UINT32)index, 0);
        ++applied;
    }
    LeaveCriticalSection(&d->lock);
    LeaveCriticalSection(&d->callback_lock);
    return applied;
}

/* ========================================================================= */
/* Interrogazioni                                                             */
/* ========================================================================= */

/* xy: nvalues coppie di int32 (x, y) in coordinate client, riciclate
   (un solo punto per tutti i Rect: nvalues = 1). out[i] = 1 se il punto cade
   nel Rect i (i Rect nascosti non ricevono input). Ritorna quanti colpiti. */
int RectHitTestBatch(const int32_t *ids, UINT32 count, const int32_t *xy,
                     UINT32 nvalues, uint8_t *out)
{
    size_t n2;
    UINT32 k = 0u;
    int hits = 0;
    BATCH_PROLOGUE(ids, count);
    if (!xy || !out || !BGroups(nvalues, 2u, &n2)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        uint8_t hit = 0u;
        if (s != EMPTY_SLOT && S->order_pos[s] >= 0)
            hit = (uint8_t)RectHitTestSlotLocked(d, (UINT32)s, xy[2u * k], xy[2u * k + 1u]);
        out[i] = hit;
        hits += hit;
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&d->lock);
    return hits;
}

/* out[i] = maschera RECT_EDGE_* del Rect i, oppure PBE_ERR_NOT_FOUND se
   l'ID non esiste. Ritorna quanti Rect sono stati trovati. */
static int RectWindowBoundsBatch(const int32_t *ids, UINT32 count,
                                 int32_t *out, int outside)
{
    HWND window;
    RECT client;
    int found = 0;
    BATCH_PROLOGUE(ids, count);
    if (!out) return PBE_ERR_INVALID_ARG;
    window = PbeRectGetWindow();
    if (!window || !GetClientRect(window, &client)) return PBE_ERR_NOT_INITIALIZED;
    BATCH_LOCK_SLOTS(ids, count);
    {
        const float wl = (float)client.left, wr = (float)client.right;
        const float wt = (float)client.top,  wb = (float)client.bottom;
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            float left, right, top, bottom;
            unsigned mask = 0u;
            if (s == EMPTY_SLOT) { out[i] = PBE_ERR_NOT_FOUND; continue; }
            left = S->x[s]; right = left + S->w[s];
            top = S->y[s];  bottom = top + S->h[s];
            if (right < left) { float t = left; left = right; right = t; }
            if (bottom < top) { float t = top; top = bottom; bottom = t; }
            if (outside) {
                if (left < wl) mask |= RECT_EDGE_LEFT;
                if (right > wr) mask |= RECT_EDGE_RIGHT;
                if (top < wt) mask |= RECT_EDGE_TOP;
                if (bottom > wb) mask |= RECT_EDGE_BOTTOM;
            } else {
                if (left == wl || right == wl) mask |= RECT_EDGE_LEFT;
                if (left == wr || right == wr) mask |= RECT_EDGE_RIGHT;
                if (top == wt || bottom == wt) mask |= RECT_EDGE_TOP;
                if (bottom == wb || top == wb) mask |= RECT_EDGE_BOTTOM;
            }
            out[i] = (int32_t)mask;
            ++found;
        }
    }
    LeaveCriticalSection(&d->lock);
    return found;
}

int RectWindowEdgeContactBatch(const int32_t *ids, UINT32 count, int32_t *out)
{
    return RectWindowBoundsBatch(ids, count, out, 0);
}

int RectWindowOutOfBoundsBatch(const int32_t *ids, UINT32 count, int32_t *out)
{
    return RectWindowBoundsBatch(ids, count, out, 1);
}
