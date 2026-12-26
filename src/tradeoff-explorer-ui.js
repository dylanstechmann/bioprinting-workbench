// Interactive SVG tradeoff explorer UI (Shear vs. Krogh Oxygen Supply).
// Strictly textContent-only DOM/SVG rendering; clicking or keyboard-activating a cell
// previews hypothetical inputs locally without silently mutating scenario or model controls.
import {
  buildShearTradeoffGrid,
  buildKroghTradeoffGrid,
  previewShearPoint,
  previewKroghPoint,
  TRADEOFF_NOTICES,
} from './tradeoff-explorer.js';
import { NOZZLE_SHEAR_DEFAULTS } from './nozzle-shear.js';
import { defaultVascularSupply } from './vascular-supply.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SHEAR_FILLS = Object.freeze({
  'below-cited-cfd-maximum': '#d8ece5',
  'low-per-restated-bands': '#a9d6c8',
  'medium-per-restated-bands': '#f3e2c0',
  'high-per-restated-bands': '#ecc7c0',
});
const KROGH_FILLS = Object.freeze({
  'below-cited-band': '#ecc7c0',
  'inside-cited-100-200-band': '#f3e2c0',
  'moderate-above-band': '#a9d6c8',
  'wide-above-band': '#d8ece5',
  'not-limiting-at-scale': '#eef4f2',
});

function formatCompactSci(value) {
  if (value >= 0.1) return String(value);
  return value.toExponential(0).replace('e-0', 'e-');
}

function formatPa(pa) {
  if (pa >= 1000) return `${(pa / 1000).toFixed(2)} kPa (${pa.toFixed(0)} Pa)`;
  return `${pa.toFixed(1)} Pa`;
}

function formatRe(re) {
  if (re === 0) return '0';
  if (re < 0.1) return re.toPrecision(2);
  if (re < 10) return re.toFixed(2);
  return re.toFixed(1);
}

