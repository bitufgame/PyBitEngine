import ctypes as _c
import operator as _op
import os as _os
import threading as _threading

from .PBE_COMMON import (
    PBE_OK, PBE_BATCH_STAGGER, PBE_DATA_POSITION, PBE_DATA_SIZE, PBE_DATA_COLOR,
    PBE_DATA_ALL, PBE_DATA_TRUSTED, PackColors, PackFloats, PackIds, PackInts,
    PBE_ERR_INVALID_ARG, _colors_groups, _groups, _range_values, _scalars,
    _has_line_widget_callbacks, _forget_line_widget_targets,
)

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_sprite.dll"
    )
)

_f = _c.c_float
_i = _c.c_int32
_u = _c.c_uint32
_u8 = _c.c_uint8
_w = _c.c_wchar_p
_pf = _c.POINTER(_f)
_pi = _c.POINTER(_i)
_pu = _c.POINTER(_u)
_pu8 = _c.POINTER(_u8)
_pwp = _c.POINTER(_w)
_u_out = _c.POINTER(_u)

_SINGLE_ABI = {
    "SpriteLoad": (_w,),
    "SpriteLoadMemory": (_pu8, _u),
    "SpriteLoadRGBA": (_pu8, _u, _u, _u),
    "SpriteNormalMapLoad": (_w,),
    "SpriteNormalMapLoadMemory": (_pu8, _u),
    "SpriteNormalMapLoadRGBA": (_pu8, _u, _u, _u),
    "SpriteNormalMap": (_i, _i),
    "SpriteNormalMapBatch": (_pi, _u, _pi),
    "SpriteNormalMapRange": (_i, _u, _i),
    "SpriteImageSize": (_i, _u_out, _u_out),
    "SpriteUnload": (_i,),
    "Sprite": (_i, _f, _f, _w, _f, _f, _f, _f, _f, _f),
    "SpriteTex": (_i, _f, _f, _i, _f, _f, _f, _f, _f, _f),
    "SpriteRemove": (_i,),
    "SpriteExists": (_i,),
    "SpriteHitTest": (_i, _i, _i),
    "SpriteBounds": (_i, _pf, _pf, _pf, _pf),
    "SpriteImage": (_i, _w),
    "SpriteSetTex": (_i, _i),
    "SpriteHide": (_i,),
    "SpriteShow": (_i,),
    "SpriteMove": (_i, _u, _f, _f),
    "SpriteSize": (_i, _u, _f, _f),
    "SpriteScale": (_i, _f, _f),
    "SpriteRotation": (_i, _f),
    "SpriteZ": (_i, _i),
    "SpriteColor": (_i, _u, _f, _f, _f, _f),
    "SpriteTransparency": (_i, _f),
    "SpriteTransparencyTo": (_i, _f, _f),
    "SpriteFlags": (_i, _u, _u),
    "SpriteUv": (_i, _f, _f, _f, _f),
    "SpriteCrop": (_i, _f, _f, _f, _f),
    "SpriteMoving": (_i, _u, _f),
    "SpriteStop": (_i, _u),
    "SpriteMovingStop": (_i, _u),
    "SpriteGoTo": (_i, _i, _u, _f),
    "SpriteFollow": (_i, _i, _u, _f),
    "SpritePathStop": (_i,),
    "SpriteRandomMove": (_i, _u, _f),
    "SpriteSizing": (_i, _u, _f, _f),
    "SpriteSizingStop": (_i, _u),
    "SpriteColoring": (_i, _f, _pf, _u),
    "SpriteColoringStop": (_i,),
}

_BATCH_ABI = {
    "SpriteBatch": (_pi, _u, _pf, _pf, _u, _pwp, _u, _pf, _u),
    "SpriteBatchRange": (_i, _u, _pf, _pf, _u, _pwp, _u, _pf, _u),
    "SpriteTexBatch": (_pi, _u, _pf, _pf, _u, _pi, _u, _pf, _u),
    "SpriteTexBatchRange": (_i, _u, _pf, _pf, _u, _pi, _u, _pf, _u),
    "SpriteBatchRangeXYFast": (_i, _u, _pf, _pf, _f, _f, _i, _pf, _u),
    "SpriteRemoveBatch": (_pi, _u),
    "SpriteExistsBatch": (_pi, _u, _pu8),
    "SpriteHitTestBatch": (_pi, _u, _pi, _u, _pu8),
    "SpriteImageBatch": (_pi, _u, _pwp, _u),
    "SpriteSetTexBatch": (_pi, _u, _pi, _u),
    "SpriteMoveBatch": (_pi, _u, _u, _pf, _u),
    "SpriteSizeBatch": (_pi, _u, _u, _pf, _u),
    "SpriteScaleBatch": (_pi, _u, _pf, _u),
    "SpriteRotationBatch": (_pi, _u, _pf, _u),
    "SpriteZBatch": (_pi, _u, _pi, _u),
    "SpriteColorBatch": (_pi, _u, _u, _pf, _u),
    "SpriteTransparencyBatch": (_pi, _u, _pf, _u),
    "SpriteTransparencyToBatch": (_pi, _u, _pf, _u),
    "SpriteFlagsBatch": (_pi, _u, _u, _pu, _u),
    "SpriteUvBatch": (_pi, _u, _pf, _u),
    "SpriteCropBatch": (_pi, _u, _pf, _u),
    "SpriteDataBatch": (_pi, _u, _u, _pf),
    "SpriteDataBatchRange": (_i, _u, _u, _pf),
    "SpriteDataBatchRangeSoA": (_i, _u, _u, _pf, _u, _pf, _u, _pf, _u),
    "SpriteDataBatchRangeXYFast": (_i, _u, _pf, _pf, _pf, _u),
    "SpriteBorrowRangeXYC": (_i, _u, _pf, _pf, _pu),
    "SpriteMovingBatch": (_pi, _u, _u, _pf, _u),
    "SpriteStopBatch": (_pi, _u, _u),
    "SpriteMovingStopBatch": (_pi, _u, _u),
    "SpriteGoToBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "SpriteFollowBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "SpritePathStopBatch": (_pi, _u),
    "SpriteRandomMoveBatch": (_pi, _u, _u, _pf, _u),
    "SpriteSizingBatch": (_pi, _u, _u, _pf, _u),
    "SpriteSizingStopBatch": (_pi, _u, _u),
    "SpriteColoringBatch": (_pi, _u, _pf, _u, _pf, _u, _u),
    "SpriteColoringStopBatch": (_pi, _u),
}

for _name, _args in _SINGLE_ABI.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args

for _name, _args in _BATCH_ABI.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args

