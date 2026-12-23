"""Emettitori di particelle SoA nativi (pbe_particle.dll)."""
import ctypes as _c
import os as _os

from .PBE_COMMON import (
    PBE_BLEND_ALPHA, PBE_BLEND_MODE_COUNT, PBE_CLIP_RECT_MAX,
    PBE_ERR_INVALID_ARG, PBE_MATERIAL_LIT, PBE_MATERIAL_UNLIT,
    PBE_SPACE_HUD, PBE_SPACE_WORLD,
    _check_i32, _checked_u64, _memory_stats_dict, _rgba,
)

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_particle.dll"
    )
)

_i = _c.c_int32
_u = _c.c_uint32
_u16 = _c.c_uint16
_u64 = _c.c_uint64
_f = _c.c_float

PBE_PARTICLE_LIMIT_EMITTERS = 0
PBE_PARTICLE_LIMIT_PARTICLES = 1

_API = {
    "ParticleEmitterCreate": ((_i, _f, _f, _u), _i),
    "ParticleEmitterConfig": ((_i, _f, _f, _f, _f, _f, _f, _f), _i),
    "ParticleEmitterColor": ((_i, _f, _f, _f, _f, _f, _f, _f, _f), _i),
    "ParticleEmitterSize": ((_i, _f, _f), _i),
    "ParticleEmitterGravity": ((_i, _f, _f), _i),
    "ParticleEmitterMove": ((_i, _f, _f), _i),
    "ParticleEmitterStart": ((_i,), _i),
    "ParticleEmitterStop": ((_i,), _i),
    "ParticleEmitterBurst": ((_i, _u), _i),
    "ParticleEmitterBlend": ((_i, _u), _i),
    "ParticleEmitterClip": ((_i, _u), _i),
    "ParticleEmitterZ": ((_i, _i), _i),
    "ParticleEmitterMaterial": ((_i, _u), _i),
    "ParticleEmitterSpace": ((_i, _u), _i),
    "ParticleEmitterRemove": ((_i,), _i),
    "ParticleCount": ((), _u),
    "ParticleEmitterCount": ((), _u),
    "ParticleClearAll": ((), _i),
    "ParticleMemoryTrim": ((), _i),
    "ParticleReserve": ((_u, _u), _i),
    "ParticleSetLimit": ((_u, _u64), _i),
    "ParticleGetLimit": ((_u, _c.POINTER(_u64)), _i),
    "ParticleMemoryStats": ((_c.POINTER(_u64),), _i),
    "ParticleMemoryPeakBytes": ((), _u64),
    "ParticleSetActiveTag": ((_u16,), _i),
    "ParticleGetActiveTag": ((), _u16),
    "ParticleFreeTag": ((_u16,), _i),
}

for _name, (_args, _res) in _API.items():
    _fn = getattr(_d, _name)
    _fn.argtypes = _args
    _fn.restype = _res
    globals()[_name] = _fn


def _id(val):
    try:
        return _check_i32(val)
    except (TypeError, ValueError, OverflowError):
        return None


