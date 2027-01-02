import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTransientOxygenUI } from '../src/transient-oxygen-ui.js';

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

function makeFixture() {
  const ids = [
    'oxygen3d-demand', 'oxygen3d-boundary',
    'transient-countdown', 'transient-preset', 'transient-geometry', 'transient-kinetics',
    'transient-time', 'transient-time-value', 'transient-time-svg', 'transient-profile-svg',
    'transient-metrics', 'transient-box3d-run', 'transient-box3d-status',
  ];
  const map = new Map(ids.map(id => [id, makeNode()]));
  map.get('oxygen3d-demand').value = '1';
  map.get('oxygen3d-boundary').value = 'all-faces';
  map.get('transient-geometry').value = 'slab-1d-symmetric';
  const mmOpt = makeNode('option');
  mmOpt.value = 'michaelis-menten';
  mmOpt.textContent = 'Michaelis–Menten';
  const zoOpt = makeNode('option');
  zoOpt.value = 'zero-order';
  zoOpt.textContent = 'Zero-order (clamped ≥ 0)';
  map.get('transient-kinetics').append(mmOpt, zoOpt);
  map.get('transient-kinetics').value = 'michaelis-menten';
  map.get('transient-time').value = '300';
  return { map, mmOpt, $: id => map.get(id) ?? null };
}

