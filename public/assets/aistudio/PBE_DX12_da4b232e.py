import ctypes as _c
import os as _os
import operator as _op

# pbe_dx12.dll dipende da pbe_rect.dll (la scena dei rettangoli): caricarla
# per prima la rende gia' presente nel processo quando Windows risolve
# l'import, qualunque sia il percorso di ricerca delle DLL.
from . import PBE_RECT as _rect  # noqa: F401
# ...e da pbe_text.dll (la scena dei testi), con lo stesso criterio.
from . import PBE_TEXT as _text  # noqa: F401
# ...e dalla scena Sprite (texture PNG/JPG), collegata allo stesso renderer.
from . import PBE_SPRITE as _sprite  # noqa: F401
# ...e dalla scena Line (geometria nativa DX12), prima di PBE_WORLD.
from . import PBE_LINE as _line  # noqa: F401
# PBE_WORLD coordinates cross-type orbit and chain motion through native batches.
from . import PBE_WORLD as _world  # noqa: F401
# GIF animation playback uses the same native Sprite scene and DX12 frame loop.
from . import PBE_MEDIA as _media  # noqa: F401

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_dx12.dll"
    )
)

_f = _c.c_float
_i = _c.c_int32
_p = _c.c_void_p

# -----------------------------------------------------------------------------
# Prototipi C: definiscono l'ABI della DLL. La DLL esegue tutti i controlli.
# -----------------------------------------------------------------------------
_d.Dx12Init.restype = _p
_d.Dx12Init.argtypes = (_p, _f, _f, _f, _f)

_d.Dx12Color.restype = None
_d.Dx12Color.argtypes = (_p, _f, _f, _f, _f)

_d.Dx12Draw.restype = None
_d.Dx12Draw.argtypes = (_p,)

_d.Dx12WaitIdle.restype = _i
_d.Dx12WaitIdle.argtypes = (_p,)

_d.Dx12SetProfiling.restype = _i
_d.Dx12SetProfiling.argtypes = (_p, _i)

# Fasi del profiler nativo: un'unica funzione Dx12ProfileNs(dx, stage).
PBE_PROFILE_GPU = 0
PBE_PROFILE_WAIT = 1
PBE_PROFILE_PACK = 2
PBE_PROFILE_SCENE = 3
PBE_PROFILE_PRESENT = 4
PBE_PROFILE_CAPACITY = 5
PBE_PROFILE_ACQUIRE_WAIT = 6
PBE_PROFILE_XY = 7
PBE_PROFILE_COLOR = 8
PBE_PROFILE_BORROW = 9
PBE_PROFILE_PREPARE = 10
PBE_PROFILE_TEXT = 11
PBE_PROFILE_RECORD = 12
PBE_PROFILE_SUBMIT = 13
PBE_PROFILE_SIGNAL = 14

_d.Dx12ProfileNs.restype = _c.c_uint64
_d.Dx12ProfileNs.argtypes = (_p, _c.c_uint32)


_d.Dx12Loop.restype = None
_d.Dx12Loop.argtypes = (_p,)

_d.Dx12Free.restype = None
_d.Dx12Free.argtypes = (_p,)

if hasattr(_d, "Dx12Alive"):
    _d.Dx12Alive.restype = _i
    _d.Dx12Alive.argtypes = ()

if hasattr(_d, "Dx12PollEvents"):
    _d.Dx12PollEvents.restype = _i
    _d.Dx12PollEvents.argtypes = (_p,)

_d.Dx12LastError.restype = _i
_d.Dx12LastError.argtypes = ()

_d.SetFps.restype = _i
_d.SetFps.argtypes = (_p, _c.c_uint32)

_d.SetVSync.restype = _i
_d.SetVSync.argtypes = (_p, _c.c_uint32)

_d.SetMaxFrameLatency.restype = _i
_d.SetMaxFrameLatency.argtypes = (_p, _c.c_uint32)

_d.SetOpaqueMode.restype = _i
_d.SetOpaqueMode.argtypes = (_p, _c.c_uint32)

_d.SetRectFormat.restype = _i
_d.SetRectFormat.argtypes = (_p, _c.c_uint32)

_d.SetRectUniformSize.restype = _i
_d.SetRectUniformSize.argtypes = (_p, _f, _f)

_pf = _c.POINTER(_f)
_pu32 = _c.POINTER(_c.c_uint32)

_d.RectGpuBytes.restype = _c.c_uint32
_d.RectGpuBytes.argtypes = (_p,)

def _missing_export(name):
    def _stub(*_a, **_k):
        raise RuntimeError(name + " non e' presente in pbe_dx12.dll: ricompila con Cfiles/build_all.sh")
    return _stub


if hasattr(_d, "AcquireRectUpload"):
    _d.AcquireRectUpload.restype = _i
    _d.AcquireRectUpload.argtypes = (_p, _c.POINTER(_pf), _c.POINTER(_pf), _c.POINTER(_pu32))
    Dx12AcquireRectUpload = _d.AcquireRectUpload
else:
    Dx12AcquireRectUpload = _missing_export("AcquireRectUpload")

if hasattr(_d, "Dx12PackRectFrameXYC"):
    _d.Dx12PackRectFrameXYC.restype = _i
    _d.Dx12PackRectFrameXYC.argtypes = (
        _p, _c.c_int32, _c.c_uint32, _pf, _pf, _pu32,
        _c.c_uint32, _f, _f
    )
    Dx12PackRectFrameXYC = _d.Dx12PackRectFrameXYC
else:
    Dx12PackRectFrameXYC = _missing_export("Dx12PackRectFrameXYC")

# MAX procedurale: palette fino a 32 colori packed nelle root constants, senza SRV dedicato.
if hasattr(_d, "Dx12SetProceduralGrid"):
    _d.Dx12SetProceduralGrid.restype = _i
    _d.Dx12SetProceduralGrid.argtypes = (
        _p, _c.c_uint32, _c.c_uint32, _f, _f, _f, _f, _pu32, _c.c_uint32
    )
    Dx12SetProceduralGrid = _d.Dx12SetProceduralGrid
else:
    Dx12SetProceduralGrid = _missing_export("Dx12SetProceduralGrid")

if hasattr(_d, "Dx12DrawProceduralGrid"):
    _d.Dx12DrawProceduralGrid.restype = _i
    _d.Dx12DrawProceduralGrid.argtypes = (_p, _f, _f)
    Dx12DrawProceduralGrid = _d.Dx12DrawProceduralGrid
else:
    Dx12DrawProceduralGrid = _missing_export("Dx12DrawProceduralGrid")

# Optional export keeps imports compatible with previously built DLLs.
if hasattr(_d, "Dx12SetVignette"):
    _d.Dx12SetVignette.restype = _i
    _d.Dx12SetVignette.argtypes = (_p, _i, _f, _f, _f, _f, _f, _f)
    Dx12SetVignette = _d.Dx12SetVignette
else:
    Dx12SetVignette = _missing_export("Dx12SetVignette")

