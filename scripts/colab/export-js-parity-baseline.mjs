// Exports exact reference outputs from the live pure-ESM workbench evaluators
// for offline Colab GPU↔JS numerical parity checks before high-resolution runs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { solveOxygen3D, extractOxygenSlice } from '../../src/oxygen3d.js';
import { evaluateNozzleShear } from '../../src/nozzle-shear.js';
import { evaluateVascularSupply } from '../../src/vascular-supply.js';
import { evaluateRelativeDivision } from '../../src/cell-division.js';
import { createTeachingNetwork, solveFlowNetwork } from '../../src/flow.js';

const outPath = process.argv[2] || '/tmp/bioprint-gpu-work/js_parity_baseline.json';

function exportOxygen3DBaseline() {
  const rows = [];
  for (const boundaryMode of ['all-faces', 'slab-x']) {
    for (const resolution of [9, 17, 25, 33]) {
      for (const demand of [0.5, 1.0, 1.5]) {
        const res = solveOxygen3D({
          model: 'steady-3d-box-constant-consumption',
          demand,
          resolution,
          boundaryMode,
        });
        const row = {
          boundaryMode,
          resolution,
          demand,
          center: res.center,
          min: res.min,
          max: res.max,
          netBoundaryInflux: res.netBoundaryInflux,
          totalConsumption: res.totalConsumption,
          balanceError: res.balanceError,
          residualInfinity: res.residualInfinity,
          iterations: res.iterations,
          converged: res.converged,
        };
        if (resolution <= 17 && demand === 1.0) {
          const mid = extractOxygenSlice(res, 'z', (resolution - 1) / 2);
          row.midSliceZ = Array.from(mid.values);
        }
        rows.push(row);
      }
    }
  }
  return rows;
}

function exportNozzleShearBaseline() {
  const cases = [
    { diameterUm: 400, flowMm3PerS: 10, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 },
    { diameterUm: 60, flowMm3PerS: 0.01, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 },
    { diameterUm: 200, flowMm3PerS: 5, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 },
    { diameterUm: 600, flowMm3PerS: 80, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 },
    { diameterUm: 250, flowMm3PerS: 5, viscosityMode: 'hypothetical-constant', viscosityPas: 2 },
    { diameterUm: 600, flowMm3PerS: 100, viscosityMode: 'hypothetical-constant', viscosityPas: 0.01 },
  ];
  return cases.map(settings => {
    const out = evaluateNozzleShear(settings);
    return {
      settings,
      meanVelocityMmPerS: out.meanVelocityMmPerS,
      wallShearRatePerS: out.wallShearRatePerS,
      apparentViscosityPas: out.apparentViscosityPas,
      wallShearStressPa: out.wallShearStressPa,
      reynoldsNumber: out.reynoldsNumber,
      laminarAssumptionHolds: out.laminarAssumptionHolds,
      band: out.band,
    };
  });
}

function exportVascularSupplyBaseline() {
  const cases = [
    { diffusivityD_m2PerS: 2e-9, consumptionM_molPerM3S: 1e-2, inletC0_molPerM3: 0.13, channelRadiusUm: 100 },
    { diffusivityD_m2PerS: 1e-9, consumptionM_molPerM3S: 5e-2, inletC0_molPerM3: 0.08, channelRadiusUm: 50 },
    { diffusivityD_m2PerS: 5e-9, consumptionM_molPerM3S: 2e-3, inletC0_molPerM3: 0.2, channelRadiusUm: 150 },
    { diffusivityD_m2PerS: 2.5e-9, consumptionM_molPerM3S: 2.5e-2, inletC0_molPerM3: 0.13, channelRadiusUm: 20 },
    { diffusivityD_m2PerS: 1e-8, consumptionM_molPerM3S: 1e-6, inletC0_molPerM3: 0.5, channelRadiusUm: 500 },
    { diffusivityD_m2PerS: 1.5e-9, consumptionM_molPerM3S: 8e-2, inletC0_molPerM3: 0.05, channelRadiusUm: 250 },
  ];
  return cases.map(settings => {
    const out = evaluateVascularSupply({ settings, parameterOrigin: 'hypothetical-controls' });
    return {
      settings,
      status: out.status,
      kroghCriticalRadiusUm: out.computed.kroghCriticalRadiusUm,
      planarLimitUm: out.computed.planarLimitUm,
      channelSpacingUm: out.computed.channelSpacingUm,
      channelDensityPerMm2: out.computed.channelDensityPerMm2,
    };
  });
}

function exportRelativeDivisionBaseline() {
  const cases = [
    { model: 'idealized-relative-doubling', doublings: 0, hypotheticalDoublingHours: null },
    { model: 'idealized-relative-doubling', doublings: 5, hypotheticalDoublingHours: 24 },
    { model: 'idealized-relative-doubling', doublings: 20, hypotheticalDoublingHours: 36.5 },
    { model: 'idealized-relative-doubling', doublings: 40, hypotheticalDoublingHours: 18 },
  ];
  return cases.map(settings => {
    const out = evaluateRelativeDivision(settings);
    return {
      settings,
      relativePopulation: out.relativePopulation,
      hypotheticalElapsedHours: out.hypotheticalElapsedHours,
    };
  });
}

function exportTeachingFlowBaseline() {
  return [
    { enabled: true, pressureDrive: 0.6, branchResistances: [1, 1, 1] },
    { enabled: true, pressureDrive: 0.8, branchResistances: [0.5, 1.0, 2.0] },
  ].map(settings => {
    const network = createTeachingNetwork(settings);
    const solved = solveFlowNetwork(network);
    return { settings, network, solved };
  });
}

const baseline = {
  schema: 'bioprinting-workbench/js-parity-baseline/1',
  generatedAt: new Date().toISOString(),
  oxygen3d: exportOxygen3DBaseline(),
  nozzleShear: exportNozzleShearBaseline(),
  vascularSupply: exportVascularSupplyBaseline(),
  relativeDivision: exportRelativeDivisionBaseline(),
  teachingFlow: exportTeachingFlowBaseline(),
};

const absOut = resolve(dirname(fileURLToPath(import.meta.url)), outPath);
mkdirSync(dirname(absOut), { recursive: true });
writeFileSync(absOut, JSON.stringify(baseline, null, 2) + '\n', 'utf8');
console.log(`Exported JS parity baseline -> ${absOut} (${baseline.oxygen3d.length} oxygen3d, ${baseline.nozzleShear.length} nozzle, ${baseline.vascularSupply.length} krogh, ${baseline.relativeDivision.length} division, ${baseline.teachingFlow.length} flow)`);
