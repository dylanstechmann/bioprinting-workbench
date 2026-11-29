import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handoffFromDemand, serializeOxygenHandoff, OXYGEN_HANDOFF_SCHEMA } from '../src/oxygen-handoff.js';
import { EXCHANGE_SCHEMA, validateResearchBundle } from '../src/research-exchange.js';
import { canonicalJsonBytes } from '../src/model-provenance.js';
import {
  CUSTODY_RECEIPT_SCHEMA,
  INERT_CUSTODY_FLAGS,
  CUSTODY_VERIFICATION_METHOD,
  buildCustodyReceipt,
  validateCustodyReceipt,
  verifyCustodyReceipt,
  serializeCustodyReceipt,
} from '../src/custody-receipt.js';

const EXAMPLE_INPUT_PATH = fileURLToPath(new URL('./fixtures/oxygen-handoff/example-input.json', import.meta.url));
const EXPORT_SLAB_SCRIPT = fileURLToPath(new URL('../scripts/export-slab-handoff.mjs', import.meta.url));
const EXPORT_RECEIPT_SCRIPT = fileURLToPath(new URL('../scripts/export-custody-receipt.mjs', import.meta.url));
const EXCHANGE_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/research-exchange/roundtrip.json', import.meta.url));
const SIBLING_SPHERE_PATH = fileURLToPath(new URL('../../organoid-oxygen-lab/examples/oxygen-handoff/handoff.json', import.meta.url));

const PINNED_INPUT_SHA256 = '91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea';
const PINNED_SLAB_SHA256 = 'ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d';
const PINNED_SLAB_BYTES = 1899;

const FIXTURE_INPUT = JSON.parse(readFileSync(EXAMPLE_INPUT_PATH, 'utf8'));
const EXCHANGE_FIXTURE = JSON.parse(readFileSync(EXCHANGE_FIXTURE_PATH, 'utf8'));

test('generates deterministic inert custody receipt for slab oxygen handoff with pinned SHA-256', async () => {
  const slab = handoffFromDemand(FIXTURE_INPUT);
  const receiptA = await buildCustodyReceipt(slab);
  const receiptB = await buildCustodyReceipt(structuredClone(slab));

  assert.deepEqual(receiptA, receiptB);
  assert.equal(receiptA.schema, CUSTODY_RECEIPT_SCHEMA);
  assert.equal(receiptA.artifactSchema, OXYGEN_HANDOFF_SCHEMA);
  assert.equal(receiptA.artifactSha256, PINNED_SLAB_SHA256);
  assert.equal(receiptA.artifactBytes, PINNED_SLAB_BYTES);
  assert.equal(receiptA.carrierClass, INERT_CUSTODY_FLAGS.carrierClass);
  assert.equal(receiptA.biologicalMaterialPresent, false);
  assert.equal(receiptA.robotActuationAuthorized, false);
  assert.equal(receiptA.clinicalOrSurgicalRelease, false);
  assert.equal(receiptA.humanReviewRequired, true);
  assert.deepEqual(receiptA.custodyCheckpoints, {
    producer: 'bioprinting-workbench',
    handoffId: `oxygen-slab-${PINNED_SLAB_SHA256.slice(0, 12)}`,
    verificationMethod: CUSTODY_VERIFICATION_METHOD,
  });

  const verification = await verifyCustodyReceipt(receiptA, slab);
  assert.equal(verification.verified, true);
  assert.equal(verification.schemaMatches, true);
  assert.equal(verification.sha256Matches, true);
  assert.equal(verification.bytesMatch, true);

  // Tampered artifact fails SHA-256 verification.
  const tamperedSlab = handoffFromDemand({ ...FIXTURE_INPUT, demand: 1.0 });
  const badVerification = await verifyCustodyReceipt(receiptA, tamperedSlab);
  assert.equal(badVerification.verified, false);
  assert.equal(badVerification.sha256Matches, false);

  // Serialization is canonical sorted-key LF JSON.
  const text = serializeCustodyReceipt(receiptA);
  assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
  assert.ok(!text.includes('\r'));
  assert.deepEqual(JSON.parse(text), receiptA);
});

