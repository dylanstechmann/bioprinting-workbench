#!/usr/bin/env python3
"""v0.29 Outside-Tool Vascular Benchmark: SimVascular/svVascularize (svv) vs. v0.28 Topologies.

Generates connected arterial-to-venous 3D vascular forests using the unmodified open-source
SimVascular/svVascularize package (Sexton ZA, Marsden AL et al., Science 2025;388(6752):1198-1204,
DOI: 10.1126/science.adj6152) inside the exact same 4.0 mm cube ([-2, +2]^3 mm = 0.064 cm^3),
projects total lumen volume onto the exact fair v0.28 Track 3.2 volume (V = 3.20 mm^3 = 5.0%),
and scores every network at the exact same volumetric flow (Q = 250 uL/min, SWIFT 2019) using the
v0.28 3D MAC incompressible Stokes + 2nd-order Van Albada TVD-Upwind advective Michaelis-Menten
O2 PDE solver (NO lumen_pin, both bathed and sealed outer walls, 64^3 and 128^3 grids).

Synthetic in-silico benchmark only; not wet-lab or clinical validation.
"""

from __future__ import annotations

import base64
import datetime
import json
import math
import os
import random
import time
from typing import Any

import numpy as np
import pyvista as pv
import svv
import torch
import torch.nn.functional as F
from scipy.ndimage import label
from svv import Domain, Forest
from svv.tree import TreeParameters

from perfusion_specs import (
    CONSTRUCT_WIDTH_MM,
    HALF_WIDTH_M,
    MEDIUM_VISCOSITY_PAS,
    TISSUE_PROFILES,
    derived_dimensionless,
    flow_ul_min_to_dimless_q,
)
from run_pde_convergence import solve_advection_mm_torch, solve_stokes_mac_torch

TARGET_VOLUME_MM3 = 3.20
TARGET_FLOW_UL_MIN = 250.0
TARGET_FLOW_M3_S = TARGET_FLOW_UL_MIN * 1e-9 / 60.0
SHEAR_CEILING_DYN_CM2 = 10.0
MU_PAS = MEDIUM_VISCOSITY_PAS  # 0.78 mPa*s at 37 C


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


def encode_slice17(field3d: np.ndarray, axis: str = "z", coord_norm: float = 0.0) -> str:
    n = field3d.shape[0]
    idx = max(0, min(n - 1, int(round((coord_norm + 1.0) * 0.5 * (n - 1)))))
    if axis == "z":
        sl = field3d[:, :, idx]
    elif axis == "y":
        sl = field3d[:, idx, :]
    else:
        sl = field3d[idx, :, :]
    # Downsample to 17x17 via exact grid indices matching Track 3.1
    pts = np.linspace(0, n - 1, 17).round().astype(int)
    s17 = sl[np.ix_(pts, pts)].T  # row-major j*17 + i matching JS drawConcCanvas
    q = np.clip(np.round(s17 * 255.0), 0, 255).astype(np.uint8)
    return base64.b64encode(q.tobytes()).decode("ascii")


def encode_mask_bits17(mask3d: np.ndarray, axis: str = "z", coord_norm: float = 0.0) -> str:
    n = mask3d.shape[0]
    idx = max(0, min(n - 1, int(round((coord_norm + 1.0) * 0.5 * (n - 1)))))
    if axis == "z":
        sl = mask3d[:, :, idx]
    elif axis == "y":
        sl = mask3d[:, idx, :]
    else:
        sl = mask3d[idx, :, :]
    pts = np.linspace(0, n - 1, 17).round().astype(int)
    m17 = sl[np.ix_(pts, pts)].T
    return "".join("1" if v else "0" for v in m17.reshape(-1))


