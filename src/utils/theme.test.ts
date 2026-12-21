import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeThemeMode, toggleThemeMode } from './theme.ts';

describe('Light / Dark theme utility', () => {
  it('normalizes valid theme modes and defaults safely to dark', () => {
    assert.equal(normalizeThemeMode('light'), 'light');
    assert.equal(normalizeThemeMode('dark'), 'dark');
    assert.equal(normalizeThemeMode(null), 'dark');
    assert.equal(normalizeThemeMode('sepia'), 'dark');
  });

  it('toggles cleanly between dark and light', () => {
    assert.equal(toggleThemeMode('dark'), 'light');
    assert.equal(toggleThemeMode('light'), 'dark');
  });
});
