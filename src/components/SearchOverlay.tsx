import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookMarked, CornerDownLeft, GitBranch, Lock, Search, X } from 'lucide-react';
import {
  DIMENSION_META,
  DimensionFilter,
  LANE_META,
  LaneFilter,
  ORDERED_LANES,
  PbeFunction,
  PbeModule,
} from '../types/catalog';
import { filterGlossaryTerms, GLOSSARY_CATEGORY_META, GlossaryTerm } from '../data/glossaryData';
import {
  GoalWorkflow,
  searchWorkflows,
  WORKFLOW_CATEGORY_META,
} from '../data/workflowsData';
import { searchFunctions } from '../utils/catalogSearch';
import {
  ProgressionState,
  getFunctionLockStatus,
  getWorkflowLockStatus,
} from '../utils/progressionUnlock';
import { InlineMarkdown } from './InlineMarkdown';

interface SearchOverlayProps {
  open: boolean;
  initialQuery?: string;
  modules: PbeModule[];
  functions: PbeFunction[];
  progression: ProgressionState;
  onClose: () => void;
  onSelectFunction: (fn: PbeFunction) => void;
  onSelectWorkflow?: (workflow: GoalWorkflow) => void;
  onSelectGlossaryTerm?: (term: GlossaryTerm) => void;
}

type SearchHit =
  | { kind: 'workflow'; item: GoalWorkflow }
  | { kind: 'glossary'; item: GlossaryTerm }
  | { kind: 'function'; item: PbeFunction };

const SUGGESTIONS = [
  'illuminare un testo',
  'ombre morbide',
  'hud fisso',
  'collisioni',
  'estrusione 2.5D',
  'HWND',
];

