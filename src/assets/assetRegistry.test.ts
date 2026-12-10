import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GAME_READY_ASSETS } from './assetRegistry';
import { HERO_PAINT_PRESETS, WET_ASPHALT_PRESETS } from './gameMaterials';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

test('all Phase 2A game-ready GLB assets exist on disk and meet size budgets', () => {
  assert.ok(GAME_READY_ASSETS.length >= 20);
  for (const entry of GAME_READY_ASSETS) {
    const outFile = path.join(PUBLIC_DIR, entry.url.replace(/^\//, ''));
    const srcFile = path.join(PUBLIC_DIR, entry.sourceUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(srcFile), true, `Untouched source missing for ${entry.id}: ${srcFile}`);
    assert.equal(fs.existsSync(outFile), true, `Game-ready GLB missing for ${entry.id}: ${outFile}`);
    const sizeMB = fs.statSync(outFile).size / (1024 * 1024);
    assert.ok(
      sizeMB <= entry.maxSizeMB,
      `${entry.id} (${sizeMB.toFixed(2)} MB) exceeded budget ${entry.maxSizeMB} MB`,
    );
  }
});

test('automotive paint presets represent layered dielectric + metallic clearcoat without over-metalness', () => {
  for (const preset of Object.values(HERO_PAINT_PRESETS)) {
    assert.ok(
      preset.metalness >= 0.35 && preset.metalness <= 0.72,
      `${preset.id} metalness (${preset.metalness}) must stay in layered automotive range [0.35, 0.72]`,
    );
    assert.ok(preset.clearcoat >= 0.9, `${preset.id} clearcoat must be >= 0.9`);
    assert.ok(
      preset.clearcoatRoughness >= 0.03 && preset.clearcoatRoughness <= 0.12,
      `${preset.id} clearcoatRoughness out of glossy range`,
    );
  }
});

test('wet asphalt presets clamp puddle roughness above zero to avoid unrealistic mirror surfaces', () => {
  for (const [id, cfg] of Object.entries(WET_ASPHALT_PRESETS)) {
    assert.ok(
      cfg.puddleMinRoughness >= 0.08 && cfg.puddleMinRoughness <= 0.22,
      `${id} puddleMinRoughness (${cfg.puddleMinRoughness}) must stay physically controlled >= 0.08`,
    );
    assert.ok(
      cfg.dampRoughness > cfg.puddleMinRoughness && cfg.dryRoughness > cfg.dampRoughness,
      `${id} must preserve dry > damp > puddle roughness hierarchy`,
    );
  }
});
