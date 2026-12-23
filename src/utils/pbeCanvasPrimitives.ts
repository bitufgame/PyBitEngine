/**
 * Code-faithful HTML5 Canvas 2D primitives matching PyBitEngine's DirectX 12 shaders
 * (`pbe_dx12.c`: `PSRectColor` / `VSMain` rounded 2.5D extrusion, 2D silhouette shadows,
 * and `pbe_world.c`: `FWorldChainCreate` fixed-spacing chain physics).
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface ExtrudeWallRibbon {
  top0: Vec2;
  top1: Vec2;
  base0: Vec2;
  base1: Vec2;
  /** Outward unit normal in world space (used for HLSL `wy2 = n_w.y * n_w.y` shading). */
  nMidX: number;
  nMidY: number;
}

export interface ExtrudeGeometryResult {
  clampedRadius: number;
  topCenterOffset: Vec2;
  sweepWorld: Vec2;
  ribbons: ExtrudeWallRibbon[];
}

export interface PbeExtrudedRectOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  height: number;
  leanX: number;
  shadeFront?: number;
  shadeSide?: number;
  bevel?: number;
  rotationDeg?: number;
  /** Base linear RGB color in [0..1] (e.g. [0.16, 0.72, 0.96]). */
  rgb: [number, number, number];
  alpha?: number;
  fillTop?: boolean;
  borderWidth?: number;
  borderColor?: string;
  /** Optional subtle ground drop-shadow under the base footprint. */
  castGroundShadow?: boolean;
  groundShadowAlpha?: number;
}

export interface RoundedShadowBlocker {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  rotationDeg?: number;
}

const TWO_PI = Math.PI * 2;

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rgbToCss(r: number, g: number, b: number, a: number): string {
  const R = Math.round(clamp01(r) * 255);
  const G = Math.round(clamp01(g) * 255);
  const B = Math.round(clamp01(b) * 255);
  return `rgba(${R}, ${G}, ${B}, ${clamp01(a).toFixed(3)})`;
}

/**
 * Draws a closed rounded rectangle path on a 2D canvas context.
 * Uses an exact `rect` when `radius <= 0.05` so sharp corners remain pixel-crisp.
 */
export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  ctx.beginPath();
  if (r <= 0.05) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/**
 * Computes the exact visible 2.5D extruded wall ribbon chain for a rounded (or sharp)
 * rectangle rotated by `rotationDeg` and swept in world space by `D_world = (-leanX, +height)`.
 *
 * Matches `pbe_dx12.c` `VSMain` + `PSRectColor`:
 * 1. Rotation happens around the rect center FIRST.
 * 2. World-space extrusion offset `delta = (leanX, -height)` shifts the top cap without tilting with rotation.
 * 3. Visible wall spans the exact half-circle of outward local normals `[thetaD - pi/2, thetaD + pi/2]`,
 *    joining tangent points on rounded corners with zero overhang, notches, or seams.
 */
