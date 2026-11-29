import { createReadStream } from 'node:fs';
import { handoffFromDemand, serializeOxygenHandoff } from '../src/oxygen-handoff.js';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';

try {
  const args = process.argv.slice(2);
  if (args.length !== 1) throw new Error('Usage: node scripts/export-slab-handoff.mjs INPUT.json');
  const chunks = [];
  let size = 0;
  for await (const chunk of createReadStream(args[0])) {
    size += chunk.length;
    if (size > SCENARIO_BYTES) throw new Error(`Slab input exceeds ${SCENARIO_BYTES} bytes`);
    chunks.push(chunk);
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  const input = parseBoundedJson(text, SCENARIO_BYTES);
  process.stdout.write(serializeOxygenHandoff(handoffFromDemand(input)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
