// Phase C presentation controls: plain-DOM, textContent-only rendering. Legends and notices
// stay visible text, never images of text, and unknown scale stays explicitly labelled.
import { defaultScientificViewState, validateScientificViewState, reduceScientificViewState } from './scientific-view-state.js';
import { getOverlayDefinitions } from './scientific-overlays.js';
import { presentationSpec } from './scientific-views.js';

export function createScientificViewUI({ elements: $, onStateChange = () => {} }) {
  let state = defaultScientificViewState();
  let disposed = false;
  const listeners = [];
  const overlayListeners = [];
  const on = (target, name, fn) => { target.addEventListener(name, fn); listeners.push([target, name, fn]); };
  const clearOverlayListeners = () => {
    for (const [target, name, fn] of overlayListeners) target.removeEventListener?.(name, fn);
    overlayListeners.length = 0;
  };
  function emit() { onStateChange(validateScientificViewState(state)); }
  function renderNotice() {
    $('presentation-notice').textContent = presentationSpec(state.scale).notice;
  }
  function renderLegend() {
    const container = $('presentation-legend');
    container.replaceChildren();
    for (const overlayId of state.overlayIds) {
      const definition = getOverlayDefinitions().find(d => d.id === overlayId);
      const row = document.createElement('p');
      row.className = 'micro';
      row.textContent = `${definition.id} · unit ${definition.unit} · ${definition.legend}`;
      container.append(row);
    }
    if (!state.overlayIds.length) {
      const row = document.createElement('p');
      row.className = 'micro';
      row.textContent = 'No overlay active. Overlays are explicitly separate reference/field layers, never measurements painted on the scaffold.';
      container.append(row);
    }
  }
  function buildOverlayControls() {
    clearOverlayListeners();
    const container = $('presentation-overlay-list');
    container.replaceChildren();
    for (const definition of getOverlayDefinitions()) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = state.overlayIds.includes(definition.id);
      const handleToggle = () => {
        if (disposed) return;
        try {
          state = reduceScientificViewState(state, { type: 'toggleOverlay', id: definition.id });
          renderLegend(); emit();
        } catch (error) {
          input.checked = state.overlayIds.includes(definition.id);
          $('presentation-selection').textContent = error.message;
        }
      };
      input.addEventListener('change', handleToggle);
      overlayListeners.push([input, 'change', handleToggle]);
      label.append(input, document.createTextNode ? document.createTextNode(` ${definition.id}`) : ` ${definition.id}`);
      container.append(label);
    }
  }
  on($('presentation-scale'), 'change', () => {
    if (disposed) return;
    try {
      state = reduceScientificViewState(state, { type: 'setScale', scale: $('presentation-scale').value });
      renderNotice(); emit();
    } catch (error) {
      $('presentation-scale').value = state.scale;
      $('presentation-selection').textContent = error.message;
    }
  });
  on($('presentation-representation'), 'change', () => {
    if (disposed) return;
    try {
      state = reduceScientificViewState(state, { type: 'setRepresentation', representation: $('presentation-representation').value });
      emit();
    } catch (error) {
      $('presentation-representation').value = state.representation;
      $('presentation-selection').textContent = error.message;
    }
  });
  function updateCutPlane() {
    if (disposed) return;
    try {
      const axis = $('presentation-cut-axis').value;
      const fraction = Number($('presentation-cut-fraction').value);
      const plane = axis === 'off' ? null : { axis, fraction };
      state = reduceScientificViewState(state, { type: 'setCutPlane', plane });
      emit();
    } catch (error) {
      $('presentation-cut-axis').value = state.cutPlane?.axis ?? 'off';
      $('presentation-cut-fraction').value = state.cutPlane?.fraction ?? 0.5;
      $('presentation-selection').textContent = error.message;
    }
  }
  on($('presentation-cut-axis'), 'change', updateCutPlane);
  on($('presentation-cut-fraction'), 'input', updateCutPlane);
  on($('presentation-motion'), 'change', () => {
    if (disposed) return;
    try {
      state = reduceScientificViewState(state, { type: 'setMotion', motion: $('presentation-motion').value });
      emit();
    } catch (error) {
      $('presentation-motion').value = state.motion;
      $('presentation-selection').textContent = error.message;
    }
  });
  buildOverlayControls();
  renderNotice();
  renderLegend();
  return {
    getState: () => validateScientificViewState(state),
    setState(next) {
      if (disposed) return;
      state = validateScientificViewState(next);
      $('presentation-scale').value = state.scale;
      $('presentation-representation').value = state.representation;
      $('presentation-cut-axis').value = state.cutPlane?.axis ?? 'off';
      $('presentation-cut-fraction').value = state.cutPlane?.fraction ?? 0.5;
      $('presentation-motion').value = state.motion;
      buildOverlayControls();
      renderNotice();
      renderLegend();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearOverlayListeners();
      for (const [target, name, fn] of listeners) target.removeEventListener?.(name, fn);
      listeners.length = 0;
    },
  };
}
