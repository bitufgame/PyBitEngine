import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PbeCatalog, ORDERED_LANES } from '../types/catalog.ts';
import {
  bucketFunctionsByLaneAndGroup,
  findPairedFunction,
  searchFunctions,
  tokenizePythonLine,
} from './catalogSearch.ts';

const catalogPath = path.resolve(process.cwd(), 'src/data/pbeCatalog.json');
const catalog: PbeCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
const PYTHON_BIN = process.platform === 'win32' ? 'python' : 'python3';

describe('PyBitEngine API catalog completeness and integrity', () => {
  it('covers all 13 modules, all 1,891 official exported functions, and all 596 unique constants', () => {
    assert.equal(catalog.modules.length, 13);
    assert.equal(catalog.functions.length, 1891);
    assert.equal(catalog.stats.totalFunctions, 1891);
    assert.equal(catalog.stats.totalConstants, 596);

    const expectedModules = [
      'PBE_WINDOW',
      'PBE_DX12',
      'PBE_RECT',
      'PBE_TEXT',
      'PBE_SPRITE',
      'PBE_LINE',
      'PBE_MEDIA',
      'PBE_PARTICLE',
      'PBE_AUDIO',
      'PBE_EVENT',
      'PBE_WORLD',
      'PBE_PACK',
      'PBE_COMMON',
    ];
    assert.deepEqual(
      catalog.modules.map((m) => m.id),
      expectedModules
    );
    for (const m of catalog.modules) {
      assert.ok(m.summary.length > 10, `Missing summary for ${m.id}`);
      assert.ok(Array.isArray(m.constants), `Missing constants array for ${m.id}`);
    }
  });

  it('provides non-empty description, wrapper note, params, and dual minimal+full examples for EVERY function', () => {
    for (const fn of catalog.functions) {
      assert.ok(fn.name.length > 0, `Missing name in ${fn.id}`);
      assert.ok(ORDERED_LANES.includes(fn.lane), `Invalid lane ${fn.lane} in ${fn.id}`);
      assert.ok(fn.signature.length > 0, `Missing signature in ${fn.id}`);
      assert.ok(fn.description.length > 8, `Missing description in ${fn.id}`);
      assert.ok(fn.wrapperNote.length > 10, `Missing wrapperNote in ${fn.id}`);
      assert.ok(fn.returnDescription.length > 5, `Missing returnDescription in ${fn.id}`);
      assert.ok(fn.minimalExample.includes(fn.name), `minimalExample must call ${fn.name}`);
      assert.ok(fn.fullExample.includes(fn.name), `fullExample must call ${fn.name}`);

      for (const p of fn.params) {
        assert.ok(p.name.length > 0, `Empty param name in ${fn.id}`);
        assert.ok(p.type.length > 0, `Empty param type in ${fn.id}`);
        assert.ok(p.description.length > 5, `Empty param description in ${fn.id}.${p.name}`);
      }
    }
  });

  it('accurately documents default values on NORMAL wrappers vs mandatory positional C ABI on MAX pointers', () => {
    const fWindow = catalog.functions.find((f) => f.name === 'FWindow');
    assert.ok(fWindow);
    assert.equal(fWindow.lane, 'normal');
    const flagsParam = fWindow.params.find((p) => p.name === 'flags');
    assert.ok(flagsParam);
    assert.equal(flagsParam.required, false);
    assert.equal(flagsParam.defaultValue, 'PBE_WINDOWED');

    const maxWindow = catalog.functions.find((f) => f.name === 'Window');
    assert.ok(maxWindow);
    assert.equal(maxWindow.lane, 'max');
    assert.ok(maxWindow.params.every((p) => p.required && p.defaultValue === null));

    const fAudioOneShot = catalog.functions.find((f) => f.name === 'FAudioPlayOneShot');
    assert.ok(fAudioOneShot);
    assert.equal(fAudioOneShot.params.find((p) => p.name === 'volume')?.defaultValue, '1.0');
    assert.equal(fAudioOneShot.params.find((p) => p.name === 'pan')?.defaultValue, '0.0');

    const fPackGrid = catalog.functions.find((f) => f.name === 'FPackGrid');
    assert.ok(fPackGrid);
    assert.ok(fPackGrid.fullExample.includes('32.0'), 'FPackGrid dx must use numeric step, not DX12 context');
  });

  it('links paired NORMAL wrappers and MAX DLL pointers bidirectionally', () => {
    const fRect = catalog.functions.find((f) => f.name === 'FRect');
    assert.ok(fRect);
    const maxRect = findPairedFunction(fRect, catalog.functions);
    assert.ok(maxRect);
    assert.equal(maxRect.name, 'Rect');
    assert.equal(findPairedFunction(maxRect, catalog.functions)?.name, 'FRect');
  });
});

