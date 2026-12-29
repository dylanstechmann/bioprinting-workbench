// Pure-ESM browser loader, schema validators, and read-only query helpers for the
// offline Google Colab GPU reference studies stored under assets/gpu-studies/*.json.
// Zero node:* imports, zero external network requests, zero mutation of scenario /13.
// Synthetic in-silico reference studies only; not biological or clinical validation.
import { assertAllowedKeys, assertPlainRecord, finite, text } from './validation.js';
import { validateFlowNetwork, solveFlowNetwork } from './flow.js';
import { prepareSurrogate } from './gpu-surrogate.js';

export const GPU_STUDIES_MANIFEST_SCHEMA = 'bioprinting-workbench/gpu-studies-manifest/1';
export const PDE_ATLAS_SCHEMA = 'bioprinting-workbench/gpu-pde-convergence-atlas/2';
export const VASCULAR_TOPOS_SCHEMA = 'bioprinting-workbench/gpu-vascular-topologies/2';
export const MONTE_CARLO_SCHEMA = 'bioprinting-workbench/gpu-monte-carlo-phase-atlas/2';
export const GPU_STUDIES_TOTAL_MAX_BYTES = 262144; // 256 KiB combined ceiling

export const GPU_STUDIES_NOTICES = Object.freeze([
  'Offline Google Colab GPU reference studies imported as compact provenance-hashed JSON fixtures. Live browser execution remains 100% static with zero backend or external requests.',
  'Synthetic in-silico numerical benchmarks and idealized explorations only: not calibrated tissue measurements, not wet-lab protocols, not independently scientifically reviewed, and not clinical or safety validation.',
]);

function assertStudyHonestyFlags(raw, label) {
  if (raw.synthetic_in_silico_gpu_study !== true) throw new RangeError(`${label}: synthetic_in_silico_gpu_study must be true`);
  if (raw.not_wet_lab_validated !== true) throw new RangeError(`${label}: not_wet_lab_validated must be true`);
  if (raw.not_independently_scientifically_reviewed !== true) throw new RangeError(`${label}: not_independently_scientifically_reviewed must be true`);
  if (!Array.isArray(raw.notices) || raw.notices.length < 1) throw new RangeError(`${label}: notices required`);
}

