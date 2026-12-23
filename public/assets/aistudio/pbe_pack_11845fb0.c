/*
 * pbe_pack.c - generatori nativi di "pacchetti" di dati per le API batch.
 *
 * Idea
 * ----
 * Le funzioni *Batch vogliono array piatti (ID, posizioni, colori...). Costruirli
 * in Python (liste, comprehension, colorsys, conversione) costa piu' del batch
 * stesso. Qui l'array lo riempie la DLL, in un ciclo stretto, senza passare da
 * Python per elemento.
 *
 * Filosofia (identica ai batch)
 * -----------------------------
 *  - Puntatore in, puntatore out: il chiamante possiede il buffer (in Python
 *    un array ctypes), la DLL lo riempie. Nessuna memoria nascosta, nessun
 *    handle da liberare, nessun lock, nessuno stato globale: ogni funzione e'
 *    pura e thread-safe, e il buffer si puo' rigenerare ogni frame senza
 *    allocare.
 *  - Layout identico a quello che le API batch si aspettano:
 *        ID / int32      -> int32_t[count]
 *        scalari         -> float[count]
 *        coppie (x, y)   -> float[2 * count]   interleaved
 *        colori          -> float[4 * count]   RGBA interleaved
 *  - La DLL esegue tutti i controlli. Ritorno: PBE_OK oppure PBE_ERR_INVALID_ARG
 *    (puntatore nullo, parametro non finito, overflow...); in caso di errore
 *    il buffer non e' modificato, tranne dove indicato. count == 0 e' valido.
 *  - I valori generati si possono combinare con la regola del riciclo dei
 *    batch: una palette da 30 colori non va espansa a 1000, il batch la cicla.
 *  - Gli angoli e le tinte si esprimono in GIRI (1.0 = giro completo), come
 *    colorsys.hsv_to_rgb: niente gradi/radianti da convertire.
 *
 * Il file e' C puro e portabile (nessuna API Windows): si compila e si testa
 * ovunque. Build: vedi Cfiles/build_all.sh.
 */
#include <float.h>
#include <math.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#if defined(_WIN32)
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#include <malloc.h>
#endif
#if defined(__i386__) || defined(__x86_64__)
#include <immintrin.h>
#endif

/* Stessi valori di pbe_scene.h (questo modulo non dipende dalla scena). */
#define PBE_OK                0
#define PBE_ERR_OUT_OF_MEMORY (-4)
#define PBE_ERR_INVALID_ARG (-5)
static uint64_t g_pack_limit_count;

#define PBE_PI_D 3.14159265358979323846

static int FiniteD(double v) { return isfinite(v) && fabs(v) <= (double)FLT_MAX; }
static inline int PackCountAllowed(uint32_t c) { return !g_pack_limit_count || (uint64_t)c <= g_pack_limit_count; }

/* ------------------------------------------------------------------------- */
/* Generatore casuale: PCG32. seed != 0 -> sequenza riproducibile.            */
/* seed == 0 -> seme preso dall'orologio e dall'indirizzo dello stack.        */
/* ------------------------------------------------------------------------- */
typedef struct { uint64_t state; } Rng;

static void RngInit(Rng *r, uint32_t seed)
{
    if (!seed) {
        seed = (uint32_t)time(NULL) * 2654435761u ^ (uint32_t)clock() ^
               (uint32_t)(uintptr_t)r;
        if (!seed) seed = 1u;
    }
    r->state = (uint64_t)seed * 6364136223846793005ULL + 1442695040888963407ULL;
}

static uint32_t RngNext(Rng *r)
{
    const uint64_t old = r->state;
    uint32_t xorshifted, rot;
    r->state = old * 6364136223846793005ULL + 1442695040888963407ULL;
    xorshifted = (uint32_t)(((old >> 18u) ^ old) >> 27u);
    rot = (uint32_t)(old >> 59u);
    return (xorshifted >> rot) | (xorshifted << ((0u - rot) & 31u));
}

/* Float uniforme in [0, 1). */
static float RngFloat(Rng *r)
{
    return (float)(RngNext(r) >> 8) * (1.0f / 16777216.0f);
}

/* ========================================================================= */
/* ID e interi                                                                */
/* ========================================================================= */

/* out[i] = first + i * step. Fallisce se l'ultimo valore esce da int32. */
int PackIdRange(int32_t *out, uint32_t count, int32_t first, int32_t step)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    int64_t last;
    if (!count) return PBE_OK;
    if (!out) return PBE_ERR_INVALID_ARG;
    last = (int64_t)first + (int64_t)step * (int64_t)(count - 1u);
    if (last < INT32_MIN || last > INT32_MAX) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i)
        out[i] = (int32_t)((uint32_t)first + i * (uint32_t)step);
    return PBE_OK;
}

/* out[i] = first + i * step, a 64 bit (valori iniziali / incrementi dei counter). */
int PackI64Range(int64_t *out, uint32_t count, int64_t first, int64_t step)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    int64_t span, last;
    if (!count) return PBE_OK;
    if (!out) return PBE_ERR_INVALID_ARG;
    if (__builtin_mul_overflow(step, (int64_t)(count - 1u), &span) ||
        __builtin_add_overflow(first, span, &last))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i)
        out[i] = (int64_t)((uint64_t)first + (uint64_t)i * (uint64_t)step);
    return PBE_OK;
}

