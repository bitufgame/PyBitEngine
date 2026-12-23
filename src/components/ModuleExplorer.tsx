import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cpu,
  Filter,
  Hash,
  Lock,
  Search,
} from 'lucide-react';
import {
  DIMENSION_META,
  DimensionFilter,
  LANE_META,
  LaneFilter,
  PbeFunction,
  PbeModule,
} from '../types/catalog';
import { GameProjectId } from '../data/gameProjectsData';
import {
  bucketFunctionsByLaneAndGroup,
  findPairedFunction,
  searchFunctions,
} from '../utils/catalogSearch';
import {
  ProgressionState,
  getFunctionLockStatus,
  isFunctionUnlocked,
} from '../utils/progressionUnlock';
import { FunctionDetailView } from './FunctionDetailView';
import { InlineMarkdown } from './InlineMarkdown';
import { LockedGateCard } from './LockedGateCard';

interface ModuleExplorerProps {
  modules: PbeModule[];
  allFunctions: PbeFunction[];
  progression: ProgressionState;
  isCloudSignedIn: boolean;
  bookmarkedApis: string[];
  studyNotes: Record<string, string>;
  selectedModuleId: string;
  activeLane: LaneFilter;
  activeDimension: DimensionFilter;
  selectedFunctionId: string | null;
  onSelectModule: (moduleId: string) => void;
  onSelectLane: (lane: LaneFilter) => void;
  onSelectDimension: (dim: DimensionFilter) => void;
  onSelectFunction: (fn: PbeFunction | null) => void;
  onToggleBookmark: (apiName: string) => void;
  onSaveApiNote: (apiName: string, text: string) => void;
  onOpenProgress: () => void;
  onOpenFunctionByName: (fnName: string) => void;
  onOpenWorkflow: (workflowId: string) => void;
  onOpenGlossary: () => void;
  onStartTutorial: (lessonIndex: number) => void;
  onOpenGame: (gameId: GameProjectId) => void;
  onUnlockAll: () => void;
  onBackToRoadmap?: () => void;
  roadmapReturnLabel?: string;
}

type ModuleTab = LaneFilter | 'constants';

