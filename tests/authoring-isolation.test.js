import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTHOR_FILES, checkAuthoringIsolation } from '../scripts/check-authoring-isolation.mjs';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

function stageAuthoringCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'bio-authoring-iso-'));
  cpSync(join(projectRoot, 'assets'), join(dir, 'assets'), { recursive: true });
  cpSync(join(projectRoot, 'tests', 'blender_authoring_check.py'), join(dir, 'tests', 'blender_authoring_check.py'));
  return dir;
}

test('the real authoring scripts satisfy every isolation invariant including perfusion-pump', () => {
  assert.ok(AUTHOR_FILES.includes('author_perfusion_pump.py'));
  const result = checkAuthoringIsolation(projectRoot);
  assert.equal(result.schema, 'bioprinting-workbench/authoring-isolation/1');
  assert.ok(result.results.length >= 37);
  assert.equal(result.failures.length, 0);
  assert.ok(result.summary.includes('failure(s). Failures fail the release check.'));
});

test('the checker fails on real broken authoring fixtures (unprefixed node, scene removal, bpy.ops, save_mainfile)', () => {
  const mutations = [
    {
      label: 'unprefixed node literal in pump script',
      rel: 'assets/author_perfusion_pump.py',
      mutate: src => src.replace("'Pump_Base'", "'BareBase'"),
      expectInvariant: /author_perfusion_pump\.py: node literals carry the Pump_ prefix/,
    },
    {
      label: 'direct scene removal in bioprinter script',
      rel: 'assets/author_bioprinter.py',
      mutate: src => `${src}\nbpy.data.scenes.remove(scene)\n`,
      expectInvariant: /author_bioprinter\.py: no direct scene removal/,
    },
    {
      label: 'raw bpy.ops call in incubator script',
      rel: 'assets/author_incubator.py',
      mutate: src => `${src}\nbpy.ops.mesh.primitive_cube_add()\n`,
      expectInvariant: /author_incubator\.py: no raw bpy\.ops calls/,
    },
    {
      label: 'save_mainfile in authoring_common.py',
      rel: 'assets/authoring_common.py',
      mutate: src => `${src}\nbpy.ops.wm.save_mainfile()\n`,
      expectInvariant: /no \.blend save in common/,
    },
    {
      label: 'missing authoring_common import in microscope script',
      rel: 'assets/author_microscope.py',
      mutate: src => src.replace('from authoring_common import', 'from other_module import'),
      expectInvariant: /author_microscope\.py: imports authoring_common/,
    },
  ];
  for (const { label, rel, mutate, expectInvariant } of mutations) {
    const dir = stageAuthoringCopy();
    try {
      const target = join(dir, rel);
      writeFileSync(target, mutate(readFileSync(target, 'utf8')), 'utf8');
      const result = checkAuthoringIsolation(dir);
      assert.ok(result.failures.length >= 1, `expected failure for: ${label}`);
      assert.ok(result.failures.some(f => expectInvariant.test(f.invariant)), `expected ${expectInvariant} in ${JSON.stringify(result.failures)}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});
