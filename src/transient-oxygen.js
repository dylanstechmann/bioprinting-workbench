// Time-dependent (transient) 0D and 1D oxygen transport solvers for slabs and radial
// cylinders. Pure browser ESM (zero Node APIs, zero imports of 3D or PCG modules).
// Teaching and pre-registered benchmark physics only; not wet-lab or clinical validation.
import { finite } from './validation.js';

export const TRANSIENT_OXYGEN_SCHEMA = 'bioprinting-workbench/transient-oxygen/1';

const GEOMETRIES_1D = Object.freeze(['slab-1d-symmetric', 'slab-1d-one-sided', 'cylinder-1d-radial']);
const KINETICS = Object.freeze(['zero-order', 'michaelis-menten']);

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

function solveTridiagonalInPlace(sub, diag, sup, rhs, cPrime, dPrime, out) {
  const n = diag.length;
  cPrime[0] = sup[0] / diag[0];
  dPrime[0] = rhs[0] / diag[0];
  for (let i = 1; i < n; i++) {
    const denom = diag[i] - sub[i] * cPrime[i - 1];
    cPrime[i] = i < n - 1 ? sup[i] / denom : 0;
    dPrime[i] = (rhs[i] - sub[i] * dPrime[i - 1]) / denom;
  }
  out[n - 1] = dPrime[n - 1];
  for (let i = n - 2; i >= 0; i--) {
    out[i] = dPrime[i] - cPrime[i] * out[i + 1];
  }
  return out;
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

/**
 * Implicit 1D transient reaction-diffusion solver (Crank-Nicolson or Backward Euler
 * with Rannacher startup smoothing, positivity-preserving Backward-Euler fallback under
 * high reaction/diffusion stiffness, and exact tridiagonal Newton/active-set solves).
 *
 * Geometry span conventions:
 * - `slab-1d-symmetric`: `halfThicknessM` is the half-width `L` on `[-L, L]` with
 *   Dirichlet `Cb` at both faces `x = -L` and `x = +L`.
 * - `slab-1d-one-sided`: `halfThicknessM` is the full slab thickness `H` on `[0, H]`
 *   with impermeable base (`dc/dz = 0`) at `z = 0` and Dirichlet `Cb` at `z = H`.
 * - `cylinder-1d-radial`: `radiusM` is the outer cylinder radius `R` on `[0, R]` with
 *   radial symmetry at `r = 0` and Dirichlet `Cb` at `r = R` (`halfThicknessM` ignored).
 *
 * Kinetics convention:
 * - When `kinetics === 'michaelis-menten'` and `kmMolPerM3 === 0`, the solver falls back
 *   cleanly to `'zero-order'` kinetics (reported in the returned `kinetics` field).
 */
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

  // Pre-allocate reusable scratch buffers once per call (zero per-step allocations).
  let c = new Float64Array(numSpatial).fill(C0);
  if (isDirichlet[0]) c[0] = Cb;
  if (isDirichlet[numSpatial - 1]) c[numSpatial - 1] = Cb;
  let cNext = new Float64Array(numSpatial);
  const cHalf = new Float64Array(numSpatial);
  const sub = new Float64Array(numSpatial);
  const diag = new Float64Array(numSpatial);
  const sup = new Float64Array(numSpatial);
  const rhs = new Float64Array(numSpatial);
  const cPrime = new Float64Array(numSpatial);
  const dPrime = new Float64Array(numSpatial);
  const deltaBuf = new Float64Array(numSpatial);
  const rhsOld = new Float64Array(numSpatial);
  const trial = new Float64Array(numSpatial);
  const active = new Uint8Array(numSpatial);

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

  let maxNewtonResidual = 0;
  let unconvergedSteps = 0;
  let stiffFallbackSteps = 0;

  // Returns true if the step (and any nested half-steps) converged cleanly.
  function advanceStep(cOld, dtStep, th, outBuf) {
    const invDt = 1 / dtStep;

    // Pure linear or zero-order path
    if (!useMM) {
      // Positivity-preserving fallback: when Crank-Nicolson's explicit half-step would drive
      // the RHS negative or deplete cOld within a single explicit half-step, split into two
      // Backward-Euler half-steps (strictly positive M-matrix) to eliminate CN ringing/overshoot.
      if (th < 1.0 && clampNonNegative) {
        let stiffNegativeRhs = false;
        for (let i = 0; i < numSpatial; i++) {
          if (isDirichlet[i]) continue;
          const oldR = cOld[i] > 0 ? vmax : 0;
          const explicitRhs = invDt * cOld[i] + (1 - th) * (applyLap(cOld, i) - oldR);
          if (explicitRhs < 0 || (vmax > 0 && cOld[i] > 0 && dtStep * (1 - th) * vmax >= cOld[i])) {
            stiffNegativeRhs = true;
            break;
          }
        }
        if (stiffNegativeRhs) {
          stiffFallbackSteps++;
          const ok1 = advanceStep(cOld, 0.5 * dtStep, 1.0, cHalf);
          const ok2 = advanceStep(cHalf, 0.5 * dtStep, 1.0, outBuf);
          return ok1 && ok2;
        }
      }

      const solveLinearWithActive = () => {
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
        solveTridiagonalInPlace(sub, diag, sup, rhs, cPrime, dPrime, outBuf);
      };

      // Warm-start active set from the previous time level to avoid redundant solves in anoxic zones
      let anyInactive = false;
      for (let i = 0; i < numSpatial; i++) {
        if (!clampNonNegative || isDirichlet[i] || cOld[i] > 0) {
          active[i] = 1;
        } else {
          active[i] = 0;
          anyInactive = true;
        }
      }
      solveLinearWithActive();
      if (!clampNonNegative) return true;

      // Active-set complementarity check when any node dropped below 0 or started inactive
      let needsCompCheck = anyInactive;
      if (!needsCompCheck) {
        for (let i = 0; i < numSpatial; i++) {
          if (!isDirichlet[i] && outBuf[i] < 0) { needsCompCheck = true; break; }
        }
      }
      if (!needsCompCheck) return true;

      const pushTol = 1e-14 * Math.max(invDt * refScale, vmax, 1e-12);
      let seenActive = null;
      let activeConverged = false;
      for (let pass = 0; pass < numSpatial; pass++) {
        let changed = false;
        for (let i = 0; i < numSpatial; i++) {
          if (isDirichlet[i]) continue;
          if (active[i] && outBuf[i] < 0) {
            active[i] = 0;
            changed = true;
          } else if (!active[i]) {
            // Exact discrete complementarity condition for inactive node outBuf[i] = 0
            const oldR = cOld[i] > 0 ? vmax : 0;
            const discretePush = invDt * cOld[i]
              + (1 - th) * (applyLap(cOld, i) - oldR)
              + th * (applyLap(outBuf, i) - vmax);
            if (discretePush > pushTol) {
              active[i] = 1;
              changed = true;
            }
          }
        }
        if (!changed) {
          activeConverged = true;
          break;
        }
        if (pass >= 1) {
          if (!seenActive) seenActive = new Set();
          const key = active.join('');
          if (seenActive.has(key)) break;
          seenActive.add(key);
        }
        solveLinearWithActive();
      }
      for (let i = 0; i < numSpatial; i++) {
        if (!isDirichlet[i] && outBuf[i] < 0) outBuf[i] = 0;
      }
      return activeConverged;
    }

    // Michaelis-Menten damped Newton solve on tridiagonal Jacobian
    let stiffNegativeRhs = false;
    for (let i = 0; i < numSpatial; i++) {
      if (isDirichlet[i]) continue;
      const oldR = reactionRate(cOld[i]);
      const val = invDt * cOld[i] + (1 - th) * (applyLap(cOld, i) - oldR);
      rhsOld[i] = val;
      if (th < 1.0 && (val < 0 || (clampNonNegative && cOld[i] > 0 && dtStep * (1 - th) * oldR >= cOld[i]))) {
        stiffNegativeRhs = true;
      }
    }
    // Positivity-preserving fallback: when Crank-Nicolson's explicit half-step would drive
    // rhsOld negative under extreme reaction/diffusion stiffness, split into two Backward-Euler
    // half-steps (strictly positive M-matrix) to eliminate CN checkerboarding and negativity.
    if (stiffNegativeRhs) {
      stiffFallbackSteps++;
      const ok1 = advanceStep(cOld, 0.5 * dtStep, 1.0, cHalf);
      const ok2 = advanceStep(cHalf, 0.5 * dtStep, 1.0, outBuf);
      return ok1 && ok2;
    }

    const resScale = Math.max(invDt * refScale, vmax, 1e-12);
    const resTol = 1e-11 * resScale;
    const evalRes = vec => {
      let maxR = 0;
      for (let i = 0; i < numSpatial; i++) {
        if (isDirichlet[i]) {
          const r = Math.abs(Cb - vec[i]);
          if (r > maxR) maxR = r;
          continue;
        }
        const r = Math.abs(invDt * vec[i] - th * (applyLap(vec, i) - reactionRate(vec[i])) - rhsOld[i]);
        if (r > maxR) maxR = r;
      }
      return maxR;
    };

    const runMmNewton = (fromZeroSubsolution) => {
      if (fromZeroSubsolution) {
        for (let i = 0; i < numSpatial; i++) outBuf[i] = isDirichlet[i] ? Cb : 0;
      } else {
        outBuf.set(cOld);
        if (isDirichlet[0]) outBuf[0] = Cb;
        if (isDirichlet[numSpatial - 1]) outBuf[numSpatial - 1] = Cb;
      }
      let convergedHere = false;
      let resHere = Infinity;
      const maxIter = fromZeroSubsolution ? 80 : 50;
      for (let iter = 0; iter < maxIter; iter++) {
        let maxRes = 0;
        for (let i = 0; i < numSpatial; i++) {
          if (isDirichlet[i]) {
            sub[i] = 0; diag[i] = 1; sup[i] = 0; rhs[i] = Cb - outBuf[i];
            if (Math.abs(rhs[i]) > maxRes) maxRes = Math.abs(rhs[i]);
            continue;
          }
          const res = invDt * outBuf[i] - th * (applyLap(outBuf, i) - reactionRate(outBuf[i])) - rhsOld[i];
          if (Math.abs(res) > maxRes) maxRes = Math.abs(res);
          rhs[i] = -res;
          sub[i] = -th * D * wL[i];
          diag[i] = invDt + th * (D * wC[i] + reactionDeriv(outBuf[i]));
          sup[i] = -th * D * wR[i];
        }
        if (maxRes <= resTol) {
          resHere = maxRes;
          convergedHere = true;
          break;
        }
        solveTridiagonalInPlace(sub, diag, sup, rhs, cPrime, dPrime, deltaBuf);

        let maxDelta = 0;
        let acceptedRes = maxRes;
        if (fromZeroSubsolution) {
          // Because R(c) = Vmax*c/(Km+c) is strictly concave on c >= 0 and the Jacobian is an M-matrix,
          // undamped Newton from the c = 0 interior subsolution increases monotonically without overshoot.
          for (let i = 0; i < numSpatial; i++) {
            let next = outBuf[i] + deltaBuf[i];
            if (!isDirichlet[i] && next < 0) next = 0;
            const diff = Math.abs(next - outBuf[i]);
            if (diff > maxDelta) maxDelta = diff;
            outBuf[i] = next;
          }
          acceptedRes = evalRes(outBuf);
        } else {
          // Backtracking line search enforcing residual decrease and non-negativity when clamped
          let alpha = 1.0;
          let accepted = false;
          for (let ls = 0; ls < 12; ls++) {
            for (let i = 0; i < numSpatial; i++) {
              let next = outBuf[i] + alpha * deltaBuf[i];
              if ((clampNonNegative || th === 1.0) && !isDirichlet[i] && next < 0) next = 0;
              trial[i] = next;
            }
            const trialRes = evalRes(trial);
            if (trialRes < maxRes || trialRes <= resTol) {
              for (let i = 0; i < numSpatial; i++) {
                const diff = Math.abs(trial[i] - outBuf[i]);
                if (diff > maxDelta) maxDelta = diff;
                outBuf[i] = trial[i];
              }
              acceptedRes = trialRes;
              accepted = true;
              break;
            }
            alpha *= 0.5;
          }
          if (!accepted) {
            for (let i = 0; i < numSpatial; i++) {
              let next = outBuf[i] + 0.25 * deltaBuf[i];
              if ((clampNonNegative || th === 1.0) && !isDirichlet[i] && next < 0) next = 0;
              const diff = Math.abs(next - outBuf[i]);
              if (diff > maxDelta) maxDelta = diff;
              outBuf[i] = next;
            }
            acceptedRes = evalRes(outBuf);
          }
        }
        resHere = acceptedRes;
        if (acceptedRes <= resTol || (maxDelta < 1e-13 * refScale && acceptedRes <= 10 * resTol)) {
          convergedHere = true;
          break;
        }
      }
      if (!convergedHere) {
        resHere = evalRes(outBuf);
        if (resHere <= 10 * resTol) convergedHere = true;
      }
      return { convergedHere, resHere };
    };

    let { convergedHere: stepConverged, resHere: finalRes } = runMmNewton(false);
    if (!stepConverged) {
      let rhsNonNegative = true;
      for (let i = 0; i < numSpatial; i++) {
        if (!isDirichlet[i] && rhsOld[i] < 0) { rhsNonNegative = false; break; }
      }
      if (rhsNonNegative) {
        const fallback = runMmNewton(true);
        stepConverged = fallback.convergedHere;
        finalRes = fallback.resHere;
      }
    }
    const normRes = finalRes / resScale;
    if (normRes > maxNewtonResidual) maxNewtonResidual = normRes;
    return stepConverged;
  }

  const dt = T / numSteps;
  const timesSec = [0];
  const centerHistory = [centerRead(c)];

  let maxDeltaLastStep = 0;
  const useRannacherStartup = thetaVal < 1.0 && (Math.abs(C0 - Cb) > 1e-12 || vmax > 0);
  for (let s = 1; s <= numSteps; s++) {
    let stepOk;
    // Rannacher startup: two Backward-Euler half-steps on steps 1-2 eliminate CN boundary/reaction
    // startup ringing while preserving 2nd-order temporal accuracy.
    if (useRannacherStartup && s <= 2) {
      const ok1 = advanceStep(c, 0.5 * dt, 1.0, cHalf);
      const ok2 = advanceStep(cHalf, 0.5 * dt, 1.0, cNext);
      stepOk = ok1 && ok2;
    } else {
      stepOk = advanceStep(c, dt, thetaVal, cNext);
    }
    if (!stepOk) unconvergedSteps++;
    if (s === numSteps) {
      for (let i = 0; i < numSpatial; i++) {
        const diff = Math.abs(cNext[i] - c[i]);
        if (diff > maxDeltaLastStep) maxDeltaLastStep = diff;
      }
    }
    const swap = c;
    c = cNext;
    cNext = swap;
    timesSec.push(s * dt);
    centerHistory.push(centerRead(c));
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
      const baseVal = geometry === 'slab-1d-symmetric' ? Cb : centerVal;
      return {
        tSec,
        centerMolPerM3: centerVal,
        baseMolPerM3: baseVal,
        centerRatio: Cb > 0 ? centerVal / Cb : centerVal / refScale,
        baseOverInitial: C0 > 0 ? baseVal / C0 : null,
      };
    })
    : null;

  return {
    schema: TRANSIENT_OXYGEN_SCHEMA,
    geometry,
    kinetics: useMM ? 'michaelis-menten' : 'zero-order',
    timesSec,
    centerHistory,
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
    converged: unconvergedSteps === 0,
    maxNewtonResidual,
    unconvergedSteps,
    stiffFallbackSteps,
    steadyLimitCheck: {
      maxDeltaLastStep,
      relativeChangeLastStep,
      nearSteady: relativeChangeLastStep < 1e-4,
    },
  };
}
