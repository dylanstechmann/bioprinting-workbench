// Pure browser ESM UI controller for v0.29 ("Compare with Real Experiments"):
// 1. Bidirectional real-unit context beside dimensionless slab, 3D box, storyboard, and flow controls.
// 2. Transient (time-dependent) 1D oxygen depletion PDE panel + pre-perfusion countdown + optional
//    coarse 3D transient box worker mode.
// 3. Pre-registered 3-experiment comparison panel (SWIFT 2019, Carroll 2021, Magliaro 2019) computed
//    lazily once and cached (never inside slider handlers or blocking initial page load).
// Strictly DOM APIs / textContent / createElementNS (zero innerHTML, zero node:* imports).
import {
  UNIT_PRESETS,
  getUnitPreset,
  computeVmaxMolPerM3S,
  physicalToDimensionlessQ,
  dimensionlessQToPhysical,
  storyboardPhysicalContext,
  formatDuration,
} from './unit-bridge.js';
import {
  computePrePerfusionWindow,
  solveTransientOxygen1D,
  solveTransientOxygenBox3D,
} from './transient-oxygen.js';
import { solveOxygen3D } from './oxygen3d.js';
import { runExperimentBenchmarks } from './experiment-benchmarks.js';
import { oxygenInitialProfileForWorkflow, validatePrintingWorkflowId } from './printing-workflows.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = String(text);
  return node;
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== '') node.textContent = String(text);
  return node;
}

function kvRow(label, value) {
  const tr = document.createElement('tr');
  const th = el('th', label);
  th.setAttribute('scope', 'row');
  tr.append(th, el('td', String(value)));
  return tr;
}

function statusBadge(hit) {
  return el('span', hit ? 'HIT' : 'MISS', hit ? 'v029-badge v029-badge-hit' : 'v029-badge v029-badge-miss');
}

