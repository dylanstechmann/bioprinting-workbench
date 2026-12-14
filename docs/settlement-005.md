# Settlement-005 operations & longevity contribution (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All weekly lab task hours,
> safety-class assignments, deep-space-ship in-silico transport boundary comparisons, and
> seven `longevity_links` with `evidence_depth` grades and `owner_review_status` annotations
> documented here are synthetic, illustrative, and evidence-only, produced by an agent-run
> analysis and not personally performed or independently scientifically reviewed by the owner.
> No flight, clinical, therapeutic, biological calibration, sterility, wet-lab protocol, or
> physical fabrication/construction readiness is claimed. `BG-001..015` remain **UNRESOLVED**,
> `sustainability` remains **`not_assessed`**, `physical_flight_ready` remains **`false`**,
> and `habitability_assessed` remains **`false`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-005` Operations &
Longevity scenario (`settlement-operations-scenario/3`) as the **sole active repository** in
zone `bio-lab` (horizon: `week`, spanning 9 sites, 10 zones, and 14 active repositories, with
6 pruned `settlement-004` repositories recorded read-only in `scenario.retired_repos`, strict
live-dependency enforcement, non-overclaiming `evidence_depth` checks, and required
`owner_review_status` on every `longevity_link`). Both the canonical scenario and the
pure-stdlib Python contract module are vendored byte-exact from `habitat-resource-sandbox`,
and `examples/settlement-005/operations-contribution.json` (`operations-contribution/3`) is
emitted in canonical UTF-8 LF JSON (2-space indent, lexicographically sorted keys at every
nested object level, trailing LF — byte-identical to Python's
`json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Role | Path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Vendored scenario (`settlement-operations-scenario/3`) | `vendored_scenario_v5` | `examples/settlement-005/scenario.json` | 15581 | `0be359efe13d7fd471f9e825d8a384507638dda0080895e984ff94ad61611217` |
| Vendored contract validator/helpers | `vendored_settlement_005_contract` | `scripts/settlement_005_contract.py` | 66976 | `e7835fac2ac0c7d4af753f0c92c229546ca0ee2c5e6a015a1b4ac8db3dfd5607` |
| Operations contribution (`operations-contribution/3`) | `operations_contribution_v3` | `examples/settlement-005/operations-contribution.json` | 17176 | `3a05b63776d5ecf0c8b6ac76df8a7cb5bcb30d34d5d14088a010e1435fdd6279` |

All prior `settlement-001` (`examples/settlement-001/*`), `settlement-002`
(`examples/settlement-002/*`), `settlement-003` (`examples/settlement-003/*`,
`scripts/settlement_operations.py`), `settlement-004` (`examples/settlement-004/*`,
`src/settlement-004.js`, `scripts/settlement_004_contract.py`), `fabrication-001`
(`assets/fabrication-readiness.json` and all 5 bench GLBs), `docs/LAB_FABRICATION_CONTEXT.md`,
and `tests/fixtures/oxygen-handoff/*` artifacts remain untouched and byte-identical.

## Sole active `bio-lab` repository & retired dependencies

Between `settlement-004` and `settlement-005`, three former `bio-lab` sibling repositories
(`open-perfusion-rig`, `organoid-oxygen-lab`, and `organoid-phenotyping`) and three
`medical-research` repositories (`regen-benchmark-kit`, `senescence-module-score`, and
`senolytic-likeness-screen`) were pruned and recorded read-only in `scenario.retired_repos`.
In `settlement-005`:

- **Retired dependencies removed:** `open-perfusion-rig`, `organoid-oxygen-lab`, and
  `organoid-phenotyping` are dropped completely from `dependencies`.
- **Self-contained local artifacts:** cross-geometry oxygen comparison
  (`src/oxygen-handoff-compare.js`) runs offline against the self-contained vendored sphere
  fixture `tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json` (SHA-256
  `5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55`), inert SHA-256 custody
  receipts live in `src/custody-receipt.js` (`carrierClass="inert_simulation_record"`,
  `biologicalMaterialPresent=false`, `robotActuationAuthorized=false`,
  `clinicalOrSurgicalRelease=false`, `humanReviewRequired=true`), and the
  `open-construction-equipment` BUNKER-01 bench bridge remains link-only in
  `docs/LAB_FABRICATION_CONTEXT.md`.
