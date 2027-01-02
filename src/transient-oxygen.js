// Time-dependent (transient) oxygen transport solvers for 1D slabs/cylinders,
// 2D axisymmetric recessed agarose discs (Carroll 2021 geometry), and the 3D box
// matching src/oxygen3d.js at steady state. Pure browser ESM (zero Node APIs).
// Teaching and pre-registered benchmark physics only; not wet-lab or clinical validation.
import { finite } from './validation.js';
import { buildBoxOperator, validateOxygen3DSettings } from './oxygen3d.js';
import { solvePCG } from './numerics.js';

export const TRANSIENT_OXYGEN_SCHEMA = 'bioprinting-workbench/transient-oxygen/1';

const GEOMETRIES_1D = Object.freeze(['slab-1d-symmetric', 'slab-1d-one-sided', 'cylinder-1d-radial']);
const KINETICS = Object.freeze(['zero-order', 'michaelis-menten']);

export const TRANSIENT_OXYGEN_NOTICES = Object.freeze([
  'Homogeneous Fickian diffusion with uniform cell distribution and zero-order or Michaelis-Menten consumption; convection, interstitial heterogeneity, and metabolic adaptation are excluded unless explicitly coupled.',
  'Pre-perfusion depletion curves represent sealed-gel oxygen inventory only, not cell viability thresholds or print-time safety advice.',
]);

/** Exact analytical sealed-tissue depletion ODE: dc/dt = -R(c), c(0) = C0.
 * Zero-order: t(c) = (C0 - c) / Vmax, tZeroSec = C0 / Vmax (0.13 / 0.01 = 13.0 s).
 * Michaelis-Menten: t(c) = [(C0 - c) + Km * ln(C0 / c)] / Vmax for c > 0. */
export function computePrePerfusionWindow({
  c0MolPerM3,
  vmaxMolPerM3S,
  kmMolPerM3 = 0,
  kinetics = 'michaelis-menten',
} = {}) {
  const C0 = finite(c0MolPerM3, 1e-6, 10, 'c0MolPerM3');
  const vmax = finite(vmaxMolPerM3S, 0, 1e3, 'vmaxMolPerM3S');
  const km = finite(kmMolPerM3, 0, 10, 'kmMolPerM3');
  if (!KINETICS.includes(kinetics)) throw new RangeError(`Unsupported kinetics: ${kinetics}`);

  const useMM = kinetics === 'michaelis-menten' && km > 0;
  const zeroOrderTZeroSec = vmax > 0 ? C0 / vmax : Infinity;

  const timeToConcentration = c => {
    if (vmax === 0) return c >= C0 ? 0 : Infinity;
    if (c >= C0) return 0;
    if (!useMM) return (C0 - Math.max(0, c)) / vmax;
    if (c <= 0) return Infinity;
    return ((C0 - c) + km * Math.log(C0 / c)) / vmax;
  };

  const t50Sec = timeToConcentration(0.5 * C0);
  const t10Sec = timeToConcentration(0.1 * C0);
  const t01Sec = timeToConcentration(0.01 * C0);
  const tZeroSec = useMM ? Infinity : zeroOrderTZeroSec;

  const ratios = useMM
    ? [1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.15, 0.1, 0.05, 0.02, 0.01, 0.005]
    : [1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05, 0.01, 0.0];
  const curve = ratios.map(ratio => {
    const c = ratio * C0;
    return { tSec: timeToConcentration(c), cMolPerM3: c, ratio };
  });

  return {
    schema: TRANSIENT_OXYGEN_SCHEMA,
    kinetics: useMM ? 'michaelis-menten' : 'zero-order',
    c0MolPerM3: C0,
    vmaxMolPerM3S: vmax,
    kmMolPerM3: useMM ? km : 0,
    t50Sec,
    t10Sec,
    t01Sec,
    tZeroSec,
    zeroOrderTZeroSec,
    curve,
    notice: 'Sealed uniform-gel analytical depletion ODE (zero external diffusion); illustrates pre-perfusion oxygen inventory only.',
  };
}

function solveTridiagonal(sub, diag, sup, rhs) {
  const n = diag.length;
  const cPrime = new Float64Array(n);
  const dPrime = new Float64Array(n);
  const x = new Float64Array(n);

  cPrime[0] = sup[0] / diag[0];
  dPrime[0] = rhs[0] / diag[0];
  for (let i = 1; i < n; i++) {
    const denom = diag[i] - sub[i] * cPrime[i - 1];
    cPrime[i] = i < n - 1 ? sup[i] / denom : 0;
    dPrime[i] = (rhs[i] - sub[i] * dPrime[i - 1]) / denom;
  }
  x[n - 1] = dPrime[n - 1];
  for (let i = n - 2; i >= 0; i--) {
    x[i] = dPrime[i] - cPrime[i] * x[i + 1];
  }
  return x;
}

/** Build conservative 1D Laplacian stencil coefficients for:
 *  - slab-1d-symmetric on [-L, L] (Dirichlet at i=0 and i=N-1)
 *  - slab-1d-one-sided on [0, H] (no-flux symmetry at i=0, Dirichlet at i=N-1)
 *  - cylinder-1d-radial on [0, R] (finite-volume radial flux at r=0, Dirichlet at i=N-1)
 * Returns arrays (wL, wC, wR) such that (L c)_i = wL[i]*c[i-1] - wC[i]*c[i] + wR[i]*c[i+1],
 * plus dirichlet mask and spatial coordinates in meters. */