function originBadge(origin) {
  const isLit = origin === 'sourced-primary-literature';
  return el('span', origin, isLit ? 'v029-badge v029-badge-lit' : 'v029-badge v029-badge-hyp');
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

export function createV029UI({
  elements: $,
  analysisClient = null,
  getSlabDemand = () => parseNumericInput($('demand')?.value ?? 1),
  setSlabDemand = q => {
    const input = $('demand');
    if (input) input.value = String(q);
  },
  getBox3DDemand = () => parseNumericInput($('oxygen3d-demand')?.value),
  getBox3DSettings = () => ({
    demand: Number($('oxygen3d-demand')?.value ?? 1),
    boundaryMode: $('oxygen3d-boundary')?.value || 'all-faces',
  }),
  getStoryboardParameters = () => ({
    spacing: 0.36,
    layers: 6,
    population: 0.6,
    perfusion: 0.6,
    channels: true,
  }),
  getFlowState = () => null,
  onUnitContextChange = () => {},
  scheduleBenchmarks = true,
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('v029 UI requires an elements lookup');

  let disposed = false;
  let currentWorkflow = 'scaffold-first';
  let activePreset = getUnitPreset(UNIT_PRESETS[0].id);
  let activeUnitContext = {
    presetId: activePreset.id,
    label: activePreset.label,
    parameterOrigin: activePreset.parameterOrigin,
    halfThicknessMm: activePreset.halfThicknessMm,
    diffusivityM2PerS: activePreset.diffusivityM2PerS,
    boundaryC0MolPerM3: activePreset.boundaryC0MolPerM3,
    cellDensityPerMl: activePreset.cellDensityPerMl,
    ocrAmolPerCellS: activePreset.ocrAmolPerCellS,
    kmMolPerM3: activePreset.kmMolPerM3,
  };
  let cachedBenchmarks = null;
  let benchmarksRendered = false;
  let idleHandle = null;
  let idleUsesRic = false;
  let transient3DGen = 0;

  const listeners = [];
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

  let lastInputWarnings = [];

  function readSlabUnitContext() {
    const warnings = [];
    const Lraw = parseNumericInput($('slab-unit-L')?.value);
    const densMraw = parseNumericInput($('slab-unit-density')?.value);
    const ocrRaw = parseNumericInput($('slab-unit-ocr')?.value);

    let halfThicknessMm;
    if (!Number.isFinite(Lraw) || Lraw <= 0) {
      halfThicknessMm = activePreset.halfThicknessMm;
      if ($('slab-unit-L')) warnings.push(`L fallback ${activePreset.halfThicknessMm} mm`);
    } else if (Lraw < 0.01 || Lraw > 50) {
      halfThicknessMm = Math.min(50, Math.max(0.01, Lraw));
      warnings.push(`L clamped to ${halfThicknessMm} mm`);
    } else {
      halfThicknessMm = Lraw;
    }

    let cellDensityPerMl;
    if (!Number.isFinite(densMraw) || densMraw < 0) {
      cellDensityPerMl = activePreset.cellDensityPerMl;
      if ($('slab-unit-density')) warnings.push(`density fallback ${(activePreset.cellDensityPerMl / 1e6).toPrecision(3)}M`);
    } else if (densMraw * 1e6 > 1e10) {
      cellDensityPerMl = 1e10;
      warnings.push('density clamped to 10000M');
    } else {
      cellDensityPerMl = densMraw * 1e6;
    }

    let ocrAmolPerCellS;
    if (!Number.isFinite(ocrRaw) || ocrRaw < 0) {
      ocrAmolPerCellS = activePreset.ocrAmolPerCellS;
      if ($('slab-unit-ocr')) warnings.push(`OCR fallback ${activePreset.ocrAmolPerCellS}`);
    } else if (ocrRaw > 1e4) {
      ocrAmolPerCellS = 1e4;
      warnings.push('OCR clamped to 10000');
    } else {
      ocrAmolPerCellS = ocrRaw;
    }

    lastInputWarnings = warnings;
    activeUnitContext = {
      presetId: activePreset.id,
      label: activePreset.label,
      parameterOrigin: activePreset.parameterOrigin,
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

  function renderSlabUnits() {
    if (disposed) return;
    const ctx = readSlabUnitContext();
    const readout = $('slab-unit-readout');
    const physFromInputs = physicalToDimensionlessQ(ctx);
    const rawSliderQ = parseNumericInput(getSlabDemand());
    const sliderQ = Number.isFinite(rawSliderQ) && rawSliderQ >= 0 ? rawSliderQ : 1.0;
    const sliderPhys = dimensionlessQToPhysical(sliderQ, ctx);

    if (readout) {
      readout.replaceChildren();
      const head = el('div', '', 'v029-unit-head');
      head.append(
        originBadge(ctx.parameterOrigin),
        el('span', ` Preset inputs → q = ${physFromInputs.q.toFixed(3)}${physFromInputs.inSliderDomain ? '' : ` (clamped to ${physFromInputs.clampedSliderQ.toFixed(2)} on apply)`}`),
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
    out.textContent = `Real-unit equivalent (${ctx.parameterOrigin}, L = ${ctx.halfThicknessMm} mm): q = ${rawQ.toFixed(2)}${domainNote} → Vmax = ${formatSci(phys.vmaxMolPerM3S)} mol/(m³·s) · implied density ${formatDensityM(phys.impliedCellDensityPerMl)} · diffusion time L²/D = ${formatDuration(phys.characteristicDiffusionTimeSec)}.`;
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
      $('flow-phys-readout').textContent = `Hypothetical teaching scale: ΔP = ${ctx.pressureDropPa.toFixed(1)} Pa · flow = ${ctx.flowRateUlPerMin.toFixed(0)} µL/min (${ctx.meanVelocityMmPerS.toFixed(2)} mm/s) · branch R = ${resFormatted}. Not a measured pump calibration.`;
    }
  }

  function renderTransientTimeSvg(svg, res, refScale) {
    if (!svg || !res) return;
    svg.replaceChildren();
    const W = 460;
    const H = 190;
    const padL = 52;
    const padR = 20;
    const padT = 34;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const totalT = Math.max(1e-6, res.timesSec[res.timesSec.length - 1]);
    const xAt = t => padL + (t / totalT) * plotW;
    const yAt = ratio => padT + (1 - Math.max(0, Math.min(1, ratio))) * plotH;

    svg.append(svgEl('text', { x: padL, y: 23, 'font-size': 10, 'font-weight': '600', fill: '#173f46' }, 'Center/base oxygen c(t)/C₀ over elapsed time'));
    for (const r of [0, 0.1, 0.5, 1.0]) {
      const y = yAt(r);
      const isCut = r === 0.1;
      svg.append(svgEl('line', {
        x1: padL, y1: y.toFixed(1), x2: padL + plotW, y2: y.toFixed(1),
        stroke: isCut ? '#b8503a' : (r === 0 ? '#8fa5a0' : '#e0ebe7'),
        'stroke-dasharray': isCut ? '4 3' : '',
        'stroke-width': isCut ? '1.3' : (r === 0 ? '1.2' : '0.8'),
      }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: isCut ? '#9d3e2b' : '#4e6c70' }, r.toFixed(1)));
    }
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: '#8fa5a0', 'stroke-width': '1.2' }));
    svg.append(svgEl('text', { x: padL + plotW - 4, y: (yAt(0.1) - 5).toFixed(1), 'text-anchor': 'end', 'font-size': 8.5, fill: '#9d3e2b' }, '10% hypoxic cutoff'));

    const pts = res.timesSec.map((t, i) => `${xAt(t).toFixed(1)},${yAt(res.centerHistory[i] / refScale).toFixed(1)}`).join(' ');
    svg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.4' }));

    svg.append(svgEl('text', { x: padL, y: 162, 'text-anchor': 'start', 'font-size': 9, fill: '#4e6c70' }, '0 s'));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 162, 'text-anchor': 'middle', 'font-size': 9, fill: '#4e6c70' }, formatDuration(totalT / 2)));
    svg.append(svgEl('text', { x: padL + plotW, y: 162, 'text-anchor': 'end', 'font-size': 9, fill: '#4e6c70' }, formatDuration(totalT)));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 174, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, 'Elapsed time'));
    svg.setAttribute('aria-label', `Transient oxygen depletion at center/base over ${formatDuration(totalT)}. Final c/C0 is ${(res.finalCenterMolPerM3 / refScale).toFixed(3)}.`);
  }

  function renderTransientProfileSvg(svg, res, steadyRes, refScale) {
    if (!svg || !res) return;
    svg.replaceChildren();
    const W = 460;
    const H = 190;
    const padL = 52;
    const padR = 20;
    const padT = 34;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const coords = res.spatialCoordsM;
    const xMin = coords[0];
    const xMax = coords[coords.length - 1];
    const span = Math.max(1e-9, xMax - xMin);
    const xAt = x => padL + ((x - xMin) / span) * plotW;
    const yAt = ratio => padT + (1 - Math.max(0, Math.min(1, ratio))) * plotH;

    svg.append(svgEl('text', { x: padL, y: 23, 'font-size': 10, 'font-weight': '600', fill: '#173f46' }, 'Spatial c(x)/C₀ · solid: t = T · dashed: steady limit'));
    for (const r of [0, 0.5, 1.0]) {
      const y = yAt(r);
      svg.append(svgEl('line', {
        x1: padL, y1: y.toFixed(1), x2: padL + plotW, y2: y.toFixed(1),
        stroke: r === 0 ? '#8fa5a0' : '#e0ebe7', 'stroke-width': r === 0 ? '1.2' : '0.8',
      }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: '#4e6c70' }, r.toFixed(1)));
    }
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: '#8fa5a0', 'stroke-width': '1.2' }));

    if (steadyRes) {
      const sPts = coords.map((x, i) => `${xAt(x).toFixed(1)},${yAt(steadyRes.finalProfile[i] / refScale).toFixed(1)}`).join(' ');
      svg.append(svgEl('polyline', { points: sPts, fill: 'none', stroke: '#4d6570', 'stroke-dasharray': '4 3', 'stroke-width': '1.8' }));
    }
    const pts = coords.map((x, i) => `${xAt(x).toFixed(1)},${yAt(res.finalProfile[i] / refScale).toFixed(1)}`).join(' ');
    svg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.4' }));

    const fmtMm = m => `${(m * 1e3).toFixed(2)} mm`;
    const leftLbl = res.geometry === 'slab-1d-symmetric' ? fmtMm(xMin) : (res.geometry === 'cylinder-1d-radial' ? 'r = 0' : 'base 0');
    const midLbl = res.geometry === 'slab-1d-symmetric' ? '0 mm' : fmtMm(0.5 * (xMin + xMax));
    const rightLbl = fmtMm(xMax);
    svg.append(svgEl('text', { x: padL, y: 162, 'text-anchor': 'start', 'font-size': 9, fill: '#4e6c70' }, leftLbl));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 162, 'text-anchor': 'middle', 'font-size': 9, fill: '#4e6c70' }, midLbl));
    svg.append(svgEl('text', { x: padL + plotW, y: 162, 'text-anchor': 'end', 'font-size': 9, fill: '#4e6c70' }, rightLbl));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 174, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, 'Position inside construct (mm)'));
    svg.setAttribute('aria-label', `Spatial oxygen profile at final time vs steady limit. Minimum c/C0 is ${(res.minConcentration / refScale).toFixed(3)}.`);
  }

  function renderTransientPanel() {
    if (disposed) return;
    const presetId = $('transient-preset')?.value || UNIT_PRESETS[0].id;
    let preset;
    try { preset = getUnitPreset(presetId); } catch { preset = getUnitPreset(UNIT_PRESETS[0].id); }
    const geometry = $('transient-geometry')?.value || 'slab-1d-symmetric';
    const kinetics = $('transient-kinetics')?.value || 'michaelis-menten';
    const rawTime = Number($('transient-time')?.value);
    const totalTimeSec = Number.isFinite(rawTime) && rawTime > 0 ? Math.min(7200, Math.max(10, rawTime)) : 300;
    if ($('transient-time-value')) $('transient-time-value').textContent = `${Math.round(totalTimeSec)} s (${formatDuration(totalTimeSec)})`;

    const vmax = computeVmaxMolPerM3S(preset.cellDensityPerMl, preset.ocrAmolPerCellS);
    const spanM = preset.halfThicknessMm * 1e-3;
    const refScale = Math.max(preset.boundaryC0MolPerM3, 1e-12);
    const wfProfile = oxygenInitialProfileForWorkflow(currentWorkflow);

    const activeWindow = computePrePerfusionWindow({
      c0MolPerM3: preset.boundaryC0MolPerM3,
      vmaxMolPerM3S: vmax,
      kmMolPerM3: kinetics === 'michaelis-menten' ? preset.kmMolPerM3 : 0,
      kinetics,
    });
    const kroghRef = computePrePerfusionWindow({
      c0MolPerM3: 0.13,
      vmaxMolPerM3S: 0.01,
      kmMolPerM3: 0,
      kinetics: 'zero-order',
    });

    const countdown = $('transient-countdown');
    if (countdown) {
      countdown.replaceChildren();
      const head = el('div', '', 'v029-unit-head');
      head.append(
        originBadge(preset.parameterOrigin),
        el('strong', ` Sealed pre-perfusion O₂ inventory (${preset.label})`),
      );
      const stats = el(
        'p',
        `50%: ${formatDuration(activeWindow.t50Sec)} · 10% hypoxic: ${formatDuration(activeWindow.t10Sec)} · 1% anoxic: ${formatDuration(activeWindow.t01Sec)} · zero-order C₀/Vmax: ${formatDuration(activeWindow.zeroOrderTZeroSec)} (${activeWindow.kinetics}).`,
      );
      const kroghLine = el(
        'p',
        `Default Krogh teaching reference: C₀/M = 0.13 / 0.01 = ${kroghRef.zeroOrderTZeroSec.toFixed(1)} s (sealed zero-order inventory; not a biological viability timer).`,
        'micro',
      );
      const wfLine = el(
        'p',
        `Active workflow (${currentWorkflow} · ${wfProfile.profileKind}): ${wfProfile.summary}`,
        'micro',
      );
      countdown.append(head, stats, kroghLine, wfLine);
    }

    const commonArgs = {
      geometry,
      kinetics,
      halfThicknessM: spanM,
      radiusM: spanM,
      diffusivityM2PerS: preset.diffusivityM2PerS,
      vmaxMolPerM3S: vmax,
      kmMolPerM3: kinetics === 'michaelis-menten' ? preset.kmMolPerM3 : 0,
      initialC0MolPerM3: preset.boundaryC0MolPerM3,
      boundaryCbMolPerM3: preset.boundaryC0MolPerM3,
      numSpatial: 41,
    };

    const transientRes = solveTransientOxygen1D({
      ...commonArgs,
      totalTimeSec,
      numSteps: 120,
      theta: 0.5,
    });

    const diffTime = (spanM * spanM) / preset.diffusivityM2PerS;
    const steadyHorizon = Math.max(totalTimeSec * 10, diffTime * 16, 600);
    const steadyRes = solveTransientOxygen1D({
      ...commonArgs,
      totalTimeSec: steadyHorizon,
      numSteps: 40,
      theta: 1.0,
    });

    renderTransientTimeSvg($('transient-time-svg'), transientRes, refScale);
    renderTransientProfileSvg($('transient-profile-svg'), transientRes, steadyRes, refScale);

    const tbody = $('transient-metrics');
    if (tbody) {
      let maxDiffSteady = 0;
      for (let i = 0; i < transientRes.finalProfile.length; i++) {
        const d = Math.abs(transientRes.finalProfile[i] - steadyRes.finalProfile[i]) / refScale;
        if (d > maxDiffSteady) maxDiffSteady = d;
      }
      const kinNote = kinetics === 'michaelis-menten' && preset.kmMolPerM3 === 0
        ? 'zero-order (preset Km = 0)'
        : transientRes.kinetics;
      tbody.replaceChildren(
        kvRow('Final center/base c/C₀', `${transientRes.finalCenterRatio.toFixed(4)} (${transientRes.finalCenterMolPerM3.toFixed(4)} mol/m³) · ${kinNote}`),
        kvRow('Time to <10% hypoxic', transientRes.timeToHypoxic10Sec !== null ? formatDuration(transientRes.timeToHypoxic10Sec) : 'Not reached within horizon'),
        kvRow('Time to <1% anoxic', transientRes.timeToAnoxic01Sec !== null ? formatDuration(transientRes.timeToAnoxic01Sec) : 'Not reached within horizon'),
        kvRow('Sealed depletion C₀/Vmax', `${formatDuration(activeWindow.zeroOrderTZeroSec)} (analytical sealed 50%/10%/1%: ${formatDuration(activeWindow.t50Sec)} / ${formatDuration(activeWindow.t10Sec)} / ${formatDuration(activeWindow.t01Sec)})`),
        kvRow('Steady-limit parity note', `${transientRes.steadyLimitCheck.nearSteady ? 'Near steady state' : 'Still transient'} · max |c(T) − c_steady|/C₀ = ${maxDiffSteady.toExponential(2)} · last-step rel Δ = ${transientRes.steadyLimitCheck.relativeChangeLastStep.toExponential(2)}`),
      );
    }
  }

  async function runCoarse3DTransient() {
    if (disposed) return;
    const btn = $('transient-box3d-run');
    const statusNode = $('transient-box3d-status');
    const currentGen = ++transient3DGen;
    const boxSettings = getBox3DSettings();
    const demand = Number.isFinite(Number(boxSettings?.demand)) ? Math.min(2, Math.max(0, Number(boxSettings.demand))) : 1.0;
    const boundaryMode = boxSettings?.boundaryMode === 'slab-x' ? 'slab-x' : 'all-faces';
    const payload = {
      demand,
      resolution: 9,
      boundaryMode,
      totalTimeDimless: 10.0,
      numSteps: 80,
      theta: 1.0,
    };

    if (btn) btn.disabled = true;
    if (statusNode) statusNode.textContent = `Running coarse n=9 transient 3D box (${boundaryMode}, q=${demand.toFixed(2)})…`;

    const runDirectFallback = () => {
      const tr = solveTransientOxygenBox3D(payload);
      const st = solveOxygen3D({
        model: 'steady-3d-box-constant-consumption',
        demand: tr.settings.demand,
        resolution: tr.settings.resolution,
        boundaryMode: tr.settings.boundaryMode,
      });
      let maxSteadyDiff = 0;
      for (let i = 0; i < tr.values.length; i++) {
        const diff = Math.abs(tr.values[i] - st.values[i]);
        if (diff > maxSteadyDiff) maxSteadyDiff = diff;
      }
      return {
        ...tr,
        steadyCenter: st.center,
        centerDiff: Math.abs(tr.center - st.center),
        maxSteadyDiff,
      };
    };

    try {
      let res;
      if (analysisClient && typeof analysisClient.request === 'function') {
        try {
          res = await analysisClient.request('oxygen-transient-3d', payload);
        } catch (workerErr) {
          if (workerErr?.name === 'AbortError') {
            if (!disposed && currentGen === transient3DGen && statusNode) {
              statusNode.textContent = 'Coarse 3D transient run cancelled by a newer model reset; click to run again.';
            }
            return;
          }
          res = runDirectFallback();
        }
      } else {
        res = runDirectFallback();
      }
      if (disposed || currentGen !== transient3DGen) return;
      const hist = res.centerHistory;
      const c0 = hist[0];
      const cQuarter = hist[Math.floor(hist.length * 0.1)] ?? hist[0];
      const cMid = hist[Math.floor(hist.length * 0.5)] ?? res.center;
      const cEnd = res.center;
      const centerDiff = Number.isFinite(res.centerDiff)
        ? res.centerDiff
        : Math.abs(cEnd - (res.steadyCenter ?? cEnd));
      if (statusNode) {
        statusNode.textContent = `Coarse 3D box (n=9, ${boundaryMode}, q=${demand.toFixed(2)}, T*=${payload.totalTimeDimless}): center c(t) ${c0.toFixed(4)} → ${cQuarter.toFixed(4)} → ${cMid.toFixed(4)} → ${cEnd.toFixed(6)} · |c_transient(T) − c_steady_PCG| = ${centerDiff.toExponential(2)} (steady parity ${centerDiff <= 1e-6 ? '≤ 1e-6 PASS' : '> 1e-6'}).`;
      }
    } catch (error) {
      if (!disposed && currentGen === transient3DGen && statusNode) {
        statusNode.textContent = `Coarse 3D transient error: ${error.message}`;
      }
    } finally {
      if (!disposed && currentGen === transient3DGen && btn) btn.disabled = false;
    }
  }

  function renderMagliaroSvg(svg, magliaro) {
    if (!svg || !magliaro) return;
    svg.replaceChildren();
    const W = 480;
    const H = 220;
    const padL = 52;
    const padR = 20;
    const padT = 44;
    const padB = 44;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxT = 3000;
    const xAt = t => padL + (t / maxT) * plotW;
    const yAt = th => padT + (1 - Math.max(0, Math.min(1, th))) * plotH;

    svg.append(svgEl('text', { x: padL, y: 23, 'font-size': 10, 'font-weight': '600', fill: '#173f46' }, 'Base Θ(t) = c/C₀: solid PDE vs. digitized Fig. 3 (dots)'));
    const colors = {
      'hepg2-0.5m-table2': '#2b6b94',
      'hepg2-1.0m-table2': '#267b72',
      'hepg2-5.0m-table2': '#8c5a2b',
      'hepg2-5.0m-naive-linear': '#b83b5e',
    };
    const legendItems = [
      { label: '— 0.5M', color: colors['hepg2-0.5m-table2'], x: 52 },
      { label: '— 1.0M', color: colors['hepg2-1.0m-table2'], x: 128 },
      { label: '— 5.0M', color: colors['hepg2-5.0m-table2'], x: 204 },
      { label: '--- 5.0M naive 10×', color: colors['hepg2-5.0m-naive-linear'], x: 280 },
    ];
    for (const item of legendItems) {
      svg.append(svgEl('text', { x: item.x, y: 36, 'font-size': 8.5, 'font-weight': '600', fill: item.color }, item.label));
    }

    for (const th of [0, 0.5, 1.0]) {
      const y = yAt(th);
      svg.append(svgEl('line', {
        x1: padL, y1: y.toFixed(1), x2: padL + plotW, y2: y.toFixed(1),
        stroke: th === 0 ? '#8fa5a0' : '#e0ebe7', 'stroke-width': th === 0 ? '1.2' : '0.8',
      }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: '#4e6c70' }, th.toFixed(1)));
    }
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: '#8fa5a0', 'stroke-width': '1.2' }));

    const yBoundary = yAt(0.05);
    svg.append(svgEl('line', {
      x1: padL, y1: yBoundary.toFixed(1), x2: padL + plotW, y2: yBoundary.toFixed(1),
      stroke: '#6c7c80', 'stroke-dasharray': '3 3', 'stroke-width': '1',
    }));
    svg.append(svgEl('text', { x: padL + plotW - 4, y: (yBoundary - 4).toFixed(1), 'text-anchor': 'end', 'font-size': 8.5, fill: '#4e6c70' }, 'Θb = 0.05'));

    for (const run of magliaro.runs) {
      const color = colors[run.id] || '#173f46';
      const isNaive = run.kind === 'naive-linear-counterfactual';
      const pts = run.timesSec.map((t, i) => `${xAt(t).toFixed(1)},${yAt(run.predictedTheta[i]).toFixed(1)}`).join(' ');
      svg.append(svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: color,
        'stroke-width': isNaive ? '2.0' : '2.2',
        'stroke-dasharray': isNaive ? '5 3' : '',
      }));
      if (!isNaive) {
        for (let i = 0; i < run.timesSec.length; i++) {
          svg.append(svgEl('circle', {
            cx: xAt(run.timesSec[i]).toFixed(1),
            cy: yAt(run.observedTheta[i]).toFixed(1),
            r: '3.1',
            fill: '#ffffff',
            stroke: color,
            'stroke-width': '1.6',
          }));
        }
      }
    }

    const ticks = [
      { t: 0, anchor: 'start' },
      { t: 1000, anchor: 'middle' },
      { t: 2000, anchor: 'middle' },
      { t: 3000, anchor: 'end' },
    ];
    for (const tk of ticks) {
      svg.append(svgEl('text', { x: xAt(tk.t).toFixed(1), y: 190, 'text-anchor': tk.anchor, 'font-size': 9, fill: '#4e6c70' }, `${tk.t}`));
    }
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 204, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, 'Elapsed time (s) · pixel-digitized CC-BY Fig. 3'));
    svg.setAttribute('aria-label', 'Magliaro 2019 transient HepG2 oxygen curves comparing solid 1D PDE curves against pixel-digitized Figure 3 points for 0.5M, 1.0M, and 5.0M cells per mL plus dashed 5.0M naive linear-scaling counterfactual.');
  }

  function renderBenchmarks() {
    if (disposed) return null;
    if (!cachedBenchmarks) cachedBenchmarks = runExperimentBenchmarks();
    const res = cachedBenchmarks;
    const [swift, carroll, magliaro] = res.benchmarks;

    const banner = $('experiment-benchmarks-banner');
    if (banner) {
      banner.textContent = `${res.totals.experiments} published studies · ${res.totals.totalChecks} pre-registered checks: ${res.totals.hits} hits, ${res.totals.misses} misses — hits and misses reported equally without post-hoc fitting; transport checks only, never biological validation.`;
    }
    const noticesList = $('experiment-benchmarks-notices');
    if (noticesList) {
      noticesList.replaceChildren(...res.notices.map(n => el('li', n)));
    }

    // 1. SWIFT 2019
    const swiftBody = $('bench-swift-table');
    if (swiftBody) {
      swiftBody.replaceChildren();
      for (const r of swift.runs) {
        const tr = document.createElement('tr');
        const tdAnoxStatus = document.createElement('td');
        tdAnoxStatus.append(statusBadge(r.criteriaResults[0].hit));
        const tdRimStatus = document.createElement('td');
        tdRimStatus.append(statusBadge(r.criteriaResults[1].hit));
        const thLabel = el('th', r.label);
        thLabel.setAttribute('scope', 'row');
        tr.append(
          thLabel,
          el('td', `${r.ocrAmolPerCellS.toFixed(1)}`),
          el('td', r.timeToAnoxic01Sec !== null ? formatDuration(r.timeToAnoxic01Sec) : 'n/a'),
          tdAnoxStatus,
          el('td', `${r.predictedRimMm.toFixed(2)} mm (${r.rimErrorMm >= 0 ? '+' : ''}${r.rimErrorMm.toFixed(2)})`),
          tdRimStatus,
        );
        swiftBody.append(tr);
      }
    }
    if ($('bench-swift-explanation')) $('bench-swift-explanation').textContent = swift.explanation;

    // 2. Carroll 2021
    const carrollBody = $('bench-carroll-table');
    if (carrollBody) {
      carrollBody.replaceChildren();
      const makeModelCell = obj => {
        const td = document.createElement('td');
        td.append(el('span', `${obj.predictedCenterO2Pct.toFixed(2)}% `), statusBadge(obj.hit));
        return td;
      };
      for (const r of carroll.cellRuns) {
        const tr = document.createElement('tr');
        const thCell = el('th', `${r.label} (${r.qmAmolPerCellS})`);
        thCell.setAttribute('scope', 'row');
        tr.append(
          thCell,
          el('td', `${r.observedCenterO2Pct.toFixed(1)} ± ${r.observedSdPct.toFixed(1)}%`),
          makeModelCell(r.slab1D),
          makeModelCell(r.disc2DRecessed),
          makeModelCell(r.disc2DBathedNoBed),
        );
        carrollBody.append(tr);
      }
    }
    if ($('bench-carroll-km-disclosure')) {
      $('bench-carroll-km-disclosure').textContent = carroll.kmTypoDisclosure;
    }
    const kmBody = $('bench-carroll-km-table');
    if (kmBody) {
      kmBody.replaceChildren();
      for (const row of carroll.kmSensitivity) {
        const tr = document.createElement('tr');
        const thKm = el('th', `${row.kmUm} µM`);
        thKm.setAttribute('scope', 'row');
        tr.append(thKm);
        for (const cell of row.byCellType) {
          const td = document.createElement('td');
          td.append(el('span', `${cell.predictedCenterO2Pct.toFixed(2)}% `), statusBadge(cell.hit));
          tr.append(td);
        }
        tr.append(el('td', `${row.hits}/3 HIT (${row.label})`));
        kmBody.append(tr);
      }
    }
    if ($('bench-carroll-explanation')) $('bench-carroll-explanation').textContent = carroll.explanation;

    // 3. Magliaro 2019
    if ($('bench-magliaro-digitization')) $('bench-magliaro-digitization').textContent = magliaro.digitizationNote;
    renderMagliaroSvg($('bench-magliaro-svg'), magliaro);
    const magBody = $('bench-magliaro-table');
    if (magBody) {
      magBody.replaceChildren();
      for (const r of magliaro.runs) {
        const tr = document.createElement('tr');
        const thCase = el('th', r.label);
        thCase.setAttribute('scope', 'row');
        const tdStatus = document.createElement('td');
        tdStatus.append(statusBadge(r.hit));
        tr.append(
          thCase,
          el('td', `${r.sOcrAmolPerCellS}`),
          el('td', r.rmse.toFixed(3)),
          el('td', r.rmseEarly1000s.toFixed(3)),
          el('td', r.finalSteadyTheta.toFixed(4)),
          tdStatus,
        );
        magBody.append(tr);
      }
    }
    if ($('bench-magliaro-explanation')) $('bench-magliaro-explanation').textContent = magliaro.explanation;

    benchmarksRendered = true;
    return res;
  }

  function ensureBenchmarksRendered() {
    if (disposed || benchmarksRendered) return cachedBenchmarks;
    return renderBenchmarks();
  }

  function populatePresets() {
    for (const selectId of ['slab-unit-preset', 'transient-preset']) {
      const sel = $(selectId);
      if (!sel) continue;
      sel.replaceChildren(...UNIT_PRESETS.map(p => {
        const opt = el('option', p.label);
        opt.value = p.id;
        return opt;
      }));
      sel.value = UNIT_PRESETS[0].id;
    }
    syncUnitInputsFromPreset(UNIT_PRESETS[0]);
  }

  populatePresets();

  listen($('slab-unit-preset'), 'change', () => {
    if (disposed) return;
    try {
      const preset = getUnitPreset($('slab-unit-preset').value);
      syncUnitInputsFromPreset(preset);
      renderSlabUnits();
      onUnitContextChange({ ...activeUnitContext });
    } catch {
      // Ignore unknown preset id
    }
  });
  for (const id of ['slab-unit-L', 'slab-unit-density', 'slab-unit-ocr']) {
    listen($(id), 'input', () => {
      if (disposed) return;
      renderSlabUnits();
      onUnitContextChange({ ...activeUnitContext });
    });
    listen($(id), 'change', () => {
      if (disposed) return;
      renderSlabUnits();
      onUnitContextChange({ ...activeUnitContext });
    });
  }
  listen($('slab-unit-apply-q'), 'click', () => {
    if (disposed) return;
    const ctx = readSlabUnitContext();
    const mapped = physicalToDimensionlessQ(ctx);
    const rounded = Number(mapped.clampedSliderQ.toFixed(2));
    setSlabDemand(rounded);
    renderSlabUnits();
  });
  listen($('demand'), 'input', renderSlabUnits);
  listen($('oxygen3d-demand'), 'input', renderBox3DUnits);
  listen($('oxygen3d-demand'), 'change', renderBox3DUnits);

  listen($('transient-preset'), 'change', renderTransientPanel);
  listen($('transient-geometry'), 'change', renderTransientPanel);
  listen($('transient-kinetics'), 'change', renderTransientPanel);
  listen($('transient-time'), 'input', renderTransientPanel);
  listen($('transient-time'), 'change', renderTransientPanel);
  listen($('transient-box3d-run'), 'click', runCoarse3DTransient);

  // Initial lightweight renders (never runs runExperimentBenchmarks synchronously on load!)
  renderSlabUnits();
  renderStoryboardUnits();
  renderTransientPanel();

  function scheduleBenchmarksRender() {
    if (disposed || benchmarksRendered || idleHandle !== null) return;
    if (typeof globalThis.setTimeout === 'function') {
      idleUsesRic = false;
      idleHandle = globalThis.setTimeout(() => {
        idleHandle = null;
        if (!disposed && !benchmarksRendered) renderBenchmarks();
      }, 0);
    } else {
      renderBenchmarks();
    }
  }

  if (scheduleBenchmarks) {
    if (typeof globalThis.requestIdleCallback === 'function') {
      idleUsesRic = true;
      idleHandle = globalThis.requestIdleCallback(() => {
        idleHandle = null;
        if (!disposed && !benchmarksRendered) renderBenchmarks();
      }, { timeout: 1500 });
    } else if (typeof globalThis.setTimeout === 'function') {
      idleUsesRic = false;
      idleHandle = globalThis.setTimeout(() => {
        idleHandle = null;
        if (!disposed && !benchmarksRendered) renderBenchmarks();
      }, 250);
    }
  }

  return {
    getActiveUnitContext: () => ({ ...activeUnitContext }),
    refreshSlabUnits: () => renderSlabUnits(),
    refreshBox3DUnits: () => renderBox3DUnits(),
    refreshStoryboardUnits: () => renderStoryboardUnits(),
    setWorkflow(workflowId) {
      if (disposed) return;
      currentWorkflow = validatePrintingWorkflowId(workflowId);
      renderTransientPanel();
    },
    renderBenchmarks,
    ensureBenchmarksRendered,
    scheduleBenchmarksRender,
    runCoarse3DTransient,
    getBenchmarksCache: () => cachedBenchmarks,
    dispose() {
      if (disposed) return;
      disposed = true;
      transient3DGen++;
      if (idleHandle !== null) {
        if (idleUsesRic && typeof globalThis.cancelIdleCallback === 'function') {
          globalThis.cancelIdleCallback(idleHandle);
        } else if (typeof globalThis.clearTimeout === 'function') {
          globalThis.clearTimeout(idleHandle);
        }
        idleHandle = null;
      }
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
