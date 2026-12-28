// Pure-ESM browser evaluator for the compact GPU-distilled 3D oxygen field surrogate
// (assets/gpu-studies/oxygen-surrogate-weights.json, <= 100 KiB, zero ML runtime dependencies).
// Strictly an optional comparison view beside the live inspectable PCG solver (src/oxygen3d.js);
// never replaces PCG as default and never claims biological or clinical validation.
import { assertAllowedKeys, assertPlainRecord, finite } from './validation.js';
import { extractOxygenSlice } from './oxygen3d.js';

export const GPU_SURROGATE_SCHEMA = 'bioprinting-workbench/gpu-oxygen-surrogate/1';

function assertHonestyFlags(raw, label) {
  if (raw.synthetic_in_silico_gpu_study !== true) throw new RangeError(`${label}: synthetic_in_silico_gpu_study must be true`);
  if (raw.not_wet_lab_validated !== true) throw new RangeError(`${label}: not_wet_lab_validated must be true`);
  if (raw.not_independently_scientifically_reviewed !== true) throw new RangeError(`${label}: not_independently_scientifically_reviewed must be true`);
  if (!Array.isArray(raw.notices) || raw.notices.length < 1) throw new RangeError(`${label}: notices required`);
}

function assertMatrix(mat, rows, cols, label) {
  if (!Array.isArray(mat) || mat.length !== rows) throw new RangeError(`${label}: expected ${rows} rows`);
  for (let r = 0; r < rows; r++) {
    const row = mat[r];
    if (!Array.isArray(row) || row.length !== cols) throw new RangeError(`${label}[${r}]: expected ${cols} cols`);
    for (let c = 0; c < cols; c++) finite(row[c], -1e6, 1e6, `${label}[${r}][${c}]`);
  }
}

function assertVector(vec, len, label) {
  if (!Array.isArray(vec) || vec.length !== len) throw new RangeError(`${label}: expected length ${len}`);
  for (let i = 0; i < len; i++) finite(vec[i], -1e6, 1e6, `${label}[${i}]`);
}

export function validateOxygenSurrogate(raw) {
  assertPlainRecord(raw, 'oxygenSurrogate');
  if (raw.schema !== GPU_SURROGATE_SCHEMA) throw new RangeError(`Unsupported surrogate schema: ${String(raw.schema)}`);
  assertHonestyFlags(raw, 'oxygenSurrogate');
  assertPlainRecord(raw.training, 'oxygenSurrogate.training');
  assertPlainRecord(raw.errorMetrics, 'oxygenSurrogate.errorMetrics');
  finite(raw.errorMetrics.linearAllFacesVs129L2, 0, 1, 'linearAllFacesVs129L2');
  finite(raw.errorMetrics.linearAllFacesVs129Linf, 0, 1, 'linearAllFacesVs129Linf');
  finite(raw.errorMetrics.heldOutNonlinearRMSE, 0, 1, 'heldOutNonlinearRMSE');
  finite(raw.errorMetrics.heldOutNonlinearLinf, 0, 1, 'heldOutNonlinearLinf');
  finite(raw.errorMetrics.declaredMaxErrorBound, 0, 1, 'declaredMaxErrorBound');

  assertPlainRecord(raw.linearSpectralAllFaces, 'linearSpectralAllFaces');
  const { triples, coeffs } = raw.linearSpectralAllFaces;
  if (!Array.isArray(triples) || !triples.length || triples.length > 200) throw new RangeError('Invalid spectral triples');
  if (!Array.isArray(coeffs) || coeffs.length !== triples.length) throw new RangeError('Spectral coeffs/triples length mismatch');
  for (let i = 0; i < triples.length; i++) {
    const t = triples[i];
    if (!Array.isArray(t) || t.length !== 3 || t.some(v => !Number.isInteger(v) || v < 0 || v > 12)) {
      throw new RangeError(`Invalid spectral triple at ${i}`);
    }
    finite(coeffs[i], -1e6, 1e6, `coeffs[${i}]`);
  }

  assertPlainRecord(raw.residualMlp, 'residualMlp');
  const arch = raw.residualMlp.architecture;
  if (!Array.isArray(arch) || arch.length !== 4 || arch[0] !== 8 || arch[3] !== 1) {
    throw new RangeError('Unsupported residualMlp architecture');
  }
  const [inDim, h1, h2, outDim] = arch;
  if (raw.residualMlp.activation !== 'tanh') throw new RangeError('Only tanh activation is supported');
  assertPlainRecord(raw.residualMlp.weights, 'residualMlp.weights');
  const w = raw.residualMlp.weights;
  assertMatrix(w.fc1W, h1, inDim, 'fc1W');
  assertVector(w.fc1B, h1, 'fc1B');
  assertMatrix(w.fc2W, h2, h1, 'fc2W');
  assertVector(w.fc2B, h2, 'fc2B');
  assertMatrix(w.fc3W, outDim, h2, 'fc3W');
  assertVector(w.fc3B, outDim, 'fc3B');

  if (!Array.isArray(raw.verificationAnchors) || raw.verificationAnchors.length < 2) {
    throw new RangeError('verificationAnchors missing');
  }
  return raw;
}

