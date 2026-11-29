import { createReadStream, lstatSync } from 'node:fs';
import { buildCustodyReceipt, serializeCustodyReceipt } from '../src/custody-receipt.js';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';

function parseArgs(argv) {
  let inputPath = null;
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--producer' || arg === '--handoff-id') {
      const value = argv[++i];
      if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
      if (arg === '--producer') options.producer = value;
      else options.handoffId = value;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unsupported option: ${arg}`);
    } else if (inputPath === null) {
      inputPath = arg;
    } else {
      throw new Error('Usage: node scripts/export-custody-receipt.mjs ARTIFACT.json [--producer NAME] [--handoff-id ID]');
    }
  }
  if (!inputPath) {
    throw new Error('Usage: node scripts/export-custody-receipt.mjs ARTIFACT.json [--producer NAME] [--handoff-id ID]');
  }
  return { inputPath, options };
}

try {
  const { inputPath, options } = parseArgs(process.argv.slice(2));
  const stats = lstatSync(inputPath);
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new Error('Artifact path must be a regular non-symlink file');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of createReadStream(inputPath)) {
    size += chunk.length;
    if (size > SCENARIO_BYTES) throw new Error(`Artifact exceeds ${SCENARIO_BYTES} bytes`);
    chunks.push(chunk);
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  const artifact = parseBoundedJson(text, SCENARIO_BYTES);
  const receipt = await buildCustodyReceipt(artifact, options);
  process.stdout.write(serializeCustodyReceipt(receipt));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
