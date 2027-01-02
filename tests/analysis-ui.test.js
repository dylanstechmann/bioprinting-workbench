import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnalysisUI } from '../src/analysis-ui.js';
import { fitOxygen3DDemand, oxygen3DExample } from '../src/calibration3d.js';
import { solveOxygenBasis } from '../src/oxygen3d.js';
function harness() {
  const nodes=new Map();
  const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'0',textContent:'',disabled:false,hidden:false,listeners:{},addEventListener(e,fn){this.listeners[e]=fn;}});return nodes.get(id);};
  const jobs=[];const client={invalidate(){},dispose(){},request(kind,payload){return new Promise((resolve,reject)=>jobs.push({kind,payload,resolve,reject}));}};
  const fitRuns = [];
  const ui=createAnalysisUI({elements:$,client,onFitRun:record=>fitRuns.push(record)});return {$,ui,jobs,fitRuns};
}
const fit={identifiable:true,inDomain:true,converged:true,q:1,n:3,residualRMSE:0,sensitivityNormSquared:1,dataKind:'synthetic',assumptionNotice:'reference only'};
test('new file intent blocks stale fit completion even if client does not cancel',async()=>{
  const {$,ui,jobs}=harness();await $('fit3d-example').listeners.click();assert.equal(jobs.length,1);
  let finish;const file={size:10,arrayBuffer:()=>new Promise(r=>finish=r)};const target={files:[file],value:'file'};
  const pending=$('fit3d-file').listeners.change({target});jobs[0].resolve(fit);await Promise.resolve();
  assert.equal(ui.diagnostics().fit,null);assert.equal($('fit3d-apply').disabled,true);
  finish(new TextEncoder().encode('{').buffer);await pending;assert.equal(ui.diagnostics().fit,null);ui.dispose();
});
test('clear wins over delayed file and failed refit clears old success',async()=>{
  const {$,ui,jobs}=harness();let finish;
  const pending=$('fit3d-file').listeners.change({target:{files:[{size:10,arrayBuffer:()=>new Promise(r=>finish=r)}],value:'file'}});
  $('fit3d-clear').listeners.click();finish(new TextEncoder().encode(oxygen3DExample()).buffer);await pending;assert.equal(ui.getState().dataset,null);
  await $('fit3d-example').listeners.click();jobs[0].resolve(fit);
  for (let i=0; i<100 && !ui.diagnostics().fit; i++) await new Promise(resolve => setTimeout(resolve, 1));
  assert.ok(ui.diagnostics().fit);
  assert.equal(ui.getMeasurementProvenance().fitRun.applied, false);
  $('fit3d-run').listeners.click();assert.equal(ui.diagnostics().fit,null);
  assert.equal(JSON.parse($('fit3d-provenance').textContent).fitRun, null);
  jobs[1].reject(Error('failed refit'));await Promise.resolve();assert.equal($('fit3d-apply').disabled,true);ui.dispose();
});

test('explicit fit application records the applied value without mutating the fit snapshot', async () => {
  const {$,ui,jobs,fitRuns}=harness();await $('fit3d-example').listeners.click();jobs[0].resolve(fit);
  for(let i=0;i<100&&!ui.diagnostics().fit;i++)await new Promise(resolve=>setTimeout(resolve,1));
  const before=ui.getMeasurementProvenance().fitRun;
  $('fit3d-apply').listeners.click();
  const after=ui.getMeasurementProvenance().fitRun;
  assert.equal(before.applied,false);assert.equal(after.applied,true);
  assert.equal(after.application.demand,fit.q);
  assert.equal(after.application.previousDemand,before.settingsSnapshot.demand);
  assert.equal(ui.getState().oxygen3d.parameterOrigin,'explicit-fit-application');
  assert.equal($('fit3d-apply').disabled, true);
  $('fit3d-apply').listeners.click();
  assert.deepEqual(ui.getMeasurementProvenance().fitRun, after);
  assert.deepEqual(fitRuns, [before, after]);
  assert.equal(jobs.length, 2);
  ui.dispose();
});

