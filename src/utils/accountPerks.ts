import { LESSON_QUIZZES } from '../data/lessonQuizzes';
import { ArenaQuizQuestion, BONUS_PRO_QUIZZES } from '../data/bonusQuizzes';
import type { PbeFunction, PbeLane } from '../types/catalog';
import { ProgressionState } from './progressionUnlock';
import { buildAllFunctionQuizzes, shuffleQuestionOptions } from './functionQuizEngine';

export const MAX_BOOKMARKED_APIS = 50;
export const MAX_STUDY_NOTES = 40;
export const MAX_STUDY_NOTE_LENGTH = 500;
export const API_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,80}$/;

export interface AccountPerksState {
  bookmarkedApis: string[];
  quizBestScore: number; // 0..100
  quizSessionsCompleted: number; // 0..10000
  studyNotes: Record<string, string>;
}

export const EMPTY_ACCOUNT_PERKS: AccountPerksState = {
  bookmarkedApis: [],
  quizBestScore: 0,
  quizSessionsCompleted: 0,
  studyNotes: {},
};

export function normalizeAccountPerks(input: unknown): AccountPerksState {
  if (!input || typeof input !== 'object') {
    return { ...EMPTY_ACCOUNT_PERKS, bookmarkedApis: [], studyNotes: {} };
  }
  const raw = input as Partial<AccountPerksState>;

  const seenBookmarks = new Set<string>();
  const bookmarkedApis: string[] = [];
  if (Array.isArray(raw.bookmarkedApis)) {
    for (const item of raw.bookmarkedApis) {
      if (
        typeof item === 'string' &&
        API_NAME_PATTERN.test(item) &&
        !seenBookmarks.has(item) &&
        bookmarkedApis.length < MAX_BOOKMARKED_APIS
      ) {
        seenBookmarks.add(item);
        bookmarkedApis.push(item);
      }
    }
  }

  const rawBest = typeof raw.quizBestScore === 'number' && Number.isFinite(raw.quizBestScore)
    ? Math.round(raw.quizBestScore)
    : 0;
  const quizBestScore = Math.max(0, Math.min(100, rawBest));

  const rawSessions =
    typeof raw.quizSessionsCompleted === 'number' && Number.isFinite(raw.quizSessionsCompleted)
      ? Math.round(raw.quizSessionsCompleted)
      : 0;
  const quizSessionsCompleted = Math.max(0, Math.min(10000, rawSessions));

  const studyNotes: Record<string, string> = {};
  if (raw.studyNotes && typeof raw.studyNotes === 'object') {
    const entries = Object.entries(raw.studyNotes as Record<string, unknown>);
    for (const [k, v] of entries) {
      if (Object.keys(studyNotes).length >= MAX_STUDY_NOTES) break;
      if (typeof k === 'string' && k.length >= 1 && k.length <= 96 && typeof v === 'string') {
        const trimmed = v.slice(0, MAX_STUDY_NOTE_LENGTH).trim();
        if (trimmed.length > 0) {
          studyNotes[k] = trimmed;
        }
      }
    }
  }

  return {
    bookmarkedApis,
    quizBestScore,
    quizSessionsCompleted,
    studyNotes,
  };
}

export function mergeAccountPerks(
  local: AccountPerksState,
  remote: Partial<AccountPerksState> | null | undefined
): AccountPerksState {
  const cleanLocal = normalizeAccountPerks(local);
  if (!remote) return cleanLocal;
  const cleanRemote = normalizeAccountPerks(remote);

  const mergedBookmarks: string[] = [];
  const seen = new Set<string>();
  for (const name of [...cleanRemote.bookmarkedApis, ...cleanLocal.bookmarkedApis]) {
    if (!seen.has(name) && mergedBookmarks.length < MAX_BOOKMARKED_APIS) {
      seen.add(name);
      mergedBookmarks.push(name);
    }
  }

  const mergedNotes: Record<string, string> = { ...cleanRemote.studyNotes };
  for (const [k, v] of Object.entries(cleanLocal.studyNotes)) {
    if (Object.keys(mergedNotes).length < MAX_STUDY_NOTES || k in mergedNotes) {
      mergedNotes[k] = v;
    }
  }

  return {
    bookmarkedApis: mergedBookmarks,
    quizBestScore: Math.max(cleanLocal.quizBestScore, cleanRemote.quizBestScore),
    quizSessionsCompleted: Math.max(
      cleanLocal.quizSessionsCompleted,
      cleanRemote.quizSessionsCompleted
    ),
    studyNotes: mergedNotes,
  };
}

