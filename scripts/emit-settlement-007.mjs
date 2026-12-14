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
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';
import {
  SETTLEMENT_007_CONTRIBUTION_PATH,
  SETTLEMENT_007_GENERATED_BY,
  buildSettlement007Contribution,
  serializeSettlement007Contribution,
  validateSettlement007Scenario,
} from '../src/settlement-007.js';
import {
  VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR,
  buildVirtualCellExchangeBundle,
} from '../src/virtual-cell-exchange-bundle.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCENARIO_PATH = resolve(REPO_ROOT, 'examples/settlement-007/scenario.json');
const USAGE =
  'Usage: node scripts/emit-settlement-007.mjs [--out PATH] [--bundle-dir PATH] [--scenario PATH] [--check]';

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
    ...(contribution.virtual_cell_tool_hooks ?? []).map((h, i) => [
      `virtual_cell_tool_hooks[${i}].source_ref`,
      h.source_ref,
    ]),
  ];
  for (const [field, ref] of refs) {
    assertRepoRelPathExists(field, ref, repoRoot);
  }
}

function parseArgs(argv) {
  const options = {
    out: null,
    bundleDir: null,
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
    if (!['--out', '--bundle-dir', '--scenario'].includes(flag)) {
      throw new Error(USAGE);
    }
    if (seen.has(flag)) throw new Error(`Duplicate option ${flag}\n${USAGE}`);
    seen.add(flag);
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw new Error(USAGE);
    if (flag === '--out') options.out = value;
    else if (flag === '--bundle-dir') options.bundleDir = value;
    else if (flag === '--scenario') options.scenario = resolve(value);
  }
  return options;
}

try {
  const options = parseArgs(process.argv.slice(2));
  const scenarioBytes = await readBoundedBytes(options.scenario, SCENARIO_BYTES, 'Scenario JSON');
  const scenarioSha256 = sha256Hex(scenarioBytes);
  const scenarioText = new TextDecoder('utf-8', { fatal: true }).decode(scenarioBytes);
  const scenario = validateSettlement007Scenario(parseBoundedJson(scenarioText, SCENARIO_BYTES));

  const exchange = await buildVirtualCellExchangeBundle();
  const bundleBuf = Buffer.from(exchange.bundleBytes);

  const contribution = buildSettlement007Contribution({
    scenario,
    scenarioSha256,
    generatedBy: SETTLEMENT_007_GENERATED_BY,
  });
  const contributionText = serializeSettlement007Contribution(contribution, scenario, scenarioSha256);
  const contributionBytes = Buffer.from(contributionText, 'utf8');
  const contributionSha256 = sha256Hex(contributionBytes);

  if (options.check) {
    const bundleDir = resolve(REPO_ROOT, options.bundleDir ?? VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR);
    for (const artifact of exchange.artifacts) {
      const target = join(bundleDir, artifact.filename);
      const committed = readFileSync(target);
      const expected = Buffer.from(artifact.bytes);
      if (!committed.equals(expected)) {
        throw new Error(
          `DRIFT: ${target} differs from re-emitted bytes (committed=${sha256Hex(committed)}, rebuilt=${artifact.sha256})`,
        );
      }
    }
    const bundleTarget = join(bundleDir, 'bundle.json');
    const committedBundle = readFileSync(bundleTarget);
    if (!committedBundle.equals(bundleBuf)) {
      throw new Error(
        `DRIFT: ${bundleTarget} differs from re-emitted bytes (committed=${sha256Hex(committedBundle)}, rebuilt=${exchange.bundleSha256})`,
      );
    }

    assertSourceRefsExist(contribution, REPO_ROOT);
    const contribTarget = resolve(REPO_ROOT, options.out ?? SETTLEMENT_007_CONTRIBUTION_PATH);
    const committedContrib = readFileSync(contribTarget);
    if (!committedContrib.equals(contributionBytes)) {
      throw new Error(
        `DRIFT: ${contribTarget} differs from re-emitted bytes (committed=${sha256Hex(committedContrib)}, rebuilt=${contributionSha256})`,
      );
    }

    console.log(
      `OK: contribution=${contributionSha256} (${contributionBytes.length} bytes), bundle=${exchange.bundleSha256} (${bundleBuf.length} bytes), fixtures=${exchange.artifacts.length}`,
    );
  } else if (options.out || options.bundleDir) {
    if (options.bundleDir) {
      const dirAbs = resolve(options.bundleDir);
      assertSafeOutputPath(dirAbs);
      mkdirSync(dirAbs, { recursive: true });
      for (const artifact of exchange.artifacts) {
        const target = join(dirAbs, artifact.filename);
        assertSafeOutputPath(target);
        writeFileSync(target, Buffer.from(artifact.bytes));
        console.log(
          `Wrote ${artifact.filename} (${artifact.byteLength} bytes, sha256=${artifact.sha256})`,
        );
      }
      const bundleTarget = join(dirAbs, 'bundle.json');
      assertSafeOutputPath(bundleTarget);
      writeFileSync(bundleTarget, bundleBuf);
      console.log(
        `Wrote bundle.json (${bundleBuf.length} bytes, sha256=${exchange.bundleSha256})`,
      );
    }
    if (options.out) {
      assertSafeOutputPath(options.out);
      const outPath = resolve(options.out);
      if (resolve(options.bundleDir ?? VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR) === resolve(REPO_ROOT, VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR)) {
        assertSourceRefsExist(contribution, REPO_ROOT);
      }
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, contributionBytes);
      console.log(
        `Wrote ${options.out} (${contributionBytes.length} bytes, sha256=${contributionSha256})`,
      );
    }
  } else {
    process.stdout.write(contributionText);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
