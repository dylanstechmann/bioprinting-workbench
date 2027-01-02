#!/usr/bin/env python3
"""v0.29 Outside-Tool Vascular Benchmark: SimVascular/svVascularize (svv) vs. v0.28 Topologies.

Generates connected arterial-to-venous 3D vascular forests using the unmodified open-source
SimVascular/svVascularize package (Sexton ZA, Marsden AL et al., Science 2025;388(6752):1198-1204,
DOI: 10.1126/science.adj6152) inside the exact same 4.0 mm cube ([-2, +2]^3 mm = 0.064 cm^3),
projects total lumen volume onto the exact fair v0.28 Track 3.2 volume (V = 3.20 mm^3 = 5.0%),
and scores every network at the exact same volumetric flow (Q = 250 uL/min, SWIFT 2019) using the
v0.28 3D MAC incompressible Stokes + 2nd-order Van Albada TVD-Upwind advective Michaelis-Menten
O2 PDE solver (NO lumen_pin, both bathed and sealed outer walls, 64^3 and 128^3 grids).

Only the arterial inlet stub touches x = -2.0 mm (mask[0]) and only the venous outlet stub
touches x = +2.0 mm (mask[-1]), preventing equal-volume-scaled interior branches from breaching
the x-boundary planes and creating spurious extra pressure/oxygen inlets.

Reproduction:
    pip install svv==0.0.58 pyvista vtk scipy torch numpy
    PYTHONPATH=scripts/colab SVV_CHECKPOINT_DIR=/tmp/svv_ckpt \\
        SVV_OUT=assets/gpu-studies/svvascularize-benchmark.json \\
        python3 scripts/colab/run_svvascularize_benchmark.py
Optional env vars:
    SVV_OUT: destination JSON path (default /content/svvascularize-benchmark.json)
    SVV_CHECKPOINT_DIR: per-case checkpoint directory (default <tempdir>/svv_ckpt; clear or set SVV_FORCE_RERUN=1 after edits)
    SVV_FORCE_RERUN: set to 1 to bypass per-case checkpoints and recompute cleanly

After regenerating assets/gpu-studies/svvascularize-benchmark.json, update EXTERNAL_SVV_SPEC
(bytes and sha256) in scripts/check-gpu-studies.mjs (manifest.json tracks only Tracks 3.1-3.4).

Synthetic in-silico benchmark only; not wet-lab or clinical validation.
"""

from __future__ import annotations

import datetime
import hashlib
import json
import math
import os
import tempfile
import random
import tempfile
import time
from typing import Any

import numpy as np
import pyvista as pv
import svv
import torch
import torch.nn.functional as F
from scipy.ndimage import label
from svv import Domain, Forest

from perfusion_specs import (
    CONSTRUCT_WIDTH_MM,
    HALF_WIDTH_M,
    MEDIUM_VISCOSITY_PAS,
    TISSUE_PROFILES,
    derived_dimensionless,
    flow_ul_min_to_dimless_q,
)
from run_pde_convergence import (
    encode_mask_bits_17,
    encode_slice_b64_17,
    solve_advection_mm_torch,
    solve_stokes_mac_torch,
)

TARGET_VOLUME_MM3 = 3.20
TARGET_FLOW_UL_MIN = 250.0
TARGET_FLOW_M3_S = TARGET_FLOW_UL_MIN * 1e-9 / 60.0
SHEAR_CEILING_DYN_CM2 = 10.0
MU_PAS = MEDIUM_VISCOSITY_PAS  # 0.78 mPa*s at 37 C
MAX_OUTPUT_BYTES = 49152


def device_info() -> dict[str, Any]:
    has_cuda = torch.cuda.is_available()
    dev = torch.device("cuda" if has_cuda else "cpu")
    return {
        "device": str(dev),
        "gpuName": torch.cuda.get_device_name(0) if has_cuda else "cpu",
        "cudaVersion": torch.version.cuda,
        "torchVersion": torch.__version__,
        "svvVersion": str(getattr(svv, "__version__", "unknown")),
    }


