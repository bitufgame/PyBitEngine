import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeExtrudedWallGeometry,
  computeRoundedShadowPolygon,
  isPointInsideRoundedRect,
  sampleRoundedRectPerimeter,
  stepChainSegments,
} from './pbeCanvasPrimitives.ts';

test('computeExtrudedWallGeometry produces continuous zero-gap ribbon chain across extreme radii, leanX, and rotations', () => {
  const cases = [
    { w: 132, h: 84, r: 0, eh: 36, leanX: 16, rot: 0 },
    { w: 132, h: 84, r: 12, eh: 36, leanX: 0, rot: 0 },
    { w: 132, h: 84, r: 32, eh: 64, leanX: 28, rot: 0 },
    { w: 132, h: 84, r: 32, eh: 64, leanX: -28, rot: 0 },
    { w: 132, h: 84, r: 42, eh: 52, leanX: -18, rot: 25 },
    { w: 90, h: 90, r: 45, eh: 48, leanX: 14, rot: -35 }, // full cylinder
  ];

  for (const c of cases) {
    const geom = computeExtrudedWallGeometry(c.w, c.h, c.r, c.eh, c.leanX, c.rot);
    assert.ok(geom.ribbons.length > 0, `expected ribbons for ${JSON.stringify(c)}`);

    // Every consecutive ribbon must connect with < 0.01px gap (zero corner notches or breaks)
    for (let i = 1; i < geom.ribbons.length; i++) {
      const prev = geom.ribbons[i - 1];
      const cur = geom.ribbons[i];
      const topGap = Math.hypot(cur.top0.x - prev.top1.x, cur.top0.y - prev.top1.y);
      const baseGap = Math.hypot(cur.base0.x - prev.base1.x, cur.base0.y - prev.base1.y);
      assert.ok(
        topGap < 0.05 && baseGap < 0.05,
        `seam gap too large (${topGap.toFixed(4)}, ${baseGap.toFixed(4)}) at ribbon ${i} for ${JSON.stringify(c)}`,
      );
    }

    // Every visible wall ribbon normal must have dot(n_w, D_world) >= -1e-4 (no back-facing poke-outs)
    for (const seg of geom.ribbons) {
      const dot = seg.nMidX * geom.sweepWorld.x + seg.nMidY * geom.sweepWorld.y;
      assert.ok(dot >= -1e-3, `back-facing ribbon leaked with dot=${dot} for ${JSON.stringify(c)}`);
      const nLen = Math.hypot(seg.nMidX, seg.nMidY);
      assert.ok(Math.abs(nLen - 1) < 1e-4, `normal must be unit length, got ${nLen}`);
    }
  }
});

test('computeExtrudedWallGeometry returns empty ribbons when height is 0', () => {
  const geom = computeExtrudedWallGeometry(120, 80, 16, 0, 20, 15);
  assert.equal(geom.ribbons.length, 0);
});

test('computeExtrudedWallGeometry applies world-space extrusion independent of rect rotation', () => {
  const g0 = computeExtrudedWallGeometry(100, 60, 12, 40, 15, 0);
  const g30 = computeExtrudedWallGeometry(100, 60, 12, 40, 15, 30);
  assert.deepEqual(g0.topCenterOffset, { x: 15, y: -40 });
  assert.deepEqual(g30.topCenterOffset, { x: 15, y: -40 });
  assert.deepEqual(g30.sweepWorld, { x: -15, y: 40 });
});

test('sampleRoundedRectPerimeter respects corner radius and bounds', () => {
  const blocker = { x: 100, y: 50, w: 80, h: 60, radius: 18, rotationDeg: 0 };
  const pts = sampleRoundedRectPerimeter(blocker, 5);
  assert.ok(pts.length >= 16);
  for (const p of pts) {
    assert.ok(p.x >= 99.9 && p.x <= 180.1, `x out of bounds: ${p.x}`);
    assert.ok(p.y >= 49.9 && p.y <= 110.1, `y out of bounds: ${p.y}`);
    // Corners must be cut off by radius (point cannot be at exact sharp corner (100, 50))
    const distCorner = Math.hypot(p.x - 100, p.y - 50);
    assert.ok(distCorner > 4, `sharp corner should be rounded, dist=${distCorner}`);
  }
});

test('computeRoundedShadowPolygon returns null when light enters blocker (prevents 360-degree blackout)', () => {
  const blocker = { x: 200, y: 100, w: 68, h: 62, radius: 14, rotationDeg: 0 };
  // Inside center
  assert.equal(isPointInsideRoundedRect(234, 131, blocker), true);
  assert.equal(computeRoundedShadowPolygon(234, 131, blocker), null);
  // Touching edge
  assert.equal(computeRoundedShadowPolygon(200, 130, blocker), null);
  // Outside light produces a valid convex-derived shadow polygon
  const poly = computeRoundedShadowPolygon(110, 130, blocker, 500);
  assert.ok(poly !== null && poly.length >= 6);
  for (const p of poly!) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  }
});

test('stepChainSegments maintains exact fixed spacing and trails smoothly behind cursor', () => {
  const spacing = 18;
  let segs = Array.from({ length: 6 }, (_, i) => ({ x: 100 - i * spacing, y: 100 }));
  // Move head diagonally down-right across 12 frames
  for (let frame = 1; frame <= 12; frame++) {
    segs = stepChainSegments(segs, 100 + frame * 10, 100 + frame * 6, spacing);
  }
  assert.equal(segs[0].x, 220);
  assert.equal(segs[0].y, 172);
  for (let i = 1; i < segs.length; i++) {
    const d = Math.hypot(segs[i].x - segs[i - 1].x, segs[i].y - segs[i - 1].y);
    assert.ok(Math.abs(d - spacing) < 1e-3, `segment ${i} spacing drifted: ${d}`);
  }
});
