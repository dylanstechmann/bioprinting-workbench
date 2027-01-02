import test from 'node:test';
import assert from 'node:assert/strict';
import { oxygen3DExample } from '../src/calibration3d.js';
import { solveOxygen3D } from '../src/oxygen3d.js';

let workerHandler = null;
async function getWorkerHandler() {
  if (!workerHandler) {
    const prevOnMessage = globalThis.onmessage;
    await import('../src/analysis-worker.js');
    workerHandler = globalThis.onmessage;
    globalThis.onmessage = prevOnMessage;
  }
  return workerHandler;
}

test('worker rejects malformed envelopes without secondary errors',async()=>{
  const previous={onmessage:globalThis.onmessage,postMessage:globalThis.postMessage},messages=[];
  globalThis.postMessage=m=>messages.push(m);
  try{
    const onmessage = await getWorkerHandler();
    for(const data of [null,1,{}, {requestId:1,kind:'unknown'}, {requestId:2,kind:'oxygen-solve',payload:null}])assert.doesNotThrow(()=>onmessage({data}));
    assert.equal(messages.length,5);assert.ok(messages.every(m=>m.status==='error'));
    assert.equal(messages[0].requestId,null);
  }finally{Object.assign(globalThis,previous);}
});

test('worker handles oxygen-transient-3d matching steady PCG within 1e-6 and passes gpuReference to oxygen-fit', async () => {
  const previous = { onmessage: globalThis.onmessage, postMessage: globalThis.postMessage };
  const messages = [];
  globalThis.postMessage = m => messages.push(m);
  try {
    const onmessage = await getWorkerHandler();
    await onmessage({
      data: {
        requestId: 10,
        kind: 'oxygen-transient-3d',
        payload: { demand: 1.0, resolution: 9, boundaryMode: 'all-faces', totalTimeDimless: 10.0, numSteps: 80, theta: 1.0 },
      },
    });
    assert.equal(messages.length, 1);
    assert.equal(messages[0].status, 'ok');
    assert.equal(messages[0].kind, 'oxygen-transient-3d');
    const steady = solveOxygen3D({ model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 9, boundaryMode: 'all-faces' });
    assert.equal(messages[0].result.steadyConverged, true);
    assert.ok(Math.abs(messages[0].result.center - steady.center) <= 1e-6);
    assert.ok(messages[0].result.centerDiff <= 1e-6);
    assert.ok(messages[0].result.maxSteadyDiff <= 1e-6);

    // Coarse cap enforcement on oxygen-transient-3d
    await onmessage({
      data: {
        requestId: 101,
        kind: 'oxygen-transient-3d',
        payload: { demand: 1.0, resolution: 25, boundaryMode: 'all-faces', totalTimeDimless: 1.0, numSteps: 20 },
      },
    });
    assert.equal(messages.at(-1).status, 'error');
    assert.match(messages.at(-1).error.message, /resolution must be <= 17/);

    await onmessage({
      data: {
        requestId: 102,
        kind: 'oxygen-transient-3d',
        payload: { demand: 1.0, resolution: 9, boundaryMode: 'all-faces', totalTimeDimless: 1.0, numSteps: 500 },
      },
    });
    assert.equal(messages.at(-1).status, 'error');
    assert.match(messages.at(-1).error.message, /numSteps must be in \[1, 400\]/);

    await onmessage({
      data: {
        requestId: 11,
        kind: 'oxygen-fit',
        payload: {
          settings: { model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 17, boundaryMode: 'slab-x' },
          input: JSON.parse(oxygen3DExample()),
          gpuReference: {
            boundaryMode: 'slab-x',
            unitCenterW257: 0.50000757,
            levels: [{ resolution: 17, unitCenterW: 0.49827 }, { resolution: 257, unitCenterW: 0.50000757 }],
            matchedLevel: { resolution: 17, unitCenterW: 0.49827 },
          },
        },
      },
    });
    assert.equal(messages.at(-1).status, 'ok');
    assert.equal(messages.at(-1).result.uncertainty.estimable, true);
    assert.ok(messages.at(-1).result.uncertainty.gridDiscretizationErrorQ > 0);
    assert.equal(messages.at(-1).result.uncertainty.gpuRefResolution, 257);

    // Off-main-thread experiment-benchmarks worker kind
    await onmessage({ data: { requestId: 12, kind: 'experiment-benchmarks', payload: {} } });
    assert.equal(messages.at(-1).status, 'ok');
    assert.equal(messages.at(-1).kind, 'experiment-benchmarks');
    assert.equal(messages.at(-1).result.totals.totalChecks, 16);
    assert.equal(messages.at(-1).result.totals.hits, 11);
    assert.equal(messages.at(-1).result.totals.misses, 5);
  } finally {
    Object.assign(globalThis, previous);
  }
});