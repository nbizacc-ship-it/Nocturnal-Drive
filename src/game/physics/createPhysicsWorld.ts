import RAPIER from '@dimforge/rapier3d-compat';
import { ROAD_CONFIG } from '../config';

export interface PhysicsWorldContext {
  RAPIER: typeof RAPIER;
  world: RAPIER.World;
  groundBody: RAPIER.RigidBody;
  rebaseGround: (targetCenterZ: number) => void;
  dispose: () => void;
}

export async function createPhysicsWorld(): Promise<PhysicsWorldContext> {
  await RAPIER.init();

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;

  // Wide continuous ground road slab (3600m long) centered around play origin: top sits cleanly at y = 0.0
  const roadHalfW = ROAD_CONFIG.width / 2 + 24;
  const roadHalfL = 1800;
  const groundBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(roadHalfW, 0.5, roadHalfL).setFriction(0.95).setRestitution(0.05),
    groundBody,
  );

  return {
    RAPIER,
    world,
    groundBody,
    rebaseGround(targetCenterZ: number) {
      groundBody.setTranslation({ x: 0, y: -0.5, z: targetCenterZ }, true);
    },
    dispose() {
      world.free();
    },
  };
}
