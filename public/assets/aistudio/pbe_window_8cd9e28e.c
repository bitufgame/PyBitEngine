#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0601
#include <windows.h>
#include <stdint.h>

#define PBE_X(v) ((uint64_t)(v) << 32)

#define PBE_FULLSCREEN_RAW   0x00000002u
#define PBE_CENTER_RAW       0x00000800u
#define PBE_CLIENTSIZE_RAW   0x00008000u
#define PBE_HIDECURSOR_RAW   0x00800000u
#define PBE_NOPAINT_RAW      0x01000000u
#define PBE_CLICKTHROUGH_RAW 0x10000000u
#define PBE_INTERNAL_MASK (PBE_FULLSCREEN_RAW | PBE_CENTER_RAW | PBE_CLIENTSIZE_RAW | PBE_HIDECURSOR_RAW | PBE_NOPAINT_RAW | PBE_CLICKTHROUGH_RAW)

#define PBE_CLASS_NAME L"PBE"
#define PBE_MSG_RECT_WINDOW_BOUNDS (WM_APP + 0x34u)
#define PBE_MSG_SET_TRANSPARENT_RECTS (WM_APP + 0x36u)
#define PBE_MSG_SET_CURSOR (WM_APP + 0x37u)

#define PBE_CURSOR_NONE        (-1)
#define PBE_CURSOR_ARROW         0
#define PBE_CURSOR_IBEAM         1
#define PBE_CURSOR_WAIT          2
#define PBE_CURSOR_CROSS         3
#define PBE_CURSOR_UPARROW       4
#define PBE_CURSOR_SIZENWSE      5
#define PBE_CURSOR_SIZENESW      6
#define PBE_CURSOR_SIZEWE        7
#define PBE_CURSOR_SIZENS        8
#define PBE_CURSOR_SIZEALL       9
#define PBE_CURSOR_NO           10
#define PBE_CURSOR_HAND         11
#define PBE_CURSOR_APPSTARTING  12
#define PBE_CURSOR_HELP         13
#define PBE_CURSOR_CUSTOM      100

typedef struct PBE_TransparentRectsRequest {
    RECT *rects;
    UINT count;
} PBE_TransparentRectsRequest;

typedef struct PBE_SetCursorRequest {
    HCURSOR cursor;
    BOOL owned;
    BOOL hidden;
    int32_t cursor_id;
} PBE_SetCursorRequest;

typedef struct PBE_WindowData PBE_WindowData;

struct PBE_WindowData {
    DWORD flags;
    DWORD restore_style;
    DWORD restore_ex_style;
    BOOL fullscreen;
    BOOL counted;
    RECT restore_rect;
    int client_w;
    int client_h;
    RECT *transparent_rects;
    UINT transparent_rect_count;
    HCURSOR cursor;
    BOOL cursor_owned;
    BOOL cursor_hidden;
    BOOL cursor_locked;
    int32_t cursor_id;
    HICON icon_small;
    HICON icon_big;
    int min_w;
    int min_h;
    int max_w;
    int max_h;
    HWND window;
    void *events;
    PBE_WindowData *next;
};

typedef struct PBE_WindowCreateParam {
    PBE_WindowData *data;
    BOOL attached;
} PBE_WindowCreateParam;

static HINSTANCE g_instance;
static BOOL g_class_registered;
static LONG g_window_count;
static uint32_t g_limit_windows;
static uint32_t g_limit_transparent_rects;
static uint32_t g_reserved_transparent_rects;
static RECT *g_transparent_scratch;
#define PBE_WINDOW_LIMIT_WINDOWS           0u
#define PBE_WINDOW_LIMIT_TRANSPARENT_RECTS 1u
static SRWLOCK g_class_lock = SRWLOCK_INIT;
static SRWLOCK g_windows_lock = SRWLOCK_INIT;
static PBE_WindowData *g_windows;
HWND volatile g_pbe_primary_window = NULL;

/* Implementate in pbe_event.c e compilate nella stessa DLL. */
extern void PBE_EventMessage(HWND window, void *table, UINT message,
                             WPARAM wparam, LPARAM lparam);
extern int PBE_EventWindowClose(HWND window, void *table);
extern void PBE_EventDestroy(void *table);

static void PBE_ApplyCursorClip(HWND window, BOOL lock)
{
    if (!lock) {
        ClipCursor(NULL);
        return;
    }
    RECT rc;
    if (GetClientRect(window, &rc)) {
        POINT tl = {rc.left, rc.top};
        POINT br = {rc.right, rc.bottom};
        ClientToScreen(window, &tl);
        ClientToScreen(window, &br);
        rc.left = tl.x;
        rc.top = tl.y;
        rc.right = br.x;
        rc.bottom = br.y;
        ClipCursor(&rc);
    }
}

static LRESULT CALLBACK PBE_WndProc(HWND window, UINT message,
                                    WPARAM wparam, LPARAM lparam);

static HCURSOR PBE_LoadSystemCursor(int32_t cursor_id)
{
    WORD resource_id;
    switch (cursor_id) {
    case PBE_CURSOR_ARROW:       resource_id = 32512u; break; /* IDC_ARROW */
    case PBE_CURSOR_IBEAM:       resource_id = 32513u; break; /* IDC_IBEAM */
    case PBE_CURSOR_WAIT:        resource_id = 32514u; break; /* IDC_WAIT */
    case PBE_CURSOR_CROSS:       resource_id = 32515u; break; /* IDC_CROSS */
    case PBE_CURSOR_UPARROW:     resource_id = 32516u; break; /* IDC_UPARROW */
    case PBE_CURSOR_SIZENWSE:    resource_id = 32642u; break; /* IDC_SIZENWSE */
    case PBE_CURSOR_SIZENESW:    resource_id = 32643u; break; /* IDC_SIZENESW */
    case PBE_CURSOR_SIZEWE:      resource_id = 32644u; break; /* IDC_SIZEWE */
    case PBE_CURSOR_SIZENS:      resource_id = 32645u; break; /* IDC_SIZENS */
    case PBE_CURSOR_SIZEALL:     resource_id = 32646u; break; /* IDC_SIZEALL */
    case PBE_CURSOR_NO:          resource_id = 32648u; break; /* IDC_NO */
    case PBE_CURSOR_HAND:        resource_id = 32649u; break; /* IDC_HAND */
    case PBE_CURSOR_APPSTARTING: resource_id = 32650u; break; /* IDC_APPSTARTING */
    case PBE_CURSOR_HELP:        resource_id = 32651u; break; /* IDC_HELP */
    default: return NULL;
    }
    return LoadCursorW(NULL, MAKEINTRESOURCEW(resource_id));
}

static void PBE_RefreshCursorNow(HWND window, PBE_WindowData *data)
{
    POINT pt;
    BOOL apply = FALSE;
    if (!window || !data)
        return;
    if (GetCapture() == window) {
        apply = TRUE;
    } else if (GetCursorPos(&pt) && WindowFromPoint(pt) == window) {
        LRESULT hit = SendMessageW(window, WM_NCHITTEST, 0,
                                   MAKELPARAM(pt.x, pt.y));
        if (hit == HTCLIENT)
            apply = TRUE;
    }
    if (!apply)
        return;
    if (data->cursor_hidden || (data->flags & PBE_HIDECURSOR_RAW))
        SetCursor(NULL);
    else
        SetCursor(data->cursor
                  ? data->cursor
                  : LoadCursorW(NULL, MAKEINTRESOURCEW(32512u)));
}

