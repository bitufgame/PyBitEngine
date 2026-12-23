import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCode2,
  Gamepad2,
  HelpCircle,
  Info,
  Lock,
  NotebookPen,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { MAX_STUDY_NOTE_LENGTH } from '../utils/accountPerks';
import {
  DIFFICULTY_META,
  DifficultyLevel,
  ORDERED_DIFFICULTY_LEVELS,
} from '../data/roadmapData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { LESSON_QUIZZES } from '../data/lessonQuizzes';
import { getGlossaryCounts, matchGlossaryTermsInTexts } from '../data/glossaryData';
import { shuffleQuestionOptions } from '../utils/functionQuizEngine';
import { GAME_PROJECTS, GameProjectId } from '../data/gameProjectsData';
import { getOfficialExamplesForLesson } from '../data/officialExamplesData';
import {
  LEVEL_UNLOCK_LESSON,
  ProgressionState,
  getGameLockStatus,
  getLessonLockStatus,
  isLessonUnlocked,
} from '../utils/progressionUnlock';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';
import { LockedGateCard } from './LockedGateCard';

interface TutorialViewProps {
  activeIndex: number;
  progression: ProgressionState;
  isCloudSignedIn: boolean;
  lessonNote: string;
  onSelectLesson: (index: number) => void;
  onCompleteLesson: (index: number) => void;
  onSaveLessonNote: (lessonIndex: number, text: string) => void;
  onOpenFunctionByName: (fnName: string, fromLessonIndex: number) => void;
  onOpenRoadmap: () => void;
  onOpenGlossary: () => void;
  onOpenGamesHub: () => void;
  onOpenGame: (gameId: GameProjectId) => void;
  onOpenOfficialExample: (exampleId: string) => void;
  onOpenProgress: () => void;
  onUnlockAll: () => void;
}

function getUnlockHighlightsForLesson(
  lessonIndex: number,
  progression: ProgressionState
): Array<{ label: string; gameId?: GameProjectId }> {
  const highlights: Array<{ label: string; gameId?: GameProjectId }> = [];

  if (lessonIndex + 1 < TUTORIAL_LESSONS.length) {
    const next = TUTORIAL_LESSONS[lessonIndex + 1];
    highlights.push({
      label: `Lezione ${String(next.index).padStart(2, '0')} · ${next.title}`,
    });
  }

  if (lessonIndex === LEVEL_UNLOCK_LESSON[1]) {
    highlights.push({ label: 'Livello 1 (API Base 2D e Catene base)' });
  }
  if (lessonIndex === LEVEL_UNLOCK_LESSON[2]) {
    highlights.push({ label: 'Livello 2 (API Interattive, Input, Audio, Camera e Limiti Motore)' });
  }
  if (lessonIndex === 10) {
    highlights.push({ label: 'Guida Interattiva: Proporzioni Multi-PC & Simulatore Monitor' });
  }
  if (lessonIndex === 11) {
    highlights.push({ label: 'Guida Pratica: Fondamentali GameDev & Scala Ottimizzazioni' });
  }
  if (lessonIndex === LEVEL_UNLOCK_LESSON[3]) {
    highlights.push({ label: 'Livello 3 (API 2.5D, Luci HDR, Ombre, Riflessi e Guida Effetti)' });
  }
  if (lessonIndex === LEVEL_UNLOCK_LESSON[4]) {
    highlights.push({ label: 'Livello 4 (API Batch, MAX, Ottimizzazione Estrema e Profiler)' });
  }

  for (const game of GAME_PROJECTS) {
    if (game.requiredLessonIndex === lessonIndex) {
      const status = getGameLockStatus(progression, game);
      if (status.unlocked) {
        highlights.push({
          label: `Gioco ${game.order} (${game.tierLabel}) · ${game.title}`,
          gameId: game.id,
        });
      }
    }
  }

  return highlights;
}

