# Settlement Sim Intake (`experiments/settlement_runs/`)

This directory holds opt-in, simulation-only contribution bundles (`settlement-sim/contribution/1`) promoted from `living-settlement-sim` into `bioprinting-workbench`.

## Project Framing & Safety Boundaries

- This repository and `living-settlement-sim` are **personal hobby and learning projects** developed with **AI-assisted coding and analysis**.
- Promoted files under `experiments/settlement_runs/` are **simulation-only** (`simulation_only: true`, `physical_operation_authorized: false`, `manufacturing_release: false`, `human_review_required: true`) for human owner review.
- Contributions must preserve bioprinting honesty boundaries: `claimsTissueViability: false`, `claimsPrintability: false`, `biologicalMaterialPresent: false`, `clinicalOrSurgicalRelease: false`, and `publicationReviewStatus: "not-approved"`.
- Raw game saves (`living-settlement-sim/save/*`) and raw telemetry exports (`experiments/settlement_artifacts/`) are excluded from this directory.

## Validating Locally

```bash
node scripts/audit-settlement-run.mjs experiments/settlement_runs
npm test
npm run check
```
