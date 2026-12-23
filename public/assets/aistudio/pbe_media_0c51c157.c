#define PBE_MEDIA_BUILD
#define WIN32_LEAN_AND_MEAN
#define COBJMACROS
#define INITGUID
#include <windows.h>
#include <objbase.h>
#include <oleauto.h>
#include <wincodec.h>
#include <math.h>
#include <float.h>
#include <limits.h>

#include "pbe_media.h"
#include "pbe_mem.inc"

#define MEDIA_MAX_DIM 16384u
#define MEDIA_MAX_FRAMES 65536u
#define MEDIA_MAX_CANVAS_BYTES (1024ULL * 1024ULL * 1024ULL)
#define PBE_MEDIA_LIMIT_FRAMES       0u
#define PBE_MEDIA_LIMIT_CANVAS_BYTES 1u
#define PBE_MEDIA_LIMIT_DIM          2u
#define PBE_MEDIA_LIMIT_ASSETS       3u
#define PBE_MEDIA_LIMIT_PLAYERS      4u
static uint64_t g_limit_frames = MEDIA_MAX_FRAMES;
static uint64_t g_limit_canvas_bytes = MEDIA_MAX_CANVAS_BYTES;
static uint32_t g_limit_dim = MEDIA_MAX_DIM;
static uint32_t g_limit_assets;
static uint32_t g_limit_players;

typedef struct MediaGifFrame {
    int32_t texture_id;
    uint32_t duration_ms;
} MediaGifFrame;

typedef struct MediaGifAsset {
    int32_t id;
    uint32_t width;
    uint32_t height;
    uint32_t frame_count;
    MediaGifFrame *frames;
} MediaGifAsset;

typedef struct MediaGifPlayer {
    int32_t sprite_id;
    int32_t asset_id;
    MediaGifFrame *frames;
    uint32_t frame_count;
    uint32_t frame_index;
    uint32_t completed_loops;
    uint32_t loop_limit;
    double elapsed_ms;
    float speed;
    uint8_t playing;
} MediaGifPlayer;

typedef struct MediaPlayerIndexEntry {
    int32_t sprite_id;
    uint32_t player_index;
    uint8_t state; /* 0 empty, 1 occupied, 2 tombstone */
} MediaPlayerIndexEntry;

typedef struct MediaFrameChange {
    int32_t sprite_id;
    int32_t texture_id;
} MediaFrameChange;

static INIT_ONCE g_once = INIT_ONCE_STATIC_INIT;
static CRITICAL_SECTION g_lock;
static CRITICAL_SECTION g_step_lock;
static MediaGifAsset *g_assets;
static uint32_t g_asset_count;
static uint32_t g_asset_capacity;
static MediaGifPlayer *g_players;
static uint32_t g_player_count;
static uint32_t g_player_capacity;
static MediaPlayerIndexEntry *g_player_index;
static uint32_t g_player_index_capacity;
static uint32_t g_player_index_count;
static uint32_t g_player_index_used;
static MediaFrameChange *g_changes;
static int32_t *g_change_ids;
static int32_t *g_change_textures;
static uint32_t g_change_record_capacity;
static uint32_t g_change_id_capacity;
static uint32_t g_change_texture_capacity;
static int32_t g_next_asset_id = 1;
static int g_attached;
static PbeNotifyFn g_notify;
static void *g_notify_ctx;
static LARGE_INTEGER g_qpc_frequency;
static LARGE_INTEGER g_last_counter;
static int g_clock_valid;

extern int32_t SpriteLoadRGBA(const uint8_t *rgba, UINT32 width,
                              UINT32 height, UINT32 stride);
extern int SpriteUnload(int32_t texture_id);
extern int SpriteTex(int32_t id, float x, float y, int32_t texture_id,
                     float w, float h, float r, float g, float b, float a);
extern int SpriteSetTex(int32_t id, int32_t texture_id);
extern int SpriteSetTexBatch(const int32_t *ids, UINT32 count,
                             const int32_t *texture_ids, UINT32 texture_count);
extern int SpriteRemove(int32_t id);
extern int SpriteRemoveBatch(const int32_t *ids, UINT32 count);
extern int SpriteExists(int32_t id);
extern int SpriteExistsBatch(const int32_t *ids, UINT32 count, uint8_t *out);
extern int SpriteTexBatch(const int32_t *ids, UINT32 count, const float *xy,
                          const float *wh, UINT32 nwh,
                          const int32_t *tex_ids, UINT32 ntex,
                          const float *rgba, UINT32 ncolors);
extern int PbeSpriteTexBatchTrackedInternal(const int32_t *ids, UINT32 count, const float *xy,
                                 const float *wh, UINT32 nwh,
                                 const int32_t *tex_ids, UINT32 ntex,
                                 const float *rgba, UINT32 ncolors,
                                 uint8_t *created);
extern void PbeSpriteSetRemoveHook(void (*hook)(const int32_t *ids, UINT32 count));

static BOOL CALLBACK MediaInitialize(PINIT_ONCE once, PVOID parameter, PVOID *context)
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

static int MediaEnsure(void)
{
    return InitOnceExecuteOnce(&g_once, MediaInitialize, NULL, NULL) != 0;
}

static int EnsureArray(void **memory, uint32_t *capacity, uint32_t needed,
                       size_t element_size)
{
    uint32_t next;
    void *grown;
    size_t bytes;
    if (needed <= *capacity) return 1;
    next = *capacity ? *capacity : 8u;
    while (next < needed) {
        if (next > UINT32_MAX / 2u) { next = needed; break; }
        next *= 2u;
    }
    if (!CheckedMulSize((size_t)next, element_size, &bytes)) return 0;
    grown = realloc(*memory, bytes);
    if (!grown) return 0;
    *memory = grown;
    *capacity = next;
    return 1;
}

static int FiniteF(float value)
{
    return value <= FLT_MAX && value >= -FLT_MAX;
}

static MediaGifAsset *AssetFind(int32_t id)
{
    for (uint32_t i = 0; i < g_asset_count; ++i)
        if (g_assets[i].id == id) return &g_assets[i];
    return NULL;
}

static uint32_t PlayerHash(int32_t sprite_id)
{
    uint32_t value = (uint32_t)sprite_id;
    value ^= value >> 16;
    value *= 0x7feb352du;
    value ^= value >> 15;
    value *= 0x846ca68bu;
    value ^= value >> 16;
    return value;
}

static int PlayerIndexSlot(int32_t sprite_id, uint32_t *slot_out)
{
    uint32_t mask, slot, first_tombstone = UINT32_MAX;
    if (!g_player_index_capacity) return 0;
    mask = g_player_index_capacity - 1u;
    slot = PlayerHash(sprite_id) & mask;
    for (uint32_t n = 0; n < g_player_index_capacity; ++n) {
        MediaPlayerIndexEntry *entry = &g_player_index[slot];
        if (!entry->state) {
            *slot_out = first_tombstone != UINT32_MAX ? first_tombstone : slot;
            return 0;
        }
        if (entry->state == 1u && entry->sprite_id == sprite_id) {
            *slot_out = slot;
            return 1;
        }
        if (entry->state == 2u && first_tombstone == UINT32_MAX)
            first_tombstone = slot;
        slot = (slot + 1u) & mask;
    }
    *slot_out = first_tombstone;
    return 0;
}

