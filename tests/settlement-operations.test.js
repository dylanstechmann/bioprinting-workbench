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
  SETTLEMENT_OPS_CONTRIBUTION_SCHEMA,
  SETTLEMENT_OPS_GENERATED_BY,
  SETTLEMENT_OPS_SCENARIO_ID,
  SETTLEMENT_OPS_SCENARIO_SCHEMA,
  SETTLEMENT_OPS_SCENARIO_SHA256,
  buildOperationsContribution,
  canonicalizeOperationsContribution,
  collectOperationsContributionErrors,
  collectOperationsScenarioErrors,
  serializeOperationsContribution,
  validateOperationsContribution,
  validateOperationsScenario,
} from '../src/settlement-operations.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const OPS_SRC_PATH = fileURLToPath(new URL('../src/settlement-operations.js', import.meta.url));
const SCENARIO_V3_PATH = fileURLToPath(
  new URL('../examples/settlement-003/scenario.json', import.meta.url),
);
const CONTRIBUTION_V3_PATH = fileURLToPath(
  new URL('../examples/settlement-003/operations-contribution.json', import.meta.url),
);
const VENDORED_VALIDATOR_PY = fileURLToPath(
  new URL('../scripts/settlement_operations.py', import.meta.url),
);
const EMIT_V3_CLI = fileURLToPath(
  new URL('../scripts/emit-settlement-003.mjs', import.meta.url),
);

const PINNED_SCENARIO_V3_BYTES = 11221;
const PINNED_SCENARIO_V3_SHA256 =
  'c5ec0463af9f6ed752ff8cb39713ca837bd8c80b98f7d0114fa46f3c4c8219c6';
const PINNED_VALIDATOR_PY_BYTES = 43666;
const PINNED_VALIDATOR_PY_SHA256 =
  'fb45a5010c0db2917913efa9fc7dfab8d63b81b9a0612ff7718751b9122ec402';
