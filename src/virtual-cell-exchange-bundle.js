// Pure browser-safe ESM builder and structural validator for bioprinting-workbench's
// settlement-007 offline Research Exchange virtual-cell dry-run bundle
// (schema: bioprinting-workbench/research-exchange/1).
//
// Personal hobby and learning project developed with AI assistance. All four companion
// virtual-cell request fixtures (LUNA, CellGemma, Arc State ST, Arc Stack) and the
// surrounding Research Exchange manifest are strictly synthetic dry-run fixtures
// (status: "unsupported-foreign", sourceClass: "synthetic-fixture",
// reviewState: "unreviewed", publicationReviewStatus: "not-approved",
// claimsTissueViability: false, claimsPrintability: false). The offline workbench never
// executes external model weights, never makes network requests, and never substitutes
// foreign model metadata for physics-model arithmetic or wet-lab experiments.
import { sha256Bytes, sha256Canonical } from './model-provenance.js';
import {
  EXCHANGE_SCHEMA,
  emptyExchangeState,
  exportResearchBundle,
  previewResearchImport,
  validateResearchBundle,
  verifyArtifactFiles,
} from './research-exchange.js';
import {
  canonicalSettlementJson,
  canonicalSettlementJsonBytes,
} from './settlement-contribution.js';

export const VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR = 'examples/settlement-007/virtual-cell-exchange';
export const VIRTUAL_CELL_EXCHANGE_BUNDLE_PATH =
  'examples/settlement-007/virtual-cell-exchange/bundle.json';
export const VIRTUAL_CELL_EXCHANGE_BUNDLE_ID = 'settlement-007-virtual-cell-dry-run';
export const VIRTUAL_CELL_EXCHANGE_CREATED_AT = '2026-12-03T00:00:00Z';
export const VIRTUAL_CELL_EXCHANGE_PRODUCER_VERSION = '0.25.0-dev';

const FORBIDDEN_HOST_PREFIX = ['', 'workspace', ''].join('/');
const FORBIDDEN_HOST_EXACT = ['', 'workspace'].join('/');
const IDENTIFIER_RE = /^[A-Za-z0-9_.:-]{1,128}$/;
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
const GENE_SYMBOL_RE = /^[A-Z0-9][A-Z0-9._-]{0,31}$/;

/** Explicit epistemic and exchange boundaries enforced across all settlement-007
 * virtual-cell dry-run artifacts and Research Exchange bundles. */
export const VIRTUAL_CELL_EXCHANGE_BOUNDARIES = Object.freeze({
  schema: EXCHANGE_SCHEMA,
  scenarioId: 'settlement-007',
  repo: 'bioprinting-workbench',
  zoneId: 'bio-lab',
  status: 'unsupported-foreign',
  sourceClass: 'synthetic-fixture',
  reviewState: 'unreviewed',
  publicationReviewStatus: 'not-approved',
  evidenceDepth: 'in_silico_or_synthetic_only',
  adapterStatus: 'offline_dry_run_fixture',
  claimsTissueViability: false,
  claimsPrintability: false,
  claimsBiologicalCalibration: false,
  claimsWetLabProtocol: false,
  wetLabValidationRequired: true,
  clinicalOrTherapeuticAuthorized: false,
  disclaimer:
    'Synthetic offline Research Exchange dry-run bundle (bioprinting-workbench/research-exchange/1). ' +
    'All foreign virtual-cell runs stay status=unsupported-foreign, all evidence stays ' +
    'sourceClass=synthetic-fixture and reviewState=unreviewed, and publicationReviewStatus stays ' +
    'not-approved. Claims zero tissue viability (claimsTissueViability=false), zero printability ' +
    '(claimsPrintability=false), and zero biological calibration.',
});

