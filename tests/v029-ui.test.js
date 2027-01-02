import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createV029UI } from '../src/v029-ui.js';
import { createAnalysisUI } from '../src/analysis-ui.js';
import { UNIT_PRESETS } from '../src/unit-bridge.js';
import { solveOxygenBasis } from '../src/oxygen3d.js';
import { fitOxygen3DDemand, oxygen3DExample } from '../src/calibration3d.js';

function makeNode(tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  return {
    tagName: tag.toUpperCase(),
    className: '',
    value: '',
    disabled: false,
    hidden: false,
    textContent: '',
    children: [],
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
    },
    removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
    dispatch(name, event = {}) { for (const fn of [...(listeners.get(name) ?? [])]) fn(event); },
    listenerCount(name) { return listeners.get(name)?.size ?? 0; },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = [...items]; },
  };
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  return [node.textContent || '', ...(node.children || []).map(collectText)].filter(Boolean).join(' ');
}

function makeFakeDocument() {
  return {
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
  };
}

function makeV029Fixture() {
  const ids = [
    'demand', 'oxygen3d-demand', 'oxygen3d-boundary',
    'slab-unit-preset', 'slab-unit-L', 'slab-unit-density', 'slab-unit-ocr', 'slab-unit-apply-q', 'slab-unit-readout',
    'box3d-unit-readout',
    'spacing-phys', 'layers-phys', 'population-phys', 'perfusion-phys', 'flow-phys-readout',
    'transient-countdown', 'transient-preset', 'transient-geometry', 'transient-kinetics',
    'transient-time', 'transient-time-value', 'transient-time-svg', 'transient-profile-svg',
    'transient-metrics', 'transient-box3d-run', 'transient-box3d-status',
    'experiment-benchmarks-banner', 'experiment-benchmarks-notices',
    'bench-swift-table', 'bench-swift-explanation',
    'bench-carroll-table', 'bench-carroll-km-disclosure', 'bench-carroll-km-table', 'bench-carroll-explanation',
    'bench-magliaro-digitization', 'bench-magliaro-svg', 'bench-magliaro-table', 'bench-magliaro-explanation',
  ];
  const map = new Map(ids.map(id => [id, makeNode()]));
  map.get('demand').value = '1';
  map.get('oxygen3d-demand').value = '1';
  map.get('oxygen3d-boundary').value = 'all-faces';
  map.get('transient-geometry').value = 'slab-1d-symmetric';
  map.get('transient-kinetics').value = 'michaelis-menten';
  map.get('transient-time').value = '300';
  return { map, $: id => map.get(id) ?? null };
}

