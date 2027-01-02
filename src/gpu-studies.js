// Pure-ESM browser loader, schema validators, and read-only query helpers for the
// offline Google Colab GPU reference studies stored under assets/gpu-studies/*.json.
// Zero node:* imports, zero external network requests, zero mutation of scenario /13.
// Synthetic in-silico reference studies only; not biological or clinical validation.
import { assertAllowedKeys, assertPlainRecord, finite, text } from './validation.js';
import { validateFlowNetwork, solveFlowNetwork } from './flow.js';
import { GPU_SURROGATE_SCHEMA, prepareSurrogate } from './gpu-surrogate.js';

export const GPU_STUDIES_MANIFEST_SCHEMA = 'bioprinting-workbench/gpu-studies-manifest/1';
export const PDE_ATLAS_SCHEMA = 'bioprinting-workbench/gpu-pde-convergence-atlas/2';
export const VASCULAR_TOPOS_SCHEMA = 'bioprinting-workbench/gpu-vascular-topologies/2';
export const MONTE_CARLO_SCHEMA = 'bioprinting-workbench/gpu-monte-carlo-phase-atlas/2';
export const GPU_STUDIES_TOTAL_MAX_BYTES = 262144; // 256 KiB combined ceiling

export const GPU_STUDY_ARTIFACT_SPECS = Object.freeze([
  Object.freeze({ id: 'pde-convergence-atlas', track: '3.1-pde-convergence-coupled', file: 'assets/gpu-studies/pde-convergence-atlas.json', schema: PDE_ATLAS_SCHEMA, maxBytes: 102400 }),
  Object.freeze({ id: 'vascular-topologies', track: '3.2-vascular-adjoint-topologies', file: 'assets/gpu-studies/vascular-topologies.json', schema: VASCULAR_TOPOS_SCHEMA, maxBytes: 65536 }),
  Object.freeze({ id: 'monte-carlo-phase-atlas', track: '3.3-monte-carlo-phase-atlas', file: 'assets/gpu-studies/monte-carlo-phase-atlas.json', schema: MONTE_CARLO_SCHEMA, maxBytes: 65536 }),
  Object.freeze({ id: 'oxygen-surrogate-weights', track: '3.4-oxygen-surrogate-distill', file: 'assets/gpu-studies/oxygen-surrogate-weights.json', schema: GPU_SURROGATE_SCHEMA, maxBytes: 102400 }),
]);

export const GPU_STUDIES_NOTICES = Object.freeze([
  'Offline Google Colab GPU reference studies imported as compact provenance-hashed JSON fixtures. Live browser execution remains 100% static with zero backend or external requests.',
  'Synthetic in-silico numerical benchmarks and idealized explorations only: not calibrated tissue measurements, not wet-lab protocols, not independently scientifically reviewed, and not clinical or safety validation.',
]);

function integer(value, min, max, label) {
  const v = finite(value, min, max, label);
  if (!Number.isInteger(v)) throw new RangeError(`${label} must be an integer`);
  return v;
}

function orderedNumbers(value, label, { min = -Infinity, max = Infinity, minLength = 2, strict = false } = {}) {
  if (!Array.isArray(value) || value.length < minLength) throw new RangeError(`${label} must contain at least ${minLength} values`);
  const out = value.map((v, i) => finite(v, min, max, `${label}[${i}]`));
  for (let i = 1; i < out.length; i++) {
    if (strict ? !(out[i] > out[i - 1]) : !(out[i] >= out[i - 1])) throw new RangeError(`${label} must be ${strict ? 'strictly increasing' : 'nondecreasing'}`);
  }
  return out;
}

function assertBool(value, label) {
  if (typeof value !== 'boolean') throw new TypeError(`${label} must be a boolean`);
  return value;
}

function assertStudyHonestyFlags(raw, label) {
  if (raw.synthetic_in_silico_gpu_study !== true) throw new RangeError(`${label}: synthetic_in_silico_gpu_study must be true`);
  if (raw.not_wet_lab_validated !== true) throw new RangeError(`${label}: not_wet_lab_validated must be true`);
  if (raw.not_independently_scientifically_reviewed !== true) throw new RangeError(`${label}: not_independently_scientifically_reviewed must be true`);
  if (!Array.isArray(raw.notices) || raw.notices.length < 1) throw new RangeError(`${label}: notices required`);
}

export function decodeBase64Slice17(b64) {
  if (typeof b64 !== 'string' || !/^[A-Za-z0-9+/]{386}==$/.test(b64)) throw new RangeError('Invalid base64 17x17 slice (expects 388 chars / 289 bytes)');
  let bytes;
  if (typeof globalThis.atob === 'function') {
    const bin = globalThis.atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const clean = b64.slice(0, 386);
    const out = [];
    let buf = 0, bits = 0;
    for (let i = 0; i < clean.length; i++) {
      const v = alphabet.indexOf(clean[i]);
      if (v < 0) throw new RangeError('Invalid base64 17x17 slice character');
      buf = (buf << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((buf >> bits) & 0xff);
      }
    }
    bytes = Uint8Array.from(out);
  }
  if (bytes.length !== 289) throw new RangeError(`Expected 289 slice bytes, got ${bytes.length}`);
  const out = new Float64Array(289);
  for (let i = 0; i < 289; i++) out[i] = bytes[i] / 255;
  return out;
}