test('analysis UI reverts invalid resolution/boundary inputs and removes all listeners on dispose', () => {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) {
      nodes.set(id, {
        value: id === 'oxygen3d-demand' ? '1' : id === 'oxygen3d-resolution' ? '17' : id === 'oxygen3d-boundary' ? 'all-faces' : '1',
        textContent: '', disabled: false, hidden: false, listeners: new Map(),
        addEventListener(e, fn) { this.listeners.set(e, fn); },
        removeEventListener(e, fn) { if (this.listeners.get(e) === fn) this.listeners.delete(e); },
        replaceChildren() {},
      });
    }
    return nodes.get(id);
  };
  const client = { invalidate() {}, dispose() {}, request() { return new Promise(() => {}); } };
  const ui = createAnalysisUI({ elements: $, client });
  $('oxygen3d-resolution').value = '999';
  $('oxygen3d-resolution').listeners.get('change')();
  assert.equal($('oxygen3d-resolution').value, 17, 'invalid resolution reverts');
  $('oxygen3d-boundary').value = 'bogus-boundary';
  $('oxygen3d-boundary').listeners.get('change')();
  assert.equal($('oxygen3d-boundary').value, 'all-faces', 'invalid boundary reverts');
  const trackedIds = ['oxygen3d-demand', 'oxygen3d-resolution', 'oxygen3d-boundary', 'oxygen3d-solve', 'oxygen3d-axis', 'oxygen3d-slice', 'fit3d-file', 'fit3d-example', 'fit3d-clear', 'fit3d-run', 'fit3d-apply', 'flow-r0', 'flow-r1', 'flow-r2'];
  assert.equal(trackedIds.filter(id => $(id).listeners.size > 0).length, 14);
  ui.dispose();
  for (const id of trackedIds) assert.equal($(id).listeners.size, 0, `${id} listener leaked after dispose`);
});

function makeRichHarness({ getGpuConvergenceReference, getUnitContext } = {}) {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) {
      const listeners = new Map();
      nodes.set(id, {
        value: id === 'oxygen3d-demand' ? '1' : id === 'oxygen3d-resolution' ? '17' : id === 'oxygen3d-boundary' ? 'slab-x' : '1',
        textContent: '', disabled: false, hidden: false,
        addEventListener(e, fn) { listeners.set(e, fn); },
        removeEventListener(e, fn) { if (listeners.get(e) === fn) listeners.delete(e); },
        dispatch(e, ev = {}) { return listeners.get(e)?.(ev); },
        replaceChildren() {},
        append() {},
      });
    }
    return nodes.get(id);
  };
  const basis = solveOxygenBasis({ model: 'steady-3d-box-constant-consumption', demand: 1, resolution: 17, boundaryMode: 'slab-x' });
  const seenPayloads = [];
  const client = {
    invalidate() {},
    dispose() {},
    async request(kind, payload) {
      seenPayloads.push({ kind, payload });
      if (kind === 'oxygen-fit') return fitOxygen3DDemand(payload.input, basis, { gpuReference: payload.gpuReference ?? null });
      return {};
    },
  };
  const ui = createAnalysisUI({ elements: $, client, getGpuConvergenceReference, getUnitContext });
  return { $, ui, seenPayloads };
}

