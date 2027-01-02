import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EXPERIMENT_EVIDENCE_SCHEMA,
  EXPERIMENT_EVIDENCE_NOTICES,
  getExperimentEvidenceCatalog,
  validateExperimentEvidenceCatalog,
} from '../src/experiment-evidence.js';
import { buildEvidenceLedger, filterEvidenceLedger } from '../src/evidence-ledger.js';

test('experiment-evidence catalog validates with all 6 primary sources and 12 exp-bench claims', () => {
  const cat = getExperimentEvidenceCatalog();
  assert.equal(cat.schema, EXPERIMENT_EVIDENCE_SCHEMA);
  assert.equal(cat.sources.length, 6);
  assert.equal(cat.claims.length, 12);
  assert.ok(EXPERIMENT_EVIDENCE_NOTICES.length >= 3);

  const sourceIds = new Set(cat.sources.map(s => s.id));
  for (const expected of [
    'skylar-scott-2019-swift',
    'carroll-2021-agarose',
    'li-2014-chondrocyte',
    'magliaro-2019-collagen',
    'wagner-2011-ocr',
    'sexton-2025-svvascularize',
  ]) {
    assert.ok(sourceIds.has(expected), `missing source ${expected}`);
  }

  for (const c of cat.claims) {
    assert.ok(c.id.startsWith('exp-bench-'));
    assert.equal(c.supportStatus, 'reviewed');
    assert.equal(c.basis, 'primary-text');
    assert.ok(c.verbatimQuote.length >= 60, `quote too short for ${c.id}`);
    assert.ok(c.limitations.length >= 1);
  }

  // Carroll Km typo claim explicitly discloses 63 umol/mm^3 unit typo and Li 2014 anchor
  const kmClaim = cat.claims.find(c => c.id === 'exp-bench-carroll-km-typo');
  assert.ok(kmClaim);
  assert.match(kmClaim.statement, /unit typo/i);
  assert.match(kmClaim.statement, /7\.41/);
  assert.match(kmClaim.verbatimQuote, /63 μmol\/mm3/);

  // Deep clone safety
  cat.claims[0].statement = 'MUTATED';
  assert.notEqual(getExperimentEvidenceCatalog().claims[0].statement, 'MUTATED');
});

test('experiment-evidence catalog matches paired docs/experiment-evidence-audit.json verbatim', () => {
  const cat = getExperimentEvidenceCatalog();
  const audit = JSON.parse(readFileSync(new URL('../docs/experiment-evidence-audit.json', import.meta.url), 'utf8'));
  assert.equal(audit.schema, 'bioprinting-workbench/experiment-evidence-audit/1');
  assert.equal(audit.fetchDate, '2026-12-30');
  assert.equal(audit.sources.length, cat.sources.length);
  assert.equal(audit.claims.length, cat.claims.length);

  const auditSources = new Map(audit.sources.map(s => [s.id, s]));
  for (const s of cat.sources) {
    const a = auditSources.get(s.id);
    assert.ok(a, `missing audit source ${s.id}`);
    assert.equal(a.doi, s.doi);
    assert.equal(a.license, s.license);
    assert.equal(a.fullTextUrl, s.fullTextUrl);
    assert.equal(a.citation, s.citation);
  }
  const auditClaims = new Map(audit.claims.map(c => [c.id, c]));
  for (const c of cat.claims) {
    const a = auditClaims.get(c.id);
    assert.ok(a, `missing audit claim ${c.id}`);
    assert.equal(a.verbatimQuote, c.verbatimQuote);
    assert.equal(a.locator, c.locator);
    assert.equal(a.sourceId, c.sourceId);
  }
});

test('experiment-evidence is wired into the unified evidence ledger and searchable', () => {
  const ledger = buildEvidenceLedger();
  const mod = ledger.modules.find(m => m.id === 'experiment-evidence');
  assert.ok(mod);
  assert.equal(mod.style, 'verbatim-fulltext');
  assert.equal(mod.sourceCount, 6);
  assert.equal(mod.claimCount, 12);

  const swiftHits = filterEvidenceLedger(ledger, { moduleId: 'experiment-evidence', query: 'calcein' });
  assert.equal(swiftHits.length, 1);
  assert.equal(swiftHits[0].claimId, 'exp-bench-swift-avascular-rim');

  const porcineHits = filterEvidenceLedger(ledger, { moduleId: 'experiment-evidence', species: 'porcine' });
  assert.equal(porcineHits.length, 4);
});

test('validateExperimentEvidenceCatalog fails closed on tampered schema, quotes, DOIs, and missing sources', () => {
  const base = getExperimentEvidenceCatalog();

  const badSchema = structuredClone(base);
  badSchema.schema = 'wrong/1';
  assert.throws(() => validateExperimentEvidenceCatalog(badSchema), RangeError);

  const shortQuote = structuredClone(base);
  shortQuote.claims[0].verbatimQuote = 'Too short quote.';
  assert.throws(() => validateExperimentEvidenceCatalog(shortQuote), RangeError);

  const badPrefix = structuredClone(base);
  badPrefix.claims[0].id = 'wrong-prefix-claim';
  assert.throws(() => validateExperimentEvidenceCatalog(badPrefix), RangeError);

  const badDoi = structuredClone(base);
  badDoi.sources[0].doi = 'not-a-doi';
  assert.throws(() => validateExperimentEvidenceCatalog(badDoi), RangeError);

  const httpUrl = structuredClone(base);
  httpUrl.sources[0].fullTextUrl = 'http://pmc.ncbi.nlm.nih.gov/articles/PMC6731072/';
  assert.throws(() => validateExperimentEvidenceCatalog(httpUrl), TypeError);

  const badSourceRef = structuredClone(base);
  badSourceRef.claims[0].sourceId = 'missing-source';
  assert.throws(() => validateExperimentEvidenceCatalog(badSourceRef), RangeError);

  const emptyLimitations = structuredClone(base);
  emptyLimitations.claims[0].limitations = [];
  assert.throws(() => validateExperimentEvidenceCatalog(emptyLimitations), RangeError);

  const nonStringClaimId = structuredClone(base);
  nonStringClaimId.claims[0].id = null;
  assert.throws(() => validateExperimentEvidenceCatalog(nonStringClaimId), TypeError);
});