test('createV029UI syncs real units, never silently mutates #demand on load, clamps explicit apply-q, and updates 3D & storyboard hints', () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, $ } = makeV029Fixture();
    let appliedDemand = null;
    let unitChanges = 0;

    const ui = createV029UI({
      elements: $,
      scheduleBenchmarks: false,
      getSlabDemand: () => Number(map.get('demand').value),
      setSlabDemand: q => { appliedDemand = q; map.get('demand').value = String(q); },
      getBox3DDemand: () => Number(map.get('oxygen3d-demand').value),
      getStoryboardParameters: () => ({ spacing: 0.36, layers: 6, population: 0.6, perfusion: 0.6, channels: true }),
      getFlowState: () => ({ enabled: true, pressureDrive: 0.6, branchResistances: [1, 1, 1] }),
      onUnitContextChange: () => { unitChanges++; },
    });

    // Presets populated and initial #demand untouched (no silent mutation)
    assert.equal(map.get('slab-unit-preset').children.length, UNIT_PRESETS.length);
    assert.equal(appliedDemand, null);
    assert.equal(map.get('demand').value, '1');
    assert.match(collectText(map.get('slab-unit-readout')), /hypothetical-controls/);
    assert.match(map.get('box3d-unit-readout').textContent, /Real-unit equivalent/);
    assert.match(map.get('spacing-phys').textContent, /Hypothetical teaching scale:.*mm/);
    assert.match(map.get('layers-phys').textContent, /Hypothetical teaching scale:.*mm/);
    assert.match(map.get('population-phys').textContent, /Hypothetical teaching scale:.*M cells\/mL/);
    assert.match(map.get('perfusion-phys').textContent, /Hypothetical teaching scale:.*µL\/min.*mm\/s/);
    assert.match(map.get('flow-phys-readout').textContent, /Hypothetical teaching scale:.*Pa.*Pa·s\/m³/);

    // Switch to Carroll 2021 chondrocyte preset (sourced-primary-literature, q ~ 1.589) -> still no silent mutation!
    map.get('slab-unit-preset').value = 'carroll-2021-cc-20m';
    map.get('slab-unit-preset').dispatch('change');
    assert.equal(appliedDemand, null);
    assert.equal(unitChanges, 1);
    assert.match(collectText(map.get('slab-unit-readout')), /sourced-primary-literature/);
    assert.match(map.get('box3d-unit-readout').textContent, /sourced-primary-literature/);

    // Explicit click applies q = 1.59
    map.get('slab-unit-apply-q').dispatch('click');
    assert.ok(appliedDemand >= 1.55 && appliedDemand <= 1.65, `expected ~1.59, got ${appliedDemand}`);

    // Switch to SWIFT preset (q >> 2) -> explicit apply clamps strictly to 2.00
    map.get('slab-unit-preset').value = 'swift-2019-eb-control';
    map.get('slab-unit-preset').dispatch('change');
    map.get('slab-unit-apply-q').dispatch('click');
    assert.equal(appliedDemand, 2);

    // Changing #oxygen3d-demand updates #box3d-unit-readout live
    const beforeBox = map.get('box3d-unit-readout').textContent;
    map.get('oxygen3d-demand').value = '0.4';
    map.get('oxygen3d-demand').dispatch('input');
    assert.notEqual(map.get('box3d-unit-readout').textContent, beforeBox);
    assert.match(map.get('box3d-unit-readout').textContent, /q = 0\.40/);

    ui.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createV029UI renders transient oxygen SVGs, Krogh 13.0 s countdown, workflow O2 coupling, and coarse 3D transient worker + fallback parity', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, $ } = makeV029Fixture();
    const workerCalls = [];
    const mockClient = {
      async request(kind, payload) {
        workerCalls.push({ kind, payload });
        return {
          centerHistory: [1.0, 0.85, 0.78, 0.773248],
          center: 0.773248,
          steadyCenter: 0.773248,
          centerDiff: 2.5e-11,
        };
      },
    };

    const ui = createV029UI({
      elements: $,
      analysisClient: mockClient,
      scheduleBenchmarks: false,
    });

    // Countdown always includes Krogh 13.0 s reference and scaffold-first workflow coupling
    const cdText = collectText(map.get('transient-countdown'));
    assert.match(cdText, /13\.0 s/);
    assert.match(cdText, /scaffold-first/);
    assert.ok(map.get('transient-time-svg').children.length >= 8);
    assert.ok(map.get('transient-profile-svg').children.length >= 8);
    assert.equal(map.get('transient-metrics').children.length, 5);

    // Workflow switch updates transient O2 coupling readout
    ui.setWorkflow('cell-laden');
    assert.match(collectText(map.get('transient-countdown')), /cell-laden/);
    assert.match(collectText(map.get('transient-countdown')), /uniform-internal-at-t0/);

    // Geometry, kinetics, time horizon change updates SVGs & output
    map.get('transient-preset').value = 'magliaro-2019-hepg2-5m';
    map.get('transient-preset').dispatch('change');
    map.get('transient-geometry').value = 'slab-1d-one-sided';
    map.get('transient-geometry').dispatch('change');
    map.get('transient-time').value = '1800';
    map.get('transient-time').dispatch('input');
    assert.match(map.get('transient-time-value').textContent, /1800 s/);

    // Worker 3D transient run
    await ui.runCoarse3DTransient();
    assert.equal(workerCalls.length, 1);
    assert.equal(workerCalls[0].kind, 'oxygen-transient-3d');
    assert.equal(workerCalls[0].payload.resolution, 9);
    assert.match(map.get('transient-box3d-status').textContent, /≤ 1e-6 PASS/);
    ui.dispose();

    // Direct synchronous fallback (no worker) also achieves <= 1e-6 parity
    const { map: map2, $: $2 } = makeV029Fixture();
    const uiFallback = createV029UI({ elements: $2, analysisClient: null, scheduleBenchmarks: false });
    await uiFallback.runCoarse3DTransient();
    assert.match(map2.get('transient-box3d-status').textContent, /≤ 1e-6 PASS/);
    uiFallback.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createV029UI computes experiment benchmarks lazily once, renders hits/misses honestly, and cleans all listeners on dispose', () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, $ } = makeV029Fixture();
    const ui = createV029UI({ elements: $, scheduleBenchmarks: false });

    // Must NOT compute synchronously during init!
    assert.equal(ui.getBenchmarksCache(), null);

    const first = ui.renderBenchmarks();
    const second = ui.ensureBenchmarksRendered();
    assert.strictEqual(first, second, 'benchmarks must be cached once');
    assert.match(map.get('experiment-benchmarks-banner').textContent, /3 published studies · 16 pre-registered checks: 11 hits, 5 misses/);

    // SWIFT table shows honest MISS badges on primary rims & HIT on anoxia
    const swiftText = collectText(map.get('bench-swift-table'));
    assert.equal(map.get('bench-swift-table').children.length, 3);
    assert.match(swiftText, /43\.2/);
    assert.match(swiftText, /MISS/);
    assert.match(swiftText, /HIT/);

    // Carroll table + Km sensitivity table & typo disclosure
    assert.equal(map.get('bench-carroll-table').children.length, 3);
    assert.equal(map.get('bench-carroll-km-table').children.length, 3);
    assert.match(map.get('bench-carroll-km-disclosure').textContent, /63 umol\/mm\^3/);
    assert.match(collectText(map.get('bench-carroll-km-table')), /7\.41 µM/);

    // Magliaro digitization note + SVG + 4-row RMSE table
    assert.match(map.get('bench-magliaro-digitization').textContent, /Pixel-digitized/);
    assert.ok(map.get('bench-magliaro-svg').children.length > 30);
    assert.equal(map.get('bench-magliaro-table').children.length, 4);
    assert.match(collectText(map.get('bench-magliaro-table')), /0\.038/);
    assert.match(collectText(map.get('bench-magliaro-table')), /0\.268/);

    // Dispose removes every listener cleanly
    const watched = [
      'slab-unit-preset', 'slab-unit-L', 'slab-unit-density', 'slab-unit-ocr', 'slab-unit-apply-q',
      'demand', 'oxygen3d-demand', 'transient-preset', 'transient-geometry', 'transient-kinetics',
      'transient-time', 'transient-box3d-run',
    ];
    assert.ok(watched.every(id => map.get(id).listenerCount('change') + map.get(id).listenerCount('input') + map.get(id).listenerCount('click') > 0));
    ui.dispose();
    for (const id of watched) {
      assert.equal(map.get(id).listenerCount('change'), 0, `${id} change leaked`);
      assert.equal(map.get(id).listenerCount('input'), 0, `${id} input leaked`);
      assert.equal(map.get(id).listenerCount('click'), 0, `${id} click leaked`);
    }
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createAnalysisUI passes GPU convergence reference to fit and formats 95% CI, GPU grid error, and physical Vmax', async () => {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, makeNode());
    return nodes.get(id);
  };
  const basis = solveOxygenBasis({ model: 'steady-3d-box-constant-consumption', demand: 1, resolution: 17, boundaryMode: 'slab-x' });
  const seenPayloads = [];
  const client = {
    invalidate() {},
    dispose() {},
    async request(kind, payload) {
      seenPayloads.push({ kind, payload });
      if (kind === 'oxygen-fit') {
        return fitOxygen3DDemand(payload.input, basis, { gpuReference: payload.gpuReference ?? null });
      }
      return {};
    },
  };
  const ui = createAnalysisUI({
    elements: $,
    client,
    getGpuConvergenceReference: ({ boundaryMode, demand, resolution }) => ({
      boundaryMode,
      demand,
      center257: 1 - demand * 0.50000757,
      levels: [{ resolution: 17 }, { resolution: 257 }],
      matchedLevel: { resolution, center: 1 - demand * 0.49827 },
    }),
    getUnitContext: () => ({
      presetId: 'carroll-2021-cc-20m',
      halfThicknessMm: 1.5,
      diffusivityM2PerS: 2.77e-9,
      boundaryC0MolPerM3: 0.185,
      ocrAmolPerCellS: 18.1,
      cellDensityPerMl: 2.0e7,
    }),
  });

  await $('fit3d-example').dispatch('click');
  // Wait for async dataset hash + worker fit completion
  for (let i = 0; i < 100 && !ui.diagnostics().fit; i++) await new Promise(r => setTimeout(r, 2));
  assert.ok(ui.diagnostics().fit);
  assert.ok(seenPayloads[0].payload.gpuReference?.w257 > 0);
  const text = $('fit3d-result').textContent;
  assert.match(text, /q=1\.\d+ ± /);
  assert.match(text, /95% fit CI/);
  assert.match(text, /GPU n=257 grid/);
  assert.match(text, /physical Vmax=/);
  ui.dispose();
});