describe('Semantic search, lane bucketing, and Python tokenizer', () => {
  it('ranks batch rect functions highly for Italian intent "tanti rettangoli"', () => {
    const res = searchFunctions(catalog.functions, { query: 'tanti rettangoli', limit: 15 });
    assert.ok(res.length > 0);
    assert.ok(res.slice(0, 10).some((f) => f.isBatch && f.module === 'PBE_RECT'));
  });

  it('finds exact function matches first and respects lane/module filters', () => {
    const exact = searchFunctions(catalog.functions, { query: 'FDx12SpotLight', limit: 5 });
    assert.equal(exact[0]?.name, 'FDx12SpotLight');

    const onlyMax = searchFunctions(catalog.functions, {
      query: 'Rect',
      moduleId: 'PBE_RECT',
      lane: 'max-batch',
    });
    assert.ok(onlyMax.length > 0);
    assert.ok(onlyMax.every((f) => f.module === 'PBE_RECT' && f.lane === 'max-batch'));
  });

  it('buckets module functions in strict NORMAL -> NORMAL·BATCH -> MAX -> MAX·BATCH order', () => {
    const rectFns = catalog.functions.filter((f) => f.module === 'PBE_RECT');
    const buckets = bucketFunctionsByLaneAndGroup(rectFns, 'all');
    assert.deepEqual(
      buckets.map((b) => b.lane),
      ['normal', 'normal-batch', 'max', 'max-batch']
    );
  });

  it('tokenizes Python lines safely with comments, strings, keywords, constants, and calls', () => {
    const tokens = tokenizePythonLine('res = FWindow(None, "Demo", PBE_WINDOWED)  # finestra');
    assert.ok(tokens.some((t) => t.kind === 'call' && t.text === 'FWindow'));
    assert.ok(tokens.some((t) => t.kind === 'keyword' && t.text === 'None'));
    assert.ok(tokens.some((t) => t.kind === 'string' && t.text === '"Demo"'));
    assert.ok(tokens.some((t) => t.kind === 'constant' && t.text === 'PBE_WINDOWED'));
    assert.ok(tokens.some((t) => t.kind === 'comment' && t.text.includes('# finestra')));
  });

  it('enforces C-source-verified accuracy across signatures, units, ranges, and constant descriptions', async () => {
    const { tokenizeCLine } = await import('./catalogSearch.ts');

    // Bloom exact C params: radius & soft_knee, and HDR luminance threshold description
    const bloom = catalog.functions.find((f) => f.name === 'Dx12SetBloom');
    assert.ok(bloom);
    assert.deepEqual(
      bloom.params.map((p) => p.name),
      ['dx', 'enabled', 'threshold', 'intensity', 'radius', 'soft_knee']
    );
    assert.ok(bloom.cSignature?.includes('float radius, float soft_knee'));
    assert.ok(
      bloom.params.find((p) => p.name === 'threshold')?.description.toLowerCase().includes('luminanza'),
      'Bloom threshold must describe HDR luminance, not alpha'
    );

    // ShadowBlockerLineAttach uses threshold (1..255), NOT boolean enabled
    const blockerLine = catalog.functions.find((f) => f.name === 'Dx12ShadowBlockerLineAttach');
    assert.ok(blockerLine);
    assert.deepEqual(
      blockerLine.params.map((p) => p.name),
      ['dx', 'id', 'target_id', 'threshold']
    );

    // PlanarReflectionRect has 12 params without plane_y
    const reflRect = catalog.functions.find((f) => f.name === 'Dx12PlanarReflectionRect');
    assert.ok(reflRect);
    assert.equal(reflRect.params.length, 12);
    assert.ok(!reflRect.params.some((p) => p.name === 'plane_y'));

    // WorldOrbit uses radians/sec
    const orbit = catalog.functions.find((f) => f.name === 'FWorldOrbit');
    assert.ok(orbit);
    assert.ok(orbit.fullExample.includes('1.57'));
    assert.ok(orbit.validationRules.some((r) => r.toLowerCase().includes('radianti')));

    // TextCounter example uses '{}' placeholder
    const counter = catalog.functions.find((f) => f.name === 'FTextCounter');
    assert.ok(counter);
    assert.ok(counter.fullExample.includes('{}'));

    // Every function has bespoke description (no generic fallback), C native behavior, validation rules, and error codes
    for (const fn of catalog.functions) {
      assert.ok(!fn.description.includes("Esegue l'operazione"), `Generic fallback description on ${fn.id}`);
      assert.ok(fn.nativeBehavior.length > 10, `Missing nativeBehavior for ${fn.id}`);
      assert.ok(fn.validationRules.length > 0, `Missing validationRules for ${fn.id}`);
      assert.ok(fn.errorCodes.length > 0, `Missing errorCodes for ${fn.id}`);
    }
    for (const m of catalog.modules) {
      assert.ok(m.architectureNotes.length > 0, `Missing architectureNotes for ${m.id}`);
      for (const c of m.constants) {
        assert.ok(c.group.length > 0, `Missing group for constant ${c.name}`);
        assert.ok(c.description.length > 5, `Missing description for constant ${c.name}`);
      }
    }

    // C prototype tokenizer highlights C types and function names cleanly
    const cTokens = tokenizeCLine('int Dx12SetBloom(DX *d, float radius, float soft_knee)');
    assert.ok(cTokens.some((t) => t.kind === 'keyword' && t.text === 'int'));
    assert.ok(cTokens.some((t) => t.kind === 'keyword' && t.text === 'float'));
    assert.ok(cTokens.some((t) => t.kind === 'call' && t.text === 'Dx12SetBloom'));
  });

  it('separates 2D, 2.5D and Core functions cleanly and attaches tips, warnings, and limits to all 1,280 functions', () => {
    const validDimensions = new Set(['2d', '2.5d', 'core']);
    let count2d = 0;
    let count25d = 0;
    let countCore = 0;

    for (const fn of catalog.functions) {
      assert.ok(validDimensions.has(fn.dimension), `Invalid dimension ${fn.dimension} on ${fn.id}`);
      assert.ok(Array.isArray(fn.tips) && fn.tips.length > 0, `Missing tips on ${fn.id}`);
      assert.ok(Array.isArray(fn.warnings) && fn.warnings.length > 0, `Missing warnings on ${fn.id}`);
      assert.ok(Array.isArray(fn.limits) && fn.limits.length > 0, `Missing limits on ${fn.id}`);
      if (fn.dimension === '2d') count2d++;
      if (fn.dimension === '2.5d') count25d++;
      if (fn.dimension === 'core') countCore++;
    }

    assert.equal(count2d, catalog.stats.dim2d);
    assert.equal(count25d, catalog.stats.dim25d);
    assert.equal(countCore, catalog.stats.dimCore);
    assert.equal(count2d + count25d + countCore, 1891);

    // Representative 2.5D vs 2D vs Core checks
    assert.equal(catalog.functions.find((f) => f.name === 'FRectExtrude')?.dimension, '2.5d');
    assert.equal(catalog.functions.find((f) => f.name === 'FDx12PointLight')?.dimension, '2.5d');
    assert.equal(catalog.functions.find((f) => f.name === 'FDx12SetYSort')?.dimension, '2.5d');
    assert.equal(catalog.functions.find((f) => f.name === 'FRect')?.dimension, '2d');
    assert.equal(catalog.functions.find((f) => f.name === 'FWindow')?.dimension, 'core');

    // Search respects dimension filter
    const only25d = searchFunctions(catalog.functions, {
      query: 'estrusione 2.5D',
      dimension: '2.5d',
      limit: 20,
    });
    assert.ok(only25d.length > 0);
    assert.ok(only25d.every((f) => f.dimension === '2.5d'));
    assert.ok(only25d.slice(0, 10).some((f) => f.name.includes('Extrude')));
  });

  it('explains technical constraints and C error codes in plain Italian alongside exact facts', () => {
    const fWindow = catalog.functions.find((f) => f.name === 'FWindow');
    const fRect = catalog.functions.find((f) => f.name === 'FRect');
    assert.ok(fWindow && fRect);
    const rulesJoined = fWindow.validationRules.join(' ');
    const errorsJoined = fWindow.errorCodes.join(' ');
    const rectErrorsJoined = fRect.errorCodes.join(' ');

    // Exact technical facts still present
    assert.ok(rulesJoined.includes('HWND'));
    assert.ok(rulesJoined.includes('PBE_CLIENTSIZE'));
    assert.ok(errorsJoined.includes('HWND'));
    assert.ok(errorsJoined.includes('NULL'));
    assert.ok(rectErrorsJoined.includes('PBE_OK'));

    // Plain-Italian beginner explanations added alongside them
    assert.ok(rulesJoined.toLowerCase().includes('spazio interno'));
    assert.ok(rulesJoined.toLowerCase().includes('numero identificativo'));
    assert.ok(fWindow.validationRules.every((r) => r.length > 40));
    assert.ok(fWindow.errorCodes.every((e) => e.length > 40));
  });

  it('has zero generic parameter descriptions, zero unnamed param_N placeholders, and exact LineBatch/PBE_EVENT ABIs', () => {
    for (const fn of catalog.functions) {
      for (const p of fn.params) {
        assert.ok(
          !p.name.startsWith('param_'),
          `Unnamed placeholder parameter ${p.name} on ${fn.id}`
        );
        assert.ok(
          !p.description.includes("passato all'operazione"),
          `Generic fallback parameter description on ${fn.id}.${p.name}`
        );
      }
    }

    const lineBatch = catalog.functions.find((f) => f.name === 'LineBatch');
    assert.ok(lineBatch);
    assert.deepEqual(
      lineBatch.params.map((p) => p.name),
      ['ids', 'count', 'segments', 'n_coords', 'widths', 'n_widths', 'colors', 'n_colors', 'zs', 'n_zs']
    );

    const mouseMove = catalog.functions.find((f) => f.name === 'FNewMouseMoveEvent');
    assert.ok(mouseMove);
    assert.equal(mouseMove.pairedSymbol, 'EventMouseMoveAdd');
    assert.ok(mouseMove.cSignature && mouseMove.cSignature.includes('EventMouseMoveAdd'));
  });

  it('enforces all C contracts verified from pbe_vignette.inc, pbe_light.inc, pbe_rect_batch.inc, pbe_sprite_batch.inc, pbe_text_batch.inc, and pbe_collide.inc', () => {
    // 1. Dx12SetVignette & FDx12SetVignette exact params (radius, softness — NO roundness) and VignetteValid bounds
    const dv = catalog.functions.find((f) => f.name === 'Dx12SetVignette');
    const fv = catalog.functions.find((f) => f.name === 'FDx12SetVignette');
    assert.ok(dv && fv);
    assert.deepEqual(
      dv.params.map((p) => p.name),
      ['dx', 'enabled', 'intensity', 'radius', 'softness', 'r', 'g', 'b']
    );
    assert.ok(!JSON.stringify(dv).includes('roundness'), 'Dx12SetVignette must never mention hallucinated roundness');
    assert.ok(fv.limits.join(' ').includes('[0.0, 1.0]'), 'FDx12SetVignette must document intensity in [0.0, 1.0]');
    assert.ok(!fv.limits.join(' ').includes('[0.0, 2.0]'), 'VignetteValid has no 2.0 upper cap on radius');
    assert.ok(!fv.fullExample.includes('intensity=1.4'), 'FDx12SetVignette example must use valid intensity <= 1.0');

    // 2. Dx12PackRectFrameXYC uses offset_x/offset_y, NOT w/h
    const dpf = catalog.functions.find((f) => f.name === 'Dx12PackRectFrameXYC');
    assert.ok(dpf);
    assert.deepEqual(
      dpf.params.map((p) => p.name),
      ['dx', 'first_id', 'count', 'base_x', 'base_y', 'palette', 'palette_count', 'offset_x', 'offset_y']
    );

    // 3. SpotLight inner_deg/outer_deg are FULL opening angles in (0, 360], never semi-angles <= 180
    const catalogRaw = JSON.stringify(catalog.functions);
    assert.ok(!catalogRaw.includes('outer_deg <= 180'), 'SpotLight must allow outer_deg up to 360, not 180');
    assert.ok(!/semi-angol/i.test(catalogRaw), 'SpotLight must document full cone angles, never semi-angles');
    const spotCone = catalog.functions.find((f) => f.name === 'FDx12SpotLightCone');
    assert.ok(spotCone && spotCone.warnings.some((w) => w.includes('PBE_ERR_INVALID_ARG')));

    // 4. Light creation functions are create-only (PBE_ERR_DUPLICATE_ID, atomic batch rollback), never "Crea o aggiorna"
    for (const name of [
      'FDx12PointLight',
      'Dx12PointLight',
      'FDx12SpotLight',
      'Dx12SpotLight',
      'FDx12PointLightBatch',
      'Dx12PointLightBatch',
      'FDx12SpotLightBatch',
      'Dx12SpotLightBatch',
    ]) {
      const fn = catalog.functions.find((f) => f.name === name);
      assert.ok(fn, `Missing ${name}`);
      assert.ok(!fn.description.startsWith('Crea o aggiorna'), `${name} is create-only, must not say Crea o aggiorna`);
      assert.ok(fn.warnings.some((w) => w.includes('PBE_ERR_DUPLICATE_ID')), `${name} must document PBE_ERR_DUPLICATE_ID`);
    }

    // 5. Borrow* warning accurately states engine borrows caller ctypes buffers, and non-Rect modules never leak PBE_RECT_PALETTE_MAX or FPackRectData
    assert.ok(
      !catalogRaw.includes('Non conservare i puntatori ottenuti da `Borrow*`'),
      'Backwards Borrow* pointer warning must be completely removed'
    );
    for (const fn of catalog.functions) {
      const fnJson = JSON.stringify(fn);
      if (fn.module !== 'PBE_RECT') {
        assert.ok(
          !fnJson.includes('PBE_RECT_PALETTE_MAX'),
          `Non-Rect function ${fn.id} must not leak PBE_RECT_PALETTE_MAX`
        );
      }
      if (fn.module !== 'PBE_RECT' && fn.module !== 'PBE_PACK') {
        for (const p of fn.params) {
          assert.ok(
            !p.description.includes('FPackRectData'),
            `Non-Rect param ${fn.id}.${p.name} must not leak FPackRectData`
          );
        }
      }
    }

    // 6. SpriteImageBatch normal map size match & TextBatch bulk caching notes present
    const imgBatch = catalog.functions.find((f) => f.name === 'FSpriteImageBatch');
    assert.ok(imgBatch && imgBatch.warnings.some((w) => w.includes('normal map')));
    const txtBatch = catalog.functions.find((f) => f.name === 'FTextBatch');
    assert.ok(txtBatch && txtBatch.tips.some((t) => t.includes('TextBatchBulk')));
  });

  it('achieves 100% export parity with _api_exports_a4c525ae.py (2,487 symbols), covers PBE_PARTICLE and all v2 APIs, and parses all 3,782 Python examples cleanly', () => {
    // Verify 0 duplicate functions and 0 duplicate constants across all 13 modules
    const fnNames = new Set<string>();
    for (const fn of catalog.functions) {
      assert.ok(!fnNames.has(fn.name), `Duplicate function in catalog: ${fn.name}`);
      fnNames.add(fn.name);
    }
    const constNames = new Set<string>();
    for (const m of catalog.modules) {
      for (const c of m.constants) {
        assert.ok(!constNames.has(c.name), `Duplicate constant across modules: ${c.name} in ${m.id}`);
        constNames.add(c.name);
      }
    }
    assert.equal(fnNames.size, 1891);
    assert.equal(constNames.size, 596);

    // Verify all 8 new PBE_WINDOW Cursor APIs and all 22 PBE_CURSOR_* constants
    const newCursorFns = [
      'FWindowSetCursor',
      'FWindowSetCursorFile',
      'FWindowResetCursor',
      'FWindowGetCursor',
      'WindowSetCursor',
      'WindowSetCursorFile',
      'WindowResetCursor',
      'WindowGetCursor',
    ];
    for (const name of newCursorFns) {
      const fn = catalog.functions.find((f) => f.name === name);
      assert.ok(fn, `Missing new cursor API: ${name}`);
      assert.equal(fn.module, 'PBE_WINDOW');
      assert.equal(fn.group, 'Cursore del Mouse');
    }
    const winMod = catalog.modules.find((m) => m.id === 'PBE_WINDOW')!;
    const cursorConsts = winMod.constants.filter((c) => c.name.startsWith('PBE_CURSOR_'));
    assert.equal(cursorConsts.length, 22);

    // Verify all 6 new PBE_EVENT Mouse/Widget polling APIs + 30 typed widget mouse shortcuts + PBE_WIDGET_MEDIA
    const newEventPolling = [
      'FEventMousePos',
      'FEventWidgetHitTest',
      'FEventWidgetIsHovered',
      'EventMousePos',
      'EventWidgetHitTest',
      'EventWidgetIsHovered',
    ];
    for (const name of newEventPolling) {
      const fn = catalog.functions.find((f) => f.name === name);
      assert.ok(fn, `Missing new event polling API: ${name}`);
      assert.equal(fn.module, 'PBE_EVENT');
    }
    const widgetSpecs: ReadonlyArray<[string, string]> = [
      ['Rect', 'rect_id'],
      ['Text', 'text_id'],
      ['Sprite', 'sprite_id'],
      ['MediaGif', 'gif_id'],
      ['Line', 'line_id'],
    ];
    const widgetSuffixes = [
      'MouseEvent',
      'MouseMoveEvent',
      'MouseWheelEvent',
      'MouseHWheelEvent',
      'MouseEnterEvent',
      'MouseLeaveEvent',
    ];
    for (const [pref, idParam] of widgetSpecs) {
      for (const suf of widgetSuffixes) {
        const name = `FNew${pref}${suf}`;
        const fn = catalog.functions.find((f) => f.name === name);
        assert.ok(fn, `Missing typed widget mouse shortcut: ${name}`);
        assert.equal(fn.module, 'PBE_EVENT');
        const expectedParams =
          suf === 'MouseEvent' ? [idParam, 'event', 'button', 'callback'] : [idParam, 'callback'];
        assert.deepEqual(
          fn.params.map((p) => p.name),
          expectedParams,
          `${name} params must match PBE_EVENT.py`
        );
      }
    }
    const evMod = catalog.modules.find((m) => m.id === 'PBE_EVENT')!;
    assert.ok(evMod.constants.some((c) => c.name === 'PBE_WIDGET_MEDIA'));

    // Verify updated FLineHitTestBatch(ids, x, y = None) signature
    const lineHitBatch = catalog.functions.find((f) => f.name === 'FLineHitTestBatch');
    assert.ok(lineHitBatch);
    assert.deepEqual(
      lineHitBatch.params.map((p) => p.name),
      ['ids', 'x', 'y']
    );
    assert.equal(lineHitBatch.params[2].required, false);
    assert.equal(lineHitBatch.params[2].defaultValue, 'None');

    // Verify 100% export parity against _api_exports_a4c525ae.py & Python AST validity of ALL 3,782 examples
    const pyCheck = `
import ast, json, pathlib, sys
exports_ns = {}
exec(pathlib.Path("public/assets/aistudio/_api_exports_a4c525ae.py").read_text(encoding="utf-8"), exports_ns)
cat = json.loads(pathlib.Path("src/data/pbeCatalog.json").read_text(encoding="utf-8"))
ignored = {m["id"] for m in cat["modules"]} | {"annotations"}
real_exports = {k for k in exports_ns["EXPORTS"] if k not in ignored}
doc_symbols = {f["name"] for f in cat["functions"]}
for m in cat["modules"]:
    for c in m["constants"]:
        doc_symbols.add(c["name"])
missing = sorted(real_exports - doc_symbols)
extra = sorted(doc_symbols - real_exports)
assert not missing, f"Missing exports in catalog: {missing[:10]}"
assert not extra, f"Extra non-exported symbols in catalog: {extra[:10]}"
for f in cat["functions"]:
    ast.parse(f["minimalExample"])
    ast.parse(f["fullExample"])
print(f"PARITY_AND_AST_OK:{len(real_exports)}:{len(cat['functions']) * 2}")
`;
    const out = execFileSync(PYTHON_BIN, ['-c', pyCheck], { encoding: 'utf-8' });
    assert.match(out, /PARITY_AND_AST_OK:2487:3782/);
  });
});



