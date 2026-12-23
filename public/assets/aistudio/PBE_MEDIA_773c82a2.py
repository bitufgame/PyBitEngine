import ctypes as _c
import os as _os
import operator as _operator

from .PBE_COMMON import (
    PBE_ERR_INVALID_ARG, PackIds, _check_i32, _groups, _colors_groups, _scalars,
    _has_line_widget_callbacks, _forget_line_widget_targets,
)

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_media.dll"
    )
)

_f = _c.c_float
_i = _c.c_int32
_u = _c.c_uint32
_w = _c.c_wchar_p
_pu = _c.POINTER(_u)

_SINGLE_ABI = {
    "MediaGifLoad": (_w,),
    "MediaGifImageSize": (_i, _pu, _pu),
    "MediaGifSprite": (_i, _i, _f, _f, _f, _f, _f, _f, _f, _f, _f, _u),
    "MediaGifSpriteBatch": (
        _c.POINTER(_i), _u, _c.POINTER(_i), _u,
        _c.POINTER(_f), _u, _c.POINTER(_f), _u,
        _c.POINTER(_f), _u, _c.POINTER(_f), _u,
        _c.POINTER(_u), _u,
    ),
    "MediaGifPause": (_i,),
    "MediaGifPauseBatch": (_c.POINTER(_i), _u),
    "MediaGifResume": (_i,),
    "MediaGifResumeBatch": (_c.POINTER(_i), _u),
    "MediaGifStop": (_i,),
    "MediaGifSetFrame": (_i, _u),
    "MediaGifSetSpeed": (_i, _f),
    "MediaGifStopBatch": (_c.POINTER(_i), _u),
    "MediaGifRemoveSprite": (_i,),
    "MediaGifRemoveSpriteBatch": (_c.POINTER(_i), _u),
    "MediaGifExists": (_i,),
    "MediaGifExistsBatch": (_c.POINTER(_i), _u, _c.POINTER(_c.c_uint8)),
    "MediaGifUnload": (_i,),
}

for _name, _args in _SINGLE_ABI.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args


def _normal_id(value):
    """NORMAL IDs reject bool/overflow instead of letting ctypes coerce them."""
    try:
        return _check_i32(value)
    except (TypeError, ValueError, OverflowError):
        return None


def _normal_ids(values):
    try:
        return PackIds(values)
    except (TypeError, ValueError, OverflowError):
        return None

# MAX: direct native entry points.
MediaGifLoad = _d.MediaGifLoad
MediaGifImageSize = _d.MediaGifImageSize
MediaGifSprite = _d.MediaGifSprite
MediaGifSpriteBatch = _d.MediaGifSpriteBatch
MediaGifPause = _d.MediaGifPause
MediaGifPauseBatch = _d.MediaGifPauseBatch
MediaGifResume = _d.MediaGifResume
MediaGifResumeBatch = _d.MediaGifResumeBatch
MediaGifStop = _d.MediaGifStop
MediaGifSetFrame = _d.MediaGifSetFrame
MediaGifSetSpeed = _d.MediaGifSetSpeed
MediaGifStopBatch = _d.MediaGifStopBatch
MediaGifRemoveSprite = _d.MediaGifRemoveSprite
MediaGifRemoveSpriteBatch = _d.MediaGifRemoveSpriteBatch
MediaGifExistsBatch = _d.MediaGifExistsBatch
MediaGifExists = _d.MediaGifExists
MediaGifUnload = _d.MediaGifUnload


def FMediaGifLoad(path: str) -> int:
    try:
        normalized = _os.fsdecode(_os.fspath(path))
    except (TypeError, ValueError, OSError):
        return PBE_ERR_INVALID_ARG
    if "\0" in normalized:
        return PBE_ERR_INVALID_ARG
    return MediaGifLoad(normalized)


def FMediaGifImageSize(asset_id: int) -> tuple[int, int, int]:
    asset_id = _normal_id(asset_id)
    if asset_id is None:
        return PBE_ERR_INVALID_ARG, 0, 0
    width, height = _u(), _u()
    result = MediaGifImageSize(asset_id, _c.byref(width), _c.byref(height))
    return int(result), int(width.value), int(height.value)


