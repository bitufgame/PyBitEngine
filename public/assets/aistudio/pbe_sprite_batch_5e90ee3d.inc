/*
 * pbe_sprite_batch.inc - versioni BATCH e corsie MAX di Sprite.
 * Incluso alla fine di pbe_sprite.c: stessa unita' di compilazione, stessa
 * scena, stessa hash, stessi helper.
 */

#define PBE_BATCH_STAGGER 0x01u
#define BATCH_PREFETCH    8u

static int32_t *g_bslots;
static UINT32 g_bslots_cap;

static void SpriteBatchFreeScratch(void)
{
    free(g_bslots);
    g_bslots = NULL;
    g_bslots_cap = 0u;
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
    if (g_direct) {
        for (UINT32 i = 0; i < count; ++i) {
            int64_t slot = (int64_t)ids[i] - g_direct_base;
            g_bslots[i] = (slot >= 0 && (uint64_t)slot < g_sp.used && M.live[slot])
                ? (int32_t)slot : EMPTY_SLOT;
        }
        return 1;
    }
    if (!g_hash_capacity) {
        for (UINT32 i = 0; i < count; ++i) g_bslots[i] = EMPTY_SLOT;
        return 1;
    }
    {
        const UINT32 mask = g_hash_capacity - 1u;
        for (UINT32 i = 0; i < count; ++i) {
            if (i + BATCH_PREFETCH < count) {
                UINT32 h = HashMix(ids[i + BATCH_PREFETCH]) & mask;
                __builtin_prefetch(&g_hash_ids[h]);
                __builtin_prefetch(&g_hash_slots[h]);
            }
            g_bslots[i] = HashFindSlot(ids[i]);
        }
    }
    return 1;
}

static int BArrFinite(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!isfinite(v[i])) return 0;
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
static int BArrNonNegWh(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!(isfinite(v[i]) && v[i] >= 0.0f)) return 0;
    return 1;
}
static int BArrBatchWh(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i)
        if (!(isfinite(v[i]) && (v[i] >= 0.0f || v[i] == PBE_SPRITE_AUTO_SIZE))) return 0;
    return 1;
}
static int BGroups(UINT32 nvalues, UINT32 per_group, size_t *total)
{
    return nvalues && CheckedMulSize((size_t)nvalues, per_group, total);
}

static void BatchCancel(UINT32 slot, UINT32 what)
{
    if (what & ANIM_PATH) PathAbort(slot);
    if (what & ANIM_MOVE) { M.vx[slot] = M.vy[slot] = 0.0f; }
    if (what & ANIM_SIZE) { M.sw[slot] = M.sh[slot] = 0.0f; }
    if (what & ANIM_ALPHA) M.alpha_speed[slot] = 0.0f;
    if (what & ANIM_COLOR) ColoringClear(slot);
    (void)AnimSync(slot);
}

static int BatchMotionDone(const int32_t *ids, UINT32 count, UINT32 what,
                           int render, int applied)
{
    if (applied <= 0) return applied;
    if (!Notify(PBE_NOTIFY_MOTION)) {
        SpriteLock();
        if (BatchSlots(ids, count))
            for (UINT32 i = 0; i < count; ++i)
                if (g_bslots[i] != EMPTY_SLOT) BatchCancel((UINT32)g_bslots[i], what);
        LeaveCriticalSection(&g_sp.lock);
        (void)Notify(PBE_NOTIFY_MOTION);
        return PBE_ERR_TIMER;
    }
    if (render) (void)Notify(PBE_NOTIFY_RENDER);
    return applied;
}

#define BATCH_PROLOGUE(ids, count)                         \
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;     \
    if (!(count)) return 0;                                \
    if (!(ids)) return PBE_ERR_INVALID_ARG

#define BATCH_LOCK_SLOTS(ids, count)                       \
    SpriteLock();                                          \
    if (!BatchSlots((ids), (count))) {                     \
        LeaveCriticalSection(&g_sp.lock);                  \
        return PBE_ERR_OUT_OF_MEMORY;                      \
    }

#define BATCH_NEXT(k, n) do { if (++(k) == (n)) (k) = 0u; } while (0)

static void SpriteRepeatPrefix(void *base, size_t item_size,
                               UINT32 count, UINT32 seed)
{
    uint8_t *dst = (uint8_t *)base;
    UINT32 filled = seed;
    while (filled < count) {
        UINT32 chunk = filled;
        if (chunk > count - filled) chunk = count - filled;
        memcpy(dst + (size_t)filled * item_size, dst, (size_t)chunk * item_size);
        filled += chunk;
    }
}

static void SpriteWritePalette(UINT32 first, UINT32 count,
                               const float *rgba, UINT32 ncolors,
                               int write_alpha_target)
{
    UINT32 seed = count < ncolors ? count : ncolors;
    for (UINT32 i = 0; i < seed; ++i) {
        const float *c = rgba + (size_t)i * 4u;
        UINT32 slot = first + i;
        M.r[slot] = c[0]; M.g[slot] = c[1];
        M.b[slot] = c[2]; M.a[slot] = c[3];
        M.rgba8[slot] = SpritePackRGBA8(c[0], c[1], c[2], c[3]);
        if (write_alpha_target) M.alpha_target[slot] = c[3];
    }
    SpriteRepeatPrefix(M.r + first, sizeof(float), count, seed);
    SpriteRepeatPrefix(M.g + first, sizeof(float), count, seed);
    SpriteRepeatPrefix(M.b + first, sizeof(float), count, seed);
    SpriteRepeatPrefix(M.a + first, sizeof(float), count, seed);
    SpriteRepeatPrefix(M.rgba8 + first, sizeof(uint32_t), count, seed);
    if (write_alpha_target)
        SpriteRepeatPrefix(M.alpha_target + first, sizeof(float), count, seed);
}

static UINT32 PopCount64(uint64_t v)
{
    v = v - ((v >> 1) & UINT64_C(0x5555555555555555));
    v = (v & UINT64_C(0x3333333333333333)) + ((v >> 2) & UINT64_C(0x3333333333333333));
    v = (v + (v >> 4)) & UINT64_C(0x0F0F0F0F0F0F0F0F);
    return (UINT32)((v * UINT64_C(0x0101010101010101)) >> 56);
}

/* ========================================================================= */
/* Creazione / rimozione / esistenza                                          */
/* ========================================================================= */

