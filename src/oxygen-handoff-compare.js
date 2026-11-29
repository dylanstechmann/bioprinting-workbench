// Bounded, deterministic cross-geometry inspector and comparison utility for
// `synthetic-oxygen-profile/1` handoffs (local slab vs incoming sphere).
// Compares normalized shape profiles only; never claims physical equivalence,
// calibration, fitting, biological validation, or a pump flow / hypoxia threshold.
import { assertAllowedKeys } from './validation.js';
import { canonicalJsonBytes } from './model-provenance.js';
import {
  OXYGEN_HANDOFF_SCHEMA,
  OXYGEN_HANDOFF_BOUNDARIES,
} from './oxygen-handoff.js';

export const OXYGEN_COMPARISON_SCHEMA = 'bioprinting-workbench/oxygen-handoff-comparison/1';
export const SUPPORTED_GEOMETRY_REPOS = Object.freeze({
  slab: 'bioprinting-workbench',
  sphere: 'organoid-oxygen-lab',
});
export const SUPPORTED_GEOMETRIES = Object.freeze(Object.keys(SUPPORTED_GEOMETRY_REPOS));
export const NON_EQUIVALENCE_BOUNDARIES = Object.freeze({
  geometriesEquivalent: false,
  biologicallyCalibrated: false,
  physicalEquivalenceClaimed: false,
  illustrativeOnly: true,
  notAPumpFlow: true,
  thresholdNotHypoxia: true,
});

const HANDOFF_KEYS = [
  'schema', 'source_repo', 'source_revision', 'geometry', 'size_m', 'diffusion_m2_s',
  'uptake_model', 'vmax_mol_m3_s', 'km_mol_m3', 'surface_concentration_mol_m3',
  'profile', 'synthetic', 'boundaries',
];
const UPTAKE_MODELS = ['michaelis-menten', 'zero-order', 'none'];
const BOUNDARY_KEYS = ['not_a_pump_flow', 'not_a_calibration', 'threshold_not_hypoxia'];
const MAX_POINTS = 1001;
const REVISION_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const COMPARE_OPTION_KEYS = ['requireDifferentGeometries'];

function positive(value, path) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${path} must be finite and > 0`);
  return value;
}

function nonnegative(value, path) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${path} must be finite and >= 0`);
  return value;
}

function revision(value, path) {
  if (typeof value !== 'string' || !REVISION_RE.test(value)) {
    throw new TypeError(`${path} must be a full lowercase git HEAD hex string (40 or 64 characters)`);
  }
  return value;
}

function validateProfilePoints(raw, size_m, path) {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_POINTS) {
    throw new RangeError(`${path} must contain 2-${MAX_POINTS} points`);
  }
  let previousPosition = -Infinity;
  let previousConcentration = -Infinity;
  const profile = raw.map((point, index) => {
    const itemPath = `${path}[${index}]`;
    assertAllowedKeys(point, ['position_m', 'concentration_mol_m3'], itemPath);
    const position_m = nonnegative(point.position_m, `${itemPath}.position_m`);
    if (position_m > size_m) throw new RangeError(`${itemPath}.position_m must be in [0, size_m]`);
    if (position_m <= previousPosition) {
      throw new RangeError(`${path} positions must be strictly increasing from center/symmetry plane to surface`);
    }
    previousPosition = position_m;
    const concentration_mol_m3 = nonnegative(point.concentration_mol_m3, `${itemPath}.concentration_mol_m3`);
    if (concentration_mol_m3 < previousConcentration) {
      throw new RangeError(`${path} concentrations must be monotone non-decreasing from center/symmetry plane to surface`);
    }
    previousConcentration = concentration_mol_m3;
    return { position_m, concentration_mol_m3 };
  });
  if (profile[0].position_m !== 0) throw new RangeError(`${path} must start at position_m = 0`);
  if (profile.at(-1).position_m !== size_m) throw new RangeError(`${path} must end at position_m = size_m`);
  return profile;
}

