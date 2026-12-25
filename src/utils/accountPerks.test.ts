import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_ACCOUNT_PERKS,
  MAX_BOOKMARKED_APIS,
  MAX_STUDY_NOTE_LENGTH,
  buildQuizDeck,
  getAllArenaQuestions,
  getMasteryBreakdown,
  mergeAccountPerks,
  normalizeAccountPerks,
  recordQuizSession,
  toggleApiBookmark,
  updateStudyNote,
} from './accountPerks.ts';
import { BONUS_PRO_QUIZZES } from '../data/bonusQuizzes.ts';
import catalogJson from '../data/pbeCatalog.json';
import type { PbeCatalog } from '../types/catalog';

const catalog = catalogJson as unknown as PbeCatalog;

describe('Account-only learning perks (Palestra Quiz, Bookmarks, Study Notes, Mastery)', () => {
  it('provides 66 C-verified Pro quizzes, 21 lesson quizzes (87 base), and 1,891 per-function quizzes (1,978 total) with balanced correctIndex', () => {
    assert.equal(BONUS_PRO_QUIZZES.length, 66);
    assert.equal(getAllArenaQuestions().length, 87);
    assert.equal(getAllArenaQuestions(catalog.functions).length, 1978);

    const dist = [0, 0, 0];
    for (const q of BONUS_PRO_QUIZZES) {
      assert.equal(q.options.length, 3);
      assert.ok(q.explanation.length > 20);
      dist[q.correctIndex]++;
    }
    assert.ok(dist[0] >= 18 && dist[1] >= 18 && dist[2] >= 18, `Unbalanced bonus quiz answers: ${dist}`);
  });

  it('builds deterministic filtered quiz decks without duplicates across categories, modules, guest slice, and search', () => {
    const proDeck = buildQuizDeck('pro-c', 5, 42);
    assert.equal(proDeck.length, 5);
    assert.ok(proDeck.every((q) => q.category === 'pro-c'));
    assert.equal(new Set(proDeck.map((q) => q.id)).size, 5);

    const sameDeck = buildQuizDeck('pro-c', 5, 42);
    assert.deepEqual(
      proDeck.map((q) => q.id),
      sameDeck.map((q) => q.id)
    );

    const dx12Deck = buildQuizDeck('api', 10, 7, {
      allFunctions: catalog.functions,
      moduleFilter: 'PBE_DX12',
    });
    assert.equal(dx12Deck.length, 10);
    assert.ok(dx12Deck.every((q) => q.module === 'PBE_DX12' && q.id.startsWith('fn-')));

    const guestDeck = buildQuizDeck('all', 5, 9, {
      allFunctions: catalog.functions,
      guestOnly: true,
    });
    assert.equal(guestDeck.length, 5);
    assert.ok(guestDeck.every((q) => q.guestFree === true));

    const searchDeck = buildQuizDeck('all', 5, 11, {
      allFunctions: catalog.functions,
      searchQuery: 'FDx12SetBloom',
    });
    assert.ok(searchDeck.length >= 1);
    assert.ok(searchDeck.some((q) => q.functionName === 'FDx12SetBloom'));
  });

  it('toggles API bookmarks cleanly, enforces cap and valid identifier pattern', () => {
    let state = toggleApiBookmark(EMPTY_ACCOUNT_PERKS, 'FDx12SetBloom');
    state = toggleApiBookmark(state, 'FRectBatch');
    assert.deepEqual(state.bookmarkedApis, ['FRectBatch', 'FDx12SetBloom']);

    // Toggle off
    state = toggleApiBookmark(state, 'FDx12SetBloom');
    assert.deepEqual(state.bookmarkedApis, ['FRectBatch']);

    // Rejects invalid name
    const unchanged = toggleApiBookmark(state, 'not valid!!');
    assert.deepEqual(unchanged.bookmarkedApis, ['FRectBatch']);

    // Respects max bookmark limit
    let full = EMPTY_ACCOUNT_PERKS;
    for (let i = 0; i < MAX_BOOKMARKED_APIS + 5; i++) {
      full = toggleApiBookmark(full, `FApi_${i}`);
    }
    assert.equal(full.bookmarkedApis.length, MAX_BOOKMARKED_APIS);
  });

  it('saves, trims, truncates, and deletes personal study notes safely', () => {
    const longText = 'a'.repeat(MAX_STUDY_NOTE_LENGTH + 80);
    let state = updateStudyNote(EMPTY_ACCOUNT_PERKS, 'api:FRect', longText);
    assert.equal(state.studyNotes['api:FRect']?.length, MAX_STUDY_NOTE_LENGTH);

    // Clearing removes the key
    state = updateStudyNote(state, 'api:FRect', '   ');
    assert.equal('api:FRect' in state.studyNotes, false);
  });

  it('tracks quiz session count, high score, and merges local + cloud state losslessly', () => {
    let local = recordQuizSession(EMPTY_ACCOUNT_PERKS, 4, 5);
    assert.equal(local.quizBestScore, 80);
    assert.equal(local.quizSessionsCompleted, 1);

    local = toggleApiBookmark(local, 'FRect');
    const remote = normalizeAccountPerks({
      bookmarkedApis: ['FDx12SpotLight', 'FRect'],
      quizBestScore: 100,
      quizSessionsCompleted: 3,
      studyNotes: { 'lesson:0': 'Ricorda gli ID univoci' },
    });

    const merged = mergeAccountPerks(local, remote);
    assert.deepEqual(merged.bookmarkedApis, ['FDx12SpotLight', 'FRect']);
    assert.equal(merged.quizBestScore, 100);
    assert.equal(merged.quizSessionsCompleted, 3);
    assert.equal(merged.studyNotes['lesson:0'], 'Ricorda gli ID univoci');
  });

  it('computes accurate 4-level mastery breakdown', () => {
    const breakdown = getMasteryBreakdown({
      completedLessons: [0, 1, 2, 3, 4, 13],
      completedGames: [],
      unlockAll: false,
    });
    assert.equal(breakdown.length, 4);
    assert.equal(breakdown[0].percent, 100);
    assert.equal(breakdown[1].percent, 0);
    assert.equal(breakdown[2].percent, 25);
    assert.equal(breakdown[3].percent, 0);
  });
});
