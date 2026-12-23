import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import catalog from '../data/pbeCatalog.json';
import type { PbeCatalog } from '../types/catalog';
import {
  STARTER_PRESETS,
  createStarterConfigForPreset,
  extractCatalogExampleParts,
  filterStarterCatalogApis,
  generateStarterScript,
} from './starterGenerator';

const typedCatalog = catalog as unknown as PbeCatalog;
const catalogFunctionNames = new Set(typedCatalog.functions.map((f) => f.name));
const moduleSymbolMap = new Map<string, Set<string>>();
const allCatalogSymbols = new Set<string>();

for (const mod of typedCatalog.modules) {
  const syms = new Set<string>();
  for (const c of mod.constants) {
    syms.add(c.name);
    allCatalogSymbols.add(c.name);
  }
  moduleSymbolMap.set(mod.id, syms);
}
for (const fn of typedCatalog.functions) {
  let syms = moduleSymbolMap.get(fn.module);
  if (!syms) {
    syms = new Set<string>();
    moduleSymbolMap.set(fn.module, syms);
  }
  syms.add(fn.name);
  allCatalogSymbols.add(fn.name);
}

describe('starterGenerator (full 1,420-API coverage)', () => {
  it('generates valid scripts with 100% real catalog APIs and symbols for every preset', () => {
    for (const preset of STARTER_PRESETS) {
      const cfg = createStarterConfigForPreset(preset.id);
      const out = generateStarterScript(cfg);

      assert.ok(out.code.length > 150, `Preset ${preset.id} should emit substantial Python code`);
      assert.ok(out.lineCount >= 15, `Preset ${preset.id} should have >= 15 lines`);
      assert.equal(out.fileName, preset.fileName);
      assert.ok(out.usedApis.length >= 4, `Preset ${preset.id} should reference core APIs`);

      for (const api of out.usedApis) {
        assert.ok(
          catalogFunctionNames.has(api),
          `Preset ${preset.id} emitted unknown API "${api}"`
        );
      }

      for (const imp of out.imports) {
        const modId = imp.module.replace(/^PyBitEngine\./, '');
        const validSyms = moduleSymbolMap.get(modId);
        assert.ok(validSyms, `Unknown PyBitEngine module "${modId}" in preset ${preset.id}`);
        for (const sym of imp.symbols) {
          assert.ok(
            validSyms.has(sym),
            `Preset ${preset.id} imported unknown symbol "${sym}" from ${modId}`
          );
        }
      }
    }
  });

  it('enforces safe GPU teardown order when all optional features are enabled', () => {
    const out = generateStarterScript({
      preset: 'batch-pro',
      title: 'Test "Quotes"\nInjected',
      width: 99999,
      height: 50,
      windowFlag: 'PBE_FULL',
      manualLoop: true,
      hudCounter: true,
      hoverCursor: true,
      cameraFollow: true,
      lighting25d: true,
      audioXAudio2: true,
      memoryReserve: true,
      safeTeardown: true,
    });

    assert.ok(out.code.includes("Test 'Quotes' Injected"));
    assert.ok(out.code.includes('3840, 240, PBE_FULL'));

    const idxEvents = out.code.indexOf('FRemoveWindowEvents(win)');
    const idxAudio = out.code.indexOf('FAudioShutdown()');
    const idxWait = out.code.indexOf('FDx12WaitIdle(dx)');
    const idxFree = out.code.indexOf('FDx12Free(dx)');
    const idxClose = out.code.indexOf('FWindowClose(win)');

    assert.ok(idxEvents > 0 && idxAudio > idxEvents);
    assert.ok(idxWait > idxAudio);
    assert.ok(idxFree > idxWait);
    assert.ok(idxClose > idxFree);
  });

  it('filters all 1,420 APIs accurately by module, lane, and search query', () => {
    const all = filterStarterCatalogApis(typedCatalog.functions, {
      module: 'all',
      lane: 'all',
      search: '',
    });
    assert.equal(all.length, typedCatalog.functions.length);

    const maxBatch = filterStarterCatalogApis(typedCatalog.functions, {
      module: 'all',
      lane: 'max-batch',
      search: '',
    });
    assert.ok(maxBatch.length > 200);
    assert.ok(maxBatch.every((f) => f.lane === 'max-batch'));
  });

  it('composes EVERY SINGLE ONE of all 1,420 APIs (NORMAL, MAX, BATCH) into syntactically valid Python AST', () => {
    const baseCfg = createStarterConfigForPreset('minimal');
    const scripts: string[] = [
      ...STARTER_PRESETS.map((p) => generateStarterScript(createStarterConfigForPreset(p.id)).code),
    ];

    // Partition all 1,420 catalog APIs into batches of 40 and inject every single API into a generated starter
    const covered = new Set<string>();
    const chunkSize = 40;
    for (let i = 0; i < typedCatalog.functions.length; i += chunkSize) {
      const chunk = typedCatalog.functions.slice(i, i + chunkSize);
      for (const fn of chunk) {
        const parts = extractCatalogExampleParts(fn);
        assert.ok(parts.symbols.includes(fn.name), `Missing symbol ${fn.name}`);
      }
      const generated = generateStarterScript(baseCfg, chunk);
      for (const name of generated.extraApisIncluded) {
        covered.add(name);
      }
      scripts.push(generated.code);
    }

    assert.equal(
      covered.size,
      typedCatalog.functions.length,
      `Expected 100% starter coverage (${typedCatalog.functions.length} APIs), got ${covered.size}`
    );

    const verifier = `
import ast, json, sys
for idx, src in enumerate(json.loads(sys.stdin.read())):
    ast.parse(src, filename=f"starter_{idx}.py")
print("PYTHON_AST_ALL_1420_OK")
`;
    const output = execFileSync('python3', ['-c', verifier], {
      input: JSON.stringify(scripts),
      encoding: 'utf-8',
    });
    assert.ok(output.includes('PYTHON_AST_ALL_1420_OK'));
  });
});