def FMediaGifSprite(sprite_id: int, asset_id: int, x: float, y: float,
                    w: float = -1.0, h: float = -1.0,
                    color=(1.0, 1.0, 1.0, 1.0), speed: float = 1.0,
                    loop_limit: int = 0) -> int:
    sprite_id = _normal_id(sprite_id)
    asset_id = _normal_id(asset_id)
    if sprite_id is None or asset_id is None:
        return PBE_ERR_INVALID_ARG
    try:
        x, y, w, h, speed = map(float, (x, y, w, h, speed))
        if isinstance(loop_limit, bool):
            return PBE_ERR_INVALID_ARG
        loop_limit = _operator.index(loop_limit)
        if loop_limit < 0 or loop_limit > 0xFFFFFFFF:
            return PBE_ERR_INVALID_ARG
        if len(color) == 3:
            rgba = tuple(float(channel) for channel in color) + (1.0,)
        elif len(color) == 4:
            rgba = tuple(float(channel) for channel in color)
        else:
            return PBE_ERR_INVALID_ARG
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return MediaGifSprite(sprite_id, asset_id, x, y, w, h,
                          *rgba, speed, loop_limit)


def _u32_values(values):
    if isinstance(values, _c.Array):
        values = list(values)
    elif not isinstance(values, bool):
        try:
            values = [_operator.index(values)]
        except (TypeError, ValueError, OverflowError):
            pass
    else:
        values = [values]
    try:
        packed = []
        for value in values:
            if isinstance(value, bool):
                raise ValueError("bool non ammesso come uint32")
            value = _operator.index(value)
            if value < 0 or value > 0xFFFFFFFF:
                raise ValueError("valore uint32 fuori intervallo")
            packed.append(value)
        return (_u * len(packed))(*packed)
    except (TypeError, ValueError, OverflowError):
        raise ValueError("valori uint32 non validi")


