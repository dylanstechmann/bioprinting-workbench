import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateOxygenSurrogate,
  prepareSurrogate,
  evaluateOxygenSurrogatePoint,
  evaluateOxygenSurrogateSlice,
  compareSurrogateToPcg,
} from '../src/gpu-surrogate.js';
import { solveOxygen3D } from '../src/oxygen3d.js';

const loadSurrogate = () => JSON.parse(readFileSync(new URL('../assets/gpu-studies/oxygen-surrogate-weights.json', import.meta.url), 'utf8'));

test('oxygen surrogate JSON validates, stays <= 100 KiB, and preserves cubic O_h & boundary symmetry', () => {
  const buf = readFileSync(new URL('../assets/gpu-studies/oxygen-surrogate-weights.json', import.meta.url));
  assert.ok(buf.length <= 102400, `Surrogate exceeded 100 KiB: ${buf.length}`);
  const raw = validateOxygenSurrogate(JSON.parse(buf.toString('utf8')));
  const prepared = prepareSurrogate(raw);

  // Exact Dirichlet boundary condition c=1 on supplied faces (linear and Michaelis-Menten)
  for (const km of [null, 0.2]) {
    const onFaceX = evaluateOxygenSurrogatePoint(prepared, { position: [1, 0.2, -0.3], demand: 1.3, boundaryMode: 'all-faces', km });
    assert.ok(Math.abs(onFaceX - 1) < 1e-12);
    const onFaceSlab = evaluateOxygenSurrogatePoint(prepared, { position: [-1, 0.4, 0.7], demand: 1.3, boundaryMode: 'slab-x', km });
    assert.ok(Math.abs(onFaceSlab - 1) < 1e-12);
  }

  // Exact cubic O_h invariance under coordinate sign flips and permutations for all-faces
  const ref = evaluateOxygenSurrogatePoint(prepared, { position: [0.2, 0.4, 0.6], demand: 1.4, boundaryMode: 'all-faces', km: 0.25 });
  for (const pos of [[-0.2, 0.4, -0.6], [0.6, -0.2, 0.4], [0.4, 0.6, -0.2]]) {
    const v = evaluateOxygenSurrogatePoint(prepared, { position: pos, demand: 1.4, boundaryMode: 'all-faces', km: 0.25 });
    assert.ok(Math.abs(v - ref) < 1e-12);
  }

  // Exact Y/Z invariance for slab-x
  const sRef = evaluateOxygenSurrogatePoint(prepared, { position: [0.3, 0, 0], demand: 1.2, boundaryMode: 'slab-x', km: 0.3 });
  const sOff = evaluateOxygenSurrogatePoint(prepared, { position: [-0.3, 0.8, -0.7], demand: 1.2, boundaryMode: 'slab-x', km: 0.3 });
  assert.ok(Math.abs(sRef - sOff) < 1e-12);
});

test('surrogate matches GPU verification anchors and live solveOxygen3D PCG slices within declared bounds', () => {
  const raw = loadSurrogate();
  const prepared = prepareSurrogate(raw);
  const bound = raw.errorMetrics.declaredMaxErrorBound;

  for (const anchor of raw.verificationAnchors) {
    const pred = evaluateOxygenSurrogatePoint(prepared, {
      position: anchor.position,
      demand: anchor.demand,
      boundaryMode: anchor.boundaryMode,
      km: anchor.km,
    });
    assert.ok(Math.abs(pred - anchor.gpuReferenceCenter) <= bound, `anchor diff ${Math.abs(pred - anchor.gpuReferenceCenter)} > ${bound}`);
  }

  for (const boundaryMode of ['all-faces', 'slab-x']) {
    const pcg = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 17, boundaryMode });
    const cmp = compareSurrogateToPcg(prepared, pcg, { axis: 'z', index: 8, km: null });
    assert.equal(cmp.pcgSlice.width, 17);
    assert.equal(cmp.diffValues.length, 289);
    assert.ok(cmp.maxAbsDiff < 0.02, `maxAbsDiff=${cmp.maxAbsDiff}`);
    // Nonlinear MM consumption is strictly slower than zero-order -> center concentration should rise
    const mmSlice = evaluateOxygenSurrogateSlice(prepared, { resolution: 17, axis: 'z', index: 8, demand: 1.0, boundaryMode, km: 0.3 });
    assert.ok(mmSlice.center > cmp.surrogateSlice.center);
  }
});

test('surrogate rejects malformed weights and out-of-range queries', () => {
  const raw = loadSurrogate();
  const prepared = prepareSurrogate(raw);
  assert.throws(() => validateOxygenSurrogate({ ...raw, residualMlp: { ...raw.residualMlp, activation: 'relu' } }));
  assert.throws(() => evaluateOxygenSurrogatePoint(prepared, { position: [1.5, 0, 0], demand: 1, boundaryMode: 'all-faces', km: null }));
  assert.throws(() => evaluateOxygenSurrogatePoint(prepared, { position: [0, 0, 0], demand: 3, boundaryMode: 'all-faces', km: null }));
});
