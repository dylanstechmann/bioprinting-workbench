# Settlement-007 operations, longevity & offline Research Exchange virtual-cell dry-run bundle (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All weekly bio-lab task hours,
> safety-class assignments, deep-space-ship in-silico transport boundary comparisons,
> eight `longevity_links` (`6` pending empirical `E1_in_vitro_or_correlative` + `2`
> `not_applicable_synthetic_or_curriculum` `in_silico_or_synthetic_only`; `0` `E4`), four
> `virtual_cell_tool_hooks` (`adapter_status: "offline_dry_run_fixture"`), and the
> `bioprinting-workbench/research-exchange/1` dry-run bundle documented here are synthetic,
> illustrative, and evidence-only, produced by an agent-run analysis and not personally
> performed or independently scientifically reviewed by the owner. No flight, clinical,
> therapeutic, tissue viability (`claimsTissueViability: false`), printability
> (`claimsPrintability: false`), biological calibration, sterility, wet-lab protocol, or
> physical fabrication/construction readiness is claimed. `BG-001..015` remain **UNRESOLVED**,
> `sustainability` remains **`not_assessed`**, `physical_flight_ready` remains **`false`**,
> and `habitability_assessed` remains **`false`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-007` Operations,
Physical Closure, Virtual-Cell Tool-Hook Catalog & Owner-S3 Adjudication scenario
(`settlement-operations-scenario/5`) as the **sole active repository** in zone `bio-lab`
(horizon: `week`, spanning 9 sites, 10 zones, and 14 active repositories, with 6 pruned
`settlement-004` repositories recorded read-only in `scenario.retired_repos`, primary
stationary-first tie-break policy `prefer_non_humanoid_stationary_first` with `standard`
retained for legacy comparison, strict live-dependency enforcement, non-overclaiming
`evidence_depth` checks, required `owner_review_status` on every `longevity_link`, and
fail-closed `virtual_cell_tool_hooks` validation strictly capped at
`in_silico_or_synthetic_only`).

Both the canonical scenario and the pure-stdlib Python contract module are vendored
byte-exact from `habitat-resource-sandbox`. All emitted JSON artifacts use canonical UTF-8 LF
formatting (2-space indent, recursively sorted keys, trailing LF — byte-identical to Python's
`json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Role | Path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Vendored scenario (`settlement-operations-scenario/5`) | `vendored_scenario_v7` | `examples/settlement-007/scenario.json` | 16908 | `c116fd948ed6bd31aa4b4f4145330ab20ae06b77cb656273a021050c145ab475` |
| Vendored contract validator/helpers | `vendored_settlement_007_contract` | `scripts/settlement_007_contract.py` | 107744 | `90c3245a41067833281c309ffb885be0e30c7be7a5256885f92b5f444c2f511e` |
| Operations contribution (`operations-contribution/5`) | `operations_contribution_v5` | `examples/settlement-007/operations-contribution.json` | 23795 | `3ebc9325933328c72ae1e951ef48adfa1c8b3f6e2818ebdb3f15ca36c7528a4d` |
| Research Exchange bundle (`bioprinting-workbench/research-exchange/1`) | `research_exchange_bundle_v1` | `examples/settlement-007/virtual-cell-exchange/bundle.json` | 14443 | `3cff6b67dd222241d83042abe0577b2b644e0b4b9e0526278742db9d190d838e` |
| LUNA dry-run fixture (`luna-spatial-request/1`) | `offline_dry_run_fixture` | `examples/settlement-007/virtual-cell-exchange/luna-vascularized-construct-3d.json` | 1702 | `bc9528ea1388e6b82c3cd742684bf6bc43d83fb6b664f288c0d75320cfcbbe04` |
| CellGemma dry-run fixture (`cellgemma-perturbation-request/1`) | `offline_dry_run_fixture` | `examples/settlement-007/virtual-cell-exchange/cellgemma-scaffold-stress-screen.json` | 1769 | `eda43a7a36c0223aaaed17245a484c9eec25532f2504aab3ad5604791cbbe900` |
| Arc State ST dry-run fixture (`arc-state-st-request/1`) | `offline_dry_run_fixture` | `examples/settlement-007/virtual-cell-exchange/arc-state-st-construct-niche.json` | 1788 | `63e6cbea8b1f114d336e81b8ded35334381a257cb643a319aec338622e83752b` |
| Arc Stack dry-run fixture (`arc-stack-request/1`) | `offline_dry_run_fixture` | `examples/settlement-007/virtual-cell-exchange/arc-stack-construct-context.json` | 2086 | `a61a6530e4cb9a3606aaea012ce0756ab4d439317cf8c518233616a3dcb46221` |

All prior `settlement-001` through `settlement-006` artifacts (`examples/settlement-001/*`
through `examples/settlement-006/*`, `src/settlement-*.js`, `scripts/settlement_004..006_contract.py`,
`scripts/emit-settlement-003..006.mjs`, `docs/settlement-004..006.md`), `fabrication-001` assets,
and `tests/fixtures/oxygen-handoff/*` remain untouched and byte-identical.

## Offline Research Exchange virtual-cell dry-run bundle (`bioprinting-workbench/research-exchange/1`)

