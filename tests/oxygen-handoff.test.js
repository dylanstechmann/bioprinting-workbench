import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { oxygenProfile } from '../src/oxygen.js';
import { evaluateVascularSupply } from '../src/vascular-supply.js';
import {
  OXYGEN_HANDOFF_SCHEMA, OXYGEN_HANDOFF_BOUNDARIES, buildOxygenHandoff,
  handoffFromDemand, handoffFromSlab, handoffFromKrogh,
  validateOxygenHandoff, serializeOxygenHandoff,
} from '../src/oxygen-handoff.js';

const REV = '6fb7c382468d4fbbfbe5601202f23714127e8c85';
const FIXTURE = JSON.parse(readFileSync(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url), 'utf8'));
const close = (actual, expected, tolerance = 1e-12) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('slab CLI emits the canonical fixture bytes and keeps argument errors out of stdout', () => {
  const command = fileURLToPath(new URL('../scripts/export-slab-handoff.mjs', import.meta.url));
  const input = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
  const good = spawnSync(process.execPath, [command, input], { encoding: 'utf8' });
  assert.equal(good.status, 0, good.stderr);
  assert.equal(good.stdout, serializeOxygenHandoff(handoffFromDemand(FIXTURE)));
  const missing = spawnSync(process.execPath, [command], { encoding: 'utf8' });
  assert.equal(missing.status, 1);
  assert.equal(missing.stdout, '');
  assert.match(missing.stderr, /Usage/);
});

test('slab-result checks require numeric profile samples before replay', () => {
  const envelope = { sourceRevision: REV, size_m: 0.001, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 };
  for (const replacement of ['absent', '1', null, {}, false]) {
    const slab = oxygenProfile(2, 5);
    slab.profile[2].concentration = replacement;
    assert.throws(() => handoffFromSlab(slab, envelope), /analytical slab solution/);
  }
});

test('slab handoff arithmetic matches the dimensionless slab mapping', () => {
  const handoff = handoffFromDemand(FIXTURE);
  assert.equal(handoff.size_m, 2e-4);
  assert.equal(handoff.diffusion_m2_s, 2e-9);
  assert.equal(handoff.uptake_model, 'zero-order');
  assert.equal(handoff.vmax_mol_m3_s, 0.012);
  assert.equal(handoff.km_mol_m3, null);
  assert.equal(handoff.surface_concentration_mol_m3, 0.2);
  assert.equal(handoff.profile.length, 21);
  close(handoff.profile[0].concentration_mol_m3, 0.2 * (1 - 1.2 / 2));
  close(handoff.profile[10].concentration_mol_m3, 0.11);
  assert.equal(handoff.profile.at(-1).concentration_mol_m3, 0.2);
  for (let i = 0; i < handoff.profile.length; i++) {
    const point = handoff.profile[i], x = i / (handoff.profile.length - 1);
    close(point.position_m, x * 2e-4);
    close(point.concentration_mol_m3, 0.2 * (1 - 1.2 * (1 - x * x) / 2));
  }
  const zero = handoffFromDemand({ ...FIXTURE, demand: 0 });
  assert.equal(zero.uptake_model, 'none');
  assert.equal(zero.vmax_mol_m3_s, null);
  assert.ok(zero.profile.every(point => point.concentration_mol_m3 === 0.2));
});

