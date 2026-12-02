import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanText } from '../scripts/scan-claims.mjs';
import {
  BIO_LAB_CREWED_SITE_IDS,
  DEEP_SPACE_SITE_ID,
  SETTLEMENT_004_CONTRIBUTION_SCHEMA,
  SETTLEMENT_004_GENERATED_BY,
  SETTLEMENT_004_SCENARIO_ID,
  SETTLEMENT_004_SCENARIO_SCHEMA,
  SETTLEMENT_004_SCENARIO_SHA256,
  buildSettlement004Contribution,
  canonicalizeSettlement004Contribution,
  collectSettlement004ContributionErrors,
  collectSettlement004ScenarioErrors,
  serializeSettlement004Contribution,
  validateSettlement004Contribution,
  validateSettlement004Scenario,
} from '../src/settlement-004.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const S4_SRC_PATH = fileURLToPath(new URL('../src/settlement-004.js', import.meta.url));
const S4_DOC_PATH = fileURLToPath(new URL('../docs/settlement-004.md', import.meta.url));
const SCENARIO_V4_PATH = fileURLToPath(
  new URL('../examples/settlement-004/scenario.json', import.meta.url),
);
const CONTRIBUTION_V4_PATH = fileURLToPath(
  new URL('../examples/settlement-004/operations-contribution.json', import.meta.url),
);
const VENDORED_CONTRACT_PY = fileURLToPath(
  new URL('../scripts/settlement_004_contract.py', import.meta.url),
);
const EMIT_V4_CLI = fileURLToPath(
  new URL('../scripts/emit-settlement-004.mjs', import.meta.url),
);

const PINNED_SCENARIO_V4_BYTES = 12094;
const PINNED_SCENARIO_V4_SHA256 =
  'a6294aebab8d506ac3039c3cfb3256060952581cf8ce54d9908264246b12846b';
const PINNED_CONTRACT_PY_BYTES = 47100;
const PINNED_CONTRACT_PY_SHA256 =
  '79caca0e4e5c874382bf08ba822a8ce6b73cd934e2cd99ef1244705afa416a47';
