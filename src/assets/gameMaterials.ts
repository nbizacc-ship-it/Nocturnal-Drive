import * as THREE from 'three';

export interface AutomotivePaintPreset {
  id: 'midnight_graphite' | 'obsidian_navy' | 'crimson_noir' | 'gunmetal_silver';
  label: string;
  baseColorHex: number;
  accentColorHex: number;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  ior: number;
  specularColorHex: number;
}

/**
 * Calibrated layered dielectric + metallic-flake basecoat presets.
 * Metalness stays in [0.42, 0.62] so paint reads as pigmented automotive lacquer
 * with clearcoat Fresnel reflections rather than bare brushed metal.
 */
export const HERO_PAINT_PRESETS: Record<AutomotivePaintPreset['id'], AutomotivePaintPreset> = {
  midnight_graphite: {
    id: 'midnight_graphite',
    label: 'Torched Graphite',
    baseColorHex: 0x0c121c,
    accentColorHex: 0x070a10,
    metalness: 0.46,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    ior: 1.52,
    specularColorHex: 0xcfe2ff,
  },
  obsidian_navy: {
    id: 'obsidian_navy',
    label: 'Obsidian Midnight',
    baseColorHex: 0x0e1a2e,
    accentColorHex: 0x080c14,
    metalness: 0.52,
    roughness: 0.27,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.54,
    specularColorHex: 0xbfd8ff,
  },
  crimson_noir: {
    id: 'crimson_noir',
    label: 'Crimson Noir',
    baseColorHex: 0x3b0912,
    accentColorHex: 0x10070a,
    metalness: 0.48,
    roughness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.53,
    specularColorHex: 0xffd2d9,
  },
  gunmetal_silver: {
    id: 'gunmetal_silver',
    label: 'Storm Gunmetal',
    baseColorHex: 0x343e4f,
    accentColorHex: 0x141923,
    metalness: 0.62,
    roughness: 0.29,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.52,
    specularColorHex: 0xe6eefc,
  },
};

export interface WetAsphaltCalibration {
  baseColorTint: number;
  dryRoughness: number;
  dampRoughness: number;
  puddleMinRoughness: number;
  puddleCoverage: number;
  clearcoat: number;
  clearcoatRoughness: number;
  normalScale: number;
  envMapIntensity: number;
}

export const WET_ASPHALT_PRESETS: Record<'Asphalt033' | 'Road012A' | 'road_damaged', WetAsphaltCalibration> = {
  Asphalt033: {
    baseColorTint: 0x2c323b,
    dryRoughness: 0.76,
    dampRoughness: 0.44,
    puddleMinRoughness: 0.11,
    puddleCoverage: 0.42,
    clearcoat: 0.48,
    clearcoatRoughness: 0.16,
    normalScale: 1.18,
    envMapIntensity: 0.72,
  },
  Road012A: {
    baseColorTint: 0x333944,
    dryRoughness: 0.72,
    dampRoughness: 0.40,
    puddleMinRoughness: 0.12,
    puddleCoverage: 0.36,
    clearcoat: 0.44,
    clearcoatRoughness: 0.17,
    normalScale: 1.08,
    envMapIntensity: 0.70,
  },
  road_damaged: {
    baseColorTint: 0x2a3038,
    dryRoughness: 0.80,
    dampRoughness: 0.48,
    puddleMinRoughness: 0.10,
    puddleCoverage: 0.48,
    clearcoat: 0.54,
    clearcoatRoughness: 0.15,
    normalScale: 1.28,
    envMapIntensity: 0.76,
  },
};

