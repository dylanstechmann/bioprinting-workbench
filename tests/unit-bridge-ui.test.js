import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createUnitBridgeUI } from '../src/unit-bridge-ui.js';
import { UNIT_PRESETS } from '../src/unit-bridge.js';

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
    'demand', 'oxygen3d-demand',
    'slab-unit-preset', 'slab-unit-L', 'slab-unit-density', 'slab-unit-ocr', 'slab-unit-apply-q',
    'slab-unit-status', 'slab-unit-readout', 'box3d-unit-readout',
    'spacing-phys', 'layers-phys', 'population-phys', 'perfusion-phys', 'flow-phys-readout',
  ];
  const map = new Map(ids.map(id => [id, makeNode()]));
  map.get('demand').value = '1';
  map.get('oxygen3d-demand').value = '1';
  return { map, $: id => map.get(id) ?? null };
}

test('createUnitBridgeUI syncs real units, downgrades edited literature presets to hypothetical-controls, normalizes clamps on change, and keeps single listener ownership', () => {
  const prevDoc = globalThis.document;
  globalThis.document = makeFakeDocument();
  try {
    const { map, $ } = makeFixture();
    let appliedDemand = null;
    let unitChanges = 0;
    let flowState = { enabled: true, pressureDrive: 0.6, branchResistances: [1, 1, 1] };

    const ui = createUnitBridgeUI({
      elements: $,
      getSlabDemand: () => Number(map.get('demand').value),
      setSlabDemand: q => { appliedDemand = q; map.get('demand').value = String(q); },
      getBox3DDemand: () => {
        const raw = map.get('oxygen3d-demand').value;
        return raw.trim() === '' ? NaN : Number(raw);
      },
      getStoryboardParameters: () => ({ spacing: 0.36, layers: 6, population: 0.6, perfusion: 0.6, channels: true }),
      getFlowState: () => flowState,
      onUnitContextChange: () => { unitChanges++; },
    });

    // Presets populated; no silent mutation of #demand; zero duplicate listeners on #demand or #oxygen3d-demand
    assert.equal(map.get('slab-unit-preset').children.length, UNIT_PRESETS.length);
    assert.equal(appliedDemand, null);
    assert.equal(map.get('demand').listenerCount('input'), 0);
    assert.equal(map.get('oxygen3d-demand').listenerCount('input'), 0);
    assert.equal(map.get('oxygen3d-demand').listenerCount('change'), 0);
    assert.equal(ui.diagnostics().parameterOrigin, 'hypothetical-controls');
    assert.equal(ui.diagnostics().edited, false);

    // Switch to Carroll 2021 chondrocyte preset (sourced-primary-literature, q ~ 1.589)
    map.get('slab-unit-preset').value = 'carroll-2021-cc-20m';
    map.get('slab-unit-preset').dispatch('change');
    assert.equal(appliedDemand, null);
    assert.equal(unitChanges, 1);
    assert.equal(ui.diagnostics().parameterOrigin, 'sourced-primary-literature');
    assert.equal(ui.diagnostics().edited, false);
    assert.match(collectText(map.get('slab-unit-readout')), /sourced-primary-literature/);
    assert.match(map.get('slab-unit-status').textContent, /Selected physical preset/);

    // Explicit click applies exact q = 1.59
    map.get('slab-unit-apply-q').dispatch('click');
    assert.equal(appliedDemand, 1.59);
    assert.match(map.get('slab-unit-status').textContent, /Applied q = 1\.59/);

    // Editing ANY physical field downgrades parameterOrigin to hypothetical-controls + (edited) label
    map.get('slab-unit-ocr').value = '25';
    map.get('slab-unit-ocr').dispatch('input');
    const editedCtx = ui.getActiveUnitContext();
    assert.equal(editedCtx.parameterOrigin, 'hypothetical-controls');
    assert.equal(editedCtx.edited, true);
    assert.equal(editedCtx.presetId, 'carroll-2021-cc-20m-edited');
    assert.match(editedCtx.label, /\(edited\)$/);
    assert.match(collectText(map.get('slab-unit-readout')), /hypothetical-controls/);
    assert.match(map.get('box3d-unit-readout').textContent, /hypothetical-controls, edited/);

    // Subtle density edit (20 -> 20.01) ALSO downgrades parameterOrigin to hypothetical-controls
    map.get('slab-unit-preset').value = 'carroll-2021-cc-20m';
    map.get('slab-unit-preset').dispatch('change');
    assert.equal(ui.getActiveUnitContext().parameterOrigin, 'sourced-primary-literature');
    map.get('slab-unit-density').value = '20.01';
    map.get('slab-unit-density').dispatch('input');
    assert.equal(ui.getActiveUnitContext().edited, true);
    assert.equal(ui.getActiveUnitContext().parameterOrigin, 'hypothetical-controls');

    // Out-of-ceiling input clamps to aligned HTML max (OCR max=500, density max=1000) and normalizes back on change
    map.get('slab-unit-ocr').value = '9999';
    map.get('slab-unit-ocr').dispatch('change');
    assert.equal(map.get('slab-unit-ocr').value, '500');
    assert.equal(ui.getActiveUnitContext().ocrAmolPerCellS, 500);
    map.get('slab-unit-density').value = '5000';
    map.get('slab-unit-density').dispatch('change');
    assert.equal(map.get('slab-unit-density').value, '1000');
    assert.equal(ui.getActiveUnitContext().cellDensityPerMl, 1e9);

    // Clearing density or OCR to "" falls back to preset instead of coercing to 0
    map.get('slab-unit-preset').value = 'carroll-2021-cc-20m';
    map.get('slab-unit-preset').dispatch('change');
    map.get('slab-unit-density').value = '';
    map.get('slab-unit-density').dispatch('input');
    assert.match(collectText(map.get('slab-unit-readout')), /density fallback/);
    assert.ok(!collectText(map.get('slab-unit-readout')).includes('q = 0.000'));

    // Explicit "0" density IS valid acellular input
    map.get('slab-unit-density').value = '0';
    map.get('slab-unit-density').dispatch('input');
    assert.match(collectText(map.get('slab-unit-readout')), /q = 0\.000/);

    // SWIFT preset clamps apply-q strictly to 2.00
    map.get('slab-unit-preset').value = 'swift-2019-eb-control';
    map.get('slab-unit-preset').dispatch('change');
    map.get('slab-unit-apply-q').dispatch('click');
    assert.equal(appliedDemand, 2);

    // Refreshing box3d units handles empty and out-of-domain demand cleanly
    map.get('oxygen3d-demand').value = '';
    ui.refreshBox3DUnits();
    assert.match(map.get('box3d-unit-readout').textContent, /Enter a nonnegative 3D box demand q/);
    map.get('oxygen3d-demand').value = '5';
    ui.refreshBox3DUnits();
    assert.match(map.get('box3d-unit-readout').textContent, /outside \[0, 2\] box domain/);

    // Ohm's law #flow-phys-readout updates consistently when branch resistances increase
    const flowBefore = map.get('flow-phys-readout').textContent;
    flowState = { enabled: true, pressureDrive: 0.6, branchResistances: [10, 10, 10] };
    ui.refreshStoryboardUnits();
    const flowAfter = map.get('flow-phys-readout').textContent;
    assert.notEqual(flowBefore, flowAfter);
    assert.match(flowAfter, /Ohm's law ΔP\/R_eq/);

    // Invalid negative L normalizes visible input back to preset on change and restores preset status when edit is reverted
    map.get('slab-unit-preset').value = 'carroll-2021-cc-20m';
    map.get('slab-unit-preset').dispatch('change');
    map.get('slab-unit-L').value = '2.5';
    map.get('slab-unit-L').dispatch('change');
    assert.match(map.get('slab-unit-status').textContent, /Custom physical values active/);
    map.get('slab-unit-L').value = '-5';
    map.get('slab-unit-L').dispatch('change');
    assert.equal(map.get('slab-unit-L').value, '1.5', 'invalid negative L must reset visible input to preset on commit');
    assert.match(map.get('slab-unit-status').textContent, /Preset values restored/);

    // Dispose cleans all listeners
    ui.dispose();
    for (const id of ['slab-unit-preset', 'slab-unit-L', 'slab-unit-density', 'slab-unit-ocr', 'slab-unit-apply-q']) {
      assert.equal(map.get(id).listenerCount('change'), 0);
      assert.equal(map.get(id).listenerCount('input'), 0);
      assert.equal(map.get(id).listenerCount('click'), 0);
    }
  } finally {
    globalThis.document = prevDoc;
  }
});

test('src/unit-bridge-ui.js has zero innerHTML and index.html aligns step="any" on #slab-unit-L, #slab-unit-density, and #slab-unit-ocr', () => {
  const src = readFileSync(new URL('../src/unit-bridge-ui.js', import.meta.url), 'utf8');
  assert.ok(!/\.innerHTML\b|insertAdjacentHTML\b/.test(src));
  assert.ok(!/from\s+['"]node:|import\s*\(\s*['"]node:/.test(src));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="demand"[^>]*step="0\.01"/);
  assert.match(html, /id="slab-unit-L"[^>]*step="any"/);
  assert.match(html, /id="slab-unit-density"[^>]*step="any"/);
  assert.match(html, /id="slab-unit-ocr"[^>]*step="any"/);
});
