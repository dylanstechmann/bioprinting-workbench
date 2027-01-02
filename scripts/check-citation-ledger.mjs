import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildEvidenceLedger,
  auditEvidenceLedger,
  isValidDoi,
  isValidHttpsUrl,
} from '../src/evidence-ledger.js';
import { getEvidenceCatalog } from '../src/cell-evidence.js';
import { getAgingEvidenceCatalog } from '../src/aging-evidence.js';
import { getApplicationsEvidenceCatalog } from '../src/applications-evidence.js';
import { getGeroscienceEvidenceCatalog } from '../src/geroscience-evidence.js';
import { getTissueEvidenceCatalog } from '../src/tissue-evidence.js';
import { getScaffoldEvidenceCatalog } from '../src/scaffold-evidence.js';
import { getNozzleShearCatalog } from '../src/nozzle-shear.js';
import { getVascularSupplyCatalog } from '../src/vascular-supply.js';
import { getGenomeRestoreCatalog } from '../src/genome-restore.js';
import { getExperimentEvidenceCatalog } from '../src/experiment-evidence.js';
import { PRE_REGISTERED_BENCHMARKS } from '../src/experiment-benchmarks.js';
import { UNIT_PRESETS } from '../src/unit-bridge.js';
import { getRepairResearchCatalog, validateRepairResearchCatalog } from '../src/repair-research.js';
import { getRecipeCatalog, validateRecipeCatalog } from '../src/method-recipes.js';
import { getMechanismCatalog, validateMechanismCatalog } from '../src/acceleration-theory.js';
import { getBarrierCatalog, validateBarrierCatalog } from '../src/longevity-theory.js';
import { getApplicationsLedger, getApproachCatalog, validateApplicationsCatalog } from '../src/applications.js';
import { getProgramNodes, validateProgramNodes } from '../src/research-program.js';
import { getTissueTargets, validateTissueTargets } from '../src/tissue-atlas.js';
import { getScaffoldMethods, validateScaffoldMethods } from '../src/scaffold-methods.js';
import { getHardwareCatalog, validateHardwareCatalog } from '../src/hardware-costs.js';
import { getOrganResearchSummary, validateOrganBarriers } from '../src/organ-research.js';
import { PROCEDURE_STEPS } from '../src/procedure.js';

export const CITATION_CHECK_SCHEMA = 'bioprinting-workbench/citation-ledger-check/1';

export function validateExperimentBenchmarkCitations(
  benchmarks = PRE_REGISTERED_BENCHMARKS,
  catalog = getExperimentEvidenceCatalog(),
) {
  if (!benchmarks || typeof benchmarks !== 'object' || Object.keys(benchmarks).length === 0) {
    throw new RangeError('PRE_REGISTERED_BENCHMARKS must be a non-empty object');
  }
  const sourceIds = new Set(catalog.sources.map(s => s.id));
  const claimIds = new Set(catalog.claims.map(c => c.id));
  for (const [key, spec] of Object.entries(benchmarks)) {
    if (!Array.isArray(spec?.sourceIds) || spec.sourceIds.length === 0) {
      throw new RangeError(`${key}: sourceIds must be a non-empty array`);
    }
    if (!Array.isArray(spec?.claimIds) || spec.claimIds.length === 0) {
      throw new RangeError(`${key}: claimIds must be a non-empty array`);
    }
    for (const sid of spec.sourceIds) {
      if (!sourceIds.has(sid)) throw new Error(`${key}: unknown sourceId ${sid}`);
    }
    for (const cid of spec.claimIds) {
      if (!claimIds.has(cid)) throw new Error(`${key}: unknown claimId ${cid}`);
    }
    for (const ocrCase of spec.independentOcrCases ?? []) {
      if (!ocrCase?.sourceId || !sourceIds.has(ocrCase.sourceId)) {
        throw new Error(`${key}.${ocrCase?.id}: unknown sourceId ${String(ocrCase?.sourceId)}`);
      }
    }
  }
  return true;
}

