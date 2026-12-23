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
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include "pbe_audio.h"
#include "pbe_mem.inc"

#define PBE_OK                  0
#define PBE_ERR_NOT_INITIALIZED (-1)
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

typedef struct AudioTrack {
    int32_t id;
    BYTE *pcm;
    UINT32 pcm_bytes;
    uint8_t pcm_is_vm;
    WAVEFORMATEX *format;
} AudioTrack;

typedef struct AudioVoice {
    int32_t track_id;
    IXAudio2SourceVoice *voice;
    int paused;
    int is_oneshot;
    float volume;
    float pan;
} AudioVoice;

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
static AudioVoice *g_voices;
static uint32_t g_voice_count;
static uint32_t g_voice_capacity;
static UINT32 g_output_channels = 2u;
static uint64_t g_engine_generation;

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
    hr = IXAudio2_CreateMasteringVoice(
        g_engine, &g_master_voice, XAUDIO2_DEFAULT_CHANNELS,
        XAUDIO2_DEFAULT_SAMPLERATE, 0, NULL, NULL, AudioCategory_GameMedia);
    if (FAILED(hr) || !g_master_voice) goto done;
    {
        XAUDIO2_VOICE_DETAILS details;
        IXAudio2MasteringVoice_GetVoiceDetails(g_master_voice, &details);
        g_output_channels = details.InputChannels ? details.InputChannels : 2u;
    }
    result = PBE_OK;

done:
    if (result != PBE_OK) {
        if (g_master_voice) {
            IXAudio2MasteringVoice_DestroyVoice(g_master_voice);
            g_master_voice = NULL;
        }
        if (g_engine) {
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

int AudioShutdown(void)
{
    int result;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    EnterCriticalSection(&g_lock);
    while (g_shutting_down)
        SleepConditionVariableCS(&g_decode_cv, &g_lock, INFINITE);
    g_shutting_down = 1;
    ++g_engine_generation;
    result = PBE_OK;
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
    if (g_master_voice) {
        IXAudio2MasteringVoice_DestroyVoice(g_master_voice);
        g_master_voice = NULL;
    }
    if (g_engine) {
        IXAudio2_Release(g_engine);
        g_engine = NULL;
    }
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
    bytes += (uint64_t)g_track_capacity * sizeof(AudioTrack);
    bytes += (uint64_t)g_voice_capacity * sizeof(AudioVoice);
    for (uint32_t i = 0; i < g_track_count; ++i) {
        bytes += (uint64_t)g_tracks[i].pcm_bytes;
        if (g_tracks[i].pcm_is_vm) {
            vm_bytes += (uint64_t)g_tracks[i].pcm_bytes;
            flags |= 1u;
        }
    }
    if (g_engine) flags |= 2u;
    out8[0] = bytes;
    out8[1] = vm_bytes;
    out8[2] = (uint64_t)g_track_capacity;
    out8[3] = (uint64_t)g_track_count;
    out8[4] = (uint64_t)g_voice_capacity;
    out8[5] = (uint64_t)g_voice_count;
    out8[6] = g_limit_pcm_bytes;
    out8[7] = flags;
    LeaveCriticalSection(&g_lock);
    return PBE_OK;
}

static int AudioApplyPanLocked(IXAudio2SourceVoice *voice,
                               const WAVEFORMATEX *format, float pan)
{
    float matrix[16] = {0.0f};
    HRESULT hr;
    if (g_output_channels < 2u || g_output_channels > 8u ||
        (format->nChannels != 1u && format->nChannels != 2u)) {
        return PBE_AUDIO_ERR_DEVICE;
    }
    {
        UINT32 src_ch = format->nChannels;
        float left_gain = pan > 0.0f ? 1.0f - pan : 1.0f;
        float right_gain = pan < 0.0f ? 1.0f + pan : 1.0f;
        if (src_ch == 1u) {
            matrix[0u * 1u + 0u] = left_gain;
            matrix[1u * 1u + 0u] = right_gain;
        } else {
            matrix[0u * 2u + 0u] = left_gain;
            matrix[0u * 2u + 1u] = 0.0f;
            matrix[1u * 2u + 0u] = 0.0f;
            matrix[1u * 2u + 1u] = right_gain;
        }
    }
    hr = IXAudio2SourceVoice_SetOutputMatrix(voice, NULL,
        format->nChannels, g_output_channels, matrix, XAUDIO2_COMMIT_NOW);
    return FAILED(hr) ? PBE_AUDIO_ERR_DEVICE : PBE_OK;
}

static int AudioStartVoiceLocked(AudioTrack *track, uint32_t loop,
                                 float volume, float pan, int is_oneshot)
{
    IXAudio2SourceVoice *voice = NULL;
    XAUDIO2_BUFFER buffer;
    HRESULT hr;
    AudioVoice entry;
    if (!AudioVoicesReserve(g_voice_count + 1u))
        return PBE_ERR_OUT_OF_MEMORY;
    hr = IXAudio2_CreateSourceVoice(
        g_engine, &voice, track->format, 0, XAUDIO2_DEFAULT_FREQ_RATIO,
        NULL, NULL, NULL);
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
    if (SUCCEEDED(hr) && pan != 0.0f) {
        int pan_result = AudioApplyPanLocked(voice, track->format, pan);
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
    g_voices[g_voice_count++] = entry;
    return PBE_OK;
}

int AudioStart(int32_t track_id, uint32_t loop)
{
    AudioTrack *track;
    int result;
    if (!AudioEnsureLock()) return PBE_ERR_OUT_OF_MEMORY;
    if (loop > 1u) return PBE_ERR_INVALID_ARG;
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
    result = AudioApplyPanLocked(g_voices[index].voice, track->format, pan);
    if (result == PBE_OK) g_voices[index].pan = pan;
    LeaveCriticalSection(&g_lock);
    return result;
}
