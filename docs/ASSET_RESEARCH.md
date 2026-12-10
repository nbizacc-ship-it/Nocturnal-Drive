# NOCTURNAL ASPHALT — Asset Research & Sourcing Catalogue

> **Workflow Philosophy**: Discover -> Evaluate -> Acquire -> Transform -> Assemble -> Simulate -> Optimize  
> **Audit Date**: 2026-11-23  
> **Scope**: All 10 visual/environmental asset categories required to replace primitive procedural geometry with studio-grade PBR 3D models, photogrammetry textures, and HDR sky/lighting maps.

---

## Executive Summary & Source Access Findings

Every candidate in this catalogue was verified live against source APIs, repository trees, and glTF headers inside the build environment.

| Source | Direct Automated Download | Verified License Scope | Role in Project |
| :--- | :--- | :--- | :--- |
| **Poly Haven** (`api.polyhaven.com`) | Yes (`200 OK`, unauthenticated glTF + textures + 2K HDR) | **CC0 1.0 Universal** | Architectural facades, fire escapes, shutters, HVAC, street lamps, props, barriers, asphalt/concrete PBR, urban/storm HDRIs |
| **ambientCG** (`ambientcg.com/api/v2`) | Yes (`200 OK`, unauthenticated 1K/2K-JPG ZIPs) | **CC0 1.0 Universal** | Photogrammetry wet asphalt (`Asphalt033`, `Road012A`), concrete, brick, dark pavers, brushed metal, lit building glass (`Facade009`, `Facade017`), interior leather & tire rubber |
| **Khronos `glTF-Sample-Assets`** | Yes (`200 OK`, raw GitHub GLB + README) | **CC-BY 4.0** (Eric Chadwick / Darmstadt Graphics Group; base CC0) | Hero vehicle candidate (`CarConcept.glb` with clearcoat, transmission, `Torched Graphite` variant, separated doors/wheels/lights/interior) |
| **GitHub Open CC-BY / CC0 Repos** (`Swastyy/gltf-car`, `pmndrs/market-assets`) | Yes (`200 OK`, raw GitHub glTF) | **CC-BY 4.0** (`toivo`), **CC0 1.0** (`pmndrs` / Kenney / creativetrio) | Secondary hero coupe (`car_scene_toivo`), lightweight coastal palm silhouette (`palm-detailed-long`), placeholder traffic & bridge blockouts |
| **Sketchfab** (`api.sketchfab.com/v3`) | **Metadata Yes (`200 OK`), Download No (`401 Unauthorized` without user OAuth session)** | Mixed — strictly filtered below to verified **`CC Attribution` (CC-BY)** only | High-detail manual upgrade candidates for photorealistic AI traffic fleets, modern hero coupes, multi-story commercial office towers, gas station/diner landmarks, and highway overpasses |

> **Honest Container Constraint**: Automated downloads from Sketchfab (`/v3/models/{uid}/download`) return `HTTP 401 Unauthorized` without a logged-in user account token. Per engineering rules, authentication is never bypassed; all Sketchfab candidates below include exact verified page URLs, creators, face counts, and `CC Attribution` license status so they can be downloaded manually via browser login if desired for Phase 2 upgrades.

---

## Category 1 — Hero Sports Coupe (Player Vehicle)

### Comparative Summary
| Candidate | Source | Download Status | License | Tris / Faces | PBR / Clearcoat / Variants | Mesh Hierarchy | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1A. Khronos `CarConcept.glb`** | KhronosGroup / GitHub | **Acquired** (`/assets/vehicles/hero/car_concept/CarConcept.glb`) | **CC-BY 4.0** | **213,347 tris** | Clearcoat, Transmission, Emissive Strength, Iridescence, `Torched Graphite` variant | 97 named meshes (wheels, doors, dash, lights, calipers, engine) | **PRIMARY HERO SELECTION** |
| **1B. `Car Scene` (`toivo`)** | GitHub (`Swastyy/gltf-car`) / Sketchfab | **Acquired** (`/assets/vehicles/hero/car_scene_toivo/scene.gltf`) | **CC-BY 4.0** | **56,422 tris** | BaseColor, MetallicRoughness, Normal, Lights Emissive | 47 meshes (includes background wall/lantern props to strip) | Secondary / Backup Hero |
| **1C. `Honda NSX 1990` (`Lexyc16`)** | Sketchfab | Manual login required (`401` API) | **CC Attribution** | **101,006 faces** | Full PBR textures (1K) | Separated body, wheels, glass, interior | Optional Manual Hero Upgrade |
| **1D. `BMW E46 M3 'NightRyder'` (`BaseOptimal`)** | Sketchfab | Manual login required (`401` API) | **CC Attribution** | **41,178 faces** | Full PBR textures | Lightweight sports coupe silhouette | Optional Manual Hero Upgrade |
| **1E. `Generic Sport Coupé Car` (`mmcworks`)** | Sketchfab | Manual login required (`401` API) | **CC Attribution** | **114,070 faces** | Full PBR textures | Clean modern generic coupe (zero brand trademark risk) | Optional Manual Hero Upgrade |

### Detailed Candidate Dossiers (16 Metadata Fields)

#### 1A. CarConcept (`KhronosGroup/glTF-Sample-Assets`) — **SELECTED & ACQUIRED**
1. **Asset name**: CarConcept (`CarConcept.glb`)
2. **Original creator**: Eric Chadwick / Darmstadt Graphics Group GmbH (based on public-domain `Concept Car 004` by Unity Fan)
3. **Source website**: GitHub (`KhronosGroup/glTF-Sample-Assets`)
4. **Direct source page**: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
5. **Download availability**: Direct unauthenticated HTTPS download (`200 OK`) — **Acquired**
6. **License**: Creative Commons Attribution 4.0 International (`CC-BY 4.0`)
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: `.glb` (11.5 MB), `.gltf` + textures, KTX/WebP variants
10. **Polygon count**: 213,347 triangles / 162,766 vertices
11. **Texture resolution**: Embedded 1024px–2048px PBR maps (`KHR_texture_transform`)
12. **PBR map availability**: BaseColor, MetallicRoughness, Normal, Occlusion, Clearcoat (`KHR_materials_clearcoat`), Transmission (`KHR_materials_transmission`), Emissive Strength (`KHR_materials_emissive_strength`), Iridescence, 3 official Material Variants (`Carmine Candy`, `Pearly Swirly`, `Torched Graphite`)
13. **Mesh organization**: 97 cleanly named nodes & meshes (`BodyWindshield`, `BodyWindshieldWipers`, `BodyTaillightsPanels`, `InteriorDashMid`, `InteriorSteeringWheel*`, `InteriorSeats*`, independent wheels & brake discs/calipers, doors)
14. **Visual quality assessment**: Studio-grade automotive proportions, sleek mid-engine/front-cab coupe silhouette matching our dark metallic wet-night target, crisp panel gaps, real glass transmission, functional light material slots (`Headlight`, `Brakelight`, `Signallight`)
15. **Optimization / transformation requirements**: Select `Torched Graphite` variant or tune deep midnight charcoal `MeshPhysicalMaterial` (`clearcoat: 1.0`, `clearcoatRoughness: 0.08`, subtle metallic flake normal); bind glowing `Brakelight`/`Headlight` emissives; verify wheel pivot centers for Rapier wheel sync; optionally apply Draco/WebP compression if reducing bundle from 11.5 MB
16. **Target environment suitability**: **Excellent** — fits the nocturnal rain-slicked city supercar identity cleanly with zero brand trademark issues.

