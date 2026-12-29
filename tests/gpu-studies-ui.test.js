import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGpuStudiesUI } from '../src/gpu-studies-ui.js';
import { loadGpuStudies } from '../src/gpu-studies.js';
import { solveOxygen3D } from '../src/oxygen3d.js';

const loadLocalJson = rel => JSON.parse(readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));

function makeNode(tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  const node = {
    tagName: tag.toUpperCase(),
    value: '',
    checked: false,
    hidden: false,
    width: 180,
    height: 180,
    textContent: '',
    children: [],
    focused: false,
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
    focus() { this.focused = true; },
    getContext() { return { fillStyle: '', fillRect() {} }; },
  };
  return node;
}

function makeFakeDocument() {
  return {
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
  };
}

test('createGpuStudiesUI loads all 4 studies, updates overlays, navigates keyboard cells, compares PCG vs surrogate, and disposes cleanly', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const ids = [
      'gpu-studies-status', 'gpu-pde-case', 'gpu-pde-canvas', 'gpu-pde-metrics', 'gpu-pde-convergence-table',
      'gpu-topo-select', 'gpu-topo-overlay-toggle', 'gpu-topo-svg', 'gpu-topo-trace-svg', 'gpu-topo-metrics',
      'gpu-mc-slice', 'gpu-mc-svg', 'gpu-mc-readout',
      'gpu-surrogate-compare', 'gpu-surrogate-axis', 'gpu-surrogate-km', 'gpu-surrogate-km-value',
      'gpu-surrogate-status', 'gpu-surrogate-panels', 'gpu-surrogate-pcg-canvas', 'gpu-surrogate-pred-canvas',
      'gpu-surrogate-diff-canvas', 'gpu-surrogate-metrics',
    ];
    const map = new Map(ids.map(id => [id, makeNode()]));
    map.get('gpu-surrogate-axis').value = 'z';
    map.get('gpu-surrogate-km').value = '0';
    const $ = id => map.get(id);
    const pcg = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 17, boundaryMode: 'all-faces' });
    let overlayUpdates = [];

    const ui = createGpuStudiesUI({
      elements: $,
      loader: () => loadGpuStudies({
        fetcher: async url => {
          const rel = url.slice(url.indexOf('assets/gpu-studies/'));
          return { ok: true, status: 200, json: async () => loadLocalJson(rel) };
        },
      }),
      getPcgSnapshot: () => ({ snapshot: pcg, reason: null }),
      getFlowDrive: () => 0.6,
      onOverlayTopologyChange: edges => overlayUpdates.push(edges),
    });

    await ui.ready;
    assert.match(map.get('gpu-studies-status').textContent, /Loaded 4 verified offline GPU fixtures/);
    assert.ok(map.get('gpu-pde-metrics').children.length >= 6);
    assert.ok(map.get('gpu-pde-convergence-table').children.length >= 10);
    assert.ok(map.get('gpu-topo-svg').children.length > 10);
    assert.equal(map.get('gpu-surrogate-panels').hidden, true);

    // Toggle 3D flow-network overlay preview
    map.get('gpu-topo-overlay-toggle').checked = true;
    map.get('gpu-topo-overlay-toggle').dispatch('change');
    assert.ok(Array.isArray(overlayUpdates.at(-1)) && overlayUpdates.at(-1).length >= 5);

    // Toggle opt-in surrogate comparison
    map.get('gpu-surrogate-compare').checked = true;
    map.get('gpu-surrogate-compare').dispatch('change');
    assert.equal(map.get('gpu-surrogate-panels').hidden, false);
    assert.ok(map.get('gpu-surrogate-metrics').children.length >= 4);

    // Keyboard navigation on Monte Carlo SVG grid
    const buttons = map.get('gpu-mc-svg').children.filter(c => c.getAttribute('role') === 'button');
    assert.equal(buttons.length, 63);
    buttons[0].dispatch('keydown', { key: 'Enter', preventDefault() {} });
    assert.match(map.get('gpu-mc-readout').children[0].children[1].textContent, /80 µm/);

    // Dispose cleans listeners and clears overlay preview
    ui.dispose();
    assert.equal(overlayUpdates.at(-1), null);
    assert.equal(map.get('gpu-pde-case').listenerCount('change'), 0);
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createGpuStudiesUI preserves an explicit 0 flow drive instead of falling back to 0.6', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const ids = ['gpu-studies-status', 'gpu-topo-select', 'gpu-topo-metrics', 'gpu-topo-svg', 'gpu-topo-trace-svg'];
    const map = new Map(ids.map(id => [id, makeNode()]));
    const ui = createGpuStudiesUI({
      elements: id => map.get(id) ?? null,
      loader: () => loadGpuStudies({
        fetcher: async url => {
          const rel = url.slice(url.indexOf('assets/gpu-studies/'));
          return { ok: true, status: 200, json: async () => loadLocalJson(rel) };
        },
      }),
      getFlowDrive: () => 0,
    });
    await ui.ready;
    const metricsText = map.get('gpu-topo-metrics').children.map(tr => tr.children.map(c => c.textContent).join(': ')).join('\n');
    assert.match(metricsText, /drive 0\.00\b/);
    ui.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createGpuStudiesUI degrades gracefully when fixture loading fails and src/gpu-*.js contain zero innerHTML', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const status = makeNode('p');
    const ui = createGpuStudiesUI({
      elements: id => (id === 'gpu-studies-status' ? status : null),
      loader: async () => { throw new Error('offline test failure'); },
    });
    await ui.ready;
    assert.match(status.textContent, /Offline GPU reference studies unavailable/);
    ui.dispose();
  } finally {
    globalThis.document = prevDoc;
  }

  for (const file of ['src/gpu-studies.js', 'src/gpu-surrogate.js', 'src/gpu-studies-ui.js']) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.ok(!/\.innerHTML\b|insertAdjacentHTML\b/.test(src), `${file} must not inject raw HTML`);
  }
});