static void PlayerIndexInsertRaw(MediaPlayerIndexEntry *table, uint32_t capacity,
                                 int32_t sprite_id, uint32_t player_index)
{
    uint32_t slot = PlayerHash(sprite_id) & (capacity - 1u);
    while (table[slot].state == 1u) slot = (slot + 1u) & (capacity - 1u);
    table[slot].sprite_id = sprite_id;
    table[slot].player_index = player_index;
    table[slot].state = 1u;
}

static int PlayerIndexReserve(uint32_t needed)
{
    uint32_t capacity = g_player_index_capacity ? g_player_index_capacity : 16u;
    size_t bytes;
    MediaPlayerIndexEntry *next;
    while ((uint64_t)needed * 10u >= (uint64_t)capacity * 7u) {
        if (capacity > UINT32_MAX / 2u) return 0;
        capacity *= 2u;
    }
    if (capacity == g_player_index_capacity &&
        (uint64_t)g_player_index_used * 10u < (uint64_t)capacity * 7u)
        return 1;
    if (!CheckedMulSize((size_t)capacity, sizeof(*next), &bytes)) return 0;
    next = (MediaPlayerIndexEntry *)calloc(1u, bytes);
    if (!next) return 0;
    for (uint32_t i = 0; i < g_player_index_capacity; ++i)
        if (g_player_index[i].state == 1u)
            PlayerIndexInsertRaw(next, capacity, g_player_index[i].sprite_id,
                                 g_player_index[i].player_index);
    free(g_player_index);
    g_player_index = next;
    g_player_index_capacity = capacity;
    g_player_index_used = g_player_index_count;
    return 1;
}

static int PlayerFind(int32_t sprite_id)
{
    uint32_t slot;
    return PlayerIndexSlot(sprite_id, &slot)
        ? (int)g_player_index[slot].player_index : -1;
}

static void PlayerIndexInsert(int32_t sprite_id, uint32_t player_index)
{
    uint32_t slot;
    if (!PlayerIndexSlot(sprite_id, &slot)) {
        if (!g_player_index[slot].state) ++g_player_index_used;
        g_player_index[slot].sprite_id = sprite_id;
        g_player_index[slot].player_index = player_index;
        g_player_index[slot].state = 1u;
        ++g_player_index_count;
    }
}

static void PlayerIndexRemove(int32_t sprite_id)
{
    uint32_t slot;
    if (PlayerIndexSlot(sprite_id, &slot)) {
        g_player_index[slot].state = 2u;
        --g_player_index_count;
    }
}

static void PlayerIndexSet(int32_t sprite_id, uint32_t player_index)
{
    uint32_t slot;
    if (PlayerIndexSlot(sprite_id, &slot))
        g_player_index[slot].player_index = player_index;
}

static int CompareMediaId(const void *left, const void *right);

static void PlayerRemoveAtLocked(uint32_t index)
{
    uint32_t last = --g_player_count;
    PlayerIndexRemove(g_players[index].sprite_id);
    if (index != last) {
        g_players[index] = g_players[last];
        PlayerIndexSet(g_players[index].sprite_id, index);
    }
}

static void MediaSpritesRemoved(const int32_t *ids, UINT32 count)
{
    if (!ids || !count || !MediaEnsure()) return;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    for (UINT32 i = 0u; i < count; ++i) {
        int player = PlayerFind(ids[i]);
        if (player >= 0) PlayerRemoveAtLocked((uint32_t)player);
    }
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
}

static int CompareMediaId(const void *left, const void *right)
{
    const int32_t a = *(const int32_t *)left;
    const int32_t b = *(const int32_t *)right;
    return (a > b) - (a < b);
}

/* Copia ordinata per membership O(log N) e controllo duplicati O(N log N). */
static int MediaSortedIds(const int32_t *ids, uint32_t count,
                          int32_t **sorted_out)
{
    int32_t *sorted;
    *sorted_out = NULL;
    if (!count) return 1;
    {
        size_t bytes;
        if (!ids || !CheckedMulSize((size_t)count, sizeof(*sorted), &bytes)) return 0;
        sorted = (int32_t *)malloc(bytes);
    }
    if (!sorted) return 0;
    memcpy(sorted, ids, (size_t)count * sizeof(*sorted));
    qsort(sorted, count, sizeof(*sorted), CompareMediaId);
    for (uint32_t i = 1u; i < count; ++i) {
        if (sorted[i] == sorted[i - 1u]) {
            free(sorted);
            return -1;
        }
    }
    *sorted_out = sorted;
    return 1;
}

static void MediaNotify(void)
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

static int MetadataUInt(IWICMetadataQueryReader *reader, LPCWSTR name,
                        uint32_t *value)
{
    PROPVARIANT variant;
    HRESULT hr;
    int found = 0;
    if (!reader || !value) return 0;
    PropVariantInit(&variant);
    hr = IWICMetadataQueryReader_GetMetadataByName(reader, name, &variant);
    if (SUCCEEDED(hr)) {
        switch (variant.vt) {
        case VT_UI1: *value = variant.bVal; found = 1; break;
        case VT_UI2: *value = variant.uiVal; found = 1; break;
        case VT_UI4: *value = variant.ulVal; found = 1; break;
        case VT_I2:
            if (variant.iVal >= 0) { *value = (uint32_t)variant.iVal; found = 1; }
            break;
        case VT_I4:
            if (variant.lVal >= 0) { *value = (uint32_t)variant.lVal; found = 1; }
            break;
        default: break;
        }
    }
    PropVariantClear(&variant);
    return found;
}

static void ClearRect(uint8_t *canvas, uint32_t canvas_width,
                      uint32_t canvas_height, uint32_t left, uint32_t top,
                      uint32_t width, uint32_t height)
{
    uint32_t x1 = left < canvas_width ? left : canvas_width;
    uint32_t y1 = top < canvas_height ? top : canvas_height;
    uint32_t x2 = width > canvas_width - x1 ? canvas_width : x1 + width;
    uint32_t y2 = height > canvas_height - y1 ? canvas_height : y1 + height;
    for (uint32_t y = y1; y < y2; ++y)
        memset(canvas + ((size_t)y * canvas_width + x1) * 4u, 0,
               (size_t)(x2 - x1) * 4u);
}

