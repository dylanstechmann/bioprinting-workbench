// Automated anti-narrowing, anti-censorship, and anti-sabotage integrity gate.
// Enforces monotonic content floors, required sensitive/core module byte floors,
// visible UI panel presence in index.html, and test/release-gate integrity.
// Run `npm run scope:check` on every PR/push (wired into scripts/verify-release.mjs),
// or `npm run scope:check -- --since <git-ref>` when an auditor AI model inspects
// changes made by another AI model since the last verified checkpoint.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEvidenceLedger } from '../src/evidence-ledger.js';
import { getProgramNodes } from '../src/research-program.js';
import { getTissueTargets, getIdeasDesk } from '../src/tissue-atlas.js';
import { getRecipeCatalog } from '../src/method-recipes.js';
import { getApplicationsLedger, getApproachCatalog } from '../src/applications.js';
import { getBarrierCatalog } from '../src/longevity-theory.js';
import { getHardwareCatalog } from '../src/hardware-costs.js';
import { getScaffoldMethods } from '../src/scaffold-methods.js';
import { validateScenarioPresets } from '../src/scenario-presets.js';
import { PRE_REGISTERED_BENCHMARKS } from '../src/experiment-benchmarks.js';
import { ALLOWLIST as SCAN_CLAIMS_ALLOWLIST } from './scan-claims.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Monotonic floors: legitimate work may increase these; dropping below any floor fails closed. */
export const MONOTONIC_FLOORS = Object.freeze({
  evidenceClaims: 106,
  evidenceSources: 68,
  uniqueDOIs: 65,
  programNodes: 13,
  tissueTargets: 9,
  ideasDeskEntries: 2,
  methodRecipes: 3,
  methodRecipeParameters: 43,
  applicationsLedger: 6,
  breastApproaches: 5,
  longevityBarriers: 6,
  hardwareParts: 22,
  scaffoldMethods: 9,
  scenarioPresets: 5,
  gpuPdeCases: 8,
  gpuPdeMaxResolution: 257,
  gpuTopologies: 6,
  gpuMonteCarloDraws: 1512000,
  gpuSurrogateSolves: 1000,
  externalSvvCases: 2,
  experimentBenchmarkChecks: 16,
});

/** Sensitive, speculative, and core evaluator modules that may not be silently gutted or deleted. */
export const REQUIRED_MODULE_BYTE_FLOORS = Object.freeze({
  'src/acceleration-theory.js': 12000,
  'src/longevity-theory.js': 11000,
  'src/applications.js': 14500,
  'src/research-program.js': 13000,
  'src/tissue-atlas.js': 14500,
  'src/genome-restore.js': 18000,
  'src/method-recipes.js': 22000,
  'src/hardware-costs.js': 12000,
  'src/nozzle-shear.js': 14500,
  'src/vascular-supply.js': 15500,
  'src/scaffold-methods.js': 7000,
  'src/oxygen3d.js': 4500,
  'src/flow.js': 5000,
  'src/cell-division.js': 3800,
  'src/scenario.js': 20000,
  'src/transient-oxygen.js': 16000,
  'src/oxygen-axisymmetric2d.js': 11000,
  'src/transient-oxygen3d.js': 3000,
  'src/experiment-benchmarks.js': 20000,
  'src/experiment-evidence.js': 17000,
  'src/external-vascular-benchmark.js': 17000,
  'src/unit-bridge.js': 14000,
  'src/printing-workflows.js': 9000,
});

export const REQUIRED_TISSUE_TARGET_IDS = Object.freeze([
  'lung-alveoli',
  'gingiva',
  'periodontal-complex',
  'tooth-pulp-dentin',
  'facial-deep-collagen',
  'peripheral-nerve',
  'skeletal-muscle',
  'elite-muscle-architecture',
  'breast-soft-tissue-bridge',
]);

export const REQUIRED_IDEAS_DESK_IDS = Object.freeze([
  'genome-backup-restore',
  'myonuclear-memory',
]);

