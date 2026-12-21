/*
 * pbe_text_batch.inc - versioni BATCH di tutte le funzioni Text.
 * Incluso alla fine di pbe_text.c: stessa unita' di compilazione, quindi
 * stessa scena, stessa hash, stessi helper. Nessun nuovo file da compilare.
 *
 * Perche' un batch e' piu' veloce di N chiamate singole
 * -----------------------------------------------------
 *  - UNA chiamata ctypes e UN lock per tutto il gruppo (invece di N);
 *  - gli ID sono risolti in slot in un primo passaggio, con prefetch della
 *    hash, e poi applicati in un secondo passaggio che e' un ciclo stretto
 *    sugli array SoA (nessuna chiamata, nessuna allocazione per elemento);
 *  - UNA sola notifica al renderer alla fine (WAKE / MOTION / RENDER);
 *  - tutti i valori sono validati PRIMA di toccare la scena: un valore non
 *    valido rifiuta l'intero batch e non cambia nulla.
 *
 * Contratto comune
 * ----------------
 *  - ids e' un array int32_t[count]. Gli array di valori sono piatti.
 *  - Regola del riciclo: l'elemento i usa il gruppo di valori (i % nvalues).
 *      nvalues == 1      -> lo stesso valore a tutti (broadcast);
 *      nvalues == count  -> un valore per elemento;
 *      1 < nvalues < count -> i valori si ripetono (es. 30 colori su 1000
 *                             testi: l'elemento i prende il colore i % 30).
 *  - Ritorno: >= 0 = numero di elementi applicati; < 0 = codice PBE_ERR_*
 *    (errore globale: nulla e' stato modificato, salvo PBE_ERR_OUT_OF_MEMORY
 *    e PBE_ERR_TIMER che possono arrivare a lavoro parzialmente fatto).
 *    Un ID inesistente (o duplicato, nei batch di creazione) viene saltato e
 *    non e' contato: se il ritorno e' minore di count, qualcosa e' stato
 *    saltato (TextExistsBatch dice quali).
 *  - count == 0 e' valido e ritorna 0.
 */

#define PBE_BATCH_STAGGER 0x01u   /* Coloring: ogni elemento parte da un colore diverso */
#define BATCH_PREFETCH    8u      /* quanti ID in anticipo si precarica la hash */

static int32_t *g_bslots;          /* scratch: slot risolti (protetto dal lock) */
static UINT32 g_bslots_cap;

static void BatchSlotsFree(void)
{
    free(g_bslots);
    g_bslots = NULL;
    g_bslots_cap = 0u;
}

