// Synthetic settlement-002 7-site bio-lab batch & humanoid-tending scheduler,
// settlement-contribution/2 builder/validator, and settlement-desk-handoff/1
// Research Desk handoff builder/validator for bioprinting-workbench.
//
// Personal hobby and learning project developed with AI assistance. All quantities,
// multi-site print schedules, containment adjustments, and service links are synthetic
// and illustrative. No biological validation, tissue viability, sterility,
// transplant-readiness, clinical, or physical fabrication/construction readiness is
// claimed. BG-001..015 remain UNRESOLVED, deep-space-ship remains deferred, and
// sustainability remains not_assessed.
import { assertAllowedKeys, assertPlainRecord } from './validation.js';
import { evaluateVascularSupply, validateVascularSupplyRecord } from './vascular-supply.js';
import {
  evaluateNozzleShear,
  NOZZLE_SHEAR_DEFAULTS,
  HYPOTHETICAL_DENSITY_KG_PER_M3,
} from './nozzle-shear.js';
import {
  CANONICAL_RESOURCES,
  DEFAULT_KROGH_HANDOFF_RECORD,
  SETTLEMENT_REPO,
  SETTLEMENT_ZONE_ID,
  VALID_RESOURCE_DIRECTIONS,
  VALID_RESOURCE_STATUSES,
  VALID_SERVICE_DIRECTIONS,
  VALID_SERVICE_STATUSES,
  canonicalSettlementJson,
  defaultDailyPrintRunConfig,
  estimateDailyPrintRun,
  validateDailyPrintRunConfig,
} from './settlement-contribution.js';

export const SETTLEMENT_V2_SCENARIO_SCHEMA = 'settlement-scenario/2';
export const SETTLEMENT_V2_CONTRIBUTION_SCHEMA = 'settlement-contribution/2';
export const SETTLEMENT_DESK_HANDOFF_SCHEMA = 'settlement-desk-handoff/1';
export const SETTLEMENT_V2_SCENARIO_ID = 'settlement-002';
export const SETTLEMENT_V2_SCENARIO_SHA256 =
  '6ea84242c01b3dfdb44ce62723e6de99651c0ccab531f7f120cfd0ea1b35e9ea';
export const SETTLEMENT_V2_GENERATED_BY =
  'node scripts/export-settlement-002.mjs --out examples/settlement-002/contribution.json --desk-out examples/settlement-002/desk-handoff.json';
export const MULTISITE_SCHEDULER_SCHEMA =
  'bioprinting-workbench/synthetic-multisite-bio-lab-schedule/1';

export const VALID_SITE_TIERS = Object.freeze(['priority_integrated', 'comparative_exploration']);
export const VALID_APPLICABILITIES = Object.freeze([
  'applicable',
  'limited_envelope',
  'not_applicable',
]);

export const MULTISITE_NOTICES = Object.freeze([
  'Synthetic 7-site bio-lab batch and robot-tending schedule for settlement-002 comparative accounting only; strictly illustrative and never biological calibration, viability prediction, sterility assurance, or a wet-lab protocol.',
  'Gravity-settling, purge-priming, dwell, and pressurized-glovebox containment adjustments across 1.0 g, 0.38 g, 0.165 g, and 0.0 g sites are declared illustrative schedule assumptions rather than solved microgravity multiphase fluid physics.',
  'Bioink consumable mass is derived via estimateDailyPrintRun from evaluateVascularSupply and the fixed hypothetical 1000 kg/m3 teaching density in src/nozzle-shear.js; single-use sterile plasticware carries no unit masses and is never imputed.',
  'Unmodeled resources (water_l_per_day, floor_area_m2, drone_flight_minutes_per_day, oxygen_kg_per_day, food_kcal_per_day) remain not_assessed with null value across all 7 sites and are never imputed.',
  'BG-001..015 remain UNRESOLVED (no robotics, fabrication, or construction release authorized), integrated deep-space-ship remains deferred, and sustainability remains not_assessed.',
]);

const REQUIRED_SCENARIO_V2_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'synthetic',
  'disclaimer',
  'horizon_days',
  'population',
  'resources',
  'sites',
  'deferred_sites',
  'zones',
  'services',
]);
const REQUIRED_SITE_META_KEYS = Object.freeze([
  'site_id',
  'title',
  'tier',
  'gravity_g',
  'atmosphere_mode',
  'resupply_mode',
  'source_fixture',
]);
const REQUIRED_CONTRIBUTION_V2_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'scenario_sha256',
  'repo',
  'zone_id',
  'synthetic',
  'site_profiles',
  'services',
  'dependencies',
  'gates',
  'generated_by',
]);
const REQUIRED_SITE_PROFILE_KEYS = Object.freeze([
  'site_id',
  'applicability',
  'applicability_note',
  'resources',
]);
const REQUIRED_RESOURCE_KEYS = Object.freeze([
  'resource',
  'direction',
  'value',
  'status',
  'basis',
  'source_ref',
]);
const REQUIRED_SERVICE_KEYS = Object.freeze([
  'service_id',
  'direction',
  'counterpart_zone',
  'status',
  'description',
]);
const REQUIRED_DEPENDENCY_KEYS = Object.freeze(['on_repo', 'reason']);
const REQUIRED_DESK_HANDOFF_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'repo',
  'zone_id',
  'service_id',
  'synthetic',
  'scientific_review',
  'confirmatory_claim_allowed',
  'summary',
  'pinned_artifacts',
  'open_gates',
  'generated_by',
]);
const REQUIRED_PINNED_ARTIFACT_KEYS = Object.freeze(['path', 'role', 'bytes', 'sha256']);

const EXTENSION_SERVICE_RE = /^x_[a-z0-9]+(?:_[a-z0-9]+)*$/;
const SHA256_RE = /^[0-9a-f]{64}$/;

/** Explicit synthetic 7-site bio-lab batch cadence, gravity-settling/containment,
 * and supervised robot-tending parameter presets. */
