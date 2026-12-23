import ctypes as _c
import operator as _operator
import os as _os

from .PBE_COMMON import PBE_ERR_INVALID_ARG

PBE_AUDIO_ERR_DEVICE = -7
PBE_AUDIO_ERR_DECODE = -8
PBE_AUDIO_ERR_STATE = -9

_d = _c.WinDLL(
    _os.path.join(
        _os.path.dirname(_os.path.abspath(__file__)),
        "..", "Cdll", "pbe_audio.dll"
    )
)

_i = _c.c_int32
_u = _c.c_uint32
_w = _c.c_wchar_p

_API = {
    "AudioInit": (),
    "AudioShutdown": (),
    "AudioLoadMp3": (_w,),
    "AudioLoadWav": (_w,),
    "AudioStart": (_i, _u),
    "AudioPause": (_i,),
    "AudioResume": (_i,),
    "AudioStop": (_i,),
    "AudioUnload": (_i,),
    "AudioSetVolume": (_i, _c.c_float),
    "AudioSetPan": (_i, _c.c_float),
    "AudioPlayOneShot": (_i, _c.c_float, _c.c_float),
    "AudioIsPlaying": (_i,),
}

for _name, _args in _API.items():
    _fn = getattr(_d, _name)
    _fn.restype = _i
    _fn.argtypes = _args

AudioInit = _d.AudioInit
AudioShutdown = _d.AudioShutdown
AudioLoadMp3 = _d.AudioLoadMp3
AudioLoadWav = _d.AudioLoadWav
AudioStart = _d.AudioStart
AudioPause = _d.AudioPause
AudioResume = _d.AudioResume
AudioStop = _d.AudioStop
AudioUnload = _d.AudioUnload
AudioSetVolume = _d.AudioSetVolume
AudioSetPan = _d.AudioSetPan
AudioPlayOneShot = _d.AudioPlayOneShot
AudioIsPlaying = _d.AudioIsPlaying


def FAudioInit() -> int:
    return AudioInit()


def FAudioShutdown() -> int:
    return AudioShutdown()


def FAudioLoadMp3(path: str) -> int:
    try:
        normalized = _os.fsdecode(_os.fspath(path))
    except (TypeError, ValueError, OSError):
        return PBE_ERR_INVALID_ARG
    if "\0" in normalized:
        return PBE_ERR_INVALID_ARG
    return AudioLoadMp3(normalized)


def FAudioLoadWav(path: str) -> int:
    try:
        normalized = _os.fsdecode(_os.fspath(path))
    except (TypeError, ValueError, OSError):
        return PBE_ERR_INVALID_ARG
    if "\0" in normalized:
        return PBE_ERR_INVALID_ARG
    return AudioLoadWav(normalized)


def _checked_track_id(track_id):
    if isinstance(track_id, bool):
        return None
    try:
        tid = _operator.index(track_id)
    except (TypeError, ValueError, OverflowError):
        return None
    if tid < -0x80000000 or tid > 0x7FFFFFFF:
        return None
    return tid


def FAudioStart(track_id: int, loop: bool = False) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    if isinstance(loop, bool):
        loop_value = int(loop)
    else:
        try:
            loop_value = _operator.index(loop)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
    if loop_value not in (0, 1):
        return PBE_ERR_INVALID_ARG
    return AudioStart(tid, loop_value)


def FAudioPause(track_id: int) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    return AudioPause(tid)


def FAudioResume(track_id: int) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    return AudioResume(tid)


def FAudioStop(track_id: int) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    return AudioStop(tid)


def FAudioUnload(track_id: int) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    return AudioUnload(tid)


def FAudioSetVolume(track_id: int, volume: float) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        volume = float(volume)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return AudioSetVolume(tid, volume)


def FAudioSetPan(track_id: int, pan: float) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        pan = float(pan)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return AudioSetPan(tid, pan)


def FAudioPlayOneShot(track_id: int, volume: float = 1.0, pan: float = 0.0) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        vol = float(volume)
        pn = float(pan)
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
    return AudioPlayOneShot(tid, vol, pn)


def FAudioIsPlaying(track_id: int) -> bool:
    tid = _checked_track_id(track_id)
    if tid is None:
        return False
    return AudioIsPlaying(tid) > 0