#### 1B. Car Scene (`toivo` via `Swastyy/gltf-car`) — **ACQUIRED FOR EVALUATION**
1. **Asset name**: Car Scene (`scene.gltf`)
2. **Original creator**: `toivo` (re-hosted by `Swastyy`)
3. **Source website**: Sketchfab / GitHub mirror (`Swastyy/gltf-car`)
4. **Direct source page**: https://sketchfab.com/3d-models/car-scene-b7b32eaca80d460c9338197e2c9d1408
5. **Download availability**: Direct unauthenticated GitHub raw download (`200 OK`) — **Acquired**
6. **License**: `CC-BY 4.0` (verified in `license.txt`)
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: `.gltf` + `.bin` + `.png`/`.jpeg` textures
10. **Polygon count**: 56,422 triangles / 48,269 vertices
11. **Texture resolution**: 1024px–2048px PNG/JPEG
12. **PBR map availability**: BaseColor, MetallicRoughness, Normal, Lights Emissive (`lights_emissive.png`)
13. **Mesh organization**: 47 meshes (`car_body_*`, `door_left_*`, `hood_*`, `rear_bumper_*`, plus non-car `lantern_wall_*` diorama meshes)
14. **Visual quality assessment**: Good retro-modern coupe silhouette, lower poly budget (56k tris), but bundled with background wall/lantern/shadow-plane meshes
15. **Optimization / transformation requirements**: Strip `lantern_wall_*`, `chest_*`, and baked `shadow_*` nodes in Blender or runtime traversal; upgrade paint material to `MeshPhysicalMaterial` clearcoat
16. **Target environment suitability**: **Moderate** — viable lightweight alternative after removing diorama wall meshes.

#### 1C. Honda NSX 1990 (`Lexyc16`) — **MANUAL SKETCHFAB CANDIDATE**
1. **Asset name**: Honda NSX 1990
2. **Original creator**: `Lexyc16`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/honda-nsx-1990-1cc15628a00a4739a6b6c01128927c8d
5. **Download availability**: Account login required on Sketchfab (`401 Unauthorized` unauthenticated API)
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution; note real-world Honda likeness/badges should be debadged)
9. **Available formats**: GLB / glTF / FBX via Sketchfab download
10. **Polygon count**: 101,006 faces / 53,205 vertices
11. **Texture resolution**: 1024px
12. **PBR map availability**: Metallic-roughness PBR maps + glass + headlights/taillights
13. **Mesh organization**: Separated body panels, wheels, glass, interior cabin
14. **Visual quality assessment**: High automotive proportion accuracy; iconic wedge coupe rear taillight bar suited for night rain glow
15. **Optimization / transformation requirements**: Debadge brand logos; convert paint to layered clearcoat `MeshPhysicalMaterial`; center wheel pivots
16. **Target environment suitability**: **High** — strong nocturnal street-racer silhouette if manually acquired.

#### 1D. Generic Sport Coupé Car (`mmcworks`) — **MANUAL SKETCHFAB CANDIDATE**
1. **Asset name**: Generic Sport Coupé Car
2. **Original creator**: `mmcworks`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/generic-sport-coupe-car-820a13c4831c41959ce75e6c2014e882
5. **Download availability**: Account login required on Sketchfab
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / FBX via Sketchfab
10. **Polygon count**: 114,070 faces
11. **Texture resolution**: 1024px–2048px
12. **PBR map availability**: PBR metallic/roughness + glass
13. **Mesh organization**: Body, wheels, glass, interior
14. **Visual quality assessment**: Clean unbranded modern coupe matching our reference dark sports car silhouette
15. **Optimization / transformation requirements**: Clearcoat & emissive tailbar calibration
16. **Target environment suitability**: **High** — modern unbranded coupe aesthetic.

---

## Category 2 — AI Traffic Vehicles (Sedans, Coupes, SUVs, Vans, Taxis, Buses)

### Comparative Summary
| Candidate | Source | Download Status | License | Tris / Faces | Quality Tier | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **2A. Kenney / `pmndrs` Traffic Pack** (`police-car`, `taxi`, `truck`, `van`, `race-car`) | GitHub (`pmndrs/market-assets`) | **Acquired** (`/assets/vehicles/traffic/*/model.gltf`) | **CC0 1.0** | **1,092–2,200 tris** each | Stylized low-poly | Acquired as lightweight placeholder traffic; NOT photorealistic enough for final look |
| **2B. `Generic passenger car pack` (`comrade1280`)** | Sketchfab | Manual login required | **CC Attribution** | **69,312 faces** (pack) | Realistic mid-poly sedans/hatchbacks | **Top Recommended Manual Upgrade** |
| **2C. `Generic civil service vehicles pack` (`comrade1280`)** | Sketchfab | Manual login required | **CC Attribution** | **92,709 faces** (pack) | Realistic police/utility/service vehicles | Recommended Manual Upgrade |
| **2D. `Generic Town Bus` (`own.guest`)** | Sketchfab | Manual login required | **CC Attribution** | **55,542 faces** | Realistic transit bus (matches Screenshot 5!) | **Top Transit Bus Selection** |

### Detailed Candidate Dossiers (16 Fields)

