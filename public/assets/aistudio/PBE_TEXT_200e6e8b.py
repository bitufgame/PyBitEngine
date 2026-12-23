import ctypes as _c
from operator import index as _index
import os as _os

# La DLL Text e' indipendente da Rect e da DX12 (che dipende da entrambe):
# lo e' anche questo modulo. Codici d'errore e helper di pack sono in PBE_COMMON.
from .PBE_COMMON import (  # noqa: F401
    PBE_OK, PBE_ERR_NOT_INITIALIZED, PBE_ERR_DUPLICATE_ID, PBE_ERR_NOT_FOUND,
    PBE_ERR_OUT_OF_MEMORY, PBE_ERR_INVALID_ARG, PBE_ERR_TIMER, PackColors,
    PackIds, PackFloats, PackInts, PBE_BATCH_STAGGER,
    PBE_DATA_POSITION, PBE_DATA_SIZE, PBE_DATA_COLOR, PBE_DATA_ALL, PBE_DATA_TRUSTED,
    _groups, _colors_groups, _scalars, _range_values,
    _has_line_widget_callbacks, _forget_line_widget_targets,
)

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_text.dll"
    )
)

_f = _c.c_float
_i = _c.c_int32
_u = _c.c_uint32
_w = _c.c_wchar_p      # UTF-16 su Windows: str Python passata cosi' com'e'

# Record dati (TextDataBatch*): stessi valori di Rect (RECT_DATA_*).
TEXT_DATA_POSITION = PBE_DATA_POSITION
TEXT_DATA_SIZE = PBE_DATA_SIZE
TEXT_DATA_COLOR = PBE_DATA_COLOR
TEXT_DATA_ALL = PBE_DATA_ALL

# -----------------------------------------------------------------------------
# Prototipi C: definiscono l'ABI della DLL. La DLL esegue tutti i controlli.
# -----------------------------------------------------------------------------
# Text(id, x, y, testo, font, dimensione, r, g, b, a)
_d.Text.restype = _i
_d.Text.argtypes = (_i, _f, _f, _w, _w, _f, _f, _f, _f, _f)

_d.TextRemove.restype = _i
_d.TextRemove.argtypes = (_i,)
_d.TextHide.restype = _i
_d.TextHide.argtypes = (_i,)
_d.TextShow.restype = _i
_d.TextShow.argtypes = (_i,)

_d.TextExists.restype = _i
_d.TextExists.argtypes = (_i,)

_d.TextHitTest.restype = _i
_d.TextHitTest.argtypes = (_i, _i, _i)

_d.TextBounds.restype = _i
_d.TextBounds.argtypes = (_i, _c.POINTER(_f), _c.POINTER(_f), _c.POINTER(_f), _c.POINTER(_f))

_d.TextContent.restype = _i
_d.TextContent.argtypes = (_i, _w)

_d.TextMove.restype = _i
_d.TextMove.argtypes = (_i, _u, _f, _f)

_d.TextColor.restype = _i
_d.TextColor.argtypes = (_i, _u, _f, _f, _f, _f)

_d.TextTransparency.restype = _i
_d.TextTransparency.argtypes = (_i, _f)

_d.TextTransparencyTo.restype = _i
_d.TextTransparencyTo.argtypes = (_i, _f, _f)

_d.TextMoving.restype = _i
_d.TextMoving.argtypes = (_i, _u, _f)

_d.TextStop.restype = _i
_d.TextStop.argtypes = (_i, _u)

_d.TextMovingStop.restype = _i
_d.TextMovingStop.argtypes = (_i, _u)

_d.TextGoTo.restype = _i
_d.TextGoTo.argtypes = (_i, _i, _u, _f)

_d.TextFollow.restype = _i
_d.TextFollow.argtypes = (_i, _i, _u, _f)

_d.TextPathStop.restype = _i
_d.TextPathStop.argtypes = (_i,)

_d.TextRandomMove.restype = _i
_d.TextRandomMove.argtypes = (_i, _u, _f)

# Dimensione del font in pixel: nessuna maschera, il testo ha una sola misura.
_d.TextSize.restype = _i
_d.TextSize.argtypes = (_i, _f)

_d.TextScale.restype = _i
_d.TextScale.argtypes = (_i, _f)

_d.TextRotation.restype = _i
_d.TextRotation.argtypes = (_i, _f)

_d.TextZ.restype = _i
_d.TextZ.argtypes = (_i, _i)

# Velocita' di ridimensionamento (pixel di font al secondo, + cresce / - cala).
_d.TextSizing.restype = _i
_d.TextSizing.argtypes = (_i, _f)

_d.TextSizingStop.restype = _i
_d.TextSizingStop.argtypes = (_i,)

# Cambio colore ciclico: interval secondi, array piatto RGBA (4 float per
# colore), numero di colori. La DLL copia l'array.
_d.TextColoring.restype = _i
_d.TextColoring.argtypes = (_i, _f, _c.POINTER(_f), _u)

_d.TextColoringStop.restype = _i
_d.TextColoringStop.argtypes = (_i,)

# Sequenze native: la DLL copia i dati durante la configurazione.
_d.TextCounter.restype = _i
_d.TextCounter.argtypes = (_i, _w, _c.c_int64)
_d.TextCounterAdd.restype = _i
_d.TextCounterAdd.argtypes = (_i, _c.c_int64)


# -----------------------------------------------------------------------------
# BATCH: una chiamata, un lock, una notifica per un intero gruppo di testi.
# ids = array int32; i valori sono array piatti riciclati: l'elemento i usa il
# gruppo (i % nvalori). Ritorno >= 0 = elementi applicati, < 0 = PBE_ERR_*.
# Vedi Cfiles/pbe_text_batch.inc per il contratto completo.
# -----------------------------------------------------------------------------
_pi = _c.POINTER(_i)
_pf = _c.POINTER(_f)
_pw = _c.POINTER(_w)
_p64 = _c.POINTER(_c.c_int64)
_pu8 = _c.POINTER(_c.c_uint8)

