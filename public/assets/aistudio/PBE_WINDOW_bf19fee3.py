import ctypes as _c
import operator as _operator
import os as _os

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_window.dll"
    )
)

_p = _c.c_void_p
_i = _c.c_int
_u64 = _c.c_uint64

_d.Window.restype = _p
_d.Window.argtypes = (_p, _c.c_wchar_p, _i, _i, _i, _i, _u64)
_d.WindowClose.restype = _i
_d.WindowClose.argtypes = (_p,)
_d.NewWinParent.restype = None
_d.NewWinParent.argtypes = (_p, _p)
_d.NewWinTitle.restype = None
_d.NewWinTitle.argtypes = (_p, _c.c_wchar_p)
_d.NewWinPos.restype = None
_d.NewWinPos.argtypes = (_p, _i, _i)
_d.NewWinSize.restype = None
_d.NewWinSize.argtypes = (_p, _i, _i)
_d.NewWinFlags.restype = None
_d.NewWinFlags.argtypes = (_p, _u64)
_d.WindowSetTransparentRects.restype = _i

class _RECT(_c.Structure):
    _fields_ = (("left", _c.c_long), ("top", _c.c_long),
                ("right", _c.c_long), ("bottom", _c.c_long))

_d.WindowSetTransparentRects.argtypes = (_p, _c.POINTER(_RECT), _c.c_uint)
_d.WindowClearTransparentRects.restype = _i
_d.WindowClearTransparentRects.argtypes = (_p,)
_d.WindowSetCursor.restype = _i
_d.WindowSetCursor.argtypes = (_p, _c.c_int32)
_d.WindowSetCursorFile.restype = _i
_d.WindowSetCursorFile.argtypes = (_p, _c.c_wchar_p)
_d.WindowResetCursor.restype = _i
_d.WindowResetCursor.argtypes = (_p,)
_d.WindowGetCursor.restype = _i
_d.WindowGetCursor.argtypes = (_p, _c.POINTER(_c.c_int32))
RECT = _RECT

# MAX API — direct DLL function pointers.
# API diretta: puntatori ctypes alle funzioni native.
# PYTHON POINTER. Create a window.
Window = _d.Window
# PYTHON POINTER. Call WindowClose directly in the DLL.
WindowClose = _d.WindowClose
# PYTHON POINTER. Call NewWinParent directly in the DLL.
NewWinParent = _d.NewWinParent
# PYTHON POINTER. Call NewWinTitle directly in the DLL.
NewWinTitle = _d.NewWinTitle
# PYTHON POINTER. Call NewWinPos directly in the DLL.
NewWinPos = _d.NewWinPos
# PYTHON POINTER. Call NewWinSize directly in the DLL.
NewWinSize = _d.NewWinSize
# PYTHON POINTER. Call NewWinFlags directly in the DLL.
NewWinFlags = _d.NewWinFlags
WindowSetTransparentRects = _d.WindowSetTransparentRects
WindowClearTransparentRects = _d.WindowClearTransparentRects
WindowSetCursor = _d.WindowSetCursor
WindowSetCursorFile = _d.WindowSetCursorFile
WindowResetCursor = _d.WindowResetCursor
WindowGetCursor = _d.WindowGetCursor

PBE_CURSOR_NONE = -1
PBE_CURSOR_ARROW = 0
PBE_CURSOR_IBEAM = 1
PBE_CURSOR_WAIT = 2
PBE_CURSOR_CROSS = 3
PBE_CURSOR_UPARROW = 4
PBE_CURSOR_SIZENWSE = 5
PBE_CURSOR_SIZENESW = 6
PBE_CURSOR_SIZEWE = 7
PBE_CURSOR_SIZENS = 8
PBE_CURSOR_SIZEALL = 9
PBE_CURSOR_NO = 10
PBE_CURSOR_HAND = 11
PBE_CURSOR_APPSTARTING = 12
PBE_CURSOR_HELP = 13
PBE_CURSOR_CUSTOM = 100

