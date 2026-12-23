import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  Compass,
  Gauge,
  Gamepad2,
  GitBranch,
  HelpCircle,
  Lightbulb,
  Lock,
  Monitor,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  COMMON_PITFALLS,
  EFFECT_RECIPES,
  ENGINE_LIMITS,
  GAMEDEV_GUIDES,
  GuideChapterId,
  PERFORMANCE_LADDER,
  PROPORTIONS_VIEWPORT_CODE,
} from '../data/guidesData';
import { GAME_PROJECTS, GameProjectId } from '../data/gameProjectsData';
import {
  filterGlossaryTerms,
  getGlossaryCounts,
  GLOSSARY_CATEGORY_META,
  GlossaryAccess,
  GlossaryCategory,
} from '../data/glossaryData';
import {
  GOAL_WORKFLOWS,
  searchWorkflows,
  WORKFLOW_CATEGORY_META,
  WorkflowCategory,
} from '../data/workflowsData';
import {
  ProgressionState,
  getGameLockStatus,
  getGuideChapterLockStatus,
  getWorkflowLockStatus,
  isLessonUnlocked,
} from '../utils/progressionUnlock';
import {
  computeResponsiveViewport,
  MONITOR_PRESETS,
  ScalingStrategy,
} from '../utils/viewportMath';
import { CodeBlock } from './CodeBlock';
import { GameProjectsSection } from './GameProjectsSection';
import { InlineMarkdown } from './InlineMarkdown';
import { InteractiveEngineLab } from './InteractiveEngineLab';
import { LockedGateCard } from './LockedGateCard';

interface GuidesViewProps {
  activeChapter: GuideChapterId;
  progression: ProgressionState;
  isCloudSignedIn: boolean;
  selectedGameId: GameProjectId;
  initialGlossaryQuery?: string;
  selectedWorkflowId?: string;
  onSelectChapter: (chapter: GuideChapterId) => void;
  onSelectGame: (gameId: GameProjectId) => void;
  onCompleteGame: (gameId: GameProjectId) => void;
  onSelectWorkflow?: (workflowId: string) => void;
  onOpenModule: (moduleId: string, dimension?: 'all' | '2d' | '2.5d' | 'core') => void;
  onOpenFunctionByName: (fnName: string) => void;
  onStartTutorial: (lessonIndex: number) => void;
  onSearchApi: (query: string) => void;
  onOpenProgress: () => void;
  onUnlockAll: () => void;
}

const CHAPTERS: Array<{
  id: GuideChapterId;
  title: string;
  shortDesc: string;
  icon: typeof Sparkles;
}> = [
  {
    id: 'games',
    title: '3 Giochi Progressivi',
    shortDesc: 'Facile (2D), Medio (Camera + Labirinto), Difficile (2.5D + Ombre + Batch)',
    icon: Gamepad2,
  },
  {
    id: 'lab',
    title: 'Laboratorio 2.5D, Luci & Errori',
    shortDesc: 'Sandbox interattiva con codice live + Dottore degli Errori (sempre libero)',
    icon: SlidersHorizontal,
  },
  {
    id: 'glossary',
    title: 'Glossario Tecnico Completo',
    shortDesc: 'Render, Frame, Pixel, GPU, Shader, HWND, PBE_OK, SDF e tutto da zero',
    icon: BookMarked,
  },
  {
    id: 'workflows',
    title: 'Cosa Vuoi Creare? (Catene)',
    shortDesc: 'Tutte le funzioni da unire in ordine: luci su testo, ombre, HUD, collisioni',
    icon: GitBranch,
  },
  {
    id: 'proportions',
    title: 'Proporzioni su Qualsiasi PC',
    shortDesc: 'Simulatore Multi-Monitor, DPI v2, 16:9 / 21:9 / 4K e HUD',
    icon: Monitor,
  },
  {
    id: 'gamedev',
    title: 'Fondamentali per Fare Giochi',
    shortDesc: 'Stati, input fluido, collisioni anti-tunneling e prestazioni',
    icon: Compass,
  },
  {
    id: 'effects',
    title: 'Effetti Grafici 2D & 2.5D',
    shortDesc: 'Luci, ombre PCF, riflessi, estrusione 2.5D, bloom, camera',
    icon: Sparkles,
  },
  {
    id: 'limits',
    title: 'Limiti Reali & Trappole Comuni',
    shortDesc: 'Tabella limiti C verificati + errori tipici da evitare',
    icon: ShieldAlert,
  },
];

const STRATEGY_INFO: Array<{
  id: ScalingStrategy;
  label: string;
  formula: string;
  whenToUse: string;
}> = [
  {
    id: 'fit',
    label: 'Fit Uniforme (Consigliato)',
    formula: 'zoom = min(w / 1280, h / 720)',
    whenToUse:
      'Garantisce che tutta la tua area di design 1280×720 sia SEMPRE visibile senza mai tagliare nulla, su 4:3, 16:9 e 21:9.',
  },
  {
    id: 'fixed-height',
    label: 'Altezza Fissa (Ultrawide)',
    formula: 'zoom = h / 720',
    whenToUse:
      'Ideale per platformer, RPG e shooter: mantiene l’altezza visibile identica e sfrutta tutto il monitor 21:9 mostrando più mondo ai lati.',
  },
  {
    id: 'pixel-perfect',
    label: 'Pixel-Art Intero',
    formula: 'zoom = max(1, floor(min(w/W, h/H)))',
    whenToUse:
      'Usalo con SPRITE_NEAREST per giochi pixel-art: scala solo per multipli interi (1×, 2×, 3×) evitando pixel irregolari.',
  },
];

