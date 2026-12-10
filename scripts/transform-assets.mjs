import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Document, NodeIO } from '@gltf-transform/core';
import {
  ALL_EXTENSIONS,
  KHRMaterialsClearcoat,
  KHRMaterialsEmissiveStrength,
  KHRMaterialsIOR,
  KHRMaterialsVariants,
} from '@gltf-transform/extensions';
import {
  cloneDocument,
  dedup,
  flatten,
  getBounds,
  join,
  normals,
  prune,
  quantize,
  simplify,
  simplifyPrimitive,
  weld,
  weldPrimitive,
} from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';

await MeshoptSimplifier.ready;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const OUT_ROOT = 'public/game-assets';

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function countTris(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      if (idx) tris += idx.getCount() / 3;
      else {
        const pos = prim.getAttribute('POSITION');
        if (pos) tris += pos.getCount() / 3;
      }
    }
  }
  return Math.round(tris);
}

function countNodesWithMeshes(doc) {
  return doc.getRoot().listNodes().filter((n) => Boolean(n.getMesh())).length;
}

function groundAndCenter(doc, { centerX = true, centerZ = true, groundY = true } = {}) {
  const scene = doc.getRoot().getDefaultScene();
  const bounds = getBounds(scene);
  const dx = centerX ? -(bounds.min[0] + bounds.max[0]) * 0.5 : 0;
  const dy = groundY ? -bounds.min[1] : 0;
  const dz = centerZ ? -(bounds.min[2] + bounds.max[2]) * 0.5 : 0;

  const wrapper = doc.createNode('AssetRoot');
  wrapper.setTranslation([dx, dy, dz]);
  for (const child of scene.listChildren()) {
    wrapper.addChild(child);
  }
  scene.addChild(wrapper);
  return wrapper;
}

