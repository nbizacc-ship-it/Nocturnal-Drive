import * as THREE from 'three';

const SKID_POOL_SIZE = 260;

const _leftOff = new THREE.Vector3();
const _rightOff = new THREE.Vector3();
const _leftPos = new THREE.Vector3();
const _rightPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export interface SkidMarksSystem {
  update: (
    carPos: THREE.Vector3,
    carQuat: THREE.Quaternion,
    speedMs: number,
    driftFactor: number,
    isBraking: boolean,
  ) => void;
  rebase: (deltaZ: number) => void;
  reset: () => void;
  dispose: () => void;
}

/**
 * Pooled dual rear-tire wet-tarmac skid trail system laid flush above puddles
 * when drifting or braking hard at speed, supporting atomic floating-origin rebasing.
 */
export function createSkidMarksSystem(scene: THREE.Scene): SkidMarksSystem {
  const geo = new THREE.PlaneGeometry(0.28, 0.95);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    color: 0x05070b,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const inst = new THREE.InstancedMesh(geo, mat, SKID_POOL_SIZE);
  inst.frustumCulled = false;

  const entries = Array.from({ length: SKID_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    z: 0,
    yaw: 0,
    scaleZ: 1,
  }));

  const hideAll = () => {
    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      entries[i].active = false;
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  };
  hideAll();

  scene.add(inst);

  let cursor = 0;
  let hasPrev = false;
  const prevLeft = new THREE.Vector3();
  const prevRight = new THREE.Vector3();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function stampPair(
    lx: number,
    lz: number,
    rx: number,
    rz: number,
    yaw: number,
    lenScale: number,
  ) {
    for (const [px, pz] of [
      [lx, lz],
      [rx, rz],
    ]) {
      const slot = entries[cursor];
      cursor = (cursor + 1) % SKID_POOL_SIZE;
      slot.active = true;
      slot.x = px;
      slot.z = pz;
      slot.yaw = yaw;
      slot.scaleZ = lenScale;

      _dummy.position.set(px, 0.019, pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, lenScale);
      _dummy.updateMatrix();
      inst.setMatrixAt(cursor === 0 ? SKID_POOL_SIZE - 1 : cursor - 1, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  return {
    update(carPos, carQuat, speedMs, driftFactor, isBraking) {
      const shouldMark = speedMs > 5.5 && (driftFactor > 0.28 || (isBraking && speedMs > 14));
      if (!shouldMark) {
        hasPrev = false;
        return;
      }

      _leftOff.set(-0.92, 0.02, 1.38).applyQuaternion(carQuat);
      _rightOff.set(0.92, 0.02, 1.38).applyQuaternion(carQuat);
      _leftPos.copy(carPos).add(_leftOff);
      _rightPos.copy(carPos).add(_rightOff);

      if (!hasPrev) {
        prevLeft.copy(_leftPos);
        prevRight.copy(_rightPos);
        hasPrev = true;
        return;
      }

      const dist = Math.hypot(_leftPos.x - prevLeft.x, _leftPos.z - prevLeft.z);
      if (dist < 0.65) return;

      _euler.setFromQuaternion(carQuat, 'YXZ');
      const lenScale = Math.min(2.2, Math.max(0.9, dist * 1.15));
      stampPair(_leftPos.x, _leftPos.z, _rightPos.x, _rightPos.z, _euler.y, lenScale);
      prevLeft.copy(_leftPos);
      prevRight.copy(_rightPos);
    },
    rebase(deltaZ) {
      hasPrev = false;
      for (let i = 0; i < SKID_POOL_SIZE; i++) {
        const e = entries[i];
        if (!e.active) continue;
        e.z += deltaZ;
        _dummy.position.set(e.x, 0.019, e.z);
        _dummy.rotation.set(0, e.yaw, 0);
        _dummy.scale.set(1, 1, e.scaleZ);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    },
    reset() {
      hasPrev = false;
      hideAll();
    },
    dispose() {
      scene.remove(inst);
      geo.dispose();
      mat.dispose();
    },
  };
}