static void CompositeFrame(uint8_t *canvas, uint32_t canvas_width,
                           uint32_t canvas_height, const uint8_t *frame,
                           uint32_t frame_width, uint32_t frame_height,
                           uint32_t left, uint32_t top)
{
    uint32_t width = frame_width > canvas_width - (left < canvas_width ? left : canvas_width)
        ? canvas_width - (left < canvas_width ? left : canvas_width)
        : frame_width;
    uint32_t height = frame_height > canvas_height - (top < canvas_height ? top : canvas_height)
        ? canvas_height - (top < canvas_height ? top : canvas_height)
        : frame_height;
    if (left >= canvas_width || top >= canvas_height) return;
    for (uint32_t y = 0; y < height; ++y) {
        for (uint32_t x = 0; x < width; ++x) {
            const uint8_t *src = frame + ((size_t)y * frame_width + x) * 4u;
            uint8_t *dst = canvas + ((size_t)(top + y) * canvas_width + left + x) * 4u;
            const uint32_t sa = src[3];
            const uint32_t da = dst[3];
            const uint32_t inverse = 255u - sa;
            const uint32_t out_a = sa + (da * inverse + 127u) / 255u;
            if (out_a) {
                for (uint32_t channel = 0; channel < 3u; ++channel) {
                    const uint32_t premul = (uint32_t)src[channel] * sa +
                        ((uint32_t)dst[channel] * da * inverse + 127u) / 255u;
                    dst[channel] = (uint8_t)((premul + out_a / 2u) / out_a);
                }
                dst[3] = (uint8_t)out_a;
            } else {
                memset(dst, 0, 4u);
            }
        }
    }
}

static int DecodeGif(IWICImagingFactory *factory, const wchar_t *path,
                     MediaGifAsset *asset, int *error)
{
    IWICBitmapDecoder *decoder = NULL;
    IWICMetadataQueryReader *container_reader = NULL;
    uint8_t *canvas = NULL, *restore = NULL, *frame_pixels = NULL;
    uint8_t canvas_vm = 0u, restore_vm = 0u, frame_vm = 0u;
    size_t canvas_bytes;
    UINT frame_count = 0u, canvas_width = 0u, canvas_height = 0u;
    uint32_t prev_left = 0u, prev_top = 0u, prev_width = 0u, prev_height = 0u;
    uint32_t prev_disposal = 0u;
    int restore_valid = 0;
    int ok = 0;
    HRESULT hr;

    *error = PBE_ERR_INVALID_ARG;
    hr = IWICImagingFactory_CreateDecoderFromFilename(
        factory, path, NULL, GENERIC_READ, WICDecodeMetadataCacheOnDemand, &decoder);
    if (FAILED(hr) || !decoder) {
        if (hr == HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND) ||
            hr == HRESULT_FROM_WIN32(ERROR_PATH_NOT_FOUND) || hr == STG_E_FILENOTFOUND)
            *error = PBE_ERR_NOT_FOUND;
        goto done;
    }
    {
        GUID format;
        hr = IWICBitmapDecoder_GetContainerFormat(decoder, &format);
        if (FAILED(hr) || !IsEqualGUID(&format, &GUID_ContainerFormatGif))
            goto done;
    }
    hr = IWICBitmapDecoder_GetFrameCount(decoder, &frame_count);
    if (FAILED(hr) || !frame_count || (g_limit_frames && (uint64_t)frame_count > g_limit_frames)) goto done;
    if (SUCCEEDED(IWICBitmapDecoder_GetMetadataQueryReader(decoder,
                                                           &container_reader))) {
        uint32_t value;
        if (MetadataUInt(container_reader, L"/logscrdesc/Width", &value))
            canvas_width = value;
        if (MetadataUInt(container_reader, L"/logscrdesc/Height", &value))
            canvas_height = value;
    }
    if (!canvas_width || !canvas_height) {
        IWICBitmapFrameDecode *first = NULL;
        if (FAILED(IWICBitmapDecoder_GetFrame(decoder, 0u, &first)) || !first)
            goto done;
        hr = IWICBitmapFrameDecode_GetSize(first, &canvas_width, &canvas_height);
        IWICBitmapFrameDecode_Release(first);
        if (FAILED(hr)) goto done;
    }
    if (!canvas_width || !canvas_height ||
        canvas_width > g_limit_dim || canvas_height > g_limit_dim ||
        !CheckedMulSize((size_t)canvas_width, (size_t)canvas_height, &canvas_bytes) ||
        !CheckedMulSize(canvas_bytes, 4u, &canvas_bytes) ||
        (g_limit_canvas_bytes && (uint64_t)canvas_bytes > g_limit_canvas_bytes)) {
        *error = PBE_ERR_INVALID_ARG;
        goto done;
    }
    canvas = (uint8_t *)PbeMemAllocZero(canvas_bytes, &canvas_vm);
    restore = (uint8_t *)PbeMemAllocZero(canvas_bytes, &restore_vm);
    asset->frames = (MediaGifFrame *)calloc(frame_count, sizeof(*asset->frames));
    if (!canvas || !restore || !asset->frames) {
        *error = PBE_ERR_OUT_OF_MEMORY;
        goto done;
    }
    asset->width = canvas_width;
    asset->height = canvas_height;
    asset->frame_count = frame_count;
    for (UINT frame_index = 0u; frame_index < frame_count; ++frame_index)
        asset->frames[frame_index].texture_id = -1;

    for (UINT frame_index = 0u; frame_index < frame_count; ++frame_index) {
        IWICBitmapFrameDecode *frame = NULL;
        IWICMetadataQueryReader *frame_reader = NULL;
        IWICFormatConverter *converter = NULL;
        UINT frame_width = 0u, frame_height = 0u;
        UINT32 stride, buffer_size;
        uint32_t left = 0u, top = 0u, meta_width = 0u, meta_height = 0u;
        uint32_t delay = 10u, disposal = 0u;
        size_t frame_bytes;
        int32_t texture_id;

        hr = IWICBitmapDecoder_GetFrame(decoder, frame_index, &frame);
        if (FAILED(hr) || !frame) goto frame_done;
        hr = IWICBitmapFrameDecode_GetSize(frame, &frame_width, &frame_height);
        if (FAILED(hr) || !frame_width || !frame_height ||
            frame_width > g_limit_dim || frame_height > g_limit_dim)
            goto frame_done;
        if (SUCCEEDED(IWICBitmapFrameDecode_GetMetadataQueryReader(frame,
                                                                   &frame_reader))) {
            (void)MetadataUInt(frame_reader, L"/imgdesc/Left", &left);
            (void)MetadataUInt(frame_reader, L"/imgdesc/Top", &top);
            (void)MetadataUInt(frame_reader, L"/imgdesc/Width", &meta_width);
            (void)MetadataUInt(frame_reader, L"/imgdesc/Height", &meta_height);
            (void)MetadataUInt(frame_reader, L"/grctlext/Delay", &delay);
            (void)MetadataUInt(frame_reader, L"/grctlext/Disposal", &disposal);
        }
        if (meta_width && meta_width < frame_width) frame_width = meta_width;
        if (meta_height && meta_height < frame_height) frame_height = meta_height;
        if (!delay) delay = 10u;
        if (!CheckedMulSize((size_t)frame_width, 4u, &frame_bytes) ||
            frame_bytes > UINT32_MAX ||
            !CheckedMulSize(frame_bytes, (size_t)frame_height, &frame_bytes) ||
            frame_bytes > UINT32_MAX) {
            *error = PBE_ERR_INVALID_ARG;
            goto frame_done;
        }
        stride = frame_width * 4u;
        buffer_size = (UINT32)frame_bytes;
        frame_pixels = (uint8_t *)PbeMemAllocZero(frame_bytes, &frame_vm);
        if (!frame_pixels) {
            *error = PBE_ERR_OUT_OF_MEMORY;
            goto frame_done;
        }
        hr = IWICImagingFactory_CreateFormatConverter(factory, &converter);
        if (FAILED(hr) || !converter) goto frame_done;
        hr = IWICFormatConverter_Initialize(
            converter, (IWICBitmapSource *)frame, &GUID_WICPixelFormat32bppRGBA,
            WICBitmapDitherTypeNone, NULL, 0.0, WICBitmapPaletteTypeCustom);
        if (FAILED(hr)) goto frame_done;
        {
            WICRect copy_rc = { 0, 0, (INT)frame_width, (INT)frame_height };
            hr = IWICBitmapSource_CopyPixels((IWICBitmapSource *)converter, &copy_rc,
                                             stride, buffer_size, frame_pixels);
        }
        if (FAILED(hr)) goto frame_done;

        if (frame_index) {
            if (prev_disposal == 2u)
                ClearRect(canvas, canvas_width, canvas_height, prev_left,
                          prev_top, prev_width, prev_height);
            else if (prev_disposal == 3u && restore_valid)
                memcpy(canvas, restore, canvas_bytes);
        }
        if (disposal == 3u) {
            memcpy(restore, canvas, canvas_bytes);
            restore_valid = 1;
        }
        CompositeFrame(canvas, canvas_width, canvas_height, frame_pixels,
                       frame_width, frame_height, left, top);
        texture_id = SpriteLoadRGBA(canvas, canvas_width, canvas_height,
                                    canvas_width * 4u);
        if (texture_id < 0) {
            *error = texture_id;
            goto frame_done;
        }
        asset->frames[frame_index].texture_id = texture_id;
        asset->frames[frame_index].duration_ms = delay * 10u;
        if (asset->frames[frame_index].duration_ms < 20u)
            asset->frames[frame_index].duration_ms = 20u;
        prev_left = left;
        prev_top = top;
        prev_width = meta_width ? meta_width : frame_width;
        prev_height = meta_height ? meta_height : frame_height;
        prev_disposal = disposal;

        PbeMemFree(frame_pixels, frame_vm);
        frame_pixels = NULL;
        frame_vm = 0u;
        IWICFormatConverter_Release(converter);
        IWICBitmapFrameDecode_Release(frame);
        if (frame_reader) IWICMetadataQueryReader_Release(frame_reader);
        continue;

frame_done:
        if (converter) IWICFormatConverter_Release(converter);
        if (frame) IWICBitmapFrameDecode_Release(frame);
        if (frame_reader) IWICMetadataQueryReader_Release(frame_reader);
        PbeMemFree(frame_pixels, frame_vm);
        frame_pixels = NULL;
        frame_vm = 0u;
        goto done;
    }
    *error = PBE_OK;
    ok = 1;

