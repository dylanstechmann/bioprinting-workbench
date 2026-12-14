# Settlement-002 multi-site contribution (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All quantities, 7-site print-run
> schedules, gravity-settling and containment adjustments, zone interfaces, and Research Desk
> handoffs documented here are synthetic and illustrative, produced by an agent-run analysis
> and not personally performed or independently scientifically reviewed by the owner. No
> biological validation, tissue viability, sterility, transplant-readiness, clinical, or
> physical fabrication/construction readiness is claimed. `BG-001..015` remain **UNRESOLVED**,
> integrated `deep-space-ship` remains **deferred**, and `sustainability` remains
> **`not_assessed`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-002` comparative
multi-site scenario (`settlement-scenario/2`) under zone `bio-lab` (horizon: `30` synthetic
days, reference population: `24` residents across 7 modeled sites, with `deep-space-ship`
explicitly deferred). The canonical scenario is vendored byte-exact from
`habitat-resource-sandbox`, and both the `settlement-contribution/2` ledger and the
`settlement-desk-handoff/1` Research Desk handoff are exported in canonical UTF-8 LF JSON
(2-space indent, lexicographically sorted keys at every nested object level, trailing LF —
byte-identical to Python's `json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Role | Path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Vendored scenario (`settlement-scenario/2`) | `vendored_scenario_v2` | `examples/settlement-002/scenario.json` | 9129 | `6ea84242c01b3dfdb44ce62723e6de99651c0ccab531f7f120cfd0ea1b35e9ea` |
| Multi-site contribution (`settlement-contribution/2`) | `settlement_contribution_v2` | `examples/settlement-002/contribution.json` | 46459 | `99ec404b70c1f9d4aaa83522f1fc1fab930e322ff9ce7e3559a2e97ec8bf8d57` |
| Research Desk handoff (`settlement-desk-handoff/1`) | `settlement_desk_handoff` | `examples/settlement-002/desk-handoff.json` | 3445 | `fb164ff1811960b9cdee932cb393d420ad0e5445eaf37fc2c2923c3fa6cc28a0` |
| Prior single-site contribution (`settlement-contribution/1`) | `settlement_contribution_v1` | `examples/settlement-001/contribution.json` | 10026 | `386c15016ca5c5c75fc56021ab6cf10c99fe2c5b30675c04ccb9985c12bccbe8` |
| Krogh handoff fixture input | `krogh_handoff_input_fixture` | `tests/fixtures/oxygen-handoff/krogh-example-input.json` | 195 | `0c0a41dc07e82f78eac6d7b949e63e020bbcea0d69c4a1d8da2fa452fbe76945` |
| Slab handoff fixture input | `slab_handoff_input_fixture` | `tests/fixtures/oxygen-handoff/example-input.json` | 185 | `91b7634d48ef27c5f6edc6d6d84ee83176c112c6eb624931dd72811580423dea` |
| Organoid sphere comparison fixture | `organoid_sphere_comparison_fixture` | `tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json` | 16865 | `5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55` |

All `settlement-001` files (`examples/settlement-001/*`) and existing Krogh/slab oxygen handoff
pins (`3442` bytes / `4987c8a0...` and `1899` bytes / `ed74a28a...`) remain untouched and
byte-identical.

## CLI export and validation

Regenerate both canonical `settlement-002` artifacts from the repository root:

```sh
node scripts/export-settlement-002.mjs --out examples/settlement-002/contribution.json --desk-out examples/settlement-002/desk-handoff.json
```

Omitting both `--out` and `--desk-out` writes the canonical `settlement-contribution/2` JSON to
standard output. Optional `--scenario PATH` and `--krogh-input PATH` flags override the default
vendored scenario and Krogh fixture inputs.

Read-only validation against the multi-site hub validator in `habitat-resource-sandbox`:

```sh
python3 -B ../habitat-resource-sandbox/settlement_multisite.py validate-contribution examples/settlement-002/contribution.json
```

## 7-site microgravity/subsurface bio-lab batch & humanoid-tending scheduler

`src/settlement-multisite.js` adds a pure-ESM (zero `node:*` imports) 7-site scheduler
(`scheduleBioLabSite`, `scheduleAllBioLabSites`) layered directly over
`estimateDailyPrintRun` from `src/settlement-contribution.js`, preserving the exact
`evaluateVascularSupply` Krogh construct geometry (`20 × 20 × 10 mm`, `0.75` porous scaffold
fill, `r0 = 100 µm`, `R_crit = 268.201768 µm`, channel void fraction `0.139020`) and
`evaluateNozzleShear` laminar reference (`flowMm3PerS = 10 mm³/s`, `HYPOTHETICAL_DENSITY_KG_PER_M3 = 1000 kg/m³`) while introducing explicit, declared per-site gravity-settling, containment, and robot-tending schedule adjustments:

