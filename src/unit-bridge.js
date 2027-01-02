// Bidirectional conversion between dimensionless workbench controls (0-2 slab/box demand,
// storyboard sliders, dimensionless flow network) and real SI / laboratory units (mm, cells/mL,
// amol/cell/s, mol/(m^3*s), uL/min, Pa). Pure browser ESM (zero Node APIs).
// Hypothetical teaching scales remain explicitly labeled separate from primary literature presets.
import { finite } from './validation.js';

export const UNIT_BRIDGE_SCHEMA = 'bioprinting-workbench/unit-bridge/1';

export const UNIT_PRESETS = Object.freeze([
  Object.freeze({
    id: 'hypothetical-krogh-default',
    parameterOrigin: 'hypothetical-controls',
    sourceId: null,
    label: 'Hypothetical Krogh teaching default (C0 = 0.13 mol/m^3, Vmax = 0.01 mol/(m^3*s))',
    halfThicknessMm: 0.2,
    diffusivityM2PerS: 2.0e-9,
    boundaryC0MolPerM3: 0.13,
    cellDensityPerMl: 2.0e8,
    ocrAmolPerCellS: 50.0,
    kmMolPerM3: 0.0,
    notes: 'Matches the hypothetical Krogh defaults in src/vascular-supply.js (D = 2e-9 m^2/s, M = 0.01 mol/(m^3*s), C0 = 0.13 mol/m^3). Sealed zero-order pre-perfusion depletion is exactly C0/M = 13.0 s; half-thickness 0.20 mm places q = 1.538 inside the [0, 2] slider range.',
  }),
  Object.freeze({
    id: 'carroll-2021-bmsc-20m',
    parameterOrigin: 'sourced-primary-literature',
    sourceId: 'carroll-2021-agarose',
    label: 'Carroll 2021 porcine BMSCs (20M cells/mL, 2% agarose, 3 mm disc)',
    halfThicknessMm: 1.5,
    diffusivityM2PerS: 2.77e-9,
    boundaryC0MolPerM3: 0.185,
    cellDensityPerMl: 2.0e7,
    ocrAmolPerCellS: 43.2,
    kmMolPerM3: 7.41e-3,
    notes: 'Day-0 porcine BMSC parameters from Carroll et al. 2021 (PMC8188180 Table 1 & Fig. 3B; 20M cells/mL, Qm = 43.2 amol/cell/s, D_ag = 2.77e-9 m^2/s, C0 = 0.185 mol/m^3). Km anchored to open-access Li et al. 2014 (PMC4284020, 7.41 uM) due to the printed 63 umol/mm^3 unit typo in Carroll Table 1.',
  }),
  Object.freeze({
    id: 'carroll-2021-cc-20m',
    parameterOrigin: 'sourced-primary-literature',
    sourceId: 'carroll-2021-agarose',
    label: 'Carroll 2021 porcine chondrocytes (20M cells/mL, 2% agarose, 3 mm disc)',
    halfThicknessMm: 1.5,
    diffusivityM2PerS: 2.77e-9,
    boundaryC0MolPerM3: 0.185,
    cellDensityPerMl: 2.0e7,
    ocrAmolPerCellS: 18.1,
    kmMolPerM3: 7.41e-3,
    notes: 'Day-0 porcine articular chondrocyte parameters from Carroll et al. 2021 (PMC8188180 Table 1 & Fig. 3B; 20M cells/mL, Qm = 18.1 amol/cell/s, D_ag = 2.77e-9 m^2/s, C0 = 0.185 mol/m^3), with Km = 7.41 uM from Li et al. 2014 (PMC4284020). Maps to q = 1.589 inside [0, 2].',
  }),
  Object.freeze({
    id: 'magliaro-2019-hepg2-5m',
    parameterOrigin: 'sourced-primary-literature',
    sourceId: 'magliaro-2019-collagen',
    label: 'Magliaro 2019 human HepG2 (5M cells/mL, 1.25 mm collagen gel)',
    halfThicknessMm: 1.25,
    diffusivityM2PerS: 0.9e-9,
    boundaryC0MolPerM3: 0.2,
    cellDensityPerMl: 5.0e6,
    ocrAmolPerCellS: 26.0,
    kmMolPerM3: 2.8e-2,
    notes: 'Human HepG2 5M cells/mL in 1.25 mm collagen from Magliaro et al. 2019 (PMC6796794 Table 2; D = 0.9e-9 m^2/s, Vmax = 1.3e-4 mol/(m^3*s), sOCR = 26 amol/cell/s, Km = 0.028 mol/m^3, initial air-equilibrated C0 = 0.20 mol/m^3).',
  }),
  Object.freeze({
    id: 'swift-2019-eb-control',
    parameterOrigin: 'sourced-primary-literature',
    sourceId: 'skylar-scott-2019-swift',
    label: 'SWIFT 2019 EB control (4.2 mm avascular, 200M cells/mL, Carroll BMSC OCR)',
    halfThicknessMm: 2.1,
    diffusivityM2PerS: 2.0e-9,
    boundaryC0MolPerM3: 0.185,
    cellDensityPerMl: 2.0e8,
    ocrAmolPerCellS: 43.2,
    kmMolPerM3: 7.41e-3,
    notes: '4.2 mm x 4.2 mm avascular embryoid-body geometry and ~200M cells/mL density from Skylar-Scott et al. 2019 (PMC6731072 Fig. 1B & Fig. 3B), paired with independent Carroll 2021 day-0 BMSC OCR (43.2 amol/cell/s) and Li 2014 Km (7.41 uM). Lies far above q = 2 (anoxic core expected).',
  }),
]);

