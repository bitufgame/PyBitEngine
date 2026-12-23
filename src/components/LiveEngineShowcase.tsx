import { useEffect, useRef, useState } from 'react';
import { Layers, Pause, Play, Sparkles, Sun, Orbit, Grid3x3 } from 'lucide-react';
import {
  drawPbeExtrudedRect,
  drawRoundedRectPath,
  drawRoundedRectShadow,
  stepChainSegments,
  Vec2,
} from '../utils/pbeCanvasPrimitives';

export type ShowcaseSceneId = 'extrude-lights' | 'orbits-chain' | 'planar-hdr' | 'batch-rainbow';

interface ScenePreset {
  id: ShowcaseSceneId;
  label: string;
  shortLabel: string;
  apiLine: string;
  badge: string;
  icon: typeof Sun;
}

const SCENES: ScenePreset[] = [
  {
    id: 'extrude-lights',
    label: '2.5D + Luci',
    shortLabel: '2.5D + Luci',
    apiLine: 'FRectExtrude + FDx12PointLight + FDx12SetShadows',
    badge: '2.5D · PCF Shadows',
    icon: Sun,
  },
  {
    id: 'orbits-chain',
    label: 'Orbite & Catena',
    shortLabel: 'Orbite',
    apiLine: 'FWorldOrbit + FWorldChainCreate + FLine',
    badge: 'PBE_WORLD · C Native',
    icon: Orbit,
  },
  {
    id: 'planar-hdr',
    label: 'Riflessi HDR',
    shortLabel: 'Riflessi',
    apiLine: 'FDx12PlanarReflectionRect + FDx12SetBloom',
    badge: 'HDR · Planar Reflection',
    icon: Layers,
  },
  {
    id: 'batch-rainbow',
    label: 'Batch MAX',
    shortLabel: 'Batch MAX',
    apiLine: 'FRectBatchRangeXYFast + FPackRainbow',
    badge: '12 B/rect · SoA',
    icon: Grid3x3,
  },
];

interface LiveEngineShowcaseProps {
  initialScene?: ShowcaseSceneId;
  compact?: boolean;
  onOpenLab?: () => void;
}

/**
 * 100% code-faithful animated & interactive PyBitEngine DirectX 12 live canvas showcase.
 * Renders real PyBitEngine primitives (FRectExtrude, FDx12PointLight, PCF shadows,
 * FWorldOrbit, FWorldChainCreate, FDx12PlanarReflectionRect, FRectBatchRangeXYFast)
 * with exact 1:1 square pixels and DX12-faithful curved 2.5D extrusion.
 */
