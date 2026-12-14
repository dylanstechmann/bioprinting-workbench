import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CANONICAL_RESOURCES,
  PRINT_RUN_ESTIMATOR_SCHEMA,
  SETTLEMENT_CONTRIBUTION_SCHEMA,
  SETTLEMENT_DEFAULT_SITE,
  SETTLEMENT_GENERATED_BY,
  SETTLEMENT_REPO,
  SETTLEMENT_SCENARIO_ID,
  SETTLEMENT_SCENARIO_SHA256,
  SETTLEMENT_ZONE_ID,
  buildSettlementContribution,
  canonicalSettlementJson,
  canonicalSettlementJsonBytes,
  collectContributionErrors,
  defaultDailyPrintRunConfig,
  estimateDailyPrintRun,
  serializeSettlementContribution,
  validateDailyPrintRunConfig,
  validateSettlementContribution,
  validateSettlementScenario,
} from '../src/settlement-contribution.js';

const SCENARIO_PATH = fileURLToPath(new URL('../examples/settlement-001/scenario.json', import.meta.url));
const CONTRIBUTION_PATH = fileURLToPath(new URL('../examples/settlement-001/contribution.json', import.meta.url));
const KROGH_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/krogh-example-input.json', import.meta.url));
const SLAB_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
const EXPORT_CLI = fileURLToPath(new URL('../scripts/export-settlement-contribution.mjs', import.meta.url));
const KROGH_CLI = fileURLToPath(new URL('../scripts/export-krogh-handoff.mjs', import.meta.url));
const SLAB_CLI = fileURLToPath(new URL('../scripts/export-slab-handoff.mjs', import.meta.url));

const PINNED_SCENARIO_BYTES = 6432;
const PINNED_SCENARIO_SHA256 = '7f0afd3e4553a3ba2560fba8256aba6ba68c4c8fb0c75b495e51cb2317f73e00';
const PINNED_CONTRIBUTION_BYTES = 10026;
const PINNED_CONTRIBUTION_SHA256 = '386c15016ca5c5c75fc56021ab6cf10c99fe2c5b30675c04ccb9985c12bccbe8';
const PINNED_KROGH_INPUT_SHA256 = '0c0a41dc07e82f78eac6d7b949e63e020bbcea0d69c4a1d8da2fa452fbe76945';
const PINNED_KROGH_HANDOFF_BYTES = 3442;
const PINNED_KROGH_HANDOFF_SHA256 = '4987c8a033a28d090216ac64ec8dcd5bcdba82b38208d32cee6da96f1b1baa26';
const PINNED_KROGH_REV = '5a590e3d81b0d6dea43f5d6fd8607bfdce682b5e';
const PINNED_SLAB_INPUT_SHA256 = '91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea';
const PINNED_SLAB_HANDOFF_BYTES = 1899;
const PINNED_SLAB_HANDOFF_SHA256 = 'ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('vendored settlement-001 scenario.json matches pinned bytes and SHA-256', () => {
  const raw = readFileSync(SCENARIO_PATH);
  assert.equal(raw.length, PINNED_SCENARIO_BYTES);
  assert.equal(sha256(raw), PINNED_SCENARIO_SHA256);
  assert.equal(SETTLEMENT_SCENARIO_SHA256, PINNED_SCENARIO_SHA256);
  const text = raw.toString('utf8');
  assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
  assert.ok(!text.includes('\r'));
  const scenario = validateSettlementScenario(JSON.parse(text));
  assert.equal(scenario.scenario_id, SETTLEMENT_SCENARIO_ID);
  assert.equal(scenario.default_site, SETTLEMENT_DEFAULT_SITE);
  assert.deepEqual(scenario.resources, [...CANONICAL_RESOURCES]);
});

