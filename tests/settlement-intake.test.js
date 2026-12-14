import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_DIRECTIONS,
  MAX_CONTRIBUTION_BYTES,
  SettlementIntakeError,
  parseStrictJson,
  validateContributionDoc,
} from '../src/settlement-intake.js';
import { auditSettlementRun } from '../scripts/audit-settlement-run.mjs';

const REPO_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));

function makeValidBundle(overrides = {}) {
  return {
    schema: 'settlement-sim/contribution/1',
    contribution_id: 'contrib-bp-unit-001',
    created_at: '2026-12-06T22:00:00Z',
    save_id: 'save7-day004-deadbeef',
    sim_sha: '1'.repeat(40),
    repo_sha: '2'.repeat(40),
    author: { handle: 'local-owner', mode: 'single_user' },
    direction: 'extrusion_parameter_sweep',
    metrics: {
      claimsTissueViability: false,
      claimsPrintability: false,
      biologicalMaterialPresent: false,
      clinicalOrSurgicalRelease: false,
      publicationReviewStatus: 'not-approved',
    },
    notes: 'Simulated bioprinting parameter exploration for human review.',
    simulation_only: true,
    physical_operation_authorized: false,
    manufacturing_release: false,
    human_review_required: true,
    ...overrides,
  };
}

describe('bioprinting-workbench settlement-sim/contribution/1 intake', () => {
  it('keeps src/settlement-intake.js pure browser-safe ESM with zero Node-only imports', () => {
    const source = readFileSync(join(REPO_ROOT, 'src', 'settlement-intake.js'), 'utf8');
    assert.doesNotMatch(source, /['"]node:/);
    assert.doesNotMatch(source, /\brequire\s*\(/);
    assert.doesNotMatch(source, /\bBuffer\b/);
  });

  it('verifies committed experiments/settlement_runs fixture directory', () => {
    const report = auditSettlementRun(join(REPO_ROOT, 'experiments', 'settlement_runs'));
    assert.equal(report.status, 'verified');
    assert.ok(report.checked_count >= 1);
    assert.equal(report.claimsTissueViability, false);
    assert.equal(report.claimsPrintability, false);
    assert.equal(report.publicationReviewStatus, 'not-approved');
  });

  it('accepts all bioprinting directions and object directions', () => {
    for (const dir of ALLOWED_DIRECTIONS) {
      assert.equal(validateContributionDoc(makeValidBundle({ direction: dir })).direction, dir);
    }
    const objDir = validateContributionDoc(makeValidBundle({ direction: { kind: 'extrusion_parameter_sweep', nozzle_kpa: 65 } }));
    assert.equal(typeof objDir.direction, 'object');
  });

  it('rejects core security, save-state, and bioprinting honesty boundary violations', () => {
    const badCases = [
      makeValidBundle({ schema: 'living-settlement-sim/save/7' }),
      makeValidBundle({ created_at: '0000-01-01T00:00:00Z' }),
      makeValidBundle({ sim_sha: '0'.repeat(40) }),
      makeValidBundle({ repo_sha: 'auto' }),
      makeValidBundle({ contribution_id: 'schema.contribution-v1' }),
      makeValidBundle({ contribution_id: 'example_valid_contribution' }),
      makeValidBundle({ contribution_id: 'readme' }),
      makeValidBundle({ contribution_id: 'CON' }),
      makeValidBundle({ direction: 'benchmark_run' }),
      makeValidBundle({ simulation_only: false }),
      makeValidBundle({ physical_operation_authorized: true }),
      makeValidBundle({ manufacturing_release: true }),
      makeValidBundle({ human_review_required: false }),
      makeValidBundle({ notes: 'Leak /work' + 'space/secret' }),
      makeValidBundle({ notes: 'bad\u0007bell' }),
      makeValidBundle({ metrics: { world_state: { day: 1 } } }),
      makeValidBundle({ metrics: { claimsTissueViability: true } }),
      makeValidBundle({ metrics: { claimsPrintability: true } }),
      makeValidBundle({ metrics: { biologicalMaterialPresent: true } }),
      makeValidBundle({ metrics: { clinicalOrSurgicalRelease: true } }),
      makeValidBundle({ metrics: { publicationReviewStatus: 'approved' } }),
      { ...makeValidBundle(), extra_key: 1 },
    ];
    for (const bad of badCases) {
      assert.throws(() => validateContributionDoc(bad), SettlementIntakeError);
    }
  });

  it('rejects duplicate JSON keys, prototype keys, and duplicate contribution_ids in dir', () => {
    assert.throws(() => parseStrictJson('{"a": 1, "a": 2}'), SettlementIntakeError);
    assert.throws(() => parseStrictJson('{"__proto__": {"polluted": true}}'), SettlementIntakeError);

    const tmp = mkdtempSync(join(tmpdir(), 'bp-intake-'));
    try {
      const payload = JSON.stringify(makeValidBundle(), null, 2) + '\n';
      writeFileSync(join(tmp, 'a.json'), payload, 'utf8');
      writeFileSync(join(tmp, 'b.json'), payload, 'utf8');
      assert.throws(() => auditSettlementRun(tmp), SettlementIntakeError);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects symlinked or oversized schema.contribution-v1.json and symlinked contribution files', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'bp-intake-guards-'));
    try {
      const payload = JSON.stringify(makeValidBundle(), null, 2) + '\n';
      writeFileSync(join(tmp, 'contrib.json'), payload, 'utf8');
      const target = join(tmp, 'real-schema.json');
      writeFileSync(target, '{}\n', 'utf8');
      symlinkSync(target, join(tmp, 'schema.contribution-v1.json'));
      assert.throws(() => auditSettlementRun(tmp), /symlink/i);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }

    const tmpLarge = mkdtempSync(join(tmpdir(), 'bp-intake-large-'));
    try {
      const payload = JSON.stringify(makeValidBundle(), null, 2) + '\n';
      writeFileSync(join(tmpLarge, 'contrib.json'), payload, 'utf8');
      writeFileSync(join(tmpLarge, 'schema.contribution-v1.json'), ' '.repeat(MAX_CONTRIBUTION_BYTES + 16), 'utf8');
      assert.throws(() => auditSettlementRun(tmpLarge), /byte limit/i);
    } finally {
      rmSync(tmpLarge, { recursive: true, force: true });
    }
  });
});
