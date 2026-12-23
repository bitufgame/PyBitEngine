import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import catalog from '../data/pbeCatalog.json';
import * as tutorialMod from '../data/tutorialLessons';
import * as guidesMod from '../data/guidesData';
import * as gamesMod from '../data/gameProjectsData';
import * as workflowsMod from '../data/workflowsData';
import * as debugMod from '../data/debugChallengesData';
import * as plusMod from '../data/plusContentData';
import * as roadmapMod from '../data/roadmapData';
import {
  ERROR_DOCTOR_CASES,
  generateCameraLabCode,
  generateExtrudeLabCode,
  generateLightingLabCode,
} from './engineLabCode';
import { DEFAULT_MEMORY_INPUT, MEMORY_PRESETS, generateMemoryBudgetCode } from './memoryBudgetMath';
import {
  STARTER_PRESETS,
  createStarterConfigForPreset,
  generateStarterScript,
} from './starterGenerator';
import {
  API_DECISION_COMPARISONS,
  buildFamilyDecisionComparisons,
  buildFlashcardDeck,
} from './learningToolsEngine';
import type { PbeFunction } from '../types/catalog';

const ALL_FUNCTIONS = catalog.functions as PbeFunction[];

function collectMultilineCodeStrings(
  obj: unknown,
  currentPath: string,
  out: Array<{ src: string; code: string }>
): void {
  if (!obj) return;
  if (typeof obj === 'string') {
    if (
      obj.includes('\n') &&
      (obj.includes('PyBitEngine') || /\bF[A-Z][A-Za-z0-9_]*\(/.test(obj)) &&
      !/buggy|broken|wrong|errato/i.test(currentPath)
    ) {
      out.push({ src: currentPath, code: obj });
    }
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectMultilineCodeStrings(item, `${currentPath}[${idx}]`, out));
    return;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      collectMultilineCodeStrings(v, `${currentPath}.${k}`, out);
    }
  }
}

