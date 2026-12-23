import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import catalogJson from './pbeCatalog.json';
import {
  getFunctionDependencyChain,
  GOAL_WORKFLOWS,
  searchWorkflows,
} from './workflowsData';
import type { PbeCatalog } from '../types/catalog';

const catalog = catalogJson as unknown as PbeCatalog;
const catalogFunctionNames = new Set(catalog.functions.map((f) => f.name));
const workflowIds = new Set(GOAL_WORKFLOWS.map((w) => w.id));

describe('Goal Workflows & Universal Function Dependency Chains', () => {
  it('defines 20 complete cross-module workflows whose referenced step APIs all exist in pbeCatalog.json', () => {
    assert.equal(GOAL_WORKFLOWS.length, 20);

    for (const wf of GOAL_WORKFLOWS) {
      assert.ok(wf.steps.length >= 3, `${wf.id} must have at least 3 ordered steps`);
      assert.ok(wf.troubleshooting.length >= 1, `${wf.id} must include troubleshooting items`);
      assert.ok(wf.code.includes('FDx12Loop'), `${wf.id} must be a complete runnable example`);

      for (const step of wf.steps) {
        assert.ok(step.apis.length >= 1, `${wf.id} step ${step.order} must reference at least 1 API`);
        for (const api of step.apis) {
          assert.ok(
            catalogFunctionNames.has(api),
            `Workflow ${wf.id} step ${step.order} references unknown API: ${api}`
          );
        }
      }
    }
  });

  it('ranks student Italian intent queries accurately (illuminare un testo, ombre, hud, collisioni, acqua, serpente)', () => {
    assert.equal(searchWorkflows('illuminare un testo')[0]?.id, 'text-lighting');
    assert.equal(searchWorkflows('luce su testo neon')[0]?.id, 'text-lighting');
    assert.equal(searchWorkflows('ombre morbide')[0]?.id, 'shadows-scene');
    assert.equal(searchWorkflows('hud fisso camera')[0]?.id, 'camera-hud-mouse');
    assert.equal(searchWorkflows('collisioni wasd')[0]?.id, 'wasd-collisions');
    assert.equal(searchWorkflows('riflessi acqua')[0]?.id, 'water-reflections');
    assert.equal(searchWorkflows('serpente orbite')[0]?.id, 'orbits-chains');
    assert.equal(searchWorkflows('10000 particelle batch')[0]?.id, 'particles-batch-max');
    assert.equal(searchWorkflows('finestra trasparente overlay')[0]?.id, 'desktop-overlay');
  });

  it('generates valid, catalog-verified dependency chains for ALL 1,891 PyBitEngine functions', () => {
    assert.equal(catalog.functions.length, 1891);

    for (const fn of catalog.functions) {
      const chain = getFunctionDependencyChain(fn);
      assert.ok(chain.whyNeeded.length > 20, `${fn.name} must have clear whyNeeded explanation`);
      assert.ok(
        chain.ifNothingHappens.length >= 1,
        `${fn.name} must include at least 1 troubleshooting check`
      );
      assert.ok(
        chain.relatedWorkflowIds.length >= 1,
        `${fn.name} must link to at least 1 related workflow`
      );

      for (const wfId of chain.relatedWorkflowIds) {
        assert.ok(workflowIds.has(wfId), `${fn.name} references unknown workflow ID: ${wfId}`);
      }

      for (const ref of [...chain.beforeApis, ...chain.afterApis]) {
        assert.notEqual(ref.name, fn.name, `${fn.name} should not list itself as a dependency`);
        assert.ok(
          catalogFunctionNames.has(ref.name),
          `${fn.name} dependency chain references unknown API: ${ref.name}`
        );
      }
    }
  });

  it('gives FTextMaterial the exact lighting chain (FDx12SetLighting + FDx12PointLight + FText + FTextSpace)', () => {
    const fn = catalog.functions.find((f) => f.name === 'FTextMaterial');
    assert.ok(fn, 'FTextMaterial must exist');
    const chain = getFunctionDependencyChain(fn);
    const beforeNames = chain.beforeApis.map((r) => r.name);
    const afterNames = chain.afterApis.map((r) => r.name);

    assert.ok(beforeNames.includes('FDx12SetLighting'));
    assert.ok(beforeNames.includes('FDx12PointLight'));
    assert.ok(beforeNames.includes('FText'));
    assert.ok(afterNames.includes('FTextSpace'));
    assert.ok(afterNames.includes('FDx12Loop'));
    assert.equal(chain.relatedWorkflowIds[0], 'text-lighting');
  });

  it('provides tailored dependency chains for new Cursor and Widget Mouse APIs', () => {
    const setCur = catalog.functions.find((f) => f.name === 'FWindowSetCursor')!;
    const curChain = getFunctionDependencyChain(setCur);
    assert.ok(curChain.beforeApis.some((r) => r.name === 'FWindow'));
    assert.ok(curChain.afterApis.some((r) => r.name === 'FWindowResetCursor'));
    assert.ok(curChain.whyNeeded.includes('PBE_CURSOR_ARROW'));

    const rectEnter = catalog.functions.find((f) => f.name === 'FNewRectMouseEnterEvent')!;
    const enterChain = getFunctionDependencyChain(rectEnter);
    assert.ok(enterChain.beforeApis.some((r) => r.name === 'FRect'));
    assert.ok(enterChain.afterApis.some((r) => r.name === 'FWindowSetCursor'));
    assert.ok(enterChain.afterApis.some((r) => r.name === 'FEventWidgetIsHovered'));
  });
});
