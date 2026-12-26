// Client-side filterable/searchable Evidence & Citation Ledger UI.
// Renders all authored evidence catalog entries (verbatim quotes, locators, DOI links,
// license/review metadata, and limitations) strictly via textContent and DOM APIs.
import { buildEvidenceLedger, filterEvidenceLedger, isValidHttpsUrl } from './evidence-ledger.js';

export function createEvidenceLedgerUI({ elements: $, ledger = buildEvidenceLedger() } = {}) {
  if (typeof $ !== 'function') throw new TypeError('Evidence ledger UI requires elements lookup');
  let disposed = false;
  const listeners = [];
  const state = {
    moduleId: 'all',
    species: 'all',
    basis: 'all',
    supportStatus: 'all',
    query: '',
    verbatimOnly: false,
  };

  const el = (tag, text = '') => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const listen = (target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    listeners.push(() => target.removeEventListener?.(event, handler));
  };

  function populateSelect(id, allLabel, options) {
    const select = $(id);
    if (!select) return;
    select.replaceChildren();
    const allOpt = el('option', allLabel);
    allOpt.value = 'all';
    select.append(allOpt);
    for (const opt of options) {
      const value = typeof opt === 'string' ? opt : opt.id;
      const label = typeof opt === 'string' ? opt : opt.label;
      const option = el('option', label);
      option.value = value;
      select.append(option);
    }
  }

  populateSelect('ledger-module', `All modules (${ledger.modules.length})`, ledger.facets.modules);
  populateSelect('ledger-species', 'All species', ledger.facets.species);
  populateSelect('ledger-basis', 'All bases', ledger.facets.bases);
  populateSelect('ledger-status-filter', 'All statuses', ledger.facets.supportStatuses);

  function renderEntryCard(entry) {
    const card = el('article');
    card.className = 'ledger-entry';

    const metaRow = el('div');
    metaRow.className = 'ledger-meta';
    for (const tagText of [
      entry.moduleLabel,
      `species: ${entry.species}`,
      `basis: ${entry.basis}`,
      `status: ${entry.supportStatus}`,
    ]) {
      const tag = el('span', tagText);
      tag.className = 'ledger-pill';
      metaRow.append(tag);
    }
    card.append(metaRow);

    const heading = el('h3', `${entry.sourceTitle} (${entry.journalYear})`);
    card.append(heading);
    card.append(el('p', entry.statement));

    if (entry.verbatimQuote) {
      const quote = el('blockquote', entry.verbatimQuote);
      card.append(quote);
    }

    const details = el('p');
    details.className = 'micro';
    details.append(
      el('strong', 'Locator: '),
      document.createTextNode ? document.createTextNode(`${entry.locator} · `) : `${entry.locator} · `,
      el('strong', 'License/Source: '),
      document.createTextNode ? document.createTextNode(`${entry.licenseLabel} · `) : `${entry.licenseLabel} · `,
    );
    if (entry.doi && isValidHttpsUrl(entry.doiUrl)) {
      const doiLink = el('a', `doi:${entry.doi}`);
      doiLink.href = entry.doiUrl;
      doiLink.target = '_blank';
      doiLink.rel = 'noreferrer';
      doiLink.setAttribute('aria-label', `doi:${entry.doi} — ${entry.sourceTitle} (${entry.journalYear})`);
      details.append(doiLink, document.createTextNode ? document.createTextNode(' · ') : ' · ');
    }
    if (isValidHttpsUrl(entry.fullTextUrl)) {
      const textLink = el('a', 'Primary record ↗');
      textLink.href = entry.fullTextUrl;
      textLink.target = '_blank';
      textLink.rel = 'noreferrer';
      textLink.setAttribute('aria-label', `Primary record for ${entry.sourceTitle} (${entry.journalYear})`);
      details.append(textLink);
    }
    card.append(details);

    const lim = el('p', `Limitations: ${entry.limitations.join(' ')}`);
    lim.className = 'micro';
    card.append(lim);
    return card;
  }

  function render() {
    if (disposed) return;
    const matches = filterEvidenceLedger(ledger, state);
    const summary = $('ledger-summary');
    if (summary) {
      summary.textContent = `Showing ${matches.length} of ${ledger.entries.length} authored evidence claims across ${ledger.modules.length} catalogs (${ledger.sources.length} catalog source records). ${ledger.notice}`;
    }
    const list = $('ledger-results');
    if (!list) return;
    list.replaceChildren();
    if (!matches.length) {
      list.append(el('p', 'No evidence entries match the active filters. Clear or broaden your filters to inspect the full authored catalog.'));
      return;
    }
    for (const entry of matches) list.append(renderEntryCard(entry));
  }

  listen($('ledger-module'), 'change', () => { if (disposed) return; state.moduleId = $('ledger-module').value; render(); });
  listen($('ledger-species'), 'change', () => { if (disposed) return; state.species = $('ledger-species').value; render(); });
  listen($('ledger-basis'), 'change', () => { if (disposed) return; state.basis = $('ledger-basis').value; render(); });
  listen($('ledger-status-filter'), 'change', () => { if (disposed) return; state.supportStatus = $('ledger-status-filter').value; render(); });
  listen($('ledger-search'), 'input', () => { if (disposed) return; state.query = $('ledger-search').value; render(); });
  listen($('ledger-verbatim-only'), 'change', () => { if (disposed) return; state.verbatimOnly = Boolean($('ledger-verbatim-only').checked); render(); });
  listen($('ledger-reset'), 'click', () => {
    if (disposed) return;
    state.moduleId = 'all';
    state.species = 'all';
    state.basis = 'all';
    state.supportStatus = 'all';
    state.query = '';
    state.verbatimOnly = false;
    if ($('ledger-module')) $('ledger-module').value = 'all';
    if ($('ledger-species')) $('ledger-species').value = 'all';
    if ($('ledger-basis')) $('ledger-basis').value = 'all';
    if ($('ledger-status-filter')) $('ledger-status-filter').value = 'all';
    if ($('ledger-search')) $('ledger-search').value = '';
    if ($('ledger-verbatim-only')) $('ledger-verbatim-only').checked = false;
    render();
  });

  render();

  return {
    render,
    getFilterState: () => ({ ...state }),
    getMatchedCount: () => filterEvidenceLedger(ledger, state).length,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const remove of listeners.splice(0)) remove();
    },
  };
}
