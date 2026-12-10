# NOCTURNAL ASPHALT
## Google AI Studio Development Roadmap & Technical Starter

**Project type:** Single-player, browser-native 3D driving experience  
**Build environment:** Google AI Studio — Build mode  
**Primary language:** TypeScript / JavaScript  
**Document role:** The implementation plan, project architecture, build sequence, agent instructions and starter code.

---

## 0. The product we are actually building

Build a compact, highly polished night-driving experience: one carefully designed route through a rain-soaked coastal city, a fast multilane freeway and a monumental suspension bridge during a thunderstorm. The player drives a dark modern sports coupe. The reward is the sensation of being inside that environment, not missions, combat, racing menus or a large checklist of activities.

The original *Nocturnal Asphalt & Storm Dynamics* monograph is the visual and player-experience source of truth. Preserve its four-part progression:

1. **Prologue — Rainy parking lot:** close exterior inspection, a short cockpit glimpse, then departure.
2. **Urban grid — Neon streets:** low rear chase camera, storefronts, streetlights, palm silhouettes and long reflections.
3. **Coastal freeway — Traffic flow:** more speed, multiple vehicle classes, road barriers, distant hills and controlled lane changes.
4. **Storm bridge — Visual climax:** steel truss/suspension structure, dark water, dense clouds and lightning that briefly reveals the entire structure.

The game should feel cinematic but remain interactive throughout. It is not a video, a 2D mock-up or a static scene. The player must be able to steer, accelerate, brake, collide, recover and complete the route.

### Product rules

- One route, one hero car and a small number of well-made traffic vehicles before adding breadth.
- No account, sign-up, leaderboard, Gemini API key or AI call is required to play.
- Simulation, graphics, input, traffic and audio run in the visitor's browser.
- Node.js is the development/server runtime. It does not make the visitor's computer run Node; the deployed site serves the client assets and the browser runs the game.
- Use licensed or original 3D assets. Do not copy GTA V map files, vehicle models, textures, audio or other proprietary assets.
- Build a working vertical slice before investing in advanced shaders.

---

## 1. Exact stack and environment

### Recommended stack

| Layer | Choice | Reason / boundary |
|---|---|---|
| AI development | **Google AI Studio Build mode** | Natural-language implementation, live preview, multi-file edits, npm packages and GitHub workflow. |
| Client UI | **React + TypeScript** | Menus, settings, pause screen, loading state and minimal HUD. Keep React outside the per-frame rendering loop. |
| Game rendering | **Three.js (`three`) using `WebGLRenderer`** | Mature browser 3D renderer; use WebGL 2 as the dependable baseline. |
| Physics | **`@dimforge/rapier3d-compat`** | Browser-compatible 3D rigid-body collision and physics. Its compatibility build is useful where bundlers have WebAssembly handling issues; it is larger than the non-compat build. |
| Build tooling | **Vite** | Fast local development server and production bundling. If AI Studio generates a different valid scaffold, preserve its working scripts rather than replacing them blindly. |
| Language/runtime | **TypeScript + Node.js 22.12 or newer** | Type checking on the client; Node runtime for tooling and optional server endpoints. |
| 3D asset format | **glTF 2.0 / `.glb`** | Compact, browser-friendly delivery of models, materials and animation. |
| Audio | **Web Audio API** | Spatialised engine, rain, tyre, wind and thunder layers without another runtime service. |
| Testing | **Vitest + Playwright (later milestone)** | Unit tests for deterministic systems and browser smoke tests for the playable build. |
| State | **Zustand (optional)** | Small shared state for settings / pause / game phase. Do not store per-frame transforms in React state. |

**Do not start with React Three Fiber.** Direct Three.js gives the graphics agent more explicit control over render timing, materials, post-processing and the update loop. React should manage interface state; the game runtime should own the canvas and frame loop.

### Install set

Use these as the intended dependencies. Let AI Studio install them through npm; do not paste a second, conflicting package manifest over a generated project.

