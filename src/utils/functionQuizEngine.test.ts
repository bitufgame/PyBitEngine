import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import catalogJson from '../data/pbeCatalog.json';
import { BONUS_PRO_QUIZZES } from '../data/bonusQuizzes';
import { LESSON_QUIZZES } from '../data/lessonQuizzes';
import { GLOSSARY_TERMS, filterGlossaryTerms, getGlossaryCounts } from '../data/glossaryData';
import type { PbeCatalog } from '../types/catalog';
import {
  buildAllFunctionQuizzes,
  buildFunctionQuiz,
  isFunctionQuizFreeForGuest,
  shuffleQuestionOptions,
} from './functionQuizEngine';

const catalog = catalogJson as unknown as PbeCatalog;

describe('Per-function Quiz Engine, Dynamic Answer Shuffling & Tiered Technical Glossary', () => {
  it('generates a valid, hard, 3-option quiz for ALL 1,280 functions in pbeCatalog.json', () => {
    const allFnQuizzes = buildAllFunctionQuizzes(catalog.functions, 0);
    assert.equal(allFnQuizzes.length, 1280);

    const dist = [0, 0, 0];
    const seenIds = new Set<string>();
    for (const q of allFnQuizzes) {
      assert.ok(!seenIds.has(q.id), `Duplicate quiz id: ${q.id}`);
      seenIds.add(q.id);
      assert.equal(q.options.length, 3);
      assert.ok(q.correctIndex === 0 || q.correctIndex === 1 || q.correctIndex === 2);
      assert.ok(q.question.trim().length > 15, `Too short question for ${q.id}`);
      assert.ok(q.explanation.trim().length > 20, `Too short explanation for ${q.id}`);
      // All 3 options must be distinct and non-empty
      const trimmedOpts = q.options.map((o) => o.trim());
      assert.ok(trimmedOpts.every((o) => o.length > 5), `Empty/tiny option in ${q.id}`);
      assert.equal(new Set(trimmedOpts).size, 3, `Duplicate option strings in ${q.id}: ${JSON.stringify(trimmedOpts)}`);
      dist[q.correctIndex]++;
    }

    // Balanced distribution across A/B/C (each between 25% and 42%)
    for (let i = 0; i < 3; i++) {
      const ratio = dist[i] / allFnQuizzes.length;
      assert.ok(
        ratio >= 0.25 && ratio <= 0.42,
        `Unbalanced correctIndex[${i}] across 1,280 function quizzes: ${dist} (${(ratio * 100).toFixed(1)}%)`
      );
    }
  });

  it('cycles multiple technical angles per function via variant parameter', () => {
    const fWindow = catalog.functions.find((f) => f.name === 'FWindow');
    const fBloom = catalog.functions.find((f) => f.name === 'FDx12SetBloom');
    assert.ok(fWindow && fBloom);

    const variantsWindow = new Set(
      [0, 1, 2, 3].map((v) => buildFunctionQuiz(fWindow, catalog.functions, v).question)
    );
    const variantsBloom = new Set(
      [0, 1, 2, 3].map((v) => buildFunctionQuiz(fBloom, catalog.functions, v).question)
    );
    assert.ok(variantsWindow.size >= 3, 'FWindow should produce at least 3 distinct technical question angles');
    assert.ok(variantsBloom.size >= 3, 'FDx12SetBloom should produce at least 3 distinct technical question angles');
  });

  it('varies correctIndex across seeds when using shuffleQuestionOptions and keeps balanced base quizzes', () => {
    const sample = BONUS_PRO_QUIZZES[0];
    const seenIndices = new Set<number>();
    const expectedCorrectText = sample.options[sample.correctIndex];
    for (let seed = 0; seed < 12; seed++) {
      const shuffled = shuffleQuestionOptions(sample, seed);
      assert.equal(shuffled.options[shuffled.correctIndex], expectedCorrectText);
      seenIndices.add(shuffled.correctIndex);
    }
    assert.equal(seenIndices.size, 3, 'shuffleQuestionOptions must place correct answer in all 3 slots across seeds');

    // Lesson quizzes balanced across 0, 1, 2
    const lessonDist = [0, 0, 0];
    for (const q of Object.values(LESSON_QUIZZES)) {
      lessonDist[q.correctIndex]++;
    }
    assert.ok(lessonDist[0] >= 5 && lessonDist[1] >= 5 && lessonDist[2] >= 5, `Lesson quiz dist unbalanced: ${lessonDist}`);
  });

  it('enforces progressive guest access on starter PBE_WINDOW / PBE_RECT NORMAL non-batch APIs only', () => {
    const fWindow = catalog.functions.find((f) => f.name === 'FWindow')!;
    const fRect = catalog.functions.find((f) => f.name === 'FRect')!;
    const fRectBatch = catalog.functions.find((f) => f.name === 'FRectBatch')!;
    const rectMax = catalog.functions.find((f) => f.name === 'Rect')!;
    const fBloom = catalog.functions.find((f) => f.name === 'FDx12SetBloom')!;
    const fPack = catalog.functions.find((f) => f.module === 'PBE_PACK')!;

    assert.equal(isFunctionQuizFreeForGuest(fWindow), true);
    assert.equal(isFunctionQuizFreeForGuest(fRect), true);
    assert.equal(isFunctionQuizFreeForGuest(fRectBatch), false);
    assert.equal(isFunctionQuizFreeForGuest(rectMax), false);
    assert.equal(isFunctionQuizFreeForGuest(fBloom), false);
    assert.equal(isFunctionQuizFreeForGuest(fPack), false);
  });

  it('provides a complete zero-assumptions technical glossary (>=65 terms) including Render and tiered guest/account access', () => {
    assert.ok(GLOSSARY_TERMS.length >= 65, `Expected >= 65 glossary terms, got ${GLOSSARY_TERMS.length}`);
    const ids = new Set(GLOSSARY_TERMS.map((t) => t.id));
    assert.equal(ids.size, GLOSSARY_TERMS.length, 'Glossary term IDs must be unique');

    const renderTerm = GLOSSARY_TERMS.find((t) => t.id === 'render-rendering');
    assert.ok(renderTerm, 'Glossary must explicitly explain Render / Rendering');
    assert.equal(renderTerm.access, 'base', 'Render / Rendering must be freely readable without login');

    const counts = getGlossaryCounts();
    assert.equal(counts.total, GLOSSARY_TERMS.length);
    assert.ok(counts.base >= 20, `Expected >= 20 base glossary terms, got ${counts.base}`);
    assert.ok(counts.account >= 40, `Expected >= 40 account glossary terms, got ${counts.account}`);
    assert.equal(counts.base + counts.account, counts.total);

    const baseOnly = filterGlossaryTerms('', 'all', 'base');
    const accountOnly = filterGlossaryTerms('', 'all', 'account');
    assert.equal(baseOnly.length, counts.base);
    assert.equal(accountOnly.length, counts.account);
  });

  it('contains zero user-facing "PyBitEngine Plus" strings across all React UI components', () => {
    const componentsDir = path.resolve(process.cwd(), 'src/components');
    const files = fs.readdirSync(componentsDir).filter((f) => f.endsWith('.tsx'));
    for (const file of files) {
      const raw = fs.readFileSync(path.join(componentsDir, file), 'utf-8');
      // Strip block comments before checking UI text
      const noComments = raw.replace(/\/\*[\s\S]*?\*\//g, '');
      assert.equal(
        /PyBitEngine\s+Plus/i.test(noComments),
        false,
        `Found forbidden "PyBitEngine Plus" UI branding in src/components/${file}`
      );
    }
  });
});
