import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProgramGraphLayout,
  inspectProgramNode,
  PROGRAM_GRAPH_VIEWBOX,
} from '../src/research-program-graph.js';
import { createResearchProgramGraphUI } from '../src/research-program-graph-ui.js';
import { getProgramNodes } from '../src/research-program.js';

function makeFakeDom() {
  const byId = new Map();
  const make = tag => ({
    tagName: tag, children: [], attrs: {}, listeners: new Map(), textContent: '', className: '', type: '', id: '', focused: false,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = [...items]; },
    addEventListener(name, fn) {
      if (!this.listeners.has(name)) this.listeners.set(name, new Set());
      this.listeners.get(name).add(fn);
    },
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); },
    focus() { this.focused = true; },
  });
  const doc = { createElement: make, createElementNS: (_ns, tag) => make(tag) };
  const $ = id => { if (!byId.has(id)) byId.set(id, make('div')); return byId.get(id); };
  return { doc, $ };
}

test('program graph layout covers all 13 nodes inside viewBox with non-overlapping boxes and exact edges', () => {
  const layout = buildProgramGraphLayout();
  assert.equal(layout.nodes.length, 13);
  const expectedEdges = getProgramNodes().reduce((sum, n) => sum + n.dependencyIds.length, 0);
  assert.equal(layout.edges.length, expectedEdges);

  // Every node box sits strictly inside viewBox bounds with margin, and no two boxes overlap
  for (const n of layout.nodes) {
    assert.ok(n.x - n.width / 2 >= 8, `${n.id} left margin`);
    assert.ok(n.x + n.width / 2 <= PROGRAM_GRAPH_VIEWBOX.width - 8, `${n.id} right margin`);
    assert.ok(n.y - n.height / 2 >= 8, `${n.id} top margin`);
    assert.ok(n.y + n.height / 2 <= PROGRAM_GRAPH_VIEWBOX.height - 40, `${n.id} bottom margin above legend`);
  }
  for (let i = 0; i < layout.nodes.length; i++) {
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const a = layout.nodes[i], b = layout.nodes[j];
      const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
      const overlapY = Math.abs(a.y - b.y) < (a.height + b.height) / 2;
      assert.equal(overlapX && overlapY, false, `nodes ${a.id} and ${b.id} must not overlap`);
    }
  }
});

test('inspectProgramNode computes transitive upstream, downstream, floor, inferences, and linked atlas targets', () => {
  const vasc = inspectProgramNode('vascularized-volume-printing');
  assert.deepEqual(vasc.upstreamIds, ['genome-stability-gate', 'stem-cell-supply']);
  assert.deepEqual(vasc.firstOrderInferences.map(i => i.id), [
    'genome-stability-gate',
    'stem-cell-supply',
    'vascularized-volume-printing',
  ]);
  assert.deepEqual(new Set(vasc.downstreamIds), new Set(['functional-tissue-verification', 'host-integration']));
  assert.equal(vasc.evidenceFloor, 'animal-or-in-vitro');
  assert.equal(vasc.firstOrderInferences.length, 3);
  assert.deepEqual(vasc.linkedAtlasTargets.map(t => t.id).sort(), ['lung-alveoli', 'skeletal-muscle']);

  const host = inspectProgramNode('host-integration');
  assert.deepEqual(host.upstreamIds, [
    'genome-stability-gate',
    'stem-cell-supply',
    'vascularized-volume-printing',
    'functional-tissue-verification',
  ]);
  assert.equal(host.downstreamIds.length, 0);
  assert.equal(host.evidenceFloor, 'theory');
  assert.deepEqual(host.linkedAtlasTargets.map(t => t.id), ['gingiva']);

  const clocks = inspectProgramNode('aging-biomarkers');
  assert.equal(clocks.upstreamIds.length, 0);
  assert.equal(clocks.downstreamIds.length, 5);
  assert.equal(clocks.evidenceFloor, 'human-measured');

  assert.throws(() => inspectProgramNode('nonexistent-node'), RangeError);
});

test('research program DAG UI supports keyboard navigation, BUILD toggling, atlas links, and clean dispose', () => {
  const prevDoc = globalThis.document;
  const { doc, $ } = makeFakeDom();
  globalThis.document = doc;
  try {
    const toggled = [];
    const openedAtlas = [];
    let selectedBuildIds = ['stem-cell-supply'];
    const ui = createResearchProgramGraphUI({
      elements: $,
      getSelectedBuildIds: () => selectedBuildIds,
      onToggleBuildNode: id => {
        toggled.push(id);
        selectedBuildIds = selectedBuildIds.includes(id)
          ? selectedBuildIds.filter(x => x !== id)
          : [...selectedBuildIds, id];
        ui.render();
      },
      onOpenAtlasTarget: id => openedAtlas.push(id),
    });

    assert.equal($('program-dag').attrs.role, 'group');
    const dagNodes = $('program-dag').children.filter(c => c.attrs.class === 'dag-node');
    assert.equal(dagNodes.length, 13);
    assert.equal(ui.getFocusedNodeId(), 'vascularized-volume-printing');

    // Click BUILD toggle while focused -> retains focus on rebuilt toggle button
    const toggleBtn = $('program-dag-inspector').children.find(c => c.id === 'program-dag-toggle-build');
    assert.ok(toggleBtn);
    doc.activeElement = toggleBtn;
    [...toggleBtn.listeners.get('click')][0]();
    assert.deepEqual(toggled, ['vascularized-volume-printing']);
    const rebuiltToggleBtn = $('program-dag-inspector').children.find(c => c.id === 'program-dag-toggle-build');
    assert.equal(rebuiltToggleBtn.focused, true, 'toggling BUILD while focused must restore focus on the button');
    doc.activeElement = null;

    // Keyboard ArrowRight moves focus to next node
    const focused = $('program-dag').children.find(c => c.attrs['data-program-node'] === 'vascularized-volume-printing');
    [...focused.listeners.get('keydown')][0]({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(ui.getFocusedNodeId(), 'functional-tissue-verification');

    // Focus host-integration and click its linked gingiva atlas button
    ui.focusNode('host-integration');
    const findButtons = node => {
      const out = [];
      if (node.tagName === 'button' && node.className === 'dag-atlas-link') out.push(node);
      for (const c of node.children ?? []) out.push(...findButtons(c));
      return out;
    };
    const atlasBtns = findButtons($('program-dag-inspector'));
    assert.equal(atlasBtns.length, 1);
    [...atlasBtns[0].listeners.get('click')][0]();
    assert.deepEqual(openedAtlas, ['gingiva']);

    const beforeDisposeNodes = $('program-dag').children.filter(c => c.attrs.class === 'dag-node');
    ui.dispose();
    assert.ok(beforeDisposeNodes.every(n => (n.listeners.get('click')?.size ?? 0) === 0));
  } finally {
    globalThis.document = prevDoc;
  }
});