done:
    if (!ok && asset->frames) {
        for (uint32_t i = 0; i < asset->frame_count; ++i)
            if (asset->frames[i].texture_id >= 0)
                (void)SpriteUnload(asset->frames[i].texture_id);
        free(asset->frames);
        asset->frames = NULL;
        asset->frame_count = 0u;
    }
    PbeMemFree(canvas, canvas_vm);
    PbeMemFree(restore, restore_vm);
    PbeMemFree(frame_pixels, frame_vm);
    if (container_reader) IWICMetadataQueryReader_Release(container_reader);
    if (decoder) IWICBitmapDecoder_Release(decoder);
    return ok;
}

static int CreateWicFactory(IWICImagingFactory **factory, int *need_uninit)
{
    HRESULT hr;
    *factory = NULL;
    *need_uninit = 0;
    hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                          &IID_IWICImagingFactory, (void **)factory);
    if (hr == CO_E_NOTINITIALIZED) {
        HRESULT init_hr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
        if (init_hr == S_OK || init_hr == S_FALSE) *need_uninit = 1;
        hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                              &IID_IWICImagingFactory, (void **)factory);
    }
    return SUCCEEDED(hr) && *factory != NULL;
}

int MediaGifLoad(const wchar_t *path)
{
    IWICImagingFactory *factory = NULL;
    MediaGifAsset asset;
    int need_uninit = 0, error = PBE_ERR_INVALID_ARG;
    int32_t result = PBE_ERR_NOT_INITIALIZED;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    memset(&asset, 0, sizeof(asset));
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    if (g_next_asset_id <= 0) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_lock);
    if (!CreateWicFactory(&factory, &need_uninit)) {
        result = PBE_ERR_NOT_INITIALIZED;
        goto gif_load_done;
    }
    if (!DecodeGif(factory, path, &asset, &error)) {
        result = error;
        goto gif_load_done;
    }
    EnterCriticalSection(&g_lock);
    if (g_next_asset_id <= 0 ||
        (g_limit_assets && g_asset_count + 1u > g_limit_assets) ||
        !EnsureArray((void **)&g_assets, &g_asset_capacity,
                     g_asset_count + 1u, sizeof(*g_assets))) {
        LeaveCriticalSection(&g_lock);
        result = PBE_ERR_OUT_OF_MEMORY;
        goto gif_load_done;
    }
    asset.id = g_next_asset_id;
    g_next_asset_id = (g_next_asset_id == INT32_MAX) ? 0 : (g_next_asset_id + 1);
    g_assets[g_asset_count++] = asset;
    memset(&asset, 0, sizeof(asset));
    result = g_assets[g_asset_count - 1u].id;
    LeaveCriticalSection(&g_lock);

gif_load_done:
    if (asset.frames) {
        for (uint32_t i = 0; i < asset.frame_count; ++i)
            if (asset.frames[i].texture_id >= 0)
                (void)SpriteUnload(asset.frames[i].texture_id);
        free(asset.frames);
    }
    if (factory) IWICImagingFactory_Release(factory);
    if (need_uninit) CoUninitialize();
    LeaveCriticalSection(&g_step_lock);
    return result;
}