export function computeExtrudedWallGeometry(
  w: number,
  h: number,
  radius: number,
  height: number,
  leanX: number,
  rotationDeg = 0,
): ExtrudeGeometryResult {
  const hx = Math.max(0, w * 0.5);
  const hy = Math.max(0, h * 0.5);
  const r = Math.max(0, Math.min(radius, hx, hy));
  const topCenterOffset: Vec2 = { x: leanX, y: -height };
  const sweepWorld: Vec2 = { x: -leanX, y: height };

  if (height <= 0.05 || w <= 0.05 || h <= 0.05) {
    return { clampedRadius: r, topCenterOffset, sweepWorld, ribbons: [] };
  }

  const sweepLen = Math.hypot(sweepWorld.x, sweepWorld.y);
  if (sweepLen <= 0.05) {
    return { clampedRadius: r, topCenterOffset, sweepWorld, ribbons: [] };
  }

  const bx = Math.max(0, hx - r);
  const by = Math.max(0, hy - r);

  const rad = (rotationDeg * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);

  // Transform world sweep vector D_world = (-leanX, +height) into rect local space
  const dxLoc = sweepWorld.x * cs + sweepWorld.y * sn;
  const dyLoc = -sweepWorld.x * sn + sweepWorld.y * cs;
  const thetaD = Math.atan2(dyLoc, dxLoc);
  const thetaStart = thetaD - Math.PI * 0.5;
  const thetaEnd = thetaD + Math.PI * 0.5;

  const toWorldTop = (lx: number, ly: number): Vec2 => ({
    x: lx * cs - ly * sn + topCenterOffset.x,
    y: lx * sn + ly * cs + topCenterOffset.y,
  });

  const toWorldNormal = (nx: number, ny: number): Vec2 => ({
    x: nx * cs - ny * sn,
    y: nx * sn + ny * cs,
  });

  const ribbons: ExtrudeWallRibbon[] = [];

  const pushSegment = (p0Loc: Vec2, p1Loc: Vec2, nLocX: number, nLocY: number) => {
    const segLen = Math.hypot(p1Loc.x - p0Loc.x, p1Loc.y - p0Loc.y);
    if (segLen <= 1e-4) return;
    const top0 = toWorldTop(p0Loc.x, p0Loc.y);
    const top1 = toWorldTop(p1Loc.x, p1Loc.y);
    const nw = toWorldNormal(nLocX, nLocY);
    ribbons.push({
      top0,
      top1,
      base0: { x: top0.x + sweepWorld.x, y: top0.y + sweepWorld.y },
      base1: { x: top1.x + sweepWorld.x, y: top1.y + sweepWorld.y },
      nMidX: nw.x,
      nMidY: nw.y,
    });
  };

  type Piece =
    | { kind: 'arc'; cx: number; cy: number; a0: number; a1: number }
    | { kind: 'edge'; angle: number; p0: Vec2; p1: Vec2 };

  // Clockwise perimeter pieces in screen coordinates (y-down)
  const pieces: Piece[] = [
    { kind: 'arc', cx: bx, cy: -by, a0: -Math.PI * 0.5, a1: 0 }, // Top-Right
    { kind: 'edge', angle: 0, p0: { x: bx + r, y: -by }, p1: { x: bx + r, y: by } }, // Right
    { kind: 'arc', cx: bx, cy: by, a0: 0, a1: Math.PI * 0.5 }, // Bottom-Right
    { kind: 'edge', angle: Math.PI * 0.5, p0: { x: bx, y: by + r }, p1: { x: -bx, y: by + r } }, // Bottom
    { kind: 'arc', cx: -bx, cy: by, a0: Math.PI * 0.5, a1: Math.PI }, // Bottom-Left
    { kind: 'edge', angle: Math.PI, p0: { x: -bx - r, y: by }, p1: { x: -bx - r, y: -by } }, // Left
    { kind: 'arc', cx: -bx, cy: -by, a0: Math.PI, a1: Math.PI * 1.5 }, // Top-Left
    { kind: 'edge', angle: Math.PI * 1.5, p0: { x: -bx, y: -by - r }, p1: { x: bx, y: -by - r } }, // Top
  ];

  // Sweep in strictly ascending angular order across [-2pi, +4pi] to cover any [thetaStart, thetaEnd]
  const arcStepRad = Math.PI / 28; // ~6.4 deg -> max chord error < 0.04px even at r=36px
  for (let rev = -1; rev <= 1; rev++) {
    const shift = rev * TWO_PI;
    for (const piece of pieces) {
      if (piece.kind === 'arc') {
        if (r <= 0.05) continue;
        const a0 = piece.a0 + shift;
        const a1 = piece.a1 + shift;
        const s0 = Math.max(a0, thetaStart);
        const s1 = Math.min(a1, thetaEnd);
        if (s1 - s0 <= 1e-5) continue;
        const steps = Math.max(2, Math.ceil((s1 - s0) / arcStepRad));
        for (let j = 0; j < steps; j++) {
          const t0 = s0 + ((s1 - s0) * j) / steps;
          const t1 = s0 + ((s1 - s0) * (j + 1)) / steps;
          const tm = (t0 + t1) * 0.5;
          pushSegment(
            { x: piece.cx + r * Math.cos(t0), y: piece.cy + r * Math.sin(t0) },
            { x: piece.cx + r * Math.cos(t1), y: piece.cy + r * Math.sin(t1) },
            Math.cos(tm),
            Math.sin(tm),
          );
        }
      } else {
        const te = piece.angle + shift;
        if (te <= thetaStart + 1e-5 || te >= thetaEnd - 1e-5) continue;
        pushSegment(piece.p0, piece.p1, Math.cos(piece.angle), Math.sin(piece.angle));
      }
    }
  }

  return { clampedRadius: r, topCenterOffset, sweepWorld, ribbons };
}

