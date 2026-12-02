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
  EMPIRICAL_AUDIT_RECEIPT_PATHS,
  RESEARCH_EXCHANGE_SCHEMA,
  SETTLEMENT_006_CONTRIBUTION_PATH,
  SETTLEMENT_006_CONTRIBUTION_SCHEMA,
  SETTLEMENT_006_GENERATED_BY,
  SETTLEMENT_006_PRIMARY_TIE_BREAK_MODE,
  SETTLEMENT_006_SCENARIO_ID,
  SETTLEMENT_006_SCENARIO_SCHEMA,
  SETTLEMENT_006_SCENARIO_SHA256,
  SETTLEMENT_006_WORKSHEET_SCHEMA,
  VENDORED_SPHERE_FIXTURE_PATH,
  VENDORED_SPHERE_FIXTURE_SHA256,
  VIRTUAL_CELL_RESEARCH_EXCHANGE_HOOKS,
  buildSettlement006Contribution,
  buildSettlement006OwnerS3Worksheet,
  canonicalizeSettlement006Contribution,
  collectSettlement006ContributionErrors,
  collectSettlement006ScenarioErrors,
  collectSettlement006WorksheetErrors,
  getRequiredWorksheetReceiptPaths,
  getVirtualCellResearchExchangeHooks,
  serializeSettlement006Contribution,
  serializeSettlement006OwnerS3Worksheet,
  validateSettlement006Contribution,
  validateSettlement006OwnerS3Worksheet,
  validateSettlement006Scenario,
} from '../src/settlement-006.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const S6_SRC_PATH = fileURLToPath(new URL('../src/settlement-006.js', import.meta.url));
const S6_DOC_PATH = fileURLToPath(new URL('../docs/settlement-006.md', import.meta.url));
const SCENARIO_V6_PATH = fileURLToPath(
  new URL('../examples/settlement-006/scenario.json', import.meta.url),
);
const CONTRIBUTION_V6_PATH = fileURLToPath(
  new URL('../examples/settlement-006/operations-contribution.json', import.meta.url),
);
const WORKSHEET_V6_PATH = fileURLToPath(
  new URL('../examples/settlement-006/owner-s3-worksheet.json', import.meta.url),
);
const VENDORED_CONTRACT_PY = fileURLToPath(
  new URL('../scripts/settlement_006_contract.py', import.meta.url),
);
const EMIT_V6_CLI = fileURLToPath(
  new URL('../scripts/emit-settlement-006.mjs', import.meta.url),
);
const SPHERE_FIXTURE_PATH = resolve(REPO_ROOT, VENDORED_SPHERE_FIXTURE_PATH);

const PINNED_SCENARIO_V6_BYTES = 16069;
const PINNED_SCENARIO_V6_SHA256 =
  'ede4fbba0218b1fc2a05c4cf329e0730f952c81094161a45395d13ed16e92ff8';
const PINNED_CONTRACT_PY_BYTES = 96957;
const PINNED_CONTRACT_PY_SHA256 =
  '334ecabac318a5b1de02e80c9c0de48862f680bea3ca8269428d02e5cadc6aca';
const PINNED_CONTRIBUTION_V6_BYTES = 20157;
const PINNED_CONTRIBUTION_V6_SHA256 =
  '21646091b21da90bd5cfd967de0f3eda677fc0d25ccf429b0c4538911bcacf13';
const PINNED_WORKSHEET_V6_BYTES = 31132;
const PINNED_WORKSHEET_V6_SHA256 =
  '03f3e00ed9461f7cc34075f50127b41bb845c790e1f5739acf1fa540df7e8310';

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

function readReceiptPinsFromDisk() {
  const pins = {};
  for (const relPath of getRequiredWorksheetReceiptPaths()) {
    const raw = readFileSync(resolve(REPO_ROOT, relPath));
    pins[relPath] = { path: relPath, bytes: raw.length, sha256: sha256(raw) };
  }
  return pins;
}

