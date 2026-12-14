// Synthetic settlement-007 Operations, Longevity & Virtual-Cell Tool-Hook builder,
// validator, and canonical JSON serializer for bioprinting-workbench (sole active
// repository in zone: bio-lab).
//
// Personal hobby and learning project developed with AI assistance. All weekly task
// hours, safety-class assignments, deep-space-ship in-silico transport comparisons,
// 8 longevity_links (6 pending empirical E1_in_vitro_or_correlative links + 2
// not_applicable_synthetic_or_curriculum in_silico_or_synthetic_only links; 0 E4),
// and 4 offline_dry_run_fixture virtual_cell_tool_hooks (LUNA, CellGemma, Arc State ST,
// Arc Stack pointing to examples/settlement-007/virtual-cell-exchange/) are synthetic,
// illustrative, and evidence-only. Virtual-cell tool hooks stay strictly capped at
// in_silico_or_synthetic_only with wet_lab_validation_required=true and
// clinical_or_therapeutic_authorized=false and never elevate or count toward empirical
// E1-E4 longevity_links. Retired bio-lab repos (open-perfusion-rig, organoid-oxygen-lab,
// organoid-phenotyping) remain recorded read-only in scenario.retired_repos and excluded
// from live dependencies. No flight, clinical, therapeutic, tissue viability,
// printability, biological calibration, sterility, wet-lab protocol, or physical
// fabrication readiness is claimed. BG-001..015 remain UNRESOLVED, sustainability
// remains not_assessed, physical_flight_ready remains false, and habitability_assessed
// remains false.
import {
  SETTLEMENT_REPO,
  SETTLEMENT_ZONE_ID,
  canonicalSettlementJson,
} from './settlement-contribution.js';
import { BIO_LAB_CREWED_SITE_IDS } from './settlement-operations.js';
import {
  VIRTUAL_CELL_EXCHANGE_BOUNDARIES,
  VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR,
  VIRTUAL_CELL_EXCHANGE_BUNDLE_PATH,
  VIRTUAL_CELL_FIXTURE_SPECS,
} from './virtual-cell-exchange-bundle.js';

export { BIO_LAB_CREWED_SITE_IDS, VIRTUAL_CELL_EXCHANGE_BOUNDARIES };
export const DEEP_SPACE_SITE_ID = 'deep-space-ship';

export const SETTLEMENT_007_SCENARIO_SCHEMA = 'settlement-operations-scenario/5';
export const SETTLEMENT_007_CONTRIBUTION_SCHEMA = 'operations-contribution/5';
export const SETTLEMENT_007_SCENARIO_ID = 'settlement-007';
export const SETTLEMENT_007_HORIZON = 'week';
export const SETTLEMENT_007_SCENARIO_SHA256 =
  'c116fd948ed6bd31aa4b4f4145330ab20ae06b77cb656273a021050c145ab475';

export const SETTLEMENT_007_ALLOCATION_TIE_BREAK_MODES = Object.freeze([
  'prefer_non_humanoid_stationary_first',
  'retain_baseline_non_humanoid',
  'standard',
]);
export const SETTLEMENT_007_PRIMARY_TIE_BREAK_MODE = 'prefer_non_humanoid_stationary_first';
export const SETTLEMENT_007_LEGACY_COMPARISON_TIE_BREAK_MODE = 'standard';

export const VIRTUAL_CELL_ADAPTER_STATUSES = Object.freeze([
  'cataloged_only',
  'schema_stub',
  'offline_dry_run_fixture',
  'live_inference_disabled',
]);
export const VIRTUAL_CELL_EVIDENCE_DEPTH_CAP = 'in_silico_or_synthetic_only';
export const MAX_VIRTUAL_CELL_MODALITY_LEN = 128;
export const MAX_VIRTUAL_CELL_NOTES_LEN = 1000;

export const SETTLEMENT_007_GENERATED_BY =
  'node scripts/emit-settlement-007.mjs --out examples/settlement-007/operations-contribution.json --bundle-dir examples/settlement-007/virtual-cell-exchange';
export const SETTLEMENT_007_CONTRIBUTION_PATH =
  'examples/settlement-007/operations-contribution.json';

export const VENDORED_SPHERE_FIXTURE_PATH =
  'tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json';
export const VENDORED_SPHERE_FIXTURE_SHA256 =
  '5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55';

export const SETTLEMENT_007_DISCLAIMER =
  'AI-assisted personal hobby and learning operations, longevity, and offline virtual-cell ' +
  'Research Exchange dry-run contribution for bioprinting-workbench (settlement-007, ' +
  'operations-contribution/5, sole active repository in zone bio-lab across the 14-repo active ' +
  'portfolio, primary tie-break policy prefer_non_humanoid_stationary_first). All weekly lab task ' +
  'hours, safety-class assignments, deep-space-ship in-silico boundary-comparison runs, and 8 ' +
  'longevity_links (6 pending empirical E1_in_vitro_or_correlative links plus 2 ' +
  'in_silico_or_synthetic_only links with owner_review_status=not_applicable_synthetic_or_curriculum; ' +
  '0 E4) are synthetic, illustrative, and evidence-only. Paired with 4 offline_dry_run_fixture ' +
  'virtual_cell_tool_hooks (luna, cellgemma, arc-state-st, arc-stack) bound to ' +
  `${VIRTUAL_CELL_EXCHANGE_BUNDLE_PATH} (bioprinting-workbench/research-exchange/1, ` +
  'status=unsupported-foreign, sourceClass=synthetic-fixture, reviewState=unreviewed, ' +
  'publicationReviewStatus=not-approved, claimsTissueViability=false, claimsPrintability=false, ' +
  'evidence_depth_cap=in_silico_or_synthetic_only, wet_lab_validation_required=true, ' +
  'clinical_or_therapeutic_authorized=false; never elevating empirical E1-E4 longevity_links). ' +
  'Retired bio-lab repositories (open-perfusion-rig, organoid-oxygen-lab, organoid-phenotyping) ' +
  'remain recorded read-only in scenario.retired_repos and excluded from live dependencies. ' +
  'BG-001..015 remain UNRESOLVED, sustainability remains not_assessed, physical_flight_ready ' +
  'remains false, and habitability_assessed remains false. No flight, clinical, therapeutic, ' +
  'biological calibration, sterility, wet-lab protocol, or physical fabrication readiness is claimed.';

export const SETTLEMENT_007_LONGEVITY_NOTE =
  'Non-clinical scope note: as the sole active bio-lab repository in settlement-007, ' +
  'bioprinting-workbench retains all 8 longevity_links (6 E1_in_vitro_or_correlative literature ' +
  'entries with owner_review_status=pending paired with non-authorizing ' +
  'examples/settlement-006/owner-s3-worksheet.json, plus 2 in_silico_or_synthetic_only entries ' +
  'with owner_review_status=not_applicable_synthetic_or_curriculum; 0 E4). The 4 additive ' +
  'virtual_cell_tool_hooks (luna, cellgemma, arc-state-st, arc-stack; adapter_status=' +
  `offline_dry_run_fixture under ${VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR}/) stay strictly capped at ` +
  'in_silico_or_synthetic_only and never elevate or count toward empirical E1-E4 longevity_links. ' +
  'No biological calibration, tissue viability, printability, sterility, wet-lab protocol, human ' +
  'rejuvenation, or physical fabrication readiness is claimed.';

export const VALID_SETTLEMENT_007_SITE_TIERS = Object.freeze([
  'priority_integrated',
  'comparative_exploration',
  'terrestrial_field_site',
  'comparative_transit_ledger',
  'exploratory_deferred',
]);

export const CANONICAL_EVIDENCE_DEPTH_GRADES = Object.freeze([
  'E4_human_or_lifespan',
  'E3_in_vivo_model',
  'E2_target_engagement',
  'E1_in_vitro_or_correlative',
  'E0_hypothesis_or_slogan',
  'in_silico_or_synthetic_only',
  'curriculum_only',
]);

