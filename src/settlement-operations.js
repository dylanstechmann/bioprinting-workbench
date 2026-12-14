// Synthetic settlement-003 Operations & Longevity contribution builder, validator,
// and canonical JSON serializer for bioprinting-workbench (zone: bio-lab).
//
// Personal hobby and learning project developed with AI assistance. All weekly
// task hours, safety-class assignments, and Krogh/slab longevity links are
// synthetic, illustrative, and evidence-only. No biological calibration,
// sterility, wet-lab protocol, or physical fabrication readiness is claimed.
// BG-001..015 remain UNRESOLVED, sustainability remains not_assessed, and
// deep-space-ship remains exploratory_deferred.
import {
  SETTLEMENT_REPO,
  SETTLEMENT_ZONE_ID,
  canonicalSettlementJson,
} from './settlement-contribution.js';

export const SETTLEMENT_OPS_SCENARIO_SCHEMA = 'settlement-operations-scenario/1';
export const SETTLEMENT_OPS_CONTRIBUTION_SCHEMA = 'operations-contribution/1';
export const SETTLEMENT_OPS_SCENARIO_ID = 'settlement-003';
export const SETTLEMENT_OPS_HORIZON = 'week';
export const SETTLEMENT_OPS_SCENARIO_SHA256 =
  'c5ec0463af9f6ed752ff8cb39713ca837bd8c80b98f7d0114fa46f3c4c8219c6';
export const SETTLEMENT_OPS_GENERATED_BY =
  'node scripts/emit-settlement-003.mjs --out examples/settlement-003/operations-contribution.json';

export const BIO_LAB_CREWED_SITE_IDS = Object.freeze([
  'earth-subsurface',
  'earth-underwater',
  'mars-subsurface',
  'moon-subsurface',
  'orbital-station',
  'sky-island',
]);

export const SETTLEMENT_OPS_DISCLAIMER =
  'AI-assisted personal hobby and learning operations contribution for bioprinting-workbench ' +
  '(zone bio-lab). All weekly lab task hours, safety-class assignments, and Krogh/slab longevity ' +
  'links are synthetic, illustrative, and evidence-only. BG-001..015 remain UNRESOLVED, ' +
  'sustainability remains not_assessed, and deep-space-ship remains exploratory_deferred. ' +
  'No biological validation, sterility, wet-lab protocol, or physical fabrication readiness is claimed.';

export const SETTLEMENT_OPS_LONGEVITY_NOTE =
  'Non-clinical scope note: bioprinting-workbench models synthetic Krogh-cylinder and 1D/3D slab ' +
  'vascular oxygen-diffusion profiles, construct filament geometry, and laminar capillary nozzle ' +
  'shear alongside cited open-access diffusion-limit literature context only. No biological ' +
  'calibration, sterility, wet-lab protocol, or physical fabrication readiness is claimed.';

export const VALID_OPS_SITE_TIERS = Object.freeze([
  'priority_integrated',
  'comparative_exploration',
  'terrestrial_field_site',
  'exploratory_deferred',
]);

const REQUIRED_SCENARIO_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'horizon',
  'base_scenario',
  'disclaimer',
  'hallmarks_citation',
  'sites',
  'zones',
  'contributing_repos',
  'performer_classes',
  'skills',
  'safety_classes',
  'readiness',
  'statuses',
  'hallmarks',
  'approaches',
  'evidence_levels',
]);
const REQUIRED_BASE_SCENARIO_KEYS = Object.freeze(['scenario_id', 'sha256']);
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
  'description',
  'source_ref',
]);
const REQUIRED_DEPENDENCY_KEYS = Object.freeze(['on_repo', 'reason']);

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

function isNonnegNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isSafeRepoRelPath(ref) {
  if (typeof ref !== 'string' || !ref || ref !== ref.trim()) return false;
  if (ref.startsWith('/') || ref.includes('\\') || ref.includes('\0')) return false;
  return !ref.split('/').some(part => part === '' || part === '.' || part === '..');
}

