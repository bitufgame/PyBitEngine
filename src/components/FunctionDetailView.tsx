import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns2,
  Cpu,
  Gauge,
  GitBranch,
  GraduationCap,
  HelpCircle,
  Layers,
  Lightbulb,
  Link2,
  Lock,
  NotebookPen,
  RefreshCw,
  ShieldCheck,
  Star,
  Terminal,
  XCircle,
} from 'lucide-react';
import { MAX_STUDY_NOTE_LENGTH } from '../utils/accountPerks';
import { buildFunctionQuiz, isFunctionQuizFreeForGuest } from '../utils/functionQuizEngine';
import { DIMENSION_META, LANE_META, PbeFunction, PbeModule } from '../types/catalog';
import { GLOSSARY_TERMS, matchGlossaryTermsInTexts } from '../data/glossaryData';
import {
  classifyFunctionToStage,
  DIFFICULTY_META,
  getFunctionDifficultyByName,
  getStageById,
  getWorkflowDifficulty,
} from '../data/roadmapData';
import {
  getFunctionDependencyChain,
  GOAL_WORKFLOWS,
  GoalWorkflow,
} from '../data/workflowsData';
import { getReturnConvention } from '../utils/returnConvention';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';

interface FunctionDetailViewProps {
  fn: PbeFunction;
  moduleInfo: PbeModule;
  allFunctions: PbeFunction[];
  pairedFn: PbeFunction | null;
  prevFn: PbeFunction | null;
  nextFn: PbeFunction | null;
  isCloudSignedIn?: boolean;
  isBookmarked?: boolean;
  apiNote?: string;
  onToggleBookmark?: (apiName: string) => void;
  onSaveApiNote?: (apiName: string, text: string) => void;
  onOpenProgress?: () => void;
  onBack: () => void;
  onBackToRoadmap?: () => void;
  roadmapReturnLabel?: string;
  onSelectFunction: (target: PbeFunction) => void;
  onOpenFunctionByName?: (fnName: string) => void;
  onOpenWorkflow?: (workflowId: string) => void;
  onOpenGlossary?: () => void;
  onStartTutorial?: (lessonIndex: number) => void;
}

