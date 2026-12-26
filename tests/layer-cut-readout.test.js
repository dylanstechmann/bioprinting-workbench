import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, scaffold } from '../src/model.js';
import { solveOxygen3D, OXYGEN_DEFAULTS, extractOxygenSlice } from '../src/oxygen3d.js';
import {
  summarizeLayerBuild,
  cutPlaneSliceIndex,
  sampleCutPlaneField,
  LAYER_SCRUB_NOTICE,
  CUT_PLANE_FIELD_NOTICE,
} from '../src/layer-cut-readout.js';
import { createLayerCutReadoutUI } from '../src/layer-cut-readout-ui.js';
import { createScientificViews } from '../src/scientific-views.js';

class FakeObj {
  constructor() {
    this.children = [];
    this.position = { x: 0, y: 0, z: 0, set: (x, y, z) => Object.assign(this.position, { x, y, z }) };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.userData = {};
    this.visible = true;
    this.material = null;
    this.geometry = null;
  }
  add(...objs) { this.children.push(...objs); }
  remove(obj) { this.children = this.children.filter(c => c !== obj); }
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); }
}
class FakeGeom { constructor(...args) { this.args = args; this.disposed = false; } dispose() { this.disposed = true; } }
class FakeMat { constructor(params) { Object.assign(this, params); this.disposed = false; } dispose() { this.disposed = true; } }
const FakeTHREE = {
  Group: class extends FakeObj {},
  Mesh: class extends FakeObj { constructor(g, m) { super(); this.geometry = g; this.material = m; } },
  PlaneGeometry: FakeGeom, BoxGeometry: FakeGeom, SphereGeometry: FakeGeom,
  MeshBasicMaterial: FakeMat, MeshStandardMaterial: FakeMat,
  Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } },
  Plane: class { constructor(n, c) { this.normal = n; this.constant = c; } },
};

test('summarizeLayerBuild computes exact layer filament counts and orientations', () => {
  const full = summarizeLayerBuild(DEFAULTS);
  assert.equal(full.totalLayers, 6);
  assert.equal(full.visibleLayers, 6);
  assert.equal(full.totalFilaments, scaffold(DEFAULTS).length);
  assert.equal(full.visibleFilaments, full.totalFilaments);
  assert.equal(full.activeLayerOrientation, 'Z-axis pass');
  assert.equal(full.notice, LAYER_SCRUB_NOTICE);

  const partial = summarizeLayerBuild({ ...DEFAULTS, layers: 7, spacing: 0.30 }, 3);
  assert.equal(partial.visibleLayers, 3);
  assert.equal(partial.activeLayerOrientation, 'X-axis pass');
  assert.equal(partial.perLayer.filter(l => l.visible).length, 3);
  assert.ok(partial.visibleFilaments < partial.totalFilaments);

  assert.throws(() => summarizeLayerBuild(DEFAULTS, 0), RangeError);
  assert.throws(() => summarizeLayerBuild(DEFAULTS, 7), RangeError);
  assert.throws(() => summarizeLayerBuild(DEFAULTS, 2.5), RangeError);
});

test('sampleCutPlaneField syncs box-oxygen-slice and slab-profile readouts exactly to cutPlane', () => {
  assert.equal(cutPlaneSliceIndex(9, null), 4);
  assert.equal(cutPlaneSliceIndex(9, { axis: 'x', fraction: 0 }), 0);
  assert.equal(cutPlaneSliceIndex(9, { axis: 'x', fraction: 1 }), 8);
  assert.equal(cutPlaneSliceIndex(17, { axis: 'z', fraction: 0.5 }), 8);

  const solved = solveOxygen3D({ ...OXYGEN_DEFAULTS, resolution: 9, demand: 1.2, boundaryMode: 'slab-x' });
  const sample = sampleCutPlaneField({
    cutPlane: { axis: 'x', fraction: 0.25 },
    activeOverlayIds: ['box-oxygen-slice', 'slab-profile'],
    boxSnapshot: { settings: solved.settings, values: solved.values },
    slabDemand: 1.2,
  });
  assert.equal(sample.notice, CUT_PLANE_FIELD_NOTICE);
  assert.equal(sample.boxReadout.status, 'ready');
  assert.equal(sample.boxReadout.axis, 'x');
  assert.equal(sample.boxReadout.index, 2);
  const directSlice = extractOxygenSlice(solved, 'x', 2);
  assert.equal(sample.boxReadout.coordinate, directSlice.coordinate);
  assert.equal(sample.boxReadout.centerline.length, 9);

  // Slab readout at x = -1 + 2 * 0.25 = -0.5 -> c(-0.5) = 1 - 0.6 * (1 - 0.25) = 0.55
  assert.equal(sample.slabReadout.variesAlongCutAxis, true);
  assert.ok(Math.abs(sample.slabReadout.sampledX - (-0.5)) < 1e-12);
  assert.ok(Math.abs(sample.slabReadout.sampledConcentration - 0.55) < 1e-12);

  // Y-axis cut leaves 1D x-slab center reported with variesAlongCutAxis=false
  const sampleY = sampleCutPlaneField({
    cutPlane: { axis: 'y', fraction: 0.8 },
    activeOverlayIds: ['slab-profile'],
    boxSnapshot: null,
    slabDemand: 1.0,
  });
  assert.equal(sampleY.slabReadout.variesAlongCutAxis, false);
  assert.equal(sampleY.slabReadout.sampledX, 0);
  assert.equal(sampleY.slabReadout.sampledConcentration, 0.5);

  // Missing box snapshot reports unavailable cleanly
  const unavail = sampleCutPlaneField({
    cutPlane: null,
    activeOverlayIds: ['box-oxygen-slice'],
    boxSnapshot: null,
    slabDemand: 1,
  });
  assert.equal(unavail.boxReadout.status, 'unavailable');
});