/** Validate any supported `synthetic-oxygen-profile/1` handoff (`slab` or `sphere`).
 * Fails closed on unknown schemas, forged repo/geometry pairing, non-monotonic profiles,
 * nonfinite numbers, extra keys, or false/missing synthetic and non-calibration boundary flags. */
export function validateCrossGeometryHandoff(raw, path = 'oxygenHandoff') {
  assertAllowedKeys(raw, HANDOFF_KEYS, path);
  const snapshot = structuredClone(raw);
  canonicalJsonBytes(snapshot);
  if (snapshot.schema !== OXYGEN_HANDOFF_SCHEMA) {
    throw new RangeError(`${path}.schema must be ${OXYGEN_HANDOFF_SCHEMA}`);
  }
  if (!SUPPORTED_GEOMETRIES.includes(snapshot.geometry)) {
    throw new RangeError(`${path}.geometry must be one of: ${SUPPORTED_GEOMETRIES.join(', ')}`);
  }
  const expectedRepo = SUPPORTED_GEOMETRY_REPOS[snapshot.geometry];
  if (snapshot.source_repo !== expectedRepo) {
    throw new RangeError(`${path}.source_repo for ${snapshot.geometry} must be ${expectedRepo}`);
  }
  const source_revision = revision(snapshot.source_revision, `${path}.source_revision`);
  const size_m = positive(snapshot.size_m, `${path}.size_m`);
  const diffusion_m2_s = positive(snapshot.diffusion_m2_s, `${path}.diffusion_m2_s`);
  if (!UPTAKE_MODELS.includes(snapshot.uptake_model)) {
    throw new RangeError(`${path}.uptake_model must be michaelis-menten, zero-order or none`);
  }
  const uptake_model = snapshot.uptake_model;
  const surface_concentration_mol_m3 = nonnegative(
    snapshot.surface_concentration_mol_m3,
    `${path}.surface_concentration_mol_m3`,
  );
  let vmax_mol_m3_s = null;
  let km_mol_m3 = null;
  if (uptake_model === 'none') {
    if (snapshot.vmax_mol_m3_s !== null || snapshot.km_mol_m3 !== null) {
      throw new RangeError(`${path}: none uptake requires null vmax_mol_m3_s and null km_mol_m3`);
    }
  } else if (uptake_model === 'zero-order') {
    vmax_mol_m3_s = nonnegative(snapshot.vmax_mol_m3_s, `${path}.vmax_mol_m3_s`);
    if (snapshot.km_mol_m3 !== null) {
      throw new RangeError(`${path}: zero-order uptake requires null km_mol_m3`);
    }
  } else {
    vmax_mol_m3_s = nonnegative(snapshot.vmax_mol_m3_s, `${path}.vmax_mol_m3_s`);
    km_mol_m3 = positive(snapshot.km_mol_m3, `${path}.km_mol_m3`);
  }
  const profile = validateProfilePoints(snapshot.profile, size_m, `${path}.profile`);
  if (profile.at(-1).concentration_mol_m3 !== surface_concentration_mol_m3) {
    throw new RangeError(`${path}.surface_concentration_mol_m3 must equal the final profile concentration`);
  }
  if (snapshot.synthetic !== true) {
    throw new RangeError(`${path}.synthetic must be true (calibrated or measured claims are rejected)`);
  }
  assertAllowedKeys(snapshot.boundaries, BOUNDARY_KEYS, `${path}.boundaries`);
  for (const key of BOUNDARY_KEYS) {
    if (snapshot.boundaries[key] !== true) {
      throw new RangeError(`${path}.boundaries.${key} must be true`);
    }
  }
  return {
    schema: OXYGEN_HANDOFF_SCHEMA,
    source_repo: expectedRepo,
    source_revision,
    geometry: snapshot.geometry,
    size_m,
    diffusion_m2_s,
    uptake_model,
    vmax_mol_m3_s,
    km_mol_m3,
    surface_concentration_mol_m3,
    profile,
    synthetic: true,
    boundaries: { ...OXYGEN_HANDOFF_BOUNDARIES },
  };
}

