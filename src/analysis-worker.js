import { solveOxygenBasis, solveOxygen3D, validateOxygen3DSettings } from './oxygen3d.js';
import { fitOxygen3DDemand } from './calibration3d.js';
import { runConvergenceStudy } from './convergence-study.js';
import { solveTransientOxygenBox3D } from './transient-oxygen.js';
const ALLOWED_KINDS = ['oxygen-solve', 'oxygen-fit', 'oxygen-convergence', 'oxygen-transient-3d'];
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
    if (!Number.isSafeInteger(requestId) || requestId < 1 || !ALLOWED_KINDS.includes(kind)) throw new TypeError('Invalid worker request');
    const payload = data.payload;
    if (kind === 'oxygen-convergence') {
      const result = await runConvergenceStudy(payload);
      globalThis.postMessage({ requestId, kind, status: 'ok', result });
      return;
    }
    if (kind === 'oxygen-transient-3d') {
      const transient = solveTransientOxygenBox3D(payload);
      const steady = solveOxygen3D(transient.settings, getBasis(transient.settings));
      let maxSteadyDiff = 0;
      for (let i = 0; i < transient.values.length; i++) {
        const diff = Math.abs(transient.values[i] - steady.values[i]);
        if (diff > maxSteadyDiff) maxSteadyDiff = diff;
      }
      globalThis.postMessage({
        requestId,
        kind,
        status: 'ok',
        result: {
          ...transient,
          steadyCenter: steady.center,
          centerDiff: Math.abs(transient.center - steady.center),
          maxSteadyDiff,
        },
      });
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