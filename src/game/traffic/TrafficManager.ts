import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { cloneModelSharingResources, type LoadedGameAssets } from '../assets/GameAssetLoader';
import {
  isOutsideHeroProximity,
  pickClearAdjacentLane,
  stepTrafficVehicle,
  type TrafficPresenceProbe,
} from './trafficMath';

interface ManagedTrafficAgent {
  id: string;
  mesh: THREE.Group;
  body: RAPIER.RigidBody;
  laneX: number;
  targetLaneX: number;
  z: number;
  speed: number;
  targetSpeed: number;
  direction: -1 | 1; // -1 northbound (-Z), +1 southbound (+Z)
  isLowPolyPlaceholder: boolean;
  laneChangeCooldown: number;
  brakeLedMat: THREE.MeshStandardMaterial;
}

const WINDOW_AHEAD_M = 205;
const WINDOW_BEHIND_M = 115;
const LOW_POLY_CLEARANCE_M = 52;

const NORTHBOUND_LANES = [2.2, 5.4] as const;
const SOUTHBOUND_LANES = [-2.2, -5.4] as const;

function createBusSignTexture(routeText: string, bgHex: string, textHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = textHex;
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(routeText, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an illuminated nocturnal City Transit Bus (green/white or red/white livery)
 * facing -Z with warm passenger cabin windows, glowing destination LED board,
 * wheels, HVAC pod, headlights, and brake LED clusters.
 */
function createCityBusMesh(
  livery: 'green' | 'red',
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const bus = new THREE.Group();

  const accentHex = livery === 'green' ? 0x15803d : 0xb91c1c;
  const bodyWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.25,
    envMapIntensity: 0.85,
  });
  const liveryBandMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.28,
    metalness: 0.35,
    envMapIntensity: 0.9,
  });
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0f141c,
    roughness: 0.72,
    metalness: 0.35,
  });
  const cabinGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b8,
    emissive: 0xffd084,
    emissiveIntensity: 1.55,
    roughness: 0.14,
  });
  const windshieldMat = new THREE.MeshStandardMaterial({
    color: 0x101c2c,
    roughness: 0.08,
    metalness: 0.2,
    envMapIntensity: 1.2,
  });
  const headsignTex = createBusSignTexture(
    livery === 'green' ? '24 MIDTOWN EXP' : '90 HARBOR LOOP',
    '#090d14',
    livery === 'green' ? '#4ade80' : '#fbbf24',
  );
  const headsignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: headsignTex,
    emissive: 0xffffff,
    emissiveMap: headsignTex,
    emissiveIntensity: 1.9,
  });

  const lowerGeo = new THREE.BoxGeometry(2.46, 1.05, 10.6);
  const upperGeo = new THREE.BoxGeometry(2.42, 1.48, 10.45);
  const roofPodGeo = new THREE.BoxGeometry(1.75, 0.26, 4.4);
  const sideWinGeo = new THREE.BoxGeometry(2.45, 0.86, 8.2);
  const frontWindGeo = new THREE.BoxGeometry(2.24, 1.08, 0.08);
  const signGeo = new THREE.PlaneGeometry(1.65, 0.34);
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14);
  wheelGeo.rotateZ(Math.PI / 2);

  disposables.push(
    bodyWhiteMat,
    liveryBandMat,
    chassisDarkMat,
    cabinGlowMat,
    windshieldMat,
    headsignTex,
    headsignMat,
    lowerGeo,
    upperGeo,
    roofPodGeo,
    sideWinGeo,
    frontWindGeo,
    signGeo,
    wheelGeo,
  );

  const lower = new THREE.Mesh(lowerGeo, liveryBandMat);
  lower.position.set(0, 0.92, 0);
  const upper = new THREE.Mesh(upperGeo, bodyWhiteMat);
  upper.position.set(0, 2.18, 0);
  const roofPod = new THREE.Mesh(roofPodGeo, chassisDarkMat);
  roofPod.position.set(0, 3.04, 0.4);
  const sideWindows = new THREE.Mesh(sideWinGeo, cabinGlowMat);
  sideWindows.position.set(0, 2.12, 0.2);

  const frontGlass = new THREE.Mesh(frontWindGeo, windshieldMat);
  frontGlass.position.set(0, 2.02, -5.24);
  const backGlass = new THREE.Mesh(frontWindGeo, cabinGlowMat);
  backGlass.position.set(0, 2.18, 5.24);

  const headsign = new THREE.Mesh(signGeo, headsignMat);
  headsign.position.set(0, 2.74, -5.25);
  headsign.rotation.y = Math.PI;

  bus.add(lower, upper, roofPod, sideWindows, frontGlass, backGlass, headsign);

  // 4 Transit bus wheels
  for (const wz of [-3.35, 3.25]) {
    for (const wx of [-1.14, 1.14]) {
      const wheel = new THREE.Mesh(wheelGeo, chassisDarkMat);
      wheel.position.set(wx, 0.46, wz);
      bus.add(wheel);
    }
  }

  return bus;
}

