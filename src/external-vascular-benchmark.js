// Fail-closed schema validator and fair comparison helper for the v0.29 external
// SimVascular/svVascularize (svv) vascular-network benchmark fixture produced by
// scripts/colab/run_svvascularize_benchmark.py. Pure browser ESM (zero Node APIs).
// Synthetic in-silico comparison only; not wet-lab or clinical validation.
import { assertAllowedKeys, assertPlainRecord, finite, parseBoundedJson, text } from './validation.js';
import { decodeBase64Slice17, gpuStudyAssetUrl } from './gpu-studies.js';

export const EXTERNAL_VASCULAR_SCHEMA = 'bioprinting-workbench/external-vascular-benchmark/1';
export const EXTERNAL_VASCULAR_MAX_BYTES = 49152;
export const EXTERNAL_COMPARATOR_TRACK32_IDS = Object.freeze([
  'dense-grid-pruned-topology',
  'gyroid-tpms-channel-graph',
  'murray-bifurcation-tree',
  'teaching-baseline',
]);

function integer(value, min, max, label) {
  const v = finite(value, min, max, label);
  if (!Number.isInteger(v)) throw new RangeError(`${label} must be an integer`);
  return v;
}

function assertBool(value, label) {
  if (typeof value !== 'boolean') throw new TypeError(`${label} must be a boolean`);
  return value;
}

function validateRadiusTriple(triple, label) {
  if (!Array.isArray(triple) || triple.length !== 3) {
    throw new RangeError(`${label} must contain [min, median, max] radii in um`);
  }
  const vals = triple.map((v, i) => finite(v, 0.1, 1e4, `${label}[${i}]`));
  if (!(vals[0] <= vals[1] && vals[1] <= vals[2])) {
    throw new RangeError(`${label} must be nondecreasing [min <= median <= max]`);
  }
  return vals;
}

function validateKirchhoff(k, shearCeiling, targetFlowUlPerMin, label, { requirePercolation = true } = {}) {
  assertPlainRecord(k, label);
  assertBool(k.graphPercolates, `${label}.graphPercolates`);
  integer(k.nodeCount, 2, 100000, `${label}.nodeCount`);
  integer(k.edgeCount, 1, 200000, `${label}.edgeCount`);
  if (requirePercolation && !k.graphPercolates) {
    throw new RangeError(`${label}: external network must percolate from inlet to outlet`);
  }
  if (!k.graphPercolates) {
    assertAllowedKeys(k, ['graphPercolates', 'nodeCount', 'edgeCount'], label);
    return;
  }
  assertAllowedKeys(
    k,
    [
      'graphPercolates', 'nodeCount', 'edgeCount', 'maxWallShearDynCm2',
      'medianWallShearDynCm2', 'shearWithin10DynCap', 'pressureDropPa',
      'hydraulicPowerUw', 'kirchhoffMaxResidual',
    ],
    label,
  );
  const maxShear = finite(k.maxWallShearDynCm2, 0, 1e6, `${label}.maxWallShearDynCm2`);
  const medShear = finite(k.medianWallShearDynCm2, 0, maxShear + 1e-6, `${label}.medianWallShearDynCm2`);
  const within = assertBool(k.shearWithin10DynCap, `${label}.shearWithin10DynCap`);
  const expectedWithin = maxShear <= shearCeiling + 0.05;
  if (within !== expectedWithin) {
    throw new RangeError(
      `${label}.shearWithin10DynCap (${within}) contradicts maxWallShearDynCm2 (${maxShear}) vs cap ${shearCeiling}`,
    );
  }
  const dpPa = finite(k.pressureDropPa, 0, 1e9, `${label}.pressureDropPa`);
  const powerUw = finite(k.hydraulicPowerUw, 0, 1e9, `${label}.hydraulicPowerUw`);
  const expectedPowerUw = dpPa * (targetFlowUlPerMin * 1e-9 / 60) * 1e6;
  if (Math.abs(powerUw - expectedPowerUw) > Math.max(0.005, 0.01 * expectedPowerUw)) {
    throw new RangeError(
      `${label}.hydraulicPowerUw (${powerUw}) inconsistent with pressureDropPa * Q (${expectedPowerUw.toFixed(4)} uW)`,
    );
  }
  finite(k.kirchhoffMaxResidual, 0, 1e-3, `${label}.kirchhoffMaxResidual`);
}

