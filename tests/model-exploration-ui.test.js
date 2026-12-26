import test from 'node:test';
import assert from 'node:assert/strict';
import { createModelExplorationUI } from '../src/model-exploration-ui.js';

function stubEnv() {
  const make = () => ({
    children: [], value: '', textContent: '', disabled: false, listeners: new Map(),
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    addEventListener(name, fn) { this.listeners.set(name, fn); },
    removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); },
  });
  const nodes = new Map();
  return { $: id => { if (!nodes.has(id)) nodes.set(id, make()); return nodes.get(id); }, nodes };
}

test('the exploration UI runs, cancels and keeps the last result separate from pending work', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: make => ({ children: [], textContent: '', append(...n) { this.children.push(...n); } }) };
  const calls = { cancelled: 0, run: null };
  const client = {
    async run(spec, { onProgress } = {}) {
      calls.run = spec;
      onProgress({ completed: 1, failed: 0, total: 2 });
      return {
        status: 'partial',
        points: [
          { index: 0, values: { demand: 0 }, status: 'succeeded', run: { quantities: { center: { value: 1, unit: '1' } } }, error: null },
          { index: 1, values: { demand: 1 }, status: 'failed', run: null, error: 'boom' },
        ],
        summary: { ranges: [{ path: 'center', unit: '1', min: 1, max: 1, count: 1 }], sensitivities: [], notice: 'No probability, causal effect, viability or efficacy claim.' },
      };
    },
    cancel() { calls.cancelled++; },
  };
  try {
    $('sweep-axis').value = 'demand';
    $('sweep-values').value = '0, 1';
    const ui = createModelExplorationUI({
      elements: $,
      client,
      getInputs: () => ({ modelId: 'slab-oxygen', baseInputs: { demand: 1, points: 21 } }),
    });
    assert.equal(ui.getLastResult(), null);
    await $('sweep-run').listeners.get('click')();
    assert.equal(calls.run.modelId, 'slab-oxygen');
    assert.deepEqual(calls.run.axes, [{ path: 'demand', values: [0, 1] }]);
    assert.match($('sweep-status').textContent, /partial: 2 points/);
    assert.equal($('sweep-results').children.length, 2);
    assert.ok(ui.getLastResult());
    $('sweep-cancel').listeners.get('click')();
    assert.equal(calls.cancelled, 1);
    assert.match($('sweep-status').textContent, /No scenario values were changed/);
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});

test('the exploration UI drives registered models, two axes and bounded comparison', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => ({ children: [], textContent: '', value: '', append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = n; } }) };
  const calls = { runs: [] };
  const makeResult = (demandOffset, status = 'succeeded') => ({
    status: 'succeeded',
    points: [
      { index: 0, values: { demand: 0 }, status, run: { quantities: { center: { value: 1 + demandOffset, unit: '1' } } }, error: null },
      { index: 1, values: { demand: 1 }, status, run: { quantities: { center: { value: 0.5 + demandOffset, unit: '1' } } }, error: null },
    ],
    summary: { ranges: [{ path: 'center', unit: '1', min: 0.5, max: 1, count: 2 }], sensitivities: [], notice: 'No probability, causal effect, viability or efficacy claim.' },
  });
  const client = {
    async run(spec) {
      calls.runs.push(spec);
      return { spec, ...makeResult(calls.runs.length === 1 ? 0 : 0.1) };
    },
    cancel() {},
  };
  try {
    $('sweep-model').value = 'slab-oxygen';
    $('sweep-axis').value = 'demand';
    $('sweep-values').value = '0, 1';
    const ui = createModelExplorationUI({
      elements: $,
      client,
      getInputs: () => ({ modelId: $('sweep-model').value, baseInputs: { demand: 1, points: 21 } }),
    });
    // Registered sweep-capable models populate the model selector; numeric axes populate both axis selectors.
    assert.equal($('sweep-model').children.length, 6);
    assert.ok($('sweep-axis').children.length >= 2);
    assert.ok($('sweep-axis2').children.length >= 1);
    await $('sweep-run').listeners.get('click')();
    assert.deepEqual(calls.runs[0].axes, [{ path: 'demand', values: [0, 1] }]);
    // Two-axis specs assemble when the second axis is selected.
    $('sweep-axis2').value = 'points';
    $('sweep-values2').value = '21, 41';
    await $('sweep-run').listeners.get('click')();
    assert.deepEqual(calls.runs[1].axes, [{ path: 'demand', values: [0, 1] }, { path: 'points', values: [21, 41] }]);
    await $('sweep-run').listeners.get('click')();
    assert.deepEqual(calls.runs[2].axes, [{ path: 'demand', values: [0, 1] }, { path: 'points', values: [21, 41] }]);
    // Retained runs compare side by side without touching scenario state.
    assert.equal($('sweep-compare-a').children.length, 3);
    assert.equal($('sweep-compare-b').children.length, 3);
    await $('sweep-compare-run').listeners.get('click')();
    assert.match($('sweep-status').textContent, /same-unit rows/);
    assert.ok($('sweep-compare').children.length > 0);
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});

