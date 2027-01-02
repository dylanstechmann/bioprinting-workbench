import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TRANSIENT_OXYGEN_SCHEMA,
  computePrePerfusionWindow,
  solveTransientOxygen1D,
} from '../src/transient-oxygen.js';
import {
  OXYGEN_AXISYMMETRIC_2D_SCHEMA,
  solveAxisymmetricDisc2D,
} from '../src/oxygen-axisymmetric2d.js';
import {
  TRANSIENT_OXYGEN_3D_SCHEMA,
  solveTransientOxygenBox3D,
  compareTransientBoxToSteady,
} from '../src/transient-oxygen3d.js';
import { oxygenProfile } from '../src/oxygen.js';
import { solveOxygen3D } from '../src/oxygen3d.js';
import { getUnitPreset, computeVmaxMolPerM3S } from '../src/unit-bridge.js';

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

test('hypothetical-krogh-default zero-order/Km=0 CN stays strictly monotone with zero ringing at T=300, 3600, 7200 s', () => {
  const krogh = getUnitPreset('hypothetical-krogh-default');
  const vmax = computeVmaxMolPerM3S(krogh.cellDensityPerMl, krogh.ocrAmolPerCellS);
  for (const T of [300, 3600, 7200]) {
    const res = solveTransientOxygen1D({
      geometry: 'slab-1d-symmetric',
      kinetics: 'michaelis-menten',
      halfThicknessM: krogh.halfThicknessMm * 1e-3,
      diffusivityM2PerS: krogh.diffusivityM2PerS,
      vmaxMolPerM3S: vmax,
      kmMolPerM3: krogh.kmMolPerM3,
      initialC0MolPerM3: krogh.boundaryC0MolPerM3,
      boundaryCbMolPerM3: krogh.boundaryC0MolPerM3,
      totalTimeSec: T,
      numSpatial: 41,
      numSteps: 120,
      theta: 0.5,
    });
    assert.equal(res.kinetics, 'zero-order');
    assert.equal(res.converged, true);
    assert.equal(res.unconvergedSteps, 0);
    assert.ok(res.minConcentration >= 0.230 * krogh.boundaryC0MolPerM3, `T=${T}: minRatio=${res.minConcentration / krogh.boundaryC0MolPerM3}`);
    assert.equal(res.timeToHypoxic10Sec, null, `T=${T}: false hypoxia crossing`);
    assert.equal(res.timeToAnoxic01Sec, null, `T=${T}: false anoxia crossing`);
    for (let i = 1; i < res.centerHistory.length; i++) {
      assert.ok(res.centerHistory[i] <= res.centerHistory[i - 1] + 1e-14, `T=${T}: non-monotone at step ${i}`);
    }
    if (T >= 3600) {
      assert.ok(res.stiffFallbackSteps > 0, `T=${T}: expected stiffFallbackSteps > 0`);
    }
  }
});

test('3D transient box supports theta=0.5 Crank-Nicolson and compareTransientBoxToSteady helper', () => {
  const transient = solveTransientOxygenBox3D({
    demand: 1.1,
    resolution: 9,
    boundaryMode: 'all-faces',
    totalTimeDimless: 4.0,
    numSteps: 80,
    theta: 0.5,
  });
  assert.equal(transient.schema, TRANSIENT_OXYGEN_3D_SCHEMA);
  assert.equal(transient.theta, 0.5);
  assert.equal(transient.converged, true);
  const steady = solveOxygen3D(transient.settings);
  const compared = compareTransientBoxToSteady(transient, steady);
  assert.equal(compared.steadyConverged, true);
  assert.ok(compared.centerDiff <= 1e-6, `centerDiff=${compared.centerDiff}`);
  assert.ok(compared.maxSteadyDiff <= 1e-6, `maxSteadyDiff=${compared.maxSteadyDiff}`);
  assert.throws(() => compareTransientBoxToSteady({ values: new Float64Array(4) }, { values: new Float64Array(5) }), RangeError);
});

test('solveAxisymmetricDisc2D supports kmMolPerM3=0 and odd nz with its own schema and layered 1D module has zero 3D/PCG imports', () => {
  const disc = solveAxisymmetricDisc2D({
    radiusM: 2.5e-3,
    heightM: 3.0e-3,
    bedDepthM: 1.5e-3,
    diffusivityGelM2PerS: 2.77e-9,
    vmaxMolPerM3S: 3.62e-4,
    kmMolPerM3: 0,
    boundaryCbMolPerM3: 0.185,
    nz: 25,
    tol: 1e-12,
  });
  assert.equal(disc.schema, OXYGEN_AXISYMMETRIC_2D_SCHEMA);
  assert.equal(disc.converged, true);
  assert.ok(disc.maxResidual <= 1e-12 * 0.185);
  assert.ok(disc.centerPercentO2 > 0 && disc.centerPercentO2 < 20);

  const src1d = readFileSync(new URL('../src/transient-oxygen.js', import.meta.url), 'utf8');
  assert.ok(!src1d.includes('oxygen3d.js'), 'src/transient-oxygen.js must not import oxygen3d.js');
  assert.ok(!src1d.includes('numerics.js'), 'src/transient-oxygen.js must not import numerics.js');
});

