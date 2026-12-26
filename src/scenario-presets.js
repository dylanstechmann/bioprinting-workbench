// Curated synthetic teaching scenario presets. Every preset constructs a canonical
// bioprinting-workbench/13 scenario and roundtrips cleanly through createScenario /
// serializeScenario / parseScenario with zero migration warnings. Strictly synthetic
// educational examples — never clinical guidance, printer recipes, or physical parameters.
import { DEFAULTS } from './model.js';
import { createProcedureState, setMode } from './procedure.js';
import { defaultLearningState } from './cell-division.js';
import {
  SCENARIO_SCHEMA,
  defaultAnalyses,
  createScenario,
  serializeScenario,
  parseScenario,
} from './scenario.js';

export const PRESET_GALLERY_SCHEMA = 'bioprinting-workbench/scenario-presets/1';
export const PRESET_GALLERY_NOTICE =
  'Synthetic teaching presets only: loading a preset applies dimensionless storyboard settings and hypothetical model inputs through the local scenario validator. No biological validation, printer program, or treatment recommendation.';

const PRESET_DEFINITIONS = Object.freeze([
  Object.freeze({
    id: 'baseline-lab',
    title: 'Baseline Lab Storyboard',
    tag: 'Synthetic default',
    focus: 'Resets to the default gated Stage 1 laboratory overview and balanced model inputs.',
    recommendedTab: 'studio',
    build() {
      const parameters = { ...DEFAULTS };
      return createScenario({
        parameters,
        time: 0,
        procedure: createProcedureState(),
        view: { camera: 'lab', reveal: false, environment: 'lab' },
        analyses: defaultAnalyses(parameters),
        datasets: { slab: null, oxygen3d: null },
        learning: defaultLearningState(),
      });
    },
  }),
  Object.freeze({
    id: 'high-shear-narrow-nozzle',
    title: 'High-Shear Narrow Nozzle',
    tag: 'Synthetic shear stress case',
    focus: 'Narrow 120 µm hypothetical nozzle at 35 mm³/s flow (above restated 10 kPa band context) with dense 7-layer scaffold deposition.',
    recommendedTab: 'models',
    build() {
      const parameters = { ...DEFAULTS, spacing: 0.26, layers: 7, population: 0.7, perfusion: 0.65, channels: true, recipient: 'animal' };
      const analyses = defaultAnalyses(parameters);
      analyses.nozzleShear = {
        settings: { diameterUm: 120, flowMm3PerS: 35, viscosityMode: 'hypothetical-constant', viscosityPas: 1.5 },
        parameterOrigin: 'hypothetical-controls',
      };
      return createScenario({
        parameters,
        time: 1.55,
        procedure: setMode(createProcedureState(), 'free'),
        view: { camera: 'construct', reveal: false, environment: 'lab' },
        analyses,
        datasets: { slab: null, oxygen3d: null },
        learning: defaultLearningState(),
      });
    },
  }),
  Object.freeze({
    id: 'thick-construct-oxygen-wall',
    title: 'Thick-Construct Oxygen Wall',
    tag: 'Synthetic diffusion limit case',
    focus: 'Dense 9-layer construct with elevated slab/3D-box demand (q = 1.85) and high Krogh consumption (0.04 mol/m³·s) illustrating tight supply radii.',
    recommendedTab: 'models',
    build() {
      const parameters = { ...DEFAULTS, spacing: 0.24, layers: 9, population: 0.95, perfusion: 0.45, channels: true, recipient: 'animal' };
      const analyses = defaultAnalyses(parameters);
      analyses.slab = { demand: 1.85 };
      analyses.oxygen3d = {
        settings: { ...analyses.oxygen3d.settings, demand: 1.85, resolution: 17, boundaryMode: 'all-faces' },
        parameterOrigin: 'synthetic-controls',
      };
      analyses.vascularSupply = {
        settings: { diffusivityD_m2PerS: 1.5e-9, consumptionM_molPerM3S: 0.04, inletC0_molPerM3: 0.1, channelRadiusUm: 80 },
        parameterOrigin: 'hypothetical-controls',
      };
      return createScenario({
        parameters,
        time: 2.7,
        procedure: setMode(createProcedureState(), 'free'),
        view: { camera: 'construct', reveal: true, environment: 'lab' },
        analyses,
        datasets: { slab: null, oxygen3d: null },
        learning: defaultLearningState(),
      });
    },
  }),
  Object.freeze({
    id: 'blocked-branch-perfusion',
    title: 'Blocked-Branch Perfusion Imbalance',
    tag: 'Synthetic flow network case',
    focus: 'Perfusion stage with stark branch resistance asymmetry [0.5, 25, 1.5] driving uneven relative flow across the three parallel channels.',
    recommendedTab: 'studio',
    build() {
      const parameters = { ...DEFAULTS, spacing: 0.34, layers: 6, population: 0.7, perfusion: 0.9, channels: true, recipient: 'animal' };
      const analyses = defaultAnalyses(parameters);
      analyses.flow = { enabled: true, pressureDrive: 0.9, branchResistances: [0.5, 25, 1.5] };
      return createScenario({
        parameters,
        time: 3.55,
        procedure: setMode(createProcedureState(), 'free'),
        view: { camera: 'construct', reveal: false, environment: 'lab' },
        analyses,
        datasets: { slab: null, oxygen3d: null },
        learning: defaultLearningState(),
      });
    },
  }),
  Object.freeze({
    id: 'treedome-showcase',
    title: 'Treedome Showcase',
    tag: 'Synthetic fan-inspired scene',
    focus: 'Original fan-inspired Treedome environment during vascular perfusion, paired with the vascularized-volume printing research stack.',
    recommendedTab: 'studio',
    build() {
      const parameters = { ...DEFAULTS, spacing: 0.32, layers: 7, population: 0.75, perfusion: 0.75, channels: true, recipient: 'human' };
      const analyses = defaultAnalyses(parameters);
      const learning = {
        ...defaultLearningState(),
        researchProgram: { selectedNodeIds: ['vascularized-volume-printing'] },
      };
      return createScenario({
        parameters,
        time: 3.35,
        procedure: setMode(createProcedureState(), 'free'),
        view: { camera: 'lab', reveal: false, environment: 'treedome' },
        analyses,
        datasets: { slab: null, oxygen3d: null },
        learning,
      });
    },
  }),
]);

