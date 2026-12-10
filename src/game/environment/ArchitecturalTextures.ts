import * as THREE from 'three';

export interface PbrSurfaceMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface ArchitecturalTextureSet {
  brick: PbrSurfaceMaps;
  concrete: PbrSurfaceMaps;
  sidewalk: PbrSurfaceMaps;
  interiorBacks: THREE.CanvasTexture[];
  storefrontInteriors: THREE.CanvasTexture[];
  signs: THREE.CanvasTexture[];
  haloSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2d(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Converts a height buffer [0..1] into a tangent-space normal map CanvasTexture (linear).
 */
function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);

      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function createBrickPbr(maxAniso: number): PbrSurfaceMaps {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);

  // Mortar base
  aCtx.fillStyle = '#191b20';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(220, 220, 220)';
  rCtx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const bh = size / rows;
  const bw = size / cols;
  const mortar = 2;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const h = hash2d(c, r, 11);
      const bx = c * bw + offset + mortar * 0.5;
      const by = r * bh + mortar * 0.5;
      const w = bw - mortar;
      const hgt = bh - mortar;

      // Dark weathered urban brick palette (charcoal brown-red & soot)
      const red = Math.round(34 + h * 18);
      const green = Math.round(24 + h * 12);
      const blue = Math.round(25 + h * 11);
      aCtx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      aCtx.fillRect(bx, by, w, hgt);

      // Damp vertical rainwater streak darkening
      const streak = hash2d(Math.floor((bx + 8) / 32), 3, 21);
      if (streak > 0.55) {
        aCtx.fillStyle = 'rgba(8, 10, 14, 0.25)';
        aCtx.fillRect(bx, by, w, hgt);
      }

      const roughVal = Math.round((streak > 0.55 ? 115 : 175) + h * 35);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(bx, by, w, hgt);

      // Populate heightfield for brick relief normal map
      const x0 = Math.max(0, Math.floor(bx));
      const x1 = Math.min(size - 1, Math.floor(bx + w));
      const y0 = Math.max(0, Math.floor(by));
      const y1 = Math.min(size - 1, Math.floor(by + hgt));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const grain = (hash2d(px, py, 5) - 0.5) * 0.14;
          height[py * size + px] = 0.72 + grain;
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = buildNormalFromHeight(height, size, 2.4, 3, 3, maxAniso);

  return { map, normalMap, roughnessMap };
}