export function validateGpuStudiesManifest(raw) {
  assertPlainRecord(raw, 'gpuStudiesManifest');
  assertAllowedKeys(raw, [
    'schema', 'synthetic_in_silico_gpu_study', 'not_wet_lab_validated',
    'not_independently_scientifically_reviewed', 'generatedAt', 'totalBytes',
    'maxTotalBytes', 'notices', 'artifacts',
  ], 'gpuStudiesManifest');
  if (raw.schema !== GPU_STUDIES_MANIFEST_SCHEMA) throw new RangeError(`Unsupported manifest schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'gpuStudiesManifest');
  const totalBytes = integer(raw.totalBytes, 1, GPU_STUDIES_TOTAL_MAX_BYTES, 'totalBytes');
  if (raw.maxTotalBytes !== GPU_STUDIES_TOTAL_MAX_BYTES) throw new RangeError(`maxTotalBytes must equal the ${GPU_STUDIES_TOTAL_MAX_BYTES}-byte budget`);
  if (totalBytes > raw.maxTotalBytes) throw new RangeError('GPU studies totalBytes exceeds maxTotalBytes');
  if (!Array.isArray(raw.artifacts) || raw.artifacts.length !== GPU_STUDY_ARTIFACT_SPECS.length) throw new RangeError('Manifest must list all 4 GPU study artifacts');
  const specs = new Map(GPU_STUDY_ARTIFACT_SPECS.map(spec => [spec.id, spec]));
  const ids = new Set();
  let sumBytes = 0;
  for (const item of raw.artifacts) {
    assertPlainRecord(item, 'manifest.artifact');
    assertAllowedKeys(item, ['id', 'track', 'file', 'schema', 'bytes', 'maxBytes', 'sha256'], 'manifest.artifact');
    const id = text(item.id, 64, 'artifact.id');
    const spec = specs.get(id);
    if (!spec) throw new RangeError(`Unexpected manifest artifact id: ${id}`);
    if (ids.has(id)) throw new RangeError(`Duplicate manifest artifact id: ${id}`);
    ids.add(id);
    if (item.track !== spec.track) throw new RangeError(`Artifact ${id} track must be ${spec.track}`);
    if (item.file !== spec.file) throw new RangeError(`Artifact ${id} file must be ${spec.file}`);
    if (item.schema !== spec.schema) throw new RangeError(`Artifact ${id} schema must be ${spec.schema}`);
    if (item.maxBytes !== spec.maxBytes) throw new RangeError(`Artifact ${id} maxBytes must be ${spec.maxBytes}`);
    const bytes = integer(item.bytes, 1, spec.maxBytes, 'artifact.bytes');
    if (bytes > spec.maxBytes) throw new RangeError(`${item.file} exceeds maxBytes (${bytes} > ${spec.maxBytes})`);
    if (!/^[a-f0-9]{64}$/.test(item.sha256)) throw new RangeError(`Invalid SHA-256 for ${item.file}`);
    sumBytes += bytes;
  }
  if (ids.size !== specs.size) throw new RangeError('Manifest is missing required GPU study artifacts');
  if (sumBytes !== totalBytes) throw new RangeError(`Manifest totalBytes (${totalBytes}) does not equal summed artifact bytes (${sumBytes})`);
  return raw;
}

function approxEqual(a, b, tol, label) {
  if (Math.abs(a - b) > tol) throw new RangeError(`${label} inconsistent (${a} vs ${b})`);
}

function validatePerfusedPoint(pt, rate, label) {
  assertPlainRecord(pt, label);
  if (pt.qUlPerMin !== rate) throw new RangeError(`${label}.qUlPerMin must match physicalModel flow rate ${rate}`);
  finite(pt.uMaxMmPerS, 0, 1e6, `${label}.uMaxMmPerS`);
  finite(pt.wallShearDynCm2, 0, 1e6, `${label}.wallShearDynCm2`);
  finite(pt.reynolds, 0, 1e9, `${label}.reynolds`);
  finite(pt.hypoxicFractionBelow010, 0, 1, `${label}.hypoxicFractionBelow010`);
  finite(pt.hypoxicFractionBelow005, 0, 1, `${label}.hypoxicFractionBelow005`);
  const mean = finite(pt.tissueMeanConcentration, 0, 1.02, `${label}.tissueMeanConcentration`);
  const min = finite(pt.tissueMinConcentration, 0, 1.02, `${label}.tissueMinConcentration`);
  if (min > mean + 0.001) throw new RangeError(`${label}.tissueMinConcentration exceeds mean`);
  const o2In = finite(pt.o2In, 0, 1e9, `${label}.o2In`);
  const o2Out = finite(pt.o2Out, 0, 1e9, `${label}.o2Out`);
  const consumed = finite(pt.o2Consumed, 0, 1e9, `${label}.o2Consumed`);
  finite(pt.fluxBalanceRelError, 0, 1e-3, `${label}.fluxBalanceRelError`);
  const reportedBalance = Math.abs((o2In - o2Out) - consumed) / Math.max(consumed, o2In, 1e-12);
  if (reportedBalance > 2e-3) throw new RangeError(`${label} displayed oxygen flux balance is inconsistent (${reportedBalance.toExponential(3)})`);
  decodeBase64Slice17(pt.sliceB64);
}

function validatePdeVerificationBattery(vb, flowRates) {
  assertPlainRecord(vb, 'verificationBattery');
  const requirePassed = key => {
    if (vb[key]?.passed !== true) throw new RangeError(`Verification gate ${key} did not pass`);
    assertPlainRecord(vb[key], `verificationBattery.${key}`);
  };
  requirePassed('check1_poiseuille_stokes');
  const c1 = vb.check1_poiseuille_stokes;
  integer(c1.grid, 8, 1024, 'check1.grid');
  finite(c1.radiusNorm, 1e-3, 2, 'check1.radiusNorm');
  const qExact = finite(c1.qExact, 1e-12, 1e3, 'check1.qExact');
  const qStokes = finite(c1.qStokes, 1e-12, 1e3, 'check1.qStokes');
  const rel1 = finite(c1.relError, 0, 1, 'check1.relError');
  const tol1 = finite(c1.tolerance, 1e-6, 0.5, 'check1.tolerance');
  if (rel1 > tol1) throw new RangeError('check1 relError exceeds tolerance');
  approxEqual(rel1, Math.abs(qStokes - qExact) / qExact, 5e-5, 'check1.relError');

  requirePassed('check2_krogh_axial_drop');
  const c2 = vb.check2_krogh_axial_drop;
  integer(c2.grid, 8, 1024, 'check2.grid');
  const dcExact = finite(c2.deltaCExact, 1e-12, 100, 'check2.deltaCExact');
  const dcNum = finite(c2.deltaCNumerical, 0, 100, 'check2.deltaCNumerical');
  const rel2 = finite(c2.relError, 0, 1, 'check2.relError');
  const tol2 = finite(c2.tolerance, 1e-6, 0.5, 'check2.tolerance');
  finite(c2.fluxBalanceRelError, 0, 1e-3, 'check2.fluxBalanceRelError');
  if (rel2 > tol2) throw new RangeError('check2 relError exceeds tolerance');
  approxEqual(rel2, Math.abs(dcNum - dcExact) / dcExact, 5e-5, 'check2.relError');

  requirePassed('check3_fast_flow_vs_always_full');
  const c3 = vb.check3_fast_flow_vs_always_full;
  integer(c3.grid, 8, 1024, 'check3.grid');
  const sealedFast = finite(c3.sealedFastHypoxic, 0, 1, 'check3.sealedFastHypoxic');
  const sealedAlways = finite(c3.sealedAlwaysFullHypoxic, 0, 1, 'check3.sealedAlwaysFullHypoxic');
  const sealedDiff = finite(c3.sealedDiffPp, 0, 100, 'check3.sealedDiffPp');
  const bathedDiff = finite(c3.bathedDiffPp, 0, 100, 'check3.bathedDiffPp');
  const tol3 = finite(c3.tolerancePp, 1e-6, 10, 'check3.tolerancePp');
  if (sealedDiff > tol3 || bathedDiff > tol3) throw new RangeError('check3 diff exceeds tolerancePp');
  approxEqual(sealedDiff, Math.abs(sealedFast - sealedAlways) * 100, 0.02, 'check3.sealedDiffPp');

  requirePassed('check4_independent_flux_conservation');
  const c4 = vb.check4_independent_flux_conservation;
  const tol4 = finite(c4.tolerance, 1e-9, 1e-3, 'check4.tolerance');
  const sealedErr = finite(c4.sealedFastFluxRelErr, 0, tol4, 'check4.sealedFastFluxRelErr');
  const bathedErr = finite(c4.bathedFastFluxRelErr, 0, tol4, 'check4.bathedFastFluxRelErr');
  if (!Number.isFinite(sealedErr + bathedErr)) throw new RangeError('check4 flux errors must be finite');
  finite(vb.check4_sweep_max_flux_err, 0, 1e-3, 'verificationBattery.check4_sweep_max_flux_err');

  requirePassed('check5_gpu_vs_cpu_48');
  const c5 = vb.check5_gpu_vs_cpu_48;
  integer(c5.grid, 8, 1024, 'check5.grid');
  text(c5.geometry, 100, 'check5.geometry');
  finite(c5.qUlPerMin, 0, 100000, 'check5.qUlPerMin');
  if (!['bathed', 'sealed'].includes(c5.outerBc)) throw new RangeError('check5.outerBc invalid');
  const diff5 = finite(c5.maxAbsFieldDiff, 0, 1, 'check5.maxAbsFieldDiff');
  const tol5 = finite(c5.tolerance, 1e-12, 1e-3, 'check5.tolerance');
  const gpuHyp = finite(c5.gpuHypoxic, 0, 1, 'check5.gpuHypoxic');
  const cpuHyp = finite(c5.cpuHypoxic, 0, 1, 'check5.cpuHypoxic');
  if (diff5 > tol5) throw new RangeError('check5 difference exceeds tolerance');
  approxEqual(gpuHyp, cpuHyp, 1e-5, 'check5 hypoxic parity');

  if (!Array.isArray(vb.smallPerfusedParity16) || vb.smallPerfusedParity16.length < 4) throw new RangeError('verificationBattery.smallPerfusedParity16 incomplete');
  const smallKeys = new Set();
  for (const anchor of vb.smallPerfusedParity16) {
    assertPlainRecord(anchor, 'smallPerfusedParity16');
    integer(anchor.grid, 8, 128, 'smallPerfusedParity16.grid');
    text(anchor.geometry, 100, 'smallPerfusedParity16.geometry');
    if (!['bathed', 'sealed'].includes(anchor.outerBc)) throw new RangeError('smallPerfusedParity16.outerBc invalid');
    if (!flowRates.includes(anchor.qUlPerMin)) throw new RangeError('smallPerfusedParity16.qUlPerMin not in physicalModel flow rates');
    const key = `${anchor.outerBc}|${anchor.qUlPerMin}`;
    if (smallKeys.has(key)) throw new RangeError(`Duplicate smallPerfusedParity16 anchor ${key}`);
    smallKeys.add(key);
    finite(anchor.tissueMeanConcentration, 0, 1.02, 'smallPerfusedParity16.tissueMeanConcentration');
    finite(anchor.hypoxicFractionBelow010, 0, 1, 'smallPerfusedParity16.hypoxicFractionBelow010');
    finite(anchor.fluxBalanceRelError, 0, 1e-3, 'smallPerfusedParity16.fluxBalanceRelError');
  }

  requirePassed('check6_grid_convergence_summary');
  const c6 = vb.check6_grid_convergence_summary;
  const maxDiff6 = finite(c6.maxDiffPp128VsFinest, 0, 100, 'check6.maxDiffPp128VsFinest');
  assertBool(c6.allWithin1Pp, 'check6.allWithin1Pp');
  if (c6.allWithin1Pp !== (maxDiff6 <= 1)) throw new RangeError('check6.allWithin1Pp inconsistent with maxDiffPp128VsFinest');
  if (c6.errorRangeDisplayedInUi !== true) throw new RangeError('check6.errorRangeDisplayedInUi must be true');

  requirePassed('check7_flow_sensitivity_vs_grid_error');
  const c7 = vb.check7_flow_sensitivity_vs_grid_error;
  const swing7 = finite(c7.minLayoutMaxFlowSwingPp, 0, 100, 'check7.minLayoutMaxFlowSwingPp');
  const grid7 = finite(c7.maxGridErrorPp, 0, 100, 'check7.maxGridErrorPp');
  if (!(swing7 > grid7)) throw new RangeError('check7 flow swing does not exceed grid error');
  if (Math.abs(maxDiff6 - grid7) > 0.011) throw new RangeError('check7.maxGridErrorPp inconsistent with check6');
}

function validatePdeSensitivity(sens, caseIds) {
  assertPlainRecord(sens, 'sensitivityChecks');
  const coll = sens.collagenPermeability;
  assertPlainRecord(coll, 'sensitivityChecks.collagenPermeability');
  if (!caseIds.has(text(coll.layoutId, 64, 'collagen.layoutId'))) throw new RangeError('collagen layoutId not found in cases');
  integer(coll.grid, 8, 512, 'collagen.grid');
  const qColl = finite(coll.qUlPerMin, 0, 100000, 'collagen.qUlPerMin');
  const kColl = finite(coll.collagenPermeabilityM2, 1e-20, 1e-6, 'collagen.collagenPermeabilityM2');
  const kLumen = finite(coll.lumenEquivalentPermeabilityM2, 1e-20, 1e-4, 'collagen.lumenEquivalentPermeabilityM2');
  const contrast = finite(coll.permeabilityContrastRatio, 1, 1e9, 'collagen.permeabilityContrastRatio');
  const kRatio = finite(coll.kGelOverKLumen, 1e-12, 1, 'collagen.kGelOverKLumen');
  finite(coll.gelLeakageFlowFraction, 0, 1, 'collagen.gelLeakageFlowFraction');
  const bWater = finite(coll.bathedWatertightHypoxic, 0, 1, 'collagen.bathedWatertightHypoxic');
  const bColl = finite(coll.bathedCollagenHypoxic, 0, 1, 'collagen.bathedCollagenHypoxic');
  const bDelta = finite(coll.bathedDeltaPp, -100, 100, 'collagen.bathedDeltaPp');
  const sWater = finite(coll.sealedWatertightHypoxic, 0, 1, 'collagen.sealedWatertightHypoxic');
  const sColl = finite(coll.sealedCollagenHypoxic, 0, 1, 'collagen.sealedCollagenHypoxic');
  const sDelta = finite(coll.sealedDeltaPp, -100, 100, 'collagen.sealedDeltaPp');
  text(coll.sourceId, 100, 'collagen.sourceId');
  approxEqual(contrast, kLumen / kColl, Math.max(0.2, contrast * 2e-3), 'collagen contrast');
  approxEqual(kRatio, kColl / kLumen, Math.max(2e-7, kRatio * 0.02), 'collagen kGelOverKLumen');
  approxEqual(bDelta, (bColl - bWater) * 100, 0.02, 'collagen.bathedDeltaPp');
  approxEqual(sDelta, (sColl - sWater) * 100, 0.02, 'collagen.sealedDeltaPp');

  const ns = sens.navierStokesInertial;
  assertPlainRecord(ns, 'sensitivityChecks.navierStokesInertial');
  if (!caseIds.has(text(ns.layoutId, 64, 'navierStokes.layoutId'))) throw new RangeError('navierStokes layoutId not found in cases');
  integer(ns.grid, 8, 512, 'navierStokes.grid');
  const qNs = finite(ns.qUlPerMin, 0, 100000, 'navierStokes.qUlPerMin');
  finite(ns.reTarget, 1e-6, 1e4, 'navierStokes.reTarget');
  const picard = finite(ns.picardFinalRelDelta, 0, 2e-4, 'navierStokes.picardFinalRelDelta');
  if (picard >= 2e-4) throw new RangeError('navierStokes Picard iteration did not converge');
  finite(ns.velocityL2DiffVsStokes, 0, 100, 'navierStokes.velocityL2DiffVsStokes');
  finite(ns.pressureDropRatioNsOverStokes, 0, 100, 'navierStokes.pressureDropRatioNsOverStokes');
  finite(ns.solveSec, 0, 3600, 'navierStokes.solveSec');
  const bs = finite(ns.bathedStokesHypoxic, 0, 1, 'ns.bathedStokesHypoxic');
  const bn = finite(ns.bathedNavierStokesHypoxic, 0, 1, 'ns.bathedNavierStokesHypoxic');
  const bd = finite(ns.bathedDeltaPp, -100, 100, 'ns.bathedDeltaPp');
  const ss = finite(ns.sealedStokesHypoxic, 0, 1, 'ns.sealedStokesHypoxic');
  const sn = finite(ns.sealedNavierStokesHypoxic, 0, 1, 'ns.sealedNavierStokesHypoxic');
  const sd = finite(ns.sealedDeltaPp, -100, 100, 'ns.sealedDeltaPp');
  approxEqual(bd, (bn - bs) * 100, 0.02, 'ns.bathedDeltaPp');
  approxEqual(sd, (sn - ss) * 100, 0.02, 'ns.sealedDeltaPp');
  return { qColl, qNs };
}

export function validatePdeConvergenceAtlas(raw) {
  assertPlainRecord(raw, 'pdeConvergenceAtlas');
  if (raw.schema !== PDE_ATLAS_SCHEMA) throw new RangeError(`Unsupported PDE atlas schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'pdeConvergenceAtlas');
  assertPlainRecord(raw.jsParityCheck, 'jsParityCheck');
  if (raw.jsParityCheck.passed !== true) throw new RangeError('PDE atlas JS parity check did not pass');
  const parityMax = finite(raw.jsParityCheck.maxAbsCenterDiff, 0, 1, 'jsParityCheck.maxAbsCenterDiff');
  const parityTol = finite(raw.jsParityCheck.tolerance, 1e-15, 1, 'jsParityCheck.tolerance');
  if (parityMax > parityTol) throw new RangeError('PDE atlas JS parity maxAbsCenterDiff exceeds tolerance');
  assertPlainRecord(raw.boxConvergence, 'boxConvergence');
  for (const mode of ['all-faces', 'slab-x']) {
    const entry = raw.boxConvergence[mode];
    assertPlainRecord(entry, `boxConvergence.${mode}`);
    finite(entry.unitCenterW257, 0, 2, `${mode}.unitCenterW257`);
    finite(entry.unitCenterWRichardson, 0, 2, `${mode}.unitCenterWRichardson`);
    if (!Array.isArray(entry.levels) || entry.levels.length < 5) throw new RangeError(`${mode}.levels incomplete`);
    const seenRes = new Set();
    for (const lvl of entry.levels) {
      assertPlainRecord(lvl, `${mode}.level`);
      const res = integer(lvl.resolution, 9, 513, 'level.resolution');
      if (seenRes.has(res)) throw new RangeError(`Duplicate ${mode} convergence resolution ${res}`);
      seenRes.add(res);
      finite(lvl.unitCenterW, 0, 2, 'level.unitCenterW');
      finite(lvl.errVs257Unit, 0, 2, 'level.errVs257Unit');
      if (lvl.converged !== true) throw new RangeError(`Unconverged GPU convergence level ${mode} n=${lvl.resolution}`);
    }
  }

  const pm = raw.physicalModel;
  assertPlainRecord(pm, 'physicalModel');
  finite(pm.constructWidthMm, 0.1, 100, 'physicalModel.constructWidthMm');
  finite(pm.mediumViscosityMPaS, 1e-6, 100, 'physicalModel.mediumViscosityMPaS');
  finite(pm.mediumDensityKgM3, 1, 30000, 'physicalModel.mediumDensityKgM3');
  const flowRates = orderedNumbers(pm.flowRatesUlPerMin, 'physicalModel.flowRatesUlPerMin', { min: 0, max: 100000, minLength: 4, strict: true });
  if (flowRates[0] !== 0) throw new RangeError('physicalModel.flowRatesUlPerMin must start at zero');
  if (!Array.isArray(pm.profiles) || pm.profiles.length < 1) throw new RangeError('physicalModel.profiles missing');
  if (!Array.isArray(pm.sources) || pm.sources.length < 1) throw new RangeError('physicalModel.sources missing');
  const profiles = new Map();
  for (const prof of pm.profiles) {
    assertPlainRecord(prof, 'physicalModel.profile');
    const id = text(prof.id, 64, 'profile.id');
    if (profiles.has(id)) throw new RangeError(`Duplicate profile id: ${id}`);
    text(prof.label, 200, 'profile.label');
    const width = finite(prof.constructWidthMm, 0.1, 100, 'profile.constructWidthMm');
    approxEqual(width, pm.constructWidthMm, 1e-9, `profile ${id} width`);
    const density = finite(prof.cellDensityCellsPerMl, 1, 1e12, 'profile.cellDensityCellsPerMl');
    const uptake = finite(prof.uptakeAmolPerCellS, 1e-9, 1e9, 'profile.uptakeAmolPerCellS');
    const vmax = finite(prof.vmaxMolPerM3S, 1e-15, 1e3, 'profile.vmaxMolPerM3S');
    finite(prof.diffusivityM2PerS, 1e-20, 1e-4, 'profile.diffusivityM2PerS');
    finite(prof.inletC0MolPerM3, 1e-6, 100, 'profile.inletC0MolPerM3');
    finite(prof.kmMolPerM3, 1e-9, 100, 'profile.kmMolPerM3');
    finite(prof.viscosityPas, 1e-9, 10, 'profile.viscosityPas');
    if (!Array.isArray(prof.sourceIds) || prof.sourceIds.length < 1) throw new RangeError(`profile ${id} sourceIds missing`);
    const derivedVmax = density * uptake * 1e-12;
    approxEqual(vmax, derivedVmax, Math.max(1e-8, derivedVmax * 2e-3), `profile ${id} vmax`);
    profiles.set(id, prof);
  }

  validatePdeVerificationBattery(raw.verificationBattery, flowRates);
  const atlas = raw.coupledNonlinearAtlas;
  assertPlainRecord(atlas, 'coupledNonlinearAtlas');
  if (!Array.isArray(atlas.avascularControls) || atlas.avascularControls.length < 1) {
    throw new RangeError('coupledNonlinearAtlas.avascularControls missing');
  }
  if (!Array.isArray(atlas.cases) || atlas.cases.length < 7) {
    throw new RangeError('coupledNonlinearAtlas.cases incomplete');
  }
  const caseIdList = atlas.cases.map(c => c?.id);
  if (new Set(caseIdList).size !== caseIdList.length) throw new RangeError('Duplicate PDE case id');
  const caseIds = new Set(caseIdList);
  const sensitivityRefs = validatePdeSensitivity(raw.sensitivityChecks, caseIds);
  const sensitivityQs = [sensitivityRefs.qColl, sensitivityRefs.qNs];
  for (const q of sensitivityQs) if (!flowRates.includes(q)) throw new RangeError(`Sensitivity qUlPerMin ${q} not in physicalModel flow rates`);

  let maxObservedFluxErr = 0;
  let maxObservedGridPp = 0;
  let minObservedSwingPp = Infinity;
  for (const c of atlas.cases) {
    assertPlainRecord(c, 'case');
    const id = text(c.id, 64, 'case.id');
    if (!caseIds.has(id)) throw new RangeError(`Invalid case id ${id}`);
    text(c.label, 200, 'case.label');
    text(c.scaffoldMethodId, 100, 'case.scaffoldMethodId');
    text(c.geometry, 100, 'case.geometry');
    if (!['exact-poiseuille', 'stokes-3d', 'exact-poiseuille-xy'].includes(c.flowSolver)) throw new RangeError(`Case ${id} unsupported flowSolver ${String(c.flowSolver)}`);
    const profile = profiles.get(c.profileId);
    if (!profile) throw new RangeError(`Case ${id} profileId ${String(c.profileId)} not found in physicalModel.profiles`);
    if (c.channelCount !== null) integer(c.channelCount, 1, 100000, `case.${id}.channelCount`);
    finite(c.channelDiameterUm, 1e-3, 1e5, `case.${id}.channelDiameterUm`);
    approxEqual(c.constructWidthMm, profile.constructWidthMm, 1e-9, `case.${id}.constructWidthMm`);
    if (!['x', 'y', 'z'].includes(c.sliceAxis)) throw new RangeError(`Case ${id} sliceAxis invalid`);
    const coordNorm = finite(c.sliceCoordNorm, -1, 1, `case.${id}.sliceCoordNorm`);
    const coordMm = finite(c.sliceCoordMm, -100, 100, `case.${id}.sliceCoordMm`);
    approxEqual(coordMm, coordNorm * c.constructWidthMm / 2, 0.002, `case.${id}.sliceCoordMm`);
    text(c.flowDirection, 120, `case.${id}.flowDirection`);
    const da = finite(c.da, 1e-6, 1e6, `case.${id}.da`);
    const km = finite(c.km, 1e-6, 1e6, `case.${id}.km`);
    const derivedDa = profile.vmaxMolPerM3S * ((profile.constructWidthMm * 1e-3 / 2) ** 2) / (profile.diffusivityM2PerS * profile.inletC0MolPerM3);
    const derivedKm = profile.kmMolPerM3 / profile.inletC0MolPerM3;
    approxEqual(da, derivedDa, Math.max(2e-4, derivedDa * 1e-4), `case.${id}.da`);
    approxEqual(km, derivedKm, Math.max(2e-5, derivedKm * 1e-4), `case.${id}.km`);
    finite(c.lumenVolumeFraction, 0, 1, `case.${id}.lumenVolumeFraction`);
    finite(c.stokesRelDiv, 0, 1e-3, `case.${id}.stokesRelDiv`);
    if (typeof c.channelMaskBits17 !== 'string' || !/^[01]{289}$/.test(c.channelMaskBits17)) {
      throw new RangeError(`Case ${id} channelMaskBits17 must be 289 binary characters`);
    }

    if (!Array.isArray(c.gridChecks) || c.gridChecks.length < 1) throw new RangeError(`Case ${id} gridChecks missing`);
    const grids = c.gridChecks.map(g => {
      assertPlainRecord(g, `case.${id}.gridCheck`);
      return integer(g.grid, 8, 512, `case.${id}.gridCheck.grid`);
    });
    for (let i = 1; i < grids.length; i++) if (!(grids[i] > grids[i - 1])) throw new RangeError(`Case ${id} gridChecks must be sorted with unique grids`);
    const baseCheck = c.gridChecks[0];
    const gridQ = finite(baseCheck.qUlPerMin, 0, 100000, `case.${id}.gridChecks.q`);
    if (!flowRates.includes(gridQ)) throw new RangeError(`Case ${id} grid check Q=${gridQ} is not in flowRates`);
    for (const g of c.gridChecks) {
      if (g.qUlPerMin !== gridQ) throw new RangeError(`Case ${id} grid check Q mismatch`);
      assertBool(g.converged, `case.${id}.gridCheck.converged`);
      if (g.converged) {
        finite(g.bathedHypoxic, 0, 1, `case.${id}.gridCheck.bathedHypoxic`);
        finite(g.sealedHypoxic, 0, 1, `case.${id}.gridCheck.sealedHypoxic`);
        if (g.grid !== 128 || g.bathedFluxErr !== undefined || g.sealedFluxErr !== undefined) {
          finite(g.bathedFluxErr, 0, 1e-3, `case.${id}.gridCheck.bathedFluxErr`);
          finite(g.sealedFluxErr, 0, 1e-3, `case.${id}.gridCheck.sealedFluxErr`);
        }
        if (g.stokesRelDiv !== null && g.stokesRelDiv !== undefined) finite(g.stokesRelDiv, 0, 1e-3, `case.${id}.gridCheck.stokesRelDiv`);
      } else {
        text(g.error, 240, `case.${id}.gridCheck.error`);
      }
    }
    const g128 = c.gridChecks.find(g => g.grid === 128);
    if (!g128 || g128.converged !== true) throw new RangeError(`Case ${id} requires a converged 128^3 grid check`);
    const convergedChecks = c.gridChecks.filter(g => g.converged === true);
    const finest = convergedChecks[convergedChecks.length - 1];

    assertPlainRecord(c.gridUncertaintyPp, `case.${id}.gridUncertaintyPp`);
    integer(c.gridUncertaintyPp.finestGrid, 8, 512, `case.${id}.gridUncertaintyPp.finestGrid`);
    if (c.gridUncertaintyPp.finestGrid !== finest.grid) throw new RangeError(`Case ${id} finestGrid does not match finest converged grid check`);
    assertPlainRecord(c.flowSensitivityPp, `case.${id}.flowSensitivityPp`);

    assertPlainRecord(c.byOuterBc, `case.${id}.byOuterBc`);
    const pointsAtGridQ = {};
    for (const bc of ['bathed', 'sealed']) {
      const bcObj = c.byOuterBc[bc];
      assertPlainRecord(bcObj, `case.${id}.${bc}`);
      assertPlainRecord(bcObj.alwaysFullRef, `case.${id}.${bc}.alwaysFullRef`);
      const refHyp = finite(bcObj.alwaysFullRef.hypoxicFractionBelow010, 0, 1, `case.${id}.${bc}.alwaysFullRef.hyp`);
      const refMean = finite(bcObj.alwaysFullRef.tissueMeanConcentration, 0, 1.02, `case.${id}.${bc}.alwaysFullRef.mean`);
      const refMin = finite(bcObj.alwaysFullRef.tissueMinConcentration, 0, 1.02, `case.${id}.${bc}.alwaysFullRef.min`);
      if (refMin > refMean + 0.001) throw new RangeError(`Case ${id}.${bc} always-full min exceeds mean`);
      if (!Array.isArray(bcObj.points) || bcObj.points.length !== flowRates.length) throw new RangeError(`Case ${id}.${bc} flow points mismatch`);
      for (let i = 0; i < flowRates.length; i++) {
        const pt = bcObj.points[i];
        validatePerfusedPoint(pt, flowRates[i], `case.${id}.${bc}.point[${i}]`);
        maxObservedFluxErr = Math.max(maxObservedFluxErr, pt.fluxBalanceRelError);
        if (pt.qUlPerMin === gridQ) pointsAtGridQ[bc] = pt;
      }
      const finestKey = bc === 'bathed' ? 'bathedHypoxic' : 'sealedHypoxic';
      const expectedGridPp = Math.abs(pointsAtGridQ[bc].hypoxicFractionBelow010 - finest[finestKey]) * 100;
      const reportedGridPp = finite(c.gridUncertaintyPp[bc], 0, 100, `case.${id}.gridUncertaintyPp.${bc}`);
      approxEqual(reportedGridPp, expectedGridPp, 0.02, `case.${id}.gridUncertaintyPp.${bc}`);
      maxObservedGridPp = Math.max(maxObservedGridPp, reportedGridPp);
      const swing = (bcObj.points[0].hypoxicFractionBelow010 - bcObj.points[bcObj.points.length - 1].hypoxicFractionBelow010) * 100;
      if (swing < -0.02) throw new RangeError(`Case ${id}.${bc} flow sensitivity must be nonnegative`);
      const reportedSwing = finite(c.flowSensitivityPp[bc], 0, 100, `case.${id}.flowSensitivityPp.${bc}`);
      approxEqual(reportedSwing, swing, 0.02, `case.${id}.flowSensitivityPp.${bc}`);
    }
    minObservedSwingPp = Math.min(minObservedSwingPp, Math.max(c.flowSensitivityPp.bathed, c.flowSensitivityPp.sealed));
  }

  const vb = raw.verificationBattery;
  approxEqual(vb.check4_sweep_max_flux_err, maxObservedFluxErr, Math.max(1e-13, maxObservedFluxErr * 0.02), 'check4_sweep_max_flux_err');
  approxEqual(vb.check6_grid_convergence_summary.maxDiffPp128VsFinest, maxObservedGridPp, 0.02, 'check6.maxDiffPp128VsFinest');
  if (vb.check6_grid_convergence_summary.allWithin1Pp !== (maxObservedGridPp <= 1 + 0.011)) throw new RangeError('check6.allWithin1Pp inconsistent with cases');
  approxEqual(vb.check7_flow_sensitivity_vs_grid_error.minLayoutMaxFlowSwingPp, minObservedSwingPp, 0.02, 'check7.minLayoutMaxFlowSwingPp');
  if (!(minObservedSwingPp > maxObservedGridPp)) throw new RangeError('Flow sensitivity does not exceed observed grid uncertainty');

  for (const av of atlas.avascularControls) {
    assertPlainRecord(av, 'avascularControl');
    const id = text(av.id, 64, 'avascularControl.id');
    text(av.label, 200, 'avascularControl.label');
    const profile = profiles.get(av.profileId);
    if (!profile) throw new RangeError(`Avascular control ${id} profileId unknown`);
    const avDa = finite(av.da, 1e-6, 1e6, `avascular.${id}.da`);
    const avKm = finite(av.km, 1e-6, 1e6, `avascular.${id}.km`);
    const derivedDa = profile.vmaxMolPerM3S * ((profile.constructWidthMm * 1e-3 / 2) ** 2) / (profile.diffusivityM2PerS * profile.inletC0MolPerM3);
    const derivedKm = profile.kmMolPerM3 / profile.inletC0MolPerM3;
    approxEqual(avDa, derivedDa, Math.max(2e-4, derivedDa * 1e-4), `avascular.${id}.da`);
    approxEqual(avKm, derivedKm, Math.max(2e-5, derivedKm * 1e-4), `avascular.${id}.km`);
    assertPlainRecord(av.byOuterBc, `avascular.${id}.byOuterBc`);
    for (const bc of ['bathed', 'sealed']) {
      const avBc = av.byOuterBc[bc];
      assertPlainRecord(avBc, `avascular.${id}.${bc}`);
      finite(avBc.hypoxicFractionBelow010, 0, 1, `avascular.${id}.${bc}.hyp`);
      finite(avBc.hypoxicFractionBelow005, 0, 1, `avascular.${id}.${bc}.hyp005`);
      const mean = finite(avBc.tissueMeanConcentration, 0, 1.02, `avascular.${id}.${bc}.mean`);
      const min = finite(avBc.tissueMinConcentration, 0, 1.02, `avascular.${id}.${bc}.min`);
      if (min > mean + 0.001) throw new RangeError(`Avascular ${id}.${bc} min exceeds mean`);
      finite(avBc.fluxBalanceRelError, 0, 1e-3, `avascular.${id}.${bc}.flux`);
    }
  }
  return raw;
}

