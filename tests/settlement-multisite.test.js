import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_RESOURCES } from '../src/settlement-contribution.js';
import {
  MULTISITE_SCHEDULER_SCHEMA,
  SETTLEMENT_DESK_HANDOFF_SCHEMA,
  SETTLEMENT_V2_CONTRIBUTION_SCHEMA,
  SETTLEMENT_V2_GENERATED_BY,
  SETTLEMENT_V2_SCENARIO_ID,
  SETTLEMENT_V2_SCENARIO_SCHEMA,
  SETTLEMENT_V2_SCENARIO_SHA256,
  buildSettlementContributionV2,
  buildSettlementDeskHandoff,
  collectContributionV2Errors,
  collectDeskHandoffErrors,
  collectScenarioV2Errors,
  getBioLabSitePreset,
  scheduleAllBioLabSites,
  scheduleBioLabSite,
  serializeSettlementContributionV2,
  serializeSettlementDeskHandoff,
  validateSettlementContributionV2,
  validateSettlementDeskHandoff,
  validateSettlementScenarioV2,
} from '../src/settlement-multisite.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const MULTISITE_SRC_PATH = fileURLToPath(new URL('../src/settlement-multisite.js', import.meta.url));
const SCENARIO_V2_PATH = fileURLToPath(new URL('../examples/settlement-002/scenario.json', import.meta.url));
const CONTRIBUTION_V2_PATH = fileURLToPath(new URL('../examples/settlement-002/contribution.json', import.meta.url));
const DESK_HANDOFF_PATH = fileURLToPath(new URL('../examples/settlement-002/desk-handoff.json', import.meta.url));
const SCENARIO_V1_PATH = fileURLToPath(new URL('../examples/settlement-001/scenario.json', import.meta.url));
const CONTRIBUTION_V1_PATH = fileURLToPath(new URL('../examples/settlement-001/contribution.json', import.meta.url));
const KROGH_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/krogh-example-input.json', import.meta.url));
const SLAB_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
const EXPORT_V2_CLI = fileURLToPath(new URL('../scripts/export-settlement-002.mjs', import.meta.url));

const PINNED_SCENARIO_V2_BYTES = 9129;
const PINNED_SCENARIO_V2_SHA256 = '6ea84242c01b3dfdb44ce62723e6de99651c0ccab531f7f120cfd0ea1b35e9ea';
const PINNED_CONTRIBUTION_V2_BYTES = 46459;
const PINNED_CONTRIBUTION_V2_SHA256 = '99ec404b70c1f9d4aaa83522f1fc1fab930e322ff9ce7e3559a2e97ec8bf8d57';
const PINNED_DESK_HANDOFF_BYTES = 3445;
const PINNED_DESK_HANDOFF_SHA256 = 'fb164ff1811960b9cdee932cb393d420ad0e5445eaf37fc2c2923c3fa6cc28a0';

const PINNED_SCENARIO_V1_BYTES = 6432;
const PINNED_SCENARIO_V1_SHA256 = '7f0afd3e4553a3ba2560fba8256aba6ba68c4c8fb0c75b495e51cb2317f73e00';
const PINNED_CONTRIBUTION_V1_BYTES = 10026;
const PINNED_CONTRIBUTION_V1_SHA256 = '386c15016ca5c5c75fc56021ab6cf10c99fe2c5b30675c04ccb9985c12bccbe8';
const PINNED_KROGH_INPUT_SHA256 = '0c0a41dc07e82f78eac6d7b949e63e020bbcea0d69c4a1d8da2fa452fbe76945';
const PINNED_SLAB_INPUT_SHA256 = '91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea';

