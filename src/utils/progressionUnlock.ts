import { PbeFunction } from '../types/catalog';
import { GuideChapterId } from '../data/guidesData';
import { GAME_PROJECTS, GameProject, GameProjectId } from '../data/gameProjectsData';
import {
  classifyFunctionToStage,
  DifficultyLevel,
  getWorkflowDifficulty,
  RoadmapStageDefinition,
} from '../data/roadmapData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { GoalWorkflow } from '../data/workflowsData';

export const PROGRESSION_STORAGE_KEY = 'pbe_academy_progression_v2';

export interface ProgressionState {
  completedLessons: number[];
  completedGames: GameProjectId[];
  unlockAll: boolean;
}

export interface UnlockRequirement {
  kind: 'lesson' | 'game';
  id: string;
  label: string;
  met: boolean;
  lessonIndex?: number;
  gameId?: GameProjectId;
}

export interface LockStatus {
  unlocked: boolean;
  shortBadge: string;
  reason: string;
  requirements: UnlockRequirement[];
  nextAction: NextRecommendedAction;
}

export interface NextRecommendedAction {
  kind: 'lesson' | 'game' | 'complete';
  label: string;
  shortLabel: string;
  lessonIndex?: number;
  gameId?: GameProjectId;
}

export const EMPTY_PROGRESSION: ProgressionState = {
  completedLessons: [],
  completedGames: [],
  unlockAll: false,
};

/**
 * Exact lesson index required to unlock each Difficulty Level across the entire documentation:
 * - Level 1 (Base): unlocks once Lesson 01 (Window & Flags) is completed.
 * - Level 2 (Intermedio): unlocks once Lesson 04 (end of Level 1) is completed.
 * - Level 3 (Avanzato 2.5D/Lights): unlocks once Lesson 12 (end of Level 2) is completed.
 * - Level 4 (Esperto Batch/MAX): unlocks once Lesson 16 (end of Level 3) is completed.
 */
export const LEVEL_UNLOCK_LESSON: Record<DifficultyLevel, number> = {
  1: 1,
  2: 4,
  3: 12,
  4: 16,
};

export function normalizeProgression(raw: unknown): ProgressionState {
  if (!raw || typeof raw !== 'object') {
    return { completedLessons: [], completedGames: [], unlockAll: false };
  }
  const obj = raw as Record<string, unknown>;
  const validGameIds = new Set<string>(GAME_PROJECTS.map((g) => g.id));
  const lessonsSet = new Set<number>();
  if (Array.isArray(obj.completedLessons)) {
    for (const item of obj.completedLessons) {
      if (
        typeof item === 'number' &&
        Number.isInteger(item) &&
        item >= 0 &&
        item < TUTORIAL_LESSONS.length
      ) {
        lessonsSet.add(item);
      }
    }
  }
  const gamesSet = new Set<GameProjectId>();
  if (Array.isArray(obj.completedGames)) {
    for (const item of obj.completedGames) {
      if (typeof item === 'string' && validGameIds.has(item)) {
        gamesSet.add(item as GameProjectId);
      }
    }
  }
  const orderedGames = GAME_PROJECTS.map((g) => g.id).filter((id) => gamesSet.has(id));
  return {
    completedLessons: [...lessonsSet].sort((a, b) => a - b),
    completedGames: orderedGames,
    unlockAll: obj.unlockAll === true,
  };
}

export function loadProgression(): ProgressionState {
  if (typeof window === 'undefined') {
    return { completedLessons: [], completedGames: [], unlockAll: false };
  }
  try {
    const raw = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return { completedLessons: [], completedGames: [], unlockAll: false };
    return normalizeProgression(JSON.parse(raw));
  } catch {
    return { completedLessons: [], completedGames: [], unlockAll: false };
  }
}

