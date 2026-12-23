"""Native DirectX 12 Line primitive, path editing, styles, collisions, and effects."""
from __future__ import annotations

import ctypes as _c
import math as _math
import operator as _op
import os as _os
import threading as _threading

from . import PBE_RECT as _rect  # noqa: F401
from . import PBE_SPRITE as _sprite  # noqa: F401
from . import PBE_TEXT as _text  # noqa: F401
from .PBE_COMMON import (
    PBE_COLLISION_CALLBACK,
    PBE_DATA_ALL,
    PBE_DATA_COLOR,
    PBE_DATA_POSITION,
    PBE_DATA_SIZE,
    PBE_DATA_TRUSTED,
    PBE_EDGE_BOTTOM,
    PBE_EDGE_LEFT,
    PBE_EDGE_RIGHT,
    PBE_EDGE_TOP,
    PBE_ERR_INVALID_ARG,
    PBE_MATERIAL_LIT,
    PBE_MATERIAL_UNLIT,
    PBE_OK,
    PBE_SPACE_HUD,
    PBE_SPACE_WORLD,
    PBE_WINDOW_CALLBACK,
    PackColors,
    PackFloats,
    PackIds,
    _colors_groups,
    _groups,
    _range_values,
    _scalars,
    install_collider_api as _install_collider_api,
    install_material_api as _install_material_api,
    install_space_api as _install_space_api,
    install_extrude_api as _install_extrude_api,
    install_visibility_api as _install_visibility_api,
)

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_line.dll",
    )
)

_i = _c.c_int32
_u = _c.c_uint32
_u8 = _c.c_uint8
_f = _c.c_float
_vp = _c.c_void_p
_pi = _c.POINTER(_i)
_pu = _c.POINTER(_u)
_pu8 = _c.POINTER(_u8)
_pf = _c.POINTER(_f)

# Constants matching Cfiles/pbe_scene.h
PBE_WORLD_LINE = 3

PBE_LINE_SEG_MOVE = 0
PBE_LINE_SEG_LINE = 1
PBE_LINE_SEG_QUAD = 2
PBE_LINE_SEG_CUBIC = 3
PBE_LINE_SEG_CLOSE = 4

PBE_LINE_CAP_BUTT = 0
PBE_LINE_CAP_FLAT = 0
PBE_LINE_CAP_ROUND = 1
PBE_LINE_CAP_SQUARE = 2

PBE_LINE_JOIN_MITER = 0
PBE_LINE_JOIN_ROUND = 1
PBE_LINE_JOIN_BEVEL = 2

PBE_LINE_DEFAULT_TOLERANCE = 0.25
PBE_LINE_HIT_TOLERANCE = 1e-3

LINE_ID = _i
LINE_MOVE_X = 0x01
LINE_MOVE_Y = 0x02
LINE_MOVE_X_ONLY = 0x04
LINE_MOVE_Y_ONLY = 0x08
LINE_SIZE_W = 0x01
LINE_SIZE_H = 0x02
LINE_COLOR_R = 0x01
LINE_COLOR_G = 0x02
LINE_COLOR_B = 0x04
LINE_COLOR_A = 0x08
PBE_BATCH_STAGGER = 0x01

_WIDGET_COLLIDER_CALLBACK = _c.CFUNCTYPE(None, _i, _u, _i)

_ABI = {
    "Line": (_i, _pf, _u, _f, _f, _f, _f, _f, _i),
    "LinePath": (_i, _pu8, _u, _pf, _u, _u8, _f, _f, _f, _f, _f, _u, _u, _f, _f, _i),
    "LinePolyline": (_i, _pf, _u, _u8, _f, _f, _f, _f, _f, _u, _u, _f, _f, _i),
    "LineBatch": (_pi, _u, _pf, _u, _pf, _u, _pf, _u, _pi, _u),
    "LineBatchRange": (_i, _u, _pf, _u, _pf, _u, _pf, _u, _pi, _u),
    "LineRemove": (_i,),
    "LineRemoveBatch": (_pi, _u),
    "LineExists": (_i,),
    "LineExistsBatch": (_pi, _u, _pu8),
    "LineSetPath": (_i, _pu8, _u, _pf, _u, _u8),
    "LineSetPoints": (_i, _pf, _u, _u8),
    "LineMove": (_i, _u, _f, _f),
    "LineMoveBatch": (_pi, _u, _u, _pf, _u),
    "LineSize": (_i, _u, _f, _f),
    "LineSizeBatch": (_pi, _u, _u, _pf, _u),
    "LineScale": (_i, _u, _f, _f),
    "LineScaleBatch": (_pi, _u, _u, _pf, _u),
    "LineWidth": (_i, _f),
    "LineWidthBatch": (_pi, _u, _pf, _u),
    "LineRotation": (_i, _f),
    "LineRotationBatch": (_pi, _u, _pf, _u),
    "LineStyle": (_i, _u, _u, _f),
    "LineCap": (_i, _u),
    "LineJoin": (_i, _u, _f),
    "LineStyleBatch": (_pi, _u, _pu, _u, _pu, _u, _pf, _u),
    "LineGetStyle": (_i, _pu, _pu, _pf),
    "LineSetTolerance": (_i, _f),
    "LineColor": (_i, _u, _f, _f, _f, _f),
    "LineColorBatch": (_pi, _u, _u, _pf, _u),
    "LineTransparency": (_i, _f),
    "LineTransparencyBatch": (_pi, _u, _pf, _u),
    "LineTransparencyTo": (_i, _f, _f),
    "LineTransparencyToBatch": (_pi, _u, _pf, _u),
    "LineGradient": (_i, _pf, _pf, _u),
    "LineGradientClear": (_i,),
    "LineDash": (_i, _pf, _u, _f),
    "LineDashClear": (_i,),
    "LineZ": (_i, _i),
    "LineZBatch": (_pi, _u, _pi, _u),
    "LineHide": (_i,),
    "LineShow": (_i,),
    "LineMoving": (_i, _u, _f),
    "LineMovingBatch": (_pi, _u, _u, _pf, _u),
    "LineStop": (_i, _u),
    "LineStopBatch": (_pi, _u, _u),
    "LineMovingStop": (_i, _u),
    "LineMovingStopBatch": (_pi, _u, _u),
    "LineGoTo": (_i, _i, _u, _f),
    "LineGoToBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "LineFollow": (_i, _i, _u, _f),
    "LineFollowBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "LineRandomMove": (_i, _u, _f),
    "LineRandomMoveBatch": (_pi, _u, _u, _pf, _u),
    "LinePathStop": (_i,),
    "LinePathStopBatch": (_pi, _u),
    "LineSizing": (_i, _u, _f, _f),
    "LineSizingBatch": (_pi, _u, _u, _pf, _u),
    "LineSizingStop": (_i, _u),
    "LineSizingStopBatch": (_pi, _u, _u),
    "LineColoring": (_i, _f, _pf, _u),
    "LineColoringBatch": (_pi, _u, _pf, _u, _pf, _u, _u),
    "LineColoringStop": (_i,),
    "LineColoringStopBatch": (_pi, _u),
    "LineDataBatch": (_pi, _u, _u, _pf),
    "LineDataBatchRange": (_i, _u, _u, _pf),
    "LineDataBatchRangeSoA": (_i, _u, _u, _pf, _u, _pf, _u, _pf, _u),
    "LineBounds": (_i, _pf),
    "LineHitTest": (_i, _f, _f),
    "LineHitTestBatch": (_pi, _u, _pf, _u, _pu8),
    "LineIntersectsLine": (_i, _i),
    "LineIntersectsRect": (_i, _f, _f, _f, _f),
    "LineIntersectsWidget": (_i, _u, _i, _u),
    "LineWidgetCollider": (_i, _u, _i, _u, _vp),
    "LineWidgetColliderStop": (_i, _u, _i),
}

