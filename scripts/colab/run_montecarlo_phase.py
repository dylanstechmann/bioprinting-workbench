#!/usr/bin/env python3
"""Track 3 (3.3): Large-scale GPU stochastic Monte Carlo sweep (126,000 draws)
across nozzle shear, Krogh oxygen supply, and idealized relative doubling arithmetic.

Verifies exact deterministic parity (< 1e-12 relative error) against src/nozzle-shear.js,
src/vascular-supply.js, and src/cell-division.js before computing quantized 3D regime
envelopes and p05/p50/p95 uncertainty quantiles.
Synthetic in-silico study only; not wet-lab printability or viability validation.
"""

from __future__ import annotations

import datetime
import json
import math
import os
import time
from typing import Any

import torch


CELLINK_K = 87.906
CELLINK_N = 0.208
DENSITY_KG_M3 = 1000.0
LOW_BAND_PA = 5000.0
HIGH_BAND_PA = 10000.0
CITED_CFD_MAX_PA = 455.43
KROGH_BAND_MIN_UM = 100.0
KROGH_BAND_MAX_UM = 200.0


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


def eval_nozzle_shear_tensor(
    diameter_um: torch.Tensor,
    flow_mm3_s: torch.Tensor,
    viscosity_mode: str,
    viscosity_pas: torch.Tensor,
    k_val: torch.Tensor | float = CELLINK_K,
    n_val: torch.Tensor | float = CELLINK_N,
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    """Vectorized exact match to src/nozzle-shear.js evaluateNozzleShear."""
    d = diameter_um * 1e-6
    r = d * 0.5
    q = flow_mm3_s * 1e-9
    mean_v = q / (math.pi * r * r)
    newtonian_rate = 4.0 * q / (math.pi * r * r * r)
    if viscosity_mode == "cited-cellink-fit":
        corr = (3.0 * n_val + 1.0) / (4.0 * n_val)
        wall_rate = corr * newtonian_rate
        app_mu = k_val * torch.pow(wall_rate, n_val - 1.0)
    else:
        wall_rate = newtonian_rate
        app_mu = viscosity_pas
    tau_w = app_mu * wall_rate
    re_num = DENSITY_KG_M3 * mean_v * d / app_mu
    return mean_v * 1000.0, wall_rate, app_mu, tau_w, re_num


def eval_krogh_tensor(
    diffusivity: torch.Tensor,
    consumption: torch.Tensor,
    inlet_c0: torch.Tensor,
    channel_radius_um: torch.Tensor,
) -> tuple[torch.Tensor, torch.Tensor]:
    """Vectorized 60-step bisection matching src/vascular-supply.js evaluateVascularSupply."""
    r0 = channel_radius_um * 1e-6
    max_r = torch.full_like(r0, 0.01)
    target = (4.0 * diffusivity * inlet_c0) / consumption

    def g_fn(rr: torch.Tensor) -> torch.Tensor:
        return rr * rr * (2.0 * torch.log(rr / r0) - 1.0) + r0 * r0

    limiting = g_fn(max_r) > target
    lo = r0.clone()
    hi = max_r.clone()
    for _ in range(64):
        mid = 0.5 * (lo + hi)
        less = g_fn(mid) < target
        lo = torch.where(less, mid, lo)
        hi = torch.where(less, hi, mid)
    r_crit_um = torch.where(limiting, hi * 1e6, torch.full_like(hi, float("nan")))
    planar_um = torch.sqrt((2.0 * diffusivity * inlet_c0) / consumption) * 1e6
    return r_crit_um, planar_um


def verify_deterministic_parity(baseline: dict[str, Any], device: torch.device) -> dict[str, Any]:
    max_nozzle_rel = 0.0
    for row in baseline["nozzleShear"]:
        s = row["settings"]
        d = torch.tensor([s["diameterUm"]], dtype=torch.float64, device=device)
        q = torch.tensor([s["flowMm3PerS"]], dtype=torch.float64, device=device)
        mu = torch.tensor([s["viscosityPas"]], dtype=torch.float64, device=device)
        mv, sr, amu, tau, re = eval_nozzle_shear_tensor(d, q, s["viscosityMode"], mu)
        for got, exp in (
            (mv.item(), row["meanVelocityMmPerS"]),
            (sr.item(), row["wallShearRatePerS"]),
            (amu.item(), row["apparentViscosityPas"]),
            (tau.item(), row["wallShearStressPa"]),
            (re.item(), row["reynoldsNumber"]),
        ):
            rel = abs(got - exp) / max(abs(exp), 1e-15)
            max_nozzle_rel = max(max_nozzle_rel, rel)

    max_krogh_rel = 0.0
    for row in baseline["vascularSupply"]:
        s = row["settings"]
        D = torch.tensor([s["diffusivityD_m2PerS"]], dtype=torch.float64, device=device)
        M = torch.tensor([s["consumptionM_molPerM3S"]], dtype=torch.float64, device=device)
        C0 = torch.tensor([s["inletC0_molPerM3"]], dtype=torch.float64, device=device)
        r0 = torch.tensor([s["channelRadiusUm"]], dtype=torch.float64, device=device)
        rc, pl = eval_krogh_tensor(D, M, C0, r0)
        rel_pl = abs(pl.item() - row["planarLimitUm"]) / max(abs(row["planarLimitUm"]), 1e-15)
        max_krogh_rel = max(max_krogh_rel, rel_pl)
        if row["kroghCriticalRadiusUm"] is None:
            assert math.isnan(rc.item()), "Expected non-limiting NaN"
        else:
            rel_rc = abs(rc.item() - row["kroghCriticalRadiusUm"]) / max(abs(row["kroghCriticalRadiusUm"]), 1e-15)
            max_krogh_rel = max(max_krogh_rel, rel_rc)

    max_div_rel = 0.0
    for row in baseline["relativeDivision"]:
        s = row["settings"]
        rel_pop = 2.0 ** s["doublings"]
        max_div_rel = max(max_div_rel, abs(rel_pop - row["relativePopulation"]) / max(abs(row["relativePopulation"]), 1e-15))

    assert max_nozzle_rel < 1e-12, f"Nozzle parity failed: {max_nozzle_rel}"
    assert max_krogh_rel < 1e-12, f"Krogh parity failed: {max_krogh_rel}"
    assert max_div_rel < 1e-12, f"Division parity failed: {max_div_rel}"
    print(
        f"[Track 3] PASS JS parity: nozzle={max_nozzle_rel:.2e}, krogh={max_krogh_rel:.2e}, division={max_div_rel:.2e}",
        flush=True,
    )
    return {
        "nozzleCases": len(baseline["nozzleShear"]),
        "kroghCases": len(baseline["vascularSupply"]),
        "divisionCases": len(baseline["relativeDivision"]),
        "maxNozzleRelDiff": float(f"{max_nozzle_rel:.3e}"),
        "maxKroghRelDiff": float(f"{max_krogh_rel:.3e}"),
        "maxDivisionRelDiff": float(f"{max_div_rel:.3e}"),
        "tolerance": 1e-12,
        "passed": True,
    }


@torch.no_grad()
def main() -> None:
    t0 = time.time()
    torch.manual_seed(20261228)
    baseline_path = os.environ.get("JS_BASELINE_PATH", "/content/js_parity_baseline.json")
    out_path = os.environ.get("MONTECARLO_OUT", "/content/monte-carlo-phase-atlas.json")
    draws_per_cell = int(os.environ.get("MC_DRAWS_PER_CELL", "500"))

    with open(baseline_path, "r", encoding="utf-8") as fh:
        baseline = json.load(fh)

    info = device_info()
    device = torch.device(info["device"])
    print(f"[Track 3] Running stochastic GPU Monte Carlo phase atlas on {info['gpuName']} ({info['device']})", flush=True)

    parity = verify_deterministic_parity(baseline, device)

    diameters_um = [80, 120, 160, 220, 280, 360, 440, 520, 580]
    flows_mm3_s = [0.1, 0.4, 1.5, 5.0, 15.0, 40.0, 90.0]
    demand_slices = [
        {"id": "low-demand", "label": "Low metabolic demand (M=0.004 mol/m³·s)", "consumptionM": 0.004, "diffusivityD": 2.0e-9, "inletC0": 0.13},
        {"id": "baseline-demand", "label": "Reference demand (M=0.010 mol/m³·s)", "consumptionM": 0.010, "diffusivityD": 2.0e-9, "inletC0": 0.13},
        {"id": "dense-demand", "label": "Dense tissue demand (M=0.030 mol/m³·s)", "consumptionM": 0.030, "diffusivityD": 2.0e-9, "inletC0": 0.13},
        {"id": "high-demand", "label": "High metabolic stress (M=0.070 mol/m³·s)", "consumptionM": 0.070, "diffusivityD": 1.6e-9, "inletC0": 0.11},
    ]

    # Uncertainties (log-normal / clipped Gaussian synthetic perturbations)
    n_d = len(diameters_um)
    n_q = len(flows_mm3_s)
    n_s = len(demand_slices)
    total_draws = n_d * n_q * n_s * draws_per_cell

    slices_out = []
    # Also evaluate constant-viscosity (mu=4 Pa*s) shear sensitivity summary alongside Cellink fit
    for sl in demand_slices:
        d_grid = torch.tensor(diameters_um, dtype=torch.float64, device=device)[:, None, None].expand(n_d, n_q, draws_per_cell)
        q_grid = torch.tensor(flows_mm3_s, dtype=torch.float64, device=device)[None, :, None].expand(n_d, n_q, draws_per_cell)

        # Stochastic parameter perturbations
        d_pert = torch.clamp(d_grid * (1.0 + 0.05 * torch.randn_like(d_grid)), 60.0, 600.0)
        q_pert = torch.clamp(q_grid * (1.0 + 0.08 * torch.randn_like(q_grid)), 0.001, 100.0)
        k_pert = torch.clamp(CELLINK_K * (1.0 + 0.12 * torch.randn_like(d_grid)), 20.0, 200.0)
        n_pert = torch.clamp(CELLINK_N + 0.02 * torch.randn_like(d_grid), 0.12, 0.45)

        # Synthetic coupling for illustrative phase overlay: printed channel radius tracks nozzle radius (~0.5*d)
        r0_pert = torch.clamp(0.5 * d_pert * (1.0 + 0.10 * torch.randn_like(d_grid)), 10.0, 500.0)
        D_pert = torch.clamp(sl["diffusivityD"] * (1.0 + 0.15 * torch.randn_like(d_grid)), 1e-10, 1e-8)
        M_pert = torch.clamp(sl["consumptionM"] * (1.0 + 0.20 * torch.randn_like(d_grid)), 1e-6, 1e-1)
        C0_pert = torch.clamp(sl["inletC0"] * (1.0 + 0.10 * torch.randn_like(d_grid)), 0.001, 0.5)

        # Evaluate both Cellink power-law and constant-viscosity (mu=4 Pa*s) regimes
        _, _, _, tau_cellink, re_cellink = eval_nozzle_shear_tensor(
            d_pert, q_pert, "cited-cellink-fit", torch.ones_like(d_pert), k_pert, n_pert
        )
        # Constant-viscosity (mu=4 Pa*s +/- 20%) provides a stiffer hydrogel stress envelope where >5 kPa regimes occur
        mu_stiff = torch.clamp(4.0 * (1.0 + 0.20 * torch.randn_like(d_grid)), 0.05, 200.0)
        _, _, _, tau_stiff, re_stiff = eval_nozzle_shear_tensor(
            d_pert, q_pert, "hypothetical-constant", mu_stiff
        )
        r_crit_um, _ = eval_krogh_tensor(D_pert, M_pert, C0_pert, r0_pert)
        # Radial tissue penetration thickness beyond channel wall: delta_R = R_crit - r0
        supply_reach_um = torch.where(torch.isnan(r_crit_um), torch.full_like(r_crit_um, 10000.0), r_crit_um - r0_pert)

        # Classify stiff-bioink (mu~4 Pa*s) + Krogh diffusion reach (threshold 150 um = midpoint of cited 100-200 um teaching band)
        non_laminar = re_stiff > 2300.0
        high_shear = (~non_laminar) & (tau_stiff > LOW_BAND_PA)
        hypoxic = supply_reach_um < 150.0

        reg_ok = (~non_laminar) & (~high_shear) & (~hypoxic)
        reg_shear = high_shear & (~hypoxic)
        reg_laminar = non_laminar & (~hypoxic)
        reg_hypoxic = (~non_laminar) & (~high_shear) & hypoxic
        reg_dual = (non_laminar | high_shear) & hypoxic

        cells = []
        for i in range(n_d):
            for j in range(n_q):
                t_stiff_cell = tau_stiff[i, j]
                t_cellink_cell = tau_cellink[i, j]
                reach_cell = supply_reach_um[i, j]
                probs = [
                    round(reg_ok[i, j].to(torch.float64).mean().item(), 3),
                    round(reg_shear[i, j].to(torch.float64).mean().item(), 3),
                    round(reg_laminar[i, j].to(torch.float64).mean().item(), 3),
                    round(reg_hypoxic[i, j].to(torch.float64).mean().item(), 3),
                    round(reg_dual[i, j].to(torch.float64).mean().item(), 3),
                ]
                q_s = torch.quantile(t_stiff_cell, torch.tensor([0.05, 0.5, 0.95], dtype=torch.float64, device=device)).cpu().tolist()
                q_c = torch.quantile(t_cellink_cell, torch.tensor([0.05, 0.5, 0.95], dtype=torch.float64, device=device)).cpu().tolist()
                q_r = torch.quantile(reach_cell, torch.tensor([0.05, 0.5, 0.95], dtype=torch.float64, device=device)).cpu().tolist()
                dominant_idx = max(range(5), key=lambda idx: probs[idx])
                cells.append(
                    {
                        "di": i,
                        "qi": j,
                        "dominant": dominant_idx,
                        "p": probs,
                        "shearStiffPa": [round(v, 1) for v in q_s],
                        "shearCellinkPa": [round(v, 1) for v in q_c],
                        "reachUm": [round(v, 1) for v in q_r],
                    }
                )
        slices_out.append({**sl, "cells": cells})

    # Idealized proliferation arithmetic context (matching src/cell-division.js 2^doublings, stochastic assumed doubling hours)
    prolif_rows = []
    for doublings in (5, 10, 20, 30):
        hrs = torch.clamp(24.0 + 6.0 * torch.randn((10000,), dtype=torch.float64, device=device), 8.0, 120.0)
        elapsed = doublings * hrs
        q_e = torch.quantile(elapsed, torch.tensor([0.05, 0.5, 0.95], dtype=torch.float64, device=device)).cpu().tolist()
        prolif_rows.append(
            {
                "doublings": doublings,
                "exactRelativePopulation": float(2 ** doublings),
                "assumedHoursP05P50P95": [round(v, 1) for v in q_e],
            }
        )

    elapsed_s = round(time.time() - t0, 2)
    payload = {
        "schema": "bioprinting-workbench/gpu-monte-carlo-phase-atlas/1",
        "synthetic_in_silico_gpu_study": True,
        "not_wet_lab_validated": True,
        "not_independently_scientifically_reviewed": True,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "seed": 20261228,
        "compute": info,
        "totalDraws": total_draws,
        "drawsPerCell": draws_per_cell,
        "solveSec": elapsed_s,
        "notices": [
            "Synthetic in-silico GPU Monte Carlo envelope over idealized capillary-shear, Krogh-cylinder, and relative-doubling equations with assumed parameter perturbations. Not wet-lab printability, not a viability prediction, and not clinical or safety validation.",
            "Regime labels classify draws against the cited 5 kPa restated shear band, Re<=2300 laminar ceiling, and 150 um midpoint of the cited 100-200 um Krogh diffusion teaching band (using a stiff 4 Pa*s reference bioink alongside the Cellink shear-thinning quantiles).",
        ],
        "jsParityCheck": parity,
        "regimes": [
            {"id": "within-cited-context-bounds", "label": "Within cited shear & diffusion context bands"},
            {"id": "elevated-shear-band", "label": "Elevated wall shear (>5 kPa restated band)"},
            {"id": "laminar-ceiling-exceeded", "label": "Laminar assumption exceeded (Re > 2300)"},
            {"id": "diffusion-supply-limited", "label": "Diffusion reach <150 µm teaching midpoint"},
            {"id": "dual-constraint-exceeded", "label": "Both shear/laminar and diffusion bounds exceeded"},
        ],
        "axes": {
            "diameterUm": diameters_um,
            "flowMm3PerS": flows_mm3_s,
        },
        "perturbationSpec": {
            "diameterRelStd": 0.05,
            "flowRelStd": 0.08,
            "stiffViscosityPasMean": 4.0,
            "stiffViscosityRelStd": 0.20,
            "cellinkKRelStd": 0.12,
            "cellinkNStd": 0.02,
            "diffusivityRelStd": 0.15,
            "consumptionRelStd": 0.20,
            "inletC0RelStd": 0.10,
        },
        "slices": slices_out,
        "proliferationContext": prolif_rows,
    }

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
        fh.write("\n")
    size = os.path.getsize(out_path)
    print(f"[Track 3] Wrote {out_path} ({size} bytes, {total_draws:,} draws in {elapsed_s}s)", flush=True)
    assert size <= 65536, f"Monte Carlo atlas exceeded 64 KiB budget: {size} bytes"


if __name__ == "__main__":
    main()
