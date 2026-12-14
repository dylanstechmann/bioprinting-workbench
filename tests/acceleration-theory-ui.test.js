import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpansionTheoryUI } from '../src/acceleration-theory-ui.js';
import { createCellLearningUI } from '../src/cell-learning-ui.js';
import { defaultLearningState, validateLearningState } from '../src/cell-division.js';

function harness() {
  const nodes = new Map();
  const make = tag => {
    const el = {
      tagName: tag, children: [], textContent: '', value: '', className: '', type: '', checked: false, disabled: false, _id: '', href: '', target: '', rel: '', listeners: {},
      append(...items) { for (const i of items) this.children.push(i); },
      replaceChildren(...items) { this.children = [...items]; },
      addEventListener(type, fn) { this.listeners[type] = fn; },
      removeEventListener(type) { delete this.listeners[type]; },
      setAttribute() {},
    };
    Object.defineProperty(el, 'id', { get() { return this._id; }, set(v) { this._id = v; if (v) nodes.set(v, this); } });
    return el;
  };
  globalThis.document = { createElement: make };
  const $ = id => { if (!nodes.has(id)) nodes.set(id, make('div')); return nodes.get(id); };
  return { $ };
}

test('expansion UI renders mechanisms, keeps the instability lever unselectable and proposes patches', () => {
  const { $ } = harness();
  let patch = null;
  const ui = createExpansionTheoryUI({ elements: $, onStateChange: p => { patch = p; } });
  const state = defaultLearningState();
  ui.render(state);
  assert.equal($('expansion-mechanisms').children.length, 6);
  assert.ok($('expansion-result').textContent.includes('enter starting cells'));
  assert.ok($('expansion-result').textContent.includes('Simulation theory only'));
  assert.equal($('expansion-mech-transformed-variant-selection').disabled, true);
  assert.ok($('expansion-mechanisms').children.some(card => JSON.stringify(card.children).includes('TP53-mutant subpopulations')));
  $('expansion-start').value = '1000000';
  $('expansion-target').value = '1000000000000';
  $('expansion-doubling').value = '24';
  $('expansion-mech-attrition-rescue').checked = true;
  $('expansion-mech-attrition-rescue').listeners.change();
  assert.deepEqual(patch.expansionTheory, { startCells: 1e6, targetCells: 1e12, doublingHours: 24, overheadHours: null, splitRatio: null, attritionFraction: null, attritionRescuedFraction: null, mediumPdtMultiplier: null, forkCycleMultiplier: null, selectedMechanismIds: ['attrition-rescue'] });
  assert.ok($('expansion-status').textContent.includes('Hypothetical arithmetic only'));
  const accepted = validateLearningState({ ...state, expansionTheory: patch.expansionTheory });
  ui.render(accepted);
  assert.ok($('expansion-result').textContent.includes('Doublings needed'));
  assert.ok($('expansion-result').textContent.includes('No attrition cost modeled'));
  assert.ok($('expansion-result').textContent.includes('No organ-production timeline'));
  // invalid proposal retained: previous inputs re-render after the parent rejects
  ui.render(accepted);
  const handler = $('expansion-fork').listeners.change;
  ui.dispose();
  handler();
  assert.equal(patch.expansionTheory.doublingHours, 24);
  ui.dispose();
});

test('expansion UI requires its state-change callback', () => {
  const { $ } = harness();
  assert.throws(() => createExpansionTheoryUI({ elements: $ }));
});

test('unchecking a mechanism with entered parameter clears the parameter cleanly and active card displays validation errors', () => {
  const { $ } = harness();
  globalThis.document.createElementNS = globalThis.document.createElement;
  const learning = createCellLearningUI({ elements: $ });
  // Check medium-formulation and enter a multiplier
  $('expansion-mech-medium-formulation').checked = true;
  $('expansion-mech-medium-formulation').listeners.change();
  $('expansion-medium').value = '0.9';
  $('expansion-medium').listeners.change();
  assert.equal(learning.getState().expansionTheory.mediumPdtMultiplier, 0.9);
  assert.deepEqual(learning.getState().expansionTheory.selectedMechanismIds, ['medium-formulation']);
  // Unchecking the checkbox must clear mediumPdtMultiplier and stay unchecked (no snap-back trap)
  $('expansion-mech-medium-formulation').checked = false;
  $('expansion-mech-medium-formulation').listeners.change();
  assert.equal($('expansion-mech-medium-formulation').checked, false);
  assert.equal($('expansion-medium').value, '');
  assert.equal(learning.getState().expansionTheory.mediumPdtMultiplier, null);
  assert.deepEqual(learning.getState().expansionTheory.selectedMechanismIds, []);
  // Typing a multiplier while unchecked fails validation and shows the error on #expansion-status (never optimistic "proposed")
  $('expansion-medium').value = '0.9';
  $('expansion-medium').listeners.change();
  assert.match($('expansion-status').textContent, /Previous inputs retained/i);
  assert.match($('expansion-status').textContent, /medium-formulation/i);
  assert.equal($('expansion-medium').value, '');
  // Invalid research horizon reports on Card 14 (#learning-horizon-status)
  $('learning-horizon').value = '999';
  $('learning-horizon').listeners.change();
  assert.match($('learning-horizon-status').textContent, /Previous inputs retained/i);
  learning.dispose();
  // Re-initializing does not duplicate mounted cards
  const learning2 = createCellLearningUI({ elements: $ });
  assert.equal($('expansion-mechanisms').children.length, 6);
  learning2.dispose();
});