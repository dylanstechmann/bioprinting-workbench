// Pure browser ESM UI controller for bidirectional real-unit context beside the
// dimensionless 1D oxygen slab, 3D box, storyboard controls, and teaching flow network.
// Strictly DOM APIs / textContent (browser-safe ESM only).
import {
  UNIT_PRESETS,
  getUnitPreset,
  physicalToDimensionlessQ,
  dimensionlessQToPhysical,
  storyboardPhysicalContext,
  formatDuration,
} from './unit-bridge.js';

const L_MIN_MM = 0.01;
const L_MAX_MM = 50;
const DENSITY_MIN_M = 0;
const DENSITY_MAX_M = 1000;
const OCR_MIN = 0;
const OCR_MAX = 500;

function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = String(text);
  return node;
}

function originBadge(origin) {
  const isLit = origin === 'sourced-primary-literature';
  return el('span', origin, isLit ? 'unit-badge unit-badge-lit' : 'unit-badge unit-badge-hyp');
}

function formatDensityM(cellsPerMl) {
  if (!Number.isFinite(cellsPerMl)) return 'n/a';
  const m = cellsPerMl / 1e6;
  if (m >= 100) return `${m.toFixed(0)}M cells/mL`;
  if (m >= 10) return `${m.toFixed(1)}M cells/mL`;
  return `${m.toFixed(2)}M cells/mL`;
}

function formatSci(value, digits = 3) {
  if (!Number.isFinite(value)) return 'n/a';
  if (value === 0) return '0';
  if (Math.abs(value) >= 1e-3 && Math.abs(value) < 1e3) return value.toPrecision(digits);
  return value.toExponential(digits - 1);
}

