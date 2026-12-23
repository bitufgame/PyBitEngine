#ifndef PBE_MEDIA_H
#define PBE_MEDIA_H

#include "pbe_scene.h"

#ifdef PBE_MEDIA_BUILD
#define PBE_MEDIA_API
#else
#define PBE_MEDIA_API __declspec(dllimport)
#endif

PBE_MEDIA_API int PbeMediaAttach(PbeNotifyFn notify, void *ctx);
PBE_MEDIA_API void PbeMediaDetach(void);
PBE_MEDIA_API void PbeMediaResetClock(void);
PBE_MEDIA_API int PbeMediaMotionStep(void);
PBE_MEDIA_API int PbeMediaMotionStepDt(double dt);
PBE_MEDIA_API int PbeMediaHasMotion(void);

#endif
