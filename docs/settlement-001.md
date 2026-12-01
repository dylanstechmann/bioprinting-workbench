# Settlement-001 contribution (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All quantities, print-run parameters,
> zone interfaces, and service links documented here are synthetic and illustrative, produced
> by an agent-run analysis and not personally performed or independently scientifically
> reviewed by the owner. No biological validation, tissue viability, sterility,
> transplant-readiness, clinical, or physical fabrication/construction readiness is claimed.
> `BG-001..015` remain **UNRESOLVED** and `sustainability` remains **`not_assessed`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-001` scenario under
zone `bio-lab` (default site: `earth-subsurface`, horizon: `30` synthetic days, reference
population: `24` residents). The canonical scenario is vendored byte-exact from
`habitat-resource-sandbox`, and this repository's `settlement-contribution/1` ledger is
deterministically exported in canonical UTF-8 LF JSON (2-space indent, keys sorted
lexicographically at every nested object level, trailing LF — byte-identical to Python's
`json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Path | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Vendored scenario (`settlement-scenario/1`) | `examples/settlement-001/scenario.json` | 6432 | `7f0afd3e4553a3ba2560fba8256aba6ba68c4c8fb0c75b495e51cb2317f73e00` |
| Krogh handoff fixture input | `tests/fixtures/oxygen-handoff/krogh-example-input.json` | 195 | `0c0a41dc07e82f78eac6d7b949e63e020bbcea0d69c4a1d8da2fa452fbe76945` |
| Exported contribution (`settlement-contribution/1`) | `examples/settlement-001/contribution.json` | 10026 | `386c15016ca5c5c75fc56021ab6cf10c99fe2c5b30675c04ccb9985c12bccbe8` |

Existing oxygen-handoff regression pins remain untouched and byte-identical:
- Krogh planar-limit handoff: `3442` bytes, SHA-256 `4987c8a033a28d090216ac64ec8dcd5bcdba82b38208d32cee6da96f1b1baa26`
- Dimensionless slab handoff: `1899` bytes, SHA-256 `ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d`

## CLI export and validation

Regenerate the canonical contribution from the repository root:

```sh
node scripts/export-settlement-contribution.mjs --out examples/settlement-001/contribution.json
```

Omitting `--out` writes the exact canonical JSON to standard output. Optional `--scenario PATH`
and `--krogh-input PATH` flags override the default vendored scenario and Krogh fixture inputs.

Read-only validation against the hub validator in `habitat-resource-sandbox`:

```sh
python3 -B ../habitat-resource-sandbox/settlement.py validate-contribution examples/settlement-001/contribution.json
```

## Synthetic daily print-run resource estimator

`src/settlement-contribution.js` adds `estimateDailyPrintRun(config)` as an illustrative
daily bio-lab print-run resource estimator linking existing workbench evaluators without
mutating or re-calibrating them:

1. **Krogh channel spacing and void fraction (`src/vascular-supply.js`)**:
   Evaluates `evaluateVascularSupply` on `tests/fixtures/oxygen-handoff/krogh-example-input.json`
   (`D = 2e-9 m²/s`, `M = 0.02 mol/(m³·s)`, `C0 = 0.2 mol/m³`, `r0 = 100 µm`), yielding
   `planarLimitUm = 200 µm`, `kroghCriticalRadiusUm = 268.201768 µm`, and idealized parallel
   channel lumen area/volume fraction `(r0 / R_crit)² = 0.139020`.
2. **Construct bioink mass (`src/nozzle-shear.js`)**:
   Applies an illustrative `20 × 20 × 10 mm` (`4000 mm³`) construct envelope with `0.75`
   porous alternating scaffold fill outside channel lumens (`2582.939503 mm³` matrix bioink +
   `556.080662 mm³` sacrificial channel ink = `3139.020166 mm³` deposited per print), `0.25`
   syringe/line purge overhead (`3923.774777 mm³` total ink per print), the fixed hypothetical
   `HYPOTHETICAL_DENSITY_KG_PER_M3 = 1000 kg/m³` teaching density (`0.003924 kg/print`), and
   `6` synthetic print runs/day -> **`0.023543 kg/day`** (`status: "derived"`). Single-use
   sterile plasticware (syringes, dishes, 0.22 µm filters, gloves in `src/hardware-costs.js`)
   carries no unit masses and is not imputed.
3. **Print runtime, bench electrical load, crew hours, and robot tending**:
   Using `NOZZLE_SHEAR_DEFAULTS.flowMm3PerS = 10 mm³/s` (laminar check via
   `evaluateNozzleShear`: `Re = 0.211212`, `tau_w = 468.180528 Pa`) and a `2.0` travel/tool-swap
   overhead factor gives `941.706 s/print` (`1.569510 h/day` active print time across 6 prints).
   Combining that runtime with declared bench assumptions — `0.06 kW` active printer (anchored
   to the 12 V 5 A = 60 W `psu-12v` line in `src/hardware-costs.js`), `0.25 kW` laminar hood
   (`3.069510 h/day`), `0.12 kW` continuous CO2 incubator (`24 h/day`), `0.04 kW` continuous
   perfusion pump/microscope/QC (`24 h/day`), `15 min/print + 0.5 h/day` crew staffing, and
   `5 min/print + 50%` active-print robot tending — yields `4.701548 kWh/day`, `2 h/day` crew,
   and `1.284755 h/day` robot tending (all explicitly marked `declared_assumption`).

