import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRINTING_WORKFLOW_SCHEMA,
  PRINTING_WORKFLOW_IDS,
  PRINTING_WORKFLOWS,
  MAX_CONSTRUCT_CELLS,
  validatePrintingWorkflowId,
  getPrintingWorkflow,
  stageCopyForWorkflow,
  sceneCellLayoutForWorkflow,
  oxygenInitialProfileForWorkflow,
} from '../src/printing-workflows.js';
import { STAGES, DEFAULTS, sample } from '../src/model.js';

test('PRINTING_WORKFLOWS defines scaffold-first and cell-laden workflows with distinct physics coupling', () => {
  assert.deepEqual(PRINTING_WORKFLOW_IDS, ['scaffold-first', 'cell-laden']);
  assert.equal(PRINTING_WORKFLOWS.length, 2);

  const sf = getPrintingWorkflow('scaffold-first');
  const cl = getPrintingWorkflow('cell-laden');
  assert.equal(sf.nozzleShearAppliesToCells, false);
  assert.equal(sf.cellsPresentDuringPrinting, false);
  assert.equal(cl.nozzleShearAppliesToCells, true);
  assert.equal(cl.cellsPresentDuringPrinting, true);

  assert.equal(validatePrintingWorkflowId('scaffold-first'), 'scaffold-first');
  assert.equal(validatePrintingWorkflowId('cell-laden'), 'cell-laden');
  assert.throws(() => validatePrintingWorkflowId('invalid-mode'), RangeError);
  assert.throws(() => getPrintingWorkflow('invalid-mode'), RangeError);
});

test('stageCopyForWorkflow differentiates Stage 2 & Stage 3 while preserving Stages 1, 4, and 5 base text', () => {
  const sfStage2 = stageCopyForWorkflow('scaffold-first', 1, STAGES[1]);
  const clStage2 = stageCopyForWorkflow('cell-laden', 1, STAGES[1]);
  assert.notEqual(sfStage2.title, clStage2.title);
  assert.notEqual(sfStage2.description, clStage2.description);
  assert.equal(sfStage2.warning, null);
  assert.ok(typeof clStage2.warning === 'string' && /shear/i.test(clStage2.warning));

  const sfStage3 = stageCopyForWorkflow('scaffold-first', 2, STAGES[2]);
  const clStage3 = stageCopyForWorkflow('cell-laden', 2, STAGES[2]);
  assert.notEqual(sfStage3.title, clStage3.title);
  assert.notEqual(sfStage3.description, clStage3.description);
  assert.ok(typeof clStage3.warning === 'string' && /oxygen/i.test(clStage3.warning));

  for (const idx of [0, 3, 4]) {
    for (const wf of PRINTING_WORKFLOW_IDS) {
      const copy = stageCopyForWorkflow(wf, idx, STAGES[idx]);
      assert.equal(copy.title, STAGES[idx].title);
      assert.equal(copy.description, STAGES[idx].description);
      assert.equal(copy.workflowId, wf);
      assert.ok(copy.workflowBadge.length > 0);
    }
  }

  assert.throws(() => stageCopyForWorkflow('scaffold-first', 5, STAGES[0]), RangeError);
  assert.throws(() => stageCopyForWorkflow('scaffold-first', 1, null), TypeError);
});

test('sceneCellLayoutForWorkflow keeps Stage 2 acellular in scaffold-first and embeds cells along filaments in cell-laden', () => {
  const stage2Mid = sample(1.5, DEFAULTS); // stage === 1, printed === 0.5
  const sfLayout2 = sceneCellLayoutForWorkflow('scaffold-first', stage2Mid, DEFAULTS);
  assert.equal(sfLayout2.schema, PRINTING_WORKFLOW_SCHEMA);
  assert.equal(sfLayout2.visible, false);
  assert.equal(sfLayout2.count, 0);
  assert.equal(sfLayout2.embedAlongFilaments, false);
  assert.equal(sfLayout2.showMatrix, false);

  const clLayout2 = sceneCellLayoutForWorkflow('cell-laden', stage2Mid, DEFAULTS);
  assert.equal(clLayout2.visible, true);
  assert.equal(clLayout2.count, Math.floor(360 * DEFAULTS.population * stage2Mid.printed));
  assert.equal(clLayout2.placementMode, 'embedded-along-filaments');
  assert.equal(clLayout2.embedAlongFilaments, true);
  assert.equal(clLayout2.showMatrix, true);

  // Stage 3 (stage === 2): scaffold-first seeds surface-first progressively; cell-laden already has full population
  const stage3Early = sample(2.2, DEFAULTS);
  const sfLayout3 = sceneCellLayoutForWorkflow('scaffold-first', stage3Early, DEFAULTS);
  const clLayout3 = sceneCellLayoutForWorkflow('cell-laden', stage3Early, DEFAULTS);
  assert.equal(sfLayout3.visible, true);
  assert.equal(sfLayout3.placementMode, 'surface-and-outer-layers');
  assert.equal(sfLayout3.count, Math.floor(360 * stage3Early.occupancy));
  assert.equal(clLayout3.visible, true);
  assert.equal(clLayout3.placementMode, 'embedded-uniform');
  assert.equal(clLayout3.count, Math.floor(360 * DEFAULTS.population));
  assert.ok(clLayout3.count > sfLayout3.count);

  // Stage 3 start (t = 2.0, occupancy === 0): scaffold-first keeps visible=false until cells are seeded
  const stage3Start = sample(2.0, DEFAULTS);
  const sfLayout3Start = sceneCellLayoutForWorkflow('scaffold-first', stage3Start, DEFAULTS);
  assert.equal(sfLayout3Start.visible, false);
  assert.equal(sfLayout3Start.count, 0);
  assert.equal(sfLayout3Start.showMatrix, false);

  // Stage 2 -> Stage 3 matrixScaleY continuity for cell-laden at printed=1 -> progress=0
  const clStage2End = sceneCellLayoutForWorkflow('cell-laden', { stage: 1, printed: 1, occupancy: 0, progress: 1 }, DEFAULTS);
  const clStage3Start = sceneCellLayoutForWorkflow('cell-laden', { stage: 2, printed: 1, occupancy: 0, progress: 0 }, DEFAULTS);
  assert.equal(MAX_CONSTRUCT_CELLS, 360);
  assert.ok(Math.abs(clStage2End.matrixScaleY - clStage3Start.matrixScaleY) < 1e-12, 'cell-laden Stage 2 -> 3 matrixScaleY must be continuous');
  assert.equal(clStage2End.count, clStage3Start.count);

  // Stage 1 (expansion in dish): neither workflow shows construct cells yet
  const stage1 = sample(0.5, DEFAULTS);
  assert.equal(sceneCellLayoutForWorkflow('scaffold-first', stage1, DEFAULTS).visible, false);
  assert.equal(sceneCellLayoutForWorkflow('cell-laden', stage1, DEFAULTS).visible, false);
});

test('oxygenInitialProfileForWorkflow distinguishes uniform t=0 demand vs peripheral-first seeding', () => {
  const cl = oxygenInitialProfileForWorkflow('cell-laden');
  const sf = oxygenInitialProfileForWorkflow('scaffold-first');

  assert.equal(cl.consumptionStartsAtPrintEnd, true);
  assert.equal(sf.consumptionStartsAtPrintEnd, false);
  assert.equal(cl.initialOccupancyProfile, 'uniform');
  assert.equal(sf.initialOccupancyProfile, 'surface-biased');
  assert.equal('spatialFactor' in cl, false);
  assert.equal('spatialFactor' in sf, false);
});