function codeUnitCompare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortStrings(values) {
  return [...values].sort(codeUnitCompare);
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

/** Validate a settlement-operations-scenario/1 object and return an array of error strings. */
export function collectOperationsScenarioErrors(obj) {
  const errors = [];
  if (!isPlainObject(obj)) return ['scenario root must be a JSON object'];

  checkExactKeys(obj, REQUIRED_SCENARIO_KEYS, 'scenario', errors);
  if (obj.schema !== SETTLEMENT_OPS_SCENARIO_SCHEMA) {
    errors.push(`scenario.schema must be ${JSON.stringify(SETTLEMENT_OPS_SCENARIO_SCHEMA)}`);
  }
  if (obj.scenario_id !== SETTLEMENT_OPS_SCENARIO_ID) {
    errors.push(`scenario.scenario_id must be ${JSON.stringify(SETTLEMENT_OPS_SCENARIO_ID)}`);
  }
  if (obj.horizon !== SETTLEMENT_OPS_HORIZON) {
    errors.push(`scenario.horizon must be ${JSON.stringify(SETTLEMENT_OPS_HORIZON)}`);
  }

  if (!isPlainObject(obj.base_scenario)) {
    errors.push('scenario.base_scenario must be an object');
  } else {
    checkExactKeys(obj.base_scenario, REQUIRED_BASE_SCENARIO_KEYS, 'scenario.base_scenario', errors);
    checkNonEmptyFields(obj.base_scenario, ['scenario_id'], 'scenario.base_scenario', errors);
    if (typeof obj.base_scenario.sha256 !== 'string' || !SHA256_RE.test(obj.base_scenario.sha256)) {
      errors.push('scenario.base_scenario.sha256 must be a 64-char lowercase hex digest');
    }
  }

  checkNonEmptyFields(obj, ['disclaimer', 'hallmarks_citation'], 'scenario', errors);

  const seenSites = new Set();
  for (const [sp, site] of iterateObjectList(obj.sites, 'scenario.sites', REQUIRED_SITE_KEYS, errors, {
    allowEmpty: false,
    optional: OPTIONAL_SITE_KEYS,
  })) {
    validateUniqueId(site.site_id, `${sp}.site_id`, seenSites, errors);
    if (!VALID_OPS_SITE_TIERS.includes(site.tier)) {
      errors.push(`${sp}.tier must be one of ${VALID_OPS_SITE_TIERS.join(', ')}`);
    }
    if (!isNonnegNumber(site.gravity_g)) {
      errors.push(`${sp}.gravity_g must be a finite non-negative number`);
    }
    checkNonEmptyFields(site, ['title', 'atmosphere_mode', 'resupply_mode', 'source_fixture'], sp, errors);
    if (Object.hasOwn(site, 'boundary_ref') && !isNonEmptyStr(site.boundary_ref)) {
      errors.push(`${sp}.boundary_ref must be a non-empty string`);
    }
    if (site.tier === 'exploratory_deferred' && !isNonEmptyStr(site.boundary_ref)) {
      errors.push(`${sp}.boundary_ref is required for exploratory_deferred sites`);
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
        if (zoneRepos.has(repo)) errors.push(`repo ${JSON.stringify(repo)} assigned to multiple zones`);
        zoneRepos.add(repo);
      }
    }
  }

  const contributing = validateVocabList(obj.contributing_repos, 'scenario.contributing_repos', errors, {
    requireSorted: true,
  });
  if (contributing.size > 0 && zoneRepos.size > 0) {
    const same =
      contributing.size === zoneRepos.size && [...contributing].every(repo => zoneRepos.has(repo));
    if (!same) {
      errors.push('scenario.contributing_repos must match the union of repos across scenario.zones');
    }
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
  ]) {
    validateVocabList(obj[field], `scenario.${field}`, errors);
  }

  return errors;
}