export const VIRTUAL_CELL_FIXTURE_SPECS = Object.freeze([
  Object.freeze({
    adapterId: 'luna',
    modelFamily: 'luna',
    modelId: 'luna-epfl',
    schemaVersion: 'luna-spatial-request/1',
    artifactId: 'art-luna-vascularized-construct-3d',
    modelRunId: 'run-luna-vascularized-construct-3d',
    evidenceId: 'ev-luna-spatial-dry-run',
    queryPlanId: 'vc-hyp-spatial-q1',
    filename: 'luna-vascularized-construct-3d.json',
    repoRelPath: `${VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR}/luna-vascularized-construct-3d.json`,
    modality: '2D/3D spatial tissue architecture reconstruction prior (offline dry-run fixture)',
    modelRunNote:
      'retained as foreign metadata; offline dry-run fixture luna-spatial-request/1 only; ' +
      'not executed here; claimsTissueViability=false; claimsPrintability=false',
    evidenceStatement:
      'Synthetic offline LUNA 3D spatial-prior request fixture (luna-spatial-request/1) paired ' +
      'with bioprinting-workbench Krogh-cylinder spacing hypotheses; strictly ' +
      'in_silico_or_synthetic_only with claimsTissueViability=false and claimsPrintability=false.',
    hookNotes:
      'Offline dry-run luna-spatial-request/1 fixture packaged in ' +
      'examples/settlement-007/virtual-cell-exchange/bundle.json ' +
      '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
      'sourceClass=synthetic-fixture, reviewState=unreviewed, publicationReviewStatus=not-approved, ' +
      'claimsTissueViability=false, claimsPrintability=false). Never elevates empirical E1-E4 links.',
    payload: Object.freeze({
      schema_version: 'luna-spatial-request/1',
      request_id: 'luna-vascularized-construct-3d-v1',
      model: 'luna-epfl',
      adata_reference: 'synthetic_vascularized_construct_dissociated_scrna_placeholder.h5ad',
      dimensions: 3,
      diffusion_steps: 200,
      roi_cell_budget: 4000,
      spatial_prior_reference:
        'vascularized_hydrogel_channel_and_parenchymal_MERFISH_prior_placeholder',
      tissue_compartments: Object.freeze([
        'perfused_channel_lumen_endothelium',
        'perivascular_100um_diffusion_zone',
        'interstitial_hydrogel_matrix_parenchyma',
        'distal_diffusion_boundary_zone',
      ]),
      cell_context: Object.freeze({
        species: 'Homo sapiens',
        tissue: 'synthetic_vascularized_hydrogel_construct_model',
        cell_type: 'endothelial_and_parenchymal_coculture_placeholder',
        donor_or_line_id: 'synthetic-bioprinting-workbench-krogh-slab-construct-v1',
      }),
      negative_control_panel: Object.freeze([
        'spatial_coordinate_permutation_null_control',
        'held_out_physical_MERFISH_or_Visium_microvascular_section_neighborhood_recovery_check',
        'krogh_cylinder_100_200um_mass_transport_non_substitution_rule_generative_3D_coordinates_never_establish_viability_or_printability',
      ]),
      seed: 42,
      target_repo: 'bioprinting-workbench',
      notes:
        'Synthetic in_silico_or_synthetic_only LUNA 3D spatial prior dry-run fixture for ' +
        'bioprinting-workbench construct-layout hypothesis exchange ' +
        '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
        'publicationReviewStatus=not-approved). Claims zero tissue viability ' +
        '(claimsTissueViability=false), zero printability (claimsPrintability=false), and zero ' +
        'biological calibration. Verify EPFL LUNA checkpoint license card before any live run.',
    }),
  }),
  Object.freeze({
    adapterId: 'cellgemma',
    modelFamily: 'cellgemma',
    modelId: 'google/cellgemma-e4b',
    schemaVersion: 'cellgemma-perturbation-request/1',
    artifactId: 'art-cellgemma-scaffold-stress-screen',
    modelRunId: 'run-cellgemma-scaffold-stress-screen',
    evidenceId: 'ev-cellgemma-stress-dry-run',
    queryPlanId: 'vc-hyp-stress-q1',
    filename: 'cellgemma-scaffold-stress-screen.json',
    repoRelPath: `${VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR}/cellgemma-scaffold-stress-screen.json`,
    modality: 'single-cell perturbation and residual-DEG screening (offline dry-run fixture)',
    modelRunNote:
      'retained as foreign metadata; offline dry-run fixture cellgemma-perturbation-request/1 only; ' +
      'not executed here; claimsTissueViability=false; claimsPrintability=false',
    evidenceStatement:
      'Synthetic offline CellGemma perturbation request fixture (cellgemma-perturbation-request/1) ' +
      'for scaffold extrusion-shear and oxygen-gradient stress hypotheses; strictly ' +
      'in_silico_or_synthetic_only with claimsTissueViability=false and claimsPrintability=false.',
    hookNotes:
      'Offline dry-run cellgemma-perturbation-request/1 fixture packaged in ' +
      'examples/settlement-007/virtual-cell-exchange/bundle.json ' +
      '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
      'sourceClass=synthetic-fixture, reviewState=unreviewed, publicationReviewStatus=not-approved, ' +
      'claimsTissueViability=false, claimsPrintability=false). Never elevates empirical E1-E4 links.',
    payload: Object.freeze({
      schema_version: 'cellgemma-perturbation-request/1',
      request_id: 'cellgemma-scaffold-stress-screen-v1',
      model: 'google/cellgemma-e4b',
      perturbation_type: 'small_molecule',
      perturbation_label: 'synthetic_scaffold_culture_stress_comparator_01',
      dose_or_condition:
        'Exploratory synthetic nozzle-shear and oxygen-gradient stress comparator vs static unperturbed baseline',
      cell_context: Object.freeze({
        species: 'Homo sapiens',
        tissue: 'synthetic_printed_hydrogel_scaffold_context',
        cell_type: 'primary_human_dermal_fibroblast_and_endothelial_comparator',
        donor_or_line_id: 'synthetic-bioprinting-workbench-sturm2019-culture-panel-v1',
      }),
      genes: Object.freeze([
        'CDKN1A',
        'CDKN2A',
        'COL1A1',
        'HIF1A',
        'IL6',
        'KDR',
        'MKI67',
        'PECAM1',
        'TP53',
        'VEGFA',
        'VIM',
        'YAP1',
      ]),
      decoder_dataset: 'synthetic_bioprinting_scaffold_stress_expression_decoder_placeholder',
      negative_control_panel: Object.freeze([
        'unperturbed_vehicle_and_low_shear_static_hydrogel_control',
        'non_senescent_inflammatory_IL6_specificity_control_separating_acute_stress_from_replicative_senescence',
        'donor_held_out_cross_validation_guard_preventing_single_line_fibroblast_leakage',
        'bioprinting_non_substitution_rule_in_silico_scores_never_claim_tissue_viability_or_printability',
      ]),
      target_repo: 'bioprinting-workbench',
      notes:
        'Synthetic in_silico_or_synthetic_only CellGemma dry-run perturbation fixture exchanged via ' +
        'bioprinting-workbench/research-exchange/1 as unsupported-foreign metadata ' +
        '(publicationReviewStatus=not-approved). Anchored to bioprinting-workbench oxygen-diffusion, ' +
        'nozzle-shear, and fibroblast/hPSC culture-stress hypotheses; claimsTissueViability=false ' +
        'and claimsPrintability=false.',
    }),
  }),
  Object.freeze({
    adapterId: 'arc-state-st',
    modelFamily: 'arc-state-st',
    modelId: 'arc-state-st',
    schemaVersion: 'arc-state-st-request/1',
    artifactId: 'art-arc-state-st-construct-niche',
    modelRunId: 'run-arc-state-st-construct-niche',
    evidenceId: 'ev-arc-state-st-niche-dry-run',
    queryPlanId: 'vc-hyp-stress-q1',
    filename: 'arc-state-st-construct-niche.json',
    repoRelPath: `${VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR}/arc-state-st-construct-niche.json`,
    modality: 'cell-set perturbation state-transition modeling (offline dry-run fixture)',
    modelRunNote:
      'retained as foreign metadata; offline dry-run fixture arc-state-st-request/1 only; ' +
      'not executed here; claimsTissueViability=false; claimsPrintability=false',
    evidenceStatement:
      'Synthetic offline Arc State ST state-transition request fixture (arc-state-st-request/1) ' +
      'for construct-niche extrusion and diffusion-limit comparisons; strictly ' +
      'in_silico_or_synthetic_only with claimsTissueViability=false and claimsPrintability=false.',
    hookNotes:
      'Offline dry-run arc-state-st-request/1 fixture packaged in ' +
      'examples/settlement-007/virtual-cell-exchange/bundle.json ' +
      '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
      'sourceClass=synthetic-fixture, reviewState=unreviewed, publicationReviewStatus=not-approved, ' +
      'claimsTissueViability=false, claimsPrintability=false). Never elevates empirical E1-E4 links.',
    payload: Object.freeze({
      schema_version: 'arc-state-st-request/1',
      request_id: 'arc-state-st-construct-niche-v1',
      model: 'arc-state-st',
      adata_reference: 'synthetic_printed_construct_niche_hvg_placeholder.h5ad',
      embed_key: 'X_hvg',
      num_hvgs: 2000,
      batch_key: 'print_batch_id',
      perturbation_key: 'construct_condition',
      control_label: 'static_normoxic_vehicle_ctrl',
      perturbations: Object.freeze([
        'high_wall_shear_extrusion_hypothesis',
        'krogh_hypoxic_core_gradient_hypothesis',
        'vascular_channel_perfused_comparator',
        'static_normoxic_vehicle_ctrl',
      ]),
      checkpoint: 'arcinstitute/ST-Tahoe',
      cell_context: Object.freeze({
        species: 'Homo sapiens',
        tissue: 'synthetic_vascularized_bioprinted_construct',
        cell_type: 'fibroblast_and_endothelial_coculture_placeholder',
        donor_or_line_id: 'synthetic-bioprinting-workbench-construct-niche-3-batches-v1',
      }),
      negative_control_panel: Object.freeze([
        'static_normoxic_vehicle_ctrl_unperturbed_cell_set_baseline',
        'linear_PCA_and_HVG_mean_shift_baseline_on_identical_donor_splits',
        'held_out_primary_donor_split_verifying_generalization_beyond_cancer_cell_lines',
        'bioprinting_non_substitution_rule_state_transitions_never_claim_tissue_viability_or_printability',
      ]),
      target_repo: 'bioprinting-workbench',
      notes:
        'Synthetic in_silico_or_synthetic_only Arc State ST (state tx) dry-run transition fixture ' +
        'for bioprinting-workbench construct-niche hypothesis exchange ' +
        '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
        'publicationReviewStatus=not-approved). Claims zero tissue viability ' +
        '(claimsTissueViability=false) and zero printability (claimsPrintability=false). ' +
        'Arc Research Institute Non-Commercial License review required before downloading weights or calling endpoints.',
    }),
  }),
  Object.freeze({
    adapterId: 'arc-stack',
    modelFamily: 'arc-stack',
    modelId: 'arc-stack',
    schemaVersion: 'arc-stack-request/1',
    artifactId: 'art-arc-stack-construct-context',
    modelRunId: 'run-arc-stack-construct-context',
    evidenceId: 'ev-arc-stack-context-dry-run',
    queryPlanId: 'vc-hyp-spatial-q1',
    filename: 'arc-stack-construct-context.json',
    repoRelPath: `${VIRTUAL_CELL_EXCHANGE_BUNDLE_DIR}/arc-stack-construct-context.json`,
    modality: 'tabular multi-context virtual-cell in-context screening (offline dry-run fixture)',
    modelRunNote:
      'retained as foreign metadata; offline dry-run fixture arc-stack-request/1 only; ' +
      'not executed here; claimsTissueViability=false; claimsPrintability=false',
    evidenceStatement:
      'Synthetic offline Arc Stack in-context request fixture (arc-stack-request/1) comparing ' +
      'perfused-channel reference cells against unperfused thick-slab query cells; strictly ' +
      'in_silico_or_synthetic_only with claimsTissueViability=false and claimsPrintability=false.',
    hookNotes:
      'Offline dry-run arc-stack-request/1 fixture packaged in ' +
      'examples/settlement-007/virtual-cell-exchange/bundle.json ' +
      '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
      'sourceClass=synthetic-fixture, reviewState=unreviewed, publicationReviewStatus=not-approved, ' +
      'claimsTissueViability=false, claimsPrintability=false). Never elevates empirical E1-E4 links.',
    payload: Object.freeze({
      schema_version: 'arc-stack-request/1',
      request_id: 'arc-stack-construct-context-v1',
      model: 'arc-stack',
      checkpoint: 'arcinstitute/Stack-Large-Aligned',
      context_cells_spec: Object.freeze({
        reference_dataset: 'synthetic_bioprinting_construct_context_counts_placeholder',
        donor_id: 'synthetic_donor_A_perfused_reference',
        perturbation: 'perfused_channel_normoxic_reference',
        cell_count: 256,
        cell_type: 'vascular_endothelial_and_stromal_coculture',
      }),
      query_cells_spec: Object.freeze({
        reference_dataset: 'synthetic_bioprinting_construct_context_counts_placeholder',
        donor_id: 'synthetic_donor_B_heldout_query',
        perturbation: 'unperfused_thick_slab_diffusion_limit_query',
        cell_count: 128,
        cell_type: 'vascular_endothelial_and_stromal_coculture',
      }),
      gene_panel: Object.freeze([
        'CDKN1A',
        'CDKN2A',
        'COL1A1',
        'HIF1A',
        'KDR',
        'MKI67',
        'PECAM1',
        'TP53',
        'VEGFA',
        'VIM',
        'YAP1',
      ]),
      cell_context: Object.freeze({
        species: 'Homo sapiens',
        tissue: 'synthetic_vascularized_bioprinted_construct',
        cell_type: 'vascular_endothelial_and_stromal_coculture',
        donor_or_line_id: 'synthetic-bioprinting-workbench-multi-donor-context-v1',
      }),
      negative_control_panel: Object.freeze([
        'label_shuffled_in_context_prompt_null_test_verifying_genuine_conditioning',
        'donor_grouped_out_of_distribution_holdout_distinguishing_clones_from_independent_donors',
        'pseudobulk_donor_level_regression_baseline_comparator',
        'bioprinting_non_substitution_rule_in_context_outputs_never_claim_tissue_viability_or_printability',
      ]),
      target_repo: 'bioprinting-workbench',
      notes:
        'Synthetic in_silico_or_synthetic_only Arc Stack tabular zero-shot in-context dry-run ' +
        'fixture for bioprinting-workbench construct-context hypothesis exchange ' +
        '(bioprinting-workbench/research-exchange/1, status=unsupported-foreign, ' +
        'publicationReviewStatus=not-approved). Claims zero tissue viability ' +
        '(claimsTissueViability=false) and zero printability (claimsPrintability=false). ' +
        'Arc Non-Commercial License review required.',
    }),
  }),
]);

