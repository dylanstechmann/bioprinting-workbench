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
  EXCHANGE_SCHEMA,
  applyResearchImport,
  emptyExchangeState,
  parseResearchBundle,
  previewResearchImport,
  validateResearchBundle,
  verifyArtifactFiles,
} from '../src/research-exchange.js';
import {
  VIRTUAL_CELL_EXCHANGE_BOUNDARIES,
  VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR,
  VIRTUAL_CELL_EXCHANGE_BUNDLE_ID,
  VIRTUAL_CELL_EXCHANGE_BUNDLE_PATH,
  VIRTUAL_CELL_FIXTURE_SPECS,
  buildVirtualCellExchangeBundle,
  getVirtualCellFixturePayloads,
  validateVirtualCellFixturePayload,
} from '../src/virtual-cell-exchange-bundle.js';
import {
  DEEP_SPACE_SITE_ID,
  SETTLEMENT_007_CONTRIBUTION_SCHEMA,
  SETTLEMENT_007_GENERATED_BY,
  SETTLEMENT_007_PRIMARY_TIE_BREAK_MODE,
  SETTLEMENT_007_SCENARIO_ID,
  SETTLEMENT_007_SCENARIO_SCHEMA,
  SETTLEMENT_007_SCENARIO_SHA256,
  VIRTUAL_CELL_EVIDENCE_DEPTH_CAP,
  buildSettlement007Contribution,
  canonicalizeSettlement007Contribution,
  collectSettlement007ContributionErrors,
  collectSettlement007ScenarioErrors,
  serializeSettlement007Contribution,
  validateSettlement007Contribution,
  validateSettlement007Scenario,
} from '../src/settlement-007.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const VC_BUNDLE_SRC_PATH = fileURLToPath(
  new URL('../src/virtual-cell-exchange-bundle.js', import.meta.url),
);
const S7_SRC_PATH = fileURLToPath(new URL('../src/settlement-007.js', import.meta.url));
const S7_DOC_PATH = fileURLToPath(new URL('../docs/settlement-007.md', import.meta.url));
const SCENARIO_V7_PATH = fileURLToPath(
  new URL('../examples/settlement-007/scenario.json', import.meta.url),
);
const CONTRIBUTION_V7_PATH = fileURLToPath(
  new URL('../examples/settlement-007/operations-contribution.json', import.meta.url),
);
const BUNDLE_DIR_PATH = resolve(REPO_ROOT, VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR);
const BUNDLE_JSON_PATH = resolve(REPO_ROOT, VIRTUAL_CELL_EXCHANGE_BUNDLE_PATH);
const VENDORED_CONTRACT_PY = fileURLToPath(
  new URL('../scripts/settlement_007_contract.py', import.meta.url),
);
const EMIT_V7_CLI = fileURLToPath(
  new URL('../scripts/emit-settlement-007.mjs', import.meta.url),
);

const PINNED_SCENARIO_V7_BYTES = 16908;
const PINNED_SCENARIO_V7_SHA256 =
  'c116fd948ed6bd31aa4b4f4145330ab20ae06b77cb656273a021050c145ab475';
const PINNED_CONTRACT_PY_BYTES = 107744;
const PINNED_CONTRACT_PY_SHA256 =
  '90c3245a41067833281c309ffb885be0e30c7be7a5256885f92b5f444c2f511e';
const PINNED_CONTRIBUTION_V7_BYTES = 23795;
const PINNED_CONTRIBUTION_V7_SHA256 =
  '3ebc9325933328c72ae1e951ef48adfa1c8b3f6e2818ebdb3f15ca36c7528a4d';
const PINNED_BUNDLE_JSON_BYTES = 14443;
const PINNED_BUNDLE_JSON_SHA256 =
  '3cff6b67dd222241d83042abe0577b2b644e0b4b9e0526278742db9d190d838e';
