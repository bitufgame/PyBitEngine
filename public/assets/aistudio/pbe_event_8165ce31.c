/*
 * pbe_event.c - input Win32 nativo per PyBitEngine.
 *
 * Un solo message pump: PBE_WndProc inoltra qui i messaggi ricevuti.
 * Registrazione, filtri per Rect e dispatch sono C; Python viene chiamato
 * soltanto quando l'evento registrato si verifica davvero.
 */
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0601
#include <windows.h>
#include <stdint.h>
#include <stddef.h>
#include <limits.h>
#include <wchar.h>
#include <string.h>
#include <math.h>

#ifndef _WIN64
#error "PyBitEngine event callbacks require Win64"
#endif

extern HWND volatile g_pbe_primary_window;
extern void **PBE_WindowEventsSlot(HWND window);

/* Tastiera: press, release, repeat e click completo (press + release). */
#define EVENT_PRESS   1u
#define EVENT_RELEASE 2u
#define EVENT_REPEAT  3u
#define EVENT_CLICKED 4u

/* Mouse: Motion non usa un pulsante; gli altri eventi ne richiedono uno. */
#define MOUSE_MOTION        1u
#define MOUSE_CLICKED       2u
#define MOUSE_CLICK_PRESS   3u
#define MOUSE_CLICK_RELEASE 4u
#define MOUSE_DRAG_DROP     5u

#define MOUSE_LEFT   1u
#define MOUSE_RIGHT  2u
#define MOUSE_MIDDLE 3u
#define MOUSE_X1     4u
#define MOUSE_X2     5u

/* Finestra. */
#define WINDOW_ACTIVE       1u
#define WINDOW_INACTIVE     2u
#define WINDOW_RESIZE       3u
#define WINDOW_RESIZE_START 4u
#define WINDOW_RESIZE_END   5u

#define RECT_WINDOW_TOUCH      1u
#define RECT_WINDOW_EXIT       2u
#define RECT_WINDOW_WITH_INFO  4u
#define RECT_WINDOW_NO_INFO    8u

#define PBE_EV_OK             0
#define PBE_EV_NOT_FOUND     (-3)
#define PBE_EV_OUT_OF_MEMORY (-4)
#define PBE_EV_INVALID_ARG   (-5)
#define PBE_EV_WRONG_THREAD  (-6)
#define PBE_EV_POST_FAILED   (-7)
#define PBE_EVENT_LIMIT_REGISTRATIONS 0u
#define PBE_EVENT_LIMIT_DRAG_PX       1u
static uint32_t g_limit_registrations;
static uint32_t g_limit_drag_px = 4u;

#define SLOT_KEY(ev, vk) (((ev) - 1u) * 256u + (vk))
#define SLOT_MOUSE_MOTION 1024u
#define SLOT_MOUSE_EVENT_BASE 1025u
#define SLOT_MOUSE_EVENT(ev, button) \
    (SLOT_MOUSE_EVENT_BASE + (((ev) - MOUSE_CLICKED) * 5u) + ((button) - 1u))
#define SLOT_MOUSE_WHEEL 1045u
#define SLOT_MOUSE_HWHEEL 1046u
#define SLOT_MOUSE_ENTER 1047u
#define SLOT_MOUSE_LEAVE 1048u
#define SLOT_WINDOW_EVENT_BASE 1049u
#define SLOT_WINDOW_EVENT(ev) (SLOT_WINDOW_EVENT_BASE + ((ev) - 1u))
#define SLOT_RECT_WINDOW_EVENT_BASE 1054u
#define SLOT_RECT_WINDOW_EVENT(ev) (SLOT_RECT_WINDOW_EVENT_BASE + ((ev) - 1u))
#define SLOT_CHAR 1056u
#define SLOT_DROP_FILES 1057u
#define SLOT_WIN_CLOSE 1058u
#define SLOT_RAW_MOUSE 1059u
#define SLOT_COUNT 1060u

#define FIRE_ALL               0u
#define FIRE_MOUSE_HIT         1u
#define FIRE_CLICKED           2u
#define FIRE_DRAGGED           3u
#define FIRE_RECT_WINDOW_EVENT 4u
#define FIRE_WHEEL             5u
#define FIRE_WINDOW_ONLY       6u

#define PBE_WIDGET_RECT   0u
#define PBE_WIDGET_TEXT   1u
#define PBE_WIDGET_SPRITE 2u
#define PBE_WIDGET_LINE   3u
#define PBE_MSG_RECT_WINDOW_BOUNDS (WM_APP + 0x34u)
#define RECT_EDGE_MASK 0x0Fu
#define PBE_MOUSE_X(lp) ((int)(short)LOWORD(lp))
#define PBE_MOUSE_Y(lp) ((int)(short)HIWORD(lp))
#define PBE_TARGET_PRIMARY ((INT_PTR)INTPTR_MIN)

typedef void (WINAPI *PBE_Callback0)(void);
typedef void (WINAPI *PBE_Callback1)(int sides);
typedef void (WINAPI *PBE_Callback2)(int x, int y);
typedef void (WINAPI *PBE_Callback3)(int delta, int x, int y);
typedef void (WINAPI *PBE_Callback4)(int start_x, int start_y, int end_x, int end_y);
typedef void (WINAPI *PBE_CharCallback)(uint32_t codepoint);
typedef void (WINAPI *PBE_DropFileCallback)(const wchar_t *path);
typedef int  (WINAPI *PBE_WindowCloseCallback)(void);
typedef void (WINAPI *PBE_RawMouseCallback)(int32_t dx, int32_t dy);
typedef void (WINAPI *PBE_GamepadBtnCallback)(int32_t pad, uint32_t button, int pressed);
typedef void (WINAPI *PBE_GamepadAxisCallback)(int32_t pad, uint32_t axis, float value);
typedef void (WINAPI *PBE_ReleaseHook)(uint64_t id);
typedef int  (*PBE_RectExistsFn)(int32_t id);
typedef int  (*PBE_RectHitTestFn)(int32_t id, int x, int y);
typedef HWND (*PBE_RectGetWindowFn)(void);
typedef void (*PBE_RectWindowEventHook)(HWND window, int32_t id,
                                        uint32_t contact_now,
                                        uint32_t contact_swept,
                                        uint32_t outside_now);
typedef void (*PBE_RectSetWindowEventHookFn)(PBE_RectWindowEventHook hook);
typedef int (*PBE_RectWindowEventStateFn)(int32_t id,
                                          uint32_t *contact_mask,
                                          uint32_t *outside_mask);
typedef int  (*PBE_TextExistsFn)(int32_t id);
typedef int  (*PBE_TextHitTestFn)(int32_t id, int x, int y);
typedef int  (*PBE_SpriteExistsFn)(int32_t id);
typedef int  (*PBE_SpriteHitTestFn)(int32_t id, int x, int y);
typedef int  (*PBE_LineExistsFn)(int32_t id);
typedef int  (*PBE_LineHitTestFn)(int32_t id, float x, float y);
typedef int  (*PBE_WidgetGetSpaceFn)(int32_t id);
typedef int  (*PBE_WidgetGetZFn)(int32_t id);
typedef int  (*PBE_Dx12ScreenToWorldWinFn)(HWND win, float sx, float sy, float *wx, float *wy);
typedef int  (*PBE_Dx12ScreenToWorldWinZFn)(HWND win, int32_t z, float sx, float sy, float *wx, float *wy);

_Static_assert(sizeof(FARPROC) == sizeof(PBE_RectExistsFn) &&
               sizeof(FARPROC) == sizeof(PBE_RectHitTestFn) &&
               sizeof(FARPROC) == sizeof(PBE_RectGetWindowFn) &&
               sizeof(FARPROC) == sizeof(PBE_RectSetWindowEventHookFn) &&
               sizeof(FARPROC) == sizeof(PBE_RectWindowEventStateFn) &&
               sizeof(FARPROC) == sizeof(PBE_TextExistsFn) &&
               sizeof(FARPROC) == sizeof(PBE_TextHitTestFn) &&
               sizeof(FARPROC) == sizeof(PBE_SpriteExistsFn) &&
               sizeof(FARPROC) == sizeof(PBE_SpriteHitTestFn) &&
               sizeof(FARPROC) == sizeof(PBE_LineExistsFn) &&
               sizeof(FARPROC) == sizeof(PBE_LineHitTestFn) &&
               sizeof(FARPROC) == sizeof(PBE_WidgetGetSpaceFn) &&
               sizeof(FARPROC) == sizeof(PBE_WidgetGetZFn) &&
               sizeof(FARPROC) == sizeof(PBE_Dx12ScreenToWorldWinFn) &&
               sizeof(FARPROC) == sizeof(PBE_Dx12ScreenToWorldWinZFn),
               "Win32 function pointer sizes must match FARPROC");

enum CallbackKind {
    CALLBACK_0 = 0,
    CALLBACK_1 = 1,
    CALLBACK_2 = 2,
    CALLBACK_3 = 3,
    CALLBACK_4 = 4
};

typedef struct Table Table;

typedef struct Reg {
    struct Reg *prev;
    struct Reg *next;
    Table *table;
    void *callback;
    uint64_t id;
    uint64_t sequence;
    uint32_t slot;
    uint32_t refs;
    LONG dead;
    int32_t target_rect;       /* ID Rect, valido anche se vale zero */
    uint8_t boundary_state;
    int start_x, start_y;      /* posizione iniziale Clicked / DragDrop */
    uint8_t callback_kind;
    uint8_t pressed;
    uint8_t dragged;
    uint8_t target_is_rect;
    uint8_t target_type;
    uint8_t hovered;
} Reg;

typedef struct Slot {
    Reg *head;
    uint32_t count;
} Slot;

struct Table {
    Slot slots[SLOT_COUNT];
    HWND window;
    DWORD thread_id;
    uint64_t next_sequence;
    uint64_t keys[4];
    uint32_t buttons;
    uint32_t inside;
    uint32_t tracking_mouse;
    uint32_t active;
    uint32_t resizing;
    uint32_t client_w, client_h;
    int mouse_x, mouse_y;
    uint32_t busy;
    uint32_t dying;
    uint16_t pending_surrogate;
};

typedef struct IdEntry {
    Reg *reg;
    uint32_t generation;
    uint32_t next_free;
} IdEntry;

static SRWLOCK g_lock = SRWLOCK_INIT;
static IdEntry *g_ids;
static uint32_t g_ids_capacity;
static uint32_t g_ids_used;
static uint32_t g_free_head;
static PVOID volatile g_release_hook;
static _Thread_local LONG g_last_error;

static INIT_ONCE g_rect_once = INIT_ONCE_STATIC_INIT;
static PBE_RectExistsFn g_rect_exists;
static PBE_RectHitTestFn g_rect_hit_test;
static PBE_RectGetWindowFn g_rect_get_window;
static PBE_RectSetWindowEventHookFn g_rect_set_window_event_hook;
static PBE_RectWindowEventStateFn g_rect_window_event_state;
static INIT_ONCE g_text_once = INIT_ONCE_STATIC_INIT;
static PBE_TextExistsFn g_text_exists;
static PBE_TextHitTestFn g_text_hit_test;
static INIT_ONCE g_sprite_once = INIT_ONCE_STATIC_INIT;
static PBE_SpriteExistsFn g_sprite_exists;
static PBE_SpriteHitTestFn g_sprite_hit_test;
static INIT_ONCE g_line_once = INIT_ONCE_STATIC_INIT;
static PBE_LineExistsFn g_line_exists;
static PBE_LineHitTestFn g_line_hit_test;
static PBE_WidgetGetSpaceFn g_rect_get_space;
static PBE_WidgetGetSpaceFn g_text_get_space;
static PBE_WidgetGetSpaceFn g_sprite_get_space;
static PBE_WidgetGetSpaceFn g_line_get_space;
static PBE_WidgetGetZFn g_rect_get_z;
static PBE_WidgetGetZFn g_text_get_z;
static PBE_WidgetGetZFn g_sprite_get_z;
static PBE_WidgetGetZFn g_line_get_z;
static PBE_Dx12ScreenToWorldWinFn volatile g_dx12_s2w;
static PBE_Dx12ScreenToWorldWinZFn volatile g_dx12_s2w_z;
static SRWLOCK g_rect_hook_lock = SRWLOCK_INIT;
static LONG g_rect_window_event_count;

static void PBE_EventRectWindowBoundary(HWND window, int32_t id,
                                        uint32_t contact_now,
                                        uint32_t contact_swept,
                                        uint32_t outside_now);

static void SetError(LONG code)
{
    g_last_error = code;
}

static void AcquireRectWindowHook(void)
{
    AcquireSRWLockExclusive(&g_rect_hook_lock);
    if (++g_rect_window_event_count == 1 && g_rect_set_window_event_hook)
        g_rect_set_window_event_hook(PBE_EventRectWindowBoundary);
    ReleaseSRWLockExclusive(&g_rect_hook_lock);
}

static void ReleaseRectWindowHook(void)
{
    AcquireSRWLockExclusive(&g_rect_hook_lock);
    if (g_rect_window_event_count > 0 &&
        --g_rect_window_event_count == 0 &&
        g_rect_set_window_event_hook)
        g_rect_set_window_event_hook(NULL);
    ReleaseSRWLockExclusive(&g_rect_hook_lock);
}

static PBE_ReleaseHook GetReleaseHook(void)
{
    return (PBE_ReleaseHook)InterlockedCompareExchangePointer(
        &g_release_hook, NULL, NULL);
}