## Resource status summary (all 9 canonical resources)

| Resource | Direction | Value | Status | Summary basis |
| --- | --- | ---: | --- | --- |
| `electricity_kwh_per_day` | `demand` | `4.701548` | `declared_assumption` | Active printer (60 W `psu-12v` + Krogh/nozzle runtime), laminar hood, continuous CO2 incubator, and perfusion/microscope/QC bench loads. |
| `water_l_per_day` | `demand` | `null` | `not_assessed` | No fluid washdown, sterilizer steam, or media water balance modeled (`docs/LAB_FABRICATION_CONTEXT.md`). Not imputed. |
| `floor_area_m2` | `demand` | `null` | `not_assessed` | 3D equipment artwork (`src/scene.js`, `assets/*.glb`) uses arbitrary scene units without room dimensions. Not imputed. |
| `crew_hours_per_day` | `demand` | `2` | `declared_assumption` | `6 prints/day * 15 min/print` prep/QC/inspection + `0.5 h/day` hygiene and run-record review. |
| `robot_hours_per_day` | `demand` | `1.284755` | `declared_assumption` | `6 prints/day * 5 min/print` transfer + `50%` tending duty over `1.569510 h/day` active extrusion runtime (`BG-001..015` unresolved). |
| `drone_flight_minutes_per_day` | `demand` | `null` | `not_assessed` | Indoor biofabrication bench does not model aerial drone flights. Not imputed. |
| `oxygen_kg_per_day` | `demand` | `null` | `not_assessed` | Microscale slab/Krogh transport models are uncalibrated idealizations (`not_a_calibration: true`); incubator gas exchange is unmodeled. Not imputed. |
| `consumables_kg_per_day` | `demand` | `0.023543` | `derived` | Model-derived hydrogel + sacrificial bioink + syringe purge mass from `evaluateVascularSupply` + `HYPOTHETICAL_DENSITY_KG_PER_M3` across 6 synthetic prints/day; plasticware unit masses not imputed. |
| `food_kcal_per_day` | `demand` | `null` | `not_assessed` | Biofabrication research bench does not model caloric food supply or demand. Not imputed. |

## Declared service links

| Service ID | Direction | Counterpart zone | Status | Purpose |
| --- | --- | --- | --- | --- |
| `tissue_model_research` | `provides` | `medical-research` | `derived` | Synthetic bioprinting geometry, Krogh/slab `synthetic-oxygen-profile/1` handoffs, nozzle-shear checks, daily print-run estimates, and Research Desk exchange bundles. |
| `oxygen_transport_modeling` | `needs` | `bio-lab` | `derived` | Spherical organoid diffusion-reaction comparison (`organoid-oxygen-lab`) against exported slab/Krogh handoffs (model-form comparison only). |
| `organoid_phenotype_readout` | `needs` | `bio-lab` | `planned` | Morphological phenotyping metrics and bio-lab operations-context readouts (`organoid-phenotyping`). |
| `robot_labor` | `needs` | `robotics-bay` | `declared_assumption` | Supervised robot tending for print-cycle monitoring and cartridge/plate handling (`BG-001..015` unresolved). |
| `power_and_water_utilities` | `needs` | `life-support` | `declared_assumption` | Shared electrical bus power and future wet-bench water utility allocation. |
| `evidence_desk` | `needs` | `medical-research` | `evidence_only` | Cross-study reproducible evidence cataloging and SHA-256 verification (`regen-workbench`). |

## Credits and boundaries

- Scientific reference context carried by the underlying workbench modules: Kolesky et al.
  (2016), DOI `10.1073/pnas.1521342113`; Grigoryan et al. (2019), DOI `10.1126/science.aav9750`;
  Gomez-Blanco et al. (2023), DOI `10.18063/ijb.730`; Mansouri & Leipzig (2021), DOI
  `10.1063/5.0048837`; Seymour et al. (2022), DOI `10.1088/1758-5090/ac4fb5`; Yeo et al.
  (2023), DOI `10.1088/1758-5090/ad0b3f`; Zhang et al. (2025), DOI `10.1016/j.actbio.2025.06.006`.
- Sibling portfolio context: `habitat-resource-sandbox`, `organoid-oxygen-lab`,
  `organoid-phenotyping`, `regen-workbench`, `humanoid-robotics`, and
  `open-construction-equipment` (concept anchors only; all `BG-001..015` human gates remain
  unresolved).
- `tests/settlement-contribution.test.js` pins the vendored scenario digest, canonical
  sorted-key serialization, estimator sensitivity, deterministic CLI bytes, schema invariants,
  and existing Krogh/slab oxygen handoff digests. Software checks verify deterministic math
  and formatting only, never scientific or physical validity.
