import * as THREE from 'three';
import {
  addInstancedGlbToGroup,
  cloneModelSharingResources,
  type LoadedGameAssets,
} from '../assets/GameAssetLoader';
import { ROAD_CONFIG } from '../config';
import { createArchitecturalTextures } from './ArchitecturalTextures';
import {
  buildModularArchitecture,
  CITY_BLOCKS,
  CROSS_STREET_HALF_WIDTH,
  CROSS_STREET_ZS,
} from './ModularBuildingFactory';
import { createWetAsphaltSystem, type WetAsphaltSystem } from './WetAsphaltMaterial';

export { buildStreamingMetropolitanWorld, type StreamingWorldEnvironment } from './WorldStreamer';

export interface MetropolitanStreetEnvironment {
  group: THREE.Group;
  roadMesh: THREE.Mesh;
  wetAsphalt: WetAsphaltSystem;
  reflectionSkipObjects: THREE.Object3D[];
  update: (
    carZ: number,
    elapsedTime: number,
    rainIntensity: number,
    maxDynamicLights: number,
  ) => void;
  dispose: () => void;
}

export const PARKED_CAR_SPECS: ReadonlyArray<{ x: number; z: number; yaw: number }> = [
  { x: -6.85, z: -12, yaw: 0 },
  { x: 6.85, z: -56, yaw: Math.PI },
  { x: -6.85, z: -86, yaw: 0 },
  { x: 6.85, z: -158, yaw: Math.PI },
  { x: -6.85, z: -206, yaw: 0 },
  { x: 6.85, z: -282, yaw: Math.PI },
];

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
    metalness: 0.08,
    envMapIntensity: 0.9,
  };
  if (hasNormalAndRoughness) {
    params.normalMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_NormalGL.jpg`), false);
    params.normalScale = new THREE.Vector2(0.85, 0.85);
    params.roughnessMap = wrap(loader.load(`${folder}/${prefix}_2K-JPG_Roughness.jpg`), false);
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

/**
 * Builds the full Phase 2B/2C metropolitan street environment from transformed Phase 2A GLBs
 * and ambientCG 2K photogrammetry PBR materials:
 * - Wet Asphalt033 road with planar reflection, FBM puddles & raindrop ripples
 * - PavingStones153 sidewalks & Concrete049 curbs broken cleanly at cross-street intersections
 * - Instanced Phase 2A architecture (`apartments_bay_*`, `factory_bay_industrial`, `fire_escape`, HVAC, shutters)
 * - Instanced `street_lamp_01`, `flood_lights`, `concrete_road_barrier`, `fire_hydrant`,
 *   `utility_box_01`, `water_manhole_cover`, `metal_trash_can`, `korean_payphone`, `palm-detailed-long`
 * - `secondary_coupe` parked vehicles & `bridge-01` / Concrete049 elevated highway viaducts
 */
export function buildMetropolitanStreet(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  assets: LoadedGameAssets,
  isSoftwareGl = false,
): MetropolitanStreetEnvironment {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
  const textures = createArchitecturalTextures(maxAniso);
  disposables.push(textures);

  const wetAsphalt = createWetAsphaltSystem(
    renderer,
    isSoftwareGl ? 256 : 512,
    isSoftwareGl ? 144 : 288,
    maxAniso,
  );
  disposables.push(wetAsphalt);

  const texLoader = new THREE.TextureLoader();
  const sidewalkMat = loadTiledPbr(
    texLoader,
    '/assets/textures/concrete/PavingStones153',
    'PavingStones153',
    2,
    18,
    maxAniso,
    0x242a34,
    0.58,
    false,
  );
  sidewalkMat.envMapIntensity = 0.34;
  const concreteMat = loadTiledPbr(
    texLoader,
    '/assets/textures/concrete/Concrete049',
    'Concrete049',
    2,
    8,
    maxAniso,
    0x1e242d,
    0.84,
  );
  concreteMat.envMapIntensity = 0.28;
  const crossAsphaltMat = loadTiledPbr(
    texLoader,
    '/assets/textures/asphalt/Road012A',
    'Road012A',
    2,
    4,
    maxAniso,
    0x11151b,
    0.56,
  );
  crossAsphaltMat.envMapIntensity = 0.32;
  disposables.push(
    { dispose: () => disposeMatAndMaps(sidewalkMat) },
    { dispose: () => disposeMatAndMaps(concreteMat) },
    { dispose: () => disposeMatAndMaps(crossAsphaltMat) },
  );

  const centerZ = -ROAD_CONFIG.length / 2 + 40;
  const dummy = new THREE.Object3D();
  const sidewalkW = 4.6;
  const sidewalkMeshW = 5.6; // Tuck seamlessly under building bases so zero gap appears

  // 1. Primary Wet-Asphalt Road Surface (y = 0)
  const roadGeo = new THREE.PlaneGeometry(ROAD_CONFIG.width, ROAD_CONFIG.length, 1, 1);
  const roadMesh = new THREE.Mesh(roadGeo, wetAsphalt.material);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, centerZ);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo);

  // 2. Surrounding dark coastal urban ground apron (y = -0.06)
  const apronGeo = new THREE.PlaneGeometry(460, ROAD_CONFIG.length + 280);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x05070c,
    roughness: 0.9,
    metalness: 0.05,
  });
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.set(0, -0.06, centerZ);
  group.add(apronMesh);
  disposables.push(apronGeo, apronMat);

  // 3. Raised Sidewalks (PavingStones153) & Curbs (Concrete049) broken per block at cross-streets
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const swMatrices: THREE.Matrix4[] = [];
  const curbMatrices: THREE.Matrix4[] = [];
  const pushBox = (arr: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  for (const blk of CITY_BLOCKS) {
    const len = blk.zStart - blk.zEnd;
    const midZ = (blk.zStart + blk.zEnd) * 0.5;
    for (const side of [-1, 1] as const) {
      pushBox(swMatrices, side * (ROAD_CONFIG.width / 2 + sidewalkMeshW / 2), 0.08, midZ, sidewalkMeshW, 0.16, len);
      pushBox(curbMatrices, side * (ROAD_CONFIG.width / 2 + 0.14), 0.1, midZ, 0.28, 0.2, len);
    }
  }

  // Cross-street asphalt arms & perpendicular sidewalks extending +/-52m from main avenue
  const crossRoadGeo = new THREE.PlaneGeometry(96, CROSS_STREET_HALF_WIDTH * 2);
  for (const cz of CROSS_STREET_ZS) {
    for (const side of [-1, 1] as const) {
      const arm = new THREE.Mesh(crossRoadGeo, crossAsphaltMat);
      arm.rotation.x = -Math.PI / 2;
      arm.position.set(side * (ROAD_CONFIG.width / 2 + 48), -0.005, cz);
      arm.receiveShadow = true;
      group.add(arm);

      for (const edgeDir of [-1, 1] as const) {
        const edgeZ = cz + edgeDir * (CROSS_STREET_HALF_WIDTH + 1.8);
        pushBox(swMatrices, side * (ROAD_CONFIG.width / 2 + 26), 0.08, edgeZ, 48, 0.16, 3.6);
        pushBox(curbMatrices, side * (ROAD_CONFIG.width / 2 + 26), 0.1, cz + edgeDir * (CROSS_STREET_HALF_WIDTH + 0.14), 48, 0.2, 0.28);
      }
    }
  }

  const swInst = new THREE.InstancedMesh(unitBox, sidewalkMat, swMatrices.length);
  for (let i = 0; i < swMatrices.length; i++) swInst.setMatrixAt(i, swMatrices[i]);
  swInst.instanceMatrix.needsUpdate = true;
  swInst.computeBoundingSphere();
  swInst.receiveShadow = true;

  const curbInst = new THREE.InstancedMesh(unitBox, concreteMat, curbMatrices.length);
  for (let i = 0; i < curbMatrices.length; i++) curbInst.setMatrixAt(i, curbMatrices[i]);
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  curbInst.receiveShadow = true;

  group.add(swInst, curbInst);
  disposables.push(unitBox, crossRoadGeo);

  // 4. Road Markings: Dashed lane dividers, double-amber median & cat's-eye road studs
  const dashGeo = new THREE.PlaneGeometry(0.15, 3.1);
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x9aa9be,
    roughness: 0.4,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dashSpacing = 10;
  const dashRows = Math.floor(ROAD_CONFIG.length / dashSpacing);
  const laneOffsets = [-4.2, 4.2];
  const dashMatrices: THREE.Matrix4[] = [];
  for (let row = 0; row < dashRows; row++) {
    const z = 40 - row * dashSpacing - 4;
    if (CROSS_STREET_ZS.some((cz) => Math.abs(z - cz) < 8.5)) continue;
    for (const lx of laneOffsets) {
      dummy.position.set(lx, 0.015, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
  for (let i = 0; i < dashMatrices.length; i++) dashInst.setMatrixAt(i, dashMatrices[i]);
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  group.add(dashInst);
  disposables.push(dashGeo, dashMat);

  const medianGeo = new THREE.PlaneGeometry(0.13, ROAD_CONFIG.length);
  const medianMat = new THREE.MeshStandardMaterial({
    color: 0xc98a2c,
    roughness: 0.38,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const mx of [-0.17, 0.17]) {
    const line = new THREE.Mesh(medianGeo, medianMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(mx, 0.015, centerZ);
    group.add(line);
  }
  disposables.push(medianGeo, medianMat);

  const studGeo = new THREE.BoxGeometry(0.12, 0.025, 0.16);
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xffc878,
    emissive: 0xffa73b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const studCount = Math.floor(ROAD_CONFIG.length / 20);
  const studInst = new THREE.InstancedMesh(studGeo, studMat, studCount);
  for (let i = 0; i < studCount; i++) {
    dummy.position.set(0, 0.014, 34 - i * 20);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    studInst.setMatrixAt(i, dummy.matrix);
  }
  studInst.instanceMatrix.needsUpdate = true;
  studInst.computeBoundingSphere();
  group.add(studInst);
  disposables.push(studGeo, studMat);

  // 5. Instanced Phase 2A Street Lamps (`street_lamp_01.glb` scaled 1.68x = ~6.5m tall) + Warm Halos
  const haloMat = new THREE.SpriteMaterial({
    map: textures.haloSprite,
    color: 0xffcf94,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(haloMat);

  const lampMatrices: THREE.Matrix4[] = [];
  const lampPositions: Array<{ x: number; z: number }> = [];
  const poleRows = Math.floor(ROAD_CONFIG.length / ROAD_CONFIG.lampSpacing);

  for (let i = 0; i < poleRows; i++) {
    const z = 34 - i * ROAD_CONFIG.lampSpacing;
    if (CROSS_STREET_ZS.some((cz) => Math.abs(z - cz) < 10)) continue;
    for (const side of [-1, 1] as const) {
      const px = side * (ROAD_CONFIG.width / 2 + 0.65);
      dummy.position.set(px, 0.16, z);
      dummy.rotation.set(0, side === -1 ? 0 : Math.PI, 0);
      dummy.scale.set(1.68, 1.68, 1.68);
      dummy.updateMatrix();
      lampMatrices.push(dummy.matrix.clone());

      const haloY = 6.35;
      if (z > -420) {
        const halo = new THREE.Sprite(haloMat);
        halo.position.set(px - side * 0.4, haloY, z);
        halo.scale.set(4.0, 4.0, 1);
        group.add(halo);
      }
      lampPositions.push({ x: px - side * 0.6, z });
    }
  }
  const calibrateInstancedNight = (
    insts: THREE.InstancedMesh[],
    albedoScale: number,
    envScale: number,
  ) => {
    const map = new Map<THREE.Material, THREE.Material>();
    for (const inst of insts) {
      const mats = Array.isArray(inst.material) ? inst.material : [inst.material];
      const next = mats.map((m) => {
        if (!m) return m;
        if (map.has(m)) return map.get(m)!;
        if (m instanceof THREE.MeshStandardMaterial) {
          const c = m.clone();
          c.color.multiplyScalar(albedoScale);
          c.envMapIntensity = envScale;
          map.set(m, c);
          disposables.push(c);
          return c;
        }
        return m;
      });
      inst.material = Array.isArray(inst.material) ? next : next[0];
    }
  };

  const lampInsts = addInstancedGlbToGroup(group, assets.streetLamp01, lampMatrices, {
    castShadow: false,
    receiveShadow: true,
  });
  calibrateInstancedNight(lampInsts, 0.52, 0.45);

  // 6. Real Modular Architecture (commercial storefronts, tall mid-rises, industrial bays, HVAC, shutters)
  const archResult = buildModularArchitecture(group, assets, textures, sidewalkW, maxAniso, isSoftwareGl);
  disposables.push(archResult);

  // 7. Neon Fuel / Service Station Canopy (at z = -106, right side plaza)
  const martMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.storefrontInteriors[2],
    emissive: 0xffffff,
    emissiveMap: textures.storefrontInteriors[2],
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(ROAD_CONFIG.width / 2 + sidewalkW + 7.2, 0, -106);

  const canopyRoofGeo = new THREE.BoxGeometry(12.5, 0.85, 18);
  const canopyRoof = new THREE.Mesh(canopyRoofGeo, concreteMat);
  canopyRoof.position.set(0, 5.4, 0);
  canopyGroup.add(canopyRoof);

  const neonBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x2563eb,
    emissiveIntensity: 3.4,
  });
  const neonRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 3.2,
  });
  const fasciaSideGeo = new THREE.BoxGeometry(0.16, 0.16, 18.2);
  const fasciaFrontGeo = new THREE.BoxGeometry(12.7, 0.16, 0.16);
  const blueStrip = new THREE.Mesh(fasciaSideGeo, neonBlueMat);
  blueStrip.position.set(-6.3, 5.15, 0);
  const redStrip = new THREE.Mesh(fasciaSideGeo, neonRedMat);
  redStrip.position.set(-6.3, 5.48, 0);
  const blueEnd = new THREE.Mesh(fasciaFrontGeo, neonBlueMat);
  blueEnd.position.set(0, 5.15, 9.1);
  const redEnd = new THREE.Mesh(fasciaFrontGeo, neonRedMat);
  redEnd.position.set(0, 5.48, 9.1);
  canopyGroup.add(blueStrip, redStrip, blueEnd, redEnd);

  const colGeo = new THREE.BoxGeometry(0.55, 5.2, 0.55);
  for (const cz of [-5.5, 5.5]) {
    for (const cx of [-3.4, 3.4]) {
      const col = new THREE.Mesh(colGeo, concreteMat);
      col.position.set(cx, 2.6, cz);
      canopyGroup.add(col);
    }
  }
  const martGeo = new THREE.BoxGeometry(6.8, 4.8, 16);
  const mart = new THREE.Mesh(martGeo, martMat);
  mart.position.set(8.2, 2.4, 0);
  canopyGroup.add(mart);

  const canopyLight = new THREE.PointLight(0x3b82f6, 14, 30, 1.6);
  canopyLight.position.set(-2.5, 4.4, 0);
  canopyGroup.add(canopyLight);
  group.add(canopyGroup);

  disposables.push(
    martMat,
    canopyRoofGeo,
    neonBlueMat,
    neonRedMat,
    fasciaSideGeo,
    fasciaFrontGeo,
    colGeo,
    martGeo,
  );

  // 8. Signalized Cross-Street Intersections (`CROSS_STREET_ZS`)
  const crossStripeGeo = new THREE.PlaneGeometry(0.55, 2.6);
  const stopBarGeo = new THREE.PlaneGeometry(8.2, 0.35);
  const gantryPostGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.8, 8);
  const gantryBeamGeo = new THREE.BoxGeometry(19.6, 0.24, 0.24);
  const signalBoxGeo = new THREE.BoxGeometry(0.36, 0.96, 0.32);
  const signalLensGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10);
  signalLensGeo.rotateX(Math.PI / 2);

  const signalGreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x22c55e,
    emissiveIntensity: 2.4,
  });
  const signalRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
  });
  const gantrySteelMat = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    roughness: 0.45,
    metalness: 0.72,
  });

  for (let idx = 0; idx < CROSS_STREET_ZS.length; idx++) {
    const iz = CROSS_STREET_ZS[idx];
    for (const czOff of [-6.8, 6.8]) {
      for (let x = -7.5; x <= 7.5; x += 1.25) {
        const stripe = new THREE.Mesh(crossStripeGeo, dashMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(x, 0.016, iz + czOff);
        group.add(stripe);
      }
    }
    const stopN = new THREE.Mesh(stopBarGeo, dashMat);
    stopN.rotation.x = -Math.PI / 2;
    stopN.position.set(4.5, 0.016, iz + 9.2);
    const stopS = new THREE.Mesh(stopBarGeo, dashMat);
    stopS.rotation.x = -Math.PI / 2;
    stopS.position.set(-4.5, 0.016, iz - 9.2);
    group.add(stopN, stopS);

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(gantryPostGeo, gantrySteelMat);
      post.position.set(side * (ROAD_CONFIG.width / 2 + 0.75), 3.4, iz + 7.6);
      group.add(post);
    }
    const beam = new THREE.Mesh(gantryBeamGeo, gantrySteelMat);
    beam.position.set(0, 6.55, iz + 7.6);
    group.add(beam);

    for (const hx of [-4.2, 0.0, 4.2]) {
      const housing = new THREE.Mesh(signalBoxGeo, gantrySteelMat);
      housing.position.set(hx, 6.1, iz + 7.6);
      group.add(housing);

      const activeMat = idx % 2 === 0 ? signalGreenMat : signalRedMat;
      const lens = new THREE.Mesh(signalLensGeo, activeMat);
      lens.position.set(hx, idx % 2 === 0 ? 5.82 : 6.36, iz + 7.76);
      group.add(lens);
    }
  }
  disposables.push(
    crossStripeGeo,
    stopBarGeo,
    gantryPostGeo,
    gantryBeamGeo,
    signalBoxGeo,
    signalLensGeo,
    signalGreenMat,
    signalRedMat,
    gantrySteelMat,
  );

  // 9. Instanced Phase 2A Street Props (barriers, hydrants, utility boxes, trash cans, manholes, payphones, flood lights)
  const barrierMatrices: THREE.Matrix4[] = [];
  const hydrantMatrices: THREE.Matrix4[] = [];
  const utilityMatrices: THREE.Matrix4[] = [];
  const trashMatrices: THREE.Matrix4[] = [];
  const manholeMatrices: THREE.Matrix4[] = [];
  const payphoneMatrices: THREE.Matrix4[] = [];
  const floodMatrices: THREE.Matrix4[] = [];

  const pushProp = (
    arr: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    ry: number,
    s = 1,
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  // Concrete Jersey barriers along service plaza shoulder & industrial loading zone
  for (let bz = -96; bz >= -116; bz -= 1.65) {
    pushProp(barrierMatrices, ROAD_CONFIG.width / 2 + 0.42, 0, bz, Math.PI / 2, 1.0);
  }
  for (let bz = -146; bz >= -184; bz -= 1.65) {
    pushProp(barrierMatrices, -(ROAD_CONFIG.width / 2 + 0.42), 0, bz, Math.PI / 2, 1.0);
  }

  // Flood light tripods illuminating industrial warehouses & bridge piers
  for (const fz of [-152, -196, -240, -550]) {
    pushProp(floodMatrices, -(ROAD_CONFIG.width / 2 + 1.8), 0.16, fz, Math.PI * 0.35, 1.25);
  }

  // Sidewalk furniture & road manholes along blocks
  for (let z = 24; z >= -420; z -= 26) {
    if (CROSS_STREET_ZS.some((cz) => Math.abs(z - cz) < 12)) continue;
    const side = Math.abs(Math.round(z)) % 52 === 0 ? -1 : 1;
    pushProp(hydrantMatrices, side * (ROAD_CONFIG.width / 2 + 0.9), 0.16, z, 0, 1.05);
    pushProp(utilityMatrices, -side * (ROAD_CONFIG.width / 2 + 3.5), 0.16, z - 4, side > 0 ? Math.PI / 2 : -Math.PI / 2, 1.15);
    pushProp(trashMatrices, side * (ROAD_CONFIG.width / 2 + 1.5), 0.16, z - 7, 0, 1.0);
    pushProp(manholeMatrices, side * 7.85, 0.004, z - 3, 0, 1.1);
  }

  // Korean payphone kiosks near busy commercial corners
  for (const pz of [2, -18, -50, -82, -278]) {
    const side = pz === -50 || pz === -278 ? 1 : -1;
    pushProp(
      payphoneMatrices,
      side * (ROAD_CONFIG.width / 2 + 2.8),
      0.16,
      pz,
      side === -1 ? Math.PI / 2 : -Math.PI / 2,
      2.1,
    );
  }

  const streetDetailGroup = new THREE.Group();
  group.add(streetDetailGroup);

  const barrierMeshes = addInstancedGlbToGroup(group, assets.concreteBarrier, barrierMatrices, { receiveShadow: true });
  const floodMeshes = addInstancedGlbToGroup(group, assets.floodLights, floodMatrices, { receiveShadow: true });
  const hydrantMeshes = addInstancedGlbToGroup(streetDetailGroup, assets.fireHydrant, hydrantMatrices, { receiveShadow: true });
  const utilityMeshes = addInstancedGlbToGroup(streetDetailGroup, assets.utilityBox, utilityMatrices, { receiveShadow: true });
  const trashMeshes = addInstancedGlbToGroup(streetDetailGroup, assets.metalTrashCan, trashMatrices, { receiveShadow: true });
  const manholeMeshes = addInstancedGlbToGroup(streetDetailGroup, assets.manholeCover, manholeMatrices, { receiveShadow: true });
  const payphoneMeshes = addInstancedGlbToGroup(group, assets.koreanPayphone, payphoneMatrices, { receiveShadow: true });

  calibrateInstancedNight(barrierMeshes, 0.42, 0.35);
  calibrateInstancedNight(floodMeshes, 0.48, 0.40);
  calibrateInstancedNight(hydrantMeshes, 0.46, 0.40);
  calibrateInstancedNight(utilityMeshes, 0.44, 0.38);
  calibrateInstancedNight(trashMeshes, 0.46, 0.40);
  calibrateInstancedNight(manholeMeshes, 0.42, 0.38);
  calibrateInstancedNight(payphoneMeshes, 0.42, 0.40);

  // 10. Elevated Highway Viaducts (`Concrete049` decks + `bridge-01` structural spans + deck sodium beacons)
  const pierGeo = new THREE.CylinderGeometry(1.15, 1.35, 15, 12);
  const viaductLampMat = new THREE.MeshStandardMaterial({
    color: 0xffd296,
    emissive: 0xffa73d,
    emissiveIntensity: 3.0,
  });
  const viaductLampGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const bridgeMatrices: THREE.Matrix4[] = [];

  for (const ovZ of [-230, -540]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-85, 14.0, ovZ + 12),
      new THREE.Vector3(-28, 14.6, ovZ + 2),
      new THREE.Vector3(28, 14.6, ovZ - 4),
      new THREE.Vector3(85, 13.8, ovZ - 16),
    ]);
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-6, -0.9);
    deckShape.lineTo(6, -0.9);
    deckShape.lineTo(6.4, 0.9);
    deckShape.lineTo(5.8, 0.9);
    deckShape.lineTo(5.6, 0.1);
    deckShape.lineTo(-5.6, 0.1);
    deckShape.lineTo(-5.8, 0.9);
    deckShape.lineTo(-6.4, 0.9);
    deckShape.closePath();

    const curvedDeckGeo = new THREE.ExtrudeGeometry(deckShape, {
      steps: 24,
      bevelEnabled: false,
      extrudePath: curve,
    });
    const deckMesh = new THREE.Mesh(curvedDeckGeo, concreteMat);
    group.add(deckMesh);
    disposables.push(curvedDeckGeo);

    for (const t of [0.28, 0.72]) {
      const pt = curve.getPoint(t);
      const pier = new THREE.Mesh(pierGeo, concreteMat);
      pier.position.set(pt.x, pt.y / 2, pt.z);
      group.add(pier);
    }

    for (let l = 1; l <= 5; l++) {
      const pt = curve.getPoint(l / 6);
      const lamp = new THREE.Mesh(viaductLampGeo, viaductLampMat);
      lamp.position.set(pt.x, pt.y + 3.2, pt.z);
      group.add(lamp);
    }

    // Distant pedestrian/rail truss bridge crossing further back
    pushProp(bridgeMatrices, 0, 12.6, ovZ - 42, 0, 3.2);
  }
  const bridgeMeshes = addInstancedGlbToGroup(group, assets.bridge01, bridgeMatrices, { receiveShadow: true });
  calibrateInstancedNight(bridgeMeshes, 0.36, 0.30);
  disposables.push(pierGeo, viaductLampMat, viaductLampGeo);

  // 11. Instanced Coastal Palm Trees (`palm-detailed-long`) along sidewalks & skyline boulevards
  const palmMatrices: THREE.Matrix4[] = [];
  for (let i = 0; i < 30; i++) {
    const z = 18 - i * 24;
    if (CROSS_STREET_ZS.some((cz) => Math.abs(z - cz) < 12)) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (ROAD_CONFIG.width / 2 + 2.35);
    const s = 1.85 + (i % 3) * 0.25;
    pushProp(palmMatrices, x, 0.16, z, i * 1.15, s);
  }
  const palmMeshes = addInstancedGlbToGroup(group, assets.palmTree, palmMatrices, { receiveShadow: true });
  calibrateInstancedNight(palmMeshes, 0.22, 0.22);

  // 12. Distant Downtown Skyline Silhouettes with Aviation Warning Beacons
  const skyTowerGeo = new THREE.BoxGeometry(1, 1, 1);
  const skyTowerMat = new THREE.MeshStandardMaterial({
    color: 0x0e141f,
    map: textures.concrete.map,
    roughness: 0.78,
    metalness: 0.2,
  });
  const beaconGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2238,
    emissiveIntensity: 3.2,
  });

  const skyCount = 24;
  const skyInst = new THREE.InstancedMesh(skyTowerGeo, skyTowerMat, skyCount);
  const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, skyCount);
  for (let i = 0; i < skyCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (66 + (i % 4) * 20);
    const z = -60 - Math.floor(i / 2) * 65;
    const h = 44 + ((i * 11) % 52);
    const w = 18 + (i % 3) * 6;
    dummy.position.set(x, h / 2 - 1, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    skyInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, h - 0.5, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beaconInst.setMatrixAt(i, dummy.matrix);
  }
  skyInst.instanceMatrix.needsUpdate = true;
  beaconInst.instanceMatrix.needsUpdate = true;
  skyInst.computeBoundingSphere();
  beaconInst.computeBoundingSphere();
  group.add(skyInst, beaconInst);
  disposables.push(skyTowerGeo, skyTowerMat, beaconGeo, beaconMat);

  // 13. Curbside Parked Vehicles using transformed `secondary_coupe.glb` (28.6k tris)
  const parkedTints = [0x141e30, 0x29151c, 0x13221d, 0x1e242f];
  const parkedTailGeo = new THREE.BoxGeometry(0.32, 0.09, 0.06);
  const parkedTailMat = new THREE.MeshStandardMaterial({
    color: 0x45060b,
    emissive: 0xff1c35,
    emissiveIntensity: 1.85,
  });
  disposables.push(parkedTailGeo, parkedTailMat);

  const parkedEntries: Array<{ mesh: THREE.Group; z: number }> = [];

  PARKED_CAR_SPECS.forEach((pc, idx) => {
    const parked = cloneModelSharingResources(assets.secondaryCoupe, {
      castShadow: false,
      receiveShadow: true,
    });
    parked.scale.setScalar(1.06);
    parked.position.set(pc.x, 0, pc.z);
    parked.rotation.y = pc.yaw;

    const tint = parkedTints[idx % parkedTints.length];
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
          disposables.push(cloned);
        }
      }
    });

    for (const tx of [-0.56, 0.56]) {
      const tail = new THREE.Mesh(parkedTailGeo, parkedTailMat);
      tail.position.set(tx, 0.62, 1.84);
      parked.add(tail);
    }
    group.add(parked);
    parkedEntries.push({ mesh: parked, z: pc.z });
  });

  // 14. Pooled Dynamic Street/Storefront PointLights leapfrogging near camera
  const MAX_LIGHT_POOL = 6;
  const lightPool: THREE.PointLight[] = [];
  for (let i = 0; i < MAX_LIGHT_POOL; i++) {
    const pt = new THREE.PointLight(0xf3a34d, 11, 24, 1.7);
    pt.visible = false;
    group.add(pt);
    lightPool.push(pt);
  }

  const allPools = [
    ...lampPositions.map((l) => ({ x: l.x, y: 6.5, z: l.z, color: 0xf3a34d, intensity: 3.2 })),
    ...archResult.storefrontLights,
  ];

  const reflectionSkipObjects: THREE.Object3D[] = [
    streetDetailGroup,
    ...palmMeshes,
    ...barrierMeshes,
    ...floodMeshes,
    ...payphoneMeshes,
    ...lampInsts,
    ...archResult.chunks.map((c) => c.detailGroup),
    ...(isSoftwareGl ? parkedEntries.map((p) => p.mesh) : []),
  ];

  scene.add(group);
  const cullRadius = isSoftwareGl ? 82 : 175;
  const detailRadius = isSoftwareGl ? 58 : 135;
  const parkedCullRadius = isSoftwareGl ? 95 : 165;

  return {
    group,
    roadMesh,
    wetAsphalt,
    reflectionSkipObjects,
    update(carZ, elapsedTime, rainIntensity, maxDynamicLights) {
      wetAsphalt.update(elapsedTime, rainIntensity);

      for (const chunk of archResult.chunks) {
        const dist = Math.abs(carZ - chunk.zMid);
        chunk.group.visible = dist < chunk.halfSpan + cullRadius;
        chunk.detailGroup.visible = dist < chunk.halfSpan + detailRadius;
      }
      for (const p of parkedEntries) {
        p.mesh.visible = Math.abs(carZ - p.z) < parkedCullRadius;
      }

      const count = Math.min(maxDynamicLights, lightPool.length);
      if (count <= 0) {
        for (const l of lightPool) l.visible = false;
        return;
      }

      const nearest = allPools
        .map((p, idx) => ({ idx, dist: Math.abs(p.z - (carZ - 14)), p }))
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
    dispose() {
      scene.remove(group);
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
