import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import catalogJson from '../data/pbeCatalog.json';
import type { PbeCatalog } from '../types/catalog';
import {
  buildCodeDrillLevels,
  GUEST_FREE_DRILL_LIMIT,
  isExerciseUnlocked,
  splitPythonArguments,
  validateCodeDrillAnswer,
} from './codeDrillEngine';
import { sampleValueForParam } from './debugChallengeGenerator';

const catalog = catalogJson as unknown as PbeCatalog;

describe('12-Level Interactive Coding Drill Engine (Exhaustive across ALL 1,891 PyBitEngine APIs)', () => {
  it('partitions 100% of all 1,891 functions into 12 non-empty progressive levels with 0 duplicates and 0 omissions', () => {
    const levels = buildCodeDrillLevels(catalog.functions);
    assert.equal(levels.length, 12);

    const seenFnIds = new Set<string>();
    const seenExIds = new Set<string>();
    let totalCount = 0;

    for (const lvl of levels) {
      assert.ok(
        lvl.exercises.length > 0,
        `Level ${lvl.meta.level} (${lvl.meta.title}) must not be empty`
      );
      totalCount += lvl.exercises.length;
      for (const ex of lvl.exercises) {
        assert.ok(!seenFnIds.has(ex.fn.id), `Duplicate function in drill: ${ex.fn.id}`);
        assert.ok(!seenExIds.has(ex.id), `Duplicate exercise id: ${ex.id}`);
        seenFnIds.add(ex.fn.id);
        seenExIds.add(ex.id);
        const exactNameRegex = new RegExp(`\\b${ex.fn.name}\\b`);
        assert.equal(
          exactNameRegex.test(ex.promptIt),
          false,
          `Prompt leaked exact function name for ${ex.fn.name}: ${ex.promptIt}`
        );
      }
    }

    assert.equal(totalCount, catalog.functions.length);
    assert.equal(seenFnIds.size, 1891);
  });

  it('enforces guest preview limits (only first 5 exercises of Level 01 free without Google login)', () => {
    const levels = buildCodeDrillLevels(catalog.functions);
    assert.equal(levels[0].guestFreeCount, GUEST_FREE_DRILL_LIMIT);

    for (let i = 1; i < levels.length; i++) {
      assert.equal(
        levels[i].guestFreeCount,
        0,
        `Level ${levels[i].meta.level} should require Google login`
      );
    }

    const firstEx = levels[0].exercises[0];
    const sixthEx = levels[0].exercises[5];
    const level12Ex = levels[11].exercises[0];

    assert.equal(firstEx.fn.name, 'FWindow');
    assert.equal(isExerciseUnlocked(firstEx, false), true);
    assert.equal(isExerciseUnlocked(sixthEx, false), false);
    assert.equal(isExerciseUnlocked(level12Ex, false), false);

    assert.equal(isExerciseUnlocked(firstEx, true), true);
    assert.equal(isExerciseUnlocked(sixthEx, true), true);
    assert.equal(isExerciseUnlocked(level12Ex, true), true);
  });

  it('exhaustively tests EVERY validation case across ALL 1,420 APIs (valid, case, F-prefix, full-args, MAX kwargs, kw-only, missing req, too many, unknown kw, duplicate kw, pos-after-kw, RGB 255, empty, bad syntax)', () => {
    const levels = buildCodeDrillLevels(catalog.functions);
    let testedMaxKw = 0;
    let testedKwOnly = 0;
    let testedRgb = 0;
    let testedMissingReq = 0;
    let testedTooMany = 0;
    let testedUnknownKw = 0;
    let testedDupKw = 0;
    let testedPosAfterKw = 0;

    for (const lvl of levels) {
      for (const ex of lvl.exercises) {
        const fn = ex.fn;
        const cleanParams = fn.params.map((p) => ({ ...p, cleanName: p.name.replace(/^\*+/, '') }));
        const hasVarArgs = fn.params.some((p) => p.name.startsWith('*'));
        const reqParams = cleanParams.filter((p) => p.required && !p.name.startsWith('*'));
        const posParams = cleanParams.filter((p) => !p.keywordOnly && !p.name.startsWith('*'));
        const kwOnlyParams = cleanParams.filter((p) => p.keywordOnly && !p.name.startsWith('*'));

        // 1. Empty input fails in both modes
        assert.equal(validateCodeDrillAnswer('', fn, 'name').ok, false);
        assert.equal(validateCodeDrillAnswer('   ', fn, 'call').ok, false);

        // 2. Exact name passes & case-mismatch fails with CamelCase hint
        assert.equal(validateCodeDrillAnswer(fn.name, fn, 'name').ok, true);
        const lowerName = fn.name.toLowerCase();
        if (lowerName !== fn.name) {
          const caseRes = validateCodeDrillAnswer(lowerName, fn, 'name');
          assert.equal(caseRes.ok, false, `Lowercase ${lowerName} should fail for ${fn.name}`);
          assert.match(caseRes.feedback, /CamelCase/);
        }

        // 3. F-prefix swap fails with lane hint
        if (fn.name.startsWith('F') && fn.tier === 'NORMAL') {
          const noF = validateCodeDrillAnswer(fn.name.slice(1), fn, 'name');
          assert.equal(noF.ok, false);
          assert.match(noF.feedback, /MAX/);
        } else if (fn.tier === 'MAX') {
          const withF = validateCodeDrillAnswer(`F${fn.name}`, fn, 'name');
          assert.equal(withF.ok, false);
          assert.match(withF.feedback, /NORMAL|MAX/);
        }

        // 4. Generated minimal exampleCall passes (with or without assignment prefix)
        const resCall = validateCodeDrillAnswer(ex.exampleCall, fn, 'call');
        assert.equal(
          resCall.ok,
          true,
          `exampleCall failed for ${fn.name} (${ex.exampleCall}): ${resCall.feedback}`
        );
        assert.equal(
          validateCodeDrillAnswer(`res = ${ex.exampleCall};`, fn, 'call').ok,
          true,
          `assignment + semicolon failed for ${fn.name}`
        );

        // 5. Bare name without parens fails in call mode with matchedNameOnly=true
        const bareCall = validateCodeDrillAnswer(fn.name, fn, 'call');
        assert.equal(bareCall.ok, false);
        assert.equal(bareCall.matchedNameOnly, true);

        // 6. Unbalanced parens fail
        const badParen = validateCodeDrillAnswer(`${fn.name}((1, 2)`, fn, 'call');
        assert.equal(badParen.ok, false);

        // 7. Full call with ALL parameters (positional + keyword-only) passes
        const fullArgs = [
          ...posParams.map((p) => sampleValueForParam(p)),
          ...kwOnlyParams.map((p) => `${p.cleanName}=${sampleValueForParam(p)}`),
        ];
        const fullCallRes = validateCodeDrillAnswer(`${fn.name}(${fullArgs.join(', ')})`, fn, 'call');
        assert.equal(
          fullCallRes.ok,
          true,
          `Full call failed for ${fn.name}: ${fullCallRes.feedback}`
        );

        // 8. Missing required param fails
        if (reqParams.length >= 1) {
          testedMissingReq++;
          const tooFewPos = reqParams.slice(0, -1).map((p) =>
            p.keywordOnly ? `${p.cleanName}=${sampleValueForParam(p)}` : sampleValueForParam(p)
          );
          const missRes = validateCodeDrillAnswer(`${fn.name}(${tooFewPos.join(', ')})`, fn, 'call');
          assert.equal(missRes.ok, false, `Missing req arg should fail for ${fn.name}`);
          assert.match(missRes.feedback, /mancano/i);
        }

        // 9. Too many arguments fails (for non-varargs)
        if (!hasVarArgs) {
          testedTooMany++;
          const extraArgs = [...posParams.map((p) => sampleValueForParam(p)), ...kwOnlyParams.map((p) => sampleValueForParam(p)), '999'];
          const manyRes = validateCodeDrillAnswer(`${fn.name}(${extraArgs.join(', ')})`, fn, 'call');
          assert.equal(manyRes.ok, false, `Too many args should fail for ${fn.name}`);
        }

        // 10. MAX rejects keyword arguments on EVERY MAX function with >=1 param
        if (fn.tier === 'MAX' && cleanParams.length >= 1) {
          testedMaxKw++;
          const first = cleanParams[0];
          const maxKwRes = validateCodeDrillAnswer(
            `${fn.name}(${first.cleanName}=${sampleValueForParam(first)})`,
            fn,
            'call'
          );
          assert.equal(maxKwRes.ok, false, `MAX ${fn.name} must reject kwargs`);
          assert.match(maxKwRes.feedback, /MAX/);
        }

        // 11. NORMAL checks: keyword-only positional rejection, unknown kw, duplicate kw, pos-after-kw
        if (fn.tier === 'NORMAL') {
          if (kwOnlyParams.length >= 1 && !hasVarArgs) {
            testedKwOnly++;
            const badKwOnlyCall = `${fn.name}(${[
              ...posParams.map((p) => sampleValueForParam(p)),
              sampleValueForParam(kwOnlyParams[0]),
            ].join(', ')})`;
            const kwOnlyRes = validateCodeDrillAnswer(badKwOnlyCall, fn, 'call');
            assert.equal(
              kwOnlyRes.ok,
              false,
              `Passing kw-only param positionally must fail for ${fn.name}`
            );
            assert.match(kwOnlyRes.feedback, /keyword-only/i);
          }

          testedUnknownKw++;
          const unkRes = validateCodeDrillAnswer(`${fn.name}(__nonexistent_param__=1)`, fn, 'call');
          assert.equal(unkRes.ok, false, `Unknown kwarg must fail for ${fn.name}`);

          if (cleanParams.length >= 1 && !cleanParams[0].name.startsWith('*')) {
            testedDupKw++;
            const p0 = cleanParams[0];
            const dupRes = validateCodeDrillAnswer(
              `${fn.name}(${p0.cleanName}=${sampleValueForParam(p0)}, ${p0.cleanName}=${sampleValueForParam(p0)})`,
              fn,
              'call'
            );
            assert.equal(dupRes.ok, false, `Duplicate kwarg must fail for ${fn.name}`);
          }

          if (posParams.length >= 2) {
            testedPosAfterKw++;
            const posAfterKw = validateCodeDrillAnswer(
              `${fn.name}(${posParams[0].cleanName}=${sampleValueForParam(posParams[0])}, ${sampleValueForParam(posParams[1])})`,
              fn,
              'call'
            );
            assert.equal(posAfterKw.ok, false, `Positional after keyword must fail for ${fn.name}`);
          }
        }

        // 12. RGB 0..255 trap on EVERY function with float r/g/b positional params
        const colorIdx = posParams.findIndex(
          (p) =>
            (p.cleanName === 'r' || p.cleanName === 'g' || p.cleanName === 'b') &&
            (p.type.toLowerCase().includes('float') || p.type.toLowerCase().includes('c_float'))
        );
        if (colorIdx !== -1) {
          testedRgb++;
          const rgbArgs = posParams.map((p, idx) =>
            idx === colorIdx ? '255' : sampleValueForParam(p)
          );
          const rgbRes = validateCodeDrillAnswer(`${fn.name}(${rgbArgs.join(', ')})`, fn, 'call');
          assert.equal(rgbRes.ok, false, `RGB 255 trap should trigger for ${fn.name}`);
          assert.match(rgbRes.feedback, /0\.0\.\.1\.0/);
        }
      }
    }

    assert.ok(testedMaxKw >= 850, `Expected >=850 MAX kwarg tests, got ${testedMaxKw}`);
    assert.ok(testedKwOnly >= 3, `Expected >=3 keyword-only APIs, got ${testedKwOnly}`);
    assert.ok(testedRgb >= 25, `Expected >=25 RGB 255 tests, got ${testedRgb}`);
    assert.ok(testedMissingReq >= 1700);
    assert.ok(testedTooMany >= 1800);
    assert.ok(testedUnknownKw >= 900);
    assert.ok(testedDupKw >= 850);
    assert.ok(testedPosAfterKw >= 650);
  });

  it('parses nested tuples/lists cleanly and validates new Cursor, Widget Mouse, and keyword-only APIs', () => {
    const split = splitPythonArguments('1, [(0.0, (0.1, 0.8, 1.0, 1.0)), (1.0, (1.0, 0.2, 0.6, 1.0))]');
    assert.equal(split.ok, true);
    assert.equal(split.parts.length, 2);

    const setCursor = catalog.functions.find((f) => f.name === 'FWindowSetCursor')!;
    assert.equal(validateCodeDrillAnswer('FWindowSetCursor(win, PBE_CURSOR_HAND)', setCursor, 'call').ok, true);

    const rectEnter = catalog.functions.find((f) => f.name === 'FNewRectMouseEnterEvent')!;
    assert.equal(validateCodeDrillAnswer('FNewRectMouseEnterEvent(1, on_enter)', rectEnter, 'call').ok, true);
    assert.equal(validateCodeDrillAnswer('FNewRectMouseEnterEvent(1, on_enter, extra)', rectEnter, 'call').ok, false);

    const rectMouse = catalog.functions.find((f) => f.name === 'FNewRectMouseEvent')!;
    assert.equal(
      validateCodeDrillAnswer('FNewRectMouseEvent(1, MOUSE_CLICKED, MOUSE_LEFT, on_click)', rectMouse, 'call').ok,
      true
    );

    const fline = catalog.functions.find((f) => f.name === 'FLine')!;
    assert.equal(
      validateCodeDrillAnswer('FLine(1, [(0, 0), (100, 100)], 2.0, (1.0, 1.0, 1.0, 1.0), 0, cap=PBE_LINE_CAP_ROUND)', fline, 'call').ok,
      true
    );
    assert.equal(
      validateCodeDrillAnswer('FLine(1, [(0, 0), (100, 100)], 2.0, (1.0, 1.0, 1.0, 1.0), 0, PBE_LINE_CAP_ROUND)', fline, 'call').ok,
      false
    );
  });
});