function chebEven(u, maxDeg) {
  const out = new Float64Array(maxDeg + 1);
  out[0] = 1;
  if (maxDeg >= 1) {
    const t2 = 2 * u * u - 1;
    out[1] = t2;
    for (let k = 2; k <= maxDeg; k++) out[k] = 2 * t2 * out[k - 1] - out[k - 2];
  }
  return out;
}

function uniquePerms(a, b, c) {
  const list = [
    [a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a],
  ];
  const seen = new Set();
  const out = [];
  for (const p of list) {
    const key = `${p[0]},${p[1]},${p[2]}`;
    if (!seen.has(key)) { seen.add(key); out.push(p); }
  }
  return out;
}

/** Precompiles permutation tables once per surrogate instance for sub-millisecond evaluation. */
export function prepareSurrogate(raw) {
  const valid = validateOxygenSurrogate(raw);
  const triples = valid.linearSpectralAllFaces.triples;
  let maxDeg = 0;
  for (const [a, b, c] of triples) maxDeg = Math.max(maxDeg, a, b, c);
  const compiledTriples = triples.map(([a, b, c], idx) => ({
    perms: uniquePerms(a, b, c),
    coeff: valid.linearSpectralAllFaces.coeffs[idx],
  }));
  return { raw: valid, maxDeg, compiledTriples };
}

export function evaluateLinearAllFacesBasis(prepared, x, y, z) {
  const bmask = (1 - x * x) * (1 - y * y) * (1 - z * z);
  if (bmask <= 0) return 0;
  const tx = chebEven(x, prepared.maxDeg);
  const ty = chebEven(y, prepared.maxDeg);
  const tz = chebEven(z, prepared.maxDeg);
  let sum = 0;
  for (const item of prepared.compiledTriples) {
    let acc = 0;
    for (const [pa, pb, pc] of item.perms) acc += tx[pa] * ty[pb] * tz[pc];
    sum += item.coeff * (acc / item.perms.length);
  }
  return bmask * sum;
}

function evalResidualMlp(weights, feats, h1Buf, h2Buf) {
  const { fc1W, fc1B, fc2W, fc2B, fc3W, fc3B } = weights;
  const h1 = fc1B.length, h2 = fc2B.length;
  for (let i = 0; i < h1; i++) {
    const row = fc1W[i];
    let s = fc1B[i];
    for (let j = 0; j < 8; j++) s += row[j] * feats[j];
    h1Buf[i] = Math.tanh(s);
  }
  for (let i = 0; i < h2; i++) {
    const row = fc2W[i];
    let s = fc2B[i];
    for (let j = 0; j < h1; j++) s += row[j] * h1Buf[j];
    h2Buf[i] = Math.tanh(s);
  }
  let out = fc3B[0];
  const row3 = fc3W[0];
  for (let j = 0; j < h2; j++) out += row3[j] * h2Buf[j];
  return out;
}

