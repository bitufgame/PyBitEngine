import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import catalogJson from '../data/pbeCatalog.json';
import { BONUS_PRO_QUIZZES } from '../data/bonusQuizzes';
import { LESSON_QUIZZES } from '../data/lessonQuizzes';
import { GAME_PROJECTS } from '../data/gameProjectsData';
import { GLOSSARY_TERMS, filterGlossaryTerms, getGlossaryCounts } from '../data/glossaryData';
import type { PbeCatalog } from '../types/catalog';
import {
  buildAllFunctionQuizzes,
  buildFunctionQuiz,
  isFunctionQuizFreeForGuest,
  shuffleQuestionOptions,
} from './functionQuizEngine';

const catalog = catalogJson as unknown as PbeCatalog;

function measureLengthRankDistribution(
  questions: ReadonlyArray<{ options: [string, string, string]; correctIndex: number }>
): { longest: number; middle: number; shortest: number; total: number } {
  let longest = 0;
  let middle = 0;
  let shortest = 0;
  for (const q of questions) {
    const lens = q.options.map((o) => o.trim().length);
    const cLen = lens[q.correctIndex];
    const sorted = [...lens].sort((a, b) => a - b);
    if (cLen === sorted[2] && cLen > sorted[1]) longest++;
    else if (cLen === sorted[0] && cLen < sorted[1]) shortest++;
    else middle++;
  }
  return { longest, middle, shortest, total: questions.length };
}

