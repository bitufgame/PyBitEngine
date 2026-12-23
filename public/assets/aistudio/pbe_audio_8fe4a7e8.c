#define PBE_AUDIO_BUILD
#define WIN32_LEAN_AND_MEAN
#define COBJMACROS

#include <windows.h>
#include <objbase.h>
#include <mfapi.h>
#include <mfidl.h>
#include <mfreadwrite.h>
#include <xaudio2.h>
#include <mmreg.h>
#include <limits.h>
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include "pbe_audio.h"
#include "pbe_mem.inc"

#define PBE_OK                  0
#define PBE_ERR_NOT_INITIALIZED (-1)
#define PBE_ERR_DUPLICATE_ID    (-2)
#define PBE_ERR_NOT_FOUND       (-3)
#define PBE_ERR_OUT_OF_MEMORY   (-4)
#define PBE_ERR_INVALID_ARG     (-5)
#define AUDIO_MAX_PCM_BYTES (2u * 1024u * 1024u * 1024u)
#define AUDIO_HW_MAX_PCM_BYTES (UINT32_MAX - 16u)
#define AUDIO_INITIAL_CAPACITY (64u * 1024u)
#define AUDIO_WAV_TRY_MF 1
#define PBE_AUDIO_LIMIT_PCM_BYTES            0u
#define PBE_AUDIO_LIMIT_TRACKS               1u
#define PBE_AUDIO_LIMIT_VOICES               2u
#define PBE_AUDIO_LIMIT_DECODE_INITIAL_BYTES 3u
static uint64_t g_limit_pcm_bytes = AUDIO_MAX_PCM_BYTES;
static uint32_t g_limit_tracks;
static uint32_t g_limit_voices;
static size_t g_limit_decode_initial = AUDIO_INITIAL_CAPACITY;
static inline size_t AudioLimitPcmBytes(void)
{
    if (!g_limit_pcm_bytes || g_limit_pcm_bytes > (uint64_t)AUDIO_HW_MAX_PCM_BYTES)
        return (size_t)AUDIO_HW_MAX_PCM_BYTES;
    return (size_t)g_limit_pcm_bytes;
}

typedef HRESULT (WINAPI *PBE_MFStartupFn)(ULONG, DWORD);
typedef HRESULT (WINAPI *PBE_MFShutdownFn)(void);
typedef HRESULT (WINAPI *PBE_MFCreateMediaTypeFn)(IMFMediaType **);
typedef HRESULT (WINAPI *PBE_MFCreateWaveFormatExFromMFMediaTypeFn)(
    IMFMediaType *, WAVEFORMATEX **, UINT32 *, UINT32);
typedef HRESULT (WINAPI *PBE_MFCreateSourceReaderFromURLFn)(
    LPCWSTR, IMFAttributes *, IMFSourceReader **);

#define AUDIO_STREAM_BUFFERS     3u
#define AUDIO_STREAM_CHUNK_BYTES (64u * 1024u)
#define AUDIO_MIN_PITCH          0.0625f
#define AUDIO_MAX_PITCH          4.0f

typedef struct AudioTrack {
    int32_t id;
    BYTE *pcm;
    UINT32 pcm_bytes;
    uint8_t pcm_is_vm;
    WAVEFORMATEX *format;
    float pitch;
    uint32_t bus;
    uint16_t tag;
} AudioTrack;

typedef struct AudioVoice {
    int32_t track_id;
    IXAudio2SourceVoice *voice;
    int paused;
    int is_oneshot;
    float volume;
    float pan;
    float pitch;
    uint32_t bus;
} AudioVoice;

typedef struct AudioStream AudioStream;
typedef struct AudioStreamCb {
    IXAudio2VoiceCallbackVtbl *lpVtbl;
    AudioStream *stream;
} AudioStreamCb;

struct AudioStream {
    int32_t id;
    wchar_t *path;
    WAVEFORMATEX *format;
    IXAudio2SourceVoice *voice;
    AudioStreamCb cb;
    BYTE *chunks[AUDIO_STREAM_BUFFERS];
    UINT32 chunk_len[AUDIO_STREAM_BUFFERS];
    uint32_t next_chunk;
    HANDLE thread;
    HANDLE wake_event;
    HANDLE ready_event;
    volatile LONG stop_req;
    volatile LONG paused;
    volatile LONG loop;
    volatile LONG eof;
    volatile LONG active;
    int init_result;
    float volume;
    float pan;
    float pitch;
    uint32_t bus;
    uint16_t tag;
    uint64_t generation;
};

static INIT_ONCE g_once = INIT_ONCE_STATIC_INIT;
static CRITICAL_SECTION g_lock;
static CONDITION_VARIABLE g_decode_cv = CONDITION_VARIABLE_INIT;
static AudioTrack *g_tracks;
static uint32_t g_track_count;
static uint32_t g_track_capacity;
static int32_t g_next_track_id = 1;
static int g_mf_started;
static int g_com_initialized;
static DWORD g_com_thread_id;
static int g_shutting_down;
static uint32_t g_active_decodes;
static HMODULE g_mfplat_dll;
static HMODULE g_mfreadwrite_dll;
static PBE_MFStartupFn pMFStartup;
static PBE_MFShutdownFn pMFShutdown;
static PBE_MFCreateMediaTypeFn pMFCreateMediaType;
static PBE_MFCreateWaveFormatExFromMFMediaTypeFn pMFCreateWaveFormatExFromMFMediaType;
static PBE_MFCreateSourceReaderFromURLFn pMFCreateSourceReaderFromURL;
static IXAudio2 *g_engine;
static IXAudio2MasteringVoice *g_master_voice;
static IXAudio2SubmixVoice *g_bus_voices[3]; /* 0=MUSIC, 1=SFX, 2=UI */
static float g_bus_volumes[4] = {1.0f, 1.0f, 1.0f, 1.0f};
static AudioVoice *g_voices;
static uint32_t g_voice_count;
static uint32_t g_voice_capacity;
static AudioStream **g_streams;
static uint32_t g_stream_count;
static uint32_t g_stream_capacity;
static UINT32 g_output_channels = 2u;
static UINT32 g_output_sample_rate = 48000u;
static uint64_t g_engine_generation;
static uint64_t g_audio_peak_bytes;
static uint16_t g_audio_active_tag;
static volatile LONG g_audio_lost;

/* ========================================================================= */
/* Engine callback for device disconnect / critical error recovery           */
/* ========================================================================= */
static void STDMETHODCALLTYPE EngineCb_OnProcessingPassStart(IXAudio2EngineCallback *self) { (void)self; }
static void STDMETHODCALLTYPE EngineCb_OnProcessingPassEnd(IXAudio2EngineCallback *self) { (void)self; }
static void STDMETHODCALLTYPE EngineCb_OnCriticalError(IXAudio2EngineCallback *self, HRESULT error)
{
    (void)self;
    (void)error;
    InterlockedExchange(&g_audio_lost, 1);
}

static IXAudio2EngineCallbackVtbl g_engine_cb_vtbl = {
    EngineCb_OnProcessingPassStart,
    EngineCb_OnProcessingPassEnd,
    EngineCb_OnCriticalError
};
static IXAudio2EngineCallback g_engine_cb = { &g_engine_cb_vtbl };

/* ========================================================================= */
/* Volume fade entries & lazy worker thread                                  */
/* ========================================================================= */
typedef struct AudioFadeEntry {
    int32_t id;
    int is_stream;
    float start_vol;
    float target_vol;
    double duration_s;
    LARGE_INTEGER start_qpc;
} AudioFadeEntry;

static AudioFadeEntry *g_fades;
static uint32_t g_fade_count;
static uint32_t g_fade_capacity;
static HANDLE g_fade_thread;
static volatile LONG g_fade_stop;
static LARGE_INTEGER g_fade_freq;

static IXAudio2Voice *AudioBusVoiceLocked(uint32_t bus)
{
    if (bus >= 1u && bus <= 3u && g_bus_voices[bus - 1u])
        return (IXAudio2Voice *)g_bus_voices[bus - 1u];
    return (IXAudio2Voice *)g_master_voice;
}

static void STDMETHODCALLTYPE StreamCb_OnVoiceProcessingPassStart(IXAudio2VoiceCallback *self, UINT32 bytes) { (void)self; (void)bytes; }
static void STDMETHODCALLTYPE StreamCb_OnVoiceProcessingPassEnd(IXAudio2VoiceCallback *self) { (void)self; }
static void STDMETHODCALLTYPE StreamCb_OnStreamEnd(IXAudio2VoiceCallback *self) {
    AudioStreamCb *cb = (AudioStreamCb *)self;
    if (cb && cb->stream && cb->stream->wake_event) SetEvent(cb->stream->wake_event);
}
static void STDMETHODCALLTYPE StreamCb_OnBufferStart(IXAudio2VoiceCallback *self, void *ctx) { (void)self; (void)ctx; }
static void STDMETHODCALLTYPE StreamCb_OnBufferEnd(IXAudio2VoiceCallback *self, void *ctx) {
    (void)ctx;
    AudioStreamCb *cb = (AudioStreamCb *)self;
    if (cb && cb->stream && cb->stream->wake_event) SetEvent(cb->stream->wake_event);
}
static void STDMETHODCALLTYPE StreamCb_OnLoopEnd(IXAudio2VoiceCallback *self, void *ctx) { (void)self; (void)ctx; }
static void STDMETHODCALLTYPE StreamCb_OnVoiceError(IXAudio2VoiceCallback *self, void *ctx, HRESULT hr) { (void)self; (void)ctx; (void)hr; }

static IXAudio2VoiceCallbackVtbl g_stream_cb_vtbl = {
    StreamCb_OnVoiceProcessingPassStart,
    StreamCb_OnVoiceProcessingPassEnd,
    StreamCb_OnStreamEnd,
    StreamCb_OnBufferStart,
    StreamCb_OnBufferEnd,
    StreamCb_OnLoopEnd,
    StreamCb_OnVoiceError
};

static uint64_t AudioCurrentBytesLocked(void)
{
    uint64_t bytes = (uint64_t)g_track_capacity * sizeof(AudioTrack);
    bytes += (uint64_t)g_voice_capacity * sizeof(AudioVoice);
    bytes += (uint64_t)g_stream_capacity * sizeof(AudioStream *);
    for (uint32_t i = 0; i < g_track_count; ++i)
        bytes += (uint64_t)g_tracks[i].pcm_bytes;
    for (uint32_t i = 0; i < g_stream_count; ++i)
        bytes += (uint64_t)sizeof(AudioStream) + (uint64_t)AUDIO_STREAM_BUFFERS * AUDIO_STREAM_CHUNK_BYTES;
    return bytes;
}

static AudioStream *AudioFindStreamLocked(int32_t id)
{
    for (uint32_t i = 0; i < g_stream_count; ++i)
        if (g_streams[i] && g_streams[i]->id == id) return g_streams[i];
    return NULL;
}

static int AudioStreamDetachLocked(int32_t id, AudioStream **out_stream)
{
    *out_stream = NULL;
    for (uint32_t i = 0; i < g_stream_count; ++i) {
        if (g_streams[i] && g_streams[i]->id == id) {
            *out_stream = g_streams[i];
            InterlockedExchange(&(*out_stream)->stop_req, 1);
            if ((*out_stream)->wake_event) SetEvent((*out_stream)->wake_event);
            if (i + 1u < g_stream_count)
                memmove(&g_streams[i], &g_streams[i + 1u],
                        (size_t)(g_stream_count - i - 1u) * sizeof(AudioStream *));
            --g_stream_count;
            return 1;
        }
    }
    return 0;
}

static void AudioStreamJoinAndDestroy(AudioStream *st)
{
    if (!st) return;
    InterlockedExchange(&st->stop_req, 1);
    if (st->wake_event) SetEvent(st->wake_event);
    if (st->thread) {
        WaitForSingleObject(st->thread, INFINITE);
        CloseHandle(st->thread);
        st->thread = NULL;
    }
    EnterCriticalSection(&g_lock);
    if (st->voice) {
        IXAudio2SourceVoice_Stop(st->voice, 0, XAUDIO2_COMMIT_NOW);
        IXAudio2SourceVoice_FlushSourceBuffers(st->voice);
        IXAudio2SourceVoice_DestroyVoice(st->voice);
        st->voice = NULL;
    }
    LeaveCriticalSection(&g_lock);
    for (uint32_t i = 0; i < AUDIO_STREAM_BUFFERS; ++i) free(st->chunks[i]);
    if (st->format) CoTaskMemFree(st->format);
    if (st->wake_event) CloseHandle(st->wake_event);
    if (st->ready_event) CloseHandle(st->ready_event);
    free(st->path);
    free(st);
}

