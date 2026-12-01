// Bounded, deterministic export of the workbench's synthetic slab oxygen idealization.
// The same schema also carries the Krogh model's planar-limit slab, but this module never
// claims that a slab and a spherical organoid model are equivalent, calibrated or measured.
import { assertAllowedKeys, assertPlainRecord } from './validation.js';
import { oxygenProfile } from './oxygen.js';
import { evaluateVascularSupply, validateVascularSupplyRecord } from './vascular-supply.js';
import { canonicalJsonBytes } from './model-provenance.js';

export const OXYGEN_HANDOFF_SCHEMA = 'synthetic-oxygen-profile/1';
export const OXYGEN_HANDOFF_SOURCE_REPO = 'bioprinting-workbench';
export const OXYGEN_HANDOFF_GEOMETRY = 'slab';
export const OXYGEN_HANDOFF_BOUNDARIES = Object.freeze({
  not_a_pump_flow: true,
  not_a_calibration: true,
  threshold_not_hypoxia: true,
});

const HANDOFF_KEYS = [
  'schema', 'source_repo', 'source_revision', 'geometry', 'size_m', 'diffusion_m2_s',
  'uptake_model', 'vmax_mol_m3_s', 'km_mol_m3', 'surface_concentration_mol_m3',
  'profile', 'synthetic', 'boundaries',
];
const INPUT_KEYS = [
  'sourceRevision', 'size_m', 'diffusion_m2_s', 'uptake_model', 'vmax_mol_m3_s',
  'km_mol_m3', 'surface_concentration_mol_m3', 'profile',
];
const REQUIRED_INPUT_KEYS = ['sourceRevision', 'size_m', 'diffusion_m2_s', 'uptake_model', 'surface_concentration_mol_m3', 'profile'];
const DEMAND_KEYS = ['sourceRevision', 'demand', 'points', 'size_m', 'diffusion_m2_s', 'surface_concentration_mol_m3'];
const ENVELOPE_KEYS = ['sourceRevision', 'size_m', 'diffusion_m2_s', 'surface_concentration_mol_m3'];
const KROGH_KEYS = ['sourceRevision', 'points'];
const UPTAKE_MODELS = ['michaelis-menten', 'zero-order', 'none'];
const MAX_POINTS = 1001;
const REVISION_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

function positive(value, path) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${path} must be finite and > 0`);
  return value;
}
function nonnegative(value, path) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${path} must be finite and >= 0`);
  return value;
}
function revision(value) {
  if (typeof value !== 'string' || !REVISION_RE.test(value)) throw new TypeError('sourceRevision must be a full lowercase git HEAD hex string (40 or 64 characters)');
  return value;
}
function requireFields(record, keys, path) {
  const missing = keys.filter(key => !Object.hasOwn(record, key));
  if (missing.length) throw new TypeError(`${path} is missing required field(s): ${missing.join(', ')}`);
  return record;
}
function uptakeModel(value) {
  if (!UPTAKE_MODELS.includes(value)) throw new RangeError('uptake_model must be michaelis-menten, zero-order or none');
  return value;
}
function validateProfile(raw, size_m) {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_POINTS) throw new RangeError(`profile must contain 2-${MAX_POINTS} points`);
  let previous = -Infinity;
  let previousConcentration = -Infinity;
  return raw.map((point, index) => {
    assertAllowedKeys(point, ['position_m', 'concentration_mol_m3'], `profile[${index}]`);
    const position = positiveOrZeroPoint(point.position_m, size_m, `profile[${index}].position_m`);
    if (position <= previous) throw new RangeError('profile positions must be strictly increasing from the center/symmetry plane');
    previous = position;
    const concentration = nonnegative(point.concentration_mol_m3, `profile[${index}].concentration_mol_m3`);
    if (concentration < previousConcentration) throw new RangeError('profile concentrations must be monotone non-decreasing from the center/symmetry plane');
    previousConcentration = concentration;
    return { position_m: position, concentration_mol_m3: concentration };
  });
}
function positiveOrZeroPoint(value, size_m, path) {
  if (!Number.isFinite(value) || value < 0 || value > size_m) throw new RangeError(`${path} must be finite in [0, size_m]`);
  return value;
}
function checkEndpoints(profile, size_m, surface_concentration_mol_m3) {
  if (profile[0].position_m !== 0) throw new RangeError('profile must start at position_m = 0 (center/symmetry plane)');
  if (profile.at(-1).position_m !== size_m) throw new RangeError('profile must end at position_m = size_m (surface)');
  if (profile.at(-1).concentration_mol_m3 !== surface_concentration_mol_m3) throw new RangeError('surface_concentration_mol_m3 must equal the final profile concentration');
}
function snapshotInput(raw) {
  assertAllowedKeys(raw, INPUT_KEYS, 'oxygenHandoff');
  requireFields(raw, REQUIRED_INPUT_KEYS, 'oxygenHandoff');
  const snapshot = structuredClone({
    sourceRevision: raw.sourceRevision,
    size_m: raw.size_m,
    diffusion_m2_s: raw.diffusion_m2_s,
    uptake_model: raw.uptake_model,
    vmax_mol_m3_s: raw.vmax_mol_m3_s ?? null,
    km_mol_m3: raw.km_mol_m3 ?? null,
    surface_concentration_mol_m3: raw.surface_concentration_mol_m3,
    profile: raw.profile,
  });
  canonicalJsonBytes(snapshot); // reject cycles, nonfinite numbers and unsupported values before field checks
  return snapshot;
}

