# Settlement-004 operations & longevity contribution (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All weekly lab task hours,
> safety-class assignments, deep-space-ship in-silico transport boundary comparisons, and
> Krogh/slab longevity links with `evidence_depth` grades documented here are synthetic,
> illustrative, and evidence-only, produced by an agent-run analysis and not personally
> performed or independently scientifically reviewed by the owner. No flight, clinical,
> biological calibration, sterility, wet-lab protocol, or physical fabrication/construction
> readiness is claimed. `BG-001..015` remain **UNRESOLVED**, `sustainability` remains
> **`not_assessed`**, `physical_flight_ready` remains **`false`**, and
> `habitability_assessed` remains **`false`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-004` Operations &
Longevity scenario (`settlement-operations-scenario/2`) under zone `bio-lab` (horizon:
`week`, extending `settlement-003` across 9 sites and 20 repositories, upgrading
`deep-space-ship` to `comparative_transit_ledger` via 5/5 synthetic physical ledgers in
`habitat-resource-sandbox`, and adding structured `evidence_depth` grading on longevity
links). Both the canonical scenario and the pure-stdlib Python contract module are vendored
byte-exact from `habitat-resource-sandbox`, and
`examples/settlement-004/operations-contribution.json` (`operations-contribution/2`) is
emitted in canonical UTF-8 LF JSON (2-space indent, lexicographically sorted keys at every
nested object level, trailing LF — byte-identical to Python's
`json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Role | Path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Vendored scenario (`settlement-operations-scenario/2`) | `vendored_scenario_v4` | `examples/settlement-004/scenario.json` | 12094 | `a6294aebab8d506ac3039c3cfb3256060952581cf8ce54d9908264246b12846b` |
| Vendored contract validator/helpers | `vendored_settlement_004_contract` | `scripts/settlement_004_contract.py` | 47100 | `79caca0e4e5c874382bf08ba822a8ce6b73cd934e2cd99ef1244705afa416a47` |
| Operations contribution (`operations-contribution/2`) | `operations_contribution_v2` | `examples/settlement-004/operations-contribution.json` | 8418 | `76a7f0e6177c09dc2836f7e80bd625c30d96d904169a1e1099d46e72603484a2` |

All prior `settlement-001` (`examples/settlement-001/*`), `settlement-002`
(`examples/settlement-002/*`), `settlement-003` (`examples/settlement-003/*`,
`scripts/settlement_operations.py`), and `fabrication-001`
(`assets/fabrication-readiness.json` and all 5 bench GLBs) artifacts remain untouched and
byte-identical.

## CLI emission and validation

Regenerate the canonical `settlement-004` contribution from the repository root:

```sh
npm run emit-settlement-004
```

Or run the emitter directly (omitting `--out` writes canonical JSON to standard output;
optional `--scenario PATH` overrides the vendored scenario input):

```sh
node scripts/emit-settlement-004.mjs --out examples/settlement-004/operations-contribution.json
```

Validate with the vendored Python contract validator (checks exact schema, declared
vocabularies including `evidence_depth_grades`, scenario SHA-256, `bioprinting-workbench:`
ID prefixing, and on-disk `source_ref` existence):

```sh
python3 -B scripts/settlement_004_contract.py validate-contribution examples/settlement-004/operations-contribution.json --scenario examples/settlement-004/scenario.json --repo-root .
```

## Weekly bio-lab task demand (`declared_assumption`)

`src/settlement-004.js` is a pure browser-safe ESM module (zero `node:*` imports) that
carries forward the three synthetic weekly bio-lab tasks across the 6 enclosed crewed
habitat sites (`earth-subsurface`, `earth-underwater`, `mars-subsurface`,
`moon-subsurface`, `orbital-station`, `sky-island`) and adds one software-only
(`S0_software_only`) `deep-space-ship` microgravity Krogh-cylinder (`src/vascular-supply.js`)
and 1D slab (`src/oxygen.js`, `src/oxygen-handoff.js`) / 3D box (`src/oxygen3d.js`)
oxygen-transport boundary-comparison run. Uncrewed `satellite-platform` and open-air
`earth-surface-rural-florida` remain excluded, and no wet-lab printing or flight fabrication
is scheduled on `deep-space-ship`. This repository declares no performer capacities
(`capabilities: []`).

