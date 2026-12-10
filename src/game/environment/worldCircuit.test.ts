import test from 'node:test';
import assert from 'node:assert/strict';
import { ROAD_CONFIG } from '../config';
import {
  computeCircuitProgress,
  normalizeChunkIndex,
  resolveCircuitChunkSpec,
} from './WorldCircuit';

test('WorldCircuit spans ~120 km and wraps seamlessly at loop boundary', () => {
  const totalMeters = ROAD_CONFIG.circuitChunkCount * ROAD_CONFIG.chunkLength;
  assert.equal(totalMeters, 120_000);
  assert.equal(normalizeChunkIndex(ROAD_CONFIG.circuitChunkCount), 0);
  assert.equal(normalizeChunkIndex(-1), ROAD_CONFIG.circuitChunkCount - 1);
});

test('WorldCircuit places early landmarks and transitions through all 4 districts', () => {
  const chunk0 = resolveCircuitChunkSpec(0);
  const chunk2 = resolveCircuitChunkSpec(2);
  const chunk4 = resolveCircuitChunkSpec(4);
  const ind = resolveCircuitChunkSpec(120);
  const fwy = resolveCircuitChunkSpec(220);
  const bridge = resolveCircuitChunkSpec(320);

  assert.equal(chunk0.district, 'downtown');
  assert.equal(chunk2.hasGasStation, true);
  assert.equal(chunk4.hasOverpass, true);
  assert.equal(ind.district, 'industrial');
  assert.equal(fwy.district, 'freeway');
  assert.equal(bridge.district, 'bridge');
});

test('computeCircuitProgress stays continuous across floating-origin rebasing', () => {
  const beforeRebase = computeCircuitProgress(4200, -1900, 0);
  const afterRebase = computeCircuitProgress(4200, -100, 1800);
  assert.equal(beforeRebase.activeChunkIndex, afterRebase.activeChunkIndex);
  assert.equal(beforeRebase.district, afterRebase.district);
  assert.equal(beforeRebase.circuitKm, 4.2);
});
