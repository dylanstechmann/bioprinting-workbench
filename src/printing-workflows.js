// Explicit separation of scaffold-first seeding vs. cell-laden bioink printing workflows.
// Pure browser ESM (zero Node APIs, zero mutation of src/model.js or src/scenario.js).
// Educational/conceptual workflow framing only: never a bioprinter program or lab protocol.
import { finite } from './validation.js';

export const PRINTING_WORKFLOW_SCHEMA = 'bioprinting-workbench/printing-workflow/1';
export const PRINTING_WORKFLOW_IDS = Object.freeze(['scaffold-first', 'cell-laden']);

export const PRINTING_WORKFLOWS = Object.freeze([
  Object.freeze({
    id: 'scaffold-first',
    label: 'Scaffold-first seeding',
    shortLabel: 'Scaffold-first',
    summary: 'Prints an acellular porous scaffold in Stage 2 (zero cells in the nozzle, so extrusion wall shear does not act on cells), then seeds cells onto exposed outer and pore surfaces in Stage 3.',
    nozzleShearAppliesToCells: false,
    cellsPresentDuringPrinting: false,
    cellDistributionAtPrintEnd: 'acellular-scaffold',
    initialOxygenCoupling: 'post-seeding-peripheral-first',
    tradeoffs: Object.freeze([
      'Cells avoid extrusion nozzle shear stress and harsh scaffold crosslinking or thermal conditions.',
      'Post-print cell seeding is surface-biased and requires gradual inward migration or pore infiltration.',
      'Core oxygen depletion begins after seeding and colonization rather than at t = 0 of printing.',
    ]),
  }),
  Object.freeze({
    id: 'cell-laden',
    label: 'Cell-laden bioink printing',
    shortLabel: 'Cell-laden bioink',
    summary: 'Suspends cells directly inside the hydrogel bioink and extrudes them along filaments during Stage 2. Nozzle wall shear acts directly on cells, and internal oxygen consumption begins immediately upon deposition before perfusion starts.',
    nozzleShearAppliesToCells: true,
    cellsPresentDuringPrinting: true,
    cellDistributionAtPrintEnd: 'embedded-along-filaments',
    initialOxygenCoupling: 'immediate-uniform-internal-consumption',
    tradeoffs: Object.freeze([
      'Places cells uniformly throughout deep 3D filaments immediately during Stage 2 deposition.',
      'Exposes cells directly to nozzle wall shear stress, cartridge residence time, and gentle-bioink material limits.',
      'Starts the pre-perfusion oxygen depletion clock immediately at t = 0 while construct thickness is being built.',
    ]),
  }),
]);

export function validatePrintingWorkflowId(id) {
  if (typeof id !== 'string' || !PRINTING_WORKFLOW_IDS.includes(id)) {
    throw new RangeError(`Unsupported printing workflow: ${String(id)}`);
  }
  return id;
}

export function getPrintingWorkflow(id = 'scaffold-first') {
  validatePrintingWorkflowId(id);
  return structuredClone(PRINTING_WORKFLOWS.find(w => w.id === id));
}

/** Return workflow-specific stage titles, descriptions, warnings, and coupling cues.
 * Stages 1 & 2 (0-indexed: printing & organization) differ substantively between workflows;
 * Stages 0, 3, and 4 preserve base copy verbatim while tagging workflow context. */