/* Mescola gli ID sul posto (Fisher-Yates). seed != 0 -> riproducibile. */
int PackIdShuffle(int32_t *ids, uint32_t count, uint32_t seed)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    Rng rng;
    if (count < 2u) return (count && !ids) ? PBE_ERR_INVALID_ARG : PBE_OK;
    if (!ids) return PBE_ERR_INVALID_ARG;
    RngInit(&rng, seed);
    for (uint32_t i = count - 1u; i > 0u; --i) {
        const uint32_t j = (uint32_t)(((uint64_t)RngNext(&rng) * (uint64_t)(i + 1u)) >> 32);
        const int32_t t = ids[i];
        ids[i] = ids[j];
        ids[j] = t;
    }
    return PBE_OK;
}

/* out[i] = (int32_t)in[i], troncando verso zero come int() di Python. Serve
   per i punti di HitTest ricavati da un pacchetto float. Valori non finiti o
   fuori da int32 -> PBE_ERR_INVALID_ARG e out non modificato. */
int PackToInt32(int32_t *out, const float *in, uint32_t n)
{
    if (!PackCountAllowed(n)) return PBE_ERR_OUT_OF_MEMORY;
    if (!n) return PBE_OK;
    if (!out || !in) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < n; ++i)
        if (!(in[i] >= -2147483520.0f && in[i] <= 2147483520.0f)) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < n; ++i) out[i] = (int32_t)in[i];
    return PBE_OK;
}

/* ========================================================================= */
/* Copia ciclica generica                                                     */
/* ========================================================================= */

/* Riempie out con `count` elementi da elem_size byte, ripetendo ciclicamente
   gli nsrc elementi di src (elemento i = src[i % nsrc]: la stessa regola del
   riciclo dei batch). Vale per qualunque tipo: ID, float, colori (elem_size =
   16), int64, puntatori a stringa. La copia raddoppia la zona gia' scritta,
   quindi usa memcpy grandi invece di count copie piccole. out e src non
   devono sovrapporsi. */
int PackTile(void *out, uint32_t count, const void *src, uint32_t nsrc,
             uint32_t elem_size)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    size_t es = elem_size, total, period, filled, first;
    uint8_t *o = (uint8_t *)out;
    if (!count) return PBE_OK;
    if (!out || !src || !nsrc || !elem_size) return PBE_ERR_INVALID_ARG;
    if (__builtin_mul_overflow((size_t)count, es, &total) ||
        __builtin_mul_overflow((size_t)nsrc, es, &period))
        return PBE_ERR_INVALID_ARG;
    {
        const uint8_t *in = (const uint8_t *)src;
        if (((uintptr_t)o <= (uintptr_t)in && (uintptr_t)in - (uintptr_t)o < total) ||
            ((uintptr_t)in < (uintptr_t)o && (uintptr_t)o - (uintptr_t)in < period))
            return PBE_ERR_INVALID_ARG;                  /* buffer sovrapposti */
    }
    first = nsrc < count ? (size_t)nsrc : (size_t)count;
    memcpy(o, src, first * es);
    filled = first * es;
    while (filled < total) {                             /* filled e' multiplo del periodo */
        const size_t n = filled < total - filled ? filled : total - filled;
        memcpy(o + filled, o, n);
        filled += n;
    }
    return PBE_OK;
}

/* MAX per memoria write-combined (es. upload heap D3D12): stessa sequenza di
   PackTile, ma NON rilegge mai il buffer di destinazione. Costruisce un blocco
   periodico piccolo in cache/stack e lo riversa in scritture sequenziali.
   E' particolarmente utile per stream GPU mappati, dove leggere la destinazione
   puo' essere molto piu' costoso che scrivere. out e src non devono sovrapporsi. */
int PackTileDirect(void *out, uint32_t count, const void *src, uint32_t nsrc,
                   uint32_t elem_size)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    size_t total, period;
    uint8_t *o = (uint8_t *)out;
    const uint8_t *in = (const uint8_t *)src;
    if (!count) return PBE_OK;
    if (!out || !src || !nsrc || !elem_size) return PBE_ERR_INVALID_ARG;
    if (__builtin_mul_overflow((size_t)count, (size_t)elem_size, &total) ||
        __builtin_mul_overflow((size_t)nsrc, (size_t)elem_size, &period))
        return PBE_ERR_INVALID_ARG;
    if (((uintptr_t)o <= (uintptr_t)in && (uintptr_t)in - (uintptr_t)o < total) ||
        ((uintptr_t)in < (uintptr_t)o && (uintptr_t)o - (uintptr_t)in < period))
        return PBE_ERR_INVALID_ARG;

    {
        uint8_t pattern[4096];
        if (period <= sizeof(pattern)) {
            const size_t block = (sizeof(pattern) / period) * period;
            size_t filled = period;
            memcpy(pattern, in, period);
            while (filled < block) {
                const size_t n = filled < block - filled ? filled : block - filled;
                memcpy(pattern + filled, pattern, n);
                filled += n;
            }
            for (size_t off = 0; off < total; off += block) {
                const size_t n = total - off < block ? total - off : block;
                memcpy(o + off, pattern, n);
            }
        } else {
            /* Palette grandi: copia segmenti sorgente->destinazione, sempre
               senza leggere il buffer di destinazione. */
            size_t off = 0;
            while (off < total) {
                const size_t src_off = off % period;
                size_t n = period - src_off;
                if (n > total - off) n = total - off;
                memcpy(o + off, in + src_off, n);
                off += n;
            }
        }
    }
    return PBE_OK;
}

