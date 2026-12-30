// Pure-JS independent small-grid (16^3) 2nd-order Van Albada TVD-Upwind advective
// perfusion + Michaelis-Menten O2 solver for scripts/check-gpu-studies.mjs & verify:release.
// Zero Python/NumPy/external dependencies so it runs directly inside node:24-bookworm CI!
// Verifies: (1) independent boundary-flux conservation (<=0.1%), (2) flow sensitivity,
// and (3) exact GPU<->JS parity (<=1e-6) against the Colab GPU solver on identical 16^3 inputs.

const HALF_WIDTH_M = 2.0e-3; // 4.0 mm cube (SWIFT 2019 PMC6731072)
export const SMALL_PERFUSED_SPEC = Object.freeze({
  grid: 16,
  geometry: 'sacrificial-3x3',
  profileId: 'bmsc-agarose-40m',
  diffusivityM2PerS: 2.77e-9,
  vmaxMolPerM3S: 40.0e12 * 43.2e-18,
  inletC0MolPerM3: 0.185,
  kmMolPerM3: 6.2e-3,
  flowRatesUlPerMin: Object.freeze([0, 10, 250]),
});

export function flowUlMinToDimlessQ(qUlMin, D = SMALL_PERFUSED_SPEC.diffusivityM2PerS, L = HALF_WIDTH_M) {
  return (qUlMin * 1e-9 / 60.0) / (D * L);
}

function buildMaskAndPoiseuilleX(n, geometry, qTilde) {
  const h = 2 / n;
  const n2 = n * n;
  const n3 = n * n * n;
  const mask = new Uint8Array(n3);
  const centers = geometry === 'sacrificial-3x3'
    ? [-0.52, 0, 0.52].flatMap(cy => [-0.52, 0, 0.52].map(cz => [cy, cz, 0.085]))
    : [[0, 0, 0.14]];

  const prof = new Float64Array(n2);
  let qRaw = 0;
  for (let j = 0; j < n; j++) {
    const y = -1 + (j + 0.5) * h;
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      let val = 0;
      let inside = false;
      for (const [cy, cz, r] of centers) {
        const r2 = (y - cy) ** 2 + (z - cz) ** 2;
        if (r2 <= r * r) {
          inside = true;
          const p = 1 - r2 / (r * r);
          if (p > val) val = p;
        }
      }
      if (inside) {
        prof[j * n + k] = val;
        qRaw += val * h * h;
        for (let i = 0; i < n; i++) mask[i * n2 + j * n + k] = 1;
      }
    }
  }
  const ux = new Float64Array((n + 1) * n2);
  if (qTilde > 0 && qRaw > 0) {
    const scale = qTilde / qRaw;
    for (let i = 0; i <= n; i++) {
      const base = i * n2;
      for (let jk = 0; jk < n2; jk++) ux[base + jk] = prof[jk] * scale;
    }
  }
  return { mask, ux };
}

function computeThetasX(c, ux, n, inletC = 1.0) {
  const n2 = n * n;
  const th = new Float64Array((n - 1) * n2);
  const eps2 = 1e-5;
  for (let i = 0; i < n - 1; i++) {
    const fOff = i * n2;
    const uOff = (i + 1) * n2;
    const cLOff = i * n2;
    const cROff = (i + 1) * n2;
    const cLLOff = (i - 1) * n2;
    const cRROff = (i + 2) * n2;
    for (let jk = 0; jk < n2; jk++) {
      const u = ux[uOff + jk];
      if (u === 0) continue;
      const cL = c[cLOff + jk];
      const cR = c[cROff + jk];
      if (u >= 0) {
        const a = i === 0 ? 2 * (cL - inletC) : (cL - c[cLLOff + jk]);
        const b = cR - cL;
        const ab = a * b;
        th[fOff + jk] = ab > 0 ? ab / (a * a + b * b + eps2) : 0;
      } else {
        const cRR = i + 2 < n ? c[cRROff + jk] : cR;
        const a = cR - cRR;
        const b = cL - cR;
        const ab = a * b;
        th[fOff + jk] = ab > 0 ? ab / (a * a + b * b + eps2) : 0;
      }
    }
  }
  return th;
}

