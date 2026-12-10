import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import {
  addInstancedGlbToGroup,
  cloneModelSharingResources,
  type LoadedGameAssets,
} from '../assets/GameAssetLoader';
import { ROAD_CONFIG } from '../config';
import { createArchitecturalTextures } from './ArchitecturalTextures';
import {
  createGasStationLandmark,
  createOverpassLandmark,
  createSuspensionBridgeChunk,
  type LandmarkAssetsContext,
} from './LandmarksBuilder';
import { createWetAsphaltSystem, type WetAsphaltSystem } from './WetAsphaltMaterial';
import { resolveCircuitChunkSpec, type CircuitChunkSpec } from './WorldCircuit';

interface ChunkLightSource {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
}

interface MountedChunk {
  spec: CircuitChunkSpec;
  group: THREE.Group;
  detailGroup: THREE.Group;
  lights: ChunkLightSource[];
  colliders: RAPIER.RigidBody[];
  disposables: Array<{ dispose: () => void }>;
}

export interface WorldStreamer {
  group: THREE.Group;
  roadMesh: THREE.Mesh;
  wetAsphalt: WetAsphaltSystem;
  reflectionSkipObjects: THREE.Object3D[];
  getWorldOriginZ: () => number;
  getCurrentDistrictLabel: (carZ: number) => string;
  update: (
    carZ: number,
    elapsedTime: number,
    rainIntensity: number,
    maxDynamicLights: number,
  ) => void;
  rebase: (deltaZ: number) => void;
  reset: () => void;
  dispose: () => void;
}

function loadTiledPbr(
  loader: THREE.TextureLoader,
  folder: string,
  prefix: string,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  colorHex: number,
  roughness: number,
  hasNormalAndRoughness = true,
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
    color: colorHex,
    map: wrap(loader.load(`${folder}/${prefix}_2K-JPG_Color.jpg`), true),
    aoMap: wrap(loader.load(`${folder}/${prefix}_2K-JPG_AmbientOcclusion.jpg`), false),
    roughness,
    metalness: 0.06,
    envMapIntensity: 0.22,
  };
  if (hasNormalAndRoughness) {
    params.normalMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_NormalGL.jpg`), false);
    params.normalScale = new THREE.Vector2(0.85, 0.85);
    params.roughnessMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_Roughness.jpg`), false);
  }
  return new THREE.MeshStandardMaterial(params);
}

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
    roughness: options.roughness ?? 0.84,
    metalness: options.metalness ? 0.42 : 0.06,
    envMapIntensity: 0.25,
  };

  if (options.emission) {
    params.emissiveMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_Emission.jpg`), true);
    params.emissive = new THREE.Color(0xffe6bd);
    params.emissiveIntensity = 0.72;
  }
  if (options.metalness) {
    params.metalnessMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_Metalness.jpg`), false);
  }

  return new THREE.MeshStandardMaterial(params);
}

function disposeMatAndMaps(mat: THREE.Material): void {
  for (const key of Object.keys(mat)) {
    const val = (mat as unknown as Record<string, unknown>)[key];
    if (val && (val as THREE.Texture).isTexture) {
      (val as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

function createNightMaterialMap(
  template: THREE.Object3D,
  albedoScale: number,
  envScale: number,
  sharedDisposables: Array<{ dispose: () => void }>,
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
          cloned.emissiveIntensity *= 0.82;
        }
        map.set(m, cloned);
        sharedDisposables.push(cloned);
      }
    }
  });
  return map;
}

/**
 * Rolling 64m-chunk nocturnal metropolis streamer supporting the 120 km circuit
 * with dynamic Rapier fixed colliders, landmark canopies/overpasses/bridges,
 * dark obsidian wet asphalt, and atomic floating-origin rebasing.
 */
