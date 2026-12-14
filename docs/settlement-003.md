# Settlement-003 operations & longevity contribution (`bioprinting-workbench` / `bio-lab`)

> **AI-assisted personal hobby and learning artifact.** All weekly lab task hours,
> safety-class assignments, and Krogh/slab longevity links documented here are synthetic,
> illustrative, and evidence-only, produced by an agent-run analysis and not personally
> performed or independently scientifically reviewed by the owner. No biological calibration,
> sterility, wet-lab protocol, clinical, or physical fabrication/construction readiness is
> claimed. `BG-001..015` remain **UNRESOLVED**, `sustainability` remains **`not_assessed`**,
> and `deep-space-ship` remains **`exploratory_deferred`**.

## Provenance and pinned artifacts

This repository participates in the cross-portfolio synthetic `settlement-003` Operations &
Longevity scenario (`settlement-operations-scenario/1`) under zone `bio-lab` (horizon:
`week`, extending `settlement-002` to 9 sites across 15 repositories). Both the canonical
scenario and the pure-stdlib Python validator are vendored byte-exact from
`habitat-resource-sandbox`, and `examples/settlement-003/operations-contribution.json`
(`operations-contribution/1`) is emitted in canonical UTF-8 LF JSON (2-space indent,
lexicographically sorted keys at every nested object level, trailing LF — byte-identical to
Python's `json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`).

| Artifact | Role | Path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Vendored scenario (`settlement-operations-scenario/1`) | `vendored_scenario_v3` | `examples/settlement-003/scenario.json` | 11221 | `c5ec0463af9f6ed752ff8cb39713ca837bd8c80b98f7d0114fa46f3c4c8219c6` |
| Vendored validator/helpers | `vendored_operations_validator` | `scripts/settlement_operations.py` | 43666 | `fb45a5010c0db2917913efa9fc7dfab8d63b81b9a0612ff7718751b9122ec402` |
| Operations contribution (`operations-contribution/1`) | `operations_contribution_v1` | `examples/settlement-003/operations-contribution.json` | 6788 | `7ec00e5b8aa71ea841ccf9a5a3af36826acfda330647cc3767c98521609d07e5` |

All prior `settlement-001` (`examples/settlement-001/*`), `settlement-002`
(`examples/settlement-002/*`), and `fabrication-001` (`assets/fabrication-readiness.json`
and all 5 bench GLBs) artifacts remain untouched and byte-identical.

## CLI emission and validation

Regenerate the canonical `settlement-003` contribution from the repository root:

```sh
npm run emit-settlement-003
```

Or run the emitter directly (omitting `--out` writes canonical JSON to standard output;
optional `--scenario PATH` overrides the vendored scenario input):

```sh
node scripts/emit-settlement-003.mjs --out examples/settlement-003/operations-contribution.json
```

Validate with the vendored Python contract validator (checks exact schema, declared
vocabularies, scenario SHA-256, `bioprinting-workbench:` ID prefixing, and on-disk
`source_ref` existence):

```sh
python3 -B scripts/settlement_operations.py validate-contribution examples/settlement-003/operations-contribution.json --scenario examples/settlement-003/scenario.json --repo-root .
```

## Weekly bio-lab task demand (`declared_assumption`)

`src/settlement-operations.js` is a pure browser-safe ESM module (zero `node:*` imports)
that defines three synthetic weekly bio-lab tasks across the 6 crewed habitat bio-lab sites
(`earth-subsurface`, `earth-underwater`, `mars-subsurface`, `moon-subsurface`,
`orbital-station`, `sky-island`; excluding uncrewed `satellite-platform`, open-air
`earth-surface-rural-florida`, and `exploratory_deferred` `deep-space-ship`). This
repository declares no performer capacities (`capabilities: []`).

| `task_id` | Required skills | Safety class | Hours/week | Hallmarks | `source_ref` |
| --- | --- | --- | ---: | --- | --- |
| `bioprinting-workbench:bioink-handling` | `sterile_technique` | `S3_crew_judgement_only` | `6` | `stem_cell_exhaustion` | `src/procedure.js` |
| `bioprinting-workbench:printed-construct-imaging` | `instrument_operation` | `S1_supervised_low_risk` | `4` | `stem_cell_exhaustion` | `docs/LAB_FABRICATION_CONTEXT.md` |
| `bioprinting-workbench:printer-prep-nozzle-cleaning` | `fine_manipulation_bench` | `S1_supervised_low_risk` | `5` | `stem_cell_exhaustion` | `src/settlement-multisite.js` |

Total illustrative weekly demand per crewed bio-lab site is `15` hours/week (`6` hours/week
strictly crew-only at `S3_crew_judgement_only`, plus `9` hours/week at
`S1_supervised_low_risk` eligible for supervised benchtop assistance once human gates are
resolved).

## Longevity links (Krogh/slab modeling and literature context only)

Both links are scoped strictly to `approach: "tissue_engineering"` and
`hallmarks: ["stem_cell_exhaustion"]` under the López-Otín et al. (2023) twelve-hallmark
taxonomy (`doi:10.1016/j.cell.2022.11.001`), representing synthetic transport/geometry
arithmetic and open-access diffusion-limit literature context only:

| `link_id` | Evidence level | Scope | `source_ref` |
| --- | --- | --- | --- |
| `bioprinting-workbench:krogh-slab-vascular-diffusion-model` | `in_silico_model` | Synthetic Krogh-cylinder, 1D/3D slab oxygen diffusion, construct filament geometry, and laminar capillary nozzle-shear models (not biologically calibrated). | `src/vascular-supply.js` |
| `bioprinting-workbench:vascular-diffusion-construct-literature` | `literature_evidence_only` | Cited open-access literature context on the 100–200 µm diffusion teaching band and 100–300 µm extrusion vs. 10–50 µm capillary resolution gap (evidence-only). | `docs/VASCULAR_SUPPLY.md` |

## Credits and boundaries

- Scientific reference context carried by the linked workbench modules: López-Otín et al.
  (2023), DOI `10.1016/j.cell.2022.11.001`; Kolesky et al. (2016), DOI
  `10.1073/pnas.1521342113`; Grigoryan et al. (2019), DOI `10.1126/science.aav9750`;
  Mansouri & Leipzig (2021), DOI `10.1063/5.0048837`; Seymour et al. (2022), DOI
  `10.1088/1758-5090/ac4fb5`; Yeo et al. (2023), DOI `10.1088/1758-5090/ad0b3f`;
  Gomez-Blanco et al. (2023), DOI `10.18063/ijb.730`.
- Cross-portfolio contract source: `habitat-resource-sandbox` (`settlement-003`).
- `tests/settlement-operations.test.js` verifies vendored scenario/validator SHA-256 pins,
  deterministic CLI replay, Python validator and canonical-byte parity, negative schema
  checks, pure-ESM import hygiene, and clean `scanClaims` output. Software checks verify
  deterministic formatting and contract compliance only, never biological or physical
  validity.