function validateFairSpec(raw, root, label) {
  assertPlainRecord(raw, label);
  finite(raw.constructWidthMm, 0.1, 100, `${label}.constructWidthMm`);
  finite(raw.targetVolumeMm3, 0.01, 1000, `${label}.targetVolumeMm3`);
  finite(raw.targetFlowUlPerMin, 1e-6, 100000, `${label}.targetFlowUlPerMin`);
  finite(raw.shearCeilingDynCm2, 1e-3, 1000, `${label}.shearCeilingDynCm2`);
  for (const key of ['constructWidthMm', 'targetVolumeMm3', 'targetFlowUlPerMin', 'shearCeilingDynCm2']) {
    approxEqual(raw[key], root[key], 1e-9, `${label}.${key}`);
  }
}

function validateTopologyMetrics(m, root, label) {
  assertPlainRecord(m, label);
  finite(m.loss, 0, 1e4, `${label}.loss`);
  finite(m.hypoxicVoxelFraction, 0, 1, `${label}.hypoxicVoxelFraction`);
  finite(m.meanOxygenProxy, 0, 1.02, `${label}.meanOxygenProxy`);
  const maxShear = finite(m.maxWallShearDynCm2, 0, 1e4, `${label}.maxWallShearDynCm2`);
  const ceiling = finite(m.shearCeilingDynCm2, 1e-3, 1000, `${label}.shearCeilingDynCm2`);
  approxEqual(ceiling, root.shearCeilingDynCm2, 1e-9, `${label}.shearCeilingDynCm2`);
  assertBool(m.shearWithinCeiling, `${label}.shearWithinCeiling`);
  if (maxShear > ceiling + 0.05) throw new RangeError(`${label} exceeds shear ceiling by more than the 0.05 dyn/cm² numerical tolerance (${maxShear} > ${ceiling})`);
  if (m.shearWithinCeiling !== (maxShear <= ceiling + 0.05)) throw new RangeError(`${label}.shearWithinCeiling inconsistent with maxWallShearDynCm2`);
  finite(m.pressureDropPa, 0, 1e6, `${label}.pressureDropPa`);
  finite(m.hydraulicPowerUw, 0, 1e6, `${label}.hydraulicPowerUw`);
  const vol = finite(m.totalVolumeMm3, 0, 1000, `${label}.totalVolumeMm3`);
  approxEqual(vol, root.targetVolumeMm3, 0.05, `${label}.totalVolumeMm3`);
  const flow = finite(m.totalFlowUlPerMin, 0, 100000, `${label}.totalFlowUlPerMin`);
  approxEqual(flow, root.targetFlowUlPerMin, 0.01, `${label}.totalFlowUlPerMin`);
  finite(m.kirchhoffMaxResidual, 0, 1e-6, `${label}.kirchhoffMaxResidual`);
}

