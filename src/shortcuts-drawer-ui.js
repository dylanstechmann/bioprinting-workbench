// Accessible Keyboard Shortcuts Reference Drawer + non-editable-focus-guarded global
// keyboard shortcuts. Uses the native <dialog> modal pattern with progressive light-dismiss
// fallback for browsers without HTMLDialogElement.prototype.closedBy.

export const SHORTCUT_GROUPS = Object.freeze([
  Object.freeze({
    group: 'Navigation & Drawer',
    items: Object.freeze([
      Object.freeze({ keys: '?', description: 'Toggle this keyboard shortcuts reference drawer' }),
      Object.freeze({ keys: 'Esc', description: 'Close the shortcuts drawer and return focus to the invoker' }),
      Object.freeze({ keys: '1 / 2 / 3 / 4', description: 'Switch workspace tabs (Studio, Models, Research library, Evidence & limits)' }),
      Object.freeze({ keys: '← / → / Home / End', description: 'Move between workspace tabs when a tab has focus' }),
    ]),
  }),
  Object.freeze({
    group: 'Studio Timeline & Sequence',
    items: Object.freeze([
      Object.freeze({ keys: 'Space', description: 'Play or pause the storyboard sequence (on Studio tab outside controls)' }),
      Object.freeze({ keys: 'R', description: 'Reset storyboard sequence timeline to Stage 1 (on Studio tab)' }),
      Object.freeze({ keys: '[ / ]', description: 'Step timeline backward or forward by 0.25 stage units (respecting walkthrough gates)' }),
    ]),
  }),
  Object.freeze({
    group: '3D Camera & Presentation',
    items: Object.freeze([
      Object.freeze({ keys: 'V / C / T', description: 'Switch 3D camera between Lab overview, Construct view, and Top view (Studio tab, WebGL active)' }),
      Object.freeze({ keys: 'X', description: 'Toggle Reveal scaffold cutaway (Studio tab)' }),
      Object.freeze({ keys: 'M', description: 'Toggle Magnified construct inset (Studio tab, presentation only, WebGL active)' }),
      Object.freeze({ keys: 'Tab / Enter / Space / Arrows', description: 'Inspect Research Program DAG nodes and Tradeoff Explorer cells via keyboard' }),
    ]),
  }),
]);

export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (['INPUT', 'TEXTAREA', 'SELECT', 'OPTION'].includes(tag)) return true;
  if (target.isContentEditable) return true;
  if (typeof target.closest === 'function' && target.closest('[contenteditable="true"], [contenteditable=""]')) return true;
  return false;
}

function isInteractiveControl(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (['BUTTON', 'A', 'SUMMARY'].includes(tag)) return true;
  const role = target.getAttribute?.('role');
  return role === 'button' || role === 'tab' || role === 'link';
}

export function createShortcutsDrawerUI({
  elements: $,
  doc = globalThis.document,
  actions = {},
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('Shortcuts drawer UI requires elements lookup');
  let disposed = false;
  const listeners = [];
  const dialog = $('shortcuts-dialog');
  const trigger = $('shortcuts-trigger');
  const closeBtn = $('shortcuts-close');
  const body = $('shortcuts-list');

  const el = (tag, text = '') => {
    const node = doc.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

  function isOpen() {
    return Boolean(dialog?.open);
  }

  function open() {
    if (disposed || !dialog || isOpen()) return;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.open = true;
      dialog.setAttribute?.('open', '');
    }
    trigger?.setAttribute?.('aria-expanded', 'true');
  }

  function close() {
    if (disposed || !dialog || !isOpen()) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.open = false;
      dialog.removeAttribute?.('open');
    }
    trigger?.setAttribute?.('aria-expanded', 'false');
  }

  function toggle() {
    if (isOpen()) close();
    else open();
  }

  // Render structured shortcut groups strictly via textContent
  if (body) {
    body.replaceChildren();
    for (const group of SHORTCUT_GROUPS) {
      const section = el('section');
      section.className = 'shortcut-group';
      section.append(el('h3', group.group));
      const dl = el('dl');
      for (const item of group.items) {
        const row = el('div');
        row.className = 'shortcut-row';
        const dt = el('dt');
        const kbd = el('kbd', item.keys);
        dt.append(kbd);
        const dd = el('dd', item.description);
        row.append(dt, dd);
        dl.append(row);
      }
      section.append(dl);
      body.append(section);
    }
  }

  listen(trigger, 'click', toggle);
  listen(closeBtn, 'click', close);
  listen(dialog, 'close', () => {
    if (dialog) dialog.returnValue = '';
    trigger?.setAttribute?.('aria-expanded', 'false');
  });

  // Progressive enhancement fallback for light-dismiss when closedBy is unsupported
  const supportsClosedBy = typeof globalThis.HTMLDialogElement === 'function'
    && ('closedBy' in globalThis.HTMLDialogElement.prototype);
  if (dialog && !supportsClosedBy) {
    let pressedOutside = false;
    const outside = event => {
      if (typeof dialog.getBoundingClientRect !== 'function') return false;
      const r = dialog.getBoundingClientRect();
      return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
    };
    listen(dialog, 'pointerdown', event => { pressedOutside = outside(event); });
    listen(dialog, 'pointerup', event => { if (pressedOutside && outside(event)) close(); });
  }

  listen(doc, 'keydown', event => {
    if (disposed) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;

    if (event.key === '?') {
      event.preventDefault?.();
      toggle();
      return;
    }

    // While the modal shortcuts drawer is open, defer all other keys to native modal controls.
    if (isOpen()) {
      if (event.key === 'Escape' && typeof dialog.showModal !== 'function') {
        event.preventDefault?.();
        close();
      }
      return;
    }

    const areaMap = { '1': 'studio', '2': 'models', '3': 'research', '4': 'evidence' };
    if (areaMap[event.key]) {
      event.preventDefault?.();
      actions.activateArea?.(areaMap[event.key]);
      return;
    }

    const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
    if (event.key === ' ' && !isInteractiveControl(event.target)) {
      if (actions.togglePlay?.()) event.preventDefault?.();
      return;
    }
    if (key === 'r') {
      if (actions.resetTimeline?.()) event.preventDefault?.();
      return;
    }
    if (event.key === '[' || event.key === ']') {
      if (actions.stepTimeline?.(event.key === ']' ? 0.25 : -0.25)) event.preventDefault?.();
      return;
    }
    if (key === 'v' || key === 'c' || key === 't') {
      const cam = key === 'v' ? 'lab' : key === 'c' ? 'construct' : 'top';
      if (actions.setCamera?.(cam)) event.preventDefault?.();
      return;
    }
    if (key === 'x') {
      if (actions.toggleCutaway?.()) event.preventDefault?.();
      return;
    }
    if (key === 'm') {
      if (actions.toggleMagnify?.()) event.preventDefault?.();
    }
  });

  return {
    open,
    close,
    toggle,
    isOpen,
    dispose() {
      if (disposed) return;
      disposed = true;
      close();
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
