import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getScenarioPresets,
  getScenarioPreset,
  buildPresetScenario,
  validateScenarioPresets,
  PRESET_GALLERY_NOTICE,
} from '../src/scenario-presets.js';
import { createScenarioPresetsUI } from '../src/scenario-presets-ui.js';
import { SCENARIO_SCHEMA, parseScenario, serializeScenario } from '../src/scenario.js';
import { evaluateNozzleShear } from '../src/nozzle-shear.js';
import { evaluateVascularSupply } from '../src/vascular-supply.js';

test('all synthetic scenario presets validate and roundtrip cleanly under schema /13', () => {
  const summary = validateScenarioPresets();
  const presets = getScenarioPresets();
  assert.equal(summary.length, presets.length);
  assert.ok(presets.length >= 4);

  for (const preset of presets) {
    assert.equal(getScenarioPreset(preset.id).title, preset.title);
    const scenario = buildPresetScenario(preset.id);
    assert.equal(scenario.schema, SCENARIO_SCHEMA);
    const roundtrip = parseScenario(serializeScenario(scenario));
    assert.deepEqual(roundtrip.scenario, scenario);
    assert.deepEqual(roundtrip.warnings, []);
    assert.equal(roundtrip.migratedFrom, null);
  }

  // Domain check: High-Shear preset actually enters the >10 kPa restated band
  const highShear = buildPresetScenario('high-shear-narrow-nozzle');
  const shearEval = evaluateNozzleShear(highShear.analyses.nozzleShear.settings);
  assert.equal(shearEval.band, 'high-per-restated-bands');

  // Domain check: Thick-Construct Oxygen Wall preset pushes Krogh critical radius tight
  const oxygenWall = buildPresetScenario('thick-construct-oxygen-wall');
  const kroghEval = evaluateVascularSupply(oxygenWall.analyses.vascularSupply);
  assert.ok(kroghEval.computed.kroghCriticalRadiusUm !== null && kroghEval.computed.kroghCriticalRadiusUm < 200);

  // Domain check: Treedome showcase switches environment to treedome
  const treedome = buildPresetScenario('treedome-showcase');
  assert.equal(treedome.view.environment, 'treedome');

  assert.throws(() => buildPresetScenario('unknown-preset'), RangeError);
  assert.throws(() => getScenarioPreset('unknown-preset'), RangeError);
});

test('scenario presets UI renders buttons, applies validated scenarios, and disposes cleanly', () => {
  const prevDoc = globalThis.document;
  const byId = new Map();
  const make = tag => ({
    tagName: tag, children: [], attrs: {}, dataset: {}, listeners: new Map(), textContent: '', className: '', type: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = [...items]; },
    addEventListener(name, fn) { this.listeners.set(name, fn); },
    removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); },
  });
  globalThis.document = { createElement: make };
  const $ = id => { if (!byId.has(id)) byId.set(id, make('div')); return byId.get(id); };
  try {
    const applied = [];
    const ui = createScenarioPresetsUI({
      elements: $,
      onApplyScenario: (scenario, preset) => applied.push({ id: preset.id, schema: scenario.schema }),
    });
    assert.equal($('preset-status').textContent, PRESET_GALLERY_NOTICE);
    const cards = $('preset-gallery-list').children;
    assert.equal(cards.length, getScenarioPresets().length);

    // Click the second preset button
    const secondBtn = cards[1].children.find(c => c.tagName === 'button');
    secondBtn.listeners.get('click')();
    assert.equal(applied.length, 1);
    assert.equal(applied[0].schema, SCENARIO_SCHEMA);
    assert.equal(ui.getActivePresetId(), secondBtn.dataset.presetId);
    assert.equal(secondBtn.attrs['aria-pressed'], 'true');

    ui.clearActive();
    assert.equal(ui.getActivePresetId(), null);
    assert.equal(secondBtn.attrs['aria-pressed'], 'false');

    ui.dispose();
    assert.equal(secondBtn.listeners.size, 0);
  } finally {
    globalThis.document = prevDoc;
  }
});
