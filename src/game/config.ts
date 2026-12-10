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
    fogDensity: 0.0058,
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
    fogDensity: 0.0048,
    streetlightLights: 4,
    reflectionEnabled: true,
    reflectionWidth: 384,
    reflectionHeight: 216,
    bloomEnabled: true,
    bloomStrength: 0.36,
    maxRainDrops: 540,
  },
  high: {
    label: 'High',
    renderScale: 1.0,
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    fogDensity: 0.0040,
    streetlightLights: 6,
    reflectionEnabled: true,
    reflectionWidth: 512,
    reflectionHeight: 288,
    bloomEnabled: true,
    bloomStrength: 0.44,
    maxRainDrops: 850,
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
    bloomStrength: 0.50,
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
  reverseAccel: 9.0,
  maxForwardSpeed: 54,
  maxReverseSpeed: 10.5,
  brakeDecel: 28,
  handbrakeDecel: 36,
  coastDrag: 0.28,
  maxSteerYawRate: 1.88,
  steerFadeSpeed: 36,
  lateralGrip: 9.4,
  handbrakeLateralGrip: 2.65,
  spawnPosition: { x: 2.1, y: 0.48, z: 14 },
  spawnYaw: 0,
} as const;

export const CAMERA_CONFIG = {
  /** Low rear chase offset framing wide rear haunches, taillights & wet reflections */
  chaseOffset: { x: 0, y: 1.44, z: 4.38 },
  chaseLookAhead: { x: 0, y: 0.66, z: -11.5 },
  /** Hood / cowl vantage just clear of the coupe roofline, framing the sculpted hood edge */
  hoodOffset: { x: 0, y: 1.24, z: -0.66 },
  hoodLookAhead: { x: 0, y: 0.72, z: -22 },
  /** Base field of view */
  baseFov: 60,
  maxSpeedFovBonus: 11.5,
  positionDamping: 8.8,
  lookDamping: 12.0,
  lateralSway: 0.36,
} as const;

export const ROAD_CONFIG = {
  width: 18,
  length: 640,
  lampSpacing: 32,
  chunkLength: 64,
  circuitChunkCount: 1875, // 1875 * 64m = 120,000m (120km ~ 2 hours continuous play)
  rebaseThresholdMeters: 1200,
} as const;