function build1DOperator(geometry, spanM, n) {
  const wL = new Float64Array(n);
  const wC = new Float64Array(n);
  const wR = new Float64Array(n);
  const isDirichlet = new Uint8Array(n);
  const coords = new Float64Array(n);

  if (geometry === 'slab-1d-symmetric') {
    const dx = (2 * spanM) / (n - 1);
    const invDx2 = 1 / (dx * dx);
    for (let i = 0; i < n; i++) coords[i] = -spanM + i * dx;
    isDirichlet[0] = 1;
    isDirichlet[n - 1] = 1;
    for (let i = 1; i < n - 1; i++) {
      wL[i] = invDx2;
      wC[i] = 2 * invDx2;
      wR[i] = invDx2;
    }
  } else if (geometry === 'slab-1d-one-sided') {
    const dx = spanM / (n - 1);
    const invDx2 = 1 / (dx * dx);
    for (let i = 0; i < n; i++) coords[i] = i * dx;
    // Impermeable base at z = 0 (ghost node c[-1] = c[1])
    wL[0] = 0;
    wC[0] = 2 * invDx2;
    wR[0] = 2 * invDx2;
    for (let i = 1; i < n - 1; i++) {
      wL[i] = invDx2;
      wC[i] = 2 * invDx2;
      wR[i] = invDx2;
    }
    isDirichlet[n - 1] = 1;
  } else {
    // cylinder-1d-radial: conservative finite-volume radial Laplacian on r in [0, R]
    const dr = spanM / (n - 1);
    const invDr2 = 1 / (dr * dr);
    for (let i = 0; i < n; i++) coords[i] = i * dr;
    // Center control volume [0, dr/2]: exact 4*(c1 - c0)/dr^2 for quadratics
    wL[0] = 0;
    wC[0] = 4 * invDr2;
    wR[0] = 4 * invDr2;
    for (let i = 1; i < n - 1; i++) {
      const r = coords[i];
      const rMinus = r - 0.5 * dr;
      const rPlus = r + 0.5 * dr;
      wL[i] = (rMinus / r) * invDr2;
      wR[i] = (rPlus / r) * invDr2;
      wC[i] = wL[i] + wR[i];
    }
    isDirichlet[n - 1] = 1;
  }
  return { wL, wC, wR, isDirichlet, coords };
}

function interpolateCrossingTime(times, values, threshold) {
  if (!times.length) return null;
  if (values[0] <= threshold) return times[0];
  for (let i = 1; i < times.length; i++) {
    if (values[i] <= threshold) {
      const dv = values[i - 1] - values[i];
      if (dv <= 0) return times[i];
      const frac = (values[i - 1] - threshold) / dv;
      return times[i - 1] + frac * (times[i] - times[i - 1]);
    }
  }
  return null;
}

function sampleSeries(times, values, tTarget) {
  if (tTarget <= times[0]) return values[0];
  const last = times.length - 1;
  if (tTarget >= times[last]) return values[last];
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= tTarget) lo = mid;
    else hi = mid;
  }
  const dt = times[hi] - times[lo];
  if (dt <= 0) return values[lo];
  const frac = (tTarget - times[lo]) / dt;
  return values[lo] + frac * (values[hi] - values[lo]);
}

/** Implicit 1D transient reaction-diffusion solver (Crank-Nicolson or Backward Euler
 * with Rannacher startup smoothing and exact tridiagonal Newton sub-iterations). */