/* Con il lock acquisito: slot[i] = slot dell'ID i, oppure EMPTY_SLOT. */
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
    if (g_direct) {                          /* id -> slot con una sottrazione */
        for (UINT32 i = 0; i < count; ++i) {
            int64_t slot = (int64_t)ids[i] - g_direct_base;
            g_bslots[i] = (slot >= 0 && (uint64_t)slot < g_t.used && M.live[slot])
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

/* Verifiche sugli array di valori (una volta sola, prima del lock). */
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
static int BArrSize(const float *v, size_t n)
{
    for (size_t i = 0; i < n; ++i) if (!(isfinite(v[i]) && v[i] >= 0.0f)) return 0;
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
static void BatchCancel(UINT32 slot, UINT32 what)
{
    if (what & ANIM_PATH)  PathAbort(slot);
    if (what & ANIM_MOVE)  { M.vx[slot] = M.vy[slot] = 0.0f; }
    if (what & ANIM_SIZE)  M.ssz[slot] = 0.0f;
    if (what & ANIM_ALPHA) M.alpha_speed[slot] = 0.0f;
    if (what & ANIM_COLOR) ColoringClear(slot);
    (void)AnimSync(slot);
}

/* Dopo il batch, fuori dal lock: una sola notifica di movimento. */
static int BatchMotionDone(const int32_t *ids, UINT32 count, UINT32 what,
                           int render, int applied)
{
    if (applied <= 0) return applied;
    if (!Notify(PBE_NOTIFY_MOTION)) {
        EnterCriticalSection(&g_t.lock);
        if (BatchSlots(ids, count))
            for (UINT32 i = 0; i < count; ++i)
                if (g_bslots[i] != EMPTY_SLOT) BatchCancel((UINT32)g_bslots[i], what);
        LeaveCriticalSection(&g_t.lock);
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
    EnterCriticalSection(&g_t.lock);                       \
    if (!BatchSlots((ids), (count))) {                     \
        LeaveCriticalSection(&g_t.lock);                   \
        return PBE_ERR_OUT_OF_MEMORY;                      \
    }

#define BATCH_NEXT(k, n) do { if (++(k) == (n)) (k) = 0u; } while (0)

/* ========================================================================= */
/* Creazione / rimozione / esistenza / contenuto                              */
/* ========================================================================= */

/* ------------------------------------------------------------------------- */
/* Corsia di massa per ID consecutivi nuovi (TextBatchRange)                  */
/* ------------------------------------------------------------------------- */
/* Equivalente di RectBatchRange: stesso risultato di count TextCreateLocked,
   senza lavoro per elemento che non serve:
     - layout UNA volta per ogni coppia (testo, font) distinta, poi copia dei
       quad nel pool (niente ricerca glifi ne' chiamata DirectWrite per testo);
     - un solo riservo del pool e un solo riservo degli slot;
     - colonne SoA azzerate in blocco e scritte in un unico ciclo;
     - nessun inserimento nell'hash (la mappa diretta resta valida);
     - un solo flag di record sporchi invece di un bit per testo.
   Applicabile solo se: nessuno slot libero (gli slot nuovi sono contigui) e gli
   ID proseguono la mappa diretta (o la scena e' vuota). Altrimenti *handled = 0
   senza aver modificato nulla e il chiamante usa il percorso generale.
   Con il lock acquisito e font_ids gia' risolti. */
typedef struct TextTpl {
    PbeTextGlyph *g;       /* quad del layout (slot da assegnare per testo) */
    UINT32 n;              /* numero di quad                                */
    UINT32 len;            /* lunghezza della stringa in wchar_t            */
    int built;
} TextTpl;

#define TEXT_BULK_MAX_COMBOS 65536u

static void TextTplFree(TextTpl *tpl, size_t combos)
{
    if (!tpl) return;
    for (size_t i = 0; i < combos; ++i) free(tpl[i].g);
    free(tpl);
}

static int TextBatchBulk(int32_t first_id, UINT32 count, const float *xy,
                         const wchar_t *const *texts, UINT32 ntexts,
                         const int32_t *font_ids, UINT32 nfonts,
                         const float *sizes, UINT32 nsizes,
                         const float *rgba, UINT32 ncolors, int *handled)
{
    const UINT32 slot0 = g_t.used;
    size_t combos;
    TextTpl *tpl;
    wchar_t **shared;
    uint32_t *uses;
    uint64_t total = 0;
    UINT32 base, tk = 0u, fk = 0u, sk = 0u, ck = 0u;
    *handled = 0;

    if (g_free_top != EMPTY_SLOT || count > UINT32_C(0x40000000) - slot0) return PBE_OK;
    if (g_t.count != 0u &&
        !(g_direct && (int64_t)first_id - (int64_t)slot0 == g_direct_base)) return PBE_OK;
    if (!CheckedMulSize((size_t)ntexts, (size_t)nfonts, &combos) ||
        combos > TEXT_BULK_MAX_COMBOS) return PBE_OK;
    tpl = (TextTpl *)calloc(combos, sizeof(TextTpl));
    if (!tpl) return PBE_ERR_OUT_OF_MEMORY;

    /* 1) layout per coppia distinta + totale dei quad (nessuna modifica alla scena) */
    for (UINT32 i = 0; i < count; ++i) {
        TextTpl *t = &tpl[(size_t)tk * nfonts + fk];
        if (!t->built) {
            UINT32 n = 0;
            const size_t len = wcslen(texts[tk]);
            if (!LayoutBuildText(texts[tk], (UINT32)len, (UINT32)font_ids[fk], 0u, &n) ||
                g_atlas_exhausted) {
                TextTplFree(tpl, combos);       /* atlas pieno o errore: percorso generale */
                return PBE_OK;
            }
            if (n) {
                t->g = (PbeTextGlyph *)malloc((size_t)n * sizeof(PbeTextGlyph));
                if (!t->g) { TextTplFree(tpl, combos); return PBE_ERR_OUT_OF_MEMORY; }
                memcpy(t->g, g_lay, (size_t)n * sizeof(PbeTextGlyph));
            }
            t->n = n; t->len = (UINT32)len; t->built = 1;
        }
        total += t->n;
        BATCH_NEXT(tk, ntexts); BATCH_NEXT(fk, nfonts);
    }
    if (total > UINT32_C(0x3FFFFFFF)) { TextTplFree(tpl, combos); return PBE_OK; }

    /* 2) riservi: render_order, slot e pool dei glifi (possono ricompattare, mai fallire dopo) */
    if (g_t.render_used > g_t.render_count) TextRenderCompactOrder();
    if (count > UINT32_C(0x40000000) - g_t.render_used ||
        !TextRenderEnsure(g_t.render_used + count) ||
        !SlotsEnsureCapacity(slot0 + count) || !PoolReserve((UINT32)total)) {
        TextTplFree(tpl, combos);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    base = g_t.glyph_used;

    /* 3) UNA stringa condivisa per ogni testo distinto del batch (non una copia per
          testo): niente malloc per elemento. La scena non e' ancora toccata: un
          errore le libera. Il conteggio dei riferimenti si imposta dopo il riempimento. */
    shared = (wchar_t **)calloc((size_t)ntexts, sizeof(wchar_t *));
    uses = (uint32_t *)calloc((size_t)ntexts, sizeof(uint32_t));
    if (!shared || !uses) { free(shared); free(uses); TextTplFree(tpl, combos); return PBE_ERR_OUT_OF_MEMORY; }
    tk = 0u; fk = 0u;
    for (UINT32 i = 0; i < count; ++i) {
        if (!shared[tk]) {
            shared[tk] = StrNew(texts[tk], tpl[(size_t)tk * nfonts + fk].len);
            if (!shared[tk]) {
                for (UINT32 j = 0; j < ntexts; ++j) StrRelease(shared[j]);
                free(shared); free(uses);
                TextTplFree(tpl, combos);
                return PBE_ERR_OUT_OF_MEMORY;
            }
        }
        ++uses[tk];
        BATCH_NEXT(tk, ntexts); BATCH_NEXT(fk, nfonts);
    }
    for (UINT32 j = 0; j < ntexts; ++j)              /* un riferimento per testo che la usa */
        if (shared[j]) StrSetRefs(shared[j], uses[j]);

    /* 4) colonne SoA: azzeramento in blocco (copre ogni campo, anche futuro),
          poi i soli valori non nulli. Da qui in avanti nulla puo' fallire. */
#define X(type, name) memset(M.name + slot0, 0, (size_t)count * sizeof(type));
    TEXT_SOA(X)
#undef X
    memset(M.free_next + slot0, 0xFF, (size_t)count * sizeof(int32_t));
    memset(M.moving_pos + slot0, 0xFF, (size_t)count * sizeof(int32_t));
    /* Una colonna (o due) per volta: tutti gli array SoA hanno la stessa dimensione
       e quindi lo stesso allineamento modulo 4 KB; scrivere 17 stream insieme
       provoca conflitti nella cache L1. Cicli corti sono anche vettorizzabili. */
    {
        int32_t *ids = M.ids + slot0;
        float *x = M.x + slot0, *y = M.y + slot0;
        for (UINT32 i = 0; i < count; ++i) ids[i] = first_id + (int32_t)i;
        for (UINT32 i = 0; i < count; ++i) { x[i] = xy[2u * i]; y[i] = xy[2u * i + 1u]; }
        memcpy(M.path_x + slot0, x, (size_t)count * sizeof(float));
        memcpy(M.path_y + slot0, y, (size_t)count * sizeof(float));
        memset(M.live + slot0, 1, (size_t)count);
    }
    {
        float *sz = M.size + slot0;
        if (nsizes == 1u) { const float v = sizes[0]; for (UINT32 i = 0; i < count; ++i) sz[i] = v; }
        else for (UINT32 i = 0; i < count; ++i) { sz[i] = sizes[sk]; BATCH_NEXT(sk, nsizes); }
    }
    {
        float *r = M.r + slot0, *g = M.g + slot0, *b = M.b + slot0, *a = M.a + slot0;
        if (ncolors == 1u) {
            const float c0 = rgba[0], c1 = rgba[1], c2 = rgba[2], c3 = rgba[3];
            for (UINT32 i = 0; i < count; ++i) { r[i] = c0; g[i] = c1; b[i] = c2; a[i] = c3; }
        } else {
            for (UINT32 i = 0; i < count; ++i) {
                const float *c = rgba + (size_t)ck * 4u;
                r[i] = c[0]; g[i] = c[1]; b[i] = c[2]; a[i] = c[3];
                BATCH_NEXT(ck, ncolors);
            }
        }
        memcpy(M.alpha_target + slot0, a, (size_t)count * sizeof(float));
    }
    {
        wchar_t **str = M.str + slot0;
        uint32_t *slen = M.str_len + slot0, *font = M.font + slot0;
        uint32_t *gfirst = M.glyph_first + slot0, *gcount = M.glyph_count + slot0;
        uint32_t *gcap = M.glyph_cap + slot0;
        UINT32 first = base;
        tk = 0u; fk = 0u;
        for (UINT32 i = 0; i < count; ++i) {
            const TextTpl *t = &tpl[(size_t)tk * nfonts + fk];
            str[i] = shared[tk]; slen[i] = t->len; font[i] = (uint32_t)font_ids[fk];
            gfirst[i] = first; gcount[i] = t->n; gcap[i] = t->n;
            first += t->n;
            BATCH_NEXT(tk, ntexts); BATCH_NEXT(fk, nfonts);
        }
    }
    {   /* quad dei glifi: un solo stream, copia dal modello e assegna lo slot */
        PbeTextGlyph *dst = g_t.glyphs + base;
        tk = 0u; fk = 0u;
        for (UINT32 i = 0; i < count; ++i) {
            const TextTpl *t = &tpl[(size_t)tk * nfonts + fk];
            const UINT32 slot = slot0 + i;
            for (UINT32 j = 0; j < t->n; ++j) { dst[j] = t->g[j]; dst[j].slot = slot; }
            dst += t->n;
            BATCH_NEXT(tk, ntexts); BATCH_NEXT(fk, nfonts);
        }
    }
    free(shared); free(uses);

    /* 5) contabilita' della scena e render_order */
    {
        const UINT32 ord0 = g_t.render_used;
        UINT32 *ro = g_t.render_order + ord0;
        int32_t *op = M.order_pos + slot0;
        for (UINT32 i = 0; i < count; ++i) {
            ro[i] = slot0 + i;
            op[i] = (int32_t)(ord0 + i);
        }
        g_t.render_used += count;
        g_t.render_count += count;
        if (g_t.z_nonzero_count) g_z_order_dirty = 1;
    }
    if (g_t.count == 0u) {
        g_direct = 1;
        g_direct_base = (int64_t)first_id - (int64_t)slot0;
        g_hash_count = 0;
    }
    g_t.glyph_used += (UINT32)total;
    g_glyph_alive += (UINT32)total;
    GlyphDirty(base, base + (UINT32)total);
    g_t.used += count;
    g_t.count += count;
    g_t.record_full_dirty = 1;
    TextTplFree(tpl, combos);
    *handled = 1;
    return PBE_OK;
}

/* xy: 2 float per testo (count coppie). texts/fonts/sizes/rgba sono riciclati
   (ntexts, nfonts, nsizes, ncolors >= 1): "#" per tutti = ntexts 1. */
static int TextBatchCore(const int32_t *ids, int32_t first_id, UINT32 count,
                         const float *xy,
                         const wchar_t *const *texts, UINT32 ntexts,
                         const wchar_t *const *fonts, UINT32 nfonts,
                         const float *sizes, UINT32 nsizes,
                         const float *rgba, UINT32 ncolors)
{
    size_t n2, nrgba;
    int32_t *font_ids = NULL;
    UINT32 tk = 0u, fk = 0u, sk = 0u, ck = 0u;
    int applied = 0, rc = PBE_OK;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!ids) {                                   /* modalita' Range */
        int64_t last_id = (int64_t)first_id + (int64_t)count - 1;
        if (last_id > INT32_MAX || last_id < INT32_MIN) return PBE_ERR_INVALID_ARG;
    }
    if (!xy || !texts || !ntexts || !fonts || !sizes || !rgba || !nfonts ||
        !CheckedMulSize((size_t)count, 2u, &n2) || !BGroups(ncolors, 4u, &nrgba) ||
        !nsizes || !BArrFinite(xy, n2) || !BArrSize(sizes, nsizes) ||
        !BArrFinite(rgba, nrgba))
        return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < ntexts; ++i)
        if (!texts[i] || wcslen(texts[i]) > UINT32_C(0x3FFFFFFF)) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < nfonts; ++i) if (!fonts[i]) return PBE_ERR_INVALID_ARG;
    font_ids = (int32_t *)malloc((size_t)nfonts * sizeof(int32_t));
    if (!font_ids) return PBE_ERR_OUT_OF_MEMORY;

    EnterCriticalSection(&g_t.lock);
    if (!DwEnsure()) {
        LeaveCriticalSection(&g_t.lock);
        free(font_ids);
        return PBE_ERR_NOT_INITIALIZED;
    }
    for (UINT32 i = 0; i < nfonts; ++i)
        if ((font_ids[i] = FontGet(fonts[i])) < 0) {
            LeaveCriticalSection(&g_t.lock);
            free(font_ids);
            return PBE_ERR_NOT_INITIALIZED;
        }
    /* Range, oppure array di ID consecutivi crescenti: stessa corsia di massa. */
    if (ids) {
        UINT32 run = 1u;
        while (run < count && (int64_t)ids[run] == (int64_t)ids[0] + (int64_t)run) ++run;
        if (run != count) goto generic;           /* non consecutivi: percorso generale */
        first_id = ids[0];
    }
    {
        int handled = 0;
        rc = TextBatchBulk(first_id, count, xy, texts, ntexts, font_ids, nfonts,
                           sizes, nsizes, rgba, ncolors, &handled);
        if (rc != PBE_OK || handled) {
            LeaveCriticalSection(&g_t.lock);
            free(font_ids);
            if (rc != PBE_OK) return rc;
            Notify(PBE_NOTIFY_WAKE);
            return (int)count;
        }
    }
generic:
    for (UINT32 i = 0; i < count; ++i) {
        const float *c = rgba + (size_t)ck * 4u;
        const int32_t id = ids ? ids[i] : first_id + (int32_t)i;
        if (HashFindSlot(id) == EMPTY_SLOT) {
            rc = TextCreateLocked(id, xy[2u * i], xy[2u * i + 1u], texts[tk],
                                  wcslen(texts[tk]), font_ids[fk], sizes[sk],
                                  c[0], c[1], c[2], c[3]);
            if (rc == PBE_OK) ++applied;
            else break;                       /* memoria esaurita: si ferma */
        }
        BATCH_NEXT(tk, ntexts); BATCH_NEXT(fk, nfonts);
        BATCH_NEXT(sk, nsizes); BATCH_NEXT(ck, ncolors);
    }
    LeaveCriticalSection(&g_t.lock);
    free(font_ids);
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

int TextBatch(const int32_t *ids, UINT32 count, const float *xy,
              const wchar_t *const *texts, UINT32 ntexts,
              const wchar_t *const *fonts, UINT32 nfonts,
              const float *sizes, UINT32 nsizes,
              const float *rgba, UINT32 ncolors)
{
    BATCH_PROLOGUE(ids, count);
    return TextBatchCore(ids, 0, count, xy, texts, ntexts, fonts, nfonts,
                         sizes, nsizes, rgba, ncolors);
}

/* Crea un gruppo di ID contigui first_id .. first_id + count - 1 senza array
   di ID (come RectBatchRange). Stessa semantica di TextBatch. */
int TextBatchRange(int32_t first_id, UINT32 count, const float *xy,
                   const wchar_t *const *texts, UINT32 ntexts,
                   const wchar_t *const *fonts, UINT32 nfonts,
                   const float *sizes, UINT32 nsizes,
                   const float *rgba, UINT32 ncolors)
{
    return TextBatchCore(NULL, first_id, count, xy, texts, ntexts, fonts, nfonts,
                         sizes, nsizes, rgba, ncolors);
}

/* ------------------------------------------------------------------------- */
/* Corsia di rimozione di massa per ID consecutivi (come la creazione)        */
/* ------------------------------------------------------------------------- */
/* Stesso risultato di count SlotRelease, ma a blocchi:
     - liberazione di stringhe, colori e movimenti in un ciclo solo;
     - intervalli di glifi contigui cancellati con UNA scrittura (se la scena si
       svuota del tutto il pool riparte da zero, come PbeTextCompact);
     - colonne azzerate con memset, bit di sporco puliti a parole da 64;
     - lista libera costruita nello STESSO ordine di SlotRelease (gli slot
       riusati dopo sono identici a quelli del percorso per testo; gli slot gia'
       morti dell'intervallo sono gia' nella lista e si saltano).
   Applicabile con mappa diretta valida e intervallo di slot dentro la scena;
   altrimenti *handled = 0 e nulla e' stato modificato. Lock acquisito. */
/* Conteggio dei bit senza __builtin_popcountll: senza -mpopcnt GCC lo traduce in una
   chiamata a __popcountdi2 di libgcc_s_seh-1.dll, una DLL che non e' di sistema e che
   rende pbe_text.dll non caricabile se non e' nel PATH. */
static UINT32 PopCount64(uint64_t v)
{
    v = v - ((v >> 1) & UINT64_C(0x5555555555555555));
    v = (v & UINT64_C(0x3333333333333333)) + ((v >> 2) & UINT64_C(0x3333333333333333));
    v = (v + (v >> 4)) & UINT64_C(0x0F0F0F0F0F0F0F0F);
    return (UINT32)((v * UINT64_C(0x0101010101010101)) >> 56);
}

static int TextRemoveBulk(int32_t first_id, UINT32 count, int *handled)
{
    int64_t s0, end;
    UINT32 removed = 0u, run_first = 0u, run_len = 0u;
    uint64_t glyphs = 0u;
    *handled = 0;
    if (!g_direct) return 0;
    s0 = (int64_t)first_id - g_direct_base;
    end = s0 + (int64_t)count;
    if (s0 < 0 || end > (int64_t)g_t.used) return 0;

    /* 1) proprieta' per slot vivo: movimento, colori, stringhe, formati contatore,
          nascosti, z_index e render_order */
    for (UINT32 slot = (UINT32)s0; slot < (UINT32)end; ++slot) {
        int32_t render_pos;
        if (!M.live[slot]) continue;
        ++removed;
        glyphs += M.glyph_count[slot];
        if (M.hidden[slot]) TextHiddenForget(M.ids[slot]);
        if (M.z_index[slot] && g_t.z_nonzero_count) --g_t.z_nonzero_count;
        render_pos = M.order_pos[slot];
        if (render_pos >= 0 && (UINT32)render_pos < g_t.render_used) {
            g_t.render_order[render_pos] = INVALID_SLOT;
            if (g_t.render_count) --g_t.render_count;
        }
        if (M.moving_pos[slot] >= 0) MovingRemove(slot);
        free(M.col_data[slot]);
        StrRelease(M.str[slot]);
        free(M.counter_format[slot]);
        M.free_next[slot] = g_free_top;          /* stesso ordine di SlotRelease */
        g_free_top = (int32_t)slot;
        ++g_free_count;
    }
    if (!removed) { *handled = 1; return 0; }

    /* 2) glifi: un solo intervallo per ogni serie di slot adiacenti nel pool */
    if (removed == g_t.count) {
        g_t.render_used = g_t.render_count = 0u;
        g_t.z_nonzero_count = 0u;
    }
    if (removed == g_t.count && glyphs == g_glyph_alive) {
        g_t.glyph_used = 0;                    /* nessun testo vivo: il pool riparte vuoto */
        g_glyph_alive = 0;
        g_t.glyph_full_dirty = 1;
    } else {
        for (UINT32 slot = (UINT32)s0; slot < (UINT32)end; ++slot) {
            const UINT32 first = M.glyph_first[slot], cap = M.glyph_cap[slot];
            if (!M.live[slot] || !cap) continue;
            if (run_len && first == run_first + run_len) run_len += cap;
            else { PoolKill(run_first, run_len); run_first = first; run_len = cap; }
        }
        PoolKill(run_first, run_len);
        g_glyph_alive -= (UINT32)glyphs;
    }

    /* 3) colonne: stessi campi che SlotRelease azzera (id, posizione e colore restano) */
    {
        const size_t n = (size_t)count, o = (size_t)s0;
#define Z(col) memset(M.col + o, 0, n * sizeof(*M.col))
        Z(glyph_first); Z(glyph_count); Z(glyph_cap);
        Z(str); Z(str_len); Z(counter_format); Z(counter_value);
        Z(col_data); Z(col_count); Z(col_index); Z(col_interval); Z(col_timer);
        Z(vx); Z(vy); Z(ssz); Z(alpha_speed);
        Z(path_mode); Z(path_speed); Z(path_target_id); Z(path_mask);
        Z(z_index); Z(anim); Z(live); Z(hidden);
#undef Z
        memset(M.order_pos + o, 0xFF, n * sizeof(int32_t));
    }

    /* 4) bit di sporco dell'intervallo: a parole da 64, con il conteggio corretto */
    for (UINT32 w = (UINT32)s0 >> 6; w <= ((UINT32)end - 1u) >> 6; ++w) {
        const UINT32 lo = (UINT32)s0 > (w << 6) ? (UINT32)s0 - (w << 6) : 0u;
        const UINT32 hi = (UINT32)end - (w << 6) < 64u ? (UINT32)end - (w << 6) : 64u;
        const uint64_t mask = (hi - lo == 64u) ? ~UINT64_C(0)
                            : (((UINT64_C(1) << (hi - lo)) - 1u) << lo);
        const uint64_t hit = g_t.dirty_bits[w] & mask;
        if (hit) {
            g_t.dirty_count -= PopCount64(hit);
            g_t.dirty_bits[w] &= ~mask;
        }
    }

    g_atlas_saturated = 0;                       /* qualcosa si e' liberato */
    g_t.count -= removed;
    *handled = 1;
    return (int)removed;
}

int TextRemoveBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0;
    BATCH_PROLOGUE(ids, count);
    {   /* ID consecutivi crescenti: prova la corsia di massa */
        UINT32 run = 1u;
        while (run < count && (int64_t)ids[run] == (int64_t)ids[0] + (int64_t)run) ++run;
        if (run == count) {
            int handled = 0;
            EnterCriticalSection(&g_t.lock);
            applied = TextRemoveBulk(ids[0], count, &handled);
            LeaveCriticalSection(&g_t.lock);
            if (handled) {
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
        /* Un ID ripetuto nel batch: la seconda volta non e' piu' in hash. */
        if (M.live[s] && M.ids[s] == ids[i]) { SlotRelease((UINT32)s); ++applied; }
    }
    LeaveCriticalSection(&g_t.lock);
    if (applied) { (void)Notify(PBE_NOTIFY_MOTION); Notify(PBE_NOTIFY_WAKE); }
    return applied;
}

/* out[i] = 1 se l'ID i esiste, 0 altrimenti. Ritorna quanti esistono. */
int TextExistsBatch(const int32_t *ids, UINT32 count, uint8_t *out)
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
    LeaveCriticalSection(&g_t.lock);
    return found;
}

/* texts riciclati (ntexts >= 1): font, posizione, colore e animazioni restano. */
int TextContentBatch(const int32_t *ids, UINT32 count,
                     const wchar_t *const *texts, UINT32 ntexts)
{
    UINT32 k = 0u;
    int applied = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!texts || !ntexts) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < ntexts; ++i)
        if (!texts[i] || wcslen(texts[i]) > UINT32_C(0x3FFFFFFF)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            size_t len = wcslen(texts[k]);
            wchar_t *copy = StrNew(texts[k], len);
            wchar_t *old; uint32_t old_len;
            if (!copy) { rc = PBE_ERR_OUT_OF_MEMORY; break; }
            old = M.str[s]; old_len = M.str_len[s];
            M.str[s] = copy; M.str_len[s] = (uint32_t)len;
            if (!LayoutAndCommit((UINT32)s)) {
                M.str[s] = old; M.str_len[s] = old_len;
                StrRelease(copy);
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            free(M.counter_format[s]);
            M.counter_format[s] = NULL;
            M.counter_value[s] = 0;
            StrRelease(old);
            ++applied;
        }
        BATCH_NEXT(k, ntexts);
    }
    if (applied) g_atlas_saturated = 0;
    LeaveCriticalSection(&g_t.lock);
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

/* formats riciclati (nformats), valori iniziali int64 riciclati (nvalues). */
int TextCounterBatch(const int32_t *ids, UINT32 count,
                     const wchar_t *const *formats, UINT32 nformats,
                     const int64_t *values, UINT32 nvalues)
{
    UINT32 fk = 0u, vk = 0u;
    int applied = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!formats || !nformats || !values || !nvalues) return PBE_ERR_INVALID_ARG;
    for (UINT32 i = 0; i < nformats; ++i) {
        wchar_t *probe;
        uint32_t plen;
        int built;
        if (!formats[i] || wcslen(formats[i]) > UINT32_C(0x3FFFFFFF)) return PBE_ERR_INVALID_ARG;
        built = CounterFormatBuild(formats[i], 0, &probe, &plen);
        if (built < 0) return PBE_ERR_INVALID_ARG;
        if (!built) return PBE_ERR_OUT_OF_MEMORY;
        StrRelease(probe);
    }
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            wchar_t *text, *fcopy, *old_text, *old_format;
            uint32_t text_len, old_len;
            int64_t old_value;
            size_t flen = wcslen(formats[fk]);
            int built = CounterFormatBuild(formats[fk], values[vk], &text, &text_len);
            if (built <= 0) { rc = built < 0 ? PBE_ERR_INVALID_ARG : PBE_ERR_OUT_OF_MEMORY; break; }
            fcopy = (wchar_t *)malloc((flen + 1u) * sizeof(wchar_t));
            if (!fcopy) { StrRelease(text); rc = PBE_ERR_OUT_OF_MEMORY; break; }
            memcpy(fcopy, formats[fk], (flen + 1u) * sizeof(wchar_t));
            old_text = M.str[s]; old_len = M.str_len[s];
            old_format = M.counter_format[s]; old_value = M.counter_value[s];
            M.str[s] = text; M.str_len[s] = text_len;
            M.counter_format[s] = fcopy; M.counter_value[s] = values[vk];
            if (!LayoutAndCommit((UINT32)s)) {
                M.str[s] = old_text; M.str_len[s] = old_len;
                M.counter_format[s] = old_format; M.counter_value[s] = old_value;
                StrRelease(text); free(fcopy);
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            StrRelease(old_text); free(old_format);
            ++applied;
        }
        BATCH_NEXT(fk, nformats); BATCH_NEXT(vk, nvalues);
    }
    if (applied) g_atlas_saturated = 0;
    LeaveCriticalSection(&g_t.lock);
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

/* amounts int64 riciclati. Gli elementi che non sono contatori (o che
   andrebbero in overflow) vengono saltati. */
int TextCounterAddBatch(const int32_t *ids, UINT32 count,
                        const int64_t *amounts, UINT32 namounts)
{
    UINT32 k = 0u;
    int applied = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!amounts || !namounts) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        int64_t amount = amounts[k];
        if (s != EMPTY_SLOT && M.counter_format[s]) {
            if (amount == 0) {
                ++applied;
            } else if (!((amount > 0 && M.counter_value[s] > INT64_MAX - amount) ||
                         (amount < 0 && M.counter_value[s] < INT64_MIN - amount))) {
                int64_t next_value = M.counter_value[s] + amount;
                wchar_t *text, *old_text;
                uint32_t text_len, old_len;
                int built = CounterFormatBuild(M.counter_format[s], next_value, &text, &text_len);
                if (built <= 0) { rc = built < 0 ? PBE_ERR_INVALID_ARG : PBE_ERR_OUT_OF_MEMORY; break; }
                old_text = M.str[s]; old_len = M.str_len[s];
                M.str[s] = text; M.str_len[s] = text_len;
                if (!LayoutAndCommit((UINT32)s)) {
                    M.str[s] = old_text; M.str_len[s] = old_len;
                    StrRelease(text);
                    rc = PBE_ERR_OUT_OF_MEMORY;
                    break;
                }
                M.counter_value[s] = next_value;
                StrRelease(old_text);
                ++applied;
            }
        }
        BATCH_NEXT(k, namounts);
    }
    if (applied) g_atlas_saturated = 0;
    LeaveCriticalSection(&g_t.lock);
    if (applied) Notify(PBE_NOTIFY_WAKE);
    return rc == PBE_OK ? applied : rc;
}

