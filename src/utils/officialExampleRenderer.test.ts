import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OFFICIAL_EXAMPLES } from '../data/officialExamplesData';
import {
  CAPTURED_OFFICIAL_SCENES,
  EXAMPLE_PREVIEW_CONFIGS,
} from './officialExampleRenderer';

describe('Official Examples Code-Faithful Captured Scenes & Preview Configs', () => {
  it('defines complete interactive preview configs backed by real captured Python scenes for all 20 examples', () => {
    assert.equal(OFFICIAL_EXAMPLES.length, 20);
    for (const ex of OFFICIAL_EXAMPLES) {
      const cfg = EXAMPLE_PREVIEW_CONFIGS[ex.id];
      assert.ok(cfg, `Missing preview config for ${ex.id}`);
      assert.equal(cfg.id, ex.id);
      assert.ok(cfg.signatureTime > 0, `${ex.id} needs positive signatureTime`);
      assert.ok(cfg.modes.length >= 2, `${ex.id} needs at least 2 interactive preview modes`);
      assert.ok(
        cfg.modes.some((m) => m.id === cfg.defaultMode),
        `${ex.id} defaultMode (${cfg.defaultMode}) must exist in modes`,
      );

      const bundle = CAPTURED_OFFICIAL_SCENES[ex.id];
      assert.ok(bundle, `Missing captured Python scene bundle for ${ex.id}`);

      for (const m of cfg.modes) {
        const snap = bundle.modes[m.id];
        assert.ok(snap, `${ex.id} mode "${m.id}" missing from capturedOfficialScenes.json`);
        assert.ok(snap.win.w >= 800 && snap.win.h >= 600, `${ex.id} invalid window size`);
        const totalEntities =
          snap.rects.length + snap.texts.length + snap.sprites.length + snap.lines.length;
        assert.ok(totalEntities > 0, `${ex.id} mode "${m.id}" has zero captured entities`);
      }
    }
  });

  it('matches exact Python script parameters (clear colors, entity counts, procedural textures, cutouts)', () => {
    assert.equal(CAPTURED_OFFICIAL_SCENES['nuove-funzioni-rect'].modes.default.rects.length, 4);
    assert.deepEqual(CAPTURED_OFFICIAL_SCENES['point-light'].modes.default.bg, [0.42, 0.44, 0.5, 1]);
    assert.deepEqual(CAPTURED_OFFICIAL_SCENES['materiali-lit-unlit'].modes.lit.bg, [0.42, 0.44, 0.5, 1]);
    assert.ok(Object.keys(CAPTURED_OFFICIAL_SCENES['vignette-gpu'].textures).length >= 1);
    assert.ok(CAPTURED_OFFICIAL_SCENES['esplosione-desktop'].modes.breach.trects.length >= 50);
    assert.equal(Object.keys(CAPTURED_OFFICIAL_SCENES['presentazione-pbe'].modes).length, 5);
    assert.ok(CAPTURED_OFFICIAL_SCENES['snake-2-5d'].modes.play.rects.length >= 200);
    assert.ok(CAPTURED_OFFICIAL_SCENES['linee-dx12'].modes.hero_a.lines.length >= 6);

    // Verify esplosione-desktop breach has impact projectile centered at (820,400) & rim embers outside the cutout
    const breach = CAPTURED_OFFICIAL_SCENES['esplosione-desktop'].modes.breach;
    const proj = breach.rects.find((r) => r[0] === 800);
    const rim0 = breach.rects.find((r) => r[0] === 2200);
    assert.ok(proj && proj[1] === 795 && proj[2] === 391, 'PROJECTILE 800 must sit at crater center');
    assert.ok(rim0 && rim0[1] >= 1120, 'Fiery rim ember 2200 must expand fully outside the desktop cutout');
    assert.equal(CAPTURED_OFFICIAL_SCENES['esplosione-desktop'].modes.dark.lt.r, 1);

    // Verify shadows & global planar reflections are captured accurately
    assert.equal(CAPTURED_OFFICIAL_SCENES['ombre-riflessi'].modes.all.shd.blockers.length, 4);
    assert.equal(CAPTURED_OFFICIAL_SCENES['snake-2-5d'].modes.play.ref.global?.enabled, 1);
    assert.ok(
      CAPTURED_OFFICIAL_SCENES['snake-2-5d'].modes.play.shd.blockers.some((b) => b.type === 'poly' && (b.v?.length ?? 0) === 8),
    );
  });
});
