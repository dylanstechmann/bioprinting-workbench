import { solveOxygenBasis, solveOxygen3D, validateOxygen3DSettings } from './oxygen3d.js';
import { fitOxygen3DDemand } from './calibration3d.js';
import { runConvergenceStudy } from './convergence-study.js';
import { runTransientBoxParityCheck } from './transient-oxygen3d.js';
import { runExperimentBenchmarks } from './experiment-benchmarks.js';
import { ANALYSIS_KINDS } from './analysis-client.js';
const cache = new Map();
function getBasis(settings) {
  const key = `${settings.resolution}:${settings.boundaryMode}`;
  if (!cache.has(key)) { if (cache.size >= 3) cache.delete(cache.keys().next().value); cache.set(key, solveOxygenBasis(settings)); }
  return cache.get(key);
}
globalThis.onmessage = async ({ data }) => {
  const requestId = Number.isSafeInteger(data?.requestId) ? data.requestId : null;
  const kind = typeof data?.kind === 'string' ? data.kind : null;
  try {
    if (!Number.isSafeInteger(requestId) || requestId < 1 || !ANALYSIS_KINDS.includes(kind)) throw new TypeError('Invalid worker request');
    const payload = data.payload;
    if (kind === 'oxygen-convergence') {
      const result = await runConvergenceStudy(payload);
      globalThis.postMessage({ requestId, kind, status: 'ok', result });
      return;
    }
    if (kind === 'experiment-benchmarks') {
      const result = runExperimentBenchmarks();
      globalThis.postMessage({ requestId, kind, status: 'ok', result });
      return;
    }
    if (kind === 'oxygen-transient-3d') {
      if (!payload || typeof payload !== 'object') throw new TypeError('Invalid 3D transient payload');
      const res = payload.resolution ?? 9;
      const steps = payload.numSteps ?? 120;
      if (!Number.isInteger(res) || res > 17) throw new RangeError('Worker 3D transient resolution must be <= 17');
      if (!Number.isInteger(steps) || steps < 1 || steps > 400) throw new RangeError('Worker 3D transient numSteps must be in [1, 400]');
      const settings = validateOxygen3DSettings({
        model: 'steady-3d-box-constant-consumption',
        demand: payload.demand,
        resolution: res,
        boundaryMode: payload.boundaryMode ?? 'all-faces',
      });
      const result = runTransientBoxParityCheck(payload, getBasis(settings));
      globalThis.postMessage({ requestId, kind, status: 'ok', result });
      return;
    }
    const settings = validateOxygen3DSettings(payload?.settings);
    const basis = getBasis(settings);
    const result = kind === 'oxygen-solve'
      ? solveOxygen3D(settings, basis)
      : fitOxygen3DDemand(payload.input, basis, { gpuReference: payload.gpuReference ?? null });
    // Structured clone preserves cache ownership; do not transfer cached arrays.
    globalThis.postMessage({ requestId, kind, status: 'ok', result });
  } catch (error) { globalThis.postMessage({ requestId, kind, status: 'error', error: { name: error.name, message: error.message } }); }
};