| `site_id` | Gravity (`g`) | Applicability | Prints/day | Purge / Travel | Containment & robot mode | Bioink `consumables_kg_per_day` (`derived`) | `electricity_kwh_per_day` (`declared_assumption`) | `crew_hours_per_day` (`declared_assumption`) | `robot_hours_per_day` (`declared_assumption`) |
| --- | ---: | --- | ---: | --- | --- | ---: | ---: | ---: | ---: |
| `earth-subsurface` | `1.0` | `applicable` | `6` | `0.25` / `2.0x` | Standard laminar hood + CO2 incubator; supervised humanoid bench tending | `0.023543` | `4.701548` | `2` | `1.284755` |
| `earth-underwater` | `1.0` | `limited_envelope` | `3` | `0.25` / `2.0x` | Compact subsea benchtop hood + mini-incubator; compact bench robot assist | `0.011771` | `3.474036` | `1.15` | `0.563902` |
| `mars-subsurface` | `0.38` | `limited_envelope` | `4` | `0.28` / `2.2x` | Pressurized Martian glovebox (reduced-g settling/degassing margin); glovebox pass-through | `0.016072` | `4.555473` | `1.7` | `1.013853` |
| `moon-subsurface` | `0.165` | `limited_envelope` | `4` | `0.30` / `2.4x` | Sealed dust-isolated lunar glovebox (stronger reduced-g margin); glovebox pass-through | `0.016323` | `4.626907` | `1.8` | `1.111511` |
| `orbital-station` | `0.0` | `limited_envelope` | `2` | `0.35` / `2.8x` | Sealed microgravity glovebox (scaffold/extrusion-only; zero-g bubble/meniscus boundary; anchored manipulator only) | `0.008475` | `3.867819` | `1.3` | `0.299004` |
| `satellite-platform` | `0.0` | `not_applicable` | `0` | n/a | Uncrewed eclipse-cycling platform — no bioprinting bench installed | `0` | `0` | `0` | `0` |
| `sky-island` | `1.0` | `limited_envelope` | `3` | `0.25` / `2.0x` | Compact high-altitude benchtop hood + insulated incubator; compact bench robot assist | `0.011771` | `3.714036` | `1.15` | `0.563902` |

Across **all 7 sites**, the remaining 5 canonical resources are never modeled and never imputed (`status: "not_assessed"`, `value: null`):
- `water_l_per_day`: no fluid washdown, sterilizer steam, or media water balance modeled (`docs/LAB_FABRICATION_CONTEXT.md`).
- `floor_area_m2`: equipment 3D artwork (`src/scene.js`, `assets/*.glb`) uses arbitrary scene units without physical room dimensions.
- `drone_flight_minutes_per_day`: indoor biofabrication bench does not model aerial drone flights.
- `oxygen_kg_per_day`: microscale slab/Krogh transport models are uncalibrated synthetic idealizations (`not_a_calibration: true`); room/incubator gas exchange is unmodeled.
- `food_kcal_per_day`: biofabrication research bench neither produces nor models caloric food supply or demand.

Single-use sterile plasticware (syringes, culture dishes, `0.22 µm` filters, gloves in `src/hardware-costs.js`) carries no unit masses and is never imputed into `consumables_kg_per_day`.

## Research Desk handoff (`settlement-desk-handoff/1`)

`examples/settlement-002/desk-handoff.json` packages the `tissue_model_research` handoff for
cross-portfolio Research Desk verification (`regen-workbench`):
- `schema`: `"settlement-desk-handoff/1"`
- `service_id`: `"tissue_model_research"`
- `synthetic`: `true`
- `scientific_review`: `"unrecorded_in_catalog"`
- `confirmatory_claim_allowed`: `false`
- `pinned_artifacts`: records real verified `bytes` and `sha256` digests for
  `examples/settlement-001/contribution.json`, `examples/settlement-002/contribution.json`,
  `examples/settlement-002/scenario.json`, `tests/fixtures/oxygen-handoff/example-input.json`,
  `tests/fixtures/oxygen-handoff/krogh-example-input.json`, and
  `tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json`.
- `open_gates`: mirrors the open authority and non-readiness gates from `contribution.json`.

Note: `docs/RESEARCH_EXCHANGE.md` is intentionally not edited here because it is one of the
repository's preserved work-in-progress files.

## Declared service links

| Service ID | Direction | Counterpart zone | Status | Purpose |
| --- | --- | --- | --- | --- |
| `tissue_model_research` | `provides` | `medical-research` | `derived` | 7-site synthetic bioprinting geometry, Krogh/slab `synthetic-oxygen-profile/1` handoffs, nozzle-shear checks, multi-site daily print-run schedules, and Research Desk handoffs (`settlement-desk-handoff/1`). |
| `oxygen_transport_modeling` | `needs` | `bio-lab` | `derived` | Spherical organoid diffusion-reaction comparison (`organoid-oxygen-lab`) against exported slab/Krogh handoffs (model-form comparison only). |
| `organoid_phenotype_readout` | `needs` | `bio-lab` | `planned` | Morphological phenotyping metrics and bio-lab operations-context readouts (`organoid-phenotyping`). |
| `robot_labor` | `needs` | `robotics-bay` | `declared_assumption` | Supervised humanoid/articulated robot tending across active crewed sites (0g bipedal exclusion on `orbital-station`; `BG-001..015` unresolved). |
| `power_and_water_utilities` | `needs` | `life-support` | `declared_assumption` | Shared electrical bus power across active sites and future wet-bench water utility allocation. |
| `evidence_desk` | `needs` | `medical-research` | `evidence_only` | Cross-study reproducible evidence cataloging and SHA-256 verification (`regen-workbench`) consuming `examples/settlement-002/desk-handoff.json`. |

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
- `tests/settlement-multisite.test.js` pins the vendored `settlement-002` scenario digest,
  the 7-site scheduler invariants, deterministic CLI replay and digests for both
  `contribution.json` and `desk-handoff.json`, negative schema validation, pure-ESM import
  hygiene, and byte-exact preservation of `settlement-001` and Krogh/slab handoff pins.
  Software checks verify deterministic math and formatting only, never scientific or physical
  validity.
