# Agent-run verification — Wave 9 (`v0.29.0-dev`, Compare with Real Experiments), January 2, 2027

AI-assisted software and offline GPU numerical verification on a personal hobby/learning project (branch `wave/v0.29-experiment-comparisons-2026-12-30`, `v0.29.0-dev`). These are agent-run software checks, idealized transport benchmarks, and offline Colab numerical checks only; they do not establish wet-lab calibration, biological validation, viability, printability, safety, independent scientific review, owner visual acceptance, or publication approval.

## Offline Colab External Benchmark Receipt (`SimVascular/svVascularize`, `svv 0.0.58`)

- **Fixture:** `assets/gpu-studies/svvascularize-benchmark.json` (`32,954` bytes `<= 49,152`-byte cap; SHA-256 `8d74d0c150c888f5f1ae845b62b34804042bb495dcdc514c2db9b19dc9cb9c8e`, pinned as Check #7 in `scripts/check-gpu-studies.mjs`).
- **Compute receipt:** Colab Tesla T4 (`CUDA 13.0`, `PyTorch 2.14.1+cu130`, `svv 0.0.58`); **`1.14 CU`** initial run (`4,169.78 → 4,168.64 CU`, session `bioprint-v029`) + **`~0.89 CU`** shared-VM delta for single-inlet/single-outlet stub boundary-fix regeneration (`4,167.35 → 4,166.46 CU`, session `bioprint-v029-fix` stopped cleanly while preserving shared VM; `~2.03 CU` total).
- **Results (strict single-inlet/single-outlet `x = ±2 mm` faces, zero interior wall breaches):** `svv-forest-8-terminals` (`178N/184E`, `rawVol 0.07405 → fairVol 3.2000 mm³`, `fairShear 3.676 dyn/cm² ≤ 10`, `ΔP 15.85 Pa`, `64³` `1.05% / 67.50%`, `128³` `1.10% / 67.78%`, `±0.05 / ±0.29 pp`) and `svv-forest-14-terminals` (`310N/322E`, `rawVol 0.12394 → fairVol 3.2000 mm³`, `fairShear 4.608 dyn/cm² ≤ 10`, `ΔP 22.60 Pa`, `64³` `2.48% / 53.73%`, `128³` `2.62% / 55.11%`, `±0.14 / ±1.39 pp`; max flux-balance error `7.70e-14`, `128³` sealed flux error `7.56e-16`).

## Observed automated Node & Python gates (`v0.29.0-dev`, post `/review-team` remediation)

| Check | Observed result |
|---|---|
| `npm test` | 579 tests: 578 pass, 0 fail, 1 skipped (`lab-fabrication` sibling repo absent) |
| `npm run check` | 278 project modules syntax checked |
| `npm run gpu-studies:check` | 7/7 PASS (4 manifest artifacts `196,953 / 262,144` B + Check #7 `svvascularize-benchmark.json` `32,954` B SHA-256 & 6-row Track 3.2 comparison, compact `checks` array + `externalBenchmark` summary) |
| `npm run citations:check` | 24/24 invariants PASS across 10 catalogs (68 sources, 106 claims, 65 unique DOIs; includes `experiment-benchmarks -> experiment-evidence` and `unit-bridge -> experiment-evidence` cross-catalog checks) |
| `npm run provenance:check` | PASS (`assets/model-provenance.json` byte-identical — zero edits to the 26 provenance-closure files or 12 `settlement-006` pinned files) |
| `npm run readiness:check` | PASS (R0 ceiling verified for 5 GLB assets) |
| `npm run scope:check -- --since origin/main` | PASS (all 21 monotonic content floors incl. `externalSvvCases: 2` and `experimentBenchmarkChecks: 16`, 23 module byte floors, 17 UI panel mounts incl. `transient-oxygen-section`, `experiment-benchmarks-section`, and `gpu-svv-card`, empty `ALLOWLIST`, exact `2` allowed sibling skips across 122 test files, `0` deletions, `0` advisory flags) |
| `PYTHON=/home/vscode/.local/bin/python3.12 npm run verify:exchange-parity` | 22/22 PASS against `regen-workbench` (note: system Python `3.14.4` accepts ISO-8601 `T24:00:00Z` in `datetime.fromisoformat`, causing `timestamp-next-midnight` to fail on Python 3.14 until `regen-workbench` rejects hour `24` explicitly) |
| `node scripts/scan-claims.mjs` | 0 unreviewed findings, 0 reviewed across 174 files |
| `node scripts/check-authoring-isolation.mjs` | 43/43 invariants PASS |
| `npm run audit:settlement-intake` | PASS (`status: verified`) |
| `npm run verify:release` | 33/33 local checks PASS, 6 explicit `NOT-RUN` gates, 195 allowlisted candidate files |
| `python3 -B -m py_compile tests/blender_authoring_check.py assets/author_*.py assets/authoring_common.py scripts/colab/*.py` | PASS |
| `git diff --check` | PASS (0 whitespace diagnostics) |

## Observed live headless Chromium checks (`v0.29.0-dev`)

Executed offline against a loopback static server (`127.0.0.1`) using cached `playwright-core` and Chromium (`DISPLAY=` unset for ANGLE/SwiftShader WebGL2) with zero external requests:

| Browser harness / matrix | Viewports & graphics modes | Observed result |
|---|---|---|
| `node scripts/browser-smoke-measurement.cjs` (re-run post-remediation) | WebGL active & `--disable-webgl` | 6/6 PASS (measurement fit + 95% CI & physical `Vmax`, fresh-page exchange, `#gpu-studies-section` + 6-row `#gpu-svv-table`, `#slab-unit-preset` Carroll apply `1.59` & native HTML5 validity on `#slab-unit-L`/`density`/`ocr`, `#transient-box3d-run` dedicated-worker `≤ 1e-6 PASS`, `#experiment-benchmarks-banner` worker-resolved `16 primary pre-registered checks: 11 hits, 5 misses`, `#printing-workflow` `cell-laden` Stage 2 `t = 1.5` `30%` occupancy + live WebGL `embedded-along-filaments` cells, Stage 3 `surface-and-outer-layers`, and scenario preset reset back to `scaffold-first` in both modes) |
| `npm run verify:browser-exchange` (re-run post-remediation) | 1280×720, ANGLE/SwiftShader & `--disable-webgl` | PASS (0 page errors, 0 external requests; `--disable-webgl` presentation properly `blocked`) |
| Interactive `v0.29.0-dev` desktop & mobile screenshot & SVG audit (post-remediation) | 1440×900 & 390×844, ANGLE/SwiftShader (Studio WebGL) & `--disable-webgl` (Models) | PASS (`0px` horizontal overflow on both viewports; `0` clipped or overlapping SVG `<text>` nodes across `#transient-time-svg`, `#transient-profile-svg`, `#bench-magliaro-svg`, and `#gpu-svv-svg` for both svVascularize cases; visually inspected screenshots confirming `.scene-overlay h2` pill contrast, Stage 2 `scaffold-first` vs. `cell-laden` cells along filaments, dashed steady limit on top of solid transient curve, Magliaro `circle`/`rect`/`polygon` markers & `0.268` parity, `#gpu-svv-canvas` Y-axis alignment with `#gpu-svv-svg` dashed anastomosis, `#slab-unit-ocr` `checkValidity() === true` across all 5 presets, and 390px mobile `.table-scroll` captions/scroll-shadows/swipe hints; `0` page errors) |

## Standing not-run gates

Live Blender 5.1.2 execution, Firefox/WebKit/Safari and real-GPU physical-device checks, assistive-technology screen-reader traversal, independent citation/scientific review, external claims review, live-provider credentials demo, owner visual/scientific acceptance, independent model-flip scope audit, and `v0.29.0-dev` deployment remain **not-run**.

# Agent-run verification — Wave 8 (`v0.28.0-dev`, Advective Perfusion GPU Studies "Make Flow Matter" & Label Hygiene), December 29, 2026

AI-assisted software and offline GPU numerical verification on a personal hobby/learning project (Step 1 branch `wave/v0.28-label-hygiene-2026-12-29` at `0c50fe8`, PR #8; Step 2–9 branch `wave/v0.28-make-flow-matter-2026-12-29`, PR #9, `v0.28.0-dev`). These are agent-run offline Colab GPU numerical checks and local/CI software checks only; they do not establish wet-lab calibration, biological, clinical, printability, safety, independent scientific review, owner visual acceptance, or publication approval.

## Offline Colab GPU Compute Receipts (`Tesla T4`, CUDA `13.0`, PyTorch `2.14.1+cu130`)

Tracks 3.1, 3.2, and 3.3 were rebuilt offline via the multiplexed Colab MCP session `bioprint-v028` (leaving sibling sessions on the shared external T4 VM untouched; `bioprint-v028` stopped immediately after download; total v0.28 CU delta **`8.33 CU`**: `2,189.53 → 2,181.20 CU`, well under the `15 CU` cap) and combined with the retained v0.27 Track 3.4 no-flow box surrogate into four SHA-256-verified static JSON fixtures (`196,953` bytes / `192.3 KiB` vs. `262,144`-byte cap):

1. **Track 3.1 (`assets/gpu-studies/pde-convergence-atlas.json`, `95,571` bytes, schema `/2`):** Replaced artificial `lumen_pin` with physical 2nd-order Van Albada TVD-Upwind advection + diffusion + Michaelis–Menten transport sourced from seven opened NIH PMC papers (`4.0 mm` cube, `bmsc-agarose-40m` `Da=13.4881`, `chondrocyte-agarose-40m` `Da=5.6513`, `hepg2-collagen-5m` `Da=3.1231`), exact Poiseuille profiles (incl. dual-sheet `X`+`Y`) and 3D MAC Stokes flow (branching + gyroid) across `8` layouts × `6` flow rates (`0..1000 µL/min`) × `2` outer BCs (`bathed` / `sealed`). All 7 verification checks passed: (1) `128³` Stokes Poiseuille `1.26%` (`<= 3%`), (2) `64³` Krogh axial drop `0.28%` (`<= 5%`), (3) `64³` fast-flow vs. always-full `0.19 pp` sealed / `0.00 pp` bathed (`<= 1 pp`), (4) max independent boundary-flux conservation error across all 96 `128³` runs **`5.315e-9`** (`<= 1e-3`), (5) `48³` GPU vs. independent CPU NumPy `4.441e-16` (`<= 1e-6`), (6) `128³` vs. `192³`/`256³` grid diff `0.00–0.30 pp` on 7 layouts and `1.24 pp` on `volumetric-gyroid-network`, (7) min layout flow swing `8.03 pp` > max grid diff `1.24 pp`; plus `24`-case `n = 9..33` JS↔GPU box parity `5.351e-13`, `n = 257` observed order `1.9956`/`1.9962`, live pure-JS `16³` perfused parity across 6 anchors, measured collagen permeability sensitivity (`-4.76 pp` sealed, `0.515%` gel leakage), and steady Navier–Stokes `Re=12` check (`+4.99%` ΔP, `-0.01 pp` bathed / `0.00 pp` sealed).
2. **Track 3.2 (`assets/gpu-studies/vascular-topologies.json`, `37,924` bytes, schema `/2`):** Fair equal-box (`4.0 mm`), equal-volume (`3.20 mm³ = 5.0%`), equal-flow (`250 µL/min`), `10.0 dyn/cm²` shear-cap optimization across 6 `validateFlowNetwork`-compatible topologies with low-flow edge pruning (`dense-grid-pruned-topology`: `93 → 52` edges, `41` pruned, `64³` advective PDE `0.90%` bathed / `50.22%` sealed vs. baseline `18.83%` / `91.70%`; `gyroid-tpms-channel-graph`: `57 → 29` edges, `28` pruned, `0.00%` bathed / `59.54%` sealed), every preset re-solved live via `solveFlowNetwork()` (`residual <= 6e-15`).
3. **Track 3.3 (`assets/gpu-studies/monte-carlo-phase-atlas.json`, `47,957` bytes, schema `/2`):** `1,512,000` classified GPU draws (`3.12s` on Tesla T4; JS parity `nozzle = 4.99e-15`, `krogh = 0`, `division = 0`) separating `cited-cellink-fit` (`0/63` high-shear, `32/63` non-laminar at extrapolated high pressure/wide tips) and `hypothetical-4pas` (`4/63` high-shear, `0/63` non-laminar) across nozzle diameter × dispensing pressure (`12.7 mm` tip), `5M–100M cells/mL`, and `5%/10%/20%` O₂ cutoffs.
4. **Track 3.4 (`assets/gpu-studies/oxygen-surrogate-weights.json`, `15,501` bytes, schema `/1`):** Retained from v0.27 unchanged (pure-JS homogeneous no-flow box surrogate, opt-in beside default live PCG).

## Observed automated Node & Python gates (`v0.28.0-dev`)

| Check | Observed result |
|---|---|
| `npm run gpu-studies:check` | 6/6 PASS (SHA-256 manifest, `196,953 / 262,144` bytes, live `solveOxygen3D` parity, live pure-JS `16³` perfused parity on 6 anchors, live `solveFlowNetwork` conservation on 6 fair pruned presets, per-ink Monte Carlo parity & pure-JS surrogate bounds) |
| `npm run scope:check -- --since origin/main` | PASS (all 19 monotonic content floors incl. `gpuMonteCarloDraws: 1512000`, 15 module byte floors, 14 UI panel mounts, empty `ALLOWLIST`, exact `2` allowed sibling skips, `0` deletions, `0` advisory flags) |
| `npm test` | 521 tests: 520 pass, 0 fail, 1 skipped (`lab-fabrication` sibling repo absent) |
| `npm run check` | 257 project modules syntax checked |
| `npm run provenance:check` | PASS (`assets/model-provenance.json` unchanged — zero edits to the 7 core evaluator closures) |
| `npm run readiness:check` | PASS (7/7 checks, R0 ceiling verified for 5 GLB assets) |
| `npm run citations:check` | 21/21 invariants PASS across 9 catalogs (62 sources, 94 claims, 59 unique DOIs) |
| `npm run verify:exchange-parity` | 22/22 PASS against `regen-workbench` |
| `node scripts/scan-claims.mjs` | 0 unreviewed findings, 0 reviewed |
| `node scripts/check-authoring-isolation.mjs` | 43/43 invariants PASS |
| `npm run audit:settlement-intake` | PASS (`status: verified`) |
| `npm run verify:release` | 32/32 local checks PASS, 6 explicit `NOT-RUN` gates, 182 allowlisted candidate files |
| `python3 -B -m py_compile tests/blender_authoring_check.py assets/author_*.py assets/authoring_common.py scripts/colab/*.py` | PASS |
| `git diff --check` | PASS (0 whitespace diagnostics) |

## Observed live headless Chromium checks (`v0.28.0-dev`)

Executed offline against a loopback static server (`127.0.0.1`) using cached Playwright (`playwright-core`) and Chromium `155.0.8059.12` with zero external requests. Both `browser-smoke-measurement.cjs` (6/6 PASS) and the interactive desktop/mobile visual & `getScreenCTM()` audit (including `dual-interlaced-sheets` auto-sized flow pill and `murray-bifurcation-tree` `+0.05 dyn/cm²` tolerance disclosure) were re-run cleanly on the final post-hardening working tree:

| Browser harness / matrix | Viewports & graphics modes | Observed result |
|---|---|---|
| `node scripts/browser-smoke-measurement.cjs` | WebGL active & `--disable-webgl` | 6/6 PASS (measurement fit, fresh-page exchange, and `#gpu-studies-section` smoke in both modes) |
| `npm run verify:browser-exchange` (`browser-exchange-regression.mjs`) | 1280×720, ANGLE/SwiftShader & `--disable-webgl` | PASS (0 page errors, 0 external requests; `--disable-webgl` presentation properly `blocked`) |
| Interactive `v0.28.0-dev` `#gpu-studies-section` visual & CTM audit (`verify_v028_browser.mjs`) | 1440×900 & 390×844, ANGLE/SwiftShader | PASS (`0px` horizontal overflow on both viewports, `0` clipped SVG `<text>` nodes across `167` checked nodes via `getScreenCTM()`, verified live flow-slider & sealed/bathed updates on `volumetric-gyroid-network`, pruned `dense-grid-pruned-topology` metrics, per-ink Cellink vs. `4 Pa·s` switching, rendered screenshots visually inspected, `0` page/console errors, `0` external/failed requests) |

## Standing not-run gates

Live Blender 5.1.2 execution (Blender not installed in this Linux container), Firefox/WebKit/Safari and real-GPU physical-device checks, assistive-technology screen-reader traversal, independent citation/scientific review, external claims review, live-provider credentials demo, owner visual/scientific acceptance, independent model-flip scope audit, and `v0.28.0-dev` deployment remain **not-run**.

# Agent-run verification — Wave 7 (`v0.27.0-dev`, Offline Colab GPU Studies & Static Browser Integration), December 28, 2026

AI-assisted software and offline GPU numerical verification on a personal hobby/learning project (branch `wave/v0.27-colab-gpu-studies-2026-12-28` off `main` `ae4a4a7`, `v0.27.0-dev`). These are agent-run offline Colab GPU numerical checks and local/CI software checks only; they do not establish wet-lab calibration, biological, clinical, printability, safety, independent scientific review, owner visual acceptance, or publication approval.

## Offline Colab GPU Compute Receipts (`Tesla T4 High-RAM`, CUDA / PyTorch `2.14.1+cu130`)

All four compute tracks from `scripts/colab/*.py` were executed offline on ephemeral managed Colab GPU sessions (`bioprint-gpu`, `COLAB_CLI_PUBLIC_API=0`, `colab --auth adc`), downloaded as four compact provenance-hashed static JSON fixtures under `assets/gpu-studies/` (`129,846` bytes combined vs. `262,144`-byte cap), and immediately stopped (`0` active assignments confirmed after download; total CU delta **`1.24 CU`**: `2199.92 → 2198.68 CU`):

1. **Track 3.1 (`assets/gpu-studies/pde-convergence-atlas.json`, `28,328` bytes):** Float64 GPU Jacobi-PCG coarse parity against live `src/oxygen3d.js` across 24 `(boundaryMode, resolution, demand)` checks passed with `max_abs_center_diff = 5.351e-13` and `max_abs_slice_diff = 3.793e-13`; high-resolution `n = 65, 129, 257` solves yielded observed second-order convergence (`all-faces`: `1.9956`, `w257 = 0.2248537012`, Richardson `0.2248513196`; `slab-x`: `1.9962`, `w257 = 0.5000075701`, Richardson `0.5000000000`); eight `128³` coupled Darcy-Brinkman perfusion + nonlinear Michaelis-Menten cases converged to `residual_inf <= 9.44e-10` with hypoxic-core contrast spanning `0.00%` (fine DLP/gyroid/SWIFT) to `26.04%` (single-channel stress case).
2. **Track 3.2 (`assets/gpu-studies/vascular-topologies.json`, `41,937` bytes):** Differentiable PyTorch GPU adjoint optimization across six `validateFlowNetwork`-compatible topologies (`<= 64` nodes, `<= 128` edges), every preset re-verified live in Node and browser via `solveFlowNetwork()` (`status: solved`, residual `<= 1e-9`).
3. **Track 3.3 (`assets/gpu-studies/monte-carlo-phase-atlas.json`, `44,080` bytes):** `126,000` vectorized GPU stochastic draws (`0.59s` on Tesla T4) with deterministic JS↔GPU parity (`nozzle = 2.43e-16`, `krogh = 0`, `division = 0`).
4. **Track 3.4 (`assets/gpu-studies/oxygen-surrogate-weights.json`, `15,501` bytes):** Compact pure-JS-evaluatable `23`-coefficient $O_h$-symmetric Chebyshev basis (`L2 = 2.471e-5`, `L∞ = 3.887e-4` vs. `129³` linear reference) + boundary-preserving `8→32→32→1` `tanh` residual MLP distilled on `1,000` GPU 3D solves (`800` train / `200` held-out test; quantized held-out `RMSE = 1.595e-3`, `RelL2 = 0.168%`, `L∞ = 1.988e-2`, declared bound `0.0268`), surfaced strictly as an opt-in comparison beside the default live PCG solver.

## Observed automated Node & Python gates (`v0.27.0-dev`)

| Check | Observed result |
|---|---|
| `npm run gpu-studies:check` | 5/5 PASS (SHA-256 manifest, `129,846 / 262,144` bytes, live `solveOxygen3D` parity, live `solveFlowNetwork` conservation on 6 presets, analytical & pure-JS surrogate bounds) |
| `npm run scope:check` (+ `--since origin/main`) | PASS (all 19 monotonic content floors, 15 module byte floors, 14 UI panel mounts, empty `ALLOWLIST`, exact `2` allowed sibling skips, `0` deletions/advisory flags) |
| `npm test` | 513 tests: 511 pass, 0 fail, 2 skipped (sibling `base-editing` repo absent) |
| `npm run check` | 256 project modules syntax checked |
| `npm run provenance:check` | PASS (`assets/model-provenance.json` unchanged — zero edits to the 7 core evaluator closures) |
| `npm run readiness:check` | PASS (R0 ceiling verified for 5 GLB assets) |
| `npm run citations:check` | 21/21 invariants PASS across 9 catalogs (62 sources, 94 claims, 59 unique DOIs) |
| `npm run verify:exchange-parity` | 22/22 PASS against `regen-workbench` |
| `node scripts/scan-claims.mjs` | 0 unreviewed findings, 0 reviewed |
| `node scripts/check-authoring-isolation.mjs` | 43/43 invariants PASS |
| `npm run audit:settlement-intake` | PASS (`status: verified`) |
| `npm run verify:release` | 32/32 local checks PASS, 6 explicit `NOT-RUN` gates, 182 allowlisted candidate files |
| `python3 -B -m py_compile scripts/colab/*.py tests/blender_authoring_check.py assets/author_*.py assets/authoring_common.py` | PASS |
| `git diff --check` | PASS (0 whitespace diagnostics) |

## Observed live headless Chromium checks (`v0.27.0-dev`)

Executed offline against a loopback static server (`127.0.0.1`) using cached Playwright (`playwright-core`) and Chromium `155.0.8059.12` with zero external requests:

| Browser harness / matrix | Viewports & graphics modes | Observed result |
|---|---|---|
| `node scripts/browser-smoke-measurement.cjs` | WebGL active & `--disable-webgl` | 4/4 PASS |
| `npm run verify:browser-exchange` (`browser-exchange-regression.mjs`) | 1280×720, ANGLE/SwiftShader & `--disable-webgl` | PASS (0 page errors, 0 external requests; `--disable-webgl` presentation properly `blocked`) |
| Interactive `v0.27.0-dev` `#gpu-studies-section` verification (`verify_v027_browser.mjs`) | 1280×720 & 390×844, ANGLE/SwiftShader | PASS (all 4 static JSON fixtures loaded `200`, 8 coupled PDE cases, 6 live `solveFlowNetwork` topologies + optional 3D `flow-network` overlay toggle, 63-cell Monte Carlo keyboard navigation, opt-in PCG-vs-Surrogate diff + `Km=0.25`, `n=257` convergence reference strip, exact scenario `/13` invariance, `0px` horizontal overflow, `0` CTM-projected clipped SVG text nodes, `0` external/failed requests, `0` page/console errors) |

## Standing not-run gates

Live Blender 5.1.2 execution (Blender not installed in this Linux container), Firefox/WebKit/Safari and real-GPU physical-device checks, assistive-technology screen-reader traversal, independent citation/scientific review, external claims review, live-provider credentials demo, owner visual/scientific acceptance, and `v0.27.0-dev` deployment remain **not-run**.

# Agent-run verification — Wave 5 (`/review-team` hardening) & Wave 6 (`v0.26.0-dev`), December 26, 2026

AI-assisted software verification on a personal hobby/learning project (Wave 5 branch `wave/review-team-hardening-2026-12-26` at `c8a6a09`, PR #5; Wave 6 branch `wave/v0.26-new-features-2026-12-26`, `v0.26.0-dev`). These are agent-run local and CI software checks only; they do not establish biological, clinical, printability, safety, independent scientific review, owner visual acceptance, or publication approval.

## Scope verified

- **Wave 5 (`/review-team` 11-lens hardening, `c8a6a09`, PR #5):** Resolved all 35 findings (10 High, 13 Medium, 12 Low) from an 11-lens code review covering static server path traversal and security headers (`scripts/serve.mjs`), deploy-scoped GitHub Pages permissions + SHA-pinned Node-24-compatible actions + job timeouts (`.github/workflows/pages-allowlist.yml`, `.github/workflows/measurement-checks.yml`), settlement intake realpath/depth/size guards (`scripts/audit-settlement-run.mjs`), WebGL fallback/disposal/lifecycle hardening, accessibility semantics, and CI/release checks. Live GitHub Actions PR #5 checks passed `6/6` (`node`, `python`, `browser` on `push` and `pull_request`).
- **Wave 6 (`v0.26.0-dev` feature increment on `wave/v0.26-new-features-2026-12-26`):**
  1. **Interactive Parameter-Space Tradeoff Explorer** (`src/tradeoff-explorer.js`, `src/tradeoff-explorer-ui.js`): 2D SVG heatmaps for nozzle shear (`9×7`, 63 cells) and Krogh oxygen supply (`9×7`, 63 cells) with click-to-inspect readouts (`#tradeoff-shear-svg`, `#tradeoff-krogh-svg`).
  2. **3D Construct Layer Scrub & Cut-Plane Readout** (`src/layer-cut-readout.js`, `src/layer-cut-readout-ui.js`, `src/scene.js`): interactive construct layer scrub control with synchronized 3D plane highlight and cut-plane summary readout.
  3. **Interactive 13-Node Research Program DAG & Searchable 94-Entry Evidence Ledger** (`src/research-program-graph.js`, `src/research-program-graph-ui.js`, `src/evidence-ledger.js`, `src/evidence-ledger-ui.js`): clickable 13-node dependency DAG (`#program-dag`) and searchable/filterable 94-entry evidence and citation ledger (`#evidence-ledger-panel`, spanning 9 catalogs, 62 sources, and 59 unique DOIs).
  4. **Synthetic Scenario Preset Gallery & Keyboard Shortcuts `<dialog>`** (`src/scenario-presets.js`, `src/scenario-presets-ui.js`, `src/shortcuts-drawer-ui.js`): 5 labeled synthetic scenario presets (`#preset-gallery-panel`) and `?`-triggered accessible keyboard shortcuts dialog (`#shortcuts-dialog`).
  5. **Expanded Citation Metadata Gate** (`scripts/check-citation-ledger.mjs`, integrated into `scripts/verify-release.mjs`): 21 structural and provenance invariants across all 9 literature catalogs; `src/` remains 100% pure browser ESM (`0` `node:*` imports), new UI modules use `textContent`-only rendering (`0` `innerHTML`), and the `assets/model-provenance.json` closure is unchanged.

## Observed automated Node & Python gates (`v0.26.0-dev`)

| Check | Observed result |
|---|---|
| `npm test` | 500 tests: 498 pass, 0 fail, 2 skipped (sibling `base-editing` repo absent) |
| `npm run check` | 246 project modules syntax checked |
| `npm run provenance:check` | PASS (`assets/model-provenance.json` matches implementation closure, no rebuild needed) |
| `npm run readiness:check` | PASS (R0 ceiling verified for 5 GLB assets) |
| `npm run verify:exchange-parity` | 22/22 PASS against `regen-workbench` |
| `node scripts/scan-claims.mjs` | 0 unreviewed findings, 0 reviewed |
| `node scripts/check-citation-ledger.mjs` | 21/21 invariants PASS across 9 catalogs (62 sources, 94 claims, 59 unique DOIs) |
| `node scripts/check-authoring-isolation.mjs` | 43 invariants PASS across `authoring_common.py` and 5 author scripts |
| `npm run audit:settlement-intake` & directory audit | PASS (`status: verified`) |
| `npm run verify:release` | 30/30 local checks PASS, 6 explicit `NOT-RUN` gates, 173 allowlisted candidate files |
| `git diff --check` | PASS (0 whitespace diagnostics) |

## Observed live headless browser checks (`v0.26.0-dev`)

Executed offline against a loopback static server (`127.0.0.1`) using cached Playwright (`playwright-core`) with zero external network requests:

| Browser harness / matrix | Viewports & graphics modes | Observed result |
|---|---|---|
| `node scripts/browser-smoke-measurement.cjs` | WebGL active & `--disable-webgl` | 4/4 PASS |
| `npm run verify:browser-exchange` (`browser-exchange-regression.mjs`) | 1280×720, ANGLE/SwiftShader & `--disable-webgl` | PASS (0 page errors, 0 external requests; `--disable-webgl` presentation properly `blocked`) |
| `scripts/browser-verification-suite.js` (all 6 parts) | 1280×720 & 390×844 | PASS (0 page errors, `0px` horizontal overflow) |
| Interactive `v0.26.0-dev` DOM / SVG / WebGL checks (Chromium, plus WebKit/Firefox cross-engine smoke) | 1280×720 & 390×844 | PASS (5 presets, `?` shortcuts `<dialog>`, 63+63 tradeoff cells, 13 DAG nodes, 94-entry ledger with `TP53` filter `94 -> 1`, 15-cycle WebGL soak with 0 resource leaks, 0 clipped/overlapping SVGs, `0px` mobile overflow, 0 page errors, 0 external requests) |

## Standing not-run gates

Live Blender 5.1.2 execution (not installed in this Linux container), physical-device/real-GPU checks, assistive-technology screen-reader traversal, independent citation/scientific review, external claims review, live-provider credentials demo, and owner visual/scientific acceptance remain **not-run**.

# Agent-run verification — full-scope hardening wave, December 13, 2026

AI-assisted software verification on a personal hobby/learning project (branch `wave/release-gate-harden-2026-12-08`, starting from HEAD `9acf22c`). These are agent-run local software checks only; they do not establish biological, clinical, printability, safety, owner-review or publication approval.

## Scope verified

All seven tracks of the release-gate and workbench hardening wave were implemented and verified locally:

1. **3D presentation, overlays, framing & WebGL fallback**: `'laboratory'`-scale 3D overlays mount on an elevated `overlayAnchor` clear of the bioprinter's transmissive glass door (visually verified in headless Chromium screenshots) with non-coplanar `DoubleSide` field layers, connected solved `flow-network` branch arches, and matching world-space laboratory cut-plane bounds; active cut planes reapply after overlay/scale updates; unsolved `box-oxygen-slice` and disabled-channel `flow-network` surface real unavailable reasons; `#filaments` remains accurate off-laboratory scale; resize and `[data-camera]` clicks preserve non-laboratory presentation framing; shared glass material is no longer mutated; `#view-label` is unified; `--disable-webgl` disables `#magnify-construct` and all five `#presentation-*` controls with explicit unavailable copy.
2. **UI controller lifecycle & teardown**: added `dispose()`, listener tracking, disposal guards, worker teardown, superseded Blob URL revocation, and mount-duplication guards across UI controllers, plus `pagehide` teardown in `src/app.js` and full 3D-oxygen invalid-input reversion in `src/analysis-ui.js`.
3. **Research library UX, validation & routing**: active-card validation errors (no silent Card-2-only writes or premature optimistic status; dedicated `#genome-restore-status` on Card 13 without wiping `#genome-restore-result`), checkbox-uncheck clearing on linked expansion inputs, `#comparison-status` feedback on Card 5, calculated results for implant-only/regraft-only Applications and organ-schedule Longevity Theory inputs, consistent `.excluded-lever` styling, unknown `#hash` fallback to `studio`, and descendant `#hash` card reveal.
4. **SVG layout & Models grid fixes**: closed the missing `</article>` tag after the Resistance Network panel in `index.html`, updated `#hardware-cost-chart`, `#nozzle-chart` (plus `sourcesById` lookup and `change`/`blur` revert that preserves error status without firing spurious updates), and `#vascular-cross-sections` capillary SVG + CSS override so live Chromium `getBBox()` and rendered screenshots confirm zero viewBox clipping and zero label overlap across desktop and mobile viewports.
5. **Model exploration, cockpit, drafts & catalog validation**: removed `'sweep'` from `flow-resistance`, synchronized `#sweep-axis`/`#sweep-axis2`, rejected empty/trailing sweep values and non-integers on integer axes, allowed differing-`baseInputs` comparisons on matching model/axes, exposed native runs with zero hypotheses in Research Cockpit, split import/export generations, non-destructive `syncDrafts`, safe anonymous foreign-run handling, stale edit-baseline clearing in `research-draft-ui`, `periodic-write-back` `claimCount` enforcement (`5`), real `tissue-atlas` `relatedIds` validation, strict UTC date parsing in `run-records`, and deterministic `finishedAt = importedAt` in `slab-measurement`.
6. **Release gate, claims scanner, Blender isolation, browser harnesses & CI**: removed the whole-file `index.html` allowlist bypass in `scripts/scan-claims.mjs` and extended scanning to `index.html`, `README.md`, and public `docs/*.md`; added `perfusion-pump` (`Pump_`) to `check-authoring-isolation.mjs` and `blender_authoring_check.py`; replaced tautological isolation test with broken-fixture tests; added four missing catalog validators and `NON_BROWSER_MODULES`/`NON_WEB_RECEIPTS` inventory filtering to `verify-release.mjs`; fixed `browser-roundtrip.js`, `browser-resource-matrix.js`, `browser-exchange-regression.mjs`, and `browser-smoke-measurement.cjs`; expanded `.github/workflows/measurement-checks.yml` and added manual allowlisted `.github/workflows/pages-allowlist.yml`.
7. **Docs & `feat/m11-settlement-intake` integration**: folded `m11` with pure browser-safe ESM `src/settlement-intake.js` and Node-only I/O + `lstatSync`/size guards in `scripts/audit-settlement-run.mjs`; rebuilt `assets/model-provenance.json` for edited research/domain modules in the provenance closure and updated the two-line `src/genome-restore.js` `receipt_pin` in `examples/settlement-006/owner-s3-worksheet.json` (new SHA-256 `98f70d3f4931b1e7cc6aa818d2a1973ce5844d903c19ce4ad144e94f6700bfc0`; `operations-contribution.json` and `scenario.json` unchanged).

## Observed automated Node & Python gates

| Check | Observed result |
|---|---|
| `npm test` | 475 tests: 473 pass, 0 fail, 2 skipped (sibling repo not present) |
| `npm run check` | 227 project modules syntax checked |
| `npm run provenance:check` | PASS (`assets/model-provenance.json` matches implementation closure) |
| `npm run readiness:check` | PASS (R0 ceiling verified for 5 GLB assets) |
| `npm run verify:exchange-parity` | 22/22 PASS against `regen-workbench` |
| `node scripts/scan-claims.mjs` | 0 unreviewed findings, 0 reviewed across 147 authored source and public doc files |
| `node scripts/check-authoring-isolation.mjs` | 43 invariants across `authoring_common.py` and 5 author scripts, 0 failures |
| `emit-settlement-003..005` byte check | Byte-exact match (6,788 / 8,418 / 17,176 bytes) |
| `emit-settlement-006 --check` & `emit-settlement-007 --check` | PASS (006 worksheet SHA-256 `98f70d3f...`; 007 bundle & 4 fixtures match) |
| Python `settlement_operations.py` & `settlement_004..007_contract.py` | All 5 contribution validators + 006 S3 worksheet validator PASS (`python3 -B`) |
| `npm run audit:settlement-intake` & directory audit | PASS (`status: verified`, 1 example contribution) |
| `python3 -B -m py_compile tests/blender_authoring_check.py assets/author_*.py assets/authoring_common.py` | PASS |
| `npm run verify:release` | All local checks PASS, 6 explicit `NOT-RUN` gates, 162 candidate files (29 non-browser modules/receipts excluded) |
| `git diff --check` | PASS (0 whitespace diagnostics) |

## Observed live headless Chromium checks

Executed offline against loopback static server (`127.0.0.1`) using cached Playwright (`playwright-core`) and headless Chromium `153.0.8010.12` (no packages installed, no external network requests):

| Browser harness / matrix | Viewports & graphics modes | Observed result |
|---|---|---|
| `npm run verify:browser-exchange` (`browser-exchange-regression.mjs`) | 1280×720, ANGLE/SwiftShader & `--disable-webgl` (isolated fresh pages) | PASS (archived 3,889-byte bundle `ef4319aa...` & 25-byte sidecar `91f6a1f8...`, `slab-fit-1` `webgl`/`fallback`, 0 page errors, 0 external requests; `--disable-webgl` presentation properly `blocked`) |
| `node scripts/browser-smoke-measurement.cjs` | WebGL active & `--disable-webgl` | PASS (measurement fit + fresh-page exchange both pass in both modes) |
| `scripts/browser-verification-suite.js` (all 6 parts: `presentation`, `exchange`, `convergence`, `provenance`, `exploration`, `drafts`) | 1280×720 & 390×844 WebGL; plus `--disable-webgl` (`presentation` blocked, `exchange`/`exploration`/`drafts` pass) | PASS (0 page errors, `0px` horizontal overflow) |
| Direct live DOM / 3D / SVG `getBBox()` & screenshot inspection | 1280×720 & 390×844, WebGL & `--disable-webgl` | PASS (rendered screenshots confirmed unobstructed `'laboratory'`-scale 3D overlays above bioprinter + `x=0.5` cut-plane slicing + live `flow-r0` arch shift, exact camera invariance on `[data-camera]` clicks in `'construct'` scale, fixed `index.html` Models `<article>` siblings, `nozzle-shear` blur error preservation, staged 162-file allowlisted `_site/` with 0 failed requests, **0 clipping & 0 text overlap** in `#hardware-cost-chart`, `#nozzle-chart`, and all 3 `#vascular-cross-sections` SVGs, 0 page errors, `0px` overflow) |
| `scripts/browser-resource-matrix.js` (`m1`, GLB-settled & frame-synchronized cycles 0–2) | 1280×720 WebGL | PASS (12 settled rows after all 5 GLBs settled; `lab/low` documented `+1` texture warmup `15→16` and `treedome/balanced` `+1` initial geometry warmup `290→291`, all other configs identical between cycle 0 and cycle 1; settled-cycle counts only, not a GPU-leak certificate) |
| `scripts/browser-roundtrip.js` (`export`, `desk`, `return`, `desk-controls`) against loopback `regen-workbench/tests/browser_exchange_server.py` (mocked provider, temp store) | 1280×720 WebGL | PASS (all 4 parts, 7 checks, scenario fingerprint invariant, idempotent re-import, bounded Desk error matrix, `regen-workbench` working tree untouched) |

## Standing not-run gates

Live Blender 5.1.2 execution (Blender is not installed in this Linux container), Firefox/WebKit/Safari and physical-device/GPU checks, assistive-technology traversal, independent citation/scientific review, external claims review, live-provider credentials demo, owner visual acceptance, owner release approval, and deployment remain **not-run**.

# Agent-run verification — native capture provenance, November 27, 2026

This uncommitted continuation is based on HEAD 6fb7c382468d4fbbfbe5601202f23714127e8c85. The prepared patch passed git apply --check before application. Existing dirty-tree changes were retained, including the prior untracked docs/browser-exchange-2026-11-27.json (11,436 bytes; SHA-256 45e776f1a6b64fdfff7f0a21328a553551eb01130b90de761715ee5dcb0c4e73, unchanged).

Native capture now records the renderer established at startup as graphicsMode webgl or fallback. The field remains optional and defaults to null when missing; null is also accepted explicitly. Invalid strings and non-string values are rejected. Focused tests compare foreign runs, artifact descriptors and payload bytes with and without graphicsMode, so the exchange wire format and legacy artifact bytes do not change. Minimal native capture diagnostics expose only run id and graphicsMode for browser verification; they are not exchange fields.

## Fresh final gates

| Check | Observed result |
|---|---|
| node --test tests/run-records.test.js tests/browser-verification-suite.test.js | 19 passed, 0 failed/skipped |
| npm test | 353 passed, 0 failed/skipped |
| npm run check | 183 project modules syntax checked |
| npm run verify:exchange-parity | 16/16 PASS |
| git diff --check | PASS, no diagnostics |

The first plain npm run verify:browser-exchange invocation stopped before browser launch because playwright-core was not resolvable by default (MODULE_NOT_FOUND); it was not counted as a browser pass. The existing cached Playwright 1.64.0-alpha-1790635538000 module at /home/vscode/.npm/_npx/381cec31605a419a/node_modules/playwright-core and existing Chromium 156.0.8078.4 executable at /home/vscode/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell were then supplied through PW_CORE and CHROME. The same offline npm script passed without installing anything or contacting an external service.

The final evidence-producing invocation used those same PW_CORE and CHROME values with npm run --silent verify:browser-exchange and wrote docs/browser-exchange-capture-2026-11-27.json. That receipt has overall status pass, is 11,860 bytes and has SHA-256 6d5f307bbfd0855db164208c2eaad07c392dabb25024ef4f050dbeab8c2fee0a. Its loopback origin was http://127.0.0.1:44469/; the fixed UI clock is only for deterministic synthetic export bytes.

| Startup graphics | Presentation | Exchange | Actual native capture | Bundle / sidecar | Page errors / external requests |
|---|---|---|---|---|---|
| ANGLE/SwiftShader, WebGL available | pass, 9 checks | pass, 7 checks | slab-fit-1: graphicsMode webgl | exact 3,889 / 25 bytes | 0 / 0 |
| --disable-webgl, fallback visible | **blocked**, 1 check; controls not exercised | pass, 7 checks | slab-fit-1: graphicsMode fallback | exact same bytes and hashes | 0 / 0 |

Both archived SHA-256 pins remain ef4319aa7c213a0293a72ae94ca2ac773d50934522ff647161a961dddf2bf904 for the 3,889-byte bundle and 91f6a1f8192c4fcbe810d51149109fbc22256486f55c20376f4638dff2dc4b07 for the 25-byte sidecar. The disabled presentation result is blocked, not passed. These are agent-run local software results only: no biological, clinical, safety, transplant-readiness, owner-review or publication conclusion follows. Firefox, WebKit, physical devices, assistive-technology review, owner visual review, live providers and deployment were not run. No commit, push, dependency installation, external request, public deployment or sibling-repository edit occurred.

# Agent-run verification — synthetic exchange regression, November 27, 2026

This is an uncommitted software checkpoint at HEAD `feda2e34023ac4783c937267c6164d333cfe0862`.
It preserves the actual archived 3,889-byte synthetic browser download and existing 25-byte sidecar
as `tests/fixtures/research-exchange/browser-download.json` and `synthetic.json`. Their SHA-256
pins are `ef4319aa7c213a0293a72ae94ca2ac773d50934522ff647161a961dddf2bf904` and
`91f6a1f8192c4fcbe810d51149109fbc22256486f55c20376f4638dff2dc4b07`. These are local software
fixtures only; they do not establish biological, clinical, safety or transplant-readiness claims.

`npm run verify:browser-exchange` now starts a loopback-only static server and runs the existing
presentation and expanded exchange parts in separate report fields. The exchange checks reject a
wrong-size sidecar and a same-size/wrong-SHA-256 sidecar before export, compare both actual
Playwright downloads byte-for-byte with the archived fixtures, and exercise native-run descriptor
conflict, wrong-size, wrong-hash and stored-pin rejection. No external requests are permitted.

## Observed gates

| Check | Observed result |
|---|---|
| Baseline `npm test` before this increment | 351 passed, 0 failed/skipped |
| Baseline `npm run check` | 181 modules |
| Focused exchange/browser unit tests | 32 passed, 0 failed/skipped |
| Final `npm test` | 352 passed, 0 failed/skipped |
| Final `npm run check` | 182 modules |
| `PYTHON=python3 npm run verify:exchange-parity` | 16/16 PASS |
| `git diff --check` | PASS |

The final direct runner invocation used the existing Playwright 1.66.0-alpha package and Chromium
156.0.8078.4. Its observed outcomes are summarized below. The fixed UI clock is only for deterministic
synthetic export bytes.

| Graphics mode | Presentation outcome | Exchange outcome | Bundle / sidecar | Page errors / external requests |
|---|---|---|---|---|
| ANGLE/SwiftShader, WebGL available | pass, 9 checks | pass, 6 checks | exact 3,889 / 25 bytes | 0 / 0 |
| `--disable-webgl`, fallback visible | **blocked**, 1 check; controls not exercised | pass, 6 checks | exact same bytes and hashes | 0 / 0 |

The disabled presentation result is deliberately not counted as a graphical pass or an exchange
failure. Both native identity cases reported `conflicts with native`, `size mismatch`, `hash mismatch`
and `Stored artifact SHA-256 differs`. The separate archived Desk reproducer was also rerun in both
modes: its read-only Python adapter verified `art-1`, rejected an altered sidecar with `hash mismatch`,
and previewed six creates with no conflicts or writes. Publication status stayed `not-approved`.

The managed project reservation could not be acquired because the Docker CLI is unavailable
(`[Errno 2] No such file or directory: 'docker'`); no container result is claimed. Firefox, WebKit,
physical devices, owner visual review and biological validation were not run. No external service,
credentials, commit, push or sibling-repository edit was used.

# Agent-run publication reconciliation — November 26, 2026

AI-assisted work on a personal hobby/learning project. The unique cockpit/draft editing and browser
verification work was replayed onto fetched upstream `31bf72627ab2f6bc2a78fa8876da6c5351e9ece1`
in an isolated worktree. Upstream's measurement provenance/import corrections were retained rather
than republished from the equivalent local versions. Eight EOL-only/executable-mode-noise files were
excluded. The two JSON browser matrices are intentional historical evidence; the original dirty
working tree remained untouched.

| Reconciled gate | Observed result |
|---|---|
| Focused UI/provenance/isolation tests | 37 passed, 0 failed/skipped |
| `npm test` | 351 passed, 0 failed/skipped |
| `npm run check` | 182 project modules syntax checked |
| `npm run provenance:check` | PASS; pinned manifest matches, no rebuild |
| Exchange parity with explicit `RESEARCH_DESK_ROOT=/workspace/regen-workbench` | 16/16 PASS |
| `npm run verify:release` | 24 PASS lines, 6 explicit NOT-RUN gates; 162 candidate files |
| Fresh headless Chromium drafts matrix | Desktop/mobile/WebGL-disabled each pass 9/9, 0 page errors |
| Fresh headless Chromium presentation matrix | Desktop/mobile pass 9/9; WebGL-disabled blocked as required; 0 page errors |
| `git diff --check` | PASS, no diagnostics |

The fresh browser checks used only the loopback temporary worktree and cached browser tooling. They
did not execute queries, contact providers, install packages or produce replacement evidence files.
The generic release-script browser gate and the other browser parts remain separate; non-Chromium,
physical-device, assistive-technology and owner visual reviews remain open. No scientific,
biological, clinical, safety or publication-readiness conclusion follows from these software checks.

# Agent-run verification — presentation diagnostics increment, November 16, 2026

This is a historical software checkpoint. It does not establish scientific, biological,
clinical or safety validation and does not represent owner review or publication approval.

## Baseline and scoped implementation

The branch remained `continuation/2026-11-04-versioning` at HEAD
`feda2e34023ac4783c937267c6164d333cfe0862`, with the prior uncommitted draft-editing/browser work
preserved. The baseline focused command `node --test tests/browser-verification-suite.test.js`
passed **4/4** with 0 skipped; `git diff --check` was clean. Ten new regressions then failed against
the notice-only presentation implementation before the scoped correction.

`runPresentationPart` now requires actual `graphics.presentationScale` and
`graphics.presentationState` values initially and after every scale, representation, cut-plane and
motion transition. It uses pointer and keyboard control activation, checks explicit cut-plane-off
and motion-system states rather than claiming an invalid-input rollback, compares canonical scenario
bytes before/after, and rejects horizontal overflow. Focused fake-page tests cover absent, stale and
contradictory diagnostics, scenario mutation, overflow and diagnostic-based WebGL-disabled blocking.

## Fresh final gates

| Command | Observed result |
|---|---|
| `node --test tests/browser-verification-suite.test.js` | 14 passed, 0 failed, 0 skipped |
| `npm test` | 349 passed, 0 failed, 0 skipped |
| `npm run check` | 181 project modules syntax checked |
| `npm run provenance:check` | PASS; existing manifest matches closure, no rebuild |
| `PYTHON=/home/vscode/.local/bin/python3.12 npm run verify:exchange-parity` | 16/16 PASS |
| `npm run verify:release` | 24 PASS lines, 6 explicit NOT-RUN gates; 162 candidate files |
| `git diff --check` | PASS, no diagnostics |

The release script's generic browser line remains **NOT-RUN**. The independently executed
presentation matrix below is separate and is not silently folded into that script's result.

## Actual presentation browser matrix

The app was served with `npm start -- --host 127.0.0.1 --port 8096`. The existing local Playwright
1.64.0-alpha package and headless Chromium 155.0.8059.12 ran
`node /tmp/kilo/bioprinting-presentation-matrix.mjs`, which invoked the repository suite in three
fresh browser contexts. `docs/browser-presentation-2026-11-16.json` is the exact runner-produced
output (SHA-256 `12b10ca4e55640fdc8855ffd55f3788fc95a4365e8035038ea15d6a16a22d286`).

| Environment | Required/observed status | Checks | Page errors | Scenario bytes before/after | Overflow |
|---|---|---:|---:|---:|---|
| Chromium, 1280×720 | pass / pass | 9/9 | 0 | 2,955 / 2,955 | none (1280/1280) |
| Chromium, 390×844 | pass / pass | 9/9 | 0 | 2,955 / 2,955 | none (390/390) |
| Chromium, 1280×720, WebGL disabled before startup | blocked / blocked | 1 blocked | 0 | not applicable; controls not exercised | not claimed |

The two graphical passes recorded matching diagnostics for construct scale, model-field
representation, x/0.5 cut plane, reduced motion, cut-plane-off and motion-system. The disabled case
reported `graphics.webgl:false` and the actual fallback error; it was not allowed to pass. Matrix
status `pass` means those three expected environment outcomes were observed, not that WebGL-disabled
presentation passed.

Only the presentation part is claimed for this increment; the earlier drafts artifact remains a
separate result. Convergence, exchange, provenance and exploration browser parts were not run here.
Firefox, WebKit, physical devices, assistive-technology review and owner visual review were not run.
Citation/scientific and external claims review, live Blender/providers, owner release approval and
deployment remain open. No scientific, biological, clinical, safety or publication-readiness
conclusion follows from these software checks.

# Agent-run verification — draft editing increment, November 15–16, 2026

This is a historical software checkpoint. It does not establish scientific, biological,
clinical or safety validation and does not represent owner review or publication approval.

## Baseline and final local gates

Starting state: clean branch `continuation/2026-11-04-versioning`, HEAD
`feda2e34023ac4783c937267c6164d333cfe0862`. The existing focused UI baseline (`node --test
tests/research-draft-ui.test.js tests/research-cockpit-ui.test.js`) passed **8/8**. Full baseline
`npm test` passed **329/329**, and baseline `npm run check` covered **180 modules**; no
pre-existing failures were observed.

The November 16 independent-review follow-up added three initially failing regressions: conflicting
external content against an owner-reviewed same-ID record, an intervening workspace update after
load, and lossless untouched arrays containing padding, embedded newlines and commas. Save now
refuses any full-record baseline/current conflict with a reload diagnostic and decides review
preservation against the accepted final target. Untouched list serializations reuse exact baseline
arrays; genuinely changed controls are still parsed and clear review. All three regressions pass.

| Final command | Observed result |
|---|---|
| `node --test tests/research-draft-ui.test.js tests/research-cockpit-ui.test.js tests/browser-verification-suite.test.js` | 18 passed, 0 failed, 0 skipped |
| `npm test` | 339 passed, 0 failed, 0 skipped |
| `npm run check` | 181 project modules syntax checked |
| `npm run provenance:check` | PASS; existing manifest matches closure, no rebuild |
| `PYTHON=/home/vscode/.local/bin/python3.12 npm run verify:exchange-parity` | 16/16 PASS |
| `npm run verify:release` | 24 PASS lines, 6 explicit NOT-RUN gates; 161 candidate files |
| `git diff --check` | PASS, no diagnostics |

The release script's own generic browser line remains **NOT-RUN**. The independently executed,
drafts-only browser evidence below is separate and does not alter that output.

## Drafts-only browser matrix

Evidence: `docs/browser-controls-2026-11-15.json`, generated from actual output after all three
environments passed. The app was served with `npm start -- --host 127.0.0.1 --port 8096`; the
existing cached Playwright/Chromium 155.0.8059.12 toolchain invoked
`createBrowserVerificationSuite({baseURL:'http://127.0.0.1:8096/', part:'drafts', viewport})`.
No package or browser installation occurred. The Kilo Playwright endpoint itself was unavailable
because its configured Chrome binary was absent, so it was not used for the passing artifact.

| Environment | Top-level status | Checks | Page errors | Download bytes | Scenario bytes | Overflow |
|---|---|---:|---:|---:|---:|---|
| Chromium, 1280×720 | pass | 9/9 | 0 | exact 2,626-byte match | unchanged 2,955 | none (1280/1280) |
| Chromium, 390×844 | pass | 9/9 | 0 | exact 2,626-byte match | unchanged 2,955 | none (390/390) |
| Chromium, 1280×720, WebGL disabled before startup | pass | 9/9 | 0 | exact 2,626-byte match | unchanged 2,955 | none (1280/1280) |

Each run actually created and visibly edited a local draft, refused an invalid Save, previewed and
applied `tests/fixtures/research-exchange/minimal.json`, loaded all 20 editable imported fields and
two alternatives through the cockpit callback, verified no imported workspace record before
explicit Save, edited the imported title before Save, and retained the neighboring local draft. The
actual 2,626-byte downloaded bundle was parsed and checked for the edited title, original `agent`
creator, unchanged lineage/reference arrays and revision `1`, plus `unreviewed`/null-reviewer
metadata. Each run generated two planned-only queries with zero external requests. WebGL-disabled
diagnostics reported `webgl:false`; disabled graphics were not treated as a blocked non-graphical
drafts check.

## Scope and remaining gates

Only the `drafts` browser part is claimed. Convergence, exchange, provenance, exploration and
presentation browser parts were not run in this increment. Firefox, WebKit, physical mobile
hardware, assistive-technology review and owner visual review were not run. The WebGL-disabled run
used a canvas `getContext` override, not a graphical presentation test.

The release script explicitly left citation claim-support review, external claims-scanner review,
live Blender isolation, owner release approval and deployment NOT-RUN. Live provider execution was
not called; generated queries remained planned. No dependencies, containers, commits, pushes,
merges, tags, deployments, provenance rebuilds or generated-query executions occurred. Historical
results below remain historical and are not substitutes for this checkpoint.

# Agent-run verification - November 3, 2026 (verification close-out + magnified viewport)

Agent-run software checks, not scientific validation. Workbench: `npm test` 273 passed /
0 failed (263 at the B-G close, 184 at the Phase A baseline), `npm run check` 156 modules,
`npm run provenance:check` fresh, `git diff --check` clean, `npm run verify:release`
automated checks pass. ResearchDesk: `test_bioprint_exchange.py` 11/11, now including
cross-language golden fixture digests pinned byte-identically on both sides (4 bundle
canonical sha256s, 1 exact-byte artifact sha256, 1 canonical vector);
`test_regen_desk.py` unchanged at 30 run with the same 3 failures that reproduce on a clean
HEAD worktree. Evaluator and scenario /13 files byte-identical (pre/post SHA-256); /14 stays
rejected.

Browser verification ran in bounded halves through the Playwright code runner (60 s per-run
cap; `scripts/browser-smoke-phases-cde.js`): half c-d passed all 7 checks (scale switching
with the explicit scale-unknown label; overlay cap 4 with complete legends and 5th-overlay
rejection; magnified inset toggle visible in diagnostics; WebGL health and fallback-banner
state; sweep completion with ranges/slopes-only summary; sweep cancel delivering zero rows
while retaining the last summary, with zero scenario writes; keyboard activation
equivalence). Half e passed all 3 checks (import preview inert with scenario bytes unchanged;
hostile title rendering as raw text after explicit apply; export/reimport idempotent
round-trip with exports staying not-approved; three cross-sections with quoted bands and
disclaimers). Both halves: no horizontal overflow at 390 px in all four areas, zero page
errors. The Phase A harness `scripts/browser-smoke.js` was verified earlier this session and
was not re-run in this cycle.

The >=10-cycle settled resource matrix (`docs/resource-matrix-run-2026-11-03.json`) ran as
five bounded 2-cycle runs (recorded deviation: the planned two-half split exceeded the
runner cap): 60 samples across lab/treedome x low/balanced/high at 1440x1000, settled = two
identical consecutive samples 250 ms apart. Counts are deterministic per position-in-run
(cold first cycle and warm second cycle series each reproduce exactly across all five runs;
warm-up delta is cache-only). Settled-cycle counts only - not a GPU-leak certificate, no FPS
claims; counts are app-state dependent (the earlier 316/19/584 figure was measured in a
different app state and is not directly comparable).

New this cycle: `src/magnified-viewport.js` (single-WebGL-context scissored inset, narrowed
22-degree FOV, unit-tested fitting/scissor-restore/degenerate-bounds guard) and
`src/vascular-cross-sections.js` (three schematic cross-sections quoting the 100-300 um and
10-50 um bands and keeping the connection gap explicit; textContent-only rendering tested
against XSS-style strings). Cross-language golden digests: `golden-digests.json` byte-copy
in both fixture directories, asserted by both test suites.

Standing not-run gates: owner visual review (evidence produced here for that review),
citation/scientific review, live-provider demonstration (owner credentials), deployment.

# Agent-run verification — 2026-11-01

## Phases B-G (domain registry, multiscale, exploration, cockpit, ResearchDesk) — November 3, 2026 (uncommitted)

Agent-run software checks, not scientific validation. Workbench: `npm test` 263 passed / 0
failed (from 184), `npm run check` 150 modules, `npm run provenance:check` fresh, `git diff
--check` clean, `npm run verify:release` automated checks pass. Sibling ResearchDesk
(`/workspace/regen-workbench`, tree verified idle first): `test_bioprint_exchange.py` 10/10,
`test_public_desk.py` 4/4; `test_regen_desk.py` 30 run with the same 3 failures that reproduce
on a clean HEAD worktree (pre-existing campaign/validation issues, untouched by this work).

B: seven-model registry with unit/quantity contracts, exact direct-call identity tests,
canonical-bytes/SHA-256 provenance with golden vectors, ModelRun lifecycle, dependency
manifest (`assets/model-provenance.json`) with fail-closed staleness check; evaluator and
scenario files byte-identical (pre/post hashes compared). C: pure presentation state,
discrete multiscale views (cell view labelled scale-unknown), <=4 bounded overlays on proxy
geometry with legends, `getFieldSnapshot` cloning; invalid CSS `padding-block` fixed. D:
bounded sweeps (<=100 points; box-oxygen <=17 resolution / 25 points) in a dedicated worker
with explicit cancel and stale-generation suppression; summaries are ranges/slopes only. E:
hypothesis cards with 2-8 competing alternatives, exchange bundles (preview-first, idempotent
duplicates, conflict-blocking, stale rejection), XSS-inert cockpit rendering, fixtures
minimal/roundtrip/conflicts/invalid. F/G: Python mirror adapter with identical bounds,
atomic Desk import with rollback (save-failure injection restores exact store), zero `submit`
calls during import (call counter test), 5 MiB exchange routes beside the untouched 64 KB
general cap, receipt statuses preserved verbatim (partial/interrupted/submission-unknown
never relabelled), selected-result export excluding notes.

Standing not-run gates: browser smoke for the new C/D/E UI (harness 60 s cap; unit-level DOM
stub tests pass), the >=10-cycle resource matrix and owner visual review (Phase A gaps),
citation/scientific review, live-provider demonstration (needs owner credentials),
deployment. Cross-language golden digest pinned on both sides for portable values; artifact
integrity hashes exact producer bytes. No commits, pushes or publication performed.

## Phase A instrument hardening — November 3, 2026 (uncommitted; owner Gate A pending)

Agent-run software checks, not scientific validation. Node v24.18.1: `npm test` 184
passed, 0 failed/skipped (up from 173); `npm run check` 121 modules; `git diff --check`
clean; `npm run verify:release` automated checks pass. New pure modules frame-policy.js
and scenario-application.js with tests; camera-rig bounds fitting with corner-projection
tests; browser evidence (layout 400 px viewer top / 320 px scene at 1280x720, 3-cycle
resource stability 316/19/584, measured frame suspension/resume, keyboard/deep-link/WebGL
fallback/reduced-motion checks, decoded-screenshot contrast numbers) is recorded in
`VISUAL_DESIGN.md`. Scenario /13, scientific evaluators and migration contracts are
unchanged; /14 remains rejected. The smoke script was executed as two sequential halves
because the local MCP runner caps a single run at 60 s; both halves passed all assertions.
No owner acceptance, publication, commit or biological validation is implied.

## Focused instrument follow-on — November 3, 2026

Local uncommitted candidate; agent-run software checks, not scientific validation.
Node v24.18.1: 173 tests passed, 0 failed/skipped; 117 modules syntax checked;
whitespace and automated release verification passed. Browser evidence, screenshots,
resource counts and remaining limitations are in `VISUAL_DESIGN.md`. This supersedes
that document's earlier browser-blocked record, not the historical checks below.
Scenario /13 retained; older migration notices repaired; /14 rejected. No owner
acceptance or publication implied.

## Local 0.7.0-dev follow-on — uncommitted and unpublished

Owner authorized implementation only. Personal learning project with AI assistance.
Software/source checks are agent-run, not biological validation or independent domain
review. No numerical model equations changed.

### Reproduced findings and fixes

- New tests reproduced null worker-envelope and null reply-handler crashes, then passed
  after guards. Added error/messageerror, bounded timeout, postMessage, unsupported-kind
  and repeated-disposal tests.
- Deferred-client UI tests confirm new file intent rejects stale fit updates, clearing
  wins over a delayed file, and failed refit removes old success/actions. Fit inputs are
  cloned/generation-checked; nonconverged results cannot be applied.
- New equipment regression reproduced invalid-root disposal and double disposal after
  late completion; fixed without changing geometry, GLB hashes or fallbacks.
- Blender cancellation now requires FINISHED. Connected Blender 5.1.2 exercised CANCELLED
  and FINISHED using an injected exporter, restored scene, preserved foreign object,
  selection and active-object fingerprints, and removed its temporary empty scene.
  No .blend or GLB written. Full four-asset regeneration was not rerun.
- Scenario /3 validates learning inputs, /2 strictly adds defaults/warning and /1 retains
  reset semantics. Preparation validates slab arithmetic before commit. UI commit
  exceptions attempt restoration of prior canonical state; rollback failure not injected.

### Actual checks

- Node 24.18.1: `npm test`, **66 passed, 0 failed, 0 skipped** (51-test baseline).
- `npm run check`: **40 project modules**. Six Python sources compiled without bytecode
  using external Python 3.12 runtime. No install or Docker layer.
- `npm run verify:release -- --out /tmp/bioprint-release-verification.json`: tests, syntax,
  version, evidence contract, four GLB hashes, whitespace and allowlisted inventory pass.
  This script deliberately does NOT certify browser/source/claims/Blender/authorization
  or deployment automatically; its corresponding fields remain not-run.
- Six research DOIs resolved November 1, 2026, no registry flags; no expected-title MATCH
  requested. Claim review used PMC browser text and Europe PMC XML where fetches were
  challenged. Official NHGRI/ATCC pages read. Claim locators/limits are in
  cell-evidence-audit.json; no recipes, figures or datasets copied.
- Claims scanner: **exit 1, one HIGH disclosure-removed false positive**, 0 MED/LOW,
  0 missing limitations. Footer disclosure remains visible; version-line replacement
  triggered the scanner. This is **not a clean scan**.
- Connected Chromium root preview: gates, moving printhead, slab example/clear, fit/apply
  and /3 restore passed; zero page errors in normal smoke. Actual download event used
  `bioprinting-scenario.json`. Learning edits left storyboard/analysis settings unchanged.
  Invalid learning input retained prior state; /2 and /1 migrations paused with warnings.
- Keyboard selection and explicit unknown timing passed; 390px viewport had no horizontal
  overflow. Native labels/status regions and timing table inspected.
- Individual failure tests passed: blocked worker leaves learning/export usable; blocked
  printer GLB falls back while three others load; no WebGL leaves learning and /3 export
  available. Simulated `/bioprinting-workbench/` route loaded four GLBs, learning and a
  converged worker. This is a routed local test, not deployed-site verification.
- Combined browser failure batch exceeded the 60-second tool timeout; cases rerun
  individually. Dynamic smoke-helper import was unsupported; equivalent direct actions
  executed instead. Neither unsuccessful attempt counted as a passing test.

No exhaustive accessibility audit, every asynchronous file race, full four-asset Blender
rerun or deployed-site test is claimed. Source reading does not establish universal cell
rates, cancer prevention, mutation reversal or organ-production time. Candidate inventory
is not an upload. Nothing staged, committed, pushed or published; Pages main/root risk remains.

## Local four-milestone extension — not committed or published

Agent-run checks on November 1, 2026, Node v24.18.1:
- `npm test`: **51 passed, 0 failed, 0 skipped**. Analytical slab tests preserved.
- `npm run check`: **29 authored/test/script modules** passed syntax checking.
- Blender 5.1.2: four GLBs generated twice; stable scene/mesh/material counts,
  foreign scene object/material/selection/active-object fingerprints unchanged;
  forced exporter exceptions restore active scene. No `.blend` saved. Historical
  v0.3 isolation claims were qualified: the old operator path did not establish
  untouched selection/active-object state. Legacy asset scene retained/renamed.
- GLBs: 366,168 bytes combined; manifest hashes, GLB chunks/accessors, names,
  required parts and budgets checked. Python sources compiled without bytecode files.
- PCG true residual, zero RHS, exhaustion and breakdown checked. Box symmetry,
  zero demand, flux balance, analytical slab-x, manufactured all-face solution.
  Grid 9/17/33 max errors: slab 0.00617284 / 0.00173010 / 0.000459137;
  smooth manufactured 0.0102161 / 0.00285077 / 0.000755592 (second-order refinement).
- Scalar fitting: exact synthetic recovery, boundary-only unidentifiability,
  incompatible estimates, matching boundary modes, overflow and bounded parsing.
- Network: analytical series/parallel/reversed/zero-flow comparisons, unanchored
  component rejection, node conservation and global balance.
- Scenario: canonical v2 round-trip, strict inputs, gates, conflicting controls,
  legacy reset/warning and invalid-input rejection. Worker supersession/disposal
  and creation failure tests.

Headless Chromium with real WebGL, agent-operated (not owner review):
- Persisted `scripts/browser-smoke.js` completed nine grouped checks: layout, legacy
  slab example/clear, gates, moving deposition head, synthetic 3D fit/explicit apply,
  scenario round-trip, invalid-import atomicity, 390px no overflow and no page errors.
  Its tool response timed out at 60 seconds; the completion report was subsequently
  read from the page (57,312 ms, all nine checks recorded), not inferred from timeout.
- Independently checked file download schema /2 with raw points and no derived field;
  unequal resistance gives inverse branch-flow ratio; channels off reports disabled;
  zero drive gives zero edge flows.
- Blocked incubator GLB retains its fallback while other assets/analyses load.
  Forced WebGL failure leaves box and flow usable; blocked Worker leaves other
  panels usable. Simulated Pages-style subpath loads worker and all four GLBs.
- Default box center 0.7746077515; infinity residual 6.21e-11, flux imbalance
  7.90e-14. Synthetic analytical point fixture (q=1.2, off-grid) fits 1.19765637
  on grid 17; this small discrepancy is discretization/interpolation error, not
  a real measurement result. Grid 33 slab-x finished in about 6.05 seconds including
  UI/tool overhead under headless rendering. No real-time performance guarantee.
- Observed loaded stage-0 counters 493 draw calls / 249 allocated geometries /
  16 textures after visiting deposition (counters are history/stage-dependent).
  No controlled same-state v0.3 performance comparison was performed.
- Desktop equipment/analysis screenshots inspected; new preview generated locally.

No new biological literature claims or sources were introduced. Existing evidence
ledger/citations were retained; new equations are explicitly mathematical references.
Claims scanner final result: 1 HIGH (footer disclosure-removed), 0 MED, 0 LOW,
0 missing statements. The one finding is a reviewed false positive: the footer
line was split/version-edited but its AI disclosure is byte-identical and visible.
The scanner exits 1; this is not reported as a clean automated scan.

Not tested: Safari/Firefox, physical/mobile devices, assistive-technology audit,
continuous performance or physical equipment, real measurement data, owner visual
approval, flow–oxygen coupling or biology. No Docker run or dependency installation.
No commit, push, Pages publication, or published-version bump was performed.

## v0.3 — Blender-authored bioprinter asset (resumption)

Authored `assets/bioprinter.glb` in the owner's Blender 5.1.2 through the Blender MCP
connection: 39 `Printer_*` meshes, 6 PBR materials, 235,084 bytes, embedded buffers,
authored in a separate scene with the user's scene restored afterwards (verified in the
export log). An initial export wrongly contained the user's active scene (robot field
content); this was caught from the log and corrected by activating only the asset scene
for the export — the corrected GLB was parsed on the Linux side and contains no foreign
nodes. `assets/author_bioprinter.py` is the reproducible source; no `.blend` was saved.

On Node v24.18.1, `npm test` passed **33 tests, 0 failed, 0 skipped** (30 prior plus 3
GLB structure/provenance tests: glTF 2.0 header/length, embedded buffers, only `Printer_*`
nodes, no printhead in the static asset, vendored loader dependencies present);
`npm run check` passed. Browser checks (headless Chromium, real WebGL): GLB loads
(`printerAsset = glb-loaded`), gating and stage seeks still work, the reveal toggle hides
GLB glass, perfusion renders, a deliberately blocked GLB request falls back to the
procedural printer, and there were **0 console errors**. The full-page preview was
refreshed from the real render. The claims scanner's one HIGH remains the documented
false positive on the footer version-label line (v0.2 → v0.3); the AI-assistance
disclosure is unchanged.

Not tested: visual/photorealistic quality assessment by the owner, Safari/Firefox,
physical devices, or biological behavior of any kind.

## v0.2 — gated procedure walkthrough, measurement import, fidelity pass (owner-requested)

On Node v24.18.1, `npm test` passed **30 tests, 0 failed, 0 skipped** (16 prior plus 9
procedure and 5 calibration tests); `npm run check` passed for all six runtime modules.
New unit coverage: step/stage coverage and unique ids, DOI-shaped citations, a wording
guard over step titles/purposes/check labels, gate unlock order, `clampTime` behavior,
`setMode` validation, summary counts, calibration schema rejection cases, exact synthetic
recovery of the slab demand (`q = 1.2` within 1e-9), noisy-data spread and out-of-domain
flagging. `citation-check/scripts/refcheck.py` re-verified both DOIs against their
registry titles on 2026-11-01 (2 matches, 0 needing attention); the Grigoryan in-vivo
attribution was additionally checked against the paper's PubMed abstract, and the Kolesky
workflow attributions against the open-access text. The claims scanner reported no MED/LOW
findings and one HIGH `disclosure-removed` hit that was reviewed and kept as a documented
false positive: the flagged line is the footer, whose version label changed from v0.1 to
v0.2; the AI-assistance disclosure text in that line is byte-identical and fully
preserved. The scanner's removed-line rule mechanically re-triggers on any edit to that
single-line footer, so the honest resolution is this note rather than reverting to a
stale version label or weakening the disclosure. No statement was weakened.

Browser verification (headless Chromium, real WebGL): **18 grouped checks passed** —
gated mode by default with stages 1–4 locked and their buttons disabled; timeline capped
at the active gate; stage-0 checkpoints unlock stage 1; playback advances and pauses
exactly at the gate (time = 1.999, playing = false); the free-exploration toggle unlocks
all stages, and returning to gated clamps time back to the gate; "View in simulator"
seeks unlocked stages; the calibration example loads (q ≈ 1.186 for the synthetic pairs)
and appears in diagnostics and the exported JSON together with the procedure summary;
an invalid file shows a friendly error; clear returns to no-dataset; restart resets
checkpoints while keeping the mode; the renderer reports the PMREM room environment and
17 textures; 390 px mobile has no horizontal overflow; a forced-WebGL-failure page keeps
the gating and calibration panels usable. A full-page screenshot was captured and
`docs/preview.png` refreshed from the real render. No JavaScript console errors occurred.

Not tested: Safari/Firefox, physical devices, assistive-technology audit, frame-rate
guarantees (headless playback ran slower than real time), and any biological, mechanical
or fluid behavior. The Blender→GLB asset path remains a documented follow-up.

## Oxygen reference and visual upgrade (subsequent local changes)

On Node v24.18.1, `npm test` passed **16 tests, 0 failed, 0 skipped**;
`npm run check` passed. The five added oxygen tests check the analytical model's
boundaries, symmetry, zero-demand limit, center, finite-difference curvature,
flux balance, validation and provenance. This is mathematical verification, not
calibration against measurements. The claims scanner reported no findings.

In headless Chromium with WebGL, agent-run browser checks exercised the oxygen
slider and graph, export of the reference model, 3D stage selection, and a
390-pixel mobile viewport. A forced WebGL failure displayed the fallback while
the oxygen controls remained usable. A screenshot was inspected in temporary
storage; the older checked-in preview represents the previous version. The
procedural geometry has more equipment details, but remains non-photorealistic.
The Kolesky DOI was rechecked against its title on 2026-11-01: 1 match, 0 errors.
No experimental dataset was used, and no new research source was introduced.

These checks concern software behavior, not scientific or biological validation.

## Automated checks

- `npm test` on Node v24.18.1: **11 passed, 0 failed, 0 skipped**.
- `npm run check`: syntax checks passed for all three authored runtime modules.
- `git diff --check`: no whitespace errors.
- `citation-check/scripts/refcheck.py` for both cited DOIs on Python 3.12.16:
  **2 resolved, 0 not found, no flags**. Titles agree with the source ledger.
  Registry output is preserved as `citation-check.json`; resolution alone does not
  establish support for a scientific claim. Primary full texts were also opened.
- `regen-guardrails/scripts/claims_scan.py`: no HIGH/MED/LOW wording findings and no
  missing statements after making the AI-assisted disclosure machine-readable.
  The new MIT `LICENSE` is flagged as a tripwire; it is newly created for this requested
  project, not a modification or removal of a pre-existing repository's license.

System Python 3.12.3 was missing standard-library modules (`dataclasses` and `http.server`)
in this container. The citation scan, claims scan and static preview server therefore used
the already-existing Python 3.12.16 runtime at
`/home/vscode/.cache/venvs/courselab/bin/python`; no sibling source was modified or package
installed. Node tests run directly without dependencies. Docker/Compose was not run;
Docker and the reservation controller are unavailable in this legacy workspace environment.
The new independent sibling tree was created here; existing active project trees were
read only. Infrastructure generation/controller state was not changed.

## Browser checks

Headless Chromium through the connected Playwright browser, real WebGL renderer:
**16 grouped checks passed**:

1–5. Each of the five stage buttons selects its corresponding sampled stage.
6. Layer count changes actual geometry: 6 to 9 layers, 42 to 63 filaments.
7. Spacing changes actual geometry: spacing 0.24 with 9 layers gives 99 filaments.
8. Disabling channels sets illustrative flow to zero.
9. Zero perfusion independently stops illustrative flow.
10. Human context displays the explicit integration-not-established warning.
11. Scrubbing to 2.5 produces the expected 0.3 scripted occupancy.
12. Playback advances time; pause control works.
13. Three camera presets and scaffold-reveal toggle operate.
14. Downloaded JSON parses and retains seed and selected context.
15. 390 × 844 mobile viewport has no horizontal overflow.
16. Forced WebGL failure shows a useful fallback and keeps stage controls functional.

Visual inspection: lab overview and close construct/perfusion scene at desktop resolution;
mobile layout captured. The checked-in `preview.png` is an actual browser screenshot of
the rendered prototype, not a concept image. Initial Three.js deprecated soft-shadow warning
was corrected to PCFShadowMap. Headless GPU readback performance warnings were observed;
no runtime JavaScript errors occurred in the functioning renderer checks. High draw-call
count remains a performance improvement opportunity; no frame-rate guarantee is made.

No Safari, Firefox, physical phone, assistive-technology audit, calibrated mechanics,
fluid simulation, oxygen solver, tissue experiment, physical printing or transplant tested.
## 0.8.0-dev local follow-on (agent-run, November 1, 2026)

Owner authorization: the 2026-11-01 second instruction ("you can have actionable
laboratory recipes. Don't have a gated workstream.") revised the procedure boundary;
`AGENTS.md` was updated as the first implementation step. Everything below is local;
no commit, push or publication was performed.

Delivered: species-separated human/mouse cell systems and method comparisons
(`src/repair-research.js`); three published-method reference recipe cards with 43
provenance-bound parameters (`src/method-recipes.js`,
`docs/METHOD_RECIPES.md`, audit `docs/method-recipes-audit.json`); the independent
hypothetical time comparison (`src/planning-comparison.js`); scenario schema `/4`
with strict `/3`, `/2` and warned-reset `/1` migrations; the environment module with
lab parity and the original fan-inspired Treedome theme (`src/environment.js`,
`docs/ENVIRONMENTS.md`); new learning/research/recipe UI panels.

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **83 passed, 0 failed** (up from 66;
  the 16 walkthrough gate IDs and all prior contracts are unchanged).
- **Syntax:** `npm run check` — 52 modules syntax-checked.
- **Release contract:** `npm run verify:release` — PASS on version consistency
  (0.8.0-dev footer/package), evidence contract, repair-research contract,
  method-recipes contract, asset hashes, whitespace (`git diff --check`), unit tests,
  syntax and the 68-file allowlisted inventory; browser/citation/claims/Blender/
  owner-approval/deployment checks remain explicitly not-run by that script
  (`/tmp/vr-run.log`).
- **Browser (connected Playwright at 127.0.0.1:8096):** page loads with 0 console
  errors; recipe cards render with parameter tables (19 rows for the default
  human-MSC selection); category switch defaulted the system (ipsc -> human-ipsc) and
  the Halliwell card shows the 15 µM formulation with linked adverse evidence; the
  hypothetical comparison computed 100 vs 80 as 20 h (20.0%); Treedome switch reported
  `fictional: true` with attribution containing "SpongeBob SquarePants" and
  "Unofficial", and returned to lab cleanly; the `/4` export carried
  environment/system/method/comparison with no derived outputs; the `/4` fixture import
  restored theme, mouse-esc system, method and comparison; an invalid import retained
  state atomically; 390 px viewport showed no horizontal overflow. Screenshots:
  `/tmp/cline-playwright/bioprint-v08-lab.png`, `bioprint-v08-treedome.png`.
- **Claims scanner: not-run this round.** The container's Python 3.12 distribution is
  incomplete (`dataclasses` and `xml` stdlib modules are absent), so the advisory
  `claims_scan.py` could not execute. Compensating mechanical checks ran instead: the
  recipe validator enforces third-person phrasing, second-person/unsafe-wording
  blocklists and per-parameter source+locator provenance at module load (covered by
  unit tests), and the README/footer AI-assistance disclosure is unchanged — the only
  footer edit is the version label. The previously documented HIGH
  footer-disclosure false positive applies to this same one-line edit pattern.
- **Not performed:** laboratory execution, independent scientific review, commit,
  push or publication. Recipes are cited research descriptions, not treatment
  instructions; adverse mouse evidence ships beside human nucleoside claims; no
  timeline acceleration for organ production is claimed anywhere.

## 0.9.0-dev local follow-on (agent-run, November 1-2, 2026)

Owner authorization: "plan for what's next and then implement. Don't censor yourself.
This is just simulation." (2026-11-01) — interpreted as license for clearly-labeled
speculative simulated content; measured-versus-theory tagging, provenance and adverse
evidence are accuracy features and remain. The 0.7.0-dev/0.8.0-dev tree was committed
(`3e58f62`) and pushed to `main` under the same instruction ("go ahead and update the
github repo"); GitHub Pages served v0.8.0-dev immediately (verified by fetching the
live site). The push used the owner's existing `gh` CLI credential helper
(`gh auth git-credential`) for one command; no credentials were copied or stored
anywhere new.

Delivered: the simulation-labeled hypothetical expansion-theory explorer
(`src/acceleration-theory.js`, `src/acceleration-theory-ui.js`,
`docs/ACCELERATION_THEORY.md`), scenario `/4` extended in place with the
`expansionTheory` learning record (older-shape `/4` was never published), `/3` and
`/2` migrations defaulting it, the excluded genome-instability lever (shown, never
selectable), measured anchors from already-reviewed claims, and the
version bump to 0.9.0-dev.

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **88 passed, 0 failed**
  (up from 83; +5 expansion-theory contracts; all prior contracts unchanged).
- **Syntax:** `npm run check` — 56 modules syntax-checked; `git diff --check` clean.
- **Release contract:** `npm run verify:release` including the new
  acceleration-theory catalog check (PASS reported below after the run recorded in
  this section).
- **Browser (connected Playwright at 127.0.0.1:8096):** footer reads v0.9.0-dev; six
  mechanism cards render with measured anchors and adverse evidence; the excluded
  lever checkbox is disabled; entering 1e6→1e12 cells, 24 h doubling, 4 h overhead,
  baseline fraction 0.4 and rescued fraction 0.72 with the attrition-rescue mechanism
  produced the decomposition ("Doublings needed: 19.93 … Passages: 10 … Attrition
  adds 4.74 replacement doublings (fraction used 0.72; baseline 0.4)"); notices
  include "Simulation theory only" and "No organ-production timeline"; the `/4`
  export carries the `expansionTheory` inputs with no derived outputs
  (no `totalHours`/`hoursSaved`); 0 console errors.
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the
  0.8.0-dev section). Compensating mechanical checks: every mechanism anchor and
  adverse link is validated against the reviewed evidence catalog at module load and
  in tests; all theory prose is labeled hypothetical/simulation; adverse evidence
  remains beside benefit framing; no treatment instruction for any person or animal
  was added.
- **Live Pages verification (after commit `a58062d` was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page
  with footer "Bioprinting Workbench / v0.9.0-dev", the HYPOTHETICAL EXPANSION THEORY
  panel with all nine inputs, the mechanism-card container, and the
  `docs/ACCELERATION_THEORY.md` link; `/src/acceleration-theory.js` (13,560 bytes,
  six mechanisms including the excluded lever) and
  `/docs/ACCELERATION_THEORY.md` (with [measured]/[theory] tags) are both served.
  Deployment propagated within minutes of the push.
- **Not performed:** laboratory execution, independent scientific review. Commits
  `3e58f62` (0.7/0.8) and `a58062d` (0.9) were pushed to `main` under the owner's
  2026-11-01 repo-update authorization; Pages published both automatically. No tag or
  release object was created.

## 0.10.0-dev local follow-on (agent-run, November 2, 2026)

Owner authorization: "Further develop this project repo such that our bioprinting can get us
closer to eternal youth. Plan, seriously, in immense detail, without censoring yourself,
then carry out on that plan." (2026-11-02) — interpreted, like the 2026-11-01 "Don't censor
yourself" instruction, as license for clearly-labeled speculative simulated content with
accuracy intact. The four new geroscience sources (hallmarks of aging 2013 and 2023, Ocampo
partial reprogramming 2016, Conboy parabiosis 2005) were fetched from the Europe PMC REST
API on 2026-11-02 and every claim is verbatim-quoted in docs/aging-evidence-audit.json
(tested against the runtime catalog); mouse findings stay species-separated; no
eternal-youth, life-extension, treatment or timeline claim is made; the
whole-body-including-brain lever is shown and never selectable.

Delivered: the simulation-labeled longevity & aging-barrier module
(src/aging-evidence.js, src/longevity-theory.js, src/longevity-theory-ui.js,
docs/LONGEVITY_THEORY.md, docs/aging-evidence-audit.json), scenario /5 with the
longevityPerspective learning record (the /4 shape was already published, so a strict
/4 to /5 migration ships with truthful warnings; /3 and /2 chain through it), and the
version bump to 0.10.0-dev.

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **96 passed, 0 failed** (up from 88;
  +8 longevity/aging contracts; all prior contracts unchanged).
- **Syntax:** `npm run check` — 62 modules syntax-checked; `git diff --check` clean.
- **Release contract:** `npm run verify:release` — all PASS including the two new checks
  (aging-evidence contract, longevity-theory contract); allowlisted inventory 76 files.
- **Browser (connected Playwright at 127.0.0.1:8096):** footer reads v0.10.0-dev; the
  HYPOTHETICAL LONGEVITY THEORY panel renders six barrier cards with measured anchors and
  the excluded whole-body-including-brain lever disabled; entering fraction 0.25, 3 organs,
  10-year cadence, 60-year horizon and selecting the systemic-aging barrier produced the
  decomposition ("Addressable ceiling: 0.25 ... Untouched in principle: 0.75 ... 3 organs x
  6 replacements each = 18 printed-organ transplants across 60 years (~0.3 per
  person-year). That is a factory plan, not a rejuvenation plan."); notices include "No
  reviewed source demonstrates eternal youth"; 0 console errors.
- **Export purity:** covered by unit tests — the serialized /5 state carries the
  longevityPerspective inputs and no derived outputs (no totalReplacements, no
  addressableCeiling).
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the 0.8
  section). Compensating mechanical checks: every aging claim quotes the fetched abstract
  verbatim in the shipped audit (tested), species separation is enforced by the catalog
  validator and UI labels ("mouse study — never transferred to human outcomes"), all theory
  prose is labeled hypothetical/simulation, adverse/limiting evidence ships beside benefit
  framing, and no treatment instruction for any person or animal was added.
- **Live Pages verification (after commit `3ff6630` was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with
  footer "Bioprinting Workbench / v0.10.0-dev", the HYPOTHETICAL LONGEVITY THEORY panel with
  all four inputs, and a "Version 5 restores ... longevity perspective" restore note;
  `/src/longevity-theory.js` (12,151 bytes, six barriers including the excluded lever and
  the evaluator) and `/docs/LONGEVITY_THEORY.md` (with [measured]/[theory] tags and the
  excluded-lever section) are both served. Deployment propagated within minutes of the push.
- **Not performed:** laboratory execution, independent scientific review. Commit `3ff6630`
  was pushed to `main` under the owner's 2026-11-02 "carry out on that plan" authorization;
  Pages published it automatically. No tag or release object was created.

## 0.11.0-dev local follow-on (agent-run, November 2, 2026)

Owner authorization: "yeah, I'm curious too about bioprinting for boob jobs versus silicone
bags" and "not censoring and implement/act after planning and get this
sophisticated/advanced/research/cuttingEdge" (2026-11-02) — interpreted per the two prior
rulings as clinical-language speculative teaching content with the adverse record beside
every benefit. Twelve abstracts were fetched from the Europe PMC REST API on 2026-11-02 and
every claim is verbatim-quoted in docs/applications-evidence-audit.json (tested against the
runtime catalog); augmentation in healthy tissue vs reconstruction after cancer are treated
as distinct risk contexts the module computes neither; no safety comparison, recommendation
or treatment claim is made; the unregulated-injectables lever is shown and never selectable.

Delivered: the applications & breast soft-tissue comparison module
(src/applications-evidence.js, src/applications.js, src/applications-ui.js,
docs/APPLICATIONS.md, docs/FABRICATION_ANALOGY.md, docs/applications-evidence-audit.json),
scenario /6 with the applicationsPerspective learning record (the /5 shape was published,
so a strict /5-to-/6 migration ships with truthful warnings; /4, /3 and /2 chain through
it), and the version bump to 0.11.0-dev.

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **104 passed, 0 failed** (up from 96;
  +8 applications contracts; all prior contracts unchanged).
- **Syntax:** `npm run check` — project modules syntax-checked; `git diff --check` clean.
- **Release contract:** `npm run verify:release` — all PASS including the two new checks
  (applications-evidence contract, applications catalog contract); allowlisted inventory
  82 files.
- **Browser (connected Playwright at 127.0.0.1:8096, node static server):** footer reads
  v0.11.0-dev; the applications ledger renders six cards and the breast comparison five
  cards; the excluded unregulated-injectables checkbox is disabled; entering 300 mL, 0.4
  resorption, 3-year regraft, 10-year implant cadence and a 30-year horizon with fat-graft
  and printed-adipose approaches selected produced the decomposition ("One-pass fat-graft
  retention: 300 mL × (1 − 0.4) = 180 mL retained ... the reviewed cohort measured 76.4–84.0%
  retention with cell enrichment ... 10 sessions across 30 years ... 3 implant-related
  interventions ... intervention counts only, never a safety comparison"); 0 console
  errors. The container python3 lacks the http module (documented stdlib breakage), so the
  check used a 20-line node static server instead of `npm start`.
- **Export purity:** covered by unit tests — the serialized /6 state carries the
  applicationsPerspective inputs and no derived outputs (no retainedVolumeML, fatSessions or
  implantInterventions).
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the 0.8
  section). Compensating mechanical checks: every applications claim quotes the fetched
  abstract verbatim in the shipped audit (tested), species separation is enforced by the
  catalog validator and UI labels, all theory prose is labeled hypothetical/simulation, and
  adverse/limiting evidence ships beside benefit framing in every approach card.
- **Live Pages verification (after commit `8d9a565` was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with
  footer "Bioprinting Workbench / v0.11.0-dev", the HYPOTHETICAL APPLICATIONS LEDGER and
  HYPOTHETICAL BREAST SOFT-TISSUE COMPARISON panels with all five inputs, and a "Version 6
  restores ... applications comparison" restore note; `/src/applications.js` (16,403 bytes,
  six ledger entries, five approaches including the excluded unregulated-injectables lever),
  `/docs/APPLICATIONS.md` and `/docs/FABRICATION_ANALOGY.md` are all served. Deployment
  propagated within minutes of the push.
- **Not performed:** laboratory execution, independent scientific review. Commit `8d9a565`
  was pushed to `main` under the owner's 2026-11-02 "implement/act after planning"
  authorization; Pages published it automatically. No tag or release object was created.

## 0.12.0-dev local follow-on (agent-run, November 2, 2026)

Owner authorization: "Can you lay out a research program/framework based off public
literature? … mechanisms that I could guess were relevant/influencial.
Building/stacking/inference… You're welcome to make use of the regen-workbench research
desk and other projects/repos … outline/plan in immense detail, then act upon it."
(2026-11-02) — delivered as a study-planning simulation: BUILD/STACK/INFER over a
thirteen-node literature-anchored catalog. The regen-workbench research desk is cited
read-only as companion method (its six-step question workflow and separate-outcome-domains
rule); that repository was not modified. Four new abstracts were fetched from the Europe
PMC REST API on 2026-11-02 and are verbatim-quoted in docs/geroscience-evidence-audit.json
(tested against the runtime catalog). Stacking is dependency ordering, never effect
multiplication; mouse/review-tier anchors never become human outcomes; no funded program,
protocol, timeline, youth score or treatment claim is made.

Delivered: the research-program framework (src/geroscience-evidence.js,
src/research-program.js, src/research-program-ui.js, docs/RESEARCH_PROGRAM.md,
docs/geroscience-evidence-audit.json), scenario /7 with the researchProgram learning record
(the /6 shape was published, so a strict /6-to-/7 migration ships with truthful warnings;
/5, /4 and /3 chain through it), and the version bump to 0.12.0-dev.

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **112 passed, 0 failed** (up from 104;
  +8 geroscience/research-program contracts; all prior contracts unchanged).
- **Syntax:** `npm run check` — project modules syntax-checked; `git diff --check` clean.
- **Release contract:** `npm run verify:release` — all PASS including the two new checks
  (geroscience-evidence contract, research-program contract); allowlisted inventory
  87 files.
- **Browser (connected Playwright at 127.0.0.1:8096, node static server):** footer reads
  v0.12.0-dev; the HYPOTHETICAL RESEARCH PROGRAM panel renders thirteen node cards with
  evidence tiers, dependencies and anchors; selecting host-integration plus mTOR modulation
  produced the live decomposition ("BUILD — selected: mTOR-pathway modulation
  (rapamycin-class) (mouse-measured); Host integration (theory). STACK — prerequisites your
  selection pulls in: Aging biomarkers …; Functional-tissue verification …; Vascularized-
  volume printing …; Stem-cell supply …; Genome-stability gate … Program evidence floor:
  theory — the weakest-strongest tier in your stack …"); 0 console errors.
- **Export purity:** covered by unit tests — the serialized /7 state carries the
  researchProgram selection and no derived outputs (no programFloor, no prerequisites).
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the 0.8
  section). Compensating mechanical checks: every geroscience claim quotes the fetched
  abstract verbatim in the shipped audit (tested), species separation is enforced by the
  catalog validator, dependency cycles are rejected by the node validator (tested), and
  all program prose is labeled study-planning simulation.
- **Live Pages verification (after commit `82d9b2b` was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with
  footer "Bioprinting Workbench / v0.12.0-dev", the HYPOTHETICAL RESEARCH PROGRAM panel with
  its thirteen-node description and "Version 7 restores ... research-program selection"
  restore note; `/src/research-program.js` (14,539 bytes, thirteen nodes, cycle-checked
  validator and evaluator), `/src/geroscience-evidence.js` and
  `/docs/RESEARCH_PROGRAM.md` (full BUILD/STACK/INFER framework) are all served.
  Deployment propagated within minutes of the push.
- **Not performed:** laboratory execution, independent scientific review. Commit `82d9b2b`
  was pushed to `main` under the owner's 2026-11-02 "then act upon it" authorization; Pages
  published it automatically. No tag or release object was created.

## 0.13.0-dev local follow-on (agent-run, November 2, 2026)

Owner authorization: "Push the bounds? Go through the parts list for the bioprinting and
the cost for each and make visualizations that will display in a browser? The parts list
and prices are for reference. Getting eternal youth / lack of any bodily damage (ie.
from aging)... figuring stuff out on the computer prior to in the physical in which more
is at stake -- okay" (2026-11-02) — delivered as a reference-only hardware cost ledger with
a live SVG chart. No parts list with prices existed anywhere in the workspace, so the
22-part list was authored here (interpretation recorded in implementation_plan.md); the
open-perfusion-rig parametric syringe carriage is cited as the extruder's physical
companion. Public vendor pages (Adafruit, Creality) were attempted for price anchoring
on 2026-11-02 and timed out, so every price carries priceBasis 'authored-estimate' with
the attempts documented; the validator keeps a fetched-list-price path (source URL +
fetch date required) for future anchored numbers. One-time and recurring costs are never
summed; no purchase is recommended; no parts total buys any biological outcome.

Delivered: the hardware cost module (src/hardware-costs.js, src/hardware-costs-ui.js,
docs/HARDWARE_COSTS.md), scenario /8 with the hardwareBudget learning record (the /7
shape was published, so a strict /7-to-/8 migration ships with truthful warnings; /6, /5,
/4 and /3 chain through it), and the version bump to 0.13.0-dev.

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **117 passed, 0 failed** (up from 112;
  +5 hardware-cost contracts; all prior contracts unchanged).
- **Syntax:** `npm run check` — project modules syntax-checked; `git diff --check` clean.
- **Release contract:** `npm run verify:release` — all PASS including the new
  hardware-cost contract check; allowlisted inventory 90 files.
- **Browser (connected Playwright at 127.0.0.1:8096, node static server):** footer reads
  v0.13.0-dev; the REFERENCE HARDWARE COSTS panel renders 22 part cards and the SVG
  chart (14 rect nodes, 10 text nodes: one-time and recurring bars, category segments,
  legend); the default result reports "Reference bench, 22 parts included. One-time:
  $5615. Recurring: about $525 per month. The two are never summed..."; unchecking the
  laminar-flow hood updated it live to "21 parts included. One-time: $3715."; 0 console
  errors.
- **Arithmetic pinned by tests:** full one-time $5,615 and recurring $525/month;
  acellular-practice subset (the six optional parts excluded) $725 one-time and
  $185/month; sterile-culture category $4,890 one-time. One-time and recurring are
  never combined into a single number (tested).
- **Export purity:** covered by unit tests — the serialized /8 state carries the
  hardwareBudget selection and no derived outputs (no oneTimeTotalUSD in exports).
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the 0.8
  section). Compensating mechanical checks: prices are labeled authored-estimate by the
  catalog validator (tested), fetch-date requirements are enforced for any future
  fetched-list-price entry (tested), and all cost prose is labeled reference-only.
- **Live Pages verification (after commit `7b13247` was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with
  footer "Bioprinting Workbench / v0.13.0-dev", the REFERENCE HARDWARE COSTS panel with its
  22-part description and "Version 8 restores ... hardware-budget reference selection"
  restore note; `/src/hardware-costs.js` (12,732 bytes, 22-part catalog, provenance
  validator and evaluator) and `/docs/HARDWARE_COSTS.md` (full parts write-up with the
  never-summed rule and both entry paths) are all served. Deployment propagated within
  minutes of the push.
- **Post-live follow-up:** a one-character category-label typo ("sringe" → "syringe")
  noticed while reading the served module was fixed locally with the affected suites
  re-run green (4/4); it ships with this doc commit. Commit `7b13247` was pushed under
  the owner's 2026-11-02 "keep rolling" authorization; Pages published it automatically.
  No tag or release object was created.
- **Not performed:** laboratory execution, independent scientific review, or any
  purchase.

## 0.14.0-dev local follow-on (agent-run, November 2, 2026)

Owner authorization: "Update our 3d versions of the physical setups? Update ourselves on
the latest in bioprinting... dna editing (restore cell's dna back to original... by
recording the original dna on a computer... and fetching it periodically...), yamanaka
factors... bioprinting of lung alveoli, gums (in mouth), teeth, facial and other bodily
deep collagen..., nerves, muscle (and perhaps the myonuclei and organization unique to
elite bodybuilders/powerlifters...). I want you to plan/outline/theorize
immensely/heavily/extensively, then act upon it." (2026-11-02) — delivered as the
frontier-target tissue atlas, the genome-backup ideas desk, and the bioprinter GLB
syringe-toolhead refresh. Twelve abstracts fetched from the Europe PMC REST API on
2026-11-02 are verbatim-quoted in docs/tissue-evidence-audit.json (tested against the
runtime catalog). The regen-workbench dental track and the base-editing-evidence repo
are cited read-only companions; neither was modified. The elite-athlete architecture is
an aspiration entry rendered and never selectable (validator-rejected on import); no
clinical readiness claim or human-outcome inference is made anywhere.

GLB provenance honesty: the connected Blender 5.1.2 instance runs on a separate Windows
host that cannot see this Linux workspace, so the syringe-toolhead update was performed
as a Node GLB-binary surgery on the Blender-authored asset (8 new Printer_-prefixed
nodes, 656 triangles, indexed primitives, existing materials reused including the glass
barrel); assets/author_bioprinter.py is updated to match so a future Blender session can
regenerate equivalently, and the manifest is re-pinned (167,412 bytes, sha256
148701cbeaec2fbb..., 47 meshes, 3,524 triangles, Printer_SyringeBarrel required). Plan
deviation noted: release-contract enforcement for the new catalogs lives in the
verify-release check battery (tissue-evidence contract, tissue-atlas contract — both
PASS), matching where every prior contract check lives; tests/release.test.js keeps its
established narrower design (inventory, version consistency, authored catalogs).

Actual verification results:

- **Unit tests:** `node --test tests/*.test.js` — **125 passed, 0 failed** (up from 117;
  +2 tissue evidence, +3 atlas, +2 atlas UI, +1 v8-migration; all prior contracts
  unchanged).
- **Syntax:** `npm run check` — 84 project modules syntax-checked; `git diff --check`
  clean.
- **Release contract:** `npm run verify:release` — all PASS including the new
  tissue-evidence and tissue-atlas contract checks; asset hashes PASS against the
  re-pinned bioprinter GLB; allowlisted inventory 94 files.
- **Browser (connected Playwright at 127.0.0.1:8096, node static server):** footer reads
  v0.14.0-dev; the FRONTIER-TARGET ATLAS panel renders 10 cards (9 targets + ideas desk);
  the aspiration checkbox is disabled and cannot enter the result; the ideas desk shows
  both real-today and theory verdicts; selecting lung-alveoli + gingiva produced the
  live atlas view ("Atlas view of 2 selected target(s): Lung alveoli (the gas-exchange
  wish) [review-stage] — barriers: Thin gas-exchange membrane..."); "Version 9 restores
  ... tissue-atlas selection" restore note present; 0 console errors — the updated
  bioprinter GLB loads through the browser's GLTFLoader without warnings.
- **GLB structural checks (machine-verified in tests/assets.test.js):** valid self-
  contained glTF 2.0; all 47 nodes Printer_-prefixed; required nodes including
  Printer_SyringeBarrel present; no printhead/nozzle/cartridge names (the animated
  printhead stays procedural); accessor bounds and manifest budgets verified.
- **Export purity:** covered by unit tests — the serialized /9 state carries the
  tissueAtlas selection and no derived outputs (no barriers in exports).
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the 0.8
  section). Compensating mechanical checks: every tissue claim quotes the fetched
  abstract verbatim in the shipped audit (tested), species separation is enforced by the
  catalog validator (tested), the aspiration entry is non-selectable by validator and
  UI (tested), and in-vitro/preclinical targets carry adverse anchors (tested).
- **Live Pages verification (after commit `8426f5a` was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with
  footer "Bioprinting Workbench / v0.14.0-dev", the FRONTIER-TARGET ATLAS panel with its
  nine-target description and "Version 9 restores ... tissue-atlas selection" restore
  note; `/src/tissue-atlas.js` and `/docs/ATLAS.md` are served (HTTP 200); the live
  `assets/manifest.json` shows the re-pinned bioprinter entry (167,412 bytes, sha256
  148701cbeaec2fbb..., 47 meshes, 3,524 triangles, Printer_SyringeBarrel in requiredNodes),
  confirming the updated GLB is published. Deployment propagated within minutes of the
  push. Commit `8426f5a` was pushed under the owner's 2026-11-02 "then act upon it"
  authorization; no tag or release object was created.
- **Not performed:** laboratory execution, independent scientific review.

## 0.15.0-dev local follow-on (agent-run, November 2, 2026)

Owner follow-up (2026-11-02): "Do you think you could have done more for the below prompt? Also, do
you think you could have made more use of my other projects/repos and maybe even have updated them
some as well?" Honest gap-closing for v0.14: the scaffold-methods survey (the methods landscape the
original prompt asked for), a second ideas-desk entry (myonuclear muscle memory, Gundersen 2010
mouse in-vivo imaging with the human transfer kept theory), a provenance-pinned snapshot of the
sibling base-editing-evidence catalog (machine-checked instead of prose-cited), the remaining
three GLB refreshes, and a reciprocal cross-reference into regen-workbench.

Companion-repo decision record (investigated, not assumed): regen-workbench's tree was clean apart
from an untracked data directory (left untouched) and received a one-paragraph cross-reference
commit with its own history; anagen carried an uncommitted docs/atlas.js modification and
base-editing-evidence carried an uncommitted ABE8E_Y149V_REVIEW.md modification plus this
container cannot run that repo's append-only receipt tooling (broken python stdlib, no
workspace-control), so both were reported-not-modified - the snapshot pins base-editing-evidence's
committed data state (studies.json sha256 50893e27d59cab600ddc23e5a7f89ef6d6fa5bb851bd55e49ededfe3fbdbc69d
at commit 4d49f75) and no sibling result is imported as evidence (NEIGHBORS.md respected).

Actual verification results:

- **Unit tests:** node --test tests/*.test.js — **132 passed, 0 failed** (up from 125; +2 scaffold
  evidence, +2 scaffold methods, +2 snapshot, +1 myonuclear idea; the tissue catalog grew to 13
  claims and its suite updated).
- **Syntax:** npm run check — 89 project modules; git diff --check clean.
- **Release contract:** npm run verify:release — all PASS including the new scaffold-evidence and
  scaffold-methods contracts; asset hashes PASS against all four re-pinned GLBs (incubator
  111,316 bytes / 26 meshes / 2,216 triangles; perfusion chamber 70,544 / 18 / 1,656; microscope
  84,924 / 20 / 2,208; bioprinter unchanged from 0.14); allowlisted inventory 100 files.
- **Browser (connected Playwright at 127.0.0.1:8096):** footer v0.15.0-dev; the atlas panel renders
  11 cards (9 targets + 2 ideas-desk entries) and the new methods section renders 9 method cards
  across established/experimental/theoretical tiers with the survey summary; the myonuclear entry
  shows both measured-in-mice and theory verdicts; 0 console errors — all three updated GLBs load
  through the browser loader.
- **Snapshot integrity:** tests machine-check the 23-card census against the sibling's own stated
  counts (7 human_cells, 1 human_case, 7 animal, 3 plant, 2 human_cohort, 3 human_trial) and pin
  provenance (repo, commit, sha256, date, uncommitted-modification note).
- **Claims scanner: still not-run** (container Python stdlib incomplete; see the 0.8 section).
  Compensating checks continue: every new claim quotes its fetched abstract verbatim in the shipped
  audit (tested), species separation enforced (tested), and the methods survey carries no
  human-outcome inference anywhere.
- **Not performed:** laboratory execution, independent scientific review, and commits to the two
  sibling repos carrying uncommitted prior work.
- **Live Pages verification (after commit 3633235 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with footer
  "v0.15.0-dev"; /src/scaffold-methods.js, /docs/SCAFFOLD_METHODS.md and
  /docs/base-editing-snapshot.json are all served (HTTP 200), and the refreshed incubator GLB is
  served (HTTP 200) with the manifest hashes verified in the release contract. The regen-workbench
  companion cross-reference was committed separately as e650b99 and pushed to its own main
  (8cca45b..e650b99); its untracked data directory was left untouched.

## 0.16.0-dev local follow-on (agent-run, November 2, 2026)

Owner instruction: "Plan... then act on it." The repo's own standing limitations chose the
milestone: two compensating checks became runnable scripted PASS checks, and the first
successful vendor-fetch window anchored three hardware prices through the validator's reserved
fetched-list-price path.

Actual verification results:

- **Unit tests:** node --test tests/*.test.js — **136 passed, 0 failed** (up from 132; +2
  claims-scanner, +2 authoring-isolation; hardware suites re-pinned for anchored prices).
- **Syntax:** npm run check — 93 project modules; git diff --check clean.
- **Release contract:** npm run verify:release — all PASS including the two new scripted checks
  (claims-language scan, authoring-isolation static checks); the not-run rows are honestly
  renamed (external claims scanner review, live Blender isolation checks) with notes stating
  the new checks are scripted companions, not substitutes; allowlisted inventory 100 files.
- **Claims-language scan:** five negation-aware pattern families over 44 authored source files
  returned zero unreviewed findings; synthetic overclaims flag and honest negations pass in
  unit tests.
- **Authoring-isolation static checks:** 34 textual invariants across authoring_common.py and
  the four author scripts, zero failures.
- **Price anchoring (fetched once on 2026-11-02, shipped as static values with dates; the app
  performs no network calls):** NEMA17 steppers anchored at 3 x $14.00 (Adafruit product 324;
  the multiplication is stated in the part note), 12 V supply at $24.95 (Adafruit product 352),
  basal medium 500 mL at $27.41 (Thermo Fisher 10569010, DMEM GlutaMAX, size confirmed in the
  page title). Reference totals move to $5,586.95 once + $462.41/month cell-capable and
  $696.95 once + $185/month acellular. Not anchored, with reasons recorded in HARDWARE_COSTS.md:
  Sigma-Aldrich and Fisher returned 403; the Creality structured price was ambiguous ($976.52,
  out of band); the Adafruit controller candidate was a different product; FBS pages listed
  only 500 mL bottles (no 100 mL list price — per-fifth arithmetic was not invented); the two
  GitHub companion lines carry no list price.
- **Browser (connected Playwright at 127.0.0.1:8096):** footer v0.16.0-dev; the hardware panel
  renders the anchored/estimated wording and new totals; live result reads "One-time: $5586.95.
  Recurring: about $462.41 per month"; unchecking the used CO2 incubator live-recomputed to
  $3086.95 (5586.95 - 2500); 0 console errors.
- **Claims scanner (external):** remains not-run and is now explicitly distinguished from the
  in-repo scripted scan above; the historical reviewed HIGH footer-disclosure finding stays
  documented in the release knownLimitations.
- **Not performed:** laboratory execution, independent scientific review, live-in-Blender
  isolation testing (requires a Blender session with workspace access).
- **Live Pages verification (after commit 0908f53 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with footer
  "v0.16.0-dev" and the anchored-totals wording including "$5,586.95";
  /scripts/scan-claims.mjs and /scripts/check-authoring-isolation.mjs are served (HTTP 200).
  Deployment propagated within minutes of the push; no tag or release object was created.

## 0.17.0-dev local follow-on (agent-run, November 2, 2026)

Owner instruction: "Update the github? Why mention blender and then not use it? Continue
improving this project/repo and you're welcome to improve some of the other projects/repos
too." This milestone used the connected Blender for real.

Actual verification results:

- **Live Blender isolation checks (previously not-run, now executed):** run inside the owner's
  live Blender 5.1.2 via the MCP channel. The six python files were fetched from
  raw.githubusercontent.com into a temporary staging directory on the Blender host (every
  sha256 verified against the repository before running), blender_authoring_check.run_checks
  executed with AUTHORING_CHECKS_PASSED: foreign-scene fingerprints unchanged (the owner's
  open 79-object scene untouched and never saved), two generations without data-block leaks
  per asset, forced export failure and cancelled export both rejected, node prefixes and size
  limits verified. Staging deleted and the temporary listener stopped afterward. Evidence:
  docs/blender-isolation-run-2026-11-02.json (pinned by tests/blender-evidence.test.js).
- **Finding from the first attempt:** the long-running Blender session had stale authoring
  modules cached in sys.modules (pre-marker era), and the first run failed its cancelled-export
  sub-test because the stale module, not the staged file, was imported. Purging the cache fixed
  it; the purge is now folded into tests/blender_authoring_check.py and enforced as static
  invariant #35 (36 total, zero failures).
- **Genuine Blender assets:** the shipped GLBs are now real Blender 5.1.2 exports of the
  canonical authoring scripts, transferred from the Blender host over a temporary LAN listener
  and hash-verified on arrival (bioprinter c46fc853..., incubator 48d11c07..., microscope
  01d2baca..., perfusion_chamber b33afb6b...). Structural counts moved honestly (bioprinter
  7 materials/3764 triangles; incubator 2536; microscope 2288; perfusion_chamber 1656 - the
  prior surgered values are preserved in the evidence file); the manifest regenerated from the
  live run; container-side validation confirmed every hash, prefix, required node, count and
  size limit.
- **Unit tests:** node --test tests/*.test.js — **138 passed, 0 failed** (up from 136; +2
  evidence-contract tests).
- **GitHub side (the actual gaps behind "Update the github?"):** pushes were already current;
  what was missing is recorded in the 0.17 release notes - repo homepage (was null despite
  live Pages), topics (were empty), the first release object, and the owner's profile README
  stack table (did not list this project).
- **Not performed:** laboratory execution; saving or modifying the owner's open .blend (never
  touched); any biological calibration.

- **Live Pages verification (after commit e5650ce was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with footer
  "v0.17.0-dev"; /assets/bioprinter.glb served at HTTP 200 with 176,096 bytes (the genuine
  Blender 5.1.2 export); /docs/blender-isolation-run-2026-11-02.json served live with verdict
  "pass" and blenderVersion "Blender 5.1.2". Deployment propagated within minutes of the push.
- **GitHub side (agent-run, owner-authorized by the "Update the github?" instruction):** repo
  homepage set to the live Pages URL (was null despite the site being live); six topics set
  (bioprinting, tissue-engineering, simulation, education, browser, vanilla-javascript); first
  release object created (tag v0.17.0-dev with honest notes: AI-assisted personal learning
  project, teaching simulation only, not biologically calibrated, no laboratory work); regen-workbench
  homepage set to its live research-desk Pages URL. The owner's profile README was meanwhile
  deliberately simplified on GitHub by the owner (stack table removed, AGENTS.md deleted); the
  locally drafted stack-table row for this project was discarded to respect that edit - nothing
  was pushed to the profile repo.

## 0.18.0-dev local follow-on (agent-run, November 2, 2026)

Owner instruction: "Figure out how, with immense detail/sophistication, to make more
meaningful/significant progress on the project(s)/repo(s), then do." The repo's own declared
gap chose the milestone: the Print stage and README state that rheology, printability windows and
cell-damage fluid mechanics are not modeled, so this milestone adds the one honestly-statable
piece — the nozzle shear reference model.

Actual verification results:

- **Physics verified analytically:** the Newtonian wall shear satisfies all three identities
  (4μQ/(πr³) ≡ 8μU/d ≡ 32μQ/(πd³)) to 1e-12 relative; the power-law branch equals
  K·γ̇ᴶⁿ with the Rabinowitsch correction and reduces to the Newtonian branch at n = 1;
  the Reynolds flag trips above 2300.
- **The honest idealization gap is pinned, not hidden:** at the cited study's piston input
  (0.4 mm, 10 mm³/s, fitted Cellink rheology) the model gives ≈468 Pa versus the paper's CFD
  362.85–383.24 Pa — a test asserts the ratio sits in [1.15, 1.30] so the ~20% geometry gap
  stays stated as context rather than silently converging or diverging.
- **Evidence layer:** one open-access CC-BY source fetched 2026-11-02 (PMC10261129); 11 verbatim
  quotes with locators are mirrored in docs/nozzle-shear-audit.json and tested for equality
  with the runtime catalog; four secondhand restatements (Blaeser/Liu/Müller via that paper)
  carry basis `secondhand-restatement` and validator-enforced not-fetched limitations.
- **Band placement is labeling, not prediction:** placement classes change exactly at 455.43,
  5000 and 10000 Pa (boundary tests at ±0.01-0.02 mm³/s steps), and every notice repeats that
  bands restate in-vitro context secondhand with no cell-type, species or exposure-time
  specificity.
- **Scenario migration chain:** schema /10 with strict normalize; migrateScenarioV9 defaults the
  nozzle-shear record with a truthful warning; v2–v8 migrations gained the same defaulting
  (their fixtures predate the module); forge tests reject missing keys, origin/mode
  contradictions and out-of-range geometry. Unit tests: **146 passed, 0 failed** (up from 138).
- **Not performed:** any CFD of our own; fetching the non-open-access Blaeser/Liu/Müller
  studies; coupling the shear model to the storyboard, oxygen box or flow network; any
  biological, clinical or manufacturing claim.

- **Live Pages verification (after commit 6545a63 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with footer
  "v0.18.0-dev"; /docs/nozzle-shear-audit.json served live at HTTP 200 (4,525 bytes);
  /src/nozzle-shear.js served live at HTTP 200 (16,231 bytes); /docs/NOZZLE_SHEAR.md served live
  with the Rabinowitsch correction section. The connected-browser check (local static server)
  rendered the new panel with six result rows and eleven quoted evidence entries, updated live
  on input changes, exported the nozzle-shear record in the scenario JSON, and reported 0
  console errors. Deployment propagated within minutes of the push.

## 0.19.0-dev local follow-on (agent-run, November 2, 2026)

Owner instruction: update ourselves on the latest in bioprinting and what may be helpful -
including DNA editing (restoring a cell's DNA to the original by recording it on a computer and
periodically fetching it back), differentiation, the 3D physical setups, and the frontier
tissues. The frontier tissues were tiered hours earlier in the 0.14 atlas, so this milestone
built the piece that did not exist: the genome-backup-and-restore wish promoted from atlas prose
to an interactive, evidence-anchored module.

Actual verification results:

- **Evidence layer:** four open-access sources fetched 2026-11-02 (PMC8733422, PMC11408116,
  PMC12449060, PMC9372949); 14 verbatim quotes with locators and source ids mirrored in
  docs/genome-restore-audit.json and tested for equality with the runtime catalog; every claim
  carries basis primary-text, honest limitations, and a species context; zebrafish-source
  claims fail validation unless their limitations say they stay research context.
- **Verdicts are computed from the catalog, never hardcoded:** selecting all four steps yields
  exactly two established-practice and two theory-only verdicts, with blockers per step; the
  summary is forbidden from saying will-safely, proven-safe, guaranteed or approved-for
  (asserted in tests).
- **Forge discipline:** the catalog rejects unknown steps, unknown verdicts, non-primary-text
  basis, unknown species, mis-verdicted claims (e.g. flipping the no-single-original claim to
  established practice), unknown source ids, duplicate ids, short quotes, missing step anchors
  and removed context claims (15 mutation cases asserted).
- **Scenario chain:** schema /11 with learning.genomeRestoreIdea; migrateScenarioV10 warns and
  defaults; the v3-v9 migrations each default the new key with extended truthful warnings (which
  also fixed a 0.18 oversight: the v4 migration warning did not mention the nozzle-shear
  defaulting it performs); fixtures scenario-v11.json added, v10 now migrates with from-annotated
  provenance; unknown /12 rejected. Unit tests: **150 passed, 0 failed** (up from 146), npm run
  check over 100 modules, git diff --check clean.
- **Not performed:** any fetch of the non-open-access Blaeser/Liu studies; any claim that genome
  restoration will ever work, for any species, cell type or person; any coupling of the module
  to the storyboard, oxygen, flow or nozzle-shear models.
- **Live Pages verification (after commit b532540 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the updated page with footer
  "v0.19.0-dev"; /docs/genome-restore-audit.json served live at HTTP 200 (8,351 bytes);
  /src/genome-restore.js served live at HTTP 200 (20,223 bytes); /docs/GENOME_RESTORE.md served
  live with the no-single-original-genome finding. The connected-browser check (local static
  server) rendered the panel with four step checkboxes and two context quotes, computed the
  "periodic write-back - verdict: theory only" card on live selection, exported the selection in
  the scenario JSON, and reported 0 console errors.
- **3D fast-follow, honestly scoped:** the owner's live Blender 5.1.2 session was verified
  reachable via MCP for this milestone (their open 79-object IEEE scene, C:/.../field-v3.blend,
  untouched and not saved), but the full live asset workflow (author script -> push -> fetch to
  staging -> author in a fresh blend -> export -> transfer -> manifest re-pin -> asset tests) was
  not run this session and is the planned v0.20 fast-follow for the peristaltic perfusion-pump
  circuit. The shipped bioprinter, incubator, microscope and perfusion-chamber GLBs remain
  pinned by the 2026-11-02 live-run evidence; nothing about them changed here.
## 0.20.0-dev live 3D follow-on (agent-run, November 2, 2026)

The 0.19 fast-follow, executed: the peristaltic perfusion-pump circuit was authored in the
owner's live Blender 5.1.2 via MCP for Blender (telemetry consent off) and exported as a
genuine GLB. The owner had unsaved changes in their own IEEE scene (field-v3.blend, 79 objects);
their scene, selection, active object, mode, dirty flag and filepath were verified unchanged
before and after, no .blend was saved, the owned authoring scene and all staging were removed.
All ten AUTHORING_CHECKS_PASSED checks are recorded in
docs/blender-isolation-run-2026-11-02-pump.json with the export stats and hashes.

- Authoring: assets/author_perfusion_pump.py (commit 51835f8) plus the unchanged
  authoring_common.py were fetched to tempfile staging from raw.githubusercontent with sha256
  verification against the workspace copies; stale authoring modules were purged from
  sys.modules before the run. The pump has a head with three rollers, an eight-segment race
  loop, a media reservoir with cap and collar, inlet/outlet tubing stubs and a control panel
  with display - illustrative artwork, arbitrary scene units, not vendor CAD or a flow model.
- Export: perfusion_pump.glb, 108,588 bytes, sha256
  63af27c04703529275e7464bf39de5889124578f6bbb78bc115f783b8242fa4a, 25 meshes, 6 materials,
  2,876 triangles; transferred via the temporary host listener at 192.168.1.71:8765 and
  verified hash-identical in the container; the listener was shut down and staging deleted.
- Integration: fifth EQUIPMENT_SPECS row and manifest entry (id perfusion-pump, nodePrefix
  Pump_, requiredNodes Pump_Base/Pump_Head/Pump_Reservoir); the pump GLB mounts at the
  procedural pump's bench position [4.8, 0.03, -0.9] and the procedural pump body, rotor and
  three rollers become the fallback that hides on a successful load. No scenario schema change:
  the asset touches no learning or analysis state.
- Tests: 152 passed, 0 failed (up from 150). The generic manifest test now validates five
  GLBs (hash, chunk structure, accessor bounds, node namespaces, budgets); a new evidence test
  pins the pump run file and its manifest equality; npm run check and git diff --check clean.
- Browser check: all five GLBs fetched HTTP 200 including assets/perfusion_pump.glb; the pump
  renders on the bench in the connected-browser screenshot; 0 console errors; footer
  v0.20.0-dev.
- Not performed: any change to the owner's scene or its unsaved work; any new scientific,
  clinical or species claim; any flow-rate model of the pump.
- **Live Pages verification (after commit 66ad767 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the page with footer
  "v0.20.0-dev"; /assets/perfusion_pump.glb served live at HTTP 200 at exactly 108,588 bytes
  (the genuine Blender export); /docs/blender-isolation-run-2026-11-02-pump.json served live at
  HTTP 200; the live manifest.json lists the perfusion-pump entry. The connected-browser check
  fetched all five GLBs at HTTP 200 and rendered the pump on the bench with 0 console errors.

## 0.21.0-dev live follow-on (agent-run, November 2, 2026)

The second physics-anchored teaching model after nozzle shear: an idealized Krogh-cylinder
oxygen-supply reference (the 200-micron wall) that computes the supply-limiting distance from a
perfused channel in physical units from hypothetical inputs (tissue diffusivity, zero-order
consumption, inlet oxygen, channel radius), with the cited 100-200 um band shown as context.

Actual verification results:

- **Model:** planar identity L = sqrt(2 D C0 / M) tested exactly; Krogh profile boundary
  conditions (C(r0) = C0, zero slope at R) and the bisection root tested numerically (edge
  concentration zero within 1e-9 relative); pinned worked example D=1e-9, C0=0.13, M=1e-2 gives
  L = 161 um inside the cited band; a not-limiting case returns status
  not-limiting-at-scale instead of inventing a number; channel spacing and density derive from
  the critical radius and are tested for consistency.
- **Evidence layer:** four open-access sources fetched 2026-11-02 (PMC10903443, PMC8988885,
  PMC10658349, PMC12277018); 10 verbatim quotes with locators, source ids and topics mirrored in
  docs/vascular-supply-audit.json and tested for equality; the 100-200 um band is claim data
  requiring two agreeing anchors (validator refuses an unstable band); band anchors carry
  restatement limitations; all claims carry limitations; notices are tested to exclude
  guarantee/survival/approval language.
- **Forge discipline:** 13 catalog mutations rejected (bad schema, foreign ids, unknown
  sources/topics, secondhand basis, short quotes, empty limitations, disagreeing bands, band
  data on non-band claims, removed coverage, duplicate ids, malformed DOI); settings validators
  reject out-of-bounds diffusivity, negative consumption, oversized inlet, tiny channel radius
  and unknown parameter origins; scenario records reject the cited-fit origin.
- **Scenario chain:** schema /12 with analyses.vascularSupply; migrateScenarioV11 warns and
  defaults; the v3-v10 migrations default the new key with extended truthful warnings; fixture
  scenario-v12.json added with a custom vascular-supply record; v11 fixture migrates with
  from-annotated provenance; unknown /13 rejected. Unit tests: **158 passed, 0 failed** (up from
  152), npm run check over 100 modules, git diff --check clean.
- **Not performed:** any flow, pressure, shear or resistance modeling; any cell-type, species or
  tissue specificity; any viability, survival or damage claim at any distance; any coupling to
  the storyboard, oxygen, flow or nozzle-shear models.
- **Live Pages verification (after commit 14191c1 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the page with footer
  "v0.21.0-dev" and the vascular-supply panel present; /src/vascular-supply.js served live at
  HTTP 200 (17,570 bytes); /docs/vascular-supply-audit.json served live at HTTP 200 (6,884
  bytes); /docs/VASCULAR_SUPPLY.md served live with the 200-micron-wall write-up; the live
  README carries the Krogh paragraph. The connected-browser check rendered the panel (Krogh
  289.2 um at defaults), recomputed live when the channel radius changed 100 -> 250 um
  (455.5 um), rendered all ten evidence quotes and the SVG profile, exported the record in
  the scenario JSON, and reported 0 console errors.

## 0.22.0-dev live follow-on (agent-run, November 2, 2026)

The last self-declared models gap - the deliberate uncoupling between the storyboard knobs and
the physical-unit references - closed as a read-only cross-reference view with user-supplied
hypothetical mapping scales.

Actual verification results:

- **Identity, proven:** across three scale combinations the view's shear tauPa, Reynolds,
  laminar flag, Krogh critical radius, planar limit and band equal direct calls to the two
  audited evaluators with the mapped inputs, exactly (tests/cross-reference.test.js).
- **Non-mutation, proven:** the passed nozzle-shear and vascular-supply records deep-equal
  their pre-call copies; the view only re-parameterizes copies.
- **Errors propagate, never patched:** mapped inputs outside a reference validator surface the
  upstream error (a forge case maps the channel radius below the Krogh minimum and the
  assertion pins the throw). The view has no clamps or fallbacks of its own.
- **Not mapped, on purpose:** the dimensionless slab/oxygen3d/flow models stay out - the notices
  say why, and the disabled default is the independence statement itself.
- **Scenario chain:** schema /13 with analyses.crossReference (disabled default,
  hypothetical-controls); migrateScenarioV12 warns and defaults; v3-v11 migrations gained the
  same defaulting; fixture scenario-v13.json; unknown /14 rejected. Unit tests: **162 passed,
  0 failed** (up from 158), npm run check, git diff --check clean.
- **Not performed:** any physical coupling between models; any viability, damage or outcome
  claim at any mapped value; any change to the storyboard, oxygen, flow, nozzle-shear or
  vascular-supply records when the view runs.
- **Live Pages verification (after commit dceaca9 was pushed):** fetching
  https://dylanstechmann.github.io/bioprinting-workbench/ returned the page with footer
  "v0.22.0-dev" and the cross-reference panel present; /src/cross-reference.js served live at
  HTTP 200 (6,014 bytes); /docs/CROSS_REFERENCE.md served live with the identity contract. The
  connected-browser check showed the off-state independence row, the enabled juxtaposition
  (mapped flow 6 mm3/s -> 421 Pa with the laminar idealization holding; mapped radius 90 um ->
  Krogh 325 um; two teaching verdicts), a live scale change recomputing through the cited
  power-law fit (24 mm3/s -> 561.7 Pa), the mapping exported in the scenario JSON, the
  nozzle-shear record untouched at its own flow setting, and 0 console errors.
