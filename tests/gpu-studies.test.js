import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateGpuStudiesManifest,
  validatePdeConvergenceAtlas,
  validateVascularTopologies,
  validateMonteCarloPhaseAtlas,
  lookupConvergenceReference,
  evaluateTopologyPreset,
  lookupPhaseSlice,
  lookupPhaseCell,
  loadGpuStudies,
} from '../src/gpu-studies.js';
import { checkGpuStudies } from '../scripts/check-gpu-studies.mjs';
import { solveOxygen3D } from '../src/oxygen3d.js';

const loadLocalJson = rel => JSON.parse(readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));

test('checkGpuStudies passes all manifest, SHA-256, byte-cap, parity, conservation, and surrogate checks', () => {
  const report = checkGpuStudies(new URL('../', import.meta.url).pathname);
  assert.equal(report.ok, true, JSON.stringify(report.failures, null, 2));
  assert.equal(report.checksRun, 5);
  assert.ok(report.totalBytes > 0 && report.totalBytes <= 262144);
});

test('PDE convergence atlas matches live solveOxygen3D across n=9..33 and provides n=257 & Richardson references', () => {
  const atlas = validatePdeConvergenceAtlas(loadLocalJson('assets/gpu-studies/pde-convergence-atlas.json'));
  assert.equal(atlas.jsParityCheck.passed, true);
  assert.ok(atlas.jsParityCheck.maxAbsCenterDiff < 1e-10);
  for (const mode of ['all-faces', 'slab-x']) {
    const ref = lookupConvergenceReference(atlas, { boundaryMode: mode, demand: 1.25, resolution: 17 });
    assert.ok(ref);
    assert.ok(ref.highResObservedOrder > 1.8 && ref.highResObservedOrder < 2.2);
    const live = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.25, resolution: 17, boundaryMode: mode });
    assert.ok(Math.abs(live.center - ref.matchedLevel.center) < 1e-9);
  }
});

test('all 6 vascular topology presets pass validateFlowNetwork and live Kirchhoff conservation across pressure drives', () => {
  const atlas = validateVascularTopologies(loadLocalJson('assets/gpu-studies/vascular-topologies.json'));
  assert.equal(atlas.presets.length, 6);
  for (const preset of atlas.presets) {
    assert.ok(preset.nodeCount <= 64);
    assert.ok(preset.edgeCount <= 128);
    for (const drive of [0, 0.3, 0.6, 1.0]) {
      const { solved, overlayEdges } = evaluateTopologyPreset(atlas, preset.id, { pressureDrive: drive });
      assert.equal(solved.status, 'solved');
      assert.ok(solved.maxInteriorResidual <= 1e-9);
      assert.ok(solved.globalBalanceError <= 1e-9);
      assert.equal(overlayEdges.length, preset.edgeCount);
    }
  }
});

test('Monte Carlo phase atlas validates regime probabilities and uncertainty quantiles', () => {
  const atlas = validateMonteCarloPhaseAtlas(loadLocalJson('assets/gpu-studies/monte-carlo-phase-atlas.json'));
  assert.ok(atlas.totalDraws >= 100000);
  const sl = lookupPhaseSlice(atlas, 'baseline-demand');
  assert.ok(sl);
  const cell = lookupPhaseCell(sl, 4, 3);
  assert.ok(cell);
  const pSum = cell.p.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(pSum - 1) <= 0.02);
  assert.ok(cell.shearStiffPa[0] <= cell.shearStiffPa[1] && cell.shearStiffPa[1] <= cell.shearStiffPa[2]);
});

test('loadGpuStudies loads all four artifacts via injected same-origin fetcher and rejects missing honesty flags', async () => {
  const loaded = await loadGpuStudies({
    fetcher: async url => {
      const rel = url.slice(url.indexOf('assets/gpu-studies/'));
      return { ok: true, status: 200, json: async () => loadLocalJson(rel) };
    },
  });
  assert.equal(loaded.manifest.artifacts.length, 4);
  assert.throws(() => validateGpuStudiesManifest({ ...loaded.manifest, not_wet_lab_validated: false }));
  assert.throws(() => validateVascularTopologies({ ...loaded.vascularTopologies, synthetic_in_silico_optimization: false }));
});