function compressDocumentTextures(doc, maxDim = 1024, jpegQuality = 80) {
  const root = doc.getRoot();
  // Collect textures used as alpha-bearing baseColor maps so we preserve PNG alpha
  const alphaTexSet = new Set();
  for (const mat of root.listMaterials()) {
    if (mat.getAlphaMode() !== 'OPAQUE' && mat.getBaseColorTexture()) {
      alphaTexSet.add(mat.getBaseColorTexture());
    }
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'na-tex-'));
  try {
    let idx = 0;
    for (const tex of root.listTextures()) {
      const bytes = tex.getImage();
      if (!bytes || bytes.byteLength < 110 * 1024) continue;
      const mime = tex.getMimeType();
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      const inFile = path.join(tmpDir, `in_${idx}.${ext}`);
      const keepPng = mime === 'image/png' && alphaTexSet.has(tex);
      const outFile = path.join(tmpDir, `out_${idx}.${keepPng ? 'png' : 'jpg'}`);
      idx += 1;
      fs.writeFileSync(inFile, bytes);
      const args = keepPng
        ? [inFile, '-strip', '-resize', `${maxDim}x${maxDim}>`, outFile]
        : [
            inFile,
            '-strip',
            '-resize',
            `${maxDim}x${maxDim}>`,
            '-sampling-factor',
            '4:2:0',
            '-quality',
            String(jpegQuality),
            outFile,
          ];
      execFileSync('convert', args);
      const outBytes = fs.readFileSync(outFile);
      if (outBytes.byteLength < bytes.byteLength * 0.92) {
        tex.setImage(outBytes);
        tex.setMimeType(keepPng ? 'image/png' : 'image/jpeg');
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function writeGlb(doc, outPath, label, sourceTris, { texMaxDim = 1024, texQuality = 80 } = {}) {
  ensureDir(outPath);
  await doc.transform(prune(), dedup(), quantize());
  compressDocumentTextures(doc, texMaxDim, texQuality);
  const glbBytes = await io.writeBinary(doc);
  fs.writeFileSync(outPath, glbBytes);
  const finalTris = countTris(doc);
  const b = getBounds(doc.getRoot().getDefaultScene());
  const size = b.max.map((v, i) => +(v - b.min[i]).toFixed(2));
  const mb = (glbBytes.byteLength / 1024 / 1024).toFixed(2);
  const info = {
    label,
    outPath,
    sourceTris,
    finalTris,
    drawNodes: countNodesWithMeshes(doc),
    sizeMB: Number(mb),
    dimensions: size,
    minY: +b.min[1].toFixed(4),
  };
  console.log(
    `[OK] ${label}: ${sourceTris.toLocaleString()} -> ${finalTris.toLocaleString()} tris | ${info.drawNodes} mesh nodes | ${mb} MB | ${size.join('x')}m (minY=${info.minY})`,
  );
  return info;
}

/**
 * 1. HERO COUPE: Khronos CarConcept -> public/game-assets/vehicles/hero_coupe.glb
 *    - Bakes Torched Graphite variant as primary material set
 *    - Removes Khronos License Plate logo texture -> dark anodized metallic plate
 *    - Straightens pre-steered front wheels (-30deg Z) and separates BrakePad from Wheel spin
 *    - Rotates 180deg Y so front faces -Z (matching VehicleController forward)
 *    - Grounds tires flush at y = 0 and centers X/Z
 *    - Calibrates layered metallic clearcoat paint, emissive lights, tinted glass, brake calipers
 *    - Selectively decimates ultra-dense rims/calipers/underside/engine while preserving smooth body curves
 */
async function buildHeroCoupe() {
  const srcPath = 'public/assets/vehicles/hero/car_concept/CarConcept.glb';
  const doc = await io.read(srcPath);
  const sourceTris = countTris(doc);
  const root = doc.getRoot();

  // 1a. Bake Torched Graphite material variant into active primitive material slots
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const mv = prim.getExtension('KHR_materials_variants');
      if (mv) {
        for (const mapping of mv.listMappings()) {
          const isGraphite = mapping.listVariants().some((v) => v.getName() === 'Torched Graphite');
          if (isGraphite && mapping.getMaterial()) {
            prim.setMaterial(mapping.getMaterial());
          }
        }
        prim.setExtension('KHR_materials_variants', null);
      }
    }
  }
  const variantsExt = root.listExtensionsUsed().find((e) => e instanceof KHRMaterialsVariants);
  if (variantsExt) variantsExt.dispose();

  // 1b. Calibrate PBR automotive materials (clearcoat, emissive, clean license plate)
  const clearcoatExt = doc.createExtension(KHRMaterialsClearcoat);
  const iorExt = doc.createExtension(KHRMaterialsIOR);
  const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);

  for (const mat of root.listMaterials()) {
    const name = mat.getName();
    if (name === 'License') {
      // Remove Khronos logo texture per trademark guidance -> clean dark anodized metallic plate
      mat.setBaseColorTexture(null);
      mat.setBaseColorFactor([0.05, 0.06, 0.08, 1.0]);
      mat.setMetallicFactor(0.65);
      mat.setRoughnessFactor(0.32);
    } else if (name.startsWith('Paint 1')) {
      // Layered metallic-dielectric basecoat + glossy clearcoat (NOT blind metalness=1.0)
      mat.setBaseColorFactor([0.075, 0.105, 0.165, 1.0]);
      mat.setMetallicFactor(0.56);
      mat.setRoughnessFactor(0.28);
      mat.setExtension('KHR_materials_clearcoat', clearcoatExt.createClearcoat().setClearcoatFactor(1.0).setClearcoatRoughnessFactor(0.055));
      mat.setExtension('KHR_materials_ior', iorExt.createIOR().setIOR(1.52));
    } else if (name.startsWith('Paint 2')) {
      mat.setBaseColorFactor([0.032, 0.038, 0.052, 1.0]);
      mat.setMetallicFactor(0.45);
      mat.setRoughnessFactor(0.33);
      mat.setExtension('KHR_materials_clearcoat', clearcoatExt.createClearcoat().setClearcoatFactor(0.88).setClearcoatRoughnessFactor(0.085));
    } else if (name === 'Glass') {
      mat.setBaseColorFactor([0.05, 0.08, 0.12, 0.78]);
      mat.setMetallicFactor(0.06);
      mat.setRoughnessFactor(0.05);
      mat.setAlphaMode('BLEND');
      mat.setExtension('KHR_materials_clearcoat', clearcoatExt.createClearcoat().setClearcoatFactor(1.0).setClearcoatRoughnessFactor(0.03));
      mat.setExtension('KHR_materials_ior', iorExt.createIOR().setIOR(1.54));
    } else if (name === 'Headlight') {
      mat.setBaseColorFactor([0.85, 0.94, 1.0, 1.0]);
      mat.setEmissiveFactor([0.85, 0.94, 1.0]);
      mat.setExtension('KHR_materials_emissive_strength', emissiveExt.createEmissiveStrength().setEmissiveStrength(3.2));
    } else if (name === 'Brakelight') {
      mat.setBaseColorFactor([0.35, 0.02, 0.04, 1.0]);
      mat.setEmissiveFactor([0.96, 0.06, 0.10]);
      mat.setExtension('KHR_materials_emissive_strength', emissiveExt.createEmissiveStrength().setEmissiveStrength(3.4));
    } else if (name === 'Signallight') {
      mat.setBaseColorFactor([0.35, 0.18, 0.02, 1.0]);
      mat.setEmissiveFactor([0.95, 0.48, 0.04]);
      mat.setExtension('KHR_materials_emissive_strength', emissiveExt.createEmissiveStrength().setEmissiveStrength(1.8));
    } else if (name === 'Brake') {
      mat.setBaseColorFactor([0.65, 0.04, 0.06, 1.0]);
      mat.setMetallicFactor(0.45);
      mat.setRoughnessFactor(0.3);
    } else if (name === 'Rim2') {
      mat.setBaseColorFactor([0.78, 0.82, 0.88, 1.0]);
      mat.setMetallicFactor(0.92);
      mat.setRoughnessFactor(0.18);
    } else if (name === 'Tiretread') {
      mat.setMetallicFactor(0.02);
      mat.setRoughnessFactor(0.84);
    } else if (name === 'Tireside') {
      mat.setBaseColorTexture(null);
      mat.setBaseColorFactor([0.022, 0.024, 0.028, 1.0]);
      mat.setMetallicFactor(0.02);
      mat.setRoughnessFactor(0.78);
    }
  }

  // 1c. Straighten front wheel steering angle (-30deg Z in Blender Z-up space) while keeping spin
  for (const wName of ['WheelFrontL', 'WheelFrontR']) {
    const wNode = root.listNodes().find((n) => n.getName() === wName);
    if (!wNode) continue;
    const r = wNode.getRotation();
    const q = new THREE.Quaternion(r[0], r[1], r[2], r[3]);
    const e = new THREE.Euler().setFromQuaternion(q, 'ZYX');
    // Zero steer (e.z) while keeping spin (e.x) so brake pad aligns with disc
    const straightQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.x, 0, 0, 'ZYX'));
    wNode.setRotation([straightQ.x, straightQ.y, straightQ.z, straightQ.w]);
  }

  // 1d. Selective mesh simplification (heavy on unseen engine/underside/rims/calipers, light on exterior skin)
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const nName = node.getName() || '';
    let ratio = 0.62;
    let error = 0.0012;

    if (/Rim/i.test(nName)) {
      ratio = 0.20; // 12,176 -> ~2,400 tris per rim
      error = 0.004;
    } else if (/BrakePad/i.test(nName)) {
      ratio = 0.20; // 3,150 -> ~630 tris per caliper
      error = 0.005;
    } else if (/Engine|Underside|InteriorCage|InteriorSeatsFrame/i.test(nName)) {
      ratio = 0.28;
      error = 0.006;
    } else if (/Interior/i.test(nName)) {
      ratio = 0.38;
      error = 0.003;
    } else if (/License|Headlight|Taillight|Turnsignal|Windshield|Window|Tireside|Tiretread/i.test(nName)) {
      ratio = 0.90;
      error = 0.0005;
    } else if (/Body/i.test(nName)) {
      ratio = 0.56;
      error = 0.0018;
    }

    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const triCount = idx ? idx.getCount() / 3 : (prim.getAttribute('POSITION')?.getCount() || 0) / 3;
      if (triCount < 180) continue;
      weldPrimitive(prim, { tolerance: 0.0001 });
      if (prim.getIndices()) {
        simplifyPrimitive(prim, {
          simplifier: MeshoptSimplifier,
          ratio,
          error,
          lockBorder: false,
        });
      }
    }
  }

  // 1e. Rotate 180deg around Y so front (+Z in CarConcept) faces -Z (game forward axis)
  const scene = root.getDefaultScene();
  const rotNode = doc.createNode('HeroCoupeAligned');
  rotNode.setRotation([0, 1, 0, 0]);
  for (const child of scene.listChildren()) {
    rotNode.addChild(child);
  }
  scene.addChild(rotNode);

  groundAndCenter(doc, { centerX: true, centerZ: true, groundY: true });

  return writeGlb(doc, `${OUT_ROOT}/vehicles/hero_coupe.glb`, 'hero_coupe', sourceTris);
}