test('canonicalSettlementJson matches Python indented sorted-key JSON rules', () => {
  // Include numeric-looking keys ("10", "2") to verify lexicographic sorting ("10" < "2" < "a")
  // rather than JS Object.keys integer-index order ("2" < "10" < "a").
  const sampleA = {
    z: [
      { b: 1, a: -0, emptyArr: [], emptyObj: {} },
      'µm-utf8-preserved',
    ],
    a: { '2': 'two', '10': 'ten', alpha: true, none: null },
  };
  const sampleB = {
    a: { none: null, alpha: true, '10': 'ten', '2': 'two' },
    z: [
      { emptyObj: {}, emptyArr: [], a: 0, b: 1 },
      'µm-utf8-preserved',
    ],
  };
  const expected =
    '{\n' +
    '  "a": {\n' +
    '    "10": "ten",\n' +
    '    "2": "two",\n' +
    '    "alpha": true,\n' +
    '    "none": null\n' +
    '  },\n' +
    '  "z": [\n' +
    '    {\n' +
    '      "a": 0,\n' +
    '      "b": 1,\n' +
    '      "emptyArr": [],\n' +
    '      "emptyObj": {}\n' +
    '    },\n' +
    '    "µm-utf8-preserved"\n' +
    '  ]\n' +
    '}\n';
  assert.equal(canonicalSettlementJson(sampleA), expected);
  assert.equal(canonicalSettlementJson(sampleB), expected);
  assert.deepEqual(canonicalSettlementJsonBytes(sampleA), new TextEncoder().encode(expected));

  const cyclic = { a: 1 };
  cyclic.self = cyclic;
  assert.throws(() => canonicalSettlementJson(cyclic), /cycles/);
  assert.throws(() => canonicalSettlementJson({ bad: NaN }), /nonfinite/);
  assert.throws(() => canonicalSettlementJson({ bad: Infinity }), /nonfinite/);
  assert.throws(() => canonicalSettlementJson({ bad: undefined }), /undefined/);
  assert.throws(() => canonicalSettlementJson({ constructor: 'x' }), /constructor/);
  assert.throws(() => canonicalSettlementJson({ bad: new Date() }), /exotic/);
  const sparse = [1, , 3]; // eslint-disable-line no-sparse-arrays
  assert.throws(() => canonicalSettlementJson(sparse), /sparse/);
});

