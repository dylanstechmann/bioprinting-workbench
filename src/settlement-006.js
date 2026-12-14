// Synthetic settlement-006 Operations, Longevity & Owner-S3 Worksheet builder,
// validator, Research Desk virtual-cell reference hooks, and canonical JSON
// serializer for bioprinting-workbench (sole active repo in zone: bio-lab).
//
// Personal hobby and learning project developed with AI assistance. All weekly
// task hours, safety-class assignments, deep-space-ship in-silico transport
// comparisons, 8 longevity_links (6 pending empirical E1_in_vitro_or_correlative
// links + 2 not_applicable_synthetic_or_curriculum in_silico_or_synthetic_only
// links; 0 E4), non-authorizing owner-s3-adjudication-worksheet/1 packets, and
// exploratory virtual-cell Research Desk reference hooks are synthetic,
// illustrative, and evidence-only. Retired bio-lab repos (open-perfusion-rig,
// organoid-oxygen-lab, organoid-phenotyping) are recorded read-only in
// scenario.retired_repos and excluded from live dependencies. No flight,
// clinical, therapeutic, tissue viability, printability, biological
// calibration, sterility, wet-lab protocol, or physical fabrication readiness
// is claimed. BG-001..015 remain UNRESOLVED, sustainability remains
// not_assessed, physical_flight_ready remains false, and habitability_assessed
// remains false.
import {
  SETTLEMENT_REPO,
  SETTLEMENT_ZONE_ID,
  canonicalSettlementJson,
} from './settlement-contribution.js';
import { BIO_LAB_CREWED_SITE_IDS } from './settlement-operations.js';

export { BIO_LAB_CREWED_SITE_IDS };
export const DEEP_SPACE_SITE_ID = 'deep-space-ship';

export const SETTLEMENT_006_SCENARIO_SCHEMA = 'settlement-operations-scenario/4';
export const SETTLEMENT_006_CONTRIBUTION_SCHEMA = 'operations-contribution/4';
export const SETTLEMENT_006_WORKSHEET_SCHEMA = 'owner-s3-adjudication-worksheet/1';
export const SETTLEMENT_006_SCENARIO_ID = 'settlement-006';
export const SETTLEMENT_006_HORIZON = 'week';
export const SETTLEMENT_006_SCENARIO_SHA256 =
  'ede4fbba0218b1fc2a05c4cf329e0730f952c81094161a45395d13ed16e92ff8';

export const SETTLEMENT_006_ALLOCATION_TIE_BREAK_MODES = Object.freeze([
  'prefer_non_humanoid_stationary_first',
  'retain_baseline_non_humanoid',
  'standard',
]);
export const SETTLEMENT_006_PRIMARY_TIE_BREAK_MODE = 'prefer_non_humanoid_stationary_first';
export const SETTLEMENT_006_LEGACY_COMPARISON_TIE_BREAK_MODE = 'standard';

export const SETTLEMENT_006_GENERATED_BY =
  'node scripts/emit-settlement-006.mjs --out examples/settlement-006/operations-contribution.json --worksheet-out examples/settlement-006/owner-s3-worksheet.json';
export const SETTLEMENT_006_CONTRIBUTION_PATH =
  'examples/settlement-006/operations-contribution.json';
export const SETTLEMENT_006_WORKSHEET_PATH =
  'examples/settlement-006/owner-s3-worksheet.json';

export const VENDORED_SPHERE_FIXTURE_PATH =
  'tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json';
export const VENDORED_SPHERE_FIXTURE_SHA256 =
  '5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55';

export const EMPIRICAL_AUDIT_RECEIPT_PATHS = Object.freeze([
  'docs/aging-evidence-audit.json',
  'docs/cell-evidence-audit.json',
  'docs/genome-restore-audit.json',
  'docs/geroscience-evidence-audit.json',
  'docs/method-recipes-audit.json',
  'docs/vascular-supply-audit.json',
]);

export const RESEARCH_EXCHANGE_SCHEMA = 'bioprinting-workbench/research-exchange/1';
export const VIRTUAL_CELL_HOOKS_SCHEMA =
  'bioprinting-workbench/virtual-cell-research-exchange-hooks/1';

/** Pure-data, scanClaims-clean reference hooks describing external exploratory
 * spatial-prior and virtual-cell perturbation screening tools exchanged via
 * bioprinting-workbench/research-exchange/1 as unsupported-foreign metadata.
 * Strictly in_silico_or_synthetic_only with zero claim of tissue viability,
 * printability, vascular patency, or biological calibration. */
export const VIRTUAL_CELL_RESEARCH_EXCHANGE_HOOKS = Object.freeze({
  schema: VIRTUAL_CELL_HOOKS_SCHEMA,
  exchangeSchema: RESEARCH_EXCHANGE_SCHEMA,
  scenarioId: SETTLEMENT_006_SCENARIO_ID,
  repo: SETTLEMENT_REPO,
  zoneId: SETTLEMENT_ZONE_ID,
  evidenceLevel: 'in_silico_model',
  evidenceDepth: 'in_silico_or_synthetic_only',
  ownerReviewStatus: 'not_applicable_synthetic_or_curriculum',
  foreignModelRunStatus: 'unsupported-foreign',
  publicationReviewStatus: 'not-approved',
  claimsTissueViability: false,
  claimsPrintability: false,
  claimsBiologicalCalibration: false,
  claimsWetLabProtocol: false,
  disclaimer:
    'Exploratory Research Desk reference metadata only (schema bioprinting-workbench/research-exchange/1). ' +
    'The offline workbench never executes external model weights, never overlays foreign model outputs ' +
    'onto physics solvers, and makes zero claim of tissue viability, printability, vascular patency, ' +
    'sterility, or biological calibration. All listed tools stay in_silico_or_synthetic_only and ' +
    'unsupported-foreign until explicit human wet-lab validation exists.',
  tools: Object.freeze([
    Object.freeze({
      id: 'luna-epfl-mlbio',
      name: 'LUNA (EPFL MLBio)',
      category: 'spatial_tissue_architecture_prior',
      role: '2D/3D spatial tissue architecture reconstruction priors for exploratory construct-layout hypotheses exchanged through Research Desk bundles.',
      exchangeContract: RESEARCH_EXCHANGE_SCHEMA,
      evidenceDepth: 'in_silico_or_synthetic_only',
      ownerReviewStatus: 'not_applicable_synthetic_or_curriculum',
      workbenchHandling:
        'Retained read-only as unsupported-foreign modelRun metadata in Research Exchange bundles; never executed in-browser and never substituted for oxygen-diffusion or nozzle-shear calculations.',
      claimLimits: Object.freeze([
        'Zero claim of tissue viability, cell survival, or printability.',
        'Spatial reconstruction priors are in-silico hypotheses, not calibrated bioink rheology, vascular patency, or wet-lab protocols.',
      ]),
    }),
    Object.freeze({
      id: 'cellgemma',
      name: 'CellGemma',
      category: 'virtual_cell_perturbation_screening',
      role: 'Exploratory single-cell and transcriptomic perturbation representation screening for Research Desk hypothesis triage.',
      exchangeContract: RESEARCH_EXCHANGE_SCHEMA,
      evidenceDepth: 'in_silico_or_synthetic_only',
      ownerReviewStatus: 'not_applicable_synthetic_or_curriculum',
      workbenchHandling:
        'Retained read-only as unsupported-foreign modelRun metadata in Research Exchange bundles with publicationReviewStatus=not-approved.',
      claimLimits: Object.freeze([
        'Zero claim of tissue viability, cell-fate fidelity, or printability.',
        'In-silico perturbation scores never upgrade literature evidence_depth or substitute for empirical assays.',
      ]),
    }),
    Object.freeze({
      id: 'arc-state-st-se',
      name: 'Arc State ST/SE',
      category: 'virtual_cell_perturbation_screening',
      role: 'Exploratory single-cell perturbation state-transition (ST) and state-embedding (SE) screening exchanged as foreign Research Desk metadata.',
      exchangeContract: RESEARCH_EXCHANGE_SCHEMA,
      evidenceDepth: 'in_silico_or_synthetic_only',
      ownerReviewStatus: 'not_applicable_synthetic_or_curriculum',
      workbenchHandling:
        'Retained read-only as unsupported-foreign modelRun metadata in Research Exchange bundles; never auto-applied to workbench controls or catalogs.',
      claimLimits: Object.freeze([
        'Zero claim of tissue viability, differentiation efficiency, or printability.',
        'Exploratory virtual-cell transition predictions are strictly in_silico_or_synthetic_only.',
      ]),
    }),
    Object.freeze({
      id: 'arc-stack',
      name: 'Arc Stack',
      category: 'virtual_cell_perturbation_screening',
      role: 'Exploratory stacked multi-context virtual-cell perturbation screening exchanged via local Research Desk bundles.',
      exchangeContract: RESEARCH_EXCHANGE_SCHEMA,
      evidenceDepth: 'in_silico_or_synthetic_only',
      ownerReviewStatus: 'not_applicable_synthetic_or_curriculum',
      workbenchHandling:
        'Retained read-only as unsupported-foreign modelRun metadata in Research Exchange bundles with publicationReviewStatus=not-approved.',
      claimLimits: Object.freeze([
        'Zero claim of tissue viability, printability, or biological calibration.',
        'Exploratory computational screening only; requires independent experimental verification before any empirical claim.',
      ]),
    }),
  ]),
});

