import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export interface LoadedGameAssets {
  nightHdriEnvMap: THREE.Texture;
  heroCoupe: THREE.Group;
  secondaryCoupe: THREE.Group;
  apartmentsStorefront: THREE.Group;
  apartmentsTall: THREE.Group;
  apartmentsCorner: THREE.Group;
  factoryIndustrial: THREE.Group;
  fireEscape: THREE.Group;
  airconUnit: THREE.Group;
  airductRun: THREE.Group;
  rollershutterDoor: THREE.Group;
  rollershutterWindow: THREE.Group;
  streetLamp01: THREE.Group;
  streetLamp02: THREE.Group;
  floodLights: THREE.Group;
  concreteBarrier: THREE.Group;
  fireHydrant: THREE.Group;
  utilityBox: THREE.Group;
  manholeCover: THREE.Group;
  metalTrashCan: THREE.Group;
  securityCamera: THREE.Group;
  koreanPayphone: THREE.Group;
  palmTree: THREE.Group;
  bridge01: THREE.Group;
  trafficPolice: THREE.Group;
  trafficTaxi: THREE.Group;
  trafficTruck: THREE.Group;
  trafficVan: THREE.Group;
  dispose: () => void;
}

const ASSET_URLS = {
  nightHdri: '/assets/hdri/urban/modern_buildings_night_2k.hdr',
  heroCoupe: '/game-assets/vehicles/hero_coupe.glb',
  secondaryCoupe: '/game-assets/vehicles/secondary_coupe.glb',
  apartmentsStorefront: '/game-assets/architecture/apartments_bay_storefront.glb',
  apartmentsTall: '/game-assets/architecture/apartments_bay_tall.glb',
  apartmentsCorner: '/game-assets/architecture/apartments_bay_corner.glb',
  factoryIndustrial: '/game-assets/architecture/factory_bay_industrial.glb',
  fireEscape: '/game-assets/architecture/fire_escape.glb',
  airconUnit: '/game-assets/architecture/aircon_unit.glb',
  airductRun: '/game-assets/architecture/airduct_run.glb',
  rollershutterDoor: '/game-assets/architecture/rollershutter_door.glb',
  rollershutterWindow: '/game-assets/architecture/rollershutter_window.glb',
  streetLamp01: '/game-assets/environment/street_lamp_01.glb',
  streetLamp02: '/game-assets/environment/street_lamp_02.glb',
  floodLights: '/game-assets/environment/flood_lights.glb',
  concreteBarrier: '/game-assets/environment/concrete_road_barrier.glb',
  fireHydrant: '/game-assets/environment/fire_hydrant.glb',
  utilityBox: '/game-assets/environment/utility_box_01.glb',
  manholeCover: '/game-assets/environment/water_manhole_cover.glb',
  metalTrashCan: '/game-assets/environment/metal_trash_can.glb',
  securityCamera: '/game-assets/environment/security_camera_01.glb',
  koreanPayphone: '/game-assets/environment/korean_payphone.glb',
  palmTree: '/assets/environment/vegetation/palm-detailed-long/model.gltf',
  bridge01: '/assets/environment/bridge/bridge-01/model.gltf',
  trafficPolice: '/assets/vehicles/traffic/police-car/model.gltf',
  trafficTaxi: '/assets/vehicles/traffic/taxi/model.gltf',
  trafficTruck: '/assets/vehicles/traffic/truck/model.gltf',
  trafficVan: '/assets/vehicles/traffic/van/model.gltf',
} as const;

function disposeSceneResources(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTexs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      for (const key of Object.keys(mat)) {
        const val = (mat as unknown as Record<string, unknown>)[key];
        if (val && (val as THREE.Texture).isTexture && !disposedTexs.has(val as THREE.Texture)) {
          disposedTexs.add(val as THREE.Texture);
          (val as THREE.Texture).dispose();
        }
      }
      if (!disposedMats.has(mat)) {
        disposedMats.add(mat);
        mat.dispose();
      }
    }
  });
}

/**
 * Normalizes a GLTF template so its lowest point sits at y = 0 and X/Z are centered.
 */
function normalizeTemplateOrigin(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const c = box.getCenter(new THREE.Vector3());
    root.position.x -= c.x;
    root.position.z -= c.z;
    root.position.y -= box.min.y;
    root.updateMatrixWorld(true);
  }
  return root;
}

/**
 * Loads all Phase 2A game-ready GLBs, nighttime urban HDRI, and auxiliary CC0 assets
 * with shared Draco decoding and PMREM generation.
 */
