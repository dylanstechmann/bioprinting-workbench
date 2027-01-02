// Node verification gate and manifest writer for offline Colab GPU study artifacts
// under assets/gpu-studies/*.json. Verifies exact SHA-256 digests, strict byte budgets,
// mandatory synthetic/non-clinical honesty flags, JS<->GPU parity against live evaluators,
// live small-grid (16^3) pure-JS advective perfusion re-solve + flow sensitivity + independent
// boundary-flux conservation, Kirchhoff conservation via solveFlowNetwork, surrogate bounds,
// and the separately pinned outside-tool SimVascular/svVascularize fixture (EXTERNAL_SVV_SPEC,
// pinned in this script rather than assets/gpu-studies/manifest.json).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GPU_STUDIES_MANIFEST_SCHEMA,
  GPU_STUDIES_NOTICES,
  GPU_STUDIES_TOTAL_MAX_BYTES,
  GPU_STUDY_ARTIFACT_SPECS,
  validateGpuStudiesManifest,
  validatePdeConvergenceAtlas,
  validateVascularTopologies,
  validateMonteCarloPhaseAtlas,
  evaluateTopologyPreset,
  lookupPhaseMap,
  lookupPhaseCell,
} from '../src/gpu-studies.js';
import {
  prepareSurrogate,
  evaluateOxygenSurrogatePoint,
  compareSurrogateToPcg,
} from '../src/gpu-surrogate.js';
import { solveOxygen3D } from '../src/oxygen3d.js';
import { evaluateNozzleShear } from '../src/nozzle-shear.js';
import { evaluateVascularSupply } from '../src/vascular-supply.js';
import { evaluateRelativeDivision } from '../src/cell-division.js';
import {
  EXTERNAL_COMPARATOR_TRACK32_IDS,
  EXTERNAL_VASCULAR_MAX_BYTES,
  parseExternalVascularBenchmark,
  buildExternalComparisonRows,
} from '../src/external-vascular-benchmark.js';
import { solveSmallPerfusedJS } from './verify-perfused-small.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

export const GPU_STUDY_SPECS = GPU_STUDY_ARTIFACT_SPECS;

export const EXTERNAL_SVV_SPEC = Object.freeze({
  file: 'assets/gpu-studies/svvascularize-benchmark.json',
  bytes: 32954,
  maxBytes: EXTERNAL_VASCULAR_MAX_BYTES,
  sha256: '8d74d0c150c888f5f1ae845b62b34804042bb495dcdc514c2db9b19dc9cb9c8e',
});

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function buildGpuStudiesManifest(directory = root) {
  const artifacts = [];
  let totalBytes = 0;
  let generatedAt = null;
  for (const spec of GPU_STUDY_SPECS) {
    const abs = resolve(directory, spec.file);
    if (!existsSync(abs)) throw new Error(`Missing GPU study artifact: ${spec.file}`);
    const bytesBuf = readFileSync(abs);
    if (bytesBuf.length > spec.maxBytes) {
      throw new RangeError(`${spec.file} exceeds byte cap (${bytesBuf.length} > ${spec.maxBytes})`);
    }
    const parsed = JSON.parse(bytesBuf.toString('utf8'));
    if (parsed.schema !== spec.schema) throw new RangeError(`${spec.file} schema mismatch: ${parsed.schema}`);
    if (!generatedAt && typeof parsed.generatedAt === 'string') generatedAt = parsed.generatedAt;
    totalBytes += bytesBuf.length;
    artifacts.push({
      id: spec.id,
      track: spec.track,
      file: spec.file,
      schema: spec.schema,
      bytes: bytesBuf.length,
      maxBytes: spec.maxBytes,
      sha256: sha256Hex(bytesBuf),
    });
  }
  if (totalBytes > GPU_STUDIES_TOTAL_MAX_BYTES) {
    throw new RangeError(`Combined GPU study artifacts exceed ${GPU_STUDIES_TOTAL_MAX_BYTES} bytes (${totalBytes})`);
  }
  return validateGpuStudiesManifest({
    schema: GPU_STUDIES_MANIFEST_SCHEMA,
    synthetic_in_silico_gpu_study: true,
    not_wet_lab_validated: true,
    not_independently_scientifically_reviewed: true,
    generatedAt: generatedAt || new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    totalBytes,
    maxTotalBytes: GPU_STUDIES_TOTAL_MAX_BYTES,
    notices: [...GPU_STUDIES_NOTICES],
    artifacts,
  });
}