_TEXT_BATCH_ABI = {
    "TextBatch": (_pi, _u, _pf, _pw, _u, _pw, _u, _pf, _u, _pf, _u),
    "TextBatchRange": (_i, _u, _pf, _pw, _u, _pw, _u, _pf, _u, _pf, _u),
    "TextDataBatch": (_pi, _u, _u, _pf),
    "TextDataBatchRange": (_i, _u, _u, _pf),
    "TextDataBatchRangeSoA": (_i, _u, _u, _pf, _u, _pf, _u, _pf, _u),
    "TextDataBatchRangeXYFast": (_i, _u, _pf, _pf, _pf, _u),
    "TextRemoveBatch": (_pi, _u),
    "TextExistsBatch": (_pi, _u, _pu8),
    "TextHitTestBatch": (_pi, _u, _pi, _u, _pu8),
    "TextContentBatch": (_pi, _u, _pw, _u),
    "TextMoveBatch": (_pi, _u, _u, _pf, _u),
    "TextColorBatch": (_pi, _u, _u, _pf, _u),
    "TextSizeBatch": (_pi, _u, _pf, _u),
    "TextScaleBatch": (_pi, _u, _pf, _u),
    "TextRotationBatch": (_pi, _u, _pf, _u),
    "TextZBatch": (_pi, _u, _pi, _u),
    "TextTransparencyBatch": (_pi, _u, _pf, _u),
    "TextTransparencyToBatch": (_pi, _u, _pf, _u),
    "TextMovingBatch": (_pi, _u, _u, _pf, _u),
    "TextStopBatch": (_pi, _u, _u),
    "TextMovingStopBatch": (_pi, _u, _u),
    "TextGoToBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "TextFollowBatch": (_pi, _u, _pi, _u, _u, _pf, _u),
    "TextPathStopBatch": (_pi, _u),
    "TextRandomMoveBatch": (_pi, _u, _u, _pf, _u),
    "TextSizingBatch": (_pi, _u, _pf, _u),
    "TextSizingStopBatch": (_pi, _u),
    "TextColoringBatch": (_pi, _u, _pf, _u, _pf, _u, _u),
    "TextColoringStopBatch": (_pi, _u),
    "TextCounterBatch": (_pi, _u, _pw, _u, _p64, _u),
    "TextCounterAddBatch": (_pi, _u, _p64, _u),
}
for _name, _args in _TEXT_BATCH_ABI.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args

# -----------------------------------------------------------------------------
# MAX API — direct DLL pointers. No Python wrapper or per-item work.
# -----------------------------------------------------------------------------
# API DIRETTA: puntatori ctypes originali, nessun wrapper Python.
# Vanno chiamate DOPO Dx12Init e prima di Dx12Free.
# -----------------------------------------------------------------------------
# PYTHON POINTER. Create a text.
Text = _d.Text
# PYTHON POINTER. Call TextRemove directly in the DLL.
TextRemove = _d.TextRemove
# PYTHON POINTER. Hide an object, keeping it alive (come SpriteHide).
TextHide = _d.TextHide
# PYTHON POINTER. Show a hidden object (come SpriteShow).
TextShow = _d.TextShow
# PYTHON POINTER. Call TextExists directly in the DLL.
TextExists = _d.TextExists
# PYTHON POINTER. Hit-test a text object's glyph bounds.
TextHitTest = _d.TextHitTest
TextBounds = _d.TextBounds
# PYTHON POINTER. Call TextContent directly in the DLL.
TextContent = _d.TextContent
# PYTHON POINTER. Call TextMove directly in the DLL.
TextMove = _d.TextMove
# PYTHON POINTER. Call TextColor directly in the DLL.
TextColor = _d.TextColor
# PYTHON POINTER. Call TextTransparency directly in the DLL.
TextTransparency = _d.TextTransparency
# PYTHON POINTER. Call TextTransparencyTo directly in the DLL.
TextTransparencyTo = _d.TextTransparencyTo
# PYTHON POINTER. Call TextMoving directly in the DLL.
TextMoving = _d.TextMoving
# PYTHON POINTER. Call TextStop directly in the DLL.
TextStop = _d.TextStop
# PYTHON POINTER. Call TextMovingStop directly in the DLL.
TextMovingStop = _d.TextMovingStop
# PYTHON POINTER. Call TextGoTo directly in the DLL.
TextGoTo = _d.TextGoTo
# PYTHON POINTER. Call TextFollow directly in the DLL.
TextFollow = _d.TextFollow
# PYTHON POINTER. Call TextPathStop directly in the DLL.
TextPathStop = _d.TextPathStop
# PYTHON POINTER. Call TextRandomMove directly in the DLL.
TextRandomMove = _d.TextRandomMove
# PYTHON POINTER. Call TextSize directly in the DLL.
TextSize = _d.TextSize
TextScale = _d.TextScale
TextRotation = _d.TextRotation
TextZ = _d.TextZ
# PYTHON POINTER. Call TextSizing directly in the DLL.
TextSizing = _d.TextSizing
# PYTHON POINTER. Call TextSizingStop directly in the DLL.
TextSizingStop = _d.TextSizingStop
# PYTHON POINTER. Call TextColoring directly in the DLL.
TextColoring = _d.TextColoring
# PYTHON POINTER. Call TextColoringStop directly in the DLL.
TextColoringStop = _d.TextColoringStop
# PYTHON POINTER. Create a native text counter.
TextCounter = _d.TextCounter
# PYTHON POINTER. Increment a native text counter.
TextCounterAdd = _d.TextCounterAdd

