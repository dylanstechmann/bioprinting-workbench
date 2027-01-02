import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNIT_BRIDGE_SCHEMA,
  UNIT_PRESETS,
  DEFAULT_STORYBOARD_PHYSICAL_SCALES,
  getUnitPreset,
  computeVmaxMolPerM3S,
  physicalToDimensionlessQ,
  dimensionlessQToPhysical,
  mapCalibrationUncertaintyToPhysical,
  formatPhysicalCalibrationSummary,
  storyboardPhysicalContext,
  formatDuration,
} from '../src/unit-bridge.js';
import { DEFAULTS } from '../src/model.js';

test('UNIT_PRESETS includes all 5 presets with explicit parameterOrigin and source tags', () => {
  assert.equal(UNIT_PRESETS.length, 5);
  const ids = UNIT_PRESETS.map(p => p.id);
  assert.deepEqual(ids, [
    'hypothetical-krogh-default',
    'carroll-2021-bmsc-20m',
    'carroll-2021-cc-20m',
    'magliaro-2019-hepg2-5m',
    'swift-2019-eb-control',
  ]);
  const krogh = getUnitPreset('hypothetical-krogh-default');
  assert.equal(krogh.parameterOrigin, 'hypothetical-controls');
  assert.equal(krogh.sourceId, null);
  for (const id of ids.slice(1)) {
    const p = getUnitPreset(id);
    assert.equal(p.parameterOrigin, 'sourced-primary-literature');
    assert.ok(typeof p.sourceId === 'string' && p.sourceId.length > 0);
  }
  assert.throws(() => getUnitPreset('nonexistent'), RangeError);
});

test('computeVmaxMolPerM3S and physical <-> dimensionless round-trips are exact', () => {
  // Carroll 2021 BMSCs 40M/mL * 43.2 amol/cell/s = 1.728e-3 mol/(m^3*s)
  const vmax40m = computeVmaxMolPerM3S(40e6, 43.2);
  assert.ok(Math.abs(vmax40m - 1.728e-3) < 1e-15);

  // Hypothetical Krogh default: C0 = 0.13, Vmax = 0.01 -> pre-perfusion depletion = 13.0 s exactly
  const krogh = getUnitPreset('hypothetical-krogh-default');
  const fwd = physicalToDimensionlessQ(krogh);
  assert.equal(fwd.schema, UNIT_BRIDGE_SCHEMA);
  assert.ok(Math.abs(fwd.vmaxMolPerM3S - 0.01) < 1e-15);
  assert.ok(Math.abs(fwd.prePerfusionDepletionSec - 13.0) < 1e-12);
  assert.equal(fwd.inSliderDomain, true);
  assert.ok(Math.abs(fwd.thieleModulus - Math.sqrt(fwd.q)) < 1e-15);

  const inv = dimensionlessQToPhysical(fwd.q, krogh);
  assert.ok(Math.abs(inv.vmaxMolPerM3S - fwd.vmaxMolPerM3S) < 1e-15);
  assert.ok(Math.abs(inv.impliedCellDensityPerMl - krogh.cellDensityPerMl) < 1e-6);
  assert.ok(Math.abs(inv.impliedOcrAmolPerCellS - krogh.ocrAmolPerCellS) < 1e-12);
  assert.ok(Math.abs(inv.impliedHalfThicknessAtVmaxMm - krogh.halfThicknessMm) < 1e-12);

  // SWIFT control is far outside [0, 2] slider domain and clamps cleanly
  const swift = physicalToDimensionlessQ(getUnitPreset('swift-2019-eb-control'));
  assert.equal(swift.inSliderDomain, false);
  assert.ok(swift.q > 50);
  assert.equal(swift.clampedSliderQ, 2);

  // Carroll chondrocyte 20M/mL sits inside [0, 2]
  const cc = physicalToDimensionlessQ(getUnitPreset('carroll-2021-cc-20m'));
  assert.equal(cc.inSliderDomain, true);
  assert.ok(cc.q > 1.5 && cc.q < 1.7);

  // Zero demand boundary case
  const zero = physicalToDimensionlessQ({ halfThicknessMm: 1, diffusivityM2PerS: 2e-9, boundaryC0MolPerM3: 0.185, vmaxMolPerM3S: 0 });
  assert.equal(zero.q, 0);
  assert.equal(zero.prePerfusionDepletionSec, Infinity);
  assert.equal(zero.thieleModulus, 0);
});