# Illuminazione 2D (Point Light): esportazioni opzionali come la vignettatura.
# Le funzioni oggetto restituiscono i codici PBE_* dei widget; Dx12SetLighting 1/0.
_pi32 = _c.POINTER(_i)
_u32 = _c.c_uint32
_LIGHT_API = {
    "Dx12SetLighting": (_p, _i, _f, _f, _f, _f),
    "Dx12PointLight": (_p, _i, _f, _f, _f, _f, _f, _f, _f, _f),
    "Dx12PointLightMove": (_p, _i, _f, _f),
    "Dx12PointLightRadius": (_p, _i, _f, _f),
    "Dx12PointLightColor": (_p, _i, _f, _f, _f, _f),
    "Dx12PointLightIntensity": (_p, _i, _f),
    "Dx12PointLightAttach": (_p, _i, _u32, _i, _f, _f),
    "Dx12PointLightDetach": (_p, _i),
    "Dx12PointLightRemove": (_p, _i),
    "Dx12PointLightExists": (_p, _i),
    "Dx12PointLightCount": (_p,),
    "Dx12PointLightBatch": (_p, _pi32, _u32, _pf),
    "Dx12PointLightBatchRange": (_p, _i, _u32, _pf),
    "Dx12PointLightDataBatch": (_p, _pi32, _u32, _u32, _pf),
    "Dx12PointLightDataBatchRange": (_p, _i, _u32, _u32, _pf),
    "Dx12PointLightRemoveBatch": (_p, _pi32, _u32),
    "Dx12PointLightAttachBatch": (_p, _pi32, _u32, _u32, _pi32, _pf),
    "Dx12SetPlanarReflection": (_p, _i, _f, _f, _f, _f, _f, _f, _f),
    "Dx12PlanarReflectionRect": (_p, _i, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f),
    "Dx12PlanarReflectionAttach": (_p, _i, _u32, _i, _f, _f, _f, _f, _f, _f),
    "Dx12PlanarReflectionPanel": (_p, _i, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f),
    "Dx12PlanarReflectionPanelAttach": (
        _p, _i, _u32, _i, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f
    ),
    "Dx12PlanarReflectionRemove": (_p, _i),
    "Dx12SetShadows": (_p, _i, _f),
    "Dx12ShadowBlocker": (_p, _i, _f, _f, _f, _f),
    "Dx12ShadowBlockerAttach": (_p, _i, _u32, _i),
    "Dx12ShadowBlockerAlphaAttach": (_p, _i, _i, _u32),
    "Dx12ShadowBlockerLineAttach": (_p, _i, _i, _u32),
    "Dx12ShadowBlockerPolygon": (_p, _i, _c.c_uint32, _pf),
    "Dx12ShadowBlockerPolygonAttach": (_p, _i, _u32, _i, _c.c_uint32, _pf),
    "Dx12ShadowBlockerRemove": (_p, _i),
    "Dx12CameraSet": (_p, _f, _f, _f, _f),
    "Dx12CameraMove": (_p, _f, _f),
    "Dx12CameraLookAt": (_p, _f, _f),
    "Dx12CameraZoom": (_p, _f),
    "Dx12CameraRotation": (_p, _f),
    "Dx12CameraReset": (_p,),
    "Dx12CameraGet": (_p, _pf),
    "Dx12CameraBounds": (_p, _i, _f, _f, _f, _f),
    "Dx12CameraFollow": (_p, _u32, _i, _f, _f, _f),
    "Dx12CameraFollowStop": (_p,),
    "Dx12CameraShake": (_p, _f, _f, _f),
    "Dx12CameraShakeStop": (_p,),
    "Dx12ScreenToWorld": (_p, _f, _f, _pf),
    "Dx12WorldToScreen": (_p, _f, _f, _pf),
    "Dx12ScreenToWorldBatch": (_p, _u32, _pf, _pf),
    "Dx12WorldToScreenBatch": (_p, _u32, _pf, _pf),
    "Dx12SetYSort": (_p, _i),
    "Dx12CameraParallax": (_p, _i, _i, _f, _f),
    "Dx12CameraParallaxRemove": (_p, _i, _i),
    "Dx12CameraParallaxClear": (_p,),
    "Dx12SpotLight": (_p, _i, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f, _f),
    "Dx12SpotLightDirection": (_p, _i, _f),
    "Dx12SpotLightCone": (_p, _i, _f, _f),
    "Dx12SpotLightBatch": (_p, _pi32, _u32, _pf),
    "Dx12SpotLightBatchRange": (_p, _i, _u32, _pf),
    "Dx12SetBloom": (_p, _i, _f, _f, _f, _f),
    "Dx12SetToneMapping": (_p, _u32, _f),
}
for _name, _args in _LIGHT_API.items():
    if hasattr(_d, _name):
        _fn = getattr(_d, _name)
        _fn.restype = _i
        _fn.argtypes = _args
        globals()[_name] = _fn
    else:
        globals()[_name] = _missing_export(_name)

# DLL legacy senza queste esportazioni: il resto della libreria continua a funzionare.
if hasattr(_d, "Dx12Screenshot"):
    _d.Dx12Screenshot.restype = _i
    _d.Dx12Screenshot.argtypes = (_p, _p, _c.c_uint64, _p, _p)
    _shot_fn = _d.Dx12Screenshot
else:
    _shot_fn = _missing_export("Dx12Screenshot")
if hasattr(_d, "Dx12ScalingIsNone"):
    _d.Dx12ScalingIsNone.restype = _i
    _d.Dx12ScalingIsNone.argtypes = (_p,)
    _scaling_fn = _d.Dx12ScalingIsNone
else:
    _scaling_fn = _missing_export("Dx12ScalingIsNone")

# -----------------------------------------------------------------------------
# API DIRETTA: riferimenti ctypes diretti alla DLL, senza rilascio automatico
# dei riferimenti Python (per il rilascio completo usare FDx12Free).
# -----------------------------------------------------------------------------
# PYTHON POINTER. Initialize DX12.
Dx12Init = _d.Dx12Init
# PYTHON POINTER. Call Dx12Color directly in the DLL.
Dx12Color = _d.Dx12Color
# PYTHON POINTER. Draw the native scene.
Dx12Draw = _d.Dx12Draw
# PYTHON POINTER. Drain pending Win32 messages for the DX12 window without drawing.
Dx12PollEvents = _d.Dx12PollEvents if hasattr(_d, "Dx12PollEvents") else _missing_export("Dx12PollEvents")
# PYTHON POINTER. Call Dx12WaitIdle directly in the DLL.
Dx12WaitIdle = _d.Dx12WaitIdle
# PYTHON POINTER. Call Dx12SetProfiling directly in the DLL.
Dx12SetProfiling = _d.Dx12SetProfiling
# PYTHON POINTER. Call Dx12ProfileNs(dx, PBE_PROFILE_*) directly in the DLL.
Dx12ProfileNs = _d.Dx12ProfileNs
# PYTHON POINTER. Run the native loop.
Dx12Loop = _d.Dx12Loop
# PYTHON POINTER. Call Dx12Free directly in the DLL.
Dx12Free = _d.Dx12Free
# PYTHON POINTER. 1 while a DX12 context is alive.
Dx12Alive = _d.Dx12Alive if hasattr(_d, "Dx12Alive") else _missing_export("Dx12Alive")
# PYTHON POINTER. Call Dx12LastError directly in the DLL.
Dx12LastError = _d.Dx12LastError


# PYTHON POINTER. Call SetFps directly in the DLL.
Dx12SetFps = _d.SetFps
# PYTHON POINTER. Call SetVSync directly in the DLL.
Dx12SetVSync = _d.SetVSync
# PYTHON POINTER. Call SetMaxFrameLatency directly in the DLL.
Dx12SetMaxFrameLatency = _d.SetMaxFrameLatency
Dx12SetOpaqueMode = _d.SetOpaqueMode
# PYTHON POINTER. Call SetRectFormat directly in the DLL.
Dx12SetRectFormat = _d.SetRectFormat
# PYTHON POINTER. Call SetRectUniformSize directly in the DLL.
Dx12SetRectUniformSize = _d.SetRectUniformSize
# PYTHON POINTER. Call RectGpuBytes directly in the DLL.
Dx12RectBytes = _d.RectGpuBytes

# PYTHON POINTER. Read back the backbuffer straight from the GPU (no DWM).
Dx12Screenshot = _shot_fn
# PYTHON POINTER. 1 if the swap chain uses DXGI_SCALING_NONE (no compositor resampling).
Dx12ScalingIsNone = _scaling_fn

PBE_VSYNC_OFF = 0
PBE_VSYNC_ON = 1
PBE_RECT_GPU_RGBA8 = 0      # XYWH + RGBA8: 20 byte (default)
PBE_RECT_GPU_RGBA32 = 1    # XYWH + RGBA float: 32 byte
PBE_RECT_GPU_XY_RGBA8 = 2      # XY + RGBA8 interleaved: 12 byte, dimensione condivisa
PBE_RECT_GPU_XY_RGBA8_SOA = 3  # X[], Y[], RGBA8[]: 12 byte, stream separati