def extract_forest_segments_mm(forest: Forest) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Extract all 3D vessel segments (start_mm, end_mm, radius_mm, kind) from a connected svv Forest."""
    tc = forest.connections.tree_connections[0]
    segments: list[dict[str, Any]] = []
    tree_seg_counts = []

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
                continue
            segments.append({
                "p0": p0.tolist(),
                "p1": p1.tolist(),
                "rRawMm": r_mm,
                "lengthMm": length_mm,
                "kind": kind,
                "flowRawCm3S": float(row[22]) if d.shape[1] > 22 and np.isfinite(row[22]) else None,
            })

    # Add short boundary stubs extending tree 0 root to x=-2.0 mm and tree 1 root to x=+2.0 mm
    for ti, x_face in ((0, -2.0), (1, 2.0)):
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
                "flowRawCm3S": float(root_row[22]) if root_row.shape[0] > 22 and np.isfinite(root_row[22]) else None,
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
                    continue
                segments.append({
                    "p0": p0.tolist(),
                    "p1": p1.tolist(),
                    "rRawMm": r_mm,
                    "lengthMm": length_mm,
                    "kind": "anastomosis",
                    "flowRawCm3S": None,
                })
                anast_count += 1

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
    # Quantize endpoints to 1 um (0.001 mm) to weld shared vertices cleanly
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
        adj[a].append(b); adj[b].append(a)
    seen = {inlet_idx}
    stack = [inlet_idx]
    while stack:
        u = stack.pop()
        for v in adj[u]:
            if v not in seen:
                seen.add(v); stack.append(v)
    percolates_graph = outlet_idx in seen

    L = np.zeros((n_nodes, n_nodes), dtype=np.float64)
    g_scale = 1e-10
    for a, b, _, _, g_phys in edges:
        if a not in seen or b not in seen:
            continue
        gn = g_phys / g_scale
        L[a, a] += gn; L[b, b] += gn
        L[a, b] -= gn; L[b, a] -= gn

    if not percolates_graph:
        return {"graphPercolates": False, "nodeCount": n_nodes, "edgeCount": len(edges)}

    free = [i for i in range(n_nodes) if i in seen and i not in (inlet_idx, outlet_idx)]
    p = np.zeros(n_nodes, dtype=np.float64)
    p[inlet_idx] = 1.0
    p[outlet_idx] = 0.0
    if free:
        A = L[np.ix_(free, free)]
        rhs = -L[np.ix_(free, [inlet_idx])] @ np.array([1.0])
        p[free] = np.linalg.solve(A, rhs)

    # Total unit inflow leaving inlet_idx
    q_in_unit = 0.0
    for a, b, _, _, g_phys in edges:
        if a == inlet_idx and b in seen:
            q_in_unit += (g_phys / g_scale) * (p[a] - p[b])
        elif b == inlet_idx and a in seen:
            q_in_unit += (g_phys / g_scale) * (p[b] - p[a])
    flow_scale = TARGET_FLOW_M3_S / max(abs(q_in_unit), 1e-30)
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


@torch.no_grad()
def score_segments_advective_pde(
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
    s = torch.linspace(-1.0 + 1.0 / grid_n, 1.0 - 1.0 / grid_n, grid_n, dtype=torch.float64, device=device)
    X, Y, Z = torch.meshgrid(s, s, s, indexing="ij")
    pts = torch.stack([X, Y, Z], dim=-1)  # (n, n, n, 3)
    mask = torch.zeros((grid_n, grid_n, grid_n), dtype=torch.bool, device=device)
    h = 2.0 / grid_n
    # Same minimum rasterized channel radius rule as Track 3.2 run_vascular_adjoint.py
    min_r_norm = 1.65 * h

    for seg in segments:
        p0 = torch.tensor([c / 2.0 for c in seg["p0"]], dtype=torch.float64, device=device)
        p1 = torch.tensor([c / 2.0 for c in seg["p1"]], dtype=torch.float64, device=device)
        v = p1 - p0
        l2 = torch.dot(v, v).clamp(min=1e-12)
        t = torch.clamp(torch.sum((pts - p0) * v, dim=-1) / l2, 0.0, 1.0)
        closest = p0 + t.unsqueeze(-1) * v
        d2 = torch.sum((pts - closest) ** 2, dim=-1)
        r_norm = max(seg[r_key] / (CONSTRUCT_WIDTH_MM * 0.5), min_r_norm)
        mask |= d2 <= (r_norm ** 2)

    # Keep only component percolating from x=-1 to x=+1
    labeled, num = label(mask.cpu().numpy())
    if num == 0:
        raise RuntimeError(f"Empty rasterized mask at grid={grid_n}")
    in_l = set(np.unique(labeled[0])) - {0}
    out_l = set(np.unique(labeled[-1])) - {0}
    keep = in_l & out_l
    if not keep:
        raise RuntimeError(f"svVascularize rasterized mask at grid={grid_n} did not percolate x=-1..+1 (in={in_l}, out={out_l})")
    mask = torch.from_numpy(np.isin(labeled, list(keep))).to(device=device, dtype=torch.bool)

    ux_s, uy_s, uz_s, _, st_info = solve_stokes_mac_torch(mask, dp=1.0, mu=1.0, tol=1e-5, max_outer=140)
    prof = TISSUE_PROFILES["bmsc-agarose-40m"]
    dim = derived_dimensionless(prof)
    q_t = flow_ul_min_to_dimless_q(TARGET_FLOW_UL_MIN, prof["diffusivityM2PerS"], HALF_WIDTH_M)
    q_raw = max(torch.sum(ux_s[0]).item() * (h * h), 1e-30)
    scale = q_t / q_raw
    ux, uy, uz = ux_s * scale, uy_s * scale, uz_s * scale
    max_u = max(torch.max(torch.abs(ux)).item(), torch.max(torch.abs(uy)).item(), torch.max(torch.abs(uz)).item())
    print(
        f"  [grid={grid_n}] lumen={mask.to(torch.float64).mean().item()*100:.2f}% "
        f"stokesRelDiv={st_info['relDiv']:.2e} maxU={max_u:.1f}",
        flush=True,
    )

    sb = solve_advection_mm_torch(
        mask, ux, uy, uz, da=dim["da"], km=dim["km"], outer_bc="bathed",
        c_init=c_init_bathed, max_newton=320,
    )
    ss = solve_advection_mm_torch(
        mask, ux, uy, uz, da=dim["da"], km=dim["km"], outer_bc="sealed",
        c_init=c_init_sealed if c_init_sealed is not None else sb["c"], max_newton=320,
    )
    assert sb["fluxBalanceRelError"] <= 1e-3, f"Bathed flux conservation violated: {sb['fluxBalanceRelError']}"
    assert ss["fluxBalanceRelError"] <= 1e-3, f"Sealed flux conservation violated: {ss['fluxBalanceRelError']}"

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
        out["bathedSliceB64"] = encode_slice17(sb["c"].cpu().numpy(), axis="z", coord_norm=0.0)
        out["sealedSliceB64"] = encode_slice17(ss["c"].cpu().numpy(), axis="z", coord_norm=0.0)
        out["channelMaskBits17"] = encode_mask_bits17(mask.cpu().numpy(), axis="z", coord_norm=0.0)
    return out, sb["c"], ss["c"]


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

    score_64, cb64, cs64 = score_segments_advective_pde(segments, "rFairMm", device, grid_n=64, capture_slice=True)
    if run_128:
        cb128_init = F.interpolate(cb64[None, None], size=(128, 128, 128), mode="trilinear", align_corners=False)[0, 0]
        cs128_init = F.interpolate(cs64[None, None], size=(128, 128, 128), mode="trilinear", align_corners=False)[0, 0]
        score_128, _, _ = score_segments_advective_pde(
            segments, "rFairMm", device, grid_n=128, capture_slice=False,
            c_init_bathed=cb128_init, c_init_sealed=cs128_init,
        )
    else:
        score_128 = None

    # Compact segment projection for SVG preview (round to 3 decimals in mm)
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
        + (f" | 128^3 bathed={score_128['bathedHypoxicFractionBelow010']*100:.2f}% sealed={score_128['sealedHypoxicFractionBelow010']*100:.2f}%" if score_128 else ""),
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


def main() -> None:
    out_path = os.environ.get("SVV_OUT", "/content/svvascularize-benchmark.json")
    info = device_info()
    device = torch.device(info["device"])
    print(f"[v0.29 svVascularize] Running on {info['gpuName']} (svv {info['svvVersion']}, torch {info['torchVersion']})", flush=True)

    cases = [
        run_svv_case(
            case_id="svv-forest-8-terminals",
            label_txt="svVascularize connected arterial–venous forest (8 terminal pairs, equal-volume scaled)",
            n_add=7,
            seed=20261230,
            device=device,
            run_128=True,
        ),
        run_svv_case(
            case_id="svv-forest-14-terminals",
            label_txt="svVascularize connected arterial–venous forest (14 terminal pairs, equal-volume scaled)",
            n_add=13,
            seed=20261231,
            device=device,
            run_128=True,
        ),
    ]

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
            "Both raw unmodified svVascularize radii and equal-volume-scaled geometries are reported transparently alongside 64^3 (matching Track 3.2) and 128^3 3D MAC Stokes + 2nd-order Van Albada TVD-Upwind advective Michaelis-Menten O2 PDE scores (NO lumen_pin, bathed and sealed outer walls).",
            "Stored in a dedicated benchmark fixture rather than Track 3.2 vascular-topologies.json so unmodified external-tool networks that exceed 64 nodes, 128 edges, or 10 dyn/cm^2 wall shear are reported honestly without weakening Track 3.2 validators. Synthetic in-silico benchmark only; not biological or clinical validation.",
        ],
        "cases": cases,
    }

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
        fh.write("\n")
    size = os.path.getsize(out_path)
    print(f"[v0.29 svVascularize] Wrote {out_path} ({size} bytes)", flush=True)
    assert size <= 49152, f"svVascularize benchmark exceeded 48 KiB cap: {size} bytes"


if __name__ == "__main__":
    main()