/* ========================================================================= */
/* Scalari (float[count]): dimensioni, alpha, velocita', intervalli           */
/* ========================================================================= */

/* out[i] = start + i * (stop - start) / (count - 1), estremi inclusi.
   count == 1 -> start. */
int PackLinspace(float *out, uint32_t count, float start, float stop)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!out || !FiniteD(start) || !FiniteD(stop)) return PBE_ERR_INVALID_ARG;
    if (count == 1u) { out[0] = start; return PBE_OK; }
    {
        const double a = start, step = ((double)stop - a) / (double)(count - 1u);
        for (uint32_t i = 0; i < count; ++i) out[i] = (float)(a + (double)i * step);
        out[count - 1u] = stop;                          /* estremo esatto */
    }
    return PBE_OK;
}

/* out[i] = start + i * step. */
int PackRamp(float *out, uint32_t count, float start, float step)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!out || !FiniteD(start) || !FiniteD(step)) return PBE_ERR_INVALID_ARG;
    if (!FiniteD((double)start + (double)step * (double)(count - 1u)))
        return PBE_ERR_INVALID_ARG;
    {
        const double a = start, s = step;
        for (uint32_t i = 0; i < count; ++i) out[i] = (float)(a + (double)i * s);
    }
    return PBE_OK;
}

/* Valori uniformi in [lo, hi). seed != 0 -> sequenza riproducibile. */
int PackRandomF(float *out, uint32_t count, float lo, float hi, uint32_t seed)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    Rng rng;
    float span;
    if (!count) return PBE_OK;
    if (!out || !FiniteD(lo) || !FiniteD(hi) || !FiniteD((double)hi - (double)lo))
        return PBE_ERR_INVALID_ARG;
    RngInit(&rng, seed);
    span = hi - lo;
    for (uint32_t i = 0; i < count; ++i) out[i] = lo + span * RngFloat(&rng);
    return PBE_OK;
}

/* data[i] = data[i] * scale + offset, sul posto, su n float. Per un pacchetto
   di coppie o colori n e' il numero di float (2 * count, 4 * count). */
int PackAffine(float *data, uint32_t n, float scale, float offset)
{
    if (!PackCountAllowed(n)) return PBE_ERR_OUT_OF_MEMORY;
    if (!n) return PBE_OK;
    if (!data || !FiniteD(scale) || !FiniteD(offset)) return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < n; ++i) data[i] = data[i] * scale + offset;
    return PBE_OK;
}

/* ========================================================================= */
/* Coppie (float[2 * count], x e y interleaved): posizioni, dimensioni,       */
/* velocita', coppie (alpha, velocita') di TransparencyTo...                  */
/* ========================================================================= */

/* Griglia in ordine di riga: elemento i -> colonna i % cols, riga i / cols.
   (x, y) = (x0 + col * dx, y0 + riga * dy). */
int PackGrid(float *xy, uint32_t count, float x0, float y0, float dx, float dy,
             uint32_t cols)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    uint32_t i = 0u;
    if (!count) return PBE_OK;
    if (!xy || !cols || !FiniteD(x0) || !FiniteD(y0) || !FiniteD(dx) || !FiniteD(dy))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t row = 0; i < count; ++row) {
        const double y = (double)y0 + (double)row * (double)dy;
        const uint32_t n = count - i < cols ? count - i : cols;
        for (uint32_t col = 0; col < n; ++col, ++i) {
            xy[(size_t)i * 2u] = (float)((double)x0 + (double)col * (double)dx);
            xy[(size_t)i * 2u + 1u] = (float)y;
        }
    }
    return PBE_OK;
}

/* Aggiunge un offset a due stream SoA gia' precalcolati.
   Corrisponde a due np.add(base, offset) su float32, senza ricostruire la
   griglia o ripetere divisioni/moduli. Gli input possono coincidere con gli
   output (operazione in-place). Il percorso AVX2 e' selezionato a runtime; su
   CPU senza AVX2 si usa SSE2 o il fallback scalare. */
#if defined(__i386__) || defined(__x86_64__)
__attribute__((target("avx512f")))
static void PackOffsetXY_AVX512(float *ox, float *oy, const float *bx, const float *by,
                                uint32_t count, float dx, float dy)
{
    uint32_t i = 0;
    const __m512 vx = _mm512_set1_ps(dx), vy = _mm512_set1_ps(dy);
    for (; i + 16u <= count; i += 16u) {
        const __m512 x = _mm512_add_ps(_mm512_loadu_ps(bx + i), vx);
        const __m512 y = _mm512_add_ps(_mm512_loadu_ps(by + i), vy);
        _mm512_storeu_ps(ox + i, x);
        _mm512_storeu_ps(oy + i, y);
    }
    for (; i < count; ++i) { ox[i] = bx[i] + dx; oy[i] = by[i] + dy; }
}