export function solveTransientOxygen1D({
  geometry = 'slab-1d-symmetric',
  kinetics = 'michaelis-menten',
  halfThicknessM,
  radiusM,
  diffusivityM2PerS,
  vmaxMolPerM3S,
  kmMolPerM3 = 0,
  initialC0MolPerM3,
  boundaryCbMolPerM3,
  totalTimeSec,
  numSpatial = 41,
  numSteps = 200,
  theta = 0.5,
  clampNonNegative = true,
  sampleTimesSec = null,
} = {}) {
  if (!GEOMETRIES_1D.includes(geometry)) throw new RangeError(`Unknown 1D geometry: ${geometry}`);
  if (!KINETICS.includes(kinetics)) throw new RangeError(`Unknown kinetics: ${kinetics}`);
  const spanM = geometry === 'cylinder-1d-radial'
    ? finite(radiusM, 1e-7, 10, 'radiusM')
    : finite(halfThicknessM, 1e-7, 10, 'halfThicknessM');
  const D = finite(diffusivityM2PerS, 1e-13, 10, 'diffusivityM2PerS');
  const vmax = finite(vmaxMolPerM3S, 0, 1e3, 'vmaxMolPerM3S');
  const km = finite(kmMolPerM3, 0, 10, 'kmMolPerM3');
  const C0 = finite(initialC0MolPerM3, 0, 10, 'initialC0MolPerM3');
  const Cb = finite(boundaryCbMolPerM3, 0, 10, 'boundaryCbMolPerM3');
  const T = finite(totalTimeSec, 1e-6, 1e8, 'totalTimeSec');
  if (!Number.isInteger(numSpatial) || numSpatial < 3 || numSpatial > 1001) {
    throw new RangeError('numSpatial must be an integer in [3, 1001]');
  }
  if (!Number.isInteger(numSteps) || numSteps < 1 || numSteps > 20000) {
    throw new RangeError('numSteps must be an integer in [1, 20000]');
  }
  const thetaVal = finite(theta, 0.5, 1.0, 'theta');
  if (sampleTimesSec !== null) {
    if (!Array.isArray(sampleTimesSec)) throw new TypeError('sampleTimesSec must be an array or null');
    for (let i = 0; i < sampleTimesSec.length; i++) {
      finite(sampleTimesSec[i], 0, T, `sampleTimesSec[${i}]`);
    }
  }

  const useMM = kinetics === 'michaelis-menten' && km > 0;
  const refScale = Math.max(Cb, C0, 1e-12);
  const op = build1DOperator(geometry, spanM, numSpatial);
  const { wL, wC, wR, isDirichlet, coords } = op;

  let c = new Float64Array(numSpatial).fill(C0);
  if (isDirichlet[0]) c[0] = Cb;
  if (isDirichlet[numSpatial - 1]) c[numSpatial - 1] = Cb;

  const centerRead = arr => {
    if (geometry === 'slab-1d-symmetric') {
      if (numSpatial % 2 === 1) return arr[(numSpatial - 1) >> 1];
      const m = numSpatial >> 1;
      return 0.5 * (arr[m - 1] + arr[m]);
    }
    return arr[0];
  };

  const reactionRate = val => {
    if (vmax === 0) return 0;
    if (useMM) {
      const cp = Math.max(0, val);
      return (vmax * cp) / (km + cp);
    }
    return clampNonNegative ? (val > 0 ? vmax : 0) : vmax;
  };

  const reactionDeriv = val => {
    if (vmax === 0 || !useMM) return 0;
    const cp = Math.max(0, val);
    const denom = km + cp;
    return (vmax * km) / (denom * denom);
  };

  const applyLap = (arr, i) => {
    const left = i > 0 ? wL[i] * arr[i - 1] : 0;
    const right = i < numSpatial - 1 ? wR[i] * arr[i + 1] : 0;
    return D * (left - wC[i] * arr[i] + right);
  };

  function advanceStep(cOld, dtStep, th) {
    const invDt = 1 / dtStep;
    const sub = new Float64Array(numSpatial);
    const diag = new Float64Array(numSpatial);
    const sup = new Float64Array(numSpatial);
    const rhs = new Float64Array(numSpatial);

    // Pure linear or zero-order path
    if (!useMM) {
      const solveLinearWithActive = active => {
        for (let i = 0; i < numSpatial; i++) {
          if (isDirichlet[i]) {
            sub[i] = 0; diag[i] = 1; sup[i] = 0; rhs[i] = Cb;
          } else if (clampNonNegative && !active[i]) {
            sub[i] = 0; diag[i] = 1; sup[i] = 0; rhs[i] = 0;
          } else {
            sub[i] = -th * D * wL[i];
            diag[i] = invDt + th * D * wC[i];
            sup[i] = -th * D * wR[i];
            const oldR = clampNonNegative ? (cOld[i] > 0 ? vmax : 0) : vmax;
            rhs[i] = invDt * cOld[i] + (1 - th) * (applyLap(cOld, i) - oldR) - th * vmax;
          }
        }
        return solveTridiagonal(sub, diag, sup, rhs);
      };

      const active = new Uint8Array(numSpatial).fill(1);
      let cNew = solveLinearWithActive(active);
      if (!clampNonNegative) return cNew;
      // Active-set complementarity check only if any interior node dropped below 0
      let hasNeg = false;
      for (let i = 0; i < numSpatial; i++) if (!isDirichlet[i] && cNew[i] < 0) { hasNeg = true; break; }
      if (!hasNeg) return cNew;

      const pushTol = 1e-14 * Math.max(invDt * refScale, vmax, 1e-12);
      const seenActive = new Set([active.join('')]);
      for (let pass = 0; pass < numSpatial; pass++) {
        let changed = false;
        for (let i = 0; i < numSpatial; i++) {
          if (isDirichlet[i]) continue;
          if (active[i] && cNew[i] < 0) {
            active[i] = 0;
            changed = true;
          } else if (!active[i]) {
            // Exact discrete complementarity condition for inactive node cNew[i] = 0
            const oldR = cOld[i] > 0 ? vmax : 0;
            const discretePush = invDt * cOld[i]
              + (1 - th) * (applyLap(cOld, i) - oldR)
              + th * (applyLap(cNew, i) - vmax);
            if (discretePush > pushTol) {
              active[i] = 1;
              changed = true;
            }
          }
        }
        if (!changed) break;
        const key = active.join('');
        if (seenActive.has(key)) break;
        seenActive.add(key);
        cNew = solveLinearWithActive(active);
      }
      for (let i = 0; i < numSpatial; i++) if (!isDirichlet[i] && cNew[i] < 0) cNew[i] = 0;
      return cNew;
    }

    // Michaelis-Menten damped Newton solve on tridiagonal Jacobian
    const rhsOld = new Float64Array(numSpatial);
    let stiffNegativeRhs = false;
    for (let i = 0; i < numSpatial; i++) {
      if (isDirichlet[i]) continue;
      const val = invDt * cOld[i] + (1 - th) * (applyLap(cOld, i) - reactionRate(cOld[i]));
      rhsOld[i] = val;
      if (th < 1.0 && val < 0) stiffNegativeRhs = true;
    }
    // Positivity-preserving fallback: when Crank-Nicolson's explicit half-step would drive
    // rhsOld negative under extreme reaction/diffusion stiffness, split into two Backward-Euler
    // half-steps (strictly positive M-matrix) to eliminate CN checkerboarding and negativity.
    if (stiffNegativeRhs) {
      return advanceStep(advanceStep(cOld, 0.5 * dtStep, 1.0), 0.5 * dtStep, 1.0);
    }

    const cNew = Float64Array.from(cOld);
    if (isDirichlet[0]) cNew[0] = Cb;
    if (isDirichlet[numSpatial - 1]) cNew[numSpatial - 1] = Cb;

    const resScale = Math.max(invDt * refScale, vmax, 1e-12);
    const resTol = 1e-11 * resScale;
    const trial = new Float64Array(numSpatial);
    const evalRes = vec => {
      let maxR = 0;
      for (let i = 0; i < numSpatial; i++) {
        if (isDirichlet[i]) {
          const r = Cb - vec[i];
          if (Math.abs(r) > maxR) maxR = Math.abs(r);
          continue;
        }
        const r = invDt * vec[i] - th * (applyLap(vec, i) - reactionRate(vec[i])) - rhsOld[i];
        if (Math.abs(r) > maxR) maxR = Math.abs(r);
      }
      return maxR;
    };

    for (let iter = 0; iter < 50; iter++) {
      let maxRes = 0;
      for (let i = 0; i < numSpatial; i++) {
        if (isDirichlet[i]) {
          sub[i] = 0; diag[i] = 1; sup[i] = 0; rhs[i] = Cb - cNew[i];
          if (Math.abs(rhs[i]) > maxRes) maxRes = Math.abs(rhs[i]);
          continue;
        }
        const res = invDt * cNew[i] - th * (applyLap(cNew, i) - reactionRate(cNew[i])) - rhsOld[i];
        if (Math.abs(res) > maxRes) maxRes = Math.abs(res);
        rhs[i] = -res;
        sub[i] = -th * D * wL[i];
        diag[i] = invDt + th * (D * wC[i] + reactionDeriv(cNew[i]));
        sup[i] = -th * D * wR[i];
      }
      if (maxRes <= resTol) break;
      const delta = solveTridiagonal(sub, diag, sup, rhs);

      // Backtracking line search enforcing residual decrease and non-negativity when clamped
      let alpha = 1.0;
      let accepted = false;
      let maxDelta = 0;
      for (let ls = 0; ls < 12; ls++) {
        for (let i = 0; i < numSpatial; i++) {
          let next = cNew[i] + alpha * delta[i];
          if ((clampNonNegative || th === 1.0) && !isDirichlet[i] && next < 0) next = 0;
          trial[i] = next;
        }
        const trialRes = evalRes(trial);
        if (trialRes < maxRes || trialRes <= resTol) {
          for (let i = 0; i < numSpatial; i++) {
            const diff = Math.abs(trial[i] - cNew[i]);
            if (diff > maxDelta) maxDelta = diff;
            cNew[i] = trial[i];
          }
          accepted = true;
          break;
        }
        alpha *= 0.5;
      }
      if (!accepted) {
        for (let i = 0; i < numSpatial; i++) {
          let next = cNew[i] + 0.25 * delta[i];
          if ((clampNonNegative || th === 1.0) && !isDirichlet[i] && next < 0) next = 0;
          const diff = Math.abs(next - cNew[i]);
          if (diff > maxDelta) maxDelta = diff;
          cNew[i] = next;
        }
      }
      if (maxDelta < 1e-13 * refScale && evalRes(cNew) <= 10 * resTol) break;
    }
    return cNew;
  }

  const dt = T / numSteps;
  const timesSec = [0];
  const centerHistory = [centerRead(c)];
  const baseHistory = [c[0]];

  let maxDeltaLastStep = 0;
  for (let s = 1; s <= numSteps; s++) {
    const prev = c;
    // Rannacher startup: two Backward-Euler half-steps on steps 1-2 eliminate CN boundary ringing
    // when initial C0 differs from Cb while preserving 2nd-order temporal accuracy.
    if (thetaVal < 1.0 && s <= 2 && Math.abs(C0 - Cb) > 1e-12) {
      c = advanceStep(advanceStep(c, 0.5 * dt, 1.0), 0.5 * dt, 1.0);
    } else {
      c = advanceStep(c, dt, thetaVal);
    }
    timesSec.push(s * dt);
    centerHistory.push(centerRead(c));
    baseHistory.push(c[0]);
    if (s === numSteps) {
      for (let i = 0; i < numSpatial; i++) {
        const diff = Math.abs(c[i] - prev[i]);
        if (diff > maxDeltaLastStep) maxDeltaLastStep = diff;
      }
    }
  }

  const finalCenterMolPerM3 = centerRead(c);
  const finalCenterRatio = Cb > 0 ? finalCenterMolPerM3 / Cb : finalCenterMolPerM3 / refScale;
  const finalBaseMolPerM3 = c[0];
  const finalBaseOverInitial = C0 > 0 ? finalBaseMolPerM3 / C0 : null;
  let minConcentration = Infinity;
  for (let i = 0; i < numSpatial; i++) if (c[i] < minConcentration) minConcentration = c[i];

  const timeToHypoxic10Sec = interpolateCrossingTime(timesSec, centerHistory, 0.1 * refScale);
  const timeToAnoxic01Sec = interpolateCrossingTime(timesSec, centerHistory, 0.01 * refScale);
  const relativeChangeLastStep = maxDeltaLastStep / refScale;

  const sampledAt = sampleTimesSec
    ? sampleTimesSec.map(tSec => {
      const centerVal = sampleSeries(timesSec, centerHistory, tSec);
      const baseVal = sampleSeries(timesSec, baseHistory, tSec);
      return {
        tSec,
        centerMolPerM3: centerVal,
        baseMolPerM3: baseVal,
        centerRatio: Cb > 0 ? centerVal / Cb : centerVal / refScale,
        baseOverInitial: C0 > 0 ? baseVal / C0 : null,
      };
    })
    : null;

  const prePerfusionWindow = computePrePerfusionWindow({
    c0MolPerM3: Math.max(C0, Cb, 1e-6),
    vmaxMolPerM3S: vmax,
    kmMolPerM3: useMM ? km : 0,
    kinetics: useMM ? 'michaelis-menten' : 'zero-order',
  });

  return {
    schema: TRANSIENT_OXYGEN_SCHEMA,
    geometry,
    kinetics: useMM ? 'michaelis-menten' : 'zero-order',
    timesSec,
    centerHistory,
    baseHistory,
    sampledAt,
    finalProfile: Array.from(c),
    spatialCoordsM: Array.from(coords),
    finalCenterMolPerM3,
    finalCenterRatio,
    finalBaseMolPerM3,
    finalBaseOverInitial,
    minConcentration,
    timeToHypoxic10Sec,
    timeToAnoxic01Sec,
    steadyLimitCheck: {
      maxDeltaLastStep,
      relativeChangeLastStep,
      nearSteady: relativeChangeLastStep < 1e-4,
    },
    prePerfusionWindow,
    notices: [...TRANSIENT_OXYGEN_NOTICES],
  };
}

