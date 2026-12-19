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
PBE_AUDIO_API int AudioPlayOneShot(int32_t track_id, float volume, float pan);
PBE_AUDIO_API int AudioIsPlaying(int32_t track_id);

#endif
