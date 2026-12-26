import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHORTCUT_GROUPS,
  isEditableTarget,
  createShortcutsDrawerUI,
} from '../src/shortcuts-drawer-ui.js';

function makeFakeEnv() {
  const byId = new Map();
  const make = tag => {
    const el = {
      tagName: tag, children: [], attrs: {}, listeners: new Map(),
      textContent: '', className: '', open: false, returnValue: '',
      setAttribute(k, v) { this.attrs[k] = String(v); },
      removeAttribute(k) { delete this.attrs[k]; },
      getAttribute(k) { return this.attrs[k] ?? null; },
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = [...items]; },
      addEventListener(name, fn) {
        if (!this.listeners.has(name)) this.listeners.set(name, new Set());
        this.listeners.get(name).add(fn);
      },
      removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); },
      showModal() { this.open = true; },
      close() {
        this.open = false;
        for (const fn of this.listeners.get('close') ?? []) fn();
      },
      getBoundingClientRect() { return { left: 100, right: 500, top: 100, bottom: 400 }; },
    };
    return el;
  };
  const docListeners = new Map();
  const doc = {
    createElement: make,
    addEventListener(name, fn) {
      if (!docListeners.has(name)) docListeners.set(name, new Set());
      docListeners.get(name).add(fn);
    },
    removeEventListener(name, fn) { docListeners.get(name)?.delete(fn); },
    dispatch(name, event) {
      for (const fn of [...(docListeners.get(name) ?? [])]) fn(event);
    },
    docListeners,
  };
  const $ = id => { if (!byId.has(id)) byId.set(id, make(id.includes('dialog') ? 'dialog' : 'div')); return byId.get(id); };
  return { doc, $, byId };
}

test('isEditableTarget accurately guards text inputs, selects, textareas and contenteditable nodes', () => {
  assert.equal(isEditableTarget({ tagName: 'INPUT' }), true);
  assert.equal(isEditableTarget({ tagName: 'textarea' }), true);
  assert.equal(isEditableTarget({ tagName: 'SELECT' }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: 'BODY' }), false);
  assert.equal(isEditableTarget({ tagName: 'CANVAS' }), false);
  assert.equal(isEditableTarget(null), false);
});

test('shortcuts drawer toggles via ? and button, ignores editable targets, routes workspace/camera/timeline actions, and disposes cleanly', () => {
  const { doc, $ } = makeFakeEnv();
  const events = [];
  const ui = createShortcutsDrawerUI({
    elements: $,
    doc,
    actions: {
      activateArea: area => events.push(['area', area]),
      togglePlay: () => { events.push(['play']); return true; },
      resetTimeline: () => { events.push(['reset']); return true; },
      stepTimeline: delta => { events.push(['step', delta]); return true; },
      setCamera: cam => { events.push(['camera', cam]); return true; },
      toggleCutaway: () => { events.push(['cutaway']); return true; },
      toggleMagnify: () => { events.push(['magnify']); return true; },
    },
  });

  assert.equal($('shortcuts-list').children.length, SHORTCUT_GROUPS.length);
  assert.equal(ui.isOpen(), false);

  // Typing ? inside an <input> must NOT open the drawer
  doc.dispatch('keydown', { key: '?', target: { tagName: 'INPUT' } });
  assert.equal(ui.isOpen(), false);

  // Pressing ? outside inputs opens the modal drawer
  let prevented = false;
  doc.dispatch('keydown', { key: '?', target: { tagName: 'BODY' }, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(ui.isOpen(), true);
  assert.equal($('shortcuts-trigger').attrs['aria-expanded'], 'true');

  // While open, other shortcuts (e.g. '2') do not fire behind the modal
  doc.dispatch('keydown', { key: '2', target: { tagName: 'BODY' } });
  assert.equal(events.length, 0);

  // Pressing ? again closes the drawer
  doc.dispatch('keydown', { key: '?', target: { tagName: 'BODY' } });
  assert.equal(ui.isOpen(), false);

  // Global shortcuts work cleanly when drawer is closed and target is non-editable
  doc.dispatch('keydown', { key: '2', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: ' ', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: ' ', target: { tagName: 'BUTTON' } }); // ignored on buttons!
  doc.dispatch('keydown', { key: 'r', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: ']', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: '[', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: 'c', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: 'x', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: 'm', target: { tagName: 'BODY' } });
  doc.dispatch('keydown', { key: 'r', ctrlKey: true, target: { tagName: 'BODY' } }); // modifier ignored!

  assert.deepEqual(events, [
    ['area', 'models'],
    ['play'],
    ['reset'],
    ['step', 0.25],
    ['step', -0.25],
    ['camera', 'construct'],
    ['cutaway'],
    ['magnify'],
  ]);

  // Light-dismiss fallback closes dialog when pointerdown + pointerup occur outside bounds
  ui.open();
  assert.equal(ui.isOpen(), true);
  for (const fn of $('shortcuts-dialog').listeners.get('pointerdown') ?? []) fn({ clientX: 20, clientY: 20 });
  for (const fn of $('shortcuts-dialog').listeners.get('pointerup') ?? []) fn({ clientX: 20, clientY: 20 });
  assert.equal(ui.isOpen(), false);

  ui.dispose();
  assert.equal(doc.docListeners.get('keydown')?.size ?? 0, 0);
});