/** Normalize one validated profile to x in [0, 1] and c/C_surface in [0, 1]. */
export function normalizeOxygenProfile(raw, path = 'oxygenHandoff') {
  const handoff = validateCrossGeometryHandoff(raw, path);
  const surface = handoff.surface_concentration_mol_m3;
  if (surface <= 0) {
    throw new RangeError(`${path}.surface_concentration_mol_m3 must be > 0 for normalized shape comparison`);
  }
  const normalized = handoff.profile.map((point) => ({
    normalizedPosition: point.position_m / handoff.size_m,
    normalizedConcentration: point.concentration_mol_m3 / surface,
  }));
  for (let i = 1; i < normalized.length; i++) {
    if (normalized[i].normalizedPosition <= normalized[i - 1].normalizedPosition) {
      throw new RangeError(`${path} normalized profile positions must remain strictly increasing`);
    }
  }
  return normalized;
}

function interpolateNormalized(profile, x) {
  if (x <= profile[0].normalizedPosition) return profile[0].normalizedConcentration;
  const last = profile.length - 1;
  if (x >= profile[last].normalizedPosition) return profile[last].normalizedConcentration;
  let lo = 0;
  let hi = last;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (profile[mid].normalizedPosition <= x) lo = mid + 1;
    else hi = mid;
  }
  const left = profile[lo - 1];
  const right = profile[lo];
  const span = right.normalizedPosition - left.normalizedPosition;
  if (span <= 0) throw new RangeError('normalized profile positions must be strictly increasing');
  const fraction = (x - left.normalizedPosition) / span;
  return left.normalizedConcentration + fraction * (right.normalizedConcentration - left.normalizedConcentration);
}

/** Shewchuk exact adaptive floating-point summation, matching Python's math.fsum. */
function exactSum(values) {
  const partials = [];
  for (let x of values) {
    let i = 0;
    for (let j = 0; j < partials.length; j++) {
      let y = partials[j];
      if (Math.abs(x) < Math.abs(y)) {
        const tmp = x;
        x = y;
        y = tmp;
      }
      const hi = x + y;
      const lo = y - (hi - x);
      if (lo !== 0) partials[i++] = lo;
      x = hi;
    }
    partials.length = i;
    partials.push(x);
  }
  let n = partials.length;
  let hi = 0;
  if (n > 0) {
    hi = partials[--n];
    while (n > 0) {
      const x = hi;
      const y = partials[--n];
      hi = x + y;
      const lo = y - (hi - x);
      if (lo !== 0) {
        if (n > 0 && ((lo < 0 && partials[n - 1] < 0) || (lo > 0 && partials[n - 1] > 0))) {
          const y2 = lo * 2;
          const x2 = hi + y2;
          if (y2 === x2 - hi) hi = x2;
        }
        break;
      }
    }
  }
  return hi;
}

function summarizeInput(handoff) {
  return {
    schema: handoff.schema,
    source_repo: handoff.source_repo,
    source_revision: handoff.source_revision,
    geometry: handoff.geometry,
    size_m: handoff.size_m,
    diffusion_m2_s: handoff.diffusion_m2_s,
    uptake_model: handoff.uptake_model,
    vmax_mol_m3_s: handoff.vmax_mol_m3_s,
    km_mol_m3: handoff.km_mol_m3,
    surface_concentration_mol_m3: handoff.surface_concentration_mol_m3,
    points: handoff.profile.length,
    centerNormalizedConcentration: handoff.profile[0].concentration_mol_m3 / handoff.surface_concentration_mol_m3,
    surfaceNormalizedConcentration: handoff.profile.at(-1).concentration_mol_m3 / handoff.surface_concentration_mol_m3,
  };
}

/** Inspect one supported `synthetic-oxygen-profile/1` handoff (`slab` or `sphere`)
 * and return its validated summary with explicit non-calibration boundaries. */
export function inspectOxygenHandoff(raw, path = 'oxygenHandoff') {
  const handoff = validateCrossGeometryHandoff(raw, path);
  const surface = handoff.surface_concentration_mol_m3;
  const normalizable = surface > 0;
  return {
    ...summarizeInput({
      ...handoff,
      surface_concentration_mol_m3: normalizable ? surface : 1,
    }),
    surface_concentration_mol_m3: surface,
    centerNormalizedConcentration: normalizable ? handoff.profile[0].concentration_mol_m3 / surface : null,
    surfaceNormalizedConcentration: normalizable ? handoff.profile.at(-1).concentration_mol_m3 / surface : null,
    synthetic: true,
    biologicallyCalibrated: false,
    boundaries: { ...OXYGEN_HANDOFF_BOUNDARIES },
  };
}

