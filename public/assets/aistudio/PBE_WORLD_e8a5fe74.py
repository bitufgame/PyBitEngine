import ctypes as _c
import operator as _op
import os as _os

from .PBE_COMMON import PBE_ERR_INVALID_ARG, PackFloats
from . import PBE_RECT as _rect  # noqa: F401
from . import PBE_TEXT as _text  # noqa: F401
from . import PBE_SPRITE as _sprite  # noqa: F401
from . import PBE_LINE as _line  # noqa: F401

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_world.dll"
    )
)

_i = _c.c_int32
_u = _c.c_uint32
_f = _c.c_float
_pi = _c.POINTER(_i)
_pu = _c.POINTER(_u)
_pf = _c.POINTER(_f)

PBE_WORLD_RECT = 0
PBE_WORLD_TEXT = 1
PBE_WORLD_SPRITE = 2
PBE_WORLD_LINE = 3

_API = {
    "WorldOrbit": (_u, _i, _u, _i, _f, _f, _f),
    "WorldOrbitBatch": (_u, _pu, _pi, _pu, _pi, _pf, _pf, _pf),
    "WorldOrbitStop": (_u, _i),
    "WorldOrbitStopBatch": (_u, _pu, _pi),
    "WorldChainCreate": (_i, _u, _i, _pi, _u, _f),
    "WorldChainAppend": (_i, _i),
    "WorldChainAppendBatch": (_i, _pi, _u),
    "WorldChainRemove": (_i,),
    "WorldChainRemoveBatch": (_u, _pi),
    "WorldIntersects": (_u, _i, _u, _i, _u),
}

for _name, _args in _API.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args

# MAX: direct ctypes pointers for callers with prepacked native buffers.
WorldOrbit = _d.WorldOrbit
WorldOrbitBatch = _d.WorldOrbitBatch
WorldOrbitStop = _d.WorldOrbitStop
WorldOrbitStopBatch = _d.WorldOrbitStopBatch
WorldChainCreate = _d.WorldChainCreate
WorldChainAppend = _d.WorldChainAppend
WorldChainAppendBatch = _d.WorldChainAppendBatch
WorldChainRemove = _d.WorldChainRemove
WorldChainRemoveBatch = _d.WorldChainRemoveBatch
WorldIntersects = _d.WorldIntersects


def _checked_i32(value) -> int | None:
    if isinstance(value, bool):
        return None
    try:
        iv = _op.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if not (-0x80000000 <= iv <= 0x7FFFFFFF):
        return None
    return iv


def _checked_u32(value) -> int | None:
    if isinstance(value, bool):
        return None
    try:
        iv = _op.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if not (0 <= iv <= 0xFFFFFFFF):
        return None
    return iv


def _checked_id_list(ids):
    if isinstance(ids, _c.Array) and getattr(ids, "_type_", None) is _i:
        return ids
    out = []
    try:
        for v in ids:
            iv = _checked_i32(v)
            if iv is None:
                return None
            out.append(iv)
    except (TypeError, ValueError, OverflowError):
        return None
    return (_i * len(out))(*out)


def FWorldOrbit(object_type: int, object_id: int,
                target_type: int, target_id: int,
                radius: float, speed: float, phase: float = 0.0,
                degrees: bool = False) -> int:
    ot = _checked_u32(object_type)
    oid = _checked_i32(object_id)
    tt = _checked_u32(target_type)
    tid = _checked_i32(target_id)
    if ot is None or oid is None or tt is None or tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        rad = float(radius)
        spd = float(speed)
        phs = float(phase)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if degrees:
        return WorldOrbitDeg(ot, oid, tt, tid, rad, spd, phs)
    return WorldOrbit(ot, oid, tt, tid, rad, spd, phs)


WorldOrbitDeg = _d.WorldOrbitDeg
WorldOrbitDeg.argtypes = (_u, _i, _u, _i, _f, _f, _f)
WorldOrbitDeg.restype = _i


def FWorldOrbitDeg(object_type: int, object_id: int,
                   target_type: int, target_id: int,
                   radius: float, speed_deg: float, phase_deg: float = 0.0) -> int:
    return FWorldOrbit(object_type, object_id, target_type, target_id,
                       radius, speed_deg, phase_deg, degrees=True)