/* ========================================================================= */
/* Modifiche immediate: posizione, colore, dimensione, alpha                  */
/* ========================================================================= */

/* xy: nvalues coppie (x, y). mask TEXT_MOVE_X / TEXT_MOVE_Y come TextMove. */
int TextMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                  const float *xy, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, changed_any = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (mask & ~(MOVE_X | MOVE_Y)) return PBE_ERR_INVALID_ARG;
    BATCH_PROLOGUE(ids, count);
    if (!xy || !BGroups(nvalues, 2u, &n2) || !BArrFinite(xy, n2))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    if (mask == (MOVE_X | MOVE_Y)) {                      /* percorso piu' comune */
        for (UINT32 i = 0; i < count; ++i) {
            int32_t s = g_bslots[i];
            if (s != EMPTY_SLOT) {
                const float x = xy[2u * k], y = xy[2u * k + 1u];
                if (M.x[s] != x || M.y[s] != y) {
                    M.x[s] = x; M.y[s] = y;
                    DirtyMark((UINT32)s);
                    changed_any = 1;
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
                if ((mask & MOVE_X) && M.x[s] != xy[2u * k])      { M.x[s] = xy[2u * k];      ch = 1; }
                if ((mask & MOVE_Y) && M.y[s] != xy[2u * k + 1u]) { M.y[s] = xy[2u * k + 1u]; ch = 1; }
                if (ch) { DirtyMark((UINT32)s); changed_any = 1; }
                ++applied;
            }
            BATCH_NEXT(k, nvalues);
        }
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

/* rgba: nvalues colori (4 float). mask TEXT_COLOR_R/G/B/A come TextColor.
   Con 30 colori e 1000 testi, il testo i prende il colore i % 30. */
int TextColorBatch(const int32_t *ids, UINT32 count, UINT32 mask,
                   const float *rgba, UINT32 nvalues)
{
    size_t n4;
    UINT32 k = 0u;
    int applied = 0, changed_any = 0, fade_cancelled = 0;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (mask & ~(COLOR_R | COLOR_G | COLOR_B | COLOR_A)) return PBE_ERR_INVALID_ARG;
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
                ch = M.r[s] != c[0] || M.g[s] != c[1] || M.b[s] != c[2];
                M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2];
                ch |= TextSetAlphaLocked((UINT32)s, c[3]);
            } else {
                if ((mask & COLOR_R) && M.r[s] != c[0]) { M.r[s] = c[0]; ch = 1; }
                if ((mask & COLOR_G) && M.g[s] != c[1]) { M.g[s] = c[1]; ch = 1; }
                if ((mask & COLOR_B) && M.b[s] != c[2]) { M.b[s] = c[2]; ch = 1; }
                if (mask & COLOR_A) ch |= TextSetAlphaLocked((UINT32)s, c[3]);
            }
            /* Un alpha esplicito sostituisce un fade in corso. */
            if ((mask & COLOR_A) && M.alpha_speed[s] != 0.0f) {
                M.alpha_speed[s] = 0.0f;
                (void)AnimSync((UINT32)s);
                fade_cancelled = 1;
            }
            if (ch) { DirtyMark((UINT32)s); changed_any = 1; }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

/* sizes: nvalues dimensioni del font in pixel. */
int TextSizeBatch(const int32_t *ids, UINT32 count,
                  const float *sizes, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, changed_any = 0;
    BATCH_PROLOGUE(ids, count);
    if (!sizes || !nvalues || !BArrSize(sizes, nvalues)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            if (M.size[s] != sizes[k]) {
                M.size[s] = sizes[k];
                DirtyMark((UINT32)s);
                changed_any = 1;
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

/* factors: nfactors moltiplicatori positivi e finiti per font_size. */
int TextScaleBatch(const int32_t *ids, UINT32 count,
                   const float *factors, UINT32 nfactors)
{
    UINT32 k = 0u;
    int applied = 0, changed_any = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!factors || !nfactors || !BArrPositive(factors, nfactors))
        return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            float ns = M.size[s] * factors[k];
            if (!isfinite(ns) || ns < 0.0f) {
                rc = PBE_ERR_INVALID_ARG;
                break;
            }
            if (M.size[s] != ns) {
                M.size[s] = ns;
                DirtyMark((UINT32)s);
                changed_any = 1;
            }
            ++applied;
        }
        BATCH_NEXT(k, nfactors);
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return rc != PBE_OK ? rc : applied;
}

/* alphas: nvalues valori in [0, 1]. */
int TextTransparencyBatch(const int32_t *ids, UINT32 count,
                          const float *alphas, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, changed_any = 0, motion_changed = 0;
    BATCH_PROLOGUE(ids, count);
    if (!alphas || !nvalues || !BArrAlpha(alphas, nvalues)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float a = alphas[k];
            if (TextSetAlphaLocked((UINT32)s, a)) { DirtyMark((UINT32)s); changed_any = 1; }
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
    LeaveCriticalSection(&g_t.lock);
    if (motion_changed) (void)Notify(PBE_NOTIFY_MOTION);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

/* ========================================================================= */
/* Record dati per frame: stessa famiglia di RectDataBatch*                   */
/* ========================================================================= */
/* Record di 8 float, identico al record GPU del testo:
   x, y, size, (riservato), r, g, b, a.
   mask = PBE_DATA_POSITION | PBE_DATA_SIZE | PBE_DATA_COLOR [| PBE_DATA_TRUSTED].
   Aggiorna testi gia' esistenti (non ne crea); ID inesistenti sono saltati.
   Con PBE_DATA_TRUSTED nessuna validazione e nessun confronto per elemento.
   Le versioni *Range usano la mappa diretta ID -> slot e richiedono ID contigui
   (altrimenti PBE_ERR_INVALID_ARG): per ID qualsiasi usare TextDataBatch. */
static int TextDataValidate(const float *data, UINT32 count, UINT32 mask)
{
    for (UINT32 i = 0; i < count; ++i) {
        const float *v = data + (size_t)i * 8u;
        if ((mask & PBE_DATA_POSITION) && (!isfinite(v[0]) || !isfinite(v[1]))) return 0;
        if ((mask & PBE_DATA_SIZE) && !(isfinite(v[2]) && v[2] >= 0.0f)) return 0;
        if ((mask & PBE_DATA_COLOR) &&
            (!isfinite(v[4]) || !isfinite(v[5]) || !isfinite(v[6]) || !isfinite(v[7])))
            return 0;
    }
    return 1;
}

/* Con il lock acquisito. Ritorna slot iniziale (>= 0) del range o un errore. */
static int64_t TextRangeFirstSlot(int32_t first_id, UINT32 count)
{
    int64_t first_slot, end;
    if (!g_direct) return PBE_ERR_INVALID_ARG;
    first_slot = (int64_t)first_id - g_direct_base;
    end = first_slot + (int64_t)count;
    if (first_slot < 0 || end < first_slot || end > (int64_t)g_t.used)
        return PBE_ERR_INVALID_ARG;
    return first_slot;
}

static int TextDataApply(const int32_t *ids, int32_t first_id, UINT32 count,
                         UINT32 mask, const float *data, int range_mode)
{
    const int trusted = (mask & PBE_DATA_TRUSTED) != 0u;
    int applied = 0, changed_any = 0, fade_cancelled = 0, full_overwrite = 0;
    int64_t first_slot = 0;
    mask &= ~PBE_DATA_TRUSTED;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!data || !mask || (mask & ~PBE_DATA_ALL) || (!range_mode && !ids))
        return PBE_ERR_INVALID_ARG;
    if (!trusted && !TextDataValidate(data, count, mask)) return PBE_ERR_INVALID_ARG;

    EnterCriticalSection(&g_t.lock);
    if (range_mode) {
        first_slot = TextRangeFirstSlot(first_id, count);
        if (first_slot < 0) {
            LeaveCriticalSection(&g_t.lock);
            return (int)first_slot;
        }
        full_overwrite = first_slot == 0 && count == g_t.used && count == g_t.count;
    } else if (!BatchSlots(ids, count)) {
        LeaveCriticalSection(&g_t.lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (UINT32 i = 0; i < count; ++i) {
        const int32_t s = range_mode ? (int32_t)(first_slot + (int64_t)i) : g_bslots[i];
        const float *v = data + (size_t)i * 8u;
        int ch = 0;
        if (s == EMPTY_SLOT || !M.live[s]) continue;
        if (mask & PBE_DATA_POSITION) {
            if (trusted || M.x[s] != v[0] || M.y[s] != v[1]) { M.x[s] = v[0]; M.y[s] = v[1]; ch = 1; }
        }
        if (mask & PBE_DATA_SIZE) {
            if (trusted || M.size[s] != v[2]) { M.size[s] = v[2]; ch = 1; }
        }
        if (mask & PBE_DATA_COLOR) {
            if (trusted || M.r[s] != v[4] || M.g[s] != v[5] || M.b[s] != v[6]) {
                M.r[s] = v[4]; M.g[s] = v[5]; M.b[s] = v[6]; ch = 1;
            }
            if (M.hidden[s]) {
                (void)TextSetAlphaLocked((UINT32)s, v[7]);
            } else if (trusted || M.a[s] != v[7]) {
                M.a[s] = v[7]; ch = 1;
            }
            if (M.alpha_speed[s] != 0.0f) {          /* alpha esplicito: annulla il fade */
                M.alpha_speed[s] = 0.0f;
                (void)AnimSync((UINT32)s);
                fade_cancelled = 1;
            }
        }
        if (ch) { if (!full_overwrite) DirtyMark((UINT32)s); changed_any = 1; }
        ++applied;
    }
    if (full_overwrite && changed_any) g_t.record_full_dirty = 1;   /* un solo upload pieno */
    LeaveCriticalSection(&g_t.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

int TextDataBatch(const int32_t *ids, UINT32 count, UINT32 mask, const float *data)
{
    return TextDataApply(ids, 0, count, mask, data, 0);
}

int TextDataBatchRange(int32_t first_id, UINT32 count, UINT32 mask, const float *data)
{
    return TextDataApply(NULL, first_id, count, mask, data, 1);
}

/* Range SoA: nessuna ricomposizione in record. xy[2*nxy], sizes[nsizes],
   rgba[4*nrgba]; ogni gruppo si ricicla (i % n) come negli altri batch. */
int TextDataBatchRangeSoA(int32_t first_id, UINT32 count, UINT32 mask,
                          const float *xy, UINT32 nxy,
                          const float *sizes, UINT32 nsizes,
                          const float *rgba, UINT32 nrgba)
{
    const int trusted = (mask & PBE_DATA_TRUSTED) != 0u;
    int applied = 0, changed_any = 0, fade_cancelled = 0, full_overwrite;
    UINT32 xk = 0u, sk = 0u, ck = 0u;
    int64_t first_slot;
    size_t n;
    mask &= ~PBE_DATA_TRUSTED;
    if (!IsAttached()) return PBE_ERR_NOT_INITIALIZED;
    if (!count) return 0;
    if (!mask || (mask & ~PBE_DATA_ALL) ||
        ((mask & PBE_DATA_POSITION) && (!xy || !nxy)) ||
        ((mask & PBE_DATA_SIZE) && (!sizes || !nsizes)) ||
        ((mask & PBE_DATA_COLOR) && (!rgba || !nrgba)))
        return PBE_ERR_INVALID_ARG;
    if (!trusted) {
        if ((mask & PBE_DATA_POSITION) && (!BGroups(nxy, 2u, &n) || !BArrFinite(xy, n)))
            return PBE_ERR_INVALID_ARG;
        if ((mask & PBE_DATA_SIZE) && !BArrSize(sizes, nsizes)) return PBE_ERR_INVALID_ARG;
        if ((mask & PBE_DATA_COLOR) && (!BGroups(nrgba, 4u, &n) || !BArrFinite(rgba, n)))
            return PBE_ERR_INVALID_ARG;
    }

    EnterCriticalSection(&g_t.lock);
    first_slot = TextRangeFirstSlot(first_id, count);
    if (first_slot < 0) {
        LeaveCriticalSection(&g_t.lock);
        return (int)first_slot;
    }
    full_overwrite = first_slot == 0 && count == g_t.used && count == g_t.count;
    for (UINT32 i = 0; i < count; ++i) {
        const int32_t s = (int32_t)(first_slot + (int64_t)i);
        int ch = 0;
        if (M.live[s]) {
            if (mask & PBE_DATA_POSITION) {
                const float *p = xy + (size_t)xk * 2u;
                if (trusted || M.x[s] != p[0] || M.y[s] != p[1]) { M.x[s] = p[0]; M.y[s] = p[1]; ch = 1; }
            }
            if (mask & PBE_DATA_SIZE) {
                if (trusted || M.size[s] != sizes[sk]) { M.size[s] = sizes[sk]; ch = 1; }
            }
            if (mask & PBE_DATA_COLOR) {
                const float *c = rgba + (size_t)ck * 4u;
                if (trusted || M.r[s] != c[0] || M.g[s] != c[1] || M.b[s] != c[2]) {
                    M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2]; ch = 1;
                }
                if (M.hidden[s]) {
                    (void)TextSetAlphaLocked((UINT32)s, c[3]);
                } else if (trusted || M.a[s] != c[3]) {
                    M.a[s] = c[3]; ch = 1;
                }
                if (M.alpha_speed[s] != 0.0f) {
                    M.alpha_speed[s] = 0.0f;
                    (void)AnimSync((UINT32)s);
                    fade_cancelled = 1;
                }
            }
            if (ch) { if (!full_overwrite) DirtyMark((UINT32)s); changed_any = 1; }
            ++applied;
        }
        if (mask & PBE_DATA_POSITION) BATCH_NEXT(xk, nxy);
        if (mask & PBE_DATA_SIZE)     BATCH_NEXT(sk, nsizes);
        if (mask & PBE_DATA_COLOR)    BATCH_NEXT(ck, nrgba);
    }
    if (full_overwrite && changed_any) g_t.record_full_dirty = 1;
    LeaveCriticalSection(&g_t.lock);
    if (fade_cancelled) (void)Notify(PBE_NOTIFY_MOTION);
    if (changed_any) Notify(PBE_NOTIFY_WAKE);
    return applied;
}

/* ========================================================================= */
/* Animazioni                                                                 */
/* ========================================================================= */

/* alpha_speed: nvalues coppie (alpha_finale, velocita'). */
int TextTransparencyToBatch(const int32_t *ids, UINT32 count,
                            const float *alpha_speed, UINT32 nvalues)
{
    size_t n2;
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!alpha_speed || !BGroups(nvalues, 2u, &n2))  return PBE_ERR_INVALID_ARG;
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
            const float cur_alpha = TextHiddenGetAlphaLocked(ids[i], (UINT32)s);
            M.alpha_target[s] = alpha;
            M.alpha_speed[s] = cur_alpha == alpha ? 0.0f : speed;
            if (!AnimSync((UINT32)s)) {
                M.alpha_target[s] = old_target; M.alpha_speed[s] = old_speed;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if (M.alpha_speed[s] != old_speed || old_target != alpha) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_ALPHA, render, applied);
}

/* speeds: nvalues velocita' (px/s). mask come TextMoving. */
int TextMovingBatch(const int32_t *ids, UINT32 count, UINT32 mask,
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
            M.path_mode[s] = PATH_NONE;           /* Moving prende il controllo */
            M.path_speed[s] = 0.0f; M.path_target_id[s] = 0; M.path_mask[s] = 0u;
            if (mask == MOVE_X_ONLY)      { nvx = speed; nvy = 0.0f; }
            else if (mask == MOVE_Y_ONLY) { nvx = 0.0f;  nvy = speed; }
            else {
                nvx = (mask & MOVE_X) ? speed : base_vx;
                nvy = (mask & MOVE_Y) ? speed : base_vy;
            }
            M.vx[s] = nvx; M.vy[s] = nvy;
            if (!AnimSync((UINT32)s)) {
                M.vx[s] = ovx; M.vy[s] = ovy;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if ((nvx != ovx || nvy != ovy) && (nvx != 0.0f || nvy != 0.0f)) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_MOVE | ANIM_PATH, render, applied);
}

/* Ferma solo gli assi selezionati (TEXT_MOVE_X / TEXT_MOVE_Y). */
int TextStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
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
                M.path_mode[s] = PATH_NONE;
                M.path_speed[s] = 0.0f;
                M.path_target_id[s] = 0;
            }
        }
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

int TextMovingStopBatch(const int32_t *ids, UINT32 count, UINT32 mask)
{
    return TextStopBatch(ids, count, mask);
}

/* GoTo / Follow: targets e speeds sono riciclati (ntargets, nspeeds >= 1).
   Un elemento che coincide con il proprio target, o con target inesistente,
   viene saltato. */
static int TextPathBatch(const int32_t *ids, UINT32 count,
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
                M.path_x[s] = M.x[ts];           /* GoTo: posizione fotografata */
                M.path_y[s] = M.y[ts];
                M.path_speed[s] = speeds[sk];
                M.path_mask[s] = mask;
                M.vx[s] = M.vy[s] = 0.0f;
                if (!AnimSync((UINT32)s)) {
                    PathAbort((UINT32)s);
                    rc = PBE_ERR_OUT_OF_MEMORY;
                    break;
                }
                ++applied;
            }
        }
        BATCH_NEXT(tk, ntargets); BATCH_NEXT(sk, nspeeds);
    }
    LeaveCriticalSection(&g_t.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_PATH, 1, applied);
}

