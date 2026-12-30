#!/usr/bin/env python3
"""Shared sourced physical dimensions, channel layouts, and primary literature citations
for the v0.28 advective perfusion, Stokes/Navier-Stokes, and convergence studies.

Every physical parameter traces to an opened primary open-access PMC source with an exact
table, figure, or section locator, or carries an explicit hypothetical label.
Synthetic in-silico numerical study parameters only; not wet-lab or clinical validation.
"""

from __future__ import annotations

import math
from typing import Any

# Construct geometry: 4.0 mm cube ([-L, L]^3, L = 2.0 mm), matching SWIFT 2019 4.0-4.2 mm tissues.
CONSTRUCT_WIDTH_MM = 4.0
HALF_WIDTH_M = (CONSTRUCT_WIDTH_MM * 1e-3) * 0.5  # 2.0e-3 m

# Culture medium at 37 C (20% O2 / 5% CO2 incubator).
MEDIUM_VISCOSITY_PAS = 7.8e-4       # 0.78 cP = 0.78 mPa*s (Shiwarski 2025 PMC12017336 Results Fig. 3)
MEDIUM_DENSITY_KG_M3 = 1000.0       # Standard aqueous density assumption (hypothetical-standard)
INLET_O2_MOL_PER_M3 = 0.185         # 185 uM (Carroll 2021 PMC8188180 Table 1; Wagner 2011 PMC3147247 Table A1: 192 uM)

# Measured hydrogel hydraulic permeability for collagen sensitivity check.
COLLAGEN_PERMEABILITY_M2 = 1.00e-12  # Moreno-Arotzena 2015 PMC4538789 Section 3.2 (fibrin: 5.73e-13 m^2)

# Six physical total volumetric flow rates (uL/min) spanning static, trickle, transition, SWIFT (250 uL/min), and fast-flow limit.
FLOW_RATES_UL_PER_MIN: tuple[float, ...] = (0.0, 2.0, 10.0, 50.0, 250.0, 1000.0)

PRIMARY_SOURCES: list[dict[str, str]] = [
    {
        "id": "skylar-scott-2019-swift",
        "doi": "10.1126/sciadv.aaw2459",
        "pmcid": "PMC6731072",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6731072/",
        "citation": "Skylar-Scott MA et al., Science Advances 2019;5(9):eaaw2459",
        "locator": "Results Fig. 1B (~200M cells/mL), Fig. 3A-C & fig. S8-S9 (4.2x4.2 mm avascular control ~0.8 mm viable rim; 4 mm thick mold at 250 uL/min), Fig. 4 & fig. S13 (single-channel 500 uL/min, ~0.8 dyn/cm^2).",
    },
    {
        "id": "carroll-2021-agarose",
        "doi": "10.3389/fbioe.2021.591126",
        "pmcid": "PMC8188180",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8188180/",
        "citation": "Carroll SF, Buckley CT, Kelly DJ, Front Bioeng Biotechnol 2021;9:591126",
        "locator": "Table 1 (D_ag = 2.77e-3 mm^2/s, 20-40M cells/mL, C_surface = 185 uM at 20% O2; note Table 1 prints a unit typo Km = 63 umol/mm^3 citing Heywood 2010) & Results Fig. 3B (day-0 Qm: BMSC 43.2 +/- 6.2 amol/cell/s, chondrocyte 18.1 +/- 0.6 amol/cell/s).",
    },
    {
        "id": "magliaro-2019-collagen",
        "doi": "10.3389/fbioe.2019.00251",
        "pmcid": "PMC6796794",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6796794/",
        "citation": "Magliaro C et al., Front Bioeng Biotechnol 2019;7:251",
        "locator": "Table 2 (1.25 mm HepG2 collagen constructs: 0.5-5M cells/mL, D = 0.9-1.2e-9 m^2/s, Km = 4.1e-3 to 2.8e-2 mol/m^3, Vmax = 6.1e-5 to 1.3e-4 mol/m^3/s).",
    },
    {
        "id": "wagner-2011-ocr",
        "doi": "10.1016/j.freeradbiomed.2011.05.024",
        "pmcid": "PMC3147247",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC3147247/",
        "citation": "Wagner BA, Venkataraman S, Buettner GR, Free Radic Biol Med 2011;51(3):700-712",
        "locator": "Table 1 & Table A1 (192 uM dissolved O2 in 175 mM aqueous medium at 37 C before 5% CO2 dilution; cell-line OCR 4-45+ amol/cell/s).",
    },
    {
        "id": "moreno-arotzena-2015-perm",
        "doi": "10.3390/ma8041636",
        "pmcid": "PMC4538789",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4538789/",
        "citation": "Moreno-Arotzena O et al., Materials 2015;8(4):1636-1651",
        "locator": "Section 3.2 Permeability Quantification (Darcy permeability K = 1.00e-12 m^2 for collagen type I, 5.73e-13 m^2 for fibrin).",
    },
    {
        "id": "shiwarski-2025-fresh",
        "doi": "10.1126/sciadv.adu5905",
        "pmcid": "PMC12017336",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC12017336/",
        "citation": "Shiwarski DJ et al., Science Advances 2025;11(16):eadu5905",
        "locator": "Results Fig. 1E (FRESH collagen lumens 750 down to 250 um ID) & Fig. 3 (37 C medium viscosity 0.78 cP; physiological wall shear 1-10 dyn/cm^2 for large veins and small arteries).",
    },
    {
        "id": "roux-2020-wss",
        "doi": "10.3389/fphys.2020.00861",
        "pmcid": "PMC7396610",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC7396610/",
        "citation": "Roux E et al., Front Physiol 2020;11:861",
        "locator": "Section 'Shear Stress Patterns and Physiological Values' (arterial WSS 1-2 Pa = 10-20 dyn/cm^2; venous WSS 0.1-0.6 Pa = 1-6 dyn/cm^2).",
    },
]

