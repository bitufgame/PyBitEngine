import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { describe, it } from 'node:test';
import catalogJson from '../data/pbeCatalog.json';
import type { PbeCatalog } from '../types/catalog';
import { DEBUG_CHALLENGES } from '../data/debugChallengesData';
import {
  buildAllDebugChallenges,
  buildApiDebugChallengesForFunction,
  buildExhaustiveDebugChallenges,
} from './debugChallengeGenerator';
import {
  DEFAULT_CAMERA_PARAMS,
  DEFAULT_EXTRUDE_PARAMS,
  DEFAULT_LIGHTING_PARAMS,
  ERROR_DOCTOR_CASES,
  generateCameraLabCode,
  generateExtrudeLabCode,
  generateLightingLabCode,
} from './engineLabCode';
import {
  computeEngineMemoryBudget,
  DEFAULT_MEMORY_INPUT,
  formatBytesItalian,
  generateMemoryBudgetCode,
  MEMORY_PRESETS,
  PBE_STRUCT_BYTES,
} from './memoryBudgetMath';

const catalog = catalogJson as unknown as PbeCatalog;
const catalogNames = new Set(catalog.functions.map((f) => f.name));
const PYTHON_BIN = process.platform === 'win32' ? 'python' : 'python3';

describe('Interactive Engine Lab, Error Doctor, Exhaustive Debug Challenges & 11-Module Memory Budget Calculator', () => {
  it('computes exact monotonic CPU/GPU memory budgets across RGBA8, RGBA32, XY_RGBA8_SOA and all 11 modules', () => {
    const soa = computeEngineMemoryBudget({
      ...DEFAULT_MEMORY_INPUT,
      rects: 10000,
      rectGpuFormat: 'xy_rgba8_soa',
      useExtrude: false,
    });
    const rgba8 = computeEngineMemoryBudget({
      ...DEFAULT_MEMORY_INPUT,
      rects: 10000,
      rectGpuFormat: 'rgba8',
      useExtrude: false,
    });
    const rgba32 = computeEngineMemoryBudget({
      ...DEFAULT_MEMORY_INPUT,
      rects: 10000,
      rectGpuFormat: 'rgba32',
      useExtrude: false,
    });
    const withExtrude = computeEngineMemoryBudget({
      ...DEFAULT_MEMORY_INPUT,
      rects: 10000,
      rectGpuFormat: 'rgba8',
      useExtrude: true,
    });

    assert.equal(soa.rectGpuDefaultBytes, 10000 * PBE_STRUCT_BYTES.RECT_GPU_XY_RGBA8_SOA);
    assert.equal(rgba8.rectGpuDefaultBytes, 10000 * PBE_STRUCT_BYTES.RECT_GPU_RGBA8);
    assert.equal(rgba32.rectGpuDefaultBytes, 10000 * PBE_STRUCT_BYTES.RECT_GPU_RGBA32);
    assert.ok(soa.totalVramEstimatedBytes < rgba8.totalVramEstimatedBytes);
    assert.ok(rgba8.totalVramEstimatedBytes < rgba32.totalVramEstimatedBytes);
    assert.equal(withExtrude.extrudeGpuBytes, 10000 * PBE_STRUCT_BYTES.EXTRUDE_GPU);
    assert.equal(rgba8.totalGpuUploadBytes, rgba8.totalGpuDefaultBytes * 3);
    assert.equal(soa.usesVirtualAlloc, true);
    assert.ok(rgba8.activeModuleCount >= 8, `Expected >= 8 active modules, got ${rgba8.activeModuleCount}`);
    assert.equal(MEMORY_PRESETS.length, 6);
    assert.equal(MEMORY_PRESETS.filter((p) => p.guestFree).length, 2);
    assert.match(formatBytesItalian(2 * 1024 * 1024), /2\.00 MB/);
  });

  it('validates all 38 curated + 1,891 primary API Debug Challenges (1,929 total) AND ALL exhaustive multi-case Debug Challenges for EVERY API', () => {
    assert.equal(DEBUG_CHALLENGES.length, 38);
    const guestFree = DEBUG_CHALLENGES.filter((c) => c.guestFree);
    assert.ok(guestFree.length >= 4, 'Must provide at least 4 guest-free debug challenges');

    const answerDist = [0, 0, 0, 0];
    for (const ch of DEBUG_CHALLENGES) {
      const lines = ch.buggyCode.split('\n');
      assert.ok(
        ch.bugLineIndex >= 0 && ch.bugLineIndex < lines.length,
        `${ch.id}: bugLineIndex out of bounds`
      );
      assert.equal(ch.options.length, 4, `${ch.id}: must have 4 options`);
      assert.equal(new Set(ch.options.map((o) => o.trim())).size, 4, `${ch.id}: duplicate options`);
      assert.ok(ch.correctIndex >= 0 && ch.correctIndex <= 3);
      assert.ok(ch.explanation.length > 30);
      assert.ok(catalogNames.has(ch.relatedApi), `${ch.id}: unknown relatedApi ${ch.relatedApi}`);
      answerDist[ch.correctIndex] += 1;
    }
    assert.ok(
      answerDist[0] >= 5 && answerDist[1] >= 5 && answerDist[2] >= 5 && answerDist[3] >= 5,
      `Curated debug answers should be well balanced across A/B/C/D, got ${JSON.stringify(answerDist)}`
    );

    // Primary bank: 38 curated + 1,891 API = 1,929
    const allDebug = buildAllDebugChallenges(catalog.functions);
    assert.equal(allDebug.length, 38 + catalog.functions.length);
    assert.equal(allDebug.length, 1929);

    const seenPrimaryIds = new Set<string>();
    for (const ch of allDebug) {
      assert.ok(!seenPrimaryIds.has(ch.id), `Duplicate primary debug id: ${ch.id}`);
      seenPrimaryIds.add(ch.id);
      const lines = ch.buggyCode.split('\n');
      assert.ok(ch.bugLineIndex >= 0 && ch.bugLineIndex < lines.length, `${ch.id}: bugLineIndex out of bounds`);
      assert.equal(ch.options.length, 4);
      assert.equal(new Set(ch.options.map((o) => o.trim())).size, 4, `${ch.id}: duplicate options`);
      assert.ok(catalogNames.has(ch.relatedApi), `${ch.id}: unknown relatedApi ${ch.relatedApi}`);
    }

    // Exhaustive multi-case bank: EVERY applicable bug pattern for EVERY ONE of the 1,420 APIs
    const exhaustive = buildExhaustiveDebugChallenges(catalog.functions);
    assert.ok(exhaustive.length > 3000, `Expected >3,000 exhaustive debug cases, got ${exhaustive.length}`);

    const seenExIds = new Set<string>();
    const exDist = [0, 0, 0, 0];
    for (const ch of exhaustive) {
      assert.ok(!seenExIds.has(ch.id), `Duplicate exhaustive debug id: ${ch.id}`);
      seenExIds.add(ch.id);
      const lines = ch.buggyCode.split('\n');
      assert.ok(ch.bugLineIndex >= 0 && ch.bugLineIndex < lines.length, `${ch.id}: bugLineIndex out of bounds`);
      assert.equal(ch.options.length, 4);
      assert.equal(new Set(ch.options.map((o) => o.trim())).size, 4, `${ch.id}: duplicate options`);
      assert.ok(ch.correctIndex >= 0 && ch.correctIndex <= 3);
      assert.ok(catalogNames.has(ch.relatedApi), `${ch.id}: unknown relatedApi ${ch.relatedApi}`);
      exDist[ch.correctIndex]++;
    }
    for (let i = 0; i < 4; i++) {
      const ratio = exDist[i] / exhaustive.length;
      assert.ok(
        ratio >= 0.18 && ratio <= 0.32,
        `Exhaustive debug correctIndex[${i}] unbalanced: ${exDist} (${(ratio * 100).toFixed(1)}%)`
      );
    }

    // Verify per-function case completeness on every single function
    for (const fn of catalog.functions) {
      const cases = buildApiDebugChallengesForFunction(fn);
      const ids = cases.map((c) => c.id);
      assert.ok(ids.some((id) => id.endsWith('-ret')), `${fn.name} must have a return-convention debug case`);
      const reqParams = fn.params.filter((p) => p.required);
      if (fn.tier === 'MAX' && reqParams.length >= 1) {
        assert.ok(ids.some((id) => id.endsWith('-maxkw')), `${fn.name} must have a MAX kwargs debug case`);
      }
      if (reqParams.length >= 2) {
        assert.ok(ids.some((id) => id.endsWith('-arity')), `${fn.name} must have a missing-arg debug case`);
      }
      if (fn.tier !== 'MAX' && fn.params.some((p) => p.keywordOnly)) {
        assert.ok(ids.some((id) => id.endsWith('-kwonly')), `${fn.name} must have a keyword-only debug case`);
      }
    }
  });

  it('verifies via Python AST & real _api_exports.py that ALL Lab, Error Doctor, 6 Memory Presets, 28 Curated Debug, and ALL exhaustive API Debug fixedCode snippets are 100% valid Python', () => {
    const strictSnippets: Array<{ label: string; code: string }> = [
      { label: 'lab:extrude-default', code: generateExtrudeLabCode(DEFAULT_EXTRUDE_PARAMS) },
      { label: 'lab:extrude-sharp', code: generateExtrudeLabCode({ ...DEFAULT_EXTRUDE_PARAMS, radius: 0, leanX: -18 }) },
      { label: 'lab:lighting-point', code: generateLightingLabCode(DEFAULT_LIGHTING_PARAMS) },
      { label: 'lab:lighting-spot', code: generateLightingLabCode({ ...DEFAULT_LIGHTING_PARAMS, lightKind: 'spot', emissiveUnlit: false }) },
      { label: 'lab:camera-hud', code: generateCameraLabCode(DEFAULT_CAMERA_PARAMS) },
      { label: 'lab:camera-world', code: generateCameraLabCode({ ...DEFAULT_CAMERA_PARAMS, hudPinned: false, ySortEnabled: false }) },
      { label: 'mem:default', code: generateMemoryBudgetCode(DEFAULT_MEMORY_INPUT) },
      { label: 'mem:soa-unlimited', code: generateMemoryBudgetCode({ ...DEFAULT_MEMORY_INPUT, rectGpuFormat: 'xy_rgba8_soa', customUnlimited: true }) },
      ...MEMORY_PRESETS.map((preset) => ({
        label: `mem:preset-${preset.id}`,
        code: generateMemoryBudgetCode({ ...DEFAULT_MEMORY_INPUT, ...preset.config }),
      })),
      ...ERROR_DOCTOR_CASES.map((c) => ({ label: `doctor:${c.id}`, code: c.fixCode })),
      ...DEBUG_CHALLENGES.map((c) => ({ label: `debug:${c.id}`, code: c.fixedCode })),
    ];

    const generatedSnippets = buildExhaustiveDebugChallenges(catalog.functions)
      .filter((c) => !c.curated)
      .map((c) => ({ label: c.id, buggy: c.buggyCode, fixed: c.fixedCode }));

    const payload = JSON.stringify({ strictSnippets, generatedSnippets });
    const pyCheck = `
import ast, glob, json, pathlib, re, sys

def _largest(pat):
    ms = glob.glob(pat)
    return max(ms, key=lambda p: pathlib.Path(p).stat().st_size) if ms else None

exports_file = "public/assets/aistudio/_api_exports_a4c525ae.py"
if not pathlib.Path(exports_file).exists():
    exports_file = _largest("public/assets/aistudio/_api_exports_*.py")
exported = set(re.findall(r'["\\']([A-Za-z_][A-Za-z0-9_]*)["\\']', pathlib.Path(exports_file).read_text(encoding="utf-8")))

data = json.loads(sys.stdin.read())
errors = []
for item in data["strictSnippets"]:
    label = item["label"]
    code = item["code"]
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        errors.append(f"{label}: SyntaxError {e}")
        continue
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module == "PyBitEngine":
            for al in node.names:
                if al.name not in exported:
                    errors.append(f"{label}: unknown PyBitEngine import '{al.name}'")
                imported.add(al.asname or al.name)
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
            if node.id in exported and node.id not in imported:
                errors.append(f"{label}: uses PyBitEngine symbol '{node.id}' without importing it")

for item in data["generatedSnippets"]:
    for kind in ("buggy", "fixed"):
        try:
            ast.parse(item[kind])
        except SyntaxError as e:
            errors.append(f"{item['label']}[{kind}]: SyntaxError {e}")

if errors:
    print("\\n".join(errors[:30]), file=sys.stderr)
    sys.exit(1)
print(f"TEACHING_TOOLS_AST_OK:{len(data['strictSnippets'])}:{len(data['generatedSnippets'])}")
`;
    const out = execFileSync(PYTHON_BIN, ['-c', pyCheck], {
      input: payload,
      encoding: 'utf-8',
    });
    assert.match(out, /TEACHING_TOOLS_AST_OK/);
  });
});