/**
 * 2. SECONDARY COUPE: swastyy car_scene_toivo -> public/game-assets/vehicles/secondary_coupe.glb
 *    - Strips diorama clutter (lantern_wall, chest, shadowplane, spare wheel_004/005)
 *    - Scales from cm (~329) to realistic compact coupe meters (~3.78m long)
 *    - Rotates so front (-X) faces -Z, grounds at y = 0, centers X/Z
 */
async function buildSecondaryCoupe() {
  const srcPath = 'public/assets/vehicles/hero/car_scene_toivo/scene.gltf';
  const doc = await io.read(srcPath);
  const sourceTris = countTris(doc);
  const root = doc.getRoot();

  for (const n of root.listNodes()) {
    if (/lantern_wall|chest|shadow|wheel_004|wheel_005/i.test(n.getName())) {
      n.dispose();
    }
  }

  const clearcoatExt = doc.createExtension(KHRMaterialsClearcoat);
  const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
  for (const mat of root.listMaterials()) {
    const n = mat.getName();
    if (n === 'body') {
      mat.setBaseColorFactor([0.10, 0.14, 0.21, 1.0]);
      mat.setMetallicFactor(0.55);
      mat.setRoughnessFactor(0.28);
      mat.setExtension('KHR_materials_clearcoat', clearcoatExt.createClearcoat().setClearcoatFactor(1.0).setClearcoatRoughnessFactor(0.06));
    } else if (n === 'lights') {
      mat.setEmissiveFactor([1.0, 0.88, 0.72]);
      mat.setExtension('KHR_materials_emissive_strength', emissiveExt.createEmissiveStrength().setEmissiveStrength(2.6));
    } else if (n === 'glass') {
      mat.setBaseColorFactor([0.06, 0.09, 0.13, 0.75]);
      mat.setRoughnessFactor(0.06);
      mat.setAlphaMode('BLEND');
    }
  }

  // Rotate -90deg around Y: (-1,0,0) -> (0,0,-1) => q = (0, -sin(45), 0, cos(45))
  const scene = root.getDefaultScene();
  const norm = doc.createNode('SecondaryCoupeNorm');
  const s45 = Math.SQRT1_2;
  norm.setRotation([0, -s45, 0, s45]);
  norm.setScale([0.0115, 0.0115, 0.0115]);
  for (const c of scene.listChildren()) norm.addChild(c);
  scene.addChild(norm);

  await doc.transform(
    flatten(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.65, error: 0.002 }),
  );
  groundAndCenter(doc, { centerX: true, centerZ: true, groundY: true });

  return writeGlb(doc, `${OUT_ROOT}/vehicles/secondary_coupe.glb`, 'secondary_coupe', sourceTris);
}

