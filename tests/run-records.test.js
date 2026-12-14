import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RUN_RECORD_KINDS, RUN_RECORD_STATUSES, createRunRecord, createRunRegistry,
  artifactBytesFor, prepareRunArtifact, toForeignRun, toArtifactDescriptor,
} from '../src/run-records.js';
import { validateForeignModelRun, validateArtifactDescriptor, verifyArtifactFiles, exportResearchBundle } from '../src/research-exchange.js';

const base = { id: 'fit-1', kind: 'fit-run', modelId: 'box-oxygen', status: 'succeeded', createdAt: '2026-11-04T00:00:00Z', payload: { schema: 'bioprinting-workbench/fit-run/1', estimate: 0.5 } };

test('run records validate identity, kind and status without relabelling anything', () => {
  assert.throws(() => createRunRecord({ ...base, id: 'Bad Id' }), TypeError);
  assert.throws(() => createRunRecord({ ...base, kind: 'ghost-kind' }), RangeError);
  assert.throws(() => createRunRecord({ ...base, status: 'bogus' }), RangeError);
  assert.throws(() => createRunRecord({ ...base, createdAt: 'not-a-timestamp' }), TypeError);
  assert.throws(() => createRunRecord({ ...base, createdAt: '2026-02-30T00:00:00Z' }), TypeError);
  assert.throws(() => createRunRecord({ ...base, createdAt: '2026-04-31T00:00:00Z' }), TypeError);
  assert.throws(() => createRunRecord({ ...base, createdAt: '2026-01-01T24:00:00Z' }), TypeError);
  const record = createRunRecord({ ...base, status: 'unidentifiable', datasetRecordId: 'dataset-1' });
  assert.equal(record.status, 'unidentifiable'); // fit-specific status preserved, never coerced to failed
  assert.equal(record.datasetRecordId, 'dataset-1');
  assert.equal(record.artifactSha256, null);
  assert.ok(RUN_RECORD_KINDS.includes('study-run') && RUN_RECORD_STATUSES.includes('partial'));
});

test('the registry is bounded, evicts with an explicit notice and isolates mutations', () => {
  const registry = createRunRegistry({ max: 2 });
  const make = id => ({ ...base, id, status: 'partial' });
  registry.add(make('run-1'));
  registry.add(make('run-2'));
  const third = registry.add(make('run-3'));
  assert.equal(third.evicted.id, 'run-1');
  assert.deepEqual(registry.list().map(r => r.id), ['run-2', 'run-3']);
  assert.equal(registry.size(), 2);
  const listed = registry.list();
  listed[0].payload.estimate = 999;
  assert.equal(registry.get('run-2').payload.estimate, 0.5);
  registry.clear();
  assert.equal(registry.size(), 0);
  assert.throws(() => registry.add({ ...base, id: 'x y' }), TypeError);
});

test('toForeignRun passes the exchange validator and preserves statuses verbatim', () => {
  for (const status of RUN_RECORD_STATUSES) {
    const foreign = toForeignRun(createRunRecord({ ...base, id: `run-${status}`, status }));
    validateForeignModelRun(foreign);
    if (status === 'unidentifiable') {
      // The only translation: documented vocabulary mapping, with the native status in the note.
      assert.equal(foreign.status, 'unsupported-foreign');
      assert.match(foreign.note, /unidentifiable/);
    } else {
      assert.equal(foreign.status, status);
      assert.ok(!/failed/.test(foreign.note) || status === 'failed');
    }
  }
});