export function createTradeoffExplorerUI({
  elements: $,
  getNozzleState = () => ({ settings: { ...NOZZLE_SHEAR_DEFAULTS } }),
  getVascularState = () => defaultVascularSupply(),
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('Tradeoff explorer UI requires an elements lookup');
  let disposed = false;
  const listeners = [];
  const cellListeners = [];
  let localViscosityMode = getNozzleState()?.settings?.viscosityMode ?? NOZZLE_SHEAR_DEFAULTS.viscosityMode;
  let localViscosityPas = getNozzleState()?.settings?.viscosityPas ?? NOZZLE_SHEAR_DEFAULTS.viscosityPas;
  let selectedShear = null;
  let selectedKrogh = null;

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
  const clearCellListeners = () => {
    for (const remove of cellListeners.splice(0)) remove();
  };
  const listenCell = (target, event, handler) => {
    target.addEventListener(event, handler);
    cellListeners.push(() => target.removeEventListener?.(event, handler));
  };

  function bindInteractiveCell(node, { row, col, rows, cols, cellMap, onActivate }) {
    const focusCell = (nextRow, nextCol) => {
      const target = cellMap.get(`${nextRow}:${nextCol}`);
      target?.focus?.();
    };
    listenCell(node, 'click', () => { if (!disposed) onActivate({ restoreFocus: false }); });
    listenCell(node, 'keydown', event => {
      if (disposed) return;
      if (event.key === 'Enter') {
        event.preventDefault?.();
        onActivate({ restoreFocus: true });
      } else if (event.key === ' ') {
        event.preventDefault?.();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault?.();
        focusCell(row, (col + 1) % cols);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault?.();
        focusCell(row, (col - 1 + cols) % cols);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault?.();
        focusCell((row + 1) % rows, col);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault?.();
        focusCell((row - 1 + rows) % rows, col);
      } else if (event.key === 'Home') {
        event.preventDefault?.();
        focusCell(row, 0);
      } else if (event.key === 'End') {
        event.preventDefault?.();
        focusCell(row, cols - 1);
      }
    });
    listenCell(node, 'keyup', event => {
      if (!disposed && event.key === ' ') onActivate({ restoreFocus: true });
    });
  }

  function renderReadoutTable(tbody, rows) {
    if (!tbody) return;
    tbody.replaceChildren(...rows.map(([label, value]) => {
      const tr = el('tr');
      const th = el('th', label);
      th.setAttribute('scope', 'row');
      const td = el('td', value);
      tr.append(th, td);
      return tr;
    }));
  }

  function renderShearReadout() {
    const tbody = $('tradeoff-shear-readout');
    if (!selectedShear) {
      const live = getNozzleState()?.settings ?? NOZZLE_SHEAR_DEFAULTS;
      renderReadoutTable(tbody, [
        ['Preview state', 'Click or press Enter/Space on any shear grid cell to preview hypothetical inputs locally.'],
        ['Live Nozzle panel (read-only)', `d = ${live.diameterUm} µm · Q = ${live.flowMm3PerS} mm³/s · ${live.viscosityMode}`],
      ]);
      return;
    }
    const p = selectedShear;
    renderReadoutTable(tbody, [
      ['Hypothetical inputs (preview only)', `d = ${p.settings.diameterUm} µm · Q = ${p.settings.flowMm3PerS} mm³/s`],
      ['Viscosity assumption', `${p.apparentViscosityPas.toPrecision(3)} Pa·s (${p.viscositySource})`],
      ['Idealized wall shear stress', `${formatPa(p.wallShearStressPa)} · ${(p.ratioToLowBandPa * 100).toFixed(1)}% of restated 5 kPa edge`],
      ['Cited band context', p.band.replace(/-/g, ' ')],
      ['Reynolds laminar check', `Re = ${formatRe(p.reynoldsNumber)} — ${p.laminarAssumptionHolds ? 'laminar idealization self-consistent (Re ≤ 2300)' : 'ABOVE 2300: laminar ceiling exceeded'}`],
      ['Scenario mutation', 'None — preview only; scenario & nozzle controls unchanged'],
    ]);
  }

  function renderKroghReadout() {
    const tbody = $('tradeoff-krogh-readout');
    const live = getVascularState()?.settings ?? defaultVascularSupply().settings;
    if (!selectedKrogh) {
      renderReadoutTable(tbody, [
        ['Preview state', 'Click or press Enter/Space on any Krogh grid cell to preview hypothetical inputs locally.'],
        ['Live Krogh panel (read-only)', `r₀ = ${live.channelRadiusUm} µm · M = ${live.consumptionM_molPerM3S} mol/m³·s · D = ${live.diffusivityD_m2PerS} m²/s`],
      ]);
      return;
    }
    const p = selectedKrogh;
    renderReadoutTable(tbody, [
      ['Hypothetical inputs (preview only)', `r₀ = ${p.settings.channelRadiusUm} µm · M = ${p.settings.consumptionM_molPerM3S} mol/m³·s`],
      ['Fixed reference D & C₀ (from Krogh panel)', `D = ${p.settings.diffusivityD_m2PerS} m²/s · C₀ = ${p.settings.inletC0_molPerM3} mol/m³`],
      ['Krogh critical supply radius', p.kroghCriticalRadiusUm === null ? 'Not limiting at 10 mm cap' : `${p.kroghCriticalRadiusUm.toFixed(1)} µm`],
      ['Implied channel spacing (2·R_crit)', p.channelSpacingUm === null ? '—' : `${p.channelSpacingUm.toFixed(1)} µm`],
      ['Cited 100–200 µm teaching band', `${p.bandRelation.replace(/-/g, ' ')} (context, not a threshold)`],
      ['Scenario mutation', 'None — preview only; scenario & Krogh controls unchanged'],
    ]);
  }

  function drawShearSvg(grid, focusTarget = null) {
    const svg = $('tradeoff-shear-svg');
    if (!svg) return;
    const W = 460, H = 286;
    const x0 = 64, y0 = 24, plotW = 374, plotH = 168;
    const cols = grid.diametersUm.length;
    const rows = grid.flowsMm3PerS.length;
    const cw = plotW / cols;
    const ch = plotH / rows;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'group');
    svg.setAttribute(
      'aria-label',
      `Interactive nozzle diameter versus flow wall-shear tradeoff map (${grid.viscosityMode}). Activate any cell to preview hypothetical wall shear and Reynolds number without changing scenario controls.`,
    );
    svg.replaceChildren();
    svg.append(svgEl('title', {}, 'Nozzle diameter vs flow wall-shear tradeoff map (idealized reference only)'));

    // Plot border
    svg.append(svgEl('rect', { x: x0, y: y0, width: plotW, height: plotH, fill: '#f7faf8', stroke: '#b8cac3', 'stroke-width': 1 }));

    const cellMap = new Map();
    let restoreNode = null;
    for (const cell of grid.cells) {
      const cx = x0 + cell.col * cw;
      // Highest flow at top row
      const visualRow = rows - 1 - cell.row;
      const cy = y0 + visualRow * ch;
      const isSelected = selectedShear
        && selectedShear.settings.diameterUm === cell.diameterUm
        && selectedShear.settings.flowMm3PerS === cell.flowMm3PerS;
      const g = svgEl('g', {
        tabindex: '0',
        role: 'button',
        class: 'tradeoff-cell',
        'data-diameter': cell.diameterUm,
        'data-flow': cell.flowMm3PerS,
        'aria-pressed': String(Boolean(isSelected)),
        'aria-label': `Diameter ${cell.diameterUm} micrometers, flow ${cell.flowMm3PerS} cubic millimeters per second: wall shear ${formatPa(cell.wallShearStressPa)}, ${cell.band.replace(/-/g, ' ')}, Reynolds ${formatRe(cell.reynoldsNumber)}${cell.laminarAssumptionHolds ? '' : ', exceeds laminar ceiling'}`,
      });
      g.append(svgEl('rect', {
        x: (cx + 1).toFixed(2),
        y: (cy + 1).toFixed(2),
        width: (cw - 2).toFixed(2),
        height: (ch - 2).toFixed(2),
        rx: 2,
        fill: SHEAR_FILLS[cell.band] || '#eef4f2',
        stroke: isSelected ? '#102f36' : (cell.laminarAssumptionHolds ? '#ffffff' : '#8b2635'),
        'stroke-width': isSelected ? 2.5 : (cell.laminarAssumptionHolds ? 0.8 : 1.5),
      }));
      if (!cell.laminarAssumptionHolds) {
        g.append(svgEl('line', {
          x1: (cx + 3).toFixed(2),
          y1: (cy + ch - 3).toFixed(2),
          x2: (cx + cw - 3).toFixed(2),
          y2: (cy + 3).toFixed(2),
          stroke: '#8b2635',
          'stroke-width': 1.2,
          'stroke-dasharray': '3 2',
          'pointer-events': 'none',
        }));
      }
      cellMap.set(`${cell.row}:${cell.col}`, g);
      if (focusTarget?.grid === 'shear' && focusTarget.row === cell.row && focusTarget.col === cell.col) {
        restoreNode = g;
      }
      bindInteractiveCell(g, {
        row: cell.row,
        col: cell.col,
        rows,
        cols,
        cellMap,
        onActivate: ({ restoreFocus }) => {
          selectedShear = previewShearPoint({
            diameterUm: cell.diameterUm,
            flowMm3PerS: cell.flowMm3PerS,
            viscosityMode: localViscosityMode,
            viscosityPas: localViscosityPas,
          });
          if ($('tradeoff-status')) {
            $('tradeoff-status').textContent = `Previewing shear point d=${cell.diameterUm} µm, Q=${cell.flowMm3PerS} mm³/s (${formatPa(selectedShear.wallShearStressPa)}). Scenario controls untouched; Krogh model remains uncoupled.`;
          }
          render(restoreFocus ? { grid: 'shear', row: cell.row, col: cell.col } : null);
        },
      });
      svg.append(g);
    }

    // X-axis labels
    for (let col = 0; col < cols; col++) {
      const tx = x0 + (col + 0.5) * cw;
      svg.append(svgEl('text', { x: tx.toFixed(1), y: 207, 'font-size': 9, 'text-anchor': 'middle', fill: '#35544e' }, String(grid.diametersUm[col])));
    }
    svg.append(svgEl('text', { x: (x0 + plotW / 2).toFixed(1), y: 224, 'font-size': 10, 'text-anchor': 'middle', fill: '#183c42' }, 'Nozzle inner diameter (µm)'));

    // Y-axis labels
    for (let row = 0; row < rows; row++) {
      const visualRow = rows - 1 - row;
      const ty = y0 + (visualRow + 0.5) * ch + 3;
      svg.append(svgEl('text', { x: x0 - 6, y: ty.toFixed(1), 'font-size': 9, 'text-anchor': 'end', fill: '#35544e' }, String(grid.flowsMm3PerS[row])));
    }
    svg.append(svgEl('text', {
      x: 14,
      y: (y0 + plotH / 2).toFixed(1),
      'font-size': 10,
      'text-anchor': 'middle',
      fill: '#183c42',
      transform: `rotate(-90 14 ${(y0 + plotH / 2).toFixed(1)})`,
    }, 'Flow (mm³/s)'));

    // Clean 2-row legend with generous spacing
    const legendItems = [
      { x: 20, y: 244, fill: SHEAR_FILLS['below-cited-cfd-maximum'], label: '≤455 Pa (CFD ref)' },
      { x: 158, y: 244, fill: SHEAR_FILLS['low-per-restated-bands'], label: '455 Pa–5 kPa' },
      { x: 290, y: 244, fill: SHEAR_FILLS['medium-per-restated-bands'], label: '5–10 kPa band' },
      { x: 20, y: 266, fill: SHEAR_FILLS['high-per-restated-bands'], label: '>10 kPa band' },
      { x: 158, y: 266, fill: '#fff', stroke: '#8b2635', slash: true, label: 'Re > 2300 (laminar ceiling broken)' },
    ];
    for (const item of legendItems) {
      svg.append(svgEl('rect', {
        x: item.x, y: item.y - 8, width: 10, height: 10, rx: 1.5,
        fill: item.fill, stroke: item.stroke || '#7a948c', 'stroke-width': item.stroke ? 1.3 : 0.8,
      }));
      if (item.slash) {
        svg.append(svgEl('line', {
          x1: item.x + 1, y1: item.y + 1, x2: item.x + 9, y2: item.y - 7,
          stroke: '#8b2635', 'stroke-width': 1.1,
        }));
      }
      svg.append(svgEl('text', { x: item.x + 15, y: item.y, 'font-size': 9.5, fill: '#2c4a49' }, item.label));
    }
    restoreNode?.focus?.();
  }

  function drawKroghSvg(grid, focusTarget = null) {
    const svg = $('tradeoff-krogh-svg');
    if (!svg) return;
    const W = 460, H = 286;
    const x0 = 64, y0 = 24, plotW = 374, plotH = 168;
    const cols = grid.channelRadiiUm.length;
    const rows = grid.consumptionsMolPerM3S.length;
    const cw = plotW / cols;
    const ch = plotH / rows;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'group');
    svg.setAttribute(
      'aria-label',
      'Interactive Krogh channel radius versus oxygen consumption supply-distance map. Activate any cell to preview idealized critical radius and channel spacing without changing scenario controls.',
    );
    svg.replaceChildren();
    svg.append(svgEl('title', {}, 'Krogh channel radius vs consumption supply-distance map (idealized reference only)'));

    svg.append(svgEl('rect', { x: x0, y: y0, width: plotW, height: plotH, fill: '#f7faf8', stroke: '#b8cac3', 'stroke-width': 1 }));

    const cellMap = new Map();
    let restoreNode = null;
    for (const cell of grid.cells) {
      const cx = x0 + cell.col * cw;
      const visualRow = rows - 1 - cell.row;
      const cy = y0 + visualRow * ch;
      const isSelected = selectedKrogh
        && selectedKrogh.settings.channelRadiusUm === cell.channelRadiusUm
        && selectedKrogh.settings.consumptionM_molPerM3S === cell.consumptionM_molPerM3S;
      const rText = cell.kroghCriticalRadiusUm === null
        ? 'not limiting at 10 mm cap'
        : `critical radius ${cell.kroghCriticalRadiusUm.toFixed(0)} micrometers, spacing ${cell.channelSpacingUm.toFixed(0)} micrometers`;
      const g = svgEl('g', {
        tabindex: '0',
        role: 'button',
        class: 'tradeoff-cell',
        'data-radius': cell.channelRadiusUm,
        'data-consumption': cell.consumptionM_molPerM3S,
        'aria-pressed': String(Boolean(isSelected)),
        'aria-label': `Channel radius ${cell.channelRadiusUm} micrometers, consumption ${formatCompactSci(cell.consumptionM_molPerM3S)} moles per cubic meter second: ${rText}, ${cell.bandRelation.replace(/-/g, ' ')}`,
      });
      g.append(svgEl('rect', {
        x: (cx + 1).toFixed(2),
        y: (cy + 1).toFixed(2),
        width: (cw - 2).toFixed(2),
        height: (ch - 2).toFixed(2),
        rx: 2,
        fill: KROGH_FILLS[cell.bandRelation] || '#eef4f2',
        stroke: isSelected ? '#102f36' : '#ffffff',
        'stroke-width': isSelected ? 2.5 : 0.8,
      }));
      cellMap.set(`${cell.row}:${cell.col}`, g);
      if (focusTarget?.grid === 'krogh' && focusTarget.row === cell.row && focusTarget.col === cell.col) {
        restoreNode = g;
      }
      bindInteractiveCell(g, {
        row: cell.row,
        col: cell.col,
        rows,
        cols,
        cellMap,
        onActivate: ({ restoreFocus }) => {
          const live = getVascularState()?.settings ?? defaultVascularSupply().settings;
          selectedKrogh = previewKroghPoint({
            diffusivityD_m2PerS: live.diffusivityD_m2PerS,
            inletC0_molPerM3: live.inletC0_molPerM3,
            channelRadiusUm: cell.channelRadiusUm,
            consumptionM_molPerM3S: cell.consumptionM_molPerM3S,
          });
          const label = selectedKrogh.kroghCriticalRadiusUm === null
            ? 'not limiting at 10 mm cap'
            : `R_crit=${selectedKrogh.kroghCriticalRadiusUm.toFixed(1)} µm, spacing=${selectedKrogh.channelSpacingUm.toFixed(1)} µm`;
          if ($('tradeoff-status')) {
            $('tradeoff-status').textContent = `Previewing Krogh point r₀=${cell.channelRadiusUm} µm, M=${formatCompactSci(cell.consumptionM_molPerM3S)} mol/m³·s (${label}). Scenario controls untouched; nozzle shear remains uncoupled.`;
          }
          render(restoreFocus ? { grid: 'krogh', row: cell.row, col: cell.col } : null);
        },
      });
      svg.append(g);
    }

    for (let col = 0; col < cols; col++) {
      const tx = x0 + (col + 0.5) * cw;
      svg.append(svgEl('text', { x: tx.toFixed(1), y: 207, 'font-size': 9, 'text-anchor': 'middle', fill: '#35544e' }, String(grid.channelRadiiUm[col])));
    }
    svg.append(svgEl('text', { x: (x0 + plotW / 2).toFixed(1), y: 224, 'font-size': 10, 'text-anchor': 'middle', fill: '#183c42' }, 'Channel radius r₀ (µm)'));

    for (let row = 0; row < rows; row++) {
      const visualRow = rows - 1 - row;
      const ty = y0 + (visualRow + 0.5) * ch + 3;
      svg.append(svgEl('text', { x: x0 - 6, y: ty.toFixed(1), 'font-size': 9, 'text-anchor': 'end', fill: '#35544e' }, formatCompactSci(grid.consumptionsMolPerM3S[row])));
    }
    svg.append(svgEl('text', {
      x: 14,
      y: (y0 + plotH / 2).toFixed(1),
      'font-size': 10,
      'text-anchor': 'middle',
      fill: '#183c42',
      transform: `rotate(-90 14 ${(y0 + plotH / 2).toFixed(1)})`,
    }, 'M (mol/m³·s)'));

    const legendItems = [
      { x: 20, y: 244, fill: KROGH_FILLS['below-cited-band'], label: 'R_crit < 100 µm' },
      { x: 158, y: 244, fill: KROGH_FILLS['inside-cited-100-200-band'], label: '100–200 µm band' },
      { x: 296, y: 244, fill: KROGH_FILLS['moderate-above-band'], label: '200–500 µm' },
      { x: 20, y: 266, fill: KROGH_FILLS['wide-above-band'], label: '> 500 µm' },
      { x: 158, y: 266, fill: KROGH_FILLS['not-limiting-at-scale'], label: 'Not limiting at 10 mm cap' },
    ];
    for (const item of legendItems) {
      svg.append(svgEl('rect', {
        x: item.x, y: item.y - 8, width: 10, height: 10, rx: 1.5,
        fill: item.fill, stroke: '#7a948c', 'stroke-width': 0.8,
      }));
      svg.append(svgEl('text', { x: item.x + 15, y: item.y, 'font-size': 9.5, fill: '#2c4a49' }, item.label));
    }
    restoreNode?.focus?.();
  }

  function render(focusTarget = null) {
    if (disposed) return;
    clearCellListeners();
    const modeSelect = $('tradeoff-viscosity-mode');
    const viscInput = $('tradeoff-viscosity-pas');
    if (modeSelect) modeSelect.value = localViscosityMode;
    if (viscInput) {
      viscInput.value = String(localViscosityPas);
      viscInput.disabled = localViscosityMode === 'cited-cellink-fit';
    }
    const vSettings = getVascularState()?.settings ?? defaultVascularSupply().settings;
    const shearGrid = buildShearTradeoffGrid({ viscosityMode: localViscosityMode, viscosityPas: localViscosityPas });
    const kroghGrid = buildKroghTradeoffGrid({
      diffusivityD_m2PerS: vSettings.diffusivityD_m2PerS,
      inletC0_molPerM3: vSettings.inletC0_molPerM3,
    });
    drawShearSvg(shearGrid, focusTarget);
    drawKroghSvg(kroghGrid, focusTarget);
    renderShearReadout();
    renderKroghReadout();
  }

  listen($('tradeoff-viscosity-mode'), 'change', () => {
    if (disposed) return;
    const mode = $('tradeoff-viscosity-mode').value;
    if (mode !== 'cited-cellink-fit' && mode !== 'hypothetical-constant') return;
    localViscosityMode = mode;
    if (selectedShear) {
      selectedShear = previewShearPoint({
        ...selectedShear.settings,
        viscosityMode: localViscosityMode,
        viscosityPas: localViscosityPas,
      });
    }
    if ($('tradeoff-status')) {
      $('tradeoff-status').textContent = `Explorer viscosity mode set to ${localViscosityMode} (local preview only; live Nozzle panel unchanged).`;
    }
    render();
  });

  listen($('tradeoff-viscosity-pas'), 'change', () => {
    if (disposed) return;
    const next = Number($('tradeoff-viscosity-pas').value);
    if (!Number.isFinite(next) || next < 0.01 || next > 200) {
      $('tradeoff-viscosity-pas').value = String(localViscosityPas);
      if ($('tradeoff-status')) $('tradeoff-status').textContent = 'Explorer viscosity must be within 0.01–200 Pa·s. Previous value retained.';
      return;
    }
    localViscosityPas = next;
    if (selectedShear) {
      selectedShear = previewShearPoint({
        ...selectedShear.settings,
        viscosityMode: localViscosityMode,
        viscosityPas: localViscosityPas,
      });
    }
    render();
  });

  listen($('tradeoff-clear'), 'click', () => {
    if (disposed) return;
    selectedShear = null;
    selectedKrogh = null;
    if ($('tradeoff-status')) {
      $('tradeoff-status').textContent = TRADEOFF_NOTICES[0];
    }
    render();
  });

  if ($('tradeoff-status')) $('tradeoff-status').textContent = TRADEOFF_NOTICES[0];
  render();

  return {
    refresh() {
      if (disposed) return;
      if (selectedKrogh) {
        const live = getVascularState()?.settings ?? defaultVascularSupply().settings;
        selectedKrogh = previewKroghPoint({
          ...selectedKrogh.settings,
          diffusivityD_m2PerS: live.diffusivityD_m2PerS,
          inletC0_molPerM3: live.inletC0_molPerM3,
        });
      }
      render();
    },
    getPreviewState: () => structuredClone({ viscosityMode: localViscosityMode, viscosityPas: localViscosityPas, selectedShear, selectedKrogh }),
    dispose() {
      if (disposed) return;
      disposed = true;
      clearCellListeners();
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
