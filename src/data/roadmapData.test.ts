import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import catalogRaw from './pbeCatalog.json';
import { PbeCatalog } from '../types/catalog';
import { GOAL_WORKFLOWS } from './workflowsData';
import { TUTORIAL_LESSONS } from './tutorialLessons';
import {
  buildFullRoadmap,
  buildModuleRoadmap,
  classifyFunctionToStage,
  ROADMAP_STAGES,
} from './roadmapData';

const CATALOG = catalogRaw as PbeCatalog;
const WORKFLOW_IDS = new Set(GOAL_WORKFLOWS.map((w) => w.id));

describe('Percorso Passo-Passo (roadmapData) — 100% coverage & Easy -> Hard monotonicity', () => {
  it('assigns EVERY SINGLE ONE of the 1,280 catalog functions to exactly 1 stage (zero gaps, zero duplicates)', () => {
    const stages = buildFullRoadmap(CATALOG.functions);
    assert.equal(stages.length, ROADMAP_STAGES.length);

    const seenIds = new Set<string>();
    let totalCount = 0;

    for (const stage of stages) {
      assert.ok(stage.functions.length > 0, `Stage ${stage.id} must not be empty`);
      assert.ok(
        Number.isInteger(stage.relatedLessonIndex) &&
          stage.relatedLessonIndex >= 0 &&
          stage.relatedLessonIndex < TUTORIAL_LESSONS.length,
        `Stage ${stage.id} has invalid relatedLessonIndex ${stage.relatedLessonIndex}`
      );
      if (stage.relatedWorkflowId !== null) {
        assert.ok(
          WORKFLOW_IDS.has(stage.relatedWorkflowId),
          `Stage ${stage.id} references unknown workflow "${stage.relatedWorkflowId}"`
        );
      }
      for (const fn of stage.functions) {
        assert.ok(!seenIds.has(fn.id), `Duplicate function ${fn.id} found in stage ${stage.id}`);
        seenIds.add(fn.id);
        totalCount++;
      }
    }

    assert.equal(
      totalCount,
      CATALOG.functions.length,
      `Expected ${CATALOG.functions.length} functions across stages, got ${totalCount}`
    );
    assert.equal(seenIds.size, CATALOG.functions.length);
  });

  it('covers 100% of functions for EVERY SINGLE MODULE in buildModuleRoadmap with zero gaps', () => {
    let grandTotal = 0;

    for (const mod of CATALOG.modules) {
      const roadmap = buildModuleRoadmap(mod, CATALOG.functions);
      assert.equal(roadmap.totalFunctions, mod.counts.total, `Module ${mod.id} total mismatch`);
      assert.ok(roadmap.levels.length > 0, `Module ${mod.id} must have at least 1 difficulty level`);

      let prevLevel = 0;
      const seenInMod = new Set<string>();
      for (const bucket of roadmap.levels) {
        assert.ok(bucket.level > prevLevel, `Levels in ${mod.id} must be strictly ascending`);
        prevLevel = bucket.level;
        for (const fn of bucket.functions) {
          assert.equal(fn.module, mod.id);
          assert.ok(!seenInMod.has(fn.id), `Duplicate ${fn.id} in module ${mod.id}`);
          seenInMod.add(fn.id);
        }
      }

      assert.equal(seenInMod.size, mod.counts.total, `Module ${mod.id} level sum mismatch`);
      grandTotal += seenInMod.size;
    }

    assert.equal(grandTotal, CATALOG.functions.length);
  });

  it('classifies canonical functions into the exact right Easy -> Hard difficulty levels', () => {
    const byName = new Map(CATALOG.functions.map((f) => [f.name, f]));

    const expectLevel = (fnName: string, expected: 1 | 2 | 3 | 4) => {
      const fn = byName.get(fnName);
      assert.ok(fn, `Function ${fnName} not found in catalog`);
      const actual = classifyFunctionToStage(fn).level;
      assert.equal(
        actual,
        expected,
        `Expected ${fnName} to be Level ${expected}, got Level ${actual}`
      );
    };

    // Level 1: Base
    expectLevel('FWindow', 1);
    expectLevel('FWindowSetCursor', 1);
    expectLevel('FWindowGetCursor', 1);
    expectLevel('FDx12Init', 1);
    expectLevel('FDx12Loop', 1);
    expectLevel('FRect', 1);
    expectLevel('FText', 1);
    expectLevel('FSprite', 1);
    expectLevel('FLine', 1);

    // Level 2: Intermedio
    expectLevel('FNewKeyEvent', 2);
    expectLevel('FEventMousePos', 2);
    expectLevel('FNewRectMouseEnterEvent', 2);
    expectLevel('FEventWidgetHitTest', 2);
    expectLevel('FEventWidgetIsHovered', 2);
    expectLevel('FRectMoving', 2);
    expectLevel('FRectCollider', 2);
    expectLevel('FAudioInit', 2);
    expectLevel('FDx12CameraFollow', 2);
    expectLevel('FTextSpace', 2);
    expectLevel('FWorldIntersects', 2);

    // Level 3: Avanzato (2.5D, Luci, Ombre, Riflessi, Bloom, Orbite, Overlay)
    expectLevel('FTextMaterial', 3);
    expectLevel('FRectExtrude', 3);
    expectLevel('FDx12SetLighting', 3);
    expectLevel('FDx12SetShadows', 3);
    expectLevel('FDx12SetBloom', 3);
    expectLevel('FDx12SetYSort', 3);
    expectLevel('FWorldOrbit', 3);
    expectLevel('FWindowSetTransparentRects', 3);

    // Level 4: Esperto (BATCH, MAX, PBE_PACK, PBE_COMMON, Profiler)
    expectLevel('FRectBatch', 4);
    expectLevel('Rect', 4);
    expectLevel('WindowSetCursor', 4);
    expectLevel('EventWidgetIsHovered', 4);
    expectLevel('RectBatchRangeXYFast', 4);
    expectLevel('NewFloats', 4);
    expectLevel('PackGridXY', 4);
    expectLevel('FDx12ProfileNs', 4);
  });

  it('orders starter functions before advanced/helper functions inside Stage 01 & PBE_WINDOW', () => {
    const stages = buildFullRoadmap(CATALOG.functions);
    const stage1Names = stages[0].functions.map((f) => f.name);
    assert.equal(stage1Names[0], 'FWindow');
    assert.ok(stage1Names.indexOf('FDx12Init') < stage1Names.indexOf('FDx12Alive'));

    const rectMod = CATALOG.modules.find((m) => m.id === 'PBE_RECT')!;
    const rectRoadmap = buildModuleRoadmap(rectMod, CATALOG.functions);
    assert.equal(rectRoadmap.levels[0].functions[0].name, 'FRect');
  });
});