# --- API DIRETTA batch (stessi puntatori ctypes, nessun wrapper Python) ---
# PYTHON POINTER. Create a text group.
TextBatch = _d.TextBatch
# PYTHON POINTER. Create a consecutive-ID text group (no ID array).
TextBatchRange = _d.TextBatchRange
# PYTHON POINTER. Update full text records for an ID group.
TextDataBatch = _d.TextDataBatch
# PYTHON POINTER. Update full text records for a consecutive-ID range.
TextDataBatchRange = _d.TextDataBatchRange
# PYTHON POINTER. Update a consecutive-ID text range from SoA buffers.
TextDataBatchRangeSoA = _d.TextDataBatchRangeSoA
# PYTHON POINTER. Dense XY+palette lane (come Rect/Sprite DataBatchRangeXYFast).
TextDataBatchRangeXYFast = _d.TextDataBatchRangeXYFast
# PYTHON POINTER. Call TextRemoveBatch directly in the DLL.
TextRemoveBatch = _d.TextRemoveBatch
# PYTHON POINTER. Call TextExistsBatch directly in the DLL.
TextExistsBatch = _d.TextExistsBatch
# PYTHON POINTER. Hit-test glyph bounds for a text group.
TextHitTestBatch = _d.TextHitTestBatch
# PYTHON POINTER. Call TextContentBatch directly in the DLL.
TextContentBatch = _d.TextContentBatch
# PYTHON POINTER. Call TextMoveBatch directly in the DLL.
TextMoveBatch = _d.TextMoveBatch
# PYTHON POINTER. Call TextColorBatch directly in the DLL.
TextColorBatch = _d.TextColorBatch
# PYTHON POINTER. Call TextSizeBatch directly in the DLL.
TextSizeBatch = _d.TextSizeBatch
TextScaleBatch = _d.TextScaleBatch
TextRotationBatch = _d.TextRotationBatch
TextZBatch = _d.TextZBatch
# PYTHON POINTER. Call TextTransparencyBatch directly in the DLL.
TextTransparencyBatch = _d.TextTransparencyBatch
# PYTHON POINTER. Call TextTransparencyToBatch directly in the DLL.
TextTransparencyToBatch = _d.TextTransparencyToBatch
# PYTHON POINTER. Call TextMovingBatch directly in the DLL.
TextMovingBatch = _d.TextMovingBatch
# PYTHON POINTER. Call TextStopBatch directly in the DLL.
TextStopBatch = _d.TextStopBatch
# PYTHON POINTER. Call TextMovingStopBatch directly in the DLL.
TextMovingStopBatch = _d.TextMovingStopBatch
# PYTHON POINTER. Call TextGoToBatch directly in the DLL.
TextGoToBatch = _d.TextGoToBatch
# PYTHON POINTER. Call TextFollowBatch directly in the DLL.
TextFollowBatch = _d.TextFollowBatch
# PYTHON POINTER. Call TextPathStopBatch directly in the DLL.
TextPathStopBatch = _d.TextPathStopBatch
# PYTHON POINTER. Call TextRandomMoveBatch directly in the DLL.
TextRandomMoveBatch = _d.TextRandomMoveBatch
# PYTHON POINTER. Call TextSizingBatch directly in the DLL.
TextSizingBatch = _d.TextSizingBatch
# PYTHON POINTER. Call TextSizingStopBatch directly in the DLL.
TextSizingStopBatch = _d.TextSizingStopBatch
# PYTHON POINTER. Call TextColoringBatch directly in the DLL.
TextColoringBatch = _d.TextColoringBatch
# PYTHON POINTER. Call TextColoringStopBatch directly in the DLL.
TextColoringStopBatch = _d.TextColoringStopBatch
# PYTHON POINTER. Call TextCounterBatch directly in the DLL.
TextCounterBatch = _d.TextCounterBatch
# PYTHON POINTER. Call TextCounterAddBatch directly in the DLL.
TextCounterAddBatch = _d.TextCounterAddBatch

TEXT_ID = _i

# Bitmask ABI (stessi valori di Rect). Per GoTo/Follow/RandomMove:
# X|Y = movimento libero anche diagonale.
# X_ONLY|Y_ONLY = entrambi gli assi, ma uno per volta (percorso a zig-zag).
TEXT_MOVE_X = 0x01
TEXT_MOVE_Y = 0x02
TEXT_MOVE_X_ONLY = 0x04
TEXT_MOVE_Y_ONLY = 0x08
TEXT_COLOR_R = 0x01
TEXT_COLOR_G = 0x02
TEXT_COLOR_B = 0x04
TEXT_COLOR_A = 0x08

# -----------------------------------------------------------------------------
# NORMAL API — one direct command per operation; the DLL owns the work.
# -----------------------------------------------------------------------------
# API FUNZIONALE: wrapper F* opzionali.
# Eseguono le conversioni necessarie alla sintassi Python (es. None -> bitmask)
# e validano che gli argomenti interi int32 rientrino nell'intervallo ABI.
# -----------------------------------------------------------------------------
def _i32(value):
    if isinstance(value, bool):
        return None
    try:
        iv = _index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if iv < -2147483648 or iv > 2147483647:
        return None
    return iv


# NORMAL. Create a text object.
def FText(id: int, x: float, y: float, text: str, font: str, size: float,
          r: float, g: float, b: float, a: float = 1.0) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return Text(id, x, y, text, font, size, r, g, b, a)


# NORMAL. Remove a text object and release Python collision callback references.
def FTextRemove(id: int) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    result = TextRemove(id)
    if result == PBE_OK:
        _forget_collision_objects((id,))
        _forget_line_widget_targets(1, (id,))
    return result


# NORMAL. Query whether a text object exists.
def FTextExists(id: int) -> bool:
    id = _i32(id)
    return False if id is None else TextExists(id) != 0


# NORMAL. Hit-test the rendered glyph bounds of a text object.
def FTextHitTest(id: int, x: int, y: int) -> bool:
    ident, px, py = _i32(id), _i32(x), _i32(y)
    if ident is None or px is None or py is None:
        return False
    return TextHitTest(ident, px, py) > 0