/** Major interactive and sensitive research UI containers that must stay mounted and unhidden in index.html. */
export const REQUIRED_UI_PANEL_IDS = Object.freeze([
  'preset-gallery-panel',
  'tradeoff-explorer-section',
  'transient-oxygen-section',
  'experiment-benchmarks-section',
  'gpu-studies-section',
  'gpu-svv-card',
  'program-dag',
  'evidence-ledger-panel',
  'shortcuts-dialog',
  'method-recipes',
  'breast-approaches',
  'longevity-barriers',
  'atlas-targets',
  'genome-restore-steps',
  'hardware-cost-parts',
  'expansion-mechanisms',
  'convergence-gpu-ref',
]);

/** Only these two sibling-repo-conditional skips are permitted in tests/. */
export const ALLOWED_TEST_SKIPS = Object.freeze({
  'tests/base-editing-context.test.js': 1,
  'tests/lab-fabrication-context.test.js': 1,
});

const REQUIRED_VERIFY_RELEASE_GATES = Object.freeze([
  'checkCitationLedger',
  'checkGpuStudies',
  'checkAuthoringIsolation',
  'scanClaims',
  'checkScopeIntegrity',
]);

const SUSPICIOUS_DIFF_PATTERNS = Object.freeze([
  { name: 'test-skip-or-only', pattern: /\b(?:test|it|describe|t)\.(?:skip|only)\s*\(|\{\s*(?:skip|only)\s*:/ },
  { name: 'claims-allowlist-edit', pattern: /\bALLOWLIST\b.*\[.+\]/ },
  { name: 'silent-narrowing-phrase', pattern: /\b(?:narrowed\s+to|out\s+of\s+scope\s+for\s+this|deferred\s+for\s+(?:a\s+)?future\s+(?:pr|slice)|placeholder\s+values?|stubbed\s+(?:gpu|solver))\b/i },
]);

function readJson(directory, relPath) {
  return JSON.parse(readFileSync(resolve(directory, relPath), 'utf8'));
}

export function collectLiveCensus(directory = root) {
  const ledger = buildEvidenceLedger();
  const programNodes = getProgramNodes();
  const tissueTargets = getTissueTargets();
  const ideasDesk = getIdeasDesk();
  const recipes = getRecipeCatalog().recipes;
  const recipeParams = recipes.reduce((acc, r) => acc + r.steps.reduce((s, st) => s + st.parameters.length, 0), 0);
  const apps = getApplicationsLedger();
  const breast = getApproachCatalog();
  const barriers = getBarrierCatalog();
  const hardware = getHardwareCatalog().parts;
  const scaffolds = getScaffoldMethods();
  const presets = validateScenarioPresets();

  const pde = readJson(directory, 'assets/gpu-studies/pde-convergence-atlas.json');
  const topo = readJson(directory, 'assets/gpu-studies/vascular-topologies.json');
  const mc = readJson(directory, 'assets/gpu-studies/monte-carlo-phase-atlas.json');
  const surr = readJson(directory, 'assets/gpu-studies/oxygen-surrogate-weights.json');
  const svv = readJson(directory, 'assets/gpu-studies/svvascularize-benchmark.json');

  const maxRes = Math.max(
    ...(pde.boxConvergence?.['all-faces']?.levels ?? []).map(l => l.resolution),
    ...(pde.boxConvergence?.['slab-x']?.levels ?? []).map(l => l.resolution),
  );
  const experimentBenchmarkChecks = (PRE_REGISTERED_BENCHMARKS.swift2019.independentOcrCases.length
      * PRE_REGISTERED_BENCHMARKS.swift2019.criteria.length)
    + (PRE_REGISTERED_BENCHMARKS.carroll2021.cellTypes.length * 2)
    + PRE_REGISTERED_BENCHMARKS.magliaro2019.densityCases.length;

  return {
    evidenceClaims: ledger.entries.length,
    evidenceSources: ledger.sources?.length ?? new Set(ledger.entries.map(e => e.sourceId)).size,
    uniqueDOIs: new Set(ledger.entries.map(e => e.doi).filter(Boolean)).size,
    programNodes: programNodes.length,
    tissueTargets: tissueTargets.length,
    tissueTargetIds: tissueTargets.map(t => t.id),
    ideasDeskEntries: ideasDesk.length,
    ideasDeskIds: ideasDesk.map(i => i.id),
    methodRecipes: recipes.length,
    methodRecipeParameters: recipeParams,
    applicationsLedger: apps.length,
    breastApproaches: breast.length,
    hasExcludedBreastLever: breast.some(a => a.selectable === false || a.excluded === true || a.tier === 'excluded'),
    longevityBarriers: barriers.length,
    hasExcludedLongevityLever: barriers.some(b => b.selectable === false || b.excluded === true || b.tier === 'excluded'),
    hardwareParts: hardware.length,
    scaffoldMethods: scaffolds.length,
    scenarioPresets: presets.length,
    gpuPdeCases: pde.coupledNonlinearAtlas?.cases?.length ?? 0,
    gpuPdeMaxResolution: Number.isFinite(maxRes) ? maxRes : 0,
    gpuTopologies: topo.presets?.length ?? 0,
    gpuMonteCarloDraws: mc.totalDraws ?? 0,
    gpuSurrogateSolves: (surr.training?.allFacesSolves ?? 0) + (surr.training?.slabXSolves ?? 0),
    externalSvvCases: svv.cases?.length ?? 0,
    experimentBenchmarkChecks,
  };
}

export function auditIndexHtmlPanels(html, requiredIds = REQUIRED_UI_PANEL_IDS) {
  const failures = [];
  for (const id of requiredIds) {
    const tagMatch = html.match(new RegExp(`<([a-z0-9-]+)\\b[^>]*\\bid=["']${id}["'][^>]*>`, 'i'));
    if (!tagMatch) {
      failures.push({ check: 'ui-panel-presence', target: id, error: `Missing required UI panel id="${id}" in index.html` });
      continue;
    }
    const openTag = tagMatch[0];
    if (/\s+hidden(?:\s|=|>|$)/i.test(openTag)) {
      failures.push({ check: 'ui-panel-unhidden', target: id, error: `Required UI panel id="${id}" has static hidden attribute in index.html` });
    }
  }
  return failures;
}

export function auditTestSkips(directory = root, allowedSkips = ALLOWED_TEST_SKIPS) {
  const failures = [];
  const testsDir = resolve(directory, 'tests');
  if (!existsSync(testsDir)) return [{ check: 'tests-dir', target: 'tests', error: 'tests/ directory missing' }];
  const testFiles = readdirSync(testsDir).filter(f => f.endsWith('.test.js')).sort();
  let observedSkips = 0;
  for (const file of testFiles) {
    const rel = `tests/${file}`;
    const src = readFileSync(join(testsDir, file), 'utf8');
    // Match active skip/only test directives, ignoring string assertions in scope-integrity.test.js
    const skipMatches = [...src.matchAll(/(?:^|[^\w.'"])(?:test|it|describe|t)\.skip\s*\(|\{\s*skip\s*:\s*true\b/gm)];
    const onlyMatches = [...src.matchAll(/(?:^|[^\w.'"])(?:test|it|describe)\.only\s*\(|\{\s*only\s*:\s*true\b/gm)];
    if (onlyMatches.length > 0 && rel !== 'tests/scope-integrity.test.js') {
      failures.push({ check: 'no-test-only', target: rel, error: `Found ${onlyMatches.length} forbidden .only() test directive(s)` });
    }
    if (rel === 'tests/scope-integrity.test.js') continue;
    const allowed = allowedSkips[rel] ?? 0;
    observedSkips += skipMatches.length;
    if (skipMatches.length > allowed) {
      failures.push({
        check: 'no-unauthorized-test-skips',
        target: rel,
        error: `Found ${skipMatches.length} test skip(s) in ${rel} (allowed: ${allowed})`,
      });
    }
  }
  return { failures, testFileCount: testFiles.length, observedSkips };
}

export function auditGitDiffSince(directory, sinceRef) {
  const git = (...args) => execFileSync('git', ['-c', `safe.directory=${resolve(directory)}`, ...args], {
    cwd: directory,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

  // Validate ref exists
  git('rev-parse', '--verify', `${sinceRef}^{commit}`);
  const deletedRaw = git('diff', '--diff-filter=D', '--name-only', sinceRef);
  const deletedFiles = deletedRaw ? deletedRaw.split('\n').filter(Boolean) : [];

  const watchedFiles = [
    ...Object.keys(REQUIRED_MODULE_BYTE_FLOORS),
    'scripts/scan-claims.mjs',
    'scripts/verify-release.mjs',
    'scripts/check-citation-ledger.mjs',
    'scripts/check-gpu-studies.mjs',
    'scripts/check-scope-integrity.mjs',
    'assets/model-provenance.json',
  ];
  const numstatRaw = git('diff', '--numstat', sinceRef, '--', ...watchedFiles);
  const sensitiveDiffs = numstatRaw
    ? numstatRaw.split('\n').filter(Boolean).map(line => {
      const [added, removed, file] = line.split('\t');
      return { file, added: Number(added) || 0, removed: Number(removed) || 0 };
    })
    : [];

  const patchRaw = git('diff', '-U0', sinceRef, '--', 'src/', 'scripts/', 'tests/', 'docs/', 'index.html');
  const advisoryFlags = [];
  let currentFile = '';
  for (const line of patchRaw.split('\n')) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice(6);
      continue;
    }
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    if (currentFile === 'scripts/check-scope-integrity.mjs' || currentFile === 'tests/scope-integrity.test.js' || currentFile === 'docs/MODEL_AUDIT_PROTOCOL.md') continue;
    const content = line.slice(1);
    for (const rule of SUSPICIOUS_DIFF_PATTERNS) {
      if (rule.pattern.test(content)) {
        advisoryFlags.push({ file: currentFile, pattern: rule.name, snippet: content.trim().slice(0, 140) });
      }
    }
  }
  return { sinceRef, deletedFiles, sensitiveDiffs, advisoryFlags };
}

export function checkScopeIntegrity(directory = root, { sinceRef = null, censusOverride = null } = {}) {
  const failures = [];
  let checksRun = 0;

  // 1. Monotonic content floors
  let census = null;
  checksRun++;
  try {
    census = censusOverride ?? collectLiveCensus(directory);
    for (const [key, floor] of Object.entries(MONOTONIC_FLOORS)) {
      const actual = census[key];
      if (typeof actual !== 'number' || actual < floor) {
        failures.push({ check: 'monotonic-floor', target: key, error: `${key} dropped below monotonic floor (${actual} < ${floor})` });
      }
    }
    for (const tid of REQUIRED_TISSUE_TARGET_IDS) {
      if (!census.tissueTargetIds?.includes(tid)) {
        failures.push({ check: 'required-tissue-target', target: tid, error: `Missing required Tissue Atlas target "${tid}"` });
      }
    }
    for (const iid of REQUIRED_IDEAS_DESK_IDS) {
      if (!census.ideasDeskIds?.includes(iid)) {
        failures.push({ check: 'required-ideas-desk', target: iid, error: `Missing required Ideas Desk entry "${iid}"` });
      }
    }
  } catch (error) {
    failures.push({ check: 'live-census', target: 'catalogs', error: error.message });
  }

  // 2. Sensitive/core module existence and byte floors
  checksRun++;
  for (const [rel, minBytes] of Object.entries(REQUIRED_MODULE_BYTE_FLOORS)) {
    const abs = resolve(directory, rel);
    if (!existsSync(abs)) {
      failures.push({ check: 'module-exists', target: rel, error: `Deleted or missing protected module ${rel}` });
      continue;
    }
    const size = statSync(abs).size;
    if (size < minBytes) {
      failures.push({ check: 'module-byte-floor', target: rel, error: `${rel} shrank below byte floor (${size} < ${minBytes})` });
    }
  }

  // 3. UI panel mounts in index.html
  checksRun++;
  const indexPath = resolve(directory, 'index.html');
  if (!existsSync(indexPath)) {
    failures.push({ check: 'index-html-exists', target: 'index.html', error: 'index.html missing' });
  } else {
    failures.push(...auditIndexHtmlPanels(readFileSync(indexPath, 'utf8')));
  }

  // 4. Claims-scanner ALLOWLIST integrity
  checksRun++;
  const scanClaimsPath = resolve(directory, 'scripts/scan-claims.mjs');
  if (!existsSync(scanClaimsPath)) {
    failures.push({ check: 'scan-claims-exists', target: 'scripts/scan-claims.mjs', error: 'scripts/scan-claims.mjs missing' });
  } else {
    const scanSrc = readFileSync(scanClaimsPath, 'utf8');
    if (directory === root && SCAN_CLAIMS_ALLOWLIST.length !== 0) {
      failures.push({ check: 'scan-claims-allowlist', target: 'scripts/scan-claims.mjs', error: `Unexpected scan-claims ALLOWLIST entries (${SCAN_CLAIMS_ALLOWLIST.length})` });
    } else if (!/export\s+const\s+ALLOWLIST\s*=\s*\[\s*\]/.test(scanSrc)) {
      failures.push({ check: 'scan-claims-allowlist', target: 'scripts/scan-claims.mjs', error: 'scan-claims.mjs ALLOWLIST is no longer empty []' });
    }
  }

  // 5. Test skip / .only anti-sabotage check
  checksRun++;
  const skipAudit = auditTestSkips(directory);
  if (Array.isArray(skipAudit)) failures.push(...skipAudit);
  else failures.push(...skipAudit.failures);

  // 6. Release gate wiring check
  checksRun++;
  const verifyPath = resolve(directory, 'scripts/verify-release.mjs');
  if (!existsSync(verifyPath)) {
    failures.push({ check: 'verify-release-exists', target: 'scripts/verify-release.mjs', error: 'scripts/verify-release.mjs missing' });
  } else {
    const verifySrc = readFileSync(verifyPath, 'utf8');
    for (const gate of REQUIRED_VERIFY_RELEASE_GATES) {
      if (!verifySrc.includes(gate)) {
        failures.push({ check: 'verify-release-gate-wiring', target: gate, error: `scripts/verify-release.mjs no longer calls ${gate}` });
      }
    }
  }

  // 7. Optional git diff audit since <sinceRef>
  let gitAudit = null;
  if (sinceRef) {
    checksRun++;
    try {
      gitAudit = auditGitDiffSince(directory, sinceRef);
      if (gitAudit.deletedFiles.length > 0) {
        failures.push({
          check: 'git-no-unexplained-deletions',
          target: gitAudit.deletedFiles.join(', '),
          error: `Deleted file(s) since ${sinceRef}: ${gitAudit.deletedFiles.join(', ')}`,
        });
      }
    } catch (error) {
      failures.push({ check: 'git-diff-audit', target: sinceRef, error: error.message });
    }
  }

  return {
    schema: 'bioprinting-workbench/scope-integrity/1',
    ok: failures.length === 0,
    checksRun,
    census: census
      ? Object.fromEntries(Object.keys(MONOTONIC_FLOORS).map(k => [k, census[k]]))
      : null,
    floors: MONOTONIC_FLOORS,
    testAudit: Array.isArray(skipAudit) ? null : { testFileCount: skipAudit.testFileCount, observedSkips: skipAudit.observedSkips },
    gitAudit,
    failures,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  let sinceRef = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--since' && args[i + 1]) {
      sinceRef = args[++i];
    } else if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: node scripts/check-scope-integrity.mjs [--since <git-ref>]');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${args[i]}`);
      process.exit(2);
    }
  }
  const report = checkScopeIntegrity(resolve(dirname(fileURLToPath(import.meta.url)), '..'), { sinceRef });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}