export function TutorialView({
  activeIndex,
  progression,
  isCloudSignedIn,
  lessonNote,
  onSelectLesson,
  onCompleteLesson,
  onSaveLessonNote,
  onOpenFunctionByName,
  onOpenRoadmap,
  onOpenGlossary,
  onOpenGamesHub,
  onOpenGame,
  onOpenOfficialExample,
  onOpenProgress,
  onUnlockAll,
}: TutorialViewProps) {
  const safeIndex = Math.max(0, Math.min(activeIndex, TUTORIAL_LESSONS.length - 1));
  const lesson = TUTORIAL_LESSONS[safeIndex];
  const [quizSessionSalt] = useState<number>(() => (Date.now() ^ Math.floor(Math.random() * 100000)) & 0xfffffff);
  const rawQuiz = LESSON_QUIZZES[safeIndex];
  const quiz = useMemo(
    () => (rawQuiz ? shuffleQuestionOptions(rawQuiz, `lesson:${safeIndex}:${quizSessionSalt}`) : undefined),
    [rawQuiz, safeIndex, quizSessionSalt]
  );

  const [glossaryExpanded, setGlossaryExpanded] = useState<boolean>(true);

  const lessonGlossaryTerms = useMemo(() => {
    const texts: string[] = [
      lesson.title,
      lesson.summary,
      lesson.prerequisiteText,
      ...lesson.introducedFunctions,
    ];
    for (const block of lesson.blocks) {
      if (block.type === 'heading' || block.type === 'paragraph') {
        texts.push(block.text);
      } else if (block.type === 'list') {
        texts.push(...block.items);
      } else if (block.type === 'code') {
        texts.push(block.code);
      } else if (block.type === 'compare') {
        for (const item of block.items) {
          texts.push(item.title, item.text);
        }
      } else if (block.type === 'callout') {
        texts.push(block.title, block.text);
      }
    }
    const matched = matchGlossaryTermsInTexts(texts, 12);
    const visible = isCloudSignedIn
      ? matched
      : matched.filter((term) => term.access === 'base');
    return visible.slice(0, 6);
  }, [lesson, isCloudSignedIn]);
  const totalGlossaryCount = useMemo(() => getGlossaryCounts().total, []);
  const lessonDiffMeta = DIFFICULTY_META[lesson.level];
  const prevLesson = safeIndex > 0 ? TUTORIAL_LESSONS[safeIndex - 1] : null;
  const nextLesson =
    safeIndex < TUTORIAL_LESSONS.length - 1 ? TUTORIAL_LESSONS[safeIndex + 1] : null;

  const lockStatus = useMemo(
    () => getLessonLockStatus(progression, safeIndex),
    [progression, safeIndex]
  );
  const isCompleted = progression.completedLessons.includes(safeIndex);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [noteOpen, setNoteOpen] = useState<boolean>(false);
  const [noteDraft, setNoteDraft] = useState<string>(lessonNote);
  const [noteSavedFeedback, setNoteSavedFeedback] = useState<boolean>(false);

  useEffect(() => {
    setSelectedOption(null);
    setNoteDraft(lessonNote);
    setNoteOpen(Boolean(lessonNote));
    setNoteSavedFeedback(false);
  }, [safeIndex, lessonNote]);

  const lessonsByLevel = useMemo(
    () =>
      ORDERED_DIFFICULTY_LEVELS.map((lvl: DifficultyLevel) => ({
        level: lvl,
        meta: DIFFICULTY_META[lvl],
        lessons: TUTORIAL_LESSONS.filter((l) => l.level === lvl),
      })).filter((g) => g.lessons.length > 0),
    []
  );

  const unlockedHighlights = useMemo(
    () => getUnlockHighlightsForLesson(safeIndex, progression),
    [safeIndex, progression]
  );

  const unlockedGameHighlight = unlockedHighlights.find((h) => h.gameId);

  const relatedOfficialExamples = useMemo(
    () => getOfficialExamplesForLesson(safeIndex),
    [safeIndex]
  );

  const handleChooseOption = (idx: number) => {
    setSelectedOption(idx);
    if (quiz && idx === quiz.correctIndex && !isCompleted) {
      onCompleteLesson(safeIndex);
    }
  };

  const scrollToQuiz = () => {
    const el = document.getElementById('lesson-quiz');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const unlockedGamesCount = GAME_PROJECTS.filter(
    (g) => getGameLockStatus(progression, g).unlocked
  ).length;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Mobile lesson selector */}
      <div className="mb-5 lg:hidden">
        <label
          htmlFor="mobile-lesson-select"
          className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Lezione del tutorial da zero ({progression.completedLessons.length}/{TUTORIAL_LESSONS.length}{' '}
          completate)
        </label>
        <select
          id="mobile-lesson-select"
          value={safeIndex}
          onChange={(e) => onSelectLesson(Number(e.target.value))}
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700/90 bg-slate-100 dark:bg-[#111827] px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
        >
          {lessonsByLevel.map((group) => (
            <optgroup key={group.level} label={group.meta.shortLabel}>
              {group.lessons.map((l) => {
                const done = progression.completedLessons.includes(l.index);
                const open = isLessonUnlocked(progression, l.index);
                const prefix = done ? '✓ ' : open ? '▶ ' : '🔒 ';
                return (
                  <option key={l.id} value={l.index}>
                    {prefix}
                    {String(l.index).padStart(2, '0')} · {l.title}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Desktop chapter sidebar grouped strictly by Difficulty Level */}
        <aside className="hidden lg:block" aria-label="Indice lezioni tutorial">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-4 overflow-y-auto pr-1">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Tutorial da Zero</span>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300 tabular-nums">
                {progression.completedLessons.length}/{TUTORIAL_LESSONS.length} completate
              </span>
            </div>

            <nav className="space-y-3.5">
              {lessonsByLevel.map((group) => (
                <div key={group.level} className="space-y-1">
                  <div className="px-2 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    <span className={group.meta.accentText}>{group.meta.shortLabel}</span>
                  </div>
                  <div className="space-y-0.5">
                    {group.lessons.map((l) => {
                      const isActive = l.index === safeIndex;
                      const done = progression.completedLessons.includes(l.index);
                      const open = isLessonUnlocked(progression, l.index);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => onSelectLesson(l.index)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? 'border-sky-400 dark:border-sky-500/45 bg-sky-50 dark:bg-[#131d2f] text-slate-900 dark:text-white'
                              : open
                                ? 'border-transparent text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-800 hover:bg-slate-100 dark:hover:bg-[#101624] hover:text-slate-950 dark:hover:text-white'
                                : 'border-transparent text-slate-500 dark:text-slate-500 hover:border-slate-200 dark:hover:border-slate-800/80 hover:bg-slate-100/70 dark:hover:bg-[#0c121e] hover:text-slate-800 dark:hover:text-slate-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                done
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isActive
                                    ? 'text-sky-700 dark:text-sky-300'
                                    : 'text-slate-500 dark:text-slate-500'
                              }`}
                            >
                              {String(l.index).padStart(2, '0')}
                            </span>
                            <span className="truncate">{l.short}</span>
                          </div>
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : !open ? (
                            <Lock className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-600" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            {/* Supporto rapido + 3 Giochi Progressivi */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Supporto &amp; Pratica</div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={onOpenGlossary}
                  className="inline-flex items-center justify-between rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0f1726] px-2.5 py-1.5 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:border-cyan-500/40 hover:text-cyan-200 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookMarked className="h-3.5 w-3.5" />
                    <span>Glossario base</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onOpenGamesHub}
                  className="inline-flex items-center justify-between rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0f1726] px-2.5 py-1.5 text-xs font-medium text-amber-900 dark:text-amber-200 hover:border-amber-500/45 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Gamepad2 className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                    <span>
                      3 Giochi ({unlockedGamesCount}/3 sbloccati)
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                Facile dopo Lez. 07 · Medio dopo Lez. 11 · Difficile 2.5D dopo Lez. 17.
              </p>
            </div>
          </div>
        </aside>

        {/* Main lesson article OR Lock Gate */}
        <article className="max-w-3xl space-y-6">
          {!lockStatus.unlocked ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums">
                <span className={`font-semibold ${lessonDiffMeta.accentText}`}>
                  {lessonDiffMeta.shortLabel}
                </span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span className="text-slate-600 dark:text-slate-400">
                  Lezione {String(lesson.index).padStart(2, '0')} /{' '}
                  {String(TUTORIAL_LESSONS.length - 1).padStart(2, '0')}
                </span>
              </div>

              <LockedGateCard
                kicker="Lezione bloccata · Sblocco progressivo attivo"
                title={lesson.title}
                status={lockStatus}
                onGoToLesson={onSelectLesson}
                onGoToGame={onOpenGame}
                onUnlockAll={onUnlockAll}
              />
            </div>
          ) : (
            <>
              <header className="space-y-3 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums">
                    <span className={`font-semibold ${lessonDiffMeta.accentText}`}>
                      {lessonDiffMeta.shortLabel}
                    </span>
                    <span className="text-slate-400 dark:text-slate-600">·</span>
                    <span className="text-sky-600 dark:text-sky-400">
                      Lezione {String(lesson.index).padStart(2, '0')} /{' '}
                      {String(TUTORIAL_LESSONS.length - 1).padStart(2, '0')}
                    </span>
                  </div>

                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Completata</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={scrollToQuiz}
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-sky-200 cursor-pointer"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>Vai alla verifica finale</span>
                    </button>
                  )}
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  {lesson.title}
                </h1>

                <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                  <InlineMarkdown text={lesson.summary} />
                </p>

                {/* Clear beginner prerequisite line */}
                <div className="rounded-lg border border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#0b111d] px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    Cosa ti serve sapere prima:
                  </strong>{' '}
                  <InlineMarkdown text={lesson.prerequisiteText} />
                </div>

                {/* Only the exact functions introduced in THIS lesson */}
                {lesson.introducedFunctions.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Funzioni introdotte in questa lezione (tutte sbloccate — clicca per la scheda):
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {lesson.introducedFunctions.map((fnName) => (
                        <button
                          key={fnName}
                          type="button"
                          onClick={() => onOpenFunctionByName(fnName, safeIndex)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700/80 bg-slate-100 dark:bg-[#111827] px-2.5 py-1 font-mono text-xs text-sky-700 dark:text-sky-300 transition-colors hover:border-sky-500/50 hover:bg-sky-50 dark:hover:bg-[#162238] hover:text-sky-900 dark:hover:text-sky-200 cursor-pointer"
                        >
                          <span>{fnName}</span>
                          <ArrowUpRight className="h-3 w-3 opacity-75" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </header>

              {/* Structured blocks */}
              <div className="space-y-5">
                {lesson.blocks.map((block, idx) => {
                  if (block.type === 'heading') {
                    return (
                      <h2 key={idx} className="pt-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <InlineMarkdown text={block.text} />
                      </h2>
                    );
                  }
                  if (block.type === 'paragraph') {
                    return (
                      <p key={idx} className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                        <InlineMarkdown text={block.text} />
                      </p>
                    );
                  }
                  if (block.type === 'list') {
                    const Tag = block.ordered ? 'ol' : 'ul';
                    return (
                      <Tag
                        key={idx}
                        className={`space-y-2 pl-5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 ${
                          block.ordered ? 'list-decimal' : 'list-disc'
                        }`}
                      >
                        {block.items.map((item, itemIdx) => (
                          <li key={itemIdx}>
                            <InlineMarkdown text={item} />
                          </li>
                        ))}
                      </Tag>
                    );
                  }
                  if (block.type === 'code') {
                    return <CodeBlock key={idx} code={block.code} label={block.label} />;
                  }
                  if (block.type === 'compare') {
                    return (
                      <div key={idx} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {block.items.map((item) => (
                          <div
                            key={item.title}
                            className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-100/80 dark:bg-[#0e1420] p-4 space-y-1.5"
                          >
                            <h3 className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-300">
                              <InlineMarkdown text={item.title} />
                            </h3>
                            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                              <InlineMarkdown text={item.text} />
                            </p>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  if (block.type === 'callout') {
                    const isWarn = block.tone === 'warn';
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-3 rounded-lg border p-4 ${
                          isWarn
                            ? 'border-amber-300 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/5'
                            : 'border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/5'
                        }`}
                      >
                        {isWarn ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                        )}
                        <div className="space-y-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            <InlineMarkdown text={block.title} />
                          </div>
                          <p>
                            <InlineMarkdown text={block.text} />
                          </p>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>

              {/* Contextual Beginner Glossary ("Parole tecniche di questa lezione") */}
              {lessonGlossaryTerms.length > 0 && (
                <section
                  className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-4 sm:p-5 space-y-3"
                  data-testid="tutorial-lesson-glossary"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setGlossaryExpanded((v) => !v)}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white hover:text-sky-700 dark:hover:text-sky-300 cursor-pointer"
                    >
                      <BookMarked className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      <span>
                        Parole tecniche spiegate in questa lezione ({lessonGlossaryTerms.length})
                      </span>
                    </button>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={onOpenGlossary}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
                      >
                        <span>Glossario completo ({totalGlossaryCount})</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setGlossaryExpanded((v) => !v)}
                        className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {glossaryExpanded ? 'Comprimi' : 'Espandi'}
                      </button>
                    </div>
                  </div>

                  {glossaryExpanded && (
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      {lessonGlossaryTerms.map((term) => (
                        <div
                          key={term.id}
                          className="rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-[#080d17] p-3.5 space-y-1.5"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {term.term}
                          </div>
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <InlineMarkdown text={term.simpleMeaning} />
                          </p>
                          <p className="text-[11px] leading-relaxed text-sky-800 dark:text-sky-300">
                            <strong>In PyBitEngine:</strong>{' '}
                            <InlineMarkdown text={term.inPyBitEngine} />
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Personal Study Notes for this Lesson (Account-Only Perk) */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => (isCloudSignedIn ? setNoteOpen((v) => !v) : onOpenProgress())}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 cursor-pointer"
                  >
                    <NotebookPen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    <span>
                      Appunti personali su questa lezione
                      {isCloudSignedIn && lessonNote ? ' · Salvato' : ''}
                    </span>
                  </button>
                  {!isCloudSignedIn ? (
                    <button
                      type="button"
                      onClick={onOpenProgress}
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
                      {noteOpen ? 'Nascondi' : lessonNote ? 'Modifica' : 'Scrivi appunto'}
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
                      placeholder="Annota formule, trucchi o promemoria su questa lezione..."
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
                          onSaveLessonNote(safeIndex, noteDraft);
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

              {/* Related Official Annotated Examples in Palestra (Account Google Perk) */}
              {relatedOfficialExamples.length > 0 && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b111d] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <FileCode2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>
                        Esempi ufficiali collegati ({relatedOfficialExamples.length}) · Spiegati riga per riga
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {!isCloudSignedIn && <Lock className="h-3 w-3" />}
                      <span>
                        {isCloudSignedIn
                          ? 'Sbloccati in Palestra'
                          : 'Esclusivi Palestra · Account Google'}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {relatedOfficialExamples.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => onOpenOfficialExample(ex.id)}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-2 text-left transition-colors hover:border-sky-400 dark:hover:border-sky-500/50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {ex.title}
                          </div>
                          <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {ex.fileName} · {ex.totalLines} righe
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Interactive Micro-Verification Check (always accessible, even without login) */}
              {quiz && (
                <section
                  id="lesson-quiz"
                  className={`rounded-xl border p-5 sm:p-6 space-y-4 ${
                    isCompleted
                      ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/5'
                      : 'border-sky-300 dark:border-sky-500/35 bg-sky-50/70 dark:bg-[#0c1424]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                      {isCompleted ? (
                        <>
                          <Unlock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-300">
                            Lezione {String(lesson.index).padStart(2, '0')} completata
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                          <span className="text-sky-700 dark:text-sky-300">
                            Verifica rapida (Quiz di fine lezione) · Sblocca il passo successivo
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-[15px]">
                    <InlineMarkdown text={quiz.question} />
                  </p>

                  <div className="space-y-2">
                    {quiz.options.map((opt, idx) => {
                      const isPicked = selectedOption === idx;
                      const isCorrect = idx === quiz.correctIndex;
                      const showAsCorrect = isCorrect && (isCompleted || isPicked);
                      const showAsWrong = isPicked && !isCorrect;

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleChooseOption(idx)}
                          className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs leading-relaxed transition-colors cursor-pointer sm:text-sm ${
                            showAsCorrect
                              ? 'border-emerald-500/60 bg-emerald-100/70 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-100'
                              : showAsWrong
                                ? 'border-amber-500/60 bg-amber-100/70 dark:bg-amber-500/12 text-amber-950 dark:text-amber-100'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-800 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-500/45 hover:bg-sky-50/70 dark:hover:bg-[#0e1728]'
                          }`}
                        >
                          <span className="mt-0.5 font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span className="flex-1">
                            <InlineMarkdown text={opt} />
                          </span>
                          {showAsCorrect && (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOption !== null && selectedOption !== quiz.correctIndex && (
                    <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/8 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        <strong className="font-semibold text-amber-950 dark:text-amber-100">Riprova:</strong>{' '}
                        <InlineMarkdown text={quiz.wrongHint} />
                      </span>
                    </div>
                  )}

                  {isCompleted && (
                    <div className="space-y-3 rounded-lg border border-emerald-300 dark:border-emerald-500/35 bg-white/90 dark:bg-[#091619] p-4">
                      <div className="flex items-start gap-2.5 text-xs leading-relaxed text-emerald-950 dark:text-emerald-100 sm:text-sm">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          <InlineMarkdown text={quiz.correctFeedback} />
                        </span>
                      </div>

                      {unlockedHighlights.length > 0 && (
                        <div className="border-t border-emerald-500/20 pt-3 space-y-1.5">
                          <div className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            Hai sbloccato
                          </div>
                          <ul className="space-y-1 text-xs text-slate-800 dark:text-slate-200">
                            {unlockedHighlights.map((h) => (
                              <li key={h.label} className="flex items-center gap-2">
                                <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span>{h.label}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {unlockedGameHighlight?.gameId && (
                          <button
                            type="button"
                            onClick={() => onOpenGame(unlockedGameHighlight.gameId!)}
                            className="inline-flex items-center gap-2 rounded-md bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer"
                          >
                            <Gamepad2 className="h-4 w-4" />
                            <span>Metti subito in pratica: {unlockedGameHighlight.label}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {nextLesson && (
                          <button
                            type="button"
                            onClick={() => onSelectLesson(nextLesson.index)}
                            className="inline-flex items-center gap-2 rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 cursor-pointer"
                          >
                            <span>
                              Passa subito alla Lezione {String(nextLesson.index).padStart(2, '0')}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Bottom prev/next lesson navigation */}
              <footer className="flex flex-col gap-3 border-t border-slate-200/90 dark:border-slate-800/80 pt-6 sm:flex-row sm:items-center sm:justify-between">
                {prevLesson ? (
                  <button
                    type="button"
                    onClick={() => onSelectLesson(prevLesson.index)}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1420] px-4 py-3 text-left transition-colors hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-[#131b2b] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-400" />
                    <div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">Lezione precedente</div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{prevLesson.title}</div>
                    </div>
                  </button>
                ) : (
                  <div />
                )}

                {nextLesson ? (
                  isCompleted ? (
                    <button
                      type="button"
                      onClick={() => onSelectLesson(nextLesson.index)}
                      className="flex items-center justify-end gap-2 rounded-lg bg-sky-500 px-4 py-3 text-right text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
                    >
                      <div>
                        <div className="text-[11px] font-semibold text-slate-900">
                          Prossima lezione sbloccata
                        </div>
                        <div className="text-sm font-bold text-slate-950">{nextLesson.title}</div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-950" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={scrollToQuiz}
                      className="flex items-center justify-end gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c121e] px-4 py-3 text-right text-slate-600 dark:text-slate-400 transition-colors hover:border-sky-400 dark:hover:border-sky-500/40 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <div>
                        <div className="text-[11px] text-amber-700 dark:text-amber-300/90">
                          Completa la verifica sopra per sbloccare
                        </div>
                        <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                          Lez. {String(nextLesson.index).padStart(2, '0')} · {nextLesson.title}
                        </div>
                      </div>
                      <Lock className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-500" />
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={onOpenRoadmap}
                    className="flex items-center justify-end gap-2 rounded-lg bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
                  >
                    <Compass className="h-4 w-4" />
                    <span>Esplora il Percorso completo (tutte le API)</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </footer>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
