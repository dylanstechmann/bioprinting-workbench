import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  EXTERNAL_VASCULAR_SCHEMA,
  EXTERNAL_VASCULAR_MAX_BYTES,
  EXTERNAL_COMPARATOR_TRACK32_IDS,
  validateExternalVascularBenchmark,
  parseExternalVascularBenchmark,
  loadExternalVascularBenchmark,
  buildExternalComparisonRows,
} from '../src/external-vascular-benchmark.js';

function makeValidSlice17B64(fillByte = 128) {
  const bytes = new Uint8Array(289).fill(fillByte);
  return Buffer.from(bytes).toString('base64');
}

function makeValidBenchmarkFixture() {
  const slice = makeValidSlice17B64(140);
  const maskBits = '0'.repeat(140) + '1'.repeat(9) + '0'.repeat(140);
  return {
    schema: EXTERNAL_VASCULAR_SCHEMA,
    synthetic_in_silico_gpu_study: true,
    not_wet_lab_validated: true,
    not_independently_scientifically_reviewed: true,
    generatedAt: '2026-12-30T00:00:00Z',
    tool: {
      name: 'SimVascular/svVascularize (svv)',
      version: '0.1.0',
      repositoryUrl: 'https://github.com/SimVascular/svVascularize',
      citation: 'Sexton ZA et al., Science 2025;388(6752):1198-1204.',
      doi: '10.1126/science.adj6152',
      pmcid: 'PMC12490288',
    },
    compute: {
      device: 'cuda',
      gpuName: 'Tesla T4',
      cudaVersion: '13.0',
      torchVersion: '2.14.1+cu130',
      svvVersion: '0.1.0',
    },
    fairComparisonSpec: {
      constructWidthMm: 4.0,
      targetVolumeMm3: 3.2,
      lumenVolumePercent: 5.0,
      targetFlowUlPerMin: 250.0,
      shearCeilingDynCm2: 10.0,
      mediumViscosityMPaS: 0.78,
      tissueProfileId: 'bmsc-agarose-40m',
      comparatorArtifact: 'assets/gpu-studies/vascular-topologies.json',
    },
    notices: [
      'Synthetic in-silico external tool benchmark only; not wet-lab or clinical validation.',
    ],
    cases: [
      {
        id: 'svv-forest-8-terminals',
        label: 'svVascularize connected arterial-venous forest (8 terminal pairs, equal-volume scaled)',
        terminalsPerTree: 8,
        seed: 20261230,
        generateSec: 12.4,
        segmentCounts: {
          arterialSegments: 15,
          venousSegments: 15,
          anastomosisSegments: 24,
          totalSegments: 56,
        },
        rawGeometry: {
          totalVolumeMm3: 1.45,
          lumenVolumePercent: 2.266,
          radiusMinMedianMaxUm: [42.0, 95.0, 210.0],
          kirchhoffAt250UlMin: {
            graphPercolates: true,
            nodeCount: 55,
            edgeCount: 56,
            maxWallShearDynCm2: 18.4,
            medianWallShearDynCm2: 5.1,
            shearWithin10DynCap: false,
            pressureDropPa: 142.3,
            hydraulicPowerUw: 0.5929,
            kirchhoffMaxResidual: 1.2e-14,
          },
        },
        equalVolumeScaledGeometry: {
          radiusScaleFactor: 1.4856,
          totalVolumeMm3: 3.2,
          lumenVolumePercent: 5.0,
          radiusMinMedianMaxUm: [62.4, 141.1, 312.0],
          kirchhoffAt250UlMin: {
            graphPercolates: true,
            nodeCount: 55,
            edgeCount: 56,
            maxWallShearDynCm2: 5.61,
            medianWallShearDynCm2: 1.55,
            shearWithin10DynCap: true,
            pressureDropPa: 29.18,
            hydraulicPowerUw: 0.1216,
            kirchhoffMaxResidual: 1.1e-14,
          },
        },
        advectivePdeScore64: {
          pdeGrid: 64,
          qUlPerMin: 250.0,
          rasterizedLumenFraction: 0.0485,
          stokesRelDiv: 8.5e-6,
          bathedHypoxicFractionBelow010: 0.014,
          bathedMeanConcentration: 0.62,
          bathedFluxBalanceRelError: 2.4e-10,
          sealedHypoxicFractionBelow010: 0.562,
          sealedMeanConcentration: 0.175,
          sealedFluxBalanceRelError: 3.1e-10,
          solveSec: 18.2,
          bathedSliceB64: slice,
          sealedSliceB64: slice,
          channelMaskBits17: maskBits,
        },
        advectivePdeScore128: {
          pdeGrid: 128,
          qUlPerMin: 250.0,
          rasterizedLumenFraction: 0.0491,
          stokesRelDiv: 6.2e-6,
          bathedHypoxicFractionBelow010: 0.012,
          bathedMeanConcentration: 0.626,
          bathedFluxBalanceRelError: 4.1e-10,
          sealedHypoxicFractionBelow010: 0.551,
          sealedMeanConcentration: 0.181,
          sealedFluxBalanceRelError: 5.0e-10,
          solveSec: 91.5,
        },
        gridUncertaintyPp: {
          bathed: 0.2,
          sealed: 1.1,
          coarseGrid: 64,
          fineGrid: 128,
        },
        previewSegmentsMm: [
          [-2.0, 0.06, 0.0, -1.2, 0.06, 0.0, 0.312, 0],
          [-1.2, 0.06, 0.0, 0.0, 0.2, 0.1, 0.141, 2],
          [0.0, 0.2, 0.1, 2.0, -0.06, 0.0, 0.295, 1],
        ],
      },
    ],
  };
}

