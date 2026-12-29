import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** In-repo claims-language scanner: mechanically flags overclaim, procedure-imperative and human-outcome language in authored source text, index.html, README.md, and public non-archive docs/*.md. A scripted honesty check, not a substitute for external review. */
export const CLAIM_PATTERNS = [
  { name: 'outcome-assertion', severity: 'high', negationWindow: 80, pattern: /\b(will|shall|guarantees?|guaranteed)\s+(cure|regenerate|restore|heal|repair)\b/gi },
  { name: 'clinical-certainty', severity: 'high', negationWindow: 80, pattern: /\bclinically\s+proven\b/gi },
  { name: 'imperative-procedure', severity: 'high', negationWindow: 80, pattern: /\byou\s+(should|must)\s+(inject|take|administer|implant|dosing)\b/gi },
  { name: 'human-outcome-upgrade', severity: 'medium', negationWindow: 80, pattern: /\b(safe|established|proven|effective)\s+(for|in)\s+humans?\b/gi },
  { name: 'unsourced-human-claim', severity: 'medium', negationWindow: 80, pattern: /\b(humans|patients)\s+(are|can be|will be)\s+(cured|repaired|restored)\b/gi },
];
/** Per-finding reviewed exceptions only (never whole-file suppression). */
export const ALLOWLIST = [];
/** Development-history planning archives shared by claims scanning and release inventory. */
export const PLANNING_ARCHIVES = [
  'docs/IMPLEMENTATION_HISTORY_2026-11-03.md',
  'docs/IMPLEMENTATION_PHASES_A_G_2026-11-03.md',
  'docs/IMPLEMENTATION_PHASE_B_ONLY_2026-11-03.md',
  'docs/IMPLEMENTATION_PLAN_ARCHIVE_2026-11-04.md',
  'docs/IMPLEMENTATION_PLAN_B_G_2026-11-03.md',
  'docs/IMPLEMENTATION_PLAN_CONTINUATION_ARCHIVE_2026-11-04.md',
  'docs/IMPLEMENTATION_VERIFICATION_CLOSEOUT_2026-11-03.md',
  'docs/IMPLEMENTATION_PROGRESS_2026-11-03.md',
  'docs/IMPLEMENTATION_PROGRESS_2026-11-04.md',
  'docs/IMPLEMENTATION_PLAN_2026-11-04_ARCHIVE.md',
];
const ARCHIVED_DOCS = new Set(PLANNING_ARCHIVES);
const NEGATION = /\b(not|no|never|nothing|neither|nor|unproven|unestablished|unknown)\b/i;
function lineAt(text, index) {
  return text.slice(0, index).split('\n').length;
}
function contextAt(text, index, window = 80) {
  const slice = text.slice(Math.max(0, index - window), index);
  const boundary = Math.max(
    slice.lastIndexOf('\n'),
    slice.lastIndexOf('.'),
    slice.lastIndexOf(';'),
    slice.lastIndexOf('!'),
    slice.lastIndexOf('?'),
    slice.lastIndexOf('>'),
  );
  return boundary >= 0 ? slice.slice(boundary + 1) : slice;
}
export function scanText(text, fileName) {
  const findings = [];
  for (const rule of CLAIM_PATTERNS) {
    for (const match of text.matchAll(rule.pattern)) {
      if (rule.negationWindow && NEGATION.test(contextAt(text, match.index ?? 0, rule.negationWindow))) continue;
      findings.push({ finding: match[0].trim(), file: fileName, line: lineAt(text, match.index ?? 0), pattern: rule.name, severity: rule.severity });
    }
  }
  return findings;
}
function collectTargetFiles(directory) {
  const targets = [];
  const srcDir = join(directory, 'src');
  if (existsSync(srcDir)) {
    for (const f of readdirSync(srcDir).filter(name => name.endsWith('.js')).sort()) {
      targets.push({ rel: `src/${f}`, abs: join(srcDir, f) });
    }
  }
  for (const rootFile of ['index.html', 'README.md']) {
    const abs = join(directory, rootFile);
    if (existsSync(abs)) targets.push({ rel: rootFile, abs });
  }
  const docsDir = join(directory, 'docs');
  if (existsSync(docsDir)) {
    for (const f of readdirSync(docsDir).filter(name => name.endsWith('.md')).sort()) {
      const rel = `docs/${f}`;
      if (ARCHIVED_DOCS.has(rel)) continue;
      targets.push({ rel, abs: join(docsDir, f) });
    }
  }
  return targets;
}
export function scanClaims(directory) {
  const targets = collectTargetFiles(directory);
  if (targets.length === 0) {
    throw new Error(`No scannable source or public doc files found in ${directory}`);
  }
  const findings = [];
  const reviewed = [];
  for (const { rel, abs } of targets) {
    const text = readFileSync(abs, 'utf8');
    const fileFindings = scanText(text, rel);
    for (const finding of fileFindings) {
      const allow = ALLOWLIST.find(a => a.file === rel && a.pattern === finding.pattern && a.finding === finding.finding);
      if (allow) reviewed.push({ ...finding, reviewedReason: allow.reason });
      else findings.push(finding);
    }
  }
  return {
    schema: 'bioprinting-workbench/claims-scan/1',
    scannedCount: targets.length,
    findings,
    reviewed,
    summary: `Scanned ${targets.length} authored source and public doc files: ${findings.length} unreviewed finding(s), ${reviewed.length} reviewed. Unreviewed findings fail the release check.`,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = scanClaims(dirname(fileURLToPath(import.meta.url)) + '/..');
  console.log(JSON.stringify(result, null, 2));
  if (result.findings.length) process.exitCode = 1;
}
