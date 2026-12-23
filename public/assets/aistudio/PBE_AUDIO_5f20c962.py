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