#### 2A. Kenney Urban Traffic Fleet (`police-car`, `taxi`, `truck`, `van`, `race-car` via `pmndrs/market-assets`) — **ACQUIRED PLACEHOLDERS**
1. **Asset name**: `police-car`, `taxi`, `truck`, `van`, `race-car`
2. **Original creator**: Kenney (repackaged in `pmndrs/market-assets`)
3. **Source website**: GitHub (`pmndrs/market-assets`)
4. **Direct source page**: https://github.com/pmndrs/market-assets/tree/main/files/models/taxi
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` (Draco compressed)
10. **Polygon count**: 1,092 (`van`) to 2,200 (`police-car`) triangles
11. **Texture resolution**: Vertex/flat material colors (no photo texture maps)
12. **PBR map availability**: Base color + `KHR_materials_transmission` windows + emissive headlights/taillights
13. **Mesh organization**: Body + wheel meshes separated (`wheel_frontRight`, etc.)
14. **Visual quality assessment**: Clean silhouette & proportions for traffic lane behavior prototyping, **but faceted/low-poly aesthetic clashes with photorealistic hero coupe and wet PBR asphalt**
15. **Optimization / transformation requirements**: Replace with realistic mid-poly sedans/SUVs/buses in Phase 2, or keep only for distant LODs after adding metallic clearcoat & brighter emissives
16. **Target environment suitability**: **Low–Moderate (Placeholder Only)**.

#### 2B. Generic passenger car pack (`comrade1280`) — **RECOMMENDED MANUAL UPGRADE**
1. **Asset name**: Generic passenger car pack
2. **Original creator**: `comrade1280`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / FBX
10. **Polygon count**: 69,312 faces across pack (~10k–15k per car)
11. **Texture resolution**: 2048px
12. **PBR map availability**: Full PBR BaseColor, Roughness, Metalness, Normal
13. **Mesh organization**: Multi-vehicle pack; split individual cars & wheel pivots in Blender
14. **Visual quality assessment**: Realistic everyday sedan/wagon/hatchback proportions matching GTA-style traffic realism
15. **Optimization / transformation requirements**: Separate into individual GLBs (`sedan.glb`, `suv.glb`, `hatchback.glb`), add emissive headlight/taillight slots, target ~8k–12k tris per traffic vehicle
16. **Target environment suitability**: **Excellent** — fits nocturnal urban traffic alongside `CarConcept`.

#### 2C. Generic Town Bus (`own.guest`) — **RECOMMENDED MANUAL UPGRADE (SCREENSHOT 5 MATCH)**
1. **Asset name**: Generic Town Bus
2. **Original creator**: `own.guest`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/generic-town-bus-14fe03d792914d51b6c6250b393c44fd
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / glTF
10. **Polygon count**: 55,542 faces / 37,881 vertices
11. **Texture resolution**: 1024px
12. **PBR map availability**: BaseColor, Roughness, Metallic, Normal, Window Glass
13. **Mesh organization**: Body, interior cabin seats, wheels, glass
14. **Visual quality assessment**: Realistic city transit bus matching Reference Screenshot 5 (`two buses crossing under overpass`)
15. **Optimization / transformation requirements**: Decimate interior seats by ~50% (~25k tris target), add warm interior cabin emissive lights and amber/red marker lights
16. **Target environment suitability**: **Excellent** — essential for authentic downtown transit presence.

#### 2D. Generic civil service vehicles pack (`comrade1280`) — **MANUAL CANDIDATE**
1. **Asset name**: Generic civil service vehicles pack
2. **Original creator**: `comrade1280`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/generic-civil-service-vehicles-pack-8ff2a13f30914932a70c7950cfa58465
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / FBX
10. **Polygon count**: 92,709 faces across pack
11. **Texture resolution**: 2048px
12. **PBR map availability**: Full PBR
13. **Mesh organization**: Multi-vehicle pack (service trucks, utility vans, emergency units)
14. **Visual quality assessment**: High gritty urban realism
15. **Optimization / transformation requirements**: Split vehicles and optimize to <15k tris each
16. **Target environment suitability**: **High**.

---

## Category 3 — Commercial Buildings & Storefronts

### Comparative Summary
| Candidate | Source | Download Status | License | Tris / Faces | Key Strength |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **3A. `modular_urban_apartments_facade`** | Poly Haven | **Acquired** (`/assets/architecture/buildings/modular_urban_apartments_facade/`) | **CC0 1.0** | 270,045 tris | Photorealistic recessed windows, trim, ledges (needs LOD decimation) |
| **3B. `modular_factory_facade`** | Poly Haven | **Acquired** (`/assets/architecture/buildings/modular_factory_facade/`) | **CC0 1.0** | 175,014 tris | Detailed industrial brick, steel doors, window mullions |
| **3C. `rollershutter_door` + `rollershutter_window_01`** | Poly Haven | **Acquired** (`/assets/architecture/storefronts/`) | **CC0 1.0** | 1,104 tris each | Lightweight weathered urban storefront shutters & graffiti variants |
| **3D. `modular_fire_escape` + `exterior_aircon_unit` + `modular_airduct_circular_01`** | Poly Haven | **Acquired** (`/assets/architecture/buildings/`) | **CC0 1.0** | 11k–19k tris | Authentic facade depth attachments (stairs, AC units, vents) |
| **3E. `[FREE] Atlanta, Corperate Office Building` (`99.Miles`)** | Sketchfab | Manual login required | **CC Attribution** | 37,290 faces | Full multi-story modern corporate tower |
| **3F. `Asian Shop Pack Free Gameready` (`abhayexe`) / `Gas station` & `DINER` (`Elbolilloduro`)** | Sketchfab | Manual login required | **CC Attribution** | 39k–55k faces | Storefronts, neon-friendly gas station canopy (Screenshot 3!) & diner |

### Detailed Candidate Dossiers (16 Fields)

#### 3A. Modular Urban Apartments Facade (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: Modular Urban Apartments Facade
2. **Original creator**: James Ray Cock
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/modular_urban_apartments_facade
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired** (1K glTF + bin + PBR textures)
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + JPG textures (also 2K/4K/blend)
10. **Polygon count**: 270,045 triangles / 206,921 vertices (modular kit of 147 sub-meshes)
11. **Texture resolution**: 1024x1024 (upgradable to 2K)
12. **PBR map availability**: Diffuse, NormalGL, Roughness, ARM (`AO/Rough/Metal`), dedicated `glass` material
13. **Mesh organization**: 147 modular facade pieces (cornices, recessed window bays, sills, plaster panels, trim)
14. **Visual quality assessment**: Genuine architectural masonry depth — zero flat textured cubes
15. **Optimization / transformation requirements**: Extract 3–4 hero facade modules into instanced LOD chunks (~8k–15k tris per facade bay rather than loading all 147 pieces raw per building); inject interior parallax/lit backdrop behind glass panes
16. **Target environment suitability**: **Excellent** for mid-rise downtown avenue blocks.

#### 3B. Modular Factory Facade (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: Modular Factory Facade
2. **Original creator**: James Ray Cock
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/modular_factory_facade
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + PBR textures
10. **Polygon count**: 175,014 triangles / 165,160 vertices (192 sub-meshes)
11. **Texture resolution**: 1024x1024
12. **PBR map availability**: Diffuse, NormalGL, Roughness, ARM across brick, garage shutter, steel trim, glass
13. **Mesh organization**: 192 modular wall/bay/garage/window meshes
14. **Visual quality assessment**: Gritty industrial dock/warehouse district architecture matching nocturnal highway underpass zones
15. **Optimization / transformation requirements**: Decimate/merge static wall modules into 3–4 reusable building bays (<15k tris per bay)
16. **Target environment suitability**: **Excellent** for industrial/overpass perimeter blocks.

#### 3C. Rollershutter Door & Window (`Poly Haven`) + Fire Escape / HVAC Props — **ACQUIRED**
1. **Asset name**: `rollershutter_door`, `rollershutter_window_01`, `modular_fire_escape`, `exterior_aircon_unit`, `modular_airduct_circular_01`
2. **Original creator**: MP (`rollershutter_*`), Juniix (`fire_escape`), Monsta3D (`aircon`), Riley Queen (`airduct`)
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/rollershutter_door (and sibling asset pages)
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + PBR textures
10. **Polygon count**: `rollershutter_door`: 1,104 tris; `rollershutter_window_01`: 1,104 tris; `modular_fire_escape`: 11,322 tris; `modular_airduct_circular_01`: 14,280 tris; `exterior_aircon_unit`: 18,986 tris
11. **Texture resolution**: 1024x1024
12. **PBR map availability**: Diffuse, NormalGL, Roughness, ARM (+ specular/graffiti variants)
13. **Mesh organization**: Clean multi-part architectural attachment kits
14. **Visual quality assessment**: High urban street-level authenticity (closed after-hours shutters, fire escapes, rusted AC units)
15. **Optimization / transformation requirements**: Ready for instancing (`InstancedMesh`) onto building facades; light decimation recommended on `exterior_aircon_unit` if spawned >30 times
16. **Target environment suitability**: **Excellent** — breaks silhouette repetition along night storefronts.

#### 3D. `[FREE] Atlanta, Corperate Office Building` & `Singapore Office Skyscraper` (`99.Miles`) — **MANUAL SKETCHFAB CANDIDATE**
1. **Asset name**: `[FREE] Atlanta, Corperate Office Building` & `Singapore Office Skyscraper [FREE]`
2. **Original creator**: `99.Miles`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/free-atlanta-corperate-office-building-d96380fb001345cca9a9be121f3e43d5 & https://sketchfab.com/3d-models/singapore-office-skyscraper-free-2305f0fe03ba44229a1f768dcb48bd8f
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / FBX
10. **Polygon count**: 37,290 faces (Atlanta) / 26,396 faces (Singapore)
11. **Texture resolution**: 2048px
12. **PBR map availability**: Color, Normal, Roughness, Metallic
13. **Mesh organization**: Single high-rise exterior building structure
14. **Visual quality assessment**: Real downtown corporate high-rise proportions (37k faces is very runtime-friendly)
15. **Optimization / transformation requirements**: Add lit office interior window emissive texture mask (`Facade009`/`Facade017` style) so upper stories glow softly at night
16. **Target environment suitability**: **Excellent** for skyline towers.

#### 3E. `Gas station` & `DINER` (`Elbolilloduro`) & `Asian Shop Pack` (`abhayexe`) — **MANUAL SKETCHFAB CANDIDATES**
1. **Asset name**: `Gas station` / `DINER` / `Asian Shop Pack Free Gameready`
2. **Original creator**: `Elbolilloduro` / `abhayexe`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/gas-station-eeb913b90b4344ddbd7852f82a7ef160 | https://sketchfab.com/3d-models/diner-15789955fbe642b19994da3cd9e725a8 | https://sketchfab.com/3d-models/asian-shop-pack-free-gameready-2f603ad8d5c640f7b9794f6916f9fbdd
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / glTF
10. **Polygon count**: 51,967 faces (`Gas station`), 55,334 faces (`DINER`), 39,203 faces (`Asian Shop Pack`)
11. **Texture resolution**: 1024px–2048px
12. **PBR map availability**: Full PBR
13. **Mesh organization**: Separated canopy, signage, shop fronts
14. **Visual quality assessment**: Directly echoes Reference Screenshot 3 (neon-rimmed gas station canopy casting blue/magenta glow across wet asphalt) and Screenshot 2 (Asian-accented storefront signage)
15. **Optimization / transformation requirements**: Add cyan/magenta neon edge strips matching Reference Screenshot 3
16. **Target environment suitability**: **Excellent** hero roadside landmarks.

---

## Category 4 — Building Interiors & Ground-Floor Storefront Windows

### Comparative Summary
| Candidate | Source | Download Status | License | Format / Size | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **4A. `Facade009` & `Facade017` Illuminated Curtain-Wall PBR** | ambientCG | **Acquired** (`/assets/textures/glass/Facade009/`, `Facade017/`) | **CC0 1.0** | 2K JPG (Color + **Emission** + Metalness + NormalGL + Roughness) | Ground & upper commercial windows with real baked interior depth + emissive night office lights |
| **4B. `Warm Restaurant Night` Interior HDRI (`warm_restaurant_night_1k.hdr`)** | Poly Haven | **Acquired** (`/assets/architecture/interiors/warm_restaurant_night_1k.hdr`) | **CC0 1.0** | 1K `.hdr` (1.45 MB) | Interior parallax cubemap / reflection backdrop behind glass storefronts |
| **4C. `[FREE] Simple Storefront Interior Pack` (`99.Miles`) & `Storefront` (`note2david97`)** | Sketchfab | Manual login required | **CC Attribution** | 4,779 & 5,326 faces GLB | Real 3D shallow interior rooms behind glass panes |
| **4D. `CarConcept` Cockpit + `Leather037` PBR** | Khronos + ambientCG | **Acquired** (`/assets/vehicles/hero/car_concept/` + `/assets/textures/automotive/Leather037/`) | **CC-BY 4.0** / **CC0** | Cockpit meshes + 2K Leather PBR | Dashboard, steering wheel, seats visible through car windshield & hood cam |

### Detailed Candidate Dossiers (16 Fields)

#### 4A. `Facade009` & `Facade017` PBR Glass Facade Sets (`ambientCG`) — **ACQUIRED**
1. **Asset name**: `Facade009` & `Facade017`
2. **Original creator**: Lennart Demes (ambientCG)
3. **Source website**: ambientCG
4. **Direct source page**: https://ambientcg.com/view?id=Facade009 & https://ambientcg.com/view?id=Facade017
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG textures
10. **Polygon count**: Texture material (0 tris; applied to recessed window planes)
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Color, **Emission** (lit/unlit window variation), Metalness (mullions vs glass), NormalGL, Roughness
13. **Mesh organization**: N/A (material applied to recessed facade window quads)
14. **Visual quality assessment**: Eliminates "black box building" syndrome immediately — crisp dark reflective glass contrasting against warm lit office bays
15. **Optimization / transformation requirements**: Combine with subtle `emissiveIntensity: 1.4` and low glass `roughness: 0.08` so passing headlights/skyline HDRI reflect across building glass
16. **Target environment suitability**: **Excellent**.

#### 4B. `Warm Restaurant Night` Interior Environment (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: `warm_restaurant_night_1k.hdr`
2. **Original creator**: Poly Haven (Sergej Majboroda / Greg Zaal)
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/warm_restaurant_night
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 1K `.hdr` equirectangular map
10. **Polygon count**: Texture/HDRI (used for shader interior parallax mapping or shallow room env reflection)
11. **Texture resolution**: 1024x512 HDR
12. **PBR map availability**: High dynamic range radiance
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Warm tungsten dining interior ambience ideal behind wet dark storefront glass
15. **Optimization / transformation requirements**: Downsample or convert to equirectangular/parallax interior shader layer for ground-floor cafes/diners
16. **Target environment suitability**: **Excellent**.

#### 4C. `[FREE] Simple Storefront Interior Pack` (`99.Miles`) — **MANUAL SKETCHFAB CANDIDATE**
1. **Asset name**: `[FREE] Simple Storefront Interior Pack`
2. **Original creator**: `99.Miles`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/free-simple-storefront-interior-pack-348da01c195d46eca29e478e98aab16c
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / FBX
10. **Polygon count**: 4,779 faces
11. **Texture resolution**: 2048px
12. **PBR map availability**: Color, Normal, Roughness
13. **Mesh organization**: Modular interior counters, shelving, ceiling lights
14. **Visual quality assessment**: Ultra-low poly budget (4.8k faces) with crisp ground-floor retail detail
15. **Optimization / transformation requirements**: Place 2–3m recessed behind `rollershutter_window_01` or ground-floor storefront bays with warm `PointLight` or emissive strip
16. **Target environment suitability**: **Excellent**.

---

## Category 5 — Asphalt & Road Surface PBR Material Sets

### Comparative Summary
| Candidate | Source | Download Status | License | Resolution | PBR Maps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **5A. `Asphalt033`** | ambientCG | **Acquired** (`/assets/textures/asphalt/Asphalt033/`) | **CC0 1.0** | 2048x2048 | Color, NormalGL, Roughness, AO |
| **5B. `Road012A`** | ambientCG | **Acquired** (`/assets/textures/asphalt/Road012A/`) | **CC0 1.0** | 2048x2048 | Color, NormalGL, Roughness, AO (lane-marked road) |
| **5C. `asphalt_02` & `road_damaged`** | Poly Haven | **Acquired** (`/assets/textures/asphalt/asphalt_02/`, `road_damaged/`) | **CC0 1.0** | 2048x2048 | Diffuse, NormalGL, Roughness, ARM |

### Detailed Candidate Dossiers (16 Fields)

#### 5A. `Asphalt033` (`ambientCG`) — **PRIMARY HERO ROAD MATERIAL (ACQUIRED)**
1. **Asset name**: Asphalt033
2. **Original creator**: Lennart Demes (ambientCG)
3. **Source website**: ambientCG
4. **Direct source page**: https://ambientcg.com/view?id=Asphalt033
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG (`Color`, `NormalGL`, `Roughness`, `AmbientOcclusion`)
10. **Polygon count**: Texture material (tiling surface)
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Albedo, OpenGL Normal, Roughness, AO
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Fine aggregate mineral grain and macro tonal breakup — avoids smooth plastic/uniform grey road appearance
15. **Optimization / transformation requirements**: Modulate `roughnessMap` in `onBeforeCompile` shader with low-frequency puddle mask (`0.04` in pools vs `0.55–0.78` on damp crown) + `clearcoat` rain sheen so reflections break up naturally over real aggregate micro-normals
16. **Target environment suitability**: **Excellent**.

#### 5B. `Road012A` (`ambientCG`) — **ACQUIRED**
1. **Asset name**: Road012A
2. **Original creator**: Lennart Demes (ambientCG)
3. **Source website**: ambientCG
4. **Direct source page**: https://ambientcg.com/view?id=Road012A
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG
10. **Polygon count**: Texture material
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Color, NormalGL, Roughness, AO
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Includes realistic weathered asphalt lane wear & markings
15. **Optimization / transformation requirements**: Set `anisotropy = maxAnisotropy` and `SRGBColorSpace` on `Color` map to stay crisp at low chase-camera grazing angles
16. **Target environment suitability**: **Excellent**.

#### 5C. `asphalt_02` & `road_damaged` (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: `asphalt_02` & `road_damaged`
2. **Original creator**: Poly Haven (Rob Tuytel / Rico Cilliers)
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/asphalt_02 & https://polyhaven.com/a/road_damaged
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG
10. **Polygon count**: Texture material
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Diffuse, NormalGL, Roughness, ARM
13. **Mesh organization**: N/A
14. **Visual quality assessment**: `road_damaged` captures realistic cracked tarmac & depressions ideal for side alleys and puddle-catching ruts
15. **Optimization / transformation requirements**: Blend/layer on secondary avenues & bridge approaches
16. **Target environment suitability**: **Excellent**.

---

## Category 6 — Sidewalk, Curb & Architectural PBR Material Sets

### Comparative Summary
| Candidate | Source | Download Status | License | Resolution | Target Use |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **6A. `Concrete049`** | ambientCG | **Acquired** (`/assets/textures/concrete/Concrete049/`) | **CC0 1.0** | 2048x2048 | Curbs, bridge piers, highway retaining walls |
| **6B. `PavingStones153` & `square_concrete_pavers`** | ambientCG / Poly Haven | **Acquired** (`/assets/textures/concrete/`) | **CC0 1.0** | 2048x2048 | Wet pedestrian sidewalks & plaza aprons |
| **6C. `Bricks089` & `ribbed_concrete_wall` & `Metal064`** | ambientCG / Poly Haven | **Acquired** (`/assets/textures/concrete/`, `metal/`) | **CC0 1.0** | 2048x2048 | Dark urban masonry, architectural concrete panels, weathered steel trim |

### Detailed Candidate Dossiers (16 Fields)

#### 6A. `Concrete049` & `ribbed_concrete_wall` — **ACQUIRED**
1. **Asset name**: `Concrete049` (ambientCG) & `ribbed_concrete_wall` (Poly Haven)
2. **Original creator**: Lennart Demes / Poly Haven
3. **Source website**: ambientCG / Poly Haven
4. **Direct source page**: https://ambientcg.com/view?id=Concrete049 & https://polyhaven.com/a/ribbed_concrete_wall
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG
10. **Polygon count**: Texture material
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Color, NormalGL, Roughness, AO / ARM
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Realistic poured-concrete staining and ribbed Brutalist tower/overpass paneling
15. **Optimization / transformation requirements**: Pair with dark wet-streak tinting near street level
16. **Target environment suitability**: **Excellent**.

#### 6B. `PavingStones153` & `square_concrete_pavers` — **ACQUIRED**
1. **Asset name**: `PavingStones153` & `square_concrete_pavers`
2. **Original creator**: Lennart Demes / Poly Haven
3. **Source website**: ambientCG / Poly Haven
4. **Direct source page**: https://ambientcg.com/view?id=PavingStones153 & https://polyhaven.com/a/square_concrete_pavers
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG
10. **Polygon count**: Texture material
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Color, NormalGL, Roughness, AO / ARM
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Crisp sidewalk tile joints that catch neon & streetlamp specular reflections in rain
15. **Optimization / transformation requirements**: Tile at ~2m–3m UV repeat along raised sidewalk strips
16. **Target environment suitability**: **Excellent**.

#### 6C. `Bricks089` & `Metal064` — **ACQUIRED**
1. **Asset name**: `Bricks089` (dark grey brick) & `Metal064` (brushed/weathered metal)
2. **Original creator**: Lennart Demes (ambientCG)
3. **Source website**: ambientCG
4. **Direct source page**: https://ambientcg.com/view?id=Bricks089 & https://ambientcg.com/view?id=Metal064
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K JPG
10. **Polygon count**: Texture material
11. **Texture resolution**: 2048x2048
12. **PBR map availability**: Color, NormalGL, Roughness, AO, Metalness (`Metal064`)
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Dark charcoal-toned masonry & industrial steel suited to nocturnal color palette
15. **Optimization / transformation requirements**: Ready to bind directly to modular masonry & signage frames
16. **Target environment suitability**: **Excellent**.

---

## Category 7 — Street Furniture & Props

### Comparative Summary
| Candidate | Source | Download Status | License | Tris | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **7A. `street_lamp_01`, `street_lamp_02`, `flood_lights`** | Poly Haven | **Acquired** (`/assets/environment/street/`) | **CC0 1.0** | 20k / 30k / 76k | Separate metal, glass & emissive bulb materials |
| **7B. `utility_box_01`, `water_manhole_cover`, `metal_trash_can`, `security_camera_01`, `fire_hydrant`** | Poly Haven | **Acquired** (`/assets/environment/street/`, `props/`) | **CC0 1.0** | 4.4k–86k | Rich street-edge silhouette details (`fire_hydrant` needs decimation if instanced heavily) |
| **7C. `korean_public_payphone_01`** | Poly Haven | **Acquired** (`/assets/environment/props/`) | **CC0 1.0** | 48k | Matches Asian neon district motif in Reference Screenshot 2 |
| **7D. `Game Ready Japanese Small Vertical Neon Sign` (`alexbescg`)** | Sketchfab | Manual login required | **CC Attribution** | 7,094 faces | Neon storefront blade sign upgrade candidate |

### Detailed Candidate Dossiers (16 Fields — Top 3 Representative Items)

#### 7A. `street_lamp_01` & `street_lamp_02` (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: `street_lamp_01` & `street_lamp_02`
2. **Original creator**: Josh Dean
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/street_lamp_01 & https://polyhaven.com/a/street_lamp_02
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + 1K PBR textures
10. **Polygon count**: 30,610 tris (`01`), 20,338 tris (`02`)
11. **Texture resolution**: 1024x1024
12. **PBR map availability**: Diffuse, NormalGL, Roughness, ARM + dedicated `glass` & `bulb` materials
13. **Mesh organization**: Pole stem + housing + glass + bulb material groups
14. **Visual quality assessment**: Photorealistic cast-metal streetlamps far superior to cylinder primitives
15. **Optimization / transformation requirements**: Instance along avenue shoulders; enable warm amber sodium (`#ffb347`) or cool LED emissive on `bulb` material
16. **Target environment suitability**: **Excellent**.