test('the exploration UI reports models without numeric axes instead of inventing them', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => ({ children: [], textContent: '', value: '', append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = n; } }) };
  try {
    $('sweep-model').value = 'flow-resistance';
    const ui = createModelExplorationUI({
      elements: $,
      client: { async run() { throw new Error('should not run'); }, cancel() {} },
      getInputs: () => ({ modelId: $('sweep-model').value, baseInputs: { network: { model: 'dimensionless-linear-resistance-network', nodes: [], edges: [] } } }),
    });
    $('sweep-model').listeners.get('change')();
    assert.equal($('sweep-axis').children.length, 0);
    assert.match($('sweep-status').textContent, /no registered numeric axes/i);
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});

test('the exploration UI surfaces spec errors without touching results', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => ({ children: [], textContent: '', append() {} }) };
  try {
    $('sweep-axis').value = 'ghost';
    $('sweep-values').value = '1';
    const ui = createModelExplorationUI({
      elements: $,
      client: { async run() { throw new Error('should not run'); }, cancel() {} },
      getInputs: () => ({ modelId: 'slab-oxygen', baseInputs: { demand: 1, points: 21 } }),
    });
    await $('sweep-run').listeners.get('click')();
    assert.match($('sweep-status').textContent, /ghost|values/);
    assert.equal(ui.getLastResult(), null);
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});

test('exploration UI syncs axis2 on axis1 change, rejects empty/trailing sweep values, disables zero-axis models, fixes 2-axis summary, and disposes client', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => ({ children: [], textContent: '', value: '', append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = n; } }) };
  let cancelled = 0, disposedClient = 0;
  const client = {
    async run(spec) {
      return {
        spec,
        status: 'succeeded',
        points: [{ index: 0, values: { demand: 0, points: 21 }, status: 'succeeded', run: { quantities: { center: { value: 1, unit: '1' } } }, error: null }],
        summary: {
          ranges: [{ path: 'center', unit: '1', min: 1, max: 1, count: 1 }],
          sensitivities: [{ axisPath: 'demand', outputPath: 'center', unit: '1', slope: null, pointsUsed: 0 }],
          notice: 'Ranges only.',
        },
      };
    },
    cancel() { cancelled++; },
    dispose() { disposedClient++; },
  };
  try {
    $('sweep-model').value = 'slab-oxygen';
    const ui = createModelExplorationUI({
      elements: $,
      client,
      getInputs: () => ({ modelId: $('sweep-model').value, baseInputs: { demand: 1, points: 21 } }),
    });
    // Sync axis2 when axis1 changes
    $('sweep-axis2').value = 'points';
    $('sweep-axis').value = 'points';
    $('sweep-axis').listeners.get('change')();
    assert.equal($('sweep-axis2').value, '', 'axis2 clears when colliding with axis1');
    assert.ok(!$('sweep-axis2').children.some(opt => opt.value === 'points'));
    // Reject empty and trailing-comma values instead of coercing to 0
    $('sweep-axis').value = 'demand';
    $('sweep-axis').listeners.get('change')();
    $('sweep-values').value = '';
    await $('sweep-run').listeners.get('click')();
    assert.match($('sweep-status').textContent, /empty/i);
    $('sweep-values').value = '0, 1, ';
    await $('sweep-run').listeners.get('click')();
    assert.match($('sweep-status').textContent, /trailing comma|empty/i);
    // 2-axis sweep with null slopes must not claim computed finite-difference slopes
    $('sweep-values').value = '0, 1';
    $('sweep-axis2').value = 'points';
    $('sweep-values2').value = '21, 41';
    await $('sweep-run').listeners.get('click')();
    assert.match($('sweep-summary').textContent, /not computed/i);
    // Zero-numeric-axis model disables #sweep-run
    $('sweep-model').value = 'flow-resistance';
    $('sweep-model').listeners.get('change')();
    assert.equal($('sweep-run').disabled, true);
    ui.dispose();
    assert.equal(cancelled, 1);
    assert.equal(disposedClient, 1);
  } finally {
    globalThis.document = original;
  }
});