static int AudioLoadProc(HMODULE module, const char *name, void *dest)
{
    FARPROC proc = GetProcAddress(module, name);
    if (!proc) return 0;
    memcpy(dest, &proc, sizeof(proc));
    return 1;
}

static void AudioUnloadMfLocked(void)
{
    if (g_mf_started) {
        if (pMFShutdown) (void)pMFShutdown();
        g_mf_started = 0;
    }
    pMFStartup = NULL;
    pMFShutdown = NULL;
    pMFCreateMediaType = NULL;
    pMFCreateWaveFormatExFromMFMediaType = NULL;
    pMFCreateSourceReaderFromURL = NULL;
    if (g_mfreadwrite_dll) {
        FreeLibrary(g_mfreadwrite_dll);
        g_mfreadwrite_dll = NULL;
    }
    if (g_mfplat_dll) {
        FreeLibrary(g_mfplat_dll);
        g_mfplat_dll = NULL;
    }
}

static int AudioEnsureMfLocked(void)
{
    HRESULT hr;
    if (g_mf_started) return 1;
    g_mfplat_dll = LoadLibraryW(L"MFPlat.dll");
    g_mfreadwrite_dll = LoadLibraryW(L"MFReadWrite.dll");
    if (!g_mfplat_dll || !g_mfreadwrite_dll ||
        !AudioLoadProc(g_mfplat_dll, "MFStartup", &pMFStartup) ||
        !AudioLoadProc(g_mfplat_dll, "MFShutdown", &pMFShutdown) ||
        !AudioLoadProc(g_mfplat_dll, "MFCreateMediaType", &pMFCreateMediaType) ||
        !AudioLoadProc(g_mfplat_dll, "MFCreateWaveFormatExFromMFMediaType",
                       &pMFCreateWaveFormatExFromMFMediaType) ||
        !AudioLoadProc(g_mfreadwrite_dll, "MFCreateSourceReaderFromURL",
                       &pMFCreateSourceReaderFromURL)) {
        AudioUnloadMfLocked();
        return 0;
    }
    hr = pMFStartup(MF_VERSION, MFSTARTUP_FULL);
    if (FAILED(hr)) {
        AudioUnloadMfLocked();
        return 0;
    }
    g_mf_started = 1;
    return 1;
}

static BOOL CALLBACK AudioInitializeLock(PINIT_ONCE once, PVOID parameter,
                                         PVOID *context)
{
    (void)once;
    (void)parameter;
    (void)context;
    InitializeCriticalSection(&g_lock);
    return TRUE;
}

static int AudioEnsureLock(void)
{
    return InitOnceExecuteOnce(&g_once, AudioInitializeLock, NULL, NULL) != 0;
}

static int AudioTracksReserve(uint32_t needed)
{
    uint32_t capacity = g_track_capacity ? g_track_capacity : 8u;
    AudioTrack *grown;
    if (g_limit_tracks && needed > g_limit_tracks) return 0;
    if (needed <= g_track_capacity) return 1;
    while (capacity < needed) {
        if (capacity > UINT32_MAX / 2u) {
            capacity = needed;
            break;
        }
        capacity *= 2u;
    }
    if (g_limit_tracks && capacity > g_limit_tracks) capacity = g_limit_tracks;
    if (capacity > UINT32_MAX / sizeof(*g_tracks)) return 0;
    grown = (AudioTrack *)realloc(g_tracks, (size_t)capacity * sizeof(*g_tracks));
    if (!grown) return 0;
    g_tracks = grown;
    g_track_capacity = capacity;
    return 1;
}

static int AudioBufferAppend(BYTE **data, size_t *length, size_t *capacity,
                             uint8_t *used_vm,
                             const BYTE *source, size_t source_bytes)
{
    size_t max_pcm = AudioLimitPcmBytes();
    size_t needed;
    size_t next;
    BYTE *grown;
    if (!source_bytes) return PBE_OK;
    if (*length > max_pcm || source_bytes > max_pcm - *length)
        return PBE_AUDIO_ERR_DECODE;
    needed = *length + source_bytes;
    if (needed > *capacity) {
        next = *capacity ? *capacity : g_limit_decode_initial;
        while (next < needed) {
            if (next > max_pcm / 2u) {
                next = max_pcm;
                break;
            }
            next *= 2u;
        }
        grown = (BYTE *)PbeMemReallocBytes(*data, *capacity, next, used_vm);
        if (!grown) return PBE_ERR_OUT_OF_MEMORY;
        *data = grown;
        *capacity = next;
    }
    memcpy(*data + *length, source, source_bytes);
    *length = needed;
    return PBE_OK;
}

static AudioTrack *AudioFindTrack(int32_t id)
{
    for (uint32_t i = 0; i < g_track_count; ++i)
        if (g_tracks[i].id == id) return &g_tracks[i];
    return NULL;
}

static uint16_t AudioReadU16LE(const BYTE *p)
{
    return (uint16_t)((uint16_t)p[0] | ((uint16_t)p[1] << 8));
}

static uint32_t AudioReadU32LE(const BYTE *p)
{
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) |
           ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static int AudioReadExact(HANDLE file, void *dst, DWORD bytes)
{
    BYTE *out = (BYTE *)dst;
    DWORD done = 0;
    while (done < bytes) {
        DWORD chunk = 0;
        if (!ReadFile(file, out + done, bytes - done, &chunk, NULL) || chunk == 0)
            return 0;
        done += chunk;
    }
    return 1;
}

static int AudioSkipBytes(HANDLE file, uint64_t bytes)
{
    LARGE_INTEGER dist;
    if (!bytes) return 1;
    if (bytes > (uint64_t)INT64_MAX) return 0;
    dist.QuadPart = (LONGLONG)bytes;
    return SetFilePointerEx(file, dist, NULL, FILE_CURRENT) != 0;
}

static int AudioDecodeWavFile(const wchar_t *path, BYTE **out_pcm,
                              UINT32 *out_pcm_bytes, uint8_t *out_vm,
                              WAVEFORMATEX **out_format)
{
    static const BYTE kSubformatPcm[16] = {
        0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10, 0x00,
        0x80, 0x00, 0x00, 0xAA, 0x00, 0x38, 0x9B, 0x71
    };
    static const BYTE kSubformatFloat[16] = {
        0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10, 0x00,
        0x80, 0x00, 0x00, 0xAA, 0x00, 0x38, 0x9B, 0x71
    };
    HANDLE file = INVALID_HANDLE_VALUE;
    LARGE_INTEGER file_size_li;
    uint64_t file_size;
    BYTE riff_hdr[12];
    int have_fmt = 0;
    int have_data = 0;
    WORD fmt_tag = 0;
    WORD fmt_channels = 0;
    DWORD fmt_sample_rate = 0;
    WORD fmt_block_align = 0;
    WORD fmt_bits = 0;
    BYTE *pcm = NULL;
    UINT32 pcm_bytes = 0;
    uint8_t pcm_vm = 0u;
    WAVEFORMATEX *format = NULL;
    int result = PBE_AUDIO_ERR_DECODE;

    *out_pcm = NULL;
    *out_pcm_bytes = 0;
    if (out_vm) *out_vm = 0u;
    *out_format = NULL;

    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    file = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ, NULL,
                       OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) {
        DWORD error = GetLastError();
        if (error == ERROR_FILE_NOT_FOUND || error == ERROR_PATH_NOT_FOUND)
            return PBE_ERR_NOT_FOUND;
        return PBE_AUDIO_ERR_DECODE;
    }
    if (!GetFileSizeEx(file, &file_size_li) || file_size_li.QuadPart < 12)
        goto done;
    file_size = (uint64_t)file_size_li.QuadPart;
    if (!AudioReadExact(file, riff_hdr, 12)) goto done;
    if (memcmp(riff_hdr, "RIFF", 4) != 0 || memcmp(riff_hdr + 8, "WAVE", 4) != 0)
        goto done;

    {
        uint64_t pos = 12;
        uint64_t riff_end = 8ULL + (uint64_t)AudioReadU32LE(riff_hdr + 4);
        if (riff_end > file_size) riff_end = file_size;
        while (pos + 8ULL <= riff_end) {
            BYTE ch_hdr[8];
            uint32_t ch_size;
            uint64_t padded;
            if (!AudioReadExact(file, ch_hdr, 8)) goto done;
            pos += 8ULL;
            ch_size = AudioReadU32LE(ch_hdr + 4);
            if ((uint64_t)ch_size > riff_end - pos) goto done;
            padded = (uint64_t)ch_size + (uint64_t)(ch_size & 1u);
            if (padded > riff_end - pos) padded = riff_end - pos;

            if (memcmp(ch_hdr, "fmt ", 4) == 0 && !have_fmt) {
                BYTE fmt_buf[40];
                DWORD to_read = ch_size < 40u ? ch_size : 40u;
                if (ch_size < 16u) goto done;
                if (!AudioReadExact(file, fmt_buf, to_read)) goto done;
                if (padded > to_read && !AudioSkipBytes(file, padded - to_read))
                    goto done;
                fmt_tag = AudioReadU16LE(fmt_buf);
                fmt_channels = AudioReadU16LE(fmt_buf + 2);
                fmt_sample_rate = AudioReadU32LE(fmt_buf + 4);
                fmt_block_align = AudioReadU16LE(fmt_buf + 12);
                fmt_bits = AudioReadU16LE(fmt_buf + 14);
                if (fmt_tag == WAVE_FORMAT_EXTENSIBLE) {
                    if (ch_size < 40u) goto done;
                    if (memcmp(fmt_buf + 24, kSubformatPcm, 16) == 0)
                        fmt_tag = WAVE_FORMAT_PCM;
                    else if (memcmp(fmt_buf + 24, kSubformatFloat, 16) == 0)
                        fmt_tag = WAVE_FORMAT_IEEE_FLOAT;
                    else {
                        result = AUDIO_WAV_TRY_MF;
                        goto done;
                    }
                } else if (fmt_tag != WAVE_FORMAT_PCM &&
                           fmt_tag != WAVE_FORMAT_IEEE_FLOAT) {
                    result = AUDIO_WAV_TRY_MF;
                    goto done;
                }
                if (fmt_channels < 1u || fmt_channels > 2u ||
                    fmt_sample_rate < 8000u || fmt_sample_rate > XAUDIO2_MAX_SAMPLE_RATE)
                    goto done;
                if (fmt_tag == WAVE_FORMAT_PCM) {
                    if (fmt_bits != 8u && fmt_bits != 16u &&
                        fmt_bits != 24u && fmt_bits != 32u)
                        goto done;
                } else {
                    if (fmt_bits != 32u) goto done;
                }
                if (fmt_block_align != (WORD)(fmt_channels * (fmt_bits / 8u)) ||
                    !fmt_block_align)
                    goto done;
                have_fmt = 1;
            } else if (memcmp(ch_hdr, "data", 4) == 0 && !have_data) {
                if (!ch_size || (size_t)ch_size > AudioLimitPcmBytes()) goto done;
                pcm = (BYTE *)PbeMemAllocZero((size_t)ch_size, &pcm_vm);
                if (!pcm) {
                    result = PBE_ERR_OUT_OF_MEMORY;
                    goto done;
                }
                if (!AudioReadExact(file, pcm, ch_size)) goto done;
                if (padded > ch_size && !AudioSkipBytes(file, padded - ch_size))
                    goto done;
                pcm_bytes = ch_size;
                have_data = 1;
            } else {
                if (!AudioSkipBytes(file, padded)) goto done;
            }
            pos += padded;
            if (have_fmt && have_data) break;
        }
    }

    if (!have_fmt || !have_data || pcm_bytes % fmt_block_align != 0u)
        goto done;
    format = (WAVEFORMATEX *)CoTaskMemAlloc(sizeof(WAVEFORMATEX));
    if (!format) {
        result = PBE_ERR_OUT_OF_MEMORY;
        goto done;
    }
    memset(format, 0, sizeof(*format));
    format->wFormatTag = fmt_tag;
    format->nChannels = fmt_channels;
    format->nSamplesPerSec = fmt_sample_rate;
    format->wBitsPerSample = fmt_bits;
    format->nBlockAlign = fmt_block_align;
    format->nAvgBytesPerSec = fmt_sample_rate * fmt_block_align;
    *out_pcm = pcm;
    *out_pcm_bytes = pcm_bytes;
    if (out_vm) *out_vm = pcm_vm;
    *out_format = format;
    pcm = NULL;
    pcm_vm = 0u;
    format = NULL;
    result = PBE_OK;

