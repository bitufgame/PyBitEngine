"""Eventi Win32 nativi: i puntatori senza F sono le funzioni DLL; F* gestisce callback Python."""
import ctypes as _c
import operator as _operator
import os as _os
import threading as _threading

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_window.dll"
    )
)

_p = _c.c_void_p
_i = _c.c_int
_i32 = _c.c_int32
_u32 = _c.c_uint32
_ip = _c.c_ssize_t
_u64 = _c.c_uint64

# ABI nativa: funzioni esportate direttamente dalla DLL.
_d.NewKeyEvent.restype = _u64
_d.NewKeyEvent.argtypes = (_i, _i, _p, _p)
_d.NewMouseEvent.restype = _u64
_d.NewMouseEvent.argtypes = (_i, _ip, _i, _p)
_d.NewWindowEvent.restype = _u64
_d.NewWindowEvent.argtypes = (_i, _p, _p)
_d.NewRectWindowEvent.restype = _u64
_d.NewRectWindowEvent.argtypes = (_i, _i, _p)

_d.EventKeyAdd.restype = _u64
_d.EventKeyAdd.argtypes = (_p, _i, _i, _p)
_d.EventMouseAdd.restype = _u64
_d.EventMouseAdd.argtypes = (_p, _i, _i, _p)
_d.EventMouseMoveAdd.restype = _u64
_d.EventMouseMoveAdd.argtypes = (_p, _p)
_d.EventMouseWheelAdd.restype = _u64
_d.EventMouseWheelAdd.argtypes = (_p, _p)
_d.EventMouseHWheelAdd.restype = _u64
_d.EventMouseHWheelAdd.argtypes = (_p, _p)
_d.EventMouseEnterAdd.restype = _u64
_d.EventMouseEnterAdd.argtypes = (_p, _p)
_d.EventMouseLeaveAdd.restype = _u64
_d.EventMouseLeaveAdd.argtypes = (_p, _p)
_d.EventWidgetMouseAdd.restype = _u64
_d.EventWidgetMouseAdd.argtypes = (_u32, _i32, _i, _i, _p)
_d.EventWidgetMouseMoveAdd.restype = _u64
_d.EventWidgetMouseMoveAdd.argtypes = (_u32, _i32, _p)
_d.EventWidgetMouseWheelAdd.restype = _u64
_d.EventWidgetMouseWheelAdd.argtypes = (_u32, _i32, _p)
_d.EventWidgetMouseHWheelAdd.restype = _u64
_d.EventWidgetMouseHWheelAdd.argtypes = (_u32, _i32, _p)
_d.EventWidgetMouseEnterAdd.restype = _u64
_d.EventWidgetMouseEnterAdd.argtypes = (_u32, _i32, _p)
_d.EventWidgetMouseLeaveAdd.restype = _u64
_d.EventWidgetMouseLeaveAdd.argtypes = (_u32, _i32, _p)
_d.EventMousePos.restype = _i
_d.EventMousePos.argtypes = (_p, _c.POINTER(_i), _c.POINTER(_i))
_d.EventWidgetHitTest.restype = _i
_d.EventWidgetHitTest.argtypes = (_p, _u32, _i32, _i, _i)
_d.EventWidgetIsHovered.restype = _i
_d.EventWidgetIsHovered.argtypes = (_p, _u32, _i32)
_d.EventRemove.restype = _i
_d.EventRemove.argtypes = (_u64,)
_d.EventRemoveWindow.restype = _i
_d.EventRemoveWindow.argtypes = (_p,)
_d.EventSetReleaseHook.restype = None
_d.EventSetReleaseHook.argtypes = (_p,)
_d.EventLastError.restype = _i
_d.EventLastError.argtypes = ()

# MAX API — direct DLL function pointers.
# API diretta: questi nomi sono i puntatori ctypes originali.
# PYTHON POINTER. Call NewKeyEvent directly in the DLL.
NewKeyEvent = _d.NewKeyEvent
# PYTHON POINTER. Call NewMouseEvent directly in the DLL.
NewMouseEvent = _d.NewMouseEvent
# PYTHON POINTER. Call NewWindowEvent directly in the DLL.
NewWindowEvent = _d.NewWindowEvent
# PYTHON POINTER. Call NewRectWindowEvent directly in the DLL.
NewRectWindowEvent = _d.NewRectWindowEvent
# PYTHON POINTER. Call EventKeyAdd directly in the DLL.
EventKeyAdd = _d.EventKeyAdd
# PYTHON POINTER. Call EventMouseAdd directly in the DLL.
EventMouseAdd = _d.EventMouseAdd
# PYTHON POINTER. Call EventMouseMoveAdd directly in the DLL.
EventMouseMoveAdd = _d.EventMouseMoveAdd
# PYTHON POINTER. Call EventMouseWheelAdd directly in the DLL.
EventMouseWheelAdd = _d.EventMouseWheelAdd
# PYTHON POINTER. Call EventMouseHWheelAdd directly in the DLL.
EventMouseHWheelAdd = _d.EventMouseHWheelAdd
# PYTHON POINTER. Call EventMouseEnterAdd directly in the DLL.
EventMouseEnterAdd = _d.EventMouseEnterAdd
# PYTHON POINTER. Call EventMouseLeaveAdd directly in the DLL.
EventMouseLeaveAdd = _d.EventMouseLeaveAdd
# PYTHON POINTER. Call EventWidgetMouseAdd directly in the DLL.
EventWidgetMouseAdd = _d.EventWidgetMouseAdd
# PYTHON POINTER. Call EventWidgetMouseMoveAdd directly in the DLL.
EventWidgetMouseMoveAdd = _d.EventWidgetMouseMoveAdd
# PYTHON POINTER. Call EventWidgetMouseWheelAdd directly in the DLL.
EventWidgetMouseWheelAdd = _d.EventWidgetMouseWheelAdd
# PYTHON POINTER. Call EventWidgetMouseHWheelAdd directly in the DLL.
EventWidgetMouseHWheelAdd = _d.EventWidgetMouseHWheelAdd
# PYTHON POINTER. Call EventWidgetMouseEnterAdd directly in the DLL.
EventWidgetMouseEnterAdd = _d.EventWidgetMouseEnterAdd
# PYTHON POINTER. Call EventWidgetMouseLeaveAdd directly in the DLL.
EventWidgetMouseLeaveAdd = _d.EventWidgetMouseLeaveAdd
# PYTHON POINTER. Call EventMousePos directly in the DLL.
EventMousePos = _d.EventMousePos
# PYTHON POINTER. Call EventWidgetHitTest directly in the DLL.
EventWidgetHitTest = _d.EventWidgetHitTest
# PYTHON POINTER. Call EventWidgetIsHovered directly in the DLL.
EventWidgetIsHovered = _d.EventWidgetIsHovered
# PYTHON POINTER. Call EventRemove directly in the DLL.
RemoveEvent = _d.EventRemove
EventRemove = RemoveEvent
# PYTHON POINTER. Call EventRemoveWindow directly in the DLL.
RemoveWindowEvents = _d.EventRemoveWindow
EventRemoveWindow = RemoveWindowEvents
# PYTHON POINTER. Call EventSetReleaseHook directly in the DLL.
EventSetReleaseHook = _d.EventSetReleaseHook
# PYTHON POINTER. Call EventLastError directly in the DLL.
EventLastError = _d.EventLastError

