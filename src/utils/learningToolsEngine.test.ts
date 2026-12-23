import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../data/pbeCatalog.json';
import type { PbeCatalog, PbeLane } from '../types/catalog';
import {
  API_DECISION_COMPARISONS,
  CURATED_FLASHCARDS,
  buildCustomApiComparison,
  buildFamilyDecisionComparisons,
  buildFlashcardDeck,
  computeFlashcardStats,
  findCounterpartApis,
} from './learningToolsEngine';

const typedCatalog = catalog as unknown as PbeCatalog;
const catalogFunctionNames = new Set(typedCatalog.functions.map((f) => f.name));

describe('learningToolsEngine (full 1,420-API coverage)', () => {
  it('verifies every curated flashcard references a real PyBitEngine catalog API', () => {
    assert.ok(CURATED_FLASHCARDS.length >= 10);
    for (const card of CURATED_FLASHCARDS) {
      assert.ok(
        catalogFunctionNames.has(card.apiName),
        `Curated flashcard "${card.id}" references unknown API "${card.apiName}"`
      );
      assert.ok(card.prompt.trim().length > 15);
      assert.ok(card.answerSummary.trim().length > 20);
      assert.ok(card.miniCode.trim().length > 5);
    }
  });

  it('covers 100% of ALL 1,420 catalog APIs across all 4 lanes in Flashcards all-catalog mode', () => {
    const fullDeck = buildFlashcardDeck(typedCatalog.functions, {
      mode: 'all-catalog',
      module: 'all',
      lane: 'all',
      level: 'all',
    });

    const catalogCards = fullDeck.filter((c) => !c.curated);
    assert.equal(
      catalogCards.length,
      typedCatalog.functions.length,
      `Expected ${typedCatalog.functions.length} catalog flashcards, got ${catalogCards.length}`
    );

    const coveredNames = new Set(catalogCards.map((c) => c.apiName));
    assert.equal(coveredNames.size, typedCatalog.functions.length);

    // Every lane must be filterable and non-empty
    const lanes: PbeLane[] = ['normal', 'normal-batch', 'max', 'max-batch'];
    for (const lane of lanes) {
      const filtered = buildFlashcardDeck(typedCatalog.functions, {
        mode: 'all-catalog',
        module: 'all',
        lane,
        level: 'all',
      });
      assert.ok(filtered.length > 0, `Expected flashcards for lane "${lane}"`);
      assert.ok(filtered.every((c) => c.lane === lane));
    }

    // Search works for MAX & BATCH APIs too
    const maxHit = buildFlashcardDeck(typedCatalog.functions, {
      mode: 'all-catalog',
      module: 'all',
      lane: 'max-batch',
      level: 'all',
      search: 'RectBatchRangeXYFast',
    });
    assert.equal(maxHit.length, 1);
    assert.equal(maxHit[0].apiName, 'RectBatchRangeXYFast');
  });

  it('computes flashcard mastery statistics accurately', () => {
    const cards = CURATED_FLASHCARDS.slice(0, 4);
    const stats = computeFlashcardStats(cards, {
      [cards[0].id]: 'known',
      [cards[1].id]: 'known',
      [cards[2].id]: 'review',
    });

    assert.equal(stats.total, 4);
    assert.equal(stats.known, 2);
    assert.equal(stats.review, 1);
    assert.equal(stats.unseen, 1);
    assert.equal(stats.pctKnown, 50);
  });

  it('covers 100% of ALL 1,420 catalog APIs in Family Decision Comparisons with 0 omissions', () => {
    const families = buildFamilyDecisionComparisons(typedCatalog.functions);
    assert.ok(families.length >= 60, `Expected >= 60 module/group families, got ${families.length}`);

    const coveredApis = new Set<string>();
    for (const fam of families) {
      assert.ok(fam.options.length >= 1, `Family "${fam.id}" must have at least 1 option`);
      assert.ok(fam.relatedApis.length >= 1, `Family "${fam.id}" must list related APIs`);
      for (const api of fam.relatedApis) {
        assert.ok(catalogFunctionNames.has(api), `Unknown API "${api}" in family "${fam.id}"`);
        coveredApis.add(api);
      }
    }

    assert.equal(
      coveredApis.size,
      typedCatalog.functions.length,
      `Expected 100% API Comparator coverage (${typedCatalog.functions.length}), got ${coveredApis.size}`
    );
  });

  it('pairs NORMAL <-> MAX counterparts and builds valid custom side-by-side comparisons for any API', () => {
    const fRect = typedCatalog.functions.find((f) => f.name === 'FRect')!;
    const counterparts = findCounterpartApis(fRect, typedCatalog.functions);
    assert.ok(counterparts.some((f) => f.name === 'FRect'));
    assert.ok(counterparts.some((f) => f.name === 'Rect'));

    const custom = buildCustomApiComparison(counterparts);
    assert.equal(custom.options.length, counterparts.length);
    assert.ok(custom.title.includes('FRect'));
    assert.ok(custom.title.includes('Rect'));

    // Also verify all 9 curated comparisons still reference only real catalog APIs
    for (const comp of API_DECISION_COMPARISONS) {
      assert.ok(comp.options.length >= 2);
      for (const api of comp.relatedApis) {
        assert.ok(catalogFunctionNames.has(api), `Unknown API "${api}" in curated "${comp.id}"`);
      }
    }
  });
});