done:
    if (format) CoTaskMemFree(format);
    PbeMemFree(pcm, pcm_vm);
    if (file != INVALID_HANDLE_VALUE) CloseHandle(file);
    return result;
}

static int AudioDecodeFile(const wchar_t *path, BYTE **out_pcm,
                          UINT32 *out_pcm_bytes, uint8_t *out_vm,
                          WAVEFORMATEX **out_format)
{
    HRESULT hr;
    IMFSourceReader *reader = NULL;
    IMFMediaType *input_type = NULL;
    IMFMediaType *output_type = NULL;
    IMFMediaType *actual_type = NULL;
    WAVEFORMATEX *format = NULL;
    UINT32 format_bytes = 0;
    BYTE *pcm = NULL;
    size_t pcm_bytes = 0;
    size_t pcm_capacity = 0;
    uint8_t pcm_vm = 0u;
    int initialized_com = 0;
    int result = PBE_AUDIO_ERR_DECODE;
    UINT32 channels = 0;
    UINT32 sample_rate = 0;

    *out_pcm = NULL;
    *out_pcm_bytes = 0;
    if (out_vm) *out_vm = 0u;
    *out_format = NULL;

    if (!path || !path[0]) return PBE_ERR_INVALID_ARG;
    if (GetFileAttributesW(path) == INVALID_FILE_ATTRIBUTES) {
        DWORD error = GetLastError();
        if (error == ERROR_FILE_NOT_FOUND || error == ERROR_PATH_NOT_FOUND)
            return PBE_ERR_NOT_FOUND;
        return PBE_AUDIO_ERR_DECODE;
    }
    if (!pMFCreateSourceReaderFromURL || !pMFCreateMediaType ||
        !pMFCreateWaveFormatExFromMFMediaType)
        return PBE_AUDIO_ERR_DECODE;

    hr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    if (SUCCEEDED(hr))
        initialized_com = 1;
    else if (hr != RPC_E_CHANGED_MODE)
        goto done;

    hr = pMFCreateSourceReaderFromURL(path, NULL, &reader);
    if (FAILED(hr) || !reader) goto done;
    hr = IMFSourceReader_GetCurrentMediaType(
        reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, &input_type);
    if (FAILED(hr) || !input_type) goto done;
    hr = IMFMediaType_GetUINT32(input_type, &MF_MT_AUDIO_NUM_CHANNELS, &channels);
    if (FAILED(hr) || channels < 1u || channels > 2u) goto done;
    hr = IMFMediaType_GetUINT32(input_type, &MF_MT_AUDIO_SAMPLES_PER_SECOND,
                                &sample_rate);
    if (FAILED(hr) || sample_rate < 8000u || sample_rate > XAUDIO2_MAX_SAMPLE_RATE)
        goto done;

    hr = pMFCreateMediaType(&output_type);
    if (FAILED(hr) || !output_type) goto done;
    hr = IMFMediaType_SetGUID(output_type, &MF_MT_MAJOR_TYPE, &MFMediaType_Audio);
    if (FAILED(hr)) goto done;
    hr = IMFMediaType_SetGUID(output_type, &MF_MT_SUBTYPE, &MFAudioFormat_PCM);
    if (FAILED(hr)) goto done;
    hr = IMFMediaType_SetUINT32(output_type, &MF_MT_AUDIO_NUM_CHANNELS, channels);
    if (FAILED(hr)) goto done;
    hr = IMFMediaType_SetUINT32(output_type, &MF_MT_AUDIO_SAMPLES_PER_SECOND,
                                sample_rate);
    if (FAILED(hr)) goto done;
    hr = IMFMediaType_SetUINT32(output_type, &MF_MT_AUDIO_BITS_PER_SAMPLE, 16u);
    if (FAILED(hr)) goto done;
    hr = IMFSourceReader_SetCurrentMediaType(
        reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, NULL, output_type);
    if (FAILED(hr)) goto done;
    hr = IMFSourceReader_GetCurrentMediaType(
        reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, &actual_type);
    if (FAILED(hr) || !actual_type) goto done;
    hr = pMFCreateWaveFormatExFromMFMediaType(
        actual_type, &format, &format_bytes, MFWaveFormatExConvertFlag_Normal);
    if (FAILED(hr) || !format || format_bytes < sizeof(WAVEFORMATEX)) goto done;
    if (format->wFormatTag != WAVE_FORMAT_PCM ||
        format->wBitsPerSample != 16u ||
        format->nChannels != channels ||
        format->nSamplesPerSec != sample_rate ||
        !format->nBlockAlign ||
        format->nBlockAlign != format->nChannels * sizeof(int16_t))
        goto done;

    for (;;) {
        IMFSample *sample = NULL;
        IMFMediaBuffer *buffer = NULL;
        DWORD stream_index = 0;
        DWORD flags = 0;
        LONGLONG timestamp = 0;
        BYTE *sample_data = NULL;
        DWORD max_length = 0;
        DWORD current_length = 0;

        hr = IMFSourceReader_ReadSample(
            reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, 0, &stream_index,
            &flags, &timestamp, &sample);
        if (FAILED(hr)) {
            if (sample) IMFSample_Release(sample);
            goto done;
        }
        if (flags & MF_SOURCE_READERF_ENDOFSTREAM) {
            if (sample) IMFSample_Release(sample);
            break;
        }
        if (!sample) continue;

        hr = IMFSample_ConvertToContiguousBuffer(sample, &buffer);
        IMFSample_Release(sample);
        if (FAILED(hr) || !buffer) goto done;
        hr = IMFMediaBuffer_Lock(buffer, &sample_data, &max_length,
                                 &current_length);
        if (SUCCEEDED(hr)) {
            int append_result = AudioBufferAppend(
                &pcm, &pcm_bytes, &pcm_capacity, &pcm_vm, sample_data, current_length);
            (void)IMFMediaBuffer_Unlock(buffer);
            IMFMediaBuffer_Release(buffer);
            if (append_result != PBE_OK) {
                result = append_result;
                goto done;
            }
        } else {
            IMFMediaBuffer_Release(buffer);
            goto done;
        }
    }

    if (!pcm_bytes || pcm_bytes > UINT32_MAX ||
        pcm_bytes % format->nBlockAlign != 0u)
        goto done;
    *out_pcm = pcm;
    *out_pcm_bytes = (UINT32)pcm_bytes;
    if (out_vm) *out_vm = pcm_vm;
    *out_format = format;
    pcm = NULL;
    pcm_vm = 0u;
    format = NULL;
    result = PBE_OK;

done:
    if (format) CoTaskMemFree(format);
    PbeMemFree(pcm, pcm_vm);
    if (actual_type) IMFMediaType_Release(actual_type);
    if (output_type) IMFMediaType_Release(output_type);
    if (input_type) IMFMediaType_Release(input_type);
    if (reader) IMFSourceReader_Release(reader);
    if (initialized_com) CoUninitialize();
    return result;
}

static int AudioVoicesReserve(uint32_t needed)
{
    uint32_t capacity = g_voice_capacity ? g_voice_capacity : 8u;
    AudioVoice *grown;
    if (g_limit_voices && needed > g_limit_voices) return 0;
    if (needed <= g_voice_capacity) return 1;
    while (capacity < needed) {
        if (capacity > UINT32_MAX / 2u) { capacity = needed; break; }
        capacity *= 2u;
    }
    if (g_limit_voices && capacity > g_limit_voices) capacity = g_limit_voices;
    if (capacity > UINT32_MAX / sizeof(*g_voices)) return 0;
    grown = (AudioVoice *)realloc(g_voices, (size_t)capacity * sizeof(*g_voices));
    if (!grown) return 0;
    g_voices = grown; g_voice_capacity = capacity; return 1;
}

static int AudioVoiceFind(int32_t track_id)
{
    for (uint32_t i = 0; i < g_voice_count; ++i)
        if (g_voices[i].track_id == track_id && !g_voices[i].is_oneshot)
            return (int)i;
    return -1;
}

