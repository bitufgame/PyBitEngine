import ctypes as _c
import operator as _op
import os as _os
import threading as _threading

from .PBE_COMMON import (  # noqa: F401
    PBE_OK, PBE_ERR_NOT_INITIALIZED, PBE_ERR_DUPLICATE_ID, PBE_ERR_NOT_FOUND,
    PBE_ERR_OUT_OF_MEMORY, PBE_ERR_INVALID_ARG, PBE_ERR_TIMER,
    PBE_BATCH_STAGGER, PBE_DATA_POSITION, PBE_DATA_SIZE, PBE_DATA_COLOR,
    PBE_DATA_ALL, PBE_DATA_TRUSTED, PBE_EXTRUDE_RECORD,
    PackColors, PackIds, PackFloats, PackInts, _groups, _colors_groups, _scalars,
    _range_values, _extrude_groups, _no_bool_float,
    PBE_COLLISION_CALLBACK, PBE_WINDOW_CALLBACK,
    _has_line_widget_callbacks, _forget_line_widget_targets,
)

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_rect.dll"
    )
)

_f = _c.c_float
_i = _c.c_int32
_u = _c.c_uint32
PBE_RECT_PALETTE_MAX = 256

# La corsia palette nativa prende in prestito i buffer XY fino alla successiva
# chiamata palette o alla chiusura dell'engine. Mantenerli qui evita dangling pointer.
_borrow_refs = None
_borrow_ref_lock = _threading.RLock()

# -----------------------------------------------------------------------------
# Prototipi C: definiscono l'ABI della DLL. La DLL esegue tutti i controlli.
# -----------------------------------------------------------------------------
_d.Rect.restype = _i
_d.Rect.argtypes = (_i, _f, _f, _f, _f, _f, _f, _f, _f)

_d.RectRounded.restype = _i
_d.RectRounded.argtypes = (_i, _f, _f, _f, _f, _f, _f, _f, _f, _f)

_d.RectCornerRadius.restype = _i
_d.RectCornerRadius.argtypes = (_i, _f)

_d.RectBorder.restype = _i
_d.RectBorder.argtypes = (_i, _f, _f, _f, _f, _f, _i)

_d.RectExtrude.restype = _i
_d.RectExtrude.argtypes = (_i, _f, _f, _f, _f, _f)

_d.RectMove.restype = _i
_d.RectMove.argtypes = (_i, _u, _f, _f)

_d.RectSize.restype = _i
_d.RectSize.argtypes = (_i, _u, _f, _f)

_d.RectScale.restype = _i
_d.RectScale.argtypes = (_i, _f, _f)

_d.RectRotation.restype = _i
_d.RectRotation.argtypes = (_i, _f)

_d.RectZ.restype = _i
_d.RectZ.argtypes = (_i, _i)

_d.RectColor.restype = _i
_d.RectColor.argtypes = (_i, _u, _f, _f, _f, _f)

_d.RectTransparency.restype = _i
_d.RectTransparency.argtypes = (_i, _f)

_d.RectTransparencyTo.restype = _i
_d.RectTransparencyTo.argtypes = (_i, _f, _f)

_d.RectRemove.restype = _i
_d.RectRemove.argtypes = (_i,)
_d.RectHide.restype = _i
_d.RectHide.argtypes = (_i,)
_d.RectShow.restype = _i
_d.RectShow.argtypes = (_i,)

_d.RectMoving.restype = _i
_d.RectMoving.argtypes = (_i, _u, _f)

_d.RectStop.restype = _i
_d.RectStop.argtypes = (_i, _u)

_d.RectMovingStop.restype = _i
_d.RectMovingStop.argtypes = (_i, _u)

_d.RectGoTo.restype = _i
_d.RectGoTo.argtypes = (_i, _i, _u, _f)

_d.RectFollow.restype = _i
_d.RectFollow.argtypes = (_i, _i, _u, _f)

_d.RectPathStop.restype = _i
_d.RectPathStop.argtypes = (_i,)

_d.RectRandomMove.restype = _i
_d.RectRandomMove.argtypes = (_i, _u, _f)

# Controparte di Moving per la dimensione: dw / dh unita' al secondo, ognuno
# col proprio valore (maschera RECT_SIZE_W / RECT_SIZE_H come RectSize).
_d.RectSizing.restype = _i
_d.RectSizing.argtypes = (_i, _u, _f, _f)

_d.RectSizingStop.restype = _i
_d.RectSizingStop.argtypes = (_i, _u)

# Cambio colore ciclico: interval secondi, array piatto RGBA (4 float per
# colore), numero di colori. La DLL copia l'array.
_d.RectColoring.restype = _i
_d.RectColoring.argtypes = (_i, _f, _c.POINTER(_f), _u)

_d.RectColoringStop.restype = _i
_d.RectColoringStop.argtypes = (_i,)


# -----------------------------------------------------------------------------
# BATCH: una chiamata, un lock, una notifica per un intero gruppo di Rect.
# ids = array int32; i valori sono array piatti riciclati: l'elemento i usa il
# gruppo (i % nvalori). Ritorno >= 0 = elementi applicati, < 0 = PBE_ERR_*.
# Vedi Cfiles/pbe_rect_batch.inc per il contratto completo.
# -----------------------------------------------------------------------------
_pi = _c.POINTER(_i)
_pf = _c.POINTER(_f)
_pu8 = _c.POINTER(_c.c_uint8)
_vp = _c.c_void_p