for _name, _args in _ABI.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args
    globals()[_name] = _fn

_install_collider_api(_d, "Line", globals())
_install_visibility_api(_d, "Line", globals())
_install_material_api(_d, "Line", globals())
_install_space_api(_d, "Line", globals())
_install_extrude_api(_d, "Line", globals())

# Keep widget-collider callbacks synchronized with native state.
_state_lock = _threading.Lock()
_widget_collider_callbacks: dict[tuple[int, int, int], object] = {}
_widget_collider_tokens: dict[tuple[int, int, int], object] = {}


def _widget_collider_dispatch(line_id: int, kind: int, target_id: int) -> None:
    cb = _widget_collider_callbacks.get((int(line_id), int(kind), int(target_id)))
    if cb is not None:
        cb(int(line_id), int(kind), int(target_id))


_WidgetColliderDispatch = _WIDGET_COLLIDER_CALLBACK(_widget_collider_dispatch)
_widget_dispatch_ptr = _c.cast(_WidgetColliderDispatch, _vp)


def _widget_collider_reset() -> None:
    with _state_lock:
        _widget_collider_callbacks.clear()
        _widget_collider_tokens.clear()


def _forget_widget_colliders(ids) -> None:
    removed = {int(v) for v in ids}
    if not removed:
        return
    with _state_lock:
        for k in list(_widget_collider_callbacks.keys()):
            if k[0] in removed or (k[1] == PBE_WORLD_LINE and k[2] in removed):
                _widget_collider_callbacks.pop(k, None)
                _widget_collider_tokens.pop(k, None)


def _forget_widget_target(kind: int, target_id: int) -> None:
    """Release widget-collider callbacks targeting a removed Rect/Text/Sprite/GIF."""
    try:
        k = int(kind)
        tid = int(target_id)
    except (TypeError, ValueError, OverflowError):
        return
    if not _widget_collider_callbacks:
        return
    with _state_lock:
        for key in [key for key in _widget_collider_callbacks if key[1] == k and key[2] == tid]:
            _widget_collider_callbacks.pop(key, None)
            _widget_collider_tokens.pop(key, None)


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


def _rgba_color(color):
    try:
        vals = tuple(float(v) for v in color)
    except (TypeError, ValueError, OverflowError):
        return None
    if len(vals) == 3:
        vals = (*vals, 1.0)
    if len(vals) != 4 or not all(_math.isfinite(v) and 0.0 <= v <= 1.0 for v in vals):
        return None
    return vals


def _is_command_sequence(path_or_points) -> bool:
    for item in path_or_points:
        return isinstance(item, (tuple, list)) and len(item) >= 1 and isinstance(item[0], str)
    return False


def _compile_path_commands(commands):
    seg_types = []
    coords = []
    closed = 0
    cmd_map = {
        "M": (PBE_LINE_SEG_MOVE, 2),
        "MOVE": (PBE_LINE_SEG_MOVE, 2),
        "L": (PBE_LINE_SEG_LINE, 2),
        "LINE": (PBE_LINE_SEG_LINE, 2),
        "Q": (PBE_LINE_SEG_QUAD, 4),
        "QUAD": (PBE_LINE_SEG_QUAD, 4),
        "C": (PBE_LINE_SEG_CUBIC, 6),
        "CUBIC": (PBE_LINE_SEG_CUBIC, 6),
        "Z": (PBE_LINE_SEG_CLOSE, 0),
        "CLOSE": (PBE_LINE_SEG_CLOSE, 0),
    }
    try:
        for cmd in commands:
            if isinstance(cmd, (tuple, list)) and cmd and isinstance(cmd[0], str):
                op = cmd[0].upper()
                spec = cmd_map.get(op)
                if spec is None:
                    return None
                seg_code, nfloats = spec
                if len(cmd) != 1 + nfloats:
                    return None
                seg_types.append(seg_code)
                if seg_code == PBE_LINE_SEG_CLOSE:
                    closed = 1
                else:
                    for v in cmd[1:]:
                        fv = float(v)
                        if not _math.isfinite(fv):
                            return None
                        coords.append(fv)
            else:
                return None
    except (TypeError, ValueError, OverflowError):
        return None
    if not seg_types:
        return None
    st_arr = (_u8 * len(seg_types))(*seg_types)
    co_arr = (_f * len(coords))(*coords) if coords else (_f * 1)(0.0)
    return st_arr, len(seg_types), co_arr, len(coords), closed


def _pack_points_xy(points):
    flat = []
    try:
        for pt in points:
            if len(pt) != 2:
                return None
            x, y = float(pt[0]), float(pt[1])
            if not _math.isfinite(x) or not _math.isfinite(y):
                return None
            flat.extend((x, y))
    except (TypeError, ValueError, OverflowError):
        return None
    npts = len(flat) // 2
    if npts < 2:
        return None
    return (_f * len(flat))(*flat), npts


# -----------------------------------------------------------------------------
# NORMAL API
# -----------------------------------------------------------------------------
def FLine(
    id: int,
    points,
    width: float = 4.0,
    color=(1.0, 1.0, 1.0, 1.0),
    z: int = 0,
    *,
    cap: int = PBE_LINE_CAP_ROUND,
    join: int = PBE_LINE_JOIN_ROUND,
    miter_limit: float = 4.0,
    tolerance: float = PBE_LINE_DEFAULT_TOLERANCE,
    closed: bool = False,
) -> int:
    """Create a native DX12 line, curve (2/3/4 pts), polyline, or mixed path."""
    ident = _checked_i32(id)
    zi = _checked_i32(z)
    capi = _checked_u32(cap)
    joini = _checked_u32(join)
    rgba = _rgba_color(color)
    try:
        w = float(width)
        ml = float(miter_limit)
        tol = float(tolerance)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if (ident is None or zi is None or capi is None or joini is None or
            rgba is None or not _math.isfinite(w) or not _math.isfinite(ml) or
            not _math.isfinite(tol)):
        return PBE_ERR_INVALID_ARG

    try:
        seq = list(points)
    except TypeError:
        return PBE_ERR_INVALID_ARG
    if not seq:
        return PBE_ERR_INVALID_ARG

    if _is_command_sequence(seq):
        compiled = _compile_path_commands(seq)
        if compiled is None:
            return PBE_ERR_INVALID_ARG
        st_arr, seg_cnt, co_arr, coord_cnt, cmd_closed = compiled
        cl = 1 if (closed or cmd_closed) else 0
        return int(LinePath(
            ident, st_arr, seg_cnt, co_arr, coord_cnt, cl,
            w, *rgba, capi, joini, ml, tol, zi,
        ))
    packed = _pack_points_xy(seq)
    if packed is None:
        return PBE_ERR_INVALID_ARG
    xy_arr, npts = packed
    return int(LinePolyline(
        ident, xy_arr, npts, 1 if closed else 0,
        w, *rgba, capi, joini, ml, tol, zi,
    ))


