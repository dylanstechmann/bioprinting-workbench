// UI sub-controller for illustrative 3D Construct Layer Scrubbing and Cut-Plane Field
// Readout + SVG mini-profile. Strictly presentation-only, textContent-only, and never
// mutates scenario controls or canonical scenario bytes.
import {
  summarizeLayerBuild,
  sampleCutPlaneField,
  LAYER_SCRUB_NOTICE,
  CUT_PLANE_FIELD_NOTICE,
} from './layer-cut-readout.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createLayerCutReadoutUI({
  elements: $,
  getParameters,
  getPresentationState,
  getBoxSnapshot = () => ({ snapshot: null, reason: null }),
  getSlabDemand = () => 1,
  onLayerScrubChange = () => {},
  webglAvailable = true,
} = {}) {
  if (typeof $ !== 'function' || typeof getParameters !== 'function' || typeof getPresentationState !== 'function') {
    throw new TypeError('Layer/cut readout UI requires elements, getParameters and getPresentationState');
  }
  let disposed = false;
  let visibleLayers = null; // null = follow all current layers
  const listeners = [];
  const el = (tag, text = '') => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const svgEl = (tag, attrs = {}, text = '') => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text) node.textContent = text;
    return node;
  };
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

  function effectiveLayers(params) {
    if (visibleLayers === null) return params.layers;
    return Math.min(Math.max(1, Math.round(visibleLayers)), params.layers);
  }

  function renderLayerScrub() {
    const params = getParameters();
    const active = effectiveLayers(params);
    const summary = summarizeLayerBuild(params, active);
    const slider = $('presentation-layer-scrub');
    const out = $('presentation-layer-value');
    const readout = $('presentation-layer-readout');
    if (slider) {
      slider.min = '1';
      slider.max = String(summary.totalLayers);
      slider.value = String(summary.visibleLayers);
    }
    if (out) out.textContent = `Layer ${summary.visibleLayers} / ${summary.totalLayers}`;
    if (readout) {
      const modePrefix = webglAvailable ? '' : '3D construct preview unavailable without WebGL; illustrative geometry counts only. ';
      readout.textContent = `${modePrefix}Showing ${summary.visibleLayers} of ${summary.totalLayers} illustrative layers (${summary.visibleFilaments}/${summary.totalFilaments} filaments · active top layer: ${summary.activeLayerOrientation}, ${summary.activeLayerFilaments} filaments at spacing ${summary.spacing.toFixed(2)}). ${LAYER_SCRUB_NOTICE}`;
    }
    return summary;
  }

  function drawProfileSvg(sample) {
    const svg = $('cut-plane-profile-svg');
    if (!svg) return;
    const W = 380, H = 124;
    const x0 = 42, y0 = 16, plotW = 316, plotH = 68;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'img');
    svg.replaceChildren();
    svg.append(svgEl('title', {}, 'Normalized model field mini-profile synced to active cut plane'));

    // Axes frame
    svg.append(svgEl('rect', { x: x0, y: y0, width: plotW, height: plotH, fill: '#f7faf8', stroke: '#c7d8d2', 'stroke-width': 1 }));
    svg.append(svgEl('line', { x1: x0, y1: y0 + plotH / 2, x2: x0 + plotW, y2: y0 + plotH / 2, stroke: '#dce6e2', 'stroke-dasharray': '3 3' }));

    for (const [val, label] of [[1, '1.0'], [0.5, '0.5'], [0, '0.0']]) {
      const ty = y0 + (1 - val) * plotH + 3;
      svg.append(svgEl('text', { x: x0 - 6, y: ty.toFixed(1), 'font-size': 9, 'text-anchor': 'end', fill: '#4f696d' }, label));
    }
    svg.append(svgEl('text', { x: x0, y: 98, 'font-size': 9, 'text-anchor': 'start', fill: '#4f696d' }, '−1.0'));
    svg.append(svgEl('text', { x: (x0 + plotW / 2).toFixed(1), y: 98, 'font-size': 9, 'text-anchor': 'middle', fill: '#4f696d' }, '0.0'));
    svg.append(svgEl('text', { x: (x0 + plotW).toFixed(1), y: 98, 'font-size': 9, 'text-anchor': 'end', fill: '#4f696d' }, '+1.0'));

    const mapX = coord => x0 + ((coord + 1) / 2) * plotW;
    const mapY = val => y0 + (1 - Math.max(-0.15, Math.min(1.05, val))) * plotH;

    let seriesDrawn = 0;
    const footerParts = [];
    if (sample.boxReadout?.status === 'ready') {
      const pts = sample.boxReadout.centerline.map(p => `${mapX(p.coord).toFixed(2)},${mapY(p.value).toFixed(2)}`).join(' ');
      svg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#176c65', 'stroke-width': 2.2 }));
      for (const p of sample.boxReadout.centerline) {
        if (p.value < 0) {
          svg.append(svgEl('circle', { cx: mapX(p.coord).toFixed(2), cy: mapY(p.value).toFixed(2), r: 2.5, fill: '#c04473' }));
        }
      }
      footerParts.push(`Box ${sample.boxReadout.axis}=${sample.boxReadout.coordinate.toFixed(2)} center ${sample.boxReadout.center.toFixed(3)}`);
      seriesDrawn++;
    }
    if (sample.slabReadout?.status === 'ready') {
      const pts = sample.slabReadout.profile.map(p => `${mapX(p.coord).toFixed(2)},${mapY(p.value).toFixed(2)}`).join(' ');
      svg.append(svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: '#9b6428',
        'stroke-width': 1.8,
        'stroke-dasharray': seriesDrawn ? '5 3' : 'none',
      }));
      if (sample.slabReadout.cutDriven && sample.slabReadout.variesAlongCutAxis) {
        const mx = mapX(sample.slabReadout.sampledX);
        const my = mapY(sample.slabReadout.sampledConcentration);
        svg.append(svgEl('line', { x1: mx.toFixed(2), y1: y0, x2: mx.toFixed(2), y2: y0 + plotH, stroke: '#9b6428', 'stroke-dasharray': '2 2', 'stroke-width': 1.2 }));
        svg.append(svgEl('circle', { cx: mx.toFixed(2), cy: my.toFixed(2), r: 4, fill: '#9b6428', stroke: '#fff', 'stroke-width': 1 }));
      }
      footerParts.push(`Slab x=${sample.slabReadout.sampledX.toFixed(2)} c=${sample.slabReadout.sampledConcentration.toFixed(3)}`);
      seriesDrawn++;
    }

    if (!seriesDrawn) {
      const placeholder = webglAvailable
        ? 'Enable box-oxygen-slice or slab-profile overlay'
        : '3D presentation overlays require WebGL';
      svg.append(svgEl('text', {
        x: (x0 + plotW / 2).toFixed(1),
        y: (y0 + plotH / 2 + 3).toFixed(1),
        'font-size': 10,
        'text-anchor': 'middle',
        fill: '#526a65',
      }, placeholder));
      svg.setAttribute(
        'aria-label',
        webglAvailable
          ? 'No active model-field overlay. Enable box-oxygen-slice or slab-profile to inspect normalized field values along the cut plane.'
          : '3D presentation overlays and cut-plane controls require WebGL; inspect numeric slab and 3D box fields in the model panels below.',
      );
      return;
    }

    const summaryText = footerParts.join(' · ');
    svg.append(svgEl('text', { x: x0, y: 116, 'font-size': 9.5, 'text-anchor': 'start', fill: '#183c42' }, summaryText));
    svg.setAttribute('aria-label', `Normalized model-field mini-profile: ${summaryText}. Dimensionless model values only, not tissue measurements.`);
  }

  function renderCutPlaneReadout() {
    const state = getPresentationState();
    const box = getBoxSnapshot();
    const sample = sampleCutPlaneField({
      cutPlane: state?.cutPlane ?? null,
      activeOverlayIds: state?.overlayIds ?? [],
      boxSnapshot: box?.snapshot ?? null,
      slabDemand: getSlabDemand(),
    });
    const container = $('cut-plane-readout');
    if (container) {
      container.replaceChildren();
      const cutLabel = sample.cutPlane
        ? `Cut plane: ${sample.cutPlane.axis} at fraction ${sample.cutPlane.fraction.toFixed(2)} (coord ${(-1 + 2 * sample.cutPlane.fraction).toFixed(2)})`
        : 'Cut plane: off (showing center reference slice when an overlay is active)';
      container.append(el('p', cutLabel));
      if (!webglAvailable && !sample.boxActive && !sample.slabActive) {
        container.append(el('p', '3D presentation overlays and cut-plane controls require WebGL. Inspect numeric 1D slab and 3D normalized-box outputs in the model panels below.'));
      } else if (!sample.boxActive && !sample.slabActive) {
        container.append(el('p', 'Activate box-oxygen-slice or slab-profile above to inspect normalized model values synced to the cut plane.'));
      } else {
        const list = el('ul');
        if (sample.boxReadout) {
          if (sample.boxReadout.status === 'unavailable') {
            list.append(el('li', `box-oxygen-slice: ${sample.boxReadout.reason}`));
          } else {
            const b = sample.boxReadout;
            list.append(el(
              'li',
              `box-oxygen-slice (${b.axis} slice ${b.index + 1}/${b.resolution}, coord ${b.coordinate.toFixed(3)}, q=${b.demand.toFixed(2)}, ${b.boundaryMode}): center ${b.center.toFixed(4)} · mean ${b.mean.toFixed(4)} · min/max ${b.min.toFixed(4)}/${b.max.toFixed(4)}${b.negativeCount ? ` · ${b.negativeCount} negative unclipped cells` : ''}.`,
            ));
          }
        }
        if (sample.slabReadout) {
          const s = sample.slabReadout;
          const note = s.cutDriven && !s.variesAlongCutAxis
            ? ` (1D slab varies only along x; cut axis ${s.cutAxis} leaves the x-profile unchanged, showing center x=0)`
            : '';
          list.append(el(
            'li',
            `slab-profile (q=${s.demand.toFixed(2)}): c(x=${s.sampledX.toFixed(2)}) = ${s.sampledConcentration.toFixed(4)} · center c(0) = ${s.centerConcentration.toFixed(4)}${note}.`,
          ));
        }
        container.append(list);
      }
      const notice = el('p', CUT_PLANE_FIELD_NOTICE);
      notice.className = 'micro';
      container.append(notice);
    }
    drawProfileSvg(sample);
    return sample;
  }

  function refresh() {
    if (disposed) return;
    const summary = renderLayerScrub();
    renderCutPlaneReadout();
    onLayerScrubChange(summary);
  }

  listen($('presentation-layer-scrub'), 'input', () => {
    if (disposed) return;
    const val = Number($('presentation-layer-scrub').value);
    const params = getParameters();
    if (Number.isInteger(val) && val >= 1 && val <= params.layers) {
      visibleLayers = val;
      refresh();
    }
  });

  listen($('presentation-layer-all'), 'click', () => {
    if (disposed) return;
    visibleLayers = null;
    refresh();
  });

  refresh();

  return {
    refresh,
    getVisibleLayers: () => effectiveLayers(getParameters()),
    setVisibleLayers(next) {
      if (disposed) return;
      const params = getParameters();
      if (next === null) {
        visibleLayers = null;
      } else if (Number.isInteger(next) && next >= 1 && next <= params.layers) {
        visibleLayers = next;
      } else {
        throw new RangeError(`visibleLayers must be null or integer in [1, ${params.layers}]`);
      }
      refresh();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