/** Evaluates a single 3D point (x, y, z) in [-1, 1]^3. km === null or 0 selects exact linear zero-order mode. */
export function evaluateOxygenSurrogatePoint(surrogateOrPrepared, query) {
  const prepared = surrogateOrPrepared?.compiledTriples ? surrogateOrPrepared : prepareSurrogate(surrogateOrPrepared);
  assertAllowedKeys(query, ['position', 'demand', 'boundaryMode', 'km'], 'surrogateQuery');
  if (!Array.isArray(query.position) || query.position.length !== 3) throw new TypeError('position must be [x, y, z]');
  const x = finite(query.position[0], -1, 1, 'position[0]');
  const y = finite(query.position[1], -1, 1, 'position[1]');
  const z = finite(query.position[2], -1, 1, 'position[2]');
  const demand = finite(query.demand, 0, 2, 'demand');
  if (!['all-faces', 'slab-x'].includes(query.boundaryMode)) throw new RangeError('Invalid boundaryMode');
  const km = query.km === undefined || query.km === null ? null : finite(query.km, 0, 2, 'km');

  const isSlabX = query.boundaryMode === 'slab-x';
  const wLin = isSlabX ? 0.5 * (1 - x * x) : evaluateLinearAllFacesBasis(prepared, x, y, z);
  const cLin = 1 - demand * wLin;
  if (km === null || km === 0) return cLin;

  const mmGate = Math.sqrt(km / (0.1 + km));
  const x2 = x * x, y2 = y * y, z2 = z * z;
  const s1 = isSlabX ? x2 : (x2 + y2 + z2) / 3;
  const s2 = isSlabX ? x2 * x2 : (x2 * y2 + y2 * z2 + z2 * x2) / 3;
  const s3 = isSlabX ? x2 * x2 * x2 : x2 * y2 * z2;
  const bmask = isSlabX ? (1 - x2) : (1 - x2) * (1 - y2) * (1 - z2);
  const feats = [s1, s2, s3, wLin * 2, demand * 0.5, mmGate, isSlabX ? 1 : 0, demand * wLin];
  const [, h1, h2] = prepared.raw.residualMlp.architecture;
  const delta = evalResidualMlp(prepared.raw.residualMlp.weights, feats, new Float64Array(h1), new Float64Array(h2));
  return cLin + bmask * mmGate * delta;
}

