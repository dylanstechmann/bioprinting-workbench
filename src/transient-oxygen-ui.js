// Pure browser ESM UI controller for transient (time-dependent) 1D oxygen depletion,
// sealed pre-perfusion countdown, and opt-in coarse 3D transient box parity check
// running on its own dedicated disposable analysis worker.
// Strictly DOM APIs / textContent / createElementNS (browser-safe ESM only).
import {
  UNIT_PRESETS,
  getUnitPreset,
  computeVmaxMolPerM3S,
  formatDuration,
} from './unit-bridge.js';
import {
  computePrePerfusionWindow,
  solveTransientOxygen1D,
} from './transient-oxygen.js';
import { runTransientBoxParityCheck } from './transient-oxygen3d.js';
import { createAnalysisClient } from './analysis-client.js';
import { oxygenInitialProfileForWorkflow, validatePrintingWorkflowId } from './printing-workflows.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const AXIS_STROKE = '#647c78';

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

function originBadge(origin) {
  const isLit = origin === 'sourced-primary-literature';
  return el('span', origin, isLit ? 'unit-badge unit-badge-lit' : 'unit-badge unit-badge-hyp');
}

function adaptiveNumSteps(totalTimeSec, spanM, diffusivityM2PerS, c0MolPerM3, vmaxMolPerM3S) {
  const diffScale = (spanM * spanM) / Math.max(diffusivityM2PerS, 1e-13);
  const reactScale = vmaxMolPerM3S > 0 ? c0MolPerM3 / vmaxMolPerM3S : Infinity;
  const charScale = Math.min(diffScale, reactScale);
  const scaled = Math.ceil((totalTimeSec / Math.max(charScale, 1e-3)) * 10);
  return Math.max(120, Math.min(1200, scaled));
}