int TextGoToBatch(const int32_t *ids, UINT32 count,
                  const int32_t *targets, UINT32 ntargets, UINT32 mask,
                  const float *speeds, UINT32 nspeeds)
{
    return TextPathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_GOTO);
}

int TextFollowBatch(const int32_t *ids, UINT32 count,
                    const int32_t *targets, UINT32 ntargets, UINT32 mask,
                    const float *speeds, UINT32 nspeeds)
{
    return TextPathBatch(ids, count, targets, ntargets, mask, speeds, nspeeds, PATH_FOLLOW);
}

int TextPathStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, changed_any = 0;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        changed_any |= M.path_mode[s] != PATH_NONE || M.vx[s] != 0.0f || M.vy[s] != 0.0f;
        M.path_mode[s] = PATH_NONE;
        M.path_target_id[s] = 0; M.path_speed[s] = 0.0f; M.path_mask[s] = 0u;
        M.vx[s] = M.vy[s] = 0.0f;
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

/* Ogni elemento sceglie una direzione propria (stesso generatore di
   TextRandomMove). speeds riciclate. */
int TextRandomMoveBatch(const int32_t *ids, UINT32 count, UINT32 mask,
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
            const uint32_t dir = RandomNext();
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
            M.path_mode[s] = PATH_NONE;
            M.path_target_id[s] = 0; M.path_speed[s] = 0.0f; M.path_mask[s] = 0u;
            M.vx[s] = vx; M.vy[s] = vy;
            if (!AnimSync((UINT32)s)) {
                M.vx[s] = M.vy[s] = 0.0f;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_MOVE | ANIM_PATH, 1, applied);
}