`src/virtual-cell-exchange-bundle.js` (pure browser-safe ESM, zero `node:*` imports, `0`
`scanClaims` findings) constructs and self-verifies the offline Research Exchange bundle at
`examples/settlement-007/virtual-cell-exchange/bundle.json` alongside its four companion JSON
request fixtures. Every companion fixture is structurally validated both in-browser and
directly against `regen-workbench`'s live `regen vc validate` / `regen cellgemma validate`
schemas, and the outer bundle is cross-validated against both JS `src/research-exchange.js`
and Python `regen-workbench/tools/bioprint_exchange.py` (exact canonical bundle digest
`884fec7753c9083b7259a49e72b89139c614fb56da578ebdf618827a3e935bf1`, 4/4 artifact byte+SHA-256
verification matches, 0 import conflicts on empty state).

### Explicit epistemic and exchange boundaries

- `modelRuns[].status`: `"unsupported-foreign"` (retained as foreign metadata only; never executed in-browser and never overlaid onto Krogh-cylinder, oxygen-diffusion, or nozzle-shear physics solvers)
- `evidence[].sourceClass`: `"synthetic-fixture"`
- `evidence[].reviewState`: `"unreviewed"`
- `bundle.publicationReviewStatus`: `"not-approved"`
- `claimsTissueViability`: `false`
- `claimsPrintability`: `false`
- `claimsBiologicalCalibration`: `false`
- `claimsWetLabProtocol`: `false`
- `evidence_depth_cap`: `"in_silico_or_synthetic_only"`
- `wet_lab_validation_required`: `true`
- `clinical_or_therapeutic_authorized`: `false`

### Four `virtual_cell_tool_hooks` (`operations-contribution/5`)

| `hook_id` | `model_family` | Request Schema | `adapter_status` | `evidence_depth_cap` | `source_ref` |
| --- | --- | --- | --- | --- | --- |
| `bioprinting-workbench:vc-hook-arc-stack` | `arc-stack` | `arc-stack-request/1` | `offline_dry_run_fixture` | `in_silico_or_synthetic_only` | `examples/settlement-007/virtual-cell-exchange/arc-stack-construct-context.json` |
| `bioprinting-workbench:vc-hook-arc-state-st` | `arc-state-st` | `arc-state-st-request/1` | `offline_dry_run_fixture` | `in_silico_or_synthetic_only` | `examples/settlement-007/virtual-cell-exchange/arc-state-st-construct-niche.json` |
| `bioprinting-workbench:vc-hook-cellgemma` | `cellgemma` | `cellgemma-perturbation-request/1` | `offline_dry_run_fixture` | `in_silico_or_synthetic_only` | `examples/settlement-007/virtual-cell-exchange/cellgemma-scaffold-stress-screen.json` |
| `bioprinting-workbench:vc-hook-luna` | `luna` | `luna-spatial-request/1` | `offline_dry_run_fixture` | `in_silico_or_synthetic_only` | `examples/settlement-007/virtual-cell-exchange/luna-vascularized-construct-3d.json` |

None of these hooks elevate or count toward empirical `E1`–`E4` `longevity_links`.

## Retained `longevity_links` (`8` total: `6` pending empirical + `2` synthetic; `0` `E4`) and weekly tasks

`examples/settlement-007/operations-contribution.json` retains all 8 López-Otín et al. (2023)
`longevity_links` (`6` `E1_in_vitro_or_correlative` with `owner_review_status: "pending"`
covered by non-authorizing `examples/settlement-006/owner-s3-worksheet.json`, plus `2`
`in_silico_or_synthetic_only` with `owner_review_status: "not_applicable_synthetic_or_curriculum"`;
`0` `E4_human_or_lifespan`), all 4 weekly bio-lab tasks (`15` h/wk per enclosed crewed site
across 6 sites + `1.5` h/wk `S0_software_only` on `deep-space-ship`), `capabilities: []`, and
7 live active dependencies (`0` retired dependencies).

## CLI emission and verification

```sh
node scripts/emit-settlement-007.mjs \
  --out examples/settlement-007/operations-contribution.json \
  --bundle-dir examples/settlement-007/virtual-cell-exchange
node scripts/emit-settlement-007.mjs --check
python3 -B scripts/settlement_007_contract.py validate-scenario examples/settlement-007/scenario.json
python3 -B scripts/settlement_007_contract.py validate-contribution examples/settlement-007/operations-contribution.json --scenario examples/settlement-007/scenario.json --repo-root .
npm test && npm run check && node scripts/verify-release.mjs
```

## Credits and source boundaries

- Cross-portfolio contract source: `habitat-resource-sandbox` (`settlement-007`, `settlement-operations-scenario/5`, `operations-contribution/5`).
- Cross-language Research Exchange adapter and virtual-cell request validators: `regen-workbench` (`tools/bioprint_exchange.py`, `tools/regen_virtual_cells.py`, `tools/regen_cellgemma.py`).
- External model families referenced strictly as unexecuted offline dry-run request schemas (separate upstream license review required before any live weight download or run): LUNA (`mlbio-epfl/LUNA`), CellGemma (`google/cellgemma-e4b`), Arc State ST (`ArcInstitute/state`), Arc Stack (`ArcInstitute/stack`).
- Hallmarks taxonomy: López-Otín C et al. (2023), *Cell* 186(2):243–278, DOI `10.1016/j.cell.2022.11.001`.
- Vendored sphere fixture: `tests/fixtures/oxygen-handoff/organoid-sphere-handoff.json` (SHA-256 `5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55`).