DX12 = _p

# NORMAL API — simple commands; the DLL performs native work.
# -----------------------------------------------------------------------------
# API FUNZIONALE: wrapper F* opzionali (solo default degli argomenti).
# -----------------------------------------------------------------------------
# NORMAL. Initialize the native DirectX 12 renderer.
def FDx12Init(window, r: float = 0.0, g: float = 0.0,
              b: float = 0.0, a: float = 1.0) -> DX12:
    return Dx12Init(window, r, g, b, a)


# NORMAL. Configure one global GPU vignette; zero intensity skips the draw.
def FDx12SetVignette(dx: DX12, enabled: int = 1, intensity: float = 0.6,
                     radius: float = 0.55, softness: float = 0.65,
                     r: float = 0.0, g: float = 0.0, b: float = 0.0) -> int:
    return int(Dx12SetVignette(dx, enabled, intensity, radius, softness, r, g, b))


# -----------------------------------------------------------------------------
# Illuminazione 2D — NORMAL. Stesso archivio nativo dei puntatori MAX sopra.
# Record di una luce (8 float, ordine dei gruppi PBE_DATA_*):
#   POSITION x, y | SIZE radius, falloff | COLOR r, g, b, intensity
# Colore 0..1 e intensita' (>= 0, anche molto alta) sono indipendenti.
# Una luce si puo' agganciare a Rect, Text, Sprite o GIF (PBE_WORLD_*):
# segue il centro del widget in C a ogni frame, si spegne se il widget e'
# nascosto e viene rimossa insieme al widget.
# -----------------------------------------------------------------------------
from .PBE_WORLD import (  # noqa: E402
    PBE_WORLD_RECT, PBE_WORLD_TEXT, PBE_WORLD_SPRITE, PBE_WORLD_LINE,
)
from .PBE_COMMON import PackFloats as _pack_floats, PackIds as _pack_ids  # noqa: E402
from .PBE_COMMON import PBE_ERR_INVALID_ARG as _ERR_ARG  # noqa: E402

PBE_LIGHT_RECORD = 8
PBE_SPOT_LIGHT_RECORD = 11
PBE_LIGHT_GIF = PBE_WORLD_SPRITE  # una GIF e' uno Sprite
PBE_TONEMAP_NONE = 0
PBE_TONEMAP_REINHARD = 1
PBE_TONEMAP_ACES = 2


# NORMAL. Turn scene lighting on/off; ambient = base light (1 = scene unchanged).
def FDx12SetLighting(dx: DX12, enabled: int = 1, r: float = 1.0, g: float = 1.0,
                     b: float = 1.0, ambient: float = 0.25) -> int:
    return int(Dx12SetLighting(dx, int(enabled), r, g, b, ambient))


# NORMAL. Enable HDR bloom pass (0 = zero overhead/allocations).
def FDx12SetBloom(dx: DX12, enabled: int = 1, threshold: float = 0.85,
                  intensity: float = 0.65, radius: float = 1.0,
                  soft_knee: float = 0.5) -> int:
    try:
        return int(Dx12SetBloom(dx, int(enabled), float(threshold),
                                float(intensity), float(radius), float(soft_knee)))
    except (TypeError, ValueError, OverflowError):
        return 0


# NORMAL. Set final HDR tone mapping operator (NONE / REINHARD / ACES) and exposure.
def FDx12SetToneMapping(dx: DX12, mode: int = PBE_TONEMAP_ACES,
                        exposure: float = 1.0) -> int:
    try:
        if isinstance(mode, bool) or isinstance(exposure, bool):
            return 0
        return int(Dx12SetToneMapping(dx, _op.index(mode), float(exposure)))
    except (TypeError, ValueError, OverflowError):
        return 0


# NORMAL. Configure a horizontal planar reflection in client pixel coordinates.
def FDx12SetPlanarReflection(dx: DX12, enabled: int = 1, plane_y: float = 400.0,
                             opacity: float = 0.42, fade_distance: float = 240.0,
                             blur: float = 2.0, tint=(0.82, 0.90, 1.0)) -> int:
    if len(tint) != 3:
        return _ERR_ARG
    return int(Dx12SetPlanarReflection(dx, int(enabled), plane_y, opacity,
                                       fade_distance, blur, *tint))


# NORMAL. Enable point-light shadows; softness is the emitter radius in pixels.
def FDx12SetShadows(dx: DX12, enabled: int = 1, softness: float = 8.0) -> int:
    return int(Dx12SetShadows(dx, int(enabled), softness))


# NORMAL. Add/update an axis-aligned rectangular light blocker in client pixels.
def FDx12ShadowBlocker(dx: DX12, id: int, x: float, y: float,
                       width: float, height: float) -> int:
    return int(Dx12ShadowBlocker(dx, id, x, y, width, height))


def FDx12ShadowBlockerAttach(dx: DX12, id: int, kind: int, target_id: int) -> int:
    return int(Dx12ShadowBlockerAttach(dx, id, kind, target_id))


def _shadow_polygon_data(vertices):
    try:
        points = tuple(vertices)
        if len(points) < 3:
            return None
        flat = []
        for point in points:
            if len(point) != 2:
                return None
            flat.extend((float(point[0]), float(point[1])))
        return (_f * len(flat))(*flat)
    except (TypeError, ValueError, OverflowError):
        return None