const PINNED_CONTRIBUTION_V3_BYTES = 6788;
const PINNED_CONTRIBUTION_V3_SHA256 =
  '7ec00e5b8aa71ea841ccf9a5a3af36826acfda330647cc3767c98521609d07e5';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('src/settlement-operations.js is pure browser-safe ESM with zero node:* imports', () => {
  const source = readFileSync(OPS_SRC_PATH, 'utf8');
  assert.doesNotMatch(source, /['"]node:/);
  assert.doesNotMatch(source, /\brequire\s*\(/);
});

test('vendored settlement-003 scenario.json and settlement_operations.py match pinned bytes and SHA-256', () => {
  const scenarioRaw = readFileSync(SCENARIO_V3_PATH);
  assert.equal(scenarioRaw.length, PINNED_SCENARIO_V3_BYTES);
  assert.equal(sha256(scenarioRaw), PINNED_SCENARIO_V3_SHA256);
  assert.equal(SETTLEMENT_OPS_SCENARIO_SHA256, PINNED_SCENARIO_V3_SHA256);

  const scenarioText = scenarioRaw.toString('utf8');
  assert.ok(scenarioText.endsWith('\n') && !scenarioText.endsWith('\n\n'));
  assert.ok(!scenarioText.includes('\r'));

  const scenario = validateOperationsScenario(JSON.parse(scenarioText));
  assert.equal(scenario.schema, SETTLEMENT_OPS_SCENARIO_SCHEMA);
  assert.equal(scenario.scenario_id, SETTLEMENT_OPS_SCENARIO_ID);
  assert.equal(scenario.horizon, 'week');
  assert.equal(scenario.sites.length, 9);
  assert.equal(scenario.contributing_repos.length, 15);
  assert.ok(scenario.contributing_repos.includes('bioprinting-workbench'));
  const bioLabZone = scenario.zones.find(z => z.zone_id === 'bio-lab');
  assert.ok(bioLabZone && bioLabZone.repos.includes('bioprinting-workbench'));

  const validatorRaw = readFileSync(VENDORED_VALIDATOR_PY);
  assert.equal(validatorRaw.length, PINNED_VALIDATOR_PY_BYTES);
  assert.equal(sha256(validatorRaw), PINNED_VALIDATOR_PY_SHA256);
});

test('committed settlement-003 operations-contribution.json, module re-emit, and CLI replay match pinned bytes and SHA-256', () => {
  const scenario = validateOperationsScenario(JSON.parse(readFileSync(SCENARIO_V3_PATH, 'utf8')));
  const contribRaw = readFileSync(CONTRIBUTION_V3_PATH);
  const contribText = contribRaw.toString('utf8');

  assert.equal(contribRaw.length, PINNED_CONTRIBUTION_V3_BYTES);
  assert.equal(sha256(contribRaw), PINNED_CONTRIBUTION_V3_SHA256);
  assert.ok(contribText.endsWith('\n') && !contribText.endsWith('\n\n'));
  assert.ok(!contribText.includes('\r'));

  // Direct module re-emission matches committed file byte-for-byte.
  const built = buildOperationsContribution({
    scenario,
    scenarioSha256: PINNED_SCENARIO_V3_SHA256,
    generatedBy: SETTLEMENT_OPS_GENERATED_BY,
  });
  assert.equal(
    serializeOperationsContribution(built, scenario, PINNED_SCENARIO_V3_SHA256),
    contribText,
  );

  // CLI stdout mode reproduces committed bytes byte-exact.
  const stdoutRun = spawnSync(process.execPath, [EMIT_V3_CLI], { encoding: 'utf8' });
  assert.equal(stdoutRun.status, 0, stdoutRun.stderr);
  assert.equal(stdoutRun.stdout, contribText);

  // CLI --out mode writes byte-exact output and rejects symlinks & malformed args.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-003-'));
  try {
    const outFile = join(dir, 'nested', 'operations-contribution.json');
    const fileRun = spawnSync(process.execPath, [EMIT_V3_CLI, '--out', outFile], {
      encoding: 'utf8',
    });
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.match(fileRun.stdout, new RegExp(PINNED_CONTRIBUTION_V3_SHA256));
    assert.deepEqual(readFileSync(outFile), contribRaw);

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    const symRun = spawnSync(process.execPath, [EMIT_V3_CLI, '--out', linkFile], {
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
      ['--scenario', SCENARIO_V3_PATH, '--scenario', SCENARIO_V3_PATH],
      ['positional'],
    ]) {
      const badRun = spawnSync(process.execPath, [EMIT_V3_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.equal(badRun.stdout, '');
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('settlement-003 contribution passes vendored Python validator and matches Python canonical JSON bytes', () => {
  const valRun = spawnSync(
    'python3',
    [
      '-B',
      VENDORED_VALIDATOR_PY,
      'validate-contribution',
      CONTRIBUTION_V3_PATH,
      '--scenario',
      SCENARIO_V3_PATH,
      '--repo-root',
      REPO_ROOT,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(valRun.status, 0, `Python validator failed:\n${valRun.stderr}\n${valRun.stdout}`);
  assert.match(
    valRun.stdout,
    /OK:.*repo=bioprinting-workbench, zone=bio-lab, tasks=3, capabilities=0, longevity_links=2/,
  );

  // Confirm byte-exact canonical parity with Python's canonical_json_bytes.
  const parityPy = [
    'import pathlib, sys',
    `sys.path.insert(0, ${JSON.stringify(resolve(REPO_ROOT, 'scripts'))})`,
    'import settlement_operations as so',
    `p = pathlib.Path(${JSON.stringify(CONTRIBUTION_V3_PATH)})`,
    'obj, raw = so.load_strict_json(p)',
    'canon = so.canonical_json_bytes(so.canonicalize_contribution(obj))',
    'assert raw == canon, f"canonical mismatch: {len(raw)} vs {len(canon)}"',
    'print(so.sha256_bytes(canon))',
  ].join('\n');
  const parityRun = spawnSync('python3', ['-B', '-c', parityPy], { encoding: 'utf8' });
  assert.equal(parityRun.status, 0, parityRun.stderr);
  assert.equal(parityRun.stdout.trim(), PINNED_CONTRIBUTION_V3_SHA256);
});

test('settlement-003 bio-lab tasks, longevity links, source_refs, and claims hygiene satisfy domain invariants', () => {
  const scenario = validateOperationsScenario(JSON.parse(readFileSync(SCENARIO_V3_PATH, 'utf8')));
  const contribText = readFileSync(CONTRIBUTION_V3_PATH, 'utf8');
  const parsed = validateOperationsContribution(
    JSON.parse(contribText),
    scenario,
    PINNED_SCENARIO_V3_SHA256,
  );

  assert.equal(parsed.schema, SETTLEMENT_OPS_CONTRIBUTION_SCHEMA);
  assert.equal(parsed.scenario_id, SETTLEMENT_OPS_SCENARIO_ID);
  assert.equal(parsed.scenario_sha256, PINNED_SCENARIO_V3_SHA256);
  assert.equal(parsed.repo, 'bioprinting-workbench');
  assert.equal(parsed.zone_id, 'bio-lab');
  assert.equal(parsed.generated_by, SETTLEMENT_OPS_GENERATED_BY);
  assert.deepEqual(parsed.capabilities, []);
  assert.equal(parsed.tasks.length, 3);
  assert.equal(parsed.longevity_links.length, 2);
  assert.equal(typeof parsed.longevity_note, 'string');
  assert.ok(parsed.longevity_note.length > 0);

  const taskById = new Map(parsed.tasks.map(t => [t.task_id, t]));
  assert.deepEqual([...taskById.keys()], [
    'bioprinting-workbench:bioink-handling',
    'bioprinting-workbench:printed-construct-imaging',
    'bioprinting-workbench:printer-prep-nozzle-cleaning',
  ]);

  const bioink = taskById.get('bioprinting-workbench:bioink-handling');
  assert.deepEqual(bioink.required_skills, ['sterile_technique']);
  assert.equal(bioink.safety_class, 'S3_crew_judgement_only');
  assert.deepEqual(bioink.longevity_hallmarks, ['stem_cell_exhaustion']);
  assert.deepEqual(bioink.site_ids, [...BIO_LAB_CREWED_SITE_IDS]);

  const prep = taskById.get('bioprinting-workbench:printer-prep-nozzle-cleaning');
  assert.deepEqual(prep.required_skills, ['fine_manipulation_bench']);
  assert.equal(prep.safety_class, 'S1_supervised_low_risk');
  assert.deepEqual(prep.longevity_hallmarks, ['stem_cell_exhaustion']);
  assert.deepEqual(prep.site_ids, [...BIO_LAB_CREWED_SITE_IDS]);

  const imaging = taskById.get('bioprinting-workbench:printed-construct-imaging');
  assert.deepEqual(imaging.required_skills, ['instrument_operation']);
  assert.equal(imaging.safety_class, 'S1_supervised_low_risk');
  assert.deepEqual(imaging.longevity_hallmarks, ['stem_cell_exhaustion']);
  assert.deepEqual(imaging.site_ids, [...BIO_LAB_CREWED_SITE_IDS]);

  for (const link of parsed.longevity_links) {
    assert.ok(link.link_id.startsWith('bioprinting-workbench:'));
    assert.equal(link.approach, 'tissue_engineering');
    assert.deepEqual(link.hallmarks, ['stem_cell_exhaustion']);
    assert.ok(['in_silico_model', 'literature_evidence_only'].includes(link.evidence_level));
  }

  for (const ref of [
    ...parsed.tasks.map(t => t.source_ref),
    ...parsed.longevity_links.map(l => l.source_ref),
  ]) {
    assert.ok(existsSync(resolve(REPO_ROOT, ref)), `Missing source_ref file: ${ref}`);
  }

  assert.ok(parsed.gates.some(g => /BG-001\.\.015.*UNRESOLVED/.test(g)));
  assert.ok(parsed.gates.some(g => /Sustainability.*not_assessed/i.test(g)));
  assert.ok(parsed.gates.some(g => /deep-space-ship.*exploratory_deferred/i.test(g)));

  // Claims-language check on both authored module source and emitted contribution JSON.
  assert.deepEqual(scanText(readFileSync(OPS_SRC_PATH, 'utf8'), 'settlement-operations.js'), []);
  assert.deepEqual(scanText(contribText, 'operations-contribution.json'), []);
});

test('validators reject tampered settlement-003 scenarios and operations contributions', () => {
  const scenario = validateOperationsScenario(JSON.parse(readFileSync(SCENARIO_V3_PATH, 'utf8')));
  const validContrib = JSON.parse(readFileSync(CONTRIBUTION_V3_PATH, 'utf8'));
  assert.deepEqual(collectOperationsScenarioErrors(scenario), []);
  assert.deepEqual(
    collectOperationsContributionErrors(validContrib, scenario, PINNED_SCENARIO_V3_SHA256),
    [],
  );

  // Canonicalization sorts unsorted arrays deterministically.
  const scrambled = structuredClone(validContrib);
  scrambled.tasks.reverse();
  scrambled.tasks[0].site_ids.reverse();
  scrambled.dependencies.reverse();
  assert.deepEqual(canonicalizeOperationsContribution(scrambled), validContrib);

  const badScenario = structuredClone(scenario);
  badScenario.sites.find(s => s.site_id === 'deep-space-ship').boundary_ref = '';
  assert.throws(() => validateOperationsScenario(badScenario));

  const mutations = [
    c => { c.schema = 'operations-contribution/2'; },
    c => { c.scenario_id = 'settlement-002'; },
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
    c => { c.longevity_links = []; c.longevity_note = null; },
    c => { c.gates = ['']; },
    c => { c.dependencies[0].reason = '   '; },
  ];
  for (const mutate of mutations) {
    const tampered = structuredClone(validContrib);
    mutate(tampered);
    assert.throws(() =>
      validateOperationsContribution(tampered, scenario, PINNED_SCENARIO_V3_SHA256),
    );
  }
});
