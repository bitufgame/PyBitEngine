import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import catalogJson from '../data/pbeCatalog.json';
import type { PbeCatalog } from '../types/catalog';
import { getReturnConvention, type ReturnConventionId } from './returnConvention';

const catalog = catalogJson as unknown as PbeCatalog;
const byName = new Map(catalog.functions.map((f) => [f.name, f]));

const ALL_CONVENTION_IDS: readonly ReturnConventionId[] = [
  'void',
  'handle',
  'hresult',
  'bool_predicate',
  'win32_error_0',
  'dx12_bool_1_ok',
  'c_bool_1_0',
  'event_id',
  'batch_count',
  'pbe_ok_0',
  'buffer_or_value',
];

describe('getReturnConvention (C-verified return check helper — exhaustive across all 1,420 APIs)', () => {
  it('classifies DX12 Win32-BOOL (1 = OK, 0 = error) functions accurately', () => {
    for (const name of ['FDx12SetBloom', 'FDx12CameraSet', 'FDx12CameraBounds', 'Dx12SetShadows', 'Dx12CameraGet']) {
      const fn = byName.get(name);
      assert.ok(fn, `${name} must exist`);
      const conv = getReturnConvention(fn);
      assert.equal(conv.id, 'dx12_bool_1_ok', `${name} must be dx12_bool_1_ok`);
      assert.match(conv.checkSnippet, /== 1/);
    }
  });

  it('classifies PBE_OK (0 = OK, <0 = PBE_ERR) and batch counts accurately', () => {
    const rect = byName.get('FRect');
    assert.ok(rect);
    assert.equal(getReturnConvention(rect).id, 'pbe_ok_0');

    const pointLight = byName.get('FDx12PointLight');
    assert.ok(pointLight);
    assert.equal(getReturnConvention(pointLight).id, 'pbe_ok_0');

    const batch = byName.get('FRectBatch');
    assert.ok(batch);
    assert.equal(getReturnConvention(batch).id, 'batch_count');
  });

  it('classifies Win32 PBE_WINDOW error codes, Cursor APIs, void setters, and handles accurately', () => {
    for (const name of [
      'FWindowClose',
      'FWindowSetCursor',
      'FWindowSetCursorFile',
      'FWindowResetCursor',
      'WindowSetCursor',
      'WindowSetCursorFile',
      'WindowResetCursor',
      'WindowGetCursor',
    ]) {
      const fn = byName.get(name);
      assert.ok(fn, `${name} must exist`);
      assert.equal(getReturnConvention(fn).id, 'win32_error_0', `${name} must be win32_error_0`);
    }

    // FWindowGetCursor returns `int | None` (where PBE_CURSOR_ARROW == 0!), NOT a Win32 DWORD error code
    const getCur = byName.get('FWindowGetCursor')!;
    assert.equal(getReturnConvention(getCur).id, 'buffer_or_value');

    const title = byName.get('FNewWinTitle')!;
    assert.equal(getReturnConvention(title).id, 'void');

    const win = byName.get('FWindow')!;
    assert.equal(getReturnConvention(win).id, 'handle');
  });

  it('classifies Python bool predicates, C 1/0 predicates, HRESULT, event IDs, and new PBE_EVENT APIs accurately', () => {
    assert.equal(getReturnConvention(byName.get('FRectExists')!).id, 'bool_predicate');
    assert.equal(getReturnConvention(byName.get('FEventWidgetHitTest')!).id, 'bool_predicate');
    assert.equal(getReturnConvention(byName.get('FEventWidgetIsHovered')!).id, 'bool_predicate');

    assert.equal(getReturnConvention(byName.get('RectExists')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('Dx12Alive')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('WorldIntersects')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('EventWidgetHitTest')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('EventWidgetIsHovered')!).id, 'c_bool_1_0');

    assert.equal(getReturnConvention(byName.get('FEventMousePos')!).id, 'buffer_or_value');
    assert.equal(getReturnConvention(byName.get('EventMousePos')!).id, 'pbe_ok_0');

    assert.equal(getReturnConvention(byName.get('FDx12LastError')!).id, 'hresult');
    assert.equal(getReturnConvention(byName.get('FNewKeyEvent')!).id, 'event_id');

    // All 30 typed widget mouse shortcut APIs return event_id (uint64 > 0 or 0 on error)
    const widgetPrefixes = ['Rect', 'Text', 'Sprite', 'MediaGif', 'Line'];
    const widgetSuffixes = [
      'MouseEvent',
      'MouseMoveEvent',
      'MouseWheelEvent',
      'MouseHWheelEvent',
      'MouseEnterEvent',
      'MouseLeaveEvent',
    ];
    for (const pref of widgetPrefixes) {
      for (const suf of widgetSuffixes) {
        const name = `FNew${pref}${suf}`;
        const fn = byName.get(name)!;
        assert.equal(getReturnConvention(fn).id, 'event_id', `${name} must be event_id`);
      }
    }
  });

  it('classifies ALL 1,891 catalog functions cleanly into valid non-empty return conventions with full category coverage', () => {
    assert.equal(catalog.functions.length, 1891);
    const validIds = new Set(ALL_CONVENTION_IDS);
    const counts = new Map<ReturnConventionId, number>();

    for (const fn of catalog.functions) {
      const conv = getReturnConvention(fn);
      assert.ok(validIds.has(conv.id), `Invalid convention ${conv.id} on ${fn.name}`);
      assert.ok(conv.label.trim().length > 4, `Empty label on ${fn.name}`);
      assert.ok(conv.checkSnippet.trim().length > 4, `Empty checkSnippet on ${fn.name}`);
      assert.ok(conv.accentClass.trim().length > 4, `Empty accentClass on ${fn.name}`);
      counts.set(conv.id, (counts.get(conv.id) ?? 0) + 1);
    }

    // Every one of the 11 convention categories must be exercised by real catalog APIs
    for (const id of ALL_CONVENTION_IDS) {
      assert.ok((counts.get(id) ?? 0) > 0, `Return convention category "${id}" has 0 APIs`);
    }
  });
});
