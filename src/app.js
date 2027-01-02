import { DEFAULTS, STAGES, sample, snapshot } from './model.js';
import { createLab } from './scene.js';
import { PROCEDURE_STEPS, createProcedureState, toggleCheck, stepProgress, isStageUnlocked, unlockedStages, clampTime, setMode, procedureSummary, nextGate } from './procedure.js';
import { NO_CALIBRATION, fitSlabDemand, calibrationExample } from './calibration.js';
import { createAnalysisClient } from './analysis-client.js';
import { createAnalysisUI } from './analysis-ui.js';
import { createScientificViewUI } from './scientific-view-ui.js';
import { createModelExplorationUI } from './model-exploration-ui.js';
import { createExplorationClient } from './exploration-client.js';
import { createResearchCockpitUI } from './research-cockpit-ui.js';
import { oxygenProfile } from './oxygen.js';
import { createTeachingNetwork, solveFlowNetwork } from './flow.js';
import { createNozzleShearUI } from './nozzle-shear-ui.js';
import { createVascularSupplyUI } from './vascular-supply-ui.js';
import { renderCrossSections } from './vascular-cross-sections.js';
import { createCrossReferenceUI } from './cross-reference-ui.js';
import { serializeScenario, parseScenario, defaultAnalyses } from './scenario.js';
import { SCENARIO_BYTES, MEASUREMENT_BYTES } from './validation.js';
import { createCellLearningUI } from './cell-learning-ui.js';
import { getEnvironmentSpecs } from './environment.js';
import { createWorkspaceShell } from './workspace-shell.js';
import { shouldAdvanceFrame, shouldDrawFrame } from './frame-policy.js';
import { applyScenarioTransaction } from './scenario-application.js';
import { createConvergenceStudyUI } from './convergence-study-ui.js';
import { captureSlabMeasurement } from './slab-measurement.js';
import { sweepBaseInputs } from './sweep-presets.js';
import { createRunRegistry } from './run-records.js';
import { serializeStudyArtifact } from './convergence-study.js';
import { createHypothesisWorkspace } from './hypothesis-workspace.js';
import { createResearchDraftUI } from './research-draft-ui.js';
import { createTradeoffExplorerUI } from './tradeoff-explorer-ui.js';
import { cutPlaneSliceIndex } from './layer-cut-readout.js';
import { createLayerCutReadoutUI } from './layer-cut-readout-ui.js';
import { extractOxygenSlice } from './oxygen3d.js';
import { defaultScientificViewState } from './scientific-view-state.js';
import { createResearchProgramGraphUI } from './research-program-graph-ui.js';
import { createEvidenceLedgerUI } from './evidence-ledger-ui.js';
import { createScenarioPresetsUI } from './scenario-presets-ui.js';
import { createShortcutsDrawerUI } from './shortcuts-drawer-ui.js';
import { createGpuStudiesUI } from './gpu-studies-ui.js';
import { formatPhysicalCalibrationSummary } from './unit-bridge.js';
import { MAX_CONSTRUCT_CELLS, getPrintingWorkflow, sceneCellLayoutForWorkflow, stageCopyForWorkflow, validatePrintingWorkflowId } from './printing-workflows.js';
import { createUnitBridgeUI } from './unit-bridge-ui.js';
import { createTransientOxygenUI } from './transient-oxygen-ui.js';
import { createExperimentBenchmarksUI } from './experiment-benchmarks-ui.js';