export function solveSmallPerfusedJS({
  n = SMALL_PERFUSED_SPEC.grid,
  geometry = SMALL_PERFUSED_SPEC.geometry,
  qUlPerMin = 10,
  outerBc = 'sealed',
  da = SMALL_PERFUSED_SPEC.vmaxMolPerM3S * (HALF_WIDTH_M ** 2) / (SMALL_PERFUSED_SPEC.diffusivityM2PerS * SMALL_PERFUSED_SPEC.inletC0MolPerM3),
  km = SMALL_PERFUSED_SPEC.kmMolPerM3 / SMALL_PERFUSED_SPEC.inletC0MolPerM3,
  tol = 1e-8,
  maxNewton = 100,
} = {}) {
  const h = 2 / n;
  const invH = 1 / h;
  const invH2 = 1 / (h * h);
  const n2 = n * n;
  const n3 = n * n * n;
  const qTilde = flowUlMinToDimlessQ(qUlPerMin);
  const { mask, ux } = buildMaskAndPoiseuilleX(n, geometry, qTilde);

  const dirX0 = new Uint8Array(n2);
  const dirX1 = new Uint8Array(n2);
  const dirY0 = new Uint8Array(n2);
  const dirY1 = new Uint8Array(n2);
  const dirZ0 = new Uint8Array(n2);
  const dirZ1 = new Uint8Array(n2);

  let maxUx0 = 0;
  for (let jk = 0; jk < n2; jk++) if (Math.abs(ux[jk]) > maxUx0) maxUx0 = Math.abs(ux[jk]);

  for (let j = 0; j < n; j++) {
    for (let k = 0; k < n; k++) {
      const jk = j * n + k;
      if (outerBc === 'bathed') {
        if (!(ux[jk] < -1e-12)) dirX0[jk] = 1;
        if (!(ux[n * n2 + jk] > 1e-12)) dirX1[jk] = 1;
      } else if (mask[jk] && (ux[jk] > 1e-12 || maxUx0 <= 1e-12)) {
        dirX0[jk] = 1;
      }
    }
  }
  if (outerBc === 'bathed') {
    dirY0.fill(1);
    dirY1.fill(1);
    dirZ0.fill(1);
    dirZ1.fill(1);
  }

  const bcDiag = new Float64Array(n3);
  const diagDiff = new Float64Array(n3);
  const diagBAdv = new Float64Array(n3);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) {
        const idx = i * n2 + j * n + k;
        let dd = 0;
        if (i > 0) dd += invH2;
        if (i < n - 1) dd += invH2;
        if (j > 0) dd += invH2;
        if (j < n - 1) dd += invH2;
        if (k > 0) dd += invH2;
        if (k < n - 1) dd += invH2;
        let bc = 0;
        if (i === 0 && dirX0[j * n + k]) bc += 2 * invH2;
        if (i === n - 1 && dirX1[j * n + k]) bc += 2 * invH2;
        if (j === 0 && dirY0[i * n + k]) bc += 2 * invH2;
        if (j === n - 1 && dirY1[i * n + k]) bc += 2 * invH2;
        if (k === 0 && dirZ0[i * n + j]) bc += 2 * invH2;
        if (k === n - 1 && dirZ1[i * n + j]) bc += 2 * invH2;
        bcDiag[idx] = bc;
        diagDiff[idx] = dd + bc;
      }
    }
  }
  for (let jk = 0; jk < n2; jk++) {
    const uOut = ux[n * n2 + jk];
    if (uOut > 0) diagBAdv[(n - 1) * n2 + jk] += uOut * invH;
    const uIn = ux[jk];
    if (uIn < 0) diagBAdv[jk] += -uIn * invH;
  }

  const diagUp = new Float64Array(n3);
  for (let idx = 0; idx < n3; idx++) diagUp[idx] = diagDiff[idx] + diagBAdv[idx];
  const lxUp = new Float64Array((n - 1) * n2);
  const uxUp = new Float64Array((n - 1) * n2);
  for (let i = 0; i < n - 1; i++) {
    const fOff = i * n2;
    const uOff = (i + 1) * n2;
    for (let jk = 0; jk < n2; jk++) {
      const u = ux[uOff + jk];
      const up = u > 0 ? u * invH : 0;
      const un = u < 0 ? -u * invH : 0;
      diagUp[i * n2 + jk] += up;
      diagUp[(i + 1) * n2 + jk] += un;
      lxUp[fOff + jk] = -(invH2 + up);
      uxUp[fOff + jk] = -(invH2 + un);
    }
  }

  function applyLinear(v, extraDiag, thetas, out) {
    for (let idx = 0; idx < n3; idx++) out[idx] = (diagDiff[idx] + diagBAdv[idx] + extraDiag[idx]) * v[idx];
    for (let i = 0; i < n; i++) {
      const iOff = i * n2;
      for (let j = 0; j < n; j++) {
        const ijOff = iOff + j * n;
        for (let k = 0; k < n; k++) {
          const idx = ijOff + k;
          let acc = out[idx];
          if (i > 0) acc -= invH2 * v[idx - n2];
          if (i < n - 1) acc -= invH2 * v[idx + n2];
          if (j > 0) acc -= invH2 * v[idx - n];
          if (j < n - 1) acc -= invH2 * v[idx + n];
          if (k > 0) acc -= invH2 * v[idx - 1];
          if (k < n - 1) acc -= invH2 * v[idx + 1];
          out[idx] = acc;
        }
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const fOff = i * n2;
      const uOff = (i + 1) * n2;
      const lOff = i * n2;
      const rOff = (i + 1) * n2;
      for (let jk = 0; jk < n2; jk++) {
        const u = ux[uOff + jk];
        if (u === 0) continue;
        let f;
        if (u >= 0) {
          const vL = v[lOff + jk];
          const th = thetas ? thetas[fOff + jk] : 0;
          const dup = th === 0 ? 0 : (i === 0 ? 2 * vL : vL - v[(i - 1) * n2 + jk]);
          f = u * (vL + th * dup) * invH;
        } else {
          const vR = v[rOff + jk];
          const th = thetas ? thetas[fOff + jk] : 0;
          const dup = th === 0 ? 0 : (i + 2 < n ? vR - v[(i + 2) * n2 + jk] : 0);
          f = u * (vR + th * dup) * invH;
        }
        out[lOff + jk] += f;
        out[rOff + jk] -= f;
      }
    }
  }

  function evalResidual(c, curScheme) {
    const res = new Float64Array(n3);
    const thetas = curScheme === 'tvd2' ? computeThetasX(c, ux, n, 1.0) : null;
    for (let i = 0; i < n; i++) {
      const iOff = i * n2;
      for (let j = 0; j < n; j++) {
        const ijOff = iOff + j * n;
        for (let k = 0; k < n; k++) {
          const idx = ijOff + k;
          const ci = c[idx];
          let val = bcDiag[idx] * (ci - 1);
          if (i > 0) val += (ci - c[idx - n2]) * invH2;
          if (i < n - 1) val += (ci - c[idx + n2]) * invH2;
          if (j > 0) val += (ci - c[idx - n]) * invH2;
          if (j < n - 1) val += (ci - c[idx + n]) * invH2;
          if (k > 0) val += (ci - c[idx - 1]) * invH2;
          if (k < n - 1) val += (ci - c[idx + 1]) * invH2;
          if (!mask[idx]) {
            const cp = ci > 0 ? ci : 0;
            val += da * (cp / (km + cp));
          }
          res[idx] = val;
        }
      }
    }
    let advIn = 0;
    let advOut = 0;
    const h2 = h * h;
    for (let jk = 0; jk < n2; jk++) {
      const u0 = ux[jk];
      if (u0 >= 0) {
        res[jk] -= u0 * invH;
        advIn += u0 * h2;
      } else {
        res[jk] -= u0 * c[jk] * invH;
        advOut += -u0 * c[jk] * h2;
      }
      const un = ux[n * n2 + jk];
      const idxN = (n - 1) * n2 + jk;
      if (un >= 0) {
        res[idxN] += un * c[idxN] * invH;
        advOut += un * c[idxN] * h2;
      } else {
        res[idxN] += un * invH;
        advIn += -un * h2;
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const fOff = i * n2;
      const uOff = (i + 1) * n2;
      const lOff = i * n2;
      const rOff = (i + 1) * n2;
      for (let jk = 0; jk < n2; jk++) {
        const u = ux[uOff + jk];
        if (u === 0) continue;
        let f;
        if (u >= 0) {
          const cL = c[lOff + jk];
          const th = thetas ? thetas[fOff + jk] : 0;
          const dup = th === 0 ? 0 : (i === 0 ? 2 * (cL - 1) : cL - c[(i - 1) * n2 + jk]);
          f = u * (cL + th * dup) * invH;
        } else {
          const cR = c[rOff + jk];
          const th = thetas ? thetas[fOff + jk] : 0;
          const dup = th === 0 ? 0 : (i + 2 < n ? cR - c[(i + 2) * n2 + jk] : 0);
          f = u * (cR + th * dup) * invH;
        }
        res[lOff + jk] += f;
        res[rOff + jk] -= f;
      }
    }
    return { res, thetas, advIn, advOut };
  }

  function dot(a, b) { let s = 0; for (let i = 0; i < n3; i++) s += a[i] * b[i]; return s; }
  function norm2(a) { return Math.sqrt(dot(a, a)); }
  function maxAbs(a) { let m = 0; for (let i = 0; i < n3; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } return m; }

  const invB = new Float64Array(n3);
  const cPrime = new Float64Array((n - 1) * n2);
  function factorThomasX(extraDiag) {
    for (let jk = 0; jk < n2; jk++) {
      const b0 = diagUp[jk] + extraDiag[jk];
      invB[jk] = 1 / b0;
      cPrime[jk] = uxUp[jk] * invB[jk];
    }
    for (let i = 1; i < n - 1; i++) {
      const iOff = i * n2;
      const pOff = (i - 1) * n2;
      for (let jk = 0; jk < n2; jk++) {
        const denom = (diagUp[iOff + jk] + extraDiag[iOff + jk]) - lxUp[pOff + jk] * cPrime[pOff + jk];
        invB[iOff + jk] = 1 / denom;
        cPrime[iOff + jk] = uxUp[iOff + jk] * invB[iOff + jk];
      }
    }
    const last = (n - 1) * n2;
    const prev = (n - 2) * n2;
    for (let jk = 0; jk < n2; jk++) {
      invB[last + jk] = 1 / ((diagUp[last + jk] + extraDiag[last + jk]) - lxUp[prev + jk] * cPrime[prev + jk]);
    }
  }
  function applyThomasX(rhs, out) {
    for (let jk = 0; jk < n2; jk++) out[jk] = rhs[jk] * invB[jk];
    for (let i = 1; i < n; i++) {
      const iOff = i * n2;
      const pOff = (i - 1) * n2;
      for (let jk = 0; jk < n2; jk++) out[iOff + jk] = (rhs[iOff + jk] - lxUp[pOff + jk] * out[pOff + jk]) * invB[iOff + jk];
    }
    for (let i = n - 2; i >= 0; i--) {
      const iOff = i * n2;
      const nOff = (i + 1) * n2;
      for (let jk = 0; jk < n2; jk++) out[iOff + jk] -= cPrime[iOff + jk] * out[nOff + jk];
    }
  }

  function solveBicg(extraDiag, b, thetas, bTol = 1e-8, maxIt = 180) {
    const x = new Float64Array(n3);
    const r = Float64Array.from(b);
    const rHat = Float64Array.from(b);
    const bn = norm2(b);
    if (bn < 1e-30) return x;
    factorThomasX(extraDiag);
    const p = new Float64Array(n3);
    const v = new Float64Array(n3);
    const y = new Float64Array(n3);
    const s = new Float64Array(n3);
    const z = new Float64Array(n3);
    const t = new Float64Array(n3);
    let rho = 1, alpha = 1, omega = 1;
    for (let it = 1; it <= maxIt; it++) {
      const rhoNew = dot(rHat, r);
      if (Math.abs(rhoNew) < 1e-30) break;
      const beta = (rhoNew / rho) * (alpha / omega);
      for (let i = 0; i < n3; i++) p[i] = r[i] + beta * (p[i] - omega * v[i]);
      applyThomasX(p, y);
      applyLinear(y, extraDiag, thetas, v);
      const denom = dot(rHat, v);
      if (Math.abs(denom) < 1e-30) break;
      alpha = rhoNew / denom;
      for (let i = 0; i < n3; i++) s[i] = r[i] - alpha * v[i];
      if ((it % 5 === 0 || it <= 4) && norm2(s) <= bTol * bn) {
        for (let i = 0; i < n3; i++) x[i] += alpha * y[i];
        break;
      }
      applyThomasX(s, z);
      applyLinear(z, extraDiag, thetas, t);
      const tt = dot(t, t);
      if (tt < 1e-30) {
        for (let i = 0; i < n3; i++) x[i] += alpha * y[i];
        break;
      }
      omega = dot(t, s) / tt;
      for (let i = 0; i < n3; i++) {
        x[i] += alpha * y[i] + omega * z[i];
        r[i] = s[i] - omega * t[i];
      }
      rho = rhoNew;
      if ((it % 5 === 0 || it <= 4) && norm2(r) <= bTol * bn) break;
    }
    return x;
  }

  let c = new Float64Array(n3).fill(1.0);
  const extraDiag = new Float64Array(n3);
  const negF = new Float64Array(n3);
  const cTry = new Float64Array(n3);
  let resInf = 1.0;
  let lastAdvIn = 0;
  let lastAdvOut = 0;
  const stages = [['upwind', 20, 1e-5], ['tvd2', Math.max(1, Math.round(maxNewton)), tol]];
  for (const [stScheme, maxN, stTol] of stages) {
    let rInit = null;
    for (let it = 0; it < maxN; it++) {
      const ev = evalResidual(c, stScheme);
      resInf = maxAbs(ev.res);
      lastAdvIn = ev.advIn;
      lastAdvOut = ev.advOut;
      if (rInit === null) rInit = Math.max(resInf, 1e-12);
      if (resInf < stTol) break;
      for (let i = 0; i < n3; i++) {
        const cp = c[i] > 0 ? c[i] : 0;
        extraDiag[i] = mask[i] ? 0 : da * km / ((km + cp) ** 2);
        negF[i] = -ev.res[i];
      }
      const ewTol = Math.min(1e-2, Math.max(1e-8, 0.05 * (resInf / rInit)));
      const delta = solveBicg(extraDiag, negF, ev.thetas, resInf < 1e-4 ? Math.min(ewTol, 1e-7) : ewTol, 180);
      let step = 1.0;
      let accepted = false;
      for (let ls = 0; ls < 12; ls++) {
        for (let i = 0; i < n3; i++) {
          const v = c[i] + step * delta[i];
          cTry[i] = v < 0 ? 0 : (v > 1.02 ? 1.02 : v);
        }
        const evTry = evalResidual(cTry, stScheme);
        const rTry = maxAbs(evTry.res);
        if (Number.isFinite(rTry) && rTry < resInf) {
          c.set(cTry);
          resInf = rTry;
          lastAdvIn = evTry.advIn;
          lastAdvOut = evTry.advOut;
          accepted = true;
          break;
        }
        step *= 0.5;
      }
      if (!accepted) throw new RangeError(`${stScheme} line search stalled at residual ${resInf.toExponential(3)}`);
    }
  }
  if (!Number.isFinite(resInf) || !(resInf < tol)) {
    throw new RangeError(`Advection Newton did not converge (residual ${resInf.toExponential(3)} >= tol ${tol.toExponential(3)} after <= ${maxNewton} TVD iterations)`);
  }

  // Independent boundary-flux conservation audit
  const h2 = h * h;
  const h3 = h * h * h;
  let diffIn = 0;
  for (let jk = 0; jk < n2; jk++) {
    if (dirX0[jk]) diffIn += 2 * (1 - c[jk]) * invH * h2;
    if (dirX1[jk]) diffIn += 2 * (1 - c[(n - 1) * n2 + jk]) * invH * h2;
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      if (dirY0[i * n + k]) diffIn += 2 * (1 - c[i * n2 + k]) * invH * h2;
      if (dirY1[i * n + k]) diffIn += 2 * (1 - c[i * n2 + (n - 1) * n + k]) * invH * h2;
    }
    for (let j = 0; j < n; j++) {
      if (dirZ0[i * n + j]) diffIn += 2 * (1 - c[i * n2 + j * n]) * invH * h2;
      if (dirZ1[i * n + j]) diffIn += 2 * (1 - c[i * n2 + j * n + (n - 1)]) * invH * h2;
    }
  }
  let consumed = 0;
  let tissueCount = 0;
  let hypCount = 0;
  let meanSum = 0;
  for (let i = 0; i < n3; i++) {
    if (!mask[i]) {
      const cp = c[i] > 0 ? c[i] : 0;
      consumed += da * (cp / (km + cp)) * h3;
      tissueCount++;
      meanSum += c[i];
      if (c[i] < 0.10) hypCount++;
    }
  }
  const o2In = lastAdvIn + diffIn;
  const o2Out = lastAdvOut;
  const fluxBalanceRelError = Math.abs((o2In - o2Out) - consumed) / Math.max(Math.abs(consumed), Math.abs(o2In), 1e-12);
  return {
    grid: n,
    geometry,
    qUlPerMin,
    outerBc,
    tissueMeanConcentration: meanSum / tissueCount,
    hypoxicFractionBelow010: hypCount / tissueCount,
    o2In,
    o2Out,
    o2Consumed: consumed,
    fluxBalanceRelError,
    residualInfinity: resInf,
  };
}