const PINNED_CANONICAL_BUNDLE_SHA256 =
  '884fec7753c9083b7259a49e72b89139c614fb56da578ebdf618827a3e935bf1';

const PINNED_FIXTURES = Object.freeze({
  'luna-vascularized-construct-3d.json': {
    adapterId: 'luna',
    schemaVersion: 'luna-spatial-request/1',
    bytes: 1702,
    sha256: 'bc9528ea1388e6b82c3cd742684bf6bc43d83fb6b664f288c0d75320cfcbbe04',
  },
  'cellgemma-scaffold-stress-screen.json': {
    adapterId: 'cellgemma',
    schemaVersion: 'cellgemma-perturbation-request/1',
    bytes: 1769,
    sha256: 'eda43a7a36c0223aaaed17245a484c9eec25532f2504aab3ad5604791cbbe900',
  },
  'arc-state-st-construct-niche.json': {
    adapterId: 'arc-state-st',
    schemaVersion: 'arc-state-st-request/1',
    bytes: 1788,
    sha256: '63e6cbea8b1f114d336e81b8ded35334381a257cb643a319aec338622e83752b',
  },
  'arc-stack-construct-context.json': {
    adapterId: 'arc-stack',
    schemaVersion: 'arc-stack-request/1',
    bytes: 2086,
    sha256: 'a61a6530e4cb9a3606aaea012ce0756ab4d439317cf8c518233616a3dcb46221',
  },
});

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

