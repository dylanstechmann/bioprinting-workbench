// Bounded, deterministic inert custody receipt exporter for lab-logistics handoff metadata.
// Supports `synthetic-oxygen-profile/1` and `bioprinting-workbench/research-exchange/1`
// artifacts only. Strictly inert simulation-record custody: no biological material,
// no robot actuation authorization, no clinical or surgical release, and mandatory human review.
import { assertAllowedKeys, assertPlainRecord, text } from './validation.js';
import { canonicalJsonBytes, sha256Bytes, CANONICALIZATION } from './model-provenance.js';
import { OXYGEN_HANDOFF_SCHEMA } from './oxygen-handoff.js';
import { validateCrossGeometryHandoff } from './oxygen-handoff-compare.js';
import { EXCHANGE_SCHEMA, validateResearchBundle } from './research-exchange.js';

export const CUSTODY_RECEIPT_SCHEMA = 'bioprinting-workbench/inert-custody-receipt/1';
export const SUPPORTED_CUSTODY_ARTIFACT_SCHEMAS = Object.freeze([
  OXYGEN_HANDOFF_SCHEMA,
  EXCHANGE_SCHEMA,
]);
export const INERT_CUSTODY_FLAGS = Object.freeze({
  carrierClass: 'inert_simulation_record',
  biologicalMaterialPresent: false,
  robotActuationAuthorized: false,
  clinicalOrSurgicalRelease: false,
  humanReviewRequired: true,
});
export const CUSTODY_VERIFICATION_METHOD = 'sha256';

const BUILD_OPTION_KEYS = [
  'producer',
  'handoffId',
  'carrierClass',
  'biologicalMaterialPresent',
  'robotActuationAuthorized',
  'clinicalOrSurgicalRelease',
  'humanReviewRequired',
  'verificationMethod',
];
const RECEIPT_KEYS = [
  'schema',
  'canonicalization',
  'artifactSchema',
  'artifactSha256',
  'artifactBytes',
  'carrierClass',
  'biologicalMaterialPresent',
  'robotActuationAuthorized',
  'clinicalOrSurgicalRelease',
  'humanReviewRequired',
  'custodyCheckpoints',
];
const CHECKPOINT_KEYS = ['producer', 'handoffId', 'verificationMethod'];
const HANDOFF_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,95}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const MAX_PRODUCER_LEN = 128;

function assertInertFlags(record, path, allowUndefined = false) {
  const checks = [
    ['carrierClass', INERT_CUSTODY_FLAGS.carrierClass],
    ['biologicalMaterialPresent', INERT_CUSTODY_FLAGS.biologicalMaterialPresent],
    ['robotActuationAuthorized', INERT_CUSTODY_FLAGS.robotActuationAuthorized],
    ['clinicalOrSurgicalRelease', INERT_CUSTODY_FLAGS.clinicalOrSurgicalRelease],
    ['humanReviewRequired', INERT_CUSTODY_FLAGS.humanReviewRequired],
  ];
  for (const [key, expected] of checks) {
    if (allowUndefined && record[key] === undefined) continue;
    if (record[key] !== expected) {
      throw new RangeError(`${path}.${key} must be ${JSON.stringify(expected)} (non-inert custody is rejected)`);
    }
  }
}

function validateHandoffId(value, path) {
  if (typeof value !== 'string' || !HANDOFF_ID_RE.test(value)) {
    throw new TypeError(`${path} must match ${HANDOFF_ID_RE.source}`);
  }
  return value;
}

function validateSupportedArtifact(raw) {
  assertPlainRecord(raw, 'artifact');
  const schema = raw.schema;
  if (schema === OXYGEN_HANDOFF_SCHEMA) {
    const validated = validateCrossGeometryHandoff(raw, 'artifact');
    return {
      artifactSchema: OXYGEN_HANDOFF_SCHEMA,
      canonicalObject: validated,
      defaultProducer: validated.source_repo,
      defaultHandoffPrefix: `oxygen-${validated.geometry}`,
    };
  }
  if (schema === EXCHANGE_SCHEMA) {
    const validated = validateResearchBundle(raw);
    return {
      artifactSchema: EXCHANGE_SCHEMA,
      canonicalObject: validated,
      defaultProducer: validated.producer.application,
      defaultHandoffPrefix: `exchange-${validated.bundleId}`,
    };
  }
  throw new RangeError(
    `Unsupported artifact schema: expected one of ${SUPPORTED_CUSTODY_ARTIFACT_SCHEMAS.join(', ')}`,
  );
}

/** Validate a `bioprinting-workbench/inert-custody-receipt/1` manifest.
 * Fails closed on unknown keys, malformed SHA-256, non-inert flags, or invalid checkpoints. */