/**
 * Renders a 2.5D extruded rounded (or sharp) rectangle matching PyBitEngine's DirectX 12
 * `PSRectColor` shader:
 * - World-space extrusion (`leanX`, `-height`) independent of rect rotation
 * - Exact tangent-matched curved side walls with `wy2 = n_w.y^2` smooth shading
 * - Vertical wall ambient occlusion (`1.0 -> 0.76`)
 * - Rounded-cap rim bevel highlight (`bevel`)
 */
export function drawPbeExtrudedRect(
  ctx: CanvasRenderingContext2D,
  opts: PbeExtrudedRectOptions,
): void {
  const {
    x,
    y,
    w,
    h,
    radius = 0,
    height,
    leanX,
    shadeFront = 0.62,
    shadeSide = 0.44,
    bevel = 0.35,
    rotationDeg = 0,
    rgb,
    alpha = 1,
    fillTop = true,
    borderWidth = 0,
    borderColor,
    castGroundShadow = false,
    groundShadowAlpha = 0.38,
  } = opts;

  if (w <= 0.05 || h <= 0.05 || alpha <= 0.001) return;

  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const rad = (rotationDeg * Math.PI) / 180;
  const geom = computeExtrudedWallGeometry(w, h, radius, height, leanX, rotationDeg);
  const r = geom.clampedRadius;
  const [br, bg, bb] = rgb;

  ctx.save();

  // 1. Optional subtle contact shadow on the ground beneath the base footprint
  if (castGroundShadow && height > 0.5) {
    ctx.save();
    ctx.translate(cx - leanX * 0.14, cy + 7);
    if (rotationDeg !== 0) ctx.rotate(rad);
    drawRoundedRectPath(ctx, -w * 0.5 - 3, -h * 0.5 - 1, w + 6, h + 5, r + 2);
    ctx.fillStyle = `rgba(2, 6, 16, ${clamp01(groundShadowAlpha * alpha).toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }

  // 2. Seamless 2.5D Extruded Side Walls (clipped to exact tangent silhouette!)
  if (geom.ribbons.length > 0) {
    const ribbons = geom.ribbons;
    ctx.save();
    ctx.translate(cx, cy);

    // Build exact outer wall silhouette path (top visible chain -> base visible chain reversed)
    ctx.beginPath();
    ctx.moveTo(ribbons[0].top0.x, ribbons[0].top0.y);
    for (let i = 0; i < ribbons.length; i++) {
      ctx.lineTo(ribbons[i].top1.x, ribbons[i].top1.y);
    }
    for (let i = ribbons.length - 1; i >= 0; i--) {
      ctx.lineTo(ribbons[i].base1.x, ribbons[i].base1.y);
    }
    ctx.lineTo(ribbons[0].base0.x, ribbons[0].base0.y);
    ctx.closePath();

    // Base undercoat prevents any sub-pixel background bleed between adjacent facets
    const avgShade = (shadeFront + shadeSide) * 0.5 * 0.88;
    ctx.fillStyle = rgbToCss(br * avgShade, bg * avgShade, bb * avgShade, alpha);
    ctx.fill();

    // Clip to exact silhouette so slightly overlapping facets never leak outside the curve
    ctx.clip();

    for (let i = 0; i < ribbons.length; i++) {
      const seg = ribbons[i];
      const wy2 = clamp01(seg.nMidY * seg.nMidY);
      const sh = shadeSide + (shadeFront - shadeSide) * wy2;

      const topMidX = (seg.top0.x + seg.top1.x) * 0.5;
      const topMidY = (seg.top0.y + seg.top1.y) * 0.5;
      const baseMidX = (seg.base0.x + seg.base1.x) * 0.5;
      const baseMidY = (seg.base0.y + seg.base1.y) * 0.5;

      // Exact HLSL `ao = lerp(1.0, 0.76, t_hit)` from top cap down to base
      const grad = ctx.createLinearGradient(topMidX, topMidY, baseMidX, baseMidY);
      grad.addColorStop(0, rgbToCss(br * sh, bg * sh, bb * sh, alpha));
      grad.addColorStop(1, rgbToCss(br * sh * 0.76, bg * sh * 0.76, bb * sh * 0.76, alpha));

      // Expand ribbon slightly along tangent (0.45px) inside clip to eliminate Canvas2D AA seams
      const tx = seg.top1.x - seg.top0.x;
      const ty = seg.top1.y - seg.top0.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const ox = (tx / tLen) * 0.45;
      const oy = (ty / tLen) * 0.45;

      ctx.beginPath();
      ctx.moveTo(seg.top0.x - ox, seg.top0.y - oy);
      ctx.lineTo(seg.top1.x + ox, seg.top1.y + oy);
      ctx.lineTo(seg.base1.x + ox, seg.base1.y + oy);
      ctx.lineTo(seg.base0.x - ox, seg.base0.y - oy);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    ctx.restore();
  }

  // 3. Top Cap (drawn cleanly on top in rotated local coordinates at topCenter)
  ctx.save();
  ctx.translate(
    cx + (height > 0.05 ? geom.topCenterOffset.x : 0),
    cy + (height > 0.05 ? geom.topCenterOffset.y : 0),
  );
  if (rotationDeg !== 0) ctx.rotate(rad);

  drawRoundedRectPath(ctx, -w * 0.5, -h * 0.5, w, h, r);
  if (fillTop) {
    ctx.fillStyle = rgbToCss(br, bg, bb, alpha);
    ctx.fill();
  }

  // Exact HLSL bevel rim highlight along the inner perimeter of the rounded top cap
  if (height > 0.05 && bevel > 0.01 && fillTop) {
    const rim = clamp01(bevel);
    const rimR = clamp01(br * (1 + rim * 0.45) + rim * 0.42);
    const rimG = clamp01(bg * (1 + rim * 0.45) + rim * 0.42);
    const rimB = clamp01(bb * (1 + rim * 0.45) + rim * 0.42);

    ctx.save();
    drawRoundedRectPath(ctx, -w * 0.5, -h * 0.5, w, h, r);
    ctx.clip();
    const inset = 0.9;
    drawRoundedRectPath(
      ctx,
      -w * 0.5 + inset,
      -h * 0.5 + inset,
      Math.max(1, w - inset * 2),
      Math.max(1, h - inset * 2),
      Math.max(0, r - inset),
    );
    ctx.strokeStyle = rgbToCss(rimR, rimG, rimB, (0.35 + rim * 0.55) * alpha);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  if (borderWidth > 0 && borderColor) {
    drawRoundedRectPath(ctx, -w * 0.5, -h * 0.5, w, h, r);
    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Samples the clockwise world-space perimeter of a rounded (or sharp) rectangle.
 */
export function sampleRoundedRectPerimeter(
  blocker: RoundedShadowBlocker,
  arcSteps = 5,
): Vec2[] {
  const { x, y, w, h, radius = 0, rotationDeg = 0 } = blocker;
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const r = Math.max(0, Math.min(radius, hx, hy));
  const bx = Math.max(0, hx - r);
  const by = Math.max(0, hy - r);
  const rad = (rotationDeg * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);

  const toWorld = (lx: number, ly: number): Vec2 => ({
    x: cx + lx * cs - ly * sn,
    y: cy + lx * sn + ly * cs,
  });

  if (r <= 0.25) {
    return [
      toWorld(-hx, -hy),
      toWorld(hx, -hy),
      toWorld(hx, hy),
      toWorld(-hx, hy),
    ];
  }

  const pts: Vec2[] = [];
  const corners = [
    { cx: bx, cy: -by, a0: -Math.PI * 0.5, a1: 0 }, // TR
    { cx: bx, cy: by, a0: 0, a1: Math.PI * 0.5 }, // BR
    { cx: -bx, cy: by, a0: Math.PI * 0.5, a1: Math.PI }, // BL
    { cx: -bx, cy: -by, a0: Math.PI, a1: Math.PI * 1.5 }, // TL
  ];

  for (const c of corners) {
    for (let i = 0; i <= arcSteps; i++) {
      const a = c.a0 + ((c.a1 - c.a0) * i) / arcSteps;
      const p = toWorld(c.cx + r * Math.cos(a), c.cy + r * Math.sin(a));
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.25) {
        pts.push(p);
      }
    }
  }
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 0.25) {
      pts.pop();
    }
  }
  return pts;
}

/**
 * Signed distance check: returns true if `(px, py)` lies inside or within `margin` px
 * of the rounded rectangle. Used to avoid 360-degree blackout shadows when a light enters a blocker.
 */
export function isPointInsideRoundedRect(
  px: number,
  py: number,
  blocker: RoundedShadowBlocker,
  margin = 1.5,
): boolean {
  const { x, y, w, h, radius = 0, rotationDeg = 0 } = blocker;
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const rad = (rotationDeg * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  const lx = dx * cs + dy * sn;
  const ly = -dx * sn + dy * cs;

  const hx = w * 0.5;
  const hy = h * 0.5;
  const r = Math.max(0, Math.min(radius, hx, hy));
  const qx = Math.abs(lx) - (hx - r);
  const qy = Math.abs(ly) - (hy - r);
  const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  return sd <= margin;
}

/**
 * Computes the single clean 2D umbra shadow polygon cast by a rounded (or sharp) convex blocker
 * away from point light `(lightX, lightY)`.
 * Returns `null` safely if the light is inside or touching the blocker (preventing full-screen blackout).
 */
export function computeRoundedShadowPolygon(
  lightX: number,
  lightY: number,
  blocker: RoundedShadowBlocker,
  maxDist = 650,
): Vec2[] | null {
  if (isPointInsideRoundedRect(lightX, lightY, blocker, 2.0)) {
    return null;
  }

  const pts = sampleRoundedRectPerimeter(blocker, 5);
  const n = pts.length;
  if (n < 3) return null;

  // Determine which clockwise edges face AWAY from the light (back-facing silhouette)
  const backFacing: boolean[] = new Array(n);
  let backCount = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    // Clockwise perimeter in y-down coords => outward normal is (ey, -ex)
    const nx = ey;
    const ny = -ex;
    const mx = (a.x + b.x) * 0.5 - lightX;
    const my = (a.y + b.y) * 0.5 - lightY;
    const isBack = nx * mx + ny * my > 0;
    backFacing[i] = isBack;
    if (isBack) backCount++;
  }

  if (backCount === 0 || backCount === n) return null;

  // Find exact transition index where front-facing -> back-facing starts
  let startEdge = -1;
  for (let i = 0; i < n; i++) {
    if (backFacing[i] && !backFacing[(i - 1 + n) % n]) {
      startEdge = i;
      break;
    }
  }
  if (startEdge === -1) return null;

  // Collect ordered back-facing vertices from startEdge across all contiguous back-facing edges
  const backVerts: Vec2[] = [pts[startEdge]];
  for (let step = 0; step < n; step++) {
    const eIdx = (startEdge + step) % n;
    if (!backFacing[eIdx]) break;
    backVerts.push(pts[(eIdx + 1) % n]);
  }

  if (backVerts.length < 2) return null;

  const projectFar = (p: Vec2): Vec2 => {
    const dx = p.x - lightX;
    const dy = p.y - lightY;
    const len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * maxDist, y: p.y + (dy / len) * maxDist };
  };

  // Single non-overlapping polygon: back contour forward -> projected far vertices backward
  const poly: Vec2[] = [...backVerts];
  for (let i = backVerts.length - 1; i >= 0; i--) {
    poly.push(projectFar(backVerts[i]));
  }
  return poly;
}

/**
 * Draws a single clean 2D shadow polygon for a rounded blocker with optional softness blur.
 */
export function drawRoundedRectShadow(
  ctx: CanvasRenderingContext2D,
  lightX: number,
  lightY: number,
  blocker: RoundedShadowBlocker,
  fillStyle: string,
  maxDist = 650,
  blurPx = 0,
): void {
  const poly = computeRoundedShadowPolygon(lightX, lightY, blocker, maxDist);
  if (!poly || poly.length < 3) return;
  ctx.save();
  if (blurPx > 0.2) {
    ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
  }
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) {
    ctx.lineTo(poly[i].x, poly[i].y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Pure step function matching PyBitEngine's `FWorldChainCreate` (`pbe_world.c`):
 * Node 0 tracks `(headX, headY)` and each trailing node `i` maintains exact `spacing`
 * from node `i - 1`, creating natural trailing follow physics instead of a rigid stick.
 */
export function stepChainSegments(
  prev: readonly Vec2[],
  headX: number,
  headY: number,
  spacing: number,
): Vec2[] {
  if (prev.length === 0) return [];
  const next: Vec2[] = new Array(prev.length);
  next[0] = { x: headX, y: headY };
  for (let i = 1; i < prev.length; i++) {
    const leader = next[i - 1];
    const cur = prev[i];
    const dx = cur.x - leader.x;
    const dy = cur.y - leader.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1e-4) {
      next[i] = { x: leader.x - spacing, y: leader.y };
    } else {
      const scale = spacing / dist;
      next[i] = { x: leader.x + dx * scale, y: leader.y + dy * scale };
    }
  }
  return next;
}