test('Krogh handoff is the critical planar limit, not the cylindrical profile', () => {
  const record = {
    settings: { diffusivityD_m2PerS: 2e-9, consumptionM_molPerM3S: 0.02, inletC0_molPerM3: 0.2, channelRadiusUm: 100 },
    parameterOrigin: 'hypothetical-controls',
  };
  const evaluated = evaluateVascularSupply(record);
  const handoff = handoffFromKrogh(record, { sourceRevision: REV, points: 41 });
  close(handoff.size_m, evaluated.computed.planarLimitUm * 1e-6);
  assert.equal(handoff.uptake_model, 'zero-order');
  assert.equal(handoff.vmax_mol_m3_s, 0.02);
  assert.equal(handoff.km_mol_m3, null);
  assert.equal(handoff.profile[0].concentration_mol_m3, 0);
  close(handoff.profile[20].concentration_mol_m3, 0.05);
  assert.equal(handoff.profile.at(-1).concentration_mol_m3, 0.2);
  const fromEvaluated = handoffFromKrogh(evaluated, { sourceRevision: REV, points: 41 });
  assert.deepEqual(fromEvaluated, handoff);
  const fromDemand = handoffFromSlab(oxygenProfile(2, 81), { sourceRevision: REV, size_m: handoff.size_m, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 });
  assert.equal(fromDemand.profile.length, handoff.profile.length);
  for (let i = 0; i < handoff.profile.length; i++) close(fromDemand.profile[i].concentration_mol_m3, handoff.profile[i].concentration_mol_m3, 1e-12);
});

test('serialization is deterministic, sorted and LF-terminated', () => {
  const a = handoffFromDemand(FIXTURE);
  const b = handoffFromDemand({ surface_concentration_mol_m3: 0.2, diffusion_m2_s: 2e-9, size_m: 2e-4, points: 41, demand: 1.2, sourceRevision: REV });
  assert.deepEqual(a, b);
  const textA = serializeOxygenHandoff(a), textB = serializeOxygenHandoff(b);
  assert.equal(textA, textB);
  assert.ok(textA.endsWith('\n'));
  assert.ok(!textA.endsWith('\n\n'));
  assert.ok(!textA.includes('\r'));
  assert.deepEqual(JSON.parse(textA), a);
  const sha256 = createHash('sha256').update(textA).digest('hex');
  assert.equal(sha256, 'ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d');
  assert.equal(Buffer.byteLength(textA), 1899);
});

test('the handoff has exactly the contract fields and fixed boundaries', () => {
  const handoff = handoffFromDemand(FIXTURE);
  assert.deepEqual(Object.keys(handoff).sort(), [
    'boundaries', 'diffusion_m2_s', 'geometry', 'km_mol_m3', 'profile', 'schema', 'size_m',
    'source_repo', 'source_revision', 'surface_concentration_mol_m3', 'synthetic', 'uptake_model',
    'vmax_mol_m3_s',
  ]);
  assert.equal(handoff.schema, OXYGEN_HANDOFF_SCHEMA);
  assert.equal(handoff.source_repo, 'bioprinting-workbench');
  assert.equal(handoff.geometry, 'slab');
  assert.equal(handoff.synthetic, true);
  assert.deepEqual(handoff.boundaries, OXYGEN_HANDOFF_BOUNDARIES);
  assert.deepEqual(handoff.boundaries, { not_a_pump_flow: true, not_a_calibration: true, threshold_not_hypoxia: true });
  assert.equal(handoff.source_revision, REV);
  for (const point of handoff.profile) assert.deepEqual(Object.keys(point).sort(), ['concentration_mol_m3', 'position_m']);
});

test('generic builder accepts an explicit michaelis-menten profile and rejects inconsistent uptake fields', () => {
  const base = {
    sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, uptake_model: 'michaelis-menten',
    vmax_mol_m3_s: 0.02, km_mol_m3: 0.01, surface_concentration_mol_m3: 0.2,
    profile: [
      { position_m: 0, concentration_mol_m3: 0.02 },
      { position_m: 1e-4, concentration_mol_m3: 0.1 },
      { position_m: 2e-4, concentration_mol_m3: 0.2 },
    ],
  };
  const handoff = buildOxygenHandoff(base);
  assert.equal(handoff.uptake_model, 'michaelis-menten');
  assert.equal(buildOxygenHandoff({ ...base, sourceRevision: 'a'.repeat(64) }).source_revision, 'a'.repeat(64));
  assert.equal(handoff.vmax_mol_m3_s, 0.02);
  assert.equal(handoff.km_mol_m3, 0.01);
  assert.throws(() => buildOxygenHandoff({ ...base, km_mol_m3: null }));
  assert.throws(() => buildOxygenHandoff({ ...base, uptake_model: 'zero-order' }));
  assert.throws(() => buildOxygenHandoff({ ...base, uptake_model: 'none' }));
});