function validateAdvectiveScore(score, expectedGrid, expectedFlow, requireSlices, label) {
  assertPlainRecord(score, label);
  const allowed = [
    'pdeGrid', 'qUlPerMin', 'rasterizedLumenFraction', 'stokesRelDiv',
    'bathedHypoxicFractionBelow010', 'bathedMeanConcentration', 'bathedFluxBalanceRelError',
    'sealedHypoxicFractionBelow010', 'sealedMeanConcentration', 'sealedFluxBalanceRelError',
    'solveSec', 'bathedSliceB64', 'sealedSliceB64', 'channelMaskBits17',
  ];
  assertAllowedKeys(score, allowed, label);
  if (score.pdeGrid !== expectedGrid) throw new RangeError(`${label}.pdeGrid must be ${expectedGrid}`);
  if (Math.abs(finite(score.qUlPerMin, 1e-6, 1e6, `${label}.qUlPerMin`) - expectedFlow) > 1e-6) {
    throw new RangeError(`${label}.qUlPerMin must match fairComparisonSpec.targetFlowUlPerMin (${expectedFlow})`);
  }
  finite(score.rasterizedLumenFraction, 1e-4, 0.95, `${label}.rasterizedLumenFraction`);
  finite(score.stokesRelDiv, 0, 1e-2, `${label}.stokesRelDiv`);
  finite(score.bathedHypoxicFractionBelow010, 0, 1, `${label}.bathedHypoxicFractionBelow010`);
  finite(score.bathedMeanConcentration, 0, 1.02, `${label}.bathedMeanConcentration`);
  finite(score.bathedFluxBalanceRelError, 0, 1e-3, `${label}.bathedFluxBalanceRelError`);
  finite(score.sealedHypoxicFractionBelow010, 0, 1, `${label}.sealedHypoxicFractionBelow010`);
  finite(score.sealedMeanConcentration, 0, 1.02, `${label}.sealedMeanConcentration`);
  finite(score.sealedFluxBalanceRelError, 0, 1e-3, `${label}.sealedFluxBalanceRelError`);
  finite(score.solveSec, 0, 1e6, `${label}.solveSec`);

  if (requireSlices || score.bathedSliceB64 !== undefined) {
    decodeBase64Slice17(score.bathedSliceB64);
  }
  if (requireSlices || score.sealedSliceB64 !== undefined) {
    decodeBase64Slice17(score.sealedSliceB64);
  }
  if (requireSlices || score.channelMaskBits17 !== undefined) {
    if (typeof score.channelMaskBits17 !== 'string' || !/^[01]{289}$/.test(score.channelMaskBits17)) {
      throw new RangeError(`${label}.channelMaskBits17 must be a 289-bit binary string`);
    }
  }
}