# --- Limiti runtime & pre-allocazione diretta OS ---
PBE_AUDIO_LIMIT_PCM_BYTES = 0
PBE_AUDIO_LIMIT_TRACKS = 1
PBE_AUDIO_LIMIT_VOICES = 2
PBE_AUDIO_LIMIT_DECODE_INITIAL_BYTES = 3

AudioSetLimit = _d.AudioSetLimit
AudioSetLimit.argtypes = (_c.c_uint32, _c.c_uint64)
AudioSetLimit.restype = _c.c_int32

AudioGetLimit = _d.AudioGetLimit
AudioGetLimit.argtypes = (_c.c_uint32, _c.POINTER(_c.c_uint64))
AudioGetLimit.restype = _c.c_int32

AudioReserve = _d.AudioReserve
AudioReserve.argtypes = (_c.c_uint32, _c.c_uint32)
AudioReserve.restype = _c.c_int32

AudioMemoryStats = _d.AudioMemoryStats
AudioMemoryStats.argtypes = (_c.POINTER(_c.c_uint64),)
AudioMemoryStats.restype = _c.c_int32

from .PBE_COMMON import _checked_u64 as _mem_u64, _memory_stats_dict as _mem_stats_dict  # noqa: E402


def FAudioSetLimit(kind: int, value: int) -> int:
    k, v = _mem_u64(kind), _mem_u64(value)
    if k is None or v is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(AudioSetLimit(k, v))


def FAudioGetLimit(kind: int) -> int:
    k = _mem_u64(kind)
    if k is None or k > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    out = _c.c_uint64(0)
    rc = int(AudioGetLimit(k, _c.byref(out)))
    return int(out.value) if rc == 0 else rc


def FAudioReserve(tracks: int = 0, voices: int = 0) -> int:
    t, v = _mem_u64(tracks), _mem_u64(voices)
    if t is None or v is None or t > 0xFFFFFFFF or v > 0xFFFFFFFF:
        return PBE_ERR_INVALID_ARG
    return int(AudioReserve(t, v))


def FAudioMemoryStats() -> dict:
    out = (_c.c_uint64 * 8)()
    AudioMemoryStats(out)
    return _mem_stats_dict(out)


# --- Audio Pro: Bus Mixer, Pitch, Streaming, Trim/Clear/Tags ---
from .PBE_COMMON import (  # noqa: E402
    PBE_AUDIO_BUS_MASTER, PBE_AUDIO_BUS_MUSIC, PBE_AUDIO_BUS_SFX, PBE_AUDIO_BUS_UI,
)

AudioSetPitch = _d.AudioSetPitch
AudioSetPitch.argtypes = (_i, _c.c_float)
AudioSetPitch.restype = _i

AudioSetBus = _d.AudioSetBus
AudioSetBus.argtypes = (_i, _u)
AudioSetBus.restype = _i

AudioBusVolume = _d.AudioBusVolume
AudioBusVolume.argtypes = (_u, _c.c_float)
AudioBusVolume.restype = _i

AudioGetBusVolume = _d.AudioGetBusVolume
AudioGetBusVolume.argtypes = (_u, _c.POINTER(_c.c_float))
AudioGetBusVolume.restype = _i

AudioPlayOneShotEx = _d.AudioPlayOneShotEx
AudioPlayOneShotEx.argtypes = (_i, _c.c_float, _c.c_float, _c.c_float, _u)
AudioPlayOneShotEx.restype = _i

AudioStreamOpen = _d.AudioStreamOpen
AudioStreamOpen.argtypes = (_i, _w, _i)
AudioStreamOpen.restype = _i

AudioStreamOpenBus = _d.AudioStreamOpenBus
AudioStreamOpenBus.argtypes = (_i, _w, _i, _u)
AudioStreamOpenBus.restype = _i

AudioStreamPause = _d.AudioStreamPause
AudioStreamPause.argtypes = (_i,)
AudioStreamPause.restype = _i

AudioStreamResume = _d.AudioStreamResume
AudioStreamResume.argtypes = (_i,)
AudioStreamResume.restype = _i

AudioStreamStop = _d.AudioStreamStop
AudioStreamStop.argtypes = (_i,)
AudioStreamStop.restype = _i

AudioStreamClose = _d.AudioStreamClose
AudioStreamClose.argtypes = (_i,)
AudioStreamClose.restype = _i