# MAX: puntatori ctypes diretti, senza wrapper aggiuntivi.
SpriteLoad = _d.SpriteLoad
SpriteLoadMemory = _d.SpriteLoadMemory
SpriteLoadRGBA = _d.SpriteLoadRGBA
SpriteNormalMapLoad = _d.SpriteNormalMapLoad
SpriteNormalMapLoadMemory = _d.SpriteNormalMapLoadMemory
SpriteNormalMapLoadRGBA = _d.SpriteNormalMapLoadRGBA
SpriteNormalMap = _d.SpriteNormalMap
SpriteNormalMapBatch = _d.SpriteNormalMapBatch
SpriteNormalMapRange = _d.SpriteNormalMapRange
SpriteImageSize = _d.SpriteImageSize
SpriteUnload = _d.SpriteUnload
Sprite = _d.Sprite
SpriteTex = _d.SpriteTex
SpriteRemove = _d.SpriteRemove
SpriteExists = _d.SpriteExists
SpriteHitTest = _d.SpriteHitTest
SpriteBounds = _d.SpriteBounds
SpriteImage = _d.SpriteImage
SpriteSetTex = _d.SpriteSetTex
SpriteHide = _d.SpriteHide
SpriteShow = _d.SpriteShow
SpriteMove = _d.SpriteMove
SpriteSize = _d.SpriteSize
SpriteScale = _d.SpriteScale
SpriteRotation = _d.SpriteRotation
SpriteZ = _d.SpriteZ
SpriteColor = _d.SpriteColor
SpriteTransparency = _d.SpriteTransparency
SpriteTransparencyTo = _d.SpriteTransparencyTo
SpriteFlags = _d.SpriteFlags
SpriteUv = _d.SpriteUv
SpriteCrop = _d.SpriteCrop
SpriteMoving = _d.SpriteMoving
SpriteStop = _d.SpriteStop
SpriteMovingStop = _d.SpriteMovingStop
SpriteGoTo = _d.SpriteGoTo
SpriteFollow = _d.SpriteFollow
SpritePathStop = _d.SpritePathStop
SpriteRandomMove = _d.SpriteRandomMove
SpriteSizing = _d.SpriteSizing
SpriteSizingStop = _d.SpriteSizingStop
SpriteColoring = _d.SpriteColoring
SpriteColoringStop = _d.SpriteColoringStop
SpriteBatch = _d.SpriteBatch
SpriteBatchRange = _d.SpriteBatchRange
SpriteTexBatch = _d.SpriteTexBatch
SpriteTexBatchRange = _d.SpriteTexBatchRange
SpriteBatchRangeXYFast = _d.SpriteBatchRangeXYFast
SpriteRemoveBatch = _d.SpriteRemoveBatch
SpriteExistsBatch = _d.SpriteExistsBatch
SpriteHitTestBatch = _d.SpriteHitTestBatch
SpriteImageBatch = _d.SpriteImageBatch
SpriteSetTexBatch = _d.SpriteSetTexBatch
SpriteMoveBatch = _d.SpriteMoveBatch
SpriteSizeBatch = _d.SpriteSizeBatch
SpriteScaleBatch = _d.SpriteScaleBatch
SpriteRotationBatch = _d.SpriteRotationBatch
SpriteZBatch = _d.SpriteZBatch
SpriteColorBatch = _d.SpriteColorBatch
SpriteTransparencyBatch = _d.SpriteTransparencyBatch
SpriteTransparencyToBatch = _d.SpriteTransparencyToBatch
SpriteFlagsBatch = _d.SpriteFlagsBatch
SpriteUvBatch = _d.SpriteUvBatch
SpriteCropBatch = _d.SpriteCropBatch
SpriteDataBatch = _d.SpriteDataBatch
SpriteDataBatchRange = _d.SpriteDataBatchRange
SpriteDataBatchRangeSoA = _d.SpriteDataBatchRangeSoA
SpriteDataBatchRangeXYFast = _d.SpriteDataBatchRangeXYFast
SpriteBorrowRangeXYC = _d.SpriteBorrowRangeXYC
SpriteMovingBatch = _d.SpriteMovingBatch
SpriteStopBatch = _d.SpriteStopBatch
SpriteMovingStopBatch = _d.SpriteMovingStopBatch
SpriteGoToBatch = _d.SpriteGoToBatch
SpriteFollowBatch = _d.SpriteFollowBatch
SpritePathStopBatch = _d.SpritePathStopBatch
SpriteRandomMoveBatch = _d.SpriteRandomMoveBatch
SpriteSizingBatch = _d.SpriteSizingBatch
SpriteSizingStopBatch = _d.SpriteSizingStopBatch
SpriteColoringBatch = _d.SpriteColoringBatch
SpriteColoringStopBatch = _d.SpriteColoringStopBatch

SPRITE_ID = _i
SPRITE_AUTO_SIZE = -1.0
SPRITE_FLIP_X = 0x01
SPRITE_FLIP_Y = 0x02
SPRITE_NEAREST = 0x04
SPRITE_MOVE_X = 0x01
SPRITE_MOVE_Y = 0x02
SPRITE_MOVE_X_ONLY = 0x04
SPRITE_MOVE_Y_ONLY = 0x08
SPRITE_SIZE_W = 0x01
SPRITE_SIZE_H = 0x02
SPRITE_COLOR_R = 0x01
SPRITE_COLOR_G = 0x02
SPRITE_COLOR_B = 0x04
SPRITE_COLOR_A = 0x08


_borrow_refs = None
_borrow_ref_lock = _threading.Lock()


def _borrow_float_buffer(values):
    dtype = getattr(values, "dtype", None)
    flags = getattr(values, "flags", None)
    cinfo = getattr(values, "ctypes", None)
    if (dtype is not None and getattr(dtype, "kind", None) == "f" and
            getattr(dtype, "itemsize", 0) == 4 and
            getattr(dtype, "isnative", True) and flags is not None and
            bool(getattr(flags, "c_contiguous", False)) and cinfo is not None):
        size = int(getattr(values, "size", -1))
        if size >= 0:
            return cinfo.data_as(_pf), values, size
    if isinstance(values, _c.Array):
        if getattr(values, "_type_", None) is _f:
            return values, values, len(values)
        converted = (_f * len(values))(*values)
        return converted, converted, len(converted)
    if hasattr(values, "reshape") and hasattr(values, "tolist"):
        values = values.reshape(-1).tolist()
    converted = PackFloats(values)
    return converted, converted, len(converted)


def _borrow_u32_buffer(values):
    dtype = getattr(values, "dtype", None)
    flags = getattr(values, "flags", None)
    cinfo = getattr(values, "ctypes", None)
    if (dtype is not None and getattr(dtype, "kind", None) == "u" and
            getattr(dtype, "itemsize", 0) == 4 and
            getattr(dtype, "isnative", True) and flags is not None and
            bool(getattr(flags, "c_contiguous", False)) and cinfo is not None):
        size = int(getattr(values, "size", -1))
        if size >= 0:
            return cinfo.data_as(_pu), values, size
    if isinstance(values, _c.Array) and getattr(values, "_type_", None) is _u:
        return values, values, len(values)
    if hasattr(values, "reshape") and hasattr(values, "tolist"):
        values = values.reshape(-1).tolist()
    converted = (_u * len(values))(*values)
    return converted, converted, len(converted)


def _checked_i32(value) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, _i):
        return value.value
    try:
        iv = _op.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if not (-0x80000000 <= iv <= 0x7FFFFFFF):
        return None
    return iv