```bash
npm install three @dimforge/rapier3d-compat zustand
npm install -D vite typescript @vitejs/plugin-react vitest @playwright/test
```

React and React DOM are normally present in the AI Studio React scaffold. If they are missing, install `react` and `react-dom`, plus `@types/react` and `@types/react-dom` as development dependencies.

### Runtime and browser assumptions

- Modern desktop Chrome / Edge / Firefox with WebGL 2 support.
- Keyboard-first controls for the first playable build; add touch controls only after desktop controls are stable.
- Use `WebGLRenderer` first. Treat WebGPU as an experimental future renderer path, not a release requirement.
- Target Node.js **22.12+** for a local Vite environment. The current Vite guide lists Node 20.19+ or 22.12+ compatibility.
- Keep the client independent of Gemini. AI Studio is the development environment, not a runtime dependency of the game.

---

## 2. Architecture: keep the game client-owned

```text
Browser (visitor's computer)
└── React application shell
    ├── Main menu / loading / pause / settings / HUD
    └── Game canvas
        └── GameRuntime (one requestAnimationFrame loop)
            ├── Three.js renderer + scene + camera
            ├── Environment: route chunks, road, buildings, bridge, lights
            ├── Vehicle: input, chassis, wheels, suspension, camera target
            ├── Rapier: world, colliders, queries and collision events
            ├── Traffic: lane paths, speed profiles and safe following gaps
            ├── Weather: rain, fog, cloud layers, wetness and lightning events
            ├── Audio: engine, tyre/water, rain, wind and thunder
            └── Performance: quality profile, resize, visibility and cleanup

Node.js host (only when needed)
└── Serves the built application / health endpoint / future non-game services
```

### Main engineering rule

**The game loop must be independent from React rendering.** React mounts a canvas and sends settings / pause / input-state changes. Three.js and Rapier update from a fixed-step loop. The game runtime exposes narrow methods such as `setPaused`, `setQuality`, `setInput` and `dispose`.

### Suggested file structure

```text
nocturnal-asphalt/
├── index.html
├── package.json
├── vite.config.ts
├── server/                    # Keep only if AI Studio creates a Node server
│   └── index.ts               # Minimal health/static service; no game simulation
├── public/
│   ├── assets/
│   │   ├── cars/
│   │   ├── traffic/
│   │   ├── environment/
│   │   ├── textures/
│   │   └── audio/
│   └── fonts/
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles/
    │   └── global.css
    ├── ui/
    │   ├── MainMenu.tsx
    │   ├── PauseMenu.tsx
    │   ├── SettingsPanel.tsx
    │   └── MinimalHud.tsx
    └── game/
        ├── GameRuntime.ts
        ├── config.ts
        ├── input/InputManager.ts
        ├── scene/createScene.ts
        ├── scene/LightingRig.ts
        ├── environment/RouteBuilder.ts
        ├── environment/RoadChunk.ts
        ├── environment/BridgeBuilder.ts
        ├── vehicle/VehicleController.ts
        ├── vehicle/VehicleVisual.ts
        ├── vehicle/ChaseCamera.ts
        ├── physics/createPhysicsWorld.ts
        ├── traffic/TrafficManager.ts
        ├── weather/WeatherSystem.ts
        ├── weather/LightningSystem.ts
        ├── audio/AudioManager.ts
        └── performance/QualityManager.ts
```

Do not make every subsystem a giant file. Each subsystem owns its own state and exposes a small API. The first prototype can use primitive geometry; model loading comes after the route and controls work.

---

## 3. Starter code: establish the real rendering and physics foundation

These snippets define the intended direction. Ask the AI Studio agent to adapt them to the scaffold it actually generated, preserve type correctness, and verify the preview after each integration.

### A. `src/game/scene/createScene.ts`

