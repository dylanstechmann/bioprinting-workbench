import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateVascularSupply } from '../src/vascular-supply.js';
import { handoffFromKrogh, serializeOxygenHandoff } from '../src/oxygen-handoff.js';

const REV = '5a590e3d81b0d6dea43f5d6fd8607bfdce682b5e';
const FIXTURE_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/krogh-example-input.json', import.meta.url));
const FIXTURE = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8'));
const CLI = fileURLToPath(new URL('../scripts/export-krogh-handoff.mjs', import.meta.url));
const PINNED_SHA256 = '4987c8a033a28d090216ac64ec8dcd5bcdba82b38208d32cee6da96f1b1baa26';
const PINNED_BYTES = 3442;
const close = (actual, expected, tolerance = 1e-12) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('Krogh CLI emits the canonical planar-limit bytes at the recorded revision', () => {
  const run = spawnSync(process.execPath, [CLI, FIXTURE_PATH, '--source-revision', REV], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, serializeOxygenHandoff(handoffFromKrogh(FIXTURE, { sourceRevision: REV })));
  assert.equal(Buffer.byteLength(run.stdout, 'utf8'), PINNED_BYTES);
  assert.equal(createHash('sha256').update(run.stdout, 'utf8').digest('hex'), PINNED_SHA256);
  assert.ok(run.stdout.endsWith('\n') && !run.stdout.endsWith('\n\n'));
  assert.ok(!run.stdout.includes('\r'));
  const parsed = JSON.parse(run.stdout);
  assert.equal(parsed.geometry, 'slab');
  assert.equal(parsed.source_revision, REV);
  assert.equal(parsed.synthetic, true);
});

test('Krogh handoff arithmetic follows the planar limit c = M x^2 / (2 D)', () => {
  const { diffusivityD_m2PerS: D, consumptionM_molPerM3S: M, inletC0_molPerM3: C0 } = FIXTURE.settings;
  const evaluated = evaluateVascularSupply(FIXTURE);
  const handoff = handoffFromKrogh(FIXTURE, { sourceRevision: REV });
  close(handoff.size_m, Math.sqrt(2 * D * C0 / M), 1e-15);
  assert.equal(handoff.size_m, evaluated.computed.planarLimitUm * 1e-6);
  assert.equal(handoff.uptake_model, 'zero-order');
  assert.equal(handoff.vmax_mol_m3_s, M);
  assert.equal(handoff.km_mol_m3, null);
  assert.equal(handoff.surface_concentration_mol_m3, C0);
  assert.equal(handoff.profile.length, 41);
  assert.equal(handoff.profile[0].position_m, 0);
  assert.equal(handoff.profile[0].concentration_mol_m3, 0);
  assert.equal(handoff.profile.at(-1).position_m, handoff.size_m);
  assert.equal(handoff.profile.at(-1).concentration_mol_m3, C0);
  for (let i = 0; i < handoff.profile.length; i++) {
    const point = handoff.profile[i];
    const x = i === handoff.profile.length - 1 ? handoff.size_m : handoff.size_m * i / (handoff.profile.length - 1);
    close(point.position_m, x);
    close(point.concentration_mol_m3, M * x * x / (2 * D), 1e-15);
  }
  close(handoff.profile[20].concentration_mol_m3, 0.05);
  assert.equal(handoff.boundaries.threshold_not_hypoxia, true);
  assert.equal(handoff.boundaries.not_a_calibration, true);
  assert.equal(handoff.boundaries.not_a_pump_flow, true);
});

test('evaluated records cross-check the planar limit and replay the same bytes', () => {
  const evaluated = evaluateVascularSupply(FIXTURE);
  assert.deepEqual(handoffFromKrogh(evaluated, { sourceRevision: REV }), handoffFromKrogh(FIXTURE, { sourceRevision: REV }));
  const dir = mkdtempSync(join(tmpdir(), 'bio-krogh-'));
  try {
    const path = join(dir, 'evaluated.json');
    writeFileSync(path, JSON.stringify(evaluated), 'utf8');
    const run = spawnSync(process.execPath, [CLI, path, '--source-revision', REV], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, serializeOxygenHandoff(handoffFromKrogh(FIXTURE, { sourceRevision: REV })));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('tampered records are rejected by the module and the CLI', () => {
  const bad = [
    { ...FIXTURE, parameterOrigin: 'cited-fit' },
    { ...FIXTURE, parameterOrigin: undefined },
    { ...FIXTURE, extra: true },
    { settings: { ...FIXTURE.settings, diffusivityD_m2PerS: 1 }, parameterOrigin: 'hypothetical-controls' },
    { settings: { ...FIXTURE.settings, consumptionM_molPerM3S: 1 }, parameterOrigin: 'hypothetical-controls' },
    { settings: { ...FIXTURE.settings, inletC0_molPerM3: 0 }, parameterOrigin: 'hypothetical-controls' },
    { settings: { ...FIXTURE.settings, channelRadiusUm: 1000 }, parameterOrigin: 'hypothetical-controls' },
    { settings: { ...FIXTURE.settings, channelRadiusUm: 5 }, parameterOrigin: 'hypothetical-controls' },
    { parameterOrigin: 'hypothetical-controls' },
  ];
  for (const record of bad) assert.throws(() => handoffFromKrogh(record, { sourceRevision: REV }));
  const cyclic = structuredClone(FIXTURE);
  cyclic.settings = cyclic;
  assert.throws(() => handoffFromKrogh(cyclic, { sourceRevision: REV }));
  const forged = structuredClone(evaluateVascularSupply(FIXTURE));
  forged.computed.planarLimitUm += 1;
  assert.throws(() => handoffFromKrogh(forged, { sourceRevision: REV }), /planar limit/);
  assert.throws(() => handoffFromKrogh(FIXTURE, { sourceRevision: 'abc' }));
  assert.throws(() => handoffFromKrogh(FIXTURE, { sourceRevision: REV.toUpperCase() }));
  assert.throws(() => handoffFromKrogh(FIXTURE, { sourceRevision: REV, points: 2 }));
  assert.throws(() => handoffFromKrogh(FIXTURE, { sourceRevision: REV, extra: 1 }));
  const dir = mkdtempSync(join(tmpdir(), 'bio-krogh-'));
  try {
    const tampered = join(dir, 'tampered.json');
    writeFileSync(tampered, JSON.stringify(bad[0]), 'utf8');
    const rejected = spawnSync(process.execPath, [CLI, tampered, '--source-revision', REV], { encoding: 'utf8' });
    assert.equal(rejected.status, 1);
    assert.equal(rejected.stdout, '');
    for (const args of [[], [FIXTURE_PATH], [FIXTURE_PATH, '--source-revision'], [FIXTURE_PATH, '--source-revision', 'abc'], [FIXTURE_PATH, '--source-revision', REV.toUpperCase()], [FIXTURE_PATH, '--source-revision', REV, 'extra']]) {
      const usage = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
      assert.equal(usage.status, 1);
      assert.equal(usage.stdout, '');
      assert.match(usage.stderr, /Usage/);
    }
    const missing = spawnSync(process.execPath, [CLI, join(dir, 'absent.json'), '--source-revision', REV], { encoding: 'utf8' });
    assert.equal(missing.status, 1);
    assert.equal(missing.stdout, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