export const EMPIRICAL_EVIDENCE_DEPTHS = Object.freeze([
  'E4_human_or_lifespan',
  'E3_in_vivo_model',
  'E2_target_engagement',
  'E1_in_vitro_or_correlative',
  'E0_hypothesis_or_slogan',
]);

export const HIGH_EMPIRICAL_EVIDENCE_DEPTHS = Object.freeze([
  'E4_human_or_lifespan',
  'E3_in_vivo_model',
  'E2_target_engagement',
]);

export const CANONICAL_OWNER_REVIEW_STATUSES = Object.freeze([
  'reviewed_with_claim_limits',
  'pending',
  'not_applicable_synthetic_or_curriculum',
]);

const EMPIRICAL_DEPTH_SET = new Set(EMPIRICAL_EVIDENCE_DEPTHS);
const HIGH_EMPIRICAL_DEPTH_SET = new Set(HIGH_EMPIRICAL_EVIDENCE_DEPTHS);
const CANONICAL_DEPTH_SET = new Set(CANONICAL_EVIDENCE_DEPTH_GRADES);
const CANONICAL_OWNER_REVIEW_SET = new Set(CANONICAL_OWNER_REVIEW_STATUSES);
const CANONICAL_TIE_BREAK_SET = new Set(SETTLEMENT_007_ALLOCATION_TIE_BREAK_MODES);
const CANONICAL_ADAPTER_STATUS_SET = new Set(VIRTUAL_CELL_ADAPTER_STATUSES);

const FORBIDDEN_HOST_PREFIX = ['', 'workspace', ''].join('/');
const FORBIDDEN_HOST_EXACT = ['', 'workspace'].join('/');
const SHA256_RE = /^[0-9a-f]{64}$/;
const NONNEG_DECIMAL_RE = /^[0-9]+(?:\.[0-9]{1,6})?$/;
const MODEL_FAMILY_SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;

const REQUIRED_SCENARIO_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'horizon',
  'base_scenario',
  'disclaimer',
  'hallmarks_citation',
  'allocation_tie_break_modes',
  'primary_tie_break_mode',
  'legacy_comparison_tie_break_mode',
  'sites',
  'zones',
  'contributing_repos',
  'retired_repos',
  'performer_classes',
  'skills',
  'safety_classes',
  'readiness',
  'statuses',
  'hallmarks',
  'approaches',
  'evidence_levels',
  'evidence_depth_grades',
  'owner_review_statuses',
  'virtual_cell_adapter_statuses',
]);
const REQUIRED_BASE_SCENARIO_KEYS = Object.freeze([
  'scenario_id',
  'scenario_path',
  'scenario_bytes',
  'sha256',
  'allocation_path',
  'allocation_bytes',
  'allocation_sha256',
  'deep_space_closure_path',
  'deep_space_closure_bytes',
  'deep_space_closure_sha256',
  'bus_closure_path',
  'bus_closure_bytes',
  'bus_closure_sha256',
  'deep_space_ledgers_path',
  'deep_space_ledgers_bytes',
  'deep_space_ledgers_sha256',
]);
const REQUIRED_RETIRED_REPO_KEYS = Object.freeze([
  'repo',
  'zone_id',
  'retirement_reason',
  'frozen_settlement_004_contribution_path',
  'frozen_settlement_004_bytes',
  'frozen_settlement_004_sha256',
]);
const REQUIRED_SITE_KEYS = Object.freeze([
  'site_id',
  'title',
  'tier',
  'gravity_g',
  'atmosphere_mode',
  'resupply_mode',
  'source_fixture',
]);
const OPTIONAL_SITE_KEYS = Object.freeze(['boundary_ref']);
const REQUIRED_ZONE_KEYS = Object.freeze(['zone_id', 'title', 'repos']);
const REQUIRED_SKILL_KEYS = Object.freeze(['skill_id', 'description']);

const REQUIRED_CONTRIBUTION_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'scenario_sha256',
  'repo',
  'zone_id',
  'generated_by',
  'disclaimer',
  'tasks',
  'capabilities',
  'longevity_links',
  'longevity_note',
  'gates',
  'dependencies',
]);
const OPTIONAL_CONTRIBUTION_KEYS = Object.freeze(['virtual_cell_tool_hooks']);
const REQUIRED_VIRTUAL_CELL_HOOK_KEYS = Object.freeze([
  'hook_id',
  'model_family',
  'modality',
  'adapter_status',
  'evidence_depth_cap',
  'wet_lab_validation_required',
  'clinical_or_therapeutic_authorized',
  'source_ref',
  'notes',
]);
const REQUIRED_TASK_KEYS = Object.freeze([
  'task_id',
  'title',
  'zone_id',
  'site_ids',
  'required_skills',
  'safety_class',
  'hours_per_week',
  'status',
  'source_ref',
  'longevity_hallmarks',
]);
const REQUIRED_CAPABILITY_KEYS = Object.freeze([
  'capability_id',
  'performer_class',
  'skills',
  'site_ids',
  'max_safety_class',
  'hours_per_week',
  'readiness',
  'status',
  'source_ref',
]);
const REQUIRED_LONGEVITY_LINK_KEYS = Object.freeze([
  'link_id',
  'hallmarks',
  'approach',
  'evidence_level',
  'evidence_depth',
  'owner_review_status',
  'description',
  'source_ref',
]);
const REQUIRED_DEPENDENCY_KEYS = Object.freeze(['on_repo', 'reason']);

function isPlainObject(value) {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  );
}

function isNonEmptyStr(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPosInt(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isNonnegNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isSafeRepoRelPath(ref) {
  if (typeof ref !== 'string' || !ref || ref !== ref.trim()) return false;
  if (ref.startsWith('/') || ref.includes('\\') || ref.includes('\0')) return false;
  if (ref.includes(FORBIDDEN_HOST_PREFIX) || ref === FORBIDDEN_HOST_EXACT) return false;
  return !ref.split('/').some(part => part === '' || part === '.' || part === '..');
}

function checkNoWorkspacePaths(obj, prefix, errors) {
  if (typeof obj === 'string') {
    if (obj.includes(FORBIDDEN_HOST_PREFIX) || obj.trim() === FORBIDDEN_HOST_EXACT) {
      errors.push(`${prefix} must not contain host workspace path`);
    }
  } else if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      checkNoWorkspacePaths(obj[i], `${prefix}[${i}]`, errors);
    }
  } else if (isPlainObject(obj)) {
    for (const [key, value] of Object.entries(obj)) {
      if (key.includes(FORBIDDEN_HOST_PREFIX) || key.trim() === FORBIDDEN_HOST_EXACT) {
        errors.push(`${prefix} key ${JSON.stringify(key)} must not contain host workspace path`);
      }
      checkNoWorkspacePaths(value, `${prefix}.${key}`, errors);
    }
  }
}

function codeUnitCompare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortStrings(values) {
  return [...values].sort(codeUnitCompare);
}

function setsEqual(a, b) {
  return a.size === b.size && [...a].every(item => b.has(item));
}

function checkExactKeys(obj, required, prefix, errors, optional = []) {
  const keys = Object.keys(obj);
  const keySet = new Set(keys);
  const allowedSet = new Set([...required, ...optional]);
  const missing = required.filter(k => !keySet.has(k)).sort(codeUnitCompare);
  const extra = keys.filter(k => !allowedSet.has(k)).sort(codeUnitCompare);
  if (missing.length) errors.push(`${prefix} missing required keys: ${missing.join(', ')}`);
  if (extra.length) errors.push(`${prefix} unexpected keys: ${extra.join(', ')}`);
}

function checkNonEmptyFields(obj, fields, prefix, errors) {
  for (const field of fields) {
    if (!isNonEmptyStr(obj[field])) {
      errors.push(`${prefix}.${field} must be a non-empty string`);
    }
  }
}

function checkInVocab(value, allowed, field, errors) {
  if (typeof value !== 'string' || !allowed.has(value)) {
    errors.push(`${field} ${JSON.stringify(value)} is not declared in scenario`);
  }
}

function checkHours(value, field, errors) {
  if (typeof value !== 'string' || !NONNEG_DECIMAL_RE.test(value)) {
    errors.push(
      `${field}: must be a non-negative decimal string with <=6 fractional digits and no exponent or surrounding whitespace`,
    );
  }
}