/**
 * Helper: clone specific named nodes from a modular kit doc and place them at world offsets,
 * then join/simplify/ground into a clean low-draw-call modular architectural bay .glb.
 */
async function buildModularBay(srcPath, outPath, label, placements, { ratio = 0.55, error = 0.003 } = {}) {
  const srcDoc = await io.read(srcPath);
  const sourceTris = countTris(srcDoc);
  const doc = await cloneDocument(srcDoc);
  const root = doc.getRoot();
  const scene = root.getDefaultScene();

  // Map original nodes by name before clearing scene children
  const nodeByName = new Map();
  for (const n of root.listNodes()) {
    if (n.getName()) nodeByName.set(n.getName(), n);
  }

  // Detach all current scene children
  for (const c of [...scene.listChildren()]) {
    scene.removeChild(c);
  }

  const bayGroup = doc.createNode(label);
  scene.addChild(bayGroup);

  for (const p of placements) {
    const srcNode = nodeByName.get(p.name);
    if (!srcNode) {
      throw new Error(`[${label}] Missing modular node "${p.name}" in ${srcPath}`);
    }
    const inst = doc.createNode(`${p.name}_${p.pos.join('_')}`);
    inst.setMesh(srcNode.getMesh());
    inst.setTranslation(p.pos);
    if (p.rot) inst.setRotation(p.rot);
    if (p.scale) inst.setScale(p.scale);
    bayGroup.addChild(inst);
  }

  // Prune all unused kit pieces & textures first
  await doc.transform(prune(), dedup(), flatten(), weld());
  await doc.transform(
    simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: true }),
    join({ keepNamed: false }),
  );

  // Calibrate dark recessed window glass in architectural bays so nighttime facade windows reflect sky/lights cleanly
  for (const mat of root.listMaterials()) {
    if (/glass/i.test(mat.getName())) {
      mat.setBaseColorFactor([0.05, 0.09, 0.14, 1.0]);
      mat.setRoughnessFactor(0.08);
      mat.setMetallicFactor(0.15);
    }
  }

  groundAndCenter(doc, { centerX: true, centerZ: true, groundY: true });
  return writeGlb(doc, outPath, label, sourceTris);
}

