#!/usr/bin/env python3
"""Independent CPU NumPy reference solver for v0.28 advective perfusion:
- Exact analytical Hagen-Poiseuille velocities for straight & dual-sheet channels
- 3D MAC staggered incompressible Stokes solver (symmetric half-cell inlet/outlet BCs)
- 3D MAC staggered steady incompressible Navier-Stokes solver (Picard-Oseen check)
- Watertight hydrogel default (K_gel = 0) + measured collagen permeability sensitivity check
- 2nd-order Van Leer TVD advection + diffusion + Michaelis-Menten O2 solver (NO lumen_pin!)
- Both bathed (c=1 on outer gel faces) and sealed (zero-flux on outer gel faces) BCs
- Independent boundary-flux conservation audit (O2_in - O2_out == O2_consumed)
- 7-point numerical verification test suite

Synthetic in-silico numerical solver only; not wet-lab or clinical validation.
"""

from __future__ import annotations

import argparse
import json
import math
import time
from typing import Any

import numpy as np

from perfusion_specs import (
    COLLAGEN_PERMEABILITY_M2,
    CONSTRUCT_WIDTH_MM,
    FLOW_RATES_UL_PER_MIN,
    HALF_WIDTH_M,
    MEDIUM_DENSITY_KG_M3,
    MEDIUM_VISCOSITY_PAS,
    PERFUSION_LAYOUTS,
    TISSUE_PROFILES,
    derived_dimensionless,
    flow_ul_min_to_dimless_q,
)


def build_channel_mask_np(n: int, geom: str) -> tuple[np.ndarray, dict[str, Any]]:
    """Build boolean lumen mask (n, n, n) and geometry metadata on [-1, 1]^3."""
    s = np.linspace(-1.0 + 1.0 / n, 1.0 - 1.0 / n, n, dtype=np.float64)
    X, Y, Z = np.meshgrid(s, s, s, indexing="ij")
    mask = np.zeros((n, n, n), dtype=bool)
    meta: dict[str, Any] = {"geometry": geom, "dualSheet": False}

    if geom == "avascular-box":
        return mask, meta
    if geom == "single-central-channel":
        r = 0.14
        mask = (Y ** 2 + Z ** 2) <= r ** 2
        meta["channelsX"] = [(0.0, 0.0, r)]
        return mask, meta
    if geom == "rectilinear-2x2":
        r = 0.11
        centers = [(cy, cz, r) for cy in (-0.42, 0.42) for cz in (-0.42, 0.42)]
        for cy, cz, rad in centers:
            mask |= ((Y - cy) ** 2 + (Z - cz) ** 2) <= rad ** 2
        meta["channelsX"] = centers
        return mask, meta
    if geom == "sacrificial-3x3":
        r = 0.085
        centers = [(cy, cz, r) for cy in (-0.52, 0.0, 0.52) for cz in (-0.52, 0.0, 0.52)]
        for cy, cz, rad in centers:
            mask |= ((Y - cy) ** 2 + (Z - cz) ** 2) <= rad ** 2
        meta["channelsX"] = centers
        return mask, meta
    if geom == "dlp-fine-lattice":
        r = 0.065
        centers = [(cy, cz, r) for cy in (-0.55, -0.18, 0.18, 0.55) for cz in (-0.55, -0.18, 0.18, 0.55)]
        for cy, cz, rad in centers:
            mask |= ((Y - cy) ** 2 + (Z - cz) ** 2) <= rad ** 2
        meta["channelsX"] = centers
        return mask, meta
    if geom == "fresh-coaxial-bifurcation":
        r = 0.11
        split = 0.42 / (1.0 + np.exp(-6.0 * X))
        mask = (((Y - split) ** 2 + Z ** 2) <= r ** 2) | (((Y + split) ** 2 + Z ** 2) <= r ** 2)
        meta["radius"] = r
        return mask, meta
    if geom == "volumetric-gyroid-pores":
        k = 2.0 * math.pi
        g = np.sin(k * X) * np.cos(k * Y) + np.sin(k * Y) * np.cos(k * Z) + np.sin(k * Z) * np.cos(k * X)
        mask = g > 0.95
        # Keep only the connected lumen component spanning x=0 to x=n-1 (remove isolated pockets)
        mask = _keep_percolating_x_component(mask)
        return mask, meta
    if geom == "dual-countercurrent-alveolar":
        r = 0.09
        ch_x = [(-0.45, 0.30, r), (0.0, 0.30, r), (0.45, 0.30, r)]
        ch_y = [(-0.45, -0.30, r), (0.0, -0.30, r), (0.45, -0.30, r)]
        mx = np.zeros((n, n, n), dtype=bool)
        my = np.zeros((n, n, n), dtype=bool)
        for cy, cz, rad in ch_x:
            mx |= ((Y - cy) ** 2 + (Z - cz) ** 2) <= rad ** 2
        for cx, cz, rad in ch_y:
            my |= ((X - cx) ** 2 + (Z - cz) ** 2) <= rad ** 2
        mask = mx | my
        meta["dualSheet"] = True
        meta["channelsX"] = ch_x
        meta["channelsY"] = ch_y
        meta["maskX"] = mx
        meta["maskY"] = my
        return mask, meta
    raise ValueError(f"Unknown channel geometry: {geom}")


def _keep_percolating_x_component(mask: np.ndarray) -> np.ndarray:
    """Keep lumen voxels reachable from x=0 inlet AND x=n-1 outlet (6-connected)."""
    from scipy.ndimage import label

    labeled, num = label(mask)
    if num == 0:
        return mask
    inlet_labels = set(np.unique(labeled[0, :, :])) - {0}
    outlet_labels = set(np.unique(labeled[-1, :, :])) - {0}
    keep = inlet_labels & outlet_labels
    if not keep:
        return mask
    return np.isin(labeled, list(keep))


def build_poiseuille_velocity_np(
    n: int, geom: str, q_tilde: float
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, dict[str, Any]]:
    """Exact divergence-free laminar Poiseuille face velocities inside straight channels.
    Hydrogel outside channels is strictly watertight (u = 0).
    For dual-countercurrent-alveolar, X-sheet carries q_tilde/2 along +x and Y-sheet carries q_tilde/2 along +y.
    """
    h = 2.0 / n
    mask, meta = build_channel_mask_np(n, geom)
    ux = np.zeros((n + 1, n, n), dtype=np.float64)
    uy = np.zeros((n, n + 1, n), dtype=np.float64)
    uz = np.zeros((n, n, n + 1), dtype=np.float64)

    if q_tilde <= 0.0 or geom == "avascular-box":
        return mask, ux, uy, uz, {"solver": "zero-flow", "maxDiv": 0.0, "qDiscrete": 0.0, **meta}

    s = np.linspace(-1.0 + 0.5 * h, 1.0 - 0.5 * h, n, dtype=np.float64)
    Y2, Z2 = np.meshgrid(s, s, indexing="ij")

    if not meta.get("dualSheet"):
        prof = np.zeros((n, n), dtype=np.float64)
        for cy, cz, rad in meta["channelsX"]:
            r2 = (Y2 - cy) ** 2 + (Z2 - cz) ** 2
            inside = r2 <= rad ** 2
            prof = np.where(inside, np.maximum(prof, 1.0 - r2 / (rad ** 2)), prof)
        q_raw = float(prof.sum()) * (h * h)
        scale = q_tilde / max(q_raw, 1e-30)
        ux[:, :, :] = (prof * scale)[None, :, :]
        q_disc = float(ux[0].sum()) * (h * h)
        return mask, ux, uy, uz, {
            "solver": "exact-poiseuille",
            "maxDiv": 0.0,
            "qDiscrete": q_disc,
            "uMaxDimless": float(ux.max()),
            "uMeanLumenDimless": float(ux[0][mask[0]].mean()) if mask[0].any() else 0.0,
            **meta,
        }

    # Dual orthogonal sheets: X-sheet carries q_tilde/2 along +x, Y-sheet carries q_tilde/2 along +y.
    q_sheet = 0.5 * q_tilde
    prof_x = np.zeros((n, n), dtype=np.float64)
    for cy, cz, rad in meta["channelsX"]:
        r2 = (Y2 - cy) ** 2 + (Z2 - cz) ** 2
        inside = r2 <= rad ** 2
        prof_x = np.where(inside, np.maximum(prof_x, 1.0 - r2 / (rad ** 2)), prof_x)
    qx_raw = float(prof_x.sum()) * (h * h)
    ux[:, :, :] = (prof_x * (q_sheet / max(qx_raw, 1e-30)))[None, :, :]

    X2, Z2_y = np.meshgrid(s, s, indexing="ij")
    prof_y = np.zeros((n, n), dtype=np.float64)
    for cx, cz, rad in meta["channelsY"]:
        r2 = (X2 - cx) ** 2 + (Z2_y - cz) ** 2
        inside = r2 <= rad ** 2
        prof_y = np.where(inside, np.maximum(prof_y, 1.0 - r2 / (rad ** 2)), prof_y)
    qy_raw = float(prof_y.sum()) * (h * h)
    uy[:, :, :] = (prof_y * (q_sheet / max(qy_raw, 1e-30)))[:, None, :]

    q_disc = float(ux[0].sum() + uy[:, 0, :].sum()) * (h * h)
    return mask, ux, uy, uz, {
        "solver": "exact-poiseuille-xy",
        "maxDiv": 0.0,
        "qDiscrete": q_disc,
        "qXSheet": float(ux[0].sum()) * (h * h),
        "qYSheet": float(uy[:, 0, :].sum()) * (h * h),
        "uMaxDimless": float(max(ux.max(), uy.max())),
        **meta,
    }


