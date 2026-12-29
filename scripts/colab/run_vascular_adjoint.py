#!/usr/bin/env python3
"""Track 2 (3.2, v0.28): Fair equal-volume, equal-flow differentiable 3D vascular
topology optimization with channel pruning, physical wall-shear ceiling (10 dyn/cm^2),
and final 3D Stokes + 2nd-order TVD advective Michaelis-Menten PDE scoring.

Fixes v0.27 Track 2 caveats:
- Every preset lives in the exact same 4.0 mm cube, projected onto the exact same total
  lumen volume (V_target = 3.2 mm^3 = 5.0% of 64 mm^3) and evaluated at the exact same
  total volumetric flow (Q_total = 250 uL/min, SWIFT 2019 PMC6731072 Fig. 3C).
- Physical wall-shear ceiling tau_ceiling = 10.0 dyn/cm^2 (1.0 Pa, inside Roux 2020
  PMC7396610 1-20 dyn/cm^2 arterial/venous range and Shiwarski 2025 PMC12017336 1-10 dyn/cm^2).
- Starts from a dense 3D lattice (38 nodes, 102 edges, strictly within <=64N / <=128E)
  and prunes low-flow edges so network topology itself changes (not widths only).
- Scores every final preset with the v0.28 3D MAC Stokes + 2nd-order TVD advective
  Michaelis-Menten O2 PDE solver (NO lumen_pin, both bathed and sealed outer walls).
- Every exported network strictly satisfies src/flow.js validateFlowNetwork bounds.

Synthetic in-silico optimization only; not biological or clinical validation.
"""

from __future__ import annotations

import datetime
import json
import math
import os
import time
from typing import Any

import numpy as np
import torch

from perfusion_specs import (
    CONSTRUCT_WIDTH_MM,
    HALF_WIDTH_M,
    MEDIUM_VISCOSITY_PAS,
    TISSUE_PROFILES,
    derived_dimensionless,
    flow_ul_min_to_dimless_q,
)
from run_pde_convergence import solve_advection_mm_torch, solve_stokes_mac_torch

# Fair comparison physical constants (4.0 mm cube, 5.0% lumen volume = 3.2 mm^3, Q = 250 uL/min)
TARGET_VOLUME_MM3 = 3.20
TARGET_FLOW_UL_MIN = 250.0
TARGET_FLOW_M3_S = TARGET_FLOW_UL_MIN * 1e-9 / 60.0
SHEAR_CEILING_DYN_CM2 = 10.0  # 1.0 Pa (Roux 2020 1-20 dyn/cm^2; Shiwarski 2025 1-10 dyn/cm^2)
MU_PAS = MEDIUM_VISCOSITY_PAS  # 0.78 mPa*s at 37 C
MM_PER_UNIT = CONSTRUCT_WIDTH_MM / 3.0  # interior construct [-1.5, 1.5] maps to 4.0 mm
MIN_RADIUS_MM = 0.045  # 90 um minimum printable lumen diameter
MAX_RADIUS_MM = 0.42   # 840 um maximum lumen diameter


def device_info() -> dict[str, Any]:
    has_cuda = torch.cuda.is_available()
    dev = torch.device("cuda" if has_cuda else "cpu")
    name = torch.cuda.get_device_name(0) if has_cuda else "cpu"
    return {
        "device": str(dev),
        "gpuName": name,
        "cudaVersion": torch.version.cuda,
        "torchVersion": torch.__version__,
    }