test('artifact descriptors hash exact bytes and verify through the exchange path', async () => {
  const record = createRunRecord({ ...base, id: 'study-1', kind: 'study-run', artifactFileName: 'study-1.json' });
  const bytes = artifactBytesFor(record);
  assert.ok(bytes.byteLength > 0);
  const descriptor = await toArtifactDescriptor(record);
  validateArtifactDescriptor(descriptor);
  const pinned = { ...record, artifactSha256: descriptor.sha256 };
  assert.deepEqual(await toArtifactDescriptor(pinned), descriptor);
  await assert.rejects(toArtifactDescriptor({ ...pinned, payload: { changed: true } }), /SHA-256 differs/);
  assert.throws(() => createRunRecord({ ...record, artifactSha256: [descriptor.sha256] }), TypeError);
  assert.equal(descriptor.filename, 'study-1.json');
  assert.equal(descriptor.bytes, bytes.byteLength);
  assert.deepEqual(descriptor.provenance.modelRunIds, ['study-1']);
  const bundle = exportResearchBundle({ modelRuns: [toForeignRun(record)], artifacts: [descriptor] },
    { bundleId: 'bundle-run-1', createdAt: '2026-11-04T00:00:00Z', privacyClassification: 'private' });
  const verified = await verifyArtifactFiles(bundle, [{ filename: descriptor.filename, bytes }]);
  assert.equal(verified.failed.length, 0);
  const tampered = Uint8Array.from(bytes);
  tampered[0] ^= 0xff;
  const bad = await verifyArtifactFiles(bundle, [{ filename: descriptor.filename, bytes: tampered }]);
  assert.equal(bad.failed.length, 1);
  assert.throws(() => createRunRecord({ ...base, artifactFileName: '../escape.json' }), TypeError);
});

test('prepared artifacts pair the matching descriptor with the original byte snapshot', async () => {
  const raw = { ...base, payload: { estimate: 0.5, labels: ['fixture'] } };
  const expectedBytes = artifactBytesFor(raw);
  const expectedDescriptor = await toArtifactDescriptor(raw);
  const pending = prepareRunArtifact(raw);
  raw.payload.estimate = 1;
  raw.payload.labels.push('later edit');

  const { descriptor, bytes } = await pending;
  assert.deepEqual(descriptor, expectedDescriptor);
  assert.deepEqual(bytes, expectedBytes);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(bytes)), { estimate: 0.5, labels: ['fixture'] });
});

test('graphicsMode provenance is optional, validated and absent from legacy exchange projections', async () => {
  const legacy = createRunRecord({ ...base });
  assert.equal(legacy.graphicsMode, null);
  assert.equal(createRunRecord({ ...base, graphicsMode: null }).graphicsMode, null);
  assert.equal(createRunRecord({ ...base, graphicsMode: undefined }).graphicsMode, null);
  const legacyForeign = toForeignRun(legacy);
  const legacyDescriptor = await toArtifactDescriptor(legacy);
  for (const graphicsMode of ['webgl', 'fallback']) {
    const record = createRunRecord({ ...base, graphicsMode });
    assert.equal(record.graphicsMode, graphicsMode);
    assert.deepEqual(toForeignRun(record), legacyForeign);
    assert.deepEqual(await toArtifactDescriptor(record), legacyDescriptor);
    assert.deepEqual(artifactBytesFor(record), artifactBytesFor(legacy));
    assert.equal('graphicsMode' in toForeignRun(record), false);
  }
  for (const graphicsMode of ['software', '', 0, false, {}, []]) {
    assert.throws(() => createRunRecord({ ...base, graphicsMode }), TypeError);
  }
});