test('src/virtual-cell-exchange-bundle.js and src/settlement-007.js are pure browser-safe ESM with zero host paths and zero scanClaims findings', () => {
  for (const srcPath of [VC_BUNDLE_SRC_PATH, S7_SRC_PATH]) {
    const source = readFileSync(srcPath, 'utf8');
    assert.doesNotMatch(source, /['"]node:/, `${srcPath} must not import node:*`);
    assert.doesNotMatch(source, /\brequire\s*\(/, `${srcPath} must not call require()`);
    assert.deepEqual(scanText(source, srcPath), []);
  }

  const forbiddenHostPrefix = ['/', 'workspace', '/'].join('');
  const checkedFiles = [
    VC_BUNDLE_SRC_PATH,
    S7_SRC_PATH,
    S7_DOC_PATH,
    EMIT_V7_CLI,
    SCENARIO_V7_PATH,
    CONTRIBUTION_V7_PATH,
    BUNDLE_JSON_PATH,
    ...Object.keys(PINNED_FIXTURES).map(name => join(BUNDLE_DIR_PATH, name)),
  ];
  for (const filePath of checkedFiles) {
    const text = readFileSync(filePath, 'utf8');
    assert.ok(!text.includes(forbiddenHostPrefix), `Unexpected host path in ${filePath}`);
    assert.deepEqual(scanText(text, filePath), [], `Claims scan finding in ${filePath}`);
  }
});

test('vendored settlement-007 scenario.json and settlement_007_contract.py match frozen pins', () => {
  const scenarioRaw = readFileSync(SCENARIO_V7_PATH);
  assert.equal(scenarioRaw.length, PINNED_SCENARIO_V7_BYTES);
  assert.equal(sha256(scenarioRaw), PINNED_SCENARIO_V7_SHA256);
  assert.equal(SETTLEMENT_007_SCENARIO_SHA256, PINNED_SCENARIO_V7_SHA256);

  const scenario = validateSettlement007Scenario(JSON.parse(scenarioRaw.toString('utf8')));
  assert.equal(scenario.schema, SETTLEMENT_007_SCENARIO_SCHEMA);
  assert.equal(scenario.scenario_id, SETTLEMENT_007_SCENARIO_ID);
  assert.equal(scenario.primary_tie_break_mode, SETTLEMENT_007_PRIMARY_TIE_BREAK_MODE);
  assert.equal(scenario.sites.length, 9);
  assert.equal(scenario.zones.length, 10);
  assert.equal(scenario.contributing_repos.length, 14);
  assert.equal(scenario.retired_repos.length, 6);
  assert.deepEqual(scenario.virtual_cell_adapter_statuses, [
    'cataloged_only',
    'schema_stub',
    'offline_dry_run_fixture',
    'live_inference_disabled',
  ]);
  const deepSpaceSite = scenario.sites.find(s => s.site_id === DEEP_SPACE_SITE_ID);
  assert.ok(deepSpaceSite && deepSpaceSite.tier === 'comparative_transit_ledger');

  const contractRaw = readFileSync(VENDORED_CONTRACT_PY);
  assert.equal(contractRaw.length, PINNED_CONTRACT_PY_BYTES);
  assert.equal(sha256(contractRaw), PINNED_CONTRACT_PY_SHA256);
});

test('Research Exchange virtual-cell bundle and 4 dry-run fixtures validate via JS validateResearchBundle, verifyArtifactFiles, previewResearchImport, and applyResearchImport', async () => {
  const built = await buildVirtualCellExchangeBundle();
  assert.equal(built.bundle.schema, EXCHANGE_SCHEMA);
  assert.equal(built.bundle.bundleId, VIRTUAL_CELL_EXCHANGE_BUNDLE_ID);
  assert.equal(built.bundleByteLength, PINNED_BUNDLE_JSON_BYTES);
  assert.equal(built.bundleSha256, PINNED_BUNDLE_JSON_SHA256);
  assert.equal(built.canonicalBundleSha256, PINNED_CANONICAL_BUNDLE_SHA256);
  assert.equal(built.boundaries.claimsTissueViability, false);
  assert.equal(built.boundaries.claimsPrintability, false);
  assert.equal(built.boundaries.status, 'unsupported-foreign');
  assert.equal(built.boundaries.sourceClass, 'synthetic-fixture');
  assert.equal(built.boundaries.reviewState, 'unreviewed');
  assert.equal(built.boundaries.publicationReviewStatus, 'not-approved');

  const diskBundleRaw = readFileSync(BUNDLE_JSON_PATH);
  assert.equal(diskBundleRaw.length, PINNED_BUNDLE_JSON_BYTES);
  assert.equal(sha256(diskBundleRaw), PINNED_BUNDLE_JSON_SHA256);
  assert.equal(diskBundleRaw.toString('utf8'), built.bundleText);

  const parsedBundle = validateResearchBundle(parseResearchBundle(diskBundleRaw.toString('utf8')));
  assert.equal(parsedBundle.publicationReviewStatus, 'not-approved');
  assert.equal(parsedBundle.privacyClassification, 'selected-for-exchange');
  assert.equal(parsedBundle.modelRuns.length, 4);
  assert.equal(parsedBundle.evidence.length, 4);
  assert.equal(parsedBundle.artifacts.length, 4);
  for (const run of parsedBundle.modelRuns) {
    assert.equal(run.status, 'unsupported-foreign');
    assert.match(run.note, /foreign metadata/);
    assert.match(run.note, /claimsTissueViability=false/);
    assert.match(run.note, /claimsPrintability=false/);
  }
  for (const ev of parsedBundle.evidence) {
    assert.equal(ev.sourceClass, 'synthetic-fixture');
    assert.equal(ev.reviewState, 'unreviewed');
  }
  for (const card of parsedBundle.hypotheses) {
    assert.equal(card.reviewStatus, 'unreviewed');
  }

  const diskFiles = [];
  for (const [filename, expected] of Object.entries(PINNED_FIXTURES)) {
    const raw = readFileSync(join(BUNDLE_DIR_PATH, filename));
    assert.equal(raw.length, expected.bytes, `${filename} byte length`);
    assert.equal(sha256(raw), expected.sha256, `${filename} sha256`);
    const payload = JSON.parse(raw.toString('utf8'));
    assert.equal(payload.schema_version, expected.schemaVersion);
    assert.equal(payload.target_repo, 'bioprinting-workbench');
    validateVirtualCellFixturePayload(expected.adapterId, payload);
    diskFiles.push({ filename, bytes: new Uint8Array(raw) });
  }

  const verified = await verifyArtifactFiles(parsedBundle, diskFiles);
  assert.equal(verified.verified.length, 4);
  assert.deepEqual(verified.failed, []);

  // Tampering any single byte fails verification.
  const tamperedFiles = diskFiles.map((f, idx) =>
    idx === 0 ? { filename: f.filename, bytes: new Uint8Array([...f.bytes.slice(0, -1), 0x20]) } : f,
  );
  const tamperedVerify = await verifyArtifactFiles(parsedBundle, tamperedFiles);
  assert.equal(tamperedVerify.verified.length, 3);
  assert.equal(tamperedVerify.failed.length, 1);
  assert.equal(tamperedVerify.failed[0].reason, 'hash mismatch');

  // Preview and apply against empty state, then confirm idempotent re-import.
  const empty = emptyExchangeState();
  const preview = await previewResearchImport(parsedBundle, empty);
  assert.equal(preview.bundleSha256, PINNED_CANONICAL_BUNDLE_SHA256);
  assert.deepEqual(preview.conflicts, []);
  assert.deepEqual(preview.blockedReasons, []);
  assert.equal(preview.creates.length, 16);
  assert.ok(preview.warnings.some(w => /Foreign model runs/.test(w)));
  assert.ok(preview.warnings.some(w => /not-approved/.test(w)));

  const applied = await applyResearchImport(preview, empty, parsedBundle);
  assert.equal(applied.hypotheses.length, 2);
  assert.equal(applied.queries.length, 2);
  assert.equal(applied.modelRuns.length, 4);
  assert.equal(applied.evidence.length, 4);
  assert.equal(applied.artifacts.length, 4);

  const repeatPreview = await previewResearchImport(parsedBundle, applied);
  assert.equal(repeatPreview.creates.length, 0);
  assert.equal(repeatPreview.duplicates.length, 16);
  assert.deepEqual(repeatPreview.conflicts, []);

  // Fixture helper returns validated clones.
  assert.equal(getVirtualCellFixturePayloads().length, 4);
});

test('committed settlement-007 operations-contribution.json matches module re-emit, CLI --check, and CLI replay', () => {
  const scenario = validateSettlement007Scenario(JSON.parse(readFileSync(SCENARIO_V7_PATH, 'utf8')));
  const contribRaw = readFileSync(CONTRIBUTION_V7_PATH);
  const contribText = contribRaw.toString('utf8');

  assert.equal(contribRaw.length, PINNED_CONTRIBUTION_V7_BYTES);
  assert.equal(sha256(contribRaw), PINNED_CONTRIBUTION_V7_SHA256);
  assert.ok(contribText.endsWith('\n') && !contribText.endsWith('\n\n'));
  assert.ok(!contribText.includes('\r'));

  const builtContrib = buildSettlement007Contribution({
    scenario,
    scenarioSha256: PINNED_SCENARIO_V7_SHA256,
    generatedBy: SETTLEMENT_007_GENERATED_BY,
  });
  assert.equal(
    serializeSettlement007Contribution(builtContrib, scenario, PINNED_SCENARIO_V7_SHA256),
    contribText,
  );

  // Domain counts: 8 longevity links (6 pending, 2 synthetic, 0 E4), 4 virtual_cell_tool_hooks.
  assert.equal(builtContrib.schema, SETTLEMENT_007_CONTRIBUTION_SCHEMA);
  assert.equal(builtContrib.tasks.length, 4);
  assert.deepEqual(builtContrib.capabilities, []);
  assert.equal(builtContrib.longevity_links.length, 8);
  assert.equal(
    builtContrib.longevity_links.filter(l => l.owner_review_status === 'pending').length,
    6,
  );
  assert.equal(
    builtContrib.longevity_links.filter(
      l => l.owner_review_status === 'not_applicable_synthetic_or_curriculum',
    ).length,
    2,
  );
  assert.equal(
    builtContrib.longevity_links.filter(l => l.evidence_depth === 'E4_human_or_lifespan').length,
    0,
  );

  assert.equal(builtContrib.virtual_cell_tool_hooks.length, 4);
  assert.deepEqual(
    builtContrib.virtual_cell_tool_hooks.map(h => h.model_family),
    ['arc-stack', 'arc-state-st', 'cellgemma', 'luna'],
  );
  for (const hook of builtContrib.virtual_cell_tool_hooks) {
    assert.equal(hook.adapter_status, 'offline_dry_run_fixture');
    assert.equal(hook.evidence_depth_cap, VIRTUAL_CELL_EVIDENCE_DEPTH_CAP);
    assert.equal(hook.wet_lab_validation_required, true);
    assert.equal(hook.clinical_or_therapeutic_authorized, false);
    assert.ok(existsSync(resolve(REPO_ROOT, hook.source_ref)), `Missing ${hook.source_ref}`);
  }

  const depRepos = builtContrib.dependencies.map(d => d.on_repo);
  assert.deepEqual(depRepos, [...EXPECTED_ACTIVE_DEPENDENCIES]);
  for (const retired of RETIRED_REPOS) assert.ok(!depRepos.includes(retired));

  // CLI --check verifies all 6 committed files.
  const checkRun = spawnSync(process.execPath, [EMIT_V7_CLI, '--check'], { encoding: 'utf8' });
  assert.equal(checkRun.status, 0, checkRun.stderr);
  assert.match(checkRun.stdout, new RegExp(PINNED_CONTRIBUTION_V7_SHA256));
  assert.match(checkRun.stdout, new RegExp(PINNED_BUNDLE_JSON_SHA256));

  // CLI --out and --bundle-dir write byte-exact output and reject symlinks and malformed args.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-007-'));
  try {
    const outFile = join(dir, 'operations-contribution.json');
    const outBundleDir = join(dir, 'virtual-cell-exchange');
    const fileRun = spawnSync(
      process.execPath,
      [EMIT_V7_CLI, '--out', outFile, '--bundle-dir', outBundleDir],
      { encoding: 'utf8' },
    );
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.deepEqual(readFileSync(outFile), contribRaw);
    assert.deepEqual(readFileSync(join(outBundleDir, 'bundle.json')), readFileSync(BUNDLE_JSON_PATH));
    for (const filename of Object.keys(PINNED_FIXTURES)) {
      assert.deepEqual(
        readFileSync(join(outBundleDir, filename)),
        readFileSync(join(BUNDLE_DIR_PATH, filename)),
      );
    }

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    const symRun = spawnSync(process.execPath, [EMIT_V7_CLI, '--out', linkFile], {
      encoding: 'utf8',
    });
    assert.equal(symRun.status, 1);
    assert.match(symRun.stderr, /symlink/i);

    for (const badArgs of [['--unknown'], ['--out'], ['--bundle-dir'], ['--check', '--check']]) {
      const badRun = spawnSync(process.execPath, [EMIT_V7_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('vendored Python settlement_007_contract.py validates scenario and contribution with byte-exact canonical parity', () => {
  const scenRun = spawnSync(
    'python3',
    ['-B', VENDORED_CONTRACT_PY, 'validate-scenario', SCENARIO_V7_PATH],
    { encoding: 'utf8' },
  );
  assert.equal(scenRun.status, 0, `${scenRun.stderr}\n${scenRun.stdout}`);
  assert.match(
    scenRun.stdout,
    /OK:.*scenario_id=settlement-007, schema=settlement-operations-scenario\/5, tie_break=prefer_non_humanoid_stationary_first, sites=9, zones=10, repos=14, retired=6/,
  );

  const valRun = spawnSync(
    'python3',
    [
      '-B',
      VENDORED_CONTRACT_PY,
      'validate-contribution',
      CONTRIBUTION_V7_PATH,
      '--scenario',
      SCENARIO_V7_PATH,
      '--repo-root',
      REPO_ROOT,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(valRun.status, 0, `${valRun.stderr}\n${valRun.stdout}`);
  assert.match(
    valRun.stdout,
    /OK:.*repo=bioprinting-workbench, zone=bio-lab, tasks=4, capabilities=0, longevity_links=8, virtual_cell_tool_hooks=4, dependencies=7/,
  );

  const parityPy = [
    'import pathlib, sys',
    `sys.path.insert(0, ${JSON.stringify(resolve(REPO_ROOT, 'scripts'))})`,
    'import settlement_007_contract as s7',
    `cp = pathlib.Path(${JSON.stringify(CONTRIBUTION_V7_PATH)})`,
    'cobj, craw = s7.load_strict_json(cp)',
    'ccanon = s7.canonical_json_bytes(s7.canonicalize_contribution(cobj))',
    'assert craw == ccanon, f"canonical mismatch: {len(craw)} vs {len(ccanon)}"',
    'print(s7.sha256_bytes(ccanon))',
  ].join('\n');
  const parityRun = spawnSync('python3', ['-B', '-c', parityPy], { encoding: 'utf8' });
  assert.equal(parityRun.status, 0, parityRun.stderr);
  assert.equal(parityRun.stdout.trim(), PINNED_CONTRIBUTION_V7_SHA256);
});

test('cross-language compatibility smoke check with sibling regen-workbench bioprint_exchange.py and regen vc validate', () => {
  const regenTools = resolve(REPO_ROOT, '..', 'regen-workbench', 'tools');
  const regenPy = join(regenTools, 'regen.py');
  const bxPy = join(regenTools, 'bioprint_exchange.py');
  if (!existsSync(regenPy) || !existsSync(bxPy)) return;

  // 1. Validate bundle.json and 4 companion artifacts via Python bioprint_exchange.py.
  const bxCheck = [
    'import json, pathlib, sys',
    `sys.path.insert(0, ${JSON.stringify(regenTools)})`,
    'import bioprint_exchange as bx',
    `bdir = pathlib.Path(${JSON.stringify(BUNDLE_DIR_PATH)})`,
    'bundle = json.loads((bdir / "bundle.json").read_text(encoding="utf-8"))',
    'validated = bx.validate_bundle(bundle)',
    'files = [(a["filename"], (bdir / a["filename"]).read_bytes()) for a in validated["artifacts"]]',
    'ver = bx.verify_artifact_files(validated, files)',
    'assert len(ver["verified"]) == 4 and ver["failed"] == [], ver',
    'prev = bx.preview_import(validated, bx.empty_state())',
    'assert prev["conflicts"] == [] and prev["blockedReasons"] == [], prev',
    'applied = bx.apply_import(validated, bx.empty_state())',
    'assert len(applied["artifacts"]) == 4 and len(applied["modelRuns"]) == 4',
    'print(prev["bundleSha256"])',
  ].join('\n');
  const bxRun = spawnSync('python3', ['-B', '-c', bxCheck], { encoding: 'utf8' });
  assert.equal(bxRun.status, 0, bxRun.stderr);
  assert.equal(bxRun.stdout.trim(), PINNED_CANONICAL_BUNDLE_SHA256);

  // 2. Validate every companion fixture via live regen.py vc validate (and cellgemma validate).
  for (const [filename, meta] of Object.entries(PINNED_FIXTURES)) {
    const fpath = join(BUNDLE_DIR_PATH, filename);
    const vcRun = spawnSync(
      'python3',
      ['-B', regenPy, 'vc', 'validate', '--adapter', meta.adapterId, fpath],
      { encoding: 'utf8' },
    );
    assert.equal(vcRun.status, 0, `regen vc validate failed for ${filename}:\n${vcRun.stderr}`);
    const out = JSON.parse(vcRun.stdout);
    assert.equal(out.status, 'valid');
    assert.equal(out.schema_version, meta.schemaVersion);
    assert.equal(out.evidence_tier, 'in_silico_or_synthetic_only');
    assert.equal(out.confirmatory_claim_allowed, false);
    assert.equal(out.clinical_or_cosmetic_intervention_authorized, false);
    assert.equal(out.target_repo, 'bioprinting-workbench');
  }

  const cgRun = spawnSync(
    'python3',
    ['-B', regenPy, 'cellgemma', 'validate', join(BUNDLE_DIR_PATH, 'cellgemma-scaffold-stress-screen.json')],
    { encoding: 'utf8' },
  );
  assert.equal(cgRun.status, 0, cgRun.stderr);
  assert.equal(JSON.parse(cgRun.stdout).status, 'valid');
});

test('validators fail closed on tampered settlement-007 scenarios, virtual_cell_tool_hooks, and docs pin all hashes', () => {
  const scenario = validateSettlement007Scenario(JSON.parse(readFileSync(SCENARIO_V7_PATH, 'utf8')));
  const validContrib = JSON.parse(readFileSync(CONTRIBUTION_V7_PATH, 'utf8'));

  assert.deepEqual(collectSettlement007ScenarioErrors(scenario), []);
  assert.deepEqual(
    collectSettlement007ContributionErrors(validContrib, scenario, PINNED_SCENARIO_V7_SHA256),
    [],
  );

  const scrambled = structuredClone(validContrib);
  scrambled.virtual_cell_tool_hooks.reverse();
  assert.deepEqual(canonicalizeSettlement007Contribution(scrambled), validContrib);

  const hostPathSample = ['', 'workspace', 'bioprinting-workbench', 'src', 'a.js'].join('/');

  for (const mutate of [
    c => { c.virtual_cell_tool_hooks[0].evidence_depth_cap = 'E1_in_vitro_or_correlative'; },
    c => { c.virtual_cell_tool_hooks[0].wet_lab_validation_required = false; },
    c => { c.virtual_cell_tool_hooks[0].clinical_or_therapeutic_authorized = true; },
    c => { c.virtual_cell_tool_hooks[0].adapter_status = 'live_ready'; },
    c => { c.virtual_cell_tool_hooks[0].hook_id = c.longevity_links[0].link_id; },
    c => { c.virtual_cell_tool_hooks[0].model_family = 'LUNA_UPPER'; },
    c => { c.virtual_cell_tool_hooks[0].notes = hostPathSample; },
    c => { c.virtual_cell_tool_hooks.reverse(); },
  ]) {
    const bad = structuredClone(validContrib);
    mutate(bad);
    assert.throws(() =>
      validateSettlement007Contribution(bad, scenario, PINNED_SCENARIO_V7_SHA256),
    );
  }

  const docText = readFileSync(S7_DOC_PATH, 'utf8');
  for (const token of [
    PINNED_SCENARIO_V7_SHA256,
    PINNED_CONTRACT_PY_SHA256,
    PINNED_CONTRIBUTION_V7_SHA256,
    PINNED_BUNDLE_JSON_SHA256,
    PINNED_CANONICAL_BUNDLE_SHA256,
    ...Object.values(PINNED_FIXTURES).map(f => f.sha256),
    'unsupported-foreign',
    'synthetic-fixture',
    'unreviewed',
    'not-approved',
    'claimsTissueViability',
    'claimsPrintability',
  ]) {
    assert.ok(docText.includes(token), `docs/settlement-007.md missing ${token}`);
  }
  assert.equal(VIRTUAL_CELL_FIXTURE_SPECS.length, 4);
  assert.equal(VIRTUAL_CELL_EXCHANGE_BOUNDARIES.claimsTissueViability, false);
});