# ---------------------------------------------------------
# Numeri della tastiera principale (0-9)
# ---------------------------------------------------------

KEY_0 = 0x30
KEY_1 = 0x31
KEY_2 = 0x32
KEY_3 = 0x33
KEY_4 = 0x34
KEY_5 = 0x35
KEY_6 = 0x36
KEY_7 = 0x37
KEY_8 = 0x38
KEY_9 = 0x39


# ---------------------------------------------------------
# Lettere (A-Z)
# ---------------------------------------------------------

KEY_A = 0x41
KEY_B = 0x42
KEY_C = 0x43
KEY_D = 0x44
KEY_E = 0x45
KEY_F = 0x46
KEY_G = 0x47
KEY_H = 0x48
KEY_I = 0x49
KEY_J = 0x4A
KEY_K = 0x4B
KEY_L = 0x4C
KEY_M = 0x4D
KEY_N = 0x4E
KEY_O = 0x4F
KEY_P = 0x50
KEY_Q = 0x51
KEY_R = 0x52
KEY_S = 0x53
KEY_T = 0x54
KEY_U = 0x55
KEY_V = 0x56
KEY_W = 0x57
KEY_X = 0x58
KEY_Y = 0x59
KEY_Z = 0x5A


# ---------------------------------------------------------
# Alias minuscoli delle lettere
# ---------------------------------------------------------

KEY_a = KEY_A
KEY_b = KEY_B
KEY_c = KEY_C
KEY_d = KEY_D
KEY_e = KEY_E
KEY_f = KEY_F
KEY_g = KEY_G
KEY_h = KEY_H
KEY_i = KEY_I
KEY_j = KEY_J
KEY_k = KEY_K
KEY_l = KEY_L
KEY_m = KEY_M
KEY_n = KEY_N
KEY_o = KEY_O
KEY_p = KEY_P
KEY_q = KEY_Q
KEY_r = KEY_R
KEY_s = KEY_S
KEY_t = KEY_T
KEY_u = KEY_U
KEY_v = KEY_V
KEY_w = KEY_W
KEY_x = KEY_X
KEY_y = KEY_Y
KEY_z = KEY_Z


# ---------------------------------------------------------
# Tasti funzione (F1-F24)
# ---------------------------------------------------------

KEY_F1 = 0x70
KEY_F2 = 0x71
KEY_F3 = 0x72
KEY_F4 = 0x73
KEY_F5 = 0x74
KEY_F6 = 0x75
KEY_F7 = 0x76
KEY_F8 = 0x77
KEY_F9 = 0x78
KEY_F10 = 0x79
KEY_F11 = 0x7A
KEY_F12 = 0x7B
KEY_F13 = 0x7C
KEY_F14 = 0x7D
KEY_F15 = 0x7E
KEY_F16 = 0x7F
KEY_F17 = 0x80
KEY_F18 = 0x81
KEY_F19 = 0x82
KEY_F20 = 0x83
KEY_F21 = 0x84
KEY_F22 = 0x85
KEY_F23 = 0x86
KEY_F24 = 0x87


# ---------------------------------------------------------
# Tasti IME (input multilingua Windows)
# ---------------------------------------------------------

KEY_KANA = 0x15
KEY_HANGUL = 0x15
KEY_IME_ON = 0x16
KEY_JUNJA = 0x17
KEY_FINAL = 0x18
KEY_HANJA = 0x19
KEY_KANJI = 0x19
KEY_IME_OFF = 0x1A
KEY_CONVERT = 0x1C
KEY_NONCONVERT = 0x1D
KEY_ACCEPT = 0x1E
KEY_MODECHANGE = 0x1F


# ---------------------------------------------------------
# Altri Virtual-Key Windows mancanti
# ---------------------------------------------------------

KEY_CANCEL = 0x03
KEY_NONAME = 0xFC


# ---------------------------------------------------------
# Gamepad Virtual-Key Windows
# ---------------------------------------------------------

KEY_GAMEPAD_A = 0xC3
KEY_GAMEPAD_B = 0xC4
KEY_GAMEPAD_X = 0xC5
KEY_GAMEPAD_Y = 0xC6

KEY_GAMEPAD_RIGHT_SHOULDER = 0xC7
KEY_GAMEPAD_LEFT_SHOULDER = 0xC8

KEY_GAMEPAD_LEFT_TRIGGER = 0xC9
KEY_GAMEPAD_RIGHT_TRIGGER = 0xCA

