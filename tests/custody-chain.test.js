import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, symlinkSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handoffFromDemand } from '../src/oxygen-handoff.js';
import { buildCustodyReceipt, serializeCustodyReceipt } from '../src/custody-receipt.js';
import { canonicalJsonBytes } from '../src/model-provenance.js';
import {
  CUSTODY_CHAIN_SCHEMA,
  CUSTODY_CHAIN_MIN_LINKS,
  buildCustodyChain,
  validateCustodyChain,
  verifyCustodyChain,
  serializeCustodyChain,
} from '../src/custody-chain.js';

const EXAMPLE_INPUT_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
const EXCHANGE_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/research-exchange/roundtrip.json', import.meta.url));
const EXPORT_CHAIN_SCRIPT = fileURLToPath(new URL('../scripts/export-custody-chain.mjs', import.meta.url));

const PINNED_INPUT_SHA256 = '91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea';
const PINNED_SLAB_SHA256 = 'ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d';
const PINNED_SLAB_BYTES = 1899;

const FIXTURE_INPUT = JSON.parse(readFileSync(EXAMPLE_INPUT_PATH, 'utf8'));
const EXCHANGE_FIXTURE = JSON.parse(readFileSync(EXCHANGE_FIXTURE_PATH, 'utf8'));

function sha256Text(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function canonicalText(value) {
  return new TextDecoder().decode(canonicalJsonBytes(value));
}

async function fixtureReceipts() {
  const slabReceipt = await buildCustodyReceipt(handoffFromDemand(FIXTURE_INPUT), { handoffId: 'custody-chain-slab-001' });
  const exchangeReceipt = await buildCustodyReceipt(EXCHANGE_FIXTURE, {
    producer: 'bioprinting-workbench-desk-handoff',
    handoffId: 'exchange-roundtrip-001',
  });
  return { slabReceipt, exchangeReceipt };
}

test('builds a deterministic hash-linked chain over receipts with pinned slab values', async () => {
  const { slabReceipt, exchangeReceipt } = await fixtureReceipts();
  const chainA = await buildCustodyChain([slabReceipt, exchangeReceipt]);
  const chainB = await buildCustodyChain([structuredClone(slabReceipt), structuredClone(exchangeReceipt)]);
  assert.deepEqual(chainA, chainB);

  assert.equal(chainA.schema, CUSTODY_CHAIN_SCHEMA);
  assert.equal(chainA.canonicalization, 'sorted-json-lf/1');
  assert.equal(chainA.carrierClass, 'inert_simulation_record');
  assert.equal(chainA.biologicalMaterialPresent, false);
  assert.equal(chainA.robotActuationAuthorized, false);
  assert.equal(chainA.clinicalOrSurgicalRelease, false);
  assert.equal(chainA.humanReviewRequired, true);
  assert.equal(chainA.verificationMethod, 'sha256');
  assert.equal(chainA.linkCount, 2);
  assert.equal(chainA.linkCount, chainA.links.length);
  assert.ok(CUSTODY_CHAIN_MIN_LINKS >= 2);

  // Pinned slab receipt values stay untouched.
  assert.equal(slabReceipt.artifactSha256, PINNED_SLAB_SHA256);
  assert.equal(slabReceipt.artifactBytes, PINNED_SLAB_BYTES);

  assert.equal(chainA.links[0].position, 0);
  assert.equal(chainA.links[0].receiptSha256, sha256Text(serializeCustodyReceipt(slabReceipt)));
  assert.equal(chainA.links[0].producer, 'bioprinting-workbench');
  assert.equal(chainA.links[0].handoffId, 'custody-chain-slab-001');
  assert.equal(chainA.links[0].previous_link_sha256, null);
  assert.equal(chainA.links[1].position, 1);
  assert.equal(chainA.links[1].receiptSha256, sha256Text(serializeCustodyReceipt(exchangeReceipt)));
  assert.equal(chainA.links[1].producer, 'bioprinting-workbench-desk-handoff');
  assert.equal(chainA.links[1].handoffId, 'exchange-roundtrip-001');
  assert.equal(chainA.links[1].previous_link_sha256, sha256Text(canonicalText(chainA.links[0])));
  assert.equal(chainA.chainHeadSha256, sha256Text(canonicalText(chainA.links[1])));

  const verification = await verifyCustodyChain(chainA, [slabReceipt, exchangeReceipt]);
  assert.equal(verification.verified, true);
  assert.equal(verification.linksIntact, true);
  assert.equal(verification.headMatches, true);
  assert.equal(verification.receiptsIntact, true);
  assert.equal(verification.links.length, 2);
  assert.ok(verification.links.every(link => link.previousLinkMatches));
  assert.ok(verification.receipts.every(receipt => receipt.matches));

  const text = serializeCustodyChain(chainA);
  assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
  assert.ok(!text.includes('\r'));
  assert.deepEqual(JSON.parse(text), chainA);

  // A three-link chain keeps the middle link committed to by its successor.
  const thirdReceipt = await buildCustodyReceipt(
    handoffFromDemand({ ...FIXTURE_INPUT, demand: 1.0 }),
    { handoffId: 'custody-chain-slab-002' },
  );
  const chain3 = await buildCustodyChain([slabReceipt, exchangeReceipt, thirdReceipt]);
  assert.equal(chain3.linkCount, 3);
  assert.equal(chain3.links[2].previous_link_sha256, sha256Text(canonicalText(chain3.links[1])));
  assert.equal(chain3.chainHeadSha256, sha256Text(canonicalText(chain3.links[2])));
  const report3 = await verifyCustodyChain(chain3, [slabReceipt, exchangeReceipt, thirdReceipt]);
  assert.equal(report3.verified, true);
});

test('fails closed when building: undersized chains, duplicate handoffs, invalid receipts', async () => {
  const { slabReceipt, exchangeReceipt } = await fixtureReceipts();

  await assert.rejects(() => buildCustodyChain([slabReceipt]), /at least 2 receipts/);
  await assert.rejects(() => buildCustodyChain([]), /at least 2 receipts/);
  await assert.rejects(() => buildCustodyChain('not-an-array'), /at least 2 receipts/);

  const duplicate = await buildCustodyReceipt(handoffFromDemand(FIXTURE_INPUT), { handoffId: 'custody-chain-slab-001' });
  await assert.rejects(() => buildCustodyChain([slabReceipt, duplicate]), /duplicates handoffId/);

  const extraKey = structuredClone(slabReceipt);
  extraKey.extra = 'forged';
  await assert.rejects(() => buildCustodyChain([extraKey, exchangeReceipt]));

  const nonInert = structuredClone(slabReceipt);
  nonInert.robotActuationAuthorized = true;
  await assert.rejects(() => buildCustodyChain([nonInert, exchangeReceipt]));

  const malformedHash = structuredClone(slabReceipt);
  malformedHash.artifactSha256 = 'NOTHEX';
  await assert.rejects(() => buildCustodyChain([malformedHash, exchangeReceipt]));
});

test('fails closed on tampered chains, broken links, and mismatched receipts', async () => {
  const { slabReceipt, exchangeReceipt } = await fixtureReceipts();
  const chain = await buildCustodyChain([slabReceipt, exchangeReceipt]);

  const reordered = structuredClone(chain);
  reordered.links.reverse();
  assert.throws(() => validateCustodyChain(reordered), /position/);

  const extraKey = structuredClone(chain);
  extraKey.extra = 'forged';
  assert.throws(() => validateCustodyChain(extraKey));

  const nonInert = structuredClone(chain);
  nonInert.humanReviewRequired = false;
  assert.throws(() => validateCustodyChain(nonInert), /non-inert/);

  const duplicateId = structuredClone(chain);
  duplicateId.links[1].handoffId = duplicateId.links[0].handoffId;
  assert.throws(() => validateCustodyChain(duplicateId), /duplicates/);

  const badFirstLink = structuredClone(chain);
  badFirstLink.links[0].previous_link_sha256 = 'a'.repeat(64);
  assert.throws(() => validateCustodyChain(badFirstLink), /null for the first link/);

  const badCount = structuredClone(chain);
  badCount.linkCount = 3;
  assert.throws(() => validateCustodyChain(badCount), /linkCount/);

  const badHeadFormat = structuredClone(chain);
  badHeadFormat.chainHeadSha256 = 'z'.repeat(64);
  assert.throws(() => validateCustodyChain(badHeadFormat), /chainHeadSha256/);

  const missingLinkKey = structuredClone(chain);
  delete missingLinkKey.links[1].previous_link_sha256;
  assert.throws(() => validateCustodyChain(missingLinkKey));

  // A mutated receiptSha256 breaks the successor's recomputed previous-link hash.
  const tamperedLink = structuredClone(chain);
  tamperedLink.links[0].receiptSha256 = 'b'.repeat(64);
  const linkReport = await verifyCustodyChain(tamperedLink);
  assert.equal(linkReport.verified, false);
  assert.equal(linkReport.linksIntact, false);
  assert.equal(linkReport.links[0].previousLinkMatches, true);
  assert.equal(linkReport.links[1].previousLinkMatches, false);

  const tamperedHead = structuredClone(chain);
  tamperedHead.chainHeadSha256 = 'c'.repeat(64);
  const headReport = await verifyCustodyChain(tamperedHead);
  assert.equal(headReport.verified, false);
  assert.equal(headReport.headMatches, false);

  // Receipts that no longer match their links are reported, never silently trusted.
  const swapped = await verifyCustodyChain(chain, [exchangeReceipt, slabReceipt]);
  assert.equal(swapped.verified, false);
  assert.equal(swapped.linksIntact, true);
  assert.equal(swapped.receiptsIntact, false);

  const tamperedReceipt = structuredClone(slabReceipt);
  tamperedReceipt.artifactBytes = PINNED_SLAB_BYTES + 1;
  const receiptReport = await verifyCustodyChain(chain, [tamperedReceipt, exchangeReceipt]);
  assert.equal(receiptReport.receiptsIntact, false);
  assert.equal(receiptReport.verified, false);

  await assert.rejects(() => verifyCustodyChain(chain, [slabReceipt]), /receipts must be an array of 2/);
});

test('export-custody-chain CLI emits a canonical chain and mirrors bounded-read protections', async () => {
  const inputSha = createHash('sha256').update(readFileSync(EXAMPLE_INPUT_PATH)).digest('hex');
  assert.equal(inputSha, PINNED_INPUT_SHA256);

  const { slabReceipt, exchangeReceipt } = await fixtureReceipts();
  const dir = mkdtempSync(join(tmpdir(), 'bio-chain-'));
  try {
    const slabPath = join(dir, 'receipt-slab.json');
    const exchangePath = join(dir, 'receipt-exchange.json');
    writeFileSync(slabPath, serializeCustodyReceipt(slabReceipt), 'utf8');
    writeFileSync(exchangePath, serializeCustodyReceipt(exchangeReceipt), 'utf8');

    const run = spawnSync(process.execPath, [EXPORT_CHAIN_SCRIPT, slabPath, exchangePath], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.endsWith('\n') && !run.stdout.endsWith('\n\n'));
    const parsed = JSON.parse(run.stdout);
    assert.equal(parsed.schema, CUSTODY_CHAIN_SCHEMA);
    assert.equal(parsed.linkCount, 2);
    assert.equal(parsed.links[0].receiptSha256, sha256Text(serializeCustodyReceipt(slabReceipt)));
    assert.equal(parsed.chainHeadSha256, sha256Text(canonicalText(parsed.links[1])));
    assert.equal(run.stdout, serializeCustodyChain(parsed));

    const oneArg = spawnSync(process.execPath, [EXPORT_CHAIN_SCRIPT, slabPath], { encoding: 'utf8' });
    assert.equal(oneArg.status, 1);
    assert.equal(oneArg.stdout, '');
    assert.match(oneArg.stderr, /Usage/);

    const flagArg = spawnSync(process.execPath, [EXPORT_CHAIN_SCRIPT, '--out', slabPath, exchangePath], { encoding: 'utf8' });
    assert.equal(flagArg.status, 1);
    assert.equal(flagArg.stdout, '');
    assert.match(flagArg.stderr, /Usage/);

    const linkPath = join(dir, 'link.json');
    symlinkSync(slabPath, linkPath);
    const symlinkRun = spawnSync(process.execPath, [EXPORT_CHAIN_SCRIPT, linkPath, exchangePath], { encoding: 'utf8' });
    assert.equal(symlinkRun.status, 1);
    assert.equal(symlinkRun.stdout, '');
    assert.match(symlinkRun.stderr, /non-symlink/);

    const forgedPath = join(dir, 'receipt-forged.json');
    const forged = structuredClone(slabReceipt);
    forged.extra = 'forged';
    writeFileSync(forgedPath, JSON.stringify(forged), 'utf8');
    const forgedRun = spawnSync(process.execPath, [EXPORT_CHAIN_SCRIPT, forgedPath, exchangePath], { encoding: 'utf8' });
    assert.equal(forgedRun.status, 1);
    assert.equal(forgedRun.stdout, '');
    assert.match(forgedRun.stderr, /unsupported/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