int MediaGifImageSize(int32_t asset_id, UINT32 *width, UINT32 *height)
{
    MediaGifAsset *asset;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!width || !height) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    asset = AssetFind(asset_id);
    if (!asset) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    *width = asset->width;
    *height = asset->height;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int MediaGifSprite(int32_t sprite_id, int32_t asset_id, float x, float y,
                   float w, float h, float r, float g, float b, float a,
                   float speed, uint32_t loop_limit)
{
    MediaGifAsset *asset;
    MediaGifPlayer player;
    int result;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!FiniteF(x) || !FiniteF(y) || !FiniteF(w) || !FiniteF(h) ||
        !FiniteF(r) || !FiniteF(g) || !FiniteF(b) || !FiniteF(a) ||
        !FiniteF(speed) || speed <= 0.0f ||
        (w != -1.0f && w < 0.0f) || (h != -1.0f && h < 0.0f))
        return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    asset = AssetFind(asset_id);
    if (!g_attached || !asset) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return !g_attached ? PBE_ERR_NOT_INITIALIZED : PBE_ERR_NOT_FOUND;
    }
    if (PlayerFind(sprite_id) >= 0) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_DUPLICATE_ID;
    }
    if ((g_limit_players && g_player_count + 1u > g_limit_players) ||
        !EnsureArray((void **)&g_players, &g_player_capacity,
                     g_player_count + 1u, sizeof(*g_players)) ||
        !PlayerIndexReserve(g_player_count + 1u)) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    {
        int32_t texture_id = asset->frames[0].texture_id;
        LeaveCriticalSection(&g_lock);
        result = SpriteTex(sprite_id, x, y, texture_id, w, h, r, g, b, a);
        if (result < 0) {
            LeaveCriticalSection(&g_step_lock);
            return result;
        }
    }
    memset(&player, 0, sizeof(player));
    player.sprite_id = sprite_id;
    player.asset_id = asset_id;
    player.frames = asset->frames;
    player.frame_count = asset->frame_count;
    player.speed = speed;
    player.loop_limit = loop_limit;
    player.playing = 1u;
    EnterCriticalSection(&g_lock);
    g_players[g_player_count] = player;
    PlayerIndexInsert(sprite_id, g_player_count);
    ++g_player_count;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    MediaNotify();
    return PBE_OK;
}

/* C batch: un solo passaggio Python->DLL e una sola creazione nativa Sprite. */
int MediaGifSpriteBatch(const int32_t *sprite_ids, UINT32 count,
                        const int32_t *asset_ids, UINT32 nassets,
                        const float *xy, UINT32 nxy,
                        const float *wh, UINT32 nwh,
                        const float *rgba, UINT32 ncolors,
                        const float *speeds, UINT32 nspeeds,
                        const uint32_t *loop_limits, UINT32 nloops)
{
    uint32_t i;
    int32_t *sorted_ids = NULL, *texture_ids = NULL;
    float *expanded_xy = NULL;
    MediaGifPlayer *new_players = NULL;
    uint8_t *exists = NULL;
    uint8_t *created = NULL;
    int sorted_result, result = PBE_ERR_INVALID_ARG;
    size_t texture_bytes, player_bytes, position_values;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (!sprite_ids || !asset_ids || !nassets || !xy || !nxy ||
        !wh || !nwh || !rgba || !ncolors || !speeds || !nspeeds ||
        !loop_limits || !nloops || count > INT_MAX ||
        !CheckedMulSize((size_t)nxy, 2u, &position_values) ||
        !CheckedMulSize((size_t)count, sizeof(*texture_ids), &texture_bytes) ||
        !CheckedMulSize((size_t)count, sizeof(*new_players), &player_bytes))
        return PBE_ERR_INVALID_ARG;
    for (size_t p = 0; p < position_values; ++p)
        if (!FiniteF(xy[p])) return PBE_ERR_INVALID_ARG;
    for (UINT32 s = 0u; s < nspeeds; ++s)
        if (!FiniteF(speeds[s]) || speeds[s] <= 0.0f)
            return PBE_ERR_INVALID_ARG;
    sorted_result = MediaSortedIds(sprite_ids, count, &sorted_ids);
    if (sorted_result == 0) return PBE_ERR_OUT_OF_MEMORY;
    if (sorted_result < 0) return PBE_ERR_DUPLICATE_ID;

    texture_ids = (int32_t *)malloc(texture_bytes);
    new_players = (MediaGifPlayer *)calloc(1u, player_bytes);
    exists = (uint8_t *)malloc((size_t)count);
    created = (uint8_t *)calloc((size_t)count, 1u);
    if (nxy < count) {
        size_t expanded_values, expanded_bytes;
        if (!CheckedMulSize((size_t)count, 2u, &expanded_values) ||
            !CheckedMulSize(expanded_values, sizeof(*expanded_xy), &expanded_bytes)) {
            result = PBE_ERR_INVALID_ARG;
            goto gif_sprite_batch_done;
        }
        expanded_xy = (float *)malloc(expanded_bytes);
        if (expanded_xy) {
            for (i = 0; i < count; ++i) {
                const UINT32 source = i % nxy;
                expanded_xy[2u * i] = xy[2u * source];
                expanded_xy[2u * i + 1u] = xy[2u * source + 1u];
            }
        }
    }
    if (!texture_ids || !new_players || !exists || !created ||
        (nxy < count && !expanded_xy)) {
        result = PBE_ERR_OUT_OF_MEMORY;
        goto gif_sprite_batch_done;
    }

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_NOT_INITIALIZED;
        goto gif_sprite_batch_done;
    }
    if (count > UINT32_MAX - g_player_count ||
        (g_limit_players && g_player_count + count > g_limit_players) ||
        !EnsureArray((void **)&g_players, &g_player_capacity,
                     g_player_count + count, sizeof(*g_players)) ||
        !PlayerIndexReserve(g_player_count + count)) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_OUT_OF_MEMORY;
        goto gif_sprite_batch_done;
    }
    /* Verifica gli ID gia' usati dai player in O(count) tramite hash index. */
    for (i = 0; i < count; ++i) {
        if (PlayerFind(sprite_ids[i]) >= 0) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            result = PBE_ERR_DUPLICATE_ID;
            goto gif_sprite_batch_done;
        }
    }
    for (i = 0; i < count; ++i) {
        MediaGifAsset *asset = AssetFind(asset_ids[i % nassets]);
        const float speed = speeds[i % nspeeds];
        if (!asset) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            result = PBE_ERR_NOT_FOUND;
            goto gif_sprite_batch_done;
        }
        if (!FiniteF(speed) || speed <= 0.0f) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            result = PBE_ERR_INVALID_ARG;
            goto gif_sprite_batch_done;
        }
        texture_ids[i] = asset->frames[0].texture_id;
        new_players[i].sprite_id = sprite_ids[i];
        new_players[i].asset_id = asset->id;
        new_players[i].frames = asset->frames;
        new_players[i].frame_count = asset->frame_count;
        new_players[i].speed = speed;
        new_players[i].loop_limit = loop_limits[i % nloops];
        new_players[i].playing = 1u;
    }
    LeaveCriticalSection(&g_lock);

    /* Nessun ID deve gia' esistere nella scena Sprite: evitiamo creazioni
       parziali e manteniamo la batch GIF atomica dal punto di vista pubblico. */
    result = SpriteExistsBatch(sprite_ids, count, exists);
    if (result < 0) {
        LeaveCriticalSection(&g_step_lock);
        goto gif_sprite_batch_done;
    }
    if (result != 0) {
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_DUPLICATE_ID;
        goto gif_sprite_batch_done;
    }

    result = PbeSpriteTexBatchTrackedInternal(sprite_ids, count,
                                   expanded_xy ? expanded_xy : xy, wh, nwh,
                                   texture_ids, count, rgba, ncolors, created);
    if (result != (int)count) {
        /* Il mask contiene soltanto gli ID creati da questa chiamata: non
           rimuove Sprite preesistenti o creati in concorrenza da altri thread. */
        uint32_t created_count = 0u;
        for (i = 0; i < count; ++i)
            if (created[i]) texture_ids[created_count++] = sprite_ids[i];
        if (created_count) {
            int rollback = SpriteRemoveBatch(texture_ids, created_count);
            if (rollback < 0) {
                for (uint32_t j = 0; j < created_count; ++j)
                    (void)SpriteRemove(texture_ids[j]);
            }
        }
        LeaveCriticalSection(&g_step_lock);
        if (result >= 0) result = PBE_ERR_DUPLICATE_ID;
        goto gif_sprite_batch_done;
    }

    EnterCriticalSection(&g_lock);
    for (i = 0; i < count; ++i) {
        g_players[g_player_count + i] = new_players[i];
        PlayerIndexInsert(new_players[i].sprite_id, g_player_count + i);
    }
    g_player_count += count;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    MediaNotify();
    result = (int)count;

