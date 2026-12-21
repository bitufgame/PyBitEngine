import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import catalogJson from './pbeCatalog.json';
import {
  PLUS_BONUS_GAMES,
  PLUS_GRAPHICS_TRICKS,
  PLUS_SIMPLIFIED_GUIDES,
} from './plusContentData';
import type { PbeCatalog } from '../types/catalog';

const catalog = catalogJson as unknown as PbeCatalog;
const catalogNames = new Set(catalog.functions.map((f) => f.name));

describe('PyBitEngine Plus content integrity (Bonus Games, Tricks, Simplified Guides)', () => {
  it('ships 3 complete standalone Bonus Games with steps, learning goals, and valid APIs', () => {
    assert.equal(PLUS_BONUS_GAMES.length, 3);
    const ids = new Set(PLUS_BONUS_GAMES.map((g) => g.id));
    assert.equal(ids.size, 3);

    for (const game of PLUS_BONUS_GAMES) {
      assert.ok(game.whatYouLearn.length >= 3, `${game.id} must list learning points`);
      assert.equal(game.steps.length, 4, `${game.id} must have 4 structured steps`);
      assert.ok(game.completeCode.includes('FDx12Free(dx)'), `${game.id} must free DX12 context`);
      assert.ok(game.completeCode.includes('FDx12Alive()'), `${game.id} must run controlled DX12 loop`);
      for (const api of game.relatedApis) {
        assert.ok(catalogNames.has(api), `${game.id} references unknown API ${api}`);
      }
    }
  });

  it('ships 6 concrete Graphics & Fast-Dev Tricks covering all 3 categories with valid APIs', () => {
    assert.equal(PLUS_GRAPHICS_TRICKS.length, 6);
    const categories = new Set(PLUS_GRAPHICS_TRICKS.map((t) => t.category));
    assert.deepEqual([...categories].sort(), ['game-feel', 'grafica', 'velocita']);

    for (const trick of PLUS_GRAPHICS_TRICKS) {
      assert.ok(trick.checklist.length >= 3, `${trick.id} must have >=3 checklist items`);
      assert.ok(trick.code.includes('from PyBitEngine import'), `${trick.id} must import from PyBitEngine`);
      for (const api of trick.relatedApis) {
        assert.ok(catalogNames.has(api), `${trick.id} references unknown API ${api}`);
      }
    }
  });

  it('ships 5 Simplified Deep-Dive Guides with distinct diagrams, tables, and valid APIs', () => {
    assert.equal(PLUS_SIMPLIFIED_GUIDES.length, 5);
    const diagrams = new Set(PLUS_SIMPLIFIED_GUIDES.map((g) => g.diagramKind));
    assert.equal(diagrams.size, 5, 'Each simplified guide must have a distinct visual diagram');

    for (const guide of PLUS_SIMPLIFIED_GUIDES) {
      assert.ok(guide.rows.length >= 3, `${guide.id} must have a comparison table with >=3 rows`);
      assert.ok(guide.plainAnalogy.length > 40, `${guide.id} must have a plain-language analogy`);
      assert.ok(guide.commonMistake.length > 30, `${guide.id} must document a common mistake`);
      for (const api of guide.relatedApis) {
        assert.ok(catalogNames.has(api), `${guide.id} references unknown API ${api}`);
      }
    }
  });
});
