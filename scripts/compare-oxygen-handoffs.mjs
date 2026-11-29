import { createReadStream, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  compareOxygenHandoffs,
  serializeOxygenComparison,
} from '../src/oxygen-handoff-compare.js';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';

async function readBoundedFile(filePath, label) {
  const stats = lstatSync(filePath);
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new Error(`${label} must be a regular non-symlink file`);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of createReadStream(filePath)) {
    size += chunk.length;
    if (size > SCENARIO_BYTES) throw new Error(`${label} exceeds ${SCENARIO_BYTES} bytes`);
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return {
    parsed: parseBoundedJson(text, SCENARIO_BYTES),
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

try {
  const args = process.argv.slice(2);
  if (args.length !== 2) {
    throw new Error('Usage: node scripts/compare-oxygen-handoffs.mjs LEFT.json RIGHT.json');
  }
  const leftFile = await readBoundedFile(args[0], 'Left handoff');
  const rightFile = await readBoundedFile(args[1], 'Right handoff');
  const comparison = compareOxygenHandoffs(leftFile.parsed, rightFile.parsed);
  const report = {
    ...comparison,
    inputs: {
      left: { ...comparison.inputs.left, bytes: leftFile.bytes, sha256: leftFile.sha256 },
      right: { ...comparison.inputs.right, bytes: rightFile.bytes, sha256: rightFile.sha256 },
    },
  };
  process.stdout.write(serializeOxygenComparison(report));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
