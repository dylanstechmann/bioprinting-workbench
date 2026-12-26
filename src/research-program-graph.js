// Pure 13-node Research Program DAG layout and relationship inspector.
// Computes cycle-free upstream prerequisites, downstream dependents, program evidence floor,
// first-order inferences, and linked Tissue Atlas targets without mutating program state.
import { getProgramNodes, evaluateResearchProgram, PROGRAM_TIERS } from './research-program.js';
import { getTissueTargets } from './tissue-atlas.js';

export const PROGRAM_GRAPH_VIEWBOX = Object.freeze({ width: 860, height: 396 });
export const NODE_BOX = Object.freeze({ width: 148, height: 54 });

const SHORT_LABELS = Object.freeze({
  'hallmark-mapping': ['Hallmark mapping', 'hypothesis space'],
  'aging-biomarkers': ['Aging biomarkers', 'methylation clocks'],
  'organ-chip-testing': ['Organ-chip testing', 'printed drug models'],
  'senescent-burden-clearance': ['Senescent clearance', 'senolytics'],
  'mtor-pathway-modulation': ['mTOR modulation', 'rapamycin-class'],
  'nad-precursor-restoration': ['NAD+ restoration', 'precursor limits'],
  'partial-reprogramming': ['Partial reprogram.', 'cyclic OSKM-class'],
  'systemic-youth-factors': ['Systemic factors', 'parabiosis-derived'],
  'genome-stability-gate': ['Genome stability', 'variant-selection gate'],
  'stem-cell-supply': ['Stem-cell supply', 'controlled expansion'],
  'vascularized-volume-printing': ['Vascularized print', 'human-scale volume'],
  'functional-tissue-verification': ['Tissue verification', 'function test battery'],
  'host-integration': ['Host integration', 'immunity & durability'],
});

const CANONICAL_POSITIONS = Object.freeze({
  'hallmark-mapping': { x: 92, y: 53, band: 'top-root' },
  'aging-biomarkers': { x: 430, y: 53, band: 'top-root' },
  'organ-chip-testing': { x: 768, y: 53, band: 'top-root' },
  'senescent-burden-clearance': { x: 92, y: 157, band: 'aging-child' },
  'mtor-pathway-modulation': { x: 261, y: 157, band: 'aging-child' },
  'nad-precursor-restoration': { x: 430, y: 157, band: 'aging-child' },
  'partial-reprogramming': { x: 599, y: 157, band: 'aging-child' },
  'systemic-youth-factors': { x: 768, y: 157, band: 'aging-child' },
  'genome-stability-gate': { x: 92, y: 271, band: 'printing-chain' },
  'stem-cell-supply': { x: 261, y: 271, band: 'printing-chain' },
  'vascularized-volume-printing': { x: 430, y: 271, band: 'printing-chain' },
  'functional-tissue-verification': { x: 599, y: 271, band: 'printing-chain' },
  'host-integration': { x: 768, y: 271, band: 'printing-chain' },
});

function splitLabel(node) {
  if (SHORT_LABELS[node.id]) return SHORT_LABELS[node.id];
  const base = node.label.replace(/\s*\([^)]*\)\s*/g, '').trim();
  if (base.length <= 18) return [base, node.layer];
  const words = base.split(/\s+/);
  let line1 = '';
  const rest = [];
  for (const word of words) {
    if (!line1 || (line1.length + 1 + word.length <= 18 && !rest.length)) {
      line1 = line1 ? `${line1} ${word}` : word;
    } else {
      rest.push(word);
    }
  }
  const line2 = rest.join(' ').slice(0, 20);
  return [line1.slice(0, 20), line2 || node.layer];
}

