import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createResearchCockpitUI } from '../src/research-cockpit-ui.js';
import { emptyExchangeState } from '../src/research-exchange.js';
import { createHypothesisWorkspace } from '../src/hypothesis-workspace.js';
import { createRunRegistry, toForeignRun } from '../src/run-records.js';

function stubEnv() {
  const make = () => ({
    children: [], value: '', textContent: '', className: '', disabled: false, listeners: new Map(),
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    addEventListener(name, fn) { this.listeners.set(name, fn); },
    removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); },
  });
  const nodes = new Map();
  return { $: id => { if (!nodes.has(id)) nodes.set(id, make()); return nodes.get(id); }, nodes };
}
const minimalBundleText = JSON.stringify({
  schema: 'bioprinting-workbench/research-exchange/1', bundleId: 'bundle-x', createdAt: '2026-11-03T12:00:00Z',
  producer: { application: 'test', version: '1', executedBy: 'agent' },
  sourceRevision: { commit: null, dirty: true, implementationSha256: null },
  hypotheses: [{
    id: 'hyp-x', revision: 1, title: '<img src=x onerror=alert(1)>', question: 'q', scope: 's', claimBoundary: 'cb',
    status: 'draft', system: 'sys', mechanism: 'm',
    alternatives: [{ id: 'a1', prediction: 'p', falsifier: 'f' }, { id: 'a2', prediction: 'p', falsifier: 'f' }],
    predictions: [], falsifiers: [], confounders: [], missingMeasurements: [], modelIds: [],
    supportingEvidenceIds: [], contradictingEvidenceIds: [], queryPlanIds: [], parentHypothesisIds: [],
    authorship: { createdBy: 'agent', method: 'test', reviewedBy: null }, reviewStatus: 'unreviewed',
  }],
  queries: [], modelRuns: [], evidence: [], artifacts: [],
  privacyClassification: 'private', publicationReviewStatus: 'not-approved',
});

test('the cockpit previews inertly, applies on explicit action and renders XSS as text', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => stubEnv().$('row') };
  try {
    const changes = [];
    const ui = createResearchCockpitUI({ elements: $, onChange: state => changes.push(state) });
    assert.equal(ui.getState().hypotheses.length, 0);
    const importListener = $('cockpit-import').listeners.get('change');
    await importListener({ target: { files: [{ text: async () => minimalBundleText }], value: 'x' } });
    assert.match($('cockpit-status').textContent, /Preview ready/);
    assert.equal(ui.getState().hypotheses.length, 0, 'preview alone never writes');
    assert.equal($('cockpit-apply').disabled, false);
    await $('cockpit-apply').listeners.get('click')();
    assert.equal(ui.getState().hypotheses.length, 1);
    assert.equal(changes.length, 1);
    const rendered = $('cockpit-cards').children.map(child => child.textContent).join(' ');
    assert.ok(rendered.includes('<img src=x onerror=alert(1)>'), 'markup renders as inert text');
    assert.equal($('cockpit-cards').children.every(row => row.children.length === 0), true, 'no markup nodes are ever created');
    await $('cockpit-export').listeners.get('click')();
    const exported = JSON.parse($('cockpit-export-output').value);
    assert.equal(exported.publicationReviewStatus, 'not-approved');
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});

test('the cockpit surfaces import errors without changing state', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => stubEnv().$('row') };
  try {
    const ui = createResearchCockpitUI({ elements: $ });
    await $('cockpit-import').listeners.get('change')({ target: { files: [{ text: async () => '{"schema":"other/1"}' }], value: 'x' } });
    assert.match($('cockpit-status').textContent, /schema/i);
    assert.deepEqual(ui.getState(), emptyExchangeState());
    ui.dispose();
  } finally {
    globalThis.document = original;
  }
});

test('newer imports, state replacement and disposal invalidate pending asynchronous reads', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => stubEnv().$('row') };
  try {
    const ui = createResearchCockpitUI({ elements: $ });
    const importFile = $('cockpit-import').listeners.get('change');
    let finish;
    const slow = importFile({ target: { files: [{ text: () => new Promise(resolve => { finish = resolve; }) }] } });
    await importFile({ target: { files: [{ text: async () => minimalBundleText.replace('bundle-x', 'bundle-new') }] } });
    finish(minimalBundleText);
    await slow;
    assert.match($('cockpit-status').textContent, /bundle-new/);
    ui.setState(emptyExchangeState());
    assert.equal($('cockpit-apply').disabled, true);
    const after = importFile({ target: { files: [{ text: () => new Promise(resolve => { finish = resolve; }) }] } });
    ui.dispose();
    const status = $('cockpit-status').textContent;
    finish(minimalBundleText);
    await after;
    assert.equal($('cockpit-status').textContent, status);
    assert.deepEqual(ui.getState(), emptyExchangeState());
  } finally { globalThis.document = original; }
});

