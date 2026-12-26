// Interactive, keyboard-accessible 13-node Research Program SVG DAG & node inspector.
// Strictly textContent-only DOM/SVG rendering; highlights upstream prerequisites,
// downstream dependents, first-order inferences, evidence floor, and linked Tissue Atlas targets.
import { buildProgramGraphLayout, inspectProgramNode } from './research-program-graph.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TIER_STROKE = Object.freeze({
  'human-measured': '#176c65',
  'mouse-measured': '#8a5a1e',
  'animal-or-in-vitro': '#7a4d78',
  'review-supported': '#3f6a8a',
  theory: '#8b3a3a',
});

export function createResearchProgramGraphUI({
  elements: $,
  getSelectedBuildIds = () => [],
  onToggleBuildNode = () => {},
  onOpenAtlasTarget = () => {},
} = {}) {
  if (typeof $ !== 'function') throw new TypeError('Research program graph UI requires elements lookup');
  let disposed = false;
  const layout = buildProgramGraphLayout();
  let focusedNodeId = 'vascularized-volume-printing';
  const nodeListeners = [];
  const inspectorListeners = [];

  const el = (tag, text = '') => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const svgEl = (tag, attrs = {}, text = '') => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text) node.textContent = text;
    return node;
  };
  const clearListeners = list => {
    for (const remove of list.splice(0)) remove();
  };
  const listenOn = (list, target, event, handler) => {
    if (!target?.addEventListener) return;
    target.addEventListener(event, handler);
    list.push(() => target.removeEventListener?.(event, handler));
  };

  function moveFocusByIndex(currentId, delta) {
    const idx = layout.nodes.findIndex(n => n.id === currentId);
    if (idx < 0) return;
    const nextIdx = (idx + delta + layout.nodes.length) % layout.nodes.length;
    focusedNodeId = layout.nodes[nextIdx].id;
    render({ restoreFocus: true });
  }

  function renderInspector(inspection, buildIds) {
    const panel = $('program-dag-inspector');
    if (!panel) return;
    const preserveToggleFocus = globalThis.document?.activeElement?.id === 'program-dag-toggle-build';
    clearListeners(inspectorListeners);
    panel.replaceChildren();

    const head = el('div');
    head.className = 'dag-inspector-head';
    const title = el('h3', `${inspection.node.label}`);
    const badge = el('span', `${inspection.node.layer} · node tier: ${inspection.node.tier} · stack floor: ${inspection.evidenceFloor}`);
    badge.className = 'dag-tier-pill';
    head.append(title, badge);
    panel.append(head);

    const inBuild = buildIds.includes(inspection.node.id);
    const toggleBtn = el('button', inBuild ? 'Remove from BUILD stack' : 'Add to BUILD stack');
    toggleBtn.type = 'button';
    toggleBtn.id = 'program-dag-toggle-build';
    toggleBtn.setAttribute('aria-pressed', String(inBuild));
    listenOn(inspectorListeners, toggleBtn, 'click', () => {
      if (disposed) return;
      onToggleBuildNode(inspection.node.id);
    });
    panel.append(toggleBtn);

    const grid = el('div');
    grid.className = 'dag-inspector-grid';

    const upBox = el('div');
    upBox.append(el('strong', `Upstream prerequisites (${inspection.upstreamNodes.length})`));
    const upList = el('ul');
    if (inspection.upstreamNodes.length) {
      for (const n of inspection.upstreamNodes) upList.append(el('li', `${n.label} (${n.tier})`));
    } else {
      upList.append(el('li', 'Root node — no upstream prerequisites in this catalog.'));
    }
    upBox.append(upList);

    const downBox = el('div');
    downBox.append(el('strong', `Downstream dependents (${inspection.downstreamNodes.length})`));
    const downList = el('ul');
    if (inspection.downstreamNodes.length) {
      for (const n of inspection.downstreamNodes) downList.append(el('li', `${n.label} (${n.tier})`));
    } else {
      downList.append(el('li', 'Leaf node — no downstream nodes depend on this node.'));
    }
    downBox.append(downList);

    const atlasBox = el('div');
    atlasBox.append(el('strong', `Linked Tissue Atlas targets (${inspection.linkedAtlasTargets.length})`));
    const atlasList = el('ul');
    if (inspection.linkedAtlasTargets.length) {
      for (const target of inspection.linkedAtlasTargets) {
        const li = el('li');
        const btn = el('button', `${target.label} [${target.status}]`);
        btn.type = 'button';
        btn.className = 'dag-atlas-link';
        listenOn(inspectorListeners, btn, 'click', () => {
          if (!disposed) onOpenAtlasTarget(target.id);
        });
        li.append(btn);
        atlasList.append(li);
      }
    } else {
      atlasList.append(el('li', 'No direct Tissue Atlas target linked to this node.'));
    }
    atlasBox.append(atlasList);

    grid.append(upBox, downBox, atlasBox);
    panel.append(grid);

    const infHeading = el('strong', 'First-order inferences (stack order · theory statements)');
    const infList = el('ol');
    for (const item of inspection.firstOrderInferences) {
      infList.append(el('li', `[${item.role} · ${item.tier}] ${item.id}: ${item.inference}`));
    }
    panel.append(infHeading, infList);

    const qNote = el('p', `Open question: ${inspection.openQuestions.join(' ')}`);
    qNote.className = 'micro';
    panel.append(qNote);
    if (preserveToggleFocus) toggleBtn.focus?.();
  }

  function render({ restoreFocus = false } = {}) {
    if (disposed) return;
    const svg = $('program-dag');
    const buildIds = getSelectedBuildIds();
    const inspection = inspectProgramNode(focusedNodeId);
    const upstreamSet = new Set(inspection.upstreamIds);
    const downstreamSet = new Set(inspection.downstreamIds);

    if (svg) {
      clearListeners(nodeListeners);
      svg.setAttribute('viewBox', `0 0 ${layout.viewBox.width} ${layout.viewBox.height}`);
      svg.setAttribute('role', 'group');
      svg.setAttribute(
        'aria-label',
        `Interactive 13-node Research Program dependency graph. Focused node: ${inspection.node.label}, ${inspection.upstreamIds.length} upstream prerequisite(s), ${inspection.downstreamIds.length} downstream dependent(s), stack floor ${inspection.evidenceFloor}.`,
      );
      svg.replaceChildren();
      svg.append(svgEl('title', {}, '13-node Research Program dependency graph (BUILD / STACK / INFER)'));

      // Arrowhead marker definitions
      const defs = svgEl('defs');
      for (const [id, fill] of [['dag-arrow', '#7d9891'], ['dag-arrow-up', '#176c65'], ['dag-arrow-down', '#9b6428']]) {
        const marker = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
        marker.append(svgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill }));
        defs.append(marker);
      }
      svg.append(defs);

      // Clean swimlane frames
      svg.append(svgEl('rect', { x: 8, y: 4, width: 844, height: 194, rx: 10, fill: '#f6faf8', stroke: '#dce7e3' }));
      svg.append(svgEl('text', { x: 18, y: 18, 'font-size': 9.5, 'font-weight': 700, fill: '#376d69' }, 'MEASUREMENT & AGING MECHANISMS'));
      svg.append(svgEl('rect', { x: 8, y: 212, width: 844, height: 112, rx: 10, fill: '#f6faf8', stroke: '#dce7e3' }));
      svg.append(svgEl('text', { x: 18, y: 228, 'font-size': 9.5, 'font-weight': 700, fill: '#376d69' }, 'PRINTING CAPABILITY STACK (SEQUENTIAL PREREQUISITES)'));

      // Draw edges
      for (const edge of layout.edges) {
        const isUp = (edge.toId === focusedNodeId || upstreamSet.has(edge.toId)) && upstreamSet.has(edge.fromId);
        const isDown = (edge.fromId === focusedNodeId || downstreamSet.has(edge.fromId)) && downstreamSet.has(edge.toId);
        const stroke = isUp ? '#176c65' : isDown ? '#9b6428' : '#96ada7';
        const marker = isUp ? 'url(#dag-arrow-up)' : isDown ? 'url(#dag-arrow-down)' : 'url(#dag-arrow)';
        const strokeWidth = (isUp || isDown) ? 2.2 : 1.2;
        if (edge.orientation === 'horizontal') {
          svg.append(svgEl('line', {
            x1: edge.x1, y1: edge.y1, x2: edge.x2 - 2, y2: edge.y2,
            stroke, 'stroke-width': strokeWidth, 'marker-end': marker,
          }));
        } else {
          const midY = (edge.y1 + edge.y2) / 2;
          const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2 - 2}`;
          svg.append(svgEl('path', {
            d, fill: 'none', stroke, 'stroke-width': strokeWidth, 'marker-end': marker,
          }));
        }
      }

      // Draw interactive nodes
      let focusedGroup = null;
      for (const node of layout.nodes) {
        const isFocused = node.id === focusedNodeId;
        const isUp = upstreamSet.has(node.id);
        const isDown = downstreamSet.has(node.id);
        const inBuild = buildIds.includes(node.id);
        const fill = isFocused ? '#173f46' : isUp ? '#dff0ea' : isDown ? '#f8edd8' : '#ffffff';
        const textFill = isFocused ? '#ffffff' : '#183c42';
        const subFill = isFocused ? '#cfe7e0' : '#4f696d';
        const stroke = isFocused ? '#0e282d' : isUp ? '#176c65' : isDown ? '#9b6428' : (TIER_STROKE[node.tier] || '#9bb2ac');
        const roleState = isFocused ? 'focused' : isUp ? 'upstream prerequisite' : isDown ? 'downstream dependent' : 'unrelated';

        const g = svgEl('g', {
          tabindex: '0',
          role: 'button',
          class: 'dag-node',
          'data-program-node': node.id,
          'aria-pressed': String(isFocused),
          'aria-label': `${node.label}, ${node.tier}, ${roleState}${inBuild ? ', in BUILD stack' : ''}${node.linkedAtlasTargets.length ? `, linked to ${node.linkedAtlasTargets.length} Tissue Atlas target(s)` : ''}`,
        });
        g.append(svgEl('rect', {
          x: node.x - node.width / 2,
          y: node.y - node.height / 2,
          width: node.width,
          height: node.height,
          rx: 7,
          fill,
          stroke,
          'stroke-width': isFocused || inBuild ? 2.4 : 1.3,
        }));
        if (inBuild) {
          g.append(svgEl('circle', {
            cx: node.x + node.width / 2 - 9,
            cy: node.y - node.height / 2 + 9,
            r: 4,
            fill: isFocused ? '#8ed0bf' : '#176c65',
          }));
        }
        g.append(svgEl('text', {
          x: node.x, y: node.y - 10, 'font-size': 10, 'font-weight': 650, 'text-anchor': 'middle', fill: textFill,
        }, node.shortTitle));
        g.append(svgEl('text', {
          x: node.x, y: node.y + 3, 'font-size': 8.8, 'text-anchor': 'middle', fill: subFill,
        }, node.shortSubtitle));
        g.append(svgEl('text', {
          x: node.x, y: node.y + 18, 'font-size': 8.2, 'text-anchor': 'middle', fill: isFocused ? '#9dd8cb' : (TIER_STROKE[node.tier] || '#4f696d'),
        }, node.tier));

        const activate = () => {
          if (disposed) return;
          focusedNodeId = node.id;
          render({ restoreFocus: false });
        };
        listenOn(nodeListeners, g, 'click', activate);
        listenOn(nodeListeners, g, 'keydown', event => {
          if (disposed) return;
          if (event.key === 'Enter') {
            event.preventDefault?.();
            focusedNodeId = node.id;
            render({ restoreFocus: true });
          } else if (event.key === ' ') {
            event.preventDefault?.();
          } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault?.();
            moveFocusByIndex(node.id, 1);
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault?.();
            moveFocusByIndex(node.id, -1);
          } else if (event.key === 'Home') {
            event.preventDefault?.();
            focusedNodeId = layout.nodes[0].id;
            render({ restoreFocus: true });
          } else if (event.key === 'End') {
            event.preventDefault?.();
            focusedNodeId = layout.nodes.at(-1).id;
            render({ restoreFocus: true });
          }
        });
        listenOn(nodeListeners, g, 'keyup', event => {
          if (!disposed && event.key === ' ') {
            focusedNodeId = node.id;
            render({ restoreFocus: true });
          }
        });
        if (isFocused) focusedGroup = g;
        svg.append(g);
      }

      // Legend below Band 2 (well clear of y=324, inside height=396)
      const legend = [
        { x: 18, fill: '#173f46', stroke: '#0e282d', label: 'Focused node' },
        { x: 150, fill: '#dff0ea', stroke: '#176c65', label: 'Upstream prerequisite' },
        { x: 325, fill: '#f8edd8', stroke: '#9b6428', label: 'Downstream dependent' },
        { x: 505, fill: '#ffffff', stroke: '#176c65', dot: true, label: 'Checked in BUILD stack' },
      ];
      for (const item of legend) {
        svg.append(svgEl('rect', {
          x: item.x, y: 344, width: 12, height: 12, rx: 2,
          fill: item.fill, stroke: item.stroke, 'stroke-width': 1.4,
        }));
        if (item.dot) {
          svg.append(svgEl('circle', { cx: item.x + 9, cy: 347, r: 2.5, fill: '#176c65' }));
        }
        svg.append(svgEl('text', { x: item.x + 18, y: 354, 'font-size': 9.5, fill: '#2c4a49' }, item.label));
      }
      svg.append(svgEl('text', { x: 18, y: 378, 'font-size': 9.2, fill: '#526a65' }, 'Use Tab, Arrow keys, Enter or Space to inspect nodes. Stack ordering is conceptual dependency closure, never effect multiplication.'));

      if (restoreFocus) focusedGroup?.focus?.();
    }

    renderInspector(inspection, buildIds);
  }

  render();

  return {
    render: () => render({ restoreFocus: false }),
    focusNode(nodeId) {
      if (disposed) return;
      inspectProgramNode(nodeId);
      focusedNodeId = nodeId;
      render({ restoreFocus: false });
    },
    getFocusedNodeId: () => focusedNodeId,
    dispose() {
      if (disposed) return;
      disposed = true;
      clearListeners(nodeListeners);
      clearListeners(inspectorListeners);
    },
  };
}