export function stageCopyForWorkflow(workflowId, stageIndex, baseStage) {
  validatePrintingWorkflowId(workflowId);
  if (!Number.isInteger(stageIndex) || stageIndex < 0 || stageIndex > 4) {
    throw new RangeError(`stageIndex must be an integer in [0, 4], got ${String(stageIndex)}`);
  }
  if (!baseStage || typeof baseStage !== 'object') {
    throw new TypeError('baseStage object is required');
  }
  const wf = PRINTING_WORKFLOWS.find(w => w.id === workflowId);
  const badge = wf.shortLabel;

  if (stageIndex === 1) {
    if (workflowId === 'scaffold-first') {
      return {
        ...baseStage,
        title: 'Acellular scaffold deposition',
        description: 'Alternating filaments form an empty porous scaffold before any cells are introduced. Because no cells pass through the nozzle, extrusion shear stress applies only to the acellular polymer/hydrogel ink. Geometric toolpath illustration only, not a printer program.',
        workflowId,
        workflowBadge: badge,
        warning: null,
        couplingCue: 'Nozzle shear does not act on cells in scaffold-first mode; pre-perfusion oxygen consumption does not start until post-print seeding in Stage 3.',
      };
    }
    return {
      ...baseStage,
      title: 'Cell-laden bioink deposition',
      description: 'Cells suspended inside the hydrogel bioink travel through the extrusion nozzle and are deposited directly along printed filaments. Nozzle wall shear acts on cells during extrusion, and internal oxygen consumption begins immediately before perfusion starts. Geometric illustration only, not a printer program or viability prediction.',
      workflowId,
      workflowBadge: badge,
      warning: 'Nozzle wall shear applies directly to suspended cells during Stage 2, and the pre-perfusion oxygen depletion clock starts at t = 0 of deposition.',
      couplingCue: 'Coupled to nozzle-shear wall stress reference and immediate uniform-consumption transient O2 profile.',
    };
  }

  if (stageIndex === 2) {
    if (workflowId === 'scaffold-first') {
      return {
        ...baseStage,
        title: 'Post-print surface seeding & ingrowth',
        description: 'Cells are seeded onto the printed acellular scaffold exterior and accessible pores, progressively occupying outer layers before infiltrating inward. Motion is scripted for illustration and does not predict adhesion, migration, or differentiation.',
        workflowId,
        workflowBadge: badge,
        warning: null,
        couplingCue: 'Peripheral-first cell occupancy produces surface-biased oxygen demand until deeper pores colonize.',
      };
    }
    return {
      ...baseStage,
      title: 'Crosslinking & embedded cell maturation',
      description: 'Cells already embedded inside printed filaments remain uniformly distributed across the construct interior while the surrounding hydrogel matrix stabilizes. Scripted illustration only; not a biological model of viability, adhesion, or ECM remodeling.',
      workflowId,
      workflowBadge: badge,
      warning: 'Deep interior cells are already consuming oxygen before Stage 4 perfusion channels are connected; thick avascular layers deplete rapidly.',
      couplingCue: 'Uniform internal cell occupancy drives immediate core-to-surface oxygen gradients prior to perfusion.',
    };
  }

  // Stages 0, 3, and 4 preserve base title/description/equipment verbatim with workflow metadata
  const extraCue = stageIndex === 0
    ? (workflowId === 'cell-laden'
      ? 'Expanded cells will be mixed directly into bioink prior to Stage 2 extrusion.'
      : 'Expanded cells remain in culture while the acellular scaffold is printed in Stage 2.')
    : stageIndex === 3
      ? (workflowId === 'cell-laden'
        ? 'Perfusion begins after an initial pre-perfusion depletion window during Stage 2-3.'
        : 'Perfusion supports oxygen transport across the seeded scaffold channels.')
      : 'Conceptual interface only; workflow choice does not imply biological or surgical readiness.';

  return {
    ...baseStage,
    workflowId,
    workflowBadge: badge,
    warning: null,
    couplingCue: extraCue,
  };
}

/** Pure scene cell-layout parameters for src/scene.js so Stage 2 & Stage 3 visually
 * separate scaffold-first (empty printed scaffold -> surface seeding) from cell-laden
 * (embedded cells extruded along filaments in Stage 2 -> uniform interior in Stage 3+). */