def FLinePath(
    id: int,
    commands,
    width: float = 4.0,
    color=(1.0, 1.0, 1.0, 1.0),
    *,
    cap: int = PBE_LINE_CAP_ROUND,
    join: int = PBE_LINE_JOIN_ROUND,
    miter_limit: float = 4.0,
    tolerance: float = PBE_LINE_DEFAULT_TOLERANCE,
    closed: bool = False,
    z: int = 0,
) -> int:
    ident = _checked_i32(id)
    zi = _checked_i32(z)
    capi = _checked_u32(cap)
    joini = _checked_u32(join)
    rgba = _rgba_color(color)
    try:
        w = float(width)
        ml = float(miter_limit)
        tol = float(tolerance)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if ident is None or zi is None or capi is None or joini is None or rgba is None:
        return PBE_ERR_INVALID_ARG
    compiled = _compile_path_commands(commands)
    if compiled is None:
        return PBE_ERR_INVALID_ARG
    st_arr, seg_cnt, co_arr, coord_cnt, cmd_closed = compiled
    cl = 1 if (closed or cmd_closed) else 0
    return int(LinePath(
        ident, st_arr, seg_cnt, co_arr, coord_cnt, cl,
        w, *rgba, capi, joini, ml, tol, zi,
    ))


def FLinePolyline(
    id: int,
    points,
    width: float = 4.0,
    color=(1.0, 1.0, 1.0, 1.0),
    *,
    closed: bool = False,
    cap: int = PBE_LINE_CAP_ROUND,
    join: int = PBE_LINE_JOIN_ROUND,
    miter_limit: float = 4.0,
    tolerance: float = PBE_LINE_DEFAULT_TOLERANCE,
    z: int = 0,
) -> int:
    ident = _checked_i32(id)
    zi = _checked_i32(z)
    capi = _checked_u32(cap)
    joini = _checked_u32(join)
    rgba = _rgba_color(color)
    try:
        w = float(width)
        ml = float(miter_limit)
        tol = float(tolerance)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if ident is None or zi is None or capi is None or joini is None or rgba is None:
        return PBE_ERR_INVALID_ARG
    packed = _pack_points_xy(points)
    if packed is None:
        return PBE_ERR_INVALID_ARG
    xy_arr, npts = packed
    return int(LinePolyline(
        ident, xy_arr, npts, 1 if closed else 0,
        w, *rgba, capi, joini, ml, tol, zi,
    ))


def FLineSetPath(id: int, path_or_commands, closed: bool = False) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        seq = list(path_or_commands)
    except TypeError:
        return PBE_ERR_INVALID_ARG
    if not seq:
        return PBE_ERR_INVALID_ARG
    if _is_command_sequence(seq):
        compiled = _compile_path_commands(seq)
        if compiled is None:
            return PBE_ERR_INVALID_ARG
        st_arr, seg_cnt, co_arr, coord_cnt, cmd_closed = compiled
        cl = 1 if (closed or cmd_closed) else 0
        return int(LineSetPath(ident, st_arr, seg_cnt, co_arr, coord_cnt, cl))
    packed = _pack_points_xy(seq)
    if packed is None:
        return PBE_ERR_INVALID_ARG
    xy_arr, npts = packed
    return int(LineSetPoints(ident, xy_arr, npts, 1 if closed else 0))


def FLineSetPoints(id: int, points, closed: bool = False) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    packed = _pack_points_xy(points)
    if packed is None:
        return PBE_ERR_INVALID_ARG
    xy_arr, npts = packed
    return int(LineSetPoints(ident, xy_arr, npts, 1 if closed else 0))


def FLineExists(id: int) -> bool:
    ident = _checked_i32(id)
    if ident is None:
        return False
    return int(LineExists(ident)) != 0


def FLineExistsBatch(ids):
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    n = len(buf)
    if not n:
        return []
    out = (_u8 * n)()
    rc = int(LineExistsBatch(buf, n, out))
    if rc < 0:
        return rc
    return [bool(v) for v in out]


def FLineRemove(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    rc = int(LineRemove(ident))
    if rc == PBE_OK:
        _forget_collision_objects((ident,))
        _forget_widget_colliders((ident,))
    return rc


def FLineRemoveBatch(ids) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    n = len(buf)
    if not n:
        return 0
    if not (_collider_callbacks or _window_collider_callbacks or _widget_collider_callbacks):
        return int(LineRemoveBatch(buf, n))
    existing = (_u8 * n)()
    ex_rc = int(LineExistsBatch(buf, n, existing))
    rc = int(LineRemoveBatch(buf, n))
    if rc > 0:
        if ex_rc >= 0:
            dropped = [int(buf[i]) for i in range(n) if existing[i]]
        else:
            dropped = [int(v) for v in buf]
        if dropped:
            _forget_collision_objects(dropped)
            _forget_widget_colliders(dropped)
    return rc


def FLineMove(id: int, x: float | None = None, y: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = 0
    nx = 0.0
    ny = 0.0
    try:
        if x is not None:
            mask |= LINE_MOVE_X
            nx = float(x)
        if y is not None:
            mask |= LINE_MOVE_Y
            ny = float(y)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineMove(ident, mask, nx, ny))


def FLineMoveBatch(ids, xy, mask: int = LINE_MOVE_X | LINE_MOVE_Y) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _groups(xy, 2)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineMoveBatch(buf, len(buf), m, arr, n * 2))


def FLineSize(id: int, w: float | None = None, h: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = 0
    nw = 0.0
    nh = 0.0
    try:
        if w is not None:
            mask |= LINE_SIZE_W
            nw = float(w)
        if h is not None:
            mask |= LINE_SIZE_H
            nh = float(h)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineSize(ident, mask, nw, nh))


def FLineSizeBatch(ids, wh, mask: int = LINE_SIZE_W | LINE_SIZE_H) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _groups(wh, 2)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineSizeBatch(buf, len(buf), m, arr, n * 2))


def FLineScale(id: int, sx: float | None = None, sy: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = 0
    nsx = 1.0
    nsy = 1.0
    try:
        if sx is not None:
            mask |= LINE_SIZE_W
            nsx = float(sx)
        if sy is not None:
            mask |= LINE_SIZE_H
            nsy = float(sy)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineScale(ident, mask, nsx, nsy))


def FLineScaleBatch(ids, sxy, mask: int = LINE_SIZE_W | LINE_SIZE_H) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _groups(sxy, 2)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineScaleBatch(buf, len(buf), m, arr, n * 2))


def FLineWidth(id: int, width: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        w = float(width)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineWidth(ident, w))