PBE_CURSOR_DEFAULT = PBE_CURSOR_ARROW
PBE_CURSOR_HIDDEN = PBE_CURSOR_NONE
PBE_CURSOR_POINTER = PBE_CURSOR_HAND
PBE_CURSOR_TEXT = PBE_CURSOR_IBEAM
PBE_CURSOR_MOVE = PBE_CURSOR_SIZEALL
PBE_CURSOR_NOT_ALLOWED = PBE_CURSOR_NO

_CURSOR_NAMES = {
    "none": PBE_CURSOR_NONE,
    "hidden": PBE_CURSOR_NONE,
    "hide": PBE_CURSOR_NONE,
    "arrow": PBE_CURSOR_ARROW,
    "default": PBE_CURSOR_ARROW,
    "ibeam": PBE_CURSOR_IBEAM,
    "text": PBE_CURSOR_IBEAM,
    "wait": PBE_CURSOR_WAIT,
    "busy": PBE_CURSOR_WAIT,
    "cross": PBE_CURSOR_CROSS,
    "crosshair": PBE_CURSOR_CROSS,
    "uparrow": PBE_CURSOR_UPARROW,
    "sizenwse": PBE_CURSOR_SIZENWSE,
    "sizenesw": PBE_CURSOR_SIZENESW,
    "sizewe": PBE_CURSOR_SIZEWE,
    "ew": PBE_CURSOR_SIZEWE,
    "sizens": PBE_CURSOR_SIZENS,
    "ns": PBE_CURSOR_SIZENS,
    "sizeall": PBE_CURSOR_SIZEALL,
    "move": PBE_CURSOR_SIZEALL,
    "no": PBE_CURSOR_NO,
    "not_allowed": PBE_CURSOR_NO,
    "forbidden": PBE_CURSOR_NO,
    "hand": PBE_CURSOR_HAND,
    "pointer": PBE_CURSOR_HAND,
    "appstarting": PBE_CURSOR_APPSTARTING,
    "progress": PBE_CURSOR_APPSTARTING,
    "help": PBE_CURSOR_HELP,
}

HWND = _p
FLAG = _u64

WS_OVERLAPPED = 0x00000000
WS_POPUP = 0x80000000
WS_CHILD = 0x40000000
WS_MINIMIZE = 0x20000000
WS_VISIBLE = 0x10000000
WS_DISABLED = 0x08000000
WS_CLIPSIBLINGS = 0x04000000
WS_CLIPCHILDREN = 0x02000000
WS_MAXIMIZE = 0x01000000
WS_BORDER = 0x00800000
WS_DLGFRAME = 0x00400000
WS_CAPTION = 0x00C00000
WS_VSCROLL = 0x00200000
WS_HSCROLL = 0x00100000
WS_SYSMENU = 0x00080000
WS_THICKFRAME = 0x00040000
WS_GROUP = 0x00020000
WS_TABSTOP = 0x00010000
WS_MINIMIZEBOX = 0x00020000
WS_MAXIMIZEBOX = 0x00010000

WS_SIZEBOX = WS_THICKFRAME
WS_TILED = WS_OVERLAPPED
WS_ICONIC = WS_MINIMIZE
WS_OVERLAPPEDWINDOW = WS_CAPTION | WS_SYSMENU | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX
WS_TILEDWINDOW = WS_OVERLAPPEDWINDOW
WS_POPUPWINDOW = WS_POPUP | WS_BORDER | WS_SYSMENU
WS_CHILDWINDOW = WS_CHILD
WS_FIXEDWINDOW = WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX
WS_BORDERLESS = WS_POPUP

