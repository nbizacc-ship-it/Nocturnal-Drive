import * as THREE from 'three';
import { ROAD_CONFIG } from '../config';

export interface LandmarkAssetsContext {
  concreteMat: THREE.Material;
  darkSteelMat: THREE.Material;
  martTexture: THREE.Texture;
  bridgeModel: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Builds the neon cobalt & crimson Apex Fuel Gas Station plaza with luminous fascia bands,
 * illuminated pump islands, convenience mart bay, and wet-puddle glow anchor.
 */
export function createGasStationLandmark(
  ctx: LandmarkAssetsContext,
  side: -1 | 1,
  sidewalkWidth: number,
  zMid: number,
): { group: THREE.Group; lights: Array<{ x: number; y: number; z: number; color: number; intensity: number }> } {
  const group = new THREE.Group();
  const plazaX = side * (ROAD_CONFIG.width / 2 + sidewalkWidth + 7.2);
  group.position.set(plazaX, 0, zMid);

  const canopyRoofGeo = new THREE.BoxGeometry(13.2, 0.9, 20);
  const fasciaSideGeo = new THREE.BoxGeometry(0.18, 0.18, 20.2);
  const fasciaFrontGeo = new THREE.BoxGeometry(13.4, 0.18, 0.18);
  const colGeo = new THREE.BoxGeometry(0.58, 5.2, 0.58);
  const islandGeo = new THREE.BoxGeometry(1.5, 0.24, 3.8);
  const pumpGeo = new THREE.BoxGeometry(0.9, 1.85, 0.65);
  const screenGeo = new THREE.BoxGeometry(0.94, 0.42, 0.34);
  const martGeo = new THREE.BoxGeometry(7.2, 4.9, 17);
  const pylonGeo = new THREE.BoxGeometry(1.4, 9.6, 0.45);
  const pylonBandGeo = new THREE.BoxGeometry(1.46, 0.38, 0.5);

  const neonBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x2563eb,
    emissiveIntensity: 3.6,
  });
  const neonRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 3.4,
  });
  const pumpAmberMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
  });
  const martMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2e0,
    map: ctx.martTexture,
    emissive: 0xffe8cc,
    emissiveMap: ctx.martTexture,
    emissiveIntensity: 0.68,
    roughness: 0.42,
  });

  ctx.disposables.push(
    canopyRoofGeo,
    fasciaSideGeo,
    fasciaFrontGeo,
    colGeo,
    islandGeo,
    pumpGeo,
    screenGeo,
    martGeo,
    pylonGeo,
    pylonBandGeo,
    neonBlueMat,
    neonRedMat,
    pumpAmberMat,
    martMat,
  );

  const canopyRoof = new THREE.Mesh(canopyRoofGeo, ctx.concreteMat);
  canopyRoof.position.set(0, 5.45, 0);
  group.add(canopyRoof);

  const edgeX = -side * 6.62;
  const blueSide = new THREE.Mesh(fasciaSideGeo, neonBlueMat);
  blueSide.position.set(edgeX, 5.18, 0);
  const redSide = new THREE.Mesh(fasciaSideGeo, neonRedMat);
  redSide.position.set(edgeX, 5.52, 0);

  const blueFront = new THREE.Mesh(fasciaFrontGeo, neonBlueMat);
  blueFront.position.set(0, 5.18, 10.1);
  const redFront = new THREE.Mesh(fasciaFrontGeo, neonRedMat);
  redFront.position.set(0, 5.52, 10.1);
  group.add(blueSide, redSide, blueFront, redFront);

  for (const cz of [-6.0, 6.0]) {
    for (const cx of [-3.4, 3.4]) {
      const col = new THREE.Mesh(colGeo, ctx.concreteMat);
      col.position.set(cx, 2.6, cz);
      group.add(col);
    }
    const island = new THREE.Mesh(islandGeo, ctx.concreteMat);
    island.position.set(0, 0.12, cz);
    const pump = new THREE.Mesh(pumpGeo, ctx.darkSteelMat);
    pump.position.set(0, 1.05, cz);
    const screen = new THREE.Mesh(screenGeo, pumpAmberMat);
    screen.position.set(0, 1.48, cz);
    group.add(island, pump, screen);
  }

  const mart = new THREE.Mesh(martGeo, martMat);
  mart.position.set(side * 8.4, 2.45, 0);
  group.add(mart);

  // Roadside neon price pylon facing oncoming drivers
  const pylon = new THREE.Mesh(pylonGeo, ctx.darkSteelMat);
  pylon.position.set(-side * 7.8, 4.8, 12.2);
  const pBlue = new THREE.Mesh(pylonBandGeo, neonBlueMat);
  pBlue.position.set(-side * 7.8, 8.6, 12.2);
  const pRed = new THREE.Mesh(pylonBandGeo, neonRedMat);
  pRed.position.set(-side * 7.8, 7.9, 12.2);
  group.add(pylon, pBlue, pRed);

  return {
    group,
    lights: [
      { x: plazaX - side * 2.2, y: 4.5, z: zMid, color: 0x3b82f6, intensity: 11.5 },
      { x: plazaX - side * 4.5, y: 3.4, z: zMid + 6, color: 0xef4444, intensity: 4.8 },
    ],
  };
}