test('validateExternalVascularBenchmark accepts a valid schema-compliant fixture and buildExternalComparisonRows merges Track 3.2', () => {
  const fixture = makeValidBenchmarkFixture();
  assert.equal(validateExternalVascularBenchmark(fixture), fixture);
  assert.equal(EXTERNAL_VASCULAR_MAX_BYTES, 49152);

  const v028Topos = JSON.parse(
    readFileSync(new URL('../assets/gpu-studies/vascular-topologies.json', import.meta.url), 'utf8'),
  );
  const cmp = buildExternalComparisonRows(fixture, v028Topos);
  assert.equal(cmp.schema, EXTERNAL_VASCULAR_SCHEMA);
  assert.equal(cmp.rows.length, EXTERNAL_COMPARATOR_TRACK32_IDS.length + fixture.cases.length);

  const inRepoIds = cmp.rows.filter(r => r.origin === 'in-repo-track-3.2').map(r => r.id);
  assert.deepEqual(inRepoIds, [...EXTERNAL_COMPARATOR_TRACK32_IDS]);

  const extRow = cmp.rows.find(r => r.origin === 'external-svvascularize');
  assert.equal(extRow.id, 'svv-forest-8-terminals');
  assert.equal(extRow.lumenVolumeMm3, 3.2);
  assert.equal(extRow.flowUlPerMin, 250.0);
  assert.equal(extRow.shearWithin10DynCap, true);
  assert.ok(Math.abs(extRow.bathedHypoxicPct64 - 1.4) < 1e-9);
  assert.ok(Math.abs(extRow.sealedHypoxicPct128 - 55.1) < 1e-9);
  assert.equal(extRow.gridUncertaintySealedPp, 1.1);
});

