import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  FABRICATION_READINESS_SCHEMA,
  buildFabricationReadiness,
  validateFabricationReadiness,
  serializeFabricationReadiness,
} from '../src/fabrication-readiness.js';
import { scanText } from '../scripts/scan-claims.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const MANIFEST_PATH = join(ROOT, 'assets/manifest.json');
const READINESS_PATH = join(ROOT, 'assets/fabrication-readiness.json');
const SOURCE_PATH = join(ROOT, 'src/fabrication-readiness.js');
const PERFUSION_RIG_URL = 'https://github.com/dylanstechmann/open-perfusion-rig';

function loadManifest() {
  return JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
}

test('audits all five Blender GLB equipment assets at R0 illustrative visual-asset ceiling', () => {
  const manifest = loadManifest();
  const report = buildFabricationReadiness(manifest);

  assert.equal(FABRICATION_READINESS_SCHEMA, 'bioprinting-workbench/fabrication-readiness/1');
  assert.equal(report.schema, FABRICATION_READINESS_SCHEMA);
  assert.equal(report.ceilingLevel, 'R0');
  assert.equal(report.released, false);
  assert.equal(report.siblings.openPerfusionRigUrl, PERFUSION_RIG_URL);
  assert.equal(report.siblings.linkOnly, true);

  assert.deepEqual(
    report.assets.map(a => a.id),
    ['bioprinter', 'incubator', 'microscope', 'perfusion-chamber', 'perfusion-pump'],
  );

  for (const manifestAsset of manifest.assets) {
    const entry = report.assets.find(a => a.id === manifestAsset.id);
    assert.ok(entry, `missing readiness entry for ${manifestAsset.id}`);
    assert.equal(entry.file, manifestAsset.file);
    assert.equal(entry.bytes, manifestAsset.bytes);
    assert.equal(entry.sha256, manifestAsset.sha256);
    assert.equal(entry.level, 'R0');
    assert.equal(entry.released, false);
    assert.equal(entry.printability, 'non_printable_illustrative_artwork');
    assert.equal(entry.units, 'arbitrary_illustrative_scene_units');
    assert.equal(entry.slicing_applicable, false);
    assert.equal(entry.sterile_fluid_path, false);
    assert.equal(entry.referenceOnlyUrl, PERFUSION_RIG_URL);
  }

  assert.doesNotThrow(() => validateFabricationReadiness(report, manifest));
});

test('rejects R1+ or R5 escalation and manifest sha256 mismatch', () => {
  const manifest = loadManifest();
  const baseline = buildFabricationReadiness(manifest);

  for (const badLevel of ['R1', 'R2', 'R3', 'R4', 'R5']) {
    const escalatedAsset = structuredClone(baseline);
    escalatedAsset.assets[0].level = badLevel;
    assert.throws(() => validateFabricationReadiness(escalatedAsset, manifest), RangeError);

    const escalatedTop = structuredClone(baseline);
    escalatedTop.ceilingLevel = badLevel;
    assert.throws(() => validateFabricationReadiness(escalatedTop, manifest), RangeError);
  }

  const releasedTop = structuredClone(baseline);
  releasedTop.released = true;
  assert.throws(() => validateFabricationReadiness(releasedTop, manifest), RangeError);

  const releasedAsset = structuredClone(baseline);
  releasedAsset.assets[0].released = true;
  assert.throws(() => validateFabricationReadiness(releasedAsset, manifest), RangeError);

  const sliceable = structuredClone(baseline);
  sliceable.assets[0].slicing_applicable = true;
  assert.throws(() => validateFabricationReadiness(sliceable, manifest), RangeError);

  const sterile = structuredClone(baseline);
  sterile.assets[3].sterile_fluid_path = true;
  assert.throws(() => validateFabricationReadiness(sterile, manifest), RangeError);

  const badSha = structuredClone(baseline);
  badSha.assets[0].sha256 = '0'.repeat(64);
  assert.throws(() => validateFabricationReadiness(badSha, manifest), RangeError);

  const badSchema = structuredClone(baseline);
  badSchema.schema = 'bioprinting-workbench/fabrication-readiness/999';
  assert.throws(() => validateFabricationReadiness(badSchema, manifest), RangeError);
});

test('committed assets/fabrication-readiness.json matches generator and passes claims scan', () => {
  const manifest = loadManifest();
  const committedBytes = readFileSync(READINESS_PATH, 'utf8');
  const expectedBytes = serializeFabricationReadiness(buildFabricationReadiness(manifest));
  assert.equal(committedBytes, expectedBytes);

  const parsed = JSON.parse(committedBytes);
  assert.doesNotThrow(() => validateFabricationReadiness(parsed, manifest));

  const sourceText = readFileSync(SOURCE_PATH, 'utf8');
  assert.deepEqual(scanText(sourceText, 'fabrication-readiness.js'), []);
});

test('CLI check-fabrication-readiness --check is read-only and rejects invalid arguments', () => {
  const before = readFileSync(READINESS_PATH);
  execFileSync(process.execPath, ['scripts/check-fabrication-readiness.mjs', '--check'], {
    cwd: ROOT,
    stdio: 'pipe',
  });
  assert.deepEqual(readFileSync(READINESS_PATH), before);

  assert.throws(
    () => execFileSync(process.execPath, ['scripts/check-fabrication-readiness.mjs', '--bogus'], {
      cwd: ROOT,
      stdio: 'pipe',
    }),
    err => err.status === 2,
  );
});
