import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { VEHICLE_CONFIG } from '../config';
import { createVehicleVisual, type VehicleVisualRig } from './VehicleVisual';
import {
  computeDynamicLoadTransfer,
  computeGearLabel,
  computeWetTractionMultiplier,
  expDamp,
  solvePlanarVehicleStep,
  solveWheelSuspension,
  type VehicleControlInput,
} from './vehicleMath';

export interface VehicleTelemetry {
  speedMs: number;
  speedKmh: number;
  gear: string;
  distanceMeters: number;
  isBraking: boolean;
  steerSmoothed: number;
  accelLoad: number;
  driftFactor: number;
  inPuddle: boolean;
}

const _quat = new THREE.Quaternion();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _rayOrigin = new THREE.Vector3();

// Equilibrium chassis COM height when 4 raycast springs balance 9.81 m/s² gravity
const EQUILIBRIUM_COMPRESSION = 9.81 / VEHICLE_CONFIG.suspensionStiffness;
const EQUILIBRIUM_HIT_OFFSET = Math.max(
  0.04,
  VEHICLE_CONFIG.suspensionRestLength - EQUILIBRIUM_COMPRESSION,
);
const EQUILIBRIUM_BODY_Y = VEHICLE_CONFIG.wheelRadius + EQUILIBRIUM_HIT_OFFSET;

const CORNER_OFFSETS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -0.92, z: -1.36 }, // FL
  { x: 0.92, z: -1.36 },  // FR
  { x: -0.94, z: 1.38 },  // RL
  { x: 0.94, z: 1.38 },   // RR
];

export class VehicleController {
  public readonly body: RAPIER.RigidBody;
  public readonly visual: VehicleVisualRig;

  private readonly spawn = VEHICLE_CONFIG.spawnPosition;
  private prevForwardSpeed = 0;
  private smoothedSteer = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private distanceMeters = 0;
  private lastPosX: number = VEHICLE_CONFIG.spawnPosition.x;
  private lastPosZ: number = VEHICLE_CONFIG.spawnPosition.z;
  private totalRebasedDeltaZ = 0;
  private currentForwardSpeed = 0;
  private isBraking = false;
  private currentThrottle = 0;
  private driftFactor = 0;
  private inPuddle = false;
  private brakeHeat = 0;
  private wheelCompressions: [number, number, number, number] = [
    EQUILIBRIUM_COMPRESSION,
    EQUILIBRIUM_COMPRESSION,
    EQUILIBRIUM_COMPRESSION,
    EQUILIBRIUM_COMPRESSION,
  ];
  private wheelDrops: [number, number, number, number] = [0, 0, 0, 0];

  constructor(
    private readonly rapier: typeof RAPIER,
    private readonly world: RAPIER.World,
    scene: THREE.Scene,
    heroCoupeTemplate: THREE.Group,
    isSoftwareGl = false,
  ) {
    const bodyDesc = this.rapier.RigidBodyDesc.dynamic()
      .setTranslation(this.spawn.x, EQUILIBRIUM_BODY_Y, this.spawn.z)
      .setLinearDamping(0.06)
      .setAngularDamping(2.0)
      .enabledRotations(false, true, false);

    this.body = this.world.createRigidBody(bodyDesc);
    this.world.createCollider(
      this.rapier.ColliderDesc.cuboid(
        VEHICLE_CONFIG.halfWidth,
        0.34,
        VEHICLE_CONFIG.halfLength,
      )
        .setDensity(1.5)
        .setFriction(0.14)
        .setRestitution(0.1),
      this.body,
    );

    this.visual = createVehicleVisual(heroCoupeTemplate, isSoftwareGl);
    scene.add(this.visual.root);
    this.syncVisual(0);
  }