#### 7B. `utility_box_01`, `water_manhole_cover`, `metal_trash_can`, `security_camera_01` (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: `utility_box_01`, `water_manhole_cover`, `metal_trash_can`, `security_camera_01`
2. **Original creator**: James Ray Cock, Raunox, GurJas Studios, Alexander Otterbeck / Yann Kervran
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/utility_box_01 (and sibling pages)
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + 1K PBR textures
10. **Polygon count**: 4,404 tris (`utility_box_01`), 6,301 tris (`manhole`), 13,960 tris (`trash_can`), 13,571 tris (`security_camera_01`)
11. **Texture resolution**: 1024x1024
12. **PBR map availability**: Full PBR Diffuse/Normal/Rough/ARM
13. **Mesh organization**: Clean grounded pivots
14. **Visual quality assessment**: High photorealism (rusted metal, concrete decals, weathered grates)
15. **Optimization / transformation requirements**: Use `InstancedMesh` along curbs & road lanes (`manhole_cover` flush at `y = 0.015` with `polygonOffset`)
16. **Target environment suitability**: **Excellent**.

#### 7C. `korean_public_payphone_01` (`Poly Haven`) & `Game Ready Japanese Small Vertical Neon Sign` (`alexbescg`)
1. **Asset name**: `korean_public_payphone_01` (Acquired) / `Japanese Small Vertical Neon Sign` (Sketchfab)
2. **Original creator**: UM JOORIN / `alexbescg`
3. **Source website**: Poly Haven / Sketchfab
4. **Direct source page**: https://polyhaven.com/a/korean_public_payphone_01 | https://sketchfab.com/3d-models/game-ready-japanese-small-vertical-neon-sign-5849c107ecb7472bb1eef028f5b97f0d
5. **Download availability**: Direct (`200 OK`, Acquired) / Manual Sketchfab login required
6. **License**: `CC0 1.0` / `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` / `.glb`
10. **Polygon count**: 48,132 tris (`payphone`) / 7,094 faces (`neon sign`)
11. **Texture resolution**: 1024px
12. **PBR map availability**: Full PBR (+ emissive neon tube on sign)
13. **Mesh organization**: Single/grouped street prop
14. **Visual quality assessment**: Directly complements the Korean/Asian neon storefront signs seen in Reference Screenshot 2 (`THOR TOYS / 장난감 가게`)
15. **Optimization / transformation requirements**: Lightly decimate `payphone_01` (~12k tris) if repeated multiple times; add warm booth light inside phone kiosk
16. **Target environment suitability**: **Excellent**.

