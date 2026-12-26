/**
 * Node filesystem auditor for settlement-sim/contribution/1 intake bundles.
 * Keeps all Node-only I/O out of src/settlement-intake.js so src/ remains 100% browser-safe ESM.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUDIT_SCHEMA,
  FORBIDDEN_HOST_PATH_RE,
  MAX_CONTRIBUTION_BYTES,
  SettlementIntakeError,
  parseStrictJson,
  validateContributionDoc,
} from '../src/settlement-intake.js';

function readSafeRegularFile(filePath, label = basename(filePath)) {
  const st = lstatSync(filePath);
  if (st.isSymbolicLink()) {
    throw new SettlementIntakeError(`${label}: symlinks are rejected`);
  }
  if (!st.isFile()) {
    throw new SettlementIntakeError(`${label}: not a regular file`);
  }
  if (st.size > MAX_CONTRIBUTION_BYTES) {
    throw new SettlementIntakeError(`${label}: exceeds ${MAX_CONTRIBUTION_BYTES} byte limit (${st.size} bytes)`);
  }
  const raw = readFileSync(filePath);
  if (raw.length > MAX_CONTRIBUTION_BYTES) {
    throw new SettlementIntakeError(`${label}: exceeds ${MAX_CONTRIBUTION_BYTES} byte limit`);
  }
  return raw;
}

function auditOneFile(filePath) {
  const label = basename(filePath);
  const raw = readSafeRegularFile(filePath, label);
  const parsed = parseStrictJson(raw, label);
  const validated = validateContributionDoc(parsed, { rawBytes: raw });
  return {
    file: label,
    contribution_id: validated.contribution_id,
    sha256: createHash('sha256').update(raw).digest('hex'),
    bytes: raw.length,
    sim_sha: validated.sim_sha,
    repo_sha: validated.repo_sha,
    direction: typeof validated.direction === 'string' ? validated.direction : 'custom_object',
  };
}

export function auditSettlementRun(target, { allowEmptyDir = false } = {}) {
  const targetPath = resolve(String(target));
  let st;
  try {
    st = lstatSync(targetPath);
  } catch {
    throw new SettlementIntakeError(`settlement intake path not found: ${target}`);
  }
  if (st.isSymbolicLink()) {
    throw new SettlementIntakeError(`settlement intake symlink rejected: ${target}`);
  }

  const records = [];
  if (st.isFile()) {
    records.push(auditOneFile(targetPath));
  } else if (st.isDirectory()) {
    const entries = readdirSync(targetPath).sort();
    const unexpectedSchemas = entries.filter(
      (name) => name.startsWith('schema.') && name.endsWith('.json') && name !== 'schema.contribution-v1.json',
    );
    if (unexpectedSchemas.length > 0) {
      throw new SettlementIntakeError(`unexpected schema JSON file(s) rejected: ${unexpectedSchemas.join(', ')}`);
    }
    if (entries.includes('schema.contribution-v1.json')) {
      const schemaRaw = readSafeRegularFile(join(targetPath, 'schema.contribution-v1.json'), 'schema.contribution-v1.json');
      let schemaText;
      try {
        schemaText = new TextDecoder('utf-8', { fatal: true }).decode(schemaRaw);
      } catch {
        throw new SettlementIntakeError('schema.contribution-v1.json: invalid UTF-8 encoding');
      }
      if (FORBIDDEN_HOST_PATH_RE.test(schemaText)) {
        throw new SettlementIntakeError('schema.contribution-v1.json contains forbidden host path');
      }
      parseStrictJson(schemaRaw, 'schema.contribution-v1.json');
    }

    const contribNames = entries.filter((name) => name.endsWith('.json') && !name.startsWith('schema.'));
    if (contribNames.length === 0) {
      if (!allowEmptyDir) {
        throw new SettlementIntakeError(`no contribution JSON files found in ${target}`);
      }
      return {
        schema: AUDIT_SCHEMA,
        status: 'verified_empty',
        checked_count: 0,
        contributions: [],
        simulation_only: true,
        physical_operation_authorized: false,
        manufacturing_release: false,
        claimsTissueViability: false,
        claimsPrintability: false,
        publicationReviewStatus: 'not-approved',
      };
    }
    const seenIds = new Set();
    for (const name of contribNames) {
      const rec = auditOneFile(join(targetPath, name));
      if (seenIds.has(rec.contribution_id)) {
        throw new SettlementIntakeError(`${name}: duplicate contribution_id "${rec.contribution_id}"`);
      }
      seenIds.add(rec.contribution_id);
      records.push(rec);
    }
  } else {
    throw new SettlementIntakeError(`unsupported settlement intake target: ${target}`);
  }

  return {
    schema: AUDIT_SCHEMA,
    status: 'verified',
    checked_count: records.length,
    contributions: records,
    simulation_only: true,
    physical_operation_authorized: false,
    manufacturing_release: false,
    claimsTissueViability: false,
    claimsPrintability: false,
    publicationReviewStatus: 'not-approved',
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let allowEmptyDir = false;
  let target = null;
  for (const arg of args) {
    if (arg === '--allow-empty-dir') allowEmptyDir = true;
    else if (arg.startsWith('-')) {
      console.error(`FAIL: unknown option: ${arg}`);
      process.exit(2);
    } else if (target !== null) {
      console.error(`FAIL: unexpected extra positional argument: ${arg}`);
      process.exit(2);
    } else target = arg;
  }
  target ??= 'experiments/settlement_runs';

  try {
    const report = auditSettlementRun(target, { allowEmptyDir });
    console.log(JSON.stringify(report, null, 2));
  } catch (err) {
    console.error(`FAIL: ${err.message}`);
    process.exit(1);
  }
}