def FWorldOrbitBatch(objects, targets, radii, speeds, phases=None) -> int:
    """NORMAL convenience; use WorldOrbitBatch with prepacked buffers for repeated updates."""
    try:
        obj_list = list(objects)
        tgt_list = list(targets)
        rad_list = list(radii)
        spd_list = list(speeds)
        phs_list = [0.0] * len(obj_list) if phases is None else list(phases)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    count = len(obj_list)
    if len(tgt_list) != count or len(rad_list) != count or len(spd_list) != count or len(phs_list) != count:
        return PBE_ERR_INVALID_ARG
    if not count:
        return 0
    otypes = []
    oids = []
    ttypes = []
    tids = []
    try:
        for ot_raw, oid_raw in obj_list:
            ot = _checked_u32(ot_raw)
            oid = _checked_i32(oid_raw)
            if ot is None or oid is None:
                return PBE_ERR_INVALID_ARG
            otypes.append(ot)
            oids.append(oid)
        for tt_raw, tid_raw in tgt_list:
            tt = _checked_u32(tt_raw)
            tid = _checked_i32(tid_raw)
            if tt is None or tid is None:
                return PBE_ERR_INVALID_ARG
            ttypes.append(tt)
            tids.append(tid)
        object_types = (_u * count)(*otypes)
        object_ids = (_i * count)(*oids)
        target_types = (_u * count)(*ttypes)
        target_ids = (_i * count)(*tids)
        packed_radii = PackFloats(rad_list)
        packed_speeds = PackFloats(spd_list)
        packed_phases = PackFloats(phs_list)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if len(packed_radii) != count or len(packed_speeds) != count or len(packed_phases) != count:
        return PBE_ERR_INVALID_ARG
    return WorldOrbitBatch(
        count, object_types, object_ids, target_types, target_ids,
        packed_radii, packed_speeds, packed_phases
    )


def FWorldOrbitStop(object_type: int, object_id: int) -> int:
    ot = _checked_u32(object_type)
    oid = _checked_i32(object_id)
    if ot is None or oid is None:
        return PBE_ERR_INVALID_ARG
    return WorldOrbitStop(ot, oid)


def FWorldOrbitStopBatch(objects) -> int:
    try:
        obj_list = list(objects)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    count = len(obj_list)
    if not count:
        return 0
    otypes = []
    oids = []
    try:
        for ot_raw, oid_raw in obj_list:
            ot = _checked_u32(ot_raw)
            oid = _checked_i32(oid_raw)
            if ot is None or oid is None:
                return PBE_ERR_INVALID_ARG
            otypes.append(ot)
            oids.append(oid)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    types = (_u * count)(*otypes)
    ids = (_i * count)(*oids)
    return WorldOrbitStopBatch(count, types, ids)


def FWorldChainCreate(chain_id: int, object_type: int, head_id: int,
                      segment_ids, spacing: float) -> int:
    cid = _checked_i32(chain_id)
    ot = _checked_u32(object_type)
    hid = _checked_i32(head_id)
    ids = _checked_id_list(segment_ids)
    if cid is None or ot is None or hid is None or ids is None:
        return PBE_ERR_INVALID_ARG
    try:
        sp = float(spacing)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return WorldChainCreate(cid, ot, hid, ids, len(ids), sp)


def FWorldChainAppend(chain_id: int, segment_id: int) -> int:
    cid = _checked_i32(chain_id)
    sid = _checked_i32(segment_id)
    if cid is None or sid is None:
        return PBE_ERR_INVALID_ARG
    return WorldChainAppend(cid, sid)


def FWorldChainAppendBatch(chain_id: int, segment_ids) -> int:
    cid = _checked_i32(chain_id)
    ids = _checked_id_list(segment_ids)
    if cid is None or ids is None:
        return PBE_ERR_INVALID_ARG
    return WorldChainAppendBatch(cid, ids, len(ids))


def FWorldChainRemove(chain_id: int) -> int:
    cid = _checked_i32(chain_id)
    if cid is None:
        return PBE_ERR_INVALID_ARG
    return WorldChainRemove(cid)


def FWorldChainRemoveBatch(chain_ids) -> int:
    ids = _checked_id_list(chain_ids)
    if ids is None:
        return PBE_ERR_INVALID_ARG
    return WorldChainRemoveBatch(len(ids), ids)


def FWorldIntersects(kind_a: int, id_a: int,
                     kind_b: int, id_b: int,
                     threshold: int = 128) -> bool:
    ka = _checked_u32(kind_a)
    ia = _checked_i32(id_a)
    kb = _checked_u32(kind_b)
    ib = _checked_i32(id_b)
    th = _checked_u32(threshold)
    if ka is None or ia is None or kb is None or ib is None or th is None:
        return False
    return WorldIntersects(ka, ia, kb, ib, th) > 0


# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_WORLD_LIMIT_ORBITS = 0
PBE_WORLD_LIMIT_CHAINS = 1
PBE_WORLD_LIMIT_CHAIN_HISTORY = 2

WorldSetLimit = _d.WorldSetLimit
WorldSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
WorldSetLimit.restype = _c.c_int32

WorldGetLimit = _d.WorldGetLimit
WorldGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
WorldGetLimit.restype = _c.c_int32