function isPlainObject(value) {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  );
}

function assertNoHostPaths(obj, path = 'payload') {
  if (typeof obj === 'string') {
    if (obj.includes(FORBIDDEN_HOST_PREFIX) || obj.trim() === FORBIDDEN_HOST_EXACT) {
      throw new RangeError(`${path} must not contain host workspace paths`);
    }
  } else if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) assertNoHostPaths(obj[i], `${path}[${i}]`);
  } else if (isPlainObject(obj)) {
    for (const [key, value] of Object.entries(obj)) {
      if (key.includes(FORBIDDEN_HOST_PREFIX) || key.trim() === FORBIDDEN_HOST_EXACT) {
        throw new RangeError(`${path}.${key} key must not contain host workspace paths`);
      }
      assertNoHostPaths(value, `${path}.${key}`);
    }
  }
}

function assertExactKeys(obj, required, optional, label) {
  if (!isPlainObject(obj)) throw new TypeError(`${label} must be a plain object`);
  const keys = Object.keys(obj);
  const reqSet = new Set(required);
  const allowedSet = new Set([...required, ...optional]);
  for (const key of reqSet) {
    if (!Object.hasOwn(obj, key)) throw new RangeError(`${label} missing required field ${key}`);
  }
  for (const key of keys) {
    if (!allowedSet.has(key)) throw new TypeError(`${label} contains unsupported field ${key}`);
  }
}

