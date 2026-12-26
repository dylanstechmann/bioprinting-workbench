// Synthetic Scenario Preset Gallery UI controller.
// Renders explicitly labeled synthetic teaching presets and loads them strictly through
// the canonical scenario validator callback. Plain DOM, textContent-only, full dispose().
import { getScenarioPresets, buildPresetScenario, PRESET_GALLERY_NOTICE } from './scenario-presets.js';

export function createScenarioPresetsUI({ elements: $, onApplyScenario } = {}) {
  if (typeof $ !== 'function' || typeof onApplyScenario !== 'function') {
    throw new TypeError('Scenario presets UI requires elements lookup and onApplyScenario callback');
  }
  let disposed = false;
  let activePresetId = null;
  const listeners = [];
  const buttons = new Map();

  const el = (tag, text = '') => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };

  function updatePressed() {
    for (const [id, button] of buttons) {
      button.setAttribute('aria-pressed', String(id === activePresetId));
    }
  }

  function mount() {
    const list = $('preset-gallery-list');
    if (!list) return;
    list.replaceChildren();
    buttons.clear();
    for (const preset of getScenarioPresets()) {
      const card = el('article');
      card.className = 'preset-card';

      const tag = el('span', preset.tag);
      tag.className = 'preset-tag';
      const title = el('h3', preset.title);
      const focus = el('p', preset.focus);
      const btn = el('button', `Load ${preset.title}`);
      btn.type = 'button';
      btn.dataset.presetId = preset.id;
      btn.setAttribute('aria-pressed', 'false');

      const handler = () => {
        if (disposed) return;
        try {
          const scenario = buildPresetScenario(preset.id);
          onApplyScenario(scenario, preset);
          activePresetId = preset.id;
          updatePressed();
          if ($('preset-status')) {
            $('preset-status').textContent = `Loaded synthetic preset "${preset.title}" through the scenario /13 validator. Export/import roundtrip stays compatible; not a biological prediction or print recipe.`;
          }
        } catch (error) {
          if ($('preset-status')) {
            $('preset-status').textContent = `Preset not loaded; previous state retained. ${error.message}`;
          }
        }
      };
      btn.addEventListener('click', handler);
      listeners.push(() => btn.removeEventListener('click', handler));
      buttons.set(preset.id, btn);

      card.append(tag, title, focus, btn);
      list.append(card);
    }
    if ($('preset-status')) $('preset-status').textContent = PRESET_GALLERY_NOTICE;
  }

  mount();

  return {
    getActivePresetId: () => activePresetId,
    clearActive() {
      if (disposed) return;
      activePresetId = null;
      updatePressed();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const remove of listeners.splice(0)) remove();
      buttons.clear();
    },
  };
}
