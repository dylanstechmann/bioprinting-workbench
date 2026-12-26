// Phase C multiscale views: one presentation-root group beside the lab equipment in the same
// renderer/context. Each scale is framed independently and is a discrete representational
// transition — never a continuous physical zoom and never a new biological claim. Cell view
// uses schematic geometry with an explicit unknown scale; tissue-context is an abstract patch,
// not an organ reconstruction.
import { PRESENTATION_SCALES } from './scientific-view-state.js';
import { DEFAULTS, scaffold, validate } from './model.js';

export function presentationSpec(scale) {
  switch (scale) {
    case 'construct':
      return {
        label: 'Construct',
        notice: 'Framed scaffold presentation with stage-independent geometry. Filament layout is illustrative toolpath artwork, not a printer program.',
        bounds: { min: [-1.7, -0.1, -1.7], max: [1.7, 1.9, 1.7] },
      };
    case 'cell':
      return {
        label: 'Cell',
        notice: 'Schematic cell-scale presentation. The physical size of this view is UNKNOWN: the storyboard carries no cell-diameter measurement, and none is invented here.',
        bounds: { min: [-1.1, 0, -1.1], max: [1.1, 1.6, 1.1] },
      };
    case 'tissue-context':
      return {
        label: 'Tissue context',
        notice: 'Abstract recipient-tissue patch beside the construct. No organ reconstruction, immune compatibility, healing or integration is simulated.',
        bounds: { min: [-2.2, -0.1, -1.4], max: [2.2, 1.7, 1.4] },
      };
    case 'laboratory':
      return {
        label: 'Laboratory',
        notice: 'The reviewed laboratory scene. Presentation overlays remain explicitly separate from the equipment.',
        bounds: null,
      };
    default:
      throw new RangeError(`Unknown presentation scale: ${String(scale)}`);
  }
}

function populateConstructFilaments(THREE, group, parameters, visibleLayers, representation) {
  const { baseMat, activeLayerMat } = group.userData.constructMaterials;
  const stale = group.children.filter(child => child.userData?.constructFilament);
  for (const child of stale) {
    child.geometry?.dispose?.();
    group.remove(child);
  }
  const lines = scaffold(parameters);
  const yScale = 1.35 / Math.max(1, (parameters.layers - 1) * 0.11 + 0.15);
  for (const line of lines) {
    const dx = line.b[0] - line.a[0];
    const dz = line.b[2] - line.a[2];
    const length = Math.hypot(dx, dz);
    const alongZ = Math.abs(dz) > Math.abs(dx);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(alongZ ? 0.075 : length, 0.065, alongZ ? length : 0.075),
      line.layer === visibleLayers - 1 ? activeLayerMat : baseMat,
    );
    bar.position.set(
      (line.a[0] + line.b[0]) / 2,
      0.14 + line.layer * 0.11 * Math.min(1.5, yScale),
      (line.a[2] + line.b[2]) / 2,
    );
    bar.userData.illustration = true;
    bar.userData.constructFilament = true;
    bar.userData.layer = line.layer;
    bar.visible = representation === 'illustration' && line.layer < visibleLayers;
    group.add(bar);
  }
}