export function validateUnitBridgeCitations(
  presets = UNIT_PRESETS,
  catalog = getExperimentEvidenceCatalog(),
) {
  if (!Array.isArray(presets) || presets.length === 0) {
    throw new RangeError('UNIT_PRESETS must be a non-empty array');
  }
  const sourceIds = new Set(catalog.sources.map(s => s.id));
  for (const preset of presets) {
    if (preset.parameterOrigin === 'sourced-primary-literature') {
      if (!preset.sourceId || !sourceIds.has(preset.sourceId)) {
        throw new Error(`unit-bridge preset ${preset.id}: unknown or missing sourceId ${String(preset.sourceId)}`);
      }
    } else if (preset.sourceId !== null && !sourceIds.has(preset.sourceId)) {
      throw new Error(`unit-bridge preset ${preset.id}: unknown sourceId ${String(preset.sourceId)}`);
    }
  }
  return true;
}

const PAIRED_AUDITS = Object.freeze([
  { moduleId: 'aging-evidence', file: 'docs/aging-evidence-audit.json', load: getAgingEvidenceCatalog, verbatimInCatalog: false },
  { moduleId: 'applications-evidence', file: 'docs/applications-evidence-audit.json', load: getApplicationsEvidenceCatalog, verbatimInCatalog: false },
  { moduleId: 'geroscience-evidence', file: 'docs/geroscience-evidence-audit.json', load: getGeroscienceEvidenceCatalog, verbatimInCatalog: false },
  { moduleId: 'tissue-evidence', file: 'docs/tissue-evidence-audit.json', load: getTissueEvidenceCatalog, verbatimInCatalog: false },
  { moduleId: 'scaffold-evidence', file: 'docs/scaffold-evidence-audit.json', load: getScaffoldEvidenceCatalog, verbatimInCatalog: false },
  { moduleId: 'nozzle-shear', file: 'docs/nozzle-shear-audit.json', load: getNozzleShearCatalog, verbatimInCatalog: true },
  { moduleId: 'vascular-supply', file: 'docs/vascular-supply-audit.json', load: getVascularSupplyCatalog, verbatimInCatalog: true },
  { moduleId: 'genome-restore', file: 'docs/genome-restore-audit.json', load: getGenomeRestoreCatalog, verbatimInCatalog: true },
  { moduleId: 'experiment-evidence', file: 'docs/experiment-evidence-audit.json', load: getExperimentEvidenceCatalog, verbatimInCatalog: true },
]);

function readJsonFile(absPath) {
  if (!existsSync(absPath)) throw new Error(`Missing audit artifact: ${absPath}`);
  return JSON.parse(readFileSync(absPath, 'utf8'));
}

/** Scripted citation-ledger consistency verifier across all authored evidence catalogs,
 * shipped audit JSONs, procedure/hardware references, and cross-catalog links.
 * Mechanical metadata/consistency verification only — never independent scientific review. */
