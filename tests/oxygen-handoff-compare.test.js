import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handoffFromDemand,
  serializeOxygenHandoff,
} from '../src/oxygen-handoff.js';
import {
  OXYGEN_COMPARISON_SCHEMA,
  NON_EQUIVALENCE_BOUNDARIES,
  validateCrossGeometryHandoff,
  normalizeOxygenProfile,
  inspectOxygenHandoff,
  compareOxygenHandoffs,
  serializeOxygenComparison,
} from '../src/oxygen-handoff-compare.js';

const EXAMPLE_INPUT_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
const EXPORT_SLAB_SCRIPT = fileURLToPath(new URL('../scripts/export-slab-handoff.mjs', import.meta.url));
const COMPARE_SCRIPT = fileURLToPath(new URL('../scripts/compare-oxygen-handoffs.mjs', import.meta.url));
const SPHERE_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/organoid-sphere-handoff.json', import.meta.url));
const SIBLING_SPHERE_PATH = fileURLToPath(new URL('../../organoid-oxygen-lab/examples/oxygen-handoff/handoff.json', import.meta.url));
const SIBLING_SLAB_PATH = fileURLToPath(new URL('../../organoid-oxygen-lab/examples/bioprint-handoff/bioprint-slab-handoff.json', import.meta.url));

const PINNED_INPUT_SHA256 = '91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea';
const PINNED_SLAB_SHA256 = 'ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d';
const PINNED_SLAB_BYTES = 1899;

const SLAB_REV = '6fb7c382468d4fbbfbe5601202f23714127e8c85';
const SPHERE_REV = '06ec606ddec594160c7c80adbd20ef2c9a328356';
const FIXTURE_INPUT = JSON.parse(readFileSync(EXAMPLE_INPUT_PATH, 'utf8'));

function syntheticSphereHandoff(profile, overrides = {}) {
  return {
    schema: 'synthetic-oxygen-profile/1',
    source_repo: 'organoid-oxygen-lab',
    source_revision: SPHERE_REV,
    geometry: 'sphere',
    size_m: 1,
    diffusion_m2_s: 2e-9,
    uptake_model: 'michaelis-menten',
    vmax_mol_m3_s: 0.02,
    km_mol_m3: 0.01,
    surface_concentration_mol_m3: profile.at(-1).concentration_mol_m3,
    profile,
    synthetic: true,
    boundaries: {
      not_a_pump_flow: true,
      not_a_calibration: true,
      threshold_not_hypoxia: true,
    },
    ...overrides,
  };
}

function syntheticSlabHandoff(profile, overrides = {}) {
  return {
    schema: 'synthetic-oxygen-profile/1',
    source_repo: 'bioprinting-workbench',
    source_revision: SLAB_REV,
    geometry: 'slab',
    size_m: 1,
    diffusion_m2_s: 2e-9,
    uptake_model: 'zero-order',
    vmax_mol_m3_s: 0.012,
    km_mol_m3: null,
    surface_concentration_mol_m3: profile.at(-1).concentration_mol_m3,
    profile,
    synthetic: true,
    boundaries: {
      not_a_pump_flow: true,
      not_a_calibration: true,
      threshold_not_hypoxia: true,
    },
    ...overrides,
  };
}