# Directly sourced cell-hydrogel metabolic profiles (no unsupported lung/gingiva/muscle uptake claims).
TISSUE_PROFILES: dict[str, dict[str, Any]] = {
    "bmsc-agarose-40m": {
        "id": "bmsc-agarose-40m",
        "label": "Human BMSCs (40M cells/mL, 2% agarose, day 0)",
        "parameterOrigin": "sourced-primary-literature",
        "constructWidthMm": CONSTRUCT_WIDTH_MM,
        "cellDensityCellsPerMl": 40.0e6,
        "uptakeAmolPerCellS": 43.2,
        "vmaxMolPerM3S": 40.0e12 * 43.2e-18,  # 1.728e-3 mol/(m^3*s)
        "diffusivityM2PerS": 2.77e-9,
        "inletC0MolPerM3": INLET_O2_MOL_PER_M3,
        "kmMolPerM3": 6.2e-3,
        "viscosityPas": MEDIUM_VISCOSITY_PAS,
        "sourceIds": ["carroll-2021-agarose", "magliaro-2019-collagen", "shiwarski-2025-fresh", "skylar-scott-2019-swift"],
        "notes": "Cell density (40M/mL), Qm (43.2 amol/cell/s), D_ag (2.77e-9 m^2/s), and C0 (0.185 mol/m^3) from Carroll 2021 PMC8188180 Table 1 & Fig. 3B; Km (6.2 uM) from Magliaro 2019 PMC6796794 Table 2 (avoiding Carroll Table 1's printed unit typo 63 umol/mm^3); 4.0 mm cube from SWIFT 2019 PMC6731072.",
    },
    "chondrocyte-agarose-40m": {
        "id": "chondrocyte-agarose-40m",
        "label": "Chondrocytes (40M cells/mL, 2% agarose, day 0)",
        "parameterOrigin": "sourced-primary-literature",
        "constructWidthMm": CONSTRUCT_WIDTH_MM,
        "cellDensityCellsPerMl": 40.0e6,
        "uptakeAmolPerCellS": 18.1,
        "vmaxMolPerM3S": 40.0e12 * 18.1e-18,  # 7.24e-4 mol/(m^3*s)
        "diffusivityM2PerS": 2.77e-9,
        "inletC0MolPerM3": INLET_O2_MOL_PER_M3,
        "kmMolPerM3": 6.2e-3,
        "viscosityPas": MEDIUM_VISCOSITY_PAS,
        "sourceIds": ["carroll-2021-agarose", "magliaro-2019-collagen"],
        "notes": "Chondrocyte day-0 Qm (18.1 amol/cell/s) at 40M cells/mL in 2% agarose from Carroll 2021 PMC8188180 Table 1 & Fig. 3B; Km from Magliaro 2019 PMC6796794 Table 2.",
    },
    "hepg2-collagen-5m": {
        "id": "hepg2-collagen-5m",
        "label": "HepG2 cells (5M cells/mL, collagen gel)",
        "parameterOrigin": "sourced-primary-literature",
        "constructWidthMm": CONSTRUCT_WIDTH_MM,
        "cellDensityCellsPerMl": 5.0e6,
        "uptakeAmolPerCellS": 26.0,
        "vmaxMolPerM3S": 1.30e-4,
        "diffusivityM2PerS": 0.90e-9,
        "inletC0MolPerM3": INLET_O2_MOL_PER_M3,
        "kmMolPerM3": 2.8e-2,
        "viscosityPas": MEDIUM_VISCOSITY_PAS,
        "sourceIds": ["magliaro-2019-collagen", "carroll-2021-agarose"],
        "notes": "HepG2 5M cells/mL in collagen (D = 0.9e-9 m^2/s, Km = 0.028 mol/m^3, Vmax = 1.3e-4 mol/m^3/s) from Magliaro 2019 PMC6796794 Table 2; air-equilibrated C0 = 0.185 mol/m^3.",
    },
}


