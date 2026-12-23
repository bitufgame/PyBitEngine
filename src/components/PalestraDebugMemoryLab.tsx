import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bug,
  CheckCircle2,
  Cpu,
  HardDrive,
  Lock,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { PbeFunction } from '../types/catalog';
import { DEBUG_CHALLENGES, DebugChallenge } from '../data/debugChallengesData';
import {
  buildAllDebugChallenges,
  buildExhaustiveDebugChallenges,
} from '../utils/debugChallengeGenerator';
import {
  computeEngineMemoryBudget,
  DEFAULT_MEMORY_INPUT,
  formatBytesItalian,
  generateMemoryBudgetCode,
  MEMORY_PRESETS,
  MemoryBudgetInput,
  RectGpuFormatId,
} from '../utils/memoryBudgetMath';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';

interface PalestraDebugMemoryLabProps {
  allFunctions: PbeFunction[];
  isCloudSignedIn: boolean;
  onOpenProgress: () => void;
  onOpenFunctionByName: (fnName: string) => void;
}

type DebugSourceFilter = 'all' | 'curated' | 'api' | 'exhaustive';
type DebugLevelFilter = 'all' | 'Base' | 'Intermedio' | 'Avanzato';
type MemoryModuleTab = 'graphics' | 'world-audio-media' | 'system-pack';

const DEBUG_MODULES = [
  'all',
  'PBE_WINDOW',
  'PBE_DX12',
  'PBE_RECT',
  'PBE_TEXT',
  'PBE_SPRITE',
  'PBE_LINE',
  'PBE_AUDIO',
  'PBE_MEDIA',
  'PBE_PARTICLE',
  'PBE_WORLD',
  'PBE_EVENT',
  'PBE_PACK',
  'PBE_COMMON',
] as const;

const DEBUG_SOLVED_KEY = 'pbe_debug_solved_v1';

function loadSolvedDebugIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DEBUG_SOLVED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveSolvedDebugIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEBUG_SOLVED_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage quota errors
  }
}