/** Evaluates a cell-centered 2D slice matching extractOxygenSlice(result, axis, index) layout. */
export function evaluateOxygenSurrogateSlice(surrogateOrPrepared, rawSpec) {
  const prepared = surrogateOrPrepared?.compiledTriples ? surrogateOrPrepared : prepareSurrogate(surrogateOrPrepared);
  assertAllowedKeys(rawSpec, ['resolution', 'axis', 'index', 'demand', 'boundaryMode', 'km'], 'surrogateSlice');
  const n = rawSpec.resolution;
  if (!Number.isInteger(n) || n < 3 || n > 65) throw new RangeError('resolution must be integer in [3, 65]');
  const a = ['x', 'y', 'z'].indexOf(rawSpec.axis);
  if (a < 0) throw new RangeError('axis must be x, y, or z');
  if (!Number.isInteger(rawSpec.index) || rawSpec.index < 0 || rawSpec.index >= n) throw new RangeError('Invalid slice index');
  const demand = finite(rawSpec.demand, 0, 2, 'demand');
  if (!['all-faces', 'slab-x'].includes(rawSpec.boundaryMode)) throw new RangeError('Invalid boundaryMode');
  const km = rawSpec.km === undefined || rawSpec.km === null ? null : finite(rawSpec.km, 0, 2, 'km');

  const h = 2 / n;
  const fixedCoord = -1 + (rawSpec.index + 0.5) * h;
  const other = [0, 1, 2].filter(idx => idx !== a);
  const values = new Float64Array(n * n);
  const isSlabX = rawSpec.boundaryMode === 'slab-x';
  const mmGate = km === null || km === 0 ? 0 : Math.sqrt(km / (0.1 + km));
  const [, h1, h2] = prepared.raw.residualMlp.architecture;
  const h1Buf = new Float64Array(h1);
  const h2Buf = new Float64Array(h2);
  const feats = new Float64Array(8);
  const weights = prepared.raw.residualMlp.weights;

  let min = Infinity, max = -Infinity;
  const xyz = [0, 0, 0];
  xyz[a] = fixedCoord;
  for (let j = 0; j < n; j++) {
    xyz[other[1]] = -1 + (j + 0.5) * h;
    for (let i = 0; i < n; i++) {
      xyz[other[0]] = -1 + (i + 0.5) * h;
      const [x, y, z] = xyz;
      const wLin = isSlabX ? 0.5 * (1 - x * x) : evaluateLinearAllFacesBasis(prepared, x, y, z);
      let val = 1 - demand * wLin;
      if (mmGate > 0) {
        const x2 = x * x, y2 = y * y, z2 = z * z;
        const bmask = isSlabX ? (1 - x2) : (1 - x2) * (1 - y2) * (1 - z2);
        feats[0] = isSlabX ? x2 : (x2 + y2 + z2) / 3;
        feats[1] = isSlabX ? x2 * x2 : (x2 * y2 + y2 * z2 + z2 * x2) / 3;
        feats[2] = isSlabX ? x2 * x2 * x2 : x2 * y2 * z2;
        feats[3] = wLin * 2;
        feats[4] = demand * 0.5;
        feats[5] = mmGate;
        feats[6] = isSlabX ? 1 : 0;
        feats[7] = demand * wLin;
        val += bmask * mmGate * evalResidualMlp(weights, feats, h1Buf, h2Buf);
      }
      values[i + n * j] = val;
      if (val < min) min = val;
      if (val > max) max = val;
    }
  }
  const mid = Math.floor(n / 2);
  return {
    axis: rawSpec.axis,
    index: rawSpec.index,
    coordinate: fixedCoord,
    width: n,
    height: n,
    values,
    min,
    max,
    center: values[mid + n * mid],
    mode: km === null || km === 0 ? 'linear-spectral' : 'michaelis-menten-surrogate',
  };
}

/** Compares a live solveOxygen3D() snapshot slice against the compact GPU surrogate without mutating PCG. */
export function compareSurrogateToPcg(surrogateOrPrepared, pcgSnapshot, { axis = 'z', index = null, km = null } = {}) {
  if (!pcgSnapshot?.settings || !pcgSnapshot?.values) throw new TypeError('compareSurrogateToPcg requires a solved PCG snapshot');
  const prepared = surrogateOrPrepared?.compiledTriples ? surrogateOrPrepared : prepareSurrogate(surrogateOrPrepared);
  const n = pcgSnapshot.settings.resolution;
  const sliceIndex = index === null ? Math.floor(n / 2) : index;
  const pcgSlice = extractOxygenSlice(pcgSnapshot, axis, sliceIndex);
  const surrogateSlice = evaluateOxygenSurrogateSlice(prepared, {
    resolution: n,
    axis,
    index: sliceIndex,
    demand: pcgSnapshot.settings.demand,
    boundaryMode: pcgSnapshot.settings.boundaryMode,
    km,
  });
  const diffValues = new Float64Array(pcgSlice.values.length);
  let sumSq = 0, maxAbsDiff = 0;
  for (let i = 0; i < diffValues.length; i++) {
    const d = surrogateSlice.values[i] - pcgSlice.values[i];
    diffValues[i] = d;
    sumSq += d * d;
    const ad = Math.abs(d);
    if (ad > maxAbsDiff) maxAbsDiff = ad;
  }
  const rmse = Math.sqrt(sumSq / diffValues.length);
  return {
    pcgSlice,
    surrogateSlice,
    diffValues,
    rmse,
    maxAbsDiff,
    centerDiff: surrogateSlice.center - pcgSlice.values[Math.floor(n / 2) * (n + 1)],
    declaredMaxErrorBound: prepared.raw.errorMetrics.declaredMaxErrorBound,
    heldOutNonlinearRMSE: prepared.raw.errorMetrics.heldOutNonlinearRMSE,
    heldOutNonlinearLinf: prepared.raw.errorMetrics.heldOutNonlinearLinf,
    notices: [...prepared.raw.notices],
  };
}
