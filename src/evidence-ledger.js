// Unified client-side Evidence & Citation Ledger across all ten authored evidence catalogs.
// Pure browser ESM (no Node APIs, no network fetches). Preserves species separation,
// secondhand-restatement labeling, verbatim quotes where authored, locators, and DOI links.
import { getEvidenceCatalog } from './cell-evidence.js';
import { getAgingEvidenceCatalog } from './aging-evidence.js';
import { getApplicationsEvidenceCatalog } from './applications-evidence.js';
import { getGeroscienceEvidenceCatalog } from './geroscience-evidence.js';
import { getTissueEvidenceCatalog } from './tissue-evidence.js';
import { getScaffoldEvidenceCatalog } from './scaffold-evidence.js';
import { getNozzleShearCatalog } from './nozzle-shear.js';
import { getVascularSupplyCatalog } from './vascular-supply.js';
import { getGenomeRestoreCatalog } from './genome-restore.js';
import { getExperimentEvidenceCatalog } from './experiment-evidence.js';

export const EVIDENCE_LEDGER_SCHEMA = 'bioprinting-workbench/evidence-ledger/1';
const DOI_RE = /^10\.\d{4,9}\/\S+$/;

export const EVIDENCE_MODULES = Object.freeze([
  Object.freeze({ id: 'cell-evidence', label: 'Cell division & genome stability', style: 'summary-catalog', load: getEvidenceCatalog }),
  Object.freeze({ id: 'aging-evidence', label: 'Aging & longevity theory', style: 'summary-catalog', load: getAgingEvidenceCatalog }),
  Object.freeze({ id: 'applications-evidence', label: 'Applications & soft tissue', style: 'summary-catalog', load: getApplicationsEvidenceCatalog }),
  Object.freeze({ id: 'geroscience-evidence', label: 'Geroscience research program', style: 'summary-catalog', load: getGeroscienceEvidenceCatalog }),
  Object.freeze({ id: 'tissue-evidence', label: 'Tissue atlas frontier targets', style: 'summary-catalog', load: getTissueEvidenceCatalog }),
  Object.freeze({ id: 'scaffold-evidence', label: 'Scaffold methods survey', style: 'summary-catalog', load: getScaffoldEvidenceCatalog }),
  Object.freeze({ id: 'nozzle-shear', label: 'Nozzle shear reference', style: 'verbatim-fulltext', load: getNozzleShearCatalog }),
  Object.freeze({ id: 'vascular-supply', label: 'Vascular Krogh supply reference', style: 'verbatim-fulltext', load: getVascularSupplyCatalog }),
  Object.freeze({ id: 'genome-restore', label: 'Genome backup & restore desk', style: 'verbatim-fulltext', load: getGenomeRestoreCatalog }),
  Object.freeze({ id: 'experiment-evidence', label: 'Experiment benchmark literature', style: 'verbatim-fulltext', load: getExperimentEvidenceCatalog }),
]);