def derived_dimensionless(profile: dict[str, Any]) -> dict[str, float]:
    """Compute dimensionless Da = Vmax*L^2/(D*C0) and km = Km/C0 from physical SI values."""
    L = (profile["constructWidthMm"] * 1e-3) * 0.5
    D = profile["diffusivityM2PerS"]
    C0 = profile["inletC0MolPerM3"]
    Vmax = profile["vmaxMolPerM3S"]
    Km = profile["kmMolPerM3"]
    da = Vmax * (L ** 2) / (D * C0)
    km = Km / C0
    # Total construct max metabolic demand (mol/s) and dimensionless scaling
    v_cube_m3 = (2.0 * L) ** 3
    max_demand_mol_s = Vmax * v_cube_m3
    return {
        "halfWidthM": L,
        "da": da,
        "km": km,
        "maxCubeDemandMolPerS": max_demand_mol_s,
    }


def flow_ul_min_to_dimless_q(q_ul_min: float, diffusivity_m2_s: float, half_width_m: float = HALF_WIDTH_M) -> float:
    """Convert volumetric flow Q (uL/min) to dimensionless Q_tilde = Q / (D * L).
    Since u_tilde = u * L / D and area dA_tilde = dA / L^2,
    integral(u_tilde dA_tilde) = (u * L / D) * (A / L^2) = Q / (D * L).
    """
    q_m3_s = q_ul_min * 1e-9 / 60.0
    return q_m3_s / (diffusivity_m2_s * half_width_m)