export function SearchOverlay({
  open,
  initialQuery = '',
  modules,
  functions,
  progression,
  onClose,
  onSelectFunction,
  onSelectWorkflow,
  onSelectGlossaryTerm,
}: SearchOverlayProps) {
  const [query, setQuery] = useState(initialQuery);
  const [lane, setLane] = useState<LaneFilter>('all');
  const [dimension, setDimension] = useState<DimensionFilter>('all');
  const [moduleId, setModuleId] = useState<string>('all');
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const functionByName = useMemo(
    () => new Map(functions.map((f) => [f.name, f])),
    [functions]
  );

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setActiveIdx(0);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [open, initialQuery]);

  const workflowMatches = useMemo(() => {
    if (!query.trim() || !onSelectWorkflow) return [];
    if (lane !== 'all' || moduleId !== 'all' || dimension !== 'all') return [];
    return searchWorkflows(query, 'all').slice(0, 3);
  }, [query, lane, moduleId, dimension, onSelectWorkflow]);

  const glossaryMatches = useMemo(() => {
    if (!query.trim() || !onSelectGlossaryTerm) return [];
    // Show top 3 matching glossary concepts when searching across all lanes/modules
    if (lane !== 'all' || moduleId !== 'all' || dimension !== 'all') return [];
    return filterGlossaryTerms(query, 'all').slice(0, 3);
  }, [query, lane, moduleId, dimension, onSelectGlossaryTerm]);

  const results = useMemo(
    () =>
      searchFunctions(functions, {
        query,
        moduleId,
        lane,
        dimension,
        limit: 40,
      }),
    [functions, query, moduleId, lane, dimension]
  );

  const allHits = useMemo<SearchHit[]>(() => {
    const out: SearchHit[] = [];
    for (const wf of workflowMatches) {
      out.push({ kind: 'workflow', item: wf });
    }
    for (const g of glossaryMatches) {
      out.push({ kind: 'glossary', item: g });
    }
    for (const f of results) {
      out.push({ kind: 'function', item: f });
    }
    return out;
  }, [workflowMatches, glossaryMatches, results]);

  // Reset highlight index when hits change
  useEffect(() => {
    setActiveIdx(0);
  }, [query, lane, dimension, moduleId]);

  // Keep active row scrolled into view
  useEffect(() => {
    if (!open) return;
    const container = listRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-hit-index="${activeIdx}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, open]);

  // Keyboard navigation: Escape, ArrowDown, ArrowUp, Enter
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (allHits.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (prev + 1) % allHits.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) => (prev - 1 + allHits.length) % allHits.length);
      } else if (e.key === 'Enter') {
        const target = allHits[activeIdx] ?? allHits[0];
        if (!target) return;
        e.preventDefault();
        if (target.kind === 'workflow') {
          onSelectWorkflow?.(target.item);
        } else if (target.kind === 'glossary') {
          onSelectGlossaryTerm?.(target.item);
        } else {
          onSelectFunction(target.item);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, allHits, activeIdx, onClose, onSelectFunction, onSelectWorkflow, onSelectGlossaryTerm]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 dark:bg-black/70 px-4 pt-12 pb-8 backdrop-blur-sm sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Ricerca API PyBitEngine"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700/90 bg-white dark:bg-[#0f1522] shadow-2xl">
        {/* Search input header */}
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Scrivi cosa vuoi fare (es. illuminare un testo, ombre, hud fisso) o una funzione..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none sm:text-[15px]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-slate-100 cursor-pointer"
            >
              Pulisci
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            aria-label="Chiudi ricerca"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lane + module filter row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0c111c] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtra per modalità">
            <button
              type="button"
              onClick={() => setLane('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                lane === 'all'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Tutte
            </button>
            {ORDERED_LANES.map((l) => {
              const meta = LANE_META[l];
              const active = lane === l;
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLane(l)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dimension}
              onChange={(e) => setDimension(e.target.value as DimensionFilter)}
              aria-label="Filtra per dimensione 2D o 2.5D"
              className="rounded-md border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#121a2a] px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-sky-500"
            >
              <option value="all">2D + 2.5D + Core</option>
              <option value="2d">Solo 2D</option>
              <option value="2.5d">Solo 2.5D &amp; Profondità</option>
              <option value="core">Solo Core &amp; Sistema</option>
            </select>

            <select
              value={moduleId}
              onChange={(e) => setModuleId(e.target.value)}
              aria-label="Filtra per modulo"
              className="rounded-md border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#121a2a] px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-sky-500"
            >
              <option value="all">Tutti i 13 moduli</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} ({m.counts.total})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick suggestions when query is empty */}
        {!query.trim() && (
          <div className="border-b border-slate-200/80 dark:border-slate-800/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Ricerche rapide:</span>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="rounded border border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900/80 px-2 py-0.5 text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results list (Glossary concepts + API Functions) */}
        <div ref={listRef} className="flex-1 overflow-y-auto divide-y divide-slate-200/90 dark:divide-slate-800/70">
          {allHits.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Nessuna funzione o concetto trovato per &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                Prova a rimuovere i filtri di corsia/modulo oppure descrivi l’azione (es.
                &ldquo;finestra trasparente&rdquo;, &ldquo;ombre e luci&rdquo;, &ldquo;HWND&rdquo;).
              </p>
            </div>
          ) : (
            <>
              {workflowMatches.length > 0 && (
                <div className="bg-emerald-50/50 dark:bg-[#09131d]">
                  <div className="px-4 py-1.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300/95 border-b border-slate-200/80 dark:border-slate-800/70">
                    CATENE &amp; OBIETTIVI COMPLETI ({workflowMatches.length}) · TUTTI I PASSAGGI IN ORDINE
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800/60">
                    {workflowMatches.map((wf, idx) => {
                      const isActive = activeIdx === idx;
                      const catMeta = WORKFLOW_CATEGORY_META[wf.category];
                      const wfLock = getWorkflowLockStatus(progression, wf, functionByName);
                      return (
                        <button
                          key={wf.id}
                          type="button"
                          data-hit-index={idx}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => {
                            onSelectWorkflow?.(wf);
                            onClose();
                          }}
                          className={`flex w-full items-start justify-between gap-4 px-4 py-3 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-inset ring-emerald-500/40'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {wfLock.unlocked ? (
                                <GitBranch className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                              )}
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {wf.title}
                              </span>
                              <span className="text-slate-400 dark:text-slate-600">·</span>
                              <span className={`font-mono text-xs ${catMeta.accentText}`}>
                                {wf.steps.length} passi
                              </span>
                              {!wfLock.unlocked && (
                                <>
                                  <span className="text-slate-400 dark:text-slate-600">·</span>
                                  <span className="font-mono text-xs text-amber-700 dark:text-amber-300">
                                    Bloccato · {wfLock.shortBadge}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs text-slate-700 dark:text-slate-300">
                              {wf.studentGoal}
                            </p>
                          </div>
                          {isActive ? (
                            <CornerDownLeft className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {glossaryMatches.length > 0 && (
                <div className="bg-sky-50/40 dark:bg-[#0a101b]">
                  <div className="px-4 py-1.5 font-mono text-[11px] font-semibold text-cyan-700 dark:text-cyan-300/90 border-b border-slate-200/80 dark:border-slate-800/70">
                    GLOSSARIO &amp; CONCETTI BASE ({glossaryMatches.length})
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800/60">
                    {glossaryMatches.map((term, idx) => {
                      const hitIdx = workflowMatches.length + idx;
                      const isActive = activeIdx === hitIdx;
                      const catMeta = GLOSSARY_CATEGORY_META[term.category];
                      return (
                        <button
                          key={term.id}
                          type="button"
                          data-hit-index={hitIdx}
                          onMouseEnter={() => setActiveIdx(hitIdx)}
                          onClick={() => {
                            onSelectGlossaryTerm?.(term);
                            onClose();
                          }}
                          className={`flex w-full items-start justify-between gap-4 px-4 py-3 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-sky-50 dark:bg-sky-500/15 ring-1 ring-inset ring-sky-500/40'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <BookMarked className="h-3.5 w-3.5 shrink-0 text-cyan-700 dark:text-cyan-300" />
                              <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                                <InlineMarkdown text={term.term} />
                              </span>
                              <span className="text-slate-400 dark:text-slate-600">·</span>
                              <span className={`font-mono text-xs ${catMeta.accentText}`}>
                                {catMeta.label}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs text-slate-700 dark:text-slate-300">
                              <InlineMarkdown text={term.simpleMeaning} />
                            </p>
                          </div>
                          {isActive ? (
                            <CornerDownLeft className="mt-1 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                          ) : (
                            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.map((fn, idx) => {
                const hitIdx = workflowMatches.length + glossaryMatches.length + idx;
                const isActive = activeIdx === hitIdx;
                const laneInfo = LANE_META[fn.lane];
                const dimInfo = DIMENSION_META[fn.dimension];
                const optCount = fn.params.filter((p) => !p.required).length;
                const fnLock = getFunctionLockStatus(progression, fn);
                return (
                  <button
                    key={fn.id}
                    type="button"
                    data-hit-index={hitIdx}
                    onMouseEnter={() => setActiveIdx(hitIdx)}
                    onClick={() => {
                      onSelectFunction(fn);
                      onClose();
                    }}
                    className={`flex w-full items-start justify-between gap-4 px-4 py-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-sky-50 dark:bg-sky-500/15 ring-1 ring-inset ring-sky-500/40'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {!fnLock.unlocked && (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                        <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {fn.name}
                        </span>
                        <span className="text-slate-400 dark:text-slate-600">·</span>
                        <span className={`font-mono text-xs font-medium ${laneInfo.accentText}`}>
                          {laneInfo.shortLabel}
                        </span>
                        <span className="text-slate-400 dark:text-slate-600">·</span>
                        <span className={`font-mono text-xs font-medium ${dimInfo.accentText}`}>
                          {dimInfo.shortLabel}
                        </span>
                        <span className="text-slate-400 dark:text-slate-600">·</span>
                        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">{fn.module}</span>
                        {!fnLock.unlocked ? (
                          <>
                            <span className="text-slate-400 dark:text-slate-600">·</span>
                            <span className="font-mono text-xs text-amber-700 dark:text-amber-300">
                              Bloccato · {fnLock.shortBadge}
                            </span>
                          </>
                        ) : optCount > 0 ? (
                          <>
                            <span className="text-slate-400 dark:text-slate-600">·</span>
                            <span className="text-xs text-emerald-700 dark:text-emerald-400/90 tabular-nums">
                              {optCount} default
                            </span>
                          </>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                        <InlineMarkdown text={fn.description} />
                      </p>
                    </div>
                    {isActive ? (
                      <CornerDownLeft className="mt-1 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    ) : (
                      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-500" />
                    )}
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* Footer summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b101a] px-4 py-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="tabular-nums">
            {workflowMatches.length > 0 ? `${workflowMatches.length} catene complete · ` : ''}
            {results.length} {results.length === 1 ? 'funzione' : 'funzioni'}
            {results.length === 40 ? ' (prime 40)' : ''}
            {glossaryMatches.length > 0 ? ` · ${glossaryMatches.length} dal glossario` : ''}
          </span>
          <span className="hidden sm:inline">
            Usa ↑ ↓ per scorrere · Invio per aprire · Esc per chiudere
          </span>
        </div>
      </div>
    </div>
  );
}
