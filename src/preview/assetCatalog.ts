import { GAME_READY_ASSETS } from '../assets/assetRegistry';

export type AssetCategory =
  | 'game_ready'
  | 'hero'
  | 'traffic'
  | 'architecture'
  | 'storefronts'
  | 'street'
  | 'bridge_veg'
  | 'textures'
  | 'hdris';

export type CameraPresetId = 'three_quarter' | 'front' | 'rear' | 'side' | 'top';

export interface PreviewModelAsset {
  kind: 'model';
  id: string;
  name: string;
  category: Exclude<AssetCategory, 'textures' | 'hdris'>;
  url: string;
  creator: string;
  source: string;
  license: string;
  expectedTris: number;
  notes: string;
  stripNodePrefixes?: string[];
  previewYaw?: number;
}

export interface PreviewTextureAsset {
  kind: 'texture';
  id: string;
  name: string;
  category: 'textures';
  creator: string;
  source: string;
  license: string;
  resolution: string;
  maps: {
    color?: string;
    normal?: string;
    roughness?: string;
    ao?: string;
    metalness?: string;
    emission?: string;
  };
  notes: string;
}

export interface PreviewHdriAsset {
  kind: 'hdri';
  id: string;
  name: string;
  category: 'hdris';
  url: string;
  creator: string;
  source: string;
  license: string;
  resolution: string;
  notes: string;
}

export type PreviewAsset = PreviewModelAsset | PreviewTextureAsset | PreviewHdriAsset;

export const PREVIEW_HDRIS: PreviewHdriAsset[] = [
  {
    kind: 'hdri',
    id: 'shanghai_bund_2k',
    name: 'Shanghai Bund Night (2K)',
    category: 'hdris',
    url: '/assets/hdri/urban/shanghai_bund_2k.hdr',
    creator: 'Poly Haven',
    source: 'https://polyhaven.com/a/shanghai_bund',
    license: 'CC0 1.0',
    resolution: '2048x1024',
    notes: 'Neon & skyscraper urban night skyline; primary automotive clearcoat IBL.',
  },
  {
    kind: 'hdri',
    id: 'modern_buildings_night_2k',
    name: 'Modern Buildings Night (2K)',
    category: 'hdris',
    url: '/assets/hdri/urban/modern_buildings_night_2k.hdr',
    creator: 'Poly Haven',
    source: 'https://polyhaven.com/a/modern_buildings_night',
    license: 'CC0 1.0',
    resolution: '2048x1024',
    notes: 'Architectural curtain-wall reflections for downtown driving.',
  },
  {
    kind: 'hdri',
    id: 'zwinger_night_2k',
    name: 'Zwinger Overcast Night (2K)',
    category: 'hdris',
    url: '/assets/hdri/storm/zwinger_night_2k.hdr',
    creator: 'Poly Haven',
    source: 'https://polyhaven.com/a/zwinger_night',
    license: 'CC0 1.0',
    resolution: '2048x1024',
    notes: 'Overcast night clouds with warm streetlamp horizon bounce.',
  },
  {
    kind: 'hdri',
    id: 'teufelsberg_roof_2k',
    name: 'Teufelsberg Wet Overcast (2K)',
    category: 'hdris',
    url: '/assets/hdri/storm/teufelsberg_roof_2k.hdr',
    creator: 'Poly Haven',
    source: 'https://polyhaven.com/a/teufelsberg_roof',
    license: 'CC0 1.0',
    resolution: '2048x1024',
    notes: 'Moody wet storm sky dome lighting reference.',
  },
];

export const PREVIEW_GAME_READY_MODELS: PreviewModelAsset[] = GAME_READY_ASSETS.map((a) => ({
  kind: 'model',
  id: a.id,
  name: a.name,
  category: 'game_ready',
  url: a.url,
  creator: a.creator,
  source: 'Phase 2A Pipeline (public/game-assets/)',
  license: a.license,
  expectedTris: a.maxTriangles,
  notes: a.notes,
  previewYaw: a.group === 'vehicles' ? Math.PI : 0,
}));