def _bytes_buffer(data):
    if isinstance(data, _c.Array) and getattr(data, "_type_", None) is _u8:
        return data, len(data)
    try:
        mv = memoryview(data)
    except TypeError:
        raw = bytearray(data)
        return (_u8 * len(raw)).from_buffer(raw), len(raw)
    if not mv.c_contiguous:
        mv = memoryview(mv.tobytes())
    if not mv.readonly:
        if mv.format != "B":
            mv = mv.cast("B")
        return (_u8 * mv.nbytes).from_buffer(mv), mv.nbytes
    return (_u8 * mv.nbytes).from_buffer_copy(mv), mv.nbytes


def _array(values, width):
    if isinstance(values, _c.Array) and values._type_ is _f:
        if len(values) % width:
            raise ValueError(f"la lunghezza deve essere un multiplo di {width}")
        return values, len(values) // width
    packed = PackFloats(values)
    if len(packed) % width:
        raise ValueError(f"la lunghezza deve essere un multiplo di {width}")
    return packed, len(packed) // width


def _paths(paths):
    if isinstance(paths, (str, _os.PathLike)):
        paths = [paths]
    normalized = [_os.fsdecode(_os.fspath(path)) for path in paths]
    return (_w * len(normalized))(*normalized), len(normalized)


def _rgba_color(color):
    try:
        color = tuple(color)
    except (TypeError, ValueError, OverflowError):
        return None
    if len(color) == 3:
        return (*color, 1.0)
    if len(color) == 4:
        return color
    return None


# NORMAL: helpers retain native return codes; negative values are PBE_ERR_*.
def FSpriteLoad(path) -> int:
    return SpriteLoad(_os.fsdecode(_os.fspath(path)))


def FSpriteLoadMemory(data) -> int:
    buf, size = _bytes_buffer(data)
    return SpriteLoadMemory(buf, size)


def FSpriteLoadRGBA(rgba, width: int, height: int, stride: int = 0) -> int:
    """Load RGBA bytes; arbitrary MAX pointers must expose at least the required storage."""
    if isinstance(rgba, (bytes, bytearray, memoryview)):
        buf, size = _bytes_buffer(rgba)
    else:
        buf = rgba
        size = -1
    try:
        if any(isinstance(value, bool) for value in (width, height, stride)):
            return PBE_ERR_INVALID_ARG
        width = _op.index(width)
        height = _op.index(height)
        stride = _op.index(stride)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if (width <= 0 or height <= 0 or stride < 0 or
            width > 0xFFFFFFFF or height > 0xFFFFFFFF or stride > 0xFFFFFFFF):
        return PBE_ERR_INVALID_ARG
    if stride == 0:
        stride = width * 4
    elif stride < width * 4:
        return PBE_ERR_INVALID_ARG
    minimum = (height - 1) * stride + width * 4
    if size >= 0 and size < minimum:
        return PBE_ERR_INVALID_ARG
    if not isinstance(rgba, (bytes, bytearray, memoryview)):
        try:
            if hasattr(rgba, "_type_") and hasattr(rgba, "__len__"):
                if _c.sizeof(rgba) < minimum:
                    return PBE_ERR_INVALID_ARG
        except (TypeError, ValueError):
            return PBE_ERR_INVALID_ARG
    return SpriteLoadRGBA(_c.cast(buf, _pu8), width, height, stride)


def FSpriteNormalMapLoad(path) -> int:
    try:
        return SpriteNormalMapLoad(_os.fsdecode(_os.fspath(path)))
    except (TypeError, ValueError, OSError):
        return PBE_ERR_INVALID_ARG


def FSpriteNormalMapLoadMemory(data) -> int:
    try:
        buf, size = _bytes_buffer(data)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return SpriteNormalMapLoadMemory(buf, size)


def FSpriteNormalMapLoadRGBA(rgba, width: int, height: int, stride: int = 0) -> int:
    # Stessa validazione di FSpriteLoadRGBA: NORMAL/MAX condividono il contratto.
    if isinstance(rgba, (bytes, bytearray, memoryview)):
        buf, size = _bytes_buffer(rgba)
    else:
        buf, size = rgba, -1
    try:
        if any(isinstance(v, bool) for v in (width, height, stride)):
            return PBE_ERR_INVALID_ARG
        width, height, stride = map(_op.index, (width, height, stride))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if (width <= 0 or height <= 0 or stride < 0 or
            width > 0xFFFFFFFF or height > 0xFFFFFFFF or stride > 0xFFFFFFFF):
        return PBE_ERR_INVALID_ARG
    if stride == 0:
        stride = width * 4
    elif stride < width * 4:
        return PBE_ERR_INVALID_ARG
    minimum = (height - 1) * stride + width * 4
    if size >= 0 and size < minimum:
        return PBE_ERR_INVALID_ARG
    if size < 0:
        try:
            if hasattr(rgba, "_type_") and hasattr(rgba, "__len__") and _c.sizeof(rgba) < minimum:
                return PBE_ERR_INVALID_ARG
        except (TypeError, ValueError):
            return PBE_ERR_INVALID_ARG
    return SpriteNormalMapLoadRGBA(_c.cast(buf, _pu8), width, height, stride)


def FSpriteNormalMap(id: int, normal_tex_id: int = -1) -> int:
    try:
        sid, tid = _op.index(id), _op.index(normal_tex_id)
        if isinstance(id, bool) or isinstance(normal_tex_id, bool):
            return PBE_ERR_INVALID_ARG
        if not (-0x80000000 <= sid <= 0x7FFFFFFF and -1 <= tid <= 0x7FFFFFFF):
            return PBE_ERR_INVALID_ARG
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return SpriteNormalMap(sid, tid)


def FSpriteNormalMapBatch(ids, normal_tex_ids) -> int:
    packed_ids = PackIds(ids)
    packed_maps = PackIds(normal_tex_ids)
    if packed_ids is None or packed_maps is None or len(packed_ids) != len(packed_maps):
        return PBE_ERR_INVALID_ARG
    return SpriteNormalMapBatch(packed_ids, len(packed_ids), packed_maps)


def FSpriteNormalMapRange(first_id: int, count: int, normal_tex_id: int = -1) -> int:
    try:
        first_id, count, normal_tex_id = map(_op.index, (first_id, count, normal_tex_id))
        if any(isinstance(v, bool) for v in (first_id, count, normal_tex_id)):
            return PBE_ERR_INVALID_ARG
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if (not (-0x80000000 <= first_id <= 0x7FFFFFFF) or
            not (0 <= count <= 0xFFFFFFFF) or
            not (-1 <= normal_tex_id <= 0x7FFFFFFF) or
            (count and first_id + count - 1 > 0x7FFFFFFF)):
        return PBE_ERR_INVALID_ARG
    return SpriteNormalMapRange(first_id, count, normal_tex_id)


