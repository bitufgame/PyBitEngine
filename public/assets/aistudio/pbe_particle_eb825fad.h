#ifndef PBE_PARTICLE_H
#define PBE_PARTICLE_H

#include <stdint.h>
#include "pbe_scene.h"

#ifdef PBE_PARTICLE_BUILD
#define PBE_PARTICLE_API
#else
#define PBE_PARTICLE_API __declspec(dllimport)
#endif

typedef struct PbeParticleGpuQuad {
    float x, y, w, h;
    uint32_t rgba8;
    float corner_radius;
    uint32_t flags; /* bit 16 = UNLIT, bit 17 = HUD */
} PbeParticleGpuQuad;

PBE_PARTICLE_API int PbeParticleOpen(PbeNotifyFn fn, void *ctx);
PBE_PARTICLE_API void PbeParticleClose(void);
PBE_PARTICLE_API int PbeParticleHasMotion(void);
PBE_PARTICLE_API void PbeParticleResetClock(void);
PBE_PARTICLE_API int PbeParticleMotionStep(void);
PBE_PARTICLE_API int PbeParticleMotionStepDt(double dt);
PBE_PARTICLE_API UINT32 PbeParticleBuildGpuQuads(PbeParticleGpuQuad *out, UINT32 cap,
                                                 int32_t *out_z, uint8_t *out_blend,
                                                 uint16_t *out_clip,
                                                 UINT32 *out_total);

PBE_PARTICLE_API int ParticleEmitterCreate(int32_t id, float x, float y, uint32_t max_particles);
PBE_PARTICLE_API int ParticleEmitterConfig(int32_t id, float cone_angle_deg, float cone_spread_deg,
                                           float speed_min, float speed_max,
                                           float life_min, float life_max, float rate);
PBE_PARTICLE_API int ParticleEmitterColor(int32_t id,
                                          float r0, float g0, float b0, float a0,
                                          float r1, float g1, float b1, float a1);
PBE_PARTICLE_API int ParticleEmitterSize(int32_t id, float size0, float size1);
PBE_PARTICLE_API int ParticleEmitterGravity(int32_t id, float gx, float gy);
PBE_PARTICLE_API int ParticleEmitterMove(int32_t id, float x, float y);
PBE_PARTICLE_API int ParticleEmitterStart(int32_t id);
PBE_PARTICLE_API int ParticleEmitterStop(int32_t id);
PBE_PARTICLE_API int ParticleEmitterBurst(int32_t id, uint32_t count);
PBE_PARTICLE_API int ParticleEmitterBlend(int32_t id, uint32_t blend_mode);
PBE_PARTICLE_API int ParticleEmitterClip(int32_t id, uint32_t clip_id);
PBE_PARTICLE_API int ParticleEmitterZ(int32_t id, int32_t z);
PBE_PARTICLE_API int ParticleEmitterMaterial(int32_t id, uint32_t material);
PBE_PARTICLE_API int ParticleEmitterSpace(int32_t id, uint32_t space);
PBE_PARTICLE_API int ParticleEmitterRemove(int32_t id);
PBE_PARTICLE_API uint32_t ParticleCount(void);
PBE_PARTICLE_API uint32_t ParticleEmitterCount(void);
PBE_PARTICLE_API int ParticleClearAll(void);
PBE_PARTICLE_API int ParticleMemoryTrim(void);
PBE_PARTICLE_API int ParticleReserve(uint32_t emitters, uint32_t particles);
PBE_PARTICLE_API int ParticleSetLimit(uint32_t kind, uint64_t value);
PBE_PARTICLE_API int ParticleGetLimit(uint32_t kind, uint64_t *out_value);
PBE_PARTICLE_API int ParticleMemoryStats(uint64_t *out8);
PBE_PARTICLE_API uint64_t ParticleMemoryPeakBytes(void);
PBE_PARTICLE_API int ParticleSetActiveTag(uint16_t tag);
PBE_PARTICLE_API uint16_t ParticleGetActiveTag(void);
PBE_PARTICLE_API int ParticleFreeTag(uint16_t tag);

#endif /* PBE_PARTICLE_H */
