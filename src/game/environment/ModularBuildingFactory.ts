import * as THREE from 'three';
import { addInstancedGlbToGroup, type LoadedGameAssets } from '../assets/GameAssetLoader';
import { ROAD_CONFIG } from '../config';
import type { ArchitecturalTextureSet } from './ArchitecturalTextures';

export interface BuildingLightAnchor {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
}

export interface ArchitectureChunk {
  group: THREE.Group;
  detailGroup: THREE.Group;
  zMid: number;
  halfSpan: number;
}

export interface ModularArchitectureResult {
  storefrontLights: BuildingLightAnchor[];
  chunks: ArchitectureChunk[];
  dispose: () => void;
}

export interface CityBlockSpan {
  zStart: number; // northernmost (less negative) Z edge
  zEnd: number;   // southernmost (more negative) Z edge
  district: 'commercial' | 'mixed' | 'industrial';
}

export const CROSS_STREET_ZS = [-32, -128, -256, -390] as const;
export const CROSS_STREET_HALF_WIDTH = 11;

export const CITY_BLOCKS: CityBlockSpan[] = [
  { zStart: 36, zEnd: -21, district: 'commercial' },
  { zStart: -43, zEnd: -117, district: 'commercial' },
  { zStart: -139, zEnd: -245, district: 'industrial' },
  { zStart: -267, zEnd: -379, district: 'mixed' },
  { zStart: -401, zEnd: -520, district: 'commercial' },
  { zStart: -535, zEnd: -680, district: 'industrial' },
  { zStart: -695, zEnd: -880, district: 'mixed' },
];

function loadSurfacePbr(
  loader: THREE.TextureLoader,
  folder: string,
  prefix: string,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  options: { colorHex?: number; emission?: boolean; metalness?: boolean; roughness?: number } = {},
): THREE.MeshStandardMaterial {
  const wrap = (tex: THREE.Texture, srgb: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = anisotropy;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  const params: THREE.MeshStandardMaterialParameters = {
    color: options.colorHex ?? 0xffffff,
    map: wrap(loader.load(`${folder}/${prefix}_2K-JPG_Color.jpg`), true),
    normalMap: wrap(loader.load(`${folder}/${prefix}_2K-JPG_NormalGL.jpg`), false),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: wrap(loader.load(`${folder}/${prefix}_2K-JPG_Roughness.jpg`), false),
    roughness: options.roughness ?? 0.82,
    metalness: options.metalness ? 0.45 : 0.06,
  };

  if (options.emission) {
    params.emissiveMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_Emission.jpg`), true);
    params.emissive = new THREE.Color(0xffe6bd);
    params.emissiveIntensity = 1.15;
  }
  if (options.metalness) {
    params.metalnessMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_Metalness.jpg`), false);
  }

  return new THREE.MeshStandardMaterial(params);
}

function disposeMaterialAndMaps(mat: THREE.Material): void {
  for (const key of Object.keys(mat)) {
    const val = (mat as unknown as Record<string, unknown>)[key];
    if (val && (val as THREE.Texture).isTexture) {
      (val as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

function createNightCalibratedMaterialMap(
  template: THREE.Object3D,
  albedoScale: number,
  envScale: number,
  disposables: Array<{ dispose: () => void }>,
): Map<THREE.Material, THREE.Material> {
  const map = new Map<THREE.Material, THREE.Material>();
  template.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || map.has(m)) continue;
      if (m instanceof THREE.MeshStandardMaterial) {
        const cloned = m.clone();
        cloned.color.multiplyScalar(albedoScale);
        cloned.envMapIntensity = envScale;
        if (cloned.emissive && cloned.emissiveIntensity > 0) {
          cloned.emissiveIntensity *= 0.85;
        }
        map.set(m, cloned);
        disposables.push(cloned);
      }
    }
  });
  return map;
}