function validateVocabList(value, field, errors, { requireSorted = false } = {}) {
  if (!Array.isArray(value) || value.length === 0 || !value.every(isNonEmptyStr)) {
    errors.push(`${field} must be a non-empty list of non-empty strings`);
    return new Set();
  }
  const unique = new Set(value);
  if (unique.size !== value.length) {
    errors.push(`${field} must not contain duplicates`);
  }
  if (requireSorted) {
    const sorted = sortStrings(value);
    if (value.some((v, idx) => v !== sorted[idx])) {
      errors.push(`${field} must be sorted`);
    }
  }
  return unique;
}

function validateDeclaredIdList(value, allowed, field, errors, { allowEmpty = false } = {}) {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0)) {
    errors.push(`${field} must be a ${allowEmpty ? 'list' : 'non-empty list'}`);
    return;
  }
  const seen = new Set();
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    if (!isNonEmptyStr(item)) {
      errors.push(`${field}[${i}] must be a non-empty string`);
      continue;
    }
    if (!allowed.has(item)) {
      errors.push(`${field}[${i}] ${JSON.stringify(item)} is not declared in scenario`);
    }
    if (seen.has(item)) {
      errors.push(`${field} contains duplicate value ${JSON.stringify(item)}`);
    }
    seen.add(item);
  }
}

function validateUniqueId(value, field, seen, errors, idPrefix = null) {
  if (!isNonEmptyStr(value) || value !== value.trim()) {
    errors.push(`${field} must be a trimmed non-empty string`);
    return;
  }
  if (idPrefix && (!value.startsWith(idPrefix) || value.length <= idPrefix.length)) {
    errors.push(`${field} must start with ${JSON.stringify(idPrefix)} followed by an id`);
  }
  if (seen.has(value)) {
    const leaf = field.includes('.') ? field.slice(field.lastIndexOf('.') + 1) : field;
    errors.push(`duplicate ${leaf}: ${JSON.stringify(value)}`);
  }
  seen.add(value);
}

function validateSourceRef(ref, field, errors) {
  if (!isSafeRepoRelPath(ref)) {
    errors.push(`${field} must be a non-empty repo-relative POSIX path without '..' or leading '/'`);
  }
}

function iterateObjectList(value, name, required, errors, { allowEmpty = true, optional = [] } = {}) {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0)) {
    errors.push(`${name} must be a ${allowEmpty ? 'list' : 'non-empty list'}`);
    return [];
  }
  const items = [];
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    const prefix = `${name}[${i}]`;
    if (!isPlainObject(item)) {
      errors.push(`${prefix} must be an object`);
      continue;
    }
    checkExactKeys(item, required, prefix, errors, optional);
    items.push([prefix, item]);
  }
  return items;
}

/** Validate a settlement-operations-scenario/5 object and return an array of error strings. */
export function collectSettlement007ScenarioErrors(obj) {
  const errors = [];
  if (!isPlainObject(obj)) return ['scenario root must be a JSON object'];

  checkExactKeys(obj, REQUIRED_SCENARIO_KEYS, 'scenario', errors);
  checkNoWorkspacePaths(obj, 'scenario', errors);
  if (obj.schema !== SETTLEMENT_007_SCENARIO_SCHEMA) {
    errors.push(`scenario.schema must be ${JSON.stringify(SETTLEMENT_007_SCENARIO_SCHEMA)}`);
  }
  if (obj.scenario_id !== SETTLEMENT_007_SCENARIO_ID) {
    errors.push(`scenario.scenario_id must be ${JSON.stringify(SETTLEMENT_007_SCENARIO_ID)}`);
  }
  if (obj.horizon !== SETTLEMENT_007_HORIZON) {
    errors.push(`scenario.horizon must be ${JSON.stringify(SETTLEMENT_007_HORIZON)}`);
  }

  const tieModes = validateVocabList(
    obj.allocation_tie_break_modes,
    'scenario.allocation_tie_break_modes',
    errors,
  );
  if (tieModes.size > 0 && !setsEqual(tieModes, CANONICAL_TIE_BREAK_SET)) {
    errors.push('scenario.allocation_tie_break_modes must match canonical tie-break policy vocabulary');
  }
  if (obj.primary_tie_break_mode !== SETTLEMENT_007_PRIMARY_TIE_BREAK_MODE) {
    errors.push(
      `scenario.primary_tie_break_mode must be ${JSON.stringify(SETTLEMENT_007_PRIMARY_TIE_BREAK_MODE)}`,
    );
  }
  if (obj.legacy_comparison_tie_break_mode !== SETTLEMENT_007_LEGACY_COMPARISON_TIE_BREAK_MODE) {
    errors.push(
      `scenario.legacy_comparison_tie_break_mode must be ${JSON.stringify(SETTLEMENT_007_LEGACY_COMPARISON_TIE_BREAK_MODE)}`,
    );
  }

  if (!isPlainObject(obj.base_scenario)) {
    errors.push('scenario.base_scenario must be an object');
  } else {
    checkExactKeys(obj.base_scenario, REQUIRED_BASE_SCENARIO_KEYS, 'scenario.base_scenario', errors);
    checkNonEmptyFields(obj.base_scenario, ['scenario_id'], 'scenario.base_scenario', errors);
    for (const pathKey of [
      'scenario_path',
      'allocation_path',
      'deep_space_closure_path',
      'bus_closure_path',
      'deep_space_ledgers_path',
    ]) {
      if (!isSafeRepoRelPath(obj.base_scenario[pathKey])) {
        errors.push(`scenario.base_scenario.${pathKey} must be a non-empty repo-relative POSIX path`);
      }
    }
    for (const bytesKey of [
      'scenario_bytes',
      'allocation_bytes',
      'deep_space_closure_bytes',
      'bus_closure_bytes',
      'deep_space_ledgers_bytes',
    ]) {
      if (!isPosInt(obj.base_scenario[bytesKey])) {
        errors.push(`scenario.base_scenario.${bytesKey} must be a positive integer`);
      }
    }
    for (const digestKey of [
      'sha256',
      'allocation_sha256',
      'deep_space_closure_sha256',
      'bus_closure_sha256',
      'deep_space_ledgers_sha256',
    ]) {
      if (typeof obj.base_scenario[digestKey] !== 'string' || !SHA256_RE.test(obj.base_scenario[digestKey])) {
        errors.push(`scenario.base_scenario.${digestKey} must be a 64-char lowercase hex digest`);
      }
    }
  }

  checkNonEmptyFields(obj, ['disclaimer', 'hallmarks_citation'], 'scenario', errors);

  const seenSites = new Set();
  for (const [sp, site] of iterateObjectList(obj.sites, 'scenario.sites', REQUIRED_SITE_KEYS, errors, {
    allowEmpty: false,
    optional: OPTIONAL_SITE_KEYS,
  })) {
    validateUniqueId(site.site_id, `${sp}.site_id`, seenSites, errors);
    if (!VALID_SETTLEMENT_007_SITE_TIERS.includes(site.tier)) {
      errors.push(`${sp}.tier must be one of ${VALID_SETTLEMENT_007_SITE_TIERS.join(', ')}`);
    }
    if (!isNonnegNumber(site.gravity_g)) {
      errors.push(`${sp}.gravity_g must be a finite non-negative number`);
    }
    checkNonEmptyFields(site, ['title', 'atmosphere_mode', 'resupply_mode', 'source_fixture'], sp, errors);
    if (Object.hasOwn(site, 'boundary_ref') && !isNonEmptyStr(site.boundary_ref)) {
      errors.push(`${sp}.boundary_ref must be a non-empty string`);
    }
    if (
      (site.tier === 'exploratory_deferred' || site.tier === 'comparative_transit_ledger') &&
      !isNonEmptyStr(site.boundary_ref)
    ) {
      errors.push(`${sp}.boundary_ref is required for ${site.tier} sites`);
    }
  }

  const seenZones = new Set();
  const zoneRepos = new Set();
  for (const [zp, zone] of iterateObjectList(obj.zones, 'scenario.zones', REQUIRED_ZONE_KEYS, errors, {
    allowEmpty: false,
  })) {
    validateUniqueId(zone.zone_id, `${zp}.zone_id`, seenZones, errors);
    checkNonEmptyFields(zone, ['title'], zp, errors);
    if (!Array.isArray(zone.repos) || zone.repos.length === 0 || !zone.repos.every(isNonEmptyStr)) {
      errors.push(`${zp}.repos must be a non-empty list of repo names`);
    } else {
      for (const repo of zone.repos) {
        if (zoneRepos.has(repo)) errors.push(`repo ${JSON.stringify(repo)} assigned to multiple zones or duplicated`);
        zoneRepos.add(repo);
      }
    }
  }

  const contributing = validateVocabList(obj.contributing_repos, 'scenario.contributing_repos', errors, {
    requireSorted: true,
  });
  if (contributing.size > 0 && zoneRepos.size > 0 && !setsEqual(contributing, zoneRepos)) {
    errors.push('scenario.contributing_repos must match the union of repos across scenario.zones');
  }

  const seenRetired = new Set();
  const retiredOrder = [];
  for (const [rp, item] of iterateObjectList(
    obj.retired_repos,
    'scenario.retired_repos',
    REQUIRED_RETIRED_REPO_KEYS,
    errors,
    { allowEmpty: false },
  )) {
    validateUniqueId(item.repo, `${rp}.repo`, seenRetired, errors);
    if (typeof item.repo === 'string') retiredOrder.push(item.repo);
    if (!isNonEmptyStr(item.zone_id) || (seenZones.size > 0 && !seenZones.has(item.zone_id))) {
      errors.push(`${rp}.zone_id ${JSON.stringify(item.zone_id)} is not declared in scenario.zones`);
    }
    checkNonEmptyFields(item, ['retirement_reason'], rp, errors);
    if (!isSafeRepoRelPath(item.frozen_settlement_004_contribution_path)) {
      errors.push(`${rp}.frozen_settlement_004_contribution_path must be a non-empty repo-relative POSIX path`);
    }
    if (!isPosInt(item.frozen_settlement_004_bytes)) {
      errors.push(`${rp}.frozen_settlement_004_bytes must be a positive integer`);
    }
    if (typeof item.frozen_settlement_004_sha256 !== 'string' || !SHA256_RE.test(item.frozen_settlement_004_sha256)) {
      errors.push(`${rp}.frozen_settlement_004_sha256 must be a 64-char lowercase hex digest`);
    }
  }
  if (retiredOrder.length > 0) {
    const sortedRetired = sortStrings(retiredOrder);
    if (retiredOrder.some((r, idx) => r !== sortedRetired[idx])) {
      errors.push('scenario.retired_repos must be sorted by repo');
    }
  }
  const overlap = [...seenRetired].filter(r => contributing.has(r)).sort(codeUnitCompare);
  if (overlap.length > 0) {
    errors.push(`scenario.retired_repos must not overlap scenario.contributing_repos: ${overlap.join(', ')}`);
  }

  const seenSkills = new Set();
  for (const [kp, item] of iterateObjectList(obj.skills, 'scenario.skills', REQUIRED_SKILL_KEYS, errors, {
    allowEmpty: false,
  })) {
    validateUniqueId(item.skill_id, `${kp}.skill_id`, seenSkills, errors);
    checkNonEmptyFields(item, ['description'], kp, errors);
  }

  for (const field of [
    'performer_classes',
    'safety_classes',
    'readiness',
    'statuses',
    'hallmarks',
    'approaches',
    'evidence_levels',
    'evidence_depth_grades',
    'owner_review_statuses',
    'virtual_cell_adapter_statuses',
  ]) {
    const vals = validateVocabList(obj[field], `scenario.${field}`, errors);
    if (field === 'evidence_depth_grades' && vals.size > 0 && !setsEqual(vals, CANONICAL_DEPTH_SET)) {
      errors.push('scenario.evidence_depth_grades must match the canonical 7-tier evidence_depth vocabulary');
    }
    if (field === 'owner_review_statuses' && vals.size > 0 && !setsEqual(vals, CANONICAL_OWNER_REVIEW_SET)) {
      errors.push('scenario.owner_review_statuses must match the canonical owner_review_status vocabulary');
    }
    if (field === 'virtual_cell_adapter_statuses' && vals.size > 0 && !setsEqual(vals, CANONICAL_ADAPTER_STATUS_SET)) {
      errors.push('scenario.virtual_cell_adapter_statuses must match the canonical adapter_status vocabulary');
    }
  }

  return errors;
}