---

## Category 8 — Highway Infrastructure, Bridges & Traffic Signals

### Comparative Summary
| Candidate | Source | Download Status | License | Tris / Faces | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **8A. `concrete_road_barrier`** | Poly Haven | **Acquired** (`/assets/environment/bridge/concrete_road_barrier/`) | **CC0 1.0** | 60,928 tris | Photorealistic Jersey barrier (needs decimation for long highway runs) |
| **8B. `bridge-01`** | `pmndrs/market-assets` | **Acquired** (`/assets/environment/bridge/bridge-01/`) | **CC0 1.0** | 3,198 tris | Lightweight bridge blockout |
| **8C. `American Road Overpass Underpass Bridge` (`jimbogies`)** | Sketchfab | Manual login required | **CC Attribution** | 25,056 faces | Realistic concrete curved overpass (matches Screenshots 1 & 5!) |
| **8D. `Japanese Traffic Light` (`afx_cgmotion`) & `NYC 80's Traffic Light` (`evgenymur`)** | Sketchfab | Manual login required | **CC Attribution** | 8,654 & 2,864 faces | Realistic cantilevered & mast traffic signals |

### Detailed Candidate Dossiers (16 Fields)

#### 8A. `concrete_road_barrier` (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: Concrete Road Barrier
2. **Original creator**: Amal Kumar
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/concrete_road_barrier
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + 1K textures
10. **Polygon count**: 60,928 triangles / 31,514 vertices
11. **Texture resolution**: 1024x1024
12. **PBR map availability**: Diffuse, NormalGL, Roughness, ARM
13. **Mesh organization**: Single retopologized Jersey barrier mesh
14. **Visual quality assessment**: Chipped, weathered concrete corners — super realistic under grazing headlights
15. **Optimization / transformation requirements**: Decimate to ~3k–5k tris in Blender before instancing along highway ramps & construction zones
16. **Target environment suitability**: **Excellent**.