static void PBE_ApplyWindowCursor(HWND window, PBE_WindowData *data,
                                  HCURSOR new_cursor, BOOL owned,
                                  BOOL hidden, int32_t cursor_id)
{
    HCURSOR old_cursor = NULL;
    BOOL old_owned = FALSE;
    if (!data)
        return;
    AcquireSRWLockExclusive(&g_windows_lock);
    old_cursor = data->cursor;
    old_owned = data->cursor_owned;
    data->cursor = new_cursor;
    data->cursor_owned = owned;
    data->cursor_hidden = hidden;
    data->cursor_id = cursor_id;
    if (!hidden)
        data->flags &= ~PBE_HIDECURSOR_RAW;
    ReleaseSRWLockExclusive(&g_windows_lock);

    if (old_owned && old_cursor && old_cursor != new_cursor)
        DestroyCursor(old_cursor);
    PBE_RefreshCursorNow(window, data);
}

static void PBE_RegisterWindowData(HWND window, PBE_WindowData *data)
{
    AcquireSRWLockExclusive(&g_windows_lock);
    data->window = window;
    data->next = g_windows;
    g_windows = data;
    if (!g_pbe_primary_window)
        InterlockedExchangePointer((PVOID volatile *)&g_pbe_primary_window, window);
    ReleaseSRWLockExclusive(&g_windows_lock);
}

static void PBE_UnregisterWindowData(PBE_WindowData *data)
{
    PBE_WindowData **link;
    HWND primary;

    if (!data)
        return;

    AcquireSRWLockExclusive(&g_windows_lock);
    for (link = &g_windows; *link; link = &(*link)->next) {
        if (*link == data) {
            *link = data->next;
            break;
        }
    }

    primary = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (primary == data->window) {
        HWND next_primary = g_windows ? g_windows->window : NULL;
        InterlockedExchangePointer((PVOID volatile *)&g_pbe_primary_window,
                                   next_primary);
    }
    ReleaseSRWLockExclusive(&g_windows_lock);
}

static BOOL PBE_IsManagedWindow(HWND window)
{
    PBE_WindowData *data;
    BOOL found = FALSE;
    AcquireSRWLockShared(&g_windows_lock);
    for (data = g_windows; data; data = data->next) {
        if (data->window == window) {
            found = TRUE;
            break;
        }
    }
    ReleaseSRWLockShared(&g_windows_lock);
    return found;
}

/* Restituisce l'indirizzo del campo eventi appartenente alla finestra. */
void **PBE_WindowEventsSlot(HWND window)
{
    PBE_WindowData *data;
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return NULL;
    data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
    if (!data || data->window != window)
        return NULL;
    return &data->events;
}

static void PBE_UnpackFlags(uint64_t flags, DWORD *style,
                            DWORD *ex_style, DWORD *pbe_flags)
{
    DWORD high = (DWORD)(flags >> 32);
    *style = (DWORD)flags;
    *pbe_flags = high & PBE_INTERNAL_MASK;
    *ex_style = high & ~PBE_INTERNAL_MASK;
}

/* DPI awareness: per-monitor v2 se disponibile (Windows 10 1703+), altrimenti
   la modalita' system-aware storica. Senza awareness il DWM scala il bitmap
   della finestra con un filtro che sporca ogni bordo netto: la grafica
   renderizzata dalla GPU non e' piu' quella mostrata. Se il processo e' gia'
   DPI-aware (manifest, host Python, altra libreria) la chiamata fallisce e
   l'impostazione esistente viene mantenuta. */
static void PBE_EnableDpiAwareness(void)
{
    typedef BOOL (WINAPI *SetCtxFn)(HANDLE);
    HMODULE user32 = GetModuleHandleW(L"user32.dll");
    SetCtxFn set_ctx = user32 ? (SetCtxFn)(void (*)(void))GetProcAddress(
                                    user32, "SetProcessDpiAwarenessContext") : NULL;
    /* DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 == (HANDLE)-4 */
    if (set_ctx && set_ctx((HANDLE)(INT_PTR)-4)) return;
    if (set_ctx && GetLastError() == ERROR_ACCESS_DENIED) return;   /* gia' impostata */
    (void)SetProcessDPIAware();
}

static BOOL PBE_EnsureClass(void)
{
    BOOL result = TRUE;
    AcquireSRWLockExclusive(&g_class_lock);
    if (!g_class_registered) {
        PBE_EnableDpiAwareness();
        WNDCLASSEXW wc = {0};
        wc.cbSize = sizeof(wc);
        wc.style = CS_OWNDC | CS_HREDRAW | CS_VREDRAW;
        wc.lpfnWndProc = PBE_WndProc;
        wc.hInstance = g_instance;
        wc.hCursor = LoadCursorW(NULL, MAKEINTRESOURCEW(32512));
        wc.hbrBackground = (HBRUSH)GetStockObject(BLACK_BRUSH);
        wc.lpszClassName = PBE_CLASS_NAME;
        if (!RegisterClassExW(&wc) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS)
            result = FALSE;
        else
            g_class_registered = TRUE;
    }
    ReleaseSRWLockExclusive(&g_class_lock);
    return result;
}

static void PBE_GetMonitorRect(HWND reference, int x, int y, RECT *rect)
{
    HMONITOR monitor;
    if (reference) {
        monitor = MonitorFromWindow(reference, MONITOR_DEFAULTTONEAREST);
    } else {
        POINT point = {x, y};
        monitor = MonitorFromPoint(point, MONITOR_DEFAULTTONEAREST);
    }

    MONITORINFO info = {0};
    info.cbSize = sizeof(info);
    if (monitor && GetMonitorInfoW(monitor, &info)) {
        *rect = info.rcMonitor;
    } else {
        rect->left = 0;
        rect->top = 0;
        rect->right = GetSystemMetrics(SM_CXSCREEN);
        rect->bottom = GetSystemMetrics(SM_CYSCREEN);
    }
}

static void PBE_CenterRect(HWND reference, int x, int y, RECT *rect)
{
    RECT monitor;
    PBE_GetMonitorRect(reference, x, y, &monitor);
    int w = rect->right - rect->left;
    int h = rect->bottom - rect->top;
    rect->left = monitor.left + ((monitor.right - monitor.left) - w) / 2;
    rect->top = monitor.top + ((monitor.bottom - monitor.top) - h) / 2;
    rect->right = rect->left + w;
    rect->bottom = rect->top + h;
}

typedef UINT (WINAPI *PBE_GetDpiForWindowFn)(HWND);
typedef UINT (WINAPI *PBE_GetDpiForSystemFn)(void);
typedef BOOL (WINAPI *PBE_AdjustWindowRectExForDpiFn)(LPRECT, DWORD, BOOL, DWORD, UINT);
typedef HRESULT (WINAPI *PBE_GetDpiForMonitorFn)(HMONITOR, int, UINT *, UINT *);

static INIT_ONCE g_dpi_once = INIT_ONCE_STATIC_INIT;
static PBE_GetDpiForWindowFn g_get_dpi_for_window;
static PBE_GetDpiForSystemFn g_get_dpi_for_system;
static PBE_AdjustWindowRectExForDpiFn g_adjust_rect_for_dpi;
static PBE_GetDpiForMonitorFn g_get_dpi_for_monitor;