test('generates inert custody receipt for sphere handoff and research-exchange bundle', async () => {
  const exchangeReceipt = await buildCustodyReceipt(EXCHANGE_FIXTURE, {
    producer: 'bioprinting-workbench-desk-handoff',
    handoffId: 'exchange-roundtrip-001',
  });
  const expectedExchangeBytes = canonicalJsonBytes(validateResearchBundle(EXCHANGE_FIXTURE));
  const expectedExchangeSha = createHash('sha256').update(expectedExchangeBytes).digest('hex');

  assert.equal(exchangeReceipt.schema, CUSTODY_RECEIPT_SCHEMA);
  assert.equal(exchangeReceipt.artifactSchema, EXCHANGE_SCHEMA);
  assert.equal(exchangeReceipt.artifactSha256, expectedExchangeSha);
  assert.equal(exchangeReceipt.artifactBytes, expectedExchangeBytes.length);
  assert.equal(exchangeReceipt.carrierClass, 'inert_simulation_record');
  assert.equal(exchangeReceipt.biologicalMaterialPresent, false);
  assert.equal(exchangeReceipt.robotActuationAuthorized, false);
  assert.equal(exchangeReceipt.clinicalOrSurgicalRelease, false);
  assert.equal(exchangeReceipt.humanReviewRequired, true);
  assert.equal(exchangeReceipt.custodyCheckpoints.producer, 'bioprinting-workbench-desk-handoff');
  assert.equal(exchangeReceipt.custodyCheckpoints.handoffId, 'exchange-roundtrip-001');
  assert.equal(exchangeReceipt.custodyCheckpoints.verificationMethod, 'sha256');

  const exchangeCheck = await verifyCustodyReceipt(exchangeReceipt, EXCHANGE_FIXTURE);
  assert.equal(exchangeCheck.verified, true);

  if (existsSync(SIBLING_SPHERE_PATH)) {
    const sphere = JSON.parse(readFileSync(SIBLING_SPHERE_PATH, 'utf8'));
    const sphereReceipt = await buildCustodyReceipt(sphere);
    assert.equal(sphereReceipt.artifactSchema, OXYGEN_HANDOFF_SCHEMA);
    assert.equal(sphereReceipt.custodyCheckpoints.producer, 'organoid-oxygen-lab');
    assert.match(sphereReceipt.custodyCheckpoints.handoffId, /^oxygen-sphere-[0-9a-f]{12}$/);
    const sphereCheck = await verifyCustodyReceipt(sphereReceipt, sphere);
    assert.equal(sphereCheck.verified, true);
  }
});

test('fails closed on non-inert flags, unsupported schemas, malformed hashes, and extra keys', async () => {
  const slab = handoffFromDemand(FIXTURE_INPUT);
  const validReceipt = await buildCustodyReceipt(slab);

  // Rejects non-inert option overrides at build time.
  const badOptions = [
    { carrierClass: 'live_tissue_carrier' },
    { biologicalMaterialPresent: true },
    { robotActuationAuthorized: true },
    { clinicalOrSurgicalRelease: true },
    { humanReviewRequired: false },
    { verificationMethod: 'md5' },
    { handoffId: 'bad id with spaces' },
    { producer: '   ' },
    { unsupportedKey: true },
  ];
  for (const opts of badOptions) {
    await assert.rejects(() => buildCustodyReceipt(slab, opts));
  }

  // Rejects unsupported artifact schema.
  await assert.rejects(() => buildCustodyReceipt({ schema: 'unknown/1' }), /Unsupported artifact schema/);

  // Rejects non-inert mutations at validation/serialization time.
  const receiptMutations = [
    r => { r.schema = 'bioprinting-workbench/inert-custody-receipt/2'; },
    r => { r.artifactSchema = 'unknown/1'; },
    r => { r.artifactSha256 = 'NOTHEX'; },
    r => { r.artifactBytes = 0; },
    r => { r.carrierClass = 'physical_bioreactor'; },
    r => { r.biologicalMaterialPresent = true; },
    r => { r.robotActuationAuthorized = true; },
    r => { r.clinicalOrSurgicalRelease = true; },
    r => { r.humanReviewRequired = false; },
    r => { r.custodyCheckpoints.verificationMethod = 'none'; },
    r => { r.custodyCheckpoints.producer = ''; },
    r => { r.custodyCheckpoints.handoffId = '../escape'; },
    r => { r.custodyCheckpoints.extra = 1; },
    r => { r.extra = 'forged'; },
  ];
  for (const mutate of receiptMutations) {
    const forged = structuredClone(validReceipt);
    mutate(forged);
    assert.throws(() => validateCustodyReceipt(forged));
    assert.throws(() => serializeCustodyReceipt(forged));
  }
});

