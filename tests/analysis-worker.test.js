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
    assert.ok(Math.abs(messages[0].result.center - steady.center) <= 1e-6);
    assert.ok(messages[0].result.centerDiff <= 1e-6);

    await onmessage({
      data: {
        requestId: 11,
        kind: 'oxygen-fit',
        payload: {
          settings: { model: 'steady-3d-box-constant-consumption', demand: 1.0, resolution: 17, boundaryMode: 'slab-x' },
          input: JSON.parse(oxygen3DExample()),
          gpuReference: { wAtResolution: 0.49827, w257: 0.50000757, gpuRefResolution: 257 },
        },
      },
    });
    assert.equal(messages.length, 2);
    assert.equal(messages[1].status, 'ok');
    assert.equal(messages[1].result.uncertainty.estimable, true);
    assert.ok(messages[1].result.uncertainty.gridDiscretizationErrorQ > 0);
    assert.equal(messages[1].result.uncertainty.gpuRefResolution, 257);
  } finally {
    Object.assign(globalThis, previous);
  }
});