test('rejects nonfinite, cyclic, forged and inconsistent inputs', () => {
  const base = {
    sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, uptake_model: 'zero-order',
    vmax_mol_m3_s: 0.012, km_mol_m3: null, surface_concentration_mol_m3: 0.2,
    profile: [
      { position_m: 0, concentration_mol_m3: 0.08 },
      { position_m: 1e-4, concentration_mol_m3: 0.11 },
      { position_m: 2e-4, concentration_mol_m3: 0.2 },
    ],
  };
  assert.doesNotThrow(() => buildOxygenHandoff(base));
  assert.equal(buildOxygenHandoff({ ...base, vmax_mol_m3_s: 0 }).vmax_mol_m3_s, 0);
  assert.equal(buildOxygenHandoff({ ...base, size_m: 2, profile: [{ position_m: 0, concentration_mol_m3: 0.08 }, { position_m: 2, concentration_mol_m3: 0.2 }] }).size_m, 2);
  const bad = [
    { ...base, sourceRevision: 'abc' },
    { ...base, sourceRevision: REV.toUpperCase() },
    { ...base, sourceRevision: 'g'.repeat(40) },
    { ...base, size_m: 0 },
    { ...base, size_m: -1 },
    { ...base, size_m: Infinity },
    { ...base, size_m: NaN },
    { ...base, diffusion_m2_s: 0 },
    { ...base, diffusion_m2_s: Infinity },
    { ...base, uptake_model: 'quadratic' },
    { ...base, uptake_model: 'none' },
    { ...base, uptake_model: 'none', vmax_mol_m3_s: null, km_mol_m3: 0.01 },
    { ...base, uptake_model: 'zero-order', km_mol_m3: 0.01 },
    { ...base, vmax_mol_m3_s: Infinity },
    { ...base, surface_concentration_mol_m3: -1 },
    { ...base, surface_concentration_mol_m3: NaN },
    { ...base, profile: [] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: 0.2 }, { position_m: 0, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: 0.2 }, { position_m: 2.1e-4, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: -1e-5, concentration_mol_m3: 0.2 }, { position_m: 2e-4, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: -0.1 }, { position_m: 2e-4, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: 0.2, extra: 1 }, { position_m: 2e-4, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: Infinity }, { position_m: 2e-4, concentration_mol_m3: 0.2 }] },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: 0.2 }, { position_m: 2e-4, concentration_mol_m3: 0.2, extra: 1 }] },
    { ...base, surface_concentration_mol_m3: 0.21 },
    { ...base, surface_concentration_mol_m3: 0.2 + Number.EPSILON },
    { ...base, profile: [{ position_m: 0, concentration_mol_m3: 0.12 }, { position_m: 1e-4, concentration_mol_m3: 0.11 }, { position_m: 2e-4, concentration_mol_m3: 0.2 }] },
    { ...base, extra: true },
  ];
  for (const input of bad) assert.throws(() => buildOxygenHandoff(input));
  const cyclic = structuredClone(base);
  cyclic.profile = [cyclic];
  assert.throws(() => buildOxygenHandoff(cyclic));
  const cyclicPoint = structuredClone(base);
  cyclicPoint.profile[0].position_m = cyclicPoint.profile;
  assert.throws(() => buildOxygenHandoff(cyclicPoint));
  assert.throws(() => handoffFromDemand({ ...FIXTURE, size_m: 0 }));
  assert.throws(() => handoffFromDemand({ ...FIXTURE, demand: 2.1 }));
  assert.throws(() => handoffFromDemand({ ...FIXTURE, surface_concentration_mol_m3: 0 }));
  const slab = oxygenProfile(1.2, 41);
  assert.doesNotThrow(() => handoffFromSlab(slab, { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 }));
  const forgedSlab = structuredClone(slab);
  forgedSlab.profile[10].concentration += 1e-6;
  assert.throws(() => handoffFromSlab(forgedSlab, { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 }));
  const forgedCenter = structuredClone(slab);
  forgedCenter.center += 1e-6;
  assert.throws(() => handoffFromSlab(forgedCenter, { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 }));
  const forgedBoundary = structuredClone(slab);
  forgedBoundary.boundary = 0.99;
  assert.throws(() => handoffFromSlab(forgedBoundary, { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 }));
  assert.throws(() => handoffFromSlab(slab, { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2, extra: 1 }));
  const record = {
    settings: { diffusivityD_m2PerS: 2e-9, consumptionM_molPerM3S: 0.02, inletC0_molPerM3: 0.2, channelRadiusUm: 100 },
    parameterOrigin: 'hypothetical-controls',
  };
  const evaluated = evaluateVascularSupply(record);
  const cyclicSlab = structuredClone(slab);
  cyclicSlab.center = cyclicSlab;
  assert.throws(() => handoffFromSlab(cyclicSlab, { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 }));
  const cyclicKrogh = structuredClone(evaluated);
  cyclicKrogh.notices = [cyclicKrogh];
  assert.throws(() => handoffFromKrogh(cyclicKrogh, { sourceRevision: REV }));
  const forgedKrogh = structuredClone(evaluated);
  forgedKrogh.computed.planarLimitUm += 1;
  assert.throws(() => handoffFromKrogh(forgedKrogh, { sourceRevision: REV }));
  assert.throws(() => handoffFromKrogh({ ...record, parameterOrigin: 'cited-fit' }, { sourceRevision: REV }));
  assert.throws(() => handoffFromKrogh({ ...record, extra: 1 }, { sourceRevision: REV }));
  assert.throws(() => handoffFromKrogh(record, { sourceRevision: REV, points: 41, extra: 1 }));
});

