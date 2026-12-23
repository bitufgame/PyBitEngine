#!/usr/bin/env python3
"""Precompile all HLSL shaders in Cfiles/pbe_dx12.c into Cfiles/pbe_shaders_bc.h
using Windows d3dcompiler_47.dll (zero runtime D3DCompile calls on cache hit).
"""
from __future__ import annotations

import ctypes
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "pbe_dx12.c"
OUT = HERE / "pbe_shaders_bc.h"

D3DCOMPILE_OPTIMIZATION_LEVEL3 = 1 << 15
D3DCOMPILE_ENABLE_UNBOUNDED_DESCRIPTOR_TABLES = 1 << 20


def find_gcc() -> str:
    env_cc = os.environ.get("CC")
    if env_cc and shutil.which(env_cc):
        return env_cc
    for cand in (
        "gcc",
        r"C:\msys64\ucrt64\bin\gcc.exe",
    ):
        if shutil.which(cand):
            return cand
        if os.path.isfile(cand):
            return cand
    raise RuntimeError("gcc not found for preprocessing pbe_dx12.c")


def fnv_mix(h: int, data: bytes) -> int:
    for b in data:
        h ^= b
        h = (h * 0x100000001b3) & 0xFFFFFFFFFFFFFFFF
    return h


def compute_key(src: bytes, defines: list[tuple[str, str]], entry: str, target: str) -> int:
    h = 0xcbf29ce484222325
    h = fnv_mix(h, entry.encode("ascii"))
    h = fnv_mix(h, b"\x00")
    h = fnv_mix(h, target.encode("ascii"))
    h = fnv_mix(h, b"\x00")
    for k, v in defines:
        h = fnv_mix(h, k.encode("ascii"))
        h = fnv_mix(h, b"=")
        h = fnv_mix(h, v.encode("ascii"))
        h = fnv_mix(h, b";")
    h = fnv_mix(h, b"\x00")
    h = fnv_mix(h, src)
    return h


def unescape_c_string(s: str) -> bytes:
    # Fast exact C string literal unescaper
    out = bytearray()
    i = 0
    n = len(s)
    while i < n:
        ch = s[i]
        if ch == "\\" and i + 1 < n:
            nxt = s[i + 1]
            if nxt == "n":
                out.append(10)
            elif nxt == "r":
                out.append(13)
            elif nxt == "t":
                out.append(9)
            elif nxt == "\\":
                out.append(92)
            elif nxt == '"':
                out.append(34)
            elif nxt == "'":
                out.append(39)
            elif nxt == "0":
                out.append(0)
            else:
                out.append(ord(nxt))
            i += 2
        else:
            out.append(ord(ch))
            i += 1
    return bytes(out)


class D3D_SHADER_MACRO(ctypes.Structure):
    _fields_ = [("Name", ctypes.c_char_p), ("Definition", ctypes.c_char_p)]


class ID3DBlobVtbl(ctypes.Structure):
    _fields_ = [
        ("QueryInterface", ctypes.c_void_p),
        ("AddRef", ctypes.c_void_p),
        ("Release", ctypes.WINFUNCTYPE(ctypes.c_ulong, ctypes.c_void_p)),
        ("GetBufferPointer", ctypes.WINFUNCTYPE(ctypes.c_void_p, ctypes.c_void_p)),
        ("GetBufferSize", ctypes.WINFUNCTYPE(ctypes.c_size_t, ctypes.c_void_p)),
    ]


class ID3DBlob(ctypes.Structure):
    _fields_ = [("lpVtbl", ctypes.POINTER(ID3DBlobVtbl))]


_d3dcompiler = ctypes.WinDLL("d3dcompiler_47.dll")
_D3DCompile = _d3dcompiler.D3DCompile
_D3DCompile.restype = ctypes.c_long
_D3DCompile.argtypes = [
    ctypes.c_void_p, ctypes.c_size_t, ctypes.c_char_p,
    ctypes.POINTER(D3D_SHADER_MACRO), ctypes.c_void_p,
    ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint, ctypes.c_uint,
    ctypes.POINTER(ctypes.c_void_p), ctypes.POINTER(ctypes.c_void_p),
]


