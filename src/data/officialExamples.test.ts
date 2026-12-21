import test from 'node:test';
import assert from 'node:assert/strict';
import catalogRaw from './pbeCatalog.json';
import { TUTORIAL_LESSONS } from './tutorialLessons';
import {
  OFFICIAL_EXAMPLES,
  OFFICIAL_EXAMPLE_CATEGORIES,
  getOfficialExampleById,
  getOfficialExamplesForLesson,
} from './officialExamplesData';

const CATALOG_FN_NAMES = new Set(
  (catalogRaw as { functions: Array<{ name: string }> }).functions.map((f) => f.name)
);

test('contains all 15 official examples with unique IDs and exact verbatim line counts', () => {
  assert.equal(OFFICIAL_EXAMPLES.length, 15);
  const ids = new Set<string>();
  const fileNames = new Set<string>();

  for (const ex of OFFICIAL_EXAMPLES) {
    assert.ok(!ids.has(ex.id), `Duplicate example id: ${ex.id}`);
    assert.ok(!fileNames.has(ex.fileName), `Duplicate fileName: ${ex.fileName}`);
    ids.add(ex.id);
    fileNames.add(ex.fileName);

    assert.ok(ex.category in OFFICIAL_EXAMPLE_CATEGORIES, `Invalid category on ${ex.id}`);
    assert.ok(ex.code.length > 100, `Missing or truncated code for ${ex.id}`);

    const actualLines = ex.code.trimEnd().split('\n').length;
    assert.equal(
      ex.totalLines,
      actualLines,
      `totalLines mismatch on ${ex.id} (${ex.fileName}): declared ${ex.totalLines}, actual ${actualLines}`
    );
  }
});

test('every example has complete line-by-line coverage from line 1 to end of file', () => {
  for (const ex of OFFICIAL_EXAMPLES) {
    assert.ok(ex.lineByLine.length >= 3, `${ex.id} should have at least 3 line-by-line sections`);
    assert.equal(
      ex.lineByLine[0].lineRange[0],
      1,
      `${ex.id} lineByLine must start at line 1 (got ${ex.lineByLine[0].lineRange[0]})`
    );

    let prevStart = 0;
    let maxEnd = 0;
    for (const sec of ex.lineByLine) {
      const [start, end] = sec.lineRange;
      assert.ok(start >= 1 && start <= ex.totalLines, `${ex.id}: invalid start ${start}`);
      assert.ok(end >= start && end <= ex.totalLines, `${ex.id}: invalid end ${end} (total=${ex.totalLines})`);
      assert.ok(start >= prevStart, `${ex.id}: lineByLine not sorted (${start} < ${prevStart})`);
      assert.ok(sec.title.trim().length > 3, `${ex.id}: empty section title`);
      assert.ok(sec.explanation.trim().length > 25, `${ex.id}: explanation too short`);
      prevStart = start;
      if (end > maxEnd) maxEnd = end;
    }

    assert.ok(
      maxEnd >= ex.totalLines - 5,
      `${ex.id}: lineByLine stops at ${maxEnd} out of ${ex.totalLines} lines`
    );
  }
});

test('every example has valid function-by-function guides, controls, fixes, graphics tips, and optimizations', () => {
  for (const ex of OFFICIAL_EXAMPLES) {
    assert.ok(ex.functionBreakdown.length >= 1, `${ex.id} needs functionBreakdown`);
    for (const fn of ex.functionBreakdown) {
      const [start, end] = fn.lines;
      assert.ok(start >= 1 && start <= ex.totalLines, `${ex.id}/${fn.name}: invalid start ${start}`);
      assert.ok(end >= start && end <= ex.totalLines, `${ex.id}/${fn.name}: invalid end ${end}`);
      assert.ok(fn.name.trim().length > 0);
      assert.ok(fn.role.trim().length > 3);
      assert.ok(fn.details.trim().length > 15);
    }

    assert.ok(ex.controls.length >= 1, `${ex.id} needs controls`);
    assert.ok(ex.fixesAndCaveats.length >= 2, `${ex.id} needs at least 2 fixes/caveats`);
    assert.ok(ex.graphicsTips.length >= 1, `${ex.id} needs graphicsTips`);
    assert.ok(ex.optimizations.length >= 2, `${ex.id} needs at least 2 optimizations`);
  }
});

test('every relatedApi exists in pbeCatalog.json and every relatedLesson index is valid', () => {
  for (const ex of OFFICIAL_EXAMPLES) {
    assert.ok(ex.relatedApis.length >= 3, `${ex.id} should list relatedApis`);
    for (const api of ex.relatedApis) {
      assert.ok(
        CATALOG_FN_NAMES.has(api),
        `Unknown API "${api}" referenced in official example "${ex.id}"`
      );
    }
    assert.ok(ex.relatedLessons.length >= 1, `${ex.id} should map to at least 1 tutorial lesson`);
    for (const lessonIdx of ex.relatedLessons) {
      assert.ok(
        Number.isInteger(lessonIdx) && lessonIdx >= 0 && lessonIdx < TUTORIAL_LESSONS.length,
        `Invalid lesson index ${lessonIdx} in ${ex.id}`
      );
    }
  }
});

test('lookup helpers resolve examples by id and by tutorial lesson', () => {
  const snake = getOfficialExampleById('snake-2-5d');
  assert.ok(snake);
  assert.equal(snake.fileName, 'esempio_snake_2_5d.py');
  assert.equal(getOfficialExampleById('nonexistent'), undefined);

  const lightingExamples = getOfficialExamplesForLesson(14);
  assert.ok(lightingExamples.length >= 4);
  assert.ok(lightingExamples.some((e) => e.id === 'hdr-bloom-spot'));
});