export function createWorldStreamer(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  assets: LoadedGameAssets,
  world: RAPIER.World,
  RAPIERModule: typeof RAPIER,
  isSoftwareGl = false,
): WorldStreamer {
  const group = new THREE.Group();
  const sharedDisposables: Array<{ dispose: () => void }> = [];

  const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
  const textures = createArchitecturalTextures(maxAniso);
  sharedDisposables.push(textures);

  const wetAsphalt = createWetAsphaltSystem(
    renderer,
    isSoftwareGl ? 256 : 512,
    isSoftwareGl ? 144 : 288,
    maxAniso,
  );
  sharedDisposables.push(wetAsphalt);

  const texLoader = new THREE.TextureLoader();
  // Darkened nocturnal sidewalk & curb materials to eliminate grey washout under glare
  const sidewalkMat = loadTiledPbr(
    texLoader,
    '/assets/textures/concrete/PavingStones153',
    'PavingStones153',
    2,
    8,
    maxAniso,
    0x141820,
    0.76,
    false,
  );
  sidewalkMat.envMapIntensity = 0.18;

  const concreteMat = loadTiledPbr(
    texLoader,
    '/assets/textures/concrete/Concrete049',
    'Concrete049',
    2,
    6,
    maxAniso,
    0x1b2029,
    0.86,
  );
  concreteMat.envMapIntensity = 0.24;

  const crossAsphaltMat = loadTiledPbr(
    texLoader,
    '/assets/textures/asphalt/Road012A',
    'Road012A',
    2,
    4,
    maxAniso,
    0x0d1117,
    0.64,
  );
  crossAsphaltMat.envMapIntensity = 0.26;

  const brickMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/concrete/Bricks089',
    'Bricks089',
    4,
    3,
    maxAniso,
    { colorHex: 0x212731, roughness: 0.9 },
  );
  const facadeWarmMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/glass/Facade017',
    'Facade017',
    2,
    2,
    maxAniso,
    { colorHex: 0x626f82, emission: true, roughness: 0.3 },
  );
  const facadeCoolMat = loadSurfacePbr(
    texLoader,
    '/assets/textures/glass/Facade009',
    'Facade009',
    2,
    2,
    maxAniso,
    { colorHex: 0x56667c, emission: true, metalness: true, roughness: 0.28 },
  );
  const darkRoofMat = new THREE.MeshStandardMaterial({
    color: 0x090c11,
    roughness: 0.85,
    metalness: 0.16,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    roughness: 0.48,
    metalness: 0.72,
  });

  // Matte readable store signs (prevents emissive blowout to solid white)
  const signMaterials = textures.signs.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        color: 0xb8c4d4,
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.88,
        roughness: 0.72,
        metalness: 0.04,
      }),
  );

  // Vibrant cobalt/magenta/cyan/amber neon trim strips for puddle reflections
  const neonTrimSpecs = [
    { color: 0x2563eb, hex: 0x2563eb },
    { color: 0xe11d48, hex: 0xe11d48 },
    { color: 0x06b6d4, hex: 0x06b6d4 },
    { color: 0xf59e0b, hex: 0xf59e0b },
  ];
  const neonTrimMats = neonTrimSpecs.map(
    (spec) =>
      new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.hex,
        emissiveIntensity: 3.1,
        roughness: 0.2,
      }),
  );

  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x8f9fb5,
    roughness: 0.45,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const medianMat = new THREE.MeshStandardMaterial({
    color: 0xc28328,
    roughness: 0.42,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xffc878,
    emissive: 0xffa73b,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const haloMat = new THREE.SpriteMaterial({
    map: textures.haloSprite,
    color: 0xffcf94,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const signalGreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x22c55e,
    emissiveIntensity: 2.5,
  });
  const signalRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 2.3,
  });
  const parkedTailMat = new THREE.MeshStandardMaterial({
    color: 0x45060b,
    emissive: 0xff1c35,
    emissiveIntensity: 1.9,
  });
  const skyTowerMat = new THREE.MeshStandardMaterial({
    color: 0x0c111b,
    map: textures.concrete.map,
    roughness: 0.82,
    metalness: 0.18,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2238,
    emissiveIntensity: 3.2,
  });

  // Shared geometries
  const CHUNK_LEN = ROAD_CONFIG.chunkLength; // 64m
  const ROAD_SPAN = 960;
  const roadGeo = new THREE.PlaneGeometry(ROAD_CONFIG.width, ROAD_SPAN, 1, 1);
  const apronGeo = new THREE.PlaneGeometry(460, ROAD_SPAN + 220);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x04060b,
    roughness: 0.92,
    metalness: 0.04,
  });
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const dashGeo = new THREE.PlaneGeometry(0.15, 3.1);
  const medianGeo = new THREE.PlaneGeometry(0.13, CHUNK_LEN);
  const studGeo = new THREE.BoxGeometry(0.12, 0.025, 0.16);
  const crossRoadGeo = new THREE.PlaneGeometry(92, 22);
  const crossStripeGeo = new THREE.PlaneGeometry(0.55, 2.6);
  const stopBarGeo = new THREE.PlaneGeometry(8.2, 0.35);
  const gantryPostGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.8, 8);
  const gantryBeamGeo = new THREE.BoxGeometry(19.6, 0.24, 0.24);
  const signalBoxGeo = new THREE.BoxGeometry(0.36, 0.96, 0.32);
  const signalLensGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10);
  signalLensGeo.rotateX(Math.PI / 2);
  const bezelGeo = new THREE.BoxGeometry(5.8, 1.04, 0.16);
  const faceGeo = new THREE.BoxGeometry(5.55, 0.88, 0.19);
  const neonBarGeo = new THREE.BoxGeometry(8.4, 0.12, 0.14);
  const parkedTailGeo = new THREE.BoxGeometry(0.32, 0.09, 0.06);
  const beaconGeo = new THREE.SphereGeometry(0.42, 6, 6);

  sharedDisposables.push(
    { dispose: () => disposeMatAndMaps(sidewalkMat) },
    { dispose: () => disposeMatAndMaps(concreteMat) },
    { dispose: () => disposeMatAndMaps(crossAsphaltMat) },
    { dispose: () => disposeMatAndMaps(brickMat) },
    { dispose: () => disposeMatAndMaps(facadeWarmMat) },
    { dispose: () => disposeMatAndMaps(facadeCoolMat) },
    darkRoofMat,
    darkSteelMat,
    dashMat,
    medianMat,
    studMat,
    haloMat,
    signalGreenMat,
    signalRedMat,
    parkedTailMat,
    skyTowerMat,
    beaconMat,
    apronMat,
    roadGeo,
    apronGeo,
    unitBoxGeo,
    dashGeo,
    medianGeo,
    studGeo,
    crossRoadGeo,
    crossStripeGeo,
    stopBarGeo,
    gantryPostGeo,
    gantryBeamGeo,
    signalBoxGeo,
    signalLensGeo,
    bezelGeo,
    faceGeo,
    neonBarGeo,
    parkedTailGeo,
    beaconGeo,
    ...signMaterials,
    ...neonTrimMats,
  );

  // Night-calibrated material maps shared across chunks
  const glbMatMaps = {
    storefront: createNightMaterialMap(assets.apartmentsStorefront, 0.40, 0.34, sharedDisposables),
    tall: createNightMaterialMap(assets.apartmentsTall, 0.35, 0.32, sharedDisposables),
    corner: createNightMaterialMap(assets.apartmentsCorner, 0.38, 0.34, sharedDisposables),
    factory: createNightMaterialMap(assets.factoryIndustrial, 0.42, 0.34, sharedDisposables),
    fireEscape: createNightMaterialMap(assets.fireEscape, 0.45, 0.38, sharedDisposables),
    aircon: createNightMaterialMap(assets.airconUnit, 0.44, 0.36, sharedDisposables),
    airduct: createNightMaterialMap(assets.airductRun, 0.44, 0.38, sharedDisposables),
    shutterDoor: createNightMaterialMap(assets.rollershutterDoor, 0.34, 0.32, sharedDisposables),
    shutterWin: createNightMaterialMap(assets.rollershutterWindow, 0.34, 0.32, sharedDisposables),
    cctv: createNightMaterialMap(assets.securityCamera, 0.48, 0.36, sharedDisposables),
    wallLamp: createNightMaterialMap(assets.streetLamp02, 0.55, 0.42, sharedDisposables),
    lamp01: createNightMaterialMap(assets.streetLamp01, 0.50, 0.42, sharedDisposables),
    barrier: createNightMaterialMap(assets.concreteBarrier, 0.40, 0.32, sharedDisposables),
    flood: createNightMaterialMap(assets.floodLights, 0.46, 0.36, sharedDisposables),
    hydrant: createNightMaterialMap(assets.fireHydrant, 0.45, 0.38, sharedDisposables),
    utility: createNightMaterialMap(assets.utilityBox, 0.42, 0.36, sharedDisposables),
    trash: createNightMaterialMap(assets.metalTrashCan, 0.44, 0.36, sharedDisposables),
    manhole: createNightMaterialMap(assets.manholeCover, 0.40, 0.36, sharedDisposables),
    payphone: createNightMaterialMap(assets.koreanPayphone, 0.42, 0.38, sharedDisposables),
    palm: createNightMaterialMap(assets.palmTree, 0.22, 0.20, sharedDisposables),
  };

  // Continuous wet road & dark horizon apron following car Z smoothly
  const roadMesh = new THREE.Mesh(roadGeo, wetAsphalt.material);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -240);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.set(0, -0.08, -240);
  group.add(apronMesh);

  // Pooled dynamic PointLights leapfrogging near player vehicle
  const MAX_LIGHT_POOL = 6;
  const lightPool: THREE.PointLight[] = [];
  for (let i = 0; i < MAX_LIGHT_POOL; i++) {
    const pt = new THREE.PointLight(0xf3a34d, 11, 24, 1.7);
    pt.visible = false;
    group.add(pt);
    lightPool.push(pt);
  }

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

  const addInstancedMapped = (
    parent: THREE.Group,
    template: THREE.Object3D,
    matrices: THREE.Matrix4[],
    matMap: Map<THREE.Material, THREE.Material>,
    castShadow = false,
    receiveShadow = true,
  ): THREE.InstancedMesh[] => {
    if (matrices.length === 0) return [];
    const insts = addInstancedGlbToGroup(parent, template, matrices, {
      castShadow,
      receiveShadow,
    });
    for (const inst of insts) {
      const orig = inst.material;
      if (Array.isArray(orig)) {
        inst.material = orig.map((m) => matMap.get(m) ?? m);
      } else if (orig) {
        inst.material = matMap.get(orig) ?? orig;
      }
    }
    return insts;
  };

  const sidewalkW = 4.6;
  const sidewalkMeshW = 5.6;
  const faceOffset = ROAD_CONFIG.width / 2 + sidewalkW + 0.35;
  const signColors = [0xf59e0b, 0x22c55e, 0x38bdf8, 0xfbbf24, 0xf43f5e];
  const parkedTints = [0x141e30, 0x29151c, 0x13221d, 0x1e242f];

  const landmarkCtx: LandmarkAssetsContext = {
    concreteMat,
    darkSteelMat,
    martTexture: textures.storefrontInteriors[2],
    bridgeModel: assets.bridge01,
    disposables: sharedDisposables,
  };

  let worldOriginZ = 0;
  const mountedChunks = new Map<number, MountedChunk>();
  const reflectionSkipObjects: THREE.Object3D[] = [apronMesh];

  function rebuildSkipObjects(): void {
    reflectionSkipObjects.length = 0;
    reflectionSkipObjects.push(apronMesh);
    for (const chunk of mountedChunks.values()) {
      reflectionSkipObjects.push(chunk.detailGroup);
    }
  }

  function mountChunk(chunkIndex: number): void {
    if (mountedChunks.has(chunkIndex)) return;
    const spec = resolveCircuitChunkSpec(chunkIndex, worldOriginZ);
    const chunkGroup = new THREE.Group();
    const detailGroup = new THREE.Group();
    chunkGroup.add(detailGroup);
    const chunkDisposables: Array<{ dispose: () => void }> = [];
    const lights: ChunkLightSource[] = [];
    const colliders: RAPIER.RigidBody[] = [];

    const addFixedCollider = (
      x: number,
      y: number,
      z: number,
      hx: number,
      hy: number,
      hz: number,
    ) => {
      const body = world.createRigidBody(
        RAPIERModule.RigidBodyDesc.fixed().setTranslation(x, y, z),
      );
      world.createCollider(
        RAPIERModule.ColliderDesc.cuboid(hx, hy, hz)
          .setFriction(0.35)
          .setRestitution(0.2),
        body,
      );
      colliders.push(body);
    };

    // 1. Road markings & cat's-eye studs inside chunk [zEnd, zStart]
    const dashMats: THREE.Matrix4[] = [];
    const studMats: THREE.Matrix4[] = [];
    for (let offset = 4; offset < CHUNK_LEN; offset += 10.6) {
      const z = spec.zStart - offset;
      if (spec.hasIntersection && Math.abs(z - spec.zMid) < 12) continue;
      for (const lx of [-4.2, 4.2]) {
        dummy.position.set(lx, 0.015, z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dashMats.push(dummy.matrix.clone());
      }
      if (Math.round(offset) % 21 <= 10) {
        pushTrs(studMats, 0, 0.014, z, 0, 1, 1, 1);
      }
    }
    if (dashMats.length > 0) {
      const inst = new THREE.InstancedMesh(dashGeo, dashMat, dashMats.length);
      for (let i = 0; i < dashMats.length; i++) inst.setMatrixAt(i, dashMats[i]);
      inst.instanceMatrix.needsUpdate = true;
      chunkGroup.add(inst);
    }
    if (studMats.length > 0) {
      const inst = new THREE.InstancedMesh(studGeo, studMat, studMats.length);
      for (let i = 0; i < studMats.length; i++) inst.setMatrixAt(i, studMats[i]);
      inst.instanceMatrix.needsUpdate = true;
      chunkGroup.add(inst);
    }
    for (const mx of [-0.17, 0.17]) {
      const mLine = new THREE.Mesh(medianGeo, medianMat);
      mLine.rotation.x = -Math.PI / 2;
      mLine.position.set(mx, 0.015, spec.zMid);
      chunkGroup.add(mLine);
    }

    // 2. Bridge vs Street Sidewalks + Curbs + Colliders
    if (spec.district === 'bridge') {
      const bridgeNode = createSuspensionBridgeChunk(
        landmarkCtx,
        CHUNK_LEN,
        spec.zMid,
        spec.hasBridgePylon,
      );
      chunkGroup.add(bridgeNode);

      const barrierX = ROAD_CONFIG.width / 2 + 0.52;
      for (const side of [-1, 1] as const) {
        addFixedCollider(side * barrierX, 0.65, spec.zMid, 0.55, 0.9, CHUNK_LEN * 0.5);
      }
    } else {
      const swMats: THREE.Matrix4[] = [];
      const curbMats: THREE.Matrix4[] = [];

      if (spec.hasIntersection) {
        const armHalf = 11;
        const northSpan = spec.zStart - (spec.zMid + armHalf);
        const southSpan = spec.zMid - armHalf - spec.zEnd;
        const northMid = (spec.zStart + spec.zMid + armHalf) * 0.5;
        const southMid = (spec.zMid - armHalf + spec.zEnd) * 0.5;

        for (const side of [-1, 1] as const) {
          // Cross-street arm asphalt
          const arm = new THREE.Mesh(crossRoadGeo, crossAsphaltMat);
          arm.rotation.x = -Math.PI / 2;
          arm.position.set(side * (ROAD_CONFIG.width / 2 + 46), -0.005, spec.zMid);
          chunkGroup.add(arm);

          for (const [span, mid] of [
            [northSpan, northMid],
            [southSpan, southMid],
          ]) {
            if (span > 1) {
              pushTrs(swMats, side * (ROAD_CONFIG.width / 2 + sidewalkMeshW / 2), 0.08, mid, 0, sidewalkMeshW, 0.16, span);
              pushTrs(curbMats, side * (ROAD_CONFIG.width / 2 + 0.14), 0.1, mid, 0, 0.28, 0.2, span);
              addFixedCollider(side * (ROAD_CONFIG.width / 2 + 0.55), 0.6, mid, 0.55, 0.85, span * 0.5);
            }
          }

          // Cross-street curb edges & lateral barrier preventing escaping down cross-streets
          for (const edgeDir of [-1, 1] as const) {
            const ez = spec.zMid + edgeDir * (armHalf + 1.8);
            pushTrs(swMats, side * (ROAD_CONFIG.width / 2 + 25), 0.08, ez, 0, 46, 0.16, 3.6);
            pushTrs(curbMats, side * (ROAD_CONFIG.width / 2 + 25), 0.1, spec.zMid + edgeDir * (armHalf + 0.14), 0, 46, 0.2, 0.28);
          }
          addFixedCollider(side * (ROAD_CONFIG.width / 2 + 8), 0.65, spec.zMid, 0.6, 0.9, armHalf + 1);
        }

        // Crosswalk stripes & traffic light gantry
        for (const czOff of [-6.8, 6.8]) {
          for (let x = -7.5; x <= 7.5; x += 1.25) {
            const stripe = new THREE.Mesh(crossStripeGeo, dashMat);
            stripe.rotation.x = -Math.PI / 2;
            stripe.position.set(x, 0.016, spec.zMid + czOff);
            chunkGroup.add(stripe);
          }
        }
        const stopN = new THREE.Mesh(stopBarGeo, dashMat);
        stopN.rotation.x = -Math.PI / 2;
        stopN.position.set(4.5, 0.016, spec.zMid + 9.2);
        const stopS = new THREE.Mesh(stopBarGeo, dashMat);
        stopS.rotation.x = -Math.PI / 2;
        stopS.position.set(-4.5, 0.016, spec.zMid - 9.2);
        chunkGroup.add(stopN, stopS);

        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(gantryPostGeo, darkSteelMat);
          post.position.set(side * (ROAD_CONFIG.width / 2 + 0.75), 3.4, spec.zMid + 7.6);
          chunkGroup.add(post);
        }
        const beam = new THREE.Mesh(gantryBeamGeo, darkSteelMat);
        beam.position.set(0, 6.55, spec.zMid + 7.6);
        chunkGroup.add(beam);

        const isGreen = Math.abs(spec.normalizedIndex) % 2 === 0;
        for (const hx of [-4.2, 0.0, 4.2]) {
          const housing = new THREE.Mesh(signalBoxGeo, darkSteelMat);
          housing.position.set(hx, 6.1, spec.zMid + 7.6);
          const lens = new THREE.Mesh(signalLensGeo, isGreen ? signalGreenMat : signalRedMat);
          lens.position.set(hx, isGreen ? 5.82 : 6.36, spec.zMid + 7.76);
          chunkGroup.add(housing, lens);
        }
      } else {
        for (const side of [-1, 1] as const) {
          pushTrs(swMats, side * (ROAD_CONFIG.width / 2 + sidewalkMeshW / 2), 0.08, spec.zMid, 0, sidewalkMeshW, 0.16, CHUNK_LEN);
          pushTrs(curbMats, side * (ROAD_CONFIG.width / 2 + 0.14), 0.1, spec.zMid, 0, 0.28, 0.2, CHUNK_LEN);
          addFixedCollider(side * (ROAD_CONFIG.width / 2 + 0.55), 0.6, spec.zMid, 0.55, 0.85, CHUNK_LEN * 0.5);
        }
      }

      if (swMats.length > 0) {
        const swInst = new THREE.InstancedMesh(unitBoxGeo, sidewalkMat, swMats.length);
        for (let i = 0; i < swMats.length; i++) swInst.setMatrixAt(i, swMats[i]);
        swInst.instanceMatrix.needsUpdate = true;
        swInst.receiveShadow = true;
        chunkGroup.add(swInst);
      }
      if (curbMats.length > 0) {
        const curbInst = new THREE.InstancedMesh(unitBoxGeo, concreteMat, curbMats.length);
        for (let i = 0; i < curbMats.length; i++) curbInst.setMatrixAt(i, curbMats[i]);
        curbInst.instanceMatrix.needsUpdate = true;
        curbInst.receiveShadow = true;
        chunkGroup.add(curbInst);
      }
    }

    // 3. Street Lamps along every chunk
    const lampMats: THREE.Matrix4[] = [];
    for (let z = spec.zStart - 10; z >= spec.zEnd + 10; z -= ROAD_CONFIG.lampSpacing) {
      if (spec.hasIntersection && Math.abs(z - spec.zMid) < 12) continue;
      for (const side of [-1, 1] as const) {
        const px = side * (ROAD_CONFIG.width / 2 + 0.65);
        pushTrs(lampMats, px, spec.district === 'bridge' ? 0.02 : 0.16, z, side === -1 ? 0 : Math.PI, 1.68, 1.68, 1.68);
        const halo = new THREE.Sprite(haloMat);
        halo.position.set(px - side * 0.4, 6.35, z);
        halo.scale.set(4.0, 4.0, 1);
        detailGroup.add(halo);
        lights.push({ x: px - side * 0.6, y: 6.5, z, color: 0xf3a34d, intensity: 3.1 });
      }
    }
    addInstancedMapped(chunkGroup, assets.streetLamp01, lampMats, glbMatMaps.lamp01, false, true);

    // 4. District Architecture, Props, Palms, Landmarks & Parked Coupes
    if (spec.district !== 'bridge') {
      const storefrontMats: THREE.Matrix4[] = [];
      const tallAptMats: THREE.Matrix4[] = [];
      const cornerAptMats: THREE.Matrix4[] = [];
      const factoryMats: THREE.Matrix4[] = [];
      const fireEscapeMats: THREE.Matrix4[] = [];
      const airconMats: THREE.Matrix4[] = [];
      const airductMats: THREE.Matrix4[] = [];
      const shutterDoorMats: THREE.Matrix4[] = [];
      const shutterWinMats: THREE.Matrix4[] = [];
      const wallLampMats: THREE.Matrix4[] = [];
      const barrierMats: THREE.Matrix4[] = [];
      const floodMats: THREE.Matrix4[] = [];
      const hydrantMats: THREE.Matrix4[] = [];
      const utilityMats: THREE.Matrix4[] = [];
      const trashMats: THREE.Matrix4[] = [];
      const manholeMats: THREE.Matrix4[] = [];
      const payphoneMats: THREE.Matrix4[] = [];
      const palmMats: THREE.Matrix4[] = [];

      const brickCoreBoxes: THREE.Matrix4[] = [];
      const concreteCoreBoxes: THREE.Matrix4[] = [];
      const parapetBoxes: THREE.Matrix4[] = [];
      const warmWindowBacks: THREE.Matrix4[] = [];
      const coolWindowBacks: THREE.Matrix4[] = [];

      if (spec.district === 'freeway') {
        // Coastal Expressway: open shoulders, concrete Jersey barriers, coastal palms & distant skyline
        for (const side of [-1, 1] as const) {
          for (let bz = spec.zStart - 2; bz >= spec.zEnd + 2; bz -= 3.3) {
            pushTrs(barrierMats, side * (ROAD_CONFIG.width / 2 + 0.42), 0, bz, Math.PI / 2, 1, 1, 1);
          }
          for (let pz = spec.zStart - 12; pz >= spec.zEnd + 12; pz -= 24) {
            pushTrs(palmMats, side * (ROAD_CONFIG.width / 2 + 3.0), 0.16, pz, pz * 0.25, 1.95, 1.95, 1.95);
          }
        }
      } else {
        // Downtown Commercial or Harbor Industrial blocks
        for (const side of [-1, 1] as const) {
          const faceX = side * faceOffset;
          const yawToRoad = side === -1 ? Math.PI / 2 : -Math.PI / 2;

          // If this chunk hosts the Gas Station Canopy on the right side, leave plaza clearing!
          if (spec.hasGasStation && side === 1) {
            const station = createGasStationLandmark(landmarkCtx, 1, sidewalkW, spec.zMid);
            chunkGroup.add(station.group);
            lights.push(...station.lights);
            for (let bz = spec.zStart - 22; bz >= spec.zEnd + 22; bz -= 1.65) {
              pushTrs(barrierMats, ROAD_CONFIG.width / 2 + 0.42, 0, bz, Math.PI / 2, 1, 1, 1);
            }
            continue;
          }

          const bayCount = spec.hasIntersection ? 4 : 6;
          const bayStep = spec.hasIntersection ? 10.2 : 10.6;
          for (let b = 0; b < bayCount; b++) {
            const slotOffset = spec.hasIntersection
              ? b < 2
                ? -6 - b * bayStep
                : -38 - (b - 2) * bayStep
              : -5.3 - b * bayStep;
            const bayCenterZ = spec.zStart + slotOffset;

            if (spec.district === 'industrial') {
              pushTrs(factoryMats, faceX, 0, bayCenterZ, yawToRoad);
              pushTrs(concreteCoreBoxes, faceX + side * 9.5, 5.45, bayCenterZ, 0, 18.2, 10.9, 10.2);
              pushTrs(parapetBoxes, faceX + side * 9.5, 11.15, bayCenterZ, 0, 18.5, 0.55, 10.5);
              pushTrs(coolWindowBacks, faceX + side * 0.48, 5.6, bayCenterZ, 0, 0.12, 9.4, 9.6);
              if (b % 2 === 0) {
                pushTrs(airductMats, faceX + side * 2.2, 10.95, bayCenterZ - 1.5, yawToRoad, 1.35, 1.35, 1.35);
                pushTrs(floodMats, -(ROAD_CONFIG.width / 2 + 1.8), 0.16, bayCenterZ, Math.PI * 0.35, 1.25, 1.25, 1.25);
              }
            } else {
              const isCorner = spec.hasIntersection && (b === 1 || b === 2);
              const isTall = !isCorner && (b + spec.normalizedIndex + (side > 0 ? 1 : 0)) % 2 === 1;

              if (isCorner) {
                const cornerYaw = side === -1 ? (b === 1 ? 0 : Math.PI / 2) : b === 1 ? -Math.PI / 2 : 0;
                pushTrs(cornerAptMats, faceX + side * 1.1, 0, bayCenterZ, cornerYaw);
                pushTrs(brickCoreBoxes, faceX + side * 9.2, 5.65, bayCenterZ, 0, 12.6, 11.2, 5.4);
                pushTrs(warmWindowBacks, faceX + side * 0.72, 5.7, bayCenterZ, 0, 0.14, 10.2, 5.2);
              } else if (isTall) {
                pushTrs(tallAptMats, faceX, 0, bayCenterZ, yawToRoad);
                pushTrs(concreteCoreBoxes, faceX + side * 9.2, 7.15, bayCenterZ, 0, 17.6, 14.3, 8.9);
                pushTrs(parapetBoxes, faceX + side * 9.2, 14.48, bayCenterZ, 0, 17.9, 0.55, 9.2);
                pushTrs(
                  b % 2 === 0 ? warmWindowBacks : coolWindowBacks,
                  faceX + side * 0.42,
                  7.1,
                  bayCenterZ,
                  0,
                  0.12,
                  13.0,
                  8.4,
                );
                if (b === 1) {
                  pushTrs(fireEscapeMats, faceX - side * 0.72, 0.85, bayCenterZ, yawToRoad, 0.92, 0.92, 0.92);
                }
                if (b % 2 === 1) {
                  pushTrs(airconMats, faceX - side * 0.18, 6.2, bayCenterZ - 2.4, yawToRoad, 1, 1, 1);
                }
              } else {
                pushTrs(storefrontMats, faceX, 0, bayCenterZ, yawToRoad);
                pushTrs(brickCoreBoxes, faceX + side * 8.6, 5.68, bayCenterZ, 0, 16.4, 11.35, 9.6);
                pushTrs(parapetBoxes, faceX + side * 8.6, 11.55, bayCenterZ, 0, 16.7, 0.52, 9.9);
                pushTrs(
                  (b + spec.normalizedIndex) % 2 === 0 ? warmWindowBacks : coolWindowBacks,
                  faceX + side * 0.45,
                  5.65,
                  bayCenterZ,
                  0,
                  0.12,
                  10.2,
                  9.0,
                );
                pushTrs(wallLampMats, faceX - side * 0.25, 3.65, bayCenterZ + 3.2, yawToRoad, 1.35, 1.35, 1.35);
                if (b % 2 === 1) {
                  pushTrs(shutterWinMats, faceX - side * 0.16, 0.72, bayCenterZ, yawToRoad, 1.12, 1.12, 1.12);
                } else {
                  pushTrs(shutterDoorMats, faceX - side * 0.16, 0, bayCenterZ - 2.0, yawToRoad, 1.1, 1.1, 1.1);
                }

                // Storefront sign + vibrant neon awning trim bar for saturated puddle reflection
                const signIdx = Math.abs(spec.normalizedIndex * 5 + b + (side > 0 ? 2 : 0)) % signMaterials.length;
                const trimIdx = Math.abs(spec.normalizedIndex + b + (side > 0 ? 1 : 0)) % neonTrimMats.length;
                const frame = new THREE.Mesh(bezelGeo, darkRoofMat);
                frame.position.set(faceX - side * 0.42, 4.18, bayCenterZ);
                frame.rotation.y = yawToRoad;

                const sign = new THREE.Mesh(faceGeo, signMaterials[signIdx]);
                sign.position.set(faceX - side * 0.42, 4.18, bayCenterZ);
                sign.rotation.y = yawToRoad;

                const trim = new THREE.Mesh(neonBarGeo, neonTrimMats[trimIdx]);
                trim.position.set(faceX - side * 0.52, 3.38, bayCenterZ);
                trim.rotation.y = yawToRoad;
                chunkGroup.add(frame, sign, trim);

                lights.push({
                  x: faceX - side * 2.4,
                  y: 4.5,
                  z: bayCenterZ,
                  color: signColors[signIdx],
                  intensity: 2.8,
                });
              }
            }
          }

          // Sidewalk props
          const propZ = spec.zMid + (side > 0 ? 18 : -18);
          if (!spec.hasIntersection || Math.abs(propZ - spec.zMid) > 12) {
            pushTrs(hydrantMats, side * (ROAD_CONFIG.width / 2 + 0.9), 0.16, propZ, 0, 1.05, 1.05, 1.05);
            pushTrs(utilityMats, -side * (ROAD_CONFIG.width / 2 + 3.5), 0.16, propZ - 4, side > 0 ? Math.PI / 2 : -Math.PI / 2, 1.15, 1.15, 1.15);
            pushTrs(trashMats, side * (ROAD_CONFIG.width / 2 + 1.5), 0.16, propZ - 7, 0, 1, 1, 1);
            pushTrs(manholeMats, side * 7.85, 0.004, propZ - 3, 0, 1.1, 1.1, 1.1);
            if (spec.normalizedIndex % 2 === 0) {
              pushTrs(payphoneMats, side * (ROAD_CONFIG.width / 2 + 2.8), 0.16, propZ + 5, side === -1 ? Math.PI / 2 : -Math.PI / 2, 2.1, 2.1, 2.1);
            }
          }
          pushTrs(palmMats, side * (ROAD_CONFIG.width / 2 + 2.35), 0.16, spec.zMid + side * 20, spec.normalizedIndex + side, 1.85, 1.85, 1.85);
        }

        // Distant skyline tower silhouettes with aviation warning beacons
        for (const side of [-1, 1] as const) {
          const sx = side * (66 + (Math.abs(spec.normalizedIndex) % 3) * 18);
          const h = 46 + ((Math.abs(spec.normalizedIndex) * 13 + (side > 0 ? 17 : 0)) % 46);
          const w = 18 + (Math.abs(spec.normalizedIndex) % 3) * 5;
          const tower = new THREE.Mesh(unitBoxGeo, skyTowerMat);
          tower.position.set(sx, h / 2 - 1, spec.zMid);
          tower.scale.set(w, h, w);
          const beacon = new THREE.Mesh(beaconGeo, beaconMat);
          beacon.position.set(sx, h - 0.4, spec.zMid);
          chunkGroup.add(tower, beacon);
        }
      }

      addInstancedMapped(chunkGroup, assets.apartmentsStorefront, storefrontMats, glbMatMaps.storefront, true, true);
      addInstancedMapped(chunkGroup, assets.apartmentsTall, tallAptMats, glbMatMaps.tall, true, true);
      addInstancedMapped(chunkGroup, assets.apartmentsCorner, cornerAptMats, glbMatMaps.corner, true, true);
      addInstancedMapped(chunkGroup, assets.factoryIndustrial, factoryMats, glbMatMaps.factory, true, true);

      addInstancedMapped(detailGroup, assets.fireEscape, fireEscapeMats, glbMatMaps.fireEscape, false, true);
      addInstancedMapped(detailGroup, assets.airconUnit, airconMats, glbMatMaps.aircon, false, true);
      addInstancedMapped(detailGroup, assets.airductRun, airductMats, glbMatMaps.airduct, false, true);
      addInstancedMapped(detailGroup, assets.rollershutterDoor, shutterDoorMats, glbMatMaps.shutterDoor, false, true);
      addInstancedMapped(detailGroup, assets.rollershutterWindow, shutterWinMats, glbMatMaps.shutterWin, false, true);
      addInstancedMapped(detailGroup, assets.streetLamp02, wallLampMats, glbMatMaps.wallLamp, false, false);
      addInstancedMapped(detailGroup, assets.concreteBarrier, barrierMats, glbMatMaps.barrier, false, true);
      addInstancedMapped(detailGroup, assets.floodLights, floodMats, glbMatMaps.flood, false, true);
      addInstancedMapped(detailGroup, assets.fireHydrant, hydrantMats, glbMatMaps.hydrant, false, true);
      addInstancedMapped(detailGroup, assets.utilityBox, utilityMats, glbMatMaps.utility, false, true);
      addInstancedMapped(detailGroup, assets.metalTrashCan, trashMats, glbMatMaps.trash, false, true);
      addInstancedMapped(detailGroup, assets.manholeCover, manholeMats, glbMatMaps.manhole, false, true);
      addInstancedMapped(detailGroup, assets.koreanPayphone, payphoneMats, glbMatMaps.payphone, false, true);
      addInstancedMapped(detailGroup, assets.palmTree, palmMats, glbMatMaps.palm, false, true);

      const commitBoxes = (matrices: THREE.Matrix4[], mat: THREE.Material, receiveShadow: boolean) => {
        if (matrices.length === 0) return;
        const inst = new THREE.InstancedMesh(unitBoxGeo, mat, matrices.length);
        for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
        inst.instanceMatrix.needsUpdate = true;
        inst.receiveShadow = receiveShadow;
        chunkGroup.add(inst);
      };
      commitBoxes(brickCoreBoxes, brickMat, true);
      commitBoxes(concreteCoreBoxes, concreteMat, true);
      commitBoxes(parapetBoxes, darkRoofMat, false);
      commitBoxes(warmWindowBacks, facadeWarmMat, false);
      commitBoxes(coolWindowBacks, facadeCoolMat, false);

      if (spec.hasOverpass) {
        chunkGroup.add(createOverpassLandmark(landmarkCtx, spec.zMid));
      }

      if (spec.parkedSide !== 0) {
        const px = spec.parkedSide * 6.85;
        const pz = spec.zMid + 12;
        const parked = cloneModelSharingResources(assets.secondaryCoupe, {
          castShadow: false,
          receiveShadow: true,
        });
        parked.scale.setScalar(1.06);
        parked.position.set(px, 0, pz);
        parked.rotation.y = spec.parkedSide === -1 ? 0 : Math.PI;
        const tint = parkedTints[Math.abs(spec.normalizedIndex) % parkedTints.length];
        parked.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial && /body|paint/i.test(m.name)) {
              const cloned = m.clone();
              cloned.color.setHex(tint);
              cloned.roughness = 0.28;
              cloned.metalness = 0.45;
              mesh.material = cloned;
              chunkDisposables.push(cloned);
            }
          }
        });
        for (const tx of [-0.56, 0.56]) {
          const tail = new THREE.Mesh(parkedTailGeo, parkedTailMat);
          tail.position.set(tx, 0.62, 1.84);
          parked.add(tail);
        }
        chunkGroup.add(parked);
        addFixedCollider(px, 0.72, pz, 0.9, 0.72, 2.02);
      }
    }

    group.add(chunkGroup);
    mountedChunks.set(chunkIndex, {
      spec,
      group: chunkGroup,
      detailGroup,
      lights,
      colliders,
      disposables: chunkDisposables,
    });
  }

  function unmountChunk(chunkIndex: number): void {
    const chunk = mountedChunks.get(chunkIndex);
    if (!chunk) return;
    group.remove(chunk.group);
    for (const body of chunk.colliders) {
      world.removeRigidBody(body);
    }
    for (const d of chunk.disposables) {
      d.dispose();
    }
    mountedChunks.delete(chunkIndex);
  }

  scene.add(group);

  // Initial synchronous window mount so frame 1 is fully dressed
  const behindWindow = isSoftwareGl ? 1 : 2;
  const aheadWindow = isSoftwareGl ? 4 : 6;
  for (let idx = -behindWindow; idx <= aheadWindow; idx++) {
    mountChunk(idx);
  }
  rebuildSkipObjects();

  return {
    group,
    roadMesh,
    wetAsphalt,
    reflectionSkipObjects,
    getWorldOriginZ() {
      return worldOriginZ;
    },
    getCurrentDistrictLabel(carZ) {
      const curChunkIdx = Math.floor((worldOriginZ - carZ + 36) / CHUNK_LEN);
      return resolveCircuitChunkSpec(curChunkIdx, worldOriginZ).districtLabel;
    },
    update(carZ, elapsedTime, rainIntensity, maxDynamicLights) {
      wetAsphalt.update(elapsedTime, rainIntensity);

      // Anchor continuous asphalt slab & apron under car without jitter
      roadMesh.position.z = carZ - 260;
      apronMesh.position.z = carZ - 260;

      const curChunkIdx = Math.floor((worldOriginZ - carZ + 36) / CHUNK_LEN);
      const minIdx = curChunkIdx - behindWindow;
      const maxIdx = curChunkIdx + aheadWindow;

      let topologyChanged = false;
      for (const key of Array.from(mountedChunks.keys())) {
        if (key < minIdx || key > maxIdx) {
          unmountChunk(key);
          topologyChanged = true;
        }
      }
      for (let idx = minIdx; idx <= maxIdx; idx++) {
        if (!mountedChunks.has(idx)) {
          mountChunk(idx);
          topologyChanged = true;
        }
      }
      if (topologyChanged) {
        rebuildSkipObjects();
      }

      // Cull fine details on furthest chunks to keep FPS locked
      const detailRange = isSoftwareGl ? 68 : 138;
      for (const chunk of mountedChunks.values()) {
        chunk.detailGroup.visible = Math.abs(carZ - chunk.spec.zMid) < CHUNK_LEN * 0.5 + detailRange;
      }

      const count = Math.min(maxDynamicLights, lightPool.length);
      if (count <= 0) {
        for (const l of lightPool) l.visible = false;
        return;
      }

      const allLights: ChunkLightSource[] = [];
      for (const chunk of mountedChunks.values()) {
        for (const l of chunk.lights) allLights.push(l);
      }

      const nearest = allLights
        .map((p) => ({ dist: Math.abs(p.z - (carZ - 14)), p }))
        .sort((a, b) => a.dist - b.dist);

      for (let i = 0; i < lightPool.length; i++) {
        if (i < count && i < nearest.length) {
          const src = nearest[i].p;
          lightPool[i].position.set(src.x, src.y, src.z);
          lightPool[i].color.setHex(src.color);
          lightPool[i].intensity = src.intensity;
          lightPool[i].visible = true;
        } else {
          lightPool[i].visible = false;
        }
      }
    },
    rebase(deltaZ) {
      worldOriginZ += deltaZ;
      wetAsphalt.setWorldOffsetZ(-worldOriginZ);
      roadMesh.position.z += deltaZ;
      apronMesh.position.z += deltaZ;

      for (const chunk of mountedChunks.values()) {
        chunk.spec.zStart += deltaZ;
        chunk.spec.zEnd += deltaZ;
        chunk.spec.zMid += deltaZ;
        chunk.group.position.z += deltaZ;
        for (const l of chunk.lights) {
          l.z += deltaZ;
        }
        for (const body of chunk.colliders) {
          const tr = body.translation();
          body.setTranslation({ x: tr.x, y: tr.y, z: tr.z + deltaZ }, false);
        }
      }
    },
    reset() {
      for (const key of Array.from(mountedChunks.keys())) {
        unmountChunk(key);
      }
      worldOriginZ = 0;
      wetAsphalt.setWorldOffsetZ(0);
      roadMesh.position.set(0, 0, -240);
      apronMesh.position.set(0, -0.08, -240);
      for (let idx = -behindWindow; idx <= aheadWindow; idx++) {
        mountChunk(idx);
      }
      rebuildSkipObjects();
    },
    dispose() {
      scene.remove(group);
      for (const key of Array.from(mountedChunks.keys())) {
        unmountChunk(key);
      }
      for (const d of sharedDisposables) {
        d.dispose();
      }
    },
  };
}