/** Return a deep clone of the exploratory virtual-cell Research Exchange reference hooks. */
export function getVirtualCellResearchExchangeHooks() {
  return structuredClone(VIRTUAL_CELL_RESEARCH_EXCHANGE_HOOKS);
}

export const SETTLEMENT_006_DISCLAIMER =
  'AI-assisted personal hobby and learning operations, longevity, and owner-S3 adjudication ' +
  'contribution for bioprinting-workbench (settlement-006, sole active repository in zone bio-lab ' +
  'across the 14-repo active portfolio, primary tie-break policy ' +
  'prefer_non_humanoid_stationary_first). All weekly lab task hours, safety-class assignments, ' +
  'deep-space-ship in-silico boundary-comparison runs, and 8 longevity_links (6 pending ' +
  'empirical E1_in_vitro_or_correlative links after cleanly splitting ' +
  'nad-precursor-translation-limits from oxygen-diffusion-cross-geometry-boundary, plus 2 ' +
  'in_silico_or_synthetic_only links with owner_review_status=not_applicable_synthetic_or_curriculum; ' +
  '0 E4) are synthetic, illustrative, and evidence-only. Paired with non-authorizing ' +
  'examples/settlement-006/owner-s3-worksheet.json (owner-s3-adjudication-worksheet/1) and ' +
  'in_silico_or_synthetic_only Research Desk reference hooks (bioprinting-workbench/research-exchange/1; ' +
  'LUNA EPFL MLBio, CellGemma, Arc State ST/SE, Arc Stack; zero claim of tissue viability or ' +
  'printability). Retired bio-lab repositories (open-perfusion-rig, organoid-oxygen-lab, ' +
  'organoid-phenotyping) remain recorded read-only in scenario.retired_repos and excluded from ' +
  'live dependencies. BG-001..015 remain UNRESOLVED, sustainability remains not_assessed, ' +
  'physical_flight_ready remains false, and habitability_assessed remains false. No flight, ' +
  'clinical, therapeutic, biological calibration, sterility, wet-lab protocol, or physical ' +
  'fabrication readiness is claimed.';

export const SETTLEMENT_006_LONGEVITY_NOTE =
  'Non-clinical scope note: as the sole active bio-lab repository in settlement-006, ' +
  'bioprinting-workbench separates synthetic mass-transport arithmetic from empirical literature ' +
  'by splitting the former settlement-005 combined oxygen/NAD entry into ' +
  'bioprinting-workbench:oxygen-diffusion-cross-geometry-boundary (in_silico_or_synthetic_only, ' +
  'owner_review_status=not_applicable_synthetic_or_curriculum, vendored sphere fixture SHA-256 ' +
  '5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55) and ' +
  'bioprinting-workbench:nad-precursor-translation-limits (E1_in_vitro_or_correlative, ' +
  'owner_review_status=pending, citing nad-review-2026 / PMID 42669985 in ' +
  'src/geroscience-evidence.js). Across 8 longevity_links (6 E1_in_vitro_or_correlative with ' +
  'owner_review_status=pending covered by non-authorizing ' +
  'examples/settlement-006/owner-s3-worksheet.json, plus 2 in_silico_or_synthetic_only with ' +
  'owner_review_status=not_applicable_synthetic_or_curriculum; 0 E4), no biological calibration, ' +
  'tissue viability, printability, sterility, wet-lab protocol, human rejuvenation, or physical ' +
  'fabrication readiness is claimed.';

