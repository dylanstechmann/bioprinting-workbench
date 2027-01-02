import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createExperimentBenchmarksUI } from '../src/experiment-benchmarks-ui.js';
import { runExperimentBenchmarks } from '../src/experiment-benchmarks.js';

function makeNode(tag = 'div') {
  const attrs = new Map();
  const listeners = new Map();
  return {
    tagName: tag.toUpperCase(),
    className: '',
    hidden: false,
    textContent: '',
    children: [],
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
    },
    removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
    dispatch(name, ev = {}) { for (const fn of [...(listeners.get(name) ?? [])]) fn(ev); },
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

function makeFixture() {
  const ids = [
    'experiment-benchmarks-banner', 'experiment-benchmarks-retry', 'experiment-benchmarks-grid', 'experiment-benchmarks-notices',
    'bench-swift-table', 'bench-swift-explanation',
    'bench-carroll-table', 'bench-carroll-km-disclosure', 'bench-carroll-km-table', 'bench-carroll-explanation',
    'bench-magliaro-digitization', 'bench-magliaro-svg', 'bench-magliaro-table', 'bench-magliaro-explanation',
  ];
  const map = new Map(ids.map(id => [id, makeNode()]));
  map.get('experiment-benchmarks-retry').hidden = true;
  map.get('experiment-benchmarks-grid').hidden = true;
  return { map, $: id => map.get(id) ?? null };
}

test('createExperimentBenchmarksUI runs off main thread via dedicated disposable worker, renders distinct Magliaro shapes, and stays prose-consistent with tables', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, $ } = makeFixture();
    const realResult = runExperimentBenchmarks();
    let workerDisposed = 0;
    const seenKinds = [];

    const ui = createExperimentBenchmarksUI({
      elements: $,
      allowSyncFallback: false,
      scheduleOnInit: false,
      clientFactory: () => ({
        async request(kind) {
          seenKinds.push(kind);
          return realResult;
        },
        dispose() { workerDisposed++; },
      }),
    });

    // Must not run synchronously on init
    assert.equal(ui.getBenchmarksCache(), null);
    assert.equal(ui.diagnostics().status, 'idle');

    const first = await ui.ensureBenchmarksRendered();
    const second = await ui.ensureBenchmarksRendered();
    assert.strictEqual(first, second, 'benchmarks must cache once');
    assert.deepEqual(seenKinds, ['experiment-benchmarks']);
    assert.equal(workerDisposed, 1, 'dedicated benchmark worker must be disposed after caching');
    assert.equal(ui.diagnostics().status, 'ready');
    assert.equal(ui.diagnostics().mode, 'worker');

    // Banner clarifies 16 primary checks + Carroll ablation & Km sweep
    assert.match(map.get('experiment-benchmarks-banner').textContent, /16 primary pre-registered checks: 11 hits, 5 misses; Carroll ablation & Kₘ sweep shown below/);

    // SWIFT, Carroll, and Magliaro explanations match exact table-formatted numbers (zero prose drift!)
    const [swift, carroll, magliaro] = realResult.benchmarks;
    const swiftRim0 = swift.runs[0].predictedRimMm.toFixed(2);
    assert.ok(map.get('bench-swift-explanation').textContent.includes(swiftRim0));
    assert.ok(collectText(map.get('bench-swift-table')).includes(swiftRim0));
    const carrollRecessedCc = carroll.cellRuns[2].disc2DRecessed.predictedCenterO2Pct.toFixed(2);
    assert.ok(map.get('bench-carroll-explanation').textContent.includes(carrollRecessedCc));
    assert.ok(collectText(map.get('bench-carroll-table')).includes(carrollRecessedCc));
    const magNaive = magliaro.runs.find(r => r.kind === 'naive-linear-counterfactual');
    assert.ok(map.get('bench-magliaro-explanation').textContent.includes(`RMSE = ${magNaive.rmse.toFixed(3)}`));
    assert.ok(collectText(map.get('bench-magliaro-table')).includes(magNaive.rmse.toFixed(3)));
    assert.equal(map.get('experiment-benchmarks-grid').hidden, false);
    assert.equal(map.get('experiment-benchmarks-retry').hidden, true);

    // Magliaro SVG encodes series with distinct shapes (circle, rect, polygon) + darkened axes
    const svgChildren = map.get('bench-magliaro-svg').children;
    assert.ok(svgChildren.some(c => c.tagName === 'CIRCLE'), '0.5M circle markers');
    assert.ok(svgChildren.some(c => c.tagName === 'RECT'), '1.0M square markers');
    assert.ok(svgChildren.some(c => c.tagName === 'POLYGON'), '5.0M triangle markers');
    assert.ok(svgChildren.some(c => c.getAttribute('stroke') === '#647c78'), 'darkened SVG axes');

    ui.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createExperimentBenchmarksUI surfaces worker failures in banner and supports sync fallback when Workers are absent', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    // 1. Worker error boundary updates banner, reveals Retry, and allows retry after synchronous throw or rejection
    const { map, $ } = makeFixture();
    const realBench = runExperimentBenchmarks();
    let factoryCalls = 0;
    const uiErr = createExperimentBenchmarksUI({
      elements: $,
      allowSyncFallback: false,
      clientFactory: () => {
        factoryCalls++;
        if (factoryCalls === 1) throw new Error('sync worker boot failure');
        if (factoryCalls === 2) return { async request() { throw new Error('worker crashed'); }, dispose() {} };
        return { async request() { return realBench; }, dispose() {} };
      },
    });
    const outSyncErr = await uiErr.ensureBenchmarksRendered();
    assert.equal(outSyncErr, null);
    assert.equal(uiErr.diagnostics().status, 'error');
    assert.equal(map.get('experiment-benchmarks-retry').hidden, false);
    assert.equal(map.get('experiment-benchmarks-grid').hidden, true);
    assert.match(map.get('experiment-benchmarks-banner').textContent, /sync worker boot failure/);

    const outAsyncErr = await uiErr.ensureBenchmarksRendered();
    assert.equal(outAsyncErr, null);
    assert.match(map.get('experiment-benchmarks-banner').textContent, /failed \(worker\): worker crashed/);

    // Third attempt succeeds cleanly (inFlightPromise was never stuck)
    const recovered = await uiErr.ensureBenchmarksRendered();
    assert.equal(recovered.totals.totalChecks, 16);
    assert.equal(uiErr.diagnostics().status, 'ready');
    assert.equal(map.get('experiment-benchmarks-retry').hidden, true);
    assert.equal(map.get('experiment-benchmarks-grid').hidden, false);
    uiErr.dispose();
    assert.equal(map.get('experiment-benchmarks-retry').listenerCount('click'), 0);

    // 1b. Concurrent deduplication & dispose()-while-in-flight
    const { map: mapConc, $: $conc } = makeFixture();
    let concFactoryCalls = 0;
    let resolveConc;
    const uiConc = createExperimentBenchmarksUI({
      elements: $conc,
      allowSyncFallback: false,
      clientFactory: () => {
        concFactoryCalls++;
        return {
          request() { return new Promise(r => { resolveConc = r; }); },
          dispose() {},
        };
      },
    });
    const p1 = uiConc.ensureBenchmarksRendered();
    const p2 = uiConc.ensureBenchmarksRendered();
    assert.equal(concFactoryCalls, 1, 'concurrent calls must share one in-flight worker');
    resolveConc(realBench);
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.strictEqual(r1, r2);
    uiConc.dispose();

    const { map: mapDisp, $: $disp } = makeFixture();
    let dispWorkerDisposed = 0;
    let resolveDisp;
    const uiDisp = createExperimentBenchmarksUI({
      elements: $disp,
      allowSyncFallback: false,
      clientFactory: () => ({
        request() { return new Promise(r => { resolveDisp = r; }); },
        dispose() { dispWorkerDisposed++; },
      }),
    });
    const pDisp = uiDisp.ensureBenchmarksRendered();
    uiDisp.dispose();
    assert.equal(dispWorkerDisposed, 1, 'dispose while in flight must terminate worker immediately');
    resolveDisp(realBench);
    assert.equal(await pDisp, null);
    assert.notEqual(uiDisp.diagnostics().status, 'ready');

    // 2. Sync fallback when Workers are absent succeeds and cancels cleanly if scheduled then disposed
    const { map: mapSync, $: $sync } = makeFixture();
    const uiCancel = createExperimentBenchmarksUI({ elements: $sync, clientFactory: null, allowSyncFallback: true });
    uiCancel.scheduleBenchmarksRender();
    uiCancel.dispose();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(uiCancel.getBenchmarksCache(), null);

    const uiSync = createExperimentBenchmarksUI({ elements: $sync, clientFactory: null, allowSyncFallback: true });
    const res = await uiSync.ensureBenchmarksRendered();
    assert.equal(res.totals.totalChecks, 16);
    assert.equal(uiSync.diagnostics().mode, 'sync-fallback');
    assert.equal(mapSync.get('bench-swift-table').children.length, 3);
    assert.equal(mapSync.get('bench-carroll-table').children.length, 3);
    assert.equal(mapSync.get('bench-magliaro-table').children.length, 4);
    uiSync.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('src/experiment-benchmarks-ui.js has zero innerHTML and zero node:* imports', () => {
  const src = readFileSync(new URL('../src/experiment-benchmarks-ui.js', import.meta.url), 'utf8');
  assert.ok(!/\.innerHTML\b|insertAdjacentHTML\b/.test(src));
  assert.ok(!/from\s+['"]node:|import\s*\(\s*['"]node:/.test(src));
});
