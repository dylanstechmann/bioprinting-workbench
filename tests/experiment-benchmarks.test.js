import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPERIMENT_BENCHMARKS_SCHEMA,
  PRE_REGISTERED_BENCHMARKS,
  runExperimentBenchmarks,
  runSwiftBenchmark,
  runCarrollBenchmark,
  runMagliaroBenchmark,
} from '../src/experiment-benchmarks.js';

test('pre-registered benchmarks are frozen and declare benchmark classes and digitization status up front', () => {
  assert.equal(Object.isFrozen(PRE_REGISTERED_BENCHMARKS), true);
  assert.equal(PRE_REGISTERED_BENCHMARKS.swift2019.benchmarkClass, 'independent-out-of-sample-test');
  assert.equal(PRE_REGISTERED_BENCHMARKS.swift2019.digitizedFromFigure, false);
  assert.equal(PRE_REGISTERED_BENCHMARKS.carroll2021.benchmarkClass, 'published-parameter-consistency-check');
  assert.equal(PRE_REGISTERED_BENCHMARKS.carroll2021.digitizedFromFigure, false);
  assert.equal(PRE_REGISTERED_BENCHMARKS.magliaro2019.benchmarkClass, 'figure-digitized-consistency-check');
  assert.equal(PRE_REGISTERED_BENCHMARKS.magliaro2019.digitizedFromFigure, true);
  assert.match(PRE_REGISTERED_BENCHMARKS.magliaro2019.digitizationNote, /Pixel-digitized.*PMC6796794/);
});

test('SWIFT 2019 out-of-sample benchmark hits core anoxia < 12 h and honestly misses the 0.8 mm rim on primary OCRs', () => {
  const sw = runSwiftBenchmark();
  assert.equal(sw.schema, EXPERIMENT_BENCHMARKS_SCHEMA);
  assert.equal(sw.benchmarkClass, 'independent-out-of-sample-test');
  assert.equal(sw.runs.length, 3);

  const bmsc = sw.runs.find(r => r.id === 'carroll-bmsc-day0');
  const cc = sw.runs.find(r => r.id === 'carroll-cc-day0');
  const low = sw.runs.find(r => r.id === 'wagner-u937-low-context');

  // Core anoxia within 12 h hits for all 3 OCRs; BMSC time-to-anoxia resolves close to sealed ODE (~25.15 s)
  assert.equal(bmsc.criteriaResults[0].hit, true);
  assert.equal(cc.criteriaResults[0].hit, true);
  assert.equal(low.criteriaResults[0].hit, true);
  assert.ok(Math.abs(bmsc.timeToAnoxic01Sec - 25.15) < 0.1);

  // Honest misses on the ~0.8 +/- 0.25 mm rim for both primary independent OCRs
  assert.equal(bmsc.criteriaResults[1].hit, false);
  assert.equal(cc.criteriaResults[1].hit, false);
  assert.ok(bmsc.predictedRimMm > 0.2 && bmsc.predictedRimMm < 0.4);
  assert.ok(cc.predictedRimMm > 0.35 && cc.predictedRimMm < 0.55);
  assert.equal(sw.summary.primaryRimMisses, 2);

  // Lower-bound Wagner context run lands inside [0.55, 1.05] mm
  assert.equal(low.criteriaResults[1].hit, true);
  assert.ok(low.predictedRimMm >= 0.55 && low.predictedRimMm <= 1.05);
  assert.match(sw.explanation, /MISS/i);
});

test('Carroll 2021 consistency check reproduces day-0 O2 at verified Km = 7.41 uM and exposes Km = 63 uM & no-bed misses', () => {
  const ca = runCarrollBenchmark();
  assert.equal(ca.benchmarkClass, 'published-parameter-consistency-check');
  assert.equal(ca.cellRuns.length, 3);
  assert.match(ca.kmTypoDisclosure, /63 umol\/mm\^3/);

  // Both 1D slab and 2D recessed disc hit within +/- 1.5% O2 at Li 2014 Km = 7.41 uM
  assert.equal(ca.summary.disc2DRecessedHits, 3);
  assert.equal(ca.summary.slab1DHits, 3);

  // Naive fully-bathed cylinder without the 1.5 mm recess bed misses FPSC and CC
  assert.ok(ca.summary.disc2DBathedNoBedHits < 3);
  const ccRun = ca.cellRuns.find(r => r.id === 'cc');
  assert.equal(ccRun.disc2DRecessed.hit, true);
  assert.equal(ccRun.disc2DBathedNoBed.hit, false);
  assert.ok(ccRun.disc2DBathedNoBed.predictedCenterO2Pct > 8.0);

  // Km sensitivity sweep: 6.3 and 7.41 uM hit 3/3; 63 uM misses all 3
  assert.equal(ca.kmSensitivity.length, 3);
  const km741 = ca.kmSensitivity.find(k => Math.abs(k.kmUm - 7.41) < 1e-6);
  const km63 = ca.kmSensitivity.find(k => Math.abs(k.kmUm - 63) < 1e-6);
  assert.equal(km741.hits, 3);
  assert.equal(km63.hits, 0);
  assert.equal(km63.misses, 3);
  assert.match(ca.explanation, /\+2\.8% to \+4\.9%/);
});

test('Magliaro 2019 benchmark flags figure digitization, hits 5.0M Table 2, and surfaces honest misses including naive linear scaling', () => {
  const mg = runMagliaroBenchmark();
  assert.equal(mg.benchmarkClass, 'figure-digitized-consistency-check');
  assert.equal(mg.digitizedFromFigure, true);
  assert.equal(mg.runs.length, 4);

  const run5m = mg.runs.find(r => r.id === 'hepg2-5.0m-table2');
  const runNaive = mg.runs.find(r => r.id === 'hepg2-5.0m-naive-linear');
  const run05m = mg.runs.find(r => r.id === 'hepg2-0.5m-table2');
  const run10m = mg.runs.find(r => r.id === 'hepg2-1.0m-table2');

  // 5.0M Table 2 hits <= 0.04 RMSE
  assert.equal(run5m.hit, true);
  assert.ok(run5m.rmse <= 0.04);

  // Naive 10x linear scaling counterfactual misses massively (> 5x worse RMSE than Table 2 5.0M)
  assert.equal(runNaive.hit, false);
  assert.ok(runNaive.rmse > 0.2);
  assert.ok(mg.summary.naiveVsTable2RmseRatio > 5.0);

  // 0.5M and 1.0M report exact un-fudged PDE RMSEs honestly (steady state < Theta_b = 0.05)
  assert.ok(run05m.finalSteadyTheta < 0.05);
  assert.ok(run10m.finalSteadyTheta < 0.05);
  assert.ok(run05m.rmse < runNaive.rmse * 0.35);
  assert.ok(run10m.rmse < runNaive.rmse * 0.35);
});

test('runExperimentBenchmarks is deterministic and surfaces both hits and misses', () => {
  const a = runExperimentBenchmarks();
  const b = runExperimentBenchmarks();
  assert.deepEqual(a, b);
  assert.equal(a.totals.experiments, 3);
  assert.ok(a.totals.hits > 0, 'suite should record verified hits');
  assert.ok(a.totals.misses > 0, 'suite must surface honest misses');
  assert.equal(a.totals.hits + a.totals.misses, a.totals.totalChecks);
});
