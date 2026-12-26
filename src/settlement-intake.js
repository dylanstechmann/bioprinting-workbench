/**
 * Strict fail-closed validator for settlement-sim/contribution/1 intake bundles.
 * Pure browser-safe ESM with a strict RFC-8259 duplicate-key JSON parser and bioprinting
 * honesty boundary enforcement (no tissue viability, printability, or clinical release claims).
 * Filesystem auditing lives in scripts/audit-settlement-run.mjs.
 */

export const CONTRIBUTION_SCHEMA = 'settlement-sim/contribution/1';
export const AUDIT_SCHEMA = 'bioprinting-workbench/settlement-intake-audit/1';
export const MAX_CONTRIBUTION_BYTES = 1_048_576;

export const ALLOWED_AUTHOR_MODES = new Set(['single_user', 'external_contributor']);
export const ALLOWED_DIRECTIONS = new Set([
  'extrusion_parameter_sweep',
  'scaffold_hypothesis',
  'vascular_skin_trade',
  'virtual_cell_exchange',
]);

export const REQUIRED_TOP_LEVEL_KEYS = new Set([
  'schema',
  'contribution_id',
  'created_at',
  'save_id',
  'sim_sha',
  'repo_sha',
  'author',
  'direction',
  'metrics',
  'notes',
  'simulation_only',
  'physical_operation_authorized',
  'manufacturing_release',
  'human_review_required',
]);