/** Validate and return a deep clone of a settlement-operations-scenario/5 object. */
export function validateSettlement007Scenario(obj) {
  const errors = collectSettlement007ScenarioErrors(obj);
  if (errors.length) {
    throw new RangeError(`Invalid settlement-operations-scenario/5: ${errors.join('; ')}`);
  }
  return structuredClone(obj);
}

function sortRecords(records, sortKey, listFields) {
  const out = (records || []).map(item => {
    const copy = { ...item };
    for (const field of listFields) {
      if (Array.isArray(copy[field])) copy[field] = sortStrings(copy[field]);
    }
    return copy;
  });
  out.sort((a, b) => codeUnitCompare(String(a[sortKey] ?? ''), String(b[sortKey] ?? '')));
  return out;
}

/** Return a deep-sorted canonical copy of an operations-contribution/5 object,
 * matching canonicalize_contribution in scripts/settlement_007_contract.py. */
export function canonicalizeSettlement007Contribution(obj) {
  if (!isPlainObject(obj)) throw new TypeError('contribution must be a plain object');
  const dependencies = (obj.dependencies || [])
    .map(dep => ({ ...dep }))
    .sort((a, b) => {
      const repoCmp = codeUnitCompare(String(a.on_repo ?? ''), String(b.on_repo ?? ''));
      if (repoCmp !== 0) return repoCmp;
      return codeUnitCompare(String(a.reason ?? ''), String(b.reason ?? ''));
    });

  const out = {
    ...obj,
    tasks: sortRecords(obj.tasks, 'task_id', ['site_ids', 'required_skills', 'longevity_hallmarks']),
    capabilities: sortRecords(obj.capabilities, 'capability_id', ['skills', 'site_ids']),
    longevity_links: sortRecords(obj.longevity_links, 'link_id', ['hallmarks']),
    gates: Array.isArray(obj.gates) ? [...obj.gates] : [],
    dependencies,
  };
  if (Object.hasOwn(obj, 'virtual_cell_tool_hooks')) {
    out.virtual_cell_tool_hooks = sortRecords(obj.virtual_cell_tool_hooks, 'hook_id', []);
  }
  return out;
}

