import { parseBoundedJson, assertAllowedKeys, finite, text, validateSource, validateDataKind, MEASUREMENT_BYTES } from './validation.js';
import { OXYGEN_MODEL, sampleOxygenBasis } from './oxygen3d.js';
import { studentT95 } from './calibration.js';
export const CALIBRATION_3D_SCHEMA = 'bioprinting-workbench/calibration-input/2';
export function parseOxygen3DMeasurements(value) {
  const raw = parseBoundedJson(value, MEASUREMENT_BYTES);
  assertAllowedKeys(raw, ['schema', 'model', 'dataKind', 'source', 'units', 'domain', 'measurements']);
  if (raw.schema !== CALIBRATION_3D_SCHEMA || raw.model !== OXYGEN_MODEL || raw.units !== 'dimensionless-ratio') throw new RangeError('Invalid 3D measurement schema/model/units');
  assertAllowedKeys(raw.domain, ['min', 'max', 'boundaryMode'], 'domain');
  if (JSON.stringify(raw.domain.min) !== '[-1,-1,-1]' || JSON.stringify(raw.domain.max) !== '[1,1,1]' || !['all-faces', 'slab-x'].includes(raw.domain.boundaryMode)) throw new RangeError('Measurements must use the normalized box domain');
  if (!Array.isArray(raw.measurements) || raw.measurements.length < 1 || raw.measurements.length > 100) throw new RangeError('Expected 1–100 measurement points');
  const ids = new Set();
  const measurements = raw.measurements.map(m => {
    assertAllowedKeys(m, ['id', 'position', 'concentration', 'boundary'], 'measurement');
    const id = text(m.id, 128, 'measurement.id');
    if (ids.has(id)) throw new RangeError('Duplicate point ID'); ids.add(id);
    if (!Array.isArray(m.position) || m.position.length !== 3) throw new TypeError('Expected three point coordinates');
    const concentration = finite(m.concentration, 0, Number.MAX_VALUE, 'concentration'), boundary = finite(m.boundary, Number.MIN_VALUE, Number.MAX_VALUE, 'boundary');
    if (!Number.isFinite(concentration / boundary)) throw new RangeError('Ratio overflows');
    return { id, position: m.position.map(x => finite(x, -1, 1, 'position')), concentration, boundary };
  });
  return { schema: CALIBRATION_3D_SCHEMA, model: OXYGEN_MODEL, dataKind: validateDataKind(raw.dataKind), source: validateSource(raw.source), units: raw.units, domain: { min: [-1, -1, -1], max: [1, 1, 1], boundaryMode: raw.domain.boundaryMode }, measurements };
}
/** Canonical GPU grid-reference parser shared by fitOxygen3DDemand() and UI provenance snapshots.
 * Accepts { wAtResolution, w257 }, lookupConvergenceReference() output, mode slice
 * { unitCenterW257, levels }, or full PDE atlas { boxConvergence }. Returns null when invalid or mismatched. */
export function normalizeGpuGridReference(gpuReference, { resolution, boundaryMode } = {}) {
  if (!gpuReference || typeof gpuReference !== 'object') return null;
  if (gpuReference.boundaryMode !== undefined && gpuReference.boundaryMode !== boundaryMode) return null;
  if (gpuReference.resolution !== undefined && gpuReference.resolution !== resolution) return null;

  if (
    Number.isFinite(gpuReference.wAtResolution) && gpuReference.wAtResolution > 0
    && Number.isFinite(gpuReference.w257) && gpuReference.w257 > 0
  ) {
    const gpuRefResolution = Number.isInteger(gpuReference.gpuRefResolution) && gpuReference.gpuRefResolution > 0
      ? gpuReference.gpuRefResolution
      : 257;
    return {
      boundaryMode,
      resolution,
      wAtResolution: gpuReference.wAtResolution,
      w257: gpuReference.w257,
      unitCenterW257: gpuReference.w257,
      matchedUnitCenterW: gpuReference.wAtResolution,
      gpuRefResolution,
    };
  }
  const modeSlice = gpuReference.boxConvergence?.[boundaryMode] ?? gpuReference;
  const w257 = modeSlice?.unitCenterW257;
  const matched = modeSlice?.matchedLevel?.resolution === resolution ? modeSlice.matchedLevel : null;
  const level = matched ?? (Array.isArray(modeSlice?.levels)
    ? modeSlice.levels.find(l => l.resolution === resolution)
    : null);
  const wAtRes = level?.unitCenterW ?? modeSlice?.matchedUnitCenterW;
  if (Number.isFinite(w257) && w257 > 0 && Number.isFinite(wAtRes) && wAtRes > 0) {
    const gpuRefResolution = Number.isInteger(modeSlice?.gpuRefResolution) && modeSlice.gpuRefResolution > 0
      ? modeSlice.gpuRefResolution
      : 257;
    return {
      boundaryMode,
      resolution,
      wAtResolution: wAtRes,
      w257,
      unitCenterW257: w257,
      matchedUnitCenterW: wAtRes,
      gpuRefResolution,
    };
  }
  return null;
}

function resolveGpuGridError(gpuReference, resolution, boundaryMode, q) {
  if (q === null || !Number.isFinite(q)) {
    return { gridDiscretizationErrorQ: null, gpuRefResolution: null };
  }
  const norm = normalizeGpuGridReference(gpuReference, { resolution, boundaryMode });
  if (!norm) return { gridDiscretizationErrorQ: null, gpuRefResolution: null };
  const gridDiscretizationErrorQ = (Math.abs(norm.wAtResolution - norm.w257) / norm.w257) * Math.abs(q);
  if (!Number.isFinite(gridDiscretizationErrorQ)) return { gridDiscretizationErrorQ: null, gpuRefResolution: null };
  return { gridDiscretizationErrorQ, gpuRefResolution: norm.gpuRefResolution };
}