# NORMAL. Query world-space glyph AABB (including rotation) for a text object.
def FTextBounds(id: int):
    ident = _i32(id)
    if ident is None:
        return PBE_ERR_INVALID_ARG, 0.0, 0.0, 0.0, 0.0
    x, y, w, h = _f(), _f(), _f(), _f()
    rc = int(TextBounds(ident, _c.byref(x), _c.byref(y), _c.byref(w), _c.byref(h)))
    if rc != PBE_OK:
        return rc, 0.0, 0.0, 0.0, 0.0
    return rc, float(x.value), float(y.value), float(w.value), float(h.value)


# NORMAL. Change text content.
def FTextContent(id: int, text: str) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextContent(id, text)


# NORMAL. Move a text object.
def FTextMove(id: int, x: float | None = None,
              y: float | None = None) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    if x is not None and y is not None:      # percorso piu' frequente
        return TextMove(id, 0x03, x, y)
    mask = (TEXT_MOVE_X if x is not None else 0) | (TEXT_MOVE_Y if y is not None else 0)
    return TextMove(id, mask,
                    0.0 if x is None else x,
                    0.0 if y is None else y)


# NORMAL. Change text color (accetta 4 float oppure una tupla RGB/RGBA).
def FTextColor(id: int, r: float | tuple | list | None = None,
               g: float | None = None, b: float | None = None,
               a: float | None = None) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    if isinstance(r, (tuple, list)) and g is None and b is None and a is None:
        from .PBE_COMMON import _rgba
        try:
            rgba = _rgba(r)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return TextColor(id, 0x0F, *rgba)
    if r is not None and g is not None and b is not None and a is not None:
        return TextColor(id, 0x0F, r, g, b, a)
    mask = (
        (TEXT_COLOR_R if r is not None else 0) |
        (TEXT_COLOR_G if g is not None else 0) |
        (TEXT_COLOR_B if b is not None else 0) |
        (TEXT_COLOR_A if a is not None else 0)
    )
    return TextColor(
        id, mask,
        0.0 if r is None else r,
        0.0 if g is None else g,
        0.0 if b is None else b,
        0.0 if a is None else a
    )