export function validateVascularTopologies(raw) {
  assertPlainRecord(raw, 'vascularTopologies');
  if (raw.schema !== VASCULAR_TOPOS_SCHEMA) throw new RangeError(`Unsupported vascular topologies schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'vascularTopologies');
  if (raw.synthetic_in_silico_optimization !== true) throw new RangeError('synthetic_in_silico_optimization must be true');
  const spec = raw.fairComparisonSpec;
  assertPlainRecord(spec, 'fairComparisonSpec');
  const width = finite(spec.constructWidthMm, 0.1, 100, 'fairComparisonSpec.constructWidthMm');
  const targetVol = finite(spec.targetVolumeMm3, 0.01, 1000, 'fairComparisonSpec.targetVolumeMm3');
  finite(spec.lumenVolumePercent, 1e-6, 100, 'fairComparisonSpec.lumenVolumePercent');
  approxEqual(spec.lumenVolumePercent, targetVol / (width ** 3) * 100, 0.05, 'fairComparisonSpec.lumenVolumePercent');
  finite(spec.targetFlowUlPerMin, 1e-6, 100000, 'fairComparisonSpec.targetFlowUlPerMin');
  finite(spec.shearCeilingDynCm2, 1e-3, 1000, 'fairComparisonSpec.shearCeilingDynCm2');
  finite(spec.mediumViscosityMPaS, 1e-6, 100, 'fairComparisonSpec.mediumViscosityMPaS');
  text(spec.tissueProfileId, 100, 'fairComparisonSpec.tissueProfileId');
  if (!Array.isArray(raw.presets) || raw.presets.length < 6) throw new RangeError('Expected >= 6 vascular presets');
  const ids = new Set();
  for (const preset of raw.presets) {
    assertPlainRecord(preset, 'vascular.preset');
    const id = text(preset.id, 64, 'preset.id');
    if (ids.has(id)) throw new RangeError(`Duplicate preset id: ${id}`);
    ids.add(id);
    text(preset.label, 200, 'preset.label');
    text(preset.family, 100, 'preset.family');
    assertBool(preset.optimized, `preset.${id}.optimized`);
    assertBool(preset.topologyPruned, `preset.${id}.topologyPruned`);
    validateFairSpec(preset.fairComparisonSpec, spec, `preset.${id}.fairComparisonSpec`);
    validateFlowNetwork(preset.network);
    const nodeCount = integer(preset.nodeCount, 1, 64, `preset.${id}.nodeCount`);
    const edgeCount = integer(preset.edgeCount, 1, 128, `preset.${id}.edgeCount`);
    const initialNodeCount = integer(preset.initialNodeCount, nodeCount, 64, `preset.${id}.initialNodeCount`);
    const initialEdgeCount = integer(preset.initialEdgeCount, edgeCount, 128, `preset.${id}.initialEdgeCount`);
    const prunedEdgeCount = integer(preset.prunedEdgeCount, 0, 128, `preset.${id}.prunedEdgeCount`);
    if (nodeCount !== preset.network.nodes.length || edgeCount !== preset.network.edges.length) throw new RangeError(`Preset ${id} node/edge count mismatch`);
    if (initialNodeCount < nodeCount) throw new RangeError(`Preset ${id} initialNodeCount < nodeCount`);
    if (initialEdgeCount - prunedEdgeCount !== edgeCount) throw new RangeError(`Preset ${id} initialEdgeCount - prunedEdgeCount != edgeCount`);
    if (preset.topologyPruned !== (prunedEdgeCount > 0)) throw new RangeError(`Preset ${id} topologyPruned inconsistent with prunedEdgeCount`);
    if (!Array.isArray(preset.edgeRadiiMm) || preset.edgeRadiiMm.length !== edgeCount) throw new RangeError(`Preset ${id} edgeRadiiMm length mismatch`);
    for (const r of preset.edgeRadiiMm) finite(r, 1e-6, 2, `preset.${id}.edgeRadiiMm`);
    validateTopologyMetrics(preset.initialMetrics, spec, `preset.${id}.initialMetrics`);
    validateTopologyMetrics(preset.finalMetrics, spec, `preset.${id}.finalMetrics`);

    assertPlainRecord(preset.advectivePdeScore, `preset.${id}.advectivePdeScore`);
    const score = preset.advectivePdeScore;
    integer(score.pdeGrid, 8, 256, `preset.${id}.pdeGrid`);
    approxEqual(score.qUlPerMin, spec.targetFlowUlPerMin, 0.01, `preset.${id}.pde qUlPerMin`);
    finite(score.rasterizedLumenFraction, 0, 1, `preset.${id}.pde rasterizedLumenFraction`);
    finite(score.stokesRelDiv, 0, 1e-3, `preset.${id}.pde stokesRelDiv`);
    finite(score.bathedHypoxicFractionBelow010, 0, 1, `preset.${id}.pde bathedHyp`);
    finite(score.sealedHypoxicFractionBelow010, 0, 1, `preset.${id}.pde sealedHyp`);
    finite(score.bathedMeanConcentration, 0, 1.02, `preset.${id}.pde bathedMean`);
    finite(score.sealedMeanConcentration, 0, 1.02, `preset.${id}.pde sealedMean`);
    finite(score.bathedFluxBalanceRelError, 0, 1e-3, `preset.${id}.pde bathedFlux`);
    finite(score.sealedFluxBalanceRelError, 0, 1e-3, `preset.${id}.pde sealedFlux`);

    if (!Array.isArray(preset.optimizationTrace) || preset.optimizationTrace.length < 1) throw new RangeError(`Preset ${id} missing optimizationTrace`);
    let prevIter = -1;
    for (const row of preset.optimizationTrace) {
      assertPlainRecord(row, `preset.${id}.optimizationTrace`);
      const iter = integer(row.iter, 0, 1e6, `preset.${id}.trace.iter`);
      if (iter <= prevIter) throw new RangeError(`Preset ${id} optimizationTrace iterations must strictly increase`);
      prevIter = iter;
      finite(row.loss, 0, 1e4, `preset.${id}.trace.loss`);
      finite(row.hypoxicVoxelFraction, 0, 1, `preset.${id}.trace.hyp`);
      finite(row.maxWallShearDynCm2, 0, 1e4, `preset.${id}.trace.maxShear`);
      finite(row.pressureDropPa, 0, 1e6, `preset.${id}.trace.pressureDropPa`);
    }
    finite(preset.optimizeSec, 0, 3600, `preset.${id}.optimizeSec`);
  }
  return raw;
}

export function validateMonteCarloPhaseAtlas(raw) {
  assertPlainRecord(raw, 'monteCarloPhaseAtlas');
  if (raw.schema !== MONTE_CARLO_SCHEMA) throw new RangeError(`Unsupported Monte Carlo schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'monteCarloPhaseAtlas');
  const totalDraws = integer(raw.totalDraws, 100000, 1e8, 'totalDraws');
  const drawsPerCell = integer(raw.drawsPerCell, 1, 1e5, 'drawsPerCell');
  finite(raw.tipLengthMm, 1e-3, 1000, 'tipLengthMm');
  assertPlainRecord(raw.jsParityCheck, 'jsParityCheck');
  if (raw.jsParityCheck.passed !== true) throw new RangeError('Monte Carlo JS parity check did not pass');
  if (!Array.isArray(raw.regimes) || raw.regimes.length !== 5) throw new RangeError('Expected 5 regime labels');
  const regimeIds = new Set();
  for (const r of raw.regimes) {
    assertPlainRecord(r, 'regime');
    const rid = text(r.id, 64, 'regime.id');
    if (regimeIds.has(rid)) throw new RangeError(`Duplicate regime id ${rid}`);
    regimeIds.add(rid);
    text(r.label, 200, 'regime.label');
  }
  assertPlainRecord(raw.axes, 'axes');
  const diameters = orderedNumbers(raw.axes.diameterUm, 'axes.diameterUm', { min: 1e-6, max: 1e6, minLength: 3, strict: true });
  const pressures = orderedNumbers(raw.axes.pressureKpa, 'axes.pressureKpa', { min: 1e-6, max: 1e9, minLength: 3, strict: true });
  const nD = diameters.length;
  const nP = pressures.length;
  const nCells = nD * nP;

  if (!Array.isArray(raw.inks) || raw.inks.length < 2) throw new RangeError('Expected >= 2 separate ink maps');
  const inkIds = new Set();
  for (const ink of raw.inks) {
    assertPlainRecord(ink, 'ink');
    const id = text(ink.id, 80, 'ink.id');
    if (inkIds.has(id)) throw new RangeError(`Duplicate ink id ${id}`);
    inkIds.add(id);
    text(ink.label, 240, 'ink.label');
    text(ink.viscosityMode, 100, 'ink.viscosityMode');
    text(ink.parameterOrigin, 100, 'ink.parameterOrigin');
    text(ink.notes, 1000, 'ink.notes');
    integer(ink.laminarExceededCells, 0, nCells, `ink.${id}.laminarExceededCells`);
    integer(ink.highShearExceededCells, 0, nCells, `ink.${id}.highShearExceededCells`);
    if (!Array.isArray(ink.cells) || ink.cells.length !== nCells) throw new RangeError(`Ink ${id} cell count mismatch`);
    let laminarCount = 0;
    let highShearCount = 0;
    for (let i = 0; i < nCells; i++) {
      const cell = ink.cells[i];
      assertPlainRecord(cell, `ink.${id}.cell[${i}]`);
      const expectedDi = Math.floor(i / nP);
      const expectedPi = i % nP;
      if (cell.di !== expectedDi || cell.pi !== expectedPi) throw new RangeError(`Ink ${id} cell[${i}] axis indices mismatch`);
      orderedNumbers(cell.shearPa, `ink.${id}.cell[${i}].shearPa`, { min: 0, max: 1e12, minLength: 3, strict: false });
      if (cell.shearPa.length !== 3) throw new RangeError(`ink.${id}.cell[${i}].shearPa must have 3 quantiles`);
      orderedNumbers(cell.flowMm3S, `ink.${id}.cell[${i}].flowMm3S`, { min: 0, max: 1e12, minLength: 3, strict: false });
      if (cell.flowMm3S.length !== 3) throw new RangeError(`ink.${id}.cell[${i}].flowMm3S must have 3 quantiles`);
      finite(cell.reP50, 0, 1e12, `ink.${id}.cell[${i}].reP50`);
      const pNonLam = finite(cell.pNonLam, 0, 1, `ink.${id}.cell[${i}].pNonLam`);
      const pHighShear = finite(cell.pHighShear, 0, 1, `ink.${id}.cell[${i}].pHighShear`);
      if (pNonLam > 0) laminarCount++;
      if (pHighShear > 0) highShearCount++;
    }
    if (ink.laminarExceededCells !== laminarCount) throw new RangeError(`Ink ${id} laminarExceededCells mismatch (${ink.laminarExceededCells} vs ${laminarCount})`);
    if (ink.highShearExceededCells !== highShearCount) throw new RangeError(`Ink ${id} highShearExceededCells mismatch (${ink.highShearExceededCells} vs ${highShearCount})`);
  }

  if (!Array.isArray(raw.densities) || raw.densities.length < 2) throw new RangeError('Expected >= 2 starting cell densities');
  const densityIds = new Set();
  for (const dens of raw.densities) {
    assertPlainRecord(dens, 'density');
    const id = text(dens.id, 80, 'density.id');
    if (densityIds.has(id)) throw new RangeError(`Duplicate density id ${id}`);
    densityIds.add(id);
    text(dens.label, 240, 'density.label');
    finite(dens.cellDensityMillionsPerMl, 1e-6, 1e9, 'density.cellDensityMillionsPerMl');
    finite(dens.consumptionM, 1e-12, 1e6, 'density.consumptionM');
    finite(dens.diffusivityD, 1e-20, 1e-3, 'density.diffusivityD');
    finite(dens.inletC0, 1e-6, 100, 'density.inletC0');
    text(dens.parameterOrigin, 100, 'density.parameterOrigin');
  }
  if (!Array.isArray(raw.thresholds) || raw.thresholds.length < 2) throw new RangeError('Expected >= 2 starvation thresholds');
  const thresholdIds = new Set();
  for (const thr of raw.thresholds) {
    assertPlainRecord(thr, 'threshold');
    const id = text(thr.id, 40, 'threshold.id');
    if (thresholdIds.has(id)) throw new RangeError(`Duplicate threshold id ${id}`);
    thresholdIds.add(id);
    text(thr.label, 200, 'threshold.label');
    finite(thr.fractionC0, 1e-6, 1, 'threshold.fractionC0');
  }
  const expectedDraws = drawsPerCell * nCells * raw.inks.length * raw.densities.length * raw.thresholds.length;
  if (totalDraws !== expectedDraws) throw new RangeError(`totalDraws ${totalDraws} does not equal drawsPerCell × axes × inks × densities × thresholds (${expectedDraws})`);

  assertPlainRecord(raw.reachByDensityThresholdUm, 'reachByDensityThresholdUm');
  for (const dens of raw.densities) {
    const byThreshold = raw.reachByDensityThresholdUm[dens.id];
    assertPlainRecord(byThreshold, `reach.${dens.id}`);
    for (const thr of raw.thresholds) {
      const rows = byThreshold[thr.id];
      if (!Array.isArray(rows) || rows.length !== nD) throw new RangeError(`reach.${dens.id}.${thr.id} must contain ${nD} diameter rows`);
      for (let di = 0; di < nD; di++) {
        const q = orderedNumbers(rows[di], `reach.${dens.id}.${thr.id}[${di}]`, { min: 0, max: 1e7, minLength: 3, strict: false });
        if (q.length !== 3) throw new RangeError(`reach.${dens.id}.${thr.id}[${di}] must contain 3 quantiles`);
      }
    }
  }

  assertPlainRecord(raw.regimeMaps, 'regimeMaps');
  const expectedKeys = new Set();
  for (const ink of raw.inks) for (const dens of raw.densities) for (const thr of raw.thresholds) expectedKeys.add(`${ink.id}|${dens.id}|${thr.id}`);
  const actualKeys = Object.keys(raw.regimeMaps);
  if (actualKeys.length !== expectedKeys.size || actualKeys.some(key => !expectedKeys.has(key))) throw new RangeError('regimeMaps keys must exactly match ink × density × threshold combinations');
  for (const key of actualKeys) {
    const m = raw.regimeMaps[key];
    assertPlainRecord(m, `regimeMaps.${key}`);
    if (!Array.isArray(m.dom) || m.dom.length !== nCells) throw new RangeError(`regimeMap ${key} dom length mismatch`);
    if (!Array.isArray(m.pct) || m.pct.length !== nCells) throw new RangeError(`regimeMap ${key} pct length mismatch`);
    for (let i = 0; i < nCells; i++) {
      const dom = integer(m.dom[i], 0, raw.regimes.length - 1, `regimeMap.${key}.dom[${i}]`);
      const pcts = m.pct[i];
      if (!Array.isArray(pcts) || pcts.length !== raw.regimes.length) throw new RangeError(`regimeMap ${key}.pct[${i}] must have ${raw.regimes.length} regimes`);
      let sum = 0;
      let maxVal = -Infinity;
      let argmax = -1;
      for (let r = 0; r < pcts.length; r++) {
        const v = finite(pcts[r], 0, 100, `regimeMap.${key}.pct[${i}][${r}]`);
        sum += v;
        if (v > maxVal + 1e-9) { maxVal = v; argmax = r; }
      }
      if (Math.abs(sum - 100) > 1e-4) throw new RangeError(`Regime pct sum != 100 (${sum}) in ${key}[${i}]`);
      if (dom !== argmax) throw new RangeError(`Regime dominant index ${dom} does not match argmax ${argmax} in ${key}[${i}]`);
    }
  }

  if (raw.proliferationContext !== undefined) {
    if (!Array.isArray(raw.proliferationContext) || raw.proliferationContext.length < 1) throw new RangeError('proliferationContext must be a nonempty array');
    for (const row of raw.proliferationContext) {
      assertPlainRecord(row, 'proliferationContext.row');
      const doublings = integer(row.doublings, 0, 100, 'proliferationContext.doublings');
      const exact = finite(row.exactRelativePopulation, 1, 1e40, 'proliferationContext.exactRelativePopulation');
      approxEqual(exact, 2 ** doublings, Math.max(1e-9, exact * 1e-12), 'proliferationContext.exactRelativePopulation');
      const hours = orderedNumbers(row.assumedHoursP05P50P95, 'proliferationContext.assumedHoursP05P50P95', { min: 0, max: 1e7, minLength: 3, strict: false });
      if (hours.length !== 3) throw new RangeError('proliferationContext hours must contain 3 quantiles');
    }
  }
  return raw;
}