const CONTRIBUTION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{2,95}$/;
const CREATED_AT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const GIT_SHA40_RE = /^[0-9a-f]{40}$/;
const ZERO_SHA40 = '0'.repeat(40);
const PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const WINDOWS_RESERVED = new Set([
  'CON', 'PRN', 'AUX', 'NUL',
  ...Array.from({ length: 9 }, (_, i) => `COM${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `LPT${i + 1}`),
]);

const FORBIDDEN_TRUE_FLAGS = new Set([
  'physical_operation_authorized',
  'manufacturing_release',
  'robotActuationAuthorized',
  'robot_actuation_authorized',
  'clinicalOrSurgicalRelease',
  'biologicalMaterialPresent',
  'claimsTissueViability',
  'claimsPrintability',
  'human_intervention_authorized',
  'confirmatory_claim_allowed',
  'resolves_human_gate',
  'physical_operation_allowed',
  'biological_claim_allowed',
  'guide_design_provided',
  'guide_design_or_protocol_provided',
  'personal_genome_accepted',
  'clinical_or_therapeutic_authorized',
  'clinical_or_cosmetic_intervention_authorized',
  'physical_or_clinical_authorization',
  'authorizing',
]);

const RAW_SAVE_BLOCK_KEYS = new Set([
  'economy', 'weather', 'save_slots', 'world_state', 'buildings',
  'agents', 'inventory', 'autosave', 'fleet', 'colonists', 'grid', 'structures',
]);

export const FORBIDDEN_HOST_PATH_RE = new RegExp(
  [
    '/work' + 'space/',
    '/ho' + 'me/',
    '/Us' + 'ers/',
    '[A-Za-z]:\\\\',
  ].join('|')
);

export class SettlementIntakeError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SettlementIntakeError';
  }
}

function isAsciiPrintable(text) {
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c < 32 || c > 126) return false;
  }
  return true;
}

function hasDisallowedControl(text, allowNewline = false) {
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (allowNewline && ch === '\n') continue;
    const code = text.charCodeAt(i);
    if (code < 32 || code === 127 || (code >= 0x80 && code <= 0x9f)) return true;
  }
  const stripped = allowNewline ? text.replace(/\n/g, '') : text;
  return /\p{C}/u.test(stripped);
}

function isReservedContributionId(cid) {
  const low = cid.toLowerCase();
  return (
    low === 'schema' ||
    low.startsWith('schema.') ||
    low.startsWith('schema_') ||
    low.startsWith('example_') ||
    low === 'readme' ||
    low.startsWith('readme.')
  );
}

function decodeStrictUtf8(bytes, label = 'input') {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new SettlementIntakeError(`${label}: invalid UTF-8 encoding`);
  }
}

/**
 * Strict RFC-8259 recursive-descent JSON parser rejecting duplicate keys,
 * prototype-pollution keys, non-finite numbers, and excessive nesting depth.
 */
export function parseStrictJson(rawInput, label = 'input') {
  let text;
  if (rawInput instanceof Uint8Array) {
    if (rawInput.byteLength > MAX_CONTRIBUTION_BYTES) {
      throw new SettlementIntakeError(`${label}: exceeds ${MAX_CONTRIBUTION_BYTES} byte limit (${rawInput.byteLength} bytes)`);
    }
    if (rawInput.includes(0)) throw new SettlementIntakeError(`${label}: contains raw NUL byte`);
    text = decodeStrictUtf8(rawInput, label);
  } else if (typeof rawInput === 'string') {
    const encoded = new TextEncoder().encode(rawInput);
    if (encoded.byteLength > MAX_CONTRIBUTION_BYTES) {
      throw new SettlementIntakeError(`${label}: exceeds ${MAX_CONTRIBUTION_BYTES} byte limit (${encoded.byteLength} bytes)`);
    }
    text = rawInput;
  } else {
    throw new SettlementIntakeError(`${label}: input must be Uint8Array or string`);
  }
  if (text.includes('\0')) throw new SettlementIntakeError(`${label}: contains NUL byte`);

  let pos = 0;
  const len = text.length;
  const MAX_DEPTH = 64;

  function skipWs() {
    while (pos < len) {
      const c = text.charCodeAt(pos);
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) pos += 1;
      else break;
    }
  }

  function parseString() {
    if (text[pos] !== '"') throw new SettlementIntakeError(`${label}: expected string at offset ${pos}`);
    pos += 1;
    let out = '';
    while (pos < len) {
      const ch = text[pos];
      const code = text.charCodeAt(pos);
      if (ch === '"') {
        pos += 1;
        return out;
      }
      if (code < 0x20) {
        throw new SettlementIntakeError(`${label}: unescaped control char in string at offset ${pos}`);
      }
      if (ch === '\\') {
        pos += 1;
        if (pos >= len) throw new SettlementIntakeError(`${label}: truncated escape sequence`);
        const esc = text[pos];
        pos += 1;
        if (esc === '"' || esc === '\\' || esc === '/') out += esc;
        else if (esc === 'b') out += '\b';
        else if (esc === 'f') out += '\f';
        else if (esc === 'n') out += '\n';
        else if (esc === 'r') out += '\r';
        else if (esc === 't') out += '\t';
        else if (esc === 'u') {
          const hex = text.slice(pos, pos + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            throw new SettlementIntakeError(`${label}: invalid unicode escape at offset ${pos}`);
          }
          out += String.fromCharCode(Number.parseInt(hex, 16));
          pos += 4;
        } else {
          throw new SettlementIntakeError(`${label}: invalid escape \\${esc}`);
        }
      } else {
        out += ch;
        pos += 1;
      }
    }
    throw new SettlementIntakeError(`${label}: unterminated string`);
  }

  function parseNumber() {
    const start = pos;
    if (text[pos] === '-') pos += 1;
    if (text[pos] === '0') {
      pos += 1;
    } else if (text[pos] >= '1' && text[pos] <= '9') {
      while (pos < len && text[pos] >= '0' && text[pos] <= '9') pos += 1;
    } else {
      throw new SettlementIntakeError(`${label}: invalid number at offset ${start}`);
    }
    if (text[pos] === '.') {
      pos += 1;
      if (!(text[pos] >= '0' && text[pos] <= '9')) {
        throw new SettlementIntakeError(`${label}: invalid fraction at offset ${pos}`);
      }
      while (pos < len && text[pos] >= '0' && text[pos] <= '9') pos += 1;
    }
    if (text[pos] === 'e' || text[pos] === 'E') {
      pos += 1;
      if (text[pos] === '+' || text[pos] === '-') pos += 1;
      if (!(text[pos] >= '0' && text[pos] <= '9')) {
        throw new SettlementIntakeError(`${label}: invalid exponent at offset ${pos}`);
      }
      while (pos < len && text[pos] >= '0' && text[pos] <= '9') pos += 1;
    }
    const rawNum = text.slice(start, pos);
    const val = Number(rawNum);
    if (!Number.isFinite(val)) {
      throw new SettlementIntakeError(`${label}: non-finite number ${rawNum}`);
    }
    return val;
  }

  function parseValue(depth) {
    if (depth > MAX_DEPTH) throw new SettlementIntakeError(`${label}: JSON nesting exceeds limit`);
    skipWs();
    if (pos >= len) throw new SettlementIntakeError(`${label}: unexpected end of JSON`);
    const ch = text[pos];
    if (ch === '{') {
      pos += 1;
      skipWs();
      const obj = Object.create(null);
      const seen = new Set();
      if (text[pos] === '}') {
        pos += 1;
        return obj;
      }
      while (true) {
        skipWs();
        const key = parseString();
        if (seen.has(key)) {
          throw new SettlementIntakeError(`${label}: duplicate JSON object key "${key}"`);
        }
        seen.add(key);
        if (PROTOTYPE_KEYS.has(key.toLowerCase())) {
          throw new SettlementIntakeError(`${label}: forbidden prototype-pollution key "${key}"`);
        }
        skipWs();
        if (text[pos] !== ':') throw new SettlementIntakeError(`${label}: expected colon at offset ${pos}`);
        pos += 1;
        const val = parseValue(depth + 1);
        Object.defineProperty(obj, key, { value: val, enumerable: true, writable: true, configurable: true });
        skipWs();
        if (text[pos] === '}') {
          pos += 1;
          return obj;
        }
        if (text[pos] !== ',') throw new SettlementIntakeError(`${label}: expected comma or } at offset ${pos}`);
        pos += 1;
      }
    }
    if (ch === '[') {
      pos += 1;
      skipWs();
      const arr = [];
      if (text[pos] === ']') {
        pos += 1;
        return arr;
      }
      while (true) {
        arr.push(parseValue(depth + 1));
        skipWs();
        if (text[pos] === ']') {
          pos += 1;
          return arr;
        }
        if (text[pos] !== ',') throw new SettlementIntakeError(`${label}: expected comma or ] at offset ${pos}`);
        pos += 1;
      }
    }
    if (ch === '"') return parseString();
    if (ch === '-' || (ch >= '0' && ch <= '9')) return parseNumber();
    if (text.startsWith('true', pos)) { pos += 4; return true; }
    if (text.startsWith('false', pos)) { pos += 5; return false; }
    if (text.startsWith('null', pos)) { pos += 4; return null; }
    throw new SettlementIntakeError(`${label}: unexpected token at offset ${pos}`);
  }

  let parsed;
  try {
    parsed = parseValue(0);
  } catch (err) {
    if (err instanceof SettlementIntakeError) throw err;
    throw new SettlementIntakeError(`${label}: invalid JSON: ${err.message}`);
  }
  skipWs();
  if (pos !== len) {
    throw new SettlementIntakeError(`${label}: trailing characters after JSON at offset ${pos}`);
  }
  return parsed;
}

function scanRecursive(node, path, depth = 0, active = new WeakSet()) {
  if (depth > 64) {
    throw new SettlementIntakeError(`nesting depth exceeds limit at ${path}`);
  }
  if (Array.isArray(node)) {
    if (active.has(node)) {
      throw new SettlementIntakeError(`cyclic structure detected at ${path}`);
    }
    active.add(node);
    try {
      for (let i = 0; i < node.length; i += 1) {
        scanRecursive(node[i], `${path}[${i}]`, depth + 1, active);
      }
    } finally {
      active.delete(node);
    }
    return;
  }
  if (node !== null && typeof node === 'object') {
    if (active.has(node)) {
      throw new SettlementIntakeError(`cyclic structure detected at ${path}`);
    }
    active.add(node);
    try {
      for (const [key, val] of Object.entries(node)) {
        if (PROTOTYPE_KEYS.has(key.toLowerCase())) {
          throw new SettlementIntakeError(`forbidden prototype-pollution key at ${path}.${key}`);
        }
        if (hasDisallowedControl(key, false)) {
          throw new SettlementIntakeError(`disallowed control character in key at ${path}.${key}`);
        }
        if (FORBIDDEN_HOST_PATH_RE.test(key)) {
          throw new SettlementIntakeError(`forbidden host path in key at ${path}.${key}`);
        }
        if (RAW_SAVE_BLOCK_KEYS.has(key)) {
          throw new SettlementIntakeError(`raw save-state block key "${key}" forbidden at ${path}.${key}`);
        }
        if (FORBIDDEN_TRUE_FLAGS.has(key) && val !== false) {
          throw new SettlementIntakeError(`forbidden non-false safety/honesty flag at ${path}.${key}`);
        }
        if (key === 'publicationReviewStatus' && val !== 'not-approved') {
          throw new SettlementIntakeError(`publicationReviewStatus must remain "not-approved" at ${path}.${key}`);
        }
        if (key === 'schema' && typeof val === 'string' && val.startsWith('living-settlement-sim/save/')) {
          throw new SettlementIntakeError(`raw save schema forbidden at ${path}.${key}`);
        }
        scanRecursive(val, `${path}.${key}`, depth + 1, active);
      }
    } finally {
      active.delete(node);
    }
    return;
  }
  if (typeof node === 'number' && !Number.isFinite(node)) {
    throw new SettlementIntakeError(`non-finite number at ${path}`);
  }
  if (typeof node === 'string') {
    const allowNl = path === '$.notes';
    if (hasDisallowedControl(node, allowNl)) {
      throw new SettlementIntakeError(`disallowed control character in string at ${path}`);
    }
    if (FORBIDDEN_HOST_PATH_RE.test(node)) {
      throw new SettlementIntakeError(`forbidden host path in string at ${path}`);
    }
  }
}

function validateSha40(val, field) {
  if (typeof val !== 'string' || !GIT_SHA40_RE.test(val) || val === ZERO_SHA40) {
    throw new SettlementIntakeError(`${field} must be a non-zero 40-char lowercase hex git SHA`);
  }
}

export function validateContributionDoc(doc, { rawBytes = null } = {}) {
  if (rawBytes !== null) {
    const bytes = rawBytes instanceof Uint8Array ? rawBytes : new TextEncoder().encode(String(rawBytes));
    if (bytes.byteLength > MAX_CONTRIBUTION_BYTES) {
      throw new SettlementIntakeError(`contribution exceeds ${MAX_CONTRIBUTION_BYTES} byte limit (${bytes.byteLength} bytes)`);
    }
    if (bytes.includes(0)) throw new SettlementIntakeError('contribution contains raw NUL byte');
    const rawText = decodeStrictUtf8(bytes, 'contribution');
    if (FORBIDDEN_HOST_PATH_RE.test(rawText)) {
      throw new SettlementIntakeError('contribution contains forbidden host path');
    }
  }

  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
    throw new SettlementIntakeError('contribution must be a JSON object');
  }

  const rawSchema = doc.schema;
  if (typeof rawSchema === 'string' && rawSchema.startsWith('living-settlement-sim/save/')) {
    throw new SettlementIntakeError('raw living-settlement-sim/save/* payloads are rejected');
  }
  for (const key of Object.keys(doc)) {
    if (RAW_SAVE_BLOCK_KEYS.has(key)) {
      throw new SettlementIntakeError(`raw save-state block "${key}" rejected from settlement intake`);
    }
  }

  scanRecursive(doc, '$');

  if (rawSchema !== CONTRIBUTION_SCHEMA) {
    throw new SettlementIntakeError(`schema must be "${CONTRIBUTION_SCHEMA}"`);
  }

  const keys = Object.keys(doc);
  const missing = [...REQUIRED_TOP_LEVEL_KEYS].filter((k) => !Object.prototype.hasOwnProperty.call(doc, k)).sort();
  if (missing.length > 0) {
    throw new SettlementIntakeError(`missing required top-level keys: ${missing.join(', ')}`);
  }
  const extra = keys.filter((k) => !REQUIRED_TOP_LEVEL_KEYS.has(k)).sort();
  if (extra.length > 0) {
    throw new SettlementIntakeError(`unexpected top-level keys: ${extra.join(', ')}`);
  }

  const cid = doc.contribution_id;
  if (typeof cid !== 'string' || !cid || cid.includes('..') || !CONTRIBUTION_ID_RE.test(cid)) {
    throw new SettlementIntakeError('contribution_id must match ^[A-Za-z0-9][A-Za-z0-9._-]{2,95}$ without ..');
  }
  const stem = cid.split('.', 1)[0].toUpperCase();
  if (PROTOTYPE_KEYS.has(cid.toLowerCase()) || WINDOWS_RESERVED.has(stem) || isReservedContributionId(cid)) {
    throw new SettlementIntakeError('contribution_id uses a forbidden or reserved stem');
  }

  const createdAt = doc.created_at;
  if (typeof createdAt !== 'string' || !CREATED_AT_RE.test(createdAt)) {
    throw new SettlementIntakeError('created_at must be ISO-8601 UTC YYYY-MM-DDTHH:MM:SSZ');
  }
  const parsedDate = new Date(createdAt);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.getUTCFullYear() < 1 || parsedDate.toISOString().slice(0, 19) + 'Z' !== createdAt) {
    throw new SettlementIntakeError('created_at is not a valid calendar UTC timestamp');
  }

  const saveId = doc.save_id;
  if (typeof saveId !== 'string' || !saveId.trim() || saveId.length > 128 || !isAsciiPrintable(saveId)) {
    throw new SettlementIntakeError('save_id must be a non-empty printable ASCII string (<= 128 chars)');
  }

  validateSha40(doc.sim_sha, 'sim_sha');
  validateSha40(doc.repo_sha, 'repo_sha');

  const author = doc.author;
  if (author === null || typeof author !== 'object' || Array.isArray(author)) {
    throw new SettlementIntakeError('author must be an object');
  }
  const authorKeys = Object.keys(author).sort();
  if (authorKeys.length !== 2 || authorKeys[0] !== 'handle' || authorKeys[1] !== 'mode') {
    throw new SettlementIntakeError('author must contain exactly handle and mode');
  }
  if (typeof author.handle !== 'string' || !author.handle.trim() || author.handle.length > 128 || !isAsciiPrintable(author.handle)) {
    throw new SettlementIntakeError('author.handle must be a non-empty printable ASCII string (<= 128 chars)');
  }
  if (typeof author.mode !== 'string' || !ALLOWED_AUTHOR_MODES.has(author.mode)) {
    throw new SettlementIntakeError('author.mode must be single_user or external_contributor');
  }

  const direction = doc.direction;
  if (typeof direction === 'string') {
    if (!ALLOWED_DIRECTIONS.has(direction)) {
      throw new SettlementIntakeError(`direction string must be one of ${[...ALLOWED_DIRECTIONS].sort().join(', ')}`);
    }
  } else if (direction !== null && typeof direction === 'object' && !Array.isArray(direction)) {
    if (Object.keys(direction).length === 0) {
      throw new SettlementIntakeError('direction object must not be empty');
    }
  } else {
    throw new SettlementIntakeError('direction must be a recognized string or non-empty object');
  }

  const metrics = doc.metrics;
  if (metrics === null || typeof metrics !== 'object' || Array.isArray(metrics) || Object.keys(metrics).length === 0) {
    throw new SettlementIntakeError('metrics must be a non-empty object');
  }

  const notes = doc.notes;
  if (typeof notes !== 'string' || notes.length > 4096) {
    throw new SettlementIntakeError('notes must be a string (<= 4096 chars)');
  }

  if (doc.simulation_only !== true) throw new SettlementIntakeError('simulation_only must be boolean true');
  if (doc.physical_operation_authorized !== false) throw new SettlementIntakeError('physical_operation_authorized must be boolean false');
  if (doc.manufacturing_release !== false) throw new SettlementIntakeError('manufacturing_release must be boolean false');
  if (doc.human_review_required !== true) throw new SettlementIntakeError('human_review_required must be boolean true');

  return doc;
}