const $ = id => document.getElementById(id);
let parameters = { ...DEFAULTS }, time = 0, playing = false, last = 0, lab = null;
let printingWorkflow = 'scaffold-first';
let exportUrl;
let procedureState = createProcedureState();
let calibration = { ...NO_CALIBRATION };
let cameraView = 'lab', environmentTheme = 'lab', analysisUI = null;
let importGeneration = 0, calibrationGeneration = 0;
let crossRefUI = null, activeWorkspaceArea = 'studio', workspaceShell = null;
let presentationUI = null, refreshScientificOverlays = () => {};
let layerCutReadoutUI = null, tradeoffExplorerUI = null, programGraphUI = null;
let scenarioPresetsUI = null, shortcutsDrawerUI = null, evidenceLedgerUI = null;
let gpuStudiesUI = null, gpuOverlayEdges = null;
let unitBridgeUI = null, transientOxygenUI = null, experimentBenchmarksUI = null;
const learningUI = createCellLearningUI({ elements: $, onStateChange: () => { scenarioPresetsUI?.clearActive?.(); programGraphUI?.render?.(); } });
// Bounded in-memory capture of native fit/model/sweep/study work for inspectable history and
// explicit exchange export. Nothing here is auto-applied, uploaded or validated scientifically.
const runRegistry = createRunRegistry();
let sweepRunCounter = 0, studyRunCounter = 0;
// Assigned once the cockpit exists; captureRun is only invoked after module initialization,
// but a plain binding keeps the call site free of temporal-dead-zone hazards.
let cockpitForRuns = null;
function uniqueNativeRunId(baseId) {
  const occupied = new Set([
    ...runRegistry.list().map(record => record.id),
    ...(cockpitForRuns?.getState?.().modelRuns ?? []).map(run => run.id).filter(Boolean),
  ]);
  if (!occupied.has(baseId)) return baseId;
  const match = /^(.*?)(\d+)$/.exec(baseId);
  const prefix = match ? match[1] : `${baseId}-`;
  let counter = match ? Number(match[2]) + 1 : 2;
  while (occupied.has(`${prefix}${counter}`)) counter++;
  return `${prefix}${counter}`;
}
function captureRun(partial) {
  const id = uniqueNativeRunId(partial.id);
  const artifactFileName = partial.artifactFileName && id !== partial.id && partial.artifactFileName.includes(partial.id)
    ? partial.artifactFileName.replace(partial.id, id)
    : partial.artifactFileName;
  const { record, evicted } = runRegistry.add({
    ...partial,
    id,
    ...(artifactFileName ? { artifactFileName } : {}),
    graphicsMode: lab ? 'webgl' : 'fallback',
  });
  if (evicted) console.info(`Run registry is bounded; ${evicted.id} aged out of the retained history.`);
  cockpitForRuns?.refreshRuns?.();
  return record;
}
function drawOxygen() {
  const result = oxygenProfile(Number($('demand').value));
  $('demand-value').textContent = result.demand.toFixed(2);
  $('oxygen-center').textContent = result.center.toFixed(2);
  $('oxygen-line').setAttribute('points', result.profile.map(p => `${20 + 360 * (p.x + 1) / 2},${110 - 90 * p.concentration}`).join(' '));
  $('oxygen-graph').setAttribute('aria-label', `Illustrative oxygen profile. Dimensionless center concentration ${result.center.toFixed(2)}, boundary concentration 1.`);
  refreshScientificOverlays();
  layerCutReadoutUI?.refresh?.();
  unitBridgeUI?.refreshSlabUnits?.();
}
$('demand').addEventListener('input', () => { scenarioPresetsUI?.clearActive?.(); drawOxygen(); });
drawOxygen();
const stageButtons = STAGES.map((stage, index) => {
  const b = document.createElement('button'); b.innerHTML = `<span class="stage-number">0${index + 1}</span>${stage.short}`;
  b.setAttribute('aria-label', stage.title); b.addEventListener('click', () => { if (!isStageUnlocked(procedureState, index)) return; time = clampTime(procedureState, index + .001); pause(); render(); });
  $('stages').append(b); return b;
});
function pause() { playing = false; $('play').textContent = 'Play sequence'; }
try { lab = createLab($('scene')); }
catch (error) { $('webgl-error').hidden = false; $('webgl-error').textContent = `3D rendering is unavailable (${error.message}). You can still explore every stage, adjust the synthetic model and export a scenario. Try a WebGL2-capable browser with hardware acceleration.`; }
const CAMERA_LABELS = Object.freeze({ lab: 'LAB OVERVIEW', construct: 'CONSTRUCT VIEW', top: 'TOP VIEW' });
const PRESENTATION_CONTROL_IDS = Object.freeze(['presentation-scale', 'presentation-representation', 'presentation-cut-axis', 'presentation-cut-fraction', 'presentation-motion']);
const qualitySelect = $('render-quality');
qualitySelect.disabled = !lab;
$('magnify-construct').disabled = !lab;
if (!lab) {
  $('magnify-construct').checked = false;
  $('magnifier-frame').hidden = true;
  for (const id of PRESENTATION_CONTROL_IDS) $(id).disabled = true;
  $('presentation-notice').textContent = '3D multiscale presentation views require WebGL. Controls are disabled while WebGL is unavailable; scenario controls, models and research library remain usable.';
  $('presentation-overlay-list').replaceChildren();
  const unavailableLegend = document.createElement('p');
  unavailableLegend.className = 'micro';
  unavailableLegend.textContent = 'Presentation overlays are unavailable without WebGL.';
  $('presentation-legend').replaceChildren(unavailableLegend);
  $('presentation-selection').textContent = 'WebGL unavailable: presentation views and 3D overlays are disabled.';
}
qualitySelect.addEventListener('change', () => {
  lab?.setQuality(qualitySelect.value);
  if (presentationUI) presentationUI.setState({ ...presentationUI.getState(), quality: qualitySelect.value });
});
function buildFlowOverlayEdges(flowState) {
  const net = createTeachingNetwork(flowState);
  const solved = solveFlowNetwork(net);
  const byId = new Map(net.nodes.map(node => [node.id, node.position]));
  const flowByEdge = new Map(solved.edgeFlows.map(edge => [edge.id, Math.abs(edge.flow)]));
  const branchZ = { 'branch-0': -0.35, 'branch-1': 0, 'branch-2': 0.35 };
  const maxBranchFlow = Math.max(1e-9, ...Object.keys(branchZ).map(id => flowByEdge.get(id) ?? 0));
  const yBase = 0.9;
  const edges = [];
  for (const edge of net.edges) {
    const from = byId.get(edge.from), to = byId.get(edge.to);
    const zOffset = branchZ[edge.id];
    if (zOffset === undefined) {
      edges.push({ from: [from[0], from[1] + yBase, from[2]], to: [to[0], to[1] + yBase, to[2]] });
      continue;
    }
    const share = (flowByEdge.get(edge.id) ?? 0) / maxBranchFlow;
    const archY = yBase + 0.06 + 0.34 * share;
    const midX = (from[0] + to[0]) / 2;
    if (zOffset !== 0) {
      edges.push({ from: [from[0], from[1] + yBase, from[2]], to: [from[0], from[1] + yBase, from[2] + zOffset] });
      edges.push({ from: [to[0], to[1] + yBase, to[2] + zOffset], to: [to[0], to[1] + yBase, to[2]] });
    }
    edges.push({ from: [from[0], from[1] + yBase, from[2] + zOffset], to: [midX, archY, from[2] + zOffset] });
    edges.push({ from: [midX, archY, to[2] + zOffset], to: [to[0], to[1] + yBase, to[2] + zOffset] });
  }
  return edges;
}
if (lab) {
  const syncScientificOverlays = state => {
    lab.presentation.clearOverlays();
    const activeIds = [];
    const unavailableNotes = [];
    for (const id of state.overlayIds) {
      if (id === 'box-oxygen-slice') {
        const fieldSnapshot = analysisUI?.getFieldSnapshot?.();
        if (!fieldSnapshot?.snapshot) {
          unavailableNotes.push(`box-oxygen-slice unavailable: ${fieldSnapshot?.reason || 'No solved box field yet.'}`);
          continue;
        }
        const n = fieldSnapshot.snapshot.settings.resolution;
        const sliceAxis = state.cutPlane?.axis ?? 'z';
        const sliceIndex = cutPlaneSliceIndex(n, state.cutPlane);
        const slice = extractOxygenSlice(fieldSnapshot.snapshot, sliceAxis, sliceIndex);
        lab.presentation.setOverlay(id, { values: slice.values, width: n, height: n }, { applyClip: false });
        activeIds.push(id);
      } else if (id === 'slab-profile') {
        const profile = oxygenProfile(Number($('demand').value), 33).profile.map(point => point.concentration);
        lab.presentation.setOverlay(id, { values: Float64Array.from(profile), width: 33, height: 1 }, { applyClip: false });
        activeIds.push(id);
      } else if (id === 'flow-network') {
        const flowState = analysisUI?.getState?.().flow ?? { enabled: true, pressureDrive: .6, branchResistances: [1, 1, 1] };
        if (!flowState.enabled) {
          unavailableNotes.push('flow-network unavailable: channels are disabled.');
          continue;
        }
        lab.presentation.setOverlay(id, { edges: gpuOverlayEdges ?? buildFlowOverlayEdges(flowState) }, { applyClip: false });
        activeIds.push(id);
      } else {
        lab.presentation.setOverlay(id, { marker: true }, { applyClip: false });
        activeIds.push(id);
      }
    }
    lab.presentation.setCutPlane(state.cutPlane);
    const parts = [];
    if (activeIds.length) parts.push(`Overlays active: ${activeIds.join(', ')}. Legends state each layer's limits.`);
    if (unavailableNotes.length) parts.push(unavailableNotes.join(' '));
    $('presentation-selection').textContent = parts.join(' ');
    layerCutReadoutUI?.refresh?.();
  };
  presentationUI = createScientificViewUI({
    elements: $,
    onStateChange: state => {
      try {
        lab.presentation.setScale(state.scale);
        lab.presentation.setRepresentation(state.representation);
        lab.presentation.setMotion(state.motion);
        lab.setQuality(state.quality);
        qualitySelect.value = state.quality;
        syncScientificOverlays(state);
        syncViewLabelAndCameras();
      } catch (error) {
        $('presentation-selection').textContent = error.message;
      }
    },
  });
  refreshScientificOverlays = () => {
    try {
      syncScientificOverlays(presentationUI.getState());
    } catch (error) {
      $('presentation-selection').textContent = error.message;
    }
  };
}
const modelExplorationUI = createModelExplorationUI({
  elements: $,
  client: createExplorationClient(),
  getInputs: () => {
    const modelId = $('sweep-model')?.value || 'slab-oxygen';
    // The live demand slider stays the slab base value it always was; other models use only
    // their synthetic presets. Axis values override base inputs per enumerated point.
    return {
      modelId,
      baseInputs: sweepBaseInputs(modelId, modelId === 'slab-oxygen' ? { demand: Number($('demand').value) } : {}),
    };
  },
  onRun: result => {
    sweepRunCounter++;
    captureRun({
      id: `sweep-${result.spec.modelId}-${sweepRunCounter}`, kind: 'sweep-run', modelId: result.spec.modelId,
      status: result.status, createdAt: new Date().toISOString(),
      payload: { spec: result.spec, summary: result.summary, points: result.points },
      artifactFileName: `sweep-${result.spec.modelId}-${sweepRunCounter}.json`,
    });
  },
});
const hypothesisWorkspace = createHypothesisWorkspace();
let researchDraftUI = null;
const researchCockpit = createResearchCockpitUI({
  elements: $, runRegistry, workspace: hypothesisWorkspace,
  onEditCard: card => researchDraftUI?.loadExternalCard(card),
});
cockpitForRuns = researchCockpit;
researchDraftUI = createResearchDraftUI({
  elements: $,
  workspace: hypothesisWorkspace,
  onChange: ({ hypotheses, queries }) => {
    // Drafts replace same-id records; imported records, pending previews, attached
    // artifacts, downloads and native run selections are preserved beside them.
    researchCockpit.syncDrafts({ hypotheses, queries });
  },
});
for (const key of ['spacing', 'layers', 'population', 'perfusion', 'channels', 'recipient']) {
  $(key).addEventListener('input', () => {
    parameters[key] = key === 'channels' ? $(key).checked : key === 'recipient' ? $(key).value : Number($(key).value);
    scenarioPresetsUI?.clearActive?.();
    crossRefUI?.refresh();
    render();
  });
}
$('timeline').addEventListener('input', () => { scenarioPresetsUI?.clearActive?.(); time = clampTime(procedureState, Number($('timeline').value)); pause(); render(); });
$('play').addEventListener('click', () => { if (time >= 4.999) time = 0; playing = !playing; $('play').textContent = playing ? 'Pause sequence' : 'Play sequence'; });
$('reset').addEventListener('click', () => { scenarioPresetsUI?.clearActive?.(); time = 0; pause(); render(); });
$('cutaway').addEventListener('change', () => { scenarioPresetsUI?.clearActive?.(); render(); });
function syncViewLabelAndCameras() {
  const activeScale = lab?.presentation?.scale?.() ?? 'laboratory';
  const inLab = activeScale === 'laboratory';
  $('view-label').textContent = inLab
    ? (CAMERA_LABELS[cameraView] ?? `${cameraView.toUpperCase()} VIEW`)
    : `${activeScale.toUpperCase()} PRESENTATION`;
  document.querySelectorAll('[data-camera]').forEach(b => b.setAttribute('aria-pressed', String(inLab && b.dataset.camera === cameraView)));
}
function updateCameraButtons() { syncViewLabelAndCameras(); }
document.querySelectorAll('[data-camera]').forEach(b => b.addEventListener('click', () => {
  scenarioPresetsUI?.clearActive?.();
  cameraView = b.dataset.camera;
  lab?.view(cameraView);
  syncViewLabelAndCameras();
}));
updateCameraButtons();
const environmentAttribution = id => getEnvironmentSpecs().find(s => s.id === id)?.attribution || '';
$('environment').addEventListener('change', event => { scenarioPresetsUI?.clearActive?.(); environmentTheme = event.target.value; lab?.setEnvironment(environmentTheme); $('environment-attribution').textContent = environmentAttribution(environmentTheme); });
$('environment-attribution').textContent = environmentAttribution('lab');
$('magnify-construct').addEventListener('change', event => { lab?.setMagnified(event.target.checked); $('magnifier-frame').hidden = !event.target.checked || !lab; });
const disposeCrossSections = renderCrossSections($('vascular-cross-sections'));
function scenarioState() {
  const analysis = analysisUI?.getState();
  return { parameters, time, procedure: procedureState, view: { camera: cameraView, reveal: $('cutaway').checked, environment: environmentTheme }, analyses: { ...(analysis ? { oxygen3d: analysis.oxygen3d, flow: { ...analysis.flow, enabled: parameters.channels, pressureDrive: parameters.perfusion } } : defaultAnalyses(parameters)), nozzleShear: nozzleUI.getState(), vascularSupply: vascularUI.getState(), crossReference: crossRefUI.getState(), slab: { demand: Number($('demand').value) } }, datasets: { slab: calibration.status === 'loaded' ? calibration.input : null, oxygen3d: analysis?.dataset || null }, learning: learningUI.getState() };
}
$('export').addEventListener('click', () => {
  if (exportUrl) URL.revokeObjectURL(exportUrl);
  exportUrl = URL.createObjectURL(new Blob([serializeScenario(scenarioState())], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = exportUrl; a.download = 'bioprinting-scenario.json'; a.click();
});
// ---- Procedure walkthrough, gated progression and local calibration import ----
const gateMessage = document.createElement('span'); gateMessage.className = 'gate-message'; $('gate-strip').append(gateMessage);
const gateControls = document.createElement('span'); gateControls.className = 'gate-controls';
gateControls.innerHTML = '<label class="gate-toggle"><input id="free-exploration" type="checkbox"> Free exploration</label>';
const restartButton = document.createElement('button'); restartButton.id = 'restart-walkthrough'; restartButton.type = 'button'; restartButton.textContent = 'Restart walkthrough';
gateControls.append(restartButton); $('gate-strip').append(gateControls);
restartButton.addEventListener('click', () => { scenarioPresetsUI?.clearActive?.(); procedureState = setMode(createProcedureState(), procedureState.mode); time = 0; pause(); render(); });
$('free-exploration').addEventListener('change', event => { scenarioPresetsUI?.clearActive?.(); procedureState = setMode(procedureState, event.target.checked ? 'free' : 'gated'); time = clampTime(procedureState, time); render(); });
const stepCards = PROCEDURE_STEPS.map(step => {
  const li = document.createElement('li'); li.className = 'procedure-step';
  const head = document.createElement('div'); head.className = 'step-head';
  const badge = document.createElement('span'); badge.className = 'step-stage'; badge.textContent = `Stage ${step.stage + 1}`;
  const title = document.createElement('strong'); title.textContent = step.title;
  const view = document.createElement('button'); view.type = 'button'; view.className = 'step-view'; view.textContent = 'View in simulator';
  view.addEventListener('click', () => { if (!isStageUnlocked(procedureState, step.stage)) return; time = clampTime(procedureState, step.stage + .001); pause(); render(); document.getElementById('viewport').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  head.append(badge, title, view); li.append(head);
  const purpose = document.createElement('p'); purpose.className = 'step-purpose'; purpose.textContent = step.purpose; li.append(purpose);
  const basis = document.createElement('p'); basis.className = 'step-basis';
  step.publishedBasis.forEach((b, i) => { if (i) basis.append(' · '); const a = document.createElement('a'); a.href = b.url; a.target = '_blank'; a.rel = 'noreferrer'; a.textContent = b.label; basis.append(a); });
  const note = document.createElement('span'); note.className = 'step-note'; note.textContent = ` ${step.publishedBasis.map(b => b.note).join(' ')}`; basis.append(note); li.append(basis);
  const checks = document.createElement('div'); checks.className = 'step-checks';
  const inputs = step.virtualChecks.map(check => {
    const label = document.createElement('label'); label.className = 'step-check';
    const input = document.createElement('input'); input.type = 'checkbox'; input.dataset.checkId = check.id;
    input.addEventListener('change', () => { scenarioPresetsUI?.clearActive?.(); procedureState = toggleCheck(procedureState, check.id); render(); });
    label.append(input, ` ${check.label}`); checks.append(label); return input;
  });
  li.append(checks);
  const unknowns = document.createElement('p'); unknowns.className = 'step-unknowns'; unknowns.textContent = `Not established here: ${step.unknowns.join(' ')}`; li.append(unknowns);
  $('procedure-steps').append(li); return { li, inputs, view, step };
});
let lastProcedureKey = '';
function updateWalkthrough() {
  const key = JSON.stringify([procedureState.mode, procedureState.completedChecks]);
  if (key === lastProcedureKey) return; lastProcedureKey = key;
  const unlocked = unlockedStages(procedureState);
  stepCards.forEach(({ li, inputs, view, step }) => {
    inputs.forEach(input => { input.checked = procedureState.completedChecks.includes(input.dataset.checkId); });
    const progress = stepProgress(procedureState, step);
    li.classList.toggle('step-complete', progress === 1);
    view.disabled = !unlocked[step.stage];
    li.classList.toggle('step-locked', !unlocked[step.stage]);
  });
  const summary = procedureSummary(procedureState);
  $('procedure-progress').textContent = `${summary.checksComplete}/${summary.checks} checkpoints · ${summary.stepsComplete}/${summary.steps} steps`;
  const gate = nextGate(procedureState);
  gateMessage.textContent = procedureState.mode === 'free' ? 'Free exploration: all stages unlocked.' : gate ? `Complete ${gate.remainingChecks.length} checkpoint${gate.remainingChecks.length === 1 ? '' : 's'} in "${STAGES[gate.stage - 1].short}" to unlock "${STAGES[gate.stage].short}".` : 'All stages unlocked.';
  $('free-exploration').checked = procedureState.mode === 'free';
}
function showCalibration(errorMessage) {
  $('calibration-provenance').textContent = JSON.stringify(calibration.provenance ?? {
    dataset: null, fitRun: null, notice: 'No original-byte provenance captured; restored scenarios do not attest imported bytes.' }, null, 2);
  const box = $('calibration-result');
  box.replaceChildren();
  if (errorMessage) { box.className = 'calibration-result error'; box.textContent = errorMessage; return; }
  if (calibration.status === 'no-dataset') { box.className = 'calibration-result'; box.textContent = NO_CALIBRATION.message; return; }
  box.className = 'calibration-result loaded';
  const fit = calibration.fit;
  const line = (label, value) => { const row = document.createElement('p'); const strong = document.createElement('strong'); strong.textContent = value; const span = document.createElement('span'); span.textContent = label; row.append(strong, span); box.append(row); };
  line('dimensionless demand estimate q (assumption-bound)', fit.q.toFixed(3));
  line('measurement pairs (n)', String(fit.n));
  line('data provenance (unverified declaration)', fit.dataKind);
  line('residual std of per-pair estimates', fit.residualStd.toFixed(3));
  const unc = fit.uncertainty;
  if (unc?.estimable && Number.isFinite(unc.ci95Low) && Number.isFinite(unc.ci95High)) {
    line(`95% CI for q (Student-t, dof=${unc.degreesOfFreedom})`, `[${unc.ci95Low.toFixed(3)}, ${unc.ci95High.toFixed(3)}] (±${unc.halfWidth95.toFixed(3)})`);
    line('sample std / SE of per-pair q', `${unc.sampleStd.toFixed(3)} / ${unc.standardError.toFixed(3)}`);
  } else if (unc) {
    line('95% CI for q', `Not estimable (n=${fit.n}, dof=0; requires ≥ 2 measurements)`);
  }
  const unitCtx = unitBridgeUI?.getActiveUnitContext?.();
  const physSummary = formatPhysicalCalibrationSummary(fit, unitCtx);
  if (physSummary) {
    line(`mapped physical Vmax (${unitCtx.label}, L=${Number(unitCtx.halfThicknessMm).toPrecision(3)} mm, ${unitCtx.parameterOrigin}; set in Models → 1D oxygen slab)`, physSummary.valueText);
    const noteText = physSummary.outOfDomain
      ? (unc?.note || physSummary.note || '')
      : (unc?.note && physSummary.note && unc.note !== physSummary.note
        ? `${unc.note} ${physSummary.note}`
        : (physSummary.note || unc?.note || ''));
    if (noteText) {
      const physNote = document.createElement('p');
      physNote.className = 'micro';
      physNote.textContent = noteText;
      box.append(physNote);
    }
  }
  if (!fit.inDomain) { const warn = document.createElement('p'); warn.className = 'calibration-warning'; warn.textContent = 'Estimate falls outside the model domain [0, 2]; the slab assumptions do not hold for these values.'; box.append(warn); }
  const notice = document.createElement('p'); notice.className = 'micro'; notice.textContent = `${fit.assumptionNotice} Source: ${fit.sourceCitation}`; box.append(notice);
}
$('calibration-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  const current = ++calibrationGeneration;
  calibration = { ...NO_CALIBRATION }; showCalibration();
  const demand = Number($('demand').value), importedAt = new Date().toISOString();
  try {
    if (file.size > MEASUREMENT_BYTES) throw new RangeError('Measurement file exceeds 256 KiB');
    const next = await captureSlabMeasurement({ rawBytes: new Uint8Array(await file.arrayBuffer()), id: `slab-${current}`, demand, importedAt });
    if (current !== calibrationGeneration) return;
    calibration = next; showCalibration();
    if (next.provenance?.fitRun) {
      captureRun({ id: `slab-fit-${current}`, kind: 'fit-run', modelId: 'slab-oxygen', status: next.provenance.fitRun.status,
        createdAt: next.provenance.fitRun.finishedAt, payload: next.provenance.fitRun, datasetRecordId: next.provenance.fitRun.datasetId });
    }
  }
  catch (error) { if (current === calibrationGeneration) showCalibration(error.message); }
  finally { event.target.value = ''; }
  render();
});
$('load-example').addEventListener('click', async () => {
  const current = ++calibrationGeneration;
  calibration = { ...NO_CALIBRATION }; showCalibration();
  try {
    const next = await captureSlabMeasurement({ rawBytes: new TextEncoder().encode(calibrationExample()), id: `slab-${current}`,
      demand: Number($('demand').value), importedAt: new Date().toISOString() });
    if (current === calibrationGeneration) {
      calibration = next; showCalibration();
      if (next.provenance?.fitRun) {
        captureRun({ id: `slab-fit-${current}`, kind: 'fit-run', modelId: 'slab-oxygen', status: next.provenance.fitRun.status,
          createdAt: next.provenance.fitRun.finishedAt, payload: next.provenance.fitRun, datasetRecordId: next.provenance.fitRun.datasetId });
      }
    }
  } catch (error) { if (current === calibrationGeneration) showCalibration(error.message); }
});
$('clear-calibration').addEventListener('click', () => { calibrationGeneration++; calibration = { ...NO_CALIBRATION }; showCalibration(); });
showCalibration();
analysisUI = createAnalysisUI({
  elements: $,
  client: createAnalysisClient(),
  onStateChange: () => { unitBridgeUI?.refreshBox3DUnits?.(); unitBridgeUI?.refreshStoryboardUnits?.(); },
  onInputRevert: () => { unitBridgeUI?.refreshBox3DUnits?.(); },
  onFlow: result => { lab?.setFlowResult(result); refreshScientificOverlays(); gpuStudiesUI?.refreshFlowDrive?.(); unitBridgeUI?.refreshStoryboardUnits?.(); },
  onFieldChange: () => { refreshScientificOverlays(); layerCutReadoutUI?.refresh?.(); gpuStudiesUI?.refreshSurrogateComparison?.(); unitBridgeUI?.refreshBox3DUnits?.(); },
  getGpuConvergenceReference: spec => gpuStudiesUI?.getConvergenceReference?.(spec) ?? null,
  getUnitContext: () => unitBridgeUI?.getActiveUnitContext?.() ?? null,
  onFitRun: record => captureRun({
    id: `box-${record.id}${record.application ? '-applied' : ''}`, kind: 'fit-run', modelId: 'box-oxygen', status: record.status,
    createdAt: record.application ? record.application.appliedAt : record.finishedAt,
    payload: record, datasetRecordId: record.datasetId,
  }),
});
const convergenceStudyUI = createConvergenceStudyUI({ elements: $, getSettings: () => analysisUI.getState().oxygen3d.settings,
  getGpuConvergenceReference: spec => gpuStudiesUI?.getConvergenceReference?.(spec) ?? null,
  onRun: (result, artifact) => {
    studyRunCounter++;
    const studyArtifact = artifact ?? serializeStudyArtifact(result, { createdAt: new Date().toISOString() });
    captureRun({
      id: `study-box-oxygen-${studyRunCounter}`, kind: 'study-run', modelId: 'box-oxygen', status: result.status,
      createdAt: studyArtifact.createdAt, payload: studyArtifact,
      artifactFileName: `convergence-study-study-${studyRunCounter}.json`,
    });
  } });
gpuStudiesUI = createGpuStudiesUI({
  elements: $,
  getPcgSnapshot: () => analysisUI?.getFieldSnapshot?.() ?? { snapshot: null, reason: 'No solved box field yet.' },
  getFlowDrive: () => parameters.perfusion,
  onOverlayTopologyChange: edges => {
    gpuOverlayEdges = edges;
    refreshScientificOverlays();
  },
  onLoaded: () => {
    analysisUI?.refreshGpuReference?.();
  },
});
unitBridgeUI = createUnitBridgeUI({
  elements: $,
  getSlabDemand: () => {
    const raw = $('demand')?.value;
    return raw === undefined || raw === null || String(raw).trim() === '' ? NaN : Number(raw);
  },
  setSlabDemand: q => {
    $('demand').value = String(q);
    scenarioPresetsUI?.clearActive?.();
    drawOxygen();
  },
  getBox3DDemand: () => {
    const raw = $('oxygen3d-demand')?.value;
    return raw === undefined || raw === null || String(raw).trim() === '' ? NaN : Number(raw);
  },
  getStoryboardParameters: () => ({ ...parameters }),
  getFlowState: () => analysisUI?.getState?.().flow ?? null,
  onUnitContextChange: () => {
    showCalibration();
    analysisUI?.refreshUnitContext?.();
  },
});
$('oxygen3d-demand')?.addEventListener('input', () => {
  unitBridgeUI?.refreshBox3DUnits?.();
});
transientOxygenUI = createTransientOxygenUI({
  elements: $,
  getBox3DSettings: () => analysisUI?.getState?.().oxygen3d?.settings ?? {
    demand: Number($('oxygen3d-demand').value),
    boundaryMode: $('oxygen3d-boundary').value,
  },
});
experimentBenchmarksUI = createExperimentBenchmarksUI({
  elements: $,
  scheduleOnInit: false,
});
$('printing-workflow')?.addEventListener('change', event => {
  try {
    printingWorkflow = validatePrintingWorkflowId(event.target.value);
    scenarioPresetsUI?.clearActive?.();
    transientOxygenUI?.setWorkflow?.(printingWorkflow);
    render();
  } catch {
    event.target.value = printingWorkflow;
  }
});
const nozzleUI = createNozzleShearUI({ elements: $, onStateChange: () => { scenarioPresetsUI?.clearActive?.(); crossRefUI?.refresh(); tradeoffExplorerUI?.refresh?.(); } });
const vascularUI = createVascularSupplyUI({ elements: $, onStateChange: () => { scenarioPresetsUI?.clearActive?.(); crossRefUI?.refresh(); tradeoffExplorerUI?.refresh?.(); } });
crossRefUI = createCrossReferenceUI({ elements: $, onStateChange: () => {}, getStoryboard: () => ({ ...parameters }), getNozzle: () => nozzleUI.getState(), getVascular: () => vascularUI.getState() });
tradeoffExplorerUI = createTradeoffExplorerUI({
  elements: $,
  getNozzleState: () => nozzleUI.getState(),
  getVascularState: () => vascularUI.getState(),
});
layerCutReadoutUI = createLayerCutReadoutUI({
  elements: $,
  getParameters: () => ({ ...parameters }),
  getPresentationState: () => presentationUI?.getState?.() ?? defaultScientificViewState(),
  getBoxSnapshot: () => analysisUI?.getFieldSnapshot?.() ?? { snapshot: null, reason: null },
  getSlabDemand: () => Number($('demand').value),
  onLayerScrubChange: summary => {
    lab?.presentation?.setConstructBuild?.(parameters, summary.visibleLayers);
  },
  webglAvailable: Boolean(lab),
});
workspaceShell = createWorkspaceShell({ root: document, onAreaChange: area => { activeWorkspaceArea = area; if (area !== 'studio' && playing) pause(); if (area === 'models') experimentBenchmarksUI?.scheduleBenchmarksRender?.(); } });
programGraphUI = createResearchProgramGraphUI({
  elements: $,
  getSelectedBuildIds: () => learningUI.getState().researchProgram.selectedNodeIds,
  onToggleBuildNode: nodeId => {
    const cb = $(`program-node-${nodeId}`);
    if (!cb) return;
    cb.checked = !cb.checked;
    cb.dispatchEvent(new Event('change'));
  },
  onOpenAtlasTarget: targetId => {
    const atlasPanel = $('atlas-targets')?.closest?.('.learning > article.panel');
    if (atlasPanel?.id && workspaceShell) workspaceShell.openResearchCard(atlasPanel.id, { updateHash: true, scroll: true });
    const targetInput = $(`atlas-target-${targetId}`);
    targetInput?.focus?.();
  },
});
evidenceLedgerUI = createEvidenceLedgerUI({ elements: $ });
analysisUI.setState({ ...defaultAnalyses(parameters), dataset: null });
function prepareScenarioApplication(raw) {
  const scenario = parseScenario(JSON.stringify(raw)).scenario;
  const nextCalibration = scenario.datasets.slab ? { status: 'loaded', input: scenario.datasets.slab, fit: fitSlabDemand(scenario.datasets.slab) } : { ...NO_CALIBRATION };
  return { scenario, nextCalibration };
}
function commitScenarioApplication({ scenario, nextCalibration }) {
  calibrationGeneration++; pause(); parameters = { ...scenario.parameters }; time = scenario.time; procedureState = scenario.procedure; calibration = nextCalibration;
  printingWorkflow = 'scaffold-first';
  if ($('printing-workflow')) $('printing-workflow').value = 'scaffold-first';
  transientOxygenUI?.setWorkflow?.('scaffold-first');
  for (const key of Object.keys(parameters)) { if (key === 'channels') $(key).checked = parameters[key]; else $(key).value = parameters[key]; }
  $('demand').value = scenario.analyses.slab.demand; drawOxygen();
  $('cutaway').checked = scenario.view.reveal; cameraView = scenario.view.camera; lab?.view(cameraView); $('view-label').textContent = CAMERA_LABELS[cameraView] ?? `${cameraView.toUpperCase()} VIEW`;
  updateCameraButtons();
  environmentTheme = scenario.view.environment; $('environment').value = environmentTheme; lab?.setEnvironment(environmentTheme); $('environment-attribution').textContent = environmentAttribution(environmentTheme);
  learningUI.setState(scenario.learning);
  programGraphUI?.render?.();
  analysisUI.setState({ ...scenario.analyses, dataset: scenario.datasets.oxygen3d }); nozzleUI.setState(scenario.analyses.nozzleShear); vascularUI.setState(scenario.analyses.vascularSupply); crossRefUI.setState(scenario.analyses.crossReference); tradeoffExplorerUI?.refresh?.(); layerCutReadoutUI?.setVisibleLayers?.(null); showCalibration(); render();
}
function applyScenario(scenario) {
  return applyScenarioTransaction(scenario, {
    snapshot: () => JSON.parse(serializeScenario(scenarioState())),
    prepare: prepareScenarioApplication,
    commit: commitScenarioApplication,
  });
}
scenarioPresetsUI = createScenarioPresetsUI({
  elements: $,
  onApplyScenario: scenario => applyScenario(scenario),
});
shortcutsDrawerUI = createShortcutsDrawerUI({
  elements: $,
  actions: {
    activateArea: area => workspaceShell?.activate?.(area, { updateHash: true }),
    togglePlay: () => {
      if (activeWorkspaceArea !== 'studio') return false;
      $('play').click();
      return true;
    },
    resetTimeline: () => {
      if (activeWorkspaceArea !== 'studio') return false;
      $('reset').click();
      return true;
    },
    stepTimeline: delta => {
      if (activeWorkspaceArea !== 'studio') return false;
      scenarioPresetsUI?.clearActive?.();
      time = clampTime(procedureState, Math.max(0, Math.min(4.999, time + delta)));
      pause();
      render();
      return true;
    },
    setCamera: cam => {
      if (activeWorkspaceArea !== 'studio' || !lab) return false;
      scenarioPresetsUI?.clearActive?.();
      cameraView = cam;
      lab.view(cameraView);
      syncViewLabelAndCameras();
      return true;
    },
    toggleCutaway: () => {
      if (activeWorkspaceArea !== 'studio') return false;
      scenarioPresetsUI?.clearActive?.();
      $('cutaway').checked = !$('cutaway').checked;
      render();
      return true;
    },
    toggleMagnify: () => {
      if (activeWorkspaceArea !== 'studio' || !lab) return false;
      const box = $('magnify-construct');
      box.checked = !box.checked;
      lab.setMagnified(box.checked);
      $('magnifier-frame').hidden = !box.checked;
      return true;
    },
  },
});
async function importScenarioFile(file) {
  const current = ++importGeneration;
  try {
    if (file.size > SCENARIO_BYTES) throw new RangeError('Scenario exceeds 1 MiB');
    const imported = parseScenario(await file.text());
    if (current !== importGeneration) return;
    // Validate derived slab arithmetic before committing any UI state.
    if (imported.scenario.datasets.slab) fitSlabDemand(imported.scenario.datasets.slab);
    applyScenario(imported.scenario);
    scenarioPresetsUI?.clearActive?.();
    $('scenario-status').textContent = imported.warnings.join(' ') || 'Scenario inputs, learning selections and self-reported walkthrough progress restored. Derived analyses recomputed; provenance remains unverified.';
  } catch (error) {
    if (current !== importGeneration) return;
    $('scenario-status').textContent = error.rollbackFailed
      ? `Import failed and the previous state could not be fully restored. Reload to recover a consistent state. ${error.message}`
      : `Not imported; previous state retained. ${error.message}`;
  }
}
$('scenario-file').addEventListener('change', event => { const file = event.target.files[0]; if (file) importScenarioFile(file); event.target.value = ''; });
let sceneClock = 0;
function updateScene(clock = sceneClock) {
  sceneClock = clock;
  const s = sample(time, parameters);
  $('filaments').textContent = lab ? lab.update(s, parameters, $('cutaway').checked, clock, printingWorkflow) : '—';
  return s;
}
function displayedOccupancyText(s) {
  const displayedOccupancy = printingWorkflow === 'cell-laden'
    ? sceneCellLayoutForWorkflow(printingWorkflow, s, parameters).count / MAX_CONSTRUCT_CELLS
    : s.occupancy;
  return `${Math.round(displayedOccupancy * 100)}%`;
}
function updateTimeDisplay(s) {
  $('timeline').value = time;
  $('phase').textContent = `0${s.stage + 1} / 05`;
  $('occupancy').textContent = displayedOccupancyText(s);
}
function render() {
  const s = sample(time, parameters), stage = STAGES[s.stage];
  const wf = getPrintingWorkflow(printingWorkflow);
  const stageCopy = stageCopyForWorkflow(printingWorkflow, s.stage, stage);
  analysisUI?.setFlowControls(parameters.channels, parameters.perfusion);
  for (const key of ['spacing', 'layers', 'population', 'perfusion']) $('' + key + '-value').textContent = key === 'layers' ? parameters[key] : parameters[key].toFixed(2);
  const wfSummaryEl = $('printing-workflow-summary');
  if (wfSummaryEl && wfSummaryEl.textContent !== wf.summary) wfSummaryEl.textContent = wf.summary;
  const wfCueEl = $('printing-workflow-cue');
  if (wfCueEl && wfCueEl.textContent !== stageCopy.couplingCue) wfCueEl.textContent = stageCopy.couplingCue;
  const unlocked = unlockedStages(procedureState);
  let highestUnlocked = 0; for (let i = 0; i < 5 && unlocked[i]; i++) highestUnlocked = i;
  stageButtons.forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === s.stage));
    b.setAttribute('aria-label', stageCopyForWorkflow(printingWorkflow, i, STAGES[i]).title);
    b.disabled = !unlocked[i];
    b.setAttribute('aria-disabled', String(!unlocked[i]));
    b.classList.toggle('locked', !unlocked[i]);
  });
  $('timeline').max = String(highestUnlocked + .999);
  updateWalkthrough();
  $('scene-title').textContent = stageCopy.title; $('stage-title').textContent = stageCopy.title; $('description').textContent = stageCopy.description; $('equipment').textContent = stageCopy.equipment;
  updateTimeDisplay(s);
  $('warning').textContent = stageCopy.warning
    ? stageCopy.warning
    : s.stage === 4 ? `${parameters.recipient === 'human' ? 'Human' : 'Animal'} context only. Integration is not simulated or established.` : s.stage === 3 ? parameters.channels ? 'Designed channels ≠ functional blood vessels.' : 'Channels disabled: no illustrative perfusion.' : 'Synthetic progression · no biological timescale.';
  unitBridgeUI?.refreshStoryboardUnits?.();
  layerCutReadoutUI?.refresh?.();
  updateScene();
}
let rafId = 0, appDisposed = false;
function disposeApp() {
  if (appDisposed) return;
  appDisposed = true;
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  if (exportUrl) { URL.revokeObjectURL(exportUrl); exportUrl = null; }
  unitBridgeUI?.dispose?.();
  transientOxygenUI?.dispose?.();
  experimentBenchmarksUI?.dispose?.();
  shortcutsDrawerUI?.dispose?.();
  scenarioPresetsUI?.dispose?.();
  gpuStudiesUI?.dispose?.();
  evidenceLedgerUI?.dispose?.();
  programGraphUI?.dispose?.();
  layerCutReadoutUI?.dispose?.();
  tradeoffExplorerUI?.dispose?.();
  presentationUI?.dispose?.();
  modelExplorationUI?.dispose?.();
  convergenceStudyUI?.dispose?.();
  analysisUI?.dispose?.();
  nozzleUI?.dispose?.();
  vascularUI?.dispose?.();
  crossRefUI?.dispose?.();
  learningUI?.dispose?.();
  researchDraftUI?.dispose?.();
  researchCockpit?.dispose?.();
  disposeCrossSections?.();
  workspaceShell?.dispose?.();
  lab?.dispose?.();
}
globalThis.addEventListener?.('pagehide', event => {
  if (event?.persisted) { pause(); return; }
  disposeApp();
});
document.addEventListener('visibilitychange', () => { last = 0; });
function frame(now) {
  if (appDisposed) return;
  const dt = last ? Math.min((now - last) / 1000, .1) : 0; last = now;
  const frameState = { playing, documentHidden: document.hidden, activeArea: activeWorkspaceArea, webglAvailable: !!lab };
  const previousStage = Math.floor(time);
  if (shouldAdvanceFrame(frameState)) {
    const next = clampTime(procedureState, time + dt / 9);
    if (next <= time + 1e-9) pause();
    time = next;
  }
  const currentStage = Math.floor(time);
  if (currentStage !== previousStage) render();
  else {
    if (playing) updateTimeDisplay(sample(time, parameters));
    if (shouldDrawFrame(frameState)) updateScene(now / 1000);
  }
  if (shouldDrawFrame(frameState)) lab?.draw();
  rafId = requestAnimationFrame(frame);
}
globalThis.bioprintingWorkbench = {
  exportScenario: () => JSON.parse(serializeScenario(scenarioState())),
  diagnostics: () => ({
    ...snapshot(time, parameters),
    playing,
    printingWorkflow,
    workspace: workspaceShell?.getState() ?? { activeArea: 'studio', activeResearchCardId: null },
    procedure: procedureSummary(procedureState),
    calibration: calibration.status === 'loaded'
      ? {
        status: 'loaded',
        q: calibration.fit.q,
        n: calibration.fit.n,
        uncertainty: calibration.fit.uncertainty
          ? {
            estimable: Boolean(calibration.fit.uncertainty.estimable),
            degreesOfFreedom: calibration.fit.uncertainty.degreesOfFreedom ?? null,
            halfWidth95: calibration.fit.uncertainty.halfWidth95 ?? null,
            ci95Low: calibration.fit.uncertainty.ci95Low ?? null,
            ci95High: calibration.fit.uncertainty.ci95High ?? null,
          }
          : null,
      }
      : { status: calibration.status },
    analyses: analysisUI?.diagnostics(),
    unitBridge: unitBridgeUI?.diagnostics?.() ?? null,
    transientOxygen: transientOxygenUI?.diagnostics?.() ?? null,
    experimentBenchmarks: experimentBenchmarksUI?.diagnostics?.() ?? null,
    gpuStudies: gpuStudiesUI?.diagnostics?.() ?? null,
    learning: learningUI.diagnostics(),
    capturedRuns: runRegistry.list().map(({ id, graphicsMode }) => ({ id, graphicsMode })),
    graphics: lab?.diagnostics() ?? { webgl: false, environment: environmentTheme },
  }),
};
render(); rafId = requestAnimationFrame(frame);