# NORMAL. Change font size.
def FTextSize(id: int, size: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextSize(id, size)


# NORMAL. Scale font size by a positive factor.
def FTextScale(id: int, factor: float) -> int:
    ident = _i32(id)
    if ident is None or isinstance(factor, bool):
        return PBE_ERR_INVALID_ARG
    try:
        f = float(factor)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return TextScale(ident, f)


def FTextRotation(id: int, degrees: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    try:
        degrees = float(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return TextRotation(id, degrees)


def FTextZ(id: int, z: int) -> int:
    id = _i32(id)
    z = _i32(z)
    if id is None or z is None:
        return PBE_ERR_INVALID_ARG
    return TextZ(id, z)


# NORMAL. Set text transparency.
def FTextTransparency(id: int, alpha: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextTransparency(id, alpha)


# NORMAL. Animate text transparency.
def FTextTransparencyTo(id: int, max_alpha: float, speed: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextTransparencyTo(id, max_alpha, speed)


# NORMAL. Start native text movement.
def FTextMoving(id: int, mask: int, speed: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextMoving(id, mask, speed)


# NORMAL. Stop selected text movement axes.
def FTextStop(id: int, mask: int = TEXT_MOVE_X | TEXT_MOVE_Y) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextStop(id, mask)


# NORMAL. Stop text movement.
def FTextMovingStop(id: int, mask: int = TEXT_MOVE_X | TEXT_MOVE_Y) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextMovingStop(id, mask)


# NORMAL. Move text toward another text object.
def FTextGoTo(id1: int, id2: int, mask: int, speed: float) -> int:
    id1 = _i32(id1)
    id2 = _i32(id2)
    if id1 is None or id2 is None:
        return PBE_ERR_INVALID_ARG
    return TextGoTo(id1, id2, mask, speed)


# NORMAL. Make text follow another text object.
def FTextFollow(id1: int, id2: int, mask: int, speed: float) -> int:
    id1 = _i32(id1)
    id2 = _i32(id2)
    if id1 is None or id2 is None:
        return PBE_ERR_INVALID_ARG
    return TextFollow(id1, id2, mask, speed)


# NORMAL. Stop text path movement.
def FTextPathStop(id: int) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextPathStop(id)


# NORMAL. Start random native text movement.
def FTextRandomMove(id: int, mask: int, speed: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextRandomMove(id, mask, speed)


# NORMAL. Animate font size.
def FTextSizing(id: int, speed: float) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    # speed in pixel di font al secondo: + ingrandisce / - rimpicciolisce.
    return TextSizing(id, speed)


# NORMAL. Stop font-size animation.
def FTextSizingStop(id: int) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextSizingStop(id)


# NORMAL. Start native text color cycling.
def FTextColoring(id: int, interval: float, colors) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    # colors: lista di (r, g, b) o (r, g, b, a). Per il percorso piu' veloce
    # usa PackColors una volta e chiama TextColoring direttamente.
    try:
        arr = PackColors(colors)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return TextColoring(id, interval, arr, len(arr) // 4)


# NORMAL. Stop text color cycling.
def FTextColoringStop(id: int) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextColoringStop(id)


# NORMAL. Create a native text counter.
def FTextCounter(id: int, format: str, value: int = 0) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextCounter(id, format, value)


# NORMAL. Increment a native text counter.
def FTextCounterAdd(id: int, amount: int = 1) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextCounterAdd(id, amount)


# =============================================================================
# API FUNZIONALE BATCH: ids = lista (o PackIds), valori = un gruppo (broadcast)
# oppure una lista di gruppi (riciclata se piu' corta di ids).
# Ritorno: elementi applicati (>= 0) o codice PBE_ERR_* (< 0).
# Per il percorso piu' veloce pre-impacchetta ids/valori con PackIds/PackFloats
# e chiama direttamente TextXxxBatch.
# =============================================================================
# INTERNAL. Pack text strings for a convenience batch.
def _wstrings(values):
    if isinstance(values, str):
        values = [values]
    return (_w * len(values))(*values), len(values)


# NORMAL. Create text objects in one native batch.
def FTextBatch(ids, xy, texts, font, size, colors) -> int:
    ids = PackIds(ids)
    pos = PackFloats(xy)
    if len(pos) != len(ids) * 2:
        return PBE_ERR_INVALID_ARG
    txt, ntxt = _wstrings(texts)
    fonts, nfonts = _wstrings(font)
    sizes, nsizes = _scalars(size)
    col, nc = _colors_groups(colors)
    return TextBatch(ids, len(ids), pos, txt, ntxt, fonts, nfonts, sizes, nsizes, col, nc)


# NORMAL. Create a consecutive text ID range (come FRectBatchRange).
def FTextBatchRange(first_id: int, count: int, xy, texts, font, size, colors) -> int:
    valid = _range_values(first_id, count)
    pos = PackFloats(xy)
    if valid is None or len(pos) != valid[1] * 2:
        return PBE_ERR_INVALID_ARG
    txt, ntxt = _wstrings(texts)
    fonts, nfonts = _wstrings(font)
    sizes, nsizes = _scalars(size)
    col, nc = _colors_groups(colors)
    return TextBatchRange(valid[0], valid[1], pos, txt, ntxt, fonts, nfonts,
                          sizes, nsizes, col, nc)


# NORMAL. Update full text records (x,y,size,0,r,g,b,a) for an ID group.
def FTextDataBatch(ids, data, mask: int = TEXT_DATA_ALL, trusted: bool = False) -> int:
    ids = PackIds(ids)
    values = data if isinstance(data, _c.Array) and data._type_ is _f else PackFloats(data)
    if len(values) != len(ids) * 8:
        return PBE_ERR_INVALID_ARG
    return TextDataBatch(ids, len(ids), mask | (PBE_DATA_TRUSTED if trusted else 0), values)


# NORMAL. Update full text records for a consecutive ID range.
def FTextDataBatchRange(first_id: int, data, mask: int = TEXT_DATA_ALL,
                        trusted: bool = False) -> int:
    values = data if isinstance(data, _c.Array) and data._type_ is _f else PackFloats(data)
    if len(values) % 8:
        return PBE_ERR_INVALID_ARG
    valid = _range_values(first_id, len(values) // 8)
    if valid is None:
        return PBE_ERR_INVALID_ARG
    return TextDataBatchRange(valid[0], valid[1],
                              mask | (PBE_DATA_TRUSTED if trusted else 0), values)


# NORMAL. Update a consecutive text range from SoA buffers.
def FTextDataBatchRangeSoA(first_id: int, count: int, xy=None, sizes=None,
                           colors=None, mask: int = TEXT_DATA_ALL,
                           trusted: bool = False) -> int:
    valid = _range_values(first_id, count)
    if valid is None or mask & ~TEXT_DATA_ALL or not mask:
        return PBE_ERR_INVALID_ARG
    if valid[1] == 0:
        return 0
    xy_arr, nxy = (None, 0)
    sz_arr, nsz = (None, 0)
    rgba_arr, nrgba = (None, 0)
    if mask & TEXT_DATA_POSITION:
        if xy is None:
            return PBE_ERR_INVALID_ARG
        xy_arr, nxy = _groups(xy, 2)
    if mask & TEXT_DATA_SIZE:
        if sizes is None:
            return PBE_ERR_INVALID_ARG
        sz_arr, nsz = _scalars(sizes)
    if mask & TEXT_DATA_COLOR:
        if colors is None:
            return PBE_ERR_INVALID_ARG
        rgba_arr, nrgba = _colors_groups(colors)
    if ((mask & TEXT_DATA_POSITION and nxy == 0) or
            (mask & TEXT_DATA_SIZE and nsz == 0) or
            (mask & TEXT_DATA_COLOR and nrgba == 0)):
        return PBE_ERR_INVALID_ARG
    return TextDataBatchRangeSoA(valid[0], valid[1],
                                 int(mask) | (PBE_DATA_TRUSTED if trusted else 0),
                                 xy_arr, nxy, sz_arr, nsz, rgba_arr, nrgba)


# NORMAL. Remove text objects in one native batch and release callback references.
def FTextRemoveBatch(ids) -> int:
    ids = PackIds(ids)
    if not len(ids):
        return 0
    if not _collider_callbacks and not _window_collider_callbacks and not _has_line_widget_callbacks():
        return TextRemoveBatch(ids, len(ids))
    existed = (_c.c_uint8 * len(ids))()
    found = TextExistsBatch(ids, len(ids), existed)
    if found < 0:
        return found
    result = TextRemoveBatch(ids, len(ids))
    if result > 0:
        removed = [int(ids[i]) for i in range(len(ids)) if existed[i]]
        _forget_collision_objects(removed)
        _forget_line_widget_targets(1, removed)
    return result


# NORMAL. Query text existence in one native batch.
def FTextExistsBatch(ids) -> list[bool] | int:
    ids = PackIds(ids)
    out = (_c.c_uint8 * len(ids))()
    rc = TextExistsBatch(ids, len(ids), out)
    return [bool(v) for v in out] if rc >= 0 else rc


def _scalar_i32_coord(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, _i):
        return value.value
    try:
        iv = _index(value)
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


# NORMAL. Hit-test glyph bounds with one point or a cycling list of points.
def FTextHitTestBatch(ids, x, y=None) -> list[bool] | int:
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
    rc = TextHitTestBatch(ids, len(ids), pts, len(pts) // 2, out)
    return [bool(v) for v in out] if rc >= 0 else rc


# NORMAL. Change text content in one native batch.
def FTextContentBatch(ids, texts) -> int:
    ids = PackIds(ids)
    txt, n = _wstrings(texts)
    return TextContentBatch(ids, len(ids), txt, n)


# NORMAL. Move text objects in one native batch.
def FTextMoveBatch(ids, xy, mask: int = 0x03) -> int:
    ids = PackIds(ids)
    arr, n = _groups(xy, 2)
    return TextMoveBatch(ids, len(ids), mask, arr, n)


# NORMAL. Change text colors in one native batch.
def FTextColorBatch(ids, colors, mask: int = 0x0F) -> int:
    ids = PackIds(ids)
    arr, n = _colors_groups(colors)
    return TextColorBatch(ids, len(ids), mask, arr, n)


# NORMAL. Change font sizes in one native batch.
def FTextSizeBatch(ids, sizes) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(sizes)
    return TextSizeBatch(ids, len(ids), arr, n)


# NORMAL. Scale font sizes in one native batch.
def FTextScaleBatch(ids, factors) -> int:
    ids = PackIds(ids)
    if not len(ids):
        return 0
    if isinstance(factors, bool):
        return PBE_ERR_INVALID_ARG
    try:
        arr, n = _scalars(factors)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not n:
        return PBE_ERR_INVALID_ARG
    return TextScaleBatch(ids, len(ids), arr, n)


def FTextRotationBatch(ids, degrees) -> int:
    ids = PackIds(ids)
    if not ids:
        return 0
    try:
        arr, n = _scalars(degrees)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    if not n:
        return PBE_ERR_INVALID_ARG
    return TextRotationBatch(ids, len(ids), arr, n)


def FTextZBatch(ids, z_values) -> int:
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
                iv = _index(z_values)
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
    return TextZBatch(ids, len(ids), values, len(values))


# NORMAL. Set text transparency in one native batch.
def FTextTransparencyBatch(ids, alphas) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(alphas)
    return TextTransparencyBatch(ids, len(ids), arr, n)


# NORMAL. Animate text transparency in one native batch.
def FTextTransparencyToBatch(ids, max_alpha_speed) -> int:
    ids = PackIds(ids)
    arr, n = _groups(max_alpha_speed, 2)
    return TextTransparencyToBatch(ids, len(ids), arr, n)


# NORMAL. Move a text group.
def FTextMovingBatch(ids, mask: int, speeds) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(speeds)
    return TextMovingBatch(ids, len(ids), mask, arr, n)


# NORMAL. Stop selected text movement axes for a group.
def FTextStopBatch(ids, mask: int = TEXT_MOVE_X | TEXT_MOVE_Y) -> int:
    ids = PackIds(ids)
    return TextStopBatch(ids, len(ids), mask)


# NORMAL. Stop text movement for a group.
def FTextMovingStopBatch(ids, mask: int = TEXT_MOVE_X | TEXT_MOVE_Y) -> int:
    ids = PackIds(ids)
    return TextMovingStopBatch(ids, len(ids), mask)


# NORMAL. Move a text group toward target texts.
def FTextGoToBatch(ids, targets, mask: int, speeds) -> int:
    ids = PackIds(ids)
    tg = PackIds(targets if isinstance(targets, (list, tuple, _c.Array)) else [targets])
    arr, n = _scalars(speeds)
    return TextGoToBatch(ids, len(ids), tg, len(tg), mask, arr, n)


# NORMAL. Make a text group follow target texts.
def FTextFollowBatch(ids, targets, mask: int, speeds) -> int:
    ids = PackIds(ids)
    tg = PackIds(targets if isinstance(targets, (list, tuple, _c.Array)) else [targets])
    arr, n = _scalars(speeds)
    return TextFollowBatch(ids, len(ids), tg, len(tg), mask, arr, n)


# NORMAL. Stop path movement for a text group.
def FTextPathStopBatch(ids) -> int:
    ids = PackIds(ids)
    return TextPathStopBatch(ids, len(ids))


# NORMAL. Start random movement for a text group.
def FTextRandomMoveBatch(ids, mask: int, speeds) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(speeds)
    return TextRandomMoveBatch(ids, len(ids), mask, arr, n)


# NORMAL. Animate font size for a text group.
def FTextSizingBatch(ids, speeds) -> int:
    ids = PackIds(ids)
    arr, n = _scalars(speeds)
    return TextSizingBatch(ids, len(ids), arr, n)


# NORMAL. Stop font-size animation for a text group.
def FTextSizingStopBatch(ids) -> int:
    ids = PackIds(ids)
    return TextSizingStopBatch(ids, len(ids))


# NORMAL. Start text color cycling for a group.
def FTextColoringBatch(ids, interval, colors, stagger: bool = False) -> int:
    ids = PackIds(ids)
    iv, niv = _scalars(interval)
    col, nc = _colors_groups(colors)
    return TextColoringBatch(ids, len(ids), iv, niv, col, nc,
                             PBE_BATCH_STAGGER if stagger else 0)


# NORMAL. Stop text color cycling for a group.
def FTextColoringStopBatch(ids) -> int:
    ids = PackIds(ids)
    return TextColoringStopBatch(ids, len(ids))


# INTERNAL. Pack int64 values for a convenience batch.
def _int64s(values):
    if isinstance(values, _c.Array):
        return values
    if not isinstance(values, (list, tuple)):
        values = [values]
    return (_c.c_int64 * len(values))(*values)


# NORMAL. Create native counters in one batch.
def FTextCounterBatch(ids, format, value=0) -> int:
    ids = PackIds(ids)
    fmt, nf = _wstrings(format)
    vals = _int64s(value)
    return TextCounterBatch(ids, len(ids), fmt, nf, vals, len(vals))


# NORMAL. Increment native counters in one batch.
def FTextCounterAddBatch(ids, amount=1) -> int:
    ids = PackIds(ids)
    vals = _int64s(amount)
    return TextCounterAddBatch(ids, len(ids), vals, len(vals))


# NORMAL. Dense update lane: X[], Y[] e palette ciclica (come FRect/FSprite
# DataBatchRangeXYFast). Richiede scena densa, nessun movimento ne' collider.
def FTextDataBatchRangeXYFast(first_id: int, count: int, x, y, colors) -> int:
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
    return TextDataBatchRangeXYFast(first_id, count, x, y, colors, ncolors)


# =============================================================================
# Collisioni Text: stessa API di Rect (FTextCollider, FTextColliderBatch,
# FTextWindowCollider, FTextWindowEdgeContact... e i puntatori MAX senza F).
# =============================================================================
from .PBE_COMMON import install_collider_api as _install_collider_api  # noqa: E402
from .PBE_COMMON import (  # noqa: E402,F401
    PBE_EDGE_LEFT, PBE_EDGE_RIGHT, PBE_EDGE_TOP, PBE_EDGE_BOTTOM,
    PBE_COLLISION_CALLBACK, PBE_WINDOW_CALLBACK,
)
_install_collider_api(_d, "Text", globals())


# NORMAL. Hide an object: it stays alive with motion and collisions (come FSpriteHide).
def FTextHide(id: int) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextHide(id)


# NORMAL. Show a hidden object (come FSpriteShow).
def FTextShow(id: int) -> int:
    id = _i32(id)
    if id is None:
        return PBE_ERR_INVALID_ARG
    return TextShow(id)



from .PBE_COMMON import (PBE_MATERIAL_LIT, PBE_MATERIAL_UNLIT,
                         PBE_SPACE_WORLD, PBE_SPACE_HUD,
                         install_material_api as _install_material_api,
                         install_space_api as _install_space_api,
                         install_extrude_api as _install_extrude_api)
_install_material_api(_d, "Text", globals())
_install_space_api(_d, "Text", globals())
_install_extrude_api(_d, "Text", globals())

# Hide/Show di gruppo: una sola chiamata nativa (stessa API per Rect, Text, Sprite e GIF).
from .PBE_COMMON import install_visibility_api as _install_visibility_api  # noqa: E402
_install_visibility_api(_d, "Text", globals())

# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_TEXT_LIMIT_SLOTS = 0
PBE_TEXT_LIMIT_GLYPHS = 1
PBE_TEXT_LIMIT_ATLAS_MAX = 2
PBE_TEXT_LIMIT_CELL_MAX = 3

TextSetLimit = _d.TextSetLimit
TextSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
TextSetLimit.restype = _c.c_int32

TextGetLimit = _d.TextGetLimit
TextGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
TextGetLimit.restype = _c.c_int32

TextReserve = _d.TextReserve
TextReserve.argtypes = (_c.c_uint32, _c.c_uint32, _c.c_uint32)
TextReserve.restype = _c.c_int32

TextMemoryStats = _d.TextMemoryStats
TextMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
TextMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FTextSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(TextSetLimit(k, v))


def FTextGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(TextGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FTextReserve(slots: int = 0, glyphs: int = 0, atlas_size: int = 0) -> int:
    s, g, a = _mem_u64(slots), _mem_u64(glyphs), _mem_u64(atlas_size)
    if s is None or g is None or a is None or s > 0xFFFFFFFF or g > 0xFFFFFFFF or a > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(TextReserve(s, g, a))


def FTextMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    TextMemoryStats(out)
    return _mem_stats_dict(out)


from .PBE_COMMON import install_scene_extras_api as _install_scene_extras_api, _rgba as _rgba_fn  # noqa: E402
_install_scene_extras_api(_d, "Text", globals())

# --- Tipografia Pro & Purge Atlas ---
TextAtlasPurge = _d.TextAtlasPurge
TextAtlasPurge.argtypes = ()
TextAtlasPurge.restype = _c.c_int32

TextLoadFont = _d.TextLoadFont
TextLoadFont.argtypes = (_c.c_wchar_p, _c.c_wchar_p)
TextLoadFont.restype = _c.c_int32

TextMeasure = _d.TextMeasure
TextMeasure.argtypes = (_c.c_wchar_p, _c.c_wchar_p, _c.c_float, _c.c_float, _c.POINTER(_c.c_float))
TextMeasure.restype = _c.c_int32

TextOutline = _d.TextOutline
TextOutline.argtypes = (_c.c_int32, _c.c_float, _c.c_float, _c.c_float, _c.c_float, _c.c_float)
TextOutline.restype = _c.c_int32

TextShadow = _d.TextShadow
TextShadow.argtypes = (_c.c_int32, _c.c_float, _c.c_float, _c.c_float, _c.c_float, _c.c_float, _c.c_float, _c.c_float)
TextShadow.restype = _c.c_int32


def FTextAtlasPurge() -> int:
    return int(TextAtlasPurge())


def FTextLoadFont(path: str, alias: str | None = None) -> int:
    import os as _os_local
    try:
        norm = _os_local.fsdecode(_os_local.fspath(path))
    except (TypeError, ValueError, OSError):
        return PBE_ERR_INVALID_ARG
    if "\0" in norm:
        return PBE_ERR_INVALID_ARG
    if alias is not None and "\0" in str(alias):
        return PBE_ERR_INVALID_ARG
    return int(TextLoadFont(norm, alias))


def FTextMeasure(text: str, font: str = "Segoe UI", size: float = 16.0, max_width: float = 0.0) -> tuple[float, float] | None:
    if text is None:
        return None
    out = (_c.c_float * 2)()
    try:
        rc = int(TextMeasure(str(text), font, float(size), float(max_width), out))
    except (TypeError, ValueError, OverflowError):
        return None
    return (float(out[0]), float(out[1])) if rc == 0 else None


def FTextOutline(id: int, width: float, r=0.0, g=None, b=None, a=1.0) -> int:
    tid = _i32(id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        rgba = _rgba_fn(r, g, b, a)
        return int(TextOutline(tid, float(width), *rgba))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTextShadow(id: int, dx: float, dy: float, r=0.0, g=None, b=None, a=0.75, softness: float = 0.08) -> int:
    tid = _i32(id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        rgba = _rgba_fn(r, g, b, a)
        return int(TextShadow(tid, float(dx), float(dy), *rgba, float(softness)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


# --- Second-pass: Multiline Text Layout (Word Wrap, Align, Line Spacing) ---
from .PBE_COMMON import PBE_TEXT_ALIGN_LEFT, PBE_TEXT_ALIGN_CENTER, PBE_TEXT_ALIGN_RIGHT  # noqa: E402

TextSetMaxWidth = _d.TextSetMaxWidth
TextSetMaxWidth.argtypes = (_i, _f)
TextSetMaxWidth.restype = _i

TextSetAlign = _d.TextSetAlign
TextSetAlign.argtypes = (_i, _u)
TextSetAlign.restype = _i

TextSetLineSpacing = _d.TextSetLineSpacing
TextSetLineSpacing.argtypes = (_i, _f)
TextSetLineSpacing.restype = _i


def FTextSetMaxWidth(id: int, max_width_px: float) -> int:
    tid = _i32(id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(TextSetMaxWidth(tid, float(max_width_px)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FTextSetAlign(id: int, align: int) -> int:
    tid = _i32(id)
    if tid is None or isinstance(align, bool):
        return PBE_ERR_INVALID_ARG
    return int(TextSetAlign(tid, int(align)))


def FTextSetLineSpacing(id: int, mult: float) -> int:
    tid = _i32(id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(TextSetLineSpacing(tid, float(mult)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG

# >>> PBE_STATIC_EXPORTS_START
from typing import TYPE_CHECKING as _TYPE_CHECKING, Any as _Any
if _TYPE_CHECKING:
    Any = _Any
    def FTextCollider(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FTextColliderBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FTextColliderStatic(id: Any, collider_id: Any, callback: Any, color: Any = None) -> Any: ...
    def FTextColliderStaticBatch(ids: Any, collider_ids: Any, callback: Any, color: Any = None) -> Any: ...
    def FTextColliderStop(id: Any, collider_id: Any) -> Any: ...
    def FTextColliderStopBatch(ids: Any, collider_ids: Any) -> Any: ...
    def FTextExtrude(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int: ...
    def FTextExtrudeBatch(ids: Any, extrudes: Any) -> int: ...
    def FTextExtrudeRange(first_id: int, count: int, extrudes: Any) -> int: ...
    def FTextHideBatch(ids: Any) -> Any: ...
    def FTextMaterial(id: Any, value: Any) -> Any: ...
    def FTextMaterialBatch(ids: Any, values: Any) -> Any: ...
    def FTextMaterialRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FTextShowBatch(ids: Any) -> Any: ...
    def FTextSpace(id: Any, value: Any) -> Any: ...
    def FTextSpaceBatch(ids: Any, values: Any) -> Any: ...
    def FTextSpaceRange(first_id: Any, count: Any, values: Any) -> Any: ...
    def FTextWindowCollider(id: Any, window: Any, callback: Any) -> Any: ...
    def FTextWindowColliderBatch(ids: Any, window: Any, callback: Any) -> Any: ...
    def FTextWindowColliderStop(id: Any) -> Any: ...
    def FTextWindowColliderStopBatch(ids: Any) -> Any: ...
    def FTextWindowEdgeContact(id: Any) -> Any: ...
    def FTextWindowEdgeContactBatch(ids: Any) -> Any: ...
    def FTextWindowOutOfBounds(id: Any) -> Any: ...
    def FTextWindowOutOfBoundsBatch(ids: Any) -> Any: ...
    def TextCollider(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def TextColliderBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def TextColliderStatic(id: int, collider_id: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any) -> int: ...
    def TextColliderStaticBatch(ids: Any, collider_ids: Any, count: int, debug: int, r: float, g: float, b: float, a: float, cb_ptr: Any, out_mask: Any) -> int: ...
    def TextColliderStop(id: int, collider_id: int) -> int: ...
    def TextColliderStopBatch(ids: Any, collider_ids: Any, count: int) -> int: ...
    def TextExtrude(id: int, height: float, lean_x: float, shade_front: float, shade_side: float, bevel: float) -> int: ...
    def TextExtrudeBatch(ids: Any, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def TextExtrudeRange(first_id: int, count: int, extrudes: Any, n_extrudes: int) -> int: ...
    def TextHideBatch(ids: Any, count: int) -> int: ...
    def TextMaterial(id: int, value: int) -> int: ...
    def TextMaterialBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def TextMaterialRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def TextShowBatch(ids: Any, count: int) -> int: ...
    def TextSpace(id: int, value: int) -> int: ...
    def TextSpaceBatch(ids: Any, count: int, values: Any, n_values: int) -> int: ...
    def TextSpaceRange(first_id: int, count: int, values: Any, n_values: int) -> int: ...
    def TextWindowCollider(id: int, hwnd: Any, cb_ptr: Any) -> int: ...
    def TextWindowColliderBatch(ids: Any, count: int, hwnd: Any, cb_ptr: Any, out_mask: Any) -> int: ...
    def TextWindowColliderStop(id: int) -> int: ...
    def TextWindowColliderStopBatch(ids: Any, count: int) -> int: ...
    def TextWindowEdgeContact(id: int) -> int: ...
    def TextWindowEdgeContactBatch(ids: Any, count: int, out_flags: Any) -> int: ...
    def TextWindowOutOfBounds(id: int) -> int: ...
    def TextWindowOutOfBoundsBatch(ids: Any, count: int, out_flags: Any) -> int: ...
# <<< PBE_STATIC_EXPORTS_END
