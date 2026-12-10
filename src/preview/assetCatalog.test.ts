import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATEGORY_TABS,
  PREVIEW_HDRIS,
  PREVIEW_MODELS,
  PREVIEW_TEXTURES,
  computeCameraPresetPose,
  getAssetsByCategory,
} from './assetCatalog';

test('every category tab returns at least one verified acquired asset', () => {
  for (const tab of CATEGORY_TABS) {
    const items = getAssetsByCategory(tab.id);
    assert.ok(items.length > 0, `Category ${tab.id} should not be empty`);
  }
});

test('all referenced model, texture, and HDRI URLs exist on disk inside public/', () => {
  for (const m of PREVIEW_MODELS) {
    const disk = path.join(process.cwd(), 'public', m.url);
    assert.ok(fs.existsSync(disk), `Missing model file: ${disk}`);
  }
  for (const h of PREVIEW_HDRIS) {
    const disk = path.join(process.cwd(), 'public', h.url);
    assert.ok(fs.existsSync(disk), `Missing HDRI file: ${disk}`);
  }
  for (const t of PREVIEW_TEXTURES) {
    for (const [role, url] of Object.entries(t.maps)) {
      if (!url) continue;
      const disk = path.join(process.cwd(), 'public', url);
      assert.ok(fs.existsSync(disk), `Missing texture map (${t.id}.${role}): ${disk}`);
    }
  }
});

test('camera presets place camera around target at deterministic non-zero distance', () => {
  const center = { x: 0, y: 0.7, z: 0 };
  const presets = ['three_quarter', 'front', 'rear', 'side', 'top'] as const;
  for (const p of presets) {
    const pose = computeCameraPresetPose(p, center, 2.5);
    const dx = pose.position[0] - pose.target[0];
    const dy = pose.position[1] - pose.target[1];
    const dz = pose.position[2] - pose.target[2];
    const dist = Math.hypot(dx, dy, dz);
    assert.ok(dist >= 5, `Preset ${p} should keep safe framing distance (${dist})`);
  }
  const front = computeCameraPresetPose('front', center, 2.5);
  const rear = computeCameraPresetPose('rear', center, 2.5);
  assert.ok(front.position[2] > 0 && rear.position[2] < 0, 'Front and rear presets should face opposite Z sides');
});
