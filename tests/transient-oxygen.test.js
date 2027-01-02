import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRANSIENT_OXYGEN_SCHEMA,
  computePrePerfusionWindow,
  solveTransientOxygen1D,
  solveAxisymmetricDisc2D,
  solveTransientOxygenBox3D,
} from '../src/transient-oxygen.js';
import { oxygenProfile } from '../src/oxygen.js';
import { solveOxygen3D } from '../src/oxygen3d.js';

function analyticOneSidedPureDiffusionBase(t, H, D, C0, Cb) {
  if (t <= 0) return C0;
  let sum = 0;
  for (let k = 0; k < 200; k++) {
    const n = 2 * k + 1;
    const sign = k % 2 === 0 ? 1 : -1;
    const lam = (n * Math.PI) / (2 * H);
    sum += (sign / n) * Math.exp(-lam * lam * D * t);
  }
  return Cb + (C0 - Cb) * (4 / Math.PI) * sum;
}

test('computePrePerfusionWindow gives exact 13.0 s zero-order depletion and analytical MM times', () => {
  const zeroOrder = computePrePerfusionWindow({
    c0MolPerM3: 0.13,
    vmaxMolPerM3S: 0.01,
    kmMolPerM3: 0,
    kinetics: 'zero-order',
  });
  assert.equal(zeroOrder.schema, TRANSIENT_OXYGEN_SCHEMA);
  assert.equal(zeroOrder.tZeroSec, 13.0);
  assert.ok(Math.abs(zeroOrder.t50Sec - 6.5) < 1e-12);
  assert.ok(Math.abs(zeroOrder.t10Sec - 11.7) < 1e-12);
  assert.ok(Math.abs(zeroOrder.t01Sec - 12.87) < 1e-12);

  // Michaelis-Menten analytical check: t(c) = [(C0 - c) + Km*ln(C0/c)] / Vmax
  const C0 = 0.185;
  const vmax = 1.0e-3;
  const km = 7.41e-3;
  const mm = computePrePerfusionWindow({ c0MolPerM3: C0, vmaxMolPerM3S: vmax, kmMolPerM3: km, kinetics: 'michaelis-menten' });
  const expectedT10 = ((C0 - 0.1 * C0) + km * Math.log(10)) / vmax;
  assert.ok(Math.abs(mm.t10Sec - expectedT10) < 1e-12);
  assert.ok(mm.t10Sec > (0.9 * C0) / vmax, 'MM saturation slows depletion relative to zero-order');
  assert.equal(mm.tZeroSec, Infinity);
  assert.ok(mm.curve.length >= 10);
  for (let i = 1; i < mm.curve.length; i++) {
    assert.ok(mm.curve[i].tSec >= mm.curve[i - 1].tSec);
    assert.ok(mm.curve[i].cMolPerM3 <= mm.curve[i - 1].cMolPerM3);
  }

  // Zero consumption -> infinite depletion times
  const zeroVmax = computePrePerfusionWindow({ c0MolPerM3: 0.185, vmaxMolPerM3S: 0 });
  assert.equal(zeroVmax.t50Sec, Infinity);
  assert.equal(zeroVmax.tZeroSec, Infinity);
});

test('1D transient linear steady-state limit matches oxygenProfile(q) within <= 1e-6', () => {
  for (const q of [0.0, 0.7, 1.4, 2.0]) {
    const res = solveTransientOxygen1D({
      geometry: 'slab-1d-symmetric',
      kinetics: 'zero-order',
      halfThicknessM: 1.0,
      diffusivityM2PerS: 1.0,
      vmaxMolPerM3S: q,
      initialC0MolPerM3: 1.0,
      boundaryCbMolPerM3: 1.0,
      totalTimeSec: 12.0,
      numSpatial: 41,
      numSteps: 240,
      theta: 0.5,
    });
    const ref = oxygenProfile(q, 41).profile;
    assert.equal(res.finalProfile.length, ref.length);
    const maxDiff = Math.max(...res.finalProfile.map((v, i) => Math.abs(v - ref[i].concentration)));
    assert.ok(maxDiff <= 1e-6, `q=${q}: maxDiff=${maxDiff} exceeded 1e-6`);
    assert.equal(res.steadyLimitCheck.nearSteady, true);
  }
});