static HMODULE LoadSiblingModule(const wchar_t *dll_name)
{
    HMODULE module = GetModuleHandleW(dll_name);
    if (!module) {
        HMODULE self = NULL;
        wchar_t path[MAX_PATH];
        wchar_t *slash;
        DWORD path_length = 0;
        if (GetModuleHandleExW(
                GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS |
                GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
                (LPCWSTR)(uintptr_t)&LoadSiblingModule, &self))
            path_length = GetModuleFileNameW(self, path, MAX_PATH);
        if (path_length && path_length < MAX_PATH) {
            slash = wcsrchr(path, L'\\');
            if (slash) {
                size_t used;
                size_t name_len = wcslen(dll_name);
                ++slash;
                used = (size_t)(slash - path);
                if (used + name_len + 1u <= MAX_PATH) {
                    wcscpy(slash, dll_name);
                    module = LoadLibraryW(path);
                }
            }
        }
    }
    return module;
}

static BOOL CALLBACK ResolveRectApi(PINIT_ONCE once, PVOID parameter, PVOID *context)
{
    HMODULE module = LoadSiblingModule(L"pbe_rect.dll");
    (void)once;
    (void)parameter;
    (void)context;

    if (module) {
        FARPROC proc = GetProcAddress(module, "RectExists");
        memcpy(&g_rect_exists, &proc, sizeof(g_rect_exists));
        proc = GetProcAddress(module, "RectHitTest");
        memcpy(&g_rect_hit_test, &proc, sizeof(g_rect_hit_test));
        proc = GetProcAddress(module, "PbeRectGetWindow");
        memcpy(&g_rect_get_window, &proc, sizeof(g_rect_get_window));
        proc = GetProcAddress(module, "PbeRectSetWindowEventHook");
        memcpy(&g_rect_set_window_event_hook, &proc,
               sizeof(g_rect_set_window_event_hook));
        proc = GetProcAddress(module, "PbeRectWindowEventState");
        memcpy(&g_rect_window_event_state, &proc,
               sizeof(g_rect_window_event_state));
        proc = GetProcAddress(module, "PbeRectGetSpace");
        memcpy(&g_rect_get_space, &proc, sizeof(g_rect_get_space));
        proc = GetProcAddress(module, "PbeRectGetZ");
        memcpy(&g_rect_get_z, &proc, sizeof(g_rect_get_z));
    }
    return TRUE;
}

static BOOL CALLBACK ResolveTextApi(PINIT_ONCE once, PVOID parameter, PVOID *context)
{
    HMODULE module = LoadSiblingModule(L"pbe_text.dll");
    (void)once;
    (void)parameter;
    (void)context;

    if (module) {
        FARPROC proc = GetProcAddress(module, "TextExists");
        memcpy(&g_text_exists, &proc, sizeof(g_text_exists));
        proc = GetProcAddress(module, "TextHitTest");
        memcpy(&g_text_hit_test, &proc, sizeof(g_text_hit_test));
        proc = GetProcAddress(module, "PbeTextGetSpace");
        memcpy(&g_text_get_space, &proc, sizeof(g_text_get_space));
        proc = GetProcAddress(module, "PbeTextGetZ");
        memcpy(&g_text_get_z, &proc, sizeof(g_text_get_z));
    }
    return TRUE;
}

static BOOL CALLBACK ResolveSpriteApi(PINIT_ONCE once, PVOID parameter, PVOID *context)
{
    HMODULE module = LoadSiblingModule(L"pbe_sprite.dll");
    (void)once;
    (void)parameter;
    (void)context;

    if (module) {
        FARPROC proc = GetProcAddress(module, "SpriteExists");
        memcpy(&g_sprite_exists, &proc, sizeof(g_sprite_exists));
        proc = GetProcAddress(module, "SpriteHitTest");
        memcpy(&g_sprite_hit_test, &proc, sizeof(g_sprite_hit_test));
        proc = GetProcAddress(module, "PbeSpriteGetSpace");
        memcpy(&g_sprite_get_space, &proc, sizeof(g_sprite_get_space));
        proc = GetProcAddress(module, "PbeSpriteGetZ");
        memcpy(&g_sprite_get_z, &proc, sizeof(g_sprite_get_z));
    }
    return TRUE;
}

static BOOL CALLBACK ResolveLineApi(PINIT_ONCE once, PVOID parameter, PVOID *context)
{
    HMODULE module = LoadSiblingModule(L"pbe_line.dll");
    (void)once;
    (void)parameter;
    (void)context;

    if (module) {
        FARPROC proc = GetProcAddress(module, "LineExists");
        memcpy(&g_line_exists, &proc, sizeof(g_line_exists));
        proc = GetProcAddress(module, "LineHitTest");
        memcpy(&g_line_hit_test, &proc, sizeof(g_line_hit_test));
        proc = GetProcAddress(module, "PbeLineGetSpace");
        memcpy(&g_line_get_space, &proc, sizeof(g_line_get_space));
        proc = GetProcAddress(module, "PbeLineGetZ");
        memcpy(&g_line_get_z, &proc, sizeof(g_line_get_z));
    }
    return TRUE;
}

static int RectApiReady(void)
{
    InitOnceExecuteOnce(&g_rect_once, ResolveRectApi, NULL, NULL);
    return g_rect_exists && g_rect_hit_test && g_rect_get_window;
}

static int TextApiReady(void)
{
    InitOnceExecuteOnce(&g_text_once, ResolveTextApi, NULL, NULL);
    return g_text_exists && g_text_hit_test;
}

static int SpriteApiReady(void)
{
    InitOnceExecuteOnce(&g_sprite_once, ResolveSpriteApi, NULL, NULL);
    return g_sprite_exists && g_sprite_hit_test;
}

static int LineApiReady(void)
{
    InitOnceExecuteOnce(&g_line_once, ResolveLineApi, NULL, NULL);
    return g_line_exists && g_line_hit_test;
}

static int WidgetApiReady(uint32_t object_type)
{
    switch (object_type) {
    case PBE_WIDGET_RECT:   return RectApiReady();
    case PBE_WIDGET_TEXT:   return TextApiReady();
    case PBE_WIDGET_SPRITE: return SpriteApiReady();
    case PBE_WIDGET_LINE:   return LineApiReady();
    default:                return 0;
    }
}

static int ObjectExists(uint32_t object_type, int32_t object_id)
{
    switch (object_type) {
    case PBE_WIDGET_RECT:
        return RectApiReady() && g_rect_exists(object_id);
    case PBE_WIDGET_TEXT:
        return TextApiReady() && g_text_exists(object_id);
    case PBE_WIDGET_SPRITE:
        return SpriteApiReady() && g_sprite_exists(object_id);
    case PBE_WIDGET_LINE:
        return LineApiReady() && g_line_exists(object_id);
    default:
        return 0;
    }
}

static int CameraWindowToWorldZ(HWND window, int32_t z, int x, int y, float *wx, float *wy)
{
    PBE_Dx12ScreenToWorldWinZFn fnz = (PBE_Dx12ScreenToWorldWinZFn)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_dx12_s2w_z, NULL, NULL);
    PBE_Dx12ScreenToWorldWinFn fn;
    if (!fnz) {
        HMODULE dx_mod = GetModuleHandleW(L"pbe_dx12.dll");
        if (dx_mod) {
            FARPROC proc = GetProcAddress(dx_mod, "PbeDx12ScreenToWorldForWindowZ");
            memcpy(&fnz, &proc, sizeof(fnz));
            if (fnz)
                InterlockedCompareExchangePointer((PVOID volatile *)&g_dx12_s2w_z, (PVOID)fnz, NULL);
        }
    }
    if (fnz)
        return fnz(window, z, (float)x, (float)y, wx, wy);
    fn = (PBE_Dx12ScreenToWorldWinFn)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_dx12_s2w, NULL, NULL);
    if (!fn) {
        HMODULE dx_mod = GetModuleHandleW(L"pbe_dx12.dll");
        if (dx_mod) {
            FARPROC proc = GetProcAddress(dx_mod, "PbeDx12ScreenToWorldForWindow");
            memcpy(&fn, &proc, sizeof(fn));
            if (fn)
                InterlockedCompareExchangePointer((PVOID volatile *)&g_dx12_s2w, (PVOID)fn, NULL);
        }
    }
    return fn && fn(window, (float)x, (float)y, wx, wy);
}

static int ObjectHitTest(HWND window, uint32_t object_type, int32_t object_id, int x, int y)
{
    float fx = (float)x, fy = (float)y;
    int ix = x, iy = y;
    int space = 0;
    int32_t z = 0;
    switch (object_type) {
    case PBE_WIDGET_RECT:
        if (!RectApiReady()) return 0;
        if (g_rect_get_space) space = g_rect_get_space(object_id);
        if (!space && g_rect_get_z) z = (int32_t)g_rect_get_z(object_id);
        break;
    case PBE_WIDGET_TEXT:
        if (!TextApiReady()) return 0;
        if (g_text_get_space) space = g_text_get_space(object_id);
        if (!space && g_text_get_z) z = (int32_t)g_text_get_z(object_id);
        break;
    case PBE_WIDGET_SPRITE:
        if (!SpriteApiReady()) return 0;
        if (g_sprite_get_space) space = g_sprite_get_space(object_id);
        if (!space && g_sprite_get_z) z = (int32_t)g_sprite_get_z(object_id);
        break;
    case PBE_WIDGET_LINE:
        if (!LineApiReady()) return 0;
        if (g_line_get_space) space = g_line_get_space(object_id);
        if (!space && g_line_get_z) z = (int32_t)g_line_get_z(object_id);
        break;
    default:
        return 0;
    }
    if (!space && CameraWindowToWorldZ(window, z, x, y, &fx, &fy)) {
        ix = (int)floorf(fx + 0.5f);
        iy = (int)floorf(fy + 0.5f);
    }
    switch (object_type) {
    case PBE_WIDGET_RECT:   return g_rect_hit_test(object_id, ix, iy);
    case PBE_WIDGET_TEXT:   return g_text_hit_test(object_id, ix, iy);
    case PBE_WIDGET_SPRITE: return g_sprite_hit_test(object_id, ix, iy);
    case PBE_WIDGET_LINE:   return g_line_hit_test(object_id, fx, fy);
    default:                return 0;
    }
}

#define PBE_OBJECT_EXISTS(type, id) ObjectExists((type), (id))
#define PBE_OBJECT_HIT_TEST(win, type, id, x, y) ObjectHitTest((win), (type), (id), (x), (y))

static uint64_t g_event_peak_bytes;

static inline void EventNotePeak(uint64_t bytes)
{
    if (bytes > g_event_peak_bytes) g_event_peak_bytes = bytes;
}

static uint64_t EventCurrentBytesLocked(void)
{
    return (uint64_t)g_ids_capacity * sizeof(IdEntry);
}

/* ID a 64 bit: generazione + indice, cosi' gli ID rimossi non si riutilizzano subito. */
static uint64_t IdAlloc(Reg *reg)
{
    uint32_t index;

    if (g_free_head) {
        index = g_free_head - 1u;
        g_free_head = g_ids[index].next_free;
    } else {
        uint32_t new_capacity;
        IdEntry *next;
        SIZE_T bytes;
        if (g_limit_registrations && g_ids_used >= g_limit_registrations)
            return 0;
        if (g_ids_used == UINT32_MAX - 1u)
            return 0;
        if (g_ids_used == g_ids_capacity) {
            new_capacity = g_ids_capacity ? g_ids_capacity * 2u : 64u;
            if (new_capacity < g_ids_capacity || !new_capacity)
                return 0;
            if (new_capacity > UINT32_MAX / (uint32_t)sizeof(IdEntry))
                new_capacity = UINT32_MAX / (uint32_t)sizeof(IdEntry);
            if (g_limit_registrations && new_capacity > g_limit_registrations)
                new_capacity = g_limit_registrations;
            if (new_capacity <= g_ids_capacity)
                return 0;
            bytes = (SIZE_T)new_capacity * sizeof(IdEntry);
            next = g_ids
                ? (IdEntry *)HeapReAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, g_ids, bytes)
                : (IdEntry *)HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, bytes);
            if (!next)
                return 0;
            g_ids = next;
            g_ids_capacity = new_capacity;
            EventNotePeak((uint64_t)bytes);
        }
        index = g_ids_used++;
        g_ids[index].generation = 1u;
    }

    g_ids[index].reg = reg;
    g_ids[index].next_free = 0;
    reg->id = ((uint64_t)g_ids[index].generation << 32) | ((uint64_t)index + 1u);
    return reg->id;
}

static void IdFree(const Reg *reg)
{
    uint32_t index_plus_one = (uint32_t)reg->id;
    uint32_t index;
    IdEntry *entry;
    if (!index_plus_one)
        return;
    index = index_plus_one - 1u;
    if (index >= g_ids_used)
        return;
    entry = &g_ids[index];
    entry->reg = NULL;
    ++entry->generation;
    if (!entry->generation)
        entry->generation = 1u;
    entry->next_free = g_free_head;
    g_free_head = index + 1u;
}

static void GpUnlinkByIdLocked(uint64_t id);

static void DetachLocked(Reg *reg)
{
    if (!reg->table) {
        GpUnlinkByIdLocked(reg->id);
        IdFree(reg);
        InterlockedExchange(&reg->dead, 1);
        return;
    }
    Slot *slot = &reg->table->slots[reg->slot];
    if (reg->prev)
        reg->prev->next = reg->next;
    else
        slot->head = reg->next;
    if (reg->next)
        reg->next->prev = reg->prev;
    if (slot->count)
        --slot->count;
    reg->prev = NULL;
    reg->next = NULL;
    IdFree(reg);
    InterlockedExchange(&reg->dead, 1);
}

