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
    width: 204,
    height: 204,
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
    getContext() {
      if (!this.ctx) {
        this.ctx = {
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
          fillTextCalls: [],
          fillRectCalls: [],
          measureText(text) { return { width: String(text).length * 7 }; },
          fillRect(x, y, w, h) { this.fillRectCalls.push([x, y, w, h]); },
          strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
          fillText(text) { this.fillTextCalls.push(String(text)); },
        };
      }
      return this.ctx;
    },
  };
  return node;
}

function makeFakeDocument() {
  return {
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
  };
}

test('createGpuStudiesUI opens on a perfused layout, updates flow slider & outer BC, switches per-ink maps, and disposes cleanly', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const ids = [
      'gpu-studies-status', 'gpu-pde-case', 'gpu-pde-outer-bc', 'gpu-pde-flow', 'gpu-pde-flow-value',
      'gpu-pde-flow-svg', 'gpu-pde-canvas', 'gpu-pde-slice-caption', 'gpu-pde-metrics',
      'gpu-pde-verif-table', 'gpu-pde-convergence-table',
      'gpu-topo-select', 'gpu-topo-overlay-toggle', 'gpu-topo-svg', 'gpu-topo-trace-svg', 'gpu-topo-metrics',
      'gpu-mc-ink', 'gpu-mc-density', 'gpu-mc-threshold', 'gpu-mc-svg', 'gpu-mc-readout',
      'gpu-surrogate-compare', 'gpu-surrogate-axis', 'gpu-surrogate-km', 'gpu-surrogate-km-value',
      'gpu-surrogate-status', 'gpu-surrogate-panels', 'gpu-surrogate-pcg-canvas', 'gpu-surrogate-pred-canvas',
      'gpu-surrogate-diff-canvas', 'gpu-surrogate-metrics',
    ];
    const map = new Map(ids.map(id => [id, makeNode()]));
    map.get('gpu-pde-outer-bc').value = 'bathed';
    map.get('gpu-pde-flow').value = '3';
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
    // Opens on a perfused layout by default (not avascular)
    assert.equal(map.get('gpu-pde-case').value, 'swift-sacrificial-3x3');
    assert.ok(map.get('gpu-pde-flow-svg').children.length > 10);
    assert.ok(map.get('gpu-pde-metrics').children.length >= 7);
    assert.ok(map.get('gpu-pde-verif-table').children.length >= 6);
    assert.ok(map.get('gpu-pde-convergence-table').children.length >= 10);

    // Drag flow slider from 0 -> 5 in sealed mode and confirm output changes
    map.get('gpu-pde-outer-bc').value = 'sealed';
    map.get('gpu-pde-flow').value = '0';
    map.get('gpu-pde-flow').dispatch('input');
    const outSlow = map.get('gpu-pde-flow-value').textContent;
    map.get('gpu-pde-flow').value = '5';
    map.get('gpu-pde-flow').dispatch('input');
    const outFast = map.get('gpu-pde-flow-value').textContent;
    assert.notEqual(outSlow, outFast);
    assert.match(outFast, /1000 µL\/min/);

    // Non-finite and out-of-range slider values fall back or clamp and sync the input value
    map.get('gpu-pde-flow').value = 'not-a-number';
    map.get('gpu-pde-flow').dispatch('input');
    assert.equal(map.get('gpu-pde-flow').value, '3');
    assert.match(map.get('gpu-pde-flow-value').textContent, /50 µL\/min/);
    map.get('gpu-pde-flow').value = '999';
    map.get('gpu-pde-flow').dispatch('input');
    assert.equal(map.get('gpu-pde-flow').value, '5');

    // Dual-axis flow directions stay readable on the canvas while the aria label carries the full vector text
    map.get('gpu-pde-case').value = 'dual-interlaced-sheets';
    map.get('gpu-pde-case').dispatch('change');
    const pdeCtx = map.get('gpu-pde-canvas').getContext();
    const canvasTexts = pdeCtx.fillTextCalls;
    assert.ok(canvasTexts.includes('→ flow +x & +y'), JSON.stringify(canvasTexts));
    assert.ok(canvasTexts.every(text => !text.includes('(z=')));
    const flowBadgeRects = pdeCtx.fillRectCalls.filter(([x, y, , h]) => x === 6 && y === 6 && h === 16);
    assert.ok(flowBadgeRects.at(-1)[2] >= 100, `Expected wide flow badge backdrop, got ${JSON.stringify(flowBadgeRects.at(-1))}`);
    assert.match(
      map.get('gpu-pde-canvas').getAttribute('aria-label'),
      /Flow direction \+x \(z=\+0\.6mm\) & \+y \(z=-0\.6mm\)/,
    );

    // Topology fair constraints come from fixture data, and the Murray preset discloses the 0.05 tolerance
    const topoText = () => map.get('gpu-topo-metrics').children.map(tr => tr.children.map(c => c.textContent).join(': ')).join('\n');
    assert.match(topoText(), /4\.0 mm box · volume 3\.20 mm³ \(5\.0%\) · flow 250 µL\/min/);
    assert.match(topoText(), /Wall shear vs\. 10 dyn\/cm² cap/);
    map.get('gpu-topo-select').value = 'murray-bifurcation-tree';
    map.get('gpu-topo-select').dispatch('change');
    assert.match(topoText(), /10\.02 dyn\/cm² \(within 0\.05 dyn\/cm² numerical tolerance\)/);
    const topoSvgTexts = map.get('gpu-topo-svg').children.map(c => c.textContent).filter(Boolean).join('\n');
    assert.match(topoSvgTexts, /V=3\.2 mm³, Q=250 µL\/min/);
    assert.match(topoSvgTexts, /Red = inlet P>0 · Slate = P=0 boundary/);

    // Toggle 3D flow-network overlay preview
    map.get('gpu-topo-overlay-toggle').checked = true;
    map.get('gpu-topo-overlay-toggle').dispatch('change');
    assert.ok(Array.isArray(overlayUpdates.at(-1)) && overlayUpdates.at(-1).length >= 5);

    // Toggle opt-in surrogate comparison
    map.get('gpu-surrogate-compare').checked = true;
    map.get('gpu-surrogate-compare').dispatch('change');
    assert.equal(map.get('gpu-surrogate-panels').hidden, false);
    assert.ok(map.get('gpu-surrogate-metrics').children.length >= 4);
    map.get('gpu-surrogate-km').value = 'NaN';
    map.get('gpu-surrogate-km').dispatch('input');
    assert.equal(map.get('gpu-surrogate-km').value, '0');
    assert.match(map.get('gpu-surrogate-km-value').textContent, /^0 \(exact linear box-oxygen\)/);
    map.get('gpu-surrogate-km').value = '50';
    map.get('gpu-surrogate-km').dispatch('input');
    assert.equal(map.get('gpu-surrogate-km').value, '1');
    assert.equal(map.get('gpu-surrogate-km-value').textContent, '1.00');

    // Keyboard navigation on per-ink Monte Carlo SVG grid + switching ink
    const buttons = map.get('gpu-mc-svg').children.filter(c => c.getAttribute('role') === 'button');
    assert.equal(buttons.length, 63);
    buttons[0].dispatch('keydown', { key: 'Enter', preventDefault() {} });
    assert.match(map.get('gpu-mc-readout').children[0].children[1].textContent, /100 µm/);
    map.get('gpu-mc-ink').value = 'hypothetical-4pas';
    map.get('gpu-mc-ink').dispatch('change');
    assert.match(map.get('gpu-mc-readout').children[1].children[1].textContent, /4\.0 Pa/);

    // Dispose cleans listeners and clears overlay preview
    ui.dispose();
    assert.equal(overlayUpdates.at(-1), null);
    assert.equal(map.get('gpu-pde-case').listenerCount('change'), 0);
    assert.equal(map.get('gpu-pde-flow').listenerCount('input'), 0);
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


test('createGpuStudiesUI handles custom fixture values, tiny Monte Carlo axes, unknown ink ids, missing avascular controls, and partial verification counts', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const ids = [
      'gpu-studies-status', 'gpu-pde-case', 'gpu-pde-outer-bc', 'gpu-pde-flow', 'gpu-pde-flow-value',
      'gpu-pde-flow-svg', 'gpu-pde-canvas', 'gpu-pde-slice-caption', 'gpu-pde-metrics',
      'gpu-pde-verif-table', 'gpu-pde-convergence-table',
      'gpu-topo-select', 'gpu-topo-overlay-toggle', 'gpu-topo-svg', 'gpu-topo-trace-svg', 'gpu-topo-metrics',
      'gpu-mc-ink', 'gpu-mc-density', 'gpu-mc-threshold', 'gpu-mc-svg', 'gpu-mc-readout',
      'gpu-surrogate-compare', 'gpu-surrogate-axis', 'gpu-surrogate-km', 'gpu-surrogate-km-value',
      'gpu-surrogate-status', 'gpu-surrogate-panels', 'gpu-surrogate-pcg-canvas', 'gpu-surrogate-pred-canvas',
      'gpu-surrogate-diff-canvas', 'gpu-surrogate-metrics',
    ];
    const map = new Map(ids.map(id => [id, makeNode()]));
    map.get('gpu-pde-outer-bc').value = 'bathed';
    map.get('gpu-pde-flow').value = '3';
    map.get('gpu-surrogate-axis').value = 'z';
    map.get('gpu-surrogate-km').value = '0';

    const base = await loadGpuStudies({
      fetcher: async url => {
        const rel = url.slice(url.indexOf('assets/gpu-studies/'));
        return { ok: true, status: 200, json: async () => loadLocalJson(rel) };
      },
    });
    const pdeAtlas = structuredClone(base.pdeAtlas);
    pdeAtlas.coupledNonlinearAtlas.avascularControls = [];
    pdeAtlas.verificationBattery.check1_poiseuille_stokes.passed = false;
    const vascularTopologies = structuredClone(base.vascularTopologies);
    vascularTopologies.fairComparisonSpec = {
      ...vascularTopologies.fairComparisonSpec,
      constructWidthMm: 5.5,
      targetVolumeMm3: 7.5,
      lumenVolumePercent: 12.5,
      targetFlowUlPerMin: 333,
      shearCeilingDynCm2: 11,
    };
    const monteCarloAtlas = structuredClone(base.monteCarloAtlas);
    monteCarloAtlas.axes.diameterUm = monteCarloAtlas.axes.diameterUm.slice(0, 3);
    monteCarloAtlas.axes.pressureKpa = monteCarloAtlas.axes.pressureKpa.slice(0, 2);
    const ink = monteCarloAtlas.inks[0];
    const oldInkId = ink.id;
    for (const key of Object.keys(monteCarloAtlas.regimeMaps)) {
      if (!key.startsWith(`${oldInkId}|`)) continue;
      monteCarloAtlas.regimeMaps[key.replace(oldInkId, 'custom-bioink')] = monteCarloAtlas.regimeMaps[key];
      delete monteCarloAtlas.regimeMaps[key];
    }
    ink.id = 'custom-bioink';
    ink.label = 'Custom bioink blend (experimental)';

    const ui = createGpuStudiesUI({
      elements: id => map.get(id) ?? null,
      loader: async () => ({
        manifest: base.manifest,
        pdeAtlas,
        vascularTopologies,
        monteCarloAtlas,
        surrogate: base.surrogate,
      }),
      getFlowDrive: () => 0.6,
    });
    await ui.ready;

    const status = map.get('gpu-studies-status').textContent;
    assert.match(status, /6\/7 verification checks passed/);
    const pdeText = map.get('gpu-pde-metrics').children.map(tr => tr.children.map(c => c.textContent).join(': ')).join('\n');
    assert.match(pdeText, /No channels: — · Always full:/);
    assert.ok(!pdeText.includes('—%'));

    const topoText = map.get('gpu-topo-metrics').children.map(tr => tr.children.map(c => c.textContent).join(': ')).join('\n');
    assert.match(topoText, /5\.5 mm box · volume 3\.20 mm³ \(12\.5%\) · flow 250 µL\/min/);
    assert.match(topoText, /Wall shear vs\. 11 dyn\/cm² cap/);
    const topoSvgText = map.get('gpu-topo-svg').children.map(c => c.textContent).filter(Boolean).join('\n');
    assert.match(topoSvgText, /V=7\.5 mm³, Q=333 µL\/min/);

    const buttons = map.get('gpu-mc-svg').children.filter(c => c.getAttribute('role') === 'button');
    assert.equal(buttons.length, 6);
    const header = map.get('gpu-mc-svg').children[0].textContent;
    assert.match(header, /^Custom bioink blend · /);
    assert.ok(!header.includes('Hypothetical'));
    const readout = map.get('gpu-mc-readout').children.map(tr => tr.children.map(c => c.textContent).join(': ')).join('\n');
    assert.match(readout, new RegExp(`Nozzle ${monteCarloAtlas.axes.diameterUm[2]} µm × Pressure ${monteCarloAtlas.axes.pressureKpa[1]} kPa`));
    ui.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('createGpuStudiesUI renders the 5th outside-tool SimVascular/svVascularize comparison card, switches cases & outer BCs, and cleans listeners on dispose', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const ids = [
      'gpu-studies-status',
      'gpu-svv-status', 'gpu-svv-case', 'gpu-svv-outer-bc', 'gpu-svv-svg',
      'gpu-svv-canvas', 'gpu-svv-slice-caption', 'gpu-svv-table', 'gpu-svv-note',
    ];
    const map = new Map(ids.map(id => [id, makeNode()]));
    map.get('gpu-svv-outer-bc').value = 'bathed';

    const ui = createGpuStudiesUI({
      elements: id => map.get(id) ?? null,
      loader: () => loadGpuStudies({
        fetcher: async url => {
          const rel = url.slice(url.indexOf('assets/gpu-studies/'));
          return { ok: true, status: 200, json: async () => loadLocalJson(rel) };
        },
      }),
      externalLoader: async () => loadLocalJson('assets/gpu-studies/svvascularize-benchmark.json'),
    });

    await ui.ready;
    assert.match(map.get('gpu-svv-status').textContent, /SimVascular\/svVascularize.*0\.0\.58/);
    assert.equal(map.get('gpu-svv-case').children.length, 2);
    assert.equal(map.get('gpu-svv-case').value, 'svv-forest-8-terminals');
    assert.equal(map.get('gpu-svv-table').children.length, 6);
    assert.ok(map.get('gpu-svv-svg').children.length > 180);
    assert.match(map.get('gpu-svv-note').textContent, /0\.07405 mm³/);
    assert.match(map.get('gpu-svv-note').textContent, /3\.676 dyn\/cm²/);

    // Switch to 14-terminal forest and sealed outer walls
    map.get('gpu-svv-case').value = 'svv-forest-14-terminals';
    map.get('gpu-svv-case').dispatch('change');
    map.get('gpu-svv-outer-bc').value = 'sealed';
    map.get('gpu-svv-outer-bc').dispatch('change');
    assert.match(map.get('gpu-svv-note').textContent, /0\.12394 mm³/);
    assert.match(map.get('gpu-svv-note').textContent, /4\.608 dyn\/cm²/);
    assert.match(map.get('gpu-svv-slice-caption').textContent, /sealed/);
    assert.ok(map.get('gpu-svv-svg').children.length > 320);

    ui.dispose();
    assert.equal(map.get('gpu-svv-case').listenerCount('change'), 0);
    assert.equal(map.get('gpu-svv-outer-bc').listenerCount('change'), 0);
  } finally {
    globalThis.document = prevDoc;
  }
});