export function writeGpuStudiesManifest(directory = root) {
  const manifest = buildGpuStudiesManifest(directory);
  const target = resolve(directory, 'assets/gpu-studies/manifest.json');
  const tmp = `${target}.tmp`;
  writeFileSync(tmp, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  renameSync(tmp, target);
  return manifest;
}

export function checkGpuStudies(directory = root) {
  const failures = [];
  const checks = [];
  let checksRun = 0;
  const runCheck = (name, fn) => {
    checksRun++;
    try {
      fn();
      checks.push({ check: name, ok: true });
    } catch (error) {
      failures.push({ check: name, error: error.message });
      checks.push({ check: name, ok: false, error: error.message });
    }
  };

  let manifest = null;
  let pdeAtlas = null;
  let vascularTopologies = null;
  let monteCarloAtlas = null;
  let surrogate = null;

  runCheck('manifest-schema-and-hashes', () => {
    const manifestPath = resolve(directory, 'assets/gpu-studies/manifest.json');
    if (!existsSync(manifestPath)) throw new Error('assets/gpu-studies/manifest.json missing');
    manifest = validateGpuStudiesManifest(JSON.parse(readFileSync(manifestPath, 'utf8')));
    let sumBytes = 0;
    for (const item of manifest.artifacts) {
      const abs = resolve(directory, item.file);
      if (!existsSync(abs)) throw new Error(`Missing file ${item.file}`);
      const buf = readFileSync(abs);
      if (buf.length !== item.bytes) throw new Error(`${item.file} byte length mismatch (${buf.length} != ${item.bytes})`);
      if (buf.length > item.maxBytes) throw new Error(`${item.file} exceeds maxBytes (${buf.length} > ${item.maxBytes})`);
      const digest = sha256Hex(buf);
      if (digest !== item.sha256) throw new Error(`${item.file} SHA-256 mismatch`);
      sumBytes += buf.length;
    }
    if (sumBytes !== manifest.totalBytes || sumBytes > GPU_STUDIES_TOTAL_MAX_BYTES) {
      throw new Error(`Manifest totalBytes mismatch or over cap (${sumBytes})`);
    }
  });

  runCheck('pde-atlas-schema-and-live-js-parity', () => {
    const raw = JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/pde-convergence-atlas.json'), 'utf8'));
    pdeAtlas = validatePdeConvergenceAtlas(raw);
    for (const boundaryMode of ['all-faces', 'slab-x']) {
      for (const resolution of [9, 17, 25, 33]) {
        const jsRes = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution, boundaryMode });
        const gpuLvl = pdeAtlas.boxConvergence[boundaryMode].levels.find(l => l.resolution === resolution);
        if (!gpuLvl) throw new Error(`Missing GPU level ${boundaryMode} n=${resolution}`);
        const diff = Math.abs(jsRes.center - gpuLvl.centerAtDemand1);
        if (diff > 1e-9) throw new Error(`Live JS<->GPU mismatch at ${boundaryMode} n=${resolution}: ${diff}`);
      }
    }
    // Verify flow-sensitivity gate on shipped 128^3 sweep
    for (const c of pdeAtlas.coupledNonlinearAtlas.cases) {
      const maxSwing = Math.max(c.flowSensitivityPp.bathed, c.flowSensitivityPp.sealed);
      const maxGridErr = Math.max(c.gridUncertaintyPp.bathed, c.gridUncertaintyPp.sealed);
      if (!(maxSwing > maxGridErr)) {
        throw new Error(`Flow sensitivity failed on ${c.id}: swing ${maxSwing}pp <= grid error ${maxGridErr}pp`);
      }
    }
  });

  runCheck('small-perfused-live-resolve-and-flow-sensitivity', () => {
    if (!pdeAtlas) throw new Error('PDE atlas not loaded');
    const anchors = pdeAtlas.verificationBattery?.smallPerfusedParity16;
    if (!Array.isArray(anchors) || anchors.length < 4) throw new Error('Missing smallPerfusedParity16 anchors');
    const sealedByQ = new Map();
    const bathedByQ = new Map();
    for (const anchor of anchors) {
      const live = solveSmallPerfusedJS({
        n: anchor.grid,
        geometry: anchor.geometry,
        qUlPerMin: anchor.qUlPerMin,
        outerBc: anchor.outerBc,
      });
      if (!(live.residualInfinity < 1e-7)) {
        throw new Error(`Live small perfused Newton residual failed at ${anchor.outerBc} Q=${anchor.qUlPerMin}: ${live.residualInfinity}`);
      }
      if (live.fluxBalanceRelError > 1e-3) {
        throw new Error(`Live small perfused flux balance failed at ${anchor.outerBc} Q=${anchor.qUlPerMin}: ${live.fluxBalanceRelError}`);
      }
      const meanDiff = Math.abs(live.tissueMeanConcentration - anchor.tissueMeanConcentration);
      const hypDiff = Math.abs(live.hypoxicFractionBelow010 - anchor.hypoxicFractionBelow010);
      if (meanDiff > 1e-5 || hypDiff > 1e-4) {
        throw new Error(`Live JS<->GPU small perfused parity failed (${anchor.outerBc} Q=${anchor.qUlPerMin}): meanDiff=${meanDiff}, hypDiff=${hypDiff}`);
      }
      if (anchor.outerBc === 'sealed') sealedByQ.set(anchor.qUlPerMin, live.hypoxicFractionBelow010);
      if (anchor.outerBc === 'bathed') bathedByQ.set(anchor.qUlPerMin, live.hypoxicFractionBelow010);
    }
    // Verify flow materially reduces starvation in both sealed and bathed modes!
    if (!((sealedByQ.get(0) - sealedByQ.get(250)) >= 0.15)) {
      throw new Error(`Live small perfused sealed flow sensitivity too small: ${sealedByQ.get(0)} -> ${sealedByQ.get(250)}`);
    }
    if (!((bathedByQ.get(0) - bathedByQ.get(250)) >= 0.10)) {
      throw new Error(`Live small perfused bathed flow sensitivity too small: ${bathedByQ.get(0)} -> ${bathedByQ.get(250)}`);
    }
  });

  runCheck('vascular-topologies-schema-and-live-kirchhoff-conservation', () => {
    const raw = JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/vascular-topologies.json'), 'utf8'));
    vascularTopologies = validateVascularTopologies(raw);
    const targetVol = vascularTopologies.fairComparisonSpec.targetVolumeMm3;
    let anyPruned = false;
    for (const preset of vascularTopologies.presets) {
      if (preset.prunedEdgeCount > 0) anyPruned = true;
      if (Math.abs(preset.finalMetrics.totalVolumeMm3 - targetVol) > 0.05) {
        throw new Error(`Preset ${preset.id} volume ${preset.finalMetrics.totalVolumeMm3} != target ${targetVol}`);
      }
      const { solved } = evaluateTopologyPreset(vascularTopologies, preset.id, { pressureDrive: 0.6 });
      if (solved.status !== 'solved') throw new Error(`Preset ${preset.id} failed live solveFlowNetwork`);
      if (solved.maxInteriorResidual > 1e-9 || solved.globalBalanceError > 1e-9) {
        throw new Error(`Preset ${preset.id} conservation residual exceeded 1e-9`);
      }
    }
    if (!anyPruned) throw new Error('Expected at least one vascular preset to prune edges (topology change)');
  });

  runCheck('monte-carlo-atlas-schema-and-analytical-parity', () => {
    const raw = JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/monte-carlo-phase-atlas.json'), 'utf8'));
    monteCarloAtlas = validateMonteCarloPhaseAtlas(raw);
    for (const ink of monteCarloAtlas.inks) {
      const pm = lookupPhaseMap(monteCarloAtlas, { inkId: ink.id, densityId: monteCarloAtlas.densities[2].id, thresholdId: '0.10' });
      const cell = lookupPhaseCell(monteCarloAtlas, pm, 4, 3);
      if (!cell || cell.shearPa[0] > cell.shearPa[2]) throw new Error(`Invalid phase cell quantiles for ink ${ink.id}`);
    }
    const nozzleDefault = evaluateNozzleShear({ diameterUm: 400, flowMm3PerS: 10, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 });
    if (!nozzleDefault.laminarAssumptionHolds || nozzleDefault.wallShearStressPa <= 0) throw new Error('Nozzle baseline sanity failed');
    const kroghDefault = evaluateVascularSupply({ settings: { diffusivityD_m2PerS: 2e-9, consumptionM_molPerM3S: 1e-2, inletC0_molPerM3: 0.13, channelRadiusUm: 100 }, parameterOrigin: 'hypothetical-controls' });
    if (kroghDefault.status !== 'explored' || !(kroghDefault.computed.kroghCriticalRadiusUm > 100)) throw new Error('Krogh baseline sanity failed');
    for (const row of monteCarloAtlas.proliferationContext || []) {
      const div = evaluateRelativeDivision({ model: 'idealized-relative-doubling', doublings: row.doublings, hypotheticalDoublingHours: 24 });
      if (div.relativePopulation !== row.exactRelativePopulation) throw new Error(`Division parity mismatch at doublings=${row.doublings}`);
    }
  });

  runCheck('surrogate-weights-and-live-error-envelope', () => {
    const raw = JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/oxygen-surrogate-weights.json'), 'utf8'));
    surrogate = prepareSurrogate(raw);
    const bound = raw.errorMetrics.declaredMaxErrorBound;
    for (const anchor of raw.verificationAnchors) {
      const pred = evaluateOxygenSurrogatePoint(surrogate, {
        position: anchor.position,
        demand: anchor.demand,
        boundaryMode: anchor.boundaryMode,
        km: anchor.km,
      });
      const err = Math.abs(pred - anchor.gpuReferenceCenter);
      if (err > bound) {
        throw new Error(`Surrogate anchor error ${err.toFixed(5)} > bound ${bound} for ${anchor.boundaryMode} q=${anchor.demand} km=${anchor.km}`);
      }
    }
    for (const boundaryMode of ['all-faces', 'slab-x']) {
      const pcg = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 33, boundaryMode });
      const cmp = compareSurrogateToPcg(surrogate, pcg, { axis: 'z', index: 16, km: null });
      if (cmp.maxAbsDiff > Math.max(bound, 0.015)) {
        throw new Error(`Surrogate vs n=33 PCG maxAbsDiff ${cmp.maxAbsDiff.toFixed(5)} exceeded threshold for ${boundaryMode}`);
      }
    }
  });

  runCheck('external-svvascularize-benchmark', () => {
    const abs = resolve(directory, EXTERNAL_SVV_SPEC.file);
    if (!existsSync(abs)) {
      throw new Error(`Missing external benchmark artifact: ${EXTERNAL_SVV_SPEC.file} (pinned via EXTERNAL_SVV_SPEC in scripts/check-gpu-studies.mjs, separate from manifest.json)`);
    }
    const buf = readFileSync(abs);
    if (buf.length !== EXTERNAL_SVV_SPEC.bytes) {
      throw new Error(`${EXTERNAL_SVV_SPEC.file} byte length mismatch (${buf.length} != ${EXTERNAL_SVV_SPEC.bytes}); update EXTERNAL_SVV_SPEC in scripts/check-gpu-studies.mjs (pinned separately from manifest.json)`);
    }
    if (buf.length > EXTERNAL_SVV_SPEC.maxBytes) {
      throw new Error(`${EXTERNAL_SVV_SPEC.file} exceeds cap (${buf.length} > ${EXTERNAL_SVV_SPEC.maxBytes})`);
    }
    const digest = sha256Hex(buf);
    if (digest !== EXTERNAL_SVV_SPEC.sha256) {
      throw new Error(`${EXTERNAL_SVV_SPEC.file} SHA-256 mismatch (${digest} != ${EXTERNAL_SVV_SPEC.sha256}); update EXTERNAL_SVV_SPEC in scripts/check-gpu-studies.mjs (pinned separately from manifest.json)`);
    }
    const ext = parseExternalVascularBenchmark(buf.toString('utf8'));
    const topos = vascularTopologies ?? validateVascularTopologies(
      JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/vascular-topologies.json'), 'utf8')),
    );
    const comparison = buildExternalComparisonRows(ext, topos);
    const expectedRows = EXTERNAL_COMPARATOR_TRACK32_IDS.length + ext.cases.length;
    if (comparison.rows.length !== expectedRows) {
      throw new Error(`Expected ${expectedRows} external comparison rows (${EXTERNAL_COMPARATOR_TRACK32_IDS.length} Track 3.2 + ${ext.cases.length} svVascularize), got ${comparison.rows.length}`);
    }
  });

  return {
    schema: 'bioprinting-workbench/gpu-studies-check/1',
    ok: failures.length === 0,
    checksRun,
    checks,
    totalBytes: manifest?.totalBytes ?? null,
    externalBenchmark: {
      file: EXTERNAL_SVV_SPEC.file,
      bytes: EXTERNAL_SVV_SPEC.bytes,
      maxBytes: EXTERNAL_SVV_SPEC.maxBytes,
      sha256: EXTERNAL_SVV_SPEC.sha256,
    },
    failures,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  if (args[0] === '--write-manifest') {
    const manifest = writeGpuStudiesManifest(dir);
    console.log(`Wrote assets/gpu-studies/manifest.json (${manifest.artifacts.length} artifacts, ${manifest.totalBytes}/${manifest.maxTotalBytes} bytes). Note: ${EXTERNAL_SVV_SPEC.file} is pinned separately via EXTERNAL_SVV_SPEC in scripts/check-gpu-studies.mjs.`);
  } else if (args.length === 0 || args[0] === '--check') {
    const result = checkGpuStudies(dir);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  } else {
    console.error('Usage: node scripts/check-gpu-studies.mjs [--check | --write-manifest]');
    process.exitCode = 2;
  }
}
