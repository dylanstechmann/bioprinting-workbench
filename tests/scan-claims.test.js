import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanText, scanClaims, CLAIM_PATTERNS } from '../scripts/scan-claims.mjs';

test('claims scanner flags synthetic overclaims and spares honest negations', () => {
  assert.equal(CLAIM_PATTERNS.length, 5);
  const overclaims = [
    'This method will regenerate whole organs.',
    'The printed graft guarantees repair of the tissue.',
    'Clinically proven results.',
    'You must inject the bioink daily.',
    'This scaffold is safe in humans.',
    'Patients are cured by the construct.',
  ];
  for (const sample of overclaims) {
    const findings = scanText(sample, 'sample.js');
    assert.ok(findings.length >= 1, 'expected a finding for: ' + sample);
  }
  const honest = [
    'No reviewed method will regenerate whole organs.',
    'Nothing here is clinically proven.',
    'This is not safe in humans and never claims to be.',
    'No patients are cured by any construct reviewed.',
    'The construct is unproven in humans; the module says so.',
  ];
  for (const sample of honest) {
    const findings = scanText(sample, 'sample.js');
    assert.equal(findings.length, 0, 'false positive on: ' + sample);
  }
});

test('the real authored sources scan clean', () => {
  const result = scanClaims(fileURLToPath(new URL('..', import.meta.url)));
  assert.equal(result.schema, 'bioprinting-workbench/claims-scan/1');
  assert.ok(result.scannedCount >= 100, `expected >= 100 scanned files, got ${result.scannedCount}`);
  assert.equal(result.findings.length, 0);
  assert.ok(result.summary.includes('unreviewed finding(s)'));
  assert.ok(result.summary.startsWith('Scanned '));
});

test('negation does not cross sentence/newline boundaries and scanClaims fails closed on empty directories', () => {
  const crossLine = scanText('No deps used.\nThis graft is clinically proven to cure disease.', 'sample.md');
  assert.ok(crossLine.length >= 1, 'prior-line negation must not suppress next-line overclaim');
  const crossSentence = scanText('No data available. Patients are cured by this scaffold.', 'sample.md');
  assert.ok(crossSentence.length >= 1, 'prior-sentence negation must not suppress next-sentence overclaim');

  const emptyDir = mkdtempSync(join(tmpdir(), 'claims-scan-empty-'));
  try {
    assert.throws(() => scanClaims(emptyDir), /No scannable/i);
  } finally {
    rmSync(emptyDir, { recursive: true, force: true });
  }
});

test('scanClaims does not silently bypass index.html and scans non-archive docs/*.md', () => {
  const dir = mkdtempSync(join(tmpdir(), 'claims-scan-test-'));
  try {
    mkdirSync(join(dir, 'src'), { recursive: true });
    mkdirSync(join(dir, 'docs'), { recursive: true });
    writeFileSync(join(dir, 'src/clean.js'), 'export const note = "Model output only.";\n');
    writeFileSync(
      join(dir, 'index.html'),
      '<!doctype html><noscript>This interactive scene needs JavaScript to draw.</noscript><p>This construct is clinically proven to regenerate whole organs.</p>\n',
    );
    writeFileSync(join(dir, 'README.md'), '# Clean readme\n');
    writeFileSync(join(dir, 'docs/guide.md'), 'Our printed graft guarantees repair in humans.\n');
    writeFileSync(join(dir, 'docs/IMPLEMENTATION_PLAN_ARCHIVE_2026-11-04.md'), 'Archive text: clinically proven.\n');

    const result = scanClaims(dir);
    assert.equal(result.reviewed.length, 0, 'index.html must not be whole-file allowlisted');
    assert.ok(result.findings.some(f => f.file === 'index.html'), 'expected finding in index.html');
    assert.ok(result.findings.some(f => f.file === 'docs/guide.md'), 'expected finding in non-archive docs/guide.md');
    assert.ok(!result.findings.some(f => f.file.includes('ARCHIVE')), 'archive docs remain excluded');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
