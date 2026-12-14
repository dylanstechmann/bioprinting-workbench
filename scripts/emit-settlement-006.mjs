import {
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';
import {
  SETTLEMENT_006_CONTRIBUTION_PATH,
  SETTLEMENT_006_GENERATED_BY,
  SETTLEMENT_006_WORKSHEET_PATH,
  buildSettlement006Contribution,
  buildSettlement006OwnerS3Worksheet,
  getRequiredWorksheetReceiptPaths,
  serializeSettlement006Contribution,
  serializeSettlement006OwnerS3Worksheet,
  validateSettlement006Scenario,
} from '../src/settlement-006.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCENARIO_PATH = resolve(REPO_ROOT, 'examples/settlement-006/scenario.json');
const USAGE =
  'Usage: node scripts/emit-settlement-006.mjs [--out PATH] [--worksheet-out PATH] [--scenario PATH] [--check]';

async function readBoundedBytes(filePath, maxBytes, label) {
  const chunks = [];
  let size = 0;
  for await (const chunk of createReadStream(filePath)) {
    size += chunk.length;
    if (size > maxBytes) throw new Error(`${label} exceeds ${maxBytes} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function assertSafeOutputPath(targetPath) {
  const resolved = resolve(targetPath);
  if (existsSync(resolved) && lstatSync(resolved).isSymbolicLink()) {
    throw new Error(`Refusing to write through symlink: ${targetPath}`);
  }
  let current = dirname(resolved);
  while (true) {
    if (existsSync(current) && lstatSync(current).isSymbolicLink()) {
      throw new Error(`Refusing to write under symlink parent: ${current}`);
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

function assertRepoRelPathExists(field, ref, repoRoot) {
  const rootReal = realpathSync(repoRoot);
  const candidate = resolve(rootReal, ref);
  if (!existsSync(candidate)) {
    throw new Error(`${field} does not exist under repository root: ${ref}`);
  }
  const resolvedReal = realpathSync(candidate);
  const rel = relative(rootReal, resolvedReal).split(sep).join('/');
  if (rel === '' || rel.startsWith('..') || rel.startsWith('/')) {
    throw new Error(`${field} escapes repository root via symlink: ${ref}`);
  }
  return candidate;
}

function assertSourceRefsExist(contribution, repoRoot) {
  const refs = [
    ...contribution.tasks.map((t, i) => [`tasks[${i}].source_ref`, t.source_ref]),
    ...contribution.capabilities.map((c, i) => [`capabilities[${i}].source_ref`, c.source_ref]),
    ...contribution.longevity_links.map((l, i) => [`longevity_links[${i}].source_ref`, l.source_ref]),
  ];
  for (const [field, ref] of refs) {
    assertRepoRelPathExists(field, ref, repoRoot);
  }
}

function collectReceiptPinsByPath(repoRoot) {
  const pins = {};
  for (const relPath of getRequiredWorksheetReceiptPaths()) {
    const absPath = assertRepoRelPathExists(`receipt_pin(${relPath})`, relPath, repoRoot);
    const raw = readFileSync(absPath);
    pins[relPath] = {
      path: relPath,
      bytes: raw.length,
      sha256: sha256Hex(raw),
    };
  }
  return pins;
}

function assertWorksheetRefsExist(worksheet, repoRoot) {
  for (let i = 0; i < worksheet.links.length; i++) {
    const link = worksheet.links[i];
    for (let j = 0; j < link.source_refs.length; j++) {
      assertRepoRelPathExists(`worksheet.links[${i}].source_refs[${j}]`, link.source_refs[j], repoRoot);
    }
    for (let j = 0; j < link.receipt_pins.length; j++) {
      const pin = link.receipt_pins[j];
      const absPath = assertRepoRelPathExists(
        `worksheet.links[${i}].receipt_pins[${j}].path`,
        pin.path,
        repoRoot,
      );
      const raw = readFileSync(absPath);
      if (raw.length !== pin.bytes || sha256Hex(raw) !== pin.sha256) {
        throw new Error(`worksheet receipt pin mismatch for ${pin.path}`);
      }
    }
  }
}

function parseArgs(argv) {
  const options = {
    out: null,
    worksheetOut: null,
    scenario: DEFAULT_SCENARIO_PATH,
    check: false,
  };
  const seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--check') {
      if (seen.has(flag)) throw new Error(`Duplicate option ${flag}\n${USAGE}`);
      seen.add(flag);
      options.check = true;
      continue;
    }
    if (!['--out', '--worksheet-out', '--scenario'].includes(flag)) {
      throw new Error(USAGE);
    }
    if (seen.has(flag)) throw new Error(`Duplicate option ${flag}\n${USAGE}`);
    seen.add(flag);
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw new Error(USAGE);
    if (flag === '--out') options.out = value;
    else if (flag === '--worksheet-out') options.worksheetOut = value;
    else if (flag === '--scenario') options.scenario = resolve(value);
  }
  return options;
}

try {
  const options = parseArgs(process.argv.slice(2));
  const scenarioBytes = await readBoundedBytes(options.scenario, SCENARIO_BYTES, 'Scenario JSON');
  const scenarioSha256 = sha256Hex(scenarioBytes);
  const scenarioText = new TextDecoder('utf-8', { fatal: true }).decode(scenarioBytes);
  const scenario = validateSettlement006Scenario(parseBoundedJson(scenarioText, SCENARIO_BYTES));

  const contribution = buildSettlement006Contribution({
    scenario,
    scenarioSha256,
    generatedBy: SETTLEMENT_006_GENERATED_BY,
  });
  assertSourceRefsExist(contribution, REPO_ROOT);

  const contributionText = serializeSettlement006Contribution(contribution, scenario, scenarioSha256);
  const contributionBytes = Buffer.from(contributionText, 'utf8');
  const contributionSha256 = sha256Hex(contributionBytes);

  const receiptPinsByPath = collectReceiptPinsByPath(REPO_ROOT);
  const worksheet = buildSettlement006OwnerS3Worksheet({
    contribution,
    scenario,
    scenarioSha256,
    receiptPinsByPath,
    sourceContributionMeta: {
      path: SETTLEMENT_006_CONTRIBUTION_PATH,
      sha256: contributionSha256,
      bytes: contributionBytes.length,
    },
    generatedBy: SETTLEMENT_006_GENERATED_BY,
  });
  assertWorksheetRefsExist(worksheet, REPO_ROOT);
  const worksheetText = serializeSettlement006OwnerS3Worksheet(worksheet, scenario);
  const worksheetBytes = Buffer.from(worksheetText, 'utf8');
  const worksheetSha256 = sha256Hex(worksheetBytes);

  if (options.check) {
    const contribTarget = resolve(REPO_ROOT, options.out ?? SETTLEMENT_006_CONTRIBUTION_PATH);
    const worksheetTarget = resolve(REPO_ROOT, options.worksheetOut ?? SETTLEMENT_006_WORKSHEET_PATH);
    const committedContrib = readFileSync(contribTarget);
    if (!committedContrib.equals(contributionBytes)) {
      throw new Error(
        `DRIFT: ${contribTarget} differs from re-emitted bytes (committed=${sha256Hex(committedContrib)}, rebuilt=${contributionSha256})`,
      );
    }
    const committedWorksheet = readFileSync(worksheetTarget);
    if (!committedWorksheet.equals(worksheetBytes)) {
      throw new Error(
        `DRIFT: ${worksheetTarget} differs from re-emitted bytes (committed=${sha256Hex(committedWorksheet)}, rebuilt=${worksheetSha256})`,
      );
    }
    console.log(
      `OK: contribution=${contributionSha256} (${contributionBytes.length} bytes), worksheet=${worksheetSha256} (${worksheetBytes.length} bytes)`,
    );
  } else if (options.out || options.worksheetOut) {
    if (options.out) {
      assertSafeOutputPath(options.out);
      const outPath = resolve(options.out);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, contributionBytes);
      console.log(
        `Wrote ${options.out} (${contributionBytes.length} bytes, sha256=${contributionSha256})`,
      );
    }
    if (options.worksheetOut) {
      assertSafeOutputPath(options.worksheetOut);
      const wsOutPath = resolve(options.worksheetOut);
      mkdirSync(dirname(wsOutPath), { recursive: true });
      writeFileSync(wsOutPath, worksheetBytes);
      console.log(
        `Wrote ${options.worksheetOut} (${worksheetBytes.length} bytes, sha256=${worksheetSha256})`,
      );
    }
  } else {
    process.stdout.write(contributionText);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