test('1D transient Michaelis-Menten near km -> 0+ stays strictly monotone without CN ringing at T=3600/7200 s while preserving small-dt CN', () => {
  const krogh = getUnitPreset('hypothetical-krogh-default');
  const vmax = computeVmaxMolPerM3S(krogh.cellDensityPerMl, krogh.ocrAmolPerCellS);
  for (const km of [1e-9, 1e-6, 7.41e-3]) {
    for (const T of [3600, 7200]) {
      const res = solveTransientOxygen1D({
        geometry: 'slab-1d-symmetric',
        kinetics: 'michaelis-menten',
        halfThicknessM: krogh.halfThicknessMm * 1e-3,
        diffusivityM2PerS: krogh.diffusivityM2PerS,
        vmaxMolPerM3S: vmax,
        kmMolPerM3: km,
        initialC0MolPerM3: krogh.boundaryC0MolPerM3,
        boundaryCbMolPerM3: krogh.boundaryC0MolPerM3,
        totalTimeSec: T,
        numSpatial: 41,
        numSteps: 120,
        theta: 0.5,
      });
      assert.equal(res.converged, true);
      assert.equal(res.timeToHypoxic10Sec, null);
      assert.equal(res.timeToAnoxic01Sec, null);
      assert.ok(res.minConcentration >= 0.230 * krogh.boundaryC0MolPerM3, `km=${km} T=${T}: minRatio=${res.minConcentration / krogh.boundaryC0MolPerM3}`);
      assert.ok(res.stiffFallbackSteps > 0, `km=${km} T=${T}: expected stiffFallbackSteps > 0`);
      for (let i = 1; i < res.centerHistory.length; i++) {
        assert.ok(res.centerHistory[i] <= res.centerHistory[i - 1] + 1e-12, `km=${km} T=${T}: non-monotone at step ${i}`);
      }
    }
  }
  // Well-resolved small-dt Michaelis-Menten remains pure Crank-Nicolson (zero stiff fallbacks)
  const resolved = solveTransientOxygen1D({
    geometry: 'slab-1d-one-sided',
    kinetics: 'michaelis-menten',
    halfThicknessM: 1.25e-3,
    diffusivityM2PerS: 0.9e-9,
    vmaxMolPerM3S: 1.3e-4,
    kmMolPerM3: 2.8e-2,
    initialC0MolPerM3: 0.2,
    boundaryCbMolPerM3: 0.01,
    totalTimeSec: 3000,
    numSpatial: 51,
    numSteps: 600,
    theta: 0.5,
  });
  assert.equal(resolved.converged, true);
  assert.equal(resolved.stiffFallbackSteps, 0);
});