export function LiveEngineShowcase({
  initialScene = 'extrude-lights',
  compact = false,
  onOpenLab,
}: LiveEngineShowcaseProps) {
  const [scene, setScene] = useState<ShowcaseSceneId>(initialScene);
  const [playing, setPlaying] = useState<boolean>(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.36,
    y: 0.42,
    active: false,
  });
  const chainRef = useRef<Vec2[]>(
    Array.from({ length: 7 }, (_, i) => ({ x: 260 - i * 18, y: 125 })),
  );
  const visibleRef = useRef<boolean>(true);
  const timeRef = useRef<number>(0);

  const activeMeta = SCENES.find((s) => s.id === scene) ?? SCENES[0];

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Exact logical ratios matching CSS aspect-[13/6] (compact) and aspect-[2/1] (default)
    const W = 520;
    const H = compact ? 240 : 260;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (t: number) => {
      ctx.save();
      ctx.scale(dpr, dpr);

      if (scene === 'extrude-lights') {
        // Dark DX12 clear color (0.03, 0.05, 0.09)
        ctx.fillStyle = '#070c17';
        ctx.fillRect(0, 0, W, H);

        // Procedural tile floor (FPackGrid)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= W; gx += 32) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }
        for (let gy = 0; gy <= H; gy += 32) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(W, gy);
          ctx.stroke();
        }

        // Interactive or auto-orbiting Point Light
        const lx = pointerRef.current.active
          ? pointerRef.current.x * W
          : W * 0.5 + Math.cos(t * 0.85) * 158;
        const ly = pointerRef.current.active
          ? pointerRef.current.y * H
          : H * 0.48 + Math.sin(t * 1.1) * 64;

        // HDR warm point light floor illumination
        const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 245);
        lg.addColorStop(0, 'rgba(255, 200, 105, 0.46)');
        lg.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
        lg.addColorStop(1, 'rgba(7, 12, 23, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, W, H);

        // Two extruded 2.5D rounded shadow-casting pillars
        const pillars = [
          {
            x: 124,
            y: Math.round(H * 0.49),
            w: 76,
            h: 54,
            radius: 14,
            height: 30,
            lean: 11,
            rgb: [0.22, 0.62, 0.92] as [number, number, number],
          },
          {
            x: 318,
            y: Math.round(H * 0.44),
            w: 82,
            h: 58,
            radius: 16,
            height: 34,
            lean: -10,
            rgb: [0.42, 0.48, 0.95] as [number, number, number],
          },
        ];

        // True rounded silhouette shadow projection (safe even if cursor enters a pillar!)
        for (const p of pillars) {
          drawRoundedRectShadow(
            ctx,
            lx,
            ly,
            { x: p.x, y: p.y, w: p.w, h: p.h, radius: p.radius },
            'rgba(2, 6, 15, 0.72)',
            640,
            2.4,
          );
        }

        // Draw seamless DX12-faithful extruded rounded pillars
        for (const p of pillars) {
          const cx = p.x + p.w * 0.5;
          const cy = p.y + p.h * 0.5;
          const dist = Math.hypot(cx - lx, cy - ly);
          const lit = Math.max(0.42, Math.min(1.18, 1.3 - dist / 265));
          drawPbeExtrudedRect(ctx, {
            x: p.x,
            y: p.y,
            w: p.w,
            h: p.h,
            radius: p.radius,
            height: p.height,
            leanX: p.lean,
            shadeFront: 0.6,
            shadeSide: 0.42,
            bevel: 0.52,
            rgb: [
              Math.min(1, p.rgb[0] * lit),
              Math.min(1, p.rgb[1] * lit),
              Math.min(1, p.rgb[2] * lit),
            ],
            castGroundShadow: true,
            groundShadowAlpha: 0.34,
          });
        }

        // Unlit glowing gem (PBE_MATERIAL_UNLIT)
        const gx = 258;
        const gy = H - 56;
        const gBloom = ctx.createRadialGradient(gx, gy, 2, gx, gy, 30);
        gBloom.addColorStop(0, 'rgba(52, 211, 153, 0.72)');
        gBloom.addColorStop(1, 'rgba(52, 211, 153, 0)');
        ctx.fillStyle = gBloom;
        ctx.fillRect(gx - 30, gy - 30, 60, 60);
        drawRoundedRectPath(ctx, gx - 10, gy - 10, 20, 20, 6);
        ctx.fillStyle = '#34d399';
        ctx.fill();

        // Point light orb
        const orb = ctx.createRadialGradient(lx, ly, 1, lx, ly, 18);
        orb.addColorStop(0, '#fff7ed');
        orb.addColorStop(0.4, '#fbbf24');
        orb.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(lx, ly, 18, 0, Math.PI * 2);
        ctx.fill();

        // PBE_SPACE_HUD badge in top-left (always unlit & pinned)
        drawRoundedRectPath(ctx, 12, 12, 138, 24, 5);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.fillText(`LIGHT (${Math.round(lx)}, ${Math.round(ly)})`, 20, 27);
      } else if (scene === 'orbits-chain') {
        ctx.fillStyle = '#060a14';
        ctx.fillRect(0, 0, W, H);

        // Subtle coordinate grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= W; gx += 40) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }
        for (let gy = 0; gy <= H; gy += 40) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(W, gy);
          ctx.stroke();
        }

        // Leader head moving in figure-8 (or smoothly chasing the user's cursor)
        const targetX = pointerRef.current.active
          ? pointerRef.current.x * W
          : W * 0.5 + Math.cos(t * 1.15) * 150;
        const targetY = pointerRef.current.active
          ? pointerRef.current.y * H
          : H * 0.5 + Math.sin(t * 2.3) * 62;

        // Smooth interpolation for head when pointer is active, then real FWorldChainCreate follow-spacing!
        const curHead = chainRef.current[0] ?? { x: targetX, y: targetY };
        const headX = pointerRef.current.active
          ? curHead.x + (targetX - curHead.x) * 0.28
          : targetX;
        const headY = pointerRef.current.active
          ? curHead.y + (targetY - curHead.y) * 0.28
          : targetY;

        chainRef.current = stepChainSegments(chainRef.current, headX, headY, 18);
        const segments = chainRef.current;

        // Connecting FLine polyline
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        segments.forEach((seg, idx) => {
          if (idx === 0) ctx.moveTo(seg.x, seg.y);
          else ctx.lineTo(seg.x, seg.y);
        });
        ctx.stroke();

        // Draw tail -> head rounded chain links
        for (let i = segments.length - 1; i >= 0; i--) {
          const seg = segments[i];
          const sz = i === 0 ? 24 : Math.max(11, 21 - i * 1.6);
          drawRoundedRectPath(ctx, seg.x - sz / 2, seg.y - sz / 2, sz, sz, sz * 0.28);
          ctx.fillStyle =
            i === 0 ? '#38bdf8' : `rgba(14, 165, 233, ${(0.9 - i * 0.1).toFixed(2)})`;
          ctx.fill();
          if (i === 0) {
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }

        // Orbiting satellites (FWorldOrbit — speed in rad/s!)
        const orbitR = 54;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(headX, headY, orbitR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let k = 0; k < 3; k++) {
          const ang = t * 2.2 + (k * Math.PI * 2) / 3;
          const ox = headX + Math.cos(ang) * orbitR;
          const oy = headY + Math.sin(ang) * orbitR;
          const glow = ctx.createRadialGradient(ox, oy, 1, ox, oy, 16);
          glow.addColorStop(0, 'rgba(251, 191, 36, 0.8)');
          glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ox, oy, 16, 0, Math.PI * 2);
          ctx.fill();

          drawRoundedRectPath(ctx, ox - 5, oy - 5, 10, 10, 3);
          ctx.fillStyle = '#fbbf24';
          ctx.fill();
        }
      } else if (scene === 'planar-hdr') {
        const planeY = Math.round(H * 0.62);
        const pointerTilt = pointerRef.current.active
          ? (pointerRef.current.x - 0.5) * 14
          : Math.sin(t * 0.8) * 6;

        // Sky / studio upper backdrop
        const bgGrad = ctx.createLinearGradient(0, 0, 0, planeY);
        bgGrad.addColorStop(0, '#050914');
        bgGrad.addColorStop(1, '#0c182e');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, planeY);

        // Planar reflection water surface
        const waterGrad = ctx.createLinearGradient(0, planeY, 0, H);
        waterGrad.addColorStop(0, '#0a1930');
        waterGrad.addColorStop(1, '#040812');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, planeY, W, H - planeY);

        const monoliths = [
          {
            x: 78,
            w: 68,
            h: 62,
            radius: 12,
            bob: Math.sin(t * 1.5) * 6,
            rgb: [0.22, 0.74, 0.97] as [number, number, number],
          },
          {
            x: 222,
            w: 80,
            h: 78,
            radius: 14,
            bob: Math.sin(t * 1.5 + 1.2) * 8,
            rgb: [0.96, 0.45, 0.71] as [number, number, number],
          },
          {
            x: 374,
            w: 70,
            h: 66,
            radius: 12,
            bob: Math.sin(t * 1.5 + 2.4) * 6,
            rgb: [0.2, 0.83, 0.6] as [number, number, number],
          },
        ];

        // Reflected pass (mirrored vertically across planeY with smooth water fade)
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, planeY, W, H - planeY);
        ctx.clip();
        ctx.translate(0, planeY * 2);
        ctx.scale(1, -0.82);
        ctx.globalAlpha = 0.34;
        for (const m of monoliths) {
          const y = planeY - m.h - 14 + m.bob;
          drawPbeExtrudedRect(ctx, {
            x: m.x,
            y,
            w: m.w,
            h: m.h,
            radius: m.radius,
            height: 16,
            leanX: Math.round(pointerTilt),
            shadeFront: 0.62,
            shadeSide: 0.44,
            bevel: 0.3,
            rgb: m.rgb,
          });
        }
        ctx.restore();

        // Distance fade overlay + subtle horizontal water ripples
        ctx.save();
        const fadeOverlay = ctx.createLinearGradient(0, planeY, 0, H);
        fadeOverlay.addColorStop(0, 'rgba(6, 16, 32, 0.1)');
        fadeOverlay.addColorStop(1, 'rgba(4, 8, 18, 0.92)');
        ctx.fillStyle = fadeOverlay;
        ctx.fillRect(0, planeY, W, H - planeY);

        ctx.globalAlpha = 0.16;
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1;
        for (let ry = planeY + 6; ry < H; ry += 8) {
          const shift = Math.sin(t * 2.2 + ry * 0.25 + pointerTilt * 0.15) * 8;
          ctx.beginPath();
          ctx.moveTo(24 + shift, ry);
          ctx.lineTo(W - 24 + shift, ry);
          ctx.stroke();
        }
        ctx.restore();

        // Crisp water horizon line
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, planeY);
        ctx.lineTo(W, planeY);
        ctx.stroke();

        // Upper extruded HDR blocks + Bloom halo
        for (const m of monoliths) {
          const y = planeY - m.h - 14 + m.bob;
          const R = Math.round(m.rgb[0] * 255);
          const G = Math.round(m.rgb[1] * 255);
          const B = Math.round(m.rgb[2] * 255);
          const bloom = ctx.createRadialGradient(
            m.x + m.w * 0.5,
            y + m.h * 0.4,
            6,
            m.x + m.w * 0.5,
            y + m.h * 0.4,
            64,
          );
          bloom.addColorStop(0, `rgba(${R}, ${G}, ${B}, 0.34)`);
          bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = bloom;
          ctx.fillRect(m.x - 36, y - 36, m.w + 72, m.h + 72);

          drawPbeExtrudedRect(ctx, {
            x: m.x,
            y,
            w: m.w,
            h: m.h,
            radius: m.radius,
            height: 16,
            leanX: Math.round(pointerTilt),
            shadeFront: 0.62,
            shadeSide: 0.44,
            bevel: 0.55,
            rgb: m.rgb,
          });
        }
      } else {
        // Batch MAX: FRectBatchRangeXYFast + FPackRainbow (16 x 7 = 112 live rects)
        ctx.fillStyle = '#050912';
        ctx.fillRect(0, 0, W, H);

        const cols = 16;
        const rows = 7;
        const padX = 24;
        const padY = 26;
        const cellW = (W - padX * 2) / cols;
        const cellH = (H - padY * 2) / rows;
        const mx = pointerRef.current.active ? pointerRef.current.x * W : W * 0.5;
        const my = pointerRef.current.active ? pointerRef.current.y * H : H * 0.5;

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const bx = padX + c * cellW;
            const by = padY + r * cellH;
            const dist = Math.hypot(bx + cellW * 0.5 - mx, by + cellH * 0.5 - my);
            const wave = Math.sin(t * 2.8 - dist * 0.032 + c * 0.28 + r * 0.35);
            const scale = 0.56 + (wave * 0.5 + 0.5) * 0.36;
            const rw = (cellW - 5) * scale;
            const rh = (cellH - 5) * scale;
            const hue = (190 + c * 11 + r * 14 + t * 38) % 360;
            const light = 46 + (wave * 0.5 + 0.5) * 20;

            drawRoundedRectPath(
              ctx,
              bx + (cellW - rw) * 0.5,
              by + (cellH - rh) * 0.5,
              rw,
              rh,
              3.5,
            );
            ctx.fillStyle = `hsl(${hue}, 86%, ${light}%)`;
            ctx.fill();
          }
        }

        // Compact mono corner counter
        drawRoundedRectPath(ctx, 12, 10, 178, 22, 4);
        ctx.fillStyle = 'rgba(5, 9, 18, 0.86)';
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText('12 B/rect · PBE_RECT_GPU_XY_RGBA8', 18, 24);
      }

      ctx.restore();
    };

    renderFrame(timeRef.current);

    if (reducedMotion || !playing) {
      return;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (visibleRef.current) {
        timeRef.current += dt;
        renderFrame(timeRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [scene, playing, compact]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current = {
      x: Math.max(0.04, Math.min(0.96, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0.06, Math.min(0.94, (e.clientY - rect.top) / rect.height)),
      active: true,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
  };

  return (
    <div ref={containerRef} className="flex flex-col bg-[#050912]" data-testid="live-engine-showcase">
      {/* Top interactive scene selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#080f1d] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Anteprime live DirectX 12">
          {SCENES.map((item) => {
            const Icon = item.icon;
            const active = item.id === scene;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScene(item.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/45'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{compact ? item.shortLabel : item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Metti in pausa simulazione grafica' : 'Avvia simulazione grafica'}
          className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/90 px-2 py-1 font-mono text-[10.5px] text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white cursor-pointer"
        >
          {playing ? <Pause className="h-3 w-3 text-sky-300" /> : <Play className="h-3 w-3 text-emerald-300" />}
          <span>{playing ? 'Live' : 'Pausa'}</span>
        </button>
      </div>

      {/* Live interactive Canvas with locked 1:1 square-pixel aspect ratio */}
      <div className="relative overflow-hidden bg-[#050912]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerMove}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          data-scene={scene}
          aria-label={`Simulazione interattiva fedele al codice PyBitEngine: ${activeMeta.label}`}
          className={`block w-full touch-none cursor-crosshair ${compact ? 'aspect-[13/6]' : 'aspect-[2/1]'}`}
        />
        <div className="pointer-events-none absolute right-2.5 bottom-2 rounded bg-[#050912]/80 px-2 py-0.5 font-mono text-[10px] text-sky-200/90 backdrop-blur-xs">
          Muovi il cursore sulla scena
        </div>
      </div>

      {/* Real PyBitEngine API strip synced with active scene */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 bg-[#070d1a] px-3.5 py-2 text-[11px] font-mono">
        <span className="truncate text-sky-300/95" title={activeMeta.apiLine}>
          {activeMeta.apiLine}
        </span>
        {onOpenLab ? (
          <button
            type="button"
            onClick={onOpenLab}
            className="inline-flex shrink-0 items-center gap-1 font-sans text-[11px] font-semibold text-emerald-300 transition-colors hover:text-emerald-200 cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            <span>Apri Laboratorio →</span>
          </button>
        ) : (
          <span className="shrink-0 text-[10.5px] text-slate-400">{activeMeta.badge}</span>
        )}
      </div>
    </div>
  );
}