def FLineWidthBatch(ids, widths) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(widths)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineWidthBatch(buf, len(buf), arr, n))


def FLineRotation(id: int, degrees: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        deg = float(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineRotation(ident, deg))


def FLineRotationBatch(ids, degrees) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineRotationBatch(buf, len(buf), arr, n))


def FLineStyle(
    id: int,
    cap: int = PBE_LINE_CAP_ROUND,
    join: int = PBE_LINE_JOIN_ROUND,
    miter_limit: float = 4.0,
) -> int:
    ident = _checked_i32(id)
    capi = _checked_u32(cap)
    joini = _checked_u32(join)
    try:
        ml = float(miter_limit)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if ident is None or capi is None or joini is None:
        return PBE_ERR_INVALID_ARG
    return int(LineStyle(ident, capi, joini, ml))


def FLineCap(id: int, cap: int) -> int:
    ident = _checked_i32(id)
    capi = _checked_u32(cap)
    if ident is None or capi is None:
        return PBE_ERR_INVALID_ARG
    return int(LineCap(ident, capi))


def FLineJoin(id: int, join: int, miter_limit: float | None = None) -> int:
    ident = _checked_i32(id)
    joini = _checked_u32(join)
    if ident is None or joini is None:
        return PBE_ERR_INVALID_ARG
    if miter_limit is not None:
        try:
            ml = float(miter_limit)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        if not _math.isfinite(ml):
            return PBE_ERR_INVALID_ARG
        return int(LineJoin(ident, joini, ml))
    cur_miter = _f()
    rc = int(LineGetStyle(ident, None, None, _c.byref(cur_miter)))
    if rc != PBE_OK:
        return rc
    return int(LineJoin(ident, joini, cur_miter.value))


def FLineStyleBatch(ids, caps, joins, miter_limits=4.0) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        cap_list = [_checked_u32(v) for v in (caps if isinstance(caps, (list, tuple, _c.Array)) else [caps])]
        join_list = [_checked_u32(v) for v in (joins if isinstance(joins, (list, tuple, _c.Array)) else [joins])]
        if not cap_list or not join_list or any(v is None for v in cap_list) or any(v is None for v in join_list):
            return PBE_ERR_INVALID_ARG
        c_arr = (_u * len(cap_list))(*cap_list)
        j_arr = (_u * len(join_list))(*join_list)
        m_arr, nm = _scalars(miter_limits)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineStyleBatch(buf, len(buf), c_arr, len(cap_list), j_arr, len(join_list), m_arr, nm))


def FLineSetTolerance(id: int, tolerance: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        tol = float(tolerance)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineSetTolerance(ident, tol))


def FLineColor(id: int, r=None, g=None, b=None, a=None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    if isinstance(r, (tuple, list)) and g is None and b is None and a is None:
        rgba = _rgba_color(r)
        if rgba is None:
            return PBE_ERR_INVALID_ARG
        return int(LineColor(ident, 0x0F, *rgba))
    values = (r, g, b, a)
    mask = 0
    out = [0.0, 0.0, 0.0, 1.0]
    try:
        for idx, (bit, val) in enumerate(zip((1, 2, 4, 8), values)):
            if val is not None:
                mask |= bit
                out[idx] = float(val)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineColor(ident, mask, *out))


def FLineColorBatch(ids, colors, mask: int = 0x0F) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _colors_groups(colors)
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineColorBatch(buf, len(buf), m, arr, n * 4))


def FLineTransparency(id: int, alpha: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        a = float(alpha)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineTransparency(ident, a))


def FLineTransparencyBatch(ids, alphas) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(alphas)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineTransparencyBatch(buf, len(buf), arr, n))


def FLineTransparencyTo(id: int, max_alpha: float, speed: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        a = float(max_alpha)
        sp = float(speed)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineTransparencyTo(ident, a, sp))


def FLineTransparencyToBatch(ids, max_alpha_speed) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _groups(max_alpha_speed, 2)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineTransparencyToBatch(buf, len(buf), arr, n))


def FLineGradient(id: int, stops) -> int:
    """Apply a multi-stop RGBA gradient: stops = iterable of (offset, (r, g, b[, a]))."""
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    offsets = []
    rgba_flat = []
    try:
        for entry in stops:
            if len(entry) != 2:
                return PBE_ERR_INVALID_ARG
            t = float(entry[0])
            c = _rgba_color(entry[1])
            if c is None or not _math.isfinite(t):
                return PBE_ERR_INVALID_ARG
            offsets.append(t)
            rgba_flat.extend(c)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if len(offsets) < 2:
        return PBE_ERR_INVALID_ARG
    off_arr = (_f * len(offsets))(*offsets)
    col_arr = (_f * len(rgba_flat))(*rgba_flat)
    return int(LineGradient(ident, off_arr, col_arr, len(offsets)))


def FLineGradientClear(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return int(LineGradientClear(ident))


def FLineDash(id: int, pattern, offset: float = 0.0) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        off = float(offset)
        pat = [float(v) for v in pattern]
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not pat or not _math.isfinite(off) or any(not _math.isfinite(v) for v in pat):
        return PBE_ERR_INVALID_ARG
    arr = (_f * len(pat))(*pat)
    return int(LineDash(ident, arr, len(pat), off))


def FLineDashClear(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return int(LineDashClear(ident))


def FLineZ(id: int, z: int) -> int:
    ident = _checked_i32(id)
    zi = _checked_i32(z)
    if ident is None or zi is None:
        return PBE_ERR_INVALID_ARG
    return int(LineZ(ident, zi))


def FLineZBatch(ids, zs) -> int:
    buf = _checked_id_list(ids)
    zbuf = _checked_id_list(zs if isinstance(zs, (list, tuple, _c.Array)) else [zs])
    if buf is None or zbuf is None or not len(zbuf):
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    return int(LineZBatch(buf, len(buf), zbuf, len(zbuf)))


def FLineHide(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return int(LineHide(ident))


def FLineShow(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return int(LineShow(ident))


def FLineMoving(id: int, mask: int, speed: float) -> int:
    ident = _checked_i32(id)
    m = _checked_u32(mask)
    if ident is None or m is None:
        return PBE_ERR_INVALID_ARG
    try:
        sp = float(speed)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineMoving(ident, m, sp))


def FLineMovingBatch(ids, mask: int, speeds) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(speeds)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineMovingBatch(buf, len(buf), m, arr, n))


def FLineStop(id: int, mask: int = LINE_MOVE_X | LINE_MOVE_Y) -> int:
    ident = _checked_i32(id)
    m = _checked_u32(mask)
    if ident is None or m is None:
        return PBE_ERR_INVALID_ARG
    return int(LineStop(ident, m))


def FLineStopBatch(ids, mask: int = LINE_MOVE_X | LINE_MOVE_Y) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    return int(LineStopBatch(buf, len(buf), m))


def FLineMovingStop(id: int, mask: int = LINE_MOVE_X | LINE_MOVE_Y) -> int:
    ident = _checked_i32(id)
    m = _checked_u32(mask)
    if ident is None or m is None:
        return PBE_ERR_INVALID_ARG
    return int(LineMovingStop(ident, m))


def FLineMovingStopBatch(ids, mask: int = LINE_MOVE_X | LINE_MOVE_Y) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    return int(LineMovingStopBatch(buf, len(buf), m))


def FLineGoTo(id1: int, id2: int, mask: int, speed: float) -> int:
    i1 = _checked_i32(id1)
    i2 = _checked_i32(id2)
    m = _checked_u32(mask)
    if i1 is None or i2 is None or m is None:
        return PBE_ERR_INVALID_ARG
    try:
        sp = float(speed)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineGoTo(i1, i2, m, sp))


def FLineGoToBatch(ids, targets, mask: int, speeds) -> int:
    buf = _checked_id_list(ids)
    tg = _checked_id_list(targets if isinstance(targets, (list, tuple, _c.Array)) else [targets])
    m = _checked_u32(mask)
    if buf is None or tg is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(speeds)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineGoToBatch(buf, len(buf), tg, len(tg), m, arr, n))