const PINNED_CONTRIBUTION_V4_BYTES = 8418;
const PINNED_CONTRIBUTION_V4_SHA256 =
  '76a7f0e6177c09dc2836f7e80bd625c30d96d904169a1e1099d46e72603484a2';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('src/settlement-004.js is pure browser-safe ESM with zero node:* imports', () => {
  const source = readFileSync(S4_SRC_PATH, 'utf8');
  assert.doesNotMatch(source, /['"]node:/);
  assert.doesNotMatch(source, /\brequire\s*\(/);
});

test('vendored settlement-004 scenario.json and settlement_004_contract.py match pinned bytes and SHA-256', () => {
  const scenarioRaw = readFileSync(SCENARIO_V4_PATH);
  assert.equal(scenarioRaw.length, PINNED_SCENARIO_V4_BYTES);
  assert.equal(sha256(scenarioRaw), PINNED_SCENARIO_V4_SHA256);
  assert.equal(SETTLEMENT_004_SCENARIO_SHA256, PINNED_SCENARIO_V4_SHA256);

  const scenarioText = scenarioRaw.toString('utf8');
  assert.ok(scenarioText.endsWith('\n') && !scenarioText.endsWith('\n\n'));
  assert.ok(!scenarioText.includes('\r'));

  const scenario = validateSettlement004Scenario(JSON.parse(scenarioText));
  assert.equal(scenario.schema, SETTLEMENT_004_SCENARIO_SCHEMA);
  assert.equal(scenario.scenario_id, SETTLEMENT_004_SCENARIO_ID);
  assert.equal(scenario.horizon, 'week');
  assert.equal(scenario.sites.length, 9);
  assert.equal(scenario.contributing_repos.length, 20);
  assert.equal(scenario.evidence_depth_grades.length, 7);
  assert.ok(scenario.contributing_repos.includes('bioprinting-workbench'));
  const bioLabZone = scenario.zones.find(z => z.zone_id === 'bio-lab');
  assert.ok(bioLabZone && bioLabZone.repos.includes('bioprinting-workbench'));
  const deepSpaceSite = scenario.sites.find(s => s.site_id === DEEP_SPACE_SITE_ID);
  assert.ok(deepSpaceSite && deepSpaceSite.tier === 'comparative_transit_ledger');

  const contractRaw = readFileSync(VENDORED_CONTRACT_PY);
  assert.equal(contractRaw.length, PINNED_CONTRACT_PY_BYTES);
  assert.equal(sha256(contractRaw), PINNED_CONTRACT_PY_SHA256);
});

test('committed settlement-004 operations-contribution.json, module re-emit, and CLI replay match pinned bytes and SHA-256', () => {
  const scenario = validateSettlement004Scenario(JSON.parse(readFileSync(SCENARIO_V4_PATH, 'utf8')));
  const contribRaw = readFileSync(CONTRIBUTION_V4_PATH);
  const contribText = contribRaw.toString('utf8');

  assert.equal(contribRaw.length, PINNED_CONTRIBUTION_V4_BYTES);
  assert.equal(sha256(contribRaw), PINNED_CONTRIBUTION_V4_SHA256);
  assert.ok(contribText.endsWith('\n') && !contribText.endsWith('\n\n'));
  assert.ok(!contribText.includes('\r'));

  // Direct module re-emission matches committed file byte-for-byte.
  const built = buildSettlement004Contribution({
    scenario,
    scenarioSha256: PINNED_SCENARIO_V4_SHA256,
    generatedBy: SETTLEMENT_004_GENERATED_BY,
  });
  assert.equal(
    serializeSettlement004Contribution(built, scenario, PINNED_SCENARIO_V4_SHA256),
    contribText,
  );

  // CLI stdout mode reproduces committed bytes byte-exact.
  const stdoutRun = spawnSync(process.execPath, [EMIT_V4_CLI], { encoding: 'utf8' });
  assert.equal(stdoutRun.status, 0, stdoutRun.stderr);
  assert.equal(stdoutRun.stdout, contribText);

  // CLI --out mode writes byte-exact output and rejects symlinks & malformed args.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-004-'));
  try {
    const outFile = join(dir, 'nested', 'operations-contribution.json');
    const fileRun = spawnSync(process.execPath, [EMIT_V4_CLI, '--out', outFile], {
      encoding: 'utf8',
    });
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.match(fileRun.stdout, new RegExp(PINNED_CONTRIBUTION_V4_SHA256));
    assert.deepEqual(readFileSync(outFile), contribRaw);

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    const symRun = spawnSync(process.execPath, [EMIT_V4_CLI, '--out', linkFile], {
      encoding: 'utf8',
    });
    assert.equal(symRun.status, 1);
    assert.equal(symRun.stdout, '');
    assert.match(symRun.stderr, /symlink/i);

    for (const badArgs of [
      ['--unknown'],
      ['--out'],
      ['--scenario'],
      ['--out', outFile, '--out', outFile],
      ['--scenario', SCENARIO_V4_PATH, '--scenario', SCENARIO_V4_PATH],
      ['positional'],
    ]) {
      const badRun = spawnSync(process.execPath, [EMIT_V4_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.equal(badRun.stdout, '');
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('settlement-004 contribution passes vendored Python validator and matches Python canonical JSON bytes', () => {
  const valRun = spawnSync(
    'python3',
    [
      '-B',
      VENDORED_CONTRACT_PY,
      'validate-contribution',
      CONTRIBUTION_V4_PATH,
      '--scenario',
      SCENARIO_V4_PATH,
      '--repo-root',
      REPO_ROOT,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(valRun.status, 0, `Python validator failed:\n${valRun.stderr}\n${valRun.stdout}`);
  assert.match(
    valRun.stdout,
    /OK:.*repo=bioprinting-workbench, zone=bio-lab, tasks=4, capabilities=0, longevity_links=2/,
  );

  // Confirm byte-exact canonical parity with Python's canonical_json_bytes.
  const parityPy = [
    'import pathlib, sys',
    `sys.path.insert(0, ${JSON.stringify(resolve(REPO_ROOT, 'scripts'))})`,
    'import settlement_004_contract as s4',
    `p = pathlib.Path(${JSON.stringify(CONTRIBUTION_V4_PATH)})`,
    'obj, raw = s4.load_strict_json(p)',
    'canon = s4.canonical_json_bytes(s4.canonicalize_contribution(obj))',
    'assert raw == canon, f"canonical mismatch: {len(raw)} vs {len(canon)}"',
    'print(s4.sha256_bytes(canon))',
  ].join('\n');
  const parityRun = spawnSync('python3', ['-B', '-c', parityPy], { encoding: 'utf8' });
  assert.equal(parityRun.status, 0, parityRun.stderr);
  assert.equal(parityRun.stdout.trim(), PINNED_CONTRIBUTION_V4_SHA256);
});

test('settlement-004 bio-lab tasks, longevity links, evidence_depth, source_refs, and claims hygiene satisfy domain invariants', () => {
  const scenario = validateSettlement004Scenario(JSON.parse(readFileSync(SCENARIO_V4_PATH, 'utf8')));
  const contribText = readFileSync(CONTRIBUTION_V4_PATH, 'utf8');
  const docText = readFileSync(S4_DOC_PATH, 'utf8');
  const parsed = validateSettlement004Contribution(
    JSON.parse(contribText),
    scenario,
    PINNED_SCENARIO_V4_SHA256,
  );

  assert.equal(parsed.schema, SETTLEMENT_004_CONTRIBUTION_SCHEMA);
  assert.equal(parsed.scenario_id, SETTLEMENT_004_SCENARIO_ID);
  assert.equal(parsed.scenario_sha256, PINNED_SCENARIO_V4_SHA256);
  assert.equal(parsed.repo, 'bioprinting-workbench');
  assert.equal(parsed.zone_id, 'bio-lab');
  assert.equal(parsed.generated_by, SETTLEMENT_004_GENERATED_BY);
  assert.deepEqual(parsed.capabilities, []);
  assert.equal(parsed.tasks.length, 4);
  assert.equal(parsed.longevity_links.length, 2);
  assert.equal(typeof parsed.longevity_note, 'string');
  assert.ok(parsed.longevity_note.length > 0);

  const taskById = new Map(parsed.tasks.map(t => [t.task_id, t]));
  assert.deepEqual([...taskById.keys()], [
    'bioprinting-workbench:bioink-handling',
    'bioprinting-workbench:deep-space-krogh-slab-transport-comparison',
    'bioprinting-workbench:printed-construct-imaging',
    'bioprinting-workbench:printer-prep-nozzle-cleaning',
  ]);

  const bioink = taskById.get('bioprinting-workbench:bioink-handling');
  assert.deepEqual(bioink.required_skills, ['sterile_technique']);
  assert.equal(bioink.safety_class, 'S3_crew_judgement_only');
  assert.equal(bioink.hours_per_week, '6');
  assert.deepEqual(bioink.longevity_hallmarks, ['stem_cell_exhaustion']);
  assert.deepEqual(bioink.site_ids, [...BIO_LAB_CREWED_SITE_IDS]);

  const deepSpace = taskById.get('bioprinting-workbench:deep-space-krogh-slab-transport-comparison');
  assert.deepEqual(deepSpace.required_skills, ['data_review_evidence']);
  assert.equal(deepSpace.safety_class, 'S0_software_only');
  assert.equal(deepSpace.hours_per_week, '1.5');
  assert.deepEqual(deepSpace.site_ids, [DEEP_SPACE_SITE_ID]);
  assert.equal(deepSpace.source_ref, 'src/vascular-supply.js');
  assert.deepEqual(deepSpace.longevity_hallmarks, ['stem_cell_exhaustion']);

  const prep = taskById.get('bioprinting-workbench:printer-prep-nozzle-cleaning');
  assert.deepEqual(prep.required_skills, ['fine_manipulation_bench']);
  assert.equal(prep.safety_class, 'S1_supervised_low_risk');
  assert.equal(prep.hours_per_week, '5');
  assert.deepEqual(prep.longevity_hallmarks, ['stem_cell_exhaustion']);
  assert.deepEqual(prep.site_ids, [...BIO_LAB_CREWED_SITE_IDS]);

  const imaging = taskById.get('bioprinting-workbench:printed-construct-imaging');
  assert.deepEqual(imaging.required_skills, ['instrument_operation']);
  assert.equal(imaging.safety_class, 'S1_supervised_low_risk');
  assert.equal(imaging.hours_per_week, '4');
  assert.deepEqual(imaging.longevity_hallmarks, ['stem_cell_exhaustion']);
  assert.deepEqual(imaging.site_ids, [...BIO_LAB_CREWED_SITE_IDS]);

  const linkById = new Map(parsed.longevity_links.map(l => [l.link_id, l]));
  const modelLink = linkById.get('bioprinting-workbench:krogh-slab-vascular-diffusion-model');
  assert.ok(modelLink);
  assert.equal(modelLink.approach, 'tissue_engineering');
  assert.deepEqual(modelLink.hallmarks, ['stem_cell_exhaustion']);
  assert.equal(modelLink.evidence_level, 'in_silico_model');
  assert.equal(modelLink.evidence_depth, 'in_silico_or_synthetic_only');
  assert.equal(modelLink.source_ref, 'src/vascular-supply.js');
  assert.match(modelLink.description, /src\/oxygen3d\.js/);
  assert.match(modelLink.description, /src\/oxygen\.js/);
  assert.match(modelLink.description, /src\/oxygen-handoff\.js/);

  const litLink = linkById.get('bioprinting-workbench:vascular-diffusion-construct-literature');
  assert.ok(litLink);
  assert.equal(litLink.approach, 'tissue_engineering');
  assert.deepEqual(litLink.hallmarks, ['stem_cell_exhaustion']);
  assert.equal(litLink.evidence_level, 'literature_evidence_only');
  assert.equal(litLink.evidence_depth, 'E1_in_vitro_or_correlative');
  assert.equal(litLink.source_ref, 'docs/VASCULAR_SUPPLY.md');
  assert.match(litLink.description, /Zhang et al\. 2025/);

  for (const ref of [
    ...parsed.tasks.map(t => t.source_ref),
    ...parsed.longevity_links.map(l => l.source_ref),
  ]) {
    assert.ok(existsSync(resolve(REPO_ROOT, ref)), `Missing source_ref file: ${ref}`);
  }

  assert.ok(parsed.gates.some(g => /BG-001\.\.015.*UNRESOLVED/.test(g)));
  assert.ok(parsed.gates.some(g => /Sustainability.*not_assessed/i.test(g)));
  assert.ok(parsed.gates.some(g => /deep-space-ship.*comparative_transit_ledger/i.test(g)));
  assert.ok(parsed.gates.some(g => /physical_flight_ready=false/.test(g)));
  assert.ok(parsed.gates.some(g => /habitability_assessed=false/.test(g)));

  // Docs cite all 4 open-access vascular diffusion-limit sources including Zhang et al. (2025).
  for (const doi of [
    '10.1063/5.0048837',
    '10.1088/1758-5090/ac4fb5',
    '10.1088/1758-5090/ad0b3f',
    '10.1016/j.actbio.2025.06.006',
  ]) {
    assert.ok(docText.includes(doi), `docs/settlement-004.md missing diffusion-limit DOI ${doi}`);
  }

  // Claims-language check on authored source, emitted contribution JSON, and docs.
  assert.deepEqual(scanText(readFileSync(S4_SRC_PATH, 'utf8'), 'settlement-004.js'), []);
  assert.deepEqual(scanText(contribText, 'operations-contribution.json'), []);
  assert.deepEqual(scanText(docText, 'settlement-004.md'), []);
});

test('validators reject tampered settlement-004 scenarios and operations contributions', () => {
  const scenario = validateSettlement004Scenario(JSON.parse(readFileSync(SCENARIO_V4_PATH, 'utf8')));
  const validContrib = JSON.parse(readFileSync(CONTRIBUTION_V4_PATH, 'utf8'));
  assert.deepEqual(collectSettlement004ScenarioErrors(scenario), []);
  assert.deepEqual(
    collectSettlement004ContributionErrors(validContrib, scenario, PINNED_SCENARIO_V4_SHA256),
    [],
  );

  // Canonicalization sorts unsorted arrays deterministically.
  const scrambled = structuredClone(validContrib);
  scrambled.tasks.reverse();
  scrambled.tasks[0].site_ids.reverse();
  scrambled.longevity_links.reverse();
  scrambled.dependencies.reverse();
  assert.deepEqual(canonicalizeSettlement004Contribution(scrambled), validContrib);

  for (const mutateScenario of [
    s => { s.sites.find(site => site.site_id === DEEP_SPACE_SITE_ID).boundary_ref = ''; },
    s => { delete s.base_scenario.allocation_sha256; },
    s => { s.evidence_depth_grades = []; },
    s => { s.schema = 'settlement-operations-scenario/1'; },
  ]) {
    const badScenario = structuredClone(scenario);
    mutateScenario(badScenario);
    assert.throws(() => validateSettlement004Scenario(badScenario));
  }

  const mutations = [
    c => { c.schema = 'operations-contribution/1'; },
    c => { c.scenario_id = 'settlement-003'; },
    c => { c.scenario_sha256 = '0'.repeat(64); },
    c => { c.repo = 'unknown-repo'; },
    c => { c.zone_id = 'life-support'; },
    c => { c.extra_key = true; },
    c => { c.tasks[0].task_id = 'wrong-prefix:bioink'; },
    c => { c.tasks[0].hours_per_week = '-1'; },
    c => { c.tasks[0].hours_per_week = '1.1234567'; },
    c => { c.tasks[0].required_skills = ['nonexistent_skill']; },
    c => { c.tasks[0].safety_class = 'S9_unknown'; },
    c => { c.tasks[0].source_ref = '../escape.js'; },
    c => { c.tasks[0].source_ref = '/abs/path.js'; },
    c => { c.tasks[0].longevity_hallmarks = ['not_a_hallmark']; },
    c => { c.longevity_links[0].link_id = 'bare-id'; },
    c => { c.longevity_links[0].approach = 'unknown_approach'; },
    c => { c.longevity_links[0].evidence_level = 'clinical_trial'; },
    c => { delete c.longevity_links[0].evidence_depth; },
    c => { c.longevity_links[0].evidence_depth = 'E9_unverified'; },
    c => { c.longevity_links = []; c.longevity_note = null; },
    c => { c.gates = ['']; },
    c => { c.dependencies[0].reason = '   '; },
  ];
  for (const mutate of mutations) {
    const tampered = structuredClone(validContrib);
    mutate(tampered);
    assert.throws(() =>
      validateSettlement004Contribution(tampered, scenario, PINNED_SCENARIO_V4_SHA256),
    );
  }
});