export function validateCustodyReceipt(raw, path = 'custodyReceipt') {
  assertAllowedKeys(raw, RECEIPT_KEYS, path);
  const snapshot = structuredClone(raw);
  canonicalJsonBytes(snapshot);
  if (snapshot.schema !== CUSTODY_RECEIPT_SCHEMA) {
    throw new RangeError(`${path}.schema must be ${CUSTODY_RECEIPT_SCHEMA}`);
  }
  if (snapshot.canonicalization !== CANONICALIZATION) {
    throw new RangeError(`${path}.canonicalization must be ${CANONICALIZATION}`);
  }
  if (!SUPPORTED_CUSTODY_ARTIFACT_SCHEMAS.includes(snapshot.artifactSchema)) {
    throw new RangeError(`${path}.artifactSchema is unsupported`);
  }
  if (typeof snapshot.artifactSha256 !== 'string' || !SHA256_RE.test(snapshot.artifactSha256)) {
    throw new TypeError(`${path}.artifactSha256 must be 64-char lowercase hex`);
  }
  if (!Number.isInteger(snapshot.artifactBytes) || snapshot.artifactBytes <= 0) {
    throw new RangeError(`${path}.artifactBytes must be a positive integer`);
  }
  assertInertFlags(snapshot, path, false);
  assertAllowedKeys(snapshot.custodyCheckpoints, CHECKPOINT_KEYS, `${path}.custodyCheckpoints`);
  const producer = text(snapshot.custodyCheckpoints.producer, MAX_PRODUCER_LEN, `${path}.custodyCheckpoints.producer`);
  const handoffId = validateHandoffId(snapshot.custodyCheckpoints.handoffId, `${path}.custodyCheckpoints.handoffId`);
  if (snapshot.custodyCheckpoints.verificationMethod !== CUSTODY_VERIFICATION_METHOD) {
    throw new RangeError(`${path}.custodyCheckpoints.verificationMethod must be ${CUSTODY_VERIFICATION_METHOD}`);
  }
  return {
    schema: CUSTODY_RECEIPT_SCHEMA,
    canonicalization: CANONICALIZATION,
    artifactSchema: snapshot.artifactSchema,
    artifactSha256: snapshot.artifactSha256,
    artifactBytes: snapshot.artifactBytes,
    ...INERT_CUSTODY_FLAGS,
    custodyCheckpoints: {
      producer,
      handoffId,
      verificationMethod: CUSTODY_VERIFICATION_METHOD,
    },
  };
}

/** Build a deterministic inert custody receipt from a validated
 * `synthetic-oxygen-profile/1` or `bioprinting-workbench/research-exchange/1` artifact.
 * Computes SHA-256 over the artifact's canonical `sorted-json-lf/1` bytes and rejects
 * any attempt to override inert safety flags. */
export async function buildCustodyReceipt(artifactRaw, options = {}) {
  assertAllowedKeys(options, BUILD_OPTION_KEYS, 'custodyOptions');
  assertInertFlags(options, 'custodyOptions', true);
  if (options.verificationMethod !== undefined && options.verificationMethod !== CUSTODY_VERIFICATION_METHOD) {
    throw new RangeError(`custodyOptions.verificationMethod must be ${CUSTODY_VERIFICATION_METHOD}`);
  }
  const { artifactSchema, canonicalObject, defaultProducer, defaultHandoffPrefix } = validateSupportedArtifact(artifactRaw);
  const bytes = canonicalJsonBytes(canonicalObject);
  const artifactSha256 = await sha256Bytes(bytes);
  const producer = options.producer === undefined
    ? text(defaultProducer, MAX_PRODUCER_LEN, 'custodyOptions.producer')
    : text(options.producer, MAX_PRODUCER_LEN, 'custodyOptions.producer');
  const handoffId = options.handoffId === undefined
    ? validateHandoffId(`${defaultHandoffPrefix}-${artifactSha256.slice(0, 12)}`, 'custodyOptions.handoffId')
    : validateHandoffId(options.handoffId, 'custodyOptions.handoffId');

  return validateCustodyReceipt({
    schema: CUSTODY_RECEIPT_SCHEMA,
    canonicalization: CANONICALIZATION,
    artifactSchema,
    artifactSha256,
    artifactBytes: bytes.length,
    ...INERT_CUSTODY_FLAGS,
    custodyCheckpoints: {
      producer,
      handoffId,
      verificationMethod: CUSTODY_VERIFICATION_METHOD,
    },
  });
}

/** Verify that a custody receipt matches the canonical SHA-256, byte count, and schema
 * of an artifact while preserving all inert custody invariants. */
export async function verifyCustodyReceipt(receiptRaw, artifactRaw) {
  const receipt = validateCustodyReceipt(receiptRaw);
  const { artifactSchema, canonicalObject } = validateSupportedArtifact(artifactRaw);
  const bytes = canonicalJsonBytes(canonicalObject);
  const computedSha256 = await sha256Bytes(bytes);
  const schemaMatches = receipt.artifactSchema === artifactSchema;
  const sha256Matches = receipt.artifactSha256 === computedSha256;
  const bytesMatch = receipt.artifactBytes === bytes.length;
  return {
    verified: schemaMatches && sha256Matches && bytesMatch,
    schemaMatches,
    sha256Matches,
    bytesMatch,
    computedSha256,
    computedBytes: bytes.length,
  };
}

/** Canonical sorted-key JSON text with exactly one trailing LF. */
export function serializeCustodyReceipt(receipt) {
  return new TextDecoder().decode(canonicalJsonBytes(validateCustodyReceipt(receipt)));
}
