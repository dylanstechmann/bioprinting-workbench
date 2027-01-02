import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { collectReleaseInventory, PLANNING_ARCHIVES, NON_BROWSER_MODULES, NON_WEB_RECEIPTS, EXTERNAL_NOT_RUN_GATES, externalNotRunChecks } from '../scripts/verify-release.mjs';
import { PLANNING_ARCHIVES as SCAN_PLANNING_ARCHIVES } from '../scripts/scan-claims.mjs';
import { validateRepairResearchCatalog, getRepairResearchCatalog } from '../src/repair-research.js';
import { validateRecipeCatalog, getRecipeCatalog } from '../src/method-recipes.js';
import { validateMechanismCatalog, getMechanismCatalog } from '../src/acceleration-theory.js';
import { getEvidenceCatalog } from '../src/cell-evidence.js';
let inventory;
const getInventory=()=>inventory??=collectReleaseInventory();
test('candidate inventory excludes private/authoring/git/test files and includes runtime licenses',()=>{
  const inventory=getInventory();assert.ok(inventory.length>20);
  for(const row of inventory){assert.ok(!row.path.startsWith('/'));assert.ok(!/(^|\/)(\.git|\.env|tests|scripts|node_modules|__pycache__)(\/|$)/.test(row.path));assert.ok(!row.path.endsWith('.py'));assert.match(row.sha256,/^[a-f0-9]{64}$/);}
  assert.ok(inventory.some(r=>r.path==='LICENSE'));assert.ok(inventory.some(r=>r.path==='vendor/three/LICENSE'));
});
test('planning archives stay out of the release inventory while runtime provenance stays in',()=>{
  const inventory=getInventory();
  const paths=inventory.map(r=>r.path);
  for(const archive of PLANNING_ARCHIVES) assert.ok(!paths.includes(archive),archive);
  assert.ok(paths.includes('assets/model-provenance.json'));
  assert.ok(paths.includes('docs/DOMAIN_MODELS.md'));
});
test('every planning/archive doc in docs is listed as an excluded planning archive',()=>{
  assert.strictEqual(PLANNING_ARCHIVES, SCAN_PLANNING_ARCHIVES, 'verify-release and scan-claims share one PLANNING_ARCHIVES list');
  assert.equal(new Set(PLANNING_ARCHIVES).size,PLANNING_ARCHIVES.length);
  const archives=readdirSync(new URL('../docs',import.meta.url)).filter(name=>name.includes('ARCHIVE')||name.startsWith('IMPLEMENTATION_PLAN'));
  assert.ok(archives.length>=3);
  for(const name of archives) assert.ok(PLANNING_ARCHIVES.includes(`docs/${name}`),name);
});
test('development version is consistent without representing publication',()=>{
  const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
  assert.match(version,/-dev$/);
  assert.ok(readFileSync(new URL('../index.html',import.meta.url),'utf8').includes(`v${version}`));
  const release=readFileSync(new URL('../docs/RELEASE.md',import.meta.url),'utf8');
  assert.equal(release.match(/^Current development version: \*\*([^*]+)\*\*/m)?.[1],version);
  const roadmap=readFileSync(new URL('../docs/ROADMAP.md',import.meta.url),'utf8');
  assert.ok(roadmap.includes(`## Local ${version} follow-on`));
  const versions=[...roadmap.matchAll(/^## Local (\d+\.\d+\.\d+-dev) follow-on/mg)].map(m=>m[1]);
  assert.equal(versions.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1),version);
});
test('external gates remain not-run and never masquerade as executed checks',()=>{
  const checks=externalNotRunChecks();
  assert.equal(checks.length,EXTERNAL_NOT_RUN_GATES.length);
  for(const c of checks){assert.ok(EXTERNAL_NOT_RUN_GATES.includes(c.name));assert.equal(c.status,'not-run');assert.match(c.notes,/neither claims nor performs/);}
  const blenderGate = EXTERNAL_NOT_RUN_GATES.find(name => name.includes('live Blender isolation checks'));
  assert.ok(blenderGate?.includes('docs/blender-isolation-run-2026-11-02.json'));
  assert.ok(blenderGate?.includes('docs/blender-isolation-run-2026-11-02-pump.json'));
});
test('release inventory excludes non-browser portfolio/CLI modules and verification receipt artifacts',()=>{
  const paths = new Set(getInventory().map(r => r.path));
  assert.ok(NON_BROWSER_MODULES.includes('src/settlement-intake.js'));
  for (const mod of NON_BROWSER_MODULES) assert.ok(!paths.has(mod), `non-browser module leaked into release inventory: ${mod}`);
  for (const receipt of NON_WEB_RECEIPTS) assert.ok(!paths.has(receipt), `receipt artifact leaked into release inventory: ${receipt}`);
});
test('authored research and recipe catalogs validate for the release contract', () => {
  validateRepairResearchCatalog(getRepairResearchCatalog());
  validateRecipeCatalog(getRecipeCatalog());
  validateMechanismCatalog(getMechanismCatalog(), getEvidenceCatalog());
  const recipes = getRecipeCatalog().recipes;
  assert.ok(recipes.length >= 3);
  for (const r of recipes) {
    assert.equal(r.framing, 'published-research-description');
    for (const step of r.steps) for (const p of step.parameters) assert.ok(p.locator.length > 8);
  }
});

test('v0.26 browser modules are in the web inventory while citation script stays excluded and src/ has zero node:* imports', () => {
  const paths = new Set(getInventory().map(r => r.path));
  for (const mod of [
    'src/tradeoff-explorer.js',
    'src/tradeoff-explorer-ui.js',
    'src/layer-cut-readout.js',
    'src/layer-cut-readout-ui.js',
    'src/research-program-graph.js',
    'src/research-program-graph-ui.js',
    'src/evidence-ledger.js',
    'src/evidence-ledger-ui.js',
    'src/scenario-presets.js',
    'src/scenario-presets-ui.js',
    'src/shortcuts-drawer-ui.js',
    'src/gpu-studies.js',
    'src/gpu-surrogate.js',
    'src/gpu-studies-ui.js',
    'assets/gpu-studies/manifest.json',
    'assets/gpu-studies/pde-convergence-atlas.json',
    'assets/gpu-studies/vascular-topologies.json',
    'assets/gpu-studies/monte-carlo-phase-atlas.json',
    'assets/gpu-studies/oxygen-surrogate-weights.json',
    'assets/gpu-studies/svvascularize-benchmark.json',
    'src/unit-bridge.js',
    'src/unit-bridge-ui.js',
    'src/transient-oxygen.js',
    'src/oxygen-axisymmetric2d.js',
    'src/transient-oxygen3d.js',
    'src/transient-oxygen-ui.js',
    'src/experiment-evidence.js',
    'src/experiment-benchmarks.js',
    'src/experiment-benchmarks-ui.js',
    'src/external-vascular-benchmark.js',
    'src/printing-workflows.js',
  ]) {
    assert.ok(paths.has(mod), `missing v0.26/v0.27/v0.29 browser module or static asset from release inventory: ${mod}`);
  }
  assert.ok(!paths.has('scripts/check-citation-ledger.mjs'), 'CLI check script must stay out of web inventory');
  assert.ok(!paths.has('scripts/check-gpu-studies.mjs'), 'GPU check script must stay out of web inventory');
  assert.ok(!paths.has('scripts/check-scope-integrity.mjs'), 'Scope integrity CLI script must stay out of web inventory');
  assert.ok(!paths.has('docs/MODEL_AUDIT_PROTOCOL.md'), 'Internal model audit playbook stays out of public web inventory');
  assert.ok(!paths.has('scripts/colab/run_pde_convergence.py'), 'Colab Python scripts must stay out of web inventory');
  assert.ok(!paths.has('scripts/colab/run_svvascularize_benchmark.py'), 'Colab svVascularize script must stay out of web inventory');
  const srcFiles = readdirSync(new URL('../src', import.meta.url)).filter(f => f.endsWith('.js'));
  for (const file of srcFiles) {
    const content = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.ok(!/from\s+['"]node:|import\s*\(\s*['"]node:/.test(content), `src/${file} must not import node:* modules`);
  }
});