export function checkCitationLedger(directory, { ledger = buildEvidenceLedger() } = {}) {
  const failures = [];
  const checks = [];
  const record = (name, ok, detail = '') => {
    checks.push({ check: name, ok: Boolean(ok), detail });
    if (!ok) failures.push({ check: name, detail });
  };

  // 1. Unified evidence ledger audit (DOIs, HTTPS URLs, licenses on full-text catalogs, locators, no collisions)
  const ledgerAudit = auditEvidenceLedger(ledger);
  record(
    'evidence-ledger metadata & cross-catalog uniqueness',
    ledgerAudit.ok,
    ledgerAudit.ok
      ? `${ledgerAudit.moduleCount} modules, ${ledgerAudit.sourceCount} catalog sources, ${ledgerAudit.claimCount} claims, ${ledgerAudit.uniqueDoiCount} unique DOIs`
      : ledgerAudit.issues.join('; '),
  );

  // 2. Paired audit JSON parity for the 9 one-to-one catalogs
  for (const spec of PAIRED_AUDITS) {
    try {
      const audit = readJsonFile(join(directory, spec.file));
      const cat = spec.load();
      const issues = [];
      if (typeof audit.schema !== 'string' || !audit.schema.startsWith('bioprinting-workbench/')) {
        issues.push('invalid audit schema');
      }
      const auditSources = new Map((audit.sources ?? []).map(s => [s.id, s]));
      const auditClaims = new Map((audit.claims ?? []).map(c => [c.id, c]));
      for (const s of cat.sources) {
        const a = auditSources.get(s.id);
        if (!a) {
          issues.push(`missing source ${s.id} in ${spec.file}`);
          continue;
        }
        if (s.doi && a.doi !== s.doi) issues.push(`DOI mismatch for ${s.id}: ${s.doi} vs ${a.doi}`);
        if (spec.verbatimInCatalog) {
          if (typeof a.license !== 'string' || a.license !== s.license) issues.push(`license mismatch for ${s.id}`);
          if (!isValidHttpsUrl(a.fullTextUrl)) issues.push(`invalid audit fullTextUrl for ${s.id}`);
        } else if (a.url && !isValidHttpsUrl(a.url)) {
          issues.push(`invalid audit url for ${s.id}`);
        }
      }
      for (const c of cat.claims) {
        const a = auditClaims.get(c.id);
        if (!a) {
          issues.push(`missing claim ${c.id} in ${spec.file}`);
          continue;
        }
        if (a.locator !== c.locator) issues.push(`locator mismatch for ${c.id}`);
        if (typeof a.verbatimQuote !== 'string' || a.verbatimQuote.trim().length < 40) {
          issues.push(`missing/short verbatimQuote in audit for ${c.id}`);
        } else if (spec.verbatimInCatalog && a.verbatimQuote !== c.verbatimQuote) {
          issues.push(`verbatimQuote mismatch for ${c.id}`);
        }
      }
      record(`audit parity: ${spec.moduleId}`, issues.length === 0, issues.join('; ') || `${cat.sources.length} sources / ${cat.claims.length} claims verified against ${spec.file}`);
    } catch (error) {
      record(`audit parity: ${spec.moduleId}`, false, error.message);
    }
  }

  // 3. Cell-evidence & method-recipes audit coverage (sources, claims, full-text licenses & parameter locators)
  try {
    const cellAudit = readJsonFile(join(directory, 'docs/cell-evidence-audit.json'));
    const recipeAudit = readJsonFile(join(directory, 'docs/method-recipes-audit.json'));
    const cellCat = getEvidenceCatalog();
    const cellSourceIds = new Set(cellCat.sources.map(s => s.id));
    const cellAuditSources = new Map((cellAudit.catalog?.sources ?? []).map(s => [s.id, s]));
    const cellAuditClaims = new Map((cellAudit.catalog?.claims ?? []).map(c => [c.id, c]));
    const recipeAuditDois = new Set((recipeAudit.identifierChecks ?? []).map(r => r.doi));
    const recipeFullTextSourceIds = new Set((recipeAudit.fullTextAccess ?? []).map(r => r.sourceId));
    const issues = [];
    for (const s of cellCat.sources) {
      const a = cellAuditSources.get(s.id);
      const covered = Boolean(a) || (s.doi && recipeAuditDois.has(s.doi));
      if (!covered) issues.push(`cell-evidence source ${s.id} not covered by cell-evidence-audit.json or method-recipes-audit.json`);
      if (a && s.doi && a.doi !== s.doi) issues.push(`cell-evidence audit DOI mismatch for ${s.id}: ${s.doi} vs ${a.doi}`);
    }
    for (const c of cellCat.claims) {
      const a = cellAuditClaims.get(c.id);
      if (a) {
        if (a.sourceId !== c.sourceId) issues.push(`cell-evidence audit sourceId mismatch for ${c.id}: ${c.sourceId} vs ${a.sourceId}`);
        if (a.locator !== c.locator) issues.push(`cell-evidence audit locator mismatch for ${c.id}`);
      } else if (!recipeFullTextSourceIds.has(c.sourceId)) {
        issues.push(`cell-evidence claim ${c.id} (source ${c.sourceId}) not covered by cell-evidence-audit.json or method-recipes-audit.json fullTextAccess`);
      }
    }
    for (const r of recipeAudit.identifierChecks ?? []) {
      if (!isValidDoi(r.doi)) issues.push(`malformed DOI in method-recipes-audit.json: ${r.doi}`);
    }
    for (const ft of recipeAudit.fullTextAccess ?? []) {
      if (!cellSourceIds.has(ft.sourceId)) issues.push(`method-recipes fullTextAccess references unknown source ${ft.sourceId}`);
      if (typeof ft.license !== 'string' || !ft.license.trim()) issues.push(`method-recipes fullTextAccess missing license for ${ft.sourceId}`);
    }
    for (const p of recipeAudit.parameters ?? []) {
      if (!cellSourceIds.has(p.sourceId)) issues.push(`method-recipes parameter ${p.name} references unknown source ${p.sourceId}`);
      if (typeof p.locator !== 'string' || !p.locator.trim()) issues.push(`method-recipes parameter ${p.name} missing locator`);
    }
    record(
      'audit parity: cell-evidence & method-recipes',
      issues.length === 0,
      issues.join('; ') || `${cellCat.sources.length} cell sources, ${cellCat.claims.length} cell claims, ${recipeAudit.fullTextAccess?.length ?? 0} full-text licenses & ${recipeAudit.parameters?.length ?? 0} recipe parameter locators verified`,
    );
  } catch (error) {
    record('audit parity: cell-evidence & method-recipes', false, error.message);
  }

  // 4. Cross-catalog reference integrity across every downstream module
  const crossChecks = [
    ['cross-ref: repair-research -> cell-evidence', () => validateRepairResearchCatalog(getRepairResearchCatalog(), getEvidenceCatalog())],
    ['cross-ref: method-recipes -> cell-evidence & repair-research', () => validateRecipeCatalog(getRecipeCatalog(), getEvidenceCatalog(), getRepairResearchCatalog())],
    ['cross-ref: acceleration-theory -> cell-evidence', () => validateMechanismCatalog(getMechanismCatalog(), getEvidenceCatalog())],
    ['cross-ref: longevity-theory -> cell & aging evidence', () => validateBarrierCatalog(getBarrierCatalog(), getEvidenceCatalog(), getAgingEvidenceCatalog())],
    ['cross-ref: applications -> applications-evidence', () => validateApplicationsCatalog(getApplicationsLedger(), getApproachCatalog(), getApplicationsEvidenceCatalog())],
    ['cross-ref: research-program -> 4 evidence catalogs', () => validateProgramNodes(getProgramNodes())],
    ['cross-ref: tissue-atlas -> 5 evidence catalogs, program & applications', () => validateTissueTargets(getTissueTargets())],
    ['cross-ref: scaffold-methods -> scaffold-evidence', () => validateScaffoldMethods(getScaffoldMethods())],
    ['cross-ref: organ-research -> cell-evidence', () => validateOrganBarriers(getOrganResearchSummary('liver').barriers)],
    ['cross-ref: hardware-costs URLs & fetch dates', () => validateHardwareCatalog(getHardwareCatalog())],
    ['cross-ref: experiment-benchmarks -> experiment-evidence', () => validateExperimentBenchmarkCitations(PRE_REGISTERED_BENCHMARKS, getExperimentEvidenceCatalog())],
    ['cross-ref: unit-bridge -> experiment-evidence', () => validateUnitBridgeCitations(UNIT_PRESETS, getExperimentEvidenceCatalog())],
  ];
  for (const [name, fn] of crossChecks) {
    try {
      fn();
      record(name, true, 'consistent');
    } catch (error) {
      record(name, false, error.message);
    }
  }

  // 5. Procedure walkthrough publishedBasis DOI/HTTPS consistency
  const procIssues = [];
  for (const step of PROCEDURE_STEPS) {
    for (const basis of step.publishedBasis) {
      if (!isValidHttpsUrl(basis.url)) procIssues.push(`${step.id}: invalid HTTPS URL ${basis.url}`);
      if (basis.doi !== null) {
        if (!isValidDoi(basis.doi)) procIssues.push(`${step.id}: malformed DOI ${basis.doi}`);
        else if (basis.url !== `https://doi.org/${basis.doi}`) {
          procIssues.push(`${step.id}: DOI URL mismatch (${basis.url} vs https://doi.org/${basis.doi})`);
        }
      }
    }
  }
  record('procedure publishedBasis DOIs & HTTPS URLs', procIssues.length === 0, procIssues.join('; ') || `${PROCEDURE_STEPS.length} procedure steps checked`);

  return {
    schema: CITATION_CHECK_SCHEMA,
    ok: failures.length === 0,
    totals: {
      modules: ledgerAudit.moduleCount,
      sources: ledgerAudit.sourceCount,
      claims: ledgerAudit.claimCount,
      uniqueDois: ledgerAudit.uniqueDoiCount,
      checksRun: checks.length,
      failures: failures.length,
    },
    checks,
    failures,
    summary: `Checked ${checks.length} citation-ledger consistency invariants across ${ledgerAudit.moduleCount} evidence catalogs (${ledgerAudit.sourceCount} sources, ${ledgerAudit.claimCount} claims): ${failures.length} failure(s).`,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const result = checkCitationLedger(rootDir);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