- **Active dependencies only (7):** `artificial-womb-models`, `base-editing-evidence`,
  `habitat-resource-sandbox`, `humanoid-robotics`, `open-construction-equipment`,
  `regen-workbench`, and `uniStemCourseSimulators`.

## CLI emission and validation

Regenerate the canonical `settlement-005` contribution from the repository root (omitting
`--out` writes canonical JSON to standard output; optional `--scenario PATH` overrides the
vendored scenario input):

```sh
node scripts/emit-settlement-005.mjs --out examples/settlement-005/operations-contribution.json
```

Validate both the vendored scenario and emitted contribution with the vendored Python contract
validator (checks exact `settlement-operations-scenario/3` and `operations-contribution/3`
schemas, `retired_repos` hygiene, live-only dependencies, non-overclaiming `evidence_depth`
invariants, required `owner_review_status`, scenario SHA-256, `bioprinting-workbench:` ID
prefixing, and on-disk `source_ref` existence):

```sh
python3 -B scripts/settlement_005_contract.py validate-scenario examples/settlement-005/scenario.json
python3 -B scripts/settlement_005_contract.py validate-contribution examples/settlement-005/operations-contribution.json --scenario examples/settlement-005/scenario.json --repo-root .
```

## Weekly bio-lab task demand (`declared_assumption`)

`src/settlement-005.js` is a pure browser-safe ESM module (zero `node:*` imports, zero
`require()`) that carries forward the three synthetic weekly bio-lab tasks across the 6
enclosed crewed habitat sites (`earth-subsurface`, `earth-underwater`, `mars-subsurface`,
`moon-subsurface`, `orbital-station`, `sky-island`) plus one software-only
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

## Longevity links, `evidence_depth`, and `owner_review_status`

All seven links are mapped under the López-Otín et al. (2023) twelve-hallmark taxonomy
(`doi:10.1016/j.cell.2022.11.001`), preserving the two `stem_cell_exhaustion` links from
`settlement-004` and adding five repo-audited links grounded directly in existing evidence
and transport modules (`src/cell-evidence.js`, `src/geroscience-evidence.js`,
`src/aging-evidence.js`, `src/oxygen-handoff-compare.js`, and `src/genome-restore.js`).
Every empirical `E1_in_vitro_or_correlative` link is marked `owner_review_status: "pending"`
because all source readings in this workbench are agent-run and not independently reviewed
by the owner; the two purely synthetic in-silico model links use
`owner_review_status: "not_applicable_synthetic_or_curriculum"`.

| `link_id` | Hallmark | Approach | `evidence_level` | `evidence_depth` | `owner_review_status` | `source_ref` |
| --- | --- | --- | --- | --- | --- | --- |
| `bioprinting-workbench:culture-senescence-and-senolytic-limits` | `cellular_senescence` | `in_vitro_models` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/cell-evidence.js` |
| `bioprinting-workbench:hpsc-genomic-instability-selection-audit` | `genomic_instability` | `in_vitro_models` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/genome-restore.js` |
| `bioprinting-workbench:krogh-slab-vascular-diffusion-model` | `stem_cell_exhaustion` | `tissue_engineering` | `in_silico_model` | `in_silico_or_synthetic_only` | `not_applicable_synthetic_or_curriculum` | `src/vascular-supply.js` |
| `bioprinting-workbench:methylation-clock-and-reprogramming-limits` | `epigenetic_alterations` | `in_vitro_models` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/aging-evidence.js` |
| `bioprinting-workbench:mtor-rapamycin-mouse-boundary` | `deregulated_nutrient_sensing` | `pharmacological` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/geroscience-evidence.js` |
| `bioprinting-workbench:oxygen-diffusion-and-nad-boundary` | `mitochondrial_dysfunction` | `in_vitro_models` | `in_silico_model` | `in_silico_or_synthetic_only` | `not_applicable_synthetic_or_curriculum` | `src/oxygen-handoff-compare.js` |
| `bioprinting-workbench:vascular-diffusion-construct-literature` | `stem_cell_exhaustion` | `tissue_engineering` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `docs/VASCULAR_SUPPLY.md` |

## Credits and boundaries

