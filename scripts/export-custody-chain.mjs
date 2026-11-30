import { createReadStream, lstatSync } from 'node:fs';
import { buildCustodyChain, serializeCustodyChain } from '../src/custody-chain.js';
import { SCENARIO_BYTES, parseBoundedJson } from '../src/validation.js';

async function readBoundedReceipt(filePath, label) {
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
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  return parseBoundedJson(text, SCENARIO_BYTES);
}

try {
  const args = process.argv.slice(2);
  if (args.length < 2 || args.some(arg => arg.startsWith('--'))) {
    throw new Error('Usage: node scripts/export-custody-chain.mjs RECEIPT1.json RECEIPT2.json [...]');
  }
  const receipts = [];
  for (let index = 0; index < args.length; index++) {
    receipts.push(await readBoundedReceipt(args[index], `Receipt ${index + 1}`));
  }
  const chain = await buildCustodyChain(receipts);
  process.stdout.write(serializeCustodyChain(chain));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