test('estimateDailyPrintRun links Krogh vascular supply and nozzle shear to synthetic daily resources', () => {
  const kroghFixture = JSON.parse(readFileSync(KROGH_FIXTURE_PATH, 'utf8'));
  const baseConfig = defaultDailyPrintRunConfig(kroghFixture);
  const base = estimateDailyPrintRun(baseConfig);

  assert.equal(base.schema, PRINT_RUN_ESTIMATOR_SCHEMA);
  assert.equal(base.synthetic, true);
  assert.equal(base.calibrated, false);
  assert.equal(base.kroghSummary.status, 'explored');
  assert.equal(base.kroghSummary.planarLimitUm, 200);
  assert.ok(Math.abs(base.kroghSummary.kroghCriticalRadiusUm - 268.201768) < 1e-5);
  assert.ok(base.kroghSummary.channelVoidFraction > 0.13 && base.kroghSummary.channelVoidFraction < 0.15);
  assert.equal(base.nozzleShearCheck.laminarAssumptionHolds, true);
  assert.equal(base.nozzleShearCheck.densityKgPerM3, 1000);
  assert.equal(base.daily.consumablesBioinkKgPerDay, 0.023543);
  assert.equal(base.daily.electricityKwhPerDay, 4.701548);
  assert.equal(base.daily.crewHoursPerDay, 2);
  assert.equal(base.daily.robotHoursPerDay, 1.284755);

  // Higher metabolic consumption shrinks Krogh critical radius -> raises channel void fraction ->
  // raises deposited sacrificial ink fraction, bioink mass, print time, bench energy, and robot tending.
  const denserChannelsConfig = structuredClone(baseConfig);
  denserChannelsConfig.vascularSupply.settings.consumptionM_molPerM3S = 0.04;
  const denser = estimateDailyPrintRun(denserChannelsConfig);
  assert.ok(denser.kroghSummary.kroghCriticalRadiusUm < base.kroghSummary.kroghCriticalRadiusUm);
  assert.ok(denser.kroghSummary.channelVoidFraction > base.kroghSummary.channelVoidFraction);
  assert.ok(denser.daily.consumablesBioinkKgPerDay > base.daily.consumablesBioinkKgPerDay);
  assert.ok(denser.daily.activePrintHoursPerDay > base.daily.activePrintHoursPerDay);
  assert.ok(denser.daily.electricityKwhPerDay > base.daily.electricityKwhPerDay);
  assert.ok(denser.daily.robotHoursPerDay > base.daily.robotHoursPerDay);

  // Tiny consumption is honestly reported as not-limiting-at-scale with zero forced channel void fraction.
  const tinyConfig = structuredClone(baseConfig);
  tinyConfig.vascularSupply.settings.consumptionM_molPerM3S = 1e-6;
  const tiny = estimateDailyPrintRun(tinyConfig);
  assert.equal(tiny.kroghSummary.status, 'not-limiting-at-scale');
  assert.equal(tiny.kroghSummary.kroghCriticalRadiusUm, null);
  assert.equal(tiny.kroghSummary.channelVoidFraction, 0);

  // Increasing prints/day increases all daily resource demands monotonically.
  const doublePrintsConfig = structuredClone(baseConfig);
  doublePrintsConfig.construct.printsPerDay = 12;
  const doubled = estimateDailyPrintRun(doublePrintsConfig);
  assert.ok(doubled.daily.consumablesBioinkKgPerDay > base.daily.consumablesBioinkKgPerDay);
  assert.ok(doubled.daily.electricityKwhPerDay > base.daily.electricityKwhPerDay);
  assert.ok(doubled.daily.crewHoursPerDay > base.daily.crewHoursPerDay);
  assert.ok(doubled.daily.robotHoursPerDay > base.daily.robotHoursPerDay);

  // Invalid estimator configs are rejected.
  assert.throws(() => validateDailyPrintRunConfig({ ...baseConfig, extra: true }));
  assert.throws(() => validateDailyPrintRunConfig({
    ...baseConfig,
    construct: { ...baseConfig.construct, printsPerDay: 2.5 },
  }), /integer/);
  assert.throws(() => validateDailyPrintRunConfig({
    ...baseConfig,
    construct: { ...baseConfig.construct, widthMm: 0 },
  }));
});