static BOOL CALLBACK PBE_ResolveDpiApi(PINIT_ONCE once, PVOID parameter, PVOID *context)
{
    HMODULE user32 = GetModuleHandleW(L"user32.dll");
    HMODULE shcore = GetModuleHandleW(L"shcore.dll");
    (void)once;
    (void)parameter;
    (void)context;
    if (!shcore)
        shcore = LoadLibraryW(L"shcore.dll");
    if (user32) {
        FARPROC p = GetProcAddress(user32, "GetDpiForWindow");
        if (p) memcpy(&g_get_dpi_for_window, &p, sizeof(p));
        p = GetProcAddress(user32, "GetDpiForSystem");
        if (p) memcpy(&g_get_dpi_for_system, &p, sizeof(p));
        p = GetProcAddress(user32, "AdjustWindowRectExForDpi");
        if (p) memcpy(&g_adjust_rect_for_dpi, &p, sizeof(p));
    }
    if (shcore) {
        FARPROC p = GetProcAddress(shcore, "GetDpiForMonitor");
        if (p) memcpy(&g_get_dpi_for_monitor, &p, sizeof(p));
    }
    return TRUE;
}

static UINT PBE_GetDpi(HWND window, HWND parent, int x, int y)
{
    UINT dpi = 0;
    InitOnceExecuteOnce(&g_dpi_once, PBE_ResolveDpiApi, NULL, NULL);
    if (window && g_get_dpi_for_window) {
        dpi = g_get_dpi_for_window(window);
        if (dpi) return dpi;
    }
    if (g_get_dpi_for_monitor) {
        HMONITOR mon;
        UINT dx = 0, dy = 0;
        if (window)
            mon = MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST);
        else if (parent)
            mon = MonitorFromWindow(parent, MONITOR_DEFAULTTONEAREST);
        else {
            POINT pt = {x, y};
            mon = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
        }
        if (mon && SUCCEEDED(g_get_dpi_for_monitor(mon, 0, &dx, &dy)) && dx)
            return dx;
    }
    if (parent && g_get_dpi_for_window) {
        dpi = g_get_dpi_for_window(parent);
        if (dpi) return dpi;
    }
    if (g_get_dpi_for_system) {
        dpi = g_get_dpi_for_system();
        if (dpi) return dpi;
    }
    {
        HDC dc = GetDC(NULL);
        if (dc) {
            int log_x = GetDeviceCaps(dc, LOGPIXELSX);
            ReleaseDC(NULL, dc);
            if (log_x > 0) return (UINT)log_x;
        }
    }
    return 96u;
}

static void PBE_ClientToWindowSize(HWND window, HWND parent, int x, int y,
                                   DWORD style, DWORD ex_style,
                                   int client_w, int client_h,
                                   int *window_w, int *window_h)
{
    RECT rect = {0, 0, client_w, client_h};
    UINT dpi = PBE_GetDpi(window, parent, x, y);
    if (g_adjust_rect_for_dpi && dpi)
        g_adjust_rect_for_dpi(&rect, style & ~WS_VISIBLE, FALSE, ex_style, dpi);
    else
        AdjustWindowRectEx(&rect, style & ~WS_VISIBLE, FALSE, ex_style);
    *window_w = rect.right - rect.left;
    *window_h = rect.bottom - rect.top;
}

static void PBE_SaveGeometry(HWND window, PBE_WindowData *data)
{
    RECT rect;
    RECT client;
    if (!data || data->fullscreen)
        return;

    if (GetWindowRect(window, &rect) && GetClientRect(window, &client)) {
        data->restore_rect = rect;
        data->client_w = client.right - client.left;
        data->client_h = client.bottom - client.top;
    }
}

/* Apply client-coordinate holes as a native window region. Windows then
   exposes the desktop beneath those areas, independent of the renderer.
   Keep the outer silhouette rounded like a Windows 11 window instead of
   turning it into a visibly square region when holes are enabled. */
static BOOL PBE_ApplyTransparentRects(HWND window, PBE_WindowData *data)
{
    RECT bounds, client;
    POINT client_origin = {0, 0};
    HRGN visible;
    int width, height;

    if (!data || !data->transparent_rect_count)
        return SetWindowRgn(window, NULL, TRUE) != 0;
    if (!GetWindowRect(window, &bounds) || !GetClientRect(window, &client) ||
        !ClientToScreen(window, &client_origin))
        return FALSE;

    width = bounds.right - bounds.left;
    height = bounds.bottom - bounds.top;
    if (width <= 0 || height <= 0)
        return FALSE;
    {
        DWORD style = (DWORD)GetWindowLongPtrW(window, GWL_STYLE);
        BOOL rounded = !data->fullscreen &&
                       (style & WS_CAPTION) != 0 &&
                       (style & WS_MAXIMIZE) == 0;
        if (rounded) {
            UINT dpi = PBE_GetDpi(window, NULL, 0, 0);
            int corner = (int)((16u * dpi + 48u) / 96u); /* 8 DIP radius */
            if (corner > width) corner = width;
            if (corner > height) corner = height;
            visible = CreateRoundRectRgn(0, 0, width + 1, height + 1, corner, corner);
        } else {
            visible = CreateRectRgn(0, 0, width, height);
        }
    }
    if (!visible)
        return FALSE;

    int offset_x = client_origin.x - bounds.left;
    int offset_y = client_origin.y - bounds.top;
    for (UINT i = 0; i < data->transparent_rect_count; ++i) {
        RECT r = data->transparent_rects[i];
        HRGN hole;
        if (r.right <= r.left || r.bottom <= r.top)
            continue;
        hole = CreateRectRgn(r.left + offset_x, r.top + offset_y,
                             r.right + offset_x, r.bottom + offset_y);
        if (!hole) {
            DeleteObject(visible);
            return FALSE;
        }
        CombineRgn(visible, visible, hole, RGN_DIFF);
        DeleteObject(hole);
    }
    /* SetWindowRgn takes ownership of visible on success. */
    if (!SetWindowRgn(window, visible, TRUE)) {
        DeleteObject(visible);
        return FALSE;
    }
    return TRUE;
}

static int PBE_IsInputMessage(UINT message)
{
    switch (message) {
    case WM_KEYDOWN:
    case WM_KEYUP:
    case WM_SYSKEYDOWN:
    case WM_SYSKEYUP:
    case WM_LBUTTONDOWN:
    case WM_LBUTTONUP:
    case WM_RBUTTONDOWN:
    case WM_RBUTTONUP:
    case WM_MBUTTONDOWN:
    case WM_MBUTTONUP:
    case WM_XBUTTONDOWN:
    case WM_XBUTTONUP:
    case WM_MOUSEMOVE:
    case WM_MOUSEWHEEL:
    case WM_MOUSEHWHEEL:
    case WM_MOUSELEAVE:
    case WM_ACTIVATE:
    case WM_SIZE:
    case WM_SIZING:
    case WM_EXITSIZEMOVE:
    case WM_DPICHANGED:
    case WM_KILLFOCUS:
    case WM_CANCELMODE:
    case WM_ENTERSIZEMOVE:
    case WM_ENTERMENULOOP:
    case WM_CAPTURECHANGED:
    case WM_CHAR:
    case WM_DROPFILES:
    case WM_INPUT:
    case PBE_MSG_RECT_WINDOW_BOUNDS:
        return 1;
    default:
        return 0;
    }
}