test('createAnalysisUI passes unified GPU convergence reference directly, records fitRun provenance, exposes compact diagnostics, and refreshes unit context & GPU reference', async () => {
  let gpuRefAvailable = false;
  let activeUnitCtx = {
    presetId: 'carroll-2021-cc-20m',
    halfThicknessMm: 1.5,
    diffusivityM2PerS: 2.77e-9,
    boundaryC0MolPerM3: 0.185,
    ocrAmolPerCellS: 18.1,
    cellDensityPerMl: 2.0e7,
  };
  const gpuRefObj = {
    boundaryMode: 'slab-x',
    demand: 1.0,
    unitCenterW257: 0.50000757,
    levels: [{ resolution: 17, unitCenterW: 0.49827 }, { resolution: 257, unitCenterW: 0.50000757 }],
    matchedLevel: { resolution: 17, unitCenterW: 0.49827 },
  };
  const { $, ui, seenPayloads } = makeRichHarness({
    getGpuConvergenceReference: () => (gpuRefAvailable ? gpuRefObj : null),
    getUnitContext: () => activeUnitCtx,
  });

  // First fit runs before GPU fixtures finish loading -> fit-only wording, null gridDiscretizationErrorQ
  await $('fit3d-example').dispatch('click');
  for (let i = 0; i < 100 && !ui.diagnostics().fit; i++) await new Promise(r => setTimeout(r, 2));
  assert.ok(ui.diagnostics().fit);
  assert.equal(ui.diagnostics().fit.uncertainty.estimable, true);
  assert.equal(ui.diagnostics().fit.uncertainty.gridDiscretizationErrorQ, null);
  assert.match($('fit3d-result').textContent, /fit-only \[.*\] \(GPU grid reference unavailable\)/);
  assert.equal(ui.getMeasurementProvenance().fitRun.settingsSnapshot.gpuReferenceApplied, null);

  // Changing unit context updates physical Vmax text via refreshUnitContext()
  const beforeVmaxText = $('fit3d-result').textContent;
  activeUnitCtx = { ...activeUnitCtx, halfThicknessMm: 0.5 };
  ui.refreshUnitContext();
  assert.notEqual($('fit3d-result').textContent, beforeVmaxText);
  assert.match($('fit3d-result').textContent, /physical Vmax=/);

  // Once GPU studies finish loading, refreshGpuReference() re-evaluates with the unified GPU reference
  gpuRefAvailable = true;
  ui.refreshGpuReference();
  for (let i = 0; i < 100 && !(ui.diagnostics().fit?.uncertainty?.gridDiscretizationErrorQ > 0); i++) {
    await new Promise(r => setTimeout(r, 2));
  }
  assert.ok(seenPayloads.at(-1).payload.gpuReference?.unitCenterW257 > 0);
  assert.ok(ui.diagnostics().fit.uncertainty.gridDiscretizationErrorQ > 0);
  assert.equal(ui.diagnostics().fit.uncertainty.gpuRefResolution, 257);
  assert.match($('fit3d-result').textContent, /GPU n=257 grid/);
  assert.match($('fit3d-result').textContent, /combined \[/);
  assert.equal(ui.getMeasurementProvenance().fitRun.settingsSnapshot.gpuReferenceApplied.unitCenterW257, 0.50000757);
  ui.dispose();
});

test('createAnalysisUI handles actual n=1 single-point and negative-q 3D fits without NaN or bogus Vmax intervals', async () => {
  const { $, ui } = makeRichHarness({
    getGpuConvergenceReference: () => ({
      boundaryMode: 'slab-x',
      unitCenterW257: 0.50000757,
      levels: [{ resolution: 17, unitCenterW: 0.49827 }, { resolution: 257, unitCenterW: 0.50000757 }],
      matchedLevel: { resolution: 17, unitCenterW: 0.49827 },
    }),
    getUnitContext: () => ({
      presetId: 'carroll-2021-cc-20m',
      halfThicknessMm: 1.5,
      diffusivityM2PerS: 2.77e-9,
      boundaryC0MolPerM3: 0.185,
      ocrAmolPerCellS: 18.1,
      cellDensityPerMl: 2.0e7,
    }),
  });

  // 1. Actual n = 1 single-point dataset
  const singlePayload = JSON.stringify({
    schema: 'bioprinting-workbench/calibration-input/2',
    model: 'steady-3d-box-constant-consumption',
    dataKind: 'synthetic',
    source: { citation: 'Single-point 3D test', accessedDate: '2026-12-30' },
    units: 'dimensionless-ratio',
    domain: { min: [-1, -1, -1], max: [1, 1, 1], boundaryMode: 'slab-x' },
    measurements: [{ id: 'p1', position: [0, 0, 0], concentration: 0.4, boundary: 1.0 }],
  });
  const singleBytes = new TextEncoder().encode(singlePayload);
  await $('fit3d-file').dispatch('change', {
    target: { files: [{ size: singleBytes.length, arrayBuffer: async () => singleBytes.buffer }], value: '' },
  });
  for (let i = 0; i < 100 && !ui.diagnostics().fit; i++) await new Promise(r => setTimeout(r, 2));
  assert.equal(ui.diagnostics().fit.uncertainty.estimable, false);
  assert.equal(ui.diagnostics().fit.uncertainty.degreesOfFreedom, 0);
  assert.ok(ui.diagnostics().fit.uncertainty.gridDiscretizationErrorQ > 0);
  assert.ok(!$('fit3d-result').textContent.includes('NaN'));
  assert.match($('fit3d-result').textContent, /Single point \(dof = 0\)/);
  assert.match($('fit3d-result').textContent, /physical Vmax=.*\(CI unavailable\)/);

  // 2. Negative-q dataset (concentration > boundary)
  const negPayload = JSON.stringify({
    schema: 'bioprinting-workbench/calibration-input/2',
    model: 'steady-3d-box-constant-consumption',
    dataKind: 'synthetic',
    source: { citation: 'Negative-q 3D test', accessedDate: '2026-12-30' },
    units: 'dimensionless-ratio',
    domain: { min: [-1, -1, -1], max: [1, 1, 1], boundaryMode: 'slab-x' },
    measurements: [
      { id: 'n1', position: [0, 0, 0], concentration: 1.3, boundary: 1.0 },
      { id: 'n2', position: [0.3, 0, 0], concentration: 1.2, boundary: 1.0 },
    ],
  });
  const negBytes = new TextEncoder().encode(negPayload);
  await $('fit3d-file').dispatch('change', {
    target: { files: [{ size: negBytes.length, arrayBuffer: async () => negBytes.buffer }], value: '' },
  });
  for (let i = 0; i < 100 && !(ui.diagnostics().fit?.q < 0); i++) await new Promise(r => setTimeout(r, 2));
  const txt = $('fit3d-result').textContent;
  assert.ok(!txt.includes('NaN'), `unexpected NaN in ${txt}`);
  assert.match(txt, /physical Vmax unavailable \(q < 0 lies outside \[0, 2\] consumption domain\)/);
  ui.dispose();
});

test('createAnalysisUI refreshGpuReference supersedes an in-flight no-GPU-ref fit and invalid demand revert notifies onInputRevert', async () => {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) {
      const listeners = new Map();
      nodes.set(id, {
        value: id === 'oxygen3d-demand' ? '1' : id === 'oxygen3d-resolution' ? '17' : id === 'oxygen3d-boundary' ? 'slab-x' : '1',
        textContent: '', disabled: false, hidden: false,
        addEventListener(e, fn) { listeners.set(e, fn); },
        removeEventListener(e, fn) { if (listeners.get(e) === fn) listeners.delete(e); },
        dispatch(e, ev = {}) { return listeners.get(e)?.(ev); },
        replaceChildren() {},
        append() {},
      });
    }
    return nodes.get(id);
  };
  const basis = solveOxygenBasis({ model: 'steady-3d-box-constant-consumption', demand: 1, resolution: 17, boundaryMode: 'slab-x' });
  let gpuRefAvailable = false;
  let revertCalls = 0;
  const gpuRefObj = {
    boundaryMode: 'slab-x', demand: 1.0, unitCenterW257: 0.50000757,
    levels: [{ resolution: 17, unitCenterW: 0.49827 }, { resolution: 257, unitCenterW: 0.50000757 }],
    matchedLevel: { resolution: 17, unitCenterW: 0.49827 },
  };
  const jobs = [];
  const client = {
    invalidate(kind) {
      for (const j of jobs) {
        if ((!kind || j.kind === kind) && !j.settled) {
          j.settled = true;
          j.reject(new DOMException('Superseded', 'AbortError'));
        }
      }
    },
    dispose() {},
    request(kind, payload) {
      return new Promise((resolve, reject) => jobs.push({ kind, payload, resolve, reject, settled: false }));
    },
  };
  const ui = createAnalysisUI({
    elements: $,
    client,
    onInputRevert: () => { revertCalls++; },
    getGpuConvergenceReference: () => (gpuRefAvailable ? gpuRefObj : null),
  });

  // Invalid demand triggers revert and notifies onInputRevert so external readouts stay in sync
  $('oxygen3d-demand').value = '-5';
  $('oxygen3d-demand').dispatch('change');
  assert.equal($('oxygen3d-demand').value, 1);
  assert.equal(revertCalls, 1);

  // Start fit before GPU studies finish loading; refreshGpuReference fires WHILE fit is still in flight
  await $('fit3d-example').dispatch('click');
  assert.equal(jobs.filter(j => j.kind === 'oxygen-fit').length, 1);
  assert.equal(jobs.find(j => j.kind === 'oxygen-fit').payload.gpuReference, undefined);

  gpuRefAvailable = true;
  ui.refreshGpuReference();
  const fitJobs = jobs.filter(j => j.kind === 'oxygen-fit');
  assert.equal(fitJobs.length, 2, 'refreshGpuReference must supersede an in-flight fit started without GPU reference');
  assert.ok(fitJobs[1].payload.gpuReference?.unitCenterW257 > 0);
  fitJobs[1].settled = true;
  fitJobs[1].resolve(fitOxygen3DDemand(fitJobs[1].payload.input, basis, { gpuReference: fitJobs[1].payload.gpuReference }));
  for (let i = 0; i < 100 && !ui.diagnostics().fit; i++) await new Promise(r => setTimeout(r, 2));
  assert.ok(ui.diagnostics().fit.uncertainty.gridDiscretizationErrorQ > 0);
  assert.match($('fit3d-result').textContent, /combined \[/);

  // Clicking Apply locks the fit against subsequent refreshGpuReference() even when fitRun is null (legacy setState restore)
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({ textContent: '', append() {} }),
    createElementNS: () => ({ textContent: '', setAttribute() {} }),
  };
  try {
    const legacyDataset = JSON.parse(JSON.stringify(fitJobs[1].payload.input));
    gpuRefAvailable = false;
    ui.setState({
      oxygen3d: { settings: { model: 'steady-3d-box-constant-consumption', demand: 1, resolution: 17, boundaryMode: 'slab-x' }, parameterOrigin: 'synthetic-controls' },
      flow: { enabled: true, pressureDrive: 0.6, branchResistances: [1, 1, 1] },
      dataset: legacyDataset,
    });
    const legacyFitJob = jobs.filter(j => j.kind === 'oxygen-fit').at(-1);
    legacyFitJob.settled = true;
    legacyFitJob.resolve(fitOxygen3DDemand(legacyFitJob.payload.input, basis));
    for (let i = 0; i < 100 && !ui.diagnostics().fit; i++) await new Promise(r => setTimeout(r, 2));
    assert.equal($('fit3d-apply').disabled, false);
    $('fit3d-apply').dispatch('click');
    assert.equal($('fit3d-apply').disabled, true);

    const countBeforeRefresh = jobs.filter(j => j.kind === 'oxygen-fit').length;
    gpuRefAvailable = true;
    ui.refreshGpuReference();
    assert.equal(jobs.filter(j => j.kind === 'oxygen-fit').length, countBeforeRefresh, 'refreshGpuReference must not refit an already-applied legacy fit');
    assert.equal($('fit3d-apply').disabled, true);
  } finally {
    globalThis.document = prevDoc;
  }
  ui.dispose();
});