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
  SETTLEMENT_005_CONTRIBUTION_SCHEMA,
  SETTLEMENT_005_GENERATED_BY,
  SETTLEMENT_005_SCENARIO_ID,
  SETTLEMENT_005_SCENARIO_SCHEMA,
  SETTLEMENT_005_SCENARIO_SHA256,
  VENDORED_SPHERE_FIXTURE_PATH,
  VENDORED_SPHERE_FIXTURE_SHA256,
  buildSettlement005Contribution,
  canonicalizeSettlement005Contribution,
  collectSettlement005ContributionErrors,
  collectSettlement005ScenarioErrors,
  serializeSettlement005Contribution,
  validateSettlement005Contribution,
  validateSettlement005Scenario,
} from '../src/settlement-005.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const S5_SRC_PATH = fileURLToPath(new URL('../src/settlement-005.js', import.meta.url));
const S5_DOC_PATH = fileURLToPath(new URL('../docs/settlement-005.md', import.meta.url));
const SCENARIO_V5_PATH = fileURLToPath(
  new URL('../examples/settlement-005/scenario.json', import.meta.url),
);
const CONTRIBUTION_V5_PATH = fileURLToPath(
  new URL('../examples/settlement-005/operations-contribution.json', import.meta.url),
);
const VENDORED_CONTRACT_PY = fileURLToPath(
  new URL('../scripts/settlement_005_contract.py', import.meta.url),
);
const EMIT_V5_CLI = fileURLToPath(
  new URL('../scripts/emit-settlement-005.mjs', import.meta.url),
);
const SPHERE_FIXTURE_PATH = resolve(REPO_ROOT, VENDORED_SPHERE_FIXTURE_PATH);

const PINNED_SCENARIO_V5_BYTES = 15581;
const PINNED_SCENARIO_V5_SHA256 =
  '0be359efe13d7fd471f9e825d8a384507638dda0080895e984ff94ad61611217';
const PINNED_CONTRACT_PY_BYTES = 66976;
const PINNED_CONTRACT_PY_SHA256 =
  'e7835fac2ac0c7d4af753f0c92c229546ca0ee2c5e6a015a1b4ac8db3dfd5607';
const PINNED_CONTRIBUTION_V5_BYTES = 17176;
const PINNED_CONTRIBUTION_V5_SHA256 =
  '3a05b63776d5ecf0c8b6ac76df8a7cb5bcb30d34d5d14088a010e1435fdd6279';

