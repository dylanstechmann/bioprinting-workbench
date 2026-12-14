// Synthetic settlement-001 contribution builder, validator, canonical JSON serializer,
// and illustrative daily print-run resource estimator for bioprinting-workbench.
//
// Personal hobby and learning project developed with AI assistance. All quantities,
// resource estimates, and service links are synthetic and illustrative. No biological
// validation, tissue viability, sterility, transplant-readiness, clinical, or physical
// fabrication/construction readiness is claimed. BG-001..015 remain UNRESOLVED and
// sustainability remains not_assessed.
import { assertAllowedKeys, assertPlainRecord, finite } from './validation.js';
import { evaluateVascularSupply, validateVascularSupplyRecord } from './vascular-supply.js';
import {
  evaluateNozzleShear,
  validateNozzleShearSettings,
  NOZZLE_SHEAR_DEFAULTS,
  HYPOTHETICAL_DENSITY_KG_PER_M3,
} from './nozzle-shear.js';

export const SETTLEMENT_SCENARIO_SCHEMA = 'settlement-scenario/1';
export const SETTLEMENT_CONTRIBUTION_SCHEMA = 'settlement-contribution/1';
export const SETTLEMENT_SCENARIO_ID = 'settlement-001';
export const SETTLEMENT_SCENARIO_SHA256 = '7f0afd3e4553a3ba2560fba8256aba6ba68c4c8fb0c75b495e51cb2317f73e00';
export const SETTLEMENT_REPO = 'bioprinting-workbench';
export const SETTLEMENT_ZONE_ID = 'bio-lab';
export const SETTLEMENT_DEFAULT_SITE = 'earth-subsurface';
export const SETTLEMENT_GENERATED_BY = 'node scripts/export-settlement-contribution.mjs --out examples/settlement-001/contribution.json';
export const PRINT_RUN_ESTIMATOR_SCHEMA = 'bioprinting-workbench/synthetic-daily-print-run/1';

export const CANONICAL_RESOURCES = Object.freeze([
  'electricity_kwh_per_day',
  'water_l_per_day',
  'floor_area_m2',
  'crew_hours_per_day',
  'robot_hours_per_day',
  'drone_flight_minutes_per_day',
  'oxygen_kg_per_day',
  'consumables_kg_per_day',
  'food_kcal_per_day',
]);

export const VALID_RESOURCE_DIRECTIONS = Object.freeze(['demand', 'supply']);
export const VALID_RESOURCE_STATUSES = Object.freeze(['derived', 'declared_assumption', 'not_assessed']);
export const VALID_SERVICE_DIRECTIONS = Object.freeze(['provides', 'needs']);
export const VALID_SERVICE_STATUSES = Object.freeze([
  'derived',
  'declared_assumption',
  'not_assessed',
  'evidence_only',
  'planned',
]);

export const DEFAULT_KROGH_HANDOFF_RECORD = Object.freeze({
  settings: Object.freeze({
    diffusivityD_m2PerS: 2e-9,
    consumptionM_molPerM3S: 0.02,
    inletC0_molPerM3: 0.2,
    channelRadiusUm: 100,
  }),
  parameterOrigin: 'hypothetical-controls',
});

export const PRINT_RUN_NOTICES = Object.freeze([
  'Synthetic daily print-run resource estimate for settlement-001 scenario accounting only; strictly illustrative and never biological calibration, viability prediction, sterility assurance, or a wet-lab protocol.',
  'Channel lumen void fraction is idealized from evaluateVascularSupply as (r0 / R_crit)^2 for parallel Krogh cylinders; real hierarchical, endothelialized, host-anastomosing microvasculature is not modeled.',
  'Bioink mass uses the fixed hypothetical 1000 kg/m3 teaching density from src/nozzle-shear.js; single-use sterile plasticware (syringes, dishes, 0.22 um filters, gloves) from src/hardware-costs.js carries no unit masses and is not imputed.',
  'Bench electrical wattages (beyond the 12 V 5 A = 60 W PSU rating in src/hardware-costs.js) and crew/robot tending minutes are declared bio-lab operational assumptions, not measured equipment telemetry.',
  'BG-001..015 remain UNRESOLVED (no robotics, fabrication, or construction release authorized) and sustainability remains not_assessed.',
]);