WS_EX_DLGMODALFRAME = 0x00000001 << 32
WS_EX_NOPARENTNOTIFY = 0x00000004 << 32
WS_EX_TOPMOST = 0x00000008 << 32
WS_EX_ACCEPTFILES = 0x00000010 << 32
WS_EX_TRANSPARENT = 0x00000020 << 32
WS_EX_MDICHILD = 0x00000040 << 32
WS_EX_TOOLWINDOW = 0x00000080 << 32
WS_EX_WINDOWEDGE = 0x00000100 << 32
WS_EX_CLIENTEDGE = 0x00000200 << 32
WS_EX_CONTEXTHELP = 0x00000400 << 32
WS_EX_NOREDIRECTIONBITMAP = 0x00200000 << 32
WS_EX_LEFT = 0x00000000 << 32
WS_EX_RIGHTSCROLLBAR = 0x00000000 << 32
WS_EX_LTRREADING = 0x00000000 << 32
WS_EX_RIGHT = 0x00001000 << 32
WS_EX_RTLREADING = 0x00002000 << 32
WS_EX_LEFTSCROLLBAR = 0x00004000 << 32
WS_EX_CONTROLPARENT = 0x00010000 << 32
WS_EX_STATICEDGE = 0x00020000 << 32
WS_EX_APPWINDOW = 0x00040000 << 32
WS_EX_LAYERED = 0x00080000 << 32
WS_EX_NOINHERITLAYOUT = 0x00100000 << 32
WS_EX_LAYOUTRTL = 0x00400000 << 32
WS_EX_COMPOSITED = 0x02000000 << 32
WS_EX_NOACTIVATE = 0x08000000 << 32

WS_EX_OVERLAPPEDWINDOW = WS_EX_WINDOWEDGE | WS_EX_CLIENTEDGE
WS_EX_PALETTEWINDOW = WS_EX_WINDOWEDGE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST

PBE_FULLSCREEN = 0x00000002 << 32
PBE_CENTER = 0x00000800 << 32
PBE_CLIENTSIZE = 0x00008000 << 32
PBE_HIDECURSOR = 0x00800000 << 32
PBE_NOPAINT = 0x01000000 << 32
PBE_CLICKTHROUGH = 0x10000000 << 32

PBE_WINDOWED = WS_OVERLAPPEDWINDOW | WS_VISIBLE | WS_CLIPCHILDREN | WS_CLIPSIBLINGS | WS_EX_APPWINDOW | PBE_CLIENTSIZE | PBE_CENTER
PBE_RESIZABLE = PBE_WINDOWED
PBE_STANDARD = PBE_WINDOWED
PBE_FIXED = WS_FIXEDWINDOW | WS_VISIBLE | WS_CLIPCHILDREN | WS_CLIPSIBLINGS | WS_EX_APPWINDOW | PBE_CLIENTSIZE | PBE_CENTER
PBE_BORDERLESS = WS_POPUP | WS_VISIBLE | WS_CLIPCHILDREN | WS_CLIPSIBLINGS | WS_EX_APPWINDOW | PBE_CLIENTSIZE | PBE_CENTER
PBE_FULL = WS_POPUP | WS_VISIBLE | WS_CLIPCHILDREN | WS_CLIPSIBLINGS | WS_EX_APPWINDOW | WS_EX_TOPMOST | PBE_FULLSCREEN
PBE_GAME_FULLSCREEN = PBE_FULL
PBE_OVERLAY = WS_POPUP | WS_VISIBLE | WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | PBE_CLICKTHROUGH


# NORMAL API — immediate commands forwarded to the Window DLL.
# -----------------------------------------------------------------------------
# NORMAL. Create a native Win32 window.
def FWindow(parent: HWND = None, title: str = "PyBitEngine",
            x: int = 0, y: int = 0, w: int = 800, h: int = 600,
            flags= PBE_WINDOWED) -> HWND:
    return Window(parent, title, x, y, w, h, flags)


# NORMAL. Close a native Win32 window.
def FWindowClose(window: HWND) -> int:
    return WindowClose(window)


# NORMAL. Change a window parent.
def FNewWinParent(window: HWND, new_parent: HWND) -> None:
    NewWinParent(window, new_parent)


