import * as THREE from 'three';
import {
  HERO_PAINT_PRESETS,
  type AutomotivePaintPreset,
  createLayeredAutomotivePaintMaterial,
  createMetallicFlakeNormalMap,
  createTintedAutomotiveGlassMaterial,
  createWetClearcoatNormalMap,
} from './gameMaterials';

export interface HeroCoupeEnhancementHandle {
  paintMeshes: THREE.Mesh[];
  accentMeshes: THREE.Mesh[];
  wheelNodes: {
    frontLeft: THREE.Object3D | null;
    frontRight: THREE.Object3D | null;
    rearLeft: THREE.Object3D | null;
    rearRight: THREE.Object3D | null;
  };
  setPaintPreset: (presetId: AutomotivePaintPreset['id']) => void;
  setBrakeIntensity: (braking: boolean, reversing?: boolean, brakeHeat?: number) => void;
  dispose: () => void;
}

export interface HeroCoupeSetupOptions {
  paintPresetId?: AutomotivePaintPreset['id'];
  enableShadows?: boolean;
  envMapIntensity?: number;
  wetClearcoatDroplets?: boolean;
}

/**
 * Enhances a loaded `hero_coupe.glb` scene graph with layered clearcoat paint,
 * automotive glass, calibrated HDR LED headlights/taillights, and glowing brake rotors.
 */
export function enhanceHeroCoupeScene(
  root: THREE.Object3D,
  options: HeroCoupeSetupOptions = {},
): HeroCoupeEnhancementHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const flakeNormal = createMetallicFlakeNormalMap();
  disposables.push(flakeNormal);

  const dropletNormal = options.wetClearcoatDroplets !== false ? createWetClearcoatNormalMap() : undefined;
  if (dropletNormal) disposables.push(dropletNormal);

  const preset = HERO_PAINT_PRESETS[options.paintPresetId ?? 'midnight_graphite'];
  const paint1Mat = createLayeredAutomotivePaintMaterial(preset, {
    isAccent: false,
    flakeNormal,
    dropletNormal,
    envMapIntensity: options.envMapIntensity ?? 1.48,
  });
  const paint2Mat = createLayeredAutomotivePaintMaterial(preset, {
    isAccent: true,
    flakeNormal,
    dropletNormal,
    envMapIntensity: (options.envMapIntensity ?? 1.48) * 0.92,
  });
  const glassMat = createTintedAutomotiveGlassMaterial();
  const headlightMat = new THREE.MeshStandardMaterial({
    name: 'HeroHeadlightLED',
    color: 0xdbeeff,
    emissive: 0xdbeeff,
    emissiveIntensity: 3.1,
    roughness: 0.12,
    metalness: 0.1,
  });
  const brakelightMat = new THREE.MeshStandardMaterial({
    name: 'HeroBrakelightLED',
    color: 0x3b0308,
    emissive: 0xff1628,
    emissiveIntensity: 2.3,
    roughness: 0.14,
    metalness: 0.08,
  });
  const signalMat = new THREE.MeshStandardMaterial({
    name: 'HeroSignallightLED',
    color: 0x402004,
    emissive: 0xff8a14,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  const licenseMat = new THREE.MeshStandardMaterial({
    name: 'HeroCleanLicensePlate',
    color: 0x0b0e14,
    metalness: 0.65,
    roughness: 0.34,
  });
  const brakeRotorMats: THREE.MeshStandardMaterial[] = [];

  disposables.push(paint1Mat, paint2Mat, glassMat, headlightMat, brakelightMat, signalMat, licenseMat);

  const paintMeshes: THREE.Mesh[] = [];
  const accentMeshes: THREE.Mesh[] = [];
  const enableShadows = options.enableShadows ?? false;

  root.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const mesh = node as THREE.Mesh;
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMaterials = materials.map((mat) => {
      if (!mat) return mat;
      const n = mat.name || '';
      if (n.startsWith('Paint 1')) {
        paintMeshes.push(mesh);
        return paint1Mat;
      }
      if (n.startsWith('Paint 2')) {
        accentMeshes.push(mesh);
        return paint2Mat;
      }
      if (n === 'Glass') {
        mesh.renderOrder = 2;
        return glassMat;
      }
      if (n === 'Headlight') return headlightMat;
      if (n === 'Brakelight') return brakelightMat;
      if (n === 'Signallight') return signalMat;
      if (n === 'License') return licenseMat;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (n === 'Rim2' || n === 'Rim1') {
          mat.metalness = n === 'Rim2' ? 0.92 : 0.45;
          mat.roughness = n === 'Rim2' ? 0.18 : 0.34;
          mat.envMapIntensity = 1.45;
        } else if (n === 'Tireside' || n === 'Tiretread') {
          mat.metalness = 0.02;
          mat.roughness = 0.84;
        } else if (n === 'Brake' || /Brake|Rotor|Disc/i.test(n)) {
          const rotorMat = mat.clone();
          rotorMat.color.setHex(0xb81424);
          rotorMat.metalness = 0.52;
          rotorMat.roughness = 0.28;
          rotorMat.emissive.setHex(0xff3b0a);
          rotorMat.emissiveIntensity = 0;
          brakeRotorMats.push(rotorMat);
          disposables.push(rotorMat);
          return rotorMat;
        }
      }
      return mat;
    });

    mesh.material = Array.isArray(mesh.material) ? nextMaterials : nextMaterials[0];
  });

  const findNode = (name: string) => root.getObjectByName(name) ?? null;
  const wheelNodes = {
    frontLeft: findNode('WheelFrontL'),
    frontRight: findNode('WheelFrontR'),
    rearLeft: findNode('WheelRearL'),
    rearRight: findNode('WheelRearR'),
  };

  return {
    paintMeshes,
    accentMeshes,
    wheelNodes,
    setPaintPreset(presetId) {
      const next = HERO_PAINT_PRESETS[presetId];
      if (!next) return;
      paint1Mat.color.setHex(next.baseColorHex);
      paint1Mat.metalness = next.metalness;
      paint1Mat.roughness = next.roughness;
      paint1Mat.clearcoat = next.clearcoat;
      paint1Mat.clearcoatRoughness = next.clearcoatRoughness;
      paint1Mat.ior = next.ior;
      paint1Mat.specularColor.setHex(next.specularColorHex);

      paint2Mat.color.setHex(next.accentColorHex);
      paint2Mat.metalness = Math.max(0.38, next.metalness - 0.1);
      paint2Mat.roughness = Math.min(0.38, next.roughness + 0.06);
      paint2Mat.specularColor.setHex(next.specularColorHex);
    },
    setBrakeIntensity(braking, reversing = false, brakeHeat = 0) {
      brakelightMat.emissiveIntensity = braking ? 4.6 : 2.3;
      headlightMat.emissiveIntensity = reversing ? 2.4 : 3.1;
      const heatGlow = Math.max(0, Math.min(1, brakeHeat)) * 3.8;
      for (const rotor of brakeRotorMats) {
        rotor.emissiveIntensity = heatGlow;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