describe('Documentation Signature & Real Library Parity Audit', () => {
  it('verifies EVERY Python snippet across Tutorial, Guides, Games, Workflows, Labs, Error Doctor, Memory Budget, Debug Challenges, Starter & Studio matches real PBE_*.py signatures', () => {
    const snippets: Array<{ src: string; code: string }> = [];

    collectMultilineCodeStrings(tutorialMod, 'tutorial', snippets);
    collectMultilineCodeStrings(guidesMod, 'guides', snippets);
    collectMultilineCodeStrings(gamesMod, 'games', snippets);
    collectMultilineCodeStrings(workflowsMod, 'workflows', snippets);
    collectMultilineCodeStrings(debugMod, 'debug', snippets);
    collectMultilineCodeStrings(plusMod, 'plus', snippets);
    collectMultilineCodeStrings(roadmapMod, 'roadmap', snippets);
    collectMultilineCodeStrings(ERROR_DOCTOR_CASES, 'errorDoctor', snippets);

    snippets.push({
      src: 'engineLab:extrude',
      code: generateExtrudeLabCode({
        height: 36,
        leanX: 8,
        rotation: 12,
        radius: 10,
        shadeFront: 0.62,
        shadeSide: 0.45,
        bevel: 0.35,
      }),
    });
    snippets.push({
      src: 'engineLab:lighting',
      code: generateLightingLabCode({
        lightX: 260,
        lightY: 150,
        radius: 140,
        falloff: 1.6,
        intensity: 1.4,
        ambient: 0.16,
        softness: 4,
        shadowsEnabled: true,
        emissiveUnlit: true,
        lightKind: 'spot',
        spotAngleDeg: 35,
        spotInnerDeg: 18,
        spotOuterDeg: 40,
      }),
    });
    snippets.push({
      src: 'engineLab:camera',
      code: generateCameraLabCode({
        camX: 120,
        camY: 80,
        zoom: 1.1,
        rotation: 5,
        hudPinned: true,
        ySortEnabled: true,
      }),
    });

    for (const preset of MEMORY_PRESETS) {
      snippets.push({
        src: `memoryBudget:${preset.id}`,
        code: generateMemoryBudgetCode({ ...DEFAULT_MEMORY_INPUT, ...preset.config }),
      });
    }

    for (const preset of STARTER_PRESETS) {
      snippets.push({
        src: `starter:${preset.id}`,
        code: generateStarterScript(createStarterConfigForPreset(preset.id)).code,
      });
    }

    for (const fc of buildFlashcardDeck(ALL_FUNCTIONS, {
      mode: 'essential',
      module: 'all',
      level: 'all',
    })) {
      snippets.push({ src: `flashcard:${fc.id}`, code: fc.miniCode });
    }

    for (const cmp of [
      ...API_DECISION_COMPARISONS,
      ...buildFamilyDecisionComparisons(ALL_FUNCTIONS),
    ]) {
      for (const opt of cmp.options) {
        snippets.push({ src: `compare:${cmp.id}:${opt.api}`, code: opt.example });
      }
    }

    assert.ok(snippets.length >= 350, `Expected >= 350 snippets, got ${snippets.length}`);

    const pyAuditScript = `
import ast, json, sys

LATEST_PY = {
    'PBE_AUDIO':    'public/assets/aistudio/PBE_AUDIO_3d95f417.py',
    'PBE_COMMON':   'public/assets/aistudio/PBE_COMMON_79c733e7.py',
    'PBE_DX12':     'public/assets/aistudio/PBE_DX12_da4b232e.py',
    'PBE_EVENT':    'public/assets/aistudio/PBE_EVENT_20889827.py',
    'PBE_LINE':     'public/assets/aistudio/PBE_LINE_42552a56.py',
    'PBE_MEDIA':    'public/assets/aistudio/PBE_MEDIA_773c82a2.py',
    'PBE_PACK':     'public/assets/aistudio/PBE_PACK_96cc9f42.py',
    'PBE_PARTICLE': 'public/assets/aistudio/PBE_PARTICLE_091a706d.py',
    'PBE_RECT':     'public/assets/aistudio/PBE_RECT_9f53d710.py',
    'PBE_SPRITE':   'public/assets/aistudio/PBE_SPRITE_efa8f423.py',
    'PBE_TEXT':     'public/assets/aistudio/PBE_TEXT_200e6e8b.py',
    'PBE_WINDOW':   'public/assets/aistudio/PBE_WINDOW_bf19fee3.py',
    'PBE_WORLD':    'public/assets/aistudio/PBE_WORLD_e8a5fe74.py',
}

with open('public/assets/aistudio/_api_exports_a4c525ae.py', 'r', encoding='utf-8') as f:
    ns = {}
    exec(f.read(), ns)
EXPORTS = next(v for v in ns.values() if isinstance(v, dict) and len(v) > 500)

real_sigs = {}
def add_py_def(node):
    a = node.args
    posonly = [x.arg for x in a.posonlyargs]
    pos = [x.arg for x in a.args]
    all_pos = posonly + pos
    ndef = len(a.defaults)
    kwonly = [x.arg for x in a.kwonlyargs]
    kw_req = [x.arg for x, d in zip(a.kwonlyargs, a.kw_defaults) if d is None]
    real_sigs[node.name] = {
        'kind': 'py',
        'posonly': posonly,
        'all_pos': all_pos,
        'min_pos': len(all_pos) - ndef,
        'max_pos': None if a.vararg else len(all_pos),
        'kw_req': kw_req,
        'has_varkw': a.kwarg is not None,
        'valid_kw': set(pos + kwonly),
    }

for mod, p in LATEST_PY.items():
    tree = ast.parse(open(p, encoding='utf-8').read())
    for node in tree.body:
        if isinstance(node, ast.If):
            for sub in node.body:
                if isinstance(sub, ast.FunctionDef) and not sub.name.startswith('_') and sub.name not in real_sigs:
                    add_py_def(sub)
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and not node.name.startswith('_'):
            add_py_def(node)

catalog = json.load(open('src/data/pbeCatalog.json', encoding='utf-8'))
for fn in catalog['functions']:
    if fn['name'] not in real_sigs:
        params = fn.get('params', [])
        is_c = fn['lane'] in ('max', 'max-batch')
        req = [p for p in params if not p.get('defaultValue') and not p.get('optional')]
        real_sigs[fn['name']] = {
            'kind': 'c' if is_c else 'py',
            'posonly': [p['name'] for p in params] if is_c else [],
            'all_pos': [p['name'] for p in params],
            'min_pos': len(req),
            'max_pos': len(params),
            'kw_req': [],
            'has_varkw': False,
            'valid_kw': set() if is_c else {p['name'] for p in params},
        }

def validate_call(fn_name, call_node):
    rs = real_sigs.get(fn_name)
    if not rs:
        return None
    if any(isinstance(a, ast.Starred) for a in call_node.args) or any(kw.arg is None for kw in call_node.keywords):
        return None
    n_pos = len(call_node.args)
    kw_names = [kw.arg for kw in call_node.keywords]
    if rs['kind'] == 'c':
        if kw_names:
            return f"{fn_name} C MAX positional-only, got kwargs {kw_names}"
        if n_pos < rs['min_pos'] or n_pos > rs['max_pos']:
            return f"{fn_name} expects {rs['min_pos']} args, got {n_pos}"
        return None
    if rs['max_pos'] is not None and n_pos > rs['max_pos']:
        return f"{fn_name} expects at most {rs['max_pos']} pos args, got {n_pos}"
    bound = set(rs['all_pos'][:n_pos])
    for kw in kw_names:
        if kw in bound:
            return f"{fn_name} duplicate arg {kw}"
        if kw not in rs['valid_kw'] and not rs['has_varkw']:
            return f"{fn_name} unexpected kwarg {kw}"
        bound.add(kw)
    missing = [p for p in rs['all_pos'][:rs['min_pos']] if p not in bound]
    if missing:
        return f"{fn_name} missing required arg(s) {missing}"
    missing_kw = [p for p in rs['kw_req'] if p not in bound]
    if missing_kw:
        return f"{fn_name} missing kw-only arg(s) {missing_kw}"
    return None

snippets = json.loads(sys.stdin.read())
errors = []
for s in snippets:
    try:
        tree = ast.parse(s['code'])
    except SyntaxError as e:
        errors.append(f"[{s['src']}] SyntaxError: {e}")
        continue
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module and node.module.startswith('PyBitEngine'):
            for alias in node.names:
                if alias.name != '*' and alias.name not in EXPORTS:
                    errors.append(f"[{s['src']}] Unknown PyBitEngine import: {alias.name}")
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            err = validate_call(node.func.id, node)
            if err:
                errors.append(f"[{s['src']}] {err}")

if errors:
    print("\\n".join(errors))
    sys.exit(1)
print(f"OK:{len(snippets)}")
`;

    const run = spawnSync('python3', ['-c', pyAuditScript], {
      input: JSON.stringify(snippets),
      encoding: 'utf-8',
      maxBuffer: 16 * 1024 * 1024,
    });
    const out = (run.stdout || '').trim();
    const errOut = (run.stderr || '').trim();
    assert.equal(
      run.status,
      0,
      `Signature audit failed (exit ${run.status}):\n${out}\n${errOut}`
    );
    assert.ok(out.startsWith('OK:'), `Unexpected output:\n${out}`);
  });

  it('guarantees zero regression of known documentation signature bugs across all src/ files', () => {
    const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'FDx12Loop with 2 args (must take only dx)', regex: /\bF?Dx12Loop\s*\([^)]*,/ },
      { label: 'FDx12Alive with argument (must take 0 args)', regex: /\bF?Dx12Alive\s*\(\s*dx\s*\)/ },
      {
        label: 'FDx12LastError with argument (must take 0 args)',
        regex: /\bF?Dx12LastError\s*\(\s*dx\s*\)/,
      },
      {
        label: 'FRectWindowCollider with only 2 args (must take id, win, cb)',
        regex: /\bFRectWindowCollider\s*\(\s*[A-Za-z0-9_]+\s*,\s*[A-Za-z0-9_]+\s*\)/,
      },
      {
        label: 'FText with tuple RGBA instead of separate r, g, b, a floats',
        regex: /\bFText\s*\([^)]*\(\s*1\s*,\s*1\s*,\s*1\s*,\s*1\s*\)/,
      },
    ];

    const violations: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
          !entry.name.endsWith('.test.ts')
        ) {
          const text = fs.readFileSync(full, 'utf-8');
          const lines = text.split('\n');
          lines.forEach((line, idx) => {
            for (const rule of forbiddenPatterns) {
              if (rule.regex.test(line)) {
                violations.push(`${full}:${idx + 1} [${rule.label}] ${line.trim()}`);
              }
            }
          });
        }
      }
    };

    walk(path.resolve('src'));
    assert.deepEqual(violations, [], `Found documentation signature regressions:\n${violations.join('\n')}`);
  });
});
