// Pure-ESM accessible UI controller for the Offline GPU Reference Studies (Colab) panel.
// Strictly textContent / SVG-DOM rendering (zero raw HTML string injection), same-origin JSON fetches only,
// zero scenario mutation, live PCG remains default, full dispose() lifecycle cleanup.
import {
  loadGpuStudies,
  lookupConvergenceReference,
  evaluateTopologyPreset,
  lookupPhaseSlice,
  lookupPhaseCell,
} from './gpu-studies.js';
import { compareSurrogateToPcg } from './gpu-surrogate.js';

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

function drawConcCanvas(canvas, values, width, height) {
  if (!canvas?.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width || 180;
  const ch = canvas.height || 180;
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

export function createGpuStudiesUI({
  elements: $,
  loader = loadGpuStudies,
  getPcgSnapshot = () => ({ snapshot: null, reason: 'No solved box field yet.' }),
  getFlowDrive = () => 0.6,
  onOverlayTopologyChange = () => {},
  onLoaded = () => {},
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('GPU studies UI requires an elements lookup');
  let disposed = false;
  let data = null;
  let selectedPhaseCell = { di: 4, qi: 3 };
  let activeOverlayEdges = null;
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

  function renderPdeCase() {
    if (disposed || !data) return;
    const select = $('gpu-pde-case');
    const cases = data.pdeAtlas.coupledNonlinearAtlas.cases;
    const chosen = cases.find(c => c.id === select?.value) ?? cases[0];
    if (!chosen) return;
    const canvas = $('gpu-pde-canvas');
    if (canvas) {
      drawConcCanvas(canvas, chosen.midSliceZ17, 17, 17);
      canvas.setAttribute(
        'aria-label',
        `${chosen.label}: 128-cubed coupled perfusion and Michaelis-Menten mid-plane slice (downsampled 17x17). Mean c/C0 ${chosen.tissueMeanConcentration}, hypoxic fraction below 0.10 is ${(chosen.hypoxicFractionBelow010 * 100).toFixed(1)}%. Synthetic offline GPU study.`,
      );
    }
    const tbody = $('gpu-pde-metrics');
    if (tbody) {
      tbody.replaceChildren(
        kvRow('Grid / Kinetics', `${chosen.grid}³ · Da=${chosen.da}, Km=${chosen.km}, Pe=${chosen.pe}`),
        kvRow('Scaffold / Tissue tag', `${chosen.scaffoldMethodId}${chosen.tissueTargetId ? ` × ${chosen.tissueTargetId}` : ' (baseline)'}`),
        kvRow('Lumen volume fraction', `${(chosen.lumenVolumeFraction * 100).toFixed(2)}%`),
        kvRow('Tissue mean / min c/C₀', `${chosen.tissueMeanConcentration.toFixed(4)} / ${chosen.tissueMinConcentration.toFixed(4)}`),
        kvRow('Hypoxic fraction (<0.10 / <0.05)', `${(chosen.hypoxicFractionBelow010 * 100).toFixed(2)}% / ${(chosen.hypoxicFractionBelow005 * 100).toFixed(2)}%`),
        kvRow('Center c/C₀ (MM vs linear Δ)', `${chosen.centerConcentration.toFixed(4)} (Δ ${chosen.linearVsMmCenterDelta >= 0 ? '+' : ''}${chosen.linearVsMmCenterDelta.toFixed(4)})`),
        kvRow('Residual ∞ / solver balance check', `${chosen.residualInfinity.toExponential(2)} / ${chosen.fluxBalanceRelError.toExponential(2)} (includes lumen pin)`),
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
    const toggle = $('gpu-topo-overlay-toggle');
    activeOverlayEdges = toggle?.checked ? overlayEdges : null;
    onOverlayTopologyChange(activeOverlayEdges);

    // 1. Render network SVG (X-Z projection with Y tint/offset)
    const svg = $('gpu-topo-svg');
    if (svg) {
      svg.replaceChildren();
      const byId = new Map(scaledNetwork.nodes.map(n => [n.id, n]));
      const flowByEdge = new Map(solved.edgeFlows.map(e => [e.id, Math.abs(e.flow)]));
      const maxFlow = Math.max(1e-9, ...flowByEdge.values());
      const pressureByNode = new Map(solved.nodePressures.map(p => [p.id, p.pressure]));
      const maxP = Math.max(1e-9, ...pressureByNode.values());

      const proj = pos => [
        220 + pos[0] * 102,
        104 + pos[2] * 78 - pos[1] * 28,
      ];

      for (const edge of scaledNetwork.edges) {
        const a = proj(byId.get(edge.from).position);
        const b = proj(byId.get(edge.to).position);
        const fNorm = (flowByEdge.get(edge.id) ?? 0) / maxFlow;
        svg.append(svgEl('line', {
          x1: a[0].toFixed(1),
          y1: a[1].toFixed(1),
          x2: b[0].toFixed(1),
          y2: b[1].toFixed(1),
          stroke: '#1d6f67',
          'stroke-opacity': (0.32 + 0.68 * fNorm).toFixed(2),
          'stroke-width': (1.2 + 3.4 * fNorm).toFixed(2),
          'stroke-linecap': 'round',
        }));
      }
      for (const node of scaledNetwork.nodes) {
        const [cx, cy] = proj(node.position);
        const pNorm = Math.max(0, Math.min(1, (pressureByNode.get(node.id) ?? 0) / maxP));
        const fill = node.boundaryPressure !== undefined
          ? (node.boundaryPressure > 0 ? '#b83b5e' : '#264653')
          : `rgb(${Math.round(38 + 165 * pNorm)},${Math.round(123 - 30 * pNorm)},${Math.round(114 - 45 * pNorm)})`;
        svg.append(svgEl('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: node.boundaryPressure !== undefined ? '5' : '3.2',
          fill,
          stroke: '#ffffff',
          'stroke-width': '1',
        }));
      }
      svg.append(svgEl('text', { x: 10, y: 16, 'font-size': 11, fill: '#28494e' }, `${preset.nodeCount} nodes · ${preset.edgeCount} edges · X–Z schematic (live solveFlowNetwork)`));
      svg.append(svgEl('text', { x: 10, y: 192, 'font-size': 10, fill: '#4e6c70' }, 'Red = inlet P anchor · Slate = outlet P=0 · Width ∝ |edge flow|'));
    }

    // 2. Render optimization history SVG
    const traceSvg = $('gpu-topo-trace-svg');
    if (traceSvg) {
      traceSvg.replaceChildren();
      const trace = preset.optimizationTrace;
      traceSvg.append(svgEl('path', { d: 'M36 16V96H364', fill: 'none', stroke: '#9ab0aa' }));
      if (trace.length >= 2) {
        const maxIter = Math.max(1, trace[trace.length - 1].iter);
        const pts = trace.map(pt => {
          const x = 36 + (pt.iter / maxIter) * 322;
          const y = 96 - Math.max(0, Math.min(1, pt.hypoxicVoxelFraction)) * 76;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        traceSvg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#1d6f67', 'stroke-width': '2.5' }));
        for (const pt of trace) {
          const x = 36 + (pt.iter / maxIter) * 322;
          const y = 96 - Math.max(0, Math.min(1, pt.hypoxicVoxelFraction)) * 76;
          traceSvg.append(svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: '2.8', fill: '#173f46' }));
        }
      } else {
        const y = 96 - Math.max(0, Math.min(1, trace[0].hypoxicVoxelFraction)) * 76;
        traceSvg.append(svgEl('line', { x1: 36, y1: y.toFixed(1), x2: 358, y2: y.toFixed(1), stroke: '#8c6d46', 'stroke-dasharray': '4 3', 'stroke-width': '2' }));
      }
      traceSvg.append(svgEl('text', { x: 40, y: 14, 'font-size': 10, fill: '#28494e' }, 'Hypoxic voxel proxy vs. adjoint step'));
      traceSvg.append(svgEl('text', { x: 4, y: 22, 'font-size': 9, fill: '#4e6c70' }, '100%'));
      traceSvg.append(svgEl('text', { x: 14, y: 98, 'font-size': 9, fill: '#4e6c70' }, '0%'));
      traceSvg.append(svgEl('text', { x: 36, y: 112, 'font-size': 9, fill: '#4e6c70' }, 'step 0'));
      traceSvg.append(svgEl('text', { x: 320, y: 112, 'font-size': 9, fill: '#4e6c70' }, `step ${trace[trace.length - 1].iter}`));
    }

    const tbody = $('gpu-topo-metrics');
    if (tbody) {
      const init = preset.initialMetrics;
      const fin = preset.finalMetrics;
      tbody.replaceChildren(
        kvRow('Topology / Mode', `${preset.family} (${preset.optimized ? 'adjoint-optimized' : 'unoptimized baseline'})`),
        kvRow('Live browser solveFlowNetwork', `${solved.status} · max residual ${solved.maxInteriorResidual.toExponential(2)} · balance ${solved.globalBalanceError.toExponential(2)}`),
        kvRow('Graph size (<=64N / <=128E)', `${preset.nodeCount} nodes · ${preset.edgeCount} edges · drive ${drive.toFixed(2)}`),
        kvRow('Hypoxic voxel proxy (init → opt)', `${(init.hypoxicVoxelFraction * 100).toFixed(1)}% → ${(fin.hypoxicVoxelFraction * 100).toFixed(1)}%`),
        kvRow('Mean O₂ supply proxy (init → opt)', `${init.meanOxygenProxy.toFixed(3)} → ${fin.meanOxygenProxy.toFixed(3)}`),
        kvRow('Max wall-shear proxy (init → opt)', `${init.maxWallShearProxy.toFixed(3)} → ${fin.maxWallShearProxy.toFixed(3)}`),
      );
    }
  }

  function renderPhaseReadout(slice, di, qi) {
    const tbody = $('gpu-mc-readout');
    if (!tbody || !data || !slice) return;
    const cell = lookupPhaseCell(slice, di, qi);
    if (!cell) return;
    const dUm = data.monteCarloAtlas.axes.diameterUm[di];
    const qMm3 = data.monteCarloAtlas.axes.flowMm3PerS[qi];
    const regimes = data.monteCarloAtlas.regimes;
    const dominant = regimes[cell.dominant];
    const regimeLabel = (r, idx) => (idx === 2 ? `${r.label} (never reached in this map)` : r.label);
    tbody.replaceChildren(
      kvRow('Selected cell', `Nozzle ${dUm} µm × Flow ${qMm3} mm³/s (${data.monteCarloAtlas.drawsPerCell} GPU draws)`),
      kvRow('Dominant idealized regime', `${regimeLabel(dominant, cell.dominant)} (${(cell.p[cell.dominant] * 100).toFixed(1)}%)`),
      kvRow('Regime probabilities', regimes.map((r, idx) => `${REGIME_SHORT[idx]} ${(cell.p[idx] * 100).toFixed(0)}%${idx === 2 ? ' (never reached)' : ''}`).join(' · ')),
      kvRow('Stiff 4 Pa·s shear p05/p50/p95 (Pa)', `${cell.shearStiffPa[0]} / ${cell.shearStiffPa[1]} / ${cell.shearStiffPa[2]}`),
      kvRow('Cellink fit shear p05/p50/p95 (Pa)', `${cell.shearCellinkPa[0]} / ${cell.shearCellinkPa[1]} / ${cell.shearCellinkPa[2]}`),
      kvRow('Krogh diffusion reach p05/p50/p95 (µm)', `${cell.reachUm[0]} / ${cell.reachUm[1]} / ${cell.reachUm[2]}`),
    );
  }

  function renderMonteCarloPhase({ restoreFocus = false } = {}) {
    if (disposed || !data) return;
    clearPhaseListeners();
    const select = $('gpu-mc-slice');
    const slice = lookupPhaseSlice(data.monteCarloAtlas, select?.value);
    const svg = $('gpu-mc-svg');
    if (!svg || !slice) return;
    svg.replaceChildren();

    const ds = data.monteCarloAtlas.axes.diameterUm;
    const qs = data.monteCarloAtlas.axes.flowMm3PerS;
    const cols = ds.length;
    const rows = qs.length;
    const padL = 62, padT = 26, cellW = 44, cellH = 30;
    const cellMap = new Map();

    svg.append(svgEl('text', { x: 12, y: 15, 'font-size': 10, fill: '#173f46', 'font-weight': '600' }, `${slice.label} · ${data.monteCarloAtlas.totalDraws.toLocaleString()} GPU draws`));

    for (let qi = 0; qi < rows; qi++) {
      const y = padT + (rows - 1 - qi) * cellH;
      svg.append(svgEl('text', { x: padL - 6, y: y + 19, 'text-anchor': 'end', 'font-size': 10, fill: '#35595d' }, `${qs[qi]}`));
      for (let di = 0; di < cols; di++) {
        const x = padL + di * cellW;
        const cell = lookupPhaseCell(slice, di, qi);
        const isSel = selectedPhaseCell.di === di && selectedPhaseCell.qi === qi;
        const g = svgEl('g', {
          tabindex: isSel ? '0' : '-1',
          role: 'button',
          'aria-pressed': isSel ? 'true' : 'false',
          'aria-label': `Nozzle ${ds[di]} micrometers, flow ${qs[qi]} mm3/s: ${data.monteCarloAtlas.regimes[cell.dominant].label} (${Math.round(cell.p[cell.dominant] * 100)}%)`,
        });
        g.append(svgEl('rect', {
          x: x + 1,
          y: y + 1,
          width: cellW - 2,
          height: cellH - 2,
          rx: 3,
          fill: REGIME_FILLS[cell.dominant] ?? '#eef4f2',
          stroke: isSel ? '#153c43' : '#ffffff',
          'stroke-width': isSel ? '2.2' : '1',
        }));
        g.append(svgEl('text', {
          x: x + cellW / 2,
          y: y + 13,
          'text-anchor': 'middle',
          'font-size': 9,
          'font-weight': '600',
          fill: '#153c43',
        }, REGIME_SHORT[cell.dominant]));
        g.append(svgEl('text', {
          x: x + cellW / 2,
          y: y + 24,
          'text-anchor': 'middle',
          'font-size': 8.5,
          fill: '#35595d',
        }, `${Math.round(cell.p[cell.dominant] * 100)}%`));

        const activate = ({ keepFocus = false } = {}) => {
          selectedPhaseCell = { di, qi };
          renderMonteCarloPhase({ restoreFocus: keepFocus });
        };
        listenPhase(g, 'click', () => { if (!disposed) activate({ keepFocus: false }); });
        listenPhase(g, 'keydown', event => {
          if (disposed) return;
          const focusTo = (ndi, nqi) => cellMap.get(`${ndi}:${nqi}`)?.focus?.();
          if (event.key === 'Enter') { event.preventDefault?.(); activate({ keepFocus: true }); }
          else if (event.key === ' ') { event.preventDefault?.(); }
          else if (event.key === 'ArrowRight') { event.preventDefault?.(); focusTo((di + 1) % cols, qi); }
          else if (event.key === 'ArrowLeft') { event.preventDefault?.(); focusTo((di - 1 + cols) % cols, qi); }
          else if (event.key === 'ArrowUp') { event.preventDefault?.(); focusTo(di, (qi + 1) % rows); }
          else if (event.key === 'ArrowDown') { event.preventDefault?.(); focusTo(di, (qi - 1 + rows) % rows); }
          else if (event.key === 'Home') { event.preventDefault?.(); focusTo(0, qi); }
          else if (event.key === 'End') { event.preventDefault?.(); focusTo(cols - 1, qi); }
        });
        listenPhase(g, 'keyup', event => {
          if (!disposed && event.key === ' ') activate({ keepFocus: true });
        });
        cellMap.set(`${di}:${qi}`, g);
        svg.append(g);
      }
    }

    for (let di = 0; di < cols; di++) {
      svg.append(svgEl('text', {
        x: padL + di * cellW + cellW / 2,
        y: padT + rows * cellH + 15,
        'text-anchor': 'middle',
        'font-size': 9.5,
        fill: '#35595d',
      }, `${ds[di]}`));
    }
    svg.append(svgEl('text', { x: padL + (cols * cellW) / 2, y: padT + rows * cellH + 30, 'text-anchor': 'middle', 'font-size': 10, fill: '#173f46' }, 'Nozzle inner diameter (µm)'));
    svg.append(svgEl('text', { x: 14, y: padT + (rows * cellH) / 2, transform: `rotate(-90 14 ${padT + (rows * cellH) / 2})`, 'text-anchor': 'middle', 'font-size': 10, fill: '#173f46' }, 'Flow (mm³/s)'));

    renderPhaseReadout(slice, selectedPhaseCell.di, selectedPhaseCell.qi);
    if (restoreFocus) cellMap.get(`${selectedPhaseCell.di}:${selectedPhaseCell.qi}`)?.focus?.();
  }

  function renderSurrogateComparison() {
    if (disposed || !data) return;
    const enabled = Boolean($('gpu-surrogate-compare')?.checked);
    const wrap = $('gpu-surrogate-panels');
    const note = $('gpu-surrogate-status');
    const kmInput = $('gpu-surrogate-km');
    const kmVal = Number(kmInput?.value ?? 0);
    const kmOut = $('gpu-surrogate-km-value');
    if (kmOut) kmOut.textContent = kmVal <= 0 ? '0 (exact linear box-oxygen)' : kmVal.toFixed(2);

    if (!enabled) {
      if (wrap) wrap.hidden = true;
      if (note) note.textContent = 'Live inspectable PCG remains active by default. Enable the comparison toggle to evaluate the compact pure-JS GPU surrogate side by side.';
      return;
    }
    if (wrap) wrap.hidden = false;
    const { snapshot, reason } = getPcgSnapshot() ?? {};
    if (!snapshot) {
      if (note) note.textContent = `Awaiting solved 3D box field: ${reason || 'Solve the normalized box above first.'}`;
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
      pdeSel.replaceChildren(...data.pdeAtlas.coupledNonlinearAtlas.cases.map(c => {
        const opt = el('option', c.label);
        opt.value = c.id;
        return opt;
      }));
    }
    const topoSel = $('gpu-topo-select');
    if (topoSel) {
      topoSel.replaceChildren(...data.vascularTopologies.presets.map(p => {
        const opt = el('option', p.label);
        opt.value = p.id;
        return opt;
      }));
      // Default to murray-bifurcation-tree if present so user sees an optimized topology right away
      if (data.vascularTopologies.presets.some(p => p.id === 'murray-bifurcation-tree')) {
        topoSel.value = 'murray-bifurcation-tree';
      }
    }
    const mcSel = $('gpu-mc-slice');
    if (mcSel) {
      mcSel.replaceChildren(...data.monteCarloAtlas.slices.map(s => {
        const opt = el('option', s.label);
        opt.value = s.id;
        return opt;
      }));
      if (data.monteCarloAtlas.slices.some(s => s.id === 'baseline-demand')) {
        mcSel.value = 'baseline-demand';
      }
    }
  }

  listen($('gpu-pde-case'), 'change', renderPdeCase);
  listen($('gpu-topo-select'), 'change', renderTopology);
  listen($('gpu-topo-overlay-toggle'), 'change', renderTopology);
  listen($('gpu-mc-slice'), 'change', () => renderMonteCarloPhase({ restoreFocus: false }));
  listen($('gpu-surrogate-compare'), 'change', renderSurrogateComparison);
  listen($('gpu-surrogate-km'), 'input', renderSurrogateComparison);
  listen($('gpu-surrogate-axis'), 'change', renderSurrogateComparison);

  setStatus('Loading provenance-hashed offline Colab GPU fixtures…');
  const ready = Promise.resolve()
    .then(() => loader())
    .then(loaded => {
      if (disposed) return null;
      data = loaded;
      populateControls();
      renderPdeConvergenceTable();
      renderPdeCase();
      renderTopology();
      renderMonteCarloPhase();
      renderSurrogateComparison();
      const gpuName = data.pdeAtlas.compute?.gpuName || 'Colab GPU';
      setStatus(`Loaded 4 verified offline GPU fixtures (${(data.manifest.totalBytes / 1024).toFixed(1)} KiB total, ${gpuName}; JS↔GPU parity <= ${data.pdeAtlas.jsParityCheck.maxAbsCenterDiff}). Synthetic in-silico reference studies only.`);
      onLoaded(data);
      return data;
    })
    .catch(error => {
      if (!disposed) setStatus(`Offline GPU reference studies unavailable (${error.message}). Live browser solvers remain unaffected.`);
      return null;
    });

  return {
    ready,
    getData: () => data,
    getConvergenceReference: spec => (data ? lookupConvergenceReference(data.pdeAtlas, spec) : null),
    getActiveOverlayEdges: () => activeOverlayEdges,
    refreshSurrogateComparison: () => renderSurrogateComparison(),
    refreshFlowDrive: () => renderTopology(),
    dispose() {
      if (disposed) return;
      disposed = true;
      clearPhaseListeners();
      for (const remove of listeners.splice(0)) remove();
      if (activeOverlayEdges) {
        activeOverlayEdges = null;
        onOverlayTopologyChange(null);
      }
    },
  };
}