export function GuidesView({
  activeChapter,
  progression,
  isCloudSignedIn,
  selectedGameId,
  initialGlossaryQuery = '',
  selectedWorkflowId,
  onSelectChapter,
  onSelectGame,
  onCompleteGame,
  onSelectWorkflow,
  onOpenModule,
  onOpenFunctionByName,
  onStartTutorial,
  onSearchApi,
  onOpenProgress,
  onUnlockAll,
}: GuidesViewProps) {
  const [workflowQuery, setWorkflowQuery] = useState<string>('');
  const [workflowCategory, setWorkflowCategory] = useState<WorkflowCategory | 'all'>('all');
  const [localWorkflowId, setLocalWorkflowId] = useState<string>(
    selectedWorkflowId ?? GOAL_WORKFLOWS[0].id
  );
  const [selectedEffectId, setSelectedEffectId] = useState<string>(EFFECT_RECIPES[0].id);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('fhd');
  const [strategy, setStrategy] = useState<ScalingStrategy>('fit');
  const [designRes, setDesignRes] = useState<'720p' | 'pixel'>('720p');
  const [glossaryQuery, setGlossaryQuery] = useState<string>(initialGlossaryQuery);
  const [glossaryCategory, setGlossaryCategory] = useState<GlossaryCategory | 'all'>('all');
  const [glossaryAccess, setGlossaryAccess] = useState<GlossaryAccess | 'all'>('all');
  const glossaryCounts = useMemo(() => getGlossaryCounts(), []);

  useEffect(() => {
    if (selectedWorkflowId) {
      setLocalWorkflowId(selectedWorkflowId);
      setWorkflowQuery('');
      setWorkflowCategory('all');
    }
  }, [selectedWorkflowId]);

  useEffect(() => {
    if (initialGlossaryQuery) {
      setGlossaryQuery(initialGlossaryQuery);
      setGlossaryCategory('all');
    }
  }, [initialGlossaryQuery]);

  const filteredWorkflows = useMemo(
    () => searchWorkflows(workflowQuery, workflowCategory),
    [workflowQuery, workflowCategory]
  );

  const activeWorkflow = useMemo(() => {
    const inFiltered = filteredWorkflows.find((w) => w.id === localWorkflowId);
    if (inFiltered) return inFiltered;
    if (filteredWorkflows.length > 0) return filteredWorkflows[0];
    return GOAL_WORKFLOWS.find((w) => w.id === localWorkflowId) ?? GOAL_WORKFLOWS[0];
  }, [filteredWorkflows, localWorkflowId]);

  const handleChooseWorkflow = (wfId: string) => {
    setLocalWorkflowId(wfId);
    onSelectWorkflow?.(wfId);
  };

  const filteredGlossary = useMemo(() => {
    const matches = filterGlossaryTerms(glossaryQuery, glossaryCategory, glossaryAccess);
    if (isCloudSignedIn) return matches;
    // Keep base (unlocked) terms ahead of locked account terms for guests
    return [...matches].sort((a, b) => {
      if (a.access === b.access) return 0;
      return a.access === 'base' ? -1 : 1;
    });
  }, [glossaryQuery, glossaryCategory, glossaryAccess, isCloudSignedIn]);

  const activeEffect = useMemo(
    () => EFFECT_RECIPES.find((e) => e.id === selectedEffectId) ?? EFFECT_RECIPES[0],
    [selectedEffectId]
  );

  const selectedPreset = useMemo(
    () => MONITOR_PRESETS.find((p) => p.id === selectedPresetId) ?? MONITOR_PRESETS[2],
    [selectedPresetId]
  );

  const designW = designRes === '720p' ? 1280 : 480;
  const designH = designRes === '720p' ? 720 : 270;

  const vpResult = useMemo(
    () =>
      computeResponsiveViewport(
        selectedPreset.width,
        selectedPreset.height,
        strategy,
        designW,
        designH
      ),
    [selectedPreset, strategy, designW, designH]
  );

  const liveSnippet = useMemo(() => {
    const formulaLine =
      strategy === 'fit'
        ? `zoom = min(w / ${designW}.0, h / ${designH}.0)`
        : strategy === 'fixed-height'
          ? `zoom = h / ${designH}.0`
          : `base = min(w / ${designW}.0, h / ${designH}.0); zoom = float(max(1, int(base))) if base >= 1.0 else base`;
    return `# Calcolato per ${selectedPreset.label} (DPI ${selectedPreset.dpiPercent}%) · Strategia: ${strategy}
# ${formulaLine}
FDx12CameraZoom(dx, ${vpResult.zoom})
FDx12CameraLookAt(dx, ${vpResult.cameraCenterX}, ${vpResult.cameraCenterY})  # centro mondo ${designW}x${designH}
# HUD ancorato ai bordi finestra (${selectedPreset.width}x${selectedPreset.height}): margine=${vpResult.hudMarginPx}px, font=${vpResult.hudFontPx}px`;
  }, [selectedPreset, strategy, designW, designH, vpResult]);

  // SVG viewport preview proportions (fixed 480x270 preview frame scaled cleanly)
  const svgMetrics = useMemo(() => {
    const maxW = 440;
    const maxH = 210;
    const scale = Math.min(maxW / vpResult.screenWidth, maxH / vpResult.screenHeight);
    const monW = Math.round(vpResult.screenWidth * scale);
    const monH = Math.round(vpResult.screenHeight * scale);
    const monX = Math.round((480 - monW) * 0.5);
    const monY = Math.round((240 - monH) * 0.5);

    const desW = Math.round(vpResult.designBoxScreenW * scale);
    const desH = Math.round(vpResult.designBoxScreenH * scale);
    const desX = Math.round(monX + (monW - desW) * 0.5);
    const desY = Math.round(monY + (monH - desH) * 0.5);

    return { monX, monY, monW, monH, desX, desY, desW, desH };
  }, [vpResult]);

  const activeChapterMeta =
    CHAPTERS.find((c) => c.id === activeChapter) ?? CHAPTERS[0];
  const activeChapterLock = useMemo(
    () => getGuideChapterLockStatus(progression, activeChapter),
    [progression, activeChapter]
  );
  const activeWorkflowLock = useMemo(
    () => getWorkflowLockStatus(progression, activeWorkflow),
    [progression, activeWorkflow]
  );
  const unlockedGamesCount = useMemo(
    () => GAME_PROJECTS.filter((g) => getGameLockStatus(progression, g.id).unlocked).length,
    [progression]
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Mobile chapter picker */}
      <div className="mb-5 lg:hidden">
        <label htmlFor="mobile-guide-select" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
          Sezione guida &amp; giochi
        </label>
        <select
          id="mobile-guide-select"
          value={activeChapter}
          onChange={(e) => onSelectChapter(e.target.value as GuideChapterId)}
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700/90 bg-slate-50 dark:bg-[#0d1422] px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
        >
          {CHAPTERS.map((ch) => {
            const st = getGuideChapterLockStatus(progression, ch.id);
            return (
              <option key={ch.id} value={ch.id}>
                {st.unlocked ? '' : '🔒 '}
                {ch.title}
                {st.unlocked ? '' : ` (${st.shortBadge})`}
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[276px_minmax(0,1fr)]">
        {/* Desktop left chapter sidebar */}
        <aside className="hidden lg:block" aria-label="Capitoli guide PyBitEngine">
          <div className="sticky top-20 space-y-4">
            <div className="px-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Guide &amp; 3 Giochi Progressivi</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-500">
                Ogni capitolo si sblocca completando le basi del Tutorial. Giochi sbloccati:{' '}
                <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {unlockedGamesCount}/{GAME_PROJECTS.length}
                </span>
                .
              </p>
            </div>

            <nav className="space-y-1.5">
              {CHAPTERS.map((ch) => {
                const Icon = ch.icon;
                const active = activeChapter === ch.id;
                const chLock = getGuideChapterLockStatus(progression, ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSelectChapter(ch.id)}
                    className={`flex w-full items-start justify-between gap-2 rounded-lg border px-3 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-[#121c2e] text-slate-900 dark:text-white'
                        : chLock.unlocked
                          ? 'border-transparent text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-800 hover:bg-slate-100 dark:hover:bg-[#0d1422] hover:text-slate-950 dark:hover:text-white'
                          : 'border-transparent text-slate-500 dark:text-slate-500 hover:border-slate-200 dark:hover:border-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-[#0b111d] hover:text-slate-800 dark:hover:text-slate-300'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          active
                            ? 'text-sky-600 dark:text-sky-400'
                            : chLock.unlocked
                              ? 'text-slate-600 dark:text-slate-400'
                              : 'text-slate-400 dark:text-slate-600'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold leading-snug">{ch.title}</div>
                        <div className="mt-0.5 text-[11.5px] leading-snug text-slate-600 dark:text-slate-400">
                          {chLock.unlocked ? ch.shortDesc : `Bloccato · ${chLock.shortBadge}`}
                        </div>
                      </div>
                    </div>
                    {!chLock.unlocked && (
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main right content */}
        <main className="min-w-0 space-y-8">
          {!activeChapterLock.unlocked && (
            <LockedGateCard
              kicker="Guida bloccata · Sblocco progressivo"
              title={activeChapterMeta.title}
              status={activeChapterLock}
              onGoToLesson={onStartTutorial}
              onGoToGame={(gameId) => {
                onSelectGame(gameId);
                onSelectChapter('games');
              }}
              onUnlockAll={onUnlockAll}
            />
          )}

          {/* ============================================================
              CHAPTER 0: 3 PROGRESSIVE GAME PROJECTS (EASY -> MEDIUM -> HARD)
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'games' && (
            <GameProjectsSection
              progression={progression}
              isCloudSignedIn={isCloudSignedIn}
              selectedGameId={selectedGameId}
              onSelectGame={onSelectGame}
              onCompleteGame={onCompleteGame}
              onGoToLesson={onStartTutorial}
              onOpenFunctionByName={onOpenFunctionByName}
              onOpenProgress={onOpenProgress}
              onUnlockAll={onUnlockAll}
            />
          )}

          {/* ============================================================
              CHAPTER 0A: FREE INTERACTIVE 2.5D/LIGHTS/CAMERA LAB & ERROR DOCTOR
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'lab' && (
            <InteractiveEngineLab onOpenFunctionByName={onOpenFunctionByName} />
          )}

          {/* ============================================================
              CHAPTER 1: GOAL WORKFLOWS ("COSA VUOI CREARE? · CATENE COMPLETE")
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'workflows' && (
            <div className="space-y-7">
              <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">Cosa Vuoi Creare?</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                    {GOAL_WORKFLOWS.length} catene complete multi-modulo
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">Passaggi in ordine esatto</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Trova tutte le funzioni che servono insieme, nell’ordine giusto
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  In PyBitEngine molte funzionalità coinvolgono più moduli insieme (per esempio per
                  illuminare un testo servono <code className="font-mono text-sky-700 dark:text-sky-300">FDx12SetLighting</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">FDx12PointLight</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">FTextSpace</code> e{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">FTextMaterial</code>). Scegli qui sotto
                  l’obiettivo che vuoi ottenere per vedere subito tutti i passaggi collegati, gli
                  errori più comuni e il codice pronto.
                </p>
              </header>

              {/* Search by Italian goal + Category filter */}
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="relative w-full xl:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-400" />
                  <input
                    type="text"
                    value={workflowQuery}
                    onChange={(e) => setWorkflowQuery(e.target.value)}
                    placeholder="Cerca obiettivo (es. illuminare testo, ombre)..."
                    aria-label="Cerca un obiettivo PyBitEngine"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500/70"
                  />
                </div>

                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-1"
                  role="group"
                  aria-label="Filtra catene per categoria"
                >
                  <button
                    type="button"
                    aria-pressed={workflowCategory === 'all'}
                    onClick={() => setWorkflowCategory('all')}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      workflowCategory === 'all'
                        ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                    }`}
                  >
                    Tutti ({GOAL_WORKFLOWS.length})
                  </button>
                  {(Object.keys(WORKFLOW_CATEGORY_META) as WorkflowCategory[]).map((cat) => {
                    const meta = WORKFLOW_CATEGORY_META[cat];
                    const active = workflowCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setWorkflowCategory(cat)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? `bg-slate-200 dark:bg-slate-700/90 ${meta.accentText}`
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Workflow Selector Bar (keeps active blueprint immediately above the fold) */}
              {filteredWorkflows.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-6 py-10 text-center space-y-2.5">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Nessuna catena trovata per “{workflowQuery}”
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setWorkflowQuery('');
                      setWorkflowCategory('all');
                    }}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Mostra tutti gli obiettivi
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className="flex flex-wrap gap-2"
                    role="tablist"
                    aria-label="Seleziona obiettivo da realizzare"
                  >
                    {filteredWorkflows.map((wf) => {
                      const active = wf.id === activeWorkflow.id;
                      const catMeta = WORKFLOW_CATEGORY_META[wf.category];
                      const wfLock = getWorkflowLockStatus(progression, wf);
                      return (
                        <button
                          key={wf.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => handleChooseWorkflow(wf.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-400 dark:border-emerald-500/55 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-white'
                              : wfLock.unlocked
                                ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                                : 'border-slate-200/90 dark:border-slate-800/80 bg-slate-50 dark:bg-[#080d17] text-slate-500 dark:text-slate-500 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-800 dark:hover:text-slate-300'
                          }`}
                        >
                          {!wfLock.unlocked && <Lock className="h-3 w-3 shrink-0 text-slate-500 dark:text-slate-500" />}
                          <span className={`font-mono text-[10.5px] ${catMeta.accentText}`}>
                            {wf.dimension}
                          </span>
                          <span>{wf.shortTitle}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Workflow Full Blueprint OR Lock Gate */}
                  {!activeWorkflowLock.unlocked ? (
                    <LockedGateCard
                      kicker={`Catena bloccata · Livello ${activeWorkflow.difficulty}`}
                      title={activeWorkflow.title}
                      status={activeWorkflowLock}
                      onGoToLesson={onStartTutorial}
                      onGoToGame={(gameId) => {
                        onSelectGame(gameId);
                        onSelectChapter('games');
                      }}
                      onUnlockAll={onUnlockAll}
                    />
                  ) : (
                  <article className="space-y-6">
                    <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-4">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {activeWorkflow.dimension}
                          </span>
                          <span className="text-slate-400 dark:text-slate-600">·</span>
                          <span className="text-slate-600 dark:text-slate-400">Livello: {activeWorkflow.difficulty}</span>
                          <span className="text-slate-400 dark:text-slate-600">·</span>
                          <span className="text-sky-700 dark:text-sky-300">
                            Moduli: {activeWorkflow.modulesInvolved.join(' + ')}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{activeWorkflow.title}</h2>
                        <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          <strong className="font-semibold text-emerald-700 dark:text-emerald-300">Obiettivo: </strong>
                          {activeWorkflow.studentGoal}
                        </p>
                      </div>

                      {/* Why 1 single function isn't enough */}
                      <div className="rounded-lg border border-sky-200 dark:border-sky-500/25 bg-sky-50/70 dark:bg-[#081220] p-4 space-y-1.5">
                        <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                          Perché una sola funzione non basta (logica della libreria)
                        </div>
                        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          <InlineMarkdown text={activeWorkflow.whyStepsMatter} />
                        </p>
                      </div>

                      {/* Ordered Cross-Module Steps with Clickable API Jump Buttons */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Catena di passaggi nell’ordine esatto
                          </h3>
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            Clicca qualsiasi funzione blu per aprire subito la sua scheda completa
                          </span>
                        </div>

                        <ol className="space-y-3">
                          {activeWorkflow.steps.map((step) => (
                            <li
                              key={step.order}
                              className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] p-4 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <div className="flex items-baseline gap-2.5">
                                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    PASSO 0{step.order}
                                  </span>
                                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {step.phase}
                                  </span>
                                </div>
                                {step.optional && (
                                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                                    Opzionale
                                  </span>
                                )}
                              </div>

                              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[13px]">
                                <InlineMarkdown text={step.role} />
                              </p>

                              {/* Clickable API buttons */}
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                {step.apis.map((apiName) => (
                                  <button
                                    key={apiName}
                                    type="button"
                                    onClick={() => onOpenFunctionByName(apiName)}
                                    className="inline-flex items-center gap-1 rounded border border-sky-300 dark:border-sky-500/35 bg-sky-50 dark:bg-[#0e192b] px-2.5 py-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 transition-colors hover:border-sky-400 hover:bg-sky-100 dark:hover:bg-sky-500/15 hover:text-sky-950 dark:hover:text-white cursor-pointer"
                                  >
                                    <span>{apiName}</span>
                                    <ArrowUpRight className="h-3 w-3 opacity-80" />
                                  </button>
                                ))}
                              </div>

                              <p className="border-t border-slate-200/80 dark:border-slate-800/70 pt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                                  Cosa succede se lo salti:{' '}
                                </strong>
                                <InlineMarkdown text={step.why} />
                              </p>
                            </li>
                          ))}
                        </ol>
                      </div>

                      {/* Troubleshooting ("Se non vedi il risultato") */}
                      <div className="rounded-lg border border-amber-200 dark:border-amber-500/25 bg-amber-50/75 dark:bg-[#12100d] p-4 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                          <HelpCircle className="h-4 w-4" />
                          <span>Se non ottieni il risultato aspettato, controlla questo</span>
                        </div>
                        <div className="space-y-2.5">
                          {activeWorkflow.troubleshooting.map((item, idx) => (
                            <div
                              key={idx}
                              className="rounded-md border border-amber-200 dark:border-amber-500/15 bg-white/90 dark:bg-[#0c0b09] p-3 space-y-1 text-xs"
                            >
                              <div className="font-semibold text-amber-900 dark:text-amber-200">
                                Problema: <InlineMarkdown text={item.symptom} />
                              </div>
                              <div className="leading-relaxed text-slate-700 dark:text-slate-300">
                                <strong className="text-emerald-700 dark:text-emerald-300">Soluzione: </strong>
                                <InlineMarkdown text={item.fix} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Complete Ready-to-Run Python Example */}
                    <CodeBlock code={activeWorkflow.code} label={activeWorkflow.codeTitle} />
                  </article>
                  )}
                </>
              )}
            </div>
          )}

          {/* ============================================================
              CHAPTER 0B: INTERACTIVE BEGINNER GLOSSARY & CS CONCEPTS
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'glossary' && (
            <div className="space-y-7">
              <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">Glossario Tecnico Completo</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                    {glossaryCounts.total} termini da zero (nulla dato per scontato)
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {isCloudSignedIn
                      ? 'Tutti sbloccati con Account Google'
                      : `${glossaryCounts.base} liberi · ${glossaryCounts.account} extra con Account Google`}
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Dizionario definitivo di ogni singola parola tecnica
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  Non diamo nulla per scontato: dalle basi assolute come{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Render</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Frame</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Pixel</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">GPU</code> e{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Sprite</code> fino ai dettagli avanzati come{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Shader</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">ABI C</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">SoA</code>,{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Atlas SDF</code> e{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">Rollback Atomico</code>.
                </p>
              </header>

              {/* Guest Progressive Unlock Notice */}
              {!isCloudSignedIn && (
                <div className="pbe-card flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold text-sky-700 dark:text-sky-300">
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        Glossario Base aperto ({glossaryCounts.base}/{glossaryCounts.total} termini) · {glossaryCounts.account} termini tecnici avanzati con Account Google
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Tutte le parole essenziali (Render, Frame, Pixel, GPU, DirectX 12, Sprite, Camera, HWND, PBE_OK, Delta Time, Hitbox…) sono sempre libere. Accedendo gratis con Google sblocchi la spiegazione completa di tutti i {glossaryCounts.total} termini tecnici!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenProgress}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer sm:self-center"
                  >
                    <span>Sblocca tutto gratis con Google</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Live Search, Category Filter & Access Filter */}
              <div className="space-y-3">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="relative w-full xl:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-400" />
                    <input
                      type="text"
                      value={glossaryQuery}
                      onChange={(e) => setGlossaryQuery(e.target.value)}
                      placeholder="Cerca (render, frame, pixel, shader, HWND...)"
                      aria-label="Cerca nel glossario PyBitEngine"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] py-2.5 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500/70"
                    />
                  </div>

                  <div
                    className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-1"
                    role="group"
                    aria-label="Filtra glossario per categoria"
                  >
                    <button
                      type="button"
                      aria-pressed={glossaryCategory === 'all'}
                      onClick={() => setGlossaryCategory('all')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        glossaryCategory === 'all'
                          ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                      }`}
                    >
                      Tutti ({glossaryCounts.total})
                    </button>
                    {(
                      Object.keys(GLOSSARY_CATEGORY_META) as GlossaryCategory[]
                    ).map((cat) => {
                      const meta = GLOSSARY_CATEGORY_META[cat];
                      const active = glossaryCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setGlossaryCategory(cat)}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? `bg-slate-200 dark:bg-slate-700/90 ${meta.accentText}`
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                          }`}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Access level filter & matching count */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  <div>
                    Mostrati <strong className="text-slate-800 dark:text-slate-200">{filteredGlossary.length}</strong> di{' '}
                    {glossaryCounts.total} termini tecnici
                  </div>
                  <div className="inline-flex items-center gap-1" role="group" aria-label="Filtra per disponibilità">
                    {(
                      [
                        { id: 'all', label: 'Tutti' },
                        { id: 'base', label: `Base liberi (${glossaryCounts.base})` },
                        { id: 'account', label: `Avanzati Account (${glossaryCounts.account})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={glossaryAccess === opt.id}
                        onClick={() => setGlossaryAccess(opt.id)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          glossaryAccess === opt.id
                            ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Glossary Cards */}
              {filteredGlossary.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-6 py-10 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Nessun termine trovato per “{glossaryQuery}”
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryQuery('');
                      setGlossaryCategory('all');
                      setGlossaryAccess('all');
                    }}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Mostra tutti i termini
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {filteredGlossary.map((item) => {
                    const catMeta = GLOSSARY_CATEGORY_META[item.category];
                    const isLockedForGuest = !isCloudSignedIn && item.access === 'account';

                    if (isLockedForGuest) {
                      return (
                        <article
                          key={item.id}
                          className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700/90 bg-slate-50/80 dark:bg-[#0a101b] p-5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5">
                              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Lock className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                                <span><InlineMarkdown text={item.term} /></span>
                              </h2>
                              <span className={`font-mono text-[11px] font-semibold ${catMeta.accentText}`}>
                                {catMeta.label}
                              </span>
                            </div>
                            {item.aliases.length > 0 && (
                              <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                                Parole chiave: {item.aliases.slice(0, 4).join(' · ')}
                              </p>
                            )}
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              Spiegazione semplice, uso pratico in PyBitEngine e dettaglio tecnico C/GPU disponibili gratuitamente accedendo con il tuo Account Google.
                            </p>
                          </div>

                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={onOpenProgress}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
                            >
                              <span>Accedi con Google per leggere la scheda</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </article>
                      );
                    }

                    return (
                      <article
                        key={item.id}
                        className="pbe-card rounded-xl p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-2.5">
                          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white"><InlineMarkdown text={item.term} /></h2>
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className={`font-semibold ${catMeta.accentText}`}>
                              {catMeta.label}
                            </span>
                            {item.access === 'account' && (
                              <span className="text-emerald-700 dark:text-emerald-300">· Account</span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            In parole semplici
                          </div>
                          <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                            <InlineMarkdown text={item.simpleMeaning} />
                          </p>
                        </div>

                        <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-3 space-y-1">
                          <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                            Come lo usi in PyBitEngine
                          </div>
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <InlineMarkdown text={item.inPyBitEngine} />
                          </p>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          <strong className="font-semibold text-slate-700 dark:text-slate-300">Dettaglio tecnico: </strong>
                          <InlineMarkdown text={item.technicalNote} />
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================
              CHAPTER 1: VISUAL EFFECTS GUIDE (2D & 2.5D)
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'effects' && (
            <div className="space-y-7">
              <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">Guida Effetti Grafici</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">7 ricette complete 2D &amp; 2.5D</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">DirectX 12 nativo</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Come creare effetti grafici spettacolari in PyBitEngine
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  Ogni effetto è spiegato in modo semplice partendo da come funziona in GPU, con
                  passi ordinati, codice Python completo e funzionante, consigli pratici, avvertenze
                  e limiti reali dei sorgenti C.
                </p>
              </header>

              {/* Effect Selector Tabs */}
              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label="Seleziona effetto grafico"
              >
                {EFFECT_RECIPES.map((eff) => {
                  const active = eff.id === activeEffect.id;
                  return (
                    <button
                      key={eff.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedEffectId(eff.id)}
                      className={`rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-950 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-[11px] mr-1.5 text-fuchsia-700 dark:text-fuchsia-300">
                        {eff.dimension}
                      </span>
                      <span>{eff.title.split(':')[0].split('(')[0].trim()}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Effect Deep-Dive */}
              <article className="space-y-6">
                <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                      <span
                        className={
                          activeEffect.dimension === '2.5D'
                            ? 'font-semibold text-fuchsia-700 dark:text-fuchsia-300'
                            : 'font-semibold text-sky-700 dark:text-sky-300'
                        }
                      >
                        {activeEffect.dimension}
                      </span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-slate-600 dark:text-slate-400">Livello: {activeEffect.difficulty}</span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-slate-600 dark:text-slate-400">Modulo: {activeEffect.relatedModule}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenModule(
                          activeEffect.relatedModule,
                          activeEffect.dimension === '2.5D' ? '2.5d' : '2d'
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 cursor-pointer"
                    >
                      <span>Apri tutte le API in {activeEffect.relatedModule}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">{activeEffect.title}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      <InlineMarkdown text={activeEffect.subtitle} />
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200/90 dark:border-slate-800/80 bg-slate-50 dark:bg-[#080d17] p-4 space-y-1.5">
                    <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                      Come funziona sotto il cofano (semplice)
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      <InlineMarkdown text={activeEffect.howItWorks} />
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Passi consigliati in ordine
                    </div>
                    <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {activeEffect.steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                            0{idx + 1}.
                          </span>
                          <span className="leading-relaxed">
                            <InlineMarkdown text={step} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {/* Working Code Example */}
                <CodeBlock code={activeEffect.code} label={activeEffect.codeTitle} />

                {/* Structured Tips / Warnings / Limits */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/25 bg-sky-50/60 dark:bg-[#0a131c] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <Lightbulb className="h-3.5 w-3.5" />
                      <span>Consigli pratici</span>
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeEffect.tips.map((t, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                          <span><InlineMarkdown text={t} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-amber-200 dark:border-amber-500/25 bg-amber-50/75 dark:bg-[#12100d] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Avvertenze</span>
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeEffect.warnings.map((w, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" />
                          <span><InlineMarkdown text={w} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                      <Gauge className="h-3.5 w-3.5" />
                      <span>Limiti e intervalli C</span>
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeEffect.limits.map((l, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400" />
                          <span><InlineMarkdown text={l} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Quick API jump buttons */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/90 dark:border-slate-800/80 pt-4 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Funzioni chiave di questa guida:</span>
                  {activeEffect.relatedApis.map((api) => (
                    <button
                      key={api}
                      type="button"
                      onClick={() => onSearchApi(api)}
                      className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1 font-mono text-sky-700 dark:text-sky-300 transition-colors hover:border-sky-500/50 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      {api}
                    </button>
                  ))}
                </div>
              </article>
            </div>
          )}

          {/* ============================================================
              CHAPTER 2: PROPORTIONS & MULTI-PC SCALING GUIDE + SIMULATOR
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'proportions' && (
            <div className="space-y-7">
              <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">Guida Proporzioni &amp; Multi-PC</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">720p · 1080p · 1440p · 4K · Ultrawide 21:9 · DPI v2</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Far girare il tuo gioco con proporzioni perfette su qualsiasi PC
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  Su Windows esistono portatili 1366×768, monitor 1080p, schermi 4K con zoom DPI
                  al 150% e ultrawide 21:9. Perché <code className="font-mono text-sky-700 dark:text-sky-300">pbe_window.dll</code>{' '}
                  attiva <strong>Per-Monitor DPI Awareness V2</strong>, il gioco riceve sempre i
                  pixel fisici reali senza sfocature. La regola d’oro è semplice: <strong>progetta
                  il mondo in una risoluzione logica fissa (es. 1280×720)</strong> e lascia che{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">FDx12CameraZoom</code> scali il mondo in
                  GPU mentre l’HUD si ancora ai bordi su <code className="font-mono text-sky-700 dark:text-sky-300">WINDOW_RESIZE</code>.
                </p>
              </header>

              {/* Interactive Multi-PC Viewport Simulator */}
              <section className="pbe-card rounded-xl p-5 sm:p-6 space-y-5" aria-label="Simulatore proporzioni Multi-PC">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Simulatore interattivo Multi-Monitor &amp; DPI
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Seleziona il PC del giocatore e la strategia di scaling per vedere subito lo
                      zoom della camera, l’area di gioco visibile e il codice PyBitEngine esatto.
                    </p>
                  </div>

                  {/* Base design resolution switcher */}
                  <div
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-1 self-start"
                    role="group"
                    aria-label="Risoluzione di design"
                  >
                    <button
                      type="button"
                      onClick={() => setDesignRes('720p')}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                        designRes === '720p'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Design 1280×720
                    </button>
                    <button
                      type="button"
                      onClick={() => setDesignRes('pixel')}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                        designRes === 'pixel'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Pixel-Art 480×270
                    </button>
                  </div>
                </div>

                {/* Monitor preset buttons */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    1. Scegli il monitor del giocatore:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MONITOR_PRESETS.map((preset) => {
                      const active = preset.id === selectedPreset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setSelectedPresetId(preset.id)}
                          aria-pressed={active}
                          className={`rounded-md border px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-sky-500/60 bg-sky-100/80 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Strategy buttons */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    2. Scegli la strategia di adattamento:
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                    {STRATEGY_INFO.map((st) => {
                      const active = st.id === strategy;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setStrategy(st.id)}
                          aria-pressed={active}
                          className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-[#101c30] text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-semibold">{st.label}</div>
                          <div className="mt-1 font-mono text-[11px] text-sky-700 dark:text-sky-300">
                            {st.formula}
                          </div>
                          <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                            {st.whenToUse}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Visual Blueprint + Computed Metrics */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-center">
                  {/* SVG Schematic of Monitor vs Virtual Design Canvas */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#060910] p-3">
                    <svg
                      viewBox="0 0 480 240"
                      className="h-auto w-full"
                      role="img"
                      aria-label={`Schema proporzioni per ${selectedPreset.label} con strategia ${strategy}`}
                    >
                      {/* Outer monitor frame */}
                      <rect
                        x={svgMetrics.monX}
                        y={svgMetrics.monY}
                        width={svgMetrics.monW}
                        height={svgMetrics.monH}
                        rx="4"
                        fill="#0f172a"
                        stroke="#475569"
                        strokeWidth="1.5"
                      />
                      {/* Clip design area inside monitor */}
                      <defs>
                        <clipPath id="pbe-mon-clip">
                          <rect
                            x={svgMetrics.monX}
                            y={svgMetrics.monY}
                            width={svgMetrics.monW}
                            height={svgMetrics.monH}
                            rx="4"
                          />
                        </clipPath>
                      </defs>
                      <g clipPath="url(#pbe-mon-clip)">
                        {/* Virtual design area */}
                        <rect
                          x={svgMetrics.desX}
                          y={svgMetrics.desY}
                          width={svgMetrics.desW}
                          height={svgMetrics.desH}
                          fill="rgba(56, 189, 248, 0.14)"
                          stroke="#38bdf8"
                          strokeWidth="1.5"
                          strokeDasharray="5 3"
                        />
                        {/* Center crosshair (CameraLookAt) */}
                        <circle
                          cx={svgMetrics.monX + svgMetrics.monW / 2}
                          cy={svgMetrics.monY + svgMetrics.monH / 2}
                          r="4"
                          fill="#f59e0b"
                        />
                        {/* Top-left & Top-right HUD anchors */}
                        <rect
                          x={svgMetrics.monX + 8}
                          y={svgMetrics.monY + 8}
                          width={Math.max(24, Math.round(svgMetrics.monW * 0.18))}
                          height="10"
                          rx="2"
                          fill="#34d399"
                          fillOpacity="0.85"
                        />
                        <rect
                          x={svgMetrics.monX + svgMetrics.monW - Math.max(32, Math.round(svgMetrics.monW * 0.22)) - 8}
                          y={svgMetrics.monY + 8}
                          width={Math.max(32, Math.round(svgMetrics.monW * 0.22))}
                          height="10"
                          rx="2"
                          fill="#34d399"
                          fillOpacity="0.85"
                        />
                      </g>

                      {/* Labels */}
                      <text
                        x="240"
                        y="234"
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        Monitor: {selectedPreset.width}×{selectedPreset.height} ({selectedPreset.aspect}) · Area sicura {designW}×{designH} (blu) · HUD ancorato (verde)
                      </text>
                    </svg>
                  </div>

                  {/* Tabular Live Metrics */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">FDx12CameraZoom</div>
                        <div className="mt-0.5 text-xl font-bold text-sky-600 dark:text-sky-400">
                          {vpResult.zoom}×
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">Scala HUD / Font</div>
                        <div className="mt-0.5 text-xl font-bold text-emerald-700 dark:text-emerald-300">
                          {vpResult.hudScale}× ({vpResult.hudFontPx}px)
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">Mondo visibile</div>
                        <div className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
                          {vpResult.visibleWorldWidth}×{vpResult.visibleWorldHeight}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">Margine extra lati</div>
                        <div className="mt-0.5 text-base font-bold text-amber-700 dark:text-amber-300">
                          {vpResult.extraWorldLeftRight >= 0
                            ? `+${vpResult.extraWorldLeftRight} px/lato`
                            : `${vpResult.extraWorldLeftRight} px (taglio)`}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      <strong className="text-slate-800 dark:text-slate-200">{selectedPreset.label}:</strong>{' '}
                      <InlineMarkdown text={selectedPreset.note} />
                    </p>
                  </div>
                </div>

                <CodeBlock
                  code={liveSnippet}
                  label="Parametri calcolati in tempo reale per questo PC"
                  compact
                />
              </section>

              {/* 4 Golden Rules of Multi-PC Games */}
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="pbe-card rounded-lg p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Compass className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <span>1. Separa sempre Mondo e HUD</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    Il mondo di gioco (<code className="font-mono text-sky-700 dark:text-sky-300">PBE_SPACE_WORLD</code>)
                    usa coordinate fisse del tuo livello (es. 0..1280 × 0..720) e viene scalato
                    gratuitamente dalla GPU tramite <code className="font-mono text-sky-700 dark:text-sky-300">FDx12CameraZoom</code>.
                    L’interfaccia (<code className="font-mono text-emerald-700 dark:text-emerald-300">PBE_SPACE_HUD</code>)
                    si ancora invece agli angoli reali{' '}
                    <code className="font-mono text-sky-700 dark:text-sky-300">(0, 0)</code> e{' '}
                    <code className="font-mono text-sky-700 dark:text-sky-300">(w - margin, h - margin)</code> dentro{' '}
                    <code className="font-mono text-sky-700 dark:text-sky-300">WINDOW_RESIZE</code>.
                  </p>
                </div>

                <div className="pbe-card rounded-lg p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Monitor className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span>2. Usa FDx12ScreenToWorld per il Mouse</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    Le callback mouse ricevono pixel della finestra reale. Non confrontare mai
                    direttamente <code className="font-mono text-amber-700 dark:text-amber-300">(mx, my)</code> con le
                    coordinate di un personaggio! Convertili sempre con{' '}
                    <code className="font-mono text-sky-700 dark:text-sky-300">wx, wy = FDx12ScreenToWorld(dx, mx, my)</code>:
                    funzionerà identicamente su 720p, 4K, zoom e camera shake.
                  </p>
                </div>

                <div className="pbe-card rounded-lg p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Lightbulb className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>3. Riempi sempre oltre i bordi (Overdraw)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    Su monitor 21:9 (ultrawide) o 4:3, l’area visibile ai lati o sopra/sotto supera
                    leggermente <code className="font-mono text-sky-700 dark:text-sky-300">1280×720</code>. Estendi il pavimento/sfondo di almeno ±300 px oltre i
                    bordi dell’arena (oppure usa <code className="font-mono text-sky-700 dark:text-sky-300">FDx12CameraBounds</code>)
                    così nessun monitor vedrà mai bande vuote indesiderate.
                  </p>
                </div>

                <div className="pbe-card rounded-lg p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <AlertTriangle className="h-4 w-4 text-fuchsia-700 dark:text-fuchsia-300" />
                    <span>4. Pixel-Art vs Giochi HD</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    Per giochi HD/vettoriali usa <code className="font-mono text-sky-700 dark:text-sky-300">Fit Uniforme</code>{' '}
                    o <code className="font-mono text-sky-700 dark:text-sky-300">Altezza Fissa</code> (i font SDF e le
                    linee vettoriali restano nitidissimi a 4K). Per la pixel-art attiva{' '}
                    <code className="font-mono text-amber-700 dark:text-amber-300">SPRITE_NEAREST</code> su ogni sprite e
                    usa lo zoom intero (<code className="font-mono text-sky-700 dark:text-sky-300">int(min(sx, sy))</code>).
                  </p>
                </div>
              </section>

              {/* Complete Copy-Pasteable ViewportManager Example */}
              <section className="space-y-2.5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Template pronto all’uso: classe <code className="font-mono text-sky-700 dark:text-sky-300">ViewportManager</code>
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Copia questo schema all’inizio di qualsiasi gioco PyBitEngine: gestisce resize
                    dinamico, monitor 4K/DPI 150%, ultrawide 21:9, clic mouse preciso e toggle
                    fullscreen con F11.
                  </p>
                </div>
                <CodeBlock
                  code={PROPORTIONS_VIEWPORT_CODE}
                  label="Python · Gioco completo proporzionato su qualsiasi PC (NORMAL)"
                />
              </section>
            </div>
          )}

          {/* ============================================================
              CHAPTER 3: GAME DEV FUNDAMENTALS
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'gamedev' && (
            <div className="space-y-8">
              <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">Fondamentali per Fare Giochi</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">Architettura, Input, Collisioni &amp; Prestazioni</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Pattern collaudati per costruire giochi solidi e fluidi
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  Le fondamenta pratiche che trasformano piccoli esperimenti in veri giochi stabili,
                  reattivi a qualsiasi refresh rate (60/144/240 Hz) e scalabili fino a 100.000 entità.
                </p>
              </header>

              {/* Progressive Performance Optimization Ladder (L1 -> L4) */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Gauge className="h-4 w-4" />
                      <span>Scala delle Ottimizzazioni per Difficoltà (Livello 1 → Livello 4)</span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Come ottimizzare al massimo senza complicare il codice prima del necessario
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {PERFORMANCE_LADDER.map((tier) => {
                    const unlocked = isLessonUnlocked(progression, tier.lessonIndex);
                    const accent =
                      tier.level === 1
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : tier.level === 2
                          ? 'text-sky-700 dark:text-sky-300'
                          : tier.level === 3
                            ? 'text-fuchsia-700 dark:text-fuchsia-300'
                            : 'text-amber-700 dark:text-amber-300';
                    return (
                      <div
                        key={tier.level}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] p-4"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                            <span className={`font-semibold ${accent}`}>{tier.tierLabel}</span>
                            <span className="text-slate-600 dark:text-slate-400 tabular-nums">{tier.entityTarget}</span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">{tier.headline}</div>
                          <ul className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {tier.techniques.map((tech) => (
                              <li key={tech} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400" />
                                <span><InlineMarkdown text={tech} /></span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-2.5">
                          <button
                            type="button"
                            onClick={() => onStartTutorial(tier.lessonIndex)}
                            className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                              unlocked
                                ? 'text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {!unlocked && <Lock className="h-3 w-3 text-slate-500 dark:text-slate-500" />}
                            <span>Apri {tier.lessonLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className="space-y-8">
                {GAMEDEV_GUIDES.map((guide) => (
                  <article key={guide.id} className="space-y-4 border-b border-slate-200/90 dark:border-slate-800/80 pb-8 last:border-none">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{guide.title}</h2>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                          <InlineMarkdown text={guide.subtitle} />
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenModule(guide.relatedModule, 'all')}
                        className="inline-flex shrink-0 items-center gap-1.5 text-xs font-mono font-medium text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 cursor-pointer"
                      >
                        <span>Modulo {guide.relatedModule}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      <InlineMarkdown text={guide.explanation} />
                    </p>

                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {guide.keyPoints.map((kp, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                          <span className="leading-relaxed">
                            <InlineMarkdown text={kp} />
                          </span>
                        </li>
                      ))}
                    </ul>

                    <CodeBlock code={guide.code} label={guide.codeTitle} />

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/25 bg-sky-50/60 dark:bg-[#0a131c] p-3.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <Lightbulb className="h-3.5 w-3.5" />
                          <span>Suggerimento</span>
                        </div>
                        {guide.tips.map((t, idx) => (
                          <p key={idx} className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <InlineMarkdown text={t} />
                          </p>
                        ))}
                      </div>
                      <div className="rounded-lg border border-amber-200 dark:border-amber-500/25 bg-amber-50/75 dark:bg-[#12100d] p-3.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Attenzione</span>
                        </div>
                        {guide.warnings.map((w, idx) => (
                          <p key={idx} className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <InlineMarkdown text={w} />
                          </p>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================
              CHAPTER 4: REAL C ENGINE LIMITS & COMMON PITFALLS
             ============================================================ */}
          {activeChapterLock.unlocked && activeChapter === 'limits' && (
            <div className="space-y-8">
              <header className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-amber-700 dark:text-amber-300">Limiti &amp; Avvertenze Verificate</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">Estratti direttamente dai sorgenti C (pbe_*.c/.h)</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Limiti reali del motore ed errori più comuni da evitare
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  Conoscere in anticipo i limiti delle DLL C e le piccole trappole di ABI, unità di
                  misura e memoria ti evita ore di debug.
                </p>
              </header>

              {/* Common Pitfalls: Wrong vs Right */}
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {COMMON_PITFALLS.length} trappole comuni (e come risolverle subito)
                </h2>
                <div className="space-y-4">
                  {COMMON_PITFALLS.map((item) => (
                    <div key={item.title} className="pbe-card rounded-lg p-4 sm:p-5 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span><InlineMarkdown text={item.title} /></span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <div className="rounded-md border border-rose-200 dark:border-rose-500/25 bg-rose-50/75 dark:bg-[#150c11] p-3">
                          <div className="mb-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                            Errore tipico
                          </div>
                          <code className="block font-mono text-xs text-rose-800 dark:text-rose-200 break-words">
                            {item.wrong}
                          </code>
                        </div>
                        <div className="rounded-md border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50/75 dark:bg-[#091513] p-3">
                          <div className="mb-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Soluzione corretta
                          </div>
                          <code className="block font-mono text-xs text-emerald-800 dark:text-emerald-200 break-words">
                            {item.right}
                          </code>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        <InlineMarkdown text={item.why} />
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Verified Hard Engine Limits Table */}
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Tabella dei limiti nativi C di PyBitEngine
                </h2>

                {/* Mobile stacked limit cards */}
                <div className="divide-y divide-slate-200 dark:divide-slate-800/80 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] sm:hidden">
                  {ENGINE_LIMITS.map((row) => (
                    <div key={row.limitName} className="space-y-1.5 px-4 py-3.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                          {row.subsystem}
                        </span>
                        <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                          {row.exactValue}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">{row.limitName}</div>
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        <InlineMarkdown text={row.practicalMeaning} />
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop 4-column table */}
                <div className="hidden overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] sm:block">
                  <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0f1726] text-xs font-semibold text-slate-600 dark:text-slate-400">
                        <th className="px-4 py-2.5">Sottosistema</th>
                        <th className="px-4 py-2.5">Costante / Parametro</th>
                        <th className="px-4 py-2.5">Limite esatto</th>
                        <th className="px-4 py-2.5">Impatto pratico</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/90 dark:divide-slate-800/70">
                      {ENGINE_LIMITS.map((row) => (
                        <tr key={row.limitName} className="align-top hover:bg-slate-100/70 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap">
                            {row.subsystem}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.limitName}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-medium text-amber-700 dark:text-amber-300 whitespace-nowrap tabular-nums">
                            {row.exactValue}
                          </td>
                          <td className="px-4 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <InlineMarkdown text={row.practicalMeaning} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