def compile_hlsl(src: bytes, defines: list[tuple[str, str]], entry: str, target: str) -> bytes | None:
    arr = None
    if defines:
        arr = (D3D_SHADER_MACRO * (len(defines) + 1))()
        for i, (k, v) in enumerate(defines):
            arr[i].Name = k.encode("ascii")
            arr[i].Definition = v.encode("ascii")
        arr[len(defines)].Name = None
        arr[len(defines)].Definition = None
    code = ctypes.c_void_p()
    errs = ctypes.c_void_p()
    flags = D3DCOMPILE_OPTIMIZATION_LEVEL3
    if target.endswith("_5_1"):
        flags |= D3DCOMPILE_ENABLE_UNBOUNDED_DESCRIPTOR_TABLES
    hr = _D3DCompile(
        src, len(src), None, arr, None,
        entry.encode("ascii"), target.encode("ascii"),
        flags, 0,
        ctypes.byref(code), ctypes.byref(errs),
    )
    if errs.value:
        eb = ctypes.cast(errs.value, ctypes.POINTER(ID3DBlob)).contents
        ep = eb.lpVtbl.contents.GetBufferPointer(errs.value)
        es = eb.lpVtbl.contents.GetBufferSize(errs.value)
        if hr < 0 and ep and es:
            msg = ctypes.string_at(ep, min(es, 200)).decode("utf-8", "replace").strip().replace("\n", " | ")
            print(f"  D3DCompile err ({entry}/{target}): {msg}", file=sys.stderr)
        eb.lpVtbl.contents.Release(errs.value)
    if hr < 0 or not code.value:
        return None
    cb = ctypes.cast(code.value, ctypes.POINTER(ID3DBlob)).contents
    ptr = cb.lpVtbl.contents.GetBufferPointer(code.value)
    sz = cb.lpVtbl.contents.GetBufferSize(code.value)
    raw = ctypes.string_at(ptr, sz)
    cb.lpVtbl.contents.Release(code.value)
    return raw


def extract_hlsl_strings(preprocessed: str) -> dict[str, bytes]:
    shaders: dict[str, bytes] = {}
    pat = re.compile(
        r'static\s+const\s+char\s+(HLSL_\w+)\[\]\s*=\s*((?:"(?:\\.|[^"\\])*"\s*)+);',
        re.S,
    )
    str_pat = re.compile(r'"((?:\\.|[^"\\])*)"')
    for m in pat.finditer(preprocessed):
        name = m.group(1)
        body = m.group(2)
        parts = str_pat.findall(body)
        if not parts:
            continue
        raw = b"".join(unescape_c_string(p) for p in parts)
        if raw:
            shaders[name] = raw
    return shaders


# Every (shader_name, vs_entry, ps_entry, vs_target, ps_target, extra_defines_variants)
SHADER_SPECS = [
    ("HLSL_RECT_RGBA8", "VSMain", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_RECT_RGBA32", "VSMain", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_RECT_XY_RGBA8", "VSMain", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_RECT_EXTRUDE_RGBA8", "VSMain", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_RECT_EXTRUDE_RGBA32", "VSMain", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_RECT_EXTRUDE_XY_RGBA8", "VSMain", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_RECT_FAST", "VSFast", "PSRect", "vs_5_0", "ps_5_0", "mrt_op"),
    ("HLSL_RECT_FAST_XY", "VSFast", "PSRect", "vs_5_0", "ps_5_0", "mrt_op"),
    ("HLSL_RECT_FAST_XY_SOA", "VSFast", "PSRect", "vs_5_0", "ps_5_0", "mrt_op"),
    ("HLSL_RECT_FAST_XY_PALETTE", "VSFast", "PSRect", "vs_5_0", "ps_5_0", "mrt_op"),
    ("HLSL_RECT_PROCEDURAL_GRID", "VSFast", "PSRect", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_TEXT", "VSText", "PSText", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_TEXT_EXTRUDE", "VSTextExtrude", "PSTextExtrude", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_LINE", "VSLine", "PSLine", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_LINE_EXTRUDE", "VSLineExtrude", "PSLineExtrude", "vs_5_0", "ps_5_0", "mrt"),
    ("HLSL_SPRITE_FAST_TIER3", "VSSpriteFast", "PSSprite", "vs_5_1", "ps_5_1", "mrt_nrm"),
    ("HLSL_SPRITE_SPARSE_TIER3", "VSSprite", "PSSprite", "vs_5_1", "ps_5_1", "mrt_nrm"),
    ("HLSL_SPRITE_FAST_TIER2", "VSSpriteFast", "PSSprite", "vs_5_1", "ps_5_1", "mrt_nrm"),
    ("HLSL_SPRITE_SPARSE_TIER2", "VSSprite", "PSSprite", "vs_5_1", "ps_5_1", "mrt_nrm"),
    ("HLSL_SPRITE_FAST_TIER1", "VSSpriteFast", "PSSprite", "vs_5_0", "ps_5_0", "mrt_nrm"),
    ("HLSL_SPRITE_SPARSE_TIER1", "VSSprite", "PSSprite", "vs_5_0", "ps_5_0", "mrt_nrm"),
    ("HLSL_SPRITE_EXTRUDE_TIER3", "VSSpriteExtrude", "PSSpriteExtrude", "vs_5_1", "ps_5_1", "mrt_nrm"),
    ("HLSL_SPRITE_EXTRUDE_TIER2", "VSSpriteExtrude", "PSSpriteExtrude", "vs_5_1", "ps_5_1", "mrt_nrm"),
    ("HLSL_SPRITE_EXTRUDE_TIER1", "VSSpriteExtrude", "PSSpriteExtrude", "vs_5_0", "ps_5_0", "mrt_nrm"),
    ("HLSL_PARTICLE", "VSParticle", "PSParticle", "vs_5_0", "ps_5_0", "plain"),
    ("HLSL_VIGNETTE", "VSVignette", "PSVignette", "vs_5_0", "ps_5_0", "plain"),
    ("HLSL_POINT_LIGHT", "VSLight", "PSLight", "vs_5_0", "ps_5_0", "plain"),
    ("HLSL_LIGHT_COMPOSITE", "VSComposite", "PSComposite", "vs_5_0", "ps_5_0", "plain"),
    ("HLSL_BLOOM", "VSBloom", "PSBloomPrefilter", "vs_5_0", "ps_5_0", "plain"),
    ("HLSL_BLOOM", None, "PSBloomDown", "vs_5_0", "ps_5_0", "plain"),
    ("HLSL_BLOOM", None, "PSBloomUp", "vs_5_0", "ps_5_0", "plain"),
]