test('src/settlement-006.js is pure browser-safe ESM and authored settlement-006 files contain zero host paths', () => {
  const source = readFileSync(S6_SRC_PATH, 'utf8');
  assert.doesNotMatch(source, /['"]node:/);
  assert.doesNotMatch(source, /\brequire\s*\(/);

  const forbiddenHostPrefix = ['/', 'workspace', '/'].join('');
  for (const filePath of [
    S6_SRC_PATH,
    S6_DOC_PATH,
    EMIT_V6_CLI,
    SCENARIO_V6_PATH,
    CONTRIBUTION_V6_PATH,
    WORKSHEET_V6_PATH,
  ]) {
    const text = readFileSync(filePath, 'utf8');
    assert.ok(!text.includes(forbiddenHostPrefix), `Unexpected host path in ${filePath}`);
  }
});

test('vendored settlement-006 scenario.json, settlement_006_contract.py, and sphere fixture match pinned bytes and SHA-256', () => {
  const scenarioRaw = readFileSync(SCENARIO_V6_PATH);
  assert.equal(scenarioRaw.length, PINNED_SCENARIO_V6_BYTES);
  assert.equal(sha256(scenarioRaw), PINNED_SCENARIO_V6_SHA256);
  assert.equal(SETTLEMENT_006_SCENARIO_SHA256, PINNED_SCENARIO_V6_SHA256);

  const scenarioText = scenarioRaw.toString('utf8');
  assert.ok(scenarioText.endsWith('\n') && !scenarioText.endsWith('\n\n'));
  assert.ok(!scenarioText.includes('\r'));

  const scenario = validateSettlement006Scenario(JSON.parse(scenarioText));
  assert.equal(scenario.schema, SETTLEMENT_006_SCENARIO_SCHEMA);
  assert.equal(scenario.scenario_id, SETTLEMENT_006_SCENARIO_ID);
  assert.equal(scenario.horizon, 'week');
  assert.equal(scenario.primary_tie_break_mode, SETTLEMENT_006_PRIMARY_TIE_BREAK_MODE);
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

test('committed settlement-006 contribution and S3 worksheet match module re-emit, CLI replay, and pinned SHA-256', () => {
  const scenario = validateSettlement006Scenario(JSON.parse(readFileSync(SCENARIO_V6_PATH, 'utf8')));
  const contribRaw = readFileSync(CONTRIBUTION_V6_PATH);
  const contribText = contribRaw.toString('utf8');
  const worksheetRaw = readFileSync(WORKSHEET_V6_PATH);
  const worksheetText = worksheetRaw.toString('utf8');

  assert.equal(contribRaw.length, PINNED_CONTRIBUTION_V6_BYTES);
  assert.equal(sha256(contribRaw), PINNED_CONTRIBUTION_V6_SHA256);
  assert.ok(contribText.endsWith('\n') && !contribText.endsWith('\n\n'));
  assert.ok(!contribText.includes('\r'));

  assert.equal(worksheetRaw.length, PINNED_WORKSHEET_V6_BYTES);
  assert.equal(sha256(worksheetRaw), PINNED_WORKSHEET_V6_SHA256);
  assert.ok(worksheetText.endsWith('\n') && !worksheetText.endsWith('\n\n'));
  assert.ok(!worksheetText.includes('\r'));

  const builtContrib = buildSettlement006Contribution({
    scenario,
    scenarioSha256: PINNED_SCENARIO_V6_SHA256,
    generatedBy: SETTLEMENT_006_GENERATED_BY,
  });
  assert.equal(
    serializeSettlement006Contribution(builtContrib, scenario, PINNED_SCENARIO_V6_SHA256),
    contribText,
  );

  const builtWorksheet = buildSettlement006OwnerS3Worksheet({
    contribution: builtContrib,
    scenario,
    scenarioSha256: PINNED_SCENARIO_V6_SHA256,
    receiptPinsByPath: readReceiptPinsFromDisk(),
    sourceContributionMeta: {
      path: SETTLEMENT_006_CONTRIBUTION_PATH,
      sha256: PINNED_CONTRIBUTION_V6_SHA256,
      bytes: PINNED_CONTRIBUTION_V6_BYTES,
    },
    generatedBy: SETTLEMENT_006_GENERATED_BY,
  });
  assert.equal(serializeSettlement006OwnerS3Worksheet(builtWorksheet, scenario), worksheetText);

  // CLI --check mode verifies both committed artifacts.
  const checkRun = spawnSync(process.execPath, [EMIT_V6_CLI, '--check'], { encoding: 'utf8' });
  assert.equal(checkRun.status, 0, checkRun.stderr);
  assert.match(checkRun.stdout, new RegExp(PINNED_CONTRIBUTION_V6_SHA256));
  assert.match(checkRun.stdout, new RegExp(PINNED_WORKSHEET_V6_SHA256));

  // CLI stdout mode reproduces contribution bytes byte-exact.
  const stdoutRun = spawnSync(process.execPath, [EMIT_V6_CLI], { encoding: 'utf8' });
  assert.equal(stdoutRun.status, 0, stdoutRun.stderr);
  assert.equal(stdoutRun.stdout, contribText);

  // CLI --out and --worksheet-out write byte-exact output and reject symlinks & malformed args.
  const dir = mkdtempSync(join(tmpdir(), 'bio-settlement-006-'));
  try {
    const outFile = join(dir, 'nested', 'operations-contribution.json');
    const wsFile = join(dir, 'nested', 'owner-s3-worksheet.json');
    const fileRun = spawnSync(
      process.execPath,
      [EMIT_V6_CLI, '--out', outFile, '--worksheet-out', wsFile],
      { encoding: 'utf8' },
    );
    assert.equal(fileRun.status, 0, fileRun.stderr);
    assert.deepEqual(readFileSync(outFile), contribRaw);
    assert.deepEqual(readFileSync(wsFile), worksheetRaw);

    const targetFile = join(dir, 'target.json');
    const linkFile = join(dir, 'link.json');
    writeFileSync(targetFile, '{}\n', 'utf8');
    symlinkSync(targetFile, linkFile);
    const symRun = spawnSync(process.execPath, [EMIT_V6_CLI, '--out', linkFile], {
      encoding: 'utf8',
    });
    assert.equal(symRun.status, 1);
    assert.match(symRun.stderr, /symlink/i);

    for (const badArgs of [
      ['--unknown'],
      ['--out'],
      ['--worksheet-out'],
      ['--scenario'],
      ['--check', '--check'],
      ['--out', outFile, '--out', outFile],
      ['positional'],
    ]) {
      const badRun = spawnSync(process.execPath, [EMIT_V6_CLI, ...badArgs], { encoding: 'utf8' });
      assert.equal(badRun.status, 1);
      assert.match(badRun.stderr, /Usage/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('settlement-006 scenario, contribution, and S3 worksheet pass vendored Python contract validator with canonical-byte parity', () => {
  const scenRun = spawnSync(
    'python3',
    ['-B', VENDORED_CONTRACT_PY, 'validate-scenario', SCENARIO_V6_PATH],
    { encoding: 'utf8' },
  );
  assert.equal(scenRun.status, 0, `Python scenario validator failed:\n${scenRun.stderr}\n${scenRun.stdout}`);
  assert.match(
    scenRun.stdout,
    /OK:.*scenario_id=settlement-006, schema=settlement-operations-scenario\/4, tie_break=prefer_non_humanoid_stationary_first, sites=9, zones=10, repos=14, retired=6/,
  );

  const valRun = spawnSync(
    'python3',
    [
      '-B',
      VENDORED_CONTRACT_PY,
      'validate-contribution',
      CONTRIBUTION_V6_PATH,
      '--scenario',
      SCENARIO_V6_PATH,
      '--repo-root',
      REPO_ROOT,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(valRun.status, 0, `Python contribution validator failed:\n${valRun.stderr}\n${valRun.stdout}`);
  assert.match(
    valRun.stdout,
    /OK:.*repo=bioprinting-workbench, zone=bio-lab, tasks=4, capabilities=0, longevity_links=8, dependencies=7/,
  );

  const wsRun = spawnSync(
    'python3',
    [
      '-B',
      VENDORED_CONTRACT_PY,
      'validate-worksheet',
      WORKSHEET_V6_PATH,
      '--repo-root',
      REPO_ROOT,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(wsRun.status, 0, `Python worksheet validator failed:\n${wsRun.stderr}\n${wsRun.stdout}`);
  assert.match(
    wsRun.stdout,
    /OK:.*repo=bioprinting-workbench, links=6, authorizing=False/,
  );

  // Confirm byte-exact canonical parity with Python's canonical_json_bytes for both files.
  const parityPy = [
    'import pathlib, sys',
    `sys.path.insert(0, ${JSON.stringify(resolve(REPO_ROOT, 'scripts'))})`,
    'import settlement_006_contract as s6',
    `cp = pathlib.Path(${JSON.stringify(CONTRIBUTION_V6_PATH)})`,
    'cobj, craw = s6.load_strict_json(cp)',
    'ccanon = s6.canonical_json_bytes(s6.canonicalize_contribution(cobj))',
    'assert craw == ccanon, f"contrib canonical mismatch: {len(craw)} vs {len(ccanon)}"',
    `wp = pathlib.Path(${JSON.stringify(WORKSHEET_V6_PATH)})`,
    'wobj, wraw = s6.load_strict_json(wp)',
    'wcanon = s6.canonical_json_bytes(wobj)',
    'assert wraw == wcanon, f"worksheet canonical mismatch: {len(wraw)} vs {len(wcanon)}"',
    `errs = s6.validate_owner_s3_worksheet(wobj, repo_root=pathlib.Path(${JSON.stringify(REPO_ROOT)}), raise_on_error=False)`,
    'assert errs == [], f"worksheet errors: {errs}"',
    'print(s6.sha256_bytes(ccanon), s6.sha256_bytes(wcanon))',
  ].join('\n');
  const parityRun = spawnSync('python3', ['-B', '-c', parityPy], { encoding: 'utf8' });
  assert.equal(parityRun.status, 0, parityRun.stderr);
  assert.equal(
    parityRun.stdout.trim(),
    `${PINNED_CONTRIBUTION_V6_SHA256} ${PINNED_WORKSHEET_V6_SHA256}`,
  );
});

test('settlement-006 NAD split, 8 longevity links, 6-link S3 worksheet, virtual-cell hooks, and claims hygiene satisfy domain invariants', () => {
  const scenario = validateSettlement006Scenario(JSON.parse(readFileSync(SCENARIO_V6_PATH, 'utf8')));
  const contribText = readFileSync(CONTRIBUTION_V6_PATH, 'utf8');
  const worksheetText = readFileSync(WORKSHEET_V6_PATH, 'utf8');
  const docText = readFileSync(S6_DOC_PATH, 'utf8');

  const parsed = validateSettlement006Contribution(
    JSON.parse(contribText),
    scenario,
    PINNED_SCENARIO_V6_SHA256,
  );
  const worksheet = validateSettlement006OwnerS3Worksheet(JSON.parse(worksheetText), scenario);

  assert.equal(parsed.schema, SETTLEMENT_006_CONTRIBUTION_SCHEMA);
  assert.equal(parsed.scenario_id, SETTLEMENT_006_SCENARIO_ID);
  assert.equal(parsed.scenario_sha256, PINNED_SCENARIO_V6_SHA256);
  assert.equal(parsed.repo, 'bioprinting-workbench');
  assert.equal(parsed.zone_id, 'bio-lab');
  assert.deepEqual(parsed.capabilities, []);
  assert.equal(parsed.tasks.length, 4);
  assert.equal(parsed.longevity_links.length, 8);

  // Active dependencies only; zero retired repos.
  const depRepos = parsed.dependencies.map(d => d.on_repo);
  assert.deepEqual(depRepos, [...EXPECTED_ACTIVE_DEPENDENCIES]);
  for (const retired of RETIRED_REPOS) {
    assert.ok(!depRepos.includes(retired));
  }

  // Verify old combined link is cleanly replaced by two distinct links.
  const linkById = new Map(parsed.longevity_links.map(l => [l.link_id, l]));
  assert.ok(!linkById.has('bioprinting-workbench:oxygen-diffusion-and-nad-boundary'));

  const oxyLink = linkById.get('bioprinting-workbench:oxygen-diffusion-cross-geometry-boundary');
  assert.ok(oxyLink);
  assert.deepEqual(oxyLink.hallmarks, ['mitochondrial_dysfunction']);
  assert.equal(oxyLink.evidence_level, 'in_silico_model');
  assert.equal(oxyLink.evidence_depth, 'in_silico_or_synthetic_only');
  assert.equal(oxyLink.owner_review_status, 'not_applicable_synthetic_or_curriculum');
  assert.equal(oxyLink.source_ref, 'src/oxygen-handoff-compare.js');

  const nadLink = linkById.get('bioprinting-workbench:nad-precursor-translation-limits');
  assert.ok(nadLink);
  assert.deepEqual(nadLink.hallmarks, ['mitochondrial_dysfunction']);
  assert.equal(nadLink.approach, 'pharmacological');
  assert.equal(nadLink.evidence_level, 'literature_evidence_only');
  assert.equal(nadLink.evidence_depth, 'E1_in_vitro_or_correlative');
  assert.equal(nadLink.owner_review_status, 'pending');
  assert.equal(nadLink.source_ref, 'src/geroscience-evidence.js');
  assert.match(nadLink.description, /nad-review-2026/);
  assert.match(nadLink.description, /PMID 42669985/);
  assert.match(nadLink.description, /src\/geroscience-evidence\.js/);

  // Counts: 6 pending empirical links + 2 synthetic links, 0 E4.
  const pendingLinks = parsed.longevity_links.filter(l => l.owner_review_status === 'pending');
  const syntheticLinks = parsed.longevity_links.filter(
    l => l.owner_review_status === 'not_applicable_synthetic_or_curriculum',
  );
  const e4Links = parsed.longevity_links.filter(l => l.evidence_depth === 'E4_human_or_lifespan');
  assert.equal(pendingLinks.length, 6);
  assert.equal(syntheticLinks.length, 2);
  assert.equal(e4Links.length, 0);

  // Verify S3 worksheet covers all 6 pending empirical links and pins all empirical audit JSONs.
  assert.equal(worksheet.schema_version, SETTLEMENT_006_WORKSHEET_SCHEMA);
  assert.equal(worksheet.authorizing, false);
  assert.equal(worksheet.human_adjudication_required, true);
  assert.equal(worksheet.agent_self_sign_forbidden, true);
  assert.equal(worksheet.source_contribution_path, SETTLEMENT_006_CONTRIBUTION_PATH);
  assert.equal(worksheet.source_contribution_sha256, PINNED_CONTRIBUTION_V6_SHA256);
  assert.equal(worksheet.source_contribution_bytes, PINNED_CONTRIBUTION_V6_BYTES);
  assert.equal(worksheet.links.length, 6);

  assert.deepEqual(
    worksheet.links.map(l => l.link_id).sort(),
    pendingLinks.map(l => l.link_id).sort(),
  );

  const pinnedPaths = new Set();
  for (const wlink of worksheet.links) {
    assert.equal(wlink.current_owner_review_status, 'pending');
    assert.notEqual(wlink.current_evidence_tier, 'E4_human_or_lifespan');
    assert.equal(wlink.proposed_owner_decision, null);
    assert.equal(wlink.reviewer_identity, null);
    assert.equal(wlink.review_date_utc, null);
    assert.equal(wlink.full_text_checked, false);
    for (const pin of wlink.receipt_pins) {
      pinnedPaths.add(pin.path);
      const diskRaw = readFileSync(resolve(REPO_ROOT, pin.path));
      assert.equal(pin.bytes, diskRaw.length, `bytes mismatch for ${pin.path}`);
      assert.equal(pin.sha256, sha256(diskRaw), `sha256 mismatch for ${pin.path}`);
    }
  }
  assert.equal(EMPIRICAL_AUDIT_RECEIPT_PATHS.length, 6);
  assert.ok(EMPIRICAL_AUDIT_RECEIPT_PATHS.includes('docs/method-recipes-audit.json'));
  for (const auditPath of EMPIRICAL_AUDIT_RECEIPT_PATHS) {
    assert.ok(pinnedPaths.has(auditPath), `Worksheet missing audit receipt pin ${auditPath}`);
  }

  // Verify hpsc-genomic-instability-selection-audit accurately separates cell-evidence vs method-recipes audits and cites EMBO Reports.
  const hpscWsLink = worksheet.links.find(
    l => l.link_id === 'bioprinting-workbench:hpsc-genomic-instability-selection-audit',
  );
  assert.ok(hpscWsLink);
  assert.ok(hpscWsLink.source_refs.includes('docs/method-recipes-audit.json'));
  const cellAuditPin = hpscWsLink.receipt_pins.find(p => p.path === 'docs/cell-evidence-audit.json');
  assert.ok(cellAuditPin);
  assert.match(cellAuditPin.note, /Merkle 2017, Halliwell 2020, and Sturm 2019/);
  assert.doesNotMatch(cellAuditPin.note, /Kurashima/);
  const methodRecipesPin = hpscWsLink.receipt_pins.find(
    p => p.path === 'docs/method-recipes-audit.json',
  );
  assert.ok(methodRecipesPin);
  assert.match(methodRecipesPin.note, /Kurashima 2024/);
  assert.match(methodRecipesPin.note, /EMBO Reports/);
  assert.ok(hpscWsLink.citations.some(c => c.includes('Kurashima K et al. (2024), EMBO Reports')));
  for (const text of [readFileSync(S6_SRC_PATH, 'utf8'), contribText, worksheetText, docText]) {
    assert.ok(!text.includes('EMBO J'), 'Unexpected stale journal name EMBO J');
  }

  // Verify pure-data Research Exchange virtual-cell hooks.
  const hooks = getVirtualCellResearchExchangeHooks();
  assert.deepEqual(hooks, VIRTUAL_CELL_RESEARCH_EXCHANGE_HOOKS);
  assert.equal(hooks.exchangeSchema, RESEARCH_EXCHANGE_SCHEMA);
  assert.equal(hooks.evidenceDepth, 'in_silico_or_synthetic_only');
  assert.equal(hooks.ownerReviewStatus, 'not_applicable_synthetic_or_curriculum');
  assert.equal(hooks.foreignModelRunStatus, 'unsupported-foreign');
  assert.equal(hooks.publicationReviewStatus, 'not-approved');
  assert.equal(hooks.claimsTissueViability, false);
  assert.equal(hooks.claimsPrintability, false);
  const toolNames = hooks.tools.map(t => t.name);
  for (const expectedTool of ['LUNA (EPFL MLBio)', 'CellGemma', 'Arc State ST/SE', 'Arc Stack']) {
    assert.ok(toolNames.includes(expectedTool), `Missing virtual-cell hook ${expectedTool}`);
  }

  // Docs pin exact hashes & tools.
  for (const token of [
    PINNED_SCENARIO_V6_SHA256,
    PINNED_CONTRACT_PY_SHA256,
    PINNED_CONTRIBUTION_V6_SHA256,
    PINNED_WORKSHEET_V6_SHA256,
    'docs/method-recipes-audit.json',
    '795977a38e5b45e321778c25e5c10190f4b17db1546f11bf21db7c44b6c767cc',
    'EMBO Reports',
    'oxygen-diffusion-cross-geometry-boundary',
    'nad-precursor-translation-limits',
    'PMID 42669985',
    'LUNA (EPFL MLBio)',
    'CellGemma',
    'Arc State ST/SE',
    'Arc Stack',
    RESEARCH_EXCHANGE_SCHEMA,
  ]) {
    assert.ok(docText.includes(token), `docs/settlement-006.md missing token ${token}`);
  }

  // Claims-language check on authored source, emitted JSON artifacts, and docs.
  assert.deepEqual(scanText(readFileSync(S6_SRC_PATH, 'utf8'), 'settlement-006.js'), []);
  assert.deepEqual(scanText(contribText, 'operations-contribution.json'), []);
  assert.deepEqual(scanText(worksheetText, 'owner-s3-worksheet.json'), []);
  assert.deepEqual(scanText(docText, 'settlement-006.md'), []);
});

test('validators enforce settlement-006 contribution and fail-closed owner-S3 worksheet anti-rubber-stamp invariants', () => {
  const scenario = validateSettlement006Scenario(JSON.parse(readFileSync(SCENARIO_V6_PATH, 'utf8')));
  const validContrib = JSON.parse(readFileSync(CONTRIBUTION_V6_PATH, 'utf8'));
  const validWorksheet = JSON.parse(readFileSync(WORKSHEET_V6_PATH, 'utf8'));

  assert.deepEqual(collectSettlement006ScenarioErrors(scenario), []);
  assert.deepEqual(
    collectSettlement006ContributionErrors(validContrib, scenario, PINNED_SCENARIO_V6_SHA256),
    [],
  );
  assert.deepEqual(collectSettlement006WorksheetErrors(validWorksheet, scenario), []);

  const scrambled = structuredClone(validContrib);
  scrambled.tasks.reverse();
  scrambled.longevity_links.reverse();
  scrambled.dependencies.reverse();
  assert.deepEqual(canonicalizeSettlement006Contribution(scrambled), validContrib);

  const hostPathSample = ['', 'workspace', 'bioprinting-workbench', 'src', 'a.js'].join('/');

  for (const mutateScenario of [
    s => { s.schema = 'settlement-operations-scenario/3'; },
    s => { s.primary_tie_break_mode = 'standard'; },
    s => { s.allocation_tie_break_modes = ['standard']; },
    s => { s.disclaimer = hostPathSample; },
  ]) {
    const bad = structuredClone(scenario);
    mutateScenario(bad);
    assert.throws(() => validateSettlement006Scenario(bad));
  }

  for (const mutateContrib of [
    c => { c.schema = 'operations-contribution/3'; },
    c => { c.scenario_id = 'settlement-005'; },
    c => { c.scenario_sha256 = '0'.repeat(64); },
    c => { c.disclaimer = hostPathSample; },
    c => { c.longevity_links[0].evidence_depth = 'E1_in_vitro_or_correlative'; c.longevity_links[0].owner_review_status = 'not_applicable_synthetic_or_curriculum'; },
    c => { c.longevity_links[2].evidence_level = 'in_silico_model'; c.longevity_links[2].evidence_depth = 'E2_target_engagement'; },
    c => { c.dependencies.push({ on_repo: 'open-perfusion-rig', reason: 'Retired repo' }); },
  ]) {
    const bad = structuredClone(validContrib);
    mutateContrib(bad);
    assert.throws(() =>
      validateSettlement006Contribution(bad, scenario, PINNED_SCENARIO_V6_SHA256),
    );
  }

  for (const mutateWorksheet of [
    w => { w.authorizing = true; },
    w => { w.human_adjudication_required = false; },
    w => { w.agent_self_sign_forbidden = false; },
    w => { w.links[0].proposed_owner_decision = 'approved'; },
    w => { w.links[0].reviewer_identity = 'agent'; },
    w => { w.links[0].review_date_utc = '2026-12-02T00:00:00Z'; },
    w => { w.links[0].full_text_checked = true; },
    w => { w.links[0].current_evidence_tier = 'E4_human_or_lifespan'; },
    w => { w.links[0].current_owner_review_status = 'reviewed_with_claim_limits'; },
    w => { w.links[0].receipt_pins = []; },
    w => { w.links[0].falsification_criteria = []; },
    w => { w.links[0].claim_limits = []; },
    w => { w.links[0].priority_rank = 0; },
    w => { w.disclaimer = hostPathSample; },
  ]) {
    const bad = structuredClone(validWorksheet);
    mutateWorksheet(bad);
    assert.throws(() => validateSettlement006OwnerS3Worksheet(bad, scenario));
  }
});