def FMediaGifSpriteBatch(sprite_ids, asset_ids, xy, wh,
                         colors=(1.0, 1.0, 1.0, 1.0),
                         speeds=1.0, loop_limits=0) -> int:
    sprite_ids = _normal_ids(sprite_ids)
    asset_ids = _normal_ids(asset_ids)
    if sprite_ids is None or asset_ids is None:
        return PBE_ERR_INVALID_ARG
    if not len(sprite_ids):
        return 0
    try:
        xy, nxy = _groups(xy, 2)
        wh, nwh = _groups(wh, 2)
        colors, ncolors = _colors_groups(colors)
        speeds, nspeeds = _scalars(speeds)
        loops = _u32_values(loop_limits)
    except (TypeError, ValueError, IndexError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not len(asset_ids) or not nxy or not nwh or not ncolors or not nspeeds or not len(loops):
        return PBE_ERR_INVALID_ARG
    return MediaGifSpriteBatch(
        sprite_ids, len(sprite_ids), asset_ids, len(asset_ids),
        xy, nxy, wh, nwh, colors, ncolors, speeds, nspeeds, loops, len(loops)
    )


def FMediaGifPause(sprite_id: int) -> int:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifPause(sprite_id)


def FMediaGifPauseBatch(sprite_ids) -> int:
    ids = _normal_ids(sprite_ids)
    if ids is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifPauseBatch(ids, len(ids))


def FMediaGifResume(sprite_id: int) -> int:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifResume(sprite_id)


def FMediaGifResumeBatch(sprite_ids) -> int:
    ids = _normal_ids(sprite_ids)
    if ids is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifResumeBatch(ids, len(ids))


def FMediaGifStop(sprite_id: int) -> int:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifStop(sprite_id)


def FMediaGifSetFrame(sprite_id: int, frame_index: int) -> int:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return PBE_ERR_INVALID_ARG
    try:
        if isinstance(frame_index, bool):
            return PBE_ERR_INVALID_ARG
        frame_index = _operator.index(frame_index)
        if frame_index < 0 or frame_index > 0xFFFFFFFF:
            return PBE_ERR_INVALID_ARG
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return MediaGifSetFrame(sprite_id, frame_index)


def FMediaGifSetSpeed(sprite_id: int, speed: float) -> int:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return PBE_ERR_INVALID_ARG
    try:
        speed = float(speed)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return MediaGifSetSpeed(sprite_id, speed)


def FMediaGifStopBatch(sprite_ids) -> int:
    ids = _normal_ids(sprite_ids)
    if ids is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifStopBatch(ids, len(ids))


def FMediaGifRemoveSprite(sprite_id: int) -> int:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return PBE_ERR_INVALID_ARG
    result = MediaGifRemoveSprite(sprite_id)
    if result >= 0:
        _sprite_mod._forget_collision_objects((sprite_id,))
        _forget_line_widget_targets(2, (sprite_id,))
    return result


def FMediaGifRemoveSpriteBatch(sprite_ids) -> int:
    ids = _normal_ids(sprite_ids)
    if ids is None:
        return PBE_ERR_INVALID_ARG
    if not len(ids):
        return 0
    if (not _sprite_mod._collider_callbacks
            and not _sprite_mod._window_collider_callbacks
            and not _has_line_widget_callbacks()):
        return MediaGifRemoveSpriteBatch(ids, len(ids))
    existed = (_c.c_uint8 * len(ids))()
    found = MediaGifExistsBatch(ids, len(ids), existed)
    if found < 0:
        return found
    result = MediaGifRemoveSpriteBatch(ids, len(ids))
    if result > 0:
        removed = [int(ids[i]) for i in range(len(ids)) if existed[i]]
        _sprite_mod._forget_collision_objects(removed)
        _forget_line_widget_targets(2, removed)
    return result


def FMediaGifExistsBatch(sprite_ids):
    ids = _normal_ids(sprite_ids)
    if ids is None:
        return PBE_ERR_INVALID_ARG
    out = (_c.c_uint8 * len(ids))()
    result = MediaGifExistsBatch(ids, len(ids), out)
    return [bool(value) for value in out] if result >= 0 else result


def FMediaGifExists(sprite_id: int) -> bool:
    sprite_id = _normal_id(sprite_id)
    if sprite_id is None:
        return False
    return MediaGifExists(sprite_id) > 0


def FMediaGifUnload(asset_id: int) -> int:
    asset_id = _normal_id(asset_id)
    if asset_id is None:
        return PBE_ERR_INVALID_ARG
    return MediaGifUnload(asset_id)


# =============================================================================
# Ogni GIF animata e' uno Sprite (stesso ID passato a MediaGifSprite), quindi
# eredita le operazioni generiche di Sprite. Creazione, texture, rimozione e
# playback restano API Media-specifiche. MediaGifStop è riservata al playback;
# lo stop del movimento usa l'alias esplicito StopMovement.
# =============================================================================
from . import PBE_SPRITE as _sprite_mod  # noqa: E402
for _n in ("Collider", "ColliderStatic", "ColliderStop", "WindowCollider",
           "WindowColliderStop", "WindowEdgeContact", "WindowOutOfBounds",
           "ColliderBatch", "ColliderStaticBatch", "ColliderStopBatch",
           "WindowColliderBatch", "WindowColliderStopBatch",
           "WindowEdgeContactBatch", "WindowOutOfBoundsBatch",
           "Hide", "Show", "HideBatch", "ShowBatch",
           "Rotation", "RotationBatch", "Z", "ZBatch",
           "Material", "MaterialBatch", "MaterialRange",
           "Space", "SpaceBatch", "SpaceRange",
           "Extrude", "ExtrudeBatch", "ExtrudeRange",
           "Move", "MoveBatch", "Size", "SizeBatch",
           "Color", "ColorBatch", "Transparency", "TransparencyBatch",
           "TransparencyTo", "TransparencyToBatch",
           "Flags", "FlagsBatch", "Uv", "UvBatch", "Crop", "CropBatch",
           "Moving", "MovingBatch", "MovingStop", "MovingStopBatch",
           "GoTo", "GoToBatch", "Follow", "FollowBatch",
           "RandomMove", "RandomMoveBatch", "PathStop", "PathStopBatch",
           "Sizing", "SizingBatch", "SizingStop", "SizingStopBatch",
           "Coloring", "ColoringBatch", "ColoringStop", "ColoringStopBatch",
           "DataBatch", "DataBatchRange", "DataBatchRangeSoA",
           "HitTest", "HitTestBatch", "Bounds", "Scale", "ScaleBatch"):
    globals()["MediaGif" + _n] = getattr(_sprite_mod, "Sprite" + _n)
    globals()["FMediaGif" + _n] = getattr(_sprite_mod, "FSprite" + _n)
del _n

# FMediaGifStop è riservata allo stop della GIF, quindi lo stop del movimento
# mantiene un nome non ambiguo. Sono disponibili wrapper NORMAL e puntatori MAX.
MediaGifStopMovement = _sprite_mod.SpriteStop
FMediaGifStopMovement = _sprite_mod.FSpriteStop
MediaGifStopMovementBatch = _sprite_mod.SpriteStopBatch
FMediaGifStopMovementBatch = _sprite_mod.FSpriteStopBatch

# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_MEDIA_LIMIT_FRAMES = 0
PBE_MEDIA_LIMIT_CANVAS_BYTES = 1
PBE_MEDIA_LIMIT_DIM = 2
PBE_MEDIA_LIMIT_ASSETS = 3
PBE_MEDIA_LIMIT_PLAYERS = 4

MediaSetLimit = _d.MediaSetLimit
MediaSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
MediaSetLimit.restype = _c.c_int32

MediaGetLimit = _d.MediaGetLimit
MediaGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
MediaGetLimit.restype = _c.c_int32

MediaReserve = _d.MediaReserve
MediaReserve.argtypes = (_c.c_uint32, _c.c_uint32)
MediaReserve.restype = _c.c_int32

MediaMemoryStats = _d.MediaMemoryStats
MediaMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
MediaMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FMediaSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(MediaSetLimit(k, v))


def FMediaGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(MediaGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FMediaReserve(assets: int = 0, players: int = 0) -> int:
    a, p = _mem_u64(assets), _mem_u64(players)
    if a is None or p is None or a > 0xFFFFFFFF or p > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(MediaReserve(a, p))


def FMediaMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    MediaMemoryStats(out)
    return _mem_stats_dict(out)


MediaMemoryTrim = _d.MediaMemoryTrim
MediaMemoryTrim.argtypes = ()
MediaMemoryTrim.restype = _c.c_int32

MediaMemoryPeakBytes = _d.MediaMemoryPeakBytes
MediaMemoryPeakBytes.argtypes = ()
MediaMemoryPeakBytes.restype = _c.c_uint64

MediaClearAll = _d.MediaClearAll
MediaClearAll.argtypes = ()
MediaClearAll.restype = _c.c_int32

MediaSetActiveTag = _d.MediaSetActiveTag
MediaSetActiveTag.argtypes = (_c.c_uint16,)
MediaSetActiveTag.restype = _c.c_int32

MediaGetActiveTag = _d.MediaGetActiveTag
MediaGetActiveTag.argtypes = ()
MediaGetActiveTag.restype = _c.c_uint16

MediaFreeTag = _d.MediaFreeTag
MediaFreeTag.argtypes = (_c.c_uint16,)
MediaFreeTag.restype = _c.c_int32


def FMediaMemoryTrim() -> int:
    return int(MediaMemoryTrim())


def FMediaMemoryPeakBytes() -> int:
    return int(MediaMemoryPeakBytes())


def FMediaClearAll() -> int:
    return int(MediaClearAll())


def FMediaSetActiveTag(tag: int) -> int:
    t = _mem_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(MediaSetActiveTag(t))


def FMediaGetActiveTag() -> int:
    return int(MediaGetActiveTag())


def FMediaFreeTag(tag: int) -> int:
    t = _mem_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(MediaFreeTag(t))


if "MediaGifUv" in globals():
    MediaGifUV = globals()["MediaGifUv"]
if "FMediaGifUv" in globals():
    FMediaGifUV = globals()["FMediaGifUv"]
if "MediaGifUvBatch" in globals():
    MediaGifUVBatch = globals()["MediaGifUvBatch"]
if "FMediaGifUvBatch" in globals():
    FMediaGifUVBatch = globals()["FMediaGifUvBatch"]


# --- Second-pass: Multi-frame Anim (APNG/WebP) + Native MF Video Player ---
MediaAnimLoad = _d.MediaAnimLoad
MediaAnimLoad.argtypes = (_w,)
MediaAnimLoad.restype = _i

MediaVideoLoad = _d.MediaVideoLoad
MediaVideoLoad.argtypes = (_w,)
MediaVideoLoad.restype = _i

MediaVideoSprite = _d.MediaVideoSprite
MediaVideoSprite.argtypes = (_i, _i, _f, _f, _f, _f)
MediaVideoSprite.restype = _i

MediaVideoPlay = _d.MediaVideoPlay
MediaVideoPlay.argtypes = (_i,)
MediaVideoPlay.restype = _i

MediaVideoPause = _d.MediaVideoPause
MediaVideoPause.argtypes = (_i,)
MediaVideoPause.restype = _i

MediaVideoStop = _d.MediaVideoStop
MediaVideoStop.argtypes = (_i,)
MediaVideoStop.restype = _i

MediaVideoSeek = _d.MediaVideoSeek
MediaVideoSeek.argtypes = (_i, _c.c_double)
MediaVideoSeek.restype = _i

MediaVideoSetLoop = _d.MediaVideoSetLoop
MediaVideoSetLoop.argtypes = (_i, _c.c_int)
MediaVideoSetLoop.restype = _i

MediaVideoUnload = _d.MediaVideoUnload
MediaVideoUnload.argtypes = (_i,)
MediaVideoUnload.restype = _i

MediaVideoDuration = _d.MediaVideoDuration
MediaVideoDuration.argtypes = (_i, _c.POINTER(_c.c_double))
MediaVideoDuration.restype = _i

MediaVideoTime = _d.MediaVideoTime
MediaVideoTime.argtypes = (_i, _c.POINTER(_c.c_double))
MediaVideoTime.restype = _i

MediaVideoSize = _d.MediaVideoSize
MediaVideoSize.argtypes = (_i, _c.POINTER(_i), _c.POINTER(_i))
MediaVideoSize.restype = _i


def FMediaAnimLoad(path: str) -> int:
    return int(MediaAnimLoad(str(path)))


def FMediaVideoLoad(path: str) -> int:
    return int(MediaVideoLoad(str(path)))


def FMediaVideoSprite(sprite_id: int, video_id: int, x: float, y: float, w: float, h: float) -> int:
    return int(MediaVideoSprite(int(sprite_id), int(video_id), float(x), float(y), float(w), float(h)))


def FMediaVideoPlay(video_id: int) -> int:
    return int(MediaVideoPlay(int(video_id)))


def FMediaVideoPause(video_id: int) -> int:
    return int(MediaVideoPause(int(video_id)))


def FMediaVideoStop(video_id: int) -> int:
    return int(MediaVideoStop(int(video_id)))


def FMediaVideoSeek(video_id: int, seconds: float) -> int:
    return int(MediaVideoSeek(int(video_id), float(seconds)))


def FMediaVideoSetLoop(video_id: int, loop: bool) -> int:
    return int(MediaVideoSetLoop(int(video_id), 1 if loop else 0))


def FMediaVideoUnload(video_id: int) -> int:
    return int(MediaVideoUnload(int(video_id)))


def FMediaVideoDuration(video_id: int) -> float | None:
    out = _c.c_double(0.0)
    return float(out.value) if MediaVideoDuration(int(video_id), _c.byref(out)) == 0 else None


def FMediaVideoTime(video_id: int) -> float | None:
    out = _c.c_double(0.0)
    return float(out.value) if MediaVideoTime(int(video_id), _c.byref(out)) == 0 else None


def FMediaVideoSize(video_id: int) -> tuple[int, int] | None:
    w, h = _i(0), _i(0)
    if MediaVideoSize(int(video_id), _c.byref(w), _c.byref(h)) != 0:
        return None
    return (int(w.value), int(h.value))

# >>> PBE_STATIC_EXPORTS_START
from typing import TYPE_CHECKING as _TYPE_CHECKING, Any as _Any
if _TYPE_CHECKING:
    Any = _Any
    def FMediaGifBounds(id: int) -> Any: ...
    def FMediaGifCollider(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FMediaGifColliderBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FMediaGifColliderStatic(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FMediaGifColliderStaticBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FMediaGifColliderStop(id: Any, collider_id: Any) -> Any: ...
    def FMediaGifColliderStopBatch(ids: Any, collider_ids: Any) -> Any: ...
    def FMediaGifColor(id: int, r: Any = None, g: Any = None, b: Any = None, a: Any = None) -> int: ...
    def FMediaGifColorBatch(ids: Any, colors: Any, mask: int = 15) -> int: ...
    def FMediaGifColoring(id: int, interval: float, colors: Any) -> int: ...
    def FMediaGifColoringBatch(ids: Any, interval: Any, colors: Any, stagger: bool = False) -> int: ...
    def FMediaGifColoringStop(id: int) -> int: ...
    def FMediaGifColoringStopBatch(ids: Any) -> int: ...
    def FMediaGifCrop(id: int, x: float, y: float, w: float, h: float) -> int: ...
    def FMediaGifCropBatch(ids: Any, crops: Any) -> int: ...
    def FMediaGifDataBatch(ids: Any, data: Any, mask: int = 7, trusted: bool = False) -> int: ...
    def FMediaGifDataBatchRange(first_id: int, data: Any, mask: int = 7, trusted: bool = False) -> int: ...
    def FMediaGifDataBatchRangeSoA(first_id: int, count: int, xy: Any = None, wh: Any = None, colors: Any = None, mask: int = 7, trusted: bool = False) -> int: ...
    def FMediaGifExtrude(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int: ...
    def FMediaGifExtrudeBatch(ids: Any, extrudes: Any) -> int: ...
    def FMediaGifExtrudeRange(first_id: int, count: int, extrudes: Any) -> int: ...
    def FMediaGifFlags(id: int, mask: int, flags: int) -> int: ...
    def FMediaGifFlagsBatch(ids: Any, flags: Any, mask: int) -> int: ...
    def FMediaGifFollow(id: int, target_id: int, mask: int, speed: float) -> int: ...
    def FMediaGifFollowBatch(ids: Any, targets: Any, mask: int, speeds: Any) -> int: ...
    def FMediaGifGoTo(id: int, target_id: int, mask: int, speed: float) -> int: ...
    def FMediaGifGoToBatch(ids: Any, targets: Any, mask: int, speeds: Any) -> int: ...
    def FMediaGifHide(id: int) -> int: ...
    def FMediaGifHideBatch(ids: Any) -> Any: ...
    def FMediaGifHitTest(id: int, x: int, y: int) -> bool: ...
    def FMediaGifHitTestBatch(ids: Any, x: Any, y: Any = None) -> Any: ...
    def FMediaGifMaterial(id: Any, value: Any) -> Any: ...
    def FMediaGifMaterialBatch(ids: Any, values: Any) -> Any: ...
    def FMediaGifMaterialRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FMediaGifMove(id: int, x: Any = None, y: Any = None) -> int: ...
    def FMediaGifMoveBatch(ids: Any, xy: Any, mask: int = 3) -> int: ...
    def FMediaGifMoving(id: int, mask: int, speed: float) -> int: ...
    def FMediaGifMovingBatch(ids: Any, mask: int, speeds: Any) -> int: ...
    def FMediaGifMovingStop(id: int, mask: int = 3) -> int: ...
    def FMediaGifMovingStopBatch(ids: Any, mask: int = 3) -> int: ...
    def FMediaGifPathStop(id: int) -> int: ...
    def FMediaGifPathStopBatch(ids: Any) -> int: ...
    def FMediaGifRandomMove(id: int, mask: int, speed: float) -> int: ...
    def FMediaGifRandomMoveBatch(ids: Any, mask: int, speeds: Any) -> int: ...
    def FMediaGifRotation(id: int, degrees: float) -> int: ...
    def FMediaGifRotationBatch(ids: Any, degrees: Any) -> int: ...
    def FMediaGifScale(id: int, sx: float, sy: Any = None) -> int: ...
    def FMediaGifScaleBatch(ids: Any, sxy: Any) -> int: ...
    def FMediaGifShow(id: int) -> int: ...
    def FMediaGifShowBatch(ids: Any) -> Any: ...
    def FMediaGifSize(id: int, w: Any = None, h: Any = None) -> int: ...
    def FMediaGifSizeBatch(ids: Any, wh: Any, mask: int = 3) -> int: ...
    def FMediaGifSizing(id: int, w: Any = None, h: Any = None) -> int: ...
    def FMediaGifSizingBatch(ids: Any, swsh: Any, mask: int = 3) -> int: ...
    def FMediaGifSizingStop(id: int, mask: int = 3) -> int: ...
    def FMediaGifSizingStopBatch(ids: Any, mask: int = 3) -> int: ...
    def FMediaGifSpace(id: Any, value: Any) -> Any: ...
    def FMediaGifSpaceBatch(ids: Any, values: Any) -> Any: ...
    def FMediaGifSpaceRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FMediaGifTransparency(id: int, alpha: float) -> int: ...
    def FMediaGifTransparencyBatch(ids: Any, alphas: Any) -> int: ...
    def FMediaGifTransparencyTo(id: int, alpha: float, speed: float) -> int: ...
    def FMediaGifTransparencyToBatch(ids: Any, alpha_speed: Any) -> int: ...
    def FMediaGifUv(id: int, u0: float, v0: float, u1: float, v1: float) -> int: ...
    def FMediaGifUvBatch(ids: Any, uv: Any) -> int: ...
    def FMediaGifWindowCollider(id: Any, window: Any, callback: Any) -> Any: ...
    def FMediaGifWindowColliderBatch(ids: Any, window: Any, callback: Any) -> Any: ...
    def FMediaGifWindowColliderStop(id: Any) -> Any: ...
    def FMediaGifWindowColliderStopBatch(ids: Any) -> Any: ...
    def FMediaGifWindowEdgeContact(id: Any) -> Any: ...
    def FMediaGifWindowEdgeContactBatch(ids: Any) -> Any: ...
    def FMediaGifWindowOutOfBounds(id: Any) -> Any: ...
    def FMediaGifWindowOutOfBoundsBatch(ids: Any) -> Any: ...
    def FMediaGifZ(id: int, z: int) -> int: ...
    def FMediaGifZBatch(ids: Any, z_values: Any) -> int: ...
    def MediaGifBounds(id: int, out_x_ptr: Any, out_y_ptr: Any, out_w_ptr: Any, out_h_ptr: Any) -> int: ...
    def MediaGifCollider(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def MediaGifColliderBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def MediaGifColliderStatic(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def MediaGifColliderStaticBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def MediaGifColliderStop(id: int, collider_id: int) -> int: ...
    def MediaGifColliderStopBatch(ids: Any, collider_ids: Any, count: int) -> int: ...
    def MediaGifColor(id: int, mask: int, r: float, g: float, b: float, a: float) -> int: ...
    def MediaGifColorBatch(ids: Any, count: int, mask: int, colors: Any, n_colors: int) -> int: ...
    def MediaGifColoring(id: int, interval: float, colors: Any, n_colors: int) -> int: ...
    def MediaGifColoringBatch(ids: Any, count: int, intervals: Any, n_intervals: int, colors: Any, n_colors: int, stagger: int) -> int: ...
    def MediaGifColoringStop(id: int) -> int: ...
    def MediaGifColoringStopBatch(ids: Any, count: int) -> int: ...
    def MediaGifCrop(id: int, x: float, y: float, w: float, h: float) -> int: ...
    def MediaGifCropBatch(ids: Any, count: int, crops: Any, n_crops: int) -> int: ...
    def MediaGifDataBatch(ids: Any, count: int, mask: int, data: Any) -> int: ...
    def MediaGifDataBatchRange(first_id: int, count: int, mask: int, data: Any) -> int: ...
    def MediaGifDataBatchRangeSoA(first_id: int, count: int, mask: int, xy: Any, n_xy: int, wh: Any, n_wh: int, colors: Any, n_colors: int) -> int: ...
    def MediaGifExtrude(id: int, height: float, lean_x: float, shade_front: float, shade_side: float, bevel: float) -> int: ...
    def MediaGifExtrudeBatch(ids: Any, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def MediaGifExtrudeRange(first_id: int, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def MediaGifFlags(id: int, clear_mask: int, set_mask: int) -> int: ...
    def MediaGifFlagsBatch(ids: Any, count: int, clear_mask: int, flags: Any, n_flags: int) -> int: ...
    def MediaGifFollow(id1: int, id2: int, mask: int, speed: float) -> int: ...
    def MediaGifFollowBatch(ids: Any, count: int, targets: Any, n_targets: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def MediaGifGoTo(id1: int, id2: int, mask: int, speed: float) -> int: ...
    def MediaGifGoToBatch(ids: Any, count: int, targets: Any, n_targets: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def MediaGifHide(id: int) -> int: ...
    def MediaGifHideBatch(ids: Any, count: int) -> int: ...
    def MediaGifHitTest(id: int, x: int, y: int) -> int: ...
    def MediaGifHitTestBatch(ids: Any, count: int, points: Any, n_pts_xy: int, out_mask: Any) -> int: ...
    def MediaGifMaterial(id: int, value: int) -> int: ...
    def MediaGifMaterialBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def MediaGifMaterialRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def MediaGifMove(id: int, mask: int, x: float, y: float) -> int: ...
    def MediaGifMoveBatch(ids: Any, count: int, mask: int, xy: Any, n_xy: int) -> int: ...
    def MediaGifMoving(id: int, mask: int, speed: float) -> int: ...
    def MediaGifMovingBatch(ids: Any, count: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def MediaGifMovingStop(id: int, mask: int) -> int: ...
    def MediaGifMovingStopBatch(ids: Any, count: int, mask: int) -> int: ...
    def MediaGifPathStop(id: int) -> int: ...
    def MediaGifPathStopBatch(ids: Any, count: int) -> int: ...
    def MediaGifRandomMove(id: int, mask: int, speed: float) -> int: ...
    def MediaGifRandomMoveBatch(ids: Any, count: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def MediaGifRotation(id: int, degrees: float) -> int: ...
    def MediaGifRotationBatch(ids: Any, count: int, degrees: Any, n_values: int) -> int: ...
    def MediaGifScale(id: int, sx: float, sy: float) -> int: ...
    def MediaGifScaleBatch(ids: Any, count: int, sxy: Any, n_values: int) -> int: ...
    def MediaGifShow(id: int) -> int: ...
    def MediaGifShowBatch(ids: Any, count: int) -> int: ...
    def MediaGifSize(id: int, mask: int, w: float, h: float) -> int: ...
    def MediaGifSizeBatch(ids: Any, count: int, mask: int, wh: Any, n_wh: int) -> int: ...
    def MediaGifSizing(id: int, mask: int, w: float, h: float) -> int: ...
    def MediaGifSizingBatch(ids: Any, count: int, mask: int, swsh: Any, n_values: int) -> int: ...
    def MediaGifSizingStop(id: int, mask: int) -> int: ...
    def MediaGifSizingStopBatch(ids: Any, count: int, mask: int) -> int: ...
    def MediaGifSpace(id: int, value: int) -> int: ...
    def MediaGifSpaceBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def MediaGifSpaceRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def MediaGifTransparency(id: int, alpha: float) -> int: ...
    def MediaGifTransparencyBatch(ids: Any, count: int, alphas: Any, n_values: int) -> int: ...
    def MediaGifTransparencyTo(id: int, max_alpha: float, speed: float) -> int: ...
    def MediaGifTransparencyToBatch(ids: Any, count: int, max_alpha_speed: Any, n_values: int) -> int: ...
    def MediaGifUv(id: int, u0: float, v0: float, u1: float, v1: float) -> int: ...
    def MediaGifUvBatch(ids: Any, count: int, uvs: Any, n_uvs: int) -> int: ...
    def MediaGifWindowCollider(id: int, hwnd: Any, cb_ptr: Any) -> int: ...
    def MediaGifWindowColliderBatch(ids: Any, count: int, hwnd: Any, cb_ptr: Any, out_mask: Any) -> int: ...
    def MediaGifWindowColliderStop(id: int) -> int: ...
    def MediaGifWindowColliderStopBatch(ids: Any, count: int) -> int: ...
    def MediaGifWindowEdgeContact(id: int) -> int: ...
    def MediaGifWindowEdgeContactBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def MediaGifWindowOutOfBounds(id: int) -> int: ...
    def MediaGifWindowOutOfBoundsBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def MediaGifZ(id: int, z: int) -> int: ...
    def MediaGifZBatch(ids: Any, count: int, zs: Any, n_zs: int) -> int: ...
# <<< PBE_STATIC_EXPORTS_END