function buildGroup(THREE, scale) {
  const group = new THREE.Group();
  group.name = `presentation-${scale}`;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0x22323a }));
  backdrop.rotation.x = -Math.PI / 2;
  backdrop.position.y = -0.02;
  group.add(backdrop);
  if (scale === 'construct') {
    const baseMat = new THREE.MeshStandardMaterial({ color: 0xd7e2da, roughness: 0.7 });
    const activeLayerMat = new THREE.MeshStandardMaterial({ color: 0xe8a86b, roughness: 0.55 });
    group.userData.constructMaterials = { baseMat, activeLayerMat };
    populateConstructFilaments(THREE, group, DEFAULTS, DEFAULTS.layers, 'illustration');
  } else if (scale === 'cell') {
    const cellMat = new THREE.MeshStandardMaterial({ color: 0xc04473, roughness: 0.5 });
    for (let i = 0; i < 7; i++) {
      const cell = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.03, 12, 10), cellMat);
      cell.position.set(Math.cos(i * 1.7) * 0.45, 0.5 + (i % 3) * 0.22, Math.sin(i * 1.7) * 0.45);
      cell.userData.illustration = true;
      group.add(cell);
    }
  } else if (scale === 'tissue-context') {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(4, 0.35, 1.8), new THREE.MeshStandardMaterial({ color: 0xe7d9c2, roughness: 0.85 }));
    patch.position.y = 0.18;
    patch.userData.illustration = true;
    group.add(patch);
    const construct = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1), new THREE.MeshStandardMaterial({ color: 0xbfd8cf, roughness: 0.6 }));
    construct.position.y = 0.62;
    construct.userData.illustration = true;
    group.add(construct);
  }
  // The model-field representation swaps illustration meshes for this bounds frame; overlays
  // remain the only field data and never ride on the illustration.
  const bounds = presentationSpec(scale).bounds;
  if (bounds) {
    const size = bounds.max.map((value, axis) => value - bounds.min[axis]);
    const center = bounds.max.map((value, axis) => (value + bounds.min[axis]) / 2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: 0x3a6df0, wireframe: true }));
    frame.position.set(...center);
    frame.visible = false;
    frame.userData.fieldFrame = true;
    group.add(frame);
  }
  return group;
}

/** createScientificViews owns its groups under `parent`; dispose removes and disposes them.
 * The renderer/context stays the caller's single WebGL owner. */