export function validateExternalVascularBenchmark(raw) {
  assertPlainRecord(raw, 'externalVascularBenchmark');
  assertAllowedKeys(
    raw,
    [
      'schema', 'synthetic_in_silico_gpu_study', 'not_wet_lab_validated',
      'not_independently_scientifically_reviewed', 'generatedAt', 'tool',
      'compute', 'fairComparisonSpec', 'notices', 'cases',
    ],
    'externalVascularBenchmark',
  );
  if (raw.schema !== EXTERNAL_VASCULAR_SCHEMA) {
    throw new RangeError(`Unsupported external vascular benchmark schema: ${String(raw.schema)}`);
  }
  if (raw.synthetic_in_silico_gpu_study !== true) {
    throw new RangeError('externalVascularBenchmark: synthetic_in_silico_gpu_study must be true');
  }
  if (raw.not_wet_lab_validated !== true) {
    throw new RangeError('externalVascularBenchmark: not_wet_lab_validated must be true');
  }
  if (raw.not_independently_scientifically_reviewed !== true) {
    throw new RangeError('externalVascularBenchmark: not_independently_scientifically_reviewed must be true');
  }
  text(raw.generatedAt, 64, 'generatedAt');
  if (!Array.isArray(raw.notices) || raw.notices.length < 1 || raw.notices.some(n => typeof n !== 'string' || !n.trim())) {
    throw new RangeError('externalVascularBenchmark: non-empty notices required');
  }

  // Tool provenance
  assertPlainRecord(raw.tool, 'tool');
  assertAllowedKeys(raw.tool, ['name', 'version', 'repositoryUrl', 'citation', 'doi', 'pmcid'], 'tool');
  text(raw.tool.name, 128, 'tool.name');
  text(raw.tool.version, 64, 'tool.version');
  const repoUrl = text(raw.tool.repositoryUrl, 256, 'tool.repositoryUrl');
  if (!/^https:\/\/[^ ]+$/.test(repoUrl)) throw new TypeError('tool.repositoryUrl must be https');
  text(raw.tool.citation, 1000, 'tool.citation');
  if (typeof raw.tool.doi !== 'string' || !/^10\.\d{4,9}\/\S+$/.test(raw.tool.doi)) {
    throw new RangeError('tool.doi malformed');
  }
  text(raw.tool.pmcid, 32, 'tool.pmcid');

  // Compute environment (cudaVersion may be null on CPU runs, otherwise non-empty string)
  assertPlainRecord(raw.compute, 'compute');
  assertAllowedKeys(raw.compute, ['device', 'gpuName', 'cudaVersion', 'torchVersion', 'svvVersion'], 'compute');
  text(raw.compute.device, 32, 'compute.device');
  text(raw.compute.gpuName, 128, 'compute.gpuName');
  if (raw.compute.cudaVersion !== null) {
    text(raw.compute.cudaVersion, 32, 'compute.cudaVersion');
  }
  text(raw.compute.torchVersion, 64, 'compute.torchVersion');
  text(raw.compute.svvVersion, 64, 'compute.svvVersion');

  // Fair comparison contract
  assertPlainRecord(raw.fairComparisonSpec, 'fairComparisonSpec');
  assertAllowedKeys(
    raw.fairComparisonSpec,
    [
      'constructWidthMm', 'targetVolumeMm3', 'lumenVolumePercent', 'targetFlowUlPerMin',
      'shearCeilingDynCm2', 'mediumViscosityMPaS', 'tissueProfileId', 'comparatorArtifact',
    ],
    'fairComparisonSpec',
  );
  const widthMm = finite(raw.fairComparisonSpec.constructWidthMm, 0.5, 50, 'fairComparisonSpec.constructWidthMm');
  const targetVolMm3 = finite(raw.fairComparisonSpec.targetVolumeMm3, 0.01, widthMm ** 3, 'fairComparisonSpec.targetVolumeMm3');
  const expectedLumenPct = (100 * targetVolMm3) / (widthMm ** 3);
  const declaredLumenPct = finite(raw.fairComparisonSpec.lumenVolumePercent, 0.01, 100, 'fairComparisonSpec.lumenVolumePercent');
  if (Math.abs(declaredLumenPct - expectedLumenPct) > 0.05) {
    throw new RangeError(`fairComparisonSpec.lumenVolumePercent (${declaredLumenPct}) inconsistent with targetVolumeMm3/width^3 (${expectedLumenPct.toFixed(2)})`);
  }
  const targetFlow = finite(raw.fairComparisonSpec.targetFlowUlPerMin, 0.1, 1e5, 'fairComparisonSpec.targetFlowUlPerMin');
  const shearCap = finite(raw.fairComparisonSpec.shearCeilingDynCm2, 0.1, 1e4, 'fairComparisonSpec.shearCeilingDynCm2');
  finite(raw.fairComparisonSpec.mediumViscosityMPaS, 0.1, 100, 'fairComparisonSpec.mediumViscosityMPaS');
  text(raw.fairComparisonSpec.tissueProfileId, 64, 'fairComparisonSpec.tissueProfileId');
  text(raw.fairComparisonSpec.comparatorArtifact, 128, 'fairComparisonSpec.comparatorArtifact');

  if (!Array.isArray(raw.cases) || raw.cases.length < 1 || raw.cases.length > 16) {
    throw new RangeError('externalVascularBenchmark.cases must contain 1 to 16 cases');
  }
  const seenIds = new Set();
  const halfBoxBound = widthMm * 0.5 + 0.5;

  for (let i = 0; i < raw.cases.length; i++) {
    const c = raw.cases[i];
    const pfx = `cases[${i}]`;
    assertPlainRecord(c, pfx);
    assertAllowedKeys(
      c,
      [
        'id', 'label', 'terminalsPerTree', 'seed', 'generateSec', 'segmentCounts',
        'rawGeometry', 'equalVolumeScaledGeometry', 'advectivePdeScore64',
        'advectivePdeScore128', 'gridUncertaintyPp', 'previewSegmentsMm',
      ],
      pfx,
    );
    const id = text(c.id, 64, `${pfx}.id`);
    if (seenIds.has(id)) throw new RangeError(`Duplicate external benchmark case id: ${id}`);
    seenIds.add(id);
    text(c.label, 200, `${pfx}.label`);
    integer(c.terminalsPerTree, 1, 10000, `${pfx}.terminalsPerTree`);
    integer(c.seed, 0, 2 ** 31 - 1, `${pfx}.seed`);
    finite(c.generateSec, 0, 1e6, `${pfx}.generateSec`);

    // Segment counts (Python filters degenerate <1e-6 mm rows and adds up to 2 boundary stubs)
    assertPlainRecord(c.segmentCounts, `${pfx}.segmentCounts`);
    assertAllowedKeys(c.segmentCounts, ['arterialSegments', 'venousSegments', 'anastomosisSegments', 'totalSegments'], `${pfx}.segmentCounts`);
    const art = integer(c.segmentCounts.arterialSegments, 1, 100000, `${pfx}.arterialSegments`);
    const ven = integer(c.segmentCounts.venousSegments, 1, 100000, `${pfx}.venousSegments`);
    const anast = integer(c.segmentCounts.anastomosisSegments, 0, 100000, `${pfx}.anastomosisSegments`);
    const total = integer(c.segmentCounts.totalSegments, 1, 200000, `${pfx}.totalSegments`);
    if (total > art + ven + anast + 2) {
      throw new RangeError(`${pfx}.segmentCounts.totalSegments (${total}) exceeds arterial+venous+anastomosis + 2 boundary stubs`);
    }

    // Raw geometry
    const boxVolMm3 = widthMm ** 3;
    assertPlainRecord(c.rawGeometry, `${pfx}.rawGeometry`);
    assertAllowedKeys(c.rawGeometry, ['totalVolumeMm3', 'lumenVolumePercent', 'radiusMinMedianMaxUm', 'kirchhoffAt250UlMin'], `${pfx}.rawGeometry`);
    const rawVol = finite(c.rawGeometry.totalVolumeMm3, 1e-6, boxVolMm3, `${pfx}.rawGeometry.totalVolumeMm3`);
    const rawPct = finite(c.rawGeometry.lumenVolumePercent, 1e-4, 100, `${pfx}.rawGeometry.lumenVolumePercent`);
    const expectedRawPct = (100 * rawVol) / boxVolMm3;
    if (Math.abs(rawPct - expectedRawPct) > 0.05) {
      throw new RangeError(`${pfx}.rawGeometry.lumenVolumePercent (${rawPct}) inconsistent with totalVolumeMm3 (${expectedRawPct.toFixed(3)}%)`);
    }
    const rawRadii = validateRadiusTriple(c.rawGeometry.radiusMinMedianMaxUm, `${pfx}.rawGeometry.radiusMinMedianMaxUm`);
    validateKirchhoff(c.rawGeometry.kirchhoffAt250UlMin, shearCap, targetFlow, `${pfx}.rawGeometry.kirchhoffAt250UlMin`, { requirePercolation: false });

    // Equal-volume scaled geometry (must match fairComparisonSpec volume and consistent scaling)
    assertPlainRecord(c.equalVolumeScaledGeometry, `${pfx}.equalVolumeScaledGeometry`);
    assertAllowedKeys(
      c.equalVolumeScaledGeometry,
      ['radiusScaleFactor', 'totalVolumeMm3', 'lumenVolumePercent', 'radiusMinMedianMaxUm', 'kirchhoffAt250UlMin'],
      `${pfx}.equalVolumeScaledGeometry`,
    );
    const scaleFactor = finite(c.equalVolumeScaledGeometry.radiusScaleFactor, 1e-3, 1e3, `${pfx}.equalVolumeScaledGeometry.radiusScaleFactor`);
    const scaledVol = finite(c.equalVolumeScaledGeometry.totalVolumeMm3, 0.01, boxVolMm3, `${pfx}.equalVolumeScaledGeometry.totalVolumeMm3`);
    if (Math.abs(scaledVol - targetVolMm3) > 0.05) {
      throw new RangeError(`${pfx}.equalVolumeScaledGeometry.totalVolumeMm3 (${scaledVol}) must match targetVolumeMm3 (${targetVolMm3})`);
    }
    const expectedScale = Math.sqrt(scaledVol / rawVol);
    if (Math.abs(scaleFactor - expectedScale) > Math.max(0.005, 0.02 * expectedScale)) {
      throw new RangeError(`${pfx}.equalVolumeScaledGeometry.radiusScaleFactor (${scaleFactor}) inconsistent with sqrt(scaledVol/rawVol) (${expectedScale.toFixed(4)})`);
    }
    const scaledPct = finite(c.equalVolumeScaledGeometry.lumenVolumePercent, 0.01, 100, `${pfx}.equalVolumeScaledGeometry.lumenVolumePercent`);
    const expectedScaledPct = (100 * scaledVol) / boxVolMm3;
    if (Math.abs(scaledPct - expectedScaledPct) > 0.05) {
      throw new RangeError(`${pfx}.equalVolumeScaledGeometry.lumenVolumePercent (${scaledPct}) inconsistent with totalVolumeMm3 (${expectedScaledPct.toFixed(2)}%)`);
    }
    const scaledRadii = validateRadiusTriple(c.equalVolumeScaledGeometry.radiusMinMedianMaxUm, `${pfx}.equalVolumeScaledGeometry.radiusMinMedianMaxUm`);
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const expR = rawRadii[rIdx] * scaleFactor;
      if (Math.abs(scaledRadii[rIdx] - expR) > Math.max(0.35, 0.01 * expR)) {
        throw new RangeError(`${pfx}.equalVolumeScaledGeometry.radiusMinMedianMaxUm[${rIdx}] (${scaledRadii[rIdx]}) inconsistent with raw * radiusScaleFactor (${expR.toFixed(1)})`);
      }
    }
    validateKirchhoff(c.equalVolumeScaledGeometry.kirchhoffAt250UlMin, shearCap, targetFlow, `${pfx}.equalVolumeScaledGeometry.kirchhoffAt250UlMin`, { requirePercolation: true });

    // 64^3 PDE score (mandatory with 17x17 slices & mask)
    validateAdvectiveScore(c.advectivePdeScore64, 64, targetFlow, true, `${pfx}.advectivePdeScore64`);

    // 128^3 PDE score (optional/nullable, strictly validated when present)
    if (c.advectivePdeScore128 !== null) {
      validateAdvectiveScore(c.advectivePdeScore128, 128, targetFlow, false, `${pfx}.advectivePdeScore128`);
      assertPlainRecord(c.gridUncertaintyPp, `${pfx}.gridUncertaintyPp`);
      assertAllowedKeys(c.gridUncertaintyPp, ['bathed', 'sealed', 'coarseGrid', 'fineGrid'], `${pfx}.gridUncertaintyPp`);
      if (c.gridUncertaintyPp.coarseGrid !== 64 || c.gridUncertaintyPp.fineGrid !== 128) {
        throw new RangeError(`${pfx}.gridUncertaintyPp must compare 64 vs 128`);
      }
      const expBathed = Math.abs(c.advectivePdeScore64.bathedHypoxicFractionBelow010 - c.advectivePdeScore128.bathedHypoxicFractionBelow010) * 100;
      const expSealed = Math.abs(c.advectivePdeScore64.sealedHypoxicFractionBelow010 - c.advectivePdeScore128.sealedHypoxicFractionBelow010) * 100;
      const gotBathed = finite(c.gridUncertaintyPp.bathed, 0, 100, `${pfx}.gridUncertaintyPp.bathed`);
      const gotSealed = finite(c.gridUncertaintyPp.sealed, 0, 100, `${pfx}.gridUncertaintyPp.sealed`);
      if (Math.abs(gotBathed - expBathed) > 0.02 || Math.abs(gotSealed - expSealed) > 0.02) {
        throw new RangeError(`${pfx}.gridUncertaintyPp inconsistent with 64^3 vs 128^3 hypoxic fractions`);
      }
    } else if (c.gridUncertaintyPp !== null) {
      throw new RangeError(`${pfx}.gridUncertaintyPp must be null when advectivePdeScore128 is null`);
    }

    // Preview segments for SVG projection
    if (!Array.isArray(c.previewSegmentsMm) || c.previewSegmentsMm.length < 1 || c.previewSegmentsMm.length > 5000) {
      throw new RangeError(`${pfx}.previewSegmentsMm must contain 1 to 5000 segments`);
    }
    for (let s = 0; s < c.previewSegmentsMm.length; s++) {
      const seg = c.previewSegmentsMm[s];
      if (!Array.isArray(seg) || seg.length !== 8) {
        throw new RangeError(`${pfx}.previewSegmentsMm[${s}] must have 8 numbers [x0,y0,z0,x1,y1,z1,rMm,kind]`);
      }
      for (let k = 0; k < 6; k++) finite(seg[k], -halfBoxBound, halfBoxBound, `${pfx}.previewSegmentsMm[${s}][${k}]`);
      finite(seg[6], 1e-4, widthMm, `${pfx}.previewSegmentsMm[${s}].rMm`);
      if (![0, 1, 2].includes(seg[7])) throw new RangeError(`${pfx}.previewSegmentsMm[${s}].kind must be 0, 1, or 2`);
    }
  }

  return raw;
}

