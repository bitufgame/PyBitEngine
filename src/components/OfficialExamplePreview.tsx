import { useEffect, useRef, useState } from 'react';
import { Camera, Pause, Play, RotateCcw } from 'lucide-react';
import type { OfficialExampleId } from '../data/officialExamplesTypes';
import {
  EXAMPLE_PREVIEW_CONFIGS,
  exampleHasTextures,
  renderOfficialExampleFrame,
  subscribeTextureReady,
} from '../utils/officialExampleRenderer';

interface ThumbnailProps {
  exampleId: OfficialExampleId;
  title: string;
}

/**
 * Renders a single HiDPI signature frame lazily when near the viewport so mounting
 * all 15 cards never blocks navigation or the main thread.
 */
export function OfficialExampleThumbnail({ exampleId, title }: ThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = EXAMPLE_PREVIEW_CONFIGS[exampleId];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logicalW = 480;
    const logicalH = 270;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);

    let disposed = false;
    let rafId = 0;
    let hasPainted = false;

    const paintNow = () => {
      if (disposed) return;
      hasPainted = true;
      try {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderOfficialExampleFrame(ctx, exampleId, logicalW, logicalH, cfg.signatureTime, cfg.defaultMode);
      } catch {
        // Guard against any browser canvas error so the UI never crashes
      }
    };

    const schedulePaint = () => {
      if (disposed || rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        paintNow();
      });
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            schedulePaint();
            observer?.disconnect();
            observer = null;
          }
        },
        { rootMargin: '240px 0px' }
      );
      observer.observe(canvas);
    } else {
      schedulePaint();
    }

    const unsubscribe = exampleHasTextures(exampleId)
      ? subscribeTextureReady(() => {
          if (hasPainted) {
            schedulePaint();
          }
        })
      : undefined;

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      unsubscribe?.();
    };
  }, [exampleId, cfg.signatureTime, cfg.defaultMode]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#080b14]">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Screenshot reale PyBitEngine DirectX 12 di ${title}: ${cfg.caption}`}
        className="block h-full w-full"
      />
      <span className="pointer-events-none absolute right-2 bottom-2 rounded bg-[#050912]/85 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-200 backdrop-blur-xs">
        Screenshot reale PyBitEngine · DX12
      </span>
    </div>
  );
}

interface LivePlayerProps {
  exampleId: OfficialExampleId;
  fileName: string;
  title: string;
}

/**
 * Interactive animated preview player placed inside the unlocked Official Examples Lab.
 * Includes Play/Pause, Replay, adaptive frame pacing, off-screen pausing, and PNG capture.
 */
export function OfficialExampleLivePlayer({ exampleId, fileName, title }: LivePlayerProps) {
  const cfg = EXAMPLE_PREVIEW_CONFIGS[exampleId];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeMode, setActiveMode] = useState<string>(cfg.defaultMode);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);

  const timeRef = useRef<number>(0);
  const lastFrameRef = useRef<number | null>(null);

  // Reset mode and playback clock cleanly when switching examples
  useEffect(() => {
    setActiveMode(cfg.defaultMode);
    timeRef.current = cfg.signatureTime * 0.25;
    lastFrameRef.current = null;
    setSnapshotNotice(null);
  }, [exampleId, cfg.defaultMode, cfg.signatureTime]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logicalW = 640;
    const logicalH = 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(logicalW * dpr) || canvas.height !== Math.round(logicalH * dpr)) {
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
    }

    const draw = (t: number): number => {
      const t0 = performance.now();
      try {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderOfficialExampleFrame(ctx, exampleId, logicalW, logicalH, t, activeMode);
      } catch {
        // Keep the player resilient if a canvas operation fails
      }
      return performance.now() - t0;
    };

    const usesTextures = exampleHasTextures(exampleId);

    if (!isPlaying) {
      draw(timeRef.current || cfg.signatureTime);
      if (!usesTextures) return;
      return subscribeTextureReady(() => {
        draw(timeRef.current || cfg.signatureTime);
      });
    }

    let disposed = false;
    let isVisible = true;
    let rafId = 0;
    let nextDrawAllowedAt = 0;

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (!isVisible) {
            lastFrameRef.current = null;
          }
        },
        { rootMargin: '120px 0px' }
      );
      observer.observe(canvas);
    }

    const tick = (now: number) => {
      if (disposed) return;
      if (isVisible && !document.hidden && now >= nextDrawAllowedAt) {
        if (lastFrameRef.current !== null) {
          const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
          timeRef.current += dt;
        }
        lastFrameRef.current = now;
        const renderMs = draw(timeRef.current);
        // Adaptive pacing: guarantee the browser always has breathing room on software/low-end GPUs
        nextDrawAllowedAt = now + Math.max(16, renderMs * 2.2);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      lastFrameRef.current = null;
    };
  }, [exampleId, activeMode, isPlaying, cfg.signatureTime]);

  const handleRestart = () => {
    timeRef.current = 0;
    lastFrameRef.current = null;
    if (!isPlaying) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        try {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderOfficialExampleFrame(ctx, exampleId, 640, 360, 0, activeMode);
        } catch {
          // Ignore canvas failure
        }
      }
    }
  };

  const handleCapturePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${exampleId}_anteprima.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setSnapshotNotice('Fotogramma PNG salvato');
      window.setTimeout(() => setSnapshotNotice(null), 2200);
    } catch {
      setSnapshotNotice('Impossibile esportare il PNG in questo browser');
      window.setTimeout(() => setSnapshotNotice(null), 2400);
    }
  };

  return (
    <div className="pbe-card rounded-xl overflow-hidden">
      {/* Interactive 16:9 Stage */}
      <div className="relative aspect-video w-full bg-[#070a12] border-b border-slate-200 dark:border-slate-800">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Screenshot reale PyBitEngine DirectX 12 di ${title}: ${cfg.caption}`}
          className="block h-full w-full"
        />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded bg-[#050912]/85 px-2 py-0.5 font-mono text-[10.5px] font-medium text-sky-200 backdrop-blur-xs">
          Screenshot reale PyBitEngine · DX12
        </span>
      </div>

      {/* Control & Preset Deck */}
      <div className="p-4 space-y-3 bg-slate-50/70 dark:bg-[#090f1a]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Playback & Snapshot Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a] px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-400 dark:hover:border-sky-500/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pausa' : 'Avvia animazione'}</span>
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Riavvia</span>
            </button>
            <button
              type="button"
              onClick={handleCapturePng}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-500/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{snapshotNotice ?? 'Salva foto PNG'}</span>
            </button>
          </div>

          {/* Interactive Script Modes */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Modalità interattive anteprima">
            {cfg.modes.map((m) => {
              const active = activeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveMode(m.id);
                    if (!isPlaying) setIsPlaying(true);
                  }}
                  aria-pressed={active}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/20 text-sky-900 dark:text-sky-100 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.keyHint ? (
                    <span className="font-mono text-[10px] opacity-75 mr-1">[{m.keyHint}]</span>
                  ) : null}
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>{cfg.caption}</span>
          <span className="font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300 shrink-0">
            Screenshot reale eseguito con PyBitEngine DirectX 12 ({fileName})
          </span>
        </div>
      </div>
    </div>
  );
}
