import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Gamepad2,
  GraduationCap,
  Lock,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  DimensionFilter,
  LaneFilter,
  PbeCatalogStats,
  PbeFunction,
  PbeModule,
} from '../types/catalog';
import { GuideChapterId } from '../data/guidesData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { GAME_PROJECTS, GameProjectId } from '../data/gameProjectsData';
import { GAME_PREVIEW_IMAGES } from '../data/gamePreviewImages';
import { GLOSSARY_TERMS } from '../data/glossaryData';
import { DEBUG_CHALLENGES } from '../data/debugChallengesData';
import { OFFICIAL_EXAMPLES } from '../data/officialExamplesData';
import { getAllArenaQuestions } from '../utils/accountPerks';
import {
  LEVEL_UNLOCK_LESSON,
  ProgressionState,
  getFirstUncompletedLesson,
  getGameLockStatus,
  getLessonLockStatus,
  getNextRecommendedAction,
  getOverallProgressMetrics,
  getStudentRankLabel,
  getUnlockedLevel,
  isFunctionUnlocked,
  isLessonUnlocked,
} from '../utils/progressionUnlock';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';
import { LiveEngineShowcase } from './LiveEngineShowcase';
import { LockedGateCard } from './LockedGateCard';

interface HomeViewProps {
  stats: PbeCatalogStats;
  modules: PbeModule[];
  allFunctions: PbeFunction[];
  progression: ProgressionState;
  isCloudSignedIn: boolean;
  onOpenRoadmap: (moduleId?: string | null) => void;
  onExploreModules: (moduleId?: string, lane?: LaneFilter, dimension?: DimensionFilter) => void;
  onStartTutorial: (lessonIndex?: number) => void;
  onOpenGuides: (chapter?: GuideChapterId) => void;
  onOpenGame: (gameId: GameProjectId) => void;
  onOpenPerks: () => void;
  onToggleUnlockAll: () => void;
}

interface ShowcaseScenario {
  id: string;
  label: string;
  requiredLessonIndex: number;
  leftTitle: string;
  leftCode: string;
  rightTitle: string;
  rightCode: string;
  engineNote: string;
  targetModule: string;
}

const SHOWCASE_SCENARIOS: ShowcaseScenario[] = [
  {
    id: 'app',
    label: 'App minima + DX12',
    requiredLessonIndex: 4,
    leftTitle: 'NORMAL · Loop completo eseguibile',
    leftCode: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectZ, FText, FTextZ, FNewKeyEvent, FWindowClose,
    PBE_WINDOWED, EVENT_PRESS, KEY_ESCAPE,
)

win = FWindow(None, "PyBitEngine Demo", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.04, 0.06, 0.10, 1.0)

FRect(1, 140, 120, 96, 96, 0.22, 0.74, 0.97, 1.0); FRectZ(1, 10)
FText(2, 140, 64, "Premi ESC per uscire", "Segoe UI", 28, 1.0, 1.0, 1.0); FTextZ(2, 20)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)  # Il frame loop gira interamente in C / DirectX 12
FDx12Free(dx)`,
    rightTitle: 'NORMAL · Contatore nativo e chiusura sicura',
    rightCode: `from PyBitEngine import FText, FTextCounter, FTextCounterAdd

# TextCounter aggiorna numeri interi in C con il segnaposto "{}"
FText(20, 24, 20, "Punteggio: 0", "Segoe UI", 28, 1.0, 1.0, 1.0)
FTextCounter(20, "Punteggio: {}", value=0)
FTextCounterAdd(20, 250)`,
    engineNote:
      'In pbe_window.c è attivo Per-Monitor DPI Awareness V2 e in pbe_dx12.c lo swapchain gira a triplo buffering senza bloccare Python.',
    targetModule: 'PBE_DX12',
  },
  {
    id: 'extrude',
    label: 'Estrusione 2.5D',
    requiredLessonIndex: 13,
    leftTitle: 'NORMAL · Minimale vs tutti i parametri',
    leftCode: `from PyBitEngine import FRect, FRectExtrude

FRect(10, 220, 180, 120, 90, 0.2, 0.72, 0.96, 1.0)

# 1. Minimale: usa i 4 valori di default del wrapper Python
FRectExtrude(10, 28.0)