/** Looks up GPU n=257 & Richardson continuum error bounds for a given box-oxygen convergence setting. */
export function lookupConvergenceReference(atlas, { boundaryMode, demand, resolution = null }) {
  const modeEntry = atlas?.boxConvergence?.[boundaryMode];
  if (!modeEntry) return null;
  const q = finite(demand, 0, 2, 'demand');
  const center257 = 1 - q * modeEntry.unitCenterW257;
  const centerRichardson = 1 - q * modeEntry.unitCenterWRichardson;
  const level = resolution === null ? null : modeEntry.levels.find(l => l.resolution === resolution) ?? null;
  return {
    boundaryMode,
    demand: q,
    referenceKind: modeEntry.referenceKind,
    unitCenterW257: modeEntry.unitCenterW257,
    center257,
    centerRichardson,
    highResObservedOrder: modeEntry.highResObservedOrder,
    levels: modeEntry.levels.map(l => ({
      resolution: l.resolution,
      h: l.h,
      unitCenterW: l.unitCenterW,
      center: 1 - q * l.unitCenterW,
      errVs257: q * l.errVs257Unit,
      errVsContinuum: q * l.errVsContinuumUnit,
    })),
    matchedLevel: level ? {
      resolution: level.resolution,
      unitCenterW: level.unitCenterW,
      center: 1 - q * level.unitCenterW,
      errVs257: q * level.errVs257Unit,
      errVsContinuum: q * level.errVsContinuumUnit,
    } : null,
  };
}

