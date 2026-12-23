#ifndef PBE_WORLD_H
#define PBE_WORLD_H

#include "pbe_scene.h"

#ifdef PBE_WORLD_BUILD
#define PBE_WORLD_API
#else
#define PBE_WORLD_API __declspec(dllimport)
#endif

enum {
    PBE_WORLD_RECT = 0u,
    PBE_WORLD_TEXT = 1u,
    PBE_WORLD_SPRITE = 2u,
    PBE_WORLD_LINE = 3u
};

PBE_WORLD_API int PbeWorldAttach(PbeNotifyFn notify, void *ctx);
PBE_WORLD_API void PbeWorldDetach(void);
PBE_WORLD_API void PbeWorldResetClock(void);
PBE_WORLD_API int PbeWorldMotionStep(void);
PBE_WORLD_API int PbeWorldMotionStepDt(double dt);
PBE_WORLD_API int PbeWorldHasMotion(void);

#endif
