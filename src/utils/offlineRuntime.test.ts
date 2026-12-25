import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  OFFLINE_LOCAL_UID,
  OFFLINE_LOCAL_USER,
  isFileProtocol,
  safePushHash,
} from './offlineRuntime';

describe('Offline & file:// Standalone HTML Runtime', () => {
  it('accurately detects file:// protocol vs HTTP/HTTPS', () => {
    assert.equal(isFileProtocol('file:'), true);
    assert.equal(isFileProtocol('FILE:'), true);
    assert.equal(isFileProtocol('http:'), false);
    assert.equal(isFileProtocol('https:'), false);
    assert.equal(isFileProtocol(''), false);
    assert.equal(OFFLINE_LOCAL_USER.uid, OFFLINE_LOCAL_UID);
  });

  it('safePushHash updates location.hash on file:// and falls back cleanly if pushState throws SecurityError', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    try {
      // 1. file:// mode writes location.hash directly without calling history.pushState
      let pushCalled = false;
      const fileWin = {
        location: { protocol: 'file:', hash: '#home' },
        history: {
          pushState: () => {
            pushCalled = true;
          },
        },
      };
      (globalThis as { window?: unknown }).window = fileWin;
      safePushHash('#guides/limits');
      assert.equal(pushCalled, false);
      assert.equal(fileWin.location.hash, '#guides/limits');

      // 2. http: mode with throwing pushState falls back to location.hash
      const restrictedWin = {
        location: { protocol: 'http:', hash: '#home' },
        history: {
          pushState: () => {
            throw new Error('SecurityError');
          },
        },
      };
      (globalThis as { window?: unknown }).window = restrictedWin;
      safePushHash('palestra');
      assert.equal(restrictedWin.location.hash, '#palestra');
    } finally {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('verifies dist/index.html and PyBitEngine-Docs.html are 100% self-contained single-file offline HTML bundles', () => {
    const distHtmlPath = path.resolve('dist/index.html');
    const rootHtmlPath = path.resolve('PyBitEngine-Docs.html');

    assert.ok(fs.existsSync(distHtmlPath), 'dist/index.html must exist after build');
    assert.ok(fs.existsSync(rootHtmlPath), 'PyBitEngine-Docs.html must exist after build');

    const distHtml = fs.readFileSync(distHtmlPath, 'utf-8');
    const rootHtml = fs.readFileSync(rootHtmlPath, 'utf-8');

    assert.equal(distHtml, rootHtml, 'PyBitEngine-Docs.html must match dist/index.html byte-for-byte');
    assert.ok(distHtml.length > 500_000, 'Standalone HTML must contain full bundled app and catalog');

    // Zero ES module scripts (which fail CORS on file://)
    assert.equal(/<script[^>]*type=["']module["']/i.test(distHtml), false, 'Must not contain type="module" scripts');
    // Zero external script/stylesheet/font links
    assert.equal(/<script[^>]*\bsrc=/i.test(distHtml), false, 'Must not reference external <script src=...>');
    assert.equal(/<link[^>]*rel=["']stylesheet["']/i.test(distHtml), false, 'Must not reference external stylesheets');
    assert.equal(/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(distHtml), false, 'Must not depend on Google Fonts online');

    // Inline style + inline classic script placed after #root
    assert.ok(distHtml.includes('<style>'), 'Must contain inline <style>');
    const rootIdx = distHtml.indexOf('<div id="root"></div>');
    const lastScriptIdx = distHtml.lastIndexOf('<script>');
    assert.ok(rootIdx > 0 && lastScriptIdx > rootIdx, 'Inlined bundle <script> must appear after <div id="root"></div>');

    // All 6 game preview PNGs inlined as base64 data URIs
    const pngMatches = distHtml.match(/data:image\/png;base64,/g) ?? [];
    assert.ok(pngMatches.length >= 6, `Expected >= 6 inlined PNG preview images, got ${pngMatches.length}`);
  });
});