export function saveProgression(state: ProgressionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PROGRESSION_STORAGE_KEY,
      JSON.stringify(normalizeProgression(state))
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function areProgressionsEqual(a: ProgressionState, b: ProgressionState): boolean {
  if (a.unlockAll !== b.unlockAll) return false;
  if (a.completedLessons.length !== b.completedLessons.length) return false;
  if (a.completedGames.length !== b.completedGames.length) return false;
  for (let i = 0; i < a.completedLessons.length; i++) {
    if (a.completedLessons[i] !== b.completedLessons[i]) return false;
  }
  for (let i = 0; i < a.completedGames.length; i++) {
    if (a.completedGames[i] !== b.completedGames[i]) return false;
  }
  return true;
}

/**
 * Lossless merge between local browser progress and remote cloud progress.
 * Combines completed lessons & games via set union so no earned milestone is ever lost.
 */
export function mergeProgression(
  local: ProgressionState,
  remote: ProgressionState
): ProgressionState {
  const normLocal = normalizeProgression(local);
  const normRemote = normalizeProgression(remote);
  const lessons = new Set<number>([
    ...normLocal.completedLessons,
    ...normRemote.completedLessons,
  ]);
  const games = new Set<GameProjectId>([
    ...normLocal.completedGames,
    ...normRemote.completedGames,
  ]);
  return {
    completedLessons: [...lessons].sort((a, b) => a - b),
    completedGames: GAME_PROJECTS.map((g) => g.id).filter((id) => games.has(id)),
    unlockAll: normLocal.unlockAll || normRemote.unlockAll,
  };
}

export function setUnlockAll(state: ProgressionState, enabled: boolean): ProgressionState {
  if (state.unlockAll === enabled) return state;
  return {
    ...state,
    unlockAll: enabled,
  };
}

export function toggleUnlockAll(state: ProgressionState): ProgressionState {
  return setUnlockAll(state, !state.unlockAll);
}

export function exportProgressionJson(state: ProgressionState): string {
  const normalized = normalizeProgression(state);
  return JSON.stringify(
    {
      app: 'PyBitEngine Academy',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      completedLessons: normalized.completedLessons,
      completedGames: normalized.completedGames,
      unlockAll: normalized.unlockAll,
    },
    null,
    2
  );
}

export function importProgressionJson(
  rawText: string
): { ok: true; state: ProgressionState } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Il file di backup è vuoto.' };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Formato JSON non valido: atteso un oggetto di salvataggio.' };
    }
    const obj = parsed as Record<string, unknown>;
    const hasRecognizedKey =
      Array.isArray(obj.completedLessons) ||
      Array.isArray(obj.completedGames) ||
      typeof obj.unlockAll === 'boolean';
    if (!hasRecognizedKey) {
      return {
        ok: false,
        error:
          'Questo JSON non contiene dati di progresso PyBitEngine (mancano completedLessons/completedGames).',
      };
    }
    return { ok: true, state: normalizeProgression(obj) };
  } catch {
    return { ok: false, error: 'Impossibile leggere il JSON: controlla che il file non sia danneggiato.' };
  }
}

export function markLessonCompleted(
  state: ProgressionState,
  lessonIndex: number
): ProgressionState {
  if (lessonIndex < 0 || lessonIndex >= TUTORIAL_LESSONS.length) return state;
  if (state.completedLessons.includes(lessonIndex)) return state;
  return {
    ...state,
    completedLessons: [...state.completedLessons, lessonIndex].sort((a, b) => a - b),
  };
}

export function markGameCompleted(
  state: ProgressionState,
  gameId: GameProjectId
): ProgressionState {
  if (state.completedGames.includes(gameId)) return state;
  const next = new Set<GameProjectId>([...state.completedGames, gameId]);
  return {
    ...state,
    completedGames: GAME_PROJECTS.map((g) => g.id).filter((id) => next.has(id)),
  };
}

/**
 * Highest difficulty level actually earned through completed lessons (ignores unlockAll).
 */