def extract_forest_segments_mm(forest: Forest) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Extract all 3D vessel segments (start_mm, end_mm, radius_mm, kind) from a connected svv Forest."""
    tc = forest.connections.tree_connections[0]
    segments: list[dict[str, Any]] = []
    tree_seg_counts = []
    dropped_degenerate = 0

    # 1. Arterial (tree 0) and venous (tree 1) tree segments (svv uses cm -> *10 for mm)
    for ti, tr in enumerate(tc.connected_network):
        d = np.asarray(tr.data, dtype=np.float64)
        tree_seg_counts.append(int(d.shape[0]))
        kind = "arterial" if ti == 0 else "venous"
        for row in d:
            p0 = row[0:3] * 10.0
            p1 = row[3:6] * 10.0
            r_mm = float(row[21]) * 10.0
            length_mm = float(np.linalg.norm(p1 - p0))
            if length_mm < 1e-6 or r_mm <= 0.0:
                dropped_degenerate += 1
                continue
            segments.append({
                "p0": p0.tolist(),
                "p1": p1.tolist(),
                "rRawMm": r_mm,
                "lengthMm": length_mm,
                "kind": kind,
            })

    # Add short boundary stubs extending tree 0 root to x=-half_w and tree 1 root to x=+half_w
    half_w_mm = CONSTRUCT_WIDTH_MM * 0.5
    for ti, x_face in ((0, -half_w_mm), (1, half_w_mm)):
        root_row = np.asarray(tc.connected_network[ti].data[0], dtype=np.float64)
        p_root = root_row[0:3] * 10.0
        r_root = float(root_row[21]) * 10.0
        p_face = np.array([x_face, p_root[1], p_root[2]], dtype=np.float64)
        stub_len = float(np.linalg.norm(p_root - p_face))
        if stub_len > 1e-4:
            segments.append({
                "p0": p_face.tolist(),
                "p1": p_root.tolist(),
                "rRawMm": r_root,
                "lengthMm": stub_len,
                "kind": "inlet-stub" if ti == 0 else "outlet-stub",
            })

    # 2. Connecting anastomosis Bezier curve segments from tc.vessels
    anast_count = 0
    for vessel_list in tc.vessels:
        for arr in vessel_list:
            v = np.asarray(arr, dtype=np.float64)
            if v.ndim != 2 or v.shape[1] < 7:
                continue
            for row in v:
                p0 = row[0:3] * 10.0
                p1 = row[3:6] * 10.0
                r_mm = float(row[6]) * 10.0
                length_mm = float(np.linalg.norm(p1 - p0))
                if length_mm < 1e-6 or r_mm <= 0.0:
                    dropped_degenerate += 1
                    continue
                segments.append({
                    "p0": p0.tolist(),
                    "p1": p1.tolist(),
                    "rRawMm": r_mm,
                    "lengthMm": length_mm,
                    "kind": "anastomosis",
                })
                anast_count += 1

    if dropped_degenerate:
        print(f"  [extract] droppedDegenerateSegments={dropped_degenerate}", flush=True)

    meta = {
        "arterialSegments": tree_seg_counts[0] if len(tree_seg_counts) > 0 else 0,
        "venousSegments": tree_seg_counts[1] if len(tree_seg_counts) > 1 else 0,
        "anastomosisSegments": anast_count,
        "totalSegments": len(segments),
    }
    return segments, meta


def compute_kirchhoff_metrics(segments: list[dict[str, Any]], r_key: str) -> dict[str, Any]:
    """Assemble exact nodal Poiseuille Kirchhoff system from 3D segment endpoints to get physical
    wall shear (dyn/cm^2), pressure drop (Pa), and hydraulic power (uW) at Q = 250 uL/min."""
    node_map: dict[tuple[int, int, int], int] = {}
    node_pos: list[list[float]] = []

    def get_node(pt: list[float]) -> int:
        key = (int(round(pt[0] * 1000)), int(round(pt[1] * 1000)), int(round(pt[2] * 1000)))
        if key not in node_map:
            node_map[key] = len(node_pos)
            node_pos.append(list(pt))
        return node_map[key]

    edges = []
    for seg in segments:
        a = get_node(seg["p0"])
        b = get_node(seg["p1"])
        if a == b:
            continue
        r_m = seg[r_key] * 1e-3
        l_m = max(seg["lengthMm"] * 1e-3, 1e-6)
        g_phys = (math.pi * (r_m ** 4)) / (8.0 * MU_PAS * l_m)
        edges.append((a, b, r_m, l_m, g_phys))

    n_nodes = len(node_pos)
    xs = [p[0] for p in node_pos]
    inlet_idx = int(np.argmin(xs))
    outlet_idx = int(np.argmax(xs))

    # Keep only component connected to both inlet and outlet via BFS
    adj: list[list[int]] = [[] for _ in range(n_nodes)]
    for a, b, *_ in edges:
        adj[a].append(b)
        adj[b].append(a)
    seen = {inlet_idx}
    stack = [inlet_idx]
    while stack:
        u = stack.pop()
        for v in adj[u]:
            if v not in seen:
                seen.add(v)
                stack.append(v)
    percolates_graph = outlet_idx in seen
    disconnected_nodes = n_nodes - len(seen)
    if disconnected_nodes:
        print(f"  [kirchhoff:{r_key}] disconnectedGraphNodes={disconnected_nodes}", flush=True)

    if not percolates_graph:
        return {"graphPercolates": False, "nodeCount": n_nodes, "edgeCount": len(edges)}

    L = np.zeros((n_nodes, n_nodes), dtype=np.float64)
    g_scale = 1e-10
    for a, b, _, _, g_phys in edges:
        if a not in seen or b not in seen:
            continue
        gn = g_phys / g_scale
        L[a, a] += gn
        L[b, b] += gn
        L[a, b] -= gn
        L[b, a] -= gn

    free = [i for i in range(n_nodes) if i in seen and i not in (inlet_idx, outlet_idx)]
    p = np.zeros(n_nodes, dtype=np.float64)
    p[inlet_idx] = 1.0
    p[outlet_idx] = 0.0
    if free:
        A = L[np.ix_(free, free)]
        rhs = -L[np.ix_(free, [inlet_idx])] @ np.array([1.0])
        try:
            p[free] = np.linalg.solve(A, rhs)
        except np.linalg.LinAlgError as exc:
            raise RuntimeError(f"Kirchhoff Laplacian singular for {r_key}: {exc}") from exc

    q_in_unit = 0.0
    for a, b, _, _, g_phys in edges:
        if a == inlet_idx and b in seen:
            q_in_unit += (g_phys / g_scale) * (p[a] - p[b])
        elif b == inlet_idx and a in seen:
            q_in_unit += (g_phys / g_scale) * (p[b] - p[a])
    if (not math.isfinite(q_in_unit)) or q_in_unit <= 1e-18:
        raise RuntimeError(f"Kirchhoff unit inflow invalid/zero for {r_key}: q_in_unit={q_in_unit}")

    flow_scale = TARGET_FLOW_M3_S / q_in_unit
    dp_pa = flow_scale / g_scale
    shears_dyn = []
    max_res = 0.0
    for i in free:
        res_i = float(abs(L[i] @ p))
        max_res = max(max_res, res_i)
    for a, b, r_m, _, g_phys in edges:
        if a not in seen or b not in seen:
            continue
        q_e = abs((g_phys / g_scale) * (p[a] - p[b]) * flow_scale)
        tau_dyn = ((4.0 * MU_PAS * q_e) / (math.pi * (r_m ** 3) + 1e-30)) * 10.0
        shears_dyn.append(tau_dyn)

    max_shear = float(max(shears_dyn)) if shears_dyn else 0.0
    median_shear = float(np.median(shears_dyn)) if shears_dyn else 0.0
    power_uw = dp_pa * TARGET_FLOW_M3_S * 1e6
    return {
        "graphPercolates": True,
        "nodeCount": len(seen),
        "edgeCount": sum(1 for a, b, *_ in edges if a in seen and b in seen),
        "maxWallShearDynCm2": round(max_shear, 3),
        "medianWallShearDynCm2": round(median_shear, 3),
        "shearWithin10DynCap": bool(max_shear <= SHEAR_CEILING_DYN_CM2 + 0.05),
        "pressureDropPa": round(dp_pa, 2),
        "hydraulicPowerUw": round(power_uw, 4),
        "kirchhoffMaxResidual": float(f"{max_res:.3e}"),
    }


def _rasterize_segments_aabb(
    segments: list[dict[str, Any]],
    r_key: str,
    grid_n: int,
    device: torch.device,
) -> tuple[torch.Tensor, dict[str, int]]:
    """Rasterize segments onto grid_n^3 using per-segment voxel AABBs.

    Crucially, ONLY 'inlet-stub' may occupy x = 0 (mask[0]) and ONLY 'outlet-stub' may occupy
    x = grid_n - 1 (mask[-1]), preventing equal-volume-scaled interior vessels near the walls
    from punching through x = +/-2 mm and creating spurious extra pressure/oxygen inlets.
    """
    half_w_mm = CONSTRUCT_WIDTH_MM * 0.5
    h = 2.0 / grid_n
    min_r_norm = 1.65 * h
    coords_np = np.linspace(-1.0 + 1.0 / grid_n, 1.0 - 1.0 / grid_n, grid_n, dtype=np.float64)

    interior_mask = np.zeros((grid_n, grid_n, grid_n), dtype=bool)
    inlet_mask = np.zeros((grid_n, grid_n, grid_n), dtype=bool)
    outlet_mask = np.zeros((grid_n, grid_n, grid_n), dtype=bool)
    clamped_count = 0

    for seg in segments:
        p0 = np.array([c / half_w_mm for c in seg["p0"]], dtype=np.float64)
        p1 = np.array([c / half_w_mm for c in seg["p1"]], dtype=np.float64)
        raw_r_norm = seg[r_key] / half_w_mm
        if raw_r_norm < min_r_norm:
            clamped_count += 1
        r_norm = max(raw_r_norm, min_r_norm)

        lo = np.minimum(p0, p1) - r_norm
        hi = np.maximum(p0, p1) + r_norm
        i0 = max(0, int(np.searchsorted(coords_np, lo[0], side="left")))
        i1 = min(grid_n, int(np.searchsorted(coords_np, hi[0], side="right")))
        j0 = max(0, int(np.searchsorted(coords_np, lo[1], side="left")))
        j1 = min(grid_n, int(np.searchsorted(coords_np, hi[1], side="right")))
        k0 = max(0, int(np.searchsorted(coords_np, lo[2], side="left")))
        k1 = min(grid_n, int(np.searchsorted(coords_np, hi[2], side="right")))
        if i0 >= i1 or j0 >= j1 or k0 >= k1:
            continue

        xs = coords_np[i0:i1][:, None, None]
        ys = coords_np[j0:j1][None, :, None]
        zs = coords_np[k0:k1][None, None, :]
        v = p1 - p0
        l2 = max(float(np.dot(v, v)), 1e-12)
        t = np.clip(((xs - p0[0]) * v[0] + (ys - p0[1]) * v[1] + (zs - p0[2]) * v[2]) / l2, 0.0, 1.0)
        d2 = (xs - (p0[0] + t * v[0])) ** 2 + (ys - (p0[1] + t * v[1])) ** 2 + (zs - (p0[2] + t * v[2])) ** 2
        hit = d2 <= (r_norm ** 2)

        kind = seg["kind"]
        if kind == "inlet-stub":
            inlet_mask[i0:i1, j0:j1, k0:k1] |= hit
        elif kind == "outlet-stub":
            outlet_mask[i0:i1, j0:j1, k0:k1] |= hit
        else:
            interior_mask[i0:i1, j0:j1, k0:k1] |= hit

    # Prevent interior branches from breaching the x = -2 mm or x = +2 mm boundary planes
    trimmed_x0 = int(interior_mask[0].sum())
    trimmed_x1 = int(interior_mask[-1].sum())
    interior_mask[0, :, :] = False
    interior_mask[-1, :, :] = False

    mask_np = interior_mask | inlet_mask | outlet_mask

    # Keep only component(s) percolating from x=-1 to x=+1
    labeled, num = label(mask_np)
    if num == 0:
        raise RuntimeError(f"Empty rasterized mask at grid={grid_n}")
    in_l = set(np.unique(labeled[0])) - {0}
    out_l = set(np.unique(labeled[-1])) - {0}
    keep = in_l & out_l
    if not keep:
        raise RuntimeError(
            f"svVascularize rasterized mask at grid={grid_n} did not percolate x=-1..+1 (in={in_l}, out={out_l})"
        )
    pre_vox = int(mask_np.sum())
    mask_np = np.isin(labeled, list(keep))
    post_vox = int(mask_np.sum())

    # Mechanical single-inlet / single-outlet boundary check
    extra_x0 = int((mask_np[0] & (~inlet_mask[0])).sum())
    extra_x1 = int((mask_np[-1] & (~outlet_mask[-1])).sum())
    if extra_x0 != 0 or extra_x1 != 0:
        raise RuntimeError(f"Boundary breach invariant violated: extra_x0={extra_x0}, extra_x1={extra_x1}")

    stats = {
        "clampedToMinRadiusSegments": clamped_count,
        "wallBreachVoxelsTrimmedX0": trimmed_x0,
        "wallBreachVoxelsTrimmedX1": trimmed_x1,
        "prunedRasterComponents": int(num - len(keep)),
        "prunedRasterVoxels": pre_vox - post_vox,
        "inletFaceVoxels": int(mask_np[0].sum()),
        "outletFaceVoxels": int(mask_np[-1].sum()),
    }
    mask_t = torch.from_numpy(mask_np).to(device=device, dtype=torch.bool)
    return mask_t, stats


@torch.no_grad()
def score_segments_advective_pde(
    case_id: str,
    segments: list[dict[str, Any]],
    r_key: str,
    device: torch.device,
    grid_n: int,
    capture_slice: bool = False,
    c_init_bathed: torch.Tensor | None = None,
    c_init_sealed: torch.Tensor | None = None,
) -> tuple[dict[str, Any], torch.Tensor, torch.Tensor]:
    """Rasterize 3D vessel segments ([-2, +2]^3 mm -> [-1, +1]^3) onto grid_n^3, solve
    3D MAC incompressible Stokes scaled to Q = 250 uL/min, and solve 2nd-order Van Albada
    TVD-Upwind advective Michaelis-Menten O2 PDE (bathed & sealed, NO lumen_pin)."""
    t0 = time.time()
    h = 2.0 / grid_n
    mask, rstats = _rasterize_segments_aabb(segments, r_key, grid_n, device)

    t_st = time.time()
    ux, uy, uz, _, st_info = solve_stokes_mac_torch(mask, dp=1.0, mu=1.0, tol=1e-5, max_outer=140)
    st_sec = round(time.time() - t_st, 2)
    prof = TISSUE_PROFILES["bmsc-agarose-40m"]
    dim = derived_dimensionless(prof)
    q_t = flow_ul_min_to_dimless_q(TARGET_FLOW_UL_MIN, prof["diffusivityM2PerS"], HALF_WIDTH_M)
    q_raw = float(torch.sum(ux[0]).item() * (h * h))
    if (not math.isfinite(q_raw)) or q_raw <= 1e-15:
        raise RuntimeError(f"[{case_id} grid={grid_n}] Stokes raw inflow invalid/zero: q_raw={q_raw}")
    scale = q_t / q_raw
    ux.mul_(scale)
    uy.mul_(scale)
    uz.mul_(scale)
    max_u = max(torch.max(torch.abs(ux)).item(), torch.max(torch.abs(uy)).item(), torch.max(torch.abs(uz)).item())
    print(
        f"  [{case_id} grid={grid_n}] lumen={mask.to(torch.float64).mean().item()*100:.2f}% "
        f"inletVox={rstats['inletFaceVoxels']} outletVox={rstats['outletFaceVoxels']} "
        f"trimmedWallVox=({rstats['wallBreachVoxelsTrimmedX0']},{rstats['wallBreachVoxelsTrimmedX1']}) "
        f"clampedSegs={rstats['clampedToMinRadiusSegments']} prunedComp={rstats['prunedRasterComponents']} "
        f"stokes({st_sec}s iters={st_info.get('outerIters')} relDiv={st_info['relDiv']:.2e} maxU={max_u:.1f})",
        flush=True,
    )

    sb = solve_advection_mm_torch(
        mask, ux, uy, uz, da=dim["da"], km=dim["km"], outer_bc="bathed",
        c_init=c_init_bathed, max_newton=320,
    )
    print(
        f"  [{case_id} grid={grid_n}] bathed: hyp={sb['hypoxicFractionBelow010']*100:.2f}% "
        f"mean={sb['tissueMeanConcentration']:.4f} newton={sb.get('newtonIterations')} "
        f"res={sb.get('residualInfinity')} fluxErr={sb['fluxBalanceRelError']} ({sb.get('solveSec')}s)",
        flush=True,
    )
    ss = solve_advection_mm_torch(
        mask, ux, uy, uz, da=dim["da"], km=dim["km"], outer_bc="sealed",
        c_init=c_init_sealed if c_init_sealed is not None else sb["c"], max_newton=320,
    )
    print(
        f"  [{case_id} grid={grid_n}] sealed: hyp={ss['hypoxicFractionBelow010']*100:.2f}% "
        f"mean={ss['tissueMeanConcentration']:.4f} newton={ss.get('newtonIterations')} "
        f"res={ss.get('residualInfinity')} fluxErr={ss['fluxBalanceRelError']} ({ss.get('solveSec')}s)",
        flush=True,
    )
    if sb["fluxBalanceRelError"] > 1e-3:
        raise RuntimeError(f"[{case_id} grid={grid_n}] Bathed flux conservation violated: {sb['fluxBalanceRelError']}")
    if ss["fluxBalanceRelError"] > 1e-3:
        raise RuntimeError(f"[{case_id} grid={grid_n}] Sealed flux conservation violated: {ss['fluxBalanceRelError']}")

    out: dict[str, Any] = {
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
        "solveSec": round(time.time() - t0, 2),
    }
    if capture_slice:
        out["bathedSliceB64"] = encode_slice_b64_17(sb["c"], "z", 0.0)
        out["sealedSliceB64"] = encode_slice_b64_17(ss["c"], "z", 0.0)
        out["channelMaskBits17"] = encode_mask_bits_17(mask, "z", 0.0)

    cb = sb["c"].detach()
    cs = ss["c"].detach()
    del ux, uy, uz, mask, sb, ss
    if device.type == "cuda":
        torch.cuda.empty_cache()
    return out, cb, cs


def run_svv_case(
    case_id: str,
    label_txt: str,
    n_add: int,
    seed: int,
    device: torch.device,
    run_128: bool = True,
) -> dict[str, Any]:
    t0 = time.time()
    random.seed(seed)
    np.random.seed(seed)
    cube = pv.Cube(center=(0.0, 0.0, 0.0), x_length=0.4, y_length=0.4, z_length=0.4).triangulate().subdivide(2)
    dom = Domain(cube)
    dom.set_random_seed(seed)
    dom.create()
    dom.solve()
    dom.build()

    f = Forest(n_networks=1, n_trees_per_network=[2], physical_clearance=0.002)
    f.set_domain(dom)
    start_pts = [[np.array([[-0.19, 0.06, 0.0]]), np.array([[0.19, -0.06, 0.0]])]]
    dirs = [[np.array([[1.0, 0.0, 0.0]]), np.array([[-1.0, 0.0, 0.0]])]]
    f.set_roots(start_points=start_pts, directions=dirs)
    f.add(n_add)
    f.connect(1)
    gen_sec = round(time.time() - t0, 2)

    segments, seg_meta = extract_forest_segments_mm(f)
    raw_vol_mm3 = sum(math.pi * (seg["rRawMm"] ** 2) * seg["lengthMm"] for seg in segments)
    vol_scale = math.sqrt(TARGET_VOLUME_MM3 / max(raw_vol_mm3, 1e-12))
    for seg in segments:
        seg["rFairMm"] = seg["rRawMm"] * vol_scale
    fair_vol_mm3 = sum(math.pi * (seg["rFairMm"] ** 2) * seg["lengthMm"] for seg in segments)

    raw_radii_um = [seg["rRawMm"] * 1000.0 for seg in segments]
    fair_radii_um = [seg["rFairMm"] * 1000.0 for seg in segments]

    kirch_raw = compute_kirchhoff_metrics(segments, "rRawMm")
    kirch_fair = compute_kirchhoff_metrics(segments, "rFairMm")
    if not kirch_fair.get("graphPercolates"):
        raise RuntimeError(f"[{case_id}] Equal-volume Kirchhoff graph failed to percolate before PDE solve")
    if kirch_fair["kirchhoffMaxResidual"] > 1e-3:
        raise RuntimeError(f"[{case_id}] Equal-volume Kirchhoff residual too high: {kirch_fair['kirchhoffMaxResidual']}")

    score_64, cb64, cs64 = score_segments_advective_pde(
        case_id, segments, "rFairMm", device, grid_n=64, capture_slice=True
    )
    if run_128:
        cb128_init = F.interpolate(cb64[None, None], size=(128, 128, 128), mode="trilinear", align_corners=False)[0, 0]
        cs128_init = F.interpolate(cs64[None, None], size=(128, 128, 128), mode="trilinear", align_corners=False)[0, 0]
        del cb64, cs64
        if device.type == "cuda":
            torch.cuda.empty_cache()
        score_128, cb128, cs128 = score_segments_advective_pde(
            case_id, segments, "rFairMm", device, grid_n=128, capture_slice=False,
            c_init_bathed=cb128_init, c_init_sealed=cs128_init,
        )
        del cb128_init, cs128_init, cb128, cs128
        if device.type == "cuda":
            torch.cuda.empty_cache()
    else:
        del cb64, cs64
        score_128 = None

    preview_segments = [
        [
            round(seg["p0"][0], 3), round(seg["p0"][1], 3), round(seg["p0"][2], 3),
            round(seg["p1"][0], 3), round(seg["p1"][1], 3), round(seg["p1"][2], 3),
            round(seg["rFairMm"], 4),
            0 if seg["kind"] in ("arterial", "inlet-stub") else (1 if seg["kind"] in ("venous", "outlet-stub") else 2),
        ]
        for seg in segments
    ]

    print(
        f"[svVascularize] {case_id}: segs={seg_meta['totalSegments']} (gen {gen_sec}s) "
        f"rawVol={raw_vol_mm3:.4f}->fairVol={fair_vol_mm3:.4f} mm^3 "
        f"fairShear={kirch_fair.get('maxWallShearDynCm2')} dyn/cm^2 "
        f"64^3 bathed={score_64['bathedHypoxicFractionBelow010']*100:.2f}% sealed={score_64['sealedHypoxicFractionBelow010']*100:.2f}%"
        + (
            f" | 128^3 bathed={score_128['bathedHypoxicFractionBelow010']*100:.2f}% sealed={score_128['sealedHypoxicFractionBelow010']*100:.2f}%"
            if score_128
            else ""
        ),
        flush=True,
    )

    return {
        "id": case_id,
        "label": label_txt,
        "terminalsPerTree": n_add + 1,
        "seed": seed,
        "generateSec": gen_sec,
        "segmentCounts": seg_meta,
        "rawGeometry": {
            "totalVolumeMm3": round(raw_vol_mm3, 5),
            "lumenVolumePercent": round(100.0 * raw_vol_mm3 / (CONSTRUCT_WIDTH_MM ** 3), 3),
            "radiusMinMedianMaxUm": [round(min(raw_radii_um), 1), round(float(np.median(raw_radii_um)), 1), round(max(raw_radii_um), 1)],
            "kirchhoffAt250UlMin": kirch_raw,
        },
        "equalVolumeScaledGeometry": {
            "radiusScaleFactor": round(vol_scale, 4),
            "totalVolumeMm3": round(fair_vol_mm3, 4),
            "lumenVolumePercent": round(100.0 * fair_vol_mm3 / (CONSTRUCT_WIDTH_MM ** 3), 2),
            "radiusMinMedianMaxUm": [round(min(fair_radii_um), 1), round(float(np.median(fair_radii_um)), 1), round(max(fair_radii_um), 1)],
            "kirchhoffAt250UlMin": kirch_fair,
        },
        "advectivePdeScore64": score_64,
        "advectivePdeScore128": score_128,
        "gridUncertaintyPp": (
            {
                "bathed": round(abs(score_64["bathedHypoxicFractionBelow010"] - score_128["bathedHypoxicFractionBelow010"]) * 100.0, 2),
                "sealed": round(abs(score_64["sealedHypoxicFractionBelow010"] - score_128["sealedHypoxicFractionBelow010"]) * 100.0, 2),
                "coarseGrid": 64,
                "fineGrid": 128,
            }
            if score_128
            else None
        ),
        "previewSegmentsMm": preview_segments,
    }


def _checkpoint_fingerprint(cid: str, n_add: int, seed: int, info: dict) -> str:
    """Compute a cache-invalidation fingerprint covering geometry params, tool version, and script bytes."""
    h = hashlib.sha256()
    with open(__file__, "rb") as fh:
        h.update(fh.read())
    key = json.dumps(
        {
            "cid": cid,
            "n_add": n_add,
            "seed": seed,
            "targetVol": TARGET_VOLUME_MM3,
            "targetFlow": TARGET_FLOW_UL_MIN,
            "svvVersion": info.get("svvVersion"),
            "torchVersion": info.get("torchVersion"),
        },
        sort_keys=True,
    )
    h.update(key.encode("utf-8"))
    return h.hexdigest()


def main() -> None:
    out_path = os.environ.get("SVV_OUT", "/content/svvascularize-benchmark.json")
    out_dir = os.path.dirname(os.path.abspath(out_path))
    ckpt_dir = os.environ.get("SVV_CHECKPOINT_DIR", os.path.join(tempfile.gettempdir(), "svv_ckpt"))
    force_rerun = os.environ.get("SVV_FORCE_RERUN", "0").strip().lower() in ("1", "true", "yes")
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(ckpt_dir, exist_ok=True)

    info = device_info()
    device = torch.device(info["device"])
    print(f"[v0.29 svVascularize] Running on {info['gpuName']} (svv {info['svvVersion']}, torch {info['torchVersion']})", flush=True)

    case_specs = [
        ("svv-forest-8-terminals", "svVascularize connected arterial–venous forest (8 terminal pairs, equal-volume scaled)", 7, 20261230),
        ("svv-forest-14-terminals", "svVascularize connected arterial–venous forest (14 terminal pairs, equal-volume scaled)", 13, 20261231),
    ]
    cases = []
    for cid, label_txt, n_add, seed in case_specs:
        ckpt_path = os.path.join(ckpt_dir, f"{cid}.json")
        fp = _checkpoint_fingerprint(cid, n_add, seed, info)
        if not force_rerun and os.path.exists(ckpt_path):
            with open(ckpt_path, "r", encoding="utf-8") as fh:
                cached = json.load(fh)
            if isinstance(cached, dict) and cached.get("fingerprint") == fp and isinstance(cached.get("case"), dict):
                print(f"[v0.29 svVascularize] Loaded verified checkpoint for {cid} ({ckpt_path})", flush=True)
                cases.append(cached["case"])
                continue
            print(f"[v0.29 svVascularize] Ignoring stale checkpoint for {cid} (fingerprint mismatch)", flush=True)
        result = run_svv_case(cid, label_txt, n_add=n_add, seed=seed, device=device, run_128=True)
        fd, tmp_ckpt = tempfile.mkstemp(prefix=f".{cid}.", suffix=".tmp", dir=ckpt_dir)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump({"fingerprint": fp, "case": result}, fh, separators=(",", ":"))
                fh.write("\n")
            os.replace(tmp_ckpt, ckpt_path)
        except Exception:
            if os.path.exists(tmp_ckpt):
                os.unlink(tmp_ckpt)
            raise
        cases.append(result)

    payload = {
        "schema": "bioprinting-workbench/external-vascular-benchmark/1",
        "synthetic_in_silico_gpu_study": True,
        "not_wet_lab_validated": True,
        "not_independently_scientifically_reviewed": True,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "tool": {
            "name": "SimVascular/svVascularize (svv)",
            "version": info["svvVersion"],
            "repositoryUrl": "https://github.com/SimVascular/svVascularize",
            "citation": "Sexton ZA, Rutsche D, Herrmann JE, Hudson AR, Sinha S, Du J, Shiwarski DJ, Masaltseva A, Solberg FS, Pham J, Szafron JM, Wu SM, Feinberg AW, Skylar-Scott MA, Marsden AL. Rapid model-guided design of organ-scale synthetic vasculature for biomanufacturing. Science. 2025;388(6752):1198-1204.",
            "doi": "10.1126/science.adj6152",
            "pmcid": "PMC12490288",
        },
        "compute": info,
        "fairComparisonSpec": {
            "constructWidthMm": CONSTRUCT_WIDTH_MM,
            "targetVolumeMm3": TARGET_VOLUME_MM3,
            "lumenVolumePercent": round(100.0 * TARGET_VOLUME_MM3 / (CONSTRUCT_WIDTH_MM ** 3), 2),
            "targetFlowUlPerMin": TARGET_FLOW_UL_MIN,
            "shearCeilingDynCm2": SHEAR_CEILING_DYN_CM2,
            "mediumViscosityMPaS": round(MU_PAS * 1e3, 3),
            "tissueProfileId": "bmsc-agarose-40m",
            "comparatorArtifact": "assets/gpu-studies/vascular-topologies.json",
        },
        "notices": [
            "Outside-tool comparison running unmodified SimVascular/svVascularize (svv) on the exact same 4.0 mm cube, projected onto the exact same lumen volume (3.20 mm^3 = 5.0%) and volumetric flow (250 uL/min) as v0.28 Track 3.2 topologies.",
            "Only the arterial inlet stub touches x = -2.0 mm and only the venous outlet stub touches x = +2.0 mm so equal-volume-scaled interior vessels cannot create spurious extra boundary inlets. Both raw unmodified svVascularize radii and equal-volume-scaled geometries are reported alongside 64^3 and 128^3 3D MAC Stokes + 2nd-order Van Albada TVD-Upwind advective Michaelis-Menten O2 PDE scores (NO lumen_pin, bathed and sealed outer walls).",
            "Stored in a dedicated benchmark fixture rather than Track 3.2 vascular-topologies.json so unmodified external-tool networks that exceed 64 nodes, 128 edges, or 10 dyn/cm^2 wall shear are reported honestly without weakening Track 3.2 validators. Synthetic in-silico benchmark only; not biological or clinical validation.",
        ],
        "cases": cases,
    }

    raw_bytes = (json.dumps(payload, separators=(",", ":")) + "\n").encode("utf-8")
    if len(raw_bytes) > MAX_OUTPUT_BYTES:
        raise RuntimeError(f"svVascularize benchmark exceeded {MAX_OUTPUT_BYTES}-byte cap: {len(raw_bytes)} bytes")

    fd, tmp_path = tempfile.mkstemp(prefix=".svv_out_", dir=out_dir)
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(raw_bytes)
        os.replace(tmp_path, out_path)
    except Exception:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise

    print(f"[v0.29 svVascularize] Wrote {out_path} ({len(raw_bytes)} bytes)", flush=True)


if __name__ == "__main__":
    main()
