import ctypes as _c
import os as _os
import operator as _operator

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_pack.dll"
    )
)

_f = _c.c_float
_i = _c.c_int32
_u = _c.c_uint32
_i64 = _c.c_int64

# -----------------------------------------------------------------------------
# PACK: generatori NATIVI di pacchetti di dati per le API batch.
#
# Il chiamante possiede il buffer (un array ctypes), la DLL lo riempie in un
# ciclo stretto: niente liste, niente comprehension, niente colorsys per
# elemento. Layout identico a quello che i batch si aspettano:
#     ID / int32     int32[count]      scalari   float[count]
#     coppie (x, y)  float[2 * count]  colori    float[4 * count] (RGBA)
# Tinte e angoli in GIRI (1.0 = giro completo), come colorsys.
# Ritorno delle funzioni dirette: 0 = ok, < 0 = errore (buffer non modificato).
# Vedi Cfiles/pbe_pack.c per il contratto completo.
# -----------------------------------------------------------------------------
_pi = _c.POINTER(_i)
_pf = _c.POINTER(_f)
_p64 = _c.POINTER(_i64)
_vp = _c.c_void_p

_PACK_ABI = {
    "PackIdRange": (_pi, _u, _i, _i),
    "PackI64Range": (_p64, _u, _i64, _i64),
    "PackIdShuffle": (_pi, _u, _u),
    "PackToInt32": (_pi, _pf, _u),
    "PackTile": (_vp, _u, _vp, _u, _u),
    "PackTileDirect": (_vp, _u, _vp, _u, _u),
    "PackLinspace": (_pf, _u, _f, _f),
    "PackRamp": (_pf, _u, _f, _f),
    "PackRandomF": (_pf, _u, _f, _f, _u),
    "PackAffine": (_pf, _u, _f, _f),
    "PackGrid": (_pf, _u, _f, _f, _f, _f, _u),
    "PackGridXY": (_pf, _pf, _u, _f, _f, _f, _f, _u),
    "PackOffsetXY": (_pf, _pf, _pf, _pf, _u, _f, _f),
    "PackLine": (_pf, _u, _f, _f, _f, _f),
    "PackCircle": (_pf, _u, _f, _f, _f, _f, _f, _f),
    "PackCircleXY": (_pf, _pf, _u, _f, _f, _f, _f, _f, _f),
    "PackRandomXY": (_pf, _u, _f, _f, _f, _f, _u),
    "PackRainbow": (_pf, _u, _f, _f, _f, _f, _f),
    "PackGradient": (_pf, _u, _pf, _u),
    "PackRandomRGBA": (_pf, _u, _pf, _pf, _u),
    "PackRectData": (_pf, _u, _pf, _pf, _u, _pf, _u),
    "PackTextData": (_pf, _u, _pf, _pf, _u, _pf, _u),
    "PackSpriteData": (_pf, _u, _pf, _pf, _u, _pf, _u),
    "PackLineData": (_pf, _u, _pf, _pf, _u, _pf, _u),
}
_OPTIONAL_PACKS = {"PackTileDirect", "PackOffsetXY", "PackLineData"}
for _name, _args in _PACK_ABI.items():
    _fn = getattr(_d, _name, None)
    if _fn is None and _name in _OPTIONAL_PACKS:
        continue
    if _fn is None:
        raise AttributeError("pbe_pack.dll non esporta " + _name)
    _fn.restype = _i
    _fn.argtypes = _args


def _missing_pack_export(name):
    def _stub(*_a, **_k):
        raise RuntimeError(name + " non e' presente in pbe_pack.dll: ricompila con Cfiles/build_all.sh")
    return _stub