/** Interpolates/looks up a v0.28 perfused layout at a chosen outerBc ('bathed'|'sealed') and flow index or rate. */
export function lookupPerfusedFlowPoint(atlas, caseId, { outerBc = 'bathed', flowIndex = 3 } = {}) {
  if (!Number.isFinite(flowIndex)) throw new RangeError('flowIndex must be a finite number');
  const cases = atlas?.coupledNonlinearAtlas?.cases ?? [];
  const chosen = cases.find(c => c.id === caseId) ?? cases[0];
  if (!chosen) return null;
  const bcKey = outerBc === 'sealed' ? 'sealed' : 'bathed';
  const bcData = chosen.byOuterBc?.[bcKey];
  if (!bcData || !Array.isArray(bcData.points) || bcData.points.length < 1) return null;
  const idx = Math.max(0, Math.min(bcData.points.length - 1, Math.round(flowIndex)));
  const point = bcData.points[idx];
  if (!point) return null;
  const avascular = (atlas.coupledNonlinearAtlas.avascularControls ?? []).find(a => a.profileId === chosen.profileId)
    ?? atlas.coupledNonlinearAtlas.avascularControls?.[0] ?? null;
  const sliceValues = decodeBase64Slice17(point.sliceB64);
  return {
    chosen,
    outerBc: bcKey,
    flowIndex: idx,
    point,
    points: bcData.points,
    alwaysFullRef: bcData.alwaysFullRef,
    avascularRef: avascular?.byOuterBc?.[bcKey] ?? null,
    gridUncertaintyPp: chosen.gridUncertaintyPp?.[bcKey] ?? 0,
    sliceValues,
  };
}