export function FunctionDetailView({
  fn,
  moduleInfo,
  allFunctions,
  pairedFn,
  prevFn,
  nextFn,
  isCloudSignedIn = false,
  isBookmarked = false,
  apiNote = '',
  onToggleBookmark,
  onSaveApiNote,
  onOpenProgress,
  onBack,
  onBackToRoadmap,
  roadmapReturnLabel,
  onSelectFunction,
  onOpenFunctionByName,
  onOpenWorkflow,
  onOpenGlossary,
  onStartTutorial,
}: FunctionDetailViewProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const [showExpertMaxToggle, setShowExpertMaxToggle] = useState(false);
  const [showAdvancedAfter, setShowAdvancedAfter] = useState(false);
  const [showAdvancedWorkflows, setShowAdvancedWorkflows] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [noteOpen, setNoteOpen] = useState(Boolean(apiNote));
  const [noteDraft, setNoteDraft] = useState(apiNote);
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);
  const [fnQuizVariant, setFnQuizVariant] = useState(0);
  const [fnQuizChoice, setFnQuizChoice] = useState<number | null>(null);

  // Reset optional disclosures & function quiz whenever switching to a different function
  useEffect(() => {
    setCompareOpen(false);
    setShowExpertMaxToggle(false);
    setShowAdvancedAfter(false);
    setShowAdvancedWorkflows(false);
    setNoteDraft(apiNote);
    setNoteOpen(Boolean(apiNote));
    setNoteSavedFeedback(false);
    setFnQuizVariant(0);
    setFnQuizChoice(null);
  }, [fn.id, apiNote]);

  const fnQuizUnlocked = isCloudSignedIn || isFunctionQuizFreeForGuest(fn);
  const fnQuiz = useMemo(
    () => buildFunctionQuiz(fn, allFunctions, fnQuizVariant),
    [fn, allFunctions, fnQuizVariant]
  );

  const handleCopyLink = async () => {
    const hash = `#fn/${encodeURIComponent(fn.module)}/${encodeURIComponent(fn.name)}`;
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = fullUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    }
  };

  const laneMeta = LANE_META[fn.lane];
  const dimMeta = DIMENSION_META[fn.dimension];
  const fnClass = useMemo(() => classifyFunctionToStage(fn), [fn]);
  const fnDiffMeta = DIFFICULTY_META[fnClass.level];
  const fnStage = useMemo(() => getStageById(fnClass.stageId), [fnClass.stageId]);
  const returnConv = useMemo(() => getReturnConvention(fn), [fn]);

  const functionByName = useMemo(
    () => new Map(allFunctions.map((f) => [f.name, f])),
    [allFunctions]
  );

  const requiredParams = fn.params.filter((p) => p.required);
  const optionalParams = fn.params.filter((p) => !p.required);

  const matchedTerms = useMemo(
    () =>
      matchGlossaryTermsInTexts(
        [
          fn.wrapperNote,
          fn.nativeBehavior,
          ...fn.validationRules,
          ...fn.errorCodes,
          ...fn.tips,
          ...fn.warnings,
          ...fn.limits,
          ...fn.params.map((p) => p.description),
        ],
        6
      ),
    [fn]
  );

  const depChain = useMemo(() => getFunctionDependencyChain(fn), [fn]);

  // Split "DOPO / ABBINATE" APIs so beginners on Level 1-2 aren't jumped straight into Level 3-4 lighting/2.5D/MAX
  const { currentLevelAfterApis, advancedAfterApis } = useMemo(() => {
    const current: typeof depChain.afterApis = [];
    const advanced: Array<{ name: string; reason: string; level: 1 | 2 | 3 | 4 }> = [];
    for (const ref of depChain.afterApis) {
      const info = getFunctionDifficultyByName(ref.name, functionByName);
      if (info && info.level > fnClass.level) {
        advanced.push({ ...ref, level: info.level });
      } else {
        current.push(ref);
      }
    }
    return { currentLevelAfterApis: current, advancedAfterApis: advanced };
  }, [depChain.afterApis, functionByName, fnClass.level]);

  // Split related workflows so beginners only see same-or-lower level workflows immediately
  const { currentLevelWorkflows, advancedWorkflows } = useMemo(() => {
    const current: GoalWorkflow[] = [];
    const advanced: Array<{ workflow: GoalWorkflow; maxLevel: 1 | 2 | 3 | 4 }> = [];
    for (const id of depChain.relatedWorkflowIds) {
      const wf = GOAL_WORKFLOWS.find((w) => w.id === id);
      if (!wf) continue;
      const { maxLevel } = getWorkflowDifficulty(wf, functionByName);
      if (maxLevel > fnClass.level) {
        advanced.push({ workflow: wf, maxLevel });
      } else {
        current.push(wf);
      }
    }
    return { currentLevelWorkflows: current, advancedWorkflows: advanced };
  }, [depChain.relatedWorkflowIds, functionByName, fnClass.level]);

  // Tuck MAX comparison under an optional disclosure on Level 1-2 NORMAL functions
  const shouldCollapseMaxPair = fn.tier === 'NORMAL' && fnClass.level <= 2;

  // Order comparison cleanly: NORMAL on left, MAX on right
  const normalPair = fn.tier === 'NORMAL' ? fn : pairedFn;
  const maxPair = fn.tier === 'MAX' ? fn : pairedFn;

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & prev/next bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 dark:border-slate-800/80 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {onBackToRoadmap && (
            <button
              type="button"
              onClick={onBackToRoadmap}
              className="inline-flex items-center gap-2 rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 transition-colors hover:border-emerald-400/60 hover:bg-emerald-500/20 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{roadmapReturnLabel ?? 'Torna al Percorso'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Torna a {moduleInfo.id}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              isCloudSignedIn ? onToggleBookmark?.(fn.name) : onOpenProgress?.()
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isCloudSignedIn && isBookmarked
                ? 'border-amber-400 dark:border-amber-500/50 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] text-slate-700 dark:text-slate-300 hover:border-amber-400/60 hover:text-slate-950 dark:hover:text-white'
            }`}
            title={
              isCloudSignedIn
                ? isBookmarked
                  ? 'Rimuovi questa API dai preferiti'
                  : 'Salva questa API nei tuoi preferiti cloud'
                : 'Accedi con Google per salvare le tue API preferite'
            }
          >
            <Star
              className={`h-3.5 w-3.5 ${
                isCloudSignedIn && isBookmarked
                  ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            />
            <span className="hidden sm:inline">
              {isCloudSignedIn && isBookmarked ? 'Preferito' : 'Salva'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            title="Copia il link diretto a questa funzione"
          >
            {linkCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-300">Link copiato</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                <span className="hidden sm:inline">Copia link</span>
              </>
            )}
          </button>
          <button
            type="button"
            disabled={!prevFn}
            onClick={() => prevFn && onSelectFunction(prevFn)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            title={prevFn ? `Precedente: ${prevFn.name}` : undefined}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline max-w-[140px] truncate font-mono">
              {prevFn ? prevFn.name : 'Inizio'}
            </span>
          </button>
          <button
            type="button"
            disabled={!nextFn}
            onClick={() => nextFn && onSelectFunction(nextFn)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            title={nextFn ? `Successiva: ${nextFn.name}` : undefined}
          >
            <span className="hidden sm:inline max-w-[140px] truncate font-mono">
              {nextFn ? nextFn.name : 'Fine'}
            </span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Function Header (zero-pill unboxed metadata) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className={`font-mono font-semibold ${fnDiffMeta.accentText}`}>
            {fnDiffMeta.shortLabel}
          </span>
          <span className="text-slate-400 dark:text-slate-600">·</span>
          <span className={`font-mono font-semibold ${laneMeta.accentText}`}>
            {laneMeta.shortLabel}
          </span>
          <span className="text-slate-400 dark:text-slate-600">·</span>
          <span className={`font-mono font-semibold ${dimMeta.accentText}`}>
            {dimMeta.label}
          </span>
          <span className="text-slate-400 dark:text-slate-600">·</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">{fn.module}</span>
          <span className="text-slate-400 dark:text-slate-600">·</span>
          <span className="text-slate-600 dark:text-slate-400">{fn.group}</span>
        </div>

        <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl break-all">
          {fn.name}
        </h1>

        <p className="max-w-3xl text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          <InlineMarkdown text={fn.description} />
        </p>

        {/* Friendly beginner prerequisite notice when opening a Level 3 or Level 4 function directly */}
        {fnClass.level >= 3 && (
          <div className="flex flex-col gap-2 rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] px-4 py-3 text-xs text-slate-700 dark:text-slate-300 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <strong className={`font-semibold ${fnDiffMeta.accentText}`}>
                {fnDiffMeta.shortLabel}:
              </strong>{' '}
              {fnClass.level === 3
                ? 'se stai iniziando ora, prima completa le basi (Finestra, Rettangoli, Input, Camera, Proporzioni e Game Loop nelle Lezioni 0–12).'
                : 'questa è un’ottimizzazione per esperti (migliaia di oggetti o puntatori C diretti). Per i tuoi primi giochi resta sulle funzioni F* dei Livelli 1–2.'}
            </div>
            {onStartTutorial && (
              <button
                type="button"
                onClick={() => onStartTutorial(fnClass.level === 3 ? 0 : 17)}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1.5 font-medium text-sky-700 dark:text-sky-300 transition-colors hover:border-sky-500/50 hover:text-sky-900 dark:hover:text-sky-200 cursor-pointer sm:self-center"
              >
                <span>
                  {fnClass.level === 3 ? 'Inizia dal Tutorial (Lezione 0)' : 'Leggi Lezione 17 · Batch'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* Primary Signature block */}
      <section aria-label="Firma della funzione">
        <CodeBlock
          code={fn.signature}
          label={fn.tier === 'NORMAL' ? 'Firma Python · Wrapper NORMAL' : 'Firma ABI C · Puntatore MAX'}
          caption={fn.cExport ? `Simbolo DLL: ${fn.cExport}` : fn.dll}
          compact
        />
      </section>

      {/* Wrapper vs Direct DLL Pointer card + Pair Switcher & Side-by-Side Comparison toggle */}
      <section className="pbe-card rounded-lg p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080d17] text-slate-800 dark:text-slate-200">
              {fn.tier === 'NORMAL' ? (
                <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              ) : fn.wrapperKind === 'max-allocator' ? (
                <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <Cpu className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              )}
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {fn.tier === 'NORMAL'
                  ? 'Wrapper Python su puntatore DLL diretto'
                  : fn.wrapperKind === 'max-allocator'
                    ? 'Allocatore di buffer ctypes riutilizzabile (MAX)'
                    : 'Puntatore ctypes diretto alla DLL (nessun valore di default)'}
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <InlineMarkdown text={fn.wrapperNote} />
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  Parametri totali: <strong className="text-slate-800 dark:text-slate-200">{fn.params.length}</strong>
                </span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span>
                  Obbligatori: <strong className="text-slate-800 dark:text-slate-200">{requiredParams.length}</strong>
                </span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span>
                  Con stato di default:{' '}
                  <strong className={optionalParams.length > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'}>
                    {optionalParams.length}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {pairedFn && !shouldCollapseMaxPair && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCompareOpen((v) => !v)}
                aria-expanded={compareOpen}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  compareOpen
                    ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1422] text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span>{compareOpen ? 'Chiudi confronto' : 'Confronta NORMAL ↔ MAX'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCompareOpen(false);
                  onSelectFunction(pairedFn);
                }}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 transition-colors hover:border-sky-500/50 hover:bg-slate-200 dark:hover:bg-slate-700/80 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>
                  Apri <code className="font-mono text-sky-700 dark:text-sky-300">{pairedFn.name}</code>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Optional collapsed expert disclosure on Level 1-2 NORMAL functions */}
        {pairedFn && shouldCollapseMaxPair && (
          <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-3">
            <button
              type="button"
              onClick={() => {
                setShowExpertMaxToggle((prev) => {
                  if (prev) setCompareOpen(false);
                  return !prev;
                });
              }}
              aria-expanded={showExpertMaxToggle}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              {showExpertMaxToggle ? (
                <ChevronUp className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              )}
              <span>
                Opzionale (Livello 4 · Esperto): vedi anche la variante diretta senza default{' '}
                <code className="font-mono text-amber-700 dark:text-amber-300/90">{pairedFn.name}</code>
              </span>
            </button>

            {showExpertMaxToggle && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCompareOpen((v) => !v)}
                  aria-expanded={compareOpen}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    compareOpen
                      ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1422] text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{compareOpen ? 'Chiudi confronto' : 'Confronta NORMAL ↔ MAX'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCompareOpen(false);
                    onSelectFunction(pairedFn);
                  }}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 transition-colors hover:border-amber-500/50 hover:bg-slate-200 dark:hover:bg-slate-700/80 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    Apri <code className="font-mono text-amber-700 dark:text-amber-300">{pairedFn.name}</code> (Livello 4)
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Side-by-Side NORMAL vs MAX Comparison Drawer */}
        {compareOpen && normalPair && maxPair && (
          <div className="border-t border-slate-200 dark:border-slate-800/90 pt-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Confronto affiancato: Wrapper NORMAL vs Puntatore DLL MAX
              </span>
              <span>Entrambe invocano la stessa funzione nativa in {fn.dll}</span>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Left: NORMAL */}
              <div className="space-y-2.5 rounded-lg border border-sky-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#080d17] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-sky-400" />
                    <code className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300">
                      {normalPair.name}
                    </code>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {normalPair.params.filter((p) => !p.required).length} default · validazione Python
                  </span>
                </div>
                <CodeBlock
                  code={normalPair.signature}
                  label="Firma NORMAL (Python)"
                  compact
                  wrap
                />
                <CodeBlock
                  code={normalPair.minimalExample}
                  label="Chiamata minimale NORMAL"
                  compact
                  wrap
                />
              </div>

              {/* Right: MAX */}
              <div className="space-y-2.5 rounded-lg border border-amber-200 dark:border-amber-500/25 bg-slate-50 dark:bg-[#080d17] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    <code className="font-mono text-sm font-bold text-amber-700 dark:text-amber-300">
                      {maxPair.name}
                    </code>
                  </div>
                  <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300/90 tabular-nums">
                    {maxPair.params.length} posizionali · 0 default · zero overhead
                  </span>
                </div>
                <CodeBlock
                  code={maxPair.signature}
                  label="Firma MAX (ctypes ABI)"
                  compact
                  wrap
                />
                <CodeBlock
                  code={maxPair.minimalExample}
                  label="Chiamata diretta MAX"
                  compact
                  wrap
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Cross-Module Prerequisite & Companion Chain ("Cosa serve PRIMA e DOPO perché funzioni davvero") */}
      <section
        className="rounded-xl border border-sky-200 dark:border-sky-500/25 bg-sky-50/55 dark:bg-[#0a1220] p-4 sm:p-5 space-y-4"
        aria-label="Catena di dipendenze e passaggi richiesti"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between border-b border-slate-200/90 dark:border-slate-800/80 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
              <GitBranch className="h-3.5 w-3.5" />
              <span>CATENA COMPLETA · NON FUNZIONA DA SOLA</span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Cosa devi chiamare PRIMA e DOPO <code className="font-mono text-sky-700 dark:text-sky-300">{fn.name}</code>
            </h2>
          </div>

          {onOpenWorkflow && currentLevelWorkflows.length > 0 ? (
            <button
              type="button"
              onClick={() => onOpenWorkflow(currentLevelWorkflows[0].id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 transition-colors hover:border-emerald-400/60 hover:bg-emerald-500/20 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            >
              <span>Guida completa: {currentLevelWorkflows[0].shortTitle}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : onStartTutorial && fnStage ? (
            <button
              type="button"
              onClick={() => onStartTutorial(fnStage.relatedLessonIndex)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-800 dark:text-sky-200 transition-colors hover:border-sky-400/60 hover:bg-sky-500/20 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            >
              <span>{fnStage.relatedLessonLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <InlineMarkdown text={depChain.whyNeeded} />
        </p>

        {/* 3-Stage Ordered Pipeline: Prima -> Ora -> Dopo / Abbinate */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {/* Stage 1: Prerequisites (PRIMA) */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-semibold text-amber-700 dark:text-amber-300">1. PRIMA (Prerequisiti)</span>
              <span className="text-slate-500 dark:text-slate-500 tabular-nums">{depChain.beforeApis.length}</span>
            </div>
            {depChain.beforeApis.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Nessun prerequisito obbligatorio: puoi chiamarla come primo passo del programma.
              </p>
            ) : (
              <ul className="space-y-2">
                {depChain.beforeApis.map((ref) => (
                  <li key={ref.name} className="space-y-0.5">
                    {onOpenFunctionByName ? (
                      <button
                        type="button"
                        onClick={() => onOpenFunctionByName(ref.name)}
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-sky-200 hover:underline underline-offset-2 cursor-pointer text-left break-all"
                      >
                        <span>{ref.name}</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
                      </button>
                    ) : (
                      <code className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 break-all">
                        {ref.name}
                      </code>
                    )}
                    <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                      <InlineMarkdown text={ref.reason} />
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Stage 2: Current Function (QUI) */}
          <div className="rounded-lg border border-sky-300 dark:border-sky-500/40 bg-sky-100/60 dark:bg-[#0d182b] p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                2. QUI (Questa funzione)
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-white break-all">{fn.name}</div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <InlineMarkdown text={fn.description} />
              </p>
            </div>
            <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
              Modulo: <span className="text-slate-800 dark:text-slate-200">{fn.module}</span> · Gruppo:{' '}
              <span className="text-slate-800 dark:text-slate-200">{fn.group}</span>
            </div>
          </div>

          {/* Stage 3: After / Companion APIs (DOPO / ABBINATE) — split by difficulty level */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d17] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">3. DOPO / ABBINATE</span>
              <span className="text-slate-500 dark:text-slate-500 tabular-nums">{currentLevelAfterApis.length}</span>
            </div>
            {currentLevelAfterApis.length === 0 && advancedAfterApis.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Conclude l’operazione: nessuna chiamata successiva richiesta.
              </p>
            ) : (
              <>
                {currentLevelAfterApis.length === 0 ? (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Al tuo livello attuale non serve aggiungere altro. Quando arriverai ai livelli
                    successivi potrai combinarla con gli effetti avanzati qui sotto.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {currentLevelAfterApis.map((ref) => (
                      <li key={ref.name} className="space-y-0.5">
                        {onOpenFunctionByName ? (
                          <button
                            type="button"
                            onClick={() => onOpenFunctionByName(ref.name)}
                            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-200 hover:underline underline-offset-2 cursor-pointer text-left break-all"
                          >
                            <span>{ref.name}</span>
                            <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
                          </button>
                        ) : (
                          <code className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300 break-all">
                            {ref.name}
                          </code>
                        )}
                        <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                          <InlineMarkdown text={ref.reason} />
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                {advancedAfterApis.length > 0 && (
                  <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedAfter((v) => !v)}
                      aria-expanded={showAdvancedAfter}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showAdvancedAfter ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      <span>
                        Per dopo — livelli avanzati (+{advancedAfterApis.length})
                      </span>
                    </button>

                    {showAdvancedAfter && (
                      <ul className="mt-2 space-y-2">
                        {advancedAfterApis.map((ref) => (
                          <li key={ref.name} className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {onOpenFunctionByName ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenFunctionByName(ref.name)}
                                  className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-sky-800 dark:hover:text-sky-300 hover:underline underline-offset-2 cursor-pointer text-left break-all"
                                >
                                  <span>{ref.name}</span>
                                  <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
                                </button>
                              ) : (
                                <code className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 break-all">
                                  {ref.name}
                                </code>
                              )}
                              <span
                                className={`font-mono text-[10.5px] ${DIFFICULTY_META[ref.level].accentText}`}
                              >
                                ({DIFFICULTY_META[ref.level].shortLabel})
                              </span>
                            </div>
                            <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                              <InlineMarkdown text={ref.reason} />
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Troubleshooting: "Se non vedi il risultato, controlla questo" */}
        {depChain.ifNothingHappens.length > 0 && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-500/20 bg-amber-50/80 dark:bg-[#11100d] px-4 py-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Se hai scritto {fn.name} ma non vedi il risultato, controlla questo:</span>
            </div>
            <ul className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {depChain.ifNothingHappens.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" />
                  <span>
                    <InlineMarkdown text={item} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Secondary same-level related workflows */}
        {onOpenWorkflow && currentLevelWorkflows.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Altre catene del tuo livello:</span>
            {currentLevelWorkflows.slice(1).map((wf) => (
              <button
                key={wf.id}
                type="button"
                onClick={() => onOpenWorkflow(wf.id)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1 text-slate-800 dark:text-slate-200 transition-colors hover:border-sky-500/40 hover:text-sky-800 dark:hover:text-sky-300 cursor-pointer"
              >
                <span>{wf.shortTitle}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}

        {/* Collapsed disclosure for higher-level workflows so beginners aren't jumped forward */}
        {onOpenWorkflow && advancedWorkflows.length > 0 && (
          <div className="border-t border-slate-200/80 dark:border-slate-800/70 pt-2.5">
            <button
              type="button"
              onClick={() => setShowAdvancedWorkflows((v) => !v)}
              aria-expanded={showAdvancedWorkflows}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              {showAdvancedWorkflows ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              <span>
                Per dopo: catene di livelli più avanzati che usano anche {fn.name} (
                {advancedWorkflows.length})
              </span>
            </button>
            {showAdvancedWorkflows && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                {advancedWorkflows.map(({ workflow, maxLevel }) => (
                  <button
                    key={workflow.id}
                    type="button"
                    onClick={() => onOpenWorkflow(workflow.id)}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1 text-slate-700 dark:text-slate-300 transition-colors hover:border-sky-500/40 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>{workflow.shortTitle}</span>
                    <span className={`font-mono text-[10.5px] ${DIFFICULTY_META[maxLevel].accentText}`}>
                      · {DIFFICULTY_META[maxLevel].shortLabel}
                    </span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Parameters & Default States table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Parametri e stati di default</h2>
          <span className="text-xs text-slate-600 dark:text-slate-400">
            {fn.tier === 'NORMAL'
              ? 'I parametri con default possono essere omessi nella chiamata minimale.'
              : 'Nell’ABI C diretta MAX tutti i parametri sono posizionali obbligatori.'}
          </span>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] overflow-hidden">
          {fn.params.length === 0 ? (
            <div className="px-4 py-5 text-sm text-slate-600 dark:text-slate-400">
              Questa funzione non richiede alcun parametro in ingresso.
            </div>
          ) : (
            <>
              {/* Mobile stacked parameter cards (no horizontal clipping on 390px) */}
              <div className="divide-y divide-slate-200 dark:divide-slate-800/80 sm:hidden">
                {fn.params.map((p) => (
                  <div key={p.name} className="space-y-1.5 px-4 py-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <code className="font-mono text-[13px] font-semibold text-sky-700 dark:text-sky-300">
                          {p.name}
                        </code>
                        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {p.type}
                        </span>
                      </div>
                      {p.required ? (
                        <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300/90">
                          {fn.tier === 'MAX' ? 'Obbligatorio (C ABI)' : 'Obbligatorio'}
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                          Default: {p.defaultValue ?? 'None'}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                      <InlineMarkdown text={p.description} />
                    </p>
                  </div>
                ))}
              </div>

              {/* Desktop / tablet crisp 4-column table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0f1726] text-xs font-semibold text-slate-600 dark:text-slate-400">
                      <th className="px-4 py-2.5">Parametro</th>
                      <th className="px-4 py-2.5">Tipo</th>
                      <th className="px-4 py-2.5">Stato / Default</th>
                      <th className="px-4 py-2.5">Cosa fa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/90 dark:divide-slate-800/70">
                    {fn.params.map((p) => (
                      <tr key={p.name} className="align-top transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono text-[13px] font-medium text-sky-700 dark:text-sky-300 whitespace-nowrap">
                          {p.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {p.type}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {p.required ? (
                            <span className="font-mono text-xs text-amber-700 dark:text-amber-300/90">
                              {fn.tier === 'MAX' ? 'Obbligatorio (C ABI)' : 'Obbligatorio'}
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                              Default: {p.defaultValue ?? 'None'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                          <InlineMarkdown text={p.description} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Return value strip */}
          <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0e1524] px-4 py-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
              <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-400">
                Valore di ritorno
              </span>
              <span className="font-mono text-xs font-medium text-violet-700 dark:text-violet-300 shrink-0">
                {fn.returnType}
              </span>
              <span className="text-[13px] text-slate-700 dark:text-slate-300">
                <InlineMarkdown text={fn.returnDescription} />
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200/80 dark:border-slate-800/70 pt-2 text-xs">
              <span className={`font-mono font-semibold ${returnConv.accentClass}`}>
                Convenzione C: {returnConv.label}
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <code className="font-mono text-[11.5px] text-slate-700 dark:text-slate-300">
                {returnConv.checkSnippet}
              </code>
            </div>
          </div>
        </div>
      </section>

      {/* Dual Concrete Examples: Minimal + Complete (all params) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Esempi concreti di utilizzo</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Prima la chiamata minimale più rapida, poi l’esempio completo con tutti i parametri
            espliciti, i prerequisiti e il relativo significato.
          </p>
        </div>

        <div className="space-y-4">
          {/* 1. Minimal example */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                1. Esempio minimale
              </h3>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {optionalParams.length > 0
                  ? `${
                      requiredParams.length === 0
                        ? 'Nessun parametro obbligatorio'
                        : requiredParams.length === 1
                          ? "Usa l'unico parametro obbligatorio"
                          : `Usa solo i ${requiredParams.length} parametri obbligatori`
                    } (${
                      optionalParams.length === 1
                        ? "l'unico opzionale resta al default"
                        : `i ${optionalParams.length} opzionali restano al default`
                    })`
                  : 'Chiamata diretta più sintetica'}
              </span>
            </div>
            <CodeBlock
              code={fn.minimalExample}
              label={`Python · ${laneMeta.shortLabel} · Minimale`}
            />
          </div>

          {/* 2. Full all-parameters example */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                2. Esempio completo — tutti i parametri in uso
              </h3>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Ogni parametro è valorizzato e commentato con ruolo, unità e stato di default
              </span>
            </div>
            <CodeBlock
              code={fn.fullExample}
              label={`Python · ${laneMeta.shortLabel} · Tutti i parametri`}
            />
          </div>
        </div>
      </section>

      {/* Practical Guidance: Consigli, Avvertenze e Limiti */}
      {(fn.tips.length > 0 || fn.warnings.length > 0 || fn.limits.length > 0) && (
        <section className="space-y-3" aria-label="Consigli, avvertenze e limiti">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Consigli, avvertenze e limiti
            </h2>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Indicazioni pratiche e limiti reali verificati sui sorgenti C
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/25 bg-sky-50/60 dark:bg-[#0a131c] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Suggerimenti</span>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {fn.tips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                    <span>
                      <InlineMarkdown text={tip} />
                    </span>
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
                {fn.warnings.map((warn, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" />
                    <span>
                      <InlineMarkdown text={warn} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                <Gauge className="h-3.5 w-3.5" />
                <span>Limiti del motore</span>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {fn.limits.map((lim, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400" />
                    <span>
                      <InlineMarkdown text={lim} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Personal Study Note for this API (Account-Only Perk) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => (isCloudSignedIn ? setNoteOpen((v) => !v) : onOpenProgress?.())}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 cursor-pointer"
          >
            <NotebookPen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span>
              Appunti personali su <code className="font-mono">{fn.name}</code>
              {isCloudSignedIn && apiNote ? ' · Salvato' : ''}
            </span>
          </button>
          {!isCloudSignedIn ? (
            <button
              type="button"
              onClick={() => onOpenProgress?.()}
              className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              <Lock className="h-3 w-3" />
              <span>Esclusivo Account Google</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setNoteOpen((v) => !v)}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {noteOpen ? 'Nascondi' : apiNote ? 'Modifica' : 'Scrivi appunto'}
            </button>
          )}
        </div>

        {isCloudSignedIn && noteOpen && (
          <div className="space-y-2 pt-1">
            <textarea
              value={noteDraft}
              maxLength={MAX_STUDY_NOTE_LENGTH}
              onChange={(e) => {
                setNoteDraft(e.target.value);
                setNoteSavedFeedback(false);
              }}
              rows={3}
              placeholder={`Scrivi un promemoria rapido su come usi ${fn.name}...`}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d17] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
            />
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {noteDraft.length}/{MAX_STUDY_NOTE_LENGTH}
                {noteSavedFeedback && ' · Appunto salvato'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onSaveApiNote?.(fn.name, noteDraft);
                  setNoteSavedFeedback(true);
                }}
                className="rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                Salva appunto
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Native C Implementation & Validation Specs (parsed from pbe_*.c/.h) */}
      <section className="pbe-card rounded-lg p-5 space-y-4" aria-label="Specifiche native C della DLL">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Specifiche native C ({fn.dll})
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            Verificato sui sorgenti C · spiegato in chiaro
          </span>
        </div>

        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <InlineMarkdown text={fn.nativeBehavior} />
        </p>

        {fn.cSignature && (
          <CodeBlock
            code={fn.cSignature}
            label="Prototipo C esportato dalla DLL"
            caption={fn.dll}
            language="c"
            compact
          />
        )}

        <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
          <div className="space-y-2.5 rounded-lg border border-slate-200/90 dark:border-slate-800/80 bg-slate-50 dark:bg-[#090e18] p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Vincoli, intervalli e thread safety</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {fn.validationRules.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400/80" />
                  <span>
                    <InlineMarkdown text={rule} />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5 rounded-lg border border-slate-200/90 dark:border-slate-800/80 bg-slate-50 dark:bg-[#090e18] p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Cpu className="h-3.5 w-3.5" />
              <span>Codici di ritorno ed errori C</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {fn.errorCodes.map((code, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400/80" />
                  <span>
                    <InlineMarkdown text={code} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Contextual Beginner Glossary for terms appearing in this function */}
        {matchedTerms.length > 0 && (
          <div className="space-y-3 rounded-lg border border-sky-500/20 bg-slate-50 dark:bg-[#080d17] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Dizionario rapido dei termini usati in questa scheda</span>
              </div>
              {onOpenGlossary && (
                <button
                  type="button"
                  onClick={onOpenGlossary}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 transition-colors cursor-pointer"
                >
                  <span>Apri il Glossario completo ({GLOSSARY_TERMS.length} termini)</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {matchedTerms.map((item) => {
                const locked = !isCloudSignedIn && item.access === 'account';
                return (
                  <div
                    key={item.id}
                    className="rounded-md border border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#0b111d] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <span><InlineMarkdown text={item.term} /></span>
                      {locked && <Lock className="h-3 w-3 shrink-0 text-sky-600 dark:text-sky-400" />}
                    </div>
                    {locked ? (
                      <button
                        type="button"
                        onClick={() => onOpenProgress?.()}
                        className="text-left text-xs text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
                      >
                        Termine avanzato del Glossario: accedi gratis con Google per leggerlo.
                      </button>
                    ) : (
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        <InlineMarkdown text={item.simpleMeaning} />
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Interactive Per-Function Technical Quiz (covers ALL 1,280 functions) */}
      <section
        className="pbe-card rounded-xl p-5 space-y-4"
        aria-label={`Quiz tecnico su ${fn.name}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Quiz Tecnico su <code className="font-mono text-sky-700 dark:text-sky-300">{fn.name}</code>
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
              {fnQuizUnlocked
                ? isCloudSignedIn
                  ? `Palestra · Tutte le ${allFunctions.length.toLocaleString('it-IT')} API sbloccate`
                  : 'Assaggio gratuito (base)'
                : 'Account Google gratuito'}
            </span>
            {fnQuizUnlocked && (
              <button
                type="button"
                onClick={() => {
                  setFnQuizVariant((v) => v + 1);
                  setFnQuizChoice(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Cambia domanda</span>
              </button>
            )}
          </div>
        </div>

        {fnQuizUnlocked ? (
          <div className="space-y-3.5">
            <p className="text-sm font-semibold leading-relaxed text-slate-900 dark:text-white">
              <InlineMarkdown text={fnQuiz.question} />
            </p>

            <div className="space-y-2">
              {fnQuiz.options.map((opt, idx) => {
                const answered = fnQuizChoice !== null;
                const isCorrect = idx === fnQuiz.correctIndex;
                const isPicked = fnQuizChoice === idx;
                return (
                  <button
                    key={`${fnQuiz.id}-${idx}`}
                    type="button"
                    disabled={answered}
                    onClick={() => setFnQuizChoice(idx)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${
                      answered && isCorrect
                        ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-100'
                        : answered && isPicked && !isCorrect
                          ? 'border-amber-500/60 bg-amber-50 dark:bg-amber-500/15 text-amber-950 dark:text-amber-100'
                          : answered
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17] text-slate-500 dark:text-slate-500'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] text-slate-800 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-500/50 hover:bg-sky-50/60 dark:hover:bg-[#0e1728] cursor-pointer'
                    }`}
                  >
                    <span className="mt-0.5 font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="flex-1 leading-relaxed">
                      <InlineMarkdown text={opt} />
                    </span>
                    {answered && isCorrect && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {answered && isPicked && !isCorrect && (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {fnQuizChoice !== null && (
              <div className="rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/10 p-3.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <div className="font-semibold text-sky-800 dark:text-sky-200">
                  {fnQuizChoice === fnQuiz.correctIndex
                    ? 'Risposta corretta — dettaglio tecnico C/Python'
                    : 'Non esatto — ecco il comportamento verificato sui sorgenti C'}
                </div>
                <p>
                  <InlineMarkdown text={fnQuiz.explanation} />
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                Metti alla prova la tua conoscenza su <code className="font-mono text-sky-700 dark:text-sky-300">{fn.name}</code> (convenzione di ritorno, parametri ABI, corsia {fn.tier} e confronti con le API vicine di {fn.module}).
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                I quiz sulle funzioni base di <code className="font-mono">PBE_WINDOW</code> e <code className="font-mono">PBE_RECT</code> sono liberi senza accesso; accedendo gratis con Google sblocchi i quiz interattivi su tutte le {allFunctions.length.toLocaleString('it-IT')} funzioni!
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenProgress?.()}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer sm:self-center"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Sblocca gratis con Google</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