/* Corsia di massa per ID consecutivi su scena densa e ordine identita'. */
static int SpriteBatchBulk(int32_t first_id, UINT32 count, const float *xy,
                           const float *wh, UINT32 nwh,
                           const UINT32 *tids, UINT32 ntex,
                           const float *rgba, UINT32 ncolors, int *handled)
{
    const UINT32 slot0 = g_sp.used;
    const UINT32 r0 = g_sp.render_used;
    const int cache_stay = g_sp.rgba8_valid || slot0 == 0u;
    float single_rw = 0.0f, single_rh = 0.0f;
    UINT32 wk = 0u, tk = 0u;
    *handled = 0;

    if (g_free_top != EMPTY_SLOT || g_sp.used != g_sp.count ||
        !g_sp.render_order_identity || g_sp.render_used != g_sp.used ||
        g_sp.render_count != g_sp.used || g_sp.z_nonzero_count != 0u ||
        count > UINT32_C(0x3FFFFFFF) - slot0)
        return PBE_OK;
    if (g_sp.count != 0u &&
        !(g_direct && (int64_t)first_id - (int64_t)slot0 == g_direct_base))
        return PBE_OK;

    if (nwh == 1u && ntex == 1u) {
        if (!ResolveSpriteDims(tids[0], wh[0], wh[1], &single_rw, &single_rh))
            return PBE_ERR_INVALID_ARG;
    } else {
        UINT32 vwk = 0u, vtk = 0u;
        for (UINT32 i = 0; i < count; ++i) {
            float rw, rh;
            if (!ResolveSpriteDims(tids[vtk], wh[2u * vwk], wh[2u * vwk + 1u], &rw, &rh))
                return PBE_ERR_INVALID_ARG;
            BATCH_NEXT(vwk, nwh);
            BATCH_NEXT(vtk, ntex);
        }
    }

    if (!SlotsEnsureCapacity(slot0 + count) || !RenderEnsureCapacity(r0 + count))
        return PBE_ERR_OUT_OF_MEMORY;

#define X(type, name) memset(M.name + slot0, 0, (size_t)count * sizeof(type));
    SPRITE_SOA(X)
#undef X
    memset(M.free_next + slot0, 0xFF, (size_t)count * sizeof(int32_t));
    memset(M.moving_pos + slot0, 0xFF, (size_t)count * sizeof(int32_t));

    if (g_sp.count == 0u) g_direct_base = first_id;
    g_direct = 1;

    SpriteWritePalette(slot0, count, rgba, ncolors, 1);

    {
        int32_t *ids = M.ids + slot0;
        int32_t *opos = M.order_pos + slot0;
        UINT32 *rord = g_sp.render_order + r0;
        float *x = M.x + slot0, *y = M.y + slot0;
        for (UINT32 i = 0; i < count; ++i) ids[i] = first_id + (int32_t)i;
        for (UINT32 i = 0; i < count; ++i) {
            x[i] = xy[2u * i]; y[i] = xy[2u * i + 1u];
            opos[i] = (int32_t)(r0 + i);
            rord[i] = slot0 + i;
        }
        memcpy(M.path_x + slot0, x, (size_t)count * sizeof(float));
        memcpy(M.path_y + slot0, y, (size_t)count * sizeof(float));
        memset(M.live + slot0, 1, (size_t)count);
        memset(M.uv1 + slot0, 0xFF, (size_t)count * sizeof(uint32_t));
    }

    if (nwh == 1u && ntex == 1u) {
        M.w[slot0] = single_rw; M.h[slot0] = single_rh; M.tex_id[slot0] = tids[0];
        M.normal_tex_id[slot0] = PBE_SPRITE_NORMAL_NONE;
        SpriteRepeatPrefix(M.w + slot0, sizeof(float), count, 1u);
        SpriteRepeatPrefix(M.h + slot0, sizeof(float), count, 1u);
        SpriteRepeatPrefix(M.tex_id + slot0, sizeof(uint32_t), count, 1u);
        SpriteRepeatPrefix(M.normal_tex_id + slot0, sizeof(uint32_t), count, PBE_SPRITE_NORMAL_NONE);
        g_tex_meta[tids[0]].ref_count += count;
    } else {
        for (UINT32 i = 0; i < count; ++i) {
            float rw = 0.0f, rh = 0.0f;
            (void)ResolveSpriteDims(tids[tk], wh[2u * wk], wh[2u * wk + 1u], &rw, &rh);
            M.w[slot0 + i] = rw;
            M.h[slot0 + i] = rh;
            M.tex_id[slot0 + i] = tids[tk];
            M.normal_tex_id[slot0 + i] = PBE_SPRITE_NORMAL_NONE;
            ++g_tex_meta[tids[tk]].ref_count;
            BATCH_NEXT(wk, nwh);
            BATCH_NEXT(tk, ntex);
        }
    }

    g_sp.rgba8_valid = cache_stay;
    g_sp.used += count;
    g_sp.count += count;
    g_sp.render_used += count;
    g_sp.render_count += count;
    g_sp.render_order_identity = 1;
    g_sp.instance_full_dirty = 1;
    g_sp.order_full_dirty = 1;
    g_sp.render_pending = 1;
    *handled = 1;
    return PBE_OK;
}

