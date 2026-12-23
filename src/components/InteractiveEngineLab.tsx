import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Cuboid,
  RotateCcw,
  Stethoscope,
  Sun,
} from 'lucide-react';
import {
  CameraLabParams,
  DEFAULT_CAMERA_PARAMS,
  DEFAULT_EXTRUDE_PARAMS,
  DEFAULT_LIGHTING_PARAMS,
  ERROR_DOCTOR_CASES,
  ErrorDoctorCase,
  ExtrudeLabParams,
  generateCameraLabCode,
  generateExtrudeLabCode,
  generateLightingLabCode,
  LabMode,
  LightingLabParams,
} from '../utils/engineLabCode';
import {
  drawPbeExtrudedRect,
  drawRoundedRectPath,
  drawRoundedRectShadow,
} from '../utils/pbeCanvasPrimitives';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';

interface InteractiveEngineLabProps {
  onOpenFunctionByName: (fnName: string) => void;
}

const DOCTOR_CATEGORIES: Array<{ id: 'all' | ErrorDoctorCase['category']; label: string }> = [
  { id: 'all', label: 'Tutti i sintomi (8)' },
  { id: 'grafica', label: 'Grafica & HUD' },
  { id: 'codice-errore', label: 'Codici Errore (-1/-2)' },
  { id: 'fisica-eventi', label: 'Orbite, Collisioni & Eventi' },
  { id: 'memoria', label: 'Memoria & Limiti' },
];

