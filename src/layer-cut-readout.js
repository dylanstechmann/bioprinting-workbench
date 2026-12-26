// Pure logic for illustrative 3D construct layer-stack scrubbing and normalized-box /
// 1D-slab cut-plane field readouts. Strictly presentation-only: never mutates scenario
// controls, never generates printer toolpaths/G-code, and never predicts physical tissue
// oxygen or biological viability.
import { validate, scaffold } from './model.js';
import { oxygenProfile } from './oxygen.js';
import { extractOxygenSlice } from './oxygen3d.js';
import { finite } from './validation.js';

export const LAYER_SCRUB_NOTICE =
  'Illustrative layer-stack geometry only — computed from current dimensionless spacing and layer count, never a printer toolpath, G-code, or physical fabrication program.';

export const CUT_PLANE_FIELD_NOTICE =
  'Normalized-box and 1D-slab model values only — dimensionless reference outputs synced to the active cut plane, never measured tissue oxygen or viability.';

/** Summarize illustrative alternating-layer filament stacking up to visibleLayers. */
export function summarizeLayerBuild(parameters, visibleLayers = null) {
  const valid = validate(parameters);
  const activeLayers = visibleLayers === null ? valid.layers : visibleLayers;
  if (!Number.isInteger(activeLayers) || activeLayers < 1 || activeLayers > valid.layers) {
    throw new RangeError(`visibleLayers must be an integer in [1, ${valid.layers}]`);
  }
  const lines = scaffold(valid);
  const perLayer = [];
  let cumulative = 0;
  for (let layer = 0; layer < valid.layers; layer++) {
    const layerLines = lines.filter(line => line.layer === layer);
    cumulative += layerLines.length;
    perLayer.push({
      layerNumber: layer + 1,
      orientation: layer % 2 === 0 ? 'X-axis pass' : 'Z-axis pass',
      filamentCount: layerLines.length,
      cumulativeFilaments: cumulative,
      yIllustrative: Number((0.15 + layer * 0.11).toFixed(3)),
      visible: layer < activeLayers,
    });
  }
  const activeEntry = perLayer[activeLayers - 1];
  const visibleFilaments = activeEntry.cumulativeFilaments;
  return {
    spacing: valid.spacing,
    totalLayers: valid.layers,
    visibleLayers: activeLayers,
    totalFilaments: lines.length,
    visibleFilaments,
    activeLayerFilaments: activeEntry.filamentCount,
    activeLayerOrientation: activeEntry.orientation,
    activeLayerY: activeEntry.yIllustrative,
    completionFraction: visibleFilaments / lines.length,
    perLayer,
    notice: LAYER_SCRUB_NOTICE,
  };
}

/** Map a cut-plane fraction in [0, 1] to the nearest discrete grid slice index in [0, n - 1]. */
export function cutPlaneSliceIndex(resolution, cutPlane) {
  if (!Number.isInteger(resolution) || resolution < 2) throw new RangeError('resolution must be an integer >= 2');
  if (!cutPlane) return Math.floor(resolution / 2);
  const fraction = finite(cutPlane.fraction, 0, 1, 'cutPlane.fraction');
  return Math.min(resolution - 1, Math.max(0, Math.round(fraction * (resolution - 1))));
}

/** Sample active model-field overlays at the current 3D cut-plane position. */
export function sampleCutPlaneField({
  cutPlane = null,
  activeOverlayIds = [],
  boxSnapshot = null,
  slabDemand = 1,
} = {}) {
  if (!Array.isArray(activeOverlayIds)) throw new TypeError('activeOverlayIds must be an array');
  if (cutPlane !== null) {
    if (typeof cutPlane !== 'object' || Array.isArray(cutPlane)) throw new TypeError('cutPlane must be null or a record');
    if (!['x', 'y', 'z'].includes(cutPlane.axis)) throw new RangeError('cutPlane.axis must be x, y or z');
    finite(cutPlane.fraction, 0, 1, 'cutPlane.fraction');
  }
  const demand = finite(slabDemand, 0, 2, 'slabDemand');
  const boxActive = activeOverlayIds.includes('box-oxygen-slice');
  const slabActive = activeOverlayIds.includes('slab-profile');

  let boxReadout = null;
  if (boxActive) {
    if (!boxSnapshot?.values || !boxSnapshot?.settings) {
      boxReadout = { status: 'unavailable', reason: 'No solved normalized-box field yet. Solve the 3D box model first.' };
    } else {
      const axis = cutPlane?.axis ?? 'z';
      const n = boxSnapshot.settings.resolution;
      const index = cutPlaneSliceIndex(n, cutPlane);
      const slice = extractOxygenSlice(boxSnapshot, axis, index);
      let min = Infinity, max = -Infinity, sum = 0, negativeCount = 0;
      for (let i = 0; i < slice.values.length; i++) {
        const v = slice.values[i];
        if (v < min) min = v;
        if (v > max) max = v;
        if (v < 0) negativeCount++;
        sum += v;
      }
      const midRow = Math.floor(n / 2);
      const center = slice.values[midRow * n + Math.floor(n / 2)];
      const centerline = [];
      for (let i = 0; i < n; i++) {
        centerline.push({
          coord: -1 + (i + 0.5) * (2 / n),
          value: slice.values[midRow * n + i],
        });
      }
      boxReadout = {
        status: 'ready',
        axis,
        index,
        resolution: n,
        coordinate: slice.coordinate,
        cutDriven: Boolean(cutPlane),
        demand: boxSnapshot.settings.demand,
        boundaryMode: boxSnapshot.settings.boundaryMode,
        min,
        max,
        mean: sum / slice.values.length,
        center,
        negativeCount,
        centerline,
      };
    }
  }

  let slabReadout = null;
  if (slabActive) {
    const profileResult = oxygenProfile(demand, 33);
    const variesAlongCutAxis = cutPlane ? cutPlane.axis === 'x' : true;
    const x = cutPlane && cutPlane.axis === 'x' ? -1 + 2 * cutPlane.fraction : 0;
    const concentrationAtCut = 1 - (demand / 2) * (1 - x * x);
    slabReadout = {
      status: 'ready',
      demand: profileResult.demand,
      centerConcentration: profileResult.center,
      cutDriven: Boolean(cutPlane),
      cutAxis: cutPlane?.axis ?? null,
      variesAlongCutAxis,
      sampledX: x,
      sampledConcentration: concentrationAtCut,
      profile: profileResult.profile.map(p => ({ coord: p.x, value: p.concentration })),
    };
  }

  return {
    cutPlane: cutPlane ? { axis: cutPlane.axis, fraction: cutPlane.fraction } : null,
    boxActive,
    slabActive,
    boxReadout,
    slabReadout,
    notice: CUT_PLANE_FIELD_NOTICE,
  };
}