export const MULTISITE_SITE_PRESETS = Object.freeze({
  'earth-subsurface': Object.freeze({
    site_id: 'earth-subsurface',
    applicability: 'applicable',
    applicability_note:
      'Full terrestrial 1.0 g subsurface bio-lab baseline (6 prints/day) matching settlement-001 via estimateDailyPrintRun under standard laminar hood and CO2 incubator containment.',
    containment_mode: 'standard_laminar_hood_and_co2_incubator',
    gravity_regime: 'terrestrial_1g',
    gravity_note:
      '1.0 g terrestrial gravity supports nominal passive bubble rise and hydrogel droplet settling (baseline 0.25 purge overhead and 2.0x gantry travel factor).',
    robot_tending_mode: 'supervised_humanoid_bench_tending',
    printsPerDay: 6,
    constructOverrides: Object.freeze({
      printsPerDay: 6,
      purgeOverheadFraction: 0.25,
    }),
    benchOverrides: Object.freeze({
      travelOverheadFactor: 2.0,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.25,
      incubatorContinuousKw: 0.12,
      perfusionAndInspectionContinuousKw: 0.04,
      crewPrepMinutesPerPrint: 15,
      crewDailyOverheadHours: 0.5,
      robotTransferMinutesPerPrint: 5,
      robotTendingDutyFraction: 0.5,
    }),
  }),
  'moon-subsurface': Object.freeze({
    site_id: 'moon-subsurface',
    applicability: 'limited_envelope',
    applicability_note:
      'Reduced-gravity (0.165 g) pressurized lunar glovebox cadence (4 prints/day) with explicit buoyancy/droplet-settling purge (+0.05) and dwell (+0.4) allowances plus sealed dust-isolated filtration.',
    containment_mode: 'pressurized_lunar_glovebox_hepa_isolation',
    gravity_regime: 'lunar_partial_0_165g',
    gravity_note:
      'At 0.165 g, reduced buoyancy slows bubble disengagement and droplet settling; illustrative scheduler raises syringe purge overhead to 0.30 and gantry dwell/travel factor to 2.4 inside a pressurized glovebox.',
    robot_tending_mode: 'supervised_humanoid_glovebox_passthrough',
    printsPerDay: 4,
    constructOverrides: Object.freeze({
      printsPerDay: 4,
      purgeOverheadFraction: 0.3,
    }),
    benchOverrides: Object.freeze({
      travelOverheadFactor: 2.4,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.3,
      incubatorContinuousKw: 0.12,
      perfusionAndInspectionContinuousKw: 0.04,
      crewPrepMinutesPerPrint: 18,
      crewDailyOverheadHours: 0.6,
      robotTransferMinutesPerPrint: 6,
      robotTendingDutyFraction: 0.6,
    }),
  }),
  'mars-subsurface': Object.freeze({
    site_id: 'mars-subsurface',
    applicability: 'limited_envelope',
    applicability_note:
      'Reduced-gravity (0.38 g) pressurized Martian glovebox cadence (4 prints/day) with explicit buoyancy/droplet-settling purge (+0.03) and dwell (+0.2) allowances under infrequent transfer-window resupply constraints.',
    containment_mode: 'pressurized_martian_glovebox_containment',
    gravity_regime: 'martian_partial_0_38g',
    gravity_note:
      'At 0.38 g, moderately reduced buoyancy affects bubble clearance and droplet settling; illustrative scheduler raises syringe purge overhead to 0.28 and gantry dwell/travel factor to 2.2 inside a pressurized glovebox.',
    robot_tending_mode: 'supervised_humanoid_glovebox_passthrough',
    printsPerDay: 4,
    constructOverrides: Object.freeze({
      printsPerDay: 4,
      purgeOverheadFraction: 0.28,
    }),
    benchOverrides: Object.freeze({
      travelOverheadFactor: 2.2,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.28,
      incubatorContinuousKw: 0.12,
      perfusionAndInspectionContinuousKw: 0.04,
      crewPrepMinutesPerPrint: 18,
      crewDailyOverheadHours: 0.5,
      robotTransferMinutesPerPrint: 6,
      robotTendingDutyFraction: 0.55,
    }),
  }),
  'earth-underwater': Object.freeze({
    site_id: 'earth-underwater',
    applicability: 'limited_envelope',
    applicability_note:
      'Compact 1.0 g subsea benchtop cadence (3 prints/day) constrained by pressurized habitat volume, humidity control, and interruptible surface-umbilical power.',
    containment_mode: 'compact_subsea_benchtop_hood_and_mini_incubator',
    gravity_regime: 'terrestrial_1g_subsea_pressurized',
    gravity_note:
      '1.0 g gravity preserves nominal Earth bubble rise and droplet settling (0.25 purge overhead, 2.0x travel factor), while compact subsea bench equipment lowers hood/incubator wattages and caps daily cadence to 3 prints/day.',
    robot_tending_mode: 'supervised_compact_bench_robot_assist',
    printsPerDay: 3,
    constructOverrides: Object.freeze({
      printsPerDay: 3,
      purgeOverheadFraction: 0.25,
    }),
    benchOverrides: Object.freeze({
      travelOverheadFactor: 2.0,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.2,
      incubatorContinuousKw: 0.1,
      perfusionAndInspectionContinuousKw: 0.03,
      crewPrepMinutesPerPrint: 15,
      crewDailyOverheadHours: 0.4,
      robotTransferMinutesPerPrint: 5,
      robotTendingDutyFraction: 0.4,
    }),
  }),
  'sky-island': Object.freeze({
    site_id: 'sky-island',
    applicability: 'limited_envelope',
    applicability_note:
      'Compact 1.0 g high-altitude benchtop cadence (3 prints/day) batched around intermittent wind generation and atmospheric-condensation constraints.',
    containment_mode: 'compact_high_altitude_benchtop_hood_and_insulated_incubator',
    gravity_regime: 'terrestrial_1g_high_altitude',
    gravity_note:
      '1.0 g gravity preserves nominal Earth bubble rise and droplet settling (0.25 purge overhead, 2.0x travel factor), while intermittent high-altitude wind power limits throughput to 3 compact benchtop prints/day with modest incubator thermal margin.',
    robot_tending_mode: 'supervised_compact_bench_robot_assist',
    printsPerDay: 3,
    constructOverrides: Object.freeze({
      printsPerDay: 3,
      purgeOverheadFraction: 0.25,
    }),
    benchOverrides: Object.freeze({
      travelOverheadFactor: 2.0,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.2,
      incubatorContinuousKw: 0.11,
      perfusionAndInspectionContinuousKw: 0.03,
      crewPrepMinutesPerPrint: 15,
      crewDailyOverheadHours: 0.4,
      robotTransferMinutesPerPrint: 5,
      robotTendingDutyFraction: 0.4,
    }),
  }),
  'orbital-station': Object.freeze({
    site_id: 'orbital-station',
    applicability: 'limited_envelope',
    applicability_note:
      'Microgravity (0.0 g) extrusion/scaffold-only experimental cadence (2 prints/day) inside a sealed orbital glovebox; zero-g bubble retention, meniscus control, and cargo-resupply boundaries restrict throughput and exclude bipedal humanoid tending.',
    containment_mode: 'sealed_microgravity_orbital_glovebox',
    gravity_regime: 'microgravity_0g',
    gravity_note:
      'At 0.0 g, passive gravity settling and buoyancy degassing are absent; active bubble-trap priming/meniscus management is represented by illustrative 0.35 purge overhead, 2.8x slowed carriage/restraint factor, and scaffold-only 2-print/day experimental batches.',
    robot_tending_mode: 'anchored_articulated_glovebox_manipulator_only',
    printsPerDay: 2,
    constructOverrides: Object.freeze({
      printsPerDay: 2,
      purgeOverheadFraction: 0.35,
    }),
    benchOverrides: Object.freeze({
      travelOverheadFactor: 2.8,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.32,
      incubatorContinuousKw: 0.1,
      perfusionAndInspectionContinuousKw: 0.04,
      crewPrepMinutesPerPrint: 24,
      crewDailyOverheadHours: 0.5,
      robotTransferMinutesPerPrint: 4,
      robotTendingDutyFraction: 0.25,
    }),
  }),
  'satellite-platform': Object.freeze({
    site_id: 'satellite-platform',
    applicability: 'not_applicable',
    applicability_note:
      'Uncrewed / periodically tended microgravity satellite platform with eclipse-cycling power: no crewed wet biofabrication bench is installed (0 prints/day scheduled).',
    containment_mode: 'none_uncrewed_platform',
    gravity_regime: 'microgravity_0g_uncrewed',
    gravity_note:
      'Uncrewed eclipse-cycling satellite platform carries no wet biofabrication printer, laminar hood, or incubator; 0 prints/day scheduled.',
    robot_tending_mode: 'none_uncrewed_platform',
    printsPerDay: 0,
    constructOverrides: null,
    benchOverrides: null,
  }),
});