/**
 * Builds a sweeping curved concrete elevated freeway viaduct high above the street,
 * supported by heavy concrete piers and amber sodium deck luminaires.
 */
export function createOverpassLandmark(
  ctx: LandmarkAssetsContext,
  zMid: number,
): THREE.Group {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-82, 13.8, zMid + 14),
    new THREE.Vector3(-26, 14.5, zMid + 2),
    new THREE.Vector3(26, 14.5, zMid - 4),
    new THREE.Vector3(82, 13.6, zMid - 16),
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

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    steps: 22,
    bevelEnabled: false,
    extrudePath: curve,
  });
  const pierGeo = new THREE.CylinderGeometry(1.15, 1.35, 15, 10);
  const lampGeo = new THREE.SphereGeometry(0.28, 6, 6);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffd296,
    emissive: 0xffa73d,
    emissiveIntensity: 3.1,
  });
  ctx.disposables.push(deckGeo, pierGeo, lampGeo, lampMat);

  group.add(new THREE.Mesh(deckGeo, ctx.concreteMat));

  for (const t of [0.28, 0.72]) {
    const pt = curve.getPoint(t);
    const pier = new THREE.Mesh(pierGeo, ctx.concreteMat);
    pier.position.set(pt.x, pt.y / 2, pt.z);
    group.add(pier);
  }

  for (let l = 1; l <= 5; l++) {
    const pt = curve.getPoint(l / 6);
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(pt.x, pt.y + 3.1, pt.z);
    group.add(lamp);
  }

  // Secondary pedestrian/truss span behind main viaduct
  const truss = ctx.bridgeModel.clone(true);
  truss.scale.setScalar(3.1);
  truss.position.set(0, 12.6, zMid - 38);
  group.add(truss);

  return group;
}

/**
 * Builds a Storm Suspension Bridge deck span with side barriers, dark bay water below,
 * and optional towering steel suspension pylons & stay cables.
 */
export function createSuspensionBridgeChunk(
  ctx: LandmarkAssetsContext,
  chunkLength: number,
  zMid: number,
  withPylon: boolean,
): THREE.Group {
  const group = new THREE.Group();

  const edgeCurbGeo = new THREE.BoxGeometry(0.65, 1.05, chunkLength);
  const railGeo = new THREE.BoxGeometry(0.14, 0.14, chunkLength);
  const waterGeo = new THREE.PlaneGeometry(340, chunkLength);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x040912,
    roughness: 0.16,
    metalness: 0.35,
    envMapIntensity: 0.75,
  });
  ctx.disposables.push(edgeCurbGeo, railGeo, waterGeo, waterMat);

  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -10.5, zMid);
  group.add(water);

  for (const side of [-1, 1] as const) {
    const bx = side * (ROAD_CONFIG.width / 2 + 0.5);
    const wall = new THREE.Mesh(edgeCurbGeo, ctx.concreteMat);
    wall.position.set(bx, 0.52, zMid);
    const rail = new THREE.Mesh(railGeo, ctx.darkSteelMat);
    rail.position.set(bx, 1.28, zMid);
    group.add(wall, rail);
  }

  if (withPylon) {
    const towerColGeo = new THREE.BoxGeometry(1.5, 42, 1.8);
    const crossBeamGeo = new THREE.BoxGeometry(ROAD_CONFIG.width + 6, 1.6, 1.5);
    const cableGeo = new THREE.CylinderGeometry(0.06, 0.06, 44, 6);
    const beaconGeo = new THREE.SphereGeometry(0.38, 6, 6);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff2238,
      emissiveIntensity: 3.4,
    });
    ctx.disposables.push(towerColGeo, crossBeamGeo, cableGeo, beaconGeo, beaconMat);

    for (const side of [-1, 1] as const) {
      const tx = side * (ROAD_CONFIG.width / 2 + 2.2);
      const tower = new THREE.Mesh(towerColGeo, ctx.darkSteelMat);
      tower.position.set(tx, 16, zMid);
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(tx, 37.5, zMid);
      group.add(tower, beacon);

      // Forward & backward stay cables anchoring into bridge edge
      for (const dir of [-1, 1] as const) {
        const cable = new THREE.Mesh(cableGeo, ctx.darkSteelMat);
        cable.position.set(tx - side * 0.6, 18.5, zMid + dir * 13);
        cable.rotation.x = dir * 0.58;
        group.add(cable);
      }
    }

    for (const h of [15.5, 29.5]) {
      const beam = new THREE.Mesh(crossBeamGeo, ctx.darkSteelMat);
      beam.position.set(0, h, zMid);
      group.add(beam);
    }
  }

  return group;
}