export const PREVIEW_MODELS: PreviewModelAsset[] = [
  ...PREVIEW_GAME_READY_MODELS,
  {
    kind: 'model',
    id: 'car_concept',
    name: 'Khronos CarConcept (Hero Primary)',
    category: 'hero',
    url: '/assets/vehicles/hero/car_concept/CarConcept.glb',
    creator: 'Eric Chadwick / Darmstadt Graphics Group (base: Unity Fan)',
    source: 'KhronosGroup/glTF-Sample-Assets',
    license: 'CC-BY 4.0',
    expectedTris: 213347,
    notes: 'Clearcoat, glass transmission, emissive lights, 97 meshes, Torched Graphite variant.',
  },
  {
    kind: 'model',
    id: 'car_scene_toivo',
    name: 'Car Scene — toivo (Secondary Coupe)',
    category: 'hero',
    url: '/assets/vehicles/hero/car_scene_toivo/scene.gltf',
    creator: 'toivo',
    source: 'GitHub (Swastyy/gltf-car)',
    license: 'CC-BY 4.0',
    expectedTris: 56422,
    notes: 'Coupe + diorama props (lantern_wall / chest / shadow nodes flagged for cleanup).',
    stripNodePrefixes: ['lantern_wall', 'chest', 'shadow'],
  },
  {
    kind: 'model',
    id: 'police_car',
    name: 'Police Cruiser (Placeholder)',
    category: 'traffic',
    url: '/assets/vehicles/traffic/police-car/model.gltf',
    creator: 'Kenney',
    source: 'pmndrs/market-assets',
    license: 'CC0 1.0',
    expectedTris: 2200,
    notes: 'Draco low-poly traffic placeholder; Phase 2 Sketchfab realistic sedan upgrade queued.',
  },
  {
    kind: 'model',
    id: 'taxi',
    name: 'City Taxi (Placeholder)',
    category: 'traffic',
    url: '/assets/vehicles/traffic/taxi/model.gltf',
    creator: 'Kenney',
    source: 'pmndrs/market-assets',
    license: 'CC0 1.0',
    expectedTris: 1968,
    notes: 'Draco low-poly traffic placeholder.',
  },
  {
    kind: 'model',
    id: 'truck',
    name: 'Box Truck (Placeholder)',
    category: 'traffic',
    url: '/assets/vehicles/traffic/truck/model.gltf',
    creator: 'Kenney',
    source: 'pmndrs/market-assets',
    license: 'CC0 1.0',
    expectedTris: 1108,
    notes: 'Draco low-poly commercial truck placeholder.',
  },
  {
    kind: 'model',
    id: 'van',
    name: 'Urban Van (Placeholder)',
    category: 'traffic',
    url: '/assets/vehicles/traffic/van/model.gltf',
    creator: 'Kenney',
    source: 'pmndrs/market-assets',
    license: 'CC0 1.0',
    expectedTris: 1092,
    notes: 'Draco low-poly van placeholder.',
  },
  {
    kind: 'model',
    id: 'modular_urban_apartments_facade',
    name: 'Modular Urban Apartments Facade',
    category: 'architecture',
    url: '/assets/architecture/buildings/modular_urban_apartments_facade/modular_urban_apartments_facade_1k.gltf',
    creator: 'James Ray Cock',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 270045,
    notes: '147 modular facade pieces with recessed windows; slice into LOD bays before assembly.',
  },
  {
    kind: 'model',
    id: 'modular_factory_facade',
    name: 'Modular Factory Facade',
    category: 'architecture',
    url: '/assets/architecture/buildings/modular_factory_facade/modular_factory_facade_1k.gltf',
    creator: 'James Ray Cock',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 175014,
    notes: '192 modular industrial brick/garage/window pieces.',
  },
  {
    kind: 'model',
    id: 'modular_fire_escape',
    name: 'Modular Fire Escape',
    category: 'architecture',
    url: '/assets/architecture/buildings/modular_fire_escape/modular_fire_escape_1k.gltf',
    creator: 'Juniix',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 11322,
    notes: 'Steel architectural exterior stairwell kit.',
  },
  {
    kind: 'model',
    id: 'exterior_aircon_unit',
    name: 'Exterior Aircon Unit',
    category: 'architecture',
    url: '/assets/architecture/buildings/exterior_aircon_unit/exterior_aircon_unit_1k.gltf',
    creator: 'Monsta3D',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 18986,
    notes: 'Weathered wall-mounted HVAC unit.',
  },
  {
    kind: 'model',
    id: 'rollershutter_door',
    name: 'Rollershutter Storefront Door',
    category: 'storefronts',
    url: '/assets/architecture/storefronts/rollershutter_door/rollershutter_door_1k.gltf',
    creator: 'MP',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 1104,
    notes: 'Weathered night storefront door with graffiti variant.',
  },
  {
    kind: 'model',
    id: 'rollershutter_window_01',
    name: 'Rollershutter Storefront Window',
    category: 'storefronts',
    url: '/assets/architecture/storefronts/rollershutter_window_01/rollershutter_window_01_1k.gltf',
    creator: 'MP',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 1104,
    notes: 'Ground-floor commercial shutter window.',
  },
  {
    kind: 'model',
    id: 'street_lamp_01',
    name: 'Street Lamp 01',
    category: 'street',
    url: '/assets/environment/street/street_lamp_01/street_lamp_01_1k.gltf',
    creator: 'Josh Dean',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 30610,
    notes: 'Metal pole, glass lantern, and dedicated emissive bulb material.',
  },
  {
    kind: 'model',
    id: 'street_lamp_02',
    name: 'Street Lamp 02',
    category: 'street',
    url: '/assets/environment/street/street_lamp_02/street_lamp_02_1k.gltf',
    creator: 'Josh Dean',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 20338,
    notes: 'Secondary avenue street lighting pole.',
  },
  {
    kind: 'model',
    id: 'flood_lights',
    name: 'Industrial Flood Lights',
    category: 'street',
    url: '/assets/environment/street/flood_lights/flood_lights_1k.gltf',
    creator: 'James Ray Cock',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 76868,
    notes: 'Highway work/overpass halogen rig.',
  },
  {
    kind: 'model',
    id: 'utility_box_01',
    name: 'Utility Electrical Box',
    category: 'street',
    url: '/assets/environment/props/utility_box_01/utility_box_01_1k.gltf',
    creator: 'James Ray Cock',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 4404,
    notes: 'Low-budget sidewalk utility cabinet.',
  },
  {
    kind: 'model',
    id: 'korean_public_payphone_01',
    name: 'Korean Public Payphone',
    category: 'street',
    url: '/assets/environment/props/korean_public_payphone_01/korean_public_payphone_01_1k.gltf',
    creator: 'UM JOORIN',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 48132,
    notes: 'Street kiosk complementing Asian storefront signage.',
  },
  {
    kind: 'model',
    id: 'water_manhole_cover',
    name: 'Water Manhole Cover',
    category: 'street',
    url: '/assets/environment/street/water_manhole_cover/water_manhole_cover_1k.gltf',
    creator: 'Raunox',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 6301,
    notes: 'Cast-iron road drain plate.',
  },
  {
    kind: 'model',
    id: 'concrete_road_barrier',
    name: 'Concrete Jersey Barrier',
    category: 'bridge_veg',
    url: '/assets/environment/bridge/concrete_road_barrier/concrete_road_barrier_1k.gltf',
    creator: 'Amal Kumar',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    expectedTris: 60928,
    notes: 'Chipped highway concrete divider.',
  },
  {
    kind: 'model',
    id: 'bridge_01',
    name: 'Bridge 001 (Blockout)',
    category: 'bridge_veg',
    url: '/assets/environment/bridge/bridge-01/model.gltf',
    creator: 'creativetrio',
    source: 'pmndrs/market-assets',
    license: 'CC0 1.0',
    expectedTris: 3198,
    notes: 'Lightweight bridge blockout; Sketchfab American Road Overpass queued for Phase 2.',
  },
  {
    kind: 'model',
    id: 'palm_detailed_long',
    name: 'Coastal Palm Silhouette',
    category: 'bridge_veg',
    url: '/assets/environment/vegetation/palm-detailed-long/model.gltf',
    creator: 'Market Assets',
    source: 'pmndrs/market-assets',
    license: 'CC0 1.0',
    expectedTris: 488,
    notes: 'Lightweight palm tree matching skyline silhouettes in Reference Screenshot 5.',
  },
];