export function createTransientOxygenUI({
  elements: $,
  clientFactory = createAnalysisClient,
  allowMainThreadFallback = typeof globalThis.Worker === 'undefined',
  getBox3DSettings = () => ({
    demand: Number($('oxygen3d-demand')?.value ?? 1),
    boundaryMode: $('oxygen3d-boundary')?.value || 'all-faces',
  }),
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('Transient oxygen UI requires an elements lookup');

  let disposed = false;
  let currentWorkflow = 'scaffold-first';
  let transient3DGen = 0;
  let workerClient = null;
  let rafId = null;
  let lastRenderedTimeSec = null;
  let lastCountdownKey = null;
  let workflowLineEl = null;
  let last1DState = null;
  let last3DState = null;
  const steadyCache = new Map();

  const listeners = [];
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

  function workflowLineText(workflowId) {
    const wfProfile = oxygenInitialProfileForWorkflow(workflowId);
    const pdeCaveat = workflowId === 'scaffold-first'
      ? ' Note: the 1D PDE curves below still assume uniform t = 0 consumption across the domain; scaffold-first surface-seeding delay is shown conceptually.'
      : '';
    return `Active workflow (${workflowId} · ${wfProfile.profileKind}): ${wfProfile.summary}${pdeCaveat}`;
  }

  function updateKineticsAnnotation(preset) {
    const kinSelect = $('transient-kinetics');
    if (!kinSelect) return;
    const children = kinSelect.children ?? [];
    for (const opt of children) {
      if (opt.value === 'michaelis-menten') {
        opt.textContent = preset.kmMolPerM3 === 0
          ? 'Michaelis–Menten (preset Km = 0 → zero-order)'
          : 'Michaelis–Menten';
      }
    }
  }

  function parseHorizonSec() {
    const rawTime = Number($('transient-time')?.value);
    return Number.isFinite(rawTime) && rawTime > 0 ? Math.min(7200, Math.max(10, rawTime)) : 300;
  }

  function syncHorizonDisplay(totalTimeSec) {
    const label = `${Math.round(totalTimeSec)} s (${formatDuration(totalTimeSec)})`;
    if ($('transient-time-value')) $('transient-time-value').textContent = label;
    $('transient-time')?.setAttribute?.('aria-valuetext', label);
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
    for (const r of [0, 0.5, 1.0]) {
      const y = yAt(r);
      svg.append(svgEl('line', {
        x1: padL, y1: y.toFixed(1), x2: padL + plotW, y2: y.toFixed(1),
        stroke: r === 0 ? AXIS_STROKE : '#e0ebe7',
        'stroke-width': r === 0 ? '1.2' : '0.8',
      }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: '#35595d' }, r.toFixed(1)));
    }
    const yCut = yAt(0.1);
    svg.append(svgEl('line', {
      x1: padL, y1: yCut.toFixed(1), x2: padL + plotW, y2: yCut.toFixed(1),
      stroke: '#b8503a', 'stroke-dasharray': '4 3', 'stroke-width': '1.3',
    }));
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: AXIS_STROKE, 'stroke-width': '1.2' }));
    svg.append(svgEl('text', { x: padL + plotW - 4, y: (yCut - 5).toFixed(1), 'text-anchor': 'end', 'font-size': 8.5, fill: '#9d3e2b' }, '0.1 (10% hypoxic cutoff)'));

    const pts = res.timesSec.map((t, i) => `${xAt(t).toFixed(1)},${yAt(res.centerHistory[i] / refScale).toFixed(1)}`).join(' ');
    svg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.4' }));

    svg.append(svgEl('text', { x: padL, y: 162, 'text-anchor': 'start', 'font-size': 9, fill: '#35595d' }, '0 s'));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 162, 'text-anchor': 'middle', 'font-size': 9, fill: '#35595d' }, formatDuration(totalT / 2)));
    svg.append(svgEl('text', { x: padL + plotW, y: 162, 'text-anchor': 'end', 'font-size': 9, fill: '#35595d' }, formatDuration(totalT)));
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
        stroke: r === 0 ? AXIS_STROKE : '#e0ebe7', 'stroke-width': r === 0 ? '1.2' : '0.8',
      }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: '#35595d' }, r.toFixed(1)));
    }
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: AXIS_STROKE, 'stroke-width': '1.2' }));

    // Draw solid transient curve first, then dashed steady-limit polyline on top so the
    // dashed steady reference remains legible even after the transient curve reaches steady state.
    const pts = coords.map((x, i) => `${xAt(x).toFixed(1)},${yAt(res.finalProfile[i] / refScale).toFixed(1)}`).join(' ');
    svg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.6' }));
    if (steadyRes) {
      const sPts = coords.map((x, i) => `${xAt(x).toFixed(1)},${yAt(steadyRes.finalProfile[i] / refScale).toFixed(1)}`).join(' ');
      svg.append(svgEl('polyline', { points: sPts, fill: 'none', stroke: '#233b42', 'stroke-dasharray': '5 4', 'stroke-width': '1.6' }));
    }

    const fmtMm = m => `${(m * 1e3).toFixed(2)} mm`;
    const leftLbl = res.geometry === 'slab-1d-symmetric' ? fmtMm(xMin) : (res.geometry === 'cylinder-1d-radial' ? 'r = 0' : 'base 0');
    const midLbl = res.geometry === 'slab-1d-symmetric' ? '0 mm' : fmtMm(0.5 * (xMin + xMax));
    const rightLbl = fmtMm(xMax);
    svg.append(svgEl('text', { x: padL, y: 162, 'text-anchor': 'start', 'font-size': 9, fill: '#35595d' }, leftLbl));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 162, 'text-anchor': 'middle', 'font-size': 9, fill: '#35595d' }, midLbl));
    svg.append(svgEl('text', { x: padL + plotW, y: 162, 'text-anchor': 'end', 'font-size': 9, fill: '#35595d' }, rightLbl));
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 174, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, 'Position inside construct (mm)'));
    svg.setAttribute('aria-label', `Spatial oxygen profile at final time vs steady limit. Minimum c/C0 is ${(res.minConcentration / refScale).toFixed(3)}.`);
  }

  function getCachedSteady(preset, geometry, kinetics, commonArgs) {
    const key = `${preset.id}|${geometry}|${kinetics}`;
    if (steadyCache.has(key)) return steadyCache.get(key);
    const diffTime = (commonArgs.halfThicknessM * commonArgs.halfThicknessM) / preset.diffusivityM2PerS;
    const steadyHorizon = Math.max(diffTime * 24, 72000);
    const solved = solveTransientOxygen1D({
      ...commonArgs,
      totalTimeSec: steadyHorizon,
      numSteps: 60,
      theta: 1.0,
    });
    steadyCache.set(key, solved);
    return solved;
  }

  function renderTransientPanel() {
    if (disposed) return;
    const presetId = $('transient-preset')?.value || UNIT_PRESETS[0].id;
    let preset;
    try { preset = getUnitPreset(presetId); } catch { preset = getUnitPreset(UNIT_PRESETS[0].id); }
    const geometry = $('transient-geometry')?.value || 'slab-1d-symmetric';
    const kinetics = $('transient-kinetics')?.value || 'michaelis-menten';
    const totalTimeSec = parseHorizonSec();
    lastRenderedTimeSec = totalTimeSec;
    syncHorizonDisplay(totalTimeSec);
    updateKineticsAnnotation(preset);

    const vmax = computeVmaxMolPerM3S(preset.cellDensityPerMl, preset.ocrAmolPerCellS);
    const spanM = preset.halfThicknessMm * 1e-3;
    const refScale = Math.max(preset.boundaryC0MolPerM3, 1e-12);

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
    const countdownKey = `${preset.id}|${kinetics}|${currentWorkflow}`;
    if (countdown && countdownKey !== lastCountdownKey) {
      lastCountdownKey = countdownKey;
      countdown.replaceChildren();
      const head = el('div', '', 'unit-head');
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
      workflowLineEl = el('p', workflowLineText(currentWorkflow), 'micro');
      countdown.append(head, stats, kroghLine, workflowLineEl);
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

    const numSteps = adaptiveNumSteps(totalTimeSec, spanM, preset.diffusivityM2PerS, preset.boundaryC0MolPerM3, vmax);
    const transientRes = solveTransientOxygen1D({
      ...commonArgs,
      totalTimeSec,
      numSteps,
      theta: 0.5,
    });
    const steadyRes = getCachedSteady(preset, geometry, kinetics, commonArgs);

    renderTransientTimeSvg($('transient-time-svg'), transientRes, refScale);
    renderTransientProfileSvg($('transient-profile-svg'), transientRes, steadyRes, refScale);

    last1DState = {
      presetId: preset.id,
      geometry,
      kinetics: transientRes.kinetics,
      totalTimeSec,
      numSteps,
      converged: transientRes.converged,
      maxNewtonResidual: transientRes.maxNewtonResidual,
      unconvergedSteps: transientRes.unconvergedSteps,
      stiffFallbackSteps: transientRes.stiffFallbackSteps,
      finalCenterRatio: transientRes.finalCenterRatio,
      timeToHypoxic10Sec: transientRes.timeToHypoxic10Sec,
      timeToAnoxic01Sec: transientRes.timeToAnoxic01Sec,
    };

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
      const convNote = transientRes.converged ? 'converged' : `unconverged (${transientRes.unconvergedSteps} steps)`;
      tbody.replaceChildren(
        kvRow('Final center/base c/C₀', `${transientRes.finalCenterRatio.toFixed(4)} (${transientRes.finalCenterMolPerM3.toFixed(4)} mol/m³) · ${kinNote} · ${convNote}`),
        kvRow('Time to <10% hypoxic', transientRes.timeToHypoxic10Sec !== null ? formatDuration(transientRes.timeToHypoxic10Sec) : 'Not reached within horizon'),
        kvRow('Time to <1% anoxic', transientRes.timeToAnoxic01Sec !== null ? formatDuration(transientRes.timeToAnoxic01Sec) : 'Not reached within horizon'),
        kvRow('Sealed depletion C₀/Vmax', `${formatDuration(activeWindow.zeroOrderTZeroSec)} (analytical sealed 50%/10%/1%: ${formatDuration(activeWindow.t50Sec)} / ${formatDuration(activeWindow.t10Sec)} / ${formatDuration(activeWindow.t01Sec)})`),
        kvRow('Steady-limit parity note', `${transientRes.steadyLimitCheck.nearSteady ? 'Near steady state' : 'Still transient'} · max |c(T) − c_steady|/C₀ = ${maxDiffSteady.toExponential(2)} · last-step rel Δ = ${transientRes.steadyLimitCheck.relativeChangeLastStep.toExponential(2)} (${numSteps} steps)`),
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
    if (statusNode) {
      statusNode.textContent = `Running coarse n=9 transient 3D box using Independent 3D Box settings (${boundaryMode}, q=${demand.toFixed(2)}, fixed T*=${payload.totalTimeDimless})…`;
    }

    const useFallback = typeof clientFactory !== 'function' || (clientFactory === createAnalysisClient && allowMainThreadFallback);
    const executionMode = useFallback ? 'main-thread fallback' : 'worker';

    try {
      let res;
      if (!useFallback) {
        if (!workerClient) workerClient = clientFactory();
        try {
          res = await workerClient.request('oxygen-transient-3d', payload);
        } catch (workerErr) {
          if (disposed || currentGen !== transient3DGen) return;
          if (workerErr?.name === 'AbortError') {
            if (statusNode) {
              statusNode.textContent = 'Coarse 3D transient run cancelled by a newer request; click to run again.';
            }
            return;
          }
          // Reset dead worker client so subsequent retries can start fresh; never silently freeze main thread.
          workerClient?.dispose?.();
          workerClient = null;
          throw workerErr;
        }
      } else {
        if (disposed || currentGen !== transient3DGen) return;
        res = runTransientBoxParityCheck(payload);
      }

      if (disposed || currentGen !== transient3DGen) return;
      const hist = Array.isArray(res?.centerHistory) && res.centerHistory.length ? res.centerHistory : [NaN];
      const c0 = hist[0];
      const cQuarter = hist[Math.floor(hist.length * 0.1)] ?? c0;
      const cMid = hist[Math.floor(hist.length * 0.5)] ?? res?.center;
      const cEnd = res?.center;
      const bothConverged = Boolean(res?.converged && res?.steadyConverged);
      const validDiffs = Number.isFinite(res?.centerDiff) && Number.isFinite(res?.maxSteadyDiff) && Number.isFinite(cEnd);

      last3DState = {
        mode: executionMode,
        boundaryMode,
        demand,
        converged: Boolean(res?.converged),
        steadyConverged: Boolean(res?.steadyConverged),
        centerDiff: Number.isFinite(res?.centerDiff) ? res.centerDiff : null,
        maxSteadyDiff: Number.isFinite(res?.maxSteadyDiff) ? res.maxSteadyDiff : null,
      };

      if (statusNode) {
        if (!bothConverged || !validDiffs) {
          statusNode.textContent = `Coarse 3D box (${executionMode}, n=9, Independent 3D Box ${boundaryMode}, q=${demand.toFixed(2)}, T*=${payload.totalTimeDimless}): parity FAILED — transient converged=${String(res?.converged)}, steady converged=${String(res?.steadyConverged)}.`;
        } else {
          const pass = res.centerDiff <= 1e-6 && res.maxSteadyDiff <= 1e-6;
          statusNode.textContent = `Coarse 3D box (${executionMode}, n=9, Independent 3D Box ${boundaryMode}, q=${demand.toFixed(2)}, T*=${payload.totalTimeDimless}): center c(t) ${c0.toFixed(4)} → ${cQuarter.toFixed(4)} → ${cMid.toFixed(4)} → ${cEnd.toFixed(6)} · |c_transient(T) − c_steady_PCG| = ${res.centerDiff.toExponential(2)} · max field Δ = ${res.maxSteadyDiff.toExponential(2)} (steady parity ${pass ? '≤ 1e-6 PASS' : '> 1e-6'}).`;
        }
      }
    } catch (error) {
      if (!disposed && currentGen === transient3DGen) {
        last3DState = { mode: executionMode, boundaryMode, demand, converged: false, steadyConverged: false, centerDiff: null, maxSteadyDiff: null, error: error.message };
        if (statusNode) statusNode.textContent = `Coarse 3D transient error (${executionMode}): ${error.message}`;
      }
    } finally {
      if (!disposed && currentGen === transient3DGen && btn) btn.disabled = false;
    }
  }

  function populatePresets() {
    const sel = $('transient-preset');
    if (!sel) return;
    sel.replaceChildren(...UNIT_PRESETS.map(p => {
      const opt = el('option', p.label);
      opt.value = p.id;
      return opt;
    }));
    sel.value = UNIT_PRESETS[0].id;
  }

  populatePresets();

  listen($('transient-preset'), 'change', renderTransientPanel);
  listen($('transient-geometry'), 'change', renderTransientPanel);
  listen($('transient-kinetics'), 'change', renderTransientPanel);
  listen($('transient-time'), 'input', () => {
    if (disposed) return;
    const tSec = parseHorizonSec();
    syncHorizonDisplay(tSec);
    if (typeof globalThis.requestAnimationFrame === 'function') {
      if (rafId !== null) return;
      rafId = globalThis.requestAnimationFrame(() => {
        rafId = null;
        if (!disposed) renderTransientPanel();
      });
    } else {
      renderTransientPanel();
    }
  });
  listen($('transient-time'), 'change', () => {
    if (disposed) return;
    const tSec = parseHorizonSec();
    if (rafId === null && tSec === lastRenderedTimeSec) return;
    if (rafId !== null && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderTransientPanel();
  });
  listen($('transient-box3d-run'), 'click', runCoarse3DTransient);

  renderTransientPanel();

  return {
    setWorkflow(workflowId) {
      if (disposed) return;
      const nextWorkflow = validatePrintingWorkflowId(workflowId);
      if (nextWorkflow === currentWorkflow) return;
      currentWorkflow = nextWorkflow;
      lastCountdownKey = null;
      if (workflowLineEl) {
        workflowLineEl.textContent = workflowLineText(currentWorkflow);
      }
    },
    runCoarse3DTransient,
    diagnostics: () => ({
      workflow: currentWorkflow,
      cachedSteadyCount: steadyCache.size,
      last1D: last1DState ? { ...last1DState } : null,
      last3D: last3DState ? { ...last3DState } : null,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      transient3DGen++;
      if (rafId !== null && typeof globalThis.cancelAnimationFrame === 'function') {
        globalThis.cancelAnimationFrame(rafId);
        rafId = null;
      }
      workerClient?.dispose?.();
      workerClient = null;
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