__attribute__((target("avx2")))
static void PackOffsetXY_AVX2(float *ox, float *oy, const float *bx, const float *by,
                              uint32_t count, float dx, float dy)
{
    uint32_t i = 0;
    const __m256 vx = _mm256_set1_ps(dx), vy = _mm256_set1_ps(dy);
    for (; i + 8u <= count; i += 8u) {
        const __m256 x = _mm256_add_ps(_mm256_loadu_ps(bx + i), vx);
        const __m256 y = _mm256_add_ps(_mm256_loadu_ps(by + i), vy);
        _mm256_storeu_ps(ox + i, x);
        _mm256_storeu_ps(oy + i, y);
    }
    for (; i < count; ++i) { ox[i] = bx[i] + dx; oy[i] = by[i] + dy; }
}

__attribute__((target("sse2")))
static void PackOffsetXY_SSE2(float *ox, float *oy, const float *bx, const float *by,
                              uint32_t count, float dx, float dy)
{
    uint32_t i = 0;
    const __m128 vx = _mm_set1_ps(dx), vy = _mm_set1_ps(dy);
    for (; i + 4u <= count; i += 4u) {
        const __m128 x = _mm_add_ps(_mm_loadu_ps(bx + i), vx);
        const __m128 y = _mm_add_ps(_mm_loadu_ps(by + i), vy);
        _mm_storeu_ps(ox + i, x);
        _mm_storeu_ps(oy + i, y);
    }
    for (; i < count; ++i) { ox[i] = bx[i] + dx; oy[i] = by[i] + dy; }
}
#endif

int PackOffsetXY(float *out_x, float *out_y, const float *base_x, const float *base_y,
                 uint32_t count, float offset_x, float offset_y)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!out_x || !out_y || !base_x || !base_y || out_x == out_y ||
        !FiniteD(offset_x) || !FiniteD(offset_y))
        return PBE_ERR_INVALID_ARG;
#if defined(__i386__) || defined(__x86_64__)
    /* GCC inizializza il modello CPU nel costruttore della DLL: niente CPUID
       ripetuto nel percorso per-frame. Zen 4 e le CPU AVX-512 compatibili usano
       16 float per iterazione; fallback AVX2, SSE2 e infine scalare. */
    if (__builtin_cpu_supports("avx512f")) {
        PackOffsetXY_AVX512(out_x, out_y, base_x, base_y, count, offset_x, offset_y);
        return PBE_OK;
    }
    if (__builtin_cpu_supports("avx2")) {
        PackOffsetXY_AVX2(out_x, out_y, base_x, base_y, count, offset_x, offset_y);
        return PBE_OK;
    }
    PackOffsetXY_SSE2(out_x, out_y, base_x, base_y, count, offset_x, offset_y);
#else
    for (uint32_t i = 0; i < count; ++i) {
        out_x[i] = base_x[i] + offset_x;
        out_y[i] = base_y[i] + offset_y;
    }
#endif
    return PBE_OK;
}

/* Variante SoA: scrive x[] e y[] separati, pronti per memcpy verso la scena. */
int PackGridXY(float *x, float *y, uint32_t count,
               float x0, float y0, float dx, float dy, uint32_t cols)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    uint32_t i = 0u;
    if (!count) return PBE_OK;
    if (!x || !y || !cols || !FiniteD(x0) || !FiniteD(y0) ||
        !FiniteD(dx) || !FiniteD(dy))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t row = 0; i < count; ++row) {
        const float yy = (float)((double)y0 + (double)row * (double)dy);
        const uint32_t n = count - i < cols ? count - i : cols;
        for (uint32_t col = 0; col < n; ++col, ++i) {
            x[i] = (float)((double)x0 + (double)col * (double)dx);
            y[i] = yy;
        }
    }
    return PBE_OK;
}

/* Punti equidistanti da (x0, y0) a (x1, y1), estremi inclusi. count == 1 ->
   (x0, y0). Con (alpha, velocita') al posto di (x, y) genera rampe di coppie. */
int PackLine(float *xy, uint32_t count, float x0, float y0, float x1, float y1)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!xy || !FiniteD(x0) || !FiniteD(y0) || !FiniteD(x1) || !FiniteD(y1))
        return PBE_ERR_INVALID_ARG;
    if (count == 1u) { xy[0] = x0; xy[1] = y0; return PBE_OK; }
    {
        const double sx = ((double)x1 - x0) / (double)(count - 1u);
        const double sy = ((double)y1 - y0) / (double)(count - 1u);
        for (uint32_t i = 0; i < count; ++i) {
            xy[(size_t)i * 2u] = (float)((double)x0 + (double)i * sx);
            xy[(size_t)i * 2u + 1u] = (float)((double)y0 + (double)i * sy);
        }
        xy[(size_t)(count - 1u) * 2u] = x1;
        xy[(size_t)(count - 1u) * 2u + 1u] = y1;
    }
    return PBE_OK;
}

/* Ellisse di centro (cx, cy) e raggi (rx, ry). Il punto i sta all'angolo
   start + span * i / count, in giri (start = 0 -> a destra, y cresce verso il
   basso come in coordinate schermo). span = 1 -> giro completo senza duplicare
   il primo punto; span < 1 -> arco. */