function assertBoundedStr(value, maxLen, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLen) {
    throw new TypeError(`${label} must be a non-empty string (max ${maxLen})`);
  }
}

function assertCellContext(ctx, label = 'cell_context') {
  assertExactKeys(ctx, ['species', 'tissue', 'cell_type', 'donor_or_line_id'], [], label);
  for (const k of ['species', 'tissue', 'cell_type', 'donor_or_line_id']) {
    assertBoundedStr(ctx[k], 256, `${label}.${k}`);
  }
}

function assertUniqueStrings(list, minLen, maxLen, maxItemLen, label) {
  if (!Array.isArray(list) || list.length < minLen || list.length > maxLen) {
    throw new RangeError(`${label} must contain ${minLen}..${maxLen} entries`);
  }
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    assertBoundedStr(list[i], maxItemLen, `${label}[${i}]`);
    const item = list[i].trim();
    if (seen.has(item)) throw new RangeError(`${label} contains duplicate entry ${item}`);
    seen.add(item);
  }
}

function assertGenes(list, label) {
  assertUniqueStrings(list, 1, 20000, 32, label);
  for (let i = 0; i < list.length; i++) {
    if (!GENE_SYMBOL_RE.test(list[i]) || !/[A-Z]/.test(list[i])) {
      throw new RangeError(`${label}[${i}] must be a valid uppercase human gene symbol`);
    }
  }
}

