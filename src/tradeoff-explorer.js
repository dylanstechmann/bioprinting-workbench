// Interactive bioprinting tradeoff explorer: pure grid evaluators for idealized laminar
// nozzle wall shear (diameter x flow) and idealized Krogh-cylinder oxygen supply
// (channel radius x consumption). Both models remain strictly uncoupled analytical
// references; previewing points never mutates scenario controls and never predicts
// biological viability, printability or clinical outcomes.
import {
  evaluateNozzleShear,
  NOZZLE_SHEAR_DEFAULTS,
  CITED_CFD_MAX_PA,
  LOW_BAND_PA,
  HIGH_BAND_PA,
} from './nozzle-shear.js';
import { evaluateVascularSupply, defaultVascularSupply } from './vascular-supply.js';
import { assertAllowedKeys, finite } from './validation.js';

export const TRADEOFF_SCHEMA = 'bioprinting-workbench/tradeoff-explorer/1';
export const SHEAR_GRID_DIAMETERS_UM = Object.freeze([60, 120, 180, 240, 300, 360, 440, 520, 600]);
export const SHEAR_GRID_FLOWS_MM3_S = Object.freeze([0.2, 0.8, 2.5, 8, 20, 50, 100]);
export const KROGH_GRID_RADII_UM = Object.freeze([25, 75, 125, 175, 225, 275, 325, 375, 425]);
export const KROGH_GRID_CONSUMPTIONS = Object.freeze([5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2]);

export const TRADEOFF_NOTICES = Object.freeze([
  'Explicitly independent models: idealized laminar nozzle wall shear and idealized Krogh oxygen supply are shown side by side for conceptual comparison only. They are never coupled into a joint score or viability prediction.',
  'Clicking or activating a grid cell previews those hypothetical inputs locally in this explorer without mutating scenario controls or the live model panels.',
  'Shear bands restate in-vitro viability context secondhand from Gomez-Blanco et al. (2023); the Reynolds number check (Re <= 2300) marks where the laminar idealization breaks down.',
  'The 100-200 um oxygen-supply band is a cited teaching restatement from Yeo et al. (2023) and Zhang et al. (2025), shown as context, never as a threshold or printability guarantee.',
]);

function validateAxisArray(values, min, max, label, maxLen = 15) {
  if (!Array.isArray(values) || values.length < 2 || values.length > maxLen) {
    throw new RangeError(`${label} must be an array of 2..${maxLen} numbers`);
  }
  const out = values.map(v => finite(v, min, max, label));
  for (let i = 1; i < out.length; i++) {
    if (out[i] <= out[i - 1]) throw new RangeError(`${label} must be strictly ascending`);
  }
  return out;
}

export function classifyKroghBand(kroghCriticalRadiusUm, bandUm = [100, 200]) {
  if (kroghCriticalRadiusUm === null) return 'not-limiting-at-scale';
  if (kroghCriticalRadiusUm < bandUm[0]) return 'below-cited-band';
  if (kroghCriticalRadiusUm <= bandUm[1]) return 'inside-cited-100-200-band';
  if (kroghCriticalRadiusUm <= 500) return 'moderate-above-band';
  return 'wide-above-band';
}

export function previewShearPoint(raw) {
  assertAllowedKeys(raw, ['diameterUm', 'flowMm3PerS', 'viscosityMode', 'viscosityPas'], 'shearPreview');
  const evaluation = evaluateNozzleShear({
    diameterUm: raw.diameterUm,
    flowMm3PerS: raw.flowMm3PerS,
    viscosityMode: raw.viscosityMode,
    viscosityPas: raw.viscosityPas,
  });
  return {
    schema: TRADEOFF_SCHEMA,
    kind: 'shear-preview',
    mutatesScenario: false,
    coupledToOtherModel: false,
    settings: evaluation.settings,
    wallShearStressPa: evaluation.wallShearStressPa,
    wallShearRatePerS: evaluation.wallShearRatePerS,
    meanVelocityMmPerS: evaluation.meanVelocityMmPerS,
    apparentViscosityPas: evaluation.apparentViscosityPas,
    viscositySource: evaluation.viscositySource,
    reynoldsNumber: evaluation.reynoldsNumber,
    laminarAssumptionHolds: evaluation.laminarAssumptionHolds,
    band: evaluation.band,
    ratioToLowBandPa: evaluation.ratioToLowBandPa,
    referenceMarksPa: { citedCfdMax: CITED_CFD_MAX_PA, lowBand: LOW_BAND_PA, highBand: HIGH_BAND_PA },
    notice: TRADEOFF_NOTICES[1],
  };
}