static LRESULT CALLBACK PBE_WndProc(HWND window, UINT message,
                                    WPARAM wparam, LPARAM lparam)
{
    PBE_WindowData *data = (PBE_WindowData *)GetWindowLongPtrW(
        window, GWLP_USERDATA);

    switch (message) {
    case WM_NCCREATE: {
        const CREATESTRUCTW *cs = (const CREATESTRUCTW *)lparam;
        PBE_WindowCreateParam *param =
            cs ? (PBE_WindowCreateParam *)cs->lpCreateParams : NULL;
        if (param && param->data) {
            data = param->data;
            SetWindowLongPtrW(window, GWLP_USERDATA, (LONG_PTR)data);
            PBE_RegisterWindowData(window, data);
            param->attached = TRUE;
        }
        return DefWindowProcW(window, message, wparam, lparam);
    }

    case WM_CREATE:
        if (data && !data->counted) {
            data->counted = TRUE;
            InterlockedIncrement(&g_window_count);
        }
        break;

    case WM_ERASEBKGND:
        return 1;

    case WM_PAINT: {
        PAINTSTRUCT ps;
        HDC dc = BeginPaint(window, &ps);
        if (!data || !(data->flags & PBE_NOPAINT_RAW))
            FillRect(dc, &ps.rcPaint, (HBRUSH)GetStockObject(BLACK_BRUSH));
        EndPaint(window, &ps);
        return 0;
    }

    case WM_SETCURSOR:
        if (LOWORD(lparam) == HTCLIENT && data) {
            if (data->cursor_hidden || (data->flags & PBE_HIDECURSOR_RAW)) {
                SetCursor(NULL);
                return TRUE;
            }
            if (data->cursor) {
                SetCursor(data->cursor);
                return TRUE;
            }
        }
        break;

    case WM_SYSCOMMAND:
        /* Block Alt / F10 modal menu loop (keeps Alt+F4 SC_CLOSE intact) */
        if ((wparam & 0xFFF0u) == SC_KEYMENU && lparam == 0)
            return 0;
        break;

    case WM_GETMINMAXINFO:
        if (data && (data->min_w > 0 || data->min_h > 0 ||
                     data->max_w > 0 || data->max_h > 0)) {
            MINMAXINFO *mmi = (MINMAXINFO *)lparam;
            if (data->min_w > 0) mmi->ptMinTrackSize.x = data->min_w;
            if (data->min_h > 0) mmi->ptMinTrackSize.y = data->min_h;
            if (data->max_w > 0) mmi->ptMaxTrackSize.x = data->max_w;
            if (data->max_h > 0) mmi->ptMaxTrackSize.y = data->max_h;
            return 0;
        }
        break;

    case WM_MOVE:
        if (data && data->cursor_locked && GetForegroundWindow() == window)
            PBE_ApplyCursorClip(window, TRUE);
        break;

    case WM_SIZE:
        if (data && data->transparent_rect_count)
            PBE_ApplyTransparentRects(window, data);
        if (data && data->cursor_locked && GetForegroundWindow() == window)
            PBE_ApplyCursorClip(window, TRUE);
        break;

    case WM_KILLFOCUS:
        if (data && data->cursor_locked)
            ClipCursor(NULL);
        break;

    case WM_SETFOCUS:
        if (data && data->cursor_locked)
            PBE_ApplyCursorClip(window, TRUE);
        break;

    case WM_CLOSE:
        if (data && data->events && !PBE_EventWindowClose(window, data->events))
            return 0;
        break;

    case WM_DPICHANGED: {
        const RECT *suggested = (const RECT *)lparam;
        if (suggested) {
            SetWindowPos(window, NULL,
                         suggested->left, suggested->top,
                         suggested->right - suggested->left,
                         suggested->bottom - suggested->top,
                         SWP_NOZORDER | SWP_NOACTIVATE);
            if (data && !data->fullscreen)
                PBE_SaveGeometry(window, data);
            if (data && data->transparent_rect_count)
                PBE_ApplyTransparentRects(window, data);
        }
        return 0;
    }

    case PBE_MSG_SET_TRANSPARENT_RECTS: {
        PBE_TransparentRectsRequest *request =
            (PBE_TransparentRectsRequest *)lparam;
        RECT *old_rects;
        UINT old_count;
        if (!data || !request)
            return ERROR_INVALID_WINDOW_HANDLE;
        old_rects = data->transparent_rects;
        old_count = data->transparent_rect_count;
        data->transparent_rects = request->rects;
        data->transparent_rect_count = request->count;
        SetLastError(ERROR_SUCCESS);
        if (!PBE_ApplyTransparentRects(window, data)) {
            data->transparent_rects = old_rects;
            data->transparent_rect_count = old_count;
            return (LRESULT)(GetLastError() ? GetLastError() : ERROR_GEN_FAILURE);
        }
        if (old_rects)
            HeapFree(GetProcessHeap(), 0, old_rects);
        return ERROR_SUCCESS;
    }

    case PBE_MSG_SET_CURSOR: {
        PBE_SetCursorRequest *request = (PBE_SetCursorRequest *)lparam;
        if (!data || !request)
            return ERROR_INVALID_WINDOW_HANDLE;
        PBE_ApplyWindowCursor(window, data, request->cursor, request->owned,
                              request->hidden, request->cursor_id);
        return ERROR_SUCCESS;
    }

    case WM_NCHITTEST:
        if (data && (data->flags & PBE_CLICKTHROUGH_RAW))
            return HTTRANSPARENT;
        break;

    case WM_DESTROY:
        if (data && data->counted && InterlockedDecrement(&g_window_count) == 0)
            PostQuitMessage(0);
        return 0;

    case WM_NCDESTROY: {
        LRESULT result = DefWindowProcW(window, message, wparam, lparam);
        data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
        SetWindowLongPtrW(window, GWLP_USERDATA, 0);
        if (data) {
            void *events = data->events;
            data->events = NULL;
            if (events)
                PBE_EventDestroy(events);
            PBE_UnregisterWindowData(data);
            if (data->transparent_rects)
                HeapFree(GetProcessHeap(), 0, data->transparent_rects);
            if (data->cursor_owned && data->cursor)
                DestroyCursor(data->cursor);
            if (data->cursor_locked)
                ClipCursor(NULL);
            if (data->icon_small)
                DestroyIcon(data->icon_small);
            if (data->icon_big)
                DestroyIcon(data->icon_big);
            HeapFree(GetProcessHeap(), 0, data);
        }
        return result;
    }
    }

    /* Il default proc viene eseguito prima della callback: se DefWindowProc
       provoca la distruzione della finestra (es. WM_CLOSE), rileggiamo userdata
       e non tocchiamo mai il vecchio puntatore. */
    LRESULT result = DefWindowProcW(window, message, wparam, lparam);
    data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
    if (data && data->events && PBE_IsInputMessage(message))
        PBE_EventMessage(window, data->events, message, wparam, lparam);
    return result;
}

BOOL WINAPI DllMain(HINSTANCE instance, DWORD reason, LPVOID reserved)
{
    (void)reserved;
    if (reason == DLL_PROCESS_ATTACH) {
        g_instance = instance;
        DisableThreadLibraryCalls(instance);
    }
    return TRUE;
}

