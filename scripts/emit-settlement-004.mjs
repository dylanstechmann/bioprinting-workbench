import {
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';
import {
  SETTLEMENT_004_GENERATED_BY,
  buildSettlement004Contribution,
  serializeSettlement004Contribution,
  validateSettlement004Scenario,
} from '../src/settlement-004.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCENARIO_PATH = resolve(REPO_ROOT, 'examples/settlement-004/scenario.json');
const USAGE = 'Usage: node scripts/emit-settlement-004.mjs [--out PATH] [--scenario PATH]';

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

function assertSourceRefsExist(contribution, repoRoot) {
  const rootReal = realpathSync(repoRoot);
  const refs = [
    ...contribution.tasks.map((t, i) => [`tasks[${i}].source_ref`, t.source_ref]),
    ...contribution.capabilities.map((c, i) => [`capabilities[${i}].source_ref`, c.source_ref]),
    ...contribution.longevity_links.map((l, i) => [`longevity_links[${i}].source_ref`, l.source_ref]),
  ];
  for (const [field, ref] of refs) {
    const candidate = resolve(rootReal, ref);
    if (!existsSync(candidate)) {
      throw new Error(`${field} does not exist under repository root: ${ref}`);
    }
    const resolvedReal = realpathSync(candidate);
    const rel = relative(rootReal, resolvedReal).split(sep).join('/');
    if (rel === '' || rel.startsWith('..') || rel.startsWith('/')) {
      throw new Error(`${field} escapes repository root via symlink: ${ref}`);
    }
  }
}

function parseArgs(argv) {
  const options = {
    out: null,
    scenario: DEFAULT_SCENARIO_PATH,
  };
  const seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!['--out', '--scenario'].includes(flag)) {
      throw new Error(USAGE);
    }
    if (seen.has(flag)) throw new Error(`Duplicate option ${flag}\n${USAGE}`);
    seen.add(flag);
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw new Error(USAGE);
    if (flag === '--out') options.out = value;
    else if (flag === '--scenario') options.scenario = resolve(value);
  }
  return options;
}

try {
  const options = parseArgs(process.argv.slice(2));
  const scenarioBytes = await readBoundedBytes(options.scenario, SCENARIO_BYTES, 'Scenario JSON');
  const scenarioSha256 = sha256Hex(scenarioBytes);
  const scenarioText = new TextDecoder('utf-8', { fatal: true }).decode(scenarioBytes);
  const scenario = validateSettlement004Scenario(parseBoundedJson(scenarioText, SCENARIO_BYTES));

  const contribution = buildSettlement004Contribution({
    scenario,
    scenarioSha256,
    generatedBy: SETTLEMENT_004_GENERATED_BY,
  });
  assertSourceRefsExist(contribution, REPO_ROOT);

  const contributionText = serializeSettlement004Contribution(contribution, scenario, scenarioSha256);
  const contributionBytes = Buffer.from(contributionText, 'utf8');
  const contributionSha256 = sha256Hex(contributionBytes);

  if (options.out) {
    assertSafeOutputPath(options.out);
    const outPath = resolve(options.out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, contributionBytes);
    console.log(
      `Wrote ${options.out} (${contributionBytes.length} bytes, sha256=${contributionSha256})`,
    );
  } else {
    process.stdout.write(contributionText);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