AudioStreamSetVolume = _d.AudioStreamSetVolume
AudioStreamSetVolume.argtypes = (_i, _c.c_float)
AudioStreamSetVolume.restype = _i

AudioStreamSetPan = _d.AudioStreamSetPan
AudioStreamSetPan.argtypes = (_i, _c.c_float)
AudioStreamSetPan.restype = _i

AudioStreamSetPitch = _d.AudioStreamSetPitch
AudioStreamSetPitch.argtypes = (_i, _c.c_float)
AudioStreamSetPitch.restype = _i

AudioStreamSetBus = _d.AudioStreamSetBus
AudioStreamSetBus.argtypes = (_i, _u)
AudioStreamSetBus.restype = _i

AudioStreamIsPlaying = _d.AudioStreamIsPlaying
AudioStreamIsPlaying.argtypes = (_i,)
AudioStreamIsPlaying.restype = _i

AudioMemoryTrim = _d.AudioMemoryTrim
AudioMemoryTrim.argtypes = ()
AudioMemoryTrim.restype = _i

AudioMemoryPeakBytes = _d.AudioMemoryPeakBytes
AudioMemoryPeakBytes.argtypes = ()
AudioMemoryPeakBytes.restype = _c.c_uint64

AudioClearAll = _d.AudioClearAll
AudioClearAll.argtypes = ()
AudioClearAll.restype = _i

AudioSetActiveTag = _d.AudioSetActiveTag
AudioSetActiveTag.argtypes = (_c.c_uint16,)
AudioSetActiveTag.restype = _i

AudioGetActiveTag = _d.AudioGetActiveTag
AudioGetActiveTag.argtypes = ()
AudioGetActiveTag.restype = _c.c_uint16

AudioFreeTag = _d.AudioFreeTag
AudioFreeTag.argtypes = (_c.c_uint16,)
AudioFreeTag.restype = _i


