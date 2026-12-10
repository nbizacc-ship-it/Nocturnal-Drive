import * as THREE from 'three';
import { CAMERA_CONFIG, type CameraMode } from '../config';
import { expDamp } from './vehicleMath';

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _localOffset = new THREE.Vector3();
const _localLook = new THREE.Vector3();

export class ChaseCamera {
  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private currentFov: number = CAMERA_CONFIG.baseFov;
  private lateralSway = 0;
  private titleOrbitAngle = -0.52;
  private inspectOrbitAngle = 0.58;
  private lastMode: CameraMode | null = null;
  private initialized = false;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  public snapToChase(target: THREE.Object3D): void {
    _localOffset
      .set(CAMERA_CONFIG.chaseOffset.x, CAMERA_CONFIG.chaseOffset.y, CAMERA_CONFIG.chaseOffset.z)
      .applyQuaternion(target.quaternion)
      .add(target.position);

    _localLook
      .set(
        CAMERA_CONFIG.chaseLookAhead.x,
        CAMERA_CONFIG.chaseLookAhead.y,
        CAMERA_CONFIG.chaseLookAhead.z,
      )
      .applyQuaternion(target.quaternion)
      .add(target.position);

    this.currentPos.copy(_localOffset);
    this.currentLook.copy(_localLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.currentFov = CAMERA_CONFIG.baseFov;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.lastMode = 'chase';
    this.initialized = true;
  }

  public rebase(deltaZ: number): void {
    this.currentPos.z += deltaZ;
    this.currentLook.z += deltaZ;
    this.camera.position.z += deltaZ;
  }

  public updateTitleShowcase(target: THREE.Object3D, dt: number): void {
    this.titleOrbitAngle -= dt * 0.08;
    const radius = 5.1;
    const x = target.position.x + Math.sin(this.titleOrbitAngle) * radius;
    const z = target.position.z + Math.cos(this.titleOrbitAngle) * radius;
    const y = target.position.y + 1.35;

    _desiredPos.set(x, y, z);
    _desiredLook.set(target.position.x + 0.35, target.position.y + 0.62, target.position.z - 0.6);

    if (!this.initialized) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.initialized = true;
    } else {
      this.currentPos.x = expDamp(this.currentPos.x, _desiredPos.x, 4, dt);
      this.currentPos.y = expDamp(this.currentPos.y, _desiredPos.y, 4, dt);
      this.currentPos.z = expDamp(this.currentPos.z, _desiredPos.z, 4, dt);
      this.currentLook.x = expDamp(this.currentLook.x, _desiredLook.x, 6, dt);
      this.currentLook.y = expDamp(this.currentLook.y, _desiredLook.y, 6, dt);
      this.currentLook.z = expDamp(this.currentLook.z, _desiredLook.z, 6, dt);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public updateDriving(
    target: THREE.Object3D,
    mode: CameraMode,
    speedMs: number,
    steerSmoothed: number,
    cameraShake: boolean,
    dt: number,
  ): void {
    const speedNorm = THREE.MathUtils.clamp(speedMs / 45, 0, 1);
    const modeChanged = this.lastMode !== mode;
    this.lastMode = mode;

    if (mode === 'hood') {
      _localOffset
        .set(CAMERA_CONFIG.hoodOffset.x, CAMERA_CONFIG.hoodOffset.y, CAMERA_CONFIG.hoodOffset.z)
        .applyQuaternion(target.quaternion)
        .add(target.position);

      _localLook
        .set(
          CAMERA_CONFIG.hoodLookAhead.x,
          CAMERA_CONFIG.hoodLookAhead.y,
          CAMERA_CONFIG.hoodLookAhead.z,
        )
        .applyQuaternion(target.quaternion)
        .add(target.position);

      this.currentPos.copy(_localOffset);
      this.currentLook.copy(_localLook);
    } else if (mode === 'orbit') {
      this.inspectOrbitAngle += dt * 0.24;
      const r = 4.65;
      _localOffset
        .set(
          Math.sin(this.inspectOrbitAngle) * r,
          1.26,
          -Math.cos(this.inspectOrbitAngle) * r,
        )
        .applyQuaternion(target.quaternion)
        .add(target.position);
      _desiredLook.set(target.position.x, target.position.y + 0.56, target.position.z);

      if (modeChanged) {
        this.currentPos.copy(_localOffset);
        this.currentLook.copy(_desiredLook);
      } else {
        this.currentPos.x = expDamp(this.currentPos.x, _localOffset.x, 8, dt);
        this.currentPos.y = expDamp(this.currentPos.y, _localOffset.y, 8, dt);
        this.currentPos.z = expDamp(this.currentPos.z, _localOffset.z, 8, dt);
        this.currentLook.x = expDamp(this.currentLook.x, _desiredLook.x, 10, dt);
        this.currentLook.y = expDamp(this.currentLook.y, _desiredLook.y, 10, dt);
        this.currentLook.z = expDamp(this.currentLook.z, _desiredLook.z, 10, dt);
      }
    } else {
      const targetSway = -steerSmoothed * CAMERA_CONFIG.lateralSway * (0.35 + speedNorm);
      this.lateralSway = expDamp(this.lateralSway, targetSway, 7.5, dt);

      const speedLagZ = speedNorm * 0.6;
      _localOffset
        .set(
          CAMERA_CONFIG.chaseOffset.x + this.lateralSway,
          CAMERA_CONFIG.chaseOffset.y,
          CAMERA_CONFIG.chaseOffset.z + speedLagZ,
        )
        .applyQuaternion(target.quaternion)
        .add(target.position);

      _localLook
        .set(
          CAMERA_CONFIG.chaseLookAhead.x + this.lateralSway * 0.35,
          CAMERA_CONFIG.chaseLookAhead.y,
          CAMERA_CONFIG.chaseLookAhead.z,
        )
        .applyQuaternion(target.quaternion)
        .add(target.position);

      if (!this.initialized) {
        this.currentPos.copy(_localOffset);
        this.currentLook.copy(_localLook);
        this.initialized = true;
      } else {
        this.currentPos.x = expDamp(
          this.currentPos.x,
          _localOffset.x,
          CAMERA_CONFIG.positionDamping,
          dt,
        );
        this.currentPos.y = expDamp(
          this.currentPos.y,
          _localOffset.y,
          CAMERA_CONFIG.positionDamping,
          dt,
        );
        this.currentPos.z = expDamp(
          this.currentPos.z,
          _localOffset.z,
          CAMERA_CONFIG.positionDamping,
          dt,
        );

        this.currentLook.x = expDamp(
          this.currentLook.x,
          _localLook.x,
          CAMERA_CONFIG.lookDamping,
          dt,
        );
        this.currentLook.y = expDamp(
          this.currentLook.y,
          _localLook.y,
          CAMERA_CONFIG.lookDamping,
          dt,
        );
        this.currentLook.z = expDamp(
          this.currentLook.z,
          _localLook.z,
          CAMERA_CONFIG.lookDamping,
          dt,
        );
      }
    }

    const targetFov = CAMERA_CONFIG.baseFov + speedNorm * CAMERA_CONFIG.maxSpeedFovBonus;
    this.currentFov = expDamp(this.currentFov, targetFov, 5, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    if (cameraShake && mode === 'chase' && speedNorm > 0.35) {
      const microJitter = (speedNorm - 0.35) * 0.011;
      const t = performance.now() * 0.025;
      this.camera.position.y += Math.sin(t) * microJitter;
      this.camera.position.x += Math.cos(t * 1.37) * microJitter * 0.6;
    }

    this.camera.lookAt(this.currentLook);
  }
}