test('validateExternalVascularBenchmark fails closed on missing honesty flags, bad flux balance, tampered shear, bad slices, or grid uncertainty mismatch', () => {
  const base = makeValidBenchmarkFixture();

  // Missing honesty flag
  const noHonesty = structuredClone(base);
  noHonesty.not_wet_lab_validated = false;
  assert.throws(() => validateExternalVascularBenchmark(noHonesty), RangeError);

  // Bad 64^3 flux balance > 1e-3
  const badFlux64 = structuredClone(base);
  badFlux64.cases[0].advectivePdeScore64.bathedFluxBalanceRelError = 2e-3;
  assert.throws(() => validateExternalVascularBenchmark(badFlux64), RangeError);

  // Bad 128^3 flux balance > 1e-3
  const badFlux128 = structuredClone(base);
  badFlux128.cases[0].advectivePdeScore128.sealedFluxBalanceRelError = 5e-3;
  assert.throws(() => validateExternalVascularBenchmark(badFlux128), RangeError);

  // Tampered shearWithin10DynCap (claiming true when maxWallShearDynCm2 = 18.4 > 10.05)
  const tamperedShear = structuredClone(base);
  tamperedShear.cases[0].rawGeometry.kirchhoffAt250UlMin.shearWithin10DynCap = true;
  assert.throws(() => validateExternalVascularBenchmark(tamperedShear), RangeError);

  // Bad equal-volume projection (does not match targetVolumeMm3 = 3.20)
  const badVol = structuredClone(base);
  badVol.cases[0].equalVolumeScaledGeometry.totalVolumeMm3 = 4.5;
  assert.throws(() => validateExternalVascularBenchmark(badVol), RangeError);

  // Corrupted 289-byte base64 slice
  const badSlice = structuredClone(base);
  badSlice.cases[0].advectivePdeScore64.bathedSliceB64 = 'AAAA';
  assert.throws(() => validateExternalVascularBenchmark(badSlice), RangeError);

  // Corrupted 289-bit mask
  const badMask = structuredClone(base);
  badMask.cases[0].advectivePdeScore64.channelMaskBits17 = '0101';
  assert.throws(() => validateExternalVascularBenchmark(badMask), RangeError);

  // Tampered gridUncertaintyPp
  const badUnc = structuredClone(base);
  badUnc.cases[0].gridUncertaintyPp.sealed = 0.01;
  assert.throws(() => validateExternalVascularBenchmark(badUnc), RangeError);

  // Unrecognized extra key fails closed
  const extraKey = structuredClone(base);
  extraKey.secret = 'unexpected';
  assert.throws(() => validateExternalVascularBenchmark(extraKey), TypeError);

  // CPU fallback with cudaVersion: null is accepted; object/number/empty cudaVersion fails closed
  const cpuRun = structuredClone(base);
  cpuRun.compute.device = 'cpu';
  cpuRun.compute.gpuName = 'cpu';
  cpuRun.compute.cudaVersion = null;
  assert.equal(validateExternalVascularBenchmark(cpuRun), cpuRun);

  const badCudaObj = structuredClone(base);
  badCudaObj.compute.cudaVersion = { bad: true };
  assert.throws(() => validateExternalVascularBenchmark(badCudaObj), TypeError);

  const badCudaEmpty = structuredClone(base);
  badCudaEmpty.compute.cudaVersion = '';
  assert.throws(() => validateExternalVascularBenchmark(badCudaEmpty), TypeError);

  // Non-percolating raw Kirchhoff rejects unexpected extra keys
  const badRawExtra = structuredClone(base);
  badRawExtra.cases[0].rawGeometry.kirchhoffAt250UlMin = { graphPercolates: false, nodeCount: 10, edgeCount: 10, rogue: 1 };
  assert.throws(() => validateExternalVascularBenchmark(badRawExtra), TypeError);

  // Forged raw/scaled lumenVolumePercent, radiusScaleFactor, scaled radii, or hydraulicPowerUw fail closed
  const forgedRawPct = structuredClone(base);
  forgedRawPct.cases[0].rawGeometry.lumenVolumePercent = 25.0;
  assert.throws(() => validateExternalVascularBenchmark(forgedRawPct), RangeError);

  const forgedScale = structuredClone(base);
  forgedScale.cases[0].equalVolumeScaledGeometry.radiusScaleFactor = 3.5;
  assert.throws(() => validateExternalVascularBenchmark(forgedScale), RangeError);

  const forgedScaledRadii = structuredClone(base);
  forgedScaledRadii.cases[0].equalVolumeScaledGeometry.radiusMinMedianMaxUm = [90.0, 141.1, 312.0];
  assert.throws(() => validateExternalVascularBenchmark(forgedScaledRadii), RangeError);

  const forgedPower = structuredClone(base);
  forgedPower.cases[0].equalVolumeScaledGeometry.kirchhoffAt250UlMin.hydraulicPowerUw = 5.0;
  assert.throws(() => validateExternalVascularBenchmark(forgedPower), RangeError);

  // Filtered degenerate segment row in svv output (totalSegments < art + ven + anast) is accepted cleanly
  const filteredDegenerate = structuredClone(base);
  filteredDegenerate.cases[0].segmentCounts.totalSegments = 52;
  assert.equal(validateExternalVascularBenchmark(filteredDegenerate), filteredDegenerate);

  // parseExternalVascularBenchmark enforces EXTERNAL_VASCULAR_MAX_BYTES
  const parsed = parseExternalVascularBenchmark(JSON.stringify(base));
  assert.equal(parsed.schema, EXTERNAL_VASCULAR_SCHEMA);
  assert.throws(() => parseExternalVascularBenchmark(' '.repeat(EXTERNAL_VASCULAR_MAX_BYTES + 10)), RangeError);
});