const REQUIRED_CONTRIBUTION_KEYS = Object.freeze([
  'schema',
  'scenario_id',
  'scenario_sha256',
  'repo',
  'zone_id',
  'site',
  'synthetic',
  'resources',
  'services',
  'dependencies',
  'gates',
  'generated_by',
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

const EXTENSION_SERVICE_RE = /^x_[a-z0-9]+(?:_[a-z0-9]+)*$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const DANGEROUS_KEYS = Object.freeze(['__proto__', 'prototype', 'constructor']);
const MAX_DEPTH = 32;
const MAX_NODES = 100000;
const MAX_BYTES = 1024 * 1024;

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

function wellFormedString(s) {
  if (typeof s.isWellFormed === 'function') return s.isWellFormed();
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

function serializeIndented(value, depth, parts, ancestors, state) {
  if (++state.nodes > MAX_NODES) throw new RangeError('Canonical settlement JSON exceeds node limit');
  if (ancestors.has(value)) throw new TypeError('Canonical settlement JSON rejects cycles');
  if (value === null) {
    parts.push('null');
    return;
  }
  const t = typeof value;
  if (t === 'boolean') {
    parts.push(value ? 'true' : 'false');
    return;
  }
  if (t === 'number') {
    if (!Number.isFinite(value)) throw new RangeError('Canonical settlement JSON rejects nonfinite numbers');
    parts.push(JSON.stringify(value === 0 ? 0 : value));
    return;
  }
  if (t === 'string') {
    if (!wellFormedString(value)) throw new TypeError('Canonical settlement JSON rejects lone surrogates');
    parts.push(JSON.stringify(value));
    return;
  }
  if (t === 'bigint' || t === 'function' || t === 'symbol' || t === 'undefined') {
    throw new TypeError(`Canonical settlement JSON rejects ${t}`);
  }
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
    throw new TypeError('Canonical settlement JSON rejects binary views');
  }
  if (depth >= MAX_DEPTH) throw new RangeError('Canonical settlement JSON exceeds depth limit');

  const childIndent = '  '.repeat(depth + 1);
  const closeIndent = '  '.repeat(depth);

  if (Array.isArray(value)) {
    ancestors.add(value);
    if (Object.keys(value).length !== value.length || Reflect.ownKeys(value).length !== value.length + 1) {
      throw new TypeError('Canonical settlement JSON rejects sparse arrays or extra array properties');
    }
    if (value.length === 0) {
      parts.push('[]');
    } else {
      parts.push('[\n');
      for (let i = 0; i < value.length; i++) {
        if (i) parts.push(',\n');
        parts.push(childIndent);
        serializeIndented(value[i], depth + 1, parts, ancestors, state);
      }
      parts.push('\n', closeIndent, ']');
    }
    ancestors.delete(value);
    return;
  }

  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new TypeError('Canonical settlement JSON rejects exotic prototypes');
  }
  ancestors.add(value);
  const keys = [];
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.includes(key)) throw new TypeError(`Canonical settlement JSON rejects ${key}`);
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (!desc || !desc.enumerable || !('value' in desc)) {
      throw new TypeError('Canonical settlement JSON rejects accessors or non-enumerable properties');
    }
    if (desc.value === undefined) {
      throw new TypeError('Canonical settlement JSON rejects undefined values');
    }
    if (!wellFormedString(key)) {
      throw new TypeError('Canonical settlement JSON rejects lone surrogates in keys');
    }
    keys.push(key);
  }
  if (Reflect.ownKeys(value).length !== keys.length) {
    throw new TypeError('Canonical settlement JSON rejects symbol or non-enumerable keys');
  }
  keys.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (keys.length === 0) {
    parts.push('{}');
  } else {
    parts.push('{\n');
    for (let i = 0; i < keys.length; i++) {
      if (i) parts.push(',\n');
      const key = keys[i];
      parts.push(childIndent, JSON.stringify(key), ': ');
      serializeIndented(value[key], depth + 1, parts, ancestors, state);
    }
    parts.push('\n', closeIndent, '}');
  }
  ancestors.delete(value);
}

/** Canonical settlement JSON string matching Python's
 * `json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`. */
export function canonicalSettlementJson(value) {
  const parts = [];
  serializeIndented(value, 0, parts, new Set(), { nodes: 0 });
  parts.push('\n');
  const text = parts.join('');
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > MAX_BYTES) throw new RangeError('Canonical settlement JSON exceeds byte limit');
  return text;
}

/** UTF-8 LF bytes of canonicalSettlementJson(value). */
export function canonicalSettlementJsonBytes(value) {
  return new TextEncoder().encode(canonicalSettlementJson(value));
}

/** Default synthetic daily print-run configuration grounded in the Krogh handoff fixture,
 * default nozzle-shear reference settings, and declared bio-lab bench assumptions. */
export function defaultDailyPrintRunConfig(kroghRecord = DEFAULT_KROGH_HANDOFF_RECORD) {
  const validatedKrogh = validateVascularSupplyRecord(kroghRecord);
  return {
    vascularSupply: validatedKrogh,
    nozzleShear: { ...NOZZLE_SHEAR_DEFAULTS },
    construct: {
      widthMm: 20,
      depthMm: 20,
      heightMm: 10,
      matrixFillFraction: 0.75,
      purgeOverheadFraction: 0.25,
      printsPerDay: 6,
    },
    bench: {
      travelOverheadFactor: 2.0,
      printerActiveKw: 0.06,
      hoodActiveKw: 0.25,
      incubatorContinuousKw: 0.12,
      perfusionAndInspectionContinuousKw: 0.04,
      crewPrepMinutesPerPrint: 15,
      crewDailyOverheadHours: 0.5,
      robotTransferMinutesPerPrint: 5,
      robotTendingDutyFraction: 0.5,
    },
  };
}