export function getEarnedLevel(state: ProgressionState): 0 | DifficultyLevel {
  const done = new Set(state.completedLessons);
  if (done.has(LEVEL_UNLOCK_LESSON[4])) return 4;
  if (done.has(LEVEL_UNLOCK_LESSON[3])) return 3;
  if (done.has(LEVEL_UNLOCK_LESSON[2])) return 2;
  if (done.has(LEVEL_UNLOCK_LESSON[1])) return 1;
  return 0;
}

/**
 * Highest unlocked difficulty level (0 = only Lesson 00 & Glossary open; 1..4 = corresponding Level unlocked).
 * Returns 4 immediately when Modalità Libera (unlockAll) is enabled.
 */
export function getUnlockedLevel(state: ProgressionState): 0 | DifficultyLevel {
  if (state.unlockAll) return 4;
  return getEarnedLevel(state);
}

export function getStudentRankLabel(state: ProgressionState): string {
  const allLessonsDone = state.completedLessons.length >= TUTORIAL_LESSONS.length;
  const allGamesDone = state.completedGames.length >= GAME_PROJECTS.length;
  if (allLessonsDone && allGamesDone) return 'Maestro PyBitEngine (100%)';
  const lvl = getEarnedLevel(state);
  const base =
    lvl === 4
      ? 'Livello 4 · Esperto GPU, Batch & MAX'
      : lvl === 3
        ? 'Livello 3 · Sviluppatore 2.5D & Luci'
        : lvl === 2
          ? 'Livello 2 · Creatore di Giochi 2D'
          : lvl === 1
            ? 'Livello 1 · Fondamenta 2D'
            : 'Avvio · Lezione 00';
  return state.unlockAll ? `${base} · Modalità Libera` : base;
}

export function getFirstUncompletedLesson(state: ProgressionState): number {
  const done = new Set(state.completedLessons);
  for (let i = 0; i < TUTORIAL_LESSONS.length; i++) {
    if (!done.has(i)) return i;
  }
  return TUTORIAL_LESSONS.length - 1;
}

export function isLessonUnlocked(state: ProgressionState, lessonIndex: number): boolean {
  if (lessonIndex < 0 || lessonIndex >= TUTORIAL_LESSONS.length) return false;
  if (state.unlockAll) return true;
  if (lessonIndex === 0) return true;
  return state.completedLessons.includes(lessonIndex - 1);
}

export function getLessonLockStatus(state: ProgressionState, lessonIndex: number): LockStatus {
  const unlocked = isLessonUnlocked(state, lessonIndex);
  const frontier = getFirstUncompletedLesson(state);
  if (unlocked) {
    return {
      unlocked: true,
      shortBadge: '',
      reason: '',
      requirements: [],
      nextAction: getNextRecommendedAction(state),
    };
  }
  const prevIdx = Math.max(0, lessonIndex - 1);
  const prevLesson = TUTORIAL_LESSONS[prevIdx];
  const frontierLesson = TUTORIAL_LESSONS[frontier];
  return {
    unlocked: false,
    shortBadge: `Dopo Lez. ${String(prevIdx).padStart(2, '0')}`,
    reason: `Per capire la Lezione ${String(lessonIndex).padStart(2, '0')} devi prima aver completato le basi fino alla Lezione ${String(prevIdx).padStart(2, '0')} (${prevLesson.short}).`,
    requirements: [
      {
        kind: 'lesson',
        id: `lesson-${prevIdx}`,
        label: `Completa Lezione ${String(prevIdx).padStart(2, '0')} · ${prevLesson.short}`,
        met: state.completedLessons.includes(prevIdx),
        lessonIndex: prevIdx,
      },
    ],
    nextAction: {
      kind: 'lesson',
      label: `Continua da Lezione ${String(frontier).padStart(2, '0')} · ${frontierLesson.short}`,
      shortLabel: `Vai alla Lezione ${String(frontier).padStart(2, '0')}`,
      lessonIndex: frontier,
    },
  };
}