export const DEFAULT_STORYBOARD_PHYSICAL_SCALES = Object.freeze({
  parameterOrigin: 'hypothetical-controls',
  constructWidthMm: 4.0,
  sceneConstructSpan: 2.5,
  layerPitchMm: 0.35,
  maxCellDensityMPerMl: 40.0,
  maxFlowRateUlPerMin: 250.0,
  parallelChannels: 3,
  referenceChannelDiameterUm: 400.0,
  referencePressureScalePa: 100.0,
  // 100 Pa / (250 uL/min = 4.1667e-9 m^3/s) = 2.4e10 Pa*s/m^3
  referenceResistancePaSPerM3: 2.4e10,
});

export function getUnitPreset(id) {
  if (typeof id !== 'string') throw new TypeError('Unit preset id must be a string');
  const found = UNIT_PRESETS.find(p => p.id === id);
  if (!found) throw new RangeError(`Unknown unit preset: ${id}`);
  return structuredClone(found);
}

/** Convert volumetric cell density (cells/mL) and per-cell OCR (amol/cell/s) into
 * volumetric consumption rate Vmax in mol/(m^3*s):
 * (cells/mL * 1e6 mL/m^3) * (amol/cell/s * 1e-18 mol/amol) = density * ocr * 1e-12. */
export function computeVmaxMolPerM3S(cellDensityPerMl, ocrAmolPerCellS) {
  const density = finite(cellDensityPerMl, 0, 1e12, 'cellDensityPerMl');
  const ocr = finite(ocrAmolPerCellS, 0, 1e6, 'ocrAmolPerCellS');
  const vmax = density * ocr * 1e-12;
  if (!Number.isFinite(vmax)) throw new RangeError('Vmax arithmetic overflows');
  return vmax;
}

