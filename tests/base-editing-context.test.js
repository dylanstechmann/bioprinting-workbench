import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const DOC_PATH = fileURLToPath(new URL('../docs/BASE_EDITING_CONTEXT.md', import.meta.url));
const WORKSPACE = fileURLToPath(new URL('../..', import.meta.url));
const ROLLUP_PIN = '0373c0861d8019452e34b9c729861c8a0cf29452aaf8359279b133a2dbc26b1d';
const text = readFileSync(DOC_PATH, 'utf8');

const OUTCOME_PATTERNS = [
  /\b(?:cures?|cured|heals?|healed)\s+(?:patients?|humans?|people)\b/gi,
  /\b(?:patients?|humans?|people)\s+(?:are|were|will\s+be|can\s+be)\s+(?:cured|healed|treated|restored|repaired)/gi,
  /\bsafe\s+(?:and|&)\s+effective\s+(?:in|for)\s+humans?\b/gi,
  /\bclinically\s+(?:proven|validated|ready|established)\b/gi,
  /\bhuman\s+(?:functional\s+)?outcomes?\s+(?:were\s+|are\s+|have\s+been\s+)?(?:improved|restored|achieved|demonstrated|measured|reported)/gi,
  /\bproven\s+to\s+(?:cure|treat|heal|restore)\b/gi,
  /\b(?:treats?|treating)\s+(?:patients?|humans?|people)\b/gi,
  /\brestor(?:e|es|ed|ing)\s+(?:human\s+)?(?:function|health|youth|youthfulness)\b/gi,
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

test('base-editing context summarizes the pinned sibling census counts and rollup digest', () => {
  assert.match(text, /^# /m);
  assert.ok(text.includes('base-editing-evidence'));
  assert.match(text, /https:\/\/github\.com\/dylanstechmann\/base-editing-(?:evidence|hub)/);
  assert.match(text, /23 studies/);
  assert.match(text, /6 populated stages/);
  assert.match(text, /11 outcome domains/);
  assert.match(text, /54 observation rows/);
  assert.match(text, /27 of the 54 observation rows/);
  assert.match(text, /27 are undocumented/);
  assert.ok(text.includes(ROLLUP_PIN));
  const digests = [...new Set([...text.matchAll(/\b[0-9a-f]{64}\b/g)].map(m => m[0]))];
  assert.deepEqual(digests, [ROLLUP_PIN]);
  assert.match(text, /count-category distinction/i);
  assert.match(text, /genome-restore/);
  assert.match(text, /desk/);
  assert.match(text, /base-editing-snapshot\.json/);
  assert.match(text, /link-only/i);
});

test('base-editing context is link-only: no embedded catalog rows, JSON, code or sibling paths', () => {
  assert.equal([...text.matchAll(/^```/gm)].length, 0);
  assert.doesNotMatch(text, /^\s*\{/m);
  assert.doesNotMatch(text, /^\s*\[\s*\{/m);
  assert.doesNotMatch(text, /"[\w.-]+"\s*:/m);
  assert.doesNotMatch(text, /^\s*\|?\s*(?:RI|BW|BG)-\d{3}\s*,/m);
  assert.doesNotMatch(text, /\b(?:import|require)\s*[({'"]/);
  assert.doesNotMatch(text, /\/workspace\//);
});

test('base-editing context makes no affirmative human-outcome claim', () => {
  assert.deepEqual(affirmativeFindings(text, OUTCOME_PATTERNS), []);
});

test('base-editing context copies no bytes from the sibling repository when present', t => {
  const candidates = ['base-editing-evidence', 'base-editing-hub'].map(name => join(WORKSPACE, name));
  const sibling = candidates.find(existsSync);
  if (!sibling) {
    t.skip('sibling repository not present');
    return;
  }
  const sources = [
    join(sibling, 'data/outcomes.json'),
    join(sibling, 'data/studies.json'),
    join(sibling, 'NEXT.md'),
    join(sibling, 'README.md'),
    join(sibling, 'docs/FRONTIER_VS_ESTABLISHED.md'),
  ].filter(existsSync).map(path => readFileSync(path, 'utf8'));
  assert.ok(sources.length >= 4);
  const docLines = text.split('\n').map(line => line.trim()).filter(line => line.length >= 80);
  assert.ok(docLines.length >= 8);
  for (const line of docLines) {
    for (const source of sources) assert.ok(!source.includes(line), `copied sibling bytes: ${line}`);
  }
});