gif_sprite_batch_done:
    free(sorted_ids);
    free(texture_ids);
    free(expanded_xy);
    free(new_players);
    free(exists);
    free(created);
    return result;
}

static int MediaGifSetPlaying(int32_t sprite_id, int action)
{
    int index;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    index = PlayerFind(sprite_id);
    if (index < 0) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (action == 0) {
        g_players[index].playing = 0u;
        LeaveCriticalSection(&g_lock);
    } else if (action == 1) {
        g_players[index].playing = 1u;
        LeaveCriticalSection(&g_lock);
    } else {
        int32_t texture_id = g_players[index].frame_count
            ? g_players[index].frames[0].texture_id : -1;
        LeaveCriticalSection(&g_lock);
        if (texture_id >= 0) {
            int texture_result = SpriteSetTex(sprite_id, texture_id);
            if (texture_result < 0) {
                LeaveCriticalSection(&g_step_lock);
                return texture_result;
            }
        }
        EnterCriticalSection(&g_lock);
        index = PlayerFind(sprite_id);
        if (index >= 0) {
            g_players[index].frame_index = 0u;
            g_players[index].completed_loops = 0u;
            g_players[index].elapsed_ms = 0.0;
            g_players[index].playing = 0u;
        }
        LeaveCriticalSection(&g_lock);
    }
    LeaveCriticalSection(&g_step_lock);
    MediaNotify();
    return PBE_OK;
}

int MediaGifPause(int32_t sprite_id) { return MediaGifSetPlaying(sprite_id, 0); }
int MediaGifResume(int32_t sprite_id) { return MediaGifSetPlaying(sprite_id, 1); }
int MediaGifStop(int32_t sprite_id) { return MediaGifSetPlaying(sprite_id, 2); }

int MediaGifSetFrame(int32_t sprite_id, uint32_t frame_index)
{
    int index, result;
    int32_t texture_id;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    index = PlayerFind(sprite_id);
    if (index < 0) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_NOT_FOUND;
    }
    if (frame_index >= g_players[index].frame_count) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_INVALID_ARG;
    }
    texture_id = g_players[index].frames[frame_index].texture_id;
    LeaveCriticalSection(&g_lock);
    result = SpriteSetTex(sprite_id, texture_id);
    if (result < 0) {
        LeaveCriticalSection(&g_step_lock);
        return result;
    }
    EnterCriticalSection(&g_lock);
    index = PlayerFind(sprite_id);
    if (index >= 0) {
        g_players[index].frame_index = frame_index;
        g_players[index].elapsed_ms = 0.0;
    }
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    MediaNotify();
    return PBE_OK;
}

int MediaGifSetSpeed(int32_t sprite_id, float speed)
{
    int index;
    if (!FiniteF(speed) || speed <= 0.0f) return PBE_ERR_INVALID_ARG;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    index = PlayerFind(sprite_id);
    if (index < 0) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_NOT_FOUND;
    }
    g_players[index].speed = speed;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    MediaNotify();
    return PBE_OK;
}

static int MediaGifSetPlayingBatch(uint32_t count, const int32_t *sprite_ids,
                                   int action)
{
    uint32_t i, matched = 0u;
    int32_t *sorted_ids = NULL, *matched_ids = NULL, *texture_ids = NULL;
    int sorted_result, result = PBE_ERR_INVALID_ARG;
    size_t matched_bytes;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (!sprite_ids || count > INT_MAX ||
        !CheckedMulSize((size_t)count, sizeof(*matched_ids), &matched_bytes))
        return PBE_ERR_INVALID_ARG;
    sorted_result = MediaSortedIds(sprite_ids, count, &sorted_ids);
    if (sorted_result == 0) return PBE_ERR_OUT_OF_MEMORY;
    if (sorted_result < 0) return PBE_ERR_DUPLICATE_ID;
    if (action == 2) {
        matched_ids = (int32_t *)malloc(matched_bytes);
        texture_ids = (int32_t *)malloc(matched_bytes);
        if (!matched_ids || !texture_ids) {
            result = PBE_ERR_OUT_OF_MEMORY;
            goto gif_state_batch_done;
        }
    }

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        result = PBE_ERR_NOT_INITIALIZED;
        goto gif_state_batch_done;
    }
    for (i = 0; i < count; ++i) {
        int player_idx = PlayerFind(sprite_ids[i]);
        MediaGifPlayer *player;
        if (player_idx < 0) continue;
        player = &g_players[(uint32_t)player_idx];
        if (action == 2) {
            if (!player->frame_count || !player->frames) {
                LeaveCriticalSection(&g_lock);
                LeaveCriticalSection(&g_step_lock);
                result = PBE_ERR_NOT_FOUND;
                goto gif_state_batch_done;
            }
            matched_ids[matched] = player->sprite_id;
            texture_ids[matched] = player->frames[0].texture_id;
        } else {
            player->playing = (uint8_t)(action == 1);
        }
        ++matched;
    }
    LeaveCriticalSection(&g_lock);
    if (action == 2 && matched) {
        result = SpriteSetTexBatch(matched_ids, matched, texture_ids, matched);
        if (result != (int)matched) {
            LeaveCriticalSection(&g_step_lock);
            if (result >= 0) result = PBE_ERR_NOT_FOUND;
            goto gif_state_batch_done;
        }
        EnterCriticalSection(&g_lock);
        for (i = 0; i < matched; ++i) {
            int player_idx = PlayerFind(matched_ids[i]);
            if (player_idx >= 0) {
                MediaGifPlayer *player = &g_players[(uint32_t)player_idx];
                player->frame_index = 0u;
                player->completed_loops = 0u;
                player->elapsed_ms = 0.0;
                player->playing = 0u;
            }
        }
        LeaveCriticalSection(&g_lock);
    }
    LeaveCriticalSection(&g_step_lock);
    if (matched) MediaNotify();
    result = (int)matched;

gif_state_batch_done:
    free(sorted_ids);
    free(matched_ids);
    free(texture_ids);
    return result;
}

int MediaGifPauseBatch(const int32_t *sprite_ids, uint32_t count)
{
    return MediaGifSetPlayingBatch(count, sprite_ids, 0);
}