async function buildArchitectureBays() {
  const aptSrc = 'public/assets/architecture/buildings/modular_urban_apartments_facade/modular_urban_apartments_facade_1k.gltf';
  const facSrc = 'public/assets/architecture/buildings/modular_factory_facade/modular_factory_facade_1k.gltf';
  const results = [];

  // A. 3-Bay (9m wide) x 3-Story Urban Storefront + Apartment Facade
  // Local piece X spans [-3, 0], so dx = 0, 3, 6 places 3 bays spanning [-3, 6]
  const bay3X = [0, 3, 6];
  const storefrontPlacements = [];
  for (const dx of bay3X) {
    storefrontPlacements.push({ name: 'base_standard_01', pos: [dx, 0, 0] });
    if (dx === 3) {
      // Center bay: recessed commercial entrance
      storefrontPlacements.push({ name: 'dado_door_centered_large_01', pos: [dx, 0.75, 0] });
      storefrontPlacements.push({ name: 'wall_door_centered_large_01', pos: [dx, 1.25, 0] });
      storefrontPlacements.push({ name: 'door_centered_large_01', pos: [dx, 0.75, 0] });
    } else {
      // Flanking storefront windows
      storefrontPlacements.push({ name: 'dado_standard_standard_01', pos: [dx, 0.75, 0] });
      storefrontPlacements.push({ name: 'wall_window_centered_double_01', pos: [dx, 1.25, 0] });
      storefrontPlacements.push({ name: 'window_centered_double_01', pos: [dx, 1.25, 0] });
    }
    storefrontPlacements.push({ name: 'cornice_standard_standard_01', pos: [dx, 4.25, 0] });
    // Floor 2
    storefrontPlacements.push({ name: 'wall_window_centered_large_01', pos: [dx, 4.45, 0] });
    storefrontPlacements.push({ name: 'window_centered_large_01', pos: [dx, 4.45, 0] });
    // Floor 3
    storefrontPlacements.push({ name: 'wall_window_centered_large_02', pos: [dx, 7.45, 0] });
    storefrontPlacements.push({ name: 'window_centered_large_02', pos: [dx, 7.45, 0] });
    // Roofline cornice + crown
    storefrontPlacements.push({ name: 'cornice_standard_standard_01', pos: [dx, 10.45, 0] });
    storefrontPlacements.push({ name: 'crown_standard_standard_01', pos: [dx, 10.65, 0] });
  }
  // Vertical pilasters at outer edges
  for (const px of [-3, 6]) {
    storefrontPlacements.push({ name: 'dado_pier_pedestal_01', pos: [px, 0.75, 0] });
    storefrontPlacements.push({ name: 'wall_pier_standard_01', pos: [px, 1.25, 0] });
    storefrontPlacements.push({ name: 'wall_pier_standard_01', pos: [px, 4.45, 0] });
    storefrontPlacements.push({ name: 'wall_pier_standard_01', pos: [px, 7.45, 0] });
    storefrontPlacements.push({ name: 'cornice_pier_standard_01', pos: [px, 10.45, 0] });
    storefrontPlacements.push({ name: 'crown_pier_pedestal_01', pos: [px, 10.65, 0] });
  }
  results.push(
    await buildModularBay(
      aptSrc,
      `${OUT_ROOT}/architecture/apartments_bay_storefront.glb`,
      'apartments_bay_storefront',
      storefrontPlacements,
      { ratio: 0.45, error: 0.004 },
    ),
  );

  // B. 3-Bay (9m wide) x 4-Story Tall Mid-Rise Urban Apartment Block
  const tallPlacements = [];
  for (const dx of bay3X) {
    tallPlacements.push({ name: 'base_standard_01', pos: [dx, 0, 0] });
    tallPlacements.push({ name: 'dado_standard_standard_01', pos: [dx, 0.75, 0] });
    tallPlacements.push({ name: 'wall_window_centered_double_01', pos: [dx, 1.25, 0] });
    tallPlacements.push({ name: 'window_centered_double_01', pos: [dx, 1.25, 0] });
    tallPlacements.push({ name: 'cornice_standard_standard_01', pos: [dx, 4.25, 0] });
    for (const [fi, fy] of [4.45, 7.45, 10.45].entries()) {
      const idx = (fi % 3) + 1;
      tallPlacements.push({ name: `wall_window_centered_large_0${idx}`, pos: [dx, fy, 0] });
      tallPlacements.push({ name: `window_centered_large_0${idx}`, pos: [dx, fy, 0] });
    }
    tallPlacements.push({ name: 'cornice_standard_standard_01', pos: [dx, 13.45, 0] });
    tallPlacements.push({ name: 'crown_standard_standard_01', pos: [dx, 13.65, 0] });
  }
  results.push(
    await buildModularBay(
      aptSrc,
      `${OUT_ROOT}/architecture/apartments_bay_tall.glb`,
      'apartments_bay_tall',
      tallPlacements,
      { ratio: 0.40, error: 0.005 },
    ),
  );

  // C. Urban Corner Building Bay (corner return + flanking window bay, 3 stories)
  const cornerPlacements = [
    { name: 'base_corner_large_01', pos: [0, 0, 0] },
    { name: 'dado_standard_corner_large_01', pos: [0, 0.75, 0] },
    { name: 'wall_standard_corner_large_01', pos: [0, 1.25, 0] },
    { name: 'cornice_standard_corner_large_01', pos: [0, 4.25, 0] },
    { name: 'wall_standard_corner_large_01', pos: [0, 4.45, 0] },
    { name: 'wall_standard_corner_large_01', pos: [0, 7.45, 0] },
    { name: 'cornice_standard_corner_large_01', pos: [0, 10.45, 0] },
    { name: 'crown_standard_corner_large_01', pos: [0, 10.65, 0] },
    // Adjacent street-facing bay (x + 3)
    { name: 'base_standard_01', pos: [3, 0, 0] },
    { name: 'dado_door_centered_large_01', pos: [3, 0.75, 0] },
    { name: 'wall_door_centered_large_01', pos: [3, 1.25, 0] },
    { name: 'door_centered_large_01', pos: [3, 0.75, 0] },
    { name: 'cornice_standard_standard_01', pos: [3, 4.25, 0] },
    { name: 'wall_window_centered_double_01', pos: [3, 4.45, 0] },
    { name: 'window_centered_double_01', pos: [3, 4.45, 0] },
    { name: 'wall_window_centered_double_02', pos: [3, 7.45, 0] },
    { name: 'window_centered_double_02', pos: [3, 7.45, 0] },
    { name: 'cornice_standard_standard_01', pos: [3, 10.45, 0] },
    { name: 'crown_standard_standard_01', pos: [3, 10.65, 0] },
  ];
  results.push(
    await buildModularBay(
      aptSrc,
      `${OUT_ROOT}/architecture/apartments_bay_corner.glb`,
      'apartments_bay_corner',
      cornerPlacements,
      { ratio: 0.42, error: 0.005 },
    ),
  );

  // D. 12m Wide x 3-Story Industrial Factory / Warehouse Bay (9m double garage + 3m side bay + tall upper windows)
  const factoryPlacements = [
    // Ground floor 9m double garage bay (spans -9..0) + 3m right bay (spans 0..3)
    { name: 'base_standard_standard_01', pos: [-6, 0, 0] },
    { name: 'base_standard_standard_01', pos: [-3, 0, 0] },
    { name: 'base_standard_standard_01', pos: [0, 0, 0] },
    { name: 'base_standard_standard_01', pos: [3, 0, 0] },
    { name: 'dado_garage_double_01', pos: [0, 0.75, 0] },
    { name: 'wall_door_garage_double_01', pos: [0, 1.30, 0] },
    { name: 'door_garage_double_01', pos: [0, 0.75, 0], scale: [1, 1.185, 1] },
    { name: 'dado_standard_standard_01', pos: [3, 0.75, 0] },
    { name: 'wall_window_centered_double_01', pos: [3, 1.30, 0] },
    { name: 'window_centered_double_01', pos: [3, 1.30, 0] },
  ];
  for (const dx of [-6, -3, 0, 3]) {
    factoryPlacements.push({ name: 'cornice01_standard_standard_01', pos: [dx, 4.30, 0] });
    factoryPlacements.push({ name: 'wall_window_tall_large_01', pos: [dx, 4.45, 0] });
    factoryPlacements.push({ name: 'window_tall_large_01', pos: [dx, 4.45, 0] });
    factoryPlacements.push({ name: 'wall_window_centered_large_02', pos: [dx, 7.45, 0] });
    factoryPlacements.push({ name: 'window_centered_large_02', pos: [dx, 7.45, 0] });
    factoryPlacements.push({ name: 'cornice01_standard_standard_01', pos: [dx, 10.45, 0] });
    factoryPlacements.push({ name: 'crown_standard_standard_01', pos: [dx, 10.60, 0] });
  }
  results.push(
    await buildModularBay(
      facSrc,
      `${OUT_ROOT}/architecture/factory_bay_industrial.glb`,
      'factory_bay_industrial',
      factoryPlacements,
      { ratio: 0.45, error: 0.004 },
    ),
  );

  return results;
}