function resolveGame(gameOrId: GameProject | GameProjectId): GameProject {
  if (typeof gameOrId !== 'string') return gameOrId;
  return GAME_PROJECTS.find((g) => g.id === gameOrId) ?? GAME_PROJECTS[0];
}

function isGameEarnedUnlocked(state: ProgressionState, game: GameProject): boolean {
  const lessonOk = state.completedLessons.includes(game.requiredLessonIndex);
  const prevGameOk = game.requiredGameId
    ? state.completedGames.includes(game.requiredGameId)
    : true;
  return lessonOk && prevGameOk;
}

export function isGameUnlocked(
  state: ProgressionState,
  gameOrId: GameProject | GameProjectId
): boolean {
  if (state.unlockAll) return true;
  const game = resolveGame(gameOrId);
  return isGameEarnedUnlocked(state, game);
}

export function getGameLockStatus(
  state: ProgressionState,
  gameOrId: GameProject | GameProjectId
): LockStatus {
  const game = resolveGame(gameOrId);
  const lessonMet = state.completedLessons.includes(game.requiredLessonIndex);
  const prevGame = game.requiredGameId
    ? GAME_PROJECTS.find((g) => g.id === game.requiredGameId) ?? null
    : null;
  const prevGameMet = prevGame ? state.completedGames.includes(prevGame.id) : true;
  const unlocked = state.unlockAll || (lessonMet && prevGameMet);

  const reqLesson = TUTORIAL_LESSONS[game.requiredLessonIndex];
  const requirements: UnlockRequirement[] = [
    {
      kind: 'lesson',
      id: `lesson-${game.requiredLessonIndex}`,
      label: `Completa il Tutorial fino alla Lezione ${String(game.requiredLessonIndex).padStart(2, '0')} (${reqLesson.short})`,
      met: lessonMet,
      lessonIndex: game.requiredLessonIndex,
    },
  ];
  if (prevGame) {
    requirements.push({
      kind: 'game',
      id: prevGame.id,
      label: `Completa ${prevGame.shortTitle}`,
      met: prevGameMet,
      gameId: prevGame.id,
    });
  }

  let nextAction: NextRecommendedAction;
  if (unlocked) {
    nextAction = {
      kind: 'game',
      label: `Apri ${game.shortTitle}`,
      shortLabel: `Apri ${game.shortTitle}`,
      gameId: game.id,
    };
  } else if (!lessonMet) {
    const frontier = Math.min(getFirstUncompletedLesson(state), game.requiredLessonIndex);
    const fl = TUTORIAL_LESSONS[frontier];
    nextAction = {
      kind: 'lesson',
      label: `Studia Lezione ${String(frontier).padStart(2, '0')} · ${fl.short}`,
      shortLabel: `Vai alla Lezione ${String(frontier).padStart(2, '0')}`,
      lessonIndex: frontier,
    };
  } else if (prevGame && !prevGameMet) {
    nextAction = {
      kind: 'game',
      label: `Completa prima ${prevGame.shortTitle}`,
      shortLabel: `Apri ${prevGame.shortTitle}`,
      gameId: prevGame.id,
    };
  } else {
    nextAction = {
      kind: 'game',
      label: `Apri ${game.shortTitle}`,
      shortLabel: `Apri ${game.shortTitle}`,
      gameId: game.id,
    };
  }

  const shortBadge = unlocked
    ? ''
    : !lessonMet
      ? `Dopo Lez. ${String(game.requiredLessonIndex).padStart(2, '0')}`
      : prevGame
        ? `Dopo ${prevGame.shortTitle}`
        : 'Bloccato';

  return {
    unlocked,
    shortBadge,
    reason: unlocked ? '' : game.unlockReason,
    requirements,
    nextAction,
  };
}