HWND Window(HWND parent, const wchar_t *title, int x, int y,
            int w, int h, uint64_t flags)
{
    DWORD style, ex_style, pbe_flags;
    if (g_limit_windows &&
        (uint32_t)InterlockedCompareExchange(&g_window_count, 0, 0) >= g_limit_windows) {
        SetLastError(ERROR_NOT_ENOUGH_MEMORY);
        return NULL;
    }
    PBE_UnpackFlags(flags, &style, &ex_style, &pbe_flags);
    if (!PBE_EnsureClass())
        return NULL;

    int outer_w = w;
    int outer_h = h;
    if (pbe_flags & PBE_CLIENTSIZE_RAW)
        PBE_ClientToWindowSize(NULL, parent, x, y, style, ex_style, w, h,
                               &outer_w, &outer_h);

    RECT normal_rect = {x, y, x + outer_w, y + outer_h};
    if (pbe_flags & PBE_CENTER_RAW)
        PBE_CenterRect(parent, x, y, &normal_rect);

    DWORD restore_style = style & ~WS_VISIBLE;
    DWORD restore_ex_style = ex_style;
    BOOL fullscreen = (pbe_flags & PBE_FULLSCREEN_RAW) != 0;
    RECT create_rect = normal_rect;
    if (fullscreen) {
        PBE_GetMonitorRect(parent, x, y, &create_rect);
        style = (style & ~WS_OVERLAPPEDWINDOW) | WS_POPUP;
    }

    PBE_WindowData *data = (PBE_WindowData *)HeapAlloc(
        GetProcessHeap(), HEAP_ZERO_MEMORY, sizeof(*data));
    if (!data)
        return NULL;

    data->flags = pbe_flags;
    data->restore_style = restore_style;
    data->restore_ex_style = restore_ex_style;
    data->fullscreen = fullscreen;
    data->restore_rect = normal_rect;
    data->client_w = w;
    data->client_h = h;
    data->cursor_hidden = (pbe_flags & PBE_HIDECURSOR_RAW) != 0;
    data->cursor_id = data->cursor_hidden ? PBE_CURSOR_NONE : PBE_CURSOR_ARROW;

    PBE_WindowCreateParam create_param = {data, FALSE};
    HWND window = CreateWindowExW(
        ex_style, PBE_CLASS_NAME, title ? title : L"", style,
        create_rect.left, create_rect.top,
        create_rect.right - create_rect.left,
        create_rect.bottom - create_rect.top,
        parent, NULL, g_instance, &create_param);

    if (!window) {
        if (!create_param.attached)
            HeapFree(GetProcessHeap(), 0, data);
        return NULL;
    }

    if (!fullscreen)
        PBE_SaveGeometry(window, data);
    if (ex_style & WS_EX_LAYERED)
        SetLayeredWindowAttributes(window, 0, 255, LWA_ALPHA);

    if (data->transparent_rect_count)
        PBE_ApplyTransparentRects(window, data);

    return window;
}

int WindowClose(HWND window)
{
    DWORD error;
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return ERROR_INVALID_WINDOW_HANDLE;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId())
        return ERROR_INVALID_THREAD_ID;

    SetLastError(ERROR_SUCCESS);
    if (!DestroyWindow(window)) {
        error = GetLastError();
        return (int)(error ? error : ERROR_GEN_FAILURE);
    }
    return ERROR_SUCCESS;
}

void NewWinParent(HWND window, HWND parent)
{
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId())
        return;
    if (parent && (!IsWindow(parent) || parent == window))
        return;
    if (GetWindowLongPtrW(window, GWL_STYLE) & WS_CHILD)
        SetParent(window, parent);
    else
        SetWindowLongPtrW(window, GWLP_HWNDPARENT, (LONG_PTR)parent);
    SetWindowPos(window, NULL, 0, 0, 0, 0,
                 SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER |
                 SWP_NOACTIVATE | SWP_FRAMECHANGED);
}

void NewWinTitle(HWND window, const wchar_t *title)
{
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId())
        return;
    SetWindowTextW(window, title ? title : L"");
}

void NewWinPos(HWND window, int x, int y)
{
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId())
        return;
    PBE_WindowData *data = (PBE_WindowData *)GetWindowLongPtrW(
        window, GWLP_USERDATA);
    if (!data || data->window != window)
        return;
    if (data->fullscreen) {
        int w = data->restore_rect.right - data->restore_rect.left;
        int h = data->restore_rect.bottom - data->restore_rect.top;
        data->restore_rect.left = x;
        data->restore_rect.top = y;
        data->restore_rect.right = x + w;
        data->restore_rect.bottom = y + h;
        return;
    }

    SetWindowPos(window, NULL, x, y, 0, 0,
                 SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    PBE_SaveGeometry(window, data);
}

void NewWinSize(HWND window, int w, int h)
{
    if (w <= 0 || h <= 0)
        return;
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId())
        return;
    PBE_WindowData *data = (PBE_WindowData *)GetWindowLongPtrW(
        window, GWLP_USERDATA);
    if (!data || data->window != window)
        return;
    DWORD style = data->fullscreen
        ? data->restore_style
        : (DWORD)GetWindowLongPtrW(window, GWL_STYLE);
    DWORD ex_style = data->fullscreen
        ? data->restore_ex_style
        : (DWORD)GetWindowLongPtrW(window, GWL_EXSTYLE);
    int outer_w = w;
    int outer_h = h;

    if (data->flags & PBE_CLIENTSIZE_RAW)
        PBE_ClientToWindowSize(window, NULL, 0, 0, style, ex_style, w, h,
                               &outer_w, &outer_h);

    if (data->fullscreen) {
        data->client_w = w;
        data->client_h = h;
        data->restore_rect.right = data->restore_rect.left + outer_w;
        data->restore_rect.bottom = data->restore_rect.top + outer_h;
        return;
    }

    SetWindowPos(window, NULL, 0, 0, outer_w, outer_h,
                 SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
    PBE_SaveGeometry(window, data);
}