# 7 channel layouts + 1 avascular control (shared 4.0 mm cube, BMSC 40M/mL primary profile).
# Notice sliceAxis/sliceCoord cuts DIRECTLY THROUGH channels for every perfused layout!
PERFUSION_LAYOUTS: list[dict[str, Any]] = [
    {
        "id": "swift-sacrificial-3x3",
        "label": "Sacrificial 3×3 array (9 × 340 µm channels) · BMSCs 40M/mL",
        "scaffoldMethodId": "sacrificial-biofabrication",
        "geometry": "sacrificial-3x3",
        "flowSolver": "exact-poiseuille",
        "channelCount": 9,
        "channelRadiusNorm": 0.085,
        "channelDiameterUm": 340.0,
        "channelCenters": [(cy, cz) for cy in (-0.52, 0.0, 0.52) for cz in (-0.52, 0.0, 0.52)],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.0,
        "sliceCoordMm": 0.0,
        "flowDirection": "+x",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192, 256],
    },
    {
        "id": "dlp-fine-lattice-4x4",
        "label": "DLP 4×4 microchannel lattice (16 × 260 µm channels) · BMSCs 40M/mL",
        "scaffoldMethodId": "dlp-photocuring",
        "geometry": "dlp-fine-lattice",
        "flowSolver": "exact-poiseuille",
        "channelCount": 16,
        "channelRadiusNorm": 0.065,
        "channelDiameterUm": 260.0,
        "channelCenters": [(cy, cz) for cy in (-0.55, -0.18, 0.18, 0.55) for cz in (-0.55, -0.18, 0.18, 0.55)],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.18,
        "sliceCoordMm": 0.36,
        "flowDirection": "+x",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192],
    },
    {
        "id": "extrusion-rectilinear-2x2",
        "label": "Rectilinear 2×2 array (4 × 440 µm channels) · BMSCs 40M/mL",
        "scaffoldMethodId": "extrusion-multimaterial",
        "geometry": "rectilinear-2x2",
        "flowSolver": "exact-poiseuille",
        "channelCount": 4,
        "channelRadiusNorm": 0.11,
        "channelDiameterUm": 440.0,
        "channelCenters": [(cy, cz) for cy in (-0.42, 0.42) for cz in (-0.42, 0.42)],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.42,
        "sliceCoordMm": 0.84,
        "flowDirection": "+x",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192],
    },
    {
        "id": "fresh-bifurcation-channel",
        "label": "FRESH bifurcating channel (440 µm trunk → 2 × 440 µm branches) · BMSCs 40M/mL",
        "scaffoldMethodId": "embedded-support-bath",
        "geometry": "fresh-coaxial-bifurcation",
        "flowSolver": "stokes-3d",
        "channelCount": 2,
        "channelRadiusNorm": 0.11,
        "channelDiameterUm": 440.0,
        "channelCenters": [],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.0,
        "sliceCoordMm": 0.0,
        "flowDirection": "+x",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192, 256],
    },
    {
        "id": "volumetric-gyroid-network",
        "label": "Volumetric gyroid TPMS pore network (~450 µm pores) · BMSCs 40M/mL",
        "scaffoldMethodId": "volumetric-tomographic",
        "geometry": "volumetric-gyroid-pores",
        "flowSolver": "stokes-3d",
        "channelCount": None,
        "channelRadiusNorm": None,
        "channelDiameterUm": 450.0,
        "channelCenters": [],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.0,
        "sliceCoordMm": 0.0,
        "flowDirection": "+x",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192],
    },
    {
        "id": "dual-interlaced-sheets",
        "label": "Dual orthogonal X+Y channel sheets (6 × 360 µm, both driven) · BMSCs 40M/mL",
        "scaffoldMethodId": "dlp-photocuring",
        "geometry": "dual-countercurrent-alveolar",
        "flowSolver": "exact-poiseuille-xy",
        "channelCount": 6,
        "channelRadiusNorm": 0.09,
        "channelDiameterUm": 360.0,
        "channelCenters": [(-0.45, 0.30), (0.0, 0.30), (0.45, 0.30)],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.30,
        "sliceCoordMm": 0.60,
        "flowDirection": "+x (z=+0.6mm) & +y (z=-0.6mm)",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192],
    },
    {
        "id": "single-central-channel",
        "label": "Single central channel (1 × 560 µm) · BMSCs 40M/mL",
        "scaffoldMethodId": "extrusion-multimaterial",
        "geometry": "single-central-channel",
        "flowSolver": "exact-poiseuille",
        "channelCount": 1,
        "channelRadiusNorm": 0.14,
        "channelDiameterUm": 560.0,
        "channelCenters": [(0.0, 0.0)],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.0,
        "sliceCoordMm": 0.0,
        "flowDirection": "+x",
        "profileId": "bmsc-agarose-40m",
        "gridChecks": [128, 192],
    },
    {
        "id": "swift-sacrificial-3x3-hepg2-5m",
        "label": "Sacrificial 3×3 array (9 × 340 µm) · HepG2 5M/mL collagen (Magliaro 2019)",
        "scaffoldMethodId": "sacrificial-biofabrication",
        "geometry": "sacrificial-3x3",
        "flowSolver": "exact-poiseuille",
        "channelCount": 9,
        "channelRadiusNorm": 0.085,
        "channelDiameterUm": 340.0,
        "channelCenters": [(cy, cz) for cy in (-0.52, 0.0, 0.52) for cz in (-0.52, 0.0, 0.52)],
        "sliceAxis": "z",
        "sliceCoordNorm": 0.0,
        "sliceCoordMm": 0.0,
        "flowDirection": "+x",
        "profileId": "hepg2-collagen-5m",
        "gridChecks": [128, 192],
    },
]

AVASCULAR_CONTROLS: list[dict[str, Any]] = [
    {
        "id": "avascular-bmsc-40m",
        "label": "Avascular 4 mm cube (no channels) · BMSCs 40M/mL (Carroll 2021)",
        "scaffoldMethodId": "extrusion-multimaterial",
        "geometry": "avascular-box",
        "profileId": "bmsc-agarose-40m",
    },
    {
        "id": "avascular-chondrocyte-40m",
        "label": "Avascular 4 mm cube (no channels) · Chondrocytes 40M/mL (Carroll 2021)",
        "scaffoldMethodId": "extrusion-multimaterial",
        "geometry": "avascular-box",
        "profileId": "chondrocyte-agarose-40m",
    },
    {
        "id": "avascular-hepg2-5m",
        "label": "Avascular 4 mm cube (no channels) · HepG2 5M/mL collagen (Magliaro 2019)",
        "scaffoldMethodId": "extrusion-multimaterial",
        "geometry": "avascular-box",
        "profileId": "hepg2-collagen-5m",
    },
]