test('refreshRuns shows newly captured native runs unselected without touching prior state', () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => stubEnv().$('row') };
  try {
    const registry = createRunRegistry();
    registry.add({ id: 'run-a', kind: 'sweep-run', modelId: 'box-oxygen', status: 'succeeded', createdAt: '2026-11-04T00:00:00Z', payload: { spec: {}, summary: {}, points: [] }, artifactFileName: 'run-a.json' });
    const ui = createResearchCockpitUI({ elements: $, runRegistry: registry });
    const labelFor = id => $('cockpit-selection').children.find(child =>
      [child.textContent, ...child.children.map(node => String(node.textContent ?? ''))].join(' ').includes(`modelRuns: ${id}`));
    assert.ok(labelFor('run-a'), 'captured native runs are selectable');
    assert.equal(labelFor('run-a').children[0].checked, true, 'first-listed runs start selected');
    registry.add({ id: 'run-b', kind: 'sweep-run', modelId: 'slab-oxygen', status: 'failed', createdAt: '2026-11-04T00:00:01Z', payload: { spec: {}, summary: {}, points: [] }, artifactFileName: 'run-b.json' });
    ui.refreshRuns();
    assert.ok(labelFor('run-b'), 'new runs appear after refreshRuns');
    assert.equal(labelFor('run-b').children[0].checked, false, 'new runs stay unselected');
    assert.equal(labelFor('run-a').children[0].checked, true, 'prior selection survives the refresh');
    ui.dispose();
  } finally { globalThis.document = original; }
});


test('optional cockpit edit hands off the latest defensive card clone without other actions', () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => stubEnv().$('row') };
  try {
    const withoutCallback = createResearchCockpitUI({ elements: $ });
    withoutCallback.setState({ ...emptyExchangeState(), hypotheses: JSON.parse(minimalBundleText).hypotheses });
    assert.equal($('cockpit-cards').children.some(node => node.id === 'cockpit-edit-hyp-x'), false);
    withoutCallback.dispose();

    const edited = [], changes = [];
    const ui = createResearchCockpitUI({ elements: $, onEditCard: card => edited.push(card), onChange: state => changes.push(state) });
    const initial = JSON.parse(minimalBundleText).hypotheses[0];
    ui.setState({ ...emptyExchangeState(), hypotheses: [initial] });
    const listener = $('cockpit-cards').listeners.get('click');
    assert.equal(typeof listener, 'function');
    const button = $('cockpit-cards').children.find(node => node.id === 'cockpit-edit-hyp-x');
    assert.ok(button);
    assert.match(button.textContent, /Edit hyp-x/);
    ui.setState({ ...emptyExchangeState(), hypotheses: [{ ...initial, revision: 4, title: '<b>latest hostile title</b>' }] });
    assert.equal($('cockpit-cards').listeners.get('click'), listener);
    listener({ target: button });
    assert.equal(edited.length, 1);
    assert.equal(edited[0].revision, 4);
    assert.equal(edited[0].title, '<b>latest hostile title</b>');
    edited[0].title = 'mutated by receiver';
    edited[0].alternatives[0].prediction = 'mutated';
    assert.equal(ui.getState().hypotheses[0].title, '<b>latest hostile title</b>');
    assert.equal(ui.getState().hypotheses[0].alternatives[0].prediction, 'p');
    assert.equal(changes.length, 0, 'editing does not apply, import or synchronize a bundle');
    assert.equal($('cockpit-export-output').value, '', 'editing does not export');
    assert.equal($('cockpit-downloads').children.length, 0, 'editing does not create a download');
    assert.equal($('cockpit-preview').children[0].textContent.includes('No bundle loaded'), true);
    ui.dispose();
    assert.equal($('cockpit-cards').listeners.size, 0);
    listener({ target: button });
    assert.equal(edited.length, 1, 'disposed handoff is inert');
  } finally { globalThis.document = original; }
});