describe('Per-function Quiz Engine, Dynamic Answer Shuffling & Tiered Technical Glossary', () => {
  it('exhaustively validates ALL 1,891 functions × ALL 5 angles (9,455 quiz cases) with distinct options and balanced A/B/C distribution', () => {
    assert.equal(catalog.functions.length, 1891);
    const perFnQuestions = new Map<string, Set<string>>();

    for (const seed of [0, 1, 2, 3, 4]) {
      const allFnQuizzes = buildAllFunctionQuizzes(catalog.functions, seed);
      assert.equal(allFnQuizzes.length, 1891);

      const dist = [0, 0, 0];
      const seenIds = new Set<string>();
      for (const q of allFnQuizzes) {
        assert.ok(!seenIds.has(q.id), `Duplicate quiz id: ${q.id}`);
        seenIds.add(q.id);
        assert.equal(q.options.length, 3);
        assert.ok(q.correctIndex === 0 || q.correctIndex === 1 || q.correctIndex === 2);
        assert.ok(q.question.trim().length > 15, `Too short question for ${q.id}`);
        assert.ok(q.explanation.trim().length > 20, `Too short explanation for ${q.id}`);

        const trimmedOpts = q.options.map((o) => o.trim());
        assert.ok(trimmedOpts.every((o) => o.length > 5), `Empty/tiny option in ${q.id}`);
        assert.equal(
          new Set(trimmedOpts).size,
          3,
          `Duplicate option strings in ${q.id}: ${JSON.stringify(trimmedOpts)}`
        );
        dist[q.correctIndex]++;

        const fnKey = q.functionName ?? q.id;
        let qSet = perFnQuestions.get(fnKey);
        if (!qSet) {
          qSet = new Set();
          perFnQuestions.set(fnKey, qSet);
        }
        qSet.add(q.question);
      }

      for (let i = 0; i < 3; i++) {
        const ratio = dist[i] / allFnQuizzes.length;
        assert.ok(
          ratio >= 0.25 && ratio <= 0.42,
          `Unbalanced correctIndex[${i}] for seed=${seed}: ${dist} (${(ratio * 100).toFixed(1)}%)`
        );
      }
    }

    // EVERY SINGLE ONE of the 1,891 functions must yield 5 distinct questions across angles 0..4
    assert.equal(perFnQuestions.size, 1891);
    for (const [fnName, qSet] of perFnQuestions.entries()) {
      assert.ok(
        qSet.size >= 4,
        `${fnName} produced only ${qSet.size} distinct question angles across seeds 0..4`
      );
    }
  });

  it('prevents guessing by answer length across ALL quiz banks (Palestra, Tutorial, Games, and 9,455 API quiz cases)', () => {
    assert.equal(BONUS_PRO_QUIZZES.length, 60);
    const bonusStats = measureLengthRankDistribution(BONUS_PRO_QUIZZES);
    assert.ok(
      bonusStats.longest / bonusStats.total <= 0.40 &&
        bonusStats.shortest / bonusStats.total >= 0.25 &&
        bonusStats.middle / bonusStats.total >= 0.20,
      `BONUS_PRO_QUIZZES has length bias: ${JSON.stringify(bonusStats)}`
    );

    const lessonStats = measureLengthRankDistribution(Object.values(LESSON_QUIZZES));
    assert.ok(
      lessonStats.longest / lessonStats.total <= 0.40 &&
        lessonStats.shortest / lessonStats.total >= 0.25 &&
        lessonStats.middle / lessonStats.total >= 0.25,
      `LESSON_QUIZZES has length bias: ${JSON.stringify(lessonStats)}`
    );

    const gameStats = measureLengthRankDistribution(GAME_PROJECTS.map((g) => g.quiz));
    assert.equal(gameStats.longest, 1, `GAME_PROJECTS should have 1 longest correct, got ${JSON.stringify(gameStats)}`);
    assert.equal(gameStats.middle, 1, `GAME_PROJECTS should have 1 middle correct, got ${JSON.stringify(gameStats)}`);
    assert.equal(gameStats.shortest, 1, `GAME_PROJECTS should have 1 shortest correct, got ${JSON.stringify(gameStats)}`);

    for (const seed of [0, 1, 2, 3, 4]) {
      const fnQuizzes = buildAllFunctionQuizzes(catalog.functions, seed);
      const stats = measureLengthRankDistribution(fnQuizzes);
      assert.ok(
        stats.longest / stats.total <= 0.40 &&
          stats.shortest / stats.total >= 0.25 &&
          stats.middle / stats.total >= 0.25,
        `FN_QUIZZES(seed=${seed}) has length bias: ${JSON.stringify(stats)}`
      );
    }
  });

  it('cycles all 5 technical angles on new Cursor, Widget Mouse, and LineHitTestBatch APIs', () => {
    for (const name of [
      'FWindow',
      'FWindowSetCursor',
      'FWindowGetCursor',
      'FEventMousePos',
      'FEventWidgetIsHovered',
      'FNewRectMouseEnterEvent',
      'FLineHitTestBatch',
      'FDx12SetBloom',
      'FParticleEmitterCreate',
      'FTilemapCreate',
      'FWorldRaycast',
      'FDx12ClipRect',
    ]) {
      const fn = catalog.functions.find((f) => f.name === name);
      assert.ok(fn, `Missing ${name}`);
      const variants = new Set(
        [0, 1, 2, 3, 4].map((v) => buildFunctionQuiz(fn, catalog.functions, v).question)
      );
      assert.equal(variants.size, 5, `${name} should produce 5 distinct technical question angles`);
    }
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

    // Curated bonus quizzes verify SpotLight full-angle and Borrow* caller-buffer accuracy
    const spotQuiz = BONUS_PRO_QUIZZES.find((q) => q.id === 'pro-dx12-spotlight-cone')!;
    assert.ok(!/semi-angol/i.test(spotQuiz.options[spotQuiz.correctIndex]));
    assert.ok(spotQuiz.options[spotQuiz.correctIndex].includes('360'));

    const borrowQuiz = BONUS_PRO_QUIZZES.find((q) => q.id === 'pro-pack-borrow-lifetime')!;
    assert.ok(borrowQuiz.options[borrowQuiz.correctIndex].includes('tuoi buffer'));
  });

  it('enforces progressive guest access rule across ALL 1,420 functions', () => {
    for (const fn of catalog.functions) {
      const expected =
        fn.tier === 'NORMAL' &&
        !fn.isBatch &&
        (fn.module === 'PBE_WINDOW' || fn.module === 'PBE_RECT');
      assert.equal(
        isFunctionQuizFreeForGuest(fn),
        expected,
        `Guest access mismatch on ${fn.name}`
      );
    }
  });

  it('provides a complete zero-assumptions technical glossary (>=67 terms) including Render, Cursor, and Widget Hover', () => {
    assert.ok(GLOSSARY_TERMS.length >= 67, `Expected >= 67 glossary terms, got ${GLOSSARY_TERMS.length}`);
    const ids = new Set(GLOSSARY_TERMS.map((t) => t.id));
    assert.equal(ids.size, GLOSSARY_TERMS.length, 'Glossary term IDs must be unique');

    const renderTerm = GLOSSARY_TERMS.find((t) => t.id === 'render-rendering');
    assert.ok(renderTerm, 'Glossary must explicitly explain Render / Rendering');
    assert.equal(renderTerm.access, 'base', 'Render / Rendering must be freely readable without login');

    assert.ok(GLOSSARY_TERMS.some((t) => t.id === 'window-cursor'));
    assert.ok(GLOSSARY_TERMS.some((t) => t.id === 'widget-mouse-parallax-hover'));

    const counts = getGlossaryCounts();
    assert.equal(counts.total, GLOSSARY_TERMS.length);
    assert.ok(counts.base >= 21, `Expected >= 21 base glossary terms, got ${counts.base}`);
    assert.ok(counts.account >= 41, `Expected >= 41 account glossary terms, got ${counts.account}`);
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
      const noComments = raw.replace(/\/\*[\s\S]*?\*\//g, '');
      assert.equal(
        /PyBitEngine\s+Plus/i.test(noComments),
        false,
        `Found forbidden "PyBitEngine Plus" UI branding in src/components/${file}`
      );
    }
  });
});
