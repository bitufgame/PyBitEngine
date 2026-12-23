import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bug,
  CheckCircle2,
  FileCode2,
  Gamepad2,
  GraduationCap,
  Heart,
  Layers,
  Lightbulb,
  Lock,
  NotebookPen,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  Trophy,
  Wand2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { PbeFunction, PbeLane } from '../types/catalog';
import { ArenaQuizQuestion } from '../data/bonusQuizzes';
import {
  PLUS_BONUS_GAMES,
  PLUS_GRAPHICS_TRICKS,
  PLUS_SIMPLIFIED_GUIDES,
  PlusBonusGameId,
  PlusTrickCategory,
} from '../data/plusContentData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { getGlossaryCounts } from '../data/glossaryData';
import { ProgressionState, getOverallProgressMetrics } from '../utils/progressionUnlock';
import {
  AccountPerksState,
  MAX_BOOKMARKED_APIS,
  MAX_STUDY_NOTES,
  MAX_STUDY_NOTE_LENGTH,
  QuizCategoryFilter,
  buildQuizDeck,
  getAllArenaQuestions,
  getMasteryBreakdown,
} from '../utils/accountPerks';
import { OFFICIAL_EXAMPLES } from '../data/officialExamplesData';
import { DEBUG_CHALLENGES } from '../data/debugChallengesData';
import { GUEST_FREE_DRILL_LIMIT } from '../utils/codeDrillEngine';
import { CloudUserSummary } from './ProgressModal';
import { InlineMarkdown } from './InlineMarkdown';
import { CodeBlock } from './CodeBlock';
import { LiveEngineShowcase } from './LiveEngineShowcase';
import { PalestraCodeDrill } from './PalestraCodeDrill';
import { PalestraDebugMemoryLab } from './PalestraDebugMemoryLab';
import { PlusGuideDiagram } from './PlusGuideDiagram';
import {
  OfficialExamplesGuestPreview,
  OfficialExamplesUnlockedLab,
} from './OfficialExamplesLab';
import { LearningStudioSection } from './LearningStudioSection';

import neonBreakerImg from '../assets/images/plus_game_neon_breaker_real.png';
import orbitSurvivorImg from '../assets/images/plus_game_orbit_survivor_real.png';
import torchPlatformerImg from '../assets/images/plus_game_torch_platformer_real.png';

const PLUS_GAME_ARTWORK: Record<PlusBonusGameId, string> = {
  'plus-neon-breaker': neonBreakerImg,
  'plus-orbit-survivor': orbitSurvivorImg,
  'plus-torch-platformer': torchPlatformerImg,
};

interface AccountPerksViewProps {
  isCloudSignedIn: boolean;
  cloudUser: CloudUserSummary | null;
  progression: ProgressionState;
  perks: AccountPerksState;
  allFunctions: PbeFunction[];
  initialExampleId?: string | null;
  onOpenProgress: () => void;
  onRecordQuizSession: (correctCount: number, totalCount: number) => void;
  onToggleBookmark: (apiName: string) => void;
  onUpdateNote: (noteKey: string, text: string) => void;
  onOpenFunctionByName: (fnName: string) => void;
  onGoToLesson: (lessonIndex: number) => void;
}

type PalestraTab = 'studio' | 'quiz' | 'drill' | 'debug' | 'examples' | 'games' | 'tricks' | 'simplified' | 'workspace';

const CATEGORY_OPTIONS: Array<{ id: QuizCategoryFilter; label: string }> = [
  { id: 'all', label: 'Tutte' },
  { id: '2d', label: '2D & Basi' },
  { id: '2.5d', label: '2.5D & Luci' },
  { id: 'pro-c', label: 'Pro C, ABI & MAX' },
  { id: 'api', label: 'Funzioni API (Tutte)' },
];

const MODULE_OPTIONS: string[] = [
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
];

const LANE_OPTIONS: Array<{ id: 'all' | PbeLane; label: string }> = [
  { id: 'all', label: 'Tutte le corsie ABI' },
  { id: 'normal', label: 'NORMAL (singole)' },
  { id: 'normal-batch', label: 'NORMAL · BATCH' },
  { id: 'max', label: 'MAX (puntatori C)' },
  { id: 'max-batch', label: 'MAX · BATCH' },
];

const DECK_LENGTH_OPTIONS: number[] = [5, 10, 20, 50, 9999];

const TRICK_FILTERS: Array<{ id: 'all' | PlusTrickCategory; label: string }> = [
  { id: 'all', label: 'Tutti i trucchi (6)' },
  { id: 'grafica', label: 'Grafica & FX' },
  { id: 'game-feel', label: 'Game Feel' },
  { id: 'velocita', label: 'Velocità & UI' },
];