test('run records reject nonfinite payload numbers without inserting registry entries', () => {
  const registry = createRunRegistry();
  const cases = [
    { payload: { nested: { samples: [0, { value: NaN }] } }, path: 'runRecord.payload.nested.samples[1].value' },
    { payload: { nested: [{ values: [Infinity] }] }, path: 'runRecord.payload.nested[0].values[0]' },
    { payload: { nested: { samples: [[-Infinity]] } }, path: 'runRecord.payload.nested.samples[0][0]' },
  ];
  for (const { payload, path } of cases) {
    for (const add of [() => createRunRecord({ ...base, payload }), () => registry.add({ ...base, payload })]) {
      assert.throws(add, error => {
        assert.ok(error instanceof TypeError);
        assert.match(error.message, new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.match(error.message, /finite number/);
        return true;
      });
    }
  }
  assert.equal(registry.size(), 0);
  assert.deepEqual(registry.list(), []);
});


test('payload getters are evaluated once into the validated stored snapshot', () => {
  const makePayload = () => {
    let reads = 0;
    return {
      payload: Object.defineProperty({}, 'estimate', {
        enumerable: true,
        get: () => { reads += 1; return reads === 1 ? 0.5 : NaN; },
      }),
      reads: () => reads,
    };
  };
  const direct = makePayload();
  const record = createRunRecord({ ...base, payload: direct.payload });
  assert.equal(direct.reads(), 1);
  assert.equal(record.payload.estimate, 0.5);
  assert.equal(Object.getOwnPropertyDescriptor(record.payload, 'estimate').get, undefined);

  const registered = makePayload();
  const registry = createRunRegistry();
  const added = registry.add({ ...base, payload: registered.payload });
  assert.equal(registered.reads(), 1);
  assert.equal(added.record.payload.estimate, 0.5);
  assert.equal(registry.get(base.id).payload.estimate, 0.5);
  assert.equal(registry.size(), 1);
});

test('getter exceptions and nonfinite getter values reject before registry insertion', () => {
  const registry = createRunRegistry();
  const payloads = [
    Object.defineProperty({}, 'estimate', { enumerable: true, get: () => NaN }),
    Object.defineProperty({}, 'estimate', { enumerable: true, get: () => { throw new Error('payload getter failed'); } }),
  ];
  for (const payload of payloads) {
    assert.throws(() => createRunRecord({ ...base, payload }));
    assert.throws(() => registry.add({ ...base, payload }));
  }
  assert.equal(registry.size(), 0);
  assert.deepEqual(registry.list(), []);
});

test('payload cycles reject with controlled path errors before registry insertion', () => {
  const self = { name: 'self' };
  self.self = self;
  const left = { name: 'left' };
  const right = { name: 'right', left };
  left.right = right;
  const cases = [
    { payload: self, path: 'runRecord.payload.self', target: 'runRecord.payload' },
    { payload: left, path: 'runRecord.payload.right.left', target: 'runRecord.payload' },
  ];
  const registry = createRunRegistry();
  for (const { payload, path, target } of cases) {
    for (const add of [() => createRunRecord({ ...base, payload }), () => registry.add({ ...base, payload })]) {
      assert.throws(add, error => {
        assert.ok(error instanceof TypeError);
        assert.match(error.message, /cycle/);
        assert.ok(error.message.includes(path), error.message);
        assert.ok(error.message.includes(target), error.message);
        return true;
      });
    }
  }
  assert.equal(registry.size(), 0);
  assert.deepEqual(registry.list(), []);
});

test('shared noncyclic payload references are allowed and cloned without caller aliases', () => {
  const shared = { value: 2 };
  const payload = { left: shared, right: shared };
  const record = createRunRecord({ ...base, payload });
  assert.deepEqual(record.payload, payload);
  assert.strictEqual(record.payload.left, record.payload.right);
  assert.notStrictEqual(record.payload.left, shared);
  shared.value = 99;
  assert.equal(record.payload.left.value, 2);
  assert.equal(record.payload.right.value, 2);
  const registry = createRunRegistry();
  registry.add({ ...base, payload });
  assert.equal(registry.size(), 1);
  assert.deepEqual(registry.get(base.id).payload, { left: { value: 99 }, right: { value: 99 } });
});

test('Date payloads retain their built-in identity and ISO JSON serialization', () => {
  const capturedAt = new Date('2026-11-04T12:34:56.789Z');
  const payload = { capturedAt, repeated: [capturedAt] };
  const record = createRunRecord({ ...base, payload });
  assert.ok(record.payload.capturedAt instanceof Date);
  assert.notStrictEqual(record.payload.capturedAt, capturedAt);
  assert.strictEqual(record.payload.capturedAt, record.payload.repeated[0]);
  assert.equal(record.payload.capturedAt.toISOString(), capturedAt.toISOString());
  assert.equal(new TextDecoder().decode(artifactBytesFor(record)), `${JSON.stringify(payload, null, 2)}\n`);
  assert.match(new TextDecoder().decode(artifactBytesFor(record)), /"capturedAt": "2026-11-04T12:34:56\.789Z"/);
});

test('finite numbers, zero and null retain their payload serialization and exchange projection', () => {
  const payload = { finite: -123.45, zero: 0, nullValue: null, nested: { values: [0, 1.25, null] } };
  const record = createRunRecord({ ...base, payload, graphicsMode: 'fallback' });
  assert.deepEqual(record.payload, payload);
  assert.equal(new TextDecoder().decode(artifactBytesFor(record)), `${JSON.stringify(payload, null, 2)}\n`);
  assert.equal(toForeignRun(record).status, base.status);
  const registry = createRunRegistry();
  registry.add({ ...base, payload });
  assert.equal(registry.size(), 1);
  assert.deepEqual(registry.get(base.id).payload, payload);
});