int PackCircle(float *xy, uint32_t count, float cx, float cy, float rx, float ry,
               float start, float span)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!xy || !FiniteD(cx) || !FiniteD(cy) || !FiniteD(rx) || !FiniteD(ry) ||
        !FiniteD(start) || !FiniteD(span))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const float a = (float)(2.0 * PBE_PI_D *
                                ((double)start + (double)span * (double)i / (double)count));
        xy[(size_t)i * 2u] = cx + rx * cosf(a);
        xy[(size_t)i * 2u + 1u] = cy + ry * sinf(a);
    }
    return PBE_OK;
}

/* Ellisse SoA: x[] e y[] separati, nessun interleave da splittare dopo. */
int PackCircleXY(float *x, float *y, uint32_t count,
                 float cx, float cy, float rx, float ry,
                 float start, float span)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!x || !y || !FiniteD(cx) || !FiniteD(cy) ||
        !FiniteD(rx) || !FiniteD(ry) || !FiniteD(start) || !FiniteD(span))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const float a = (float)(2.0 * PBE_PI_D *
                                ((double)start + (double)span * (double)i / (double)count));
        x[i] = cx + rx * cosf(a);
        y[i] = cy + ry * sinf(a);
    }
    return PBE_OK;
}

/* Punti uniformi nel rettangolo [x0, x1) x [y0, y1). seed != 0 -> riproducibile. */
int PackRandomXY(float *xy, uint32_t count, float x0, float y0, float x1, float y1,
                 uint32_t seed)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    Rng rng;
    float sx, sy;
    if (!count) return PBE_OK;
    if (!xy || !FiniteD(x0) || !FiniteD(y0) || !FiniteD(x1) || !FiniteD(y1) ||
        !FiniteD((double)x1 - x0) || !FiniteD((double)y1 - y0))
        return PBE_ERR_INVALID_ARG;
    RngInit(&rng, seed);
    sx = x1 - x0;
    sy = y1 - y0;
    for (uint32_t i = 0; i < count; ++i) {
        xy[(size_t)i * 2u] = x0 + sx * RngFloat(&rng);
        xy[(size_t)i * 2u + 1u] = y0 + sy * RngFloat(&rng);
    }
    return PBE_OK;
}

/* ========================================================================= */
/* Colori (float[4 * count], RGBA interleaved)                                */
/* ========================================================================= */

static void HsvToRgb(float h, float s, float v, float *r, float *g, float *b)
{
    float f, p, q, t;
    int i;
    h -= floorf(h);                                      /* tinta ciclica in [0, 1) */
    h *= 6.0f;
    i = (int)h;
    f = h - (float)i;
    p = v * (1.0f - s);
    q = v * (1.0f - s * f);
    t = v * (1.0f - s * (1.0f - f));
    switch (i % 6) {
        case 0:  *r = v; *g = t; *b = p; break;
        case 1:  *r = q; *g = v; *b = p; break;
        case 2:  *r = p; *g = v; *b = t; break;
        case 3:  *r = p; *g = q; *b = v; break;
        case 4:  *r = t; *g = p; *b = v; break;
        default: *r = v; *g = p; *b = q; break;
    }
}

/* Arcobaleno HSV: la tinta del colore i e' hue0 + hue_span * i / count (in
   giri). hue_span = 1 -> tutte le tinte una volta, senza ripetere la prima:
   con count = 30 e' identico a [hsv_to_rgb(k / 30, sat, val) for k in range(30)]. */
int PackRainbow(float *rgba, uint32_t count, float hue0, float hue_span,
                float sat, float val, float alpha)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!rgba || !FiniteD(hue0) || !FiniteD(hue_span) ||
        !FiniteD(sat) || !(sat >= 0.0f && sat <= 1.0f) ||
        !FiniteD(val) || !(val >= 0.0f && val <= 1.0f) ||
        !FiniteD(alpha) || !(alpha >= 0.0f && alpha <= 1.0f))
        return PBE_ERR_INVALID_ARG;
    for (uint32_t i = 0; i < count; ++i) {
        const float h = (float)((double)hue0 + (double)hue_span * (double)i / (double)count);
        HsvToRgb(h, sat, val, &rgba[(size_t)i * 4u], &rgba[(size_t)i * 4u + 1u],
                 &rgba[(size_t)i * 4u + 2u]);
        rgba[(size_t)i * 4u + 3u] = alpha;
    }
    return PBE_OK;
}

/* Sfumatura lineare attraverso nstops colori (RGBA, 4 float ciascuno, distribuiti
   in modo uniforme): i-esimo colore a t = i / (count - 1). Con 2 stop e' una
   interpolazione semplice; count == 1 -> primo stop. */
int PackGradient(float *rgba, uint32_t count, const float *stops, uint32_t nstops)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return PBE_OK;
    if (!rgba || !stops || !nstops) return PBE_ERR_INVALID_ARG;
    for (size_t k = 0; k < (size_t)nstops * 4u; ++k)
        if (!FiniteD(stops[k])) return PBE_ERR_INVALID_ARG;
    if (nstops == 1u || count == 1u) {
        for (uint32_t i = 0; i < count; ++i) memcpy(&rgba[(size_t)i * 4u], stops, 4u * sizeof(float));
        return PBE_OK;
    }
    {
        const double scale = (double)(nstops - 1u) / (double)(count - 1u);
        for (uint32_t i = 0; i < count; ++i) {
            double t = (double)i * scale;
            uint32_t seg = (uint32_t)t;
            float f;
            if (seg > nstops - 2u) seg = nstops - 2u;
            f = (float)(t - (double)seg);
            {
                const float *a = stops + (size_t)seg * 4u, *b = a + 4;
                for (uint32_t c = 0; c < 4u; ++c)
                    rgba[(size_t)i * 4u + c] = a[c] + (b[c] - a[c]) * f;
            }
        }
        memcpy(&rgba[(size_t)(count - 1u) * 4u], stops + (size_t)(nstops - 1u) * 4u,
               4u * sizeof(float));                      /* ultimo colore esatto */
    }
    return PBE_OK;
}

