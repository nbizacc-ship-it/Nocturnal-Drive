import * as THREE from 'three';

export interface WetAsphaltSystem {
  material: THREE.MeshStandardMaterial;
  renderReflection: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    roadMesh: THREE.Object3D,
    skipObjects?: THREE.Object3D[],
  ) => void;
  setResolution: (width: number, height: number) => void;
  setReflectionEnabled: (enabled: boolean, strength?: number) => void;
  setWorldOffsetZ: (offsetZ: number) => void;
  update: (elapsedTime: number, rainIntensity: number) => void;
  dispose: () => void;
}

function loadAsphalt033Textures(maxAnisotropy: number) {
  const loader = new THREE.TextureLoader();
  const basePath = '/assets/textures/asphalt/Asphalt033/Asphalt033_2K-JPG_';

  const setup = (url: string, srgb: boolean): THREE.Texture => {
    const tex = loader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 106);
    tex.anisotropy = maxAnisotropy;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    map: setup(`${basePath}Color.jpg`, true),
    normalMap: setup(`${basePath}NormalGL.jpg`, false),
    roughnessMap: setup(`${basePath}Roughness.jpg`, false),
    aoMap: setup(`${basePath}AmbientOcclusion.jpg`, false),
  };
}

/**
 * Creates a physically calibrated wet-asphalt PBR material combining:
 * - Real 2K photogrammetry Asphalt033 albedo, normal, roughness & AO maps
 * - World-space FBM puddle & tire-track wear modulation (seamless across origin rebases)
 * - Animated raindrop ripple normals inside standing puddles
 * - Selective planar reflection buffer sampled at grazing angles & inside puddles with neon pop
 */