- Four open-access vascular diffusion-limit sources cataloged in `docs/VASCULAR_SUPPLY.md`
  and `src/vascular-supply.js`:
  - Mansouri M, Leipzig ND (2021), *Biophys Rev (Melville)* 2(2):021305, DOI
    `10.1063/5.0048837` (PMC10903443).
  - Seymour AJ et al. (2022), *Biofabrication* 14(2):022001, DOI
    `10.1088/1758-5090/ac4fb5` (PMC8988885).
  - Yeo M et al. (2023), *Biofabrication* 16(1):012003, DOI
    `10.1088/1758-5090/ad0b3f` (PMC10658349).
  - Zhang IW et al. (2025), *Acta Biomater* 201:283–296, DOI
    `10.1016/j.actbio.2025.06.006` (PMC12277018).
- Primary-text open-access cell-culture senescence, genomic-instability, and somatic
  mosaicism sources cataloged in `src/cell-evidence.js` and `src/genome-restore.js`:
  - Sturm G et al. (2019), *Epigenetics*, DOI `10.1080/15592294.2019.1626651` (PMC6691995) —
    replicative senescence plateau and accelerated DNA methylation in cultured human
    fibroblasts.
  - Merkle FT et al. (2017), *Nature*, DOI `10.1038/nature22312` (PMC5427175) — recurrent
    dominant-negative *TP53* mutation expansion across cultured hPSC passages.
  - Halliwell JA et al. (2020), *Stem Cell Reports*, DOI `10.1016/j.stemcr.2020.04.004`
    (PMC7355123) — nucleoside supplementation reducing culture replication-stress markers
    without reversing existing mutations or guaranteeing graft safety.
  - Kurashima K et al. (2024), *EMBO J*, DOI `10.1038/s44319-024-00207-5` (PMC11387781) —
    adverse mouse ES fork-acceleration miscoordination and single-line human iPSC nuance.
  - Waldvogel SM, Posey JE, Goodell MA (2024), *Nat Rev Genet* 25(10):698–714, DOI
    `10.1038/s41576-024-00715-z` (PMC11408116) — post-zygotic clonal somatic mosaicism
    (showing no single original genome exists to restore; periodic write-back stays
    `theory-only`).
- Agent-run abstract-only geroscience and aging sources cataloged in `src/aging-evidence.js`
  and `src/geroscience-evidence.js` (species-separated; never upgraded to human outcomes):
  - López-Otín C et al. (2023), *Cell* 186(2):243–278, DOI `10.1016/j.cell.2022.11.001`
    (PMID 36599349).
  - `senolytic-review-2026` (2026), DOI `10.1080/14728222.2026.2738910` (PMID 42775553) —
    senolytic translation limits in cancer-treatment senescence (abstract-only reading).
  - Harrison DE et al. (2009), *Nature*, DOI `10.1038/nature08221` (PMID 19587680) —
    late-life rapamycin lifespan extension in genetically heterogeneous mice (mouse-only
    scope, abstract-only reading).
  - Horvath S (2013), *Genome Biol* 14(10):R115, DOI `10.1186/gb-2013-14-10-r115`
    (PMID 24138928) — multi-tissue DNA methylation age predictor (correlational readout;
    epigenetic clocks do not demonstrate functional rejuvenation; abstract-only reading).
  - Ocampo A et al. (2016), *Cell*, DOI `10.1016/j.cell.2016.11.052` (PMID 27984723) —
    mouse-only cyclic OSKM partial reprogramming while full reprogramming erases cell
    identity (abstract-only reading).
  - `nad-review-2026` (2026), DOI `10.2174/0113895575469704260805105227` (PMID 42669985) —
    NAD+ human-translation caveats including pharmacokinetic instability and tissue-specific
    bioavailability (abstract-only reading).
- Cross-portfolio contract source: `habitat-resource-sandbox` (`settlement-005`).
- `tests/settlement-005.test.js` verifies vendored scenario/contract SHA-256 pins,
  deterministic CLI replay, Python validator and canonical-byte parity, active-only
  dependency hygiene, self-contained sphere-fixture pin, all seven `longevity_links` and
  `owner_review_status` fields, negative schema and non-overclaiming invariant checks,
  pure-ESM import hygiene, zero host-path leakage, and clean `scanText` / `scanClaims`
  output. Software checks verify deterministic formatting and contract compliance only,
  never biological or physical validity.
