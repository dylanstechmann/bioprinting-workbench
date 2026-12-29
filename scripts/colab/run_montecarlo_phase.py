#!/usr/bin/env python3
"""Track 3 (3.3, v0.28): Per-ink GPU stochastic Monte Carlo printing-stress & oxygen-reach atlas.

Fixes v0.27 Track 3.3 caveats:
- Separate map per ink: (1) published Cellink power-law fit (Gomez-Blanco 2023 Eq. I)
  and (2) hypothetical constant-viscosity 4.0 Pa*s Newtonian reference ink.
- Sweeps nozzle diameter (100-600 um) x nozzle dispensing pressure (10-550 kPa over a
  standard 12.7 mm / 0.5 in cylindrical tip), reporting implied volumetric flow Q,
  wall shear stress, and Reynolds number Re per cell.
- Adds starting cell density (5M, 20M, 40M, 100M cells/mL, anchored to Magliaro 2019 &
  Carroll 2021) and oxygen starvation threshold (c_crit/C0 = 0.05, 0.10, 0.20) as settings.
- Explicitly discloses that crosslink delay is not modeled yet (no primary sourced model).
- Verifies exact deterministic parity (< 1e-12) against src/nozzle-shear.js,
  src/vascular-supply.js, and src/cell-division.js before generating the stochastic maps.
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
TIP_LENGTH_M = 0.0127  # 12.7 mm (0.5 inch standard dispensing needle, hypothetical-standard)
BMSC_QM_MOL_CELL_S = 43.2e-18  # Carroll 2021 PMC8188180 Results Fig. 3B (43.2 amol/cell/s)
DIFFUSIVITY_AG_M2_S = 2.77e-9  # Carroll 2021 PMC8188180 Table 1 (2% agarose)
INLET_C0_MOL_M3 = 0.185        # Carroll 2021 PMC8188180 Table 1 (185 uM at 20% O2)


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
    """Vectorized exact match to src/nozzle-shear.js evaluateNozzleShear (flow-driven)."""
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


def eval_pressure_driven_nozzle(
    diameter_um: torch.Tensor,
    pressure_kpa: torch.Tensor,
    tip_length_m: torch.Tensor,
    viscosity_mode: str,
    viscosity_pas: torch.Tensor,
    k_val: torch.Tensor | float = CELLINK_K,
    n_val: torch.Tensor | float = CELLINK_N,
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    """Exact steady fully-developed cylindrical capillary flow driven by dispensing pressure dP.
    Wall shear tau_w = dP * d / (4 * L_tip) holds identically for Newtonian and power-law inks;
    implied volumetric flow Q and Reynolds number follow from the constitutive law.
    """
    d = diameter_um * 1e-6
    r = 0.5 * d
    dp_pa = pressure_kpa * 1e3
    tau_w = dp_pa * d / (4.0 * tip_length_m)
    if viscosity_mode == "cited-cellink-fit":
        # tau_w = K * gamma_w^n  =>  gamma_w = (tau_w / K)^(1/n)
        wall_rate = torch.pow(torch.clamp(tau_w / k_val, min=1e-12), 1.0 / n_val)
        app_mu = k_val * torch.pow(wall_rate, n_val - 1.0)
        # Rabinowitsch inverse: Q = pi * r^3 * gamma_w * n / (3n + 1)
        q_m3_s = math.pi * (r ** 3) * wall_rate * (n_val / (3.0 * n_val + 1.0))
    else:
        app_mu = viscosity_pas
        wall_rate = tau_w / app_mu
        q_m3_s = math.pi * (r ** 4) * dp_pa / (8.0 * app_mu * tip_length_m)
    mean_v = q_m3_s / (math.pi * r * r)
    re_num = DENSITY_KG_M3 * mean_v * d / torch.clamp(app_mu, min=1e-12)
    return q_m3_s * 1e9, tau_w, re_num, wall_rate


def eval_krogh_tensor(
    diffusivity: torch.Tensor,
    consumption: torch.Tensor,
    inlet_c0: torch.Tensor,
    channel_radius_um: torch.Tensor,
    starvation_frac: float = 0.0,
) -> tuple[torch.Tensor, torch.Tensor]:
    """Vectorized 64-step bisection matching src/vascular-supply.js evaluateVascularSupply,
    extended cleanly for starvation threshold c_crit = starvation_frac * C0:
    C(R_crit) = starvation_frac * C0 => g(R_crit) = 4 D C0 (1 - starvation_frac) / M.
    """
    r0 = channel_radius_um * 1e-6
    max_r = torch.full_like(r0, 0.01)
    avail_c = inlet_c0 * max(1.0 - starvation_frac, 1e-6)
    target = (4.0 * diffusivity * avail_c) / consumption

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
    planar_um = torch.sqrt((2.0 * diffusivity * avail_c) / consumption) * 1e6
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
        # Also verify pressure-driven inverse roundtrip matches flow-driven tau_w & Q to < 1e-12!
        dp_kpa = (4.0 * TIP_LENGTH_M * tau / (d * 1e-6)) * 1e-3
        q_rt, tau_rt, re_rt, _ = eval_pressure_driven_nozzle(
            d, dp_kpa, torch.tensor([TIP_LENGTH_M], dtype=torch.float64, device=device), s["viscosityMode"], mu
        )
        max_nozzle_rel = max(
            max_nozzle_rel,
            abs(q_rt.item() - s["flowMm3PerS"]) / max(abs(s["flowMm3PerS"]), 1e-15),
            abs(tau_rt.item() - row["wallShearStressPa"]) / max(abs(row["wallShearStressPa"]), 1e-15),
            abs(re_rt.item() - row["reynoldsNumber"]) / max(abs(row["reynoldsNumber"]), 1e-15),
        )

    max_krogh_rel = 0.0
    for row in baseline["vascularSupply"]:
        s = row["settings"]
        D = torch.tensor([s["diffusivityD_m2PerS"]], dtype=torch.float64, device=device)
        M = torch.tensor([s["consumptionM_molPerM3S"]], dtype=torch.float64, device=device)
        C0 = torch.tensor([s["inletC0_molPerM3"]], dtype=torch.float64, device=device)
        r0 = torch.tensor([s["channelRadiusUm"]], dtype=torch.float64, device=device)
        rc, pl = eval_krogh_tensor(D, M, C0, r0, starvation_frac=0.0)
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
        f"[Track 3 v0.28] PASS JS parity (incl. pressure roundtrip): nozzle={max_nozzle_rel:.2e}, krogh={max_krogh_rel:.2e}, division={max_div_rel:.2e}",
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
    torch.manual_seed(20261229)
    baseline_path = os.environ.get("JS_BASELINE_PATH", "/content/js_parity_baseline.json")
    out_path = os.environ.get("MONTECARLO_OUT", "/content/monte-carlo-phase-atlas.json")
    draws_per_cell = int(os.environ.get("MC_DRAWS_PER_CELL", "1000"))

    with open(baseline_path, "r", encoding="utf-8") as fh:
        baseline = json.load(fh)

    info = device_info()
    device = torch.device(info["device"])
    print(f"[Track 3 v0.28] Running per-ink pressure-driven Monte Carlo atlas on {info['gpuName']} ({info['device']})", flush=True)

    parity = verify_deterministic_parity(baseline, device)

    diameters_um = [100, 150, 200, 250, 300, 350, 400, 500, 600]
    pressures_kpa = [10, 25, 50, 100, 200, 350, 550]
    n_d = len(diameters_um)
    n_p = len(pressures_kpa)

    inks = [
        {
            "id": "cited-cellink-fit",
            "label": "Cellink bioink (power-law fit, Gomez-Blanco 2023 Eq. I)",
            "viscosityMode": "cited-cellink-fit",
            "parameterOrigin": "cited-literature-fit",
            "notes": "K=87.906 Pa*s^n, n=0.208 at 37 C (PMC10261129). Strongly shear-thinning: low pressures (10-50 kPa) stay laminar near the cited 242-455 Pa CFD range; high pressures on wide tips extrapolate far beyond the fitted shear-rate window and exceed Re > 2300.",
        },
        {
            "id": "hypothetical-4pas",
            "label": "Hypothetical constant-viscosity ink (4.0 Pa·s Newtonian)",
            "viscosityMode": "hypothetical-constant",
            "parameterOrigin": "hypothetical-reference",
            "notes": "Constant Newtonian viscosity 4.0 Pa*s (+/-20%). Reaches >5,000 Pa wall shear at high pressure & wide tips while remaining strictly laminar (Re << 1).",
        },
    ]

    densities = [
        {
            "id": "5m-hepg2-collagen",
            "label": "5M cells/mL · HepG2 in collagen (Magliaro 2019)",
            "cellDensityMillionsPerMl": 5.0,
            "consumptionM": 1.30e-4,
            "diffusivityD": 0.90e-9,
            "inletC0": INLET_C0_MOL_M3,
            "parameterOrigin": "sourced-primary-literature",
        },
        {
            "id": "20m-bmsc-agarose",
            "label": "20M cells/mL · BMSCs in 2% agarose (Carroll 2021)",
            "cellDensityMillionsPerMl": 20.0,
            "consumptionM": 20.0e12 * BMSC_QM_MOL_CELL_S,
            "diffusivityD": DIFFUSIVITY_AG_M2_S,
            "inletC0": INLET_C0_MOL_M3,
            "parameterOrigin": "sourced-primary-literature",
        },
        {
            "id": "40m-bmsc-agarose",
            "label": "40M cells/mL · BMSCs in 2% agarose (Carroll 2021)",
            "cellDensityMillionsPerMl": 40.0,
            "consumptionM": 40.0e12 * BMSC_QM_MOL_CELL_S,
            "diffusivityD": DIFFUSIVITY_AG_M2_S,
            "inletC0": INLET_C0_MOL_M3,
            "parameterOrigin": "sourced-primary-literature",
        },
        {
            "id": "100m-bmsc-dense-hypothetical",
            "label": "100M cells/mL · dense BMSC rate (hypothetical density scaling)",
            "cellDensityMillionsPerMl": 100.0,
            "consumptionM": 100.0e12 * BMSC_QM_MOL_CELL_S,
            "diffusivityD": 2.0e-9,
            "inletC0": INLET_C0_MOL_M3,
            "parameterOrigin": "sourced-uptake-hypothetical-density",
        },
    ]

    thresholds = [
        {"id": "0.05", "label": "5% of inlet O₂ (severe hypoxia)", "fractionC0": 0.05},
        {"id": "0.10", "label": "10% of inlet O₂ (standard cutoff)", "fractionC0": 0.10},
        {"id": "0.20", "label": "20% of inlet O₂ (strict margin)", "fractionC0": 0.20},
    ]

    q_probs = torch.tensor([0.05, 0.50, 0.95], dtype=torch.float64, device=device)

    # Shared stochastic nozzle geometry draws [n_d, n_p, draws]
    d_grid = torch.tensor(diameters_um, dtype=torch.float64, device=device)[:, None, None].expand(n_d, n_p, draws_per_cell)
    p_grid = torch.tensor(pressures_kpa, dtype=torch.float64, device=device)[None, :, None].expand(n_d, n_p, draws_per_cell)
    d_pert = torch.clamp(d_grid * (1.0 + 0.05 * torch.randn_like(d_grid)), 60.0, 650.0)
    p_pert = torch.clamp(p_grid * (1.0 + 0.06 * torch.randn_like(p_grid)), 1.0, 800.0)
    tip_pert = torch.clamp(TIP_LENGTH_M * (1.0 + 0.03 * torch.randn_like(d_grid)), 0.005, 0.03)
    r0_pert = torch.clamp(0.5 * d_pert * (1.0 + 0.10 * torch.randn_like(d_grid)), 10.0, 500.0)

    # 1. Evaluate each ink's pressure-driven fluid mechanics ONCE [n_d, n_p, draws]
    ink_mechanics: dict[str, dict[str, torch.Tensor]] = {}
    ink_summaries: list[dict[str, Any]] = []
    for ink in inks:
        if ink["viscosityMode"] == "cited-cellink-fit":
            k_pert = torch.clamp(CELLINK_K * (1.0 + 0.12 * torch.randn_like(d_grid)), 20.0, 200.0)
            n_pert = torch.clamp(CELLINK_N + 0.02 * torch.randn_like(d_grid), 0.12, 0.45)
            mu_dummy = torch.ones_like(d_grid)
            q_mm3, tau_pa, re_num, _ = eval_pressure_driven_nozzle(
                d_pert, p_pert, tip_pert, "cited-cellink-fit", mu_dummy, k_pert, n_pert
            )
        else:
            mu_pert = torch.clamp(4.0 * (1.0 + 0.20 * torch.randn_like(d_grid)), 0.05, 200.0)
            q_mm3, tau_pa, re_num, _ = eval_pressure_driven_nozzle(
                d_pert, p_pert, tip_pert, "hypothetical-constant", mu_pert
            )
        non_lam = re_num > 2300.0
        high_shear = (~non_lam) & (tau_pa > LOW_BAND_PA)
        ink_mechanics[ink["id"]] = {
            "q": q_mm3,
            "tau": tau_pa,
            "re": re_num,
            "nonLam": non_lam,
            "highShear": high_shear,
        }
        cell_mech = []
        for i in range(n_d):
            for j in range(n_p):
                qt = torch.quantile(tau_pa[i, j], q_probs).cpu().tolist()
                qq = torch.quantile(q_mm3[i, j], q_probs).cpu().tolist()
                qr = torch.quantile(re_num[i, j], q_probs).cpu().tolist()
                cell_mech.append(
                    {
                        "di": i,
                        "pi": j,
                        "shearPa": [round(v, 1) for v in qt],
                        "flowMm3S": [round(v, 3) if v < 100 else round(v, 1) for v in qq],
                        "reP50": round(qr[1], 3) if qr[1] < 100 else round(qr[1], 1),
                        "pNonLam": round(non_lam[i, j].to(torch.float64).mean().item(), 3),
                        "pHighShear": round(high_shear[i, j].to(torch.float64).mean().item(), 3),
                    }
                )
        non_lam_cells = sum(1 for c in cell_mech if c["pNonLam"] > 0.0)
        high_shear_cells = sum(1 for c in cell_mech if c["pHighShear"] > 0.0)
        ink_summaries.append(
            {
                **ink,
                "laminarExceededCells": non_lam_cells,
                "highShearExceededCells": high_shear_cells,
                "cells": cell_mech,
            }
        )
        print(
            f"  ink={ink['id']:20s} highShearCells={high_shear_cells:2d}/63 nonLamCells={non_lam_cells:2d}/63",
            flush=True,
        )

    # 2. Evaluate Krogh diffusion reach for every (density, threshold) & classify every (ink, density, threshold)
    # Compact flat encoding keeps ALL 2 x 4 x 3 = 24 maps under ~46 KiB total!
    reach_tables: dict[str, dict[str, list[list[float]]]] = {}
    regime_maps: dict[str, dict[str, Any]] = {}
    total_classified = 0

    for dens in densities:
        D_pert = torch.clamp(dens["diffusivityD"] * (1.0 + 0.15 * torch.randn_like(d_grid)), 1e-10, 1e-8)
        M_pert = torch.clamp(dens["consumptionM"] * (1.0 + 0.20 * torch.randn_like(d_grid)), 1e-6, 1e-1)
        C0_pert = torch.clamp(dens["inletC0"] * (1.0 + 0.10 * torch.randn_like(d_grid)), 0.001, 0.5)
        reach_tables[dens["id"]] = {}

        for thr in thresholds:
            r_crit_um, _ = eval_krogh_tensor(D_pert, M_pert, C0_pert, r0_pert, starvation_frac=thr["fractionC0"])
            supply_reach_um = torch.where(torch.isnan(r_crit_um), torch.full_like(r_crit_um, 10000.0), r_crit_um - r0_pert)
            hypoxic = supply_reach_um < 150.0  # 150 um midpoint of cited 100-200 um teaching band

            # Reach depends only on nozzle diameter (column i), average over pressure axis for compact quantiles
            reach_by_d = []
            for i in range(n_d):
                qr = torch.quantile(supply_reach_um[i].reshape(-1), q_probs).cpu().tolist()
                reach_by_d.append([round(v, 1) for v in qr])
            reach_tables[dens["id"]][thr["id"]] = reach_by_d

            for ink in inks:
                mech = ink_mechanics[ink["id"]]
                non_lam = mech["nonLam"]
                high_shear = mech["highShear"]
                reg_ok = (~non_lam) & (~high_shear) & (~hypoxic)
                reg_shear = high_shear & (~hypoxic)
                reg_lam = non_lam & (~hypoxic)
                reg_hyp = (~non_lam) & (~high_shear) & hypoxic
                reg_dual = (non_lam | high_shear) & hypoxic

                dom_arr = []
                # Quantize probabilities to integer percentages [0..100] summing to 100 -> super compact & exact to 1%!
                p_arr = []
                for i in range(n_d):
                    for j in range(n_p):
                        raw_p = [
                            reg_ok[i, j].to(torch.float64).mean().item(),
                            reg_shear[i, j].to(torch.float64).mean().item(),
                            reg_lam[i, j].to(torch.float64).mean().item(),
                            reg_hyp[i, j].to(torch.float64).mean().item(),
                            reg_dual[i, j].to(torch.float64).mean().item(),
                        ]
                        pcts = [int(round(x * 100.0)) for x in raw_p]
                        diff = 100 - sum(pcts)
                        if diff != 0:
                            idx_max = max(range(5), key=lambda k: raw_p[k])
                            pcts[idx_max] += diff
                        dom = max(range(5), key=lambda k: raw_p[k])
                        dom_arr.append(dom)
                        p_arr.append(pcts)
                total_classified += n_d * n_p * draws_per_cell
                key = f"{ink['id']}|{dens['id']}|{thr['id']}"
                regime_maps[key] = {"dom": dom_arr, "pct": p_arr}

    # Idealized proliferation arithmetic context (matching src/cell-division.js 2^doublings)
    prolif_rows = []
    for doublings in (5, 10, 20, 30):
        hrs = torch.clamp(24.0 + 6.0 * torch.randn((10000,), dtype=torch.float64, device=device), 8.0, 120.0)
        elapsed = doublings * hrs
        q_e = torch.quantile(elapsed, q_probs).cpu().tolist()
        prolif_rows.append(
            {
                "doublings": doublings,
                "exactRelativePopulation": float(2 ** doublings),
                "assumedHoursP05P50P95": [round(v, 1) for v in q_e],
            }
        )

    elapsed_s = round(time.time() - t0, 2)
    payload = {
        "schema": "bioprinting-workbench/gpu-monte-carlo-phase-atlas/2",
        "synthetic_in_silico_gpu_study": True,
        "not_wet_lab_validated": True,
        "not_independently_scientifically_reviewed": True,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "seed": 20261229,
        "compute": info,
        "totalDraws": total_classified,
        "drawsPerCell": draws_per_cell,
        "tipLengthMm": round(TIP_LENGTH_M * 1000.0, 2),
        "solveSec": elapsed_s,
        "notices": [
            "Separate per-ink GPU Monte Carlo maps over pressure-driven laminar capillary flow (12.7 mm cylindrical tip) and Krogh oxygen reach across sourced cell densities and starvation thresholds.",
            "Not wet-lab printability, not a viability prediction, and not clinical or safety validation. Cellink high-pressure cells extrapolate beyond Gomez-Blanco 2023's measured shear-rate range.",
            "Crosslink delay (time between extrusion and gelation/perfusion) is not modeled yet because no primary quantitative time-to-viability model has been sourced.",
        ],
        "unmodeledFactors": [
            "Crosslink delay (no primary quantitative model sourced yet)",
            "Conical nozzle contraction & entrance stress history",
            "Shear-thinning yield stress / slip at nozzle wall",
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
            "pressureKpa": pressures_kpa,
        },
        "inks": ink_summaries,
        "densities": densities,
        "thresholds": thresholds,
        "reachByDensityThresholdUm": reach_tables,
        "regimeMaps": regime_maps,
        "proliferationContext": prolif_rows,
    }

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
        fh.write("\n")
    size = os.path.getsize(out_path)
    print(f"[Track 3 v0.28] Wrote {out_path} ({size} bytes, {total_classified:,} classified evaluations in {elapsed_s}s)", flush=True)
    assert size <= 65536, f"Monte Carlo atlas exceeded 64 KiB budget: {size} bytes"


if __name__ == "__main__":
    main()