static void Retire(Reg *list)
{
    while (list) {
        Reg *next = list->next;
        PBE_ReleaseHook hook = GetReleaseHook();
        if (list->slot == SLOT_RECT_WINDOW_EVENT(RECT_WINDOW_TOUCH) ||
            list->slot == SLOT_RECT_WINDOW_EVENT(RECT_WINDOW_EXIT)) {
            ReleaseRectWindowHook();
        }
        if (hook)
            hook(list->id);
        HeapFree(GetProcessHeap(), 0, list);
        list = next;
    }
}

static uint64_t Add64(HWND window, uint32_t slot_index, void *callback,
                      uint8_t callback_kind, int32_t target_rect,
                      int target_is_rect, uint8_t target_type)
{
    void **table_slot;
    Table *table;
    Reg *reg;
    Reg **tail;
    Reg *previous = NULL;
    uint64_t id;

    if (!callback || slot_index >= SLOT_COUNT) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (!window) {
        window = (HWND)InterlockedCompareExchangePointer(
            (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    }
    if (!window || !IsWindow(window)) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId()) {
        SetError(PBE_EV_WRONG_THREAD);
        return 0;
    }
    table_slot = PBE_WindowEventsSlot(window);
    if (!table_slot) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }

    AcquireSRWLockExclusive(&g_lock);
    table = (Table *)*table_slot;
    if (!table) {
        table = (Table *)HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, sizeof(*table));
        if (!table) {
            ReleaseSRWLockExclusive(&g_lock);
            SetError(PBE_EV_OUT_OF_MEMORY);
            return 0;
        }
        table->window = window;
        table->thread_id = GetCurrentThreadId();
        table->next_sequence = 1u;
        table->active = GetActiveWindow() == window;
        *table_slot = table;
    }
    if (table->dying) {
        ReleaseSRWLockExclusive(&g_lock);
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    {
        RECT client;
        if (GetClientRect(window, &client)) {
            table->client_w = (uint32_t)(client.right - client.left);
            table->client_h = (uint32_t)(client.bottom - client.top);
        }
    }

    reg = (Reg *)HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, sizeof(*reg));
    if (!reg) {
        ReleaseSRWLockExclusive(&g_lock);
        SetError(PBE_EV_OUT_OF_MEMORY);
        return 0;
    }
    reg->table = table;
    reg->slot = slot_index;
    reg->callback = callback;
    reg->callback_kind = callback_kind;
    reg->target_rect = target_rect;
    reg->target_is_rect = (uint8_t)target_is_rect;
    reg->target_type = target_type;
    if (table->next_sequence == 0u || table->next_sequence == UINT64_MAX) {
        HeapFree(GetProcessHeap(), 0, reg);
        ReleaseSRWLockExclusive(&g_lock);
        SetError(PBE_EV_OUT_OF_MEMORY);
        return 0;
    }
    reg->sequence = table->next_sequence++;

    id = IdAlloc(reg);
    if (!id) {
        HeapFree(GetProcessHeap(), 0, reg);
        ReleaseSRWLockExclusive(&g_lock);
        SetError(PBE_EV_OUT_OF_MEMORY);
        return 0;
    }

    for (tail = &table->slots[slot_index].head; *tail; tail = &(*tail)->next)
        previous = *tail;
    reg->prev = previous;
    *tail = reg;
    ++table->slots[slot_index].count;
    ReleaseSRWLockExclusive(&g_lock);
    SetError(PBE_EV_OK);
    return id;
}

static void Invoke(Reg *reg, int a, int b, int c, int d)
{
    switch (reg->callback_kind) {
    case CALLBACK_0: ((PBE_Callback0)reg->callback)(); break;
    case CALLBACK_1: ((PBE_Callback1)reg->callback)(a); break;
    case CALLBACK_2: ((PBE_Callback2)reg->callback)(a, b); break;
    case CALLBACK_3: ((PBE_Callback3)reg->callback)(a, b, c); break;
    case CALLBACK_4: ((PBE_Callback4)reg->callback)(a, b, c, d); break;
    default: break;
    }
}

static int MousePointInWindow(const Table *table, int x, int y)
{
    return x >= 0 && y >= 0 &&
           (uint32_t)x < table->client_w && (uint32_t)y < table->client_h;
}

static int ShouldFire(Reg *reg, uint32_t filter, int x, int y)
{
    if (filter == FIRE_RECT_WINDOW_EVENT)
        return reg->target_is_rect == 2u && reg->target_rect == x;
    if (filter == FIRE_WINDOW_ONLY)
        return reg->target_is_rect == 0u;
    if (filter == FIRE_WHEEL) {
        if (reg->target_is_rect == 1u)
            return PBE_OBJECT_HIT_TEST(reg->table->window, reg->target_type, reg->target_rect, x, y) != 0;
        return 1;
    }
    if (filter == FIRE_CLICKED || filter == FIRE_DRAGGED) {
        int ready = reg->pressed &&
            ((filter == FIRE_CLICKED && !reg->dragged) ||
             (filter == FIRE_DRAGGED && reg->dragged));
        reg->pressed = 0u;
        if (!ready)
            return 0;
        if (filter == FIRE_DRAGGED)
            return 1;
    }
    if (filter != FIRE_ALL) {
        if (reg->target_is_rect == 1u) {
            if (!PBE_OBJECT_HIT_TEST(reg->table->window, reg->target_type, reg->target_rect, x, y))
                return 0;
        } else if (!MousePointInWindow(reg->table, x, y)) {
            return 0;
        }
    }
    return 1;
}

static void InvokeIfReady(Reg *reg, uint32_t slot_index,
                          int a, int b, int c, int d,
                          uint32_t filter, int mouse_x, int mouse_y)
{
    int callback_a = a;
    if (InterlockedCompareExchange(&reg->dead, 0, 0) != 0 ||
        !ShouldFire(reg, filter, mouse_x, mouse_y))
        return;

    if (filter == FIRE_RECT_WINDOW_EVENT) {
        uint32_t current_mask = slot_index ==
            SLOT_RECT_WINDOW_EVENT(RECT_WINDOW_TOUCH) ? (uint32_t)a :
            (uint32_t)c;
        uint32_t swept_mask = slot_index ==
            SLOT_RECT_WINDOW_EVENT(RECT_WINDOW_TOUCH) ? (uint32_t)b : 0u;
        uint32_t new_mask =
            ((current_mask | swept_mask) & RECT_EDGE_MASK) &
            ~(uint32_t)reg->boundary_state;
        reg->boundary_state = (uint8_t)(current_mask & RECT_EDGE_MASK);
        if (new_mask)
            Invoke(reg, (int)new_mask, 0, 0, 0);
        return;
    }

    if (filter == FIRE_DRAGGED)
        Invoke(reg, reg->start_x, reg->start_y, mouse_x, mouse_y);
    else
        Invoke(reg, callback_a, b, c, d);
}