def FAudioSetPitch(track_id: int, ratio: float) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioSetPitch(tid, float(ratio)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioSetBus(track_id: int, bus: int) -> int:
    tid = _checked_track_id(track_id)
    b = _mem_u64(bus)
    if tid is None or b is None or b > PBE_AUDIO_BUS_UI:
        return PBE_ERR_INVALID_ARG
    return int(AudioSetBus(tid, b))


def FAudioBusVolume(bus: int, volume: float) -> int:
    b = _mem_u64(bus)
    if b is None or b > PBE_AUDIO_BUS_UI:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioBusVolume(b, float(volume)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioGetBusVolume(bus: int) -> float | None:
    b = _mem_u64(bus)
    if b is None or b > PBE_AUDIO_BUS_UI:
        return None
    out = _c.c_float(0.0)
    rc = int(AudioGetBusVolume(b, _c.byref(out)))
    return float(out.value) if rc == 0 else None


def FAudioPlayOneShotEx(track_id: int, volume: float = 1.0, pan: float = 0.0,
                        pitch: float = 1.0, bus: int = PBE_AUDIO_BUS_SFX) -> int:
    tid = _checked_track_id(track_id)
    b = _mem_u64(bus)
    if tid is None or b is None or b > PBE_AUDIO_BUS_UI:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioPlayOneShotEx(tid, float(volume), float(pan), float(pitch), b))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioStreamOpen(stream_id: int, path: str, loop: bool = False, bus: int = PBE_AUDIO_BUS_MUSIC) -> int:
    sid = _checked_track_id(stream_id)
    if sid is None:
        return PBE_ERR_INVALID_ARG
    try:
        normalized = _os.fsdecode(_os.fspath(path))
    except (TypeError, ValueError, OSError):
        return PBE_ERR_INVALID_ARG
    if "\0" in normalized:
        return PBE_ERR_INVALID_ARG
    b = _mem_u64(bus)
    if b is None or b > PBE_AUDIO_BUS_UI:
        return PBE_ERR_INVALID_ARG
    return int(AudioStreamOpenBus(sid, normalized, 1 if loop else 0, b))


def FAudioStreamOpenBus(stream_id: int, path: str, loop: bool, bus: int) -> int:
    return FAudioStreamOpen(stream_id, path, loop=loop, bus=bus)


def FAudioStreamPause(stream_id: int) -> int:
    sid = _checked_track_id(stream_id)
    return PBE_ERR_INVALID_ARG if sid is None else int(AudioStreamPause(sid))


def FAudioStreamResume(stream_id: int) -> int:
    sid = _checked_track_id(stream_id)
    return PBE_ERR_INVALID_ARG if sid is None else int(AudioStreamResume(sid))


def FAudioStreamStop(stream_id: int) -> int:
    sid = _checked_track_id(stream_id)
    return PBE_ERR_INVALID_ARG if sid is None else int(AudioStreamStop(sid))


def FAudioStreamClose(stream_id: int) -> int:
    sid = _checked_track_id(stream_id)
    return PBE_ERR_INVALID_ARG if sid is None else int(AudioStreamClose(sid))


def FAudioStreamSetVolume(stream_id: int, volume: float) -> int:
    sid = _checked_track_id(stream_id)
    if sid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioStreamSetVolume(sid, float(volume)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioStreamSetPan(stream_id: int, pan: float) -> int:
    sid = _checked_track_id(stream_id)
    if sid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioStreamSetPan(sid, float(pan)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioStreamSetPitch(stream_id: int, ratio: float) -> int:
    sid = _checked_track_id(stream_id)
    if sid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioStreamSetPitch(sid, float(ratio)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioStreamSetBus(stream_id: int, bus: int) -> int:
    sid = _checked_track_id(stream_id)
    b = _mem_u64(bus)
    if sid is None or b is None or b > PBE_AUDIO_BUS_UI:
        return PBE_ERR_INVALID_ARG
    return int(AudioStreamSetBus(sid, b))


def FAudioStreamIsPlaying(stream_id: int) -> bool:
    sid = _checked_track_id(stream_id)
    return False if sid is None else AudioStreamIsPlaying(sid) > 0


def FAudioMemoryTrim() -> int:
    return int(AudioMemoryTrim())


def FAudioMemoryPeakBytes() -> int:
    return int(AudioMemoryPeakBytes())


def FAudioClearAll() -> int:
    return int(AudioClearAll())


def FAudioSetActiveTag(tag: int) -> int:
    t = _mem_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(AudioSetActiveTag(t))


def FAudioGetActiveTag() -> int:
    return int(AudioGetActiveTag())


def FAudioFreeTag(tag: int) -> int:
    t = _mem_u64(tag)
    if t is None or t > 0xFFFF:
        return PBE_ERR_INVALID_ARG
    return int(AudioFreeTag(t))


# --- Second-pass: Recovery, 2D Spatial Audio, Smooth Fades ---
AudioIsLost = _d.AudioIsLost
AudioIsLost.argtypes = ()
AudioIsLost.restype = _i

AudioRecover = _d.AudioRecover
AudioRecover.argtypes = ()
AudioRecover.restype = _i

AudioSetSpatial = _d.AudioSetSpatial
AudioSetSpatial.argtypes = (_i, _c.c_float, _c.c_float, _c.c_float, _c.c_float, _c.c_float)
AudioSetSpatial.restype = _i

AudioFadeTo = _d.AudioFadeTo
AudioFadeTo.argtypes = (_i, _c.c_float, _c.c_float)
AudioFadeTo.restype = _i

AudioStreamFadeTo = _d.AudioStreamFadeTo
AudioStreamFadeTo.argtypes = (_i, _c.c_float, _c.c_float)
AudioStreamFadeTo.restype = _i


def FAudioIsLost() -> bool:
    return AudioIsLost() != 0


def FAudioRecover() -> int:
    return int(AudioRecover())


def FAudioSetSpatial(track_id: int, src_x: float, src_y: float,
                     listener_x: float, listener_y: float, max_dist: float) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioSetSpatial(tid, float(src_x), float(src_y),
                                   float(listener_x), float(listener_y), float(max_dist)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioFadeTo(track_id: int, target_vol: float, duration_s: float) -> int:
    tid = _checked_track_id(track_id)
    if tid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioFadeTo(tid, float(target_vol), float(duration_s)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG


def FAudioStreamFadeTo(stream_id: int, target_vol: float, duration_s: float) -> int:
    sid = _checked_track_id(stream_id)
    if sid is None:
        return PBE_ERR_INVALID_ARG
    try:
        return int(AudioStreamFadeTo(sid, float(target_vol), float(duration_s)))
    except (TypeError, ValueError, OverflowError):
        return PBE_ERR_INVALID_ARG