function isNonEmptyStr(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidResourceNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function round6(value) {
  const rounded = Math.round(value * 1e6) / 1e6;
  return rounded === 0 ? 0 : rounded;
}

/** Return a defensive copy of the preset for a canonical settlement-002 site_id. */
export function getBioLabSitePreset(siteId) {
  if (typeof siteId !== 'string' || !Object.hasOwn(MULTISITE_SITE_PRESETS, siteId)) {
    throw new RangeError(`Unknown settlement-002 bio-lab site_id: '${String(siteId)}'`);
  }
  return structuredClone(MULTISITE_SITE_PRESETS[siteId]);
}

/** Collect validation errors for a settlement-scenario/2 object (mirrors settlement_multisite.py). */
export function collectScenarioV2Errors(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.getPrototypeOf(obj) !== Object.prototype) {
    return ['scenario root must be a plain JSON object'];
  }
  const reqSet = new Set(REQUIRED_SCENARIO_V2_KEYS);
  const missing = REQUIRED_SCENARIO_V2_KEYS.filter(k => !Object.hasOwn(obj, k)).sort();
  const extra = Object.keys(obj).filter(k => !reqSet.has(k)).sort();
  if (missing.length) errors.push(`scenario missing required keys: ${missing.join(', ')}`);
  if (extra.length) errors.push(`scenario unexpected keys: ${extra.join(', ')}`);
  if (obj.schema !== SETTLEMENT_V2_SCENARIO_SCHEMA) {
    errors.push(`scenario.schema must be '${SETTLEMENT_V2_SCENARIO_SCHEMA}'`);
  }
  if (!isNonEmptyStr(obj.scenario_id)) errors.push('scenario.scenario_id must be a non-empty string');
  if (obj.synthetic !== true) errors.push('scenario.synthetic must be true');
  if (!isNonEmptyStr(obj.disclaimer)) errors.push('scenario.disclaimer must be a non-empty string');
  if (!Number.isInteger(obj.horizon_days) || obj.horizon_days <= 0) {
    errors.push('scenario.horizon_days must be a positive integer');
  }
  if (
    !obj.population ||
    typeof obj.population !== 'object' ||
    Array.isArray(obj.population) ||
    !Number.isInteger(obj.population.residents) ||
    obj.population.residents <= 0
  ) {
    errors.push('scenario.population.residents must be a positive integer');
  }
  if (!Array.isArray(obj.resources) || !obj.resources.length || !obj.resources.every(isNonEmptyStr)) {
    errors.push('scenario.resources must be a non-empty list of strings');
  } else if (new Set(obj.resources).size !== obj.resources.length) {
    errors.push('scenario.resources must not contain duplicates');
  }

  const reqSiteSet = new Set(REQUIRED_SITE_META_KEYS);
  const siteIds = new Set();
  if (!Array.isArray(obj.sites) || !obj.sites.length) {
    errors.push('scenario.sites must be a non-empty list');
  } else {
    obj.sites.forEach((site, idx) => {
      if (!site || typeof site !== 'object' || Array.isArray(site)) {
        errors.push(`scenario.sites[${idx}] must be an object`);
        return;
      }
      const skeys = Object.keys(site);
      if (skeys.length !== REQUIRED_SITE_META_KEYS.length || !skeys.every(k => reqSiteSet.has(k))) {
        errors.push(`scenario.sites[${idx}] must have exact keys ${[...REQUIRED_SITE_META_KEYS].sort().join(', ')}`);
      }
      if (!isNonEmptyStr(site.site_id)) {
        errors.push(`scenario.sites[${idx}].site_id must be a non-empty string`);
      } else if (siteIds.has(site.site_id)) {
        errors.push(`duplicate scenario site_id: '${site.site_id}'`);
      } else {
        siteIds.add(site.site_id);
      }
      if (!VALID_SITE_TIERS.includes(site.tier)) {
        errors.push(`scenario.sites[${idx}].tier must be one of ${VALID_SITE_TIERS.join(', ')}`);
      }
      if (!isValidResourceNumber(site.gravity_g)) {
        errors.push(`scenario.sites[${idx}].gravity_g must be a finite non-negative number`);
      }
      for (const key of ['title', 'atmosphere_mode', 'resupply_mode', 'source_fixture']) {
        if (!isNonEmptyStr(site[key])) {
          errors.push(`scenario.sites[${idx}].${key} must be a non-empty string`);
        }
      }
    });
  }

  if (!Array.isArray(obj.deferred_sites)) {
    errors.push('scenario.deferred_sites must be a list');
  } else {
    obj.deferred_sites.forEach((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`scenario.deferred_sites[${idx}] must be an object`);
        return;
      }
      for (const key of ['site_id', 'status', 'boundary_ref', 'reason']) {
        if (!isNonEmptyStr(item[key])) {
          errors.push(`scenario.deferred_sites[${idx}].${key} must be a non-empty string`);
        }
      }
    });
  }

  const zoneIds = new Set();
  const seenRepos = new Set();
  if (!Array.isArray(obj.zones) || !obj.zones.length) {
    errors.push('scenario.zones must be a non-empty list');
  } else {
    obj.zones.forEach((zone, idx) => {
      if (!zone || typeof zone !== 'object' || Array.isArray(zone)) {
        errors.push(`scenario.zones[${idx}] must be an object`);
        return;
      }
      if (!isNonEmptyStr(zone.zone_id)) {
        errors.push(`scenario.zones[${idx}].zone_id must be a non-empty string`);
      } else if (zoneIds.has(zone.zone_id)) {
        errors.push(`duplicate scenario zone_id: '${zone.zone_id}'`);
      } else {
        zoneIds.add(zone.zone_id);
      }
      if (!isNonEmptyStr(zone.title)) errors.push(`scenario.zones[${idx}].title must be a non-empty string`);
      if (!Array.isArray(zone.repos) || !zone.repos.length || !zone.repos.every(isNonEmptyStr)) {
        errors.push(`scenario.zones[${idx}].repos must be a non-empty list of strings`);
      } else {
        for (const repo of zone.repos) {
          if (seenRepos.has(repo)) errors.push(`duplicate repo across scenario zones: '${repo}'`);
          seenRepos.add(repo);
        }
      }
    });
  }

  const serviceIds = new Set();
  if (!Array.isArray(obj.services) || !obj.services.length) {
    errors.push('scenario.services must be a non-empty list');
  } else {
    obj.services.forEach((svc, idx) => {
      if (!svc || typeof svc !== 'object' || Array.isArray(svc)) {
        errors.push(`scenario.services[${idx}] must be an object`);
        return;
      }
      if (!isNonEmptyStr(svc.service_id)) {
        errors.push(`scenario.services[${idx}].service_id must be a non-empty string`);
      } else if (serviceIds.has(svc.service_id)) {
        errors.push(`duplicate scenario service_id: '${svc.service_id}'`);
      } else {
        serviceIds.add(svc.service_id);
      }
      if (!zoneIds.has(svc.provider_zone)) {
        errors.push(`scenario.services[${idx}].provider_zone '${String(svc.provider_zone)}' is not a declared zone_id`);
      }
      if (!isNonEmptyStr(svc.description)) {
        errors.push(`scenario.services[${idx}].description must be a non-empty string`);
      }
    });
  }

  return errors;
}

/** Validate a settlement-scenario/2 object and return a defensive copy. */
export function validateSettlementScenarioV2(raw) {
  assertPlainRecord(raw, 'scenario');
  const snapshot = structuredClone(raw);
  canonicalSettlementJson(snapshot);
  const errors = collectScenarioV2Errors(snapshot);
  if (errors.length) throw new RangeError(`Invalid settlement-002 scenario:\n- ${errors.join('\n- ')}`);
  return snapshot;
}

