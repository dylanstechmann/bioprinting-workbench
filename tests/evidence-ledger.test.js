import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEvidenceLedger,
  filterEvidenceLedger,
  auditEvidenceLedger,
  EVIDENCE_MODULES,
} from '../src/evidence-ledger.js';
import { createEvidenceLedgerUI } from '../src/evidence-ledger-ui.js';

function makeFakeDom() {
  const byId = new Map();
  const make = tag => ({
    tagName: tag, children: [], attrs: {}, listeners: new Map(),
    textContent: '', value: 'all', checked: false, className: '', href: '', target: '', rel: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = [...items]; },
    addEventListener(name, fn) {
      if (!this.listeners.has(name)) this.listeners.set(name, new Set());
      this.listeners.get(name).add(fn);
    },
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); },
  });
  const doc = { createElement: make, createTextNode: text => ({ text }) };
  const $ = id => { if (!byId.has(id)) byId.set(id, make('div')); return byId.get(id); };
  return { doc, $ };
}

test('unified evidence ledger aggregates all 10 catalogs cleanly with valid metadata', () => {
  const ledger = buildEvidenceLedger();
  assert.equal(ledger.modules.length, EVIDENCE_MODULES.length);
  assert.equal(ledger.modules.length, 10);
  assert.ok(ledger.sources.length >= 68);
  assert.ok(ledger.entries.length >= 106);
  const audit = auditEvidenceLedger(ledger);
  assert.equal(audit.ok, true, JSON.stringify(audit.issues));
  assert.equal(audit.claimCount, ledger.entries.length);
  assert.equal(audit.sourceCount, ledger.sources.length);

  // Scoped sourceKeys preserve distinct zhang-2025 entries in vascular-supply vs genome-restore
  const zhangSources = ledger.sources.filter(s => s.id === 'zhang-2025');
  assert.equal(zhangSources.length, 2);
  assert.notEqual(zhangSources[0].sourceKey, zhangSources[1].sourceKey);
  // Dangling claim.sourceId must never be silently masked by normSources[0]
  const brokenLedger = buildEvidenceLedger({
    modules: [{
      id: 'synthetic-broken',
      label: 'Broken test catalog',
      style: 'summary-catalog',
      load: () => ({
        sources: [{ id: 'real-source', doi: '10.1000/test-1', title: 'Test', journalYear: 2026, url: 'https://doi.org/10.1000/test-1' }],
        claims: [{ id: 'broken-claim', sourceId: 'missing-source', locator: 'p. 1', statement: 'Test claim.', supportStatus: 'reviewed', limitations: ['Limit.'] }],
      }),
    }],
  });
  const brokenAudit = auditEvidenceLedger(brokenLedger);
  assert.equal(brokenAudit.ok, false);
  assert.ok(brokenAudit.issues.some(i => i.includes('missing source')));
});

test('filterEvidenceLedger filters accurately by module, species, basis, supportStatus, verbatimOnly and search terms', () => {
  const ledger = buildEvidenceLedger();
  const mouse = filterEvidenceLedger(ledger, { species: 'mouse' });
  assert.ok(mouse.length > 0 && mouse.every(e => e.species === 'mouse'));

  const secondhand = filterEvidenceLedger(ledger, { basis: 'secondhand-restatement' });
  assert.ok(secondhand.length > 0 && secondhand.every(e => e.basis === 'secondhand-restatement'));

  const verbatim = filterEvidenceLedger(ledger, { verbatimOnly: true });
  assert.ok(verbatim.length >= 30 && verbatim.every(e => typeof e.verbatimQuote === 'string' && e.verbatimQuote.length >= 60));

  const nozzle = filterEvidenceLedger(ledger, { moduleId: 'nozzle-shear', query: '455.43' });
  assert.ok(nozzle.length >= 1 && nozzle.every(e => e.moduleId === 'nozzle-shear'));

  const doiSearch = filterEvidenceLedger(ledger, { query: '10.1038/nature22312' });
  assert.ok(doiSearch.some(e => e.claimId === 'culture-selection'));

  const empty = filterEvidenceLedger(ledger, { query: 'nonexistent-xyz-token-999' });
  assert.equal(empty.length, 0);
});

test('evidence ledger UI filters interactively, renders hostile strings via textContent only, and disposes listeners', () => {
  const prevDoc = globalThis.document;
  const { doc, $ } = makeFakeDom();
  globalThis.document = doc;
  try {
    const ledger = buildEvidenceLedger();
    // Inject a hostile string AND unsafe javascript: URLs in an isolated clone to prove textContent + HTTPS link guards
    const hostileLedger = structuredClone(ledger);
    hostileLedger.entries[0].statement = '<img src=x onerror=alert(1)>';
    hostileLedger.entries[0].doi = '10.1000/fake';
    hostileLedger.entries[0].doiUrl = 'javascript:alert(1)';
    hostileLedger.entries[0].fullTextUrl = 'javascript:alert(2)';
    const ui = createEvidenceLedgerUI({ elements: $, ledger: hostileLedger });

    assert.equal($('ledger-results').children.length, hostileLedger.entries.length);
    const firstCard = $('ledger-results').children[0];
    const stmtNode = firstCard.children.find(c => c.tagName === 'p');
    assert.equal(stmtNode.textContent, '<img src=x onerror=alert(1)>');
    assert.equal(stmtNode.innerHTML, undefined);
    const collectLinks = node => {
      const out = [];
      if (node?.tagName === 'a') out.push(node);
      for (const c of node?.children ?? []) out.push(...collectLinks(c));
      return out;
    };
    assert.equal(collectLinks(firstCard).length, 0, 'unsafe javascript: URLs must never be rendered as <a> links');
    const secondCardLinks = collectLinks($('ledger-results').children[1]);
    assert.ok(secondCardLinks.some(a => a.attrs['aria-label']?.startsWith('Primary record for ')), 'Primary record links carry disambiguating aria-label');

    $('ledger-species').value = 'zebrafish';
    [...$('ledger-species').listeners.get('change')][0]();
    assert.equal(ui.getMatchedCount(), 2);
    assert.equal($('ledger-results').children.length, 2);

    [...$('ledger-reset').listeners.get('click')][0]();
    assert.equal(ui.getMatchedCount(), hostileLedger.entries.length);

    ui.dispose();
    assert.equal($('ledger-search').listeners.get('input')?.size ?? 0, 0);
    assert.equal($('ledger-reset').listeners.get('click')?.size ?? 0, 0);
  } finally {
    globalThis.document = prevDoc;
  }
});
