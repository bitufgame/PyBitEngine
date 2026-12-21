import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import catalogJson from '../data/pbeCatalog.json';
import type { PbeCatalog } from '../types/catalog';
import { getReturnConvention } from './returnConvention';

const catalog = catalogJson as unknown as PbeCatalog;
const byName = new Map(catalog.functions.map((f) => [f.name, f]));

describe('getReturnConvention (C-verified return check helper)', () => {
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

  it('classifies Win32 PBE_WINDOW error codes and void setters accurately', () => {
    const close = byName.get('FWindowClose');
    assert.ok(close);
    assert.equal(getReturnConvention(close).id, 'win32_error_0');

    const title = byName.get('FNewWinTitle');
    assert.ok(title);
    assert.equal(getReturnConvention(title).id, 'void');

    const win = byName.get('FWindow');
    assert.ok(win);
    assert.equal(getReturnConvention(win).id, 'handle');
  });

  it('classifies Python bool predicates, C 1/0 predicates, HRESULT, and event IDs accurately', () => {
    assert.equal(getReturnConvention(byName.get('FRectExists')!).id, 'bool_predicate');
    assert.equal(getReturnConvention(byName.get('RectExists')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('Dx12Alive')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('WorldIntersects')!).id, 'c_bool_1_0');
    assert.equal(getReturnConvention(byName.get('FDx12LastError')!).id, 'hresult');
    assert.equal(getReturnConvention(byName.get('FNewKeyEvent')!).id, 'event_id');
  });
});
