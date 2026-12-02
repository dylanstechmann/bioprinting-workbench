# Settlement-006 operations, longevity & owner-S3 adjudication (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All weekly lab task hours,
> safety-class assignments, deep-space-ship in-silico transport boundary comparisons,
> eight `longevity_links` with `evidence_depth` grades and `owner_review_status` annotations,
> the non-authorizing `owner-s3-adjudication-worksheet/1` packet, and exploratory Research Desk
> virtual-cell reference hooks documented here are synthetic, illustrative, and evidence-only,
> produced by an agent-run analysis and not personally performed or independently scientifically
> reviewed by the owner. No flight, clinical, therapeutic, tissue viability, printability,
> biological calibration, sterility, wet-lab protocol, or physical fabrication/construction
> readiness is claimed. `BG-001..015` remain **UNRESOLVED**, `sustainability` remains
> **`not_assessed`**, `physical_flight_ready` remains **`false`**, and `habitability_assessed`
> remains **`false`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-006` Operations,
Physical Closure & Owner-S3 Adjudication scenario (`settlement-operations-scenario/4`) as the
**sole active repository** in zone `bio-lab` (horizon: `week`, spanning 9 sites, 10 zones, and
14 active repositories, with 6 pruned `settlement-004` repositories recorded read-only in
`scenario.retired_repos`, primary stationary-first tie-break policy
`prefer_non_humanoid_stationary_first` with `standard` retained for legacy comparison, strict
live-dependency enforcement, non-overclaiming `evidence_depth` checks, required
`owner_review_status` on every `longevity_link`, and fail-closed
`owner-s3-adjudication-worksheet/1` verification). Both the canonical scenario and the
pure-stdlib Python contract module are vendored byte-exact from `habitat-resource-sandbox`,
and both `examples/settlement-006/operations-contribution.json` (`operations-contribution/4`)
and `examples/settlement-006/owner-s3-worksheet.json` (`owner-s3-adjudication-worksheet/1`)
are emitted in canonical UTF-8 LF JSON (2-space indent, lexicographically sorted keys at every
nested object level, trailing LF — byte-identical to Python's
`json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Role | Path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Vendored scenario (`settlement-operations-scenario/4`) | `vendored_scenario_v6` | `examples/settlement-006/scenario.json` | 16069 | `ede4fbba0218b1fc2a05c4cf329e0730f952c81094161a45395d13ed16e92ff8` |
| Vendored contract validator/helpers | `vendored_settlement_006_contract` | `scripts/settlement_006_contract.py` | 96957 | `334ecabac318a5b1de02e80c9c0de48862f680bea3ca8269428d02e5cadc6aca` |
| Operations contribution (`operations-contribution/4`) | `operations_contribution_v4` | `examples/settlement-006/operations-contribution.json` | 20157 | `21646091b21da90bd5cfd967de0f3eda677fc0d25ccf429b0c4538911bcacf13` |
| Non-authorizing Owner-S3 worksheet (`owner-s3-adjudication-worksheet/1`) | `owner_s3_worksheet_v1` | `examples/settlement-006/owner-s3-worksheet.json` | 31132 | `03f3e00ed9461f7cc34075f50127b41bb845c790e1f5739acf1fa540df7e8310` |

All prior `settlement-001` through `settlement-005` artifacts (`examples/settlement-001/*`
through `examples/settlement-005/*`, `src/settlement-004.js`, `src/settlement-005.js`,
`scripts/settlement_004_contract.py`, `scripts/settlement_005_contract.py`), `fabrication-001`
assets, `docs/LAB_FABRICATION_CONTEXT.md`, and `tests/fixtures/oxygen-handoff/*` remain
untouched and byte-identical.

## Key `settlement-006` changes in `bioprinting-workbench`

### 1. Clean separation of synthetic oxygen diffusion vs. empirical NAD+ literature

In `settlement-005`, `bioprinting-workbench:oxygen-diffusion-and-nad-boundary` combined a
synthetic cross-geometry oxygen-transport comparison with the abstract-only `nad-review-2026`
caveat under a single `in_silico_or_synthetic_only` link. In `settlement-006`, that link is
cleanly split into two distinct `mitochondrial_dysfunction` links so empirical literature can
never hide behind a synthetic `not_applicable_synthetic_or_curriculum` status:

1. `bioprinting-workbench:oxygen-diffusion-cross-geometry-boundary` —
   `approach: "in_vitro_models"`, `evidence_level: "in_silico_model"`,
   `evidence_depth: "in_silico_or_synthetic_only"`,
   `owner_review_status: "not_applicable_synthetic_or_curriculum"`,
   `source_ref: "src/oxygen-handoff-compare.js"` (vendored sphere fixture SHA-256
   `5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55`; purely synthetic transport
   arithmetic with `geometriesEquivalent=false`, `biologicallyCalibrated=false`,
   `thresholdNotHypoxia=true`).
2. `bioprinting-workbench:nad-precursor-translation-limits` —
   `approach: "pharmacological"`, `evidence_level: "literature_evidence_only"`,
   `evidence_depth: "E1_in_vitro_or_correlative"`,
   `owner_review_status: "pending"`,
   `source_ref: "src/geroscience-evidence.js"` (citing `nad-review-2026`, DOI
   `10.2174/0113895575469704260805105227`, `PMID 42669985`, claim `nad-precursor-limits`,
   verbatim abstract audit in `docs/geroscience-evidence-audit.json`).

### 2. Eight `longevity_links` (`6` pending empirical + `2` synthetic; `0` `E4`)

Mapped under the López-Otín et al. (2023) twelve-hallmark taxonomy
(`doi:10.1016/j.cell.2022.11.001`), `examples/settlement-006/operations-contribution.json`
carries 8 `longevity_links` (`6` empirical `E1_in_vitro_or_correlative` links with
`owner_review_status: "pending"`, `2` purely synthetic `in_silico_or_synthetic_only` links
with `owner_review_status: "not_applicable_synthetic_or_curriculum"`, and `0`
`E4_human_or_lifespan` claims):

| `link_id` | Hallmark | Approach | `evidence_level` | `evidence_depth` | `owner_review_status` | `source_ref` |
| --- | --- | --- | --- | --- | --- | --- |
| `bioprinting-workbench:culture-senescence-and-senolytic-limits` | `cellular_senescence` | `in_vitro_models` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/cell-evidence.js` |
| `bioprinting-workbench:hpsc-genomic-instability-selection-audit` | `genomic_instability` | `in_vitro_models` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/genome-restore.js` |
| `bioprinting-workbench:krogh-slab-vascular-diffusion-model` | `stem_cell_exhaustion` | `tissue_engineering` | `in_silico_model` | `in_silico_or_synthetic_only` | `not_applicable_synthetic_or_curriculum` | `src/vascular-supply.js` |
| `bioprinting-workbench:methylation-clock-and-reprogramming-limits` | `epigenetic_alterations` | `in_vitro_models` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/aging-evidence.js` |
| `bioprinting-workbench:mtor-rapamycin-mouse-boundary` | `deregulated_nutrient_sensing` | `pharmacological` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/geroscience-evidence.js` |
| `bioprinting-workbench:nad-precursor-translation-limits` | `mitochondrial_dysfunction` | `pharmacological` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `src/geroscience-evidence.js` |
| `bioprinting-workbench:oxygen-diffusion-cross-geometry-boundary` | `mitochondrial_dysfunction` | `in_vitro_models` | `in_silico_model` | `in_silico_or_synthetic_only` | `not_applicable_synthetic_or_curriculum` | `src/oxygen-handoff-compare.js` |
| `bioprinting-workbench:vascular-diffusion-construct-literature` | `stem_cell_exhaustion` | `tissue_engineering` | `literature_evidence_only` | `E1_in_vitro_or_correlative` | `pending` | `docs/VASCULAR_SUPPLY.md` |

### 3. Non-authorizing Owner-S3 adjudication worksheet (`owner-s3-adjudication-worksheet/1`)

`examples/settlement-006/owner-s3-worksheet.json` prepares all **6** `pending` empirical links
for personal owner adjudication with strict fail-closed anti-rubber-stamp controls
(`authorizing: false`, `human_adjudication_required: true`, `agent_self_sign_forbidden: true`,
and every link leaving `proposed_owner_decision: null`, `reviewer_identity: null`,
`review_date_utc: null`, and `full_text_checked: false`). Every link carries falsification
criteria, explicit claim limits, citations/identifiers, and exact SHA-256 + byte-length
receipt pins binding all 6 empirical longevity-link `docs/*-audit.json` files on disk:

| Pinned Audit File | Bytes | SHA-256 | Backed Pending Link(s) |
| --- | ---: | --- | --- |
| `docs/aging-evidence-audit.json` | 4925 | `739965af62fc1c01c24995138db78e799c94b40069be06de6b711408e3f61cb1` | `methylation-clock-and-reprogramming-limits` |
| `docs/cell-evidence-audit.json` | 31802 | `b01c82bfd35f91c1797a0cd1958eacdd78bb2f45589876547756e7288f853c79` | `culture-senescence-and-senolytic-limits`, `methylation-clock-and-reprogramming-limits`, `hpsc-genomic-instability-selection-audit` |
| `docs/genome-restore-audit.json` | 8351 | `9fb6d3da75fd3a371470bf6dbca959e21b9b0835430bf40d7e4facfadc85ee25` | `hpsc-genomic-instability-selection-audit` |
| `docs/geroscience-evidence-audit.json` | 4357 | `944bac33b5569fef0af649e110d56ea0d6ec80a1951cd247c678f9e95eacb0b6` | `mtor-rapamycin-mouse-boundary`, `nad-precursor-translation-limits`, `culture-senescence-and-senolytic-limits`, `methylation-clock-and-reprogramming-limits` |
| `docs/method-recipes-audit.json` | 23250 | `795977a38e5b45e321778c25e5c10190f4b17db1546f11bf21db7c44b6c767cc` | `hpsc-genomic-instability-selection-audit` |
| `docs/vascular-supply-audit.json` | 6884 | `af9717dc6e68f5c2d91ee0bbdea88956921535b7126fe023b5ec8a022c49d6e3` | `vascular-diffusion-construct-literature` |

### 4. Exploratory virtual-cell & spatial-prior Research Exchange hooks (`in_silico_or_synthetic_only`)

`src/settlement-006.js` exports a pure-data, `scanClaims`-clean reference table
(`VIRTUAL_CELL_RESEARCH_EXCHANGE_HOOKS` / `getVirtualCellResearchExchangeHooks()`) documenting
how external computational tools interact with the local Research Desk contract
(`bioprinting-workbench/research-exchange/1`) strictly as `unsupported-foreign` metadata with
`publicationReviewStatus: "not-approved"`, `evidenceDepth: "in_silico_or_synthetic_only"`,
`claimsTissueViability: false`, and `claimsPrintability: false`:

- **`LUNA (EPFL MLBio)`** — 2D/3D spatial tissue architecture reconstruction priors for
  exploratory construct-layout hypotheses exchanged via Research Desk bundles.
- **`CellGemma`** — exploratory single-cell and transcriptomic perturbation representation
  screening.
- **`Arc State ST/SE`** — exploratory single-cell perturbation state-transition (ST) and
  state-embedding (SE) screening.
- **`Arc Stack`** — exploratory stacked multi-context virtual-cell perturbation screening.

The offline browser workbench never runs these models, never alters its Krogh-cylinder,
oxygen-diffusion, or nozzle-shear calculations from foreign model outputs, and makes **zero
claim of tissue viability, cell-fate fidelity, vascular patency, or printability**.

## Weekly bio-lab task demand (`declared_assumption`)

`src/settlement-006.js` is a pure browser-safe ESM module (zero `node:*` imports, zero
`require()`) carrying forward the 4 synthetic weekly bio-lab tasks (`15` hours/week per
enclosed crewed site across 6 sites: `6` h/wk `S3_crew_judgement_only` + `9` h/wk
`S1_supervised_low_risk`; `1.5` h/wk `S0_software_only` on `deep-space-ship`; `capabilities: []`;
7 active dependencies, 0 retired dependencies):

