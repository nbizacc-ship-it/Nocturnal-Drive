export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';
export type CameraMode = 'chase' | 'hood' | 'orbit';

export function getNextCameraMode(current: CameraMode): CameraMode {
  if (current === 'chase') return 'hood';
  if (current === 'hood') return 'orbit';
  return 'chase';
}

export interface QualityProfile {
  label: string;
  renderScale: number;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  fogDensity: number;
  streetlightLights: number;
  reflectionEnabled: boolean;
  reflectionWidth: number;
  reflectionHeight: number;
  bloomEnabled: boolean;
  bloomStrength: number;
  maxRainDrops: number;
}

export const QUALITY_PROFILES: Record<QualityPreset, QualityProfile> = {
  low: {
    label: 'Low',
    renderScale: 0.8,
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    fogDensity: 0.0056,
    streetlightLights: 2,
    reflectionEnabled: false,
    reflectionWidth: 256,
    reflectionHeight: 144,
    bloomEnabled: false,
    bloomStrength: 0,
    maxRainDrops: 260,
  },
  medium: {
    label: 'Medium',
    renderScale: 0.94,
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    fogDensity: 0.0046,
    streetlightLights: 4,
    reflectionEnabled: true,
    reflectionWidth: 384,
    reflectionHeight: 216,
    bloomEnabled: true,
    bloomStrength: 0.34,
    maxRainDrops: 560,
  },
  high: {
    label: 'High',
    renderScale: 1.0,
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    fogDensity: 0.004,
    streetlightLights: 6,
    reflectionEnabled: true,
    reflectionWidth: 512,
    reflectionHeight: 288,
    bloomEnabled: true,
    bloomStrength: 0.4,
    maxRainDrops: 880,
  },
  ultra: {
    label: 'Ultra',
    renderScale: 1.0,
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 4096,
    fogDensity: 0.0036,
    streetlightLights: 8,
    reflectionEnabled: true,
    reflectionWidth: 640,
    reflectionHeight: 360,
    bloomEnabled: true,
    bloomStrength: 0.44,
    maxRainDrops: 1120,
  },
};

export const VEHICLE_CONFIG = {
  /** Measured hero_coupe.glb bounds: 2.34m W x 1.15m H x 4.36m D, minY = 0, forward = -Z */
  halfWidth: 1.12,
  halfHeight: 0.44,
  halfLength: 2.16,
  chassisCenterYOffset: 0.44,
  wheelRadius: 0.35,
  suspensionRestLength: 0.38,
  suspensionStiffness: 42,
  suspensionDamping: 6.2,
  engineAccel: 18.8,
  reverseAccel: 8.8,
  maxForwardSpeed: 54,
  maxReverseSpeed: 10.5,
  brakeDecel: 28,
  handbrakeDecel: 34,
  coastDrag: 0.28,
  maxSteerYawRate: 1.9,
  steerFadeSpeed: 34,
  lateralGrip: 9.6,
  handbrakeLateralGrip: 2.65,
  spawnPosition: { x: 2.1, y: 0.48, z: 14 },
  spawnYaw: 0,
} as const;

export const CAMERA_CONFIG = {
  /** Low rear chase offset framing wide rear haunches, taillights & wet reflections */
  chaseOffset: { x: 0, y: 1.44, z: 4.38 },
  chaseLookAhead: { x: 0, y: 0.66, z: -11.5 },
  /** Hood / cockpit vantage clearing the 1.15m coupe roof with clear wiper & road visibility */
  hoodOffset: { x: 0, y: 1.24, z: -0.66 },
  hoodLookAhead: { x: 0, y: 0.72, z: -22 },
  /** Base field of view */
  baseFov: 60,
  maxSpeedFovBonus: 11.0,
  positionDamping: 8.8,
  lookDamping: 12.0,
  lateralSway: 0.38,
} as const;

export const ROAD_CONFIG = {
  width: 18,
  length: 960,
  chunkLength: 64,
  /** 1,875 x 64m = 120,000m (120 km continuous circuit, ~2 hours at 60 km/h average) */
  circuitChunkCount: 1875,
  rebaseThresholdMeters: 1800,
  lampSpacing: 32,
} as const;