/* Colori casuali con ogni canale uniforme in [lo[c], hi[c]). lo e hi sono due
   colori RGBA (4 float ciascuno). seed != 0 -> riproducibile. */
int PackRandomRGBA(float *rgba, uint32_t count, const float *lo, const float *hi,
                   uint32_t seed)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    Rng rng;
    float span[4];
    if (!count) return PBE_OK;
    if (!rgba || !lo || !hi) return PBE_ERR_INVALID_ARG;
    for (uint32_t c = 0; c < 4u; ++c) {
        if (!FiniteD(lo[c]) || !FiniteD(hi[c]) || !FiniteD((double)hi[c] - lo[c]))
            return PBE_ERR_INVALID_ARG;
        span[c] = hi[c] - lo[c];
    }
    RngInit(&rng, seed);
    for (uint32_t i = 0; i < count; ++i)
        for (uint32_t c = 0; c < 4u; ++c)
            rgba[(size_t)i * 4u + c] = lo[c] + span[c] * RngFloat(&rng);
    return PBE_OK;
}
/* ========================================================================= */
/* Record Rect / Sprite contiguo: x,y,w,h,r,g,b,a                             */
/* ========================================================================= */

/* Unisce i pacchetti gia' generati (posizioni, dimensioni e colori) nel
   layout esatto richiesto da RectDataBatchRange / SpriteDataBatchRange.
   wh e rgba si riciclano per gruppi come le API Batch. */
static int PackData8WhCore(float *out, uint32_t count,
                           const float *xy, const float *wh, uint32_t nwh,
                           const float *rgba, uint32_t ncolors,
                           int allow_zero_wh)
{
    size_t out_bytes, xy_bytes, wh_bytes, rgba_bytes;
    if (!count) return PBE_OK;
    if (!out || !xy || !wh || !rgba || !nwh || !ncolors)
        return PBE_ERR_INVALID_ARG;
    if (__builtin_mul_overflow((size_t)count, 8u * sizeof(float), &out_bytes) ||
        __builtin_mul_overflow((size_t)count, 2u * sizeof(float), &xy_bytes) ||
        __builtin_mul_overflow((size_t)nwh, 2u * sizeof(float), &wh_bytes) ||
        __builtin_mul_overflow((size_t)ncolors, 4u * sizeof(float), &rgba_bytes))
        return PBE_ERR_INVALID_ARG;
#define OVERLAP(a, an, b, bn) \
    (((uintptr_t)(a) <= (uintptr_t)(b)) \
        ? ((uintptr_t)(b) - (uintptr_t)(a) < (an)) \
        : ((uintptr_t)(a) - (uintptr_t)(b) < (bn)))
    if (OVERLAP(out, out_bytes, xy, xy_bytes) ||
        OVERLAP(out, out_bytes, wh, wh_bytes) ||
        OVERLAP(out, out_bytes, rgba, rgba_bytes))
        return PBE_ERR_INVALID_ARG;
#undef OVERLAP

    {
        const uint32_t check_wh = count < nwh ? count : nwh;
        const uint32_t check_colors = count < ncolors ? count : ncolors;
        for (uint32_t i = 0; i < check_wh; ++i) {
            const float *z = wh + (size_t)i * 2u;
            const int wh_ok = allow_zero_wh
                ? (z[0] >= 0.0f && z[1] >= 0.0f)
                : (z[0] > 0.0f && z[1] > 0.0f);
            if (!FiniteD(z[0]) || !FiniteD(z[1]) || !wh_ok)
                return PBE_ERR_INVALID_ARG;
        }
        for (uint32_t i = 0; i < check_colors; ++i) {
            const float *c = rgba + (size_t)i * 4u;
            if (!FiniteD(c[0]) || !FiniteD(c[1]) ||
                !FiniteD(c[2]) || !FiniteD(c[3]))
                return PBE_ERR_INVALID_ARG;
        }
    }
    for (uint32_t i = 0; i < count; ++i) {
        const float *p = xy + (size_t)i * 2u;
        if (!FiniteD(p[0]) || !FiniteD(p[1]))
            return PBE_ERR_INVALID_ARG;
    }

    {
        uint32_t wi = 0u, ci = 0u;
        for (uint32_t i = 0; i < count; ++i) {
            const float *p = xy + (size_t)i * 2u;
            const float *z = wh + (size_t)wi * 2u;
            const float *c = rgba + (size_t)ci * 4u;
            float *d = out + (size_t)i * 8u;
            d[0] = p[0]; d[1] = p[1];
            d[2] = z[0]; d[3] = z[1];
            d[4] = c[0]; d[5] = c[1]; d[6] = c[2]; d[7] = c[3];
            if (++wi == nwh) wi = 0u;
            if (++ci == ncolors) ci = 0u;
        }
    }
    return PBE_OK;
}