test('committed contribution.json and CLI replay match pinned bytes, SHA-256, and schema invariants', () => {
  const scenarioRaw = readFileSync(SCENARIO_PATH);
  const scenario = validateSettlementScenario(JSON.parse(scenarioRaw.toString('utf8')));
  const kroghRecord = JSON.parse(readFileSync(KROGH_FIXTURE_PATH, 'utf8'));

  const committedRaw = readFileSync(CONTRIBUTION_PATH);
  const committedText = committedRaw.toString('utf8');
  assert.equal(committedRaw.length, PINNED_CONTRIBUTION_BYTES);
  assert.equal(sha256(committedRaw), PINNED_CONTRIBUTION_SHA256);
  assert.ok(committedText.endsWith('\n') && !committedText.endsWith('\n\n'));
  assert.ok(!committedText.includes('\r'));

  // Module serialization matches committed bytes exactly.
  const built = buildSettlementContribution({
    scenario,
    scenarioSha256: PINNED_SCENARIO_SHA256,
    kroghRecord,
    generatedBy: SETTLEMENT_GENERATED_BY,
  });
  const serialized = serializeSettlementContribution(built, scenario, PINNED_SCENARIO_SHA256);
  assert.equal(serialized, committedText);

  // CLI stdout mode reproduces byte-exact output.
  const stdoutRun = spawnSync(process.execPath, [EXPORT_CLI], { encoding: 'utf8' });
  assert.equal(stdoutRun.status, 0, stdoutRun.stderr);
  assert.equal(stdoutRun.stdout, committedText);
  assert.equal(Buffer.byteLength(stdoutRun.stdout, 'utf8'), PINNED_CONTRIBUTION_BYTES);
  assert.equal(sha256(Buffer.from(stdoutRun.stdout, 'utf8')), PINNED_CONTRIBUTION_SHA256);

  // CLI --out mode writes byte-exact output and refuses symlink targets.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-'));
  try {
    const outFile = join(dir, 'nested', 'contribution.json');
    const fileRun = spawnSync(process.execPath, [EXPORT_CLI, '--out', outFile], { encoding: 'utf8' });
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.match(fileRun.stdout, new RegExp(PINNED_CONTRIBUTION_SHA256));
    assert.deepEqual(readFileSync(outFile), committedRaw);

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    const symlinkRun = spawnSync(process.execPath, [EXPORT_CLI, '--out', linkFile], { encoding: 'utf8' });
    assert.equal(symlinkRun.status, 1);
    assert.equal(symlinkRun.stdout, '');
    assert.match(symlinkRun.stderr, /symlink/i);

    for (const badArgs of [['--unknown'], ['--out'], ['--out', outFile, '--out', outFile], ['positional']]) {
      const badRun = spawnSync(process.execPath, [EXPORT_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.equal(badRun.stdout, '');
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // Schema & domain invariants on committed contribution.json.
  const parsed = validateSettlementContribution(JSON.parse(committedText), scenario, PINNED_SCENARIO_SHA256);
  assert.equal(parsed.schema, SETTLEMENT_CONTRIBUTION_SCHEMA);
  assert.equal(parsed.scenario_id, SETTLEMENT_SCENARIO_ID);
  assert.equal(parsed.scenario_sha256, PINNED_SCENARIO_SHA256);
  assert.equal(parsed.repo, SETTLEMENT_REPO);
  assert.equal(parsed.zone_id, SETTLEMENT_ZONE_ID);
  assert.equal(parsed.site, SETTLEMENT_DEFAULT_SITE);
  assert.equal(parsed.synthetic, true);
  assert.equal(parsed.generated_by, SETTLEMENT_GENERATED_BY);

  // All 9 canonical resources covered; strict status/value parity; exact expected status breakdown.
  assert.equal(parsed.resources.length, CANONICAL_RESOURCES.length);
  assert.deepEqual(parsed.resources.map(r => r.resource), [...CANONICAL_RESOURCES]);
  const byStatus = { derived: [], declared_assumption: [], not_assessed: [] };
  for (const r of parsed.resources) {
    byStatus[r.status].push(r.resource);
    if (r.status === 'not_assessed') {
      assert.equal(r.value, null);
    } else {
      assert.equal(typeof r.value, 'number');
      assert.ok(Number.isFinite(r.value) && r.value >= 0);
    }
  }
  assert.deepEqual(byStatus.derived, ['consumables_kg_per_day']);
  assert.deepEqual(byStatus.declared_assumption, [
    'electricity_kwh_per_day',
    'crew_hours_per_day',
    'robot_hours_per_day',
  ]);
  assert.deepEqual(byStatus.not_assessed, [
    'water_l_per_day',
    'floor_area_m2',
    'drone_flight_minutes_per_day',
    'oxygen_kg_per_day',
    'food_kcal_per_day',
  ]);

  // Required services declared with expected directions and counterpart zones.
  const svcKey = s => `${s.direction}:${s.service_id}:${s.counterpart_zone}`;
  assert.deepEqual(parsed.services.map(svcKey), [
    'provides:tissue_model_research:medical-research',
    'needs:oxygen_transport_modeling:bio-lab',
    'needs:organoid_phenotype_readout:bio-lab',
    'needs:robot_labor:robotics-bay',
    'needs:power_and_water_utilities:life-support',
    'needs:evidence_desk:medical-research',
  ]);

  // Gates preserve unresolved BG-001..015 and sustainability=not_assessed boundaries.
  assert.ok(parsed.gates.some(g => /BG-001\.\.015.*UNRESOLVED/.test(g)));
  assert.ok(parsed.gates.some(g => /Sustainability.*not_assessed/i.test(g)));
  assert.ok(parsed.gates.some(g => /No biological validation/.test(g)));
});

test('validateSettlementContribution rejects tampered schema, resources, services, dependencies, and gates', () => {
  const scenario = validateSettlementScenario(JSON.parse(readFileSync(SCENARIO_PATH, 'utf8')));
  const valid = JSON.parse(readFileSync(CONTRIBUTION_PATH, 'utf8'));
  assert.deepEqual(collectContributionErrors(valid, scenario, PINNED_SCENARIO_SHA256), []);

  const mutations = [
    c => { c.schema = 'settlement-contribution/2'; },
    c => { c.scenario_id = 'settlement-999'; },
    c => { c.scenario_sha256 = '0'.repeat(64); },
    c => { c.synthetic = false; },
    c => { c.repo = 'organoid-oxygen-lab'; c.zone_id = 'life-support'; },
    c => { c.site = 'jupiter-orbit'; },
    c => { c.extra_key = true; },
    c => { delete c.generated_by; },
    c => { c.resources.pop(); },
    c => { c.resources.push(structuredClone(c.resources[0])); },
    c => { c.resources.find(r => r.status === 'not_assessed').value = 0; },
    c => { c.resources.find(r => r.status === 'derived').value = null; },
    c => { c.resources.find(r => r.status === 'derived').value = -1; },
    c => { c.services[0].service_id = 'invalid_custom_service'; },
    c => { c.services[0].counterpart_zone = 'nonexistent-zone'; },
    c => { c.services[0].status = 'certified'; },
    c => { c.services.push(structuredClone(c.services[0])); },
    c => { c.dependencies.push(structuredClone(c.dependencies[0])); },
    c => { c.dependencies[0].extra = 1; },
    c => { c.gates.push(c.gates[0]); },
    c => { c.gates.push('   '); },
  ];
  for (const mutate of mutations) {
    const tampered = structuredClone(valid);
    mutate(tampered);
    assert.throws(() => validateSettlementContribution(tampered, scenario, PINNED_SCENARIO_SHA256));
  }
});

test('existing Krogh and slab oxygen handoff pins remain byte-identical', () => {
  assert.equal(sha256(readFileSync(KROGH_FIXTURE_PATH)), PINNED_KROGH_INPUT_SHA256);
  const kroghRun = spawnSync(
    process.execPath,
    [KROGH_CLI, KROGH_FIXTURE_PATH, '--source-revision', PINNED_KROGH_REV],
    { encoding: 'utf8' },
  );
  assert.equal(kroghRun.status, 0, kroghRun.stderr);
  assert.equal(Buffer.byteLength(kroghRun.stdout, 'utf8'), PINNED_KROGH_HANDOFF_BYTES);
  assert.equal(sha256(Buffer.from(kroghRun.stdout, 'utf8')), PINNED_KROGH_HANDOFF_SHA256);

  assert.equal(sha256(readFileSync(SLAB_FIXTURE_PATH)), PINNED_SLAB_INPUT_SHA256);
  const slabRun = spawnSync(process.execPath, [SLAB_CLI, SLAB_FIXTURE_PATH], { encoding: 'utf8' });
  assert.equal(slabRun.status, 0, slabRun.stderr);
  assert.equal(Buffer.byteLength(slabRun.stdout, 'utf8'), PINNED_SLAB_HANDOFF_BYTES);
  assert.equal(sha256(Buffer.from(slabRun.stdout, 'utf8')), PINNED_SLAB_HANDOFF_SHA256);
});
