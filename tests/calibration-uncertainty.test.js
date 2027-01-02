import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALIBRATION_INPUT_SCHEMA, fitSlabDemand, studentT95 } from '../src/calibration.js';
import { fitOxygen3DDemand, oxygen3DExample, parseOxygen3DMeasurements } from '../src/calibration3d.js';
import { OXYGEN_DEFAULTS, solveOxygenBasis, sampleOxygenBasis } from '../src/oxygen3d.js';
import { getUnitPreset, mapCalibrationUncertaintyToPhysical } from '../src/unit-bridge.js';
import { lookupConvergenceReference } from '../src/gpu-studies.js';

const makeSlabInput = measurements => ({
  schema: CALIBRATION_INPUT_SCHEMA,
  dataKind: 'synthetic',
  source: { citation: 'Synthetic test fixture', accessedDate: '2026-12-30' },
  units: 'dimensionless-ratio',
  measurements,
});

test('studentT95 returns exact two-sided 95% critical values for dof 1..30 and 1.96 above 30', () => {
  assert.equal(studentT95(1), 12.7062);
  assert.equal(studentT95(2), 4.3027);
  assert.equal(studentT95(10), 2.2281);
  assert.equal(studentT95(30), 2.0423);
  assert.equal(studentT95(31), 1.96);
  assert.equal(studentT95(100), 1.96);
  assert.throws(() => studentT95(0), RangeError);
  assert.throws(() => studentT95(1.5), RangeError);
});

test('fitSlabDemand reports exact Student-t 95% CI for replicate data and non-estimable for n = 1', () => {
  // q_i = 2 * (1 - center/boundary) -> [1.0, 1.2, 1.4], mean = 1.2, sampleStd = 0.2, SE = 0.2/sqrt(3)
  const fit = fitSlabDemand(makeSlabInput([
    { id: 'm1', center: 0.5, boundary: 1.0 },
    { id: 'm2', center: 0.4, boundary: 1.0 },
    { id: 'm3', center: 0.3, boundary: 1.0 },
  ]));
  assert.equal(fit.uncertainty.estimable, true);
  assert.equal(fit.uncertainty.degreesOfFreedom, 2);
  assert.ok(Math.abs(fit.uncertainty.sampleStd - 0.2) < 1e-12);
  const expectedSE = 0.2 / Math.sqrt(3);
  const expectedHW = 4.3027 * expectedSE;
  assert.ok(Math.abs(fit.uncertainty.standardError - expectedSE) < 1e-12);
  assert.ok(Math.abs(fit.uncertainty.halfWidth95 - expectedHW) < 1e-12);
  assert.ok(Math.abs(fit.uncertainty.ci95Low - (1.2 - expectedHW)) < 1e-12);
  assert.ok(Math.abs(fit.uncertainty.ci95High - (1.2 + expectedHW)) < 1e-12);
  assert.ok(Math.abs(fit.uncertainty.rangeHalfWidth - 0.2) < 1e-12);

  // Physical mapping helper maps CI cleanly
  const preset = getUnitPreset('carroll-2021-cc-20m');
  const phys = mapCalibrationUncertaintyToPhysical(fit, preset);
  assert.equal(phys.estimable, true);
  assert.ok(phys.vmaxCi95Low < phys.vmaxMolPerM3S && phys.vmaxMolPerM3S < phys.vmaxCi95High);
  assert.ok(phys.impliedCellDensityCi95[0] < phys.impliedCellDensityPerMl);
  assert.ok(phys.impliedOcrCi95[1] > phys.impliedOcrAmolPerCellS);

  // Single measurement (dof = 0) -> estimable: false, no NaN
  const single = fitSlabDemand(makeSlabInput([{ id: 'only', center: 0.4, boundary: 1.0 }]));
  assert.equal(single.uncertainty.estimable, false);
  assert.equal(single.uncertainty.degreesOfFreedom, 0);
  assert.equal(single.uncertainty.ci95Low, null);
  assert.equal(single.uncertainty.ci95High, null);
});