test('shipped live Colab svvascularize-benchmark.json passes SHA-256, parseExternalVascularBenchmark, and 6-row Track 3.2 comparison', () => {
  const rawBuf = readFileSync(new URL('../assets/gpu-studies/svvascularize-benchmark.json', import.meta.url));
  assert.equal(rawBuf.length, 32954);
  assert.ok(rawBuf.length <= EXTERNAL_VASCULAR_MAX_BYTES);
  const sha = createHash('sha256').update(rawBuf).digest('hex');
  assert.equal(sha, '8d74d0c150c888f5f1ae845b62b34804042bb495dcdc514c2db9b19dc9cb9c8e');

  const ext = parseExternalVascularBenchmark(rawBuf.toString('utf8'));
  assert.equal(ext.cases.length, 2);
  assert.equal(ext.tool.version, '0.0.58');
  assert.deepEqual(ext.cases.map(c => c.id), ['svv-forest-8-terminals', 'svv-forest-14-terminals']);
  assert.equal(ext.cases[0].segmentCounts.totalSegments, 184);
  assert.equal(ext.cases[1].segmentCounts.totalSegments, 322);

  const v028Topos = JSON.parse(
    readFileSync(new URL('../assets/gpu-studies/vascular-topologies.json', import.meta.url), 'utf8'),
  );
  const cmp = buildExternalComparisonRows(ext, v028Topos);
  assert.equal(cmp.rows.length, 6);
  const extRows = cmp.rows.filter(r => r.origin === 'external-svvascularize');
  assert.equal(extRows.length, 2);
  assert.equal(extRows[0].shearWithin10DynCap, true);
  assert.equal(extRows[1].shearWithin10DynCap, true);
  assert.ok(Math.abs(extRows[0].bathedHypoxicPct64 - 1.055) < 0.02);
  assert.ok(Math.abs(extRows[0].sealedHypoxicPct64 - 67.50) < 0.02);
  assert.ok(Math.abs(extRows[0].bathedHypoxicPct128 - 1.105) < 0.02);
  assert.ok(Math.abs(extRows[0].sealedHypoxicPct128 - 67.78) < 0.02);
  assert.ok(Math.abs(extRows[1].bathedHypoxicPct64 - 2.48) < 0.02);
  assert.ok(Math.abs(extRows[1].sealedHypoxicPct64 - 53.73) < 0.02);
  assert.ok(Math.abs(extRows[1].bathedHypoxicPct128 - 2.62) < 0.02);
  assert.ok(Math.abs(extRows[1].sealedHypoxicPct128 - 55.11) < 0.02);
});

test('loadExternalVascularBenchmark forwards AbortSignal, validates byte budget, and rejects HTTP/oversize failures', async () => {
  const fixture = makeValidBenchmarkFixture();
  const seen = [];
  const ac = new AbortController();
  const loaded = await loadExternalVascularBenchmark({
    signal: ac.signal,
    fetcher: async (url, init) => {
      seen.push({ url, signal: init?.signal });
      return { ok: true, status: 200, text: async () => JSON.stringify(fixture) };
    },
  });
  assert.equal(loaded.schema, EXTERNAL_VASCULAR_SCHEMA);
  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /assets\/gpu-studies\/svvascularize-benchmark\.json$/);
  assert.strictEqual(seen[0].signal, ac.signal);

  await assert.rejects(
    loadExternalVascularBenchmark({ fetcher: async () => ({ ok: false, status: 404 }) }),
    /HTTP 404/,
  );
  await assert.rejects(
    loadExternalVascularBenchmark({ fetcher: async () => ({ ok: true, status: 200, text: async () => ' '.repeat(EXTERNAL_VASCULAR_MAX_BYTES + 1) }) }),
    RangeError,
  );
});
