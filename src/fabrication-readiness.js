import { assertAllowedKeys, assertPlainRecord, finite, text } from './validation.js';

export const FABRICATION_READINESS_SCHEMA = 'bioprinting-workbench/fabrication-readiness/1';
export const PERFUSION_RIG_URL = 'https://github.com/dylanstechmann/open-perfusion-rig';
export const CONSTRUCTION_EQUIPMENT_URL = 'https://github.com/dylanstechmann/open-construction-equipment';
export const EXPECTED_ASSET_IDS = Object.freeze([
  'bioprinter',
  'incubator',
  'microscope',
  'perfusion-chamber',
  'perfusion-pump',
]);
export const ILLUSTRATIVE_PRINTABILITY = 'non_printable_illustrative_artwork';
export const ILLUSTRATIVE_UNITS = 'arbitrary_illustrative_scene_units';

const SHA256_RE = /^[a-f0-9]{64}$/;
const GLB_FILE_RE = /^assets\/[a-z_]+\.glb$/;
const REPORT_KEYS = ['schema', 'repository', 'projectNature', 'ceilingLevel', 'released', 'summary', 'siblings', 'assets'];
const SIBLING_KEYS = ['openPerfusionRigUrl', 'openConstructionEquipmentUrl', 'linkOnly'];
const ASSET_KEYS = [
  'id',
  'file',
  'bytes',
  'sha256',
  'level',
  'released',
  'printability',
  'units',
  'slicing_applicable',
  'sterile_fluid_path',
  'referenceOnlyUrl',
  'rationale',
];

const ASSET_RATIONALES = Object.freeze({
  bioprinter: 'Illustrative Blender GLB artwork in arbitrary scene units; not printable geometry, no motion control, and no extrusion calibration.',
  incubator: 'Illustrative Blender GLB scene furniture in arbitrary scene units; not printable hardware and models no thermal, gas, or humidity control.',
  microscope: 'Illustrative Blender GLB visual prop in arbitrary scene units; not printable hardware and not an optical or imaging instrument model.',
  'perfusion-chamber': 'Illustrative Blender GLB chamber artwork in arbitrary scene units; not printable, not fluid-solved, and not a sterile fluid path.',
  'perfusion-pump': 'Illustrative Blender GLB pump artwork in arbitrary scene units; not printable, no serial or motor control, and not a sterile fluid path.',
});

function validateManifestForReadiness(manifest) {
  assertPlainRecord(manifest, 'manifest');
  if (!Array.isArray(manifest.assets)) throw new TypeError('manifest.assets must be an array');
  const byId = new Map();
  for (let i = 0; i < manifest.assets.length; i++) {
    const asset = assertPlainRecord(manifest.assets[i], `manifest.assets[${i}]`);
    const id = text(asset.id, 64, `manifest.assets[${i}].id`);
    if (byId.has(id)) throw new RangeError(`Duplicate manifest asset id: ${id}`);
    if (typeof asset.file !== 'string' || !GLB_FILE_RE.test(asset.file)) {
      throw new TypeError(`manifest.assets[${i}].file is invalid`);
    }
    const maxBytes = finite(asset.maxBytes, 1, 100 * 1024 * 1024, `manifest.assets[${i}].maxBytes`);
    const bytes = finite(asset.bytes, 1, maxBytes, `manifest.assets[${i}].bytes`);
    if (!Number.isInteger(bytes) || !Number.isInteger(maxBytes)) {
      throw new TypeError(`manifest.assets[${i}] byte counts must be integers`);
    }
    if (typeof asset.sha256 !== 'string' || !SHA256_RE.test(asset.sha256)) {
      throw new TypeError(`manifest.assets[${i}].sha256 must be lowercase 64-hex SHA-256`);
    }
    byId.set(id, { id, file: asset.file, bytes, sha256: asset.sha256 });
  }
  if (byId.size !== EXPECTED_ASSET_IDS.length) {
    throw new RangeError(`manifest.assets must contain exactly ${EXPECTED_ASSET_IDS.length} equipment assets`);
  }
  return EXPECTED_ASSET_IDS.map((id) => {
    const found = byId.get(id);
    if (!found) throw new RangeError(`manifest.assets is missing required asset: ${id}`);
    return found;
  });
}

function assertNotR5OrEscalated(level, released, label) {
  if (released !== false) {
    throw new RangeError(`${label}: R5 / released=true is manual owner release only and cannot be claimed`);
  }
  if (level === 'R5') {
    throw new RangeError(`${label}: R5 (Released) is manual owner release only and cannot be claimed`);
  }
  if (level !== 'R0') {
    throw new RangeError(`${label}: illustrative GLB visual assets are capped at R0; got ${String(level)}`);
  }
}