/** Scales every defined boundary pressure anchor (including zero or negative gauges) to the requested drive and solves live via src/flow.js. */
export function evaluateTopologyPreset(atlas, presetId, { pressureDrive = 0.6 } = {}) {
  const preset = atlas?.presets?.find(p => p.id === presetId);
  if (!preset) throw new RangeError(`Unknown vascular topology preset: ${String(presetId)}`);
  const drive = finite(pressureDrive, 0, 1, 'pressureDrive');
  const baseDrive = 0.6;
  const scaledNetwork = {
    model: preset.network.model,
    nodes: preset.network.nodes.map(node => (
      node.boundaryPressure !== undefined
        ? { ...node, position: [...node.position], boundaryPressure: node.boundaryPressure * (drive / baseDrive) }
        : { ...node, position: [...node.position] }
    )),
    edges: preset.network.edges.map(edge => ({ ...edge })),
  };
  const solved = solveFlowNetwork(scaledNetwork);
  const byId = new Map(scaledNetwork.nodes.map(node => [node.id, node.position]));
  const yLift = 0.9;
  const overlayEdges = scaledNetwork.edges.map(edge => {
    const a = byId.get(edge.from);
    const b = byId.get(edge.to);
    return {
      from: [a[0], a[1] * 0.45 + yLift, a[2] * 0.65],
      to: [b[0], b[1] * 0.45 + yLift, b[2] * 0.65],
    };
  });
  return { preset, scaledNetwork, solved, overlayEdges };
}