KEY_GAMEPAD_DPAD_UP = 0xCB
KEY_GAMEPAD_DPAD_DOWN = 0xCC
KEY_GAMEPAD_DPAD_LEFT = 0xCD
KEY_GAMEPAD_DPAD_RIGHT = 0xCE

KEY_GAMEPAD_MENU = 0xCF
KEY_GAMEPAD_VIEW = 0xD0

KEY_GAMEPAD_LEFT_THUMBSTICK_BUTTON = 0xD1
KEY_GAMEPAD_RIGHT_THUMBSTICK_BUTTON = 0xD2

KEY_GAMEPAD_LEFT_THUMBSTICK_UP = 0xD3
KEY_GAMEPAD_LEFT_THUMBSTICK_DOWN = 0xD4
KEY_GAMEPAD_LEFT_THUMBSTICK_RIGHT = 0xD5
KEY_GAMEPAD_LEFT_THUMBSTICK_LEFT = 0xD6

KEY_GAMEPAD_RIGHT_THUMBSTICK_UP = 0xD7
KEY_GAMEPAD_RIGHT_THUMBSTICK_DOWN = 0xD8
KEY_GAMEPAD_RIGHT_THUMBSTICK_RIGHT = 0xD9
KEY_GAMEPAD_RIGHT_THUMBSTICK_LEFT = 0xDA


EVENT_PRESS = 1
EVENT_RELEASE = 2
EVENT_REPEAT = 3
EVENT_CLICKED = 4

MOUSE_NONE = 0
MOUSE_LEFT = 1
MOUSE_RIGHT = 2
MOUSE_MIDDLE = 3
MOUSE_X1 = 4
MOUSE_X2 = 5

MOUSE_MOTION = 1
MOUSE_CLICKED = 2
MOUSE_CLICK_PRESS = 3
MOUSE_CLICK_RELEASE = 4
MOUSE_DRAG_DROP = 5

MOUSE_MOVE = MOUSE_MOTION
MOUSE_PRESS = MOUSE_CLICK_PRESS
MOUSE_RELEASE = MOUSE_CLICK_RELEASE
MOUSE_DRAG = MOUSE_DRAG_DROP

WINDOW_ACTIVE = 1
WINDOW_INACTIVE = 2
WINDOW_RESIZE = 3
WINDOW_RESIZE_START = 4
WINDOW_RESIZE_END = 5

WINDOW_ACTIVATE = WINDOW_ACTIVE
WINDOW_DEACTIVATE = WINDOW_INACTIVE
WINDOW_RESIZING = WINDOW_RESIZE

RECT_WINDOW_TOUCH = 0x01
RECT_WINDOW_EXIT = 0x02
RECT_WINDOW_WITH_INFO = 0x04
RECT_WINDOW_NO_INFO = 0x08

PBE_WIDGET_RECT = 0
PBE_WIDGET_TEXT = 1
PBE_WIDGET_SPRITE = 2
PBE_WIDGET_GIF = 2
PBE_WIDGET_MEDIA = PBE_WIDGET_GIF
PBE_WIDGET_LINE = 3

PBE_EV_OK = 0
PBE_EV_NOT_FOUND = -3
PBE_EV_OUT_OF_MEMORY = -4
PBE_EV_INVALID_ARG = -5
PBE_EV_WRONG_THREAD = -6
PBE_EV_POST_FAILED = -7
PBE_TARGET_PRIMARY = -(1 << 63)  # target=None per i puntatori diretti NewMouseEvent

# Virtual-Key Windows. I nomi KEY_* sono alias immediati dei codici VK.
KEY_BACK = 0x08
KEY_TAB = 0x09
KEY_CLEAR = 0x0C
KEY_RETURN = 0x0D
KEY_SHIFT = 0x10
KEY_CONTROL = 0x11
KEY_MENU = 0x12
KEY_PAUSE = 0x13
KEY_CAPSLOCK = 0x14
KEY_ESCAPE = 0x1B
KEY_SPACE = 0x20
KEY_PAGEUP = 0x21
KEY_PAGEDOWN = 0x22
KEY_END = 0x23
KEY_HOME = 0x24
KEY_LEFT = 0x25
KEY_UP = 0x26
KEY_RIGHT = 0x27
KEY_DOWN = 0x28
KEY_SELECT = 0x29
KEY_PRINT = 0x2A
KEY_EXECUTE = 0x2B
KEY_SNAPSHOT = 0x2C
KEY_INSERT = 0x2D
KEY_DELETE = 0x2E
KEY_HELP = 0x2F
KEY_LWIN = 0x5B
KEY_RWIN = 0x5C
KEY_APPS = 0x5D
KEY_SLEEP = 0x5F
KEY_NUMPAD0 = 0x60
KEY_NUMPAD1 = 0x61
KEY_NUMPAD2 = 0x62
KEY_NUMPAD3 = 0x63
KEY_NUMPAD4 = 0x64
KEY_NUMPAD5 = 0x65
KEY_NUMPAD6 = 0x66
KEY_NUMPAD7 = 0x67
KEY_NUMPAD8 = 0x68
KEY_NUMPAD9 = 0x69
KEY_MULTIPLY = 0x6A
KEY_ADD = 0x6B
KEY_SEPARATOR = 0x6C
KEY_SUBTRACT = 0x6D
KEY_DECIMAL = 0x6E
KEY_DIVIDE = 0x6F
KEY_NUMLOCK = 0x90
KEY_SCROLL = 0x91
KEY_LSHIFT = 0xA0
KEY_RSHIFT = 0xA1
KEY_LCONTROL = 0xA2
KEY_RCONTROL = 0xA3
KEY_LMENU = 0xA4
KEY_RMENU = 0xA5
KEY_BROWSER_BACK = 0xA6
KEY_BROWSER_FORWARD = 0xA7
KEY_BROWSER_REFRESH = 0xA8
KEY_BROWSER_STOP = 0xA9
KEY_BROWSER_SEARCH = 0xAA
KEY_BROWSER_FAVORITES = 0xAB
KEY_BROWSER_HOME = 0xAC
KEY_VOLUME_MUTE = 0xAD
KEY_VOLUME_DOWN = 0xAE
KEY_VOLUME_UP = 0xAF
KEY_MEDIA_NEXT = 0xB0
KEY_MEDIA_PREV = 0xB1
KEY_MEDIA_STOP = 0xB2
KEY_MEDIA_PLAY_PAUSE = 0xB3
KEY_LAUNCH_MAIL = 0xB4
KEY_LAUNCH_MEDIA = 0xB5
KEY_LAUNCH_APP1 = 0xB6
KEY_LAUNCH_APP2 = 0xB7
KEY_OEM_1 = 0xBA
KEY_OEM_PLUS = 0xBB
KEY_OEM_COMMA = 0xBC
KEY_OEM_MINUS = 0xBD
KEY_OEM_PERIOD = 0xBE
KEY_OEM_2 = 0xBF
KEY_OEM_3 = 0xC0
KEY_OEM_4 = 0xDB
KEY_OEM_5 = 0xDC
KEY_OEM_6 = 0xDD
KEY_OEM_7 = 0xDE
KEY_OEM_8 = 0xDF
KEY_OEM_102 = 0xE2
KEY_PROCESSKEY = 0xE5
KEY_PACKET = 0xE7
KEY_ATTN = 0xF6
KEY_CRSEL = 0xF7
KEY_EXSEL = 0xF8
KEY_EREOF = 0xF9
KEY_PLAY = 0xFA
KEY_ZOOM = 0xFB
KEY_PA1 = 0xFD
KEY_OEM_CLEAR = 0xFE
KEY_ESC = KEY_ESCAPE
KEY_ENTER = KEY_RETURN
KEY_NUM = KEY_NUMLOCK
KEY_MAIUS = KEY_SHIFT
KEY_CTRL = KEY_CONTROL
KEY_ALT = KEY_MENU
KEY_LCTRL = KEY_LCONTROL
KEY_RCTRL = KEY_RCONTROL