```ts
import * as THREE from "three";

export function createScene(canvas: HTMLCanvasElement) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#070b12");
  scene.fog = new THREE.FogExp2("#080d16", 0.010);

  const camera = new THREE.PerspectiveCamera(
    68,
    Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight),
    0.1,
    700,
  );
  camera.position.set(0, 4.5, 10);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(canvas.clientWidth || window.innerWidth,
                   canvas.clientHeight || window.innerHeight, false);

  scene.add(new THREE.HemisphereLight(0x91a9c9, 0x080a0e, 0.55));
  const moonLight = new THREE.DirectionalLight(0x9cb8e8, 1.1);
  moonLight.position.set(-35, 55, 20);
  scene.add(moonLight);

  // Greybox test road. Replace with modular road chunks after the first build.
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 500),
    new THREE.MeshStandardMaterial({
      color: 0x111923,
      roughness: 0.28,
      metalness: 0.12,
    }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.z = -180;
  road.position.y = -0.02;
  scene.add(road);

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  return {
    scene,
    camera,
    renderer,
    dispose() {
      observer.disconnect();
      road.geometry.dispose();
      (road.material as THREE.Material).dispose();
      renderer.dispose();
    },
  };
}
```

### B. `src/game/physics/createPhysicsWorld.ts`

```ts
import RAPIER from "@dimforge/rapier3d-compat";

export async function createPhysicsWorld() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;

  const ground = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(100, 0.5, 500).setFriction(0.95),
    ground,
  );

  return { world, RAPIER };
}
```

### C. Vehicle body proof-of-concept

This is a **chassis-and-collision prototype**, not final tyre physics. It proves that a Three.js car visual can be driven by a Rapier rigid body. The production vehicle milestone must add wheel contact queries, suspension spring/damper forces, tyre grip, braking and traction response.

```ts
import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";

type InputState = { throttle: number; brake: number; steer: number };

export function createPrototypeCar(world: RAPIER.World) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 0.9, 4)
      .setLinearDamping(0.35)
      .setAngularDamping(3.2),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.95, 0.35, 2.0).setFriction(0.85),
    body,
  );

  const visual = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.65, 4.0),
    new THREE.MeshStandardMaterial({
      color: 0x171b22,
      metalness: 0.72,
      roughness: 0.24,
    }),
  );
  shell.position.y = 0.25;
  visual.add(shell);

  const lightMaterial = new THREE.MeshBasicMaterial({ color: 0xc51d35 });
  for (const x of [-0.62, 0.62]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.035), lightMaterial);
    lamp.position.set(x, 0.28, 2.02);
    visual.add(lamp);
  }

  const forward = new THREE.Vector3();
  const orientation = new THREE.Quaternion();

  function update(input: InputState, dt: number) {
    const q = body.rotation();
    orientation.set(q.x, q.y, q.z, q.w);
    forward.set(0, 0, -1).applyQuaternion(orientation);

    if (input.throttle > 0) {
      body.applyImpulse({
        x: forward.x * 22 * input.throttle * dt,
        y: 0,
        z: forward.z * 22 * input.throttle * dt,
      }, true);
    }

    if (input.brake > 0) {
      const v = body.linvel();
      body.applyImpulse({ x: -v.x * 1.8 * input.brake * dt,
                          y: 0,
                          z: -v.z * 1.8 * input.brake * dt }, true);
    }

    const v = body.linvel();
    const speed = Math.hypot(v.x, v.z);
    if (speed > 0.6 && input.steer !== 0) {
      body.applyTorqueImpulse({
        x: 0,
        y: -input.steer * Math.min(speed / 10, 1) * 4.5 * dt,
        z: 0,
      }, true);
    }
  }

  function syncVisual() {
    const p = body.translation();
    const q = body.rotation();
    visual.position.set(p.x, p.y - 0.25, p.z);
    visual.quaternion.set(q.x, q.y, q.z, q.w);
  }

  return { body, visual, update, syncVisual };
}
```

The snippet is intentionally a greybox proof. It is not a tuned simulation and must not be described as realistic handling. The next vehicle stage replaces the simple chassis-force approach with a custom raycast-wheel model and measures grip on dry, damp and flooded surface profiles.

### D. Fixed-step loop pattern

Use a fixed physics step and render at the browser's available frame rate. Cap accumulated time after tab stalls so the game does not attempt to simulate several seconds in one frame.

