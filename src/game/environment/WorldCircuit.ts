import { ROAD_CONFIG } from '../config';

export type DistrictId = 'downtown' | 'industrial' | 'freeway' | 'bridge';

export interface CircuitChunkSpec {
  chunkIndex: number;
  normalizedIndex: number;
  zStart: number; // less negative edge
  zEnd: number; // more negative edge (zStart - chunkLength)
  zMid: number;
  district: DistrictId;
  districtLabel: string;
  hasIntersection: boolean;
  hasGasStation: boolean;
  hasOverpass: boolean;
  hasBridgePylon: boolean;
  parkedSide: -1 | 0 | 1;
}

const CHUNK_LEN = ROAD_CONFIG.chunkLength; // 64m
const TOTAL_CHUNKS = ROAD_CONFIG.circuitChunkCount; // 1875 => 120 km

export const DISTRICT_LABELS: Record<DistrictId, string> = {
  downtown: 'Downtown Commercial',
  industrial: 'Harbor Industrial',
  freeway: 'Coastal Expressway',
  bridge: 'Storm Suspension Bridge',
};

export function normalizeChunkIndex(rawIndex: number): number {
  return ((rawIndex % TOTAL_CHUNKS) + TOTAL_CHUNKS) % TOTAL_CHUNKS;
}

export function getDistrictForNormalizedChunk(normIdx: number): DistrictId {
  // Deterministic 120 km tour (1,875 chunks) opening in Downtown Commercial with quick landmark reveals
  // plus recurring district transitions across ~2 hours of continuous play.
  const lapCycle = normIdx % 375; // 24 km super-sector cycling 5 times per 120 km loop
  if (lapCycle < 110) return 'downtown';
  if (lapCycle < 200) return 'industrial';
  if (lapCycle < 310) return 'freeway';
  return 'bridge';
}

export function resolveCircuitChunkSpec(chunkIndex: number, worldOriginZ = 0): CircuitChunkSpec {
  const norm = normalizeChunkIndex(chunkIndex);
  const district = getDistrictForNormalizedChunk(norm);

  const zStart = worldOriginZ - chunkIndex * CHUNK_LEN + 36;
  const zEnd = zStart - CHUNK_LEN;
  const zMid = (zStart + zEnd) * 0.5;

  // Gas station canopy right near start (chunk 2) + every 22nd downtown chunk
  const hasGasStation =
    district === 'downtown' && (norm === 2 || (norm > 6 && norm % 22 === 4));

  // Cross-street intersections in downtown & industrial (excluding gas station chunks)
  const hasIntersection =
    (district === 'downtown' || district === 'industrial') &&
    !hasGasStation &&
    (norm === 1 || norm % 3 === 1);

  // Curved elevated freeway overpasses visible early (chunk 4) & periodically along districts
  const hasOverpass =
    district !== 'bridge' && (norm === 4 || (norm > 6 && norm % 9 === 5));

  // Twin steel suspension bridge towers every 4th bridge chunk
  const hasBridgePylon = district === 'bridge' && norm % 4 === 0;

  const parkedSide: -1 | 0 | 1 =
    district === 'bridge' || hasIntersection || hasGasStation
      ? 0
      : norm % 2 === 0
        ? -1
        : 1;

  return {
    chunkIndex,
    normalizedIndex: norm,
    zStart,
    zEnd,
    zMid,
    district,
    districtLabel: DISTRICT_LABELS[district],
    hasIntersection,
    hasGasStation,
    hasOverpass,
    hasBridgePylon,
    parkedSide,
  };
}

export function computeCircuitProgress(
  totalForwardMeters: number,
  worldZ: number,
  worldOriginZ: number,
): {
  activeChunkIndex: number;
  district: DistrictId;
  districtLabel: string;
  circuitKm: number;
  loopProgressPct: number;
} {
  // Position relative to initial world origin
  const rawZFromStart = worldOriginZ - worldZ;
  const activeChunkIndex = Math.floor((rawZFromStart + 36) / CHUNK_LEN);
  const spec = resolveCircuitChunkSpec(activeChunkIndex, worldOriginZ);
  const loopMeters = ROAD_CONFIG.circuitChunkCount * ROAD_CONFIG.chunkLength;
  const wrappedMeters = ((totalForwardMeters % loopMeters) + loopMeters) % loopMeters;
  return {
    activeChunkIndex,
    district: spec.district,
    districtLabel: spec.districtLabel,
    circuitKm: Number((totalForwardMeters / 1000).toFixed(2)),
    loopProgressPct: Number(((wrappedMeters / loopMeters) * 100).toFixed(1)),
  };
}