# La DLL conserva solo puntatori nativi: il dizionario mantiene vivi gli oggetti ctypes.
_callbacks = {}
_callbacks_lock = _threading.RLock()
_CB0 = _c.WINFUNCTYPE(None)
_CB1 = _c.WINFUNCTYPE(None, _i)
_CB2 = _c.WINFUNCTYPE(None, _i, _i)
_CB3 = _c.WINFUNCTYPE(None, _i, _i, _i)
_CB4 = _c.WINFUNCTYPE(None, _i, _i, _i, _i)
_ReleaseHook = _c.WINFUNCTYPE(None, _u64)


# INTERNAL. Release a callback reference after native event removal.
def _release_callback(event_id):
    with _callbacks_lock:
        removed = _callbacks.pop(int(event_id), None)
    del removed


_release_hook = _ReleaseHook(_release_callback)
EventSetReleaseHook(_c.cast(_release_hook, _p))


def _fail_invalid_arg():
    NewKeyEvent(0, 0, None, None)
    return 0


def _checked_c_int(value):
    if isinstance(value, bool):
        raise ValueError("bool non ammesso")
    iv = _operator.index(value)
    if not (-0x80000000 <= iv <= 0x7FFFFFFF):
        raise OverflowError("int32 fuori intervallo")
    return iv


# INTERNAL. Convert a window handle to a native pointer.
def _window_value(window):
    if window is None:
        return None
    if isinstance(window, bool):
        raise ValueError("bool non ammesso come window")
    value = getattr(window, "value", window)
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("bool non ammesso come window")
    iv = _operator.index(value)
    if not (0 <= iv <= 0xFFFFFFFFFFFFFFFF):
        raise OverflowError("window fuori intervallo")
    return _p(iv)


# INTERNAL. Convert an event target to the native target value.
def _target_value(target):
    # INT_PTR_MIN indica la finestra principale; gli altri interi sono HWND
    # validi oppure ID Rect, classificati nativamente tramite IsWindow().
    if target is None:
        return _ip(PBE_TARGET_PRIMARY)
    if isinstance(target, bool):
        raise ValueError("bool non ammesso come target")
    value = getattr(target, "value", target)
    if value is None:
        return _ip(PBE_TARGET_PRIMARY)
    if isinstance(value, bool):
        raise ValueError("bool non ammesso come target")
    iv = _operator.index(value)
    if iv > 0x7FFFFFFFFFFFFFFF and iv <= 0xFFFFFFFFFFFFFFFF:
        iv -= 1 << 64
    if not (-(1 << 63) <= iv <= 0x7FFFFFFFFFFFFFFF):
        raise OverflowError("target fuori intervallo")
    return _ip(iv)


# INTERNAL. Retain a Python callback while the DLL owns its pointer.
def _store_callback(event_id, native_callback):
    event_id = int(event_id)
    if event_id:
        with _callbacks_lock:
            _callbacks[event_id] = native_callback
    return event_id


# INTERNAL. Register and store a callback atomically under _callbacks_lock.
def _register_callback(native_callback, registrar, *args):
    with _callbacks_lock:
        event_id = int(registrar(*args, _c.cast(native_callback, _p)))
        if event_id:
            _callbacks[event_id] = native_callback
        return event_id


# NORMAL API — event registration with Python callback retention.
# -----------------------------------------------------------------------------
# NORMAL. Register a rectangle-window event.
def FNewRectWindowEvent(mask, rect_id, callback):
    target = _checked_widget_target(PBE_WIDGET_RECT, rect_id)
    try:
        if isinstance(mask, bool):
            raise ValueError("event mask non valido")
        mask = _operator.index(mask)
    except (TypeError, ValueError, OverflowError):
        # Pass an intentionally invalid mask so native EventLastError stays in
        # sync with this NORMAL validation failure.
        NewRectWindowEvent(0, 0, None)
        return 0
    valid_masks = (
        RECT_WINDOW_TOUCH | RECT_WINDOW_WITH_INFO,
        RECT_WINDOW_TOUCH | RECT_WINDOW_NO_INFO,
        RECT_WINDOW_EXIT | RECT_WINDOW_WITH_INFO,
        RECT_WINDOW_EXIT | RECT_WINDOW_NO_INFO,
    )
    if target is None or mask not in valid_masks or not callable(callback):
        NewRectWindowEvent(0, 0, None)
        return 0
    _, rect_id = target
    callback_type = _CB1 if mask & RECT_WINDOW_WITH_INFO else _CB0
    native_callback = callback_type(callback)
    return _register_callback(native_callback, NewRectWindowEvent, mask, rect_id)