export function createScientificViews({ THREE, parent, getLaboratoryBounds = null }) {
  if (!THREE || !parent) throw new TypeError('THREE and parent are required');
  const root = new THREE.Group();
  root.name = 'presentation-root';
  const groups = new Map();
  for (const scale of PRESENTATION_SCALES) {
    if (scale === 'laboratory') continue;
    const group = buildGroup(THREE, scale);
    group.visible = false;
    groups.set(scale, group);
    root.add(group);
  }
  parent.add(root);
  let current = 'laboratory';
  let representation = 'illustration';
  let cutPlane = null;
  let motion = 'system';
  let constructKey = `${DEFAULTS.layers}:${DEFAULTS.spacing}`;
  let constructLayersTotal = DEFAULTS.layers;
  let constructVisibleLayers = DEFAULTS.layers;
  function ownedMaterials() {
    const materials = new Set();
    root.traverse(object => {
      for (const material of [].concat(object.material || [])) if (material) materials.add(material);
    });
    const construct = groups.get('construct');
    if (construct?.userData?.constructMaterials) {
      materials.add(construct.userData.constructMaterials.baseMat);
      materials.add(construct.userData.constructMaterials.activeLayerMat);
    }
    return [...materials];
  }
  return {
    group: root,
    scale: () => current,
    setScale(scale) {
      const spec = presentationSpec(scale); // throws on unknown scales
      current = scale;
      for (const [id, group] of groups) group.visible = id === scale;
      root.visible = true;
      return spec;
    },
    bounds() {
      return presentationSpec(current).bounds;
    },
    setRepresentation(next) {
      if (next !== 'illustration' && next !== 'model-field') throw new RangeError('Unknown representation');
      representation = next;
      root.traverse(object => {
        if (object.userData?.illustration) {
          object.visible = next === 'illustration'
            && (object.userData.layer === undefined || object.userData.layer < constructVisibleLayers);
        }
        if (object.userData?.fieldFrame) object.visible = next === 'model-field';
      });
    },
    setConstructBuild(parameters, visibleLayers = null) {
      const valid = validate(parameters);
      const activeLayers = visibleLayers === null ? valid.layers : visibleLayers;
      if (!Number.isInteger(activeLayers) || activeLayers < 1 || activeLayers > valid.layers) {
        throw new RangeError(`visibleLayers must be an integer in [1, ${valid.layers}]`);
      }
      const construct = groups.get('construct');
      if (!construct) return;
      const nextKey = `${valid.layers}:${valid.spacing}`;
      constructLayersTotal = valid.layers;
      constructVisibleLayers = activeLayers;
      if (nextKey !== constructKey) {
        constructKey = nextKey;
        populateConstructFilaments(THREE, construct, valid, activeLayers, representation);
      } else {
        const { baseMat, activeLayerMat } = construct.userData.constructMaterials;
        for (const child of construct.children) {
          if (!child.userData?.constructFilament) continue;
          child.visible = representation === 'illustration' && child.userData.layer < activeLayers;
          child.material = child.userData.layer === activeLayers - 1 ? activeLayerMat : baseMat;
        }
      }
    },
    setCutPlane(plane) {
      let normalized = null;
      if (plane !== null) {
        if (!plane || typeof plane !== 'object' || Array.isArray(plane)) throw new TypeError('cutPlane must be an object or null');
        if (!['x', 'y', 'z'].includes(plane.axis)) throw new RangeError('cutPlane.axis unsupported');
        if (typeof plane.fraction !== 'number' || !Number.isFinite(plane.fraction) || plane.fraction < 0 || plane.fraction > 1) throw new RangeError('cutPlane.fraction must be in [0, 1]');
        normalized = { axis: plane.axis, fraction: plane.fraction };
      }
      const bounds = presentationSpec(current).bounds
        ?? (typeof getLaboratoryBounds === 'function' ? getLaboratoryBounds() : null)
        ?? { min: [-2, -2, -2], max: [2, 2, 2] };
      const axisIndex = normalized ? ['x', 'y', 'z'].indexOf(normalized.axis) : 0;
      const position = normalized ? bounds.min[axisIndex] + normalized.fraction * (bounds.max[axisIndex] - bounds.min[axisIndex]) : 0;
      const normals = { x: [-1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] };
      const clip = normalized ? new THREE.Plane(new THREE.Vector3(...normals[normalized.axis]), position) : null;
      // Transactional: any failure restores every touched material to its previous planes and
      // keeps the last successful cut-plane state; the original error is rethrown.
      const touched = [];
      try {
        for (const material of ownedMaterials()) {
          touched.push([material, material.clippingPlanes ?? null]);
          material.clippingPlanes = clip ? [clip] : null;
        }
      } catch (error) {
        for (const [material, previous] of touched.reverse()) {
          try { material.clippingPlanes = previous; } catch { /* best-effort restore; the original failure is reported */ }
        }
        throw error;
      }
      cutPlane = normalized;
    },
    setMotion(next) {
      if (next !== 'system' && next !== 'reduced') throw new RangeError('Unknown motion mode');
      motion = next;
    },
    diagnostics() {
      return {
        scale: current,
        representation,
        cutPlane: cutPlane ? { ...cutPlane } : null,
        motion,
        constructVisibleLayers,
        constructLayersTotal,
      };
    },
    update() { /* static presentation geometry; animation stays a scene concern */ },
    dispose() {
      const disposedMaterials = new Set();
      for (const group of groups.values()) {
        group.traverse(object => {
          object.geometry?.dispose?.();
          for (const material of [].concat(object.material || [])) {
            if (!material || disposedMaterials.has(material)) continue;
            disposedMaterials.add(material);
            for (const value of Object.values(material)) value?.dispose?.();
            material.dispose?.();
          }
        });
        if (group.userData?.constructMaterials) {
          for (const material of Object.values(group.userData.constructMaterials)) {
            if (!material || disposedMaterials.has(material)) continue;
            disposedMaterials.add(material);
            material.dispose?.();
          }
        }
      }
      parent.remove(root);
      groups.clear();
    },
  };
}