export function fitOxygen3DDemand(raw, basis, { gpuReference = null } = {}) {
  const input = parseOxygen3DMeasurements(JSON.stringify(raw));
  if (!basis.converged || basis.settings.boundaryMode !== input.domain.boundaryMode) throw new RangeError('Fit requires a converged matching-boundary basis');
  const points = input.measurements.map(m => ({ id: m.id, b: sampleOxygenBasis(basis, m.position), observedRatio: m.concentration / m.boundary }));
  const sensitivityNormSquared = points.reduce((s, p) => s + p.b * p.b, 0), identifiable = sensitivityNormSquared > 1e-12;
  const q = identifiable ? points.reduce((s, p) => s + p.b * (1 - p.observedRatio), 0) / sensitivityNormSquared : null;
  if (q !== null && !Number.isFinite(q)) throw new RangeError('Fit arithmetic overflows');
  const residuals = points.map(p => { const predictedRatio = q === null ? 1 : 1 - q * p.b; return { id: p.id, observedRatio: p.observedRatio, predictedRatio, residual: predictedRatio - p.observedRatio }; });
  const sse = residuals.reduce((s, p) => s + p.residual ** 2, 0);
  const residualRMSE = Math.sqrt(sse / points.length);
  if (!Number.isFinite(residualRMSE)) throw new RangeError('Fit residual overflows');

  const degreesOfFreedom = points.length - 1;
  const { gridDiscretizationErrorQ, gpuRefResolution } = resolveGpuGridError(
    gpuReference,
    basis.settings.resolution,
    basis.settings.boundaryMode,
    q,
  );

  let uncertainty;
  if (!identifiable) {
    uncertainty = {
      degreesOfFreedom,
      residualSampleStd: null,
      fitStandardError: null,
      fitHalfWidth95: null,
      gridDiscretizationErrorQ: null,
      combinedHalfWidth: null,
      ci95Low: null,
      ci95High: null,
      gpuRefResolution: null,
      estimable: false,
      note: 'Demand is unidentifiable at these sample coordinates (zero basis sensitivity).',
    };
  } else if (degreesOfFreedom >= 1) {
    const residualSampleStd = Math.sqrt(sse / degreesOfFreedom);
    const fitStandardError = residualSampleStd / Math.sqrt(sensitivityNormSquared);
    const fitHalfWidth95 = studentT95(degreesOfFreedom) * fitStandardError;
    const combinedHalfWidth = gridDiscretizationErrorQ !== null
      ? Math.hypot(fitHalfWidth95, gridDiscretizationErrorQ)
      : fitHalfWidth95;
    uncertainty = {
      degreesOfFreedom,
      residualSampleStd,
      fitStandardError,
      fitHalfWidth95,
      gridDiscretizationErrorQ,
      combinedHalfWidth,
      ci95Low: q - combinedHalfWidth,
      ci95High: q + combinedHalfWidth,
      gpuRefResolution,
      estimable: true,
      note: gridDiscretizationErrorQ !== null
        ? `Combines two-sided 95% Student-t residual fit uncertainty in quadrature with n=${basis.settings.resolution} vs n=${gpuRefResolution} GPU grid discretization error; omits physical diffusivity and boundary model error.`
        : 'Two-sided 95% Student-t residual fit uncertainty on fixed grid; pass gpuReference to include coarse-grid discretization error.',
    };
  } else {
    uncertainty = {
      degreesOfFreedom: 0,
      residualSampleStd: null,
      fitStandardError: null,
      fitHalfWidth95: null,
      gridDiscretizationErrorQ,
      combinedHalfWidth: null,
      ci95Low: null,
      ci95High: null,
      gpuRefResolution,
      estimable: false,
      note: gridDiscretizationErrorQ !== null
        ? `Single point (dof = 0); residual SE requires >= 2 points, though grid discretization error (~${gridDiscretizationErrorQ.toExponential(2)}) is reported from n=${gpuRefResolution} reference.`
        : 'Single point (dof = 0); fit residual uncertainty requires at least 2 measurement points.',
    };
  }

  return { model: OXYGEN_MODEL, n: points.length, q, residualRMSE, residuals, sensitivityNormSquared, identifiable, uncertainty, inDomain: identifiable && q >= 0 && q <= 2, resolution: basis.settings.resolution, boundaryMode: basis.settings.boundaryMode, converged: basis.converged, source: input.source, dataKind: input.dataKind, assumptionNotice: 'One demand estimate with fixed normalized geometry, diffusivity and boundaries. User provenance is unverified; this is not tissue validation, viability or safety.' };
}
export function oxygen3DExample() {
  return JSON.stringify({ schema: CALIBRATION_3D_SCHEMA, model: OXYGEN_MODEL, dataKind: 'synthetic', source: { citation: 'SYNTHETIC analytical slab-x fixture: q=1.2, off-grid positions; finite-volume/interpolation error is expected', accessedDate: '2026-11-01' }, units: 'dimensionless-ratio', domain: { min: [-1,-1,-1], max: [1,1,1], boundaryMode: 'slab-x' }, measurements: [-.37, .13, .56].map((x, i) => ({ id: `synthetic-${i}`, position: [x, .17, -.23], concentration: 1 - 1.2 * (1 - x * x) / 2, boundary: 1 })) }, null, 2);
}