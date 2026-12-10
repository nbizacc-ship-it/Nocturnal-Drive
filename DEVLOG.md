# NOCTURNAL ASPHALT — Development Progress Log (`DEVLOG.md`)

## Workspace Audit & Runtime Architecture
- **Stack**: Vite 8 + React 19 + TypeScript 7 + Three.js (`WebGLRenderer`, `EffectComposer`, `UnrealBloomPass`, `OutputPass`) + `@dimforge/rapier3d-compat` + Zustand + Tailwind CSS v4.
- **Separation of Concerns**: React (`src/ui/*`) renders only discrete overlay states (`loading`, `title`, `playing`, `paused`, `error`) and throttled HUD snapshots. All physics (fixed 60 Hz Rapier step), camera damping, weather simulation, and WebGL rendering execute inside `src/game/GameRuntime.ts`.
- **Entry Points & Lifecycle**: `/index.html` mounts `/src/main.tsx` -> `/src/App.tsx`, supporting `?autostart=1`, `ResizeObserver`, `visibilitychange` auto-pause, `webglcontextlost` recovery, and SwiftShader software-WebGL pacing via `gl.fenceSync`.

---

## Completed Milestones

### Milestone 0 & 1 — Playable Nocturnal Driving Core
- Fixed 60 Hz Rapier planar vehicle controller (`VehicleController.ts`, `vehicleMath.ts`) with speed-scaled steering, lateral tire grip damping, handbrake drift reduction (`Space`), brake-before-reverse (`S`/`Down`), vehicle reset (`R`), and pause (`Esc`/`P`).
- Multi-mode camera rig (`ChaseCamera.ts`) with low rear chase, forward hood vantage, and exterior inspection orbit (`C`).

### Milestone 2 — Photorealism & Storm Atmosphere Overhaul
1. **Sculpted Sports Coupe (`src/game/vehicle/SculptedCoupeGeometry.ts`, `VehicleVisual.ts`)**:
   - Multi-station lofted curved hull with flared front/rear haunches, wheel-arch cutouts, and curved fastback tinted glass canopy.
   - `LatheGeometry` curved-sidewall tires, 10-spoke metallic rims, brake rotors & red calipers inside dark wheel-well tubs, side mirrors, quad titanium exhausts, multi-fin rear diffuser, swan-neck wing, and procedural water-droplet `clearcoatNormalMap`.
   - Continuous curved crimson boomerang LED tail blades (`CatmullRomCurve3` + `TubeGeometry`) backed by a dedicated rear crimson ground-glow `PointLight` and forward xenon `SpotLight`.
2. **Layered Wet Asphalt & Selective Planar Reflections (`src/game/environment/WetAsphaltMaterial.ts`)**:
   - Custom `MeshStandardMaterial` shader injection combining high-frequency aggregate albedo/normal maps, world-space FBM puddle accumulation, drier tire-track grooves, view-space animated concentric raindrop ripples, and grazing-angle Fresnel blending from an oblique-clipped mirrored `WebGLRenderTarget`.
3. **Metropolitan Night Corridor (`src/game/environment/MetropolitanStreetBuilder.ts`, `StorefrontTextures.ts`)**:
   - 1200 m wet commercial boulevard with raised tiled sidewalks, concrete curbs, storm drain grates, cat's-eye road studs, instanced streetlights, multi-story windowed towers with rooftop HVAC units, backlit neon signage (`THOR TOYS`, `GREENBACK`, `PACIFIC AUTO`, `NOCTURNE`, `HARBOR GRILL`), detailed ground-floor storefronts, a cobalt/crimson neon service canopy (`z = -112`), elevated highway overpass viaducts (`z = -230`, `-540`), arched multi-frond coastal palm silhouettes, distant skyline towers, curbside transit buses (with matching Rapier colliders), and pooled leapfrogging colored `PointLight`s.
4. **Cinematic Nocturnal Lighting & Post-Processing (`src/game/scene/createScene.ts`)**:
   - Procedural multi-hue neon/sky PMREM reflection cube map, `ACESFilmicToneMapping`, exponential nocturnal fog, and selective high-threshold `UnrealBloomPass` + `OutputPass` (`Medium`/`High` GPU profiles).
5. **Storm Atmosphere & Windshield Detail (`src/game/weather/WeatherSystem.ts`, `src/ui/WindshieldOverlay.tsx`)**:
   - Procedural GLSL storm-cloud sky dome with warm urban horizon underglow, pooled camera-relative rain streaks, rear-tire water spray mist, event-driven branching lightning bolts with fast-decaying global flash illumination, plus peripheral hood-cam raindrops and animated wiper blades.

### Milestone 3 — Environmental Realism Overhaul
1. **Modular Recessed Architecture & PBR Surface Sets (`src/game/environment/ArchitecturalTextures.ts`, `ModularBuildingFactory.ts`)**:
   - Replaced flat facade cubes with 3 distinct multi-story architectural archetypes (brick mid-rise, concrete modern, commercial row) featuring physical **0.42 m recessed 3D window bays**, projecting structural piers, spandrels, window sills, parapet cornices, rooftop penthouses, and HVAC chillers batched into `InstancedMesh`es.
   - Generated procedural PBR `map` (`SRGBColorSpace`), tangent-space `normalMap`, and `roughnessMap` sets for weathered brick, formwork concrete, and wet stone sidewalk pavers.
   - Replaced uniform glowing window blocks with layered dark/lit/dim interior room backings featuring venetian blind slats, curtain silhouettes, muted lamp falloff, dark anodized mullions, and reflective tinted `MeshPhysicalMaterial` outer glass; framed storefront signage (`THOR TOYS`, `GREENBACK`, `PACIFIC AUTO`, `HARBOR GRILL`, `NOCTURNE`) in dark steel bezels over recessed commercial bays.