| `task_id` | Sites | Required skills | Safety class | Hours/week | Hallmarks | `source_ref` |
| --- | --- | --- | --- | ---: | --- | --- |
| `bioprinting-workbench:bioink-handling` | 6 enclosed habitats | `sterile_technique` | `S3_crew_judgement_only` | `6` | `stem_cell_exhaustion` | `src/procedure.js` |
| `bioprinting-workbench:deep-space-krogh-slab-transport-comparison` | `deep-space-ship` | `data_review_evidence` | `S0_software_only` | `1.5` | `stem_cell_exhaustion` | `src/vascular-supply.js` |
| `bioprinting-workbench:printed-construct-imaging` | 6 enclosed habitats | `instrument_operation` | `S1_supervised_low_risk` | `4` | `stem_cell_exhaustion` | `docs/LAB_FABRICATION_CONTEXT.md` |
| `bioprinting-workbench:printer-prep-nozzle-cleaning` | 6 enclosed habitats | `fine_manipulation_bench` | `S1_supervised_low_risk` | `5` | `stem_cell_exhaustion` | `src/settlement-multisite.js` |

Total illustrative weekly demand per enclosed crewed bio-lab site remains `15` hours/week
(`6` hours/week strictly crew-only at `S3_crew_judgement_only`, plus `9` hours/week at
`S1_supervised_low_risk` eligible for supervised benchtop assistance once human gates are
resolved). On `deep-space-ship`, total illustrative demand is `1.5` hours/week strictly at
`S0_software_only` (in-silico boundary comparison only, with `physical_flight_ready=false`
and `habitability_assessed=false`).

## Longevity links and `evidence_depth` grading

Both links are scoped strictly to `approach: "tissue_engineering"` and
`hallmarks: ["stem_cell_exhaustion"]` under the López-Otín et al. (2023) twelve-hallmark
taxonomy (`doi:10.1016/j.cell.2022.11.001`), adding explicit `evidence_depth` grades for
`operations-contribution/2`:

| `link_id` | `evidence_level` | `evidence_depth` | Scope | `source_ref` |
| --- | --- | --- | --- | --- |
| `bioprinting-workbench:krogh-slab-vascular-diffusion-model` | `in_silico_model` | `in_silico_or_synthetic_only` | Synthetic Krogh-cylinder (`src/vascular-supply.js`), 1D slab (`src/oxygen.js`, `src/oxygen-handoff.js`), and 3D box (`src/oxygen3d.js`) oxygen diffusion, construct filament geometry, and laminar capillary nozzle-shear (`src/nozzle-shear.js`) models (not biologically calibrated). | `src/vascular-supply.js` |
| `bioprinting-workbench:vascular-diffusion-construct-literature` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | Cited open-access literature context from four fetched sources (Mansouri & Leipzig 2021; Seymour et al. 2022; Yeo et al. 2023; Zhang et al. 2025) on the 100–200 µm diffusion teaching band and 100–300 µm extrusion vs. 10–50 µm capillary resolution gap (evidence-only). | `docs/VASCULAR_SUPPLY.md` |

## Credits and boundaries

- Four open-access vascular diffusion-limit sources cataloged in `docs/VASCULAR_SUPPLY.md`
  and `src/vascular-supply.js`:
  - Mansouri M, Leipzig ND (2021), *Biophys Rev (Melville)* 2(2):021305, DOI
    `10.1063/5.0048837` (PMC10903443) — Fickian constitutive basis and avascular
    necrotic-core transport modeling context.
  - Seymour AJ et al. (2022), *Biofabrication* 14(2):022001, DOI
    `10.1088/1758-5090/ac4fb5` (PMC8988885) — printed resolution gap (100–300 µm extrusion
    channels vs. 10–50 µm capillaries) and in-vivo functional vascular network requirements.
  - Yeo M et al. (2023), *Biofabrication* 16(1):012003, DOI
    `10.1088/1758-5090/ad0b3f` (PMC10658349) — 100–200 µm diffusion teaching band anchor and
    anastomosis mechanism uncertainty.
  - Zhang IW et al. (2025), *Acta Biomater* 201:283–296, DOI
    `10.1016/j.actbio.2025.06.006` (PMC12277018) — second independent 100–200 µm diffusion
    teaching band anchor and mesoscale patterned-void perfusion demonstration.
- Additional scientific reference context carried by the workbench and scenario taxonomy:
  López-Otín et al. (2023), DOI `10.1016/j.cell.2022.11.001`; Kolesky et al. (2016), DOI
  `10.1073/pnas.1521342113`; Grigoryan et al. (2019), DOI `10.1126/science.aav9750`;
  Gomez-Blanco et al. (2023), DOI `10.18063/ijb.730`.
- Cross-portfolio contract source: `habitat-resource-sandbox` (`settlement-004`).
- `tests/settlement-004.test.js` verifies vendored scenario/contract SHA-256 pins,
  deterministic CLI replay, Python validator and canonical-byte parity, negative schema
  checks (including `evidence_depth` and `comparative_transit_ledger` rules), pure-ESM
  import hygiene, and clean `scanText` / `scanClaims` output. Software checks verify
  deterministic formatting and contract compliance only, never biological or physical
  validity.