# NORMAL. Change a window title.
def FNewWinTitle(window: HWND, new_title: str) -> None:
    NewWinTitle(window, new_title)


# NORMAL. Change a window position.
def FNewWinPos(window: HWND, new_x: int, new_y: int) -> None:
    NewWinPos(window, new_x, new_y)


# NORMAL. Change a window size.
def FNewWinSize(window: HWND, new_w: int, new_h: int) -> None:
    NewWinSize(window, new_w, new_h)


# NORMAL. Change native window flags.
def FNewWinFlags(window: HWND, new_flags: FLAG) -> None:
    NewWinFlags(window, new_flags)


# NORMAL. Set rectangular client areas that reveal the desktop. Coordinates
# are (left, top, right, bottom); an empty sequence restores a rectangular window.
def FWindowSetTransparentRects(window: HWND, rects) -> int:
    if isinstance(window, bool):
        return 1400  # ERROR_INVALID_WINDOW_HANDLE
    try:
        values = tuple(rects)
        packed = []
        for rect in values:
            coords = tuple(rect)
            if len(coords) != 4 or any(isinstance(c, bool) for c in coords):
                return 87  # ERROR_INVALID_PARAMETER
            vals = tuple(_operator.index(c) for c in coords)
            if any(v < -0x80000000 or v > 0x7FFFFFFF for v in vals):
                return 87  # ERROR_INVALID_PARAMETER
            packed.append(_RECT(*vals))
    except (TypeError, ValueError, OverflowError):
        return 87  # ERROR_INVALID_PARAMETER
    native_rects = (_RECT * len(packed))(*packed) if packed else None
    return WindowSetTransparentRects(window, native_rects, len(packed))


def FWindowClearTransparentRects(window: HWND) -> int:
    return WindowClearTransparentRects(window)


# NORMAL. Set the window mouse cursor using a PBE_CURSOR_* constant, a preset
# name string (e.g. "hand", "pointer", "ibeam", "cross", "wait", "arrow",
# "none"), or a path to a .cur/.ani cursor file.
def FWindowSetCursor(window: HWND, cursor=PBE_CURSOR_ARROW) -> int:
    if isinstance(window, bool):
        return 1400  # ERROR_INVALID_WINDOW_HANDLE
    if isinstance(cursor, bool):
        return 87  # ERROR_INVALID_PARAMETER
    if isinstance(cursor, _os.PathLike):
        return FWindowSetCursorFile(window, cursor)
    if isinstance(cursor, str):
        key = cursor.strip().lower()
        if key in _CURSOR_NAMES:
            return int(WindowSetCursor(window, _CURSOR_NAMES[key]))
        if key.endswith((".cur", ".ani")) or _os.path.exists(cursor):
            return FWindowSetCursorFile(window, cursor)
        return 87  # ERROR_INVALID_PARAMETER
    try:
        cid = _operator.index(cursor)
    except (TypeError, ValueError, OverflowError):
        return 87  # ERROR_INVALID_PARAMETER
    if cid < -0x80000000 or cid > 0x7FFFFFFF:
        return 87  # ERROR_INVALID_PARAMETER
    return int(WindowSetCursor(window, cid))


# NORMAL. Set the window mouse cursor from a .cur or .ani file.
def FWindowSetCursorFile(window: HWND, path) -> int:
    if isinstance(window, bool):
        return 1400  # ERROR_INVALID_WINDOW_HANDLE
    try:
        normalized = _os.fsdecode(_os.fspath(path))
    except (TypeError, ValueError, OSError):
        return 87  # ERROR_INVALID_PARAMETER
    if not normalized or "\0" in normalized:
        return 87  # ERROR_INVALID_PARAMETER
    return int(WindowSetCursorFile(window, normalized))


# NORMAL. Reset the window mouse cursor back to the default arrow.
def FWindowResetCursor(window: HWND) -> int:
    if isinstance(window, bool):
        return 1400  # ERROR_INVALID_WINDOW_HANDLE
    return int(WindowResetCursor(window))


