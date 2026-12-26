// Phase E research cockpit: safe, inert rendering of hypothesis records and file-based bundle
// import/export. All dynamic text is assigned via textContent (never innerHTML or Markdown
// execution); links are only rendered through validateHypothesisCard-checked content; preview
// performs no writes; apply constructs new state; exported bundles are explicit files the user
// saves — nothing is uploaded anywhere.
import { parseResearchBundle, previewResearchImport, applyResearchImport, emptyExchangeState, MAX_BUNDLE_BYTES } from './research-exchange.js';
import { prepareSelectedResearchExport, RESEARCH_MANIFEST_FILENAME } from './research-selection.js';
import { toForeignRun } from './run-records.js';

function line(text) {
  const p = document.createElement('p');
  p.className = 'micro';
  p.textContent = String(text);
  return p;
}

export function createResearchCockpitUI({ elements: $, workspace = null, onChange = () => {}, onEditCard = null, runRegistry = null }) {
  let state = emptyExchangeState();
  if (workspace?.list) state = { ...state, hypotheses: workspace.list() };
  // Native captured runs are selectable exchange metadata; their payload artifacts ride along
  // as verified dependencies. Imported records never merge into the local registry.
  function listed(group) {
    const records = [...(state[group] ?? [])];
    if (group === 'modelRuns' && runRegistry) {
      const importedById = new Map(records.filter(r => typeof r.id === 'string' && r.id).map(r => [r.id, r]));
      for (const nativeRecord of runRegistry.list()) {
        const foreign = toForeignRun(nativeRecord);
        const existing = importedById.get(foreign.id);
        if (!existing) {
          records.push(foreign);
        } else if (JSON.stringify(existing) !== JSON.stringify(foreign)) {
          records.push({ ...foreign, _idCollision: true });
        }
      }
    }
    return records;
  }
  let pending = null;
  let importGeneration = 0, exportGeneration = 0, disposed = false, applying = false;
  let artifactFiles = [], downloadUrls = [];
  const selection = {};
  const selectionGroups = { hypothesisIds: 'hypotheses', queryIds: 'queries', modelRunIds: 'modelRuns', evidenceIds: 'evidence', artifactIds: 'artifacts' };
  const listeners = [];
  const selectionListeners = [];
  const on = (target, name, fn) => { target.addEventListener(name, fn); listeners.push([target, name, fn]); };
  const clearSelectionListeners = () => {
    for (const [target, name, fn] of selectionListeners) target.removeEventListener?.(name, fn);
    selectionListeners.length = 0;
  };

  function renderCards() {
    const container = $('cockpit-cards');
    container.replaceChildren();
    const runs = listed('modelRuns');
    const hasAnyRecords = state.hypotheses.length || state.queries.length || runs.length || state.evidence.length || state.artifacts.length;
    if (!state.hypotheses.length) {
      container.append(line('No hypothesis records yet. Drafts stay unreviewed; import never marks anything owner-reviewed.'));
      if (!hasAnyRecords) return;
    }
    for (const card of state.hypotheses) {
      container.append(line(`${card.id} rev ${card.revision} · ${card.status} · ${card.reviewStatus} · ${card.title} · ${card.alternatives.length} competing alternatives · claim boundary: ${card.claimBoundary}`));
      if (typeof onEditCard === 'function') {
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.id = `cockpit-edit-${card.id}`;
        edit.textContent = `Edit ${card.id}`;
        container.append(edit);
      }
    }
    container.append(line(`Records: ${state.hypotheses.length} hypotheses, ${state.queries.length} query plans, ${runs.length} model runs (foreign runs are metadata only), ${state.evidence.length} evidence, ${state.artifacts.length} artifacts. Publication status: not-approved.`));
    for (const run of runs) container.append(line(`Run ${run.id ?? 'anonymous'} (${run.modelId}) status ${run.status} - ${run.note}${run.queryPlanId ? ` query ${run.queryPlanId}` : ''}${run.deskRunId ? ` desk ${run.deskRunId}` : ''}. Status is preserved as reported; interrupted is not failed and submission-unknown is never auto-retried.`));
  }
  function renderSelection() {
    clearSelectionListeners();
    const container = $('cockpit-selection');
    container.replaceChildren();
    for (const [key, group] of Object.entries(selectionGroups)) {
      const previous = selection[key];
      const records = listed(group);
      const selectable = records.filter(record => !record._idCollision && typeof record.id === 'string' && record.id.length > 0);
      selection[key] = new Set(selectable.filter(record => !previous || previous.has(record.id)).map(record => record.id));
      for (const record of records) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        if (record._idCollision) {
          input.checked = false;
          input.disabled = true;
          label.append(input, line(`${group}: ${record.id} (native run collides with imported record id; cannot select duplicate)`));
          container.append(label);
          continue;
        }
        if (typeof record.id !== 'string' || !record.id.length) {
          input.checked = false;
          input.disabled = true;
          label.append(input, line(`${group}: anonymous (${record.modelId ?? 'unknown'}) — not individually selectable without an id`));
          container.append(label);
          continue;
        }
        input.checked = selection[key].has(record.id);
        const onToggle = () => {
          if (disposed) return;
          exportGeneration++;
          clearDownloads();
          if (input.checked) selection[key].add(record.id); else selection[key].delete(record.id);
        };
        input.addEventListener('change', onToggle);
        selectionListeners.push([input, 'change', onToggle]);
        label.append(input, line(`${group}: ${record.id}`));
        container.append(label);
      }
    }
  }
  function clearDownloads() {
    for (const url of downloadUrls) URL.revokeObjectURL(url);
    downloadUrls = [];
    $('cockpit-downloads').replaceChildren();
    $('cockpit-export-output').value = '';
  }
  function renderPreview() {
    const container = $('cockpit-preview');
    container.replaceChildren();
    if (!pending) {
      $('cockpit-apply').disabled = true;
      container.append(line('No bundle loaded. Import is previewed first and never applied automatically.'));
      return;
    }
    const { preview } = pending;
    container.append(line(`Bundle ${pending.bundle.bundleId}: ${preview.creates.length} new, ${preview.duplicates.length} identical duplicates (idempotent), ${preview.conflicts.length} conflicts.`));
    for (const warning of preview.warnings) container.append(line(`Warning: ${warning}`));
    for (const reason of preview.blockedReasons) container.append(line(`Blocked: ${reason}`));
    $('cockpit-apply').disabled = Boolean(preview.blockedReasons.length);
  }

  on($('cockpit-import'), 'change', async event => {
    if (disposed || applying) return;
    const operation = ++importGeneration;
    const file = event.target.files?.[0];
    pending = null;
    $('cockpit-apply').disabled = true;
    try {
      if (!file) { renderPreview(); return; }
      if (file.size > MAX_BUNDLE_BYTES) throw new RangeError('Bundle file exceeds size limit');
      const text = await file.text();
      if (disposed || operation !== importGeneration) return;
      const bundle = parseResearchBundle(text);
      const preview = await previewResearchImport(bundle, state);
      if (disposed || operation !== importGeneration) return;
      pending = { bundle, preview };
      $('cockpit-status').textContent = `Preview ready for ${bundle.bundleId}. Nothing has been applied.`;
    } catch (error) {
      if (disposed || operation !== importGeneration) return;
      $('cockpit-status').textContent = error.message;
    } finally {
      if (!disposed && operation === importGeneration) {
        event.target.value = '';
        renderPreview();
      }
    }
  });
  on($('cockpit-apply'), 'click', async () => {
    if (!pending || disposed || applying) return;
    applying = true;
    const operation = ++importGeneration;
    exportGeneration++;
    $('cockpit-apply').disabled = true;
    try {
      const next = await applyResearchImport(pending.preview, state, pending.bundle);
      if (disposed || operation !== importGeneration) return;
      state = next;
      clearDownloads();
      for (const key of Object.keys(selection)) delete selection[key];
      pending = null;
      $('cockpit-apply').disabled = true;
      $('cockpit-status').textContent = 'Bundle applied to a new local workspace state. Nothing was submitted anywhere.';
      renderCards();
      renderSelection();
      renderPreview();
      onChange(structuredClone(state));
    } catch (error) {
      if (disposed || operation !== importGeneration) return;
      pending = null;
      $('cockpit-status').textContent = error.message;
    } finally {
      applying = false;
      if (!disposed && operation === importGeneration) renderPreview();
    }
  });
  on($('cockpit-artifacts'), 'change', async event => {
    if (disposed || applying) return;
    const operation = ++exportGeneration;
    artifactFiles = [];
    clearDownloads();
    try {
      const files = [...(event.target.files ?? [])];
      if (files.length > 500 || files.some(file => file.size > 10 * 1024 * 1024) || files.reduce((total, file) => total + file.size, 0) > 25 * 1024 * 1024) throw new RangeError('Artifact files exceed exchange limits');
      const next = await Promise.all(files.map(async file => ({ filename: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })));
      if (disposed || operation !== exportGeneration) return;
      artifactFiles = next;
      $('cockpit-status').textContent = `${next.length} local artifact files selected; exact hashes will be verified before export.`;
    } catch (error) {
      if (!disposed && operation === exportGeneration) $('cockpit-status').textContent = error.message;
    } finally {
      if (event?.target) event.target.value = '';
    }
  });
  on($('cockpit-export'), 'click', async () => {
    if (disposed || applying) return;
    const operation = ++exportGeneration;
    try {
      const selected = Object.fromEntries(Object.entries(selection).map(([key, ids]) => [key, [...ids]]));
      const { bundle, files, addedDependencies } = await prepareSelectedResearchExport(state, selected, {
        bundleId: `bundle-export-${Math.abs([...state.hypotheses.map(h => h.id).join()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)).toString(36)}`,
        createdAt: new Date().toISOString(),
        privacyClassification: 'selected-for-exchange',
        files: artifactFiles,
        runRegistry,
      });
      if (disposed || operation !== exportGeneration) return;
      clearDownloads();
      $('cockpit-export-output').value = JSON.stringify(bundle, null, 2);
      const downloads = [{ filename: RESEARCH_MANIFEST_FILENAME, bytes: JSON.stringify(bundle, null, 2), type: 'application/json' }, ...files];
      for (const file of downloads) {
        const anchor = document.createElement('a');
        const url = URL.createObjectURL(new Blob([file.bytes], { type: file.type ?? 'application/octet-stream' }));
        downloadUrls.push(url);
        anchor.href = url;
        anchor.download = file.filename;
        anchor.textContent = `Download ${file.filename}`;
        $('cockpit-downloads').append(anchor);
      }
      $('cockpit-status').textContent = `Selected bundle ready as explicit downloads. Nothing is uploaded. Dependencies added: ${addedDependencies.join(', ') || 'none'}.`;
    } catch (error) {
      if (disposed || operation !== exportGeneration) return;
      $('cockpit-status').textContent = error.message;
    }
  });
  on($('cockpit-cards'), 'click', event => {
    if (disposed || typeof onEditCard !== 'function') return;
    const id = event.target?.id;
    if (typeof id !== 'string' || !id.startsWith('cockpit-edit-')) return;
    const card = state.hypotheses.find(record => record.id === id.slice('cockpit-edit-'.length));
    if (card) onEditCard(structuredClone(card));
  });
  renderCards();
  renderSelection();
  renderPreview();
  return {
    getState: () => structuredClone(state),
    setState(next) {
      if (disposed) return;
      importGeneration++;
      exportGeneration++;
      pending = null;
      state = structuredClone(next);
      workspace?.replaceAll?.(state.hypotheses ?? []);
      artifactFiles = [];
      clearDownloads();
      for (const key of Object.keys(selection)) delete selection[key];
      renderCards();
      renderSelection();
      renderPreview();
    },
    /** Non-destructive draft/query sync: merges local hypothesis drafts and generated query
     * plans while preserving attached artifact files, pending import preview, and existing
     * export selections (including unselected native runs). Invalidates stale downloads
     * whenever existing hypothesis or query content changes. */
    syncDrafts({ hypotheses = [], queries = [] } = {}) {
      if (disposed) return;
      const prevHypothesesJson = JSON.stringify(state.hypotheses);
      const prevQueriesJson = JSON.stringify(state.queries);
      const prevHypIds = new Set(state.hypotheses.map(card => card.id));
      const prevQueryIds = new Set(state.queries.map(query => query.id));
      const draftIds = new Set(hypotheses.map(card => card.id));
      const owned = new Set(queries.map(query => query.id));
      state = {
        ...state,
        hypotheses: [...structuredClone(hypotheses), ...state.hypotheses.filter(card => !draftIds.has(card.id))],
        queries: [...state.queries.filter(query => !owned.has(query.id)), ...structuredClone(queries)],
      };
      if (JSON.stringify(state.hypotheses) !== prevHypothesesJson || JSON.stringify(state.queries) !== prevQueriesJson) {
        exportGeneration++;
        clearDownloads();
      }
      if (selection.hypothesisIds) {
        for (const card of hypotheses) if (!prevHypIds.has(card.id)) selection.hypothesisIds.add(card.id);
      }
      if (selection.queryIds) {
        for (const query of queries) if (!prevQueryIds.has(query.id)) selection.queryIds.add(query.id);
      }
      renderCards();
      renderSelection();
    },
    /** Non-destructive refresh after a native run capture: new registry runs appear as
     * unselected options while imported state, selections, attached files and downloads stay. */
    refreshRuns() {
      if (disposed) return;
      renderCards();
      renderSelection();
      renderPreview();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      importGeneration++;
      exportGeneration++;
      pending = null;
      artifactFiles = [];
      clearSelectionListeners();
      clearDownloads();
      for (const [target, name, fn] of listeners) target.removeEventListener?.(name, fn);
      listeners.length = 0;
    },
  };
}
