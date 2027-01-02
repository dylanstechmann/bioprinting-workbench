// Pure-ESM accessible UI controller for the v0.28 Offline GPU Reference Studies (Colab) panel.
// Strictly textContent / SVG-DOM rendering (zero raw HTML string injection), same-origin JSON fetches only,
// zero scenario mutation, live PCG remains default, full dispose() lifecycle cleanup.
import {
  loadGpuStudies,
  lookupConvergenceReference,
  lookupPerfusedFlowPoint,
  evaluateTopologyPreset,
  lookupPhaseMap,
  lookupPhaseCell,
  decodeBase64Slice17,
} from './gpu-studies.js';
import { compareSurrogateToPcg } from './gpu-surrogate.js';
import {
  loadExternalVascularBenchmark,
  validateExternalVascularBenchmark,
  buildExternalComparisonRows,
} from './external-vascular-benchmark.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const REGIME_FILLS = Object.freeze([
  '#a9d6c8', // 0: within-cited-context-bounds
  '#f3e2c0', // 1: elevated-shear-band
  '#d8b8e8', // 2: laminar-ceiling-exceeded
  '#f1c9b5', // 3: diffusion-supply-limited
  '#e7a9a5', // 4: dual-constraint-exceeded
]);
const REGIME_SHORT = Object.freeze(['OK', 'Shear', 'Re>', 'O₂<', 'Dual']);

function el(tag, text = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
}

function compactFlowDirection(flowDirection) {
  if (typeof flowDirection !== 'string') return '';
  const parts = flowDirection.split(/\s*&\s*/).map(part => part.trim()).filter(Boolean);
  if (parts.length > 1) return parts.map(part => part.split(/\s+/)[0]).join(' & ');
  const single = parts[0] ?? '';
  return single.length > 12 ? `${single.slice(0, 11)}…` : single;
}

function drawConcCanvas(canvas, values, width, height, { maskBits = null, flowDirection = null, widthMm = null } = {}) {
  if (!canvas?.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width || 204;
  const ch = canvas.height || 204;
  const dx = cw / width;
  const dy = ch / height;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const v = values[i + width * j];
      const t = Math.max(0, Math.min(1, v));
      ctx.fillStyle = v < 0
        ? '#c04473'
        : `rgb(${Math.round(240 - 205 * t)},${Math.round(235 - 100 * t)},${Math.round(190 - 62 * t)})`;
      ctx.fillRect(i * dx, j * dy, Math.ceil(dx), Math.ceil(dy));
    }
  }
  // Draw crisp channel outlines directly on top of the oxygen heatmap when maskBits is provided
  if (typeof maskBits === 'string' && maskBits.length === width * height && typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = 'rgba(18, 48, 56, 0.88)';
    ctx.lineWidth = 1.4;
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        if (maskBits[i + width * j] !== '1') continue;
        const x = i * dx;
        const y = j * dy;
        // Draw perimeter edges where neighbor is tissue
        const isLumen = (ii, jj) => ii >= 0 && ii < width && jj >= 0 && jj < height && maskBits[ii + width * jj] === '1';
        ctx.beginPath?.();
        if (!isLumen(i - 1, j)) { ctx.moveTo?.(x, y); ctx.lineTo?.(x, y + dy); }
        if (!isLumen(i + 1, j)) { ctx.moveTo?.(x + dx, y); ctx.lineTo?.(x + dx, y + dy); }
        if (!isLumen(i, j - 1)) { ctx.moveTo?.(x, y); ctx.lineTo?.(x + dx, y); }
        if (!isLumen(i, j + 1)) { ctx.moveTo?.(x, y + dy); ctx.lineTo?.(x + dx, y + dy); }
        ctx.stroke?.();
      }
    }
  }
  // Overlay physical scale bar (1.0 mm = 1/4 width) and flow direction arrow
  if (widthMm && typeof ctx.fillText === 'function') {
    const barW = Math.round(cw * (1.0 / widthMm));
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.fillRect(6, ch - 22, barW + 34, 16);
    ctx.fillStyle = '#14363d';
    ctx.fillRect(10, ch - 11, barW, 3);
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('1 mm', 14 + barW, ch - 9);
  }
  if (flowDirection && typeof ctx.fillText === 'function') {
    const flowLabel = `→ flow ${compactFlowDirection(flowDirection)}`;
    ctx.font = 'bold 10px sans-serif';
    const measuredW = typeof ctx.measureText === 'function' ? ctx.measureText(flowLabel)?.width : NaN;
    const textW = Number.isFinite(measuredW) ? measuredW : flowLabel.length * 6.2;
    const badgeW = Math.min(cw - 12, Math.max(86, Math.ceil(textW) + 10));
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.fillRect(6, 6, badgeW, 16);
    ctx.fillStyle = '#14363d';
    ctx.fillText(flowLabel, 10, 17);
  }
}

function drawDiffCanvas(canvas, diffValues, width, height, maxAbs) {
  if (!canvas?.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width || 180;
  const ch = canvas.height || 180;
  const dx = cw / width;
  const dy = ch / height;
  const scale = Math.max(maxAbs, 1e-4);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const u = Math.max(-1, Math.min(1, diffValues[i + width * j] / scale));
      if (u >= 0) {
        ctx.fillStyle = `rgb(${Math.round(248 - 40 * u)},${Math.round(248 - 135 * u)},${Math.round(248 - 205 * u)})`;
      } else {
        const a = -u;
        ctx.fillStyle = `rgb(${Math.round(248 - 200 * a)},${Math.round(248 - 120 * a)},${Math.round(248 - 40 * a)})`;
      }
      ctx.fillRect(i * dx, j * dy, Math.ceil(dx), Math.ceil(dy));
    }
  }
}

function kvRow(k, v) {
  const tr = document.createElement('tr');
  tr.append(el('th', k), el('td', String(v)));
  return tr;
}

function flipSlice17Y(values, maskBits) {
  const flippedValues = new Float64Array(289);
  for (let j = 0; j < 17; j++) {
    const srcRow = (16 - j) * 17;
    const dstRow = j * 17;
    for (let i = 0; i < 17; i++) flippedValues[dstRow + i] = values[srcRow + i];
  }
  let flippedMask = null;
  if (typeof maskBits === 'string' && maskBits.length === 289) {
    let out = '';
    for (let j = 16; j >= 0; j--) out += maskBits.slice(j * 17, (j + 1) * 17);
    flippedMask = out;
  }
  return { values: flippedValues, maskBits: flippedMask };
}

function findInletOutletCoords(segments, half) {
  let inlet = null;
  let outlet = null;
  const pickEndpoint = (filterKind, isMinX) => {
    let best = null;
    for (const seg of segments) {
      if (filterKind !== null && seg[7] !== filterKind) continue;
      for (const [x, y] of [[seg[0], seg[1]], [seg[3], seg[4]]]) {
        if (!best || (isMinX ? x < best.x : x > best.x)) best = { x, y };
      }
    }
    return best;
  };
  inlet = pickEndpoint(0, true) ?? pickEndpoint(null, true) ?? { x: -half, y: 0 };
  outlet = pickEndpoint(1, false) ?? pickEndpoint(null, false) ?? { x: half, y: 0 };
  return { inlet, outlet };
}