/** Map physical slab parameters to dimensionless demand q = Vmax * L^2 / (D * C0). */
export function physicalToDimensionlessQ({
  halfThicknessMm,
  diffusivityM2PerS,
  boundaryC0MolPerM3,
  vmaxMolPerM3S,
  cellDensityPerMl,
  ocrAmolPerCellS,
} = {}) {
  const Lmm = finite(halfThicknessMm, 1e-6, 1e4, 'halfThicknessMm');
  const D = finite(diffusivityM2PerS, 1e-13, 1e-4, 'diffusivityM2PerS');
  const C0 = finite(boundaryC0MolPerM3, 1e-6, 10, 'boundaryC0MolPerM3');
  let vmax;
  if (vmaxMolPerM3S !== undefined && vmaxMolPerM3S !== null) {
    vmax = finite(vmaxMolPerM3S, 0, 1e3, 'vmaxMolPerM3S');
  } else if (cellDensityPerMl !== undefined && ocrAmolPerCellS !== undefined) {
    vmax = computeVmaxMolPerM3S(cellDensityPerMl, ocrAmolPerCellS);
  } else {
    throw new TypeError('Provide vmaxMolPerM3S or both cellDensityPerMl and ocrAmolPerCellS');
  }
  const halfThicknessM = Lmm * 1e-3;
  const q = (vmax * halfThicknessM * halfThicknessM) / (D * C0);
  if (!Number.isFinite(q)) throw new RangeError('Dimensionless demand q overflows');
  const characteristicDiffusionTimeSec = (halfThicknessM * halfThicknessM) / D;
  const prePerfusionDepletionSec = vmax > 0 ? C0 / vmax : Infinity;
  return {
    schema: UNIT_BRIDGE_SCHEMA,
    q,
    inSliderDomain: q >= 0 && q <= 2,
    clampedSliderQ: Math.min(2, Math.max(0, q)),
    vmaxMolPerM3S: vmax,
    halfThicknessM,
    characteristicDiffusionTimeSec,
    prePerfusionDepletionSec,
    thieleModulus: Math.sqrt(Math.max(0, q)),
  };
}

/** Map dimensionless demand q back to physical Vmax and implied density / OCR / thickness
 * under a specified physical context. */
export function dimensionlessQToPhysical(
  qRaw,
  {
    halfThicknessMm,
    diffusivityM2PerS,
    boundaryC0MolPerM3,
    ocrAmolPerCellS = null,
    cellDensityPerMl = null,
  } = {},
) {
  const q = finite(qRaw, 0, 1e9, 'q');
  const Lmm = finite(halfThicknessMm, 1e-6, 1e4, 'halfThicknessMm');
  const D = finite(diffusivityM2PerS, 1e-13, 1e-4, 'diffusivityM2PerS');
  const C0 = finite(boundaryC0MolPerM3, 1e-6, 10, 'boundaryC0MolPerM3');
  const halfThicknessM = Lmm * 1e-3;
  const vmaxMolPerM3S = (q * D * C0) / (halfThicknessM * halfThicknessM);
  if (!Number.isFinite(vmaxMolPerM3S)) throw new RangeError('Physical Vmax overflows');

  let impliedCellDensityPerMl = null;
  if (ocrAmolPerCellS !== null && ocrAmolPerCellS !== undefined) {
    const ocr = finite(ocrAmolPerCellS, 0, 1e6, 'ocrAmolPerCellS');
    impliedCellDensityPerMl = ocr > 0 ? vmaxMolPerM3S / (ocr * 1e-12) : null;
  }

  let impliedOcrAmolPerCellS = null;
  if (cellDensityPerMl !== null && cellDensityPerMl !== undefined) {
    const density = finite(cellDensityPerMl, 0, 1e12, 'cellDensityPerMl');
    impliedOcrAmolPerCellS = density > 0 ? vmaxMolPerM3S / (density * 1e-12) : null;
  }

  let impliedHalfThicknessAtVmaxMm = null;
  if (
    cellDensityPerMl !== null && cellDensityPerMl !== undefined
    && ocrAmolPerCellS !== null && ocrAmolPerCellS !== undefined
    && cellDensityPerMl > 0 && ocrAmolPerCellS > 0
  ) {
    const refVmax = computeVmaxMolPerM3S(cellDensityPerMl, ocrAmolPerCellS);
    impliedHalfThicknessAtVmaxMm = Math.sqrt((q * D * C0) / refVmax) * 1e3;
  }

  const characteristicDiffusionTimeSec = (halfThicknessM * halfThicknessM) / D;
  const prePerfusionDepletionSec = vmaxMolPerM3S > 0 ? C0 / vmaxMolPerM3S : Infinity;

  return {
    schema: UNIT_BRIDGE_SCHEMA,
    q,
    vmaxMolPerM3S,
    impliedCellDensityPerMl,
    impliedOcrAmolPerCellS,
    impliedHalfThicknessAtVmaxMm,
    characteristicDiffusionTimeSec,
    prePerfusionDepletionSec,
  };
}