  public stepPhysics(input: VehicleControlInput, dt: number, rainIntensity = 0.75): void {
    const p = this.body.translation();
    const q = this.body.rotation();
    _quat.set(q.x, q.y, q.z, q.w);

    _forward.set(0, 0, -1).applyQuaternion(_quat).setY(0).normalize();
    _right.set(1, 0, 0).applyQuaternion(_quat).setY(0).normalize();

    const rawVel = this.body.linvel();
    _vel.set(rawVel.x, rawVel.y, rawVel.z);

    // 4-corner Rapier raycast suspension probes
    const maxRayDist = VEHICLE_CONFIG.suspensionRestLength + VEHICLE_CONFIG.wheelRadius + 0.15;
    let totalSpringAccel = 0;
    let groundedCount = 0;

    for (let i = 0; i < 4; i++) {
      const c = CORNER_OFFSETS[i];
      _rayOrigin.set(c.x, 0, c.z).applyQuaternion(_quat).add(p as THREE.Vector3);
      const ray = new this.rapier.Ray(
        { x: _rayOrigin.x, y: _rayOrigin.y, z: _rayOrigin.z },
        { x: 0, y: -1, z: 0 },
      );
      const hit = this.world.castRay(
        ray,
        maxRayDist,
        true,
        undefined,
        undefined,
        undefined,
        this.body,
      );
      const sample = solveWheelSuspension(
        hit ? hit.timeOfImpact : null,
        VEHICLE_CONFIG.wheelRadius,
        VEHICLE_CONFIG.suspensionRestLength,
        this.wheelCompressions[i],
        VEHICLE_CONFIG.suspensionStiffness,
        VEHICLE_CONFIG.suspensionDamping,
        dt,
      );
      this.wheelCompressions[i] = sample.compression;
      this.wheelDrops[i] = sample.wheelDropOffset - EQUILIBRIUM_HIT_OFFSET;
      if (sample.grounded) {
        totalSpringAccel += sample.springAccel;
        groundedCount++;
      }
    }

    const avgSpringAccel = totalSpringAccel / 4;
    const groundedGrip = groundedCount > 0 ? Math.max(0.45, groundedCount / 4) : 0.12;

    // Sample world-consistent wet-road & puddle traction loss
    const stableWorldZ = p.z - this.totalRebasedDeltaZ;
    const puddleFactor =
      Math.sin(p.x * 0.28 + stableWorldZ * 0.14) * Math.cos(stableWorldZ * 0.08 - p.x * 0.15);
    this.inPuddle = puddleFactor > 0.32 && rainIntensity > 0.12;
    const wetGrip = computeWetTractionMultiplier(rainIntensity, this.inPuddle);

    const forwardSpeed = _vel.dot(_forward);
    const lateralSpeed = _vel.dot(_right);

    this.smoothedSteer = expDamp(this.smoothedSteer, input.steer, 10, dt);
    this.currentThrottle = input.throttle;

    const step = solvePlanarVehicleStep(
      { forwardSpeed, lateralSpeed },
      {
        throttle: input.throttle,
        brake: input.brake,
        steer: this.smoothedSteer,
        handbrake: input.handbrake,
      },
      dt,
      groundedGrip * wetGrip,
    );

    this.currentForwardSpeed = step.nextForwardSpeed;
    this.isBraking = step.isBrakingLights;
    this.driftFactor = expDamp(this.driftFactor, step.driftFactor, 12, dt);

    // Accumulate and cool brake rotor thermal glow during heavy stops at speed
    const speedAbs = Math.abs(step.nextForwardSpeed);
    const heating = step.isBrakingLights && speedAbs > 7.5 ? Math.min(1, speedAbs / 32) : 0;
    this.brakeHeat = expDamp(this.brakeHeat, heating, heating > this.brakeHeat ? 2.6 : 0.75, dt);

    const nextVx = _forward.x * step.nextForwardSpeed + _right.x * step.nextLateralSpeed;
    const nextVz = _forward.z * step.nextForwardSpeed + _right.z * step.nextLateralSpeed;

    let nextVy = rawVel.y;
    if (groundedCount > 0) {
      nextVy += (avgSpringAccel - 9.81) * dt;
      nextVy = expDamp(nextVy, 0, 2.2, dt);
    }

    this.body.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true);