2. **Layered Automotive Paint, Dynamic Reflections & Physical Light Housings (`src/game/vehicle/VehicleVisual.ts`, `SculptedCoupeGeometry.ts`, `GameRuntime.ts`)**:
   - Upgraded vehicle paint to a dielectric metallic-flake basecoat (`metalness: 0.36`, `roughness: 0.33`, flake normal map) beneath wet clearcoat (`clearcoat: 1.0`, `ior: 1.52`, subtle rain beading normal) driven by a `CubeCamera` reflection target (`GameRuntime` updates every 4 frames + lightning flashes on GPU; initialized once on SoftwareGL) alongside `PMREM` urban reflections.
   - Added contoured wrap-around front aero splitter (`ExtrudeGeometry`), flush contoured roof skin, visible interior cabin silhouette (dash, steering wheel, sport headrests) behind dark tinted glass, forged split-5-spoke gunmetal rims with curved red brake calipers, recessed headlight projector bowls + LED DRL guides, and smoked ruby taillight channels with vertical crimson LED filament fins and fiber-optic contour blades.
3. **Multi-Layer Storm Sky, Lightning & Selective Bloom (`src/game/weather/WeatherSystem.ts`, `createScene.ts`, `config.ts`)**:
   - Upgraded sky shader to multi-strata storm clouds (upper anvil deck + lower drifting rain banks + moonlight edge scatter + bruised urban sodium/cool horizon underglow) with scene-illuminating `lightningLight` + `lightningFillLight` pulses.
   - Tuned exponential fog (`0.0058 / 0.0048 / 0.0042`) and `UnrealBloomPass` (`threshold: 1.05`, `strength: 0.30 / 0.36`) so only true HDR bulbs, LEDs, and neon fascia bloom selectively while HTML UI composites strictly after WebGL.
4. **Street-Level Props & Signalized Intersections (`src/game/environment/MetropolitanStreetBuilder.ts`, `createPhysicsWorld.ts`)**:
   - Added two signalized intersections (`z = -32`, `-128`) with overhead steel traffic gantries, red/green LED signal heads, zebra crosswalks, and white stop bars; controlled streetlight halo sprites; profiled `ExtrudeGeometry` parked curbside cars (with matching Rapier fixed colliders); bus shelter, utility cabinets, fire hydrants, concrete Jersey barriers, and curved `ExtrudeGeometry` elevated highway viaducts with sodium deck beacons.

---

## Asset Manifest & Provenance
- **Zero External Asset Dependencies / Zero 404s**: All 3D geometry, PBR albedo/normal/roughness maps (`WetAsphaltMaterial`, `ArchitecturalTextures`, `VehicleVisual`), environment maps (`createScene`), and GLSL storm shaders (`WeatherSystem`, `WetAsphaltMaterial`) are 100% procedurally generated at runtime with deterministic cleanup in `dispose()`. No external copyrighted meshes or unhosted asset URLs are used.

---

## Verified Test & Browser Results (Milestone 3)
- **Unit Tests (`npx --yes tsx --test src/game/vehicle/vehicleMath.test.ts src/game/config.test.ts`)**: 7/7 passing (vehicle throttle/brake/steer/grip/gear math + camera cycling & monotonic `QUALITY_PROFILES` invariants).
- **Typecheck & Build (`tsc --noEmit` & `npm run build`)**: Passed with 0 errors.
- **Headless Chromium Verification (Rounds 1 & 2, 1440×900)**:
  - **Console**: 0 errors, 0 warnings across Title, Driving (`KeyW`), Hood, and Orbit camera states.
  - **Round 1 Fixes Applied**: Refined `tailLedMat` hue and added smoked taillight covers + slimmed `createTailBladeGeometry` so taillights render deep ruby-crimson rather than salmon-pink; refined `dropletNormal` scale/tiling and `glassMat.envMapIntensity` to remove blotchy hood/glass reflection spots; toned forged rims to dark gunmetal; boosted storm cloud contrast and streetlight halo visibility; replaced 2-box parked sedans with sculpted `ExtrudeGeometry` vehicle profiles; gated per-frame `CubeCamera` updates off SoftwareGL so CPU SwiftShader driving ticks stay responsive.
  - **Round 2 Verification**: Confirmed crisp Title framing with zero UI in road reflections, accelerating `21 KM/H` `GEAR 1` drive view with recessed multi-story brick/concrete facades, crosswalks/traffic gantries, streetlight halos, and profiled parked vehicles, plus front-3/4 `Orbit` inspection showing contoured splitter, projector headlights/DRLs, layered clearcoat street reflections, and storm cloud sky.

---

## Known Limitations
- Vehicle uses planar Rapier rigid-body tire grip (per Milestone 1) rather than 4-wheel raycast suspension; traffic vehicles along the boulevard are static curbside buses and parked cars rather than moving multi-lane AI traffic.
- Software WebGL containers automatically disable `EffectComposer` bloom, cap planar reflection buffers to `256×144`, and use a static init-time `CubeCamera` capture (`64×64`) via `isSoftwareGl` detection while preserving shader wetness, ripples, and planar road reflections.