/** Map a slab or 3D box calibration fit (with uncertainty interval in q) into physical units. */
export function mapCalibrationUncertaintyToPhysical(fit, unitContext) {
  if (!fit || typeof fit !== 'object') throw new TypeError('Fit record required');
  if (fit.q === null || fit.q === undefined || !Number.isFinite(fit.q)) {
    return {
      schema: UNIT_BRIDGE_SCHEMA,
      estimable: false,
      q: null,
      ci95LowQ: null,
      ci95HighQ: null,
      vmaxMolPerM3S: null,
      vmaxCi95Low: null,
      vmaxCi95High: null,
      rawVmaxCi95Low: null,
      impliedCellDensityPerMl: null,
      impliedCellDensityCi95: null,
      impliedOcrAmolPerCellS: null,
      impliedOcrCi95: null,
      note: 'Fit estimate q is unavailable or unidentifiable; cannot convert to physical units.',
    };
  }
  if (fit.q < 0) {
    return {
      schema: UNIT_BRIDGE_SCHEMA,
      estimable: false,
      q: fit.q,
      ci95LowQ: null,
      ci95HighQ: null,
      vmaxMolPerM3S: null,
      vmaxCi95Low: null,
      vmaxCi95High: null,
      rawVmaxCi95Low: null,
      impliedCellDensityPerMl: null,
      impliedCellDensityCi95: null,
      impliedOcrAmolPerCellS: null,
      impliedOcrCi95: null,
      note: 'Fit estimate q < 0 lies outside the nonnegative consumption domain [0, 2]; physical Vmax is unavailable.',
    };
  }
  const Lmm = finite(unitContext?.halfThicknessMm, 1e-6, 1e4, 'unitContext.halfThicknessMm');
  const D = finite(unitContext?.diffusivityM2PerS, 1e-13, 1e-4, 'unitContext.diffusivityM2PerS');
  const C0 = finite(unitContext?.boundaryC0MolPerM3, 1e-6, 10, 'unitContext.boundaryC0MolPerM3');
  const Lm = Lmm * 1e-3;
  const scaleToVmax = (D * C0) / (Lm * Lm);
  const vmaxMolPerM3S = fit.q * scaleToVmax;
  let ocr = null;
  if (unitContext?.ocrAmolPerCellS !== null && unitContext?.ocrAmolPerCellS !== undefined) {
    const validatedOcr = finite(unitContext.ocrAmolPerCellS, 0, 1e6, 'unitContext.ocrAmolPerCellS');
    ocr = validatedOcr > 0 ? validatedOcr : null;
  }
  let density = null;
  if (unitContext?.cellDensityPerMl !== null && unitContext?.cellDensityPerMl !== undefined) {
    const validatedDensity = finite(unitContext.cellDensityPerMl, 0, 1e12, 'unitContext.cellDensityPerMl');
    density = validatedDensity > 0 ? validatedDensity : null;
  }

  const unc = fit.uncertainty;
  const hasCi = Boolean(unc?.estimable && Number.isFinite(unc.ci95Low) && Number.isFinite(unc.ci95High));
  const rawVmaxLow = hasCi ? unc.ci95Low * scaleToVmax : null;
  const rawVmaxHigh = hasCi ? unc.ci95High * scaleToVmax : null;
  const vmaxCi95Low = hasCi ? Math.max(0, rawVmaxLow) : null;
  const vmaxCi95High = hasCi ? Math.max(0, rawVmaxHigh) : null;

  return {
    schema: UNIT_BRIDGE_SCHEMA,
    estimable: hasCi,
    q: fit.q,
    ci95LowQ: hasCi ? unc.ci95Low : null,
    ci95HighQ: hasCi ? unc.ci95High : null,
    vmaxMolPerM3S,
    vmaxCi95Low,
    vmaxCi95High,
    rawVmaxCi95Low: rawVmaxLow,
    impliedCellDensityPerMl: ocr ? vmaxMolPerM3S / (ocr * 1e-12) : null,
    impliedCellDensityCi95: hasCi && ocr ? [vmaxCi95Low / (ocr * 1e-12), vmaxCi95High / (ocr * 1e-12)] : null,
    impliedOcrAmolPerCellS: density ? vmaxMolPerM3S / (density * 1e-12) : null,
    impliedOcrCi95: hasCi && density ? [vmaxCi95Low / (density * 1e-12), vmaxCi95High / (density * 1e-12)] : null,
    note: hasCi
      ? 'Converted from dimensionless q 95% CI assuming fixed L, D, and C0; physical parameter uncertainties in L, D, and C0 are not propagated.'
      : (unc?.note ?? 'Replicate uncertainty interval is unavailable for this fit.'),
  };
}