export function InteractiveEngineLab({ onOpenFunctionByName }: InteractiveEngineLabProps) {
  const [mode, setMode] = useState<LabMode>('extrude');
  const [extrude, setExtrude] = useState<ExtrudeLabParams>(DEFAULT_EXTRUDE_PARAMS);
  const [lighting, setLighting] = useState<LightingLabParams>(DEFAULT_LIGHTING_PARAMS);
  const [camera, setCamera] = useState<CameraLabParams>(DEFAULT_CAMERA_PARAMS);

  const [draggingLight, setDraggingLight] = useState(false);
  const [panningCamera, setPanningCamera] = useState(false);
  const panOriginRef = useRef<{ clientX: number; clientY: number; camX: number; camY: number } | null>(
    null,
  );

  const [doctorCat, setDoctorCat] = useState<'all' | ErrorDoctorCase['category']>('all');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(ERROR_DOCTOR_CASES[0].id);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredDoctor = useMemo(
    () =>
      doctorCat === 'all'
        ? ERROR_DOCTOR_CASES
        : ERROR_DOCTOR_CASES.filter((c) => c.category === doctorCat),
    [doctorCat],
  );

  const activeDoctor = useMemo(
    () =>
      filteredDoctor.find((c) => c.id === selectedDoctorId) ??
      filteredDoctor[0] ??
      ERROR_DOCTOR_CASES[0],
    [filteredDoctor, selectedDoctorId],
  );

  const livePythonCode = useMemo(() => {
    if (mode === 'extrude') return generateExtrudeLabCode(extrude);
    if (mode === 'lighting') return generateLightingLabCode(lighting);
    return generateCameraLabCode(camera);
  }, [mode, extrude, lighting, camera]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Exact 26:15 ratio matching CSS `aspect-[26/15]` -> always 1:1 square pixels!
    const W = 520;
    const H = 300;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear canvas
    ctx.fillStyle = '#070c17';
    ctx.fillRect(0, 0, W, H);

    // Subtle pixel-accurate coordinate grid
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

    if (mode === 'extrude') {
      // Base footprint centered slightly below middle so tall extrusions never clip top
      const cx = W * 0.5;
      const cy = H * 0.58;
      const bw = 176;
      const bh = 104;
      const bx = cx - bw * 0.5;
      const by = cy - bh * 0.5;

      // Dashed ground footprint rotated in local space (shows exact base before world-space extrusion)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((extrude.rotation * Math.PI) / 180);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.1;
      drawRoundedRectPath(ctx, -bw * 0.5, -bh * 0.5, bw, bh, extrude.radius);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Seamless DX12-faithful extruded rounded rectangle (world-space height/leanX + rotated cap!)
      drawPbeExtrudedRect(ctx, {
        x: bx,
        y: by,
        w: bw,
        h: bh,
        radius: extrude.radius,
        height: extrude.height,
        leanX: extrude.leanX,
        shadeFront: extrude.shadeFront,
        shadeSide: extrude.shadeSide,
        bevel: extrude.bevel,
        rotationDeg: extrude.rotation,
        rgb: [0.16, 0.72, 0.96],
        castGroundShadow: true,
        groundShadowAlpha: 0.42,
      });

      // World-space annotation vector showing exact (lean_x, -height) offset (always clear of rotated block)
      if (extrude.height >= 6) {
        const ax = extrude.leanX >= 0 ? cx + bw * 0.5 + 36 : cx - bw * 0.5 - 36;
        const ay = cy + bh * 0.35;
        const tipX = ax + extrude.leanX;
        const tipY = ay - extrude.height;

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Small arrowhead at tip
        const ang = Math.atan2(tipY - ay, tipX - ax);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - Math.cos(ang - 0.45) * 7, tipY - Math.sin(ang - 0.45) * 7);
        ctx.lineTo(tipX - Math.cos(ang + 0.45) * 7, tipY - Math.sin(ang + 0.45) * 7);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp mono readout overlay
      drawRoundedRectPath(ctx, 10, 10, W - 20, 24, 5);
      ctx.fillStyle = 'rgba(7, 12, 23, 0.78)';
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillText(
        `height=${extrude.height}px  lean_x=${Math.round(extrude.leanX)}px  radius=${extrude.radius}px  bevel=${extrude.bevel.toFixed(2)}  rot=${extrude.rotation}°`,
        18,
        25,
      );
    } else if (mode === 'lighting') {
      // Ambient floor
      const amb = Math.round(lighting.ambient * 115);
      ctx.fillStyle = `rgb(${Math.round(amb * 0.72)}, ${Math.round(amb * 0.86)}, ${Math.round(amb * 1.18)})`;
      ctx.fillRect(0, 0, W, H);

      // Subtle floor grid over ambient
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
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

      const lx = lighting.lightX;
      const ly = lighting.lightY;
      const r = lighting.radius;
      const alpha0 = Math.min(0.88, 0.24 + lighting.intensity * 0.22);

      // Light cone (SpotLight dual inner/outer cone) or radial PointLight glow
      if (lighting.lightKind === 'spot') {
        const ang = (lighting.spotAngleDeg * Math.PI) / 180;
        const innerDeg = Math.min(lighting.spotInnerDeg, lighting.spotOuterDeg - 2);
        const outerDeg = Math.max(innerDeg + 2, lighting.spotOuterDeg);
        const innerRad = (innerDeg * Math.PI) / 180;
        const outerRad = (outerDeg * Math.PI) / 180;

        // Outer penumbra cone
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.arc(lx, ly, r, ang - outerRad, ang + outerRad);
        ctx.closePath();
        ctx.clip();
        const outerGrad = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
        outerGrad.addColorStop(0, `rgba(255, 190, 92, ${(alpha0 * 0.58).toFixed(2)})`);
        outerGrad.addColorStop(0.58, `rgba(255, 155, 62, ${(alpha0 * 0.24).toFixed(2)})`);
        outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = outerGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // Bright inner core cone
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.arc(lx, ly, r * 0.94, ang - innerRad, ang + innerRad);
        ctx.closePath();
        ctx.clip();
        const innerGrad = ctx.createRadialGradient(lx, ly, 4, lx, ly, r * 0.94);
        innerGrad.addColorStop(0, `rgba(255, 224, 145, ${(alpha0 * 0.72).toFixed(2)})`);
        innerGrad.addColorStop(0.55, `rgba(255, 190, 92, ${(alpha0 * 0.34).toFixed(2)})`);
        innerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = innerGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // Subtle dashed angle guides for inner & outer cone
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + Math.cos(ang - outerRad) * r * 0.65, ly + Math.sin(ang - outerRad) * r * 0.65);
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + Math.cos(ang + outerRad) * r * 0.65, ly + Math.sin(ang + outerRad) * r * 0.65);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else {
        const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
        grad.addColorStop(0, `rgba(255, 204, 108, ${alpha0.toFixed(2)})`);
        grad.addColorStop(
          Math.max(0.15, Math.min(0.85, 0.7 / lighting.falloff)),
          `rgba(255, 165, 68, ${(alpha0 * 0.36).toFixed(2)})`,
        );
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Rounded 2.5D Pillar blocker
      const px = 256;
      const py = 128;
      const pw = 68;
      const ph = 56;
      const pRad = 12;

      if (lighting.shadowsEnabled) {
        drawRoundedRectShadow(
          ctx,
          lx,
          ly,
          { x: px, y: py, w: pw, h: ph, radius: pRad },
          'rgba(2, 6, 15, 0.80)',
          600,
          lighting.softness > 0 ? Math.min(9, lighting.softness * 0.42) : 0,
        );
      }

      // Draw lit rounded 2.5D pillar
      const distPillar = Math.hypot(px + pw / 2 - lx, py + ph / 2 - ly);
      const pillarLit = Math.max(
        0.28 + lighting.ambient,
        Math.min(1.18, 1.25 - distPillar / (r * 1.1)),
      );
      drawPbeExtrudedRect(ctx, {
        x: px,
        y: py,
        w: pw,
        h: ph,
        radius: pRad,
        height: 26,
        leanX: 8,
        shadeFront: 0.6,
        shadeSide: 0.42,
        bevel: 0.48,
        rgb: [
          Math.min(1, 0.27 * pillarLit),
          Math.min(1, 0.42 * pillarLit),
          Math.min(1, 0.68 * pillarLit),
        ],
        castGroundShadow: true,
        groundShadowAlpha: 0.35,
      });

      // Emissive gem (PBE_MATERIAL_UNLIT vs PBE_MATERIAL_LIT)
      const gx = 398;
      const gy = 64;
      const gSize = 36;
      const distGem = Math.hypot(gx + gSize / 2 - lx, gy + gSize / 2 - ly);
      const gemFactor = lighting.emissiveUnlit
        ? 1.0
        : Math.max(lighting.ambient, Math.min(1.0, 1.0 - distGem / r));

      if (lighting.emissiveUnlit) {
        const gb = ctx.createRadialGradient(gx + 18, gy + 18, 4, gx + 18, gy + 18, 36);
        gb.addColorStop(0, 'rgba(52, 211, 153, 0.55)');
        gb.addColorStop(1, 'rgba(52, 211, 153, 0)');
        ctx.fillStyle = gb;
        ctx.fillRect(gx - 20, gy - 20, 76, 76);
      }
      drawRoundedRectPath(ctx, gx, gy, gSize, gSize, 8);
      ctx.fillStyle = `rgb(${Math.round(56 * gemFactor)}, ${Math.round(235 * gemFactor)}, ${Math.round(200 * gemFactor)})`;
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillText(lighting.emissiveUnlit ? 'UNLIT' : 'LIT', gx + 3, gy + gSize + 13);

      // Draggable Light handle
      ctx.beginPath();
      ctx.arc(lx, ly, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      drawRoundedRectPath(ctx, 10, 10, 216, 22, 4);
      ctx.fillStyle = 'rgba(7, 12, 23, 0.78)';
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillText('Trascina o clicca per spostare la luce', 16, 24);
    } else {
      // Camera, WORLD vs HUD & Y-Sort visualization
      const drawWorld = () => {
        // World floor reference frame
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1.5;
        drawRoundedRectPath(ctx, 48, 38, 424, 224, 10);
        ctx.stroke();

        const blocks = [
          {
            id: 10,
            x: 178,
            y: 124,
            w: 92,
            h: 64,
            rgb: [0.22, 0.74, 0.97] as [number, number, number],
            label: 'ID 10 (y=260)',
          },
          {
            id: 11,
            x: 224,
            y: 162,
            w: 92,
            h: 64,
            rgb: [0.97, 0.45, 0.14] as [number, number, number],
            label: 'ID 11 (y=325)',
          },
        ];
        // When Y-Sort is OFF, draw ID 11 first (wrong overlap if created earlier or lower Z)
        const ordered = camera.ySortEnabled ? blocks : [blocks[1], blocks[0]];
        for (const b of ordered) {
          const eh = 26;
          const lx = 8;
          drawPbeExtrudedRect(ctx, {
            x: b.x,
            y: b.y,
            w: b.w,
            h: b.h,
            radius: 10,
            height: eh,
            leanX: lx,
            shadeFront: 0.62,
            shadeSide: 0.44,
            bevel: 0.45,
            rgb: b.rgb,
            castGroundShadow: true,
            groundShadowAlpha: 0.34,
          });
          // Center label cleanly on the top cap!
          ctx.save();
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 9.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.label, b.x + lx + b.w * 0.5, b.y - eh + b.h * 0.5);
          ctx.restore();
        }
      };

      const drawHudBar = () => {
        drawRoundedRectPath(ctx, 18, 16, 178, 36, 7);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
        ctx.strokeStyle = camera.hudPinned ? '#34d399' : '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.fillText('HP 100 · SCORE 420', 30, 38);
      };

      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.rotate((-camera.rotation * Math.PI) / 180);
      ctx.translate(-W * 0.5 - camera.camX * 0.4, -H * 0.5 - camera.camY * 0.4);
      drawWorld();
      if (!camera.hudPinned) {
        drawHudBar();
      }
      ctx.restore();

      if (camera.hudPinned) {
        drawHudBar();
      }

      drawRoundedRectPath(ctx, 10, H - 30, W - 20, 22, 4);
      ctx.fillStyle = 'rgba(7, 12, 23, 0.8)';
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `Trascina per spostare la camera · HUD: ${camera.hudPinned ? 'PBE_SPACE_HUD' : 'PBE_SPACE_WORLD'} · Y-Sort: ${camera.ySortEnabled ? 'ON' : 'OFF'}`,
        16,
        H - 15,
      );
    }

    ctx.restore();
  }, [mode, extrude, lighting, camera]);

  const updateLightFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(18, Math.min(502, ((e.clientX - rect.left) / rect.width) * 520));
    const y = Math.max(18, Math.min(282, ((e.clientY - rect.top) / rect.height) * 300));
    setLighting((prev) => ({ ...prev, lightX: Math.round(x), lightY: Math.round(y) }));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode === 'lighting') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingLight(true);
      updateLightFromPointer(e);
    } else if (mode === 'camera') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setPanningCamera(true);
      panOriginRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        camX: camera.camX,
        camY: camera.camY,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode === 'lighting' && draggingLight) {
      updateLightFromPointer(e);
    } else if (mode === 'camera' && panningCamera && panOriginRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dx = ((e.clientX - panOriginRef.current.clientX) / rect.width) * 520;
      const dy = ((e.clientY - panOriginRef.current.clientY) / rect.height) * 300;
      const nextX = Math.max(-180, Math.min(180, Math.round(panOriginRef.current.camX - dx * 1.4)));
      const nextY = Math.max(-120, Math.min(120, Math.round(panOriginRef.current.camY - dy * 1.4)));
      setCamera((prev) => ({ ...prev, camX: nextX, camY: nextY }));
    }
  };

  const handleCanvasPointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingLight(false);
    setPanningCamera(false);
    panOriginRef.current = null;
  };

  return (
    <div className="space-y-8" data-testid="interactive-engine-lab">
      <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
        <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
          <span className="font-semibold text-sky-600 dark:text-sky-400">
            Laboratorio Interattivo &amp; Dottore Errori
          </span>
          <span className="text-slate-400 dark:text-slate-600">·</span>
          <span className="text-emerald-700 dark:text-emerald-300">
            100% libero senza accesso Google
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Sperimenta 2.5D, Luci HDR e Camera in tempo reale con codice pronto
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
          Muovi gli slider o trascina direttamente sulla scena: l’anteprima riproduce fedelmente lo shader DirectX 12 (anche con angoli arrotondati e rotazione) e aggiorna all’istante lo script Python verificato da copiare nel tuo gioco.
        </p>
      </header>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-1"
          role="tablist"
          aria-label="Modalità Laboratorio Interattivo"
        >
          {(
            [
              { id: 'extrude', label: '1. Estrusione 2.5D & Angoli', icon: Cuboid },
              { id: 'lighting', label: '2. Luci HDR, Spot & Ombre', icon: Sun },
              { id: 'camera', label: '3. Camera, HUD & Y-Sort', icon: Camera },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'pbe-btn-primary font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            if (mode === 'extrude') setExtrude(DEFAULT_EXTRUDE_PARAMS);
            else if (mode === 'lighting') setLighting(DEFAULT_LIGHTING_PARAMS);
            else setCamera(DEFAULT_CAMERA_PARAMS);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Ripristina parametri</span>
        </button>
      </div>

      {/* Live Canvas + Controls Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        {/* Left: Live Code-Faithful Canvas (exact 26:15 ratio -> 1:1 square pixels!) */}
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#050912] shadow-lg shadow-slate-900/5 dark:shadow-black/40 self-start">
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#080f1d] px-4 py-2.5 font-mono text-xs text-slate-300">
            <span className="text-sky-300 font-semibold">
              {mode === 'extrude'
                ? 'FRectExtrude + FRectRounded'
                : mode === 'lighting'
                  ? lighting.lightKind === 'spot'
                    ? 'FDx12SpotLight + FDx12SetShadows'
                    : 'FDx12PointLight + FDx12SetShadows'
                  : 'FDx12CameraSet + FRectSpace + FDx12SetYSort'}
            </span>
            <span className="text-[11px] text-slate-400">Preview fedele DX12</span>
          </div>
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerEnd}
            onPointerCancel={handleCanvasPointerEnd}
            aria-label="Canvas interattivo del laboratorio PyBitEngine"
            className={`block aspect-[26/15] w-full touch-none ${
              mode === 'lighting' || mode === 'camera'
                ? 'cursor-grab active:cursor-grabbing'
                : ''
            }`}
          />
        </div>

        {/* Right: Parameter Controls */}
        <div className="pbe-card rounded-xl p-5 space-y-4">
          {mode === 'extrude' && (
            <>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Parametri reali di <code className="font-mono text-sky-700 dark:text-sky-300">FRectExtrude</code>
              </div>
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-700 dark:text-slate-300">height (altezza 2.5D px)</span>
                    <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.height} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={72}
                    step={2}
                    value={extrude.height}
                    onChange={(e) => setExtrude((p) => ({ ...p, height: Number(e.target.value) }))}
                    className="w-full accent-sky-500"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-700 dark:text-slate-300">lean_x (spostamento prospettico px)</span>
                    <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.leanX} px</span>
                  </div>
                  <input
                    type="range"
                    min={-36}
                    max={36}
                    step={2}
                    value={extrude.leanX}
                    onChange={(e) => setExtrude((p) => ({ ...p, leanX: Number(e.target.value) }))}
                    className="w-full accent-sky-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-700 dark:text-slate-300">shade_front</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.shadeFront.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1.0}
                      step={0.05}
                      value={extrude.shadeFront}
                      onChange={(e) => setExtrude((p) => ({ ...p, shadeFront: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-700 dark:text-slate-300">shade_side</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.shadeSide.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.95}
                      step={0.05}
                      value={extrude.shadeSide}
                      onChange={(e) => setExtrude((p) => ({ ...p, shadeSide: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-700 dark:text-slate-300">radius</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.radius}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={36}
                      step={2}
                      value={extrude.radius}
                      onChange={(e) => setExtrude((p) => ({ ...p, radius: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-700 dark:text-slate-300">bevel</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.bevel.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.0}
                      step={0.05}
                      value={extrude.bevel}
                      onChange={(e) => setExtrude((p) => ({ ...p, bevel: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-700 dark:text-slate-300">rotation</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{extrude.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-35}
                      max={35}
                      step={5}
                      value={extrude.rotation}
                      onChange={(e) => setExtrude((p) => ({ ...p, rotation: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>
              </div>
              <p className="rounded-lg border border-sky-200 dark:border-sky-500/25 bg-sky-50/70 dark:bg-[#081220] p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <strong className="font-semibold text-sky-700 dark:text-sky-300">Regola C reale: </strong>
                <code>lean_x</code> si misura sempre in <strong>pixel</strong> (es. <code>12.0</code> o <code>-10.0</code>), mai in frazioni come <code>0.3</code>! In <code>pbe_dx12.c</code> l’estrusione resta in coordinate mondo anche quando ruoti il rettangolo.
              </p>
            </>
          )}

          {mode === 'lighting' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Pipeline Luci HDR &amp; Ombre PCF
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLighting((p) => ({ ...p, lightKind: 'point' }))}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      lighting.lightKind === 'point'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    PointLight
                  </button>
                  <button
                    type="button"
                    onClick={() => setLighting((p) => ({ ...p, lightKind: 'spot' }))}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      lighting.lightKind === 'spot'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    SpotLight
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>radius</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{Math.round(lighting.radius * 2.1)} px</span>
                    </div>
                    <input
                      type="range"
                      min={110}
                      max={300}
                      step={10}
                      value={lighting.radius}
                      onChange={(e) => setLighting((p) => ({ ...p, radius: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>ambient</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{lighting.ambient.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.04}
                      max={0.55}
                      step={0.02}
                      value={lighting.ambient}
                      onChange={(e) => setLighting((p) => ({ ...p, ambient: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>intensity</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{lighting.intensity.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={3.0}
                      step={0.1}
                      value={lighting.intensity}
                      onChange={(e) => setLighting((p) => ({ ...p, intensity: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>softness (PCF)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{lighting.softness} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={2}
                      value={lighting.softness}
                      onChange={(e) => setLighting((p) => ({ ...p, softness: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>

                {lighting.lightKind === 'spot' && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>angle_deg (direzione faro)</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{lighting.spotAngleDeg}°</span>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={lighting.spotAngleDeg}
                        onChange={(e) => setLighting((p) => ({ ...p, spotAngleDeg: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <div className="flex justify-between font-mono">
                          <span>inner_deg</span>
                          <span className="text-sky-700 dark:text-sky-300 tabular-nums">{lighting.spotInnerDeg}°</span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={45}
                          step={2}
                          value={lighting.spotInnerDeg}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setLighting((p) => ({
                              ...p,
                              spotInnerDeg: val,
                              spotOuterDeg: Math.max(p.spotOuterDeg, val + 4),
                            }));
                          }}
                          className="w-full accent-sky-500"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-mono">
                          <span>outer_deg</span>
                          <span className="text-sky-700 dark:text-sky-300 tabular-nums">{lighting.spotOuterDeg}°</span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={70}
                          step={2}
                          value={lighting.spotOuterDeg}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setLighting((p) => ({
                              ...p,
                              spotOuterDeg: val,
                              spotInnerDeg: Math.min(p.spotInnerDeg, val - 4),
                            }));
                          }}
                          className="w-full accent-sky-500"
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lighting.shadowsEnabled}
                      onChange={(e) => setLighting((p) => ({ ...p, shadowsEnabled: e.target.checked }))}
                      className="h-4 w-4 accent-sky-500"
                    />
                    <span>Ombre PCF (FDx12SetShadows)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lighting.emissiveUnlit}
                      onChange={(e) => setLighting((p) => ({ ...p, emissiveUnlit: e.target.checked }))}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    <span>Gemma PBE_MATERIAL_UNLIT</span>
                  </label>
                </div>
              </div>
            </>
          )}

          {mode === 'camera' && (
            <>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Camera 2D, <code className="font-mono text-sky-700 dark:text-sky-300">PBE_SPACE_HUD</code> &amp; Y-Sort
              </div>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>camera x</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{camera.camX} px</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={10}
                      value={camera.camX}
                      onChange={(e) => setCamera((p) => ({ ...p, camX: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>camera y</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{camera.camY} px</span>
                    </div>
                    <input
                      type="range"
                      min={-120}
                      max={120}
                      step={10}
                      value={camera.camY}
                      onChange={(e) => setCamera((p) => ({ ...p, camY: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>zoom</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{camera.zoom.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.7}
                      step={0.05}
                      value={camera.zoom}
                      onChange={(e) => setCamera((p) => ({ ...p, zoom: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>rotation</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{camera.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      step={5}
                      value={camera.rotation}
                      onChange={(e) => setCamera((p) => ({ ...p, rotation: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={camera.hudPinned}
                      onChange={(e) => setCamera((p) => ({ ...p, hudPinned: e.target.checked }))}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    <span>Fissa barra HP in PBE_SPACE_HUD (prova a disattivarlo e ruota la camera!)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={camera.ySortEnabled}
                      onChange={(e) => setCamera((p) => ({ ...p, ySortEnabled: e.target.checked }))}
                      className="h-4 w-4 accent-sky-500"
                    />
                    <span>Ordine profondità automatico (FDx12SetYSort)</span>
                  </label>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Real-time Generated Python Code */}
      <CodeBlock
        code={livePythonCode}
        label="Python · Codice generato in tempo reale dai tuoi controlli (pronto da eseguire)"
      />

      {/* ================================================================
          FREE ERROR DOCTOR ("Dottore degli Errori" — 100% senza login!)
         ================================================================ */}
      <section className="space-y-4 border-t border-slate-200/90 dark:border-slate-800/80 pt-7">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Stethoscope className="h-4 w-4" />
            <span>Dottore degli Errori PyBitEngine · Sempre gratuito</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Qualcosa non si vede o ricevi un codice negativo? Diagnosi istantanea
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Seleziona il sintomo che stai vedendo nel tuo gioco per ottenere subito la causa reale nei sorgenti C e il codice corretto.
          </p>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtra sintomi Dottore Errori">
          {DOCTOR_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setDoctorCat(cat.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                doctorCat === cat.id
                  ? 'border-emerald-400 dark:border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          {/* Symptom list */}
          <div className="space-y-2">
            {filteredDoctor.map((item) => {
              const active = item.id === activeDoctor.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedDoctorId(item.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50/70 dark:bg-[#0e192d] shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="font-mono text-[10.5px] font-semibold text-sky-700 dark:text-sky-300">
                    {item.codeOrHint}
                  </div>
                  <div className="mt-1 text-xs font-semibold leading-snug text-slate-900 dark:text-white sm:text-[13px]">
                    <InlineMarkdown text={item.symptom} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Diagnosis detail */}
          <div className="pbe-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
              <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Diagnosi verificata su {activeDoctor.cSourceRef}
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {activeDoctor.codeOrHint}
              </span>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Perché succede
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[13px]">
                  <InlineMarkdown text={activeDoctor.cause} />
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Come risolverlo subito
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[13px]">
                  <InlineMarkdown text={activeDoctor.fixSummary} />
                </p>
              </div>
            </div>

            <CodeBlock code={activeDoctor.fixCode} label="Python · Correzione consigliata" />

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Schede API:</span>
              {activeDoctor.relatedApis.map((api) => (
                <button
                  key={api}
                  type="button"
                  onClick={() => onOpenFunctionByName(api)}
                  className="inline-flex items-center gap-1 rounded border border-sky-300 dark:border-sky-500/35 bg-sky-50 dark:bg-[#0e192b] px-2 py-0.5 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/15 cursor-pointer"
                >
                  <span>{api}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