export function buildProgramGraphLayout(
  nodes = getProgramNodes(),
  tissueTargets = getTissueTargets(),
) {
  if (!Array.isArray(nodes) || !nodes.length) throw new RangeError('Program graph needs nodes');
  const byId = new Map(nodes.map(n => [n.id, n]));
  const atlasByProgramNode = new Map();
  for (const target of tissueTargets) {
    const nodeId = target.relatedIds?.programNode;
    if (!nodeId) continue;
    if (!atlasByProgramNode.has(nodeId)) atlasByProgramNode.set(nodeId, []);
    atlasByProgramNode.get(nodeId).push({
      id: target.id,
      label: target.label,
      region: target.region,
      status: target.status,
    });
  }

  const positioned = nodes.map((node, index) => {
    const fallbackCol = index % 5;
    const fallbackRow = Math.floor(index / 5);
    const pos = CANONICAL_POSITIONS[node.id] ?? {
      x: 92 + fallbackCol * 169,
      y: 53 + fallbackRow * 108,
      band: 'dynamic',
    };
    const [line1, line2] = splitLabel(node);
    return {
      ...node,
      x: pos.x,
      y: pos.y,
      band: pos.band,
      width: NODE_BOX.width,
      height: NODE_BOX.height,
      shortTitle: line1,
      shortSubtitle: line2,
      linkedAtlasTargets: atlasByProgramNode.get(node.id) ?? [],
    };
  });

  const posById = new Map(positioned.map(n => [n.id, n]));
  const edges = [];
  for (const node of positioned) {
    for (const depId of node.dependencyIds) {
      const from = posById.get(depId);
      if (!from || !byId.has(depId)) throw new RangeError(`Dangling dependency edge ${depId} -> ${node.id}`);
      const sameRow = Math.abs(from.y - node.y) < 1;
      edges.push({
        id: `${depId}->${node.id}`,
        fromId: depId,
        toId: node.id,
        orientation: sameRow ? 'horizontal' : 'vertical',
        x1: sameRow ? from.x + from.width / 2 : from.x,
        y1: sameRow ? from.y : from.y + from.height / 2,
        x2: sameRow ? node.x - node.width / 2 : node.x,
        y2: sameRow ? node.y : node.y - node.height / 2,
      });
    }
  }

  return {
    viewBox: PROGRAM_GRAPH_VIEWBOX,
    nodes: positioned,
    edges,
  };
}

export function inspectProgramNode(
  nodeId,
  nodes = getProgramNodes(),
  tissueTargets = getTissueTargets(),
) {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const node = byId.get(nodeId);
  if (!node) throw new RangeError(`Unknown research program node: ${String(nodeId)}`);

  // Upstream transitive prerequisites in topological foundation-first (post-order) stack order
  const upstreamSet = new Set();
  const visitedUp = new Set();
  function walkUp(id) {
    for (const depId of byId.get(id).dependencyIds) {
      if (visitedUp.has(depId)) continue;
      visitedUp.add(depId);
      walkUp(depId);
      upstreamSet.add(depId);
    }
  }
  walkUp(nodeId);

  // Downstream transitive dependents
  const dependents = new Map(nodes.map(n => [n.id, []]));
  for (const n of nodes) {
    for (const depId of n.dependencyIds) dependents.get(depId)?.push(n.id);
  }
  const downstreamSet = new Set();
  function walkDown(id) {
    for (const childId of dependents.get(id) ?? []) {
      if (downstreamSet.has(childId)) continue;
      downstreamSet.add(childId);
      walkDown(childId);
    }
  }
  walkDown(nodeId);

  // Evidence floor for selecting this single node (including its prerequisites)
  const tierRank = new Map(PROGRAM_TIERS.map((t, i) => [t, i]));
  let floorRank = tierRank.get(node.tier) ?? 0;
  for (const id of upstreamSet) floorRank = Math.max(floorRank, tierRank.get(byId.get(id).tier) ?? 0);
  const evidenceFloor = PROGRAM_TIERS[floorRank];

  // Canonical evaluator cross-check when using the repository's 13-node catalog
  let programEvaluation = null;
  try {
    programEvaluation = evaluateResearchProgram({ selectedNodeIds: [nodeId] });
  } catch {
    programEvaluation = null;
  }

  const upstreamNodes = [...upstreamSet].map(id => byId.get(id));
  const downstreamNodes = [...downstreamSet].map(id => byId.get(id));
  const firstOrderInferences = [
    ...upstreamNodes.map(n => ({ id: n.id, label: n.label, role: 'prerequisite', tier: n.tier, inference: n.inference })),
    { id: node.id, label: node.label, role: 'focused', tier: node.tier, inference: node.inference },
  ];
  const linkedAtlasTargets = tissueTargets
    .filter(target => target.relatedIds?.programNode === nodeId)
    .map(target => ({
      id: target.id,
      label: target.label,
      region: target.region,
      status: target.status,
      openQuestion: target.openQuestion,
    }));

  return {
    node: structuredClone(node),
    upstreamIds: [...upstreamSet],
    downstreamIds: [...downstreamSet],
    upstreamNodes: upstreamNodes.map(n => ({ id: n.id, label: n.label, tier: n.tier })),
    downstreamNodes: downstreamNodes.map(n => ({ id: n.id, label: n.label, tier: n.tier })),
    evidenceFloor: programEvaluation?.programFloor ?? evidenceFloor,
    firstOrderInferences,
    openQuestions: [...node.openQuestions],
    linkedAtlasTargets,
  };
}