# NORMAL. Register a keyboard event.
def FNewKeyEvent(event, key, window=None, callback=None):
    if callback is None:
        callback, window = window, None
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        ev = _checked_c_int(event)
        vk = _checked_c_int(key)
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    native_callback = _CB0(callback)
    return _register_callback(native_callback, NewKeyEvent, ev, vk, win)


# NORMAL. Register a mouse event.
def FNewMouseEvent(event, target=None, button=0, callback=None):
    if isinstance(target, tuple) and len(target) == 2:
        if callback is None and callable(button):
            callback = button
            button = MOUSE_NONE if event == MOUSE_MOTION else MOUSE_LEFT
        return FNewWidgetMouseEvent(target[0], target[1], event, button, callback)
    if callback is None and callable(target):
        callback, target = target, None
        button = MOUSE_NONE if event == MOUSE_MOTION else MOUSE_LEFT
    elif callback is None and callable(button):
        callback = button
        button = MOUSE_NONE if event == MOUSE_MOTION else MOUSE_LEFT
    elif event == MOUSE_MOTION and button == 0 and not isinstance(button, bool):
        button = MOUSE_NONE
    elif button == MOUSE_NONE and not isinstance(button, bool) and event != MOUSE_MOTION:
        button = MOUSE_LEFT
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        ev = _checked_c_int(event)
        btn = _checked_c_int(button)
        tgt = _target_value(target)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    callback_type = _CB4 if ev == MOUSE_DRAG_DROP else _CB2
    native_callback = callback_type(callback)
    return _register_callback(
        native_callback, NewMouseEvent, ev, tgt, btn
    )


# NORMAL. Register a window event.
def FNewWindowEvent(event, window=None, callback=None):
    if callback is None:
        callback, window = window, None
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        ev = _checked_c_int(event)
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    callback_type = _CB2 if ev == WINDOW_RESIZE else _CB0
    native_callback = callback_type(callback)
    return _register_callback(native_callback, NewWindowEvent, ev, win)


# NORMAL. Register a mouse-movement event.
def FNewMouseMoveEvent(callback, window=None):
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    native_callback = _CB2(callback)
    return _register_callback(native_callback, EventMouseMoveAdd, win)


# NORMAL. Register a mouse-wheel event.
def FNewMouseWheelEvent(callback, window=None):
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    native_callback = _CB3(callback)
    return _register_callback(native_callback, EventMouseWheelAdd, win)


# NORMAL. Register a horizontal mouse-wheel event.
def FNewMouseHWheelEvent(callback, window=None):
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    native_callback = _CB3(callback)
    return _register_callback(native_callback, EventMouseHWheelAdd, win)


# NORMAL. Register a mouse-enter event.
def FNewMouseEnterEvent(callback, window=None):
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    native_callback = _CB2(callback)
    return _register_callback(native_callback, EventMouseEnterAdd, win)


# NORMAL. Register a mouse-leave event.
def FNewMouseLeaveEvent(callback, window=None):
    if not callable(callback):
        return _fail_invalid_arg()
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    native_callback = _CB0(callback)
    return _register_callback(native_callback, EventMouseLeaveAdd, win)


def _checked_widget_target(object_type, object_id):
    if isinstance(object_type, bool) or isinstance(object_id, bool):
        return None
    try:
        ot = _operator.index(object_type)
        oid = _operator.index(object_id)
    except (TypeError, ValueError, OverflowError):
        return None
    if not (0 <= ot <= 0xFFFFFFFF) or not (-0x80000000 <= oid <= 0x7FFFFFFF):
        return None
    return ot, oid


def _register_widget_callback(object_type, object_id, callback_type, callback, registrar, *extra):
    target = _checked_widget_target(object_type, object_id)
    if target is None or not callable(callback):
        return _fail_invalid_arg()
    try:
        extra_checked = tuple(_checked_c_int(x) for x in extra)
    except (TypeError, ValueError, OverflowError):
        return _fail_invalid_arg()
    ot, oid = target
    with _callbacks_lock:
        native_callback = callback_type(callback)
        event_id = int(registrar(ot, oid, *extra_checked, _c.cast(native_callback, _p)))
        if event_id:
            _callbacks[event_id] = native_callback
        return event_id


# NORMAL. Register a widget-targeted mouse event (0=Rect, 1=Text, 2=Sprite/GIF, 3=Line).
def FNewWidgetMouseEvent(object_type: int, object_id: int, event: int,
                         button: int = MOUSE_NONE, callback=None) -> int:
    if callback is None and callable(button):
        callback = button
        button = MOUSE_NONE if event == MOUSE_MOTION else MOUSE_LEFT
    elif event == MOUSE_MOTION and button == 0 and not isinstance(button, bool):
        button = MOUSE_NONE
    elif button == MOUSE_NONE and not isinstance(button, bool) and event != MOUSE_MOTION:
        button = MOUSE_LEFT
    callback_type = _CB4 if event == MOUSE_DRAG_DROP else _CB2
    return _register_widget_callback(
        object_type, object_id, callback_type, callback,
        EventWidgetMouseAdd, event, button,
    )


# NORMAL. Register a widget-targeted mouse-movement event.
def FNewWidgetMouseMoveEvent(object_type: int, object_id: int, callback) -> int:
    return _register_widget_callback(
        object_type, object_id, _CB2, callback, EventWidgetMouseMoveAdd
    )


