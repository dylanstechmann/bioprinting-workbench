// Pure browser ESM UI controller for the pre-registered 3-experiment literature
// comparison suite (SWIFT 2019, Carroll 2021, Magliaro 2019).
// Runs off the main thread on its own dedicated disposable worker (falling back
// synchronously only when Web Workers are unavailable), caches once, and surfaces
// both hits and misses equally without post-hoc parameter fitting.
// Strictly DOM APIs / textContent / createElementNS (browser-safe ESM only).
import { formatDuration } from './unit-bridge.js';
import { runExperimentBenchmarks } from './experiment-benchmarks.js';
import { createAnalysisClient } from './analysis-client.js';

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

function statusBadge(hit) {
  return el('span', hit ? 'HIT' : 'MISS', hit ? 'unit-badge unit-badge-hit' : 'unit-badge unit-badge-miss');
}

function drawShapeMarker(svg, shape, cx, cy, color) {
  if (shape === 'square') {
    svg.append(svgEl('rect', {
      x: (cx - 2.8).toFixed(1),
      y: (cy - 2.8).toFixed(1),
      width: '5.6',
      height: '5.6',
      fill: '#ffffff',
      stroke: color,
      'stroke-width': '1.6',
    }));
  } else if (shape === 'triangle') {
    const pts = `${cx.toFixed(1)},${(cy - 3.6).toFixed(1)} ${(cx - 3.4).toFixed(1)},${(cy + 2.8).toFixed(1)} ${(cx + 3.4).toFixed(1)},${(cy + 2.8).toFixed(1)}`;
    svg.append(svgEl('polygon', {
      points: pts,
      fill: '#ffffff',
      stroke: color,
      'stroke-width': '1.5',
    }));
  } else {
    svg.append(svgEl('circle', {
      cx: cx.toFixed(1),
      cy: cy.toFixed(1),
      r: '3.1',
      fill: '#ffffff',
      stroke: color,
      'stroke-width': '1.6',
    }));
  }
}