/** Browser-safe structural validator mirroring regen-workbench's request schemas for
 * luna, cellgemma, arc-state-st, and arc-stack dry-run fixtures. */
export function validateVirtualCellFixturePayload(adapterId, payload) {
  assertNoHostPaths(payload, `${adapterId}.request`);
  if (!isPlainObject(payload)) throw new TypeError(`${adapterId} request must be a plain object`);
  assertBoundedStr(payload.request_id, 128, 'request_id');
  if (!IDENTIFIER_RE.test(payload.request_id)) throw new RangeError('request_id must be ASCII identifier');
  assertBoundedStr(payload.target_repo, 128, 'target_repo');
  if (!REPO_RE.test(payload.target_repo)) throw new RangeError('target_repo invalid');
  assertUniqueStrings(payload.negative_control_panel, 1, 64, 512, 'negative_control_panel');

  if (adapterId === 'luna') {
    assertExactKeys(
      payload,
      [
        'schema_version', 'request_id', 'model', 'adata_reference', 'dimensions',
        'diffusion_steps', 'roi_cell_budget', 'spatial_prior_reference',
        'tissue_compartments', 'cell_context', 'negative_control_panel', 'target_repo',
      ],
      ['seed', 'notes'],
      'luna',
    );
    if (payload.schema_version !== 'luna-spatial-request/1') throw new RangeError('Invalid luna schema_version');
    if (payload.model !== 'luna-epfl') throw new RangeError('Invalid luna model');
    if (!Number.isInteger(payload.dimensions) || (payload.dimensions !== 2 && payload.dimensions !== 3)) {
      throw new RangeError('luna dimensions must be 2 or 3');
    }
    if (!Number.isInteger(payload.diffusion_steps) || payload.diffusion_steps < 10 || payload.diffusion_steps > 2000) {
      throw new RangeError('luna diffusion_steps out of bounds');
    }
    if (!Number.isInteger(payload.roi_cell_budget) || payload.roi_cell_budget < 10 || payload.roi_cell_budget > 50000) {
      throw new RangeError('luna roi_cell_budget out of bounds');
    }
    assertUniqueStrings(payload.tissue_compartments, 1, 64, 128, 'tissue_compartments');
    assertCellContext(payload.cell_context);
  } else if (adapterId === 'cellgemma') {
    assertExactKeys(
      payload,
      [
        'schema_version', 'request_id', 'model', 'perturbation_type', 'perturbation_label',
        'cell_context', 'genes', 'decoder_dataset', 'negative_control_panel', 'target_repo',
      ],
      ['dose_or_condition', 'notes'],
      'cellgemma',
    );
    if (payload.schema_version !== 'cellgemma-perturbation-request/1') {
      throw new RangeError('Invalid cellgemma schema_version');
    }
    if (payload.model !== 'google/cellgemma-e4b') throw new RangeError('Invalid cellgemma model');
    if (!['small_molecule', 'crispr_ko', 'crispr_a', 'cytokine', 'clinical_treatment'].includes(payload.perturbation_type)) {
      throw new RangeError('Invalid cellgemma perturbation_type');
    }
    assertCellContext(payload.cell_context);
    assertGenes(payload.genes, 'genes');
  } else if (adapterId === 'arc-state-st') {
    assertExactKeys(
      payload,
      [
        'schema_version', 'request_id', 'model', 'adata_reference', 'embed_key', 'num_hvgs',
        'batch_key', 'perturbation_key', 'control_label', 'perturbations',
        'cell_context', 'negative_control_panel', 'target_repo',
      ],
      ['checkpoint', 'notes'],
      'arc-state-st',
    );
    if (payload.schema_version !== 'arc-state-st-request/1') {
      throw new RangeError('Invalid arc-state-st schema_version');
    }
    if (payload.model !== 'arc-state-st') throw new RangeError('Invalid arc-state-st model');
    if (!Number.isInteger(payload.num_hvgs) || payload.num_hvgs < 1 || payload.num_hvgs > 20000) {
      throw new RangeError('arc-state-st num_hvgs out of bounds');
    }
    assertUniqueStrings(payload.perturbations, 1, 256, 128, 'perturbations');
    assertCellContext(payload.cell_context);
  } else if (adapterId === 'arc-stack') {
    assertExactKeys(
      payload,
      [
        'schema_version', 'request_id', 'model', 'context_cells_spec', 'query_cells_spec',
        'gene_panel', 'negative_control_panel', 'target_repo',
      ],
      ['checkpoint', 'cell_context', 'notes'],
      'arc-stack',
    );
    if (payload.schema_version !== 'arc-stack-request/1') {
      throw new RangeError('Invalid arc-stack schema_version');
    }
    if (payload.model !== 'arc-stack') throw new RangeError('Invalid arc-stack model');
    for (const key of ['context_cells_spec', 'query_cells_spec']) {
      const spec = payload[key];
      assertExactKeys(spec, ['reference_dataset', 'donor_id', 'perturbation', 'cell_count'], ['cell_type', 'notes'], key);
      if (!Number.isInteger(spec.cell_count) || spec.cell_count < 1 || spec.cell_count > 100000) {
        throw new RangeError(`${key}.cell_count out of bounds`);
      }
    }
    assertGenes(payload.gene_panel, 'gene_panel');
    if (Object.hasOwn(payload, 'cell_context')) assertCellContext(payload.cell_context);
  } else {
    throw new RangeError(`Unsupported bioprinting-workbench virtual-cell adapterId: ${adapterId}`);
  }
  return structuredClone(payload);
}