# NORMAL. Register a widget-targeted vertical mouse-wheel event.
def FNewWidgetMouseWheelEvent(object_type: int, object_id: int, callback) -> int:
    return _register_widget_callback(
        object_type, object_id, _CB3, callback, EventWidgetMouseWheelAdd
    )


# NORMAL. Register a widget-targeted horizontal mouse-wheel event.
def FNewWidgetMouseHWheelEvent(object_type: int, object_id: int, callback) -> int:
    return _register_widget_callback(
        object_type, object_id, _CB3, callback, EventWidgetMouseHWheelAdd
    )


# NORMAL. Register a widget-targeted mouse-enter event.
def FNewWidgetMouseEnterEvent(object_type: int, object_id: int, callback) -> int:
    return _register_widget_callback(
        object_type, object_id, _CB2, callback, EventWidgetMouseEnterAdd
    )


# NORMAL. Register a widget-targeted mouse-leave event.
def FNewWidgetMouseLeaveEvent(object_type: int, object_id: int, callback) -> int:
    return _register_widget_callback(
        object_type, object_id, _CB0, callback, EventWidgetMouseLeaveAdd
    )


# NORMAL. Return current cursor position in client coordinates for the window.
def FEventMousePos(window=None) -> tuple[int, int] | None:
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return None
    ox, oy = _i(0), _i(0)
    rc = int(EventMousePos(win, _c.byref(ox), _c.byref(oy)))
    return (int(ox.value), int(oy.value)) if rc == PBE_EV_OK else None


# NORMAL. Camera/parallax-aware hit test for any module element at client (x, y).
def FEventWidgetHitTest(object_type: int, object_id: int, x: int, y: int, window=None) -> bool:
    target = _checked_widget_target(object_type, object_id)
    if target is None:
        _fail_invalid_arg()
        return False
    try:
        win = _window_value(window)
        px = _checked_c_int(x)
        py = _checked_c_int(y)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return False
    ot, oid = target
    return int(EventWidgetHitTest(win, ot, oid, px, py)) != 0


# NORMAL. Check whether the live OS mouse cursor is currently over a module element.
def FEventWidgetIsHovered(object_type: int, object_id: int, window=None) -> bool:
    target = _checked_widget_target(object_type, object_id)
    if target is None:
        _fail_invalid_arg()
        return False
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return False
    ot, oid = target
    return int(EventWidgetIsHovered(win, ot, oid)) != 0


# Per-module mouse event wrappers (Rect, Text, Sprite, MediaGif, Line).
def FNewRectMouseEvent(rect_id: int, event: int, button: int = MOUSE_NONE, callback=None) -> int:
    return FNewWidgetMouseEvent(PBE_WIDGET_RECT, rect_id, event, button, callback)


def FNewRectMouseMoveEvent(rect_id: int, callback) -> int:
    return FNewWidgetMouseMoveEvent(PBE_WIDGET_RECT, rect_id, callback)


def FNewRectMouseEnterEvent(rect_id: int, callback) -> int:
    return FNewWidgetMouseEnterEvent(PBE_WIDGET_RECT, rect_id, callback)


def FNewRectMouseLeaveEvent(rect_id: int, callback) -> int:
    return FNewWidgetMouseLeaveEvent(PBE_WIDGET_RECT, rect_id, callback)


def FNewRectMouseWheelEvent(rect_id: int, callback) -> int:
    return FNewWidgetMouseWheelEvent(PBE_WIDGET_RECT, rect_id, callback)


def FNewRectMouseHWheelEvent(rect_id: int, callback) -> int:
    return FNewWidgetMouseHWheelEvent(PBE_WIDGET_RECT, rect_id, callback)


def FNewTextMouseEvent(text_id: int, event: int, button: int = MOUSE_NONE, callback=None) -> int:
    return FNewWidgetMouseEvent(PBE_WIDGET_TEXT, text_id, event, button, callback)


def FNewTextMouseMoveEvent(text_id: int, callback) -> int:
    return FNewWidgetMouseMoveEvent(PBE_WIDGET_TEXT, text_id, callback)


def FNewTextMouseEnterEvent(text_id: int, callback) -> int:
    return FNewWidgetMouseEnterEvent(PBE_WIDGET_TEXT, text_id, callback)


def FNewTextMouseLeaveEvent(text_id: int, callback) -> int:
    return FNewWidgetMouseLeaveEvent(PBE_WIDGET_TEXT, text_id, callback)


def FNewTextMouseWheelEvent(text_id: int, callback) -> int:
    return FNewWidgetMouseWheelEvent(PBE_WIDGET_TEXT, text_id, callback)


def FNewTextMouseHWheelEvent(text_id: int, callback) -> int:
    return FNewWidgetMouseHWheelEvent(PBE_WIDGET_TEXT, text_id, callback)


def FNewSpriteMouseEvent(sprite_id: int, event: int, button: int = MOUSE_NONE, callback=None) -> int:
    return FNewWidgetMouseEvent(PBE_WIDGET_SPRITE, sprite_id, event, button, callback)


def FNewSpriteMouseMoveEvent(sprite_id: int, callback) -> int:
    return FNewWidgetMouseMoveEvent(PBE_WIDGET_SPRITE, sprite_id, callback)


def FNewSpriteMouseEnterEvent(sprite_id: int, callback) -> int:
    return FNewWidgetMouseEnterEvent(PBE_WIDGET_SPRITE, sprite_id, callback)


def FNewSpriteMouseLeaveEvent(sprite_id: int, callback) -> int:
    return FNewWidgetMouseLeaveEvent(PBE_WIDGET_SPRITE, sprite_id, callback)


def FNewSpriteMouseWheelEvent(sprite_id: int, callback) -> int:
    return FNewWidgetMouseWheelEvent(PBE_WIDGET_SPRITE, sprite_id, callback)


def FNewSpriteMouseHWheelEvent(sprite_id: int, callback) -> int:
    return FNewWidgetMouseHWheelEvent(PBE_WIDGET_SPRITE, sprite_id, callback)