#### 8B. `American Road Overpass Underpass Bridge` (`jimbogies`) — **MANUAL SKETCHFAB CANDIDATE**
1. **Asset name**: American Road Overpass Underpass Bridge
2. **Original creator**: `jimbogies`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/american-road-overpass-underpass-bridge-b84a9760c23b4e6c90bb2f9ca5fea8f3
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / glTF
10. **Polygon count**: 25,056 faces / 7,729 vertices
11. **Texture resolution**: 1024px–2048px
12. **PBR map availability**: Concrete deck, guardrails, steel/concrete columns
13. **Mesh organization**: Modular overpass deck + pier columns
14. **Visual quality assessment**: Matches the elevated sweeping highway flyover silhouette dominating the sky in Reference Screenshots 1, 3, and 5
15. **Optimization / transformation requirements**: Combine with `Concrete049` PBR concrete & `flood_lights` / `street_lamp_02` overhead deck lamps
16. **Target environment suitability**: **Excellent**.

#### 8C. `Japanese Traffic Light` (`afx_cgmotion`) & `NYC 80's Traffic Light` (`evgenymur`) — **MANUAL SKETCHFAB CANDIDATES**
1. **Asset name**: `Japanese Traffic Light` / `NYC 80's Traffic Light`
2. **Original creator**: `afx_cgmotion` / `evgenymur`
3. **Source website**: Sketchfab
4. **Direct source page**: https://sketchfab.com/3d-models/japanese-traffic-light-3e35c76a6ee24d759e39edc2f90677e1 | https://sketchfab.com/3d-models/nyc-80s-traffic-light-bad8aa4988474919be8f48920dde7e3d
5. **Download availability**: Manual Sketchfab login required
6. **License**: `CC Attribution`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes (with attribution)
9. **Available formats**: GLB / FBX
10. **Polygon count**: 8,654 faces / 2,864 faces
11. **Texture resolution**: 1024px–2048px
12. **PBR map availability**: Full PBR + lens materials
13. **Mesh organization**: Mast arm, signal heads, red/amber/green lenses
14. **Visual quality assessment**: Realistic intersection hardware with crisp visors and signal housings
15. **Optimization / transformation requirements**: Bind dynamic emissive materials to Red/Amber/Green lenses synced with intersection signal state machine
16. **Target environment suitability**: **Excellent**.