void NewWinFlags(HWND window, uint64_t flags)
{
    DWORD style, ex_style, pbe_flags;
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return;
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId())
        return;

    PBE_UnpackFlags(flags, &style, &ex_style, &pbe_flags);

    PBE_WindowData *data = (PBE_WindowData *)GetWindowLongPtrW(
        window, GWLP_USERDATA);
    if (!data || data->window != window)
        return;

    BOOL was_fullscreen = data->fullscreen;
    BOOL fullscreen = (pbe_flags & PBE_FULLSCREEN_RAW) != 0;
    RECT current_rect;
    RECT current_client;
    if (!GetWindowRect(window, &current_rect) ||
        !GetClientRect(window, &current_client))
        return;

    int client_w = current_client.right - current_client.left;
    int client_h = current_client.bottom - current_client.top;
    RECT target_rect = current_rect;

    if (fullscreen) {
        if (!was_fullscreen) {
            data->restore_rect = current_rect;
            data->client_w = client_w;
            data->client_h = client_h;
            data->restore_style = (DWORD)GetWindowLongPtrW(window, GWL_STYLE);
            data->restore_ex_style = (DWORD)GetWindowLongPtrW(window, GWL_EXSTYLE);
        }
        PBE_GetMonitorRect(window, current_rect.left, current_rect.top,
                           &target_rect);
        style = (style & ~WS_OVERLAPPEDWINDOW) | WS_POPUP;
    } else {
        if (was_fullscreen) {
            target_rect = data->restore_rect;
            client_w = data->client_w;
            client_h = data->client_h;
        }
        if (pbe_flags & PBE_CLIENTSIZE_RAW) {
            int outer_w, outer_h;
            PBE_ClientToWindowSize(window, NULL, 0, 0, style, ex_style,
                                   client_w, client_h, &outer_w, &outer_h);
            target_rect.right = target_rect.left + outer_w;
            target_rect.bottom = target_rect.top + outer_h;
        }
        if (pbe_flags & PBE_CENTER_RAW)
            PBE_CenterRect(window, target_rect.left, target_rect.top,
                           &target_rect);
    }

    SetWindowLongPtrW(window, GWL_STYLE, (LONG_PTR)(style & ~WS_VISIBLE));
    SetWindowLongPtrW(window, GWL_EXSTYLE, (LONG_PTR)ex_style);

    if (ex_style & WS_EX_LAYERED)
        SetLayeredWindowAttributes(window, 0, 255, LWA_ALPHA);

    BOOL had_hide = (data->flags & PBE_HIDECURSOR_RAW) != 0;
    data->flags = pbe_flags;
    data->fullscreen = fullscreen;
    if (!fullscreen) {
        data->restore_style = style & ~WS_VISIBLE;
        data->restore_ex_style = ex_style;
        data->restore_rect = target_rect;
        data->client_w = client_w;
        data->client_h = client_h;
    }

    UINT position_flags = SWP_NOACTIVATE | SWP_FRAMECHANGED;
    position_flags |= (style & WS_VISIBLE) ? SWP_SHOWWINDOW : SWP_HIDEWINDOW;
    HWND z_order = (ex_style & WS_EX_TOPMOST) ? HWND_TOPMOST : HWND_NOTOPMOST;

    SetWindowPos(window, z_order,
                 target_rect.left, target_rect.top,
                 target_rect.right - target_rect.left,
                 target_rect.bottom - target_rect.top,
                 position_flags);
    if (data->transparent_rect_count)
        PBE_ApplyTransparentRects(window, data);
    if (pbe_flags & PBE_HIDECURSOR_RAW) {
        AcquireSRWLockExclusive(&g_windows_lock);
        data->cursor_hidden = TRUE;
        ReleaseSRWLockExclusive(&g_windows_lock);
        PBE_RefreshCursorNow(window, data);
    } else if (had_hide) {
        AcquireSRWLockExclusive(&g_windows_lock);
        data->cursor_hidden = FALSE;
        if (data->cursor_id == PBE_CURSOR_NONE)
            data->cursor_id = PBE_CURSOR_ARROW;
        ReleaseSRWLockExclusive(&g_windows_lock);
        PBE_RefreshCursorNow(window, data);
    }
}

/* Rectangles use client coordinates: {left, top, right, bottom}. The DLL
   copies the input so callers may release their buffer after this call. */
int WindowSetTransparentRects(HWND window, const RECT *rects, UINT count)
{
    PBE_WindowData *data;
    RECT *copy = NULL;
    size_t bytes = (size_t)count * sizeof(*copy);

    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return ERROR_INVALID_WINDOW_HANDLE;
    if (count && !rects) return ERROR_INVALID_PARAMETER;
    if (g_limit_transparent_rects && count > g_limit_transparent_rects)
        return ERROR_NOT_ENOUGH_MEMORY;
    if (count && bytes / sizeof(*copy) != count)
        return ERROR_NOT_ENOUGH_MEMORY;
    if (count) {
        copy = (RECT *)HeapAlloc(GetProcessHeap(), 0, bytes);
        if (!copy) return ERROR_NOT_ENOUGH_MEMORY;
        CopyMemory(copy, rects, bytes);
    }
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId()) {
        PBE_TransparentRectsRequest request = {copy, count};
        LRESULT result = SendMessageW(window, PBE_MSG_SET_TRANSPARENT_RECTS,
                                      0, (LPARAM)&request);
        if (result != ERROR_SUCCESS && copy)
            HeapFree(GetProcessHeap(), 0, copy);
        return (int)result;
    }
    data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
    if (!data || data->window != window) {
        if (copy) HeapFree(GetProcessHeap(), 0, copy);
        return ERROR_INVALID_WINDOW_HANDLE;
    }
    {
        RECT *old_rects = data->transparent_rects;
        UINT old_count = data->transparent_rect_count;
        data->transparent_rects = copy;
        data->transparent_rect_count = count;
        SetLastError(ERROR_SUCCESS);
        if (!PBE_ApplyTransparentRects(window, data)) {
            data->transparent_rects = old_rects;
            data->transparent_rect_count = old_count;
            if (copy) HeapFree(GetProcessHeap(), 0, copy);
            return (int)(GetLastError() ? GetLastError() : ERROR_GEN_FAILURE);
        }
        if (old_rects)
            HeapFree(GetProcessHeap(), 0, old_rects);
    }
    return ERROR_SUCCESS;
}

int WindowClearTransparentRects(HWND window)
{
    return WindowSetTransparentRects(window, NULL, 0);
}

int WindowSetCursor(HWND window, int32_t cursor_id)
{
    HCURSOR hcur = NULL;
    BOOL hidden = FALSE;
    PBE_WindowData *data;

    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return ERROR_INVALID_WINDOW_HANDLE;
    if (cursor_id == PBE_CURSOR_NONE) {
        hidden = TRUE;
    } else {
        SetLastError(ERROR_SUCCESS);
        hcur = PBE_LoadSystemCursor(cursor_id);
        if (!hcur)
            return ERROR_INVALID_PARAMETER;
    }
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId()) {
        PBE_SetCursorRequest request = {hcur, FALSE, hidden, cursor_id};
        return (int)SendMessageW(window, PBE_MSG_SET_CURSOR, 0, (LPARAM)&request);
    }
    data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
    if (!data || data->window != window)
        return ERROR_INVALID_WINDOW_HANDLE;
    PBE_ApplyWindowCursor(window, data, hcur, FALSE, hidden, cursor_id);
    return ERROR_SUCCESS;
}

int WindowSetCursorFile(HWND window, const wchar_t *path)
{
    HCURSOR hcur;
    PBE_WindowData *data;

    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return ERROR_INVALID_WINDOW_HANDLE;
    if (!path || !path[0])
        return ERROR_INVALID_PARAMETER;
    SetLastError(ERROR_SUCCESS);
    hcur = LoadCursorFromFileW(path);
    if (!hcur) {
        DWORD err = GetLastError();
        return (int)(err ? err : ERROR_GEN_FAILURE);
    }
    if (GetWindowThreadProcessId(window, NULL) != GetCurrentThreadId()) {
        PBE_SetCursorRequest request = {hcur, TRUE, FALSE, PBE_CURSOR_CUSTOM};
        LRESULT result = SendMessageW(window, PBE_MSG_SET_CURSOR, 0, (LPARAM)&request);
        if (result != ERROR_SUCCESS)
            DestroyCursor(hcur);
        return (int)result;
    }
    data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
    if (!data || data->window != window) {
        DestroyCursor(hcur);
        return ERROR_INVALID_WINDOW_HANDLE;
    }
    PBE_ApplyWindowCursor(window, data, hcur, TRUE, FALSE, PBE_CURSOR_CUSTOM);
    return ERROR_SUCCESS;
}

int WindowResetCursor(HWND window)
{
    return WindowSetCursor(window, PBE_CURSOR_ARROW);
}