/** Shared human-readable formatter for physical Vmax + 95% CI across 1D slab and 3D box UIs. */
export function formatPhysicalCalibrationSummary(fit, unitContext) {
  if (!fit || !unitContext || fit.q === null || fit.q === undefined || !Number.isFinite(fit.q)) return null;
  let phys;
  try {
    phys = mapCalibrationUncertaintyToPhysical(fit, unitContext);
  } catch {
    return null;
  }
  if (fit.q < 0) {
    return {
      available: false,
      estimable: false,
      outOfDomain: true,
      phys,
      valueText: 'Non-physical (q < 0 lies outside [0, 2] consumption domain)',
      inlineText: 'physical Vmax unavailable (q < 0 lies outside [0, 2] consumption domain)',
      note: phys.note,
    };
  }
  if (phys.estimable && Number.isFinite(phys.vmaxCi95Low) && Number.isFinite(phys.vmaxCi95High)) {
    return {
      available: true,
      estimable: true,
      outOfDomain: false,
      phys,
      valueText: `${phys.vmaxMolPerM3S.toExponential(3)} mol/(m³·s) · 95% [${phys.vmaxCi95Low.toExponential(3)}, ${phys.vmaxCi95High.toExponential(3)}]`,
      inlineText: `physical Vmax=${phys.vmaxMolPerM3S.toExponential(3)} mol/(m³·s) [95% ${phys.vmaxCi95Low.toExponential(3)}–${phys.vmaxCi95High.toExponential(3)}]`,
      note: phys.note,
    };
  }
  if (Number.isFinite(phys.vmaxMolPerM3S)) {
    return {
      available: true,
      estimable: false,
      outOfDomain: false,
      phys,
      valueText: `${phys.vmaxMolPerM3S.toExponential(3)} mol/(m³·s) (CI unavailable)`,
      inlineText: `physical Vmax=${phys.vmaxMolPerM3S.toExponential(3)} mol/(m³·s) (CI unavailable)`,
      note: phys.note,
    };
  }
  return null;
}

/** Convert dimensionless storyboard sliders and teaching flow-network settings into clearly
 * labeled hypothetical physical equivalents for side-by-side display. */