/** Strictly validate a synthetic daily print-run estimator configuration. */
export function validateDailyPrintRunConfig(raw) {
  assertAllowedKeys(raw, ['vascularSupply', 'nozzleShear', 'construct', 'bench'], 'printRunConfig');
  const vascularSupply = validateVascularSupplyRecord(raw.vascularSupply);
  const nozzleShear = validateNozzleShearSettings(raw.nozzleShear);

  assertAllowedKeys(
    raw.construct,
    ['widthMm', 'depthMm', 'heightMm', 'matrixFillFraction', 'purgeOverheadFraction', 'printsPerDay'],
    'printRunConfig.construct',
  );
  const widthMm = finite(raw.construct.widthMm, 1, 200, 'construct.widthMm');
  const depthMm = finite(raw.construct.depthMm, 1, 200, 'construct.depthMm');
  const heightMm = finite(raw.construct.heightMm, 0.5, 100, 'construct.heightMm');
  const matrixFillFraction = finite(raw.construct.matrixFillFraction, 0.1, 1.0, 'construct.matrixFillFraction');
  const purgeOverheadFraction = finite(raw.construct.purgeOverheadFraction, 0, 1.0, 'construct.purgeOverheadFraction');
  const printsPerDay = finite(raw.construct.printsPerDay, 1, 48, 'construct.printsPerDay');
  if (!Number.isInteger(printsPerDay)) {
    throw new RangeError('construct.printsPerDay must be an integer in [1, 48]');
  }

  assertAllowedKeys(
    raw.bench,
    [
      'travelOverheadFactor',
      'printerActiveKw',
      'hoodActiveKw',
      'incubatorContinuousKw',
      'perfusionAndInspectionContinuousKw',
      'crewPrepMinutesPerPrint',
      'crewDailyOverheadHours',
      'robotTransferMinutesPerPrint',
      'robotTendingDutyFraction',
    ],
    'printRunConfig.bench',
  );
  const bench = {
    travelOverheadFactor: finite(raw.bench.travelOverheadFactor, 0, 10, 'bench.travelOverheadFactor'),
    printerActiveKw: finite(raw.bench.printerActiveKw, 0.01, 2.0, 'bench.printerActiveKw'),
    hoodActiveKw: finite(raw.bench.hoodActiveKw, 0, 2.0, 'bench.hoodActiveKw'),
    incubatorContinuousKw: finite(raw.bench.incubatorContinuousKw, 0, 2.0, 'bench.incubatorContinuousKw'),
    perfusionAndInspectionContinuousKw: finite(
      raw.bench.perfusionAndInspectionContinuousKw,
      0,
      1.0,
      'bench.perfusionAndInspectionContinuousKw',
    ),
    crewPrepMinutesPerPrint: finite(raw.bench.crewPrepMinutesPerPrint, 0, 180, 'bench.crewPrepMinutesPerPrint'),
    crewDailyOverheadHours: finite(raw.bench.crewDailyOverheadHours, 0, 8, 'bench.crewDailyOverheadHours'),
    robotTransferMinutesPerPrint: finite(
      raw.bench.robotTransferMinutesPerPrint,
      0,
      60,
      'bench.robotTransferMinutesPerPrint',
    ),
    robotTendingDutyFraction: finite(raw.bench.robotTendingDutyFraction, 0, 1, 'bench.robotTendingDutyFraction'),
  };

  return {
    vascularSupply,
    nozzleShear,
    construct: {
      widthMm,
      depthMm,
      heightMm,
      matrixFillFraction,
      purgeOverheadFraction,
      printsPerDay,
    },
    bench,
  };
}

/** Synthetic daily print-run resource estimator linking evaluateVascularSupply and
 * evaluateNozzleShear to construct bioink consumable mass, print runtime, bench energy,
 * crew staffing, and supervised robot-tending estimates. Strictly illustrative only. */