static int SpriteBatchCoreCommon(const int32_t *ids, int32_t first_id, UINT32 count,
                                 const float *xy, const float *wh, UINT32 nwh,
                                 const wchar_t *const *paths, const int32_t *in_tids,
                                 UINT32 ntex, const float *rgba, UINT32 ncolors,
                                 uint8_t *created)
{
    size_t n2, nwh2, nrgba;
    UINT32 *tids = NULL;
    UINT32 wk = 0u, tk = 0u, ck = 0u;
    int applied = 0, rc = PBE_OK;

    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (created) memset(created, 0, (size_t)count);
    if (!ids) {
        int64_t last_id = (int64_t)first_id + (int64_t)count - 1;
        if (last_id > INT32_MAX || last_id < INT32_MIN) return PBE_ERR_INVALID_ARG;
    }
    if (!xy || !wh || !rgba || !ntex || (!paths && !in_tids) ||
        !CheckedMulSize((size_t)count, 2u, &n2) ||
        !BGroups(nwh, 2u, &nwh2) || !BGroups(ncolors, 4u, &nrgba) ||
        !BArrFinite(xy, n2) || !BArrBatchWh(wh, nwh2) || !BArrFinite(rgba, nrgba))
        return PBE_ERR_INVALID_ARG;
    if (paths) {
        for (UINT32 i = 0; i < ntex; ++i)
            if (!paths[i] || !paths[i][0]) return PBE_ERR_INVALID_ARG;
    } else {
        for (UINT32 i = 0; i < ntex; ++i)
            if (in_tids[i] < 0) return PBE_ERR_INVALID_ARG;
    }

    tids = (UINT32 *)malloc((size_t)ntex * sizeof(UINT32));
    if (!tids) return PBE_ERR_OUT_OF_MEMORY;

    SpriteLock();
    for (UINT32 i = 0; i < ntex; ++i) {
        if (paths) {
            int32_t tid = TexGetOrLoadLocked(paths[i], 1, 0);
            if (tid < 0) {
                for (UINT32 j = 0; j < i; ++j) TexRefRelease(tids[j]);
                LeaveCriticalSection(&g_sp.lock);
                free(tids);
                return tid;
            }
            tids[i] = (UINT32)tid;
            ++g_tex_meta[tid].ref_count;
        } else {
            UINT32 tid = (UINT32)in_tids[i];
            if (tid >= g_sp.tex_count || !g_sp.textures[tid].live) {
                LeaveCriticalSection(&g_sp.lock);
                free(tids);
                return PBE_ERR_NOT_FOUND;
            }
            tids[i] = tid;
        }
    }

    if (ids) {
        UINT32 run = 1u;
        while (run < count && (int64_t)ids[run] == (int64_t)ids[0] + (int64_t)run) ++run;
        if (run != count) goto generic;
        first_id = ids[0];
    }
    {
        int handled = 0;
        rc = SpriteBatchBulk(first_id, count, xy, wh, nwh, tids, ntex,
                             rgba, ncolors, &handled);
        if (rc != PBE_OK || handled) {
            if (rc == PBE_OK && handled && created)
                memset(created, 1, (size_t)count);
            if (paths)
                for (UINT32 i = 0; i < ntex; ++i) TexRefRelease(tids[i]);
            LeaveCriticalSection(&g_sp.lock);
            free(tids);
            if (rc != PBE_OK) return rc;
            Notify(PBE_NOTIFY_WAKE);
            return (int)count;
        }
    }

generic:
    if (count <= UINT32_C(0x3FFFFFFF) - g_sp.used &&
        (g_free_count >= count || SlotsEnsureCapacity(g_sp.used + count - g_free_count)))
        (void)RenderEnsureCapacity(g_sp.render_used + count);

    for (UINT32 i = 0; i < count; ++i) {
        const int32_t id = ids ? ids[i] : first_id + (int32_t)i;
        const float *c = rgba + (size_t)ck * 4u;
        if (HashFindSlot(id) == EMPTY_SLOT) {
            float rw, rh;
            if (!ResolveSpriteDims(tids[tk], wh[2u * wk], wh[2u * wk + 1u], &rw, &rh)) {
                rc = PBE_ERR_INVALID_ARG;
                break;
            }
            rc = SpriteCreateLocked(id, xy[2u * i], xy[2u * i + 1u], tids[tk],
                                    rw, rh, c[0], c[1], c[2], c[3]);
            if (rc == PBE_OK) {
                ++applied;
                if (created) created[i] = 1u;
            } else break;
        }
        BATCH_NEXT(wk, nwh);
        BATCH_NEXT(tk, ntex);
        BATCH_NEXT(ck, ncolors);
    }
    if (applied) g_sp.instance_full_dirty = 1;
    if (paths)
        for (UINT32 i = 0; i < ntex; ++i) TexRefRelease(tids[i]);
    LeaveCriticalSection(&g_sp.lock);
    free(tids);
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

int SpriteBatch(const int32_t *ids, UINT32 count, const float *xy,
                const float *wh, UINT32 nwh,
                const wchar_t *const *paths, UINT32 npaths,
                const float *rgba, UINT32 ncolors)
{
    BATCH_PROLOGUE(ids, count);
    return SpriteBatchCoreCommon(ids, 0, count, xy, wh, nwh, paths, NULL, npaths,
                                 rgba, ncolors, NULL);
}

int SpriteBatchRange(int32_t first_id, UINT32 count, const float *xy,
                     const float *wh, UINT32 nwh,
                     const wchar_t *const *paths, UINT32 npaths,
                     const float *rgba, UINT32 ncolors)
{
    return SpriteBatchCoreCommon(NULL, first_id, count, xy, wh, nwh, paths, NULL, npaths,
                                 rgba, ncolors, NULL);
}

int SpriteTexBatch(const int32_t *ids, UINT32 count, const float *xy,
                   const float *wh, UINT32 nwh,
                   const int32_t *tex_ids, UINT32 ntex,
                   const float *rgba, UINT32 ncolors)
{
    BATCH_PROLOGUE(ids, count);
    return SpriteBatchCoreCommon(ids, 0, count, xy, wh, nwh, NULL, tex_ids, ntex,
                                 rgba, ncolors, NULL);
}

/* Variante interna per i batch compositi: segnala esattamente quali ID sono
   stati creati da questa chiamata, cosi' il chiamante puo' fare rollback
   senza rimuovere elementi preesistenti o creati da un altro thread. */
int PbeSpriteTexBatchTrackedInternal(const int32_t *ids, UINT32 count, const float *xy,
                          const float *wh, UINT32 nwh,
                          const int32_t *tex_ids, UINT32 ntex,
                          const float *rgba, UINT32 ncolors,
                          uint8_t *created)
{
    if (!created) return PBE_ERR_INVALID_ARG;
    if (count) memset(created, 0, (size_t)count);
    BATCH_PROLOGUE(ids, count);
    return SpriteBatchCoreCommon(ids, 0, count, xy, wh, nwh, NULL, tex_ids, ntex,
                                 rgba, ncolors, created);
}

int SpriteTexBatchRange(int32_t first_id, UINT32 count, const float *xy,
                        const float *wh, UINT32 nwh,
                        const int32_t *tex_ids, UINT32 ntex,
                        const float *rgba, UINT32 ncolors)
{
    return SpriteBatchCoreCommon(NULL, first_id, count, xy, wh, nwh, NULL, tex_ids, ntex,
                                 rgba, ncolors, NULL);
}

int SpriteBatchRangeXYFast(int32_t first_id, UINT32 count,
                           const float *x, const float *y,
                           float w, float h, int32_t tex_id,
                           const float *rgba, UINT32 ncolors)
{
    UINT32 old_used, old_render_used;
    uint64_t required_scene, required_render;
    int cache_can_stay_valid;
    int64_t last_id;
    size_t bytes;
    float rw, rh;

    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    last_id = (int64_t)first_id + (int64_t)count - 1;
    if (count > INT32_MAX || last_id > INT32_MAX || last_id < INT32_MIN ||
        !x || !y || !rgba || !ncolors || ncolors > UINT32_MAX / 4u ||
        tex_id < 0 || !FiniteF(w) || !FiniteF(h))
        return PBE_ERR_INVALID_ARG;

    SpriteLock();
    if ((UINT32)tex_id >= g_sp.tex_count || !g_sp.textures[tex_id].live) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (!ResolveSpriteDims((UINT32)tex_id, w, h, &rw, &rh)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    if (!g_direct || g_free_top != EMPTY_SLOT ||
        g_sp.used != g_sp.count ||
        (!g_sp.render_order_identity && !g_sp.z_nonzero_count) ||
        g_sp.render_used != g_sp.used ||
        g_sp.render_count != g_sp.used ||
        (g_sp.count && (int64_t)first_id - g_direct_base != (int64_t)g_sp.used)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }

    old_used = g_sp.used;
    old_render_used = g_sp.render_used;
    cache_can_stay_valid = g_sp.rgba8_valid || old_used == 0u;
    required_scene = (uint64_t)old_used + count;
    required_render = (uint64_t)old_render_used + count;
    if (required_scene > UINT32_C(0x3FFFFFFF) ||
        required_render > UINT32_C(0x3FFFFFFF) ||
        !SlotsEnsureCapacity((UINT32)required_scene) ||
        !RenderEnsureCapacity((UINT32)required_render)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }

    if (!g_sp.count) g_direct_base = first_id;
#define X(type, name) memset(M.name + old_used, 0, (size_t)count * sizeof(type));
    SPRITE_SOA(X)
#undef X
    memset(M.free_next + old_used, 0xFF, (size_t)count * sizeof(int32_t));
    memset(M.moving_pos + old_used, 0xFF, (size_t)count * sizeof(int32_t));

    bytes = (size_t)count * sizeof(float);
    memcpy(M.x + old_used, x, bytes);
    memcpy(M.y + old_used, y, bytes);
    memcpy(M.path_x + old_used, x, bytes);
    memcpy(M.path_y + old_used, y, bytes);

    SpriteWritePalette(old_used, count, rgba, ncolors, 1);
    M.w[old_used] = rw; M.h[old_used] = rh; M.tex_id[old_used] = (UINT32)tex_id;
    M.normal_tex_id[old_used] = PBE_SPRITE_NORMAL_NONE;
    SpriteRepeatPrefix(M.w + old_used, sizeof(float), count, 1u);
    SpriteRepeatPrefix(M.h + old_used, sizeof(float), count, 1u);
    SpriteRepeatPrefix(M.tex_id + old_used, sizeof(uint32_t), count, 1u);
    SpriteRepeatPrefix(M.normal_tex_id + old_used, sizeof(uint32_t), count, PBE_SPRITE_NORMAL_NONE);
    memset(M.live + old_used, 1, (size_t)count);
    memset(M.uv1 + old_used, 0xFF, (size_t)count * sizeof(uint32_t));
    for (UINT32 i = 0; i < count; ++i)
        M.ids[old_used + i] = (int32_t)((int64_t)first_id + i);
    if (!g_sp.z_nonzero_count) {
        for (UINT32 i = 0; i < count; ++i) {
            UINT32 slot = old_used + i;
            M.order_pos[slot] = (int32_t)(old_render_used + i);
            g_sp.render_order[old_render_used + i] = slot;
        }
        g_sp.render_order_identity = 1;
    } else {
        for (UINT32 i = 0; i < count; ++i) {
            UINT32 slot = old_used + i;
            M.order_pos[slot] = (int32_t)(old_render_used + i);
            g_sp.render_order[old_render_used + i] = slot;
        }
        g_z_order_dirty = 1;
        g_sp.render_order_identity = 0;
    }

    g_tex_meta[tex_id].ref_count += count;
    g_sp.rgba8_valid = cache_can_stay_valid;
    g_sp.used = (UINT32)required_scene;
    g_sp.count += count;
    g_sp.render_used = (UINT32)required_render;
    g_sp.render_count += count;
    g_sp.instance_full_dirty = 1;
    g_sp.order_full_dirty = 1;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return (int)count;
}

static int SpriteRemoveBulk(int32_t first_id, UINT32 count, int *handled)
{
    int64_t s0, end;
    UINT32 removed = 0u, vis_removed = 0u;
    *handled = 0;
    if (!g_direct) return 0;
    s0 = (int64_t)first_id - g_direct_base;
    end = s0 + (int64_t)count;
    if (s0 < 0 || end > (int64_t)g_sp.used) return 0;

    for (UINT32 slot = (UINT32)s0; slot < (UINT32)end; ++slot) {
        UINT32 tid;
        int32_t pos;
        if (!M.live[slot]) continue;
        ++removed;
        if (slot < g_alpha_outline_capacity) AlphaOutlineFree(&g_alpha_outlines[slot]);
        if (M.z_index[slot] && g_sp.z_nonzero_count) --g_sp.z_nonzero_count;
        tid = M.tex_id[slot];
        TexRefRelease(tid);
        if (M.moving_pos[slot] >= 0) MovingRemove(slot);
        free(M.col_data[slot]);
        pos = M.order_pos[slot];
        if (pos >= 0 && (UINT32)pos < g_sp.render_used) {
            g_sp.render_order[pos] = INVALID_SLOT;
            ++vis_removed;
        }
        M.order_pos[slot] = EMPTY_SLOT;
        M.free_next[slot] = g_free_top;
        g_free_top = (int32_t)slot;
        ++g_free_count;
    }
    if (!removed) { *handled = 1; return 0; }

    {
        const size_t n = (size_t)count, o = (size_t)s0;
#define Z(col) memset(M.col + o, 0, n * sizeof(*M.col))
        Z(z_index); Z(tex_id); Z(flags); Z(uv0); Z(uv1);
        Z(col_data); Z(col_count); Z(col_index); Z(col_interval); Z(col_timer);
        Z(vx); Z(vy); Z(sw); Z(sh); Z(alpha_speed);
        Z(path_mode); Z(path_speed); Z(path_target_id); Z(path_mask);
        Z(anim); Z(live);
#undef Z
    }

    for (UINT32 w = (UINT32)s0 >> 6; w <= ((UINT32)end - 1u) >> 6; ++w) {
        const UINT32 lo = (UINT32)s0 > (w << 6) ? (UINT32)s0 - (w << 6) : 0u;
        const UINT32 hi = (UINT32)end - (w << 6) < 64u ? (UINT32)end - (w << 6) : 64u;
        const uint64_t mask = (hi - lo == 64u) ? ~UINT64_C(0)
                            : (((UINT64_C(1) << (hi - lo)) - 1u) << lo);
        const uint64_t hit = g_sp.dirty_bits[w] & mask;
        if (hit) {
            g_sp.dirty_count -= PopCount64(hit);
            g_sp.dirty_bits[w] &= ~mask;
            if (!g_sp.dirty_bits[w])
                g_sp.dirty_summary[w >> 6] &= ~(UINT64_C(1) << (w & 63u));
        }
    }

    g_sp.count -= removed;
    g_sp.render_count -= vis_removed;
    if (g_sp.count == 0u) {
        SpriteResetEmptyLocked();
    } else {
        g_sp.render_order_identity = 0;
        g_sp.order_full_dirty = 1;
        g_sp.render_pending = 1;
    }
    *handled = 1;
    return (int)removed;
}

int SpriteRemoveBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0;
    BATCH_PROLOGUE(ids, count);
    {
        UINT32 run = 1u;
        while (run < count && (int64_t)ids[run] == (int64_t)ids[0] + (int64_t)run) ++run;
        if (run == count) {
            int handled = 0;
            SpriteLock();
            applied = SpriteRemoveBulk(ids[0], count, &handled);
            LeaveCriticalSection(&g_sp.lock);
            if (handled) {
                if (applied) SpriteNotifyRemoved(ids, count);
                if (applied) { (void)Notify(PBE_NOTIFY_MOTION); Notify(PBE_NOTIFY_WAKE); }
                return applied;
            }
            applied = 0;
        }
    }
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        if (M.live[s] && M.ids[s] == ids[i]) { SlotRelease((UINT32)s); ++applied; }
    }
    LeaveCriticalSection(&g_sp.lock);
    if (applied) {
        SpriteNotifyRemoved(ids, count);
        (void)Notify(PBE_NOTIFY_MOTION);
        Notify(PBE_NOTIFY_WAKE);
    }
    return applied;
}

