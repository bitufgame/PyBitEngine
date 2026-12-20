import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildAppHash, parseAppHash } from './urlHash.ts';

const VALID_MODS = new Set(['PBE_WINDOW', 'PBE_DX12', 'PBE_RECT']);
const VALID_FNS = new Set(['PBE_WINDOW.FWindow', 'PBE_DX12.FDx12SetBloom']);

describe('URL hash deep-link codec (buildAppHash / parseAppHash)', () => {
  it('round-trips function detail, filtered module, guides, tutorial, and license routes', () => {
    const fnHash = buildAppHash({
      view: 'modules',
      moduleId: 'PBE_WINDOW',
      functionId: 'PBE_WINDOW.FWindow',
    });
    assert.equal(fnHash, '#fn/PBE_WINDOW/FWindow');
    assert.deepEqual(parseAppHash(fnHash, VALID_MODS, VALID_FNS, 14), {
      view: 'modules',
      moduleId: 'PBE_WINDOW',
      lane: 'all',
      dimension: 'all',
      functionId: 'PBE_WINDOW.FWindow',
    });

    const modHash = buildAppHash({
      view: 'modules',
      moduleId: 'PBE_DX12',
      lane: 'max',
      dimension: '2.5d',
      functionId: null,
    });
    assert.equal(modHash, '#modules/PBE_DX12?lane=max&dim=2.5d');
    assert.deepEqual(parseAppHash(modHash, VALID_MODS, VALID_FNS, 14), {
      view: 'modules',
      moduleId: 'PBE_DX12',
      lane: 'max',
      dimension: '2.5d',
      functionId: null,
    });

    assert.equal(buildAppHash({ view: 'guides', guideChapter: 'glossary' }), '#guides/glossary');
    assert.deepEqual(parseAppHash('#guides/glossary', VALID_MODS, VALID_FNS, 14), {
      view: 'guides',
      guideChapter: 'glossary',
      workflowId: undefined,
      gameProjectId: undefined,
    });

    assert.equal(
      buildAppHash({ view: 'guides', guideChapter: 'workflows', workflowId: 'text-lighting' }),
      '#guides/workflows/text-lighting'
    );
    assert.deepEqual(parseAppHash('#guides/workflows/text-lighting', VALID_MODS, VALID_FNS, 14), {
      view: 'guides',
      guideChapter: 'workflows',
      workflowId: 'text-lighting',
      gameProjectId: undefined,
    });

    assert.equal(
      buildAppHash({ view: 'guides', guideChapter: 'games', gameProjectId: 'game-medium-labyrinth' }),
      '#guides/games/game-medium-labyrinth'
    );
    assert.deepEqual(parseAppHash('#guides/games/game-medium-labyrinth', VALID_MODS, VALID_FNS, 14), {
      view: 'guides',
      guideChapter: 'games',
      workflowId: undefined,
      gameProjectId: 'game-medium-labyrinth',
    });
    assert.deepEqual(parseAppHash('#guides/first-game', VALID_MODS, VALID_FNS, 14), {
      view: 'guides',
      guideChapter: 'games',
      workflowId: undefined,
      gameProjectId: undefined,
    });

    assert.equal(buildAppHash({ view: 'tutorial', lessonIndex: 5 }), '#tutorial/5');
    assert.deepEqual(parseAppHash('#tutorial/5', VALID_MODS, VALID_FNS, 14), {
      view: 'tutorial',
      lessonIndex: 5,
    });

    assert.equal(buildAppHash({ view: 'roadmap', roadmapModuleId: null }), '#percorso');
    assert.deepEqual(parseAppHash('#percorso', VALID_MODS, VALID_FNS, 14), {
      view: 'roadmap',
      roadmapModuleId: null,
    });

    assert.equal(
      buildAppHash({ view: 'roadmap', roadmapModuleId: 'PBE_RECT' }),
      '#percorso/PBE_RECT'
    );
    assert.deepEqual(parseAppHash('#percorso/PBE_RECT', VALID_MODS, VALID_FNS, 14), {
      view: 'roadmap',
      roadmapModuleId: 'PBE_RECT',
    });

    assert.equal(buildAppHash({ view: 'license' }), '#license');
    assert.deepEqual(parseAppHash('#license', VALID_MODS, VALID_FNS, 14), { view: 'license' });

    assert.equal(buildAppHash({ view: 'perks' }), '#palestra');
    assert.deepEqual(parseAppHash('#plus', VALID_MODS, VALID_FNS, 14), { view: 'perks' });
    assert.deepEqual(parseAppHash('#palestra', VALID_MODS, VALID_FNS, 14), { view: 'perks' });
  });

  it('safely falls back on unknown, out-of-range, or malformed hashes without throwing', () => {
    assert.deepEqual(parseAppHash('', VALID_MODS, VALID_FNS, 14), { view: 'home' });
    assert.deepEqual(parseAppHash('#unknown/foo', VALID_MODS, VALID_FNS, 14), { view: 'home' });
    assert.deepEqual(parseAppHash('#tutorial/999', VALID_MODS, VALID_FNS, 14), {
      view: 'tutorial',
      lessonIndex: 13,
    });
    assert.deepEqual(parseAppHash('#guides/nonexistent', VALID_MODS, VALID_FNS, 14), {
      view: 'guides',
      guideChapter: 'games',
      workflowId: undefined,
      gameProjectId: undefined,
    });
    assert.deepEqual(parseAppHash('#fn/PBE_WINDOW/DoesNotExist', VALID_MODS, VALID_FNS, 14), {
      view: 'modules',
      moduleId: 'PBE_WINDOW',
      lane: 'all',
      dimension: 'all',
      functionId: null,
    });
  });
});
