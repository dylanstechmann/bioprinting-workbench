// Ordered, hash-linked custody chain manifest over inert custody receipts.
// Each link commits to one receipt's canonical bytes and to the previous link, so
// reordering or substituting a link breaks the recomputed linkage. Software records
// only: no biological material, no robot actuation, no clinical or surgical release,
// and mandatory human review. A hash is byte-integrity evidence, never biological
// validation, and chain integrity says nothing about the underlying artifact's meaning.
import { assertAllowedKeys, text } from './validation.js';
import {
  CUSTODY_VERIFICATION_METHOD,
  INERT_CUSTODY_FLAGS,
  validateCustodyReceipt,
} from './custody-receipt.js';
import { CANONICALIZATION, canonicalJsonBytes, sha256Bytes } from './model-provenance.js';

export const CUSTODY_CHAIN_SCHEMA = 'bioprinting-workbench/custody-chain/1';
export const CUSTODY_CHAIN_MIN_LINKS = 2;

const CHAIN_KEYS = [
  'schema',
  'canonicalization',
  'carrierClass',
  'biologicalMaterialPresent',
  'robotActuationAuthorized',
  'clinicalOrSurgicalRelease',
  'humanReviewRequired',
  'verificationMethod',
  'linkCount',
  'chainHeadSha256',
  'links',
];
const LINK_KEYS = ['position', 'receiptSha256', 'producer', 'handoffId', 'previous_link_sha256'];
const SHA256_RE = /^[0-9a-f]{64}$/;
// Local mirrors of custody-receipt.js bounds (handoffId pattern, producer length) so
// this module stays additive and the receipt module remains untouched.
const HANDOFF_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,95}$/;
const MAX_PRODUCER_LEN = 128;

function assertChainFlags(record, path) {
  const checks = [
    ['carrierClass', INERT_CUSTODY_FLAGS.carrierClass],
    ['biologicalMaterialPresent', INERT_CUSTODY_FLAGS.biologicalMaterialPresent],
    ['robotActuationAuthorized', INERT_CUSTODY_FLAGS.robotActuationAuthorized],
    ['clinicalOrSurgicalRelease', INERT_CUSTODY_FLAGS.clinicalOrSurgicalRelease],
    ['humanReviewRequired', INERT_CUSTODY_FLAGS.humanReviewRequired],
  ];
  for (const [key, expected] of checks) {
    if (record[key] !== expected) {
      throw new RangeError(`${path}.${key} must be ${JSON.stringify(expected)} (non-inert custody is rejected)`);
    }
  }
}

async function linkSha256(link) {
  return sha256Bytes(canonicalJsonBytes(link));
}

/** Validate a `bioprinting-workbench/custody-chain/1` manifest structurally.
 * Fails closed on unknown keys, non-inert flags, non-sequential positions, duplicate
 * handoffIds, malformed hashes, and a non-null first-link `previous_link_sha256`.
 * Hash-link recomputation lives in verifyCustodyChain (async). */
export function validateCustodyChain(raw, path = 'custodyChain') {
  assertAllowedKeys(raw, CHAIN_KEYS, path);
  const snapshot = structuredClone(raw);
  canonicalJsonBytes(snapshot);
  if (snapshot.schema !== CUSTODY_CHAIN_SCHEMA) {
    throw new RangeError(`${path}.schema must be ${CUSTODY_CHAIN_SCHEMA}`);
  }
  if (snapshot.canonicalization !== CANONICALIZATION) {
    throw new RangeError(`${path}.canonicalization must be ${CANONICALIZATION}`);
  }
  assertChainFlags(snapshot, path);
  if (snapshot.verificationMethod !== CUSTODY_VERIFICATION_METHOD) {
    throw new RangeError(`${path}.verificationMethod must be ${CUSTODY_VERIFICATION_METHOD}`);
  }
  if (!Array.isArray(snapshot.links) || snapshot.links.length < CUSTODY_CHAIN_MIN_LINKS) {
    throw new RangeError(`${path}.links must hold at least ${CUSTODY_CHAIN_MIN_LINKS} links`);
  }
  if (snapshot.linkCount !== snapshot.links.length) {
    throw new RangeError(`${path}.linkCount must equal the number of links`);
  }
  if (typeof snapshot.chainHeadSha256 !== 'string' || !SHA256_RE.test(snapshot.chainHeadSha256)) {
    throw new TypeError(`${path}.chainHeadSha256 must be 64-char lowercase hex`);
  }
  const seen = new Set();
  const links = snapshot.links.map((link, index) => {
    const linkPath = `${path}.links[${index}]`;
    assertAllowedKeys(link, LINK_KEYS, linkPath);
    if (link.position !== index) {
      throw new RangeError(`${linkPath}.position must be ${index}: chain links must be stored in order`);
    }
    if (typeof link.receiptSha256 !== 'string' || !SHA256_RE.test(link.receiptSha256)) {
      throw new TypeError(`${linkPath}.receiptSha256 must be 64-char lowercase hex`);
    }
    const producer = text(link.producer, MAX_PRODUCER_LEN, `${linkPath}.producer`);
    if (typeof link.handoffId !== 'string' || !HANDOFF_ID_RE.test(link.handoffId)) {
      throw new TypeError(`${linkPath}.handoffId must match ${HANDOFF_ID_RE.source}`);
    }
    if (seen.has(link.handoffId)) {
      throw new RangeError(`${linkPath}.handoffId duplicates an earlier link (${link.handoffId})`);
    }
    seen.add(link.handoffId);
    if (index === 0) {
      if (link.previous_link_sha256 !== null) {
        throw new RangeError(`${linkPath}.previous_link_sha256 must be null for the first link`);
      }
    } else if (typeof link.previous_link_sha256 !== 'string' || !SHA256_RE.test(link.previous_link_sha256)) {
      throw new TypeError(`${linkPath}.previous_link_sha256 must be 64-char lowercase hex`);
    }
    return {
      position: index,
      receiptSha256: link.receiptSha256,
      producer,
      handoffId: link.handoffId,
      previous_link_sha256: link.previous_link_sha256,
    };
  });
  return {
    schema: CUSTODY_CHAIN_SCHEMA,
    canonicalization: CANONICALIZATION,
    ...INERT_CUSTODY_FLAGS,
    verificationMethod: CUSTODY_VERIFICATION_METHOD,
    linkCount: links.length,
    chainHeadSha256: snapshot.chainHeadSha256,
    links,
  };
}

