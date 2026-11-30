# Cross-geometry oxygen comparison, inert custody receipt & chain utilities

Personal hobby and learning project developed with AI assistance. These utilities extend
the local interchange tooling without changing the existing slab exporter
(`src/oxygen-handoff.js`, `scripts/export-slab-handoff.mjs`), the Research Desk exchange
contract (`src/research-exchange.js`), or any biological/clinical claim boundary.

## 1. Cross-geometry oxygen handoff inspector & comparison

- **Module:** `src/oxygen-handoff-compare.js`
- **CLI:** `node scripts/compare-oxygen-handoffs.mjs LEFT.json RIGHT.json`
- **Output schema:** `bioprinting-workbench/oxygen-handoff-comparison/1`

Validates paired `synthetic-oxygen-profile/1` handoffs (`slab` from `bioprinting-workbench`
and `sphere` from `organoid-oxygen-lab`), checks monotonic normalized coordinates, finite
values, exact endpoint agreement, and non-calibration boundary flags, then integrates the
piecewise-linear normalized shape difference over `x / size_m in [0, 1]`:

- `knotCount` (distinct union knots across both normalized profiles)
- `maxAbsDiff` (L-infinity norm) and `maxAbsDiffAtNormalizedPosition`
- `meanAbsDiff` (exact piecewise-linear L1 integral, splitting linear zero crossings)
- `rmsDiff` (exact piecewise-linear L2 root-mean-square integral)

Every comparison record explicitly preserves non-equivalence and non-calibration flags:

- `geometriesEquivalent: false`
- `biologicallyCalibrated: false`
- `physicalEquivalenceClaimed: false`
- `boundaries: { geometriesEquivalent: false, biologicallyCalibrated: false, physicalEquivalenceClaimed: false, illustrativeOnly: true, notAPumpFlow: true, thresholdNotHypoxia: true }`

### Cross-check on paired slab and sphere fixtures

Comparing the canonical slab export of `tests/fixtures/oxygen-handoff/example-input.json`
(`ed74a28a42374f21110409dbcb07eafc1d1a3ff0161f8605f12506f18e8e454d`, 21 points) against
`organoid-oxygen-lab/examples/oxygen-handoff/handoff.json`
(`5a0fe1fa8a100a01849e23f80b26a4302b0302218876f3b85cb47b38947bad55`, 162 points) reproduces
`organoid-oxygen-lab`'s `compare-handoffs --integrate-shapes` piecewise-linear metrics:

- `knotCount`: `181`
- `maxAbsDiff`: `0.33238237294535855` at normalized position `0.12812500000000002`
- `meanAbsDiff` (L1 integral): `0.2537666277665982`
- `rmsDiff` (L2 integral): `0.2710556758960175`

## 2. Inert lab-logistics custody receipt exporter

- **Module:** `src/custody-receipt.js`
- **CLI:** `node scripts/export-custody-receipt.mjs ARTIFACT.json [--producer NAME] [--handoff-id ID]`
- **Output schema:** `bioprinting-workbench/inert-custody-receipt/1`

Accepts a validated `synthetic-oxygen-profile/1` or
`bioprinting-workbench/research-exchange/1` artifact, computes its canonical
`sorted-json-lf/1` byte length and SHA-256 digest, and emits a deterministic inert custody
manifest for downstream receipt-custody linkage (aligned with the *"inert simulation and
receipt custody only"* boundary in `humanoid-robotics/interfaces/portfolio-links.json`):

- `artifactSchema`, `artifactSha256`, `artifactBytes`, `canonicalization`
- Fixed inert flags (any non-inert override or mutation fails closed):
  - `carrierClass: "inert_simulation_record"`
  - `biologicalMaterialPresent: false`
  - `robotActuationAuthorized: false`
  - `clinicalOrSurgicalRelease: false`
  - `humanReviewRequired: true`
- `custodyCheckpoints`: `{ producer, handoffId, verificationMethod: "sha256" }`

These receipts attest canonical byte integrity for software records only. They never
authorize robot actuation, biological handling, clinical use, or surgical release.

## 3. Ordered custody chain manifest

- **Module:** `src/custody-chain.js`
- **CLI:** `node scripts/export-custody-chain.mjs RECEIPT1.json RECEIPT2.json [...]`
- **Output schema:** `bioprinting-workbench/custody-chain/1`

Links at least two validated `bioprinting-workbench/inert-custody-receipt/1` documents into an
ordered, hash-linked chain using the explicit CLI argument order. Each link stores its
`position`, the receipt's canonical `sorted-json-lf/1` bytes SHA-256 (`receiptSha256`), the
receipt `producer` and `handoffId`, and `previous_link_sha256` (the previous link's
canonical-bytes SHA-256, `null` for the first link). `chainHeadSha256` commits to the final
link, and `verifyCustodyChain` recomputes the linkage; when receipts are supplied it also
re-derives each receipt digest, and a broken link, a reordered chain, or a substituted receipt
reports `verified: false` rather than being silently trusted.

Chain-level flags mirror the inert custody flags (`carrierClass`, `biologicalMaterialPresent`,
`robotActuationAuthorized`, `clinicalOrSurgicalRelease`, `humanReviewRequired`) plus
`canonicalization` and `verificationMethod`. Building and validation fail closed on invalid
receipts, duplicate `handoffId` values, unknown keys, non-sequential positions, and broken hash
links. Receipt files are read with the same bounded, non-symlink rules as
`compare-oxygen-handoffs.mjs`.

These chains attest canonical byte integrity and ordering for software records only. They are
not an authorization for robot actuation, biological handling, clinical use, or surgical
release, and a chain hash is never a statement about any artifact's meaning.