def FLineFollow(id1: int, id2: int, mask: int, speed: float) -> int:
    i1 = _checked_i32(id1)
    i2 = _checked_i32(id2)
    m = _checked_u32(mask)
    if i1 is None or i2 is None or m is None:
        return PBE_ERR_INVALID_ARG
    try:
        sp = float(speed)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineFollow(i1, i2, m, sp))


def FLineFollowBatch(ids, targets, mask: int, speeds) -> int:
    buf = _checked_id_list(ids)
    tg = _checked_id_list(targets if isinstance(targets, (list, tuple, _c.Array)) else [targets])
    m = _checked_u32(mask)
    if buf is None or tg is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(speeds)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineFollowBatch(buf, len(buf), tg, len(tg), m, arr, n))


def FLinePathStop(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return int(LinePathStop(ident))


def FLinePathStopBatch(ids) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    return int(LinePathStopBatch(buf, len(buf)))


def FLineRandomMove(id: int, mask: int, speed: float) -> int:
    ident = _checked_i32(id)
    m = _checked_u32(mask)
    if ident is None or m is None:
        return PBE_ERR_INVALID_ARG
    try:
        sp = float(speed)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineRandomMove(ident, m, sp))


def FLineRandomMoveBatch(ids, mask: int, speeds) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _scalars(speeds)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineRandomMoveBatch(buf, len(buf), m, arr, n))


def FLineSizing(id: int, w: float | None = None, h: float | None = None) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    mask = 0
    nw = 0.0
    nh = 0.0
    try:
        if w is not None:
            mask |= LINE_SIZE_W
            nw = float(w)
        if h is not None:
            mask |= LINE_SIZE_H
            nh = float(h)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return int(LineSizing(ident, mask, nw, nh))


def FLineSizingBatch(ids, swsh, mask: int = LINE_SIZE_W | LINE_SIZE_H) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        arr, n = _groups(swsh, 2)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineSizingBatch(buf, len(buf), m, arr, n))


def FLineSizingStop(id: int, mask: int = LINE_SIZE_W | LINE_SIZE_H) -> int:
    ident = _checked_i32(id)
    m = _checked_u32(mask)
    if ident is None or m is None:
        return PBE_ERR_INVALID_ARG
    return int(LineSizingStop(ident, m))


def FLineSizingStopBatch(ids, mask: int = LINE_SIZE_W | LINE_SIZE_H) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    return int(LineSizingStopBatch(buf, len(buf), m))


def FLineColoring(id: int, interval: float, colors) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    try:
        iv = float(interval)
        arr, ncolors = _colors_groups(colors)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    if not _math.isfinite(iv):
        return PBE_ERR_INVALID_ARG
    return int(LineColoring(ident, iv, arr, ncolors))


def FLineColoringBatch(ids, interval, colors, stagger: bool = False) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        iv, niv = _scalars(interval)
        col, nc = _colors_groups(colors)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    flags = PBE_BATCH_STAGGER if stagger else 0
    return int(LineColoringBatch(buf, len(buf), iv, niv, col, nc, flags))


def FLineColoringStop(id: int) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG
    return int(LineColoringStop(ident))


def FLineColoringStopBatch(ids) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    return int(LineColoringStopBatch(buf, len(buf)))


def FLineBatch(ids, segments, widths=4.0, colors=(1.0, 1.0, 1.0, 1.0), zs=0) -> int:
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    try:
        coords_arr, nseg = _groups(segments, 4)
        w_arr, nw = _scalars(widths)
        c_arr, nc = _colors_groups(colors)
        z_arr = _checked_id_list(zs if isinstance(zs, (list, tuple, _c.Array)) else [zs])
        if z_arr is None or not len(z_arr):
            return PBE_ERR_INVALID_ARG
    except (TypeError, ValueError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineBatch(buf, len(buf), coords_arr, nseg * 4, w_arr, nw, c_arr, nc * 4, z_arr, len(z_arr)))


def FLineBatchRange(first_id: int, count: int, segments, widths=4.0, colors=(1.0, 1.0, 1.0, 1.0), zs=0) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    try:
        coords_arr, nseg = _groups(segments, 4)
        w_arr, nw = _scalars(widths)
        c_arr, nc = _colors_groups(colors)
        z_arr = _checked_id_list(zs if isinstance(zs, (list, tuple, _c.Array)) else [zs])
        if z_arr is None or not len(z_arr):
            return PBE_ERR_INVALID_ARG
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    return int(LineBatchRange(first_id, count, coords_arr, nseg * 4, w_arr, nw, c_arr, nc * 4, z_arr, len(z_arr)))


def FLineDataBatch(ids, mask: int, data, trusted: bool = False) -> int:
    buf = _checked_id_list(ids)
    m = _checked_u32(mask)
    if buf is None or m is None:
        return PBE_ERR_INVALID_ARG
    try:
        packed = data if isinstance(data, _c.Array) and getattr(data, "_type_", None) is _f else PackFloats(data)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if len(packed) != len(buf) * 8:
        return PBE_ERR_INVALID_ARG
    if not len(buf):
        return 0
    if trusted:
        m |= PBE_DATA_TRUSTED
    return int(LineDataBatch(buf, len(buf), m, packed))


def FLineDataBatchRange(first_id: int, count: int, mask: int, data, trusted: bool = False) -> int:
    valid = _range_values(first_id, count)
    m = _checked_u32(mask)
    if valid is None or m is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    try:
        packed = data if isinstance(data, _c.Array) and getattr(data, "_type_", None) is _f else PackFloats(data)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if len(packed) != count * 8:
        return PBE_ERR_INVALID_ARG
    if not count:
        return 0
    if trusted:
        m |= PBE_DATA_TRUSTED
    return int(LineDataBatchRange(first_id, count, m, packed))