export function createGpuStudiesUI({
  elements: $,
  loader = loadGpuStudies,
  externalLoader = loader === loadGpuStudies ? loadExternalVascularBenchmark : null,
  getPcgSnapshot = () => ({ snapshot: null, reason: 'No solved box field yet.' }),
  getFlowDrive = () => 0.6,
  onOverlayTopologyChange = () => {},
  onLoaded = () => {},
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('GPU studies UI requires an elements lookup');
  let disposed = false;
  let data = null;
  let externalData = null;
  let coreLoadState = 'loading'; // 'loading' | 'ready' | 'error'
  let externalLoadState = typeof externalLoader === 'function' ? 'loading' : 'disabled'; // 'loading' | 'ready' | 'unavailable' | 'disabled'
  let lastSvvCaseId = null;
  let svvTableRendered = false;
  let selectedPhaseCell = { di: 4, pi: 2 };
  let activeOverlayEdges = null;
  const abortController = typeof AbortController === 'function' ? new AbortController() : null;
  const listeners = [];
  const phaseCellListeners = [];

  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };
  const clearPhaseListeners = () => {
    for (const remove of phaseCellListeners.splice(0)) remove();
  };
  const listenPhase = (target, event, handler) => {
    target.addEventListener(event, handler);
    phaseCellListeners.push(() => target.removeEventListener?.(event, handler));
  };

  function setStatus(text) {
    const node = $('gpu-studies-status');
    if (node) node.textContent = text;
  }

  function renderPdeConvergenceTable() {
    const tbody = $('gpu-pde-convergence-table');
    if (!tbody || !data) return;
    tbody.replaceChildren();
    for (const mode of ['all-faces', 'slab-x']) {
      const ref = lookupConvergenceReference(data.pdeAtlas, { boundaryMode: mode, demand: 1.0 });
      for (const lvl of ref.levels) {
        const tr = document.createElement('tr');
        for (const cell of [
          mode,
          `${lvl.resolution}³`,
          lvl.center.toFixed(6),
          lvl.errVs257.toExponential(2),
          lvl.errVsContinuum.toExponential(2),
        ]) {
          tr.append(el('td', cell));
        }
        tbody.append(tr);
      }
    }
  }

  function renderVerificationTable() {
    const tbody = $('gpu-pde-verif-table');
    if (!tbody || !data) return;
    const vb = data.pdeAtlas.verificationBattery;
    const sc = data.pdeAtlas.sensitivityChecks;
    tbody.replaceChildren(
      kvRow('1. Poiseuille straight channel (Stokes)', `${(vb.check1_poiseuille_stokes.relError * 100).toFixed(2)}% error at ${vb.check1_poiseuille_stokes.grid}³ (pass <=3%)`),
      kvRow('2. Krogh axial O₂ drop', `${(vb.check2_krogh_axial_drop.relError * 100).toFixed(2)}% error at ${vb.check2_krogh_axial_drop.grid}³ (pass <=5%)`),
      kvRow('3. Very fast flow vs. always full', `Δ ${vb.check3_fast_flow_vs_always_full.sealedDiffPp.toFixed(2)} pp sealed / ${vb.check3_fast_flow_vs_always_full.bathedDiffPp.toFixed(2)} pp bathed (pass <=1 pp)`),
      kvRow('4. Independent boundary-flux conservation', `max rel err ${vb.check4_sweep_max_flux_err.toExponential(2)} across all runs (pass <=0.1%)`),
      kvRow('5. GPU vs. independent CPU (48³)', `max |Δc| = ${vb.check5_gpu_vs_cpu_48.maxAbsFieldDiff.toExponential(2)} (pass <=1e-6)`),
      kvRow('6–7. Grid error vs. flow swing', `max grid err ${vb.check7_flow_sensitivity_vs_grid_error.maxGridErrorPp} pp < min flow swing ${vb.check7_flow_sensitivity_vs_grid_error.minLayoutMaxFlowSwingPp} pp`),
      kvRow('Navier–Stokes check (Re=12, branching)', `vel L2 Δ ${(sc.navierStokesInertial.velocityL2DiffVsStokes * 100).toFixed(1)}% · ΔP ratio ${sc.navierStokesInertial.pressureDropRatioNsOverStokes}× · O₂ Δ ${sc.navierStokesInertial.bathedDeltaPp >= 0 ? '+' : ''}${sc.navierStokesInertial.bathedDeltaPp} pp bathed / ${sc.navierStokesInertial.sealedDeltaPp >= 0 ? '+' : ''}${sc.navierStokesInertial.sealedDeltaPp} pp sealed`),
      kvRow('Collagen permeability check (1.0e-12 m²)', `K ratio ${sc.collagenPermeability.permeabilityContrastRatio}:1 · gel leak ${(sc.collagenPermeability.gelLeakageFlowFraction * 100).toFixed(2)}% · O₂ Δ ${sc.collagenPermeability.bathedDeltaPp >= 0 ? '+' : ''}${sc.collagenPermeability.bathedDeltaPp} pp bathed / ${sc.collagenPermeability.sealedDeltaPp >= 0 ? '+' : ''}${sc.collagenPermeability.sealedDeltaPp} pp sealed`),
    );
  }

  function renderPdeFlowChart(svg, res) {
    if (!svg || !res) return;
    svg.replaceChildren();
    const { points, alwaysFullRef, avascularRef, flowIndex, gridUncertaintyPp, outerBc } = res;
    const padL = 46, padR = 16, padT = 26, padB = 34;
    const plotW = 460 - padL - padR;
    const plotH = 192 - padT - padB;
    const xAt = idx => padL + (idx / Math.max(1, points.length - 1)) * plotW;
    const yAt = pct => padT + (1 - Math.max(0, Math.min(100, pct)) / 100) * plotH;

    // Frame & horizontal grid lines
    svg.append(svgEl('text', { x: padL, y: 15, 'font-size': 10.5, 'font-weight': '600', fill: '#173f46' }, `Starved tissue (<10% C₀) vs. flow · ${outerBc === 'sealed' ? 'sealed mold' : 'bathed outside'} (±${gridUncertaintyPp.toFixed(1)} pp grid err)`));
    for (const pct of [0, 25, 50, 75, 100]) {
      const y = yAt(pct);
      svg.append(svgEl('line', { x1: padL, y1: y.toFixed(1), x2: padL + plotW, y2: y.toFixed(1), stroke: pct === 0 ? '#8fa5a0' : '#e0ebe7', 'stroke-width': pct === 0 ? '1.2' : '0.8' }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3.5).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: '#4e6c70' }, `${pct}%`));
    }
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: '#8fa5a0', 'stroke-width': '1.2' }));

    // Reference line: No channels (avascular control)
    if (avascularRef) {
      const avPct = avascularRef.hypoxicFractionBelow010 * 100;
      const yAv = yAt(avPct);
      svg.append(svgEl('line', { x1: padL, y1: yAv.toFixed(1), x2: padL + plotW, y2: yAv.toFixed(1), stroke: '#b8503a', 'stroke-dasharray': '5 3', 'stroke-width': '1.5' }));
      svg.append(svgEl('text', { x: padL + plotW - 2, y: Math.max(padT + 10, yAv - 4).toFixed(1), 'text-anchor': 'end', 'font-size': 8.5, fill: '#9d3e2b' }, `No channels (${avPct.toFixed(1)}%)`));
    }
    // Reference line: Always full channels (infinite-flow limit)
    const fullPct = alwaysFullRef.hypoxicFractionBelow010 * 100;
    const yFull = yAt(fullPct);
    svg.append(svgEl('line', { x1: padL, y1: yFull.toFixed(1), x2: padL + plotW, y2: yFull.toFixed(1), stroke: '#4d6570', 'stroke-dasharray': '2 3', 'stroke-width': '1.5' }));
    svg.append(svgEl('text', { x: padL + 4, y: Math.min(padT + plotH - 4, yFull + 10).toFixed(1), 'font-size': 8.5, fill: '#3d545e' }, `Always full (${fullPct.toFixed(1)}%)`));

    // Error bars (±gridUncertaintyPp) & advective curve
    const polyPts = points.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.hypoxicFractionBelow010 * 100).toFixed(1)}`).join(' ');
    svg.append(svgEl('polyline', { points: polyPts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.4' }));

    points.forEach((pt, i) => {
      const x = xAt(i);
      const pct = pt.hypoxicFractionBelow010 * 100;
      const y = yAt(pct);
      const yLo = yAt(Math.max(0, pct - gridUncertaintyPp));
      const yHi = yAt(Math.min(100, pct + gridUncertaintyPp));
      if (gridUncertaintyPp > 0.05) {
        svg.append(svgEl('line', { x1: x.toFixed(1), y1: yHi.toFixed(1), x2: x.toFixed(1), y2: yLo.toFixed(1), stroke: '#1d6f67', 'stroke-opacity': '0.55', 'stroke-width': '1.4' }));
      }
      const isActive = i === flowIndex;
      svg.append(svgEl('circle', {
        cx: x.toFixed(1),
        cy: y.toFixed(1),
        r: isActive ? '5.2' : '3.0',
        fill: isActive ? '#b83b5e' : '#173f46',
        stroke: '#ffffff',
        'stroke-width': isActive ? '1.6' : '0.8',
      }));
      svg.append(svgEl('text', { x: x.toFixed(1), y: (padT + plotH + 14).toFixed(1), 'text-anchor': 'middle', 'font-size': 9, 'font-weight': isActive ? '700' : '400', fill: isActive ? '#173f46' : '#4e6c70' }, `${pt.qUlPerMin}`));
    });
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: '188', 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, 'Total channel flow rate (µL/min)'));
  }

  function renderPdeCase() {
    if (disposed || !data) return;
    const select = $('gpu-pde-case');
    const bcSel = $('gpu-pde-outer-bc');
    const flowSlider = $('gpu-pde-flow');
    const flowOut = $('gpu-pde-flow-value');
    const outerBc = bcSel?.value === 'sealed' ? 'sealed' : 'bathed';
    const nFlow = data.pdeAtlas.physicalModel.flowRatesUlPerMin.length;
    const rawSlider = flowSlider?.value ?? '';
    const parsedFlow = rawSlider === '' ? NaN : Number(rawSlider);
    const flowIndex = Number.isFinite(parsedFlow)
      ? Math.max(0, Math.min(nFlow - 1, Math.round(parsedFlow)))
      : Math.min(3, nFlow - 1);
    if (flowSlider && String(flowSlider.value) !== String(flowIndex)) flowSlider.value = String(flowIndex);

    const res = lookupPerfusedFlowPoint(data.pdeAtlas, select?.value, { outerBc, flowIndex });
    if (!res) return;
    const { chosen, point, alwaysFullRef, avascularRef, gridUncertaintyPp, sliceValues } = res;
    if (flowOut) {
      flowOut.textContent = `${point.qUlPerMin} µL/min · peak ${point.uMaxMmPerS.toFixed(2)} mm/s · τw ${point.wallShearDynCm2.toFixed(2)} dyn/cm² · Re ${point.reynolds.toFixed(2)}`;
    }

    renderPdeFlowChart($('gpu-pde-flow-svg'), res);

    const canvas = $('gpu-pde-canvas');
    if (canvas) {
      drawConcCanvas(canvas, sliceValues, 17, 17, {
        maskBits: chosen.channelMaskBits17,
        flowDirection: chosen.flowDirection,
        widthMm: chosen.constructWidthMm,
      });
      canvas.setAttribute(
        'aria-label',
        `${chosen.label} at ${point.qUlPerMin} uL/min (${outerBc}): slice at ${chosen.sliceAxis}=${chosen.sliceCoordMm} mm cutting through channels. Flow direction ${chosen.flowDirection}. Starved below 10% C0 is ${(point.hypoxicFractionBelow010 * 100).toFixed(1)}% (+/- ${gridUncertaintyPp.toFixed(1)} pp).`,
      );
    }
    const cap = $('gpu-pde-slice-caption');
    if (cap) {
      cap.textContent = `Slice ${chosen.sliceAxis} = ${chosen.sliceCoordMm >= 0 ? '+' : ''}${chosen.sliceCoordMm.toFixed(2)} mm (cuts through channels) · ${chosen.constructWidthMm} mm box · dark outlines = lumens`;
    }

    const profile = (data.pdeAtlas.physicalModel?.profiles ?? []).find(p => p.id === chosen.profileId);
    const tbody = $('gpu-pde-metrics');
    if (tbody) {
      const hypPct = point.hypoxicFractionBelow010 * 100;
      const hypLo = Math.max(0, hypPct - gridUncertaintyPp);
      const hypHi = Math.min(100, hypPct + gridUncertaintyPp);
      tbody.replaceChildren(
        kvRow('Construct & cell profile', `${chosen.constructWidthMm} mm cube · ${profile?.label ?? chosen.profileId} (Da=${chosen.da}, Km/C₀=${chosen.km})`),
        kvRow('Flow solver & outer walls', `${chosen.flowSolver} · ${outerBc === 'sealed' ? 'sealed mold (zero flux)' : 'bathed outside (c=1)'} · watertight gel`),
        kvRow('Channel scale & lumen %', `d=${chosen.channelDiameterUm} µm · lumen ${(chosen.lumenVolumeFraction * 100).toFixed(2)}%`),
        kvRow('Flow speed / shear / Re', `${point.qUlPerMin} µL/min · u_max ${point.uMaxMmPerS.toFixed(2)} mm/s · τw ${point.wallShearDynCm2.toFixed(2)} dyn/cm² · Re ${point.reynolds.toFixed(2)}`),
        kvRow('Starved (<10% C₀) ± grid err', `${hypPct.toFixed(1)}% (range ${hypLo.toFixed(1)}–${hypHi.toFixed(1)}%, 128³ vs ${chosen.gridUncertaintyPp.finestGrid}³)`),
        kvRow('Reference curves (<10% C₀)', `No channels: ${avascularRef ? `${(avascularRef.hypoxicFractionBelow010 * 100).toFixed(1)}%` : '—'} · Always full: ${(alwaysFullRef.hypoxicFractionBelow010 * 100).toFixed(1)}%`),
        kvRow('Tissue mean / min c/C₀', `${point.tissueMeanConcentration.toFixed(4)} / ${point.tissueMinConcentration.toFixed(4)}`),
        kvRow('Independent flux balance', `in ${point.o2In.toFixed(2)} − out ${point.o2Out.toFixed(2)} vs used ${point.o2Consumed.toFixed(2)} (rel err ${point.fluxBalanceRelError.toExponential(2)})`),
      );
    }
  }

  function renderTopology() {
    if (disposed || !data) return;
    const select = $('gpu-topo-select');
    const presets = data.vascularTopologies.presets;
    const presetId = select?.value || presets[0]?.id;
    const rawDrive = Number(getFlowDrive());
    const drive = Math.max(0, Math.min(1, Number.isFinite(rawDrive) ? rawDrive : 0.6));
    let evaluated;
    try {
      evaluated = evaluateTopologyPreset(data.vascularTopologies, presetId, { pressureDrive: drive });
    } catch (error) {
      setStatus(error.message);
      return;
    }
    const { preset, scaledNetwork, solved, overlayEdges } = evaluated;
    const fairSpec = data.vascularTopologies.fairComparisonSpec;
    const toggle = $('gpu-topo-overlay-toggle');
    activeOverlayEdges = toggle?.checked ? overlayEdges : null;
    onOverlayTopologyChange(activeOverlayEdges);

    const svg = $('gpu-topo-svg');
    if (svg) {
      svg.replaceChildren();
      const byId = new Map(scaledNetwork.nodes.map(n => [n.id, n]));
      const flowByEdge = new Map(solved.edgeFlows.map(e => [e.id, Math.abs(e.flow)]));
      const maxFlow = Math.max(1e-9, ...flowByEdge.values());
      const pressureByNode = new Map(solved.nodePressures.map(p => [p.id, p.pressure]));
      const maxP = Math.max(1e-9, ...pressureByNode.values());
      const proj = pos => [220 + pos[0] * 102, 104 + pos[2] * 78 - pos[1] * 28];

      for (const edge of scaledNetwork.edges) {
        const a = proj(byId.get(edge.from).position);
        const b = proj(byId.get(edge.to).position);
        const fNorm = (flowByEdge.get(edge.id) ?? 0) / maxFlow;
        svg.append(svgEl('line', {
          x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1),
          stroke: '#1d6f67', 'stroke-opacity': (0.32 + 0.68 * fNorm).toFixed(2),
          'stroke-width': (1.2 + 3.4 * fNorm).toFixed(2), 'stroke-linecap': 'round',
        }));
      }
      for (const node of scaledNetwork.nodes) {
        const [cx, cy] = proj(node.position);
        const pNorm = Math.max(0, Math.min(1, (pressureByNode.get(node.id) ?? 0) / maxP));
        const fill = node.boundaryPressure !== undefined
          ? (node.boundaryPressure > 0 ? '#b83b5e' : '#264653')
          : `rgb(${Math.round(38 + 165 * pNorm)},${Math.round(123 - 30 * pNorm)},${Math.round(114 - 45 * pNorm)})`;
        svg.append(svgEl('circle', {
          cx: cx.toFixed(1), cy: cy.toFixed(1), r: node.boundaryPressure !== undefined ? '5' : '3.2',
          fill, stroke: '#ffffff', 'stroke-width': '1',
        }));
      }
      svg.append(svgEl('text', { x: 10, y: 16, 'font-size': 11, fill: '#28494e' }, `${preset.nodeCount} nodes · ${preset.edgeCount} edges (${preset.prunedEdgeCount} pruned) · V=${fairSpec.targetVolumeMm3} mm³, Q=${fairSpec.targetFlowUlPerMin} µL/min`));
      svg.append(svgEl('text', { x: 10, y: 192, 'font-size': 10, fill: '#4e6c70' }, 'Red = inlet P>0 · Slate = P=0 boundary · Width ∝ |edge flow|'));
    }

    const traceSvg = $('gpu-topo-trace-svg');
    if (traceSvg) {
      traceSvg.replaceChildren();
      const trace = preset.optimizationTrace;
      traceSvg.append(svgEl('path', { d: 'M36 16V96H364', fill: 'none', stroke: '#9ab0aa' }));
      if (trace.length >= 2) {
        const maxIter = Math.max(1, trace[trace.length - 1].iter);
        const pts = trace.map(pt => `${(36 + (pt.iter / maxIter) * 322).toFixed(1)},${(96 - Math.max(0, Math.min(1, pt.hypoxicVoxelFraction)) * 76).toFixed(1)}`).join(' ');
        traceSvg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.5' }));
        for (const pt of trace) {
          traceSvg.append(svgEl('circle', { cx: (36 + (pt.iter / maxIter) * 322).toFixed(1), cy: (96 - Math.max(0, Math.min(1, pt.hypoxicVoxelFraction)) * 76).toFixed(1), r: '2.8', fill: '#173f46' }));
        }
      } else {
        const y = 96 - Math.max(0, Math.min(1, trace[0].hypoxicVoxelFraction)) * 76;
        traceSvg.append(svgEl('line', { x1: 36, y1: y.toFixed(1), x2: 358, y2: y.toFixed(1), stroke: '#8c6d46', 'stroke-dasharray': '4 3', 'stroke-width': '2' }));
      }
      traceSvg.append(svgEl('text', { x: 40, y: 14, 'font-size': 10, fill: '#28494e' }, 'Optimization hypoxic proxy vs. adjoint step'));
      traceSvg.append(svgEl('text', { x: 4, y: 22, 'font-size': 9, fill: '#4e6c70' }, '100%'));
      traceSvg.append(svgEl('text', { x: 14, y: 98, 'font-size': 9, fill: '#4e6c70' }, '0%'));
      traceSvg.append(svgEl('text', { x: 36, y: 112, 'font-size': 9, fill: '#4e6c70' }, 'step 0'));
      traceSvg.append(svgEl('text', { x: 320, y: 112, 'font-size': 9, fill: '#4e6c70' }, `step ${trace[trace.length - 1].iter}`));
    }

    const tbody = $('gpu-topo-metrics');
    if (tbody) {
      const init = preset.initialMetrics;
      const fin = preset.finalMetrics;
      const pde = preset.advectivePdeScore;
      const cap = fairSpec.shearCeilingDynCm2;
      const shearStatus = fin.maxWallShearDynCm2 <= cap
        ? 'within cap'
        : (fin.shearWithinCeiling ? 'within 0.05 dyn/cm² numerical tolerance' : 'above cap');
      tbody.replaceChildren(
        kvRow('Topology & pruning', `${preset.family} · edges ${preset.initialEdgeCount} → ${preset.edgeCount} (${preset.prunedEdgeCount} pruned) · drive ${drive.toFixed(2)}`),
        kvRow('Live browser solveFlowNetwork', `${solved.status} · max residual ${solved.maxInteriorResidual.toExponential(2)} · balance ${solved.globalBalanceError.toExponential(2)}`),
        kvRow('Fair equal constraints', `${fairSpec.constructWidthMm.toFixed(1)} mm box · volume ${fin.totalVolumeMm3.toFixed(2)} mm³ (${fairSpec.lumenVolumePercent.toFixed(1)}%) · flow ${fin.totalFlowUlPerMin} µL/min`),
        kvRow(`Wall shear vs. ${cap} dyn/cm² cap`, `${init.maxWallShearDynCm2.toFixed(2)} → ${fin.maxWallShearDynCm2.toFixed(2)} dyn/cm² (${shearStatus})`),
        kvRow(`Fair 3D advective PDE (${pde.pdeGrid}³)`, `Bathed ${(pde.bathedHypoxicFractionBelow010 * 100).toFixed(1)}% starved · Sealed ${(pde.sealedHypoxicFractionBelow010 * 100).toFixed(1)}% starved (flux err <= ${Math.max(pde.bathedFluxBalanceRelError, pde.sealedFluxBalanceRelError).toExponential(1)})`),
        kvRow('Pressure drop / power', `ΔP ${fin.pressureDropPa.toFixed(1)} Pa · hydraulic power ${fin.hydraulicPowerUw.toFixed(3)} µW`),
      );
    }
  }

  function renderPhaseReadout(phaseMap, di, pi) {
    const tbody = $('gpu-mc-readout');
    if (!tbody || !data || !phaseMap) return;
    const cell = lookupPhaseCell(data.monteCarloAtlas, phaseMap, di, pi);
    if (!cell) return;
    const regimes = data.monteCarloAtlas.regimes;
    const dominant = regimes[cell.dominant];
    const noNonLam = phaseMap.ink.laminarExceededCells === 0;
    const fmtReg = (r, idx) => (idx === 2 && noNonLam ? `${r.label} (never reached in this ink map)` : r.label);
    tbody.replaceChildren(
      kvRow('Selected cell', `Nozzle ${cell.diameterUm} µm × Pressure ${cell.pressureKpa} kPa (${data.monteCarloAtlas.tipLengthMm} mm tip · ${data.monteCarloAtlas.drawsPerCell} draws)`),
      kvRow('Ink & tissue settings', `${phaseMap.ink.label} · ${phaseMap.density.label} · cutoff ${phaseMap.threshold.label}`),
      kvRow('Dominant idealized regime', `${fmtReg(dominant, cell.dominant)} (${cell.pct[cell.dominant]}%)`),
      kvRow('Regime probabilities', regimes.map((r, idx) => `${REGIME_SHORT[idx]} ${cell.pct[idx]}%${idx === 2 && noNonLam ? ' (0/63)' : ''}`).join(' · ')),
      kvRow('Wall shear p05/p50/p95 (Pa)', `${cell.shearPa[0]} / ${cell.shearPa[1]} / ${cell.shearPa[2]}`),
      kvRow('Implied flow Q (mm³/s) · Re', `Q ${cell.flowMm3S[0]} / ${cell.flowMm3S[1]} / ${cell.flowMm3S[2]} · median Re ${cell.reP50}`),
      kvRow('Krogh O₂ reach p05/p50/p95 (µm)', `${cell.reachUm[0]} / ${cell.reachUm[1]} / ${cell.reachUm[2]}`),
      kvRow('Unmodeled factor', 'Crosslink delay is not covered yet (no sourced time-to-viability model).'),
    );
  }

  function renderMonteCarloPhase({ restoreFocus = false } = {}) {
    if (disposed || !data) return;
    clearPhaseListeners();
    const phaseMap = lookupPhaseMap(data.monteCarloAtlas, {
      inkId: $('gpu-mc-ink')?.value,
      densityId: $('gpu-mc-density')?.value,
      thresholdId: $('gpu-mc-threshold')?.value,
    });
    const svg = $('gpu-mc-svg');
    if (!svg || !phaseMap) return;
    svg.replaceChildren();

    const ds = data.monteCarloAtlas.axes.diameterUm;
    const ps = data.monteCarloAtlas.axes.pressureKpa;
    const cols = ds.length;
    const rows = ps.length;
    selectedPhaseCell = {
      di: Math.max(0, Math.min(cols - 1, selectedPhaseCell.di)),
      pi: Math.max(0, Math.min(rows - 1, selectedPhaseCell.pi)),
    };
    const padL = 62, padT = 26, cellW = 44, cellH = 30;
    const cellMap = new Map();

    const inkShortNames = { 'cited-cellink-fit': 'Cellink fit', 'hypothetical-4pas': 'Hypothetical 4 Pa·s' };
    const fallbackInk = phaseMap.ink.label.split(/[·,(]/)[0].trim();
    const shortInk = inkShortNames[phaseMap.ink.id] ?? (fallbackInk.length > 32 ? `${fallbackInk.slice(0, 31)}…` : fallbackInk);
    svg.append(svgEl('text', { x: 12, y: 15, 'font-size': 10, fill: '#173f46', 'font-weight': '600' }, `${shortInk} · ${phaseMap.density.cellDensityMillionsPerMl}M cells/mL · cutoff ${Math.round(phaseMap.threshold.fractionC0 * 100)}% C₀`));

    for (let pi = 0; pi < rows; pi++) {
      const y = padT + (rows - 1 - pi) * cellH;
      svg.append(svgEl('text', { x: padL - 6, y: y + 19, 'text-anchor': 'end', 'font-size': 10, fill: '#35595d' }, `${ps[pi]}`));
      for (let di = 0; di < cols; di++) {
        const x = padL + di * cellW;
        const cell = lookupPhaseCell(data.monteCarloAtlas, phaseMap, di, pi);
        if (!cell) continue;
        const isSel = selectedPhaseCell.di === di && selectedPhaseCell.pi === pi;
        const g = svgEl('g', {
          tabindex: isSel ? '0' : '-1',
          role: 'button',
          'aria-pressed': isSel ? 'true' : 'false',
          'aria-label': `Nozzle ${ds[di]} micrometers, pressure ${ps[pi]} kPa: ${data.monteCarloAtlas.regimes[cell.dominant].label} (${cell.pct[cell.dominant]}%)`,
        });
        g.append(svgEl('rect', {
          x: x + 1, y: y + 1, width: cellW - 2, height: cellH - 2, rx: 3,
          fill: REGIME_FILLS[cell.dominant] ?? '#eef4f2',
          stroke: isSel ? '#153c43' : '#ffffff', 'stroke-width': isSel ? '2.2' : '1',
        }));
        g.append(svgEl('text', { x: x + cellW / 2, y: y + 13, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': '600', fill: '#153c43' }, REGIME_SHORT[cell.dominant]));
        g.append(svgEl('text', { x: x + cellW / 2, y: y + 24, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#35595d' }, `${cell.pct[cell.dominant]}%`));

        const activate = ({ keepFocus = false } = {}) => {
          selectedPhaseCell = { di, pi };
          renderMonteCarloPhase({ restoreFocus: keepFocus });
        };
        listenPhase(g, 'click', () => { if (!disposed) activate({ keepFocus: false }); });
        listenPhase(g, 'keydown', event => {
          if (disposed) return;
          const focusTo = (ndi, npi) => cellMap.get(`${ndi}:${npi}`)?.focus?.();
          if (event.key === 'Enter') { event.preventDefault?.(); activate({ keepFocus: true }); }
          else if (event.key === ' ') { event.preventDefault?.(); }
          else if (event.key === 'ArrowRight') { event.preventDefault?.(); focusTo((di + 1) % cols, pi); }
          else if (event.key === 'ArrowLeft') { event.preventDefault?.(); focusTo((di - 1 + cols) % cols, pi); }
          else if (event.key === 'ArrowUp') { event.preventDefault?.(); focusTo(di, (pi + 1) % rows); }
          else if (event.key === 'ArrowDown') { event.preventDefault?.(); focusTo(di, (pi - 1 + rows) % rows); }
          else if (event.key === 'Home') { event.preventDefault?.(); focusTo(0, pi); }
          else if (event.key === 'End') { event.preventDefault?.(); focusTo(cols - 1, pi); }
        });
        listenPhase(g, 'keyup', event => {
          if (!disposed && event.key === ' ') activate({ keepFocus: true });
        });
        cellMap.set(`${di}:${pi}`, g);
        svg.append(g);
      }
    }

    for (let di = 0; di < cols; di++) {
      svg.append(svgEl('text', { x: padL + di * cellW + cellW / 2, y: padT + rows * cellH + 15, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, `${ds[di]}`));
    }
    svg.append(svgEl('text', { x: padL + (cols * cellW) / 2, y: padT + rows * cellH + 31, 'text-anchor': 'middle', 'font-size': 10, fill: '#28494e' }, 'Nozzle inner diameter (µm)'));
    svg.append(svgEl('text', {
      x: 14, y: padT + (rows * cellH) / 2, 'text-anchor': 'middle', 'font-size': 10, fill: '#28494e',
      transform: `rotate(-90 14 ${padT + (rows * cellH) / 2})`,
    }, 'Dispensing pressure (kPa)'));

    renderPhaseReadout(phaseMap, selectedPhaseCell.di, selectedPhaseCell.pi);
    if (restoreFocus) cellMap.get(`${selectedPhaseCell.di}:${selectedPhaseCell.pi}`)?.focus?.();
  }

  function renderSurrogateComparison() {
    if (disposed || !data) return;
    const toggle = $('gpu-surrogate-compare');
    const panels = $('gpu-surrogate-panels');
    const note = $('gpu-surrogate-status');
    const kmSlider = $('gpu-surrogate-km');
    const kmOut = $('gpu-surrogate-km-value');
    const rawKm = Number(kmSlider?.value ?? 0);
    const parsedMaxKm = Number(kmSlider?.max);
    const maxKm = Number.isFinite(parsedMaxKm) && parsedMaxKm > 0 ? Math.min(2, parsedMaxKm) : 1;
    const kmVal = Number.isFinite(rawKm) ? Math.max(0, Math.min(maxKm, rawKm)) : 0;
    if (kmSlider && (!Number.isFinite(rawKm) || kmSlider.value !== String(kmVal))) kmSlider.value = String(kmVal);
    if (kmOut) kmOut.textContent = kmVal <= 0 ? '0 (exact linear box-oxygen)' : kmVal.toFixed(2);
    const active = Boolean(toggle?.checked);
    if (panels) panels.hidden = !active;
    if (!active) {
      if (note) note.textContent = 'Live inspectable PCG remains active by default. Enable opt-in comparison to inspect the compact pure-JS no-flow box surrogate side by side.';
      return;
    }
    const { snapshot, reason } = getPcgSnapshot();
    if (!snapshot) {
      if (note) note.textContent = reason || 'Solve a 3D box-oxygen field first to compare against the surrogate.';
      return;
    }
    const axis = $('gpu-surrogate-axis')?.value || 'z';
    const km = kmVal <= 0 ? null : kmVal;
    const t0 = globalThis.performance?.now?.() ?? Date.now();
    const cmp = compareSurrogateToPcg(data.surrogate, snapshot, { axis, km });
    const dtMs = ((globalThis.performance?.now?.() ?? Date.now()) - t0);

    drawConcCanvas($('gpu-surrogate-pcg-canvas'), cmp.pcgSlice.values, cmp.pcgSlice.width, cmp.pcgSlice.height);
    drawConcCanvas($('gpu-surrogate-pred-canvas'), cmp.surrogateSlice.values, cmp.surrogateSlice.width, cmp.surrogateSlice.height);
    drawDiffCanvas($('gpu-surrogate-diff-canvas'), cmp.diffValues, cmp.pcgSlice.width, cmp.pcgSlice.height, Math.max(cmp.maxAbsDiff, 0.01));

    if (note) {
      note.textContent = km === null
        ? `Comparing live PCG (n=${snapshot.settings.resolution}, ${snapshot.settings.boundaryMode}, q=${snapshot.settings.demand}) vs. pure-JS spectral surrogate (linear mode, ${dtMs.toFixed(2)} ms).`
        : `Comparing live zero-order PCG (n=${snapshot.settings.resolution}, q=${snapshot.settings.demand}) vs. Michaelis-Menten GPU surrogate (Km=${km.toFixed(2)}, ${dtMs.toFixed(2)} ms; difference reflects nonlinear MM saturation).`;
    }
    const tbody = $('gpu-surrogate-metrics');
    if (tbody) {
      tbody.replaceChildren(
        kvRow('Slice evaluated', `${axis} = ${cmp.pcgSlice.coordinate.toFixed(3)} (${cmp.pcgSlice.width}×${cmp.pcgSlice.height})`),
        kvRow('Live slice RMSE / max |Δ|', `${cmp.rmse.toExponential(3)} / ${cmp.maxAbsDiff.toExponential(3)}`),
        kvRow('Center Δ (surrogate − PCG)', `${cmp.centerDiff >= 0 ? '+' : ''}${cmp.centerDiff.toExponential(3)}`),
        kvRow('Colab held-out test RMSE / L∞', `${cmp.heldOutNonlinearRMSE.toExponential(3)} / ${cmp.heldOutNonlinearLinf.toExponential(3)} (200 unseen no-flow box solves)`),
        kvRow('Largest test error plus 35% (not a guarantee)', `${cmp.declaredMaxErrorBound} (bundle ${data.manifest.artifacts.find(a => a.id === 'oxygen-surrogate-weights')?.bytes} bytes)`),
      );
    }
  }

  function populateControls() {
    const pdeSel = $('gpu-pde-case');
    if (pdeSel) {
      const cases = data.pdeAtlas.coupledNonlinearAtlas.cases;
      pdeSel.replaceChildren(...cases.map(c => {
        const opt = el('option', c.label);
        opt.value = c.id;
        return opt;
      }));
      const defId = data.pdeAtlas.coupledNonlinearAtlas.defaultCaseId || cases[0]?.id;
      if (defId && cases.some(c => c.id === defId)) pdeSel.value = defId;
    }
    const flowSlider = $('gpu-pde-flow');
    if (flowSlider) {
      const nFlow = data.pdeAtlas.physicalModel.flowRatesUlPerMin.length;
      flowSlider.max = String(Math.max(0, nFlow - 1));
      if (!flowSlider.value) flowSlider.value = String(Math.min(3, nFlow - 1));
    }
    const topoSel = $('gpu-topo-select');
    if (topoSel) {
      topoSel.replaceChildren(...data.vascularTopologies.presets.map(p => {
        const opt = el('option', p.label);
        opt.value = p.id;
        return opt;
      }));
      if (data.vascularTopologies.presets.some(p => p.id === 'dense-grid-pruned-topology')) {
        topoSel.value = 'dense-grid-pruned-topology';
      }
    }
    const inkSel = $('gpu-mc-ink');
    if (inkSel) {
      inkSel.replaceChildren(...data.monteCarloAtlas.inks.map(i => {
        const opt = el('option', i.label);
        opt.value = i.id;
        return opt;
      }));
      inkSel.value = data.monteCarloAtlas.inks[0]?.id ?? '';
    }
    const densSel = $('gpu-mc-density');
    if (densSel) {
      densSel.replaceChildren(...data.monteCarloAtlas.densities.map(d => {
        const opt = el('option', d.label);
        opt.value = d.id;
        return opt;
      }));
      if (data.monteCarloAtlas.densities.some(d => d.id === '40m-bmsc-agarose')) {
        densSel.value = '40m-bmsc-agarose';
      }
    }
    const thrSel = $('gpu-mc-threshold');
    if (thrSel) {
      thrSel.replaceChildren(...data.monteCarloAtlas.thresholds.map(t => {
        const opt = el('option', t.label);
        opt.value = t.id;
        return opt;
      }));
      if (data.monteCarloAtlas.thresholds.some(t => t.id === '0.10')) thrSel.value = '0.10';
    }
    const nD = data.monteCarloAtlas.axes.diameterUm.length;
    const nP = data.monteCarloAtlas.axes.pressureKpa.length;
    selectedPhaseCell = { di: Math.min(4, nD - 1), pi: Math.min(2, nP - 1) };
  }

  function setSvvUnavailable(message) {
    if ($('gpu-svv-status')) $('gpu-svv-status').textContent = message;
    if ($('gpu-svv-case')) $('gpu-svv-case').disabled = true;
    if ($('gpu-svv-outer-bc')) $('gpu-svv-outer-bc').disabled = true;
    if ($('gpu-svv-visuals')) $('gpu-svv-visuals').hidden = true;
    if ($('gpu-svv-table-wrap')) $('gpu-svv-table-wrap').hidden = true;
    if ($('gpu-svv-table')) $('gpu-svv-table').replaceChildren();
    if ($('gpu-svv-note')) $('gpu-svv-note').textContent = '';
  }

  function renderSvvTable() {
    const tbody = $('gpu-svv-table');
    if (!tbody || !data || !externalData || svvTableRendered) return;
    const fairSpec = externalData.fairComparisonSpec;
    const cmp = buildExternalComparisonRows(externalData, data.vascularTopologies);
    tbody.replaceChildren();
    for (const row of cmp.rows) {
      const tr = document.createElement('tr');
      const thNet = el('th', row.id);
      thNet.setAttribute('scope', 'row');
      const originLabel = row.origin === 'external-svvascularize' ? 'SimVascular / svv' : 'In-repo Track 3.2';
      let shearTxt = 'n/a';
      if (row.maxWallShearDynCm2 !== null) {
        if (row.maxWallShearDynCm2 > fairSpec.shearCeilingDynCm2 && row.shearWithin10DynCap) {
          shearTxt = `${row.maxWallShearDynCm2.toFixed(2)} dyn/cm² (≈ cap, ≤0.05 tol)`;
        } else {
          shearTxt = `${row.maxWallShearDynCm2.toFixed(2)} dyn/cm² (${row.shearWithin10DynCap ? '≤ cap' : '> cap'})`;
        }
      }
      const dpTxt = row.pressureDropPa !== null ? `${row.pressureDropPa.toFixed(2)}` : 'n/a';
      const p64Txt = row.bathedHypoxicPct64 !== null && row.sealedHypoxicPct64 !== null
        ? `${row.bathedHypoxicPct64.toFixed(2)}% / ${row.sealedHypoxicPct64.toFixed(2)}%`
        : 'n/a';
      const p128Txt = row.bathedHypoxicPct128 !== null && row.sealedHypoxicPct128 !== null
        ? `${row.bathedHypoxicPct128.toFixed(2)}% / ${row.sealedHypoxicPct128.toFixed(2)}% (±${row.gridUncertaintyBathedPp.toFixed(2)} / ±${row.gridUncertaintySealedPp.toFixed(2)} pp)`
        : '— (64³ only)';
      tr.append(
        thNet,
        el('td', originLabel),
        el('td', `${row.nodeCount}N / ${row.edgeCount}E${row.exceedsFlowNetworkCap ? ' (>cap)' : ''}`),
        el('td', shearTxt),
        el('td', dpTxt),
        el('td', p64Txt),
        el('td', p128Txt),
      );
      tbody.append(tr);
    }
    svvTableRendered = true;
  }

  function renderSvvBenchmark({ forceCaseRedraw = false } = {}) {
    if (disposed || !data || !externalData) return;
    if ($('gpu-svv-visuals')) $('gpu-svv-visuals').hidden = false;
    if ($('gpu-svv-table-wrap')) $('gpu-svv-table-wrap').hidden = false;
    if ($('gpu-svv-case')) $('gpu-svv-case').disabled = false;
    if ($('gpu-svv-outer-bc')) $('gpu-svv-outer-bc').disabled = false;

    const caseSel = $('gpu-svv-case');
    if (caseSel && caseSel.children.length === 0) {
      caseSel.replaceChildren(...externalData.cases.map(c => {
        const opt = el('option', `${c.id} (${c.terminalsPerTree} terminal pairs, ${c.segmentCounts.totalSegments} segs)`);
        opt.value = c.id;
        return opt;
      }));
      caseSel.value = externalData.cases[0]?.id ?? '';
    }
    const chosen = externalData.cases.find(c => c.id === caseSel?.value) ?? externalData.cases[0];
    if (!chosen) return;
    const outerBc = $('gpu-svv-outer-bc')?.value === 'sealed' ? 'sealed' : 'bathed';
    const fairSpec = externalData.fairComparisonSpec;
    const caseChanged = forceCaseRedraw || chosen.id !== lastSvvCaseId;

    if (caseChanged) {
      lastSvvCaseId = chosen.id;
      const svg = $('gpu-svv-svg');
      if (svg) {
        svg.replaceChildren();
        const boxW = fairSpec.constructWidthMm;
        const half = boxW * 0.5;
        const sqSize = 148;
        const cx0 = 240;
        const cy0 = 108;
        const scale = sqSize / boxW;
        const px = xMm => cx0 + xMm * scale;
        const py = yMm => cy0 - yMm * scale;

        svg.append(svgEl('text', { x: 16, y: 23, 'font-size': 10, 'font-weight': '600', fill: '#173f46' }, `${chosen.id} · ${chosen.segmentCounts.totalSegments} segs (XY projection)`));
        svg.append(svgEl('rect', {
          x: (cx0 - sqSize / 2).toFixed(1),
          y: (cy0 - sqSize / 2).toFixed(1),
          width: sqSize,
          height: sqSize,
          fill: '#fbfdfc',
          stroke: '#647c78',
          'stroke-dasharray': '4 3',
          'stroke-width': '1.2',
        }));

        const kindColor = { 0: '#b84a55', 1: '#2b6b94', 2: '#267b72' };
        const drawOrder = [2, 1, 0];
        for (const k of drawOrder) {
          for (const seg of chosen.previewSegmentsMm) {
            if (seg[7] !== k) continue;
            const [x0, y0, , x1, y1, , rMm] = seg;
            const sw = Math.max(1.0, Math.min(4.8, rMm * 14));
            const attrs = {
              x1: px(x0).toFixed(1),
              y1: py(y0).toFixed(1),
              x2: px(x1).toFixed(1),
              y2: py(y1).toFixed(1),
              stroke: kindColor[k],
              'stroke-width': sw.toFixed(2),
              'stroke-opacity': k === 2 ? '0.82' : '0.92',
              'stroke-linecap': 'round',
            };
            if (k === 2) attrs['stroke-dasharray'] = '3 2';
            svg.append(svgEl('line', attrs));
          }
        }

        // Dynamic inlet & outlet markers derived from preview segment boundary endpoints
        const { inlet, outlet } = findInletOutletCoords(chosen.previewSegmentsMm, half);
        svg.append(svgEl('circle', { cx: px(inlet.x).toFixed(1), cy: py(inlet.y).toFixed(1), r: '4.5', fill: '#b84a55', stroke: '#ffffff', 'stroke-width': '1.2' }));
        svg.append(svgEl('text', { x: (cx0 - sqSize / 2 - 8).toFixed(1), y: (py(inlet.y) + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, 'font-weight': '600', fill: '#b84a55' }, 'Inlet'));
        svg.append(svgEl('circle', { cx: px(outlet.x).toFixed(1), cy: py(outlet.y).toFixed(1), r: '4.5', fill: '#2b6b94', stroke: '#ffffff', 'stroke-width': '1.2' }));
        svg.append(svgEl('text', { x: (cx0 + sqSize / 2 + 8).toFixed(1), y: (py(outlet.y) + 3).toFixed(1), 'text-anchor': 'start', 'font-size': 9, 'font-weight': '600', fill: '#2b6b94' }, 'Outlet'));

        // Compact legend safely in left margin (distinct solid vs dashed line for anastomosis)
        const legRows = [
          { y: 54, color: '#b84a55', dash: null, label: `Arterial (${chosen.segmentCounts.arterialSegments})` },
          { y: 70, color: '#2b6b94', dash: null, label: `Venous (${chosen.segmentCounts.venousSegments})` },
          { y: 86, color: '#267b72', dash: '3 2', label: `Anast. (${chosen.segmentCounts.anastomosisSegments})` },
        ];
        for (const lr of legRows) {
          const lineAttrs = { x1: 16, y1: lr.y - 3, x2: 30, y2: lr.y - 3, stroke: lr.color, 'stroke-width': '2.5', 'stroke-linecap': 'round' };
          if (lr.dash) lineAttrs['stroke-dasharray'] = lr.dash;
          svg.append(svgEl('line', lineAttrs));
          svg.append(svgEl('text', { x: 35, y: lr.y, 'font-size': 9, fill: '#28494e' }, lr.label));
        }

        // 1 mm scale bar in bottom-left margin & box span in bottom-right margin
        svg.append(svgEl('line', { x1: 16, y1: 186, x2: (16 + scale).toFixed(1), y2: 186, stroke: '#173f46', 'stroke-width': '2.4' }));
        svg.append(svgEl('text', { x: 16, y: 178, 'font-size': 9, fill: '#173f46' }, '1 mm'));
        svg.append(svgEl('text', { x: 424, y: 186, 'text-anchor': 'end', 'font-size': 9, fill: '#35595d' }, `${boxW.toFixed(1)} mm cube`));
        svg.setAttribute('aria-label', `${chosen.label}: XY projection of ${chosen.segmentCounts.totalSegments} vascular segments (${chosen.segmentCounts.arterialSegments} arterial, ${chosen.segmentCounts.venousSegments} venous, ${chosen.segmentCounts.anastomosisSegments} dashed anastomosis) inside ${boxW.toFixed(1)} mm box.`);
      }

      const noteEl = $('gpu-svv-note');
      if (noteEl) {
        const raw = chosen.rawGeometry;
        const eq = chosen.equalVolumeScaledGeometry;
        const rawK = raw.kirchhoffAt250UlMin;
        const rawHydraulics = rawK.graphPercolates
          ? `max shear ${rawK.maxWallShearDynCm2.toFixed(1)} dyn/cm², ΔP ${rawK.pressureDropPa.toFixed(1)} Pa`
          : `non-percolating (${rawK.nodeCount}N / ${rawK.edgeCount}E)`;
        const eqK = eq.kirchhoffAt250UlMin;
        const eqShearRel = eqK.shearWithin10DynCap ? 'within' : 'exceeds';
        noteEl.textContent = `Raw unmodified svVascularize radii (${chosen.id}): volume ${raw.totalVolumeMm3.toFixed(5)} mm³ (${raw.lumenVolumePercent.toFixed(3)}%), radii ${raw.radiusMinMedianMaxUm.join(' / ')} µm (min/med/max), ${rawHydraulics}. Uniformly scaled ×${eq.radiusScaleFactor.toFixed(4)} to match Track 3.2 equal volume (${eq.totalVolumeMm3.toFixed(2)} mm³ = ${eq.lumenVolumePercent.toFixed(1)}%): radii ${eq.radiusMinMedianMaxUm.join(' / ')} µm, max shear ${eqK.maxWallShearDynCm2.toFixed(3)} dyn/cm² (${eqShearRel} ${fairSpec.shearCeilingDynCm2} cap), ΔP ${eqK.pressureDropPa.toFixed(2)} Pa. Synthetic in-silico comparison only; not biological validation.`;
      }
    }

    const s64 = chosen.advectivePdeScore64;
    const canvas = $('gpu-svv-canvas');
    if (canvas) {
      const sliceValues = decodeBase64Slice17(outerBc === 'sealed' ? s64.sealedSliceB64 : s64.bathedSliceB64);
      // Flip rows (j -> 16 - j) so canvas matches SVG's +y up Cartesian orientation
      const flipped = flipSlice17Y(sliceValues, s64.channelMaskBits17);
      drawConcCanvas(canvas, flipped.values, 17, 17, {
        maskBits: flipped.maskBits,
        widthMm: fairSpec.constructWidthMm,
      });
      const hypPct = (outerBc === 'sealed' ? s64.sealedHypoxicFractionBelow010 : s64.bathedHypoxicFractionBelow010) * 100;
      canvas.setAttribute('aria-label', `${chosen.id} 64-cubed advective O2 slice (${outerBc} outer walls): ${hypPct.toFixed(2)}% tissue below 10% C0.`);
    }
    if ($('gpu-svv-slice-caption')) {
      $('gpu-svv-slice-caption').textContent = `64³ advective O₂ slice (${outerBc}) · ${fairSpec.constructWidthMm.toFixed(1)} mm box · dark outlines = lumens`;
    }

    renderSvvTable();
  }

  listen($('gpu-pde-case'), 'change', renderPdeCase);
  listen($('gpu-pde-outer-bc'), 'change', renderPdeCase);
  listen($('gpu-pde-flow'), 'input', renderPdeCase);
  listen($('gpu-pde-flow'), 'change', renderPdeCase);
  listen($('gpu-topo-select'), 'change', renderTopology);
  listen($('gpu-topo-overlay-toggle'), 'change', renderTopology);
  listen($('gpu-mc-ink'), 'change', () => renderMonteCarloPhase({ restoreFocus: false }));
  listen($('gpu-mc-density'), 'change', () => renderMonteCarloPhase({ restoreFocus: false }));
  listen($('gpu-mc-threshold'), 'change', () => renderMonteCarloPhase({ restoreFocus: false }));
  listen($('gpu-surrogate-compare'), 'change', renderSurrogateComparison);
  listen($('gpu-surrogate-km'), 'input', renderSurrogateComparison);
  listen($('gpu-surrogate-axis'), 'change', renderSurrogateComparison);
  listen($('gpu-svv-case'), 'change', () => renderSvvBenchmark());
  listen($('gpu-svv-outer-bc'), 'change', () => renderSvvBenchmark());

  setStatus('Loading provenance-hashed offline Colab GPU fixtures…');
  const signal = abortController?.signal;
  const corePromise = Promise.resolve().then(() => loader({ signal }));
  const extPromise = typeof externalLoader === 'function'
    ? Promise.resolve().then(() => externalLoader({ signal }))
    : Promise.resolve(null);
  // Prevent unhandled rejection warnings if core fails before ext settles
  extPromise.catch(() => {});

  const coreHandled = corePromise.then(loaded => {
    if (disposed) return null;
    data = loaded;
    coreLoadState = 'ready';
    populateControls();
    renderPdeConvergenceTable();
    renderVerificationTable();
    renderPdeCase();
    renderTopology();
    renderMonteCarloPhase();
    renderSurrogateComparison();
    const gpuName = data.pdeAtlas.compute?.gpuName || 'Colab GPU';
    const checkKeys = [
      'check1_poiseuille_stokes', 'check2_krogh_axial_drop', 'check3_fast_flow_vs_always_full',
      'check4_independent_flux_conservation', 'check5_gpu_vs_cpu_48',
      'check6_grid_convergence_summary', 'check7_flow_sensitivity_vs_grid_error',
    ];
    const passedChecks = checkKeys.filter(key => data.pdeAtlas.verificationBattery?.[key]?.passed === true).length;
    setStatus(`Loaded 4 verified offline GPU fixtures (${(data.manifest.totalBytes / 1024).toFixed(1)} KiB total, ${gpuName}; ${passedChecks}/${checkKeys.length} verification checks passed; JS↔GPU parity <= ${data.pdeAtlas.jsParityCheck.maxAbsCenterDiff}). Synthetic in-silico reference studies only.`);
    // Do not wait for the optional external benchmark before notifying core-fixture consumers
    onLoaded(data);
    return data;
  }).catch(error => {
    coreLoadState = 'error';
    abortController?.abort?.();
    if (!disposed) {
      setStatus(`Offline GPU reference studies unavailable (${error.message}). Live browser solvers remain unaffected.`);
      externalLoadState = 'unavailable';
      setSvvUnavailable('Outside-tool svVascularize benchmark unavailable because core Track 3.2 fixtures failed to load.');
    }
    return null;
  });

  const ready = Promise.allSettled([coreHandled, extPromise]).then(([, extOutcome]) => {
    if (disposed || !data) return data;
    if (typeof externalLoader !== 'function') {
      externalLoadState = 'disabled';
      setSvvUnavailable('Outside-tool SimVascular/svVascularize benchmark loader is not configured in this context.');
      return data;
    }
    if (extOutcome.status === 'rejected') {
      externalLoadState = 'unavailable';
      setSvvUnavailable(`Outside-tool svVascularize benchmark unavailable (${extOutcome.reason?.message || 'load failed'}). The 4 main GPU studies remain active.`);
      return data;
    }
    if (!extOutcome.value) {
      externalLoadState = 'unavailable';
      setSvvUnavailable('Outside-tool svVascularize benchmark unavailable (empty fixture). The 4 main GPU studies remain active.');
      return data;
    }
    try {
      const validated = validateExternalVascularBenchmark(extOutcome.value);
      externalData = validated;
      externalLoadState = 'ready';
      renderSvvBenchmark({ forceCaseRedraw: true });
      const svvStatus = $('gpu-svv-status');
      if (svvStatus) {
        const spec = validated.fairComparisonSpec;
        svvStatus.textContent = `Loaded ${validated.tool.name} v${validated.tool.version} benchmark (${validated.cases.length} connected arterial–venous forests on ${validated.compute.gpuName}; fair ${spec.targetVolumeMm3.toFixed(2)} mm³ / ${spec.targetFlowUlPerMin} µL/min comparison against Track 3.2). Synthetic in-silico comparison only.`;
      }
    } catch (validationErr) {
      externalLoadState = 'unavailable';
      setSvvUnavailable(`Outside-tool svVascularize benchmark rejected (${validationErr.message}). The 4 main GPU studies remain active.`);
    }
    return data;
  });

  return {
    ready,
    getData: () => data,
    getExternalData: () => externalData,
    getConvergenceReference: spec => (data ? lookupConvergenceReference(data.pdeAtlas, spec) : null),
    getActiveOverlayEdges: () => activeOverlayEdges,
    refreshSurrogateComparison: () => renderSurrogateComparison(),
    refreshFlowDrive: () => renderTopology(),
    diagnostics: () => ({
      loaded: Boolean(data),
      coreStatus: coreLoadState,
      externalLoaded: Boolean(externalData),
      externalStatus: externalLoadState,
      externalCaseCount: externalData?.cases?.length ?? 0,
      overlayActive: Boolean(activeOverlayEdges),
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      abortController?.abort?.();
      clearPhaseListeners();
      for (const remove of listeners.splice(0)) remove();
      if (activeOverlayEdges) {
        activeOverlayEdges = null;
        onOverlayTopologyChange(null);
      }
    },
  };
}