export function createMetallicFlakeNormalMap(repeatX = 22, repeatY = 32): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const h1 = Math.sin(i * 12.9898) * 43758.5453;
    const h2 = Math.cos(i * 78.233) * 29483.197;
    const nx = 128 + Math.round(((h1 - Math.floor(h1)) - 0.5) * 24);
    const ny = 128 + Math.round(((h2 - Math.floor(h2)) - 0.5) * 24);
    data[i * 4] = nx;
    data[i * 4 + 1] = ny;
    data[i * 4 + 2] = 248;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWetClearcoatNormalMap(repeatX = 8, repeatY = 12): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 200; i++) {
    const x = Math.abs((Math.sin(i * 19.73) * 43758.54) % 1) * size;
    const y = Math.abs((Math.cos(i * 51.19) * 29183.17) % 1) * size;
    const r = 1.1 + (i % 4) * 0.5;
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
    g.addColorStop(0, 'rgb(148, 148, 255)');
    g.addColorStop(0.6, 'rgb(108, 112, 255)');
    g.addColorStop(1, 'rgb(128, 128, 255)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createLayeredAutomotivePaintMaterial(
  preset: AutomotivePaintPreset,
  options: {
    isAccent?: boolean;
    flakeNormal?: THREE.Texture;
    dropletNormal?: THREE.Texture;
    envMapIntensity?: number;
  } = {},
): THREE.MeshPhysicalMaterial {
  const isAccent = Boolean(options.isAccent);
  return new THREE.MeshPhysicalMaterial({
    name: isAccent ? `Paint2_${preset.id}` : `Paint1_${preset.id}`,
    color: isAccent ? preset.accentColorHex : preset.baseColorHex,
    metalness: isAccent ? Math.max(0.38, preset.metalness - 0.1) : preset.metalness,
    roughness: isAccent ? Math.min(0.38, preset.roughness + 0.06) : preset.roughness,
    normalMap: options.flakeNormal ?? null,
    normalScale: new THREE.Vector2(0.06, 0.06),
    clearcoat: isAccent ? preset.clearcoat * 0.88 : preset.clearcoat,
    clearcoatRoughness: isAccent ? preset.clearcoatRoughness + 0.03 : preset.clearcoatRoughness,
    clearcoatNormalMap: options.dropletNormal ?? null,
    clearcoatNormalScale: new THREE.Vector2(0.032, 0.032),
    ior: preset.ior,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(preset.specularColorHex),
    envMapIntensity: options.envMapIntensity ?? 1.48,
  });
}

export function createTintedAutomotiveGlassMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name: 'AutomotiveTintedGlass',
    color: 0x09111b,
    metalness: 0.06,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.54,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.35,
  });
}

export interface TextureMapUrls {
  color?: string;
  normal?: string;
  roughness?: string;
  ao?: string;
  metalness?: string;
  emission?: string;
}