---

## Category 9 — Atmospheric Urban / Night / Storm HDRI Maps

### Comparative Summary
| Candidate | Source | Download Status | License | Resolution | Mood & Lighting Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **9A. `shanghai_bund_2k.hdr`** | Poly Haven | **Acquired** (`/assets/hdri/urban/shanghai_bund_2k.hdr`) | **CC0 1.0** | 2048x1024 (6.3 MB) | High-contrast night skyscraper skyline + cool/warm neon city reflections |
| **9B. `modern_buildings_night_2k.hdr`** | Poly Haven | **Acquired** (`/assets/hdri/urban/modern_buildings_night_2k.hdr`) | **CC0 1.0** | 2048x1024 (6.3 MB) | Clean dark-hour office building reflections for vehicle clearcoat IBL |
| **9C. `zwinger_night_2k.hdr`** | Poly Haven | **Acquired** (`/assets/hdri/storm/zwinger_night_2k.hdr`) | **CC0 1.0** | 2048x1024 (6.5 MB) | **Overcast night** sky + amber streetlamp bounce |
| **9D. `teufelsberg_roof_2k.hdr`** | Poly Haven | **Acquired** (`/assets/hdri/storm/teufelsberg_roof_2k.hdr`) | **CC0 1.0** | 2048x1024 (6.4 MB) | Wet, overcast concrete-roof sky mood for storm transitions |

### Detailed Candidate Dossiers (16 Fields)