test('replacing an unreadable sidecar clears the previous verified export and its bytes', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  globalThis.document = { createElement: () => stubEnv().$('row') };
  const ui = createResearchCockpitUI({ elements: $ });
  try {
    const fixture = name => readFileSync(new URL('./fixtures/research-exchange/' + name, import.meta.url));
    await $('cockpit-import').listeners.get('change')({
      target: { files: [{ text: async () => fixture('roundtrip.json').toString('utf8') }] },
    });
    await $('cockpit-apply').listeners.get('click')();
    const select = file => $('cockpit-artifacts').listeners.get('change')({ target: { files: [file] } });
    const exportFiles = $('cockpit-export').listeners.get('click');
    const bytes = fixture('synthetic.json');
    await select({ name: 'synthetic.json', size: bytes.length, arrayBuffer: async () => bytes });
    await exportFiles();
    assert.equal($('cockpit-downloads').children.length, 2);
    await select({ name: 'synthetic.json', size: bytes.length, arrayBuffer: async () => { throw new Error('read failed'); } });
    assert.equal($('cockpit-export-output').value, '');
    await exportFiles();
    assert.match($('cockpit-status').textContent, /Artifact bytes unavailable/);
    assert.equal($('cockpit-downloads').children.length, 0);
  } finally {
    ui.dispose();
    globalThis.document = original;
  }
});

test('cockpit displays native runs without hypotheses, preserves preview on toggle, resets artifacts input, handles anonymous foreign runs, syncs drafts non-destructively, and cleans up dynamic listeners', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  const createdInputs = [];
  const make = tag => {
    const el = {
      tag, children: [], value: '', textContent: '', className: '', disabled: false, checked: false, type: '', listeners: new Map(),
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; },
      addEventListener(name, fn) { this.listeners.set(name, fn); },
      removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); },
    };
    if (tag === 'input') createdInputs.push(el);
    return el;
  };
  globalThis.document = { createElement: make };
  const registry = createRunRegistry();
  registry.add({ id: 'native-run-1', kind: 'sweep-run', modelId: 'slab-oxygen', status: 'succeeded', createdAt: '2026-11-04T00:00:00Z', payload: { spec: {}, points: [] }, artifactFileName: 'native-run-1.json' });
  const ui = createResearchCockpitUI({ elements: $, runRegistry: registry });
  try {
    // Native runs visible even with zero hypotheses
    assert.ok($('cockpit-cards').children.some(n => n.textContent.includes('native-run-1')));
    // Load pending import preview, then toggle export checkbox -> preview must stay intact
    await $('cockpit-import').listeners.get('change')({ target: { files: [{ text: async () => minimalBundleText }], value: 'a.json' } });
    assert.equal($('cockpit-apply').disabled, false);
    const nativeCheckbox = createdInputs.find(el => el.type === 'checkbox');
    assert.ok(nativeCheckbox);
    nativeCheckbox.checked = false;
    nativeCheckbox.listeners.get('change')();
    assert.equal($('cockpit-apply').disabled, false, 'toggling export checkbox preserves pending import preview');
    // Selecting artifact files resets event.target.value
    const artifactTarget = { files: [{ name: 'synthetic.json', size: 2, arrayBuffer: async () => new Uint8Array([123, 125]) }], value: 'C:\\synthetic.json' };
    await $('cockpit-artifacts').listeners.get('change')({ target: artifactTarget });
    assert.equal(artifactTarget.value, '', '#cockpit-artifacts resets input value');
    // syncDrafts preserves pending preview and unchecked native run selection
    const draftCard = JSON.parse(minimalBundleText).hypotheses[0];
    ui.syncDrafts({ hypotheses: [{ ...draftCard, id: 'local-draft' }], queries: [] });
    assert.equal($('cockpit-apply').disabled, false, 'syncDrafts preserves pending import preview');
    const nativeLabelAfterSync = $('cockpit-selection').children.find(l => l.children.some(c => (c.textContent || '').includes('native-run-1')));
    assert.equal(nativeLabelAfterSync.children[0].checked, false, 'syncDrafts does not auto-reselect unchecked native runs');
    // Anonymous foreign run (id: null) renders disabled and does not break export
    const anonBundle = JSON.parse(minimalBundleText);
    anonBundle.modelRuns = [{ modelId: 'external-model', id: null, status: 'succeeded', note: 'anon', queryPlanId: null, deskRunId: null }];
    ui.setState({ ...emptyExchangeState(), hypotheses: anonBundle.hypotheses, modelRuns: anonBundle.modelRuns });
    const anonLabel = $('cockpit-selection').children.find(l => l.children.some(c => (c.textContent || '').includes('anonymous')));
    assert.ok(anonLabel && anonLabel.children[0].disabled === true);
    await $('cockpit-export').listeners.get('click')();
    assert.ok($('cockpit-export-output').value.includes('"hyp-x"'), 'export succeeds despite anonymous foreign run');
    // Dynamic selection checkbox listeners are cleaned up on dispose
    const activeCheckboxes = $('cockpit-selection').children.map(l => l.children[0]).filter(cb => !cb.disabled);
    assert.ok(activeCheckboxes.length >= 1 && activeCheckboxes.every(cb => cb.listeners.size === 1));
    ui.dispose();
    assert.ok(activeCheckboxes.every(cb => cb.listeners.size === 0), 'selection checkbox listeners removed on dispose');
  } finally {
    ui.dispose();
    globalThis.document = original;
  }
});

