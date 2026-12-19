import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GLOSSARY_TERMS,
  filterGlossaryTerms,
  matchGlossaryTermsInTexts,
} from './glossaryData';

test('glossary contains comprehensive beginner entries across all 4 categories', () => {
  assert.ok(GLOSSARY_TERMS.length >= 25);
  const categories = new Set(GLOSSARY_TERMS.map((t) => t.category));
  assert.deepEqual(categories, new Set(['system', 'graphics', 'math', 'performance']));
  for (const entry of GLOSSARY_TERMS) {
    assert.ok(entry.simpleMeaning.length > 30, `simpleMeaning too short for ${entry.id}`);
    assert.ok(entry.inPyBitEngine.length > 20, `inPyBitEngine too short for ${entry.id}`);
    assert.ok(entry.patterns.length > 0, `patterns missing for ${entry.id}`);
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
  const matched = matchGlossaryTermsInTexts(fwindowTexts, 8);
  const ids = matched.map((m) => m.id);
  assert.ok(ids.includes('hwnd'), `expected hwnd in ${ids.join(',')}`);
  assert.ok(ids.includes('client-area'), `expected client-area in ${ids.join(',')}`);
  assert.ok(ids.includes('return-codes'), `expected return-codes in ${ids.join(',')}`);
  assert.ok(ids.includes('thread-safety'), `expected thread-safety in ${ids.join(',')}`);
  assert.ok(ids.includes('dpi-v2'), `expected dpi-v2 in ${ids.join(',')}`);
});

test('matchGlossaryTermsInTexts detects radians, Bloom/HDR, and zero-copy SoA accurately', () => {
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
});

test('filterGlossaryTerms filters by Italian query and category', () => {
  const hwndResults = filterGlossaryTerms('HWND');
  assert.ok(hwndResults.length >= 1);
  assert.equal(hwndResults[0].id, 'hwnd');

  const perfOnly = filterGlossaryTerms('', 'performance');
  assert.ok(perfOnly.length >= 5);
  assert.ok(perfOnly.every((t) => t.category === 'performance'));

  const combined = filterGlossaryTerms('tunneling', 'math');
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, 'hitbox-swept-aabb');
});