# MAX API — direct native pack pointers; the DLL fills reusable buffers.
# --- API DIRETTA: puntatori ctypes, nessun wrapper Python ---------------------
# PYTHON POINTER. Generate IDs in C.
PackIdRange = _d.PackIdRange
# PYTHON POINTER. Call PackI64Range directly in the DLL.
PackI64Range = _d.PackI64Range
# PYTHON POINTER. Call PackIdShuffle directly in the DLL.
PackIdShuffle = _d.PackIdShuffle
# PYTHON POINTER. Call PackToInt32 directly in the DLL.
PackToInt32 = _d.PackToInt32
# PYTHON POINTER. Call PackTile directly in the DLL.
PackTile = _d.PackTile
# MAX. Write a repeated pattern without reading the destination buffer.
PackTileDirect = getattr(_d, "PackTileDirect", _missing_pack_export("PackTileDirect"))
# PYTHON POINTER. Call PackLinspace directly in the DLL.
PackLinspace = _d.PackLinspace
# PYTHON POINTER. Call PackRamp directly in the DLL.
PackRamp = _d.PackRamp
# PYTHON POINTER. Call PackRandomF directly in the DLL.
PackRandomF = _d.PackRandomF
# PYTHON POINTER. Call PackAffine directly in the DLL.
PackAffine = _d.PackAffine
# PYTHON POINTER. Call PackGrid directly in the DLL.
PackGrid = _d.PackGrid
# PYTHON POINTER. Generate XY buffers in C.
PackGridXY = _d.PackGridXY
# MAX. SIMD float32 offset over precomputed SoA base coordinates.
PackOffsetXY = getattr(_d, "PackOffsetXY", _missing_pack_export("PackOffsetXY"))
# PYTHON POINTER. Call PackLine directly in the DLL.
PackLine = _d.PackLine
# PYTHON POINTER. Call PackCircle directly in the DLL.
PackCircle = _d.PackCircle
# PYTHON POINTER. Call PackCircleXY directly in the DLL.
PackCircleXY = _d.PackCircleXY
# PYTHON POINTER. Call PackRandomXY directly in the DLL.
PackRandomXY = _d.PackRandomXY
# PYTHON POINTER. Call PackRainbow directly in the DLL.
PackRainbow = _d.PackRainbow
# PYTHON POINTER. Call PackGradient directly in the DLL.
PackGradient = _d.PackGradient
# PYTHON POINTER. Call PackRandomRGBA directly in the DLL.
PackRandomRGBA = _d.PackRandomRGBA
# PYTHON POINTER. Call PackRectData directly in the DLL.
PackRectData = _d.PackRectData
# PYTHON POINTER. Call PackTextData directly in the DLL.
PackTextData = _d.PackTextData
# PYTHON POINTER. Call PackSpriteData directly in the DLL.
PackSpriteData = _d.PackSpriteData
# PYTHON POINTER. Call PackLineData directly in the DLL.
PackLineData = getattr(_d, "PackLineData", _missing_pack_export("PackLineData"))


# --- Buffer: UNA allocazione ctypes (azzerata), poi li riempie la DLL ---------
def _checked_count(count: int, width: int = 1) -> int:
    if isinstance(count, bool) or isinstance(width, bool):
        raise ValueError("count e width devono essere interi, non bool")
    try:
        count = _operator.index(count)
        width = _operator.index(width)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("count deve essere un intero") from exc
    if count < 0 or width <= 0 or width > 0xFFFFFFFF or count > 0xFFFFFFFF // width:
        raise ValueError("count fuori dall'intervallo consentito")
    return count