def FParticleEmitterCreate(emitter_id: int, x: float, y: float, max_particles: int = 1024) -> int:
    eid = _id(emitter_id)
    mp = _checked_u64(max_particles)
    if eid is None or mp is None or mp > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    try:
        return int(ParticleEmitterCreate(eid, float(x), float(y), mp))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FParticleEmitterConfig(emitter_id: int, cone_angle_deg: float = -90.0,
                           cone_spread_deg: float = 360.0,
                           speed_min: float = 40.0, speed_max: float = 120.0,
                           life_min: float = 0.3, life_max: float = 1.0,
                           rate: float = 60.0) -> int:
    eid = _id(emitter_id)
    if eid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(ParticleEmitterConfig(
            eid, float(cone_angle_deg), float(cone_spread_deg),
            float(speed_min), float(speed_max),
            float(life_min), float(life_max), float(rate),
        ))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FParticleEmitterColor(emitter_id: int, start_color=(1.0, 1.0, 1.0, 1.0),
                          end_color=(1.0, 1.0, 1.0, 0.0)) -> int:
    eid = _id(emitter_id)
    if eid is None:
        return PBE_ERR_INVALID_ARG
    try:
        c0 = _rgba(start_color)
        c1 = _rgba(end_color)
        return int(ParticleEmitterColor(eid, *c0, *c1))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FParticleEmitterSize(emitter_id: int, size0: float, size1: float = 0.0) -> int:
    eid = _id(emitter_id)
    if eid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(ParticleEmitterSize(eid, float(size0), float(size1)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FParticleEmitterGravity(emitter_id: int, gx: float, gy: float) -> int:
    eid = _id(emitter_id)
    if eid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(ParticleEmitterGravity(eid, float(gx), float(gy)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FParticleEmitterMove(emitter_id: int, x: float, y: float) -> int:
    eid = _id(emitter_id)
    if eid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(ParticleEmitterMove(eid, float(x), float(y)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FParticleEmitterStart(emitter_id: int) -> int:
    eid = _id(emitter_id)
    return PBE_ERR_INVALID_ARG if eid is None else int(ParticleEmitterStart(eid))


def FParticleEmitterStop(emitter_id: int) -> int:
    eid = _id(emitter_id)
    return PBE_ERR_INVALID_ARG if eid is None else int(ParticleEmitterStop(eid))


def FParticleEmitterBurst(emitter_id: int, count: int) -> int:
    eid = _id(emitter_id)
    cnt = _checked_u64(count)
    if eid is None or cnt is None or cnt > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(ParticleEmitterBurst(eid, cnt))


def FParticleEmitterBlend(emitter_id: int, blend_mode: int = PBE_BLEND_ALPHA) -> int:
    eid = _id(emitter_id)
    bm = _checked_u64(blend_mode)
    if eid is None or bm is None or bm >= PBE_BLEND_MODE_COUNT:
        return PBE_ERR_INVALID_ARG
    return int(ParticleEmitterBlend(eid, bm))


def FParticleEmitterClip(emitter_id: int, clip_id: int = 0) -> int:
    eid = _id(emitter_id)
    cid = _checked_u64(clip_id)
    if eid is None or cid is None or cid >= PBE_CLIP_RECT_MAX:
        return PBE_ERR_INVALID_ARG
    return int(ParticleEmitterClip(eid, cid))


def FParticleEmitterZ(emitter_id: int, z: int) -> int:
    eid = _id(emitter_id)
    zv = _id(z)
    if eid is None or zv is None:
        return PBE_ERR_INVALID_ARG
    return int(ParticleEmitterZ(eid, zv))


def FParticleEmitterMaterial(emitter_id: int, material: int = PBE_MATERIAL_LIT) -> int:
    eid = _id(emitter_id)
    mv = _checked_u64(material)
    if eid is None or mv is None or mv > PBE_MATERIAL_UNLIT:
        return PBE_ERR_INVALID_ARG
    return int(ParticleEmitterMaterial(eid, mv))


def FParticleEmitterSpace(emitter_id: int, space: int = PBE_SPACE_WORLD) -> int:
    eid = _id(emitter_id)
    sv = _checked_u64(space)
    if eid is None or sv is None or sv > PBE_SPACE_HUD:
        return PBE_ERR_INVALID_ARG
    return int(ParticleEmitterSpace(eid, sv))


def FParticleEmitterRemove(emitter_id: int) -> int:
    eid = _id(emitter_id)
    return PBE_ERR_INVALID_ARG if eid is None else int(ParticleEmitterRemove(eid))


def FParticleCount() -> int:
    return int(ParticleCount())


def FParticleEmitterCount() -> int:
    return int(ParticleEmitterCount())


def FParticleClearAll() -> int:
    return int(ParticleClearAll())


def FParticleMemoryTrim() -> int:
    return int(ParticleMemoryTrim())


def FParticleReserve(emitters: int = 0, particles: int = 0) -> int:
    e, p = _checked_u64(emitters), _checked_u64(particles)
    if e is None or p is None or e > 0xFFFFFFFF or p > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(ParticleReserve(e, p))


def FParticleSetLimit(kind: int, value: int) -> int:
    k, v = _checked_u64(kind), _checked_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(ParticleSetLimit(k, v))


def FParticleGetLimit(kind: int) -> int:
    k = _checked_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _u64(0)
    rc = int(ParticleGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FParticleMemoryStats() -> dict:
    out = (_u64 * 8)()
    ParticleMemoryStats(out)
    return _memory_stats_dict(out)


def FParticleMemoryPeakBytes() -> int:
    return int(ParticleMemoryPeakBytes())


def FParticleSetActiveTag(tag: int) -> int:
    t = _checked_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(ParticleSetActiveTag(t))


def FParticleGetActiveTag() -> int:
    return int(ParticleGetActiveTag())


def FParticleFreeTag(tag: int) -> int:
    t = _checked_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(ParticleFreeTag(t))
