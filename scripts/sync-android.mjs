import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_PUBLIC_ASSETS = path.join(ROOT, 'android/app/src/main/assets/public/assets');

// Only prune raw source/preview asset subdirectories copied from public/assets/.
// Never touch Vite's compiled bundle files (index-*.js, index-*.css, draco_*) in assets/.
const PRUNABLE_ASSET_SUBDIRS = [
  'aistudio',
  'architecture',
  'environment',
  'hdri',
  'textures',
  'vehicles',
];

const KEEP_EXACT_DIRS = [
  'environment/vegetation/palm-detailed-long',
  'environment/bridge/bridge-01',
  'vehicles/traffic/police-car',
  'vehicles/traffic/taxi',
  'vehicles/traffic/truck',
  'vehicles/traffic/van',
  'textures/concrete/PavingStones153',
  'textures/concrete/Concrete049',
  'textures/concrete/Bricks089',
  'textures/asphalt/Road012A',
  'textures/asphalt/Asphalt033',
  'textures/glass/Facade017',
  'textures/glass/Facade009',
];

const KEEP_EXACT_FILES = ['hdri/urban/modern_buildings_night_2k.hdr'];

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function removeEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removeEmptyDirs(full);
      if (fs.readdirSync(full).length === 0) {
        fs.rmdirSync(full);
      }
    }
  }
}

execSync('npm run build', { stdio: 'inherit', cwd: ROOT });
execSync('npx cap sync android', { stdio: 'inherit', cwd: ROOT });

if (fs.existsSync(ANDROID_PUBLIC_ASSETS)) {
  let removedFiles = 0;
  let savedBytes = 0;

  for (const filePath of walkFiles(ANDROID_PUBLIC_ASSETS)) {
    const rel = path.relative(ANDROID_PUBLIC_ASSETS, filePath).replace(/\\/g, '/');
    const topFolder = rel.split('/')[0];
    if (!PRUNABLE_ASSET_SUBDIRS.includes(topFolder)) {
      continue;
    }

    const inKeepFile = KEEP_EXACT_FILES.includes(rel);
    const inKeepDir = KEEP_EXACT_DIRS.some((d) => rel.startsWith(`${d}/`));
    const isUnusedMap = /_(?:Displacement|NormalDX)\./i.test(path.basename(rel));

    if ((!inKeepFile && !inKeepDir) || isUnusedMap) {
      savedBytes += fs.statSync(filePath).size;
      fs.unlinkSync(filePath);
      removedFiles++;
    }
  }

  removeEmptyDirs(ANDROID_PUBLIC_ASSETS);

  const rootBundleFiles = fs
    .readdirSync(ANDROID_PUBLIC_ASSETS)
    .filter((f) => /^index-.*\.js$/i.test(f));
  if (rootBundleFiles.length === 0) {
    throw new Error('Android sync failed: missing compiled JS bundle in assets/');
  }

  const savedMb = (savedBytes / (1024 * 1024)).toFixed(1);
  console.log(
    `Pruned ${removedFiles} non-runtime Android asset files (saved ${savedMb} MB). Verified JS bundle: ${rootBundleFiles.join(', ')}.`,
  );
}
