import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnalysisUI } from '../src/analysis-ui.js';
import { oxygen3DExample } from '../src/calibration3d.js';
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