export function createWetAsphaltSystem(
  renderer: THREE.WebGLRenderer,
  initialWidth = 512,
  initialHeight = 288,
  anisotropyOverride?: number,
): WetAsphaltSystem {
  const maxAniso = anisotropyOverride ?? renderer.capabilities.getMaxAnisotropy();
  const { map, normalMap, roughnessMap, aoMap } = loadAsphalt033Textures(maxAniso);

  const renderTarget = new THREE.WebGLRenderTarget(initialWidth, initialHeight, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });

  const virtualCamera = new THREE.PerspectiveCamera();
  const reflectorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const textureMatrix = new THREE.Matrix4();
  const clipPlane = new THREE.Vector4();

  const _reflNormal = new THREE.Vector3(0, 1, 0);
  const _reflPos = new THREE.Vector3(0, 0, 0);
  const _camWorldPos = new THREE.Vector3();
  const _lookTarget = new THREE.Vector3();
  const _view = new THREE.Vector3();
  const _clipQ = new THREE.Vector4();
  const _projMat = new THREE.Matrix4();
  const _scaleBias = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0,
  );

  let reflectionEnabled = true;
  let reflectionStrength = 0.74;

  const uniforms = {
    uReflectionMap: { value: renderTarget.texture },
    uTextureMatrix: { value: textureMatrix },
    uTime: { value: 0 },
    uRainIntensity: { value: 0.75 },
    uReflectionStrength: { value: reflectionStrength },
    uWorldOffsetZ: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0x0c1016,
    map,
    normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap,
    aoMap,
    aoMapIntensity: 0.86,
    roughness: 0.82,
    metalness: 0.05,
    envMapIntensity: 0.28,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReflectionMap = uniforms.uReflectionMap;
    shader.uniforms.uTextureMatrix = uniforms.uTextureMatrix;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRainIntensity = uniforms.uRainIntensity;
    shader.uniforms.uReflectionStrength = uniforms.uReflectionStrength;
    shader.uniforms.uWorldOffsetZ = uniforms.uWorldOffsetZ;

    shader.vertexShader =
      `
      uniform mat4 uTextureMatrix;
      varying vec4 vReflCoord;
      varying vec3 vAsphaltWorldPos;
      ` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        #include <project_vertex>
        vec4 asphaltWp = modelMatrix * vec4(transformed, 1.0);
        vAsphaltWorldPos = asphaltWp.xyz;
        vReflCoord = uTextureMatrix * asphaltWp;
        `,
      );

    const wetHelpers = `
      uniform sampler2D uReflectionMap;
      uniform float uTime;
      uniform float uRainIntensity;
      uniform float uReflectionStrength;
      uniform float uWorldOffsetZ;
      varying vec4 vReflCoord;
      varying vec3 vAsphaltWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbmPuddle(vec2 p) {
        float v = 0.0;
        v += 0.55 * valueNoise(p);
        v += 0.30 * valueNoise(p * 2.17 + vec2(13.4, 7.1));
        v += 0.15 * valueNoise(p * 4.83 + vec2(3.7, 29.2));
        return v;
      }

      // Organic puddle accumulation mask: active wheel ruts stay damp while curb & shoulder troughs pool water
      float computePuddleMask(vec2 xz) {
        float n = fbmPuddle(xz * vec2(0.11, 0.065));
        float detail = valueNoise(xz * 0.45);
        float trackA = exp(-pow((abs(xz.x) - 2.1) * 1.15, 2.0));
        float trackB = exp(-pow((abs(xz.x) - 5.2) * 1.15, 2.0));
        float curbPool = smoothstep(5.4, 8.6, abs(xz.x)) * 0.16;
        float wetness = n + detail * 0.16 + curbPool - (trackA + trackB) * 0.15;
        return smoothstep(0.49, 0.72, wetness);
      }

      // Concentric expanding raindrop ripples inside puddles
      vec2 computeRainRipples(vec2 xz, float time, float intensity) {
        if (intensity <= 0.01) return vec2(0.0);
        vec2 grid = xz * 2.6;
        vec2 cell = floor(grid);
        vec2 local = fract(grid) - 0.5;
        vec2 offset = vec2(hash21(cell) - 0.5, hash21(cell + 19.3) - 0.5) * 0.45;
        float phase = fract(time * 1.35 + hash21(cell + 7.1));
        vec2 d = local - offset;
        float dist = length(d) + 0.0001;
        float ring = sin((dist - phase * 0.48) * 36.0) * exp(-dist * 7.5) * (1.0 - phase);
        float mask = smoothstep(0.45, 0.0, dist);
        return (d / dist) * ring * mask * intensity * 0.048;
      }
    `;

    shader.fragmentShader = wetHelpers + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec2 stableXz = vec2(vAsphaltWorldPos.x, vAsphaltWorldPos.z + uWorldOffsetZ);
      float wetColorMask = computePuddleMask(stableXz);
      float laneRut = exp(-pow((abs(stableXz.x) - 2.1) * 1.2, 2.0)) * 0.20;
      diffuseColor.rgb *= (1.0 - laneRut) * mix(0.84, 0.30, wetColorMask);
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      vec2 stableRoughXz = vec2(vAsphaltWorldPos.x, vAsphaltWorldPos.z + uWorldOffsetZ);
      float puddleMask = computePuddleMask(stableRoughXz);
      float dampNoise = valueNoise(stableRoughXz * 0.35);
      float dampRoughness = mix(roughnessFactor * 0.86, 0.46, 0.4 + dampNoise * 0.35);
      roughnessFactor = clamp(mix(dampRoughness, 0.075, puddleMask), 0.075, 0.90);
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      vec2 stableNormXz = vec2(vAsphaltWorldPos.x, vAsphaltWorldPos.z + uWorldOffsetZ);
      vec2 ripple = computeRainRipples(stableNormXz, uTime, uRainIntensity) * puddleMask;
      vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec3 rippleView = (viewMatrix * vec4(ripple.x, 0.0, ripple.y, 0.0)).xyz;
      normal = normalize(mix(normal, upView, puddleMask * 0.84) + rippleView);
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      `
      if (uReflectionStrength > 0.001 && vReflCoord.w > 0.0) {
        vec2 stableReflXz = vec2(vAsphaltWorldPos.x, vAsphaltWorldPos.z + uWorldOffsetZ);
        vec2 reflUv = vReflCoord.xy / max(vReflCoord.w, 0.0001);
        vec2 rippleDistort = computeRainRipples(stableReflXz, uTime, uRainIntensity);
        float microScatter = (valueNoise(stableReflXz * 4.2) - 0.5) * (1.0 - puddleMask) * 0.022;
        vec2 sampleUv = clamp(reflUv + rippleDistort * 0.44 + vec2(microScatter, microScatter * 1.8), 0.002, 0.998);
        vec3 planarRefl = texture2D(uReflectionMap, sampleUv).rgb;
        float reflLum = dot(planarRefl, vec3(0.299, 0.587, 0.114));
        planarRefl = pow(max(vec3(0.0), mix(vec3(reflLum), planarRefl, 1.38)), vec3(1.14)) * 1.12;

        vec3 viewDirW = normalize(cameraPosition - vAsphaltWorldPos);
        float fresnel = pow(1.0 - clamp(dot(viewDirW, vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 2.2);
        float reflWeight = mix(0.03 * fresnel, mix(0.30, 0.98, fresnel), puddleMask);
        gl_FragColor.rgb += planarRefl * reflWeight * uReflectionStrength;
      }
      #include <tonemapping_fragment>
      `,
    );
  };

  material.customProgramCacheKey = () => 'nocturnal-wet-asphalt-asphalt033-v3';

  return {
    material,
    renderReflection(renderer, scene, camera, roadMesh, skipObjects) {
      if (!reflectionEnabled) return;

      _camWorldPos.setFromMatrixPosition(camera.matrixWorld);
      _view.subVectors(_reflPos, _camWorldPos);

      if (_view.dot(_reflNormal) > 0) return;

      _view.reflect(_reflNormal).negate().add(_reflPos);
      virtualCamera.position.copy(_view);

      _lookTarget.set(0, 0, -1).applyQuaternion(camera.quaternion).add(_camWorldPos);
      _view.subVectors(_reflPos, _lookTarget).reflect(_reflNormal).negate().add(_reflPos);

      virtualCamera.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(_reflNormal);
      virtualCamera.lookAt(_view);
      virtualCamera.aspect = camera.aspect;
      virtualCamera.fov = camera.fov;
      virtualCamera.near = camera.near;
      virtualCamera.far = Math.min(camera.far, 175);
      virtualCamera.updateProjectionMatrix();
      virtualCamera.updateMatrixWorld();

      textureMatrix.copy(_scaleBias);
      textureMatrix.multiply(virtualCamera.projectionMatrix);
      textureMatrix.multiply(virtualCamera.matrixWorldInverse);

      reflectorPlane.set(_reflNormal, 0.01);
      reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
      clipPlane.set(
        reflectorPlane.normal.x,
        reflectorPlane.normal.y,
        reflectorPlane.normal.z,
        reflectorPlane.constant,
      );

      _projMat.copy(virtualCamera.projectionMatrix);
      _clipQ.x = (Math.sign(clipPlane.x) + _projMat.elements[8]) / _projMat.elements[0];
      _clipQ.y = (Math.sign(clipPlane.y) + _projMat.elements[9]) / _projMat.elements[5];
      _clipQ.z = -1.0;
      _clipQ.w = (1.0 + _projMat.elements[10]) / _projMat.elements[14];

      clipPlane.multiplyScalar(2.0 / clipPlane.dot(_clipQ));
      _projMat.elements[2] = clipPlane.x;
      _projMat.elements[6] = clipPlane.y;
      _projMat.elements[10] = clipPlane.z + 1.0 - 0.001;
      _projMat.elements[14] = clipPlane.w;
      virtualCamera.projectionMatrix.copy(_projMat);

      const prevVis = roadMesh.visible;
      const skipStates = skipObjects ? skipObjects.map((o) => o.visible) : [];
      if (skipObjects) {
        for (const o of skipObjects) o.visible = false;
      }
      const prevShadow = renderer.shadowMap.autoUpdate;
      const prevTarget = renderer.getRenderTarget();

      roadMesh.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      renderer.clear();
      renderer.render(scene, virtualCamera);

      roadMesh.visible = prevVis;
      if (skipObjects) {
        for (let i = 0; i < skipObjects.length; i++) {
          skipObjects[i].visible = skipStates[i];
        }
      }
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.setRenderTarget(prevTarget);
    },
    setResolution(width, height) {
      const w = Math.max(128, Math.round(width));
      const h = Math.max(72, Math.round(height));
      if (renderTarget.width !== w || renderTarget.height !== h) {
        renderTarget.setSize(w, h);
      }
    },
    setReflectionEnabled(enabled, strength = 0.74) {
      reflectionEnabled = enabled;
      reflectionStrength = enabled ? strength : 0;
      uniforms.uReflectionStrength.value = reflectionStrength;
    },
    setWorldOffsetZ(offsetZ) {
      uniforms.uWorldOffsetZ.value = offsetZ;
    },
    update(elapsedTime, rainIntensity) {
      uniforms.uTime.value = elapsedTime;
      uniforms.uRainIntensity.value = rainIntensity;
    },
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
      renderTarget.dispose();
      material.dispose();
    },
  };
}