/** Queries a v0.28 per-ink, per-density, per-threshold Monte Carlo printing-stress map. */
export function lookupPhaseMap(atlas, { inkId, densityId, thresholdId } = {}) {
  const ink = atlas?.inks?.find(i => i.id === inkId) ?? atlas?.inks?.[0] ?? null;
  const density = atlas?.densities?.find(d => d.id === densityId) ?? atlas?.densities?.[2] ?? atlas?.densities?.[0] ?? null;
  const threshold = atlas?.thresholds?.find(t => t.id === thresholdId) ?? atlas?.thresholds?.[1] ?? atlas?.thresholds?.[0] ?? null;
  if (!ink || !density || !threshold) return null;
  const key = `${ink.id}|${density.id}|${threshold.id}`;
  const map = atlas?.regimeMaps?.[key];
  if (!map) return null;
  const reachByD = atlas?.reachByDensityThresholdUm?.[density.id]?.[threshold.id] ?? [];
  return { key, ink, density, threshold, map, reachByD };
}

export function lookupPhaseCell(atlas, phaseMap, di, pi) {
  if (!atlas || !phaseMap?.map) return null;
  const nD = atlas?.axes?.diameterUm?.length ?? 0;
  const nP = atlas?.axes?.pressureKpa?.length ?? 0;
  if (!Number.isInteger(di) || !Number.isInteger(pi) || di < 0 || pi < 0 || di >= nD || pi >= nP) return null;
  const idx = di * nP + pi;
  const mech = phaseMap.ink?.cells?.[idx];
  if (!mech) return null;
  const pct = phaseMap.map.pct?.[idx];
  if (!Array.isArray(pct)) return null;
  return {
    di,
    pi,
    diameterUm: atlas.axes.diameterUm[di],
    pressureKpa: atlas.axes.pressureKpa[pi],
    dominant: phaseMap.map.dom[idx],
    p: pct.map(v => v / 100),
    pct,
    shearPa: mech.shearPa,
    flowMm3S: mech.flowMm3S,
    reP50: mech.reP50,
    reachUm: phaseMap.reachByD[di] ?? [0, 0, 0],
  };
}

export function gpuStudyAssetUrl(relPath) {
  return new URL(`../${relPath}`, import.meta.url).href;
}

async function fetchJson(fetcher, relPath, signal) {
  const url = gpuStudyAssetUrl(relPath);
  const response = signal !== undefined ? await fetcher(url, { signal }) : await fetcher(url);
  if (!response?.ok) throw new Error(`Unable to load ${relPath} (HTTP ${response?.status ?? 'error'})`);
  return response.json();
}

/** Loads and validates the manifest and all four static GPU study artifacts via same-origin GET. */
export async function loadGpuStudies({ fetcher = globalThis.fetch, signal } = {}) {
  if (typeof fetcher !== 'function') throw new TypeError('loadGpuStudies requires a fetch function');
  const manifest = validateGpuStudiesManifest(await fetchJson(fetcher, 'assets/gpu-studies/manifest.json', signal));
  const byId = new Map(manifest.artifacts.map(item => [item.id, item.file]));
  const [pdeRaw, vascularRaw, mcRaw, surrogateRaw] = await Promise.all([
    fetchJson(fetcher, byId.get('pde-convergence-atlas'), signal),
    fetchJson(fetcher, byId.get('vascular-topologies'), signal),
    fetchJson(fetcher, byId.get('monte-carlo-phase-atlas'), signal),
    fetchJson(fetcher, byId.get('oxygen-surrogate-weights'), signal),
  ]);
  return {
    manifest,
    pdeAtlas: validatePdeConvergenceAtlas(pdeRaw),
    vascularTopologies: validateVascularTopologies(vascularRaw),
    monteCarloAtlas: validateMonteCarloPhaseAtlas(mcRaw),
    surrogate: prepareSurrogate(surrogateRaw),
  };
}
