import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkCitationLedger,
  CITATION_CHECK_SCHEMA,
  validateExperimentBenchmarkCitations,
  validateUnitBridgeCitations,
} from '../scripts/check-citation-ledger.mjs';
import { buildEvidenceLedger, auditEvidenceLedger } from '../src/evidence-ledger.js';
import { getExperimentEvidenceCatalog } from '../src/experiment-evidence.js';
import { PRE_REGISTERED_BENCHMARKS } from '../src/experiment-benchmarks.js';
import { UNIT_PRESETS } from '../src/unit-bridge.js';

const root = fileURLToPath(new URL('..', import.meta.url));

test('citation-ledger consistency check passes across all authored catalogs and shipped audits', () => {
  const report = checkCitationLedger(root);
  assert.equal(report.schema, CITATION_CHECK_SCHEMA);
  assert.equal(report.ok, true, JSON.stringify(report.failures));
  assert.equal(report.failures.length, 0);
  assert.equal(report.totals.modules, 10);
  assert.ok(report.totals.sources >= 68);
  assert.ok(report.totals.claims >= 106);
  assert.ok(report.totals.checksRun >= 24);
  assert.ok(report.checks.some(c => c.check === 'cross-ref: organ-research -> cell-evidence' && c.ok));
  assert.ok(report.checks.some(c => c.check === 'cross-ref: experiment-benchmarks -> experiment-evidence' && c.ok));
  assert.ok(report.checks.some(c => c.check === 'cross-ref: unit-bridge -> experiment-evidence' && c.ok));

  // Negative cross-reference checks fail closed on unknown/empty IDs
  const expCat = getExperimentEvidenceCatalog();
  const emptySources = structuredClone(PRE_REGISTERED_BENCHMARKS);
  emptySources.swift2019.sourceIds = [];
  assert.throws(() => validateExperimentBenchmarkCitations(emptySources, expCat), RangeError);

  const emptyClaims = structuredClone(PRE_REGISTERED_BENCHMARKS);
  emptyClaims.carroll2021.claimIds = [];
  assert.throws(() => validateExperimentBenchmarkCitations(emptyClaims, expCat), RangeError);

  const unknownSource = structuredClone(PRE_REGISTERED_BENCHMARKS);
  unknownSource.magliaro2019.sourceIds = ['nonexistent-source'];
  assert.throws(() => validateExperimentBenchmarkCitations(unknownSource, expCat), /unknown sourceId/);

  const unknownClaim = structuredClone(PRE_REGISTERED_BENCHMARKS);
  unknownClaim.swift2019.claimIds = ['nonexistent-claim'];
  assert.throws(() => validateExperimentBenchmarkCitations(unknownClaim, expCat), /unknown claimId/);

  const badPresetMissing = structuredClone(UNIT_PRESETS);
  badPresetMissing.find(p => p.parameterOrigin === 'sourced-primary-literature').sourceId = null;
  assert.throws(() => validateUnitBridgeCitations(badPresetMissing, expCat), /unknown or missing sourceId/);

  const badPresetUnknown = structuredClone(UNIT_PRESETS);
  badPresetUnknown.find(p => p.parameterOrigin === 'sourced-primary-literature').sourceId = 'bogus-source';
  assert.throws(() => validateUnitBridgeCitations(badPresetUnknown, expCat), /unknown or missing sourceId/);
});

test('auditEvidenceLedger fails closed on malformed DOI, non-HTTPS URL, missing full-text license, missing locator, and claim collision', () => {
  const base = buildEvidenceLedger();

  const badDoi = structuredClone(base);
  badDoi.sources.find(s => s.doi).doi = 'not-a-doi';
  assert.equal(auditEvidenceLedger(badDoi).ok, false);

  const badUrl = structuredClone(base);
  badUrl.sources[0].fullTextUrl = 'http://insecure.example/paper';
  assert.equal(auditEvidenceLedger(badUrl).ok, false);

  const missingLicense = structuredClone(base);
  missingLicense.sources.find(s => s.catalogStyle === 'verbatim-fulltext').license = null;
  assert.equal(auditEvidenceLedger(missingLicense).ok, false);

  const emptyLocator = structuredClone(base);
  emptyLocator.entries[0].locator = '   ';
  assert.equal(auditEvidenceLedger(emptyLocator).ok, false);

  const collision = structuredClone(base);
  collision.entries[1].claimId = collision.entries[0].claimId;
  assert.equal(auditEvidenceLedger(collision).ok, false);
});

test('checkCitationLedger detects tampered audit JSONs (missing claim, mismatched DOI, missing license)', () => {
  const temp = mkdtempSync(join(tmpdir(), 'citation-ledger-test-'));
  try {
    mkdirSync(join(temp, 'docs'), { recursive: true });
    cpSync(join(root, 'docs'), join(temp, 'docs'), { recursive: true });

    const nozzleAuditPath = join(temp, 'docs/nozzle-shear-audit.json');
    const nozzleAudit = JSON.parse(readFileSync(nozzleAuditPath, 'utf8'));
    nozzleAudit.sources[0].license = 'TAMPERED';
    nozzleAudit.claims.pop();
    writeFileSync(nozzleAuditPath, JSON.stringify(nozzleAudit, null, 2));

    const cellAuditPath = join(temp, 'docs/cell-evidence-audit.json');
    const cellAudit = JSON.parse(readFileSync(cellAuditPath, 'utf8'));
    cellAudit.catalog.claims[0].locator = 'TAMPERED LOCATOR';
    writeFileSync(cellAuditPath, JSON.stringify(cellAudit, null, 2));

    const recipeAuditPath = join(temp, 'docs/method-recipes-audit.json');
    const recipeAudit = JSON.parse(readFileSync(recipeAuditPath, 'utf8'));
    recipeAudit.fullTextAccess[0].license = '';
    writeFileSync(recipeAuditPath, JSON.stringify(recipeAudit, null, 2));

    const report = checkCitationLedger(temp);
    assert.equal(report.ok, false);
    assert.ok(report.failures.some(f => f.check === 'audit parity: nozzle-shear' && f.detail.includes('license mismatch')));
    assert.ok(report.failures.some(f => f.check === 'audit parity: nozzle-shear' && f.detail.includes('missing claim')));
    assert.ok(report.failures.some(f => f.check === 'audit parity: cell-evidence & method-recipes' && f.detail.includes('locator mismatch')));
    assert.ok(report.failures.some(f => f.check === 'audit parity: cell-evidence & method-recipes' && f.detail.includes('missing license')));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
