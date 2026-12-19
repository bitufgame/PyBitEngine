import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Gamepad2,
  Lock,
  Trophy,
} from 'lucide-react';
import {
  GAME_PROJECTS,
  GameProject,
  GameProjectId,
  getGameProjectById,
} from '../data/gameProjectsData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { GAME_PREVIEW_IMAGES } from '../data/gamePreviewImages';
import {
  getFirstUncompletedLesson,
  getGameLockStatus,
  isGameUnlocked,
  ProgressionState,
} from '../utils/progressionUnlock';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';
import { LockedGateCard } from './LockedGateCard';

interface GameProjectsSectionProps {
  progression: ProgressionState;
  selectedGameId?: GameProjectId;
  onSelectGame: (gameId: GameProjectId) => void;
  onCompleteGame: (gameId: GameProjectId) => void;
  onGoToLesson: (lessonIndex: number) => void;
  onOpenFunctionByName: (fnName: string) => void;
  onUnlockAll?: () => void;
}

const TIER_STYLES: Record<
  GameProject['tierLabel'],
  { text: string; border: string; activeBg: string }
> = {
  Facile: {
    text: 'text-emerald-300',
    border: 'border-emerald-500/40',
    activeBg: 'bg-emerald-500/12',
  },
  Medio: {
    text: 'text-sky-300',
    border: 'border-sky-500/40',
    activeBg: 'bg-sky-500/12',
  },
  Difficile: {
    text: 'text-fuchsia-300',
    border: 'border-fuchsia-500/40',
    activeBg: 'bg-fuchsia-500/12',
  },
};