```ts
const FIXED_DT = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();

function frame(now: number) {
  const frameDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  accumulator = Math.min(accumulator + frameDt, 0.1);

  while (accumulator >= FIXED_DT) {
    vehicle.update(inputManager.state, FIXED_DT);
    physics.world.step();
    accumulator -= FIXED_DT;
  }

  vehicle.syncVisual();
  chaseCamera.update(frameDt, vehicle.visual);
  weather.update(frameDt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

---

## 4. The complete build roadmap

Do the milestones in order. Each milestone ends with a working preview and a short test report. Do not ask agents to build all systems in one prompt.

### Milestone 0 — Project scaffold and rules

**Build:** Create a React + TypeScript browser application with a full-screen canvas, a minimal main menu, a loading state, a pause overlay and a settings panel. Add Three.js and Rapier. Keep the generated Node server minimal and do not add database/authentication.

**AI Studio prompt:**

> Inspect the existing Google AI Studio project scaffold first. Build Nocturnal Asphalt as a React + TypeScript browser game. The game itself must run entirely client-side in the visitor's browser. Use Three.js with WebGLRenderer for the 3D runtime and @dimforge/rapier3d-compat for physics. Keep React for menus and settings only; do not run the 3D update loop through React state. Use a single GameRuntime with explicit start, pause, resize and dispose methods. Keep any Node server limited to static serving or a health endpoint. No Gemini API calls, accounts, database, multiplayer or paid services. Create the folder structure from the roadmap, install dependencies, and make the preview boot without errors. Report the files changed and any assumptions.

**Acceptance:** preview opens; canvas resizes; menu transitions into the game; pause and resume work; no console errors; no API key is required.

### Milestone 1 — First playable vertical slice

**Build:** greybox road, primitive sports coupe, ground collision, keyboard input, chase camera and reset. No advanced assets or post-processing yet.

**AI Studio prompt:**

> Implement the first playable vertical slice only. Add a long test road, a visible primitive coupe, WASD/arrow-key throttle and steering, Space for brake, R for reset, and a smooth low rear chase camera. Use a fixed 60 Hz Rapier step with capped accumulator. Show a tiny speed readout only for debugging. Do not add traffic, rain, city art or bloom yet. Test the full start-drive-brake-steer-reset loop and fix all runtime errors.

**Acceptance:** the car moves continuously, steering changes direction, braking reduces motion, collisions prevent falling through the road, reset restores a known start pose, and the camera does not jitter excessively.

### Milestone 2 — Route and city greybox

**Build:** one continuous route split into reusable chunks: parking lot, urban street, freeway, bridge approach, bridge span and end overlook. Add road markings, sidewalks, barriers, building silhouettes, poles and bridge truss geometry.

**AI Studio prompt:**

> Create a single connected route matching the four phases in the game specification. Build reusable environment chunks rather than one giant mesh. Start with procedural geometry and restrained materials. Make the route drivable end-to-end, with visible road edges, lane markings and collision barriers. The bridge must read as a large steel structure with towers, cross-bracing, cables and support piers. Do not add detailed buildings until the driving line and scale are correct. Keep draw calls and geometry count in mind.

**Acceptance:** route has clear visual transitions; no gaps in road collision; player can reach the bridge; no invisible walls in the intended lane; route length and cornering feel deliberate.

### Milestone 3 — Vehicle feel and camera craft

**Build:** replace the chassis proof with a custom four-wheel raycast vehicle controller. Add wheel contact, suspension spring/damper, lateral tyre grip, acceleration, braking and speed-dependent steering. Add camera smoothing, spring lag, subtle roll and optional cockpit view.

**AI Studio prompt:**

> Upgrade the prototype vehicle to a custom raycast-wheel controller using Rapier ray queries. Each wheel needs suspension rest length, spring stiffness, damping, contact normal, longitudinal drive/brake force and lateral grip force. Separate dry, damp and flooded grip coefficients. Keep the car controllable and stable rather than simulating every mechanical detail. Add low rear chase camera with damped follow, subtle lateral lag and small pitch response. Add a cockpit camera only after chase handling is reliable. Document every tuning constant and expose sensible debug values.

**Acceptance:** wheels visibly track the surface; the chassis responds to bumps; braking and cornering feel consistent; wet grip is lower than dry grip but remains controllable; camera motion can be disabled or reduced.

### Milestone 4 — Night lighting and wet road system

**Build:** dark but readable city lighting, emissive signs and tail lamps, wet road material, puddle masks and selective reflections. Add a quality ladder.

**AI Studio prompt:**

> Implement the night lighting and wet-surface art direction. Keep unlit areas dark but preserve enough road and vehicle readability to drive. Use physically based materials and per-material roughness. Add spatial wetness masks so puddles are smoother and more reflective than damp asphalt. Start with environment-map reflections and carefully placed reflection/lighting decals; only prototype screen-space or planar reflections on a few hero surfaces if performance permits. Use restrained bloom on emissive lamps and signs. Do not apply heavy post-processing to the entire frame. Add Low, Medium and High quality profiles.

**Acceptance:** road reads as wet from the chase camera; reflections align with light sources; taillights and signs bloom without washing out the image; Low profile remains readable and noticeably cheaper to render.

### Milestone 5 — Rain, clouds, fog and lightning

**Build:** camera-local rain field, storm sky layers, distance fog, occasional lightning bolt and a whole-scene illumination pulse. Later add windshield droplets and wipers.

**AI Studio prompt:**

> Create a layered storm system. Rain must have depth and move relative to the camera without filling the whole scene with opaque streaks. Use pooled wetness and animated normal/detail maps for road sheen. Build storm clouds from layered geometry or a sky dome with slow shader motion; do not attempt costly full volumetric cloud simulation. Lightning is an event system: a brief bolt, a fast global light pulse, short decay, random quiet interval and a thunder event scheduled with distance-based delay. Make the bridge silhouette readable during the flash. Add settings for rain intensity and camera droplets.

**Acceptance:** rain is visible at near and mid range; lightning affects road, buildings, bridge and vehicles together; flashes are brief and varied; visibility is not permanently obscured; reduced-effects setting works.

### Milestone 6 — Traffic, route life and audio

**Build:** lane-following traffic, a small range of vehicle types, headlights/brake lights, safe spacing, ambient city details and layered spatial audio.

**AI Studio prompt:**

> Add lightweight civilian traffic that follows authored lane paths and speed profiles. Use a small set of vehicles: compact, sedan, SUV, delivery van, bus and truck. Traffic should brake, maintain gaps and react to a slow vehicle; it does not need advanced autonomous driving. Add headlights, brake lights and side markers. Add Web Audio layers for engine RPM, wind, wet tyre noise, rain on the body and thunder. Keep audio user-initiated after a clear interaction so browser autoplay policies are respected. Separate interior and exterior mixes for cockpit mode.

**Acceptance:** traffic never spawns directly on the player; vehicles stay on lanes; brake lights respond to slowing; audio starts after user interaction; muted and volume controls work.

### Milestone 7 — Assets, cockpit and finish

**Build:** replace hero primitives with licensed `.glb` models, improve materials and wheels, add cockpit details, windshield, wipers, mirror reflections approximation, minimal HUD and cinematic transitions.

**AI Studio prompt:**

> Integrate supplied, properly licensed glTF assets without changing the route or physics contracts. Keep model origins, scale and forward axis consistent. Add a dark sports coupe with a distinctive rear light signature, readable wheel rotation and a restrained cockpit with dashboard glow. Add windshield rain droplets and animated wipers as optional effects. Keep the HUD minimal: speed, gear only if implemented, pause and settings. Do not add arcade race UI, mission markers or unnecessary menus.

**Acceptance:** hero car has consistent scale and orientation; model loading has a fallback; missing assets do not crash the game; cockpit and chase cameras both work; UI remains unobtrusive.

### Milestone 8 — Optimization, QA and release

**Build:** profiling, graphics presets, device fallback, cleanup, browser smoke testing and deployment package.

**AI Studio prompt:**

> Run a performance and reliability pass. Profile CPU frame time, GPU frame time where available, draw calls, triangles, active lights and memory. Implement pooled particles, instancing for repeated props, LOD for distant geometry, frustum culling, limited shadow casters, capped device pixel ratio and quality fallbacks. Pause or reduce simulation when the tab is hidden. Dispose listeners, geometries, materials, audio nodes and observers on exit. Add a Playwright smoke test for load, start, keyboard drive, pause and reset. Report bottlenecks and do not claim a target has been met until measured.

**Acceptance:** no fatal console errors; correct resize and tab-visibility behavior; no accumulating duplicate listeners after restart; playable Low preset; route can be completed; quality settings persist for the session.

---

## 5. Agent operating model

Use specialist roles, but do not let multiple agents edit the same files simultaneously. The integration owner is the architecture agent (or you, approving the changes).

| Agent role | Owns | Must not do |
|---|---|---|
| Architecture / Integrator | contracts, folder boundaries, GameRuntime, merge review | rewrite every subsystem during routine tasks |
| Graphics | createScene, lighting, road and weather shaders | change vehicle physics or input contracts |
| Vehicle / Physics | Rapier world, VehicleController, wheel queries | modify route art or UI |
| Environment | RouteBuilder, bridge, modular props, asset manifest | change game loop or physics timing |
| Traffic | lane graph, vehicle spawn / follow logic | alter player vehicle controller |
| Audio | AudioManager and audio assets | autoplay audio before user input |
| QA / Performance | tests, profiling notes, bug reproduction | refactor working systems without a failing test or measured reason |

### Every agent task must include

1. Exact files it may edit.
2. The public interfaces it must preserve.
3. A definition of done.
4. A request to run the relevant build/test command.
5. A report of changed files, tests run, known issues and assumptions.

**Integration rule:** one subsystem change at a time. Commit or checkpoint a working build before asking for a second subsystem. If an agent proposes replacing the renderer, framework or architecture, reject that change unless a reproducible technical issue justifies it.

---

## 6. Performance and visual-quality strategy

The current development machine is an i5 10th-generation laptop with 8 GB RAM and integrated graphics. Treat that as an important validation device, not as a promise that every high setting will run smoothly.

### Starting quality profiles

| Setting | Low | Medium | High |
|---|---|---|---|
| Render scale | 0.70-0.85 | 0.85-1.0 | up to 1.0 |
| Device pixel ratio cap | 1.0 | 1.25 | 1.5 |
| Dynamic shadows | hero lights only / reduced | selected lights | selected lights, higher map quality |
| Rain | sparse, pooled | normal | denser, still bounded |
| Reflections | decals / environment map | selective hero reflections | selective reflections with extra samples if viable |
| Traffic | fewer active vehicles | normal route density | normal density + richer distant silhouettes |
| Post effects | tone mapping only | restrained bloom | restrained bloom + optional subtle vignette |

These are starting values to measure, not guaranteed performance. Initial validation goal: make the Low preset stable and readable at 1280×720 on the target laptop. A 30 FPS floor is a practical first acceptance target; 60 FPS is a stretch goal for more capable systems. If profiling shows the target is missed, reduce render scale, shadows, active traffic and reflection work before adding more assets.

### Highest-value optimizations

- Instance repeated streetlights, lane markers, barriers and distant windows.
- Pool rain particles and reuse geometries/materials.
- Use LOD and simplified collision meshes.
- Keep most lights static or baked into textures; limit dynamic shadow casters.
- Use fog to hide distant geometry and reduce the need for dense city meshes.
- Only reflect hero surfaces; do not build a full-scene mirror every frame.
- Cap pixel ratio and expose render scale to the player.
- Reduce particle and traffic counts when the browser tab is hidden or frame time rises.

---

## 7. Controls and player experience contract

| Input | Action |
|---|---|
| W / Up | Accelerate |
| S / Down | Brake / reverse once nearly stopped |
| A / Left | Steer left |
| D / Right | Steer right |
| Space | Strong brake |
| C | Toggle chase / cockpit camera when cockpit is ready |
| R | Reset car to last safe route checkpoint |
| Esc | Pause menu |

The HUD should remain nearly invisible during normal driving. Provide a pause menu, graphics settings, audio sliders, camera shake toggle, rain intensity option and a clear reset action. Avoid a minimap, speedometer clutter, mission text and race counters in the default experience. A tiny speed display can exist in settings or as an optional accessibility aid.

---

## 8. Asset and content rules

- Prefer `.glb` models with sensible polygon counts, correct scale and clean origins.
- Use a single hero vehicle first. Add traffic variants through material and silhouette differences where appropriate.
- Build the bridge from modular truss/cable/pier components. Reuse geometry.
- Use textures at the minimum resolution that still reads at the player's camera distance.
- Keep collision meshes simpler than visual meshes.
- Maintain an `ASSET_CREDITS.md` file with creator, source, license and any attribution requirement for every imported asset.
- Do not scrape or extract proprietary GTA assets. The monograph is a design reference, not permission to reuse the source game's intellectual property.

---

## 9. Release definition

The first public release is complete when a visitor can open one URL on a desktop browser, see a short loading screen, start the experience, drive the full route, experience rain and a lightning bridge event, switch camera if supported, pause, adjust graphics/audio and restart without creating an account or supplying an API key.

### Explicitly out of scope for version 1

- A huge open world or seamless city-scale streaming.
- Multiple player cars, tuning garage or vehicle economy.
- Multiplayer, accounts, online leaderboards or persistent cloud saves.
- Police pursuit, combat, mission systems or arcade race progression.
- Full ray tracing or physically exact global illumination.
- Fully volumetric weather simulation.
- Real-world road maps or real-time traffic feeds.

After the single-route experience is genuinely polished, expand with alternate routes, extra vehicles, a free-roam mode or dynamic weather presets. Do not add these before the core drive feels good.

---

## 10. First session checklist

1. Open Google AI Studio and switch to **Build** mode.
2. Start a new web application and paste the **Milestone 0 prompt** exactly.
3. Wait for a preview and inspect the generated file tree before accepting large rewrites.
4. Confirm the app builds and starts with no console errors.
5. Sync the project to a GitHub repository or export a ZIP checkpoint before Milestone 1.
6. Run only the Milestone 1 prompt next. Do not ask the agent to implement rain, traffic, bridge detail and physics in the same pass.
7. Keep a short `DEVLOG.md`: date, milestone, changed files, tests, known bugs and next task.

### Non-negotiable review questions after every build

- Does the preview still start?
- Can the player actually drive the car?
- Did the agent change files outside its assigned subsystem?
- Did it add a runtime API key or unnecessary backend service?
- Is the new visual effect measurable and worth its frame-time cost?
- Are limitations and unfinished systems described honestly?

---

## Technical references

- Google AI Studio Build mode — full-stack web apps, React client, Node.js runtime, npm packages, GitHub sync, ZIP export and Cloud Run deployment: https://ai.google.dev/gemini-api/docs/aistudio-build-mode
- Three.js WebGLRenderer — WebGL 2 renderer documentation: https://threejs.org/docs/pages/WebGLRenderer.html
- Rapier JavaScript getting started — async initialization and JavaScript physics: https://www.rapier.rs/docs/user_guides/javascript/getting_started_js/
- Rapier compatibility package — bundler-friendly compatibility build: https://www.npmjs.com/package/@dimforge/rapier3d-compat
- Vite getting started — scaffold and Node.js compatibility: https://vite.dev/guide/

**Source of creative direction:** user-supplied *Nocturnal Asphalt & Storm Dynamics — Visual and Player Experience Monograph*, 7 pages. This roadmap converts that visual brief into a feasible browser-first implementation sequence; it does not claim the original footage's graphics quality can be duplicated immediately in Three.js.