test('createV029UI rejects empty-string-as-zero coercion, handles AbortError cleanly, and supports cancellable deferred scheduleBenchmarksRender', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, $ } = makeV029Fixture();
    const ui = createV029UI({
      elements: $,
      scheduleBenchmarks: false,
      analysisClient: {
        request() {
          return Promise.reject(new DOMException('Superseded analysis', 'AbortError'));
        },
      },
    });

    // Switch to Carroll chondrocytes (L=1.5, density=20M, OCR=18.1, q~1.589)
    map.get('slab-unit-preset').value = 'carroll-2021-cc-20m';
    map.get('slab-unit-preset').dispatch('change');

    // Clearing density or OCR to "" must fall back to preset (NOT coerce "" -> 0 -> q=0.000)
    map.get('slab-unit-density').value = '';
    map.get('slab-unit-density').dispatch('input');
    const emptyDensText = collectText(map.get('slab-unit-readout'));
    assert.ok(!emptyDensText.includes('q = 0.000'), `empty density must not coerce to 0: ${emptyDensText}`);
    assert.match(emptyDensText, /density fallback/);

    map.get('slab-unit-density').value = '20';
    map.get('slab-unit-ocr').value = '';
    map.get('slab-unit-ocr').dispatch('input');
    const emptyOcrText = collectText(map.get('slab-unit-readout'));
    assert.ok(!emptyOcrText.includes('q = 0.000'), `empty OCR must not coerce to 0: ${emptyOcrText}`);
    assert.match(emptyOcrText, /OCR fallback/);

    // Explicit "0" density IS valid acellular zero-consumption input
    map.get('slab-unit-ocr').value = '18.1';
    map.get('slab-unit-density').value = '0';
    map.get('slab-unit-density').dispatch('input');
    assert.match(collectText(map.get('slab-unit-readout')), /q = 0\.000/);

    // Empty #oxygen3d-demand shows prompt rather than q=0.00; out-of-domain q=5 flags domain note
    map.get('oxygen3d-demand').value = '';
    map.get('oxygen3d-demand').dispatch('input');
    assert.match(map.get('box3d-unit-readout').textContent, /Enter a nonnegative 3D box demand q/);
    map.get('oxygen3d-demand').value = '5';
    map.get('oxygen3d-demand').dispatch('input');
    assert.match(map.get('box3d-unit-readout').textContent, /outside \[0, 2\] box domain/);

    // AbortError on coarse 3D transient resets status instead of leaving "Running..." stuck
    await ui.runCoarse3DTransient();
    assert.equal(map.get('transient-box3d-run').disabled, false);
    assert.match(map.get('transient-box3d-status').textContent, /cancelled/i);

    // scheduleBenchmarksRender cancels cleanly on dispose() without computing
    ui.scheduleBenchmarksRender();
    ui.dispose();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(ui.getBenchmarksCache(), null);

    // Verify #demand uses step="0.01" so apply-q does not snap 1.59 -> 1.60
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    assert.match(html, /id="demand"[^>]*step="0\.01"/);
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createAnalysisUI handles n=1 single-point and negative-q 3D fits without NaN or contradictory Vmax intervals', async () => {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, makeNode());
    return nodes.get(id);
  };
  const basis = solveOxygenBasis({ model: 'steady-3d-box-constant-consumption', demand: 1, resolution: 17, boundaryMode: 'slab-x' });
  const client = {
    invalidate() {},
    dispose() {},
    async request(kind, payload) {
      if (kind === 'oxygen-fit') return fitOxygen3DDemand(payload.input, basis, { gpuReference: payload.gpuReference ?? null });
      return {};
    },
  };
  const ui = createAnalysisUI({
    elements: $,
    client,
    getUnitContext: () => ({
      presetId: 'carroll-2021-cc-20m',
      halfThicknessMm: 1.5,
      diffusivityM2PerS: 2.77e-9,
      boundaryC0MolPerM3: 0.185,
      ocrAmolPerCellS: 18.1,
      cellDensityPerMl: 2.0e7,
    }),
  });

  // Negative-q dataset (measured concentration > boundary)
  const negPayload = JSON.stringify({
    schema: 'bioprinting-workbench/calibration-input/2',
    model: 'steady-3d-box-constant-consumption',
    dataKind: 'synthetic',
    source: { citation: 'Negative-q 3D test', accessedDate: '2026-12-30' },
    units: 'dimensionless-ratio',
    domain: { min: [-1, -1, -1], max: [1, 1, 1], boundaryMode: 'slab-x' },
    measurements: [
      { id: 'n1', position: [0, 0, 0], concentration: 1.3, boundary: 1.0 },
      { id: 'n2', position: [0.3, 0, 0], concentration: 1.2, boundary: 1.0 },
    ],
  });
  const bytes = new TextEncoder().encode(negPayload);
  await $('fit3d-file').dispatch('change', {
    target: { files: [{ size: bytes.length, arrayBuffer: async () => bytes.buffer }], value: '' },
  });
  for (let i = 0; i < 100 && !ui.diagnostics().fit; i++) await new Promise(r => setTimeout(r, 2));
  const txt = $('fit3d-result').textContent;
  assert.ok(!txt.includes('NaN'), `unexpected NaN in ${txt}`);
  assert.match(txt, /physical Vmax unavailable \(q < 0 lies outside \[0, 2\] consumption domain\)/);
  ui.dispose();
});

test('v0.29 browser UI and worker modules contain zero innerHTML and zero node:* imports', () => {
  for (const file of ['src/v029-ui.js', 'src/gpu-studies-ui.js', 'src/analysis-ui.js', 'src/analysis-worker.js', 'src/analysis-client.js']) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.ok(!/\.innerHTML\b|insertAdjacentHTML\b/.test(src), `${file} must not inject raw HTML`);
    assert.ok(!/from\s+['"]node:|import\s*\(\s*['"]node:/.test(src), `${file} must not import node:* modules`);
  }
});