export function AccountPerksView({
  isCloudSignedIn,
  cloudUser,
  progression,
  perks,
  allFunctions,
  initialExampleId,
  onOpenProgress,
  onRecordQuizSession,
  onToggleBookmark,
  onUpdateNote,
  onOpenFunctionByName,
  onGoToLesson,
}: AccountPerksViewProps) {
  const [activeTab, setActiveTab] = useState<PalestraTab>(() =>
    initialExampleId ? 'examples' : 'quiz'
  );
  const [selectedGameId, setSelectedGameId] = useState<PlusBonusGameId>(PLUS_BONUS_GAMES[0].id);
  const [trickFilter, setTrickFilter] = useState<'all' | PlusTrickCategory>('all');
  const [selectedGuideId, setSelectedGuideId] = useState<string>(PLUS_SIMPLIFIED_GUIDES[0].id);

  useEffect(() => {
    if (!initialExampleId) return;
    if (isCloudSignedIn) {
      setActiveTab('examples');
    } else {
      window.setTimeout(() => {
        const el = document.getElementById('official-examples-preview');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [initialExampleId, isCloudSignedIn]);

  const [quizCategory, setQuizCategory] = useState<QuizCategoryFilter>('all');
  const [quizModule, setQuizModule] = useState<string>('all');
  const [quizLane, setQuizLane] = useState<'all' | PbeLane>('all');
  const [quizSearch, setQuizSearch] = useState<string>('');
  const [quizLength, setQuizLength] = useState<number>(10);
  const [deckSeed, setDeckSeed] = useState<number>(() => Date.now() & 0xfffffff);
  const [variantSeed, setVariantSeed] = useState<number>(0);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [sessionFinished, setSessionFinished] = useState<boolean>(false);

  const [bookmarkFilter, setBookmarkFilter] = useState<string>('');
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState<string>('');

  const allQuestionsPool = useMemo(
    () => getAllArenaQuestions(allFunctions, variantSeed),
    [allFunctions, variantSeed]
  );
  const totalPoolCount = allQuestionsPool.length;
  const totalDebugCount = DEBUG_CHALLENGES.length + allFunctions.length;
  const guestFreeCount = useMemo(
    () => allQuestionsPool.filter((q) => q.guestFree).length,
    [allQuestionsPool]
  );

  const deck: ArenaQuizQuestion[] = useMemo(
    () =>
      buildQuizDeck(isCloudSignedIn ? quizCategory : 'all', isCloudSignedIn ? quizLength : 5, deckSeed, {
        allFunctions,
        moduleFilter: isCloudSignedIn ? quizModule : 'all',
        laneFilter: isCloudSignedIn ? quizLane : 'all',
        guestOnly: !isCloudSignedIn,
        searchQuery: isCloudSignedIn ? quizSearch : '',
        includeFunctionQuizzes: true,
        variantSeed,
      }),
    [
      isCloudSignedIn,
      quizCategory,
      quizLength,
      deckSeed,
      allFunctions,
      quizModule,
      quizLane,
      quizSearch,
      variantSeed,
    ]
  );
  const currentQuestion = deck[questionIdx] ?? deck[0];

  const functionByName = useMemo(
    () => new Map(allFunctions.map((f) => [f.name, f])),
    [allFunctions]
  );

  const masteryLevels = useMemo(() => getMasteryBreakdown(progression), [progression]);
  const overallMetrics = useMemo(() => getOverallProgressMetrics(progression), [progression]);

  const activeGame = useMemo(
    () => PLUS_BONUS_GAMES.find((g) => g.id === selectedGameId) ?? PLUS_BONUS_GAMES[0],
    [selectedGameId]
  );

  const filteredTricks = useMemo(
    () =>
      trickFilter === 'all'
        ? PLUS_GRAPHICS_TRICKS
        : PLUS_GRAPHICS_TRICKS.filter((t) => t.category === trickFilter),
    [trickFilter]
  );

  const activeSimplifiedGuide = useMemo(
    () =>
      PLUS_SIMPLIFIED_GUIDES.find((g) => g.id === selectedGuideId) ?? PLUS_SIMPLIFIED_GUIDES[0],
    [selectedGuideId]
  );

  const filteredBookmarks = useMemo(() => {
    const q = bookmarkFilter.trim().toLowerCase();
    return perks.bookmarkedApis
      .map((name) => ({ name, fn: functionByName.get(name) ?? null }))
      .filter((entry) => {
        if (!q) return true;
        return (
          entry.name.toLowerCase().includes(q) ||
          (entry.fn?.module.toLowerCase().includes(q) ?? false) ||
          (entry.fn?.description.toLowerCase().includes(q) ?? false)
        );
      });
  }, [perks.bookmarkedApis, functionByName, bookmarkFilter]);

  const noteEntries = useMemo(() => {
    return Object.entries(perks.studyNotes).map(([key, text]) => {
      if (key.startsWith('lesson:')) {
        const idx = Number(key.slice('lesson:'.length));
        const lesson = TUTORIAL_LESSONS[idx];
        return {
          key,
          kind: 'lesson' as const,
          lessonIndex: Number.isInteger(idx) ? idx : 0,
          title: lesson
            ? `Lezione ${String(lesson.index).padStart(2, '0')} · ${lesson.title}`
            : key,
          text,
        };
      }
      const apiName = key.startsWith('api:') ? key.slice('api:'.length) : key;
      return {
        key,
        kind: 'api' as const,
        apiName,
        title: apiName,
        text,
      };
    });
  }, [perks.studyNotes]);

  const restartQuiz = (
    nextCategory: QuizCategoryFilter = quizCategory,
    nextModule: string = quizModule,
    nextLength: number = quizLength,
    nextLane: 'all' | PbeLane = quizLane
  ) => {
    setQuizCategory(nextCategory);
    setQuizModule(nextModule);
    setQuizLane(nextLane);
    setQuizLength(nextLength);
    setDeckSeed((prev) => (prev + 7919) & 0xfffffff);
    setVariantSeed((prev) => (prev + 1) % 5);
    setQuestionIdx(0);
    setSelectedChoice(null);
    setCorrectCount(0);
    setSessionFinished(false);
  };

  const handleSelectOption = (optionIndex: number) => {
    if (selectedChoice !== null || !currentQuestion) return;
    setSelectedChoice(optionIndex);
    if (optionIndex === currentQuestion.correctIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNextQuestion = () => {
    if (questionIdx + 1 < deck.length) {
      setQuestionIdx((i) => i + 1);
      setSelectedChoice(null);
    } else {
      setSessionFinished(true);
      if (isCloudSignedIn) {
        onRecordQuizSession(correctCount, deck.length);
      }
    }
  };

  // =========================================================================
  // GUEST PALESTRA (Playable free quiz slice + preview of full Palestra gifts)
  // =========================================================================
  if (!isCloudSignedIn) {
    const guestSessionPct = deck.length > 0 ? Math.round((correctCount / deck.length) * 100) : 0;

    return (
      <div className="mx-auto max-w-[1240px] space-y-10 px-4 py-7 sm:px-6 lg:py-9">
        {/* Hero — 2-Column Typographic Intro + Live Code-Faithful DX12 Stage */}
        <section className="pbe-hero-surface overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-8 lg:p-9 space-y-7">
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
            <div className="space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400">
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>Palestra PyBitEngine</span>
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    100% gratuita · Accesso mai obbligatorio
                  </span>
                </div>

                <h1 className="text-balance text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl lg:text-[34px] lg:leading-[1.12]">
                  Allenati su tutte le {allFunctions.length.toLocaleString('it-IT')} API:{' '}
                  <span className="bg-gradient-to-r from-sky-600 via-cyan-500 to-sky-500 dark:from-sky-300 dark:via-cyan-200 dark:to-sky-400 bg-clip-text text-transparent">
                    12 livelli Scrivi Codice
                  </span>
                  , {totalDebugCount.toLocaleString('it-IT')} sfide debug e {totalPoolCount.toLocaleString('it-IT')} quiz.
                </h1>

                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  Prova subito qui sotto l’assaggio ospite gratuito:{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {guestFreeCount} quiz base, {GUEST_FREE_DRILL_LIMIT} esercizi «Scrivi Codice», 4 sfide «Trova il Bug!» e 2 preset Memoria
                  </strong>
                  . Accedendo gratis con Google sblocchi tutti i{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    12 Livelli Scrivi Codice (tutte le {allFunctions.length.toLocaleString('it-IT')} API), {totalDebugCount.toLocaleString('it-IT')} Sfide Debug, il Calcolatore RAM/VRAM completo su 11 moduli
                  </strong>
                  , i {totalPoolCount.toLocaleString('it-IT')} quiz (5 angolazioni per API) e i {OFFICIAL_EXAMPLES.length} esempi ufficiali.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onOpenProgress}
                    className="pbe-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Accedi gratis con Google e sblocca tutta la Palestra</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="inline-grid grid-cols-3 divide-x divide-slate-200/85 dark:divide-slate-800/85 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-[#080d17]/90 py-2.5 text-center font-mono tabular-nums">
                <div className="px-4 sm:px-5">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    12 Livelli
                  </div>
                  <div className="font-sans text-[10px] text-slate-600 dark:text-slate-400">
                    Scrivi {allFunctions.length.toLocaleString('it-IT')} API
                  </div>
                </div>
                <div className="px-4 sm:px-5">
                  <div className="text-sm font-bold text-amber-600 dark:text-amber-300">
                    {totalDebugCount.toLocaleString('it-IT')}
                  </div>
                  <div className="font-sans text-[10px] text-slate-600 dark:text-slate-400">
                    Sfide Debug
                  </div>
                </div>
                <div className="px-4 sm:px-5">
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-300">
                    {(allFunctions.length * 5).toLocaleString('it-IT')}+
                  </div>
                  <div className="font-sans text-[10px] text-slate-600 dark:text-slate-400">
                    Varianti Quiz
                  </div>
                </div>
              </div>
            </div>

            {/* Live interactive code-faithful Palestra visual stage */}
            <div className="pbe-stage-frame overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-700/75 bg-[#050912]">
              <LiveEngineShowcase initialScene="orbits-chain" compact />
            </div>
          </div>

          {/* 4 concrete free-gift pillars — clean hairline-divided editorial strip */}
          <div className="grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-slate-800/80 border-t border-slate-200/80 dark:border-slate-800/80 pt-5 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="py-3 sm:px-4 first:pl-0 last:pr-0 lg:py-0 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-sky-700 dark:text-sky-300">
                <Terminal className="h-4 w-4" />
                <span>12 Livelli · Scrivi Codice</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Test pratico a livelli su tutte le {allFunctions.length.toLocaleString('it-IT')} API: scrivi tu il nome e i parametri con verifica reale Python &amp; C ABI.
              </p>
            </div>

            <div className="py-3 sm:px-4 lg:py-0 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-amber-700 dark:text-amber-300">
                <Bug className="h-4 w-4" />
                <span>{totalDebugCount.toLocaleString('it-IT')} Debug + 11 Moduli RAM</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {DEBUG_CHALLENGES.length} trappole C curate + {allFunctions.length.toLocaleString('it-IT')} sfide API reali e calcolatore *Reserve / *SetLimit su 11 moduli.
              </p>
            </div>

            <div className="py-3 sm:px-4 lg:py-0 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-violet-700 dark:text-violet-300">
                <GraduationCap className="h-4 w-4" />
                <span>{totalPoolCount.toLocaleString('it-IT')} Quiz · 5 Angoli/API</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Domande su convenzioni di ritorno, corsie NORMAL/MAX, firma esatta, default e ruolo su tutti i 13 moduli.
              </p>
            </div>

            <div className="py-3 sm:px-4 last:pr-0 lg:py-0 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                <Gamepad2 className="h-4 w-4" />
                <span>{OFFICIAL_EXAMPLES.length} Esempi + 3 Giochi + Glossario</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Script ufficiali commentati, 3 giochi bonus, 5 guide visive, {getGlossaryCounts().total} termini tecnici e {MAX_BOOKMARKED_APIS} preferiti cloud.
              </p>
            </div>
          </div>
        </section>

        {/* 100% Free Interactive Learning Studio: Starter Generator, Flashcards & API Comparator */}
        <section className="border-b border-slate-200/90 dark:border-slate-800/80 pb-10">
          <LearningStudioSection
            allFunctions={allFunctions}
            onOpenFunctionByName={onOpenFunctionByName}
          />
        </section>

        {/* Live Playable Guest Demo Quiz Arena */}
        <section className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Modalità ospite · Provala subito senza accesso
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Palestra Quiz — Assaggio Gratuito ({guestFreeCount} domande base su {totalPoolCount.toLocaleString('it-IT')})
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Ogni risposta viene rimescolata a ogni serie. Accedi con Google per sbloccare i filtri per tutti i 13 moduli, la ricerca su tutte le {allFunctions.length.toLocaleString('it-IT')} funzioni e le serie da 10 o 20 domande.
              </p>
            </div>
            <button
              type="button"
              onClick={() => restartQuiz('all', 'all', 5)}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 cursor-pointer sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Nuova serie di assaggio</span>
            </button>
          </div>

          {sessionFinished ? (
            <div className="pbe-card rounded-xl p-6 sm:p-8 space-y-5 text-center max-w-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Trophy className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Serie di assaggio completata
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {correctCount} / {deck.length} corrette ({guestSessionPct}%)
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Accedi gratis con Google per salvare il tuo record nel cloud e allenarti su tutte le {allFunctions.length.toLocaleString('it-IT')} funzioni e tutti i 13 moduli!
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => restartQuiz('all', 'all', 5)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Altre 5 domande gratis</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Sblocca tutti i {totalPoolCount.toLocaleString('it-IT')} quiz gratis</span>
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-5 max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3 text-xs font-mono tabular-nums">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    Domanda {questionIdx + 1} / {deck.length}
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">{currentQuestion.sourceLabel}</span>
                </div>
                <span className="text-emerald-700 dark:text-emerald-300">
                  Corrette finora: {correctCount}
                </span>
              </div>

              <p className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white">
                <InlineMarkdown text={currentQuestion.question} />
              </p>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const answered = selectedChoice !== null;
                  const isCorrect = idx === currentQuestion.correctIndex;
                  const isPicked = selectedChoice === idx;
                  return (
                    <button
                      key={`${currentQuestion.id}-${idx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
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

              {selectedChoice !== null && (
                <div className="space-y-3 rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/8 p-4">
                  <div className="text-xs font-semibold text-sky-800 dark:text-sky-200">
                    Spiegazione tecnica (verificata sui sorgenti C)
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                    <InlineMarkdown text={currentQuestion.explanation} />
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {currentQuestion.functionName ? (
                      <button
                        type="button"
                        onClick={() => onOpenFunctionByName(currentQuestion.functionName!)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1.5 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                      >
                        <span>Apri {currentQuestion.functionName}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                    >
                      <span>{questionIdx + 1 < deck.length ? 'Prossima domanda' : 'Vedi punteggio'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>

        {/* Guest Playable 12-Level Coding Drill (5 free Level 01 exercises + lock on L02..L12) */}
        <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-8">
          <PalestraCodeDrill
            allFunctions={allFunctions}
            isCloudSignedIn={false}
            onOpenProgress={onOpenProgress}
            onOpenFunctionByName={onOpenFunctionByName}
          />
        </div>

        {/* Guest Playable Debug Challenges (4 free) + 11-Module Memory Calculator Preview (2 presets) */}
        <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-8">
          <PalestraDebugMemoryLab
            allFunctions={allFunctions}
            isCloudSignedIn={false}
            onOpenProgress={onOpenProgress}
            onOpenFunctionByName={onOpenFunctionByName}
          />
        </div>

        {/* Preview of the 15 Official Annotated Examples */}
        <OfficialExamplesGuestPreview
          highlightedExampleId={initialExampleId}
          onOpenProgress={onOpenProgress}
        />

        {/* Visual Preview of the 3 Bonus Games */}
        <section className="space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Anteprima dei 3 Giochi Bonus Completi
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Tre generi extra oltre ai 3 giochi del percorso base, con architettura commentata e script Python pronto al lancio.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              <Lock className="h-3.5 w-3.5" />
              <span>Codice completo sbloccato gratis con Account Google</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {PLUS_BONUS_GAMES.map((game) => (
              <article
                key={game.id}
                className="pbe-card overflow-hidden rounded-xl flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-video w-full overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80 bg-[#050912]">
                    <img
                      src={PLUS_GAME_ARTWORK[game.id]}
                      alt={`Screenshot reale DirectX 12 del gioco bonus ${game.title}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute right-2 bottom-2 rounded bg-[#050912]/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-200 backdrop-blur-xs">
                      Screenshot reale DX12
                    </span>
                  </div>
                  <div className="border-b border-slate-200/85 dark:border-slate-800/80 px-4 py-3 space-y-1">
                    <div className="font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300">
                      {game.genre} · {game.difficulty} · {game.estimatedTime}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {game.title}
                    </h3>
                  </div>

                  <div className="p-4 space-y-3">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      <InlineMarkdown text={game.summary} />
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {game.whatYouLearn.slice(0, 3).map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span><InlineMarkdown text={item} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="border-t border-slate-200/90 dark:border-slate-800/80 px-4 py-3 flex items-center justify-between text-xs">
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {game.fileName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-sky-300">
                    <Lock className="h-3 w-3" />
                    <span>Gratis con Google</span>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Preview of Graphics Tricks + Simplified Visual Guides */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 6 Tricks preview */}
          <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Wand2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>6 Trucchi Grafici &amp; Sviluppo Rapido</span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Snippet pronti
              </span>
            </div>
            <ul className="divide-y divide-slate-200/80 dark:divide-slate-800/75">
              {PLUS_GRAPHICS_TRICKS.map((trick) => (
                <li key={trick.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {trick.title}
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] text-sky-700 dark:text-sky-300">
                      {trick.categoryLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {trick.tagline}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* 5 Simplified Guides preview + live diagram sample */}
          <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Lightbulb className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>5 Guide Semplificate con Diagrammi</span>
              </div>
              <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                Anteprima diagramma
              </span>
            </div>

            <PlusGuideDiagram kind="coords-world-hud" />

            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {PLUS_SIMPLIFIED_GUIDES.map((g, i) => (
                <li key={g.id} className="flex items-baseline gap-2">
                  <span className="font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                    0{i + 1}.
                  </span>
                  <span className="font-medium">{g.title}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // SIGNED-IN UNLOCKED PALESTRA PYBITENGINE HUB
  // =========================================================================
  const sessionPct = deck.length > 0 ? Math.round((correctCount / deck.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-[1320px] space-y-7 px-4 py-7 sm:px-6 lg:py-9">
      {/* Header + Stats Strip */}
      <header className="pbe-hero-surface rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-7 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <Heart className="h-3.5 w-3.5" />
                <span>Palestra completa sbloccata</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-600 dark:text-slate-400">
                Grazie, {cloudUser?.displayName || cloudUser?.email || 'Sviluppatore'}!
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Palestra Completa: 12 Livelli Scrivi Codice, {totalDebugCount.toLocaleString('it-IT')} Debug, Quiz &amp; Memoria
            </h1>
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-200/85 dark:divide-slate-800/85 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-[#080d17]/90 py-2.5 text-center font-mono tabular-nums">
            <div className="px-4">
              <div className="text-base font-bold text-sky-600 dark:text-sky-400">
                {perks.quizBestScore}%
              </div>
              <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400">
                Record Quiz
              </div>
            </div>
            <div className="px-4">
              <div className="text-base font-bold text-amber-600 dark:text-amber-400">
                {perks.bookmarkedApis.length}
              </div>
              <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400">
                API Preferite
              </div>
            </div>
            <div className="px-4">
              <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                {noteEntries.length}
              </div>
              <div className="font-sans text-[11px] text-slate-600 dark:text-slate-400">
                Appunti salvati
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Tabs (Quiz, 12-Level Coding Drill, Debug & Memory, Examples, Games, Tricks, Guides, Workspace) */}
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-[#080d17]/90 p-1"
          role="tablist"
          aria-label="Sezioni Palestra PyBitEngine"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'studio'}
            onClick={() => setActiveTab('studio')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'studio'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Starter, Flashcard &amp; Confronta API</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quiz'}
            onClick={() => setActiveTab('quiz')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer tabular-nums ${
              activeTab === 'quiz'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Palestra Quiz ({totalPoolCount.toLocaleString('it-IT')})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'drill'}
            onClick={() => setActiveTab('drill')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer tabular-nums ${
              activeTab === 'drill'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Scrivi Codice · 12 Livelli ({allFunctions.length.toLocaleString('it-IT')})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'debug'}
            onClick={() => setActiveTab('debug')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer tabular-nums ${
              activeTab === 'debug'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Bug className="h-3.5 w-3.5" />
            <span>Debug ({totalDebugCount.toLocaleString('it-IT')}) &amp; Memoria (11)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'examples'}
            onClick={() => setActiveTab('examples')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer tabular-nums ${
              activeTab === 'examples'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>{OFFICIAL_EXAMPLES.length} Esempi Ufficiali</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'games'}
            onClick={() => setActiveTab('games')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'games'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            <span>Giochi Bonus ({PLUS_BONUS_GAMES.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tricks'}
            onClick={() => setActiveTab('tricks')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'tricks'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Trucchi &amp; Grafica ({PLUS_GRAPHICS_TRICKS.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'simplified'}
            onClick={() => setActiveTab('simplified')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'simplified'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Guide Semplificate ({PLUS_SIMPLIFIED_GUIDES.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'workspace'}
            onClick={() => setActiveTab('workspace')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer tabular-nums ${
              activeTab === 'workspace'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            <span>Preferiti &amp; Appunti</span>
          </button>
        </div>
      </header>

      {/* =====================================================================
          TAB 00: STRUMENTI STUDIO (STARTER .PY, FLASHCARD, CONFRONTA API)
         ===================================================================== */}
      {activeTab === 'studio' && (
        <LearningStudioSection
          allFunctions={allFunctions}
          onOpenFunctionByName={onOpenFunctionByName}
        />
      )}

      {/* =====================================================================
          TAB 0A: 12 LIVELLI SCRIVI CODICE (TUTTE LE API)
         ===================================================================== */}
      {activeTab === 'drill' && (
        <PalestraCodeDrill
          allFunctions={allFunctions}
          isCloudSignedIn={true}
          onOpenProgress={onOpenProgress}
          onOpenFunctionByName={onOpenFunctionByName}
          onRecordQuizSession={onRecordQuizSession}
        />
      )}

      {/* =====================================================================
          TAB 0B: SFIDE DEBUG ("TROVA IL BUG!") & CALCOLATORE 11 MODULI
         ===================================================================== */}
      {activeTab === 'debug' && (
        <PalestraDebugMemoryLab
          allFunctions={allFunctions}
          isCloudSignedIn={true}
          onOpenProgress={onOpenProgress}
          onOpenFunctionByName={onOpenFunctionByName}
        />
      )}

      {/* =====================================================================
          TAB 0: 15 ESEMPI UFFICIALI SPIEGATI RIGA PER RIGA
         ===================================================================== */}
      {activeTab === 'examples' && (
        <OfficialExamplesUnlockedLab
          initialExampleId={initialExampleId}
          onOpenFunctionByName={onOpenFunctionByName}
          onGoToLesson={onGoToLesson}
        />
      )}

      {/* =====================================================================
          TAB 1: 3 GIOCHI BONUS
         ===================================================================== */}
      {activeTab === 'games' && (
        <section className="space-y-6">
          {/* 3 Game Selector Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PLUS_BONUS_GAMES.map((game) => {
              const selected = game.id === activeGame.id;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => setSelectedGameId(game.id)}
                  className={`group overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-sky-500 ring-2 ring-sky-500/25 bg-white dark:bg-[#0d1526]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80 bg-[#050912]">
                    <img
                      src={PLUS_GAME_ARTWORK[game.id]}
                      alt={`Screenshot reale DirectX 12 del gioco bonus ${game.title}`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute right-2 bottom-2 rounded bg-[#050912]/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-200 backdrop-blur-xs">
                      Screenshot reale DX12
                    </span>
                  </div>
                  <div className="px-4 pt-3 pb-2 space-y-1">
                    <div className="font-mono text-[11px] text-sky-700 dark:text-sky-300">
                      {game.genre} · {game.difficulty}
                    </div>
                    <div className="text-base font-bold text-slate-900 dark:text-white">
                      {game.title}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200/80 dark:border-slate-800/80 px-4 py-2.5 text-xs">
                    <span className="truncate text-slate-600 dark:text-slate-400">
                      {game.subtitle}
                    </span>
                    <span
                      className={`ml-2 shrink-0 font-mono text-[11px] font-semibold ${
                        selected
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {selected ? 'Aperto' : 'Apri →'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Bonus Game Full Guide & Runnable Code */}
          <div className="pbe-card rounded-xl p-5 sm:p-7 space-y-6">
            <div className="flex flex-col gap-4 border-b border-slate-200/90 dark:border-slate-800/80 pb-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-sky-700 dark:text-sky-300">
                  <span>{activeGame.genre}</span>
                  <span className="text-slate-400">·</span>
                  <span>{activeGame.difficulty}</span>
                  <span className="text-slate-400">·</span>
                  <span>Tempo stimato: {activeGame.estimatedTime}</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                  {activeGame.title} — {activeGame.subtitle}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  <InlineMarkdown text={activeGame.summary} />
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/12 px-3 py-1.5 font-mono text-xs font-medium text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{activeGame.fileName}</span>
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/80 bg-[#080d17] p-3 sm:p-4">
              <div className="relative mx-auto max-w-4xl overflow-hidden rounded-lg border border-slate-700/70 bg-[#050912]">
                <img
                  src={PLUS_GAME_ARTWORK[activeGame.id]}
                  alt={`Screenshot reale DirectX 12 del gioco bonus ${activeGame.title}`}
                  className="block aspect-video w-full object-contain"
                />
                <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded bg-[#050912]/85 px-2 py-0.5 font-mono text-[10.5px] font-medium text-sky-200 backdrop-blur-xs">
                  Screenshot reale PyBitEngine · DX12
                </span>
              </div>
              <div className="mt-2 text-center font-mono text-[11px] text-slate-400">
                Screenshot reale 1280×720 eseguito con PyBitEngine DirectX 12 ({activeGame.fileName})
              </div>
            </div>

            {/* What you learn + 4 Architecture steps */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4 space-y-3">
                  <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Cosa impari costruendolo
                  </h3>
                  <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeGame.whatYouLearn.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span><InlineMarkdown text={item} /></span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                    API chiave usate (clicca per aprire la scheda):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeGame.relatedApis.map((api) => (
                      <button
                        key={api}
                        type="button"
                        onClick={() => onOpenFunctionByName(api)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                      >
                        <span>{api}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Come funziona passo dopo passo
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeGame.steps.map((st, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17] p-3.5 space-y-2"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {st.title}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        <InlineMarkdown text={st.summary} />
                      </p>
                      <p className="rounded bg-sky-50 dark:bg-sky-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-sky-800 dark:text-sky-200">
                        <strong>Trucco:</strong> <InlineMarkdown text={st.tip} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Full runnable code */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Codice completo pronto da copiare ed eseguire
                </h3>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  100% verificato sulle API reali di PyBitEngine
                </span>
              </div>
              <CodeBlock code={activeGame.completeCode} label={activeGame.fileName} />
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          TAB 2: TRUCCHI GRAFICI & SVILUPPO RAPIDO (6 ricette pratiche)
         ===================================================================== */}
      {activeTab === 'tricks' && (
        <section className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {TRICK_FILTERS.map((f) => {
                const active = trickFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTrickFilter(f.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Ricette copia-incolla per giochi più belli, fluidi e veloci da scrivere
            </span>
          </div>

          <div className="space-y-5">
            {filteredTricks.map((trick) => (
              <article key={trick.id} className="pbe-card rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {trick.categoryLabel}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-emerald-700 dark:text-emerald-300">{trick.impact}</span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {trick.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                      {trick.tagline}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Perché funziona così bene
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                        <InlineMarkdown text={trick.whyItWorks} />
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3.5 space-y-2">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Checklist pratica
                      </div>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {trick.checklist.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span><InlineMarkdown text={item} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {trick.relatedApis.map((api) => (
                        <button
                          key={api}
                          type="button"
                          onClick={() => onOpenFunctionByName(api)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2 py-1 font-mono text-[11px] text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                        >
                          <span>{api}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <CodeBlock code={trick.code} label={trick.codeTitle} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* =====================================================================
          TAB 3: GUIDE SEMPLIFICATE & ESPANSIONI CON DIAGRAMMI (5 punti chiave)
         ===================================================================== */}
      {activeTab === 'simplified' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          {/* Left Topic Selector */}
          <aside className="space-y-2">
            <div className="px-1 text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Scegli un concetto
            </div>
            <div className="space-y-1.5">
              {PLUS_SIMPLIFIED_GUIDES.map((g, idx) => {
                const active = g.id === activeSimplifiedGuide.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGuideId(g.id)}
                    className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/12 text-slate-950 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug">{g.title}</div>
                      <div className="mt-0.5 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                        {g.kicker}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Expanded Visual Deep-Dive */}
          <article className="pbe-card rounded-xl p-5 sm:p-7 space-y-6">
            <div className="space-y-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-4">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Layers className="h-3.5 w-3.5" />
                <span>{activeSimplifiedGuide.kicker}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {activeSimplifiedGuide.title}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <InlineMarkdown text={activeSimplifiedGuide.summary} />
              </p>
            </div>

            {/* Theme-aware Educational SVG Diagram */}
            <PlusGuideDiagram kind={activeSimplifiedGuide.diagramKind} />

            {/* Plain-Italian Analogy */}
            <div className="rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-200">
                <Lightbulb className="h-3.5 w-3.5" />
                <span>In parole semplici</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
                <InlineMarkdown text={activeSimplifiedGuide.plainAnalogy} />
              </p>
            </div>

            {/* Quick Comparison Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] text-slate-700 dark:text-slate-300">
                  <tr>
                    <th className="px-3.5 py-2.5 font-mono font-semibold">Elemento</th>
                    <th className="px-3.5 py-2.5 font-semibold">Cosa significa</th>
                    <th className="px-3.5 py-2.5 font-semibold">Quando usarlo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  {activeSimplifiedGuide.rows.map((row) => (
                    <tr key={row.label} className="align-top">
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                        <InlineMarkdown text={row.meaning} />
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 leading-relaxed">
                        <InlineMarkdown text={row.whenToUse} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Common Mistake Callout */}
            <div className="rounded-lg border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Errore classico da evitare</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                <InlineMarkdown text={activeSimplifiedGuide.commonMistake} />
              </p>
            </div>

            {/* Verified Example */}
            <CodeBlock code={activeSimplifiedGuide.code} label={activeSimplifiedGuide.codeTitle} />

            {/* Related API links */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Approfondisci nel catalogo:
              </span>
              {activeSimplifiedGuide.relatedApis.map((api) => (
                <button
                  key={api}
                  type="button"
                  onClick={() => onOpenFunctionByName(api)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                >
                  <span>{api}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          </article>
        </section>
      )}

      {/* =====================================================================
          TAB 4: PALESTRA QUIZ (5-Question Interactive Arena)
         ===================================================================== */}
      {activeTab === 'quiz' && (
        <section className="space-y-5">
          {/* Category, Module, Function Search & Deck Length Controls */}
          <div className="pbe-card rounded-xl p-4 space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = quizCategory === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => restartQuiz(opt.id, quizModule, quizLength)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-0.5 text-xs">
                  {DECK_LENGTH_OPTIONS.map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => restartQuiz(quizCategory, quizModule, len, quizLane)}
                      className={`rounded px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                        quizLength === len
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {len >= 9999 ? 'Tutti' : len}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => restartQuiz(quizCategory, quizModule, quizLength, quizLane)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400/60 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {quizLength >= 9999
                      ? `Nuova maratona (${deck.length})`
                      : `Nuova serie da ${quizLength}`}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={quizSearch}
                  onChange={(e) => {
                    setQuizSearch(e.target.value);
                    setQuestionIdx(0);
                    setSelectedChoice(null);
                    setCorrectCount(0);
                    setSessionFinished(false);
                  }}
                  placeholder="Allenati su una funzione (es. FDx12SetBloom, FRect...)"
                  aria-label="Cerca una funzione specifica nei quiz"
                  className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-2 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                />
              </div>

              <select
                value={quizModule}
                onChange={(e) => restartQuiz(quizCategory, e.target.value, quizLength, quizLane)}
                aria-label="Filtra quiz per modulo"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                {MODULE_OPTIONS.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod === 'all'
                      ? `Tutti i 13 moduli (${totalPoolCount.toLocaleString('it-IT')} quiz)`
                      : `Modulo: ${mod}`}
                  </option>
                ))}
              </select>

              <select
                value={quizLane}
                onChange={(e) =>
                  restartQuiz(quizCategory, quizModule, quizLength, e.target.value as 'all' | PbeLane)
                }
                aria-label="Filtra quiz per corsia ABI"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                {LANE_OPTIONS.map((ln) => (
                  <option key={ln.id} value={ln.id}>
                    {ln.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {deck.length === 0 ? (
            <div className="pbe-card rounded-xl p-8 text-center space-y-3 max-w-2xl">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Nessun quiz trovato con i filtri attuali (“{quizSearch}”).
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuizSearch('');
                  restartQuiz('all', 'all', quizLength, 'all');
                }}
                className="rounded-md bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                Reimposta tutti i filtri
              </button>
            </div>
          ) : sessionFinished ? (
            <div className="pbe-card rounded-xl p-6 sm:p-8 space-y-5 text-center max-w-2xl mx-auto">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Trophy className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Sessione completata · Salvata nel cloud
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {correctCount} / {deck.length} corrette ({sessionPct}%)
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {sessionPct === 100
                    ? 'Perfetto! Hai padronanza completa di questi dettagli del motore C.'
                    : sessionPct >= 60
                      ? 'Ottimo risultato! Avvia un’altra serie: cambiano sia le domande sia l’ordine delle opzioni.'
                      : 'Buon allenamento: rileggi le spiegazioni o apri le schede API e riprova.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => restartQuiz(quizCategory, quizModule, quizLength)}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Avvia una nuova serie</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('workspace')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Vedi scheda padronanza</span>
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-5 max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3 text-xs font-mono tabular-nums">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    Domanda {questionIdx + 1} / {deck.length}
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-400">{currentQuestion.sourceLabel}</span>
                </div>
                <span className="text-emerald-700 dark:text-emerald-300">
                  Corrette finora: {correctCount}
                </span>
              </div>

              <p className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white">
                <InlineMarkdown text={currentQuestion.question} />
              </p>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const answered = selectedChoice !== null;
                  const isCorrect = idx === currentQuestion.correctIndex;
                  const isPicked = selectedChoice === idx;
                  return (
                    <button
                      key={`${currentQuestion.id}-${idx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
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

              {selectedChoice !== null && (
                <div className="space-y-3 rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/8 p-4">
                  <div className="text-xs font-semibold text-sky-800 dark:text-sky-200">
                    Spiegazione tecnica (verificata sui sorgenti C)
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                    <InlineMarkdown text={currentQuestion.explanation} />
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {currentQuestion.functionName && (
                        <button
                          type="button"
                          onClick={() => onOpenFunctionByName(currentQuestion.functionName!)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1.5 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                        >
                          <span>Apri {currentQuestion.functionName}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                      {currentQuestion.id.startsWith('lesson-') && (
                        <button
                          type="button"
                          onClick={() => onGoToLesson(Number(currentQuestion.id.replace('lesson-', '')) || 0)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>Ripassa {currentQuestion.sourceLabel}</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                    >
                      <span>
                        {questionIdx + 1 < deck.length
                          ? 'Prossima domanda'
                          : 'Concludi e salva punteggio'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {/* =====================================================================
          TAB 5: API PREFERITE, APPUNTI PERSONALI & SCHEDA PADRONANZA
         ===================================================================== */}
      {activeTab === 'workspace' && (
        <div className="space-y-6">
          {/* Bookmarked APIs */}
          <section className="pbe-card rounded-xl p-5 space-y-4">
            <div className="flex flex-col gap-3 border-b border-slate-200/90 dark:border-slate-800/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Star className="h-4 w-4 text-amber-500" />
                <span>API Preferite ({perks.bookmarkedApis.length}/{MAX_BOOKMARKED_APIS})</span>
              </div>
              {perks.bookmarkedApis.length > 0 && (
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                  <input
                    type="text"
                    value={bookmarkFilter}
                    onChange={(e) => setBookmarkFilter(e.target.value)}
                    placeholder="Filtra preferiti..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                  />
                </div>
              )}
            </div>

            {perks.bookmarkedApis.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2.5">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Apri qualsiasi funzione nel catalogo Moduli &amp; API e clicca{' '}
                  <strong className="text-slate-900 dark:text-white">Preferito</strong> per salvarla
                  qui e ritrovarla subito.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {['FWindow', 'FDx12Init', 'FRectRoundedBatch', 'FDx12PointLight'].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => onOpenFunctionByName(sample)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1422] px-2.5 py-1 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                    >
                      <span>{sample}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              </div>
            ) : filteredBookmarks.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Nessun preferito corrisponde a &ldquo;{bookmarkFilter}&rdquo;.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredBookmarks.map(({ name, fn }) => (
                  <div
                    key={name}
                    className="flex flex-col justify-between gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenFunctionByName(name)}
                          className="font-mono text-xs font-bold text-sky-700 dark:text-sky-300 hover:underline text-left break-all cursor-pointer"
                        >
                          {name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(name)}
                          title="Rimuovi dai preferiti"
                          aria-label={`Rimuovi ${name} dai preferiti`}
                          className="rounded p-1 text-amber-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Star className="h-3.5 w-3.5 fill-current" />
                        </button>
                      </div>
                      {fn && (
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                          <InlineMarkdown text={fn.description} />
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Mastery + Personal Notes */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <section className="pbe-card rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Scheda Padronanza</span>
                </div>
                <span className="font-mono text-xs text-sky-600 dark:text-sky-400">
                  {overallMetrics.rankLabel}
                </span>
              </div>

              <div className="space-y-3.5">
                {masteryLevels.map((item) => (
                  <div key={item.level} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.completed}/{item.total} ({item.percent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.percent === 100 ? 'bg-emerald-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-slate-200/90 dark:border-slate-800/80 pt-4 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                  <div className="text-slate-600 dark:text-slate-400">Sessioni Quiz</div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {perks.quizSessionsCompleted}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3">
                  <div className="text-slate-600 dark:text-slate-400">Miglior punteggio</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {perks.quizBestScore}%
                  </div>
                </div>
              </div>
            </section>

            <section className="pbe-card rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800/80 pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <NotebookPen className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span>Appunti personali di studio</span>
                </div>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {noteEntries.length}/{MAX_STUDY_NOTES}
                </span>
              </div>

              {noteEntries.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Non hai ancora salvato appunti
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Mentre studi una lezione del Tutorial o una scheda API, apri il riquadro{' '}
                    <strong className="text-slate-900 dark:text-white">Appunti personali</strong> per
                    scrivere promemoria, formule o trucchi da ricordare.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {noteEntries.map((note) => {
                    const isEditing = editingNoteKey === note.key;
                    return (
                      <div
                        key={note.key}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              note.kind === 'lesson'
                                ? onGoToLesson(note.lessonIndex)
                                : onOpenFunctionByName(note.apiName)
                            }
                            className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline text-left cursor-pointer"
                          >
                            {note.title}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  onUpdateNote(note.key, editingNoteText);
                                  setEditingNoteKey(null);
                                } else {
                                  setEditingNoteKey(note.key);
                                  setEditingNoteText(note.text);
                                }
                              }}
                              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                            >
                              {isEditing ? 'Salva' : 'Modifica'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateNote(note.key, '')}
                              aria-label={`Elimina appunto ${note.title}`}
                              className="rounded p-1 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <textarea
                            value={editingNoteText}
                            maxLength={MAX_STUDY_NOTE_LENGTH}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            rows={3}
                            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b111d] p-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                          />
                        ) : (
                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {note.text}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