def FLineDataBatchRangeSoA(first_id: int, count: int, xy=None, wh=None,
                           colors=None, mask: int = PBE_DATA_ALL,
                           trusted: bool = False) -> int:
    valid = _range_values(first_id, count)
    m = _checked_u32(mask)
    if valid is None or m is None or not m or (m & ~PBE_DATA_ALL):
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if not count:
        return 0
    try:
        xy_arr, nxy = _groups(xy, 2) if (xy is not None and m & PBE_DATA_POSITION) else (None, 0)
        wh_arr, nwh = _groups(wh, 2) if (wh is not None and m & PBE_DATA_SIZE) else (None, 0)
        colors_arr, ncolors = _colors_groups(colors) if (colors is not None and m & PBE_DATA_COLOR) else (None, 0)
    except (TypeError, ValueError, OverflowError, IndexError):
        return PBE_ERR_INVALID_ARG
    if ((m & PBE_DATA_POSITION and (xy is None or nxy == 0)) or
            (m & PBE_DATA_SIZE and (wh is None or nwh == 0)) or
            (m & PBE_DATA_COLOR and (colors is None or ncolors == 0))):
        return PBE_ERR_INVALID_ARG
    if trusted:
        m |= PBE_DATA_TRUSTED
    return int(LineDataBatchRangeSoA(first_id, count, m,
                                     xy_arr, nxy, wh_arr, nwh,
                                     colors_arr, ncolors))


def FLineBounds(id: int):
    ident = _checked_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG, 0.0, 0.0, 0.0, 0.0
    out = (_f * 4)()
    rc = int(LineBounds(ident, out))
    return rc, float(out[0]), float(out[1]), float(out[2]), float(out[3])


def FLineHitTest(id: int, x: float, y: float) -> bool:
    ident = _checked_i32(id)
    if ident is None or isinstance(x, bool) or isinstance(y, bool):
        return False
    try:
        px, py = float(x), float(y)
    except (TypeError, ValueError, OverflowError):
        return False
    return int(LineHitTest(ident, px, py)) > 0


def _pack_line_hit_points(x, y):
    if y is not None:
        if isinstance(x, bool) or isinstance(y, bool):
            return None
        if isinstance(x, (int, float)) and isinstance(y, (int, float)):
            return (_f * 2)(float(x), float(y)), 1
        xs = list(x)
        ys = list(y)
        if not xs or len(xs) != len(ys):
            return None
        if any(isinstance(v, bool) for v in xs) or any(isinstance(v, bool) for v in ys):
            return None
        pts = (_f * (len(xs) * 2))()
        pts[0::2] = [float(v) for v in xs]
        pts[1::2] = [float(v) for v in ys]
        return pts, len(xs)
    if isinstance(x, (list, tuple)) and any(isinstance(v, bool) for v in x):
        return None
    if isinstance(x, (list, tuple)):
        for item in x:
            if isinstance(item, (list, tuple)) and any(isinstance(v, bool) for v in item):
                return None
    arr, pairs = _groups(x, 2)
    if not pairs:
        return None
    return arr, pairs