# NORMAL. Return the current PBE_CURSOR_* ID for the window, or None on error.
def FWindowGetCursor(window: HWND) -> int | None:
    if isinstance(window, bool):
        return None
    out = _c.c_int32(0)
    rc = int(WindowGetCursor(window, _c.byref(out)))
    return int(out.value) if rc == 0 else None


# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_WINDOW_LIMIT_WINDOWS = 0
PBE_WINDOW_LIMIT_TRANSPARENT_RECTS = 1

WindowSetLimit = _d.WindowSetLimit
WindowSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
WindowSetLimit.restype = _c.c_int32

WindowGetLimit = _d.WindowGetLimit
WindowGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
WindowGetLimit.restype = _c.c_int32

WindowReserve = _d.WindowReserve
WindowReserve.argtypes = (_c.c_uint32,)
WindowReserve.restype = _c.c_int32

WindowMemoryStats = _d.WindowMemoryStats
WindowMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
WindowMemoryStats.restype = _c.c_int32

from .PBE_COMMON import PBE_ERR_INVALID_ARG as _PBE_ERR_INVALID_ARG, _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FWindowSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return _PBE_ERR_INVALID_ARG
    return int(WindowSetLimit(k, v))


def FWindowGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return _PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(WindowGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FWindowReserve(transparent_rects: int = 0) -> int:
    t = _mem_u64(transparent_rects)
    if t is None or t > 0xFFFFFFFF:
        return _PBE_ERR_INVALID_ARG
    return int(WindowReserve(t))


def FWindowMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    WindowMemoryStats(out)
    return _mem_stats_dict(out)


WindowMemoryPeakBytes = _d.WindowMemoryPeakBytes
WindowMemoryPeakBytes.argtypes = ()
WindowMemoryPeakBytes.restype = _u64

WindowSetClipboard = _d.WindowSetClipboard
WindowSetClipboard.argtypes = (_p, _c.c_wchar_p)
WindowSetClipboard.restype = _c.c_int32

WindowGetClipboard = _d.WindowGetClipboard
WindowGetClipboard.argtypes = (_p, _c.c_wchar_p, _c.c_uint32, _c.POINTER(_c.c_uint32))
WindowGetClipboard.restype = _c.c_int32


def FWindowMemoryPeakBytes() -> int:
    return int(WindowMemoryPeakBytes())


def FWindowSetClipboard(text: str, window: HWND = None) -> int:
    if isinstance(window, bool) or text is None:
        return _PBE_ERR_INVALID_ARG
    s = str(text)
    if "\0" in s:
        return _PBE_ERR_INVALID_ARG
    return int(WindowSetClipboard(window, s))


def FWindowGetClipboard(window: HWND = None) -> str | None:
    if isinstance(window, bool):
        return None
    out_len = _c.c_uint32(0)
    rc = int(WindowGetClipboard(window, None, 0, _c.byref(out_len)))
    if rc != 0:
        return None
    need = int(out_len.value)
    if need == 0:
        return ""
    buf = _c.create_unicode_buffer(need + 1)
    rc = int(WindowGetClipboard(window, buf, need + 1, _c.byref(out_len)))
    return buf.value if rc == 0 else None


# --- Second-pass: Full Windowing APIs ---
WindowSetIcon = _d.WindowSetIcon
WindowSetIcon.argtypes = (_p, _c.c_wchar_p)
WindowSetIcon.restype = _c.c_int32

WindowSetMinMaxSize = _d.WindowSetMinMaxSize
WindowSetMinMaxSize.argtypes = (_p, _c.c_int32, _c.c_int32, _c.c_int32, _c.c_int32)
WindowSetMinMaxSize.restype = _c.c_int32

WindowMinimize = _d.WindowMinimize
WindowMinimize.argtypes = (_p,)
WindowMinimize.restype = _c.c_int32

WindowMaximize = _d.WindowMaximize
WindowMaximize.argtypes = (_p,)
WindowMaximize.restype = _c.c_int32

WindowRestore = _d.WindowRestore
WindowRestore.argtypes = (_p,)
WindowRestore.restype = _c.c_int32

WindowFocus = _d.WindowFocus
WindowFocus.argtypes = (_p,)
WindowFocus.restype = _c.c_int32

WindowSetOpacity = _d.WindowSetOpacity
WindowSetOpacity.argtypes = (_p, _c.c_float)
WindowSetOpacity.restype = _c.c_int32

WindowFlash = _d.WindowFlash
WindowFlash.argtypes = (_p, _c.c_int32)
WindowFlash.restype = _c.c_int32

WindowLockCursor = _d.WindowLockCursor
WindowLockCursor.argtypes = (_p, _c.c_int32)
WindowLockCursor.restype = _c.c_int32

WindowGetMonitors = _d.WindowGetMonitors
WindowGetMonitors.argtypes = (_c.POINTER(_c.c_int32), _c.c_uint32, _c.POINTER(_c.c_uint32))
WindowGetMonitors.restype = _c.c_int32


def FWindowSetIcon(window: HWND, path: str | None) -> int:
    if isinstance(window, bool):
        return _PBE_ERR_INVALID_ARG
    return int(WindowSetIcon(window, str(path) if path else None))


def FWindowSetMinMaxSize(window: HWND, min_w: int = 0, min_h: int = 0,
                         max_w: int = 0, max_h: int = 0) -> int:
    if isinstance(window, bool):
        return _PBE_ERR_INVALID_ARG
    return int(WindowSetMinMaxSize(window, int(min_w), int(min_h), int(max_w), int(max_h)))


def FWindowMinimize(window: HWND) -> int:
    return _PBE_ERR_INVALID_ARG if isinstance(window, bool) else int(WindowMinimize(window))


def FWindowMaximize(window: HWND) -> int:
    return _PBE_ERR_INVALID_ARG if isinstance(window, bool) else int(WindowMaximize(window))


def FWindowRestore(window: HWND) -> int:
    return _PBE_ERR_INVALID_ARG if isinstance(window, bool) else int(WindowRestore(window))


def FWindowFocus(window: HWND) -> int:
    return _PBE_ERR_INVALID_ARG if isinstance(window, bool) else int(WindowFocus(window))


def FWindowSetOpacity(window: HWND, opacity: float) -> int:
    if isinstance(window, bool):
        return _PBE_ERR_INVALID_ARG
    try:
        return int(WindowSetOpacity(window, float(opacity)))
    except (TypeError, ValueError, OverflowError):
        return _PBE_ERR_INVALID_ARG


def FWindowFlash(window: HWND, count: int = 3) -> int:
    if isinstance(window, bool):
        return _PBE_ERR_INVALID_ARG
    return int(WindowFlash(window, int(count)))


def FWindowLockCursor(window: HWND, locked: bool) -> int:
    if isinstance(window, bool):
        return _PBE_ERR_INVALID_ARG
    return int(WindowLockCursor(window, 1 if locked else 0))


def FWindowGetMonitors() -> list[dict]:
    count = _c.c_uint32(0)
    WindowGetMonitors(None, 0, _c.byref(count))
    n = int(count.value)
    if n <= 0:
        return []
    buf = (_c.c_int32 * (n * 11))()
    WindowGetMonitors(buf, n, _c.byref(count))
    actual = min(int(count.value), n)
    out = []
    for i in range(actual):
        base = i * 11
        out.append({
            "x": int(buf[base + 0]),
            "y": int(buf[base + 1]),
            "w": int(buf[base + 2]),
            "h": int(buf[base + 3]),
            "work_x": int(buf[base + 4]),
            "work_y": int(buf[base + 5]),
            "work_w": int(buf[base + 6]),
            "work_h": int(buf[base + 7]),
            "dpi": int(buf[base + 8]),
            "refresh_hz": int(buf[base + 9]),
            "primary": bool(buf[base + 10]),
        })
    return out