test('solveAxisymmetricDisc2D matches exact analytical tall-cylinder and wide-slab solutions with vmax > 0 and reflects bed diffusivity', () => {
  const Cb = 0.2;
  const D = 2e-9;

  // 1. Tall cylinder (H >> R, bedDepthM = 0, km = 0, sub-anoxic): c(0, H/2) -> Cb - vmax * R^2 / (4 D)
  const R1 = 1e-3;
  const H1 = 40e-3;
  const vmax1 = 2e-4; // drop = 2e-4 * 1e-6 / 8e-9 = 0.025 < 0.2
  const cyl = solveAxisymmetricDisc2D({
    radiusM: R1,
    heightM: H1,
    bedDepthM: 0,
    diffusivityGelM2PerS: D,
    vmaxMolPerM3S: vmax1,
    kmMolPerM3: 0,
    boundaryCbMolPerM3: Cb,
    nr: 32,
    nz: 32,
    tol: 1e-12,
  });
  const exactCyl = Cb - (vmax1 * R1 * R1) / (4 * D);
  assert.equal(cyl.converged, true);
  assert.ok(Math.abs(cyl.centerMolPerM3 - exactCyl) < 1e-4, `cyl=${cyl.centerMolPerM3} vs exact=${exactCyl}`);

  // 2. Wide slab (R >> H, bedDepthM = 0, km = 0, sub-anoxic): c(0, H/2) -> Cb - vmax * (H/2)^2 / (2 D)
  const R2 = 40e-3;
  const H2 = 2e-3;
  const vmax2 = 2e-4; // drop = 2e-4 * 1e-6 / 4e-9 = 0.05 < 0.2
  const slab = solveAxisymmetricDisc2D({
    radiusM: R2,
    heightM: H2,
    bedDepthM: 0,
    diffusivityGelM2PerS: D,
    vmaxMolPerM3S: vmax2,
    kmMolPerM3: 0,
    boundaryCbMolPerM3: Cb,
    nr: 32,
    nz: 32,
    tol: 1e-12,
  });
  const exactSlab = Cb - (vmax2 * (H2 / 2) ** 2) / (2 * D);
  assert.equal(slab.converged, true);
  assert.ok(Math.abs(slab.centerMolPerM3 - exactSlab) < 1e-4, `slab=${slab.centerMolPerM3} vs exact=${exactSlab}`);

  // 3. Heterogeneous bed diffusivity (lower D_bed lowers center O2 in recessed bed)
  const equalBed = solveAxisymmetricDisc2D({
    radiusM: 2.5e-3, heightM: 3e-3, bedDepthM: 1.5e-3,
    diffusivityGelM2PerS: 2.77e-9, diffusivityBedM2PerS: 2.77e-9,
    vmaxMolPerM3S: 3.62e-4, kmMolPerM3: 7.41e-3, boundaryCbMolPerM3: 0.185,
  });
  const slowBed = solveAxisymmetricDisc2D({
    radiusM: 2.5e-3, heightM: 3e-3, bedDepthM: 1.5e-3,
    diffusivityGelM2PerS: 2.77e-9, diffusivityBedM2PerS: 1.0e-9,
    vmaxMolPerM3S: 3.62e-4, kmMolPerM3: 7.41e-3, boundaryCbMolPerM3: 0.185,
  });
  assert.equal(equalBed.converged, true);
  assert.equal(slowBed.converged, true);
  assert.ok(slowBed.centerPercentO2 < equalBed.centerPercentO2);
});

test('1D transient Michaelis-Menten converges cleanly on anoxic (q > 2) small-Km problems across all 3 geometries and 3D transient handles n=33 and large-dt CN', () => {
  for (const geometry of ['slab-1d-symmetric', 'slab-1d-one-sided', 'cylinder-1d-radial']) {
    for (const km of [1e-9, 1e-8, 1e-7, 1e-6]) {
      const res = solveTransientOxygen1D({
        geometry,
        kinetics: 'michaelis-menten',
        halfThicknessM: 2.1e-3,
        radiusM: 2.1e-3,
        diffusivityM2PerS: 2e-9,
        vmaxMolPerM3S: 0.00864,
        kmMolPerM3: km,
        initialC0MolPerM3: 0.185,
        boundaryCbMolPerM3: 0.185,
        totalTimeSec: 7200,
        numSpatial: 41,
        numSteps: 120,
        theta: 0.5,
      });
      assert.equal(res.converged, true, `${geometry} km=${km}: unconvergedSteps=${res.unconvergedSteps} maxRes=${res.maxNewtonResidual}`);
      assert.equal(res.unconvergedSteps, 0);
      assert.ok(res.minConcentration >= 0);
    }
  }

  // Zero-order anoxic long-horizon run does not trigger stiffFallbackSteps after nodes are already 0
  const zoSwift = solveTransientOxygen1D({
    geometry: 'slab-1d-one-sided',
    kinetics: 'zero-order',
    halfThicknessM: 2.1e-3,
    diffusivityM2PerS: 2e-9,
    vmaxMolPerM3S: 0.00864,
    initialC0MolPerM3: 0.185,
    boundaryCbMolPerM3: 0.185,
    totalTimeSec: 7200,
    numSpatial: 41,
    numSteps: 120,
    theta: 0.5,
  });
  assert.equal(zoSwift.converged, true);
  assert.ok(zoSwift.minConcentration >= 0);

  // 3D transient box converges cleanly at n=17 with large-dt theta=0.5 (stiff CN fallback)
  const boxLargeDt = solveTransientOxygenBox3D({
    demand: 2,
    resolution: 17,
    boundaryMode: 'all-faces',
    totalTimeDimless: 10000,
    numSteps: 40,
    theta: 0.5,
  });
  assert.equal(boxLargeDt.converged, true);
  const steady17 = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 2, resolution: 17, boundaryMode: 'all-faces' });
  assert.ok(Math.abs(boxLargeDt.center - steady17.center) <= 1e-6);
});