int MediaGifResumeBatch(const int32_t *sprite_ids, uint32_t count)
{
    return MediaGifSetPlayingBatch(count, sprite_ids, 1);
}

int MediaGifStopBatch(const int32_t *sprite_ids, uint32_t count)
{
    return MediaGifSetPlayingBatch(count, sprite_ids, 2);
}

int MediaGifRemoveSpriteBatch(const int32_t *sprite_ids, uint32_t count)
{
    uint32_t i, matched = 0u;
    int32_t *sorted_ids = NULL, *matched_ids = NULL;
    int sorted_result, sprite_result;
    size_t matched_bytes;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (!sprite_ids || count > INT_MAX ||
        !CheckedMulSize((size_t)count, sizeof(*matched_ids), &matched_bytes))
        return PBE_ERR_INVALID_ARG;
    sorted_result = MediaSortedIds(sprite_ids, count, &sorted_ids);
    if (sorted_result == 0) return PBE_ERR_OUT_OF_MEMORY;
    if (sorted_result < 0) return PBE_ERR_DUPLICATE_ID;
    matched_ids = (int32_t *)malloc(matched_bytes);
    if (!matched_ids) {
        free(sorted_ids);
        return PBE_ERR_OUT_OF_MEMORY;
    }

    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        free(sorted_ids);
        free(matched_ids);
        return PBE_ERR_NOT_INITIALIZED;
    }
    for (i = 0; i < count; ++i) {
        if (PlayerFind(sprite_ids[i]) >= 0)
            matched_ids[matched++] = sprite_ids[i];
    }
    LeaveCriticalSection(&g_lock);
    if (!matched) {
        LeaveCriticalSection(&g_step_lock);
        free(sorted_ids);
        free(matched_ids);
        return 0;
    }

    /* Rimuove tutti gli Sprite corrispondenti con un'unica chiamata nativa. */
    sprite_result = SpriteRemoveBatch(matched_ids, matched);
    if (sprite_result < 0) {
        LeaveCriticalSection(&g_step_lock);
        free(sorted_ids);
        free(matched_ids);
        return sprite_result;
    }

    EnterCriticalSection(&g_lock);
    for (i = 0; i < matched; ++i) {
        int player_idx = PlayerFind(matched_ids[i]);
        if (player_idx >= 0)
            PlayerRemoveAtLocked((uint32_t)player_idx);
    }
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    free(sorted_ids);
    free(matched_ids);
    MediaNotify();
    return (int)matched;
}

int MediaGifExistsBatch(const int32_t *sprite_ids, uint32_t count,
                        uint8_t *out)
{
    uint32_t i;
    int found = 0;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (!count) return 0;
    if (!sprite_ids || !out || count > INT_MAX) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    for (i = 0; i < count; ++i) {
        out[i] = (uint8_t)(PlayerFind(sprite_ids[i]) >= 0);
        found += out[i] != 0u;
    }
    LeaveCriticalSection(&g_lock);
    return found;
}

int MediaGifExists(int32_t sprite_id)
{
    int result;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    result = PlayerFind(sprite_id) >= 0;
    LeaveCriticalSection(&g_lock);
    return result;
}

int MediaGifRemoveSprite(int32_t sprite_id)
{
    int result = MediaGifRemoveSpriteBatch(&sprite_id, 1u);
    if (result < 0) return result;
    return result ? PBE_OK : PBE_ERR_NOT_FOUND;
}

int MediaGifUnload(int32_t asset_id)
{
    int index;
    MediaGifAsset *asset;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    index = -1;
    asset = AssetFind(asset_id);
    if (!asset) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_NOT_FOUND;
    }
    for (uint32_t i = 0; i < g_player_count; ++i) {
        if (g_players[i].asset_id == asset_id) {
            LeaveCriticalSection(&g_lock);
            LeaveCriticalSection(&g_step_lock);
            return PBE_ERR_INVALID_ARG;
        }
    }
    index = (int)(asset - g_assets);
    LeaveCriticalSection(&g_lock);
    for (uint32_t i = 0; i < asset->frame_count; ++i) {
        if (asset->frames[i].texture_id >= 0) {
            int result = SpriteUnload(asset->frames[i].texture_id);
            if (result < 0) {
                LeaveCriticalSection(&g_step_lock);
                return result;
            }
            asset->frames[i].texture_id = -1;
        }
    }
    EnterCriticalSection(&g_lock);
    free(g_assets[index].frames);
    if ((uint32_t)index + 1u < g_asset_count)
        memmove(&g_assets[index], &g_assets[index + 1u],
                (size_t)(g_asset_count - (uint32_t)index - 1u) * sizeof(*g_assets));
    --g_asset_count;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    return PBE_OK;
}

int PbeMediaAttach(PbeNotifyFn notify, void *ctx)
{
    if (!MediaEnsure()) return 0;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (!g_attached) {
        g_next_asset_id = 1;
        g_clock_valid = 0;
    }
    g_notify = notify;
    g_notify_ctx = ctx;
    g_attached = 1;
    PbeSpriteSetRemoveHook(MediaSpritesRemoved);
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
    return 1;
}

void PbeMediaDetach(void)
{
    if (!MediaEnsure()) return;
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    PbeSpriteSetRemoveHook(NULL);
    for (uint32_t i = 0; i < g_asset_count; ++i)
        free(g_assets[i].frames);
    /* Libera anche gli array di supporto: prima sopravvivevano alla chiusura. */
    free(g_assets); g_assets = NULL; g_asset_capacity = 0u;
    free(g_players); g_players = NULL; g_player_capacity = 0u;
    free(g_player_index); g_player_index = NULL;
    g_player_index_capacity = 0u; g_player_index_count = 0u;
    g_player_index_used = 0u;
    free(g_changes); g_changes = NULL; g_change_record_capacity = 0u;
    free(g_change_ids); g_change_ids = NULL; g_change_id_capacity = 0u;
    free(g_change_textures); g_change_textures = NULL; g_change_texture_capacity = 0u;
    g_asset_count = 0u;
    g_player_count = 0u;
    g_notify = NULL;
    g_notify_ctx = NULL;
    g_attached = 0;
    g_clock_valid = 0;
    LeaveCriticalSection(&g_lock);
    LeaveCriticalSection(&g_step_lock);
}

void PbeMediaResetClock(void)
{
    LARGE_INTEGER now;
    if (!MediaEnsure() || !QueryPerformanceCounter(&now)) return;
    EnterCriticalSection(&g_lock);
    g_last_counter = now;
    g_clock_valid = 1;
    LeaveCriticalSection(&g_lock);
}

int PbeMediaHasMotion(void)
{
    int active;
    if (!MediaEnsure()) return 0;
    EnterCriticalSection(&g_lock);
    active = 0;
    for (uint32_t i = 0; i < g_player_count; ++i)
        if (g_players[i].playing) { active = 1; break; }
    LeaveCriticalSection(&g_lock);
    return active;
}