export const PREVIEW_TEXTURES: PreviewTextureAsset[] = [
  {
    kind: 'texture',
    id: 'Asphalt033',
    name: 'Asphalt 033 (Primary Wet Road)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_Color.jpg',
      normal: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_Roughness.jpg',
      ao: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_AmbientOcclusion.jpg',
    },
    notes: 'Fine mineral aggregate micro-roughness for puddle modulation.',
  },
  {
    kind: 'texture',
    id: 'Road012A',
    name: 'Road 012A (Marked Asphalt)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/asphalt/Road012A/Road012A_2K-JPG_Color.jpg',
      normal: '/assets/textures/asphalt/Road012A/Road012A_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/asphalt/Road012A/Road012A_2K-JPG_Roughness.jpg',
      ao: '/assets/textures/asphalt/Road012A/Road012A_2K-JPG_AmbientOcclusion.jpg',
    },
    notes: 'Real asphalt lane markings and tire-worn surface variation.',
  },
  {
    kind: 'texture',
    id: 'road_damaged',
    name: 'Road Damaged (Poly Haven)',
    category: 'textures',
    creator: 'Poly Haven',
    source: 'Poly Haven',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/asphalt/road_damaged/road_damaged_diff_2k.jpg',
      normal: '/assets/textures/asphalt/road_damaged/road_damaged_nor_gl_2k.jpg',
      roughness: '/assets/textures/asphalt/road_damaged/road_damaged_rough_2k.jpg',
      ao: '/assets/textures/asphalt/road_damaged/road_damaged_arm_2k.jpg',
    },
    notes: 'Cracked asphalt for side streets & puddle ruts.',
  },
  {
    kind: 'texture',
    id: 'Facade009',
    name: 'Facade 009 (Lit Curtain-Wall Glass)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/glass/Facade009/Facade009_2K-JPG_Color.jpg',
      normal: '/assets/textures/glass/Facade009/Facade009_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/glass/Facade009/Facade009_2K-JPG_Roughness.jpg',
      metalness: '/assets/textures/glass/Facade009/Facade009_2K-JPG_Metalness.jpg',
      emission: '/assets/textures/glass/Facade009/Facade009_2K-JPG_Emission.jpg',
    },
    notes: 'Commercial night glass facade with realistic interior office emission.',
  },
  {
    kind: 'texture',
    id: 'Facade017',
    name: 'Facade 017 (Night Storefront Windows)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/glass/Facade017/Facade017_2K-JPG_Color.jpg',
      normal: '/assets/textures/glass/Facade017/Facade017_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/glass/Facade017/Facade017_2K-JPG_Roughness.jpg',
      emission: '/assets/textures/glass/Facade017/Facade017_2K-JPG_Emission.jpg',
    },
    notes: 'Upper/ground commercial window grid with warm interior lighting.',
  },
  {
    kind: 'texture',
    id: 'Concrete049',
    name: 'Concrete 049 (Curbs & Overpasses)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/concrete/Concrete049/Concrete049_2K-JPG_Color.jpg',
      normal: '/assets/textures/concrete/Concrete049/Concrete049_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/concrete/Concrete049/Concrete049_2K-JPG_Roughness.jpg',
      ao: '/assets/textures/concrete/Concrete049/Concrete049_2K-JPG_AmbientOcclusion.jpg',
    },
    notes: 'Poured concrete piers, curbs, and retaining walls.',
  },
  {
    kind: 'texture',
    id: 'PavingStones153',
    name: 'Paving Stones 153 (Sidewalks)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/concrete/PavingStones153/PavingStones153_2K-JPG_Color.jpg',
      ao: '/assets/textures/concrete/PavingStones153/PavingStones153_2K-JPG_AmbientOcclusion.jpg',
    },
    notes: 'Wet sidewalk paver joints catching neon specular reflections.',
  },
  {
    kind: 'texture',
    id: 'Bricks089',
    name: 'Bricks 089 (Dark Masonry)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/concrete/Bricks089/Bricks089_2K-JPG_Color.jpg',
      normal: '/assets/textures/concrete/Bricks089/Bricks089_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/concrete/Bricks089/Bricks089_2K-JPG_Roughness.jpg',
      ao: '/assets/textures/concrete/Bricks089/Bricks089_2K-JPG_AmbientOcclusion.jpg',
    },
    notes: 'Dark urban masonry brick.',
  },
  {
    kind: 'texture',
    id: 'Metal064',
    name: 'Metal 064 (Architectural Steel)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/metal/Metal064/Metal064_2K-JPG_Color.jpg',
      normal: '/assets/textures/metal/Metal064/Metal064_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/metal/Metal064/Metal064_2K-JPG_Roughness.jpg',
      metalness: '/assets/textures/metal/Metal064/Metal064_2K-JPG_Metalness.jpg',
    },
    notes: 'Sign frames, shutters, and bridge girders.',
  },
  {
    kind: 'texture',
    id: 'Leather037',
    name: 'Leather 037 (Cockpit Trim)',
    category: 'textures',
    creator: 'Lennart Demes',
    source: 'ambientCG',
    license: 'CC0 1.0',
    resolution: '2048x2048',
    maps: {
      color: '/assets/textures/automotive/Leather037/Leather037_2K-JPG_Color.jpg',
      normal: '/assets/textures/automotive/Leather037/Leather037_2K-JPG_NormalGL.jpg',
      roughness: '/assets/textures/automotive/Leather037/Leather037_2K-JPG_Roughness.jpg',
    },
    notes: 'Dark stitched interior trim for cockpit camera.',
  },
];