export function getScenarioPresets() {
  return PRESET_DEFINITIONS.map(({ id, title, tag, focus, recommendedTab }) => ({
    id,
    title,
    tag,
    focus,
    recommendedTab,
  }));
}

export function getScenarioPreset(id) {
  const found = PRESET_DEFINITIONS.find(p => p.id === id);
  if (!found) throw new RangeError(`Unknown synthetic scenario preset: ${String(id)}`);
  return {
    id: found.id,
    title: found.title,
    tag: found.tag,
    focus: found.focus,
    recommendedTab: found.recommendedTab,
  };
}

/** Build and roundtrip-verify a preset scenario through the canonical schema /13 validator. */
export function buildPresetScenario(id) {
  const found = PRESET_DEFINITIONS.find(p => p.id === id);
  if (!found) throw new RangeError(`Unknown synthetic scenario preset: ${String(id)}`);
  const built = found.build();
  const serialized = serializeScenario(built);
  const parsed = parseScenario(serialized);
  if (parsed.scenario.schema !== SCENARIO_SCHEMA || parsed.warnings.length > 0 || parsed.migratedFrom !== null) {
    throw new Error(`Preset ${id} failed canonical ${SCENARIO_SCHEMA} roundtrip validation`);
  }
  return parsed.scenario;
}

export function validateScenarioPresets() {
  const seen = new Set();
  const validated = [];
  for (const preset of PRESET_DEFINITIONS) {
    if (seen.has(preset.id)) throw new RangeError(`Duplicate preset id: ${preset.id}`);
    seen.add(preset.id);
    const scenario = buildPresetScenario(preset.id);
    validated.push({ id: preset.id, schema: scenario.schema });
  }
  return validated;
}

validateScenarioPresets();