int PbeMediaMotionStepDt(double dt_in)
{
    LARGE_INTEGER now;
    double dt_ms = 0.0;
    uint32_t changed = 0u;
    int result = 0;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    if (isfinite(dt_in) && dt_in > 0.0) {
        dt_ms = dt_in * 1000.0;
        if (dt_ms > 250.0) dt_ms = 250.0;
    }
    EnterCriticalSection(&g_step_lock);
    EnterCriticalSection(&g_lock);
    if (QueryPerformanceCounter(&now)) {
        g_last_counter = now;
        g_clock_valid = 1;
    }
    if (!EnsureArray((void **)&g_changes, &g_change_record_capacity,
                     g_player_count, sizeof(*g_changes)) ||
        !EnsureArray((void **)&g_change_ids, &g_change_id_capacity,
                     g_player_count, sizeof(*g_change_ids)) ||
        !EnsureArray((void **)&g_change_textures, &g_change_texture_capacity,
                     g_player_count, sizeof(*g_change_textures))) {
        LeaveCriticalSection(&g_lock);
        LeaveCriticalSection(&g_step_lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    for (uint32_t i = 0; i < g_player_count; ++i) {
        MediaGifPlayer *player = &g_players[i];
        MediaGifFrame *frames = player->frames;
        uint32_t frame_count = player->frame_count;
        uint32_t previous_frame;
        if (!frames || !frame_count || !player->playing) continue;
        previous_frame = player->frame_index;
        player->elapsed_ms += dt_ms * (double)player->speed;
        if (player->elapsed_ms >= (double)frames[player->frame_index].duration_ms) {
            double loop_ms = 0.0;
            for (uint32_t f = 0u; f < frame_count; ++f)
                loop_ms += (double)frames[f].duration_ms;
            while (player->playing &&
                   player->elapsed_ms >= (double)frames[player->frame_index].duration_ms) {
                player->elapsed_ms -= (double)frames[player->frame_index].duration_ms;
                if (player->frame_index + 1u < frame_count) {
                    ++player->frame_index;
                } else {
                    ++player->completed_loops;
                    if (player->loop_limit &&
                        player->completed_loops >= player->loop_limit) {
                        player->playing = 0u;
                        player->frame_index = frame_count - 1u;
                        player->elapsed_ms = 0.0;
                        break;
                    }
                    player->frame_index = 0u;
                    if (loop_ms > 0.0 && player->elapsed_ms >= loop_ms) {
                        double full_loops = floor(player->elapsed_ms / loop_ms);
                        if (player->loop_limit) {
                            uint64_t rem = (uint64_t)(player->loop_limit - player->completed_loops);
                            if (full_loops >= (double)rem) {
                                player->completed_loops = player->loop_limit;
                                player->playing = 0u;
                                player->frame_index = frame_count - 1u;
                                player->elapsed_ms = 0.0;
                                break;
                            }
                            player->completed_loops += (uint32_t)full_loops;
                        } else {
                            player->completed_loops += (uint32_t)fmod(full_loops, 4294967296.0);
                        }
                        player->elapsed_ms = fmod(player->elapsed_ms, loop_ms);
                        if (player->elapsed_ms < 0.0) player->elapsed_ms = 0.0;
                    }
                }
            }
        }
        if (player->frame_index != previous_frame) {
            g_changes[changed].sprite_id = player->sprite_id;
            g_changes[changed].texture_id =
                frames[player->frame_index].texture_id;
            ++changed;
        }
    }
    for (uint32_t i = 0; i < changed; ++i) {
        g_change_ids[i] = g_changes[i].sprite_id;
        g_change_textures[i] = g_changes[i].texture_id;
    }
    LeaveCriticalSection(&g_lock);
    if (changed) {
        result = SpriteSetTexBatch(g_change_ids, changed, g_change_textures, changed);
        if (result < 0) {
            LeaveCriticalSection(&g_step_lock);
            return result;
        }
    }
    LeaveCriticalSection(&g_step_lock);
    return changed ? 1 : 0;
}

int PbeMediaMotionStep(void)
{
    LARGE_INTEGER now;
    double dt = 0.0;
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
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
    return PbeMediaMotionStepDt(dt);
}

int MediaSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_MEDIA_LIMIT_FRAMES:
        g_limit_frames = value;
        return PBE_OK;
    case PBE_MEDIA_LIMIT_CANVAS_BYTES:
        g_limit_canvas_bytes = value;
        return PBE_OK;
    case PBE_MEDIA_LIMIT_DIM:
        if (value == 0u) { g_limit_dim = MEDIA_MAX_DIM; return PBE_OK; }
        if (value > (uint64_t)MEDIA_MAX_DIM) return PBE_ERR_INVALID_ARG;
        g_limit_dim = (uint32_t)value;
        return PBE_OK;
    case PBE_MEDIA_LIMIT_ASSETS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_assets = (uint32_t)value;
        return PBE_OK;
    case PBE_MEDIA_LIMIT_PLAYERS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_players = (uint32_t)value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int MediaGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_MEDIA_LIMIT_FRAMES: *out_value = g_limit_frames; return PBE_OK;
    case PBE_MEDIA_LIMIT_CANVAS_BYTES: *out_value = g_limit_canvas_bytes; return PBE_OK;
    case PBE_MEDIA_LIMIT_DIM: *out_value = (uint64_t)g_limit_dim; return PBE_OK;
    case PBE_MEDIA_LIMIT_ASSETS: *out_value = (uint64_t)g_limit_assets; return PBE_OK;
    case PBE_MEDIA_LIMIT_PLAYERS: *out_value = (uint64_t)g_limit_players; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int MediaReserve(uint32_t assets, uint32_t players)
{
    if (!MediaEnsure()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (assets) {
        if ((g_limit_assets && assets > g_limit_assets) ||
            !EnsureArray((void **)&g_assets, &g_asset_capacity, assets, sizeof(*g_assets))) {
            LeaveCriticalSection(&g_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    if (players) {
        if ((g_limit_players && players > g_limit_players) ||
            !EnsureArray((void **)&g_players, &g_player_capacity, players, sizeof(*g_players)) ||
            !PlayerIndexReserve(players)) {
            LeaveCriticalSection(&g_lock);
            return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int MediaMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!MediaEnsure()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    bytes += (uint64_t)g_asset_capacity * sizeof(MediaGifAsset);
    bytes += (uint64_t)g_player_capacity * sizeof(MediaGifPlayer);
    bytes += (uint64_t)g_player_index_capacity * sizeof(MediaPlayerIndexEntry);
    for (uint32_t i = 0; i < g_asset_count; ++i)
        bytes += (uint64_t)g_assets[i].frame_count * sizeof(MediaGifFrame);
    if (g_attached) flags |= 2u;
    out8[0] = bytes;
    out8[1] = 0u;
    out8[2] = (uint64_t)g_asset_capacity;
    out8[3] = (uint64_t)g_asset_count;
    out8[4] = (uint64_t)g_player_capacity;
    out8[5] = (uint64_t)g_player_count;
    out8[6] = g_limit_frames;
    out8[7] = flags;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}
