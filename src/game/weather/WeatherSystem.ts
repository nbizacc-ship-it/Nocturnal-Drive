import * as THREE from 'three';

export interface WeatherSystem {
  update: (
    cameraPos: THREE.Vector3,
    carPos: THREE.Vector3,
    carQuat: THREE.Quaternion,
    carSpeedMs: number,
    rainIntensity: number,
    maxRainDrops: number,
    dt: number,
    driftFactor?: number,
  ) => void;
  rebase: (deltaZ: number) => void;
  getLightningFlash: () => number;
  dispose: () => void;
}

const MAX_RAIN_DROPS = 1150;
const SPRAY_POOL_SIZE = 72;

const _vPos = new THREE.Vector3();
const _vOff = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function createSprayTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(204, 224, 248, 0.52)');
  grad.addColorStop(0.5, 'rgba(136, 172, 214, 0.22)');
  grad.addColorStop(1, 'rgba(90, 115, 150, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the nocturnal storm atmosphere:
 * - Procedural GLSL storm anvil cloud sky dome with dramatic backlit warm amber horizon bleed
 * - Multi-depth camera-relative rain streaks (pooled LineSegments)
 * - Rear-tire wet spray mist amplified by drift/hydroplane slip (pooled InstancedMesh)
 * - Event-driven branching lightning bolt + whole-scene illumination flash
 */
export function createWeatherSystem(
  scene: THREE.Scene,
  isSoftwareGl = false,
): WeatherSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Storm Cloud Sky Dome (sized safely inside camera.far for both hardware & software GL)
  const skyUniforms = {
    uTime: { value: 0 },
    uFlash: { value: 0 },
  };
  const skyGeo = new THREE.SphereGeometry(isSoftwareGl ? 148 : 390, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlash;
      varying vec3 vLocalDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vLocalDir);
        float elev = clamp(d.y, 0.0, 1.0);

        // High storm anvil deck + lower faster-drifting rain-heavy cloud banks
        vec2 highUv = d.xz / (elev + 0.14) * 0.78 + vec2(uTime * 0.011, uTime * 0.006);
        vec2 lowUv = d.xz / (elev + 0.08) * 1.32 - vec2(uTime * 0.028, uTime * 0.014);

        float upperDeck = fbm(highUv * 1.4);
        float upperDetail = fbm(highUv * 3.2 - vec2(uTime * 0.016, 0.0));
        float upperCloud = smoothstep(0.24, 0.74, upperDeck * 0.65 + upperDetail * 0.35);

        float lowerBank = fbm(lowUv * 1.2 + vec2(4.2, 9.1));
        float lowerCloud = smoothstep(0.40, 0.82, lowerBank);

        vec3 skyVoid = vec3(0.010, 0.016, 0.036);
        vec3 highStorm = vec3(0.072, 0.105, 0.175);
        vec3 darkRainBank = vec3(0.015, 0.022, 0.042);

        // Subtle moonlight silver rim along upper storm ridges facing forward & overhead
        vec3 moonDir = normalize(vec3(-0.32, 0.42, -0.84));
        float moonScatter = pow(max(dot(d, moonDir), 0.0), 5.0) * (1.0 - lowerCloud * 0.58);
        vec3 moonSilver = vec3(0.14, 0.21, 0.36) * moonScatter;

        // Backlit brooding amber-copper & deep cobalt city glow low on the (-Z) horizon
        float horizonBand = exp(-elev * 4.2);
        float aheadMask = smoothstep(-0.25, 0.85, -d.z);
        float backlitGap = (1.0 - lowerCloud * 0.68) * exp(-abs(elev - 0.065) * 14.0);
        vec3 bruisedAmber = vec3(0.46, 0.22, 0.09) * (horizonBand * 0.62 + backlitGap * 0.72) * (0.3 + 0.7 * aheadMask);
        vec3 cityCool = vec3(0.065, 0.135, 0.26) * horizonBand * (0.65 + 0.35 * (1.0 - aheadMask));

        vec3 col = mix(skyVoid, highStorm, upperCloud * 0.94);
        col += moonSilver;
        col += (bruisedAmber + cityCool) * (0.5 + 0.7 * (1.0 - upperCloud * 0.50));
        col = mix(col, darkRainBank, lowerCloud * 0.68);

        // Lightning flash illuminates cloud undersides & thinner storm cavities from within
        float flashMask = (0.52 + 0.88 * (1.0 - lowerCloud)) * (0.52 + 0.48 * upperCloud);
        col += vec3(0.72, 0.85, 1.0) * flashMask * uFlash;

        // Smooth horizon blend into #070b12 only below skyline edge
        float fogFade = smoothstep(0.0, 0.025, elev);
        col = mix(vec3(0.027, 0.043, 0.071), col, fogFade);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -9;
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Pooled Multi-Depth Rain Streaks
  const rainPositions = new Float32Array(MAX_RAIN_DROPS * 2 * 3);
  const rainSpeeds = new Float32Array(MAX_RAIN_DROPS);
  const rainAnchor = new THREE.Vector3();

  for (let i = 0; i < MAX_RAIN_DROPS; i++) {
    const x = (Math.random() - 0.5) * 34;
    const y = Math.random() * 16;
    const z = (Math.random() - 0.5) * 38;
    const idx = i * 6;
    rainPositions[idx] = x;
    rainPositions[idx + 1] = y;
    rainPositions[idx + 2] = z;
    rainPositions[idx + 3] = x - 0.08;
    rainPositions[idx + 4] = y - 0.72;
    rainPositions[idx + 5] = z;
    rainSpeeds[i] = 18 + Math.random() * 10;
  }

  const rainGeo = new THREE.BufferGeometry();
  const rainAttr = new THREE.BufferAttribute(rainPositions, 3);
  rainAttr.setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute('position', rainAttr);
  rainGeo.setDrawRange(0, MAX_RAIN_DROPS * 2);

  const rainMat = new THREE.LineBasicMaterial({
    color: 0x9ec0ea,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);
  disposables.push(rainGeo, rainMat);

  // 3. Pooled Rear-Tire Water Spray Mist
  const sprayTex = createSprayTexture();
  const sprayGeo = new THREE.PlaneGeometry(0.9, 0.9);
  const sprayMat = new THREE.MeshBasicMaterial({
    map: sprayTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_POOL_SIZE);
  sprayInst.frustumCulled = false;
  group.add(sprayInst);
  disposables.push(sprayTex, sprayGeo, sprayMat);

  // Subtle road-level atmospheric storm mist wisps drifting ahead of headlights
  const MIST_COUNT = 12;
  const mistGeo = new THREE.PlaneGeometry(7.5, 2.6);
  const mistMat = new THREE.MeshBasicMaterial({
    map: sprayTex,
    color: 0x6f8ab0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const mistInst = new THREE.InstancedMesh(mistGeo, mistMat, MIST_COUNT);
  mistInst.frustumCulled = false;
  group.add(mistInst);
  disposables.push(mistGeo, mistMat);

  const sprayState = Array.from({ length: SPRAY_POOL_SIZE }, () => ({
    active: false,
    life: 0,
    maxLife: 0.45,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 0.4,
  }));
  let sprayCursor = 0;
  let sprayCooldown = 0;

  // Initialize hidden spray matrices
  for (let i = 0; i < SPRAY_POOL_SIZE; i++) {
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    sprayInst.setMatrixAt(i, _dummy.matrix);
  }
  sprayInst.instanceMatrix.needsUpdate = true;

  // 4. Event-Driven Branching Lightning + Whole-Scene Flash Rig
  const lightningLight = new THREE.DirectionalLight(0xc2dcff, 0);
  lightningLight.position.set(18, 65, -80);
  const lightningFillLight = new THREE.HemisphereLight(0xbfd8ff, 0x1e2c44, 0);
  group.add(lightningLight, lightningFillLight);

  const boltPositions = new Float32Array(28 * 2 * 3);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPositions, 3));
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xe8f3ff,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const boltMesh = new THREE.LineSegments(boltGeo, boltMat);
  boltMesh.frustumCulled = false;
  group.add(boltMesh);
  disposables.push(boltGeo, boltMat);

  let nextLightningIn = 4.5;
  let flashIntensity = 0;
  let elapsed = 0;

  function spawnLightningBolt(centerX: number, centerZ: number) {
    const startX = centerX + (Math.random() - 0.5) * 90;
    const startZ = centerZ - 140 - Math.random() * 80;
    let curX = startX;
    let curY = 125;
    let curZ = startZ;

    let seg = 0;
    for (let i = 0; i < 16 && seg < 27; i++) {
      const nextX = curX + (Math.random() - 0.5) * 14;
      const nextY = curY - 7.5;
      const nextZ = curZ + (Math.random() - 0.5) * 6;
      const idx = seg * 6;
      boltPositions[idx] = curX;
      boltPositions[idx + 1] = curY;
      boltPositions[idx + 2] = curZ;
      boltPositions[idx + 3] = nextX;
      boltPositions[idx + 4] = nextY;
      boltPositions[idx + 5] = nextZ;
      seg++;

      // Branch fork
      if (i % 4 === 2 && seg < 27) {
        const bIdx = seg * 6;
        boltPositions[bIdx] = nextX;
        boltPositions[bIdx + 1] = nextY;
        boltPositions[bIdx + 2] = nextZ;
        boltPositions[bIdx + 3] = nextX + (Math.random() > 0.5 ? 12 : -12);
        boltPositions[bIdx + 4] = nextY - 12;
        boltPositions[bIdx + 5] = nextZ + (Math.random() - 0.5) * 8;
        seg++;
      }

      curX = nextX;
      curY = nextY;
      curZ = nextZ;
    }

    boltGeo.setDrawRange(0, seg * 2);
    boltGeo.attributes.position.needsUpdate = true;
    flashIntensity = 1.0;
    lightningLight.position.set(startX * 0.4, 75, centerZ - 40);
  }

  scene.add(group);

  return {
    update(cameraPos, carPos, carQuat, carSpeedMs, rainIntensity, maxRainDrops, dt, driftFactor = 0) {
      elapsed += dt;
      skyUniforms.uTime.value = elapsed;
      skyDome.position.set(cameraPos.x, 0, cameraPos.z);

      // Update lightning schedule & fast decay
      nextLightningIn -= dt;
      if (nextLightningIn <= 0 && rainIntensity > 0.15) {
        spawnLightningBolt(carPos.x, carPos.z);
        nextLightningIn = 6.5 + Math.random() * 8.5;
      }

      if (flashIntensity > 0.001) {
        flashIntensity *= Math.exp(-9.5 * dt);
        if (flashIntensity < 0.005) flashIntensity = 0;
      }
      skyUniforms.uFlash.value = flashIntensity;
      lightningLight.intensity = flashIntensity * 5.2;
      lightningFillLight.intensity = flashIntensity * 1.55;
      boltMat.opacity = Math.min(1, flashIntensity * 1.45);

      // Update pooled camera-relative rain streaks
      const activeDrops = Math.min(
        MAX_RAIN_DROPS,
        Math.round(maxRainDrops * THREE.MathUtils.clamp(rainIntensity, 0, 1)),
      );
      rainLines.visible = activeDrops > 0;

      if (activeDrops > 0) {
        rainAnchor.set(cameraPos.x, cameraPos.y, cameraPos.z - 12);
        rainLines.position.copy(rainAnchor);
        rainMat.opacity = 0.18 + 0.20 * rainIntensity;

        const windX = -1.6;
        for (let i = 0; i < activeDrops; i++) {
          const idx = i * 6;
          const speed = rainSpeeds[i];
          let x = rainPositions[idx] + windX * dt;
          let y = rainPositions[idx + 1] - speed * dt;
          let z = rainPositions[idx + 2];

          if (y < -2) {
            y = 14 + Math.random() * 2;
            x = (Math.random() - 0.5) * 34;
            z = (Math.random() - 0.5) * 38;
          }

          rainPositions[idx] = x;
          rainPositions[idx + 1] = y;
          rainPositions[idx + 2] = z;
          rainPositions[idx + 3] = x - windX * 0.032;
          rainPositions[idx + 4] = y - speed * 0.035;
          rainPositions[idx + 5] = z;
        }
        rainGeo.setDrawRange(0, activeDrops * 2);
        rainAttr.needsUpdate = true;
      }

      // Emit and update rear-tire water spray mist (boosted during drift/oversteer)
      sprayCooldown -= dt;
      const effectiveSprayTrigger = rainIntensity > 0.08 && (carSpeedMs > 5.0 || driftFactor > 0.25);
      if (effectiveSprayTrigger && sprayCooldown <= 0) {
        sprayCooldown = driftFactor > 0.25 ? 0.022 : 0.042;
        for (const side of [-0.94, 0.94]) {
          const slot = sprayState[sprayCursor];
          sprayCursor = (sprayCursor + 1) % SPRAY_POOL_SIZE;
          _vOff.set(side, 0.22, 1.72).applyQuaternion(carQuat);
          _vPos.copy(carPos).add(_vOff);
          slot.active = true;
          slot.life = 0;
          slot.maxLife = 0.36 + Math.random() * 0.22 + driftFactor * 0.16;
          slot.x = _vPos.x;
          slot.y = Math.max(0.18, _vPos.y);
          slot.z = _vPos.z;
          slot.vx = (Math.random() - 0.5) * (1.6 + driftFactor * 1.4) + side * (0.65 + driftFactor * 0.5);
          slot.vy = 1.25 + Math.min(2.4, carSpeedMs * 0.065) + driftFactor * 0.9;
          slot.vz = (Math.random() - 0.5) * 1.4;
          slot.scale = 0.48 + Math.min(0.95, carSpeedMs * 0.025) + driftFactor * 0.45;
        }
      }

      for (let i = 0; i < SPRAY_POOL_SIZE; i++) {
        const s = sprayState[i];
        if (!s.active) continue;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          sprayInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vy -= 2.4 * dt;

        const t = s.life / s.maxLife;
        const size = s.scale * (0.65 + t * 1.45) * (1 - t * 0.62);
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.quaternion.copy(scene.quaternion);
        _dummy.lookAt(cameraPos);
        _dummy.scale.set(size, size, size);
        _dummy.updateMatrix();
        sprayInst.setMatrixAt(i, _dummy.matrix);
      }
      sprayInst.instanceMatrix.needsUpdate = true;

      // Drift subtle low-lying storm mist cards along the wet corridor ahead
      mistMat.opacity = 0.08 + 0.09 * rainIntensity;
      for (let i = 0; i < MIST_COUNT; i++) {
        const phase = ((elapsed * 0.45 + i * 1.73) % 12) / 12;
        const mz = carPos.z - 12 - i * 11.5;
        const mx = Math.sin(i * 2.7 + elapsed * 0.35) * 6.2;
        const ms = 0.9 + Math.sin(phase * Math.PI) * 0.55;
        _dummy.position.set(mx, 0.85, mz);
        _dummy.lookAt(cameraPos.x, 0.85, cameraPos.z);
        _dummy.scale.set(ms, 0.85, 1);
        _dummy.updateMatrix();
        mistInst.setMatrixAt(i, _dummy.matrix);
      }
      mistInst.instanceMatrix.needsUpdate = true;
    },
    rebase(deltaZ: number) {
      for (let i = 0; i < SPRAY_POOL_SIZE; i++) {
        if (sprayState[i].active) {
          sprayState[i].z += deltaZ;
        }
      }
      if (flashIntensity > 0.001) {
        for (let i = 0; i < 28 * 2; i++) {
          boltPositions[i * 3 + 2] += deltaZ;
        }
        boltGeo.attributes.position.needsUpdate = true;
        lightningLight.position.z += deltaZ;
      }
    },
    getLightningFlash() {
      return flashIntensity;
    },
    dispose() {
      scene.remove(group);
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