/**
 * Multi-lane nocturnal traffic controller:
 * - Rolls dynamically within [heroZ - 205m, heroZ + 115m] so traffic stays dense across 120 km
 * - Includes illuminated City Transit Buses (green/white & red/white), coupes, taxis, police, vans, trucks
 * - Smooth lane-changing maneuvers when overtaking slower lead vehicles
 * - Origin-rebase aware (rebase(deltaZ)) and strict >=52m clearance for low-poly placeholders
 */
export class TrafficManager {
  private readonly agents: ManagedTrafficAgent[] = [];
  private readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly probes: TrafficPresenceProbe[] = [];

  constructor(
    private readonly rapier: typeof RAPIER,
    private readonly world: RAPIER.World,
    private readonly scene: THREE.Scene,
    assets: LoadedGameAssets,
  ) {
    const headGlowGeo = new THREE.BoxGeometry(0.28, 0.1, 0.08);
    const tailGlowGeo = new THREE.BoxGeometry(0.36, 0.11, 0.08);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xe6f2ff,
      emissive: 0xdbeafe,
      emissiveIntensity: 2.5,
    });
    this.disposables.push(headGlowGeo, tailGlowGeo, headMat);

    const paintTints = [0x1c283d, 0x2f1820, 0x1a2b25, 0x252a34, 0x102238, 0x2b1d12];

    const specs: Array<{
      id: string;
      kind: 'coupe' | 'bus-green' | 'bus-red' | 'lowpoly';
      template?: THREE.Group;
      laneX: number;
      z: number;
      speed: number;
      direction: -1 | 1;
      isLowPoly: boolean;
      halfW: number;
      halfL: number;
      scale: number;
      tintIndex?: number;
    }> = [
      // Closer / mid-ground secondary coupes
      { id: 'coupe-1', kind: 'coupe', template: assets.secondaryCoupe, laneX: 5.4, z: -46, speed: 16.5, direction: -1, isLowPoly: false, halfW: 0.9, halfL: 1.95, scale: 1.06, tintIndex: 0 },
      { id: 'coupe-2', kind: 'coupe', template: assets.secondaryCoupe, laneX: -2.2, z: -64, speed: 15.0, direction: 1, isLowPoly: false, halfW: 0.9, halfL: 1.95, scale: 1.06, tintIndex: 1 },
      { id: 'coupe-3', kind: 'coupe', template: assets.secondaryCoupe, laneX: 2.2, z: -124, speed: 18.2, direction: -1, isLowPoly: false, halfW: 0.9, halfL: 1.95, scale: 1.06, tintIndex: 2 },
      { id: 'coupe-4', kind: 'coupe', template: assets.secondaryCoupe, laneX: -5.4, z: -148, speed: 13.8, direction: 1, isLowPoly: false, halfW: 0.9, halfL: 1.95, scale: 1.06, tintIndex: 3 },
      { id: 'coupe-5', kind: 'coupe', template: assets.secondaryCoupe, laneX: 5.4, z: -182, speed: 19.0, direction: -1, isLowPoly: false, halfW: 0.9, halfL: 1.95, scale: 1.06, tintIndex: 4 },
      { id: 'coupe-6', kind: 'coupe', template: assets.secondaryCoupe, laneX: -2.2, z: 38, speed: 16.2, direction: 1, isLowPoly: false, halfW: 0.9, halfL: 1.95, scale: 1.06, tintIndex: 5 },
      // Illuminated City Transit Buses (full-detail procedural geometry)
      { id: 'bus-green-1', kind: 'bus-green', laneX: 5.4, z: -92, speed: 11.2, direction: -1, isLowPoly: false, halfW: 1.24, halfL: 5.3, scale: 1.0 },
      { id: 'bus-red-1', kind: 'bus-red', laneX: -5.4, z: -112, speed: 11.8, direction: 1, isLowPoly: false, halfW: 1.24, halfL: 5.3, scale: 1.0 },
      { id: 'bus-green-2', kind: 'bus-green', laneX: 5.4, z: -198, speed: 11.5, direction: -1, isLowPoly: false, halfW: 1.24, halfL: 5.3, scale: 1.0 },
      // Far-lane Kenney traffic placeholders (strictly gated outside >=52m hero clearance)
      { id: 'taxi-1', kind: 'lowpoly', template: assets.trafficTaxi, laneX: -2.2, z: -158, speed: 15.5, direction: 1, isLowPoly: true, halfW: 0.92, halfL: 2.0, scale: 1.18 },
      { id: 'police-1', kind: 'lowpoly', template: assets.trafficPolice, laneX: 2.2, z: -168, speed: 18.0, direction: -1, isLowPoly: true, halfW: 0.92, halfL: 2.0, scale: 1.18 },
      { id: 'truck-1', kind: 'lowpoly', template: assets.trafficTruck, laneX: -5.4, z: -178, speed: 12.2, direction: 1, isLowPoly: true, halfW: 1.05, halfL: 2.5, scale: 1.25 },
      { id: 'van-1', kind: 'lowpoly', template: assets.trafficVan, laneX: 5.4, z: -135, speed: 14.5, direction: -1, isLowPoly: true, halfW: 0.96, halfL: 2.1, scale: 1.2 },
    ];

    for (const s of specs) {
      const container = new THREE.Group();
      let model: THREE.Group;

      if (s.kind === 'bus-green') {
        model = createCityBusMesh('green', this.disposables);
      } else if (s.kind === 'bus-red') {
        model = createCityBusMesh('red', this.disposables);
      } else {
        model = cloneModelSharingResources(s.template!, { castShadow: false, receiveShadow: true });
        model.scale.setScalar(s.scale);
        if (s.isLowPoly) {
          model.rotation.y = Math.PI;
        }
        if (s.tintIndex !== undefined) {
          const tintColor = paintTints[s.tintIndex % paintTints.length];
          model.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh || !mesh.material) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial && /body|paint/i.test(m.name)) {
                const cloned = m.clone();
                cloned.color.setHex(tintColor);
                cloned.roughness = 0.28;
                cloned.metalness = 0.48;
                mesh.material = cloned;
                this.disposables.push(cloned);
              }
            }
          });
        }
      }

      container.add(model);

      const brakeLedMat = new THREE.MeshStandardMaterial({
        color: 0x520408,
        emissive: 0xff162e,
        emissiveIntensity: 1.95,
      });
      this.disposables.push(brakeLedMat);

      const lightHalfX = s.kind.startsWith('bus') ? 0.95 : 0.58;
      const lightY = s.kind.startsWith('bus') ? 0.85 : 0.62;
      for (const lx of [-lightHalfX, lightHalfX]) {
        const hl = new THREE.Mesh(headGlowGeo, headMat);
        hl.position.set(lx, lightY - 0.05, -s.halfL + 0.06);
        const tl = new THREE.Mesh(tailGlowGeo, brakeLedMat);
        tl.position.set(lx, lightY + 0.05, s.halfL - 0.06);
        container.add(hl, tl);
      }

      container.position.set(s.laneX, 0, s.z);
      container.rotation.y = s.direction === -1 ? 0 : Math.PI;
      this.group.add(container);

      const bodyHeight = s.kind.startsWith('bus') ? 1.45 : 0.68;
      const bodyDesc = this.rapier.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(s.laneX, bodyHeight, s.z)
        .setRotation(
          s.direction === -1
            ? { x: 0, y: 0, z: 0, w: 1 }
            : { x: 0, y: 1, z: 0, w: 0 },
        );
      const body = this.world.createRigidBody(bodyDesc);
      this.world.createCollider(
        this.rapier.ColliderDesc.cuboid(s.halfW, bodyHeight, s.halfL)
          .setFriction(0.35)
          .setRestitution(0.2),
        body,
      );

      this.agents.push({
        id: s.id,
        mesh: container,
        body,
        laneX: s.laneX,
        targetLaneX: s.laneX,
        z: s.z,
        speed: s.speed,
        targetSpeed: s.speed,
        direction: s.direction,
        isLowPolyPlaceholder: s.isLowPoly,
        laneChangeCooldown: 2 + Math.random() * 4,
        brakeLedMat,
      });
    }

    this.scene.add(this.group);
  }

  public update(heroX: number, heroZ: number, dt: number): void {
    const minZ = heroZ - WINDOW_AHEAD_M;
    const maxZ = heroZ + WINDOW_BEHIND_M;

    this.probes.length = 0;
    this.probes.push({ laneX: heroX, z: heroZ });
    for (const a of this.agents) {
      this.probes.push({ laneX: a.targetLaneX, z: a.z });
    }

    for (let i = 0; i < this.agents.length; i++) {
      const agent = this.agents[i];
      agent.laneChangeCooldown = Math.max(0, agent.laneChangeCooldown - dt);

      let minGap = 999;
      for (let j = 0; j < this.agents.length; j++) {
        if (i === j) continue;
        const other = this.agents[j];
        if (Math.abs(other.laneX - agent.laneX) > 1.65) continue;
        const delta = (other.z - agent.z) * agent.direction;
        if (delta > 0 && delta < minGap) {
          minGap = delta;
        }
      }

      if (Math.abs(heroX - agent.laneX) < 1.95) {
        const heroDelta = (heroZ - agent.z) * agent.direction;
        if (heroDelta > 0 && heroDelta < minGap) {
          minGap = heroDelta;
        }
      }

      // Trigger smooth overtaking lane change when blocked ahead & adjacent lane is clear
      if (
        !agent.id.startsWith('bus') &&
        agent.laneChangeCooldown <= 0 &&
        Math.abs(agent.laneX - agent.targetLaneX) < 0.08 &&
        minGap > 11 &&
        minGap < 30
      ) {
        const lanes = agent.direction === -1 ? NORTHBOUND_LANES : SOUTHBOUND_LANES;
        const altLane = pickClearAdjacentLane(agent.laneX, agent.z, agent.direction, lanes, this.probes);
        if (altLane !== null) {
          agent.targetLaneX = altLane;
          agent.laneChangeCooldown = 5.5;
        }
      }

      const prevLaneX = agent.laneX;
      const laneDiff = agent.targetLaneX - agent.laneX;
      if (Math.abs(laneDiff) > 0.02) {
        agent.laneX += laneDiff * (1 - Math.exp(-3.4 * dt));
      } else {
        agent.laneX = agent.targetLaneX;
      }

      const stepped = stepTrafficVehicle(
        {
          z: agent.z,
          speed: agent.speed,
          targetSpeed: agent.targetSpeed,
          direction: agent.direction,
        },
        minGap,
        minZ,
        maxZ,
        dt,
      );

      agent.z = stepped.nextZ;
      agent.speed = stepped.nextSpeed;
      agent.brakeLedMat.emissiveIntensity = stepped.isBraking ? 4.8 : 1.95;

      // Subtle yaw lean during lane change
      const baseYaw = agent.direction === -1 ? 0 : Math.PI;
      const latVel = (agent.laneX - prevLaneX) / Math.max(dt, 1 / 120);
      const steerLean = THREE.MathUtils.clamp(-latVel * 0.04, -0.14, 0.14);
      agent.mesh.rotation.y = baseYaw + steerLean;

      const inRange = Math.abs(heroZ - agent.z) < 195;
      const allowVisible =
        !agent.isLowPolyPlaceholder ||
        isOutsideHeroProximity(heroZ, agent.z, LOW_POLY_CLEARANCE_M);

      agent.mesh.visible = allowVisible && inRange;
      agent.mesh.position.set(agent.laneX, 0, agent.z);

      const colliderY = allowVisible ? (agent.id.startsWith('bus') ? 1.45 : 0.68) : -30;
      agent.body.setNextKinematicTranslation({ x: agent.laneX, y: colliderY, z: agent.z });
    }
  }

  public rebase(deltaZ: number): void {
    for (const agent of this.agents) {
      agent.z += deltaZ;
      agent.mesh.position.z = agent.z;
      const cur = agent.body.translation();
      agent.body.setTranslation({ x: cur.x, y: cur.y, z: agent.z }, true);
    }
  }

  public dispose(): void {
    this.scene.remove(this.group);
    for (const agent of this.agents) {
      this.world.removeRigidBody(agent.body);
    }
    this.agents.length = 0;
    for (const d of this.disposables) d.dispose();
  }
}