test('1D cylinder radial steady limit matches exact quadratic c(r) = Cb - Vmax*(R^2 - r^2)/(4*D)', () => {
  const R = 1.0e-3;
  const D = 2.0e-9;
  const Cb = 0.2;
  const vmax = 8.0e-4; // center drop = vmax * R^2 / (4*D) = 0.1 -> center = 0.1 > 0
  const res = solveTransientOxygen1D({
    geometry: 'cylinder-1d-radial',
    kinetics: 'zero-order',
    radiusM: R,
    diffusivityM2PerS: D,
    vmaxMolPerM3S: vmax,
    initialC0MolPerM3: Cb,
    boundaryCbMolPerM3: Cb,
    totalTimeSec: 5000,
    numSpatial: 41,
    numSteps: 250,
    theta: 0.5,
  });
  let maxErr = 0;
  for (let i = 0; i < res.finalProfile.length; i++) {
    const r = res.spatialCoordsM[i];
    const exact = Cb - (vmax * (R * R - r * r)) / (4 * D);
    maxErr = Math.max(maxErr, Math.abs(res.finalProfile[i] - exact));
  }
  assert.ok(maxErr < 1e-6, `radial cylinder steady error ${maxErr} exceeded 1e-6`);
});

test('1D one-sided Magliaro diffusion-only limit matches analytical Fourier series within <= 1e-4', () => {
  const H = 1.25e-3;
  const D = 1.2e-9;
  const C0 = 0.2;
  const Cb = 0.01;
  const sampleTimes = [250, 500, 750, 1000, 1500, 2000, 2500, 3000];
  const res = solveTransientOxygen1D({
    geometry: 'slab-1d-one-sided',
    kinetics: 'michaelis-menten',
    halfThicknessM: H,
    diffusivityM2PerS: D,
    vmaxMolPerM3S: 0,
    kmMolPerM3: 4.1e-3,
    initialC0MolPerM3: C0,
    boundaryCbMolPerM3: Cb,
    totalTimeSec: 3000,
    numSpatial: 51,
    numSteps: 600,
    theta: 0.5,
    sampleTimesSec: sampleTimes,
  });
  for (const pt of res.sampledAt) {
    const exact = analyticOneSidedPureDiffusionBase(pt.tSec, H, D, C0, Cb);
    const errTheta = Math.abs(pt.baseMolPerM3 - exact) / C0;
    assert.ok(errTheta <= 1e-4, `t=${pt.tSec}s Fourier mismatch: ${errTheta}`);
  }
});

test('1D transient anoxic clamping prevents negative concentrations for q > 2', () => {
  const res = solveTransientOxygen1D({
    geometry: 'slab-1d-symmetric',
    kinetics: 'zero-order',
    halfThicknessM: 2.1e-3,
    diffusivityM2PerS: 2.0e-9,
    vmaxMolPerM3S: 8.0e-3,
    initialC0MolPerM3: 0.185,
    boundaryCbMolPerM3: 0.185,
    totalTimeSec: 600,
    numSpatial: 41,
    numSteps: 120,
    theta: 1.0,
    clampNonNegative: true,
  });
  assert.ok(res.minConcentration >= 0, `unexpected negative concentration ${res.minConcentration}`);
  assert.ok(res.timeToAnoxic01Sec !== null && res.timeToAnoxic01Sec < 600);
});

test('3D transient box linear steady-state limit (all-faces and slab-x) matches solveOxygen3D within <= 1e-6', () => {
  for (const [boundaryMode, totalTimeDimless] of [['all-faces', 2.5], ['slab-x', 8.0]]) {
    const demand = 1.3;
    const transient = solveTransientOxygenBox3D({
      demand,
      resolution: 9,
      boundaryMode,
      totalTimeDimless,
      numSteps: 120,
      theta: 1.0,
    });
    const steady = solveOxygen3D({
      model: 'steady-3d-box-constant-consumption',
      demand,
      resolution: 9,
      boundaryMode,
    });
    assert.equal(transient.converged, true);
    let maxAbsDiff = 0;
    for (let i = 0; i < transient.values.length; i++) {
      maxAbsDiff = Math.max(maxAbsDiff, Math.abs(transient.values[i] - steady.values[i]));
    }
    assert.ok(maxAbsDiff <= 1e-6, `${boundaryMode}: maxAbsDiff=${maxAbsDiff} exceeded 1e-6`);
    assert.ok(transient.centerHistory[0] === 1);
    assert.ok(transient.centerHistory.at(-1) < 1);
  }
});