test('serializer re-validates provenance, boundaries and profile integrity', () => {
  const handoff = handoffFromDemand(FIXTURE);
  assert.doesNotThrow(() => serializeOxygenHandoff(handoff));
  for (const mutate of [
    h => { h.schema = 'synthetic-oxygen-profile/2'; },
    h => { h.source_repo = 'organoid-oxygen-lab'; },
    h => { h.source_revision = 'abc'; },
    h => { h.geometry = 'sphere'; },
    h => { h.synthetic = false; },
    h => { h.boundaries.not_a_pump_flow = false; },
    h => { delete h.boundaries.threshold_not_hypoxia; },
    h => { h.boundaries.extra = true; },
    h => { h.profile[3].position_m = h.profile[2].position_m; },
    h => { h.profile[0].position_m = 1e-6; },
    h => { h.profile.at(-1).position_m = 1.1e-4; },
    h => { h.profile[2].concentration_mol_m3 = -1; },
    h => { h.profile[2].concentration_mol_m3 = h.profile[1].concentration_mol_m3 - 0.001; },
    h => { h.profile.at(-1).concentration_mol_m3 = 0.19; },
    h => { h.surface_concentration_mol_m3 = 0.21; },
    h => { h.vmax_mol_m3_s = null; },
    h => { h.km_mol_m3 = 0.01; },
  ]) {
    const forged = structuredClone(handoff);
    mutate(forged);
    assert.throws(() => serializeOxygenHandoff(forged));
    assert.throws(() => validateOxygenHandoff(forged));
  }
});