export async function loadAllGameAssets(
  renderer: THREE.WebGLRenderer,
): Promise<LoadedGameAssets> {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  const hdrLoader = new HDRLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const loadModel = async (url: string, normalize = false): Promise<THREE.Group> => {
    const gltf = await gltfLoader.loadAsync(url);
    const root = gltf.scene;
    if (normalize) normalizeTemplateOrigin(root);
    return root;
  };

  try {
    const [
      hdrTex,
      heroCoupe,
      secondaryCoupe,
      apartmentsStorefront,
      apartmentsTall,
      apartmentsCorner,
      factoryIndustrial,
      fireEscape,
      airconUnit,
      airductRun,
      rollershutterDoor,
      rollershutterWindow,
      streetLamp01,
      streetLamp02,
      floodLights,
      concreteBarrier,
      fireHydrant,
      utilityBox,
      manholeCover,
      metalTrashCan,
      securityCamera,
      koreanPayphone,
      palmTree,
      bridge01,
      trafficPolice,
      trafficTaxi,
      trafficTruck,
      trafficVan,
    ] = await Promise.all([
      hdrLoader.loadAsync(ASSET_URLS.nightHdri),
      loadModel(ASSET_URLS.heroCoupe),
      loadModel(ASSET_URLS.secondaryCoupe),
      loadModel(ASSET_URLS.apartmentsStorefront),
      loadModel(ASSET_URLS.apartmentsTall),
      loadModel(ASSET_URLS.apartmentsCorner),
      loadModel(ASSET_URLS.factoryIndustrial),
      loadModel(ASSET_URLS.fireEscape),
      loadModel(ASSET_URLS.airconUnit),
      loadModel(ASSET_URLS.airductRun),
      loadModel(ASSET_URLS.rollershutterDoor),
      loadModel(ASSET_URLS.rollershutterWindow),
      loadModel(ASSET_URLS.streetLamp01),
      loadModel(ASSET_URLS.streetLamp02),
      loadModel(ASSET_URLS.floodLights),
      loadModel(ASSET_URLS.concreteBarrier),
      loadModel(ASSET_URLS.fireHydrant),
      loadModel(ASSET_URLS.utilityBox),
      loadModel(ASSET_URLS.manholeCover),
      loadModel(ASSET_URLS.metalTrashCan),
      loadModel(ASSET_URLS.securityCamera),
      loadModel(ASSET_URLS.koreanPayphone),
      loadModel(ASSET_URLS.palmTree, true),
      loadModel(ASSET_URLS.bridge01, true),
      loadModel(ASSET_URLS.trafficPolice, true),
      loadModel(ASSET_URLS.trafficTaxi, true),
      loadModel(ASSET_URLS.trafficTruck, true),
      loadModel(ASSET_URLS.trafficVan, true),
    ]);

    const envTarget = pmrem.fromEquirectangular(hdrTex);
    hdrTex.dispose();
    pmrem.dispose();
    dracoLoader.dispose();

    const allModels = [
      heroCoupe,
      secondaryCoupe,
      apartmentsStorefront,
      apartmentsTall,
      apartmentsCorner,
      factoryIndustrial,
      fireEscape,
      airconUnit,
      airductRun,
      rollershutterDoor,
      rollershutterWindow,
      streetLamp01,
      streetLamp02,
      floodLights,
      concreteBarrier,
      fireHydrant,
      utilityBox,
      manholeCover,
      metalTrashCan,
      securityCamera,
      koreanPayphone,
      palmTree,
      bridge01,
      trafficPolice,
      trafficTaxi,
      trafficTruck,
      trafficVan,
    ];

    return {
      nightHdriEnvMap: envTarget.texture,
      heroCoupe,
      secondaryCoupe,
      apartmentsStorefront,
      apartmentsTall,
      apartmentsCorner,
      factoryIndustrial,
      fireEscape,
      airconUnit,
      airductRun,
      rollershutterDoor,
      rollershutterWindow,
      streetLamp01,
      streetLamp02,
      floodLights,
      concreteBarrier,
      fireHydrant,
      utilityBox,
      manholeCover,
      metalTrashCan,
      securityCamera,
      koreanPayphone,
      palmTree,
      bridge01,
      trafficPolice,
      trafficTaxi,
      trafficTruck,
      trafficVan,
      dispose() {
        envTarget.dispose();
        for (const m of allModels) disposeSceneResources(m);
      },
    };
  } catch (err) {
    pmrem.dispose();
    dracoLoader.dispose();
    throw err;
  }
}

/**
 * Clones a loaded GLB hierarchy while sharing geometry and material references
 * so repeated architectural bays and props cost zero extra VRAM.
 */
export function cloneModelSharingResources(
  template: THREE.Object3D,
  options: { castShadow?: boolean; receiveShadow?: boolean } = {},
): THREE.Group {
  const cloned = template.clone(true) as THREE.Group;
  if (options.castShadow !== undefined || options.receiveShadow !== undefined) {
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        if (options.castShadow !== undefined) obj.castShadow = options.castShadow;
        if (options.receiveShadow !== undefined) obj.receiveShadow = options.receiveShadow;
      }
    });
  }
  return cloned;
}

const _instCombined = new THREE.Matrix4();

/**
 * Extracts meshes from a loaded GLB template and emits InstancedMesh draw calls
 * for every placement matrix, preserving each sub-mesh's local transform.
 */
export function addInstancedGlbToGroup(
  parent: THREE.Group,
  template: THREE.Object3D,
  matrices: THREE.Matrix4[],
  options: {
    castShadow?: boolean;
    receiveShadow?: boolean;
    materialOverride?: THREE.Material;
  } = {},
): THREE.InstancedMesh[] {
  if (matrices.length === 0) return [];
  template.updateMatrixWorld(true);
  const created: THREE.InstancedMesh[] = [];

  template.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = options.materialOverride ?? mesh.material;
    const inst = new THREE.InstancedMesh(mesh.geometry, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      _instCombined.multiplyMatrices(matrices[i], mesh.matrixWorld);
      inst.setMatrixAt(i, _instCombined);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = options.castShadow ?? false;
    inst.receiveShadow = options.receiveShadow ?? true;
    parent.add(inst);
    created.push(inst);
  });

  return created;
}
