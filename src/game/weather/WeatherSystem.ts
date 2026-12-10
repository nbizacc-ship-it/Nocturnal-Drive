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

const MAX_RAIN_DROPS = 900;
const SPRAY_POOL_SIZE = 56;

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
  grad.addColorStop(0, 'rgba(185, 210, 238, 0.5)');
  grad.addColorStop(0.5, 'rgba(130, 160, 195, 0.2)');
  grad.addColorStop(1, 'rgba(90, 115, 150, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Midnight storm atmosphere:
 * - Single sculpted midnight storm cloud dome sized inside camera.far
 * - Multi-depth rain streaks + heavy rear-tire spray mist plumes (boosted on drift)
 * - Event-driven branching lightning bolt + whole-scene flash + thunder trigger
 */
export function createWeatherSystem(
  scene: THREE.Scene,
  isSoftwareGl = false,
  onLightningStrike?: (intensity: number) => void,
): WeatherSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Sculpted Midnight Storm Cloud Sky Dome (kept safely inside camera.far)
  const skyUniforms = {
    uTime: { value: 0 },
    uFlash: { value: 0 },
  };
  const skyGeo = new THREE.SphereGeometry(isSoftwareGl ? 148 : 390, 28, 16);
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

        vec2 highUv = d.xz / (elev + 0.18) * 0.72 + vec2(uTime * 0.011, uTime * 0.006);
        vec2 lowUv = d.xz / (elev + 0.10) * 1.15 - vec2(uTime * 0.026, uTime * 0.012);

        float upperDeck = fbm(highUv * 1.35);
        float upperDetail = fbm(highUv * 3.1 - vec2(uTime * 0.016, 0.0));
        float upperCloud = smoothstep(0.32, 0.78, upperDeck * 0.65 + upperDetail * 0.35);

        float lowerBank = fbm(lowUv * 1.15 + vec2(4.2, 9.1));
        float lowerCloud = smoothstep(0.42, 0.82, lowerBank);

        // Calibrated midnight storm luminance (~11:30 PM)
        vec3 skyVoid = vec3(0.010, 0.016, 0.036);
        vec3 highStorm = vec3(0.072, 0.105, 0.175);
        vec3 darkRainBank = vec3(0.016, 0.022, 0.042);

        vec3 moonDir = normalize(vec3(-0.45, 0.62, 0.32));
        float moonScatter = pow(max(dot(d, moonDir), 0.0), 7.0) * (1.0 - lowerCloud * 0.65);
        vec3 moonSilver = vec3(0.14, 0.21, 0.36) * moonScatter;

        float horizonBand = exp(-elev * 3.2);
        float cityAzimuth = smoothstep(0.0, 0.9, 0.5 + 0.5 * sin(d.x * 2.2 - 0.5));
        vec3 bruisedAmber = vec3(0.46, 0.22, 0.09) * horizonBand * (0.4 + 0.6 * cityAzimuth);
        vec3 cityCool = vec3(0.065, 0.135, 0.26) * horizonBand * (1.0 - cityAzimuth * 0.45);

        vec3 col = mix(skyVoid, highStorm, upperCloud * 0.90);
        col += moonSilver;
        col += (bruisedAmber + cityCool) * (0.35 + 0.75 * (1.0 - upperCloud * 0.55));
        col = mix(col, darkRainBank, lowerCloud * 0.68);

        float flashMask = (0.45 + 0.85 * (1.0 - lowerCloud)) * (0.5 + 0.5 * upperCloud);
        col += vec3(0.58, 0.76, 1.0) * flashMask * uFlash;

        float fogFade = smoothstep(0.0, 0.06, elev);
        col = mix(vec3(0.024, 0.038, 0.066), col, fogFade);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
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
    opacity: 0.28,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);
  disposables.push(rainGeo, rainMat);

  // 3. Pooled Rear-Tire Water Spray Mist
  const sprayTex = createSprayTexture();
  const sprayGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const sprayMat = new THREE.MeshBasicMaterial({
    map: sprayTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_POOL_SIZE);
  sprayInst.frustumCulled = false;
  group.add(sprayInst);
  disposables.push(sprayTex, sprayGeo, sprayMat);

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

  function spawnLightningBolt(centerX: number, centerZ: number, rainIntensity: number) {
    const startX = centerX + (Math.random() - 0.5) * 90;
    const startZ = centerZ - (isSoftwareGl ? 95 : 145) - Math.random() * 40;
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
    onLightningStrike?.(rainIntensity);
  }

  scene.add(group);

  return {
    update(cameraPos, carPos, carQuat, carSpeedMs, rainIntensity, maxRainDrops, dt, driftFactor = 0) {
      elapsed += dt;
      skyUniforms.uTime.value = elapsed;
      skyDome.position.set(cameraPos.x, 0, cameraPos.z);

      nextLightningIn -= dt;
      if (nextLightningIn <= 0 && rainIntensity > 0.15) {
        spawnLightningBolt(carPos.x, carPos.z, rainIntensity);
        nextLightningIn = 6.5 + Math.random() * 8.5;
      }

      if (flashIntensity > 0.001) {
        flashIntensity *= Math.exp(-9.5 * dt);
        if (flashIntensity < 0.005) flashIntensity = 0;
      }
      skyUniforms.uFlash.value = flashIntensity;
      lightningLight.intensity = flashIntensity * 4.8;
      lightningFillLight.intensity = flashIntensity * 1.45;
      boltMat.opacity = Math.min(1, flashIntensity * 1.45);

      const activeDrops = Math.min(
        MAX_RAIN_DROPS,
        Math.round(maxRainDrops * THREE.MathUtils.clamp(rainIntensity, 0, 1)),
      );
      rainLines.visible = activeDrops > 0;

      if (activeDrops > 0) {
        rainAnchor.set(cameraPos.x, cameraPos.y, cameraPos.z - 12);
        rainLines.position.copy(rainAnchor);
        rainMat.opacity = 0.16 + 0.18 * rainIntensity;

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

      sprayCooldown -= dt;
      if (rainIntensity > 0.08 && (carSpeedMs > 4.5 || driftFactor > 0.2) && sprayCooldown <= 0) {
        sprayCooldown = driftFactor > 0.3 ? 0.032 : 0.045;
        for (const side of [-0.92, 0.92]) {
          const slot = sprayState[sprayCursor];
          sprayCursor = (sprayCursor + 1) % SPRAY_POOL_SIZE;
          _vOff.set(side, 0.2, 1.72).applyQuaternion(carQuat);
          _vPos.copy(carPos).add(_vOff);
          slot.active = true;
          slot.life = 0;
          slot.maxLife = 0.36 + Math.random() * 0.22;
          slot.x = _vPos.x;
          slot.y = Math.max(0.18, _vPos.y);
          slot.z = _vPos.z;
          slot.vx = (Math.random() - 0.5) * 1.4 + side * (0.6 + driftFactor * 1.2);
          slot.vy = 1.3 + Math.min(2.4, carSpeedMs * 0.065) + driftFactor * 0.9;
          slot.vz = (Math.random() - 0.5) * 1.2;
          slot.scale = 0.52 + Math.min(1.05, carSpeedMs * 0.025) + driftFactor * 0.45;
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
    rebase(deltaZ) {
      for (const s of sprayState) {
        if (s.active) s.z += deltaZ;
      }
      for (let i = 0; i < 28 * 2; i++) {
        boltPositions[i * 3 + 2] += deltaZ;
      }
      boltGeo.attributes.position.needsUpdate = true;
      lightningLight.position.z += deltaZ;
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