export function toggleApiBookmark(
  state: AccountPerksState,
  apiName: string
): AccountPerksState {
  if (!API_NAME_PATTERN.test(apiName)) return state;
  const exists = state.bookmarkedApis.includes(apiName);
  if (exists) {
    return {
      ...state,
      bookmarkedApis: state.bookmarkedApis.filter((n) => n !== apiName),
    };
  }
  if (state.bookmarkedApis.length >= MAX_BOOKMARKED_APIS) {
    return state;
  }
  return {
    ...state,
    bookmarkedApis: [apiName, ...state.bookmarkedApis],
  };
}

export function updateStudyNote(
  state: AccountPerksState,
  noteKey: string,
  text: string
): AccountPerksState {
  const cleanKey = noteKey.trim().slice(0, 96);
  if (!cleanKey) return state;
  const cleanText = text.slice(0, MAX_STUDY_NOTE_LENGTH).trim();
  const nextNotes = { ...state.studyNotes };
  if (!cleanText) {
    delete nextNotes[cleanKey];
  } else if (cleanKey in nextNotes || Object.keys(nextNotes).length < MAX_STUDY_NOTES) {
    nextNotes[cleanKey] = cleanText;
  }
  return {
    ...state,
    studyNotes: nextNotes,
  };
}

export function recordQuizSession(
  state: AccountPerksState,
  correctCount: number,
  totalCount: number
): AccountPerksState {
  if (totalCount <= 0) return state;
  const scorePercent = Math.max(0, Math.min(100, Math.round((correctCount / totalCount) * 100)));
  return {
    ...state,
    quizBestScore: Math.max(state.quizBestScore, scorePercent),
    quizSessionsCompleted: Math.min(10000, state.quizSessionsCompleted + 1),
  };
}

export interface QuizDeckOptions {
  allFunctions?: PbeFunction[];
  moduleFilter?: string;
  laneFilter?: 'all' | PbeLane;
  guestOnly?: boolean;
  searchQuery?: string;
  includeFunctionQuizzes?: boolean;
  variantSeed?: number;
}

const LESSON_PRIMARY_MODULE: Record<number, string> = {
  0: 'PBE_WINDOW',
  1: 'PBE_WINDOW',
  2: 'PBE_DX12',
  3: 'PBE_RECT',
  4: 'PBE_SPRITE',
  5: 'PBE_EVENT',
  6: 'PBE_RECT',
  7: 'PBE_RECT',
  8: 'PBE_AUDIO',
  9: 'PBE_DX12',
  10: 'PBE_DX12',
  11: 'PBE_DX12',
  12: 'PBE_RECT',
  13: 'PBE_DX12',
  14: 'PBE_DX12',
  15: 'PBE_DX12',
  16: 'PBE_WORLD',
  17: 'PBE_PACK',
  18: 'PBE_RECT',
  19: 'PBE_DX12',
  20: 'PBE_COMMON',
};

export function getAllArenaQuestions(
  allFunctions?: PbeFunction[],
  variantSeed = 0
): ArenaQuizQuestion[] {
  const lessonDerived: ArenaQuizQuestion[] = Object.values(LESSON_QUIZZES).map((q) => ({
    id: `lesson-${q.lessonIndex}`,
    category: q.lessonIndex <= 12 ? '2d' : q.lessonIndex <= 16 ? '2.5d' : 'pro-c',
    module: LESSON_PRIMARY_MODULE[q.lessonIndex] ?? 'PBE_DX12',
    guestFree: q.lessonIndex <= 9,
    sourceLabel: `Lezione ${String(q.lessonIndex).padStart(2, '0')}`,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.correctFeedback,
  }));

  const fnQuizzes =
    allFunctions && allFunctions.length > 0
      ? buildAllFunctionQuizzes(allFunctions, variantSeed)
      : [];

  return [...BONUS_PRO_QUIZZES, ...lessonDerived, ...fnQuizzes];
}

