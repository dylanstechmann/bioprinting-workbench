import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MONOTONIC_FLOORS,
  REQUIRED_MODULE_BYTE_FLOORS,
  REQUIRED_UI_PANEL_IDS,
  checkScopeIntegrity,
  auditIndexHtmlPanels,
  auditTestSkips,
} from '../scripts/check-scope-integrity.mjs';

const repoRoot = fileURLToPath(new URL('../', import.meta.url));

test('checkScopeIntegrity passes on the real repository with all monotonic floors met', () => {
  const report = checkScopeIntegrity(repoRoot);
  assert.equal(report.ok, true, JSON.stringify(report.failures, null, 2));
  assert.equal(report.failures.length, 0);
  for (const [key, floor] of Object.entries(MONOTONIC_FLOORS)) {
    assert.ok(report.census[key] >= floor, `${key}: ${report.census[key]} < ${floor}`);
  }
  assert.equal(report.testAudit.observedSkips, 2);
});

test('auditIndexHtmlPanels rejects missing or statically hidden required panels', () => {
  const cleanHtml = REQUIRED_UI_PANEL_IDS.map(id => `<section id="${id}"></section>`).join('\n');
  assert.deepEqual(auditIndexHtmlPanels(cleanHtml), []);

  const missingHtml = cleanHtml.replace('id="method-recipes"', 'id="other-panel"');
  const missingFailures = auditIndexHtmlPanels(missingHtml);
  assert.ok(missingFailures.some(f => f.target === 'method-recipes' && f.check === 'ui-panel-presence'));

  const hiddenHtml = cleanHtml.replace('<section id="longevity-barriers">', '<section id="longevity-barriers" hidden>');
  const hiddenFailures = auditIndexHtmlPanels(hiddenHtml);
  assert.ok(hiddenFailures.some(f => f.target === 'longevity-barriers' && f.check === 'ui-panel-unhidden'));
});

test('checkScopeIntegrity fails closed on sabotaged/narrowed fixtures (gutted module, sneaked skip, non-empty ALLOWLIST, dropped floor)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bioprint-scope-test-'));
  try {
    mkdirSync(join(dir, 'src'), { recursive: true });
    mkdirSync(join(dir, 'scripts'), { recursive: true });
    mkdirSync(join(dir, 'tests'), { recursive: true });

    // Populate protected modules with minimal bytes, gutting method-recipes.js below floor
    for (const [rel, minBytes] of Object.entries(REQUIRED_MODULE_BYTE_FLOORS)) {
      const size = rel === 'src/method-recipes.js' ? 200 : minBytes + 100;
      writeFileSync(join(dir, rel), 'x'.repeat(size), 'utf8');
    }
    writeFileSync(join(dir, 'index.html'), REQUIRED_UI_PANEL_IDS.map(id => `<div id="${id}"></div>`).join('\n'), 'utf8');
    writeFileSync(join(dir, 'scripts/scan-claims.mjs'), 'export const ALLOWLIST = [{ file: "index.html" }];\n', 'utf8');
    writeFileSync(join(dir, 'scripts/verify-release.mjs'), 'checkCitationLedger(); checkGpuStudies();\n', 'utf8');
    writeFileSync(join(dir, 'tests/sabotaged.test.js'), 'import test from "node:test";\ntest.skip("silently disabled", () => {});\n', 'utf8');

    const skipRes = auditTestSkips(dir);
    assert.ok(skipRes.failures.some(f => f.check === 'no-unauthorized-test-skips' && f.target === 'tests/sabotaged.test.js'));

    const report = checkScopeIntegrity(dir, {
      censusOverride: {
        ...MONOTONIC_FLOORS,
        evidenceClaims: 40, // dropped below 94
        tissueTargetIds: ['lung-alveoli'], // missing 8 required targets
        ideasDeskIds: ['genome-backup-restore'], // missing myonuclear-memory
      },
    });
    assert.equal(report.ok, false);
    assert.ok(report.failures.some(f => f.check === 'monotonic-floor' && f.target === 'evidenceClaims'));
    assert.ok(report.failures.some(f => f.check === 'required-tissue-target' && f.target === 'elite-muscle-architecture'));
    assert.ok(report.failures.some(f => f.check === 'required-ideas-desk' && f.target === 'myonuclear-memory'));
    assert.ok(report.failures.some(f => f.check === 'module-byte-floor' && f.target === 'src/method-recipes.js'));
    assert.ok(report.failures.some(f => f.check === 'scan-claims-allowlist'));
    assert.ok(report.failures.some(f => f.check === 'no-unauthorized-test-skips'));
    assert.ok(report.failures.some(f => f.check === 'verify-release-gate-wiring' && f.target === 'checkScopeIntegrity'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
