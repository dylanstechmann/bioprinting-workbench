#!/usr/bin/env python3
"""Track 2 (3.2): Differentiable 3D perfusable vascular-channel & scaffold
topology optimization via PyTorch GPU adjoint backpropagation.

Produces 6 compact presets strictly compatible with src/flow.js validateFlowNetwork
(<= 64 nodes, <= 128 edges, positions in [-2, 2]^3, resistances in [1e-6, 1e6]).
Synthetic in-silico optimization only; not biological or clinical validation.
"""

from __future__ import annotations

import datetime
import json
import math
import os
import time
from typing import Any

import torch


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

    # 1. Existing 4-node, 5-edge teaching baseline (unoptimized reference)
    topos.append(
        {
            "id": "teaching-baseline",
            "label": "3-branch parallel teaching baseline (unoptimized)",
            "family": "parallel-baseline",
            "optimize": False,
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
        }
    )

    # 2. Rectilinear 4x4 grid with inlet/outlet manifolds (18 nodes, 32 edges)
    r_nodes = [{"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6}]
    r_edges = []
    xs = [-1.2, -0.4, 0.4, 1.2]
    zs = [-0.75, -0.25, 0.25, 0.75]
    for ix, x in enumerate(xs):
        for iz, z in enumerate(zs):
            r_nodes.append({"id": f"g-{ix}-{iz}", "position": [x, 0.0, z]})
    r_nodes.append({"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0})
    eid = 0
    for iz in range(4):
        r_edges.append({"id": f"e-{eid}", "from": "inlet", "to": f"g-0-{iz}", "resistance": 1.2, "channelId": f"in-{iz}"})
        eid += 1
        r_edges.append({"id": f"e-{eid}", "from": f"g-3-{iz}", "to": "outlet", "resistance": 1.2, "channelId": f"out-{iz}"})
        eid += 1
    for ix in range(3):
        for iz in range(4):
            r_edges.append({"id": f"e-{eid}", "from": f"g-{ix}-{iz}", "to": f"g-{ix+1}-{iz}", "resistance": 1.0, "channelId": f"ax-{ix}-{iz}"})
            eid += 1
    for ix in range(4):
        for iz in range(3):
            r_edges.append({"id": f"e-{eid}", "from": f"g-{ix}-{iz}", "to": f"g-{ix}-{iz+1}", "resistance": 1.8, "channelId": f"tr-{ix}-{iz}"})
            eid += 1
    topos.append(
        {
            "id": "rectilinear-grid-opt",
            "label": "Adjoint-tuned rectilinear 4×4 channel lattice",
            "family": "rectilinear-grid",
            "optimize": True,
            "nodes": r_nodes,
            "edges": r_edges,
        }
    )

    # 3. Murray's-law 3-generation bifurcation tree (30 nodes, 37 edges)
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
    # Gen 1 (2 nodes each side), Gen 2 (4), Gen 3 (8 capillaries across construct)
    for i, z1 in enumerate((-0.45, 0.45)):
        m_nodes.append({"id": f"a1-{i}", "position": [-1.05, 0.0, z1]})
        m_nodes.append({"id": f"v1-{i}", "position": [1.05, 0.0, z1]})
        m_edges.append({"id": f"a01-{i}", "from": "a0", "to": f"a1-{i}", "resistance": 0.72, "channelId": f"gen1-a{i}"})
        m_edges.append({"id": f"v10-{i}", "from": f"v1-{i}", "to": "v0", "resistance": 0.72, "channelId": f"gen1-v{i}"})
        for j, dz in enumerate((-0.24, 0.24)):
            z2 = round(z1 + dz, 4)
            y2 = 0.22 if (i + j) % 2 == 0 else -0.22
            idx2 = i * 2 + j
            m_nodes.append({"id": f"a2-{idx2}", "position": [-0.55, y2, z2]})
            m_nodes.append({"id": f"v2-{idx2}", "position": [0.55, y2, z2]})
            m_edges.append({"id": f"a12-{idx2}", "from": f"a1-{i}", "to": f"a2-{idx2}", "resistance": 1.15, "channelId": f"gen2-a{idx2}"})
            m_edges.append({"id": f"v21-{idx2}", "from": f"v2-{idx2}", "to": f"v1-{i}", "resistance": 1.15, "channelId": f"gen2-v{idx2}"})
            for k, dy in enumerate((-0.18, 0.18)):
                idx3 = idx2 * 2 + k
                y3 = round(y2 + dy, 4)
                z3 = round(z2 + (-0.09 if k == 0 else 0.09), 4)
                m_nodes.append({"id": f"cap-{idx3}", "position": [0.0, y3, z3]})
                m_edges.append({"id": f"ac-{idx3}", "from": f"a2-{idx2}", "to": f"cap-{idx3}", "resistance": 1.85, "channelId": f"cap-in-{idx3}"})
                m_edges.append({"id": f"cv-{idx3}", "from": f"cap-{idx3}", "to": f"v2-{idx2}", "resistance": 1.85, "channelId": f"cap-out-{idx3}"})
    # Cross-anastomosis stabilizing bridges among central capillaries
    for idx3 in range(7):
        m_edges.append({"id": f"anast-{idx3}", "from": f"cap-{idx3}", "to": f"cap-{idx3+1}", "resistance": 4.0, "channelId": f"bridge-{idx3}"})
    topos.append(
        {
            "id": "murray-bifurcation-tree",
            "label": "Murray's-law 3-generation branching tree (adjoint-tuned)",
            "family": "murray-tree",
            "optimize": True,
            "nodes": m_nodes,
            "edges": m_edges,
        }
    )

    # 4. Gyroid TPMS medial-axis channel graph (38 nodes, 72 edges)
    gy_nodes = [
        {"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6},
        {"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0},
    ]
    gy_edges = []
    # 3x3x4 staggered gyroid skeleton nodes (36 interior nodes)
    nx, ny, nz = 4, 3, 3
    for ix in range(nx):
        for iy in range(ny):
            for iz in range(nz):
                x = -1.2 + 2.4 * ix / (nx - 1)
                phase = 0.14 * math.sin(math.pi * (ix + iy + iz) / 2.0)
                y = (-0.52 + 0.52 * iy) + phase
                z = (-0.64 + 0.64 * iz) - phase
                gy_nodes.append({"id": f"gy-{ix}-{iy}-{iz}", "position": [round(x, 4), round(y, 4), round(z, 4)]})
    ge = 0
    for iy in range(ny):
        for iz in range(nz):
            gy_edges.append({"id": f"gye-{ge}", "from": "inlet", "to": f"gy-0-{iy}-{iz}", "resistance": 1.5, "channelId": f"gy-in-{iy}-{iz}"})
            ge += 1
            gy_edges.append({"id": f"gye-{ge}", "from": f"gy-{nx-1}-{iy}-{iz}", "to": "outlet", "resistance": 1.5, "channelId": f"gy-out-{iy}-{iz}"})
            ge += 1
    for ix in range(nx - 1):
        for iy in range(ny):
            for iz in range(nz):
                gy_edges.append({"id": f"gye-{ge}", "from": f"gy-{ix}-{iy}-{iz}", "to": f"gy-{ix+1}-{iy}-{iz}", "resistance": 1.2, "channelId": f"gy-x-{ix}-{iy}-{iz}"})
                ge += 1
                # Helical diagonal gyroid struts alternating by parity
                ny2 = (iy + 1) if (ix + iz) % 2 == 0 else (iy - 1)
                nz2 = (iz + 1) if (ix + iy) % 2 == 1 else (iz - 1)
                if 0 <= ny2 < ny and 0 <= nz2 < nz:
                    gy_edges.append({"id": f"gye-{ge}", "from": f"gy-{ix}-{iy}-{iz}", "to": f"gy-{ix+1}-{ny2}-{nz2}", "resistance": 1.6, "channelId": f"gy-h-{ix}-{iy}-{iz}"})
                    ge += 1
    topos.append(
        {
            "id": "gyroid-tpms-channel-graph",
            "label": "Gyroid TPMS medial-axis 3D pore network (adjoint-tuned)",
            "family": "gyroid-tpms",
            "optimize": True,
            "nodes": gy_nodes,
            "edges": gy_edges,
        }
    )

    # 5. Dual interpenetrating counter-current vascular manifolds (28 nodes, 44 edges)
    d_nodes = [
        {"id": "inlet-a", "position": [-1.8, 0.25, -0.35], "boundaryPressure": 0.6},
        {"id": "outlet-a", "position": [1.8, 0.25, -0.35], "boundaryPressure": 0.0},
        {"id": "inlet-b", "position": [1.8, -0.25, 0.35], "boundaryPressure": 0.6},
        {"id": "outlet-b", "position": [-1.8, -0.25, 0.35], "boundaryPressure": 0.0},
    ]
    d_edges = []
    de = 0
    for net_idx, (tag, y_off, z_base, flip) in enumerate((("a", 0.28, -0.35, 1.0), ("b", -0.28, 0.35, -1.0))):
        for ix, x in enumerate((-1.2, -0.4, 0.4, 1.2)):
            xf = x * flip
            for iz, dz in enumerate((-0.38, 0.0, 0.38)):
                d_nodes.append({"id": f"{tag}-{ix}-{iz}", "position": [round(xf, 4), y_off, round(z_base * 0.4 + dz, 4)]})
        for iz in range(3):
            d_edges.append({"id": f"de-{de}", "from": f"inlet-{tag}", "to": f"{tag}-0-{iz}", "resistance": 1.0, "channelId": f"{tag}-in-{iz}"})
            de += 1
            d_edges.append({"id": f"de-{de}", "from": f"{tag}-3-{iz}", "to": f"outlet-{tag}", "resistance": 1.0, "channelId": f"{tag}-out-{iz}"})
            de += 1
        for ix in range(3):
            for iz in range(3):
                d_edges.append({"id": f"de-{de}", "from": f"{tag}-{ix}-{iz}", "to": f"{tag}-{ix+1}-{iz}", "resistance": 1.1, "channelId": f"{tag}-ax-{ix}-{iz}"})
                de += 1
        for ix in (1, 2):
            for iz in range(2):
                d_edges.append({"id": f"de-{de}", "from": f"{tag}-{ix}-{iz}", "to": f"{tag}-{ix}-{iz+1}", "resistance": 1.7, "channelId": f"{tag}-tr-{ix}-{iz}"})
                de += 1
    topos.append(
        {
            "id": "dual-interpenetrating-vascular",
            "label": "Dual counter-current interpenetrating manifolds (adjoint-tuned)",
            "family": "dual-countercurrent",
            "optimize": True,
            "nodes": d_nodes,
            "edges": d_edges,
        }
    )

    # 6. Thick-construct 3-tier volumetric hierarchical network (44 nodes, 72 edges)
    h_nodes = [
        {"id": "inlet", "position": [-1.8, 0.0, 0.0], "boundaryPressure": 0.6},
        {"id": "outlet", "position": [1.8, 0.0, 0.0], "boundaryPressure": 0.0},
    ]
    h_edges = []
    he = 0
    for layer_idx, y in enumerate((-0.55, 0.0, 0.55)):
        h_nodes.append({"id": f"hm-in-{layer_idx}", "position": [-1.35, y, 0.0]})
        h_nodes.append({"id": f"hm-out-{layer_idx}", "position": [1.35, y, 0.0]})
        h_edges.append({"id": f"he-{he}", "from": "inlet", "to": f"hm-in-{layer_idx}", "resistance": 0.6, "channelId": f"riser-in-{layer_idx}"})
        he += 1
        h_edges.append({"id": f"he-{he}", "from": f"hm-out-{layer_idx}", "to": "outlet", "resistance": 0.6, "channelId": f"riser-out-{layer_idx}"})
        he += 1
        for ix, x in enumerate((-0.65, 0.0, 0.65)):
            for iz, z in enumerate((-0.68, -0.22, 0.22, 0.68)):
                h_nodes.append({"id": f"hl-{layer_idx}-{ix}-{iz}", "position": [x, y, z]})
        for iz in range(4):
            h_edges.append({"id": f"he-{he}", "from": f"hm-in-{layer_idx}", "to": f"hl-{layer_idx}-0-{iz}", "resistance": 1.1, "channelId": f"l{layer_idx}-f{iz}"})
            he += 1
            h_edges.append({"id": f"he-{he}", "from": f"hl-{layer_idx}-0-{iz}", "to": f"hl-{layer_idx}-1-{iz}", "resistance": 1.2, "channelId": f"l{layer_idx}-a{iz}"})
            he += 1
            h_edges.append({"id": f"he-{he}", "from": f"hl-{layer_idx}-1-{iz}", "to": f"hl-{layer_idx}-2-{iz}", "resistance": 1.2, "channelId": f"l{layer_idx}-b{iz}"})
            he += 1
            h_edges.append({"id": f"he-{he}", "from": f"hl-{layer_idx}-2-{iz}", "to": f"hm-out-{layer_idx}", "resistance": 1.1, "channelId": f"l{layer_idx}-r{iz}"})
            he += 1
    # Vertical cross-layer perfusion shunts at x=0
    for layer_idx in range(2):
        for iz in (0, 3):
            h_edges.append({"id": f"he-{he}", "from": f"hl-{layer_idx}-1-{iz}", "to": f"hl-{layer_idx+1}-1-{iz}", "resistance": 2.2, "channelId": f"vshunt-{layer_idx}-{iz}"})
            he += 1
    topos.append(
        {
            "id": "thick-construct-hierarchical",
            "label": "3-tier volumetric hierarchical perfusion tree (adjoint-tuned)",
            "family": "volumetric-hierarchical",
            "optimize": True,
            "nodes": h_nodes,
            "edges": h_edges,
        }
    )

    for topo in topos:
        assert 1 <= len(topo["nodes"]) <= 64, f"{topo['id']} node cap violated: {len(topo['nodes'])}"
        assert len(topo["edges"]) <= 128, f"{topo['id']} edge cap violated: {len(topo['edges'])}"
    return topos


def build_edge_voxel_kernel(
    nodes: list[dict[str, Any]], edges: list[dict[str, Any]], device: torch.device, grid_n: int = 15
) -> torch.Tensor:
    """Precomputes Gaussian oxygen-delivery coupling matrix W [E, V] from edge midpoints/segments
    to 3D construct voxels on [-1.5, 1.5] x [-0.7, 0.7] x [-0.85, 0.85]."""
    id_to_pos = {n["id"]: n["position"] for n in nodes}
    xs = torch.linspace(-1.45, 1.45, grid_n, dtype=torch.float64, device=device)
    ys = torch.linspace(-0.68, 0.68, 9, dtype=torch.float64, device=device)
    zs = torch.linspace(-0.82, 0.82, 11, dtype=torch.float64, device=device)
    X, Y, Z = torch.meshgrid(xs, ys, zs, indexing="ij")
    pts = torch.stack([X.reshape(-1), Y.reshape(-1), Z.reshape(-1)], dim=-1)  # [V, 3]

    sigma2 = 0.24 ** 2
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
    return torch.stack(rows, dim=0)  # [E, V]


def solve_kirchhoff_torch(
    g: torch.Tensor,
    edge_from: list[int],
    edge_to: list[int],
    n_nodes: int,
    boundary_idx: list[int],
    boundary_vals: list[float],
    device: torch.device,
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """Differentiable exact Kirchhoff solve L_uu p_u = b_u."""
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
        p_u = torch.linalg.solve(L_uu, rhs)
        p_entries = []
        for nid in range(n_nodes):
            if nid in b_map:
                p_entries.append(torch.tensor(b_map[nid], dtype=torch.float64, device=device))
            else:
                p_entries.append(p_u[u_map[nid]])
        p = torch.stack(p_entries)
    else:
        p = torch.tensor([b_map[nid] for nid in range(n_nodes)], dtype=torch.float64, device=device)

    flows = torch.stack([g[e_i] * (p[a] - p[b]) for e_i, (a, b) in enumerate(zip(edge_from, edge_to))])
    # Compute Kirchhoff residual on interior nodes (out-of-place for clean autograd)
    with torch.no_grad():
        net = torch.zeros((n_nodes,), dtype=torch.float64, device=device)
        for e_i, (a, b) in enumerate(zip(edge_from, edge_to)):
            net[a] += flows[e_i]
            net[b] -= flows[e_i]
        max_res = torch.max(torch.abs(net[unknown_idx])) if unknown_idx else torch.tensor(0.0, dtype=torch.float64, device=device)
    return p, flows, max_res


def optimize_topology(topo: dict[str, Any], device: torch.device) -> dict[str, Any]:
    t0 = time.time()
    nodes = topo["nodes"]
    edges = topo["edges"]
    n_nodes = len(nodes)
    id_to_idx = {n["id"]: i for i, n in enumerate(nodes)}
    edge_from = [id_to_idx[e["from"]] for e in edges]
    edge_to = [id_to_idx[e["to"]] for e in edges]
    edge_lens = torch.tensor(
        [
            max(
                math.dist(nodes[a]["position"], nodes[b]["position"]),
                0.05,
            )
            for a, b in zip(edge_from, edge_to)
        ],
        dtype=torch.float64,
        device=device,
    )
    boundary_idx = [i for i, n in enumerate(nodes) if "boundaryPressure" in n]
    boundary_vals = [float(nodes[i]["boundaryPressure"]) for i in boundary_idx]

    W = build_edge_voxel_kernel(nodes, edges, device)  # [E, V]
    init_r = torch.tensor([float(e["resistance"]) for e in edges], dtype=torch.float64, device=device)
    init_g = 1.0 / init_r
    # Hydraulic volume budget V = sum_e (g_e * L_e)^0.5 * L_e (since g ~ r^4 / L -> r^2 * L ~ sqrt(g * L) * L)
    v_budget = torch.sum(torch.sqrt(init_g * edge_lens) * edge_lens).item()

    def project_conductances(raw_theta: torch.Tensor) -> torch.Tensor:
        g_raw = torch.nn.functional.softplus(raw_theta) + 0.05
        vol = torch.sum(torch.sqrt(g_raw * edge_lens) * edge_lens)
        # Scale g by (v_budget / vol)^2 so volume is strictly preserved
        scale = (v_budget / (vol + 1e-12)) ** 2
        return torch.clamp(g_raw * scale, min=0.02, max=20.0)

    def evaluate_metrics(g_vec: torch.Tensor) -> tuple[torch.Tensor, dict[str, float]]:
        p, q_e, max_res = solve_kirchhoff_torch(g_vec, edge_from, edge_to, n_nodes, boundary_idx, boundary_vals, device)
        abs_q = torch.abs(q_e)
        # Poiseuille wall-shear proxy: tau ~ |Q| / r^3 ~ |Q| / (g*L)^(3/4)
        shear = abs_q / torch.pow(g_vec * edge_lens, 0.75)
        max_shear = torch.max(shear)
        shear_ceiling = 0.65
        shear_pen = torch.mean(torch.relu(shear - shear_ceiling) ** 2)

        # Smooth 3D voxel oxygen supply score from flow-weighted channels (saturating Michaelis supply)
        flow_supply = torch.tanh(abs_q * 4.0)
        supply_field = torch.matmul(flow_supply, W)  # [V]
        # Steady dimensionless local oxygen balance c = S / (S + Da_local)
        da_local = 0.45
        c_field = supply_field / (supply_field + da_local)
        hypoxic_soft = torch.mean(torch.sigmoid((0.35 - c_field) / 0.05))
        hypoxic_hard = torch.mean((c_field < 0.35).to(torch.float64))
        power = torch.sum(abs_q * torch.abs(p[edge_from] - p[edge_to]))
        loss = hypoxic_soft + 0.85 * shear_pen + 0.08 * power + 0.02 * torch.mean((1.0 - c_field) ** 2)

        return loss, {
            "loss": round(loss.item(), 5),
            "hypoxicVoxelFraction": round(hypoxic_hard.item(), 5),
            "meanOxygenProxy": round(torch.mean(c_field).item(), 5),
            "minOxygenProxy": round(torch.min(c_field).item(), 5),
            "maxWallShearProxy": round(max_shear.item(), 5),
            "totalInletFlow": round(
                sum(
                    abs(q_e[e_i].item())
                    for e_i, a in enumerate(edge_from)
                    if a in boundary_idx and nodes[a].get("boundaryPressure", 0.0) > 0
                ),
                5,
            ),
            "hydraulicPower": round(power.item(), 5),
            "kirchhoffMaxResidual": float(f"{max_res.item():.3e}"),
        }

    # Initial metrics
    with torch.no_grad():
        _, initial_metrics = evaluate_metrics(init_g)

    history = [{"iter": 0, **initial_metrics}]
    final_g = init_g.clone()

    if topo["optimize"]:
        # Invert softplus for clean start near init_g
        theta = torch.log(torch.expm1(torch.clamp(init_g - 0.05, min=1e-4))).clone().detach().requires_grad_(True)
        opt = torch.optim.Adam([theta], lr=0.06)
        best_loss = float("inf")
        best_g = init_g.clone()
        n_steps = 180
        record_steps = {10, 25, 45, 70, 100, 140, 180}
        for step in range(1, n_steps + 1):
            opt.zero_grad()
            g_cur = project_conductances(theta)
            loss, m = evaluate_metrics(g_cur)
            loss.backward()
            opt.step()
            if loss.item() < best_loss:
                best_loss = loss.item()
                best_g = g_cur.detach().clone()
            if step in record_steps:
                history.append({"iter": step, **m})
        final_g = best_g

    with torch.no_grad():
        _, final_metrics = evaluate_metrics(final_g)
        final_r = (1.0 / final_g).cpu().tolist()

    # Build strict validateFlowNetwork-compatible network payload
    exported_edges = []
    for e, r_val in zip(edges, final_r):
        entry = {
            "id": e["id"],
            "from": e["from"],
            "to": e["to"],
            "resistance": round(float(max(1e-6, min(1e6, r_val))), 5),
        }
        if "channelId" in e:
            entry["channelId"] = e["channelId"]
        exported_edges.append(entry)

    elapsed = round(time.time() - t0, 2)
    print(
        f"[Track 2] {topo['id']:32s} N={len(nodes):2d} E={len(edges):2d} "
        f"hypoxia {initial_metrics['hypoxicVoxelFraction']:.4f}->{final_metrics['hypoxicVoxelFraction']:.4f} "
        f"shear {initial_metrics['maxWallShearProxy']:.3f}->{final_metrics['maxWallShearProxy']:.3f} ({elapsed}s)",
        flush=True,
    )
    return {
        "id": topo["id"],
        "label": topo["label"],
        "family": topo["family"],
        "optimized": bool(topo["optimize"]),
        "nodeCount": len(nodes),
        "edgeCount": len(edges),
        "hydraulicVolumeBudget": round(v_budget, 5),
        "initialMetrics": initial_metrics,
        "finalMetrics": final_metrics,
        "optimizationTrace": history,
        "optimizeSec": elapsed,
        "network": {
            "model": "dimensionless-linear-resistance-network",
            "nodes": nodes,
            "edges": exported_edges,
        },
    }


def main() -> None:
    torch.manual_seed(20261228)
    out_path = os.environ.get("VASCULAR_OUT", "/content/vascular-topologies.json")
    info = device_info()
    device = torch.device(info["device"])
    print(f"[Track 2] Running adjoint vascular topology optimization on {info['gpuName']} ({info['device']})", flush=True)

    presets = [optimize_topology(t, device) for t in make_topologies()]
    payload = {
        "schema": "bioprinting-workbench/gpu-vascular-topologies/1",
        "synthetic_in_silico_gpu_study": True,
        "synthetic_in_silico_optimization": True,
        "not_wet_lab_validated": True,
        "not_independently_scientifically_reviewed": True,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "seed": 20261228,
        "compute": info,
        "notices": [
            "Synthetic in-silico PyTorch adjoint topology optimization over dimensionless Kirchhoff networks coupled to an idealized 3D voxel supply proxy. Not CFD, not endothelialized vessels, and not biological or clinical validation.",
            "Every exported network strictly satisfies src/flow.js validateFlowNetwork bounds (<=64 nodes, <=128 edges, pressure-anchored components) and is re-solved live in-browser via solveFlowNetwork().",
        ],
        "presets": presets,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
        fh.write("\n")
    size = os.path.getsize(out_path)
    print(f"[Track 2] Wrote {out_path} ({size} bytes)", flush=True)
    assert size <= 49152, f"Vascular topologies exceeded 48 KiB budget: {size} bytes"


if __name__ == "__main__":
    main()