function createConcretePbr(maxAniso: number): PbrSurfaceMaps {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);

  aCtx.fillStyle = '#202630';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(168, 168, 168)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle formwork slabs & vertical damp rain streaks
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const seamX = px % 128 < 2 ? 0.3 : 1.0;
      const seamY = py % 64 < 2 ? 0.3 : 1.0;
      const n = hash2d(px, py, 9) * 0.15;
      const streak = Math.sin(px * 0.09 + hash2d(Math.floor(px / 16), 0, 4) * 6.0) * 0.5 + 0.5;
      const damp = streak > 0.65 ? 0.72 : 1.0;
      height[py * size + px] = (0.75 + n) * seamX * seamY;

      if (seamX < 1 || seamY < 1) {
        aCtx.fillStyle = '#11151c';
        aCtx.fillRect(px, py, 1, 1);
      } else if (damp < 1 || n > 0.11) {
        const v = Math.round((30 + n * 40) * damp);
        aCtx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
        aCtx.fillRect(px, py, 1, 1);
        const rv = Math.round(damp < 1 ? 105 : 178);
        rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rCtx.fillRect(px, py, 1, 1);
      }
    }
  }

  // Formwork tie holes
  aCtx.fillStyle = '#0d1118';
  for (let y = 32; y < size; y += 64) {
    for (let x = 32; x < size; x += 64) {
      aCtx.beginPath();
      aCtx.arc(x, y, 2.2, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = buildNormalFromHeight(height, size, 1.8, 2, 2, maxAniso);

  return { map, normalMap, roughnessMap };
}

function createSidewalkPbr(maxAniso: number): PbrSurfaceMaps {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);
  aCtx.fillStyle = '#1b212c';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(112, 112, 112)';
  rCtx.fillRect(0, 0, size, size);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const joint = px % 64 < 2 || py % 64 < 2;
      const dampPool = Math.sin(px * 0.04) * Math.cos(py * 0.045) > 0.25;
      const grit = hash2d(px, py, 19);
      height[py * size + px] = joint ? 0.25 : 0.78 + grit * 0.14;

      if (joint) {
        aCtx.fillStyle = '#0c1016';
        aCtx.fillRect(px, py, 1, 1);
        rCtx.fillStyle = 'rgb(190, 190, 190)';
        rCtx.fillRect(px, py, 1, 1);
      } else if (grit > 0.65) {
        const v = Math.round((dampPool ? 18 : 26) + grit * 10);
        aCtx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 7})`;
        aCtx.fillRect(px, py, 1, 1);
        const rv = dampPool ? 42 : 128;
        rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rCtx.fillRect(px, py, 1, 1);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 220);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 220);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = buildNormalFromHeight(height, size, 2.0, 2, 220, maxAniso);

  return { map, normalMap, roughnessMap };
}

/**
 * Generates realistic recessed room interior backing textures with blinds, curtains,
 * and muted ceiling/lamp falloff rather than uniform bright orange rectangles.
 */
function createInteriorBackingTexture(variant: 'warm' | 'cool' | 'dim' | 'dark'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'dark') {
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, 128, 128);
  } else {
    const grad = ctx.createRadialGradient(64, 34, 4, 64, 52, 74);
    if (variant === 'warm') {
      grad.addColorStop(0, '#c88d48');
      grad.addColorStop(0.45, '#593b1d');
      grad.addColorStop(1, '#100d0b');
    } else if (variant === 'cool') {
      grad.addColorStop(0, '#7ba4ce');
      grad.addColorStop(0.48, '#283d54');
      grad.addColorStop(1, '#090e16');
    } else {
      grad.addColorStop(0, '#3a4658');
      grad.addColorStop(0.55, '#171e29');
      grad.addColorStop(1, '#070a0f');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Venetian blind slats & drape silhouettes
    ctx.fillStyle = 'rgba(6, 8, 12, 0.72)';
    for (let y = 0; y < 56; y += 6) {
      ctx.fillRect(0, y, 128, 2.5);
    }
    // Side curtain silhouettes
    ctx.fillStyle = 'rgba(5, 7, 11, 0.85)';
    ctx.fillRect(0, 0, 20, 128);
    ctx.fillRect(108, 0, 20, 128);
    // Furniture / monitor silhouette along sill
    ctx.fillRect(36, 94, 56, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStorefrontInterior(theme: 'auto' | 'diner' | 'market'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  if (theme === 'diner') {
    bg.addColorStop(0, '#1f1610');
    bg.addColorStop(0.5, '#332214');
    bg.addColorStop(1, '#0d0907');
  } else if (theme === 'market') {
    bg.addColorStop(0, '#0f1c1a');
    bg.addColorStop(0.5, '#172d28');
    bg.addColorStop(1, '#070d0c');
  } else {
    bg.addColorStop(0, '#101826');
    bg.addColorStop(0.5, '#1a283d');
    bg.addColorStop(1, '#080c12');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);

  // Recessed interior ceiling fixtures & shelf racks
  for (let bay = 0; bay < 4; bay++) {
    const bx = bay * 128;
    ctx.fillStyle =
      theme === 'diner'
        ? 'rgba(255, 198, 120, 0.72)'
        : theme === 'market'
          ? 'rgba(190, 248, 225, 0.65)'
          : 'rgba(185, 222, 255, 0.7)';
    ctx.fillRect(bx + 20, 14, 88, 5);

    // Interior back-wall shelves & product silhouettes
    ctx.fillStyle = 'rgba(7, 9, 13, 0.78)';
    ctx.fillRect(bx + 14, 70, 100, 6);
    ctx.fillRect(bx + 14, 102, 100, 7);
    ctx.fillRect(bx + 8, 134, 112, 58);

    // Subtle colored product/bottle blocks on shelves
    for (let item = 0; item < 6; item++) {
      const h = hash2d(bay, item, 71);
      ctx.fillStyle =
        theme === 'diner'
          ? `rgba(215, ${Math.round(115 + h * 75)}, 60, 0.55)`
          : `rgba(${Math.round(90 + h * 110)}, 140, 195, 0.45)`;
      ctx.fillRect(bx + 20 + item * 15, 56 + (item % 2) * 32, 9, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 108);

  ctx.fillStyle = textHex;
  ctx.font = 'bold 50px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 52);

  ctx.fillStyle = borderHex;
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHaloSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 226, 182, 0.68)');
  grad.addColorStop(0.28, 'rgba(248, 178, 98, 0.28)');
  grad.addColorStop(0.65, 'rgba(220, 132, 62, 0.06)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArchitecturalTextures(maxAniso: number): ArchitecturalTextureSet {
  const brick = createBrickPbr(maxAniso);
  const concrete = createConcretePbr(maxAniso);
  const sidewalk = createSidewalkPbr(maxAniso);

  const interiorBacks = [
    createInteriorBackingTexture('warm'),
    createInteriorBackingTexture('cool'),
    createInteriorBackingTexture('dim'),
    createInteriorBackingTexture('dark'),
  ];

  const storefrontInteriors = [
    createStorefrontInterior('auto'),
    createStorefrontInterior('diner'),
    createStorefrontInterior('market'),
  ];

  const signs = [
    createSignTexture('THOR TOYS', 'MIDNIGHT IMPORTS · 24H', '#1d090c', '#e2963b', '#f1f5f9'),
    createSignTexture('GREENBACK', 'CURRENCY & EXCHANGE', '#061b10', '#22c55e', '#dcfce7'),
    createSignTexture('PACIFIC AUTO', 'PERFORMANCE · TIRES', '#081326', '#38bdf8', '#f1f5f9'),
    createSignTexture('HARBOR GRILL', 'LATE NIGHT DINER', '#201106', '#f59e0b', '#fef3c7'),
    createSignTexture('NOCTURNE', '24H MART & ESPRESSO', '#160b21', '#f43f5e', '#f8fafc'),
  ];

  const haloSprite = createHaloSpriteTexture();

  return {
    brick,
    concrete,
    sidewalk,
    interiorBacks,
    storefrontInteriors,
    signs,
    haloSprite,
    dispose() {
      for (const s of [brick, concrete, sidewalk]) {
        s.map.dispose();
        s.normalMap.dispose();
        s.roughnessMap.dispose();
      }
      for (const ib of interiorBacks) ib.dispose();
      for (const sf of storefrontInteriors) sf.dispose();
      for (const sg of signs) sg.dispose();
      haloSprite.dispose();
    },
  };
}
