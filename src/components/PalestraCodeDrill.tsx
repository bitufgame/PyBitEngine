import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Eye,
  HelpCircle,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { PbeFunction, PbeLane } from '../types/catalog';
import {
  buildCodeDrillLevels,
  CodeDrillExercise,
  CodeDrillMode,
  CodeDrillValidationResult,
  filterCodeDrillExercises,
  GUEST_FREE_DRILL_LIMIT,
  isExerciseUnlocked,
  validateCodeDrillAnswer,
} from '../utils/codeDrillEngine';
import { InlineMarkdown } from './InlineMarkdown';

interface PalestraCodeDrillProps {
  allFunctions: PbeFunction[];
  isCloudSignedIn: boolean;
  onOpenProgress: () => void;
  onOpenFunctionByName: (fnName: string) => void;
  onRecordQuizSession?: (correctCount: number, totalCount: number) => void;
}

const STORAGE_KEY = 'pbe_code_drill_solved_v1';

function loadSolvedSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function saveSolvedSet(set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage quota errors
  }
}

const LANE_FILTERS: Array<{ id: 'all' | PbeLane; label: string }> = [
  { id: 'all', label: 'Tutte le corsie' },
  { id: 'normal', label: 'NORMAL' },
  { id: 'normal-batch', label: 'NORMAL · BATCH' },
  { id: 'max', label: 'MAX' },
  { id: 'max-batch', label: 'MAX · BATCH' },
];

