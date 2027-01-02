# Change log

Personal hobby and learning project, AI-assisted. Agent-run software/source checks are
not biological validation or independent scientific review.

## Local 0.29.0-dev — Compare with Real Experiments (2027-01-02)

- **Real-unit context beside every dimensionless control (`src/unit-bridge.js`, `src/unit-bridge-ui.js`, `index.html`, `src/instrument.css`)**: added 5 physical presets (`hypothetical-krogh-default` plus 4 sourced primary-literature presets; manual edits downgrade `parameterOrigin` to `hypothetical-controls`) with live origin badges, bidirectional `L`/`density`/`OCR` ↔ `q` conversion, explicit non-silent apply button for the 1D slab slider, real-unit `Vmax`/density/`L²/D` readout beside `#oxygen3d-demand`, and explicitly labeled `hypothetical teaching scale` context hints beside all Studio sliders and the Ohm's-law 3-branch resistance network.
- **Transient (time-dependent) oxygen depletion & pre-perfusion window (`src/transient-oxygen.js`, `src/transient-oxygen3d.js`, `src/transient-oxygen-ui.js`, `src/analysis-worker.js`, `src/analysis-client.js`)**: added interactive 1D implicit Crank–Nicolson / Backward-Euler transient PDE panel (`slab-1d-symmetric`, `slab-1d-one-sided`, `cylinder-1d-radial`; Michaelis–Menten & zero-order with Rannacher startup, positivity-preserving stiff zero-order fallback, pre-allocated buffers, and convergence telemetry), sealed analytical pre-perfusion countdown always displaying the `13.0 s` Krogh teaching reference alongside the active preset and active printing workflow's O₂ coupling, zero-clip time and spatial profile SVGs, and an opt-in dedicated-worker coarse `n = 9` 3D transient box parity check (`|c_transient(T) - c_steady_PCG| <= 1e-6`, coarse cap `resolution <= 17`, `numSteps <= 400`).
- **Pre-registered 3-experiment comparison panel & calibration error ranges (`src/experiment-evidence.js`, `src/oxygen-axisymmetric2d.js`, `src/experiment-benchmarks.js`, `src/experiment-benchmarks-ui.js`, `docs/experiment-evidence-audit.json`, `src/calibration.js`, `src/calibration3d.js`, `src/app.js`, `src/analysis-ui.js`)**: added dedicated-worker lazily cached pre-registered comparisons (`16` primary checks: `11` hits, `5` misses, plus Carroll ablation & `Km` sweep) for SWIFT 2019 (independent out-of-sample test: anoxia hits, primary calcein-AM rim misses honestly displayed), Carroll 2021 (1D slab & 2D recessed-bed 3/3 hits, naive bathed ablation 2/3 misses, plus `Km` sensitivity sweep disclosing Table 1's `63 µmol/mm³` typo and anchoring to open-access Li et al. 2014 `7.41 µM`), and Magliaro 2019 (pixel-digitized CC-BY Fig. 3 curves with `5.0M` Table 2 hit, `0.5M`/`1.0M` misses explained via the parabolic maximum principle, and `5.0M` naive 10× linear counterfactual miss `0.268`); added 95% Student-t intervals (plus unified `n = 257` GPU grid discretization error in 3D, `fitRun` provenance metadata, `fit.q < 0` guards, and physical `Vmax` ranges) to 1D and 3D calibration readouts.
- **Outside-tool `SimVascular/svVascularize` (`svv 0.0.58`) comparison & SHA-256 gate (`scripts/colab/run_svvascularize_benchmark.py`, `src/external-vascular-benchmark.js`, `assets/gpu-studies/svvascularize-benchmark.json`, `src/gpu-studies-ui.js`, `scripts/check-gpu-studies.mjs`)**: added `32,954`-byte SHA-256-gated Colab benchmark (single-inlet/single-outlet stub boundary isolation preventing scaled interior vessels from breaching `x = ±2 mm`, `1.14 CU` initial + `~0.89 CU` shared-VM boundary-fix regen on Tesla T4; 7th check in `gpu-studies:check`) and a 5th full-width GPU Studies card comparing connected 8- and 14-terminal-pair arterial–venous forests (raw and equal-volume scaled to `3.20 mm³` / `250 µL/min`, Y-aligned heatmap orientation, concurrent abortable load, non-percolating guards, and dashed anastomosis styling) against Track 3.2 topologies on `64³` and `128³` advective O₂ PDE solves.
- **Separate printing workflows in Studio UI & 3D scene (`src/printing-workflows.js`, `src/scene.js`, `src/app.js`)**: separated `Scaffold-first seeding` (empty printed scaffold in Stage 2 → outer/top surface seeding in Stage 3) from `Cell-laden bioink printing` (cells visibly deposited along filaments during Stage 2 with continuous Stage 2→3→4 transitions, dirty-checked `InstancedMesh` updates, direct nozzle-shear and pre-perfusion O₂ warnings, and session-local `/13` reset on scenario import), while keeping `assets/model-provenance.json` (26 files), `examples/settlement-006/owner-s3-worksheet.json` (12 files), and `SCENARIO_SCHEMA /13` byte-identical.

## Local 0.28.0-dev — advective perfusion GPU studies ("make flow matter") & label hygiene (2026-12-29)

- **Step 1 label/caveat & CI hygiene (PR #8, `0c50fe8`)**: corrected v0.27 UI/doc labels and flow-pinning caveats, fixed `getFlowDrive=0` zero-drive handling, archived stale `implementation_plan.md` into `PLANNING_ARCHIVES`, added `scripts/colab/*.py` to CI `py_compile`, added `#gpu-studies-section` to `scripts/browser-smoke-measurement.cjs`, and extended `verify:release` timeout.
- **Advective perfusion rebuild without `lumen_pin` (`scripts/colab/perfusion_specs.py`, `scripts/colab/cpu_perfusion_ref.py`, `scripts/colab/run_pde_convergence.py`, `assets/gpu-studies/pde-convergence-atlas.json`, `95,571 B`)**: replaced artificial channel oxygen pinning with 2nd-order Van Albada TVD-Upwind advection + diffusion + Michaelis–Menten transport sourced from seven opened NIH PMC papers (`4.0 mm` cube, BMSCs `40M/mL`, chondrocytes `40M/mL`, HepG2 `5M/mL`), exact laminar Poiseuille profiles for straight and dual-sheet (`X`+`Y`) layouts, 3D MAC incompressible Stokes flow for branching and gyroid channels inside watertight gel, mixed-precision defect correction with `O(log₂ n)` 3D Parallel Cyclic Reduction preconditioning, mandatory 7-point numerical verification (Poiseuille `1.26%`, Krogh `0.28%`, fast-flow `0.19 pp`, max sweep flux conservation `5.32e-9`, `48³` GPU↔CPU NumPy parity `4.44e-16`, `192³`/`256³` grid checks `0.00–1.24 pp`, min flow swing `8.03 pp` > max grid diff), measured collagen permeability sensitivity (`-4.76 pp` sealed), steady Navier–Stokes inertial check (`Re=12`, `+4.99%` ΔP / `-0.01 pp` O₂), and live pure-JS `16³` perfused verification (`scripts/verify-perfused-small.mjs`) wired into `npm run gpu-studies:check` (6/6).
- **Fair equal-volume, equal-flow pruned vascular topologies (`scripts/colab/run_vascular_adjoint.py`, `assets/gpu-studies/vascular-topologies.json`, `37,924 B`)**: constrained all six `validateFlowNetwork`-compatible topologies to the same `4.0 mm` cube, `3.20 mm³` (`5.0%`) total lumen volume, `250 µL/min` flow, and `10.0 dyn/cm²` (`1.0 Pa`) physical wall-shear cap; added low-flow edge pruning (`dense-grid-pruned-topology`: `93 → 52` edges, sealed PDE starvation `91.70% → 50.22%`; `gyroid-tpms-channel-graph`: `57 → 29` edges, `0.00%` bathed starvation) and scored all six final networks with the `64³` 3D Stokes + TVD2 advective PDE solver.
- **Per-ink pressure-driven Monte Carlo atlas (`scripts/colab/run_montecarlo_phase.py`, `assets/gpu-studies/monte-carlo-phase-atlas.json`, `47,957 B`)**: scaled to `1,512,000` classified GPU evaluations (`3.12s` on Tesla T4; JS parity `<= 4.99e-15`) with separate maps for the published Cellink power-law fit (`0/63` high-shear, `32/63` non-laminar at extrapolated high pressure/wide tips) and hypothetical `4.0 Pa·s` Newtonian ink (`4/63` high-shear, `0/63` non-laminar) across nozzle diameter × dispensing pressure (`12.7 mm` tip), `5M–100M cells/mL`, and `5% / 10% / 20%` starvation thresholds, raising `MONOTONIC_FLOORS.gpuMonteCarloDraws` in `scripts/check-scope-integrity.mjs` to `1512000`.
- **Browser UI & static invariants (`src/gpu-studies.js`, `src/gpu-studies-ui.js`, `src/instrument.css`, `scripts/check-gpu-studies.mjs`, `tests/gpu-studies*.test.js`)**: added interactive flow-rate slider (`0–1000 µL/min`), `bathed` vs. `sealed` outer-wall toggle, SVG starved-vs-flow curve with `always-full` and `avascular` references, channel-cut heatmaps with explicit lumen outlines and grid-error badges, fair pruned topology inspector, and per-ink / density / threshold Monte Carlo controls while keeping `assets/model-provenance.json` (7 core evaluators), `SCENARIO_SCHEMA /13`, zero backend/external requests, and `196,953 / 262,144` bytes total manifest budget intact.

## Local 0.27.0-dev — offline Colab GPU physics studies & static browser integration (2026-12-28)

- **Offline Colab GPU compute scripts (`scripts/colab/*.py`, `scripts/colab/export-js-parity-baseline.mjs`)**: authored self-contained PyTorch GPU study scripts for Track 3.1 (float64 `n = 9..257` `box-oxygen` convergence + `128³` coupled Darcy-Brinkman perfusion & nonlinear Michaelis-Menten O₂ PDE atlas), Track 3.2 (differentiable adjoint vascular-channel topology optimization across 6 `validateFlowNetwork`-compatible topologies `<= 64` nodes / `<= 128` edges), Track 3.3 (`126,000`-draw stochastic GPU Monte Carlo shear × Krogh × doubling phase envelope), and Track 3.4 (`1,000`-solve GPU 3D O₂ surrogate distillation into a `< 100 KiB` $O_h$-symmetric Chebyshev + boundary-preserving residual MLP).
- **Manifest, Live Parity Gate & Docs** (`assets/gpu-studies/*.json`, `scripts/check-gpu-studies.mjs`, `scripts/verify-release.mjs`): imported all four compact JSON outputs (`<= 256 KiB` combined) with SHA-256 manifest verification, mandatory synthetic/non-clinical honesty flags, live Node parity against `solveOxygen3D`/`solveFlowNetwork`/`evaluateNozzleShear`/`evaluateVascularSupply`/`evaluateRelativeDivision`, and pure-JS surrogate error-envelope assertions wired into `npm run verify:release` and `npm run gpu-studies:check`.
- **Automated Anti-Narrowing & Multi-Model Audit Gate (`scripts/check-scope-integrity.mjs`, `docs/MODEL_AUDIT_PROTOCOL.md`, `AGENTS.md`, `tests/scope-integrity.test.js`)**: added `npm run scope:check` (wired into `npm run verify:release` and CI) enforcing monotonic content floors across all 9 evidence catalogs, sensitive/speculative module byte floors, unhidden UI panel mounts in `index.html`, empty `scan-claims.mjs` `ALLOWLIST`, zero unauthorized test `.skip`/`.only` directives, and `--since <git-ref>` diff-audit JSON output for cross-model auditing.
- **Pure-ESM browser integration (`src/gpu-studies.js`, `src/gpu-surrogate.js`, `src/gpu-studies-ui.js`, `src/convergence-study-ui.js`, `src/app.js`, `index.html`, `src/instrument.css`)**: added the read-only `n = 257` GPU ground-truth convergence reference strip beside live `9/17/33` convergence studies and an accessible `textContent`-only Offline GPU Reference Studies panel featuring the `128³` coupled heatmap selector, live `solveFlowNetwork()` topology comparator + optional 3D `flow-network` overlay preview, keyboard-accessible Monte Carlo phase-envelope grid, and opt-in pure-JS GPU Surrogate vs. Live Coarse PCG side-by-side difference viewer (preserving live PCG as default, `0` `node:*` imports in `src/`, `0` external requests, `SCENARIO_SCHEMA /13`, and unchanged `assets/model-provenance.json`).

## Local 0.26.0-dev — interactive engineering & research explorer (2026-12-26)

- **Interactive Bioprinting Tradeoff Explorer (`src/tradeoff-explorer.js`, `src/tradeoff-explorer-ui.js`)**: added side-by-side 2D SVG exploration maps in the Models workspace for idealized laminar capillary wall shear (nozzle diameter × flow, cited shear bands, Reynolds laminar ceiling) and idealized Krogh oxygen supply (channel radius × consumption, 100–200 µm teaching band context). Point previews stay local and read-only without mutating scenario controls or coupling the models.
- **Interactive 3D Construct Layer Scrub & Cut-Plane Field Readout (`src/layer-cut-readout.js`, `src/layer-cut-readout-ui.js`, `src/scientific-views.js`, `src/scene.js`)**: upgraded the presentation construct view to render illustrative alternating filaments matching current spacing and layer count with layer-by-layer scrubbing, synced the 3D `box-oxygen-slice` overlay and a live numeric + SVG mini-profile readout to the active cut-plane position for `box-oxygen-slice` and `slab-profile`, while keeping canonical scenario bytes invariant.
- **Interactive 13-Node Research Program DAG & Searchable Evidence Ledger (`src/research-program-graph.js`, `src/research-program-graph-ui.js`, `src/evidence-ledger.js`, `src/evidence-ledger-ui.js`)**: rendered the 13-node `BUILD`/`STACK`/`INFER` dependency graph as a keyboard-accessible SVG DAG with upstream/downstream highlighting, stack evidence floor, first-order inferences, and linked Tissue Atlas jumps; added a client-side filterable/searchable Evidence & Citation Ledger across all nine authored evidence catalogs using `textContent`-only DOM rendering.
- **Synthetic Scenario Preset Gallery & Keyboard Shortcuts Drawer (`src/scenario-presets.js`, `src/scenario-presets-ui.js`, `src/shortcuts-drawer-ui.js`)**: added five explicitly synthetic teaching presets validated through canonical schema `/13` roundtrip, plus an accessible native `<dialog>` keyboard shortcuts reference drawer (`?` toggle) and non-editable-focus-guarded camera, timeline, tab, and presentation shortcuts.
- **Expanded Citation Metadata Verification (`scripts/check-citation-ledger.mjs`, `scripts/verify-release.mjs`)**: added a 21-invariant scripted citation-ledger consistency verifier checking DOIs, HTTPS URLs, full-text licenses, locators, shipped audit JSON parity, and cross-catalog references across all authored catalogs, wired into `npm run verify:release` and `npm run citations:check`.

## Local 0.25.0-dev — `/review-team` security, runtime & CI hardening wave (2026-12-26)

- **Settlement intake & claims scanner security**: hardened `FORBIDDEN_TRUE_FLAGS` to reject any non-`false` value (matching JSON Schema), enforced byte-size/depth/cycle guards and `SettlementIntakeError`-wrapped UTF-8 decoding in `src/settlement-intake.js`, rejected unexpected `schema.*.json` files and extra positional CLI arguments in `scripts/audit-settlement-run.mjs`, pointed `npm run audit:settlement-intake` at `experiments/settlement_runs`, bounded `scan-claims.mjs` lookbehind negation at sentence/line/tag delimiters, failed closed when `0` files are scanned, shared `PLANNING_ARCHIVES` as a single constant across `scan-claims.mjs` and `verify-release.mjs`, and switched `tests/scan-claims.test.js` to `fileURLToPath`.
- **Cockpit, drafts, exploration & lifecycle correctness**: prevented native vs imported `modelRun` ID collisions across `app.js`, `research-cockpit-ui.js`, and `research-selection.js`; guarded `pagehide` on `event.persisted` (bfcache-safe); fixed mid-sweep `#sweep-model` cancel deadlock; invalidated stale Cockpit downloads in `syncDrafts`, serialized concurrent `#cockpit-export` clicks, cleared stale `pending` previews on apply failure, and synced `workspace` in `setState`; blocked query generation for unsaved drafts and disabled `#draft-authorshipCreatedBy` when editing existing cards; switched `nozzle-shear` `settings.viscosityPas` sweeps to `hypothetical-constant` with status disclosure, enforced odd `points` for `slab-oxygen` and positive `densityKgPerM3` in `domain-models.js`, surfaced comparison truncation and differing `baseInputs`, unified convergence artifact serialization, tightened strict UTC calendar instant checks across `measurement-provenance.js`, `model-provenance.js`, and `convergence-study.js`, and fixed off-laboratory `#view-label`/`aria-pressed`, descendant-hash scrolling, cross-section cleanup, `#calibration-file` reset, spurious `vascular-supply-ui` `onStateChange()`, and redundant overlay cut-plane traverses.
- **CI, Pages workflow & docs**: scoped `pages: write` / `id-token: write` to `deploy` only, added job timeouts, and SHA-pinned all actions in `.github/workflows/pages-allowlist.yml`; deduplicated `verify:release` checks in `.github/workflows/measurement-checks.yml`; hardened `browser-smoke-measurement.cjs` timeouts/server shutdown; synced Pages workflow and Wave 4 merge documentation.

## Local 0.25.0-dev — full-scope remediation, release-gate hardening & m11 intake (merged in PR #4, `e0868a5`)

- **3D presentation, overlays, camera & WebGL fallback**: restored visible `'laboratory'`-scale 3D
  overlays elevated clear of the bioprinter's transmissive glass door with non-coplanar `DoubleSide`
  field layers, connected solved `flow-network` branch arches, and matching laboratory cut-plane
  bounds; applied active cut planes after overlay/scale updates; surfaced unavailable-field reasons
  for `box-oxygen-slice` and disabled-channel `flow-network`; preserved presentation camera framing
  across resizes and `[data-camera]` clicks and accurate `#filaments` off-laboratory scale; stopped
  mutating shared glass material; unified `#view-label`; disabled `#magnify-construct` and
  `#presentation-*` with clear notices when WebGL is unavailable.
- **UI controller lifecycles & teardown**: added `dispose()` to `vascular-supply-ui`, removed listener
  leaks in `analysis-ui`, `scientific-view-ui`, `research-cockpit-ui`, and `model-exploration-ui`,
  reverted all three 3D oxygen inputs on validation errors, revoked superseded Blob URLs in
  `convergence-study-ui`, prevented mount duplication on re-init across all 9 affected controllers, and
  wired `pagehide` teardown in `src/app.js`.
- **Research library UX, SVG layout & routing**: displayed validation errors on the active card without
  optimistic `"proposed"` status (including dedicated `#genome-restore-status` on Card 13); fixed the
  `acceleration-theory` checkbox-uncheck trap; added Card 5 local status feedback (`#comparison-status`)
  and cleared stale method status; surfaced implant-only, regraft-only, and organ-schedule calculations;
  unified `.excluded-lever` styling including atlas aspiration entries; fixed unknown-hash and
  descendant-hash routing; closed the missing `</article>` tag in `index.html` Models grid; fixed SVG
  clipping and label overlaps in `#hardware-cost-chart`, `#nozzle-chart` (plus `blur` error preservation),
  and `#vascular-cross-sections`.
- **Exploration, cockpit, drafts & data integrity**: synchronized `#sweep-axis` / `#sweep-axis2`,
  removed `'sweep'` from `flow-resistance`, rejected empty/trailing sweep values and non-integer values
  on integer axes, fixed 2-axis slope summary, allowed comparing runs with differing `baseInputs`;
  preserved cockpit previews/artifacts/downloads/native selections across draft syncs and checkbox
  toggles, showed native runs when zero hypotheses exist, handled `id: null` foreign runs safely,
  reset `#cockpit-artifacts` value; cleared stale draft `editBaseline` on ID change, labelled
  alternative inputs, set `type="button"`; fixed `periodic-write-back` `claimCount` (`4 -> 5`) with
  validator enforcement, validated `tissue-atlas` `relatedIds` against real program/application IDs,
  enforced strict UTC calendar dates in `run-records`, and unified timestamps in `slab-measurement`.
- **Release gate, claims scanner, Blender isolation, harnesses, CI & `m11` intake**: removed the
  whole-file `index.html` claims allowlist trap and extended claims scanning to `index.html`,
  `README.md`, and public non-archive `docs/*.md`; added `perfusion-pump` (`Pump_`) to static and live
  Blender isolation checks with real broken-fixture negative tests; removed the duplicate pump evidence
  test; added the 4 omitted catalog validators and pump evidence path to `verify-release`; excluded
  non-browser CLI/portfolio JS modules and verification receipts from the web candidate inventory and
  added a manual allowlisted Pages workflow; fixed `browser-roundtrip`, `browser-resource-matrix`,
  `browser-exchange-regression`, and `browser-smoke-measurement`; expanded GitHub Actions CI and
  `package.json` settlement scripts; integrated `settlement-sim/contribution/1` intake with pure
  browser-safe ESM in `src/settlement-intake.js` and symlink/size-guarded filesystem auditing in
  `scripts/audit-settlement-run.mjs`.

## Local 0.24.0-dev - verification close-out + magnified viewport (committed 2026-11-03 on owner instruction; not deployed)

- Cross-language golden fixture digests pinned byte-identically on both exchange-adapter
  sides (4 bundle canonical sha256s, 1 exact-byte artifact sha256, 1 canonical vector).
- Magnified construct inset (single WebGL context, presentation-only) and three explanatory
  vascular cross-sections with quoted resolution bands and the connection gap explicit.
- Browser checks for the C/D/E UI passed in bounded halves; the >=10-cycle settled resource
  matrix is recorded (deterministic per position-in-run; settled counts only, not a GPU-leak
  certificate). Workbench 273 tests / 156 modules; exchange suite 11/11.
- Evaluator/scenario files byte-identical. Owner visual review, citation/scientific review,
  live-provider demo and deployment remain separate not-run gates.

## Uncommitted working copy — Phases B-G (2026-11-03, not committed)

- Domain/unit/quantity registry over the seven independent evaluators with exact direct-call
  identity tests; canonical-JSON/SHA-256 run provenance (golden vectors, ModelRun lifecycle)
  and a fail-closed implementation-dependency manifest. Multiscale presentation views
  (laboratory/construct/cell/tissue-context; cell scale explicitly unknown) with <=4 bounded
  proxy overlays and legends. Bounded worker sweeps (explicit cancel, ranges/slopes only).
  Research cockpit with 2-8 competing alternatives and preview-first exchange bundles.
  ResearchDesk adapter (`regen-workbench`): Python mirror, atomic import with rollback, zero
  job execution on import, verbatim receipt statuses, notes-excluding result export.
- Workbench tests 184 -> 263; modules 121 -> 150. ResearchDesk exchange tests 10/10 (3
  pre-existing `test_regen_desk` failures reproduce on clean HEAD and are untouched).
  Evaluator/scenario files byte-identical; /13 unchanged; /14 still rejected.

## Uncommitted working copy — focused instrument Phase A (2026-11-03, not committed)

- Bounds-fitted lab camera (corner-projection frustum fit, resize/equipment-ready refit,
  adaptive orbit ceiling), extracted frame policy with a renderedFrames counter, and
  transactional scenario application whose failure path now distinguishes restored vs
  unrestorable state. Gate chips deduplicated into one status row; compacted first-viewport
  layout (400 px viewer top at 1280x720); darker lab palette with seeded deterministic
  environment textures; area-aware browser smoke for the four-area workspace.
- Tests 173 -> 184; modules 117 -> 121. Scenario /13 and all scientific evaluators
  unchanged; /14 still rejected. Owner Gate A visual review pending.

## 0.22.0-dev - committed and pushed to main on 2026-11-02

- The cross-reference view: storyboard knobs projected through user-guessed hypothetical scales
  into the audited nozzle-shear and Krogh evaluators, with identity (outputs equal direct
  evaluator calls) and non-mutation (records untouched) pinned by tests; upstream validation
  errors propagate instead of being clamped; the dimensionless models are deliberately not
  mapped; disabled by default because independence is the default state.
- Scenario /13 (analyses.crossReference); migrateScenarioV12 plus extended older warnings;
  fixture scenario-v13.json; tests 158 -> 162.

## 0.21.0-dev - committed and pushed to main on 2026-11-02

- The Krogh oxygen-supply reference (the 200-micron wall): idealized steady cylinder, zero-order
  consumption, hypothetical physical inputs, computed supply-limiting radius with planar
  comparison, channel spacing and density, and the cited 100-200 um band shown as context.
- Ten verbatim quotes across four fetched open-access sources, mirrored in
  docs/vascular-supply-audit.json and test-pinned; the band requires two agreeing anchors or
  validation fails; anastomosis and endothelialization limits are quoted beside results.
- Scenario /12 (analyses.vascularSupply); migrateScenarioV11 and extended older warnings;
  fixture scenario-v12.json; tests 152 -> 158.

## 0.20.0-dev - committed and pushed to main on 2026-11-02

- The peristaltic perfusion-pump circuit joined the shipped assets as a genuine Blender-authored
  GLB (25 meshes, 6 materials, 2,876 triangles), authored in the owner's live Blender 5.1.2 via
  MCP and exported without touching or saving their own open scene. All ten
  AUTHORING_CHECKS_PASSED checks and the export hashes are recorded in
  docs/blender-isolation-run-2026-11-02-pump.json; the GLB was transferred over the temporary
  host listener and verified hash-identical.
- Fifth manifest entry and equipment spec (perfusion-pump); the GLB mounts at the procedural
  pump's bench position with the procedural pump as its fallback. No scenario schema change.
- Tests 150 -> 152; the manifest suite covers five GLBs and a new test pins the pump evidence.

## 0.19.0-dev - committed and pushed to main on 2026-11-02

- The genome-backup-and-restore idea became an interactive module: the owner's wish (record the
  original genome to disk, bank original cells, fetch the stored DNA periodically to rewrite
  fast-dividing cells, edit toward differentiation) decomposed into four selectable steps, each
  with a computed verdict from four freshly fetched open-access sources. Two steps are
  established practice (digital backup; cell banking via the cord-blood/iPSC literature), two
  are theory-only (periodic whole-genome write-back; edit-directed differentiation) - anchored
  to CRISPR-recording reality (bits of cell history into barcodes, not genomes back into
  chromatin), locus-by-locus editing limits, and the mosaicism fact that there is no single
  original genome. 14 verbatim quotes with locators and source ids, mirrored in
  docs/genome-restore-audit.json and tested for equality; zebrafish-source claims carry
  validator-enforced research-context limitations.
- Scenario schema /11: learning.genomeRestoreIdea; migrateScenarioV10 with truthful warning; the
  v3-v9 migrations gained the same defaulting; new fixture scenario-v11.json. Unit tests
  146 -> 150.
- Companion doc docs/GENOME_RESTORE.md; ATLAS.md ideas desk now points to the module.

## 0.18.0-dev — committed and pushed to main on 2026-11-02

- The shear tradeoff module: the workbench's first physics-anchored teaching model of the core
  extrusion-bioprinting tradeoff. An idealized steady laminar capillary computes wall shear
  from nozzle diameter, flow and viscosity mode (hypothetical constant, or the cited Cellink
  power-law fit with the standard Rabinowitsch correction), with a Reynolds check that flags
  when the laminar idealization breaks. Analytic identities are pinned by tests
  (4μQ/(πr³) ≡ 8μU/d ≡ 32μQ/(πd³); the power-law branch reduces to the Newtonian branch
  at n = 1).
- The evidence layer is a single fetched open-access CC-BY CFD study (Gómez-Blanco et al. 2023,
  Int J Bioprint, doi:10.18063/ijb.730): their wall-shear values, their rheology fit and inlet
  conditions, and the viability context bands they rest ate from Blaeser et al. Eleven verbatim
  quotes with locators ship in docs/nozzle-shear-audit.json and are tested for equality with
  the runtime catalog; secondhand restatements are stored with that basis and cannot drop the
  not-fetched limitation without failing validation.
- The honest idealization gap is stated and pinned: at the study's piston input the idealized
  model gives ~468 Pa versus their CFD 362.85-383.24 Pa (~20% from the contraction geometry the
  idealization omits), asserted in a test as context, not reproduction.
- Scenario schema /10: analyses.nozzleShear (settings plus origin consistent with the viscosity
  mode); v9 and older files migrate with truthful defaults-and-warning; v3-v8 migrations gained
  the same defaulting; new fixture scenario-v10.json. Unit tests 138 → 146.
- README publication-status prose rewritten to match reality (it still described the live site
  as published v0.3 with unpublished working-tree extensions).

## 0.17.0-dev — committed and pushed to main on 2026-11-02

- The live-in-Blender isolation checks finally ran: the six authoring/check python files were
  fetched from the repository into a temporary staging directory on the owner's Blender host
  (sha256-verified before running) and blender_authoring_check.run_checks executed inside the
  live Blender 5.1.2 session - AUTHORING_CHECKS_PASSED, with the owner's open scene fingerprint
  asserted unchanged and staging cleaned up afterward. Evidence: docs/blender-isolation-run-2026-11-02.json.
- The first attempt exposed a real trap: the long-running Blender session had stale authoring
  modules cached in sys.modules from the pre-marker era, and the cancelled-export rejection
  silently misbehaved until the cache was purged. The purge is now part of
  tests/blender_authoring_check.py and is enforced as a static invariant.
- The four shipped GLBs are now genuine Blender 5.1.2 exports of the canonical authoring
  scripts (replacing the 0.14-era Node-surgered bytes): fresh structural counts differ honestly
  (bioprinter gains a seventh material; triangle counts change on three assets; the surgered
  values are preserved in the evidence file), the manifest regenerated from the live run, and
  every file hash, node prefix and required node re-verified container-side.
- tests/blender-evidence.test.js pins the evidence contract and keeps it consistent with the
  shipped manifest so any future asset change without a fresh live run fails tests.

## 0.16.0-dev — committed and pushed to main on 2026-11-02

- Add the in-repo claims-language scanner (scripts/scan-claims.mjs): five negation-aware pattern
  families over all authored src text, wired into verify:release as a real PASS check
  (claims-language scan) with unit tests; the external scanner review stays not-run, honestly
  distinguished.
- Add authoring-isolation static checks (scripts/check-authoring-isolation.mjs): 34 textual
  invariants over authoring_common.py and the four author scripts, wired as a second PASS check;
  the live-in-Blender isolation test stays not-run.
- Anchor three hardware prices through the reserved fetched-list-price path (vendor pages became
  fetchable): NEMA17 steppers $42 (3 x fetched $14.00 unit price, multiplication stated), 12 V
  supply $24.95, basal medium 500 mL $27.41; reference totals move to $5,586.95 once +
  $462.41/month cell-capable and $696.95 once + $185/month acellular; every other attempt
  (Sigma-Aldrich/Fisher 403, Creality ambiguous, wrong-product candidate, FBS size mismatch,
  GitHub no-list-price) is recorded in HARDWARE_COSTS.md and stays an authored estimate.
- Price validator now allows cent precision (sub-cent values rejected); part factory carries
  basis and fetch-date parameters.

## 0.15.0-dev — committed and pushed to main on 2026-11-02

- Add the scaffold-methods survey: nine methods across established, experimental and theoretical
tiers (extrusion, FRESH support baths, sacrificial vascular writing, DLP, volumetric printing,
cell-only inks, in-situ printing, factor gradients, 4D shape-morphing), anchored to ten freshly
fetched sources incl. the foundational Kolesky 2016; verbatim quotes in
  docs/scaffold-evidence-audit.json; reference panel added to the atlas (no scenario change).
- Add the second ideas-desk entry: myonuclear muscle memory — overload adds myonuclei before
  hypertrophy and they survive atrophy in mouse in-vivo imaging (Gundersen 2010, new 13th tissue
  claim), with the human elite-athlete transfer kept theory.
- Vendor docs/base-editing-snapshot.json: a provenance-pinned read-only mirror of the sibling
  base-editing-evidence catalog (23 cards, sha256 of its studies.json recorded), machine-checked
  by tests; the genome-restore step notes now cite the snapshot, not just prose.
- Refresh the remaining three GLBs — incubator (culture flasks, dishes, CO2 bottle and regulator),
  perfusion chamber (reservoir, bubble trap, line fittings) and microscope (culture dish, slide
  box) — via the Node GLB-surgery pattern with authoring scripts updated to match and the manifest
  re-pinned for all three.
- Companion-repo decision: regen-workbench receives a reciprocal cross-reference (its tree is
  clean); anagen and base-editing-evidence carry uncommitted prior work and are reported, not
  modified; no sibling result is imported as evidence (NEIGHBORS.md respected).

## 0.14.0-dev — committed and pushed to main on 2026-11-02

- Add the frontier-target tissue atlas: nine targets (lung alveoli, gingiva, periodontal
  complex, tooth pulp-dentin, facial deep collagen, peripheral nerve, skeletal muscle, the
  elite-athlete architecture aspiration entry rendered and never selectable, and the
  breast cross-reference), each with an honest status tier, barriers, open question and
  anchors across all five evidence catalogs; twelve freshly fetched 2024-2026 sources
  are verbatim-quoted in docs/tissue-evidence-audit.json.
- Add the ideas-desk genome-backup-and-restore assessment: digital backup and organic
  reserves are real today; periodic whole-genome write-back and edit-directed
  differentiation are theory with named unsolved steps, citing the base-editing-evidence
  repo (read-only) and two 2026 partial-reprogramming sources.
- Update the bioprinter GLB with the syringe-extruder toolhead from the 0.13 parts list
  (Node GLB-binary surgery; the authoring script is updated to match and the manifest is
  re-pinned with Printer_SyringeBarrel as a required node).
- Extend the scenario to /9 with the tissueAtlas learning record; /8, /7, /6, /5, /4 and
  /3 migrations default it with truthful warnings, and the aspiration entry rejects
  selection on import.
- Add docs/ATLAS.md and docs/tissue-evidence-audit.json.

## 0.13.0-dev — committed and pushed to main on 2026-11-02

- Add the reference hardware cost ledger with browser visualizations: a 22-part parts list
  across six categories (motion platform, extrusion toolhead, bioink materials,
  sterile-culture infrastructure, measurement/QC, recurring consumables), each price an
  authored indicative estimate with a provenance basis and honesty note; vendor pages
  were attempted for anchoring on 2026-11-02 and timed out, so no price claims to be
  current, and the validator keeps a fetched-list-price path for future anchored numbers.
- The evaluator keeps one-time and recurring costs separate ($5,615 once + $525/month
  cell-capable; $725 + $185/month acellular practice) and the hand-rolled SVG chart redraws
  live as parts are included or excluded; the printed syringe carriage cites the
  open-perfusion-rig companion project.
- Extend the scenario to /8 with the hardwareBudget learning record; /7, /6, /5, /4 and /3
  migrations default it with truthful warnings.
- Add docs/HARDWARE_COSTS.md (full parts write-up and the in-silico-first argument).

## 0.12.0-dev — committed and pushed to main on 2026-11-02

- Add the simulation-labeled research-program framework: a thirteen-node BUILD/STACK/INFER
  catalog (aging mechanisms, printing capabilities, measurement tools) anchored across all
  four evidence catalogs plus four newly fetched geroscience abstracts (senolytic
  translation limits, rapamycin mouse lifespan, NAD+ precursor limits, methylation clock),
  with cycle-checked dependencies, first-order inferences and an honest program evidence
  floor. Aligned read-only with the regen-workbench research desk method.
- Extend the scenario to /7 with the researchProgram learning record; /6, /5, /4 and /3
  migrations default it with truthful warnings.
- Add docs/RESEARCH_PROGRAM.md and docs/geroscience-evidence-audit.json.

## 0.11.0-dev — committed and pushed to main on 2026-11-02

- Add the simulation-labeled applications & breast soft-tissue comparison module: a
  six-entry applications ledger (ear, skin, breast soft tissue, hair, human-scale
  constructs, drug-testing tissues) and a five-approach comparison (silicone implants,
  autologous fat grafting, autologous flaps, hypothetical printed adipose, and the excluded
  unregulated-injectables lever), all anchored to twelve newly fetched abstracts with
  adverse records beside every benefit.
- Extend the scenario to /6 with the applicationsPerspective learning record; /5, /4, /3 and
  /2 migrations default it with truthful warnings.
- Add docs/APPLICATIONS.md (measured/preclinical/research-stage/theory tagged) and
  docs/FABRICATION_ANALOGY.md (why organs are not chips).

## 0.10.0-dev — committed and pushed to main on 2026-11-02

- Add the simulation-labeled longevity & aging-barrier module: a six-barrier catalog
  anchored to four newly reviewed geroscience sources (hallmarks of aging 2013/2023, mouse
  partial reprogramming 2016, mouse parabiosis 2005; verbatim-quoted in
  docs/aging-evidence-audit.json) plus transparent ceiling/logistics arithmetic on
  user-hypothetical inputs; the whole-body-including-brain lever is shown, never selectable.
- Extend the scenario to /5 with the longevityPerspective learning record; /4, /3 and /2
  migrations default it with truthful warnings.
- Add docs/LONGEVITY_THEORY.md with every number tagged measured vs theory.

## 0.9.0-dev — committed and pushed to main on 2026-11-01

- Add the hypothetical expansion-theory explorer: a mechanism catalog anchored to
  reviewed claims (survival-gate rescue, medium choice, split-ratio logistics,
  passage overhead, replication-fork push) plus transparent wall-clock arithmetic on
  user-hypothetical inputs; the genome-instability lever is shown, never selectable.
- Extend scenario /4 (never published in the older shape) with the expansionTheory
  learning record; /3 and /2 migrations default it.
- Add docs/ACCELERATION_THEORY.md with every number tagged measured vs theory.

## 0.7.0-dev and 0.8.0-dev — committed and pushed to main on 2026-11-01

Owner-authorized publication (GitHub Pages serves the branch automatically). See the
0.7/0.8 sections below for content, and VERIFICATION.md for the executed checks.

## 0.7.0-dev — content

- Harden malformed worker requests/replies, bounded timeout tests, stale fit/file intent,
  invalid-asset/late-disposal regressions and Blender canceled-export reporting.
- Add independent cell profiles, read-only timing observations, conceptual locations,
  genome-stability limits and liver research barriers. No repair recipe or cancer score.
- Add bounded relative-doubling arithmetic, no biological default time, and an optional
  research horizon that predicts no organ completion.
- Add scenario /3 learning inputs; preserve strict /2 migration and warned/reset /1 migration.
- Add read-only candidate inventory/verification and explicit publication gates.

## Earlier four milestones — implemented locally, never released as intermediate versions

Four authored equipment GLBs with procedural fallbacks; independent dimensionless
oxygen box/scalar fitting; conservation-checked resistance network; /2 input restoration.
The historical approved plan remains archived in implementation_plan.md. No claim of
flow–oxygen coupling, real-data calibration or tissue validation is added.

## Published baseline: v0.3

Blender-authored printer with procedural fallback. Later local development does not
retroactively publish intermediate 0.4/0.5/0.6 milestones.