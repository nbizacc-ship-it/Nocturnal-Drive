# NOCTURNAL ASPHALT — Asset Transformation & Optimization Log

Tracks every inspection, pruning pass, toolchain check, and Phase 2 technical-art transformation planned or executed on acquired assets.

---

## 1. Environment & Toolchain Audit (2026-11-23)

- **Available CLI Tools**: `node` (v22.23.2), `npm`, `curl`, `wget`, `unzip`, `python3` (3.11.2).
- **Unavailable DCC CLI Tools**: `blender` and global `gltf-transform` CLI are **not** pre-installed in the container.
- **Runtime Mitigation Strategy**:
  - Three.js local Draco WASM/JS decoder copied from `node_modules/three/examples/jsm/libs/draco/gltf/` into `public/draco/` so `DRACOLoader` decodes compressed `.gltf` assets cleanly offline with zero external CDN requests.
  - Material upgrades (clearcoat car paint, metallic flake normal, emissive headlight/brakelight boost, wet-asphalt roughness/puddle modulation, interior glass parallax) will be executed cleanly via Three.js traversal/material-override pipelines unless external Blender decimation is run manually outside the container.

---

## 2. Completed Hygiene & Optimization Actions (Phase 1)

| Date | Asset / Directory | Action Taken | Rationale & Measurable Result |
| :--- | :--- | :--- | :--- |
| 2026-11-23 | `environment/vegetation/island_tree_01` & `tree_small_02` | **Audited glTF accessors & Pruned** | Raw Poly Haven photogrammetry trees weighed **1,599,403 tris** and **2,062,487 tris** (**160 MB** combined). Unusable raw in browser/WebGL; pruned to keep `environment/` at **36 MB** and replaced with lightweight `palm-detailed-long` (488 tris) until Blender LOD decimation is performed. |
| 2026-11-23 | `public/assets/textures/*` | **Pruned DCC & DirectX Sidecars** | Deleted 50 non-runtime `.blend`, `.mtlx`, `.tres`, `.usdc`, `_NormalDX.jpg`, and raw `_Displacement.jpg` files shipped inside ambientCG ZIPs (keeping Three.js-native `Color`, `NormalGL`, `Roughness`, `AmbientOcclusion`, `Metalness`, and `Emission` maps). |
| 2026-11-23 | `public/draco/` | **Bundled Local Draco Decoders** | Copied `draco_decoder.js`, `draco_decoder.wasm`, and `draco_wasm_wrapper.js` locally so `pmndrs` Draco assets load offline without external `gstatic.com` calls. |

---

## 3. Asset Preview Audit Findings & Pending Phase 2 Transformations

To be completed and verified visually via `?asset-preview=1` before world assembly:

1. **Hero Coupe (`CarConcept.glb` — 213,347 tris)**:
   - Switch default active material variant to **`Torched Graphite`** (`KHR_materials_variants`) or override `Paint 1` / `Paint 2` to deep metallic midnight charcoal (`#12161e`) with `MeshPhysicalMaterial` (`clearcoat: 1.0`, `clearcoatRoughness: 0.08`, subtle flake micro-normal).
   - Remove/override Khronos logo textures on `License` / wheel hub slots per `ASSET_LICENSES.md` trademark guidance.
   - Calibrate `Headlight` / `Brakelight` / `Signallight` `emissiveIntensity` (`> 2.5`) for crisp night bloom and dynamic braking feedback.
   - Normalize ground pivot (`box.min.y = 0`), verify forward axis (`+Z` or `-Z`), and bind wheel mesh nodes to Rapier suspension hubs.

2. **Secondary Coupe (`car_scene_toivo/scene.gltf` — 56,422 tris)**:
   - Hide or strip non-vehicle diorama nodes (`lantern_wall_*`, `chest_*`, baked `shadow_*`) during runtime traversal.

3. **Architectural Facades (`modular_urban_apartments_facade` 270k tris, `modular_factory_facade` 175k tris)**:
   - These Poly Haven packs contain 147–192 separate modular sub-meshes in one glTF. In Phase 2, slice only 3–4 hero facade bays per block (or decimate in Blender) and combine with `Facade009`/`Facade017` emissive window planes + `rollershutter_door` + `modular_fire_escape` + `exterior_aircon_unit`.

4. **High-Poly Street Props (`fire_hydrant` 86k tris, `concrete_road_barrier` 61k tris, `korean_public_payphone_01` 48k tris)**:
   - Use sparingly or decimate in Blender to `< 5k` tris each before dense street instancing.

---

## 4. Completed Phase 2A Asset Transformation & Material Calibration (`public/game-assets/`)

Reproducible pipeline implemented in `scripts/transform-assets.mjs` (`@gltf-transform/*`, `meshoptimizer`, `three`, ImageMagick texture compression up to 1024px) generating **21 game-ready `.glb` assets (21.24 MB total)** from untouched `public/assets/` originals (`docs/GAME_ASSETS_REPORT.json`):

