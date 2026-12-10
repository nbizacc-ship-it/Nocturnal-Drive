import RAPIER from '@dimforge/rapier3d-compat';
import { ROAD_CONFIG } from '../config';

export interface PhysicsWorldContext {
  RAPIER: typeof RAPIER;
  world: RAPIER.World;
  syncGroundToZ: (carZ: number) => void;
  dispose: () => void;
}

export async function createPhysicsWorld(): Promise<PhysicsWorldContext> {
  await RAPIER.init();

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;

  // Rolling ground road slab centered under active streaming window (top surface at y = 0.0)
  const roadHalfW = ROAD_CONFIG.width / 2 + 24;
  const roadHalfL = 720;
  const groundBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, -240),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(roadHalfW, 0.5, roadHalfL).setFriction(0.95).setRestitution(0.05),
    groundBody,
  );

  return {
    RAPIER,
    world,
    syncGroundToZ(carZ: number) {
      groundBody.setTranslation({ x: 0, y: -0.5, z: carZ - 120 }, false);
    },
    dispose() {
      world.free();
    },
  };
}