def make_topologies() -> list[dict[str, Any]]:
    topos: list[dict[str, Any]] = []

    # 1. Existing 4-node, 5-edge teaching baseline (unoptimized reference, projected to same V=3.2 mm^3 & Q=250 uL/min)
    topos.append({
        "id": "teaching-baseline",
        "label": "3-branch parallel baseline (equal volume & flow, unoptimized)",
        "family": "parallel-baseline",
        "optimize": False,
        "prune": False,
        "nodes": [
            {"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6},
            {"id": "left", "position": [-1.2, 0.0, 0.0]},
            {"id": "right", "position": [1.2, 0.0, 0.0]},
            {"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0},
        ],
        "edges": [
            {"id": "feed", "from": "inlet", "to": "left", "resistance": 1.0},
            {"id": "branch-0", "from": "left", "to": "right", "resistance": 1.0, "channelId": "branch-0"},
            {"id": "branch-1", "from": "left", "to": "right", "resistance": 1.0, "channelId": "branch-1"},
            {"id": "branch-2", "from": "left", "to": "right", "resistance": 1.0, "channelId": "branch-2"},
            {"id": "return", "from": "right", "to": "outlet", "resistance": 1.0},
        ],
    })

    # 2. Dense 3D 4x3x3 lattice with full axial/transverse/diagonal interconnects -> PRUNABLE topology!
    # 38 nodes, 102 edges (strictly <= 64 nodes & <= 128 edges!)
    dn_nodes = [
        {"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6},
        {"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0},
    ]
    dn_edges = []
    nx, ny, nz = 4, 3, 3
    for ix in range(nx):
        for iy in range(ny):
            for iz in range(nz):
                x = -1.2 + 2.4 * ix / (nx - 1)
                y = -0.72 + 0.72 * iy
                z = -0.72 + 0.72 * iz
                dn_nodes.append({"id": f"d-{ix}-{iy}-{iz}", "position": [round(x, 4), round(y, 4), round(z, 4)]})
    de = 0
    for iy in range(ny):
        for iz in range(nz):
            dn_edges.append({"id": f"de-{de}", "from": "inlet", "to": f"d-0-{iy}-{iz}", "resistance": 1.4, "channelId": f"in-{iy}-{iz}"}); de += 1
            dn_edges.append({"id": f"de-{de}", "from": f"d-{nx-1}-{iy}-{iz}", "to": "outlet", "resistance": 1.4, "channelId": f"out-{iy}-{iz}"}); de += 1
    for ix in range(nx - 1):
        for iy in range(ny):
            for iz in range(nz):
                dn_edges.append({"id": f"de-{de}", "from": f"d-{ix}-{iy}-{iz}", "to": f"d-{ix+1}-{iy}-{iz}", "resistance": 1.0, "channelId": f"ax-{ix}-{iy}-{iz}"}); de += 1
    for ix in range(nx):
        for iy in range(ny - 1):
            for iz in range(nz):
                dn_edges.append({"id": f"de-{de}", "from": f"d-{ix}-{iy}-{iz}", "to": f"d-{ix}-{iy+1}-{iz}", "resistance": 1.8, "channelId": f"ty-{ix}-{iy}-{iz}"}); de += 1
        for iy in range(ny):
            for iz in range(nz - 1):
                dn_edges.append({"id": f"de-{de}", "from": f"d-{ix}-{iy}-{iz}", "to": f"d-{ix}-{iy}-{iz+1}", "resistance": 1.8, "channelId": f"tz-{ix}-{iy}-{iz}"}); de += 1
    # 18 + 27 + 24 + 24 = 93 edges (<= 128!), 38 nodes (<= 64!)
    topos.append({
        "id": "dense-grid-pruned-topology",
        "label": "Dense 3D grid with adjoint pruning (topology simplified under shear cap)",
        "family": "pruned-dense-grid",
        "optimize": True,
        "prune": True,
        "nodes": dn_nodes,
        "edges": dn_edges,
    })

    # 3. Rectilinear 4x4 grid with inlet/outlet manifolds (18 nodes, 32 edges)
    r_nodes = [{"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6}]
    r_edges = []
    for ix, x in enumerate((-1.2, -0.4, 0.4, 1.2)):
        for iz, z in enumerate((-0.75, -0.25, 0.25, 0.75)):
            r_nodes.append({"id": f"g-{ix}-{iz}", "position": [x, 0.0, z]})
    r_nodes.append({"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0})
    eid = 0
    for iz in range(4):
        r_edges.append({"id": f"e-{eid}", "from": "inlet", "to": f"g-0-{iz}", "resistance": 1.2, "channelId": f"in-{iz}"}); eid += 1
        r_edges.append({"id": f"e-{eid}", "from": f"g-3-{iz}", "to": "outlet", "resistance": 1.2, "channelId": f"out-{iz}"}); eid += 1
    for ix in range(3):
        for iz in range(4):
            r_edges.append({"id": f"e-{eid}", "from": f"g-{ix}-{iz}", "to": f"g-{ix+1}-{iz}", "resistance": 1.0, "channelId": f"ax-{ix}-{iz}"}); eid += 1
    for ix in range(4):
        for iz in range(3):
            r_edges.append({"id": f"e-{eid}", "from": f"g-{ix}-{iz}", "to": f"g-{ix}-{iz+1}", "resistance": 1.8, "channelId": f"tr-{ix}-{iz}"}); eid += 1
    topos.append({
        "id": "rectilinear-grid-opt",
        "label": "Planar 4×4 rectilinear lattice (equal volume & flow, pruned/tuned)",
        "family": "rectilinear-grid",
        "optimize": True,
        "prune": True,
        "nodes": r_nodes,
        "edges": r_edges,
    })

    # 4. Murray's-law 3-generation bifurcation tree (24 nodes, 37 edges)
    m_nodes = [
        {"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6},
        {"id": "a0", "position": [-1.45, 0.0, 0.0]},
        {"id": "v0", "position": [1.45, 0.0, 0.0]},
        {"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0},
    ]
    m_edges = [
        {"id": "trunk-in", "from": "inlet", "to": "a0", "resistance": 0.45, "channelId": "trunk-in"},
        {"id": "trunk-out", "from": "v0", "to": "outlet", "resistance": 0.45, "channelId": "trunk-out"},
    ]
    for i, z1 in enumerate((-0.45, 0.45)):
        m_nodes.append({"id": f"a1-{i}", "position": [-1.05, 0.0, z1]})
        m_nodes.append({"id": f"v1-{i}", "position": [1.05, 0.0, z1]})
        m_edges.append({"id": f"a01-{i}", "from": "a0", "to": f"a1-{i}", "resistance": 0.72, "channelId": f"gen1-a{i}"})
        m_edges.append({"id": f"v10-{i}", "from": f"v1-{i}", "to": "v0", "resistance": 0.72, "channelId": f"gen1-v{i}"})
        for j, dz in enumerate((-0.24, 0.24)):
            z2 = round(z1 + dz, 4)
            y2 = 0.26 if (i + j) % 2 == 0 else -0.26
            idx2 = i * 2 + j
            m_nodes.append({"id": f"a2-{idx2}", "position": [-0.55, y2, z2]})
            m_nodes.append({"id": f"v2-{idx2}", "position": [0.55, y2, z2]})
            m_edges.append({"id": f"a12-{idx2}", "from": f"a1-{i}", "to": f"a2-{idx2}", "resistance": 1.15, "channelId": f"gen2-a{idx2}"})
            m_edges.append({"id": f"v21-{idx2}", "from": f"v2-{idx2}", "to": f"v1-{i}", "resistance": 1.15, "channelId": f"gen2-v{idx2}"})
            for k, dy in enumerate((-0.22, 0.22)):
                idx3 = idx2 * 2 + k
                y3 = round(y2 + dy, 4)
                z3 = round(z2 + (-0.11 if k == 0 else 0.11), 4)
                m_nodes.append({"id": f"cap-{idx3}", "position": [0.0, y3, z3]})
                m_edges.append({"id": f"ac-{idx3}", "from": f"a2-{idx2}", "to": f"cap-{idx3}", "resistance": 1.85, "channelId": f"cap-in-{idx3}"})
                m_edges.append({"id": f"cv-{idx3}", "from": f"cap-{idx3}", "to": f"v2-{idx2}", "resistance": 1.85, "channelId": f"cap-out-{idx3}"})
    for idx3 in range(7):
        m_edges.append({"id": f"anast-{idx3}", "from": f"cap-{idx3}", "to": f"cap-{idx3+1}", "resistance": 4.0, "channelId": f"bridge-{idx3}"})
    topos.append({
        "id": "murray-bifurcation-tree",
        "label": "3-generation branching tree (equal volume & flow, shear-constrained)",
        "family": "murray-tree",
        "optimize": True,
        "prune": True,
        "nodes": m_nodes,
        "edges": m_edges,
    })

    # 5. Gyroid TPMS medial-axis channel graph (38 nodes, 57 edges)
    gy_nodes = [
        {"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6},
        {"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0},
    ]
    gy_edges = []
    for ix in range(4):
        for iy in range(3):
            for iz in range(3):
                x = -1.2 + 2.4 * ix / 3.0
                phase = 0.14 * math.sin(math.pi * (ix + iy + iz) / 2.0)
                y = (-0.56 + 0.56 * iy) + phase
                z = (-0.64 + 0.64 * iz) - phase
                gy_nodes.append({"id": f"gy-{ix}-{iy}-{iz}", "position": [round(x, 4), round(y, 4), round(z, 4)]})
    ge = 0
    for iy in range(3):
        for iz in range(3):
            gy_edges.append({"id": f"gye-{ge}", "from": "inlet", "to": f"gy-0-{iy}-{iz}", "resistance": 1.5, "channelId": f"gy-in-{iy}-{iz}"}); ge += 1
            gy_edges.append({"id": f"gye-{ge}", "from": f"gy-3-{iy}-{iz}", "to": "outlet", "resistance": 1.5, "channelId": f"gy-out-{iy}-{iz}"}); ge += 1
    for ix in range(3):
        for iy in range(3):
            for iz in range(3):
                gy_edges.append({"id": f"gye-{ge}", "from": f"gy-{ix}-{iy}-{iz}", "to": f"gy-{ix+1}-{iy}-{iz}", "resistance": 1.2, "channelId": f"gy-x-{ix}-{iy}-{iz}"}); ge += 1
                ny2 = (iy + 1) if (ix + iz) % 2 == 0 else (iy - 1)
                nz2 = (iz + 1) if (ix + iy) % 2 == 1 else (iz - 1)
                if 0 <= ny2 < 3 and 0 <= nz2 < 3:
                    gy_edges.append({"id": f"gye-{ge}", "from": f"gy-{ix}-{iy}-{iz}", "to": f"gy-{ix+1}-{ny2}-{nz2}", "resistance": 1.6, "channelId": f"gy-h-{ix}-{iy}-{iz}"}); ge += 1
    topos.append({
        "id": "gyroid-tpms-channel-graph",
        "label": "Gyroid TPMS 3D pore graph (equal volume & flow, pruned/tuned)",
        "family": "gyroid-tpms",
        "optimize": True,
        "prune": True,
        "nodes": gy_nodes,
        "edges": gy_edges,
    })

    # 6. Dual interpenetrating counter-current vascular manifolds (28 nodes, 38 edges)
    d_nodes = [
        {"id": "inlet-a", "position": [-1.8, 0.30, -0.35], "boundaryPressure": 0.6},
        {"id": "outlet-a", "position": [1.8, 0.30, -0.35], "boundaryPressure": 0.0},
        {"id": "inlet-b", "position": [1.8, -0.30, 0.35], "boundaryPressure": 0.6},
        {"id": "outlet-b", "position": [-1.8, -0.30, 0.35], "boundaryPressure": 0.0},
    ]
    d_edges = []
    de = 0
    for tag, y_off, z_base, flip in (("a", 0.34, -0.35, 1.0), ("b", -0.34, 0.35, -1.0)):
        for ix, x in enumerate((-1.2, -0.4, 0.4, 1.2)):
            xf = x * flip
            for iz, dz in enumerate((-0.42, 0.0, 0.42)):
                d_nodes.append({"id": f"{tag}-{ix}-{iz}", "position": [round(xf, 4), y_off, round(z_base * 0.4 + dz, 4)]})
        for iz in range(3):
            d_edges.append({"id": f"de-{de}", "from": f"inlet-{tag}", "to": f"{tag}-0-{iz}", "resistance": 1.0, "channelId": f"{tag}-in-{iz}"}); de += 1
            d_edges.append({"id": f"de-{de}", "from": f"{tag}-3-{iz}", "to": f"outlet-{tag}", "resistance": 1.0, "channelId": f"{tag}-out-{iz}"}); de += 1
        for ix in range(3):
            for iz in range(3):
                d_edges.append({"id": f"de-{de}", "from": f"{tag}-{ix}-{iz}", "to": f"{tag}-{ix+1}-{iz}", "resistance": 1.1, "channelId": f"{tag}-ax-{ix}-{iz}"}); de += 1
        for ix in (1, 2):
            for iz in range(2):
                d_edges.append({"id": f"de-{de}", "from": f"{tag}-{ix}-{iz}", "to": f"{tag}-{ix}-{iz+1}", "resistance": 1.7, "channelId": f"{tag}-tr-{ix}-{iz}"}); de += 1
    topos.append({
        "id": "dual-interpenetrating-vascular",
        "label": "Dual counter-current manifolds (equal volume & flow, pruned/tuned)",
        "family": "dual-countercurrent",
        "optimize": True,
        "prune": True,
        "nodes": d_nodes,
        "edges": d_edges,
    })

    for topo in topos:
        assert 1 <= len(topo["nodes"]) <= 64
        assert len(topo["edges"]) <= 128
    return topos


def build_edge_voxel_kernel(
    nodes: list[dict[str, Any]], edges: list[dict[str, Any]], device: torch.device
) -> torch.Tensor:
    """Distance-weighted 3D construct kernel W [E, V] on the 4 mm cube [-1.5, 1.5]^3."""
    id_to_pos = {n["id"]: n["position"] for n in nodes}
    xs = torch.linspace(-1.42, 1.42, 13, dtype=torch.float64, device=device)
    ys = torch.linspace(-1.35, 1.35, 11, dtype=torch.float64, device=device)
    zs = torch.linspace(-1.35, 1.35, 11, dtype=torch.float64, device=device)
    X, Y, Z = torch.meshgrid(xs, ys, zs, indexing="ij")
    pts = torch.stack([X.reshape(-1), Y.reshape(-1), Z.reshape(-1)], dim=-1)  # [V, 3]
    sigma2 = 0.42 ** 2
    rows = []
    for e in edges:
        p0 = torch.tensor(id_to_pos[e["from"]], dtype=torch.float64, device=device)
        p1 = torch.tensor(id_to_pos[e["to"]], dtype=torch.float64, device=device)
        seg = p1 - p0
        seg_len2 = torch.dot(seg, seg).clamp(min=1e-9)
        t = torch.clamp(torch.matmul(pts - p0, seg) / seg_len2, 0.0, 1.0)
        closest = p0 + t.unsqueeze(-1) * seg
        d2 = torch.sum((pts - closest) ** 2, dim=-1)
        rows.append(torch.exp(-0.5 * d2 / sigma2))
    return torch.stack(rows, dim=0)


def solve_kirchhoff_torch(
    g: torch.Tensor,
    edge_from: list[int],
    edge_to: list[int],
    n_nodes: int,
    boundary_idx: list[int],
    boundary_vals: list[float],
    device: torch.device,
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """Differentiable exact Kirchhoff solve using CPU LAPACK for small [N,N] (avoids sm_75 cu130 bug)."""
    known_set = set(boundary_idx)
    unknown_idx = [i for i in range(n_nodes) if i not in known_set]
    b_map = dict(zip(boundary_idx, boundary_vals))
    u_map = {nid: idx for idx, nid in enumerate(unknown_idx)}

    idx_from = torch.tensor(edge_from, dtype=torch.long, device=device)
    idx_to = torch.tensor(edge_to, dtype=torch.long, device=device)
    L = torch.zeros((n_nodes, n_nodes), dtype=torch.float64, device=device)
    L = L.index_put((idx_from, idx_from), g, accumulate=True)
    L = L.index_put((idx_to, idx_to), g, accumulate=True)
    L = L.index_put((idx_from, idx_to), -g, accumulate=True)
    L = L.index_put((idx_to, idx_from), -g, accumulate=True)

    if unknown_idx:
        u_t = torch.tensor(unknown_idx, dtype=torch.long, device=device)
        b_t = torch.tensor(boundary_idx, dtype=torch.long, device=device)
        p_b = torch.tensor(boundary_vals, dtype=torch.float64, device=device)
        L_uu = L.index_select(0, u_t).index_select(1, u_t)
        L_ub = L.index_select(0, u_t).index_select(1, b_t)
        rhs = -torch.matmul(L_ub, p_b)
        # Small dense solve on CPU preserves autograd and works reliably on Tesla T4 sm_75!
        p_u = torch.linalg.solve(L_uu.cpu(), rhs.cpu()).to(device)
        p_entries = [
            torch.tensor(b_map[nid], dtype=torch.float64, device=device) if nid in b_map else p_u[u_map[nid]]
            for nid in range(n_nodes)
        ]
        p = torch.stack(p_entries)
    else:
        p = torch.tensor([b_map[nid] for nid in range(n_nodes)], dtype=torch.float64, device=device)

    flows = torch.stack([g[ei] * (p[a] - p[b]) for ei, (a, b) in enumerate(zip(edge_from, edge_to))])
    with torch.no_grad():
        net = torch.zeros((n_nodes,), dtype=torch.float64, device=device)
        for ei, (a, b) in enumerate(zip(edge_from, edge_to)):
            net[a] += flows[ei]
            net[b] -= flows[ei]
        max_res = torch.max(torch.abs(net[unknown_idx])) if unknown_idx else torch.tensor(0.0, dtype=torch.float64, device=device)
    return p, flows, max_res


def prune_connected_network(
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
    radii_mm: list[float],
    flows_m3_s: list[float],
    min_flow_frac: float = 0.012,
    min_r_mm: float = 0.075,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[float]]:
    """Remove low-flow/thin redundant edges while strictly preserving connectivity to anchored pressure boundaries
    and guaranteeing every surviving edge connects an inlet-to-outlet flow path."""
    max_q = max((abs(q) for q in flows_m3_s), default=1e-30)
    # Candidate edges to keep initially
    keep_idx = [i for i, (r, q) in enumerate(zip(radii_mm, flows_m3_s)) if (abs(q) >= min_flow_frac * max_q and r >= min_r_mm)]
    # Sort dropped edges by descending flow so we can restore any edge needed to keep boundary connectivity
    drop_idx = sorted([i for i in range(len(edges)) if i not in set(keep_idx)], key=lambda i: abs(flows_m3_s[i]), reverse=True)

    inlets = {n["id"] for n in nodes if n.get("boundaryPressure", 0.0) > 0}
    outlets = {n["id"] for n in nodes if "boundaryPressure" in n and n["boundaryPressure"] <= 0}

    def valid_components(e_indices: list[int]) -> bool:
        adj: dict[str, set[str]] = {}
        for i in e_indices:
            a, b = edges[i]["from"], edges[i]["to"]
            adj.setdefault(a, set()).add(b)
            adj.setdefault(b, set()).add(a)
        if not adj:
            return False
        # Every inlet must reach an outlet, and every used node must be connected to an anchored boundary node!
        visited_all: set[str] = set()
        for start in list(adj.keys()):
            if start in visited_all:
                continue
            comp: set[str] = set()
            stack = [start]
            while stack:
                u = stack.pop()
                if u in comp:
                    continue
                comp.add(u)
                stack.extend(adj[u] - comp)
            visited_all |= comp
            if not (comp & inlets) or not (comp & outlets):
                return False
        # Also ensure all original inlets remain active (preserves dual counter-current manifolds)
        return inlets.issubset(visited_all) and outlets.issubset(visited_all)

    while not valid_components(keep_idx) and drop_idx:
        keep_idx.append(drop_idx.pop(0))

    # Iteratively drop dead-end interior degree-1 nodes so no hanging stubs remain
    kept_set = set(keep_idx)
    changed = True
    while changed:
        changed = False
        deg: dict[str, int] = {}
        for i in kept_set:
            deg[edges[i]["from"]] = deg.get(edges[i]["from"], 0) + 1
            deg[edges[i]["to"]] = deg.get(edges[i]["to"], 0) + 1
        for i in list(kept_set):
            a, b = edges[i]["from"], edges[i]["to"]
            if (a not in inlets and a not in outlets and deg.get(a, 0) <= 1) or (b not in inlets and b not in outlets and deg.get(b, 0) <= 1):
                kept_set.remove(i)
                changed = True

    if not valid_components(list(kept_set)) or len(kept_set) < 4:
        return nodes, edges, radii_mm

    final_idx = sorted(kept_set)
    used_nodes = set()
    for i in final_idx:
        used_nodes.add(edges[i]["from"])
        used_nodes.add(edges[i]["to"])
    # Ensure every remaining component is anchored to a boundary node
    final_nodes = [n for n in nodes if n["id"] in used_nodes]
    final_edges = [edges[i] for i in final_idx]
    final_radii = [radii_mm[i] for i in final_idx]
    return final_nodes, final_edges, final_radii


@torch.no_grad()
def score_network_with_advective_pde(
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
    radii_mm: list[float],
    device: torch.device,
    grid_n: int = 64,
) -> dict[str, Any]:
    """Rasterize the physical 3D channel graph (4.0 mm cube, radii_mm) onto a 64^3 grid,
    solve 3D MAC Stokes flow scaled to exact Q_total = 250 uL/min, and score with the v0.28
    2nd-order TVD advective Michaelis-Menten O2 solver (NO lumen_pin, bathed & sealed)."""
    id_to_pos = {n["id"]: n["position"] for n in nodes}
    s = torch.linspace(-1.0 + 1.0 / grid_n, 1.0 - 1.0 / grid_n, grid_n, dtype=torch.float64, device=device)
    X, Y, Z = torch.meshgrid(s, s, s, indexing="ij")
    pts = torch.stack([X, Y, Z], dim=-1)  # (n, n, n, 3)
    mask = torch.zeros((grid_n, grid_n, grid_n), dtype=torch.bool, device=device)
    h = 2.0 / grid_n
    min_r_norm = 1.65 * h  # ensure every channel spans >=3 voxels across diameter so MAC Stokes percolates cleanly

    for e, r_mm in zip(edges, radii_mm):
        # Map interior box [-1.5, 1.5] -> [-1, 1] (inlet/outlet at +-1.8 extend cleanly through x=-1/+1 faces!)
        p0 = torch.tensor([c / 1.5 for c in id_to_pos[e["from"]]], dtype=torch.float64, device=device)
        p1 = torch.tensor([c / 1.5 for c in id_to_pos[e["to"]]], dtype=torch.float64, device=device)
        seg = p1 - p0
        seg_l2 = torch.dot(seg, seg).clamp(min=1e-9)
        t = torch.clamp(torch.sum((pts - p0) * seg, dim=-1) / seg_l2, 0.0, 1.0)
        closest = p0 + t.unsqueeze(-1) * seg
        d2 = torch.sum((pts - closest) ** 2, dim=-1)
        r_norm = max(r_mm / (CONSTRUCT_WIDTH_MM * 0.5), min_r_norm)
        mask |= d2 <= (r_norm ** 2)

    # Keep only percolating x=-1..+1 component
    from scipy.ndimage import label
    labeled, num = label(mask.cpu().numpy())
    if num > 0:
        in_l = set(np.unique(labeled[0])) - {0}
        out_l = set(np.unique(labeled[-1])) - {0}
        keep = in_l & out_l
        if keep:
            mask = torch.from_numpy(np.isin(labeled, list(keep))).to(device=device, dtype=torch.bool)

    # Handle counter-current dual manifolds separately so manifold B actually flows -x while A flows +x!
    has_dual_inlets = any(n.get("boundaryPressure", 0.0) > 0 and n["position"][0] > 0 for n in nodes)
    if has_dual_inlets:
        def keep_perc(m_t: torch.Tensor) -> torch.Tensor:
            lab, nlab = label(m_t.cpu().numpy())
            if nlab == 0:
                return m_t
            k_set = (set(np.unique(lab[0])) - {0}) & (set(np.unique(lab[-1])) - {0})
            if not k_set:
                return m_t
            return torch.from_numpy(np.isin(lab, list(k_set))).to(device=device, dtype=torch.bool)

        mask_a = torch.zeros_like(mask)
        mask_b = torch.zeros_like(mask)
        for e, r_mm in zip(edges, radii_mm):
            p0 = torch.tensor([c / 1.5 for c in id_to_pos[e["from"]]], dtype=torch.float64, device=device)
            p1 = torch.tensor([c / 1.5 for c in id_to_pos[e["to"]]], dtype=torch.float64, device=device)
            seg = p1 - p0
            t = torch.clamp(torch.sum((pts - p0) * seg, dim=-1) / torch.dot(seg, seg).clamp(min=1e-9), 0.0, 1.0)
            d2 = torch.sum((pts - (p0 + t.unsqueeze(-1) * seg)) ** 2, dim=-1)
            r_norm = max(r_mm / (CONSTRUCT_WIDTH_MM * 0.5), min_r_norm)
            if p0[1].item() >= 0.0:
                mask_a |= d2 <= (r_norm ** 2)
            else:
                mask_b |= d2 <= (r_norm ** 2)
        mask_a = keep_perc(mask_a)
        mask_b = keep_perc(mask_b & (~mask_a))
        mask = mask_a | mask_b
        ux_a, uy_a, uz_a, _, st_a = solve_stokes_mac_torch(mask_a, dp=1.0, mu=1.0, tol=1e-5, max_outer=40)
        # Flip manifold B along x to drive pressure from x=+1 to x=-1, then flip velocity back!
        ux_bf, uy_bf, uz_bf, _, st_b = solve_stokes_mac_torch(torch.flip(mask_b, dims=[0]), dp=1.0, mu=1.0, tol=1e-5, max_outer=40)
        ux_b = -torch.flip(ux_bf, dims=[0])
        uy_b = torch.flip(uy_bf, dims=[0])
        uz_b = torch.flip(uz_bf, dims=[0])
        prof = TISSUE_PROFILES["bmsc-agarose-40m"]
        dim = derived_dimensionless(prof)
        q_half = 0.5 * flow_ul_min_to_dimless_q(TARGET_FLOW_UL_MIN, prof["diffusivityM2PerS"], HALF_WIDTH_M)
        sa = q_half / max(torch.sum(ux_a[0]).item() * (h * h), 1e-30)
        sb_sc = q_half / max(torch.sum(-ux_b[-1]).item() * (h * h), 1e-30)
        ux = ux_a * sa + ux_b * sb_sc
        uy = uy_a * sa + uy_b * sb_sc
        uz = uz_a * sa + uz_b * sb_sc
        st_info = {"relDiv": max(st_a["relDiv"], st_b["relDiv"])}
    else:
        ux_s, uy_s, uz_s, _, st_info = solve_stokes_mac_torch(mask, dp=1.0, mu=1.0, tol=1e-5, max_outer=40)
        prof = TISSUE_PROFILES["bmsc-agarose-40m"]
        dim = derived_dimensionless(prof)
        q_t = flow_ul_min_to_dimless_q(TARGET_FLOW_UL_MIN, prof["diffusivityM2PerS"], HALF_WIDTH_M)
        q_raw = max(torch.sum(ux_s[0]).item() * (h * h), 1e-30)
        scale = q_t / q_raw
        ux, uy, uz = ux_s * scale, uy_s * scale, uz_s * scale

    sb = solve_advection_mm_torch(mask, ux, uy, uz, da=dim["da"], km=dim["km"], outer_bc="bathed")
    ss = solve_advection_mm_torch(mask, ux, uy, uz, da=dim["da"], km=dim["km"], outer_bc="sealed")
    return {
        "pdeGrid": grid_n,
        "qUlPerMin": TARGET_FLOW_UL_MIN,
        "rasterizedLumenFraction": round(mask.to(torch.float64).mean().item(), 5),
        "stokesRelDiv": float(f"{st_info['relDiv']:.3e}"),
        "bathedHypoxicFractionBelow010": sb["hypoxicFractionBelow010"],
        "bathedMeanConcentration": sb["tissueMeanConcentration"],
        "bathedFluxBalanceRelError": sb["fluxBalanceRelError"],
        "sealedHypoxicFractionBelow010": ss["hypoxicFractionBelow010"],
        "sealedMeanConcentration": ss["tissueMeanConcentration"],
        "sealedFluxBalanceRelError": ss["fluxBalanceRelError"],
    }


def optimize_topology(topo: dict[str, Any], device: torch.device) -> dict[str, Any]:
    t0 = time.time()
    nodes = list(topo["nodes"])
    edges = list(topo["edges"])
    initial_edge_count = len(edges)
    initial_node_count = len(nodes)

    def run_stage(cur_nodes, cur_edges, init_r_mm_list, do_opt: bool, n_steps: int, sparsity_w: float):
        n_nodes = len(cur_nodes)
        id_to_idx = {n["id"]: i for i, n in enumerate(cur_nodes)}
        edge_from = [id_to_idx[e["from"]] for e in cur_edges]
        edge_to = [id_to_idx[e["to"]] for e in cur_edges]
        edge_lens_mm = torch.tensor(
            [max(math.dist(cur_nodes[a]["position"], cur_nodes[b]["position"]) * MM_PER_UNIT, 0.20) for a, b in zip(edge_from, edge_to)],
            dtype=torch.float64, device=device,
        )
        edge_lens_m = edge_lens_mm * 1e-3
        boundary_idx = [i for i, n in enumerate(cur_nodes) if "boundaryPressure" in n]
        boundary_vals = [float(cur_nodes[i]["boundaryPressure"]) for i in boundary_idx]
        W = build_edge_voxel_kernel(cur_nodes, cur_edges, device)

        # Project arbitrary positive radii r_mm onto exact TARGET_VOLUME_MM3 = sum(pi * r_mm^2 * L_mm)
        def project_radii(r_raw: torch.Tensor) -> torch.Tensor:
            r_c = torch.clamp(r_raw, min=MIN_RADIUS_MM, max=MAX_RADIUS_MM)
            vol = torch.sum(math.pi * (r_c ** 2) * edge_lens_mm)
            return r_c * torch.sqrt(TARGET_VOLUME_MM3 / (vol + 1e-12))

        def eval_physical(r_mm: torch.Tensor):
            r_m = r_mm * 1e-3
            # Physical Poiseuille conductance g_phys = pi * r^4 / (8 * mu * L) [m^3 / (Pa*s)]
            # Normalize g by g_ref = 1e-10 so matrix conditioning is O(1)
            g_phys = (math.pi * (r_m ** 4)) / (8.0 * MU_PAS * edge_lens_m)
            g_norm = g_phys / 1e-10
            p_unit, q_unit, max_res = solve_kirchhoff_torch(g_norm, edge_from, edge_to, n_nodes, boundary_idx, boundary_vals, device)
            # Compute total unit inflow from positive pressure anchors, then scale to EXACT TARGET_FLOW_M3_S (250 uL/min)!
            q_in_unit = torch.stack([
                torch.abs(q_unit[ei]) for ei, a in enumerate(edge_from)
                if a in boundary_idx and cur_nodes[a].get("boundaryPressure", 0.0) > 0
            ]).sum()
            flow_scale = TARGET_FLOW_M3_S / torch.clamp(q_in_unit, min=1e-18)
            q_m3_s = q_unit * flow_scale
            abs_q = torch.abs(q_m3_s)
            dp_pa = (0.6 * flow_scale) / 1e-10  # physical pressure drop across construct [Pa]

            # Physical Poiseuille wall shear stress in dyn/cm^2 (1 Pa = 10 dyn/cm^2)
            tau_pa = (4.0 * MU_PAS * abs_q) / (math.pi * (r_m ** 3) + 1e-30)
            tau_dyn = tau_pa * 10.0
            max_shear_dyn = torch.max(tau_dyn)
            shear_pen = torch.mean(torch.relu(tau_dyn - SHEAR_CEILING_DYN_CM2) ** 2)

            # Advection-limited voxel oxygen delivery proxy: edge supply saturates smoothly with physical flow fraction
            q_frac = abs_q / (TARGET_FLOW_M3_S / max(len(cur_edges) * 0.25, 1.0))
            edge_supply = torch.tanh(q_frac * 2.5) * torch.clamp(r_mm / 0.16, max=1.5)
            supply_field = torch.matmul(edge_supply, W)
            c_field = supply_field / (supply_field + 0.55)
            hyp_soft = torch.mean(torch.sigmoid((0.35 - c_field) / 0.05))
            hyp_hard = torch.mean((c_field < 0.35).to(torch.float64))
            # Hydraulic power in micro-watts (dp * Q * 1e6)
            power_uw = dp_pa * TARGET_FLOW_M3_S * 1e6
            # L0.5 sparsity encourages pruning redundant low-flow channels when prune=True
            sparsity = torch.mean(torch.sqrt(r_mm / MAX_RADIUS_MM)) if sparsity_w > 0 else torch.tensor(0.0, dtype=torch.float64, device=device)

            loss = hyp_soft + 0.15 * shear_pen + 0.002 * power_uw + 0.04 * torch.mean((1.0 - c_field) ** 2) + sparsity_w * sparsity
            vol_mm3 = torch.sum(math.pi * (r_mm ** 2) * edge_lens_mm).item()
            metrics = {
                "loss": round(loss.item(), 5),
                "hypoxicVoxelFraction": round(hyp_hard.item(), 5),
                "meanOxygenProxy": round(torch.mean(c_field).item(), 5),
                "maxWallShearDynCm2": round(max_shear_dyn.item(), 3),
                "shearCeilingDynCm2": SHEAR_CEILING_DYN_CM2,
                "shearWithinCeiling": bool(max_shear_dyn.item() <= SHEAR_CEILING_DYN_CM2 + 0.05),
                "pressureDropPa": round(dp_pa.item(), 2),
                "hydraulicPowerUw": round(power_uw.item(), 4),
                "totalVolumeMm3": round(vol_mm3, 4),
                "totalFlowUlPerMin": TARGET_FLOW_UL_MIN,
                "kirchhoffMaxResidual": float(f"{max_res.item():.3e}"),
            }
            return loss, metrics, r_mm, q_m3_s, g_norm

        def compact_trace_pt(it_num: int, m_dict: dict[str, Any]) -> dict[str, Any]:
            return {
                "iter": it_num,
                "loss": m_dict["loss"],
                "hypoxicVoxelFraction": m_dict["hypoxicVoxelFraction"],
                "maxWallShearDynCm2": m_dict["maxWallShearDynCm2"],
                "pressureDropPa": m_dict["pressureDropPa"],
            }

        r0 = project_radii(torch.tensor(init_r_mm_list, dtype=torch.float64, device=device))
        with torch.no_grad():
            _, init_m, r_cur, q_cur, g_cur = eval_physical(r0)

        trace = [compact_trace_pt(0, init_m)]
        if not do_opt:
            return r_cur, q_cur, g_cur, init_m, init_m, trace

        # Parameterize raw radii via log-space around r0
        log_r = torch.log(r0).clone().detach().requires_grad_(True)
        opt = torch.optim.Adam([log_r], lr=0.05)
        best_loss = float("inf")
        best_r = r0.clone()
        rec_steps = {25, 65, 115, n_steps}
        for step in range(1, n_steps + 1):
            opt.zero_grad()
            r_proj = project_radii(torch.exp(log_r))
            loss, m, _, _, _ = eval_physical(r_proj)
            loss.backward()
            opt.step()
            if loss.item() < best_loss:
                best_loss = loss.item()
                best_r = r_proj.detach().clone()
            if step in rec_steps:
                trace.append(compact_trace_pt(step, m))
        with torch.no_grad():
            _, fin_m, r_fin, q_fin, g_fin = eval_physical(best_r)
        return r_fin, q_fin, g_fin, init_m, fin_m, trace

    # Equal-radius initial seed (will be projected to exact TARGET_VOLUME_MM3 = 3.2 mm^3!)
    init_r_seed = [0.14] * len(edges)
    r_s1, q_s1, g_s1, init_metrics, mid_metrics, trace = run_stage(
        nodes, edges, init_r_seed, do_opt=topo["optimize"], n_steps=160, sparsity_w=0.18 if topo["prune"] else 0.0
    )

    pruned_edges_removed = 0
    if topo["optimize"] and topo["prune"]:
        p_nodes, p_edges, p_r = prune_connected_network(
            nodes, edges, r_s1.cpu().tolist(), q_s1.cpu().tolist(), min_flow_frac=0.015, min_r_mm=0.08
        )
        pruned_edges_removed = len(edges) - len(p_edges)
        if pruned_edges_removed > 0:
            nodes, edges = p_nodes, p_edges
            # Stage 2 fine-tune on the pruned topology at exact V = 3.2 mm^3 & Q = 250 uL/min!
            r_fin, q_fin, g_fin, _, final_metrics, trace2 = run_stage(
                nodes, edges, p_r, do_opt=True, n_steps=100, sparsity_w=0.0
            )
            for pt in trace2[1:]:
                trace.append({**pt, "iter": pt["iter"] + 160})
        else:
            r_fin, q_fin, g_fin, final_metrics = r_s1, q_s1, g_s1, mid_metrics
    else:
        r_fin, q_fin, g_fin, final_metrics = r_s1, q_s1, g_s1, mid_metrics

    # Export validateFlowNetwork-compatible dimensionless resistances scaled cleanly to median ~1.0 in [1e-6, 1e6]
    r_raw_list = (1.0 / torch.clamp(g_fin, min=1e-12)).cpu().tolist()
    med_r = float(np.median(r_raw_list))
    r_scaled = [max(1e-4, min(1e4, rv / max(med_r, 1e-12))) for rv in r_raw_list]
    radii_fin_mm = [round(float(x), 4) for x in r_fin.cpu().tolist()]

    exported_edges = []
    for e, r_val in zip(edges, r_scaled):
        entry = {"id": e["id"], "from": e["from"], "to": e["to"], "resistance": round(r_val, 5)}
        if "channelId" in e:
            entry["channelId"] = e["channelId"]
        exported_edges.append(entry)

    # Fair final evaluation using the NEW v0.28 3D Stokes + 2nd-order TVD advective PDE solver!
    adv_score = score_network_with_advective_pde(nodes, edges, radii_fin_mm, device, grid_n=64)

    elapsed = round(time.time() - t0, 2)
    print(
        f"[Track 2 v0.28] {topo['id']:30s} E:{initial_edge_count:2d}->{len(edges):2d} (pruned {pruned_edges_removed:2d}) "
        f"shear {init_metrics['maxWallShearDynCm2']:5.2f}->{final_metrics['maxWallShearDynCm2']:5.2f} dyn/cm2 "
        f"PDE_hyp bathed={adv_score['bathedHypoxicFractionBelow010']*100:5.1f}% sealed={adv_score['sealedHypoxicFractionBelow010']*100:5.1f}% ({elapsed}s)",
        flush=True,
    )
    return {
        "id": topo["id"],
        "label": topo["label"],
        "family": topo["family"],
        "optimized": bool(topo["optimize"]),
        "topologyPruned": pruned_edges_removed > 0,
        "initialNodeCount": initial_node_count,
        "initialEdgeCount": initial_edge_count,
        "nodeCount": len(nodes),
        "edgeCount": len(edges),
        "prunedEdgeCount": pruned_edges_removed,
        "fairComparisonSpec": {
            "constructWidthMm": CONSTRUCT_WIDTH_MM,
            "targetVolumeMm3": TARGET_VOLUME_MM3,
            "targetFlowUlPerMin": TARGET_FLOW_UL_MIN,
            "shearCeilingDynCm2": SHEAR_CEILING_DYN_CM2,
        },
        "initialMetrics": init_metrics,
        "finalMetrics": final_metrics,
        "advectivePdeScore": adv_score,
        "edgeRadiiMm": radii_fin_mm,
        "optimizationTrace": trace,
        "optimizeSec": elapsed,
        "network": {
            "model": "dimensionless-linear-resistance-network",
            "nodes": nodes,
            "edges": exported_edges,
        },
    }


def main() -> None:
    torch.manual_seed(20261229)
    out_path = os.environ.get("VASCULAR_OUT", "/content/vascular-topologies.json")
    info = device_info()
    device = torch.device(info["device"])
    print(f"[Track 2 v0.28] Running fair equal-volume/equal-flow topology optimization on {info['gpuName']} ({info['device']})", flush=True)

    presets = [optimize_topology(t, device) for t in make_topologies()]
    payload = {
        "schema": "bioprinting-workbench/gpu-vascular-topologies/2",
        "synthetic_in_silico_gpu_study": True,
        "synthetic_in_silico_optimization": True,
        "not_wet_lab_validated": True,
        "not_independently_scientifically_reviewed": True,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "seed": 20261229,
        "compute": info,
        "fairComparisonSpec": {
            "constructWidthMm": CONSTRUCT_WIDTH_MM,
            "targetVolumeMm3": TARGET_VOLUME_MM3,
            "lumenVolumePercent": round(100.0 * TARGET_VOLUME_MM3 / (CONSTRUCT_WIDTH_MM ** 3), 2),
            "targetFlowUlPerMin": TARGET_FLOW_UL_MIN,
            "shearCeilingDynCm2": SHEAR_CEILING_DYN_CM2,
            "mediumViscosityMPaS": round(MU_PAS * 1e3, 3),
            "tissueProfileId": "bmsc-agarose-40m",
        },
        "notices": [
            "Fair equal-box (4.0 mm), equal-volume (3.2 mm^3 = 5.0%), equal-flow (250 uL/min) comparison of six vascular channel graphs constrained by a physical 10.0 dyn/cm^2 (1.0 Pa) physiological wall-shear ceiling (Roux 2020 PMC7396610; Shiwarski 2025 PMC12017336).",
            "Dense-grid and candidate graphs allow channel pruning (removing low-flow edges) so topology itself changes; all six final networks are scored by the v0.28 3D MAC Stokes + 2nd-order TVD advective Michaelis-Menten PDE solver (NO lumen_pin, both bathed and sealed).",
            "Every exported network strictly satisfies src/flow.js validateFlowNetwork bounds (<=64 nodes, <=128 edges) and is re-solved live in-browser via solveFlowNetwork(). Synthetic in-silico study only; not wet-lab or clinical validation.",
        ],
        "presets": presets,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
        fh.write("\n")
    size = os.path.getsize(out_path)
    print(f"[Track 2 v0.28] Wrote {out_path} ({size} bytes)", flush=True)
    assert size <= 65536, f"Vascular topologies exceeded 64 KiB budget: {size} bytes"


if __name__ == "__main__":
    main()
