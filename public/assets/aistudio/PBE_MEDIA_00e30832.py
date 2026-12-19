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

