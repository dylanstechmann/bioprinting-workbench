import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateGpuStudiesManifest,
  validatePdeConvergenceAtlas,
  validateVascularTopologies,
  validateMonteCarloPhaseAtlas,
  lookupConvergenceReference,
  lookupPerfusedFlowPoint,
  evaluateTopologyPreset,
  lookupPhaseMap,
  lookupPhaseCell,
  loadGpuStudies,
} from '../src/gpu-studies.js';
import { checkGpuStudies } from '../scripts/check-gpu-studies.mjs';
import { solveOxygen3D } from '../src/oxygen3d.js';

const loadLocalJson = rel => JSON.parse(readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));

test('checkGpuStudies passes all 6 manifest, SHA-256, byte-cap, live small-perfused re-solve, parity, conservation, and surrogate checks', () => {
  const report = checkGpuStudies(new URL('../', import.meta.url).pathname);
  assert.equal(report.ok, true, JSON.stringify(report.failures, null, 2));
  assert.equal(report.checksRun, 6);
  assert.ok(report.totalBytes > 0 && report.totalBytes <= 262144);
});

test('PDE convergence atlas passes 7-point verification, live solveOxygen3D parity, and flow sensitivity across outer BCs', () => {
  const atlas = validatePdeConvergenceAtlas(loadLocalJson('assets/gpu-studies/pde-convergence-atlas.json'));
  assert.equal(atlas.jsParityCheck.passed, true);
  assert.ok(atlas.jsParityCheck.maxAbsCenterDiff < 1e-10);
  assert.equal(atlas.verificationBattery.check5_gpu_vs_cpu_48.passed, true);
  assert.ok(atlas.verificationBattery.check5_gpu_vs_cpu_48.maxAbsFieldDiff <= 1e-6);

  for (const mode of ['all-faces', 'slab-x']) {
    const ref = lookupConvergenceReference(atlas, { boundaryMode: mode, demand: 1.25, resolution: 17 });
    assert.ok(ref);
    assert.ok(ref.highResObservedOrder > 1.8 && ref.highResObservedOrder < 2.2);
    const live = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.25, resolution: 17, boundaryMode: mode });
    assert.ok(Math.abs(live.center - ref.matchedLevel.center) < 1e-9);
  }

  const slow = lookupPerfusedFlowPoint(atlas, 'swift-sacrificial-3x3', { outerBc: 'sealed', flowIndex: 0 });
  const fast = lookupPerfusedFlowPoint(atlas, 'swift-sacrificial-3x3', { outerBc: 'sealed', flowIndex: 5 });
  assert.ok(slow && fast);
  assert.equal(slow.sliceValues.length, 289);
  assert.ok(slow.point.hypoxicFractionBelow010 - fast.point.hypoxicFractionBelow010 > 0.25);
});

test('all 6 fair equal-volume vascular topology presets pass validateFlowNetwork, shear cap checks, pruning, and live Kirchhoff conservation', () => {
  const atlas = validateVascularTopologies(loadLocalJson('assets/gpu-studies/vascular-topologies.json'));
  assert.equal(atlas.presets.length, 6);
  const targetVol = atlas.fairComparisonSpec.targetVolumeMm3;
  assert.ok(atlas.presets.some(p => p.prunedEdgeCount > 0), 'expected at least one pruned topology');
  for (const preset of atlas.presets) {
    assert.ok(preset.nodeCount <= 64);
    assert.ok(preset.edgeCount <= 128);
    assert.ok(Math.abs(preset.finalMetrics.totalVolumeMm3 - targetVol) <= 0.05);
    assert.equal(preset.finalMetrics.totalFlowUlPerMin, atlas.fairComparisonSpec.targetFlowUlPerMin);
    for (const drive of [0, 0.3, 0.6, 1.0]) {
      const { solved, overlayEdges } = evaluateTopologyPreset(atlas, preset.id, { pressureDrive: drive });
      assert.equal(solved.status, 'solved');
      assert.ok(solved.maxInteriorResidual <= 1e-9);
      assert.ok(solved.globalBalanceError <= 1e-9);
      assert.equal(overlayEdges.length, preset.edgeCount);
    }
  }
});

test('per-ink Monte Carlo phase atlas validates separate Cellink and 4 Pa*s maps across densities and starvation thresholds', () => {
  const atlas = validateMonteCarloPhaseAtlas(loadLocalJson('assets/gpu-studies/monte-carlo-phase-atlas.json'));
  assert.ok(atlas.totalDraws >= 100000);
  assert.equal(atlas.inks.length, 2);
  for (const ink of atlas.inks) {
    const pm = lookupPhaseMap(atlas, { inkId: ink.id, densityId: '40m-bmsc-agarose', thresholdId: '0.10' });
    assert.ok(pm);
    const cell = lookupPhaseCell(atlas, pm, 4, 2);
    assert.ok(cell);
    const pSum = cell.p.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(pSum - 1) <= 0.02);
    assert.ok(cell.shearPa[0] <= cell.shearPa[1] && cell.shearPa[1] <= cell.shearPa[2]);
  }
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