/**
 * Helper: clean/extract/decimate single prop or storefront GLB
 */
async function buildCleanProp(
  srcPath,
  outPath,
  label,
  {
    keepPredicate = null,
    ratio = 0.25,
    error = 0.012,
    lockBorder = false,
    recomputeNormals = false,
    emissiveBulbColor = null,
    emissiveStrength = 4.0,
    joinMeshes = true,
  } = {},
) {
  const doc = await io.read(srcPath);
  const sourceTris = countTris(doc);
  const root = doc.getRoot();

  if (keepPredicate) {
    for (const n of [...root.listNodes()]) {
      if (n.getMesh() && !keepPredicate(n.getName())) {
        n.dispose();
      }
    }
    await doc.transform(prune(), dedup());
  }

  if (recomputeNormals) {
    for (const m of root.listMeshes()) {
      for (const p of m.listPrimitives()) p.setAttribute('NORMAL', null);
    }
  }

  if (emissiveBulbColor) {
    const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
    for (const mat of root.listMaterials()) {
      if (/bulb|light|glass/i.test(mat.getName())) {
        if (/bulb/i.test(mat.getName()) || !root.listMaterials().some((m) => /bulb/i.test(m.getName()))) {
          mat.setEmissiveFactor(emissiveBulbColor);
          mat.setExtension(
            'KHR_materials_emissive_strength',
            emissiveExt.createEmissiveStrength().setEmissiveStrength(emissiveStrength),
          );
        }
      }
    }
  }

  await doc.transform(flatten(), weld());
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder }));
  if (recomputeNormals) {
    await doc.transform(normals({ overwrite: true }));
  }
  if (joinMeshes) {
    await doc.transform(join({ keepNamed: false }));
  }

  groundAndCenter(doc, { centerX: true, centerZ: true, groundY: true });
  return writeGlb(doc, outPath, label, sourceTris, { texMaxDim: 768, texQuality: 78 });
}