/** Return deep clones of the four virtual-cell dry-run fixture specifications. */
export function getVirtualCellFixturePayloads() {
  return VIRTUAL_CELL_FIXTURE_SPECS.map(spec => ({
    adapterId: spec.adapterId,
    modelFamily: spec.modelFamily,
    modelId: spec.modelId,
    schemaVersion: spec.schemaVersion,
    artifactId: spec.artifactId,
    modelRunId: spec.modelRunId,
    evidenceId: spec.evidenceId,
    filename: spec.filename,
    repoRelPath: spec.repoRelPath,
    modality: spec.modality,
    hookNotes: spec.hookNotes,
    payload: validateVirtualCellFixturePayload(spec.adapterId, spec.payload),
  }));
}

/** Build, cryptographically hash, and verify bioprinting-workbench's settlement-007
 * Research Exchange virtual-cell dry-run bundle and companion fixture files.
 * Pure browser-safe async ESM using Web Crypto (zero node:* imports). */
export async function buildVirtualCellExchangeBundle({
  bundleId = VIRTUAL_CELL_EXCHANGE_BUNDLE_ID,
  createdAt = VIRTUAL_CELL_EXCHANGE_CREATED_AT,
  version = VIRTUAL_CELL_EXCHANGE_PRODUCER_VERSION,
} = {}) {
  const hypotheses = [
    {
      id: 'vc-hyp-spatial-vascular-spacing',
      revision: 1,
      title: 'Synthetic spatial-prior vs Krogh-cylinder spacing comparison for vascularized constructs',
      question:
        'Do offline 3D spatial reconstruction priors (LUNA) and multi-context cell representations (Arc Stack) align with or diverge from the synthetic 100-200 micrometer Krogh oxygen-diffusion spacing band?',
      scope:
        'Offline dry-run Research Exchange hypothesis framing only; spans synthetic vascularized hydrogel geometry and unexecuted foreign model request specifications.',
      claimBoundary:
        'Strictly in_silico_or_synthetic_only dry-run fixture metadata. claimsTissueViability=false, claimsPrintability=false, publicationReviewStatus=not-approved. No biological calibration, vascular patency, or wet-lab protocol is claimed.',
      status: 'draft',
      system: 'Synthetic vascularized bioprinted hydrogel construct (Krogh-cylinder and 3D box reference)',
      mechanism:
        'Illustrative comparison between diffusive oxygen-supply length scales in src/vascular-supply.js and exploratory spatial/in-context virtual-cell request specifications.',
      alternatives: [
        {
          id: 'transport-geometry-dominant',
          prediction:
            'Channel spacing and radius constraints from Krogh-cylinder geometry dominate spatial stress zoning regardless of generative coordinate priors.',
          falsifier:
            'Measured physical MERFISH/Visium vascularized construct sections show spatial stress distributions uncorrelated with radial channel distance.',
        },
        {
          id: 'spatial-prior-domain-mismatch',
          prediction:
            'Generative spatial priors trained on native tissues fail permutation or held-out synthetic construct recovery checks when extrapolated to printed hydrogels.',
          falsifier:
            'Held-out physical bioprinted construct spatial transcriptomics matches LUNA 3D neighborhood recovery above linear and permutation baselines.',
        },
      ],
      predictions: [
        'Offline fixture validation succeeds without executing weights or modifying native oxygen-diffusion outputs.',
        'Any future wet-lab validation must outperform spatial-coordinate permutation and linear baselines.',
      ],
      falsifiers: [
        'Held-out physical MERFISH or Visium sections of perfused constructs contradict synthetic compartment zoning.',
        'Foreign model request fixtures fail schema validation or negative-control specification checks.',
      ],
      confounders: [
        'Native tissue training priors differ structurally and mechanically from extruded hydrogel lattices.',
        'Dissociated scRNA-seq reference placeholders omit mechanical shear and crosslinking gradients.',
      ],
      missingMeasurements: [
        'Direct spatially resolved oxygen tension and transcriptomics in perfused bioprinted constructs across independent human donors.',
      ],
      modelIds: ['vascular-supply', 'slab-oxygen', 'box-oxygen'],
      supportingEvidenceIds: [],
      contradictingEvidenceIds: [],
      queryPlanIds: ['vc-hyp-spatial-q1'],
      parentHypothesisIds: [],
      authorship: {
        createdBy: 'agent',
        method: 'deterministic settlement-007 Research Exchange dry-run fixture builder',
        reviewedBy: null,
      },
      reviewStatus: 'unreviewed',
    },
    {
      id: 'vc-hyp-scaffold-stress-perturbation',
      revision: 1,
      title: 'Synthetic nozzle-shear and culture-stress perturbation triage (CellGemma and Arc State ST)',
      question:
        'Can offline perturbation request specifications for CellGemma and Arc State ST separate acute extrusion/hypoxia stress markers from replicative senescence and TP53 culture-selection trajectories?',
      scope:
        'Offline dry-run Research Exchange hypothesis framing only; links src/nozzle-shear.js and src/cell-evidence.js boundaries to unexecuted virtual-cell request fixtures.',
      claimBoundary:
        'Strictly in_silico_or_synthetic_only dry-run fixture metadata. claimsTissueViability=false, claimsPrintability=false, publicationReviewStatus=not-approved. No biological viability, cell survival, or clinical readiness is claimed.',
      status: 'draft',
      system: 'Synthetic extrusion-printed human dermal fibroblast and endothelial coculture scaffold',
      mechanism:
        'Illustrative separation of wall-shear mechanotransduction (YAP1), hypoxia response (HIF1A/VEGFA), acute inflammation (IL6), and senescence/selection markers (CDKN1A/CDKN2A/TP53).',
      alternatives: [
        {
          id: 'acute-stress-confounds-senescence',
          prediction:
            'Acute extrusion shear and oxygen gradients induce inflammatory/stress genes (IL6, HIF1A) that overlap senescence signatures without true replicative arrest.',
          falsifier:
            'Matched low-shear static controls and non-senescent inflammatory comparators show complete transcriptional separation from replicative-senescence markers.',
        },
        {
          id: 'cancer-cell-line-shift',
          prediction:
            'Perturbation models pretrained primarily on transformed cell lines fail to rank primary human fibroblast scaffold-stress responses above linear HVG baselines.',
          falsifier:
            'Donor-held-out primary human fibroblast assays show virtual-cell transition scores outperforming linear PCA/HVG baselines across independent donors.',
        },
      ],
      predictions: [
        'Negative-control panels explicitly require static low-shear controls, inflammatory specificity controls, and donor-held-out splits.',
      ],
      falsifiers: [
        'Primary human donor wet-lab extrusion assays contradict predicted stress-vs-senescence marker partitioning.',
      ],
      confounders: [
        'Single-donor fibroblast culture passage number and hydrogel stiffness confound shear response.',
        'Pretraining domain shift between transformed cell lines and primary human scaffold cultures.',
      ],
      missingMeasurements: [
        'Multi-donor primary human scRNA-seq across calibrated nozzle wall-shear stress bands with matched static controls.',
      ],
      modelIds: ['nozzle-shear', 'slab-oxygen'],
      supportingEvidenceIds: [],
      contradictingEvidenceIds: [],
      queryPlanIds: ['vc-hyp-stress-q1'],
      parentHypothesisIds: ['vc-hyp-spatial-vascular-spacing'],
      authorship: {
        createdBy: 'agent',
        method: 'deterministic settlement-007 Research Exchange dry-run fixture builder',
        reviewedBy: null,
      },
      reviewStatus: 'unreviewed',
    },
  ];

  const queries = [
    {
      id: 'vc-hyp-spatial-q1',
      hypothesisId: 'vc-hyp-spatial-vascular-spacing',
      query: 'vascularized bioprinted hydrogel spatial transcriptomics Krogh oxygen diffusion boundary',
      providerIds: ['pubmed', 'europe-pmc'],
      limit: 5,
      purpose:
        'Locate published primary spatial-transcriptomics and microvascular diffusion benchmarks that could falsify synthetic construct-zoning priors.',
      disclosure:
        'Local dry-run query plan only; no network search is executed by bioprinting-workbench and all leads remain unreviewed.',
      executionStatus: 'planned',
    },
    {
      id: 'vc-hyp-stress-q1',
      hypothesisId: 'vc-hyp-scaffold-stress-perturbation',
      query: 'extrusion bioprinting nozzle shear stress primary human dermal fibroblast scRNA-seq senescence',
      providerIds: ['pubmed', 'europe-pmc'],
      limit: 5,
      purpose:
        'Locate published primary fibroblast extrusion-shear and culture-stress datasets to anchor wet-lab negative controls.',
      disclosure:
        'Local dry-run query plan only; no network search is executed by bioprinting-workbench and all leads remain unreviewed.',
      executionStatus: 'planned',
    },
  ];

  const artifacts = [];
  const artifactDescriptors = [];
  const modelRuns = [];
  const evidence = [];

  for (const spec of VIRTUAL_CELL_FIXTURE_SPECS) {
    const validatedPayload = validateVirtualCellFixturePayload(spec.adapterId, spec.payload);
    const text = canonicalSettlementJson(validatedPayload);
    const bytes = canonicalSettlementJsonBytes(validatedPayload);
    const sha256 = await sha256Bytes(bytes);

    modelRuns.push({
      id: spec.modelRunId,
      modelId: spec.modelId,
      status: 'unsupported-foreign',
      note: spec.modelRunNote,
      queryPlanId: spec.queryPlanId,
      deskRunId: null,
    });

    evidence.push({
      id: spec.evidenceId,
      statement: spec.evidenceStatement,
      sourceClass: 'synthetic-fixture',
      reviewState: 'unreviewed',
      locator: spec.repoRelPath,
      sourceId: null,
    });

    artifactDescriptors.push({
      id: spec.artifactId,
      filename: spec.filename,
      mediaType: 'application/json',
      bytes: bytes.length,
      sha256,
      provenance: {
        modelRunIds: [spec.modelRunId],
        evidenceIds: [spec.evidenceId],
        producer: `bioprinting-workbench settlement-007 (${spec.schemaVersion} dry-run fixture)`,
      },
    });

    artifacts.push({
      id: spec.artifactId,
      adapterId: spec.adapterId,
      modelFamily: spec.modelFamily,
      modelId: spec.modelId,
      schemaVersion: spec.schemaVersion,
      filename: spec.filename,
      repoRelPath: spec.repoRelPath,
      payload: validatedPayload,
      text,
      bytes,
      byteLength: bytes.length,
      sha256,
    });
  }

  const bundle = exportResearchBundle(
    {
      hypotheses,
      queries,
      modelRuns,
      evidence,
      artifacts: artifactDescriptors,
    },
    {
      bundleId,
      createdAt,
      producer: {
        application: 'bioprinting-workbench',
        version,
        executedBy: 'agent',
      },
      sourceRevision: {
        commit: null,
        dirty: false,
        implementationSha256: null,
      },
      privacyClassification: 'selected-for-exchange',
    },
  );

  const validatedBundle = validateResearchBundle(bundle);
  const verification = await verifyArtifactFiles(
    validatedBundle,
    artifacts.map(item => ({ filename: item.filename, bytes: item.bytes })),
  );
  if (verification.verified.length !== artifacts.length || verification.failed.length !== 0) {
    throw new RangeError(
      `Virtual-cell exchange bundle artifact verification failed: ${JSON.stringify(verification)}`,
    );
  }

  const preview = await previewResearchImport(validatedBundle, emptyExchangeState());
  if (preview.conflicts.length !== 0 || preview.blockedReasons.length !== 0) {
    throw new RangeError(
      `Virtual-cell exchange bundle preview failed on empty state: ${JSON.stringify(preview)}`,
    );
  }

  const bundleText = canonicalSettlementJson(validatedBundle);
  const bundleBytes = canonicalSettlementJsonBytes(validatedBundle);
  const bundleSha256 = await sha256Bytes(bundleBytes);
  const canonicalBundleSha256 = await sha256Canonical(validatedBundle);

  return {
    bundle: validatedBundle,
    bundleText,
    bundleBytes,
    bundleByteLength: bundleBytes.length,
    bundleSha256,
    canonicalBundleSha256,
    artifacts,
    verification,
    preview,
    boundaries: structuredClone(VIRTUAL_CELL_EXCHANGE_BOUNDARIES),
  };
}