def _mac_active_masks(mask: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Active velocity face masks for MAC staggered grid inside watertight lumen mask."""
    n = mask.shape[0]
    ax = np.zeros((n + 1, n, n), dtype=bool)
    ax[0] = mask[0]
    ax[n] = mask[-1]
    ax[1:n] = mask[:-1] & mask[1:]

    ay = np.zeros((n, n + 1, n), dtype=bool)
    ay[:, 1:n, :] = mask[:, :-1, :] & mask[:, 1:, :]

    az = np.zeros((n, n, n + 1), dtype=bool)
    az[:, :, 1:n] = mask[:, :, :-1] & mask[:, :, 1:]
    return ax, ay, az


def _apply_viscous_comp(u: np.ndarray, active: np.ndarray, h: float, half_x_ends: bool) -> np.ndarray:
    """Apply symmetric positive-definite MAC viscous operator (-Lap u) on one component.
    No-slip wall adjacent faces sit h/2 from solid wall -> ghost reflection u_ghost = -u -> +2/h^2 on diag.
    If half_x_ends=True (ux), faces i=0 and i=n use exact half-cell control volumes so G = -D^T!
    """
    inv_h2 = 1.0 / (h * h)
    out = np.zeros_like(u)

    # X neighbors
    # Interior x-connections between face i and i+1
    both_x = active[:-1] & active[1:]
    diff_x = (u[:-1] - u[1:]) * inv_h2
    out[:-1] += np.where(both_x, diff_x, 0.0)
    out[1:] -= np.where(both_x, diff_x, 0.0)
    if half_x_ends:
        # For ux, i=0 and i=n are Neumann (du/dx=0); interior faces adjacent to dead-end wall get wall reflection
        dead_left = active[1:] & (~active[:-1])
        dead_right = active[:-1] & (~active[1:])
        out[1:] += np.where(dead_left, 2.0 * u[1:] * inv_h2, 0.0)
        out[:-1] += np.where(dead_right, 2.0 * u[:-1] * inv_h2, 0.0)
        w_trans = np.ones_like(u)
        w_trans[0] = 0.5
        w_trans[-1] = 0.5
    else:
        # For uy, uz: outer x=0 and x=n-1 faces are open inlet/outlet -> Neumann (du/dx=0)
        # Interior solid wall along x sits h/2 away -> 2*u/h^2
        dead_left = active[1:] & (~active[:-1])
        dead_right = active[:-1] & (~active[1:])
        out[1:] += np.where(dead_left, 2.0 * u[1:] * inv_h2, 0.0)
        out[:-1] += np.where(dead_right, 2.0 * u[:-1] * inv_h2, 0.0)
        w_trans = np.ones_like(u)

    # Y neighbors
    both_y = active[:, :-1, :] & active[:, 1:, :]
    wy = 0.5 * (w_trans[:, :-1, :] + w_trans[:, 1:, :])
    diff_y = (u[:, :-1, :] - u[:, 1:, :]) * inv_h2 * wy
    out[:, :-1, :] += np.where(both_y, diff_y, 0.0)
    out[:, 1:, :] -= np.where(both_y, diff_y, 0.0)
    # Wall along y (distance h/2 -> factor 2)
    wall_ym = active[:, 1:, :] & (~active[:, :-1, :])
    wall_yp = active[:, :-1, :] & (~active[:, 1:, :])
    out[:, 1:, :] += np.where(wall_ym, 2.0 * w_trans[:, 1:, :] * u[:, 1:, :] * inv_h2, 0.0)
    out[:, :-1, :] += np.where(wall_yp, 2.0 * w_trans[:, :-1, :] * u[:, :-1, :] * inv_h2, 0.0)
    # Box boundaries y=0 and y=-1 are solid walls for ux, uz (and inactive for uy)
    out[:, 0, :] += np.where(active[:, 0, :], 2.0 * w_trans[:, 0, :] * u[:, 0, :] * inv_h2, 0.0)
    out[:, -1, :] += np.where(active[:, -1, :], 2.0 * w_trans[:, -1, :] * u[:, -1, :] * inv_h2, 0.0)

    # Z neighbors
    both_z = active[:, :, :-1] & active[:, :, 1:]
    wz = 0.5 * (w_trans[:, :, :-1] + w_trans[:, :, 1:])
    diff_z = (u[:, :, :-1] - u[:, :, 1:]) * inv_h2 * wz
    out[:, :, :-1] += np.where(both_z, diff_z, 0.0)
    out[:, :, 1:] -= np.where(both_z, diff_z, 0.0)
    wall_zm = active[:, :, 1:] & (~active[:, :, :-1])
    wall_zp = active[:, :, :-1] & (~active[:, :, 1:])
    out[:, :, 1:] += np.where(wall_zm, 2.0 * w_trans[:, :, 1:] * u[:, :, 1:] * inv_h2, 0.0)
    out[:, :, :-1] += np.where(wall_zp, 2.0 * w_trans[:, :, :-1] * u[:, :, :-1] * inv_h2, 0.0)
    out[:, :, 0] += np.where(active[:, :, 0], 2.0 * w_trans[:, :, 0] * u[:, :, 0] * inv_h2, 0.0)
    out[:, :, -1] += np.where(active[:, :, -1], 2.0 * w_trans[:, :, -1] * u[:, :, -1] * inv_h2, 0.0)

    return np.where(active, out, 0.0)


def _viscous_diag(active: np.ndarray, h: float, half_x_ends: bool) -> np.ndarray:
    inv_h2 = 1.0 / (h * h)
    d = np.zeros(active.shape, dtype=np.float64)
    w_trans = np.ones(active.shape, dtype=np.float64)
    if half_x_ends:
        w_trans[0] = 0.5
        w_trans[-1] = 0.5

    both_x = active[:-1] & active[1:]
    d[:-1] += np.where(both_x, inv_h2, 0.0)
    d[1:] += np.where(both_x, inv_h2, 0.0)
    d[1:] += np.where(active[1:] & (~active[:-1]), 2.0 * inv_h2, 0.0)
    d[:-1] += np.where(active[:-1] & (~active[1:]), 2.0 * inv_h2, 0.0)

    both_y = active[:, :-1, :] & active[:, 1:, :]
    wy = 0.5 * (w_trans[:, :-1, :] + w_trans[:, 1:, :])
    d[:, :-1, :] += np.where(both_y, inv_h2 * wy, 0.0)
    d[:, 1:, :] += np.where(both_y, inv_h2 * wy, 0.0)
    d[:, 1:, :] += np.where(active[:, 1:, :] & (~active[:, :-1, :]), 2.0 * w_trans[:, 1:, :] * inv_h2, 0.0)
    d[:, :-1, :] += np.where(active[:, :-1, :] & (~active[:, 1:, :]), 2.0 * w_trans[:, :-1, :] * inv_h2, 0.0)
    d[:, 0, :] += np.where(active[:, 0, :], 2.0 * w_trans[:, 0, :] * inv_h2, 0.0)
    d[:, -1, :] += np.where(active[:, -1, :], 2.0 * w_trans[:, -1, :] * inv_h2, 0.0)

    both_z = active[:, :, :-1] & active[:, :, 1:]
    wz = 0.5 * (w_trans[:, :, :-1] + w_trans[:, :, 1:])
    d[:, :, :-1] += np.where(both_z, inv_h2 * wz, 0.0)
    d[:, :, 1:] += np.where(both_z, inv_h2 * wz, 0.0)
    d[:, :, 1:] += np.where(active[:, :, 1:] & (~active[:, :, :-1]), 2.0 * w_trans[:, :, 1:] * inv_h2, 0.0)
    d[:, :, :-1] += np.where(active[:, :, :-1] & (~active[:, :, 1:]), 2.0 * w_trans[:, :, :-1] * inv_h2, 0.0)
    d[:, :, 0] += np.where(active[:, :, 0], 2.0 * w_trans[:, :, 0] * inv_h2, 0.0)
    d[:, :, -1] += np.where(active[:, :, -1], 2.0 * w_trans[:, :, -1] * inv_h2, 0.0)

    return np.where(active, d, 1.0)


def _solve_spd_pcg(apply_fn, diag: np.ndarray, rhs: np.ndarray, x0: np.ndarray, active: np.ndarray, tol: float = 1e-10, max_it: int = 800) -> np.ndarray:
    x = np.where(active, x0, 0.0)
    r = np.where(active, rhs - apply_fn(x), 0.0)
    bn = float(np.linalg.norm(rhs[active])) if active.any() else 0.0
    if bn < 1e-30 or float(np.linalg.norm(r[active])) <= tol * bn:
        return x
    inv_d = np.where(active, 1.0 / np.maximum(diag, 1e-30), 0.0)
    z = r * inv_d
    p = z.copy()
    rz = float(np.sum(r * z))
    for k in range(1, max_it + 1):
        ap = apply_fn(p)
        pap = float(np.sum(p * ap))
        if pap <= 1e-30:
            break
        alpha = rz / pap
        x += alpha * p
        r -= alpha * ap
        if k % 10 == 0 and float(np.linalg.norm(r[active])) <= tol * bn:
            break
        z = r * inv_d
        rz_new = float(np.sum(r * z))
        p = z + (rz_new / (rz + 1e-30)) * p
        rz = rz_new
    return np.where(active, x, 0.0)


def _mac_div(ux: np.ndarray, uy: np.ndarray, uz: np.ndarray, mask: np.ndarray, h: float) -> np.ndarray:
    inv_h = 1.0 / h
    div = (ux[1:] - ux[:-1] + uy[:, 1:, :] - uy[:, :-1, :] + uz[:, :, 1:] - uz[:, :, :-1]) * inv_h
    return np.where(mask, div, 0.0)


def _mac_grad(p: np.ndarray, ax: np.ndarray, ay: np.ndarray, az: np.ndarray, h: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Exact algebraic -D^T p (homogeneous pressure BCs; inlet dp enters RHS separately)."""
    inv_h = 1.0 / h
    gx = np.zeros(ax.shape, dtype=np.float64)
    gy = np.zeros(ay.shape, dtype=np.float64)
    gz = np.zeros(az.shape, dtype=np.float64)
    gx[0] = np.where(ax[0], p[0] * inv_h, 0.0)
    gx[-1] = np.where(ax[-1], -p[-1] * inv_h, 0.0)
    gx[1:-1] = np.where(ax[1:-1], (p[1:] - p[:-1]) * inv_h, 0.0)
    gy[:, 1:-1, :] = np.where(ay[:, 1:-1, :], (p[:, 1:, :] - p[:, :-1, :]) * inv_h, 0.0)
    gz[:, :, 1:-1] = np.where(az[:, :, 1:-1], (p[:, :, 1:] - p[:, :, :-1]) * inv_h, 0.0)
    return gx, gy, gz


def _solve_lumen_poisson(
    rhs: np.ndarray, mask: np.ndarray, ax: np.ndarray, ay: np.ndarray, az: np.ndarray, h: float, tol: float = 1e-6, max_it: int = 500
) -> np.ndarray:
    """Solve lumen pressure-Poisson (-D D^T) q = rhs with Dirichlet q=0 at open inlet/outlet faces
    and zero-flux on solid walls (Cahouet-Chabard / SIMPLE preconditioner for slender Stokes channels)."""
    inv_h2 = 1.0 / (h * h)
    # Count active faces around each lumen cell (inlet/outlet faces contribute 1/h^2 because grad = p/h, div = u/h)
    diag = np.zeros(mask.shape, dtype=np.float64)
    diag += ax[:-1].astype(np.float64) * inv_h2
    diag += ax[1:].astype(np.float64) * inv_h2
    diag += ay[:, :-1, :].astype(np.float64) * inv_h2
    diag += ay[:, 1:, :].astype(np.float64) * inv_h2
    diag += az[:, :, :-1].astype(np.float64) * inv_h2
    diag += az[:, :, 1:].astype(np.float64) * inv_h2
    diag = np.where(mask, np.maximum(diag, inv_h2), 1.0)

    ax_i = ax[1:-1].astype(np.float64) * inv_h2
    ay_i = ay[:, 1:-1, :].astype(np.float64) * inv_h2
    az_i = az[:, :, 1:-1].astype(np.float64) * inv_h2

    def apply_p(q: np.ndarray) -> np.ndarray:
        out = diag * q
        out[:-1] -= ax_i * q[1:]
        out[1:] -= ax_i * q[:-1]
        out[:, :-1, :] -= ay_i * q[:, 1:, :]
        out[:, 1:, :] -= ay_i * q[:, :-1, :]
        out[:, :, :-1] -= az_i * q[:, :, 1:]
        out[:, :, 1:] -= az_i * q[:, :, :-1]
        return np.where(mask, out, 0.0)

    return _solve_spd_pcg(apply_p, diag, rhs, np.zeros_like(rhs), mask, tol=tol, max_it=max_it)


def solve_stokes_mac_np(
    mask: np.ndarray,
    dp: float = 1.0,
    mu: float = 1.0,
    tol: float = 1e-6,
    max_outer: int = 80,
    extra_rhs: tuple[np.ndarray, np.ndarray, np.ndarray] | None = None,
    p_init: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, dict[str, Any]]:
    """Solve 3D incompressible Stokes (-mu Lap u + grad p = f, div u = 0) inside lumen mask
    with p(x=-1)=dp, p(x=+1)=0, and exact no-slip walls on ~mask via Preconditioned Uzawa-CG
    with Cahouet-Chabard / Darcy-Poisson Schur preconditioner M^-1 r = mu r + (mu/R_eff^2) (-D D^T)^-1 r."""
    t0 = time.time()
    n = mask.shape[0]
    h = 2.0 / n
    ax, ay, az = _mac_active_masks(mask)
    dx = mu * _viscous_diag(ax, h, True)
    dy = mu * _viscous_diag(ay, h, False)
    dz = mu * _viscous_diag(az, h, False)

    def apply_ax(v): return mu * _apply_viscous_comp(v, ax, h, True)
    def apply_ay(v): return mu * _apply_viscous_comp(v, ay, h, False)
    def apply_az(v): return mu * _apply_viscous_comp(v, az, h, False)

    rhs_x = np.zeros_like(dx)
    rhs_x[0] = np.where(ax[0], dp / h, 0.0)
    rhs_y = np.zeros_like(dy)
    rhs_z = np.zeros_like(dz)
    if extra_rhs is not None:
        rhs_x = rhs_x + extra_rhs[0]
        rhs_y = rhs_y + extra_rhs[1]
        rhs_z = rhs_z + extra_rhs[2]

    # Estimate effective hydraulic resistance scale (mu / R_eff^2) from mean diagonal of A / 6 vs 1/h^2,
    # or directly from a single lumen pressure-Poisson solve for p0!
    if p_init is not None:
        p = np.where(mask, p_init, 0.0)
    else:
        rhs_p0 = np.zeros(mask.shape, dtype=np.float64)
        rhs_p0[0] = np.where(ax[0], dp / (h * h), 0.0)
        p = _solve_lumen_poisson(rhs_p0, mask, ax, ay, az, h, tol=1e-8, max_it=600)

    # Estimate Darcy resistance beta_darcy ~ (8*mu / R_eff^2) from lumen surface-to-volume ratio!
    # Surface area / volume = 2 / R for a cylinder -> (2 / R)^2 * 2 = 8 / R^2!
    wall_faces = (
        (mask[:-1] ^ mask[1:]).sum()
        + (mask[:, :-1, :] ^ mask[:, 1:, :]).sum()
        + (mask[:, :, :-1] ^ mask[:, :, 1:]).sum()
        + mask[:, 0, :].sum() + mask[:, -1, :].sum()
        + mask[:, :, 0].sum() + mask[:, :, -1].sum()
    )
    lumen_voxels = max(int(mask.sum()), 1)
    sv_ratio = float(wall_faces) / (lumen_voxels * h)  # ~ 2 / R_eff
    darcy_coeff = mu * max(1.0, 2.0 * (sv_ratio ** 2))  # ~ 8 * mu / R_eff^2

    def precond_schur(res_p: np.ndarray) -> np.ndarray:
        qp = _solve_lumen_poisson(res_p, mask, ax, ay, az, h, tol=1e-5, max_it=400)
        return np.where(mask, mu * res_p + darcy_coeff * qp, 0.0)

    def solve_vel(p_field: np.ndarray, inner_tol: float = 1e-10):
        gx, gy, gz = _mac_grad(p_field, ax, ay, az, h)
        ux = _solve_spd_pcg(apply_ax, dx, rhs_x - gx, np.zeros_like(dx), ax, tol=inner_tol, max_it=1200)
        uy = _solve_spd_pcg(apply_ay, dy, rhs_y - gy, np.zeros_like(dy), ay, tol=inner_tol, max_it=1200)
        uz = _solve_spd_pcg(apply_az, dz, rhs_z - gz, np.zeros_like(dz), az, tol=inner_tol, max_it=1200)
        return ux, uy, uz

    def apply_schur(q_field: np.ndarray, inner_tol: float = 1e-10):
        gx, gy, gz = _mac_grad(q_field, ax, ay, az, h)
        vx = _solve_spd_pcg(apply_ax, dx, gx, np.zeros_like(dx), ax, tol=inner_tol, max_it=1200)
        vy = _solve_spd_pcg(apply_ay, dy, gy, np.zeros_like(dy), ay, tol=inner_tol, max_it=1200)
        vz = _solve_spd_pcg(apply_az, dz, gz, np.zeros_like(dz), az, tol=inner_tol, max_it=1200)
        return -_mac_div(vx, vy, vz, mask, h), (vx, vy, vz)

    ux, uy, uz = solve_vel(p, inner_tol=1e-10)
    # S p = -D A^-1 rhs => residual r = -D u(p)
    r = -_mac_div(ux, uy, uz, mask, h)
    u_ref = max(float(np.abs(ux).max()), 1e-12)
    div_scale = u_ref / h

    z = precond_schur(r)
    d_dir = z.copy()
    rz = float(np.sum(r * z))
    outer_iters = 0
    for k in range(1, max_outer + 1):
        div_inf = float(np.abs(r[mask]).max()) if mask.any() else 0.0
        if div_inf <= tol * div_scale:
            break
        outer_iters = k
        sq, (vx, vy, vz) = apply_schur(d_dir, inner_tol=min(1e-9, tol * 1e-2))
        dsq = float(np.sum(d_dir * sq))
        if dsq <= 1e-30:
            break
        alpha = rz / dsq
        p += alpha * d_dir
        ux -= alpha * vx
        uy -= alpha * vy
        uz -= alpha * vz
        r -= alpha * sq
        z = precond_schur(r)
        rz_new = float(np.sum(r * z))
        d_dir = z + (rz_new / (rz + 1e-30)) * d_dir
        rz = rz_new

    div_final = _mac_div(ux, uy, uz, mask, h)
    max_div_final = float(np.abs(div_final[mask]).max()) if mask.any() else 0.0
    if mask.any() and ((not math.isfinite(max_div_final)) or max_div_final > tol * div_scale * 1.05):
        raise RuntimeError(
            f"Stokes Uzawa did not converge: max|div u|={max_div_final:.3e} > tol*scale={tol * div_scale:.3e} after {outer_iters} outer iterations"
        )
    q_in = float(ux[0].sum()) * (h * h)
    q_out = float(ux[-1].sum()) * (h * h)
    info = {
        "solver": "stokes-3d-pcg-uzawa",
        "outerIters": outer_iters,
        "qIn": q_in,
        "qOut": q_out,
        "qRelDiff": abs(q_in - q_out) / max(abs(q_in), 1e-30),
        "maxDiv": max_div_final,
        "relDiv": (max_div_final / max(float(np.abs(ux).max()) / h, 1e-30)) if mask.any() else 0.0,
        "solveSec": round(time.time() - t0, 3),
    }
    return ux, uy, uz, p, info


def _mac_convective_term(
    ux: np.ndarray, uy: np.ndarray, uz: np.ndarray,
    ax: np.ndarray, ay: np.ndarray, az: np.ndarray, h: float
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Compute convective term (u . grad) u on active MAC faces using conservative upwind differences."""
    inv_h = 1.0 / h

    # Interpolate transverse velocities onto ux faces (i=1..n-1)
    cx = np.zeros_like(ux)
    # d(ux)/dx upwind at interior ux faces 1..n-1
    ux_int = ux[1:-1]
    dux_b = (ux[1:-1] - ux[:-2]) * inv_h
    dux_f = (ux[2:] - ux[1:-1]) * inv_h
    cx[1:-1] += np.where(ux_int >= 0.0, ux_int * dux_b, ux_int * dux_f)
    # uy at ux faces (i=1..n-1): average of 4 neighboring uy faces
    uy_at_x = 0.25 * (uy[:-1, :-1, :] + uy[:-1, 1:, :] + uy[1:, :-1, :] + uy[1:, 1:, :])
    dux_yb = np.zeros_like(ux_int)
    dux_yf = np.zeros_like(ux_int)
    dux_yb[:, 1:, :] = (ux_int[:, 1:, :] - ux_int[:, :-1, :]) * inv_h
    dux_yb[:, 0, :] = 2.0 * ux_int[:, 0, :] * inv_h
    dux_yf[:, :-1, :] = (ux_int[:, 1:, :] - ux_int[:, :-1, :]) * inv_h
    dux_yf[:, -1, :] = -2.0 * ux_int[:, -1, :] * inv_h
    cx[1:-1] += np.where(uy_at_x >= 0.0, uy_at_x * dux_yb, uy_at_x * dux_yf)
    # uz at ux faces
    uz_at_x = 0.25 * (uz[:-1, :, :-1] + uz[:-1, :, 1:] + uz[1:, :, :-1] + uz[1:, :, 1:])
    dux_zb = np.zeros_like(ux_int)
    dux_zf = np.zeros_like(ux_int)
    dux_zb[:, :, 1:] = (ux_int[:, :, 1:] - ux_int[:, :, :-1]) * inv_h
    dux_zb[:, :, 0] = 2.0 * ux_int[:, :, 0] * inv_h
    dux_zf[:, :, :-1] = (ux_int[:, :, 1:] - ux_int[:, :, :-1]) * inv_h
    dux_zf[:, :, -1] = -2.0 * ux_int[:, :, -1] * inv_h
    cx[1:-1] += np.where(uz_at_x >= 0.0, uz_at_x * dux_zb, uz_at_x * dux_zf)
    cx = np.where(ax, cx, 0.0)

    # cy at active uy faces (j=1..n-1)
    cy = np.zeros_like(uy)
    uy_int = uy[:, 1:-1, :]
    ux_at_y = 0.25 * (ux[:-1, :-1, :] + ux[1:, :-1, :] + ux[:-1, 1:, :] + ux[1:, 1:, :])
    duy_xb = np.zeros_like(uy_int)
    duy_xf = np.zeros_like(uy_int)
    duy_xb[1:, :, :] = (uy_int[1:, :, :] - uy_int[:-1, :, :]) * inv_h
    duy_xf[:-1, :, :] = (uy_int[1:, :, :] - uy_int[:-1, :, :]) * inv_h
    cy[:, 1:-1, :] += np.where(ux_at_y >= 0.0, ux_at_y * duy_xb, ux_at_y * duy_xf)
    duy_yb = (uy[:, 1:-1, :] - uy[:, :-2, :]) * inv_h
    duy_yf = (uy[:, 2:, :] - uy[:, 1:-1, :]) * inv_h
    cy[:, 1:-1, :] += np.where(uy_int >= 0.0, uy_int * duy_yb, uy_int * duy_yf)
    uz_at_y = 0.25 * (uz[:, :-1, :-1] + uz[:, :-1, 1:] + uz[:, 1:, :-1] + uz[:, 1:, 1:])
    duy_zb = np.zeros_like(uy_int)
    duy_zf = np.zeros_like(uy_int)
    duy_zb[:, :, 1:] = (uy_int[:, :, 1:] - uy_int[:, :, :-1]) * inv_h
    duy_zb[:, :, 0] = 2.0 * uy_int[:, :, 0] * inv_h
    duy_zf[:, :, :-1] = (uy_int[:, :, 1:] - uy_int[:, :, :-1]) * inv_h
    duy_zf[:, :, -1] = -2.0 * uy_int[:, :, -1] * inv_h
    cy[:, 1:-1, :] += np.where(uz_at_y >= 0.0, uz_at_y * duy_zb, uz_at_y * duy_zf)
    cy = np.where(ay, cy, 0.0)

    # cz at active uz faces (k=1..n-1)
    cz = np.zeros_like(uz)
    uz_int = uz[:, :, 1:-1]
    ux_at_z = 0.25 * (ux[:-1, :, :-1] + ux[1:, :, :-1] + ux[:-1, :, 1:] + ux[1:, :, 1:])
    duz_xb = np.zeros_like(uz_int)
    duz_xf = np.zeros_like(uz_int)
    duz_xb[1:, :, :] = (uz_int[1:, :, :] - uz_int[:-1, :, :]) * inv_h
    duz_xf[:-1, :, :] = (uz_int[1:, :, :] - uz_int[:-1, :, :]) * inv_h
    cz[:, :, 1:-1] += np.where(ux_at_z >= 0.0, ux_at_z * duz_xb, ux_at_z * duz_xf)
    uy_at_z = 0.25 * (uy[:, :-1, :-1] + uy[:, 1:, :-1] + uy[:, :-1, 1:] + uy[:, 1:, 1:])
    duz_yb = np.zeros_like(uz_int)
    duz_yf = np.zeros_like(uz_int)
    duz_yb[:, 1:, :] = (uz_int[:, 1:, :] - uz_int[:, :-1, :]) * inv_h
    duz_yb[:, 0, :] = 2.0 * uz_int[:, 0, :] * inv_h
    duz_yf[:, :-1, :] = (uz_int[:, 1:, :] - uz_int[:, :-1, :]) * inv_h
    duz_yf[:, -1, :] = -2.0 * uz_int[:, -1, :] * inv_h
    cz[:, :, 1:-1] += np.where(uy_at_z >= 0.0, uy_at_z * duz_yb, uy_at_z * duz_yf)
    duz_zb = (uz[:, :, 1:-1] - uz[:, :, :-2]) * inv_h
    duz_zf = (uz[:, :, 2:] - uz[:, :, 1:-1]) * inv_h
    cz[:, :, 1:-1] += np.where(uz_int >= 0.0, uz_int * duz_zb, uz_int * duz_zf)
    cz = np.where(az, cz, 0.0)

    return cx, cy, cz


def solve_navier_stokes_mac_np(
    mask: np.ndarray,
    re_target: float,
    d_char_norm: float,
    picard_iters: int = 24,
    relax: float = 0.5,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict[str, Any]]:
    """Solve steady incompressible Navier-Stokes (-Lap u + Re_eff (u.grad) u + grad p = 0, div u = 0)
    by Picard fixed-point iteration initialized from the exact Stokes solution.
    Re_target = u_mean_inlet * d_char_norm / nu_eff.
    """
    t0 = time.time()
    n = mask.shape[0]
    h = 2.0 / n
    ux_s, uy_s, uz_s, p_s, stokes_info = solve_stokes_mac_np(mask, dp=1.0, mu=1.0, tol=1e-7, max_outer=80)
    # Scale Stokes velocity so mean inlet speed u_mean = 1.0
    u_mean_in = float(ux_s[0][mask[0]].mean()) if mask[0].any() else 1.0
    scale = 1.0 / max(u_mean_in, 1e-30)
    ux, uy, uz, p = ux_s * scale, uy_s * scale, uz_s * scale, p_s * scale
    dp_scaled = scale

    # Effective kinematic viscosity nu_eff = u_mean * d_char_norm / Re_target = d_char_norm / Re_target
    nu_eff = d_char_norm / max(re_target, 1e-12)
    # Multiply momentum by 1/nu_eff -> -Lap u + (1/nu_eff) (u.grad) u + grad (p/nu_eff) = 0
    inv_nu = 1.0 / nu_eff
    ax, ay, az = _mac_active_masks(mask)
    dx = _viscous_diag(ax, h, True)
    dy = _viscous_diag(ay, h, False)
    dz = _viscous_diag(az, h, False)
    def apply_ax(v): return _apply_viscous_comp(v, ax, h, True)
    def apply_ay(v): return _apply_viscous_comp(v, ay, h, False)
    def apply_az(v): return _apply_viscous_comp(v, az, h, False)

    rhs_x_dp = np.zeros_like(dx)
    rhs_x_dp[0] = np.where(ax[0], dp_scaled / h, 0.0)

    max_delta = 1.0
    for it in range(1, picard_iters + 1):
        cx, cy, cz = _mac_convective_term(ux, uy, uz, ax, ay, az, h)
        ux_n, uy_n, uz_n, p_n, _ = solve_stokes_mac_np(
            mask,
            dp=dp_scaled,
            mu=1.0,
            tol=1e-5,
            max_outer=40,
            extra_rhs=(-inv_nu * cx, -inv_nu * cy, -inv_nu * cz),
            p_init=p,
        )
        delta = float(max(np.abs(ux_n - ux).max(), np.abs(uy_n - uy).max(), np.abs(uz_n - uz).max()))
        max_delta = delta / max(float(np.abs(ux_n).max()), 1e-12)
        ux = (1.0 - relax) * ux + relax * ux_n
        uy = (1.0 - relax) * uy + relax * uy_n
        uz = (1.0 - relax) * uz + relax * uz_n
        p = (1.0 - relax) * p + relax * p_n
        if max_delta < 2e-4:
            break

    if (not math.isfinite(max_delta)) or max_delta >= 2e-4:
        raise RuntimeError(
            f"Navier-Stokes Picard did not converge: final relative delta={max_delta:.3e} >= 2e-4 after {picard_iters} iterations"
        )

    # Compare normalized velocity profiles (rescaled to same inlet volumetric flow)
    q_s = float(ux_s[0].sum()) * (h * h)
    q_ns = float(ux[0].sum()) * (h * h)
    ux_s_norm = ux_s / max(q_s, 1e-30)
    uy_s_norm = uy_s / max(q_s, 1e-30)
    uz_s_norm = uz_s / max(q_s, 1e-30)
    ux_ns_norm = ux / max(q_ns, 1e-30)
    uy_ns_norm = uy / max(q_ns, 1e-30)
    uz_ns_norm = uz / max(q_ns, 1e-30)
    vel_diff_l2 = math.sqrt(
        float(np.sum((ux_ns_norm - ux_s_norm) ** 2) + np.sum((uy_ns_norm - uy_s_norm) ** 2) + np.sum((uz_ns_norm - uz_s_norm) ** 2))
        / max(float(np.sum(ux_s_norm ** 2) + np.sum(uy_s_norm ** 2) + np.sum(uz_s_norm ** 2)), 1e-30)
    )
    return ux, uy, uz, {
        "reTarget": re_target,
        "picardFinalRelDelta": round(max_delta, 6),
        "velocityL2DiffVsStokes": round(vel_diff_l2, 5),
        "pressureDropRatioNsOverStokes": round(q_s * scale / max(q_ns, 1e-30), 5),
        "solveSec": round(time.time() - t0, 3),
    }


def _van_leer_phi(r: np.ndarray) -> np.ndarray:
    """Van Leer TVD flux limiter: phi(r) = (r + |r|) / (1 + |r|) in [0, 2]."""
    ar = np.abs(r)
    return (r + ar) / (1.0 + ar)


def _tvd_upwind_thetas(
    c: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    uz: np.ndarray,
    inlet_c: float = 1.0,
    mask: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Compute smooth Van Albada TVD upstream-slope weights theta in [0, 0.5] for every face!
    For u >= 0 on interior face i+1/2 (1..n-1):
        c_{i+1/2} = c_i + theta * (c_i - c_{i-1})  = (1 + theta) c_i - theta c_{i-1}
    For u < 0 on interior face i+1/2 (1..n-1):
        c_{i+1/2} = c_{i+1} + theta * (c_{i+1} - c_{i+2}) = (1 + theta) c_{i+1} - theta c_{i+2}
    With theta = max(0, a*b) / (a^2 + b^2 + eps2):
      - Smooth linear region (a = b): theta = 0.5 -> EXACT 2nd-order Upwind (SOU, O(h^2))!
      - Strictly TVD everywhere (|theta * a| < |b| -> zero overshoots/undershoots)!
      - Purely upstream stencil (ZERO downstream odd-even decoupling at ANY Peclet number)!
      - Smooth C^1 near flat gradients (eps2 = 1e-8 -> zero chatter near c = 1 or c = 0)!
    """
    eps2 = 1e-5

    def axis_theta(c_arr: np.ndarray, u_arr: np.ndarray, axis: int) -> np.ndarray:
        ca = np.moveaxis(c_arr, axis, 0)  # (n, ...)
        ua = np.moveaxis(u_arr, axis, 0)  # (n+1, ...)
        u_int = ua[1:-1]                  # (n-1, ...)
        c_L = ca[:-1]
        c_R = ca[1:]
        c_LL = np.empty_like(c_L)
        c_LL[0] = inlet_c
        c_LL[1:] = ca[:-2]
        c_RR = np.empty_like(c_R)
        c_RR[:-1] = ca[2:]
        c_RR[-1] = ca[-1]

        # For u >= 0: a = c_L - c_LL (upstream diff), b = c_R - c_L (downstream diff)
        a_pos = c_L - c_LL
        a_pos[0] = 2.0 * (ca[0] - inlet_c)  # half-cell to inlet Dirichlet boundary
        b_pos = c_R - c_L
        th_pos = np.maximum(0.0, a_pos * b_pos) / (a_pos * a_pos + b_pos * b_pos + eps2)

        # For u < 0: upstream is R -> RR, downstream is R -> L
        a_neg = c_R - c_RR
        b_neg = c_L - c_R
        th_neg = np.maximum(0.0, a_neg * b_neg) / (a_neg * a_neg + b_neg * b_neg + eps2)

        if mask is not None:
            ma = np.moveaxis(mask, axis, 0)
            ok_pos = np.zeros_like(ma[:-1])
            ok_pos[0] = ma[0] & ma[1] & (ua[0] > 1e-12)
            ok_pos[1:] = ma[:-2] & ma[1:-1] & ma[2:]
            ok_neg = np.zeros_like(ma[:-1])
            ok_neg[:-1] = ma[:-2] & ma[1:-1] & ma[2:]
            ok_neg[-1] = ma[-2] & ma[-1] & (ua[-1] < -1e-12)
            th_pos = np.where(ok_pos, th_pos, 0.0)
            th_neg = np.where(ok_neg, th_neg, 0.0)

        theta = np.where(u_int >= 0.0, th_pos, th_neg)
        return np.moveaxis(theta, 0, axis)

    return axis_theta(c, ux, 0), axis_theta(c, uy, 1), axis_theta(c, uz, 2)


def _tvd_advection_divergence(
    c: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    uz: np.ndarray,
    h: float,
    inlet_c: float = 1.0,
    thetas: tuple[np.ndarray, np.ndarray, np.ndarray] | None = None,
) -> tuple[np.ndarray, dict[str, float]]:
    """Compute conservative 2nd-order Van Albada TVD-Upwind advective divergence div(u c)
    AND independent boundary advective fluxes (inflow and outflow summed separately!)."""
    n = c.shape[0]
    inv_h = 1.0 / h
    if thetas is None:
        thetas = _tvd_upwind_thetas(c, ux, uy, uz, inlet_c=inlet_c)

    def axis_flux(c_arr, u_arr, th_arr, axis: int):
        ca = np.moveaxis(c_arr, axis, 0)
        ua = np.moveaxis(u_arr, axis, 0)
        ta = np.moveaxis(th_arr, axis, 0)
        flux = np.zeros_like(ua)

        # Boundary face 0: inflow u>=0 brings inlet_c; outflow u<0 carries extrapolated c_0
        flux[0] = np.where(ua[0] >= 0.0, ua[0] * inlet_c, ua[0] * ca[0])
        # Boundary face n: outflow u>=0 carries c[-1] (pure convective outflow); inflow u<0 brings inlet_c
        flux[n] = np.where(ua[n] >= 0.0, ua[n] * ca[-1], ua[n] * inlet_c)

        u_int = ua[1:n]
        c_L = ca[:-1]
        c_R = ca[1:]
        c_LL = np.empty_like(c_L)
        c_LL[0] = inlet_c
        c_LL[1:] = ca[:-2]
        c_RR = np.empty_like(c_R)
        c_RR[:-1] = ca[2:]
        c_RR[-1] = ca[-1]

        d_up_pos = c_L - c_LL
        d_up_pos[0] = 2.0 * (ca[0] - inlet_c)
        c_face_pos = c_L + ta * d_up_pos
        c_face_neg = c_R + ta * (c_R - c_RR)
        flux[1:n] = np.where(u_int >= 0.0, u_int * c_face_pos, u_int * c_face_neg)

        div_a = (flux[1:] - flux[:-1]) * inv_h
        h2 = h * h
        in_lo = float(np.sum(np.clip(ua[0], 0.0, None) * inlet_c)) * h2
        out_lo = float(np.sum(np.clip(-ua[0], 0.0, None) * ca[0])) * h2
        out_hi = float(np.sum(np.clip(ua[n], 0.0, None) * ca[-1])) * h2
        in_hi = float(np.sum(np.clip(-ua[n], 0.0, None) * inlet_c)) * h2
        return np.moveaxis(div_a, 0, axis), in_lo + in_hi, out_lo + out_hi

    dx, in_x, out_x = axis_flux(c, ux, thetas[0], 0)
    dy, in_y, out_y = axis_flux(c, uy, thetas[1], 1)
    dz, in_z, out_z = axis_flux(c, uz, thetas[2], 2)
    return dx + dy + dz, {"advIn": in_x + in_y + in_z, "advOut": out_x + out_y + out_z}


def solve_advection_mm_np(
    mask: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    uz: np.ndarray,
    da: float,
    km: float,
    outer_bc: str = "bathed",
    scheme: str = "tvd2",
    always_full_lumen: bool = False,
    y_inlet_at_zero: bool = False,
    tol: float = 1e-8,
    max_newton: int = 100,
) -> dict[str, Any]:
    """Solve 3D steady advection-diffusion-Michaelis-Menten O2 transport WITHOUT lumen_pin
    (unless always_full_lumen=True explicitly requested as the infinite-flow reference curve).
    outer_bc: 'bathed' (c=1 on outer gel faces) or 'sealed' (zero-flux on outer gel faces).
    Inlet channel faces (u_in > 0) have Dirichlet c=1 (advective + diffusive);
    outlet channel faces (u_out > 0) have convective outflow (dc/dn = 0).
    The requested residual tolerance `tol` is constrained to
    min(1e-3, max(tol, 1e-9 * res_scale)) so float64 residual round-off cannot
    make an otherwise converged discrete system unsatisfiable; the final gate
    still fails closed against that effective tolerance.
    """
    t0 = time.time()
    n = mask.shape[0]
    h = 2.0 / n
    inv_h2 = 1.0 / (h * h)
    inv_h = 1.0 / h
    tissue = (~mask).astype(np.float64)
    pos = lambda a: np.clip(a, 0.0, None)

    # Identify outer boundary Dirichlet faces (c = 1):
    # - In 'bathed' mode: all outer gel faces (~mask) have c = 1
    # - Channel inlet faces (mask with positive inward velocity, or at Q=0 open channel x=0 face): c = 1
    # - Channel outlet faces (mask with positive outward velocity): dc/dn = 0 (convective outflow!)
    dir_x0 = np.zeros((n, n), dtype=bool)
    dir_x1 = np.zeros((n, n), dtype=bool)
    dir_y0 = np.zeros((n, n), dtype=bool)
    dir_y1 = np.zeros((n, n), dtype=bool)
    dir_z0 = np.zeros((n, n), dtype=bool)
    dir_z1 = np.zeros((n, n), dtype=bool)

    if outer_bc == "bathed":
        # All 6 outer faces bathed at c=1 EXCEPT active convective outflow ports
        dir_x0 = ~(ux[0] < -1e-12)
        dir_x1 = ~(ux[-1] > 1e-12)
        dir_y0 = ~(uy[:, 0, :] < -1e-12)
        dir_y1 = ~(uy[:, -1, :] > 1e-12)
        dir_z0 = ~(uz[:, :, 0] < -1e-12)
        dir_z1 = ~(uz[:, :, -1] > 1e-12)
    else:
        # Sealed outer mold: zero flux everywhere EXCEPT active convective inflow ports (or x=0 port at Q=0)
        if mask.any():
            max_u_all = max(float(np.abs(ux).max()), float(np.abs(uy).max()), float(np.abs(uz).max()))
            dir_x0 = mask[0] & ((ux[0] > 1e-12) | (max_u_all <= 1e-12))
            dir_x1 = mask[-1] & (ux[-1] < -1e-12)
            dir_y0 = mask[:, 0, :] & ((uy[:, 0, :] > 1e-12) | (y_inlet_at_zero and (max_u_all <= 1e-12)))
            dir_y1 = mask[:, -1, :] & (uy[:, -1, :] < -1e-12)
            dir_z0 = mask[:, :, 0] & (uz[:, :, 0] > 1e-12)
            dir_z1 = mask[:, :, -1] & (uz[:, :, -1] < -1e-12)

    bc_diag = np.zeros((n, n, n), dtype=np.float64)
    bc_diag[0] += np.where(dir_x0, 2.0 * inv_h2, 0.0)
    bc_diag[-1] += np.where(dir_x1, 2.0 * inv_h2, 0.0)
    bc_diag[:, 0, :] += np.where(dir_y0, 2.0 * inv_h2, 0.0)
    bc_diag[:, -1, :] += np.where(dir_y1, 2.0 * inv_h2, 0.0)
    bc_diag[:, :, 0] += np.where(dir_z0, 2.0 * inv_h2, 0.0)
    bc_diag[:, :, -1] += np.where(dir_z1, 2.0 * inv_h2, 0.0)

    # Pure diffusion + boundary diagonal (constant across iterations)
    diag_diff = np.zeros((n, n, n), dtype=np.float64)
    diag_diff[:-1] += inv_h2
    diag_diff[1:] += inv_h2
    diag_diff[:, :-1, :] += inv_h2
    diag_diff[:, 1:, :] += inv_h2
    diag_diff[:, :, :-1] += inv_h2
    diag_diff[:, :, 1:] += inv_h2
    diag_diff += bc_diag

    # Boundary advective outflow diagonals (fixed)
    diag_b_adv = np.zeros((n, n, n), dtype=np.float64)
    diag_b_adv[-1] += pos(ux[-1]) * inv_h
    diag_b_adv[0] += pos(-ux[0]) * inv_h
    diag_b_adv[:, -1, :] += pos(uy[:, -1, :]) * inv_h
    diag_b_adv[:, 0, :] += pos(-uy[:, 0, :]) * inv_h
    diag_b_adv[:, :, -1] += pos(uz[:, :, -1]) * inv_h
    diag_b_adv[:, :, 0] += pos(-uz[:, :, 0]) * inv_h

    # If always_full_lumen=True, enforce exact Dirichlet c=1 on mask voxels (no flow advection needed)
    active_c = (~mask) if always_full_lumen else np.ones((n, n, n), dtype=bool)
    has_y_flow = (not always_full_lumen) and float(np.abs(uy).max()) > 1e-10

    # Strictly diagonally dominant 1st-order upwind operator for the X/Y-line Thomas preconditioner!
    has_x_flow = (not always_full_lumen) and float(np.abs(ux).max()) > 1e-12
    has_y_flow = (not always_full_lumen) and float(np.abs(uy).max()) > 1e-12
    has_z_flow = (not always_full_lumen) and float(np.abs(uz).max()) > 1e-12

    xp_up = pos(ux[1:-1]) * inv_h if has_x_flow else np.zeros((n - 1, n, n), dtype=np.float64)
    xn_up = pos(-ux[1:-1]) * inv_h if has_x_flow else np.zeros((n - 1, n, n), dtype=np.float64)
    yp_up = pos(uy[:, 1:-1, :]) * inv_h if has_y_flow else np.zeros((n, n - 1, n), dtype=np.float64)
    yn_up = pos(-uy[:, 1:-1, :]) * inv_h if has_y_flow else np.zeros((n, n - 1, n), dtype=np.float64)
    zp_up = pos(uz[:, :, 1:-1]) * inv_h if has_z_flow else np.zeros((n, n, n - 1), dtype=np.float64)
    zn_up = pos(-uz[:, :, 1:-1]) * inv_h if has_z_flow else np.zeros((n, n, n - 1), dtype=np.float64)

    diag_up = diag_diff + diag_b_adv
    if has_x_flow:
        diag_up[:-1] += xp_up
        diag_up[1:] += xn_up
    if has_y_flow:
        diag_up[:, :-1, :] += yp_up
        diag_up[:, 1:, :] += yn_up
    if has_z_flow:
        diag_up[:, :, :-1] += zp_up
        diag_up[:, :, 1:] += zn_up

    lx_up = -(inv_h2 + xp_up)
    ux_up = -(inv_h2 + xn_up)
    ly_up = -(inv_h2 + yp_up)
    uy_up = -(inv_h2 + yn_up)
    lz_up = -(inv_h2 + zp_up)
    uz_up = -(inv_h2 + zn_up)
    if always_full_lumen:
        lx_up = np.where(active_c[1:], lx_up, 0.0)
        ux_up = np.where(active_c[:-1], ux_up, 0.0)
        ly_up = np.where(active_c[:, 1:, :], ly_up, 0.0)
        uy_up = np.where(active_c[:, :-1, :], uy_up, 0.0)
        lz_up = np.where(active_c[:, :, 1:], lz_up, 0.0)
        uz_up = np.where(active_c[:, :, :-1], uz_up, 0.0)

    ux_int_pos = (ux[1:-1] >= 0.0)
    uy_int_pos = (uy[:, 1:-1, :] >= 0.0)
    uz_int_pos = (uz[:, :, 1:-1] >= 0.0)
    ux_int_p = np.where(ux_int_pos, ux[1:-1], 0.0) * inv_h
    ux_int_n = np.where(ux_int_pos, 0.0, ux[1:-1]) * inv_h  # <= 0
    uy_int_p = np.where(uy_int_pos, uy[:, 1:-1, :], 0.0) * inv_h
    uy_int_n = np.where(uy_int_pos, 0.0, uy[:, 1:-1, :]) * inv_h
    uz_int_p = np.where(uz_int_pos, uz[:, :, 1:-1], 0.0) * inv_h
    uz_int_n = np.where(uz_int_pos, 0.0, uz[:, :, 1:-1]) * inv_h

    def _apply_tvd_linear(v: np.ndarray, extra_diag: np.ndarray, thetas: tuple[np.ndarray, np.ndarray, np.ndarray] | None) -> np.ndarray:
        """Fast allocation-light linear operator (-Lap + div_TVD(frozen theta) + extra_diag) applied to v."""
        v_eff = np.where(active_c, v, 0.0) if always_full_lumen else v
        out = (diag_diff + diag_b_adv + extra_diag) * v_eff
        out[1:] -= inv_h2 * v_eff[:-1]
        out[:-1] -= inv_h2 * v_eff[1:]
        out[:, 1:, :] -= inv_h2 * v_eff[:, :-1, :]
        out[:, :-1, :] -= inv_h2 * v_eff[:, 1:, :]
        out[:, :, 1:] -= inv_h2 * v_eff[:, :, :-1]
        out[:, :, :-1] -= inv_h2 * v_eff[:, :, 1:]
        if not always_full_lumen:
            if thetas is None:
                if has_x_flow:
                    out[:-1] += xp_up * v_eff[:-1] - xn_up * v_eff[1:]
                    out[1:] -= xp_up * v_eff[:-1] - xn_up * v_eff[1:]
                if has_y_flow:
                    out[:, :-1, :] += yp_up * v_eff[:, :-1, :] - yn_up * v_eff[:, 1:, :]
                    out[:, 1:, :] -= yp_up * v_eff[:, :-1, :] - yn_up * v_eff[:, 1:, :]
                if has_z_flow:
                    out[:, :, :-1] += zp_up * v_eff[:, :, :-1] - zn_up * v_eff[:, :, 1:]
                    out[:, :, 1:] -= zp_up * v_eff[:, :, :-1] - zn_up * v_eff[:, :, 1:]
            else:
                thx, thy, thz = thetas
                if has_x_flow:
                    # F_p / h = ux_int_p * (v_L + thx * d_up_pos) where d_up_pos[0] = 2*v[0]
                    fp = ux_int_p * v_eff[:-1]
                    fp[0] += ux_int_p[0] * thx[0] * (2.0 * v_eff[0])
                    fp[1:] += ux_int_p[1:] * thx[1:] * (v_eff[1:-1] - v_eff[:-2])
                    fn = ux_int_n * v_eff[1:]
                    fn[:-1] += ux_int_n[:-1] * thx[:-1] * (v_eff[1:-1] - v_eff[2:])
                    fx = fp + fn
                    out[:-1] += fx
                    out[1:] -= fx
                if has_y_flow:
                    fp = uy_int_p * v_eff[:, :-1, :]
                    fp[:, 0, :] += uy_int_p[:, 0, :] * thy[:, 0, :] * (2.0 * v_eff[:, 0, :])
                    fp[:, 1:, :] += uy_int_p[:, 1:, :] * thy[:, 1:, :] * (v_eff[:, 1:-1, :] - v_eff[:, :-2, :])
                    fn = uy_int_n * v_eff[:, 1:, :]
                    fn[:, :-1, :] += uy_int_n[:, :-1, :] * thy[:, :-1, :] * (v_eff[:, 1:-1, :] - v_eff[:, 2:, :])
                    fy = fp + fn
                    out[:, :-1, :] += fy
                    out[:, 1:, :] -= fy
                if has_z_flow:
                    fp = uz_int_p * v_eff[:, :, :-1]
                    fp[:, :, 0] += uz_int_p[:, :, 0] * thz[:, :, 0] * (2.0 * v_eff[:, :, 0])
                    fp[:, :, 1:] += uz_int_p[:, :, 1:] * thz[:, :, 1:] * (v_eff[:, :, 1:-1] - v_eff[:, :, :-2])
                    fn = uz_int_n * v_eff[:, :, 1:]
                    fn[:, :, :-1] += uz_int_n[:, :, :-1] * thz[:, :, :-1] * (v_eff[:, :, 1:-1] - v_eff[:, :, 2:])
                    fz = fp + fn
                    out[:, :, :-1] += fz
                    out[:, :, 1:] -= fz
        return np.where(active_c, out, v) if always_full_lumen else out

    def _build_line_thomas_x(d_tot: np.ndarray, lx: np.ndarray, ux_c: np.ndarray):
        b_arr = np.where(active_c, d_tot, 1.0) if always_full_lumen else d_tot
        inv_b = np.empty_like(b_arr)
        c_prime = np.empty((n - 1, n, n), dtype=np.float64)
        inv_b[0] = 1.0 / b_arr[0]
        c_prime[0] = ux_c[0] * inv_b[0]
        for i in range(1, n - 1):
            inv_b[i] = 1.0 / (b_arr[i] - lx[i - 1] * c_prime[i - 1])
            c_prime[i] = ux_c[i] * inv_b[i]
        inv_b[-1] = 1.0 / (b_arr[-1] - lx[-1] * c_prime[-1])
        return lx, inv_b, c_prime

    def _apply_line_thomas_x(rhs_v: np.ndarray, lx: np.ndarray, inv_b: np.ndarray, c_prime: np.ndarray) -> np.ndarray:
        out = np.empty_like(rhs_v)
        out[0] = rhs_v[0] * inv_b[0]
        for i in range(1, n):
            out[i] = (rhs_v[i] - lx[i - 1] * out[i - 1]) * inv_b[i]
        for i in range(n - 2, -1, -1):
            out[i] -= c_prime[i] * out[i + 1]
        return np.where(active_c, out, rhs_v) if always_full_lumen else out

    def _build_line_thomas_y(d_tot: np.ndarray, ly: np.ndarray, uy_c: np.ndarray):
        b_arr = np.where(active_c, d_tot, 1.0) if always_full_lumen else d_tot
        inv_b = np.empty_like(b_arr)
        c_prime = np.empty((n, n - 1, n), dtype=np.float64)
        inv_b[:, 0, :] = 1.0 / b_arr[:, 0, :]
        c_prime[:, 0, :] = uy_c[:, 0, :] * inv_b[:, 0, :]
        for j in range(1, n - 1):
            inv_b[:, j, :] = 1.0 / (b_arr[:, j, :] - ly[:, j - 1, :] * c_prime[:, j - 1, :])
            c_prime[:, j, :] = uy_c[:, j, :] * inv_b[:, j, :]
        inv_b[:, -1, :] = 1.0 / (b_arr[:, -1, :] - ly[:, -1, :] * c_prime[:, -1, :])
        return ly, inv_b, c_prime

    def _apply_line_thomas_y(rhs_v: np.ndarray, ly: np.ndarray, inv_b: np.ndarray, c_prime: np.ndarray) -> np.ndarray:
        out = np.empty_like(rhs_v)
        out[:, 0, :] = rhs_v[:, 0, :] * inv_b[:, 0, :]
        for j in range(1, n):
            out[:, j, :] = (rhs_v[:, j, :] - ly[:, j - 1, :] * out[:, j - 1, :]) * inv_b[:, j, :]
        for j in range(n - 2, -1, -1):
            out[:, j, :] -= c_prime[:, j, :] * out[:, j + 1, :]
        return np.where(active_c, out, rhs_v) if always_full_lumen else out

    def _build_line_thomas_z(d_tot: np.ndarray, lz: np.ndarray, uz_c: np.ndarray):
        b_arr = np.where(active_c, d_tot, 1.0) if always_full_lumen else d_tot
        inv_b = np.empty_like(b_arr)
        c_prime = np.empty((n, n, n - 1), dtype=np.float64)
        inv_b[:, :, 0] = 1.0 / b_arr[:, :, 0]
        c_prime[:, :, 0] = uz_c[:, :, 0] * inv_b[:, :, 0]
        for k in range(1, n - 1):
            inv_b[:, :, k] = 1.0 / (b_arr[:, :, k] - lz[:, :, k - 1] * c_prime[:, :, k - 1])
            c_prime[:, :, k] = uz_c[:, :, k] * inv_b[:, :, k]
        inv_b[:, :, -1] = 1.0 / (b_arr[:, :, -1] - lz[:, :, -1] * c_prime[:, :, -1])
        return lz, inv_b, c_prime

    def _apply_line_thomas_z(rhs_v: np.ndarray, lz: np.ndarray, inv_b: np.ndarray, c_prime: np.ndarray) -> np.ndarray:
        out = np.empty_like(rhs_v)
        out[:, :, 0] = rhs_v[:, :, 0] * inv_b[:, :, 0]
        for k in range(1, n):
            out[:, :, k] = (rhs_v[:, :, k] - lz[:, :, k - 1] * out[:, :, k - 1]) * inv_b[:, :, k]
        for k in range(n - 2, -1, -1):
            out[:, :, k] -= c_prime[:, :, k] * out[:, :, k + 1]
        return np.where(active_c, out, rhs_v) if always_full_lumen else out

    def eval_residual(c_field: np.ndarray, cur_scheme: str) -> tuple[np.ndarray, dict[str, float], tuple[np.ndarray, np.ndarray, np.ndarray] | None]:
        diff = np.zeros_like(c_field)
        dx_f = (c_field[1:] - c_field[:-1]) * inv_h2
        diff[:-1] -= dx_f
        diff[1:] += dx_f
        dy_f = (c_field[:, 1:, :] - c_field[:, :-1, :]) * inv_h2
        diff[:, :-1, :] -= dy_f
        diff[:, 1:, :] += dy_f
        dz_f = (c_field[:, :, 1:] - c_field[:, :, :-1]) * inv_h2
        diff[:, :, :-1] -= dz_f
        diff[:, :, 1:] += dz_f
        diff += bc_diag * (c_field - 1.0)

        thetas = None
        if always_full_lumen:
            adv = np.zeros_like(c_field)
            adv_fluxes = {"advIn": 0.0, "advOut": 0.0}
        elif cur_scheme == "tvd2":
            thetas = _tvd_upwind_thetas(c_field, ux, uy, uz, inlet_c=1.0, mask=mask)
            adv, adv_fluxes = _tvd_advection_divergence(c_field, ux, uy, uz, h, inlet_c=1.0, thetas=thetas)
        else:
            z_t = (
                np.zeros((n - 1, n, n), dtype=np.float64),
                np.zeros((n, n - 1, n), dtype=np.float64),
                np.zeros((n, n, n - 1), dtype=np.float64),
            )
            adv, adv_fluxes = _tvd_advection_divergence(c_field, ux, uy, uz, h, inlet_c=1.0, thetas=z_t)

        c_pos = pos(c_field)
        mm = tissue * da * (c_pos / (km + c_pos))
        res = diff + adv + mm
        if always_full_lumen:
            res = np.where(active_c, res, c_field - 1.0)
        return res, adv_fluxes, thetas

    def solve_bicg(extra_diag: np.ndarray, b: np.ndarray, thetas, b_tol: float = 1e-9, max_it: int = 250) -> np.ndarray:
        x = np.zeros_like(b)
        r = b.copy()
        r_hat = r.copy()
        bn = float(np.linalg.norm(b))
        if bn < 1e-30:
            return x
        d_tot = diag_up + extra_diag
        fx = _build_line_thomas_x(d_tot, lx_up, ux_up)
        fy = _build_line_thomas_y(d_tot, ly_up, uy_up) if has_y_flow else None
        fz = _build_line_thomas_z(d_tot, lz_up, uz_up) if has_z_flow else None

        def precond(vec: np.ndarray) -> np.ndarray:
            y_v = _apply_line_thomas_x(vec, *fx)
            if fy is not None:
                rem = vec - _apply_tvd_linear(y_v, extra_diag, None)
                y_v = y_v + _apply_line_thomas_y(rem, *fy)
            if fz is not None:
                rem = vec - _apply_tvd_linear(y_v, extra_diag, None)
                y_v = y_v + _apply_line_thomas_z(rem, *fz)
            return y_v

        rho = alpha = omega = 1.0
        v = np.zeros_like(b)
        p = np.zeros_like(b)
        for it in range(1, max_it + 1):
            rho_new = float(np.sum(r_hat * r))
            if abs(rho_new) < 1e-30:
                break
            beta = (rho_new / rho) * (alpha / omega)
            p = r + beta * (p - omega * v)
            y = precond(p)
            v = _apply_tvd_linear(y, extra_diag, thetas)
            denom = float(np.sum(r_hat * v))
            if abs(denom) < 1e-30:
                break
            alpha = rho_new / denom
            s = r - alpha * v
            if (it % 5 == 0 or it <= 4) and float(np.linalg.norm(s)) <= b_tol * bn:
                x += alpha * y
                break
            z = precond(s)
            t = _apply_tvd_linear(z, extra_diag, thetas)
            tt = float(np.sum(t * t))
            if tt < 1e-30:
                x += alpha * y
                break
            omega = float(np.sum(t * s)) / tt
            x += alpha * y + omega * z
            r = s - omega * t
            rho = rho_new
            if (it % 5 == 0 or it <= 4) and float(np.linalg.norm(r)) <= b_tol * bn:
                break
        return x

    c = np.ones((n, n, n), dtype=np.float64)
    res_inf = 1.0
    newton_iters = 0
    adv_fluxes = {"advIn": 0.0, "advOut": 0.0}

    # Stage 1: Fast upwind warm-start when running TVD2 (prevents limiter oscillations from flat c=1 start!)
    res_scale = max(1.0, inv_h2, float(np.abs(ux).max()) * inv_h, float(np.abs(uy).max()) * inv_h, float(np.abs(uz).max()) * inv_h)
    effective_tol = min(1e-3, max(tol, 1e-9 * res_scale))
    up_tol = min(1e-2, max(1e-5, 1e-6 * res_scale))
    stages = [("upwind", 12, up_tol), ("tvd2", max_newton, effective_tol)] if (scheme == "tvd2" and not always_full_lumen) else [(scheme, max_newton, effective_tol)]
    for stage_scheme, stage_max_it, stage_tol in stages:
        res_stage_init = None
        for _ in range(1, stage_max_it + 1):
            newton_iters += 1
            f_val, adv_fluxes, thetas = eval_residual(c, stage_scheme)
            res_inf = float(np.abs(f_val).max())
            if res_stage_init is None:
                res_stage_init = max(res_inf, 1e-12)
            if res_inf < stage_tol:
                break
            c_pos = pos(c)
            mm_deriv = tissue * da * (km / ((km + c_pos) ** 2))
            # Eisenstat-Walker adaptive inner tolerance: fast coarse steps, exact polish at the end
            ew_tol = min(1e-2, max(1e-8, 0.05 * (res_inf / res_stage_init)))
            if res_inf < 1e-4:
                ew_tol = min(ew_tol, 1e-7)
            delta = solve_bicg(mm_deriv, -f_val, thetas if stage_scheme == "tvd2" else None, b_tol=ew_tol, max_it=350)
            f_l2 = float(np.linalg.norm(f_val))
            step = 1.0
            accepted = False
            for _ in range(8):
                c_try = np.clip(c + step * delta, 0.0, 1.02)
                if always_full_lumen:
                    c_try = np.where(mask, 1.0, c_try)
                f_try, adv_try, _ = eval_residual(c_try, stage_scheme)
                l2_try = float(np.linalg.norm(f_try))
                if l2_try < f_l2:
                    c = c_try
                    res_inf = float(np.abs(f_try).max())
                    adv_fluxes = adv_try
                    accepted = True
                    break
                step *= 0.5
            if not accepted and stage_scheme == "tvd2":
                # Fallback to strictly monotone upwind M-matrix Jacobian (deferred correction)
                delta = solve_bicg(mm_deriv, -f_val, None, b_tol=min(ew_tol, 1e-5), max_it=400)
                step = 1.0
                for _ in range(8):
                    c_try = np.clip(c + step * delta, 0.0, 1.02)
                    if always_full_lumen:
                        c_try = np.where(mask, 1.0, c_try)
                    f_try, adv_try, _ = eval_residual(c_try, stage_scheme)
                    if float(np.linalg.norm(f_try)) < f_l2:
                        c = c_try
                        res_inf = float(np.abs(f_try).max())
                        adv_fluxes = adv_try
                        accepted = True
                        break
                    step *= 0.5
            if not accepted:
                break

    if (not math.isfinite(res_inf)) or res_inf >= effective_tol:
        raise RuntimeError(
            f"Advection Newton did not converge: residualInfinity={res_inf:.3e} >= effectiveTol={effective_tol:.3e} after {newton_iters} iterations"
        )

    # INDEPENDENT boundary-flux conservation audit (each term summed separately from final field c!)
    h2 = h * h
    h3 = h ** 3
    diff_in = float(
        (np.where(dir_x0, 2.0 * (1.0 - c[0]) * inv_h, 0.0)).sum()
        + (np.where(dir_x1, 2.0 * (1.0 - c[-1]) * inv_h, 0.0)).sum()
        + (np.where(dir_y0, 2.0 * (1.0 - c[:, 0, :]) * inv_h, 0.0)).sum()
        + (np.where(dir_y1, 2.0 * (1.0 - c[:, -1, :]) * inv_h, 0.0)).sum()
        + (np.where(dir_z0, 2.0 * (1.0 - c[:, :, 0]) * inv_h, 0.0)).sum()
        + (np.where(dir_z1, 2.0 * (1.0 - c[:, :, -1]) * inv_h, 0.0)).sum()
    ) * h2
    o2_in = adv_fluxes["advIn"] + diff_in
    o2_out = adv_fluxes["advOut"]
    c_pos = pos(c)
    o2_consumed = float((tissue * da * (c_pos / (km + c_pos))).sum()) * h3
    if always_full_lumen:
        # In always_full_lumen reference mode, supply also includes lumen wall flux
        flux_rel_err = 0.0
    else:
        flux_rel_err = abs((o2_in - o2_out) - o2_consumed) / max(abs(o2_consumed), abs(o2_in), 1e-12)

    tv = c[~mask]
    return {
        "c": c,
        "grid": n,
        "da": da,
        "km": km,
        "outerBc": outer_bc,
        "scheme": scheme,
        "alwaysFullLumen": always_full_lumen,
        "lumenVolumeFraction": round(float(mask.mean()), 5),
        "tissueMeanConcentration": round(float(tv.mean()), 5),
        "tissueMinConcentration": round(float(tv.min()), 5),
        "hypoxicFractionBelow010": round(float((tv < 0.10).mean()), 5),
        "hypoxicFractionBelow005": round(float((tv < 0.05).mean()), 5),
        "o2In": round(o2_in, 6),
        "o2Out": round(o2_out, 6),
        "o2Consumed": round(o2_consumed, 6),
        "fluxBalanceRelError": float(f"{flux_rel_err:.3e}"),
        "newtonIterations": newton_iters,
        "residualInfinity": float(f"{res_inf:.3e}"),
        "solveSec": round(time.time() - t0, 3),
    }


def run_verification_checks(n_check: int = 48) -> dict[str, Any]:
    """Run Checks #1, #2, #3, #4, #7 on CPU (Check #5 GPU<->CPU and #6 128^3-256^3 run on Colab)."""
    results: dict[str, Any] = {}

    # Check 1: Straight round channel Stokes flow vs exact Hagen-Poiseuille Q = pi * R^4 * dp / (8 * mu * L_len)
    r_cyl = 0.28  # well-resolved radius (~13 voxels at n=48, ~36 voxels at n=128)
    s = np.linspace(-1.0 + 1.0 / n_check, 1.0 - 1.0 / n_check, n_check, dtype=np.float64)
    _, Y, Z = np.meshgrid(s, s, s, indexing="ij")
    cyl_mask = (Y ** 2 + Z ** 2) <= r_cyl ** 2
    _, _, _, _, st_info = solve_stokes_mac_np(cyl_mask, dp=1.0, mu=1.0, tol=1e-7, max_outer=80)
    q_exact = math.pi * (r_cyl ** 4) * 1.0 / (8.0 * 1.0 * 2.0)  # L_len = 2.0
    q_err = abs(st_info["qIn"] - q_exact) / q_exact
    results["check1_poiseuille_stokes"] = {
        "n": n_check,
        "radiusNorm": r_cyl,
        "qExact": round(q_exact, 7),
        "qStokes": round(st_info["qIn"], 7),
        "relError": round(q_err, 5),
        "maxRelDiv": float(f"{st_info['relDiv']:.3e}"),
        "passed": q_err <= 0.06 if n_check <= 48 else q_err <= 0.03,
    }

    # Check 2: Oxygen drop along a perfused cylinder vs Krogh axial depletion & radial Krogh formula
    # Use sealed single central channel in non-starved zero-order-like regime (small km=0.005, moderate Da=2.5, Q=50 uL/min)
    prof = TISSUE_PROFILES["bmsc-agarose-40m"]
    q_krogh = flow_ul_min_to_dimless_q(100.0, prof["diffusivityM2PerS"], HALF_WIDTH_M)
    mask_k, ux_k, uy_k, uz_k, _ = build_poiseuille_velocity_np(n_check, "single-central-channel", q_krogh)
    sol_k = solve_advection_mm_np(mask_k, ux_k, uy_k, uz_k, da=2.0, km=0.002, outer_bc="sealed", scheme="tvd2")
    c_k = sol_k["c"]
    # Cup-mixing bulk concentration at inlet vs outlet: C_bulk = sum(u * c) / sum(u)
    h = 2.0 / n_check
    q_disc = float(ux_k[0].sum()) * (h * h)
    c_out_bulk = float((ux_k[-1] * c_k[-1]).sum()) * (h * h) / q_disc
    delta_c_num = 1.0 - c_out_bulk
    v_tissue = float((~mask_k).sum()) * (h ** 3)
    delta_c_exact = (2.0 * v_tissue) / q_disc  # exact axial Krogh depletion for zero-order Da=2.0
    krogh_axial_err = abs(delta_c_num - delta_c_exact) / max(delta_c_exact, 1e-12)
    results["check2_krogh_axial_drop"] = {
        "n": n_check,
        "deltaCExact": round(delta_c_exact, 6),
        "deltaCNumerical": round(delta_c_num, 6),
        "relError": round(krogh_axial_err, 5),
        "fluxBalanceRelError": sol_k["fluxBalanceRelError"],
        "passed": krogh_axial_err <= 0.05,
    }

    # Check 3 & 4 & 7: Fast flow approaches "always full" (<=1 pp), independent flux conservation (<=0.1%),
    # and changing flow changes starved share strongly!
    dim = derived_dimensionless(prof)
    da, km = dim["da"], dim["km"]
    q_slow = flow_ul_min_to_dimless_q(2.0, prof["diffusivityM2PerS"], HALF_WIDTH_M)
    q_fast = flow_ul_min_to_dimless_q(5000.0, prof["diffusivityM2PerS"], HALF_WIDTH_M)
    m3, ux_s, uy_s, uz_s, _ = build_poiseuille_velocity_np(n_check, "sacrificial-3x3", q_slow)
    _, ux_f, uy_f, uz_f, _ = build_poiseuille_velocity_np(n_check, "sacrificial-3x3", q_fast)
    sol_slow = solve_advection_mm_np(m3, ux_s, uy_s, uz_s, da=da, km=km, outer_bc="sealed", scheme="tvd2")
    sol_fast = solve_advection_mm_np(m3, ux_f, uy_f, uz_f, da=da, km=km, outer_bc="sealed", scheme="tvd2")
    sol_full = solve_advection_mm_np(m3, ux_s * 0, uy_s * 0, uz_s * 0, da=da, km=km, outer_bc="sealed", scheme="tvd2", always_full_lumen=True)

    fast_vs_full_pp = abs(sol_fast["hypoxicFractionBelow010"] - sol_full["hypoxicFractionBelow010"]) * 100.0
    flow_swing_pp = (sol_slow["hypoxicFractionBelow010"] - sol_fast["hypoxicFractionBelow010"]) * 100.0

    results["check3_fast_flow_approaches_always_full"] = {
        "n": n_check,
        "hypoxicSlow2uLMin": sol_slow["hypoxicFractionBelow010"],
        "hypoxicFast5000uLMin": sol_fast["hypoxicFractionBelow010"],
        "hypoxicAlwaysFull": sol_full["hypoxicFractionBelow010"],
        "diffPercentagePoints": round(fast_vs_full_pp, 3),
        "passed": fast_vs_full_pp <= 1.0,
    }
    results["check4_independent_flux_conservation"] = {
        "slowFluxRelErr": sol_slow["fluxBalanceRelError"],
        "fastFluxRelErr": sol_fast["fluxBalanceRelError"],
        "passed": sol_slow["fluxBalanceRelError"] <= 1e-3 and sol_fast["fluxBalanceRelError"] <= 1e-3,
    }
    results["check7_flow_sensitivity"] = {
        "swingPercentagePoints": round(flow_swing_pp, 3),
        "passed": flow_swing_pp >= 10.0,
    }
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Independent CPU perfusion solver & verification checks")
    parser.add_argument("--verify", action="store_true", help="Run CPU verification battery")
    parser.add_argument("--n", type=int, default=48, help="Grid resolution for CPU verification")
    parser.add_argument("--sweep-preview", action="store_true", help="Preview BMSC 40M/mL flow curve on CPU")
    args = parser.parse_args()

    if args.verify:
        res = run_verification_checks(n_check=args.n)
        print(json.dumps(res, indent=2))
        if not all(v["passed"] for v in res.values()):
            raise SystemExit(1)

    if args.sweep_preview:
        prof = TISSUE_PROFILES["bmsc-agarose-40m"]
        dim = derived_dimensionless(prof)
        for geom in ("sacrificial-3x3", "single-central-channel", "dual-countercurrent-alveolar"):
            for bc in ("bathed", "sealed"):
                row = []
                for q_ul in FLOW_RATES_UL_PER_MIN:
                    q_t = flow_ul_min_to_dimless_q(q_ul, prof["diffusivityM2PerS"], HALF_WIDTH_M)
                    m, ux, uy, uz, _ = build_poiseuille_velocity_np(args.n, geom, q_t)
                    sol = solve_advection_mm_np(m, ux, uy, uz, dim["da"], dim["km"], outer_bc=bc, scheme="tvd2")
                    row.append(f"{q_ul:g}:{sol['hypoxicFractionBelow010']*100:.1f}%")
                print(f"{geom:28s} {bc:6s} -> " + "  ".join(row), flush=True)


if __name__ == "__main__":
    main()
