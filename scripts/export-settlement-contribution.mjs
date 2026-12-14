import { createReadStream, existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';
import {
  SETTLEMENT_GENERATED_BY,
  buildSettlementContribution,
  serializeSettlementContribution,
  validateSettlementScenario,
} from '../src/settlement-contribution.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCENARIO_PATH = resolve(REPO_ROOT, 'examples/settlement-001/scenario.json');
const DEFAULT_KROGH_INPUT_PATH = resolve(REPO_ROOT, 'tests/fixtures/oxygen-handoff/krogh-example-input.json');
const USAGE =
  'Usage: node scripts/export-settlement-contribution.mjs [--out PATH] [--scenario PATH] [--krogh-input PATH]';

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

function parseArgs(argv) {
  const options = {
    out: null,
    scenario: DEFAULT_SCENARIO_PATH,
    kroghInput: DEFAULT_KROGH_INPUT_PATH,
  };
  const seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!['--out', '--scenario', '--krogh-input'].includes(flag)) {
      throw new Error(USAGE);
    }
    if (seen.has(flag)) throw new Error(`Duplicate option ${flag}\n${USAGE}`);
    seen.add(flag);
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw new Error(USAGE);
    if (flag === '--out') options.out = value;
    else if (flag === '--scenario') options.scenario = resolve(value);
    else if (flag === '--krogh-input') options.kroghInput = resolve(value);
  }
  return options;
}

try {
  const options = parseArgs(process.argv.slice(2));
  const scenarioBytes = await readBoundedBytes(options.scenario, SCENARIO_BYTES, 'Scenario JSON');
  const scenarioSha256 = createHash('sha256').update(scenarioBytes).digest('hex');
  const scenarioText = new TextDecoder('utf-8', { fatal: true }).decode(scenarioBytes);
  const scenario = validateSettlementScenario(parseBoundedJson(scenarioText, SCENARIO_BYTES));

  const kroghBytes = await readBoundedBytes(options.kroghInput, SCENARIO_BYTES, 'Krogh input JSON');
  const kroghText = new TextDecoder('utf-8', { fatal: true }).decode(kroghBytes);
  const kroghRecord = parseBoundedJson(kroghText, SCENARIO_BYTES);

  const contribution = buildSettlementContribution({
    scenario,
    scenarioSha256,
    kroghRecord,
    generatedBy: SETTLEMENT_GENERATED_BY,
  });
  const outputText = serializeSettlementContribution(contribution, scenario, scenarioSha256);
  const outputBytes = Buffer.from(outputText, 'utf8');

  if (options.out) {
    assertSafeOutputPath(options.out);
    const outPath = resolve(options.out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, outputBytes);
    const sha256 = createHash('sha256').update(outputBytes).digest('hex');
    console.log(`Wrote ${options.out} (${outputBytes.length} bytes, sha256=${sha256})`);
  } else {
    process.stdout.write(outputText);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