/** Steady 2D axisymmetric (r, z) finite-volume solver for cylindrical hydrogel discs,
 * supporting either a fully bathed cylinder (bedDepthM = 0) or Carroll 2021's recessed
 * agarose bed geometry (1.5 mm acellular agarose beneath the disc and surrounding the lower
 * 1.5 mm recess, dish glass impermeable at z = -bedDepthM, medium Cb above and around upper half).
 * Uses exact SPD Newton + PCG so convergence reaches < 1e-10 in < 15 outer iterations. */
export function solveAxisymmetricDisc2D({
  radiusM,
  heightM,
  bedDepthM = 0,
  recessDepthM,
  extraRadiusM = bedDepthM > 0 ? 3.0e-3 : 0,
  diffusivityGelM2PerS,
  diffusivityBedM2PerS = diffusivityGelM2PerS,
  vmaxMolPerM3S,
  kmMolPerM3 = 0,
  boundaryCbMolPerM3,
  boundaryPercentO2 = 20.0,
  nr = 24,
  nz = 24,
  nzBed = 12,
  nrExt = 16,
  tol = 1e-10,
  maxIter = 400,
} = {}) {
  const R = finite(radiusM, 1e-6, 1, 'radiusM');
  const H = finite(heightM, 1e-6, 1, 'heightM');
  const bed = finite(bedDepthM, 0, 1, 'bedDepthM');
  const recess = recessDepthM === undefined
    ? (bed > 0 ? Math.min(bed, H) : 0)
    : finite(recessDepthM, 0, H, 'recessDepthM');
  const extR = finite(extraRadiusM, 0, 1, 'extraRadiusM');
  const Dgel = finite(diffusivityGelM2PerS, 1e-13, 1e-4, 'diffusivityGelM2PerS');
  const Dbed = finite(diffusivityBedM2PerS, 1e-13, 1e-4, 'diffusivityBedM2PerS');
  const vmax = finite(vmaxMolPerM3S, 0, 1e3, 'vmaxMolPerM3S');
  const km = finite(kmMolPerM3, 0, 10, 'kmMolPerM3');
  const Cb = finite(boundaryCbMolPerM3, 1e-6, 10, 'boundaryCbMolPerM3');
  const bPctO2 = finite(boundaryPercentO2, 0, 100, 'boundaryPercentO2');
  if (!Number.isInteger(nr) || nr < 4 || nr > 120) throw new RangeError('nr must be an integer in [4, 120]');
  if (!Number.isInteger(nz) || nz < 4 || nz > 120) throw new RangeError('nz must be an integer in [4, 120]');
  if (!Number.isInteger(nzBed) || nzBed < 0 || nzBed > 120) throw new RangeError('nzBed must be an integer in [0, 120]');
  if (!Number.isInteger(nrExt) || nrExt < 0 || nrExt > 120) throw new RangeError('nrExt must be an integer in [0, 120]');
  const tolVal = finite(tol, 1e-14, 1e-3, 'tol');
  if (!Number.isInteger(maxIter) || maxIter < 1 || maxIter > 5000) throw new RangeError('maxIter must be in [1, 5000]');

  const hasBed = bed > 0 && nzBed > 0;
  const hasExt = hasBed && extR > 0 && nrExt > 0;
  const nrTot = hasExt ? nr + nrExt : nr;
  const nzTot = hasBed ? nz + nzBed : nz;
  const jGelStart = hasBed ? nzBed : 0;

  // Radial edges and widths
  const rEdge = new Float64Array(nrTot + 1);
  const drGel = R / nr;
  for (let i = 0; i <= nr; i++) rEdge[i] = i * drGel;
  if (hasExt) {
    const drExt = extR / nrExt;
    for (let i = 1; i <= nrExt; i++) rEdge[nr + i] = R + i * drExt;
  }
  const rCenter = new Float64Array(nrTot);
  const rArea = new Float64Array(nrTot); // 0.5 * (r+^2 - r-^2), area per radian
  for (let i = 0; i < nrTot; i++) {
    rCenter[i] = 0.5 * (rEdge[i] + rEdge[i + 1]);
    rArea[i] = 0.5 * (rEdge[i + 1] * rEdge[i + 1] - rEdge[i] * rEdge[i]);
  }

  // Axial edges and widths
  const zEdge = new Float64Array(nzTot + 1);
  if (hasBed) {
    const dzBed = bed / nzBed;
    for (let j = 0; j <= nzBed; j++) zEdge[j] = -bed + j * dzBed;
  }
  const dzGel = H / nz;
  for (let j = 0; j <= nz; j++) zEdge[jGelStart + j] = j * dzGel;
  const zCenter = new Float64Array(nzTot);
  const dzCell = new Float64Array(nzTot);
  for (let j = 0; j < nzTot; j++) {
    zCenter[j] = 0.5 * (zEdge[j] + zEdge[j + 1]);
    dzCell[j] = zEdge[j + 1] - zEdge[j];
  }

  // Classify cells: 0 = medium (fixed Cb), 1 = tissue construct (active consumption), 2 = acellular agarose bed
  const cellKind = new Uint8Array(nrTot * nzTot);
  const cellD = new Float64Array(nrTot * nzTot);
  const cellVol = new Float64Array(nrTot * nzTot);
  const idx = (i, j) => i + nrTot * j;
  for (let j = 0; j < nzTot; j++) {
    for (let i = 0; i < nrTot; i++) {
      const id = idx(i, j);
      cellVol[id] = rArea[i] * dzCell[j];
      if (i < nr && j >= jGelStart) {
        cellKind[id] = 1;
        cellD[id] = Dgel;
      } else if (hasBed && zCenter[j] <= recess) {
        cellKind[id] = 2;
        cellD[id] = Dbed;
      } else {
        cellKind[id] = 0;
        cellD[id] = Dbed;
      }
    }
  }

  // Map active (non-medium) cells to compact unknown vector for SPD PCG
  const toUnknown = new Int32Array(nrTot * nzTot).fill(-1);
  const unknownI = [];
  const unknownJ = [];
  for (let j = 0; j < nzTot; j++) {
    for (let i = 0; i < nrTot; i++) {
      const id = idx(i, j);
      if (cellKind[id] !== 0) {
        toUnknown[id] = unknownI.length;
        unknownI.push(i);
        unknownJ.push(j);
      }
    }
  }
  const nU = unknownI.length;
  if (nU === 0 || nU > 33 ** 3) throw new RangeError('Axisymmetric grid exceeds PCG bounds');

  // Precompute symmetric face conductances and Dirichlet boundary RHS for each unknown
  const gLeft = new Float64Array(nU);
  const gRight = new Float64Array(nU);
  const gDown = new Float64Array(nU);
  const gUp = new Float64Array(nU);
  const nbrLeft = new Int32Array(nU).fill(-1);
  const nbrRight = new Int32Array(nU).fill(-1);
  const nbrDown = new Int32Array(nU).fill(-1);
  const nbrUp = new Int32Array(nU).fill(-1);
  const diagDiff = new Float64Array(nU);
  const rhsBc = new Float64Array(nU);
  const isTissueU = new Uint8Array(nU);
  const volU = new Float64Array(nU);

  const faceCond = (dA, dB, distA, distB, area) => area / (distA / dA + distB / dB);

  for (let u = 0; u < nU; u++) {
    const i = unknownI[u];
    const j = unknownJ[u];
    const id = idx(i, j);
    const D0 = cellD[id];
    isTissueU[u] = cellKind[id] === 1 ? 1 : 0;
    volU[u] = cellVol[id];
    const drHalf = 0.5 * (rEdge[i + 1] - rEdge[i]);
    const dzHalf = 0.5 * dzCell[j];

    // r- face (at i = 0, rEdge[0] = 0 -> symmetry zero flux)
    if (i > 0) {
      const nId = idx(i - 1, j);
      const area = rEdge[i] * dzCell[j];
      const nHalf = 0.5 * (rEdge[i] - rEdge[i - 1]);
      const g = faceCond(D0, cellD[nId], drHalf, nHalf, area);
      diagDiff[u] += g;
      if (cellKind[nId] === 0) rhsBc[u] += g * Cb;
      else { gLeft[u] = g; nbrLeft[u] = toUnknown[nId]; }
    }

    // r+ face
    {
      const area = rEdge[i + 1] * dzCell[j];
      if (i < nrTot - 1) {
        const nId = idx(i + 1, j);
        if (cellKind[nId] === 0) {
          const g = (D0 * area) / drHalf;
          diagDiff[u] += g;
          rhsBc[u] += g * Cb;
        } else {
          const nHalf = 0.5 * (rEdge[i + 2] - rEdge[i + 1]);
          const g = faceCond(D0, cellD[nId], drHalf, nHalf, area);
          diagDiff[u] += g;
          gRight[u] = g;
          nbrRight[u] = toUnknown[nId];
        }
      } else {
        // Outer radial boundary (either construct rim if !hasExt or far-field acellular agarose): Dirichlet Cb
        const g = (D0 * area) / drHalf;
        diagDiff[u] += g;
        rhsBc[u] += g * Cb;
      }
    }

    // z- face
    if (j > 0) {
      const nId = idx(i, j - 1);
      const area = rArea[i];
      const nHalf = 0.5 * dzCell[j - 1];
      const g = faceCond(D0, cellD[nId], dzHalf, nHalf, area);
      diagDiff[u] += g;
      if (cellKind[nId] === 0) rhsBc[u] += g * Cb;
      else { gDown[u] = g; nbrDown[u] = toUnknown[nId]; }
    } else if (!hasBed) {
      // Bottom bathed at Cb when no agarose bed is underneath
      const g = (D0 * rArea[i]) / dzHalf;
      diagDiff[u] += g;
      rhsBc[u] += g * Cb;
    } // else impermeable glass dish bottom at z = -bed (zero flux)

    // z+ face
    if (j < nzTot - 1) {
      const nId = idx(i, j + 1);
      const area = rArea[i];
      if (cellKind[nId] === 0) {
        const g = (D0 * area) / dzHalf;
        diagDiff[u] += g;
        rhsBc[u] += g * Cb;
      } else {
        const nHalf = 0.5 * dzCell[j + 1];
        const g = faceCond(D0, cellD[nId], dzHalf, nHalf, area);
        diagDiff[u] += g;
        gUp[u] = g;
        nbrUp[u] = toUnknown[nId];
      }
    } else {
      // Top surface bathed at Cb
      const g = (D0 * rArea[i]) / dzHalf;
      diagDiff[u] += g;
      rhsBc[u] += g * Cb;
    }
  }

  // Uniform SPD scaling by max diagonal conductance keeps ||A||_inf = O(1) across stretched
  // cylindrical/bed grids so inner PCG never hits float64 true-residual walls.
  let scaleRef = 1e-30;
  for (let u = 0; u < nU; u++) if (diagDiff[u] > scaleRef) scaleRef = diagDiff[u];
  const invScale = 1 / scaleRef;

  const c = new Float64Array(nU).fill(Cb);
  const effectiveKm = km > 0 ? km : 1e-9; // tiny regularization only if zero-order hits anoxia
  const useExactLinear = vmax === 0;

  let converged = false;
  let iterations = 0;
  let maxResidual = Infinity;

  const residual = new Float64Array(nU);
  const jacDiag = new Float64Array(nU);
  const negRes = new Float64Array(nU);

  // Evaluates SPD-scaled residual vector `out` and returns both its infinity norm (for PCG RHS
  // normalization) and the per-cell Jacobi-normalized concentration residual (mol/m^3).
  const evalResidual = (vec, out) => {
    let maxScaled = 0;
    let maxConc = 0;
    for (let u = 0; u < nU; u++) {
      let flux = diagDiff[u] * vec[u] - rhsBc[u];
      if (nbrLeft[u] >= 0) flux -= gLeft[u] * vec[nbrLeft[u]];
      if (nbrRight[u] >= 0) flux -= gRight[u] * vec[nbrRight[u]];
      if (nbrDown[u] >= 0) flux -= gDown[u] * vec[nbrDown[u]];
      if (nbrUp[u] >= 0) flux -= gUp[u] * vec[nbrUp[u]];
      let sink = 0;
      if (isTissueU[u] && vmax > 0) {
        const cp = Math.max(0, vec[u]);
        sink = volU[u] * (km > 0 ? (vmax * cp) / (km + cp) : (vmax * cp) / (effectiveKm + cp));
      }
      const rawR = flux + sink;
      const rScaled = rawR * invScale;
      out[u] = rScaled;
      if (Math.abs(rScaled) > maxScaled) maxScaled = Math.abs(rScaled);
      const rConc = Math.abs(rawR) / diagDiff[u];
      if (rConc > maxConc) maxConc = rConc;
    }
    return { maxScaled, maxConc };
  };

  for (let iter = 1; iter <= maxIter; iter++) {
    iterations = iter;
    const ev = evalResidual(c, residual);
    maxResidual = ev.maxConc;
    if (maxResidual <= tolVal * Cb || ev.maxScaled === 0) {
      converged = true;
      break;
    }

    // Normalize Newton RHS to unit infinity norm so solvePCG (which scales tolerance by
    // max(1, ||rhs||)) remains fully accurate even for tiny Cb or tight tolerances < 1e-12.
    const rhsNorm = ev.maxScaled;
    const invRhsNorm = 1 / rhsNorm;
    for (let u = 0; u < nU; u++) {
      let dR = 0;
      if (isTissueU[u] && vmax > 0) {
        const cp = Math.max(0, c[u]);
        const kEff = km > 0 ? km : effectiveKm;
        dR = (volU[u] * vmax * kEff) / ((kEff + cp) * (kEff + cp));
      }
      jacDiag[u] = (diagDiff[u] + dR) * invScale;
      negRes[u] = -residual[u] * invRhsNorm;
    }

    const solved = solvePCG({
      diagonal: jacDiag,
      rhs: negRes,
      tolerance: 1e-10,
      maxIterations: 2000,
      apply(x, out) {
        for (let u = 0; u < nU; u++) {
          let v = jacDiag[u] * x[u];
          if (nbrLeft[u] >= 0) v -= gLeft[u] * invScale * x[nbrLeft[u]];
          if (nbrRight[u] >= 0) v -= gRight[u] * invScale * x[nbrRight[u]];
          if (nbrDown[u] >= 0) v -= gDown[u] * invScale * x[nbrDown[u]];
          if (nbrUp[u] >= 0) v -= gUp[u] * invScale * x[nbrUp[u]];
          out[u] = v;
        }
      },
    });
    if (!solved.converged) break;

    // Rescale Newton step back from normalized RHS and run damped backtracking keeping c >= 0
    const delta = solved.values;
    for (let u = 0; u < nU; u++) delta[u] *= rhsNorm;
    let alpha = 1.0;
    const trial = new Float64Array(nU);
    let accepted = false;
    for (let ls = 0; ls < 12; ls++) {
      for (let u = 0; u < nU; u++) trial[u] = Math.max(0, c[u] + alpha * delta[u]);
      const trialEv = evalResidual(trial, residual);
      if (trialEv.maxConc < maxResidual || trialEv.maxConc <= tolVal * Cb) {
        c.set(trial);
        maxResidual = trialEv.maxConc;
        accepted = true;
        break;
      }
      alpha *= 0.5;
    }
    if (!accepted) {
      for (let u = 0; u < nU; u++) c[u] = Math.max(0, c[u] + 0.25 * delta[u]);
      maxResidual = evalResidual(c, residual).maxConc;
    }
    if (useExactLinear || maxResidual <= tolVal * Cb) {
      converged = maxResidual <= tolVal * Cb;
      break;
    }
  }

  // Evaluate center of construct (r = 0, z = H/2) by linear interpolation across the axial midline
  const jMid = jGelStart + (nz >> 1);
  let centerMolPerM3;
  if (nz % 2 === 0) {
    centerMolPerM3 = 0.5 * (c[toUnknown[idx(0, jMid - 1)]] + c[toUnknown[idx(0, jMid)]]);
  } else {
    centerMolPerM3 = c[toUnknown[idx(0, jMid)]];
  }
  const centerRatio = centerMolPerM3 / Cb;
  const centerPercentO2 = centerRatio * bPctO2;

  return {
    schema: TRANSIENT_OXYGEN_SCHEMA,
    centerMolPerM3,
    centerPercentO2,
    centerRatio,
    converged,
    iterations,
    maxResidual,
    grid: { nr, nz, nzBed: hasBed ? nzBed : 0, nrExt: hasExt ? nrExt : 0 },
  };
}

