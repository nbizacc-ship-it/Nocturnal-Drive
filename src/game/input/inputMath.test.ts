import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendQualityFromHardware } from '../scene/hardwareCapabilities';
import { applyAnalogDeadzone } from './InputBindings';
import { mergeVehicleAxes } from './InputManager';
import { detectRecommendedPlatform } from './InputProfile';

test('platform detection recommends playstation when controller connected, phone on touch, pc on desktop', () => {
  assert.equal(
    detectRecommendedPlatform({
      hasTouch: true,
      coarsePointer: true,
      viewportWidth: 390,
      connectedGamepadCount: 1,
    }),
    'playstation',
  );
  assert.equal(
    detectRecommendedPlatform({
      hasTouch: true,
      coarsePointer: true,
      viewportWidth: 844,
      connectedGamepadCount: 0,
    }),
    'phone',
  );
  assert.equal(
    detectRecommendedPlatform({
      hasTouch: false,
      coarsePointer: false,
      viewportWidth: 1440,
      connectedGamepadCount: 0,
    }),
    'pc',
  );
});

test('analog deadzone zeros stick drift inside threshold and scales smoothly outside', () => {
  assert.equal(applyAnalogDeadzone(0.08, 0.1, 1.0), 0);
  assert.equal(applyAnalogDeadzone(-0.09, 0.1, 1.0), 0);
  const halfRight = applyAnalogDeadzone(0.55, 0.1, 1.0);
  const fullRight = applyAnalogDeadzone(1.0, 0.1, 1.0);
  assert.ok(halfRight > 0 && halfRight < fullRight);
  assert.equal(fullRight, 1);
  assert.equal(applyAnalogDeadzone(-1.0, 0.1, 1.4), -1);
});

test('unified input merger blends keyboard, touch, and gamepad cleanly without interference', () => {
  const merged = mergeVehicleAxes({
    keyboard: { throttle: 0, brake: 0, steering: 0, handbrake: false },
    touch: { throttle: 0.72, brake: 0, steering: -0.45, handbrake: false },
    gamepad: { throttle: 0, brake: 0.25, steering: 0.12, handbrake: true },
  });

  assert.equal(merged.throttle, 0.72);
  assert.equal(merged.brake, 0.25);
  assert.equal(merged.steer, -0.45);
  assert.equal(merged.handbrake, true);
});

test('hardware capability recommendation selects quality based on GPU capabilities rather than platform', () => {
  assert.equal(
    recommendQualityFromHardware({
      webgl2Supported: true,
      isSoftwareGl: false,
      maxTextureSize: 16384,
      maxAnisotropy: 16,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
    }),
    'ultra',
  );
  assert.equal(
    recommendQualityFromHardware({
      webgl2Supported: true,
      isSoftwareGl: false,
      maxTextureSize: 8192,
      maxAnisotropy: 8,
      deviceMemoryGb: 4,
      hardwareConcurrency: 4,
    }),
    'high',
  );
  assert.equal(
    recommendQualityFromHardware({
      webgl2Supported: true,
      isSoftwareGl: true,
      maxTextureSize: 8192,
      maxAnisotropy: 1,
    }),
    'medium',
  );
});