/* Dispatch senza allocazioni: snapshot sullo stack + pinning delle registrazioni. */
static void Fire(Table *table, uint32_t slot_index, int a, int b, int c, int d,
                 uint32_t filter, int mouse_x, int mouse_y)
{
    enum { STACK_CALLBACKS = 64 };
    Slot *slot = &table->slots[slot_index];
    Reg *snapshot[STACK_CALLBACKS];
    Reg *retire = NULL;
    uint32_t count, pinned = 0;
    uint64_t cutoff, last_pinned_sequence = 0;
    if (!slot->head)
        return;

    AcquireSRWLockExclusive(&g_lock);
    cutoff = table->next_sequence ? table->next_sequence - 1u : UINT64_MAX;
    count = slot->count;
    for (Reg *it = slot->head; it && pinned < STACK_CALLBACKS; it = it->next) {
        ++it->refs;
        snapshot[pinned++] = it;
        last_pinned_sequence = it->sequence;
    }
    ReleaseSRWLockExclusive(&g_lock);

    for (uint32_t i = 0; i < pinned; ++i) {
        Reg *reg = snapshot[i];
        InvokeIfReady(reg, slot_index, a, b, c, d,
                      filter, mouse_x, mouse_y);
    }

    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = 0; i < pinned; ++i) {
        Reg *reg = snapshot[i];
        if (reg->refs)
            --reg->refs;
        if (!reg->refs && InterlockedCompareExchange(&reg->dead, 0, 0)) {
            reg->next = retire;
            retire = reg;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
    Retire(retire);

    if (count > pinned) {
        uint64_t after = last_pinned_sequence;
        for (;;) {
            Reg *reg = NULL;
            Reg *dead = NULL;
            uint64_t sequence = 0;
            AcquireSRWLockExclusive(&g_lock);
            for (Reg *it = slot->head; it; it = it->next) {
                if (it->sequence > after && it->sequence <= cutoff) {
                    reg = it;
                    sequence = it->sequence;
                    ++reg->refs;
                    break;
                }
            }
            ReleaseSRWLockExclusive(&g_lock);
            if (!reg)
                break;
            InvokeIfReady(reg, slot_index, a, b, c, d,
                          filter, mouse_x, mouse_y);
            AcquireSRWLockExclusive(&g_lock);
            if (reg->refs)
                --reg->refs;
            if (!reg->refs && InterlockedCompareExchange(&reg->dead, 0, 0))
                dead = reg;
            ReleaseSRWLockExclusive(&g_lock);
            Retire(dead);
            after = sequence;
        }
    }
}

static uint32_t GenericKey(uint32_t vk, uint32_t *other)
{
    switch (vk) {
    case VK_LSHIFT:   *other = VK_RSHIFT;   return VK_SHIFT;
    case VK_RSHIFT:   *other = VK_LSHIFT;   return VK_SHIFT;
    case VK_LCONTROL: *other = VK_RCONTROL; return VK_CONTROL;
    case VK_RCONTROL: *other = VK_LCONTROL; return VK_CONTROL;
    case VK_LMENU:    *other = VK_RMENU;    return VK_MENU;
    case VK_RMENU:    *other = VK_LMENU;    return VK_MENU;
    default:          *other = 0;            return 0;
    }
}

static int KeyIsDown(const Table *table, uint32_t vk)
{
    return (int)((table->keys[vk >> 6] >> (vk & 63u)) & 1u);
}

static int KeyHasInterest(const Table *table, uint32_t vk)
{
    uint32_t other = 0, generic;
    if (KeyIsDown(table, vk) ||
        table->slots[SLOT_KEY(EVENT_PRESS, vk)].count ||
        table->slots[SLOT_KEY(EVENT_RELEASE, vk)].count ||
        table->slots[SLOT_KEY(EVENT_REPEAT, vk)].count ||
        table->slots[SLOT_KEY(EVENT_CLICKED, vk)].count)
        return 1;
    generic = GenericKey(vk, &other);
    return generic &&
        (table->slots[SLOT_KEY(EVENT_PRESS, generic)].count ||
         table->slots[SLOT_KEY(EVENT_RELEASE, generic)].count ||
         table->slots[SLOT_KEY(EVENT_REPEAT, generic)].count ||
         table->slots[SLOT_KEY(EVENT_CLICKED, generic)].count);
}

static uint32_t NormalizeKey(WPARAM wparam, LPARAM lparam)
{
    switch ((uint32_t)wparam) {
    case VK_SHIFT: {
        UINT scan = (UINT)((((ULONG_PTR)lparam) >> 16) & 0xFFu);
        UINT vk = MapVirtualKeyW(scan, MAPVK_VSC_TO_VK_EX);
        return vk == VK_RSHIFT ? VK_RSHIFT : VK_LSHIFT;
    }
    case VK_CONTROL:
        return (lparam & (1L << 24)) ? VK_RCONTROL : VK_LCONTROL;
    case VK_MENU:
        return (lparam & (1L << 24)) ? VK_RMENU : VK_LMENU;
    default:
        return (uint32_t)wparam & 0xFFu;
    }
}

static void FireKey(Table *table, uint32_t event_type, uint32_t vk)
{
    uint32_t other = 0, generic;
    Fire(table, SLOT_KEY(event_type, vk), 0, 0, 0, 0, FIRE_ALL, 0, 0);
    generic = GenericKey(vk, &other);
    if (generic && (event_type == EVENT_REPEAT || !KeyIsDown(table, other)))
        Fire(table, SLOT_KEY(event_type, generic), 0, 0, 0, 0, FIRE_ALL, 0, 0);
}

static void KeyDown(Table *table, uint32_t vk)
{
    uint64_t bit;
    if (vk > 255u) return;
    bit = UINT64_C(1) << (vk & 63u);
    if (table->keys[vk >> 6] & bit) {
        FireKey(table, EVENT_REPEAT, vk);
        return;
    }
    table->keys[vk >> 6] |= bit;
    FireKey(table, EVENT_PRESS, vk);
}

static void KeyUp(Table *table, uint32_t vk)
{
    uint64_t bit;
    if (vk > 255u) return;
    bit = UINT64_C(1) << (vk & 63u);
    if (!(table->keys[vk >> 6] & bit)) return;
    table->keys[vk >> 6] &= ~bit;
    FireKey(table, EVENT_RELEASE, vk);
    FireKey(table, EVENT_CLICKED, vk);
}

static uint32_t MouseEventSlot(uint32_t event_type, uint32_t button)
{
    if (event_type == MOUSE_MOTION)
        return SLOT_MOUSE_MOTION;
    return SLOT_MOUSE_EVENT(event_type, button);
}

static int MouseNeedsRelease(const Table *table, uint32_t button)
{
    return table->slots[SLOT_MOUSE_EVENT(MOUSE_CLICK_RELEASE, button)].count ||
           table->slots[SLOT_MOUSE_EVENT(MOUSE_CLICKED, button)].count ||
           table->slots[SLOT_MOUSE_EVENT(MOUSE_DRAG_DROP, button)].count;
}

static int MouseButtonInterested(const Table *table, uint32_t button)
{
    return table->slots[SLOT_MOUSE_EVENT(MOUSE_CLICK_PRESS, button)].count ||
           MouseNeedsRelease(table, button);
}

typedef struct GestureTargetSnapshot {
    Reg *reg;
    uint32_t object_type;
    int32_t rect_id;
    int hit;
} GestureTargetSnapshot;

static void MouseGestureStart(Table *table, uint32_t button, int x, int y)
{
    uint32_t slots[2] = {
        SLOT_MOUSE_EVENT(MOUSE_CLICKED, button),
        SLOT_MOUSE_EVENT(MOUSE_DRAG_DROP, button)
    };
    GestureTargetSnapshot stack_snap[64];
    GestureTargetSnapshot *snap = stack_snap;
    uint32_t rect_count = 0;
    uint32_t snap_cap = 64u;
    Reg *retire = NULL;
    int window_hit = MousePointInWindow(table, x, y);

    AcquireSRWLockExclusive(&g_lock);
    for (unsigned s = 0; s < 2u; ++s) {
        for (Reg *reg = table->slots[slots[s]].head; reg; reg = reg->next) {
            if (reg->target_is_rect == 1u) {
                ++rect_count;
            } else if (window_hit) {
                reg->pressed = 1u;
                reg->dragged = 0u;
                reg->start_x = x;
                reg->start_y = y;
            } else {
                reg->pressed = 0u;
                reg->dragged = 0u;
            }
        }
    }
    if (rect_count) {
        if (rect_count > snap_cap) {
            snap = (GestureTargetSnapshot *)HeapAlloc(
                GetProcessHeap(), 0,
                (size_t)rect_count * sizeof(*snap));
            if (!snap) {
                for (unsigned s = 0; s < 2u; ++s) {
                    for (Reg *reg = table->slots[slots[s]].head; reg; reg = reg->next) {
                        if (reg->target_is_rect == 1u) {
                            reg->pressed = 0u;
                            reg->dragged = 0u;
                        }
                    }
                }
                ReleaseSRWLockExclusive(&g_lock);
                return;
            }
            snap_cap = rect_count;
        }
        uint32_t idx = 0;
        for (unsigned s = 0; s < 2u; ++s) {
            for (Reg *reg = table->slots[slots[s]].head; reg; reg = reg->next) {
                if (reg->target_is_rect == 1u) {
                    ++reg->refs;
                    snap[idx].reg = reg;
                    snap[idx].object_type = reg->target_type;
                    snap[idx].rect_id = reg->target_rect;
                    snap[idx].hit = 0;
                    ++idx;
                }
            }
        }
        rect_count = idx;
    }
    ReleaseSRWLockExclusive(&g_lock);

    if (!rect_count)
        return;

    for (uint32_t i = 0; i < rect_count; ++i) {
        if (InterlockedCompareExchange(&snap[i].reg->dead, 0, 0) == 0) {
            snap[i].hit = PBE_OBJECT_HIT_TEST(table->window, snap[i].object_type, snap[i].rect_id, x, y);
        }
    }

    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = 0; i < rect_count; ++i) {
        Reg *reg = snap[i].reg;
        if (InterlockedCompareExchange(&reg->dead, 0, 0) == 0) {
            if (snap[i].hit) {
                reg->pressed = 1u;
                reg->dragged = 0u;
                reg->start_x = x;
                reg->start_y = y;
            } else {
                reg->pressed = 0u;
                reg->dragged = 0u;
            }
        }
        if (reg->refs)
            --reg->refs;
        if (!reg->refs && InterlockedCompareExchange(&reg->dead, 0, 0)) {
            reg->next = retire;
            retire = reg;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);

    if (snap != stack_snap)
        HeapFree(GetProcessHeap(), 0, snap);
    Retire(retire);
}

static void MouseGestureMove(Table *table, uint32_t button, int x, int y)
{
    uint32_t slots[2] = {
        SLOT_MOUSE_EVENT(MOUSE_CLICKED, button),
        SLOT_MOUSE_EVENT(MOUSE_DRAG_DROP, button)
    };
    AcquireSRWLockExclusive(&g_lock);
    for (unsigned s = 0; s < 2u; ++s) {
        for (Reg *reg = table->slots[slots[s]].head; reg; reg = reg->next) {
            if (reg->pressed) {
                int64_t dx = (int64_t)x - (int64_t)reg->start_x;
                int64_t dy = (int64_t)y - (int64_t)reg->start_y;
                int64_t thresh = (int64_t)g_limit_drag_px;
                if (dx * dx + dy * dy >= thresh * thresh)
                    reg->dragged = 1u;
            }
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
}

static void MouseReleaseEvents(Table *table, uint32_t button, int x, int y)
{
    Fire(table, SLOT_MOUSE_EVENT(MOUSE_CLICK_RELEASE, button), x, y, 0, 0,
         FIRE_MOUSE_HIT, x, y);
    Fire(table, SLOT_MOUSE_EVENT(MOUSE_CLICKED, button), x, y, 0, 0,
         FIRE_CLICKED, x, y);
    Fire(table, SLOT_MOUSE_EVENT(MOUSE_DRAG_DROP, button), 0, 0, x, y,
         FIRE_DRAGGED, x, y);
}

/* Perdita del focus/capture: azzera lo stato senza simulare un click o drop. */
static void MouseCancelEvents(Table *table, uint32_t button, int x, int y)
{
    Fire(table, SLOT_MOUSE_EVENT(MOUSE_CLICK_RELEASE, button), x, y, 0, 0,
         FIRE_MOUSE_HIT, x, y);
    AcquireSRWLockExclusive(&g_lock);
    for (Reg *reg = table->slots[SLOT_MOUSE_EVENT(MOUSE_CLICKED, button)].head;
         reg; reg = reg->next) {
        reg->pressed = 0u;
        reg->dragged = 0u;
    }
    for (Reg *reg = table->slots[SLOT_MOUSE_EVENT(MOUSE_DRAG_DROP, button)].head;
         reg; reg = reg->next) {
        reg->pressed = 0u;
        reg->dragged = 0u;
    }
    ReleaseSRWLockExclusive(&g_lock);
}

static void ButtonDown(HWND window, Table *table, uint32_t button, LPARAM lparam)
{
    uint32_t bit = 1u << (button - 1u);
    int x = PBE_MOUSE_X(lparam), y = PBE_MOUSE_Y(lparam);
    if (table->buttons & bit) return;

    if (MouseButtonInterested(table, button) && GetCapture() != window)
        SetCapture(window);
    table->buttons |= bit;
    table->mouse_x = x;
    table->mouse_y = y;
    MouseGestureStart(table, button, x, y);
    Fire(table, SLOT_MOUSE_EVENT(MOUSE_CLICK_PRESS, button), x, y, 0, 0,
         FIRE_MOUSE_HIT, x, y);
}

static void ButtonUp(HWND window, Table *table, uint32_t button, LPARAM lparam)
{
    uint32_t bit = 1u << (button - 1u);
    int x = PBE_MOUSE_X(lparam), y = PBE_MOUSE_Y(lparam);
    if (!(table->buttons & bit)) return;
    table->buttons &= ~bit;
    table->mouse_x = x;
    table->mouse_y = y;
    if (!table->buttons && GetCapture() == window)
        ReleaseCapture();
    MouseReleaseEvents(table, button, x, y);
}

typedef struct HoverSnapshot {
    Reg *reg;
    uint32_t object_type;
    int32_t object_id;
    uint8_t is_enter;
    uint8_t hit;
    uint8_t fire;
} HoverSnapshot;

static void UpdateHover(Table *table, int x, int y, int inside_window)
{
    uint32_t hover_slots[2] = { SLOT_MOUSE_LEAVE, SLOT_MOUSE_ENTER };
    HoverSnapshot stack_snap[64];
    HoverSnapshot *snap = stack_snap;
    uint32_t widget_count = 0;
    uint32_t snap_cap = 64u;
    Reg *retire = NULL;

    AcquireSRWLockExclusive(&g_lock);
    for (unsigned s = 0; s < 2u; ++s) {
        for (Reg *reg = table->slots[hover_slots[s]].head; reg; reg = reg->next) {
            if (reg->target_is_rect == 1u)
                ++widget_count;
        }
    }
    if (widget_count) {
        if (widget_count > snap_cap) {
            snap = (HoverSnapshot *)HeapAlloc(
                GetProcessHeap(), 0,
                (size_t)widget_count * sizeof(*snap));
            if (!snap) {
                ReleaseSRWLockExclusive(&g_lock);
                return;
            }
            snap_cap = widget_count;
        }
        uint32_t idx = 0;
        for (unsigned s = 0; s < 2u; ++s) {
            for (Reg *reg = table->slots[hover_slots[s]].head; reg; reg = reg->next) {
                if (reg->target_is_rect == 1u) {
                    ++reg->refs;
                    snap[idx].reg = reg;
                    snap[idx].object_type = reg->target_type;
                    snap[idx].object_id = reg->target_rect;
                    snap[idx].is_enter = (uint8_t)(s == 1u);
                    snap[idx].hit = 0u;
                    snap[idx].fire = 0u;
                    ++idx;
                }
            }
        }
        widget_count = idx;
    }
    ReleaseSRWLockExclusive(&g_lock);

    if (!widget_count)
        return;

    for (uint32_t i = 0; i < widget_count; ++i) {
        if (inside_window &&
            InterlockedCompareExchange(&snap[i].reg->dead, 0, 0) == 0) {
            snap[i].hit = PBE_OBJECT_HIT_TEST(
                table->window, snap[i].object_type, snap[i].object_id, x, y) ? 1u : 0u;
        }
    }

    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = 0; i < widget_count; ++i) {
        Reg *reg = snap[i].reg;
        if (InterlockedCompareExchange(&reg->dead, 0, 0) == 0) {
            uint8_t was_hovered = reg->hovered;
            reg->hovered = snap[i].hit;
            if (snap[i].is_enter)
                snap[i].fire = (!was_hovered && snap[i].hit) ? 1u : 0u;
            else
                snap[i].fire = (was_hovered && !snap[i].hit) ? 1u : 0u;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);

    for (uint32_t i = 0; i < widget_count; ++i) {
        Reg *reg = snap[i].reg;
        if (snap[i].fire && InterlockedCompareExchange(&reg->dead, 0, 0) == 0)
            Invoke(reg, x, y, 0, 0);
    }

    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = 0; i < widget_count; ++i) {
        Reg *reg = snap[i].reg;
        if (reg->refs)
            --reg->refs;
        if (!reg->refs && InterlockedCompareExchange(&reg->dead, 0, 0)) {
            reg->next = retire;
            retire = reg;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);

    if (snap != stack_snap)
        HeapFree(GetProcessHeap(), 0, snap);
    Retire(retire);
}

static void MouseMove(HWND window, Table *table, LPARAM lparam)
{
    int x = PBE_MOUSE_X(lparam), y = PBE_MOUSE_Y(lparam);
    int track_events = table->slots[SLOT_MOUSE_ENTER].count ||
                       table->slots[SLOT_MOUSE_LEAVE].count;
    table->mouse_x = x;
    table->mouse_y = y;

    if (track_events) {
        int in_win = MousePointInWindow(table, x, y);
        if (in_win) {
            if (!table->inside) {
                table->inside = 1;
                Fire(table, SLOT_MOUSE_ENTER, x, y, 0, 0, FIRE_WINDOW_ONLY, 0, 0);
            }
            if (!table->tracking_mouse) {
                TRACKMOUSEEVENT track;
                track.cbSize = sizeof(track);
                track.dwFlags = TME_LEAVE;
                track.hwndTrack = window;
                track.dwHoverTime = 0;
                table->tracking_mouse = TrackMouseEvent(&track) ? 1u : 0u;
            }
            UpdateHover(table, x, y, 1);
        } else if (table->inside) {
            table->inside = 0;
            table->tracking_mouse = 0;
            UpdateHover(table, x, y, 0);
            Fire(table, SLOT_MOUSE_LEAVE, 0, 0, 0, 0, FIRE_WINDOW_ONLY, 0, 0);
        } else {
            UpdateHover(table, x, y, 0);
        }
    }

    Fire(table, SLOT_MOUSE_MOTION, x, y, 0, 0, FIRE_MOUSE_HIT, x, y);
    for (uint32_t button = 1u; button <= 5u; ++button)
        if (table->buttons & (1u << (button - 1u)))
            MouseGestureMove(table, button, x, y);
}

static void MouseWheel(HWND window, Table *table, uint32_t slot_index,
                       WPARAM wparam, LPARAM lparam)
{
    POINT point;
    if (!table->slots[slot_index].head) return;
    point.x = PBE_MOUSE_X(lparam);
    point.y = PBE_MOUSE_Y(lparam);
    if (!ScreenToClient(window, &point)) return;
    Fire(table, slot_index, (int)(short)HIWORD(wparam), (int)point.x,
         (int)point.y, 0, FIRE_WHEEL, (int)point.x, (int)point.y);
}

static void ReleaseAll(HWND window, Table *table)
{
    uint64_t keys[4];
    uint32_t buttons = table->buttons;
    memcpy(keys, table->keys, sizeof(keys));
    memset(table->keys, 0, sizeof(table->keys));
    table->buttons = 0;
    table->inside = 0;
    table->tracking_mouse = 0;
    AcquireSRWLockExclusive(&g_lock);
    for (Reg *reg = table->slots[SLOT_MOUSE_ENTER].head; reg; reg = reg->next)
        reg->hovered = 0u;
    for (Reg *reg = table->slots[SLOT_MOUSE_LEAVE].head; reg; reg = reg->next)
        reg->hovered = 0u;
    ReleaseSRWLockExclusive(&g_lock);
    if (buttons && GetCapture() == window)
        ReleaseCapture();

    for (uint32_t i = 0; i < 5u; ++i) {
        if (buttons & (1u << i))
            MouseCancelEvents(table, i + 1u, table->mouse_x, table->mouse_y);
    }

    for (uint32_t vk = 0; vk < 256u; ++vk) {
        uint64_t bit = UINT64_C(1) << (vk & 63u);
        uint32_t other = 0, generic;
        if (!(keys[vk >> 6] & bit)) continue;
        keys[vk >> 6] &= ~bit;
        Fire(table, SLOT_KEY(EVENT_RELEASE, vk), 0, 0, 0, 0, FIRE_ALL, 0, 0);
        generic = GenericKey(vk, &other);
        if (generic && !(keys[other >> 6] & (UINT64_C(1) << (other & 63u))))
            Fire(table, SLOT_KEY(EVENT_RELEASE, generic), 0, 0, 0, 0, FIRE_ALL, 0, 0);
    }
}

static void CaptureLost(HWND window, Table *table)
{
    uint32_t buttons = table->buttons;
    POINT point;
    if (!buttons) return;
    table->buttons = 0;
    if (GetCursorPos(&point) && ScreenToClient(window, &point)) {
        table->mouse_x = (int)point.x;
        table->mouse_y = (int)point.y;
    }
    for (uint32_t i = 0; i < 5u; ++i) {
        if (buttons & (1u << i))
            MouseCancelEvents(table, i + 1u, table->mouse_x, table->mouse_y);
    }
}


static int HasDragInterest(const Table *table)
{
    if (!table->buttons) return 0;
    for (uint32_t b = 1u; b <= 5u; ++b)
        if ((table->buttons & (1u << (b - 1u))) &&
            (table->slots[SLOT_MOUSE_EVENT(MOUSE_DRAG_DROP, b)].count ||
             table->slots[SLOT_MOUSE_EVENT(MOUSE_CLICKED, b)].count))
            return 1;
    return 0;
}

static void FireRectWindowBoundary(Table *table, int32_t rect_id,
                                    uint32_t contact_now,
                                    uint32_t contact_swept,
                                    uint32_t outside_now)
{
    uint32_t touch_slot = SLOT_RECT_WINDOW_EVENT(RECT_WINDOW_TOUCH);
    uint32_t exit_slot = SLOT_RECT_WINDOW_EVENT(RECT_WINDOW_EXIT);
    if (!table || table->dying) return;

    if (table->slots[touch_slot].count)
        Fire(table, touch_slot, (int)contact_now, (int)contact_swept,
              (int)outside_now, 0, FIRE_RECT_WINDOW_EVENT, rect_id, 0);
    if (table->slots[exit_slot].count)
        Fire(table, exit_slot, (int)contact_now, (int)contact_swept,
              (int)outside_now, 0, FIRE_RECT_WINDOW_EVENT, rect_id, 0);
}

static void PBE_EventRectWindowBoundary(HWND window, int32_t rect_id,
                                         uint32_t contact_now,
                                         uint32_t contact_swept,
                                         uint32_t outside_now)
{
    void **table_slot;
    Table *table;
    if (!window || !IsWindow(window)) return;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId()) {
        LPARAM packed = (LPARAM)((contact_now & RECT_EDGE_MASK) |
             ((contact_swept & RECT_EDGE_MASK) << 4) |
             ((outside_now & RECT_EDGE_MASK) << 8));
        if (!PostMessageW(window, PBE_MSG_RECT_WINDOW_BOUNDS,
                           (WPARAM)(UINT_PTR)(uint32_t)rect_id, packed))
             SetError(PBE_EV_POST_FAILED);
        return;
    }

    table_slot = PBE_WindowEventsSlot(window);
    if (!table_slot) return;
    table = (Table *)*table_slot;
    if (!table || table->dying) return;
    ++table->busy;
    FireRectWindowBoundary(table, rect_id, contact_now,
                            contact_swept, outside_now);
    if (--table->busy == 0u && table->dying)
        HeapFree(GetProcessHeap(), 0, table);
}

void PBE_EventMessage(HWND window, void *opaque_table,
                      UINT message, WPARAM wparam, LPARAM lparam)
{
    Table *table = (Table *)opaque_table;
    uint32_t key = 0;
    if (!table || table->dying) return;

    switch (message) {
    case WM_KEYDOWN: case WM_SYSKEYDOWN: case WM_KEYUP: case WM_SYSKEYUP:
        key = NormalizeKey(wparam, lparam);
        if (!KeyHasInterest(table, key)) return;
        break;
    case WM_LBUTTONDOWN: case WM_LBUTTONUP:
        if (!MouseButtonInterested(table, MOUSE_LEFT) &&
            !(table->buttons & (1u << (MOUSE_LEFT - 1u)))) return;
        break;
    case WM_RBUTTONDOWN: case WM_RBUTTONUP:
        if (!MouseButtonInterested(table, MOUSE_RIGHT) &&
            !(table->buttons & (1u << (MOUSE_RIGHT - 1u)))) return;
        break;
    case WM_MBUTTONDOWN: case WM_MBUTTONUP:
        if (!MouseButtonInterested(table, MOUSE_MIDDLE) &&
            !(table->buttons & (1u << (MOUSE_MIDDLE - 1u)))) return;
        break;
    case WM_XBUTTONDOWN: case WM_XBUTTONUP: {
        uint32_t button = HIWORD(wparam) == XBUTTON1 ? MOUSE_X1 : MOUSE_X2;
        if (!MouseButtonInterested(table, button) &&
            !(table->buttons & (1u << (button - 1u)))) return;
        break;
    }
    case WM_MOUSEMOVE:
        if (!table->slots[SLOT_MOUSE_MOTION].count &&
            !table->slots[SLOT_MOUSE_ENTER].count &&
            !table->slots[SLOT_MOUSE_LEAVE].count && !HasDragInterest(table))
            return;
        break;
    case WM_MOUSEWHEEL:
        if (!table->slots[SLOT_MOUSE_WHEEL].count) return;
        break;
    case WM_MOUSEHWHEEL:
        if (!table->slots[SLOT_MOUSE_HWHEEL].count) return;
        break;
    case WM_CHAR:
        if (!table->slots[SLOT_CHAR].count) return;
        break;
    case WM_DROPFILES:
        if (!table->slots[SLOT_DROP_FILES].count) return;
        break;
    case WM_INPUT:
        if (!table->slots[SLOT_RAW_MOUSE].count) return;
        break;
    case WM_MOUSELEAVE:
        if (!table->inside && !table->slots[SLOT_MOUSE_LEAVE].count) return;
        break;
    case WM_ACTIVATE:
    case WM_SIZE:
        break;
    case WM_SIZING:
        if (table->resizing) return;
        break;
    case WM_EXITSIZEMOVE:
        if (!table->resizing) return;
        break;
    case WM_KILLFOCUS: case WM_CANCELMODE: case WM_ENTERSIZEMOVE:
    case WM_ENTERMENULOOP:
        if (!(table->buttons || table->keys[0] || table->keys[1] ||
              table->keys[2] || table->keys[3])) return;
        break;
    case WM_CAPTURECHANGED:
        if (!table->buttons) return;
        break;
    case PBE_MSG_RECT_WINDOW_BOUNDS:
        break;
    default:
        return;
    }

    ++table->busy;
    switch (message) {
    case WM_KEYDOWN: case WM_SYSKEYDOWN: KeyDown(table, key); break;
    case WM_KEYUP: case WM_SYSKEYUP: KeyUp(table, key); break;

    case WM_LBUTTONDOWN: ButtonDown(window, table, MOUSE_LEFT, lparam); break;
    case WM_LBUTTONUP:   ButtonUp(window, table, MOUSE_LEFT, lparam); break;
    case WM_RBUTTONDOWN: ButtonDown(window, table, MOUSE_RIGHT, lparam); break;
    case WM_RBUTTONUP:   ButtonUp(window, table, MOUSE_RIGHT, lparam); break;
    case WM_MBUTTONDOWN: ButtonDown(window, table, MOUSE_MIDDLE, lparam); break;
    case WM_MBUTTONUP:   ButtonUp(window, table, MOUSE_MIDDLE, lparam); break;
    case WM_XBUTTONDOWN:
        ButtonDown(window, table, HIWORD(wparam) == XBUTTON1 ? MOUSE_X1 : MOUSE_X2, lparam);
        break;
    case WM_XBUTTONUP:
        ButtonUp(window, table, HIWORD(wparam) == XBUTTON1 ? MOUSE_X1 : MOUSE_X2, lparam);
        break;

    case WM_MOUSEMOVE: MouseMove(window, table, lparam); break;
    case WM_MOUSEWHEEL:
        MouseWheel(window, table, SLOT_MOUSE_WHEEL, wparam, lparam); break;
    case WM_MOUSEHWHEEL:
        MouseWheel(window, table, SLOT_MOUSE_HWHEEL, wparam, lparam); break;
    case WM_MOUSELEAVE:
        table->inside = 0;
        table->tracking_mouse = 0;
        UpdateHover(table, 0, 0, 0);
        Fire(table, SLOT_MOUSE_LEAVE, 0, 0, 0, 0, FIRE_WINDOW_ONLY, 0, 0);
        break;

    case WM_ACTIVATE: {
        uint32_t active = LOWORD(wparam) != WA_INACTIVE;
        if (active != table->active) {
            table->active = active;
            Fire(table, SLOT_WINDOW_EVENT(active ? WINDOW_ACTIVE : WINDOW_INACTIVE),
                 0, 0, 0, 0, FIRE_ALL, 0, 0);
        }
        break;
    }
    case WM_SIZE: {
        uint32_t width = (uint32_t)LOWORD(lparam);
        uint32_t height = (uint32_t)HIWORD(lparam);
        if (width != table->client_w || height != table->client_h) {
            table->client_w = width;
            table->client_h = height;
            if (table->slots[SLOT_WINDOW_EVENT(WINDOW_RESIZE)].count)
                Fire(table, SLOT_WINDOW_EVENT(WINDOW_RESIZE), (int)width, (int)height,
                     0, 0, FIRE_ALL, 0, 0);
        }
        break;
    }
    case WM_SIZING:
        if (!table->resizing) {
            table->resizing = 1u;
            Fire(table, SLOT_WINDOW_EVENT(WINDOW_RESIZE_START), 0, 0, 0, 0,
                 FIRE_ALL, 0, 0);
        }
        break;
    case WM_EXITSIZEMOVE:
        table->resizing = 0u;
        Fire(table, SLOT_WINDOW_EVENT(WINDOW_RESIZE_END), 0, 0, 0, 0,
             FIRE_ALL, 0, 0);
        break;

    case WM_KILLFOCUS: case WM_CANCELMODE: case WM_ENTERSIZEMOVE:
    case WM_ENTERMENULOOP:
        ReleaseAll(window, table);
        break;
    case WM_CAPTURECHANGED: CaptureLost(window, table); break;

    case PBE_MSG_RECT_WINDOW_BOUNDS: {
        uint32_t packed = (uint32_t)lparam;
        FireRectWindowBoundary(table, (int32_t)(uint32_t)wparam,
                               packed & RECT_EDGE_MASK,
                               (packed >> 4) & RECT_EDGE_MASK,
                               (packed >> 8) & RECT_EDGE_MASK);
        break;
    }
    case WM_INPUT: {
        UINT size = 0u;
        GetRawInputData((HRAWINPUT)lparam, RID_INPUT, NULL, &size, sizeof(RAWINPUTHEADER));
        if (size == 0u || size > 256u) break;
        BYTE raw_buf[256];
        if (GetRawInputData((HRAWINPUT)lparam, RID_INPUT, raw_buf, &size, sizeof(RAWINPUTHEADER)) != size)
            break;
        const RAWINPUT *ri = (const RAWINPUT *)raw_buf;
        if (ri->header.dwType != RIM_TYPEMOUSE) break;
        int32_t dx = (int32_t)ri->data.mouse.lLastX;
        int32_t dy = (int32_t)ri->data.mouse.lLastY;
        if (dx == 0 && dy == 0) break;
        PBE_RawMouseCallback cbs[32];
        Reg *regs[32];
        UINT32 n = 0u;
        AcquireSRWLockExclusive(&g_lock);
        for (Reg *it = table->slots[SLOT_RAW_MOUSE].head; it && n < 32u; it = it->next) {
            if (!InterlockedCompareExchange(&it->dead, 0, 0) && it->callback) {
                ++it->refs;
                regs[n] = it;
                cbs[n] = (PBE_RawMouseCallback)it->callback;
                ++n;
            }
        }
        ReleaseSRWLockExclusive(&g_lock);
        for (UINT32 i = 0; i < n; ++i) cbs[i](dx, dy);
        if (n) {
            Reg *retire = NULL;
            AcquireSRWLockExclusive(&g_lock);
            for (UINT32 i = 0; i < n; ++i) {
                if (--regs[i]->refs == 0u && InterlockedCompareExchange(&regs[i]->dead, 0, 0)) {
                    regs[i]->next = retire; retire = regs[i];
                }
            }
            ReleaseSRWLockExclusive(&g_lock);
            Retire(retire);
        }
        break;
    }
    case WM_CHAR: {
        uint32_t ch = (uint32_t)(wparam & 0xFFFFu);
        uint32_t cp = 0u;
        if (ch >= 0xD800u && ch < 0xDC00u) {
            table->pending_surrogate = (uint16_t)ch;
            break;
        } else if (ch >= 0xDC00u && ch < 0xE000u) {
            if (table->pending_surrogate) {
                cp = 0x10000u + (((uint32_t)table->pending_surrogate - 0xD800u) << 10) + (ch - 0xDC00u);
                table->pending_surrogate = 0u;
            } else {
                break;
            }
        } else {
            table->pending_surrogate = 0u;
            cp = ch;
        }
        /* Snapshot callbacks outside g_lock */
        PBE_CharCallback cbs[32];
        Reg *regs[32];
        UINT32 n = 0u;
        AcquireSRWLockExclusive(&g_lock);
        for (Reg *it = table->slots[SLOT_CHAR].head; it && n < 32u; it = it->next) {
            if (!InterlockedCompareExchange(&it->dead, 0, 0) && it->callback) {
                ++it->refs;
                regs[n] = it;
                cbs[n] = (PBE_CharCallback)it->callback;
                ++n;
            }
        }
        ReleaseSRWLockExclusive(&g_lock);
        for (UINT32 i = 0; i < n; ++i) cbs[i](cp);
        if (n) {
            Reg *retire = NULL;
            AcquireSRWLockExclusive(&g_lock);
            for (UINT32 i = 0; i < n; ++i) {
                if (--regs[i]->refs == 0u && InterlockedCompareExchange(&regs[i]->dead, 0, 0)) {
                    regs[i]->next = retire; retire = regs[i];
                }
            }
            ReleaseSRWLockExclusive(&g_lock);
            Retire(retire);
        }
        break;
    }
    case WM_DROPFILES: {
        typedef UINT (WINAPI *DragQueryFileWFn)(HANDLE, UINT, LPWSTR, UINT);
        typedef void (WINAPI *DragFinishFn)(HANDLE);
        static HMODULE s_shell = NULL;
        static DragQueryFileWFn s_query = NULL;
        static DragFinishFn s_finish = NULL;
        if (!s_shell) {
            s_shell = LoadLibraryW(L"shell32.dll");
            if (s_shell) {
                s_query = (DragQueryFileWFn)(void *)GetProcAddress(s_shell, "DragQueryFileW");
                s_finish = (DragFinishFn)(void *)GetProcAddress(s_shell, "DragFinish");
            }
        }
        HANDLE hdrop = (HANDLE)wparam;
        if (!s_query || !s_finish) break;
        UINT count = s_query(hdrop, 0xFFFFFFFFu, NULL, 0u);
        for (UINT fi = 0; fi < count; ++fi) {
            UINT len = s_query(hdrop, fi, NULL, 0u);
            if (!len) continue;
            wchar_t *path = (wchar_t *)HeapAlloc(GetProcessHeap(), 0, ((SIZE_T)len + 1u) * sizeof(wchar_t));
            if (!path) continue;
            s_query(hdrop, fi, path, len + 1u);
            PBE_DropFileCallback cbs[32];
            Reg *regs[32];
            UINT32 n = 0u;
            AcquireSRWLockExclusive(&g_lock);
            for (Reg *it = table->slots[SLOT_DROP_FILES].head; it && n < 32u; it = it->next) {
                if (!InterlockedCompareExchange(&it->dead, 0, 0) && it->callback) {
                    ++it->refs;
                    regs[n] = it;
                    cbs[n] = (PBE_DropFileCallback)it->callback;
                    ++n;
                }
            }
            ReleaseSRWLockExclusive(&g_lock);
            for (UINT32 i = 0; i < n; ++i) cbs[i](path);
            if (n) {
                Reg *retire = NULL;
                AcquireSRWLockExclusive(&g_lock);
                for (UINT32 i = 0; i < n; ++i) {
                    if (--regs[i]->refs == 0u && InterlockedCompareExchange(&regs[i]->dead, 0, 0)) {
                        regs[i]->next = retire; retire = regs[i];
                    }
                }
                ReleaseSRWLockExclusive(&g_lock);
                Retire(retire);
            }
            HeapFree(GetProcessHeap(), 0, path);
        }
        s_finish(hdrop);
        break;
    }
    }

    if (--table->busy == 0u && table->dying)
        HeapFree(GetProcessHeap(), 0, table);
}

static int ResolveMouseOwner(uint32_t object_type, int32_t object_id,
                             HWND *out_window)
{
    HWND window = NULL;
    if (!WidgetApiReady(object_type)) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (!PBE_OBJECT_EXISTS(object_type, object_id)) {
        SetError(PBE_EV_NOT_FOUND);
        return 0;
    }
    if (RectApiReady())
        window = g_rect_get_window();
    if (object_type != PBE_WIDGET_RECT && (!window || !IsWindow(window))) {
        window = (HWND)InterlockedCompareExchangePointer(
            (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    }
    if (!window || !IsWindow(window)) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    *out_window = window;
    return 1;
}

/* API C: questi simboli sono i puntatori diretti esposti da PBE_EVENT.py. */
uint64_t NewKeyEvent(int event_type, int virtual_key, HWND window, void *callback)
{
    if (event_type < (int)EVENT_PRESS || event_type > (int)EVENT_CLICKED ||
        virtual_key < 1 || virtual_key > 255) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    return Add64(window, SLOT_KEY((uint32_t)event_type, (uint32_t)virtual_key),
                 callback, CALLBACK_0, 0, 0, PBE_WIDGET_RECT);
}

uint64_t NewMouseEvent(int event_type, INT_PTR target, int button, void *callback)
{
    HWND window = NULL;
    int32_t rect_id = 0;
    int target_is_rect = 0;
    uint32_t slot;
    uint8_t callback_kind = CALLBACK_2;

    if (event_type < (int)MOUSE_MOTION || event_type > (int)MOUSE_DRAG_DROP ||
        (event_type == (int)MOUSE_MOTION ? button != 0 :
         (button < (int)MOUSE_LEFT || button > (int)MOUSE_X2))) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (target == PBE_TARGET_PRIMARY) {
        window = NULL;
    } else if (IsWindow((HWND)(UINT_PTR)target)) {
        window = (HWND)(UINT_PTR)target;
    } else {
        if (target < INT32_MIN || target > INT32_MAX) {
            SetError(PBE_EV_INVALID_ARG);
            return 0;
        }
        rect_id = (int32_t)target;
        target_is_rect = 1;
        if (!ResolveMouseOwner(PBE_WIDGET_RECT, rect_id, &window))
            return 0;
    }

    slot = MouseEventSlot((uint32_t)event_type, (uint32_t)button);
    if (event_type == (int)MOUSE_DRAG_DROP)
        callback_kind = CALLBACK_4;
    return Add64(window, slot, callback, callback_kind, rect_id,
                 target_is_rect, PBE_WIDGET_RECT);
}

uint64_t NewWindowEvent(int event_type, HWND window, void *callback)
{
    if (event_type < (int)WINDOW_ACTIVE || event_type > (int)WINDOW_RESIZE_END) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    return Add64(window, SLOT_WINDOW_EVENT((uint32_t)event_type), callback,
                 event_type == (int)WINDOW_RESIZE ? CALLBACK_2 : CALLBACK_0,
                 0, 0, PBE_WIDGET_RECT);
}

uint64_t NewRectWindowEvent(int event_mask, int32_t rect_id, void *callback)
{
    const uint32_t valid_mask = RECT_WINDOW_TOUCH | RECT_WINDOW_EXIT |
                                RECT_WINDOW_WITH_INFO | RECT_WINDOW_NO_INFO;
    uint32_t type_mask = (uint32_t)event_mask &
                         (RECT_WINDOW_TOUCH | RECT_WINDOW_EXIT);
    uint32_t info_mask = (uint32_t)event_mask &
                         (RECT_WINDOW_WITH_INFO | RECT_WINDOW_NO_INFO);
    uint32_t contact_mask = 0u, outside_mask = 0u;
    uint8_t callback_kind;
    HWND window;
    uint64_t id;
    uint32_t index_plus_one, generation;

    if ((uint32_t)event_mask & ~valid_mask ||
        (type_mask != RECT_WINDOW_TOUCH && type_mask != RECT_WINDOW_EXIT) ||
        (info_mask != RECT_WINDOW_WITH_INFO && info_mask != RECT_WINDOW_NO_INFO)) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (!RectApiReady() || !g_rect_set_window_event_hook ||
        !g_rect_window_event_state) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (!g_rect_get_window || !(window = g_rect_get_window()) ||
        !IsWindow(window)) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    {
        int result = g_rect_window_event_state(
            rect_id, &contact_mask, &outside_mask);
        if (result != PBE_EV_OK) {
            SetError(result);
            return 0;
        }
    }

    callback_kind = info_mask == RECT_WINDOW_WITH_INFO
        ? CALLBACK_1 : CALLBACK_0;
    id = Add64(window,
               SLOT_RECT_WINDOW_EVENT(type_mask),
               callback,
               callback_kind,
               rect_id,
               2,
               PBE_WIDGET_RECT);
    if (!id) return 0;

    index_plus_one = (uint32_t)id;
    generation = (uint32_t)(id >> 32);
    AcquireSRWLockExclusive(&g_lock);
    if (index_plus_one && index_plus_one <= g_ids_used) {
        IdEntry *entry = &g_ids[index_plus_one - 1u];
        if (entry->reg && entry->generation == generation)
            entry->reg->boundary_state = (uint8_t)(
                type_mask == RECT_WINDOW_TOUCH ? contact_mask : outside_mask);
    }
    ReleaseSRWLockExclusive(&g_lock);

    AcquireRectWindowHook();
    SetError(PBE_EV_OK);
    return id;
}

/* Alias compatibili con le versioni precedenti del modulo eventi. */
uint64_t EventKeyAdd(HWND window, int event_type, int virtual_key, void *callback)
{
    return NewKeyEvent(event_type, virtual_key, window, callback);
}

uint64_t EventMouseAdd(HWND window, int event_type, int button, void *callback)
{
    uint32_t mapped;
    if (event_type == (int)EVENT_PRESS) mapped = MOUSE_CLICK_PRESS;
    else if (event_type == (int)EVENT_RELEASE) mapped = MOUSE_CLICK_RELEASE;
    else { SetError(PBE_EV_INVALID_ARG); return 0; }
    return NewMouseEvent((int)mapped,
                         window ? (INT_PTR)(UINT_PTR)window : PBE_TARGET_PRIMARY,
                         button, callback);
}

uint64_t EventMouseMoveAdd(HWND window, void *callback)
{
    return Add64(window, SLOT_MOUSE_MOTION, callback, CALLBACK_2,
                 0, 0, PBE_WIDGET_RECT);
}

uint64_t EventMouseWheelAdd(HWND window, void *callback)
{
    return Add64(window, SLOT_MOUSE_WHEEL, callback, CALLBACK_3,
                 0, 0, PBE_WIDGET_RECT);
}

uint64_t EventMouseHWheelAdd(HWND window, void *callback)
{
    return Add64(window, SLOT_MOUSE_HWHEEL, callback, CALLBACK_3,
                 0, 0, PBE_WIDGET_RECT);
}

uint64_t EventMouseEnterAdd(HWND window, void *callback)
{
    return Add64(window, SLOT_MOUSE_ENTER, callback, CALLBACK_2,
                 0, 0, PBE_WIDGET_RECT);
}

uint64_t EventMouseLeaveAdd(HWND window, void *callback)
{
    return Add64(window, SLOT_MOUSE_LEAVE, callback, CALLBACK_0,
                 0, 0, PBE_WIDGET_RECT);
}

static uint64_t AddWidgetEvent(uint32_t object_type, int32_t object_id,
                               uint32_t slot, uint8_t callback_kind,
                               void *callback)
{
    HWND window = NULL;
    if (!callback) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    if (!ResolveMouseOwner(object_type, object_id, &window))
        return 0;
    return Add64(window, slot, callback, callback_kind,
                 object_id, 1, (uint8_t)object_type);
}

uint64_t EventWidgetMouseAdd(uint32_t object_type, int32_t object_id,
                             int event_type, int button, void *callback)
{
    uint32_t slot;
    uint8_t callback_kind = CALLBACK_2;
    if (event_type < (int)MOUSE_MOTION || event_type > (int)MOUSE_DRAG_DROP ||
        (event_type == (int)MOUSE_MOTION ? button != 0 :
         (button < (int)MOUSE_LEFT || button > (int)MOUSE_X2))) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    slot = MouseEventSlot((uint32_t)event_type, (uint32_t)button);
    if (event_type == (int)MOUSE_DRAG_DROP)
        callback_kind = CALLBACK_4;
    return AddWidgetEvent(object_type, object_id, slot, callback_kind, callback);
}

uint64_t EventWidgetMouseMoveAdd(uint32_t object_type, int32_t object_id,
                                 void *callback)
{
    return AddWidgetEvent(object_type, object_id, SLOT_MOUSE_MOTION,
                          CALLBACK_2, callback);
}

uint64_t EventWidgetMouseWheelAdd(uint32_t object_type, int32_t object_id,
                                  void *callback)
{
    return AddWidgetEvent(object_type, object_id, SLOT_MOUSE_WHEEL,
                          CALLBACK_3, callback);
}

uint64_t EventWidgetMouseHWheelAdd(uint32_t object_type, int32_t object_id,
                                   void *callback)
{
    return AddWidgetEvent(object_type, object_id, SLOT_MOUSE_HWHEEL,
                          CALLBACK_3, callback);
}

uint64_t EventWidgetMouseEnterAdd(uint32_t object_type, int32_t object_id,
                                  void *callback)
{
    return AddWidgetEvent(object_type, object_id, SLOT_MOUSE_ENTER,
                          CALLBACK_2, callback);
}

uint64_t EventWidgetMouseLeaveAdd(uint32_t object_type, int32_t object_id,
                                  void *callback)
{
    return AddWidgetEvent(object_type, object_id, SLOT_MOUSE_LEAVE,
                          CALLBACK_0, callback);
}

static HWND ResolveQueryWindow(HWND window, int prefer_rect_window)
{
    if (window)
        return IsWindow(window) ? window : NULL;
    if (prefer_rect_window && RectApiReady() && g_rect_get_window) {
        HWND rw = g_rect_get_window();
        if (rw && IsWindow(rw))
            return rw;
    }
    window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (window && IsWindow(window))
        return window;
    if (!prefer_rect_window && RectApiReady() && g_rect_get_window) {
        HWND rw = g_rect_get_window();
        if (rw && IsWindow(rw))
            return rw;
    }
    return NULL;
}

int EventMousePos(HWND window, int *out_x, int *out_y)
{
    POINT pt;
    if (!out_x || !out_y) {
        SetError(PBE_EV_INVALID_ARG);
        return PBE_EV_INVALID_ARG;
    }
    window = ResolveQueryWindow(window, 0);
    if (!window) {
        SetError(PBE_EV_INVALID_ARG);
        return PBE_EV_INVALID_ARG;
    }
    if (!GetCursorPos(&pt) || !ScreenToClient(window, &pt)) {
        SetError(PBE_EV_INVALID_ARG);
        return PBE_EV_INVALID_ARG;
    }
    *out_x = (int)pt.x;
    *out_y = (int)pt.y;
    SetError(PBE_EV_OK);
    return PBE_EV_OK;
}

int EventWidgetHitTest(HWND window, uint32_t object_type, int32_t object_id,
                       int x, int y)
{
    if (object_type > PBE_WIDGET_LINE) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    window = ResolveQueryWindow(window, 1);
    if (!window) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    SetError(PBE_EV_OK);
    return ObjectHitTest(window, object_type, object_id, x, y) != 0 ? 1 : 0;
}

int EventWidgetIsHovered(HWND window, uint32_t object_type, int32_t object_id)
{
    POINT screen_pt, client_pt;
    RECT client;
    if (object_type > PBE_WIDGET_LINE) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    window = ResolveQueryWindow(window, 1);
    if (!window) {
        SetError(PBE_EV_INVALID_ARG);
        return 0;
    }
    SetError(PBE_EV_OK);
    if (!IsWindowVisible(window) || IsIconic(window))
        return 0;
    if (!GetCursorPos(&screen_pt))
        return 0;
    if (WindowFromPoint(screen_pt) != window && GetCapture() != window)
        return 0;
    client_pt = screen_pt;
    if (!ScreenToClient(window, &client_pt) || !GetClientRect(window, &client))
        return 0;
    if (client_pt.x < client.left || client_pt.x >= client.right ||
        client_pt.y < client.top || client_pt.y >= client.bottom)
        return 0;
    return ObjectHitTest(window, object_type, object_id,
                         (int)client_pt.x, (int)client_pt.y) != 0 ? 1 : 0;
}

int EventRemove(uint64_t id)
{
    uint32_t index_plus_one = (uint32_t)id;
    uint32_t generation = (uint32_t)(id >> 32);
    Reg *reg = NULL, *retire = NULL;
    if (!id || !index_plus_one || !generation) {
        SetError(PBE_EV_NOT_FOUND);
        return PBE_EV_NOT_FOUND;
    }
    AcquireSRWLockExclusive(&g_lock);
    if (index_plus_one <= g_ids_used) {
        IdEntry *entry = &g_ids[index_plus_one - 1u];
        if (entry->reg && entry->generation == generation) {
            reg = entry->reg;
            if (reg->table->thread_id != GetCurrentThreadId()) {
                ReleaseSRWLockExclusive(&g_lock);
                SetError(PBE_EV_WRONG_THREAD);
                return PBE_EV_WRONG_THREAD;
            }
            DetachLocked(reg);
            if (!reg->refs) retire = reg;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
    if (!reg) {
        SetError(PBE_EV_NOT_FOUND);
        return PBE_EV_NOT_FOUND;
    }
    Retire(retire);
    SetError(PBE_EV_OK);
    return PBE_EV_OK;
}

static uint32_t RemoveAll(Table *table)
{
    Reg *retire = NULL;
    uint32_t removed = 0;
    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = 0; i < SLOT_COUNT; ++i) {
        while (table->slots[i].head) {
            Reg *reg = table->slots[i].head;
            DetachLocked(reg);
            ++removed;
            if (!reg->refs) {
                reg->next = retire;
                retire = reg;
            }
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
    Retire(retire);
    return removed;
}

int EventRemoveWindow(HWND window)
{
    void **table_slot;
    Table *table;
    if (!window) {
        window = (HWND)InterlockedCompareExchangePointer(
            (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    }
    if (!window || !IsWindow(window)) {
        SetError(PBE_EV_INVALID_ARG);
        return PBE_EV_INVALID_ARG;
    }
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId()) {
        SetError(PBE_EV_WRONG_THREAD);
        return PBE_EV_WRONG_THREAD;
    }
    table_slot = PBE_WindowEventsSlot(window);
    if (!table_slot) {
        SetError(PBE_EV_INVALID_ARG);
        return PBE_EV_INVALID_ARG;
    }
    table = (Table *)*table_slot;
    if (!table) {
        SetError(PBE_EV_OK);
        return 0;
    }
    SetError(PBE_EV_OK);
    return (int)RemoveAll(table);
}

void PBE_EventDestroy(void *opaque_table)
{
    Table *table = (Table *)opaque_table;
    if (!table) return;
    table->dying = 1u;
    (void)RemoveAll(table);
    if (!table->busy)
        HeapFree(GetProcessHeap(), 0, table);
}

void EventSetReleaseHook(PBE_ReleaseHook hook)
{
    InterlockedExchangePointer(&g_release_hook, (PVOID)hook);
}

int EventLastError(void)
{
    return (int)g_last_error;
}

int EventSetLimit(uint32_t kind, uint64_t value)
{
    switch (kind) {
    case PBE_EVENT_LIMIT_REGISTRATIONS:
        if (value > (uint64_t)(UINT32_MAX - 1u)) return PBE_EV_INVALID_ARG;
        g_limit_registrations = (uint32_t)value;
        return PBE_EV_OK;
    case PBE_EVENT_LIMIT_DRAG_PX:
        if (value == 0u) { g_limit_drag_px = 4u; return PBE_EV_OK; }
        if (value < 1u || value > 4096u) return PBE_EV_INVALID_ARG;
        g_limit_drag_px = (uint32_t)value;
        return PBE_EV_OK;
    default:
        return PBE_EV_INVALID_ARG;
    }
}

int EventGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return PBE_EV_INVALID_ARG;
    switch (kind) {
    case PBE_EVENT_LIMIT_REGISTRATIONS: *out_value = (uint64_t)g_limit_registrations; return PBE_EV_OK;
    case PBE_EVENT_LIMIT_DRAG_PX: *out_value = (uint64_t)g_limit_drag_px; return PBE_EV_OK;
    default: return PBE_EV_INVALID_ARG;
    }
}

int EventReserve(uint32_t registrations)
{
    IdEntry *next;
    SIZE_T bytes;
    if (!registrations) return PBE_EV_OK;
    if (g_limit_registrations && registrations > g_limit_registrations)
        return PBE_EV_OUT_OF_MEMORY;
    if (registrations > UINT32_MAX / (uint32_t)sizeof(IdEntry))
        return PBE_EV_OUT_OF_MEMORY;
    AcquireSRWLockExclusive(&g_lock);
    if (registrations <= g_ids_capacity) {
        ReleaseSRWLockExclusive(&g_lock);
        return PBE_EV_OK;
    }
    bytes = (SIZE_T)registrations * sizeof(IdEntry);
    next = g_ids
        ? (IdEntry *)HeapReAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, g_ids, bytes)
        : (IdEntry *)HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, bytes);
    if (!next) {
        ReleaseSRWLockExclusive(&g_lock);
        return PBE_EV_OUT_OF_MEMORY;
    }
    g_ids = next;
    g_ids_capacity = registrations;
    EventNotePeak((uint64_t)bytes);
    ReleaseSRWLockExclusive(&g_lock);
    return PBE_EV_OK;
}

int EventMemoryTrim(void)
{
    uint32_t highest = 0u, has_live = 0u;
    uint32_t new_used, target_cap;
    IdEntry *next;
    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = g_ids_used; i > 0u; --i) {
        if (g_ids && g_ids[i - 1u].reg) {
            highest = i - 1u;
            has_live = 1u;
            break;
        }
    }
    if (!has_live) {
        if (g_ids) {
            HeapFree(GetProcessHeap(), 0, g_ids);
            g_ids = NULL;
        }
        g_ids_capacity = 0u;
        g_ids_used = 0u;
        g_free_head = 0u;
        ReleaseSRWLockExclusive(&g_lock);
        return PBE_EV_OK;
    }
    new_used = highest + 1u;
    g_ids_used = new_used;
    g_free_head = 0u;
    for (uint32_t i = new_used; i > 0u; --i) {
        uint32_t idx = i - 1u;
        if (!g_ids[idx].reg) {
            g_ids[idx].next_free = g_free_head;
            g_free_head = idx + 1u;
        }
    }
    target_cap = 64u;
    while (target_cap < new_used) {
        if (target_cap > UINT32_MAX / 2u) {
            target_cap = new_used;
            break;
        }
        target_cap *= 2u;
    }
    if (target_cap < g_ids_capacity) {
        SIZE_T bytes = (SIZE_T)target_cap * sizeof(IdEntry);
        next = (IdEntry *)HeapReAlloc(GetProcessHeap(), 0, g_ids, bytes);
        if (next) {
            g_ids = next;
            g_ids_capacity = target_cap;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
    return PBE_EV_OK;
}

uint64_t EventMemoryPeakBytes(void)
{
    uint64_t peak;
    AcquireSRWLockShared(&g_lock);
    peak = g_event_peak_bytes;
    uint64_t cur = EventCurrentBytesLocked();
    if (cur > peak) peak = cur;
    ReleaseSRWLockShared(&g_lock);
    return peak;
}

int EventClearAll(void)
{
    Reg *retire = NULL;
    AcquireSRWLockExclusive(&g_lock);
    for (uint32_t i = 0u; i < g_ids_used; ++i) {
        Reg *reg = g_ids ? g_ids[i].reg : NULL;
        if (!reg) continue;
        DetachLocked(reg);
        if (!reg->refs) {
            reg->next = retire;
            retire = reg;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
    Retire(retire);
    SetError(PBE_EV_OK);
    return PBE_EV_OK;
}

/* ========================================================================= */
/* Char, DropFiles & Dynamic XInput Gamepad                                  */
/* ========================================================================= */
typedef struct PbeXInputGamepad {
    WORD wButtons;
    BYTE bLeftTrigger;
    BYTE bRightTrigger;
    SHORT sThumbLX;
    SHORT sThumbLY;
    SHORT sThumbRX;
    SHORT sThumbRY;
} PbeXInputGamepad;

typedef struct PbeXInputState {
    DWORD dwPacketNumber;
    PbeXInputGamepad Gamepad;
} PbeXInputState;

typedef struct PbeXInputVibration {
    WORD wLeftMotorSpeed;
    WORD wRightMotorSpeed;
} PbeXInputVibration;

typedef DWORD (WINAPI *PbeXInputGetStateFn)(DWORD dwUserIndex, PbeXInputState *pState);
typedef DWORD (WINAPI *PbeXInputSetStateFn)(DWORD dwUserIndex, PbeXInputVibration *pVibration);

static HMODULE g_xinput_dll;
static PbeXInputGetStateFn g_xinput_get_state;
static PbeXInputSetStateFn g_xinput_set_state;
static int g_xinput_tried;

static int EnsureXInputLocked(void)
{
    if (g_xinput_get_state) return 1;
    if (g_xinput_tried) return 0;
    g_xinput_tried = 1;
    g_xinput_dll = LoadLibraryW(L"xinput1_4.dll");
    if (!g_xinput_dll) g_xinput_dll = LoadLibraryW(L"xinput9_1_0.dll");
    if (!g_xinput_dll) g_xinput_dll = LoadLibraryW(L"xinput1_3.dll");
    if (!g_xinput_dll) return 0;
    g_xinput_get_state = (PbeXInputGetStateFn)(void *)GetProcAddress(g_xinput_dll, "XInputGetState");
    g_xinput_set_state = (PbeXInputSetStateFn)(void *)GetProcAddress(g_xinput_dll, "XInputSetState");
    return g_xinput_get_state != NULL;
}

typedef struct GpReg {
    uint64_t id;
    int32_t pad;
    uint32_t mask_or_axis;
    int is_axis;
    void *callback;
    struct GpReg *next;
} GpReg;

static GpReg *g_gp_head;
static PbeXInputState g_gp_prev[4];
static int g_gp_connected[4];

static void GpUnlinkByIdLocked(uint64_t id)
{
    GpReg **pp = &g_gp_head;
    while (*pp) {
        if ((*pp)->id == id) {
            GpReg *dead = *pp;
            *pp = dead->next;
            HeapFree(GetProcessHeap(), 0, dead);
            return;
        }
        pp = &(*pp)->next;
    }
}

uint64_t EventCharAdd(HWND window, void *callback)
{
    if (!callback) { SetError(PBE_EV_INVALID_ARG); return 0; }
    return Add64(window, SLOT_CHAR, callback, 0u, 0, 0, 0u);
}

uint64_t EventDropFileAdd(HWND window, void *callback)
{
    typedef void (WINAPI *DragAcceptFilesFn)(HWND, BOOL);
    static HMODULE s_shell = NULL;
    static DragAcceptFilesFn s_accept = NULL;
    if (!callback) { SetError(PBE_EV_INVALID_ARG); return 0; }
    if (!window) {
        window = (HWND)InterlockedCompareExchangePointer(
            (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    }
    if (!window || !IsWindow(window)) { SetError(PBE_EV_INVALID_ARG); return 0; }
    if (!s_shell) {
        s_shell = LoadLibraryW(L"shell32.dll");
        if (s_shell) s_accept = (DragAcceptFilesFn)(void *)GetProcAddress(s_shell, "DragAcceptFiles");
    }
    if (s_accept) s_accept(window, TRUE);
    return Add64(window, SLOT_DROP_FILES, callback, 0u, 0, 0, 0u);
}

int PBE_EventWindowClose(HWND window, void *opaque_table)
{
    Table *table = (Table *)opaque_table;
    (void)window;
    if (!table || !table->slots[SLOT_WIN_CLOSE].count) return 1;
    PBE_WindowCloseCallback cbs[32];
    Reg *regs[32];
    UINT32 n = 0u;
    AcquireSRWLockExclusive(&g_lock);
    for (Reg *it = table->slots[SLOT_WIN_CLOSE].head; it && n < 32u; it = it->next) {
        if (!InterlockedCompareExchange(&it->dead, 0, 0) && it->callback) {
            ++it->refs;
            regs[n] = it;
            cbs[n] = (PBE_WindowCloseCallback)it->callback;
            ++n;
        }
    }
    ReleaseSRWLockExclusive(&g_lock);
    int allow = 1;
    for (UINT32 i = 0; i < n; ++i) {
        if (cbs[i]() == 0) allow = 0;
    }
    if (n) {
        Reg *retire = NULL;
        AcquireSRWLockExclusive(&g_lock);
        for (UINT32 i = 0; i < n; ++i) {
            if (--regs[i]->refs == 0u && InterlockedCompareExchange(&regs[i]->dead, 0, 0)) {
                regs[i]->next = retire; retire = regs[i];
            }
        }
        ReleaseSRWLockExclusive(&g_lock);
        Retire(retire);
    }
    return allow;
}

uint64_t EventWindowCloseAdd(HWND window, void *callback)
{
    if (!callback) { SetError(PBE_EV_INVALID_ARG); return 0; }
    return Add64(window, SLOT_WIN_CLOSE, callback, 0u, 0, 0, 0u);
}

uint64_t EventRawMouseAdd(HWND window, void *callback)
{
    if (!callback) { SetError(PBE_EV_INVALID_ARG); return 0; }
    if (!window) {
        window = (HWND)InterlockedCompareExchangePointer(
            (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    }
    if (!window || !IsWindow(window)) { SetError(PBE_EV_INVALID_ARG); return 0; }
    RAWINPUTDEVICE rid;
    rid.usUsagePage = 0x01u; /* HID_USAGE_PAGE_GENERIC */
    rid.usUsage = 0x02u;     /* HID_USAGE_GENERIC_MOUSE */
    rid.dwFlags = 0u;
    rid.hwndTarget = window;
    (void)RegisterRawInputDevices(&rid, 1u, sizeof(rid));
    return Add64(window, SLOT_RAW_MOUSE, callback, 0u, 0, 0, 0u);
}

static uint64_t AddGamepadReg(int32_t pad, uint32_t mask_or_axis, int is_axis, void *callback)
{
    if (!callback || pad < 0 || pad >= 4) { SetError(PBE_EV_INVALID_ARG); return 0; }
    Reg *reg = (Reg *)HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, sizeof(Reg));
    if (!reg) { SetError(PBE_EV_OUT_OF_MEMORY); return 0; }
    GpReg *gp = (GpReg *)HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, sizeof(GpReg));
    if (!gp) { HeapFree(GetProcessHeap(), 0, reg); SetError(PBE_EV_OUT_OF_MEMORY); return 0; }
    reg->callback = callback;
    reg->table = NULL;
    reg->target_rect = pad;
    reg->target_is_rect = (uint8_t)is_axis;
    reg->target_type = (uint8_t)mask_or_axis;
    AcquireSRWLockExclusive(&g_lock);
    uint64_t id = IdAlloc(reg);
    if (!id) {
        ReleaseSRWLockExclusive(&g_lock);
        HeapFree(GetProcessHeap(), 0, gp);
        HeapFree(GetProcessHeap(), 0, reg);
        SetError(PBE_EV_OUT_OF_MEMORY);
        return 0;
    }
    gp->id = id;
    gp->pad = pad;
    gp->mask_or_axis = mask_or_axis;
    gp->is_axis = is_axis;
    gp->callback = callback;
    gp->next = g_gp_head;
    g_gp_head = gp;
    ReleaseSRWLockExclusive(&g_lock);
    SetError(PBE_EV_OK);
    return id;
}

uint64_t EventGamepadButtonAdd(int32_t pad, uint32_t button_mask, void *callback)
{
    if (!button_mask) { SetError(PBE_EV_INVALID_ARG); return 0; }
    return AddGamepadReg(pad, button_mask, 0, callback);
}

uint64_t EventGamepadAxisAdd(int32_t pad, uint32_t axis, void *callback)
{
    if (axis >= 6u) { SetError(PBE_EV_INVALID_ARG); return 0; }
    return AddGamepadReg(pad, axis, 1, callback);
}

int GamepadRumble(int32_t pad, float low, float high)
{
    if (pad < 0 || pad >= 4) return PBE_EV_INVALID_ARG;
    if (low < 0.0f) low = 0.0f; else if (low > 1.0f) low = 1.0f;
    if (high < 0.0f) high = 0.0f; else if (high > 1.0f) high = 1.0f;
    AcquireSRWLockExclusive(&g_lock);
    int ok = EnsureXInputLocked() && g_xinput_set_state != NULL;
    PbeXInputSetStateFn fn = g_xinput_set_state;
    ReleaseSRWLockExclusive(&g_lock);
    if (!ok) return PBE_EV_INVALID_ARG;
    PbeXInputVibration vib;
    vib.wLeftMotorSpeed = (WORD)(low * 65535.0f + 0.5f);
    vib.wRightMotorSpeed = (WORD)(high * 65535.0f + 0.5f);
    return fn((DWORD)pad, &vib) == ERROR_SUCCESS ? PBE_EV_OK : -3;
}

static float NormStick(SHORT v)
{
    float f = v < 0 ? ((float)v / 32768.0f) : ((float)v / 32767.0f);
    return f < -1.0f ? -1.0f : (f > 1.0f ? 1.0f : f);
}

static float AxisValue(const PbeXInputGamepad *gp, uint32_t axis)
{
    switch (axis) {
    case 0u: return NormStick(gp->sThumbLX);
    case 1u: return NormStick(gp->sThumbLY);
    case 2u: return NormStick(gp->sThumbRX);
    case 3u: return NormStick(gp->sThumbRY);
    case 4u: return (float)gp->bLeftTrigger / 255.0f;
    case 5u: return (float)gp->bRightTrigger / 255.0f;
    default: return 0.0f;
    }
}

int GamepadGetState(int32_t pad, float *out8)
{
    if (pad < 0 || pad >= 4 || !out8) return PBE_EV_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(float));
    AcquireSRWLockExclusive(&g_lock);
    int ok = EnsureXInputLocked();
    PbeXInputGetStateFn fn = g_xinput_get_state;
    ReleaseSRWLockExclusive(&g_lock);
    if (!ok || !fn) return 0;
    PbeXInputState st;
    memset(&st, 0, sizeof(st));
    if (fn((DWORD)pad, &st) != ERROR_SUCCESS) return 0;
    out8[0] = NormStick(st.Gamepad.sThumbLX);
    out8[1] = NormStick(st.Gamepad.sThumbLY);
    out8[2] = NormStick(st.Gamepad.sThumbRX);
    out8[3] = NormStick(st.Gamepad.sThumbRY);
    out8[4] = (float)st.Gamepad.bLeftTrigger / 255.0f;
    out8[5] = (float)st.Gamepad.bRightTrigger / 255.0f;
    out8[6] = (float)st.Gamepad.wButtons;
    out8[7] = 1.0f;
    return 1;
}

typedef struct GpDispatch {
    int is_axis;
    int32_t pad;
    uint32_t btn_or_axis;
    int pressed;
    float value;
    void *cb;
} GpDispatch;

void EventPollGamepads(void)
{
    AcquireSRWLockShared(&g_lock);
    int has_gp = (g_gp_head != NULL);
    ReleaseSRWLockShared(&g_lock);
    if (!has_gp) return;

    AcquireSRWLockExclusive(&g_lock);
    if (!EnsureXInputLocked() || !g_xinput_get_state) {
        ReleaseSRWLockExclusive(&g_lock);
        return;
    }
    PbeXInputGetStateFn fn = g_xinput_get_state;
    ReleaseSRWLockExclusive(&g_lock);

    GpDispatch evs[64];
    UINT32 nev = 0u;

    for (int pad = 0; pad < 4; ++pad) {
        PbeXInputState cur;
        memset(&cur, 0, sizeof(cur));
        int conn = (fn((DWORD)pad, &cur) == ERROR_SUCCESS);
        int was = g_gp_connected[pad];
        g_gp_connected[pad] = conn;
        if (!conn && !was) continue;
        PbeXInputGamepad prev = g_gp_prev[pad].Gamepad;
        PbeXInputGamepad now = conn ? cur.Gamepad : (PbeXInputGamepad){0};
        WORD diff = (WORD)(prev.wButtons ^ now.wButtons);
        g_gp_prev[pad] = cur;

        AcquireSRWLockShared(&g_lock);
        for (GpReg *it = g_gp_head; it && nev < 64u; it = it->next) {
            if (it->pad != pad) continue;
            if (!it->is_axis) {
                if (diff & it->mask_or_axis) {
                    uint32_t bits = diff & it->mask_or_axis;
                    for (uint32_t b = 1u; b <= 0x8000u && nev < 64u; b <<= 1) {
                        if (bits & b) {
                            evs[nev].is_axis = 0;
                            evs[nev].pad = pad;
                            evs[nev].btn_or_axis = b;
                            evs[nev].pressed = (now.wButtons & b) ? 1 : 0;
                            evs[nev].cb = it->callback;
                            ++nev;
                        }
                    }
                }
            } else {
                float ov = AxisValue(&prev, it->mask_or_axis);
                float nv = AxisValue(&now, it->mask_or_axis);
                if (ov != nv && (ov > 0.01f || ov < -0.01f || nv > 0.01f || nv < -0.01f)) {
                    evs[nev].is_axis = 1;
                    evs[nev].pad = pad;
                    evs[nev].btn_or_axis = it->mask_or_axis;
                    evs[nev].value = nv;
                    evs[nev].cb = it->callback;
                    ++nev;
                }
            }
        }
        ReleaseSRWLockShared(&g_lock);
    }

    for (UINT32 i = 0; i < nev; ++i) {
        if (evs[i].is_axis)
            ((PBE_GamepadAxisCallback)evs[i].cb)(evs[i].pad, evs[i].btn_or_axis, evs[i].value);
        else
            ((PBE_GamepadBtnCallback)evs[i].cb)(evs[i].pad, evs[i].btn_or_axis, evs[i].pressed);
    }
}

int EventMemoryStats(uint64_t *out8)
{
    if (!out8) return PBE_EV_INVALID_ARG;
    memset(out8, 0, 8u * sizeof(uint64_t));
    AcquireSRWLockShared(&g_lock);
    uint64_t bytes = EventCurrentBytesLocked();
    if (bytes > g_event_peak_bytes) g_event_peak_bytes = bytes;
    out8[0] = bytes;
    out8[1] = 0u;
    out8[2] = (uint64_t)g_ids_capacity;
    out8[3] = (uint64_t)g_ids_used;
    out8[4] = (uint64_t)SLOT_COUNT;
    out8[5] = (uint64_t)g_limit_drag_px;
    out8[6] = (uint64_t)g_limit_registrations;
    out8[7] = 2u;
    ReleaseSRWLockShared(&g_lock);
    return PBE_EV_OK;
}