/** Implicit 3D transient dimensionless box solver matching src/oxygen3d.js stencil exactly.
 * At large totalTimeDimless, the final field converges to solveOxygen3D within <= 1e-6. */
export function solveTransientOxygenBox3D({
  demand,
  resolution = 9,
  boundaryMode = 'all-faces',
  totalTimeDimless = 2.5,
  numSteps = 120,
  theta = 1.0,
} = {}) {
  const settings = validateOxygen3DSettings({
    model: 'steady-3d-box-constant-consumption',
    demand,
    resolution,
    boundaryMode,
  });
  const T = finite(totalTimeDimless, 1e-5, 1e4, 'totalTimeDimless');
  if (!Number.isInteger(numSteps) || numSteps < 1 || numSteps > 5000) {
    throw new RangeError('numSteps must be an integer in [1, 5000]');
  }
  const th = finite(theta, 0.5, 1.0, 'theta');

  const op = buildBoxOperator(settings);
  const size = op.n ** 3;
  const dt = T / numSteps;
  const invDt = 1 / dt;
  const twoWeight = 2 / (op.h * op.h);

  // Constant RHS term: b_bc - demand, where b_bc[i] = boundaryCount[i] * (2/h^2)
  const steadyRhs = new Float64Array(size);
  for (let i = 0; i < size; i++) steadyRhs[i] = op.boundaryCount[i] * twoWeight - settings.demand;

  // Step operator M = (1/dt) I + theta * A (strictly SPD)
  const stepDiag = new Float64Array(size);
  for (let i = 0; i < size; i++) stepDiag[i] = invDt + th * op.diagonal[i];

  const c = new Float64Array(size).fill(1);
  const ac = new Float64Array(size);
  const incRhs = new Float64Array(size);
  const tmp = new Float64Array(size);

  const centerIdx = (size - 1) >> 1;
  const timesDimless = [0];
  const centerHistory = [1];

  const applyStepM = (x, out) => {
    op.apply(x, tmp);
    for (let i = 0; i < size; i++) out[i] = invDt * x[i] + th * tmp[i];
  };

  let allConverged = true;
  let totalPcgIterations = 0;
  let maxDeltaLastStep = 0;

  for (let step = 1; step <= numSteps; step++) {
    // Increment form: M * dc = steadyRhs - A * c
    op.apply(c, ac);
    for (let i = 0; i < size; i++) incRhs[i] = steadyRhs[i] - ac[i];

    const solved = solvePCG({
      apply: applyStepM,
      diagonal: stepDiag,
      rhs: incRhs,
      tolerance: 1e-12,
      maxIterations: 2000,
    });
    allConverged &&= solved.converged;
    totalPcgIterations += solved.iterations;
    let stepMaxDelta = 0;
    for (let i = 0; i < size; i++) {
      const dc = solved.values[i];
      c[i] += dc;
      if (Math.abs(dc) > stepMaxDelta) stepMaxDelta = Math.abs(dc);
    }
    if (step === numSteps) maxDeltaLastStep = stepMaxDelta;
    timesDimless.push(step * dt);
    centerHistory.push(c[centerIdx]);
  }

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < size; i++) {
    if (c[i] < min) min = c[i];
    if (c[i] > max) max = c[i];
  }

  return {
    schema: TRANSIENT_OXYGEN_SCHEMA,
    settings,
    theta: th,
    totalTimeDimless: T,
    numSteps,
    timesDimless,
    centerHistory,
    values: c,
    center: c[centerIdx],
    min,
    max,
    converged: allConverged,
    totalPcgIterations,
    maxDeltaLastStep,
    units: 'dimensionless',
  };
}
