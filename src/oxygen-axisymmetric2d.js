// Steady 2D axisymmetric (r, z) finite-volume oxygen solver for cylindrical hydrogel
// discs (fully bathed or recessed in an acellular agarose bed as in Carroll 2021).
// Pure browser ESM (zero Node APIs). Teaching and benchmark physics only.
import { finite } from './validation.js';
import { solvePCG } from './numerics.js';

export const OXYGEN_AXISYMMETRIC_2D_SCHEMA = 'bioprinting-workbench/oxygen-axisymmetric-2d/1';

/** Steady 2D axisymmetric (r, z) finite-volume solver for cylindrical hydrogel discs,
 * supporting either a fully bathed cylinder (bedDepthM = 0) or Carroll 2021's recessed
 * agarose bed geometry (1.5 mm acellular agarose beneath the disc and surrounding the lower
 * 1.5 mm recess, dish glass impermeable at z = -bedDepthM, medium Cb above and around upper half).
 * Uses SPD-scaled Newton + Eisenstat-Walker PCG converging to tight residual tolerances. */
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
  const rArea = new Float64Array(nrTot); // 0.5 * (r+^2 - r-^2), area per radian
  for (let i = 0; i < nrTot; i++) {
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

  // Uniform SPD pre-scaling by max diagonal conductance keeps ||A||_inf = O(1) across stretched
  // cylindrical/bed grids and avoids repeated invScale multiplies inside inner PCG iterations.
  let scaleRef = 1e-30;
  for (let u = 0; u < nU; u++) if (diagDiff[u] > scaleRef) scaleRef = diagDiff[u];
  const invScale = 1 / scaleRef;
  for (let u = 0; u < nU; u++) {
    gLeft[u] *= invScale;
    gRight[u] *= invScale;
    gDown[u] *= invScale;
    gUp[u] *= invScale;
    diagDiff[u] *= invScale;
    rhsBc[u] *= invScale;
    volU[u] *= invScale;
  }

  const c = new Float64Array(nU).fill(Cb);
  const effectiveKm = km > 0 ? km : 1e-9; // tiny regularization only if zero-order hits anoxia
  const useExactLinear = vmax === 0;

  let converged = false;
  let iterations = 0;
  let maxResidual = Infinity;

  const residual = new Float64Array(nU);
  const jacDiag = new Float64Array(nU);
  const negRes = new Float64Array(nU);
  const trial = new Float64Array(nU);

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
        sink = volU[u] * ((vmax * cp) / (effectiveKm + cp));
      }
      const rScaled = flux + sink;
      out[u] = rScaled;
      if (Math.abs(rScaled) > maxScaled) maxScaled = Math.abs(rScaled);
      const rConc = Math.abs(rScaled) / diagDiff[u];
      if (rConc > maxConc) maxConc = rConc;
    }
    return { maxScaled, maxConc };
  };

  const applyJac = (x, out) => {
    for (let u = 0; u < nU; u++) {
      let v = jacDiag[u] * x[u];
      if (nbrLeft[u] >= 0) v -= gLeft[u] * x[nbrLeft[u]];
      if (nbrRight[u] >= 0) v -= gRight[u] * x[nbrRight[u]];
      if (nbrDown[u] >= 0) v -= gDown[u] * x[nbrDown[u]];
      if (nbrUp[u] >= 0) v -= gUp[u] * x[nbrUp[u]];
      out[u] = v;
    }
  };

  const pcgFloor = Math.max(1e-13, Math.min(1e-11, tolVal * 0.1));
  let prevRelRes = Infinity;
  let prevEta = 1e-2;
  let forceTightPcg = false;

  for (let iter = 1; iter <= maxIter; iter++) {
    iterations = iter;
    const ev = evalResidual(c, residual);
    maxResidual = ev.maxConc;
    const relRes = maxResidual / Cb;
    if (maxResidual <= tolVal * Cb || ev.maxScaled === 0) {
      converged = true;
      break;
    }

    // Eisenstat-Walker Choice 2 forcing term with oversolving safeguard:
    // stays coarse while far from convergence and solves just tightly enough to hit tolVal.
    let pcgTol;
    if (useExactLinear || forceTightPcg) {
      pcgTol = pcgFloor;
      forceTightPcg = false;
    } else if (iter === 1 || !Number.isFinite(prevRelRes) || prevRelRes <= 0) {
      pcgTol = Math.max(pcgFloor, 1e-2);
    } else {
      const ew = 0.9 * (relRes / prevRelRes) ** 2;
      const safeguard = 0.9 * prevEta * prevEta;
      const oversolveFloor = 0.05 * (tolVal / Math.max(relRes, 1e-30));
      const rawEta = Math.max(ew, safeguard > 0.1 ? safeguard : 0, oversolveFloor);
      pcgTol = Math.max(pcgFloor, Math.min(1e-2, rawEta));
    }
    prevRelRes = relRes;
    prevEta = pcgTol;

    // Normalize Newton RHS to unit infinity norm so solvePCG (which scales tolerance by
    // max(1, ||rhs||)) remains fully accurate even for tiny Cb or tight tolerances < 1e-12.
    const rhsNorm = ev.maxScaled;
    const invRhsNorm = 1 / rhsNorm;
    for (let u = 0; u < nU; u++) {
      let dR = 0;
      if (isTissueU[u] && vmax > 0) {
        const cp = Math.max(0, c[u]);
        const denom = effectiveKm + cp;
        dR = (volU[u] * vmax * effectiveKm) / (denom * denom);
      }
      jacDiag[u] = diagDiff[u] + dR;
      negRes[u] = -residual[u] * invRhsNorm;
    }

    const solved = solvePCG({
      diagonal: jacDiag,
      rhs: negRes,
      tolerance: pcgTol,
      maxIterations: 2000,
      apply: applyJac,
    });
    if (!solved.converged) break;

    // Rescale Newton step back from normalized RHS and run damped backtracking keeping c >= 0
    const delta = solved.values;
    for (let u = 0; u < nU; u++) delta[u] *= rhsNorm;
    let alpha = 1.0;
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
      forceTightPcg = true;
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
    schema: OXYGEN_AXISYMMETRIC_2D_SCHEMA,
    centerMolPerM3,
    centerPercentO2,
    centerRatio,
    converged,
    iterations,
    maxResidual,
    grid: { nr, nz, nzBed: hasBed ? nzBed : 0, nrExt: hasExt ? nrExt : 0 },
  };
}