test('scientific-views construct group updates layer visibility, disposes old geometries, and preserves representation switching', () => {
  const parent = new FakeTHREE.Group();
  const views = createScientificViews({ THREE: FakeTHREE, parent });
  views.setScale('construct');
  const construct = views.group.children.find(g => g.name === 'presentation-construct');
  const initialMeshes = construct.children.filter(c => c.userData.constructFilament);
  assert.equal(initialMeshes.length, 42);

  views.setConstructBuild(DEFAULTS, 2);
  assert.equal(views.diagnostics().constructVisibleLayers, 2);
  assert.equal(initialMeshes.filter(m => m.visible).length, 14);
  assert.equal(initialMeshes.filter(m => m.userData.layer === 1).every(m => m.material === construct.userData.constructMaterials.activeLayerMat), true);

  // Switching to model-field hides all filaments; switching back restores only the 2 scrubbed layers
  views.setRepresentation('model-field');
  assert.equal(initialMeshes.some(m => m.visible), false);
  views.setRepresentation('illustration');
  assert.equal(initialMeshes.filter(m => m.visible).length, 14);

  // Changing spacing/layers rebuilds and disposes prior filament geometries
  views.setConstructBuild({ ...DEFAULTS, layers: 4, spacing: 0.5 }, 3);
  assert.ok(initialMeshes.every(m => m.geometry.disposed));
  const rebuilt = construct.children.filter(c => c.userData.constructFilament);
  assert.equal(rebuilt.length, scaffold({ ...DEFAULTS, layers: 4, spacing: 0.5 }).length);
  assert.equal(rebuilt.filter(m => m.visible).length, rebuilt.filter(m => m.userData.layer < 3).length);

  views.dispose();
  assert.ok(rebuilt.every(m => m.geometry.disposed));
  assert.equal(construct.userData.constructMaterials.baseMat.disposed, true);
  assert.equal(construct.userData.constructMaterials.activeLayerMat.disposed, true);
});

test('layer-cut readout UI scrubs layers, renders profile SVG, and detaches listeners on dispose', () => {
  const prevDoc = globalThis.document;
  const byId = new Map();
  const make = tag => ({
    tagName: tag, children: [], attrs: {}, listeners: new Map(), textContent: '', value: '', min: '', max: '', className: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = [...items]; },
    addEventListener(name, fn) { this.listeners.set(name, fn); },
    removeEventListener(name, fn) { if (this.listeners.get(name) === fn) this.listeners.delete(name); },
  });
  globalThis.document = { createElement: make, createElementNS: (_ns, tag) => make(tag) };
  const $ = id => { if (!byId.has(id)) byId.set(id, make('div')); return byId.get(id); };
  try {
    const solved = solveOxygen3D({ ...OXYGEN_DEFAULTS, resolution: 9, demand: 1 });
    let lastSummary = null;
    const ui = createLayerCutReadoutUI({
      elements: $,
      getParameters: () => ({ ...DEFAULTS }),
      getPresentationState: () => ({ cutPlane: { axis: 'x', fraction: 0.5 }, overlayIds: ['box-oxygen-slice', 'slab-profile'] }),
      getBoxSnapshot: () => ({ snapshot: { settings: solved.settings, values: solved.values }, reason: null }),
      getSlabDemand: () => 1,
      onLayerScrubChange: s => { lastSummary = s; },
    });
    assert.equal(lastSummary.visibleLayers, 6);
    assert.match($('presentation-layer-readout').textContent, /never a printer toolpath/i);
    assert.ok($('cut-plane-profile-svg').children.some(c => c.tagName === 'polyline'));

    $('presentation-layer-scrub').value = '2';
    $('presentation-layer-scrub').listeners.get('input')();
    assert.equal(ui.getVisibleLayers(), 2);
    assert.equal(lastSummary.visibleLayers, 2);

    $('presentation-layer-all').listeners.get('click')();
    assert.equal(ui.getVisibleLayers(), 6);

    ui.dispose();
    assert.equal($('presentation-layer-scrub').listeners.size, 0);
    assert.equal($('presentation-layer-all').listeners.size, 0);

    // Non-WebGL fallback renders consistent guidance without telling users to enable disabled overlays
    const fallbackUI = createLayerCutReadoutUI({
      elements: $,
      getParameters: () => ({ ...DEFAULTS }),
      getPresentationState: () => ({ cutPlane: null, overlayIds: [] }),
      getBoxSnapshot: () => ({ snapshot: null, reason: null }),
      getSlabDemand: () => 1,
      webglAvailable: false,
    });
    const readoutText = $('cut-plane-readout').children.map(c => c.textContent).join(' ');
    assert.match(readoutText, /require WebGL/i);
    assert.doesNotMatch(readoutText, /Activate box-oxygen-slice/i);
    fallbackUI.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});