int WindowGetCursor(HWND window, int32_t *out_cursor)
{
    PBE_WindowData *data;
    int32_t result;
    if (!out_cursor)
        return ERROR_INVALID_PARAMETER;
    *out_cursor = PBE_CURSOR_ARROW;
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return ERROR_INVALID_WINDOW_HANDLE;
    AcquireSRWLockShared(&g_windows_lock);
    data = (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
    if (!data || data->window != window) {
        ReleaseSRWLockShared(&g_windows_lock);
        return ERROR_INVALID_WINDOW_HANDLE;
    }
    result = (data->cursor_hidden || (data->flags & PBE_HIDECURSOR_RAW))
        ? PBE_CURSOR_NONE
        : data->cursor_id;
    ReleaseSRWLockShared(&g_windows_lock);
    *out_cursor = result;
    return ERROR_SUCCESS;
}

int WindowSetLimit(uint32_t kind, uint64_t value)
{
    if (value > (uint64_t)UINT32_MAX) return -5;
    switch (kind) {
    case PBE_WINDOW_LIMIT_WINDOWS: g_limit_windows = (uint32_t)value; return 0;
    case PBE_WINDOW_LIMIT_TRANSPARENT_RECTS: g_limit_transparent_rects = (uint32_t)value; return 0;
    default: return -5;
    }
}

int WindowGetLimit(uint32_t kind, uint64_t *out_value)
{
    if (!out_value) return -5;
    switch (kind) {
    case PBE_WINDOW_LIMIT_WINDOWS: *out_value = (uint64_t)g_limit_windows; return 0;
    case PBE_WINDOW_LIMIT_TRANSPARENT_RECTS: *out_value = (uint64_t)g_limit_transparent_rects; return 0;
    default: return -5;
    }
}

int WindowReserve(uint32_t transparent_rects)
{
    size_t bytes;
    RECT *next;
    if (!transparent_rects) return 0;
    if (g_limit_transparent_rects && transparent_rects > g_limit_transparent_rects)
        return -4;
    bytes = (size_t)transparent_rects * sizeof(RECT);
    if (bytes / sizeof(RECT) != transparent_rects) return -4;
    AcquireSRWLockExclusive(&g_windows_lock);
    if (transparent_rects <= g_reserved_transparent_rects) {
        ReleaseSRWLockExclusive(&g_windows_lock);
        return 0;
    }
    next = g_transparent_scratch
        ? (RECT *)HeapReAlloc(GetProcessHeap(), 0, g_transparent_scratch, bytes)
        : (RECT *)HeapAlloc(GetProcessHeap(), 0, bytes);
    if (!next) {
        ReleaseSRWLockExclusive(&g_windows_lock);
        return -4;
    }
    g_transparent_scratch = next;
    g_reserved_transparent_rects = transparent_rects;
    ReleaseSRWLockExclusive(&g_windows_lock);
    return 0;
}

static uint64_t g_window_peak_bytes;

uint64_t WindowMemoryPeakBytes(void)
{
    uint64_t cur = 0u;
    PBE_WindowData *data;
    AcquireSRWLockShared(&g_windows_lock);
    cur = (uint64_t)g_reserved_transparent_rects * sizeof(RECT);
    for (data = g_windows; data; data = data->next) {
        cur += (uint64_t)sizeof(PBE_WindowData);
        cur += (uint64_t)data->transparent_rect_count * sizeof(RECT);
    }
    if (cur > g_window_peak_bytes) g_window_peak_bytes = cur;
    cur = g_window_peak_bytes;
    ReleaseSRWLockShared(&g_windows_lock);
    return cur;
}

int WindowSetClipboard(HWND window, const wchar_t *text)
{
    size_t len, bytes;
    HGLOBAL hmem;
    wchar_t *dst;
    if (!text) return -5;
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!OpenClipboard(window)) return -1;
    if (!EmptyClipboard()) { CloseClipboard(); return -1; }
    len = wcslen(text);
    bytes = (len + 1u) * sizeof(wchar_t);
    hmem = GlobalAlloc(GMEM_MOVEABLE, bytes);
    if (!hmem) { CloseClipboard(); return -4; }
    dst = (wchar_t *)GlobalLock(hmem);
    if (!dst) { GlobalFree(hmem); CloseClipboard(); return -4; }
    memcpy(dst, text, bytes);
    GlobalUnlock(hmem);
    if (!SetClipboardData(CF_UNICODETEXT, hmem)) {
        GlobalFree(hmem);
        CloseClipboard();
        return -1;
    }
    CloseClipboard();
    return 0;
}

int WindowGetClipboard(HWND window, wchar_t *out_buf, uint32_t buf_chars, uint32_t *out_len)
{
    HANDLE hdata;
    const wchar_t *src;
    size_t len;
    if (out_len) *out_len = 0u;
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!IsClipboardFormatAvailable(CF_UNICODETEXT)) {
        if (out_buf && buf_chars) out_buf[0] = 0;
        return 0;
    }
    if (!OpenClipboard(window)) return -1;
    hdata = GetClipboardData(CF_UNICODETEXT);
    if (!hdata) {
        CloseClipboard();
        if (out_buf && buf_chars) out_buf[0] = 0;
        return 0;
    }
    src = (const wchar_t *)GlobalLock(hdata);
    if (!src) { CloseClipboard(); return -1; }
    len = wcslen(src);
    if (out_len) *out_len = (uint32_t)len;
    if (out_buf && buf_chars) {
        size_t copy = len < (size_t)(buf_chars - 1u) ? len : (size_t)(buf_chars - 1u);
        if (copy) memcpy(out_buf, src, copy * sizeof(wchar_t));
        out_buf[copy] = 0;
    }
    GlobalUnlock(hdata);
    CloseClipboard();
    return 0;
}

int WindowMemoryStats(uint64_t *out8)
{
    uint64_t bytes = 0u, tr_used = 0u;
    LONG wcount = 0;
    PBE_WindowData *data;
    if (!out8) return -5;
    for (int i = 0; i < 8; ++i) out8[i] = 0u;
    AcquireSRWLockShared(&g_windows_lock);
    bytes = (uint64_t)g_reserved_transparent_rects * sizeof(RECT);
    for (data = g_windows; data; data = data->next) {
        bytes += (uint64_t)sizeof(PBE_WindowData);
        bytes += (uint64_t)data->transparent_rect_count * sizeof(RECT);
        tr_used += (uint64_t)data->transparent_rect_count;
    }
    if (bytes > g_window_peak_bytes) g_window_peak_bytes = bytes;
    wcount = g_window_count;
    ReleaseSRWLockShared(&g_windows_lock);
    out8[0] = bytes;
    out8[1] = 0u;
    out8[2] = (uint64_t)g_reserved_transparent_rects;
    out8[3] = tr_used;
    out8[4] = (uint64_t)g_limit_windows;
    out8[5] = wcount > 0 ? (uint64_t)wcount : 0u;
    out8[6] = (uint64_t)g_limit_transparent_rects;
    out8[7] = 2u;
    return 0;
}

/* ========================================================================= */
/* Extended Windowing APIs (Icon, MinMax, States, Opacity, Flash, Monitors)  */
/* ========================================================================= */
static PBE_WindowData *PBE_LookupWindowData(HWND window)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !PBE_IsManagedWindow(window) || !IsWindow(window))
        return NULL;
    return (PBE_WindowData *)GetWindowLongPtrW(window, GWLP_USERDATA);
}