test('2D axisymmetric disc converges cleanly, obeys monotonicity in Vmax and bedDepth, and refines consistently', () => {
  const common = {
    radiusM: 2.5e-3,
    heightM: 3.0e-3,
    diffusivityGelM2PerS: 2.77e-9,
    kmMolPerM3: 7.41e-3,
    boundaryCbMolPerM3: 0.185,
  };
  const lowVmax = solveAxisymmetricDisc2D({ ...common, bedDepthM: 1.5e-3, vmaxMolPerM3S: 3.62e-4 });
  const highVmax = solveAxisymmetricDisc2D({ ...common, bedDepthM: 1.5e-3, vmaxMolPerM3S: 8.64e-4 });
  const bathed = solveAxisymmetricDisc2D({ ...common, bedDepthM: 0, vmaxMolPerM3S: 3.62e-4 });
  const zeroVmax = solveAxisymmetricDisc2D({ ...common, bedDepthM: 1.5e-3, vmaxMolPerM3S: 0 });

  assert.equal(lowVmax.converged, true);
  assert.equal(highVmax.converged, true);
  assert.equal(bathed.converged, true);
  assert.equal(zeroVmax.converged, true);

  assert.ok(Math.abs(zeroVmax.centerPercentO2 - 20.0) < 1e-9, 'zero consumption stays at boundary 20% O2');
  assert.ok(highVmax.centerPercentO2 < lowVmax.centerPercentO2, 'higher Vmax lowers center O2');
  assert.ok(lowVmax.centerPercentO2 < bathed.centerPercentO2, 'recessed agarose bed restricts O2 relative to fully bathed disc');

  // Grid refinement check: coarse (16x16) vs default (24x24) vs fine (32x32)
  const coarse = solveAxisymmetricDisc2D({ ...common, bedDepthM: 1.5e-3, vmaxMolPerM3S: 3.62e-4, nr: 16, nz: 16, nzBed: 8, nrExt: 10 });
  const fine = solveAxisymmetricDisc2D({ ...common, bedDepthM: 1.5e-3, vmaxMolPerM3S: 3.62e-4, nr: 32, nz: 32, nzBed: 16, nrExt: 20 });
  assert.equal(coarse.converged, true);
  assert.equal(fine.converged, true);
  assert.ok(Math.abs(lowVmax.centerPercentO2 - fine.centerPercentO2) < 0.15, 'default 24x24 grid within 0.15% O2 of 32x32 refinement');
});

test('1D transient stiff Michaelis-Menten CN stays strictly non-negative and non-oscillatory', () => {
  for (const clampNonNegative of [true, false]) {
    const res = solveTransientOxygen1D({
      geometry: 'slab-1d-symmetric',
      kinetics: 'michaelis-menten',
      halfThicknessM: 5.0e-3,
      diffusivityM2PerS: 1.0e-9,
      vmaxMolPerM3S: 0.05,
      kmMolPerM3: 1.0e-6,
      initialC0MolPerM3: 0.2,
      boundaryCbMolPerM3: 0.2,
      totalTimeSec: 100,
      numSpatial: 41,
      numSteps: 10,
      theta: 0.5,
      clampNonNegative,
    });
    assert.ok(res.minConcentration >= 0, `clamp=${clampNonNegative}: negative concentration ${res.minConcentration}`);
    // Monotone non-increasing decay (no CN step-to-step checkerboarding)
    for (let i = 1; i < res.centerHistory.length; i++) {
      assert.ok(res.centerHistory[i] <= res.centerHistory[i - 1] + 1e-15);
    }
  }
});

