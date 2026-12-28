// Node verification gate and manifest writer for offline Colab GPU study artifacts
// under assets/gpu-studies/*.json. Verifies exact SHA-256 digests, strict byte budgets,
// mandatory synthetic/non-clinical honesty flags, JS<->GPU parity against live evaluators,
// Kirchhoff conservation via solveFlowNetwork, and pure-JS surrogate error bounds.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GPU_STUDIES_MANIFEST_SCHEMA,
  GPU_STUDIES_NOTICES,
  GPU_STUDIES_TOTAL_MAX_BYTES,
  PDE_ATLAS_SCHEMA,
  VASCULAR_TOPOS_SCHEMA,
  MONTE_CARLO_SCHEMA,
  validateGpuStudiesManifest,
  validatePdeConvergenceAtlas,
  validateVascularTopologies,
  validateMonteCarloPhaseAtlas,
  evaluateTopologyPreset,
} from '../src/gpu-studies.js';
import {
  GPU_SURROGATE_SCHEMA,
  prepareSurrogate,
  evaluateOxygenSurrogatePoint,
  compareSurrogateToPcg,
} from '../src/gpu-surrogate.js';
import { solveOxygen3D } from '../src/oxygen3d.js';
import { evaluateNozzleShear } from '../src/nozzle-shear.js';
import { evaluateVascularSupply } from '../src/vascular-supply.js';
import { evaluateRelativeDivision } from '../src/cell-division.js';

const root = fileURLToPath(new URL('../', import.meta.url));

export const GPU_STUDY_SPECS = Object.freeze([
  { id: 'pde-convergence-atlas', track: '3.1-pde-convergence-coupled', file: 'assets/gpu-studies/pde-convergence-atlas.json', schema: PDE_ATLAS_SCHEMA, maxBytes: 49152 },
  { id: 'vascular-topologies', track: '3.2-vascular-adjoint-topologies', file: 'assets/gpu-studies/vascular-topologies.json', schema: VASCULAR_TOPOS_SCHEMA, maxBytes: 49152 },
  { id: 'monte-carlo-phase-atlas', track: '3.3-monte-carlo-phase-atlas', file: 'assets/gpu-studies/monte-carlo-phase-atlas.json', schema: MONTE_CARLO_SCHEMA, maxBytes: 65536 },
  { id: 'oxygen-surrogate-weights', track: '3.4-oxygen-surrogate-distill', file: 'assets/gpu-studies/oxygen-surrogate-weights.json', schema: GPU_SURROGATE_SCHEMA, maxBytes: 102400 },
]);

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
  let checksRun = 0;
  const runCheck = (name, fn) => {
    checksRun++;
    try { fn(); } catch (error) { failures.push({ check: name, error: error.message }); }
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
  });

  runCheck('vascular-topologies-schema-and-live-kirchhoff-conservation', () => {
    const raw = JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/vascular-topologies.json'), 'utf8'));
    vascularTopologies = validateVascularTopologies(raw);
    for (const preset of vascularTopologies.presets) {
      const { solved } = evaluateTopologyPreset(vascularTopologies, preset.id, { pressureDrive: 0.6 });
      if (solved.status !== 'solved') throw new Error(`Preset ${preset.id} failed live solveFlowNetwork`);
      if (solved.maxInteriorResidual > 1e-9 || solved.globalBalanceError > 1e-9) {
        throw new Error(`Preset ${preset.id} conservation residual exceeded 1e-9`);
      }
    }
  });

  runCheck('monte-carlo-atlas-schema-and-analytical-parity', () => {
    const raw = JSON.parse(readFileSync(resolve(directory, 'assets/gpu-studies/monte-carlo-phase-atlas.json'), 'utf8'));
    monteCarloAtlas = validateMonteCarloPhaseAtlas(raw);
    // Live analytical sanity checks confirming JS evaluators remain consistent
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
    // Verify against GPU verification anchors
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
    // Verify live PCG linear comparison on n=33 (all-faces & slab-x) stays within bound + coarse discretization margin
    for (const boundaryMode of ['all-faces', 'slab-x']) {
      const pcg = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 33, boundaryMode });
      const cmp = compareSurrogateToPcg(surrogate, pcg, { axis: 'z', index: 16, km: null });
      if (cmp.maxAbsDiff > Math.max(bound, 0.015)) {
        throw new Error(`Surrogate vs n=33 PCG maxAbsDiff ${cmp.maxAbsDiff.toFixed(5)} exceeded threshold for ${boundaryMode}`);
      }
    }
  });

  return {
    schema: 'bioprinting-workbench/gpu-studies-check/1',
    ok: failures.length === 0,
    checksRun,
    totalBytes: manifest?.totalBytes ?? null,
    failures,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  if (args[0] === '--write-manifest') {
    const manifest = writeGpuStudiesManifest(dir);
    console.log(`Wrote assets/gpu-studies/manifest.json (${manifest.artifacts.length} artifacts, ${manifest.totalBytes}/${manifest.maxTotalBytes} bytes).`);
  } else if (args.length === 0 || args[0] === '--check') {
    const result = checkGpuStudies(dir);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  } else {
    console.error('Usage: node scripts/check-gpu-studies.mjs [--check | --write-manifest]');
    process.exitCode = 2;
  }
}