static int AudioVoiceStopAt(uint32_t index)
{
    HRESULT hr;
    if (index >= g_voice_count) return PBE_OK;
    hr = IXAudio2SourceVoice_Stop(g_voices[index].voice, 0, XAUDIO2_COMMIT_NOW);
    (void)IXAudio2SourceVoice_FlushSourceBuffers(g_voices[index].voice);
    IXAudio2SourceVoice_DestroyVoice(g_voices[index].voice);
    if (index + 1u < g_voice_count)
        memmove(&g_voices[index], &g_voices[index + 1u],
                (size_t)(g_voice_count - index - 1u) * sizeof(*g_voices));
    --g_voice_count;
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

static int AudioVoiceStopTrack(int32_t track_id)
{
    int index = AudioVoiceFind(track_id);
    return index < 0 ? PBE_OK : AudioVoiceStopAt((uint32_t)index);
}

static int AudioVoiceStopAllTrack(int32_t track_id)
{
    int result = PBE_OK;
    for (uint32_t i = g_voice_count; i > 0u; --i) {
        if (g_voices[i - 1u].track_id == track_id) {
            int stop_result = AudioVoiceStopAt(i - 1u);
            if (stop_result < 0) result = stop_result;
        }
    }
    return result;
}

static void AudioPruneFinishedVoices(void)
{
    uint32_t i = 0;
    while (i < g_voice_count) {
        XAUDIO2_VOICE_STATE state;
        if (g_voices[i].paused) {
            ++i;
            continue;
        }
        IXAudio2SourceVoice_GetState(g_voices[i].voice, &state,
                                     XAUDIO2_VOICE_NOSAMPLESPLAYED);
        if (!state.BuffersQueued) {
            (void)AudioVoiceStopAt(i);
        } else {
            ++i;
        }
    }
}

int AudioInit(void)
{
    HRESULT hr;
    int result = PBE_AUDIO_ERR_DEVICE;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    while (g_shutting_down)
        SleepConditionVariableCS(&g_decode_cv, &g_lock, INFINITE);
    if (g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_OK;
    }
    hr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    if (SUCCEEDED(hr)) {
        g_com_initialized = 1;
        g_com_thread_id = GetCurrentThreadId();
    } else if (hr != RPC_E_CHANGED_MODE) {
        goto done;
    }
    hr = XAudio2Create(&g_engine, 0, XAUDIO2_DEFAULT_PROCESSOR);
    if (FAILED(hr) || !g_engine) goto done;
    (void)IXAudio2_RegisterForCallbacks(g_engine, &g_engine_cb);
    hr = IXAudio2_CreateMasteringVoice(
        g_engine, &g_master_voice, XAUDIO2_DEFAULT_CHANNELS,
        XAUDIO2_DEFAULT_SAMPLERATE, 0, NULL, NULL, AudioCategory_GameMedia);
    if (FAILED(hr) || !g_master_voice) goto done;
    {
        XAUDIO2_VOICE_DETAILS details;
        IXAudio2MasteringVoice_GetVoiceDetails(g_master_voice, &details);
        g_output_channels = details.InputChannels ? details.InputChannels : 2u;
        g_output_sample_rate = details.InputSampleRate ? details.InputSampleRate : 48000u;
    }
    for (uint32_t b = 0; b < 3u; ++b) {
        hr = IXAudio2_CreateSubmixVoice(
            g_engine, &g_bus_voices[b], g_output_channels, g_output_sample_rate,
            0, 0, NULL, NULL);
        if (FAILED(hr) || !g_bus_voices[b]) goto done;
        (void)IXAudio2SubmixVoice_SetVolume(g_bus_voices[b], g_bus_volumes[b + 1u], XAUDIO2_COMMIT_NOW);
    }
    (void)IXAudio2MasteringVoice_SetVolume(g_master_voice, g_bus_volumes[0], XAUDIO2_COMMIT_NOW);
    InterlockedExchange(&g_audio_lost, 0);
    result = PBE_OK;

done:
    if (result != PBE_OK) {
        for (uint32_t b = 0; b < 3u; ++b) {
            if (g_bus_voices[b]) {
                IXAudio2SubmixVoice_DestroyVoice(g_bus_voices[b]);
                g_bus_voices[b] = NULL;
            }
        }
        if (g_master_voice) {
            IXAudio2MasteringVoice_DestroyVoice(g_master_voice);
            g_master_voice = NULL;
        }
        if (g_engine) {
            IXAudio2_UnregisterForCallbacks(g_engine, &g_engine_cb);
            IXAudio2_Release(g_engine);
            g_engine = NULL;
        }
        if (g_com_initialized && g_com_thread_id == GetCurrentThreadId()) {
            CoUninitialize();
            g_com_initialized = 0;
            g_com_thread_id = 0;
        }
    }
    LeaveCriticalSection(&g_lock);
    return result;
}

static void AudioFadeStopAndJoin(void)
{
    HANDLE th = NULL;
    EnterCriticalSection(&g_lock);
    InterlockedExchange(&g_fade_stop, 1);
    th = g_fade_thread;
    g_fade_thread = NULL;
    g_fade_count = 0u;
    free(g_fades);
    g_fades = NULL;
    g_fade_capacity = 0u;
    LeaveCriticalSection(&g_lock);
    if (th) {
        WaitForSingleObject(th, INFINITE);
        CloseHandle(th);
    }
    InterlockedExchange(&g_fade_stop, 0);
}

int AudioIsLost(void)
{
    return InterlockedCompareExchange(&g_audio_lost, 0, 0) != 0 ? 1 : 0;
}

int AudioRecover(void)
{
    int result = PBE_AUDIO_ERR_DEVICE;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    AudioFadeStopAndJoin();
    EnterCriticalSection(&g_lock);
    if (g_shutting_down) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    ++g_engine_generation;
    AudioStream **old_streams = g_streams;
    uint32_t old_stream_count = g_stream_count;
    g_streams = NULL;
    g_stream_count = 0u;
    g_stream_capacity = 0u;
    for (uint32_t i = 0; i < old_stream_count; ++i) {
        if (old_streams[i]) {
            InterlockedExchange(&old_streams[i]->stop_req, 1);
            if (old_streams[i]->wake_event) SetEvent(old_streams[i]->wake_event);
        }
    }
    LeaveCriticalSection(&g_lock);
    for (uint32_t i = 0; i < old_stream_count; ++i)
        AudioStreamJoinAndDestroy(old_streams[i]);
    free(old_streams);

    EnterCriticalSection(&g_lock);
    while (g_voice_count)
        (void)AudioVoiceStopAt(g_voice_count - 1u);
    for (uint32_t b = 0; b < 3u; ++b) {
        if (g_bus_voices[b]) {
            IXAudio2SubmixVoice_DestroyVoice(g_bus_voices[b]);
            g_bus_voices[b] = NULL;
        }
    }
    if (g_master_voice) {
        IXAudio2MasteringVoice_DestroyVoice(g_master_voice);
        g_master_voice = NULL;
    }
    if (g_engine) {
        IXAudio2_UnregisterForCallbacks(g_engine, &g_engine_cb);
        IXAudio2_Release(g_engine);
        g_engine = NULL;
    }
    /* Keep decoded PCM tracks in g_tracks intact! Recreate XAudio2 graph. */
    HRESULT hr = XAudio2Create(&g_engine, 0, XAUDIO2_DEFAULT_PROCESSOR);
    if (FAILED(hr) || !g_engine) goto recover_fail;
    (void)IXAudio2_RegisterForCallbacks(g_engine, &g_engine_cb);
    hr = IXAudio2_CreateMasteringVoice(
        g_engine, &g_master_voice, XAUDIO2_DEFAULT_CHANNELS,
        XAUDIO2_DEFAULT_SAMPLERATE, 0, NULL, NULL, AudioCategory_GameMedia);
    if (FAILED(hr) || !g_master_voice) goto recover_fail;
    {
        XAUDIO2_VOICE_DETAILS details;
        IXAudio2MasteringVoice_GetVoiceDetails(g_master_voice, &details);
        g_output_channels = details.InputChannels ? details.InputChannels : 2u;
        g_output_sample_rate = details.InputSampleRate ? details.InputSampleRate : 48000u;
    }
    for (uint32_t b = 0; b < 3u; ++b) {
        hr = IXAudio2_CreateSubmixVoice(
            g_engine, &g_bus_voices[b], g_output_channels, g_output_sample_rate,
            0, 0, NULL, NULL);
        if (FAILED(hr) || !g_bus_voices[b]) goto recover_fail;
        (void)IXAudio2SubmixVoice_SetVolume(g_bus_voices[b], g_bus_volumes[b + 1u], XAUDIO2_COMMIT_NOW);
    }
    (void)IXAudio2MasteringVoice_SetVolume(g_master_voice, g_bus_volumes[0], XAUDIO2_COMMIT_NOW);
    InterlockedExchange(&g_audio_lost, 0);
    result = PBE_OK;
    LeaveCriticalSection(&g_lock);
    return result;

recover_fail:
    for (uint32_t b = 0; b < 3u; ++b) {
        if (g_bus_voices[b]) {
            IXAudio2SubmixVoice_DestroyVoice(g_bus_voices[b]);
            g_bus_voices[b] = NULL;
        }
    }
    if (g_master_voice) {
        IXAudio2MasteringVoice_DestroyVoice(g_master_voice);
        g_master_voice = NULL;
    }
    if (g_engine) {
        IXAudio2_UnregisterForCallbacks(g_engine, &g_engine_cb);
        IXAudio2_Release(g_engine);
        g_engine = NULL;
    }
    LeaveCriticalSection(&g_lock);
    return result;
}

int AudioShutdown(void)
{
    int result;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    AudioFadeStopAndJoin();
    EnterCriticalSection(&g_lock);
    while (g_shutting_down)
        SleepConditionVariableCS(&g_decode_cv, &g_lock, INFINITE);
    g_shutting_down = 1;
    ++g_engine_generation;
    result = PBE_OK;
    /* Detach all active streams and join worker threads OUTSIDE g_lock */
    AudioStream **old_streams = g_streams;
    uint32_t old_stream_count = g_stream_count;
    g_streams = NULL;
    g_stream_count = 0u;
    g_stream_capacity = 0u;
    for (uint32_t i = 0; i < old_stream_count; ++i) {
        if (old_streams[i]) {
            InterlockedExchange(&old_streams[i]->stop_req, 1);
            if (old_streams[i]->wake_event) SetEvent(old_streams[i]->wake_event);
        }
    }
    LeaveCriticalSection(&g_lock);
    for (uint32_t i = 0; i < old_stream_count; ++i)
        AudioStreamJoinAndDestroy(old_streams[i]);
    free(old_streams);
    EnterCriticalSection(&g_lock);
    while (g_voice_count) {
        int stop_result = AudioVoiceStopAt(g_voice_count - 1u);
        if (stop_result < 0) result = stop_result;
    }
    for (uint32_t i = 0; i < g_track_count; ++i) {
        PbeMemFree(g_tracks[i].pcm, g_tracks[i].pcm_is_vm);
        if (g_tracks[i].format) CoTaskMemFree(g_tracks[i].format);
    }
    free(g_tracks);
    g_tracks = NULL;
    g_track_count = 0;
    g_track_capacity = 0;
    free(g_voices);
    g_voices = NULL;
    g_voice_capacity = 0;
    g_next_track_id = 1;
    for (uint32_t b = 0; b < 3u; ++b) {
        if (g_bus_voices[b]) {
            IXAudio2SubmixVoice_DestroyVoice(g_bus_voices[b]);
            g_bus_voices[b] = NULL;
        }
    }
    if (g_master_voice) {
        IXAudio2MasteringVoice_DestroyVoice(g_master_voice);
        g_master_voice = NULL;
    }
    if (g_engine) {
        IXAudio2_UnregisterForCallbacks(g_engine, &g_engine_cb);
        IXAudio2_Release(g_engine);
        g_engine = NULL;
    }
    InterlockedExchange(&g_audio_lost, 0);
    while (g_active_decodes > 0u)
        SleepConditionVariableCS(&g_decode_cv, &g_lock, INFINITE);
    AudioUnloadMfLocked();
    if (g_com_initialized && g_com_thread_id == GetCurrentThreadId()) {
        CoUninitialize();
        g_com_initialized = 0;
        g_com_thread_id = 0;
    }
    g_shutting_down = 0;
    WakeAllConditionVariable(&g_decode_cv);
    LeaveCriticalSection(&g_lock);
    return result;
}

static int AudioLoadDecoded(const wchar_t *path, int is_mp3)
{
    AudioTrack track;
    int32_t id;
    int result;
    uint64_t generation;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    memset(&track, 0, sizeof(track));
    EnterCriticalSection(&g_lock);
    if (!g_engine || g_shutting_down) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    if (!path || !path[0]) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_INVALID_ARG;
    }
    if (is_mp3) {
        if (GetFileAttributesW(path) == INVALID_FILE_ATTRIBUTES) {
            DWORD error = GetLastError();
            LeaveCriticalSection(&g_lock);
            if (error == ERROR_FILE_NOT_FOUND || error == ERROR_PATH_NOT_FOUND)
                return PBE_ERR_NOT_FOUND;
            return PBE_AUDIO_ERR_DECODE;
        }
        if (!AudioEnsureMfLocked()) {
            LeaveCriticalSection(&g_lock);
            return PBE_AUDIO_ERR_DECODE;
        }
    }
    ++g_active_decodes;
    generation = g_engine_generation;
    LeaveCriticalSection(&g_lock);

    /* Media Foundation can spend seconds decoding. Keep playback control and
       shutdown responsive; commit the decoded track only after reacquiring. */
    if (!is_mp3) {
        result = AudioDecodeWavFile(path, &track.pcm, &track.pcm_bytes,
                                    &track.pcm_is_vm, &track.format);
        if (result == AUDIO_WAV_TRY_MF) {
            int mf_ready;
            EnterCriticalSection(&g_lock);
            mf_ready = (!g_shutting_down && g_engine &&
                        generation == g_engine_generation &&
                        AudioEnsureMfLocked());
            LeaveCriticalSection(&g_lock);
            if (mf_ready)
                result = AudioDecodeFile(path, &track.pcm, &track.pcm_bytes,
                                         &track.pcm_is_vm, &track.format);
            else
                result = PBE_AUDIO_ERR_DECODE;
        }
    } else {
        result = AudioDecodeFile(path, &track.pcm, &track.pcm_bytes,
                                 &track.pcm_is_vm, &track.format);
    }

    EnterCriticalSection(&g_lock);
    if (g_active_decodes > 0u) --g_active_decodes;
    if (g_active_decodes == 0u) WakeAllConditionVariable(&g_decode_cv);
    if (result != PBE_OK) {
        LeaveCriticalSection(&g_lock);
        return result;
    }
    if (!g_engine || g_shutting_down || generation != g_engine_generation) {
        LeaveCriticalSection(&g_lock);
        PbeMemFree(track.pcm, track.pcm_is_vm);
        if (track.format) CoTaskMemFree(track.format);
        return PBE_ERR_NOT_INITIALIZED;
    }
    if (g_next_track_id <= 0 || g_track_count == UINT32_MAX) {
        LeaveCriticalSection(&g_lock);
        PbeMemFree(track.pcm, track.pcm_is_vm);
        if (track.format) CoTaskMemFree(track.format);
        return PBE_ERR_INVALID_ARG;
    }
    if (!AudioTracksReserve(g_track_count + 1u)) {
        LeaveCriticalSection(&g_lock);
        PbeMemFree(track.pcm, track.pcm_is_vm);
        if (track.format) CoTaskMemFree(track.format);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    id = g_next_track_id;
    g_next_track_id = id == INT32_MAX ? 0 : id + 1;
    track.id = id;
    track.pitch = 1.0f;
    track.bus = PBE_AUDIO_BUS_SFX;
    track.tag = g_audio_active_tag;
    g_tracks[g_track_count++] = track;
    LeaveCriticalSection(&g_lock);
    return id;
}

int AudioLoadMp3(const wchar_t *path) { return AudioLoadDecoded(path, 1); }
int AudioLoadWav(const wchar_t *path) { return AudioLoadDecoded(path, 0); }

int AudioSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_AUDIO_LIMIT_PCM_BYTES:
        if (value > (uint64_t)AUDIO_HW_MAX_PCM_BYTES) return PBE_ERR_INVALID_ARG;
        g_limit_pcm_bytes = value;
        return PBE_OK;
    case PBE_AUDIO_LIMIT_TRACKS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_tracks = (uint32_t)value;
        return PBE_OK;
    case PBE_AUDIO_LIMIT_VOICES:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        g_limit_voices = (uint32_t)value;
        return PBE_OK;
    case PBE_AUDIO_LIMIT_DECODE_INITIAL_BYTES:
        if (value == 0u) { g_limit_decode_initial = AUDIO_INITIAL_CAPACITY; return PBE_OK; }
        if (value < 4096u || value > (256ULL * 1024ULL * 1024ULL)) return PBE_ERR_INVALID_ARG;
        g_limit_decode_initial = (size_t)value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int AudioGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_AUDIO_LIMIT_PCM_BYTES: *out_value = g_limit_pcm_bytes; return PBE_OK;
    case PBE_AUDIO_LIMIT_TRACKS: *out_value = (uint64_t)g_limit_tracks; return PBE_OK;
    case PBE_AUDIO_LIMIT_VOICES: *out_value = (uint64_t)g_limit_voices; return PBE_OK;
    case PBE_AUDIO_LIMIT_DECODE_INITIAL_BYTES: *out_value = (uint64_t)g_limit_decode_initial; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int AudioReserve(uint32_t tracks, uint32_t voices)
{
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (tracks && !AudioTracksReserve(tracks)) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    if (voices && !AudioVoicesReserve(voices)) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int AudioMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, vm_bytes = 0u, flags = 0u;
    if (!out8) return PBE_ERR_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    if (!AudioEnsureLock()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    bytes = AudioCurrentBytesLocked();
    for (uint32_t i = 0; i < g_track_count; ++i) {
        if (g_tracks[i].pcm_is_vm) {
            vm_bytes += (uint64_t)g_tracks[i].pcm_bytes;
            flags |= 1u;
        }
    }
    if (bytes > g_audio_peak_bytes) g_audio_peak_bytes = bytes;
    if (g_engine) flags |= 2u;
    out8[0] = bytes;
    out8[1] = vm_bytes;
    out8[2] = (uint64_t)g_track_capacity;
    out8[3] = (uint64_t)g_track_count;
    out8[4] = (uint64_t)g_voice_capacity;
    out8[5] = (uint64_t)(g_voice_count + g_stream_count);
    out8[6] = g_limit_pcm_bytes;
    out8[7] = flags;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

static int AudioApplyPanBusLocked(IXAudio2SourceVoice *voice,
                                  const WAVEFORMATEX *format, float pan, uint32_t bus)
{
    float matrix[16] = {0.0f};
    HRESULT hr;
    const float k_half_pi = 1.5707963267948966f;
    if (!voice || !format) return PBE_OK;
    if (g_output_channels < 2u || g_output_channels > 8u ||
        (format->nChannels != 1u && format->nChannels != 2u)) {
        /* Mono output or multichannel >2ch source: never kill the voice */
        return PBE_OK;
    }
    if (pan < -1.0f) pan = -1.0f;
    if (pan > 1.0f) pan = 1.0f;
    if (format->nChannels == 1u) {
        /* Equal-power mono -> stereo: sqrt(0.5) on L and R at center (pan=0) */
        float theta = (pan + 1.0f) * (k_half_pi * 0.5f);
        matrix[0u] = cosf(theta); /* L */
        matrix[1u] = sinf(theta); /* R */
    } else {
        /* Equal-power stereo balance / fold */
        if (pan <= 0.0f) {
            float angle = (1.0f + pan) * k_half_pi;
            matrix[0u * 2u + 0u] = 1.0f;         /* L <- L */
            matrix[0u * 2u + 1u] = cosf(angle);  /* L <- R fold */
            matrix[1u * 2u + 0u] = 0.0f;         /* R <- L */
            matrix[1u * 2u + 1u] = sinf(angle);  /* R <- R */
        } else {
            float angle = pan * k_half_pi;
            matrix[0u * 2u + 0u] = cosf(angle);  /* L <- L */
            matrix[0u * 2u + 1u] = 0.0f;         /* L <- R */
            matrix[1u * 2u + 0u] = sinf(angle);  /* R <- L fold */
            matrix[1u * 2u + 1u] = 1.0f;         /* R <- R */
        }
    }
    hr = IXAudio2SourceVoice_SetOutputMatrix(voice, AudioBusVoiceLocked(bus),
        format->nChannels, g_output_channels, matrix, XAUDIO2_COMMIT_NOW);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

static int AudioStartVoiceExLocked(AudioTrack *track, uint32_t loop,
                                   float volume, float pan, float pitch,
                                   uint32_t bus, int is_oneshot)
{
    IXAudio2SourceVoice *voice = NULL;
    XAUDIO2_BUFFER buffer;
    XAUDIO2_SEND_DESCRIPTOR send_desc;
    XAUDIO2_VOICE_SENDS send_list;
    HRESULT hr;
    AudioVoice entry;
    if (!AudioVoicesReserve(g_voice_count + 1u))
        return PBE_ERR_OUT_OF_MEMORY;
    send_desc.Flags = 0u;
    send_desc.pOutputVoice = AudioBusVoiceLocked(bus);
    send_list.SendCount = 1u;
    send_list.pSends = &send_desc;
    hr = IXAudio2_CreateSourceVoice(
        g_engine, &voice, track->format, 0, AUDIO_MAX_PITCH,
        NULL, &send_list, NULL);
    if (FAILED(hr) || !voice)
        return PBE_AUDIO_ERR_DEVICE;
    memset(&buffer, 0, sizeof(buffer));
    buffer.Flags = XAUDIO2_END_OF_STREAM;
    buffer.AudioBytes = track->pcm_bytes;
    buffer.pAudioData = track->pcm;
    if (loop) {
        buffer.LoopLength = track->pcm_bytes / track->format->nBlockAlign;
        buffer.LoopCount = XAUDIO2_LOOP_INFINITE;
    }
    hr = IXAudio2SourceVoice_SubmitSourceBuffer(voice, &buffer, NULL);
    if (SUCCEEDED(hr) && volume != 1.0f)
        hr = IXAudio2SourceVoice_SetVolume(voice, volume, XAUDIO2_COMMIT_NOW);
    if (SUCCEEDED(hr) && pitch != 1.0f)
        hr = IXAudio2SourceVoice_SetFrequencyRatio(voice, pitch, XAUDIO2_COMMIT_NOW);
    if (SUCCEEDED(hr) && (pan != 0.0f || track->format->nChannels == 1u)) {
        int pan_result = AudioApplyPanBusLocked(voice, track->format, pan, bus);
        if (pan_result != PBE_OK) {
            IXAudio2SourceVoice_DestroyVoice(voice);
            return pan_result;
        }
    }
    if (SUCCEEDED(hr))
        hr = IXAudio2SourceVoice_Start(voice, 0, XAUDIO2_COMMIT_NOW);
    if (FAILED(hr)) {
        IXAudio2SourceVoice_DestroyVoice(voice);
        return PBE_AUDIO_ERR_DEVICE;
    }
    entry.track_id = track->id;
    entry.voice = voice;
    entry.paused = 0;
    entry.is_oneshot = is_oneshot;
    entry.volume = volume;
    entry.pan = pan;
    entry.pitch = pitch;
    entry.bus = bus;
    g_voices[g_voice_count++] = entry;
    return PBE_OK;
}

static int AudioStartVoiceLocked(AudioTrack *track, uint32_t loop,
                                 float volume, float pan, int is_oneshot)
{
    return AudioStartVoiceExLocked(track, loop, volume, pan,
                                   track->pitch > 0.0f ? track->pitch : 1.0f,
                                   track->bus, is_oneshot);
}

int AudioStart(int32_t track_id, uint32_t loop)
{
    AudioTrack *track;
    int result;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (loop > 1u) return PBE_ERR_INVALID_ARG;
    if (InterlockedCompareExchange(&g_audio_lost, 0, 0) != 0)
        (void)AudioRecover();
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    AudioPruneFinishedVoices();
    track = AudioFindTrack(track_id);
    if (!track) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    result = AudioVoiceStopTrack(track_id);
    if (result == PBE_OK)
        result = AudioStartVoiceLocked(track, loop, 1.0f, 0.0f, 0);
    LeaveCriticalSection(&g_lock);
    return result;
}

int AudioPlayOneShot(int32_t track_id, float volume, float pan)
{
    AudioTrack *track;
    int result;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!(volume >= 0.0f && volume <= 1.0f) || !(pan >= -1.0f && pan <= 1.0f))
        return PBE_ERR_INVALID_ARG;
    if (InterlockedCompareExchange(&g_audio_lost, 0, 0) != 0)
        (void)AudioRecover();
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    AudioPruneFinishedVoices();
    track = AudioFindTrack(track_id);
    if (!track) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    result = AudioStartVoiceLocked(track, 0u, volume, pan, 1);
    LeaveCriticalSection(&g_lock);
    return result;
}

int AudioIsPlaying(int32_t track_id)
{
    int playing = 0;
    if (!AudioEnsureLock()) return 0;
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return 0;
    }
    AudioPruneFinishedVoices();
    if (AudioFindTrack(track_id)) {
        for (uint32_t i = 0; i < g_voice_count; ++i) {
            if (g_voices[i].track_id == track_id && !g_voices[i].paused) {
                XAUDIO2_VOICE_STATE state;
                IXAudio2SourceVoice_GetState(g_voices[i].voice, &state,
                                             XAUDIO2_VOICE_NOSAMPLESPLAYED);
                if (state.BuffersQueued) {
                    playing = 1;
                    break;
                }
            }
        }
    }
    LeaveCriticalSection(&g_lock);
    return playing;
}

int AudioPause(int32_t track_id)
{
    HRESULT hr;
    XAUDIO2_VOICE_STATE state;
    int index;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    if (!AudioFindTrack(track_id)) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    index = AudioVoiceFind(track_id);
    if (index < 0 || g_voices[index].paused) {
        LeaveCriticalSection(&g_lock);
        return PBE_AUDIO_ERR_STATE;
    }
    IXAudio2SourceVoice_GetState(g_voices[index].voice, &state, 0);
    if (!state.BuffersQueued) {
        (void)AudioVoiceStopAt((uint32_t)index);
        LeaveCriticalSection(&g_lock);
        return PBE_AUDIO_ERR_STATE;
    }
    hr = IXAudio2SourceVoice_Stop(g_voices[index].voice, 0, XAUDIO2_COMMIT_NOW);
    if (SUCCEEDED(hr)) g_voices[index].paused = 1;
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioResume(int32_t track_id)
{
    HRESULT hr;
    XAUDIO2_VOICE_STATE state;
    int index;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    if (!AudioFindTrack(track_id)) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    index = AudioVoiceFind(track_id);
    if (index < 0 || !g_voices[index].paused) {
        LeaveCriticalSection(&g_lock);
        return PBE_AUDIO_ERR_STATE;
    }
    IXAudio2SourceVoice_GetState(g_voices[index].voice, &state, 0);
    if (!state.BuffersQueued) {
        (void)AudioVoiceStopAt((uint32_t)index);
        LeaveCriticalSection(&g_lock);
        return PBE_AUDIO_ERR_STATE;
    }
    hr = IXAudio2SourceVoice_Start(g_voices[index].voice, 0, XAUDIO2_COMMIT_NOW);
    if (SUCCEEDED(hr)) g_voices[index].paused = 0;
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioStop(int32_t track_id)
{
    int result = PBE_OK;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    AudioPruneFinishedVoices();
    if (!AudioFindTrack(track_id)) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    result = AudioVoiceStopAllTrack(track_id);
    LeaveCriticalSection(&g_lock);
    return result;
}

int AudioUnload(int32_t track_id)
{
    AudioTrack *track;
    uint32_t index;
    int result = PBE_OK;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    if (!g_engine) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_INITIALIZED;
    }
    track = AudioFindTrack(track_id);
    if (!track) {
        LeaveCriticalSection(&g_lock);
        return PBE_ERR_NOT_FOUND;
    }
    result = AudioVoiceStopAllTrack(track_id);
    index = (uint32_t)(track - g_tracks);
    PbeMemFree(track->pcm, track->pcm_is_vm);
    CoTaskMemFree(track->format);
    if (index + 1u < g_track_count)
        memmove(&g_tracks[index], &g_tracks[index + 1u],
                (size_t)(g_track_count - index - 1u) * sizeof(*g_tracks));
    --g_track_count;
    LeaveCriticalSection(&g_lock);
    return result;
}

int AudioSetVolume(int32_t track_id, float volume)
{
    int index;
    HRESULT hr;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!(volume >= 0.0f && volume <= 1.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    AudioPruneFinishedVoices();
    if (!AudioFindTrack(track_id)) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    index = AudioVoiceFind(track_id);
    if (index < 0) { LeaveCriticalSection(&g_lock); return PBE_AUDIO_ERR_STATE; }
    hr = IXAudio2SourceVoice_SetVolume(g_voices[index].voice, volume, XAUDIO2_COMMIT_NOW);
    if (SUCCEEDED(hr)) g_voices[index].volume = volume;
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioSetPan(int32_t track_id, float pan)
{
    int index;
    int result;
    AudioTrack *track;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!(pan >= -1.0f && pan <= 1.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    AudioPruneFinishedVoices();
    track = AudioFindTrack(track_id);
    if (!track) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    index = AudioVoiceFind(track_id);
    if (index < 0) { LeaveCriticalSection(&g_lock); return PBE_AUDIO_ERR_STATE; }
    result = AudioApplyPanBusLocked(g_voices[index].voice, track->format, pan, g_voices[index].bus);
    if (result == PBE_OK) g_voices[index].pan = pan;
    LeaveCriticalSection(&g_lock);
    return result;
}

int AudioSetPitch(int32_t track_id, float ratio)
{
    int index;
    AudioTrack *track;
    AudioStream *st;
    HRESULT hr = S_OK;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!(ratio >= AUDIO_MIN_PITCH && ratio <= AUDIO_MAX_PITCH)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    st = AudioFindStreamLocked(track_id);
    if (st && st->voice) {
        hr = IXAudio2SourceVoice_SetFrequencyRatio(st->voice, ratio, XAUDIO2_COMMIT_NOW);
        if (SUCCEEDED(hr)) st->pitch = ratio;
        LeaveCriticalSection(&g_lock);
        return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
    }
    AudioPruneFinishedVoices();
    track = AudioFindTrack(track_id);
    if (!track) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    track->pitch = ratio;
    index = AudioVoiceFind(track_id);
    if (index >= 0) {
        hr = IXAudio2SourceVoice_SetFrequencyRatio(g_voices[index].voice, ratio, XAUDIO2_COMMIT_NOW);
        if (SUCCEEDED(hr)) g_voices[index].pitch = ratio;
    }
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioSetBus(int32_t track_id, uint32_t bus)
{
    AudioTrack *track;
    HRESULT hr = S_OK;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (bus >= PBE_AUDIO_BUS_COUNT) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    track = AudioFindTrack(track_id);
    if (!track) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    track->bus = bus;
    XAUDIO2_SEND_DESCRIPTOR send_desc = {0u, AudioBusVoiceLocked(bus)};
    XAUDIO2_VOICE_SENDS send_list = {1u, &send_desc};
    for (uint32_t i = 0; i < g_voice_count; ++i) {
        if (g_voices[i].track_id == track_id) {
            hr = IXAudio2SourceVoice_SetOutputVoices(g_voices[i].voice, &send_list);
            if (SUCCEEDED(hr)) {
                g_voices[i].bus = bus;
                if (g_voices[i].pan != 0.0f)
                    (void)AudioApplyPanBusLocked(g_voices[i].voice, track->format, g_voices[i].pan, bus);
            }
        }
    }
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioBusVolume(uint32_t bus, float volume)
{
    HRESULT hr;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (bus >= PBE_AUDIO_BUS_COUNT || !(volume >= 0.0f && volume <= 4.0f)) return PBE_ERR_INVALID_ARG;
    EnterCriticalSection(&g_lock);
    g_bus_volumes[bus] = volume;
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_OK; }
    if (bus == PBE_AUDIO_BUS_MASTER)
        hr = IXAudio2MasteringVoice_SetVolume(g_master_voice, volume, XAUDIO2_COMMIT_NOW);
    else if (g_bus_voices[bus - 1u])
        hr = IXAudio2SubmixVoice_SetVolume(g_bus_voices[bus - 1u], volume, XAUDIO2_COMMIT_NOW);
    else
        hr = E_FAIL;
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioGetBusVolume(uint32_t bus, float *out_vol)
{
    if (!out_vol || bus >= PBE_AUDIO_BUS_COUNT) return PBE_ERR_INVALID_ARG;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    *out_vol = g_bus_volumes[bus];
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int AudioPlayOneShotEx(int32_t track_id, float volume, float pan, float pitch, uint32_t bus)
{
    AudioTrack *track;
    int result;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!(volume >= 0.0f && volume <= 1.0f) || !(pan >= -1.0f && pan <= 1.0f) ||
        !(pitch >= AUDIO_MIN_PITCH && pitch <= AUDIO_MAX_PITCH) || bus >= PBE_AUDIO_BUS_COUNT)
        return PBE_ERR_INVALID_ARG;
    if (InterlockedCompareExchange(&g_audio_lost, 0, 0) != 0)
        (void)AudioRecover();
    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    AudioPruneFinishedVoices();
    track = AudioFindTrack(track_id);
    if (!track) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    result = AudioStartVoiceExLocked(track, 0u, volume, pan, pitch, bus, 1);
    LeaveCriticalSection(&g_lock);
    return result;
}

/* ========================================================================= */
/* Streaming Audio (3 x 64 KB ring buffer, Media Foundation + XAudio2)       */
/* ========================================================================= */
static DWORD WINAPI AudioStreamThreadProc(LPVOID param)
{
    AudioStream *st = (AudioStream *)param;
    int com_init = 0;
    IMFSourceReader *reader = NULL;
    IMFMediaType *out_type = NULL;
    IMFMediaType *actual_type = NULL;
    WAVEFORMATEX *wfx = NULL;
    HRESULT hr;
    UINT32 pending_len = 0u;
    BYTE *pending_buf = NULL;
    UINT32 pending_off = 0u;

    hr = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    if (SUCCEEDED(hr)) com_init = 1;
    else if (hr != RPC_E_CHANGED_MODE) {
        st->init_result = PBE_AUDIO_ERR_DECODE;
        SetEvent(st->ready_event);
        return 0;
    }

    EnterCriticalSection(&g_lock);
    if (!g_engine || g_shutting_down || st->generation != g_engine_generation || !AudioEnsureMfLocked()) {
        LeaveCriticalSection(&g_lock);
        st->init_result = PBE_ERR_NOT_INITIALIZED;
        SetEvent(st->ready_event);
        goto stream_exit;
    }
    ++g_active_decodes;
    LeaveCriticalSection(&g_lock);

    hr = pMFCreateSourceReaderFromURL(st->path, NULL, &reader);
    if (FAILED(hr) || !reader) { st->init_result = PBE_AUDIO_ERR_DECODE; goto stream_ready_fail; }
    hr = pMFCreateMediaType(&out_type);
    if (FAILED(hr) || !out_type) { st->init_result = PBE_AUDIO_ERR_DECODE; goto stream_ready_fail; }
    hr = IMFMediaType_SetGUID(out_type, &MF_MT_MAJOR_TYPE, &MFMediaType_Audio);
    if (SUCCEEDED(hr)) hr = IMFMediaType_SetGUID(out_type, &MF_MT_SUBTYPE, &MFAudioFormat_PCM);
    if (SUCCEEDED(hr)) hr = IMFMediaType_SetUINT32(out_type, &MF_MT_AUDIO_BITS_PER_SAMPLE, 16u);
    if (SUCCEEDED(hr)) hr = IMFSourceReader_SetCurrentMediaType(reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, NULL, out_type);
    IMFMediaType_Release(out_type); out_type = NULL;
    if (FAILED(hr)) { st->init_result = PBE_AUDIO_ERR_DECODE; goto stream_ready_fail; }
    hr = IMFSourceReader_GetCurrentMediaType(reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, &actual_type);
    if (FAILED(hr) || !actual_type) { st->init_result = PBE_AUDIO_ERR_DECODE; goto stream_ready_fail; }
    UINT32 wfx_size = 0u;
    hr = pMFCreateWaveFormatExFromMFMediaType(actual_type, &wfx, &wfx_size, MFWaveFormatExConvertFlag_Normal);
    IMFMediaType_Release(actual_type); actual_type = NULL;
    if (FAILED(hr) || !wfx || (wfx->nChannels != 1u && wfx->nChannels != 2u)) {
        st->init_result = PBE_AUDIO_ERR_DECODE; goto stream_ready_fail;
    }

    EnterCriticalSection(&g_lock);
    if (!g_engine || g_shutting_down || st->generation != g_engine_generation) {
        LeaveCriticalSection(&g_lock);
        st->init_result = PBE_ERR_NOT_INITIALIZED;
        goto stream_ready_fail;
    }
    st->format = wfx; wfx = NULL;
    XAUDIO2_SEND_DESCRIPTOR send_desc = {0u, AudioBusVoiceLocked(st->bus)};
    XAUDIO2_VOICE_SENDS send_list = {1u, &send_desc};
    hr = IXAudio2_CreateSourceVoice(g_engine, &st->voice, st->format, 0, AUDIO_MAX_PITCH,
                                    (IXAudio2VoiceCallback *)&st->cb, &send_list, NULL);
    if (FAILED(hr) || !st->voice) {
        LeaveCriticalSection(&g_lock);
        st->init_result = PBE_AUDIO_ERR_DEVICE;
        goto stream_ready_fail;
    }
    (void)IXAudio2SourceVoice_SetVolume(st->voice, st->volume, XAUDIO2_COMMIT_NOW);
    if (st->pitch != 1.0f) (void)IXAudio2SourceVoice_SetFrequencyRatio(st->voice, st->pitch, XAUDIO2_COMMIT_NOW);
    if (st->pan != 0.0f) (void)AudioApplyPanBusLocked(st->voice, st->format, st->pan, st->bus);
    if (!InterlockedCompareExchange(&st->paused, 0, 0))
        (void)IXAudio2SourceVoice_Start(st->voice, 0, XAUDIO2_COMMIT_NOW);
    InterlockedExchange(&st->active, 1);
    st->init_result = PBE_OK;
    LeaveCriticalSection(&g_lock);
    SetEvent(st->ready_event);

    while (!InterlockedCompareExchange(&st->stop_req, 0, 0)) {
        XAUDIO2_VOICE_STATE vstate;
        EnterCriticalSection(&g_lock);
        if (!st->voice || g_shutting_down) { LeaveCriticalSection(&g_lock); break; }
        IXAudio2SourceVoice_GetState(st->voice, &vstate, XAUDIO2_VOICE_NOSAMPLESPLAYED);
        LeaveCriticalSection(&g_lock);

        if (InterlockedCompareExchange(&st->eof, 0, 0)) {
            if (vstate.BuffersQueued == 0u) {
                InterlockedExchange(&st->active, 0);
                break;
            }
            WaitForSingleObject(st->wake_event, 50u);
            continue;
        }
        if (vstate.BuffersQueued >= AUDIO_STREAM_BUFFERS) {
            WaitForSingleObject(st->wake_event, 50u);
            continue;
        }

        uint32_t slot = st->next_chunk;
        BYTE *dst = st->chunks[slot];
        UINT32 filled = 0u;
        int hit_eos = 0;

        while (filled < AUDIO_STREAM_CHUNK_BYTES && !InterlockedCompareExchange(&st->stop_req, 0, 0)) {
            if (pending_off < pending_len && pending_buf) {
                UINT32 avail = pending_len - pending_off;
                UINT32 space = AUDIO_STREAM_CHUNK_BYTES - filled;
                UINT32 take = avail < space ? avail : space;
                memcpy(dst + filled, pending_buf + pending_off, take);
                filled += take;
                pending_off += take;
                if (pending_off >= pending_len) { free(pending_buf); pending_buf = NULL; pending_len = pending_off = 0u; }
                continue;
            }
            DWORD flags = 0u;
            IMFSample *sample = NULL;
            hr = IMFSourceReader_ReadSample(reader, MF_SOURCE_READER_FIRST_AUDIO_STREAM, 0u, NULL, &flags, NULL, &sample);
            if (FAILED(hr)) { hit_eos = 1; break; }
            if (flags & MF_SOURCE_READERF_ENDOFSTREAM) {
                if (sample) IMFSample_Release(sample);
                if (InterlockedCompareExchange(&st->loop, 0, 0)) {
                    PROPVARIANT pv;
                    PropVariantInit(&pv);
                    pv.vt = VT_I8;
                    pv.hVal.QuadPart = 0;
                    static const GUID k_guid_zero = {0};
                    (void)IMFSourceReader_SetCurrentPosition(reader, &k_guid_zero, &pv);
                    continue;
                }
                hit_eos = 1;
                break;
            }
            if (!sample) continue;
            IMFMediaBuffer *mb = NULL;
            hr = IMFSample_ConvertToContiguousBuffer(sample, &mb);
            IMFSample_Release(sample);
            if (FAILED(hr) || !mb) continue;
            BYTE *data = NULL;
            DWORD max_len = 0u, cur_len = 0u;
            hr = IMFMediaBuffer_Lock(mb, &data, &max_len, &cur_len);
            if (SUCCEEDED(hr) && data && cur_len) {
                UINT32 space = AUDIO_STREAM_CHUNK_BYTES - filled;
                UINT32 take = cur_len < space ? cur_len : space;
                memcpy(dst + filled, data, take);
                filled += take;
                if (cur_len > take) {
                    UINT32 rem = cur_len - take;
                    pending_buf = (BYTE *)malloc(rem);
                    if (pending_buf) {
                        memcpy(pending_buf, data + take, rem);
                        pending_len = rem;
                        pending_off = 0u;
                    }
                }
                IMFMediaBuffer_Unlock(mb);
            }
            IMFMediaBuffer_Release(mb);
        }

        if (InterlockedCompareExchange(&st->stop_req, 0, 0)) break;

        /* Align down to blockAlign */
        UINT32 ba = st->format ? st->format->nBlockAlign : 4u;
        if (ba) filled -= (filled % ba);
        if (filled > 0u || hit_eos) {
            XAUDIO2_BUFFER xbuf;
            memset(&xbuf, 0, sizeof(xbuf));
            xbuf.AudioBytes = filled;
            xbuf.pAudioData = dst;
            if (hit_eos) xbuf.Flags = XAUDIO2_END_OF_STREAM;
            st->chunk_len[slot] = filled;
            EnterCriticalSection(&g_lock);
            if (st->voice && !g_shutting_down)
                (void)IXAudio2SourceVoice_SubmitSourceBuffer(st->voice, &xbuf, NULL);
            LeaveCriticalSection(&g_lock);
            st->next_chunk = (slot + 1u) % AUDIO_STREAM_BUFFERS;
        }
        if (hit_eos) InterlockedExchange(&st->eof, 1);
    }

    goto stream_cleanup;

stream_ready_fail:
    SetEvent(st->ready_event);
stream_cleanup:
    free(pending_buf);
    if (out_type) IMFMediaType_Release(out_type);
    if (actual_type) IMFMediaType_Release(actual_type);
    if (wfx) CoTaskMemFree(wfx);
    if (reader) IMFSourceReader_Release(reader);
    EnterCriticalSection(&g_lock);
    if (g_active_decodes > 0u) --g_active_decodes;
    if (g_active_decodes == 0u) WakeAllConditionVariable(&g_decode_cv);
    LeaveCriticalSection(&g_lock);
stream_exit:
    if (com_init) CoUninitialize();
    return 0;
}

int AudioStreamOpenBus(int32_t id, const wchar_t *path, int loop, uint32_t bus)
{
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!path || !path[0] || bus >= PBE_AUDIO_BUS_COUNT) return PBE_ERR_INVALID_ARG;
    if (InterlockedCompareExchange(&g_audio_lost, 0, 0) != 0)
        (void)AudioRecover();
    size_t plen = wcslen(path);
    AudioStream *st = (AudioStream *)calloc(1u, sizeof(AudioStream));
    if (!st) return PBE_ERR_OUT_OF_MEMORY;
    st->id = id;
    st->path = (wchar_t *)malloc((plen + 1u) * sizeof(wchar_t));
    if (!st->path) { free(st); return PBE_ERR_OUT_OF_MEMORY; }
    memcpy(st->path, path, (plen + 1u) * sizeof(wchar_t));
    for (uint32_t i = 0; i < AUDIO_STREAM_BUFFERS; ++i) {
        st->chunks[i] = (BYTE *)malloc(AUDIO_STREAM_CHUNK_BYTES);
        if (!st->chunks[i]) {
            for (uint32_t j = 0; j < i; ++j) free(st->chunks[j]);
            free(st->path); free(st); return PBE_ERR_OUT_OF_MEMORY;
        }
    }
    st->wake_event = CreateEventW(NULL, FALSE, FALSE, NULL);
    st->ready_event = CreateEventW(NULL, TRUE, FALSE, NULL);
    if (!st->wake_event || !st->ready_event) {
        AudioStreamJoinAndDestroy(st);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    st->cb.lpVtbl = &g_stream_cb_vtbl;
    st->cb.stream = st;
    st->volume = 1.0f;
    st->pan = 0.0f;
    st->pitch = 1.0f;
    st->bus = bus;
    st->loop = loop ? 1 : 0;
    st->tag = g_audio_active_tag;
    st->init_result = PBE_AUDIO_ERR_DECODE;

    EnterCriticalSection(&g_lock);
    if (!g_engine || g_shutting_down) {
        LeaveCriticalSection(&g_lock);
        AudioStreamJoinAndDestroy(st);
        return PBE_ERR_NOT_INITIALIZED;
    }
    if (AudioFindStreamLocked(id)) {
        LeaveCriticalSection(&g_lock);
        AudioStreamJoinAndDestroy(st);
        return PBE_ERR_DUPLICATE_ID;
    }
    if (g_stream_count == g_stream_capacity) {
        uint32_t nc = g_stream_capacity ? g_stream_capacity * 2u : 4u;
        AudioStream **nx = (AudioStream **)realloc(g_streams, (size_t)nc * sizeof(AudioStream *));
        if (!nx) {
            LeaveCriticalSection(&g_lock);
            AudioStreamJoinAndDestroy(st);
            return PBE_ERR_OUT_OF_MEMORY;
        }
        g_streams = nx; g_stream_capacity = nc;
    }
    st->generation = g_engine_generation;
    g_streams[g_stream_count++] = st;
    LeaveCriticalSection(&g_lock);

    st->thread = CreateThread(NULL, 0, AudioStreamThreadProc, st, 0, NULL);
    if (!st->thread) {
        EnterCriticalSection(&g_lock);
        AudioStream *det = NULL;
        (void)AudioStreamDetachLocked(id, &det);
        LeaveCriticalSection(&g_lock);
        AudioStreamJoinAndDestroy(det ? det : st);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    WaitForSingleObject(st->ready_event, INFINITE);
    if (st->init_result != PBE_OK) {
        int err = st->init_result;
        EnterCriticalSection(&g_lock);
        AudioStream *det = NULL;
        (void)AudioStreamDetachLocked(id, &det);
        LeaveCriticalSection(&g_lock);
        AudioStreamJoinAndDestroy(det);
        return err;
    }
    return PBE_OK;
}

int AudioStreamOpen(int32_t id, const wchar_t *path, int loop)
{
    return AudioStreamOpenBus(id, path, loop, PBE_AUDIO_BUS_MUSIC);
}

int AudioStreamPause(int32_t id)
{
    HRESULT hr = S_OK;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    AudioStream *st = AudioFindStreamLocked(id);
    if (!st) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    if (st->voice && !InterlockedCompareExchange(&st->paused, 0, 0)) {
        hr = IXAudio2SourceVoice_Stop(st->voice, 0, XAUDIO2_COMMIT_NOW);
        if (SUCCEEDED(hr)) InterlockedExchange(&st->paused, 1);
    }
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioStreamResume(int32_t id)
{
    HRESULT hr = S_OK;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    AudioStream *st = AudioFindStreamLocked(id);
    if (!st) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    if (st->voice && InterlockedCompareExchange(&st->paused, 0, 0)) {
        hr = IXAudio2SourceVoice_Start(st->voice, 0, XAUDIO2_COMMIT_NOW);
        if (SUCCEEDED(hr)) InterlockedExchange(&st->paused, 0);
    }
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioStreamStop(int32_t id)
{
    return AudioStreamClose(id);
}

int AudioStreamClose(int32_t id)
{
    AudioStream *st = NULL;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    int found = AudioStreamDetachLocked(id, &st);
    LeaveCriticalSection(&g_lock);
    if (!found) return PBE_ERR_NOT_FOUND;
    AudioStreamJoinAndDestroy(st);
    return PBE_OK;
}

int AudioStreamSetVolume(int32_t id, float volume)
{
    HRESULT hr = S_OK;
    if (!(volume >= 0.0f && volume <= 1.0f)) return PBE_ERR_INVALID_ARG;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    AudioStream *st = AudioFindStreamLocked(id);
    if (!st) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    if (st->voice) hr = IXAudio2SourceVoice_SetVolume(st->voice, volume, XAUDIO2_COMMIT_NOW);
    if (SUCCEEDED(hr)) st->volume = volume;
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioStreamSetPan(int32_t id, float pan)
{
    int rc = PBE_OK;
    if (!(pan >= -1.0f && pan <= 1.0f)) return PBE_ERR_INVALID_ARG;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    AudioStream *st = AudioFindStreamLocked(id);
    if (!st) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    if (st->voice && st->format) rc = AudioApplyPanBusLocked(st->voice, st->format, pan, st->bus);
    if (rc == PBE_OK) st->pan = pan;
    LeaveCriticalSection(&g_lock);
    return rc;
}

int AudioStreamSetPitch(int32_t id, float ratio)
{
    return AudioSetPitch(id, ratio);
}

int AudioStreamSetBus(int32_t id, uint32_t bus)
{
    HRESULT hr = S_OK;
    if (bus >= PBE_AUDIO_BUS_COUNT) return PBE_ERR_INVALID_ARG;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    AudioStream *st = AudioFindStreamLocked(id);
    if (!st) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    st->bus = bus;
    if (st->voice) {
        XAUDIO2_SEND_DESCRIPTOR send_desc = {0u, AudioBusVoiceLocked(bus)};
        XAUDIO2_VOICE_SENDS send_list = {1u, &send_desc};
        hr = IXAudio2SourceVoice_SetOutputVoices(st->voice, &send_list);
        if (SUCCEEDED(hr) && st->pan != 0.0f && st->format)
            (void)AudioApplyPanBusLocked(st->voice, st->format, st->pan, bus);
    }
    LeaveCriticalSection(&g_lock);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

int AudioStreamIsPlaying(int32_t id)
{
    int playing = 0;
    if (!AudioEnsureLock()) return 0;
    EnterCriticalSection(&g_lock);
    AudioStream *st = AudioFindStreamLocked(id);
    if (st && InterlockedCompareExchange(&st->active, 0, 0) &&
        !InterlockedCompareExchange(&st->paused, 0, 0))
        playing = 1;
    LeaveCriticalSection(&g_lock);
    return playing;
}

int AudioMemoryTrim(void)
{
    if (!AudioEnsureLock()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    AudioPruneFinishedVoices();
    if (!g_track_count) {
        free(g_tracks); g_tracks = NULL; g_track_capacity = 0u;
    } else {
        AudioTrack *nx = (AudioTrack *)realloc(g_tracks, (size_t)g_track_count * sizeof(AudioTrack));
        if (nx) { g_tracks = nx; g_track_capacity = g_track_count; }
    }
    if (!g_voice_count) {
        free(g_voices); g_voices = NULL; g_voice_capacity = 0u;
    } else {
        AudioVoice *nx = (AudioVoice *)realloc(g_voices, (size_t)g_voice_count * sizeof(AudioVoice));
        if (nx) { g_voices = nx; g_voice_capacity = g_voice_count; }
    }
    if (!g_stream_count) {
        free(g_streams); g_streams = NULL; g_stream_capacity = 0u;
    } else {
        AudioStream **nx = (AudioStream **)realloc(g_streams, (size_t)g_stream_count * sizeof(AudioStream *));
        if (nx) { g_streams = nx; g_stream_capacity = g_stream_count; }
    }
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

uint64_t AudioMemoryPeakBytes(void)
{
    uint64_t peak = 0u;
    if (!AudioEnsureLock()) return 0u;
    EnterCriticalSection(&g_lock);
    uint64_t cur = AudioCurrentBytesLocked();
    if (cur > g_audio_peak_bytes) g_audio_peak_bytes = cur;
    peak = g_audio_peak_bytes;
    LeaveCriticalSection(&g_lock);
    return peak;
}

int AudioClearAll(void)
{
    if (!AudioEnsureLock()) return PBE_OK;
    EnterCriticalSection(&g_lock);
    AudioStream **old_streams = g_streams;
    uint32_t old_sc = g_stream_count;
    g_streams = NULL; g_stream_count = 0u; g_stream_capacity = 0u;
    for (uint32_t i = 0; i < old_sc; ++i) {
        if (old_streams[i]) {
            InterlockedExchange(&old_streams[i]->stop_req, 1);
            if (old_streams[i]->wake_event) SetEvent(old_streams[i]->wake_event);
        }
    }
    LeaveCriticalSection(&g_lock);
    for (uint32_t i = 0; i < old_sc; ++i) AudioStreamJoinAndDestroy(old_streams[i]);
    free(old_streams);
    EnterCriticalSection(&g_lock);
    while (g_voice_count) (void)AudioVoiceStopAt(g_voice_count - 1u);
    for (uint32_t i = 0; i < g_track_count; ++i) {
        PbeMemFree(g_tracks[i].pcm, g_tracks[i].pcm_is_vm);
        if (g_tracks[i].format) CoTaskMemFree(g_tracks[i].format);
    }
    g_track_count = 0u;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int AudioSetActiveTag(uint16_t tag)
{
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    g_audio_active_tag = tag;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

uint16_t AudioGetActiveTag(void)
{
    return g_audio_active_tag;
}

int AudioFreeTag(uint16_t tag)
{
    int removed = 0;
    AudioStream **dead = NULL;
    uint32_t dead_n = 0u;
    if (!tag || !AudioEnsureLock()) return 0;
    EnterCriticalSection(&g_lock);
    for (uint32_t i = g_stream_count; i > 0u; --i) {
        if (g_streams[i - 1u] && g_streams[i - 1u]->tag == tag) {
            AudioStream **tmp = (AudioStream **)realloc(dead, (size_t)(dead_n + 1u) * sizeof(AudioStream *));
            if (tmp) {
                dead = tmp;
                dead[dead_n++] = g_streams[i - 1u];
                InterlockedExchange(&g_streams[i - 1u]->stop_req, 1);
                if (g_streams[i - 1u]->wake_event) SetEvent(g_streams[i - 1u]->wake_event);
                if (i < g_stream_count)
                    memmove(&g_streams[i - 1u], &g_streams[i], (size_t)(g_stream_count - i) * sizeof(AudioStream *));
                --g_stream_count;
                ++removed;
            }
        }
    }
    for (uint32_t i = g_track_count; i > 0u; --i) {
        uint32_t idx = i - 1u;
        if (g_tracks[idx].tag == tag) {
            (void)AudioVoiceStopAllTrack(g_tracks[idx].id);
            PbeMemFree(g_tracks[idx].pcm, g_tracks[idx].pcm_is_vm);
            if (g_tracks[idx].format) CoTaskMemFree(g_tracks[idx].format);
            if (idx + 1u < g_track_count)
                memmove(&g_tracks[idx], &g_tracks[idx + 1u],
                        (size_t)(g_track_count - idx - 1u) * sizeof(AudioTrack));
            --g_track_count;
            ++removed;
        }
    }
    LeaveCriticalSection(&g_lock);
    for (uint32_t i = 0; i < dead_n; ++i) AudioStreamJoinAndDestroy(dead[i]);
    free(dead);
    return removed;
}

/* ========================================================================= */
/* 2D Spatial Audio & Smooth Volume Fades                                    */
/* ========================================================================= */
int AudioSetSpatial(int32_t track_id, float src_x, float src_y,
                    float listener_x, float listener_y, float max_dist)
{
    if (!(max_dist > 0.0f)) return PBE_ERR_INVALID_ARG;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    float dx = src_x - listener_x;
    float dy = src_y - listener_y;
    float dist = sqrtf(dx * dx + dy * dy);
    float norm = dist / max_dist;
    float vol = (norm >= 1.0f) ? 0.0f : (1.0f - norm) * (1.0f - norm);
    float pan = dx / max_dist;
    if (pan < -1.0f) pan = -1.0f;
    if (pan > 1.0f) pan = 1.0f;

    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    AudioStream *st = AudioFindStreamLocked(track_id);
    if (st) {
        if (st->voice) {
            (void)IXAudio2SourceVoice_SetVolume(st->voice, vol, XAUDIO2_COMMIT_NOW);
            if (st->format) (void)AudioApplyPanBusLocked(st->voice, st->format, pan, st->bus);
        }
        st->volume = vol;
        st->pan = pan;
        LeaveCriticalSection(&g_lock);
        return PBE_OK;
    }
    AudioPruneFinishedVoices();
    AudioTrack *track = AudioFindTrack(track_id);
    if (!track) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
    int applied = 0;
    for (uint32_t i = 0; i < g_voice_count; ++i) {
        if (g_voices[i].track_id == track_id && g_voices[i].voice) {
            (void)IXAudio2SourceVoice_SetVolume(g_voices[i].voice, vol, XAUDIO2_COMMIT_NOW);
            if (track->format)
                (void)AudioApplyPanBusLocked(g_voices[i].voice, track->format, pan, g_voices[i].bus);
            g_voices[i].volume = vol;
            g_voices[i].pan = pan;
            applied = 1;
        }
    }
    LeaveCriticalSection(&g_lock);
    return applied ? PBE_OK : PBE_AUDIO_ERR_STATE;
}

static DWORD WINAPI AudioFadeThreadProc(LPVOID param)
{
    (void)param;
    for (;;) {
        if (InterlockedCompareExchange(&g_fade_stop, 0, 0) != 0) break;
        LARGE_INTEGER now;
        QueryPerformanceCounter(&now);
        EnterCriticalSection(&g_lock);
        if (!g_engine || g_shutting_down || g_fade_count == 0u) {
            g_fade_count = 0u;
            if (g_fade_thread) {
                CloseHandle(g_fade_thread);
                g_fade_thread = NULL;
            }
            LeaveCriticalSection(&g_lock);
            return 0;
        }
        double freq = g_fade_freq.QuadPart > 0 ? (double)g_fade_freq.QuadPart : 1.0;
        uint32_t i = 0u;
        while (i < g_fade_count) {
            AudioFadeEntry *fe = &g_fades[i];
            double elapsed = (double)(now.QuadPart - fe->start_qpc.QuadPart) / freq;
            float t = (fe->duration_s <= 0.0) ? 1.0f : (float)(elapsed / fe->duration_s);
            if (t >= 1.0f) t = 1.0f;
            if (t < 0.0f) t = 0.0f;
            float vol = fe->start_vol + (fe->target_vol - fe->start_vol) * t;
            int alive = 0;
            if (fe->is_stream) {
                AudioStream *st = AudioFindStreamLocked(fe->id);
                if (st) {
                    alive = 1;
                    st->volume = vol;
                    if (st->voice)
                        (void)IXAudio2SourceVoice_SetVolume(st->voice, vol, XAUDIO2_COMMIT_NOW);
                }
            } else {
                int idx = AudioVoiceFind(fe->id);
                if (idx >= 0) {
                    alive = 1;
                    g_voices[idx].volume = vol;
                    if (g_voices[idx].voice)
                        (void)IXAudio2SourceVoice_SetVolume(g_voices[idx].voice, vol, XAUDIO2_COMMIT_NOW);
                }
            }
            if (!alive || t >= 1.0f) {
                g_fades[i] = g_fades[--g_fade_count];
            } else {
                ++i;
            }
        }
        int done = (g_fade_count == 0u);
        if (done && g_fade_thread) {
            CloseHandle(g_fade_thread);
            g_fade_thread = NULL;
        }
        LeaveCriticalSection(&g_lock);
        if (done) return 0;
        Sleep(8);
    }
    EnterCriticalSection(&g_lock);
    if (g_fade_thread) {
        CloseHandle(g_fade_thread);
        g_fade_thread = NULL;
    }
    LeaveCriticalSection(&g_lock);
    return 0;
}

static int AudioEnqueueFade(int32_t id, int is_stream, float target_vol, float duration_s)
{
    if (!(target_vol >= 0.0f && target_vol <= 1.0f) || !(duration_s >= 0.0f))
        return PBE_ERR_INVALID_ARG;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (!g_fade_freq.QuadPart) QueryPerformanceFrequency(&g_fade_freq);
    EnterCriticalSection(&g_lock);
    if (!g_engine) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_INITIALIZED; }
    float cur_vol = target_vol;
    if (is_stream) {
        AudioStream *st = AudioFindStreamLocked(id);
        if (!st) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
        cur_vol = st->volume;
        if (duration_s == 0.0f) {
            st->volume = target_vol;
            if (st->voice) (void)IXAudio2SourceVoice_SetVolume(st->voice, target_vol, XAUDIO2_COMMIT_NOW);
        }
    } else {
        AudioPruneFinishedVoices();
        if (!AudioFindTrack(id)) { LeaveCriticalSection(&g_lock); return PBE_ERR_NOT_FOUND; }
        int idx = AudioVoiceFind(id);
        if (idx < 0) { LeaveCriticalSection(&g_lock); return PBE_AUDIO_ERR_STATE; }
        cur_vol = g_voices[idx].volume;
        if (duration_s == 0.0f) {
            g_voices[idx].volume = target_vol;
            if (g_voices[idx].voice) (void)IXAudio2SourceVoice_SetVolume(g_voices[idx].voice, target_vol, XAUDIO2_COMMIT_NOW);
        }
    }
    if (duration_s == 0.0f) {
        /* Remove any existing fade for this id */
        for (uint32_t i = 0u; i < g_fade_count; ++i) {
            if (g_fades[i].id == id && g_fades[i].is_stream == is_stream) {
                g_fades[i] = g_fades[--g_fade_count];
                break;
            }
        }
        LeaveCriticalSection(&g_lock);
        return PBE_OK;
    }
    uint32_t slot = g_fade_count;
    for (uint32_t i = 0u; i < g_fade_count; ++i) {
        if (g_fades[i].id == id && g_fades[i].is_stream == is_stream) {
            slot = i;
            break;
        }
    }
    if (slot == g_fade_count) {
        if (g_fade_count == g_fade_capacity) {
            uint32_t nc = g_fade_capacity ? g_fade_capacity * 2u : 8u;
            AudioFadeEntry *nx = (AudioFadeEntry *)realloc(g_fades, (size_t)nc * sizeof(AudioFadeEntry));
            if (!nx) { LeaveCriticalSection(&g_lock); return PBE_ERR_OUT_OF_MEMORY; }
            g_fades = nx;
            g_fade_capacity = nc;
        }
        ++g_fade_count;
    }
    g_fades[slot].id = id;
    g_fades[slot].is_stream = is_stream;
    g_fades[slot].start_vol = cur_vol;
    g_fades[slot].target_vol = target_vol;
    g_fades[slot].duration_s = (double)duration_s;
    QueryPerformanceCounter(&g_fades[slot].start_qpc);
    if (!g_fade_thread) {
        InterlockedExchange(&g_fade_stop, 0);
        g_fade_thread = CreateThread(NULL, 0, AudioFadeThreadProc, NULL, 0, NULL);
    }
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

int AudioFadeTo(int32_t track_id, float target_vol, float duration_s)
{
    return AudioEnqueueFade(track_id, 0, target_vol, duration_s);
}

int AudioStreamFadeTo(int32_t stream_id, float target_vol, float duration_s)
{
    return AudioEnqueueFade(stream_id, 1, target_vol, duration_s);
}
