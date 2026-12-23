import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Filter,
  GitBranch,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { DIMENSION_META, LANE_META, PbeFunction, PbeModule } from '../types/catalog';
import {
  buildFullRoadmap,
  buildModuleRoadmap,
  DIFFICULTY_META,
  DifficultyLevel,
  ORDERED_DIFFICULTY_LEVELS,
  PopulatedRoadmapStage,
  RoadmapStageId,
} from '../data/roadmapData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { GameProjectId } from '../data/gameProjectsData';
import {
  LEVEL_UNLOCK_LESSON,
  ProgressionState,
  getFirstUncompletedLesson,
  getRoadmapStageLockStatus,
  getUnlockedLevel,
  isFunctionUnlocked,
} from '../utils/progressionUnlock';
import { LockedGateCard } from './LockedGateCard';
import { InlineMarkdown } from './InlineMarkdown';

const STORAGE_KEY = 'pbe_roadmap_completed_v1';

export type RoadmapMode = 'full' | 'module';

interface RoadmapViewProps {
  modules: PbeModule[];
  allFunctions: PbeFunction[];
  progression: ProgressionState;
  selectedModuleId: string | null;
  onSelectRoadmapModule: (moduleId: string | null) => void;
  onOpenFunction: (fn: PbeFunction) => void;
  onOpenWorkflow: (workflowId: string) => void;
  onOpenModuleCatalog: (moduleId: string) => void;
  onStartTutorial: (lessonIndex: number) => void;
  onOpenGame: (gameId: GameProjectId) => void;
  onUnlockAll: () => void;
}

function loadCompletedStages(): Set<RoadmapStageId> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is RoadmapStageId => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