WorldReserve = _d.WorldReserve
WorldReserve.argtypes = (_c.c_uint32, _c.c_uint32, _c.c_uint32)
WorldReserve.restype = _c.c_int32

WorldMemoryStats = _d.WorldMemoryStats
WorldMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
WorldMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FWorldSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(WorldSetLimit(k, v))


def FWorldGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(WorldGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FWorldReserve(orbits: int = 0, chains: int = 0, snapshot_items: int = 0) -> int:
    o, ch, s = _mem_u64(orbits), _mem_u64(chains), _mem_u64(snapshot_items)
    if o is None or ch is None or s is None or o > 0xFFFFFFFF or ch > 0xFFFFFFFF or s > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(WorldReserve(o, ch, s))


def FWorldMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    WorldMemoryStats(out)
    return _mem_stats_dict(out)


# --- Spatial Queries & Step 1 Memory/Tag APIs ---
from .PBE_COMMON import (  # noqa: E402
    PBE_QUERY_RECT, PBE_QUERY_TEXT, PBE_QUERY_SPRITE, PBE_QUERY_LINE, PBE_QUERY_ALL,
)

WorldQueryRect = _d.WorldQueryRect
WorldQueryRect.argtypes = (_f, _f, _f, _f, _u, _pi, _pu, _u, _pu)
WorldQueryRect.restype = _i

WorldQueryCircle = _d.WorldQueryCircle
WorldQueryCircle.argtypes = (_f, _f, _f, _u, _pi, _pu, _u, _pu)
WorldQueryCircle.restype = _i

WorldRaycast = _d.WorldRaycast
WorldRaycast.argtypes = (_f, _f, _f, _f, _f, _u, _pi, _pu, _pf, _pf)
WorldRaycast.restype = _i

WorldRaycastAll = _d.WorldRaycastAll
WorldRaycastAll.argtypes = (_f, _f, _f, _f, _f, _u, _pi, _pu, _pf, _u, _pu)
WorldRaycastAll.restype = _i

WorldMemoryTrim = _d.WorldMemoryTrim
WorldMemoryTrim.argtypes = ()
WorldMemoryTrim.restype = _i

WorldMemoryPeakBytes = _d.WorldMemoryPeakBytes
WorldMemoryPeakBytes.argtypes = ()
WorldMemoryPeakBytes.restype = _c.c_uint64

WorldClearAll = _d.WorldClearAll
WorldClearAll.argtypes = ()
WorldClearAll.restype = _i

WorldSetActiveTag = _d.WorldSetActiveTag
WorldSetActiveTag.argtypes = (_c.c_uint16,)
WorldSetActiveTag.restype = _i

WorldGetActiveTag = _d.WorldGetActiveTag
WorldGetActiveTag.argtypes = ()
WorldGetActiveTag.restype = _c.c_uint16

WorldFreeTag = _d.WorldFreeTag
WorldFreeTag.argtypes = (_c.c_uint16,)
WorldFreeTag.restype = _i


def FWorldQueryRect(x: float, y: float, w: float, h: float,
                    type_mask: int = PBE_QUERY_ALL, max_results: int = 256) -> list[tuple[int, int]]:
    mr = _checked_u32(max_results)
    tm = _checked_u32(type_mask)
    if mr is None or tm is None or mr == 0:
        return []
    out_ids = (_i * mr)()
    out_types = (_u * mr)()
    out_n = _u(0)
    try:
        rc = int(WorldQueryRect(float(x), float(y), float(w), float(h), tm,
                                out_ids, out_types, mr, _c.byref(out_n)))
    except (TypeError, ValueError, OverflowError):
        return []
    if rc < 0:
        return []
    n = min(int(out_n.value), mr)
    return [(int(out_types[i]), int(out_ids[i])) for i in range(n)]


def FWorldQueryCircle(cx: float, cy: float, radius: float,
                      type_mask: int = PBE_QUERY_ALL, max_results: int = 256) -> list[tuple[int, int]]:
    mr = _checked_u32(max_results)
    tm = _checked_u32(type_mask)
    if mr is None or tm is None or mr == 0:
        return []
    out_ids = (_i * mr)()
    out_types = (_u * mr)()
    out_n = _u(0)
    try:
        rc = int(WorldQueryCircle(float(cx), float(cy), float(radius), tm,
                                  out_ids, out_types, mr, _c.byref(out_n)))
    except (TypeError, ValueError, OverflowError):
        return []
    if rc < 0:
        return []
    n = min(int(out_n.value), mr)
    return [(int(out_types[i]), int(out_ids[i])) for i in range(n)]


def FWorldRaycast(ox: float, oy: float, dx: float, dy: float, max_dist: float,
                  type_mask: int = PBE_QUERY_ALL) -> dict | None:
    tm = _checked_u32(type_mask)
    if tm is None:
        return None
    out_id = _i(0)
    out_type = _u(0)
    out_xy = (_f * 2)()
    out_d = _f(0.0)
    try:
        rc = int(WorldRaycast(float(ox), float(oy), float(dx), float(dy), float(max_dist),
                              tm, _c.byref(out_id), _c.byref(out_type), out_xy, _c.byref(out_d)))
    except (TypeError, ValueError, OverflowError):
        return None
    if rc != 1:
        return None
    return {
        "type": int(out_type.value),
        "id": int(out_id.value),
        "x": float(out_xy[0]),
        "y": float(out_xy[1]),
        "dist": float(out_d.value),
    }


def FWorldRaycastAll(ox: float, oy: float, dx: float, dy: float, max_dist: float,
                     type_mask: int = PBE_QUERY_ALL, max_results: int = 256) -> list[dict]:
    mr = _checked_u32(max_results)
    tm = _checked_u32(type_mask)
    if mr is None or tm is None or mr == 0:
        return []
    out_ids = (_i * mr)()
    out_types = (_u * mr)()
    out_dists = (_f * mr)()
    out_n = _u(0)
    try:
        rc = int(WorldRaycastAll(float(ox), float(oy), float(dx), float(dy), float(max_dist),
                                 tm, out_ids, out_types, out_dists, mr, _c.byref(out_n)))
    except (TypeError, ValueError, OverflowError):
        return []
    if rc < 0:
        return []
    n = min(int(out_n.value), mr)
    return [
        {"type": int(out_types[i]), "id": int(out_ids[i]), "dist": float(out_dists[i])}
        for i in range(n)
    ]


def FWorldMemoryTrim() -> int:
    return int(WorldMemoryTrim())


def FWorldMemoryPeakBytes() -> int:
    return int(WorldMemoryPeakBytes())


def FWorldClearAll() -> int:
    return int(WorldClearAll())


def FWorldSetActiveTag(tag: int) -> int:
    t = _mem_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(WorldSetActiveTag(t))


def FWorldGetActiveTag() -> int:
    return int(WorldGetActiveTag())


def FWorldFreeTag(tag: int) -> int:
    t = _mem_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(WorldFreeTag(t))


# --- Second-pass: Cross-Module Parent-Child Hierarchy ---
from .PBE_COMMON import PBE_ATTACH_POS, PBE_ATTACH_ROT, PBE_ATTACH_ALL  # noqa: E402

WorldAttach = _d.WorldAttach
WorldAttach.argtypes = (_u, _i, _u, _i, _f, _f, _f, _u)
WorldAttach.restype = _i

WorldDetach = _d.WorldDetach
WorldDetach.argtypes = (_u, _i)
WorldDetach.restype = _i

WorldAttachBatch = _d.WorldAttachBatch
WorldAttachBatch.argtypes = (_u, _pi, _u, _u, _i, _pf, _u)
WorldAttachBatch.restype = _i

WorldDetachBatch = _d.WorldDetachBatch
WorldDetachBatch.argtypes = (_u, _pi, _u)
WorldDetachBatch.restype = _i


def FWorldAttach(child_type: int, child_id: int, parent_type: int, parent_id: int,
                 off_x: float = 0.0, off_y: float = 0.0, off_rot: float = 0.0,
                 flags: int = PBE_ATTACH_ALL) -> int:
    try:
        return int(WorldAttach(int(child_type), int(child_id), int(parent_type), int(parent_id),
                               float(off_x), float(off_y), float(off_rot), int(flags)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FWorldDetach(child_type: int, child_id: int) -> int:
    try:
        return int(WorldDetach(int(child_type), int(child_id)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FWorldAttachBatch(child_type: int, child_ids, parent_type: int, parent_id: int,
                      offsets=None, flags: int = PBE_ATTACH_ALL) -> int:
    ids = PackIds(child_ids)
    n = len(ids)
    if n == 0:
        return 0
    off_arr = None
    if offsets is not None:
        flat = []
        for o in offsets:
            if isinstance(o, (tuple, list)):
                if len(o) == 2:
                    flat.extend((float(o[0]), float(o[1]), 0.0))
                else:
                    flat.extend((float(o[0]), float(o[1]), float(o[2])))
            else:
                flat.append(float(o))
        if len(flat) < n * 3:
            return PBE_ERR_INVALID_ARG
        off_arr = (_f * (n * 3))(*flat[:n * 3])
    return int(WorldAttachBatch(int(child_type), ids, n, int(parent_type), int(parent_id), off_arr, int(flags)))


def FWorldDetachBatch(child_type: int, child_ids) -> int:
    ids = PackIds(child_ids)
    n = len(ids)
    if n == 0:
        return 0
    return int(WorldDetachBatch(int(child_type), ids, n))