/**
 * Recommends the single best next step based on earned milestones:
 * - If a progressive Game Project has been genuinely unlocked by lessons and isn't completed yet, recommends building that Game.
 * - Otherwise recommends the first uncompleted Tutorial lesson.
 */
export function getNextRecommendedAction(state: ProgressionState): NextRecommendedAction {
  for (const game of GAME_PROJECTS) {
    if (isGameEarnedUnlocked(state, game) && !state.completedGames.includes(game.id)) {
      return {
        kind: 'game',
        label: `Metti in pratica: ${game.title}`,
        shortLabel: `Costruisci ${game.shortTitle}`,
        gameId: game.id,
      };
    }
  }
  const doneLessons = new Set(state.completedLessons);
  for (const lesson of TUTORIAL_LESSONS) {
    if (!doneLessons.has(lesson.index)) {
      return {
        kind: 'lesson',
        label: `Lezione ${String(lesson.index).padStart(2, '0')} · ${lesson.short}`,
        shortLabel:
          lesson.index === 0
            ? 'Inizia dalla Lezione 00'
            : `Continua: Lezione ${String(lesson.index).padStart(2, '0')}`,
        lessonIndex: lesson.index,
      };
    }
  }
  return {
    kind: 'complete',
    label: 'Percorso completato al 100% — Esplora liberamente tutte le 1.891 API',
    shortLabel: 'Tutto sbloccato (100%)',
  };
}

export function getUnlockedLessonFunctionNames(state: ProgressionState): Set<string> {
  const names = new Set<string>();
  for (const lesson of TUTORIAL_LESSONS) {
    if (isLessonUnlocked(state, lesson.index)) {
      for (const fnName of lesson.introducedFunctions) {
        names.add(fnName);
      }
    }
  }
  return names;
}

export function isFunctionUnlocked(
  state: ProgressionState,
  fn: PbeFunction,
  unlockedLessonFns?: Set<string>
): boolean {
  if (state.unlockAll) return true;
  const lessonFnSet = unlockedLessonFns ?? getUnlockedLessonFunctionNames(state);
  if (lessonFnSet.has(fn.name)) return true;
  const { level } = classifyFunctionToStage(fn);
  return getUnlockedLevel(state) >= level;
}

export function getFunctionLockStatus(
  state: ProgressionState,
  fn: PbeFunction,
  unlockedLessonFns?: Set<string>
): LockStatus {
  if (isFunctionUnlocked(state, fn, unlockedLessonFns)) {
    return {
      unlocked: true,
      shortBadge: '',
      reason: '',
      requirements: [],
      nextAction: getNextRecommendedAction(state),
    };
  }
  const { level } = classifyFunctionToStage(fn);
  const reqLessonIdx = LEVEL_UNLOCK_LESSON[level];
  const reqLesson = TUTORIAL_LESSONS[reqLessonIdx];
  const frontier = Math.min(getFirstUncompletedLesson(state), reqLessonIdx);
  const fl = TUTORIAL_LESSONS[frontier];

  return {
    unlocked: false,
    shortBadge: `Livello ${level} · Lez. ${String(reqLessonIdx).padStart(2, '0')}`,
    reason: `La funzione ${fn.name} appartiene al Livello ${level}. Completa prima le lezioni fondamentali fino alla Lezione ${String(reqLessonIdx).padStart(2, '0')} per capirla senza confusione.`,
    requirements: [
      {
        kind: 'lesson',
        id: `lesson-${reqLessonIdx}`,
        label: `Completa il Tutorial fino alla Lezione ${String(reqLessonIdx).padStart(2, '0')} (${reqLesson.short})`,
        met: false,
        lessonIndex: reqLessonIdx,
      },
    ],
    nextAction: {
      kind: 'lesson',
      label: `Continua da Lezione ${String(frontier).padStart(2, '0')} · ${fl.short}`,
      shortLabel: `Vai alla Lezione ${String(frontier).padStart(2, '0')}`,
      lessonIndex: frontier,
    },
  };
}