_BATCH_ABI = {
    "RectBatch": (_pi, _u, _pf, _pf, _u, _pf, _u),
    "RectRoundedBatch": (_pi, _u, _pf, _pf, _u, _pf, _u, _pf, _u),
    "RectBorderBatch": (_pi, _u, _pf, _u, _pf, _u, _pi, _u),
    "RectBorderRange": (_i, _u, _pf, _u, _pf, _u, _pi, _u),
    "RectExtrudeBatch": (_pi, _u, _pf, _u),
    "RectExtrudeRange": (_i, _u, _pf, _u),
    "RectBatchRange": (_i, _u, _pf, _pf, _u, _pf, _u),
    "RectBatchRangeXYFast": (_i, _u, _pf, _pf, _f, _f, _pf, _u),
    "RectRemoveBatch": (_pi, _u),
    "RectExistsBatch": (_pi, _u, _pu8),
    "RectMoveBatch": (_pi, _u, _u, _pf, _u),
    "RectSizeBatch": (_pi, _u, _u, _pf, _u),
    "RectScaleBatch": (_pi, _u, _pf, _u),
    "RectRotationBatch": (_pi, _u, _pf, _u),
    "RectZBatch": (_pi, _u, _pi, _u),
    "RectColorBatch": (_pi, _u, _u, _pf, _u),
    "RectDataBatch": (_pi, _u, _u, _pf),
    "RectDataBatchRange": (_i, _u, _u, _pf),
    "RectDataBatchRangeSoA": (_i, _u, _u, _pf, _u, _pf, _u, _pf, _u),
    "RectDataBatchRangeXYFast": (_i, _u, _pf, _pf, _pf, _u),
    "RectPaletteBatchRangeXYFast": (_i, _u, _pf, _pf, _pf, _u),
    "RectTransparencyBatch": (_pi, _u, _pf, _u),
    "RectTransparencyToBatch": (_pi, _u, _pf, _u),
    "RectMovingBatch": (_pi, _u, _u, _pf, _u),
    "RectStopBatch": (_pi, _u, _u),
    "RectMovingStopBatch": (_pi, _u, _u),
    "RectGoToBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "RectFollowBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "RectPathStopBatch": (_pi, _u),
    "RectRandomMoveBatch": (_pi, _u, _u, _pf, _u),
    "RectSizingBatch": (_pi, _u, _u, _pf, _u),
    "RectSizingStopBatch": (_pi, _u, _u),
    "RectColoringBatch": (_pi, _u, _pf, _u, _pf, _u, _u),
    "RectColoringStopBatch": (_pi, _u),
    "RectHitTestBatch": (_pi, _u, _pi, _u, _pu8),
}
for _name, _args in _BATCH_ABI.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args

# -----------------------------------------------------------------------------
# MAX API — direct DLL pointers. No Python wrapper or per-item work.
# -----------------------------------------------------------------------------
# API DIRETTA: puntatori ctypes originali, nessun wrapper Python.
# Argomenti posizionali e firma C completa (con bitmask).
# Vanno chiamate DOPO Dx12Init e prima di Dx12Free.
# -----------------------------------------------------------------------------
# PYTHON POINTER. Create a rect.
Rect = _d.Rect
RectRounded = _d.RectRounded
RectCornerRadius = _d.RectCornerRadius
RectBorder = _d.RectBorder
RectExtrude = _d.RectExtrude
# PYTHON POINTER. Call RectMove directly in the DLL.
RectMove = _d.RectMove
# PYTHON POINTER. Call RectSize directly in the DLL.
RectSize = _d.RectSize
RectScale = _d.RectScale
RectRotation = _d.RectRotation
RectZ = _d.RectZ
RectZBatch = _d.RectZBatch
# PYTHON POINTER. Call RectColor directly in the DLL.
RectColor = _d.RectColor
# PYTHON POINTER. Call RectTransparency directly in the DLL.
RectTransparency = _d.RectTransparency
# PYTHON POINTER. Call RectTransparencyTo directly in the DLL.
RectTransparencyTo = _d.RectTransparencyTo
# PYTHON POINTER. Call RectRemove directly in the DLL.
RectRemove = _d.RectRemove
# PYTHON POINTER. Hide an object, keeping it alive (come SpriteHide).
RectHide = _d.RectHide
# PYTHON POINTER. Show a hidden object (come SpriteShow).
RectShow = _d.RectShow
# PYTHON POINTER. Call RectMoving directly in the DLL.
RectMoving = _d.RectMoving
# PYTHON POINTER. Call RectStop directly in the DLL.
RectStop = _d.RectStop
# PYTHON POINTER. Call RectMovingStop directly in the DLL.
RectMovingStop = _d.RectMovingStop
# PYTHON POINTER. Call RectGoTo directly in the DLL.
RectGoTo = _d.RectGoTo
# PYTHON POINTER. Call RectFollow directly in the DLL.
RectFollow = _d.RectFollow
# PYTHON POINTER. Call RectPathStop directly in the DLL.
RectPathStop = _d.RectPathStop
# PYTHON POINTER. Call RectRandomMove directly in the DLL.
RectRandomMove = _d.RectRandomMove
# PYTHON POINTER. Call RectSizing directly in the DLL.
RectSizing = _d.RectSizing
# PYTHON POINTER. Call RectSizingStop directly in the DLL.
RectSizingStop = _d.RectSizingStop
# PYTHON POINTER. Call RectColoring directly in the DLL.
RectColoring = _d.RectColoring
# PYTHON POINTER. Call RectColoringStop directly in the DLL.
RectColoringStop = _d.RectColoringStop

# --- API DIRETTA batch (stessi puntatori ctypes, nessun wrapper Python) ---
# PYTHON POINTER. Call RectBatch directly in the DLL.
RectBatch = _d.RectBatch
# PYTHON POINTER. Create rounded rectangles in one native batch.
RectRoundedBatch = _d.RectRoundedBatch
RectBorderBatch = _d.RectBorderBatch
RectBorderRange = _d.RectBorderRange
RectExtrudeBatch = _d.RectExtrudeBatch
RectExtrudeRange = _d.RectExtrudeRange
# PYTHON POINTER. Call RectBatchRange directly in the DLL.
RectBatchRange = _d.RectBatchRange
# PYTHON POINTER. Create a dense Rect range.
RectBatchRangeXYFast = _d.RectBatchRangeXYFast
# PYTHON POINTER. Call RectRemoveBatch directly in the DLL.
RectRemoveBatch = _d.RectRemoveBatch
# PYTHON POINTER. Call RectExistsBatch directly in the DLL.
RectExistsBatch = _d.RectExistsBatch

