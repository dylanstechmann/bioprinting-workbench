import { createAnalysisClient } from './analysis-client.js';
import { OXYGEN_DEFAULTS, extractOxygenSlice, validateOxygen3DSettings } from './oxygen3d.js';
import { oxygen3DExample } from './calibration3d.js';
import { createTeachingNetwork, solveFlowNetwork, validateFlowSettings } from './flow.js';
import { MEASUREMENT_BYTES } from './validation.js';
import { createDatasetRecord, buildFitRun, recordFitApplication } from './measurement-provenance.js';
import { mapCalibrationUncertaintyToPhysical } from './unit-bridge.js';

export function createAnalysisUI({
  elements: $,
  client = createAnalysisClient(),
  onStateChange = () => {},
  onFlow = () => {},
  onFieldChange = () => {},
  onFitRun = () => {},
  getGpuConvergenceReference = () => null,
  getUnitContext = () => null,
}) {
  let settings = { ...OXYGEN_DEFAULTS }, parameterOrigin = 'synthetic-controls', input = null, result = null, fit = null, generation = 0, fileGeneration = 0;
  let flow = { enabled: true, pressureDrive: .6, branchResistances: [1,1,1] }, flowResult = null, fitGeneration = 0;
  let datasetRecord = null, fitRun = null, disposed = false;
  const listeners = [];
  const listen = (id, event, handler) => {
    const el = $(id);
    el.addEventListener(event, handler);
    listeners.push(() => el.removeEventListener?.(event, handler));
  };
  function renderProvenance() {
    $('fit3d-provenance').textContent = JSON.stringify({ dataset: datasetRecord, fitRun,
      notice: datasetRecord ? 'Exact imported-byte and normalized-content digests; declarations remain unverified. Implementation digest is explicitly unavailable.' : 'No original-byte provenance available (for example, a restored legacy scenario).' }, null, 2);
  }
  const status = value => { $('oxygen3d-status').textContent = value; };
  function invalidateFit() { fitGeneration++; client.invalidate('oxygen-fit'); fit = null; fitRun = null; renderProvenance(); $('fit3d-apply').disabled = true; $('fit3d-result').textContent = input ? 'Dataset loaded; fit needs recomputation.' : 'No 3D dataset. Nothing is calibrated.'; }
  function invalidateField() { generation++; client.invalidate('oxygen-solve'); result = null; $('oxygen3d-canvas').hidden = true; $('oxygen3d-values').textContent = ''; status('Settings changed. Solve the normalized box to refresh.'); onFieldChange(); }
  function notify() { onStateChange(); }
  function drawSlice() {
    if (disposed || !result) return;
    const axis = $('oxygen3d-axis').value, index = Number($('oxygen3d-slice').value), slice = extractOxygenSlice(result, axis, index), canvas = $('oxygen3d-canvas'), ctx = canvas.getContext('2d');
    canvas.hidden = false; canvas.width = canvas.height = 320;
    const size = 320 / slice.width;
    slice.values.forEach((v, i) => { const t = Math.max(0, Math.min(1, v)); ctx.fillStyle = v < 0 ? '#c04473' : `rgb(${Math.round(240-205*t)},${Math.round(235-100*t)},${Math.round(190-62*t)})`; ctx.fillRect(i % slice.width * size, Math.floor(i / slice.width) * size, Math.ceil(size), Math.ceil(size)); });
    canvas.setAttribute('aria-label', `${axis} slice at ${slice.coordinate.toFixed(3)}; concentration range ${result.min.toFixed(4)} to ${result.max.toFixed(4)}. Dimensionless, not tissue oxygen.`);
    $('oxygen3d-coordinate').textContent = `${axis} = ${slice.coordinate.toFixed(3)}`;
    $('oxygen3d-values').textContent = Array.from({length:slice.height},(_,row)=>Array.from(slice.values.slice(row*slice.width,(row+1)*slice.width),v=>v.toFixed(3)).join(' ')).join('\n');
  }
  async function solve() {
    if (disposed) return;
    const current = ++generation;
    result = null; $('oxygen3d-canvas').hidden = true; $('oxygen3d-values').textContent = '';
    onFieldChange();
    status('Solving synthetic normalized box in a worker…');
    try {
      const next = await client.request('oxygen-solve', { settings });
      if (disposed || current !== generation) return;
      result = next;
      $('oxygen3d-slice').max = settings.resolution - 1;
      $('oxygen3d-slice').value = Math.min(Number($('oxygen3d-slice').value), settings.resolution-1);
      status(`${next.converged ? 'Converged' : 'NOT converged'} · center ${next.center.toFixed(4)} · min/max ${next.min.toFixed(4)}/${next.max.toFixed(4)} · residual ${next.residualInfinity.toExponential(2)} · flux imbalance ${next.balanceError.toExponential(2)} · ${next.iterations} iterations. ${next.inDomain ? 'No modeled negative values.' : 'Outside nonnegative model domain; values are not clipped.'}`);
      drawSlice();
      onFieldChange();
    } catch (error) { if (!disposed && error.name !== 'AbortError' && current === generation) status(error.message); }
  }
  function normalizeGpuRef(rawRef) {
    if (!rawRef || typeof rawRef !== 'object') return null;
    if (Number.isFinite(rawRef.wAtResolution) && Number.isFinite(rawRef.w257)) return rawRef;
    if (rawRef.boxConvergence || Number.isFinite(rawRef.unitCenterW257)) return rawRef;
    if (Number.isFinite(rawRef.center257) && Number.isFinite(rawRef.matchedLevel?.center) && Number.isFinite(rawRef.demand) && rawRef.demand > 0) {
      const w257 = (1 - rawRef.center257) / rawRef.demand;
      const wAtResolution = (1 - rawRef.matchedLevel.center) / rawRef.demand;
      const maxLevel = Array.isArray(rawRef.levels) && rawRef.levels.length
        ? Math.max(...rawRef.levels.map(l => l.resolution))
        : 257;
      if (w257 > 0 && wAtResolution > 0) {
        return { wAtResolution, w257, gpuRefResolution: Number.isFinite(maxLevel) ? maxLevel : 257 };
      }
    }
    return null;
  }
  function formatFitResult(next) {
    const base = `${next.dataKind} (unverified declaration) · n=${next.n} · q=${next.q === null ? 'unidentifiable' : next.q.toFixed(5)} · ratio RMSE=${next.residualRMSE.toExponential(3)} · sensitivity²=${next.sensitivityNormSquared.toExponential(3)}`;
    const extras = [];
    const u = next.uncertainty;
    if (u && u.estimable && next.q !== null && Number.isFinite(u.combinedHalfWidth)) {
      const gridPart = u.gridDiscretizationErrorQ !== null && Number.isFinite(u.gridDiscretizationErrorQ)
        ? `, GPU n=${u.gpuRefResolution ?? 257} grid ±${u.gridDiscretizationErrorQ.toFixed(5)}`
        : '';
      extras.push(`q=${next.q.toFixed(5)} ± ${u.combinedHalfWidth.toFixed(5)} (95% fit CI ±${u.fitHalfWidth95.toFixed(5)}${gridPart}; combined [${u.ci95Low.toFixed(5)}, ${u.ci95High.toFixed(5)}])`);
    } else if (u && u.note) {
      extras.push(u.note);
    }
    const unitCtx = getUnitContext();
    if (unitCtx && next.q !== null && Number.isFinite(next.q)) {
      if (next.q < 0) {
        extras.push('physical Vmax unavailable (q < 0 lies outside [0, 2] consumption domain)');
      } else {
        try {
          const phys = mapCalibrationUncertaintyToPhysical(next, unitCtx);
          if (phys.estimable && Number.isFinite(phys.vmaxCi95Low) && Number.isFinite(phys.vmaxCi95High)) {
            extras.push(`physical Vmax=${phys.vmaxMolPerM3S.toExponential(3)} mol/(m³·s) [95% ${phys.vmaxCi95Low.toExponential(3)}–${phys.vmaxCi95High.toExponential(3)}]`);
          } else if (Number.isFinite(phys.vmaxMolPerM3S)) {
            extras.push(`physical Vmax=${phys.vmaxMolPerM3S.toExponential(3)} mol/(m³·s) (CI unavailable)`);
          }
        } catch {
          // Ignore invalid optional unit context
        }
      }
    }
    const extraText = extras.length ? ` · ${extras.join(' · ')}` : '';
    return `${base}${extraText}. ${next.assumptionNotice}${next.inDomain ? '' : ' Estimate cannot be applied: unidentifiable or outside [0,2].'}`;
  }
  async function runFit() {
    if (disposed || !input) return;
    const current = ++fitGeneration;
    const startedAt = new Date().toISOString();
    const capturedDataset = datasetRecord;
    const settingsSnapshot = { ...settings };
    fit = null;
    fitRun = null;
    renderProvenance();
    $('fit3d-apply').disabled = true;
    $('fit3d-result').textContent = 'Fitting scalar demand under fixed box assumptions…';
    try {
      const gpuReference = normalizeGpuRef(
        getGpuConvergenceReference({ boundaryMode: settings.boundaryMode, resolution: settings.resolution, demand: 1.0 }),
      );
      const reqPayload = gpuReference ? { settings, input, gpuReference } : { settings, input };
      const next = await client.request('oxygen-fit', structuredClone(reqPayload));
      if (disposed || current !== fitGeneration) return;
      const capturedRun = capturedDataset ? await buildFitRun({ id: `fit-${current}`, dataset: capturedDataset,
        settingsSnapshot, implementationSha256: null, startedAt, finishedAt: new Date().toISOString() }, next) : null;
      if (disposed || current !== fitGeneration) return;
      fitRun = capturedRun;
      if (capturedRun) onFitRun(capturedRun);
      renderProvenance();
      fit = next;
      $('fit3d-result').textContent = formatFitResult(next);
      $('fit3d-apply').disabled = !next.identifiable || !next.inDomain || !next.converged;
    } catch (error) { if (!disposed && error.name !== 'AbortError' && current === fitGeneration) $('fit3d-result').textContent = error.message; }
  }
  function setInput(next, provenance = null) {
    fileGeneration++;
    invalidateFit(); input = next;
    datasetRecord = provenance;
    renderProvenance();
    if (next) { settings.boundaryMode = next.domain.boundaryMode; $('oxygen3d-boundary').value = settings.boundaryMode; invalidateField(); runFit(); }
    else $('fit3d-result').textContent = 'No 3D dataset. Nothing is calibrated.';
    parameterOrigin = 'synthetic-controls'; notify();
  }
  function drawFlow() {
    const network = createTeachingNetwork(flow);
    try { flowResult = flow.enabled ? solveFlowNetwork(network) : { status: 'disabled', edgeFlows: [], nodePressures: [], boundaryFlows: [], maxInteriorResidual: 0, globalBalanceError: 0, units: 'dimensionless', message: 'Channels disabled; no network animation.' }; }
    catch (error) { flowResult = { status:'invalid', message:error.message }; }
    $('flow-status').textContent = `${flowResult.status} · drive ${flow.pressureDrive.toFixed(2)} · node residual ${(flowResult.maxInteriorResidual || 0).toExponential(2)} · balance ${(flowResult.globalBalanceError || 0).toExponential(2)}. ${flowResult.message}`;
    const tbody = $('flow-values'); tbody.replaceChildren();
    for (const edge of flowResult.edgeFlows || []) { const tr = document.createElement('tr'); for (const value of [edge.id, edge.flow.toFixed(6)]) { const td=document.createElement('td');td.textContent=value;tr.append(td); } tbody.append(tr); }
    const svg = $('flow-network'); svg.replaceChildren();
    const ns='http://www.w3.org/2000/svg';
    for (let i=0;i<3;i++) { const path=document.createElementNS(ns,'path'); path.setAttribute('d',`M35 75H75L110 ${35+i*40}H270L305 75H345`);path.setAttribute('fill','none');path.setAttribute('stroke','#267b72');path.setAttribute('stroke-width','3');svg.append(path); const label=document.createElementNS(ns,'text');label.setAttribute('x','130');label.setAttribute('y',String(27+i*40));label.textContent=`R${i+1} = ${flow.branchResistances[i].toPrecision(3)}`;svg.append(label); }
    onFlow(flowResult);
  }
  for (const id of ['oxygen3d-demand','oxygen3d-resolution','oxygen3d-boundary']) listen(id, 'change', () => {
    if (disposed) return;
    try { settings = validateOxygen3DSettings({ ...settings, demand: Number($('oxygen3d-demand').value), resolution: Number($('oxygen3d-resolution').value), boundaryMode: $('oxygen3d-boundary').value }); }
    catch (error) {
      $('oxygen3d-demand').value = settings.demand;
      $('oxygen3d-resolution').value = settings.resolution;
      $('oxygen3d-boundary').value = settings.boundaryMode;
      status(error.message);
      return;
    }
    parameterOrigin = 'synthetic-controls'; invalidateField(); invalidateFit();
    if (input && input.domain.boundaryMode !== settings.boundaryMode) { input = null; datasetRecord = null; renderProvenance(); $('fit3d-result').textContent='Dataset cleared: boundary mode changed.'; }
    notify();
  });
  listen('oxygen3d-solve', 'click', solve);
  for (const id of ['oxygen3d-axis','oxygen3d-slice']) listen(id, 'input', drawSlice);
  listen('fit3d-file', 'change', async event => {
    if (disposed) return;
    const file=event.target.files[0]; if(!file)return;
    const current = ++fileGeneration;
    input = null; datasetRecord = null;
    invalidateFit();
    try {
      if(file.size>MEASUREMENT_BYTES)throw new RangeError('Measurement file exceeds 256 KiB');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const record = await createDatasetRecord({ id: `dataset-${current}`, rawBytes: bytes, modelId: 'box-oxygen', importedAt: new Date().toISOString() });
      if (!disposed && current === fileGeneration) setInput(record.normalizedInput, record);
    }
    catch(error) { if (!disposed && current === fileGeneration) $('fit3d-result').textContent=error.message; } finally { event.target.value=''; }
  });
  listen('fit3d-example', 'click', async () => {
    if (disposed) return;
    const current = ++fileGeneration;
    input = null; datasetRecord = null; invalidateFit();
    const bytes = new TextEncoder().encode(oxygen3DExample());
    try {
      const record = await createDatasetRecord({ id: `dataset-${current}`, rawBytes: bytes, modelId: 'box-oxygen', importedAt: new Date().toISOString() });
      if (!disposed && current === fileGeneration) setInput(record.normalizedInput, record);
    } catch (error) { if (!disposed && current === fileGeneration) $('fit3d-result').textContent = error.message; }
  });
  listen('fit3d-clear', 'click', () => { if (!disposed) setInput(null); });
  listen('fit3d-run', 'click', runFit);
  listen('fit3d-apply', 'click', () => {
    if (disposed) return;
    const button = $('fit3d-apply');
    if (button.disabled || !fit?.inDomain || !fit.identifiable || !fit.converged) return;
    if (fitRun) fitRun = recordFitApplication(fitRun, { appliedAt: new Date().toISOString(), previousDemand: settings.demand, demand: fit.q });
    button.disabled = true;
    if (fitRun) onFitRun(fitRun);
    settings.demand=fit.q; parameterOrigin='explicit-fit-application';$('oxygen3d-demand').value=fit.q;
    renderProvenance();invalidateField();notify();solve();
  });
  for(let i=0;i<3;i++) listen(`flow-r${i}`, 'change', () => {
    if (disposed) return;
    try { const next=validateFlowSettings({...flow,branchResistances:[0,1,2].map(j=>Number($(`flow-r${j}`).value))});flow=next;drawFlow();notify(); }
    catch(error){$(`flow-r${i}`).value=flow.branchResistances[i];$('flow-status').textContent=error.message;}
  });
  return {
    setState(state) {
      if (disposed) return;
      fileGeneration++;
      client.invalidate(); generation++; result=null;fit=null;
      datasetRecord = null; fitRun = null;
      renderProvenance();
      $('oxygen3d-canvas').hidden = true; $('oxygen3d-values').textContent = '';
      settings={...state.oxygen3d.settings};parameterOrigin=state.oxygen3d.parameterOrigin;input=state.dataset;
      flow=validateFlowSettings(state.flow);
      $('oxygen3d-demand').value=settings.demand;$('oxygen3d-resolution').value=settings.resolution;$('oxygen3d-boundary').value=settings.boundaryMode;
      $('oxygen3d-slice').max=settings.resolution-1;$('oxygen3d-slice').value=Math.floor(settings.resolution/2);
      for(let i=0;i<3;i++)$(`flow-r${i}`).value=flow.branchResistances[i];
      invalidateFit();drawFlow();solve();if(input)runFit();
    },
    getFieldSnapshot() {
      if (!result) return { snapshot: null, reason: 'No solved box field yet. Solve the normalized box first.' };
      return {
        reason: null,
        snapshot: {
          modelId: 'box-oxygen',
          settings: { ...settings },
          parameterOrigin,
          generation,
          values: Float64Array.from(result.values),
          diagnostics: { converged: result.converged, inDomain: result.inDomain, min: result.min, max: result.max },
        },
      };
    },
    getMeasurementProvenance: () => structuredClone({ dataset: datasetRecord, fitRun }),
    refreshUnitContext() { if (!disposed && fit) $('fit3d-result').textContent = formatFitResult(fit); },
    setFlowControls(enabled,pressureDrive){if(!disposed&&(flow.enabled!==enabled||flow.pressureDrive!==pressureDrive)){flow={...flow,enabled,pressureDrive};drawFlow();}},
    getState:()=>({oxygen3d:{settings:{...settings},parameterOrigin},flow:{...flow,branchResistances:[...flow.branchResistances]},dataset:input}),
    diagnostics:()=>({oxygen3d:result?{converged:result.converged,center:result.center,residual:result.residualInfinity,balanceError:result.balanceError}:null,fit:fit?{q:fit.q,identifiable:fit.identifiable,inDomain:fit.inDomain,dataKind:fit.dataKind}:null,flow:flowResult}),
    dispose(){if(disposed)return;disposed=true;fileGeneration++; fitGeneration++; generation++; listeners.splice(0).forEach(remove=>remove()); client.dispose();},
  };
}