import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const DOC_PATH = fileURLToPath(new URL('../docs/LAB_FABRICATION_CONTEXT.md', import.meta.url));
const WORKSPACE = fileURLToPath(new URL('../..', import.meta.url));
const MANIFEST_PIN = 'e295a1fd6c7e1519a96bbef4bf86736b5f6d16b393f0f9151eaa8df93b44c736';
const text = readFileSync(DOC_PATH, 'utf8');

const RELEASE_PATTERNS = [
  /\bfabrication\s+release\b/gi,
  /\bmanufacturing\s+release\b/gi,
  /\breleased\s+for\s+(?:fabrication|manufacturing|construction|building)\b/gi,
  /\b(?:authoriz\w+|approved|cleared)\s+(?:to|for)\s+(?:fabricat|manufactur|construct|build|operate|commission|robot)/gi,
  /\brobotics?\s+(?:is\s+|are\s+|has\s+been\s+)?authoriz\w*/gi,
  /\bconstruction[\s-]?authoriz\w*/gi,
  /\bphysical(?:ly)?\s+validat(?:ed|ion)\s+(?:was\s+|has\s+been\s+)?(?:performed|completed|established)/gi,
  /\bready\s+for\s+(?:fabrication|construction|manufacturing|building)\b/gi,
  /\bfabrication[- ]ready\b/gi,
];
const NEGATION = /\b(?:not|no|never|none|nothing|without|unresolved|false|neither|nor)\b/i;

function affirmativeFindings(source, patterns) {
  const findings = [];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const index = match.index ?? 0;
      const window = source.slice(Math.max(0, index - 80), index + 80);
      if (NEGATION.test(window)) continue;
      findings.push(match[0].trim());
    }
  }
  return findings;
}

test('lab fabrication context maps bench equipment to link-only OCE anchors and perfusion bounds', () => {
  assert.match(text, /^# /m);
  for (const equipment of ['bioprinter', 'incubator', 'microscope', 'perfusion chamber']) {
    assert.ok(text.toLowerCase().includes(equipment), `missing equipment: ${equipment}`);
  }
  for (const id of ['RI-015', 'BW-015', 'RI-019', 'BW-019', 'RI-020', 'BW-020']) {
    assert.ok(text.includes(id), `missing concept register id: ${id}`);
  }
  assert.ok(text.includes(MANIFEST_PIN));
  const digests = [...new Set([...text.matchAll(/\b[0-9a-f]{64}\b/g)].map(m => m[0]))];
  assert.deepEqual(digests, [MANIFEST_PIN]);
  assert.ok(text.includes('https://github.com/dylanstechmann/open-construction-equipment'));
  assert.ok(text.includes('https://github.com/dylanstechmann/open-perfusion-rig'));
  assert.match(text, /link-only/i);
  assert.ok(text.includes('2000') && text.includes('0.01') && text.includes('1-40') && text.includes('0.001-86400'));
  assert.match(text, /unresolved/i);
  assert.match(text, /concept/i);
});

test('lab fabrication context is link-only: no embedded register rows, JSON, code or sibling paths', () => {
  assert.equal([...text.matchAll(/^```/gm)].length, 0);
  assert.doesNotMatch(text, /^\s*\{/m);
  assert.doesNotMatch(text, /^\s*\[\s*\{/m);
  assert.doesNotMatch(text, /"[\w.-]+"\s*:/m);
  assert.doesNotMatch(text, /^\s*\|?\s*(?:RI|BW|BG)-\d{3}\s*,/m);
  assert.doesNotMatch(text, /\b(?:import|require)\s*[({'"]/);
  assert.doesNotMatch(text, /\/workspace\//);
});

test('lab fabrication context makes no affirmative fabrication-release or robotics-authorization claim', () => {
  assert.deepEqual(affirmativeFindings(text, RELEASE_PATTERNS), []);
});

test('lab fabrication context copies no bytes from the sibling repositories when present', t => {
  const oce = join(WORKSPACE, 'open-construction-equipment');
  const rig = join(WORKSPACE, 'open-perfusion-rig');
  if (!existsSync(oce) || !existsSync(rig)) {
    t.skip('sibling repositories not present');
    return;
  }
  const sources = [
    join(oce, 'projects/bunker01/construction/robot-interface-register.csv'),
    join(oce, 'projects/bunker01/construction/work-breakdown.csv'),
    join(oce, 'builds/bunker01/component-manifest.json'),
    join(rig, 'README.md'),
    join(rig, 'src/perfusion/pump.py'),
  ].filter(existsSync).map(path => readFileSync(path, 'utf8'));
  assert.ok(sources.length >= 4);
  const docLines = text.split('\n').map(line => line.trim()).filter(line => line.length >= 80);
  assert.ok(docLines.length >= 10);
  for (const line of docLines) {
    for (const source of sources) assert.ok(!source.includes(line), `copied sibling bytes: ${line}`);
  }
});