def FLineHitTestBatch(ids, x, y=None):
    buf = _checked_id_list(ids)
    if buf is None:
        return PBE_ERR_INVALID_ARG
    n = len(buf)
    if not n:
        return []
    try:
        packed = _pack_line_hit_points(x, y)
    except (TypeError, ValueError, IndexError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if packed is None:
        return PBE_ERR_INVALID_ARG
    arr, pairs = packed
    out = (_u8 * n)()
    rc = int(LineHitTestBatch(buf, n, arr, pairs * 2, out))
    if rc < 0:
        return rc
    return [bool(v) for v in out]


def FLineIntersectsLine(id_a: int, id_b: int) -> bool:
    a = _checked_i32(id_a)
    b = _checked_i32(id_b)
    if a is None or b is None:
        return False
    return int(LineIntersectsLine(a, b)) != 0


def FLineIntersectsRect(id: int, x: float, y: float, w: float, h: float) -> bool:
    ident = _checked_i32(id)
    if ident is None:
        return False
    try:
        fx, fy, fw, fh = float(x), float(y), float(w), float(h)
    except (TypeError, ValueError, OverflowError):
        return False
    return int(LineIntersectsRect(ident, fx, fy, fw, fh)) != 0


def FLineIntersectsWidget(id: int, kind: int, target_id: int, threshold: int = 128) -> bool:
    ident = _checked_i32(id)
    k = _checked_u32(kind)
    tid = _checked_i32(target_id)
    th = _checked_u32(threshold)
    if ident is None or k is None or tid is None or th is None:
        return False
    return int(LineIntersectsWidget(ident, k, tid, th)) != 0


def FLineWidgetCollider(
    line_id: int,
    kind: int,
    target_id: int,
    callback,
    threshold: int = 128,
) -> int:
    if not callable(callback):
        return PBE_ERR_INVALID_ARG
    lid = _checked_i32(line_id)
    k = _checked_u32(kind)
    tid = _checked_i32(target_id)
    th = _checked_u32(threshold)
    if lid is None or k is None or tid is None or th is None:
        return PBE_ERR_INVALID_ARG
    key = (lid, k, tid)
    token = object()
    with _state_lock:
        prev = _widget_collider_callbacks.get(key)
        prev_token = _widget_collider_tokens.get(key)
        _widget_collider_callbacks[key] = callback
        _widget_collider_tokens[key] = token
    rc = int(LineWidgetCollider(lid, k, tid, th, _widget_dispatch_ptr))
    if rc != PBE_OK:
        with _state_lock:
            # The native call releases the GIL. Do not undo a concurrent stop,
            # removal, or newer registration when this call eventually fails.
            if _widget_collider_tokens.get(key) is token:
                if prev is None:
                    _widget_collider_callbacks.pop(key, None)
                    _widget_collider_tokens.pop(key, None)
                else:
                    _widget_collider_callbacks[key] = prev
                    if prev_token is None:
                        _widget_collider_tokens.pop(key, None)
                    else:
                        _widget_collider_tokens[key] = prev_token
    return rc


def FLineWidgetColliderStop(line_id: int, kind: int, target_id: int) -> int:
    lid = _checked_i32(line_id)
    k = _checked_u32(kind)
    tid = _checked_i32(target_id)
    if lid is None or k is None or tid is None:
        return PBE_ERR_INVALID_ARG
    rc = int(LineWidgetColliderStop(lid, k, tid))
    if rc == PBE_OK:
        with _state_lock:
            key = (lid, k, tid)
            _widget_collider_callbacks.pop(key, None)
            _widget_collider_tokens.pop(key, None)
    return rc


# -----------------------------------------------------------------------------
# DX12 Integration Helpers (lazy import avoids PBE_DX12 circular dependency)
# -----------------------------------------------------------------------------
def FDx12LineLightAttach(dx, light_id: int, line_id: int, offset=(0.0, 0.0)) -> int:
    from . import PBE_DX12 as _dx
    lid = _checked_i32(light_id)
    tid = _checked_i32(line_id)
    if lid is None or tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        if len(offset) != 2:
            return PBE_ERR_INVALID_ARG
        ox, oy = float(offset[0]), float(offset[1])
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return _dx.FDx12PointLightAttach(dx, lid, PBE_WORLD_LINE, tid, ox, oy)


def FDx12LineShadowAttach(
    dx,
    line_id: int,
    blocker_id: int | None = None,
    threshold: int = 128,
) -> int:
    from . import PBE_DX12 as _dx
    tid = _checked_i32(line_id)
    bid = tid if blocker_id is None else _checked_i32(blocker_id)
    th = _checked_u32(threshold)
    if tid is None or bid is None or th is None:
        return PBE_ERR_INVALID_ARG
    return _dx.FDx12ShadowBlockerLineAttach(dx, bid, tid, th)


def FDx12LineShadowDetach(dx, line_id: int, blocker_id: int | None = None) -> int:
    from . import PBE_DX12 as _dx
    tid = _checked_i32(line_id)
    bid = tid if blocker_id is None else _checked_i32(blocker_id)
    if bid is None:
        return PBE_ERR_INVALID_ARG
    return _dx.FDx12ShadowBlockerRemove(dx, bid)


def FDx12LineReflectionAttach(
    dx,
    reflection_id: int,
    line_id: int,
    opacity: float = 0.42,
    fade_distance: float = 240.0,
    blur: float = 2.0,
    tint=(0.82, 0.90, 1.0),
) -> int:
    from . import PBE_DX12 as _dx
    rid = _checked_i32(reflection_id)
    tid = _checked_i32(line_id)
    if rid is None or tid is None:
        return PBE_ERR_INVALID_ARG
    return _dx.FDx12PlanarReflectionAttach(
        dx, rid, PBE_WORLD_LINE, tid, opacity, fade_distance, blur, tint,
    )


def FDx12LineReflectionPanelAttach(
    dx,
    reflection_id: int,
    line_id: int,
    p0,
    p1,
    depth: float,
    opacity: float = 0.42,
    fade_distance: float = 240.0,
    blur: float = 2.0,
    tint=(0.82, 0.90, 1.0),
) -> int:
    from . import PBE_DX12 as _dx
    rid = _checked_i32(reflection_id)
    tid = _checked_i32(line_id)
    if rid is None or tid is None:
        return PBE_ERR_INVALID_ARG
    return _dx.FDx12PlanarReflectionPanelAttach(
        dx, rid, PBE_WORLD_LINE, tid, p0, p1, depth, opacity, fade_distance, blur, tint,
    )


# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_LINE_LIMIT_SLOTS = 0
PBE_LINE_LIMIT_VERTICES = 1
PBE_LINE_LIMIT_POLY_POINTS = 2
PBE_LINE_LIMIT_CURVE_DEPTH = 3
PBE_LINE_LIMIT_GRADIENT_STOPS = 4
PBE_LINE_LIMIT_DASH_SEGMENTS = 5

LineSetLimit = _d.LineSetLimit
LineSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
LineSetLimit.restype = _c.c_int32

LineGetLimit = _d.LineGetLimit
LineGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
LineGetLimit.restype = _c.c_int32

LineReserve = _d.LineReserve
LineReserve.argtypes = (_c.c_uint32, _c.c_uint32)
LineReserve.restype = _c.c_int32

LineMemoryStats = _d.LineMemoryStats
LineMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
LineMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FLineSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(LineSetLimit(k, v))


def FLineGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(LineGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FLineReserve(slots: int = 0, vertices: int = 0) -> int:
    s, v = _mem_u64(slots), _mem_u64(vertices)
    if s is None or v is None or s > 0xFFFFFFFF or v > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(LineReserve(s, v))


def FLineMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    LineMemoryStats(out)
    return _mem_stats_dict(out)


from .PBE_COMMON import install_scene_extras_api as _install_scene_extras_api  # noqa: E402
_install_scene_extras_api(_d, "Line", globals())



# >>> PBE_STATIC_EXPORTS_START
from typing import TYPE_CHECKING as _TYPE_CHECKING, Any as _Any
if _TYPE_CHECKING:
    Any = _Any
    def FLineCollider(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FLineColliderBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FLineColliderStatic(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FLineColliderStaticBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FLineColliderStop(id: Any, collider_id: Any) -> Any: ...
    def FLineColliderStopBatch(ids: Any, collider_ids: Any) -> Any: ...
    def FLineExtrude(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int: ...
    def FLineExtrudeBatch(ids: Any, extrudes: Any) -> int: ...
    def FLineExtrudeRange(first_id: int, count: int, extrudes: Any) -> int: ...
    def FLineHideBatch(ids: Any) -> Any: ...
    def FLineMaterial(id: Any, value: Any) -> Any: ...
    def FLineMaterialBatch(ids: Any, values: Any) -> Any: ...
    def FLineMaterialRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FLineShowBatch(ids: Any) -> Any: ...
    def FLineSpace(id: Any, value: Any) -> Any: ...
    def FLineSpaceBatch(ids: Any, values: Any) -> Any: ...
    def FLineSpaceRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FLineWindowCollider(id: Any, window: Any, callback: Any) -> Any: ...
    def FLineWindowColliderBatch(ids: Any, window: Any, callback: Any) -> Any: ...
    def FLineWindowColliderStop(id: Any) -> Any: ...
    def FLineWindowColliderStopBatch(ids: Any) -> Any: ...
    def FLineWindowEdgeContact(id: Any) -> Any: ...
    def FLineWindowEdgeContactBatch(ids: Any) -> Any: ...
    def FLineWindowOutOfBounds(id: Any) -> Any: ...
    def FLineWindowOutOfBoundsBatch(ids: Any) -> Any: ...
    def Line(id: int, points: Any, n_pts: int, width: float, r: float, g: float, b: float, a: float, z: int) -> int: ...
    def LineBatch(ids: Any, count: int, segments: Any, n_coords: int, widths: Any, n_widths: int, colors: Any, n_colors: int, zs: Any, n_zs: int) -> int: ...
    def LineBatchRange(first_id: int, count: int, segments: Any, n_coords: int, widths: Any, n_widths: int, colors: Any, n_colors: int, zs: Any, n_zs: int) -> int: ...
    def LineBounds(id: int, out_bounds: Any) -> int: ...
    def LineCap(id: int, cap: int) -> int: ...
    def LineCollider(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def LineColliderBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def LineColliderStatic(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def LineColliderStaticBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def LineColliderStop(id: int, collider_id: int) -> int: ...
    def LineColliderStopBatch(ids: Any, collider_ids: Any, count: int) -> int: ...
    def LineColor(id: int, mask: int, r: float, g: float, b: float, a: float) -> int: ...
    def LineColorBatch(ids: Any, count: int, mask: int, colors: Any, n_colors: int) -> int: ...
    def LineColoring(id: int, interval: float, colors: Any, n_colors: int) -> int: ...
    def LineColoringBatch(ids: Any, count: int, intervals: Any, n_intervals: int, colors: Any, n_colors: int, stagger: int) -> int: ...
    def LineColoringStop(id: int) -> int: ...
    def LineColoringStopBatch(ids: Any, count: int) -> int: ...
    def LineDash(id: int, pattern: Any, n_pat: int, offset: float) -> int: ...
    def LineDashClear(id: int) -> int: ...
    def LineDataBatch(ids: Any, count: int, mask: int, data: Any) -> int: ...
    def LineDataBatchRange(first_id: int, count: int, mask: int, data: Any) -> int: ...
    def LineDataBatchRangeSoA(first_id: int, count: int, mask: int, xy: Any, n_xy: int, wh: Any, n_wh: int, colors: Any, n_colors: int) -> int: ...
    def LineExists(id: int) -> int: ...
    def LineExistsBatch(ids: Any, count: int, out_mask: Any) -> int: ...
    def LineExtrude(id: int, height: float, lean_x: float, shade_front: float, shade_side: float, bevel: float) -> int: ...
    def LineExtrudeBatch(ids: Any, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def LineExtrudeRange(first_id: int, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def LineFollow(id1: int, id2: int, mask: int, speed: float) -> int: ...
    def LineFollowBatch(ids: Any, count: int, targets: Any, n_targets: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def LineGetStyle(id: int, out_cap: Any, out_join: Any, out_miter: Any) -> int: ...
    def LineGoTo(id1: int, id2: int, mask: int, speed: float) -> int: ...
    def LineGoToBatch(ids: Any, count: int, targets: Any, n_targets: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def LineGradient(id: int, ts: Any, colors: Any, n_stops: int) -> int: ...
    def LineGradientClear(id: int) -> int: ...
    def LineHide(id: int) -> int: ...
    def LineHideBatch(ids: Any, count: int) -> int: ...
    def LineHitTest(id: int, x: float, y: float) -> int: ...
    def LineHitTestBatch(ids: Any, count: int, points: Any, n_pts_xy: int, out_mask: Any) -> int: ...
    def LineIntersectsLine(id1: int, id2: int) -> int: ...
    def LineIntersectsRect(id: int, x: float, y: float, w: float, h: float) -> int: ...
    def LineIntersectsWidget(id: int, kind: int, target_id: int, threshold: int) -> int: ...
    def LineJoin(id: int, join: int, miter_limit: float) -> int: ...
    def LineMaterial(id: int, value: int) -> int: ...
    def LineMaterialBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def LineMaterialRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def LineMove(id: int, mask: int, x: float, y: float) -> int: ...
    def LineMoveBatch(ids: Any, count: int, mask: int, xy: Any, n_xy: int) -> int: ...
    def LineMoving(id: int, mask: int, speed: float) -> int: ...
    def LineMovingBatch(ids: Any, count: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def LineMovingStop(id: int, mask: int) -> int: ...
    def LineMovingStopBatch(ids: Any, count: int, mask: int) -> int: ...
    def LinePath(id: int, cmds: Any, n_cmds: int, points: Any, n_pts: int, closed: int, width: float, r: float, g: float, b: float, a: float, cap: int, join: int, miter_limit: float, tolerance: float, z: int) -> int: ...
    def LinePathStop(id: int) -> int: ...
    def LinePathStopBatch(ids: Any, count: int) -> int: ...
    def LinePolyline(id: int, points: Any, n_pts: int, closed: int, width: float, r: float, g: float, b: float, a: float, cap: int, join: int, miter_limit: float, tolerance: float, z: int) -> int: ...
    def LineRandomMove(id: int, mask: int, speed: float) -> int: ...
    def LineRandomMoveBatch(ids: Any, count: int, mask: int, speeds: Any, n_speeds: int) -> int: ...
    def LineRemove(id: int) -> int: ...
    def LineRemoveBatch(ids: Any, count: int) -> int: ...
    def LineRotation(id: int, degrees: float) -> int: ...
    def LineRotationBatch(ids: Any, count: int, degrees: Any, n_values: int) -> int: ...
    def LineScale(id: int, mask: int, sx: float, sy: float) -> int: ...
    def LineScaleBatch(ids: Any, count: int, mask: int, sxy: Any, n_values: int) -> int: ...
    def LineSetPath(id: int, cmds: Any, n_cmds: int, points: Any, n_pts: int, closed: int) -> int: ...
    def LineSetPoints(id: int, points: Any, n_pts: int, closed: int) -> int: ...
    def LineSetTolerance(id: int, tolerance: float) -> int: ...
    def LineShow(id: int) -> int: ...
    def LineShowBatch(ids: Any, count: int) -> int: ...
    def LineSize(id: int, mask: int, w: float, h: float) -> int: ...
    def LineSizeBatch(ids: Any, count: int, mask: int, wh: Any, n_wh: int) -> int: ...
    def LineSizing(id: int, mask: int, w: float, h: float) -> int: ...
    def LineSizingBatch(ids: Any, count: int, mask: int, swsh: Any, n_values: int) -> int: ...
    def LineSizingStop(id: int, mask: int) -> int: ...
    def LineSizingStopBatch(ids: Any, count: int, mask: int) -> int: ...
    def LineSpace(id: int, value: int) -> int: ...
    def LineSpaceBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def LineSpaceRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def LineStop(id: int, mask: int) -> int: ...
    def LineStopBatch(ids: Any, count: int, mask: int) -> int: ...
    def LineStyle(id: int, cap: int, join: int, miter_limit: float) -> int: ...
    def LineStyleBatch(ids: Any, count: int, caps: Any, n_caps: int, joins: Any, n_joins: int, miter_limits: Any, n_miters: int) -> int: ...
    def LineTransparency(id: int, alpha: float) -> int: ...
    def LineTransparencyBatch(ids: Any, count: int, alphas: Any, n_values: int) -> int: ...
    def LineTransparencyTo(id: int, max_alpha: float, speed: float) -> int: ...
    def LineTransparencyToBatch(ids: Any, count: int, max_alpha_speed: Any, n_values: int) -> int: ...
    def LineWidgetCollider(id: int, kind: int, target_id: int, threshold: int, cb_ptr: Any) -> int: ...
    def LineWidgetColliderStop(id: int, kind: int, target_id: int) -> int: ...
    def LineWidth(id: int, width: float) -> int: ...
    def LineWidthBatch(ids: Any, count: int, widths: Any, n_values: int) -> int: ...
    def LineWindowCollider(id: int, hwnd: Any, cb_ptr: Any) -> int: ...
    def LineWindowColliderBatch(ids: Any, count: int, hwnd: Any, cb_ptr: Any, out_mask: Any) -> int: ...
    def LineWindowColliderStop(id: int) -> int: ...
    def LineWindowColliderStopBatch(ids: Any, count: int) -> int: ...
    def LineWindowEdgeContact(id: int) -> int: ...
    def LineWindowEdgeContactBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def LineWindowOutOfBounds(id: int) -> int: ...
    def LineWindowOutOfBoundsBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def LineZ(id: int, z: int) -> int: ...
    def LineZBatch(ids: Any, count: int, zs: Any, n_zs: int) -> int: ...
# <<< PBE_STATIC_EXPORTS_END

__all__ = [
    name for name in globals()
    if name.startswith((
        "FLine", "Line", "LINE_", "PBE_LINE_", "FDx12Line",
        "PBE_WORLD_LINE", "PBE_EDGE_", "PBE_MATERIAL_", "PBE_SPACE_",
        "PBE_COLLISION_CALLBACK", "PBE_WINDOW_CALLBACK",
    ))
]
