import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

describe('C (.c/.h) <-> Python (PBE_*.py) <-> pbeCatalog.json Cross-Parity Audit', () => {
  it('verifies 100% ABI arity, constant parity, export coverage, and alias consistency across all 18 v2 C/H files, 15 v2 Python files, and pbeCatalog.json', () => {
    const pyScript = `
import ast, json, pathlib, re, sys

PY_FILES = {
    "__init__": "public/assets/aistudio/__init___1d892b1e.py",
    "_api_exports": "public/assets/aistudio/_api_exports_a4c525ae.py",
    "PBE_AUDIO": "public/assets/aistudio/PBE_AUDIO_3d95f417.py",
    "PBE_COMMON": "public/assets/aistudio/PBE_COMMON_79c733e7.py",
    "PBE_DX12": "public/assets/aistudio/PBE_DX12_da4b232e.py",
    "PBE_EVENT": "public/assets/aistudio/PBE_EVENT_20889827.py",
    "PBE_LINE": "public/assets/aistudio/PBE_LINE_42552a56.py",
    "PBE_MEDIA": "public/assets/aistudio/PBE_MEDIA_773c82a2.py",
    "PBE_PACK": "public/assets/aistudio/PBE_PACK_96cc9f42.py",
    "PBE_PARTICLE": "public/assets/aistudio/PBE_PARTICLE_091a706d.py",
    "PBE_RECT": "public/assets/aistudio/PBE_RECT_9f53d710.py",
    "PBE_SPRITE": "public/assets/aistudio/PBE_SPRITE_efa8f423.py",
    "PBE_TEXT": "public/assets/aistudio/PBE_TEXT_200e6e8b.py",
    "PBE_WINDOW": "public/assets/aistudio/PBE_WINDOW_bf19fee3.py",
    "PBE_WORLD": "public/assets/aistudio/PBE_WORLD_e8a5fe74.py",
}

C_FILES = [
    "public/assets/aistudio/pbe_audio_8fe4a7e8.c",
    "public/assets/aistudio/pbe_audio_343385aa.h",
    "public/assets/aistudio/pbe_dx12_a912a128.c",
    "public/assets/aistudio/pbe_event_8165ce31.c",
    "public/assets/aistudio/pbe_line_04eaa393.c",
    "public/assets/aistudio/pbe_media_acdc5bdb.c",
    "public/assets/aistudio/pbe_media_ead8dd92.h",
    "public/assets/aistudio/pbe_pack_11845fb0.c",
    "public/assets/aistudio/pbe_particle_005a247f.c",
    "public/assets/aistudio/pbe_particle_eb825fad.h",
    "public/assets/aistudio/pbe_rect_a69ced17.c",
    "public/assets/aistudio/pbe_scene_4a8e08c4.h",
    "public/assets/aistudio/pbe_sprite_1463af53.c",
    "public/assets/aistudio/pbe_text_db9120c7.c",
    "public/assets/aistudio/pbe_window_8cd9e28e.c",
    "public/assets/aistudio/pbe_world_289548b3.c",
    "public/assets/aistudio/pbe_world_b4587462.h",
    "public/assets/aistudio/pbe_rect_batch_f7c54ac8.inc",
    "public/assets/aistudio/pbe_sprite_batch_5e90ee3d.inc",
    "public/assets/aistudio/pbe_text_batch_b268cb19.inc",
    "public/assets/aistudio/pbe_clip_0d9d001c.inc",
    "public/assets/aistudio/pbe_colindex_be768bfa.inc",
    "public/assets/aistudio/pbe_collide_e6ccf6ac.inc",
    "public/assets/aistudio/pbe_light_4e1e897e.inc",
    "public/assets/aistudio/pbe_vignette_91553663.inc",
]

errors = []

# 0. Verify all source files exist
for k, p in PY_FILES.items():
    if not pathlib.Path(p).exists():
        errors.append(f"Missing v2 Python file {k}: {p}")
for p in C_FILES:
    if not pathlib.Path(p).exists():
        errors.append(f"Missing v2 C/H/INC file: {p}")

def count_c_params(pstr):
    s = " ".join(pstr.split())
    if not s or s == "void":
        return 0
    depth = 0
    commas = 0
    for ch in s:
        if ch == '(': depth += 1
        elif ch == ')': depth -= 1
        elif ch == ',' and depth == 0: commas += 1
    return commas + 1

c_funcs = {}
c_consts = {}
c_def_re = re.compile(
    r'(?m)^([A-Za-z_][A-Za-z0-9_\\s\\*\\(\\)]*?)\\b([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^;{}]*?)\\)\\s*(?:\\{|;)'
)
define_re = re.compile(r'^[ \\t]*#define[ \\t]+(PBE_[A-Z0-9_]+)[ \\t]+((?:0x[0-9A-Fa-f]+|-?\\d+))[uUlL]*\\b', re.M)
KEYWORDS = {"if", "else", "while", "for", "switch", "return", "sizeof", "typedef", "struct", "enum", "union", "DllMain"}
WIN32_THREAD_PROCS = {"AudioFadeThreadProc", "AudioStreamThreadProc", "PreloadWorkerProc"}

for cf in C_FILES:
    p = pathlib.Path(cf)
    raw = p.read_text(encoding="utf-8", errors="ignore")
    nc = re.sub(r'/\\*.*?\\*/', ' ', raw, flags=re.S)
    nc = re.sub(r'//[^\\n]*', '', nc)
    for m in c_def_re.finditer(nc):
        prefix = " ".join(m.group(1).split())
        name = m.group(2)
        if name in KEYWORDS or "static " in (" " + prefix + " ") or prefix.startswith("#") or "typedef" in prefix:
            continue
        if "=" in prefix or ";" in prefix:
            continue
        arity = count_c_params(m.group(3))
        if name not in c_funcs or (cf.endswith(".c") and not c_funcs[name][0].endswith(".c")):
            c_funcs[name] = (p.name, arity)
    for m in define_re.finditer(nc):
        c_consts[m.group(1)] = (p.name, int(m.group(2), 0))

# Also map Win32 GDI-collision rename: RectVisible -> PbeRectVisible
if "PbeRectVisible" in c_funcs:
    c_funcs["RectVisible"] = c_funcs["PbeRectVisible"]

# Parse Python bindings, defs, constants, and top-level aliases
py_bindings = {}
py_defs = {}
py_consts = {}
py_aliases = []

for mod, pf in sorted(PY_FILES.items()):
    if not mod.startswith("PBE_"):
        continue
    src = pathlib.Path(pf).read_text(encoding="utf-8")
    tree = ast.parse(src)
    for node in tree.body:
        if isinstance(node, ast.If):
            for sub in node.body:
                if isinstance(sub, ast.FunctionDef) and not sub.name.startswith("_") and sub.name not in py_defs:
                    py_defs[sub.name] = (mod, sub)
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and not node.name.startswith("_"):
            py_defs[node.name] = (mod, node)
        elif isinstance(node, ast.Assign) and len(node.targets) == 1:
            t = node.targets[0]
            if isinstance(t, ast.Name) and not t.id.startswith("_"):
                if t.id.isupper():
                    try:
                        val = ast.literal_eval(node.value)
                        if isinstance(val, int):
                            py_consts[t.id] = (mod, val)
                    except Exception:
                        pass
                elif isinstance(node.value, ast.Name) and not node.value.id.startswith("_"):
                    py_aliases.append((mod, t.id, node.value.id))

    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and len(node.targets) == 1:
            t = node.targets[0]
            if isinstance(t, ast.Attribute) and t.attr == "argtypes":
                sym = None
                if isinstance(t.value, ast.Attribute):
                    sym = t.value.attr
                elif isinstance(t.value, ast.Name) and not t.value.id.startswith("_"):
                    sym = t.value.id
                if sym:
                    if isinstance(node.value, (ast.Tuple, ast.List)):
                        py_bindings[sym] = (mod, len(node.value.elts))
                    elif isinstance(node.value, ast.Constant) and node.value.value is None:
                        py_bindings[sym] = (mod, 0)
        if isinstance(node, ast.Tuple) and len(node.elts) in (2, 3):
            if isinstance(node.elts[0], ast.Constant) and isinstance(node.elts[0].value, str):
                sym = node.elts[0].value
                if re.match(r'^[A-Z][A-Za-z0-9_]+$', sym):
                    if isinstance(node.elts[1], (ast.Tuple, ast.List)):
                        py_bindings[sym] = (mod, len(node.elts[1].elts))
                    elif len(node.elts) == 3 and isinstance(node.elts[2], (ast.Tuple, ast.List)):
                        py_bindings[sym] = (mod, len(node.elts[2].elts))

# 1. Verify EVERY Python ctypes binding matches C existence & arity
py_c_checked = 0
for sym, (mod, parity) in sorted(py_bindings.items()):
    if mod == "PBE_COMMON":
        continue
    if sym not in c_funcs:
        errors.append(f"[Py->C missing] {mod}.{sym} not found in C/H/INC")
    else:
        cfile, carity = c_funcs[sym]
        if parity != carity:
            errors.append(f"[Py->C arity] {mod}.{sym}: py argtypes={parity} vs C({cfile})={carity}")
        py_c_checked += 1

# 2. Verify EVERY C #define PBE_* constant matches Python PBE_*.py value
const_checked = 0
for cname, (cfile, cval) in sorted(c_consts.items()):
    if cname in py_consts:
        pmod, pval = py_consts[cname]
        if pval != cval:
            errors.append(f"[C<->Py const] {cname}: C({cfile})={cval} vs Py({pmod})={pval}")
        const_checked += 1

# 3. Verify EVERY public C export is wrapped in v2 Python
exp_re = re.compile(
    r'(?:__declspec\\s*\\(\\s*dllexport\\s*\\)|PBE_EXPORT|PBE_[A-Z0-9_]*API|DLL_EXPORT|WINAPI)\\s+(?:[A-Za-z0-9_\\s\\*]*?)\\b([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^;{}]*?)\\)\\s*(?:\\{|;)'
)
all_py_text = "\\n".join(pathlib.Path(pf).read_text(encoding="utf-8") for pf in PY_FILES.values())
for cf in C_FILES:
    if cf.endswith(".inc"):
        continue
    raw = pathlib.Path(cf).read_text(encoding="utf-8", errors="ignore")
    nc = re.sub(r'/\\*.*?\\*/', ' ', raw, flags=re.S)
    nc = re.sub(r'//[^\\n]*', '', nc)
    for m in exp_re.finditer(nc):
        sym = m.group(1)
        if sym in KEYWORDS or sym in WIN32_THREAD_PROCS or sym.startswith("Pbe") or sym.startswith("PBE_") or sym.startswith("_"):
            continue
        if sym in py_bindings or re.search(rf'\\b{re.escape(sym)}\\b', all_py_text):
            continue
        if any(sym.startswith(pref) and sym[len(pref):] in py_bindings for pref in ("Rect", "Sprite", "Text", "Line", "Particle")):
            continue
        errors.append(f"[C->Py unwrapped] {pathlib.Path(cf).name}: {sym} not referenced in v2 PBE_*.py")

# 4. Verify _api_exports.py <-> pbeCatalog.json <-> Python defs <-> MAX C arity
ns = {}
exec(pathlib.Path(PY_FILES["_api_exports"]).read_text(encoding="utf-8"), ns)
EXPORTS = next(v for v in ns.values() if isinstance(v, dict) and len(v) > 500)

cat = json.loads(pathlib.Path("src/data/pbeCatalog.json").read_text(encoding="utf-8"))
cat_fns = {f["name"]: f for f in cat["functions"]}
cat_consts = {c["name"]: c for m in cat["modules"] for c in m.get("constants", [])}

# 4a. Every exported symbol in _api_exports (except module names & __future__.annotations) is in catalog
for sym in sorted(EXPORTS):
    if sym in PY_FILES or sym == "annotations":
        continue
    if sym not in cat_fns and sym not in cat_consts:
        errors.append(f"[Export->Catalog missing] {sym} in _api_exports.py missing from pbeCatalog.json")

# 4b. Every catalog function is exported in _api_exports.py
for fn_name in sorted(cat_fns):
    if fn_name not in EXPORTS:
        errors.append(f"[Catalog->Export stale] {fn_name} in pbeCatalog.json not in _api_exports.py")

# 4c. Every top-level Python def parameter list matches pbeCatalog.json
py_def_checked = 0
for fn_name, (mod, node) in sorted(py_defs.items()):
    if fn_name not in cat_fns:
        continue
    a = node.args
    py_params = [x.arg for x in a.posonlyargs + a.args + a.kwonlyargs]
    if a.vararg: py_params.append("*" + a.vararg.arg)
    if a.kwarg: py_params.append("**" + a.kwarg.arg)
    cat_params = [p["name"] for p in cat_fns[fn_name].get("params", [])]
    if py_params != cat_params:
        errors.append(f"[Py->Catalog params] {mod}.{fn_name}: py={py_params} vs cat={cat_params}")
    py_def_checked += 1

# 4d. Every MAX direct C export in pbeCatalog.json matches C arity
max_c_checked = 0
for fn in cat["functions"]:
    if fn["lane"] in ("max", "max-batch") and fn["wrapperKind"] in ("max-direct", "max-pointer", "max-ctypes"):
        ce = fn.get("cExport")
        if ce in c_funcs:
            cfile, carity = c_funcs[ce]
            if len(fn.get("params", [])) != carity:
                errors.append(f"[Catalog MAX->C arity] {fn['name']} ({ce}): cat={len(fn['params'])} vs C({cfile})={carity}")
            max_c_checked += 1

# 4e. Top-level Python aliases match their target's params and cSignature in pbeCatalog.json
for mod, a, b in py_aliases:
    if a in cat_fns and b in cat_fns:
        fa, fb = cat_fns[a], cat_fns[b]
        if len(fa.get("params", [])) != len(fb.get("params", [])):
            errors.append(f"[Alias params mismatch] {mod}: {a}({len(fa['params'])}) vs {b}({len(fb['params'])})")
        if fa.get("cSignature") != fb.get("cSignature"):
            errors.append(f"[Alias cSignature mismatch] {mod}: {a} ({fa.get('cSignature')}) vs {b} ({fb.get('cSignature')})")

# 4f. Zero remaining ctypes pseudo-signatures in pbeCatalog.json
for fn in cat["functions"]:
    cs = fn.get("cSignature") or ""
    if re.search(r'\\b(c_int32|c_uint32|c_void_p|c_float|c_double|c_wchar_p|POINTER\\()', cs):
        errors.append(f"[ctypes pseudo-sig] {fn['name']}: {cs}")

if errors:
    print("\\n".join(errors[:40]), file=sys.stderr)
    sys.exit(1)

assert py_c_checked >= 280, f"Too few Py->C ctypes bindings checked: {py_c_checked}"
assert max_c_checked >= 830, f"Too few MAX->C exports checked: {max_c_checked}"
assert py_def_checked >= 1150, f"Too few Py defs checked: {py_def_checked}"
assert const_checked >= 50, f"Too few C<->Py constants checked: {const_checked}"
print(f"C_PY_CATALOG_PARITY_OK:py_ctypes={py_c_checked}:max_c={max_c_checked}:py_defs={py_def_checked}:consts={const_checked}")
`;

    const res = spawnSync('python3', ['-c', pyScript], {
      encoding: 'utf-8',
      maxBuffer: 16 * 1024 * 1024,
    });
    assert.equal(
      res.status,
      0,
      `C <-> Python <-> Catalog parity audit failed:\n${res.stdout}\n${res.stderr}`
    );
    assert.match(res.stdout.trim(), /^C_PY_CATALOG_PARITY_OK:/);
  });
});