int WindowSetIcon(HWND window, const wchar_t *path)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    PBE_WindowData *data = PBE_LookupWindowData(window);
    if (!data) return -3;
    if (!path || !path[0]) {
        SendMessageW(window, WM_SETICON, ICON_BIG, 0);
        SendMessageW(window, WM_SETICON, ICON_SMALL, 0);
        if (data->icon_big) { DestroyIcon(data->icon_big); data->icon_big = NULL; }
        if (data->icon_small) { DestroyIcon(data->icon_small); data->icon_small = NULL; }
        return 0;
    }
    int cx_big = GetSystemMetrics(SM_CXICON);
    int cy_big = GetSystemMetrics(SM_CYICON);
    int cx_sm = GetSystemMetrics(SM_CXSMICON);
    int cy_sm = GetSystemMetrics(SM_CYSMICON);
    HICON hbig = (HICON)LoadImageW(NULL, path, IMAGE_ICON, cx_big, cy_big, LR_LOADFROMFILE);
    HICON hsm = (HICON)LoadImageW(NULL, path, IMAGE_ICON, cx_sm, cy_sm, LR_LOADFROMFILE);
    if (!hbig && !hsm) return -2;
    SendMessageW(window, WM_SETICON, ICON_BIG, (LPARAM)(hbig ? hbig : hsm));
    SendMessageW(window, WM_SETICON, ICON_SMALL, (LPARAM)(hsm ? hsm : hbig));
    if (data->icon_big) DestroyIcon(data->icon_big);
    if (data->icon_small) DestroyIcon(data->icon_small);
    data->icon_big = hbig;
    data->icon_small = hsm;
    return 0;
}

int WindowSetMinMaxSize(HWND window, int min_w, int min_h, int max_w, int max_h)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    PBE_WindowData *data = PBE_LookupWindowData(window);
    if (!data) return -3;
    data->min_w = min_w > 0 ? min_w : 0;
    data->min_h = min_h > 0 ? min_h : 0;
    data->max_w = max_w > 0 ? max_w : 0;
    data->max_h = max_h > 0 ? max_h : 0;
    return 0;
}

int WindowMinimize(HWND window)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !IsWindow(window)) return -3;
    ShowWindow(window, SW_MINIMIZE);
    return 0;
}

int WindowMaximize(HWND window)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !IsWindow(window)) return -3;
    ShowWindow(window, SW_MAXIMIZE);
    return 0;
}

int WindowRestore(HWND window)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !IsWindow(window)) return -3;
    ShowWindow(window, SW_RESTORE);
    return 0;
}

int WindowFocus(HWND window)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !IsWindow(window)) return -3;
    SetForegroundWindow(window);
    SetFocus(window);
    return 0;
}

int WindowSetOpacity(HWND window, float opacity)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !IsWindow(window)) return -3;
    if (!(opacity >= 0.0f && opacity <= 1.0f)) return -5;
    LONG_PTR ex = GetWindowLongPtrW(window, GWL_EXSTYLE);
    if (!(ex & WS_EX_LAYERED))
        SetWindowLongPtrW(window, GWL_EXSTYLE, ex | WS_EX_LAYERED);
    BYTE alpha = (BYTE)(opacity * 255.0f + 0.5f);
    return SetLayeredWindowAttributes(window, 0, alpha, LWA_ALPHA) ? 0 : -1;
}

int WindowFlash(HWND window, int count)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    if (!window || !IsWindow(window)) return -3;
    FLASHWINFO fwi;
    memset(&fwi, 0, sizeof(fwi));
    fwi.cbSize = sizeof(fwi);
    fwi.hwnd = window;
    fwi.dwFlags = (count == 0) ? FLASHW_STOP : (FLASHW_ALL | FLASHW_TIMERNOFG);
    fwi.uCount = count > 0 ? (UINT)count : 3u;
    fwi.dwTimeout = 0u;
    FlashWindowEx(&fwi);
    return 0;
}

int WindowLockCursor(HWND window, int locked)
{
    if (!window) window = (HWND)InterlockedCompareExchangePointer(
        (PVOID volatile *)&g_pbe_primary_window, NULL, NULL);
    PBE_WindowData *data = PBE_LookupWindowData(window);
    if (!data) return -3;
    data->cursor_locked = locked ? TRUE : FALSE;
    PBE_ApplyCursorClip(window, data->cursor_locked);
    return 0;
}

typedef HRESULT (WINAPI *PbeGetDpiForMonitorFn)(HMONITOR, int, UINT *, UINT *);
typedef struct PbeMonitorEnumCtx {
    int32_t *out;
    uint32_t cap;
    uint32_t count;
    PbeGetDpiForMonitorFn get_dpi;
} PbeMonitorEnumCtx;

static BOOL CALLBACK PbeMonitorEnumProc(HMONITOR hmon, HDC hdc, LPRECT lprc, LPARAM dwData)
{
    (void)hdc; (void)lprc;
    PbeMonitorEnumCtx *ctx = (PbeMonitorEnumCtx *)dwData;
    MONITORINFOEXW mi;
    memset(&mi, 0, sizeof(mi));
    mi.cbSize = sizeof(mi);
    if (!GetMonitorInfoW(hmon, (LPMONITORINFO)&mi)) return TRUE;
    if (ctx->out && ctx->count < ctx->cap) {
        int32_t *row = ctx->out + (size_t)ctx->count * 11u;
        UINT dpix = 96u, dpiy = 96u;
        if (ctx->get_dpi) {
            if (FAILED(ctx->get_dpi(hmon, 0 /* MDT_EFFECTIVE_DPI */, &dpix, &dpiy))) {
                dpix = 96u;
            }
        }
        DEVMODEW dm;
        memset(&dm, 0, sizeof(dm));
        dm.dmSize = sizeof(dm);
        int32_t refresh = 60;
        if (EnumDisplaySettingsW(mi.szDevice, ENUM_CURRENT_SETTINGS, &dm) && dm.dmDisplayFrequency > 1u)
            refresh = (int32_t)dm.dmDisplayFrequency;
        row[0] = (int32_t)mi.rcMonitor.left;
        row[1] = (int32_t)mi.rcMonitor.top;
        row[2] = (int32_t)(mi.rcMonitor.right - mi.rcMonitor.left);
        row[3] = (int32_t)(mi.rcMonitor.bottom - mi.rcMonitor.top);
        row[4] = (int32_t)mi.rcWork.left;
        row[5] = (int32_t)mi.rcWork.top;
        row[6] = (int32_t)(mi.rcWork.right - mi.rcWork.left);
        row[7] = (int32_t)(mi.rcWork.bottom - mi.rcWork.top);
        row[8] = (int32_t)dpix;
        row[9] = refresh;
        row[10] = (mi.dwFlags & MONITORINFOF_PRIMARY) ? 1 : 0;
    }
    ++ctx->count;
    return TRUE;
}

int WindowGetMonitors(int32_t *out, uint32_t cap, uint32_t *out_count)
{
    static HMODULE s_shcore = NULL;
    static PbeGetDpiForMonitorFn s_get_dpi = NULL;
    static int s_tried = 0;
    if (!s_tried) {
        s_tried = 1;
        s_shcore = LoadLibraryW(L"shcore.dll");
        if (s_shcore) {
            FARPROC p = GetProcAddress(s_shcore, "GetDpiForMonitor");
            memcpy(&s_get_dpi, &p, sizeof(s_get_dpi));
        }
    }
    PbeMonitorEnumCtx ctx = { out, cap, 0u, s_get_dpi };
    EnumDisplayMonitors(NULL, NULL, PbeMonitorEnumProc, (LPARAM)&ctx);
    if (out_count) *out_count = ctx.count;
    return 0;
}

// Build completo (window + eventi): vedi Cfiles/build_all.sh.