| Output GLB (`public/game-assets/`) | Source Tris → Final Tris | Draw Nodes | Bounds (W × H × D) | Size | Key Technical Art Transformations |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `vehicles/hero_coupe.glb` | 213,347 → 107,244 | 97 | 2.34 × 1.15 × 4.36 m | 3.47 MB | Baked `Torched Graphite`, replaced Khronos `License` logo with anodized plate, un-steered front wheels (`-30° → 0°`), aligned `-Z` forward, grounded `minY=0`. |
| `vehicles/secondary_coupe.glb` | 56,422 → 28,655 | 39 | 1.69 × 1.69 × 3.79 m | 3.62 MB | Stripped diorama props (`lantern_wall`, `chest`, `shadow`, spare wheels), normalized `cm → m` (`-Z` forward, `minY=0`), compressed PNGs to JPEG. |
| `architecture/apartments_bay_storefront.glb` | 270,045 → 25,319 | 4 | 9.71 × 11.43 × 0.67 m | 2.15 MB | Sliced & grid-snapped 3-story commercial storefront + residential bay from 147-piece Poly Haven kit; joined to 4 draw calls. |
| `architecture/apartments_bay_tall.glb` | 270,045 → 28,458 | 4 | 9.00 × 14.40 × 0.57 m | 2.20 MB | 4-story downtown mid-rise bay with cornice crown and recessed window trims; 4 draw calls. |
| `architecture/apartments_bay_corner.glb` | 270,045 → 20,117 | 4 | 6.33 × 11.40 × 3.33 m | 1.87 MB | Corner-return architectural wrap module with commercial street entrance. |
| `architecture/factory_bay_industrial.glb` | 175,014 → 16,929 | 5 | 12.00 × 10.92 × 0.70 m | 2.52 MB | Double industrial garage bay + tall multi-pane factory windows sliced from 192-piece kit; 5 draw calls. |
| `architecture/fire_escape.glb` | 11,322 → 6,086 | 3 | 6.66 × 9.76 × 1.42 m | 0.64 MB | Simplified steel stairwell assembly, grounded `minY=0`. |
| `architecture/aircon_unit.glb` | 18,986 → 3,124 | 1 | 0.80 × 0.93 × 0.37 m | 0.57 MB | Single clean HVAC unit isolated from multi-unit source pack. |
| `architecture/airduct_run.glb` | 14,280 → 4,040 | 1 | 1.77 × 1.26 × 0.92 m | 0.27 MB | Assembled vent fan + converter + elbow bend, joined to 1 mesh. |
| `architecture/rollershutter_door.glb` | 1,104 → 469 | 1 | 1.08 × 2.40 × 0.30 m | 0.20 MB | Isolated single shutter door, grounded `minY=0`. |
| `architecture/rollershutter_window.glb` | 1,104 → 469 | 1 | 2.10 × 1.85 × 0.30 m | 0.20 MB | Isolated single shutter window, grounded `minY=0`. |
| `environment/street_lamp_01.glb` | 30,610 → 5,083 | 1 | 0.70 × 3.87 × 0.39 m | 0.25 MB | Decimated with warm amber sodium bulb emissive calibration. |
| `environment/street_lamp_02.glb` | 20,338 → 4,043 | 1 | 0.38 × 1.67 × 0.81 m | 0.24 MB | Decimated with cool avenue bulb emissive calibration. |
| `environment/flood_lights.glb` | 76,868 → 6,485 | 2 | 0.78 × 1.79 × 1.28 m | 0.73 MB | Extracted standing dual-halogen tripod rig from 14-rig source pack. |
| `environment/concrete_road_barrier.glb` | 60,928 → 3,046 | 1 | 1.54 × 0.83 × 0.64 m | 0.29 MB | Decimated and quantized for instanced highway medians. |
| `environment/fire_hydrant.glb` | 86,316 → 6,282 | 1 | 0.27 × 0.80 × 0.32 m | 0.32 MB | Single non-aged hydrant isolated and decimated. |
| `environment/utility_box_01.glb` | 4,404 → 1,761 | 1 | 0.52 × 1.12 × 0.43 m | 0.24 MB | Grounded sidewalk electrical cabinet. |
| `environment/water_manhole_cover.glb` | 6,301 → 1,862 | 1 | 0.69 × 0.07 × 0.69 m | 0.29 MB | Flush road drainage cover (`minY=0`). |
| `environment/metal_trash_can.glb` | 13,960 → 3,302 | 1 | 0.78 × 0.91 × 0.55 m | 0.32 MB | Single can isolated and decimated. |
| `environment/security_camera_01.glb` | 13,571 → 2,443 | 1 | 0.17 × 0.28 × 0.55 m | 0.23 MB | Wall-mounted CCTV unit decimated. |
| `environment/korean_payphone.glb` | 48,132 → 6,256 | 1 | 0.40 × 0.74 × 0.30 m | 0.62 MB | Welded split normals, decimated via meshoptimizer, and recomputed smooth normals. |

### Runtime Shader & Vehicle Calibration Modules (`src/assets/`)
- **`src/assets/gameMaterials.ts`**: Layered dielectric/metallic clearcoat paint presets (`metalness: 0.48–0.62`, `clearcoat: 1.0`, `clearcoatRoughness: 0.05–0.06`, procedural metallic flake normal + subtle rain micro-droplet clearcoat normal) and physically calibrated wet asphalt shader (`onBeforeCompile` world-space puddle modulation, clamping puddle roughness `>= 0.10` with dry/damp/puddle transitions).
- **`src/assets/heroCoupeSetup.ts`**: Applies layered paint, tinted glazing, emissive `Headlight`/`Brakelight`/`Signallight` response, wheel/caliper/tire PBR calibration, and exposes runtime paint & brake-light hooks.

