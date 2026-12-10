import { VEHICLE_CONFIG } from '../config';

export interface VehicleControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  handbrake: boolean;
}

export interface PlanarVelocity {
  forwardSpeed: number; // + is forward (-Z in local space)
  lateralSpeed: number; // + is right (+X in local space)
}

export interface StepForcesResult {
  nextForwardSpeed: number;
  nextLateralSpeed: number;
  yawRate: number;
  driftFactor: number;
  isBrakingLights: boolean;
  isReversing: boolean;
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  const factor = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
  return current + (target - current) * factor;
}

export function computeSpeedScaledSteerFactor(speedAbs: number): number {
  if (speedAbs < 0.35) {
    return 0;
  }
  const lowSpeedRamp = Math.min(1, (speedAbs - 0.35) / 4.5);
  const highSpeedTaper = 1 / (1 + Math.pow(speedAbs / VEHICLE_CONFIG.steerFadeSpeed, 1.35));
  return lowSpeedRamp * (0.38 + 0.62 * highSpeedTaper);
}

/**
 * Pure deterministic vehicle planar step solver with tuned wet-tarmac drift,
 * handbrake oversteer kick-out, counter-steering recovery, and progressive yaw damping.
 */
export function solvePlanarVehicleStep(
  vel: PlanarVelocity,
  input: VehicleControlInput,
  dt: number,
  gripMultiplier = 1,
): StepForcesResult {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  let fwd = vel.forwardSpeed;
  let lat = vel.lateralSpeed;

  const throttle = Math.min(1, Math.max(0, input.throttle));
  const brake = Math.min(1, Math.max(0, input.brake));
  const steer = Math.min(1, Math.max(-1, input.steer));

  let isBrakingLights = false;
  let isReversing = false;

  if (throttle > 0) {
    if (fwd < -0.5) {
      fwd = Math.min(0, fwd + VEHICLE_CONFIG.brakeDecel * throttle * safeDt);
      isBrakingLights = true;
    } else {
      const speedRatio = Math.min(1, Math.max(0, fwd / VEHICLE_CONFIG.maxForwardSpeed));
      const torqueCurve = 1 - 0.42 * speedRatio * speedRatio;
      fwd += VEHICLE_CONFIG.engineAccel * throttle * torqueCurve * safeDt;
    }
  }

  if (brake > 0) {
    if (fwd > 0.8) {
      fwd = Math.max(0, fwd - VEHICLE_CONFIG.brakeDecel * brake * safeDt);
      isBrakingLights = true;
    } else {
      isReversing = true;
      fwd -= VEHICLE_CONFIG.reverseAccel * brake * safeDt;
    }
  }

  if (input.handbrake) {
    isBrakingLights = true;
    const decel = VEHICLE_CONFIG.handbrakeDecel * 0.72 * safeDt;
    if (Math.abs(fwd) <= decel) {
      fwd = 0;
    } else {
      fwd -= Math.sign(fwd) * decel;
    }
  }

  if (throttle === 0 && !isReversing) {
    const dragFactor = Math.exp(-VEHICLE_CONFIG.coastDrag * safeDt);
    fwd *= dragFactor;
    if (Math.abs(fwd) < 0.04) {
      fwd = 0;
    }
  }

  fwd = Math.min(VEHICLE_CONFIG.maxForwardSpeed, Math.max(-VEHICLE_CONFIG.maxReverseSpeed, fwd));

  // Handbrake + steering induces rear lateral kick-out for controlled wet-road drifts
  if (input.handbrake && Math.abs(fwd) > 6 && Math.abs(steer) > 0.12) {
    lat += -steer * Math.min(1, Math.abs(fwd) / 28) * 10.5 * safeDt;
  }

  // Counter-steering into an existing slide stabilizes lateral velocity faster
  const isCounterSteering =
    Math.abs(lat) > 0.65 && Math.abs(steer) > 0.1 && Math.sign(steer) === Math.sign(lat);
  const counterSteerBoost = isCounterSteering ? 1 + 0.42 * Math.abs(steer) : 1;

  const baseGrip = input.handbrake
    ? VEHICLE_CONFIG.handbrakeLateralGrip
    : VEHICLE_CONFIG.lateralGrip;
  const effectiveGrip = Math.max(0.5, baseGrip * gripMultiplier * counterSteerBoost);
  lat *= Math.exp(-effectiveGrip * safeDt);

  const speedAbs = Math.abs(fwd);
  const steerFactor = computeSpeedScaledSteerFactor(speedAbs);
  const directionSign = fwd >= -0.05 ? 1 : -1;
  const driftYawBoost = input.handbrake && speedAbs > 6 ? 1.24 : 1.0;
  const yawRate = -steer * VEHICLE_CONFIG.maxSteerYawRate * steerFactor * directionSign * driftYawBoost;

  const slipComponent = Math.min(1, Math.abs(lat) / 5.2);
  const handbrakeComponent = input.handbrake && speedAbs > 5 ? 0.52 : 0;
  const driftFactor = Math.min(1, Math.max(0, slipComponent * 0.85 + handbrakeComponent));

  return {
    nextForwardSpeed: fwd,
    nextLateralSpeed: lat,
    yawRate,
    driftFactor,
    isBrakingLights,
    isReversing,
  };
}

export function computeGearLabel(forwardSpeedMs: number, throttle: number): string {
  if (forwardSpeedMs < -0.4) {
    return 'R';
  }
  const kmh = Math.abs(forwardSpeedMs) * 3.6;
  if (kmh < 1.5 && throttle === 0) {
    return 'N';
  }
  if (kmh < 34) return '1';
  if (kmh < 68) return '2';
  if (kmh < 104) return '3';
  if (kmh < 142) return '4';
  if (kmh < 170) return '5';
  return '6';
}

export interface WheelSuspensionSample {
  compression: number;
  springAccel: number;
  wheelDropOffset: number;
  grounded: boolean;
}

export function solveWheelSuspension(
  rayHitDist: number | null,
  wheelRadius: number,
  restLength: number,
  prevCompression: number,
  stiffness: number,
  damping: number,
  dt: number,
): WheelSuspensionSample {
  const maxTravel = restLength + wheelRadius;
  if (rayHitDist === null || rayHitDist > maxTravel) {
    return {
      compression: 0,
      springAccel: 0,
      wheelDropOffset: restLength,
      grounded: false,
    };
  }
  const hitOffset = Math.max(0, rayHitDist - wheelRadius);
  const compression = Math.min(restLength, Math.max(0, restLength - hitOffset));
  const safeDt = Math.max(dt, 1 / 240);
  const velocity = (compression - prevCompression) / safeDt;
  const springAccel = Math.max(0, compression * stiffness + velocity * damping);
  return {
    compression,
    springAccel,
    wheelDropOffset: hitOffset,
    grounded: true,
  };
}

export function computeWetTractionMultiplier(rainIntensity: number, inPuddle: boolean): number {
  const clampedRain = Math.min(1, Math.max(0, rainIntensity));
  const baseWet = 1 - clampedRain * 0.16;
  return inPuddle ? Math.max(0.58, baseWet - 0.14) : baseWet;
}

export function computeDynamicLoadTransfer(
  longAccelMs2: number,
  latAccelMs2: number,
): { targetPitch: number; targetRoll: number } {
  const targetPitch = Math.min(0.046, Math.max(-0.052, longAccelMs2 * 0.0024));
  const targetRoll = Math.min(0.062, Math.max(-0.062, -latAccelMs2 * 0.0031));
  return { targetPitch, targetRoll };
}