def _checked_int(value, minimum, maximum, name):
    if isinstance(value, bool):
        raise ValueError(f"{name} deve essere un intero, non bool")
    try:
        result = _operator.index(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{name} deve essere un intero") from exc
    if result < minimum or result > maximum:
        raise ValueError(f"{name} fuori dall'intervallo consentito")
    return result


# MAX. Allocate a reusable int32 buffer for native generation.
def NewIds(count: int):
    count = _checked_count(count)
    return (_i * count)()


# MAX. Allocate a reusable float32 buffer for native generation.
def NewFloats(count: int):
    count = _checked_count(count)
    return (_f * count)()


# MAX. Allocate a reusable interleaved XY buffer.
def NewXY(count: int):
    count = _checked_count(count, 2)
    return (_f * (2 * count))()


# MAX. Allocate a reusable RGBA buffer.
def NewColors(count: int):
    count = _checked_count(count, 4)
    return (_f * (4 * count))()


# MAX. Allocate a reusable int64 buffer.
def NewI64(count: int):
    count = _checked_count(count)
    return (_i64 * count)()


# MAX. Allocate a reusable uint32 buffer (RGBA8 impacchettati: R nel byte basso).
def NewU32(count: int):
    count = _checked_count(count)
    return (_c.c_uint32 * count)()


# MAX. Allocate a reusable uint8 output buffer.
def NewBytes(count: int):
    count = _checked_count(count)
    return (_c.c_uint8 * count)()


_PACK_ERR = {-1: "NOT_INITIALIZED", -2: "DUPLICATE_ID", -3: "NOT_FOUND",
             -4: "OUT_OF_MEMORY", -5: "INVALID_ARG", -6: "TIMER"}


# INTERNAL. Raise an error for a failed native pack operation.
def _ok(name: str, code: int):
    if code < 0:
        raise ValueError(f"{name}: PBE_ERR_{_PACK_ERR.get(code, code)}")


# NORMAL API — convenient allocation plus one native pack call.
# =============================================================================
# API FUNZIONALE: alloca il buffer, lo riempie e lo ritorna pronto per i batch.
# Errore -> ValueError. Per rigenerare ogni frame senza allocare usa le
# funzioni dirette PackXxx(buffer, ...) su un buffer NewXxx creato una volta.
# =============================================================================
# NORMAL. Generate a sequential ID buffer through the native pack DLL.
def FPackIdRange(first: int, count: int, step: int = 1):
    out = NewIds(count)
    first = _checked_int(first, -0x80000000, 0x7FFFFFFF, "first")
    step = _checked_int(step, -0x80000000, 0x7FFFFFFF, "step")
    _ok("PackIdRange", PackIdRange(out, count, first, step))
    return out


# NORMAL. Generate a sequential int64 buffer through the native pack DLL.
def FPackI64Range(first: int, count: int, step: int = 1):
    out = NewI64(count)
    first = _checked_int(first, -0x8000000000000000, 0x7FFFFFFFFFFFFFFF, "first")
    step = _checked_int(step, -0x8000000000000000, 0x7FFFFFFFFFFFFFFF, "step")
    _ok("PackI64Range", PackI64Range(out, count, first, step))
    return out


# NORMAL. Shuffle an ID buffer through the native pack DLL.
def FPackIdShuffle(ids, seed: int = 0):
    """Shuffle int32 IDs in place, or return a shuffled ctypes copy of a sequence."""
    if isinstance(ids, _c.Array) and getattr(ids, "_type_", None) is _i:
        buf = ids
    else:
        try:
            checked = [_checked_int(v, -0x80000000, 0x7FFFFFFF, "id") for v in ids]
            buf = (_i * len(checked))(*checked)
        except (TypeError, ValueError, OverflowError):
            raise ValueError("PackIdShuffle richiede una sequenza modificabile di int32")
    seed = _checked_int(seed, 0, 0xFFFFFFFF, "seed")
    _ok("PackIdShuffle", PackIdShuffle(buf, len(buf), seed))
    return buf


# NORMAL. Convert values to int32 through the native pack DLL.
def FPackToInt32(values):
    """Convert a numeric sequence to a new int32 ctypes buffer."""
    out = NewIds(len(values))
    if isinstance(values, _c.Array) and getattr(values, "_type_", None) is _f:
        buf = values
    else:
        try:
            buf = (_f * len(values))(*(float(v) for v in values))
        except (TypeError, ValueError, OverflowError):
            raise ValueError("PackToInt32 richiede una sequenza numerica")
    _ok("PackToInt32", PackToInt32(out, buf, len(buf)))
    return out


# NORMAL. Repeat groups through the native pack DLL.
def FPackTile(src, count: int, group: int = 1):
    if not isinstance(src, _c.Array):
        raise ValueError("FPackTile richiede un array ctypes")
    group = _checked_count(group)
    if group <= 0:
        raise ValueError("FPackTile: group deve essere >= 1")
    count = _checked_count(count, group)
    if len(src) % group:
        raise ValueError("FPackTile: lunghezza src non valida")
    elem = _c.sizeof(src._type_)
    nsrc = len(src) // group
    out = (src._type_ * (count * group))()
    _ok("PackTile", PackTile(out, count, src, nsrc, elem * group))
    return out


# NORMAL. Repeat groups without reading destination memory.
def FPackTileDirect(src, count: int, group: int = 1):
    group = _checked_count(group)
    if group <= 0:
        raise ValueError("PackTileDirect: group deve essere >= 1")
    count = _checked_count(count, group)
    elem = _c.sizeof(src._type_)
    if len(src) % group != 0:
        raise ValueError("PackTileDirect: lunghezza src non valida")
    nsrc = len(src) // group
    out = (src._type_ * (count * group))()
    _ok("PackTileDirect", PackTileDirect(out, count, src, nsrc, elem * group))
    return out


# NORMAL. Generate evenly spaced values through the native pack DLL.
def FPackLinspace(count: int, start: float, stop: float):
    out = NewFloats(count)
    _ok("PackLinspace", PackLinspace(out, count, start, stop))
    return out


# NORMAL. Generate a numeric ramp through the native pack DLL.
def FPackRamp(count: int, start: float, step: float):
    out = NewFloats(count)
    _ok("PackRamp", PackRamp(out, count, start, step))
    return out


# NORMAL. Generate random float values through the native pack DLL.
def FPackRandomFloats(count: int, lo: float, hi: float, seed: int = 0):
    seed = _checked_int(seed, 0, 0xFFFFFFFF, "seed")
    out = NewFloats(count)
    _ok("PackRandomF", PackRandomF(out, count, lo, hi, seed))
    return out


# NORMAL. Transform a float buffer through the native pack DLL.
def FPackAffine(data, scale: float = 1.0, offset: float = 0.0):
    """Transform a writable float32 buffer in place or return a converted copy."""
    original = data
    if isinstance(data, _c.Array) and getattr(data, "_type_", None) is _f:
        buf = data
    else:
        dtype = getattr(data, "dtype", None)
        flags = getattr(data, "flags", None)
        cinfo = getattr(data, "ctypes", None)
        if (dtype is not None and getattr(dtype, "kind", None) == "f" and
                getattr(dtype, "itemsize", 0) == 4 and
                getattr(dtype, "isnative", True) and flags is not None and
                bool(getattr(flags, "c_contiguous", False)) and
                bool(getattr(flags, "writeable", False)) and cinfo is not None):
            buf = cinfo.data_as(_pf)
            count = int(getattr(data, "size", len(data)))
        else:
            try:
                buf = (_f * len(data))(*(float(v) for v in data))
            except (TypeError, ValueError, OverflowError):
                raise ValueError("PackAffine richiede un buffer float32 modificabile")
            count = len(buf)
    if isinstance(buf, _c.Array):
        count = len(buf)
    _ok("PackAffine", PackAffine(buf, count, scale, offset))
    return original if buf is not original and not isinstance(buf, _c.Array) else buf


# NORMAL. Generate interleaved grid coordinates through the native pack DLL.
def FPackGrid(count: int, x0: float, y0: float, dx: float, dy: float, cols: int):
    out = NewXY(count)
    _ok("PackGrid", PackGrid(out, count, x0, y0, dx, dy, cols))
    return out


# NORMAL. Generate separate X and Y grid buffers through the native pack DLL.
def FPackGridXY(count: int, x0: float, y0: float, dx: float, dy: float, cols: int):
    x, y = NewFloats(count), NewFloats(count)
    _ok("PackGridXY", PackGridXY(x, y, count, x0, y0, dx, dy, cols))
    return x, y


# NORMAL. Add a constant offset to SoA X and Y float32 buffers.
def FPackOffsetXY(base_x, base_y, offset_x: float = 0.0, offset_y: float = 0.0):
    bx = _float_array(base_x)
    by = _float_array(base_y)
    count = len(bx)
    if len(by) != count:
        raise ValueError("FPackOffsetXY: base_x e base_y devono avere la stessa lunghezza")
    out_x, out_y = NewFloats(count), NewFloats(count)
    _ok("PackOffsetXY", PackOffsetXY(out_x, out_y, bx, by, count, offset_x, offset_y))
    return out_x, out_y


# NORMAL. Generate line coordinates through the native pack DLL.
def FPackLine(count: int, x0: float, y0: float, x1: float, y1: float):
    out = NewXY(count)
    _ok("PackLine", PackLine(out, count, x0, y0, x1, y1))
    return out


# NORMAL. Generate interleaved circle coordinates through the native pack DLL.
def FPackCircle(count: int, cx: float, cy: float, rx: float, ry: float = None,
                start: float = 0.0, span: float = 1.0):
    out = NewXY(count)
    _ok("PackCircle", PackCircle(out, count, cx, cy, rx, rx if ry is None else ry,
                                 start, span))
    return out


# NORMAL. Generate separate X and Y circle buffers through the native pack DLL.
def FPackCircleXY(count: int, cx: float, cy: float, rx: float, ry: float = None,
                  start: float = 0.0, span: float = 1.0):
    x, y = NewFloats(count), NewFloats(count)
    _ok("PackCircleXY", PackCircleXY(
        x, y, count, cx, cy, rx, rx if ry is None else ry, start, span))
    return x, y


# NORMAL. Generate random XY coordinates through the native pack DLL.
def FPackRandomXY(count: int, x0: float, y0: float, x1: float, y1: float, seed: int = 0):
    out = NewXY(count)
    _ok("PackRandomXY", PackRandomXY(out, count, x0, y0, x1, y1, seed))
    return out


# NORMAL. Generate an RGBA palette through the native pack DLL.
def FPackRainbow(count: int, sat: float = 1.0, val: float = 1.0, alpha: float = 1.0,
                 hue0: float = 0.0, hue_span: float = 1.0):
    out = NewColors(count)
    _ok("PackRainbow", PackRainbow(out, count, hue0, hue_span, sat, val, alpha))
    return out


# NORMAL. Generate a color gradient through the native pack DLL.
def FPackGradient(count: int, *stops):
    flat = []
    for s in stops:
        s = tuple(float(v) for v in s)
        if len(s) == 3:
            s = (*s, 1.0)
        if len(s) != 4:
            raise ValueError("PackGradient: ogni stop e' (r, g, b[, a])")
        flat.extend(s)
    if not flat:
        raise ValueError("PackGradient: serve almeno uno stop")
    arr = (_f * len(flat))(*flat)
    out = NewColors(count)
    _ok("PackGradient", PackGradient(out, count, arr, len(flat) // 4))
    return out


# NORMAL. Generate random RGBA colors through the native pack DLL.
def FPackRandomColors(count: int, lo=(0.0, 0.0, 0.0, 1.0), hi=(1.0, 1.0, 1.0, 1.0),
                      seed: int = 0):
    lo = (_f * 4)(*lo)
    hi = (_f * 4)(*hi)
    out = NewColors(count)
    _ok("PackRandomRGBA", PackRandomRGBA(out, count, lo, hi, seed))
    return out



# MAX. Allocate a reusable contiguous Rect record buffer (x,y,w,h,r,g,b,a).
def NewRectData(count: int):
    count = _checked_count(count, 8)
    return (_f * (8 * count))()


# MAX. Allocate a reusable contiguous Text record buffer (x,y,size,0,r,g,b,a).
def NewTextData(count: int):
    count = _checked_count(count, 8)
    return (_f * (8 * count))()


# MAX. Allocate a reusable contiguous Sprite record buffer (x,y,w,h,r,g,b,a).
def NewSpriteData(count: int):
    count = _checked_count(count, 8)
    return (_f * (8 * count))()


# MAX. Allocate a reusable contiguous Line record buffer (x,y,w,h,r,g,b,a).
def NewLineData(count: int):
    count = _checked_count(count, 8)
    return (_f * (8 * count))()


# INTERNAL. Convert an input sequence to a contiguous float buffer.
def _float_array(values):
    if isinstance(values, _c.Array) and getattr(values, "_type_", None) is _f:
        return values
    flat = []
    for value in values:
        if isinstance(value, (tuple, list)):
            flat.extend(value)
        else:
            flat.append(value)
    return (_f * len(flat))(*flat)


# INTERNAL. Shared helper for Rect and Sprite 8-float record packing.
def _pack_wh_record_data(name: str, packer, alloc, xy, wh, colors):
    xy = _float_array(xy)
    wh = _float_array(wh)
    colors = _float_array(colors)
    count = len(xy) // 2
    if len(xy) != count * 2 or len(wh) == 0 or len(wh) % 2 or \
            len(colors) == 0 or len(colors) % 4:
        raise ValueError(f"{name}: layout xy/wh/colors non valido")
    out = alloc(count)
    code = packer(out, count, xy, wh, len(wh) // 2,
                  colors, len(colors) // 4)
    _ok(name, code)
    return out


# NORMAL. Build a Rect record buffer through the native pack DLL.
def FPackRectData(xy, wh, colors):
    return _pack_wh_record_data("FPackRectData", PackRectData, NewRectData, xy, wh, colors)


# NORMAL. Build a Sprite record buffer through the native pack DLL.
def FPackSpriteData(xy, wh, colors):
    return _pack_wh_record_data("FPackSpriteData", PackSpriteData, NewSpriteData, xy, wh, colors)


# NORMAL. Build a Line record buffer through the native pack DLL.
def FPackLineData(xy, wh, colors):
    return _pack_wh_record_data("FPackLineData", PackLineData, NewLineData, xy, wh, colors)


# NORMAL. Build a Text record buffer through the native pack DLL.
def FPackTextData(xy, sizes, colors):
    xy = _float_array(xy)
    sizes = _float_array(sizes)
    colors = _float_array(colors)
    count = len(xy) // 2
    if len(xy) != count * 2 or len(sizes) == 0 or \
            len(colors) == 0 or len(colors) % 4:
        raise ValueError("FPackTextData: layout xy/sizes/colors non valido")
    out = NewTextData(count)
    code = PackTextData(out, count, xy, sizes, len(sizes),
                        colors, len(colors) // 4)
    _ok("PackTextData", code)
    return out


# --- Limiti runtime & allocatore hardware-allineato (64B / 4KB VirtualAlloc) ---
PBE_PACK_LIMIT_COUNT = 0
PBE_PACK_LIMIT_ALIGNED_BYTES = 1

PackSetLimit = _d.PackSetLimit
PackSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
PackSetLimit.restype = _c.c_int32

PackGetLimit = _d.PackGetLimit
PackGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
PackGetLimit.restype = _c.c_int32

PackAllocAligned = _d.PackAllocAligned
PackAllocAligned.argtypes = (_c.c_uint64,)
PackAllocAligned.restype = _c.c_void_p

PackFreeAligned = _d.PackFreeAligned
PackFreeAligned.argtypes = (_c.c_void_p,)
PackFreeAligned.restype = _c.c_int32

PackMemoryStats = _d.PackMemoryStats
PackMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
PackMemoryStats.restype = _c.c_int32

from .PBE_COMMON import PBE_ERR_INVALID_ARG as _PBE_ERR_INVALID_ARG, _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FPackSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return _PBE_ERR_INVALID_ARG
    return int(PackSetLimit(k, v))


def FPackGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return _PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(PackGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FPackAllocAligned(nbytes: int) -> int:
    b = _mem_u64(nbytes)
    if b is None or b == 0:
        return 0
    ptr = PackAllocAligned(b)
    return int(ptr) if ptr else 0


def FPackFreeAligned(ptr: int) -> int:
    p = _mem_u64(ptr)
    if p is None:
        return _PBE_ERR_INVALID_ARG
    return int(PackFreeAligned(_c.c_void_p(p)))


def FPackMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    PackMemoryStats(out)
    return _mem_stats_dict(out)


PackMemoryPeakBytes = _d.PackMemoryPeakBytes
PackMemoryPeakBytes.argtypes = ()
PackMemoryPeakBytes.restype = _c.c_uint64


def FPackMemoryPeakBytes() -> int:
    return int(PackMemoryPeakBytes())


def _as_c_array(buf, ctype=_f, writable: bool = False):
    """Zero-copy ctypes view over ctypes.Array, memoryview, NumPy, array.array, or bytearray."""
    if isinstance(buf, _c.Array):
        if buf._type_ is ctype:
            return buf
        raise ValueError(f"Tipo ctypes non compatibile: atteso {ctype}, ricevuto {buf._type_}")
    mv = memoryview(buf)
    if not mv.c_contiguous:
        raise ValueError("Il buffer deve essere C-contiguo")
    item_sz = _c.sizeof(ctype)
    if mv.nbytes % item_sz != 0:
        raise ValueError("Dimensione buffer non multipla della dimensione elemento")
    count = mv.nbytes // item_sz
    if mv.readonly:
        if writable:
            raise ValueError("Il buffer non e' scrivibile")
        return (ctype * count).from_buffer_copy(mv)
    return (ctype * count).from_buffer(mv)


def _buf_ptr_len(buf, ctype=_f, writable: bool = False):
    arr = _as_c_array(buf, ctype=ctype, writable=writable)
    return arr, len(arr)


class AlignedBuffer:
    """Wrapper RAII su buffer nativo allineato (PackAllocAligned / PackFreeAligned)."""
    __slots__ = ("_ptr", "_nbytes", "_align", "_freed")

    def __init__(self, nbytes: int, align: int = 64):
        b = _mem_u64(nbytes)
        if b is None or b == 0:
            raise ValueError("nbytes deve essere > 0")
        if align <= 0 or (align & (align - 1)) != 0:
            raise ValueError("align deve essere una potenza di 2")
        ptr = PackAllocAligned(b)
        if not ptr:
            raise MemoryError(f"PackAllocAligned({b}) fallita")
        self._ptr = int(ptr)
        self._nbytes = int(b)
        self._align = int(align)
        self._freed = False

    @property
    def ptr(self) -> int:
        return 0 if self._freed else self._ptr

    @property
    def nbytes(self) -> int:
        return self._nbytes

    @property
    def align(self) -> int:
        return self._align

    def as_memoryview(self) -> memoryview:
        if self._freed:
            raise ValueError("AlignedBuffer gia' liberato")
        return memoryview((_c.c_uint8 * self._nbytes).from_address(self._ptr)).cast("B")

    def as_ctypes(self, ctype=_f):
        if self._freed:
            raise ValueError("AlignedBuffer gia' liberato")
        sz = _c.sizeof(ctype)
        return (ctype * (self._nbytes // sz)).from_address(self._ptr)

    def free(self) -> int:
        if not self._freed and self._ptr:
            ptr = self._ptr
            self._freed = True
            self._ptr = 0
            return int(PackFreeAligned(_c.c_void_p(ptr)))
        return 0

    def __enter__(self) -> "AlignedBuffer":
        return self

    def __exit__(self, exc_type, exc, tb) -> bool:
        self.free()
        return False

    def __del__(self):
        try:
            self.free()
        except Exception:
            pass


def FPackAlignedBuffer(nbytes: int, align: int = 64) -> AlignedBuffer:
    return AlignedBuffer(nbytes, align=align)