export function decodeBase64Slice17(b64) {
  if (typeof b64 !== 'string' || b64.length < 300) throw new RangeError('Invalid base64 17x17 slice');
  let bytes;
  if (typeof globalThis.atob === 'function') {
    const bin = globalThis.atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    // Pure fallback without node:* imports (base64 alphabet decode)
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const clean = b64.replace(/=+$/, '');
    const out = [];
    let buf = 0, bits = 0;
    for (let i = 0; i < clean.length; i++) {
      const v = alphabet.indexOf(clean[i]);
      if (v < 0) continue;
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
  finite(raw.totalBytes, 1, GPU_STUDIES_TOTAL_MAX_BYTES, 'totalBytes');
  finite(raw.maxTotalBytes, 1, GPU_STUDIES_TOTAL_MAX_BYTES, 'maxTotalBytes');
  if (raw.totalBytes > raw.maxTotalBytes) throw new RangeError('GPU studies totalBytes exceeds maxTotalBytes');
  if (!Array.isArray(raw.artifacts) || raw.artifacts.length !== 4) throw new RangeError('Manifest must list all 4 GPU study artifacts');
  const ids = new Set();
  for (const item of raw.artifacts) {
    assertPlainRecord(item, 'manifest.artifact');
    assertAllowedKeys(item, ['id', 'track', 'file', 'schema', 'bytes', 'maxBytes', 'sha256'], 'manifest.artifact');
    const id = text(item.id, 64, 'artifact.id');
    if (ids.has(id)) throw new RangeError(`Duplicate manifest artifact id: ${id}`);
    ids.add(id);
    text(item.track, 64, 'artifact.track');
    if (!/^assets\/gpu-studies\/[a-z0-9-]+\.json$/.test(item.file)) throw new RangeError(`Invalid artifact file path: ${item.file}`);
    text(item.schema, 128, 'artifact.schema');
    const bytes = finite(item.bytes, 1, 102400, 'artifact.bytes');
    const maxBytes = finite(item.maxBytes, 1, 102400, 'artifact.maxBytes');
    if (bytes > maxBytes) throw new RangeError(`${item.file} exceeds maxBytes (${bytes} > ${maxBytes})`);
    if (!/^[a-f0-9]{64}$/.test(item.sha256)) throw new RangeError(`Invalid SHA-256 for ${item.file}`);
  }
  return raw;
}

export function validatePdeConvergenceAtlas(raw) {
  assertPlainRecord(raw, 'pdeConvergenceAtlas');
  if (raw.schema !== PDE_ATLAS_SCHEMA) throw new RangeError(`Unsupported PDE atlas schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'pdeConvergenceAtlas');
  assertPlainRecord(raw.jsParityCheck, 'jsParityCheck');
  if (raw.jsParityCheck.passed !== true) throw new RangeError('PDE atlas JS parity check did not pass');
  assertPlainRecord(raw.boxConvergence, 'boxConvergence');
  for (const mode of ['all-faces', 'slab-x']) {
    const entry = raw.boxConvergence[mode];
    assertPlainRecord(entry, `boxConvergence.${mode}`);
    finite(entry.unitCenterW257, 0, 2, `${mode}.unitCenterW257`);
    finite(entry.unitCenterWRichardson, 0, 2, `${mode}.unitCenterWRichardson`);
    if (!Array.isArray(entry.levels) || entry.levels.length < 5) throw new RangeError(`${mode}.levels incomplete`);
    for (const lvl of entry.levels) {
      finite(lvl.resolution, 9, 513, 'level.resolution');
      finite(lvl.unitCenterW, 0, 2, 'level.unitCenterW');
      finite(lvl.errVs257Unit, 0, 2, 'level.errVs257Unit');
      if (lvl.converged !== true) throw new RangeError(`Unconverged GPU convergence level ${mode} n=${lvl.resolution}`);
    }
  }
  assertPlainRecord(raw.verificationBattery, 'verificationBattery');
  for (const k of [
    'check1_poiseuille_stokes', 'check2_krogh_axial_drop', 'check3_fast_flow_vs_always_full',
    'check4_independent_flux_conservation', 'check5_gpu_vs_cpu_48',
    'check6_grid_convergence_summary', 'check7_flow_sensitivity_vs_grid_error',
  ]) {
    if (raw.verificationBattery[k]?.passed !== true) throw new RangeError(`Verification gate ${k} did not pass`);
  }
  assertPlainRecord(raw.physicalModel, 'physicalModel');
  if (!Array.isArray(raw.physicalModel.flowRatesUlPerMin) || raw.physicalModel.flowRatesUlPerMin.length < 4) {
    throw new RangeError('physicalModel.flowRatesUlPerMin incomplete');
  }
  assertPlainRecord(raw.coupledNonlinearAtlas, 'coupledNonlinearAtlas');
  if (!Array.isArray(raw.coupledNonlinearAtlas.avascularControls) || raw.coupledNonlinearAtlas.avascularControls.length < 1) {
    throw new RangeError('coupledNonlinearAtlas.avascularControls missing');
  }
  if (!Array.isArray(raw.coupledNonlinearAtlas.cases) || raw.coupledNonlinearAtlas.cases.length < 7) {
    throw new RangeError('coupledNonlinearAtlas.cases incomplete');
  }
  for (const c of raw.coupledNonlinearAtlas.cases) {
    text(c.id, 64, 'case.id');
    text(c.label, 200, 'case.label');
    finite(c.da, 0, 200, 'case.da');
    finite(c.km, 1e-4, 100, 'case.km');
    if (typeof c.channelMaskBits17 !== 'string' || c.channelMaskBits17.length !== 289) {
      throw new RangeError(`Case ${c.id} missing 17x17 channel mask bits`);
    }
    assertPlainRecord(c.byOuterBc, `${c.id}.byOuterBc`);
    for (const bc of ['bathed', 'sealed']) {
      const bcObj = c.byOuterBc[bc];
      assertPlainRecord(bcObj, `${c.id}.${bc}`);
      finite(bcObj.alwaysFullRef?.hypoxicFractionBelow010, 0, 1, `${c.id}.${bc}.alwaysFullRef`);
      if (!Array.isArray(bcObj.points) || bcObj.points.length !== raw.physicalModel.flowRatesUlPerMin.length) {
        throw new RangeError(`Case ${c.id}.${bc} flow points mismatch`);
      }
      for (const pt of bcObj.points) {
        finite(pt.qUlPerMin, 0, 100000, 'pt.qUlPerMin');
        finite(pt.hypoxicFractionBelow010, 0, 1, 'pt.hypoxicFractionBelow010');
        finite(pt.fluxBalanceRelError, 0, 0.002, 'pt.fluxBalanceRelError');
        if (typeof pt.sliceB64 !== 'string' || pt.sliceB64.length < 300) {
          throw new RangeError(`Case ${c.id}.${bc} Q=${pt.qUlPerMin} missing sliceB64`);
        }
      }
    }
  }
  return raw;
}

export function validateVascularTopologies(raw) {
  assertPlainRecord(raw, 'vascularTopologies');
  if (raw.schema !== VASCULAR_TOPOS_SCHEMA) throw new RangeError(`Unsupported vascular topologies schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'vascularTopologies');
  if (raw.synthetic_in_silico_optimization !== true) throw new RangeError('synthetic_in_silico_optimization must be true');
  assertPlainRecord(raw.fairComparisonSpec, 'fairComparisonSpec');
  finite(raw.fairComparisonSpec.targetVolumeMm3, 0.1, 100, 'targetVolumeMm3');
  finite(raw.fairComparisonSpec.targetFlowUlPerMin, 1, 10000, 'targetFlowUlPerMin');
  finite(raw.fairComparisonSpec.shearCeilingDynCm2, 0.1, 100, 'shearCeilingDynCm2');
  if (!Array.isArray(raw.presets) || raw.presets.length < 6) throw new RangeError('Expected >= 6 vascular presets');
  const ids = new Set();
  for (const preset of raw.presets) {
    text(preset.id, 64, 'preset.id');
    if (ids.has(preset.id)) throw new RangeError(`Duplicate preset id: ${preset.id}`);
    ids.add(preset.id);
    text(preset.label, 200, 'preset.label');
    validateFlowNetwork(preset.network);
    if (preset.nodeCount !== preset.network.nodes.length || preset.edgeCount !== preset.network.edges.length) {
      throw new RangeError(`Preset ${preset.id} node/edge count mismatch`);
    }
    assertPlainRecord(preset.advectivePdeScore, `${preset.id}.advectivePdeScore`);
    finite(preset.advectivePdeScore.bathedHypoxicFractionBelow010, 0, 1, `${preset.id}.bathedHyp`);
    finite(preset.advectivePdeScore.sealedHypoxicFractionBelow010, 0, 1, `${preset.id}.sealedHyp`);
    if (!Array.isArray(preset.optimizationTrace) || preset.optimizationTrace.length < 1) {
      throw new RangeError(`Preset ${preset.id} missing optimizationTrace`);
    }
  }
  return raw;
}

export function validateMonteCarloPhaseAtlas(raw) {
  assertPlainRecord(raw, 'monteCarloPhaseAtlas');
  if (raw.schema !== MONTE_CARLO_SCHEMA) throw new RangeError(`Unsupported Monte Carlo schema: ${String(raw.schema)}`);
  assertStudyHonestyFlags(raw, 'monteCarloPhaseAtlas');
  finite(raw.totalDraws, 100000, 1e8, 'totalDraws');
  assertPlainRecord(raw.jsParityCheck, 'jsParityCheck');
  if (raw.jsParityCheck.passed !== true) throw new RangeError('Monte Carlo JS parity check did not pass');
  if (!Array.isArray(raw.regimes) || raw.regimes.length !== 5) throw new RangeError('Expected 5 regime labels');
  assertPlainRecord(raw.axes, 'axes');
  const nD = raw.axes.diameterUm?.length ?? 0;
  const nP = raw.axes.pressureKpa?.length ?? 0;
  if (nD < 3 || nP < 3) throw new RangeError('Invalid Monte Carlo phase axes');
  if (!Array.isArray(raw.inks) || raw.inks.length < 2) throw new RangeError('Expected >= 2 separate ink maps');
  if (!Array.isArray(raw.densities) || raw.densities.length < 2) throw new RangeError('Expected >= 2 starting cell densities');
  if (!Array.isArray(raw.thresholds) || raw.thresholds.length < 2) throw new RangeError('Expected >= 2 starvation thresholds');
  assertPlainRecord(raw.regimeMaps, 'regimeMaps');
  for (const ink of raw.inks) {
    if (!Array.isArray(ink.cells) || ink.cells.length !== nD * nP) throw new RangeError(`Ink ${ink.id} cell count mismatch`);
    for (const dens of raw.densities) {
      for (const thr of raw.thresholds) {
        const key = `${ink.id}|${dens.id}|${thr.id}`;
        const m = raw.regimeMaps[key];
        if (!m || !Array.isArray(m.dom) || m.dom.length !== nD * nP || !Array.isArray(m.pct) || m.pct.length !== nD * nP) {
          throw new RangeError(`Missing regimeMap for ${key}`);
        }
        for (const pcts of m.pct) {
          const sum = pcts.reduce((a, b) => a + finite(b, 0, 100, 'pct'), 0);
          if (Math.abs(sum - 100) > 1) throw new RangeError(`Regime pct sum != 100 (${sum}) in ${key}`);
        }
      }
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
    center257,
    centerRichardson,
    highResObservedOrder: modeEntry.highResObservedOrder,
    levels: modeEntry.levels.map(l => ({
      resolution: l.resolution,
      h: l.h,
      center: 1 - q * l.unitCenterW,
      errVs257: q * l.errVs257Unit,
      errVsContinuum: q * l.errVsContinuumUnit,
    })),
    matchedLevel: level ? {
      resolution: level.resolution,
      center: 1 - q * level.unitCenterW,
      errVs257: q * level.errVs257Unit,
      errVsContinuum: q * level.errVsContinuumUnit,
    } : null,
  };
}

/** Interpolates/looks up a v0.28 perfused layout at a chosen outerBc ('bathed'|'sealed') and flow index or rate. */
export function lookupPerfusedFlowPoint(atlas, caseId, { outerBc = 'bathed', flowIndex = 3 } = {}) {
  const cases = atlas?.coupledNonlinearAtlas?.cases ?? [];
  const chosen = cases.find(c => c.id === caseId) ?? cases[0];
  if (!chosen) return null;
  const bcKey = outerBc === 'sealed' ? 'sealed' : 'bathed';
  const bcData = chosen.byOuterBc[bcKey];
  const idx = Math.max(0, Math.min(bcData.points.length - 1, Math.round(flowIndex)));
  const point = bcData.points[idx];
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

/** Scales positive boundary pressure anchors to the requested drive and solves live via src/flow.js. */
export function evaluateTopologyPreset(atlas, presetId, { pressureDrive = 0.6 } = {}) {
  const preset = atlas?.presets?.find(p => p.id === presetId);
  if (!preset) throw new RangeError(`Unknown vascular topology preset: ${String(presetId)}`);
  const drive = finite(pressureDrive, 0, 1, 'pressureDrive');
  const baseDrive = 0.6;
  const scaledNetwork = {
    model: preset.network.model,
    nodes: preset.network.nodes.map(node => (
      node.boundaryPressure !== undefined
        ? { ...node, position: [...node.position], boundaryPressure: node.boundaryPressure > 0 ? node.boundaryPressure * (drive / baseDrive) : 0 }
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
  const map = atlas.regimeMaps[key];
  const reachByD = atlas.reachByDensityThresholdUm[density.id]?.[threshold.id] ?? [];
  return { key, ink, density, threshold, map, reachByD };
}

export function lookupPhaseCell(atlas, phaseMap, di, pi) {
  if (!atlas || !phaseMap?.map) return null;
  const nP = atlas.axes.pressureKpa.length;
  const idx = di * nP + pi;
  const mech = phaseMap.ink.cells[idx];
  if (!mech) return null;
  const pct = phaseMap.map.pct[idx];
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

async function fetchJson(fetcher, relPath) {
  const response = await fetcher(gpuStudyAssetUrl(relPath));
  if (!response?.ok) throw new Error(`Unable to load ${relPath} (HTTP ${response?.status ?? 'error'})`);
  return response.json();
}

/** Loads and validates the manifest and all four static GPU study artifacts via same-origin GET. */
export async function loadGpuStudies({ fetcher = globalThis.fetch } = {}) {
  if (typeof fetcher !== 'function') throw new TypeError('loadGpuStudies requires a fetch function');
  const manifest = validateGpuStudiesManifest(await fetchJson(fetcher, 'assets/gpu-studies/manifest.json'));
  const byId = new Map(manifest.artifacts.map(item => [item.id, item.file]));
  const [pdeRaw, vascularRaw, mcRaw, surrogateRaw] = await Promise.all([
    fetchJson(fetcher, byId.get('pde-convergence-atlas')),
    fetchJson(fetcher, byId.get('vascular-topologies')),
    fetchJson(fetcher, byId.get('monte-carlo-phase-atlas')),
    fetchJson(fetcher, byId.get('oxygen-surrogate-weights')),
  ]);
  return {
    manifest,
    pdeAtlas: validatePdeConvergenceAtlas(pdeRaw),
    vascularTopologies: validateVascularTopologies(vascularRaw),
    monteCarloAtlas: validateMonteCarloPhaseAtlas(mcRaw),
    surrogate: prepareSurrogate(surrogateRaw),
  };
}