/** Build a deterministic chain over at least two validated inert custody receipts, in the
 * given order. Each link stores the position, the receipt's canonical-bytes SHA-256, the
 * receipt producer/handoffId, and the previous link's SHA-256 (null for the first link).
 * Fails closed on invalid receipts and duplicate handoffIds. */
export async function buildCustodyChain(receiptsRaw) {
  if (!Array.isArray(receiptsRaw) || receiptsRaw.length < CUSTODY_CHAIN_MIN_LINKS) {
    throw new RangeError(`A custody chain needs at least ${CUSTODY_CHAIN_MIN_LINKS} receipts in explicit order`);
  }
  const seen = new Set();
  const links = [];
  for (let index = 0; index < receiptsRaw.length; index++) {
    const receipt = validateCustodyReceipt(receiptsRaw[index], `receipts[${index}]`);
    const { producer, handoffId } = receipt.custodyCheckpoints;
    if (seen.has(handoffId)) {
      throw new RangeError(`receipts[${index}] duplicates handoffId ${handoffId}: each link needs a distinct handoff`);
    }
    seen.add(handoffId);
    const receiptSha256 = await sha256Bytes(canonicalJsonBytes(receipt));
    const previous_link_sha256 = links.length ? await linkSha256(links[links.length - 1]) : null;
    links.push({ position: index, receiptSha256, producer, handoffId, previous_link_sha256 });
  }
  const chainHeadSha256 = await linkSha256(links[links.length - 1]);
  return validateCustodyChain({
    schema: CUSTODY_CHAIN_SCHEMA,
    canonicalization: CANONICALIZATION,
    ...INERT_CUSTODY_FLAGS,
    verificationMethod: CUSTODY_VERIFICATION_METHOD,
    linkCount: links.length,
    chainHeadSha256,
    links,
  });
}

/** Recompute link hashes and check the previous-link linkage and chain head. When receipts
 * are supplied, also recompute each receipt's canonical SHA-256 and match producer/handoffId
 * against the stored link. Returns a report; never upgrades a mismatch to verified. */
export async function verifyCustodyChain(chainRaw, receiptsRaw = null) {
  const chain = validateCustodyChain(chainRaw);
  const links = [];
  let previousLinkSha256 = null;
  let linksIntact = true;
  for (const link of chain.links) {
    const computedLinkSha256 = await linkSha256(link);
    const previousLinkMatches = link.previous_link_sha256 === previousLinkSha256;
    if (!previousLinkMatches) linksIntact = false;
    links.push({
      position: link.position,
      linkSha256: computedLinkSha256,
      previousLinkMatches,
      receiptSha256: link.receiptSha256,
      producer: link.producer,
      handoffId: link.handoffId,
    });
    previousLinkSha256 = computedLinkSha256;
  }
  const headMatches = chain.chainHeadSha256 === previousLinkSha256;
  if (!headMatches) linksIntact = false;
  let receiptsIntact = null;
  const receipts = [];
  if (receiptsRaw !== null) {
    if (!Array.isArray(receiptsRaw) || receiptsRaw.length !== chain.links.length) {
      throw new RangeError(`receipts must be an array of ${chain.links.length} receipts in chain order`);
    }
    receiptsIntact = true;
    for (let index = 0; index < chain.links.length; index++) {
      const receipt = validateCustodyReceipt(receiptsRaw[index], `receipts[${index}]`);
      const computedReceiptSha256 = await sha256Bytes(canonicalJsonBytes(receipt));
      const link = chain.links[index];
      const matches = computedReceiptSha256 === link.receiptSha256
        && receipt.custodyCheckpoints.producer === link.producer
        && receipt.custodyCheckpoints.handoffId === link.handoffId;
      if (!matches) receiptsIntact = false;
      receipts.push({
        position: index,
        matches,
        computedReceiptSha256,
        producer: receipt.custodyCheckpoints.producer,
        handoffId: receipt.custodyCheckpoints.handoffId,
      });
    }
  }
  return {
    verified: linksIntact && receiptsIntact !== false,
    linksIntact,
    headMatches,
    receiptsIntact,
    links,
    receipts,
  };
}

/** Canonical sorted-key JSON text with exactly one trailing LF. */
export function serializeCustodyChain(chain) {
  return new TextDecoder().decode(canonicalJsonBytes(validateCustodyChain(chain)));
}
