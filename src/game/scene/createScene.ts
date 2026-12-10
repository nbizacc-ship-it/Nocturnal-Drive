import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { QUALITY_PROFILES, type QualityPreset } from '../config';

import {
  readInitialHardwareCapabilities,
  type HardwareCapabilities,
} from './hardwareCapabilities';

export interface SceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  moonLight: THREE.DirectionalLight;
  isSoftwareGl: boolean;
  hardwareCapabilities: HardwareCapabilities;
  getRenderResolutionPx: () => { width: number; height: number };
  applyNightEnvironment: (envMap: THREE.Texture) => void;
  applyQuality: (preset: QualityPreset) => void;
  updateMoonAnchor: (x: number, z: number) => void;
  renderFrame: () => void;
  dispose: () => void;
}

function buildNocturnalEnvScene(): { envScene: THREE.Scene; dispose: () => void } {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#04070e');

  const disposables: Array<{ dispose: () => void }> = [];

  // Storm zenith-to-horizon vertical gradient dome for glass & clearcoat reflections
  const domeGeo = new THREE.SphereGeometry(40, 20, 14);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float y = clamp(vPos.y, 0.0, 1.0);
        vec3 zenith = vec3(0.035, 0.06, 0.11);
        vec3 midCloud = vec3(0.09, 0.12, 0.18);
        vec3 horizonGlow = vec3(0.28, 0.21, 0.14);
        vec3 col = mix(horizonGlow, midCloud, smoothstep(0.0, 0.26, y));
        col = mix(col, zenith, smoothstep(0.22, 0.85, y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposables.push(domeGeo, domeMat);

  // Colored commercial neon + streetlamp strips for crisp clearcoat & glass reflections
  const stripGeo = new THREE.PlaneGeometry(1.6, 26);
  const mats = [
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }), // Sodium amber
    new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide }), // Cobalt blue
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }), // Emerald neon
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }), // Crimson neon
    new THREE.MeshBasicMaterial({ color: 0x7ba4d9, side: THREE.DoubleSide }), // Cold cloud break
  ];
  disposables.push(stripGeo, ...mats);

  const strips = [
    { pos: [-11, 13, 0], rotX: Math.PI / 2, rotZ: 0, mat: mats[0] },
    { pos: [11, 13, 0], rotX: Math.PI / 2, rotZ: 0, mat: mats[0] },
    { pos: [0, 18, -5], rotX: Math.PI / 2, rotZ: 0, mat: mats[4] },
    { pos: [-16, 5, -2], rotX: 0, rotZ: Math.PI / 2, mat: mats[2] },
    { pos: [16, 5, -2], rotX: 0, rotZ: Math.PI / 2, mat: mats[1] },
    { pos: [-15, 4, 10], rotX: 0, rotZ: Math.PI / 2, mat: mats[3] },
  ];

  for (const s of strips) {
    const m = new THREE.Mesh(stripGeo, s.mat);
    m.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m.rotation.set(s.rotX, 0, s.rotZ);
    envScene.add(m);
  }

  return {
    envScene,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createScene(
  container: HTMLElement,
  initialQuality: QualityPreset,
  onContextLost?: () => void,
): SceneContext {
  const isSoftwareGl = detectSoftwareWebGL();
  let currentQuality: QualityPreset = initialQuality;

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color('#070b12');
  scene.background = fogColor;
  const fog = new THREE.FogExp2(fogColor, QUALITY_PROFILES[initialQuality].fogDensity);
  scene.fog = fog;

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);

  const camera = new THREE.PerspectiveCamera(60, width / height, 0.15, isSoftwareGl ? 175 : 620);
  camera.position.set(0, 2.2, 18);

  const renderer = new THREE.WebGLRenderer({
    canvas: undefined,
    antialias: !isSoftwareGl,
    preserveDrawingBuffer: isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-testid', 'game-canvas');

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Multi-hue nocturnal storm environment reflections for automotive clearcoat
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const { envScene, dispose: disposeEnvScene } = buildNocturnalEnvScene();
  const envTarget = pmremGenerator.fromScene(envScene, 0.04);
  scene.environment = envTarget.texture;
  disposeEnvScene();
  pmremGenerator.dispose();

  // Nocturnal atmospheric lighting rig (moody storm sky + subtle warm city rim)
  scene.environmentIntensity = isSoftwareGl ? 0.36 : 0.34;
  const hemiLight = new THREE.HemisphereLight(0x45618c, 0x05080f, 0.24);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x6e94cc, 0.42);
  moonLight.position.set(-28, 46, 22);
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.025;
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 140;
  const d = 42;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  scene.add(moonLight);
  scene.add(moonLight.target);

  // Subtle warm bruised-city rim light for sculpted haunch & concrete edge highlights
  const rimLight = new THREE.DirectionalLight(0xc88246, 0.26);
  rimLight.position.set(22, 14, -30);
  scene.add(rimLight);

  // Selective HDR Post-Processing Composer (high threshold = only LEDs/bulbs/neon bloom)
  const composerTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  const composer = new EffectComposer(renderer, composerTarget);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.44, 0.94);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  let useComposer = false;
  let fallbackEnvDisposed = false;

  const updateSize = () => {
    const profile = QUALITY_PROFILES[currentQuality];
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const baseRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    const effectiveScale = isSoftwareGl ? Math.min(profile.renderScale, 0.5) : profile.renderScale;
    const pr = baseRatio * effectiveScale;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w * 0.5, h * 0.5);
    if (useComposer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  const maxTexSize = renderer.capabilities.maxTextureSize || 2048;

  const applyQuality = (preset: QualityPreset) => {
    currentQuality = preset;
    const profile = QUALITY_PROFILES[preset];
    fog.density = profile.fogDensity;

    const enableShadows = !isSoftwareGl && profile.shadowsEnabled;
    renderer.shadowMap.enabled = enableShadows;
    moonLight.castShadow = enableShadows;
    const safeShadowSize = Math.min(profile.shadowMapSize, maxTexSize, 4096);
    if (
      moonLight.shadow.mapSize.width !== safeShadowSize ||
      moonLight.shadow.mapSize.height !== safeShadowSize
    ) {
      moonLight.shadow.mapSize.set(safeShadowSize, safeShadowSize);
      if (moonLight.shadow.map) {
        moonLight.shadow.map.dispose();
        moonLight.shadow.map = null;
      }
    }

    useComposer = !isSoftwareGl && profile.bloomEnabled;
    bloomPass.strength = profile.bloomStrength;
    updateSize();
  };

  applyQuality(initialQuality);

  const hardwareCapabilities = readInitialHardwareCapabilities(renderer, isSoftwareGl);

  const observer = new ResizeObserver(updateSize);
  observer.observe(container);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  return {
    scene,
    camera,
    renderer,
    moonLight,
    isSoftwareGl,
    hardwareCapabilities,
    getRenderResolutionPx() {
      return {
        width: renderer.domElement.width,
        height: renderer.domElement.height,
      };
    },
    applyNightEnvironment(envMap: THREE.Texture) {
      scene.environment = envMap;
      scene.environmentIntensity = isSoftwareGl ? 0.36 : 0.34;
      if (!fallbackEnvDisposed) {
        envTarget.dispose();
        fallbackEnvDisposed = true;
      }
    },
    applyQuality,
    updateMoonAnchor(x: number, z: number) {
      moonLight.position.set(x - 28, 46, z + 22);
      moonLight.target.position.set(x, 0, z - 10);
      moonLight.target.updateMatrixWorld();
    },
    renderFrame() {
      if (useComposer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    dispose() {
      observer.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      composer.dispose();
      composerTarget.dispose();
      if (!fallbackEnvDisposed) {
        envTarget.dispose();
        fallbackEnvDisposed = true;
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