/** Build a deterministic R0 visual-asset readiness report from assets/manifest.json. */
export function buildFabricationReadiness(manifest) {
  const manifestAssets = validateManifestForReadiness(manifest);
  const report = {
    schema: FABRICATION_READINESS_SCHEMA,
    repository: 'bioprinting-workbench',
    projectNature: 'personal-hobby-learning-ai-assisted',
    ceilingLevel: 'R0',
    released: false,
    summary: 'All five Blender GLB bench assets are illustrative scene artwork in arbitrary units; R0 visual-asset ceiling only, not printable, not hardware-calibrated, and not a sterile fluid path.',
    siblings: {
      openPerfusionRigUrl: PERFUSION_RIG_URL,
      openConstructionEquipmentUrl: CONSTRUCTION_EQUIPMENT_URL,
      linkOnly: true,
    },
    assets: manifestAssets.map(asset => ({
      id: asset.id,
      file: asset.file,
      bytes: asset.bytes,
      sha256: asset.sha256,
      level: 'R0',
      released: false,
      printability: ILLUSTRATIVE_PRINTABILITY,
      units: ILLUSTRATIVE_UNITS,
      slicing_applicable: false,
      sterile_fluid_path: false,
      referenceOnlyUrl: PERFUSION_RIG_URL,
      rationale: ASSET_RATIONALES[asset.id],
    })),
  };
  validateFabricationReadiness(report, manifest);
  return report;
}

/** Validate a readiness report against assets/manifest.json and the R0 illustrative ceiling. */
export function validateFabricationReadiness(report, manifest) {
  const manifestAssets = validateManifestForReadiness(manifest);
  const manifestById = new Map(manifestAssets.map(asset => [asset.id, asset]));

  assertAllowedKeys(report, REPORT_KEYS, 'report');
  if (report.schema !== FABRICATION_READINESS_SCHEMA) {
    throw new RangeError(`Unsupported readiness schema: ${String(report.schema)}`);
  }
  if (report.repository !== 'bioprinting-workbench') {
    throw new RangeError(`Unexpected repository: ${String(report.repository)}`);
  }
  if (report.projectNature !== 'personal-hobby-learning-ai-assisted') {
    throw new RangeError(`Unexpected projectNature: ${String(report.projectNature)}`);
  }
  assertNotR5OrEscalated(report.ceilingLevel, report.released, 'report');
  text(report.summary, 500, 'report.summary');

  assertAllowedKeys(report.siblings, SIBLING_KEYS, 'report.siblings');
  if (report.siblings.openPerfusionRigUrl !== PERFUSION_RIG_URL) {
    throw new RangeError('report.siblings.openPerfusionRigUrl must match link-only sibling URL');
  }
  if (report.siblings.openConstructionEquipmentUrl !== CONSTRUCTION_EQUIPMENT_URL) {
    throw new RangeError('report.siblings.openConstructionEquipmentUrl must match link-only sibling URL');
  }
  if (report.siblings.linkOnly !== true) {
    throw new RangeError('report.siblings.linkOnly must be true');
  }

  if (!Array.isArray(report.assets)) throw new TypeError('report.assets must be an array');
  if (report.assets.length !== manifestAssets.length) {
    throw new RangeError(`report.assets must contain ${manifestAssets.length} entries`);
  }

  const seen = new Set();
  for (let i = 0; i < report.assets.length; i++) {
    const entry = report.assets[i];
    const path = `report.assets[${i}]`;
    assertAllowedKeys(entry, ASSET_KEYS, path);
    const id = text(entry.id, 64, `${path}.id`);
    if (seen.has(id)) throw new RangeError(`Duplicate readiness asset id: ${id}`);
    seen.add(id);

    const expected = manifestById.get(id);
    if (!expected) throw new RangeError(`Unknown asset id in readiness report: ${id}`);
    if (entry.file !== expected.file) {
      throw new RangeError(`${id}: file mismatch (${String(entry.file)} !== ${expected.file})`);
    }
    if (entry.bytes !== expected.bytes) {
      throw new RangeError(`${id}: byte size mismatch (${String(entry.bytes)} !== ${expected.bytes})`);
    }
    if (typeof entry.sha256 !== 'string' || !SHA256_RE.test(entry.sha256)) {
      throw new TypeError(`${id}: sha256 must be lowercase 64-hex SHA-256`);
    }
    if (entry.sha256 !== expected.sha256) {
      throw new RangeError(`${id}: sha256 mismatch against manifest (${entry.sha256} !== ${expected.sha256})`);
    }

    assertNotR5OrEscalated(entry.level, entry.released, id);
    if (entry.printability !== ILLUSTRATIVE_PRINTABILITY) {
      throw new RangeError(`${id}: printability must be ${ILLUSTRATIVE_PRINTABILITY}`);
    }
    if (entry.units !== ILLUSTRATIVE_UNITS) {
      throw new RangeError(`${id}: units must be ${ILLUSTRATIVE_UNITS}`);
    }
    if (entry.slicing_applicable !== false) {
      throw new RangeError(`${id}: slicing_applicable must be false for illustrative GLB artwork`);
    }
    if (entry.sterile_fluid_path !== false) {
      throw new RangeError(`${id}: sterile_fluid_path must be false for illustrative GLB artwork`);
    }
    if (entry.referenceOnlyUrl !== PERFUSION_RIG_URL) {
      throw new RangeError(`${id}: referenceOnlyUrl must be ${PERFUSION_RIG_URL}`);
    }
    text(entry.rationale, 500, `${path}.rationale`);
  }
}

/** Deterministically serialize a readiness report with 2-space indent and trailing LF. */
export function serializeFabricationReadiness(report) {
  assertPlainRecord(report, 'report');
  return JSON.stringify(report, null, 2) + '\n';
}
