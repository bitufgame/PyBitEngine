import { ArrowRight, CheckCircle2, Lock, Unlock } from 'lucide-react';
import { GameProjectId } from '../data/gameProjectsData';
import { LockStatus } from '../utils/progressionUnlock';
import { InlineMarkdown } from './InlineMarkdown';

interface LockedGateCardProps {
  title: string;
  kicker?: string;
  status: LockStatus;
  onGoToLesson: (lessonIndex: number) => void;
  onGoToGame?: (gameId: GameProjectId) => void;
  onUnlockAll?: () => void;
  compact?: boolean;
}

/**
 * Unified, dual-coded Lock Gate shown whenever a student opens a lesson,
 * game project, workflow, guide chapter, roadmap stage, or API function
 * whose prerequisite foundations have not yet been completed.
 */
export function LockedGateCard({
  title,
  kicker = 'Contenuto bloccato · Prerequisiti richiesti',
  status,
  onGoToLesson,
  onGoToGame,
  onUnlockAll,
  compact = false,
}: LockedGateCardProps) {
  const handleNext = () => {
    if (status.nextAction.kind === 'game' && status.nextAction.gameId && onGoToGame) {
      onGoToGame(status.nextAction.gameId);
      return;
    }
    onGoToLesson(status.nextAction.lessonIndex ?? 0);
  };

  return (
    <section
      aria-label={`Contenuto bloccato: ${title}`}
      className={`pbe-gate-surface rounded-xl border border-amber-200 dark:border-slate-800/90 ${
        compact ? 'p-5 space-y-4' : 'p-6 sm:p-8 space-y-6'
      }`}
    >
      <div className="flex items-start gap-4">
        <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-100/80 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300">
          <Lock className="h-5 w-5" />
        </div>
        <div className="space-y-1.5 min-w-0">
          <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300/95">{kicker}</div>
          <h2 className={`${compact ? 'text-lg' : 'text-xl sm:text-2xl'} font-bold tracking-tight text-slate-900 dark:text-white`}>
            {title}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            <InlineMarkdown text={status.reason} />
          </p>
        </div>
      </div>

      {status.requirements.length > 0 && (
        <div className="border-t border-slate-200/90 dark:border-slate-800/80 pt-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Prerequisiti per sbloccare questo contenuto
          </div>
          <ul className="divide-y divide-slate-200/90 dark:divide-slate-800/70">
            {status.requirements.map((req) => (
              <li
                key={req.id}
                className="flex items-center justify-between gap-3 py-2 text-xs sm:text-[13px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {req.met ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <span className={req.met ? 'text-emerald-700 dark:text-emerald-300 line-through opacity-80' : 'text-slate-800 dark:text-slate-200'}>
                    {req.label}
                  </span>
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] font-medium ${
                    req.met ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {req.met ? 'Completato' : 'Da completare'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={handleNext}
          className="inline-flex max-w-full items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-left text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
        >
          <span>{status.nextAction.label}</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>

        {onUnlockAll && (
          <button
            type="button"
            onClick={onUnlockAll}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700/85 bg-white dark:bg-transparent px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-emerald-500/55 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:text-emerald-800 dark:hover:text-emerald-200 cursor-pointer"
          >
            <Unlock className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Sblocca tutto subito</span>
          </button>
        )}
      </div>
    </section>
  );
}