function loadConfiguredMap(
  loader: THREE.TextureLoader,
  url: string | undefined,
  srgb: boolean,
  repeat: number,
  anisotropy: number,
  onLoad?: () => void,
): THREE.Texture | undefined {
  if (!url) return undefined;
  const tex = loader.load(url, onLoad);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

/**
 * Controlled wet nocturnal asphalt material with procedural puddle & damp-aggregate
 * roughness modulation. Clamps puddle roughness above `puddleMinRoughness` (>= 0.10)
 * so roads look physically wet and irregular rather than uniform mirrors.
 */
export function createWetAsphaltMaterial(
  loader: THREE.TextureLoader,
  maps: TextureMapUrls,
  presetId: keyof typeof WET_ASPHALT_PRESETS = 'Asphalt033',
  options: { repeat?: number; anisotropy?: number; onTextureLoad?: () => void } = {},
): THREE.MeshPhysicalMaterial {
  const cfg = WET_ASPHALT_PRESETS[presetId];
  const repeat = options.repeat ?? 2;
  const aniso = options.anisotropy ?? 4;

  const mat = new THREE.MeshPhysicalMaterial({
    name: `WetAsphalt_${presetId}`,
    color: cfg.baseColorTint,
    map: loadConfiguredMap(loader, maps.color, true, repeat, aniso, options.onTextureLoad),
    normalMap: loadConfiguredMap(loader, maps.normal, false, repeat, aniso, options.onTextureLoad),
    normalScale: new THREE.Vector2(cfg.normalScale, cfg.normalScale),
    roughnessMap: loadConfiguredMap(loader, maps.roughness, false, repeat, aniso, options.onTextureLoad),
    aoMap: loadConfiguredMap(loader, maps.ao, false, repeat, aniso, options.onTextureLoad),
    roughness: cfg.dryRoughness,
    metalness: 0.08,
    clearcoat: cfg.clearcoat,
    clearcoatRoughness: cfg.clearcoatRoughness,
    envMapIntensity: cfg.envMapIntensity,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPuddleCoverage = { value: cfg.puddleCoverage };
    shader.uniforms.uDampRoughness = { value: cfg.dampRoughness };
    shader.uniforms.uPuddleMinRoughness = { value: cfg.puddleMinRoughness };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWetWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWetWorldPos;
        uniform float uPuddleCoverage;
        uniform float uDampRoughness;
        uniform float uPuddleMinRoughness;
        float wetHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float wetNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(wetHash(i + vec2(0.0, 0.0)), wetHash(i + vec2(1.0, 0.0)), u.x),
            mix(wetHash(i + vec2(0.0, 1.0)), wetHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float computePuddleMask(vec3 wp) {
          vec2 p = wp.xz * vec2(0.28, 0.16);
          float n = wetNoise(p) * 0.62 + wetNoise(p * 2.35 + vec2(4.1, 9.2)) * 0.38;
          return smoothstep(1.0 - uPuddleCoverage - 0.14, 1.0 - uPuddleCoverage + 0.16, n);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float puddleDarkMask = computePuddleMask(vWetWorldPos);
        diffuseColor.rgb *= mix(1.0, 0.44, puddleDarkMask);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float puddleRoughMask = computePuddleMask(vWetWorldPos);
        float dampTarget = mix(roughnessFactor, uDampRoughness, 0.55);
        roughnessFactor = clamp(mix(dampTarget, uPuddleMinRoughness, puddleRoughMask), uPuddleMinRoughness, 0.92);`,
      );
  };
  mat.customProgramCacheKey = () => `wet-asphalt-${presetId}`;
  return mat;
}

/**
 * Calibrated PBR builder for sidewalks, curbs, dark brick, steel, leather, and lit glass facades.
 */
export function createCalibratedSurfaceMaterial(
  loader: THREE.TextureLoader,
  id: string,
  maps: TextureMapUrls,
  options: { repeat?: number; anisotropy?: number; onTextureLoad?: () => void } = {},
): THREE.MeshPhysicalMaterial {
  const repeat = options.repeat ?? 2;
  const aniso = options.anisotropy ?? 4;

  const isFacade = /facade/i.test(id);
  const isMetal = /metal/i.test(id);
  const isPaver = /paving|paver/i.test(id);
  const isLeather = /leather/i.test(id);

  const params: THREE.MeshPhysicalMaterialParameters = {
    name: `Calibrated_${id}`,
    color: isFacade ? 0xdbe3ee : isPaver ? 0x8b939e : 0xffffff,
    map: loadConfiguredMap(loader, maps.color, true, repeat, aniso, options.onTextureLoad),
    normalMap: loadConfiguredMap(loader, maps.normal, false, repeat, aniso, options.onTextureLoad),
    roughnessMap: loadConfiguredMap(loader, maps.roughness, false, repeat, aniso, options.onTextureLoad),
    aoMap: loadConfiguredMap(loader, maps.ao, false, repeat, aniso, options.onTextureLoad),
    metalnessMap: loadConfiguredMap(loader, maps.metalness, false, repeat, aniso, options.onTextureLoad),
    emissiveMap: loadConfiguredMap(loader, maps.emission, true, repeat, aniso, options.onTextureLoad),
    roughness: isFacade ? 0.24 : isMetal ? 0.36 : isPaver ? 0.44 : isLeather ? 0.55 : 0.72,
    metalness: maps.metalness ? (isMetal ? 0.88 : 0.45) : 0.05,
    clearcoat: isPaver ? 0.42 : isFacade ? 0.65 : 0.0,
    clearcoatRoughness: isPaver ? 0.18 : 0.12,
    envMapIntensity: isFacade ? 1.45 : isMetal ? 1.35 : 1.15,
  };

  if (params.emissiveMap) {
    params.emissive = new THREE.Color(0xffe7c2);
    params.emissiveIntensity = 1.65;
  }

  return new THREE.MeshPhysicalMaterial(params);
}