#### 9A. `shanghai_bund_2k.hdr` (`Poly Haven`) — **PRIMARY URBAN NIGHT IBL (ACQUIRED)**
1. **Asset name**: Shanghai Bund (`shanghai_bund_2k.hdr`)
2. **Original creator**: Poly Haven (Andreas Mischok / Greg Zaal)
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/shanghai_bund
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.hdr` / `.exr` (2K acquired; up to 16K available)
10. **Polygon count**: Equirectangular IBL texture
11. **Texture resolution**: 2048x1024 float HDR
12. **PBR map availability**: Full unclipped HDR radiance
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Multi-hue city lights and dark storm clouds — produces crisp, believable automotive paint and wet puddle reflections
15. **Optimization / transformation requirements**: Pre-filter via `THREE.PMREMGenerator.fromEquirectangular()` at scene load; rotate sky or pair with custom storm-cloud sky dome
16. **Target environment suitability**: **Excellent**.

#### 9B. `modern_buildings_night_2k.hdr` (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: Modern Buildings Night (`modern_buildings_night_2k.hdr`)
2. **Original creator**: Poly Haven
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/modern_buildings_night
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K `.hdr`
10. **Polygon count**: Equirectangular IBL texture
11. **Texture resolution**: 2048x1024 float HDR
12. **PBR map availability**: Full HDR radiance
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Realistic glass curtain-wall specular strips across car hood and roof
15. **Optimization / transformation requirements**: PMREM pre-filtering; great for Asset Preview Studio & Downtown IBL
16. **Target environment suitability**: **Excellent**.

#### 9C. `zwinger_night_2k.hdr` & `teufelsberg_roof_2k.hdr` (`Poly Haven`) — **ACQUIRED**
1. **Asset name**: `zwinger_night_2k.hdr` & `teufelsberg_roof_2k.hdr`
2. **Original creator**: Poly Haven
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/zwinger_night & https://polyhaven.com/a/teufelsberg_roof
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K `.hdr`
10. **Polygon count**: Equirectangular IBL texture
11. **Texture resolution**: 2048x1024 float HDR
12. **PBR map availability**: Full HDR radiance
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Overcast sky glow (`zwinger_night` has amber warm low cloud bounce matching Reference Screenshots 1 & 5!)
15. **Optimization / transformation requirements**: Blend/switch IBL intensity during lightning storm surges
16. **Target environment suitability**: **Excellent**.

---

## Category 10 — Coastal Vegetation, Automotive Surfaces & Audio Support

### Comparative Summary
| Candidate | Source | Download Status | License | Polycount / Format | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **10A. `palm-detailed-long`** | `pmndrs/market-assets` | **Acquired** (`/assets/environment/vegetation/palm-detailed-long/`) | **CC0 1.0** | 488 tris (Draco GLTF) | Matches dark palm silhouettes under overcast storm sky in Reference Screenshot 5 |
| **10B. `island_tree_01` & `tree_small_02` (Audited & Pruned)** | Poly Haven | Inspected & Pruned | **CC0 1.0** | **1,599,403 & 2,062,487 tris** | **Too heavy raw** for WebGL runtime; excluded until decimated to <3k tris + alpha leaf cards |
| **10C. `Leather037` & `Rubber004`** | ambientCG | **Acquired** (`/assets/textures/automotive/`) | **CC0 1.0** | 2K / 1K PBR JPG | Vehicle seat/dash leather & tire tread/sidewall rubber |
| **10D. Procedural Web Audio (`AudioEngine.ts`)** | Internal Project | **Active** (`src/game/AudioEngine.ts`) | Project Original | Real-time Web Audio | Dynamic engine RPM, rain hiss, tire wet spray, thunder crack (zero 404s, continuous dynamic response) |

### Detailed Candidate Dossiers (16 Fields — Key Assets)

#### 10A. `palm-detailed-long` (`pmndrs/market-assets`) — **ACQUIRED**
1. **Asset name**: Palm Detailed Long (`palm-detailed-long/model.gltf`)
2. **Original creator**: Market Assets contributor
3. **Source website**: GitHub (`pmndrs/market-assets`)
4. **Direct source page**: https://github.com/pmndrs/market-assets/tree/main/files/models/palm-detailed-long
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` (Draco compressed)
10. **Polygon count**: 488 triangles / 1,330 vertices
11. **Texture resolution**: Vertex/material colors
12. **PBR map availability**: Wood trunk + leaf fronds materials
13. **Mesh organization**: 2 mesh groups (`trunk`, `fronds`)
14. **Visual quality assessment**: Clean dark-skyline palm silhouette matching Reference Screenshot 5 (`overpass + two transit buses + palm silhouettes`)
15. **Optimization / transformation requirements**: Darken leaf albedo & add subtle wind sway in vertex shader during storms
16. **Target environment suitability**: **High** as backdrop/boulevard silhouette trees.

#### 10B. `Leather037` & `Rubber004` (`ambientCG`) — **ACQUIRED**
1. **Asset name**: `Leather037` & `Rubber004`
2. **Original creator**: Lennart Demes (ambientCG)
3. **Source website**: ambientCG
4. **Direct source page**: https://ambientcg.com/view?id=Leather037 & https://ambientcg.com/view?id=Rubber004
5. **Download availability**: Direct HTTPS (`200 OK`) — **Acquired**
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: 2K / 1K JPG PBR sets
10. **Polygon count**: Texture material
11. **Texture resolution**: 2048x2048 (`Leather037`), 1024x1024 (`Rubber004`)
12. **PBR map availability**: Color, NormalGL, Roughness, AO
13. **Mesh organization**: N/A
14. **Visual quality assessment**: Micro-grain leather & tire rubber realism
15. **Optimization / transformation requirements**: Bind onto `CarConcept` tire/interior material overrides if enhancing close-up cockpit/wheel renders
16. **Target environment suitability**: **Excellent**.

#### 10C. `island_tree_01` (`Poly Haven`) — **AUDITED & EXCLUDED FROM RAW RUNTIME**
1. **Asset name**: `island_tree_01`
2. **Original creator**: Rob Tuytel / Rico Cilliers
3. **Source website**: Poly Haven
4. **Direct source page**: https://polyhaven.com/a/island_tree_01
5. **Download availability**: Direct HTTPS (`200 OK`) — Tested & pruned for budget safety
6. **License**: `CC0 1.0 Universal`
7. **Modification permitted**: Yes
8. **Commercial / browser-game redistribution permitted**: Yes
9. **Available formats**: `.gltf` + `.bin` + `.blend`
10. **Polygon count**: **1,599,403 triangles / 1,303,928 vertices** (160 MB combined with `tree_small_02` at 2.06M tris)
11. **Texture resolution**: 1024x1024
12. **PBR map availability**: Bark & leaf cards + `KHR_materials_specular`
13. **Mesh organization**: Single dense photogrammetry mesh
14. **Visual quality assessment**: Photorealistic, but **1.6M–2.06M tris per single tree is 500x over browser frame budget**
15. **Optimization / transformation requirements**: Requires Blender leaf-card baking / decimation to <3,000 tris before re-enabling
16. **Target environment suitability**: **Unsuitable raw; viable only post-LOD optimization**.