# 2. Completo: ogni parametro esplicito e commentato
FRectExtrude(
    10, 28.0,
    lean_x=10.0,       # default: 0.0  (inclinazione 2.5D in pixel)
    shade_front=0.70,  # default: 0.62 (ombreggiatura frontale)
    shade_side=0.42,   # default: 0.45 (ombreggiatura laterale)
    bevel=0.40,        # default: 0.35 (smusso bordi [0.0..1.0])
)`,
    rightTitle: 'NORMAL · Ordinamento di profondità Y-Sort',
    rightCode: `from PyBitEngine import FDx12SetYSort

# Gli oggetti più in basso sullo schermo (Y maggiore)
# vengono disegnati automaticamente davanti a quelli più in alto.
FDx12SetYSort(dx, True)`,
    engineNote:
      'Ogni funzione della libreria documenta sia la firma Python con valori di default sia il comportamento nativo nella DLL.',
    targetModule: 'PBE_RECT',
  },
  {
    id: 'lighting',
    label: 'Luci, Ombre & Bloom',
    requiredLessonIndex: 14,
    leftTitle: 'NORMAL · Illuminazione HDR e ombre dinamiche',
    leftCode: `from PyBitEngine import (
    FDx12SetLighting, FDx12PointLight, FDx12SetShadows,
    FDx12ShadowBlockerAttach, FDx12SetBloom, FDx12SetToneMapping,
    PBE_WORLD_RECT, PBE_TONEMAP_ACES,
)

FDx12SetLighting(dx, True, 0.14, 0.16, 0.24, 0.30)
FDx12PointLight(dx, 1, 420.0, 280.0, 340.0, 2.0, 1.0, 0.75, 0.45, 1.8)
FDx12SetShadows(dx, True, softness=6.0)
FDx12ShadowBlockerAttach(dx, 1, PBE_WORLD_RECT, 10)
FDx12SetBloom(dx, 1, threshold=0.80, intensity=1.2, radius=1.5, soft_knee=0.5)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.1)`,
    rightTitle: 'NORMAL · Orbite in radianti/secondo',
    rightCode: `from PyBitEngine import FWorldOrbit, PBE_WORLD_RECT, PBE_WORLD_SPRITE

# WorldOrbit usa RADIANTI/secondo (1.57 ≈ 90°/s)
FWorldOrbit(PBE_WORLD_RECT, 11, PBE_WORLD_SPRITE, 10, 85.0, 1.57, phase=0.0)`,
    engineNote:
      'Bloom accetta radius in (0, 8] e soft_knee in [0, 1]; WorldOrbit integra radianti al secondo direttamente in C.',
    targetModule: 'PBE_DX12',
  },
  {
    id: 'batch',
    label: 'Batch & MAX (100k)',
    requiredLessonIndex: 17,
    leftTitle: 'NORMAL · BATCH · Generatori FPack*',
    leftCode: `from PyBitEngine import FPackIdRange, FPackGrid, FRectBatch

count = 4_000
ids = FPackIdRange(1, count)
xy  = FPackGrid(count, 16.0, 16.0, 14.0, 14.0, cols=80)

palette = [(0.18, 0.72, 0.96, 1.0), (0.98, 0.56, 0.24, 1.0)]
FRectBatch(ids, xy, (10.0, 10.0), palette)`,
    rightTitle: 'MAX · BATCH · 100.000 Rect a zero allocazioni',
    rightCode: `from PyBitEngine import (
    NewFloats, NewColors, PackGridXY, PackRainbow,
    RectBatchRangeXYFast,
)

N = 100_000
x, y = NewFloats(N), NewFloats(N)
palette = NewColors(24)