export function estimateDailyPrintRun(rawConfig = defaultDailyPrintRunConfig()) {
  const config = validateDailyPrintRunConfig(rawConfig);
  const krogh = evaluateVascularSupply(config.vascularSupply);
  const nozzle = evaluateNozzleShear(config.nozzleShear, HYPOTHETICAL_DENSITY_KG_PER_M3);

  const { widthMm, depthMm, heightMm, matrixFillFraction, purgeOverheadFraction, printsPerDay } = config.construct;
  const {
    travelOverheadFactor,
    printerActiveKw,
    hoodActiveKw,
    incubatorContinuousKw,
    perfusionAndInspectionContinuousKw,
    crewPrepMinutesPerPrint,
    crewDailyOverheadHours,
    robotTransferMinutesPerPrint,
    robotTendingDutyFraction,
  } = config.bench;

  const grossVolumeMm3 = widthMm * depthMm * heightMm;
  const r0Um = config.vascularSupply.settings.channelRadiusUm;
  const rCritUm = krogh.computed.kroghCriticalRadiusUm;
  const channelVoidFraction = rCritUm === null ? 0 : Math.min(1, (r0Um / rCritUm) ** 2);
  const estimatedParallelChannels = rCritUm === null ? 0 : widthMm * depthMm * krogh.computed.channelDensityPerMm2;

  const sacrificialChannelVolumeMm3 = grossVolumeMm3 * channelVoidFraction;
  const matrixBioinkVolumeMm3 = grossVolumeMm3 * (1 - channelVoidFraction) * matrixFillFraction;
  const depositedVolumeMm3PerPrint = matrixBioinkVolumeMm3 + sacrificialChannelVolumeMm3;
  const totalInkVolumeMm3PerPrint = depositedVolumeMm3PerPrint * (1 + purgeOverheadFraction);

  const bioinkMassKgPerPrint = totalInkVolumeMm3PerPrint * 1e-9 * HYPOTHETICAL_DENSITY_KG_PER_M3;
  const dailyBioinkMassKg = round6(bioinkMassKgPerPrint * printsPerDay);

  const extrusionSecondsPerPrint = depositedVolumeMm3PerPrint / nozzle.settings.flowMm3PerS;
  const activePrintSecondsPerPrint = extrusionSecondsPerPrint * (1 + travelOverheadFactor);
  const activePrintHoursPerDay = (activePrintSecondsPerPrint * printsPerDay) / 3600;
  const crewPrepHoursPerDay = (printsPerDay * crewPrepMinutesPerPrint) / 60;
  const hoodHoursPerDay = Math.min(24, activePrintHoursPerDay + crewPrepHoursPerDay);

  const printerKwhPerDay = activePrintHoursPerDay * printerActiveKw;
  const hoodKwhPerDay = hoodHoursPerDay * hoodActiveKw;
  const incubatorKwhPerDay = 24 * incubatorContinuousKw;
  const perfusionAndInspectionKwhPerDay = 24 * perfusionAndInspectionContinuousKw;
  const dailyElectricityKwh = round6(
    printerKwhPerDay + hoodKwhPerDay + incubatorKwhPerDay + perfusionAndInspectionKwhPerDay,
  );

  const dailyCrewHours = round6(crewPrepHoursPerDay + crewDailyOverheadHours);
  const robotTransferHoursPerDay = (printsPerDay * robotTransferMinutesPerPrint) / 60;
  const dailyRobotHours = round6(robotTransferHoursPerDay + activePrintHoursPerDay * robotTendingDutyFraction);

  return {
    schema: PRINT_RUN_ESTIMATOR_SCHEMA,
    synthetic: true,
    calibrated: false,
    config,
    kroghSummary: {
      status: krogh.status,
      channelRadiusUm: r0Um,
      kroghCriticalRadiusUm: rCritUm,
      planarLimitUm: krogh.computed.planarLimitUm,
      channelSpacingUm: krogh.computed.channelSpacingUm,
      channelDensityPerMm2: krogh.computed.channelDensityPerMm2,
      channelVoidFraction: round6(channelVoidFraction),
      estimatedParallelChannels: round6(estimatedParallelChannels),
    },
    nozzleShearCheck: {
      diameterUm: nozzle.settings.diameterUm,
      flowMm3PerS: nozzle.settings.flowMm3PerS,
      densityKgPerM3: nozzle.densityKgPerM3,
      wallShearStressPa: round6(nozzle.wallShearStressPa),
      reynoldsNumber: round6(nozzle.reynoldsNumber),
      laminarAssumptionHolds: nozzle.laminarAssumptionHolds,
      band: nozzle.band,
    },
    perPrint: {
      grossVolumeMm3: round6(grossVolumeMm3),
      sacrificialChannelVolumeMm3: round6(sacrificialChannelVolumeMm3),
      matrixBioinkVolumeMm3: round6(matrixBioinkVolumeMm3),
      depositedVolumeMm3: round6(depositedVolumeMm3PerPrint),
      totalInkVolumeMm3: round6(totalInkVolumeMm3PerPrint),
      bioinkMassKg: round6(bioinkMassKgPerPrint),
      extrusionSeconds: round6(extrusionSecondsPerPrint),
      activePrintSeconds: round6(activePrintSecondsPerPrint),
    },
    daily: {
      printsPerDay,
      activePrintHoursPerDay: round6(activePrintHoursPerDay),
      hoodHoursPerDay: round6(hoodHoursPerDay),
      consumablesBioinkKgPerDay: dailyBioinkMassKg,
      electricityBreakdownKwh: {
        printer: round6(printerKwhPerDay),
        laminarHood: round6(hoodKwhPerDay),
        incubator: round6(incubatorKwhPerDay),
        perfusionAndInspection: round6(perfusionAndInspectionKwhPerDay),
      },
      electricityKwhPerDay: dailyElectricityKwh,
      crewHoursPerDay: dailyCrewHours,
      robotHoursPerDay: dailyRobotHours,
    },
    notices: [...PRINT_RUN_NOTICES],
  };
}