/** Validate and copy one complete synthetic-oxygen-profile/1 record. Extra keys, missing
 * required fields, forged provenance and inconsistent uptake fields are rejected; nothing
 * is coerced. */
export function validateOxygenHandoff(raw) {
  assertAllowedKeys(raw, HANDOFF_KEYS, 'oxygenHandoff');
  requireFields(raw, HANDOFF_KEYS, 'oxygenHandoff');
  const snapshot = structuredClone(raw);
  canonicalJsonBytes(snapshot);
  if (snapshot.schema !== OXYGEN_HANDOFF_SCHEMA) throw new RangeError('Unknown oxygen handoff schema');
  if (snapshot.source_repo !== OXYGEN_HANDOFF_SOURCE_REPO) throw new RangeError('oxygen handoff source_repo must be bioprinting-workbench');
  const source_revision = revision(snapshot.source_revision);
  if (snapshot.geometry !== OXYGEN_HANDOFF_GEOMETRY) throw new RangeError('oxygen handoff geometry must be slab');
  const size_m = positive(snapshot.size_m, 'size_m');
  const diffusion_m2_s = positive(snapshot.diffusion_m2_s, 'diffusion_m2_s');
  const uptake_model = uptakeModel(snapshot.uptake_model);
  const surface_concentration_mol_m3 = nonnegative(snapshot.surface_concentration_mol_m3, 'surface_concentration_mol_m3');
  let vmax_mol_m3_s = null, km_mol_m3 = null;
  if (uptake_model === 'none') {
    if (snapshot.vmax_mol_m3_s !== null || snapshot.km_mol_m3 !== null) throw new RangeError('none uptake requires null vmax_mol_m3_s and null km_mol_m3');
  } else if (uptake_model === 'zero-order') {
    vmax_mol_m3_s = nonnegative(snapshot.vmax_mol_m3_s, 'vmax_mol_m3_s');
    if (snapshot.km_mol_m3 !== null) throw new RangeError('zero-order uptake requires null km_mol_m3');
  } else {
    vmax_mol_m3_s = nonnegative(snapshot.vmax_mol_m3_s, 'vmax_mol_m3_s');
    km_mol_m3 = positive(snapshot.km_mol_m3, 'km_mol_m3');
  }
  const profile = validateProfile(snapshot.profile, size_m);
  checkEndpoints(profile, size_m, surface_concentration_mol_m3);
  if (snapshot.synthetic !== true) throw new RangeError('oxygen handoff must be marked synthetic: true');
  assertAllowedKeys(snapshot.boundaries, ['not_a_pump_flow', 'not_a_calibration', 'threshold_not_hypoxia'], 'oxygenHandoff.boundaries');
  if (snapshot.boundaries.not_a_pump_flow !== true || snapshot.boundaries.not_a_calibration !== true || snapshot.boundaries.threshold_not_hypoxia !== true) throw new RangeError('oxygen handoff boundaries must all be true');
  return {
    schema: OXYGEN_HANDOFF_SCHEMA,
    source_repo: OXYGEN_HANDOFF_SOURCE_REPO,
    source_revision,
    geometry: OXYGEN_HANDOFF_GEOMETRY,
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

/** Build a handoff from an explicit, already-computed profile. The caller owns the physics;
 * this function validates the contract and adds only the fixed synthetic provenance. */
export function buildOxygenHandoff(raw) {
  const snapshot = snapshotInput(raw);
  const source_revision = revision(snapshot.sourceRevision);
  const size_m = positive(snapshot.size_m, 'size_m');
  const diffusion_m2_s = positive(snapshot.diffusion_m2_s, 'diffusion_m2_s');
  const uptake_model = uptakeModel(snapshot.uptake_model);
  const surface_concentration_mol_m3 = nonnegative(snapshot.surface_concentration_mol_m3, 'surface_concentration_mol_m3');
  let vmax_mol_m3_s = null, km_mol_m3 = null;
  if (uptake_model === 'none') {
    if (snapshot.vmax_mol_m3_s !== null || snapshot.km_mol_m3 !== null) throw new RangeError('none uptake requires null vmax_mol_m3_s and null km_mol_m3');
  } else if (uptake_model === 'zero-order') {
    vmax_mol_m3_s = nonnegative(snapshot.vmax_mol_m3_s, 'vmax_mol_m3_s');
    if (snapshot.km_mol_m3 !== null) throw new RangeError('zero-order uptake requires null km_mol_m3');
  } else {
    vmax_mol_m3_s = nonnegative(snapshot.vmax_mol_m3_s, 'vmax_mol_m3_s');
    km_mol_m3 = positive(snapshot.km_mol_m3, 'km_mol_m3');
  }
  const profile = validateProfile(snapshot.profile, size_m);
  checkEndpoints(profile, size_m, surface_concentration_mol_m3);
  return validateOxygenHandoff({
    schema: OXYGEN_HANDOFF_SCHEMA,
    source_repo: OXYGEN_HANDOFF_SOURCE_REPO,
    source_revision,
    geometry: OXYGEN_HANDOFF_GEOMETRY,
    size_m,
    diffusion_m2_s,
    uptake_model,
    vmax_mol_m3_s,
    km_mol_m3,
    surface_concentration_mol_m3,
    profile,
    synthetic: true,
    boundaries: { ...OXYGEN_HANDOFF_BOUNDARIES },
  });
}

/** Convert the dimensionless steady 1-D slab result into a dimensional half-profile.
 * size_m is the half-thickness; q = M size_m^2 / (D C0), so M = q D C0 / size_m^2.
 * The returned profile runs from the center (x=0) to the surface (x=size_m). */
export function handoffFromSlab(result, options) {
  assertPlainRecord(result, 'slabResult');
  const snapshot = structuredClone(result);
  canonicalJsonBytes(snapshot); // reject cycles and nonfinite values anywhere in the source result
  assertAllowedKeys(snapshot, ['demand', 'points', 'profile', 'center', 'boundary', 'model', 'calibration', 'units'], 'slabResult');
  if (snapshot.model !== 'steady-1d-slab-constant-consumption' || snapshot.calibration !== 'none-synthetic' || snapshot.units !== 'dimensionless') throw new RangeError('slabResult is not the workbench dimensionless slab result');
  if (!Number.isFinite(snapshot.demand) || snapshot.demand < 0 || snapshot.demand > 2) throw new RangeError('slabResult demand must be in [0, 2]');
  if (!Number.isInteger(snapshot.points) || snapshot.points < 3 || snapshot.points > MAX_POINTS || snapshot.points % 2 === 0) throw new RangeError('slabResult points must be odd and in [3, 1001]');
  if (!Array.isArray(snapshot.profile) || snapshot.profile.length !== snapshot.points) throw new RangeError('slabResult profile does not match its points');
  if (!Number.isFinite(snapshot.center) || Math.abs(snapshot.center - (1 - snapshot.demand / 2)) > 1e-12 || snapshot.boundary !== 1) throw new RangeError('slabResult center/boundary do not match the analytical slab solution');
  assertAllowedKeys(options, ENVELOPE_KEYS, 'oxygenHandoff.envelope');
  requireFields(options, ENVELOPE_KEYS, 'oxygenHandoff.envelope');
  const { sourceRevision, size_m, diffusion_m2_s, surface_concentration_mol_m3 } = options;
  const L = positive(size_m, 'size_m');
  const D = positive(diffusion_m2_s, 'diffusion_m2_s');
  const C0 = nonnegative(surface_concentration_mol_m3, 'surface_concentration_mol_m3');
  const canonical = oxygenProfile(snapshot.demand, snapshot.points);
  for (let i = 0; i < canonical.profile.length; i++) {
    const given = snapshot.profile[i], expected = canonical.profile[i];
    assertAllowedKeys(given, ['x', 'concentration'], `slabResult.profile[${i}]`);
    if (given.x !== expected.x || !Number.isFinite(given.concentration) || Math.abs(given.concentration - expected.concentration) > 1e-12) throw new RangeError('slabResult profile does not match the analytical slab solution');
  }
  if (snapshot.demand > 0 && C0 === 0) throw new RangeError('a nonzero zero-order slab profile needs a positive surface concentration');
  const half = canonical.profile.slice((canonical.points - 1) / 2);
  const profile = half.map(({ x, concentration }) => ({
    position_m: x === 0 ? 0 : x === 1 ? L : x * L,
    concentration_mol_m3: x === 1 ? C0 : C0 * concentration,
  }));
  return buildOxygenHandoff({
    sourceRevision,
    size_m: L,
    diffusion_m2_s: D,
    uptake_model: snapshot.demand === 0 ? 'none' : 'zero-order',
    vmax_mol_m3_s: snapshot.demand === 0 ? null : snapshot.demand * D * C0 / (L * L),
    km_mol_m3: null,
    surface_concentration_mol_m3: C0,
    profile,
  });
}

/** Convenience wrapper: run the existing dimensionless slab model, then hand it off. */
export function handoffFromDemand(raw) {
  assertAllowedKeys(raw, DEMAND_KEYS, 'oxygenHandoff.demand');
  const { sourceRevision, demand, points = 41, size_m, diffusion_m2_s, surface_concentration_mol_m3 } = raw;
  return handoffFromSlab(oxygenProfile(demand, points), { sourceRevision, size_m, diffusion_m2_s, surface_concentration_mol_m3 });
}

/** Convert the Krogh reference's planar limit into a critical zero-order slab handoff.
 * This is the planar reduction (center concentration zero), not the cylindrical profile. */
export function handoffFromKrogh(resultOrRecord, options) {
  assertPlainRecord(resultOrRecord, 'kroghResult');
  const snapshot = structuredClone(resultOrRecord);
  canonicalJsonBytes(snapshot); // reject cycles and nonfinite values anywhere in the source result
  assertAllowedKeys(options, KROGH_KEYS, 'oxygenHandoff.krogh');
  const { sourceRevision, points = 41 } = options;
  if (!Number.isInteger(points) || points < 3 || points > MAX_POINTS) throw new RangeError(`points must be an integer in [3, ${MAX_POINTS}]`);
  const record = Object.prototype.hasOwnProperty.call(snapshot, 'computed')
    ? validateVascularSupplyRecord({ settings: snapshot.settings, parameterOrigin: snapshot.parameterOrigin })
    : validateVascularSupplyRecord(snapshot);
  const evaluated = evaluateVascularSupply(record);
  if (snapshot.computed && snapshot.computed.planarLimitUm !== undefined) {
    const given = snapshot.computed.planarLimitUm, expected = evaluated.computed.planarLimitUm;
    if (!Number.isFinite(given) || Math.abs(given - expected) > 1e-9 * Math.max(1, expected)) throw new RangeError('Krogh result planar limit does not match the model');
  }
  const D = record.settings.diffusivityD_m2PerS, M = record.settings.consumptionM_molPerM3S, C0 = record.settings.inletC0_molPerM3;
  const L = evaluated.computed.planarLimitUm * 1e-6;
  const profile = Array.from({ length: points }, (_, i) => {
    const position = i === points - 1 ? L : L * i / (points - 1);
    const concentration = i === points - 1 ? C0 : M * position * position / (2 * D);
    return { position_m: position, concentration_mol_m3: concentration };
  });
  return buildOxygenHandoff({
    sourceRevision,
    size_m: L,
    diffusion_m2_s: D,
    uptake_model: 'zero-order',
    vmax_mol_m3_s: M,
    km_mol_m3: null,
    surface_concentration_mol_m3: C0,
    profile,
  });
}

/** Canonical sorted-key JSON text with exactly one trailing LF. */
export function serializeOxygenHandoff(handoff) {
  return new TextDecoder().decode(canonicalJsonBytes(validateOxygenHandoff(handoff)));
}