# Singoli esportati dalla DLL: stessa simmetria di Text (TextExists) e dei batch.
_d.RectExists.restype = _i
_d.RectExists.argtypes = (_i,)
_d.RectHitTest.restype = _i
_d.RectHitTest.argtypes = (_i, _i, _i)
_d.RectBounds.restype = _i
_d.RectBounds.argtypes = (_i, _pf, _pf, _pf, _pf)
# PYTHON POINTER. Call RectExists directly in the DLL.
RectExists = _d.RectExists
# PYTHON POINTER. Call RectHitTest directly in the DLL.
RectHitTest = _d.RectHitTest
RectBounds = _d.RectBounds
# PYTHON POINTER. Call RectMoveBatch directly in the DLL.
RectMoveBatch = _d.RectMoveBatch
# PYTHON POINTER. Call RectSizeBatch directly in the DLL.
RectSizeBatch = _d.RectSizeBatch
RectScaleBatch = _d.RectScaleBatch
RectRotationBatch = _d.RectRotationBatch
# PYTHON POINTER. Call RectColorBatch directly in the DLL.
RectColorBatch = _d.RectColorBatch
# PYTHON POINTER. Call RectDataBatch directly in the DLL.
RectDataBatch = _d.RectDataBatch
# PYTHON POINTER. Call RectDataBatchRange directly in the DLL.
RectDataBatchRange = _d.RectDataBatchRange
# PYTHON POINTER. Call RectDataBatchRangeSoA directly in the DLL.
RectDataBatchRangeSoA = _d.RectDataBatchRangeSoA
# PYTHON POINTER. Call RectDataBatchRangeXYFast directly in the DLL.
RectDataBatchRangeXYFast = _d.RectDataBatchRangeXYFast
# PYTHON POINTER. Submit the zero-copy GPU palette path.
RectPaletteBatchRangeXYFast = _d.RectPaletteBatchRangeXYFast
_d.RectPaletteIsActive.restype = _i
_d.RectPaletteIsActive.argtypes = ()
if hasattr(_d, "RectBorrowRangeXYC"):
    _d.RectBorrowRangeXYC.restype = _i
    _d.RectBorrowRangeXYC.argtypes = (_i, _u, _c.POINTER(_f), _c.POINTER(_f), _c.POINTER(_u))
    # PYTHON POINTER. MAX full-color lane: X[], Y[], RGBA8[] borrowed, one copy to the GPU.
    RectBorrowRangeXYC = _d.RectBorrowRangeXYC
else:
    def RectBorrowRangeXYC(*_a, **_k):
        raise RuntimeError("RectBorrowRangeXYC non e' presente in pbe_rect.dll: ricompila con Cfiles/build_all.sh")
# PYTHON POINTER. Call RectPaletteIsActive directly in the DLL.
RectPaletteIsActive = _d.RectPaletteIsActive
# PYTHON POINTER. Call RectTransparencyBatch directly in the DLL.
RectTransparencyBatch = _d.RectTransparencyBatch
# PYTHON POINTER. Call RectTransparencyToBatch directly in the DLL.
RectTransparencyToBatch = _d.RectTransparencyToBatch
# PYTHON POINTER. Call RectMovingBatch directly in the DLL.
RectMovingBatch = _d.RectMovingBatch
# PYTHON POINTER. Call RectStopBatch directly in the DLL.
RectStopBatch = _d.RectStopBatch
# PYTHON POINTER. Call RectMovingStopBatch directly in the DLL.
RectMovingStopBatch = _d.RectMovingStopBatch
# PYTHON POINTER. Call RectGoToBatch directly in the DLL.
RectGoToBatch = _d.RectGoToBatch
# PYTHON POINTER. Call RectFollowBatch directly in the DLL.
RectFollowBatch = _d.RectFollowBatch
# PYTHON POINTER. Call RectPathStopBatch directly in the DLL.
RectPathStopBatch = _d.RectPathStopBatch
# PYTHON POINTER. Call RectRandomMoveBatch directly in the DLL.
RectRandomMoveBatch = _d.RectRandomMoveBatch
# PYTHON POINTER. Call RectSizingBatch directly in the DLL.
RectSizingBatch = _d.RectSizingBatch
# PYTHON POINTER. Call RectSizingStopBatch directly in the DLL.
RectSizingStopBatch = _d.RectSizingStopBatch
# PYTHON POINTER. Call RectColoringBatch directly in the DLL.
RectColoringBatch = _d.RectColoringBatch
# PYTHON POINTER. Call RectColoringStopBatch directly in the DLL.
RectColoringStopBatch = _d.RectColoringStopBatch
# PYTHON POINTER. Call RectHitTestBatch directly in the DLL.
RectHitTestBatch = _d.RectHitTestBatch


# RectDataBatch: record contiguo x,y,w,h,r,g,b,a (8 float = 32 byte).
RECT_DATA_POSITION = PBE_DATA_POSITION
RECT_DATA_SIZE = PBE_DATA_SIZE
RECT_DATA_COLOR = PBE_DATA_COLOR
RECT_DATA_ALL = PBE_DATA_ALL


# INTERNAL. Borrow or convert a float32 buffer for a convenience wrapper.
def _borrow_float_buffer(values):
    dtype = getattr(values, "dtype", None)
    flags = getattr(values, "flags", None)
    cinfo = getattr(values, "ctypes", None)
    if (dtype is not None and getattr(dtype, "kind", None) == "f" and
            getattr(dtype, "itemsize", 0) == 4 and getattr(dtype, "isnative", True) and
            flags is not None and bool(getattr(flags, "c_contiguous", False)) and
            cinfo is not None):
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

RECT_ID = _i


def _id_i32(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, _i):
        return value.value
    try:
        iv = _op.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if iv < -0x80000000 or iv > 0x7FFFFFFF:
        return None
    return iv


# Bitmask ABI per le chiamate dirette e per la conversione di None nei wrapper.
# Per GoTo/Follow/RandomMove:
# X|Y = movimento libero anche diagonale.
# X_ONLY|Y_ONLY = entrambi gli assi, ma uno per volta (percorso a zig-zag).
RECT_MOVE_X = 0x01
RECT_MOVE_Y = 0x02
RECT_MOVE_X_ONLY = 0x04
RECT_MOVE_Y_ONLY = 0x08
RECT_SIZE_W = 0x01
RECT_SIZE_H = 0x02
RECT_COLOR_R = 0x01
RECT_COLOR_G = 0x02
RECT_COLOR_B = 0x04
RECT_COLOR_A = 0x08
RECT_EDGE_LEFT = 0x01
RECT_EDGE_RIGHT = 0x02
RECT_EDGE_TOP = 0x04
RECT_EDGE_BOTTOM = 0x08

# -----------------------------------------------------------------------------
# NORMAL API — one direct command per operation; the DLL owns the work.
# -----------------------------------------------------------------------------
# API FUNZIONALE: wrapper F* opzionali.
# Eseguono soltanto le conversioni necessarie alla sintassi Python,
# ad esempio None -> bitmask. Non validano ID, stato o valori.
# -----------------------------------------------------------------------------
# NORMAL. Create a rectangle.
def FRect(id: int, x: float, y: float, w: float, h: float,
          r: float, g: float, b: float, a: float = 1.0) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return Rect(id, x, y, w, h, r, g, b, a)