test('fitOxygen3DDemand computes residual SE + 95% CI and combines GPU n=257 grid discretization error in quadrature', () => {
  const basis = solveOxygenBasis({ ...OXYGEN_DEFAULTS, resolution: 9, boundaryMode: 'slab-x' });
  const input = parseOxygen3DMeasurements(oxygen3DExample());
  // Add known zero-mean perturbations to basis predictions so residualSampleStd > 0
  const perturbations = [-0.01, 0.015, -0.005];
  input.measurements.forEach((m, i) => {
    m.concentration = 1 - 1.2 * sampleOxygenBasis(basis, m.position) + perturbations[i];
    m.boundary = 1;
  });

  // Without gpuReference (backward-compatible 2-arg call)
  const fitNoGpu = fitOxygen3DDemand(input, basis);
  assert.equal(fitNoGpu.uncertainty.estimable, true);
  assert.equal(fitNoGpu.uncertainty.degreesOfFreedom, 2);
  assert.equal(fitNoGpu.uncertainty.gridDiscretizationErrorQ, null);
  assert.equal(fitNoGpu.uncertainty.gpuRefResolution, null);
  assert.equal(fitNoGpu.uncertainty.combinedHalfWidth, fitNoGpu.uncertainty.fitHalfWidth95);
  assert.ok(fitNoGpu.uncertainty.ci95Low < fitNoGpu.q && fitNoGpu.q < fitNoGpu.uncertainty.ci95High);

  // With real shipped pde-convergence-atlas.json GPU n=257 reference
  const pdeAtlas = JSON.parse(
    readFileSync(new URL('../assets/gpu-studies/pde-convergence-atlas.json', import.meta.url), 'utf8'),
  );
  const fitWithGpu = fitOxygen3DDemand(input, basis, { gpuReference: pdeAtlas });
  assert.equal(fitWithGpu.uncertainty.estimable, true);
  assert.equal(fitWithGpu.uncertainty.gpuRefResolution, 257);
  assert.ok(fitWithGpu.uncertainty.gridDiscretizationErrorQ > 0);
  const expectedCombined = Math.hypot(
    fitWithGpu.uncertainty.fitHalfWidth95,
    fitWithGpu.uncertainty.gridDiscretizationErrorQ,
  );
  assert.ok(Math.abs(fitWithGpu.uncertainty.combinedHalfWidth - expectedCombined) < 1e-12);
  assert.ok(fitWithGpu.uncertainty.combinedHalfWidth > fitNoGpu.uncertainty.combinedHalfWidth);

  // Unidentifiable boundary points -> estimable: false
  const unident = structuredClone(input);
  unident.measurements.forEach(m => { m.position = [-1, 0, 0]; m.concentration = 1; });
  const fitUnident = fitOxygen3DDemand(unident, basis, { gpuReference: pdeAtlas });
  assert.equal(fitUnident.identifiable, false);
  assert.equal(fitUnident.uncertainty.estimable, false);
  assert.equal(fitUnident.uncertainty.ci95Low, null);
  assert.equal(mapCalibrationUncertaintyToPhysical(fitUnident, getUnitPreset('carroll-2021-cc-20m')).estimable, false);

  // Single point (dof = 0) with GPU reference: estimable false, gridDiscretizationErrorQ still surfaced
  const single3d = structuredClone(input);
  single3d.measurements = [single3d.measurements[0]];
  const fitSingle = fitOxygen3DDemand(single3d, basis, { gpuReference: pdeAtlas });
  assert.equal(fitSingle.identifiable, true);
  assert.equal(fitSingle.uncertainty.estimable, false);
  assert.equal(fitSingle.uncertainty.degreesOfFreedom, 0);
  assert.ok(fitSingle.uncertainty.gridDiscretizationErrorQ > 0);

  // Invalid negative wAtResolution in direct gpuReference is ignored safely instead of producing bogus error
  const fitBadRef = fitOxygen3DDemand(input, basis, { gpuReference: { wAtResolution: -0.5, w257: 0.5 } });
  assert.equal(fitBadRef.uncertainty.gridDiscretizationErrorQ, null);

  // Unified lookupConvergenceReference() output accepted directly without any adapter
  const lookupRef = lookupConvergenceReference(pdeAtlas, { boundaryMode: 'slab-x', demand: 1.0, resolution: 9 });
  assert.ok(Number.isFinite(lookupRef.unitCenterW257) && lookupRef.unitCenterW257 > 0);
  assert.ok(Number.isFinite(lookupRef.matchedLevel.unitCenterW) && lookupRef.matchedLevel.unitCenterW > 0);
  const fitFromLookup = fitOxygen3DDemand(input, basis, { gpuReference: lookupRef });
  assert.ok(Math.abs(fitFromLookup.uncertainty.gridDiscretizationErrorQ - fitWithGpu.uncertainty.gridDiscretizationErrorQ) < 1e-15);

  // Mismatched boundaryMode or resolution in gpuReference is rejected safely (returns null grid error)
  const wrongModeRef = lookupConvergenceReference(pdeAtlas, { boundaryMode: 'all-faces', demand: 1.0, resolution: 9 });
  const fitWrongMode = fitOxygen3DDemand(input, basis, { gpuReference: wrongModeRef });
  assert.equal(fitWrongMode.uncertainty.gridDiscretizationErrorQ, null);

  const fitWrongRes = fitOxygen3DDemand(input, basis, { gpuReference: { wAtResolution: 0.49, w257: 0.5, resolution: 33 } });
  assert.equal(fitWrongRes.uncertainty.gridDiscretizationErrorQ, null);

  const fitZeroW = fitOxygen3DDemand(input, basis, { gpuReference: { unitCenterW257: 0.5, levels: [{ resolution: 9, unitCenterW: 0 }] } });
  assert.equal(fitZeroW.uncertainty.gridDiscretizationErrorQ, null);

  // Partial levels slice without a 257 entry still reports gpuRefResolution = 257 (the unitCenterW257 grid)
  const fitPartialLevels = fitOxygen3DDemand(input, basis, {
    gpuReference: { boundaryMode: 'slab-x', unitCenterW257: 0.50000757, levels: [{ resolution: 9, unitCenterW: 0.4938 }] },
  });
  assert.equal(fitPartialLevels.uncertainty.gpuRefResolution, 257);
  assert.ok(fitPartialLevels.uncertainty.gridDiscretizationErrorQ > 0);
});
