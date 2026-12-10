export interface TrafficLaneState {
  z: number;
  speed: number;
  targetSpeed: number;
  direction: -1 | 1; // -1 moves northbound (-Z), +1 moves southbound (+Z)
}

export interface TrafficStepOutput {
  nextZ: number;
  nextSpeed: number;
  isBraking: boolean;
}

export interface TrafficPresenceProbe {
  laneX: number;
  z: number;
}

/**
 * Computes lightweight car-following spacing and braking response.
 * Keeps traffic safely spaced ahead of both lead traffic and the player vehicle.
 */
export function stepTrafficVehicle(
  self: TrafficLaneState,
  minGapAheadMeters: number,
  corridorMinZ: number,
  corridorMaxZ: number,
  dt: number,
): TrafficStepOutput {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  let desiredSpeed = self.targetSpeed;
  let isBraking = false;

  if (minGapAheadMeters < 11.5) {
    desiredSpeed = 0;
    isBraking = true;
  } else if (minGapAheadMeters < 26) {
    const t = (minGapAheadMeters - 11.5) / 14.5;
    desiredSpeed = self.targetSpeed * t * 0.75;
    isBraking = desiredSpeed < self.speed - 0.5;
  }

  const rate = desiredSpeed < self.speed ? 9.5 : 4.2;
  const factor = 1 - Math.exp(-rate * safeDt);
  const nextSpeed = Math.max(0, self.speed + (desiredSpeed - self.speed) * factor);
  let nextZ = self.z + self.direction * nextSpeed * safeDt;

  if (self.direction === -1 && nextZ < corridorMinZ) {
    nextZ = corridorMaxZ;
  } else if (self.direction === 1 && nextZ > corridorMaxZ) {
    nextZ = corridorMinZ;
  }

  return { nextZ, nextSpeed, isBraking };
}

/**
 * Evaluates whether an agent can safely switch to an adjacent same-direction lane
 * when blocked by slower lead traffic.
 */
export function pickClearAdjacentLane(
  currentLaneX: number,
  agentZ: number,
  direction: -1 | 1,
  sameDirectionLanes: readonly number[],
  nearbyVehicles: readonly TrafficPresenceProbe[],
): number | null {
  for (const candidateLane of sameDirectionLanes) {
    if (Math.abs(candidateLane - currentLaneX) < 1.2) continue;

    let blocked = false;
    for (const v of nearbyVehicles) {
      if (Math.abs(v.laneX - candidateLane) > 1.75) continue;
      const aheadDelta = (v.z - agentZ) * direction;
      if (aheadDelta >= -17 && aheadDelta <= 28) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      return candidateLane;
    }
  }
  return null;
}

/**
 * Determines whether a low-poly CC0 placeholder traffic vehicle is safely outside
 * the player's immediate visual zone so it never sits side-by-side with the hero coupe.
 */
export function isOutsideHeroProximity(
  heroZ: number,
  trafficZ: number,
  minClearanceMeters = 52,
): boolean {
  return Math.abs(trafficZ - heroZ) >= minClearanceMeters;
}