export const VALID_SETTLEMENT_006_SITE_TIERS = Object.freeze([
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
const CANONICAL_TIE_BREAK_SET = new Set(SETTLEMENT_006_ALLOCATION_TIE_BREAK_MODES);

const FORBIDDEN_HOST_PREFIX = ['', 'workspace', ''].join('/');
const FORBIDDEN_HOST_EXACT = ['', 'workspace'].join('/');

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
]);
const REQUIRED_BASE_SCENARIO_KEYS = Object.freeze([
  'scenario_id',
  'scenario_path',
  'scenario_bytes',
  'sha256',
  'allocation_path',
  'allocation_bytes',
  'allocation_sha256',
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

const REQUIRED_WORKSHEET_KEYS = Object.freeze([
  'schema_version',
  'scenario_id',
  'repo',
  'authorizing',
  'human_adjudication_required',
  'agent_self_sign_forbidden',
  'links',
]);
const OPTIONAL_WORKSHEET_KEYS = Object.freeze([
  'scenario_sha256',
  'zone_id',
  'generated_by',
  'disclaimer',
  'gates',
  'instructions',
  'notes',
  'summary',
  'source_contribution_path',
  'source_contribution_sha256',
  'source_contribution_bytes',
]);
const REQUIRED_WORKSHEET_LINK_KEYS = Object.freeze([
  'link_id',
  'repo',
  'hallmarks',
  'current_evidence_tier',
  'current_owner_review_status',
  'proposed_owner_decision',
  'reviewer_identity',
  'review_date_utc',
  'full_text_checked',
  'source_refs',
  'receipt_pins',
  'falsification_criteria',
  'claim_limits',
  'priority_rank',
]);
const OPTIONAL_WORKSHEET_LINK_KEYS = Object.freeze([
  'approach',
  'evidence_level',
  'description',
  'target_claim',
  'open_questions',
  'adjudication_options',
  'citations',
  'pmids',
  'dois',
  'notes',
]);
const REQUIRED_RECEIPT_PIN_KEYS = Object.freeze(['path', 'sha256', 'bytes']);
const OPTIONAL_RECEIPT_PIN_KEYS = Object.freeze(['note']);

const SHA256_RE = /^[0-9a-f]{64}$/;
const NONNEG_DECIMAL_RE = /^[0-9]+(?:\.[0-9]{1,6})?$/;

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

/** Validate a settlement-operations-scenario/4 object and return an array of error strings. */
export function collectSettlement006ScenarioErrors(obj) {
  const errors = [];
  if (!isPlainObject(obj)) return ['scenario root must be a JSON object'];

  checkExactKeys(obj, REQUIRED_SCENARIO_KEYS, 'scenario', errors);
  checkNoWorkspacePaths(obj, 'scenario', errors);
  if (obj.schema !== SETTLEMENT_006_SCENARIO_SCHEMA) {
    errors.push(`scenario.schema must be ${JSON.stringify(SETTLEMENT_006_SCENARIO_SCHEMA)}`);
  }
  if (obj.scenario_id !== SETTLEMENT_006_SCENARIO_ID) {
    errors.push(`scenario.scenario_id must be ${JSON.stringify(SETTLEMENT_006_SCENARIO_ID)}`);
  }
  if (obj.horizon !== SETTLEMENT_006_HORIZON) {
    errors.push(`scenario.horizon must be ${JSON.stringify(SETTLEMENT_006_HORIZON)}`);
  }

  const tieModes = validateVocabList(
    obj.allocation_tie_break_modes,
    'scenario.allocation_tie_break_modes',
    errors,
  );
  if (tieModes.size > 0 && !setsEqual(tieModes, CANONICAL_TIE_BREAK_SET)) {
    errors.push('scenario.allocation_tie_break_modes must match canonical tie-break policy vocabulary');
  }
  if (obj.primary_tie_break_mode !== SETTLEMENT_006_PRIMARY_TIE_BREAK_MODE) {
    errors.push(
      `scenario.primary_tie_break_mode must be ${JSON.stringify(SETTLEMENT_006_PRIMARY_TIE_BREAK_MODE)}`,
    );
  }
  if (obj.legacy_comparison_tie_break_mode !== SETTLEMENT_006_LEGACY_COMPARISON_TIE_BREAK_MODE) {
    errors.push(
      `scenario.legacy_comparison_tie_break_mode must be ${JSON.stringify(SETTLEMENT_006_LEGACY_COMPARISON_TIE_BREAK_MODE)}`,
    );
  }

  if (!isPlainObject(obj.base_scenario)) {
    errors.push('scenario.base_scenario must be an object');
  } else {
    checkExactKeys(
      obj.base_scenario,
      REQUIRED_BASE_SCENARIO_KEYS,
      'scenario.base_scenario',
      errors,
    );
    checkNonEmptyFields(obj.base_scenario, ['scenario_id'], 'scenario.base_scenario', errors);
    for (const pathKey of ['scenario_path', 'allocation_path', 'deep_space_ledgers_path']) {
      if (!isSafeRepoRelPath(obj.base_scenario[pathKey])) {
        errors.push(`scenario.base_scenario.${pathKey} must be a non-empty repo-relative POSIX path`);
      }
    }
    for (const bytesKey of ['scenario_bytes', 'allocation_bytes', 'deep_space_ledgers_bytes']) {
      if (!isPosInt(obj.base_scenario[bytesKey])) {
        errors.push(`scenario.base_scenario.${bytesKey} must be a positive integer`);
      }
    }
    for (const digestKey of ['sha256', 'allocation_sha256', 'deep_space_ledgers_sha256']) {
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
    if (!VALID_SETTLEMENT_006_SITE_TIERS.includes(site.tier)) {
      errors.push(`${sp}.tier must be one of ${VALID_SETTLEMENT_006_SITE_TIERS.join(', ')}`);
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
    if (
      typeof item.frozen_settlement_004_sha256 !== 'string' ||
      !SHA256_RE.test(item.frozen_settlement_004_sha256)
    ) {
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
  const zoneOverlap = [...seenRetired].filter(r => zoneRepos.has(r)).sort(codeUnitCompare);
  if (zoneOverlap.length > 0) {
    errors.push(`scenario.retired_repos must not appear in scenario.zones: ${zoneOverlap.join(', ')}`);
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
  ]) {
    const vals = validateVocabList(obj[field], `scenario.${field}`, errors);
    if (field === 'evidence_depth_grades' && vals.size > 0 && !setsEqual(vals, CANONICAL_DEPTH_SET)) {
      errors.push('scenario.evidence_depth_grades must match the canonical 7-tier evidence_depth vocabulary');
    }
    if (field === 'owner_review_statuses' && vals.size > 0 && !setsEqual(vals, CANONICAL_OWNER_REVIEW_SET)) {
      errors.push('scenario.owner_review_statuses must match the canonical owner_review_status vocabulary');
    }
  }

  return errors;
}

/** Validate and return a deep clone of a settlement-operations-scenario/4 object. */
export function validateSettlement006Scenario(obj) {
  const errors = collectSettlement006ScenarioErrors(obj);
  if (errors.length) {
    throw new RangeError(`Invalid settlement-operations-scenario/4: ${errors.join('; ')}`);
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

/** Return a deep-sorted canonical copy of an operations-contribution/4 object,
 * matching canonicalize_contribution in scripts/settlement_006_contract.py. */
export function canonicalizeSettlement006Contribution(obj) {
  if (!isPlainObject(obj)) throw new TypeError('contribution must be a plain object');
  const dependencies = (obj.dependencies || [])
    .map(dep => ({ ...dep }))
    .sort((a, b) => {
      const repoCmp = codeUnitCompare(String(a.on_repo ?? ''), String(b.on_repo ?? ''));
      if (repoCmp !== 0) return repoCmp;
      return codeUnitCompare(String(a.reason ?? ''), String(b.reason ?? ''));
    });

  return {
    ...obj,
    tasks: sortRecords(obj.tasks, 'task_id', ['site_ids', 'required_skills', 'longevity_hallmarks']),
    capabilities: sortRecords(obj.capabilities, 'capability_id', ['skills', 'site_ids']),
    longevity_links: sortRecords(obj.longevity_links, 'link_id', ['hallmarks']),
    gates: Array.isArray(obj.gates) ? [...obj.gates] : [],
    dependencies,
  };
}

/** Validate an operations-contribution/4 object against a validated scenario and SHA-256. */
export function collectSettlement006ContributionErrors(obj, scenario, expectedScenarioSha256) {
  const errors = [];
  if (!isPlainObject(obj)) return ['contribution root must be a JSON object'];

  const validScenario = validateSettlement006Scenario(scenario);
  if (typeof expectedScenarioSha256 !== 'string' || !SHA256_RE.test(expectedScenarioSha256)) {
    throw new TypeError('expectedScenarioSha256 must be a 64-char lowercase hex digest');
  }

  checkExactKeys(obj, REQUIRED_CONTRIBUTION_KEYS, 'contribution', errors);
  checkNoWorkspacePaths(obj, 'contribution', errors);
  if (obj.schema !== SETTLEMENT_006_CONTRIBUTION_SCHEMA) {
    errors.push(`schema must be ${JSON.stringify(SETTLEMENT_006_CONTRIBUTION_SCHEMA)}`);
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
  };

  const { repo, zone_id: zoneId } = obj;
  if (!isNonEmptyStr(repo) || !declared.repos.has(repo)) {
    if (typeof repo === 'string' && retiredRepoNames.has(repo)) {
      errors.push(
        `repo ${JSON.stringify(repo)} is a retired settlement-004 repo and cannot contribute to ${SETTLEMENT_006_SCENARIO_ID}`,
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
      errors.push(
        `${lp}: evidence_depth 'curriculum_only' is only allowed when approach is 'education_training'`,
      );
    }
    if (
      approach === 'education_training' &&
      declared.evidence_depth.has(evidenceDepth) &&
      evidenceDepth !== 'curriculum_only'
    ) {
      errors.push(
        `${lp}: approach 'education_training' must use evidence_depth 'curriculum_only', got ${JSON.stringify(evidenceDepth)}`,
      );
    }
    if (
      evidenceDepth === 'in_silico_or_synthetic_only' &&
      evidenceLevel !== 'in_silico_model' &&
      evidenceLevel !== 'synthetic_fixture'
    ) {
      errors.push(
        `${lp}: evidence_depth 'in_silico_or_synthetic_only' requires evidence_level 'in_silico_model' or 'synthetic_fixture', got ${JSON.stringify(evidenceLevel)}`,
      );
    }
    if (evidenceLevel === 'synthetic_fixture' && EMPIRICAL_DEPTH_SET.has(evidenceDepth)) {
      errors.push(
        `${lp}: evidence_level 'synthetic_fixture' cannot claim empirical evidence_depth ${JSON.stringify(evidenceDepth)}`,
      );
    }
    if (evidenceLevel === 'in_silico_model' && HIGH_EMPIRICAL_DEPTH_SET.has(evidenceDepth)) {
      errors.push(
        `${lp}: evidence_level 'in_silico_model' cannot claim empirical evidence_depth ${JSON.stringify(evidenceDepth)}`,
      );
    }
    if (evidenceDepth === 'E4_human_or_lifespan' && evidenceLevel !== 'literature_evidence_only') {
      errors.push(
        `${lp}: evidence_depth 'E4_human_or_lifespan' requires evidence_level 'literature_evidence_only', got ${JSON.stringify(evidenceLevel)}`,
      );
    }
    if (
      EMPIRICAL_DEPTH_SET.has(evidenceDepth) &&
      ownerReviewStatus === 'not_applicable_synthetic_or_curriculum'
    ) {
      errors.push(
        `${lp}: empirical evidence_depth ${JSON.stringify(evidenceDepth)} cannot use owner_review_status 'not_applicable_synthetic_or_curriculum'`,
      );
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

/** Validate and return a deep clone of an operations-contribution/4 object. */
export function validateSettlement006Contribution(obj, scenario, expectedScenarioSha256) {
  const errors = collectSettlement006ContributionErrors(obj, scenario, expectedScenarioSha256);
  if (errors.length) {
    throw new RangeError(`Invalid operations-contribution/4: ${errors.join('; ')}`);
  }
  return structuredClone(obj);
}

/** Validate an owner-s3-adjudication-worksheet/1 payload matching settlement_006_contract.py. */
export function collectSettlement006WorksheetErrors(payload, scenario) {
  const errors = [];
  if (!isPlainObject(payload)) return ['worksheet root must be a JSON object'];

  const validScenario = validateSettlement006Scenario(scenario);
  const activeRepos = new Set(validScenario.contributing_repos);
  const retiredRepos = new Set(validScenario.retired_repos.map(r => r.repo));
  const allowedHallmarks = new Set(validScenario.hallmarks);

  checkExactKeys(payload, REQUIRED_WORKSHEET_KEYS, 'worksheet', errors, OPTIONAL_WORKSHEET_KEYS);
  checkNoWorkspacePaths(payload, 'worksheet', errors);

  if (payload.schema_version !== SETTLEMENT_006_WORKSHEET_SCHEMA) {
    errors.push(`worksheet.schema_version must be ${JSON.stringify(SETTLEMENT_006_WORKSHEET_SCHEMA)}`);
  }
  if (payload.scenario_id !== SETTLEMENT_006_SCENARIO_ID) {
    errors.push(`worksheet.scenario_id must be ${JSON.stringify(SETTLEMENT_006_SCENARIO_ID)}`);
  }

  const repo = payload.repo;
  if (!isNonEmptyStr(repo) || !activeRepos.has(repo)) {
    if (typeof repo === 'string' && retiredRepos.has(repo)) {
      errors.push(`worksheet.repo ${JSON.stringify(repo)} is a retired settlement-004 repo`);
    } else {
      errors.push(`worksheet.repo ${JSON.stringify(repo)} is not in contributing_repos`);
    }
  }

  if (payload.authorizing !== false) {
    errors.push('worksheet.authorizing must be boolean false (non-authorizing)');
  }
  if (payload.human_adjudication_required !== true) {
    errors.push('worksheet.human_adjudication_required must be boolean true');
  }
  if (payload.agent_self_sign_forbidden !== true) {
    errors.push('worksheet.agent_self_sign_forbidden must be boolean true');
  }

  if (Object.hasOwn(payload, 'scenario_sha256')) {
    if (typeof payload.scenario_sha256 !== 'string' || !SHA256_RE.test(payload.scenario_sha256)) {
      errors.push('worksheet.scenario_sha256 must be a 64-char lowercase hex digest');
    }
  }
  if (Object.hasOwn(payload, 'source_contribution_path')) {
    validateSourceRef(payload.source_contribution_path, 'worksheet.source_contribution_path', errors);
  }
  if (Object.hasOwn(payload, 'source_contribution_sha256')) {
    if (
      typeof payload.source_contribution_sha256 !== 'string' ||
      !SHA256_RE.test(payload.source_contribution_sha256)
    ) {
      errors.push('worksheet.source_contribution_sha256 must be a 64-char lowercase hex digest');
    }
  }
  if (Object.hasOwn(payload, 'source_contribution_bytes') && !isPosInt(payload.source_contribution_bytes)) {
    errors.push('worksheet.source_contribution_bytes must be a positive integer');
  }

  const idPrefix = isNonEmptyStr(repo) ? `${repo}:` : null;
  const seenLinkIds = new Set();

  for (const [lp, link] of iterateObjectList(
    payload.links,
    'worksheet.links',
    REQUIRED_WORKSHEET_LINK_KEYS,
    errors,
    { allowEmpty: false, optional: OPTIONAL_WORKSHEET_LINK_KEYS },
  )) {
    validateUniqueId(link.link_id, `${lp}.link_id`, seenLinkIds, errors, idPrefix);
    if (link.repo !== repo) {
      errors.push(`${lp}.repo must equal worksheet.repo (${JSON.stringify(repo)})`);
    }
    validateDeclaredIdList(link.hallmarks, allowedHallmarks, `${lp}.hallmarks`, errors);

    if (link.current_evidence_tier === 'E4_human_or_lifespan') {
      errors.push(`${lp}.current_evidence_tier must never be 'E4_human_or_lifespan'`);
    } else if (!CANONICAL_DEPTH_SET.has(link.current_evidence_tier)) {
      errors.push(
        `${lp}.current_evidence_tier ${JSON.stringify(link.current_evidence_tier)} is not in EVIDENCE_DEPTH_GRADES`,
      );
    }

    if (link.current_owner_review_status !== 'pending') {
      errors.push(`${lp}.current_owner_review_status must be 'pending'`);
    }
    if (link.proposed_owner_decision !== null) {
      errors.push(`${lp}.proposed_owner_decision must be null`);
    }
    if (link.reviewer_identity !== null) {
      errors.push(`${lp}.reviewer_identity must be null`);
    }
    if (link.review_date_utc !== null) {
      errors.push(`${lp}.review_date_utc must be null`);
    }
    if (link.full_text_checked !== false) {
      errors.push(`${lp}.full_text_checked must be boolean false`);
    }

    if (!Array.isArray(link.source_refs) || link.source_refs.length === 0) {
      errors.push(`${lp}.source_refs must be a non-empty list`);
    } else {
      const seenRefs = new Set();
      for (let i = 0; i < link.source_refs.length; i++) {
        const sref = link.source_refs[i];
        validateSourceRef(sref, `${lp}.source_refs[${i}]`, errors);
        if (typeof sref === 'string') {
          if (seenRefs.has(sref)) errors.push(`${lp}.source_refs contains duplicate path ${JSON.stringify(sref)}`);
          seenRefs.add(sref);
        }
      }
    }

    const seenPinPaths = new Set();
    for (const [pp, pin] of iterateObjectList(
      link.receipt_pins,
      `${lp}.receipt_pins`,
      REQUIRED_RECEIPT_PIN_KEYS,
      errors,
      { allowEmpty: false, optional: OPTIONAL_RECEIPT_PIN_KEYS },
    )) {
      validateSourceRef(pin.path, `${pp}.path`, errors);
      if (typeof pin.path === 'string') {
        if (seenPinPaths.has(pin.path)) {
          errors.push(`${lp}.receipt_pins contains duplicate path ${JSON.stringify(pin.path)}`);
        }
        seenPinPaths.add(pin.path);
      }
      if (typeof pin.sha256 !== 'string' || !SHA256_RE.test(pin.sha256)) {
        errors.push(`${pp}.sha256 must be a 64-char lowercase hex digest`);
      }
      if (!isPosInt(pin.bytes)) {
        errors.push(`${pp}.bytes must be a positive integer`);
      }
    }

    for (const field of ['falsification_criteria', 'claim_limits']) {
      const items = link[field];
      if (!Array.isArray(items) || items.length === 0 || !items.every(isNonEmptyStr)) {
        errors.push(`${lp}.${field} must be a non-empty list of non-empty strings`);
      }
    }

    if (!isPosInt(link.priority_rank)) {
      errors.push(`${lp}.priority_rank must be an integer >= 1`);
    }
  }

  return errors;
}

/** Validate and return a deep clone of an owner-s3-adjudication-worksheet/1 payload. */
export function validateSettlement006OwnerS3Worksheet(payload, scenario) {
  const errors = collectSettlement006WorksheetErrors(payload, scenario);
  if (errors.length) {
    throw new RangeError(`Invalid owner-s3-adjudication-worksheet/1: ${errors.join('; ')}`);
  }
  return structuredClone(payload);
}

/** Build bioprinting-workbench's canonical settlement-006 operations-contribution/4 object. */
export function buildSettlement006Contribution({
  scenario,
  scenarioSha256,
  generatedBy = SETTLEMENT_006_GENERATED_BY,
}) {
  const validScenario = validateSettlement006Scenario(scenario);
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
        'biologicallyCalibrated=false, thresholdNotHypoxia=true). Cleanly separated in settlement-006 ' +
        'from empirical NAD+ literature (moved to bioprinting-workbench:nad-precursor-translation-limits). ' +
        'Purely synthetic transport arithmetic; no mitochondrial bioenergetics simulation, hypoxia ' +
        'calibration, tissue viability, or printability is claimed.',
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
        'separated in settlement-006 from synthetic oxygen-diffusion comparisons; conservatively ' +
        'graded E1_in_vitro_or_correlative pending full-text and owner S3 review with no ' +
        'supplementation, dosing, or clinical benefit claimed.',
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

  const gates = [
    'BG-001..015 remain UNRESOLVED (human authority required; no robotics, fabrication, or construction release authorized).',
    'Sustainability remains not_assessed across all 9 settlement-006 sites.',
    'deep-space-ship remains in comparative_transit_ledger operations bookkeeping via frozen 5/5 synthetic ledgers in habitat-resource-sandbox examples/settlement-004/deep-space-ship-ledgers-v2.json, with physical_flight_ready=false and habitability_assessed=false; bioprinting-workbench scopes deep-space-ship to a software-only S0_software_only in-silico transport boundary comparison with no wet-lab or flight fabrication.',
    `bioprinting-workbench is the sole active bio-lab repository in settlement-006 (open-perfusion-rig, organoid-oxygen-lab, and organoid-phenotyping are retired read-only in scenario.retired_repos and removed from live dependencies); cross-geometry oxygen comparison uses the self-contained vendored sphere fixture ${VENDORED_SPHERE_FIXTURE_PATH} (SHA-256 ${VENDORED_SPHERE_FIXTURE_SHA256}), inert SHA-256 custody receipts live in src/custody-receipt.js (robotActuationAuthorized=false, humanReviewRequired=true), and the open-construction-equipment bench bridge remains link-only in docs/LAB_FABRICATION_CONTEXT.md.`,
    'All weekly bio-lab task hours, safety-class assignments, and 8 longevity_links (6 E1_in_vitro_or_correlative literature entries with owner_review_status=pending after separating nad-precursor-translation-limits from oxygen-diffusion-cross-geometry-boundary, plus 2 in_silico_or_synthetic_only entries with owner_review_status=not_applicable_synthetic_or_curriculum; 0 E4) are synthetic illustrative R0 declared assumptions or agent-read evidence-only references; no flight, biological validation, tissue viability, printability, sterility, wet-lab protocol, therapeutic, or physical fabrication readiness is claimed.',
    'Owner S3 adjudication of all 6 pending empirical longevity_links remains pending human review via non-authorizing examples/settlement-006/owner-s3-worksheet.json (authorizing=false, human_adjudication_required=true, agent_self_sign_forbidden=true); exploratory Research Desk virtual-cell hooks (LUNA EPFL MLBio, CellGemma, Arc State ST/SE, Arc Stack under bioprinting-workbench/research-exchange/1) remain strictly in_silico_or_synthetic_only and unsupported-foreign.',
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
        'Canonical settlement-006 operations scenario contract (settlement-operations-scenario/4, primary tie-break policy prefer_non_humanoid_stationary_first), crew capacity baselines across crewed bio-lab sites and comparative deep-space-ship transit ledgers, retired_repos audit lineage, owner-s3-adjudication-worksheet/1 verification, and Phase 3 cross-zone allocation.',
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
        'Evidence-catalog provenance verification, Research Exchange bundle boundary (bioprinting-workbench/research-exchange/1; unsupported-foreign virtual-cell tool metadata for LUNA EPFL MLBio, CellGemma, Arc State ST/SE, and Arc Stack), evidence_depth and owner_review_status alignment, and strict boundary separation between synthetic bioprinting outputs and published literature.',
    },
    {
      on_repo: 'uniStemCourseSimulators',
      reason:
        'Complementary STEM educational training context for bio-lab instrument literacy, sterile-hood concepts, and mass-transport teaching models (curriculum-only boundary; not wet-lab certification).',
    },
  ];

  const contribution = canonicalizeSettlement006Contribution({
    schema: SETTLEMENT_006_CONTRIBUTION_SCHEMA,
    scenario_id: validScenario.scenario_id,
    scenario_sha256: scenarioSha256,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    generated_by: generatedBy,
    disclaimer: SETTLEMENT_006_DISCLAIMER,
    tasks,
    capabilities: [],
    longevity_links: longevityLinks,
    longevity_note: SETTLEMENT_006_LONGEVITY_NOTE,
    gates,
    dependencies,
  });

  return validateSettlement006Contribution(contribution, validScenario, scenarioSha256);
}

/** Validate, canonicalize, and serialize an operations-contribution/4 object to UTF-8 LF JSON. */
export function serializeSettlement006Contribution(contribution, scenario, expectedScenarioSha256) {
  const valid = validateSettlement006Contribution(contribution, scenario, expectedScenarioSha256);
  return canonicalSettlementJson(canonicalizeSettlement006Contribution(valid));
}

const WORKSHEET_LINK_SPECS = Object.freeze([
  {
    link_id: `${SETTLEMENT_REPO}:mtor-rapamycin-mouse-boundary`,
    priority_rank: 1,
    target_claim:
      'Late-life oral rapamycin extended median and maximal lifespan in genetically heterogeneous mice across three ITP sites (Harrison et al. 2009), without resolving whether lifespan extension reflected cancer postponement, aging-mechanism retardation, or both, and without establishing any human outcome.',
    source_refs: ['src/geroscience-evidence.js', 'docs/geroscience-evidence-audit.json'],
    pin_paths: [
      {
        path: 'docs/geroscience-evidence-audit.json',
        note: 'Europe PMC abstract-only verbatim audit (fetchDate 2026-11-02) containing rapamycin-2009 / PMID 19587680 quote.',
      },
      {
        path: 'src/geroscience-evidence.js',
        note: 'Runtime geroscience evidence catalog enforcing mouse-only species tag and claim limits.',
      },
    ],
    citations: [
      'Harrison DE et al. (2009), Rapamycin fed late in life extends lifespan in genetically heterogeneous mice, Nature, doi:10.1038/nature08221, PMID 19587680.',
    ],
    pmids: ['19587680'],
    dois: ['10.1038/nature08221'],
    falsification_criteria: [
      'Full-text inspection of Harrison et al. (2009) contradicts the abstract-reported 14% female / 9% male 90%-mortality extension, site-replication counts, or cancer-postponement caveat.',
      'Subsequent ITP replications or errata invalidate the quoted summary metrics or show the catalog omitted critical mortality/toxicity boundary conditions.',
    ],
    claim_limits: [
      'Agent reading was abstract-only (docs/geroscience-evidence-audit.json); human full-text verification has not been performed.',
      'Strictly mouse-only evidence; never transferred to human healthspan, lifespan, safety, or dosing.',
      'Conservatively held at E1_in_vitro_or_correlative pending owner full-text adjudication (may remain E1 or be reclassified to E3_in_vivo_model only by human reviewer; never E4_human_or_lifespan).',
    ],
    open_questions: [
      'After human full-text inspection of Harrison et al. (2009), should this mouse-only link remain E1_in_vitro_or_correlative (conservative abstract-reading cap) or move to E3_in_vivo_model with explicit mouse-only claim limits?',
    ],
    adjudication_options: [
      'approve_with_claim_limits_keep_E1',
      'approve_with_claim_limits_reclassify_E3_mouse_only',
      'request_full_text_recheck',
      'demote_or_remove',
    ],
  },
  {
    link_id: `${SETTLEMENT_REPO}:nad-precursor-translation-limits`,
    priority_rank: 2,
    target_claim:
      'Narrative review nad-review-2026 (PMID 42669985) summarizes experimental NAD+ precursor (NMN, NR) biology alongside major human translation constraints including pharmacokinetic instability, tissue-specific bioavailability, and clinical response variability.',
    source_refs: ['src/geroscience-evidence.js', 'docs/geroscience-evidence-audit.json'],
    pin_paths: [
      {
        path: 'docs/geroscience-evidence-audit.json',
        note: 'Europe PMC abstract-only verbatim audit (fetchDate 2026-11-02) containing nad-review-2026 / PMID 42669985 quote.',
      },
      {
        path: 'src/geroscience-evidence.js',
        note: 'Runtime geroscience evidence catalog defining source nad-review-2026 and claim nad-precursor-limits.',
      },
    ],
    citations: [
      'nad-review-2026 (2026), Nicotinamide Adenine Dinucleotide and Its Anti-aging Effects in the Context of Longevity and Menopause, doi:10.2174/0113895575469704260805105227, PMID 42669985.',
    ],
    pmids: ['42669985'],
    dois: ['10.2174/0113895575469704260805105227'],
    falsification_criteria: [
      'Full-text inspection of nad-review-2026 shows the narrative review does not support the summarized pharmacokinetic instability, bioavailability, or variability caveats, or is retracted/corrected.',
      'Primary human RCT evidence cited inside the review contradicts the conservative limitation framing or reveals unquoted safety/adverse-event boundaries.',
    ],
    claim_limits: [
      'Cleanly split in settlement-006 from synthetic oxygen-diffusion comparisons (bioprinting-workbench:oxygen-diffusion-cross-geometry-boundary).',
      'Secondary narrative review read from abstract only; no primary human effect sizes, dosing, or supplementation recommendation is claimed.',
      'Must never be upgraded to E4_human_or_lifespan on narrative-review authority alone.',
    ],
    open_questions: [
      'Should owner adjudication retain this split empirical link at E1_in_vitro_or_correlative as a translation-limit caveat or downgrade to E0_hypothesis_or_slogan until primary clinical trial papers are audited?',
    ],
    adjudication_options: [
      'approve_with_claim_limits_keep_E1',
      'downgrade_to_E0_hypothesis_or_slogan',
      'request_primary_rct_audit',
      'remove_link',
    ],
  },
  {
    link_id: `${SETTLEMENT_REPO}:culture-senescence-and-senolytic-limits`,
    priority_rank: 3,
    target_claim:
      'Primary human dermal fibroblasts reach a replicative-senescence plateau in culture (Sturm et al. 2019, PMC6691995), while senolytic translation faces aging-vs-tumor model divergence, proliferative-recovery risk, beneficial-cell off-target risk, adverse effects, and lack of validated clinical trial designs (senolytic-review-2026, PMID 42775553).',
    source_refs: [
      'src/cell-evidence.js',
      'src/geroscience-evidence.js',
      'docs/cell-evidence-audit.json',
      'docs/geroscience-evidence-audit.json',
    ],
    pin_paths: [
      {
        path: 'docs/cell-evidence-audit.json',
        note: 'Open-access registry and quote audit covering Sturm et al. (2019, PMC6691995).',
      },
      {
        path: 'docs/geroscience-evidence-audit.json',
        note: 'Europe PMC abstract-only verbatim audit covering senolytic-review-2026 (PMID 42775553).',
      },
      {
        path: 'src/cell-evidence.js',
        note: 'Runtime cell-evidence catalog defining fibroblast-senescence.',
      },
      {
        path: 'src/geroscience-evidence.js',
        note: 'Runtime geroscience catalog defining senolytics-translation-limits.',
      },
    ],
    citations: [
      'Sturm G et al. (2019), Human aging DNA methylation signatures are conserved but accelerated in cultured fibroblasts, Epigenetics, doi:10.1080/15592294.2019.1626651, PMC6691995.',
      'senolytic-review-2026 (2026), Senolytics for cancer treatment: complexities and opportunities, doi:10.1080/14728222.2026.2738910, PMID 42775553.',
    ],
    pmids: ['42775553'],
    dois: ['10.1080/15592294.2019.1626651', '10.1080/14728222.2026.2738910'],
    falsification_criteria: [
      'Primary-text check of Sturm et al. (2019) Figure 1b or Methods contradicts the donor-specific dermal fibroblast senescence plateau wording.',
      'Full-text check of senolytic-review-2026 shows the cancer-treatment TIS limitations were misquoted or omits critical non-oncology senescence distinctions.',
    ],
    claim_limits: [
      'Sturm et al. (2019) is a donor-specific in-vitro human fibroblast culture observation; no universal doubling limit or indefinite expansion is inferred.',
      'senolytic-review-2026 is a cancer-treatment senescence review read from abstract only; it constrains expectations and supports no senolytic dosing, clinical regimen, or human aging benefit.',
    ],
    open_questions: [
      'Confirm whether pairing in-vitro fibroblast senescence (PMC6691995) with oncology senolytic caveats (PMID 42775553) should remain one E1 link or split in a future wave.',
    ],
    adjudication_options: [
      'approve_with_claim_limits_keep_E1',
      'request_split_into_two_links',
      'request_full_text_recheck',
      'demote_or_remove',
    ],
  },
  {
    link_id: `${SETTLEMENT_REPO}:methylation-clock-and-reprogramming-limits`,
    priority_rank: 4,
    target_claim:
      'Cultured human fibroblasts show accelerated DNA methylation signatures (Sturm et al. 2019), Horvath (2013) defines a correlational multi-tissue DNA methylation age predictor, and Ocampo et al. (2016) reports mouse-only cyclic OSKM partial reprogramming while noting full reprogramming erases cell identity.',
    source_refs: [
      'src/aging-evidence.js',
      'src/cell-evidence.js',
      'src/geroscience-evidence.js',
      'docs/aging-evidence-audit.json',
      'docs/cell-evidence-audit.json',
      'docs/geroscience-evidence-audit.json',
    ],
    pin_paths: [
      {
        path: 'docs/aging-evidence-audit.json',
        note: 'Europe PMC abstract-only verbatim audit (fetchDate 2026-11-02) covering Ocampo et al. (2016, PMID 27984723).',
      },
      {
        path: 'docs/cell-evidence-audit.json',
        note: 'Open-access audit covering Sturm et al. (2019, PMC6691995).',
      },
      {
        path: 'docs/geroscience-evidence-audit.json',
        note: 'Europe PMC abstract-only verbatim audit covering Horvath (2013, PMID 24138928).',
      },
      {
        path: 'src/aging-evidence.js',
        note: 'Runtime aging-evidence catalog enforcing species separation for Ocampo et al. (2016).',
      },
    ],
    citations: [
      'Sturm G et al. (2019), Epigenetics, doi:10.1080/15592294.2019.1626651, PMC6691995.',
      'Horvath S (2013), DNA methylation age of human tissues and cell types, Genome Biol 14(10):R115, doi:10.1186/gb-2013-14-10-r115, PMID 24138928.',
      'Ocampo A et al. (2016), In Vivo Amelioration of Age-Associated Hallmarks by Partial Reprogramming, Cell, doi:10.1016/j.cell.2016.11.052, PMID 27984723.',
    ],
    pmids: ['24138928', '27984723'],
    dois: [
      '10.1080/15592294.2019.1626651',
      '10.1186/gb-2013-14-10-r115',
      '10.1016/j.cell.2016.11.052',
    ],
    falsification_criteria: [
      'Full-text inspection of Horvath (2013) or Ocampo et al. (2016) shows any quote, species boundary, or caveat (e.g. premature-aging mouse model vs wild-type recovery, teratoma/identity-loss risk) was understated.',
      'Review finds any wording that conflates epigenetic clock readout shifts with functional human rejuvenation.',
    ],
    claim_limits: [
      'Horvath (2013) and Ocampo et al. (2016) were read from abstracts only; human full-text verification is pending.',
      'DNA methylation clocks are correlational readouts and do not demonstrate functional rejuvenation.',
      'Ocampo et al. (2016) is strictly mouse-only; never extrapolated to human in-vivo partial reprogramming or clinical safety.',
    ],
    open_questions: [
      'Verify whether the species-separated bundle of human correlational clock + mouse cyclic OSKM stays capped at E1_in_vitro_or_correlative pending full-text review.',
    ],
    adjudication_options: [
      'approve_with_claim_limits_keep_E1',
      'request_split_clock_vs_reprogramming',
      'request_full_text_recheck',
      'demote_or_remove',
    ],
  },
  {
    link_id: `${SETTLEMENT_REPO}:hpsc-genomic-instability-selection-audit`,
    priority_rank: 5,
    target_claim:
      'Open-access primary-text audit shows hPSC cultures recurrently expand TP53-mutant clones (Merkle 2017), nucleosides reduce replication-stress markers without reversing existing mutations (Halliwell 2020) and cause adverse fork-acceleration miscoordination in mouse ES cells (Kurashima 2024), while somatic mosaicism precludes a single original genome for periodic write-back (Waldvogel 2024).',
    source_refs: [
      'src/genome-restore.js',
      'src/cell-evidence.js',
      'docs/genome-restore-audit.json',
      'docs/cell-evidence-audit.json',
      'docs/method-recipes-audit.json',
    ],
    pin_paths: [
      {
        path: 'docs/genome-restore-audit.json',
        note: 'PMC primary-text verbatim quote audit (fetchDate 2026-11-02) covering Waldvogel 2024, Zhang 2025, Takasugi 2022, and Alvarez-Palomo 2022.',
      },
      {
        path: 'docs/cell-evidence-audit.json',
        note: 'Open-access audit covering Merkle 2017, Halliwell 2020, and Sturm 2019.',
      },
      {
        path: 'docs/method-recipes-audit.json',
        note: 'Europe PMC fullTextXML audit (generatedOn 2026-11-01) covering Halliwell 2020, Bhat 2021, and Kurashima 2024 (EMBO Reports, PMC11387781).',
      },
      {
        path: 'src/genome-restore.js',
        note: 'Runtime genome-restore verdict module keeping periodic write-back at theory-only.',
      },
      {
        path: 'src/cell-evidence.js',
        note: 'Runtime cell-evidence catalog defining culture-selection, replication-stress, and kurashima-miscoordination.',
      },
    ],
    citations: [
      'Merkle FT et al. (2017), Nature, doi:10.1038/nature22312, PMC5427175.',
      'Halliwell JA et al. (2020), Stem Cell Reports, doi:10.1016/j.stemcr.2020.04.004, PMC7355123.',
      'Kurashima K et al. (2024), EMBO Reports, doi:10.1038/s44319-024-00207-5, PMC11387781.',
      'Waldvogel SM, Posey JE, Goodell MA (2024), Nat Rev Genet 25(10):698-714, doi:10.1038/s41576-024-00715-z, PMC11408116.',
    ],
    dois: [
      '10.1038/nature22312',
      '10.1016/j.stemcr.2020.04.004',
      '10.1038/s44319-024-00207-5',
      '10.1038/s41576-024-00715-z',
    ],
    falsification_criteria: [
      'Human spot-check of verbatim quotes in docs/genome-restore-audit.json, docs/cell-evidence-audit.json, or docs/method-recipes-audit.json against PMC full text finds transcription error or out-of-context excerpting.',
      'Review finds any wording implying nucleosides reverse pre-existing mutations, guarantee graft safety, or enable whole-genome write-back.',
    ],
    claim_limits: [
      'All primary-text readings were performed by an AI agent; independent human verification is pending.',
      'Evidence-only reference context covering cell-culture selection and somatic mosaicism limits; periodic whole-genome write-back remains theory-only with no mutation-reversal, cancer-prevention, or graft-safety claim.',
    ],
    open_questions: [
      'Spot-check PMC verbatim quotes across docs/genome-restore-audit.json, docs/cell-evidence-audit.json, and docs/method-recipes-audit.json and confirm E1_in_vitro_or_correlative ceiling.',
    ],
    adjudication_options: [
      'approve_with_claim_limits_keep_E1',
      'request_quote_spot_check',
      'demote_or_remove',
    ],
  },
  {
    link_id: `${SETTLEMENT_REPO}:vascular-diffusion-construct-literature`,
    priority_rank: 6,
    target_claim:
      'Four open-access biofabrication sources (Mansouri & Leipzig 2021, Seymour et al. 2022, Yeo et al. 2023, Zhang et al. 2025) restate the 100-200 micrometer oxygen diffusion teaching band, the 100-300 micrometer extrusion channel vs 10-50 micrometer capillary resolution gap, and unresolved in-vivo host anastomosis requirements.',
    source_refs: [
      'docs/VASCULAR_SUPPLY.md',
      'src/vascular-supply.js',
      'docs/vascular-supply-audit.json',
    ],
    pin_paths: [
      {
        path: 'docs/vascular-supply-audit.json',
        note: 'PMC primary-text verbatim quote audit (fetchDate 2026-11-02) covering Mansouri 2021, Seymour 2022, Yeo 2023, and Zhang 2025.',
      },
      {
        path: 'docs/VASCULAR_SUPPLY.md',
        note: 'Teaching-model and evidence-layer documentation separating Krogh arithmetic from biological viability.',
      },
      {
        path: 'src/vascular-supply.js',
        note: 'Runtime vascular-supply module and validated band-agreement catalog.',
      },
    ],
    citations: [
      'Mansouri M, Leipzig ND (2021), Biophys Rev (Melville) 2(2):021305, doi:10.1063/5.0048837, PMC10903443.',
      'Seymour AJ et al. (2022), Biofabrication 14(2):022001, doi:10.1088/1758-5090/ac4fb5, PMC8988885.',
      'Yeo M et al. (2023), Biofabrication 16(1):012003, doi:10.1088/1758-5090/ad0b3f, PMC10658349.',
      'Zhang IW et al. (2025), Acta Biomater 201:283-296, doi:10.1016/j.actbio.2025.06.006, PMC12277018.',
    ],
    dois: [
      '10.1063/5.0048837',
      '10.1088/1758-5090/ac4fb5',
      '10.1088/1758-5090/ad0b3f',
      '10.1016/j.actbio.2025.06.006',
    ],
    falsification_criteria: [
      'Human inspection of PMC full texts contradicts the 100-200 micrometer diffusion band quotes, the 100-300 vs 10-50 micrometer resolution figures, or the anastomosis-uncertainty quote.',
      'Review finds any downstream workbench text presenting the teaching band as a calibrated hypoxia threshold or cell-viability prediction.',
    ],
    claim_limits: [
      'Open-access review and experimental citations were agent-transcribed on 2026-11-02; independent human review is pending.',
      'Teaching context only; no tissue viability, cell survival, printability, endothelialization, or transplant/graft readiness is claimed.',
    ],
    open_questions: [
      'Confirm that verbatim quotes in docs/vascular-supply-audit.json match PMC texts and remain scoped to E1_in_vitro_or_correlative construct-scale literature boundaries.',
    ],
    adjudication_options: [
      'approve_with_claim_limits_keep_E1',
      'request_quote_spot_check',
      'demote_or_remove',
    ],
  },
]);

/** Return the list of repo-relative paths that must be hashed before building the S3 worksheet. */
export function getRequiredWorksheetReceiptPaths() {
  const paths = new Set();
  for (const spec of WORKSHEET_LINK_SPECS) {
    for (const pin of spec.pin_paths) paths.add(pin.path);
  }
  return sortStrings([...paths]);
}

/** Build bioprinting-workbench's non-authorizing owner-s3-adjudication-worksheet/1 payload.
 * Pure browser-safe function: caller supplies pre-hashed receiptPinsByPath and sourceContributionMeta. */
export function buildSettlement006OwnerS3Worksheet({
  contribution,
  scenario,
  scenarioSha256,
  receiptPinsByPath,
  sourceContributionMeta,
  generatedBy = SETTLEMENT_006_GENERATED_BY,
}) {
  const validScenario = validateSettlement006Scenario(scenario);
  const validContribution = validateSettlement006Contribution(
    contribution,
    validScenario,
    scenarioSha256,
  );

  if (!isPlainObject(receiptPinsByPath)) {
    throw new TypeError('receiptPinsByPath must be a plain object mapping repo-relative paths to {sha256, bytes}');
  }
  if (
    !isPlainObject(sourceContributionMeta) ||
    !isSafeRepoRelPath(sourceContributionMeta.path) ||
    typeof sourceContributionMeta.sha256 !== 'string' ||
    !SHA256_RE.test(sourceContributionMeta.sha256) ||
    !isPosInt(sourceContributionMeta.bytes)
  ) {
    throw new TypeError('sourceContributionMeta must provide valid {path, sha256, bytes}');
  }

  const contribLinkById = new Map(validContribution.longevity_links.map(l => [l.link_id, l]));
  const pendingContribIds = validContribution.longevity_links
    .filter(l => l.owner_review_status === 'pending')
    .map(l => l.link_id)
    .sort(codeUnitCompare);
  const specIds = WORKSHEET_LINK_SPECS.map(s => s.link_id).sort(codeUnitCompare);
  if (
    pendingContribIds.length !== specIds.length ||
    pendingContribIds.some((id, idx) => id !== specIds[idx])
  ) {
    throw new RangeError(
      `Worksheet link specs (${specIds.join(', ')}) do not match contribution pending links (${pendingContribIds.join(', ')})`,
    );
  }

  const links = WORKSHEET_LINK_SPECS.map(spec => {
    const link = contribLinkById.get(spec.link_id);
    if (!link) throw new RangeError(`Missing contribution link ${spec.link_id}`);
    const receiptPins = spec.pin_paths.map(({ path, note }) => {
      const meta = receiptPinsByPath[path];
      if (!isPlainObject(meta)) {
        throw new RangeError(`Missing receipt pin metadata for ${path}`);
      }
      const entry = {
        path,
        sha256: meta.sha256,
        bytes: meta.bytes,
      };
      if (isNonEmptyStr(note)) entry.note = note;
      return entry;
    });

    const record = {
      link_id: link.link_id,
      repo: SETTLEMENT_REPO,
      hallmarks: [...link.hallmarks],
      approach: link.approach,
      evidence_level: link.evidence_level,
      current_evidence_tier: link.evidence_depth,
      current_owner_review_status: 'pending',
      proposed_owner_decision: null,
      reviewer_identity: null,
      review_date_utc: null,
      full_text_checked: false,
      description: link.description,
      target_claim: spec.target_claim,
      source_refs: [...spec.source_refs],
      receipt_pins: receiptPins,
      citations: [...spec.citations],
      dois: [...spec.dois],
      falsification_criteria: [...spec.falsification_criteria],
      claim_limits: [...spec.claim_limits],
      open_questions: [...spec.open_questions],
      adjudication_options: [...spec.adjudication_options],
      priority_rank: spec.priority_rank,
    };
    if (Array.isArray(spec.pmids) && spec.pmids.length > 0) {
      record.pmids = [...spec.pmids];
    }
    return record;
  });

  const payload = {
    schema_version: SETTLEMENT_006_WORKSHEET_SCHEMA,
    scenario_id: SETTLEMENT_006_SCENARIO_ID,
    scenario_sha256: scenarioSha256,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    authorizing: false,
    human_adjudication_required: true,
    agent_self_sign_forbidden: true,
    generated_by: generatedBy,
    source_contribution_path: sourceContributionMeta.path,
    source_contribution_sha256: sourceContributionMeta.sha256,
    source_contribution_bytes: sourceContributionMeta.bytes,
    disclaimer:
      'Non-authorizing owner-S3 adjudication worksheet for bioprinting-workbench (settlement-006). ' +
      'Generated by an AI coding assistant strictly to prepare evidence pins, audit hashes, and ' +
      'falsification criteria for human owner review. All human authority fields ' +
      '(proposed_owner_decision, reviewer_identity, review_date_utc, full_text_checked) remain ' +
      'intentionally blank/false. Agent self-signing is forbidden; zero E4_human_or_lifespan ' +
      'claims are made; BG-001..015 remain UNRESOLVED.',
    instructions: [
      'Inspect the pinned docs/*-audit.json files and primary full-text sources before filling proposed_owner_decision, reviewer_identity, review_date_utc, or setting full_text_checked=true in a human-authored review record.',
      'Do not upgrade any abstract-only or non-human source to E4_human_or_lifespan; preserve species separation and non-clinical scope boundaries.',
      'Synthetic in-silico links (bioprinting-workbench:krogh-slab-vascular-diffusion-model and bioprinting-workbench:oxygen-diffusion-cross-geometry-boundary) carry owner_review_status=not_applicable_synthetic_or_curriculum and are intentionally excluded from this empirical S3 packet.',
    ],
    gates: [
      'authorizing=false, human_adjudication_required=true, agent_self_sign_forbidden=true (fail-closed anti-rubber-stamp header).',
      'Covers all 6 pending empirical longevity_links in examples/settlement-006/operations-contribution.json (including the newly separated nad-precursor-translation-limits link); 0 E4_human_or_lifespan claims.',
      'Pins all 6 empirical longevity-link docs/*-audit.json files (aging, cell, genome-restore, geroscience, method-recipes, vascular-supply) plus backing source files by exact repo-relative path, byte length, and SHA-256.',
      'BG-001..015 remain UNRESOLVED, sustainability remains not_assessed, physical_flight_ready remains false, and habitability_assessed remains false.',
    ],
    summary: {
      total_contribution_longevity_links: validContribution.longevity_links.length,
      pending_empirical_links_in_worksheet: links.length,
      synthetic_links_excluded_not_applicable: validContribution.longevity_links.filter(
        l => l.owner_review_status === 'not_applicable_synthetic_or_curriculum',
      ).length,
      e4_claimed_links: 0,
      pinned_audit_json_files: [...EMPIRICAL_AUDIT_RECEIPT_PATHS],
    },
    links,
  };

  return validateSettlement006OwnerS3Worksheet(payload, validScenario);
}

/** Validate and serialize an owner-s3-adjudication-worksheet/1 payload to canonical UTF-8 LF JSON. */
export function serializeSettlement006OwnerS3Worksheet(payload, scenario) {
  const valid = validateSettlement006OwnerS3Worksheet(payload, scenario);
  return canonicalSettlementJson(valid);
}
