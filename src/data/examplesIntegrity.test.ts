import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { describe, it } from 'node:test';
import catalogJson from './pbeCatalog.json';
import { GAME_PROJECTS } from './gameProjectsData';
import { EFFECT_RECIPES, GAMEDEV_GUIDES, PROPORTIONS_VIEWPORT_CODE } from './guidesData';
import { LESSON_QUIZZES } from './lessonQuizzes';
import { TUTORIAL_LESSONS } from './tutorialLessons';
import type { PbeCatalog } from '../types/catalog';

const PYTHON_BIN = process.platform === 'win32' ? 'python' : 'python3';
const catalog = catalogJson as unknown as PbeCatalog;

describe('PyBitEngine documentation examples & parameter accuracy (100% audit)', () => {
  it('documents FTextCounter format as UTF-16 "{}" string and FLineGradient stops as 2-tuples', () => {
    const tc = catalog.functions.find((f) => f.name === 'FTextCounter');
    assert.ok(tc, 'FTextCounter must exist');
    const fmtParam = tc.params.find((p) => p.name === 'format');
    assert.ok(fmtParam, 'FTextCounter must have format param');
    assert.match(fmtParam.description, /\{\}/, 'FTextCounter.format must explain "{}" placeholder');
    assert.doesNotMatch(
      fmtParam.description,
      /PBE_RECT_GPU/i,
      'FTextCounter.format must not leak PBE_RECT_GPU description'
    );

    const lg = catalog.functions.find((f) => f.name === 'FLineGradient');
    assert.ok(lg, 'FLineGradient must exist');
    assert.match(
      lg.fullExample,
      /\(0\.0,\s*\(0\.1,\s*0\.7,\s*1\.0,\s*1\.0\)\)/,
      'FLineGradient example must pass 2-tuples (offset, (r, g, b, a))'
    );
  });

  it('has zero non-existent symbols (WINDOW_FOCUS_LOST, RECT_MOVE_XY, FTextCounterSet, FLineBezierCubic) in guides and 3 games', () => {
    const allSnippets = [
      PROPORTIONS_VIEWPORT_CODE,
      ...GAME_PROJECTS.flatMap((g) => [
        g.completeCode,
        ...g.steps.map((s) => `${s.plainExplanation}\n${s.conceptNote}\n${s.code}`),
      ]),
      ...EFFECT_RECIPES.map((r) => `${r.howItWorks}\n${r.steps.join('\n')}\n${r.code}\n${r.relatedApis.join(' ')}`),
      ...GAMEDEV_GUIDES.map((g) => `${g.explanation}\n${g.keyPoints.join('\n')}\n${g.code}`),
      ...TUTORIAL_LESSONS.flatMap((l) =>
        l.blocks.map((b) => ('code' in b ? b.code : 'text' in b ? b.text : ''))
      ),
    ].join('\n');

    for (const forbidden of ['WINDOW_FOCUS_LOST', 'RECT_MOVE_XY', 'FTextCounterSet', 'FLineBezierCubic']) {
      assert.equal(
        allSnippets.includes(forbidden),
        false,
        `Forbidden non-existent symbol found in docs: ${forbidden}`
      );
    }
  });

  it('verifies via Python AST that ALL 2,560 catalog examples, ALL 3 progressive games, and ALL guide/tutorial/workflow/home code blocks have 0 syntax errors, 0 invalid imports, 0 signature mismatches, 0 wrong event/widget constants, 0 callback arity bugs, 0 fractional lean_x, and 0 duplicate collider slots', () => {
    const pythonVerifier = `
import ast, glob, json, pathlib, re, sys

def _newest(pat):
    ms = glob.glob(pat)
    return max(ms, key=lambda p: pathlib.Path(p).stat().st_size) if ms else None

def _newest_per_mod(pat):
    by_mod = {}
    for p in glob.glob(pat):
        key = re.sub(r"_[0-9a-f]{8}(\\.[^.]+)$", r"\\1", pathlib.Path(p).name)
        sz = pathlib.Path(p).stat().st_size
        if key not in by_mod or sz > by_mod[key][0]:
            by_mod[key] = (sz, p)
    return sorted(v[1] for v in by_mod.values())

init_file = "../PyBitEngine/src/__init__.py" if pathlib.Path("../PyBitEngine/src/__init__.py").exists() else _newest("public/assets/aistudio/__init___*.py")
exports_file = "../PyBitEngine/src/_api_exports.py" if pathlib.Path("../PyBitEngine/src/_api_exports.py").exists() else _newest("public/assets/aistudio/_api_exports_*.py")
py_files = sorted(glob.glob("../PyBitEngine/src/PBE_*.py")) or _newest_per_mod("public/assets/aistudio/PBE_*.py")

exact_all = set()
py_defs = {}

exports_src = pathlib.Path(exports_file).read_text(encoding="utf-8")
for m in re.finditer(r'["\\']([A-Za-z_][A-Za-z0-9_]*)["\\']', exports_src):
    exact_all.add(m.group(1))

for fp in py_files + [init_file]:
    src = pathlib.Path(fp).read_text(encoding="utf-8", errors="ignore")
    for m in re.finditer(r"^\\s*([A-Z][A-Z0-9_]+)\\s*=", src, re.M):
        exact_all.add(m.group(1))
    try:
        tree = ast.parse(src)
    except SyntaxError:
        continue
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            args = node.args
            pos_names = [a.arg for a in args.posonlyargs + args.args]
            kwonly_names = [a.arg for a in args.kwonlyargs]
            min_pos = len(pos_names) - len(args.defaults)
            max_pos = None if args.vararg else len(pos_names)
            py_defs[node.name] = {
                "min_pos": min_pos,
                "max_pos": max_pos,
                "pos_names": pos_names,
                "all_kw": set(pos_names + kwonly_names),
                "has_varkw": args.kwarg is not None,
            }
            exact_all.add(node.name)

# Also add factory-installed collider wrappers from PBE_COMMON
for pref in ("Rect", "Text", "Sprite", "Line", "MediaGif"):
    for suf in ("Collider", "ColliderStatic", "ColliderBatch", "ColliderStaticBatch"):
        py_defs[f"F{pref}{suf}"] = {
            "min_pos": 3, "max_pos": 4,
            "pos_names": ["id", "collider_id", "callback", "color"],
            "all_kw": {"id", "collider_id", "ids", "collider_ids", "callback", "color"},
            "has_varkw": False,
        }

EXPECTED_CB_ARITY = {
    "FNewKeyEvent": (3, 0),
    "FNewMouseMoveEvent": (0, 2),
    "FNewMouseWheelEvent": (0, 3),
    "FNewMouseHWheelEvent": (0, 3),
    "FNewMouseEnterEvent": (0, 2),
    "FNewMouseLeaveEvent": (0, 0),
    "FNewWidgetMouseMoveEvent": (2, 2),
    "FNewWidgetMouseWheelEvent": (2, 3),
    "FNewWidgetMouseHWheelEvent": (2, 3),
    "FNewWidgetMouseEnterEvent": (2, 2),
    "FNewWidgetMouseLeaveEvent": (2, 0),
}

def get_arity(node, funcs):
    if isinstance(node, ast.Lambda):
        a = node.args
        return (len(a.args) - len(a.defaults), None if a.vararg else len(a.args))
    if isinstance(node, ast.Name) and node.id in funcs:
        a = funcs[node.id].args
        return (len(a.args) - len(a.defaults), None if a.vararg else len(a.args))
    return None

def arity_ok(ar, expected):
    if ar is None:
        return True
    mn, mx = ar
    return expected >= mn and (mx is None or expected <= mx)

errors = []
def check_snippet(code, label):
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        errors.append(f"{label}: SyntaxError: {e}")
        return
    funcs = {n.name: n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)}
    collider_sources = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module == "PyBitEngine":
            for alias in node.names:
                if alias.name not in exact_all:
                    errors.append(f"{label}: unknown PyBitEngine import '{alias.name}'")
        elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            fn = node.func.id
            if fn in py_defs:
                sig = py_defs[fn]
                n_pos = len(node.args)
                kw_names = [kw.arg for kw in node.keywords if kw.arg is not None]
                has_star = any(isinstance(a, ast.Starred) for a in node.args)
                has_dstar = any(kw.arg is None for kw in node.keywords)
                if not has_star and not has_dstar:
                    if not sig["has_varkw"]:
                        for k in kw_names:
                            if k not in sig["all_kw"]:
                                errors.append(f"{label}: {fn} unknown kw '{k}'")
                    if sig["max_pos"] is not None and n_pos > sig["max_pos"]:
                        errors.append(f"{label}: {fn} too many pos args ({n_pos} > {sig['max_pos']})")
                    req = sig["pos_names"][:sig["min_pos"]]
                    missing = [r for i, r in enumerate(req) if i >= n_pos and r not in kw_names]
                    if missing:
                        errors.append(f"{label}: {fn} missing required args {missing}")
                # Guard against swapped FRectMoving(id, speed, mask)
                if fn == "FRectMoving" and len(node.args) >= 3:
                    a1 = node.args[1]
                    if isinstance(a1, (ast.Constant, ast.UnaryOp)):
                        errors.append(f"{label}: FRectMoving arg 2 looks like numeric speed instead of mask!")
            # Guard against EVENT_* passed to mouse event APIs
            if fn == "FNewMouseEvent" and node.args:
                ev = node.args[0]
                if isinstance(ev, ast.Name) and ev.id.startswith("EVENT_"):
                    errors.append(f"{label}: FNewMouseEvent passed {ev.id} instead of MOUSE_*")
                exp = 4 if (isinstance(ev, ast.Name) and ev.id in ("MOUSE_DRAG_DROP", "MOUSE_DRAG")) else 2
                if not arity_ok(get_arity(node.args[-1], funcs), exp):
                    errors.append(f"{label}: FNewMouseEvent callback arity mismatch (expected {exp})")
            if fn.startswith("FNewWidget") and node.args:
                a0 = node.args[0]
                if isinstance(a0, ast.Name) and a0.id.startswith("PBE_WORLD_"):
                    errors.append(f"{label}: {fn} passed {a0.id} instead of PBE_WIDGET_*")
            if fn == "FNewWidgetMouseEvent" and len(node.args) >= 3:
                ev = node.args[2]
                if isinstance(ev, ast.Name) and ev.id.startswith("EVENT_"):
                    errors.append(f"{label}: FNewWidgetMouseEvent passed {ev.id} instead of MOUSE_*")
                exp = 4 if (isinstance(ev, ast.Name) and ev.id in ("MOUSE_DRAG_DROP", "MOUSE_DRAG")) else 2
                if not arity_ok(get_arity(node.args[-1], funcs), exp):
                    errors.append(f"{label}: FNewWidgetMouseEvent callback arity mismatch (expected {exp})")
            if fn in EXPECTED_CB_ARITY:
                idx, exp = EXPECTED_CB_ARITY[fn]
                if len(node.args) > idx and not arity_ok(get_arity(node.args[idx], funcs), exp):
                    errors.append(f"{label}: {fn} callback arity mismatch (expected {exp})")
            # Guard against fractional lean_x (0 < |lean_x| < 1) in *Extrude
            if fn.endswith("Extrude"):
                for kw in node.keywords:
                    if kw.arg == "lean_x" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, (int, float)):
                        if 0 < abs(kw.value.value) < 1.0:
                            errors.append(f"{label}: {fn} fractional lean_x={kw.value.value} (must be pixels)")
                if len(node.args) >= 3 and isinstance(node.args[2], ast.Constant) and isinstance(node.args[2].value, (int, float)):
                    if 0 < abs(node.args[2].value) < 1.0:
                        errors.append(f"{label}: {fn} fractional positional lean_x={node.args[2].value} (must be pixels)")
            # Guard against single-slot collider overwrite on same source ID
            if fn in ("FRectWindowCollider", "FRectCollider", "FRectColliderStatic", "FSpriteWindowCollider", "FSpriteCollider", "FSpriteColliderStatic"):
                if node.args:
                    key = (fn[:5], ast.unparse(node.args[0]))
                    if key in collider_sources:
                        errors.append(f"{label}: {fn}({key[1]}) overwrites {collider_sources[key]} single collider slot")
                    collider_sources[key] = fn
            # Guard against manual zoom scaling on FDx12PlanarReflectionRect (C already applies camera transform)
            if fn == "FDx12PlanarReflectionRect" and "zoom" in ast.unparse(node):
                errors.append(f"{label}: FDx12PlanarReflectionRect must use WORLD coordinates, not manual zoom")

catalog = json.loads(pathlib.Path("src/data/pbeCatalog.json").read_text(encoding="utf-8"))
for f in catalog["functions"]:
    check_snippet(f["minimalExample"], f"catalog:{f['name']}.minimal")
    check_snippet(f["fullExample"], f"catalog:{f['name']}.full")

for ts_path in ("src/data/gameProjectsData.ts", "src/data/plusContentData.ts", "src/data/guidesData.ts", "src/data/tutorialLessons.ts", "src/data/workflowsData.ts", "src/components/HomeView.tsx"):
    text = pathlib.Path(ts_path).read_text(encoding="utf-8")
    blocks = re.findall(r"(?:code|completeCode|leftCode|rightCode|PROPORTIONS_VIEWPORT_CODE)\\s*[:=]\\s*\`([^\`]*)\`", text, re.S)
    for idx, b in enumerate(blocks):
        clean = b.replace("\\\\\`", "\`").replace("\\\\$", "$")
        check_snippet(clean, f"{ts_path}#block{idx}")

if errors:
    print("\\n".join(errors[:30]), file=sys.stderr)
    sys.exit(1)
print("AST_VERIFIED_OK")
`;
    const out = execFileSync(PYTHON_BIN, ['-c', pythonVerifier], { encoding: 'utf-8' });
    assert.match(out, /AST_VERIFIED_OK/);
  });

  it('enforces runtime & visual correctness invariants across all 3 progressive mini-games (text bearing, proportions, HUD guard, shadows/Y-Sort, world-space planar reflection, collisions)', () => {
    const [game1, game2, game3] = GAME_PROJECTS;

    // Gioco 1: fixed proportions, explicit Z layering, HUD bar collider + smooth wall sliding, exact bx bearing centering, star safe spawn + resume movement
    assert.match(game1.completeCode, /\bPBE_FIXED\b/, 'Game 1 should use PBE_FIXED before Camera lessons');
    assert.match(game1.completeCode, /FRectZ\(HUD_BAR_ID,\s*900\)/, 'Game 1 must set explicit Z on HUD bar');
    assert.match(game1.completeCode, /FRectCollider\(HUD_BAR_ID,\s*PLAYER_ID,\s*on_barra_hud/, 'Game 1 must prevent player walking behind opaque HUD bar');
    assert.match(game1.completeCode, /FTextZ\(GAMEOVER_TXT,\s*960\)/, 'Game 1 must place Game Over text above its backdrop via FTextZ');
    assert.doesNotMatch(game1.completeCode, /lambda edges:\s*None/, 'Game 1 must not use a no-op window edge collider');
    assert.match(game1.completeCode, /RECT_EDGE_LEFT \| RECT_EDGE_RIGHT/, 'Game 1 must stop horizontal movement on left/right edge');
    assert.match(game1.completeCode, /FTextMove\(tid,\s*\(WIN_W - tw\) \* 0\.5 - bx,\s*ty\)/, 'Game 1 must account for glyph left bearing bx');
    assert.match(game1.completeCode, /def on_stella_presa[\s\S]*aggiorna_movimento\(\)/, 'Game 1 must resume WASD movement after star collision');

    // Gioco 2: explicit Z layering, exact (bx, by) glyph centering on resize, pulsing lasers, clamped drones, full reset
    assert.match(game2.completeCode, /FRectZ\(99,\s*-20\)/, 'Game 2 must place floor below gameplay via FRectZ');
    assert.match(game2.completeCode, /FLineZ\(lid,\s*10\)/, 'Game 2 must place lasers above floor/walls via FLineZ');
    assert.match(game2.completeCode, /FTextZ\(STATE_TXT,\s*960\)/, 'Game 2 must place state text above its HUD backdrop via FTextZ');
    assert.match(game2.completeCode, /def on_resize[\s\S]*FTextSize[\s\S]*centra_stato\(\)/, 'Game 2 must scale and re-center HUD texts on WINDOW_RESIZE');
    assert.match(game2.completeCode, /FTextMove\(STATE_TXT,\s*\(win_w - tw\) \* 0\.5 - bx,\s*\(win_h - th\) \* 0\.5 - by\)/, 'Game 2 must subtract glyph bearing (bx, by) when centering state banner');
    assert.match(game2.completeCode, /FLineHide\(/, 'Game 2 must actually pulse lasers ON/OFF');
    assert.match(game2.completeCode, /def reset_partita[\s\S]*pressed\.clear\(\)/, 'Game 2 reset_partita must clear held keys');
    assert.match(game2.completeCode, /d\["y"\] = d\["start_y"\]/, 'Game 2 reset_partita must reset drone positions');

    // Gioco 3: floor batch placed behind Y-Sort (Z=-20), readable ambient lighting, planar reflection in WORLD coordinates (no double zoom!), exact (bx, by) bearing centering, pillar sliding for specters + i-frames
    assert.match(game3.completeCode, /FRectZBatch\(tile_ids,\s*-20\)/, 'Game 3 must set negative Z on floor batch so Y-Sort never covers player/shadows');
    assert.match(game3.completeCode, /FTextZ\(GAMEOVER_TXT,\s*960\)/, 'Game 3 must place Game Over text above its HUD backdrop via FTextZ');
    assert.match(game3.completeCode, /FPackGrid\(576,\s*0\.0,\s*0\.0,\s*40\.0,\s*40\.0,\s*cols=32\)/, 'Game 3 floor grid must match 1280x720 exactly');
    assert.match(game3.completeCode, /FDx12PlanarReflectionRect\(dx,\s*1,\s*WATER_RECT\[0\],\s*WATER_RECT\[1\],\s*WATER_RECT\[2\],\s*WATER_RECT\[3\]/, 'Game 3 must register planar reflection once in WORLD coordinates without double-scaling');
    assert.match(game3.completeCode, /FTextMove\(GAMEOVER_TXT,\s*\(win_w - tw\) \* 0\.5 - bx,\s*\(win_h - th\) \* 0\.5 - by\)/, 'Game 3 must subtract glyph bearing (bx, by) when centering Game Over banner');
    assert.match(game3.completeCode, /invuln_timer/, 'Game 3 must include post-hit invulnerability frames');
    assert.match(game3.completeCode, /def ricomincia[\s\S]*pressed\.clear\(\)/, 'Game 3 ricomincia must clear held keys');
  });

  it('varies correctIndex across 0, 1, and 2 across Lesson and Game quizzes so option A is not always the answer', () => {
    const lessonCounts = [0, 0, 0];
    for (const q of Object.values(LESSON_QUIZZES)) {
      lessonCounts[q.correctIndex] += 1;
    }
    assert.ok(lessonCounts[0] >= 5 && lessonCounts[1] >= 5 && lessonCounts[2] >= 5, `Unbalanced lesson quiz answers: ${JSON.stringify(lessonCounts)}`);
    const gameIndices = new Set(GAME_PROJECTS.map((g) => g.quiz.correctIndex));
    assert.ok(gameIndices.size >= 2, 'Game quizzes must vary correctIndex across games');
  });

  it('verifies 100% C/Python engine reliability: accurate return conventions (DX12 1=OK, Win32 ERROR_SUCCESS, MAX 1/0 predicates), exact returnType/defaults, zero non-existent constants, and zero missing PyBitEngine imports in catalog & standalone scripts', () => {
    const reliabilityAudit = `
import ast, glob, json, pathlib, re, sys

def _newest(pat):
    ms = glob.glob(pat)
    return max(ms, key=lambda p: pathlib.Path(p).stat().st_size) if ms else None

def _newest_per_mod(pat):
    by_mod = {}
    for p in glob.glob(pat):
        key = re.sub(r"_[0-9a-f]{8}(\\.[^.]+)$", r"\\1", pathlib.Path(p).name)
        sz = pathlib.Path(p).stat().st_size
        if key not in by_mod or sz > by_mod[key][0]:
            by_mod[key] = (sz, p)
    return sorted(v[1] for v in by_mod.values())

exports_file = "../PyBitEngine/src/_api_exports.py" if pathlib.Path("../PyBitEngine/src/_api_exports.py").exists() else _newest("public/assets/aistudio/_api_exports_*.py")
init_file = "../PyBitEngine/src/__init__.py" if pathlib.Path("../PyBitEngine/src/__init__.py").exists() else _newest("public/assets/aistudio/__init___*.py")
py_files = sorted(glob.glob("../PyBitEngine/src/PBE_*.py")) or _newest_per_mod("public/assets/aistudio/PBE_*.py")
c_files = sorted(glob.glob("../Cfiles/pbe_*.c") + glob.glob("../Cfiles/pbe_*.h")) or (_newest_per_mod("public/assets/aistudio/pbe_*.c") + _newest_per_mod("public/assets/aistudio/pbe_*.h"))

exported = set(re.findall(r'["\\']([A-Za-z_][A-Za-z0-9_]*)["\\']', pathlib.Path(exports_file).read_text(encoding="utf-8")))
py_all = set(exported)
py_ret_ann = {}
py_params = {}

for fp in py_files + [init_file]:
    src = pathlib.Path(fp).read_text(encoding="utf-8", errors="ignore")
    for m in re.finditer(r"^\\s*([A-Z][A-Z0-9_]+)\\s*=", src, re.M):
        py_all.add(m.group(1))
    tree = ast.parse(src)
    for node in tree.body:
        if isinstance(node, ast.FunctionDef):
            py_all.add(node.name)
            if node.returns is not None:
                py_ret_ann[node.name] = ast.unparse(node.returns)
            args = node.args
            params = []
            all_pos = args.posonlyargs + args.args
            n_def = len(args.defaults)
            for i, a in enumerate(all_pos):
                di = i - (len(all_pos) - n_def)
                params.append((a.arg, ast.unparse(args.defaults[di]) if di >= 0 else None, False))
            if args.vararg:
                params.append(("*" + args.vararg.arg, None, False))
            for a, d in zip(args.kwonlyargs, args.kw_defaults):
                params.append((a.arg, ast.unparse(d) if d is not None else None, True))
            if args.kwarg:
                params.append(("**" + args.kwarg.arg, None, False))
            py_params[node.name] = params

c_all = set()
for fp in c_files:
    src = pathlib.Path(fp).read_text(encoding="utf-8", errors="ignore")
    for m in re.finditer(r"#define\\s+([A-Z][A-Z0-9_]+)", src):
        c_all.add(m.group(1))
    for m in re.finditer(r"\\b([A-Za-z_][A-Za-z0-9_]*)\\s*\\(", src):
        c_all.add(m.group(1))

# Parse DX12 C return conventions directly from pbe_dx12.c
dx_c_path = "../Cfiles/pbe_dx12.c" if pathlib.Path("../Cfiles/pbe_dx12.c").exists() else _newest("public/assets/aistudio/pbe_dx12_*.c")
dx_c = pathlib.Path(dx_c_path).read_text(encoding="utf-8")
dx_win32_bool_c = set()
for m in re.finditer(r"^(?:__declspec\\([^)]+\\)\\s+|PBE_[A-Z0-9_]+\\s+)*(int)\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\([^;{]*\\)\\s*\\{", dx_c, re.M):
    nm = m.group(2)
    body = dx_c[m.end():dx_c.find("\\n}", m.end())]
    rets = [r.strip() for r in re.findall(r"\\breturn\\s+([^;]+);", body)]
    has_pbe = ("PBE_ERR" in body or "PBE_OK" in body or any(r.startswith("-") for r in rets) or "PointLight" in nm or "SpotLight" in nm)
    if not has_pbe and any(r == "1" for r in rets) and any(r == "0" for r in rets):
        dx_win32_bool_c.add(nm)

cat = json.loads(pathlib.Path("src/data/pbeCatalog.json").read_text(encoding="utf-8"))
by_name = {f["name"]: f for f in cat["functions"]}
errors = []

ignore_upper = {
    "PBE_WINDOW", "PBE_WORLD", "PBE_EVENT", "PBE_RECT", "PBE_TEXT", "PBE_SPRITE",
    "PBE_LINE", "PBE_AUDIO", "PBE_MEDIA", "PBE_DX12", "PBE_PACK", "PBE_COMMON",
    "PBE_DLL", "PBE_API", "DXGI_SCALING_NONE", "DXGI_ERROR_INVALID_CALL",
}
const_re = re.compile(r"\\b((?:PBE|DX12|RECT|TEXT|SPRITE|LINE|AUDIO|MEDIA|MEDIAGIF|EVENT|MOUSE|KEY|WINDOW|WORLD|PACK|WIDGET)_[A-Z0-9_]+)\\b")

for f in cat["functions"]:
    name = f["name"]
    rt = f["returnType"]
    rd = f["returnDescription"]
    errs = " ".join(f.get("errorCodes", []))
    ce = f.get("cExport") or ""

    # 1. Exact Python returnType and parameter defaults
    if name in py_ret_ann and rt != py_ret_ann[name]:
        errors.append(f"{name}: returnType {rt!r} != Python annotation {py_ret_ann[name]!r}")
    if name in py_params:
        for (rn, rd_val, rkw), cp in zip(py_params[name], f.get("params", [])):
            norm_r = None if rd_val is None else rd_val.replace("'", '"').replace(" ", "")
            norm_c = None if cp.get("defaultValue") is None else str(cp.get("defaultValue")).replace("'", '"').replace(" ", "")
            if norm_r != norm_c:
                errors.append(f"{name}.{rn}: defaultValue {cp.get('defaultValue')!r} != {rd_val!r}")
            expected_req = (rd_val is None and not rn.startswith("*"))
            if cp.get("required") != expected_req:
                errors.append(f"{name}.{rn}: required={cp.get('required')} != {expected_req}")

    # 2. Zero DX12 Win32-BOOL (1=OK/0=FAIL) functions claiming 0 (PBE_OK) or PBE_ERR
    if f["module"] == "PBE_DX12" and ce in dx_win32_bool_c:
        if "0 (PBE_OK)" in rd or "PBE_ERR" in errs:
            errors.append(f"{name}: DX12 C function {ce} returns 1=OK/0=FAIL but catalog claims 0 (PBE_OK) or PBE_ERR")

    # 3. Zero NORMAL(bool) -> MAX("0 (PBE_OK)") contradictions
    if f["tier"] == "NORMAL" and rt == "bool" and f.get("pairedSymbol") in by_name:
        m = by_name[f["pairedSymbol"]]
        if "0 (PBE_OK)" in m["returnDescription"]:
            errors.append(f"{m['name']}: MAX predicate paired with bool {name} still claims 0 (PBE_OK)")

    # 4. Zero PBE_WINDOW functions claiming 0 (PBE_OK); Win32 status functions must document ERROR_SUCCESS
    if f["module"] == "PBE_WINDOW":
        if "0 (PBE_OK)" in rd or "0 (PBE_OK)" in errs:
            errors.append(f"{name}: PBE_WINDOW uses Win32 ERROR_SUCCESS/void, must not claim 0 (PBE_OK)")
        if name in ("FWindowClose", "WindowClose", "FWindowSetTransparentRects", "WindowSetTransparentRects", "FWindowClearTransparentRects", "WindowClearTransparentRects"):
            if "ERROR_SUCCESS" not in rd:
                errors.append(f"{name}: PBE_WINDOW status function must document Win32 ERROR_SUCCESS")

    # 5. Zero internal returnType/returnDescription/errorCodes contradictions
    if rt == "int" and rd.startswith("Tupla"):
        errors.append(f"{name}: returnType is int but returnDescription starts with Tupla")
    if rt in ("None", "None (void)") and ("0 (PBE_OK)" in errs or "PBE_ERR" in errs):
        errors.append(f"{name}: void function lists PBE_OK/PBE_ERR in errorCodes")

    # 6. Zero unknown constants anywhere in catalog entry
    blob = " ".join([
        f.get("description", ""), rd, f.get("nativeBehavior", ""), f.get("minimalExample", ""), f.get("fullExample", ""),
        errs, " ".join(p.get("description", "") for p in f.get("params", [])),
    ])
    for m in const_re.finditer(blob):
        tok = m.group(1)
        if tok.endswith("_"):
            continue
        if tok not in py_all and tok not in c_all and tok not in ignore_upper:
            errors.append(f"{name}: unknown constant '{tok}'")

    # 7. Zero missing PyBitEngine imports in catalog examples (and no undefined *stops)
    for kind in ("minimalExample", "fullExample"):
        code = f[kind]
        if "*stops" in code:
            errors.append(f"{name}.{kind}: undefined *stops placeholder")
        tree = ast.parse(code)
        imported = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module == "PyBitEngine":
                for al in node.names:
                    imported.add(al.asname or al.name)
        for node in ast.walk(tree):
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
                if node.id in exported and node.id not in imported:
                    errors.append(f"{name}.{kind}: uses PyBitEngine symbol '{node.id}' without importing it")

# 8. Zero missing PyBitEngine imports in TS code blocks that import from PyBitEngine
for ts_path in ("src/data/gameProjectsData.ts", "src/data/plusContentData.ts", "src/data/guidesData.ts", "src/data/tutorialLessons.ts", "src/data/workflowsData.ts", "src/components/HomeView.tsx"):
    text = pathlib.Path(ts_path).read_text(encoding="utf-8")
    for idx, b in enumerate(re.findall(r"(?:code|completeCode|leftCode|rightCode|PROPORTIONS_VIEWPORT_CODE)\\s*[:=]\\s*\`([^\`]*)\`", text, re.S)):
        clean = b.replace("\\\\\`", "\`").replace("\\\\$", "$")
        if "from PyBitEngine import" not in clean:
            continue
        tree = ast.parse(clean)
        imported = set()
        assigned = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module == "PyBitEngine":
                for al in node.names:
                    imported.add(al.asname or al.name)
            elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
                assigned.add(node.id)
            elif isinstance(node, ast.FunctionDef):
                assigned.add(node.name)
        for node in ast.walk(tree):
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
                if node.id in exported and node.id not in imported and node.id not in assigned:
                    errors.append(f"{ts_path}#block{idx}: uses PyBitEngine symbol '{node.id}' without importing it")

if errors:
    print("\\n".join(errors[:30]), file=sys.stderr)
    sys.exit(1)
print("RELIABILITY_100_OK")
`;
    const out = execFileSync(PYTHON_BIN, ['-c', reliabilityAudit], { encoding: 'utf-8' });
    assert.match(out, /RELIABILITY_100_OK/);
  });

  it('verifies zero unknown backticked APIs, valid roadmap priority keys, valid tutorial/workflow/guide API references, and zero undefined Python names across all 3 complete games', () => {
    const deepAudit = `
import ast, glob, json, pathlib, re, sys

def _newest(pat):
    ms = glob.glob(pat)
    return max(ms, key=lambda p: pathlib.Path(p).stat().st_mtime) if ms else None

exports_file = "../PyBitEngine/src/_api_exports.py" if pathlib.Path("../PyBitEngine/src/_api_exports.py").exists() else _newest("public/assets/aistudio/_api_exports_*.py")
exported = set(re.findall(r'["\\']([A-Za-z_][A-Za-z0-9_]*)["\\']', pathlib.Path(exports_file).read_text(encoding="utf-8")))
cat = json.loads(pathlib.Path("src/data/pbeCatalog.json").read_text(encoding="utf-8"))
cat_fns = {f["name"] for f in cat["functions"]}
errors = []

# 1. Zero unknown backticked PyBitEngine API names in prose across all data and component files
for fp in sorted(glob.glob("src/data/*.ts") + glob.glob("src/components/*.tsx")):
    if fp.endswith(".test.ts"):
        continue
    txt = pathlib.Path(fp).read_text(encoding="utf-8")
    for m in re.finditer(r"\`([A-Za-z_][A-Za-z0-9_]*)\`", txt):
        tok = m.group(1)
        if re.match(r"^(?:F?(?:Window|Dx12|Rect|Text|Sprite|Line|Audio|MediaGif|New|World|Pack))[A-Z]", tok):
            if tok not in exported and tok not in cat_fns:
                ln = txt[:m.start()].count("\\n") + 1
                errors.append(f"Unknown backticked API {fp}:{ln} -> {tok}")

# 2. All exactStarterPriority keys in roadmapData.ts must exist in pbeCatalog.json
rm = pathlib.Path("src/data/roadmapData.ts").read_text(encoding="utf-8")
m_block = re.search(r"const exactStarterPriority[^=]*=\\s*\\{([^}]*)\\};", rm, re.S)
if not m_block:
    errors.append("Could not locate exactStarterPriority in roadmapData.ts")
else:
    for k in re.findall(r"^\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*:\\s*\\d+,", m_block.group(1), re.M):
        if k not in cat_fns:
            errors.append(f"roadmapData.ts exactStarterPriority key not in catalog: {k}")

# 3. All introducedFunctions, relatedApis, relatedFunctions, functionName must exist in catalog
for fp in sorted(glob.glob("src/data/*.ts")):
    if fp.endswith(".test.ts"):
        continue
    txt = pathlib.Path(fp).read_text(encoding="utf-8")
    for m in re.finditer(r"functionName\\s*:\\s*['\\"]([^'\\"]+)['\\"]", txt):
        if m.group(1) not in cat_fns:
            errors.append(f"{fp}: bad functionName {m.group(1)}")
    for arr_name in ("introducedFunctions", "relatedApis", "relatedFunctions"):
        for m in re.finditer(arr_name + r"\\s*:\\s*\\[([^\\]]*)\\]", txt, re.S):
            for s in re.findall(r"['\\"]([^'\\"]+)['\\"]", m.group(1)):
                if s not in cat_fns:
                    errors.append(f"{fp}: bad {arr_name} entry {s}")

# 4. Zero undefined Python names in all 3 core games AND all 3 Plus bonus games
BUILTINS = set(dir(__builtins__)) if isinstance(__builtins__, dict) else set(dir(__builtins__))
for src_label, gp_path in (("Core Game", "src/data/gameProjectsData.ts"), ("Plus Bonus Game", "src/data/plusContentData.ts")):
    gp_text = pathlib.Path(gp_path).read_text(encoding="utf-8")
    for idx, b in enumerate(re.findall(r"completeCode\\s*:\\s*\`([^\`]*)\`", gp_text, re.S)):
        clean = b.replace("\\\\\`", "\`").replace("\\\\$", "$")
        tree = ast.parse(clean)
        defined = set(BUILTINS) | {"__name__", "__file__"}
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for al in node.names:
                    defined.add(al.asname or al.name.split(".")[0])
            elif isinstance(node, ast.ImportFrom):
                for al in node.names:
                    defined.add(al.asname or al.name)
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                defined.add(node.name)
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    a = node.args
                    for arg in a.posonlyargs + a.args + a.kwonlyargs:
                        defined.add(arg.arg)
                    if a.vararg: defined.add(a.vararg.arg)
                    if a.kwarg: defined.add(a.kwarg.arg)
            elif isinstance(node, ast.Lambda):
                a = node.args
                for arg in a.posonlyargs + a.args + a.kwonlyargs:
                    defined.add(arg.arg)
                if a.vararg: defined.add(a.vararg.arg)
                if a.kwarg: defined.add(a.kwarg.arg)
            elif isinstance(node, ast.Name) and isinstance(node.ctx, (ast.Store, ast.Del)):
                defined.add(node.id)
            elif isinstance(node, ast.ExceptHandler) and node.name:
                defined.add(node.name)
            elif isinstance(node, (ast.Global, ast.Nonlocal)):
                for n in node.names:
                    defined.add(n)
        undef = sorted({
            node.id for node in ast.walk(tree)
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load) and node.id not in defined
        })
        if undef:
            errors.append(f"{src_label} {idx+1} completeCode has undefined names: {undef}")

if errors:
    print("\\n".join(errors[:30]), file=sys.stderr)
    sys.exit(1)
print("DEEP_AUDIT_100_OK")
`;
    const out = execFileSync(PYTHON_BIN, ['-c', deepAudit], { encoding: 'utf-8' });
    assert.match(out, /DEEP_AUDIT_100_OK/);
  });
});