/** Validate and return a deep clone of a settlement-operations-scenario/1 object. */
export function validateOperationsScenario(obj) {
  const errors = collectOperationsScenarioErrors(obj);
  if (errors.length) {
    throw new RangeError(`Invalid settlement-operations-scenario/1: ${errors.join('; ')}`);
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

/** Return a deep-sorted canonical copy of an operations-contribution/1 object,
 * matching canonicalize_contribution in scripts/settlement_operations.py. */
export function canonicalizeOperationsContribution(obj) {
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

/** Validate an operations-contribution/1 object against a validated scenario and SHA-256. */
export function collectOperationsContributionErrors(obj, scenario, expectedScenarioSha256) {
  const errors = [];
  if (!isPlainObject(obj)) return ['contribution root must be a JSON object'];

  const validScenario = validateOperationsScenario(scenario);
  if (typeof expectedScenarioSha256 !== 'string' || !SHA256_RE.test(expectedScenarioSha256)) {
    throw new TypeError('expectedScenarioSha256 must be a 64-char lowercase hex digest');
  }

  checkExactKeys(obj, REQUIRED_CONTRIBUTION_KEYS, 'contribution', errors);
  if (obj.schema !== SETTLEMENT_OPS_CONTRIBUTION_SCHEMA) {
    errors.push(`schema must be ${JSON.stringify(SETTLEMENT_OPS_CONTRIBUTION_SCHEMA)}`);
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
  };

  const { repo, zone_id: zoneId } = obj;
  if (!isNonEmptyStr(repo) || !declared.repos.has(repo)) {
    errors.push(`repo ${JSON.stringify(repo)} is not in scenario.contributing_repos`);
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
    checkInVocab(link.approach, declared.approaches, `${lp}.approach`, errors);
    checkInVocab(link.evidence_level, declared.evidence, `${lp}.evidence_level`, errors);
    checkNonEmptyFields(link, ['description'], lp, errors);
    validateSourceRef(link.source_ref, `${lp}.source_ref`, errors);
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

  for (const [dp, dep] of iterateObjectList(
    obj.dependencies,
    'dependencies',
    REQUIRED_DEPENDENCY_KEYS,
    errors,
  )) {
    checkNonEmptyFields(dep, ['on_repo', 'reason'], dp, errors);
  }

  return errors;
}

/** Validate and return a deep clone of an operations-contribution/1 object. */
export function validateOperationsContribution(obj, scenario, expectedScenarioSha256) {
  const errors = collectOperationsContributionErrors(obj, scenario, expectedScenarioSha256);
  if (errors.length) {
    throw new RangeError(`Invalid operations-contribution/1: ${errors.join('; ')}`);
  }
  return structuredClone(obj);
}

/** Build bioprinting-workbench's canonical settlement-003 operations-contribution/1 object. */
export function buildOperationsContribution({
  scenario,
  scenarioSha256,
  generatedBy = SETTLEMENT_OPS_GENERATED_BY,
}) {
  const validScenario = validateOperationsScenario(scenario);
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
  ];

  const longevityLinks = [
    {
      link_id: `${SETTLEMENT_REPO}:krogh-slab-vascular-diffusion-model`,
      hallmarks: ['stem_cell_exhaustion'],
      approach: 'tissue_engineering',
      evidence_level: 'in_silico_model',
      description:
        'Synthetic in-silico Krogh-cylinder (src/vascular-supply.js) and 1D/3D slab oxygen-diffusion ' +
        '(src/oxygen.js, src/oxygen-handoff.js) plus construct filament-geometry and laminar capillary ' +
        'nozzle-shear (src/nozzle-shear.js) models illustrating mass-transport spacing constraints for ' +
        'tissue-engineering scaffolds. Purely synthetic model arithmetic; not biologically calibrated.',
      source_ref: 'src/vascular-supply.js',
    },
    {
      link_id: `${SETTLEMENT_REPO}:vascular-diffusion-construct-literature`,
      hallmarks: ['stem_cell_exhaustion'],
      approach: 'tissue_engineering',
      evidence_level: 'literature_evidence_only',
      description:
        'Cited open-access literature context on the 100-200 micrometer oxygen diffusion teaching band, ' +
        'extrusion channel resolution limits (100-300 micrometer channels versus 10-50 micrometer capillaries), ' +
        'and construct-scale modeling boundaries (docs/VASCULAR_SUPPLY.md, src/vascular-supply.js). ' +
        'Evidence-only reference context; no biological or organismal outcome is claimed.',
      source_ref: 'docs/VASCULAR_SUPPLY.md',
    },
  ];

  const gates = [
    'BG-001..015 remain UNRESOLVED (human authority required; no robotics, fabrication, or construction release authorized).',
    'Sustainability remains not_assessed across all 9 settlement-003 sites.',
    'Integrated deep-space-ship remains exploratory_deferred pending the five physical ledgers in habitat-resource-sandbox examples/spaceship-concept-boundary.json.',
    'All weekly bio-lab task hours, safety-class assignments, and Krogh/slab longevity links are synthetic illustrative R0 declared assumptions or evidence-only references; no biological validation, sterility, wet-lab protocol, or physical fabrication readiness is claimed.',
    'Owner review and approval of synthetic settlement-003 operations contribution pending (AI-assisted personal hobby and learning prototype).',
  ];

  const dependencies = [
    {
      on_repo: 'habitat-resource-sandbox',
      reason:
        'Canonical settlement-003 operations scenario contract, crew capacity baselines across crewed bio-lab sites, and Phase 3 cross-zone allocation.',
    },
    {
      on_repo: 'humanoid-robotics',
      reason:
        'Supervised S1 benchtop tending assistance for printer prep, nozzle cleaning, and construct imaging (subject to unresolved BG-001..015 gates; bioink handling remains S3 crew-only).',
    },
    {
      on_repo: 'open-perfusion-rig',
      reason:
        'Shared bio-lab zone software-only syringe-pusher bounds reference; no fluid path or sterility validation is claimed.',
    },
    {
      on_repo: 'organoid-oxygen-lab',
      reason:
        'Cross-model comparison of exported synthetic-oxygen-profile/1 slab and Krogh planar-limit handoffs against spherical diffusion-reaction profiles (model-form comparison only).',
    },
    {
      on_repo: 'organoid-phenotyping',
      reason:
        'Shared bio-lab zone optical and morphological phenotyping context alongside printed construct imaging.',
    },
    {
      on_repo: 'regen-workbench',
      reason:
        'Evidence-catalog provenance verification and boundary separation between synthetic bioprinting outputs and published literature.',
    },
  ];

  const contribution = canonicalizeOperationsContribution({
    schema: SETTLEMENT_OPS_CONTRIBUTION_SCHEMA,
    scenario_id: validScenario.scenario_id,
    scenario_sha256: scenarioSha256,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    generated_by: generatedBy,
    disclaimer: SETTLEMENT_OPS_DISCLAIMER,
    tasks,
    capabilities: [],
    longevity_links: longevityLinks,
    longevity_note: SETTLEMENT_OPS_LONGEVITY_NOTE,
    gates,
    dependencies,
  });

  return validateOperationsContribution(contribution, validScenario, scenarioSha256);
}

/** Validate, canonicalize, and serialize an operations-contribution/1 object to UTF-8 LF JSON. */
export function serializeOperationsContribution(contribution, scenario, expectedScenarioSha256) {
  const valid = validateOperationsContribution(contribution, scenario, expectedScenarioSha256);
  return canonicalSettlementJson(canonicalizeOperationsContribution(valid));
}