export function isValidHttpsUrl(raw) {
  if (typeof raw !== 'string' || !raw || /\s/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidDoi(raw) {
  return typeof raw === 'string' && DOI_RE.test(raw);
}

function normalizeSource(mod, source) {
  const doi = source.doi ?? null;
  const doiUrl = doi ? `https://doi.org/${doi}` : null;
  const fullTextUrl = source.fullTextUrl || source.url || doiUrl;
  const url = source.url || doiUrl || fullTextUrl;
  const license = source.license ?? null;
  return {
    sourceKey: `${mod.id}:${source.id}`,
    moduleId: mod.id,
    moduleLabel: mod.label,
    catalogStyle: mod.style,
    id: source.id,
    doi,
    doiUrl,
    identifierStatus: source.identifierStatus ?? (doi ? 'resolved' : 'not-applicable'),
    title: source.title ?? source.citation ?? source.id,
    citation: source.citation ?? `${source.title} (${source.journalYear})`,
    journalYear: String(source.journalYear),
    url,
    fullTextUrl,
    license,
    licenseLabel: license ?? 'Not recorded in summary catalog (see primary URL)',
    reviewKind: source.reviewKind ?? 'agent-source-reading',
    supportStatus: source.supportStatus ?? 'reviewed',
    reviewedOn: source.reviewedOn ?? null,
  };
}

function normalizeEntry(mod, claim, sourcesById, singleSource) {
  const source = claim.sourceId === undefined
    ? singleSource
    : (sourcesById.get(claim.sourceId) ?? null);
  const species = claim.species ?? 'other';
  const basis = claim.basis ?? 'agent-source-reading';
  return {
    entryId: `${mod.id}:${claim.id}`,
    claimId: claim.id,
    moduleId: mod.id,
    moduleLabel: mod.label,
    catalogStyle: mod.style,
    sourceKey: source ? source.sourceKey : `${mod.id}:${claim.sourceId ?? 'missing'}`,
    sourceId: source ? source.id : (claim.sourceId ?? null),
    sourceTitle: source ? source.title : String(claim.sourceId ?? 'Missing source'),
    sourceCitation: source ? source.citation : '',
    journalYear: source ? source.journalYear : '',
    doi: source ? source.doi : null,
    doiUrl: source ? source.doiUrl : null,
    url: source ? source.url : null,
    fullTextUrl: source ? source.fullTextUrl : null,
    license: source ? source.license : null,
    licenseLabel: source ? source.licenseLabel : 'Missing source reference',
    species,
    basis,
    supportStatus: claim.supportStatus,
    locator: claim.locator,
    statement: claim.statement,
    verbatimQuote: claim.verbatimQuote ?? null,
    context: claim.modelContext ?? claim.context ?? claim.topic ?? claim.step ?? '',
    limitations: [...(claim.limitations ?? [])],
  };
}

let cachedLedger = null;

export function buildEvidenceLedger({ modules: moduleList = EVIDENCE_MODULES } = {}) {
  const useCache = moduleList === EVIDENCE_MODULES;
  if (useCache && cachedLedger) return structuredClone(cachedLedger);
  const sources = [];
  const entries = [];
  const modules = [];
  for (const mod of moduleList) {
    const raw = mod.load();
    const normSources = raw.sources.map(s => normalizeSource(mod, s));
    const sourcesById = new Map(normSources.map(s => [s.id, s]));
    const singleSource = normSources.length === 1 ? normSources[0] : null;
    const normEntries = raw.claims.map(c => normalizeEntry(mod, c, sourcesById, singleSource));
    sources.push(...normSources);
    entries.push(...normEntries);
    modules.push({
      id: mod.id,
      label: mod.label,
      style: mod.style,
      sourceCount: normSources.length,
      claimCount: normEntries.length,
    });
  }
  const uniqueSorted = values => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  const built = {
    schema: EVIDENCE_LEDGER_SCHEMA,
    modules,
    sources,
    entries,
    facets: {
      modules: modules.map(m => ({ id: m.id, label: m.label })),
      species: uniqueSorted(entries.map(e => e.species)),
      bases: uniqueSorted(entries.map(e => e.basis)),
      supportStatuses: uniqueSorted(entries.map(e => e.supportStatus)),
    },
    notice: 'Agent-read open-access literature index only — not independent domain review, not biological validation, and never treatment or protocol advice.',
  };
  if (useCache) cachedLedger = built;
  return structuredClone(built);
}

export function filterEvidenceLedger(
  ledger = buildEvidenceLedger(),
  {
    moduleId = 'all',
    species = 'all',
    basis = 'all',
    supportStatus = 'all',
    query = '',
    verbatimOnly = false,
  } = {},
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  return ledger.entries.filter(entry => {
    if (moduleId && moduleId !== 'all' && entry.moduleId !== moduleId) return false;
    if (species && species !== 'all' && entry.species !== species) return false;
    if (basis && basis !== 'all' && entry.basis !== basis) return false;
    if (supportStatus && supportStatus !== 'all' && entry.supportStatus !== supportStatus) return false;
    if (verbatimOnly && !entry.verbatimQuote) return false;
    if (!terms.length) return true;
    const haystack = [
      entry.claimId,
      entry.moduleLabel,
      entry.sourceTitle,
      entry.sourceCitation,
      entry.doi ?? '',
      entry.locator,
      entry.statement,
      entry.verbatimQuote ?? '',
      entry.context,
      entry.species,
      entry.basis,
      ...entry.limitations,
    ].join(' ').toLowerCase();
    return terms.every(term => haystack.includes(term));
  });
}

/** Pure metadata consistency audit over all authored evidence catalogs (browser-safe). */
export function auditEvidenceLedger(ledger = buildEvidenceLedger()) {
  const issues = [];
  const claimIds = new Map();
  const doiIndex = new Map();
  const sourceKeys = new Set();

  for (const s of ledger.sources) {
    if (sourceKeys.has(s.sourceKey)) issues.push(`Duplicate source key: ${s.sourceKey}`);
    sourceKeys.add(s.sourceKey);

    if (s.doi !== null) {
      if (!isValidDoi(s.doi)) issues.push(`Malformed DOI for ${s.sourceKey}: ${s.doi}`);
      const normalizedDoi = s.doi.toLowerCase();
      if (!doiIndex.has(normalizedDoi)) doiIndex.set(normalizedDoi, []);
      doiIndex.get(normalizedDoi).push(s);
    } else if (s.identifierStatus !== 'not-applicable') {
      issues.push(`Source ${s.sourceKey} lacks DOI without identifierStatus=not-applicable`);
    }

    if (!isValidHttpsUrl(s.url)) issues.push(`Invalid HTTPS url for ${s.sourceKey}: ${s.url}`);
    if (!isValidHttpsUrl(s.fullTextUrl)) issues.push(`Invalid HTTPS fullTextUrl for ${s.sourceKey}: ${s.fullTextUrl}`);

    if (s.catalogStyle === 'verbatim-fulltext') {
      if (typeof s.license !== 'string' || !s.license.trim()) {
        issues.push(`Full-text source ${s.sourceKey} missing license metadata`);
      }
      if (!s.doi) {
        issues.push(`Full-text source ${s.sourceKey} missing DOI`);
      }
    }
  }

  for (const e of ledger.entries) {
    if (claimIds.has(e.claimId)) {
      issues.push(`Cross-catalog claim ID collision: ${e.claimId} (${claimIds.get(e.claimId)} vs ${e.moduleId})`);
    } else {
      claimIds.set(e.claimId, e.moduleId);
    }
    if (!sourceKeys.has(e.sourceKey)) issues.push(`Claim ${e.entryId} references missing source ${e.sourceKey}`);
    if (typeof e.locator !== 'string' || !e.locator.trim()) issues.push(`Claim ${e.entryId} missing locator`);
    if (typeof e.statement !== 'string' || !e.statement.trim()) issues.push(`Claim ${e.entryId} missing statement`);
    if (!Array.isArray(e.limitations) || !e.limitations.length) issues.push(`Claim ${e.entryId} missing limitations`);
    if (e.catalogStyle === 'verbatim-fulltext') {
      if (typeof e.verbatimQuote !== 'string' || e.verbatimQuote.trim().length < 60) {
        issues.push(`Full-text claim ${e.entryId} missing verifiable verbatimQuote`);
      }
    }
  }

  // Same-DOI cross-catalog consistency check: if the same DOI appears in multiple catalogs,
  // verify their publication year does not contradict.
  for (const [doi, group] of doiIndex) {
    if (group.length < 2) continue;
    const years = new Set(group.map(s => String(s.journalYear).match(/\b(19|20)\d{2}\b/)?.[0] ?? s.journalYear));
    if (years.size > 1) {
      issues.push(`Conflicting years for shared DOI ${doi}: ${[...years].join(' vs ')}`);
    }
  }

  return {
    schema: 'bioprinting-workbench/evidence-ledger-audit/1',
    ok: issues.length === 0,
    moduleCount: ledger.modules.length,
    sourceCount: ledger.sources.length,
    claimCount: ledger.entries.length,
    uniqueDoiCount: doiIndex.size,
    issues,
  };
}