test('pinned example-input.json SHA-256 and export-slab-handoff.mjs output remain completely unchanged', () => {
  const inputBytes = readFileSync(EXAMPLE_INPUT_PATH);
  const inputSha = createHash('sha256').update(inputBytes).digest('hex');
  assert.equal(inputSha, PINNED_INPUT_SHA256);

  const cli = spawnSync(process.execPath, [EXPORT_SLAB_SCRIPT, EXAMPLE_INPUT_PATH], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(Buffer.byteLength(cli.stdout, 'utf8'), PINNED_SLAB_BYTES);
  const slabSha = createHash('sha256').update(cli.stdout, 'utf8').digest('hex');
  assert.equal(slabSha, PINNED_SLAB_SHA256);
  if (existsSync(SIBLING_SLAB_PATH)) {
    assert.equal(cli.stdout, readFileSync(SIBLING_SLAB_PATH, 'utf8'));
  }
});

test('piecewise-linear L1, L2, and L-infinity metrics match analytical values including zero crossing', () => {
  // Exact analytical fixture matching organoid-oxygen-lab test_handoff_compare.py:
  // slab: (0,0) -> (0.25, 0.3125) -> (0.375, 0.34375) -> (0.5, 0.5) -> (1, 1)
  // sphere: linear (0,0) -> (1,1)
  // Difference d(x) = slab(x) - sphere(x) crosses zero between x=0.25 (+1/16) and x=0.375 (-1/32).
  const slab = syntheticSlabHandoff([
    { position_m: 0, concentration_mol_m3: 0 },
    { position_m: 0.25, concentration_mol_m3: 0.3125 },
    { position_m: 0.375, concentration_mol_m3: 0.34375 },
    { position_m: 0.5, concentration_mol_m3: 0.5 },
    { position_m: 1, concentration_mol_m3: 1 },
  ]);
  const sphere = syntheticSphereHandoff([
    { position_m: 0, concentration_mol_m3: 0 },
    { position_m: 1, concentration_mol_m3: 1 },
  ]);

  const fwd = compareOxygenHandoffs(slab, sphere);
  assert.equal(fwd.schema, OXYGEN_COMPARISON_SCHEMA);
  assert.equal(fwd.synthetic, true);
  assert.equal(fwd.geometriesEquivalent, false);
  assert.equal(fwd.biologicallyCalibrated, false);
  assert.equal(fwd.physicalEquivalenceClaimed, false);
  assert.deepEqual(fwd.boundaries, NON_EQUIVALENCE_BOUNDARIES);

  assert.equal(fwd.metrics.knotCount, 5);
  assert.equal(fwd.metrics.leftPointCount, 5);
  assert.equal(fwd.metrics.rightPointCount, 2);
  assert.equal(fwd.metrics.maxAbsDiff, 1 / 16);
  assert.equal(fwd.metrics.maxAbsDiffAtNormalizedPosition, 0.25);
  assert.ok(Math.abs(fwd.metrics.meanAbsDiff - 5 / 384) < 1e-15);
  assert.ok(Math.abs(fwd.metrics.rmsDiff - Math.sqrt(1 / 2048)) < 1e-15);

  const rev = compareOxygenHandoffs(sphere, slab);
  assert.equal(rev.metrics.knotCount, fwd.metrics.knotCount);
  assert.equal(rev.metrics.maxAbsDiff, fwd.metrics.maxAbsDiff);
  assert.equal(rev.metrics.maxAbsDiffAtNormalizedPosition, fwd.metrics.maxAbsDiffAtNormalizedPosition);
  assert.ok(Math.abs(rev.metrics.meanAbsDiff - fwd.metrics.meanAbsDiff) < 1e-15);
  assert.ok(Math.abs(rev.metrics.rmsDiff - fwd.metrics.rmsDiff) < 1e-15);
});

test('paired slab-vs-sphere fixtures match organoid-oxygen-lab piecewise-linear metrics', () => {
  // Original synthetic teaching fixture (organoid-oxygen-lab, MIT):
  // https://github.com/dylanstechmann/organoid-oxygen-lab/blob/4a6c6b3e72541f29826a100e458557db1d26e7dc/examples/oxygen-handoff/handoff.json
  const sphereBytes = readFileSync(SPHERE_FIXTURE_PATH);
  assert.equal(createHash('sha256').update(sphereBytes).digest('hex'), '5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55');
  if (existsSync(SIBLING_SPHERE_PATH)) {
    assert.deepEqual(readFileSync(SIBLING_SPHERE_PATH), sphereBytes);
  }
  const slab = handoffFromDemand(FIXTURE_INPUT);
  const sphere = JSON.parse(sphereBytes.toString('utf8'));

  const inspectedSphere = inspectOxygenHandoff(sphere, 'sphere');
  assert.equal(inspectedSphere.geometry, 'sphere');
  assert.equal(inspectedSphere.source_repo, 'organoid-oxygen-lab');
  assert.equal(inspectedSphere.points, 162);
  assert.equal(inspectedSphere.synthetic, true);
  assert.equal(inspectedSphere.biologicallyCalibrated, false);

  const comparison = compareOxygenHandoffs(slab, sphere);
  assert.equal(comparison.geometriesEquivalent, false);
  assert.equal(comparison.biologicallyCalibrated, false);
  assert.equal(comparison.physicalEquivalenceClaimed, false);
  assert.equal(comparison.metrics.knotCount, 181);
  assert.equal(comparison.metrics.leftPointCount, 21);
  assert.equal(comparison.metrics.rightPointCount, 162);
  assert.ok(Math.abs(comparison.metrics.maxAbsDiff - 0.33238237294535855) < 1e-12);
  assert.ok(Math.abs(comparison.metrics.maxAbsDiffAtNormalizedPosition - 0.128125) < 1e-12);
  assert.ok(Math.abs(comparison.metrics.meanAbsDiff - 0.2537666277665982) < 1e-12);
  assert.ok(Math.abs(comparison.metrics.rmsDiff - 0.2710556758960175) < 1e-12);

  // Verify serialization is deterministic, sorted, and LF-terminated.
  const serializedA = serializeOxygenComparison(comparison);
  const serializedB = serializeOxygenComparison(compareOxygenHandoffs(slab, sphere));
  assert.equal(serializedA, serializedB);
  assert.ok(serializedA.endsWith('\n') && !serializedA.endsWith('\n\n'));
  assert.ok(!serializedA.includes('\r'));
});

test('rejects malformed, non-monotonic, calibrated-claim, same-geometry, and forged inputs', () => {
  const slab = handoffFromDemand(FIXTURE_INPUT);
  const sphere = syntheticSphereHandoff([
    { position_m: 0, concentration_mol_m3: 0.05 },
    { position_m: 0.5, concentration_mol_m3: 0.1 },
    { position_m: 1, concentration_mol_m3: 0.2 },
  ]);

  assert.doesNotThrow(() => validateCrossGeometryHandoff(slab));
  assert.doesNotThrow(() => validateCrossGeometryHandoff(sphere));
  assert.doesNotThrow(() => normalizeOxygenProfile(sphere));

  // Same-geometry comparison fails closed by default.
  assert.throws(() => compareOxygenHandoffs(slab, slab), /different geometry labels/);
  assert.throws(() => compareOxygenHandoffs(sphere, sphere), /different geometry labels/);

  const mutations = [
    h => { h.schema = 'synthetic-oxygen-profile/2'; },
    h => { h.geometry = 'cylinder'; },
    h => { h.source_repo = 'bioprinting-workbench'; }, // mismatched with sphere
    h => { h.source_revision = 'short'; },
    h => { h.synthetic = false; }, // calibrated/measured claim rejected
    h => { h.boundaries.not_a_calibration = false; },
    h => { h.boundaries.not_a_pump_flow = false; },
    h => { h.boundaries.threshold_not_hypoxia = false; },
    h => { h.boundaries.extra = true; },
    h => { h.profile[1].position_m = 0; }, // non-monotonic position
    h => { h.profile[1].position_m = 1.2; }, // exceeds size_m
    h => { h.profile[0].position_m = 0.01; }, // does not start at 0
    h => { h.profile.at(-1).position_m = 0.99; }, // does not end at size_m
    h => { h.profile[1].concentration_mol_m3 = 0.01; }, // decreasing concentration
    h => { h.profile[1].concentration_mol_m3 = NaN; },
    h => { h.profile[1].concentration_mol_m3 = Infinity; },
    h => { h.profile[1].extra = 1; },
    h => { h.surface_concentration_mol_m3 = 0.25; }, // endpoint mismatch
    h => { h.extra = 'forged'; },
  ];

  for (const mutate of mutations) {
    const broken = structuredClone(sphere);
    mutate(broken);
    assert.throws(() => validateCrossGeometryHandoff(broken));
    assert.throws(() => compareOxygenHandoffs(slab, broken));
  }

  // Zero surface concentration is valid structurally for inspection, but rejected for normalization/comparison.
  const zeroSurface = syntheticSphereHandoff([
    { position_m: 0, concentration_mol_m3: 0 },
    { position_m: 1, concentration_mol_m3: 0 },
  ], { uptake_model: 'none', vmax_mol_m3_s: null, km_mol_m3: null });
  const inspectedZero = inspectOxygenHandoff(zeroSurface);
  assert.equal(inspectedZero.centerNormalizedConcentration, null);
  assert.throws(() => normalizeOxygenProfile(zeroSurface), /surface_concentration_mol_m3 must be > 0/);
  assert.throws(() => compareOxygenHandoffs(slab, zeroSurface), /surface_concentration_mol_m3 must be > 0/);
});

test('compare-oxygen-handoffs CLI compares files deterministically and rejects symlinks/bad usage', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bio-compare-'));
  try {
    const slabPath = join(dir, 'slab.json');
    writeFileSync(slabPath, serializeOxygenHandoff(handoffFromDemand(FIXTURE_INPUT)), 'utf8');
    const spherePath = existsSync(SIBLING_SPHERE_PATH)
      ? SIBLING_SPHERE_PATH
      : (() => {
        const p = join(dir, 'sphere.json');
        writeFileSync(p, JSON.stringify(syntheticSphereHandoff([
          { position_m: 0, concentration_mol_m3: 0.05 },
          { position_m: 1, concentration_mol_m3: 0.2 },
        ])) + '\n', 'utf8');
        return p;
      })();

    const run = spawnSync(process.execPath, [COMPARE_SCRIPT, slabPath, spherePath], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.endsWith('\n') && !run.stdout.endsWith('\n\n'));
    const parsed = JSON.parse(run.stdout);
    assert.equal(parsed.schema, OXYGEN_COMPARISON_SCHEMA);
    assert.equal(parsed.geometriesEquivalent, false);
    assert.equal(parsed.biologicallyCalibrated, false);
    assert.equal(parsed.physicalEquivalenceClaimed, false);
    assert.equal(parsed.inputs.left.sha256, PINNED_SLAB_SHA256);
    assert.equal(parsed.inputs.left.bytes, PINNED_SLAB_BYTES);

    const badUsage = spawnSync(process.execPath, [COMPARE_SCRIPT, slabPath], { encoding: 'utf8' });
    assert.equal(badUsage.status, 1);
    assert.equal(badUsage.stdout, '');
    assert.match(badUsage.stderr, /Usage/);

    const linkPath = join(dir, 'link.json');
    symlinkSync(slabPath, linkPath);
    const symlinkRun = spawnSync(process.execPath, [COMPARE_SCRIPT, linkPath, spherePath], { encoding: 'utf8' });
    assert.equal(symlinkRun.status, 1);
    assert.equal(symlinkRun.stdout, '');
    assert.match(symlinkRun.stderr, /non-symlink/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
