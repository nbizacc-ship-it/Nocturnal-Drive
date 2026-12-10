import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDynamicLoadTransfer,
  computeGearLabel,
  computeSpeedScaledSteerFactor,
  computeWetTractionMultiplier,
  expDamp,
  solvePlanarVehicleStep,
  solveWheelSuspension,
} from './vehicleMath';

test('throttle accelerates vehicle smoothly from standstill up to speed cap', () => {
  let forwardSpeed = 0;
  let lateralSpeed = 0;

  for (let i = 0; i < 60; i++) {
    const res = solvePlanarVehicleStep(
      { forwardSpeed, lateralSpeed },
      { throttle: 1, brake: 0, steer: 0, handbrake: false },
      1 / 60,
    );
    forwardSpeed = res.nextForwardSpeed;
    lateralSpeed = res.nextLateralSpeed;
  }

  assert.ok(forwardSpeed > 12, `expected > 12 m/s after 1s, got ${forwardSpeed}`);
  assert.ok(forwardSpeed <= 50, 'forward speed must respect top speed');
});

test('braking reduces forward motion and engages brake lights before reversing', () => {
  const braking = solvePlanarVehicleStep(
    { forwardSpeed: 20, lateralSpeed: 0 },
    { throttle: 0, brake: 1, steer: 0, handbrake: false },
    1 / 60,
  );
  assert.ok(braking.nextForwardSpeed < 20);
  assert.equal(braking.isBrakingLights, true);
  assert.equal(braking.isReversing, false);

  const reversing = solvePlanarVehicleStep(
    { forwardSpeed: 0, lateralSpeed: 0 },
    { throttle: 0, brake: 1, steer: 0, handbrake: false },
    1 / 60,
  );
  assert.ok(reversing.nextForwardSpeed < 0);
  assert.equal(reversing.isReversing, true);
});

test('steering does not rotate stationary car and tapers at high speed', () => {
  assert.equal(computeSpeedScaledSteerFactor(0), 0);
  const midFactor = computeSpeedScaledSteerFactor(12);
  const highFactor = computeSpeedScaledSteerFactor(45);
  assert.ok(midFactor > 0.4, `expected responsive mid-speed steering, got ${midFactor}`);
  assert.ok(highFactor < midFactor, 'high-speed steering should taper for stability');

  const turnRight = solvePlanarVehicleStep(
    { forwardSpeed: 15, lateralSpeed: 0 },
    { throttle: 0, brake: 0, steer: 1, handbrake: false },
    1 / 60,
  );
  assert.ok(turnRight.yawRate < 0, 'right steer must produce negative yaw in RH Y-up coords');
});

test('lateral grip damps sideways slip and handbrake reduces grip', () => {
  const dryGrip = solvePlanarVehicleStep(
    { forwardSpeed: 15, lateralSpeed: 6 },
    { throttle: 0, brake: 0, steer: 0, handbrake: false },
    1 / 60,
  );
  const handbrakeGrip = solvePlanarVehicleStep(
    { forwardSpeed: 15, lateralSpeed: 6 },
    { throttle: 0, brake: 0, steer: 0, handbrake: true },
    1 / 60,
  );
  assert.ok(dryGrip.nextLateralSpeed < 6);
  assert.ok(dryGrip.nextLateralSpeed < handbrakeGrip.nextLateralSpeed);
});

test('gear label and exponential damping behave deterministically', () => {
  assert.equal(computeGearLabel(0, 0), 'N');
  assert.equal(computeGearLabel(-3, 0), 'R');
  assert.equal(computeGearLabel(5, 1), '1');
  assert.equal(computeGearLabel(25, 1), '3');

  const damped = expDamp(0, 10, 5, 0.1);
  assert.ok(damped > 3 && damped < 5);
});

test('raycast suspension spring compresses on road hit and releases when airborne', () => {
  const hit = solveWheelSuspension(0.55, 0.35, 0.38, 0.10, 42, 6.2, 1 / 60);
  assert.equal(hit.grounded, true);
  assert.ok(hit.compression > 0.15 && hit.compression < 0.21);
  assert.ok(hit.springAccel > 0);

  const airborne = solveWheelSuspension(null, 0.35, 0.38, 0.15, 42, 6.2, 1 / 60);
  assert.equal(airborne.grounded, false);
  assert.equal(airborne.springAccel, 0);
  assert.equal(airborne.wheelDropOffset, 0.38);
});

test('wet traction and load transfer respond physically to rain, puddles, and acceleration', () => {
  const dry = computeWetTractionMultiplier(0, false);
  const rain = computeWetTractionMultiplier(0.8, false);
  const puddle = computeWetTractionMultiplier(0.8, true);
  assert.equal(dry, 1);
  assert.ok(rain < dry && puddle < rain && puddle >= 0.58);

  const brakingLoad = computeDynamicLoadTransfer(-18, 0);
  const cornerLoad = computeDynamicLoadTransfer(0, 14);
  assert.ok(brakingLoad.targetPitch < 0, 'hard braking dives nose forward');
  assert.ok(Math.abs(cornerLoad.targetRoll) > 0.02, 'lateral cornering rolls body');
});

test('handbrake turns elevate driftFactor and counter-steer helps stabilize slide', () => {
  const hbTurn = solvePlanarVehicleStep(
    { forwardSpeed: 24, lateralSpeed: 2.5 },
    { throttle: 0.5, brake: 0, steer: 1, handbrake: true },
    1 / 60,
  );
  assert.ok(hbTurn.driftFactor > 0.45, `expected high driftFactor, got ${hbTurn.driftFactor}`);

  const counterSteer = solvePlanarVehicleStep(
    { forwardSpeed: 24, lateralSpeed: 6 },
    { throttle: 0.5, brake: 0, steer: 1, handbrake: false },
    1 / 60,
  );
  const neutralSteer = solvePlanarVehicleStep(
    { forwardSpeed: 24, lateralSpeed: 6 },
    { throttle: 0.5, brake: 0, steer: -1, handbrake: false },
    1 / 60,
  );
  assert.ok(
    counterSteer.nextLateralSpeed < neutralSteer.nextLateralSpeed,
    'counter-steering into lateral slide should stabilize slip faster',
  );
});