    const curAng = this.body.angvel();
    const dampedYawRate = expDamp(curAng.y, step.yawRate, 18, dt);
    this.body.setAngvel({ x: 0, y: dampedYawRate, z: 0 }, true);

    const longAccel = (step.nextForwardSpeed - this.prevForwardSpeed) / Math.max(dt, 1 / 120);
    this.prevForwardSpeed = step.nextForwardSpeed;
    const latAccel = step.yawRate * step.nextForwardSpeed;
    const { targetPitch, targetRoll } = computeDynamicLoadTransfer(longAccel, latAccel);

    this.bodyPitch = expDamp(this.bodyPitch, targetPitch, 9, dt);
    this.bodyRoll = expDamp(this.bodyRoll, targetRoll, 9, dt);

    this.visual.setBrakeIntensity(step.isBrakingLights, step.isReversing);
    this.visual.setBrakeGlow(this.brakeHeat);
  }

  public syncVisual(dt: number): void {
    const p = this.body.translation();
    const q = this.body.rotation();

    this.visual.root.position.set(p.x, Math.max(0, p.y - EQUILIBRIUM_BODY_Y), p.z);
    this.visual.root.quaternion.set(q.x, q.y, q.z, q.w);

    const stepDist = Math.hypot(p.x - this.lastPosX, p.z - this.lastPosZ);
    if (stepDist < 12) {
      this.distanceMeters += stepDist;
    }
    this.lastPosX = p.x;
    this.lastPosZ = p.z;

    this.visual.updateMotion(
      this.currentForwardSpeed,
      this.smoothedSteer,
      this.bodyPitch,
      this.bodyRoll,
      dt,
      this.wheelDrops,
    );
  }

  public rebase(deltaZ: number): void {
    this.totalRebasedDeltaZ += deltaZ;
    const p = this.body.translation();
    this.body.setTranslation({ x: p.x, y: p.y, z: p.z + deltaZ }, true);
    this.lastPosZ += deltaZ;
    this.visual.root.position.z += deltaZ;
  }

  public reset(): void {
    this.totalRebasedDeltaZ = 0;
    this.body.setTranslation({ x: this.spawn.x, y: EQUILIBRIUM_BODY_Y, z: this.spawn.z }, true);
    _euler.set(0, VEHICLE_CONFIG.spawnYaw, 0);
    _quat.setFromEuler(_euler);
    this.body.setRotation({ x: _quat.x, y: _quat.y, z: _quat.z, w: _quat.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);

    this.prevForwardSpeed = 0;
    this.currentForwardSpeed = 0;
    this.smoothedSteer = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.driftFactor = 0;
    this.inPuddle = false;
    this.brakeHeat = 0;
    this.wheelCompressions = [
      EQUILIBRIUM_COMPRESSION,
      EQUILIBRIUM_COMPRESSION,
      EQUILIBRIUM_COMPRESSION,
      EQUILIBRIUM_COMPRESSION,
    ];
    this.wheelDrops = [0, 0, 0, 0];
    this.distanceMeters = 0;
    this.lastPosX = this.spawn.x;
    this.lastPosZ = this.spawn.z;
    this.isBraking = false;
    this.visual.setBrakeIntensity(false, false);
    this.visual.setBrakeGlow(0);
    this.syncVisual(0);
  }

  public getTelemetry(): VehicleTelemetry {
    const speedMs = Math.abs(this.currentForwardSpeed);
    const speedKmh = Math.round(speedMs * 3.6);
    return {
      speedMs,
      speedKmh,
      gear: computeGearLabel(this.currentForwardSpeed, this.currentThrottle),
      distanceMeters: Math.round(this.distanceMeters),
      isBraking: this.isBraking,
      steerSmoothed: this.smoothedSteer,
      accelLoad: this.bodyPitch,
      driftFactor: this.driftFactor,
      inPuddle: this.inPuddle,
    };
  }

  public getPosition(): { x: number; y: number; z: number } {
    const p = this.body.translation();
    return { x: p.x, y: p.y, z: p.z };
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.visual.root);
    this.visual.dispose();
    this.world.removeRigidBody(this.body);
  }
}
