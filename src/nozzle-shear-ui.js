import { evaluateNozzleShear, getNozzleShearCatalog, validateNozzleShearSettings, NOZZLE_SHEAR_DEFAULTS } from './nozzle-shear.js';

/** Nozzle shear reference panel: idealized capillary physics beside verbatim-quoted open-access
 * evidence. Pure front-end sub-controller; every change re-derives the result from the model. */
export function createNozzleShearUI({ elements: $, onStateChange = () => {} }) {
  if (typeof onStateChange !== 'function') throw new TypeError('Nozzle shear UI needs a state-change callback');
  let state = { settings: { ...NOZZLE_SHEAR_DEFAULTS }, parameterOrigin: 'cited-fit-application' };
  let disposed = false;
  const listeners = [];
  const NS = 'http://www.w3.org/2000/svg';
  const svgNode = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; };
  const listen = (id, event, handler) => { const el = $(id); el.addEventListener(event, handler); listeners.push(() => el.removeEventListener(event, handler)); };
  const catalog = getNozzleShearCatalog();
  const sourcesById = new Map(catalog.sources.map(s => [s.id, s]));
  const evidence = $('nozzle-evidence');
  if (evidence) {
    evidence.replaceChildren();
    for (const c of catalog.claims) {
      const source = sourcesById.get(c.sourceId) ?? catalog.sources[0];
      const li = document.createElement('li');
      const q = document.createElement('blockquote'); q.textContent = c.verbatimQuote;
      const meta = document.createElement('small');
      meta.textContent = `${c.statement} — ${c.locator} · ${c.basis === 'secondhand-restatement' ? 'secondhand restatement' : 'primary text'}, agent-source-reading · ${source.journalYear}, doi:${source.doi}`;
      li.append(q, meta); evidence.append(li);
    }
  }
  function proposeFromInputs(revertOnError = false) {
    if (disposed) return;
    try {
      const viscosityMode = $('nozzle-viscosity-mode').value;
      const next = validateNozzleShearSettings({
        diameterUm: Number($('nozzle-diameter').value),
        flowMm3PerS: Number($('nozzle-flow').value),
        viscosityMode,
        viscosityPas: Number($('nozzle-viscosity').value),
      });
      state = { settings: next, parameterOrigin: viscosityMode === 'cited-cellink-fit' ? 'cited-fit-application' : 'hypothetical-controls' };
      $('nozzle-status').textContent = 'Design inputs updated. Reference calculation only — not a protocol, a print setting or a viability prediction.';
      render(); onStateChange();
    } catch (error) {
      $('nozzle-status').textContent = `Previous inputs retained. ${error.message}`;
      if (revertOnError) render();
    }
  }
  const LOG_MIN = 1, LOG_MAX = 20000;
  const BAR_X = 28, BAR_W = 404;
  const xOf = pa => BAR_X + (Math.log10(Math.max(pa, LOG_MIN)) - Math.log10(LOG_MIN)) / (Math.log10(LOG_MAX) - Math.log10(LOG_MIN)) * BAR_W;
  function drawChart(result) {
    const svg = $('nozzle-chart');
    if (!svg) return;
    svg.setAttribute('viewBox', '0 0 460 132');
    svg.replaceChildren();
    svg.append(svgNode('rect', { x: BAR_X, y: 16, width: BAR_W, height: 42, fill: '#eef4f2' }));
    svg.append(svgNode('rect', { x: xOf(455.43), y: 16, width: xOf(5000) - xOf(455.43), height: 42, fill: '#d8ece5' }));
    svg.append(svgNode('rect', { x: xOf(5000), y: 16, width: xOf(10000) - xOf(5000), height: 42, fill: '#f3e2c0' }));
    svg.append(svgNode('rect', { x: xOf(10000), y: 16, width: BAR_X + BAR_W - xOf(10000), height: 42, fill: '#ecc7c0' }));
    for (const [value, label, anchor, dx] of [
      [30, '30', 'middle', 0],
      [160, '160', 'middle', 0],
      [455.43, '455', 'middle', 0],
      [5000, '5 kPa', 'end', -3],
      [10000, '10 kPa', 'start', 3],
    ]) {
      const tx = xOf(value);
      const line = svgNode('line', { x1: tx, x2: tx, y1: 16, y2: 58, stroke: '#35544e', 'stroke-dasharray': '2 3', 'stroke-width': 1 });
      svg.append(line);
      const text = svgNode('text', { x: tx + dx, y: 74, 'font-size': 10, fill: 'currentColor', 'text-anchor': anchor }); text.textContent = label; svg.append(text);
    }
    const tau = Math.min(Math.max(result.wallShearStressPa, LOG_MIN), LOG_MAX);
    svg.append(svgNode('circle', { cx: xOf(tau), cy: 37, r: 6, fill: '#267b72', stroke: '#0f2b27' }));
    const summaryPrimary = svgNode('text', { x: BAR_X, y: 102, 'font-size': 11, fill: 'currentColor' });
    summaryPrimary.textContent = `tau_w = ${result.wallShearStressPa.toFixed(1)} Pa · band: ${result.band.replace(/-/g, ' ')}`;
    svg.append(summaryPrimary);
    const summarySecondary = svgNode('text', { x: BAR_X, y: 119, 'font-size': 10, fill: 'currentColor' });
    summarySecondary.textContent = result.laminarAssumptionHolds
      ? `laminar assumption holds (Re ${result.reynoldsNumber.toFixed(1)})`
      : `LAMINAR ASSUMPTION BROKEN (Re ${result.reynoldsNumber.toFixed(0)})`;
    svg.append(summarySecondary);
    svg.setAttribute('aria-label', `Log-scale wall shear chart. Computed ${result.wallShearStressPa.toFixed(1)} pascals against cited context: 30, 160 and 455.43 pascals of reported simulation values, and restated in-vitro context bands below 5 kilopascals, 5 to 10 kilopascals, above 10 kilopascals. Idealized reference, not a safety verdict.`);
  }
  function render() {
    if (disposed) return;
    const result = evaluateNozzleShear(state.settings);
    $('nozzle-viscosity').disabled = state.settings.viscosityMode === 'cited-cellink-fit';
    $('nozzle-diameter').value = state.settings.diameterUm;
    $('nozzle-flow').value = state.settings.flowMm3PerS;
    $('nozzle-viscosity-mode').value = state.settings.viscosityMode;
    $('nozzle-viscosity').value = state.settings.viscosityPas;
    const rows = [
      ['Mean nozzle velocity', `${result.meanVelocityMmPerS.toFixed(2)} mm/s`],
      ['Wall shear rate', `${result.wallShearRatePerS.toFixed(1)} 1/s`],
      ['Apparent viscosity', `${result.apparentViscosityPas.toPrecision(3)} Pa·s (${result.viscositySource})`],
      ['Wall shear stress', `${result.wallShearStressPa.toFixed(2)} Pa · ${(result.ratioToLowBandPa * 100).toFixed(1)}% of the restated 5 kPa low-band edge`],
      ['Band placement', `${result.band.replace(/-/g, ' ')}`],
      ['Reynolds check', `Re = ${result.reynoldsNumber.toFixed(1)} with hypothetical density 1000 kg/m3 — ${result.laminarAssumptionHolds ? 'the laminar idealization is self-consistent here' : 'above 2300: the laminar idealization does not hold here, treat the value as illustrative only'}`],
    ];
    $('nozzle-values').replaceChildren(...rows.map(([k, v]) => { const tr = document.createElement('tr'); const a = document.createElement('th'); a.textContent = k; const b = document.createElement('td'); b.textContent = v; tr.append(a, b); return tr; }));
    drawChart(result);
  }
  function inputsMatchState() {
    return String($('nozzle-diameter').value) === String(state.settings.diameterUm)
      && String($('nozzle-flow').value) === String(state.settings.flowMm3PerS)
      && String($('nozzle-viscosity-mode').value) === state.settings.viscosityMode
      && String($('nozzle-viscosity').value) === String(state.settings.viscosityPas);
  }
  function handleBlur() {
    if (disposed || inputsMatchState()) return;
    proposeFromInputs(true);
  }
  listen('nozzle-diameter', 'input', () => proposeFromInputs(false));
  listen('nozzle-diameter', 'change', () => proposeFromInputs(true));
  listen('nozzle-diameter', 'blur', handleBlur);
  listen('nozzle-flow', 'input', () => proposeFromInputs(false));
  listen('nozzle-flow', 'change', () => proposeFromInputs(true));
  listen('nozzle-flow', 'blur', handleBlur);
  listen('nozzle-viscosity-mode', 'change', () => proposeFromInputs(true));
  listen('nozzle-viscosity', 'input', () => proposeFromInputs(false));
  listen('nozzle-viscosity', 'change', () => proposeFromInputs(true));
  listen('nozzle-viscosity', 'blur', handleBlur);
  render();
  return {
    render,
    getState: () => structuredClone(state),
    setState(next) {
      if (disposed) throw new Error('Nozzle shear UI disposed');
      const settings = validateNozzleShearSettings(next.settings);
      const parameterOrigin = settings.viscosityMode === 'cited-cellink-fit' ? 'cited-fit-application' : 'hypothetical-controls';
      state = { settings, parameterOrigin };
      render();
    },
    diagnostics: () => { const r = evaluateNozzleShear(state.settings); return { tauPa: r.wallShearStressPa, band: r.band, re: r.reynoldsNumber, laminar: r.laminarAssumptionHolds }; },
    dispose() { if (!disposed) { disposed = true; listeners.forEach(remove => remove()); } },
  };
}