test('cockpit invalidates stale exports on syncDrafts, handles native vs imported run id collisions, clears failed stale apply, and syncs workspace on setState', async () => {
  const original = globalThis.document;
  const { $ } = stubEnv();
  const make = tag => ({
    tag, children: [], value: '', textContent: '', className: '', disabled: false, checked: false, type: '', listeners: new Map(),
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    addEventListener(name, fn) { this.listeners.set(name, fn); },
    removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); },
  });
  globalThis.document = { createElement: make };
  const workspace = createHypothesisWorkspace();
  const registry = createRunRegistry();
  const { record: nativeRun } = registry.add({
    id: 'slab-fit-1', kind: 'fit-run', modelId: 'slab-oxygen', status: 'succeeded',
    createdAt: '2026-11-04T00:00:00Z', payload: { q: 0.4 }, artifactFileName: 'slab-fit-1.json',
  });
  const ui = createResearchCockpitUI({ elements: $, workspace, runRegistry: registry });
  try {
    // Sync initial draft and export
    const cardV1 = JSON.parse(minimalBundleText).hypotheses[0];
    workspace.add(cardV1);
    ui.syncDrafts({ hypotheses: workspace.list(), queries: [] });
    await $('cockpit-export').listeners.get('click')();
    assert.ok($('cockpit-export-output').value.includes(cardV1.title));
    assert.ok($('cockpit-downloads').children.length >= 1);
    // Editing the exported hypothesis invalidates stale downloads/export text
    const cardV2 = { ...cardV1, title: 'Updated hypothesis title' };
    workspace.update(cardV1.id, cardV2);
    ui.syncDrafts({ hypotheses: workspace.list(), queries: [] });
    assert.equal($('cockpit-export-output').value, '', 'syncDrafts clears stale export text after edit');
    assert.equal($('cockpit-downloads').children.length, 0, 'syncDrafts clears stale downloads after edit');

    // Identical re-imported native run deduplicates cleanly (single checkbox, export succeeds)
    const identicalForeign = toForeignRun(nativeRun);
    ui.setState({ ...emptyExchangeState(), hypotheses: [cardV2], modelRuns: [identicalForeign] });
    assert.equal(workspace.get(cardV1.id).title, 'Updated hypothesis title', 'setState keeps workspace in sync');
    const matchingCheckboxes = $('cockpit-selection').children.filter(l => l.children.some(c => (c.textContent || '').includes('modelRuns: slab-fit-1')));
    assert.equal(matchingCheckboxes.length, 1, 'identical imported + native run deduplicates to one checkbox');
    await $('cockpit-export').listeners.get('click')();
    assert.ok($('cockpit-export-output').value.includes('"slab-fit-1"'));

    // Conflicting imported vs native run with same id shows disabled collision notice and blocks export
    const conflictingForeign = { ...identicalForeign, note: 'different imported run' };
    ui.setState({ ...emptyExchangeState(), hypotheses: [cardV2], modelRuns: [conflictingForeign] });
    const collisionLabel = $('cockpit-selection').children.find(l => l.children.some(c => (c.textContent || '').includes('collides')));
    assert.ok(collisionLabel && collisionLabel.children[0].disabled === true, 'colliding native run renders disabled');
    await $('cockpit-export').listeners.get('click')();
    assert.match($('cockpit-status').textContent, /collides/i);

    // Failed apply of stale pending preview clears pending so Apply stays disabled
    ui.setState(emptyExchangeState());
    await $('cockpit-import').listeners.get('change')({ target: { files: [{ text: async () => minimalBundleText }], value: 'a.json' } });
    assert.equal($('cockpit-apply').disabled, false);
    ui.syncDrafts({ hypotheses: [{ ...cardV1, id: 'other-card' }], queries: [] });
    await $('cockpit-apply').listeners.get('click')();
    assert.match($('cockpit-status').textContent, /stale/i);
    assert.equal($('cockpit-apply').disabled, true, 'failed stale apply keeps #cockpit-apply disabled');
  } finally {
    ui.dispose();
    globalThis.document = original;
  }
});
