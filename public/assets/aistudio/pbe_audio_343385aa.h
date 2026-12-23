#ifndef PBE_AUDIO_H
#define PBE_AUDIO_H

#include <stddef.h>
#include <stdint.h>

#ifdef PBE_AUDIO_BUILD
#define PBE_AUDIO_API
#else
#define PBE_AUDIO_API __declspec(dllimport)
#endif

#define PBE_AUDIO_ERR_DEVICE (-7)
#define PBE_AUDIO_ERR_DECODE (-8)
#define PBE_AUDIO_ERR_STATE  (-9)

#define PBE_AUDIO_BUS_MASTER 0u
#define PBE_AUDIO_BUS_MUSIC  1u
#define PBE_AUDIO_BUS_SFX    2u
#define PBE_AUDIO_BUS_UI     3u
#define PBE_AUDIO_BUS_COUNT  4u

PBE_AUDIO_API int AudioInit(void);
PBE_AUDIO_API int AudioShutdown(void);
PBE_AUDIO_API int AudioLoadMp3(const wchar_t *path);
PBE_AUDIO_API int AudioLoadWav(const wchar_t *path);
PBE_AUDIO_API int AudioStart(int32_t track_id, uint32_t loop);
PBE_AUDIO_API int AudioPause(int32_t track_id);
PBE_AUDIO_API int AudioResume(int32_t track_id);
PBE_AUDIO_API int AudioStop(int32_t track_id);
PBE_AUDIO_API int AudioUnload(int32_t track_id);
PBE_AUDIO_API int AudioSetVolume(int32_t track_id, float volume);
PBE_AUDIO_API int AudioSetPan(int32_t track_id, float pan);
PBE_AUDIO_API int AudioSetPitch(int32_t track_id, float ratio);
PBE_AUDIO_API int AudioSetBus(int32_t track_id, uint32_t bus);
PBE_AUDIO_API int AudioBusVolume(uint32_t bus, float volume);
PBE_AUDIO_API int AudioGetBusVolume(uint32_t bus, float *out_vol);
PBE_AUDIO_API int AudioPlayOneShot(int32_t track_id, float volume, float pan);
PBE_AUDIO_API int AudioPlayOneShotEx(int32_t track_id, float volume, float pan, float pitch, uint32_t bus);
PBE_AUDIO_API int AudioIsPlaying(int32_t track_id);
PBE_AUDIO_API int AudioStreamOpen(int32_t id, const wchar_t *path, int loop);
PBE_AUDIO_API int AudioStreamOpenBus(int32_t id, const wchar_t *path, int loop, uint32_t bus);
PBE_AUDIO_API int AudioStreamPause(int32_t id);
PBE_AUDIO_API int AudioStreamResume(int32_t id);
PBE_AUDIO_API int AudioStreamStop(int32_t id);
PBE_AUDIO_API int AudioStreamClose(int32_t id);
PBE_AUDIO_API int AudioStreamSetVolume(int32_t id, float volume);
PBE_AUDIO_API int AudioStreamSetPan(int32_t id, float pan);
PBE_AUDIO_API int AudioStreamSetPitch(int32_t id, float ratio);
PBE_AUDIO_API int AudioStreamSetBus(int32_t id, uint32_t bus);
PBE_AUDIO_API int AudioStreamIsPlaying(int32_t id);
PBE_AUDIO_API int AudioMemoryTrim(void);
PBE_AUDIO_API uint64_t AudioMemoryPeakBytes(void);
PBE_AUDIO_API int AudioClearAll(void);
PBE_AUDIO_API int AudioSetActiveTag(uint16_t tag);
PBE_AUDIO_API uint16_t AudioGetActiveTag(void);
PBE_AUDIO_API int AudioFreeTag(uint16_t tag);
PBE_AUDIO_API int AudioIsLost(void);
PBE_AUDIO_API int AudioRecover(void);
PBE_AUDIO_API int AudioSetSpatial(int32_t track_id, float src_x, float src_y, float listener_x, float listener_y, float max_dist);
PBE_AUDIO_API int AudioFadeTo(int32_t track_id, float target_vol, float duration_s);
PBE_AUDIO_API int AudioStreamFadeTo(int32_t stream_id, float target_vol, float duration_s);

#endif