const EXPECTED_SORTED_SITE_IDS = [
  'earth-subsurface',
  'earth-underwater',
  'mars-subsurface',
  'moon-subsurface',
  'orbital-station',
  'satellite-platform',
  'sky-island',
];

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('src/settlement-multisite.js is pure browser-safe ESM with zero node:* imports', () => {
  const source = readFileSync(MULTISITE_SRC_PATH, 'utf8');
  assert.doesNotMatch(source, /['"]node:/);
  assert.doesNotMatch(source, /\brequire\s*\(/);
});

test('vendored settlement-002 scenario.json matches pinned bytes, SHA-256, and v2 schema', () => {
  const raw = readFileSync(SCENARIO_V2_PATH);
  assert.equal(raw.length, PINNED_SCENARIO_V2_BYTES);
  assert.equal(sha256(raw), PINNED_SCENARIO_V2_SHA256);
  assert.equal(SETTLEMENT_V2_SCENARIO_SHA256, PINNED_SCENARIO_V2_SHA256);
  const text = raw.toString('utf8');
  assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
  assert.ok(!text.includes('\r'));

  const scenario = validateSettlementScenarioV2(JSON.parse(text));
  assert.equal(scenario.schema, SETTLEMENT_V2_SCENARIO_SCHEMA);
  assert.equal(scenario.scenario_id, SETTLEMENT_V2_SCENARIO_ID);
  assert.equal(scenario.sites.length, 7);
  assert.deepEqual(
    scenario.sites.map(s => s.site_id).sort(),
    EXPECTED_SORTED_SITE_IDS,
  );
  assert.deepEqual(scenario.resources, [...CANONICAL_RESOURCES]);
  assert.ok(scenario.deferred_sites.some(d => d.site_id === 'deep-space-ship' && d.status === 'deferred'));
});

test('7-site bio-lab batch and humanoid-tending scheduler models gravity, containment, and cadence across all 7 sites', () => {
  const scenario = validateSettlementScenarioV2(JSON.parse(readFileSync(SCENARIO_V2_PATH, 'utf8')));
  const kroghRecord = JSON.parse(readFileSync(KROGH_FIXTURE_PATH, 'utf8'));

  const schedule = scheduleAllBioLabSites(scenario, kroghRecord);
  assert.equal(schedule.schema, MULTISITE_SCHEDULER_SCHEMA);
  assert.equal(schedule.scenario_id, SETTLEMENT_V2_SCENARIO_ID);
  assert.equal(schedule.synthetic, true);
  assert.equal(schedule.calibrated, false);
  assert.deepEqual(schedule.sites.map(s => s.site_id), EXPECTED_SORTED_SITE_IDS);

  const byId = new Map(schedule.sites.map(s => [s.site_id, s]));

  // earth-subsurface matches settlement-001 baseline exactly.
  const earth = byId.get('earth-subsurface');
  assert.equal(earth.applicability, 'applicable');
  assert.equal(earth.printsPerDay, 6);
  assert.equal(earth.daily.consumablesBioinkKgPerDay, 0.023543);
  assert.equal(earth.daily.electricityKwhPerDay, 4.701548);
  assert.equal(earth.daily.crewHoursPerDay, 2);
  assert.equal(earth.daily.robotHoursPerDay, 1.284755);

  // moon-subsurface & mars-subsurface: 4 prints/day pressurized glovebox; 0.165 g lunar has larger purge/dwell overhead than 0.38 g martian.
  const moon = byId.get('moon-subsurface');
  const mars = byId.get('mars-subsurface');
  assert.equal(moon.applicability, 'limited_envelope');
  assert.equal(mars.applicability, 'limited_envelope');
  assert.equal(moon.printsPerDay, 4);
  assert.equal(mars.printsPerDay, 4);
  assert.ok(moon.daily.consumablesBioinkKgPerDay > mars.daily.consumablesBioinkKgPerDay);
  assert.ok(moon.daily.consumablesBioinkKgPerDay < earth.daily.consumablesBioinkKgPerDay);
  assert.ok(moon.daily.activePrintHoursPerDay > mars.daily.activePrintHoursPerDay);
  assert.ok(moon.daily.electricityKwhPerDay > mars.daily.electricityKwhPerDay);

  // earth-underwater & sky-island: compact 3-print/day benchtop cadence; sky-island adds modest incubator thermal margin.
  const underwater = byId.get('earth-underwater');
  const sky = byId.get('sky-island');
  assert.equal(underwater.applicability, 'limited_envelope');
  assert.equal(sky.applicability, 'limited_envelope');
  assert.equal(underwater.printsPerDay, 3);
  assert.equal(sky.printsPerDay, 3);
  assert.equal(underwater.daily.consumablesBioinkKgPerDay, sky.daily.consumablesBioinkKgPerDay);
  assert.ok(sky.daily.electricityKwhPerDay > underwater.daily.electricityKwhPerDay);
  assert.equal(underwater.daily.crewHoursPerDay, sky.daily.crewHoursPerDay);

  // orbital-station: 2-print/day microgravity extrusion/scaffold-only experimental cadence with anchored manipulator tending.
  const orbital = byId.get('orbital-station');
  assert.equal(orbital.applicability, 'limited_envelope');
  assert.equal(orbital.printsPerDay, 2);
  assert.equal(orbital.robot_tending_mode, 'anchored_articulated_glovebox_manipulator_only');
  assert.ok(orbital.daily.consumablesBioinkKgPerDay > 0 && orbital.daily.consumablesBioinkKgPerDay < underwater.daily.consumablesBioinkKgPerDay);
  assert.ok(orbital.daily.robotHoursPerDay > 0 && orbital.daily.robotHoursPerDay < underwater.daily.robotHoursPerDay);

  // satellite-platform: uncrewed platform, not_applicable, 0 prints/day and zero bench demand.
  const sat = byId.get('satellite-platform');
  assert.equal(sat.applicability, 'not_applicable');
  assert.equal(sat.printsPerDay, 0);
  assert.equal(sat.printRun, null);
  assert.equal(sat.daily.consumablesBioinkKgPerDay, 0);
  assert.equal(sat.daily.electricityKwhPerDay, 0);
  assert.equal(sat.daily.crewHoursPerDay, 0);
  assert.equal(sat.daily.robotHoursPerDay, 0);

  // Overrides work on active sites and reject invalid/not_applicable usage.
  const marsMeta = scenario.sites.find(s => s.site_id === 'mars-subsurface');
  const marsBoost = scheduleBioLabSite(marsMeta, kroghRecord, { construct: { printsPerDay: 5 } });
  assert.equal(marsBoost.printsPerDay, 5);
  assert.ok(marsBoost.daily.consumablesBioinkKgPerDay > mars.daily.consumablesBioinkKgPerDay);

  const satMeta = scenario.sites.find(s => s.site_id === 'satellite-platform');
  assert.throws(() => scheduleBioLabSite(satMeta, kroghRecord, { construct: { printsPerDay: 1 } }), /not_applicable/);
  assert.throws(() => getBioLabSitePreset('deep-space-ship'), /Unknown/);
});

test('committed settlement-002 contribution.json, desk-handoff.json, and CLI replay match pinned bytes, SHA-256, and invariants', () => {
  const scenario = validateSettlementScenarioV2(JSON.parse(readFileSync(SCENARIO_V2_PATH, 'utf8')));
  const kroghRecord = JSON.parse(readFileSync(KROGH_FIXTURE_PATH, 'utf8'));

  const contribRaw = readFileSync(CONTRIBUTION_V2_PATH);
  const contribText = contribRaw.toString('utf8');
  assert.equal(contribRaw.length, PINNED_CONTRIBUTION_V2_BYTES);
  assert.equal(sha256(contribRaw), PINNED_CONTRIBUTION_V2_SHA256);
  assert.ok(contribText.endsWith('\n') && !contribText.endsWith('\n\n'));
  assert.ok(!contribText.includes('\r'));

  const deskRaw = readFileSync(DESK_HANDOFF_PATH);
  const deskText = deskRaw.toString('utf8');
  assert.equal(deskRaw.length, PINNED_DESK_HANDOFF_BYTES);
  assert.equal(sha256(deskRaw), PINNED_DESK_HANDOFF_SHA256);
  assert.ok(deskText.endsWith('\n') && !deskText.endsWith('\n\n'));
  assert.ok(!deskText.includes('\r'));

  // Direct module serialization matches committed contribution.json byte-exact.
  const built = buildSettlementContributionV2({
    scenario,
    scenarioSha256: PINNED_SCENARIO_V2_SHA256,
    kroghRecord,
    generatedBy: SETTLEMENT_V2_GENERATED_BY,
  });
  assert.equal(serializeSettlementContributionV2(built, scenario, PINNED_SCENARIO_V2_SHA256), contribText);

  // CLI stdout mode reproduces contribution.json byte-exact.
  const stdoutRun = spawnSync(process.execPath, [EXPORT_V2_CLI], { encoding: 'utf8' });
  assert.equal(stdoutRun.status, 0, stdoutRun.stderr);
  assert.equal(stdoutRun.stdout, contribText);

  // CLI --out + --desk-out writes both files byte-exact and rejects symlinks / bad args.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-002-'));
  try {
    const outFile = join(dir, 'nested', 'contribution.json');
    const deskFile = join(dir, 'nested', 'desk-handoff.json');
    const fileRun = spawnSync(
      process.execPath,
      [EXPORT_V2_CLI, '--out', outFile, '--desk-out', deskFile],
      { encoding: 'utf8' },
    );
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.match(fileRun.stdout, new RegExp(PINNED_CONTRIBUTION_V2_SHA256));
    assert.match(fileRun.stdout, new RegExp(PINNED_DESK_HANDOFF_SHA256));
    assert.deepEqual(readFileSync(outFile), contribRaw);
    assert.deepEqual(readFileSync(deskFile), deskRaw);

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    for (const flag of ['--out', '--desk-out']) {
      const symRun = spawnSync(process.execPath, [EXPORT_V2_CLI, flag, linkFile], { encoding: 'utf8' });
      assert.equal(symRun.status, 1);
      assert.equal(symRun.stdout, '');
      assert.match(symRun.stderr, /symlink/i);
    }

    for (const badArgs of [
      ['--unknown'],
      ['--out'],
      ['--desk-out'],
      ['--out', outFile, '--out', outFile],
      ['--desk-out', deskFile, '--desk-out', deskFile],
      ['positional'],
    ]) {
      const badRun = spawnSync(process.execPath, [EXPORT_V2_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.equal(badRun.stdout, '');
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // Contribution v2 schema & 7-site domain invariants.
  const parsed = validateSettlementContributionV2(
    JSON.parse(contribText),
    scenario,
    PINNED_SCENARIO_V2_SHA256,
  );
  assert.equal(parsed.schema, SETTLEMENT_V2_CONTRIBUTION_SCHEMA);
  assert.equal(parsed.scenario_id, SETTLEMENT_V2_SCENARIO_ID);
  assert.equal(parsed.scenario_sha256, PINNED_SCENARIO_V2_SHA256);
  assert.equal(parsed.repo, 'bioprinting-workbench');
  assert.equal(parsed.zone_id, 'bio-lab');
  assert.equal(parsed.synthetic, true);
  assert.equal(parsed.generated_by, SETTLEMENT_V2_GENERATED_BY);
  assert.deepEqual(parsed.site_profiles.map(sp => sp.site_id), EXPECTED_SORTED_SITE_IDS);

  const appCounts = { applicable: 0, limited_envelope: 0, not_applicable: 0 };
  for (const sp of parsed.site_profiles) {
    appCounts[sp.applicability]++;
    assert.equal(sp.resources.length, CANONICAL_RESOURCES.length);
    assert.deepEqual(sp.resources.map(r => r.resource), [...CANONICAL_RESOURCES]);
    const byStatus = { derived: [], declared_assumption: [], not_assessed: [] };
    for (const r of sp.resources) {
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
  }
  assert.deepEqual(appCounts, { applicable: 1, limited_envelope: 5, not_applicable: 1 });

  const svcKey = s => `${s.direction}:${s.service_id}:${s.counterpart_zone}:${s.status}`;
  assert.deepEqual(parsed.services.map(svcKey), [
    'provides:tissue_model_research:medical-research:derived',
    'needs:oxygen_transport_modeling:bio-lab:derived',
    'needs:organoid_phenotype_readout:bio-lab:planned',
    'needs:robot_labor:robotics-bay:declared_assumption',
    'needs:power_and_water_utilities:life-support:declared_assumption',
    'needs:evidence_desk:medical-research:evidence_only',
  ]);

  assert.ok(parsed.gates.some(g => /BG-001\.\.015.*UNRESOLVED/.test(g)));
  assert.ok(parsed.gates.some(g => /Sustainability.*not_assessed/i.test(g)));
  assert.ok(parsed.gates.some(g => /deep-space-ship.*deferred/i.test(g)));
  assert.ok(parsed.gates.some(g => /No biological validation/.test(g)));

  // Research Desk handoff schema, non-confirmatory guards, and on-disk pinned artifact verification.
  const desk = validateSettlementDeskHandoff(JSON.parse(deskText));
  assert.equal(desk.schema, SETTLEMENT_DESK_HANDOFF_SCHEMA);
  assert.equal(desk.scenario_id, SETTLEMENT_V2_SCENARIO_ID);
  assert.equal(desk.repo, 'bioprinting-workbench');
  assert.equal(desk.zone_id, 'bio-lab');
  assert.equal(desk.service_id, 'tissue_model_research');
  assert.equal(desk.synthetic, true);
  assert.equal(desk.scientific_review, 'unrecorded_in_catalog');
  assert.equal(desk.confirmatory_claim_allowed, false);
  assert.equal(desk.generated_by, SETTLEMENT_V2_GENERATED_BY);
  assert.deepEqual(desk.open_gates, parsed.gates);

  const pinnedPaths = desk.pinned_artifacts.map(a => a.path);
  assert.deepEqual(pinnedPaths, [...pinnedPaths].sort());
  for (const requiredPath of [
    'examples/settlement-002/contribution.json',
    'examples/settlement-002/scenario.json',
    'examples/settlement-001/contribution.json',
    'tests/fixtures/oxygen-handoff/krogh-example-input.json',
    'tests/fixtures/oxygen-handoff/example-input.json',
  ]) {
    assert.ok(pinnedPaths.includes(requiredPath), `desk-handoff missing ${requiredPath}`);
  }
  for (const art of desk.pinned_artifacts) {
    const fileBytes = readFileSync(resolve(REPO_ROOT, art.path));
    assert.equal(fileBytes.length, art.bytes, `${art.path} byte length mismatch`);
    assert.equal(sha256(fileBytes), art.sha256, `${art.path} sha256 mismatch`);
  }

  // Direct module desk-handoff builder reproduces committed bytes.
  const rebuiltDesk = buildSettlementDeskHandoff({
    scenario,
    contribution: parsed,
    pinnedArtifacts: desk.pinned_artifacts,
    generatedBy: SETTLEMENT_V2_GENERATED_BY,
  });
  assert.equal(serializeSettlementDeskHandoff(rebuiltDesk), deskText);
});

test('validators reject tampered v2 scenarios, contributions, and desk-handoffs', () => {
  const scenario = validateSettlementScenarioV2(JSON.parse(readFileSync(SCENARIO_V2_PATH, 'utf8')));
  const validContrib = JSON.parse(readFileSync(CONTRIBUTION_V2_PATH, 'utf8'));
  const validDesk = JSON.parse(readFileSync(DESK_HANDOFF_PATH, 'utf8'));
  assert.deepEqual(collectScenarioV2Errors(scenario), []);
  assert.deepEqual(collectContributionV2Errors(validContrib, scenario, PINNED_SCENARIO_V2_SHA256), []);
  assert.deepEqual(collectDeskHandoffErrors(validDesk), []);

  const badScenario = structuredClone(scenario);
  badScenario.sites.push(structuredClone(badScenario.sites[0]));
  assert.throws(() => validateSettlementScenarioV2(badScenario));

  const contribMutations = [
    c => { c.schema = 'settlement-contribution/1'; },
    c => { c.scenario_id = 'settlement-001'; },
    c => { c.scenario_sha256 = '0'.repeat(64); },
    c => { c.synthetic = false; },
    c => { c.extra = true; },
    c => { c.site_profiles.pop(); },
    c => { c.site_profiles.push(structuredClone(c.site_profiles[0])); },
    c => { c.site_profiles[0].site_id = 'deep-space-ship'; },
    c => { c.site_profiles[0].applicability = 'certified'; },
    c => { c.site_profiles[0].applicability_note = '   '; },
    c => { c.site_profiles[0].extra = 1; },
    c => { c.site_profiles[0].resources.pop(); },
    c => { c.site_profiles[0].resources.find(r => r.status === 'not_assessed').value = 0; },
    c => { c.site_profiles[0].resources.find(r => r.status === 'derived').value = null; },
    c => { c.site_profiles[0].resources.find(r => r.status === 'derived').value = -0.1; },
    c => { c.services[0].service_id = 'bad_custom_service'; },
    c => { c.services[0].counterpart_zone = 'unknown-zone'; },
    c => { c.dependencies.push(structuredClone(c.dependencies[0])); },
    c => { c.gates.push(c.gates[0]); },
  ];
  for (const mutate of contribMutations) {
    const tampered = structuredClone(validContrib);
    mutate(tampered);
    assert.throws(() => validateSettlementContributionV2(tampered, scenario, PINNED_SCENARIO_V2_SHA256));
  }

  const deskMutations = [
    d => { d.schema = 'settlement-desk-handoff/2'; },
    d => { d.synthetic = false; },
    d => { d.confirmatory_claim_allowed = true; },
    d => { d.scientific_review = 'peer_reviewed'; },
    d => { d.extra_key = 1; },
    d => { d.pinned_artifacts = []; },
    d => { d.pinned_artifacts[0].path = '../escape.json'; },
    d => { d.pinned_artifacts[0].bytes = 0; },
    d => { d.pinned_artifacts[0].sha256 = 'not-a-hash'; },
    d => { d.pinned_artifacts.push(structuredClone(d.pinned_artifacts[0])); },
    d => { d.open_gates = []; },
    d => { d.open_gates.push(d.open_gates[0]); },
  ];
  for (const mutate of deskMutations) {
    const tampered = structuredClone(validDesk);
    mutate(tampered);
    assert.throws(() => validateSettlementDeskHandoff(tampered));
  }
});

test('settlement-001 and oxygen handoff input fixtures remain unchanged and byte-identical', () => {
  const s1 = readFileSync(SCENARIO_V1_PATH);
  assert.equal(s1.length, PINNED_SCENARIO_V1_BYTES);
  assert.equal(sha256(s1), PINNED_SCENARIO_V1_SHA256);

  const c1 = readFileSync(CONTRIBUTION_V1_PATH);
  assert.equal(c1.length, PINNED_CONTRIBUTION_V1_BYTES);
  assert.equal(sha256(c1), PINNED_CONTRIBUTION_V1_SHA256);

  assert.equal(sha256(readFileSync(KROGH_FIXTURE_PATH)), PINNED_KROGH_INPUT_SHA256);
  assert.equal(sha256(readFileSync(SLAB_FIXTURE_PATH)), PINNED_SLAB_INPUT_SHA256);
});