function validateVirtualCellHooks(hooks, { idPrefix, allowedStatuses, seenLinkIds, errors }) {
  const seenHids = new Set();
  const hookOrder = [];
  for (const [hp, hook] of iterateObjectList(
    hooks,
    'virtual_cell_tool_hooks',
    REQUIRED_VIRTUAL_CELL_HOOK_KEYS,
    errors,
    { allowEmpty: true },
  )) {
    const hid = hook.hook_id;
    validateUniqueId(hid, `${hp}.hook_id`, seenHids, errors, idPrefix);
    if (typeof hid === 'string') {
      hookOrder.push(hid);
      if (seenLinkIds.has(hid)) {
        errors.push(`${hp}.hook_id ${JSON.stringify(hid)} must not collide with longevity_links[].link_id`);
      }
    }

    const modelFamily = hook.model_family;
    if (
      typeof modelFamily !== 'string' ||
      !/^[\x00-\x7f]*$/.test(modelFamily) ||
      !MODEL_FAMILY_SLUG_RE.test(modelFamily)
    ) {
      errors.push(`${hp}.model_family must be a non-empty lowercase ASCII slug`);
    }

    const modality = hook.modality;
    if (!isNonEmptyStr(modality) || modality !== modality.trim() || modality.length > MAX_VIRTUAL_CELL_MODALITY_LEN) {
      errors.push(`${hp}.modality must be a trimmed non-empty string (<= ${MAX_VIRTUAL_CELL_MODALITY_LEN} chars)`);
    }

    if (typeof hook.adapter_status !== 'string' || !allowedStatuses.has(hook.adapter_status)) {
      errors.push(`${hp}.adapter_status ${JSON.stringify(hook.adapter_status)} is unsupported`);
    }

    if (hook.evidence_depth_cap !== VIRTUAL_CELL_EVIDENCE_DEPTH_CAP) {
      errors.push(
        `${hp}.evidence_depth_cap must equal ${JSON.stringify(VIRTUAL_CELL_EVIDENCE_DEPTH_CAP)}`,
      );
    }

    if (hook.wet_lab_validation_required !== true) {
      errors.push(`${hp}.wet_lab_validation_required must be boolean true`);
    }

    if (hook.clinical_or_therapeutic_authorized !== false) {
      errors.push(`${hp}.clinical_or_therapeutic_authorized must be boolean false`);
    }

    validateSourceRef(hook.source_ref, `${hp}.source_ref`, errors);

    const notes = hook.notes;
    if (!isNonEmptyStr(notes) || notes !== notes.trim() || notes.length > MAX_VIRTUAL_CELL_NOTES_LEN) {
      errors.push(`${hp}.notes must be a trimmed non-empty string (<= ${MAX_VIRTUAL_CELL_NOTES_LEN} chars)`);
    }
  }

  if (hookOrder.length > 0) {
    const sorted = sortStrings(hookOrder);
    if (hookOrder.some((h, idx) => h !== sorted[idx])) {
      errors.push('virtual_cell_tool_hooks must be sorted by hook_id');
    }
  }
}

/** Validate an operations-contribution/5 object against a validated scenario and SHA-256. */
export function collectSettlement007ContributionErrors(obj, scenario, expectedScenarioSha256) {
  const errors = [];
  if (!isPlainObject(obj)) return ['contribution root must be a JSON object'];

  const validScenario = validateSettlement007Scenario(scenario);
  if (typeof expectedScenarioSha256 !== 'string' || !SHA256_RE.test(expectedScenarioSha256)) {
    throw new TypeError('expectedScenarioSha256 must be a 64-char lowercase hex digest');
  }

  checkExactKeys(obj, REQUIRED_CONTRIBUTION_KEYS, 'contribution', errors, OPTIONAL_CONTRIBUTION_KEYS);
  checkNoWorkspacePaths(obj, 'contribution', errors);
  if (obj.schema !== SETTLEMENT_007_CONTRIBUTION_SCHEMA) {
    errors.push(`schema must be ${JSON.stringify(SETTLEMENT_007_CONTRIBUTION_SCHEMA)}`);
  }
  if (obj.scenario_id !== validScenario.scenario_id) {
    errors.push(
      `scenario_id must match scenario (${JSON.stringify(validScenario.scenario_id)}), got ${JSON.stringify(obj.scenario_id)}`,
    );
  }
  if (obj.scenario_sha256 !== expectedScenarioSha256) {
    errors.push(
      `scenario_sha256 mismatch: expected ${expectedScenarioSha256}, got ${JSON.stringify(obj.scenario_sha256)}`,
    );
  }

  const zoneToRepos = new Map(validScenario.zones.map(z => [z.zone_id, new Set(z.repos)]));
  const retiredRepoNames = new Set(validScenario.retired_repos.map(r => r.repo));
  const declared = {
    repos: new Set(validScenario.contributing_repos),
    zones: new Set(zoneToRepos.keys()),
    sites: new Set(validScenario.sites.map(s => s.site_id)),
    skills: new Set(validScenario.skills.map(s => s.skill_id)),
    performers: new Set(validScenario.performer_classes),
    safety: new Set(validScenario.safety_classes),
    readiness: new Set(validScenario.readiness),
    statuses: new Set(validScenario.statuses),
    hallmarks: new Set(validScenario.hallmarks),
    approaches: new Set(validScenario.approaches),
    evidence: new Set(validScenario.evidence_levels),
    evidence_depth: new Set(validScenario.evidence_depth_grades),
    owner_review_statuses: new Set(validScenario.owner_review_statuses),
    virtual_cell_adapter_statuses: new Set(validScenario.virtual_cell_adapter_statuses),
  };

  const { repo, zone_id: zoneId } = obj;
  if (!isNonEmptyStr(repo) || !declared.repos.has(repo)) {
    if (typeof repo === 'string' && retiredRepoNames.has(repo)) {
      errors.push(
        `repo ${JSON.stringify(repo)} is a retired settlement-004 repo and cannot contribute to ${SETTLEMENT_007_SCENARIO_ID}`,
      );
    } else {
      errors.push(`repo ${JSON.stringify(repo)} is not in scenario.contributing_repos`);
    }
  }
  if (!isNonEmptyStr(zoneId) || !declared.zones.has(zoneId)) {
    errors.push(`zone_id ${JSON.stringify(zoneId)} is not declared in scenario.zones`);
  } else if (typeof repo === 'string' && declared.repos.has(repo) && !zoneToRepos.get(zoneId).has(repo)) {
    errors.push(`repo ${JSON.stringify(repo)} is not listed under scenario zone ${JSON.stringify(zoneId)}`);
  }

  checkNonEmptyFields(obj, ['generated_by', 'disclaimer'], 'contribution', errors);
  const idPrefix = isNonEmptyStr(repo) ? `${repo}:` : null;

  const seenTids = new Set();
  for (const [tp, task] of iterateObjectList(obj.tasks, 'tasks', REQUIRED_TASK_KEYS, errors)) {
    validateUniqueId(task.task_id, `${tp}.task_id`, seenTids, errors, idPrefix);
    checkNonEmptyFields(task, ['title'], tp, errors);
    checkInVocab(task.zone_id, declared.zones, `${tp}.zone_id`, errors);
    validateDeclaredIdList(task.site_ids, declared.sites, `${tp}.site_ids`, errors);
    validateDeclaredIdList(task.required_skills, declared.skills, `${tp}.required_skills`, errors);
    checkInVocab(task.safety_class, declared.safety, `${tp}.safety_class`, errors);
    checkHours(task.hours_per_week, `${tp}.hours_per_week`, errors);
    checkInVocab(task.status, declared.statuses, `${tp}.status`, errors);
    validateSourceRef(task.source_ref, `${tp}.source_ref`, errors);
    validateDeclaredIdList(task.longevity_hallmarks, declared.hallmarks, `${tp}.longevity_hallmarks`, errors, {
      allowEmpty: true,
    });
  }

  const seenCids = new Set();
  for (const [cp, cap] of iterateObjectList(
    obj.capabilities,
    'capabilities',
    REQUIRED_CAPABILITY_KEYS,
    errors,
  )) {
    validateUniqueId(cap.capability_id, `${cp}.capability_id`, seenCids, errors, idPrefix);
    checkInVocab(cap.performer_class, declared.performers, `${cp}.performer_class`, errors);
    validateDeclaredIdList(cap.skills, declared.skills, `${cp}.skills`, errors);
    validateDeclaredIdList(cap.site_ids, declared.sites, `${cp}.site_ids`, errors);
    checkInVocab(cap.max_safety_class, declared.safety, `${cp}.max_safety_class`, errors);
    checkHours(cap.hours_per_week, `${cp}.hours_per_week`, errors);
    checkInVocab(cap.readiness, declared.readiness, `${cp}.readiness`, errors);
    checkInVocab(cap.status, declared.statuses, `${cp}.status`, errors);
    validateSourceRef(cap.source_ref, `${cp}.source_ref`, errors);
  }

  const links = obj.longevity_links;
  const seenLids = new Set();
  for (const [lp, link] of iterateObjectList(
    links,
    'longevity_links',
    REQUIRED_LONGEVITY_LINK_KEYS,
    errors,
  )) {
    validateUniqueId(link.link_id, `${lp}.link_id`, seenLids, errors, idPrefix);
    validateDeclaredIdList(link.hallmarks, declared.hallmarks, `${lp}.hallmarks`, errors);
    const {
      approach,
      evidence_level: evidenceLevel,
      evidence_depth: evidenceDepth,
      owner_review_status: ownerReviewStatus,
    } = link;
    checkInVocab(approach, declared.approaches, `${lp}.approach`, errors);
    checkInVocab(evidenceLevel, declared.evidence, `${lp}.evidence_level`, errors);
    checkInVocab(evidenceDepth, declared.evidence_depth, `${lp}.evidence_depth`, errors);
    checkInVocab(ownerReviewStatus, declared.owner_review_statuses, `${lp}.owner_review_status`, errors);
    checkNonEmptyFields(link, ['description'], lp, errors);
    validateSourceRef(link.source_ref, `${lp}.source_ref`, errors);

    if (evidenceDepth === 'curriculum_only' && approach !== 'education_training') {
      errors.push(`${lp}: evidence_depth 'curriculum_only' is only allowed when approach is 'education_training'`);
    }
    if (
      approach === 'education_training' &&
      declared.evidence_depth.has(evidenceDepth) &&
      evidenceDepth !== 'curriculum_only'
    ) {
      errors.push(`${lp}: approach 'education_training' must use evidence_depth 'curriculum_only'`);
    }
    if (
      evidenceDepth === 'in_silico_or_synthetic_only' &&
      evidenceLevel !== 'in_silico_model' &&
      evidenceLevel !== 'synthetic_fixture'
    ) {
      errors.push(`${lp}: evidence_depth 'in_silico_or_synthetic_only' requires in_silico_model or synthetic_fixture`);
    }
    if (evidenceLevel === 'synthetic_fixture' && EMPIRICAL_DEPTH_SET.has(evidenceDepth)) {
      errors.push(`${lp}: evidence_level 'synthetic_fixture' cannot claim empirical evidence_depth`);
    }
    if (evidenceLevel === 'in_silico_model' && HIGH_EMPIRICAL_DEPTH_SET.has(evidenceDepth)) {
      errors.push(`${lp}: evidence_level 'in_silico_model' cannot claim high empirical evidence_depth`);
    }
    if (evidenceDepth === 'E4_human_or_lifespan' && evidenceLevel !== 'literature_evidence_only') {
      errors.push(`${lp}: evidence_depth 'E4_human_or_lifespan' requires literature_evidence_only`);
    }
    if (
      EMPIRICAL_DEPTH_SET.has(evidenceDepth) &&
      ownerReviewStatus === 'not_applicable_synthetic_or_curriculum'
    ) {
      errors.push(`${lp}: empirical evidence_depth cannot use owner_review_status 'not_applicable_synthetic_or_curriculum'`);
    }
  }

  const longevityNote = obj.longevity_note;
  if (Array.isArray(links) && links.length === 0) {
    if (!isNonEmptyStr(longevityNote)) {
      errors.push('longevity_note must be a non-empty string when longevity_links is empty');
    }
  } else if (longevityNote !== null && !isNonEmptyStr(longevityNote)) {
    errors.push('longevity_note must be null or a non-empty string');
  }

  if (Object.hasOwn(obj, 'virtual_cell_tool_hooks')) {
    validateVirtualCellHooks(obj.virtual_cell_tool_hooks, {
      idPrefix,
      allowedStatuses: declared.virtual_cell_adapter_statuses,
      seenLinkIds: seenLids,
      errors,
    });
  }

  if (!Array.isArray(obj.gates) || !obj.gates.every(isNonEmptyStr)) {
    errors.push('gates must be a list of non-empty strings');
  }

  const seenDepRepos = new Set();
  for (const [dp, dep] of iterateObjectList(
    obj.dependencies,
    'dependencies',
    REQUIRED_DEPENDENCY_KEYS,
    errors,
  )) {
    checkNonEmptyFields(dep, ['on_repo', 'reason'], dp, errors);
    const onRepo = dep.on_repo;
    if (isNonEmptyStr(onRepo)) {
      if (retiredRepoNames.has(onRepo)) {
        errors.push(
          `${dp}.on_repo ${JSON.stringify(onRepo)} refers to a retired settlement-004 repo and is not in scenario.contributing_repos`,
        );
      } else if (!declared.repos.has(onRepo)) {
        errors.push(`${dp}.on_repo ${JSON.stringify(onRepo)} is not in scenario.contributing_repos`);
      }
      if (typeof repo === 'string' && onRepo === repo) {
        errors.push(`${dp}.on_repo ${JSON.stringify(onRepo)} must not reference self`);
      }
      if (seenDepRepos.has(onRepo)) {
        errors.push(`dependencies contains duplicate on_repo ${JSON.stringify(onRepo)}`);
      }
      seenDepRepos.add(onRepo);
    }
  }

  return errors;
}