int SpriteExistsBatch(const int32_t *ids, UINT32 count, uint8_t *out)
{
    int found = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !out) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        out[i] = g_bslots[i] != EMPTY_SLOT;
        found += out[i];
    }
    LeaveCriticalSection(&g_sp.lock);
    return found;
}

int SpriteHitTestBatch(const int32_t *ids, UINT32 count,
                       const int32_t *pts, UINT32 npts, uint8_t *out)
{
    int hits = 0;
    UINT32 pk = 0u;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids || !pts || !npts || !out) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        int h = 0;
        if (s != EMPTY_SLOT && M.order_pos[s] >= 0)
            h = SpriteSlotHitTest((UINT32)s, (float)pts[2u * pk], (float)pts[2u * pk + 1u]);
        out[i] = (uint8_t)h;
        hits += h;
        BATCH_NEXT(pk, npts);
    }
    LeaveCriticalSection(&g_sp.lock);
    return hits;
}

/* ========================================================================= */
/* Cambi immagine / texture / UV / flag / geometria / colore                  */
/* ========================================================================= */
static int SpriteSwapTexBatchCore(const int32_t *ids, UINT32 count,
                                  const wchar_t *const *paths, const int32_t *in_tids,
                                  UINT32 ntex)
{
    UINT32 *tids;
    UINT32 k = 0u;
    int applied = 0, visual = 0;
    BATCH_PROLOGUE(ids, count);
    if (!ntex || (!paths && !in_tids)) return PBE_ERR_INVALID_ARG;
    if (paths) {
        for (UINT32 i = 0; i < ntex; ++i)
            if (!paths[i] || !paths[i][0]) return PBE_ERR_INVALID_ARG;
    } else {
        for (UINT32 i = 0; i < ntex; ++i)
            if (in_tids[i] < 0) return PBE_ERR_INVALID_ARG;
    }
    tids = (UINT32 *)malloc((size_t)ntex * sizeof(UINT32));
    if (!tids) return PBE_ERR_OUT_OF_MEMORY;

    SpriteLock();
    for (UINT32 i = 0; i < ntex; ++i) {
        if (paths) {
            int32_t tid = TexGetOrLoadLocked(paths[i], 1, 0);
            if (tid < 0) {
                for (UINT32 j = 0; j < i; ++j) TexRefRelease(tids[j]);
                LeaveCriticalSection(&g_sp.lock);
                free(tids);
                return tid;
            }
            tids[i] = (UINT32)tid;
        } else {
            UINT32 tid = (UINT32)in_tids[i];
            if (tid >= g_sp.tex_count || !g_sp.textures[tid].live) {
                for (UINT32 j = 0; j < i; ++j) TexRefRelease(tids[j]);
                LeaveCriticalSection(&g_sp.lock);
                free(tids);
                return PBE_ERR_NOT_FOUND;
            }
            tids[i] = tid;
        }
        ++g_tex_meta[tids[i]].ref_count;
    }
    if (!BatchSlots(ids, count)) {
        for (UINT32 i = 0; i < ntex; ++i) TexRefRelease(tids[i]);
        LeaveCriticalSection(&g_sp.lock); free(tids); return PBE_ERR_OUT_OF_MEMORY;
    }
    /* Preserve an attached normal map only when base dimensions stay equal. */
    k = 0u;
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT && M.normal_tex_id[s] != PBE_SPRITE_NORMAL_NONE &&
            (g_sp.textures[M.normal_tex_id[s]].width != g_sp.textures[tids[k]].width ||
             g_sp.textures[M.normal_tex_id[s]].height != g_sp.textures[tids[k]].height)) {
            for (UINT32 j = 0; j < ntex; ++j) TexRefRelease(tids[j]);
            LeaveCriticalSection(&g_sp.lock); free(tids); return PBE_ERR_INVALID_ARG;
        }
        BATCH_NEXT(k, ntex);
    }
    k = 0u;
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            if (M.tex_id[s] != tids[k]) {
                UINT32 old_tid = M.tex_id[s];
                ++g_tex_meta[tids[k]].ref_count;
                M.tex_id[s] = tids[k];
                TexRefRelease(old_tid);
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            ++applied;
        }
        BATCH_NEXT(k, ntex);
    }
    for (UINT32 i = 0; i < ntex; ++i) TexRefRelease(tids[i]);
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    free(tids);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteImageBatch(const int32_t *ids, UINT32 count,
                     const wchar_t *const *paths, UINT32 npaths)
{
    return SpriteSwapTexBatchCore(ids, count, paths, NULL, npaths);
}