export type QuizCategoryFilter = 'all' | '2d' | '2.5d' | 'pro-c' | 'api';

export function buildQuizDeck(
  category: QuizCategoryFilter,
  count: number,
  seed: number,
  options: QuizDeckOptions = {}
): ArenaQuizQuestion[] {
  const {
    allFunctions,
    moduleFilter = 'all',
    laneFilter = 'all',
    guestOnly = false,
    searchQuery = '',
    includeFunctionQuizzes = Boolean(allFunctions && allFunctions.length > 0),
    variantSeed = 0,
  } = options;

  const fullPool = getAllArenaQuestions(
    includeFunctionQuizzes ? allFunctions : undefined,
    variantSeed
  );

  const laneByFnName = new Map<string, PbeLane>();
  if (allFunctions && laneFilter !== 'all') {
    for (const fn of allFunctions) {
      laneByFnName.set(fn.name, fn.lane);
    }
  }

  const qNorm = searchQuery.trim().toLowerCase();

  const pool = fullPool.filter((q) => {
    if (guestOnly && !q.guestFree) return false;
    if (moduleFilter !== 'all' && q.module !== moduleFilter) return false;
    if (laneFilter !== 'all') {
      if (!q.functionName) return false;
      if (laneByFnName.get(q.functionName) !== laneFilter) return false;
    }
    if (category === 'api') {
      if (!q.functionName) return false;
    } else if (category !== 'all' && q.category !== category) {
      return false;
    }
    if (qNorm) {
      const hay = `${q.functionName ?? ''} ${q.module ?? ''} ${q.sourceLabel} ${q.question}`.toLowerCase();
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  if (pool.length === 0) return [];

  // Deterministic Fisher-Yates shuffle using Mulberry32 PRNG
  let s = (seed | 0) || 1;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  // Shuffle the 3 answer options per question using deck seed so the right answer
  // never camps in the same slot across attempts or retries
  return copy
    .slice(0, Math.max(1, Math.min(count, copy.length)))
    .map((q, idx) => shuffleQuestionOptions(q, `deck:${seed}:${idx}:${q.id}`));
}

export interface LevelMasteryItem {
  level: 1 | 2 | 3 | 4;
  label: string;
  completed: number;
  total: number;
  percent: number;
}

export function getMasteryBreakdown(progression: ProgressionState): LevelMasteryItem[] {
  const completedSet = new Set(progression.completedLessons);
  const tiers: Array<{ level: 1 | 2 | 3 | 4; label: string; indices: number[] }> = [
    { level: 1, label: 'Livello 1 · Fondamenta 2D', indices: [0, 1, 2, 3, 4] },
    { level: 2, label: 'Livello 2 · Giochi 2D & Camera', indices: [5, 6, 7, 8, 9, 10, 11, 12] },
    { level: 3, label: 'Livello 3 · 2.5D, Luci & Ombre', indices: [13, 14, 15, 16] },
    { level: 4, label: 'Livello 4 · Batch, MAX & Profiler', indices: [17, 18, 19, 20] },
  ];

  return tiers.map((t) => {
    const done = t.indices.filter((idx) => completedSet.has(idx)).length;
    const total = t.indices.length;
    return {
      level: t.level,
      label: t.label,
      completed: done,
      total,
      percent: Math.round((done / total) * 100),
    };
  });
}

export function loadLocalAccountPerks(uid: string): AccountPerksState {
  if (typeof window === 'undefined' || !uid) return { ...EMPTY_ACCOUNT_PERKS, bookmarkedApis: [], studyNotes: {} };
  try {
    const raw = window.localStorage.getItem(`pbe_account_perks_v1_${uid}`);
    if (!raw) return { ...EMPTY_ACCOUNT_PERKS, bookmarkedApis: [], studyNotes: {} };
    return normalizeAccountPerks(JSON.parse(raw));
  } catch {
    return { ...EMPTY_ACCOUNT_PERKS, bookmarkedApis: [], studyNotes: {} };
  }
}

export function saveLocalAccountPerks(uid: string, state: AccountPerksState): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `pbe_account_perks_v1_${uid}`,
      JSON.stringify(normalizeAccountPerks(state))
    );
  } catch {
    // Ignore storage quota errors
  }
}
