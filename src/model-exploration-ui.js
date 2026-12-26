// Phase D exploration controls: explicit run/cancel over the worker-backed client. The last
// valid result is stored separately from pending work; sweep points never write into scenario
// controls and nothing is auto-applied anywhere. The model selector lists every registered
// model advertising sweep support with its own registered numeric axes (1-2 axes, never
// invented); retained results compare side by side through the bounded same-unit comparison.
import { validateSweepSpec, compareSweepRuns } from './model-exploration.js';
import { getDomainModel, getDomainModels } from './domain-models.js';

function row(cells) {
  const tr = document.createElement('tr');
  for (const cell of cells) {
    const td = document.createElement('td');
    td.textContent = String(cell);
    tr.append(td);
  }
  return tr;
}

function option(value, label) {
  const el = document.createElement('option');
  el.value = value;
  el.textContent = label;
  return el;
}

function numericAxes(definition) {
  return Object.entries(definition.inputDefinitions)
    .filter(([, def]) => def.type === 'number' || def.type === 'integer')
    .map(([path, def]) => ({ path, def }));
}

export function createModelExplorationUI({ elements: $, client, getInputs, onRun = () => {} }) {
  let lastResult = null, runToken = 0, disposed = false, running = false, runCounter = 0;
  const MAX_RETAINED_RUNS = 4;
  const completedRuns = []; // bounded retained results for side-by-side comparison
  const listeners = [];
  const on = (target, name, fn) => { target.addEventListener(name, fn); listeners.push([target, name, fn]); };

  function status(text) { $('sweep-status').textContent = text; }
  function renderResult(result) {
    const tbody = $('sweep-results');
    tbody.replaceChildren();
    for (const point of result.points) {
      const summary = point.run
        ? Object.entries(point.run.quantities).slice(0, 3).map(([path, q]) => `${path}=${q.value === null ? 'null' : q.value.toPrecision(4)}`).join(' ')
        : point.error;
      tbody.append(row([point.index, JSON.stringify(point.values), point.status, summary]));
    }
    const computedSlopes = result.summary
      ? result.summary.sensitivities.filter(entry => typeof entry.slope === 'number' && Number.isFinite(entry.slope)).length
      : 0;
    $('sweep-summary').textContent = result.summary
      ? computedSlopes > 0
        ? `${result.summary.notice} Ranges reported for ${result.summary.ranges.length} outputs; ${computedSlopes} finite-difference slopes.`
        : `${result.summary.notice} Ranges reported for ${result.summary.ranges.length} outputs; finite-difference slopes not computed for multi-axis grids or single-point slices.`
      : '';
  }
  function renderCompareSelectors() {
    for (const id of ['sweep-compare-a', 'sweep-compare-b']) {
      $(id).replaceChildren(...completedRuns.map(run => option(run.id, run.id)));
    }
    if (completedRuns.length >= 2) {
      $('sweep-compare-a').value = completedRuns[completedRuns.length - 2].id;
      $('sweep-compare-b').value = completedRuns[completedRuns.length - 1].id;
    }
  }
  function populateModels() {
    const select = $('sweep-model');
    select.replaceChildren();
    for (const definition of getDomainModels()) {
      if (!definition.supportedOperations.includes('sweep')) continue;
      select.append(option(definition.id, `${definition.id} · ${definition.label}`));
    }
    if (!select.value) select.value = select.children[0]?.value ?? '';
  }
  function currentNumericAxes() {
    const modelId = $('sweep-model').value;
    if (!modelId) return [];
    return numericAxes(getDomainModel(modelId));
  }
  function syncSecondAxis({ reset = false } = {}) {
    const axes = currentNumericAxes();
    const axis1 = $('sweep-axis'), axis2 = $('sweep-axis2');
    const previous = reset ? '' : axis2.value;
    const candidates = axes.filter(({ path }) => path !== axis1.value);
    axis2.replaceChildren(option('', 'none (single axis)'), ...candidates.map(({ path }) => option(path, path)));
    axis2.value = candidates.some(({ path }) => path === previous) ? previous : '';
  }
  function populateAxes({ reset = false } = {}) {
    const axes = currentNumericAxes();
    const axis1 = $('sweep-axis');
    if (reset) axis1.value = '';
    axis1.replaceChildren(...axes.map(({ path, def }) => option(path, `${path} (${def.unit ?? 'no unit'})`)));
    if (!axis1.value) axis1.value = axes[0]?.path ?? '';
    syncSecondAxis({ reset });
    $('sweep-run').disabled = running || axes.length === 0;
    if (!axes.length) status(`${$('sweep-model').value} has no registered numeric axes; sweeps are unavailable for it.`);
  }

  on($('sweep-model'), 'change', () => {
    if (disposed || running) return;
    try {
      const definition = getDomainModel($('sweep-model').value);
      populateAxes({ reset: true });
      if (numericAxes(definition).length) status(`Model ${$('sweep-model').value} selected. Choose registered axes and explicit values.`);
    } catch (error) {
      status(error.message);
    }
  });
  on($('sweep-axis'), 'change', () => {
    if (disposed || running) return;
    try { syncSecondAxis(); } catch (error) { status(error.message); }
  });

  on($('sweep-run'), 'click', async () => {
    if (disposed || running) return;
    const token = ++runToken;
    let startedWorker = false;
    try {
      const { modelId, baseInputs: rawBaseInputs } = getInputs();
      const baseInputs = structuredClone(rawBaseInputs);
      const definition = getDomainModel(modelId);
      if (!numericAxes(definition).length) throw new RangeError(`${definition.id} has no registered numeric axes; sweeps are unavailable for it.`);
      const parseValues = raw => {
        const trimmed = String(raw ?? '').trim();
        if (!trimmed) throw new RangeError('Sweep values cannot be empty');
        return trimmed.split(',').map(part => {
          const item = part.trim();
          if (!item) throw new RangeError('Sweep values contain an empty entry or trailing comma');
          const value = Number(item);
          if (!Number.isFinite(value)) throw new RangeError(`Sweep value "${item}" must be finite`);
          return value;
        });
      };
      const axes = [{ path: $('sweep-axis').value, values: parseValues($('sweep-values').value) }];
      if ($('sweep-axis2').value) axes.push({ path: $('sweep-axis2').value, values: parseValues($('sweep-values2').value) });
      let modeNotice = '';
      if (modelId === 'nozzle-shear' && axes.some(axis => axis.path === 'settings.viscosityPas') && baseInputs?.settings?.viscosityMode !== 'hypothetical-constant') {
        baseInputs.settings = { ...baseInputs.settings, viscosityMode: 'hypothetical-constant' };
        modeNotice = ' (Using hypothetical-constant viscosityMode so settings.viscosityPas sweep varies shear.)';
      }
      const spec = validateSweepSpec({ modelId, baseInputs, axes, seed: 1 });
      running = true;
      startedWorker = true;
      $('sweep-model').disabled = true;
      $('sweep-run').disabled = true;
      $('sweep-cancel').disabled = false;
      status(`Sweeping ${definition.id} in a worker… 0/${spec.axes.reduce((n, axis) => n * axis.values.length, 1)}${modeNotice}`);
      const result = await client.run(spec, {
        onProgress: progress => { if (!disposed && token === runToken) status(`Sweeping ${definition.id} in a worker… ${progress.completed}/${progress.total} (${progress.failed} failed)${modeNotice}`); },
      });
      if (disposed || token !== runToken) return;
      lastResult = result;
      runCounter++;
      completedRuns.push({ id: `run ${runCounter}`, result: structuredClone(result) });
      while (completedRuns.length > MAX_RETAINED_RUNS) completedRuns.shift();
      status(`Sweep ${result.status}: ${result.points.length} points, ${result.points.filter(p => p.status !== 'succeeded').length} not succeeded.${modeNotice}`);
      renderResult(result);
      renderCompareSelectors();
      onRun(result);
    } catch (error) {
      if (!disposed && token === runToken) status(error.name === 'AbortError' ? 'Sweep cancelled. No scenario values were changed.' : error.message);
    } finally {
      if (!disposed && token === runToken) {
        if (startedWorker) running = false;
        $('sweep-model').disabled = false;
        let canRun = false;
        try { canRun = currentNumericAxes().length > 0; } catch { canRun = false; }
        $('sweep-run').disabled = running || !canRun;
        $('sweep-cancel').disabled = !running;
      }
    }
  });
  on($('sweep-cancel'), 'click', () => {
    if (disposed) return;
    running = false;
    runToken++;
    client.cancel();
    status('Sweep cancelled. No scenario values were changed.');
    $('sweep-model').disabled = false;
    let canRun = false;
    try { canRun = currentNumericAxes().length > 0; } catch { canRun = false; }
    $('sweep-run').disabled = !canRun;
    $('sweep-cancel').disabled = true;
  });
  on($('sweep-compare-run'), 'click', () => {
    if (disposed) return;
    try {
      const idA = $('sweep-compare-a').value, idB = $('sweep-compare-b').value;
      const runA = completedRuns.find(entry => entry.id === idA);
      const runB = completedRuns.find(entry => entry.id === idB);
      if (!runA || !runB) throw new RangeError('Select two retained runs to compare');
      const comparison = compareSweepRuns(runA.result, runB.result, { idA, idB });
      const tbody = $('sweep-compare');
      tbody.replaceChildren();
      const shown = comparison.deltas.slice(0, 100);
      for (const delta of shown) {
        tbody.append(row([delta.path, delta.index, JSON.stringify(delta.values), String(delta.a), String(delta.b), delta.delta === null ? 'not comparable' : String(delta.delta)]));
      }
      const truncatedNote = comparison.deltas.length > shown.length ? ` Showing first ${shown.length} of ${comparison.deltas.length} rows.` : '';
      const baseNote = comparison.baseInputsMatch ? '' : ' Base inputs differed between runs.';
      status(`Compared ${idA} and ${idB}: ${comparison.deltas.length} same-unit rows; ${comparison.deltas.filter(d => d.delta === null).length} not comparable (missing values or disagreeing units are never converted).${truncatedNote}${baseNote}`);
    } catch (error) {
      status(error.message);
    }
  });
  $('sweep-cancel').disabled = true;
  populateModels();
  populateAxes();
  renderCompareSelectors();
  return {
    getLastResult: () => lastResult,
    getCompletedRuns: () => completedRuns.map(entry => structuredClone(entry)),
    dispose() {
      if (disposed) return;
      disposed = true;
      runToken++;
      client.cancel?.();
      client.dispose?.();
      completedRuns.length = 0;
      for (const [target, name, fn] of listeners) target.removeEventListener?.(name, fn);
      listeners.length = 0;
    },
  };
}