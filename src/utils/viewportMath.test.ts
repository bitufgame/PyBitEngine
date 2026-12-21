import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeResponsiveViewport, MONITOR_PRESETS } from './viewportMath.ts';

describe('Multi-PC responsive viewport math (pbe_dx12.c CameraRecompute)', () => {
  it('computes exact 1:1 scale on reference 1280x720 display across all strategies', () => {
    for (const strategy of ['fit', 'fixed-height', 'pixel-perfect'] as const) {
      const m = computeResponsiveViewport(1280, 720, strategy, 1280, 720);
      assert.equal(m.zoom, 1);
      assert.equal(m.visibleWorldWidth, 1280);
      assert.equal(m.visibleWorldHeight, 720);
      assert.equal(m.extraWorldLeftRight, 0);
      assert.equal(m.extraWorldTopBottom, 0);
      assert.equal(m.hudScale, 1);
      assert.equal(m.cameraCenterX, 640);
      assert.equal(m.cameraCenterY, 360);
    }
  });

  it('scales cleanly to 4K 3840x2160 (3x zoom) without distorting aspect ratio', () => {
    const m = computeResponsiveViewport(3840, 2160, 'fit', 1280, 720);
    assert.equal(m.zoom, 3);
    assert.equal(m.visibleWorldWidth, 1280);
    assert.equal(m.visibleWorldHeight, 720);
    assert.equal(m.hudScale, 3);
    assert.equal(m.hudFontPx, 78);
    assert.equal(m.hudMarginPx, 72);
    assert.equal(m.offsetX, 0);
    assert.equal(m.offsetY, 0);
  });

  it('expands horizontal world view cleanly on 21:9 ultrawide monitors in fixed-height mode', () => {
    const m = computeResponsiveViewport(2560, 1080, 'fixed-height', 1280, 720);
    assert.equal(m.zoom, 1.5);
    assert.equal(m.visibleWorldHeight, 720);
    assert.equal(m.visibleWorldWidth, 1707);
    assert.ok(m.extraWorldLeftRight > 200, 'Ultrawide must reveal extra horizontal world area, not stretch');
    assert.equal(m.extraWorldTopBottom, 0);
    assert.equal(m.hudMarginPx, 36);
  });

  it('reveals extra vertical world margin on 4:3 displays in fit mode so nothing gets cropped horizontally', () => {
    const m = computeResponsiveViewport(1024, 768, 'fit', 1280, 720);
    assert.equal(m.zoom, 0.8);
    assert.equal(m.visibleWorldWidth, 1280);
    assert.equal(m.visibleWorldHeight, 960);
    assert.equal(m.extraWorldLeftRight, 0);
    assert.equal(m.extraWorldTopBottom, 120);
  });

  it('uses integer zoom >= 1 in pixel-perfect mode on high-res monitors', () => {
    const m1080 = computeResponsiveViewport(1920, 1080, 'pixel-perfect', 640, 360);
    assert.equal(m1080.zoom, 3);
    assert.equal(m1080.visibleWorldWidth, 640);
    assert.equal(m1080.visibleWorldHeight, 360);

    const m1440 = computeResponsiveViewport(2560, 1440, 'pixel-perfect', 1280, 720);
    assert.equal(m1440.zoom, 2);
  });

  it('validates all built-in MONITOR_PRESETS return finite positive viewport metrics', () => {
    assert.ok(MONITOR_PRESETS.length >= 6);
    for (const preset of MONITOR_PRESETS) {
      const m = computeResponsiveViewport(preset.width, preset.height, 'fit');
      assert.ok(Number.isFinite(m.zoom) && m.zoom > 0);
      assert.ok(m.visibleWorldWidth >= 1280);
      assert.ok(m.visibleWorldHeight >= 720);
    }
  });
});