test('export-custody-receipt CLI emits deterministic receipt and preserves pinned slab fixtures', () => {
  const inputSha = createHash('sha256').update(readFileSync(EXAMPLE_INPUT_PATH)).digest('hex');
  assert.equal(inputSha, PINNED_INPUT_SHA256);

  const slabRun = spawnSync(process.execPath, [EXPORT_SLAB_SCRIPT, EXAMPLE_INPUT_PATH], { encoding: 'utf8' });
  assert.equal(slabRun.status, 0, slabRun.stderr);
  assert.equal(createHash('sha256').update(slabRun.stdout, 'utf8').digest('hex'), PINNED_SLAB_SHA256);

  const dir = mkdtempSync(join(tmpdir(), 'bio-custody-'));
  try {
    const slabPath = join(dir, 'slab.json');
    writeFileSync(slabPath, serializeOxygenHandoff(handoffFromDemand(FIXTURE_INPUT)), 'utf8');

    const run = spawnSync(
      process.execPath,
      [EXPORT_RECEIPT_SCRIPT, slabPath, '--producer', 'bioprinting-workbench', '--handoff-id', 'custody-slab-001'],
      { encoding: 'utf8' },
    );
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.endsWith('\n') && !run.stdout.endsWith('\n\n'));
    const parsed = JSON.parse(run.stdout);
    assert.equal(parsed.schema, CUSTODY_RECEIPT_SCHEMA);
    assert.equal(parsed.artifactSha256, PINNED_SLAB_SHA256);
    assert.equal(parsed.artifactBytes, PINNED_SLAB_BYTES);
    assert.equal(parsed.biologicalMaterialPresent, false);
    assert.equal(parsed.robotActuationAuthorized, false);
    assert.equal(parsed.clinicalOrSurgicalRelease, false);
    assert.equal(parsed.humanReviewRequired, true);
    assert.equal(parsed.custodyCheckpoints.handoffId, 'custody-slab-001');

    const exchangeRun = spawnSync(process.execPath, [EXPORT_RECEIPT_SCRIPT, EXCHANGE_FIXTURE_PATH], { encoding: 'utf8' });
    assert.equal(exchangeRun.status, 0, exchangeRun.stderr);
    const parsedExchange = JSON.parse(exchangeRun.stdout);
    assert.equal(parsedExchange.artifactSchema, EXCHANGE_SCHEMA);

    const badUsage = spawnSync(process.execPath, [EXPORT_RECEIPT_SCRIPT], { encoding: 'utf8' });
    assert.equal(badUsage.status, 1);
    assert.equal(badUsage.stdout, '');
    assert.match(badUsage.stderr, /Usage/);

    const linkPath = join(dir, 'link.json');
    symlinkSync(slabPath, linkPath);
    const symlinkRun = spawnSync(process.execPath, [EXPORT_RECEIPT_SCRIPT, linkPath], { encoding: 'utf8' });
    assert.equal(symlinkRun.status, 1);
    assert.equal(symlinkRun.stdout, '');
    assert.match(symlinkRun.stderr, /non-symlink/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