test('missing or mismatched geometry, units, identity and provenance fields are rejected explicitly', () => {
  const valid = handoffFromDemand(FIXTURE);
  for (const key of Object.keys(valid)) {
    const handoff = structuredClone(valid);
    delete handoff[key];
    const missing = new RegExp(`missing required field\\(s\\): ${key}`);
    assert.throws(() => validateOxygenHandoff(handoff), missing);
    assert.throws(() => serializeOxygenHandoff(handoff), missing);
  }
  for (const geometry of ['sphere', 'Slab', '', null, 1]) {
    assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), geometry }), /geometry must be slab/);
  }
  assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), source_repo: 'organoid-oxygen-lab' }), /source_repo must be bioprinting-workbench/);
  assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), schema: 'synthetic-oxygen-profile/2' }), /Unknown oxygen handoff schema/);
  for (const source_revision of ['abc', 'A'.repeat(40), null, 12345]) {
    assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), source_revision }), /sourceRevision must be a full lowercase git HEAD hex string/);
  }
  for (const synthetic of [false, 'true', 1, null]) {
    assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), synthetic }), /must be marked synthetic: true/);
  }
  for (const size_m of [0, -2e-4]) {
    assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), size_m }), /size_m must be finite and > 0/);
  }
  for (const diffusion_m2_s of [0, -1]) {
    assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), diffusion_m2_s }), /diffusion_m2_s must be finite and > 0/);
  }
  assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), surface_concentration_mol_m3: -1 }), /surface_concentration_mol_m3 must be finite and >= 0/);
  for (const key of ['size_m', 'diffusion_m2_s', 'surface_concentration_mol_m3']) {
    for (const nonfinite of [NaN, Infinity]) {
      assert.throws(() => validateOxygenHandoff({ ...structuredClone(valid), [key]: nonfinite }), /Canonical JSON rejects nonfinite numbers/);
    }
  }
  const slab = oxygenProfile(1.2, 41);
  const envelope = { sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, surface_concentration_mol_m3: 0.2 };
  for (const units of ['dimensional', 'si', null]) {
    const forged = structuredClone(slab);
    forged.units = units;
    assert.throws(() => handoffFromSlab(forged, envelope), /dimensionless slab result/);
  }
  const undefinedUnits = structuredClone(slab);
  undefinedUnits.units = undefined;
  assert.throws(() => handoffFromSlab(undefinedUnits, envelope), /Canonical JSON rejects undefined values/);
  const unitless = structuredClone(slab);
  delete unitless.units;
  assert.throws(() => handoffFromSlab(unitless, envelope), /dimensionless slab result/);
  const builderInput = {
    sourceRevision: REV, size_m: 2e-4, diffusion_m2_s: 2e-9, uptake_model: 'zero-order',
    vmax_mol_m3_s: 0.012, km_mol_m3: null, surface_concentration_mol_m3: 0.2,
    profile: [{ position_m: 0, concentration_mol_m3: 0.08 }, { position_m: 2e-4, concentration_mol_m3: 0.2 }],
  };
  for (const key of ['sourceRevision', 'size_m', 'diffusion_m2_s', 'uptake_model', 'surface_concentration_mol_m3', 'profile']) {
    const input = { ...builderInput };
    delete input[key];
    assert.throws(() => buildOxygenHandoff(input), new RegExp(`missing required field\\(s\\): ${key}`));
  }
  for (const key of Object.keys(envelope)) {
    const options = { ...envelope };
    delete options[key];
    assert.throws(() => handoffFromSlab(slab, options), new RegExp(`missing required field\\(s\\): ${key}`));
  }
});

test('the committed slab exporter replays the pinned fixture bytes at the recorded revision', () => {
  const command = fileURLToPath(new URL('../scripts/export-slab-handoff.mjs', import.meta.url));
  const input = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
  assert.equal(createHash('sha256').update(readFileSync(input)).digest('hex'), '91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea');
  const replay = spawnSync(process.execPath, [command, input], { encoding: 'utf8' });
  assert.equal(replay.status, 0, replay.stderr);
  assert.equal(Buffer.byteLength(replay.stdout), 1899);
  assert.equal(createHash('sha256').update(replay.stdout, 'utf8').digest('hex'), 'ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d');
  assert.equal(replay.stdout, serializeOxygenHandoff(handoffFromDemand(FIXTURE)));
});