def FSpriteImageSize(tex_id: int):
    tid = _checked_i32(tex_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG, 0, 0
    width, height = _u(0), _u(0)
    rc = SpriteImageSize(tid, _c.byref(width), _c.byref(height))
    return rc, width.value, height.value


def FSpriteUnload(tex_id: int) -> int:
    tid = _checked_i32(tex_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    return SpriteUnload(tid)


def FSprite(id: int, x: float, y: float, path, w: float = SPRITE_AUTO_SIZE,
            h: float = SPRITE_AUTO_SIZE, color=(1.0, 1.0, 1.0, 1.0)) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    rgba = _rgba_color(color)
    if rgba is None:
        return PBE_ERR_INVALID_ARG
    r, g, b, a = rgba
    return Sprite(ident, x, y, _os.fsdecode(_os.fspath(path)), w, h, r, g, b, a)


def FSpriteTex(id: int, x: float, y: float, tex_id: int,
               w: float = SPRITE_AUTO_SIZE, h: float = SPRITE_AUTO_SIZE,
               color=(1.0, 1.0, 1.0, 1.0)) -> int:
    ident = _checked_i32(id)
    tid = _checked_i32(tex_id)
    if ident is None or tid is None:
        return PBE_ERR_INVALID_ARG
    rgba = _rgba_color(color)
    if rgba is None:
        return PBE_ERR_INVALID_ARG
    r, g, b, a = rgba
    return SpriteTex(ident, x, y, tid, w, h, r, g, b, a)


def FSpriteRemove(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    result = SpriteRemove(ident)
    if result == 0:
        _forget_collision_objects((ident,))
        _forget_line_widget_targets(2, (ident,))
    return result


def FSpriteExists(id: int) -> bool:
    ident = _checked_i32(id)
    if ident is None:
        return False
    return SpriteExists(ident) != 0


def FSpriteHitTest(id: int, x: int, y: int) -> bool:
    ident = _checked_i32(id)
    xi = _checked_i32(x)
    yi = _checked_i32(y)
    if ident is None or xi is None or yi is None:
        return False
    return SpriteHitTest(ident, xi, yi) != 0


def FSpriteBounds(id: int):
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG, 0.0, 0.0, 0.0, 0.0
    x, y, w, h = _f(), _f(), _f(), _f()
    rc = int(SpriteBounds(ident, _c.byref(x), _c.byref(y), _c.byref(w), _c.byref(h)))
    if rc != PBE_OK:
        return rc, 0.0, 0.0, 0.0, 0.0
    return rc, float(x.value), float(y.value), float(w.value), float(h.value)


def FSpriteImage(id: int, path) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteImage(ident, _os.fsdecode(_os.fspath(path)))


def FSpriteSetTex(id: int, tex_id: int) -> int:
    ident = _checked_i32(id)
    tid = _checked_i32(tex_id)
    if ident is None or tid is None:
        return PBE_ERR_INVALID_ARG
    return SpriteSetTex(ident, tid)


def FSpriteHide(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteHide(ident)


def FSpriteShow(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteShow(ident)


def FSpriteMove(id: int, x: float | None = None, y: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = (SPRITE_MOVE_X if x is not None else 0) | (SPRITE_MOVE_Y if y is not None else 0)
    return SpriteMove(ident, mask, 0.0 if x is None else x, 0.0 if y is None else y)


def FSpriteSize(id: int, w: float | None = None, h: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = (SPRITE_SIZE_W if w is not None else 0) | (SPRITE_SIZE_H if h is not None else 0)
    return SpriteSize(ident, mask, 0.0 if w is None else w, 0.0 if h is None else h)


def FSpriteScale(id: int, sx: float, sy: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None or isinstance(sx, bool) or isinstance(sy, bool):
        return PBE_ERR_INVALID_ARG
    try:
        nsx = float(sx)
        nsy = nsx if sy is None else float(sy)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return SpriteScale(ident, nsx, nsy)


def FSpriteRotation(id: int, degrees: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        degrees = float(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return SpriteRotation(ident, degrees)


def FSpriteZ(id: int, z: int) -> int:
    ident = _checked_i32(id)
    zi = _checked_i32(z)
    if ident is None or zi is None:
        return PBE_ERR_INVALID_ARG
    return SpriteZ(ident, zi)


def FSpriteRotationBatch(ids, degrees) -> int:
    ids = PackIds(ids)
    if not ids:
        return 0
    if isinstance(degrees, bool):
        return PBE_ERR_INVALID_ARG
    try:
        values, n = _scalars(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not n:
        return PBE_ERR_INVALID_ARG
    return SpriteRotationBatch(ids, len(ids), values, n)


def FSpriteZBatch(ids, z_values) -> int:
    ids = PackIds(ids)
    if not ids:
        return 0
    if isinstance(z_values, bool):
        return PBE_ERR_INVALID_ARG
    try:
        zi = _checked_i32(z_values)
        values = (_i * 1)(zi) if zi is not None else PackIds(z_values)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not len(values):
        return PBE_ERR_INVALID_ARG
    return SpriteZBatch(ids, len(ids), values, len(values))


def FSpriteColor(id: int, r: float | None = None, g: float | None = None,
                 b: float | None = None, a: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    values = (r, g, b, a)
    mask = sum(bit for bit, value in zip((1, 2, 4, 8), values) if value is not None)
    return SpriteColor(ident, mask, *(0.0 if value is None else value for value in values))


def FSpriteTransparency(id: int, alpha: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteTransparency(ident, alpha)


def FSpriteTransparencyTo(id: int, alpha: float, speed: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteTransparencyTo(ident, alpha, speed)


def FSpriteFlags(id: int, mask: int, flags: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteFlags(ident, mask, flags)


def FSpriteUv(id: int, u0: float, v0: float, u1: float, v1: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteUv(ident, u0, v0, u1, v1)


def FSpriteCrop(id: int, x: float, y: float, w: float, h: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteCrop(ident, x, y, w, h)


def FSpriteMoving(id: int, mask: int, speed: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteMoving(ident, mask, speed)


def FSpriteStop(id: int, mask: int = SPRITE_MOVE_X | SPRITE_MOVE_Y) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteStop(ident, mask)


def FSpriteMovingStop(id: int, mask: int = SPRITE_MOVE_X | SPRITE_MOVE_Y) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteMovingStop(ident, mask)


def FSpriteGoTo(id: int, target_id: int, mask: int, speed: float) -> int:
    ident = _checked_i32(id)
    tid = _checked_i32(target_id)
    if ident is None or tid is None:
        return PBE_ERR_INVALID_ARG
    return SpriteGoTo(ident, tid, mask, speed)


def FSpriteFollow(id: int, target_id: int, mask: int, speed: float) -> int:
    ident = _checked_i32(id)
    tid = _checked_i32(target_id)
    if ident is None or tid is None:
        return PBE_ERR_INVALID_ARG
    return SpriteFollow(ident, tid, mask, speed)


def FSpritePathStop(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpritePathStop(ident)


def FSpriteRandomMove(id: int, mask: int, speed: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteRandomMove(ident, mask, speed)


def FSpriteSizing(id: int, w: float | None = None, h: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = (SPRITE_SIZE_W if w is not None else 0) | (SPRITE_SIZE_H if h is not None else 0)
    return SpriteSizing(ident, mask, 0.0 if w is None else w, 0.0 if h is None else h)


def FSpriteSizingStop(id: int, mask: int = SPRITE_SIZE_W | SPRITE_SIZE_H) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteSizingStop(ident, mask)


def FSpriteColoring(id: int, interval: float, colors) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        arr = PackColors(colors)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return SpriteColoring(ident, interval, arr, len(arr) // 4)


def FSpriteColoringStop(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return SpriteColoringStop(ident)


def FSpriteBatch(ids, xy, wh, paths, colors) -> int:
    ids = PackIds(ids)
    try:
        xy, nxy = _array(xy, 2)
        wh, nwh = _groups(wh, 2)
        paths, npaths = _paths(paths)
        colors, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if len(ids) == 0:
        return 0
    if nxy != len(ids):
        return PBE_ERR_INVALID_ARG
    return SpriteBatch(ids, len(ids), xy, wh, nwh, paths, npaths, colors, ncolors)


def FSpriteBatchRange(first_id: int, count: int, xy, wh, paths, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    try:
        xy, nxy = _array(xy, 2)
        wh, nwh = _groups(wh, 2)
        paths, npaths = _paths(paths)
        colors, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if nxy != count:
        return PBE_ERR_INVALID_ARG
    return SpriteBatchRange(first_id, count, xy, wh, nwh, paths, npaths, colors, ncolors)


def FSpriteTexBatch(ids, xy, wh, tex_ids, colors) -> int:
    ids = PackIds(ids)
    try:
        xy, nxy = _array(xy, 2)
        wh, nwh = _groups(wh, 2)
        tex_ids = PackIds(tex_ids)
        colors, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if len(ids) == 0:
        return 0
    if nxy != len(ids):
        return PBE_ERR_INVALID_ARG
    return SpriteTexBatch(ids, len(ids), xy, wh, nwh, tex_ids, len(tex_ids), colors, ncolors)


def FSpriteTexBatchRange(first_id: int, count: int, xy, wh, tex_ids, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    try:
        xy, nxy = _array(xy, 2)
        wh, nwh = _groups(wh, 2)
        tex_ids = PackIds(tex_ids)
        colors, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if nxy != count:
        return PBE_ERR_INVALID_ARG
    return SpriteTexBatchRange(first_id, count, xy, wh, nwh, tex_ids, len(tex_ids), colors, ncolors)


def FSpriteBatchRangeXYFast(first_id: int, count: int, x, y, size,
                            tex_id: int, colors) -> int:
    valid = _range_values(first_id, count)
    tid = _checked_i32(tex_id)
    if valid is None or tid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    try:
        x, y = PackFloats(x), PackFloats(y)
        wh = PackFloats(size)
        colors, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if len(x) != count or len(y) != count or len(wh) != 2:
        return PBE_ERR_INVALID_ARG
    return SpriteBatchRangeXYFast(first_id, count, x, y, wh[0], wh[1],
                                  tid, colors, ncolors)


def FSpriteRemoveBatch(ids) -> int:
    ids = PackIds(ids)
    if not len(ids):
        return 0
    if not _collider_callbacks and not _window_collider_callbacks and not _has_line_widget_callbacks():
        return SpriteRemoveBatch(ids, len(ids))
    existed = (_c.c_uint8 * len(ids))()
    found = SpriteExistsBatch(ids, len(ids), existed)
    if found < 0:
        return found
    result = SpriteRemoveBatch(ids, len(ids))
    if result > 0:
        removed = [int(ids[i]) for i in range(len(ids)) if existed[i]]
        _forget_collision_objects(removed)
        _forget_line_widget_targets(2, removed)
    return result


def FSpriteMoveBatch(ids, xy, mask: int = SPRITE_MOVE_X | SPRITE_MOVE_Y) -> int:
    ids = PackIds(ids)
    xy, nvalues = _groups(xy, 2)
    return SpriteMoveBatch(ids, len(ids), mask, xy, nvalues)


def FSpriteSizeBatch(ids, wh, mask: int = SPRITE_SIZE_W | SPRITE_SIZE_H) -> int:
    ids = PackIds(ids)
    wh, nvalues = _groups(wh, 2)
    return SpriteSizeBatch(ids, len(ids), mask, wh, nvalues)


def FSpriteScaleBatch(ids, sxy) -> int:
    ids = PackIds(ids)
    if not len(ids):
        return 0
    if isinstance(sxy, bool):
        return PBE_ERR_INVALID_ARG
    try:
        if isinstance(sxy, (int, float)):
            v = float(sxy)
            arr = (_f * 2)(v, v)
            n = 1
        else:
            arr, n = _groups(sxy, 2)
    except (TypeError, ValueError, IndexError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not n:
        return PBE_ERR_INVALID_ARG
    return SpriteScaleBatch(ids, len(ids), arr, n)


def FSpriteColorBatch(ids, colors, mask: int = 0x0F) -> int:
    ids = PackIds(ids)
    colors, nvalues = _colors_groups(colors)
    return SpriteColorBatch(ids, len(ids), mask, colors, nvalues)


def FSpriteTransparencyBatch(ids, alphas) -> int:
    ids = PackIds(ids)
    alphas, nvalues = _scalars(alphas)
    return SpriteTransparencyBatch(ids, len(ids), alphas, nvalues)


def FSpriteExistsBatch(ids):
    ids = PackIds(ids)
    out = (_u8 * len(ids))()
    rc = SpriteExistsBatch(ids, len(ids), out)
    return [bool(value) for value in out] if rc >= 0 else rc


def _scalar_i32_coord(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, _i):
        return value.value
    try:
        iv = _op.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if not (-0x80000000 <= iv <= 0x7FFFFFFF):
        return None
    return iv


def _pack_hit_points(x, y):
    if y is not None:
        if isinstance(x, bool) or isinstance(y, bool):
            return None
        xs_scalar = _scalar_i32_coord(x)
        ys_scalar = _scalar_i32_coord(y)
        if xs_scalar is not None and ys_scalar is not None:
            return (_i * 2)(xs_scalar, ys_scalar)
        xs = (_i * 1)(xs_scalar) if xs_scalar is not None else PackInts(x)
        ys = (_i * 1)(ys_scalar) if ys_scalar is not None else PackInts(y)
        nx, ny = len(xs), len(ys)
        if not nx or not ny:
            return None
        if nx == 1 and ny > 1:
            pts = (_i * (2 * ny))()
            pts[0::2] = [xs[0]] * ny
            pts[1::2] = ys
            return pts
        if ny == 1 and nx > 1:
            pts = (_i * (2 * nx))()
            pts[0::2] = xs
            pts[1::2] = [ys[0]] * nx
            return pts
        if nx != ny:
            return None
        pts = (_i * (2 * nx))()
        pts[0::2] = xs
        pts[1::2] = ys
        return pts
    pts = PackInts(x)
    if len(pts) == 0 or len(pts) % 2:
        return None
    return pts


def FSpriteHitTestBatch(ids, x, y=None):
    ids = PackIds(ids)
    if not len(ids):
        return []
    try:
        pts = _pack_hit_points(x, y)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if pts is None:
        return PBE_ERR_INVALID_ARG
    out = (_u8 * len(ids))()
    rc = SpriteHitTestBatch(ids, len(ids), pts, len(pts) // 2, out)
    return [bool(value) for value in out] if rc >= 0 else rc


def FSpriteImageBatch(ids, paths) -> int:
    ids = PackIds(ids)
    paths, npaths = _paths(paths)
    return SpriteImageBatch(ids, len(ids), paths, npaths)


def FSpriteSetTexBatch(ids, tex_ids) -> int:
    ids, tex_ids = PackIds(ids), PackIds(tex_ids)
    return SpriteSetTexBatch(ids, len(ids), tex_ids, len(tex_ids))


def FSpriteDataBatch(ids, data, mask: int = PBE_DATA_ALL, trusted: bool = False) -> int:
    ids = PackIds(ids)
    try:
        data = data if isinstance(data, _c.Array) and data._type_ is _f else PackFloats(data)
    except (TypeError, ValueError):
        return PBE_ERR_INVALID_ARG
    if len(data) != len(ids) * 8:
        return PBE_ERR_INVALID_ARG
    if trusted:
        mask |= PBE_DATA_TRUSTED
    return SpriteDataBatch(ids, len(ids), mask, data)


def FSpriteDataBatchRange(first_id: int, data, mask: int = PBE_DATA_ALL,
                          trusted: bool = False) -> int:
    try:
        data = data if isinstance(data, _c.Array) and data._type_ is _f else PackFloats(data)
    except (TypeError, ValueError):
        return PBE_ERR_INVALID_ARG
    if len(data) % 8:
        return PBE_ERR_INVALID_ARG
    valid = _range_values(first_id, len(data) // 8)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if trusted:
        mask |= PBE_DATA_TRUSTED
    return SpriteDataBatchRange(first_id, count, mask, data)


def FSpriteDataBatchRangeSoA(first_id: int, count: int, xy=None, wh=None,
                             colors=None, mask: int = PBE_DATA_ALL,
                             trusted: bool = False) -> int:
    valid = _range_values(first_id, count)
    if valid is None or mask & ~PBE_DATA_ALL or not mask:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    try:
        xy_arr, nxy = _groups(xy, 2) if (xy is not None and mask & PBE_DATA_POSITION) else (None, 0)
        wh_arr, nwh = _groups(wh, 2) if (wh is not None and mask & PBE_DATA_SIZE) else (None, 0)
        colors_arr, nrgba = _colors_groups(colors) if (colors is not None and mask & PBE_DATA_COLOR) else (None, 0)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if ((mask & PBE_DATA_POSITION and (xy is None or nxy != count)) or
            (mask & PBE_DATA_SIZE and (wh is None or nwh != count)) or
            (mask & PBE_DATA_COLOR and (colors is None or nrgba == 0))):
        return PBE_ERR_INVALID_ARG
    if trusted:
        mask |= PBE_DATA_TRUSTED
    return SpriteDataBatchRangeSoA(first_id, count, mask,
                                   xy_arr, nxy, wh_arr, nwh, colors_arr, nrgba)


def FSpriteDataBatchRangeXYFast(first_id: int, count: int, x, y, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    try:
        x, y = PackFloats(x), PackFloats(y)
        colors, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    if len(x) != count or len(y) != count or ncolors == 0:
        return PBE_ERR_INVALID_ARG
    return SpriteDataBatchRangeXYFast(first_id, count, x, y, colors, ncolors)


# MAX-lane wrapper. X, Y and RGBA8 remain owned by the caller.
def FSpriteBorrowRangeXYC(first_id: int, count: int, x, y, rgba8) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    xbuf, xowner, nx = _borrow_float_buffer(x)
    ybuf, yowner, ny = _borrow_float_buffer(y)
    cbuf, color_owner, nc = _borrow_u32_buffer(rgba8)
    if nx != count or ny != count or nc != count:
        return PBE_ERR_INVALID_ARG
    global _borrow_refs
    with _borrow_ref_lock:
        applied = SpriteBorrowRangeXYC(first_id, count, xbuf, ybuf, cbuf)
        if applied >= 0:
            _borrow_refs = (xowner, yowner, color_owner)
        return applied


def FSpriteTransparencyToBatch(ids, alpha_speed) -> int:
    ids = PackIds(ids)
    alpha_speed, nvalues = _array(alpha_speed, 2)
    return SpriteTransparencyToBatch(ids, len(ids), alpha_speed, nvalues)


def FSpriteFlagsBatch(ids, flags, mask: int) -> int:
    ids = PackIds(ids)
    if isinstance(flags, int):
        flags = [flags]
    packed = (_u * len(flags))(*flags)
    return SpriteFlagsBatch(ids, len(ids), mask, packed, len(packed))


def FSpriteUvBatch(ids, uv) -> int:
    ids = PackIds(ids)
    uv, nvalues = _array(uv, 4)
    return SpriteUvBatch(ids, len(ids), uv, nvalues)


def FSpriteCropBatch(ids, crops) -> int:
    ids = PackIds(ids)
    crops, nvalues = _array(crops, 4)
    return SpriteCropBatch(ids, len(ids), crops, nvalues)


def FSpriteMovingBatch(ids, mask: int, speeds) -> int:
    ids = PackIds(ids)
    speeds, nvalues = _scalars(speeds)
    return SpriteMovingBatch(ids, len(ids), mask, speeds, nvalues)


def FSpriteStopBatch(ids, mask: int = SPRITE_MOVE_X | SPRITE_MOVE_Y) -> int:
    ids = PackIds(ids)
    return SpriteStopBatch(ids, len(ids), mask)


def FSpritePathStopBatch(ids) -> int:
    ids = PackIds(ids)
    return SpritePathStopBatch(ids, len(ids))


def FSpriteMovingStopBatch(ids, mask: int = SPRITE_MOVE_X | SPRITE_MOVE_Y) -> int:
    ids = PackIds(ids)
    return SpriteMovingStopBatch(ids, len(ids), mask)


def FSpriteGoToBatch(ids, targets, mask: int, speeds) -> int:
    ids = PackIds(ids)
    tid = _checked_i32(targets)
    targets = (_i * 1)(tid) if tid is not None else PackIds(targets)
    speeds, nspeeds = _scalars(speeds)
    return SpriteGoToBatch(ids, len(ids), targets, len(targets), mask, speeds, nspeeds)


def FSpriteFollowBatch(ids, targets, mask: int, speeds) -> int:
    ids = PackIds(ids)
    tid = _checked_i32(targets)
    targets = (_i * 1)(tid) if tid is not None else PackIds(targets)
    speeds, nspeeds = _scalars(speeds)
    return SpriteFollowBatch(ids, len(ids), targets, len(targets), mask, speeds, nspeeds)


def FSpriteRandomMoveBatch(ids, mask: int, speeds) -> int:
    ids = PackIds(ids)
    speeds, nspeeds = _scalars(speeds)
    return SpriteRandomMoveBatch(ids, len(ids), mask, speeds, nspeeds)


def FSpriteSizingBatch(ids, swsh, mask: int = SPRITE_SIZE_W | SPRITE_SIZE_H) -> int:
    ids = PackIds(ids)
    swsh, nvalues = _groups(swsh, 2)
    return SpriteSizingBatch(ids, len(ids), mask, swsh, nvalues)


def FSpriteSizingStopBatch(ids, mask: int = SPRITE_SIZE_W | SPRITE_SIZE_H) -> int:
    ids = PackIds(ids)
    return SpriteSizingStopBatch(ids, len(ids), mask)


def FSpriteColoringBatch(ids, interval, colors, stagger: bool = False) -> int:
    ids = PackIds(ids)
    intervals, nintervals = _scalars(interval)
    colors, ncolors = _colors_groups(colors)
    flags = PBE_BATCH_STAGGER if stagger else 0
    return SpriteColoringBatch(ids, len(ids), intervals, nintervals,
                               colors, ncolors, flags)


def FSpriteColoringStopBatch(ids) -> int:
    ids = PackIds(ids)
    return SpriteColoringStopBatch(ids, len(ids))


# =============================================================================
# Collisioni Sprite: stessa API di Rect (FSpriteCollider, FSpriteColliderBatch,
# FSpriteWindowCollider, FSpriteWindowEdgeContact... e i puntatori MAX senza F).
# =============================================================================
from .PBE_COMMON import install_collider_api as _install_collider_api  # noqa: E402
from .PBE_COMMON import (  # noqa: E402,F401
    PBE_EDGE_LEFT, PBE_EDGE_RIGHT, PBE_EDGE_TOP, PBE_EDGE_BOTTOM,
    PBE_COLLISION_CALLBACK, PBE_WINDOW_CALLBACK,
)
_install_collider_api(_d, "Sprite", globals())



from .PBE_COMMON import (PBE_MATERIAL_LIT, PBE_MATERIAL_UNLIT,
                         PBE_SPACE_WORLD, PBE_SPACE_HUD,
                         install_material_api as _install_material_api,
                         install_space_api as _install_space_api,
                         install_extrude_api as _install_extrude_api)
_install_material_api(_d, "Sprite", globals())
_install_space_api(_d, "Sprite", globals())
_install_extrude_api(_d, "Sprite", globals())

# Alias storici (nome con maiuscole non uniformi): stesso oggetto, nessun costo.
SpriteUV = SpriteUv
FSpriteUV = FSpriteUv

# Hide/Show di gruppo: una sola chiamata nativa (stessa API per Rect, Text, Sprite e GIF).
from .PBE_COMMON import install_visibility_api as _install_visibility_api  # noqa: E402
_install_visibility_api(_d, "Sprite", globals())

# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_SPRITE_LIMIT_SLOTS = 0
PBE_SPRITE_LIMIT_TEXTURES = 1
PBE_SPRITE_LIMIT_TEX_DIM = 2
PBE_SPRITE_LIMIT_ALPHA_GRID = 3

SpriteSetLimit = _d.SpriteSetLimit
SpriteSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
SpriteSetLimit.restype = _c.c_int32

SpriteGetLimit = _d.SpriteGetLimit
SpriteGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
SpriteGetLimit.restype = _c.c_int32

SpriteReserve = _d.SpriteReserve
SpriteReserve.argtypes = (_c.c_uint32, _c.c_uint32)
SpriteReserve.restype = _c.c_int32

SpriteMemoryStats = _d.SpriteMemoryStats
SpriteMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
SpriteMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FSpriteSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(SpriteSetLimit(k, v))


def FSpriteGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(SpriteGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FSpriteReserve(slots: int = 0, textures: int = 0) -> int:
    s, t = _mem_u64(slots), _mem_u64(textures)
    if s is None or t is None or s > 0xFFFFFFFF or t > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(SpriteReserve(s, t))


def FSpriteMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    SpriteMemoryStats(out)
    return _mem_stats_dict(out)


# Alias canonico UV (mantiene compatibilita' con FSpriteUv/SpriteUv).
SpriteUV = SpriteUv
FSpriteUV = FSpriteUv
SpriteUVBatch = SpriteUvBatch
FSpriteUVBatch = FSpriteUvBatch

from .PBE_COMMON import install_scene_extras_api as _install_scene_extras_api  # noqa: E402
_install_scene_extras_api(_d, "Sprite", globals())

# --- Native frustum-culled Tilemap ---
TilemapCreate = _d.TilemapCreate
TilemapCreate.argtypes = (_c.c_int32, _c.c_int32, _c.c_float, _c.c_float, _c.c_float, _c.c_float, _c.c_uint32, _c.c_uint32, _c.c_uint32, _c.c_uint32)
TilemapCreate.restype = _c.c_int32

TilemapSetTile = _d.TilemapSetTile
TilemapSetTile.argtypes = (_c.c_int32, _c.c_uint32, _c.c_uint32, _c.c_int32)
TilemapSetTile.restype = _c.c_int32

TilemapSetRegion = _d.TilemapSetRegion
TilemapSetRegion.argtypes = (_c.c_int32, _c.c_uint32, _c.c_uint32, _c.c_uint32, _c.c_uint32, _c.POINTER(_c.c_int32))
TilemapSetRegion.restype = _c.c_int32

TilemapGetTile = _d.TilemapGetTile
TilemapGetTile.argtypes = (_c.c_int32, _c.c_uint32, _c.c_uint32, _c.POINTER(_c.c_int32))
TilemapGetTile.restype = _c.c_int32

TilemapMove = _d.TilemapMove
TilemapMove.argtypes = (_c.c_int32, _c.c_float, _c.c_float)
TilemapMove.restype = _c.c_int32

TilemapVisible = _d.TilemapVisible
TilemapVisible.argtypes = (_c.c_int32, _c.c_int)
TilemapVisible.restype = _c.c_int32

TilemapZ = _d.TilemapZ
TilemapZ.argtypes = (_c.c_int32, _c.c_int32)
TilemapZ.restype = _c.c_int32

TilemapBlend = _d.TilemapBlend
TilemapBlend.argtypes = (_c.c_int32, _c.c_uint32)
TilemapBlend.restype = _c.c_int32

TilemapClip = _d.TilemapClip
TilemapClip.argtypes = (_c.c_int32, _c.c_uint32)
TilemapClip.restype = _c.c_int32

TilemapRemove = _d.TilemapRemove
TilemapRemove.argtypes = (_c.c_int32,)
TilemapRemove.restype = _c.c_int32

TilemapClearAll = _d.TilemapClearAll
TilemapClearAll.argtypes = ()
TilemapClearAll.restype = _c.c_int32


def FTilemapCreate(tilemap_id: int, tex_id: int, origin_x: float, origin_y: float,
                   tile_w: float, tile_h: float, cols: int, rows: int,
                   atlas_cols: int = 1, atlas_rows: int = 1) -> int:
    try:
        return int(TilemapCreate(
            int(tilemap_id), int(tex_id),
            float(origin_x), float(origin_y), float(tile_w), float(tile_h),
            int(cols), int(rows), int(atlas_cols), int(atlas_rows),
        ))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapSetTile(tilemap_id: int, col: int, row: int, tile_idx: int) -> int:
    try:
        return int(TilemapSetTile(int(tilemap_id), int(col), int(row), int(tile_idx)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapSetRegion(tilemap_id: int, col0: int, row0: int, w: int, h: int, tiles) -> int:
    try:
        buf = PackIds(tiles)
        if len(buf) < int(w) * int(h):
            return PBE_ERR_INVALID_ARG
        return int(TilemapSetRegion(int(tilemap_id), int(col0), int(row0), int(w), int(h), buf))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapGetTile(tilemap_id: int, col: int, row: int) -> int | None:
    out = _c.c_int32(-1)
    try:
        rc = int(TilemapGetTile(int(tilemap_id), int(col), int(row), _c.byref(out)))
    except (TypeError, ValueError, OverflowError):
        return None
    return int(out.value) if rc == 0 else None


def FTilemapMove(tilemap_id: int, origin_x: float, origin_y: float) -> int:
    try:
        return int(TilemapMove(int(tilemap_id), float(origin_x), float(origin_y)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapVisible(tilemap_id: int, visible: bool = True) -> int:
    try:
        return int(TilemapVisible(int(tilemap_id), 1 if visible else 0))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapZ(tilemap_id: int, z: int) -> int:
    try:
        return int(TilemapZ(int(tilemap_id), int(z)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapBlend(tilemap_id: int, blend_mode: int) -> int:
    try:
        return int(TilemapBlend(int(tilemap_id), int(blend_mode)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapClip(tilemap_id: int, clip_id: int) -> int:
    try:
        return int(TilemapClip(int(tilemap_id), int(clip_id)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapRemove(tilemap_id: int) -> int:
    try:
        return int(TilemapRemove(int(tilemap_id)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTilemapClearAll() -> int:
    return int(TilemapClearAll())


# --- Second-pass: Texture Wrap, Async Preload, Hot-Reload ---
from .PBE_COMMON import PBE_SPRITE_WRAP  # noqa: E402

SpritePreloadAsync = _d.SpritePreloadAsync
SpritePreloadAsync.argtypes = (_c.POINTER(_c.c_wchar_p), _c.c_uint32)
SpritePreloadAsync.restype = _c.c_int32

SpritePreloadPending = _d.SpritePreloadPending
SpritePreloadPending.argtypes = ()
SpritePreloadPending.restype = _c.c_int32

SpriteReload = _d.SpriteReload
SpriteReload.argtypes = (_c.c_wchar_p,)
SpriteReload.restype = _c.c_int32

SpriteReloadId = _d.SpriteReloadId
SpriteReloadId.argtypes = (_c.c_int32,)
SpriteReloadId.restype = _c.c_int32


def FSpritePreloadAsync(paths) -> int:
    if not paths:
        return 0
    arr = (_c.c_wchar_p * len(paths))(*(str(p) for p in paths))
    return int(SpritePreloadAsync(arr, len(paths)))


def FSpritePreloadPending() -> int:
    return int(SpritePreloadPending())


def FSpriteReload(path: str) -> int:
    if not path:
        return PBE_ERR_INVALID_ARG
    return int(SpriteReload(str(path)))


def FSpriteReloadId(tex_id: int) -> int:
    tid = _checked_id(tex_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    return int(SpriteReloadId(tid))

# >>> PBE_STATIC_EXPORTS_START
from typing import TYPE_CHECKING as _TYPE_CHECKING, Any as _Any
if _TYPE_CHECKING:
    Any = _Any
    def FSpriteCollider(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FSpriteColliderBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FSpriteColliderStatic(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FSpriteColliderStaticBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FSpriteColliderStop(id: Any, collider_id: Any) -> Any: ...
    def FSpriteColliderStopBatch(ids: Any, collider_ids: Any) -> Any: ...
    def FSpriteExtrude(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int: ...
    def FSpriteExtrudeBatch(ids: Any, extrudes: Any) -> int: ...
    def FSpriteExtrudeRange(first_id: int, count: int, extrudes: Any) -> int: ...
    def FSpriteHideBatch(ids: Any) -> Any: ...
    def FSpriteMaterial(id: Any, value: Any) -> Any: ...
    def FSpriteMaterialBatch(ids: Any, values: Any) -> Any: ...
    def FSpriteMaterialRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FSpriteShowBatch(ids: Any) -> Any: ...
    def FSpriteSpace(id: Any, value: Any) -> Any: ...
    def FSpriteSpaceBatch(ids: Any, values: Any) -> Any: ...
    def FSpriteSpaceRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FSpriteWindowCollider(id: Any, window: Any, callback: Any) -> Any: ...
    def FSpriteWindowColliderBatch(ids: Any, window: Any, callback: Any) -> Any: ...
    def FSpriteWindowColliderStop(id: Any) -> Any: ...
    def FSpriteWindowColliderStopBatch(ids: Any) -> Any: ...
    def FSpriteWindowEdgeContact(id: Any) -> Any: ...
    def FSpriteWindowEdgeContactBatch(ids: Any) -> Any: ...
    def FSpriteWindowOutOfBounds(id: Any) -> Any: ...
    def FSpriteWindowOutOfBoundsBatch(ids: Any) -> Any: ...
    def SpriteCollider(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def SpriteColliderBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def SpriteColliderStatic(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def SpriteColliderStaticBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def SpriteColliderStop(id: int, collider_id: int) -> int: ...
    def SpriteColliderStopBatch(ids: Any, collider_ids: Any, count: int) -> int: ...
    def SpriteExtrude(id: int, height: float, lean_x: float, shade_front: float, shade_side: float, bevel: float) -> int: ...
    def SpriteExtrudeBatch(ids: Any, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def SpriteExtrudeRange(first_id: int, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def SpriteHideBatch(ids: Any, count: int) -> int: ...
    def SpriteMaterial(id: int, value: int) -> int: ...
    def SpriteMaterialBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def SpriteMaterialRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def SpriteShowBatch(ids: Any, count: int) -> int: ...
    def SpriteSpace(id: int, value: int) -> int: ...
    def SpriteSpaceBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def SpriteSpaceRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def SpriteWindowCollider(id: int, hwnd: Any, cb_ptr: Any) -> int: ...
    def SpriteWindowColliderBatch(ids: Any, count: int, hwnd: Any, cb_ptr: Any, out_mask: Any) -> int: ...
    def SpriteWindowColliderStop(id: int) -> int: ...
    def SpriteWindowColliderStopBatch(ids: Any, count: int) -> int: ...
    def SpriteWindowEdgeContact(id: int) -> int: ...
    def SpriteWindowEdgeContactBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def SpriteWindowOutOfBounds(id: int) -> int: ...
    def SpriteWindowOutOfBoundsBatch(ids: Any, count: int, out_flags: Any) -> int: ...
# <<< PBE_STATIC_EXPORTS_END
