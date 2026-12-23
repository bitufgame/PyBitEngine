import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GLOSSARY_CATEGORY_META,
  GLOSSARY_TERMS,
  filterGlossaryTerms,
  getGlossaryCounts,
  matchGlossaryTermsInTexts,
} from './glossaryData';

test('glossary contains 160 comprehensive beginner-to-pro entries across all 5 categories with zero duplicates', () => {
  assert.ok(GLOSSARY_TERMS.length >= 160, `Expected >=160 glossary terms, got ${GLOSSARY_TERMS.length}`);
  const counts = getGlossaryCounts();
  assert.equal(counts.total, GLOSSARY_TERMS.length);
  assert.ok(counts.base >= 55, `Expected >=55 free beginner base terms, got ${counts.base}`);
  assert.ok(counts.account >= 80, `Expected >=80 advanced account terms, got ${counts.account}`);

  const categories = new Set(GLOSSARY_TERMS.map((t) => t.category));
  assert.deepEqual(categories, new Set(['basics', 'system', 'graphics', 'math', 'performance']));

  const seenIds = new Set<string>();
  for (const entry of GLOSSARY_TERMS) {
    assert.ok(!seenIds.has(entry.id), `Duplicate glossary ID: ${entry.id}`);
    seenIds.add(entry.id);
    assert.ok(GLOSSARY_CATEGORY_META[entry.category], `Missing category meta for ${entry.category}`);
    assert.ok(entry.simpleMeaning.length > 40, `simpleMeaning too short for ${entry.id}`);
    assert.ok(entry.technicalNote.length > 25, `technicalNote too short for ${entry.id}`);
    assert.ok(entry.inPyBitEngine.length > 20, `inPyBitEngine too short for ${entry.id}`);
    assert.ok(entry.patterns.length > 0, `patterns missing for ${entry.id}`);
    assert.ok(entry.aliases.length > 0, `aliases missing for ${entry.id}`);
  }
});

test('matchGlossaryTermsInTexts detects HWND, client area, return codes, thread safety and DPI for FWindow docs', () => {
  const fwindowTexts = [
    "Handle finestra (`HWND`): quando crei una finestra con `win = FWindow(...)`, la variabile `win` contiene l'HWND.",
    "Area client (`PBE_CLIENTSIZE`): l'area client è lo spazio interno effettivo dove viene disegnato il gioco.",
    "Thread safety (thread della finestra): chiama le funzioni finestra dal codice principale.",
    "Successo: restituisce `0` (`PBE_OK`); fallimento: `0` o `NULL`.",
    "Attiva Per-Monitor DPI Awareness V2.",
  ];
  const matched = matchGlossaryTermsInTexts(fwindowTexts, 12);
  const ids = matched.map((m) => m.id);
  assert.ok(ids.includes('hwnd'), `expected hwnd in ${ids.join(',')}`);
  assert.ok(ids.includes('client-area'), `expected client-area in ${ids.join(',')}`);
  assert.ok(ids.includes('return-codes'), `expected return-codes in ${ids.join(',')}`);
  assert.ok(ids.includes('thread-safety'), `expected thread-safety in ${ids.join(',')}`);
  assert.ok(ids.includes('dpi-v2'), `expected dpi-v2 in ${ids.join(',')}`);
});

test('matchGlossaryTermsInTexts detects radians, Bloom/HDR, zero-copy SoA, and new beginner concepts accurately', () => {
  const orbitMatched = matchGlossaryTermsInTexts([
    'speed è in RADIANTI al secondo, NON in gradi!',
  ]);
  assert.ok(orbitMatched.some((m) => m.id === 'radians-turns'));

  const bloomMatched = matchGlossaryTermsInTexts([
    'Configura Bloom HDR con soft_knee e PBE_TONEMAP_ACES.',
  ]);
  assert.ok(bloomMatched.some((m) => m.id === 'hdr-bloom-tonemap'));

  const soaMatched = matchGlossaryTermsInTexts([
    'Scegli PBE_RECT_GPU_XY_RGBA8_SOA e Borrow zero-copy con SIMD AVX2.',
  ]);
  assert.ok(soaMatched.some((m) => m.id === 'soa-zerocopy-buffer'));
  assert.ok(soaMatched.some((m) => m.id === 'simd'));

  const beginnerMatched = matchGlossaryTermsInTexts([
    'FLine usa parametri keyword-only dopo *, e se ricevi None evita if not cur perché 0 è falsy!',
  ], 10);
  assert.ok(beginnerMatched.some((m) => m.id === 'param-arg-default-kwarg'));
  assert.ok(beginnerMatched.some((m) => m.id === 'none-null-falsy'));
});

test('filterGlossaryTerms filters by Italian query, category (including basics), and new terms', () => {
  const hwndResults = filterGlossaryTerms('HWND');
  assert.ok(hwndResults.length >= 1);
  assert.equal(hwndResults[0].id, 'hwnd');

  const basicsOnly = filterGlossaryTerms('', 'basics');
  assert.ok(basicsOnly.length >= 18);
  assert.ok(basicsOnly.every((t) => t.category === 'basics'));

  const perfOnly = filterGlossaryTerms('', 'performance');
  assert.ok(perfOnly.length >= 15);
  assert.ok(perfOnly.every((t) => t.category === 'performance'));

  const combined = filterGlossaryTerms('tunneling', 'math');
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, 'hitbox-swept-aabb');

  const cursorMatched = matchGlossaryTermsInTexts([
    'Imposta PBE_CURSOR_HAND con FWindowSetCursor e leggi FWindowGetCursor.',
  ]);
  assert.ok(cursorMatched.some((m) => m.id === 'window-cursor'));

  const hoverMatched = matchGlossaryTermsInTexts([
    'Usa FNewRectMouseEnterEvent e FEventWidgetIsHovered con parallasse Z.',
  ]);
  assert.ok(hoverMatched.some((m) => m.id === 'widget-mouse-parallax-hover'));

  assert.ok(filterGlossaryTerms('PCG32').some((t) => t.id === 'pcg32-prng-determinism'));
  assert.ok(filterGlossaryTerms('traceback').some((t) => t.id === 'debug-bug-traceback'));
  assert.ok(filterGlossaryTerms('lambda').some((t) => t.id === 'lambda-closure'));
});