export function isRoadmapStageUnlocked(
  state: ProgressionState,
  stage: RoadmapStageDefinition
): boolean {
  if (state.unlockAll) return true;
  const reqLessonIdx = LEVEL_UNLOCK_LESSON[stage.level];
  return (
    state.completedLessons.includes(stage.relatedLessonIndex) ||
    state.completedLessons.includes(reqLessonIdx)
  );
}

export function getRoadmapStageLockStatus(
  state: ProgressionState,
  stage: RoadmapStageDefinition
): LockStatus {
  if (isRoadmapStageUnlocked(state, stage)) {
    return {
      unlocked: true,
      shortBadge: '',
      reason: '',
      requirements: [],
      nextAction: getNextRecommendedAction(state),
    };
  }
  const reqLessonIdx = Math.min(stage.relatedLessonIndex, LEVEL_UNLOCK_LESSON[stage.level]);
  const reqLesson = TUTORIAL_LESSONS[reqLessonIdx];
  const frontier = Math.min(getFirstUncompletedLesson(state), reqLessonIdx);
  const fl = TUTORIAL_LESSONS[frontier];

  return {
    unlocked: false,
    shortBadge: `Dopo Lez. ${String(reqLessonIdx).padStart(2, '0')}`,
    reason: `Questa tappa del Livello ${stage.level} richiede di conoscere le basi della Lezione ${String(reqLessonIdx).padStart(2, '0')} (${reqLesson.short}).`,
    requirements: [
      {
        kind: 'lesson',
        id: `lesson-${reqLessonIdx}`,
        label: `Completa Lezione ${String(reqLessonIdx).padStart(2, '0')} · ${reqLesson.short}`,
        met: false,
        lessonIndex: reqLessonIdx,
      },
    ],
    nextAction: {
      kind: 'lesson',
      label: `Studia Lezione ${String(frontier).padStart(2, '0')} · ${fl.short}`,
      shortLabel: `Vai alla Lezione ${String(frontier).padStart(2, '0')}`,
      lessonIndex: frontier,
    },
  };
}

export const GUIDE_CHAPTER_REQUIRED_LESSON: Record<GuideChapterId, number | null> = {
  glossary: null, // Always unlocked as a beginner dictionary
  lab: null, // Always unlocked interactive 2.5D/Lights/Camera Lab & Error Doctor (no Google login required)
  games: null, // Hub always visible; each of the 3 games enforces its own strict lock
  workflows: 1, // Unlocks once Lesson 01 is done (individual workflows also lock by level!)
  proportions: 10, // Multi-PC Proportions & Adaptive HUD (Lesson 10)
  gamedev: 11, // Real Game Architecture, States & JSON Saves (Lesson 11)
  limits: 4, // After Level 1 basics (Lesson 04)
  effects: 12, // Level 3 2.5D/Lighting Effects (after completing Level 2 Lesson 12)
};

export function isGuideChapterUnlocked(
  state: ProgressionState,
  chapter: GuideChapterId
): boolean {
  if (state.unlockAll) return true;
  const req = GUIDE_CHAPTER_REQUIRED_LESSON[chapter];
  if (req === null) return true;
  return state.completedLessons.includes(req);
}

