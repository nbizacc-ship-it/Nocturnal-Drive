import * as THREE from 'three';
import { enhanceHeroCoupeScene, type HeroCoupeEnhancementHandle } from '../../assets/heroCoupeSetup';

export interface VehicleVisualRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  headlightSpot: THREE.SpotLight;
  updateEnvironment: (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void;
  setBrakeIntensity: (braking: boolean, reversing: boolean) => void;
  setBrakeGlow: (heat01: number) => void;
  updateMotion: (
    forwardSpeed: number,
    steerInput: number,
    accelPitch: number,
    rollAngle: number,
    dt: number,
    wheelDrops?: [number, number, number, number],
  ) => void;
  dispose: () => void;
}

interface AttachedWheelRig {
  knuckle: THREE.Group;
  spinGroup: THREE.Group;
  restY: number;
  radius: number;
  isFront: boolean;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.54)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.translate(64, 128);
  ctx.scale(1, 2.0);
  ctx.translate(-64, -128);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Wraps the transformed `/game-assets/vehicles/hero_coupe.glb` model into a physically
 * articulated vehicle rig with:
 * - Layered automotive clearcoat paint & tinted glass fed by live CubeCamera city reflections
 * - Independent 4-wheel steering knuckles & rolling hubs (with non-spinning brake calipers)
 * - Calibrated dual xenon headlight projection + rear crimson brake glow + contact shadow disc
 */
export function createVehicleVisual(
  heroCoupeTemplate: THREE.Group,
  isSoftwareGl = false,
): VehicleVisualRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const coupeInstance = heroCoupeTemplate.clone(true);
  chassisGroup.add(coupeInstance);
  root.updateMatrixWorld(true);

  // Dynamic CubeCamera capturing real surrounding city neon, streetlights, HDRI & storm flashes
  const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(isSoftwareGl ? 64 : 256, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const cubeCamera = new THREE.CubeCamera(0.35, 200, cubeRenderTarget);
  disposables.push(cubeRenderTarget);

  const heroHandle: HeroCoupeEnhancementHandle = enhanceHeroCoupeScene(coupeInstance, {
    paintPresetId: 'midnight_graphite',
    enableShadows: !isSoftwareGl,
    envMapIntensity: 0.96,
    wetClearcoatDroplets: true,
  });
  disposables.push(heroHandle);

  // Bind live CubeCamera reflection texture onto bodywork paint & glazing on hardware GPUs;
  // on SwiftShader software WebGL, let materials sample the loaded modern_buildings_night_2k.hdr PMREM directly.
  if (!isSoftwareGl) {
    const applyCubeEnv = (meshes: THREE.Mesh[]) => {
      for (const m of meshes) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.envMap = cubeRenderTarget.texture;
            mat.needsUpdate = true;
          }
        }
      }
    };
    applyCubeEnv(heroHandle.paintMeshes);
    applyCubeEnv(heroHandle.accentMeshes);
    coupeInstance.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat?.name === 'AutomotiveTintedGlass' && mat instanceof THREE.MeshStandardMaterial) {
          mat.envMap = cubeRenderTarget.texture;
          mat.needsUpdate = true;
        }
      }
    });
  }

  // Detach the 4 wheel assemblies from the chassis so each wheel can spin, steer, and track suspension drop
  const wheelEntries = [
    { node: heroHandle.wheelNodes.frontLeft, isFront: true },
    { node: heroHandle.wheelNodes.frontRight, isFront: true },
    { node: heroHandle.wheelNodes.rearLeft, isFront: false },
    { node: heroHandle.wheelNodes.rearRight, isFront: false },
  ];

  const wheels: AttachedWheelRig[] = [];
  const wheelBox = new THREE.Box3();
  const wheelCenter = new THREE.Vector3();
  const wheelSize = new THREE.Vector3();

  for (const entry of wheelEntries) {
    if (!entry.node) continue;
    root.updateMatrixWorld(true);
    wheelBox.setFromObject(entry.node);
    if (wheelBox.isEmpty()) continue;

    wheelBox.getCenter(wheelCenter);
    wheelBox.getSize(wheelSize);
    const radius = Math.max(0.28, wheelSize.y * 0.5);

    const knuckle = new THREE.Group();
    knuckle.position.copy(wheelCenter);
    root.add(knuckle);
    knuckle.updateMatrixWorld(true);

    // Move stationary brake calipers directly onto the knuckle before moving the spinning wheel node
    const brakePads: THREE.Object3D[] = [];
    entry.node.traverse((child) => {
      if (child !== entry.node && /BrakePad/i.test(child.name)) {
        brakePads.push(child);
      }
    });
    for (const pad of brakePads) {
      knuckle.attach(pad);
    }

    const spinGroup = new THREE.Group();
    knuckle.add(spinGroup);
    spinGroup.updateMatrixWorld(true);
    spinGroup.attach(entry.node);

    wheels.push({
      knuckle,
      spinGroup,
      restY: wheelCenter.y,
      radius,
      isFront: entry.isFront,
    });
  }

  // Forward xenon headlight SpotLight beam onto wet tarmac ahead (-Z forward)
  const headlightSpot = new THREE.SpotLight(0xd9e9ff, 19, 94, Math.PI / 4.6, 0.62, 1.45);
  headlightSpot.position.set(0, 0.56, -2.14);
  headlightSpot.target.position.set(0, -0.35, -36);
  chassisGroup.add(headlightSpot);
  chassisGroup.add(headlightSpot.target);

  // Subtle rear crimson brake ground glow light (+Z rear)
  const tailGlowLight = new THREE.PointLight(0xff102c, 2.3, 7.2, 1.65);
  tailGlowLight.position.set(0, 0.56, 2.38);
  chassisGroup.add(tailGlowLight);

  // Grounded contact shadow disc beneath tires & sills
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(2.85, 5.15);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.015, 0);
  root.add(shadowPlane);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  return {
    root,
    chassisGroup,
    headlightSpot,
    updateEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
      const prevVis = root.visible;
      root.visible = false;
      cubeCamera.position.set(root.position.x, root.position.y + 0.72, root.position.z);
      cubeCamera.update(renderer, scene);
      root.visible = prevVis;
    },
    setBrakeIntensity(braking: boolean, reversing: boolean) {
      heroHandle.setBrakeIntensity(braking, reversing);
      tailGlowLight.intensity = braking ? 5.0 : 2.3;
    },
    setBrakeGlow(heat01: number) {
      heroHandle.setBrakeGlow(heat01);
    },
    updateMotion(forwardSpeed, steerInput, accelPitch, rollAngle, dt, wheelDrops) {
      const targetSteerAngle = -steerInput * 0.42;
      for (let i = 0; i < wheels.length; i++) {
        const w = wheels[i];
        const spinDelta = -(forwardSpeed / w.radius) * dt;
        w.spinGroup.rotation.x += spinDelta;
        if (w.isFront) {
          w.knuckle.rotation.y = targetSteerAngle;
        }
        if (wheelDrops) {
          const clampedDrop = THREE.MathUtils.clamp(wheelDrops[i] ?? 0, -0.1, 0.14);
          w.knuckle.position.y = w.restY - clampedDrop;
        }
      }
      chassisGroup.rotation.x = accelPitch;
      chassisGroup.rotation.z = rollAngle;
    },
    dispose() {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
