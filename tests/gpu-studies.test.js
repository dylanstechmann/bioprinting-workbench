import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, cpSync, writeFileSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
import { solveSmallPerfusedJS } from '../scripts/verify-perfused-small.mjs';

const loadLocalJson = rel => JSON.parse(readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));

test('checkGpuStudies passes all 7 manifest, SHA-256, byte-cap, live small-perfused re-solve, parity, conservation, surrogate, and external svVascularize checks', () => {
  const report = checkGpuStudies(new URL('../', import.meta.url).pathname);
  assert.equal(report.ok, true, JSON.stringify(report.failures, null, 2));
  assert.equal(report.checksRun, 7);
  assert.equal(report.checks.length, 7);
  assert.ok(report.checks.every(c => c.ok === true));
  assert.ok(report.totalBytes > 0 && report.totalBytes <= 262144);
  assert.equal(report.externalBenchmark.file, 'assets/gpu-studies/svvascularize-benchmark.json');
  assert.ok(report.externalBenchmark.bytes > 0 && report.externalBenchmark.bytes <= report.externalBenchmark.maxBytes);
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

test('loadGpuStudies loads all four artifacts via injected same-origin fetcher, forwards AbortSignal, and rejects missing honesty flags', async () => {
  const ac = new AbortController();
  const seenSignals = [];
  const loaded = await loadGpuStudies({
    signal: ac.signal,
    fetcher: async (url, init) => {
      seenSignals.push(init?.signal);
      const rel = url.slice(url.indexOf('assets/gpu-studies/'));
      return { ok: true, status: 200, json: async () => loadLocalJson(rel) };
    },
  });
  assert.equal(loaded.manifest.artifacts.length, 4);
  assert.equal(seenSignals.length, 5);
  assert.ok(seenSignals.every(s => s === ac.signal), 'signal must be forwarded to manifest + all 4 artifact fetches');
  assert.throws(() => validateGpuStudiesManifest({ ...loaded.manifest, not_wet_lab_validated: false }));
  assert.throws(() => validateVascularTopologies({ ...loaded.vascularTopologies, synthetic_in_silico_optimization: false }));
});

test('checkGpuStudies fails closed on tampered SHA-256, byte-length mismatch, missing svVascularize file, and tampered manifest digest', () => {
  const srcRoot = new URL('../', import.meta.url).pathname;
  const runTamper = (mutate) => {
    const tmp = mkdtempSync(join(tmpdir(), 'gpu-studies-tamper-'));
    try {
      mkdirSync(join(tmp, 'assets'), { recursive: true });
      cpSync(join(srcRoot, 'assets/gpu-studies'), join(tmp, 'assets/gpu-studies'), { recursive: true });
      mutate(tmp);
      return checkGpuStudies(tmp);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  };

  // 1. Same-length 1-byte tamper in svvascularize-benchmark.json fails SHA-256 check
  const sameLen = runTamper(tmp => {
    const p = join(tmp, 'assets/gpu-studies/svvascularize-benchmark.json');
    const buf = Buffer.from(readFileSync(p));
    const idx = buf.indexOf(Buffer.from('Tesla T4'));
    assert.ok(idx > 0);
    buf[idx] = 't'.charCodeAt(0);
    writeFileSync(p, buf);
  });
  assert.equal(sameLen.ok, false);
  assert.ok(sameLen.failures.some(f => f.check === 'external-svvascularize-benchmark' && /SHA-256/.test(f.error)));

  // 2. Truncated byte-length mismatch in svvascularize-benchmark.json fails
  const trunc = runTamper(tmp => {
    const p = join(tmp, 'assets/gpu-studies/svvascularize-benchmark.json');
    writeFileSync(p, readFileSync(p).subarray(0, 100));
  });
  assert.equal(trunc.ok, false);
  assert.ok(trunc.failures.some(f => f.check === 'external-svvascularize-benchmark' && /byte length/.test(f.error)));

  // 3. Missing svvascularize-benchmark.json fails
  const missing = runTamper(tmp => {
    unlinkSync(join(tmp, 'assets/gpu-studies/svvascularize-benchmark.json'));
  });
  assert.equal(missing.ok, false);
  assert.ok(missing.failures.some(f => f.check === 'external-svvascularize-benchmark' && /Missing/.test(f.error)));

  // 4. Tampered manifest digest fails manifest-schema-and-hashes
  const badManifest = runTamper(tmp => {
    const p = join(tmp, 'assets/gpu-studies/manifest.json');
    const m = JSON.parse(readFileSync(p, 'utf8'));
    m.artifacts[0].sha256 = '0'.repeat(64);
    writeFileSync(p, JSON.stringify(m, null, 2));
  });
  assert.equal(badManifest.ok, false);
  assert.ok(badManifest.failures.some(f => f.check === 'manifest-schema-and-hashes' && /SHA-256/.test(f.error)));
});


test('small perfused JS solver is fail-closed and reports a converged residual below 1e-8', () => {
  const solved = solveSmallPerfusedJS({ qUlPerMin: 10, outerBc: 'bathed' });
  assert.ok(Number.isFinite(solved.residualInfinity));
  assert.ok(solved.residualInfinity < 1e-8, `residual ${solved.residualInfinity}`);
  assert.ok(solved.fluxBalanceRelError < 1e-4);
  assert.throws(
    () => solveSmallPerfusedJS({ qUlPerMin: 10, outerBc: 'bathed', maxNewton: 2, tol: 1e-30 }),
    RangeError,
  );
});

test('manifest validator rejects missing, duplicate, altered, and mis-budgeted artifact entries', () => {
  const base = loadLocalJson('assets/gpu-studies/manifest.json');
  assert.doesNotThrow(() => validateGpuStudiesManifest(structuredClone(base)));
  const reject = mutate => {
    const candidate = structuredClone(base);
    mutate(candidate);
    assert.throws(() => validateGpuStudiesManifest(candidate));
  };
  reject(m => m.artifacts.pop());
  reject(m => m.artifacts.push({ ...m.artifacts[0] }));
  reject(m => { m.artifacts[1].id = m.artifacts[0].id; });
  reject(m => { m.artifacts[0].id = 'unexpected-artifact'; });
  reject(m => { m.artifacts[0].track = 'wrong-track'; });
  reject(m => { m.artifacts[0].file = 'assets/gpu-studies/other.json'; });
  reject(m => { m.artifacts[0].schema = 'wrong/schema'; });
  reject(m => { m.artifacts[0].maxBytes += 1; });
  reject(m => { m.artifacts[0].bytes += 1; });
  reject(m => { m.totalBytes += 1; });
  reject(m => { m.maxTotalBytes -= 1; });
  reject(m => { m.artifacts[0].sha256 = m.artifacts[0].sha256.toUpperCase(); });
});

test('PDE validator rejects inconsistent parity, duplicated cases, bad slices, false oxygen balance, and altered verification claims', () => {
  const base = loadLocalJson('assets/gpu-studies/pde-convergence-atlas.json');
  assert.doesNotThrow(() => validatePdeConvergenceAtlas(structuredClone(base)));
  const reject = mutate => {
    const candidate = structuredClone(base);
    mutate(candidate);
    assert.throws(() => validatePdeConvergenceAtlas(candidate));
  };
  reject(p => { p.jsParityCheck.maxAbsCenterDiff = 0.5; });
  reject(p => { p.coupledNonlinearAtlas.cases[1].id = p.coupledNonlinearAtlas.cases[0].id; });
  reject(p => { p.physicalModel.profiles[0].vmaxMolPerM3S *= 2; });
  reject(p => { p.coupledNonlinearAtlas.cases[0].da *= 1.5; });
  reject(p => { p.coupledNonlinearAtlas.cases[0].channelMaskBits17 = `${'0'.repeat(288)}2`; });
  reject(p => { p.coupledNonlinearAtlas.cases[0].byOuterBc.bathed.points[0].sliceB64 = 'A'.repeat(387); });
  reject(p => { p.coupledNonlinearAtlas.cases[0].byOuterBc.bathed.points[0].sliceB64 = `${p.coupledNonlinearAtlas.cases[0].byOuterBc.bathed.points[0].sliceB64.slice(0, -1)}!`; });
  reject(p => { p.coupledNonlinearAtlas.cases[0].byOuterBc.bathed.points[0].o2Out += 1; });
  reject(p => { p.coupledNonlinearAtlas.cases[0].gridUncertaintyPp.bathed += 0.5; });
  reject(p => { p.verificationBattery.check5_gpu_vs_cpu_48.maxAbsFieldDiff = 1; });
  reject(p => { p.verificationBattery.check1_poiseuille_stokes.passed = false; });
  reject(p => { delete p.sensitivityChecks.navierStokesInertial; });
});

test('query helpers reject nonfinite flow indices, clamp out-of-range requests, and return null for invalid phase cells or missing maps', () => {
  const atlas = loadLocalJson('assets/gpu-studies/pde-convergence-atlas.json');
  assert.throws(() => lookupPerfusedFlowPoint(atlas, 'swift-sacrificial-3x3', { flowIndex: Number.NaN }), /finite/);
  assert.throws(() => lookupPerfusedFlowPoint(atlas, 'swift-sacrificial-3x3', { flowIndex: Infinity }), /finite/);
  assert.equal(lookupPerfusedFlowPoint(atlas, 'swift-sacrificial-3x3', { flowIndex: -9 }).flowIndex, 0);
  assert.equal(lookupPerfusedFlowPoint(atlas, 'swift-sacrificial-3x3', { flowIndex: 999 }).flowIndex, 5);
  const missingBc = structuredClone(atlas);
  missingBc.coupledNonlinearAtlas.cases[0].byOuterBc = {};
  assert.equal(lookupPerfusedFlowPoint(missingBc, missingBc.coupledNonlinearAtlas.cases[0].id), null);

  const mc = loadLocalJson('assets/gpu-studies/monte-carlo-phase-atlas.json');
  const phaseMap = lookupPhaseMap(mc, { inkId: mc.inks[0].id, densityId: mc.densities[2].id, thresholdId: mc.thresholds[1].id });
  assert.ok(phaseMap);
  assert.equal(lookupPhaseMap({ ...mc, regimeMaps: {} }, { inkId: mc.inks[0].id, densityId: mc.densities[2].id, thresholdId: mc.thresholds[1].id }), null);
  assert.equal(lookupPhaseCell(mc, phaseMap, -1, 0), null);
  assert.equal(lookupPhaseCell(mc, phaseMap, 1.5, 0), null);
  assert.equal(lookupPhaseCell(mc, phaseMap, 0, mc.axes.pressureKpa.length), null);
  assert.equal(lookupPhaseCell(mc, null, 0, 0), null);
});

test('vascular validator rejects false shear claims, fair-spec/flow drift, bad pruning, and non-increasing traces; negative boundary gauges scale correctly', () => {
  const base = loadLocalJson('assets/gpu-studies/vascular-topologies.json');
  assert.doesNotThrow(() => validateVascularTopologies(structuredClone(base)));
  const reject = mutate => {
    const candidate = structuredClone(base);
    mutate(candidate);
    assert.throws(() => validateVascularTopologies(candidate));
  };
  reject(v => { v.presets.find(p => p.id === 'murray-bifurcation-tree').finalMetrics.shearWithinCeiling = false; });
  reject(v => { v.presets.find(p => p.id === 'murray-bifurcation-tree').finalMetrics.maxWallShearDynCm2 = 10.2; });
  reject(v => { v.presets[0].finalMetrics.totalFlowUlPerMin = 251; });
  reject(v => { v.presets[0].fairComparisonSpec.targetFlowUlPerMin = 240; });
  reject(v => { v.presets[0].topologyPruned = !v.presets[0].topologyPruned; });
  reject(v => { v.presets[0].prunedEdgeCount = 1; });
  reject(v => {
    const tracePreset = v.presets.find(p => p.optimizationTrace.length > 1);
    assert.ok(tracePreset);
    tracePreset.optimizationTrace[1].iter = tracePreset.optimizationTrace[0].iter;
  });

  const negative = structuredClone(base);
  const preset = negative.presets[0];
  const inlet = preset.network.nodes.find(n => n.boundaryPressure === 0.6);
  assert.ok(inlet);
  inlet.boundaryPressure = -0.6;
  const { scaledNetwork, solved } = evaluateTopologyPreset(negative, preset.id, { pressureDrive: 0.3 });
  const scaledInlet = scaledNetwork.nodes.find(n => n.id === inlet.id);
  const scaledOutlet = scaledNetwork.nodes.find(n => n.boundaryPressure !== undefined && n.id !== inlet.id);
  assert.ok(Math.abs(scaledInlet.boundaryPressure - (-0.3)) < 1e-12);
  assert.equal(scaledOutlet.boundaryPressure, 0);
  assert.equal(solved.status, 'solved');
});

test('Monte Carlo validator rejects draw-budget, axis, cell-index, ink-count, regime-map, reach, and proliferation inconsistencies', () => {
  const base = loadLocalJson('assets/gpu-studies/monte-carlo-phase-atlas.json');
  assert.doesNotThrow(() => validateMonteCarloPhaseAtlas(structuredClone(base)));
  const mapKey = Object.keys(base.regimeMaps)[0];
  const reject = mutate => {
    const candidate = structuredClone(base);
    mutate(candidate);
    assert.throws(() => validateMonteCarloPhaseAtlas(candidate));
  };
  reject(m => { m.totalDraws += 1; });
  reject(m => { m.axes.pressureKpa[1] = m.axes.pressureKpa[0]; });
  reject(m => { m.inks[0].cells[1].di = 1; });
  reject(m => { m.inks[0].laminarExceededCells += 1; });
  reject(m => { m.inks[0].highShearExceededCells += 1; });
  reject(m => { delete m.regimeMaps[mapKey]; });
  reject(m => {
    m.regimeMaps[mapKey].pct[0] = [0, 0, 0, 0, 100];
    m.regimeMaps[mapKey].dom[0] = 0;
  });
  reject(m => { m.regimeMaps[mapKey].pct[0] = [100]; });
  reject(m => { m.regimeMaps[mapKey].dom[0] = -1; });
  reject(m => {
    m.regimeMaps[mapKey].pct[0][0] += 1;
  });
  reject(m => { m.reachByDensityThresholdUm[m.densities[0].id][m.thresholds[0].id][0] = [1, 2]; });
  reject(m => { m.proliferationContext[0].exactRelativePopulation = 33; });
});