function addNightInstancedGlb(
  parent: THREE.Group,
  template: THREE.Object3D,
  matrices: THREE.Matrix4[],
  albedoScale: number,
  envScale: number,
  disposables: Array<{ dispose: () => void }>,
  options: { castShadow?: boolean; receiveShadow?: boolean } = {},
): void {
  if (matrices.length === 0) return;
  const matMap = createNightCalibratedMaterialMap(template, albedoScale, envScale, disposables);
  const insts = addInstancedGlbToGroup(parent, template, matrices, options);
  for (const inst of insts) {
    const orig = inst.material;
    if (Array.isArray(orig)) {
      inst.material = orig.map((m) => matMap.get(m) ?? m);
    } else if (orig) {
      inst.material = matMap.get(orig) ?? orig;
    }
  }
}

/**
 * Builds connected downtown commercial, mixed-use, and industrial city blocks from real
 * transformed Phase 2A GLBs chunked per city block so visibility culling keeps GPU/SwiftShader
 * draw budgets tight regardless of corridor length.
 */
export function buildModularArchitecture(
  parent: THREE.Group,
  assets: LoadedGameAssets,
  textures: ArchitecturalTextureSet,
  sidewalkWidth: number,
  maxAniso: number,
  isSoftwareGl = false,
): ModularArchitectureResult {
  const disposables: Array<{ dispose: () => void }> = [];
  const storefrontLights: BuildingLightAnchor[] = [];
  const chunks: ArchitectureChunk[] = [];
  const texLoader = new THREE.TextureLoader();

  const brickMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/concrete/Bricks089',
    'Bricks089',
    4,
    3,
    maxAniso,
    { colorHex: 0x262c36, roughness: 0.90 },
  );
  const concreteMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/concrete/Concrete049',
    'Concrete049',
    3,
    3,
    maxAniso,
    { colorHex: 0x222832, roughness: 0.88 },
  );
  const facadeWarmMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/glass/Facade017',
    'Facade017',
    2,
    2,
    maxAniso,
    { colorHex: 0x6b778a, emission: true, roughness: 0.28 },
  );
  facadeWarmMat.emissiveIntensity = 0.72;
  const facadeCoolMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/glass/Facade009',
    'Facade009',
    2,
    2,
    maxAniso,
    { colorHex: 0x5c6d82, emission: true, metalness: true, roughness: 0.26 },
  );
  facadeCoolMat.emissiveIntensity = 0.68;
  const darkRoofMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.82,
    metalness: 0.18,
  });

  const signMaterials = textures.signs.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 1.05,
        roughness: 0.28,
        metalness: 0.12,
      }),
  );

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const bezelGeo = new THREE.BoxGeometry(5.8, 1.04, 0.16);
  const faceGeo = new THREE.BoxGeometry(5.55, 0.88, 0.19);

  disposables.push(
    { dispose: () => disposeMaterialAndMaps(brickMat) },
    { dispose: () => disposeMaterialAndMaps(concreteMat) },
    { dispose: () => disposeMaterialAndMaps(facadeWarmMat) },
    { dispose: () => disposeMaterialAndMaps(facadeCoolMat) },
    darkRoofMat,
    unitBoxGeo,
    bezelGeo,
    faceGeo,
    ...signMaterials,
  );

  const dummy = new THREE.Object3D();
  const pushTrs = (
    arr: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    ry: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  const faceOffset = ROAD_CONFIG.width / 2 + sidewalkWidth + 0.35;
  const signColors = [0xf59e0b, 0x22c55e, 0x38bdf8, 0xfbbf24, 0xf43f5e];
  let signCounter = 0;

  for (let bIdx = 0; bIdx < CITY_BLOCKS.length; bIdx++) {
    const block = CITY_BLOCKS[bIdx];
    const spanLen = block.zStart - block.zEnd;
    const zMid = (block.zStart + block.zEnd) * 0.5;

    const blockGroup = new THREE.Group();
    const detailGroup = new THREE.Group();
    blockGroup.add(detailGroup);
    parent.add(blockGroup);

    const storefrontMats: THREE.Matrix4[] = [];
    const tallAptMats: THREE.Matrix4[] = [];
    const cornerAptMats: THREE.Matrix4[] = [];
    const factoryMats: THREE.Matrix4[] = [];
    const fireEscapeMats: THREE.Matrix4[] = [];
    const airconMats: THREE.Matrix4[] = [];
    const airductMats: THREE.Matrix4[] = [];
    const shutterDoorMats: THREE.Matrix4[] = [];
    const shutterWinMats: THREE.Matrix4[] = [];
    const cctvMats: THREE.Matrix4[] = [];
    const wallLampMats: THREE.Matrix4[] = [];

    const brickCoreBoxes: THREE.Matrix4[] = [];
    const concreteCoreBoxes: THREE.Matrix4[] = [];
    const parapetBoxes: THREE.Matrix4[] = [];
    const warmWindowBacks: THREE.Matrix4[] = [];
    const coolWindowBacks: THREE.Matrix4[] = [];

    for (const side of [-1, 1] as const) {
      const faceX = side * faceOffset;
      const yawToRoad = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      const effectiveZEnd = bIdx === 1 && side === 1 ? -96 : block.zEnd;
      const effectiveSpan = block.zStart - effectiveZEnd;
      if (effectiveSpan < 10) continue;

      let curZ = block.zStart;
      let baySlot = 0;

      while (curZ - effectiveZEnd >= 8.5) {
        const remaining = curZ - effectiveZEnd;
        const isFirstCorner = baySlot === 0 && bIdx > 0 && block.district !== 'industrial';
        const isLastCorner = remaining < 12.5 && block.district !== 'industrial' && bIdx < CITY_BLOCKS.length - 1;

        if (isFirstCorner) {
          const bayLen = 6.4;
          const bayCenterZ = curZ - bayLen / 2;
          const cornerYaw = side === -1 ? Math.PI / 2 : 0;
          pushTrs(cornerAptMats, faceX + side * 1.1, 0, bayCenterZ, cornerYaw);
          pushTrs(brickCoreBoxes, faceX + side * 9.2, 5.65, bayCenterZ, 0, 12.6, 11.2, bayLen - 1.2);
          pushTrs(warmWindowBacks, faceX + side * 0.72, 5.7, bayCenterZ, 0, 0.14, 10.4, bayLen - 1.1);
          curZ -= bayLen;
          baySlot++;
          continue;
        }

        if (isLastCorner && remaining >= 7.0) {
          const bayLen = Math.min(6.4, remaining);
          const bayCenterZ = curZ - bayLen / 2;
          const cornerYaw = side === -1 ? 0 : -Math.PI / 2;
          pushTrs(cornerAptMats, faceX + side * 1.1, 0, bayCenterZ, cornerYaw);
          pushTrs(brickCoreBoxes, faceX + side * 9.2, 5.65, bayCenterZ, 0, 12.6, 11.2, bayLen - 1.2);
          pushTrs(coolWindowBacks, faceX + side * 0.72, 5.7, bayCenterZ, 0, 0.14, 10.4, bayLen - 1.1);
          curZ -= bayLen;
          baySlot++;
          continue;
        }

        // Keep detailed GLB facades on blocks 0..4, use PBR textured cores on far horizon blocks 5..6
        const useDetailedGlbs = bIdx <= 4;

        const useFactory =
          block.district === 'industrial' ||
          (block.district === 'mixed' && baySlot % 3 === 1 && remaining >= 12);

        if (useFactory && remaining >= 11.6) {
          const bayLen = 12.0;
          const bayCenterZ = curZ - bayLen / 2;
          if (useDetailedGlbs) {
            pushTrs(factoryMats, faceX, 0, bayCenterZ, yawToRoad);
            if (baySlot % 2 === 0) {
              pushTrs(airductMats, faceX + side * 2.2, 10.95, bayCenterZ - 1.5, yawToRoad, 1.35, 1.35, 1.35);
              pushTrs(cctvMats, faceX - side * 0.25, 4.3, bayCenterZ + 4.8, yawToRoad, 1.15, 1.15, 1.15);
            } else {
              pushTrs(airconMats, faceX - side * 0.18, 5.2, bayCenterZ + 3.2, yawToRoad, 1.1, 1.1, 1.1);
            }
          }
          pushTrs(concreteCoreBoxes, faceX + side * 9.5, 5.45, bayCenterZ, 0, 18.2, 10.9, bayLen - 0.15);
          pushTrs(parapetBoxes, faceX + side * 9.5, 11.15, bayCenterZ, 0, 18.5, 0.55, bayLen + 0.1);
          pushTrs(coolWindowBacks, faceX + side * 0.48, 5.6, bayCenterZ, 0, 0.12, 9.6, bayLen - 0.8);
          curZ -= bayLen;
          baySlot++;
          continue;
        }

        const useTall =
          (block.district === 'commercial' && (baySlot + (side > 0 ? 1 : 0)) % 2 === 1) ||
          (block.district === 'mixed' && baySlot % 2 === 0);

        if (useTall && remaining >= 9.0) {
          const bayLen = 9.0;
          const bayCenterZ = curZ - bayLen / 2;
          if (useDetailedGlbs) {
            pushTrs(tallAptMats, faceX, 0, bayCenterZ, yawToRoad);
            if (baySlot === 1 && bIdx < 4) {
              pushTrs(fireEscapeMats, faceX - side * 0.72, 0.85, bayCenterZ, yawToRoad, 0.92, 0.92, 0.92);
            }
            if (baySlot % 2 === 1) {
              pushTrs(airconMats, faceX - side * 0.18, 6.2, bayCenterZ - 2.6, yawToRoad, 1.0, 1.0, 1.0);
            }
            if (baySlot % 3 === 0) {
              pushTrs(shutterDoorMats, faceX - side * 0.16, 0, bayCenterZ - 2.1, yawToRoad, 1.1, 1.1, 1.1);
              pushTrs(shutterWinMats, faceX - side * 0.16, 0.75, bayCenterZ + 1.8, yawToRoad, 1.15, 1.15, 1.15);
            }
          }
          pushTrs(concreteCoreBoxes, faceX + side * 9.2, 7.15, bayCenterZ, 0, 17.6, 14.3, bayLen - 0.12);
          pushTrs(parapetBoxes, faceX + side * 9.2, 14.48, bayCenterZ, 0, 17.9, 0.55, bayLen + 0.1);
          pushTrs(
            baySlot % 2 === 0 ? warmWindowBacks : coolWindowBacks,
            faceX + side * 0.42,
            7.1,
            bayCenterZ,
            0,
            0.12,
            13.2,
            bayLen - 0.6,
          );
          curZ -= bayLen;
          baySlot++;
          continue;
        }

        const bayLen = Math.min(9.71, remaining);
        const sx = bayLen / 9.71;
        const bayCenterZ = curZ - bayLen / 2;
        if (useDetailedGlbs) {
          pushTrs(storefrontMats, faceX, 0, bayCenterZ, yawToRoad, sx, 1, 1);
          if (baySlot % 2 === 0) {
            pushTrs(wallLampMats, faceX - side * 0.25, 3.65, bayCenterZ + bayLen * 0.36, yawToRoad, 1.35, 1.35, 1.35);
          } else {
            pushTrs(shutterWinMats, faceX - side * 0.16, 0.72, bayCenterZ, yawToRoad, 1.12, 1.12, 1.12);
          }
        }
        pushTrs(brickCoreBoxes, faceX + side * 8.6, 5.68, bayCenterZ, 0, 16.4, 11.35, bayLen - 0.12);
        pushTrs(parapetBoxes, faceX + side * 8.6, 11.55, bayCenterZ, 0, 16.7, 0.52, bayLen + 0.1);
        pushTrs(
          (baySlot + bIdx) % 2 === 0 ? warmWindowBacks : coolWindowBacks,
          faceX + side * 0.45,
          5.65,
          bayCenterZ,
          0,
          0.12,
          10.4,
          bayLen - 0.65,
        );

        if (bIdx < 5) {
          const sIdx = signCounter % signMaterials.length;
          const frame = new THREE.Mesh(bezelGeo, darkRoofMat);
          frame.position.set(faceX - side * 0.42, 4.18, bayCenterZ);
          frame.rotation.y = yawToRoad;
          blockGroup.add(frame);

          const sign = new THREE.Mesh(faceGeo, signMaterials[sIdx]);
          sign.position.set(faceX - side * 0.42, 4.18, bayCenterZ);
          sign.rotation.y = yawToRoad;
          blockGroup.add(sign);

          if (bIdx < 3) {
            storefrontLights.push({
              x: faceX - side * 2.4,
              y: 4.7,
              z: bayCenterZ,
              color: signColors[sIdx],
              intensity: 2.8,
            });
          }
          signCounter++;
        }

        curZ -= bayLen;
        baySlot++;
      }

      // Cross-street flanking return facades along open intersections
      if (bIdx < CROSS_STREET_ZS.length) {
        const crossZ = CROSS_STREET_ZS[bIdx];
        const steps = isSoftwareGl ? 1 : 2;
        for (const sideDir of [-1, 1] as const) {
          const edgeZ = crossZ + sideDir * (CROSS_STREET_HALF_WIDTH + 0.4);
          const faceCrossYaw = sideDir === 1 ? Math.PI : 0;
          for (let step = 0; step < steps; step++) {
            const cx = faceX + side * (8 + step * 9.6);
            pushTrs(step % 2 === 0 ? storefrontMats : tallAptMats, cx, 0, edgeZ, faceCrossYaw);
            pushTrs(brickCoreBoxes, cx, 5.7, edgeZ + sideDir * 7.8, 0, 8.8, 11.2, 13.4);
            pushTrs(warmWindowBacks, cx, 5.6, edgeZ + sideDir * 0.48, 0, 8.4, 10.0, 0.12);
          }
        }
      }
    }

    if (spanLen > 24 && bIdx < 4) {
      for (const side of [-1, 1] as const) {
        pushTrs(coolWindowBacks, side * 66, 13, zMid, 0, 22, 26, spanLen * 0.54);
      }
    }

    addNightInstancedGlb(blockGroup, assets.apartmentsStorefront, storefrontMats, 0.42, 0.36, disposables, {
      castShadow: true,
      receiveShadow: true,
    });
    addNightInstancedGlb(blockGroup, assets.apartmentsTall, tallAptMats, 0.36, 0.34, disposables, {
      castShadow: true,
      receiveShadow: true,
    });
    addNightInstancedGlb(blockGroup, assets.apartmentsCorner, cornerAptMats, 0.40, 0.36, disposables, {
      castShadow: true,
      receiveShadow: true,
    });
    addNightInstancedGlb(blockGroup, assets.factoryIndustrial, factoryMats, 0.44, 0.36, disposables, {
      castShadow: true,
      receiveShadow: true,
    });

    addNightInstancedGlb(detailGroup, assets.fireEscape, fireEscapeMats, 0.46, 0.42, disposables, { receiveShadow: true });
    addNightInstancedGlb(detailGroup, assets.airconUnit, airconMats, 0.45, 0.38, disposables, { receiveShadow: true });
    addNightInstancedGlb(detailGroup, assets.airductRun, airductMats, 0.45, 0.40, disposables, { receiveShadow: true });
    addNightInstancedGlb(detailGroup, assets.rollershutterDoor, shutterDoorMats, 0.34, 0.35, disposables, { receiveShadow: true });
    addNightInstancedGlb(detailGroup, assets.rollershutterWindow, shutterWinMats, 0.34, 0.35, disposables, { receiveShadow: true });
    addNightInstancedGlb(detailGroup, assets.securityCamera, cctvMats, 0.50, 0.40, disposables, { receiveShadow: false });
    addNightInstancedGlb(detailGroup, assets.streetLamp02, wallLampMats, 0.55, 0.45, disposables, { receiveShadow: false });

    const commitBoxes = (matrices: THREE.Matrix4[], mat: THREE.Material, receiveShadow: boolean) => {
      if (matrices.length === 0) return;
      const inst = new THREE.InstancedMesh(unitBoxGeo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.receiveShadow = receiveShadow;
      blockGroup.add(inst);
    };

    commitBoxes(brickCoreBoxes, brickMat, true);
    commitBoxes(concreteCoreBoxes, concreteMat, true);
    commitBoxes(parapetBoxes, darkRoofMat, false);
    commitBoxes(warmWindowBacks, facadeWarmMat, false);
    commitBoxes(coolWindowBacks, facadeCoolMat, false);

    chunks.push({
      group: blockGroup,
      detailGroup,
      zMid,
      halfSpan: spanLen * 0.5,
    });
  }

  return {
    storefrontLights,
    chunks,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
