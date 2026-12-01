import { createReadStream, existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';
import {
  SETTLEMENT_V2_GENERATED_BY,
  buildSettlementContributionV2,
  buildSettlementDeskHandoff,
  serializeSettlementContributionV2,
  serializeSettlementDeskHandoff,
  validateSettlementScenarioV2,
} from '../src/settlement-multisite.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCENARIO_PATH = resolve(REPO_ROOT, 'examples/settlement-002/scenario.json');
const DEFAULT_KROGH_INPUT_PATH = resolve(
  REPO_ROOT,
  'tests/fixtures/oxygen-handoff/krogh-example-input.json',
);
const USAGE =
  'Usage: node scripts/export-settlement-002.mjs [--out PATH] [--desk-out PATH] [--scenario PATH] [--krogh-input PATH]';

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

function parseArgs(argv) {
  const options = {
    out: null,
    deskOut: null,
    scenario: DEFAULT_SCENARIO_PATH,
    kroghInput: DEFAULT_KROGH_INPUT_PATH,
  };
  const seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!['--out', '--desk-out', '--scenario', '--krogh-input'].includes(flag)) {
      throw new Error(USAGE);
    }
    if (seen.has(flag)) throw new Error(`Duplicate option ${flag}\n${USAGE}`);
    seen.add(flag);
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw new Error(USAGE);
    if (flag === '--out') options.out = value;
    else if (flag === '--desk-out') options.deskOut = value;
    else if (flag === '--scenario') options.scenario = resolve(value);
    else if (flag === '--krogh-input') options.kroghInput = resolve(value);
  }
  return options;
}

async function pinRepoFile(repoRelPath, role) {
  const bytes = await readBoundedBytes(resolve(REPO_ROOT, repoRelPath), SCENARIO_BYTES, repoRelPath);
  return {
    path: repoRelPath,
    role,
    bytes: bytes.length,
    sha256: sha256Hex(bytes),
  };
}

try {
  const options = parseArgs(process.argv.slice(2));
  const scenarioBytes = await readBoundedBytes(options.scenario, SCENARIO_BYTES, 'Scenario JSON');
  const scenarioSha256 = sha256Hex(scenarioBytes);
  const scenarioText = new TextDecoder('utf-8', { fatal: true }).decode(scenarioBytes);
  const scenario = validateSettlementScenarioV2(parseBoundedJson(scenarioText, SCENARIO_BYTES));

  const kroghBytes = await readBoundedBytes(options.kroghInput, SCENARIO_BYTES, 'Krogh input JSON');
  const kroghText = new TextDecoder('utf-8', { fatal: true }).decode(kroghBytes);
  const kroghRecord = parseBoundedJson(kroghText, SCENARIO_BYTES);

  const contribution = buildSettlementContributionV2({
    scenario,
    scenarioSha256,
    kroghRecord,
    generatedBy: SETTLEMENT_V2_GENERATED_BY,
  });
  const contributionText = serializeSettlementContributionV2(contribution, scenario, scenarioSha256);
  const contributionBytes = Buffer.from(contributionText, 'utf8');
  const contributionSha256 = sha256Hex(contributionBytes);

  if (options.out) {
    assertSafeOutputPath(options.out);
    const outPath = resolve(options.out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, contributionBytes);
    console.log(`Wrote ${options.out} (${contributionBytes.length} bytes, sha256=${contributionSha256})`);
  }

  if (options.deskOut) {
    const pinnedArtifacts = [
      {
        path: 'examples/settlement-002/scenario.json',
        role: 'vendored_scenario_v2',
        bytes: scenarioBytes.length,
        sha256: scenarioSha256,
      },
      {
        path: 'examples/settlement-002/contribution.json',
        role: 'settlement_contribution_v2',
        bytes: contributionBytes.length,
        sha256: contributionSha256,
      },
      await pinRepoFile('examples/settlement-001/contribution.json', 'settlement_contribution_v1'),
      await pinRepoFile(
        'tests/fixtures/oxygen-handoff/krogh-example-input.json',
        'krogh_handoff_input_fixture',
      ),
      await pinRepoFile(
        'tests/fixtures/oxygen-handoff/example-input.json',
        'slab_handoff_input_fixture',
      ),
      await pinRepoFile(
        'tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json',
        'organoid_sphere_comparison_fixture',
      ),
    ];

    const deskHandoff = buildSettlementDeskHandoff({
      scenario,
      contribution,
      pinnedArtifacts,
      generatedBy: SETTLEMENT_V2_GENERATED_BY,
    });
    const deskText = serializeSettlementDeskHandoff(deskHandoff);
    const deskBytes = Buffer.from(deskText, 'utf8');
    const deskSha256 = sha256Hex(deskBytes);

    assertSafeOutputPath(options.deskOut);
    const deskOutPath = resolve(options.deskOut);
    mkdirSync(dirname(deskOutPath), { recursive: true });
    writeFileSync(deskOutPath, deskBytes);
    console.log(`Wrote ${options.deskOut} (${deskBytes.length} bytes, sha256=${deskSha256})`);
  }

  if (!options.out && !options.deskOut) {
    process.stdout.write(contributionText);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