export function PalestraCodeDrill({
  allFunctions,
  isCloudSignedIn,
  onOpenProgress,
  onOpenFunctionByName,
  onRecordQuizSession,
}: PalestraCodeDrillProps) {
  const levels = useMemo(() => buildCodeDrillLevels(allFunctions), [allFunctions]);
  const totalExercises = useMemo(
    () => levels.reduce((acc, lvl) => acc + lvl.exercises.length, 0),
    [levels]
  );

  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(1);
  const [mode, setMode] = useState<CodeDrillMode>('call');
  const [search, setSearch] = useState<string>('');
  const [laneFilter, setLaneFilter] = useState<'all' | PbeLane>('all');
  const [exerciseCursor, setExerciseCursor] = useState<number>(0);

  const [inputCode, setInputCode] = useState<string>('');
  const [hintStep, setHintStep] = useState<0 | 1 | 2 | 3>(0);
  const [result, setResult] = useState<CodeDrillValidationResult | null>(null);
  const [solvedIds, setSolvedIds] = useState<Set<string>>(() => loadSolvedSet());
  const [sessionSolvedDelta, setSessionSolvedDelta] = useState<number>(0);

  const activeLevel = useMemo(
    () => levels.find((l) => l.meta.level === selectedLevelNum) ?? levels[0],
    [levels, selectedLevelNum]
  );

  const filteredExercises: CodeDrillExercise[] = useMemo(() => {
    if (!activeLevel) return [];
    return filterCodeDrillExercises(
      activeLevel.exercises,
      isCloudSignedIn ? search : '',
      isCloudSignedIn ? laneFilter : 'all'
    );
  }, [activeLevel, isCloudSignedIn, search, laneFilter]);

  const safeCursor =
    filteredExercises.length > 0
      ? Math.min(exerciseCursor, filteredExercises.length - 1)
      : 0;
  const activeExercise: CodeDrillExercise | null = filteredExercises[safeCursor] ?? null;

  const isLocked = activeExercise ? !isExerciseUnlocked(activeExercise, isCloudSignedIn) : false;

  useEffect(() => {
    setInputCode('');
    setHintStep(0);
    setResult(null);
  }, [activeExercise?.id, mode]);

  const totalSolvedCount = useMemo(() => {
    let count = 0;
    for (const lvl of levels) {
      for (const ex of lvl.exercises) {
        if (solvedIds.has(ex.id)) count++;
      }
    }
    return count;
  }, [levels, solvedIds]);

  const guestSolvedCount = useMemo(() => {
    const lvl1 = levels[0];
    if (!lvl1) return 0;
    return lvl1.exercises.filter((e) => e.guestFree && solvedIds.has(e.id)).length;
  }, [levels, solvedIds]);

  const handleSelectLevel = (lvlNum: number) => {
    setSelectedLevelNum(lvlNum);
    setExerciseCursor(0);
    setSearch('');
    setLaneFilter('all');
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeExercise || isLocked) return;
    const validation = validateCodeDrillAnswer(inputCode, activeExercise.fn, mode);
    setResult(validation);

    if (validation.ok && !solvedIds.has(activeExercise.id)) {
      const next = new Set(solvedIds);
      next.add(activeExercise.id);
      setSolvedIds(next);
      saveSolvedSet(next);

      const nextDelta = sessionSolvedDelta + 1;
      setSessionSolvedDelta(nextDelta);
      if (isCloudSignedIn && onRecordQuizSession && nextDelta % 5 === 0) {
        onRecordQuizSession(5, 5);
      }
    }
  };

  const handleJumpNextUnsolved = () => {
    if (!filteredExercises.length) return;
    for (let offset = 1; offset <= filteredExercises.length; offset++) {
      const idx = (safeCursor + offset) % filteredExercises.length;
      const candidate = filteredExercises[idx];
      if (!isExerciseUnlocked(candidate, isCloudSignedIn)) continue;
      if (!solvedIds.has(candidate.id)) {
        setExerciseCursor(idx);
        return;
      }
    }
    // Fallback: advance by 1
    setExerciseCursor((safeCursor + 1) % filteredExercises.length);
  };

  const handleResetProgress = () => {
    const empty = new Set<string>();
    setSolvedIds(empty);
    saveSolvedSet(empty);
    setResult(null);
  };

  // Compact pager window (max 9 quick slots around current index)
  const quickWindow = useMemo(() => {
    const total = filteredExercises.length;
    if (total === 0) return [];
    const maxButtons = 9;
    let start = Math.max(0, safeCursor - 4);
    const end = Math.min(total, start + maxButtons);
    if (end - start < maxButtons) {
      start = Math.max(0, end - maxButtons);
    }
    return filteredExercises.slice(start, end).map((ex, i) => ({
      ex,
      idx: start + i,
    }));
  }, [filteredExercises, safeCursor]);

  const canRevealApiLink =
    Boolean(activeExercise) &&
    (hintStep === 3 || result?.ok || (activeExercise ? solvedIds.has(activeExercise.id) : false));

  return (
    <section className="space-y-6" data-testid="palestra-code-drill">
      {/* Header + Mode Switch + Progress */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
            <Terminal className="h-4 w-4" />
            <span>
              {isCloudSignedIn
                ? `Test Pratico «Scrivi Codice» · 12 Livelli · Tutte le ${totalExercises.toLocaleString('it-IT')} API sbloccate`
                : `Assaggio «Scrivi Codice» (${GUEST_FREE_DRILL_LIMIT} esercizi liberi su ${totalExercises.toLocaleString('it-IT')} · 12 Livelli)`}
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Scrivi a mano la funzione e i parametri giusti (come nel Tutorial, su tutte le {totalExercises.toLocaleString('it-IT')} API)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Leggi l’obiettivo della domanda e scrivi tu il codice Python reale. Il validatore controlla nome esatto, CamelCase, ordine/numero dei parametri, trappola RGB 0..255 e divieto di keyword sulla corsia MAX.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode('call')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                mode === 'call'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Funzione + Parametri
            </button>
            <button
              type="button"
              onClick={() => setMode('name')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                mode === 'name'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Solo Nome Funzione
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-1.5 font-mono text-xs tabular-nums">
            Completate:{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {isCloudSignedIn
                ? `${totalSolvedCount}/${totalExercises}`
                : `${guestSolvedCount}/${GUEST_FREE_DRILL_LIMIT}`}
            </strong>
          </div>

          {totalSolvedCount > 0 && (
            <button
              type="button"
              onClick={handleResetProgress}
              title="Azzera esercizi risolti in locale"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Layout: 12 Progressive Levels Sidebar + Active Interactive Editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[310px_minmax(0,1fr)] lg:items-start">
        {/* Left: 12 Levels Map (Tutorial Style) */}
        <aside className="pbe-card rounded-xl p-3 space-y-1.5 max-h-[680px] overflow-y-auto">
          <div className="flex items-center justify-between px-2 py-1.5 text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
            <span>PERCORSO 12 LIVELLI</span>
            <span>{totalExercises.toLocaleString('it-IT')} API</span>
          </div>

          {levels.map((lvl) => {
            const active = lvl.meta.level === activeLevel?.meta.level;
            const levelLocked = !isCloudSignedIn && lvl.guestFreeCount === 0;
            const solvedInLevel = lvl.exercises.filter((e) => solvedIds.has(e.id)).length;
            const pct =
              lvl.exercises.length > 0
                ? Math.round((solvedInLevel / lvl.exercises.length) * 100)
                : 0;

            return (
              <button
                key={lvl.meta.level}
                type="button"
                onClick={() => handleSelectLevel(lvl.meta.level)}
                className={`w-full rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-slate-950 dark:text-white'
                    : 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080d17] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold leading-snug">{lvl.meta.title}</span>
                  {levelLocked ? (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : pct === 100 ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : null}
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{lvl.meta.badge}</span>
                  <span className="shrink-0 tabular-nums">
                    {solvedInLevel}/{lvl.exercises.length}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct === 100 ? 'bg-emerald-500' : 'bg-sky-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right: Active Level Header + Filter + Interactive Coding Box */}
        <div className="space-y-4">
          {activeLevel && (
            <div className="pbe-card rounded-xl p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                    {activeLevel.meta.badge} · {activeLevel.exercises.length} esercizi reali
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activeLevel.meta.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {activeLevel.meta.subtitle}
                  </p>
                </div>

                {isCloudSignedIn && (
                  <button
                    type="button"
                    onClick={handleJumpNextUnsolved}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-500/20 cursor-pointer sm:self-auto"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Prossima non risolta</span>
                  </button>
                )}
              </div>

              {isCloudSignedIn && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setExerciseCursor(0);
                      }}
                      placeholder="Cerca per argomento, gruppo o nome (es. luce, extrude, audio, batch)..."
                      aria-label="Cerca esercizi nel livello"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                    />
                  </div>
                  <select
                    value={laneFilter}
                    onChange={(e) => {
                      setLaneFilter(e.target.value as 'all' | PbeLane);
                      setExerciseCursor(0);
                    }}
                    aria-label="Filtra esercizi per corsia ABI"
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  >
                    {LANE_FILTERS.map((lf) => (
                      <option key={lf.id} value={lf.id}>
                        {lf.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Compact Navigation Bar */}
              {filteredExercises.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800/80 pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeCursor <= 0}
                      onClick={() => setExerciseCursor((c) => Math.max(0, c - 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Prec</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-1">
                      {quickWindow.map(({ ex, idx }) => {
                        const isCur = idx === safeCursor;
                        const done = solvedIds.has(ex.id);
                        const lockedItem = !isExerciseUnlocked(ex, isCloudSignedIn);
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => setExerciseCursor(idx)}
                            className={`inline-flex h-7 min-w-[28px] items-center justify-center gap-0.5 rounded-md border px-1.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                              isCur
                                ? 'border-sky-500 bg-sky-500 text-slate-950'
                                : done
                                  ? 'border-emerald-400/60 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : lockedItem
                                    ? 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#070b13] text-slate-400'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-600 dark:text-slate-400 hover:border-sky-400'
                            }`}
                          >
                            <span>{idx + 1}</span>
                            {lockedItem && !isCur && <Lock className="h-2.5 w-2.5" />}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={safeCursor >= filteredExercises.length - 1}
                      onClick={() =>
                        setExerciseCursor((c) => Math.min(filteredExercises.length - 1, c + 1))
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <span>Succ</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Esercizio {safeCursor + 1} / {filteredExercises.length}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Exercise Body OR Guest Lock Wall */}
          {!activeExercise ? (
            <div className="pbe-card rounded-xl p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Nessun esercizio trovato nel livello con questi filtri.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setLaneFilter('all');
                  setExerciseCursor(0);
                }}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                Mostra tutti gli esercizi del livello
              </button>
            </div>
          ) : isLocked ? (
            <div className="pbe-card rounded-xl p-6 sm:p-8 space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1.5 max-w-xl mx-auto">
                <div className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                  {activeLevel.meta.title} · Esercizio #{safeCursor + 1} di {filteredExercises.length}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Sblocca gratis tutti i 12 Livelli e tutte le {totalExercises.toLocaleString('it-IT')} API con Google
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Senza accesso puoi provare liberamente i primi <strong>{GUEST_FREE_DRILL_LIMIT} esercizi del Livello 01</strong> (Finestra &amp; Core). Accedendo gratis con Google sblocchi subito Rettangoli 2D, Testi SDF, Linee, Sprite, Eventi, Audio/GIF, Orbite World, DX12, 2.5D/Luci HDR, Batch/Pack SIMD e Corsia MAX!
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLevelNum(1);
                    setExerciseCursor(0);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  <span>Torna ai {GUEST_FREE_DRILL_LIMIT} esercizi liberi</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="pbe-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Accedi gratis con Google</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <article className="pbe-card rounded-xl p-5 sm:p-6 space-y-5">
              {/* Exercise Metadata Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    {activeExercise.fn.module}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span
                    className={`font-semibold ${
                      activeExercise.fn.tier === 'MAX'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {activeExercise.fn.lane.toUpperCase()}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Gruppo: {activeExercise.fn.group}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Ritorna: {activeExercise.fn.returnType}
                  </span>
                </div>

                {solvedIds.has(activeExercise.id) && (
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Risolta</span>
                  </span>
                )}
              </div>

              {/* Prompt Question */}
              <div className="space-y-3">
                <div className="text-xs font-mono font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {mode === 'call'
                    ? 'Obiettivo — Scrivi la chiamata Python completa (funzione + parametri):'
                    : 'Obiettivo — Scrivi il nome esatto della funzione PyBitEngine:'}
                </div>
                <p className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white">
                  {activeExercise.promptIt}
                </p>

                {/* Parameter Requirements Breakdown (educational, never spoils function name!) */}
                {activeExercise.fn.params.length > 0 ? (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#080d17] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                      <span>
                        Parametri previsti ({activeExercise.fn.params.filter((p) => p.required).length} obbl. /{' '}
                        {activeExercise.fn.params.length} totali)
                      </span>
                      {activeExercise.fn.tier === 'MAX' && (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          MAX C ABI: solo argomenti posizionali (no keyword!)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeExercise.fn.params.map((p) => (
                        <span
                          key={p.name}
                          title={p.description}
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                            p.required
                              ? 'border-sky-300/80 dark:border-sky-500/40 bg-white dark:bg-[#0d1526] text-slate-900 dark:text-slate-100'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0b111d] text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {p.name}: {p.type}
                          {!p.required && p.defaultValue !== null ? ` = ${p.defaultValue}` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#080d17] px-3.5 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                    Questa funzione non richiede parametri in ingresso (chiamata con parentesi vuote <code>()</code>).
                  </div>
                )}
              </div>

              {/* Code Typing Form */}
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-[#060b14] focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/20">
                  <div className="flex items-center justify-between border-b border-slate-800 bg-[#0b1220] px-3.5 py-1.5 font-mono text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="h-3.5 w-3.5 text-sky-400" />
                      <span>python · risposta_esercizio.py</span>
                    </span>
                    <span>Invio per verificare</span>
                  </div>
                  <div className="flex items-center gap-2 px-3.5 py-3">
                    <span className="select-none font-mono text-sm font-bold text-sky-400">
                      &gt;&gt;&gt;
                    </span>
                    <input
                      type="text"
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value)}
                      spellCheck={false}
                      autoComplete="off"
                      autoCapitalize="off"
                      data-testid="code-drill-input"
                      placeholder={
                        mode === 'call'
                          ? 'Scrivi es. FWindow(None, "Gioco", 100, 100, 1280, 720, PBE_WINDOWED)'
                          : 'Scrivi il nome esatto es. FWindow'
                      }
                      aria-label="Scrivi la funzione o chiamata Python"
                      className="w-full bg-transparent font-mono text-sm text-slate-100 placeholder-slate-500 outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      data-testid="code-drill-submit"
                      className="pbe-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verifica codice</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHintStep((s) => (s < 1 ? 1 : s < 2 ? 2 : s))}
                      disabled={hintStep >= 2}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-amber-400 disabled:opacity-45 cursor-pointer disabled:cursor-default"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-amber-500" />
                      <span>{hintStep === 0 ? 'Suggerimento 1' : 'Suggerimento 2 (firma)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHintStep(3)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-sky-500" />
                      <span>Mostra soluzione</span>
                    </button>
                  </div>

                  {canRevealApiLink && (
                    <button
                      type="button"
                      onClick={() => onOpenFunctionByName(activeExercise.fn.name)}
                      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      <span>Scheda {activeExercise.fn.name}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </form>

              {/* Progressive Hints Box */}
              {hintStep >= 1 && (
                <div className="space-y-2 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/75 dark:bg-[#14110b] p-3.5 text-xs text-amber-950 dark:text-amber-100">
                  <div>
                    <strong className="font-semibold text-amber-800 dark:text-amber-300">
                      Suggerimento 1:{' '}
                    </strong>
                    <InlineMarkdown text={activeExercise.hint1Text} />
                  </div>
                  {hintStep >= 2 && (
                    <div className="border-t border-amber-200/70 dark:border-amber-500/20 pt-2 font-mono text-[11.5px]">
                      <strong className="font-sans font-semibold text-amber-800 dark:text-amber-300">
                        Firma parametri:{' '}
                      </strong>
                      <code>{activeExercise.hint2Signature}</code>
                    </div>
                  )}
                  {hintStep >= 3 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 dark:border-amber-500/20 pt-2">
                      <div className="font-mono text-xs">
                        <strong className="font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                          Soluzione valida:{' '}
                        </strong>
                        <code className="rounded bg-black/10 dark:bg-white/10 px-1.5 py-0.5 font-bold">
                          {mode === 'call' ? activeExercise.exampleCall : activeExercise.fn.name}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setInputCode(
                            mode === 'call' ? activeExercise.exampleCall : activeExercise.fn.name
                          )
                        }
                        className="rounded-md border border-amber-400/60 bg-white/80 dark:bg-[#0b111d] px-2.5 py-1 text-[11px] font-semibold text-slate-900 dark:text-white hover:border-sky-400 cursor-pointer"
                      >
                        Inserisci nell’editor
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Validation Feedback */}
              {result && (
                <div
                  data-testid="code-drill-feedback"
                  className={`rounded-xl border p-4 space-y-3 ${
                    result.ok
                      ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/85 dark:bg-emerald-500/12 text-emerald-950 dark:text-emerald-100'
                      : 'border-rose-300 dark:border-rose-500/40 bg-rose-50/85 dark:bg-rose-500/12 text-rose-950 dark:text-rose-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed">
                    {result.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div className="space-y-1">
                      <InlineMarkdown text={result.feedback} />
                      {result.ok && (
                        <div className="font-mono text-[11.5px] opacity-90">
                          Firma esatta: <code>{activeExercise.fn.signature}</code>
                        </div>
                      )}
                    </div>
                  </div>

                  {result.ok && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-300/60 dark:border-emerald-500/25 pt-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenFunctionByName(activeExercise.fn.name)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-white/80 dark:bg-[#0b111d] px-2.5 py-1.5 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                      >
                        <span>Apri {activeExercise.fn.name}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (safeCursor + 1 < filteredExercises.length) {
                            setExerciseCursor(safeCursor + 1);
                          } else if (selectedLevelNum < 12) {
                            handleSelectLevel(selectedLevelNum + 1);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        <span>
                          {safeCursor + 1 < filteredExercises.length
                            ? 'Prossimo esercizio'
                            : selectedLevelNum < 12
                              ? `Passa al Livello ${String(selectedLevelNum + 1).padStart(2, '0')}`
                              : 'Livello completato!'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
