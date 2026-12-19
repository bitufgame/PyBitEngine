import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import catalogRaw from '../data/pbeCatalog.json';
import { PbeCatalog } from '../types/catalog';
import { GAME_PROJECTS } from '../data/gameProjectsData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { ROADMAP_STAGES } from '../data/roadmapData';
import { GOAL_WORKFLOWS } from '../data/workflowsData';
import {
  EMPTY_PROGRESSION,
  areProgressionsEqual,
  exportProgressionJson,
  getEarnedLevel,
  getFunctionLockStatus,
  getGameLockStatus,
  getGuideChapterLockStatus,
  getLessonLockStatus,
  getOverallProgressMetrics,
  getRoadmapStageLockStatus,
  getUnlockedLevel,
  getWorkflowLockStatus,
  importProgressionJson,
  isFunctionUnlocked,
  isGameUnlocked,
  isGuideChapterUnlocked,
  isLessonUnlocked,
  isRoadmapStageUnlocked,
  markGameCompleted,
  markLessonCompleted,
  mergeProgression,
  normalizeProgression,
  setUnlockAll,
  toggleUnlockAll,
} from './progressionUnlock';

const CATALOG = catalogRaw as PbeCatalog;

describe('Progression Unlock & Modalità Libera (unlockAll)', () => {
  it('starts locked in guided mode with Lesson 00 and Glossary open', () => {
    assert.equal(EMPTY_PROGRESSION.unlockAll, false);
    assert.equal(isLessonUnlocked(EMPTY_PROGRESSION, 0), true);
    assert.equal(isLessonUnlocked(EMPTY_PROGRESSION, 1), false);
    assert.equal(isLessonUnlocked(EMPTY_PROGRESSION, 20), false);
    assert.equal(isGameUnlocked(EMPTY_PROGRESSION, 'game-easy-stars'), false);
    assert.equal(isGuideChapterUnlocked(EMPTY_PROGRESSION, 'glossary'), true);
    assert.equal(isGuideChapterUnlocked(EMPTY_PROGRESSION, 'effects'), false);
    assert.equal(getUnlockedLevel(EMPTY_PROGRESSION), 0);
  });

  it('unlocks every lesson, game, guide chapter, roadmap stage, workflow, and API function when unlockAll is true without altering earned progress', () => {
    const partial = markLessonCompleted(EMPTY_PROGRESSION, 0);
    const unlocked = setUnlockAll(partial, true);

    // Earned milestones stay untouched
    assert.deepEqual(unlocked.completedLessons, [0]);
    assert.deepEqual(unlocked.completedGames, []);
    assert.equal(getEarnedLevel(unlocked), 0);
    assert.equal(getUnlockedLevel(unlocked), 4);

    // Every tutorial lesson unlocks
    for (let i = 0; i < TUTORIAL_LESSONS.length; i++) {
      assert.equal(isLessonUnlocked(unlocked, i), true);
      assert.equal(getLessonLockStatus(unlocked, i).unlocked, true);
    }

    // Every progressive game unlocks
    for (const game of GAME_PROJECTS) {
      assert.equal(isGameUnlocked(unlocked, game), true);
      assert.equal(getGameLockStatus(unlocked, game).unlocked, true);
    }

    // Every guide chapter unlocks
    for (const ch of ['glossary', 'games', 'workflows', 'proportions', 'gamedev', 'limits', 'effects'] as const) {
      assert.equal(isGuideChapterUnlocked(unlocked, ch), true);
      assert.equal(getGuideChapterLockStatus(unlocked, ch).unlocked, true);
    }

    // Every roadmap stage unlocks
    for (const stage of ROADMAP_STAGES) {
      assert.equal(isRoadmapStageUnlocked(unlocked, stage), true);
      assert.equal(getRoadmapStageLockStatus(unlocked, stage).unlocked, true);
    }

    // Every workflow unlocks
    for (const wf of GOAL_WORKFLOWS) {
      assert.equal(getWorkflowLockStatus(unlocked, wf).unlocked, true);
    }

    // Every API function unlocks (including Level 4 DX12 / Batch APIs)
    const sampleLastFn = CATALOG.functions[CATALOG.functions.length - 1];
    assert.equal(isFunctionUnlocked(unlocked, sampleLastFn), true);
    assert.equal(getFunctionLockStatus(unlocked, sampleLastFn).unlocked, true);
  });

  it('cleanly restores guided locks and earned milestones when toggling unlockAll back OFF', () => {
    let state = markLessonCompleted(EMPTY_PROGRESSION, 0);
    state = markLessonCompleted(state, 1);
    const freeMode = toggleUnlockAll(state);
    assert.equal(freeMode.unlockAll, true);
    assert.equal(isLessonUnlocked(freeMode, 18), true);

    const guidedAgain = toggleUnlockAll(freeMode);
    assert.equal(guidedAgain.unlockAll, false);
    assert.deepEqual(guidedAgain.completedLessons, [0, 1]);
    assert.equal(isLessonUnlocked(guidedAgain, 2), true);
    assert.equal(isLessonUnlocked(guidedAgain, 18), false);
    assert.equal(getUnlockedLevel(guidedAgain), 1);
  });

  it('merges local and remote progressions losslessly via set union', () => {
    const local = {
      completedLessons: [0, 1, 2],
      completedGames: ['game-easy-stars' as const],
      unlockAll: false,
    };
    const remote = {
      completedLessons: [0, 3, 4],
      completedGames: ['game-medium-labyrinth' as const],
      unlockAll: true,
    };
    const merged = mergeProgression(local, remote);
    assert.deepEqual(merged.completedLessons, [0, 1, 2, 3, 4]);
    assert.deepEqual(merged.completedGames, ['game-easy-stars', 'game-medium-labyrinth']);
    assert.equal(merged.unlockAll, true);
    assert.equal(areProgressionsEqual(merged, mergeProgression(remote, local)), true);
  });

  it('normalizes legacy localStorage payloads missing unlockAll and filters invalid entries', () => {
    const normalized = normalizeProgression({
      completedLessons: [2, 0, -5, 999, 'bad', 2],
      completedGames: ['game-hard-shadows', 'fake-game', 'game-easy-stars'],
    });
    assert.deepEqual(normalized, {
      completedLessons: [0, 2],
      completedGames: ['game-easy-stars', 'game-hard-shadows'],
      unlockAll: false,
    });
  });

  it('exports and imports valid JSON backups and rejects corrupted payloads gracefully', () => {
    let state = markLessonCompleted(EMPTY_PROGRESSION, 0);
    state = markLessonCompleted(state, 5);
    state = markGameCompleted(state, 'game-easy-stars');
    state = setUnlockAll(state, true);

    const json = exportProgressionJson(state);
    const res = importProgressionJson(json);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(areProgressionsEqual(res.state, state), true);
    }

    assert.equal(importProgressionJson('').ok, false);
    assert.equal(importProgressionJson('{invalid json').ok, false);
    assert.equal(importProgressionJson('{"unrelated": 123}').ok, false);
  });

  it('reports accurate overall metrics with Modalità Libera label', () => {
    const state = setUnlockAll(markLessonCompleted(EMPTY_PROGRESSION, 0), true);
    const metrics = getOverallProgressMetrics(state);
    assert.equal(metrics.completedLessonsCount, 1);
    assert.equal(metrics.unlockAll, true);
    assert.equal(metrics.earnedLevel, 0);
    assert.equal(metrics.unlockedLevel, 4);
    assert.match(metrics.rankLabel, /Modalità Libera/);
  });
});