export const CATEGORY_TABS: Array<{ id: AssetCategory; label: string }> = [
  { id: 'game_ready', label: 'Phase 2A Game-Ready' },
  { id: 'hero', label: 'Source Vehicles' },
  { id: 'traffic', label: 'Traffic' },
  { id: 'architecture', label: 'Source Architecture' },
  { id: 'storefronts', label: 'Storefronts' },
  { id: 'street', label: 'Street & Props' },
  { id: 'bridge_veg', label: 'Bridge & Foliage' },
  { id: 'textures', label: 'PBR Materials' },
  { id: 'hdris', label: 'Storm / Urban HDRIs' },
];

export function getAssetsByCategory(category: AssetCategory): PreviewAsset[] {
  if (category === 'textures') return PREVIEW_TEXTURES;
  if (category === 'hdris') return PREVIEW_HDRIS;
  return PREVIEW_MODELS.filter((m) => m.category === category);
}

export function computeCameraPresetPose(
  preset: CameraPresetId,
  center: { x: number; y: number; z: number },
  radius: number,
): { position: [number, number, number]; target: [number, number, number] } {
  const dist = Math.max(radius * 2.35, 2.2);
  const ty = center.y;
  switch (preset) {
    case 'front':
      return { position: [center.x, ty + radius * 0.28, center.z + dist], target: [center.x, ty, center.z] };
    case 'rear':
      return { position: [center.x, ty + radius * 0.3, center.z - dist], target: [center.x, ty, center.z] };
    case 'side':
      return { position: [center.x + dist, ty + radius * 0.25, center.z], target: [center.x, ty, center.z] };
    case 'top':
      return { position: [center.x, center.y + dist * 1.15, center.z + dist * 0.25], target: [center.x, ty, center.z] };
    case 'three_quarter':
    default:
      return {
        position: [center.x + dist * 0.72, ty + radius * 0.42, center.z + dist * 0.72],
        target: [center.x, ty, center.z],
      };
  }
}