export function PalestraDebugMemoryLab({
  allFunctions,
  isCloudSignedIn,
  onOpenProgress,
  onOpenFunctionByName,
}: PalestraDebugMemoryLabProps) {
  const fullChallengeBank = useMemo(
    () => buildAllDebugChallenges(allFunctions),
    [allFunctions]
  );
  const exhaustiveApiBank = useMemo(
    () => buildExhaustiveDebugChallenges(allFunctions).filter((ch) => !ch.curated),
    [allFunctions]
  );
  const guestStarterChallenges = useMemo(
    () => DEBUG_CHALLENGES.filter((c) => c.guestFree),
    []
  );

  // Debug filters
  const [sourceFilter, setSourceFilter] = useState<DebugSourceFilter>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<DebugLevelFilter>('all');
  const [debugSearch, setDebugSearch] = useState<string>('');
  const [cursor, setCursor] = useState<number>(0);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [solvedIds, setSolvedIds] = useState<Set<string>>(() => loadSolvedDebugIds());

  // Memory calculator state
  const [memTab, setMemTab] = useState<MemoryModuleTab>('graphics');
  const [activePresetId, setActivePresetId] = useState<string>(MEMORY_PRESETS[0].id);
  const [memInput, setMemInput] = useState<MemoryBudgetInput>(() => ({
    ...DEFAULT_MEMORY_INPUT,
    ...MEMORY_PRESETS[0].config,
  }));

  const filteredChallenges: DebugChallenge[] = useMemo(() => {
    if (!isCloudSignedIn) {
      return guestStarterChallenges;
    }
    const q = debugSearch.trim().toLowerCase();
    const baseBank = sourceFilter === 'exhaustive' ? exhaustiveApiBank : fullChallengeBank;
    return baseBank.filter((ch) => {
      if (sourceFilter === 'curated' && !ch.curated) return false;
      if (sourceFilter === 'api' && ch.curated) return false;
      if (moduleFilter !== 'all' && ch.module !== moduleFilter) return false;
      if (levelFilter !== 'all' && ch.level !== levelFilter) return false;
      if (q) {
        const hay = `${ch.title} ${ch.relatedApi} ${ch.module} ${ch.symptom} ${ch.cSourceRef}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    isCloudSignedIn,
    guestStarterChallenges,
    fullChallengeBank,
    exhaustiveApiBank,
    sourceFilter,
    moduleFilter,
    levelFilter,
    debugSearch,
  ]);

  const safeCursor =
    filteredChallenges.length > 0 ? Math.min(cursor, filteredChallenges.length - 1) : 0;
  const activeChallenge: DebugChallenge | null = filteredChallenges[safeCursor] ?? null;

  const chosenOption = activeChallenge ? answers[activeChallenge.id] : undefined;
  const answered = typeof chosenOption === 'number';
  const isCorrect = Boolean(activeChallenge && answered && chosenOption === activeChallenge.correctIndex);

  const totalSolvedInPool = useMemo(() => {
    const pool = isCloudSignedIn ? fullChallengeBank : guestStarterChallenges;
    let count = 0;
    for (const ch of pool) {
      if (solvedIds.has(ch.id) || answers[ch.id] === ch.correctIndex) count++;
    }
    return count;
  }, [isCloudSignedIn, fullChallengeBank, guestStarterChallenges, solvedIds, answers]);

  const quickWindow = useMemo(() => {
    const total = filteredChallenges.length;
    if (total === 0) return [];
    const maxButtons = 9;
    let start = Math.max(0, safeCursor - 4);
    const end = Math.min(total, start + maxButtons);
    if (end - start < maxButtons) {
      start = Math.max(0, end - maxButtons);
    }
    return filteredChallenges.slice(start, end).map((ch, i) => ({
      ch,
      idx: start + i,
    }));
  }, [filteredChallenges, safeCursor]);

  const memBudget = useMemo(() => computeEngineMemoryBudget(memInput), [memInput]);
  const memCode = useMemo(() => generateMemoryBudgetCode(memInput), [memInput]);

  const handleChooseOption = (idx: number) => {
    if (!activeChallenge || answered) return;
    setAnswers((prev) => ({ ...prev, [activeChallenge.id]: idx }));
    if (idx === activeChallenge.correctIndex && !solvedIds.has(activeChallenge.id)) {
      const next = new Set(solvedIds);
      next.add(activeChallenge.id);
      setSolvedIds(next);
      saveSolvedDebugIds(next);
    }
  };

  const handleRandomChallenge = () => {
    if (filteredChallenges.length <= 1) return;
    const nextIdx = (safeCursor + 1 + Math.floor(Math.random() * (filteredChallenges.length - 1))) % filteredChallenges.length;
    setCursor(nextIdx);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = MEMORY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (!isCloudSignedIn && !preset.guestFree) return;
    setActivePresetId(preset.id);
    setMemInput({
      ...DEFAULT_MEMORY_INPUT,
      ...preset.config,
    });
  };

  const codeLines = activeChallenge ? activeChallenge.buggyCode.split('\n') : [];

  return (
    <div className="space-y-10" data-testid="palestra-debug-memory-lab">
      {/* ================================================================
          SECTION A: "TROVA IL BUG!" INTERACTIVE DEBUGGING ARENA (1,400)
         ================================================================ */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Bug className="h-4 w-4" />
              <span>
                {isCloudSignedIn
                  ? `Sfide Debug «Trova il Bug!» · ${fullChallengeBank.length.toLocaleString('it-IT')} sfide (${DEBUG_CHALLENGES.length} trappole C curate + ${allFunctions.length.toLocaleString('it-IT')} API)`
                  : `Assaggio Sfide Debug (${guestStarterChallenges.length} libere su ${fullChallengeBank.length.toLocaleString('it-IT')})`}
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Allena l’occhio sui bug reali di PyBitEngine (verificati nei sorgenti C su tutte le {allFunctions.length.toLocaleString('it-IT')} API)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Leggi il sintomo, ispeziona la riga evidenziata in rosso e scegli la diagnosi tecnica esatta per sbloccare la spiegazione C e il codice corretto.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-1.5 font-mono text-xs tabular-nums">
              Risolte:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {totalSolvedInPool}/{(isCloudSignedIn ? fullChallengeBank : guestStarterChallenges).length.toLocaleString('it-IT')}
              </strong>
            </div>
            {Object.keys(answers).length > 0 && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-sky-400 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Riprova sessione</span>
              </button>
            )}
          </div>
        </div>

        {/* Full Signed-In Filters (Source, Module, Level, Search + Random) */}
        {isCloudSignedIn ? (
          <div className="pbe-card rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `Tutte (${fullChallengeBank.length.toLocaleString('it-IT')})` },
                    { id: 'curated', label: `Trappole C Curate (${DEBUG_CHALLENGES.length})` },
                    { id: 'api', label: `1 per API (${allFunctions.length.toLocaleString('it-IT')})` },
                    { id: 'exhaustive', label: `Tutti i casi API (${exhaustiveApiBank.length.toLocaleString('it-IT')})` },
                  ] as Array<{ id: DebugSourceFilter; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSourceFilter(opt.id);
                      setCursor(0);
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      sourceFilter === opt.id
                        ? 'border-amber-400 dark:border-amber-500/60 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleRandomChallenge}
                disabled={filteredChallenges.length <= 1}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-sky-500" />
                <span>Sfida casuale</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_190px_150px]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={debugSearch}
                  onChange={(e) => {
                    setDebugSearch(e.target.value);
                    setCursor(0);
                  }}
                  placeholder="Cerca sfida per funzione, bug o modulo (es. FRectExtrude, FAudioInit, MAX, 255)..."
                  aria-label="Cerca sfida debug"
                  className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                />
              </div>

              <select
                value={moduleFilter}
                onChange={(e) => {
                  setModuleFilter(e.target.value);
                  setCursor(0);
                }}
                aria-label="Filtra sfide debug per modulo"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                {DEBUG_MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m === 'all' ? 'Tutti i 13 moduli' : m}
                  </option>
                ))}
              </select>

              <select
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value as DebugLevelFilter);
                  setCursor(0);
                }}
                aria-label="Filtra sfide debug per difficoltà"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                <option value="all">Tutti i livelli</option>
                <option value="Base">Base</option>
                <option value="Intermedio">Intermedio</option>
                <option value="Avanzato">Avanzato</option>
              </select>
            </div>
          </div>
        ) : null}

        {/* Compact Challenge Navigator */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {isCloudSignedIn && (
              <button
                type="button"
                disabled={safeCursor <= 0}
                onClick={() => setCursor((c) => Math.max(0, c - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Prec</span>
              </button>
            )}

            {quickWindow.map(({ ch, idx }) => {
              const active = activeChallenge?.id === ch.id;
              const userAns = answers[ch.id];
              const ok = solvedIds.has(ch.id) || userAns === ch.correctIndex;
              const wrong = typeof userAns === 'number' && userAns !== ch.correctIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setCursor(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-950 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="font-mono text-[10.5px] text-slate-500">
                    #{String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="max-w-[165px] truncate">{isCloudSignedIn ? ch.relatedApi : ch.title}</span>
                  {ok && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                  {wrong && <XCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />}
                </button>
              );
            })}

            {isCloudSignedIn && (
              <button
                type="button"
                disabled={safeCursor >= filteredChallenges.length - 1}
                onClick={() => setCursor((c) => Math.min(filteredChallenges.length - 1, c + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <span>Succ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {!isCloudSignedIn && (
              <button
                type="button"
                onClick={onOpenProgress}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-sky-400/60 bg-sky-50/60 dark:bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/20 cursor-pointer"
              >
                <Lock className="h-3 w-3" />
                <span>
                  +{(fullChallengeBank.length - guestStarterChallenges.length).toLocaleString('it-IT')} sfide su tutte le API gratis con Google
                </span>
              </button>
            )}
          </div>

          {isCloudSignedIn && filteredChallenges.length > 0 && (
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Sfida {safeCursor + 1} / {filteredChallenges.length.toLocaleString('it-IT')}
            </span>
          )}
        </div>

        {/* Active Challenge Card */}
        {!activeChallenge ? (
          <div className="pbe-card rounded-xl p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Nessuna sfida di debug corrisponde ai filtri attuali.
            </p>
            <button
              type="button"
              onClick={() => {
                setSourceFilter('all');
                setModuleFilter('all');
                setLevelFilter('all');
                setDebugSearch('');
                setCursor(0);
              }}
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
            >
              Reimposta filtri debug
            </button>
          </div>
        ) : (
          <article className="pbe-card rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    {activeChallenge.module}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-amber-700 dark:text-amber-300">{activeChallenge.level}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {activeChallenge.curated ? 'Trappola C Curata' : 'Sfida Contratto API'}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">{activeChallenge.cSourceRef}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeChallenge.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenFunctionByName(activeChallenge.relatedApi)}
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
              >
                <span>Scheda {activeChallenge.relatedApi}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Symptom box */}
            <div className="rounded-lg border border-amber-200 dark:border-amber-500/25 bg-amber-50/75 dark:bg-[#14110b] px-4 py-3 text-xs sm:text-[13px] text-amber-950 dark:text-amber-100">
              <strong className="font-semibold text-amber-800 dark:text-amber-300">Sintomo osservato: </strong>
              <InlineMarkdown text={activeChallenge.symptom} />
            </div>

            {/* Buggy Code with Highlighted Line */}
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060b14]">
              <div className="flex items-center justify-between border-b border-slate-800 bg-[#0b1220] px-4 py-2 font-mono text-[11px] text-slate-400">
                <span>script_con_bug.py</span>
                <span className="text-rose-400">
                  Riga sospetta evidenziata: #{activeChallenge.bugLineIndex + 1}
                </span>
              </div>
              <div className="overflow-x-auto py-3 font-mono text-xs leading-relaxed">
                {codeLines.map((line, idx) => {
                  const isBugLine = idx === activeChallenge.bugLineIndex;
                  return (
                    <div
                      key={idx}
                      className={`flex gap-3 px-4 py-0.5 ${
                        isBugLine
                          ? 'border-l-2 border-rose-500 bg-rose-500/15 text-rose-100'
                          : 'text-slate-200'
                      }`}
                    >
                      <span className="w-5 shrink-0 select-none text-right text-slate-500 tabular-nums">
                        {idx + 1}
                      </span>
                      <code className="whitespace-pre">{line || ' '}</code>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Options */}
            <div className="space-y-2.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                <InlineMarkdown text={activeChallenge.question} />
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {activeChallenge.options.map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx];
                  const isSelected = chosenOption === idx;
                  const isRightChoice = idx === activeChallenge.correctIndex;
                  let cls =
                    'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-800 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-500/60';
                  if (answered) {
                    if (isRightChoice) {
                      cls =
                        'border-emerald-400 dark:border-emerald-500/70 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-100';
                    } else if (isSelected) {
                      cls =
                        'border-rose-400 dark:border-rose-500/70 bg-rose-50 dark:bg-rose-500/15 text-rose-950 dark:text-rose-100';
                    } else {
                      cls =
                        'border-slate-200/70 dark:border-slate-800/70 bg-slate-50/70 dark:bg-[#080d17]/60 text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => handleChooseOption(idx)}
                      className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left text-xs leading-relaxed transition-all cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/25 font-mono text-[11px] font-bold">
                        {letter}
                      </span>
                      <span><InlineMarkdown text={opt} /></span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Feedback + Fixed Code */}
            {answered && (
              <div className="space-y-4 border-t border-slate-200/80 dark:border-slate-800/80 pt-4">
                <div
                  className={`rounded-lg border p-4 text-xs sm:text-[13px] leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100'
                      : 'border-rose-300 dark:border-rose-500/40 bg-rose-50/80 dark:bg-rose-500/10 text-rose-950 dark:text-rose-100'
                  }`}
                >
                  <div className="font-bold mb-1">
                    {isCorrect
                      ? 'Diagnosi esatta! Hai centrato il comportamento reale del motore C.'
                      : 'Quasi! Ecco perché succede davvero nei sorgenti C:'}
                  </div>
                  <p><InlineMarkdown text={activeChallenge.explanation} /></p>
                </div>

                <CodeBlock code={activeChallenge.fixedCode} label="Python · Codice corretto e verificato" />

                {safeCursor + 1 < filteredChallenges.length && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setCursor((c) => Math.min(filteredChallenges.length - 1, c + 1))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                    >
                      <span>Prossima sfida debug</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>
        )}
      </section>

      {/* ================================================================
          SECTION B: FULL 11-MODULE MEMORY BUDGET & RUNTIME LIMITS CALCULATOR
         ================================================================ */}
      <section className="space-y-5 border-t border-slate-200/90 dark:border-slate-800/80 pt-8">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
            <HardDrive className="h-4 w-4" />
            <span>
              Calcolatore Budget RAM/VRAM &amp; Limiti Runtime · Tutti gli 11 Moduli (pbe_*.c · VirtualAlloc · DX12)
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dimensiona la scena e genera il codice <code className="font-mono text-sky-600 dark:text-sky-400">*Reserve</code> / <code className="font-mono text-sky-600 dark:text-sky-400">*SetLimit</code> / <code className="font-mono text-sky-600 dark:text-sky-400">*MemoryStats</code>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Copre tutti gli 11 moduli gestiti in memoria (Rect, Sprite, Testi SDF, Linee, DX12, World, Audio XAudio2, Media GIF, Eventi, Finestra e Pack SIMD) con calcolo reale dei buffer CPU/GPU e triplo buffering Upload 3×.
          </p>
        </div>

        {/* 6 Quick Presets (2 guest-free preview, 4 unlocked with Google) */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {MEMORY_PRESETS.map((preset) => {
            const lockedPreset = !isCloudSignedIn && !preset.guestFree;
            const selected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => (lockedPreset ? onOpenProgress() : handleSelectPreset(preset.id))}
                className={`rounded-lg border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15'
                    : lockedPreset
                      ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#080d17]/70 opacity-85 hover:border-sky-400'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] hover:border-sky-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {preset.label}
                  </span>
                  {lockedPreset ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      <Lock className="h-3 w-3" />
                      <span>Google</span>
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                      {selected ? 'Attivo' : 'Carica'}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                  {preset.desc}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: 11-Module Interactive Controls (locked sliders for guest with clear CTA) */}
          {!isCloudSignedIn ? (
            <div className="pbe-card rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Anteprima Ospite · 2 Preset attivi · Sliders completi con Google</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Personalizza tutti gli 11 moduli del motore gratis con Account Google
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  Puoi già testare qui a fianco i 2 preset <strong>Indie 2D Classico</strong> e <strong>Dungeon 2.5D HDR</strong> con telemetria RAM/VRAM e codice Python pronto. Accedendo gratis con Google sblocchi tutti i <strong>6 preset</strong> (inclusi RPG Completo, Bullet Hell 50k, Sciame MAX 100k e Overlay Trasparente) e tutti gli slider personalizzati per <code>FRect*</code>, <code>FSprite*</code>, <code>FText*</code>, <code>FLine*</code>, <code>FDx12*</code>, <code>FWorld*</code>, <code>FAudio*</code>, <code>FMedia*</code>, <code>FEvent*</code>, <code>FWindow*</code> e <code>FPack*</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenProgress}
                className="pbe-btn-primary inline-flex items-center justify-center gap-2 self-start rounded-lg px-4 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Sblocca tutti gli 11 moduli gratis con Google</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="pbe-card rounded-xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-sky-500" />
                  <span>Controlli 11 Moduli ({memBudget.activeModuleCount}/11 attivi)</span>
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-0.5 text-[11px]">
                  {(
                    [
                      { id: 'graphics', label: 'Grafica & DX12' },
                      { id: 'world-audio-media', label: 'World, Audio & GIF' },
                      { id: 'system-pack', label: 'Eventi, Win & Pack' },
                    ] as Array<{ id: MemoryModuleTab; label: string }>
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setMemTab(t.id)}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        memTab === t.id
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {memTab === 'graphics' && (
                <div className="space-y-3.5">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Rettangoli (`FRectReserve`)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">
                        {memInput.rects.toLocaleString('it-IT')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={150000}
                      step={500}
                      value={memInput.rects}
                      onChange={(e) => setMemInput((p) => ({ ...p, rects: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <div className="font-mono text-slate-700 dark:text-slate-300">
                      Formato GPU Rettangoli (`FDx12SetRectFormat`)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'xy_rgba8_soa', label: 'SoA 12 B', sub: 'MAX 100k' },
                          { id: 'rgba8', label: 'RGBA8 20 B', sub: 'Default' },
                          { id: 'rgba32', label: 'RGBA32 32 B', sub: 'HDR Pro' },
                        ] as Array<{ id: RectGpuFormatId; label: string; sub: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMemInput((p) => ({ ...p, rectGpuFormat: opt.id }))}
                          className={`rounded-lg border px-2 py-1.5 text-center transition-colors cursor-pointer ${
                            memInput.rectGpuFormat === opt.id
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div className="font-mono font-bold text-[11px]">{opt.label}</div>
                          <div className="text-[10px] opacity-80">{opt.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Collider Rect</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.colliders}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2048}
                        step={32}
                        value={memInput.colliders}
                        onChange={(e) => setMemInput((p) => ({ ...p, colliders: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Sprite / Texture</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">
                          {memInput.sprites} / {memInput.spriteTextures}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10000}
                        step={100}
                        value={memInput.sprites}
                        onChange={(e) => setMemInput((p) => ({ ...p, sprites: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Testi SDF</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.texts}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={500}
                        step={8}
                        value={memInput.texts}
                        onChange={(e) => setMemInput((p) => ({ ...p, texts: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Vertici FLine</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.lineVertices}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={65536}
                        step={1024}
                        value={memInput.lineVertices}
                        onChange={(e) =>
                          setMemInput((p) => ({
                            ...p,
                            lineVertices: Number(e.target.value),
                            lineSlots: Math.max(p.lineSlots, Math.ceil(Number(e.target.value) / 16)),
                          }))
                        }
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Luci Point/Spot</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.pointLights}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={256}
                        step={4}
                        value={memInput.pointLights}
                        onChange={(e) => setMemInput((p) => ({ ...p, pointLights: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Shadow Blockers</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.shadowBlockers}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={512}
                        step={8}
                        value={memInput.shadowBlockers}
                        onChange={(e) => setMemInput((p) => ({ ...p, shadowBlockers: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>
                </div>
              )}

              {memTab === 'world-audio-media' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Orbite (`FWorldReserve`)</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.worldOrbits}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1024}
                        step={8}
                        value={memInput.worldOrbits}
                        onChange={(e) => setMemInput((p) => ({ ...p, worldOrbits: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Catene World</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.worldChains}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={256}
                        step={4}
                        value={memInput.worldChains}
                        onChange={(e) => setMemInput((p) => ({ ...p, worldChains: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Tracce Audio WAV/MP3</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.audioTracks}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={256}
                        step={4}
                        value={memInput.audioTracks}
                        onChange={(e) => setMemInput((p) => ({ ...p, audioTracks: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Voci XAudio2 simultanee</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.audioVoices}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={128}
                        step={4}
                        value={memInput.audioVoices}
                        onChange={(e) => setMemInput((p) => ({ ...p, audioVoices: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Asset GIF (`FMediaReserve`)</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.mediaAssets}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={64}
                        step={1}
                        value={memInput.mediaAssets}
                        onChange={(e) => setMemInput((p) => ({ ...p, mediaAssets: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>Player GIF attivi</span>
                        <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.mediaPlayers}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={128}
                        step={2}
                        value={memInput.mediaPlayers}
                        onChange={(e) => setMemInput((p) => ({ ...p, mediaPlayers: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Max frame per singola GIF (`PBE_MEDIA_LIMIT_FRAMES`)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">{memInput.mediaMaxFrames}</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={1000}
                      step={30}
                      value={memInput.mediaMaxFrames}
                      onChange={(e) => setMemInput((p) => ({ ...p, mediaMaxFrames: Number(e.target.value) }))}
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>
              )}

              {memTab === 'system-pack' && (
                <div className="space-y-3.5">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Callback Eventi (`FEventReserve`)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">
                        {memInput.eventRegistrations}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2048}
                      step={32}
                      value={memInput.eventRegistrations}
                      onChange={(e) =>
                        setMemInput((p) => ({ ...p, eventRegistrations: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Regioni trasparenti finestra (`FWindowReserve`)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">
                        {memInput.transparentRects}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={256}
                      step={4}
                      value={memInput.transparentRects}
                      onChange={(e) =>
                        setMemInput((p) => ({ ...p, transparentRects: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Max elementi generatori SIMD (`FPackSetLimit`)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">
                        {memInput.packMaxCount.toLocaleString('it-IT')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={250000}
                      step={5000}
                      value={memInput.packMaxCount}
                      onChange={(e) =>
                        setMemInput((p) => ({ ...p, packMaxCount: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Texture Sprite caricate (`PBE_SPRITE_LIMIT_TEXTURES`)</span>
                      <span className="text-sky-700 dark:text-sky-300 tabular-nums">
                        {memInput.spriteTextures}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={512}
                      step={8}
                      value={memInput.spriteTextures}
                      onChange={(e) =>
                        setMemInput((p) => ({ ...p, spriteTextures: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>
                </div>
              )}

              {/* Global Toggles */}
              <div className="flex flex-wrap gap-4 border-t border-slate-200/80 dark:border-slate-800/80 pt-3">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={memInput.useExtrude}
                    onChange={(e) => setMemInput((p) => ({ ...p, useExtrude: e.target.checked }))}
                    className="h-4 w-4 accent-sky-500"
                  />
                  <span>Estrusione 2.5D (+24 B/rect)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={memInput.customUnlimited}
                    onChange={(e) => setMemInput((p) => ({ ...p, customUnlimited: e.target.checked }))}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  <span>SetLimit(0) illimitato</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={memInput.includeMemoryStats}
                    onChange={(e) =>
                      setMemInput((p) => ({ ...p, includeMemoryStats: e.target.checked }))
                    }
                    className="h-4 w-4 accent-violet-500"
                  />
                  <span>Includi report `*MemoryStats()`</span>
                </label>
              </div>
            </div>
          )}

          {/* Right: Real-time Telemetry Breakdown (All 11 Modules) */}
          <div className="pbe-card rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Stima reale RAM &amp; VRAM (struct C verificate)
                </div>
                <span className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                  {memBudget.activeModuleCount} moduli attivi
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    CPU RAM (Tutti gli 11 moduli)
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {formatBytesItalian(memBudget.totalCpuBytes)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    GPU VRAM (Default + Tex + 3× Upload)
                  </div>
                  <div className="mt-1 text-lg font-bold text-sky-700 dark:text-sky-300">
                    {formatBytesItalian(memBudget.totalVramEstimatedBytes)}
                  </div>
                </div>
              </div>

              <dl className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs font-mono tabular-nums">
                <div className="flex justify-between py-1.5">
                  <dt className="text-slate-600 dark:text-slate-400">
                    Rect GPU ({memBudget.bytesPerRectGpu} B) + Extrude (24 B)
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatBytesItalian(memBudget.rectGpuDefaultBytes + memBudget.extrudeGpuBytes)}
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-slate-600 dark:text-slate-400">
                    Sprite + Texture VRAM + Testi/Atlas + Linee
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatBytesItalian(
                      memBudget.spriteGpuBytes +
                        memBudget.spriteTextureVramBytes +
                        memBudget.textGpuBytes +
                        memBudget.textAtlasVramBytes +
                        memBudget.lineGpuBytes
                    )}
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-slate-600 dark:text-slate-400">
                    World + Audio XAudio2 + Media GIF + Eventi/Win (CPU)
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatBytesItalian(
                      memBudget.worldCpuBytes +
                        memBudget.audioCpuBytes +
                        memBudget.mediaCpuBytes +
                        memBudget.eventsWindowCpuBytes
                    )}
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-slate-600 dark:text-slate-400">
                    Ring Upload DX12 (3 frame in flight)
                  </dt>
                  <dd className="font-semibold text-sky-700 dark:text-sky-300">
                    {formatBytesItalian(memBudget.totalGpuUploadBytes)}
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-slate-600 dark:text-slate-400">
                    Allocatore C selezionato
                  </dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {memBudget.usesVirtualAlloc
                      ? 'VirtualAlloc (pagine 4096 B)'
                      : 'Heap allineato 64 B (< 256 KB)'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-[#071510] p-3 text-xs text-emerald-950 dark:text-emerald-200">
              <strong>Prenotazione DXGI consigliata: </strong>
              <span className="font-mono font-bold">
                {formatBytesItalian(memBudget.recommendedVramReserveBytes)}
              </span>{' '}
              via <code>FDx12ReserveVideoMemory</code> (include buffer + texture + swapchain HDR).
            </div>
          </div>
        </div>

        <CodeBlock
          code={memCode}
          label="Python · Setup completo multi-modulo (*SetLimit / *Reserve / *MemoryStats) pronto da incollare"
        />
      </section>
    </div>
  );
}