export function RoadmapView({
  modules,
  allFunctions,
  progression,
  selectedModuleId,
  onSelectRoadmapModule,
  onOpenFunction,
  onOpenWorkflow,
  onOpenModuleCatalog,
  onStartTutorial,
  onOpenGame,
  onUnlockAll,
}: RoadmapViewProps) {
  const mode: RoadmapMode = selectedModuleId ? 'module' : 'full';

  const [levelFilter, setLevelFilter] = useState<'all' | DifficultyLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleSearch, setModuleSearch] = useState('');
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});
  const [expandedLevel4Modules, setExpandedLevel4Modules] = useState<Record<string, boolean>>({});
  const [completedStages, setCompletedStages] = useState<Set<RoadmapStageId>>(loadCompletedStages);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...completedStages]));
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [completedStages]);

  const fullStages = useMemo(() => buildFullRoadmap(allFunctions), [allFunctions]);
  const unlockedLevel = useMemo(() => getUnlockedLevel(progression), [progression]);
  const frontierLesson = useMemo(() => getFirstUncompletedLesson(progression), [progression]);

  const unlockedStagesCount = useMemo(
    () => fullStages.filter((st) => getRoadmapStageLockStatus(progression, st).unlocked).length,
    [fullStages, progression]
  );

  const levelTotals = useMemo(() => {
    const counts: Record<DifficultyLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const st of fullStages) {
      counts[st.level] += st.functions.length;
    }
    return counts;
  }, [fullStages]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredStagesByLevel = useMemo(() => {
    const groups: Array<{
      level: DifficultyLevel;
      stages: Array<{ stage: PopulatedRoadmapStage; matchingFns: PbeFunction[] }>;
    }> = [];

    for (const lvl of ORDERED_DIFFICULTY_LEVELS) {
      if (levelFilter !== 'all' && levelFilter !== lvl) continue;
      const stagesInLvl = fullStages.filter((s) => s.level === lvl);
      const matched: Array<{ stage: PopulatedRoadmapStage; matchingFns: PbeFunction[] }> = [];

      for (const stage of stagesInLvl) {
        if (!normalizedQuery) {
          matched.push({ stage, matchingFns: stage.functions });
          continue;
        }
        const stageTextMatch =
          stage.title.toLowerCase().includes(normalizedQuery) ||
          stage.summary.toLowerCase().includes(normalizedQuery) ||
          stage.whatYouLearn.toLowerCase().includes(normalizedQuery) ||
          stage.modulesInvolved.some((m) => m.toLowerCase().includes(normalizedQuery));

        const matchingFns = stage.functions.filter(
          (fn) =>
            fn.name.toLowerCase().includes(normalizedQuery) ||
            fn.description.toLowerCase().includes(normalizedQuery) ||
            fn.module.toLowerCase().includes(normalizedQuery) ||
            fn.group.toLowerCase().includes(normalizedQuery)
        );

        if (matchingFns.length > 0) {
          matched.push({ stage, matchingFns });
        } else if (stageTextMatch) {
          matched.push({ stage, matchingFns: stage.functions });
        }
      }

      if (matched.length > 0) {
        groups.push({ level: lvl, stages: matched });
      }
    }

    return groups;
  }, [fullStages, levelFilter, normalizedQuery]);

  const activeModule = useMemo(() => {
    if (!selectedModuleId) return modules[0];
    return modules.find((m) => m.id === selectedModuleId) ?? modules[0];
  }, [modules, selectedModuleId]);

  const activeModuleRoadmap = useMemo(
    () => buildModuleRoadmap(activeModule, allFunctions),
    [activeModule, allFunctions]
  );

  const unlockedCountByModule = useMemo(() => {
    const map = new Map<string, number>();
    for (const fn of allFunctions) {
      if (isFunctionUnlocked(progression, fn)) {
        map.set(fn.module, (map.get(fn.module) ?? 0) + 1);
      }
    }
    return map;
  }, [allFunctions, progression]);

  const normalizedModQuery = moduleSearch.trim().toLowerCase();

  const filteredModuleLevels = useMemo(() => {
    if (!normalizedModQuery) return activeModuleRoadmap.levels;
    return activeModuleRoadmap.levels
      .map((bucket) => ({
        ...bucket,
        functions: bucket.functions.filter(
          (fn) =>
            fn.name.toLowerCase().includes(normalizedModQuery) ||
            fn.description.toLowerCase().includes(normalizedModQuery) ||
            fn.group.toLowerCase().includes(normalizedModQuery)
        ),
      }))
      .filter((b) => b.functions.length > 0);
  }, [activeModuleRoadmap, normalizedModQuery]);

  const completedCount = completedStages.size;
  const totalStageCount = fullStages.length;
  const unlockedPct = Math.round((unlockedStagesCount / Math.max(1, totalStageCount)) * 100);

  const toggleStageCompleted = (id: RoadmapStageId) => {
    setCompletedStages((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStageExpand = (id: string) => {
    setExpandedStages((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleModeSwitch = (targetMode: RoadmapMode) => {
    if (targetMode === 'full') {
      onSelectRoadmapModule(null);
    } else {
      onSelectRoadmapModule(selectedModuleId ?? modules[0]?.id ?? 'PBE_WINDOW');
    }
  };

  const hasNonExpertLevels = activeModuleRoadmap.levels.some((b) => b.level < 4);

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-6 sm:px-6 lg:py-8">
      {/* Header + Unlock Progress */}
      <header className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                <Compass className="h-3.5 w-3.5" />
                <span>PERCORSO PASSO-PASSO</span>
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                {allFunctions.length.toLocaleString('it-IT')} funzioni in ordine Facile → Difficile
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <span className="text-slate-600 dark:text-slate-400">Sbloccato tramite Tutorial</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Impara PyBitEngine dal più facile al più avanzato
            </h1>

            <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Ogni tappa di questo percorso si sblocca automaticamente non appena completi le
              lezioni prerequisito nel <strong className="font-semibold text-slate-900 dark:text-white">Tutorial</strong>.
              Così studi tutte le {allFunctions.length.toLocaleString('it-IT')} funzioni nell’ordine
              giusto senza imbatterti in API che richiedono basi ancora non viste.
            </p>
          </div>

          {/* Unlock & Study Tracker */}
          <div className="w-full shrink-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4 lg:w-76 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Tappe sbloccate</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                {unlockedStagesCount} / {totalStageCount} ({unlockedPct}%)
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={unlockedPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tappe sbloccate nel percorso"
            >
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${unlockedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                Spuntate: {completedCount}/{totalStageCount}
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCompletedStages(new Set())}
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Azzera spunte</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-col gap-3 border-t border-slate-200/90 dark:border-slate-800/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="grid grid-cols-1 gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-1 sm:inline-flex sm:flex-wrap sm:items-center"
            role="tablist"
            aria-label="Modalità di visualizzazione del percorso"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'full'}
              onClick={() => handleModeSwitch('full')}
              className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'full'
                  ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/35'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Percorso Completo (16 Tappe)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'module'}
              onClick={() => handleModeSwitch('module')}
              className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'module'
                  ? 'bg-sky-100/80 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-300 dark:border-sky-500/35'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>Per Singolo Modulo ({modules.length} Moduli)</span>
            </button>
          </div>

          <div className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
            1 · Base ({levelTotals[1]}) · 2 · Intermedio ({levelTotals[2]}) · 3 · Avanzato (
            {levelTotals[3]}) · 4 · Esperto ({levelTotals[4]})
          </div>
        </div>
      </header>

      {/* MODE 1: FULL 16-STAGE PROGRESSIVE ROADMAP */}
      {mode === 'full' ? (
        <div className="space-y-8">
          {/* Level Filter + Local Search */}
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-1"
              role="group"
              aria-label="Filtra tappe per livello di difficoltà"
            >
              <button
                type="button"
                aria-pressed={levelFilter === 'all'}
                onClick={() => setLevelFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                  levelFilter === 'all'
                    ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                Tutti i livelli ({allFunctions.length})
              </button>
              {ORDERED_DIFFICULTY_LEVELS.map((lvl) => {
                const meta = DIFFICULTY_META[lvl];
                const active = levelFilter === lvl;
                const lvlOpen = unlockedLevel >= lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLevelFilter(lvl)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                    }`}
                  >
                    {lvlOpen ? (
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.accentDot}`} />
                    ) : (
                      <Lock className="h-3 w-3 text-slate-500 dark:text-slate-500" />
                    )}
                    <span>{meta.shortLabel}</span>
                    <span className="text-slate-600 dark:text-slate-400">({levelTotals[lvl]})</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full xl:w-80">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600 dark:text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca funzione o tappa (es. FText, luci)..."
                aria-label="Cerca nel percorso passo-passo"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] py-2 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500/70"
              />
            </div>
          </div>

          {filteredStagesByLevel.length === 0 ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-6 py-12 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Nessuna tappa o funzione corrisponde a “{searchQuery}”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLevelFilter('all');
                  setSearchQuery('');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Mostra tutto il percorso
              </button>
            </div>
          ) : (
            <div className="space-y-10">
              {filteredStagesByLevel.map(({ level, stages }) => {
                const meta = DIFFICULTY_META[level];
                const totalInGroup = stages.reduce((acc, s) => acc + s.matchingFns.length, 0);
                const levelUnlocked = unlockedLevel >= level;

                return (
                  <section key={level} className="space-y-4">
                    {/* Level Banner */}
                    <div
                      className={`rounded-lg border ${meta.accentBorder} ${meta.accentBg} px-4 py-3.5 space-y-1.5`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {levelUnlocked ? (
                            <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                          )}
                          <h2 className={`font-mono text-sm font-bold ${meta.accentText}`}>
                            {meta.label}
                          </h2>
                        </div>
                        <span className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                          {stages.length} {stages.length === 1 ? 'tappa' : 'tappe'} · {totalInGroup}{' '}
                          funzioni
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">{meta.whenToStudy}</p>
                    </div>

                    {/* Ordered Stage Cards */}
                    <div className="space-y-4">
                      {stages.map(({ stage, matchingFns }) => {
                        const stageLock = getRoadmapStageLockStatus(progression, stage);
                        if (!stageLock.unlocked) {
                          return (
                            <LockedGateCard
                              key={stage.id}
                              compact
                              kicker={`TAPPA ${String(stage.order).padStart(2, '0')} · ${matchingFns.length} funzioni · Bloccata`}
                              title={stage.title}
                              status={stageLock}
                              onGoToLesson={onStartTutorial}
                              onGoToGame={onOpenGame}
                              onUnlockAll={onUnlockAll}
                            />
                          );
                        }

                        const isDone = completedStages.has(stage.id);
                        const isExpanded =
                          Boolean(expandedStages[stage.id]) || normalizedQuery.length > 0;
                        const defaultLimit = stage.level === 4 ? 10 : 14;
                        const visibleFns = isExpanded
                          ? matchingFns
                          : matchingFns.slice(0, defaultLimit);
                        const hiddenCount = matchingFns.length - visibleFns.length;

                        return (
                          <article
                            key={stage.id}
                            className={`rounded-xl border transition-colors ${
                              isDone
                                ? 'border-emerald-300 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-[#0a1418]'
                                : 'border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d]'
                            } p-5 space-y-4`}
                          >
                            {/* Stage Top Row */}
                            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                              <div className="flex items-start gap-3.5">
                                <button
                                  type="button"
                                  onClick={() => toggleStageCompleted(stage.id)}
                                  aria-pressed={isDone}
                                  aria-label={
                                    isDone
                                      ? `Rimuovi completamento Tappa ${String(stage.order).padStart(2, '0')}: ${stage.title}`
                                      : `Segna completata Tappa ${String(stage.order).padStart(2, '0')}: ${stage.title}`
                                  }
                                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                                    isDone
                                      ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d17] text-transparent hover:border-emerald-400/70'
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                                </button>

                                <div className="space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
                                    <span className={`font-bold ${meta.accentText}`}>
                                      TAPPA {String(stage.order).padStart(2, '0')}
                                    </span>
                                    <span className="text-slate-400 dark:text-slate-600">·</span>
                                    <span className="text-emerald-700 dark:text-emerald-300">Sbloccata</span>
                                    <span className="text-slate-400 dark:text-slate-600">·</span>
                                    <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                                      {matchingFns.length} funzioni
                                    </span>
                                    <span className="text-slate-400 dark:text-slate-600">·</span>
                                    <span className="text-slate-600 dark:text-slate-400">
                                      {stage.modulesInvolved.join(', ')}
                                    </span>
                                  </div>

                                  <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                                    {stage.title}
                                  </h3>

                                  <p className="max-w-3xl text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[13px]">
                                    <InlineMarkdown text={stage.summary} />
                                  </p>

                                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    <strong className="font-semibold text-slate-800 dark:text-slate-200">
                                      Cosa impari:
                                    </strong>{' '}
                                    <InlineMarkdown text={stage.whatYouLearn} />
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                                <button
                                  type="button"
                                  onClick={() => onStartTutorial(stage.relatedLessonIndex)}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700/90 bg-slate-50 dark:bg-[#080d17] px-3 py-2 text-xs font-medium text-sky-700 dark:text-sky-300 transition-colors hover:border-sky-500/50 hover:bg-sky-50 dark:hover:bg-[#0f192b] hover:text-sky-900 dark:hover:text-sky-200 cursor-pointer"
                                >
                                  <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                                  <span>{stage.relatedLessonLabel}</span>
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>

                                {stage.relatedWorkflowId && stage.relatedWorkflowLabel && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenWorkflow(stage.relatedWorkflowId!)}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 transition-colors hover:border-emerald-400/55 hover:bg-emerald-500/20 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                                  >
                                    <GitBranch className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
                                    <span>Catena: {stage.relatedWorkflowLabel}</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Stage Functions Compact Grid */}
                            <div className="grid grid-cols-1 gap-2 border-t border-slate-200/90 dark:border-slate-800/80 pt-3.5 md:grid-cols-2 xl:grid-cols-3">
                              {visibleFns.map((fn) => {
                                const laneMeta = LANE_META[fn.lane];
                                const dimMeta = DIMENSION_META[fn.dimension];
                                const fnOpen = isFunctionUnlocked(progression, fn);
                                return (
                                  <button
                                    key={fn.id}
                                    type="button"
                                    onClick={() => onOpenFunction(fn)}
                                    className={`group flex flex-col justify-between gap-1.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                      fnOpen
                                        ? 'border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] hover:border-sky-500/45 hover:bg-sky-50/70 dark:hover:bg-[#0d1626]'
                                        : 'border-slate-200/80 dark:border-slate-800/70 bg-slate-100/75 dark:bg-[#070b13] opacity-75 hover:border-slate-300 dark:hover:border-slate-700'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <code className="font-mono text-[13px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-300 break-all">
                                        {fn.name}
                                      </code>
                                      {fnOpen ? (
                                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400" />
                                      ) : (
                                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-500" />
                                      )}
                                    </div>
                                    <p className="line-clamp-1 text-[11.5px] text-slate-600 dark:text-slate-400">
                                      <InlineMarkdown text={fn.description} />
                                    </p>
                                    <div className="flex flex-wrap items-center gap-x-1.5 text-[10.5px] font-mono text-slate-500 dark:text-slate-500">
                                      <span className="text-slate-700 dark:text-slate-300">{fn.module}</span>
                                      <span>·</span>
                                      <span className={laneMeta.accentText}>
                                        {laneMeta.shortLabel}
                                      </span>
                                      <span>·</span>
                                      <span className={dimMeta.accentText}>
                                        {dimMeta.shortLabel}
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Show all / Collapse toggle for large stages */}
                            {(hiddenCount > 0 ||
                              (isExpanded &&
                                normalizedQuery.length === 0 &&
                                matchingFns.length > defaultLimit)) && (
                              <div className="flex justify-center pt-1">
                                <button
                                  type="button"
                                  onClick={() => toggleStageExpand(stage.id)}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-sky-500/40 hover:text-slate-950 dark:hover:text-white cursor-pointer tabular-nums"
                                >
                                  {isExpanded ? (
                                    <>
                                      <ChevronUp className="h-3.5 w-3.5" />
                                      <span>Riduci elenco (mostra le prime {defaultLimit})</span>
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="h-3.5 w-3.5" />
                                      <span>
                                        Mostra tutte le {matchingFns.length} funzioni di questa tappa
                                        (+{hiddenCount})
                                      </span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* MODE 2: PER-SINGLE-MODULE COMPLETE EASY -> HARD ROADMAP (ALL 12 MODULES) */
        <div className="space-y-5">
          {/* Mobile / tablet module selector */}
          <div className="lg:hidden">
            <label
              htmlFor="roadmap-mobile-module"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Scegli il modulo da studiare dal Facile al Difficile
            </label>
            <select
              id="roadmap-mobile-module"
              value={activeModule.id}
              onChange={(e) => {
                onSelectRoadmapModule(e.target.value);
                setModuleSearch('');
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700/90 bg-slate-50 dark:bg-[#0d1422] px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
            >
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.title} ({unlockedCountByModule.get(m.id) ?? 0}/{m.counts.total} sbloccate)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            {/* Desktop 12-module left rail */}
            <aside className="hidden lg:block" aria-label="Moduli nel percorso passo-passo">
              <div className="sticky top-20 space-y-2">
                <div className="flex items-center justify-between px-2 pb-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {modules.length} Moduli (Facile → Difficile)
                  </span>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-500 tabular-nums">
                    {allFunctions.length}
                  </span>
                </div>
                <nav className="space-y-1">
                  {modules.map((m) => {
                    const isSelected = m.id === activeModule.id;
                    const unlockedInMod = unlockedCountByModule.get(m.id) ?? 0;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onSelectRoadmapModule(m.id);
                          setModuleSearch('');
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-sky-500/45 bg-sky-50 dark:bg-[#121c2e] text-slate-900 dark:text-white'
                            : 'border-transparent text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-800 hover:bg-slate-100 dark:hover:bg-[#0d1422] hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[13px] font-semibold truncate">
                            {m.id}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 truncate">{m.title}</div>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-xs tabular-nums ${
                            unlockedInMod > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-500'
                          }`}
                        >
                          {unlockedInMod}/{m.counts.total}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </aside>

            {/* Right pane: Complete Easy -> Hard roadmap for selected module */}
            <main className="min-w-0 space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
                      <span className="font-semibold text-sky-600 dark:text-sky-400">{activeModule.id}</span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-slate-600 dark:text-slate-400">{activeModule.dll}</span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {unlockedCountByModule.get(activeModule.id) ?? 0}/
                        {activeModuleRoadmap.totalFunctions} sbloccate
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                      {activeModule.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenModuleCatalog(activeModule.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-400 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>Costanti e catalogo ({activeModule.id})</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                  </button>
                </div>

                {/* Plain-Italian module learning roadmap advice */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-200/90 dark:border-slate-800/80 pt-3.5 md:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/65 dark:bg-[#081217] p-3.5 space-y-1">
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Ordine consigliato per imparare {activeModule.id}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeModuleRoadmap.startHereTip}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] p-3.5 space-y-1">
                    <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">Prerequisito</div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeModuleRoadmap.prerequisiteHint}
                    </p>
                  </div>
                </div>

                {/* Filter within this module */}
                <div className="relative w-full sm:max-w-sm">
                  <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600 dark:text-slate-400" />
                  <input
                    type="text"
                    value={moduleSearch}
                    onChange={(e) => setModuleSearch(e.target.value)}
                    placeholder={`Filtra funzioni in ${activeModule.id}...`}
                    aria-label={`Filtra funzioni nel percorso di ${activeModule.id}`}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-2 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500/70"
                  />
                </div>
              </section>

              {/* Module Difficulty Buckets (Level 1 -> 4) */}
              {filteredModuleLevels.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-6 py-10 text-center text-sm text-slate-600 dark:text-slate-400">
                  Nessuna funzione trovata in {activeModule.id} per “{moduleSearch}”.
                </div>
              ) : (
                <div className="space-y-6">
                  {filteredModuleLevels.map((bucket) => {
                    const anyUnlockedInBucket =
                      unlockedLevel >= bucket.level ||
                      bucket.functions.some((fn) => isFunctionUnlocked(progression, fn));

                    if (!anyUnlockedInBucket) {
                      const reqLessonIdx = LEVEL_UNLOCK_LESSON[bucket.level];
                      const reqLesson = TUTORIAL_LESSONS[reqLessonIdx];
                      const nextLesson = TUTORIAL_LESSONS[Math.min(frontierLesson, reqLessonIdx)];
                      const reqNum = String(reqLesson.index).padStart(2, '0');
                      const nextNum = String(nextLesson.index).padStart(2, '0');
                      return (
                        <LockedGateCard
                          key={bucket.level}
                          compact
                          kicker={`${activeModule.id} · ${bucket.meta.shortLabel} · ${bucket.functions.length} funzioni`}
                          title={`${bucket.meta.label} bloccato`}
                          status={{
                            unlocked: false,
                            shortBadge: `Dopo Lez. ${reqNum}`,
                            reason: `Completa la Lezione ${reqNum} (**${reqLesson.title}**) per sbloccare le funzioni ${bucket.meta.shortLabel} di ${activeModule.id}.`,
                            requirements: [
                              {
                                kind: 'lesson',
                                id: `lesson-${reqLessonIdx}`,
                                label: `Lezione ${reqNum} · ${reqLesson.title}`,
                                met: false,
                                lessonIndex: reqLessonIdx,
                              },
                            ],
                            nextAction: {
                              kind: 'lesson',
                              lessonIndex: nextLesson.index,
                              label: `Vai alla Lezione ${nextNum} · ${nextLesson.short}`,
                              shortLabel: `Lez. ${nextNum}`,
                            },
                          }}
                          onGoToLesson={onStartTutorial}
                          onGoToGame={onOpenGame}
                          onUnlockAll={onUnlockAll}
                        />
                      );
                    }

                    const isExpertCollapsible =
                      bucket.level === 4 && hasNonExpertLevels && normalizedModQuery.length === 0;
                    const isExpertOpen =
                      !isExpertCollapsible || Boolean(expandedLevel4Modules[activeModule.id]);

                    return (
                      <section key={bucket.level} className="space-y-3">
                        <div
                          className={`rounded-lg border ${bucket.meta.accentBorder} ${bucket.meta.accentBg} px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`}
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <h3
                                className={`font-mono text-sm font-bold ${bucket.meta.accentText}`}
                              >
                                {bucket.meta.label}
                              </h3>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300">{bucket.meta.subtitle}</p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                              {bucket.functions.length}{' '}
                              {bucket.functions.length === 1 ? 'funzione' : 'funzioni'}
                            </span>

                            {isExpertCollapsible && (
                              <button
                                type="button"
                                aria-expanded={isExpertOpen}
                                onClick={() =>
                                  setExpandedLevel4Modules((prev) => ({
                                    ...prev,
                                    [activeModule.id]: !prev[activeModule.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-500/40 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                              >
                                {isExpertOpen ? (
                                  <>
                                    <ChevronUp className="h-3.5 w-3.5" />
                                    <span>Nascondi</span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="h-3.5 w-3.5" />
                                    <span>Espandi Livello 4</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpertOpen && (
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                            {bucket.functions.map((fn, idx) => {
                              const laneMeta = LANE_META[fn.lane];
                              const dimMeta = DIMENSION_META[fn.dimension];
                              const fnOpen = isFunctionUnlocked(progression, fn);
                              return (
                                <button
                                  key={fn.id}
                                  type="button"
                                  onClick={() => onOpenFunction(fn)}
                                  className={`group flex flex-col justify-between gap-1.5 rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                                    fnOpen
                                      ? 'border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] hover:border-sky-500/45 hover:bg-sky-50/70 dark:hover:bg-[#10192b]'
                                      : 'border-slate-200/80 dark:border-slate-800/70 bg-slate-100/75 dark:bg-[#070b13] opacity-75 hover:border-slate-300 dark:hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-baseline gap-2 min-w-0">
                                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-500 tabular-nums shrink-0">
                                        {String(idx + 1).padStart(2, '0')}
                                      </span>
                                      <code className="font-mono text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-300 break-all">
                                        {fn.name}
                                      </code>
                                    </div>
                                    {fnOpen ? (
                                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400" />
                                    ) : (
                                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-500" />
                                    )}
                                  </div>
                                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    <InlineMarkdown text={fn.description} />
                                  </p>
                                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-500 dark:text-slate-500">
                                    <span className={laneMeta.accentText}>
                                      {laneMeta.shortLabel}
                                    </span>
                                    <span>·</span>
                                    <span className={dimMeta.accentText}>
                                      {dimMeta.shortLabel}
                                    </span>
                                    <span>·</span>
                                    <span className="text-slate-600 dark:text-slate-400">{fn.group}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
