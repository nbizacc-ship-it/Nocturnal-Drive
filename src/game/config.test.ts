import test from 'node:test';
import assert from 'node:assert/strict';
import { getNextCameraMode, QUALITY_PROFILES } from './config';

test('camera mode cycles cleanly through chase -> hood -> orbit -> chase', () => {
  assert.equal(getNextCameraMode('chase'), 'hood');
  assert.equal(getNextCameraMode('hood'), 'orbit');
  assert.equal(getNextCameraMode('orbit'), 'chase');
});

test('quality profiles scale monotonically from low to ultra', () => {
  const { low, medium, high, ultra } = QUALITY_PROFILES;

  assert.ok(
    low.renderScale < medium.renderScale &&
      medium.renderScale <= high.renderScale &&
      high.renderScale <= ultra.renderScale,
  );
  assert.ok(
    low.maxRainDrops < medium.maxRainDrops &&
      medium.maxRainDrops < high.maxRainDrops &&
      high.maxRainDrops < ultra.maxRainDrops,
  );
  assert.ok(
    low.streetlightLights <= medium.streetlightLights &&
      medium.streetlightLights <= high.streetlightLights &&
      high.streetlightLights <= ultra.streetlightLights,
  );
  assert.ok(high.reflectionWidth < ultra.reflectionWidth);
  assert.equal(low.reflectionEnabled, false);
  assert.equal(medium.reflectionEnabled, true);
  assert.equal(high.reflectionEnabled, true);
  assert.equal(ultra.reflectionEnabled, true);
  assert.equal(low.bloomEnabled, false);
  assert.equal(medium.bloomEnabled, true);
  assert.equal(high.bloomEnabled, true);
  assert.equal(ultra.bloomEnabled, true);
});