int PackRectData(float *out, uint32_t count,
                 const float *xy, const float *wh, uint32_t nwh,
                 const float *rgba, uint32_t ncolors)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    return PackData8WhCore(out, count, xy, wh, nwh, rgba, ncolors, 0);
}

int PackSpriteData(float *out, uint32_t count,
                   const float *xy, const float *wh, uint32_t nwh,
                   const float *rgba, uint32_t ncolors)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    return PackData8WhCore(out, count, xy, wh, nwh, rgba, ncolors, 1);
}

int PackLineData(float *out, uint32_t count,
                 const float *xy, const float *wh, uint32_t nwh,
                 const float *rgba, uint32_t ncolors)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    return PackData8WhCore(out, count, xy, wh, nwh, rgba, ncolors, 0);
}

/* ========================================================================= */
/* Record Text contiguo: x,y,size,(0),r,g,b,a                                 */
/* ========================================================================= */

/* Come PackRectData ma per TextDataBatch / TextDataBatchRange: il record e'
   quello GPU del testo. sizes e rgba si riciclano per gruppi come nei Batch:
   nsizes dimensioni del font (>= 0) e ncolors colori. */
int PackTextData(float *out, uint32_t count,
                 const float *xy, const float *sizes, uint32_t nsizes,
                 const float *rgba, uint32_t ncolors)
{
    if (!PackCountAllowed(count)) return PBE_ERR_OUT_OF_MEMORY;
    size_t out_bytes, xy_bytes, sz_bytes, rgba_bytes;
    if (!count) return PBE_OK;
    if (!out || !xy || !sizes || !rgba || !nsizes || !ncolors)
        return PBE_ERR_INVALID_ARG;
    if (__builtin_mul_overflow((size_t)count, 8u * sizeof(float), &out_bytes) ||
        __builtin_mul_overflow((size_t)count, 2u * sizeof(float), &xy_bytes) ||
        __builtin_mul_overflow((size_t)nsizes, sizeof(float), &sz_bytes) ||
        __builtin_mul_overflow((size_t)ncolors, 4u * sizeof(float), &rgba_bytes))
        return PBE_ERR_INVALID_ARG;
#define OVERLAP(a, an, b, bn) \
    (((uintptr_t)(a) <= (uintptr_t)(b)) \
        ? ((uintptr_t)(b) - (uintptr_t)(a) < (an)) \
        : ((uintptr_t)(a) - (uintptr_t)(b) < (bn)))
    if (OVERLAP(out, out_bytes, xy, xy_bytes) ||
        OVERLAP(out, out_bytes, sizes, sz_bytes) ||
        OVERLAP(out, out_bytes, rgba, rgba_bytes))
        return PBE_ERR_INVALID_ARG;
#undef OVERLAP

    {
        const uint32_t check_sizes = count < nsizes ? count : nsizes;
        const uint32_t check_colors = count < ncolors ? count : ncolors;
        for (uint32_t i = 0; i < check_sizes; ++i) {
            const float sz = sizes[i];
            if (!FiniteD(sz) || !(sz >= 0.0f))
                return PBE_ERR_INVALID_ARG;
        }
        for (uint32_t i = 0; i < check_colors; ++i) {
            const float *c = rgba + (size_t)i * 4u;
            if (!FiniteD(c[0]) || !FiniteD(c[1]) ||
                !FiniteD(c[2]) || !FiniteD(c[3]))
                return PBE_ERR_INVALID_ARG;
        }
    }
    for (uint32_t i = 0; i < count; ++i) {
        const float *p = xy + (size_t)i * 2u;
        if (!FiniteD(p[0]) || !FiniteD(p[1]))
            return PBE_ERR_INVALID_ARG;
    }

    {
        uint32_t si = 0u, ci = 0u;
        for (uint32_t i = 0; i < count; ++i) {
            const float *p = xy + (size_t)i * 2u;
            const float *c = rgba + (size_t)ci * 4u;
            float *d = out + (size_t)i * 8u;
            d[0] = p[0]; d[1] = p[1];
            d[2] = sizes[si]; d[3] = 0.0f;
            d[4] = c[0]; d[5] = c[1]; d[6] = c[2]; d[7] = c[3];
            if (++si == nsizes) si = 0u;
            if (++ci == ncolors) ci = 0u;
        }
    }
    return PBE_OK;
}

/* ========================================================================= */
/* Runtime limits & hardware-aligned direct OS buffer allocator (64B / 4KB). */
/* ========================================================================= */
#define PBE_PACK_LIMIT_COUNT         0u
#define PBE_PACK_LIMIT_ALIGNED_BYTES 1u
#define PBE_PACK_VM_THRESHOLD        ((uint64_t)256u * 1024u)

typedef struct PackAllocEntry {
    void *ptr;
    uint64_t bytes;
    uint8_t is_vm;
} PackAllocEntry;

static uint64_t g_pack_limit_bytes;
static uint64_t g_pack_bytes_used;
static uint64_t g_pack_vm_bytes_used;
static uint64_t g_pack_alloc_count;
static PackAllocEntry *g_pack_entries;
static uint32_t g_pack_entry_cap;
#if defined(_WIN32)
static SRWLOCK g_pack_lock = SRWLOCK_INIT;
#define PACK_LOCK()   AcquireSRWLockExclusive(&g_pack_lock)
#define PACK_UNLOCK() ReleaseSRWLockExclusive(&g_pack_lock)
#else
#define PACK_LOCK()   ((void)0)
#define PACK_UNLOCK() ((void)0)
#endif

int PackSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_PACK_LIMIT_COUNT:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_pack_limit_count = value;
        return PBE_OK;
    case PBE_PACK_LIMIT_ALIGNED_BYTES:
        g_pack_limit_bytes = value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int PackGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_PACK_LIMIT_COUNT: *out_value = g_pack_limit_count; return PBE_OK;
    case PBE_PACK_LIMIT_ALIGNED_BYTES: *out_value = g_pack_limit_bytes; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

void *PackAllocAligned(uint64_t bytes)
{
    void *ptr = NULL;
    uint8_t is_vm = 0u;
    if (!bytes) return NULL;
    if (bytes > (uint64_t)SIZE_MAX) return NULL;
    PACK_LOCK();
    if (g_pack_limit_bytes && (bytes > g_pack_limit_bytes || g_pack_bytes_used > g_pack_limit_bytes - bytes)) {
        PACK_UNLOCK();
        return NULL;
    }
    if (g_pack_alloc_count >= (uint64_t)g_pack_entry_cap) {
        uint32_t next_cap = g_pack_entry_cap ? g_pack_entry_cap * 2u : 16u;
        PackAllocEntry *next;
        if (next_cap < g_pack_entry_cap) { PACK_UNLOCK(); return NULL; }
        next = (PackAllocEntry *)realloc(g_pack_entries, (size_t)next_cap * sizeof(*next));
        if (!next) { PACK_UNLOCK(); return NULL; }
        g_pack_entries = next;
        g_pack_entry_cap = next_cap;
    }
#if defined(_WIN32)
    if (bytes >= PBE_PACK_VM_THRESHOLD) {
        ptr = VirtualAlloc(NULL, (SIZE_T)bytes, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE);
        if (ptr) is_vm = 1u;
    }
    if (!ptr) {
        ptr = _aligned_malloc((size_t)bytes, 64u);
        if (ptr) memset(ptr, 0, (size_t)bytes);
    }
#else
    if (posix_memalign(&ptr, 64u, (size_t)bytes) != 0) ptr = NULL;
    if (ptr) memset(ptr, 0, (size_t)bytes);
#endif
    if (!ptr) {
        PACK_UNLOCK();
        return NULL;
    }
    g_pack_entries[g_pack_alloc_count].ptr = ptr;
    g_pack_entries[g_pack_alloc_count].bytes = bytes;
    g_pack_entries[g_pack_alloc_count].is_vm = is_vm;
    ++g_pack_alloc_count;
    g_pack_bytes_used += bytes;
    if (is_vm) g_pack_vm_bytes_used += bytes;
    PACK_UNLOCK();
    return ptr;
}

int PackFreeAligned(void *ptr)
{
    uint64_t bytes = 0u;
    uint8_t is_vm = 0u;
    int found = 0;
    if (!ptr) return PBE_OK;
    PACK_LOCK();
    for (uint64_t i = 0u; i < g_pack_alloc_count; ++i) {
        if (g_pack_entries[i].ptr == ptr) {
            bytes = g_pack_entries[i].bytes;
            is_vm = g_pack_entries[i].is_vm;
            g_pack_entries[i] = g_pack_entries[g_pack_alloc_count - 1u];
            --g_pack_alloc_count;
            g_pack_bytes_used = g_pack_bytes_used >= bytes ? g_pack_bytes_used - bytes : 0u;
            if (is_vm) {
                g_pack_vm_bytes_used = g_pack_vm_bytes_used >= bytes ? g_pack_vm_bytes_used - bytes : 0u;
            }
            found = 1;
            break;
        }
    }
    PACK_UNLOCK();
    if (!found) return PBE_ERR_INVALID_ARG;
#if defined(_WIN32)
    if (is_vm) (void)VirtualFree(ptr, 0, MEM_RELEASE);
    else _aligned_free(ptr);
#else
    free(ptr);
#endif
    return PBE_OK;
}

static uint64_t g_pack_peak_bytes;

uint64_t PackMemoryPeakBytes(void)
{
    uint64_t peak;
    PACK_LOCK();
    if (g_pack_bytes_used > g_pack_peak_bytes) g_pack_peak_bytes = g_pack_bytes_used;
    peak = g_pack_peak_bytes;
    PACK_UNLOCK();
    return peak;
}

int PackMemoryStats(uint64_t *out8)
{
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    PACK_LOCK();
    if (g_pack_bytes_used > g_pack_peak_bytes) g_pack_peak_bytes = g_pack_bytes_used;
    out8[0] = g_pack_bytes_used;
    out8[1] = g_pack_vm_bytes_used;
    out8[2] = (uint64_t)g_pack_entry_cap;
    out8[3] = g_pack_alloc_count;
    out8[4] = 64u;
    out8[5] = PBE_PACK_VM_THRESHOLD;
    out8[6] = g_pack_limit_bytes;
    out8[7] = (g_pack_vm_bytes_used ? 1u : 0u) | 2u;
    PACK_UNLOCK();
    return PBE_OK;
}