/** Validate and return a deep clone of an operations-contribution/5 object. */
export function validateSettlement007Contribution(obj, scenario, expectedScenarioSha256) {
  const errors = collectSettlement007ContributionErrors(obj, scenario, expectedScenarioSha256);
  if (errors.length) {
    throw new RangeError(`Invalid operations-contribution/5: ${errors.join('; ')}`);
  }
  return structuredClone(obj);
}

/** Build bioprinting-workbench's canonical settlement-007 operations-contribution/5 object. */
export function buildSettlement007Contribution({
  scenario,
  scenarioSha256,
  generatedBy = SETTLEMENT_007_GENERATED_BY,
}) {
  const validScenario = validateSettlement007Scenario(scenario);
  if (typeof scenarioSha256 !== 'string' || !SHA256_RE.test(scenarioSha256)) {
    throw new TypeError('scenarioSha256 must be a 64-char lowercase hex digest');
  }

  const crewedSites = [...BIO_LAB_CREWED_SITE_IDS];

  const tasks = [
    {
      task_id: `${SETTLEMENT_REPO}:printer-prep-nozzle-cleaning`,
      title: 'Bioprinter stage prep, cartridge seating, and nozzle cleaning',
      zone_id: SETTLEMENT_ZONE_ID,
      site_ids: [...crewedSites],
      required_skills: ['fine_manipulation_bench'],
      safety_class: 'S1_supervised_low_risk',
      hours_per_week: '5',
      status: 'declared_assumption',
      source_ref: 'src/settlement-multisite.js',
      longevity_hallmarks: ['stem_cell_exhaustion'],
    },
    {
      task_id: `${SETTLEMENT_REPO}:bioink-handling`,
      title: 'Aseptic bioink preparation, cartridge loading, and laminar-hood handling',
      zone_id: SETTLEMENT_ZONE_ID,
      site_ids: [...crewedSites],
      required_skills: ['sterile_technique'],
      safety_class: 'S3_crew_judgement_only',
      hours_per_week: '6',
      status: 'declared_assumption',
      source_ref: 'src/procedure.js',
      longevity_hallmarks: ['stem_cell_exhaustion'],
    },
    {
      task_id: `${SETTLEMENT_REPO}:printed-construct-imaging`,
      title: 'Inverted-microscope imaging and geometry QC of printed constructs',
      zone_id: SETTLEMENT_ZONE_ID,
      site_ids: [...crewedSites],
      required_skills: ['instrument_operation'],
      safety_class: 'S1_supervised_low_risk',
      hours_per_week: '4',
      status: 'declared_assumption',
      source_ref: 'docs/LAB_FABRICATION_CONTEXT.md',
      longevity_hallmarks: ['stem_cell_exhaustion'],
    },
    {
      task_id: `${SETTLEMENT_REPO}:deep-space-krogh-slab-transport-comparison`,
      title:
        'In-silico microgravity Krogh-cylinder and 1D slab / 3D box oxygen-transport boundary comparison (software-only)',
      zone_id: SETTLEMENT_ZONE_ID,
      site_ids: [DEEP_SPACE_SITE_ID],
      required_skills: ['data_review_evidence'],
      safety_class: 'S0_software_only',
      hours_per_week: '1.5',
      status: 'declared_assumption',
      source_ref: 'src/vascular-supply.js',
      longevity_hallmarks: ['stem_cell_exhaustion'],
    },
  ];

  const longevityLinks = [
    {
      link_id: `${SETTLEMENT_REPO}:krogh-slab-vascular-diffusion-model`,
      hallmarks: ['stem_cell_exhaustion'],
      approach: 'tissue_engineering',
      evidence_level: 'in_silico_model',
      evidence_depth: 'in_silico_or_synthetic_only',
      owner_review_status: 'not_applicable_synthetic_or_curriculum',
      description:
        'Synthetic in-silico Krogh-cylinder (src/vascular-supply.js), 1D slab (src/oxygen.js, ' +
        'src/oxygen-handoff.js), and 3D box (src/oxygen3d.js) oxygen-diffusion plus construct ' +
        'filament-geometry and laminar capillary nozzle-shear (src/nozzle-shear.js) models ' +
        'illustrating mass-transport spacing constraints for tissue-engineering scaffolds. ' +
        'Purely synthetic model arithmetic; not biologically calibrated and claims no tissue viability or printability.',
      source_ref: 'src/vascular-supply.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:vascular-diffusion-construct-literature`,
      hallmarks: ['stem_cell_exhaustion'],
      approach: 'tissue_engineering',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      description:
        'Cited open-access literature context from four fetched sources (Mansouri & Leipzig 2021; ' +
        'Seymour et al. 2022; Yeo et al. 2023; Zhang et al. 2025; verbatim audit in ' +
        'docs/vascular-supply-audit.json) on the 100-200 micrometer oxygen diffusion teaching band, ' +
        'extrusion channel resolution limits (100-300 micrometer channels versus 10-50 micrometer ' +
        'capillaries), and construct-scale modeling boundaries (docs/VASCULAR_SUPPLY.md, ' +
        'src/vascular-supply.js). Evidence-only reference context; no biological or organismal outcome is claimed.',
      source_ref: 'docs/VASCULAR_SUPPLY.md',
    },
    {
      link_id: `${SETTLEMENT_REPO}:culture-senescence-and-senolytic-limits`,
      hallmarks: ['cellular_senescence'],
      approach: 'in_vitro_models',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      description:
        'Agent-read literature bounds on culture replicative senescence and senolytic translation ' +
        'limits: Sturm et al. (2019, doi:10.1080/15592294.2019.1626651, PMC6691995; ' +
        'src/cell-evidence.js claim fibroblast-senescence; docs/cell-evidence-audit.json) documents ' +
        'primary human dermal fibroblast growth slowing to a replicative-senescence plateau, paired ' +
        'with senolytic-review-2026 (2026, doi:10.1080/14728222.2026.2738910, PMID 42775553; ' +
        'src/geroscience-evidence.js claim senolytics-translation-limits; ' +
        'docs/geroscience-evidence-audit.json, abstract-only reading) noting aging-versus-tumor ' +
        'model divergence, proliferative-recovery and beneficial senescent-cell off-target risks, ' +
        'compound adverse effects, and the absence of validated clinical trial designs. Evidence-only ' +
        'constraints; no senolytic dosing, therapy, or human efficacy is claimed.',
      source_ref: 'src/cell-evidence.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:mtor-rapamycin-mouse-boundary`,
      hallmarks: ['deregulated_nutrient_sensing'],
      approach: 'pharmacological',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      description:
        'Agent-run abstract-only reading of Harrison et al. (2009, doi:10.1038/nature08221, ' +
        'PMID 19587680; src/geroscience-evidence.js source rapamycin-2009, claim ' +
        'rapamycin-lifespan-mice; docs/geroscience-evidence-audit.json) reporting late-life ' +
        'rapamycin mTOR-pathway inhibition extending median and maximal lifespan in genetically ' +
        'heterogeneous mice across three independent test sites (14% female and 9% male increase at ' +
        'the 90%-mortality point), while leaving open cancer postponement versus aging-mechanism ' +
        'retardation. Strictly mouse-only scope and abstract-only agent reading (conservatively ' +
        'graded E1_in_vitro_or_correlative pending full-text and owner S3 adjudication); no human ' +
        'healthspan, lifespan, safety, or dosing claim is made.',
      source_ref: 'src/geroscience-evidence.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:methylation-clock-and-reprogramming-limits`,
      hallmarks: ['epigenetic_alterations'],
      approach: 'in_vitro_models',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      description:
        'Species-separated literature context on DNA methylation dynamics and partial ' +
        'reprogramming boundaries: Sturm et al. (2019, doi:10.1080/15592294.2019.1626651, ' +
        'PMC6691995; src/cell-evidence.js; docs/cell-evidence-audit.json) on accelerated ' +
        'methylation signatures in cultured human fibroblasts; Horvath (2013, ' +
        'doi:10.1186/gb-2013-14-10-r115, PMID 24138928; src/geroscience-evidence.js claim ' +
        'methylation-age-clock; docs/geroscience-evidence-audit.json, abstract-only reading) on a ' +
        'correlational multi-tissue DNA methylation age predictor; and Ocampo et al. (2016, ' +
        'doi:10.1016/j.cell.2016.11.052, PMID 27984723; src/aging-evidence.js claims ' +
        'reprogramming-in-vitro-age and reprogramming-in-vivo-mouse; docs/aging-evidence-audit.json, ' +
        'abstract-only reading) on mouse-only cyclic OSKM expression while noting full reprogramming ' +
        'erases cell identity. Epigenetic clocks are correlational readouts and do not demonstrate ' +
        'functional rejuvenation; mouse findings are never transferred to human outcomes.',
      source_ref: 'src/aging-evidence.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:oxygen-diffusion-cross-geometry-boundary`,
      hallmarks: ['mitochondrial_dysfunction'],
      approach: 'in_vitro_models',
      evidence_level: 'in_silico_model',
      evidence_depth: 'in_silico_or_synthetic_only',
      owner_review_status: 'not_applicable_synthetic_or_curriculum',
      description:
        'Purely synthetic in-silico oxygen-transport boundary comparison coupling 1D slab ' +
        '(src/oxygen.js), 3D box (src/oxygen3d.js), and Krogh-cylinder (src/vascular-supply.js) ' +
        'models with the deterministic cross-geometry normalized shape comparator ' +
        `(src/oxygen-handoff-compare.js) against the self-contained vendored sphere fixture ${VENDORED_SPHERE_FIXTURE_PATH} ` +
        `(SHA-256 ${VENDORED_SPHERE_FIXTURE_SHA256}; geometriesEquivalent=false, ` +
        'biologicallyCalibrated=false, thresholdNotHypoxia=true). Cleanly separated from empirical ' +
        'NAD+ literature (bioprinting-workbench:nad-precursor-translation-limits). Purely synthetic ' +
        'transport arithmetic; no mitochondrial bioenergetics simulation, hypoxia calibration, ' +
        'tissue viability, or printability is claimed.',
      source_ref: 'src/oxygen-handoff-compare.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:nad-precursor-translation-limits`,
      hallmarks: ['mitochondrial_dysfunction'],
      approach: 'pharmacological',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      description:
        'Agent-run abstract-only reading of nad-review-2026 (2026, ' +
        'doi:10.2174/0113895575469704260805105227, PMID 42669985; src/geroscience-evidence.js ' +
        'source nad-review-2026, claim nad-precursor-limits; verbatim abstract audit in ' +
        'docs/geroscience-evidence-audit.json) noting that narrative review literature links aging ' +
        'NAD+ depletion to mitochondrial dysfunction and metabolic/inflammatory alterations while ' +
        'human translation of NAD+ precursors (NMN, NR) faces pharmacokinetic instability, ' +
        'tissue-specific bioavailability constraints, and variable clinical responses. Cleanly ' +
        'separated from synthetic oxygen-diffusion comparisons; conservatively graded ' +
        'E1_in_vitro_or_correlative pending full-text and owner S3 review with no supplementation, ' +
        'dosing, or clinical benefit claimed.',
      source_ref: 'src/geroscience-evidence.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:hpsc-genomic-instability-selection-audit`,
      hallmarks: ['genomic_instability'],
      approach: 'in_vitro_models',
      evidence_level: 'literature_evidence_only',
      evidence_depth: 'E1_in_vitro_or_correlative',
      owner_review_status: 'pending',
      description:
        'Primary-text open-access audit of hPSC culture genomic instability, variant selection, ' +
        'and somatic mosaicism boundaries across src/genome-restore.js, src/cell-evidence.js, ' +
        'docs/genome-restore-audit.json, docs/cell-evidence-audit.json, and ' +
        'docs/method-recipes-audit.json: Merkle et al. (2017, ' +
        'doi:10.1038/nature22312, PMC5427175) on TP53-mutant clone expansion across hPSC passages; ' +
        'Halliwell et al. (2020, doi:10.1016/j.stemcr.2020.04.004, PMC7355123) on culture ' +
        'nucleoside supplementation reducing replication-stress markers without reversing existing ' +
        'mutations; Kurashima et al. (2024, EMBO Reports, doi:10.1038/s44319-024-00207-5, ' +
        'PMC11387781) on mouse ES fork-acceleration miscoordination (adverse finding) and ' +
        'single-line human iPSC nuance; and Waldvogel et al. (2024, ' +
        'doi:10.1038/s41576-024-00715-z, PMC11408116) on post-zygotic clonal mosaicism showing no ' +
        'single original genome exists to write back (periodic write-back remains theory-only). ' +
        'Evidence-only reference context; no mutation-reversal, cancer-prevention, or graft-safety ' +
        'claim is made.',
      source_ref: 'src/genome-restore.js',
    },
  ];

  const virtualCellToolHooks = VIRTUAL_CELL_FIXTURE_SPECS.map(spec => ({
    hook_id: `${SETTLEMENT_REPO}:vc-hook-${spec.modelFamily}`,
    model_family: spec.modelFamily,
    modality: spec.modality,
    adapter_status: 'offline_dry_run_fixture',
    evidence_depth_cap: VIRTUAL_CELL_EVIDENCE_DEPTH_CAP,
    wet_lab_validation_required: true,
    clinical_or_therapeutic_authorized: false,
    source_ref: spec.repoRelPath,
    notes: spec.hookNotes,
  }));

  const gates = [
    'BG-001..015 remain UNRESOLVED (human authority required; no robotics, fabrication, or construction release authorized).',
    'Sustainability remains not_assessed across all 9 settlement-007 sites.',
    'deep-space-ship remains in comparative_transit_ledger operations bookkeeping via frozen 5/5 synthetic ledgers in habitat-resource-sandbox examples/settlement-004/deep-space-ship-ledgers-v2.json, with physical_flight_ready=false and habitability_assessed=false; bioprinting-workbench scopes deep-space-ship to a software-only S0_software_only in-silico transport boundary comparison with no wet-lab or flight fabrication.',
    `bioprinting-workbench is the sole active bio-lab repository in settlement-007 (open-perfusion-rig, organoid-oxygen-lab, and organoid-phenotyping remain retired read-only in scenario.retired_repos and removed from live dependencies); cross-geometry oxygen comparison uses the self-contained vendored sphere fixture ${VENDORED_SPHERE_FIXTURE_PATH} (SHA-256 ${VENDORED_SPHERE_FIXTURE_SHA256}), inert SHA-256 custody receipts live in src/custody-receipt.js (robotActuationAuthorized=false, humanReviewRequired=true), and the open-construction-equipment bench bridge remains link-only in docs/LAB_FABRICATION_CONTEXT.md.`,
    'All weekly bio-lab task hours, safety-class assignments, and 8 longevity_links (6 E1_in_vitro_or_correlative literature entries with owner_review_status=pending plus 2 in_silico_or_synthetic_only entries with owner_review_status=not_applicable_synthetic_or_curriculum; 0 E4) are synthetic illustrative R0 declared assumptions or agent-read evidence-only references; no flight, biological validation, tissue viability, printability, sterility, wet-lab protocol, therapeutic, or physical fabrication readiness is claimed.',
    `All 4 virtual_cell_tool_hooks (luna, cellgemma, arc-state-st, arc-stack) carry adapter_status='offline_dry_run_fixture', evidence_depth_cap='in_silico_or_synthetic_only', wet_lab_validation_required=true, and clinical_or_therapeutic_authorized=false, pointing to schema-validated dry-run fixtures packaged in ${VIRTUAL_CELL_EXCHANGE_BUNDLE_PATH} (bioprinting-workbench/research-exchange/1, status=unsupported-foreign, sourceClass=synthetic-fixture, reviewState=unreviewed, publicationReviewStatus=not-approved, claimsTissueViability=false, claimsPrintability=false) and never elevating empirical E1-E4 longevity_links.`,
  ];

  const dependencies = [
    {
      on_repo: 'artificial-womb-models',
      reason:
        'Cross-zone perfusion-architecture and oxygen-transport literature boundary alignment (synthetic conceptual boundary only; no shared hardware, clinical claim, or fluid-path validation).',
    },
    {
      on_repo: 'base-editing-evidence',
      reason:
        'Shared locus-level genome-editing evidence boundary alignment alongside src/genome-restore.js (genomic-instability and mosaicism limits; no whole-genome write-back or clinical feasibility claimed).',
    },
    {
      on_repo: 'habitat-resource-sandbox',
      reason:
        'Canonical settlement-007 operations scenario contract (settlement-operations-scenario/5, primary tie-break policy prefer_non_humanoid_stationary_first, virtual_cell_adapter_statuses vocabulary), crew capacity baselines across crewed bio-lab sites and comparative deep-space-ship transit ledgers, retired_repos audit lineage, and Phase 3 cross-zone allocation.',
    },
    {
      on_repo: 'humanoid-robotics',
      reason:
        'Supervised S1 benchtop tending assistance for printer prep, nozzle cleaning, and construct imaging (subject to unresolved BG-001..015 gates; bioink handling remains S3 crew-only, and inert SHA-256 custody receipts in src/custody-receipt.js keep robotActuationAuthorized=false).',
    },
    {
      on_repo: 'open-construction-equipment',
      reason:
        'Link-only BUNKER-01 concept-register vocabulary bridge (RI-015/BW-015, RI-019/BW-019, RI-020/BW-020) documented in docs/LAB_FABRICATION_CONTEXT.md with unresolved gates BG-009, BG-010, and BG-012 (provenance reference only; no fabrication or construction release).',
    },
    {
      on_repo: 'regen-workbench',
      reason:
        'Cross-language Research Exchange adapter parity (bioprinting-workbench/research-exchange/1 in tools/bioprint_exchange.py) and offline virtual-cell dry-run request schema validation (tools/regen_virtual_cells.py and tools/regen_cellgemma.py for luna, cellgemma, arc-state-st, and arc-stack) keeping all virtual-cell hooks strictly in_silico_or_synthetic_only and unsupported-foreign.',
    },
    {
      on_repo: 'uniStemCourseSimulators',
      reason:
        'Complementary STEM educational training context for bio-lab instrument literacy, sterile-hood concepts, and mass-transport teaching models (curriculum-only boundary; not wet-lab certification).',
    },
  ];

  const contribution = canonicalizeSettlement007Contribution({
    schema: SETTLEMENT_007_CONTRIBUTION_SCHEMA,
    scenario_id: validScenario.scenario_id,
    scenario_sha256: scenarioSha256,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    generated_by: generatedBy,
    disclaimer: SETTLEMENT_007_DISCLAIMER,
    tasks,
    capabilities: [],
    longevity_links: longevityLinks,
    longevity_note: SETTLEMENT_007_LONGEVITY_NOTE,
    virtual_cell_tool_hooks: virtualCellToolHooks,
    gates,
    dependencies,
  });

  return validateSettlement007Contribution(contribution, validScenario, scenarioSha256);
}

/** Validate, canonicalize, and serialize an operations-contribution/5 object to UTF-8 LF JSON. */
export function serializeSettlement007Contribution(contribution, scenario, expectedScenarioSha256) {
  const valid = validateSettlement007Contribution(contribution, scenario, expectedScenarioSha256);
  return canonicalSettlementJson(canonicalizeSettlement007Contribution(valid));
}