# NORMAL. Create a rectangle with antialiased rounded corners.
def FRectRounded(id: int, x: float, y: float, w: float, h: float,
                 radius: float, r: float, g: float, b: float,
                 a: float = 1.0) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectRounded(id, x, y, w, h, radius, r, g, b, a)


# NORMAL. Change a rectangle's corner radius; zero restores square corners.
def FRectCornerRadius(id: int, radius: float) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectCornerRadius(id, radius)


# NORMAL. Set an inset border and optionally disable the rectangle fill.
def FRectBorder(id: int, width: float, color=(0.0, 0.0, 0.0, 1.0),
                filled: bool = True) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    try:
        rgba, ncolors = _colors_groups([color])
        if ncolors != 1 or filled not in (False, True, 0, 1):
            return PBE_ERR_INVALID_ARG
        return RectBorder(id, float(width), *rgba, int(filled))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# NORMAL. Set 2.5D top-face extrusion for a rectangle (zero cost when height == 0).
def FRectExtrude(id: int, height: float, lean_x: float = 0.0,
                 shade_front: float = 0.62, shade_side: float = 0.45,
                 bevel: float = 0.35) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    try:
        return RectExtrude(
            id, _no_bool_float(height), _no_bool_float(lean_x),
            _no_bool_float(shade_front), _no_bool_float(shade_side),
            _no_bool_float(bevel),
        )
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# NORMAL. Move a rectangle.
def FRectMove(id: int, x: float | None = None,
              y: float | None = None) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    if x is not None and y is not None:      # percorso piu' frequente
        return RectMove(id, 0x03, x, y)
    mask = (RECT_MOVE_X if x is not None else 0) | (RECT_MOVE_Y if y is not None else 0)
    return RectMove(id, mask,
                    0.0 if x is None else x,
                    0.0 if y is None else y)


# NORMAL. Change a rectangle size.
def FRectSize(id: int, w: float | None = None,
              h: float | None = None) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    if w is not None and h is not None:
        return RectSize(id, 0x03, w, h)
    mask = (RECT_SIZE_W if w is not None else 0) | (RECT_SIZE_H if h is not None else 0)
    return RectSize(id, mask,
                    0.0 if w is None else w,
                    0.0 if h is None else h)