export function GameProjectsSection({
  progression,
  selectedGameId,
  onSelectGame,
  onCompleteGame,
  onGoToLesson,
  onOpenFunctionByName,
  onUnlockAll,
}: GameProjectsSectionProps) {
  const activeGame = getGameProjectById(selectedGameId);
  const lockStatus = getGameLockStatus(progression, activeGame);
  const isCompleted = progression.completedGames.includes(activeGame.id);
  const tierStyle = TIER_STYLES[activeGame.tierLabel];

  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [wrongAttempt, setWrongAttempt] = useState<boolean>(false);

  useEffect(() => {
    setSelectedChoice(null);
    setWrongAttempt(false);
  }, [activeGame.id]);

  const handleAnswer = (idx: number) => {
    setSelectedChoice(idx);
    if (idx === activeGame.quiz.correctIndex) {
      setWrongAttempt(false);
      onCompleteGame(activeGame.id);
    } else {
      setWrongAttempt(true);
    }
  };

  const completedGamesCount = progression.completedGames.length;
  const nextGame = GAME_PROJECTS.find((g) => g.order === activeGame.order + 1) ?? null;
  const nextGameUnlocked = nextGame ? isGameUnlocked(progression, nextGame) : false;

  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-slate-800/80 pb-5">
        <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono tabular-nums">
          <span className="font-semibold text-emerald-400">3 Progetti Gioco Progressivi</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">
            {completedGamesCount} / {GAME_PROJECTS.length} completati
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">Facile → Medio → Difficile</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Costruisci 3 giochi veri, dal più semplice al più avanzato
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
          Ogni gioco si sblocca solo dopo aver imparato nel Tutorial tutte le funzioni che usa, così
          capisci al 100% ogni singola riga di codice. Completa il Gioco 1 per preparare il Gioco 2,
          e il Gioco 2 per affrontare il progetto finale 2.5D + GPU Batch.
        </p>
      </header>

      {/* 3 Progressive Game Selector Cards with bespoke visual previews */}
      <div
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
        role="tablist"
        aria-label="Scegli uno dei 3 progetti gioco progressivi"
      >
        {GAME_PROJECTS.map((game) => {
          const unlocked = isGameUnlocked(progression, game);
          const done = progression.completedGames.includes(game.id);
          const active = game.id === activeGame.id;
          const style = TIER_STYLES[game.tierLabel];
          const preview = GAME_PREVIEW_IMAGES[game.id];

          return (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectGame(game.id)}
              className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                active
                  ? `${style.border} ${style.activeBg} text-white`
                  : unlocked
                    ? 'border-slate-800/90 bg-[#0b111d] text-slate-200 hover:border-slate-700 hover:bg-[#0f1727]'
                    : 'border-slate-800/75 bg-[#080d17] text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0c1424]">
                <img
                  src={preview.src}
                  alt={preview.alt}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                    unlocked ? 'opacity-95' : 'opacity-40 grayscale-[60%]'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080d17] via-[#080d17]/25 to-transparent"
                />
                <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-2 font-mono text-xs">
                  <span className={`font-semibold ${style.text}`}>
                    0{game.order} · {game.tierLabel}
                  </span>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Completato</span>
                    </span>
                  ) : unlocked ? (
                    <span className="inline-flex items-center gap-1 text-sky-200">
                      <Gamepad2 className="h-3.5 w-3.5" />
                      <span>Sbloccato</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Lock className="h-3 w-3" />
                      <span>Lez. {String(game.requiredLessonIndex).padStart(2, '0')}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
                <div className="space-y-1">
                  <div className="font-display text-sm font-bold text-white leading-snug">
                    {game.title.replace(/^Gioco \d \([^)]+\):\s*/, '')}
                  </div>
                  <div className="text-xs text-slate-400">{game.genre}</div>
                </div>

                <div className="border-t border-slate-800/80 pt-2 text-[11.5px] text-slate-400">
                  {done
                    ? 'Prerequisito soddisfatto'
                    : unlocked
                      ? 'Pronto da costruire e verificare'
                      : game.requiredGameId
                        ? `Richiede Lezione ${String(game.requiredLessonIndex).padStart(2, '0')} + Gioco ${game.order - 1}`
                        : `Richiede Lezione ${String(game.requiredLessonIndex).padStart(2, '0')}`}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Game Content OR Locked Gate */}
      {!lockStatus.unlocked ? (
        <LockedGateCard
          title={activeGame.title}
          kicker={`Progetto ${activeGame.order} (${activeGame.tierLabel}) · Bloccato`}
          status={lockStatus}
          onGoToLesson={onGoToLesson}
          onGoToGame={onSelectGame}
          onUnlockAll={onUnlockAll}
        />
      ) : (
        <article className="space-y-8">
          {/* Project Overview with 16:9 Scene Preview Banner */}
          <section className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#0b111d]">
            <div className="relative h-48 w-full overflow-hidden bg-[#0c1424] sm:h-60">
              <img
                src={GAME_PREVIEW_IMAGES[activeGame.id].src}
                alt={GAME_PREVIEW_IMAGES[activeGame.id].alt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0b111d] via-[#0b111d]/45 to-transparent"
              />
              <div className="absolute right-5 bottom-4 left-5 flex flex-wrap items-end justify-between gap-3 sm:right-6 sm:left-6">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                    <span className={`font-semibold ${tierStyle.text}`}>
                      Livello {activeGame.tierLabel}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-200">{activeGame.genre}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">{activeGame.fileName}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {activeGame.title}
                  </h2>
                </div>
                {isCompleted && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-300">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Progetto completato</span>
                  </span>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <p className="text-sm leading-relaxed text-slate-300">
                <InlineMarkdown text={activeGame.summary} />
              </p>

              <div className="grid grid-cols-1 gap-6 border-t border-slate-800/80 pt-5 lg:grid-cols-2">
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">
                    Tecnologie che metti in pratica
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                    {activeGame.technologies.map((tech) => (
                      <li key={tech} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400" />
                        <span>{tech}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">
                    Funzioni PyBitEngine usate (clicca per aprire la scheda)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeGame.apisPracticed.map((api) => (
                      <button
                        key={api}
                        type="button"
                        onClick={() => onOpenFunctionByName(api)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#111827] px-2.5 py-1 font-mono text-[11.5px] text-sky-300 transition-colors hover:border-sky-500/55 hover:text-white cursor-pointer"
                      >
                        <span>{api}</span>
                        <ArrowUpRight className="h-3 w-3 opacity-70" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Guided Steps */}
          <div className="space-y-8">
            {activeGame.steps.map((step) => (
              <section
                key={step.number}
                className="space-y-4 border-b border-slate-800/80 pb-8"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className={`font-bold ${tierStyle.text}`}>PASSO {step.number}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">
                      <InlineMarkdown text={step.goal} />
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white sm:text-xl">
                    <InlineMarkdown text={step.title} />
                  </h3>
                </div>

                <p className="text-sm leading-relaxed text-slate-300">
                  <InlineMarkdown text={step.plainExplanation} />
                </p>

                <div className="rounded-lg border border-sky-500/25 bg-[#091220] px-4 py-3 text-xs leading-relaxed text-slate-300">
                  <span className="font-semibold text-sky-300">Nota pratica: </span>
                  <InlineMarkdown text={step.conceptNote} />
                </div>

                <CodeBlock code={step.code} label={step.codeTitle} />
              </section>
            ))}
          </div>

          {/* Complete Single-File Playable Code */}
          <section className="space-y-3">
            <div className="space-y-1">
              <div className={`font-mono text-xs font-semibold ${tierStyle.text}`}>
                File completo pronto da eseguire
              </div>
              <h3 className="text-xl font-bold text-white">
                Codice intero: <code className="font-mono text-sky-300">{activeGame.fileName}</code>
              </h3>
              <p className="text-sm text-slate-400">
                Copia questo script in un file Python e avvialo: non richiede file esterni e mette
                insieme tutti i passi del progetto.
              </p>
            </div>
            <CodeBlock
              code={activeGame.completeCode}
              label={`Python · ${activeGame.fileName} (completo)`}
            />
          </section>

          {/* Interactive Project Completion Verification */}
          <section
            aria-label={`Verifica di completamento ${activeGame.title}`}
            className={`rounded-xl border p-5 sm:p-6 space-y-4 ${
              isCompleted
                ? 'border-emerald-500/40 bg-[#091714]'
                : 'border-sky-500/35 bg-[#0b1322]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-xs font-semibold text-sky-300">
                {isCompleted
                  ? 'Progetto verificato e completato'
                  : 'Verifica pratica del progetto'}
              </div>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Completato</span>
                </span>
              )}
            </div>

            <p className="text-sm font-semibold text-white leading-relaxed">
              <InlineMarkdown text={activeGame.quiz.question} />
            </p>

            <div className="space-y-2">
              {activeGame.quiz.options.map((opt, idx) => {
                const isRight = idx === activeGame.quiz.correctIndex;
                const picked = selectedChoice === idx;
                const showRight = isCompleted && isRight;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAnswer(idx)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                      showRight || (picked && isRight)
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                        : picked && !isRight
                          ? 'border-amber-400/60 bg-amber-500/12 text-amber-100'
                          : 'border-slate-800 bg-[#080d17] text-slate-200 hover:border-sky-500/50 hover:bg-[#0e182a]'
                    }`}
                  >
                    <span className="mt-0.5 font-mono text-xs font-semibold text-slate-400">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="leading-relaxed">
                      <InlineMarkdown text={opt} />
                    </span>
                  </button>
                );
              })}
            </div>

            {wrongAttempt && !isCompleted && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  <InlineMarkdown text={activeGame.quiz.wrongHint} />
                </span>
              </div>
            )}

            {isCompleted && (
              <div className="flex flex-col gap-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <InlineMarkdown text={activeGame.quiz.correctFeedback} />
                  </span>
                </div>
                {nextGame ? (
                  <button
                    type="button"
                    onClick={() =>
                      nextGameUnlocked
                        ? onSelectGame(nextGame.id)
                        : onGoToLesson(
                            Math.min(
                              getFirstUncompletedLesson(progression),
                              TUTORIAL_LESSONS.length - 1
                            )
                          )
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
                  >
                    <span>
                      {nextGameUnlocked
                        ? `Apri ${nextGame.shortTitle}`
                        : `Prosegui il Tutorial fino alla Lezione ${String(nextGame.requiredLessonIndex).padStart(2, '0')}`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onGoToLesson(getFirstUncompletedLesson(progression))}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
                  >
                    <span>Completa le ultime lezioni esperte (MAX, Ottimizzazione &amp; Debug)</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </section>
        </article>
      )}
    </div>
  );
}
