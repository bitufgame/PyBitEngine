import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import catalogRaw from './pbeCatalog.json';
import { PbeCatalog, PbeFunction } from '../types/catalog';
import { TUTORIAL_LESSONS } from './tutorialLessons';
import { LESSON_QUIZZES } from './lessonQuizzes';
import { GAME_PROJECTS } from './gameProjectsData';
import { GOAL_WORKFLOWS } from './workflowsData';
import {
  classifyFunctionToStage,
  getWorkflowDifficulty,
  ROADMAP_STAGES,
} from './roadmapData';
import { EMPTY_PROGRESSION, getWorkflowLockStatus } from '../utils/progressionUnlock';
import { getAllArenaQuestions } from '../utils/accountPerks';

const CATALOG = catalogRaw as PbeCatalog;
const FUNCTION_BY_NAME = new Map<string, PbeFunction>(
  CATALOG.functions.map((f) => [f.name, f])
);
const WORKFLOW_BY_ID = new Map(GOAL_WORKFLOWS.map((w) => [w.id, w]));

describe('Gradual Zero-Spoiler Progression Coherence (Tutorial + Roadmap + Workflows)', () => {
  it('enforces strictly non-decreasing difficulty across all 21 Tutorial lessons', () => {
    assert.equal(TUTORIAL_LESSONS.length, 21);
    let prevLevel = 1;
    for (let i = 0; i < TUTORIAL_LESSONS.length; i++) {
      const lesson = TUTORIAL_LESSONS[i];
      assert.equal(lesson.index, i, `Lesson "${lesson.id}" must have index ${i}`);
      assert.ok(
        lesson.level >= prevLevel,
        `Tutorial lesson ${i} (${lesson.title}) dropped from Level ${prevLevel} to Level ${lesson.level}`
      );
      assert.ok(
        lesson.prerequisiteText.trim().length > 0,
        `Tutorial lesson ${i} must define prerequisiteText`
      );
      prevLevel = lesson.level;
    }
  });

  it('guarantees every introducedFunction in Tutorial lessons exists in catalog and never exceeds the lesson difficulty level', () => {
    for (const lesson of TUTORIAL_LESSONS) {
      for (const fnName of lesson.introducedFunctions) {
        const fn = FUNCTION_BY_NAME.get(fnName);
        assert.ok(
          fn,
          `Tutorial lesson ${lesson.index} ("${lesson.title}") lists unknown function "${fnName}"`
        );
        const { level } = classifyFunctionToStage(fn);
        assert.ok(
          level <= lesson.level,
          `Forward spoiler in Tutorial lesson ${lesson.index} (Level ${lesson.level}): "${fnName}" is Level ${level}`
        );
      }
    }
  });

  it('guarantees early Tutorial lessons (Level 1-2, 0..10) do not introduce premature C/MAX/ctypes/overlay jargon', () => {
    const forbiddenInEarlyLessons = [
      /\bFDx12SetMaxFrameLatency\b/,
      /\bRectBatchRangeXYFast\b/,
      /\bPBE_OVERLAY\b/,
      /\bHWND\b/,
      /\bctypes\b/,
    ];
    for (const lesson of TUTORIAL_LESSONS.filter((l) => l.level <= 2)) {
      const fullText = [
        lesson.title,
        lesson.summary,
        ...lesson.blocks.map((b) => {
          if (b.type === 'code') return b.code;
          if (b.type === 'list') return b.items.join('\n');
          if (b.type === 'compare') return b.items.map((x) => `${x.title} ${x.text}`).join('\n');
          if (b.type === 'callout') return `${b.title} ${b.text}`;
          return b.text;
        }),
      ].join('\n');

      for (const rx of forbiddenInEarlyLessons) {
        assert.ok(
          !rx.test(fullText),
          `Early Tutorial lesson ${lesson.index} ("${lesson.title}") leaks premature technical term ${rx}`
        );
      }
    }
  });

  it('guarantees ZERO forward-stage workflow spoilers across all 16 Roadmap stages', () => {
    for (const stage of ROADMAP_STAGES) {
      assert.ok(
        stage.relatedLessonIndex >= 0 && stage.relatedLessonIndex < TUTORIAL_LESSONS.length,
        `Stage ${stage.id} points to out-of-range Tutorial lesson ${stage.relatedLessonIndex}`
      );
      if (stage.relatedWorkflowId === null) continue;
      const wf = WORKFLOW_BY_ID.get(stage.relatedWorkflowId);
      assert.ok(wf, `Stage ${stage.id} references missing workflow "${stage.relatedWorkflowId}"`);

      const { maxLevel, maxStageOrder } = getWorkflowDifficulty(wf, FUNCTION_BY_NAME);
      assert.ok(
        maxLevel <= stage.level,
        `Forward level spoiler on Stage ${stage.order} (${stage.id}, L${stage.level}): workflow "${wf.id}" requires Level ${maxLevel}`
      );
      assert.ok(
        maxStageOrder <= stage.order,
        `Forward stage spoiler on Stage ${stage.order} (${stage.id}): workflow "${wf.id}" uses APIs from Stage ${maxStageOrder}`
      );
    }
  });

  it('teaches flags progressively at the matching difficulty level across the Tutorial', () => {
    const lessonText = (idx: number) => {
      const l = TUTORIAL_LESSONS[idx];
      return [
        l.title,
        l.summary,
        ...l.blocks.map((b) => {
          if (b.type === 'code') return b.code;
          if (b.type === 'list') return b.items.join('\n');
          if (b.type === 'compare') return b.items.map((x) => `${x.title} ${x.text}`).join('\n');
          if (b.type === 'callout') return `${b.title} ${b.text}`;
          return b.text;
        }),
      ].join('\n');
    };

    // L1 Lesson 1: Window flags + combining with |
    assert.ok(TUTORIAL_LESSONS[1].introducedFunctions.includes('FNewWinFlags'));
    assert.match(lessonText(1), /PBE_WINDOWED \| PBE_HIDECURSOR/);

    // L1 Lesson 4: Sprite flags (mask/flags + SPRITE_FLIP_X + SPRITE_NEAREST)
    assert.ok(TUTORIAL_LESSONS[4].introducedFunctions.includes('FSpriteFlags'));
    assert.match(lessonText(4), /SPRITE_FLIP_X \| SPRITE_NEAREST/);

    // L2 Lesson 6: Movement axis flags combined with |
    assert.match(lessonText(6), /RECT_MOVE_X \| RECT_MOVE_Y/);

    // L2 Lesson 7: Window-edge flags combined with | and tested with &
    assert.ok(TUTORIAL_LESSONS[7].introducedFunctions.includes('FNewRectWindowEvent'));
    assert.match(lessonText(7), /RECT_WINDOW_TOUCH \| RECT_WINDOW_WITH_INFO/);
    assert.match(lessonText(7), /edges & RECT_EDGE_LEFT/);

    // L2 Lesson 10: Multi-PC Proportions & Adaptive HUD
    assert.ok(TUTORIAL_LESSONS[10].introducedFunctions.includes('FDx12CameraZoom'));
    assert.ok(TUTORIAL_LESSONS[10].introducedFunctions.includes('FDx12CameraLookAt'));
    assert.match(lessonText(10), /WINDOW_RESIZE/);

    // L2 Lesson 11: Real game architecture (state machine + controlled game loop + JSON save)
    assert.ok(TUTORIAL_LESSONS[11].introducedFunctions.includes('FDx12PollEvents'));
    assert.ok(TUTORIAL_LESSONS[11].introducedFunctions.includes('FDx12Draw'));
    assert.ok(TUTORIAL_LESSONS[11].introducedFunctions.includes('FDx12Alive'));
    assert.match(lessonText(11), /json\.dumps/);

    // L2 Lesson 12: Game Feel (Juice) & Object Pooling
    assert.ok(TUTORIAL_LESSONS[12].introducedFunctions.includes('FDx12CameraShake'));
    assert.match(lessonText(12), /Object Pooling/);
    assert.match(lessonText(12), /hitstop_timer/);

    // L3 Lesson 16: Advanced PBE_OVERLAY window flag introduced at Level 3
    assert.match(lessonText(16), /PBE_OVERLAY/);

    // L4 Lesson 19: Extreme Optimization (Profiler + SoA 12B + Zero-GC + Spatial Hash Grid)
    assert.ok(TUTORIAL_LESSONS[19].introducedFunctions.includes('FDx12ProfileNs'));
    assert.ok(TUTORIAL_LESSONS[19].introducedFunctions.includes('PackOffsetXY'));
    assert.match(lessonText(19), /PBE_RECT_GPU_XY_RGBA8_SOA/);
    assert.match(lessonText(19), /Spatial Hash Grid/);

    // Full-library coverage: all 12 modules represented across the 21 lessons
    const coveredModules = new Set(TUTORIAL_LESSONS.flatMap((l) => l.relatedModules));
    for (const mod of CATALOG.modules) {
      assert.ok(
        coveredModules.has(mod.id),
        `Tutorial da Zero is missing coverage for module ${mod.id}`
      );
    }
  });

  it('ensures every introducedFunction in a Tutorial lesson is actually explained or demonstrated in that lesson', () => {
    for (const lesson of TUTORIAL_LESSONS) {
      const fullText = lesson.blocks
        .map((b) => {
          if (b.type === 'code') return b.code;
          if (b.type === 'list') return b.items.join('\n');
          if (b.type === 'compare') return b.items.map((x) => `${x.title} ${x.text}`).join('\n');
          if (b.type === 'callout') return `${b.title} ${b.text}`;
          return b.text;
        })
        .join('\n');

      for (const fnName of lesson.introducedFunctions) {
        assert.ok(
          fullText.includes(fnName),
          `Tutorial lesson ${lesson.index} lists "${fnName}" in introducedFunctions without explaining or showing it`
        );
      }

      // Guard against stray single-asterisk italics (*word*) that InlineMarkdown does not parse
      const proseBlocks = lesson.blocks
        .filter((b) => b.type !== 'code')
        .flatMap((b) => {
          if (b.type === 'list') return b.items;
          if (b.type === 'compare') return b.items.flatMap((x) => [x.title, x.text]);
          if (b.type === 'callout') return [b.title, b.text];
          return [b.text];
        });
      for (const prose of proseBlocks) {
        const cleaned = prose.replace(/\*\*(?:(?!\*\*).)+\*\*/g, '').replace(/`[^`]*`/g, '');
        assert.ok(
          !/\*/.test(cleaned),
          `Tutorial lesson ${lesson.index} has raw unparsed asterisk in prose: "${prose}"`
        );
      }
    }
  });

  it('provides a valid micro-verification quiz for every Tutorial lesson (0..20) and every Progressive Game (1..3)', () => {
    for (let i = 0; i < TUTORIAL_LESSONS.length; i++) {
      const q = LESSON_QUIZZES[i];
      assert.ok(q, `Missing quiz for Tutorial lesson ${i}`);
      assert.equal(q.options.length, 3, `Lesson ${i} quiz must have 3 options`);
      assert.ok(
        q.correctIndex >= 0 && q.correctIndex < q.options.length,
        `Lesson ${i} quiz has invalid correctIndex`
      );
      assert.ok(q.correctFeedback.trim().length > 10);
      assert.ok(q.wrongHint.trim().length > 10);
    }

    assert.equal(GAME_PROJECTS.length, 3, 'Must define exactly 3 progressive games');
    const maxLevelByOrder: Record<1 | 2 | 3, number> = { 1: 2, 2: 2, 3: 4 };
    for (const game of GAME_PROJECTS) {
      assert.equal(game.quiz.options.length, 3);
      assert.ok(game.quiz.correctIndex >= 0 && game.quiz.correctIndex < 3);
      assert.ok(game.steps.length === 3, `Game ${game.id} must have 3 guided steps`);
      for (const apiName of game.apisPracticed) {
        const fn = FUNCTION_BY_NAME.get(apiName);
        assert.ok(fn, `Game ${game.id} references unknown API "${apiName}"`);
        const { level } = classifyFunctionToStage(fn);
        assert.ok(
          level <= maxLevelByOrder[game.order],
          `Game ${game.id} (order ${game.order}) uses API "${apiName}" of Level ${level} > max Level ${maxLevelByOrder[game.order]}`
        );
      }
    }
  });

  it('guarantees every PyBitEngine function used in Games 1, 2, and 3 is taught on or before that game requiredLessonIndex', () => {
    const firstTaughtAt = new Map<string, number>();
    for (const lesson of TUTORIAL_LESSONS) {
      const blob = JSON.stringify(lesson);
      for (const fn of CATALOG.functions) {
        if (!firstTaughtAt.has(fn.name) && new RegExp(`\\b${fn.name}\\b`).test(blob)) {
          firstTaughtAt.set(fn.name, lesson.index);
        }
      }
    }

    for (const game of GAME_PROJECTS) {
      const code = `${game.completeCode}\n${game.steps.map((s) => s.code).join('\n')}`;
      for (const fn of CATALOG.functions) {
        if (!new RegExp(`\\b${fn.name}\\b`).test(code)) continue;
        const taughtIdx = firstTaughtAt.get(fn.name);
        assert.ok(
          taughtIdx !== undefined && taughtIdx <= game.requiredLessonIndex,
          `Game "${game.id}" (requires Lez. ${game.requiredLessonIndex}) uses "${fn.name}", which is first taught at ${taughtIdx ?? 'NEVER'}`
        );
      }
    }
  });

  it('keeps Roadmap stages 1-to-1 aligned with Tutorial lesson levels and strictly non-decreasing lesson order', () => {
    let prevLessonIdx = 0;
    for (let i = 0; i < ROADMAP_STAGES.length; i++) {
      const stage = ROADMAP_STAGES[i];
      assert.equal(stage.order, i + 1, `Roadmap stage ${stage.id} must have order ${i + 1}`);
      const lesson = TUTORIAL_LESSONS[stage.relatedLessonIndex];
      assert.ok(lesson, `Stage ${stage.id} points to invalid lesson ${stage.relatedLessonIndex}`);
      assert.equal(
        stage.level,
        lesson.level,
        `Stage ${stage.id} (Level ${stage.level}) mismatches Lesson ${lesson.index} (Level ${lesson.level})`
      );
      assert.ok(
        stage.relatedLessonIndex >= prevLessonIdx,
        `Stage ${stage.id} jumped backwards from Lesson ${prevLessonIdx} to Lesson ${stage.relatedLessonIndex}`
      );
      prevLessonIdx = stage.relatedLessonIndex;
    }
  });

  it('keeps Workflow difficulty labels 100% aligned with actual API unlock levels and zero stale 18-lesson copy', () => {
    const labelToLevel = { Base: 1, Intermedio: 2, Avanzato: 3, Esperto: 4 } as const;
    for (const wf of GOAL_WORKFLOWS) {
      const computed = getWorkflowDifficulty(wf, FUNCTION_BY_NAME).maxLevel;
      assert.equal(
        labelToLevel[wf.difficulty],
        computed,
        `Workflow "${wf.id}" is labeled "${wf.difficulty}" (L${labelToLevel[wf.difficulty]}) but uses Level ${computed} APIs`
      );
      const lockWithMap = getWorkflowLockStatus(EMPTY_PROGRESSION, wf, FUNCTION_BY_NAME);
      const lockWithoutMap = getWorkflowLockStatus(EMPTY_PROGRESSION, wf);
      assert.equal(
        lockWithMap.shortBadge,
        lockWithoutMap.shortBadge,
        `SearchOverlay vs GuidesView lock mismatch for workflow "${wf.id}"`
      );
    }

    const allTutorialText = JSON.stringify(TUTORIAL_LESSONS);
    assert.ok(
      !/\b18 lezioni\b/i.test(allTutorialText),
      'Tutorial lessons must not contain stale "18 lezioni" copy'
    );
  });

  it('guarantees every end-of-lesson quiz and game quiz is strictly on-topic and contains ZERO forward spoilers from subsequent lessons', () => {
    const allConstNames = new Set(
      CATALOG.modules.flatMap((m) => (m.constants ?? []).map((c) => c.name))
    );
    const fnNames = new Set(CATALOG.functions.map((f) => f.name));
    const firstTaughtFn = new Map<string, number>();
    const firstTaughtConst = new Map<string, number>();

    for (const lesson of TUTORIAL_LESSONS) {
      const blob = JSON.stringify(lesson);
      for (const fn of CATALOG.functions) {
        if (!firstTaughtFn.has(fn.name) && new RegExp(`\\b${fn.name}\\b`).test(blob)) {
          firstTaughtFn.set(fn.name, lesson.index);
        }
      }
      for (const cName of allConstNames) {
        if (!firstTaughtConst.has(cName) && new RegExp(`\\b${cName}\\b`).test(blob)) {
          firstTaughtConst.set(cName, lesson.index);
        }
      }
    }

    const extractCatalogTokens = (text: string): string[] => {
      const tokens = new Set<string>();
      for (const m of text.matchAll(/`([^`]+)`/g)) {
        for (const id of m[1].matchAll(/\b[A-Za-z_][A-Za-z0-9_]*\b/g)) {
          tokens.add(id[0]);
        }
      }
      for (const m of text.matchAll(
        /\b(?:F[A-Z][A-Za-z0-9_]*|Pack[A-Z][A-Za-z0-9_]*|New[A-Z][A-Za-z0-9_]*|Rect[A-Z][A-Za-z0-9_]*|Dx12[A-Z][A-Za-z0-9_]*|Window[A-Z][A-Za-z0-9_]*|Sprite[A-Z][A-Za-z0-9_]*|Text[A-Z][A-Za-z0-9_]*|Line[A-Z][A-Za-z0-9_]*|Audio[A-Z][A-Za-z0-9_]*|MediaGif[A-Z][A-Za-z0-9_]*|World[A-Z][A-Za-z0-9_]*|(?:PBE|RECT|SPRITE|EVENT|MOUSE|WINDOW|KEY|WS)_[A-Z0-9_]+)\b/g
      )) {
        tokens.add(m[0]);
      }
      return [...tokens];
    };

    const forbiddenInEarlyQuizzes = [
      /\bFDx12SetMaxFrameLatency\b/,
      /\bRectBatchRangeXYFast\b/,
      /\bPBE_OVERLAY\b/,
      /\bHWND\b/,
      /\bctypes\b/,
    ];

    for (const lesson of TUTORIAL_LESSONS) {
      const i = lesson.index;
      const q = LESSON_QUIZZES[i];
      assert.ok(q, `Missing quiz for lesson ${i}`);
      const fullQuizText = [q.question, ...q.options, q.correctFeedback, q.wrongHint].join('\n');

      for (const tok of extractCatalogTokens(fullQuizText)) {
        if (fnNames.has(tok)) {
          const taughtAt = firstTaughtFn.get(tok);
          assert.ok(
            taughtAt !== undefined && taughtAt <= i,
            `Forward function spoiler in LESSON_QUIZZES[${i}]: "${tok}" is first taught at lesson ${taughtAt ?? 'NEVER'}`
          );
        } else if (allConstNames.has(tok)) {
          const taughtAt = firstTaughtConst.get(tok);
          assert.ok(
            taughtAt !== undefined && taughtAt <= i,
            `Forward constant spoiler in LESSON_QUIZZES[${i}]: "${tok}" is first taught at lesson ${taughtAt ?? 'NEVER'}`
          );
        }
      }

      if (i >= 1) {
        const coreText = `${q.question} ${q.options[q.correctIndex]}`;
        assert.ok(
          lesson.introducedFunctions.some((fnName) => new RegExp(`\\b${fnName}\\b`).test(coreText)),
          `LESSON_QUIZZES[${i}] is not anchored to any introducedFunction of Lesson ${i} (${lesson.introducedFunctions.join(', ')})`
        );
      }

      if (i <= 10) {
        for (const rx of forbiddenInEarlyQuizzes) {
          assert.ok(
            !rx.test(fullQuizText),
            `Early LESSON_QUIZZES[${i}] leaks premature technical term ${rx}`
          );
        }
      }
    }

    for (const game of GAME_PROJECTS) {
      const q = game.quiz;
      const fullQuizText = [q.question, ...q.options, q.correctFeedback, q.wrongHint].join('\n');
      for (const tok of extractCatalogTokens(fullQuizText)) {
        if (fnNames.has(tok)) {
          const taughtAt = firstTaughtFn.get(tok);
          assert.ok(
            taughtAt !== undefined && taughtAt <= game.requiredLessonIndex,
            `Forward function spoiler in Game ${game.order} quiz (req L${game.requiredLessonIndex}): "${tok}" is first taught at lesson ${taughtAt ?? 'NEVER'}`
          );
        } else if (allConstNames.has(tok)) {
          const taughtAt = firstTaughtConst.get(tok);
          assert.ok(
            taughtAt !== undefined && taughtAt <= game.requiredLessonIndex,
            `Forward constant spoiler in Game ${game.order} quiz (req L${game.requiredLessonIndex}): "${tok}" is first taught at lesson ${taughtAt ?? 'NEVER'}`
          );
        }
      }
    }

    const arenaQuestions = getAllArenaQuestions();
    for (const lesson of TUTORIAL_LESSONS) {
      const q = arenaQuestions.find((item) => item.id === `lesson-${lesson.index}`);
      assert.ok(q && q.module, `Missing arena entry for lesson-${lesson.index}`);
      assert.ok(
        lesson.relatedModules.includes(q.module),
        `Arena quiz lesson-${lesson.index} has module "${q.module}", not in relatedModules [${lesson.relatedModules.join(', ')}]`
      );
    }
  });
});