async function main() {
  const summary = [];
  summary.push(await buildHeroCoupe());
  summary.push(await buildSecondaryCoupe());
  summary.push(...(await buildArchitectureBays()));

  // Architectural Attachments & Storefronts (clean single variants)
  summary.push(
    await buildCleanProp(
      'public/assets/architecture/buildings/modular_fire_escape/modular_fire_escape_1k.gltf',
      `${OUT_ROOT}/architecture/fire_escape.glb`,
      'fire_escape',
      { ratio: 0.48, error: 0.004 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/architecture/buildings/exterior_aircon_unit/exterior_aircon_unit_1k.gltf',
      `${OUT_ROOT}/architecture/aircon_unit.glb`,
      'aircon_unit',
      { keepPredicate: (name) => name === 'exterior_aircon_unit', ratio: 0.30, error: 0.003 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/architecture/buildings/modular_airduct_circular_01/modular_airduct_circular_01_1k.gltf',
      `${OUT_ROOT}/architecture/airduct_run.glb`,
      'airduct_run',
      {
        keepPredicate: (name) =>
          /rectangular_vent_fan|rectangular_converter|circular_single|circular_bend_quater|circular_brace/.test(
            name,
          ),
        ratio: 0.45,
        error: 0.003,
      },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/architecture/storefronts/rollershutter_door/rollershutter_door_1k.gltf',
      `${OUT_ROOT}/architecture/rollershutter_door.glb`,
      'rollershutter_door',
      { keepPredicate: (name) => name === 'rollershutter_door', ratio: 0.85, error: 0.001 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/architecture/storefronts/rollershutter_window_01/rollershutter_window_01_1k.gltf',
      `${OUT_ROOT}/architecture/rollershutter_window.glb`,
      'rollershutter_window',
      { keepPredicate: (name) => name === 'rollershutter_window_01', ratio: 0.85, error: 0.001 },
    ),
  );

  // Street & Bridge Environment Props
  summary.push(
    await buildCleanProp(
      'public/assets/environment/street/street_lamp_01/street_lamp_01_1k.gltf',
      `${OUT_ROOT}/environment/street_lamp_01.glb`,
      'street_lamp_01',
      { ratio: 0.16, error: 0.004, emissiveBulbColor: [1.0, 0.78, 0.45], emissiveStrength: 4.5 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/street/street_lamp_02/street_lamp_02_1k.gltf',
      `${OUT_ROOT}/environment/street_lamp_02.glb`,
      'street_lamp_02',
      { ratio: 0.19, error: 0.004, emissiveBulbColor: [0.85, 0.92, 1.0], emissiveStrength: 4.0 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/street/flood_lights/flood_lights_1k.gltf',
      `${OUT_ROOT}/environment/flood_lights.glb`,
      'flood_lights',
      {
        keepPredicate: (name) => name.startsWith('flood_lights_standing_double_a_'),
        ratio: 0.45,
        error: 0.003,
        emissiveBulbColor: [0.95, 0.98, 1.0],
        emissiveStrength: 4.2,
      },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/bridge/concrete_road_barrier/concrete_road_barrier_1k.gltf',
      `${OUT_ROOT}/environment/concrete_road_barrier.glb`,
      'concrete_road_barrier',
      { ratio: 0.05, error: 0.006 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/street/fire_hydrant/fire_hydrant_1k.gltf',
      `${OUT_ROOT}/environment/fire_hydrant.glb`,
      'fire_hydrant',
      { keepPredicate: (name) => !name.includes('aged'), ratio: 0.07, error: 0.004 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/props/utility_box_01/utility_box_01_1k.gltf',
      `${OUT_ROOT}/environment/utility_box_01.glb`,
      'utility_box_01',
      { ratio: 0.40, error: 0.003 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/street/water_manhole_cover/water_manhole_cover_1k.gltf',
      `${OUT_ROOT}/environment/water_manhole_cover.glb`,
      'water_manhole_cover',
      { ratio: 0.25, error: 0.003 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/props/metal_trash_can/metal_trash_can_1k.gltf',
      `${OUT_ROOT}/environment/metal_trash_can.glb`,
      'metal_trash_can',
      { keepPredicate: (name) => !name.includes('rust'), ratio: 0.26, error: 0.003 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/props/security_camera_01/security_camera_01_1k.gltf',
      `${OUT_ROOT}/environment/security_camera_01.glb`,
      'security_camera_01',
      { ratio: 0.18, error: 0.003 },
    ),
  );
  summary.push(
    await buildCleanProp(
      'public/assets/environment/props/korean_public_payphone_01/korean_public_payphone_01_1k.gltf',
      `${OUT_ROOT}/environment/korean_payphone.glb`,
      'korean_payphone',
      { ratio: 0.13, error: 0.025, lockBorder: false, recomputeNormals: true },
    ),
  );

  ensureDir('docs/GAME_ASSETS_REPORT.json');
  fs.writeFileSync('docs/GAME_ASSETS_REPORT.json', JSON.stringify(summary, null, 2));
  const totalMB = summary.reduce((acc, s) => acc + s.sizeMB, 0).toFixed(2);
  console.log(`\n=== Phase 2A Pipeline Complete: ${summary.length} game-ready GLBs (${totalMB} MB total) ===`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