/** Parse and validate an external svVascularize JSON string within the 48 KiB artifact budget. */
export function parseExternalVascularBenchmark(jsonText) {
  return validateExternalVascularBenchmark(parseBoundedJson(jsonText, EXTERNAL_VASCULAR_MAX_BYTES));
}

/** Load and fail-closed validate the dedicated SimVascular/svVascularize fixture via same-origin GET. */
export async function loadExternalVascularBenchmark({ fetcher = globalThis.fetch, signal } = {}) {
  if (typeof fetcher !== 'function') throw new TypeError('loadExternalVascularBenchmark requires a fetch function');
  const url = gpuStudyAssetUrl('assets/gpu-studies/svvascularize-benchmark.json');
  const response = signal !== undefined ? await fetcher(url, { signal }) : await fetcher(url);
  if (!response?.ok) {
    throw new Error(`Unable to load svvascularize-benchmark.json (HTTP ${response?.status ?? 'error'})`);
  }
  if (typeof response.text === 'function') {
    return parseExternalVascularBenchmark(await response.text());
  }
  const raw = await response.json();
  const encodedBytes = new TextEncoder().encode(JSON.stringify(raw)).byteLength;
  if (encodedBytes > EXTERNAL_VASCULAR_MAX_BYTES) {
    throw new RangeError(`svvascularize-benchmark.json exceeds ${EXTERNAL_VASCULAR_MAX_BYTES}-byte budget`);
  }
  return validateExternalVascularBenchmark(raw);
}