test('createTransientOxygenUI annotates Km=0 kinetics, caches steady state, notes scaffold-first uniform PDE, draws dashed steady line on top, and updates workflow without re-solving', () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, mmOpt, $ } = makeFixture();
    const ui = createTransientOxygenUI({ elements: $, clientFactory: null, allowMainThreadFallback: true });

    // Default Krogh preset has Km=0 -> Michaelis-Menten option clearly annotated, zero ringing
    assert.match(mmOpt.textContent, /preset Km = 0 → zero-order/);
    assert.equal(ui.diagnostics().last1D.converged, true);
    assert.equal(ui.diagnostics().last1D.timeToHypoxic10Sec, null);
    assert.equal(ui.diagnostics().cachedSteadyCount, 1);

    // Countdown includes 13.0 s Krogh reference + scaffold-first uniform-PDE caveat
    const cdText = collectText(map.get('transient-countdown'));
    assert.match(cdText, /13\.0 s/);
    assert.match(cdText, /scaffold-first/);
    assert.match(cdText, /still assume uniform t = 0 consumption/);

    // SVG profile draws dashed steady polyline AFTER solid transient polyline and uses darkened #647c78 axes
    const profilePolylines = map.get('transient-profile-svg').children.filter(c => c.tagName === 'POLYLINE');
    assert.equal(profilePolylines.length, 2);
    assert.equal(profilePolylines[0].getAttribute('stroke-dasharray'), null);
    assert.ok(profilePolylines[1].getAttribute('stroke-dasharray'));
    assert.ok(map.get('transient-time-svg').children.some(c => c.getAttribute('stroke') === '#647c78'));

    // Switching workflow updates workflow line without altering cached steady count
    const prevSteps = ui.diagnostics().last1D.numSteps;
    ui.setWorkflow('cell-laden');
    assert.match(collectText(map.get('transient-countdown')), /cell-laden/);
    assert.match(collectText(map.get('transient-countdown')), /uniform-internal-at-t0/);
    assert.equal(ui.diagnostics().last1D.numSteps, prevSteps);

    // Switching to Magliaro (Km > 0) restores Michaelis-Menten option label; horizon slider scales numSteps adaptively
    map.get('transient-preset').value = 'magliaro-2019-hepg2-5m';
    map.get('transient-preset').dispatch('change');
    assert.equal(mmOpt.textContent, 'Michaelis–Menten');
    assert.equal(ui.diagnostics().cachedSteadyCount, 2);

    map.get('transient-time').value = '7200';
    map.get('transient-time').dispatch('input');
    assert.match(map.get('transient-time-value').textContent, /7200 s/);
    assert.match(map.get('transient-time').getAttribute('aria-valuetext'), /7200 s/);
    assert.equal(ui.diagnostics().cachedSteadyCount, 2, 'horizon drag must reuse cached steady solve');

    ui.dispose();
    for (const id of ['transient-preset', 'transient-geometry', 'transient-kinetics', 'transient-time', 'transient-box3d-run']) {
      assert.equal(map.get(id).listenerCount('change'), 0);
      assert.equal(map.get(id).listenerCount('input'), 0);
      assert.equal(map.get(id).listenerCount('click'), 0);
    }
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createTransientOxygenUI runs coarse 3D transient on its own disposable worker, surfaces worker errors & unconverged parity failures without silently freezing main thread, and supports fallback when Worker is absent', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    // 1. Dedicated worker happy path + dispose()
    const { map, $ } = makeFixture();
    let disposedCount = 0;
    const workerCalls = [];
    const ui = createTransientOxygenUI({
      elements: $,
      allowMainThreadFallback: false,
      clientFactory: () => ({
        async request(kind, payload) {
          workerCalls.push({ kind, payload });
          return {
            centerHistory: [1.0, 0.85, 0.78, 0.773248],
            center: 0.773248,
            steadyCenter: 0.773248,
            converged: true,
            steadyConverged: true,
            centerDiff: 2.5e-11,
            maxSteadyDiff: 4.1e-11,
          };
        },
        dispose() { disposedCount++; },
      }),
    });
    await ui.runCoarse3DTransient();
    assert.equal(workerCalls.length, 1);
    assert.equal(workerCalls[0].kind, 'oxygen-transient-3d');
    assert.match(map.get('transient-box3d-status').textContent, /\(worker,/);
    assert.match(map.get('transient-box3d-status').textContent, /max field Δ = 4\.10e-11/);
    assert.match(map.get('transient-box3d-status').textContent, /≤ 1e-6 PASS/);
    ui.dispose();
    assert.equal(disposedCount, 1);

    // 2. Worker error surfaces explicitly instead of silently falling back to main thread
    const { map: mapErr, $: $err } = makeFixture();
    const uiErr = createTransientOxygenUI({
      elements: $err,
      allowMainThreadFallback: false,
      clientFactory: () => ({
        async request() { throw new Error('3D analysis timed out'); },
        dispose() {},
      }),
    });
    await uiErr.runCoarse3DTransient();
    assert.match(mapErr.get('transient-box3d-status').textContent, /Coarse 3D transient error \(worker\): 3D analysis timed out/);
    assert.equal(mapErr.get('transient-box3d-run').disabled, false);
    uiErr.dispose();

    // 3. Unconverged worker response refuses to fabricate PASS
    const { map: mapFail, $: $fail } = makeFixture();
    const uiFail = createTransientOxygenUI({
      elements: $fail,
      allowMainThreadFallback: false,
      clientFactory: () => ({
        async request() {
          return { centerHistory: [1, 0.5], center: 0.5, steadyCenter: 0.5, converged: false, steadyConverged: true, centerDiff: 0, maxSteadyDiff: 0 };
        },
        dispose() {},
      }),
    });
    await uiFail.runCoarse3DTransient();
    assert.match(mapFail.get('transient-box3d-status').textContent, /parity FAILED/);
    assert.ok(!mapFail.get('transient-box3d-status').textContent.includes('PASS'));
    uiFail.dispose();

    // 4. Main-thread fallback when Worker is absent achieves <= 1e-6 PASS and labels execution mode
    const { map: mapFb, $: $fb } = makeFixture();
    const uiFb = createTransientOxygenUI({ elements: $fb, clientFactory: null, allowMainThreadFallback: true });
    await uiFb.runCoarse3DTransient();
    assert.match(mapFb.get('transient-box3d-status').textContent, /main-thread fallback/);
    assert.match(mapFb.get('transient-box3d-status').textContent, /max field Δ =/);
    assert.match(mapFb.get('transient-box3d-status').textContent, /≤ 1e-6 PASS/);
    uiFb.dispose();

    // 5. Retry after worker error spawns a fresh client after disposing failed one; AbortError & dispose-while-in-flight suppress stale writes
    const { map: mapRetry, $: $retry } = makeFixture();
    let reqCount = 0;
    let disposedErrClients = 0;
    const uiRetry = createTransientOxygenUI({
      elements: $retry,
      allowMainThreadFallback: false,
      clientFactory: () => ({
        async request() {
          reqCount++;
          if (reqCount === 1) throw new Error('boom once');
          if (reqCount === 2) throw new DOMException('Superseded', 'AbortError');
          return { centerHistory: [1, 0.77], center: 0.77, steadyCenter: 0.77, converged: true, steadyConverged: true, centerDiff: 1e-12, maxSteadyDiff: 2e-12 };
        },
        dispose() { disposedErrClients++; },
      }),
    });
    await uiRetry.runCoarse3DTransient();
    assert.equal(disposedErrClients, 1, 'failed worker client must be disposed');
    assert.match(mapRetry.get('transient-box3d-status').textContent, /boom once/);
    await uiRetry.runCoarse3DTransient();
    assert.match(mapRetry.get('transient-box3d-status').textContent, /cancelled by a newer request/);
    await uiRetry.runCoarse3DTransient();
    assert.match(mapRetry.get('transient-box3d-status').textContent, /≤ 1e-6 PASS/);
    uiRetry.dispose();

    // 6. RAF coalescing on rapid #transient-time input, change flush/dedupe, geometry/kinetics switches, and dispose cancellation
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCaf = globalThis.cancelAnimationFrame;
    const rafQueue = new Map();
    let nextRafId = 1;
    let cancelledIds = [];
    globalThis.requestAnimationFrame = cb => { const id = nextRafId++; rafQueue.set(id, cb); return id; };
    globalThis.cancelAnimationFrame = id => { cancelledIds.push(id); rafQueue.delete(id); };
    try {
      const { map: mapRaf, $: $raf } = makeFixture();
      const uiRaf = createTransientOxygenUI({ elements: $raf, clientFactory: null, allowMainThreadFallback: true });
      mapRaf.get('transient-time').value = '400';
      mapRaf.get('transient-time').dispatch('input');
      mapRaf.get('transient-time').value = '500';
      mapRaf.get('transient-time').dispatch('input');
      assert.equal(rafQueue.size, 1, 'rapid slider drags must coalesce into a single RAF callback');
      const [[id1, cb1]] = [...rafQueue.entries()];
      rafQueue.delete(id1);
      cb1();
      assert.equal(uiRaf.diagnostics().last1D.totalTimeSec, 500);

      // Dispatch geometry & kinetics change handlers
      mapRaf.get('transient-preset').value = 'carroll-2021-cc-20m';
      mapRaf.get('transient-preset').dispatch('change');
      mapRaf.get('transient-geometry').value = 'cylinder-1d-radial';
      mapRaf.get('transient-geometry').dispatch('change');
      assert.equal(uiRaf.diagnostics().last1D.geometry, 'cylinder-1d-radial');
      mapRaf.get('transient-kinetics').value = 'zero-order';
      mapRaf.get('transient-kinetics').dispatch('change');
      assert.equal(uiRaf.diagnostics().last1D.kinetics, 'zero-order');

      // Pending RAF is cancelled on dispose()
      mapRaf.get('transient-time').value = '600';
      mapRaf.get('transient-time').dispatch('input');
      assert.equal(rafQueue.size, 1);
      uiRaf.dispose();
      assert.ok(cancelledIds.length >= 1);
      assert.equal(rafQueue.size, 0);
    } finally {
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCaf;
    }
  } finally {
    globalThis.document = prevDoc;
  }
});

test('src/transient-oxygen-ui.js has zero innerHTML and zero node:* imports', () => {
  const src = readFileSync(new URL('../src/transient-oxygen-ui.js', import.meta.url), 'utf8');
  assert.ok(!/\.innerHTML\b|insertAdjacentHTML\b/.test(src));
  assert.ok(!/from\s+['"]node:|import\s*\(\s*['"]node:/.test(src));
});