def FNewMediaGifMouseEvent(gif_id: int, event: int, button: int = MOUSE_NONE, callback=None) -> int:
    return FNewWidgetMouseEvent(PBE_WIDGET_GIF, gif_id, event, button, callback)


def FNewMediaGifMouseMoveEvent(gif_id: int, callback) -> int:
    return FNewWidgetMouseMoveEvent(PBE_WIDGET_GIF, gif_id, callback)


def FNewMediaGifMouseEnterEvent(gif_id: int, callback) -> int:
    return FNewWidgetMouseEnterEvent(PBE_WIDGET_GIF, gif_id, callback)


def FNewMediaGifMouseLeaveEvent(gif_id: int, callback) -> int:
    return FNewWidgetMouseLeaveEvent(PBE_WIDGET_GIF, gif_id, callback)


def FNewMediaGifMouseWheelEvent(gif_id: int, callback) -> int:
    return FNewWidgetMouseWheelEvent(PBE_WIDGET_GIF, gif_id, callback)


def FNewMediaGifMouseHWheelEvent(gif_id: int, callback) -> int:
    return FNewWidgetMouseHWheelEvent(PBE_WIDGET_GIF, gif_id, callback)


def FNewLineMouseEvent(line_id: int, event: int, button: int = MOUSE_NONE, callback=None) -> int:
    return FNewWidgetMouseEvent(PBE_WIDGET_LINE, line_id, event, button, callback)


def FNewLineMouseMoveEvent(line_id: int, callback) -> int:
    return FNewWidgetMouseMoveEvent(PBE_WIDGET_LINE, line_id, callback)


def FNewLineMouseEnterEvent(line_id: int, callback) -> int:
    return FNewWidgetMouseEnterEvent(PBE_WIDGET_LINE, line_id, callback)


def FNewLineMouseLeaveEvent(line_id: int, callback) -> int:
    return FNewWidgetMouseLeaveEvent(PBE_WIDGET_LINE, line_id, callback)


def FNewLineMouseWheelEvent(line_id: int, callback) -> int:
    return FNewWidgetMouseWheelEvent(PBE_WIDGET_LINE, line_id, callback)


def FNewLineMouseHWheelEvent(line_id: int, callback) -> int:
    return FNewWidgetMouseHWheelEvent(PBE_WIDGET_LINE, line_id, callback)


# NORMAL. Remove a native event registration.
def FRemoveEvent(event_id):
    if isinstance(event_id, bool):
        _fail_invalid_arg()
        return PBE_EV_INVALID_ARG
    try:
        event_id = _operator.index(event_id)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return PBE_EV_INVALID_ARG
    if event_id < 0 or event_id > 0xFFFFFFFFFFFFFFFF:
        _fail_invalid_arg()
        return PBE_EV_INVALID_ARG
    return RemoveEvent(event_id)


# NORMAL. Remove all events for a window.
def FRemoveWindowEvents(window=None):
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        NewKeyEvent(0, 0, None, None)
        return PBE_EV_INVALID_ARG
    return RemoveWindowEvents(win)


# NORMAL. Return the calling thread's last native event error code.
def FEventLastError() -> int:
    return int(EventLastError())


# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_EVENT_LIMIT_REGISTRATIONS = 0
PBE_EVENT_LIMIT_DRAG_PX = 1

EventSetLimit = _d.EventSetLimit
EventSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
EventSetLimit.restype = _c.c_int32

EventGetLimit = _d.EventGetLimit
EventGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
EventGetLimit.restype = _c.c_int32

EventReserve = _d.EventReserve
EventReserve.argtypes = (_c.c_uint32,)
EventReserve.restype = _c.c_int32

EventMemoryStats = _d.EventMemoryStats
EventMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
EventMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FEventSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_EV_INVALID_ARG
    return int(EventSetLimit(k, v))


def FEventGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_EV_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(EventGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FEventReserve(registrations: int = 0) -> int:
    r = _mem_u64(registrations)
    if r is None or r > 0xFFFFFFFF:
        return PBE_EV_INVALID_ARG
    return int(EventReserve(r))


def FEventMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    EventMemoryStats(out)
    return _mem_stats_dict(out)


# --- Step 1/4: Trim, ClearAll, Peak, WM_CHAR, WM_DROPFILES, XInput Gamepad ---
from .PBE_COMMON import (  # noqa: E402
    PBE_GAMEPAD_DPAD_UP, PBE_GAMEPAD_DPAD_DOWN, PBE_GAMEPAD_DPAD_LEFT, PBE_GAMEPAD_DPAD_RIGHT,
    PBE_GAMEPAD_START, PBE_GAMEPAD_BACK, PBE_GAMEPAD_LEFT_THUMB, PBE_GAMEPAD_RIGHT_THUMB,
    PBE_GAMEPAD_LEFT_SHOULDER, PBE_GAMEPAD_RIGHT_SHOULDER,
    PBE_GAMEPAD_A, PBE_GAMEPAD_B, PBE_GAMEPAD_X, PBE_GAMEPAD_Y,
    PBE_GAMEPAD_AXIS_LX, PBE_GAMEPAD_AXIS_LY, PBE_GAMEPAD_AXIS_RX,
    PBE_GAMEPAD_AXIS_RY, PBE_GAMEPAD_AXIS_LT, PBE_GAMEPAD_AXIS_RT,
)

EventMemoryTrim = _d.EventMemoryTrim
EventMemoryTrim.argtypes = ()
EventMemoryTrim.restype = _c.c_int32

EventMemoryPeakBytes = _d.EventMemoryPeakBytes
EventMemoryPeakBytes.argtypes = ()
EventMemoryPeakBytes.restype = _u64

EventClearAll = _d.EventClearAll
EventClearAll.argtypes = ()
EventClearAll.restype = _c.c_int32

EventCharAdd = _d.EventCharAdd
EventCharAdd.argtypes = (_p, _p)
EventCharAdd.restype = _u64

EventDropFileAdd = _d.EventDropFileAdd
EventDropFileAdd.argtypes = (_p, _p)
EventDropFileAdd.restype = _u64

EventGamepadButtonAdd = _d.EventGamepadButtonAdd
EventGamepadButtonAdd.argtypes = (_i32, _u32, _p)
EventGamepadButtonAdd.restype = _u64

EventGamepadAxisAdd = _d.EventGamepadAxisAdd
EventGamepadAxisAdd.argtypes = (_i32, _u32, _p)
EventGamepadAxisAdd.restype = _u64

GamepadRumble = _d.GamepadRumble
GamepadRumble.argtypes = (_i32, _c.c_float, _c.c_float)
GamepadRumble.restype = _c.c_int32

GamepadGetState = _d.GamepadGetState
GamepadGetState.argtypes = (_i32, _c.POINTER(_c.c_float))
GamepadGetState.restype = _c.c_int32

EventPollGamepads = _d.EventPollGamepads
EventPollGamepads.argtypes = ()
EventPollGamepads.restype = None

_CB_CHAR = _c.CFUNCTYPE(None, _u32)
_CB_DROP = _c.CFUNCTYPE(None, _c.c_wchar_p)
_CB_GP_BTN = _c.CFUNCTYPE(None, _i32, _u32, _i)
_CB_GP_AXIS = _c.CFUNCTYPE(None, _i32, _u32, _c.c_float)


def FEventMemoryTrim() -> int:
    return int(EventMemoryTrim())


def FEventMemoryPeakBytes() -> int:
    return int(EventMemoryPeakBytes())


def FEventClearAll() -> int:
    rc = int(EventClearAll())
    with _callbacks_lock:
        _callbacks.clear()
    return rc


def FNewCharEvent(window, callback) -> int:
    if not callable(callback):
        _fail_invalid_arg()
        return 0
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return 0
    def _wrap(codepoint):
        callback(int(codepoint))
    return _register_callback(_CB_CHAR(_wrap), EventCharAdd, win)


def FNewDropFileEvent(window, callback) -> int:
    if not callable(callback):
        _fail_invalid_arg()
        return 0
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return 0
    def _wrap(path):
        callback(str(path) if path is not None else "")
    return _register_callback(_CB_DROP(_wrap), EventDropFileAdd, win)


def FNewGamepadButtonEvent(pad: int, button_mask: int, callback) -> int:
    if not callable(callback):
        _fail_invalid_arg()
        return 0
    pm = _mem_u64(button_mask)
    if isinstance(pad, bool) or pm is None or pm == 0 or pm > 0xFFFFFFFF:
        _fail_invalid_arg()
        return 0
    def _wrap(p, mask, pressed):
        callback(int(p), int(mask), bool(pressed))
    return _register_callback(_CB_GP_BTN(_wrap), EventGamepadButtonAdd, int(pad), pm)


def FNewGamepadAxisEvent(pad: int, axis: int, callback) -> int:
    if not callable(callback):
        _fail_invalid_arg()
        return 0
    ax = _mem_u64(axis)
    if isinstance(pad, bool) or ax is None or ax >= 6:
        _fail_invalid_arg()
        return 0
    def _wrap(p, a, val):
        callback(int(p), int(a), float(val))
    return _register_callback(_CB_GP_AXIS(_wrap), EventGamepadAxisAdd, int(pad), ax)


def FGamepadRumble(pad: int, low: float = 0.0, high: float = 0.0) -> int:
    if isinstance(pad, bool):
        return PBE_EV_INVALID_ARG
    try:
        return int(GamepadRumble(int(pad), float(low), float(high)))
    except (TypeError, ValueError, OverflowError):
        return PBE_EV_INVALID_ARG


def FGamepadGetState(pad: int) -> dict | None:
    if isinstance(pad, bool):
        return None
    out = (_c.c_float * 8)()
    rc = int(GamepadGetState(int(pad), out))
    if rc < 0:
        return None
    if rc == 0:
        return {"connected": False, "lx": 0.0, "ly": 0.0, "rx": 0.0, "ry": 0.0,
                "lt": 0.0, "rt": 0.0, "buttons": 0}
    return {
        "connected": bool(out[7] > 0.5),
        "lx": float(out[0]),
        "ly": float(out[1]),
        "rx": float(out[2]),
        "ry": float(out[3]),
        "lt": float(out[4]),
        "rt": float(out[5]),
        "buttons": int(out[6]),
    }


def FEventPollGamepads() -> None:
    EventPollGamepads()


# --- Second-pass: Window Close (cancelable) & Raw Mouse Input ---
_CB_WIN_CLOSE = _c.WINFUNCTYPE(_c.c_int32)
_CB_RAW_MOUSE = _c.WINFUNCTYPE(None, _c.c_int32, _c.c_int32)

EventWindowCloseAdd = _d.EventWindowCloseAdd
EventWindowCloseAdd.argtypes = (_p, _p)
EventWindowCloseAdd.restype = _c.c_uint64

EventRawMouseAdd = _d.EventRawMouseAdd
EventRawMouseAdd.argtypes = (_p, _p)
EventRawMouseAdd.restype = _c.c_uint64


def FNewWindowCloseEvent(window, callback) -> int:
    if not callable(callback):
        _fail_invalid_arg()
        return 0
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return 0
    def _wrap():
        res = callback()
        return 0 if res is False else 1
    return _register_callback(_CB_WIN_CLOSE(_wrap), EventWindowCloseAdd, win)


def FNewRawMouseEvent(window, callback) -> int:
    if not callable(callback):
        _fail_invalid_arg()
        return 0
    try:
        win = _window_value(window)
    except (TypeError, ValueError, OverflowError):
        _fail_invalid_arg()
        return 0
    def _wrap(dx, dy):
        callback(int(dx), int(dy))
    return _register_callback(_CB_RAW_MOUSE(_wrap), EventRawMouseAdd, win)