/** Build fair equal-volume (3.20 mm^3), equal-flow (250 uL/min) side-by-side comparison rows
 * across Track 3.2 in-repo vascular topologies and external SimVascular/svVascularize cases. */
export function buildExternalComparisonRows(extBenchmark, v028Topologies) {
  validateExternalVascularBenchmark(extBenchmark);
  if (!v028Topologies || !Array.isArray(v028Topologies.presets)) {
    throw new TypeError('v028Topologies must provide a presets array');
  }
  const spec = extBenchmark.fairComparisonSpec;
  const rows = [];

  for (const presetId of EXTERNAL_COMPARATOR_TRACK32_IDS) {
    const preset = v028Topologies.presets.find(p => p.id === presetId);
    if (!preset) continue;
    const fm = preset.finalMetrics ?? {};
    const pde = preset.advectivePdeScore ?? {};
    rows.push({
      id: preset.id,
      label: preset.label,
      origin: 'in-repo-track-3.2',
      nodeCount: preset.nodeCount,
      edgeCount: preset.edgeCount,
      lumenVolumeMm3: fm.totalVolumeMm3 ?? spec.targetVolumeMm3,
      rawLumenVolumeMm3: null,
      radiusScaleFactor: 1.0,
      flowUlPerMin: pde.qUlPerMin ?? spec.targetFlowUlPerMin,
      maxWallShearDynCm2: fm.maxWallShearDynCm2 ?? null,
      shearWithin10DynCap: Boolean(fm.shearWithinCeiling),
      pressureDropPa: fm.pressureDropPa ?? null,
      hydraulicPowerUw: fm.hydraulicPowerUw ?? null,
      bathedHypoxicPct64: Number.isFinite(pde.bathedHypoxicFractionBelow010) ? pde.bathedHypoxicFractionBelow010 * 100 : null,
      sealedHypoxicPct64: Number.isFinite(pde.sealedHypoxicFractionBelow010) ? pde.sealedHypoxicFractionBelow010 * 100 : null,
      bathedMeanO2_64: pde.bathedMeanConcentration ?? null,
      sealedMeanO2_64: pde.sealedMeanConcentration ?? null,
      bathedHypoxicPct128: null,
      sealedHypoxicPct128: null,
      gridUncertaintyBathedPp: null,
      gridUncertaintySealedPp: null,
      exceedsFlowNetworkCap: preset.nodeCount > 64 || preset.edgeCount > 128,
    });
  }

  for (const c of extBenchmark.cases) {
    const eq = c.equalVolumeScaledGeometry;
    const k = eq.kirchhoffAt250UlMin;
    const s64 = c.advectivePdeScore64;
    const s128 = c.advectivePdeScore128;
    rows.push({
      id: c.id,
      label: c.label,
      origin: 'external-svvascularize',
      nodeCount: k.nodeCount,
      edgeCount: k.edgeCount,
      lumenVolumeMm3: eq.totalVolumeMm3,
      rawLumenVolumeMm3: c.rawGeometry.totalVolumeMm3,
      radiusScaleFactor: eq.radiusScaleFactor,
      flowUlPerMin: s64.qUlPerMin,
      maxWallShearDynCm2: k.maxWallShearDynCm2,
      shearWithin10DynCap: k.shearWithin10DynCap,
      pressureDropPa: k.pressureDropPa,
      hydraulicPowerUw: k.hydraulicPowerUw,
      bathedHypoxicPct64: s64.bathedHypoxicFractionBelow010 * 100,
      sealedHypoxicPct64: s64.sealedHypoxicFractionBelow010 * 100,
      bathedMeanO2_64: s64.bathedMeanConcentration,
      sealedMeanO2_64: s64.sealedMeanConcentration,
      bathedHypoxicPct128: s128 ? s128.bathedHypoxicFractionBelow010 * 100 : null,
      sealedHypoxicPct128: s128 ? s128.sealedHypoxicFractionBelow010 * 100 : null,
      gridUncertaintyBathedPp: c.gridUncertaintyPp?.bathed ?? null,
      gridUncertaintySealedPp: c.gridUncertaintyPp?.sealed ?? null,
      exceedsFlowNetworkCap: k.nodeCount > 64 || k.edgeCount > 128,
    });
  }

  return {
    schema: EXTERNAL_VASCULAR_SCHEMA,
    fairComparisonSpec: structuredClone(spec),
    tool: structuredClone(extBenchmark.tool),
    rows,
    notices: [...extBenchmark.notices],
  };
}