export function previewKroghPoint(raw) {
  assertAllowedKeys(
    raw,
    ['diffusivityD_m2PerS', 'consumptionM_molPerM3S', 'inletC0_molPerM3', 'channelRadiusUm'],
    'kroghPreview',
  );
  const evaluation = evaluateVascularSupply({
    settings: {
      diffusivityD_m2PerS: raw.diffusivityD_m2PerS,
      consumptionM_molPerM3S: raw.consumptionM_molPerM3S,
      inletC0_molPerM3: raw.inletC0_molPerM3,
      channelRadiusUm: raw.channelRadiusUm,
    },
    parameterOrigin: 'hypothetical-controls',
  });
  const bandUm = evaluation.bandContext.bandUm;
  return {
    schema: TRADEOFF_SCHEMA,
    kind: 'krogh-preview',
    mutatesScenario: false,
    coupledToOtherModel: false,
    settings: evaluation.settings,
    status: evaluation.status,
    kroghCriticalRadiusUm: evaluation.computed.kroghCriticalRadiusUm,
    channelSpacingUm: evaluation.computed.channelSpacingUm,
    channelDensityPerMm2: evaluation.computed.channelDensityPerMm2,
    planarLimitUm: evaluation.computed.planarLimitUm,
    bandUm: [...bandUm],
    bandRelation: classifyKroghBand(evaluation.computed.kroghCriticalRadiusUm, bandUm),
    notice: TRADEOFF_NOTICES[1],
  };
}

export function buildShearTradeoffGrid({
  viscosityMode = NOZZLE_SHEAR_DEFAULTS.viscosityMode,
  viscosityPas = NOZZLE_SHEAR_DEFAULTS.viscosityPas,
  diametersUm = [...SHEAR_GRID_DIAMETERS_UM],
  flowsMm3PerS = [...SHEAR_GRID_FLOWS_MM3_S],
} = {}) {
  const diameters = validateAxisArray(diametersUm, 60, 600, 'diametersUm');
  const flows = validateAxisArray(flowsMm3PerS, 0.001, 100, 'flowsMm3PerS');
  const cells = [];
  let nonLaminarCount = 0;
  for (let row = 0; row < flows.length; row++) {
    const flowMm3PerS = flows[row];
    for (let col = 0; col < diameters.length; col++) {
      const diameterUm = diameters[col];
      const preview = previewShearPoint({ diameterUm, flowMm3PerS, viscosityMode, viscosityPas });
      if (!preview.laminarAssumptionHolds) nonLaminarCount++;
      cells.push({
        row,
        col,
        diameterUm,
        flowMm3PerS,
        wallShearStressPa: preview.wallShearStressPa,
        band: preview.band,
        reynoldsNumber: preview.reynoldsNumber,
        laminarAssumptionHolds: preview.laminarAssumptionHolds,
        meanVelocityMmPerS: preview.meanVelocityMmPerS,
        wallShearRatePerS: preview.wallShearRatePerS,
        apparentViscosityPas: preview.apparentViscosityPas,
      });
    }
  }
  return {
    schema: TRADEOFF_SCHEMA,
    model: 'nozzle-shear',
    viscosityMode,
    viscosityPas,
    diametersUm: diameters,
    flowsMm3PerS: flows,
    cells,
    nonLaminarCount,
    notices: [...TRADEOFF_NOTICES],
  };
}

export function buildKroghTradeoffGrid({
  diffusivityD_m2PerS = defaultVascularSupply().settings.diffusivityD_m2PerS,
  inletC0_molPerM3 = defaultVascularSupply().settings.inletC0_molPerM3,
  channelRadiiUm = [...KROGH_GRID_RADII_UM],
  consumptionsMolPerM3S = [...KROGH_GRID_CONSUMPTIONS],
} = {}) {
  const radii = validateAxisArray(channelRadiiUm, 10, 500, 'channelRadiiUm');
  const consumptions = validateAxisArray(consumptionsMolPerM3S, 1e-6, 1e-1, 'consumptionsMolPerM3S');
  const cells = [];
  let withinCitedBandCount = 0;
  for (let row = 0; row < consumptions.length; row++) {
    const consumptionM_molPerM3S = consumptions[row];
    for (let col = 0; col < radii.length; col++) {
      const channelRadiusUm = radii[col];
      const preview = previewKroghPoint({
        diffusivityD_m2PerS,
        inletC0_molPerM3,
        channelRadiusUm,
        consumptionM_molPerM3S,
      });
      if (preview.bandRelation === 'inside-cited-100-200-band') withinCitedBandCount++;
      cells.push({
        row,
        col,
        channelRadiusUm,
        consumptionM_molPerM3S,
        kroghCriticalRadiusUm: preview.kroghCriticalRadiusUm,
        channelSpacingUm: preview.channelSpacingUm,
        channelDensityPerMm2: preview.channelDensityPerMm2,
        planarLimitUm: preview.planarLimitUm,
        status: preview.status,
        bandRelation: preview.bandRelation,
      });
    }
  }
  return {
    schema: TRADEOFF_SCHEMA,
    model: 'vascular-supply',
    diffusivityD_m2PerS,
    inletC0_molPerM3,
    channelRadiiUm: radii,
    consumptionsMolPerM3S: consumptions,
    cells,
    withinCitedBandCount,
    notices: [...TRADEOFF_NOTICES],
  };
}
