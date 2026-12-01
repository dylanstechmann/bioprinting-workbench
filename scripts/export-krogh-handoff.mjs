import { createReadStream } from 'node:fs';
import { handoffFromKrogh, serializeOxygenHandoff } from '../src/oxygen-handoff.js';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';

const REVISION_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

try {
  const args = process.argv.slice(2);
  if (args.length !== 3 || args[1] !== '--source-revision' || !REVISION_RE.test(args[2] ?? '')) {
    throw new Error('Usage: node scripts/export-krogh-handoff.mjs INPUT.json --source-revision <40-or-64-hex>');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of createReadStream(args[0])) {
    size += chunk.length;
    if (size > SCENARIO_BYTES) throw new Error(`Krogh input exceeds ${SCENARIO_BYTES} bytes`);
    chunks.push(chunk);
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  const input = parseBoundedJson(text, SCENARIO_BYTES);
  process.stdout.write(serializeOxygenHandoff(handoffFromKrogh(input, { sourceRevision: args[2] })));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