function collectResourceListErrors(resources, canonicalResources, prefix) {
  const errors = [];
  const canonicalSet = new Set(canonicalResources);
  const seenResources = new Set();
  const seenPairs = new Set();
  const reqResSet = new Set(REQUIRED_RESOURCE_KEYS);
  if (!Array.isArray(resources)) {
    return [`${prefix} must be a list`];
  }

  resources.forEach((entry, idx) => {
    const ep = `${prefix}[${idx}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`${ep} must be an object`);
      return;
    }
    const emissing = REQUIRED_RESOURCE_KEYS.filter(k => !Object.hasOwn(entry, k)).sort();
    const eextra = Object.keys(entry).filter(k => !reqResSet.has(k)).sort();
    if (emissing.length) errors.push(`${ep} missing keys: ${emissing.join(', ')}`);
    if (eextra.length) errors.push(`${ep} unexpected keys: ${eextra.join(', ')}`);

    const res = entry.resource;
    if (!canonicalSet.has(res)) {
      errors.push(`${ep}.resource '${String(res)}' is not in scenario.resources`);
    } else {
      seenResources.add(res);
    }

    const direction = entry.direction;
    if (!VALID_RESOURCE_DIRECTIONS.includes(direction)) {
      errors.push(`${ep}.direction must be 'demand' or 'supply'`);
    } else if (canonicalSet.has(res)) {
      const pair = `${res}::${direction}`;
      if (seenPairs.has(pair)) errors.push(`${ep} duplicates resource+direction (${res}, ${direction})`);
      seenPairs.add(pair);
    }

    const status = entry.status;
    const value = entry.value;
    if (!VALID_RESOURCE_STATUSES.includes(status)) {
      errors.push(`${ep}.status must be one of ${VALID_RESOURCE_STATUSES.join(', ')}`);
    } else if (status === 'not_assessed') {
      if (value !== null) errors.push(`${ep}.value must be null when status is 'not_assessed'`);
    } else if (value === null) {
      errors.push(`${ep}.value must be a number when status is '${status}'`);
    } else if (!isValidResourceNumber(value)) {
      errors.push(`${ep}.value must be a finite non-negative number`);
    }

    if (!isNonEmptyStr(entry.basis)) errors.push(`${ep}.basis must be a non-empty string`);
    if (!isNonEmptyStr(entry.source_ref)) errors.push(`${ep}.source_ref must be a non-empty string`);
  });

  const missing = canonicalResources.filter(r => !seenResources.has(r));
  if (missing.length) {
    errors.push(`${prefix} must cover all ${canonicalResources.length} canonical resources; missing: ${missing.join(', ')}`);
  }
  return errors;
}

/** Collect validation errors for a settlement-contribution/2 object against a loaded v2 scenario. */
export function collectContributionV2Errors(obj, scenario, expectedScenarioSha256) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.getPrototypeOf(obj) !== Object.prototype) {
    return ['contribution root must be a plain JSON object'];
  }
  const reqSet = new Set(REQUIRED_CONTRIBUTION_V2_KEYS);
  const missing = REQUIRED_CONTRIBUTION_V2_KEYS.filter(k => !Object.hasOwn(obj, k)).sort();
  const extra = Object.keys(obj).filter(k => !reqSet.has(k)).sort();
  if (missing.length) errors.push(`missing required top-level keys: ${missing.join(', ')}`);
  if (extra.length) errors.push(`unexpected top-level keys: ${extra.join(', ')}`);

  if (obj.schema !== SETTLEMENT_V2_CONTRIBUTION_SCHEMA) {
    errors.push(`schema must be '${SETTLEMENT_V2_CONTRIBUTION_SCHEMA}', got '${String(obj.schema)}'`);
  }
  if (obj.scenario_id !== scenario.scenario_id) {
    errors.push(`scenario_id must be '${scenario.scenario_id}', got '${String(obj.scenario_id)}'`);
  }
  if (typeof obj.scenario_sha256 !== 'string' || !SHA256_RE.test(obj.scenario_sha256)) {
    errors.push('scenario_sha256 must be a 64-character lowercase hex string');
  } else if (obj.scenario_sha256 !== expectedScenarioSha256) {
    errors.push(`scenario_sha256 mismatch: expected ${expectedScenarioSha256}, got ${obj.scenario_sha256}`);
  }
  if (obj.synthetic !== true) errors.push('synthetic must be boolean true');

  const zoneMap = new Map(scenario.zones.map(z => [z.zone_id, new Set(z.repos)]));
  if (!isNonEmptyStr(obj.zone_id) || !zoneMap.has(obj.zone_id)) {
    errors.push(`zone_id '${String(obj.zone_id)}' is not declared in scenario.zones`);
  }
  if (!isNonEmptyStr(obj.repo)) {
    errors.push('repo must be a non-empty string');
  } else if (zoneMap.has(obj.zone_id) && !zoneMap.get(obj.zone_id).has(obj.repo)) {
    errors.push(`repo '${obj.repo}' is not listed under zone '${obj.zone_id}'`);
  }
  if (!isNonEmptyStr(obj.generated_by)) errors.push('generated_by must be a non-empty string');

  // Site profiles
  const expectedSiteIds = scenario.sites.map(s => s.site_id);
  const expectedSiteSet = new Set(expectedSiteIds);
  const canonicalResources = [...scenario.resources];
  const reqSpSet = new Set(REQUIRED_SITE_PROFILE_KEYS);
  const seenSites = new Set();
  if (!Array.isArray(obj.site_profiles)) {
    errors.push('site_profiles must be a list');
  } else {
    obj.site_profiles.forEach((sp, idx) => {
      const spPrefix = `site_profiles[${idx}]`;
      if (!sp || typeof sp !== 'object' || Array.isArray(sp)) {
        errors.push(`${spPrefix} must be an object`);
        return;
      }
      const smissing = REQUIRED_SITE_PROFILE_KEYS.filter(k => !Object.hasOwn(sp, k)).sort();
      const sextra = Object.keys(sp).filter(k => !reqSpSet.has(k)).sort();
      if (smissing.length) errors.push(`${spPrefix} missing keys: ${smissing.join(', ')}`);
      if (sextra.length) errors.push(`${spPrefix} unexpected keys: ${sextra.join(', ')}`);

      const sid = sp.site_id;
      if (!expectedSiteSet.has(sid)) {
        errors.push(`${spPrefix}.site_id '${String(sid)}' is not declared in scenario.sites`);
      } else if (seenSites.has(sid)) {
        errors.push(`${spPrefix} duplicates site_id '${sid}'`);
      } else {
        seenSites.add(sid);
      }

      if (!VALID_APPLICABILITIES.includes(sp.applicability)) {
        errors.push(`${spPrefix}.applicability must be one of ${VALID_APPLICABILITIES.join(', ')}`);
      }
      if (!isNonEmptyStr(sp.applicability_note)) {
        errors.push(`${spPrefix}.applicability_note must be a non-empty string`);
      }
      errors.push(...collectResourceListErrors(sp.resources, canonicalResources, `${spPrefix}.resources`));
    });

    const missingSites = expectedSiteIds.filter(s => !seenSites.has(s));
    if (missingSites.length) {
      errors.push(
        `site_profiles must cover all ${expectedSiteIds.length} scenario sites; missing: ${missingSites.join(', ')}`,
      );
    }
  }

  // Services
  const canonicalServiceIds = new Set(scenario.services.map(s => s.service_id));
  const reqSvcSet = new Set(REQUIRED_SERVICE_KEYS);
  const seenSvc = new Set();
  if (!Array.isArray(obj.services)) {
    errors.push('services must be a list');
  } else {
    obj.services.forEach((entry, idx) => {
      const prefix = `services[${idx}]`;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${prefix} must be an object`);
        return;
      }
      const emissing = REQUIRED_SERVICE_KEYS.filter(k => !Object.hasOwn(entry, k)).sort();
      const eextra = Object.keys(entry).filter(k => !reqSvcSet.has(k)).sort();
      if (emissing.length) errors.push(`${prefix} missing keys: ${emissing.join(', ')}`);
      if (eextra.length) errors.push(`${prefix} unexpected keys: ${eextra.join(', ')}`);

      const sid = entry.service_id;
      if (typeof sid !== 'string' || (!canonicalServiceIds.has(sid) && !EXTENSION_SERVICE_RE.test(sid))) {
        errors.push(`${prefix}.service_id '${String(sid)}' must be a canonical service id or x_* extension`);
      }
      if (!VALID_SERVICE_DIRECTIONS.includes(entry.direction)) {
        errors.push(`${prefix}.direction must be 'provides' or 'needs'`);
      }
      const czone = entry.counterpart_zone;
      if (czone !== null && !zoneMap.has(czone)) {
        errors.push(`${prefix}.counterpart_zone '${String(czone)}' must be null or a declared zone_id`);
      }
      if (!VALID_SERVICE_STATUSES.includes(entry.status)) {
        errors.push(`${prefix}.status must be one of ${VALID_SERVICE_STATUSES.join(', ')}`);
      }
      if (!isNonEmptyStr(entry.description)) {
        errors.push(`${prefix}.description must be a non-empty string`);
      }
      if (typeof sid === 'string' && typeof entry.direction === 'string' && (czone === null || typeof czone === 'string')) {
        const key = `${sid}::${entry.direction}::${czone === null ? 'null' : czone}`;
        if (seenSvc.has(key)) errors.push(`${prefix} duplicates service entry (${sid}, ${entry.direction}, ${String(czone)})`);
        seenSvc.add(key);
      }
    });
  }

  // Dependencies
  const reqDepSet = new Set(REQUIRED_DEPENDENCY_KEYS);
  const seenDeps = new Set();
  if (!Array.isArray(obj.dependencies)) {
    errors.push('dependencies must be a list');
  } else {
    obj.dependencies.forEach((entry, idx) => {
      const prefix = `dependencies[${idx}]`;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${prefix} must be an object`);
        return;
      }
      const ekeys = Object.keys(entry);
      if (ekeys.length !== REQUIRED_DEPENDENCY_KEYS.length || !ekeys.every(k => reqDepSet.has(k))) {
        errors.push(`${prefix} must have exact keys ${REQUIRED_DEPENDENCY_KEYS.join(', ')}`);
      }
      if (!isNonEmptyStr(entry.on_repo)) errors.push(`${prefix}.on_repo must be a non-empty string`);
      if (!isNonEmptyStr(entry.reason)) errors.push(`${prefix}.reason must be a non-empty string`);
      if (typeof entry.on_repo === 'string' && typeof entry.reason === 'string') {
        const pair = `${entry.on_repo}::${entry.reason}`;
        if (seenDeps.has(pair)) errors.push(`${prefix} duplicates dependency (${entry.on_repo})`);
        seenDeps.add(pair);
      }
    });
  }

  // Gates
  if (!Array.isArray(obj.gates) || !obj.gates.every(isNonEmptyStr)) {
    errors.push('gates must be a list of non-empty strings');
  } else if (new Set(obj.gates).size !== obj.gates.length) {
    errors.push('gates must not contain duplicates');
  }

  return errors;
}

/** Validate a settlement-contribution/2 object and return a defensive copy. */
export function validateSettlementContributionV2(raw, scenario, expectedScenarioSha256) {
  const validScenario = validateSettlementScenarioV2(scenario);
  if (typeof expectedScenarioSha256 !== 'string' || !SHA256_RE.test(expectedScenarioSha256)) {
    throw new TypeError('expectedScenarioSha256 must be a 64-character lowercase hex string');
  }
  assertPlainRecord(raw, 'contribution');
  const snapshot = structuredClone(raw);
  canonicalSettlementJson(snapshot);
  const errors = collectContributionV2Errors(snapshot, validScenario, expectedScenarioSha256);
  if (errors.length) {
    throw new RangeError(`Invalid settlement-002 contribution:\n- ${errors.join('\n- ')}`);
  }
  return snapshot;
}

/** Collect validation errors for a settlement-desk-handoff/1 object. */
export function collectDeskHandoffErrors(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.getPrototypeOf(obj) !== Object.prototype) {
    return ['desk handoff root must be a plain JSON object'];
  }
  const reqSet = new Set(REQUIRED_DESK_HANDOFF_KEYS);
  const missing = REQUIRED_DESK_HANDOFF_KEYS.filter(k => !Object.hasOwn(obj, k)).sort();
  const extra = Object.keys(obj).filter(k => !reqSet.has(k)).sort();
  if (missing.length) errors.push(`missing required top-level keys: ${missing.join(', ')}`);
  if (extra.length) errors.push(`unexpected top-level keys: ${extra.join(', ')}`);

  if (obj.schema !== SETTLEMENT_DESK_HANDOFF_SCHEMA) {
    errors.push(`schema must be '${SETTLEMENT_DESK_HANDOFF_SCHEMA}', got '${String(obj.schema)}'`);
  }
  if (!isNonEmptyStr(obj.scenario_id)) errors.push('scenario_id must be a non-empty string');
  if (!isNonEmptyStr(obj.repo)) errors.push('repo must be a non-empty string');
  if (!isNonEmptyStr(obj.zone_id)) errors.push('zone_id must be a non-empty string');
  if (!isNonEmptyStr(obj.service_id)) errors.push('service_id must be a non-empty string');
  if (obj.synthetic !== true) errors.push('synthetic must be boolean true');
  if (obj.scientific_review !== 'unrecorded_in_catalog') {
    errors.push("scientific_review must be 'unrecorded_in_catalog'");
  }
  if (obj.confirmatory_claim_allowed !== false) {
    errors.push('confirmatory_claim_allowed must be boolean false');
  }
  if (!isNonEmptyStr(obj.summary)) errors.push('summary must be a non-empty string');
  if (!isNonEmptyStr(obj.generated_by)) errors.push('generated_by must be a non-empty string');

  const reqArtSet = new Set(REQUIRED_PINNED_ARTIFACT_KEYS);
  const seenPaths = new Set();
  if (!Array.isArray(obj.pinned_artifacts) || !obj.pinned_artifacts.length) {
    errors.push('pinned_artifacts must be a non-empty list');
  } else {
    obj.pinned_artifacts.forEach((art, idx) => {
      const prefix = `pinned_artifacts[${idx}]`;
      if (!art || typeof art !== 'object' || Array.isArray(art)) {
        errors.push(`${prefix} must be an object`);
        return;
      }
      const akeys = Object.keys(art);
      if (akeys.length !== REQUIRED_PINNED_ARTIFACT_KEYS.length || !akeys.every(k => reqArtSet.has(k))) {
        errors.push(`${prefix} must have exact keys ${[...REQUIRED_PINNED_ARTIFACT_KEYS].sort().join(', ')}`);
      }
      if (!isNonEmptyStr(art.path) || art.path.startsWith('/') || art.path.includes('..') || art.path.includes('\\')) {
        errors.push(`${prefix}.path must be a safe repo-relative POSIX path`);
      } else if (seenPaths.has(art.path)) {
        errors.push(`${prefix} duplicates artifact path '${art.path}'`);
      } else {
        seenPaths.add(art.path);
      }
      if (!isNonEmptyStr(art.role)) errors.push(`${prefix}.role must be a non-empty string`);
      if (!Number.isInteger(art.bytes) || art.bytes <= 0) {
        errors.push(`${prefix}.bytes must be a positive integer`);
      }
      if (typeof art.sha256 !== 'string' || !SHA256_RE.test(art.sha256)) {
        errors.push(`${prefix}.sha256 must be a 64-character lowercase hex string`);
      }
    });
  }

  if (!Array.isArray(obj.open_gates) || !obj.open_gates.length || !obj.open_gates.every(isNonEmptyStr)) {
    errors.push('open_gates must be a non-empty list of non-empty strings');
  } else if (new Set(obj.open_gates).size !== obj.open_gates.length) {
    errors.push('open_gates must not contain duplicates');
  }

  return errors;
}

/** Validate a settlement-desk-handoff/1 object and return a defensive copy. */
export function validateSettlementDeskHandoff(raw) {
  assertPlainRecord(raw, 'deskHandoff');
  const snapshot = structuredClone(raw);
  canonicalSettlementJson(snapshot);
  const errors = collectDeskHandoffErrors(snapshot);
  if (errors.length) {
    throw new RangeError(`Invalid settlement desk handoff:\n- ${errors.join('\n- ')}`);
  }
  return snapshot;
}

/** Schedule a single site's synthetic bio-lab print-run cadence and robot tending using
 * estimateDailyPrintRun with explicit gravity-settling and containment adjustments. */
export function scheduleBioLabSite(
  siteMeta,
  kroghRecord = DEFAULT_KROGH_HANDOFF_RECORD,
  overrides = null,
) {
  assertPlainRecord(siteMeta, 'siteMeta');
  const preset = getBioLabSitePreset(siteMeta.site_id);
  const validatedKrogh = validateVascularSupplyRecord(kroghRecord);

  let effectiveConstructOverrides = preset.constructOverrides ? { ...preset.constructOverrides } : null;
  let effectiveBenchOverrides = preset.benchOverrides ? { ...preset.benchOverrides } : null;
  if (overrides !== null && overrides !== undefined) {
    assertAllowedKeys(overrides, ['construct', 'bench'], 'scheduleOverrides');
    if (preset.applicability === 'not_applicable') {
      throw new RangeError(`Cannot apply active print-run overrides to not_applicable site '${siteMeta.site_id}'`);
    }
    if (overrides.construct) {
      assertPlainRecord(overrides.construct, 'scheduleOverrides.construct');
      effectiveConstructOverrides = { ...effectiveConstructOverrides, ...overrides.construct };
    }
    if (overrides.bench) {
      assertPlainRecord(overrides.bench, 'scheduleOverrides.bench');
      effectiveBenchOverrides = { ...effectiveBenchOverrides, ...overrides.bench };
    }
  }

  if (preset.applicability === 'not_applicable') {
    const krogh = evaluateVascularSupply(validatedKrogh);
    const nozzle = evaluateNozzleShear({ ...NOZZLE_SHEAR_DEFAULTS }, HYPOTHETICAL_DENSITY_KG_PER_M3);
    return {
      site_id: siteMeta.site_id,
      title: siteMeta.title,
      tier: siteMeta.tier,
      gravity_g: siteMeta.gravity_g,
      atmosphere_mode: siteMeta.atmosphere_mode,
      resupply_mode: siteMeta.resupply_mode,
      applicability: preset.applicability,
      applicability_note: preset.applicability_note,
      containment_mode: preset.containment_mode,
      gravity_regime: preset.gravity_regime,
      gravity_note: preset.gravity_note,
      robot_tending_mode: preset.robot_tending_mode,
      printsPerDay: 0,
      printRun: null,
      referenceKroghCriticalRadiusUm: krogh.computed.kroghCriticalRadiusUm,
      referenceNozzleLaminarHolds: nozzle.laminarAssumptionHolds,
      daily: {
        printsPerDay: 0,
        activePrintHoursPerDay: 0,
        hoodHoursPerDay: 0,
        consumablesBioinkKgPerDay: 0,
        electricityBreakdownKwh: {
          printer: 0,
          laminarHood: 0,
          incubator: 0,
          perfusionAndInspection: 0,
        },
        electricityKwhPerDay: 0,
        crewHoursPerDay: 0,
        robotHoursPerDay: 0,
      },
    };
  }

  const baseConfig = defaultDailyPrintRunConfig(validatedKrogh);
  const siteConfig = validateDailyPrintRunConfig({
    vascularSupply: baseConfig.vascularSupply,
    nozzleShear: baseConfig.nozzleShear,
    construct: { ...baseConfig.construct, ...effectiveConstructOverrides },
    bench: { ...baseConfig.bench, ...effectiveBenchOverrides },
  });
  const printRun = estimateDailyPrintRun(siteConfig);

  return {
    site_id: siteMeta.site_id,
    title: siteMeta.title,
    tier: siteMeta.tier,
    gravity_g: siteMeta.gravity_g,
    atmosphere_mode: siteMeta.atmosphere_mode,
    resupply_mode: siteMeta.resupply_mode,
    applicability: preset.applicability,
    applicability_note: preset.applicability_note,
    containment_mode: preset.containment_mode,
    gravity_regime: preset.gravity_regime,
    gravity_note: preset.gravity_note,
    robot_tending_mode: preset.robot_tending_mode,
    printsPerDay: printRun.daily.printsPerDay,
    printRun,
    referenceKroghCriticalRadiusUm: printRun.kroghSummary.kroghCriticalRadiusUm,
    referenceNozzleLaminarHolds: printRun.nozzleShearCheck.laminarAssumptionHolds,
    daily: structuredClone(printRun.daily),
  };
}

/** Schedule all 7 settlement-002 sites sorted lexicographically by site_id. */
export function scheduleAllBioLabSites(scenario, kroghRecord = DEFAULT_KROGH_HANDOFF_RECORD) {
  const validScenario = validateSettlementScenarioV2(scenario);
  const validatedKrogh = validateVascularSupplyRecord(kroghRecord);
  const sortedSites = [...validScenario.sites].sort((a, b) =>
    a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0,
  );
  const sites = sortedSites.map(siteMeta => scheduleBioLabSite(siteMeta, validatedKrogh));
  return {
    schema: MULTISITE_SCHEDULER_SCHEMA,
    scenario_id: validScenario.scenario_id,
    synthetic: true,
    calibrated: false,
    sites,
    notices: [...MULTISITE_NOTICES],
  };
}

function buildSiteResources(siteSchedule) {
  const { site_id, gravity_g, containment_mode, gravity_note, robot_tending_mode, daily, printRun } = siteSchedule;

  if (siteSchedule.applicability === 'not_applicable') {
    return [
      {
        resource: 'electricity_kwh_per_day',
        direction: 'demand',
        value: 0,
        status: 'declared_assumption',
        basis:
          `Uncrewed/tended satellite platform (${site_id}, ${gravity_g} g, ${containment_mode}): ` +
          'no bioprinter, laminar hood, CO2 incubator, or perfusion bench is installed (0 prints/day, 0 kWh/day demand).',
        source_ref: 'src/settlement-multisite.js; examples/settlement-002/scenario.json',
      },
      {
        resource: 'water_l_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'bioprinting-workbench models no fluid washdown, sterilizer steam, or media water balance across any site (docs/LAB_FABRICATION_CONTEXT.md); utility water demand is not imputed.',
        source_ref: 'docs/LAB_FABRICATION_CONTEXT.md; src/hardware-costs.js',
      },
      {
        resource: 'floor_area_m2',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'Bench equipment artwork in src/scene.js uses arbitrary scene units without physical room dimensions; uncrewed satellite-platform floor area is not modeled or imputed.',
        source_ref: 'docs/LAB_FABRICATION_CONTEXT.md; src/scene.js',
      },
      {
        resource: 'crew_hours_per_day',
        direction: 'demand',
        value: 0,
        status: 'declared_assumption',
        basis:
          `Uncrewed/periodically tended satellite platform (${site_id}): no resident crew bioprinting bench operations scheduled (0 crew-h/day).`,
        source_ref: 'src/settlement-multisite.js; examples/settlement-002/scenario.json',
      },
      {
        resource: 'robot_hours_per_day',
        direction: 'demand',
        value: 0,
        status: 'declared_assumption',
        basis:
          `Uncrewed satellite platform (${site_id}): no bioprinting bench is installed to tend (0 robot-h/day; BG-001..015 remain UNRESOLVED).`,
        source_ref: 'src/settlement-multisite.js; docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'drone_flight_minutes_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis: 'Biofabrication bench does not model or request aerial drone flight minutes; not imputed.',
        source_ref: 'docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'oxygen_kg_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'Microscale slab/Krogh oxygen models (src/oxygen.js, src/vascular-supply.js, src/oxygen-handoff.js) are uncalibrated synthetic transport idealizations (not_a_calibration: true); room/platform O2 demand is not imputed.',
        source_ref: 'docs/OXYGEN_HANDOFF.md; docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'consumables_kg_per_day',
        direction: 'demand',
        value: 0,
        status: 'derived',
        basis:
          `Derived from scheduleBioLabSite on uncrewed ${site_id}: 0 synthetic print runs/day * per-print bioink mass = 0 kg/day. Single-use sterile plasticware carries no unit masses and is never imputed.`,
        source_ref: 'src/settlement-multisite.js; src/settlement-contribution.js',
      },
      {
        resource: 'food_kcal_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis: 'Biofabrication tissue-model research bench neither produces nor models caloric food supply or demand; not imputed.',
        source_ref: 'README.md',
      },
    ];
  }

  const { construct, bench } = printRun.config;
  const ks = printRun.kroghSummary;
  const pp = printRun.perPrint;
  const eb = daily.electricityBreakdownKwh;
  const kroghBasis = ks.kroghCriticalRadiusUm === null
    ? 'Krogh model not supply-limiting at the 10 mm cap (channel void fraction 0)'
    : `Krogh handoff fixture (r0 = ${ks.channelRadiusUm} um, R_crit = ${ks.kroghCriticalRadiusUm.toFixed(6)} um, channel void fraction = ${ks.channelVoidFraction.toFixed(6)})`;

  const robotQualifier = site_id === 'orbital-station'
    ? 'anchored/articulated glovebox manipulator tending only (bipedal humanoid locomotion is not applicable in 0.0 g)'
    : `supervised robot tending (${robot_tending_mode})`;

  return [
    {
      resource: 'electricity_kwh_per_day',
      direction: 'demand',
      value: daily.electricityKwhPerDay,
      status: 'declared_assumption',
      basis:
        `Synthetic ${site_id} (${gravity_g} g, ${containment_mode}) bio-lab electrical demand via estimateDailyPrintRun for ` +
        `${construct.printsPerDay} prints/day: active printer (${daily.activePrintHoursPerDay.toFixed(6)} h/day * ${bench.printerActiveKw} kW = ` +
        `${eb.printer.toFixed(6)} kWh/day, anchored to 60 W psu-12v in src/hardware-costs.js), hood/glovebox (${daily.hoodHoursPerDay.toFixed(6)} h/day * ` +
        `${bench.hoodActiveKw} kW = ${eb.laminarHood.toFixed(6)} kWh/day), continuous incubator (24 h * ${bench.incubatorContinuousKw} kW = ` +
        `${eb.incubator.toFixed(6)} kWh/day), and continuous perfusion/inspection (24 h * ${bench.perfusionAndInspectionContinuousKw} kW = ` +
        `${eb.perfusionAndInspection.toFixed(6)} kWh/day). Marked declared_assumption because bench wattages and site containment adjustments are illustrative, not metered hardware telemetry.`,
      source_ref: 'src/settlement-multisite.js; src/settlement-contribution.js; src/hardware-costs.js; docs/LAB_FABRICATION_CONTEXT.md',
    },
    {
      resource: 'water_l_per_day',
      direction: 'demand',
      value: null,
      status: 'not_assessed',
      basis:
        'bioprinting-workbench models no fluid washdown, autoclave/pressure-sterilizer steam, or perfusion/media water balance ' +
        '(docs/LAB_FABRICATION_CONTEXT.md states no flow, pressure, or sterility solver runs; src/hardware-costs.js lists 500 mL/month basal medium without bench utility water consumption). Utility water demand is not imputed.',
      source_ref: 'docs/LAB_FABRICATION_CONTEXT.md; src/hardware-costs.js',
    },
    {
      resource: 'floor_area_m2',
      direction: 'demand',
      value: null,
      status: 'not_assessed',
      basis:
        'Bench equipment in src/scene.js and assets/*.glb uses original illustrative artwork in arbitrary scene units without physical room dimensions (docs/LAB_FABRICATION_CONTEXT.md). Bench floor area is not imputed.',
      source_ref: 'docs/LAB_FABRICATION_CONTEXT.md; src/scene.js',
    },
    {
      resource: 'crew_hours_per_day',
      direction: 'demand',
      value: daily.crewHoursPerDay,
      status: 'declared_assumption',
      basis:
        `Synthetic ${site_id} (${gravity_g} g, ${containment_mode}) bio-lab crew staffing assumption for ${construct.printsPerDay} print runs/day: ` +
        `${construct.printsPerDay} prints * ${bench.crewPrepMinutesPerPrint} min/print (hydrogel preparation, syringe degassing/loading, gravimetric/pH QC, and microscopy inspection) + ` +
        `${bench.crewDailyOverheadHours} h/day daily bench hygiene and run-record review = ${daily.crewHoursPerDay} h/day. Illustrative operational assumption, not measured lab timing.`,
      source_ref: 'src/settlement-multisite.js; src/settlement-contribution.js; src/hardware-costs.js',
    },
    {
      resource: 'robot_hours_per_day',
      direction: 'demand',
      value: daily.robotHoursPerDay,
      status: 'declared_assumption',
      basis:
        `Synthetic ${site_id} (${gravity_g} g) ${robotQualifier} linked to estimateDailyPrintRun: ${construct.printsPerDay} prints/day * ` +
        `${bench.robotTransferMinutesPerPrint} min/print plate/cartridge transfer + ${Math.round(bench.robotTendingDutyFraction * 100)}% tending duty across ` +
        `${daily.activePrintHoursPerDay.toFixed(6)} h/day active extrusion runtime (travel/dwell factor ${bench.travelOverheadFactor}x) = ` +
        `${daily.robotHoursPerDay} h/day. Concept-level assumption only; BG-001..015 and robotics authorization remain unresolved.`,
      source_ref: 'src/settlement-multisite.js; src/settlement-contribution.js; docs/LAB_FABRICATION_CONTEXT.md',
    },
    {
      resource: 'drone_flight_minutes_per_day',
      direction: 'demand',
      value: null,
      status: 'not_assessed',
      basis: 'Indoor biofabrication bench does not model or request aerial drone flight minutes; unmodeled and not imputed.',
      source_ref: 'docs/LAB_FABRICATION_CONTEXT.md',
    },
    {
      resource: 'oxygen_kg_per_day',
      direction: 'demand',
      value: null,
      status: 'not_assessed',
      basis:
        'Microscale slab/Krogh oxygen models (src/oxygen.js, src/vascular-supply.js, src/oxygen-handoff.js) are uncalibrated synthetic transport idealizations ' +
        '(not_a_calibration: true, not_a_pump_flow: true), and incubator gas-exchange demand is not modeled (docs/LAB_FABRICATION_CONTEXT.md). Room-level oxygen demand is not imputed.',
      source_ref: 'docs/OXYGEN_HANDOFF.md; docs/LAB_FABRICATION_CONTEXT.md',
    },
    {
      resource: 'consumables_kg_per_day',
      direction: 'demand',
      value: daily.consumablesBioinkKgPerDay,
      status: 'derived',
      basis:
        `Derived via estimateDailyPrintRun for ${site_id} (${gravity_g} g) from ${kroghBasis}, ${construct.widthMm}x${construct.depthMm}x${construct.heightMm} mm ` +
        `(${pp.grossVolumeMm3} mm3) construct envelope with ${construct.matrixFillFraction} porous scaffold fill and ${construct.purgeOverheadFraction} syringe purge overhead ` +
        `(${pp.totalInkVolumeMm3.toFixed(6)} mm3/print at HYPOTHETICAL_DENSITY_KG_PER_M3 = ${HYPOTHETICAL_DENSITY_KG_PER_M3} kg/m3 = ` +
        `${pp.bioinkMassKg.toFixed(6)} kg/print) across ${construct.printsPerDay} synthetic print runs/day = ${daily.consumablesBioinkKgPerDay} kg/day hydrogel and sacrificial bioink. ` +
        `${gravity_note} Single-use plasticware, 0.22 um filters, and gloves in src/hardware-costs.js carry no unit masses and are not imputed.`,
      source_ref:
        'src/settlement-multisite.js; src/settlement-contribution.js; tests/fixtures/oxygen-handoff/krogh-example-input.json; src/vascular-supply.js; src/nozzle-shear.js',
    },
    {
      resource: 'food_kcal_per_day',
      direction: 'demand',
      value: null,
      status: 'not_assessed',
      basis: 'Biofabrication tissue-model research bench neither produces nor models caloric food supply or demand; not imputed.',
      source_ref: 'README.md',
    },
  ];
}

/** Build bioprinting-workbench's 7-site settlement-contribution/2 object. */
export function buildSettlementContributionV2({
  scenario,
  scenarioSha256,
  kroghRecord = DEFAULT_KROGH_HANDOFF_RECORD,
  generatedBy = SETTLEMENT_V2_GENERATED_BY,
}) {
  const validScenario = validateSettlementScenarioV2(scenario);
  if (typeof scenarioSha256 !== 'string' || !SHA256_RE.test(scenarioSha256)) {
    throw new TypeError('scenarioSha256 must be a 64-character lowercase hex string');
  }
  if (!isNonEmptyStr(generatedBy)) {
    throw new TypeError('generatedBy must be a non-empty string');
  }

  const schedule = scheduleAllBioLabSites(validScenario, kroghRecord);
  const bySite = new Map(schedule.sites.map(s => [s.site_id, s]));
  const earth = bySite.get('earth-subsurface');
  const orbital = bySite.get('orbital-station');

  const siteProfiles = schedule.sites.map(siteSchedule => ({
    site_id: siteSchedule.site_id,
    applicability: siteSchedule.applicability,
    applicability_note: siteSchedule.applicability_note,
    resources: buildSiteResources(siteSchedule),
  }));

  const contribution = {
    schema: SETTLEMENT_V2_CONTRIBUTION_SCHEMA,
    scenario_id: validScenario.scenario_id,
    scenario_sha256: scenarioSha256,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    synthetic: true,
    site_profiles: siteProfiles,
    services: [
      {
        service_id: 'tissue_model_research',
        direction: 'provides',
        counterpart_zone: 'medical-research',
        status: 'derived',
        description:
          'Provides synthetic 7-site bioprinting geometry, Krogh/slab vascular oxygen-supply idealizations (synthetic-oxygen-profile/1), ' +
          'nozzle-shear reference checks, multi-site daily print-run schedules, and Research Desk handoffs (settlement-desk-handoff/1) ' +
          'for medical-research review (illustrative only; no biological, viability, sterility, or clinical readiness claimed).',
      },
      {
        service_id: 'oxygen_transport_modeling',
        direction: 'needs',
        counterpart_zone: 'bio-lab',
        status: 'derived',
        description:
          'Needs spherical organoid diffusion-reaction comparison (organoid-oxygen-lab) against exported slab and Krogh planar-limit ' +
          'synthetic-oxygen-profile/1 handoffs; illustrative model-form sensitivity only, never calibration.',
      },
      {
        service_id: 'organoid_phenotype_readout',
        direction: 'needs',
        counterpart_zone: 'bio-lab',
        status: 'planned',
        description:
          'Needs brightfield and morphological organoid phenotyping metrics and operations-context readouts (organoid-phenotyping) ' +
          'to contextualize multi-site bio-lab plans without claiming biological validation.',
      },
      {
        service_id: 'robot_labor',
        direction: 'needs',
        counterpart_zone: 'robotics-bay',
        status: 'declared_assumption',
        description:
          `Needs supervised humanoid/articulated robot tending across active crewed bio-lab sites (${earth.daily.robotHoursPerDay} h/day on earth-subsurface ` +
          `down to ${orbital.daily.robotHoursPerDay} h/day anchored glovebox tending on orbital-station, 0 h/day on uncrewed satellite-platform); ` +
          'concept-level assumption with BG-001..015 and robotics authorization unresolved.',
      },
      {
        service_id: 'power_and_water_utilities',
        direction: 'needs',
        counterpart_zone: 'life-support',
        status: 'declared_assumption',
        description:
          `Needs shared site electrical bus power (${earth.daily.electricityKwhPerDay} kWh/day earth-subsurface baseline; scaled across Moon, Mars, ` +
          'underwater, sky-island, and orbital-station envelopes; 0 kWh/day on uncrewed satellite-platform) and future wet-bench water utility allocation (bench water demand remains not_assessed).',
      },
      {
        service_id: 'evidence_desk',
        direction: 'needs',
        counterpart_zone: 'medical-research',
        status: 'evidence_only',
        description:
          'Needs reproducible cross-study evidence cataloging, SHA-256 verification, and Research Desk publishing (regen-workbench) ' +
          'consuming examples/settlement-002/desk-handoff.json to keep synthetic outputs separated from published open-access literature.',
      },
    ],
    dependencies: [
      {
        on_repo: 'organoid-oxygen-lab',
        reason:
          'Cross-model comparison of exported synthetic-oxygen-profile/1 slab and Krogh planar-limit handoffs against spherical diffusion-reaction profiles (model-form comparison only, not calibration).',
      },
      {
        on_repo: 'organoid-phenotyping',
        reason:
          'Brightfield and morphological phenotyping readouts and bio-lab operations-context planning within the shared bio-lab zone.',
      },
      {
        on_repo: 'regen-workbench',
        reason:
          'Research Desk evidence cataloging, settlement-desk-handoff/1 SHA-256 verification, and boundary separation between synthetic outputs and published evidence.',
      },
      {
        on_repo: 'habitat-resource-sandbox',
        reason:
          'Canonical settlement-002 7-site comparative scenario contract, utility bus accounting, and cross-site resource/service balance validation.',
      },
      {
        on_repo: 'humanoid-robotics',
        reason:
          'Supervised humanoid and articulated robot-tending capacity within robotics-bay across active crewed bio-lab sites (noting 0.0 g bipedal exclusion on orbital-station; subject to unresolved BG-001..015 gates).',
      },
      {
        on_repo: 'open-construction-equipment',
        reason:
          'Link-only concept register vocabulary anchors (RI-015/BW-015, RI-019/BW-019, RI-020/BW-020) for bench wet services, climate fit-out, and inspection context; all BG-001..015 gates remain unresolved.',
      },
    ],
    gates: [
      'Owner review and approval of synthetic settlement-002 7-site bio-lab batch schedules and resource assumptions pending.',
      'BG-001..015 remain UNRESOLVED (human authority required; no robotics, fabrication, or construction release authorized).',
      'Sustainability remains not_assessed across all 7 modeled settlement sites.',
      'Integrated deep-space-ship variant remains deferred pending the five physical ledgers in habitat-resource-sandbox examples/spaceship-concept-boundary.json.',
      'No biological validation, tissue viability, sterility, transplant-readiness, or clinical claim is made; all bioprinting-workbench models and 7-site print-run schedules are synthetic and illustrative.',
      'Unmodeled resources (water_l_per_day, floor_area_m2, drone_flight_minutes_per_day, oxygen_kg_per_day, food_kcal_per_day) and single-use sterile plasticware unit masses remain not_assessed across all 7 sites and are never imputed.',
    ],
    generated_by: generatedBy,
  };

  return validateSettlementContributionV2(contribution, validScenario, scenarioSha256);
}

/** Validate and serialize a settlement-contribution/2 object to canonical UTF-8 LF JSON text. */
export function serializeSettlementContributionV2(contribution, scenario, expectedScenarioSha256) {
  return canonicalSettlementJson(
    validateSettlementContributionV2(contribution, scenario, expectedScenarioSha256),
  );
}

/** Build bioprinting-workbench's settlement-desk-handoff/1 Research Desk handoff object. */
export function buildSettlementDeskHandoff({
  scenario,
  contribution,
  pinnedArtifacts,
  generatedBy = SETTLEMENT_V2_GENERATED_BY,
}) {
  const validScenario = validateSettlementScenarioV2(scenario);
  assertPlainRecord(contribution, 'contribution');
  if (!Array.isArray(pinnedArtifacts) || !pinnedArtifacts.length) {
    throw new TypeError('pinnedArtifacts must be a non-empty array');
  }
  const sortedArtifacts = structuredClone(pinnedArtifacts).sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  );
  const activeCount = contribution.site_profiles.filter(sp => sp.applicability !== 'not_applicable').length;
  const naSites = contribution.site_profiles
    .filter(sp => sp.applicability === 'not_applicable')
    .map(sp => sp.site_id);

  const handoff = {
    schema: SETTLEMENT_DESK_HANDOFF_SCHEMA,
    scenario_id: validScenario.scenario_id,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    service_id: 'tissue_model_research',
    synthetic: true,
    scientific_review: 'unrecorded_in_catalog',
    confirmatory_claim_allowed: false,
    summary:
      `Synthetic 7-site settlement-002 bio-lab tissue_model_research handoff from bioprinting-workbench (${activeCount} active/limited-envelope sites ` +
      `from 6 prints/day on earth-subsurface to 2 prints/day microgravity scaffold-only on orbital-station; ${naSites.join(', ')} marked not_applicable). ` +
      'Pins settlement-002 and settlement-001 contribution artifacts alongside existing Krogh/slab/sphere oxygen-handoff fixtures for Research Desk byte verification. ' +
      'Strictly illustrative and agent-run; no biological validation, tissue viability, sterility, or clinical readiness is claimed, BG-001..015 remain UNRESOLVED, and sustainability remains not_assessed.',
    pinned_artifacts: sortedArtifacts,
    open_gates: [...contribution.gates],
    generated_by: generatedBy,
  };

  return validateSettlementDeskHandoff(handoff);
}

/** Validate and serialize a settlement-desk-handoff/1 object to canonical UTF-8 LF JSON text. */
export function serializeSettlementDeskHandoff(handoff) {
  return canonicalSettlementJson(validateSettlementDeskHandoff(handoff));
}

export { round6 };
