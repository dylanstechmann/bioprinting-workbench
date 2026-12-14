import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildFabricationReadiness,
  validateFabricationReadiness,
  serializeFabricationReadiness,
} from '../src/fabrication-readiness.js';

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/** Verify every GLB referenced by assets/manifest.json exists on disk and matches size/SHA-256. */
export function verifyManifestGlbBytes(root, manifest) {
  if (!manifest || !Array.isArray(manifest.assets)) {
    throw new TypeError('assets/manifest.json must define an assets array');
  }
  for (const asset of manifest.assets) {
    if (typeof asset?.file !== 'string' || !/^assets\/[a-z_]+\.glb$/.test(asset.file)) {
      throw new TypeError(`Invalid manifest GLB path: ${String(asset?.file)}`);
    }
    const abs = resolve(root, asset.file);
    if (!existsSync(abs)) {
      throw new Error(`Missing GLB asset on disk: ${asset.file}`);
    }
    const data = readFileSync(abs);
    if (data.length !== asset.bytes || data.length > asset.maxBytes) {
      throw new RangeError(`GLB byte size mismatch for ${asset.file}: got ${data.length}, expected ${asset.bytes} (max ${asset.maxBytes})`);
    }
    const actualSha = sha256Hex(data);
    if (actualSha !== asset.sha256) {
      throw new RangeError(`GLB SHA-256 mismatch on disk for ${asset.file}: got ${actualSha}, expected ${asset.sha256}`);
    }
  }
}

export function checkFabricationReadiness(root, { write = false } = {}) {
  const manifestPath = resolve(root, 'assets/manifest.json');
  const targetPath = resolve(root, 'assets/fabrication-readiness.json');
  if (!existsSync(manifestPath)) throw new Error('assets/manifest.json is missing');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

  verifyManifestGlbBytes(root, manifest);
  const expected = buildFabricationReadiness(manifest);
  const expectedText = serializeFabricationReadiness(expected);

  if (write) {
    const tmpPath = `${targetPath}.tmp`;
    writeFileSync(tmpPath, expectedText, 'utf8');
    renameSync(tmpPath, targetPath);
    return expected;
  }

  if (!existsSync(targetPath)) {
    throw new Error('assets/fabrication-readiness.json is missing');
  }
  const actualText = readFileSync(targetPath, 'utf8');
  const supplied = JSON.parse(actualText);
  validateFabricationReadiness(supplied, manifest);
  if (actualText !== expectedText) {
    throw new RangeError('assets/fabrication-readiness.json is stale or non-canonical; rerun with --write');
  }
  return supplied;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check' && args[0] !== '--write')) {
    console.error('Usage: node scripts/check-fabrication-readiness.mjs [--write | --check]');
    process.exit(2);
  }
  const write = args[0] === '--write';
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const report = checkFabricationReadiness(root, { write });
    if (write) {
      console.log(`Wrote R0 readiness report for ${report.assets.length} GLB assets to assets/fabrication-readiness.json.`);
    } else {
      console.log(`fabrication-readiness.json verified at R0 ceiling for ${report.assets.length} GLB assets.`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