/** Deterministically compare two `synthetic-oxygen-profile/1` handoffs by integrating
 * their piecewise-linear normalized shapes over normalized coordinate x in [0, 1].
 * Preserves explicit non-equivalence and non-calibration boundaries. */
export function compareOxygenHandoffs(leftRaw, rightRaw, options = {}) {
  assertAllowedKeys(options, COMPARE_OPTION_KEYS, 'compareOptions');
  const { requireDifferentGeometries = true } = options;
  if (typeof requireDifferentGeometries !== 'boolean') {
    throw new TypeError('compareOptions.requireDifferentGeometries must be a boolean');
  }
  const left = validateCrossGeometryHandoff(leftRaw, 'left');
  const right = validateCrossGeometryHandoff(rightRaw, 'right');
  if (requireDifferentGeometries && left.geometry === right.geometry) {
    throw new RangeError('Cross-geometry comparison requires two different geometry labels (slab and sphere)');
  }
  const leftNormalized = normalizeOxygenProfile(left, 'left');
  const rightNormalized = normalizeOxygenProfile(right, 'right');
  const knots = [...new Set([
    ...leftNormalized.map((point) => point.normalizedPosition),
    ...rightNormalized.map((point) => point.normalizedPosition),
  ])].sort((a, b) => a - b);

  const differences = knots.map(
    (x) => interpolateNormalized(leftNormalized, x) - interpolateNormalized(rightNormalized, x),
  );
  const absoluteAreas = [];
  const squareAreas = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const width = knots[i + 1] - knots[i];
    const d0 = differences[i];
    const d1 = differences[i + 1];
    const a = Math.abs(d0);
    const b = Math.abs(d1);
    if ((d0 < 0 && d1 > 0) || (d1 < 0 && d0 > 0)) {
      // Split at the linear zero crossing to integrate two exact triangles.
      const crossingFraction = a / (a + b);
      absoluteAreas.push(width * (a * crossingFraction + b * (1 - crossingFraction)) / 2);
    } else {
      absoluteAreas.push(width * (a + b) / 2);
    }
    squareAreas.push(width * (d0 * d0 + d0 * d1 + d1 * d1) / 3);
  }
  let maxIndex = 0;
  for (let i = 1; i < differences.length; i++) {
    if (Math.abs(differences[i]) > Math.abs(differences[maxIndex])) maxIndex = i;
  }

  return {
    schema: OXYGEN_COMPARISON_SCHEMA,
    synthetic: true,
    geometriesEquivalent: false,
    biologicallyCalibrated: false,
    physicalEquivalenceClaimed: false,
    inputs: {
      left: summarizeInput(left),
      right: summarizeInput(right),
    },
    metrics: {
      knotCount: knots.length,
      leftPointCount: leftNormalized.length,
      rightPointCount: rightNormalized.length,
      maxAbsDiff: Math.abs(differences[maxIndex]),
      maxAbsDiffAtNormalizedPosition: knots[maxIndex],
      meanAbsDiff: exactSum(absoluteAreas),
      rmsDiff: Math.sqrt(exactSum(squareAreas)),
    },
    boundaries: { ...NON_EQUIVALENCE_BOUNDARIES },
    notes: [
      'Normalized comparison removes each model size_m and surface_concentration_mol_m3; it compares piecewise-linear shape only.',
      'Slab and sphere geometries, uptake laws, and boundary conditions are not physically equivalent.',
      'This software comparison is illustrative only and is neither biological calibration nor validation.',
    ],
  };
}

/** Canonical sorted-key JSON text with exactly one trailing LF. */
export function serializeOxygenComparison(comparison) {
  return new TextDecoder().decode(canonicalJsonBytes(comparison));
}