function parseNumericInput(raw) {
  if (raw === null || raw === undefined) return NaN;
  if (typeof raw === 'string' && raw.trim() === '') return NaN;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function approxDiffers(actual, expected, relTol = 1e-6, absTol = 1e-6) {
  return Math.abs(actual - expected) > Math.max(absTol, relTol * Math.abs(expected));
}

export function createUnitBridgeUI({
  elements: $,
  getSlabDemand = () => parseNumericInput($('demand')?.value ?? 1),
  setSlabDemand = q => {
    const input = $('demand');
    if (input) input.value = String(q);
  },
  getBox3DDemand = () => parseNumericInput($('oxygen3d-demand')?.value),
  getStoryboardParameters = () => ({
    spacing: 0.36,
    layers: 6,
    population: 0.6,
    perfusion: 0.6,
    channels: true,
  }),
  getFlowState = () => null,
  onUnitContextChange = () => {},
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('Unit bridge UI requires an elements lookup');

  let disposed = false;
  let activePreset = getUnitPreset(UNIT_PRESETS[0].id);
  let lastInputWarnings = [];
  let activeUnitContext = {
    presetId: activePreset.id,
    basePresetId: activePreset.id,
    label: activePreset.label,
    parameterOrigin: activePreset.parameterOrigin,
    edited: false,
    halfThicknessMm: activePreset.halfThicknessMm,
    diffusivityM2PerS: activePreset.diffusivityM2PerS,
    boundaryC0MolPerM3: activePreset.boundaryC0MolPerM3,
    cellDensityPerMl: activePreset.cellDensityPerMl,
    ocrAmolPerCellS: activePreset.ocrAmolPerCellS,
    kmMolPerM3: activePreset.kmMolPerM3,
  };

  const listeners = [];
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

  function announceStatus(message) {
    const node = $('slab-unit-status');
    if (node) node.textContent = message;
  }

  function readSlabUnitContext({ normalizeInputs = false } = {}) {
    const warnings = [];
    const lEl = $('slab-unit-L');
    const dEl = $('slab-unit-density');
    const oEl = $('slab-unit-ocr');
    const Lraw = parseNumericInput(lEl?.value);
    const densMraw = parseNumericInput(dEl?.value);
    const ocrRaw = parseNumericInput(oEl?.value);

    let halfThicknessMm;
    if (!Number.isFinite(Lraw) || Lraw <= 0) {
      halfThicknessMm = activePreset.halfThicknessMm;
      if (lEl) {
        warnings.push(`L fallback ${activePreset.halfThicknessMm} mm`);
        if (normalizeInputs) lEl.value = String(halfThicknessMm);
      }
    } else if (Lraw < L_MIN_MM || Lraw > L_MAX_MM) {
      halfThicknessMm = Math.min(L_MAX_MM, Math.max(L_MIN_MM, Lraw));
      warnings.push(`L clamped to ${halfThicknessMm} mm`);
      if (normalizeInputs && lEl) lEl.value = String(halfThicknessMm);
    } else {
      halfThicknessMm = Lraw;
    }

    let cellDensityPerMl;
    if (!Number.isFinite(densMraw) || densMraw < DENSITY_MIN_M) {
      cellDensityPerMl = activePreset.cellDensityPerMl;
      if (dEl) {
        warnings.push(`density fallback ${(activePreset.cellDensityPerMl / 1e6).toPrecision(3)}M`);
        if (normalizeInputs) dEl.value = String(Number((activePreset.cellDensityPerMl / 1e6).toPrecision(4)));
      }
    } else if (densMraw > DENSITY_MAX_M) {
      cellDensityPerMl = DENSITY_MAX_M * 1e6;
      warnings.push(`density clamped to ${DENSITY_MAX_M}M`);
      if (normalizeInputs && dEl) dEl.value = String(DENSITY_MAX_M);
    } else {
      cellDensityPerMl = densMraw * 1e6;
    }

    let ocrAmolPerCellS;
    if (!Number.isFinite(ocrRaw) || ocrRaw < OCR_MIN) {
      ocrAmolPerCellS = activePreset.ocrAmolPerCellS;
      if (oEl) {
        warnings.push(`OCR fallback ${activePreset.ocrAmolPerCellS}`);
        if (normalizeInputs) oEl.value = String(ocrAmolPerCellS);
      }
    } else if (ocrRaw > OCR_MAX) {
      ocrAmolPerCellS = OCR_MAX;
      warnings.push(`OCR clamped to ${OCR_MAX}`);
      if (normalizeInputs && oEl) oEl.value = String(OCR_MAX);
    } else {
      ocrAmolPerCellS = ocrRaw;
    }

    const expectedDensityPerMl = Number((activePreset.cellDensityPerMl / 1e6).toPrecision(4)) * 1e6;
    const edited = approxDiffers(halfThicknessMm, activePreset.halfThicknessMm, 1e-6, 1e-6)
      || approxDiffers(cellDensityPerMl, expectedDensityPerMl, 1e-6, 1)
      || approxDiffers(ocrAmolPerCellS, activePreset.ocrAmolPerCellS, 1e-6, 1e-6);

    lastInputWarnings = warnings;
    activeUnitContext = {
      presetId: edited ? `${activePreset.id}-edited` : activePreset.id,
      basePresetId: activePreset.id,
      label: edited ? `${activePreset.label} (edited)` : activePreset.label,
      parameterOrigin: edited ? 'hypothetical-controls' : activePreset.parameterOrigin,
      edited,
      halfThicknessMm,
      diffusivityM2PerS: activePreset.diffusivityM2PerS,
      boundaryC0MolPerM3: activePreset.boundaryC0MolPerM3,
      cellDensityPerMl,
      ocrAmolPerCellS,
      kmMolPerM3: activePreset.kmMolPerM3,
    };
    return activeUnitContext;
  }

  function syncUnitInputsFromPreset(preset) {
    activePreset = getUnitPreset(preset.id);
    if ($('slab-unit-L')) $('slab-unit-L').value = String(activePreset.halfThicknessMm);
    if ($('slab-unit-density')) $('slab-unit-density').value = String(Number((activePreset.cellDensityPerMl / 1e6).toPrecision(4)));
    if ($('slab-unit-ocr')) $('slab-unit-ocr').value = String(activePreset.ocrAmolPerCellS);
    readSlabUnitContext();
  }

  function renderSlabUnits({ normalizeInputs = false } = {}) {
    if (disposed) return;
    const ctx = readSlabUnitContext({ normalizeInputs });
    const readout = $('slab-unit-readout');
    const physFromInputs = physicalToDimensionlessQ(ctx);
    const rawSliderQ = parseNumericInput(getSlabDemand());
    const sliderQ = Number.isFinite(rawSliderQ) && rawSliderQ >= 0 ? rawSliderQ : 1.0;
    const sliderPhys = dimensionlessQToPhysical(sliderQ, ctx);

    if (readout) {
      readout.replaceChildren();
      const head = el('div', '', 'unit-head');
      const editTag = ctx.edited ? ' (edited from preset)' : '';
      head.append(
        originBadge(ctx.parameterOrigin),
        el('span', ` Preset inputs${editTag} → q = ${physFromInputs.q.toFixed(3)}${physFromInputs.inSliderDomain ? '' : ` (clamped to ${physFromInputs.clampedSliderQ.toFixed(2)} on apply)`}`),
      );
      const line1 = el(
        'p',
        `Physical inputs: Vmax = ${formatSci(physFromInputs.vmaxMolPerM3S)} mol/(m³·s) · L²/D = ${formatDuration(physFromInputs.characteristicDiffusionTimeSec)} · sealed C₀/Vmax = ${formatDuration(physFromInputs.prePerfusionDepletionSec)} (D = ${ctx.diffusivityM2PerS.toExponential(2)} m²/s, C₀ = ${ctx.boundaryC0MolPerM3} mol/m³).`,
        'micro',
      );
      const line2 = el(
        'p',
        `Active slab slider q = ${sliderQ.toFixed(2)} implies Vmax = ${formatSci(sliderPhys.vmaxMolPerM3S)} mol/(m³·s) · implied cell density ${formatDensityM(sliderPhys.impliedCellDensityPerMl)} at ${ctx.ocrAmolPerCellS} amol/cell/s · L²/D = ${formatDuration(sliderPhys.characteristicDiffusionTimeSec)}.`,
        'micro',
      );
      readout.append(head, line1, line2);
      if (lastInputWarnings.length > 0) {
        readout.append(el('p', `Using preset/bounded values for empty or out-of-range fields: ${lastInputWarnings.join('; ')}.`, 'micro'));
      }
    }
    renderBox3DUnits();
  }

  function renderBox3DUnits() {
    if (disposed) return;
    const out = $('box3d-unit-readout');
    if (!out) return;
    const ctx = activeUnitContext;
    const rawQ = parseNumericInput(getBox3DDemand());
    if (!Number.isFinite(rawQ) || rawQ < 0) {
      out.textContent = 'Enter a nonnegative 3D box demand q to view real-unit equivalents.';
      return;
    }
    const phys = dimensionlessQToPhysical(rawQ, ctx);
    const domainNote = rawQ > 2 ? ' (outside [0, 2] box domain)' : '';
    const editNote = ctx.edited ? ', edited' : '';
    out.textContent = `Real-unit equivalent (${ctx.parameterOrigin}${editNote}, L = ${ctx.halfThicknessMm} mm): q = ${rawQ.toFixed(2)}${domainNote} → Vmax = ${formatSci(phys.vmaxMolPerM3S)} mol/(m³·s) · implied density ${formatDensityM(phys.impliedCellDensityPerMl)} · diffusion time L²/D = ${formatDuration(phys.characteristicDiffusionTimeSec)}.`;
  }

  function renderStoryboardUnits() {
    if (disposed) return;
    const params = getStoryboardParameters();
    if (!params) return;
    const flowState = getFlowState();
    let ctx;
    try {
      ctx = storyboardPhysicalContext(params, flowState);
    } catch {
      return;
    }
    if ($('spacing-phys')) {
      $('spacing-phys').textContent = `Hypothetical teaching scale: ${ctx.filamentSpacingMm.toFixed(2)} mm pitch (${ctx.constructWidthMm.toFixed(1)} mm construct)`;
    }
    if ($('layers-phys')) {
      $('layers-phys').textContent = `Hypothetical teaching scale: ${ctx.constructHeightMm.toFixed(2)} mm height (${params.layers} layers)`;
    }
    if ($('population-phys')) {
      $('population-phys').textContent = `Hypothetical teaching scale: ${ctx.cellDensityMPerMl.toFixed(1)}M cells/mL`;
    }
    if ($('perfusion-phys')) {
      $('perfusion-phys').textContent = `Hypothetical teaching scale: ${ctx.flowRateUlPerMin.toFixed(0)} µL/min · ${ctx.meanVelocityMmPerS.toFixed(2)} mm/s`;
    }
    if ($('flow-phys-readout')) {
      const resFormatted = ctx.branchResistancesPaSPerM3
        .map(r => `${(r / 1e10).toFixed(2)}×10¹⁰ Pa·s/m³`)
        .join(', ');
      $('flow-phys-readout').textContent = `Hypothetical teaching scale (Ohm's law ΔP/R_eq): ΔP = ${ctx.pressureDropPa.toFixed(1)} Pa · network flow = ${ctx.networkFlowUlPerMin.toFixed(1)} µL/min (${ctx.networkVelocityMmPerS.toFixed(2)} mm/s) · R_eq = ${(ctx.equivalentResistancePaSPerM3 / 1e10).toFixed(2)}×10¹⁰ Pa·s/m³ · branch R = ${resFormatted}. Not a measured pump calibration.`;
    }
  }

  function populatePresetSelect() {
    const sel = $('slab-unit-preset');
    if (sel) {
      sel.replaceChildren(...UNIT_PRESETS.map(p => {
        const opt = el('option', p.label);
        opt.value = p.id;
        return opt;
      }));
      sel.value = UNIT_PRESETS[0].id;
    }
    syncUnitInputsFromPreset(UNIT_PRESETS[0]);
  }

  populatePresetSelect();

  listen($('slab-unit-preset'), 'change', () => {
    if (disposed) return;
    try {
      const preset = getUnitPreset($('slab-unit-preset').value);
      syncUnitInputsFromPreset(preset);
      renderSlabUnits();
      announceStatus(`Selected physical preset: ${preset.label} (${preset.parameterOrigin}).`);
      onUnitContextChange({ ...activeUnitContext });
    } catch {
      // Ignore unknown preset id
    }
  });
  for (const id of ['slab-unit-L', 'slab-unit-density', 'slab-unit-ocr']) {
    listen($(id), 'input', () => {
      if (disposed) return;
      renderSlabUnits({ normalizeInputs: false });
      onUnitContextChange({ ...activeUnitContext });
    });
    listen($(id), 'change', () => {
      if (disposed) return;
      renderSlabUnits({ normalizeInputs: true });
      if (activeUnitContext.edited) {
        announceStatus(`Custom physical values active (${activeUnitContext.parameterOrigin}).`);
      } else {
        announceStatus(`Preset values restored: ${activePreset.label} (${activePreset.parameterOrigin}).`);
      }
      onUnitContextChange({ ...activeUnitContext });
    });
  }
  listen($('slab-unit-apply-q'), 'click', () => {
    if (disposed) return;
    const ctx = readSlabUnitContext({ normalizeInputs: true });
    const mapped = physicalToDimensionlessQ(ctx);
    const rounded = Number(mapped.clampedSliderQ.toFixed(2));
    setSlabDemand(rounded);
    renderSlabUnits();
    announceStatus(
      mapped.inSliderDomain
        ? `Applied q = ${rounded.toFixed(2)} to the 1D slab slider.`
        : `Physical inputs imply q = ${mapped.q.toFixed(2)}; applied clamped slider maximum q = ${rounded.toFixed(2)}.`,
    );
  });

  renderSlabUnits();
  renderStoryboardUnits();

  return {
    getActiveUnitContext: () => ({ ...activeUnitContext }),
    refreshSlabUnits: () => renderSlabUnits(),
    refreshBox3DUnits: () => renderBox3DUnits(),
    refreshStoryboardUnits: () => renderStoryboardUnits(),
    diagnostics: () => ({
      presetId: activeUnitContext.presetId,
      basePresetId: activeUnitContext.basePresetId,
      parameterOrigin: activeUnitContext.parameterOrigin,
      edited: activeUnitContext.edited,
      halfThicknessMm: activeUnitContext.halfThicknessMm,
      cellDensityPerMl: activeUnitContext.cellDensityPerMl,
      ocrAmolPerCellS: activeUnitContext.ocrAmolPerCellS,
      warnings: [...lastInputWarnings],
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