const EXPECTED_ACTIVE_DEPENDENCIES = Object.freeze([
  'artificial-womb-models',
  'base-editing-evidence',
  'habitat-resource-sandbox',
  'humanoid-robotics',
  'open-construction-equipment',
  'regen-workbench',
  'uniStemCourseSimulators',
]);
const RETIRED_REPOS = Object.freeze([
  'open-perfusion-rig',
  'organoid-oxygen-lab',
  'organoid-phenotyping',
  'regen-benchmark-kit',
  'senescence-module-score',
  'senolytic-likeness-screen',
]);

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('src/settlement-005.js is pure browser-safe ESM and authored settlement-005 files contain zero host paths', () => {
  const source = readFileSync(S5_SRC_PATH, 'utf8');
  assert.doesNotMatch(source, /['"]node:/);
  assert.doesNotMatch(source, /\brequire\s*\(/);

  const forbiddenHostPrefix = ['/', 'workspace', '/'].join('');
  for (const filePath of [
    S5_SRC_PATH,
    S5_DOC_PATH,
    EMIT_V5_CLI,
    SCENARIO_V5_PATH,
    CONTRIBUTION_V5_PATH,
    VENDORED_CONTRACT_PY,
  ]) {
    const text = readFileSync(filePath, 'utf8');
    assert.ok(!text.includes(forbiddenHostPrefix), `Unexpected host path in ${filePath}`);
  }
});

test('vendored settlement-005 scenario.json, settlement_005_contract.py, and sphere fixture match pinned bytes and SHA-256', () => {
  const scenarioRaw = readFileSync(SCENARIO_V5_PATH);
  assert.equal(scenarioRaw.length, PINNED_SCENARIO_V5_BYTES);
  assert.equal(sha256(scenarioRaw), PINNED_SCENARIO_V5_SHA256);
  assert.equal(SETTLEMENT_005_SCENARIO_SHA256, PINNED_SCENARIO_V5_SHA256);

  const scenarioText = scenarioRaw.toString('utf8');
  assert.ok(scenarioText.endsWith('\n') && !scenarioText.endsWith('\n\n'));
  assert.ok(!scenarioText.includes('\r'));

  const scenario = validateSettlement005Scenario(JSON.parse(scenarioText));
  assert.equal(scenario.schema, SETTLEMENT_005_SCENARIO_SCHEMA);
  assert.equal(scenario.scenario_id, SETTLEMENT_005_SCENARIO_ID);
  assert.equal(scenario.horizon, 'week');
  assert.equal(scenario.sites.length, 9);
  assert.equal(scenario.zones.length, 10);
  assert.equal(scenario.contributing_repos.length, 14);
  assert.equal(scenario.retired_repos.length, 6);
  assert.equal(scenario.evidence_depth_grades.length, 7);
  assert.equal(scenario.owner_review_statuses.length, 3);
  assert.ok(scenario.contributing_repos.includes('bioprinting-workbench'));
  const bioLabZone = scenario.zones.find(z => z.zone_id === 'bio-lab');
  assert.deepEqual(bioLabZone?.repos, ['bioprinting-workbench']);
  const deepSpaceSite = scenario.sites.find(s => s.site_id === DEEP_SPACE_SITE_ID);
  assert.ok(deepSpaceSite && deepSpaceSite.tier === 'comparative_transit_ledger');

  const contractRaw = readFileSync(VENDORED_CONTRACT_PY);
  assert.equal(contractRaw.length, PINNED_CONTRACT_PY_BYTES);
  assert.equal(sha256(contractRaw), PINNED_CONTRACT_PY_SHA256);

  const sphereRaw = readFileSync(SPHERE_FIXTURE_PATH);
  assert.equal(sha256(sphereRaw), VENDORED_SPHERE_FIXTURE_SHA256);
});

test('committed settlement-005 operations-contribution.json, module re-emit, and CLI replay match pinned bytes and SHA-256', () => {
  const scenario = validateSettlement005Scenario(JSON.parse(readFileSync(SCENARIO_V5_PATH, 'utf8')));
  const contribRaw = readFileSync(CONTRIBUTION_V5_PATH);
  const contribText = contribRaw.toString('utf8');

  assert.equal(contribRaw.length, PINNED_CONTRIBUTION_V5_BYTES);
  assert.equal(sha256(contribRaw), PINNED_CONTRIBUTION_V5_SHA256);
  assert.ok(contribText.endsWith('\n') && !contribText.endsWith('\n\n'));
  assert.ok(!contribText.includes('\r'));

  // Direct module re-emission matches committed file byte-for-byte.
  const built = buildSettlement005Contribution({
    scenario,
    scenarioSha256: PINNED_SCENARIO_V5_SHA256,
    generatedBy: SETTLEMENT_005_GENERATED_BY,
  });
  assert.equal(
    serializeSettlement005Contribution(built, scenario, PINNED_SCENARIO_V5_SHA256),
    contribText,
  );

  // CLI stdout mode reproduces committed bytes byte-exact.
  const stdoutRun = spawnSync(process.execPath, [EMIT_V5_CLI], { encoding: 'utf8' });
  assert.equal(stdoutRun.status, 0, stdoutRun.stderr);
  assert.equal(stdoutRun.stdout, contribText);

  // CLI --out mode writes byte-exact output and rejects symlinks & malformed args.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-005-'));
  try {
    const outFile = join(dir, 'nested', 'operations-contribution.json');
    const fileRun = spawnSync(process.execPath, [EMIT_V5_CLI, '--out', outFile], {
      encoding: 'utf8',
    });
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.match(fileRun.stdout, new RegExp(PINNED_CONTRIBUTION_V5_SHA256));
    assert.deepEqual(readFileSync(outFile), contribRaw);

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    const symRun = spawnSync(process.execPath, [EMIT_V5_CLI, '--out', linkFile], {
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
      ['--scenario', SCENARIO_V5_PATH, '--scenario', SCENARIO_V5_PATH],
      ['positional'],
    ]) {
      const badRun = spawnSync(process.execPath, [EMIT_V5_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.equal(badRun.stdout, '');
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('settlement-005 scenario and contribution pass vendored Python validator and match Python canonical JSON bytes', () => {
  const scenRun = spawnSync(
    'python3',
    ['-B', VENDORED_CONTRACT_PY, 'validate-scenario', SCENARIO_V5_PATH],
    { encoding: 'utf8' },
  );
  assert.equal(scenRun.status, 0, `Python scenario validator failed:\n${scenRun.stderr}\n${scenRun.stdout}`);
  assert.match(
    scenRun.stdout,
    /OK:.*scenario_id=settlement-005, schema=settlement-operations-scenario\/3, sites=9, zones=10, repos=14, retired=6/,
  );

  const valRun = spawnSync(
    'python3',
    [
      '-B',
      VENDORED_CONTRACT_PY,
      'validate-contribution',
      CONTRIBUTION_V5_PATH,
      '--scenario',
      SCENARIO_V5_PATH,
      '--repo-root',
      REPO_ROOT,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(valRun.status, 0, `Python validator failed:\n${valRun.stderr}\n${valRun.stdout}`);
  assert.match(
    valRun.stdout,
    /OK:.*repo=bioprinting-workbench, zone=bio-lab, tasks=4, capabilities=0, longevity_links=7, dependencies=7/,
  );

  // Confirm byte-exact canonical parity with Python's canonical_json_bytes.
  const parityPy = [
    'import pathlib, sys',
    `sys.path.insert(0, ${JSON.stringify(resolve(REPO_ROOT, 'scripts'))})`,
    'import settlement_005_contract as s5',
    `p = pathlib.Path(${JSON.stringify(CONTRIBUTION_V5_PATH)})`,
    'obj, raw = s5.load_strict_json(p)',
    'canon = s5.canonical_json_bytes(s5.canonicalize_contribution(obj))',
    'assert raw == canon, f"canonical mismatch: {len(raw)} vs {len(canon)}"',
    'print(s5.sha256_bytes(canon))',
  ].join('\n');
  const parityRun = spawnSync('python3', ['-B', '-c', parityPy], { encoding: 'utf8' });
  assert.equal(parityRun.status, 0, parityRun.stderr);
  assert.equal(parityRun.stdout.trim(), PINNED_CONTRIBUTION_V5_SHA256);
});

test('settlement-005 bio-lab tasks, active-only dependencies, 7 longevity links, source_refs, and claims hygiene satisfy domain invariants', () => {
  const scenario = validateSettlement005Scenario(JSON.parse(readFileSync(SCENARIO_V5_PATH, 'utf8')));
  const contribText = readFileSync(CONTRIBUTION_V5_PATH, 'utf8');
  const docText = readFileSync(S5_DOC_PATH, 'utf8');
  const parsed = validateSettlement005Contribution(
    JSON.parse(contribText),
    scenario,
    PINNED_SCENARIO_V5_SHA256,
  );

  assert.equal(parsed.schema, SETTLEMENT_005_CONTRIBUTION_SCHEMA);
  assert.equal(parsed.scenario_id, SETTLEMENT_005_SCENARIO_ID);
  assert.equal(parsed.scenario_sha256, PINNED_SCENARIO_V5_SHA256);
  assert.equal(parsed.repo, 'bioprinting-workbench');
  assert.equal(parsed.zone_id, 'bio-lab');
  assert.equal(parsed.generated_by, SETTLEMENT_005_GENERATED_BY);
  assert.deepEqual(parsed.capabilities, []);
  assert.equal(parsed.tasks.length, 4);
  assert.equal(parsed.longevity_links.length, 7);
  assert.equal(typeof parsed.longevity_note, 'string');
  assert.ok(parsed.longevity_note.length > 0);

  // Active dependencies only; zero retired repos.
  const depRepos = parsed.dependencies.map(d => d.on_repo);
  assert.deepEqual(depRepos, [...EXPECTED_ACTIVE_DEPENDENCIES]);
  for (const retired of RETIRED_REPOS) {
    assert.ok(!depRepos.includes(retired), `Retired repo ${retired} must not appear in dependencies`);
  }

  const taskById = new Map(parsed.tasks.map(t => [t.task_id, t]));
  assert.deepEqual([...taskById.keys()], [
    'bioprinting-workbench:bioink-handling',
    'bioprinting-workbench:deep-space-krogh-slab-transport-comparison',
    'bioprinting-workbench:printed-construct-imaging',
    'bioprinting-workbench:printer-prep-nozzle-cleaning',
  ]);
  assert.deepEqual(taskById.get('bioprinting-workbench:bioink-handling').site_ids, [...BIO_LAB_CREWED_SITE_IDS]);
  assert.deepEqual(
    taskById.get('bioprinting-workbench:deep-space-krogh-slab-transport-comparison').site_ids,
    [DEEP_SPACE_SITE_ID],
  );
  assert.equal(
    taskById.get('bioprinting-workbench:deep-space-krogh-slab-transport-comparison').safety_class,
    'S0_software_only',
  );

  // Verify all 7 expected longevity_links with exact hallmarks, approach, evidence_level, evidence_depth, owner_review_status, source_ref.
  const expectedLinks = {
    'bioprinting-workbench:krogh-slab-vascular-diffusion-model': {
      hallmarks: ['stem_cell_exhaustion'],
      approach: 'tissue_engineering',
      evidence_level: 'in_silico_model',
      evidence_depth: 'in_silico_or_synthetic_only',
      owner_review_status: 'not_applicable_synthetic_or_curriculum',
      source_ref: 'src/vascular-supply.js',
      patterns: [/src\/oxygen3d\.js/, /src\/oxygen\.js/, /src\/oxygen-handoff\.js/],
    },
    'bioprinting-workbench:vascular-diffusion-construct-literature': {
      hallmarks: ['stem_cell_exhaustion'],
      approach: 'tissue_engineering',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      source_ref: 'docs/VASCULAR_SUPPLY.md',
      patterns: [/Mansouri & Leipzig 2021/, /Zhang et al\. 2025/],
    },
    'bioprinting-workbench:culture-senescence-and-senolytic-limits': {
      hallmarks: ['cellular_senescence'],
      approach: 'in_vitro_models',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      source_ref: 'src/cell-evidence.js',
      patterns: [/PMC6691995/, /PMID 42775553/, /senolytic-review-2026/],
    },
    'bioprinting-workbench:mtor-rapamycin-mouse-boundary': {
      hallmarks: ['deregulated_nutrient_sensing'],
      approach: 'pharmacological',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      source_ref: 'src/geroscience-evidence.js',
      patterns: [/PMID 19587680/, /abstract-only/i, /mouse-only/i],
    },
    'bioprinting-workbench:methylation-clock-and-reprogramming-limits': {
      hallmarks: ['epigenetic_alterations'],
      approach: 'in_vitro_models',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      source_ref: 'src/aging-evidence.js',
      patterns: [/PMC6691995/, /PMID 24138928/, /PMID 27984723/, /do not demonstrate functional rejuvenation/i],
    },
    'bioprinting-workbench:oxygen-diffusion-and-nad-boundary': {
      hallmarks: ['mitochondrial_dysfunction'],
      approach: 'in_vitro_models',
      evidence_level: 'in_silico_model',
      evidence_depth: 'in_silico_or_synthetic_only',
      owner_review_status: 'not_applicable_synthetic_or_curriculum',
      source_ref: 'src/oxygen-handoff-compare.js',
      patterns: [/5a0fe1fa/, /nad-review-2026/, /PMID 42669985/, /src\/oxygen3d\.js/],
    },
    'bioprinting-workbench:hpsc-genomic-instability-selection-audit': {
      hallmarks: ['genomic_instability'],
      approach: 'in_vitro_models',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      source_ref: 'src/genome-restore.js',
      patterns: [/PMC5427175/, /PMC7355123/, /PMC11387781/, /PMC11408116/],
    },
  };

  const linkById = new Map(parsed.longevity_links.map(l => [l.link_id, l]));
  assert.deepEqual([...linkById.keys()].sort(), Object.keys(expectedLinks).sort());
  for (const [linkId, spec] of Object.entries(expectedLinks)) {
    const link = linkById.get(linkId);
    assert.ok(link, `Missing link ${linkId}`);
    assert.deepEqual(link.hallmarks, spec.hallmarks);
    assert.equal(link.approach, spec.approach);
    assert.equal(link.evidence_level, spec.evidence_level);
    assert.equal(link.evidence_depth, spec.evidence_depth);
    assert.equal(link.owner_review_status, spec.owner_review_status);
    assert.equal(link.source_ref, spec.source_ref);
    for (const pattern of spec.patterns) {
      assert.match(link.description, pattern, `${linkId} description missing ${pattern}`);
    }
  }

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
  assert.ok(parsed.gates.some(g => /sole active bio-lab repository/i.test(g)));
  assert.ok(parsed.gates.some(g => /5a0fe1fa/.test(g)));
  assert.ok(parsed.gates.some(g => /src\/custody-receipt\.js/.test(g)));
  assert.ok(parsed.gates.some(g => /docs\/LAB_FABRICATION_CONTEXT\.md/.test(g)));

  // Docs cite all primary open-access and abstract-only identifiers across the 7 links.
  for (const token of [
    '10.1063/5.0048837',
    '10.1088/1758-5090/ac4fb5',
    '10.1088/1758-5090/ad0b3f',
    '10.1016/j.actbio.2025.06.006',
    'PMC6691995',
    'PMID 42775553',
    'PMID 19587680',
    'PMID 24138928',
    'PMID 27984723',
    'PMID 42669985',
    'PMC5427175',
    'PMC7355123',
    'PMC11387781',
    'PMC11408116',
    VENDORED_SPHERE_FIXTURE_SHA256,
  ]) {
    assert.ok(docText.includes(token), `docs/settlement-005.md missing citation/token ${token}`);
  }

  // Claims-language check on authored source, emitted contribution JSON, and docs.
  assert.deepEqual(scanText(readFileSync(S5_SRC_PATH, 'utf8'), 'settlement-005.js'), []);
  assert.deepEqual(scanText(contribText, 'operations-contribution.json'), []);
  assert.deepEqual(scanText(docText, 'settlement-005.md'), []);
});

test('validators enforce settlement-005 live-dependency, retired_repos, owner_review_status, and non-overclaiming invariants', () => {
  const scenario = validateSettlement005Scenario(JSON.parse(readFileSync(SCENARIO_V5_PATH, 'utf8')));
  const validContrib = JSON.parse(readFileSync(CONTRIBUTION_V5_PATH, 'utf8'));
  assert.deepEqual(collectSettlement005ScenarioErrors(scenario), []);
  assert.deepEqual(
    collectSettlement005ContributionErrors(validContrib, scenario, PINNED_SCENARIO_V5_SHA256),
    [],
  );

  // Canonicalization sorts unsorted arrays deterministically.
  const scrambled = structuredClone(validContrib);
  scrambled.tasks.reverse();
  scrambled.tasks[0].site_ids.reverse();
  scrambled.longevity_links.reverse();
  scrambled.dependencies.reverse();
  assert.deepEqual(canonicalizeSettlement005Contribution(scrambled), validContrib);

  for (const mutateScenario of [
    s => { s.sites.find(site => site.site_id === DEEP_SPACE_SITE_ID).boundary_ref = ''; },
    s => { delete s.base_scenario.deep_space_ledgers_sha256; },
    s => { s.base_scenario.scenario_bytes = 0; },
    s => { s.retired_repos = []; },
    s => { s.retired_repos.reverse(); },
    s => { s.retired_repos[0].repo = 'bioprinting-workbench'; },
    s => { s.evidence_depth_grades = ['E1_in_vitro_or_correlative']; },
    s => { s.owner_review_statuses = ['pending']; },
    s => { s.schema = 'settlement-operations-scenario/2'; },
  ]) {
    const badScenario = structuredClone(scenario);
    mutateScenario(badScenario);
    assert.throws(() => validateSettlement005Scenario(badScenario));
  }

  const mutations = [
    c => { c.schema = 'operations-contribution/2'; },
    c => { c.scenario_id = 'settlement-004'; },
    c => { c.scenario_sha256 = '0'.repeat(64); },
    c => { c.repo = 'open-perfusion-rig'; },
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
    c => { delete c.longevity_links[0].owner_review_status; },
    c => { c.longevity_links[0].owner_review_status = 'approved'; },
    // All 7 strict non-overclaiming invariants:
    c => { c.longevity_links[0].evidence_depth = 'curriculum_only'; c.longevity_links[0].approach = 'in_vitro_models'; },
    c => { c.longevity_links[0].approach = 'education_training'; c.longevity_links[0].evidence_depth = 'E1_in_vitro_or_correlative'; },
    c => { c.longevity_links[0].evidence_depth = 'in_silico_or_synthetic_only'; c.longevity_links[0].evidence_level = 'literature_evidence_only'; },
    c => { c.longevity_links[0].evidence_level = 'synthetic_fixture'; c.longevity_links[0].evidence_depth = 'E1_in_vitro_or_correlative'; },
    c => { c.longevity_links[2].evidence_level = 'in_silico_model'; c.longevity_links[2].evidence_depth = 'E2_target_engagement'; },
    c => { c.longevity_links[2].evidence_depth = 'E4_human_or_lifespan'; c.longevity_links[2].evidence_level = 'in_silico_model'; },
    c => { c.longevity_links[0].evidence_depth = 'E1_in_vitro_or_correlative'; c.longevity_links[0].owner_review_status = 'not_applicable_synthetic_or_curriculum'; },
    // Live-only dependency enforcement:
    c => { c.dependencies.push({ on_repo: 'open-perfusion-rig', reason: 'Retired bio-lab repo' }); },
    c => { c.dependencies.push({ on_repo: 'organoid-oxygen-lab', reason: 'Retired bio-lab repo' }); },
    c => { c.dependencies.push({ on_repo: 'organoid-phenotyping', reason: 'Retired bio-lab repo' }); },
    c => { c.dependencies.push({ on_repo: 'nonexistent-repo', reason: 'Unknown repo' }); },
    c => { c.dependencies.push({ on_repo: 'bioprinting-workbench', reason: 'Self reference' }); },
    c => { c.dependencies.push({ on_repo: 'regen-workbench', reason: 'Duplicate dependency' }); },
    c => { c.longevity_links = []; c.longevity_note = null; },
    c => { c.gates = ['']; },
    c => { c.dependencies[0].reason = '   '; },
  ];
  for (const mutate of mutations) {
    const tampered = structuredClone(validContrib);
    mutate(tampered);
    assert.throws(() =>
      validateSettlement005Contribution(tampered, scenario, PINNED_SCENARIO_V5_SHA256),
    );
  }
});