int SpriteSetTexBatch(const int32_t *ids, UINT32 count,
                      const int32_t *tex_ids, UINT32 ntex)
{
    return SpriteSwapTexBatchCore(ids, count, NULL, tex_ids, ntex);
}

static int SpriteGeomBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                           const float *v, UINT32 nvalues, int size_group)
{
    float *f0, *f1;
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~0x03u)) return PBE_ERR_INVALID_ARG;
    if (!count) return 0;
    if (!ids || !v || !BGroups(nvalues, 2u, &n2) ||
        !(size_group ? BArrNonNegWh(v, n2) : BArrFinite(v, n2)))
        return PBE_ERR_INVALID_ARG;

    BATCH_LOCK_SLOTS(ids, count);
    f0 = size_group ? M.w : M.x;
    f1 = size_group ? M.h : M.y;
    if (mask == 0x03u) {
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            if (s != EMPTY_SLOT) {
                const float v0 = v[2u * k], v1 = v[2u * k + 1u];
                if (f0[s] != v0 || f1[s] != v1) {
                    f0[s] = v0; f1[s] = v1;
                    if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
                }
                ++applied;
            }
            BATCH_NEXT(k, nvalues);
        }
    } else {
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            if (s != EMPTY_SLOT) {
                int ch = 0;
                if ((mask & 0x01u) && f0[s] != v[2u * k])      { f0[s] = v[2u * k];      ch = 1; }
                if ((mask & 0x02u) && f1[s] != v[2u * k + 1u]) { f1[s] = v[2u * k + 1u]; ch = 1; }
                if (ch && M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
                ++applied;
            }
            BATCH_NEXT(k, nvalues);
        }
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                    const float *xy, UINT32 nvalues)
{
    return SpriteGeomBatch(ids, count, mask, xy, nvalues, 0);
}

int SpriteSizeBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                    const float *wh, UINT32 nvalues)
{
    return SpriteGeomBatch(ids, count, mask, wh, nvalues, 1);
}

int SpriteScaleBatch(const int32_t *ids, UINT32 count,
                     const float *sxy, UINT32 nsxy)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, visual = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!sxy || !BGroups(nsxy, 2u, &n2) || !BArrPositive(sxy, n2))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float ox = M.x[s], oy = M.y[s], ow = M.w[s], oh = M.h[s];
            const float nw = ow * sxy[2u * k], nh = oh * sxy[2u * k + 1u];
            if (!isfinite(nw) || nw < 0.0f || !isfinite(nh) || nh < 0.0f) {
                rc = PBE_ERR_INVALID_ARG;
                break;
            }
            const float nx = (ox + 0.5f * ow) - 0.5f * nw;
            const float ny = (oy + 0.5f * oh) - 0.5f * nh;
            if (nx != ox || ny != oy || nw != ow || nh != oh) {
                M.x[s] = nx; M.y[s] = ny;
                M.w[s] = nw; M.h[s] = nh;
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            ++applied;
        }
        BATCH_NEXT(k, nsxy);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return rc != PBE_OK ? rc : applied;
}

int SpriteColorBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                     const float *rgba, UINT32 nvalues)
{
    size_t n4;
    UINT32 k = 0u;
    int applied = 0, visual = 0, fade_cancelled = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(COLOR_R | COLOR_G | COLOR_B | COLOR_A))) return PBE_ERR_INVALID_ARG;
    BATCH_PROLOGUE(ids, count);
    if (!rgba || !BGroups(nvalues, 4u, &n4) || !BArrFinite(rgba, n4))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float *c = rgba + (size_t)k * 4u;
            int ch = 0;
            if (mask == (COLOR_R | COLOR_G | COLOR_B | COLOR_A)) {
                ch = M.r[s] != c[0] || M.g[s] != c[1] || M.b[s] != c[2] || M.a[s] != c[3];
                M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; M.a[s] = c[3];
            } else {
                if ((mask & COLOR_R) && M.r[s] != c[0]) { M.r[s] = c[0]; ch = 1; }
                if ((mask & COLOR_G) && M.g[s] != c[1]) { M.g[s] = c[1]; ch = 1; }
                if ((mask & COLOR_B) && M.b[s] != c[2]) { M.b[s] = c[2]; ch = 1; }
                if ((mask & COLOR_A) && M.a[s] != c[3]) { M.a[s] = c[3]; ch = 1; }
            }
            if ((mask & COLOR_A) && M.alpha_speed[s] != 0.0f) {
                M.alpha_speed[s] = 0.0f;
                (void)AnimSync((UINT32)s);
                fade_cancelled = 1;
            }
            if (ch) {
                M.rgba8[s] = SpritePackRGBA8(M.r[s], M.g[s], M.b[s], M.a[s]);
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteTransparencyBatch(const int32_t *ids, UINT32 count,
                            const float *alphas, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, visual = 0, motion_changed = 0;
    BATCH_PROLOGUE(ids, count);
    if (!alphas || !nvalues || !BArrAlpha(alphas, nvalues)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float a = alphas[k];
            if (M.a[s] != a) {
                M.a[s] = a;
                M.rgba8[s] = SpritePackRGBA8(M.r[s], M.g[s], M.b[s], a);
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            M.alpha_target[s] = a;
            if (M.alpha_speed[s] != 0.0f) {
                M.alpha_speed[s] = 0.0f;
                (void)AnimSync((UINT32)s);
                motion_changed = 1;
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (motion_changed) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteFlagsBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                     const uint32_t *flags, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, visual = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~SPRITE_FLAGS_MASK)) return PBE_ERR_INVALID_ARG;
    BATCH_PROLOGUE(ids, count);
    if (!flags || !nvalues) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < nvalues; ++i)
        if (flags[i] & ~SPRITE_FLAGS_MASK) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            uint32_t next = (M.flags[s] & ~mask) | (flags[k] & mask);
            if (next != M.flags[s]) {
                M.flags[s] = next;
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteUvBatch(const int32_t *ids, UINT32 count, const float *uv, UINT32 nvalues)
{
    size_t n4;
    UINT32 k = 0u;
    int applied = 0, visual = 0;
    BATCH_PROLOGUE(ids, count);
    if (!uv || !BGroups(nvalues, 4u, &n4)) return PBE_ERR_INVALID_ARG;
    for (size_t i = 0; i < n4; ++i)
        if (!(uv[i] >= 0.0f && uv[i] <= 1.0f)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float *u = uv + (size_t)k * 4u;
            uint32_t p0 = PackUVPair(u[0], u[1]);
            uint32_t p1 = PackUVPair(u[2], u[3]);
            if (M.uv0[s] != p0 || M.uv1[s] != p1) {
                M.uv0[s] = p0; M.uv1[s] = p1;
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteCropBatch(const int32_t *ids, UINT32 count, const float *xywh, UINT32 nvalues)
{
    size_t n4;
    UINT32 k = 0u;
    int applied = 0, visual = 0;
    BATCH_PROLOGUE(ids, count);
    if (!xywh || !BGroups(nvalues, 4u, &n4) || !BArrFinite(xywh, n4))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    /* Valida tutto il gruppo prima di scrivere: niente modifiche parziali su errore. */
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float *r = xywh + (size_t)k * 4u;
            UINT32 tid = M.tex_id[s];
            if (tid >= g_sp.tex_count || !g_sp.textures[tid].live) {
                LeaveCriticalSection(&g_sp.lock);
                return PBE_ERR_INVALID_ARG;
            }
            if (r[2] != PBE_SPRITE_AUTO_SIZE && r[3] != PBE_SPRITE_AUTO_SIZE) {
                float tw = (float)g_sp.textures[tid].width;
                float th = (float)g_sp.textures[tid].height;
                if (!(r[0] >= 0.0f && r[1] >= 0.0f && r[2] > 0.0f && r[3] > 0.0f &&
                      r[0] + r[2] <= tw + 0.001f && r[1] + r[3] <= th + 0.001f)) {
                    LeaveCriticalSection(&g_sp.lock);
                    return PBE_ERR_INVALID_ARG;
                }
            }
        }
        BATCH_NEXT(k, nvalues);
    }
    k = 0u;
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float *r = xywh + (size_t)k * 4u;
            UINT32 tid = M.tex_id[s];
            float tw = (float)g_sp.textures[tid].width;
            float th = (float)g_sp.textures[tid].height;
            uint32_t p0, p1;
            if (r[2] == PBE_SPRITE_AUTO_SIZE || r[3] == PBE_SPRITE_AUTO_SIZE) {
                p0 = 0u; p1 = SPRITE_UV_FULL;
            } else {
                p0 = PackUVPair(r[0] / tw, r[1] / th);
                p1 = PackUVPair((r[0] + r[2]) / tw, (r[1] + r[3]) / th);
            }
            if (M.uv0[s] != p0 || M.uv1[s] != p1) {
                M.uv0[s] = p0; M.uv1[s] = p1;
                if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

/* ========================================================================= */
/* Record dati per frame (stessa famiglia e firma canonica di Rect/Text)       */
/* ========================================================================= */
static int SpriteDataValidate(const float *data, UINT32 count, UINT32 mask)
{
    for (UINT32 i = 0; i < count; ++i) {
        const float *v = data + (size_t)i * 8u;
        if ((mask & PBE_DATA_POSITION) && (!isfinite(v[0]) || !isfinite(v[1]))) return 0;
        if ((mask & PBE_DATA_SIZE) && (!(v[2] >= 0.0f) || !(v[3] >= 0.0f) ||
                                       !isfinite(v[2]) || !isfinite(v[3]))) return 0;
        if ((mask & PBE_DATA_COLOR) &&
            (!isfinite(v[4]) || !isfinite(v[5]) || !isfinite(v[6]) || !isfinite(v[7])))
            return 0;
    }
    return 1;
}

static int64_t SpriteRangeFirstSlot(int32_t first_id, UINT32 count)
{
    int64_t first_slot, end;
    if (!g_direct) return PBE_ERR_INVALID_ARG;
    first_slot = (int64_t)first_id - g_direct_base;
    end = first_slot + (int64_t)count;
    if (first_slot < 0 || end < first_slot || end > (int64_t)g_sp.used)
        return PBE_ERR_INVALID_ARG;
    return first_slot;
}

static int SpriteDataApply(const int32_t *ids, int32_t first_id, UINT32 count,
                           UINT32 mask, const float *data, int range_mode)
{
    const int trusted = (mask & PBE_DATA_TRUSTED) != 0u;
    int applied = 0, visual = 0, fade_cancelled = 0, full_overwrite = 0;
    int64_t first_slot = 0;
    mask &= ~PBE_DATA_TRUSTED;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!data || !mask || (mask & ~PBE_DATA_ALL) || (!range_mode && !ids))
        return PBE_ERR_INVALID_ARG;
    if (!trusted && !SpriteDataValidate(data, count, mask)) return PBE_ERR_INVALID_ARG;

    SpriteLock();
    if (range_mode) {
        first_slot = SpriteRangeFirstSlot(first_id, count);
        if (first_slot < 0) {
            LeaveCriticalSection(&g_sp.lock);
            return (int)first_slot;
        }
        full_overwrite = first_slot == 0 && count == g_sp.used && count == g_sp.count;
    } else if (!BatchSlots(ids, count)) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (mask & PBE_DATA_COLOR) g_sp.rgba8_valid = 0;

    for (UINT32 i = 0; i < count; ++i) {
        const int32_t s = range_mode ? (int32_t)(first_slot + (int64_t)i) : g_bslots[i];
        const float *v = data + (size_t)i * 8u;
        int ch = 0;
        if (s == EMPTY_SLOT || !M.live[s]) continue;
        if (mask & PBE_DATA_POSITION) {
            if (trusted || M.x[s] != v[0] || M.y[s] != v[1]) {
                M.x[s] = v[0]; M.y[s] = v[1]; ch = 1;
            }
        }
        if (mask & PBE_DATA_SIZE) {
            if (trusted || M.w[s] != v[2] || M.h[s] != v[3]) {
                M.w[s] = v[2]; M.h[s] = v[3]; ch = 1;
            }
        }
        if (mask & PBE_DATA_COLOR) {
            if (trusted || M.r[s] != v[4] || M.g[s] != v[5] || M.b[s] != v[6] || M.a[s] != v[7]) {
                M.r[s] = v[4]; M.g[s] = v[5]; M.b[s] = v[6]; M.a[s] = v[7]; ch = 1;
            }
            if (M.alpha_speed[s] != 0.0f) {
                M.alpha_speed[s] = 0.0f;
                (void)AnimSync((UINT32)s);
                fade_cancelled = 1;
            }
        }
        if (ch && M.order_pos[s] >= 0) {
            if (!full_overwrite) DirtyMark((UINT32)s);
            visual = 1;
        }
        ++applied;
    }
    if (full_overwrite && visual) g_sp.instance_full_dirty = 1;
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteDataBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *data)
{
    return SpriteDataApply(ids, 0, count, mask, data, 0);
}

int SpriteDataBatchRange(int32_t first_id, UINT32 count, UINT32 mask, const float *data)
{
    return SpriteDataApply(NULL, first_id, count, mask, data, 1);
}

int SpriteDataBatchRangeSoA(int32_t first_id, UINT32 count, UINT32 mask,
                            const float *xy, UINT32 nxy,
                            const float *wh, UINT32 nwh,
                            const float *rgba, UINT32 nrgba)
{
    const int trusted = (mask & PBE_DATA_TRUSTED) != 0u;
    const int use_xy = (mask & PBE_DATA_POSITION) != 0u;
    const int use_wh = (mask & PBE_DATA_SIZE) != 0u;
    const int use_rgba = (mask & PBE_DATA_COLOR) != 0u;
    int applied = 0, visual = 0, fade_cancelled = 0, full_overwrite, dense_visible;
    UINT32 xk = 0u, wk = 0u, ck = 0u;
    int64_t first_slot;
    size_t n;
    mask &= ~PBE_DATA_TRUSTED;

    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!mask || (mask & ~PBE_DATA_ALL) ||
        (use_xy && (!xy || !nxy)) ||
        (use_wh && (!wh || !nwh)) ||
        (use_rgba && (!rgba || !nrgba)))
        return PBE_ERR_INVALID_ARG;
    if (!trusted) {
        if (use_xy && (!BGroups(nxy, 2u, &n) || !BArrFinite(xy, n))) return PBE_ERR_INVALID_ARG;
        if (use_wh && (!BGroups(nwh, 2u, &n) || !BArrNonNegWh(wh, n))) return PBE_ERR_INVALID_ARG;
        if (use_rgba && (!BGroups(nrgba, 4u, &n) || !BArrFinite(rgba, n))) return PBE_ERR_INVALID_ARG;
    }

    SpriteLock();
    first_slot = SpriteRangeFirstSlot(first_id, count);
    if (first_slot < 0) {
        LeaveCriticalSection(&g_sp.lock);
        return (int)first_slot;
    }
    full_overwrite = first_slot == 0 && count == g_sp.used && count == g_sp.count;
    dense_visible = trusted && full_overwrite && g_sp.render_order_identity &&
                    g_sp.render_count == g_sp.used && g_sp.moving_count == 0u;
    if (use_rgba) g_sp.rgba8_valid = 0;

    if (dense_visible && mask == (PBE_DATA_POSITION | PBE_DATA_COLOR) && nxy >= count) {
        const float *p = xy;
        if (nrgba >= count) {
            const float *c = rgba;
            for (UINT32 i = 0; i < count; ++i, p += 2u, c += 4u) {
                UINT32 s = (UINT32)first_slot + i;
                M.x[s] = p[0]; M.y[s] = p[1];
                M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; M.a[s] = c[3];
            }
        } else if (nrgba == 1u) {
            const float cr = rgba[0], cg = rgba[1], cb = rgba[2], ca = rgba[3];
            for (UINT32 i = 0; i < count; ++i, p += 2u) {
                UINT32 s = (UINT32)first_slot + i;
                M.x[s] = p[0]; M.y[s] = p[1];
                M.r[s] = cr; M.g[s] = cg; M.b[s] = cb; M.a[s] = ca;
            }
        } else {
            const float *c = rgba, *c_end = rgba + (size_t)nrgba * 4u;
            for (UINT32 i = 0; i < count; ++i, p += 2u) {
                UINT32 s = (UINT32)first_slot + i;
                M.x[s] = p[0]; M.y[s] = p[1];
                M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; M.a[s] = c[3];
                c += 4u; if (c == c_end) c = rgba;
            }
        }
        applied = (int)count;
        visual = 1;
    } else {
        for (UINT32 i = 0; i < count; ++i) {
            const int32_t s = (int32_t)(first_slot + (int64_t)i);
            int ch = 0;
            if (M.live[s]) {
                if (use_xy) {
                    const float *p = xy + (size_t)xk * 2u;
                    if (trusted || M.x[s] != p[0] || M.y[s] != p[1]) {
                        M.x[s] = p[0]; M.y[s] = p[1]; ch = 1;
                    }
                }
                if (use_wh) {
                    const float *z = wh + (size_t)wk * 2u;
                    if (trusted || M.w[s] != z[0] || M.h[s] != z[1]) {
                        M.w[s] = z[0]; M.h[s] = z[1]; ch = 1;
                    }
                }
                if (use_rgba) {
                    const float *c = rgba + (size_t)ck * 4u;
                    if (trusted || M.r[s] != c[0] || M.g[s] != c[1] || M.b[s] != c[2] || M.a[s] != c[3]) {
                        M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; M.a[s] = c[3]; ch = 1;
                    }
                    if (M.alpha_speed[s] != 0.0f) {
                        M.alpha_speed[s] = 0.0f;
                        (void)AnimSync((UINT32)s);
                        fade_cancelled = 1;
                    }
                }
                if (ch && M.order_pos[s] >= 0) {
                    if (!full_overwrite) DirtyMark((UINT32)s);
                    visual = 1;
                }
                ++applied;
            }
            if (use_xy) BATCH_NEXT(xk, nxy);
            if (use_wh) BATCH_NEXT(wk, nwh);
            if (use_rgba) BATCH_NEXT(ck, nrgba);
        }
    }
    if (full_overwrite && visual) g_sp.instance_full_dirty = 1;
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (visual) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int SpriteDataBatchRangeXYFast(int32_t first_id, UINT32 count,
                               const float *x, const float *y,
                               const float *rgba, UINT32 nrgba)
{
    int64_t first_slot, end_slot;
    size_t bytes;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !x || !y || !rgba || !nrgba || nrgba > UINT32_MAX / 4u)
        return PBE_ERR_INVALID_ARG;

    SpriteLock();
    if (!g_direct || g_sp.moving_count ||
        InterlockedCompareExchange(&g_col_active, 0, 0) ||
        g_sp.used != g_sp.count || g_sp.render_count != g_sp.used ||
        g_sp.render_used != g_sp.used || !g_sp.render_order_identity) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    first_slot = (int64_t)first_id - g_direct_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot != 0 || count != g_sp.used || end_slot != (int64_t)g_sp.used) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }

    bytes = (size_t)count * sizeof(float);
    memcpy(M.x, x, bytes);
    memcpy(M.y, y, bytes);
    SpriteWritePalette(0u, count, rgba, nrgba, 0);
    g_sp.rgba8_valid = 1;
    g_sp.instance_full_dirty = 1;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return (int)count;
}

/* Corsia MAX zero-copy verso la scena: X[], Y[] e RGBA8[] restano del chiamante. */
int SpriteBorrowRangeXYC(int32_t first_id, UINT32 count,
                         const float *x, const float *y, const uint32_t *rgba8)
{
    int64_t first_slot, end_slot;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (count > INT32_MAX || !x || !y || !rgba8) return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&g_sp.lock);
    if (!g_direct || g_sp.moving_count ||
        InterlockedCompareExchange(&g_col_active, 0, 0) ||
        g_sp.used != g_sp.count || g_sp.render_count != g_sp.used ||
        g_sp.render_used != g_sp.used || !g_sp.render_order_identity) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    first_slot = (int64_t)first_id - g_direct_base;
    end_slot = first_slot + (int64_t)count;
    if (first_slot != 0 || count != g_sp.used || end_slot != (int64_t)g_sp.used) {
        LeaveCriticalSection(&g_sp.lock);
        return PBE_ERR_INVALID_ARG;
    }
    g_sp.borrow_x = x;
    g_sp.borrow_y = y;
    g_sp.borrow_rgba8 = rgba8;
    g_sp.borrow_active = 1;
    g_sp.instance_full_dirty = 1;
    g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
    (void)Notify(PBE_NOTIFY_WAKE);
    return (int)count;
}

/* ========================================================================= */
/* Animazioni batch                                                           */
/* ========================================================================= */
int SpriteTransparencyToBatch(const int32_t *ids, UINT32 count,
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
            const float old_target = M.alpha_target[s], old_speed = M.alpha_speed[s];
            M.alpha_target[s] = alpha;
            M.alpha_speed[s] = M.a[s] == alpha ? 0.0f : speed;
            if (!AnimSync((UINT32)s)) {
                M.alpha_target[s] = old_target; M.alpha_speed[s] = old_speed;
                rc = PBE_ERR_OUT_OF_MEMORY; break;
            }
            if (M.alpha_speed[s] != old_speed || old_target != alpha) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_sp.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_ALPHA, render, applied);
}

int SpriteMovingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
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
            const float ovx = M.vx[s], ovy = M.vy[s];
            const float base_vx = M.path_mode[s] == PATH_NONE ? ovx : 0.0f;
            const float base_vy = M.path_mode[s] == PATH_NONE ? ovy : 0.0f;
            float nvx, nvy;
            M.path_mode[s] = PATH_NONE;
            M.path_speed[s] = 0.0f; M.path_target_id[s] = 0; M.path_mask[s] = 0u;
            if (mask == MOVE_X_ONLY)      { nvx = speed; nvy = 0.0f; }
            else if (mask == MOVE_Y_ONLY) { nvx = 0.0f;  nvy = speed; }
            else {
                nvx = (mask & MOVE_X) ? speed : base_vx;
                nvy = (mask & MOVE_Y) ? speed : base_vy;
            }
            M.vx[s] = nvx; M.vy[s] = nvy;
            if (!AnimSync((UINT32)s)) {
                M.vx[s] = ovx; M.vy[s] = ovy; rc = PBE_ERR_OUT_OF_MEMORY; break;
            }
            if ((nvx != ovx || nvy != ovy) && (nvx != 0.0f || nvy != 0.0f)) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_sp.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_MOVE | ANIM_PATH, render, applied);
}

int SpriteStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    int applied = 0, changed_any = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(MOVE_X | MOVE_Y))) return PBE_ERR_INVALID_ARG;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        if (mask & MOVE_X) { changed_any |= M.vx[s] != 0.0f; M.vx[s] = 0.0f; }
        if (mask & MOVE_Y) { changed_any |= M.vy[s] != 0.0f; M.vy[s] = 0.0f; }
        if (M.path_mode[s] != PATH_NONE) {
            UINT32 before = M.path_mask[s];
            if (mask & MOVE_X) M.path_mask[s] &= ~(MOVE_X | MOVE_X_ONLY);
            if (mask & MOVE_Y) M.path_mask[s] &= ~(MOVE_Y | MOVE_Y_ONLY);
            if (M.path_mask[s] != before) changed_any = 1;
            if (!(M.path_mask[s] & (MOVE_X | MOVE_Y | MOVE_X_ONLY | MOVE_Y_ONLY))) {
                M.path_mode[s] = PATH_NONE; M.path_speed[s] = 0.0f; M.path_target_id[s] = 0;
            }
        }
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int SpriteMovingStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    return SpriteStopBatch(ids, count, mask);
}

