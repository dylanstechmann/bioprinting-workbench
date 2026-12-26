import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShearTradeoffGrid,
  buildKroghTradeoffGrid,
  previewShearPoint,
  previewKroghPoint,
  classifyKroghBand,
  TRADEOFF_NOTICES,
} from '../src/tradeoff-explorer.js';
import { createTradeoffExplorerUI } from '../src/tradeoff-explorer-ui.js';
import { evaluateNozzleShear, NOZZLE_SHEAR_DEFAULTS } from '../src/nozzle-shear.js';
import { evaluateVascularSupply, defaultVascularSupply } from '../src/vascular-supply.js';

function makeFakeDom() {
  const byId = new Map();
  const make = tag => {
    const el = {
      tagName: tag, children: [], attrs: {}, listeners: new Map(),
      textContent: '', value: '', disabled: false, className: '', focused: false,
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = [...items]; },
      addEventListener(name, fn) {
        if (!this.listeners.has(name)) this.listeners.set(name, new Set());
        this.listeners.get(name).add(fn);
      },
      removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); },
      focus() { this.focused = true; },
    };
    return el;
  };
  const doc = {
    createElement: tag => make(tag),
    createElementNS: (_ns, tag) => make(tag),
  };
  const $ = id => {
    if (!byId.has(id)) byId.set(id, make(id.includes('svg') ? 'svg' : 'div'));
    return byId.get(id);
  };
  return { doc, $, byId };
}

test('tradeoff grid cells maintain exact direct-call identity with nozzle-shear and vascular-supply', () => {
  const cellinkGrid = buildShearTradeoffGrid({ viscosityMode: 'cited-cellink-fit' });
  assert.equal(cellinkGrid.cells.length, cellinkGrid.diametersUm.length * cellinkGrid.flowsMm3PerS.length);
  assert.ok(cellinkGrid.nonLaminarCount > 0, 'narrow high-flow shear-thinning corner flags Re > 2300');
  for (const cell of cellinkGrid.cells.slice(0, 12)) {
    const direct = evaluateNozzleShear({
      diameterUm: cell.diameterUm,
      flowMm3PerS: cell.flowMm3PerS,
      viscosityMode: 'cited-cellink-fit',
      viscosityPas: 1,
    });
    assert.equal(cell.wallShearStressPa, direct.wallShearStressPa);
    assert.equal(cell.reynoldsNumber, direct.reynoldsNumber);
    assert.equal(cell.laminarAssumptionHolds, direct.laminarAssumptionHolds);
    assert.equal(cell.band, direct.band);
  }
  const constGrid = buildShearTradeoffGrid({ viscosityMode: 'hypothetical-constant', viscosityPas: 1 });
  assert.ok(constGrid.cells.some(c => c.band === 'high-per-restated-bands'));

  const kroghGrid = buildKroghTradeoffGrid();
  assert.equal(kroghGrid.cells.length, kroghGrid.channelRadiiUm.length * kroghGrid.consumptionsMolPerM3S.length);
  assert.ok(kroghGrid.withinCitedBandCount > 0, 'default Krogh grid crosses the cited 100-200 um teaching band');
  for (const cell of kroghGrid.cells.slice(0, 12)) {
    const direct = evaluateVascularSupply({
      settings: {
        diffusivityD_m2PerS: kroghGrid.diffusivityD_m2PerS,
        inletC0_molPerM3: kroghGrid.inletC0_molPerM3,
        channelRadiusUm: cell.channelRadiusUm,
        consumptionM_molPerM3S: cell.consumptionM_molPerM3S,
      },
      parameterOrigin: 'hypothetical-controls',
    });
    assert.equal(cell.kroghCriticalRadiusUm, direct.computed.kroghCriticalRadiusUm);
    assert.equal(cell.channelSpacingUm, direct.computed.channelSpacingUm);
  }
});

test('tradeoff previews reject invalid inputs and declare zero mutation and zero coupling', () => {
  const s = previewShearPoint({ diameterUm: 200, flowMm3PerS: 10, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 });
  assert.equal(s.mutatesScenario, false);
  assert.equal(s.coupledToOtherModel, false);
  const k = previewKroghPoint({ diffusivityD_m2PerS: 2e-9, consumptionM_molPerM3S: 1e-2, inletC0_molPerM3: 0.13, channelRadiusUm: 100 });
  assert.equal(k.mutatesScenario, false);
  assert.equal(k.coupledToOtherModel, false);
  assert.equal(classifyKroghBand(null), 'not-limiting-at-scale');
  assert.equal(classifyKroghBand(90), 'below-cited-band');
  assert.equal(classifyKroghBand(150), 'inside-cited-100-200-band');
  assert.equal(classifyKroghBand(300), 'moderate-above-band');
  assert.equal(classifyKroghBand(800), 'wide-above-band');
  assert.throws(() => buildShearTradeoffGrid({ diametersUm: [400, 200] }), RangeError);
  assert.throws(() => buildKroghTradeoffGrid({ channelRadiiUm: [5] }), RangeError);
  assert.throws(() => previewShearPoint({ diameterUm: 200, flowMm3PerS: 10, viscosityMode: 'cited-cellink-fit', viscosityPas: 1, extra: 1 }), TypeError);
  assert.ok(TRADEOFF_NOTICES.some(n => /never coupled/i.test(n)));
});