export function getGuideChapterLockStatus(
  state: ProgressionState,
  chapter: GuideChapterId
): LockStatus {
  const req = GUIDE_CHAPTER_REQUIRED_LESSON[chapter];
  if (state.unlockAll || req === null || state.completedLessons.includes(req)) {
    return {
      unlocked: true,
      shortBadge: '',
      reason: '',
      requirements: [],
      nextAction: getNextRecommendedAction(state),
    };
  }
  const reqLesson = TUTORIAL_LESSONS[req];
  const frontier = Math.min(getFirstUncompletedLesson(state), req);
  const fl = TUTORIAL_LESSONS[frontier];

  return {
    unlocked: false,
    shortBadge: `Dopo Lez. ${String(req).padStart(2, '0')}`,
    reason: `Questa sezione pratica richiede le basi insegnate fino alla Lezione ${String(req).padStart(2, '0')} (${reqLesson.short}).`,
    requirements: [
      {
        kind: 'lesson',
        id: `lesson-${req}`,
        label: `Completa il Tutorial fino alla Lezione ${String(req).padStart(2, '0')} (${reqLesson.short})`,
        met: false,
        lessonIndex: req,
      },
    ],
    nextAction: {
      kind: 'lesson',
      label: `Studia Lezione ${String(frontier).padStart(2, '0')} · ${fl.short}`,
      shortLabel: `Vai alla Lezione ${String(frontier).padStart(2, '0')}`,
      lessonIndex: frontier,
    },
  };
}

function difficultyTextToLevel(diff: GoalWorkflow['difficulty']): DifficultyLevel {
  if (diff === 'Base') return 1;
  if (diff === 'Intermedio') return 2;
  if (diff === 'Esperto') return 4;
  return 3;
}

export function getWorkflowLockStatus(
  state: ProgressionState,
  workflow: GoalWorkflow,
  functionByName?: Map<string, PbeFunction>
): LockStatus {
  const maxLevel: DifficultyLevel = functionByName
    ? getWorkflowDifficulty(workflow, functionByName).maxLevel
    : difficultyTextToLevel(workflow.difficulty);
  const reqLessonIdx = LEVEL_UNLOCK_LESSON[maxLevel];
  if (state.unlockAll || getUnlockedLevel(state) >= maxLevel) {
    return {
      unlocked: true,
      shortBadge: '',
      reason: '',
      requirements: [],
      nextAction: getNextRecommendedAction(state),
    };
  }
  const reqLesson = TUTORIAL_LESSONS[reqLessonIdx];
  const frontier = Math.min(getFirstUncompletedLesson(state), reqLessonIdx);
  const fl = TUTORIAL_LESSONS[frontier];
  return {
    unlocked: false,
    shortBadge: `Livello ${maxLevel} · Lez. ${String(reqLessonIdx).padStart(2, '0')}`,
    reason: `La catena «${workflow.shortTitle}» usa tecnologie del Livello ${maxLevel}. Completa prima il Tutorial fino alla Lezione ${String(reqLessonIdx).padStart(2, '0')}.`,
    requirements: [
      {
        kind: 'lesson',
        id: `lesson-${reqLessonIdx}`,
        label: `Completa Lezione ${String(reqLessonIdx).padStart(2, '0')} · ${reqLesson.short}`,
        met: false,
        lessonIndex: reqLessonIdx,
      },
    ],
    nextAction: {
      kind: 'lesson',
      label: `Continua da Lezione ${String(frontier).padStart(2, '0')} · ${fl.short}`,
      shortLabel: `Vai alla Lezione ${String(frontier).padStart(2, '0')}`,
      lessonIndex: frontier,
    },
  };
}

export function getOverallProgressMetrics(state: ProgressionState) {
  const totalLessons = TUTORIAL_LESSONS.length;
  const totalGames = GAME_PROJECTS.length;
  const totalMilestones = totalLessons + totalGames;
  const completedLessonsCount = state.completedLessons.length;
  const completedGamesCount = state.completedGames.length;
  const completedMilestones = completedLessonsCount + completedGamesCount;
  const percent = Math.round((completedMilestones / Math.max(1, totalMilestones)) * 100);

  return {
    totalLessons,
    totalGames,
    totalMilestones,
    completedLessonsCount,
    completedGamesCount,
    completedMilestones,
    percent,
    unlockedLevel: getUnlockedLevel(state),
    earnedLevel: getEarnedLevel(state),
    unlockAll: state.unlockAll,
    rankLabel: getStudentRankLabel(state),
  };
}