| `task_id` | Sites | Required skills | Safety class | Hours/week | Hallmarks | `source_ref` |
| --- | --- | --- | --- | ---: | --- | --- |
| `bioprinting-workbench:bioink-handling` | 6 enclosed habitats | `sterile_technique` | `S3_crew_judgement_only` | `6` | `stem_cell_exhaustion` | `src/procedure.js` |
| `bioprinting-workbench:deep-space-krogh-slab-transport-comparison` | `deep-space-ship` | `data_review_evidence` | `S0_software_only` | `1.5` | `stem_cell_exhaustion` | `src/vascular-supply.js` |
| `bioprinting-workbench:printed-construct-imaging` | 6 enclosed habitats | `instrument_operation` | `S1_supervised_low_risk` | `4` | `stem_cell_exhaustion` | `docs/LAB_FABRICATION_CONTEXT.md` |
| `bioprinting-workbench:printer-prep-nozzle-cleaning` | 6 enclosed habitats | `fine_manipulation_bench` | `S1_supervised_low_risk` | `5` | `stem_cell_exhaustion` | `src/settlement-multisite.js` |

## CLI emission and validation

```sh
node scripts/emit-settlement-006.mjs \
  --out examples/settlement-006/operations-contribution.json \
  --worksheet-out examples/settlement-006/owner-s3-worksheet.json
node scripts/emit-settlement-006.mjs --check
python3 -B scripts/settlement_006_contract.py validate-scenario examples/settlement-006/scenario.json
python3 -B scripts/settlement_006_contract.py validate-contribution examples/settlement-006/operations-contribution.json --scenario examples/settlement-006/scenario.json --repo-root .
python3 -B scripts/settlement_006_contract.py validate-worksheet examples/settlement-006/owner-s3-worksheet.json --repo-root .
npm test && npm run check && node scripts/verify-release.mjs
```

## Credits and primary source identifiers

- López-Otín C et al. (2023), *Cell* 186(2):243–278, DOI `10.1016/j.cell.2022.11.001` (PMID 36599349).
- Vascular supply open-access sources (`docs/vascular-supply-audit.json`):
  - Mansouri M, Leipzig ND (2021), DOI `10.1063/5.0048837` (PMC10903443).
  - Seymour AJ et al. (2022), DOI `10.1088/1758-5090/ac4fb5` (PMC8988885).
  - Yeo M et al. (2023), DOI `10.1088/1758-5090/ad0b3f` (PMC10658349).
  - Zhang IW et al. (2025), DOI `10.1016/j.actbio.2025.06.006` (PMC12277018).
- Cell-culture senescence, genomic instability & mosaicism open-access sources
  (`docs/cell-evidence-audit.json`, `docs/genome-restore-audit.json`,
  `docs/method-recipes-audit.json`):
  - Sturm G et al. (2019), DOI `10.1080/15592294.2019.1626651` (PMC6691995; `docs/cell-evidence-audit.json`).
  - Merkle FT et al. (2017), DOI `10.1038/nature22312` (PMC5427175; `docs/cell-evidence-audit.json`).
  - Halliwell JA et al. (2020), DOI `10.1016/j.stemcr.2020.04.004` (PMC7355123; `docs/cell-evidence-audit.json`, `docs/method-recipes-audit.json`).
  - Kurashima K et al. (2024), *EMBO Reports*, DOI `10.1038/s44319-024-00207-5` (PMC11387781; `docs/method-recipes-audit.json`).
  - Waldvogel SM, Posey JE, Goodell MA (2024), DOI `10.1038/s41576-024-00715-z` (PMC11408116; `docs/genome-restore-audit.json`).
- Abstract-only geroscience & aging readings (`docs/aging-evidence-audit.json`,
  `docs/geroscience-evidence-audit.json`, species-separated, pending human full-text verification):
  - `senolytic-review-2026` (2026), DOI `10.1080/14728222.2026.2738910` (PMID 42775553).
  - Harrison DE et al. (2009), DOI `10.1038/nature08221` (PMID 19587680).
  - Horvath S (2013), DOI `10.1186/gb-2013-14-10-r115` (PMID 24138928).
  - Ocampo A et al. (2016), DOI `10.1016/j.cell.2016.11.052` (PMID 27984723).
  - `nad-review-2026` (2026), DOI `10.2174/0113895575469704260805105227` (PMID 42669985).
- Vendored sphere fixture: `tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json`
  (SHA-256 `5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55`).
- Cross-portfolio contract source: `habitat-resource-sandbox` (`settlement-006`).