function slugifyGroup(lane: string, group: string): string {
  return `grp-${lane}-${group.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

export function ModuleExplorer({
  modules,
  allFunctions,
  progression,
  isCloudSignedIn,
  bookmarkedApis,
  studyNotes,
  selectedModuleId,
  activeLane,
  activeDimension,
  selectedFunctionId,
  onSelectModule,
  onSelectLane,
  onSelectDimension,
  onSelectFunction,
  onToggleBookmark,
  onSaveApiNote,
  onOpenProgress,
  onOpenFunctionByName,
  onOpenWorkflow,
  onOpenGlossary,
  onStartTutorial,
  onOpenGame,
  onUnlockAll,
  onBackToRoadmap,
  roadmapReturnLabel,
}: ModuleExplorerProps) {
  const [localFilter, setLocalFilter] = useState('');
  const [constFilter, setConstFilter] = useState('');
  const [showingConstants, setShowingConstants] = useState(false);
  const [showArchNotes, setShowArchNotes] = useState(true);

  const currentModule = useMemo(
    () => modules.find((m) => m.id === selectedModuleId) ?? modules[0],
    [modules, selectedModuleId]
  );

  const moduleFunctions = useMemo(
    () => allFunctions.filter((fn) => fn.module === currentModule.id),
    [allFunctions, currentModule.id]
  );

  const moduleConstants = useMemo(
    () => currentModule.constants ?? [],
    [currentModule]
  );

  const selectedFn = useMemo(
    () =>
      selectedFunctionId
        ? allFunctions.find((fn) => fn.id === selectedFunctionId) ?? null
        : null,
    [allFunctions, selectedFunctionId]
  );

  const selectedFnLock = useMemo(
    () => (selectedFn ? getFunctionLockStatus(progression, selectedFn) : null),
    [progression, selectedFn]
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

  const filteredFunctions = useMemo(() => {
    if (!localFilter.trim()) {
      return moduleFunctions.filter((fn) => {
        if (activeLane !== 'all' && fn.lane !== activeLane) return false;
        if (activeDimension !== 'all' && fn.dimension !== activeDimension) return false;
        return true;
      });
    }
    return searchFunctions(moduleFunctions, {
      query: localFilter,
      lane: activeLane,
      dimension: activeDimension,
    });
  }, [moduleFunctions, localFilter, activeLane, activeDimension]);

  const laneBuckets = useMemo(
    () => bucketFunctionsByLaneAndGroup(filteredFunctions, activeLane),
    [filteredFunctions, activeLane]
  );

  const flatOrderedFunctions = useMemo(() => {
    const out: PbeFunction[] = [];
    for (const bucket of laneBuckets) {
      for (const grp of bucket.groups) {
        out.push(...grp.functions);
      }
    }
    return out;
  }, [laneBuckets]);

  const { prevFn, nextFn } = useMemo(() => {
    if (!selectedFn) return { prevFn: null, nextFn: null };
    const idx = flatOrderedFunctions.findIndex((f) => f.id === selectedFn.id);
    if (idx === -1) return { prevFn: null, nextFn: null };
    return {
      prevFn: idx > 0 ? flatOrderedFunctions[idx - 1] : null,
      nextFn: idx < flatOrderedFunctions.length - 1 ? flatOrderedFunctions[idx + 1] : null,
    };
  }, [selectedFn, flatOrderedFunctions]);

  const pairedFn = useMemo(
    () => (selectedFn ? findPairedFunction(selectedFn, allFunctions) : null),
    [selectedFn, allFunctions]
  );

  const filteredConstants = useMemo(() => {
    const q = constFilter.trim().toLowerCase();
    if (!q) return moduleConstants;
    return moduleConstants.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.value.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [moduleConstants, constFilter]);

  const activeTab: ModuleTab = showingConstants ? 'constants' : activeLane;

  const hasMultipleDimensions =
    [
      currentModule.counts.dim2d > 0,
      currentModule.counts.dim25d > 0,
      currentModule.counts.dimCore > 0,
    ].filter(Boolean).length > 1;

  const handleModuleChange = (modId: string) => {
    onSelectModule(modId);
    onSelectFunction(null);
    setShowingConstants(false);
    setLocalFilter('');
    setConstFilter('');
  };

  const handleTabChange = (tab: ModuleTab) => {
    onSelectFunction(null);
    if (tab === 'constants') {
      setShowingConstants(true);
    } else {
      setShowingConstants(false);
      onSelectLane(tab);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Mobile / tablet module selector */}
      <div className="mb-5 lg:hidden">
        <label htmlFor="mobile-module-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
          Modulo attivo
        </label>
        <select
          id="mobile-module-select"
          value={currentModule.id}
          onChange={(e) => handleModuleChange(e.target.value)}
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
        {/* Desktop left module sidebar */}
        <aside className="hidden lg:block" aria-label="Elenco moduli PyBitEngine">
          <div className="sticky top-20 space-y-2">
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {modules.length} Moduli dedicati
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-500 tabular-nums">
                {allFunctions.length} API
              </span>
            </div>

            <nav className="space-y-1">
              {modules.map((m) => {
                const isSelected = m.id === currentModule.id;
                const unlockedInMod = unlockedCountByModule.get(m.id) ?? 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleModuleChange(m.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-[#121c2e] text-slate-900 dark:text-white'
                        : 'border-transparent text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-800 hover:bg-slate-100 dark:hover:bg-[#0d1422] hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[13px] font-semibold truncate">
                        {m.id}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 truncate">
                        {m.title}
                      </div>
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

        {/* Main right pane: Locked Function Gate, FunctionDetailView, or Module List */}
        <main className="min-w-0">
          {selectedFn && selectedFnLock && !selectedFnLock.unlocked ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectFunction(null)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0e1420] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-400 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Torna a {currentModule.id}</span>
                </button>
                {onBackToRoadmap && (
                  <button
                    type="button"
                    onClick={onBackToRoadmap}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 transition-colors hover:border-sky-500/40 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>{roadmapReturnLabel ?? 'Torna indietro'}</span>
                  </button>
                )}
              </div>

              <LockedGateCard
                kicker={`${selectedFn.module} · ${LANE_META[selectedFn.lane].shortLabel} · Funzione bloccata`}
                title={selectedFn.name}
                status={selectedFnLock}
                onGoToLesson={onStartTutorial}
                onGoToGame={onOpenGame}
                onUnlockAll={onUnlockAll}
              />
            </div>
          ) : selectedFn ? (
            <FunctionDetailView
              fn={selectedFn}
              moduleInfo={
                modules.find((m) => m.id === selectedFn.module) ?? currentModule
              }
              allFunctions={allFunctions}
              pairedFn={pairedFn}
              prevFn={prevFn}
              nextFn={nextFn}
              isCloudSignedIn={isCloudSignedIn}
              isBookmarked={bookmarkedApis.includes(selectedFn.name)}
              apiNote={studyNotes[`api:${selectedFn.name}`] ?? ''}
              onToggleBookmark={onToggleBookmark}
              onSaveApiNote={onSaveApiNote}
              onOpenProgress={onOpenProgress}
              onBack={() => onSelectFunction(null)}
              onBackToRoadmap={onBackToRoadmap}
              roadmapReturnLabel={roadmapReturnLabel}
              onSelectFunction={(target) => {
                if (target.module !== currentModule.id) {
                  onSelectModule(target.module);
                }
                onSelectFunction(target);
              }}
              onOpenFunctionByName={onOpenFunctionByName}
              onOpenWorkflow={onOpenWorkflow}
              onOpenGlossary={onOpenGlossary}
              onStartTutorial={onStartTutorial}
            />
          ) : (
            <div className="space-y-6">
              {/* Module Header */}
              <header className="space-y-3 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                    {currentModule.id}
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="font-mono text-slate-600 dark:text-slate-400">{currentModule.dll}</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                    {currentModule.counts.total} funzioni · {currentModule.counts.constants} costanti
                  </span>
                  {hasMultipleDimensions && (
                    <>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                        {currentModule.counts.dim2d > 0 && (
                          <span className="text-sky-700 dark:text-sky-300/90">{currentModule.counts.dim2d} 2D</span>
                        )}
                        {currentModule.counts.dim2d > 0 && currentModule.counts.dim25d > 0 && ' · '}
                        {currentModule.counts.dim25d > 0 && (
                          <span className="text-fuchsia-700 dark:text-fuchsia-300/90">{currentModule.counts.dim25d} 2.5D</span>
                        )}
                        {(currentModule.counts.dim2d > 0 || currentModule.counts.dim25d > 0) &&
                          currentModule.counts.dimCore > 0 &&
                          ' · '}
                        {currentModule.counts.dimCore > 0 && (
                          <span className="text-slate-700 dark:text-slate-300">{currentModule.counts.dimCore} Core</span>
                        )}
                      </span>
                    </>
                  )}
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  {currentModule.title}
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  <InlineMarkdown text={currentModule.summary} />
                </p>

                {/* Native C Engine Architecture Notes (collapsible, verified from pbe_*.c) */}
                {currentModule.architectureNotes && currentModule.architectureNotes.length > 0 && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d]">
                    <button
                      type="button"
                      onClick={() => setShowArchNotes((v) => !v)}
                      aria-expanded={showArchNotes}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Cpu className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Architettura nativa C ({currentModule.dll})</span>
                      </span>
                      {showArchNotes ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                      )}
                    </button>
                    {showArchNotes && (
                      <ul className="space-y-1.5 border-t border-slate-200/90 dark:border-slate-800/80 px-3.5 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {currentModule.architectureNotes.map((note, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400/80" />
                            <span>
                              <InlineMarkdown text={note} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Segmented Lane Switcher */}
                <div className="pt-2 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div
                    className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-1"
                    role="tablist"
                    aria-label="Filtra per corsia API del modulo"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'all'}
                      onClick={() => handleTabChange('all')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                        activeTab === 'all'
                          ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                      }`}
                    >
                      Tutte ({currentModule.counts.total})
                    </button>

                    {(
                      [
                        { id: 'normal' as const, count: currentModule.counts.normal },
                        { id: 'normal-batch' as const, count: currentModule.counts.normalBatch },
                        { id: 'max' as const, count: currentModule.counts.max },
                        { id: 'max-batch' as const, count: currentModule.counts.maxBatch },
                      ] as const
                    ).map(({ id, count }) => {
                      const meta = LANE_META[id];
                      const active = activeTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          disabled={count === 0}
                          onClick={() => handleTabChange(id)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer ${
                            active
                              ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.accentDot}`} />
                          <span>{meta.shortLabel}</span>
                          <span className="text-slate-600 dark:text-slate-400">({count})</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'constants'}
                      disabled={currentModule.counts.constants === 0}
                      onClick={() => handleTabChange('constants')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer ${
                        activeTab === 'constants'
                          ? 'bg-slate-200 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                      }`}
                    >
                      <Hash className="h-3 w-3 text-slate-600 dark:text-slate-400" />
                      <span>Costanti ({currentModule.counts.constants})</span>
                    </button>
                  </div>

                  {/* Local quick filter */}
                  <div className="relative w-full xl:w-72">
                    <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600 dark:text-slate-400" />
                    <input
                      type="text"
                      value={showingConstants ? constFilter : localFilter}
                      onChange={(e) =>
                        showingConstants
                          ? setConstFilter(e.target.value)
                          : setLocalFilter(e.target.value)
                      }
                      placeholder={
                        showingConstants
                          ? `Filtra costanti o descrizioni...`
                          : `Filtra funzioni in ${currentModule.id}...`
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] py-2 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500/70"
                    />
                  </div>
                </div>

                {/* Orthogonal 2D vs 2.5D vs Core Dimension Filter (preserves NORMAL/MAX/BATCH lanes) */}
                {!showingConstants && hasMultipleDimensions && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Dimensione:
                    </span>
                    <div
                      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#090e18] p-1"
                      role="group"
                      aria-label="Separa funzioni 2D, 2.5D e Core"
                    >
                      {(
                        [
                          { id: 'all' as const, label: 'Tutte', count: currentModule.counts.total, accent: 'text-slate-900 dark:text-white' },
                          { id: '2d' as const, label: 'Solo 2D', count: currentModule.counts.dim2d, accent: 'text-sky-700 dark:text-sky-300' },
                          { id: '2.5d' as const, label: '2.5D & Profondità', count: currentModule.counts.dim25d, accent: 'text-fuchsia-700 dark:text-fuchsia-300' },
                          { id: 'core' as const, label: 'Core & Sistema', count: currentModule.counts.dimCore, accent: 'text-slate-800 dark:text-slate-200' },
                        ] as const
                      )
                        .filter((item) => item.id === 'all' || item.count > 0)
                        .map((item) => {
                          const selected = activeDimension === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => onSelectDimension(item.id)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                                selected
                                  ? `bg-slate-200 dark:bg-slate-700/90 ${item.accent}`
                                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-slate-100'
                              }`}
                            >
                              {item.label}{' '}
                              <span className="text-slate-600 dark:text-slate-400">({item.count})</span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </header>

              {/* Constants view (upgraded with Gruppo + Italian Descrizione!) */}
              {showingConstants ? (
                <section className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      Costanti esportate da <code className="font-mono text-slate-800 dark:text-slate-200">{currentModule.id}</code>
                    </span>
                    <span className="tabular-nums">
                      {filteredConstants.length} di {moduleConstants.length}
                    </span>
                  </div>

                  {filteredConstants.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-6 py-10 text-center text-sm text-slate-600 dark:text-slate-400">
                      Nessuna costante trovata con il filtro corrente.
                    </div>
                  ) : (
                    <>
                      {/* Mobile stacked constants list */}
                      <div className="space-y-2.5 md:hidden">
                        {filteredConstants.map((c) => (
                          <div
                            key={c.name}
                            className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-3.5 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <code className="font-mono text-xs font-semibold text-violet-700 dark:text-violet-300 break-all">
                                {c.name}
                              </code>
                              <code className="font-mono text-xs text-amber-700 dark:text-amber-300">{c.value}</code>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">{c.group}</div>
                            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                              <InlineMarkdown text={c.description} />
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Desktop table */}
                      <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d]">
                        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0f1726] text-xs font-semibold text-slate-600 dark:text-slate-400">
                              <th className="px-4 py-2.5">Costante</th>
                              <th className="px-4 py-2.5">Valore</th>
                              <th className="px-4 py-2.5">Gruppo</th>
                              <th className="px-4 py-2.5">Significato</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/90 dark:divide-slate-800/70">
                            {filteredConstants.map((c) => (
                              <tr key={c.name} className="align-top hover:bg-slate-100/70 dark:hover:bg-slate-800/30">
                                <td className="px-4 py-2.5 font-mono text-xs font-medium text-violet-700 dark:text-violet-300 whitespace-nowrap">
                                  {c.name}
                                </td>
                                <td className="px-4 py-2.5 font-mono text-xs text-amber-700 dark:text-amber-300 break-all max-w-[200px]">
                                  {c.value}
                                </td>
                                <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                  {c.group}
                                </td>
                                <td className="px-4 py-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                                  <InlineMarkdown text={c.description} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>
              ) : laneBuckets.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-6 py-12 text-center space-y-3">
                  <Search className="mx-auto h-6 w-6 text-slate-500 dark:text-slate-500" />
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      Nessuna funzione corrisponde ai filtri attivi in {currentModule.id}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Prova a reimpostare corsia, dimensione (2D / 2.5D) o la barra di filtro locale.
                    </p>
                  </div>
                  {(activeLane !== 'all' || activeDimension !== 'all' || localFilter.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLane('all');
                        onSelectDimension('all');
                        setLocalFilter('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      Reimposta tutti i filtri
                    </button>
                  )}
                </div>
              ) : (
                /* Ordered Lane Sections (NORMAL -> NORMAL·BATCH -> MAX -> MAX·BATCH) */
                <div className="space-y-10">
                  {laneBuckets.map((bucket) => {
                    const meta = LANE_META[bucket.lane];
                    return (
                      <section key={bucket.lane} className="space-y-5">
                        {/* Distinct Lane Banner + Quick Group Jump Bar */}
                        <div className={`rounded-lg border ${meta.accentBorder} ${meta.accentBg} px-4 py-3.5 space-y-2.5`}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className={`h-2 w-2 rounded-full ${meta.accentDot}`} />
                              <h2 className={`font-mono text-sm font-semibold ${meta.accentText}`}>
                                {meta.label}
                              </h2>
                            </div>
                            <span className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                              {bucket.total} {bucket.total === 1 ? 'funzione' : 'funzioni'}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {meta.subtitle}
                          </p>

                          {bucket.groups.length >= 3 && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-800/50 pt-2 text-[11.5px]">
                              <span className="font-medium text-slate-600 dark:text-slate-400">Salta a:</span>
                              {bucket.groups.map((g, idx) => (
                                <span key={g.group} className="inline-flex items-center gap-2">
                                  {idx > 0 && <span className="text-slate-400 dark:text-slate-600">·</span>}
                                  <a
                                    href={`#${slugifyGroup(bucket.lane, g.group)}`}
                                    className="text-slate-700 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300 underline-offset-2 hover:underline"
                                  >
                                    {g.group} ({g.functions.length})
                                  </a>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Sub-groups inside this lane */}
                        <div className="space-y-6">
                          {bucket.groups.map((grp) => (
                            <div
                              key={grp.group}
                              id={slugifyGroup(bucket.lane, grp.group)}
                              className="space-y-2.5 scroll-mt-20"
                            >
                              <div className="flex items-baseline justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/70 pb-1.5">
                                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                  {grp.group}
                                </h3>
                                <span className="font-mono text-xs text-slate-500 dark:text-slate-500 tabular-nums">
                                  {grp.functions.length}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                                {grp.functions.map((fn) => {
                                  const optCount = fn.params.filter((p) => !p.required).length;
                                  const fnStatus = getFunctionLockStatus(progression, fn);
                                  return (
                                    <button
                                      key={fn.id}
                                      type="button"
                                      onClick={() => onSelectFunction(fn)}
                                      className={`group flex flex-col justify-between gap-2 rounded-lg p-3.5 text-left transition-colors cursor-pointer ${
                                        fnStatus.unlocked
                                          ? 'pbe-card-interactive'
                                          : 'border border-slate-200/90 dark:border-slate-800/80 bg-slate-100/70 dark:bg-[#080c15] opacity-85 hover:border-slate-300 dark:hover:border-slate-700'
                                      }`}
                                    >
                                      <div className="space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                          <code
                                            className={`font-mono text-[13.5px] font-semibold break-all ${
                                              fnStatus.unlocked
                                                ? 'text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-300'
                                                : 'text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
                                            }`}
                                          >
                                            {fn.name}
                                          </code>
                                          {fnStatus.unlocked ? (
                                            <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600 dark:group-hover:text-sky-400" />
                                          ) : (
                                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-500" />
                                          )}
                                        </div>

                                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                          <InlineMarkdown text={fn.description} />
                                        </p>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800/70 pt-2 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                          <span
                                            className={`font-mono font-semibold ${DIMENSION_META[fn.dimension].accentText}`}
                                          >
                                            {DIMENSION_META[fn.dimension].shortLabel}
                                          </span>
                                          <span className="text-slate-400 dark:text-slate-600">·</span>
                                          <span>
                                            {fn.params.length}{' '}
                                            {fn.params.length === 1 ? 'parametro' : 'parametri'}
                                          </span>
                                          {optCount > 0 ? (
                                            <>
                                              <span className="text-slate-400 dark:text-slate-600">·</span>
                                              <span className="text-emerald-700 dark:text-emerald-400/90">
                                                {optCount} con default
                                              </span>
                                            </>
                                          ) : fn.tier === 'MAX' ? (
                                            <>
                                              <span className="text-slate-400 dark:text-slate-600">·</span>
                                              <span className="text-amber-700 dark:text-amber-300/85">
                                                C ABI diretto
                                              </span>
                                            </>
                                          ) : null}
                                        </div>

                                        {fnStatus.unlocked ? (
                                          <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400/90 group-hover:text-sky-800 dark:group-hover:text-sky-300">
                                            <BookOpen className="h-3 w-3" />
                                            <span>Dettagli &amp; C ABI</span>
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 font-mono text-amber-700 dark:text-amber-300/85">
                                            <Lock className="h-3 w-3" />
                                            <span>{fnStatus.shortBadge}</span>
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