test('tradeoff explorer UI previews clicked/keyboard cells without mutating live model state and cleans up on dispose', () => {
  const prevDoc = globalThis.document;
  const { doc, $ } = makeFakeDom();
  globalThis.document = doc;
  try {
    const liveNozzle = { settings: { ...NOZZLE_SHEAR_DEFAULTS }, parameterOrigin: 'cited-fit-application' };
    const liveVascular = defaultVascularSupply();
    const beforeNozzle = JSON.stringify(liveNozzle);
    const beforeVascular = JSON.stringify(liveVascular);

    const ui = createTradeoffExplorerUI({
      elements: $,
      getNozzleState: () => structuredClone(liveNozzle),
      getVascularState: () => structuredClone(liveVascular),
    });

    const shearSvg = $('tradeoff-shear-svg');
    assert.equal(shearSvg.attrs.role, 'group');
    assert.equal($('tradeoff-krogh-svg').attrs.role, 'group');
    const shearCells = shearSvg.children.filter(c => c.attrs.class === 'tradeoff-cell');
    assert.equal(shearCells.length, 63);
    assert.ok(shearCells.every(c => c.attrs.tabindex === '0' && c.attrs.role === 'button'));

    // Activate first shear cell via Enter -> previews AND restores focus on the rebuilt cell
    const firstShear = shearCells[0];
    [...firstShear.listeners.get('keydown')][0]({ key: 'Enter', preventDefault() {} });
    assert.equal(ui.getPreviewState().selectedShear.settings.diameterUm, Number(firstShear.attrs['data-diameter']));
    assert.match($('tradeoff-status').textContent, /Scenario controls untouched/);
    assert.equal(JSON.stringify(liveNozzle), beforeNozzle);
    const rebuiltFirstShear = $('tradeoff-shear-svg').children.filter(c => c.attrs.class === 'tradeoff-cell')[0];
    assert.equal(rebuiltFirstShear.focused, true, 'Enter activation must restore focus to the activated shear cell');

    // Small nonzero Reynolds numbers must not round misleadingly to "Re = 0.0"
    const shearReadoutText = $('tradeoff-shear-readout').children
      .flatMap(tr => tr.children.map(td => td.textContent))
      .join(' ');
    assert.doesNotMatch(shearReadoutText, /Re = 0\.0\b/);

    // ArrowRight & ArrowUp move keyboard focus across the 2D shear grid
    const afterEnterShearCells = $('tradeoff-shear-svg').children.filter(c => c.attrs.class === 'tradeoff-cell');
    [...afterEnterShearCells[0].listeners.get('keydown')][0]({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(afterEnterShearCells[1].focused, true, 'ArrowRight moves to next diameter column');
    [...afterEnterShearCells[0].listeners.get('keydown')][0]({ key: 'ArrowUp', preventDefault() {} });
    assert.equal(afterEnterShearCells[9].focused, true, 'ArrowUp moves to higher flow row');

    // Activate a Krogh cell via keyboard Space (keydown preventDefault + keyup trigger) and verify focus restoration
    const kroghCells = $('tradeoff-krogh-svg').children.filter(c => c.attrs.class === 'tradeoff-cell');
    assert.equal(kroghCells.length, 63);
    let prevented = false;
    [...kroghCells[10].listeners.get('keydown')][0]({ key: ' ', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    [...kroghCells[10].listeners.get('keyup')][0]({ key: ' ' });
    assert.equal(ui.getPreviewState().selectedKrogh.settings.channelRadiusUm, Number(kroghCells[10].attrs['data-radius']));
    const rebuiltKrogh10 = $('tradeoff-krogh-svg').children.filter(c => c.attrs.class === 'tradeoff-cell')[10];
    assert.equal(rebuiltKrogh10.focused, true, 'Space activation must restore focus to the activated Krogh cell');
    assert.equal(JSON.stringify(liveVascular), beforeVascular);

    // Reject invalid explorer viscosity cleanly
    $('tradeoff-viscosity-mode').value = 'hypothetical-constant';
    [...$('tradeoff-viscosity-mode').listeners.get('change')][0]();
    $('tradeoff-viscosity-pas').value = '999';
    [...$('tradeoff-viscosity-pas').listeners.get('change')][0]();
    assert.match($('tradeoff-status').textContent, /Previous value retained/);

    // Reset clears previews
    [...$('tradeoff-clear').listeners.get('click')][0]();
    assert.equal(ui.getPreviewState().selectedShear, null);
    assert.equal(ui.getPreviewState().selectedKrogh, null);

    // Dispose detaches all listeners cleanly
    const currentShearCells = $('tradeoff-shear-svg').children.filter(c => c.attrs.class === 'tradeoff-cell');
    ui.dispose();
    assert.ok(currentShearCells.every(c => (c.listeners.get('click')?.size ?? 0) === 0));
    assert.equal($('tradeoff-clear').listeners.get('click')?.size ?? 0, 0);
  } finally {
    globalThis.document = prevDoc;
  }
});