test('1D zero-order active-set obeys exact discrete complementarity and supports even numSpatial', () => {
  const dt = 30;
  const vmax = 5.0e-3;
  const C0 = 0.10;
  const D = 2.0e-9;
  const L = 2.0e-3;
  const res = solveTransientOxygen1D({
    geometry: 'slab-1d-symmetric',
    kinetics: 'zero-order',
    halfThicknessM: L,
    diffusivityM2PerS: D,
    vmaxMolPerM3S: vmax,
    initialC0MolPerM3: C0,
    boundaryCbMolPerM3: 0.20,
    totalTimeSec: dt,
    numSpatial: 41,
    numSteps: 1,
    theta: 1.0,
  });
  const dx = (2 * L) / 40;
  const c = res.finalProfile;
  for (let i = 1; i < 40; i++) {
    const lap = (D * (c[i - 1] - 2 * c[i] + c[i + 1])) / (dx * dx);
    if (c[i] === 0) {
      assert.ok(C0 / dt + lap - vmax <= 1e-12, `node ${i} falsely clamped with positive discrete push`);
    }
  }

  // Even numSpatial reads midpoint interpolation cleanly
  const even = solveTransientOxygen1D({
    geometry: 'slab-1d-symmetric',
    kinetics: 'zero-order',
    halfThicknessM: 1.0,
    diffusivityM2PerS: 1.0,
    vmaxMolPerM3S: 1.0,
    initialC0MolPerM3: 1.0,
    boundaryCbMolPerM3: 1.0,
    totalTimeSec: 10.0,
    numSpatial: 40,
    numSteps: 200,
    theta: 0.5,
  });
  assert.ok(Math.abs(even.finalCenterMolPerM3 - 0.5) < 1e-3);
});

test('2D axisymmetric solver converges for small Cb, tight tol, bedDepthM > heightM, and custom boundaryPercentO2', () => {
  const smallCb = solveAxisymmetricDisc2D({
    radiusM: 2.5e-3,
    heightM: 3.0e-3,
    bedDepthM: 1.5e-3,
    diffusivityGelM2PerS: 2.77e-9,
    vmaxMolPerM3S: 1e-7,
    kmMolPerM3: 1e-5,
    boundaryCbMolPerM3: 1e-4,
    tol: 1e-10,
  });
  assert.equal(smallCb.converged, true);
  assert.ok(smallCb.iterations < 20);

  const tightTol = solveAxisymmetricDisc2D({
    radiusM: 2.5e-3,
    heightM: 3.0e-3,
    bedDepthM: 1.5e-3,
    diffusivityGelM2PerS: 2.77e-9,
    vmaxMolPerM3S: 3.62e-4,
    kmMolPerM3: 7.41e-3,
    boundaryCbMolPerM3: 0.185,
    tol: 1e-13,
  });
  assert.equal(tightTol.converged, true);
  assert.ok(tightTol.iterations < 20);

  const deepBed = solveAxisymmetricDisc2D({
    radiusM: 2.5e-3,
    heightM: 2.0e-3,
    bedDepthM: 3.0e-3,
    diffusivityGelM2PerS: 2.77e-9,
    vmaxMolPerM3S: 3.0e-4,
    kmMolPerM3: 7.41e-3,
    boundaryCbMolPerM3: 0.0925,
    boundaryPercentO2: 10.0,
  });
  assert.equal(deepBed.converged, true);
  assert.ok(deepBed.centerPercentO2 > 0 && deepBed.centerPercentO2 < 10.0);
  assert.ok(Math.abs(deepBed.centerPercentO2 - deepBed.centerRatio * 10.0) < 1e-12);
});

test('transient solvers fail closed on invalid geometry, kinetics, and parameter bounds', () => {
  assert.throws(() => solveTransientOxygen1D({ geometry: 'unknown', halfThicknessM: 1e-3, diffusivityM2PerS: 2e-9, vmaxMolPerM3S: 1e-4, initialC0MolPerM3: 0.2, boundaryCbMolPerM3: 0.2, totalTimeSec: 100 }), RangeError);
  assert.throws(() => solveTransientOxygen1D({ geometry: 'cylinder-1d-radial', diffusivityM2PerS: 2e-9, vmaxMolPerM3S: 1e-4, initialC0MolPerM3: 0.2, boundaryCbMolPerM3: 0.2, totalTimeSec: 100 }), RangeError);
  assert.throws(() => solveTransientOxygenBox3D({ demand: 3.0, resolution: 9, boundaryMode: 'all-faces' }), RangeError);
  assert.throws(() => solveAxisymmetricDisc2D({ radiusM: -1, heightM: 3e-3, diffusivityGelM2PerS: 2e-9, vmaxMolPerM3S: 1e-4, boundaryCbMolPerM3: 0.2 }), RangeError);
});