def FRectRotation(id: int, degrees: float) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    try:
        degrees = float(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return RectRotation(id, degrees)


def FRectZ(id: int, z: int) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    if isinstance(z, bool):
        return PBE_ERR_INVALID_ARG
    try:
        z = z.value if isinstance(z, _i) else _op.index(z)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if z < -2147483648 or z > 2147483647:
        return PBE_ERR_INVALID_ARG
    return RectZ(id, z)


# NORMAL. Change a rectangle color (accetta 4 float oppure una tupla RGB/RGBA).
def FRectColor(id: int, r: float | tuple | list | None = None,
               g: float | None = None, b: float | None = None,
               a: float | None = None) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    if isinstance(r, (tuple, list)) and g is None and b is None and a is None:
        from .PBE_COMMON import _rgba
        try:
            rgba = _rgba(r)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return RectColor(id, 0x0F, *rgba)
    if r is not None and g is not None and b is not None and a is not None:
        return RectColor(id, 0x0F, r, g, b, a)
    mask = (
        (RECT_COLOR_R if r is not None else 0) |
        (RECT_COLOR_G if g is not None else 0) |
        (RECT_COLOR_B if b is not None else 0) |
        (RECT_COLOR_A if a is not None else 0)
    )
    return RectColor(
        id, mask,
        0.0 if r is None else r,
        0.0 if g is None else g,
        0.0 if b is None else b,
        0.0 if a is None else a
    )


# NORMAL. Set rectangle transparency.
def FRectTransparency(id: int, alpha: float) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectTransparency(id, alpha)


# NORMAL. Animate rectangle transparency.
def FRectTransparencyTo(id: int, max_alpha: float, speed: float) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectTransparencyTo(id, max_alpha, speed)


# NORMAL. Move a rectangle toward another rectangle.
def FRectGoTo(id1: int, id2: int, mask: int, speed: float) -> int:
    id1 = _id_i32(id1)
    id2 = _id_i32(id2)
    if id1 is None or id2 is None:
        return PBE_ERR_INVALID_ARG
    return RectGoTo(id1, id2, mask, speed)


# NORMAL. Make a rectangle follow another rectangle.
def FRectFollow(id1: int, id2: int, mask: int, speed: float) -> int:
    id1 = _id_i32(id1)
    id2 = _id_i32(id2)
    if id1 is None or id2 is None:
        return PBE_ERR_INVALID_ARG
    return RectFollow(id1, id2, mask, speed)


# NORMAL. Stop a rectangle path movement.
def FRectPathStop(id: int) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectPathStop(id)


# NORMAL. Start random native movement.
def FRectRandomMove(id: int, mask: int, speed: float) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectRandomMove(id, mask, speed)


# NORMAL. Animate rectangle dimensions.
def FRectSizing(id: int, w: float | None = None,
                h: float | None = None) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    # w e h sono velocita' (unita'/secondo), +ingrandisce / -rimpicciolisce.
    if w is not None and h is not None:
        return RectSizing(id, 0x03, w, h)
    mask = (RECT_SIZE_W if w is not None else 0) | (RECT_SIZE_H if h is not None else 0)
    return RectSizing(id, mask,
                      0.0 if w is None else w,
                      0.0 if h is None else h)


# NORMAL. Stop rectangle resizing.
def FRectSizingStop(id: int, mask: int = 0x03) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectSizingStop(id, mask)


# NORMAL. Start native rectangle color cycling.
def FRectColoring(id: int, interval: float, colors) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    # colors: lista di (r, g, b) o (r, g, b, a). Per il percorso piu' veloce
    # usa PackColors una volta e chiama RectColoring direttamente.
    try:
        arr = PackColors(colors)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return RectColoring(id, interval, arr, len(arr) // 4)


# NORMAL. Stop rectangle color cycling.
def FRectColoringStop(id: int) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectColoringStop(id)


# NORMAL. Remove a rectangle.
def FRectRemove(id: int) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    result = RectRemove(id)
    if result == PBE_OK:
        _forget_collision_objects((id,))
        _forget_line_widget_targets(0, (id,))
    return result


# NORMAL. Start native rectangle movement.
def FRectMoving(id: int, mask: int, speed: float) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectMoving(id, mask, speed)


# NORMAL. Stop selected rectangle movement axes (come FTextStop).
def FRectStop(id: int, mask: int = RECT_MOVE_X | RECT_MOVE_Y) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectStop(id, mask)


# NORMAL. Query whether a rectangle exists (come FTextExists).
def FRectExists(id: int) -> bool:
    id = _id_i32(id)
    if id is None:
        return False
    return RectExists(id) != 0


# NORMAL. Hit-test one rectangle in client coordinates.
def FRectHitTest(id: int, x: int, y: int) -> bool:
    if any(isinstance(v, bool) for v in (id, x, y)):
        return False
    ident, px, py = _id_i32(id), _id_i32(x), _id_i32(y)
    if ident is None or px is None or py is None:
        return False
    return RectHitTest(ident, px, py) > 0


# NORMAL. Query world-space AABB (including rotation) for a rectangle.
def FRectBounds(id: int):
    ident = _id_i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG, 0.0, 0.0, 0.0, 0.0
    x, y, w, h = _f(), _f(), _f(), _f()
    rc = int(RectBounds(ident, _c.byref(x), _c.byref(y), _c.byref(w), _c.byref(h)))
    if rc != PBE_OK:
        return rc, 0.0, 0.0, 0.0, 0.0
    return rc, float(x.value), float(y.value), float(w.value), float(h.value)


# NORMAL. Scale a rectangle around its center.
def FRectScale(id: int, sx: float, sy: float | None = None) -> int:
    ident = _id_i32(id)
    if ident is None or isinstance(sx, bool) or isinstance(sy, bool):
        return PBE_ERR_INVALID_ARG
    try:
        nsx = float(sx)
        nsy = nsx if sy is None else float(sy)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return RectScale(ident, nsx, nsy)


# NORMAL. Stop native rectangle movement.
def FRectMovingStop(id: int, mask: int = RECT_MOVE_X | RECT_MOVE_Y) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectMovingStop(id, mask)


# =============================================================================
# API FUNZIONALE BATCH: ids = lista (o PackIds), valori = un gruppo (broadcast)
# oppure una lista di gruppi (riciclata se piu' corta di ids).
# Ritorno: elementi applicati (>= 0) o codice PBE_ERR_* (< 0).
# Per il percorso piu' veloce pre-impacchetta ids/valori con PackIds/PackFloats
# e chiama direttamente RectXxxBatch.
# =============================================================================
# NORMAL. Create rectangles in one native batch.
def FRectBatch(ids, xy, wh, colors) -> int:
    ids = PackIds(ids)
    pos = PackFloats(xy)
    if len(pos) != len(ids) * 2:
        return PBE_ERR_INVALID_ARG
    size, nwh = _groups(wh, 2)
    col, nc = _colors_groups(colors)
    return RectBatch(ids, len(ids), pos, size, nwh, col, nc)


# NORMAL. Create rounded rectangles in one native batch.
def FRectRoundedBatch(ids, xy, wh, radii, colors) -> int:
    ids = PackIds(ids)
    pos = PackFloats(xy)
    if len(pos) != len(ids) * 2:
        return PBE_ERR_INVALID_ARG
    size, nwh = _groups(wh, 2)
    radius, nr = _scalars(radii)
    col, nc = _colors_groups(colors)
    return RectRoundedBatch(
        ids, len(ids), pos, size, nwh, radius, nr, col, nc
    )


def _border_fill_groups(filled):
    if isinstance(filled, (bool, int)):
        raw = [filled]
    else:
        raw = list(filled)
    if not raw or any(value not in (False, True, 0, 1) for value in raw):
        raise ValueError("filled deve contenere solo bool/int 0 o 1")
    if isinstance(filled, _c.Array) and getattr(filled, "_type_", None) is _i:
        values = filled
    else:
        values = PackInts([int(value) for value in raw])
    return values, len(values)


# NORMAL. Apply cyclic border styles to arbitrary rectangle IDs.
def FRectBorderBatch(ids, widths, colors, filled=True) -> int:
    try:
        ids = PackIds(ids)
        width, nw = _scalars(widths)
        rgba, nc = _colors_groups(colors)
        fill, nf = _border_fill_groups(filled)
        return RectBorderBatch(ids, len(ids), width, nw, rgba, nc, fill, nf)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# NORMAL. Apply cyclic border styles to consecutive rectangle IDs.
def FRectBorderRange(first_id: int, count: int, widths, colors,
                     filled=True) -> int:
    try:
        valid = _range_values(first_id, count)
        if valid is None:
            return PBE_ERR_INVALID_ARG
        first_id, count = valid
        if count > 0x3FFFFFFF:
            return PBE_ERR_INVALID_ARG
        if count == 0:
            return 0
        width, nw = _scalars(widths)
        rgba, nc = _colors_groups(colors)
        fill, nf = _border_fill_groups(filled)
        return RectBorderRange(first_id, count, width, nw, rgba, nc, fill, nf)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# NORMAL. Apply cyclic 2.5D extrusion parameters to arbitrary rectangle IDs.
def FRectExtrudeBatch(ids, extrudes) -> int:
    try:
        ids = PackIds(ids)
        params, nparams = _extrude_groups(extrudes)
        return RectExtrudeBatch(ids, len(ids), params, nparams)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# NORMAL. Apply cyclic 2.5D extrusion parameters to consecutive rectangle IDs.
def FRectExtrudeRange(first_id: int, count: int, extrudes) -> int:
    try:
        valid = _range_values(first_id, count)
        if valid is None:
            return PBE_ERR_INVALID_ARG
        first_id, count = valid
        if count > 0x3FFFFFFF:
            return PBE_ERR_INVALID_ARG
        if count == 0:
            return 0
        params, nparams = _extrude_groups(extrudes)
        return RectExtrudeRange(first_id, count, params, nparams)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# NORMAL. Create a consecutive rectangle ID range.
def FRectBatchRange(first_id: int, count: int, xy, wh, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count > 0x3FFFFFFF:
        return PBE_ERR_INVALID_ARG
    if count == 0:
        return 0
    pos = PackFloats(xy)
    size, nwh = _groups(wh, 2)
    col, nc = _colors_groups(colors)
    if len(pos) != count * 2:
        return PBE_ERR_INVALID_ARG
    return RectBatchRange(first_id, count, pos, size, nwh, col, nc)


# NORMAL. Create a dense rectangle range from separate X and Y buffers.
def FRectBatchRangeXYFast(first_id: int, count: int, x, y, size, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count > 0x3FFFFFFF:
        return PBE_ERR_INVALID_ARG
    if count == 0:
        return 0
    xbuf, _xowner, nx = _borrow_float_buffer(x)
    ybuf, _yowner, ny = _borrow_float_buffer(y)
    if nx != count or ny != count:
        return PBE_ERR_INVALID_ARG
    wh, nwh = _groups(size, 2)
    if nwh != 1:
        return PBE_ERR_INVALID_ARG
    col, nc = _colors_groups(colors)
    return RectBatchRangeXYFast(first_id, count, xbuf, ybuf,
                                float(wh[0]), float(wh[1]), col, nc)


# NORMAL. Remove rectangles in one native batch.
def FRectRemoveBatch(ids) -> int:
    ids = PackIds(ids)
    if not len(ids):
        return 0
    if not _collider_callbacks and not _window_collider_callbacks and not _has_line_widget_callbacks():
        return RectRemoveBatch(ids, len(ids))
    existed = (_c.c_uint8 * len(ids))()
    found = RectExistsBatch(ids, len(ids), existed)
    if found < 0:
        return found
    result = RectRemoveBatch(ids, len(ids))
    if result > 0:
        removed = [int(ids[i]) for i in range(len(ids)) if existed[i]]
        _forget_collision_objects(removed)
        _forget_line_widget_targets(0, removed)
    return result


# NORMAL. Query rectangle existence in one native batch.
def FRectExistsBatch(ids) -> list[bool] | int:
    ids = PackIds(ids)
    out = (_c.c_uint8 * len(ids))()
    rc = RectExistsBatch(ids, len(ids), out)
    return [bool(v) for v in out] if rc >= 0 else rc


# NORMAL. Move rectangles in one native batch.
def FRectMoveBatch(ids, xy, mask: int = 0x03) -> int:
    ids = PackIds(ids)
    arr, n = _groups(xy, 2)
    return RectMoveBatch(ids, len(ids), mask, arr, n)


# NORMAL. Resize rectangles in one native batch.
def FRectSizeBatch(ids, wh, mask: int = 0x03) -> int:
    ids = PackIds(ids)
    arr, n = _groups(wh, 2)
    return RectSizeBatch(ids, len(ids), mask, arr, n)


# NORMAL. Scale rectangles around their centers in one native batch.
def FRectScaleBatch(ids, sxy) -> int:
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
    return RectScaleBatch(ids, len(ids), arr, n)


def FRectRotationBatch(ids, degrees) -> int:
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
    return RectRotationBatch(ids, len(ids), values, n)


def FRectZBatch(ids, z_values) -> int:
    ids = PackIds(ids)
    if not ids:
        return 0
    if isinstance(z_values, bool):
        return PBE_ERR_INVALID_ARG
    try:
        if isinstance(z_values, _i):
            values = (_i * 1)(z_values.value)
        else:
            try:
                iv = _op.index(z_values)
            except TypeError:
                values = PackIds(z_values)
            else:
                if not (-0x80000000 <= iv <= 0x7FFFFFFF):
                    return PBE_ERR_INVALID_ARG
                values = (_i * 1)(iv)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not len(values):
        return PBE_ERR_INVALID_ARG
    return RectZBatch(ids, len(ids), values, len(values))


# NORMAL. Change rectangle colors in one native batch.
def FRectColorBatch(ids, colors, mask: int = 0x0F) -> int:
    ids = PackIds(ids)
    arr, n = _colors_groups(colors)
    return RectColorBatch(ids, len(ids), mask, arr, n)


# NORMAL. Update complete rectangle records in one native batch.
def FRectDataBatch(ids, data, mask: int = RECT_DATA_ALL, trusted: bool = False) -> int:
    ids = PackIds(ids)
    values = data if isinstance(data, _c.Array) else PackFloats(data)
    if len(values) != len(ids) * 8:
        return PBE_ERR_INVALID_ARG
    return RectDataBatch(ids, len(ids), mask | (PBE_DATA_TRUSTED if trusted else 0), values)


# NORMAL. Update a consecutive rectangle range.
def FRectDataBatchRange(first_id: int, data, mask: int = RECT_DATA_ALL,
                        trusted: bool = False) -> int:
    values = data if isinstance(data, _c.Array) else PackFloats(data)
    if len(values) % 8:
        return PBE_ERR_INVALID_ARG
    valid = _range_values(first_id, len(values) // 8)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    return RectDataBatchRange(valid[0], valid[1],
                              mask | (PBE_DATA_TRUSTED if trusted else 0), values)


# INTERNAL. Prepare SoA arguments for a convenience wrapper.
def _rect_range_soa_args(count: int, mask: int, xy, wh, colors):
    if mask & ~RECT_DATA_ALL or not mask:
        return None
    if mask & RECT_DATA_POSITION:
        if xy is None:
            return None
        xy_arr, nxy = _groups(xy, 2)
    else:
        xy_arr, nxy = None, 0
    if mask & RECT_DATA_SIZE:
        if wh is None:
            return None
        wh_arr, nwh = _groups(wh, 2)
    else:
        wh_arr, nwh = None, 0
    if mask & RECT_DATA_COLOR:
        if colors is None:
            return None
        rgba_arr, nrgba = _colors_groups(colors)
    else:
        rgba_arr, nrgba = None, 0
    if ((mask & RECT_DATA_POSITION and nxy == 0) or
            (mask & RECT_DATA_SIZE and nwh == 0) or
            (mask & RECT_DATA_COLOR and nrgba == 0)):
        return None
    return xy_arr, nxy, wh_arr, nwh, rgba_arr, nrgba


# NORMAL. Update a consecutive rectangle range from SoA buffers.
def FRectDataBatchRangeSoA(first_id: int, count: int, xy=None, wh=None,
                           colors=None, mask: int = RECT_DATA_ALL,
                           trusted: bool = False) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    args = _rect_range_soa_args(count, mask, xy, wh, colors)
    if args is None:
        return PBE_ERR_INVALID_ARG
    return RectDataBatchRangeSoA(first_id, count,
                                 int(mask) | (PBE_DATA_TRUSTED if trusted else 0), *args)


# NORMAL. Update dense rectangle positions from separate X and Y buffers.
def FRectDataBatchRangeXYFast(first_id: int, count: int, x, y, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    xbuf, _xowner, nx = _borrow_float_buffer(x)
    ybuf, _yowner, ny = _borrow_float_buffer(y)
    colors_buf, _color_owner, color_values = _borrow_float_buffer(colors)
    ncolors = color_values // 4
    if nx != count or ny != count or color_values % 4 or not ncolors:
        return PBE_ERR_INVALID_ARG
    return RectDataBatchRangeXYFast(
        first_id, count, xbuf, ybuf, colors_buf, ncolors)


# NORMAL. Submit a dense zero-copy rectangle palette path.
def FRectPaletteBatchRangeXYFast(first_id: int, count: int, x, y, colors) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0

    xbuf, xowner, nx = _borrow_float_buffer(x)
    ybuf, yowner, ny = _borrow_float_buffer(y)
    colors_buf, _color_owner, ncolor_values = _borrow_float_buffer(colors)
    ncolors = ncolor_values // 4
    if (nx != count or ny != count or ncolor_values % 4 or not ncolors):
        return PBE_ERR_INVALID_ARG

    global _borrow_refs
    # ctypes.WinDLL rilascia il GIL durante la chiamata: serializza insieme
    # aggiornamento del puntatore C e sostituzione dei proprietari Python.
    with _borrow_ref_lock:
        applied = RectPaletteBatchRangeXYFast(
            first_id, count, xbuf, ybuf, colors_buf, ncolors)
        if applied >= 0:
            _borrow_refs = (xowner, yowner)
        return applied


# NORMAL. Query whether the zero-copy GPU palette lane is currently active.
def FRectPaletteIsActive() -> bool:
    return RectPaletteIsActive() != 0

def _rect_u32_buffer(values):
    """Buffer uint32 del chiamante: NumPy contiguo uint32 o c_uint32[] passano per puntatore."""
    dtype = getattr(values, "dtype", None)
    flags = getattr(values, "flags", None)
    cinfo = getattr(values, "ctypes", None)
    if (dtype is not None and getattr(dtype, "kind", None) == "u" and
            getattr(dtype, "itemsize", 0) == 4 and getattr(dtype, "isnative", True) and
            flags is not None and bool(getattr(flags, "c_contiguous", False)) and
            cinfo is not None):
        return cinfo.data_as(_c.POINTER(_u)), values, int(values.size)
    if isinstance(values, _c.Array) and getattr(values, "_type_", None) is _u:
        return values, values, len(values)
    if hasattr(values, "reshape") and hasattr(values, "tolist"):
        values = values.reshape(-1).tolist()
    converted = (_u * len(values))(*values)
    return converted, converted, len(converted)


# MAX-lane wrapper. Dense scene, full per-Rect colors (RGBA8, R in the low byte).
# X, Y and RGBA8 stay owned by the caller; ordinary buffers are copied once
# into the frame upload buffer (no intermediate scene copy). When the pointers
# come from Dx12AcquireRectUpload, the data is already in the mapped GPU stream
# and the renderer skips that copy. Do not write them during FDx12Draw.
def FRectBorrowRangeXYC(first_id: int, count: int, x, y, rgba8) -> int:
    valid = _range_values(first_id, count)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    first_id, count = valid
    if count == 0:
        return 0
    xbuf, xowner, nx = _borrow_float_buffer(x)
    ybuf, yowner, ny = _borrow_float_buffer(y)
    cbuf, cowner, nc = _rect_u32_buffer(rgba8)
    if nx != count or ny != count or nc != count:
        return PBE_ERR_INVALID_ARG
    global _borrow_refs
    with _borrow_ref_lock:
        applied = RectBorrowRangeXYC(first_id, count, xbuf, ybuf, cbuf)
        if applied >= 0:
            _borrow_refs = (xowner, yowner, cowner)
        return applied


# NORMAL. Set transparency for a rectangle group.
def FRectTransparencyBatch(ids, alphas) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(alphas)
    return RectTransparencyBatch(ids, len(ids), arr, n)


# NORMAL. Animate transparency for a rectangle group.
def FRectTransparencyToBatch(ids, max_alpha_speed) -> int:
    ids = PackIds(ids)
    arr, n = _groups(max_alpha_speed, 2)
    return RectTransparencyToBatch(ids, len(ids), arr, n)


# NORMAL. Move a rectangle group.
def FRectMovingBatch(ids, mask: int, speeds) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(speeds)
    return RectMovingBatch(ids, len(ids), mask, arr, n)


# NORMAL. Stop selected movement axes for a rectangle group.
def FRectStopBatch(ids, mask: int = RECT_MOVE_X | RECT_MOVE_Y) -> int:
    ids = PackIds(ids)
    return RectStopBatch(ids, len(ids), mask)


# NORMAL. Stop all movement for a rectangle group.
def FRectMovingStopBatch(ids, mask: int = RECT_MOVE_X | RECT_MOVE_Y) -> int:
    ids = PackIds(ids)
    return RectMovingStopBatch(ids, len(ids), mask)


# NORMAL. Move a rectangle group toward target rectangles.
def FRectGoToBatch(ids, targets, mask: int, speeds) -> int:
    ids = PackIds(ids)
    tg = PackIds(targets if isinstance(targets, (list, tuple, _c.Array)) else [targets])
    arr, n = _scalars(speeds)
    return RectGoToBatch(ids, len(ids), tg, len(tg), mask, arr, n)


# NORMAL. Make a rectangle group follow target rectangles.
def FRectFollowBatch(ids, targets, mask: int, speeds) -> int:
    ids = PackIds(ids)
    tg = PackIds(targets if isinstance(targets, (list, tuple, _c.Array)) else [targets])
    arr, n = _scalars(speeds)
    return RectFollowBatch(ids, len(ids), tg, len(tg), mask, arr, n)


# NORMAL. Stop path movement for a rectangle group.
def FRectPathStopBatch(ids) -> int:
    ids = PackIds(ids)
    return RectPathStopBatch(ids, len(ids))


# NORMAL. Start random movement for a rectangle group.
def FRectRandomMoveBatch(ids, mask: int, speeds) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(speeds)
    return RectRandomMoveBatch(ids, len(ids), mask, arr, n)


# NORMAL. Resize a rectangle group over time.
def FRectSizingBatch(ids, swsh, mask: int = 0x03) -> int:
    ids = PackIds(ids)
    arr, n = _groups(swsh, 2)
    return RectSizingBatch(ids, len(ids), mask, arr, n)


# NORMAL. Stop resizing for a rectangle group.
def FRectSizingStopBatch(ids, mask: int = 0x03) -> int:
    ids = PackIds(ids)
    return RectSizingStopBatch(ids, len(ids), mask)


# NORMAL. Start color cycling for a rectangle group.
def FRectColoringBatch(ids, interval, colors, stagger: bool = False) -> int:
    ids = PackIds(ids)
    iv, niv = _scalars(interval)
    col, nc = _colors_groups(colors)
    return RectColoringBatch(ids, len(ids), iv, niv, col, nc,
                             PBE_BATCH_STAGGER if stagger else 0)


# NORMAL. Stop color cycling for a rectangle group.
def FRectColoringStopBatch(ids) -> int:
    ids = PackIds(ids)
    return RectColoringStopBatch(ids, len(ids))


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


# NORMAL. Hit-test a rectangle group in one native batch.
def FRectHitTestBatch(ids, x, y=None) -> list[bool] | int:
    ids = PackIds(ids)
    if not len(ids):
        return []
    try:
        pts = _pack_hit_points(x, y)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if pts is None:
        return PBE_ERR_INVALID_ARG
    out = (_c.c_uint8 * len(ids))()
    rc = RectHitTestBatch(ids, len(ids), pts, len(pts) // 2, out)
    return [bool(v) for v in out] if rc >= 0 else rc


# NORMAL. Hide an object: it stays alive with motion and collisions (come FSpriteHide).
def FRectHide(id: int) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectHide(id)


# NORMAL. Show a hidden object (come FSpriteShow).
def FRectShow(id: int) -> int:
    id = _id_i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return RectShow(id)


from .PBE_COMMON import (PBE_MATERIAL_LIT, PBE_MATERIAL_UNLIT,
                         PBE_SPACE_WORLD, PBE_SPACE_HUD,
                         install_material_api as _install_material_api,
                         install_space_api as _install_space_api)
_install_material_api(_d, "Rect", globals())
_install_space_api(_d, "Rect", globals())

# Collisioni: stessa implementazione di Text, Sprite e GIF (PBE_COMMON).
from .PBE_COMMON import install_collider_api as _install_collider_api  # noqa: E402
_install_collider_api(_d, "Rect", globals())
RECT_COLLISION_CALLBACK = PBE_COLLISION_CALLBACK
RECT_WINDOW_CALLBACK = PBE_WINDOW_CALLBACK

# Hide/Show di gruppo: una sola chiamata nativa (stessa API per Rect, Text, Sprite e GIF).
from .PBE_COMMON import install_visibility_api as _install_visibility_api  # noqa: E402
_install_visibility_api(_d, "Rect", globals())

# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_RECT_LIMIT_SLOTS = 0
PBE_RECT_LIMIT_COLLIDERS = 1
PBE_RECT_LIMIT_PALETTE = 2

RectSetLimit = _d.RectSetLimit
RectSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
RectSetLimit.restype = _c.c_int32

RectGetLimit = _d.RectGetLimit
RectGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
RectGetLimit.restype = _c.c_int32

RectReserve = _d.RectReserve
RectReserve.argtypes = (_c.c_uint32, _c.c_uint32, _c.c_uint32)
RectReserve.restype = _c.c_int32

RectMemoryStats = _d.RectMemoryStats
RectMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
RectMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FRectSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(RectSetLimit(k, v))


def FRectGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(RectGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FRectReserve(slots: int = 0, colliders: int = 0, palette_colors: int = 0) -> int:
    s, c, p = _mem_u64(slots), _mem_u64(colliders), _mem_u64(palette_colors)
    if s is None or c is None or p is None or s > 0xFFFFFFFF or c > 0xFFFFFFFF or p > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(RectReserve(s, c, p))


def FRectMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    RectMemoryStats(out)
    return _mem_stats_dict(out)


from .PBE_COMMON import install_scene_extras_api as _install_scene_extras_api  # noqa: E402
_install_scene_extras_api(_d, "Rect", globals())

# >>> PBE_STATIC_EXPORTS_START
from typing import TYPE_CHECKING as _TYPE_CHECKING, Any as _Any
if _TYPE_CHECKING:
    Any = _Any
    def FRectCollider(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FRectColliderBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FRectColliderStatic(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FRectColliderStaticBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FRectColliderStop(id: Any, collider_id: Any) -> Any: ...
    def FRectColliderStopBatch(ids: Any, collider_ids: Any) -> Any: ...
    def FRectHideBatch(ids: Any) -> Any: ...
    def FRectMaterial(id: Any, value: Any) -> Any: ...
    def FRectMaterialBatch(ids: Any, values: Any) -> Any: ...
    def FRectMaterialRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FRectShowBatch(ids: Any) -> Any: ...
    def FRectSpace(id: Any, value: Any) -> Any: ...
    def FRectSpaceBatch(ids: Any, values: Any) -> Any: ...
    def FRectSpaceRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FRectWindowCollider(id: Any, window: Any, callback: Any) -> Any: ...
    def FRectWindowColliderBatch(ids: Any, window: Any, callback: Any) -> Any: ...
    def FRectWindowColliderStop(id: Any) -> Any: ...
    def FRectWindowColliderStopBatch(ids: Any) -> Any: ...
    def FRectWindowEdgeContact(id: Any) -> Any: ...
    def FRectWindowEdgeContactBatch(ids: Any) -> Any: ...
    def FRectWindowOutOfBounds(id: Any) -> Any: ...
    def FRectWindowOutOfBoundsBatch(ids: Any) -> Any: ...
    def RectBorrowRangeXYC(first_id: int, count: int, x_arr: Any, y_arr: Any, rgba8_colors: Any) -> int: ...
    def RectCollider(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def RectColliderBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def RectColliderStatic(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def RectColliderStaticBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def RectColliderStop(id: int, collider_id: int) -> int: ...
    def RectColliderStopBatch(ids: Any, collider_ids: Any, count: int) -> int: ...
    def RectHideBatch(ids: Any, count: int) -> int: ...
    def RectMaterial(id: int, value: int) -> int: ...
    def RectMaterialBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def RectMaterialRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def RectShowBatch(ids: Any, count: int) -> int: ...
    def RectSpace(id: int, value: int) -> int: ...
    def RectSpaceBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def RectSpaceRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def RectWindowCollider(id: int, hwnd: Any, cb_ptr: Any) -> int: ...
    def RectWindowColliderBatch(ids: Any, count: int, hwnd: Any, cb_ptr: Any, out_mask: Any) -> int: ...
    def RectWindowColliderStop(id: int) -> int: ...
    def RectWindowColliderStopBatch(ids: Any, count: int) -> int: ...
    def RectWindowEdgeContact(id: int) -> int: ...
    def RectWindowEdgeContactBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def RectWindowOutOfBounds(id: int) -> int: ...
    def RectWindowOutOfBoundsBatch(ids: Any, count: int, out_flags: Any) -> int: ...
# <<< PBE_STATIC_EXPORTS_END