PackGridXY(x, y, N, 8.0, 8.0, 4.0, 4.0, 320)
PackRainbow(palette, 24, 0.0, 1.0, 0.85, 1.0, 1.0)
RectBatchRangeXYFast(1, N, x, y, 3.0, 3.0, palette, 24)`,
    engineNote:
      'PackOffsetXY sfrutta AVX-512 / AVX2 / SSE2 in pbe_pack.c; le corsie RangeXYFast caricano direttamente in DX12.',
    targetModule: 'PBE_PACK',
  },
];

interface SkillTier {
  level: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  lessonIndices: number[];
  gameIds: GameProjectId[];
  unlocksSummary: string;
}

const SKILL_TIERS: SkillTier[] = [
  {
    level: 1,
    title: 'Livello 1 · Fondamenta 2D',
    subtitle: 'Finestra, flag, DirectX 12, rettangoli, testi, sprite, linee e prime abitudini veloci.',
    lessonIndices: [0, 1, 2, 3, 4],
    gameIds: [],
    unlocksSummary: 'Sblocca API Base 2D, Catene base e Limiti del Motore',
  },
  {
    level: 2,
    title: 'Livello 2 · Giochi Interattivi 2D, Proporzioni & Game Feel',
    subtitle: 'Input, collisioni, audio, camera, proporzioni multi-PC, stati, JSON, Game Feel e Object Pooling.',
    lessonIndices: [5, 6, 7, 8, 9, 10, 11, 12],
    gameIds: ['game-easy-stars', 'game-medium-labyrinth'],
    unlocksSummary: 'Sblocca Gioco 1 (Facile), Gioco 2 (Medio), Proporzioni Multi-PC e GameDev',
  },
  {
    level: 3,
    title: 'Livello 3 · 2.5D, Luci, Ombre e Acqua',
    subtitle: 'Estrusione 2.5D, Y-Sort, luci HDR, ombre PCF, riflessi, bloom, orbite e budget GPU.',
    lessonIndices: [13, 14, 15, 16],
    gameIds: [],
    unlocksSummary: 'Sblocca API 2.5D/HDR e la Guida Effetti Visivi & Post-Processing',
  },
  {
    level: 4,
    title: 'Livello 4 · Batch, MAX e Ottimizzazione Estrema',
    subtitle: 'Migliaia di oggetti in GPU, MAX zero-GC, profiler DX12, Spatial Hash Grid e debug pro.',
    lessonIndices: [17, 18, 19, 20],
    gameIds: ['game-hard-shadows'],
    unlocksSummary: 'Sblocca Gioco 3 (Difficile), corsie MAX/BATCH e Ottimizzazione Estrema',
  },
];

export function HomeView({
  stats,
  modules,
  allFunctions,
  progression,
  isCloudSignedIn,
  onOpenRoadmap,
  onExploreModules,
  onStartTutorial,
  onOpenGuides,
  onOpenGame,
  onOpenPerks,
  onToggleUnlockAll,
}: HomeViewProps) {
  const [activeScenarioId, setActiveScenarioId] = useState<string>(SHOWCASE_SCENARIOS[0].id);

  const metrics = useMemo(() => getOverallProgressMetrics(progression), [progression]);
  const unlockedLevel = useMemo(() => getUnlockedLevel(progression), [progression]);
  const rankLabel = useMemo(() => getStudentRankLabel(progression), [progression]);
  const nextAction = useMemo(() => getNextRecommendedAction(progression), [progression]);

  const unlockedCountByModule = useMemo(() => {
    const map = new Map<string, number>();
    for (const fn of allFunctions) {
      if (isFunctionUnlocked(progression, fn)) {
        map.set(fn.module, (map.get(fn.module) ?? 0) + 1);
      }
    }
    return map;
  }, [allFunctions, progression]);

  const totalUnlockedFunctions = useMemo(() => {
    let sum = 0;
    unlockedCountByModule.forEach((v) => {
      sum += v;
    });
    return sum;
  }, [unlockedCountByModule]);

  const totalArenaQuizCount = useMemo(
    () => getAllArenaQuestions(allFunctions).length,
    [allFunctions]
  );
  const totalDebugChallengeCount = DEBUG_CHALLENGES.length + allFunctions.length;

  const activeScenario =
    SHOWCASE_SCENARIOS.find((s) => s.id === activeScenarioId) ?? SHOWCASE_SCENARIOS[0];
  const scenarioUnlocked =
    progression.unlockAll ||
    progression.completedLessons.includes(activeScenario.requiredLessonIndex);
  const scenarioReqLesson = TUTORIAL_LESSONS[activeScenario.requiredLessonIndex];

  const handlePrimaryAction = () => {
    if (nextAction.kind === 'game' && nextAction.gameId) {
      onOpenGame(nextAction.gameId);
      return;
    }
    if (nextAction.kind === 'lesson' && typeof nextAction.lessonIndex === 'number') {
      onStartTutorial(nextAction.lessonIndex);
      return;
    }
    onOpenRoadmap(null);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-14 px-4 py-7 sm:px-6 lg:py-10">
      {/* Flagship Studio Hero — Editorial Copy + Bespoke Engine Visual & Live Mastery Dock */}
      <section className="pbe-hero-surface overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-stretch">
          <div className="flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  PyBitEngine · Accademia Progressiva
                </span>
                <span className="hidden text-slate-300 dark:text-slate-700 sm:inline" aria-hidden="true">·</span>
                <span className="text-slate-600 dark:text-slate-400">Solo Python base richiesto</span>
              </div>

              <h1 className="text-balance text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[44px] lg:leading-[1.07]">
                Impara PyBitEngine{' '}
                <span className="bg-gradient-to-r from-sky-600 via-cyan-500 to-sky-500 dark:from-sky-300 dark:via-cyan-200 dark:to-sky-400 bg-clip-text text-transparent">
                  nell’ordine giusto
                </span>
                , sbloccando ogni livello.
              </h1>

              <p className="max-w-2xl text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 sm:text-base sm:leading-relaxed">
                Nessun concetto buttato lì prima del tempo: ogni lezione del Tutorial si conclude con
                una verifica rapida di 1 domanda. Completando le basi sblocchi automaticamente le
                lezioni successive, i{' '}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  3 giochi progressivi
                </strong>{' '}
                (Facile, Medio, Difficile), le guide avanzate e tutte le{' '}
                <span className="font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-300">
                  {stats.totalFunctions.toLocaleString('it-IT')}
                </span>{' '}
                funzioni della libreria.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="pbe-btn-primary inline-flex max-w-full items-center gap-2 rounded-lg px-5 py-3 text-left text-sm font-semibold sm:shrink-0 sm:whitespace-nowrap cursor-pointer"
                >
                  {nextAction.kind === 'game' ? (
                    <Gamepad2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <BookOpen className="h-4 w-4 shrink-0" />
                  )}
                  <span>{nextAction.shortLabel}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenGuides('games')}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300/90 dark:border-slate-700/90 bg-white/90 dark:bg-[#0e1626]/90 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 transition-all hover:border-sky-400 dark:hover:border-sky-500/50 hover:bg-white dark:hover:bg-slate-800/90 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <Gamepad2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span>3 Giochi Progressivi</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenGuides('lab')}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-400/60 dark:border-emerald-500/40 bg-emerald-50/90 dark:bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-900 dark:text-emerald-200 transition-all hover:border-emerald-500 hover:bg-emerald-100/90 dark:hover:bg-emerald-500/20 cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Lab 2.5D &amp; Luci</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenGuides('glossary')}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-400 transition-colors hover:text-sky-700 dark:hover:text-sky-300 cursor-pointer"
                >
                  <span>Glossario ({GLOSSARY_TERMS.length})</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Clean architectural fact strip anchoring the left column */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-200/80 dark:border-slate-800/80 pt-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              <span>{stats.totalModules} moduli C / DirectX 12</span>
              <span className="hidden text-slate-300 dark:text-slate-700 sm:inline" aria-hidden="true">·</span>
              <span>{TUTORIAL_LESSONS.length} lezioni con verifica</span>
              <span className="hidden text-slate-300 dark:text-slate-700 sm:inline" aria-hidden="true">·</span>
              <span>Corsie NORMAL &amp; MAX 100k</span>
            </div>
          </div>

          {/* Unified Code-Faithful Live DX12 Stage + Live Mastery Dock */}
          <div className="pbe-stage-frame flex flex-col overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-700/70 bg-white dark:bg-[#080d17]">
            {/* Live Interactive Code-Faithful DirectX 12 Canvas Showcase */}
            <LiveEngineShowcase
              initialScene="extrude-lights"
              compact
              onOpenLab={() => onOpenGuides('lab')}
            />

            {/* Compact Live Mastery Header + Circular Progress Ring */}
            <div className="flex items-center justify-between gap-4 border-t border-slate-800/90 bg-gradient-to-r from-[#081020] via-[#0b1528] to-[#0a192f] px-4 py-3.5 sm:px-5">
              <div className="min-w-0 space-y-0.5">
                <div className="font-mono text-[10.5px] font-semibold text-sky-300">
                  Il tuo avanzamento · DirectX 12 Native C
                </div>
                <div className="font-display text-base font-bold leading-snug tracking-normal text-white sm:text-lg">
                  {rankLabel}
                </div>
                <p className="truncate text-xs text-slate-300">
                  Prossimo: {nextAction.shortLabel}
                </p>
              </div>

              {/* Circular SVG Progress Ring */}
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10">
                <svg
                  className="h-14 w-14 -rotate-90"
                  viewBox="0 0 64 64"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="rgba(255,255,255,0.18)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke={metrics.percent === 100 ? '#34d399' : '#38bdf8'}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 26}`}
                    strokeDashoffset={`${2 * Math.PI * 26 * (1 - metrics.percent / 100)}`}
                    className="transition-[stroke-dashoffset] duration-300"
                  />
                </svg>
                <span className="absolute font-mono text-xs font-bold tabular-nums text-white">
                  {metrics.percent}%
                </span>
              </div>
            </div>

            {/* Clean hairline-divided telemetry dock */}
            <div className="divide-y divide-slate-200/85 dark:divide-slate-800/85 bg-white dark:bg-[#080d17]">
              <div className="grid grid-cols-3 divide-x divide-slate-200/85 dark:divide-slate-800/85 py-3 text-center font-mono tabular-nums">
                <div className="px-2">
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {metrics.completedLessonsCount}/{metrics.totalLessons}
                  </div>
                  <div className="mt-0.5 font-sans text-[11px] text-slate-600 dark:text-slate-400">
                    Lezioni
                  </div>
                </div>
                <div className="px-2">
                  <div className="text-base font-bold text-emerald-700 dark:text-emerald-300">
                    {metrics.completedGamesCount}/{metrics.totalGames}
                  </div>
                  <div className="mt-0.5 font-sans text-[11px] text-slate-600 dark:text-slate-400">
                    Giochi
                  </div>
                </div>
                <div className="px-2">
                  <div className="text-base font-bold text-sky-700 dark:text-sky-300">
                    {totalUnlockedFunctions.toLocaleString('it-IT')}
                  </div>
                  <div className="mt-0.5 font-sans text-[11px] text-slate-600 dark:text-slate-400">
                    API attive
                  </div>
                </div>
              </div>

              {/* 4-Level Unlock Status Row */}
              <div className="grid grid-cols-2 gap-x-5 gap-y-2 px-4 py-3.5 text-xs sm:px-5">
                {([1, 2, 3, 4] as const).map((lvl) => {
                  const open = unlockedLevel >= lvl;
                  const reqLesson = LEVEL_UNLOCK_LESSON[lvl];
                  return (
                    <div
                      key={lvl}
                      className="flex items-center justify-between gap-2 py-0.5"
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          open
                            ? 'text-emerald-800 dark:text-emerald-200'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {open ? (
                          <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
                        )}
                        <span>Livello {lvl}</span>
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          open
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-500'
                        }`}
                      >
                        {open ? 'Attivo' : `Lez. ${String(reqLesson).padStart(2, '0')}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Palestra & Bonus Editorial Spotlight Band */}
      <section className="pbe-card overflow-hidden rounded-2xl flex flex-col justify-between gap-5 p-6 sm:p-7">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 dark:border-sky-500/35 bg-sky-50 dark:bg-sky-500/12 text-sky-600 dark:text-sky-400">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
              <span className="font-semibold text-sky-700 dark:text-sky-300">
                {isCloudSignedIn
                  ? 'Palestra & Bonus attivi · Grazie per l’accesso!'
                  : 'Palestra & Bonus · 100% gratuiti con Account Google'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-600 dark:text-slate-400">
                {totalArenaQuizCount.toLocaleString('it-IT')} Quiz · {totalDebugChallengeCount.toLocaleString('it-IT')} Sfide Debug · Calcolatore RAM/VRAM · {OFFICIAL_EXAMPLES.length} Esempi Ufficiali · 3 Giochi Bonus · 6 Trucchi
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isCloudSignedIn
                ? `Allenati su tutte le ${stats.totalFunctions.toLocaleString('it-IT')} funzioni della libreria, risolvi le ${totalDebugChallengeCount.toLocaleString('it-IT')} Sfide «Trova il Bug!», dimensiona la scena col Calcolatore RAM/VRAM & Limiti Runtime e studia i ${OFFICIAL_EXAMPLES.length} esempi ufficiali riga per riga.`
                : `Puoi usare subito il Laboratorio 2.5D & Luci, il Dottore degli Errori e i quiz/debug di assaggio anche senza accedere. Accedendo gratis con Google sblocchi tutte le ${totalDebugChallengeCount.toLocaleString('it-IT')} Sfide Debug, il Calcolatore RAM/VRAM, i ${totalArenaQuizCount.toLocaleString('it-IT')} quiz e i ${OFFICIAL_EXAMPLES.length} esempi ufficiali.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pl-0 sm:pl-[54px]">
          <button
            type="button"
            onClick={onOpenPerks}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-sky-300 dark:border-sky-500/45 bg-sky-50 dark:bg-sky-500/14 px-4 py-2 text-xs font-semibold text-sky-800 dark:text-sky-200 transition-all hover:bg-sky-100 dark:hover:bg-sky-500/24 hover:border-sky-400 dark:hover:border-sky-400/60 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isCloudSignedIn ? 'Apri la Palestra' : 'Prova la Palestra'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Interactive 4-Level Unlock Tree & 3 Progressive Games */}
      <section className="space-y-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
              Progressione in 4 livelli
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              Mappa Interattiva di Sblocco · {TUTORIAL_LESSONS.length} Lezioni +{' '}
              {GAME_PROJECTS.length} Giochi Progressivi
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Clicca una lezione disponibile per studiare e completare la verifica finale. Le
              lezioni e i giochi con il lucchetto mostrano esattamente quale base devi prima
              completare.
            </p>
            <button
              type="button"
              onClick={() => onOpenRoadmap(null)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap pt-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Apri Percorso completo ({stats.totalFunctions.toLocaleString('it-IT')} API)</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Architectural 4-Level Step Strip */}
          <div className="hidden shrink-0 items-center gap-2 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] px-3.5 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300 lg:flex">
            <span>Lv.1 2D</span>
            <span className="text-slate-400 dark:text-slate-600">→</span>
            <span>Lv.2 Giochi</span>
            <span className="text-slate-400 dark:text-slate-600">→</span>
            <span>Lv.3 2.5D</span>
            <span className="text-slate-400 dark:text-slate-600">→</span>
            <span className="font-semibold text-sky-700 dark:text-sky-300">Lv.4 MAX</span>
          </div>
        </div>

        {/* De-nested Architectural Level Tiers (clean top hairlines instead of boxes-inside-boxes) */}
        <div className="space-y-9">
          {SKILL_TIERS.map((tier) => {
            const tierOpen = unlockedLevel >= tier.level || tier.level === 1;
            const completedInTier = tier.lessonIndices.filter((idx) =>
              progression.completedLessons.includes(idx)
            ).length;
            const tierPct = Math.round((completedInTier / Math.max(1, tier.lessonIndices.length)) * 100);
            const tierDone = completedInTier === tier.lessonIndices.length;
            const tierGames = GAME_PROJECTS.filter((g) => tier.gameIds.includes(g.id));

            return (
              <div
                key={tier.level}
                className="space-y-4 border-t border-slate-200/90 dark:border-slate-800/85 pt-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold tabular-nums ${
                        tierDone
                          ? 'border-emerald-500/45 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : tierOpen
                            ? 'border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/12 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0b111d] text-slate-500 dark:text-slate-500'
                      }`}
                    >
                      0{tier.level}
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {tier.title}
                        </h3>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                            tierDone
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : unlockedLevel >= tier.level
                                ? 'text-sky-700 dark:text-sky-300'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {unlockedLevel >= tier.level ? (
                            <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-500" />
                          )}
                          <span>
                            {completedInTier}/{tier.lessonIndices.length} lezioni
                          </span>
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400">{tier.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-1.5 sm:items-end">
                    <div className="text-xs font-mono text-sky-700 dark:text-sky-300/90">{tier.unlocksSummary}</div>
                    <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-200/85 dark:bg-slate-800/90">
                      <div
                        className={`h-full transition-all duration-300 ${
                          tierDone
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : 'bg-gradient-to-r from-sky-500 to-cyan-400'
                        }`}
                        style={{ width: `${tierPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Lesson nodes — clean tactile single-level cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {tier.lessonIndices.map((idx) => {
                    const lesson = TUTORIAL_LESSONS[idx];
                    const completed = progression.completedLessons.includes(idx);
                    const unlocked = isLessonUnlocked(progression, idx);
                    const isNextFrontier = unlocked && !completed;
                    const lockStatus = getLessonLockStatus(progression, idx);

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => onStartTutorial(idx)}
                        className={`group flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          completed
                            ? 'border-emerald-300/90 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/[0.08] hover:border-emerald-400 dark:hover:border-emerald-400/60'
                            : isNextFrontier
                              ? 'border-sky-400/75 dark:border-sky-400/55 bg-sky-50/90 dark:bg-sky-500/[0.12] shadow-sm shadow-sky-500/10 hover:-translate-y-0.5 hover:border-sky-500 dark:hover:border-sky-400/80'
                              : 'pbe-card hover:border-slate-300 dark:hover:border-slate-700 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                            <span
                              className={
                                completed
                                  ? 'font-bold text-emerald-700 dark:text-emerald-300'
                                  : isNextFrontier
                                    ? 'font-bold text-sky-700 dark:text-sky-300'
                                    : 'text-slate-500 dark:text-slate-500'
                              }
                            >
                              Lez. {String(lesson.index).padStart(2, '0')}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span
                              className={
                                completed
                                  ? 'text-emerald-700 dark:text-emerald-300/90'
                                  : isNextFrontier
                                    ? 'font-semibold text-sky-800 dark:text-sky-200'
                                    : 'text-slate-500 dark:text-slate-500'
                              }
                            >
                              {completed
                                ? 'Completata'
                                : isNextFrontier
                                  ? 'Pronta ora'
                                  : lockStatus.shortBadge}
                            </span>
                          </div>
                          <div
                            className={`text-[13px] font-semibold leading-snug ${
                              unlocked ? 'text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {lesson.title}
                          </div>
                        </div>

                        <div className="mt-0.5 shrink-0">
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          ) : isNextFrontier ? (
                            <Play className="h-4 w-4 text-sky-600 dark:text-sky-400 transition-transform group-hover:translate-x-0.5" />
                          ) : (
                            <Lock className="h-4 w-4 text-slate-400 dark:text-slate-600" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Integrated Progressive Game Milestones with real DX12 screenshots */}
                {tierGames.length > 0 && (
                  <div className="grid grid-cols-1 gap-3.5 border-t border-slate-200/90 dark:border-slate-800/80 pt-4 md:grid-cols-2">
                    {tierGames.map((game) => {
                      const status = getGameLockStatus(progression, game);
                      const completed = progression.completedGames.includes(game.id);
                      const preview = GAME_PREVIEW_IMAGES[game.id];
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => onOpenGame(game.id)}
                          className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all cursor-pointer sm:flex-row ${
                            completed
                              ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-500/8 hover:border-emerald-400/60'
                              : status.unlocked
                                ? 'border-amber-500/45 bg-amber-500/8 hover:border-amber-400/70'
                                : 'border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-[#080d17] sm:w-44">
                            <img
                              src={preview.src}
                              alt={preview.alt}
                              className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                                status.unlocked ? 'opacity-100' : 'opacity-50 grayscale-[45%]'
                              }`}
                            />
                            <div className="absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-md bg-[#050912]/80 backdrop-blur-xs">
                              {completed ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              ) : status.unlocked ? (
                                <Gamepad2 className="h-3.5 w-3.5 text-amber-300" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 text-slate-300" />
                              )}
                            </div>
                            <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded bg-[#050912]/80 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-sky-200 backdrop-blur-xs">
                              Screenshot reale DX12
                            </span>
                          </div>

                          <div className="flex min-w-0 flex-1 flex-col justify-center space-y-1 p-3.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px]">
                              <span className="font-semibold text-amber-700 dark:text-amber-300">
                                Gioco {game.order} · {game.tierLabel}
                              </span>
                              <span className="text-slate-400 dark:text-slate-600">·</span>
                              <span
                                className={
                                  completed
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : status.unlocked
                                      ? 'text-sky-700 dark:text-sky-300'
                                      : 'text-slate-500 dark:text-slate-500'
                                }
                              >
                                {completed
                                  ? 'Completato'
                                  : status.unlocked
                                    ? 'Sbloccato'
                                    : status.shortBadge}
                              </span>
                            </div>
                            <div className="font-display text-sm font-bold text-slate-900 dark:text-white leading-snug">
                              {game.title}
                            </div>
                            <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              <InlineMarkdown text={game.summary} />
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Lock-Aware Code Showcase (Unlocks progressively with Tutorial) */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Confronto codice dal vivo (si sblocca mentre avanzi)
            </h2>
            <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">
              Ogni esempio qui sotto resta bloccato finché non completi la lezione che ne spiega le
              basi, così non vedi mai codice misterioso prima del momento giusto.
            </p>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-1"
            role="tablist"
            aria-label="Scenari di esempio PyBitEngine"
          >
            {SHOWCASE_SCENARIOS.map((sc) => {
              const active = sc.id === activeScenario.id;
              const scOpen =
                progression.unlockAll ||
                progression.completedLessons.includes(sc.requiredLessonIndex);
              return (
                <button
                  key={sc.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveScenarioId(sc.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-100/80 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {!scOpen && <Lock className="h-3 w-3 text-slate-500 dark:text-slate-500" />}
                  <span>{sc.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {scenarioUnlocked ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <CodeBlock code={activeScenario.leftCode} label={activeScenario.leftTitle} />
              <CodeBlock code={activeScenario.rightCode} label={activeScenario.rightTitle} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#0b111d] px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300">
              <span>
                <strong className="font-semibold text-sky-700 dark:text-sky-300">Dettaglio dai sorgenti C:</strong>{' '}
                {activeScenario.engineNote}
              </span>
              <button
                type="button"
                onClick={() => onExploreModules(activeScenario.targetModule, 'all')}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono font-medium text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 cursor-pointer"
              >
                <span>Apri {activeScenario.targetModule}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <LockedGateCard
            compact
            kicker="Esempio bloccato per coerenza di studio"
            title={`"${activeScenario.label}" si sblocca dopo la Lezione ${String(scenarioReqLesson.index).padStart(2, '0')}`}
            status={{
              unlocked: false,
              shortBadge: `Dopo Lez. ${String(scenarioReqLesson.index).padStart(2, '0')}`,
              reason: `Completa la Lezione ${String(scenarioReqLesson.index).padStart(2, '0')} (**${scenarioReqLesson.title}**) per capire ogni funzione usata in questo esempio.`,
              requirements: [
                {
                  kind: 'lesson',
                  id: `lesson-${scenarioReqLesson.index}`,
                  label: `Lezione ${String(scenarioReqLesson.index).padStart(2, '0')} · ${scenarioReqLesson.title}`,
                  met: false,
                  lessonIndex: activeScenario.requiredLessonIndex,
                },
              ],
              nextAction: (() => {
                const targetLessonIdx = Math.min(
                  getFirstUncompletedLesson(progression),
                  activeScenario.requiredLessonIndex
                );
                const pad = String(targetLessonIdx).padStart(2, '0');
                return {
                  kind: 'lesson' as const,
                  lessonIndex: targetLessonIdx,
                  label: `Vai alla Lezione ${pad}`,
                  shortLabel: `Lez. ${pad}`,
                };
              })(),
            }}
            onGoToLesson={onStartTutorial}
            onGoToGame={onOpenGame}
            onUnlockAll={onToggleUnlockAll}
          />
        )}
      </section>

      {/* Lock-Aware 12-Module Matrix */}
      <section className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
              Architettura modulare C / DX12
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tutti i 13 moduli della libreria ({totalUnlockedFunctions.toLocaleString('it-IT')} /{' '}
              {stats.totalFunctions.toLocaleString('it-IT')} funzioni sbloccate)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Ogni funzione si apre automaticamente non appena completi la lezione o il livello che
              ti dà le basi per usarla senza errori.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600 dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span>Corsia NORMAL sempre prioritaria per chi inizia</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((m) => {
            const unlockedInMod = unlockedCountByModule.get(m.id) ?? 0;
            const hasAnyUnlocked = unlockedInMod > 0;
            const modPct =
              m.counts.total > 0 ? Math.round((unlockedInMod / m.counts.total) * 100) : 0;

            return (
              <div
                key={m.id}
                className="pbe-card pbe-card-interactive flex flex-col justify-between gap-4 rounded-xl p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onExploreModules(m.id, 'all')}
                      className="font-mono text-base font-bold text-slate-900 dark:text-white hover:text-sky-700 dark:hover:text-sky-300 transition-colors text-left cursor-pointer"
                    >
                      {m.id}
                    </button>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                      {hasAnyUnlocked ? (
                        <Unlock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Lock className="h-3 w-3 text-slate-500 dark:text-slate-500" />
                      )}
                      <span className={hasAnyUnlocked ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-500'}>
                        {unlockedInMod}/{m.counts.total} sbloccate
                      </span>
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">{m.title}</div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    <InlineMarkdown text={m.summary} />
                  </p>
                </div>

                <div className="space-y-3 border-t border-slate-200/85 dark:border-slate-800/80 pt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800/90">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all duration-300"
                      style={{ width: `${modPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    <span>
                      NORMAL {m.counts.normal + m.counts.normalBatch} · MAX{' '}
                      {m.counts.max + m.counts.maxBatch}
                    </span>
                    <span className="text-slate-500 dark:text-slate-500">{m.dll}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRoadmap(m.id)}
                      className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 transition-colors hover:border-emerald-400/60 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      <span className="truncate">Percorso modulo</span>
                      <Compass className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExploreModules(m.id, 'all', 'all')}
                      className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0e1626] px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-sky-400 dark:hover:border-sky-500/45 hover:bg-sky-50 dark:hover:bg-[#131e33] hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      <span className="truncate tabular-nums">Catalogo ({m.counts.total})</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