/** Collect validation errors for a settlement-scenario/1 object (mirrors settlement.py). */
export function collectScenarioErrors(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.getPrototypeOf(obj) !== Object.prototype) {
    return ['scenario root must be a plain JSON object'];
  }
  const required = [
    'schema',
    'scenario_id',
    'synthetic',
    'disclaimer',
    'horizon_days',
    'sites',
    'default_site',
    'population',
    'resources',
    'zones',
    'services',
  ];
  const missing = required.filter(k => !Object.hasOwn(obj, k)).sort();
  if (missing.length) errors.push(`scenario missing required keys: ${missing.join(', ')}`);
  if (obj.schema !== SETTLEMENT_SCENARIO_SCHEMA) {
    errors.push(`scenario.schema must be '${SETTLEMENT_SCENARIO_SCHEMA}'`);
  }
  if (!isNonEmptyStr(obj.scenario_id)) errors.push('scenario.scenario_id must be a non-empty string');
  if (obj.synthetic !== true) errors.push('scenario.synthetic must be true');
  if (!isNonEmptyStr(obj.disclaimer)) errors.push('scenario.disclaimer must be a non-empty string');
  if (!Number.isInteger(obj.horizon_days) || obj.horizon_days <= 0) {
    errors.push('scenario.horizon_days must be a positive integer');
  }
  if (!Array.isArray(obj.sites) || !obj.sites.length || !obj.sites.every(isNonEmptyStr)) {
    errors.push('scenario.sites must be a non-empty list of strings');
  } else if (new Set(obj.sites).size !== obj.sites.length) {
    errors.push('scenario.sites must not contain duplicates');
  } else if (!obj.sites.includes(obj.default_site)) {
    errors.push('scenario.default_site must be in scenario.sites');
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

/** Validate a settlement-scenario/1 object and return a defensive copy. */
export function validateSettlementScenario(raw) {
  assertPlainRecord(raw, 'scenario');
  const snapshot = structuredClone(raw);
  canonicalSettlementJson(snapshot);
  const errors = collectScenarioErrors(snapshot);
  if (errors.length) throw new RangeError(`Invalid settlement scenario:\n- ${errors.join('\n- ')}`);
  return snapshot;
}

/** Collect validation errors for a settlement-contribution/1 object against a scenario. */
export function collectContributionErrors(obj, scenario, expectedScenarioSha256) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.getPrototypeOf(obj) !== Object.prototype) {
    return ['contribution root must be a plain JSON object'];
  }
  const requiredSet = new Set(REQUIRED_CONTRIBUTION_KEYS);
  const keys = Object.keys(obj);
  const missing = REQUIRED_CONTRIBUTION_KEYS.filter(k => !Object.hasOwn(obj, k)).sort();
  const extra = keys.filter(k => !requiredSet.has(k)).sort();
  if (missing.length) errors.push(`missing required top-level keys: ${missing.join(', ')}`);
  if (extra.length) errors.push(`unexpected top-level keys: ${extra.join(', ')}`);

  if (obj.schema !== SETTLEMENT_CONTRIBUTION_SCHEMA) {
    errors.push(`schema must be '${SETTLEMENT_CONTRIBUTION_SCHEMA}', got '${String(obj.schema)}'`);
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
  if (!scenario.sites.includes(obj.site)) {
    errors.push(`site '${String(obj.site)}' is not in scenario.sites`);
  }
  if (!isNonEmptyStr(obj.generated_by)) errors.push('generated_by must be a non-empty string');

  // Resources
  const canonicalResourceSet = new Set(scenario.resources);
  const seenResources = new Set();
  const seenResDir = new Set();
  const reqResSet = new Set(REQUIRED_RESOURCE_KEYS);
  if (!Array.isArray(obj.resources)) {
    errors.push('resources must be a list');
  } else {
    obj.resources.forEach((entry, idx) => {
      const prefix = `resources[${idx}]`;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${prefix} must be an object`);
        return;
      }
      const emissing = REQUIRED_RESOURCE_KEYS.filter(k => !Object.hasOwn(entry, k)).sort();
      const eextra = Object.keys(entry).filter(k => !reqResSet.has(k)).sort();
      if (emissing.length) errors.push(`${prefix} missing keys: ${emissing.join(', ')}`);
      if (eextra.length) errors.push(`${prefix} unexpected keys: ${eextra.join(', ')}`);

      const res = entry.resource;
      if (!canonicalResourceSet.has(res)) {
        errors.push(`${prefix}.resource '${String(res)}' is not in scenario.resources`);
      } else {
        seenResources.add(res);
      }

      const direction = entry.direction;
      if (!VALID_RESOURCE_DIRECTIONS.includes(direction)) {
        errors.push(`${prefix}.direction must be 'demand' or 'supply'`);
      } else if (canonicalResourceSet.has(res)) {
        const pair = `${res}::${direction}`;
        if (seenResDir.has(pair)) errors.push(`${prefix} duplicates resource+direction (${res}, ${direction})`);
        seenResDir.add(pair);
      }

      const status = entry.status;
      const value = entry.value;
      if (!VALID_RESOURCE_STATUSES.includes(status)) {
        errors.push(`${prefix}.status must be one of ${VALID_RESOURCE_STATUSES.join(', ')}`);
      } else if (status === 'not_assessed') {
        if (value !== null) errors.push(`${prefix}.value must be null when status is 'not_assessed'`);
      } else if (value === null) {
        errors.push(`${prefix}.value must be a number when status is '${status}'`);
      } else if (!isValidResourceNumber(value)) {
        errors.push(`${prefix}.value must be a finite non-negative number`);
      }

      if (!isNonEmptyStr(entry.basis)) errors.push(`${prefix}.basis must be a non-empty string`);
      if (!isNonEmptyStr(entry.source_ref)) errors.push(`${prefix}.source_ref must be a non-empty string`);
    });
    const missingRes = scenario.resources.filter(r => !seenResources.has(r));
    if (missingRes.length) {
      errors.push(`resources must cover all canonical resources; missing: ${missingRes.join(', ')}`);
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

/** Validate a settlement-contribution/1 object and return a defensive copy. */
export function validateSettlementContribution(raw, scenario, expectedScenarioSha256) {
  const validScenario = validateSettlementScenario(scenario);
  if (typeof expectedScenarioSha256 !== 'string' || !SHA256_RE.test(expectedScenarioSha256)) {
    throw new TypeError('expectedScenarioSha256 must be a 64-character lowercase hex string');
  }
  assertPlainRecord(raw, 'contribution');
  const snapshot = structuredClone(raw);
  canonicalSettlementJson(snapshot);
  const errors = collectContributionErrors(snapshot, validScenario, expectedScenarioSha256);
  if (errors.length) {
    throw new RangeError(`Invalid settlement contribution:\n- ${errors.join('\n- ')}`);
  }
  return snapshot;
}

/** Build bioprinting-workbench's settlement-contribution/1 object from a loaded scenario
 * and synthetic daily print-run estimator inputs. */
export function buildSettlementContribution({
  scenario,
  scenarioSha256,
  kroghRecord = DEFAULT_KROGH_HANDOFF_RECORD,
  printRunConfig = null,
  generatedBy = SETTLEMENT_GENERATED_BY,
}) {
  const validScenario = validateSettlementScenario(scenario);
  if (typeof scenarioSha256 !== 'string' || !SHA256_RE.test(scenarioSha256)) {
    throw new TypeError('scenarioSha256 must be a 64-character lowercase hex string');
  }
  if (!isNonEmptyStr(generatedBy)) {
    throw new TypeError('generatedBy must be a non-empty string');
  }

  const effectiveConfig = printRunConfig ? validateDailyPrintRunConfig(printRunConfig) : defaultDailyPrintRunConfig(kroghRecord);
  const estimate = estimateDailyPrintRun(effectiveConfig);
  const { construct, bench } = estimate.config;
  const ks = estimate.kroghSummary;
  const pp = estimate.perPrint;
  const d = estimate.daily;
  const eb = d.electricityBreakdownKwh;

  const kroghBasis = ks.kroghCriticalRadiusUm === null
    ? `Krogh model not supply-limiting at the 10 mm cap (channel void fraction 0)`
    : `Krogh handoff fixture (r0 = ${ks.channelRadiusUm} um, R_crit = ${ks.kroghCriticalRadiusUm.toFixed(6)} um, channel void fraction = ${ks.channelVoidFraction.toFixed(6)})`;

  const contribution = {
    schema: SETTLEMENT_CONTRIBUTION_SCHEMA,
    scenario_id: validScenario.scenario_id,
    scenario_sha256: scenarioSha256,
    repo: SETTLEMENT_REPO,
    zone_id: SETTLEMENT_ZONE_ID,
    site: validScenario.default_site,
    synthetic: true,
    resources: [
      {
        resource: 'electricity_kwh_per_day',
        direction: 'demand',
        value: d.electricityKwhPerDay,
        status: 'declared_assumption',
        basis:
          `Synthetic bio-lab bench electrical demand from estimateDailyPrintRun: active printer ` +
          `(${d.activePrintHoursPerDay.toFixed(6)} h/day * ${bench.printerActiveKw} kW = ${eb.printer.toFixed(6)} kWh/day, ` +
          `anchored to the 12 V 5 A = 60 W psu-12v rating in src/hardware-costs.js and Krogh/nozzle print duration), ` +
          `laminar hood (${d.hoodHoursPerDay.toFixed(6)} h/day * ${bench.hoodActiveKw} kW = ${eb.laminarHood.toFixed(6)} kWh/day), ` +
          `continuous CO2 incubator (24 h * ${bench.incubatorContinuousKw} kW = ${eb.incubator.toFixed(6)} kWh/day), ` +
          `and continuous perfusion pump/microscope/QC (24 h * ${bench.perfusionAndInspectionContinuousKw} kW = ` +
          `${eb.perfusionAndInspection.toFixed(6)} kWh/day). Marked declared_assumption because incubator, hood, and pump ` +
          `wattages are illustrative bench assumptions, not metered hardware draws.`,
        source_ref: 'src/settlement-contribution.js; src/hardware-costs.js; docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'water_l_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'bioprinting-workbench models no fluid washdown, autoclave/pressure-sterilizer steam, or perfusion/media water balance ' +
          '(docs/LAB_FABRICATION_CONTEXT.md states no flow, pressure, or sterility solver runs; src/hardware-costs.js lists ' +
          '500 mL/month basal medium without bench utility water consumption). Utility water demand is not imputed.',
        source_ref: 'docs/LAB_FABRICATION_CONTEXT.md; src/hardware-costs.js',
      },
      {
        resource: 'floor_area_m2',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'Bench equipment in src/scene.js and assets/*.glb uses original illustrative artwork in arbitrary scene units ' +
          'without physical room dimensions (docs/LAB_FABRICATION_CONTEXT.md). Bench floor area is not imputed.',
        source_ref: 'docs/LAB_FABRICATION_CONTEXT.md; src/scene.js',
      },
      {
        resource: 'crew_hours_per_day',
        direction: 'demand',
        value: d.crewHoursPerDay,
        status: 'declared_assumption',
        basis:
          `Synthetic daily bio-lab crew staffing assumption for ${construct.printsPerDay} illustrative print runs/day: ` +
          `${construct.printsPerDay} prints * ${bench.crewPrepMinutesPerPrint} min/print (hydrogel preparation, syringe loading, ` +
          `gravimetric/pH QC checks, and microscopy inspection) + ${bench.crewDailyOverheadHours} h/day daily bench hygiene and ` +
          `run-record review = ${d.crewHoursPerDay} h/day. Illustrative operational assumption, not measured lab timing.`,
        source_ref: 'src/settlement-contribution.js; src/hardware-costs.js',
      },
      {
        resource: 'robot_hours_per_day',
        direction: 'demand',
        value: d.robotHoursPerDay,
        status: 'declared_assumption',
        basis:
          `Synthetic supervised robot-tending estimate linked to estimateDailyPrintRun: ${construct.printsPerDay} prints/day * ` +
          `${bench.robotTransferMinutesPerPrint} min/print plate/cartridge transfer + ` +
          `${Math.round(bench.robotTendingDutyFraction * 100)}% tending duty across ${d.activePrintHoursPerDay.toFixed(6)} h/day ` +
          `active extrusion runtime = ${d.robotHoursPerDay} h/day. Concept-level assumption only; BG-001..015 and robotics ` +
          `authorization remain unresolved.`,
        source_ref: 'src/settlement-contribution.js; docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'drone_flight_minutes_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'Indoor biofabrication bench does not model or request aerial drone flight minutes; unmodeled and not imputed.',
        source_ref: 'docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'oxygen_kg_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'Microscale slab/Krogh oxygen models (src/oxygen.js, src/vascular-supply.js, src/oxygen-handoff.js) are uncalibrated ' +
          'synthetic transport idealizations (not_a_calibration: true, not_a_pump_flow: true), and incubator gas-exchange demand ' +
          'is not modeled (docs/LAB_FABRICATION_CONTEXT.md). Room-level oxygen demand is not imputed.',
        source_ref: 'docs/OXYGEN_HANDOFF.md; docs/LAB_FABRICATION_CONTEXT.md',
      },
      {
        resource: 'consumables_kg_per_day',
        direction: 'demand',
        value: d.consumablesBioinkKgPerDay,
        status: 'derived',
        basis:
          `Derived via estimateDailyPrintRun from ${kroghBasis}, ${construct.widthMm}x${construct.depthMm}x${construct.heightMm} mm ` +
          `(${pp.grossVolumeMm3} mm3) construct envelope with ${construct.matrixFillFraction} porous scaffold fill and ` +
          `${construct.purgeOverheadFraction} syringe purge overhead (${pp.totalInkVolumeMm3.toFixed(6)} mm3/print at ` +
          `HYPOTHETICAL_DENSITY_KG_PER_M3 = ${HYPOTHETICAL_DENSITY_KG_PER_M3} kg/m3 = ${pp.bioinkMassKg.toFixed(6)} kg/print) ` +
          `across ${construct.printsPerDay} synthetic print runs/day = ${d.consumablesBioinkKgPerDay} kg/day hydrogel and ` +
          `sacrificial bioink. Single-use plasticware, 0.22 um filters, and gloves in src/hardware-costs.js carry no unit masses ` +
          `and are not imputed.`,
        source_ref:
          'src/settlement-contribution.js; tests/fixtures/oxygen-handoff/krogh-example-input.json; src/vascular-supply.js; src/nozzle-shear.js',
      },
      {
        resource: 'food_kcal_per_day',
        direction: 'demand',
        value: null,
        status: 'not_assessed',
        basis:
          'Biofabrication tissue-model research bench neither produces nor models caloric food supply or demand; not imputed.',
        source_ref: 'README.md',
      },
    ],
    services: [
      {
        service_id: 'tissue_model_research',
        direction: 'provides',
        counterpart_zone: 'medical-research',
        status: 'derived',
        description:
          'Provides synthetic bioprinting geometry, Krogh/slab vascular oxygen-supply idealizations (synthetic-oxygen-profile/1), ' +
          'nozzle-shear reference calculations, daily print-run resource estimates, and Research Desk exchange bundles for ' +
          'medical-research review (illustrative only; no biological, viability, or clinical readiness claimed).',
      },
      {
        service_id: 'oxygen_transport_modeling',
        direction: 'needs',
        counterpart_zone: 'bio-lab',
        status: 'derived',
        description:
          'Needs spherical organoid diffusion-reaction comparison (organoid-oxygen-lab) against exported slab and Krogh ' +
          'planar-limit synthetic-oxygen-profile/1 handoffs; illustrative model-form sensitivity only, never calibration.',
      },
      {
        service_id: 'organoid_phenotype_readout',
        direction: 'needs',
        counterpart_zone: 'bio-lab',
        status: 'planned',
        description:
          'Needs brightfield and morphological organoid phenotyping metrics and operations-context readouts (organoid-phenotyping) ' +
          'to contextualize printed-construct research plans without claiming biological validation.',
      },
      {
        service_id: 'robot_labor',
        direction: 'needs',
        counterpart_zone: 'robotics-bay',
        status: 'declared_assumption',
        description:
          `Needs supervised robot tending (${d.robotHoursPerDay} h/day synthetic estimate) for enclosed extrusion print-cycle ` +
          'monitoring and cartridge/plate handling; concept-level assumption with BG-001..015 and robotics authorization unresolved.',
      },
      {
        service_id: 'power_and_water_utilities',
        direction: 'needs',
        counterpart_zone: 'life-support',
        status: 'declared_assumption',
        description:
          `Needs shared settlement electrical bus power (${d.electricityKwhPerDay} kWh/day synthetic bench estimate) and future ` +
          'wet-bench water utility allocation (bench water demand currently not_assessed).',
      },
      {
        service_id: 'evidence_desk',
        direction: 'needs',
        counterpart_zone: 'medical-research',
        status: 'evidence_only',
        description:
          'Needs reproducible cross-study evidence cataloging, SHA-256 verification, and Research Desk publishing (regen-workbench) ' +
          'to keep synthetic workbench outputs separated from published open-access literature.',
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
          'Research Desk evidence cataloging, SHA-256 bundle verification, and boundary separation between synthetic outputs and published evidence.',
      },
      {
        on_repo: 'habitat-resource-sandbox',
        reason:
          'Canonical settlement-001 scenario contract, utility bus accounting, and cross-zone resource/service balance validation.',
      },
      {
        on_repo: 'humanoid-robotics',
        reason:
          'Supervised robot-tending capacity within robotics-bay for illustrative bio-lab print-cycle handling (subject to unresolved BG-001..015 gates).',
      },
      {
        on_repo: 'open-construction-equipment',
        reason:
          'Link-only concept register vocabulary anchors (RI-015/BW-015, RI-019/BW-019, RI-020/BW-020) for bench wet services, climate fit-out, and inspection context; all BG-001..015 gates remain unresolved.',
      },
    ],
    gates: [
      'Owner review and approval of synthetic settlement-001 bio-lab print-run estimates and resource assumptions pending.',
      'BG-001..015 remain UNRESOLVED (human authority required; no robotics, fabrication, or construction release authorized).',
      'Sustainability remains not_assessed across all modeled settlement sites.',
      'No biological validation, tissue viability, sterility, transplant-readiness, or clinical claim is made; all bioprinting-workbench models and daily print-run estimates are synthetic and illustrative.',
      'Unmodeled resources (water_l_per_day, floor_area_m2, drone_flight_minutes_per_day, oxygen_kg_per_day, food_kcal_per_day) and single-use sterile plasticware unit masses remain not_assessed and are never imputed.',
    ],
    generated_by: generatedBy,
  };

  return validateSettlementContribution(contribution, validScenario, scenarioSha256);
}

/** Validate and serialize a settlement-contribution/1 object to canonical UTF-8 LF JSON text. */
export function serializeSettlementContribution(contribution, scenario, expectedScenarioSha256) {
  return canonicalSettlementJson(validateSettlementContribution(contribution, scenario, expectedScenarioSha256));
}