test('exploration UI locks model during active sweep, switches nozzle-shear viscosityPas sweep to constant mode, and notes comparison base differences', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => ({ children: [], textContent: '', value: '', append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = n; } }) };
  let release;
  const seenSpecs = [];
  const client = {
    run(spec) {
      seenSpecs.push(structuredClone(spec));
      return new Promise(resolve => {
        release = () => resolve({
          spec,
          status: 'succeeded',
          points: spec.axes[0].values.map((v, i) => ({
            index: i, values: { [spec.axes[0].path]: v }, status: 'succeeded',
            run: { quantities: { wallShearStressPa: { value: v * 10, unit: 'Pa' } } }, error: null,
          })),
          summary: { ranges: [{ path: 'wallShearStressPa', unit: 'Pa', min: 10, max: 20, count: 2 }], sensitivities: [{ axisPath: spec.axes[0].path, outputPath: 'wallShearStressPa', unit: 'Pa', slope: 10, pointsUsed: 2 }], notice: 'Ranges only.' },
        });
      });
    },
    cancel() {},
    dispose() {},
  };
  let baseDiameter = 400;
  try {
    const ui = createModelExplorationUI({
      elements: $,
      client,
      getInputs: () => ({
        modelId: $('sweep-model').value,
        baseInputs: { settings: { diameterUm: baseDiameter, flowMm3PerS: 10, viscosityMode: 'cited-cellink-fit', viscosityPas: 1 }, densityKgPerM3: 1000 },
      }),
    });
    $('sweep-model').value = 'nozzle-shear';
    $('sweep-model').listeners.get('change')();
    $('sweep-axis').value = 'settings.viscosityPas';
    $('sweep-axis').listeners.get('change')();
    $('sweep-values').value = '1, 2';
    const pendingRun = $('sweep-run').listeners.get('click')();
    assert.equal($('sweep-model').disabled, true, '#sweep-model disabled while sweep is running');
    assert.equal($('sweep-run').disabled, true);
    assert.equal($('sweep-cancel').disabled, false);
    // Attempting a model change mid-sweep must not re-enable #sweep-run or deadlock #sweep-cancel
    $('sweep-model').listeners.get('change')();
    assert.equal($('sweep-run').disabled, true);
    assert.equal($('sweep-cancel').disabled, false);
    release();
    await pendingRun;
    assert.equal(seenSpecs[0].baseInputs.settings.viscosityMode, 'hypothetical-constant', 'viscosityPas sweep switches viscosityMode to hypothetical-constant');
    assert.match($('sweep-status').textContent, /hypothetical-constant/i);
    // Second run with differing baseInputs surfaces notice in comparison
    baseDiameter = 300;
    const secondRun = $('sweep-run').listeners.get('click')();
    release();
    await secondRun;
    $('sweep-compare-run').listeners.get('click')();
    assert.match($('sweep-status').textContent, /Base inputs differed/i);
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});