def variants_for(kind: str) -> list[list[tuple[str, str]]]:
    base: list[list[tuple[str, str]]] = [[]]
    if kind == "plain":
        return base
    base.append([("MATERIAL_MRT", "1")])
    if kind == "mrt":
        base.append([("MATERIAL_MRT", "1"), ("MATERIAL_NORMAL_TARGET", "1")])
    elif kind == "mrt_op":
        base.append([("RECT_OPAQUE_NO_AA", "1")])
        base.append([("MATERIAL_MRT", "1"), ("RECT_OPAQUE_NO_AA", "1")])
        base.append([("MATERIAL_MRT", "1"), ("MATERIAL_NORMAL_TARGET", "1")])
        base.append([("MATERIAL_MRT", "1"), ("MATERIAL_NORMAL_TARGET", "1"), ("RECT_OPAQUE_NO_AA", "1")])
    elif kind == "mrt_nrm":
        base.append([("MATERIAL_MRT", "1"), ("MATERIAL_NORMAL_TARGET", "1")])
    return base


def main() -> int:
    gcc = find_gcc()
    env = os.environ.copy()
    env["PATH"] = r"C:\msys64\ucrt64\bin;C:\msys64\usr\bin;" + env.get("PATH", "")
    proc = subprocess.run(
        [gcc, "-E", "-P", "-DPBE_NO_PRECOMPILED_SHADERS", str(SRC)],
        cwd=str(HERE),
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    shaders = extract_hlsl_strings(proc.stdout)
    entries: dict[int, bytes] = {}
    compiled = 0
    failed = 0
    for name, vs_entry, ps_entry, vs_t, ps_t, kind in SHADER_SPECS:
        src = shaders.get(name)
        if not src:
            print(f"WARN: shader {name} not found in preprocessed pbe_dx12.c", file=sys.stderr)
            continue
        for defs in variants_for(kind):
            for entry, tgt in ((vs_entry, vs_t), (ps_entry, ps_t)):
                if not entry:
                    continue
                key = compute_key(src, defs, entry, tgt)
                if key in entries:
                    continue
                bc = compile_hlsl(src, defs, entry, tgt)
                if bc is None:
                    failed += 1
                    print(f"WARN: failed {name}:{entry}({tgt}) defs={defs}", file=sys.stderr)
                    continue
                entries[key] = bc
                compiled += 1

    sorted_items = sorted(entries.items(), key=lambda kv: kv[0])
    lines = [
        "/* Auto-generated by Cfiles/compile_shaders.py. Do not edit by hand. */",
        "#ifndef PBE_SHADERS_BC_H",
        "#define PBE_SHADERS_BC_H",
        "#include <stdint.h>",
        "#include <stddef.h>",
        "",
        "typedef struct PbeShaderBcEntry { uint64_t key; const uint8_t *data; uint32_t size; } PbeShaderBcEntry;",
        "",
    ]
    for idx, (_key, bc) in enumerate(sorted_items):
        hex_bytes = ",".join(f"0x{b:02x}" for b in bc)
        lines.append(f"static const uint8_t k_pbe_sh_{idx}[{len(bc)}] = {{{hex_bytes}}};")
    lines.append("")
    lines.append(f"static const PbeShaderBcEntry k_pbe_sh_table[{len(sorted_items)}] = {{")
    for idx, (key, bc) in enumerate(sorted_items):
        lines.append(f"    {{ UINT64_C(0x{key:016x}), k_pbe_sh_{idx}, {len(bc)}u }},")
    lines.extend([
        "};",
        "",
        "static inline int PbeFindPrecompiledShader(uint64_t key, const void **out_ptr, size_t *out_len)",
        "{",
        f"    size_t lo = 0u, hi = {len(sorted_items)}u;",
        "    while (lo < hi) {",
        "        size_t mid = lo + (hi - lo) / 2u;",
        "        if (k_pbe_sh_table[mid].key < key) lo = mid + 1u;",
        "        else if (k_pbe_sh_table[mid].key > key) hi = mid;",
        "        else { *out_ptr = k_pbe_sh_table[mid].data; *out_len = (size_t)k_pbe_sh_table[mid].size; return 1; }",
        "    }",
        "    return 0;",
        "}",
        "#endif /* PBE_SHADERS_BC_H */",
        "",
    ])
    OUT.write_text("\n".join(lines), encoding="ascii")
    total_kb = sum(len(v) for v in entries.values()) / 1024.0
    print(f"compile_shaders.py: {compiled} compiled, {failed} skipped/failed, {total_kb:.1f} KB bytecode -> {OUT.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