/* speeds: nvalues velocita' di ridimensionamento (pixel di font al secondo). */
int TextSizingBatch(const int32_t *ids, UINT32 count,
                    const float *speeds, UINT32 nvalues)
{
    UINT32 k = 0u;
    int applied = 0, render = 0, rc = PBE_OK;
    BATCH_PROLOGUE(ids, count);
    if (!speeds || !nvalues || !BArrFinite(speeds, nvalues)) return PBE_ERR_INVALID_ARG;
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s != EMPTY_SLOT) {
            const float old = M.ssz[s];
            M.ssz[s] = speeds[k];
            if (!AnimSync((UINT32)s)) {
                M.ssz[s] = old;
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            if (old != speeds[k] && speeds[k] != 0.0f) render = 1;
            ++applied;
        }
        BATCH_NEXT(k, nvalues);
    }
    LeaveCriticalSection(&g_t.lock);
    if (rc != PBE_OK) { if (applied) (void)Notify(PBE_NOTIFY_MOTION); return rc; }
    return BatchMotionDone(ids, count, ANIM_SIZE, render, applied);
}

int TextSizingStopBatch(const int32_t *ids, UINT32 count)
{
    int applied = 0, changed_any = 0;
    BATCH_PROLOGUE(ids, count);
    BATCH_LOCK_SLOTS(ids, count);
    for (UINT32 i = 0; i < count; ++i) {
        int32_t s = g_bslots[i];
        if (s == EMPTY_SLOT) continue;
        changed_any |= M.ssz[s] != 0.0f;
        M.ssz[s] = 0.0f;
        (void)AnimSync((UINT32)s);
        ++applied;
    }
    LeaveCriticalSection(&g_t.lock);
    if (changed_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}

/* Cambio colore ciclico per un gruppo. intervals riciclati (nintervals),
   colors = ncolors colori RGBA piatti, copiati una volta per testo.
   flags & PBE_BATCH_STAGGER: il testo i parte dal colore (i % ncolors),
   cosi' il gruppo non cambia colore tutto insieme; senza il flag parte tutto
   dal primo colore, come TextColoring. */
int TextColoringBatch(const int32_t *ids, UINT32 count,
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
            M.r[s] = c[0]; M.g[s] = c[1]; M.b[s] = c[2];
            (void)TextSetAlphaLocked((UINT32)s, c[3]);
            DirtyMark((UINT32)s);
            if (copy) {
                M.col_data[s] = copy;
                M.col_count[s] = ncolors;
                M.col_index[s] = start;
                M.col_interval[s] = intervals[ik];
            }
            if (!AnimSync((UINT32)s)) {
                ColoringClear((UINT32)s);
                rc = PBE_ERR_OUT_OF_MEMORY;
                break;
            }
            ++applied;
        }
        BATCH_NEXT(ik, nintervals); BATCH_NEXT(ck, ncolors);
    }
    LeaveCriticalSection(&g_t.lock);
    if (rc != PBE_OK) {
        if (applied) { (void)Notify(PBE_NOTIFY_MOTION); Notify(PBE_NOTIFY_WAKE); }
        return rc;
    }
    if (applied) {
        int done = BatchMotionDone(ids, count, ANIM_COLOR, 0, applied);
        if (done < 0) return done;
        Notify(PBE_NOTIFY_WAKE);
    }
    return applied;
}

int TextColoringStopBatch(const int32_t *ids, UINT32 count)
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
    LeaveCriticalSection(&g_t.lock);
    if (was_any) (void)Notify(PBE_NOTIFY_MOTION);
    return applied;
}
