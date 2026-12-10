import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isOutsideHeroProximity,
  pickClearAdjacentLane,
  stepTrafficVehicle,
} from './trafficMath';

test('traffic vehicles brake smoothly when approaching lead car or hero obstacle', () => {
  const openRoad = stepTrafficVehicle(
    { z: -100, speed: 12, targetSpeed: 16, direction: -1 },
    60,
    -900,
    40,
    1 / 60,
  );
  assert.ok(openRoad.nextSpeed > 12);
  assert.equal(openRoad.isBraking, false);

  const closeBehind = stepTrafficVehicle(
    { z: -100, speed: 15, targetSpeed: 16, direction: -1 },
    9,
    -900,
    40,
    1 / 60,
  );
  assert.ok(closeBehind.nextSpeed < 15);
  assert.equal(closeBehind.isBraking, true);
});

test('low-poly placeholder traffic respects minimum clearance distance from hero coupe', () => {
  assert.equal(isOutsideHeroProximity(14, -10, 52), false);
  assert.equal(isOutsideHeroProximity(14, -60, 52), true);
});

test('pickClearAdjacentLane selects clear parallel lane and rejects occupied lane', () => {
  const lanes = [2.2, 5.4] as const;
  const clear = pickClearAdjacentLane(5.4, -100, -1, lanes, [
    { laneX: 5.4, z: -115 },
    { laneX: 2.2, z: -160 },
  ]);
  assert.equal(clear, 2.2);

  const blocked = pickClearAdjacentLane(5.4, -100, -1, lanes, [
    { laneX: 5.4, z: -115 },
    { laneX: 2.2, z: -108 },
  ]);
  assert.equal(blocked, null);
});