export function storyboardPhysicalContext(parameters, flowState = null, scales = DEFAULT_STORYBOARD_PHYSICAL_SCALES) {
  if (!parameters || typeof parameters !== 'object') throw new TypeError('parameters required');
  const spacing = finite(parameters.spacing, 0.05, 5, 'parameters.spacing');
  const layers = finite(parameters.layers, 1, 100, 'parameters.layers');
  const population = finite(parameters.population, 0, 1, 'parameters.population');
  const perfusion = finite(parameters.perfusion, 0, 1, 'parameters.perfusion');
  const channels = parameters.channels !== false;

  if (scales !== null && scales !== undefined && (typeof scales !== 'object' || Array.isArray(scales))) {
    throw new TypeError('scales must be an object');
  }
  const merged = { ...DEFAULT_STORYBOARD_PHYSICAL_SCALES, ...(scales ?? {}) };
  const s = {
    constructWidthMm: finite(merged.constructWidthMm, 0.1, 1000, 'scales.constructWidthMm'),
    sceneConstructSpan: finite(merged.sceneConstructSpan, 0.1, 100, 'scales.sceneConstructSpan'),
    layerPitchMm: finite(merged.layerPitchMm, 1e-3, 50, 'scales.layerPitchMm'),
    maxCellDensityMPerMl: finite(merged.maxCellDensityMPerMl, 0, 1e4, 'scales.maxCellDensityMPerMl'),
    maxFlowRateUlPerMin: finite(merged.maxFlowRateUlPerMin, 0, 1e6, 'scales.maxFlowRateUlPerMin'),
    parallelChannels: finite(merged.parallelChannels, 1, 1000, 'scales.parallelChannels'),
    referenceChannelDiameterUm: finite(merged.referenceChannelDiameterUm, 1, 1e4, 'scales.referenceChannelDiameterUm'),
    referencePressureScalePa: finite(merged.referencePressureScalePa, 0, 1e7, 'scales.referencePressureScalePa'),
    referenceResistancePaSPerM3: finite(merged.referenceResistancePaSPerM3, 1, 1e18, 'scales.referenceResistancePaSPerM3'),
  };
  const mmPerUnit = s.constructWidthMm / s.sceneConstructSpan;
  const filamentSpacingMm = spacing * mmPerUnit;
  const constructHeightMm = layers * s.layerPitchMm;
  const cellDensityMPerMl = population * s.maxCellDensityMPerMl;
  const flowRateUlPerMin = channels ? perfusion * s.maxFlowRateUlPerMin : 0;

  const rMm = (s.referenceChannelDiameterUm * 1e-3) * 0.5;
  const totalAreaMm2 = s.parallelChannels * Math.PI * rMm * rMm;
  const meanVelocityMmPerS = totalAreaMm2 > 0 ? (flowRateUlPerMin / 60) / totalAreaMm2 : 0;

  const pressureDrive = flowState
    ? (flowState.enabled ? finite(flowState.pressureDrive, 0, 10, 'flowState.pressureDrive') : 0)
    : (channels ? perfusion : 0);
  const pressureDropPa = pressureDrive * s.referencePressureScalePa;
  const rawRes = Array.isArray(flowState?.branchResistances) ? flowState.branchResistances : [1, 1, 1];
  if (rawRes.length === 0) throw new RangeError('flowState.branchResistances must be non-empty');
  const branchResDimless = rawRes.map((r, i) => finite(r, 1e-6, 1e6, `branchResistances[${i}]`));
  const branchResistancesPaSPerM3 = branchResDimless.map(r => r * s.referenceResistancePaSPerM3);
  // Ohm's law matching src/flow.js feed (1) + parallel branches + return (1) topology
  const parallelConductance = branchResDimless.reduce((sum, r) => sum + (1 / r), 0);
  const equivalentResistancePaSPerM3 = (2 + (1 / parallelConductance)) * s.referenceResistancePaSPerM3;
  const networkFlowUlPerMin = pressureDropPa > 0
    ? (pressureDropPa / equivalentResistancePaSPerM3) * 6e10
    : 0;
  const networkVelocityMmPerS = totalAreaMm2 > 0 ? (networkFlowUlPerMin / 60) / totalAreaMm2 : 0;

  return {
    schema: UNIT_BRIDGE_SCHEMA,
    parameterOrigin: 'hypothetical-controls',
    constructWidthMm: s.constructWidthMm,
    filamentSpacingMm,
    constructHeightMm,
    cellDensityMPerMl,
    cellDensityPerMl: cellDensityMPerMl * 1e6,
    flowRateUlPerMin,
    meanVelocityMmPerS,
    pressureDropPa,
    branchResistancesPaSPerM3,
    equivalentResistancePaSPerM3,
    networkFlowUlPerMin,
    networkVelocityMmPerS,
    notice: 'Hypothetical teaching unit mapping for the dimensionless storyboard and resistance network; not a measured bioprinter calibration or protocol.',
  };
}

export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds < 0) return 'n/a';
  if (!Number.isFinite(seconds)) return '∞';
  if (seconds === 0) return '0 s';
  if (seconds < 0.01) return '<0.01 s';
  if (seconds < 10) return `${seconds.toFixed(2)} s`;
  if (seconds < 120) return `${seconds.toFixed(1)} s`;
  if (seconds < 7200) return `${(seconds / 60).toFixed(1)} min`;
  return `${(seconds / 3600).toFixed(2)} h`;
}
