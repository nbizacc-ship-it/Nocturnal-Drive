import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import {
  CATEGORY_TABS,
  PREVIEW_HDRIS,
  type AssetCategory,
  type CameraPresetId,
  type PreviewAsset,
  type PreviewHdriAsset,
  type PreviewModelAsset,
  type PreviewTextureAsset,
  computeCameraPresetPose,
  getAssetsByCategory,
} from './assetCatalog';
import {
  HERO_PAINT_PRESETS,
  type AutomotivePaintPreset,
  createCalibratedSurfaceMaterial,
  createWetAsphaltMaterial,
} from '../assets/gameMaterials';
import { enhanceHeroCoupeScene, type HeroCoupeEnhancementHandle } from '../assets/heroCoupeSetup';

interface InspectedStats {
  dimensions: string;
  triangles: number;
  vertices: number;
  meshes: number;
  materials: string[];
  loadMs: number;
}

function detectSoftwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function disposeObjectResources(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = (mat as unknown as Record<string, unknown>)[key];
          if (val && (val as THREE.Texture).isTexture) {
            (val as THREE.Texture).dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export function AssetPreviewGallery() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState<AssetCategory>('game_ready');
  const categoryItems = useMemo(() => getAssetsByCategory(category), [category]);
  const [selectedId, setSelectedId] = useState<string>(categoryItems[0].id);
  const [activeHdriId, setActiveHdriId] = useState<string>(PREVIEW_HDRIS[0].id);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('three_quarter');
  const [applyMidnightFinish, setApplyMidnightFinish] = useState<boolean>(true);
  const [paintPresetId, setPaintPresetId] = useState<AutomotivePaintPreset['id']>('midnight_graphite');
  const [brakeLightsOn, setBrakeLightsOn] = useState<boolean>(false);
  const [stripDioramaProps, setStripDioramaProps] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stats, setStats] = useState<InspectedStats | null>(null);
  const heroHandleRef = useRef<HeroCoupeEnhancementHandle | null>(null);

  const activeAsset: PreviewAsset = useMemo(
    () => categoryItems.find((item) => item.id === selectedId) ?? categoryItems[0],
    [categoryItems, selectedId],
  );

  // Refs for imperative Three.js scene orchestration without tearing down WebGL canvas
  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    subjectGroup: THREE.Group;
    gridHelper: THREE.GridHelper;
    groundMesh: THREE.Mesh;
    pmrem: THREE.PMREMGenerator;
    gltfLoader: GLTFLoader;
    hdrLoader: HDRLoader;
    texLoader: THREE.TextureLoader;
    isSoftwareGl: boolean;
    envTexture: THREE.Texture | null;
    subjectCenter: { x: number; y: number; z: number };
    subjectRadius: number;
    requestRender: () => void;
    loadToken: number;
    hdriToken: number;
  } | null>(null);

  useEffect(() => {
    setSelectedId(categoryItems[0].id);
  }, [categoryItems]);

  const applyCameraPreset = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    const ctx = threeRef.current;
    if (!ctx) return;
    const pose = computeCameraPresetPose(preset, ctx.subjectCenter, ctx.subjectRadius);
    ctx.camera.position.set(...pose.position);
    ctx.controls.target.set(...pose.target);
    ctx.controls.update();
    ctx.requestRender();
  }, []);

  // Initialize Three.js Studio Scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060910);
    scene.fog = new THREE.FogExp2(0x060910, 0.008);

    const camera = new THREE.PerspectiveCamera(
      42,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.08,
      360,
    );
    camera.position.set(4.5, 2.1, 4.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 0.6;
    controls.maxDistance = 140;

    // Immediate RoomEnvironment studio IBL fallback until HDRI completes
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const fallbackEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = fallbackEnv;

    // Warm/cool nocturnal key + fill + crisp automotive rim light
    const hemiLight = new THREE.HemisphereLight(0x526b92, 0x0b0f16, 0.34);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe6cc, 0.92);
    keyLight.position.set(8, 14, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4b94ff, 1.35);
    rimLight.position.set(-8, 6, -9);
    scene.add(rimLight);

    // Ground turntable disc with calibrated Phase 2A wet Asphalt033 puddle shader
    const texLoader = new THREE.TextureLoader();
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const asphaltMat = createWetAsphaltMaterial(
      texLoader,
      {
        color: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_Color.jpg',
        normal: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_NormalGL.jpg',
        roughness: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_Roughness.jpg',
        ao: '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_AmbientOcclusion.jpg',
      },
      'Asphalt033',
      { repeat: 10, anisotropy: maxAniso, onTextureLoad: () => requestRender() },
    );

    const groundMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 64), asphaltMat);
    groundMesh.scale.setScalar(22);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.002;
    groundMesh.receiveShadow = !isSoftwareGl;
    scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(32, 32, 0x3b82f6, 0x1e293b);
    gridHelper.position.y = 0.003;
    const gridMat = gridHelper.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.25;
    scene.add(gridHelper);

    const subjectGroup = new THREE.Group();
    scene.add(subjectGroup);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    const hdrLoader = new HDRLoader();

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let renderSeq = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        renderSeq += 1;
        mount.dataset.renderSeq = String(renderSeq);
        mount.dataset.renderReady = '1';
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    threeRef.current = {
      renderer,
      scene,
      camera,
      controls,
      subjectGroup,
      gridHelper,
      groundMesh,
      pmrem,
      gltfLoader,
      hdrLoader,
      texLoader,
      isSoftwareGl,
      envTexture: fallbackEnv,
      subjectCenter: { x: 0, y: 0.7, z: 0 },
      subjectRadius: 2.5,
      requestRender,
      loadToken: 0,
      hdriToken: 0,
    };

    requestRender();

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.dispose();
      dracoLoader.dispose();
      pmrem.dispose();
      disposeObjectResources(subjectGroup);
      disposeObjectResources(groundMesh);
      fallbackEnv.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      threeRef.current = null;
    };
  }, []);

  // Toggle grid visibility
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;
    ctx.gridHelper.visible = showGrid;
    ctx.requestRender();
  }, [showGrid]);

  // Load selected HDRI environment
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;
    const hdriMeta =
      activeAsset.kind === 'hdri'
        ? activeAsset
        : PREVIEW_HDRIS.find((h) => h.id === activeHdriId) ?? PREVIEW_HDRIS[0];

    const token = ++ctx.hdriToken;
    ctx.hdrLoader.load(
      hdriMeta.url,
      (hdrTex) => {
        if (ctx.hdriToken !== token) {
          hdrTex.dispose();
          return;
        }
        const envMap = ctx.pmrem.fromEquirectangular(hdrTex).texture;
        hdrTex.dispose();
        const prev = ctx.envTexture;
        ctx.envTexture = envMap;
        ctx.scene.environment = envMap;
        ctx.scene.background = envMap;
        ctx.scene.backgroundBlurriness = activeAsset.kind === 'hdri' ? 0.0 : 0.06;
        ctx.scene.backgroundIntensity = activeAsset.kind === 'hdri' ? 0.85 : 0.26;
        if (prev) prev.dispose();
        ctx.requestRender();
      },
      undefined,
      (err) => {
        console.error('Failed to load HDRI:', hdriMeta.url, err);
      },
    );
  }, [activeHdriId, activeAsset]);

  // Load selected 3D model, PBR texture swatch, or HDRI calibration rig
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;

    const token = ++ctx.loadToken;
    const started = performance.now();
    setLoading(true);
    setLoadError(null);

    if (heroHandleRef.current) {
      heroHandleRef.current.dispose();
      heroHandleRef.current = null;
    }

    // Clear previous subject
    while (ctx.subjectGroup.children.length > 0) {
      const child = ctx.subjectGroup.children[0];
      ctx.subjectGroup.remove(child);
      disposeObjectResources(child);
    }

    if (activeAsset.kind === 'model') {
      const modelAsset: PreviewModelAsset = activeAsset;
      ctx.groundMesh.visible = true;
      ctx.gltfLoader.load(
        modelAsset.url,
        (gltf) => {
          if (ctx.loadToken !== token) {
            disposeObjectResources(gltf.scene);
            return;
          }
          const root = gltf.scene;
          const materialsSet = new Set<string>();
          let tris = 0;
          let verts = 0;
          let meshes = 0;

          const isHeroCoupe = modelAsset.id === 'hero_coupe_ready' || (applyMidnightFinish && modelAsset.id === 'car_concept');
          if (isHeroCoupe) {
            const handle = enhanceHeroCoupeScene(root, {
              paintPresetId,
              enableShadows: !ctx.isSoftwareGl,
              envMapIntensity: 1.48,
              wetClearcoatDroplets: true,
            });
            handle.setBrakeIntensity(brakeLightsOn);
            heroHandleRef.current = handle;
          }

          root.traverse((node) => {
            if (
              stripDioramaProps &&
              modelAsset.stripNodePrefixes?.some((prefix) =>
                node.name.toLowerCase().startsWith(prefix.toLowerCase()),
              )
            ) {
              node.visible = false;
              return;
            }
            if ((node as THREE.Mesh).isMesh) {
              const mesh = node as THREE.Mesh;
              if (!mesh.visible) return;
              meshes++;
              const pos = mesh.geometry.attributes.position;
              if (pos) verts += pos.count;
              if (mesh.geometry.index) tris += Math.round(mesh.geometry.index.count / 3);
              else if (pos) tris += Math.round(pos.count / 3);

              mesh.castShadow = !ctx.isSoftwareGl;
              mesh.receiveShadow = !ctx.isSoftwareGl;

              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const mat of mats) {
                if (!mat) continue;
                materialsSet.add(mat.name || mat.type);
              }
            }
          });

          if (modelAsset.previewYaw) {
            root.rotation.y = modelAsset.previewYaw;
            root.updateMatrixWorld(true);
          }

          // Ground at y = 0 and center X/Z around origin
          const rawBox = new THREE.Box3().setFromObject(root);
          const rawCenter = rawBox.getCenter(new THREE.Vector3());
          root.position.x -= rawCenter.x;
          root.position.z -= rawCenter.z;
          root.position.y -= rawBox.min.y;
          root.updateMatrixWorld(true);

          const finalBox = new THREE.Box3().setFromObject(root);
          const size = finalBox.getSize(new THREE.Vector3());
          const center = finalBox.getCenter(new THREE.Vector3());
          const sphere = finalBox.getBoundingSphere(new THREE.Sphere());

          ctx.subjectGroup.add(root);
          ctx.subjectCenter = { x: center.x, y: center.y, z: center.z };
          ctx.subjectRadius = Math.max(sphere.radius, 0.8);
          ctx.groundMesh.scale.setScalar(Math.max(22, ctx.subjectRadius * 2.4));

          setCameraPreset('three_quarter');
          const pose = computeCameraPresetPose('three_quarter', ctx.subjectCenter, ctx.subjectRadius);
          ctx.camera.position.set(...pose.position);
          ctx.controls.target.set(...pose.target);
          ctx.controls.update();

          setStats({
            dimensions: `${size.x.toFixed(2)}m × ${size.y.toFixed(2)}m × ${size.z.toFixed(2)}m`,
            triangles: tris,
            vertices: verts,
            meshes,
            materials: Array.from(materialsSet).slice(0, 8),
            loadMs: Math.round(performance.now() - started),
          });
          setLoading(false);
          if (canvasMountRef.current) canvasMountRef.current.dataset.renderReady = '0';
          ctx.requestRender();
        },
        undefined,
        (err) => {
          if (ctx.loadToken !== token) return;
          setLoadError(`Failed to load ${modelAsset.url}: ${String(err)}`);
          setLoading(false);
        },
      );
      return;
    }

    if (activeAsset.kind === 'texture') {
      const texAsset: PreviewTextureAsset = activeAsset;
      ctx.groundMesh.visible = true;
      ctx.groundMesh.scale.setScalar(22);
      const maxAniso = ctx.isSoftwareGl ? 1 : Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
      const isAsphalt =
        texAsset.id === 'Asphalt033' || texAsset.id === 'Road012A' || texAsset.id === 'road_damaged';
      const mat = isAsphalt
        ? createWetAsphaltMaterial(
            ctx.texLoader,
            texAsset.maps,
            texAsset.id as 'Asphalt033' | 'Road012A' | 'road_damaged',
            { repeat: 2, anisotropy: maxAniso, onTextureLoad: () => ctx.requestRender() },
          )
        : createCalibratedSurfaceMaterial(ctx.texLoader, texAsset.id, texAsset.maps, {
            repeat: 2,
            anisotropy: maxAniso,
            onTextureLoad: () => ctx.requestRender(),
          });

      const sphereGeo = new THREE.SphereGeometry(0.95, 48, 48);
      if (sphereGeo.attributes.uv) sphereGeo.setAttribute('uv2', sphereGeo.attributes.uv);
      const sphereMesh = new THREE.Mesh(sphereGeo, mat);
      sphereMesh.position.set(-1.35, 1.05, 0);

      const isWallMaterial = /facade|brick|concrete|metal/i.test(texAsset.id) && !/paving/i.test(texAsset.id);
      const slabGeo = isWallMaterial ? new THREE.BoxGeometry(2.4, 2.4, 0.18) : new THREE.BoxGeometry(2.4, 0.16, 2.4);
      if (slabGeo.attributes.uv) slabGeo.setAttribute('uv2', slabGeo.attributes.uv);
      const slabMesh = new THREE.Mesh(slabGeo, mat);
      slabMesh.position.set(1.35, isWallMaterial ? 1.2 : 0.08, 0);

      ctx.subjectGroup.add(sphereMesh, slabMesh);
      ctx.subjectCenter = { x: 0, y: isWallMaterial ? 1.15 : 0.75, z: 0 };
      ctx.subjectRadius = 2.6;
      setCameraPreset('three_quarter');
      const pose = computeCameraPresetPose('three_quarter', ctx.subjectCenter, ctx.subjectRadius);
      ctx.camera.position.set(...pose.position);
      ctx.controls.target.set(...pose.target);
      ctx.controls.update();

      setStats({
        dimensions: isWallMaterial ? 'PBR Shader Ball + 2.4m Vertical Facade Wall' : 'PBR Shader Ball + 2.4m Road/Paver Slab',
        triangles: 4620,
        vertices: 2450,
        meshes: 2,
        materials: Object.keys(texAsset.maps),
        loadMs: Math.round(performance.now() - started),
      });
      setLoading(false);
      if (canvasMountRef.current) canvasMountRef.current.dataset.renderReady = '0';
      ctx.requestRender();
      return;
    }

    // HDRI calibration spheres
    const hdriAsset: PreviewHdriAsset = activeAsset;
    ctx.groundMesh.visible = false;
    const chrome = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 48, 48),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.03 }),
    );
    chrome.position.set(-1.8, 1.0, 0);

    const clearcoatPaint = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 48, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0x151c28,
        metalness: 0.7,
        roughness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      }),
    );
    clearcoatPaint.position.set(0, 1.0, 0);

    const matteRef = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 48, 48),
      new THREE.MeshStandardMaterial({ color: 0x9aa3b2, metalness: 0.0, roughness: 0.85 }),
    );
    matteRef.position.set(1.8, 1.0, 0);

    ctx.subjectGroup.add(chrome, clearcoatPaint, matteRef);
    ctx.subjectCenter = { x: 0, y: 1.0, z: 0 };
    ctx.subjectRadius = 2.6;
    setCameraPreset('three_quarter');
    const pose = computeCameraPresetPose('three_quarter', ctx.subjectCenter, ctx.subjectRadius);
    ctx.camera.position.set(...pose.position);
    ctx.controls.target.set(...pose.target);
    ctx.controls.update();

    setStats({
      dimensions: `${hdriAsset.resolution} Equirectangular PMREM`,
      triangles: 0,
      vertices: 0,
      meshes: 3,
      materials: ['Chrome (r=0.03)', 'Midnight Clearcoat', 'Matte Grey (r=0.85)'],
      loadMs: Math.round(performance.now() - started),
    });
    setLoading(false);
    ctx.requestRender();
  }, [activeAsset, applyMidnightFinish, stripDioramaProps]);

  // Apply interactive hero paint preset & brake intensity without reloading the GLB
  useEffect(() => {
    const handle = heroHandleRef.current;
    const ctx = threeRef.current;
    if (!handle || !ctx) return;
    handle.setPaintPreset(paintPresetId);
    handle.setBrakeIntensity(brakeLightsOn);
    ctx.requestRender();
  }, [paintPresetId, brakeLightsOn]);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#070b12] text-[#e6edf5]"
      data-testid="asset-preview-gallery"
      data-asset-id={activeAsset.id}
    >
      {/* Dedicated Three.js canvas container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top-Left Asset Telemetry Badge (No backdrop-blur over WebGL) */}
      <header className="fixed top-4 left-4 z-20 max-w-md bg-[#0a0f18]/92 border border-[#1e293b] rounded-lg px-4 py-3 shadow-lg">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#60a5fa] font-semibold">
              NOCTURNAL ASPHALT • ASSET VALIDATION
            </p>
            <h1 className="font-display text-xl font-bold tracking-wide text-[#f8fafc] leading-tight">
              {activeAsset.name}
            </h1>
          </div>
          <a
            href="/"
            className="px-2.5 py-1.5 text-xs font-medium bg-[#141d2b] hover:bg-[#1e293b] border border-[#2b3a50] rounded text-[#cbd5e1] whitespace-nowrap"
          >
            Back to Game
          </a>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono-tabular text-[#94a3b8]">
          <span>
            Creator: <strong className="text-[#e2e8f0] font-normal">{activeAsset.creator}</strong>
          </span>
          <span>
            License: <strong className="text-[#34d399] font-normal">{activeAsset.license}</strong>
          </span>
          {stats && (
            <>
              <span>
                Bounds: <strong className="text-[#e2e8f0] font-normal">{stats.dimensions}</strong>
              </span>
              <span>
                Tris / Meshes:{' '}
                <strong className="text-[#e2e8f0] font-normal">
                  {stats.triangles.toLocaleString()} / {stats.meshes}
                </strong>
              </span>
            </>
          )}
        </div>

        {stats && stats.materials.length > 0 && (
          <p className="mt-1.5 text-[11px] text-[#7c8ea6] truncate">
            Materials: {stats.materials.join(', ')}
          </p>
        )}

        <p className="mt-1 text-[11px] text-[#94a3b8] leading-snug">{activeAsset.notes}</p>

        {loading && (
          <p className="mt-1.5 text-[11px] text-[#60a5fa]" data-testid="asset-loading">
            Loading asset into Three.js studio...
          </p>
        )}
        {loadError && (
          <p className="mt-1.5 text-[11px] text-[#f87171]" role="alert">
            {loadError}
          </p>
        )}
      </header>

      {/* Collapsible Bottom Control Dock */}
      <section
        aria-label="Asset Inspector Controls"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] flex flex-col items-center"
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1.5 px-3 py-1 bg-[#0a0f18]/92 hover:bg-[#131b29] border border-[#243247] rounded text-[11px] font-medium text-[#cbd5e1] cursor-pointer"
        >
          {dockCollapsed ? '▴ Show Inspector Controls' : '▾ Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="w-full bg-[#0a0f18]/94 border border-[#1e293b] rounded-lg p-3 shadow-2xl space-y-2.5">
            {/* Category Tabs */}
            <nav aria-label="Asset Categories" className="flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((tab) => {
                const active = tab.id === category;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#c51d35] text-white'
                        : 'bg-[#121a27] hover:bg-[#1b2738] text-[#94a3b8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* Selectors & Camera Presets Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-[#1a2434]">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="asset-select" className="text-[11px] text-[#94a3b8]">
                  Asset
                </label>
                <select
                  id="asset-select"
                  value={activeAsset.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="bg-[#111827] border border-[#2b3a50] rounded px-2.5 py-1.5 text-xs text-[#f1f5f9] max-w-[260px]"
                >
                  {categoryItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>

                {activeAsset.kind !== 'hdri' && (
                  <>
                    <label htmlFor="hdri-select" className="text-[11px] text-[#94a3b8] ml-1">
                      IBL
                    </label>
                    <select
                      id="hdri-select"
                      value={activeHdriId}
                      onChange={(e) => setActiveHdriId(e.target.value)}
                      className="bg-[#111827] border border-[#2b3a50] rounded px-2 py-1.5 text-xs text-[#f1f5f9]"
                    >
                      {PREVIEW_HDRIS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              {/* Camera Angles */}
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['three_quarter', '3/4 Hero'],
                    ['front', 'Front'],
                    ['rear', 'Rear'],
                    ['side', 'Side'],
                    ['top', 'Top'],
                  ] as Array<[CameraPresetId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyCameraPreset(id)}
                    aria-pressed={cameraPreset === id}
                    className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      cameraPreset === id
                        ? 'bg-[#2563eb] text-white'
                        : 'bg-[#121a27] hover:bg-[#1c283a] text-[#cbd5e1]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Technical Art Inspection Toggles */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#cbd5e1] pt-1 border-t border-[#1a2434]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGrid}
                  onChange={(e) => setShowGrid(e.target.checked)}
                />
                1m Scale Grid
              </label>

              {(activeAsset.id === 'hero_coupe_ready' || activeAsset.id === 'car_concept') && (
                <>
                  {activeAsset.id === 'car_concept' && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyMidnightFinish}
                        onChange={(e) => setApplyMidnightFinish(e.target.checked)}
                      />
                      Midnight Metallic Clearcoat
                    </label>
                  )}

                  <label htmlFor="paint-preset-select" className="text-[11px] text-[#94a3b8]">
                    Paint
                  </label>
                  <select
                    id="paint-preset-select"
                    value={paintPresetId}
                    onChange={(e) => setPaintPresetId(e.target.value as AutomotivePaintPreset['id'])}
                    className="bg-[#111827] border border-[#2b3a50] rounded px-2 py-0.5 text-[11px] text-[#f1f5f9]"
                  >
                    {Object.values(HERO_PAINT_PRESETS).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={brakeLightsOn}
                      onChange={(e) => setBrakeLightsOn(e.target.checked)}
                    />
                    Brake Boost
                  </label>
                </>
              )}

              {activeAsset.id === 'car_scene_toivo' && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripDioramaProps}
                    onChange={(e) => setStripDioramaProps(e.target.checked)}
                  />
                  Strip Background Diorama Props
                </label>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