static int SpritePathBatch(const int32_t *ids, UINT32 count,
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
            int32_t ts = HashFindSlot(targets[tk]);
            if (ts != EMPTY_SLOT) {
                M.path_mode[s] = mode;
                M.path_target_id[s] = mode == PATH_FOLLOW ? targets[tk] : 0;
                M.path_x[s] = M.x[ts];
                M.path_y[s] = M.y[ts];
                M.path_speed[s] = speeds[sk];
                M.path_mask[s] = mask;
                M.vx[s] = M.vy[s] = 0.0f;
                if (!AnimSync((UINT32)s)) {
                    PathAbort((UINT32)s); rc = PBE_ERR_OUT_OF_MEMORY; break;
                }
                ++applied;
            }
        }
        BATCH_NEXT(tk, ntargets); BATCH_NEXT(sk, nspeeds);
    }
    LeaveCriticalSection(&g_sp.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_PATH, 1, applied);
}

int SpriteGoToBatch(const int32_t *ids, UINT32 count,
                    const int32_t *targets, UINT32 ntargets, UINT32 mask,
                    const float *speeds, UINT32 nspeeds)
{
    return SpritePathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_GOTO);
}

int SpriteFollowBatch(const int32_t *ids, UINT32 count,
                      const int32_t *targets, UINT32 ntargets, UINT32 mask,
                      const float *speeds, UINT32 nspeeds)
{
    return SpritePathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_FOLLOW);
}

int SpritePathStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, changed_any = 0;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        changed_any |= M.path_mode[s] != PATH_NONE || M.vx[s] != 0.0f || M.vy[s] != 0.0f;
        M.path_mode[s] = PATH_NONE; M.path_target_id[s] = 0;
        M.path_speed[s] = 0.0f; M.path_mask[s] = 0u;
        M.vx[s] = M.vy[s] = 0.0f;
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int SpriteRandomMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                          const float *speeds, UINT32 nvalues)
{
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
            float vx, vy;
            RandomDirVel(RandomNext(), ax, ay, only, speeds[k], &vx, &vy);
            M.path_mode[s] = PATH_NONE; M.path_target_id[s] = 0;
            M.path_speed[s] = 0.0f; M.path_mask[s] = 0u;
            M.vx[s] = vx; M.vy[s] = vy;
            if (!AnimSync((UINT32)s)) {
                M.vx[s] = M.vy[s] = 0.0f; rc = PBE_ERR_OUT_OF_MEMORY; break;
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_sp.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_MOVE | ANIM_PATH, 1, applied);
}

int SpriteSizingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                      const float *swsh, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    BATCH_PROLOGUE(ids, count);
    if (!swsh || !BGroups(nvalues, 2u, &n2) || !BArrFinite(swsh, n2))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float osw = M.sw[s], osh = M.sh[s];
            const float nsw = (mask & SIZE_W) ? swsh[2u * k] : osw;
            const float nsh = (mask & SIZE_H) ? swsh[2u * k + 1u] : osh;
            M.sw[s] = nsw; M.sh[s] = nsh;
            if (!AnimSync((UINT32)s)) {
                M.sw[s] = osw; M.sh[s] = osh; rc = PBE_ERR_OUT_OF_MEMORY; break;
            }
            if ((nsw != osw || nsh != osh) && (nsw != 0.0f || nsh != 0.0f)) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_sp.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_SIZE, render, applied);
}

int SpriteSizingStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    int applied = 0, changed_any = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!mask || (mask & ~(SIZE_W | SIZE_H))) return PBE_ERR_INVALID_ARG;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        if (mask & SIZE_W) { changed_any |= M.sw[s] != 0.0f; M.sw[s] = 0.0f; }
        if (mask & SIZE_H) { changed_any |= M.sh[s] != 0.0f; M.sh[s] = 0.0f; }
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int SpriteColoringBatch(const int32_t *ids, UINT32 count,
                        const float *intervals, UINT32 nintervals,
                        const float *colors, UINT32 ncolors, UINT32 flags)
{
    size_t n4, bytes;
    UINT32 ik = 0u, ck = 0u;
    int applied = 0, visual = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (flags & ~PBE_BATCH_STAGGER) return PBE_ERR_INVALID_ARG;
    if (!intervals || !nintervals || !colors || !BGroups(ncolors, 4u, &n4) ||
        !BArrPositive(intervals, nintervals) || !BArrFinite(colors, n4) ||
        !CheckedMulSize(n4, sizeof(float), &bytes))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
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
            ColoringClear((UINT32)s);
            M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; M.a[s] = c[3];
            M.rgba8[s] = SpritePackRGBA8(c[0], c[1], c[2], c[3]);
            if (M.order_pos[s] >= 0) { DirtyMark((UINT32)s); visual = 1; }
            if (copy) {
                M.col_data[s] = copy; M.col_count[s] = ncolors;
                M.col_index[s] = start; M.col_interval[s] = intervals[ik];
            }
            if (!AnimSync((UINT32)s)) {
                ColoringClear((UINT32)s); rc = PBE_ERR_OUT_OF_MEMORY; break;
            }
            ++applied;
        }
        BATCH_NEXT(ik, nintervals); BATCH_NEXT(ck, ncolors);
    }
    if (visual) g_sp.render_pending = 1;
    LeaveCriticalSection(&g_sp.lock);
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

int SpriteColoringStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, was_any = 0;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        was_any |= M.col_data[s] != NULL;
        ColoringClear((UINT32)s);
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_sp.lock);
    if (was_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}