# NORMAL. Vertici in pixel assoluti; almeno 3 punti in ordine lungo il contorno.
def FDx12ShadowBlockerPolygon(dx: DX12, id: int, vertices) -> int:
    data = _shadow_polygon_data(vertices)
    if data is None:
        return _ERR_ARG
    return int(Dx12ShadowBlockerPolygon(dx, id, len(data) // 2, data))


# NORMAL. Vertici normalizzati [0,1] agganciati ai bounds live dell'oggetto.
def FDx12ShadowBlockerPolygonAttach(dx: DX12, id: int, kind: int,
                                    target_id: int, vertices) -> int:
    data = _shadow_polygon_data(vertices)
    if data is None or any(v < 0.0 or v > 1.0 for v in data):
        return _ERR_ARG
    return int(Dx12ShadowBlockerPolygonAttach(
        dx, id, kind, target_id, len(data) // 2, data))


# NORMAL. Estrae contorni e fori dall'alpha dello Sprite; threshold va da 1 a 255.
def FDx12ShadowBlockerAlphaAttach(dx: DX12, id: int, target_id: int,
                                  threshold: int = 128) -> int:
    return int(Dx12ShadowBlockerAlphaAttach(dx, id, target_id, threshold))


# NORMAL. Estrae i contorni mondo reali (inclusi fori chiusi) di una Line; threshold 1..255.
def FDx12ShadowBlockerLineAttach(dx: DX12, id: int, target_id: int,
                                 threshold: int = 128) -> int:
    return int(Dx12ShadowBlockerLineAttach(dx, id, target_id, threshold))


# NORMAL. Remove one registered light blocker.
def FDx12ShadowBlockerRemove(dx: DX12, id: int) -> int:
    return int(Dx12ShadowBlockerRemove(dx, id))


# NORMAL. Register a local rectangular reflection surface in client pixels.
def FDx12PlanarReflectionRect(dx: DX12, id: int, x: float, y: float,
                              width: float, height: float, opacity: float = 0.42,
                              fade_distance: float = 240.0, blur: float = 2.0,
                              tint=(0.82, 0.90, 1.0)) -> int:
    if len(tint) != 3:
        return _ERR_ARG
    return int(Dx12PlanarReflectionRect(dx, id, x, y, width, height, opacity,
                                        fade_distance, blur, *tint))


# NORMAL. Pannello locale orientato da (x0,y0) a (x1,y1), estruso lungo la normale.
def FDx12PlanarReflectionPanel(dx: DX12, id: int, p0, p1, depth: float,
                               opacity: float = 0.42, fade_distance: float = 240.0,
                               blur: float = 2.0, tint=(0.82, 0.90, 1.0)) -> int:
    if len(p0) != 2 or len(p1) != 2 or len(tint) != 3:
        return _ERR_ARG
    return int(Dx12PlanarReflectionPanel(
        dx, id, p0[0], p0[1], p1[0], p1[1], depth, opacity,
        fade_distance, blur, *tint))


# NORMAL. Aggancia un pannello inclinato a punti locali del target, inclusa la rotazione Sprite.
def FDx12PlanarReflectionPanelAttach(dx: DX12, id: int, kind: int, target_id: int,
                                     p0, p1, depth: float, opacity: float = 0.42,
                                     fade_distance: float = 240.0, blur: float = 2.0,
                                     tint=(0.82, 0.90, 1.0)) -> int:
    try:
        if len(p0) != 2 or len(p1) != 2 or len(tint) != 3:
            return _ERR_ARG
        return int(Dx12PlanarReflectionPanelAttach(
            dx, id, kind, target_id, p0[0], p0[1], p1[0], p1[1], depth,
            opacity, fade_distance, blur, *tint))
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG


# NORMAL. Attach a reflection surface to the bounds of Rect/Text/Sprite/GIF.
def FDx12PlanarReflectionAttach(dx: DX12, id: int, kind: int, target_id: int,
                               opacity: float = 0.42, fade_distance: float = 240.0,
                               blur: float = 2.0, tint=(0.82, 0.90, 1.0)) -> int:
    if len(tint) != 3:
        return _ERR_ARG
    return int(Dx12PlanarReflectionAttach(dx, id, kind, target_id, opacity,
                                          fade_distance, blur, *tint))


# NORMAL. Remove one registered reflection surface.
def FDx12PlanarReflectionRemove(dx: DX12, id: int) -> int:
    return int(Dx12PlanarReflectionRemove(dx, id))


# NORMAL. Create a point light (PBE_ERR_DUPLICATE_ID if the ID exists).
def FDx12PointLight(dx: DX12, id: int, x: float, y: float, radius: float = 160.0,
                    falloff: float = 2.0, r: float = 1.0, g: float = 1.0,
                    b: float = 1.0, intensity: float = 1.0) -> int:
    return int(Dx12PointLight(dx, id, x, y, radius, falloff, r, g, b, intensity))


# NORMAL. Move a light (offset from the widget center when attached).
def FDx12PointLightMove(dx: DX12, id: int, x: float, y: float) -> int:
    return int(Dx12PointLightMove(dx, id, x, y))


# NORMAL. Change reach (pixels) and falloff exponent (1 linear, 2 soft, >2 tighter).
def FDx12PointLightRadius(dx: DX12, id: int, radius: float, falloff: float = 2.0) -> int:
    return int(Dx12PointLightRadius(dx, id, radius, falloff))


# NORMAL. Change color and intensity together.
def FDx12PointLightColor(dx: DX12, id: int, r: float, g: float, b: float,
                         intensity: float = 1.0) -> int:
    return int(Dx12PointLightColor(dx, id, r, g, b, intensity))


# NORMAL. Change only the intensity (color unchanged): dimming, flicker, pulses.
def FDx12PointLightIntensity(dx: DX12, id: int, intensity: float) -> int:
    return int(Dx12PointLightIntensity(dx, id, intensity))


# NORMAL. Make a light follow a Rect/Text/Sprite/GIF (kind = PBE_WORLD_*).
def FDx12PointLightAttach(dx: DX12, id: int, kind: int, target_id: int,
                          offset_x: float = 0.0, offset_y: float = 0.0) -> int:
    return int(Dx12PointLightAttach(dx, id, int(kind), target_id, offset_x, offset_y))


# NORMAL. Stop following: the light stays where it is.
def FDx12PointLightDetach(dx: DX12, id: int) -> int:
    return int(Dx12PointLightDetach(dx, id))


# NORMAL. Remove a light.
def FDx12PointLightRemove(dx: DX12, id: int) -> int:
    return int(Dx12PointLightRemove(dx, id))


# NORMAL. True if the light exists.
def FDx12PointLightExists(dx: DX12, id: int) -> bool:
    return int(Dx12PointLightExists(dx, id)) == 1


# NORMAL. Number of lights in the renderer.
def FDx12PointLightCount(dx: DX12) -> int:
    return int(Dx12PointLightCount(dx))


# NORMAL. Create many lights in one native call: records = iterable of
# (x, y, radius, falloff, r, g, b, intensity), or a flat float buffer.
def FDx12PointLightBatch(dx: DX12, ids, records) -> int:
    packed_ids = _pack_ids(ids)
    data = _pack_floats(records)
    if len(data) != len(packed_ids) * PBE_LIGHT_RECORD:
        return _ERR_ARG
    return int(Dx12PointLightBatch(dx, packed_ids, len(packed_ids), data))


# NORMAL. Create count lights with consecutive IDs from first_id.
def FDx12PointLightBatchRange(dx: DX12, first_id: int, records) -> int:
    data = _pack_floats(records)
    if len(data) % PBE_LIGHT_RECORD:
        return _ERR_ARG
    return int(Dx12PointLightBatchRange(dx, first_id, len(data) // PBE_LIGHT_RECORD, data))


# INTERNAL. Floats per record for a PBE_DATA_* mask.
def _light_stride(mask: int) -> int:
    return (2 if mask & 0x01 else 0) + (2 if mask & 0x02 else 0) + (4 if mask & 0x04 else 0)


# NORMAL. Update groups (PBE_DATA_POSITION/SIZE/COLOR) of many lights.
def FDx12PointLightDataBatch(dx: DX12, ids, mask: int, data) -> int:
    packed_ids = _pack_ids(ids)
    values = _pack_floats(data)
    stride = _light_stride(int(mask))
    if not stride or len(values) != len(packed_ids) * stride:
        return _ERR_ARG
    return int(Dx12PointLightDataBatch(dx, packed_ids, len(packed_ids), int(mask), values))


# NORMAL. Same as FDx12PointLightDataBatch for consecutive IDs.
def FDx12PointLightDataBatchRange(dx: DX12, first_id: int, mask: int, data) -> int:
    values = _pack_floats(data)
    stride = _light_stride(int(mask))
    if not stride or len(values) % stride:
        return _ERR_ARG
    return int(Dx12PointLightDataBatchRange(dx, first_id, len(values) // stride,
                                            int(mask), values))


# NORMAL. Remove many lights; returns how many existed.
def FDx12PointLightRemoveBatch(dx: DX12, ids) -> int:
    packed_ids = _pack_ids(ids)
    return int(Dx12PointLightRemoveBatch(dx, packed_ids, len(packed_ids)))


# NORMAL. Attach many lights to widgets of one kind; offsets = (x, y) pairs or None.
def FDx12PointLightAttachBatch(dx: DX12, ids, kind: int, target_ids, offsets=None) -> int:
    packed_ids = _pack_ids(ids)
    targets = _pack_ids(target_ids)
    if len(targets) != len(packed_ids):
        return _ERR_ARG
    packed_offsets = None
    if offsets is not None:
        packed_offsets = _pack_floats(offsets)
        if len(packed_offsets) != 2 * len(packed_ids):
            return _ERR_ARG
    return int(Dx12PointLightAttachBatch(dx, packed_ids, len(packed_ids), int(kind),
                                         targets, packed_offsets))


def _checked_i32(value):
    if isinstance(value, bool):
        return None
    try:
        iv = _op.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if iv < -0x80000000 or iv > 0x7FFFFFFF:
        return None
    return iv


# NORMAL. Add a directional Spot Light 2D with inner/outer cone angles in degrees.
def FDx12SpotLight(dx: DX12, id: int, x: float, y: float, radius: float = 240.0,
                   falloff: float = 2.0, r: float = 1.0, g: float = 1.0,
                   b: float = 1.0, intensity: float = 1.5,
                   angle_deg: float = 0.0, inner_deg: float = 25.0,
                   outer_deg: float = 45.0) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return _ERR_ARG
    try:
        return int(Dx12SpotLight(
            dx, ident, float(x), float(y), float(radius), float(falloff),
            float(r), float(g), float(b), float(intensity),
            float(angle_deg), float(inner_deg), float(outer_deg)))
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG


# NORMAL. Rotate a Spot Light 2D direction angle in degrees.
def FDx12SpotLightDirection(dx: DX12, id: int, angle_deg: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return _ERR_ARG
    try:
        return int(Dx12SpotLightDirection(dx, ident, float(angle_deg)))
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG


# NORMAL. Update inner/outer cone angles (degrees) of an existing Spot light.
def FDx12SpotLightCone(dx: DX12, id: int, inner_deg: float, outer_deg: float) -> int:
    ident = _checked_i32(id)
    if ident is None:
        return _ERR_ARG
    try:
        return int(Dx12SpotLightCone(dx, ident, float(inner_deg), float(outer_deg)))
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG


# NORMAL. Create many Spot Lights in one native call: records = 11 floats each.
def FDx12SpotLightBatch(dx: DX12, ids, records) -> int:
    try:
        packed_ids = _pack_ids(ids)
        data = _pack_floats(records)
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG
    if len(data) != len(packed_ids) * PBE_SPOT_LIGHT_RECORD:
        return _ERR_ARG
    return int(Dx12SpotLightBatch(dx, packed_ids, len(packed_ids), data))


# NORMAL. Create consecutive Spot Lights from first_id.
def FDx12SpotLightBatchRange(dx: DX12, first_id: int, records) -> int:
    first = _checked_i32(first_id)
    if first is None:
        return _ERR_ARG
    try:
        data = _pack_floats(records)
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG
    if len(data) % PBE_SPOT_LIGHT_RECORD:
        return _ERR_ARG
    return int(Dx12SpotLightBatchRange(dx, first, len(data) // PBE_SPOT_LIGHT_RECORD, data))


# NORMAL. Set the renderer clear color.
def FDx12Color(dx: DX12, r: float, g: float, b: float,
               a: float = 1.0) -> None:
    Dx12Color(dx, r, g, b, a)


# NORMAL. Submit and draw the native scene (drains pending window events outside Dx12Loop).
def FDx12Draw(dx: DX12) -> None:
    Dx12Draw(dx)


# NORMAL. Drain pending Win32 messages for the DX12 window without drawing.
def FDx12PollEvents(dx: DX12) -> bool:
    return bool(Dx12PollEvents(dx))


# NORMAL. Wait for the last GPU submission.
def FDx12WaitIdle(dx: DX12) -> int:
    return int(Dx12WaitIdle(dx))


# NORMAL. Enable native GPU profiling.
def FDx12SetProfiling(dx: DX12, enabled: int = 1) -> int:
    return int(Dx12SetProfiling(dx, int(enabled)))


# NORMAL. Read one profiler stage (PBE_PROFILE_*) of the last frame, in ns.
def FDx12ProfileNs(dx: DX12, stage: int) -> int:
    return int(Dx12ProfileNs(dx, int(stage)))




# NORMAL. Configure the procedural grid lane: colors = RGBA float tuples
# (max 32), converted once to the packed RGBA8 palette the GPU reads.
def FDx12SetProceduralGrid(dx: DX12, count: int, cols: int, x0: float, y0: float,
                           tile_w: float, tile_h: float, colors) -> int:
    try:
        if isinstance(count, bool) or isinstance(cols, bool):
            return _ERR_ARG
        count = _op.index(count)
        cols = _op.index(cols)
        packed = []
        for color in colors:
            values = tuple(float(v) for v in color)
            if len(values) == 3:
                values = (*values, 1.0)
            if len(values) != 4:
                return _ERR_ARG
            q = [min(255, max(0, int(round(v * 255.0)))) for v in values]
            packed.append(q[0] | (q[1] << 8) | (q[2] << 16) | (q[3] << 24))
        if not packed:
            return _ERR_ARG
        pal = (_c.c_uint32 * len(packed))(*packed)
        return int(Dx12SetProceduralGrid(
            dx, count, cols, float(x0), float(y0), float(tile_w), float(tile_h),
            pal, len(packed)))
    except (TypeError, ValueError, OverflowError):
        return _ERR_ARG


# NORMAL. Draw the procedural grid at the given pixel offset.
def FDx12DrawProceduralGrid(dx: DX12, ox: float = 0.0, oy: float = 0.0) -> int:
    return int(Dx12DrawProceduralGrid(dx, float(ox), float(oy)))


# INTERNAL. Drop every Python object kept alive for the native scenes
# (collision callbacks, borrowed buffers) once the DX12 context is gone.
def _drop_scene_refs() -> None:
    with _rect._borrow_ref_lock:
        _rect._collider_reset()
        _rect._borrow_refs = None
    for mod in (_text, _sprite, _line):
        lock = getattr(mod, "_borrow_ref_lock", None)
        if lock is not None:
            with lock:
                mod._borrow_refs = None
        mod._collider_reset()
    _line._widget_collider_reset()


# NORMAL. Run the frame loop. Closing the window frees the native scenes
# and GPU resources automatically; the Python references follow.
def FDx12Loop(dx: DX12) -> None:
    Dx12Loop(dx)
    if not Dx12Alive():
        _drop_scene_refs()


# NORMAL. Release renderer resources and retained callbacks (safe to call
# again after the window was closed: the DLL ignores a released context).
def FDx12Free(dx: DX12) -> None:
    sprite_lock = getattr(_sprite, "_borrow_ref_lock", None)
    with _rect._borrow_ref_lock:
        if sprite_lock is not None:
            with sprite_lock:
                Dx12Free(dx)
        else:
            Dx12Free(dx)
    if not Dx12Alive():
        _drop_scene_refs()


# NORMAL. True while a DX12 context is alive.
def FDx12Alive() -> bool:
    return bool(Dx12Alive())


# NORMAL. Read the last DirectX error code.
def FDx12LastError() -> int:
    return Dx12LastError()


# NORMAL. Set the target frame rate.
def FDx12SetFps(dx: DX12, fps: int) -> int:
    return Dx12SetFps(dx, fps)


# NORMAL. Enable or disable vertical synchronization.
def FDx12SetVSync(dx: DX12, enabled: int = PBE_VSYNC_ON) -> int:
    return Dx12SetVSync(dx, int(enabled))


# NORMAL. Set the maximum queued frame count.
def FDx12SetMaxFrameLatency(dx: DX12, frames: int = 1) -> int:
    return Dx12SetMaxFrameLatency(dx, int(frames))


# NORMAL. Disable blending for fully opaque scenes; default remains alpha blending.
def FDx12SetOpaqueMode(dx: DX12, enabled: int = 1) -> int:
    return Dx12SetOpaqueMode(dx, int(enabled))


# NORMAL. Select the native rectangle GPU layout.
def FDx12SetRectFormat(dx: DX12, format: int = PBE_RECT_GPU_RGBA8) -> int:
    return Dx12SetRectFormat(dx, int(format))


# NORMAL. Set the shared rectangle dimensions.
def FDx12SetRectUniformSize(dx: DX12, w: float, h: float) -> int:
    return Dx12SetRectUniformSize(dx, float(w), float(h))


# NORMAL. Read the selected rectangle GPU layout size.
def FDx12RectBytes(dx: DX12) -> int:
    return int(Dx12RectBytes(dx))


# NORMAL. Exact RGBA8 copy of what the GPU rendered (row 0 on top).
# Returns (width, height, buffer) where buffer is a ctypes byte array of
# width*height*4 bytes, or None on failure. Window thread, loop not running.
def FDx12Screenshot(dx: DX12):
    w, h = _c.c_uint32(0), _c.c_uint32(0)
    Dx12Screenshot(dx, None, 0, _c.byref(w), _c.byref(h))   # probe: sets size only
    if w.value == 0 or h.value == 0:
        return None
    buf = (_c.c_uint8 * (w.value * h.value * 4))()
    if not Dx12Screenshot(dx, _c.cast(buf, _p), len(buf), _c.byref(w), _c.byref(h)):
        return None
    return int(w.value), int(h.value), buf


# NORMAL. True if the swap chain is never resampled by the compositor.
def FDx12ScalingIsNone(dx: DX12) -> bool:
    return bool(Dx12ScalingIsNone(dx))


# =============================================================================
# Native 2D Camera (NORMAL wrappers over MAX native C/DX12 camera)
# =============================================================================

def FDx12CameraSet(dx: DX12, x: float = 0.0, y: float = 0.0,
                   zoom: float = 1.0, rotation: float = 0.0) -> int:
    try:
        return int(Dx12CameraSet(dx, float(x), float(y), float(zoom), float(rotation)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraMove(dx: DX12, dx_px: float, dy_px: float) -> int:
    try:
        return int(Dx12CameraMove(dx, float(dx_px), float(dy_px)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraLookAt(dx: DX12, world_x: float, world_y: float) -> int:
    try:
        return int(Dx12CameraLookAt(dx, float(world_x), float(world_y)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraZoom(dx: DX12, zoom: float) -> int:
    try:
        return int(Dx12CameraZoom(dx, float(zoom)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraRotation(dx: DX12, degrees: float) -> int:
    try:
        return int(Dx12CameraRotation(dx, float(degrees)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraReset(dx: DX12) -> int:
    return int(Dx12CameraReset(dx))


def FDx12CameraGet(dx: DX12):
    out = (_f * 4)()
    if not Dx12CameraGet(dx, out):
        return None
    return float(out[0]), float(out[1]), float(out[2]), float(out[3])


def FDx12CameraBounds(dx: DX12, enabled: bool | int,
                      min_x: float = 0.0, min_y: float = 0.0,
                      max_x: float = 0.0, max_y: float = 0.0) -> int:
    try:
        return int(Dx12CameraBounds(dx, int(enabled),
                                    float(min_x), float(min_y), float(max_x), float(max_y)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraFollow(dx: DX12, kind: int, target_id: int,
                      smooth: float = 0.0, offset_x: float = 0.0,
                      offset_y: float = 0.0) -> int:
    tid = _checked_i32(target_id)
    if tid is None or isinstance(kind, bool):
        return 0
    try:
        return int(Dx12CameraFollow(dx, int(kind), tid,
                                    float(smooth), float(offset_x), float(offset_y)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraFollowStop(dx: DX12) -> int:
    return int(Dx12CameraFollowStop(dx))


def FDx12CameraShake(dx: DX12, amplitude: float, duration: float,
                     frequency: float = 24.0) -> int:
    try:
        return int(Dx12CameraShake(dx, float(amplitude), float(duration), float(frequency)))
    except (TypeError, ValueError, OverflowError):
        return 0


def FDx12CameraShakeStop(dx: DX12) -> int:
    return int(Dx12CameraShakeStop(dx))


def FDx12ScreenToWorld(dx: DX12, screen_x: float, screen_y: float):
    out = (_f * 2)()
    try:
        if not Dx12ScreenToWorld(dx, float(screen_x), float(screen_y), out):
            return None
        return float(out[0]), float(out[1])
    except (TypeError, ValueError, OverflowError):
        return None


def FDx12WorldToScreen(dx: DX12, world_x: float, world_y: float):
    out = (_f * 2)()
    try:
        if not Dx12WorldToScreen(dx, float(world_x), float(world_y), out):
            return None
        return float(out[0]), float(out[1])
    except (TypeError, ValueError, OverflowError):
        return None


def _pack_xy_pairs(points):
    flat = []
    for pt in points:
        if len(pt) != 2:
            raise ValueError("expected (x, y)")
        flat.append(float(pt[0]))
        flat.append(float(pt[1]))
    n = len(flat) // 2
    return n, (_f * len(flat))(*flat) if n else None


def FDx12ScreenToWorldBatch(dx: DX12, points):
    try:
        n, in_buf = _pack_xy_pairs(points)
    except (TypeError, ValueError, OverflowError):
        return None
    if not n:
        return []
    out_buf = (_f * (2 * n))()
    if not Dx12ScreenToWorldBatch(dx, n, in_buf, out_buf):
        return None
    return [(float(out_buf[2 * i]), float(out_buf[2 * i + 1])) for i in range(n)]




def FDx12WorldToScreenBatch(dx: DX12, points):
    try:
        n, in_buf = _pack_xy_pairs(points)
    except (TypeError, ValueError, OverflowError):
        return None
    if not n:
        return []
    out_buf = (_f * (2 * n))()
    if not Dx12WorldToScreenBatch(dx, n, in_buf, out_buf):
        return None
    return [(float(out_buf[2 * i]), float(out_buf[2 * i + 1])) for i in range(n)]


# =============================================================================
# Native 2.5D Kit (C Y-Sort + Z-Band Camera Parallax)
# =============================================================================

# NORMAL. Enable/disable automatic native Y-sorting (within each Z layer) across widgets.
def FDx12SetYSort(dx: DX12, enabled: bool | int = True) -> int:
    if isinstance(enabled, bool):
        val = 1 if enabled else 0
    elif isinstance(enabled, int):
        val = 1 if enabled else 0
    else:
        return 0
    return int(Dx12SetYSort(dx, val))


# NORMAL. Set a Z-band camera parallax multiplier (defaults fy = fx).
def FDx12CameraParallax(dx: DX12, z_min: int, z_max: int,
                        fx: float, fy: float | None = None) -> int:
    z0 = _checked_i32(z_min)
    z1 = _checked_i32(z_max)
    if z0 is None or z1 is None:
        return 0
    try:
        ffx = float(fx)
        ffy = ffx if fy is None else float(fy)
        return int(Dx12CameraParallax(dx, z0, z1, ffx, ffy))
    except (TypeError, ValueError, OverflowError):
        return 0


# NORMAL. Remove a previously registered Z-band parallax multiplier.
def FDx12CameraParallaxRemove(dx: DX12, z_min: int, z_max: int) -> int:
    z0 = _checked_i32(z_min)
    z1 = _checked_i32(z_max)
    if z0 is None or z1 is None:
        return 0
    return int(Dx12CameraParallaxRemove(dx, z0, z1))


# NORMAL. Clear all Z-band camera parallax multipliers.
def FDx12CameraParallaxClear(dx: DX12) -> int:
    return int(Dx12CameraParallaxClear(dx))


# --- Limiti runtime, riserva GPU/VRAM, trim & telemetria hardware ---
PBE_DX12_LIMIT_SPRITE_SLOTS = 0
PBE_DX12_LIMIT_UPLOAD_BYTES = 1
PBE_DX12_LIMIT_LIGHTS = 2
PBE_DX12_LIMIT_SHADOW_BLOCKERS = 3

Dx12SetLimit = _d.Dx12SetLimit
Dx12SetLimit.argtypes = (_c.c_void_p, _c.c_uint32, _c.c_uint64)
Dx12SetLimit.restype = _c.c_int32

Dx12GetLimit = _d.Dx12GetLimit
Dx12GetLimit.argtypes = (_c.c_void_p, _c.c_uint32, _c.POINTER(_c.c_uint64))
Dx12GetLimit.restype = _c.c_int32

Dx12Reserve = _d.Dx12Reserve
Dx12Reserve.argtypes = (_c.c_void_p, _c.c_uint32, _c.c_uint32, _c.c_uint32,
                        _c.c_uint32, _c.c_uint32, _c.c_uint32)
Dx12Reserve.restype = _c.c_int32

Dx12MemoryTrim = _d.Dx12MemoryTrim
Dx12MemoryTrim.argtypes = (_c.c_void_p,)
Dx12MemoryTrim.restype = _c.c_int32

Dx12ReserveVideoMemory = _d.Dx12ReserveVideoMemory
Dx12ReserveVideoMemory.argtypes = (_c.c_void_p, _c.c_uint64)
Dx12ReserveVideoMemory.restype = _c.c_int32

Dx12MemoryInfo = _d.Dx12MemoryInfo
Dx12MemoryInfo.argtypes = (_c.c_void_p, _c.POINTER(_c.c_uint64))
Dx12MemoryInfo.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, PBE_ERR_INVALID_ARG  # noqa: E402


def FDx12SetLimit(dx, kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(Dx12SetLimit(dx, k, v))


def FDx12GetLimit(dx, kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(Dx12GetLimit(dx, k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FDx12Reserve(dx, rects: int = 0, sprites: int = 0, sprite_textures: int = 0,
                 text_records: int = 0, text_glyphs: int = 0, line_vertices: int = 0) -> int:
    vals = (_mem_u64(rects), _mem_u64(sprites), _mem_u64(sprite_textures),
            _mem_u64(text_records), _mem_u64(text_glyphs), _mem_u64(line_vertices))
    if any(v is None or v > 0xFFFFFFFF for v in vals):
        return PBE_ERR_INVALID_ARG
    return int(Dx12Reserve(dx, *vals))


def FDx12MemoryTrim(dx) -> int:
    return int(Dx12MemoryTrim(dx))


def FDx12ReserveVideoMemory(dx, bytes_count: int) -> int:
    b = _mem_u64(bytes_count)
    if b is None:
        return PBE_ERR_INVALID_ARG
    return int(Dx12ReserveVideoMemory(dx, b))


def FDx12MemoryInfo(dx) -> dict | None:
    out = (_c.c_uint64 * 16)()
    rc = int(Dx12MemoryInfo(dx, out))
    if rc != 0:
        return None
    return {
        "vram_local_budget": int(out[0]),
        "vram_local_usage": int(out[1]),
        "vram_local_avail_reservation": int(out[2]),
        "vram_local_current_reservation": int(out[3]),
        "vram_nonlocal_budget": int(out[4]),
        "vram_nonlocal_usage": int(out[5]),
        "ram_total": int(out[6]),
        "ram_available": int(out[7]),
        "resource_binding_tier": int(out[8]),
        "max_texture_dim": int(out[9]),
        "gpu_rect_capacity": int(out[10]),
        "gpu_sprite_capacity": int(out[11]),
        "gpu_sprite_srv_capacity": int(out[12]),
        "gpu_text_capacity": int(out[13]),
        "gpu_glyph_capacity": int(out[14]),
        "gpu_line_vertex_capacity": int(out[15]),
    }


# --- Step 1/2: Clear Lights/Shadows/Reflections, Clip Rects, Orchestrator Re-exports ---
Dx12LightsClear = _d.Dx12LightsClear
Dx12LightsClear.argtypes = (_c.c_void_p,)
Dx12LightsClear.restype = _c.c_int32

Dx12ShadowsClear = _d.Dx12ShadowsClear
Dx12ShadowsClear.argtypes = (_c.c_void_p,)
Dx12ShadowsClear.restype = _c.c_int32

Dx12ReflectionsClear = _d.Dx12ReflectionsClear
Dx12ReflectionsClear.argtypes = (_c.c_void_p,)
Dx12ReflectionsClear.restype = _c.c_int32

Dx12ClipRect = _d.Dx12ClipRect
Dx12ClipRect.argtypes = (_c.c_void_p, _c.c_uint32, _c.c_float, _c.c_float, _c.c_float, _c.c_float)
Dx12ClipRect.restype = _c.c_int32

Dx12ClipRectClear = _d.Dx12ClipRectClear
Dx12ClipRectClear.argtypes = (_c.c_void_p, _c.c_uint32)
Dx12ClipRectClear.restype = _c.c_int32

Dx12ClipRectsClear = _d.Dx12ClipRectsClear
Dx12ClipRectsClear.argtypes = (_c.c_void_p,)
Dx12ClipRectsClear.restype = _c.c_int32


def FDx12LightsClear(dx) -> int:
    return int(Dx12LightsClear(dx))


def FDx12ShadowsClear(dx) -> int:
    return int(Dx12ShadowsClear(dx))


def FDx12ReflectionsClear(dx) -> int:
    return int(Dx12ReflectionsClear(dx))


def FDx12ClipRect(dx, clip_id: int, x: float, y: float, w: float, h: float) -> int:
    cid = _mem_u64(clip_id)
    if cid is None or cid == 0 or cid >= 256:
        return PBE_ERR_INVALID_ARG
    try:
        return int(Dx12ClipRect(dx, cid, float(x), float(y), float(w), float(h)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FDx12ClipRectClear(dx, clip_id: int) -> int:
    cid = _mem_u64(clip_id)
    if cid is None or cid == 0 or cid >= 256:
        return PBE_ERR_INVALID_ARG
    return int(Dx12ClipRectClear(dx, cid))


def FDx12ClipRectsClear(dx) -> int:
    return int(Dx12ClipRectsClear(dx))


from .PBE_COMMON import (  # noqa: E402
    FEngineMemoryTrim, FSceneClear, FEngineMemoryReport,
    FSceneBeginTag, FSceneEndTag, FSceneGetActiveTag, FSceneFreeTag,
)

_LINE_REEXPORTS = (
    "FDx12LineLightAttach",
    "FDx12LineShadowAttach",
    "FDx12LineShadowDetach",
    "FDx12LineReflectionAttach",
    "FDx12LineReflectionPanelAttach",
)


def __getattr__(name: str):
    if name in _LINE_REEXPORTS:
        from . import PBE_LINE
        value = getattr(PBE_LINE, name)
        globals()[name] = value
        return value
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


# --- Second-pass: Device Recovery, Linear Color Space, TimeScale ---
from .PBE_COMMON import PBE_COLORSPACE_SRGB, PBE_COLORSPACE_LINEAR  # noqa: E402

Dx12IsDeviceLost = _d.Dx12IsDeviceLost
Dx12IsDeviceLost.argtypes = (_p,)
Dx12IsDeviceLost.restype = _i

Dx12Recover = _d.Dx12Recover
Dx12Recover.argtypes = (_p,)
Dx12Recover.restype = _i

Dx12SetColorSpace = _d.Dx12SetColorSpace
Dx12SetColorSpace.argtypes = (_p, _c.c_uint32)
Dx12SetColorSpace.restype = _i

Dx12GetColorSpace = _d.Dx12GetColorSpace
Dx12GetColorSpace.argtypes = (_p,)
Dx12GetColorSpace.restype = _c.c_uint32

Dx12SetTimeScale = _d.Dx12SetTimeScale
Dx12SetTimeScale.argtypes = (_p, _c.c_float)
Dx12SetTimeScale.restype = _i

Dx12GetTimeScale = _d.Dx12GetTimeScale
Dx12GetTimeScale.argtypes = (_p,)
Dx12GetTimeScale.restype = _c.c_float


def FDx12IsDeviceLost(dx) -> bool:
    return bool(Dx12IsDeviceLost(dx)) if dx else False


def FDx12Recover(dx) -> int:
    return int(Dx12Recover(dx)) if dx else PBE_ERR_NOT_INITIALIZED


def FDx12SetColorSpace(dx, mode: int) -> int:
    if not dx or isinstance(mode, bool):
        return PBE_ERR_INVALID_ARG
    return int(Dx12SetColorSpace(dx, int(mode)))


def FDx12GetColorSpace(dx) -> int:
    return int(Dx12GetColorSpace(dx)) if dx else PBE_COLORSPACE_SRGB


def FDx12SetTimeScale(dx, scale: float) -> int:
    if not dx:
        return PBE_ERR_INVALID_ARG
    try:
        return int(Dx12SetTimeScale(dx, float(scale)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FDx12GetTimeScale(dx) -> float:
    return float(Dx12GetTimeScale(dx)) if dx else 1.0

# >>> PBE_STATIC_EXPORTS_START
from typing import TYPE_CHECKING as _TYPE_CHECKING, Any as _Any
if _TYPE_CHECKING:
    Any = _Any
    def Dx12AcquireRectUpload(dx: Any, out_ptr_x: Any, out_ptr_y: Any, out_ptr_c: Any) -> int: ...
    def Dx12CameraBounds(dx: Any, enabled: int, min_x: float, min_y: float, max_x: float, max_y: float) -> int: ...
    def Dx12CameraFollow(dx: Any, kind: int, target_id: int, smooth: float, offset_x: float, offset_y: float) -> int: ...
    def Dx12CameraFollowStop(dx: Any) -> int: ...
    def Dx12CameraGet(dx: Any, out: Any) -> int: ...
    def Dx12CameraLookAt(dx: Any, world_x: float, world_y: float) -> int: ...
    def Dx12CameraMove(dx: Any, dx_px: float, dy_px: float) -> int: ...
    def Dx12CameraParallax(dx: Any, z_min: int, z_max: int, fx: float, fy: float) -> int: ...
    def Dx12CameraParallaxClear(dx: Any) -> int: ...
    def Dx12CameraParallaxRemove(dx: Any, z_min: int, z_max: int) -> int: ...
    def Dx12CameraReset(dx: Any) -> int: ...
    def Dx12CameraRotation(dx: Any, degrees: float) -> int: ...
    def Dx12CameraSet(dx: Any, x: float, y: float, zoom: float, rotation: float) -> int: ...
    def Dx12CameraShake(dx: Any, amplitude: float, duration: float, frequency: float) -> int: ...
    def Dx12CameraShakeStop(dx: Any) -> int: ...
    def Dx12CameraZoom(dx: Any, zoom: float) -> int: ...
    def Dx12DrawProceduralGrid(dx: Any, ox: float, oy: float) -> int: ...
    def Dx12PackRectFrameXYC(dx: Any, first_id: int, count: int, base_x: Any, base_y: Any, palette: Any, palette_count: int, offset_x: float, offset_y: float) -> int: ...
    def Dx12PlanarReflectionAttach(dx: Any, id: int, kind: int, target_id: int, opacity: float, fade_distance: float, blur: float, tint_r: float, tint_g: float, tint_b: float) -> int: ...
    def Dx12PlanarReflectionPanel(dx: Any, id: int, x0: float, y0: float, x1: float, y1: float, depth: float, opacity: float, fade_distance: float, blur: float, tint_r: float, tint_g: float, tint_b: float) -> int: ...
    def Dx12PlanarReflectionPanelAttach(dx: Any, id: int, kind: int, target_id: int, u0: float, v0: float, u1: float, v1: float, depth: float, opacity: float, fade_distance: float, blur: float, tint_r: float, tint_g: float, tint_b: float) -> int: ...
    def Dx12PlanarReflectionRect(dx: Any, id: int, x: float, y: float, width: float, height: float, opacity: float, fade_distance: float, blur: float, tint_r: float, tint_g: float, tint_b: float) -> int: ...
    def Dx12PlanarReflectionRemove(dx: Any, id: int) -> int: ...
    def Dx12PointLight(dx: Any, id: int, x: float, y: float, radius: float, falloff: float, r: float, g: float, b: float, intensity: float) -> int: ...
    def Dx12PointLightAttach(dx: Any, id: int, kind: int, target_id: int, offset_x: float, offset_y: float) -> int: ...
    def Dx12PointLightAttachBatch(dx: Any, ids: Any, count: int, kind: int, target_ids: Any, offsets: Any) -> int: ...
    def Dx12PointLightBatch(dx: Any, ids: Any, count: int, records: Any) -> int: ...
    def Dx12PointLightBatchRange(dx: Any, first_id: int, count: int, records: Any) -> int: ...
    def Dx12PointLightColor(dx: Any, id: int, r: float, g: float, b: float, intensity: float) -> int: ...
    def Dx12PointLightCount(dx: Any) -> int: ...
    def Dx12PointLightDataBatch(dx: Any, ids: Any, count: int, mask: int, data: Any) -> int: ...
    def Dx12PointLightDataBatchRange(dx: Any, first_id: int, count: int, mask: int, data: Any) -> int: ...
    def Dx12PointLightDetach(dx: Any, id: int) -> int: ...
    def Dx12PointLightExists(dx: Any, id: int) -> int: ...
    def Dx12PointLightIntensity(dx: Any, id: int, intensity: float) -> int: ...
    def Dx12PointLightMove(dx: Any, id: int, x: float, y: float) -> int: ...
    def Dx12PointLightRadius(dx: Any, id: int, radius: float, falloff: float) -> int: ...
    def Dx12PointLightRemove(dx: Any, id: int) -> int: ...
    def Dx12PointLightRemoveBatch(dx: Any, ids: Any, count: int) -> int: ...
    def Dx12ScreenToWorld(dx: Any, screen_x: float, screen_y: float, out_xy: Any) -> int: ...
    def Dx12ScreenToWorldBatch(dx: Any, n_points: int, in_xy: Any, out_xy: Any) -> int: ...
    def Dx12SetBloom(dx: Any, enabled: int, threshold: float, intensity: float, radius: float, soft_knee: float) -> int: ...
    def Dx12SetLighting(dx: Any, enabled: int, ambient_r: float, ambient_g: float, ambient_b: float, ambient_intensity: float) -> int: ...
    def Dx12SetPlanarReflection(dx: Any, enabled: int, plane_y: float, opacity: float, fade_distance: float, blur: float, tint_r: float, tint_g: float, tint_b: float) -> int: ...
    def Dx12SetProceduralGrid(dx: Any, count: int, cols: int, x0: float, y0: float, tile_w: float, tile_h: float, rgba8_colors: Any, n_colors: int) -> int: ...
    def Dx12SetShadows(dx: Any, enabled: int, softness: float) -> int: ...
    def Dx12SetToneMapping(dx: Any, mode: int, exposure: float) -> int: ...
    def Dx12SetVignette(dx: Any, enabled: int, intensity: float, radius: float, softness: float, r: float, g: float, b: float) -> int: ...
    def Dx12SetYSort(dx: Any, enabled: int) -> int: ...
    def Dx12ShadowBlocker(dx: Any, id: int, x: float, y: float, w: float, h: float) -> int: ...
    def Dx12ShadowBlockerAlphaAttach(dx: Any, id: int, target_id: int, threshold: int) -> int: ...
    def Dx12ShadowBlockerAttach(dx: Any, id: int, kind: int, target_id: int) -> int: ...
    def Dx12ShadowBlockerLineAttach(dx: Any, id: int, target_id: int, threshold: int) -> int: ...
    def Dx12ShadowBlockerPolygon(dx: Any, id: int, vertex_count: int, vertices: Any) -> int: ...
    def Dx12ShadowBlockerPolygonAttach(dx: Any, id: int, kind: int, target_id: int, vertex_count: int, vertices: Any) -> int: ...
    def Dx12ShadowBlockerRemove(dx: Any, id: int) -> int: ...
    def Dx12SpotLight(dx: Any, id: int, x: float, y: float, radius: float, falloff: float, r: float, g: float, b: float, intensity: float, angle_deg: float, inner_deg: float, outer_deg: float) -> int: ...
    def Dx12SpotLightBatch(dx: Any, ids: Any, count: int, records: Any) -> int: ...
    def Dx12SpotLightBatchRange(dx: Any, first_id: int, count: int, records: Any) -> int: ...
    def Dx12SpotLightCone(dx: Any, id: int, inner_deg: float, outer_deg: float) -> int: ...
    def Dx12SpotLightDirection(dx: Any, id: int, angle_deg: float) -> int: ...
    def Dx12WorldToScreen(dx: Any, world_x: float, world_y: float, out_xy: Any) -> int: ...
    def Dx12WorldToScreenBatch(dx: Any, n_points: int, in_xy: Any, out_xy: Any) -> int: ...
# <<< PBE_STATIC_EXPORTS_END
