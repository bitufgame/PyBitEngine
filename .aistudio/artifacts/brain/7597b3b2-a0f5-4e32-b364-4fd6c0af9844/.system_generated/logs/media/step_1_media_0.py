"""Lazy public API for PyBitEngine's native modules.

Importing the package exposes the API catalog without loading Windows DLLs.
Accessing a symbol loads only the native module that implements it.
"""
from __future__ import annotations

from importlib import import_module as _import_module

from ._api_exports import EXPORTS as _EXPORTS

__all__ = list(_EXPORTS)
_MODULE_EXPORTS = {
    "PBE_AUDIO", "PBE_COMMON", "PBE_DX12", "PBE_EVENT", "PBE_LINE",
    "PBE_MEDIA", "PBE_PACK", "PBE_RECT", "PBE_SPRITE", "PBE_TEXT",
    "PBE_WINDOW", "PBE_WORLD",
}


def __getattr__(name: str):
    module_name = _EXPORTS.get(name)
    if module_name is None:
        raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
    module = _import_module(f".{module_name}", __name__)
    value = module if name in _MODULE_EXPORTS else getattr(module, name)
    globals()[name] = value
    return value


def __dir__():
    return sorted(set(globals()) | set(__all__))