export function createExperimentBenchmarksUI({
  elements: $,
  clientFactory = createAnalysisClient,
  allowSyncFallback = typeof globalThis.Worker === 'undefined',
  scheduleOnInit = false,
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('Experiment benchmarks UI requires an elements lookup');

  let disposed = false;
  let cachedBenchmarks = null;
  let status = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
  let executionMode = null; // 'worker' | 'sync-fallback' | null
  let lastError = null;
  let inFlightPromise = null;
  let workerClient = null;
  let idleHandle = null;
  let idleUsesRic = false;
  const listeners = [];
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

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

    svg.append(svgEl('text', { x: padL, y: 22, 'font-size': 10, 'font-weight': '600', fill: '#173f46' }, 'Base Θ(t) = c/C₀: solid PDE vs. digitized Fig. 3 (distinct shapes)'));
    const seriesStyle = {
      'hepg2-0.5m-table2': { color: '#2b6b94', shape: 'circle', label: '0.5M (○)', x: 52 },
      'hepg2-1.0m-table2': { color: '#267b72', shape: 'square', label: '1.0M (□)', x: 132 },
      'hepg2-5.0m-table2': { color: '#8c5a2b', shape: 'triangle', label: '5.0M (△)', x: 212 },
      'hepg2-5.0m-naive-linear': { color: '#b83b5e', shape: null, label: '--- 5.0M naive 10×', x: 294 },
    };
    for (const item of Object.values(seriesStyle)) {
      svg.append(svgEl('text', { x: item.x, y: 36, 'font-size': 8.5, 'font-weight': '600', fill: item.color }, item.label));
    }

    for (const th of [0, 0.5, 1.0]) {
      const y = yAt(th);
      svg.append(svgEl('line', {
        x1: padL, y1: y.toFixed(1), x2: padL + plotW, y2: y.toFixed(1),
        stroke: th === 0 ? AXIS_STROKE : '#e0ebe7', 'stroke-width': th === 0 ? '1.2' : '0.8',
      }));
      svg.append(svgEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, fill: '#35595d' }, th.toFixed(1)));
    }
    svg.append(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: AXIS_STROKE, 'stroke-width': '1.2' }));

    const yBoundary = yAt(0.05);
    svg.append(svgEl('line', {
      x1: padL, y1: yBoundary.toFixed(1), x2: padL + plotW, y2: yBoundary.toFixed(1),
      stroke: AXIS_STROKE, 'stroke-dasharray': '3 3', 'stroke-width': '1',
    }));
    svg.append(svgEl('text', { x: padL + plotW - 4, y: (yBoundary - 4).toFixed(1), 'text-anchor': 'end', 'font-size': 8.5, fill: '#35595d' }, 'Θb = 0.05'));

    for (const run of magliaro.runs) {
      const style = seriesStyle[run.id] || { color: '#173f46', shape: 'circle' };
      const isNaive = run.kind === 'naive-linear-counterfactual';
      const pts = run.timesSec.map((t, i) => `${xAt(t).toFixed(1)},${yAt(run.predictedTheta[i]).toFixed(1)}`).join(' ');
      svg.append(svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: style.color,
        'stroke-width': isNaive ? '2.0' : '2.2',
        'stroke-dasharray': isNaive ? '5 3' : '',
      }));
      if (!isNaive && style.shape) {
        for (let i = 0; i < run.timesSec.length; i++) {
          drawShapeMarker(svg, style.shape, xAt(run.timesSec[i]), yAt(run.observedTheta[i]), style.color);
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
      svg.append(svgEl('text', { x: xAt(tk.t).toFixed(1), y: 190, 'text-anchor': tk.anchor, 'font-size': 9, fill: '#35595d' }, `${tk.t}`));
    }
    svg.append(svgEl('text', { x: (padL + plotW / 2).toFixed(1), y: 204, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#35595d' }, 'Elapsed time (s) · pixel-digitized CC-BY Fig. 3'));
    svg.setAttribute('aria-label', 'Magliaro 2019 transient HepG2 oxygen curves comparing solid 1D PDE curves against pixel-digitized Figure 3 markers (circles 0.5M, squares 1.0M, triangles 5.0M) plus dashed 5.0M naive linear-scaling counterfactual.');
  }

  function populateDom(res) {
    const [swift, carroll, magliaro] = res.benchmarks;

    const retryBtn = $('experiment-benchmarks-retry');
    if (retryBtn) retryBtn.hidden = true;
    const grid = $('experiment-benchmarks-grid');
    if (grid) grid.hidden = false;

    const banner = $('experiment-benchmarks-banner');
    if (banner) {
      banner.textContent = `${res.totals.experiments} published studies · ${res.totals.totalChecks} primary pre-registered checks: ${res.totals.hits} hits, ${res.totals.misses} misses; Carroll ablation & Kₘ sweep shown below — hits and misses reported equally without post-hoc fitting; transport checks only, never biological validation.`;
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
  }

  function ensureBenchmarksRendered() {
    if (disposed) return Promise.resolve(null);
    if (cachedBenchmarks) return Promise.resolve(cachedBenchmarks);
    if (inFlightPromise) return inFlightPromise;

    status = 'loading';
    lastError = null;
    const retryBtn = $('experiment-benchmarks-retry');
    if (retryBtn) retryBtn.hidden = true;
    const banner = $('experiment-benchmarks-banner');
    if (banner) banner.textContent = 'Running pre-registered published experiment benchmarks…';

    const useSync = typeof clientFactory !== 'function' || (clientFactory === createAnalysisClient && allowSyncFallback);
    executionMode = useSync ? 'sync-fallback' : 'worker';

    const runPromise = (async () => {
      try {
        let res;
        if (!useSync) {
          workerClient = clientFactory === createAnalysisClient
            ? createAnalysisClient({ label: 'Experiment benchmarks' })
            : clientFactory();
          try {
            res = await workerClient.request('experiment-benchmarks', {});
          } finally {
            workerClient?.dispose?.();
            workerClient = null;
          }
        } else {
          res = runExperimentBenchmarks();
        }
        if (disposed) return null;
        cachedBenchmarks = res;
        status = 'ready';
        populateDom(res);
        return res;
      } catch (error) {
        if (!disposed) {
          status = 'error';
          lastError = error?.message || 'Unable to compute experiment benchmarks.';
          if (banner) {
            banner.textContent = `Pre-registered experiment benchmarks failed (${executionMode}): ${lastError}`;
          }
          const grid = $('experiment-benchmarks-grid');
          if (grid) grid.hidden = true;
          if (retryBtn) retryBtn.hidden = false;
        }
        return null;
      }
    })();

    inFlightPromise = runPromise;
    runPromise.finally(() => {
      if (inFlightPromise === runPromise) inFlightPromise = null;
    });

    return runPromise;
  }

  function scheduleBenchmarksRender() {
    if (disposed || cachedBenchmarks || inFlightPromise || idleHandle !== null) return;
    if (typeof globalThis.setTimeout === 'function') {
      idleUsesRic = false;
      idleHandle = globalThis.setTimeout(() => {
        idleHandle = null;
        if (!disposed && !cachedBenchmarks && !inFlightPromise) {
          void ensureBenchmarksRendered();
        }
      }, 0);
    } else {
      void ensureBenchmarksRendered();
    }
  }

  listen($('experiment-benchmarks-retry'), 'click', () => {
    if (!disposed) void ensureBenchmarksRendered();
  });

  if (scheduleOnInit) {
    if (typeof globalThis.requestIdleCallback === 'function') {
      idleUsesRic = true;
      idleHandle = globalThis.requestIdleCallback(() => {
        idleHandle = null;
        if (!disposed && !cachedBenchmarks && !inFlightPromise) {
          void ensureBenchmarksRendered();
        }
      }, { timeout: 1500 });
    } else if (typeof globalThis.setTimeout === 'function') {
      idleUsesRic = false;
      idleHandle = globalThis.setTimeout(() => {
        idleHandle = null;
        if (!disposed && !cachedBenchmarks && !inFlightPromise) {
          void ensureBenchmarksRendered();
        }
      }, 250);
    }
  }

  return {
    ensureBenchmarksRendered,
    scheduleBenchmarksRender,
    getBenchmarksCache: () => cachedBenchmarks,
    diagnostics: () => ({
      status,
      mode: executionMode,
      totals: cachedBenchmarks ? { ...cachedBenchmarks.totals } : null,
      error: lastError,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      if (idleHandle !== null) {
        if (idleUsesRic && typeof globalThis.cancelIdleCallback === 'function') {
          globalThis.cancelIdleCallback(idleHandle);
        } else if (typeof globalThis.clearTimeout === 'function') {
          globalThis.clearTimeout(idleHandle);
        }
        idleHandle = null;
      }
      workerClient?.dispose?.();
      workerClient = null;
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