export function sceneCellLayoutForWorkflow(workflowId, stageState, parameters) {
  validatePrintingWorkflowId(workflowId);
  if (!stageState || typeof stageState !== 'object') throw new TypeError('stageState required');
  if (!parameters || typeof parameters !== 'object') throw new TypeError('parameters required');
  const stage = stageState.stage;
  if (!Number.isInteger(stage) || stage < 0 || stage > 4) throw new RangeError('stageState.stage must be an integer in [0, 4]');
  const printed = finite(stageState.printed ?? 0, 0, 1, 'stageState.printed');
  const occupancy = finite(stageState.occupancy ?? 0, 0, 1, 'stageState.occupancy');
  const progress = finite(stageState.progress ?? 0, 0, 1, 'stageState.progress');
  const population = finite(parameters.population, 0, 1, 'parameters.population');

  if (workflowId === 'scaffold-first') {
    if (stage < 2) {
      return {
        schema: PRINTING_WORKFLOW_SCHEMA,
        workflowId,
        visible: false,
        count: 0,
        placementMode: 'none',
        embedAlongFilaments: false,
        showMatrix: false,
        matrixScaleY: 0.02,
        couplingNote: stage === 1
          ? 'Acellular scaffold printing: zero cells are inside the construct during Stage 2.'
          : 'Cells are expanding in culture dish prior to scaffold printing.',
      };
    }
    const count = Math.floor(360 * occupancy);
    return {
      schema: PRINTING_WORKFLOW_SCHEMA,
      workflowId,
      visible: count > 0,
      count,
      placementMode: stage === 2 ? 'surface-and-outer-layers' : 'colonized-scaffold',
      embedAlongFilaments: false,
      showMatrix: occupancy > 0,
      matrixScaleY: Math.max(0.02, occupancy),
      couplingNote: stage === 2
        ? 'Post-print seeding: cells attach to exposed outer/surface filaments first.'
        : 'Seeded scaffold carried into conceptual perfusion/integration stages.',
    };
  }

  // cell-laden workflow
  if (stage === 0) {
    return {
      schema: PRINTING_WORKFLOW_SCHEMA,
      workflowId,
      visible: false,
      count: 0,
      placementMode: 'none',
      embedAlongFilaments: false,
      showMatrix: false,
      matrixScaleY: 0.02,
      couplingNote: 'Cells are expanding in culture before bioink formulation.',
    };
  }
  if (stage === 1) {
    const count = Math.floor(360 * population * printed);
    return {
      schema: PRINTING_WORKFLOW_SCHEMA,
      workflowId,
      visible: count > 0,
      count,
      placementMode: 'embedded-along-filaments',
      embedAlongFilaments: true,
      showMatrix: printed > 0,
      matrixScaleY: Math.max(0.02, 0.45 * printed),
      couplingNote: 'Cell-laden extrusion: cells appear along each deposited filament in real time and experience nozzle shear.',
    };
  }
  const fullCount = Math.floor(360 * population);
  const matProgress = stage === 2 ? 0.45 + 0.55 * progress : 1.0;
  return {
    schema: PRINTING_WORKFLOW_SCHEMA,
    workflowId,
    visible: fullCount > 0,
    count: fullCount,
    placementMode: 'embedded-uniform',
    embedAlongFilaments: true,
    showMatrix: true,
    matrixScaleY: Math.max(0.02, matProgress * Math.max(population, 0.2)),
    couplingNote: 'Uniformly embedded cells remain distributed throughout the construct interior from the end of printing.',
  };
}

/** Transient O2 initial spatial-occupancy coupling description for each workflow. */
export function oxygenInitialProfileForWorkflow(workflowId) {
  validatePrintingWorkflowId(workflowId);
  if (workflowId === 'cell-laden') {
    return {
      schema: PRINTING_WORKFLOW_SCHEMA,
      workflowId,
      profileKind: 'uniform-internal-at-t0',
      consumptionStartsAtPrintEnd: true,
      initialOccupancyProfile: 'uniform',
      prePerfusionRisk: 'immediate-core-depletion',
      spatialFactor(normDistFromCenter) {
        finite(normDistFromCenter, 0, 1, 'normDistFromCenter');
        return 1.0;
      },
      summary: 'Cell-laden bioink places consuming cells throughout the construct core immediately at t = 0, so pre-perfusion oxygen depletion begins before flow starts.',
      notices: [
        'Uniform initial cell distribution matches the homogeneous 1D/3D transient oxygen solver assumptions at t = 0.',
        'Teaching coupling note only; not a viability threshold or printing time limit.',
      ],
    };
  }
  return {
    schema: PRINTING_WORKFLOW_SCHEMA,
    workflowId,
    profileKind: 'peripheral-first-post-seeding',
    consumptionStartsAtPrintEnd: false,
    initialOccupancyProfile: 'surface-biased',
    prePerfusionRisk: 'post-seeding-surface-limited',
    spatialFactor(normDistFromCenter) {
      const r = finite(normDistFromCenter, 0, 1, 'normDistFromCenter');
      // Conceptual peripheral-first occupancy weighting: low core demand before ingrowth, higher at surface
      return 0.15 + 0.85 * r * r;
    },
    summary: 'Scaffold-first seeding leaves the core nearly acellular immediately after printing; oxygen consumption starts after Stage 3 seeding, initially concentrated near outer surfaces and open pores.',
    notices: [
      'Surface-biased weighting is a conceptual contrast to uniform cell-laden demand, not a calibrated cell-migration or ingrowth simulation.',
      'Once pores are colonized throughout the construct, steady-state core diffusion limits still apply.',
    ],
  };
}