test('storyboardPhysicalContext labels outputs hypothetical-controls and respects channels/flow off', () => {
  const ctx = storyboardPhysicalContext(DEFAULTS, { enabled: true, pressureDrive: 0.6, branchResistances: [1, 1.5, 2] });
  assert.equal(ctx.parameterOrigin, 'hypothetical-controls');
  assert.ok(ctx.filamentSpacingMm > 0);
  assert.ok(ctx.constructHeightMm > 0);
  assert.ok(ctx.cellDensityMPerMl > 0);
  assert.ok(ctx.flowRateUlPerMin > 0);
  assert.ok(ctx.meanVelocityMmPerS > 0);
  assert.equal(ctx.pressureDropPa, 0.6 * DEFAULT_STORYBOARD_PHYSICAL_SCALES.referencePressureScalePa);
  assert.equal(ctx.branchResistancesPaSPerM3.length, 3);
  assert.match(ctx.notice, /Hypothetical/i);

  // Channels disabled -> 0 flow & 0 velocity; flowState disabled -> 0 Pa
  const noFlow = storyboardPhysicalContext({ ...DEFAULTS, channels: false }, { enabled: false, pressureDrive: 0.6, branchResistances: [1, 1, 1] });
  assert.equal(noFlow.flowRateUlPerMin, 0);
  assert.equal(noFlow.meanVelocityMmPerS, 0);
  assert.equal(noFlow.pressureDropPa, 0);
  assert.equal(noFlow.networkFlowUlPerMin, 0);
  assert.equal(noFlow.networkVelocityMmPerS, 0);
  assert.equal('display' in ctx, false, 'unused display bundle removed');

  // Ohm's law consistency: increasing branch resistances increases R_eq and lowers networkFlowUlPerMin & networkVelocityMmPerS
  const lowR = storyboardPhysicalContext(DEFAULTS, { enabled: true, pressureDrive: 0.6, branchResistances: [1, 1, 1] });
  const highR = storyboardPhysicalContext(DEFAULTS, { enabled: true, pressureDrive: 0.6, branchResistances: [4, 4, 4] });
  assert.ok(highR.equivalentResistancePaSPerM3 > lowR.equivalentResistancePaSPerM3);
  assert.ok(highR.networkFlowUlPerMin < lowR.networkFlowUlPerMin);
  assert.ok(highR.networkVelocityMmPerS < lowR.networkVelocityMmPerS);
  // Exact Ohm's law check: R_eq = (2 + 1/3) * 2.4e10, dP = 60 Pa -> Q = 60 / (7/3 * 2.4e10) * 6e10 = 64.2857 uL/min
  assert.ok(Math.abs(lowR.networkFlowUlPerMin - (60 / ((2 + 1 / 3) * 2.4e10)) * 6e10) < 1e-9);
});

test('mapCalibrationUncertaintyToPhysical guards fit.q < 0 directly and formatPhysicalCalibrationSummary formats all states', () => {
  const preset = getUnitPreset('carroll-2021-cc-20m');
  const neg = mapCalibrationUncertaintyToPhysical({ q: -0.25, uncertainty: { estimable: true, ci95Low: -0.4, ci95High: -0.1 } }, preset);
  assert.equal(neg.estimable, false);
  assert.equal(neg.vmaxMolPerM3S, null);
  assert.equal(neg.vmaxCi95Low, null);
  assert.equal(neg.vmaxCi95High, null);
  assert.match(neg.note, /q < 0/);

  const negSummary = formatPhysicalCalibrationSummary({ q: -0.25, uncertainty: { estimable: true, ci95Low: -0.4, ci95High: -0.1 } }, preset);
  assert.equal(negSummary.outOfDomain, true);
  assert.match(negSummary.inlineText, /physical Vmax unavailable/);

  const posSummary = formatPhysicalCalibrationSummary({ q: 1.2, uncertainty: { estimable: true, ci95Low: 1.1, ci95High: 1.3 } }, preset);
  assert.equal(posSummary.available, true);
  assert.equal(posSummary.estimable, true);
  assert.match(posSummary.inlineText, /physical Vmax=.*\[95%/);
});

test('formatDuration formats edge values cleanly and unit bridge rejects invalid inputs', () => {
  assert.equal(formatDuration(0), '0 s');
  assert.equal(formatDuration(0.002), '<0.01 s');
  assert.equal(formatDuration(4.25), '4.25 s');
  assert.equal(formatDuration(13), '13.0 s');
  assert.equal(formatDuration(300), '5.0 min');
  assert.equal(formatDuration(10800), '3.00 h');
  assert.equal(formatDuration(Infinity), '∞');
  assert.equal(formatDuration(-1), 'n/a');
  assert.equal(formatDuration(Number.NaN), 'n/a');

  assert.throws(() => physicalToDimensionlessQ({ halfThicknessMm: 0, diffusivityM2PerS: 2e-9, boundaryC0MolPerM3: 0.185, vmaxMolPerM3S: 1e-3 }), RangeError);
  assert.throws(() => physicalToDimensionlessQ({ halfThicknessMm: 1, diffusivityM2PerS: 2e-9, boundaryC0MolPerM3: 0.185 }), TypeError);
  assert.throws(() => dimensionlessQToPhysical(-0.1, { halfThicknessMm: 1, diffusivityM2PerS: 2e-9, boundaryC0MolPerM3: 0.185 }), RangeError);
  assert.throws(() => storyboardPhysicalContext(DEFAULTS, null, { sceneConstructSpan: 0 }), RangeError);
  assert.throws(() => storyboardPhysicalContext(DEFAULTS, null, []), TypeError);
  assert.throws(() => storyboardPhysicalContext(DEFAULTS, { enabled: true, pressureDrive: 0.6, branchResistances: [] }), RangeError);
  assert.throws(
    () => mapCalibrationUncertaintyToPhysical(
      { q: 1.0, uncertainty: { estimable: true, ci95Low: 0.8, ci95High: 1.2 } },
      { halfThicknessMm: 1, diffusivityM2PerS: 2e-9, boundaryC0MolPerM3: 0.2, ocrAmolPerCellS: -50 },
    ),
    RangeError,
  );
});
