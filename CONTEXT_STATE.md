# Working context state (updated 2027-01-02, v0.29 "Compare with Real Experiments" Batch 1, Batch 2 & `/review-team` remediation complete on wave branch)

Private agent working note — supersedes stale current-status claims below while retaining them as
history. Not a release artifact (root-level file; outside the release inventory walk).

## Current observed state (`v0.29.0-dev`, `wave/v0.29-experiment-comparisons-2026-12-30`)

- Repository: `/workspace/bioprinting-workbench`; `main` is at `24ed66d` (PR #7 merged & allowlisted
  GitHub Pages deployed live with `v0.27.0-dev` on 2026-12-28). Wave 9 (`v0.29.0-dev`, branch
  `wave/v0.29-experiment-comparisons-2026-12-30` off Wave 8 `9396a9d`) implements "Compare with
  Real Experiments" while preserving byte-identical core provenance closures (`assets/model-provenance.json`,
  26 files), all 12 `examples/settlement-006/owner-s3-worksheet.json` pinned files, `SCENARIO_SCHEMA /13`,
  `PROCEDURE_STEPS`, and `assets/gpu-studies/manifest.json` (`4` artifacts, `196,953 B`):
  - **Batch 1 (pure-ESM core + evidence + live Colab `svVascularize` benchmark):** `src/unit-bridge.js`, `src/transient-oxygen.js` (0D/1D only), `src/oxygen-axisymmetric2d.js`, `src/transient-oxygen3d.js`, `src/experiment-evidence.js`, `docs/experiment-evidence-audit.json`, `src/experiment-benchmarks.js`, `src/calibration.js` & `src/calibration3d.js` uncertainty intervals, `src/printing-workflows.js`, `src/external-vascular-benchmark.js`, `scripts/colab/run_svvascularize_benchmark.py`, and live Colab artifact `assets/gpu-studies/svvascularize-benchmark.json` (`32,954` B, SHA-256 `8d74d0c150c888f5f1ae845b62b34804042bb495dcdc514c2db9b19dc9cb9c8e`, single-inlet/single-outlet stub boundary isolation; `1.14 CU` initial + `~0.89 CU` shared-VM boundary-fix regen on Tesla T4, sessions `bioprint-v029` & `bioprint-v029-fix` stopped cleanly).
  - **Batch 2 + `/review-team` remediation (domain-layered UI controllers, dedicated workers, 3D workflow continuity, SHA-256 & governance gates, tests & docs):** split `src/v029-ui.js` into `src/unit-bridge-ui.js`, `src/transient-oxygen-ui.js`, and `src/experiment-benchmarks-ui.js` (renamed `.v029-*` CSS to domain classes); fixed zero-order/Km=0 Crank–Nicolson ringing via Rannacher startup + positivity-preserving two-half-step Backward-Euler fallback; added `'experiment-benchmarks'` worker kind & coarse caps on `'oxygen-transient-3d'`; unified GPU convergence reference contract across `src/gpu-studies.js`, `src/calibration3d.js`, `src/analysis-ui.js`, and `src/app.js`; fixed `#gpu-svv-canvas` Y-orientation, concurrent abortable external load, and non-percolating raw geometry guards; fixed Stage 2→3→4 continuity, dirty-checked `InstancedMesh` uploads, and `/13` workflow reset; expanded `scripts/check-citation-ledger.mjs` (24 checks), `scripts/check-gpu-studies.mjs` (7 checks), `scripts/check-scope-integrity.mjs` (21 floors / 23 module byte floors / 17 UI panels), and `scripts/browser-smoke-measurement.cjs`.
- Observed gates (2027-01-02, `v0.29.0-dev` post-remediation): `npm test` 579 total (578 pass, 0 fail, 1 skipped); `npm run check` 278 modules; `gpu-studies:check` 7/7 PASS; `citations:check` 24/24 PASS (10 catalogs, 68 sources, 106 claims, 65 unique DOIs); `provenance:check` PASS; `readiness:check` PASS; `scope:check -- --since origin/main` PASS (0 failures, 0 advisory flags); `PYTHON=/home/vscode/.local/bin/python3.12 npm run verify:exchange-parity` 22/22 PASS (note: Python 3.14.4 accepts `T24:00:00Z` in sibling `regen-workbench` `bioprint_exchange.py`); `scan-claims.mjs` 0 findings across 174 files; `check-authoring-isolation.mjs` 43/43 PASS; `audit:settlement-intake` PASS; `verify:release` 33/33 local PASS (6 NOT-RUN gates, 195 allowlisted candidate files); `py_compile` PASS; `git diff --check` clean.
- Observed live headless Chromium (post-remediation, offline loopback `127.0.0.1`, `DISPLAY=` unset for ANGLE/SwiftShader, 0 external requests): extended `browser-smoke-measurement.cjs` 6/6 PASS (WebGL active & disabled, incl. `#fit3d-result` CI/Vmax, `#gpu-svv-table` 6 rows, `#slab-unit-preset` Carroll apply `1.59`, `#transient-box3d-run` `≤ 1e-6 PASS`, `#experiment-benchmarks-banner` worker-resolved, and `#printing-workflow` `cell-laden` Stage 2 + diagnostics), plus desktop (`1440×900`) & mobile (`390×844`) visual screenshot & SVG overlap/overflow audit PASS (Studio Stage 2 `scaffold-first` vs. `cell-laden` WebGL, `.scene-overlay h2` pill contrast, transient/benchmark/svVascularize SVGs & Y-aligned canvas, `0px` page overflow, mobile `.table-scroll` shadows/hints/captions, `0` page errors).

## Prior state (2026-12-29, v0.28 "make flow matter" on wave branches)

- Repository: `/workspace/bioprinting-workbench`; `main` is at `24ed66d` (PR #7 merged & allowlisted
  GitHub Pages deployed live with `v0.27.0-dev` on 2026-12-28). Wave 8 branches (unmerged pending
  owner review):
  - **PR #8 (`wave/v0.28-label-hygiene-2026-12-29`, `0c50fe8`, checkpointed `checkpoint/wave8a-v0.28-label-hygiene-2026-12-29`, 6/6 CI green):** v0.28 Step 1 label/caveat & CI hygiene.
  - **PR #9 (`wave/v0.28-make-flow-matter-2026-12-29`, checkpointed `checkpoint/wave8b-v0.28-make-flow-matter-2026-12-29`):** v0.28 full advective-perfusion GPU rebuild ("make flow matter") across Tracks 3.1, 3.2, and 3.3 (`Tesla T4`, CUDA `13.0`, PyTorch `2.14.1+cu130`; `8.33 CU` spent across `2,189.53 → 2,181.20 CU` on shared external T4 VM; `bioprint-v028` stopped immediately after downloads while preserving sibling session `regen-w2-docking`), shipping four SHA-256-verified static JSON fixtures (`196,953 / 262,144` bytes = `192.3 KiB` under `assets/gpu-studies/`):
    1. Track 3.1 (`pde-convergence-atlas.json`, `95,571` B, schema `/2`): physical 4.0 mm cube & 3 profiles sourced from 7 opened NIH PMC papers; `lumen_pin` removed; exact Poiseuille (`X`+`Y` on dual-sheet) & 3D MAC Stokes (branching + gyroid) + 2nd-order Van Albada TVD-Upwind advection across 8 layouts × 6 flows (`0..1000 µL/min`) × 2 outer BCs (`bathed` / `sealed`); 7/7 verification checks passed (max flux conservation error `5.315e-9` across all 96 `128³` runs, `48³` GPU↔CPU NumPy `4.441e-16`, `192³`/`256³` grid diff `0.00–1.24 pp` < min flow swing `8.03 pp`, live pure-JS `16³` perfused re-solve across 6 anchors); collagen permeability (`-4.76 pp` sealed) & Navier–Stokes `Re=12` (`+4.99%` ΔP, `-0.01 pp` O₂) sensitivity checks.
    2. Track 3.2 (`vascular-topologies.json`, `37,924` B, schema `/2`): fair equal-box (`4.0 mm`), equal-volume (`3.20 mm³ = 5.0%`), equal-flow (`250 µL/min`), `10.0 dyn/cm²` shear-cap optimization (generator accepts `+0.05 dyn/cm²` numerical tolerance; worst final preset `murray-bifurcation-tree` is `10.016 dyn/cm²`) with low-flow edge pruning (`dense-grid-pruned-topology`: `93 → 52` edges, `41` pruned, `64³` advective PDE `0.90%` bathed / `50.22%` sealed; `gyroid-tpms-channel-graph`: `57 → 29` edges, `28` pruned, `0.00%` bathed / `59.54%` sealed), re-solved live via `solveFlowNetwork()`.
    3. Track 3.3 (`monte-carlo-phase-atlas.json`, `47,957` B, schema `/2`): `1,512,000` classified GPU draws (`3.12s`, JS parity `<= 4.99e-15`) separating `cited-cellink-fit` (`0/63` high-shear, `32/63` non-laminar) and `hypothetical-4pas` (`4/63` high-shear, `0/63` non-laminar) across diameter × pressure (`12.7 mm` tip), `5M–100M cells/mL`, and `5%/10%/20%` cutoffs (`MONOTONIC_FLOORS.gpuMonteCarloDraws` raised to `1512000`).
    4. Track 3.4 (`oxygen-surrogate-weights.json`, `15,501` B, schema `/1`): retained from v0.27 unchanged (opt-in pure-JS no-flow box surrogate beside default live PCG).
  - Untracked owner notes `COLAB_COMPUTE_SUGGESTIONS.md` and `PLAN_v0.28_to_v0.30.md` remain unstaged and outside Pages.
- Observed gates (2026-12-29, `v0.28.0-dev`): `gpu-studies:check` 6/6 PASS; `scope:check -- --since origin/main` PASS (0 failures, 0 advisory flags); `npm test` 521 total (520 pass, 0 fail, 1 skipped); `npm run check` 257 modules; `provenance:check` PASS (unchanged closure); `readiness:check` PASS (7/7); `citations:check` 21/21 PASS; `verify:exchange-parity` 22/22 PASS; `scan-claims.mjs` 0 findings; `check-authoring-isolation.mjs` 43/43 PASS; `audit:settlement-intake` PASS; `verify:release` 32/32 PASS (6 explicit NOT-RUN gates, 182 allowlisted files); `py_compile` PASS; `git diff --check` clean.
- Observed live headless Chromium (`155.0.8059.12`, offline loopback `127.0.0.1`, 0 external requests): `browser-smoke-measurement.cjs` 6/6 PASS rerun on the final working tree (WebGL + `--disable-webgl`), `verify:browser-exchange` PASS (WebGL + `--disable-webgl`), and desktop (`1440×900`) + mobile (`390×844`) `#gpu-studies-section` visual & `getScreenCTM()` audit PASS on the final post-hardening working tree (`0px` overflow, `0/167` clipped SVG `<text>` nodes, `dual-interlaced-sheets` auto-sized flow pill & `murray-bifurcation-tree` tolerance disclosure verified, rendered screenshots visually inspected, `0` page/console/network errors).
- Wave 7 (`v0.27.0-dev` on `wave/v0.27-colab-gpu-studies-2026-12-28`, merged via PR #7 `24ed66d`) executed all 4 offline Google Colab
  GPU tracks (`Tesla T4 High-RAM`, CUDA / PyTorch `2.14.1+cu130`; `1.24 CU` total spent across
  `2199.92 → 2198.68 CU`; session terminated and confirmed `0` active assignments) and integrated their
  4 compact provenance-hashed static JSON fixtures (`129,846` bytes combined under `assets/gpu-studies/`):
  1. Track 3.1 (`pde-convergence-atlas.json`, `28,328` B): float64 `n = 9..257` `box-oxygen` convergence
     (`max_center_diff = 5.351e-13`, observed order `1.9956`/`1.9962`, surfaced in `src/convergence-study-ui.js`)
     + 8 `128³` coupled Darcy-Brinkman perfusion & Michaelis-Menten cases (`0.00%..26.04%` hypoxic contrast).
  2. Track 3.2 (`vascular-topologies.json`, `41,937` B): 6 PyTorch GPU adjoint vascular topologies
     (`<= 64` nodes, `<= 128` edges) re-solved live via `solveFlowNetwork()` + optional 3D `flow-network` overlay preview.
  3. Track 3.3 (`monte-carlo-phase-atlas.json`, `44,080` B): `126,000`-draw GPU Monte Carlo phase envelope
     (`0.59s`, JS parity `<= 2.43e-16`), keyboard-accessible SVG grid + p05/p50/p95 quantiles.
  4. Track 3.4 (`oxygen-surrogate-weights.json`, `15,501` B, `src/gpu-surrogate.js`): pure-JS 23-coeff $O_h$
     Chebyshev + `8→32→32→1` residual MLP (`held-out RMSE = 1.595e-3`, `L∞ = 1.988e-2`) exposed strictly
     as an opt-in comparison beside default live PCG.
  5. Integrity gate (`scripts/check-gpu-studies.mjs`, `npm run gpu-studies:check`, wired into `verify-release.mjs`):
     verifies SHA-256 digests, byte budgets, honesty flags, live JS parity, Kirchhoff conservation, and surrogate bounds.
- Observed gates (2026-12-28, `v0.27.0-dev`): `gpu-studies:check` 5/5 PASS; `npm test` 510 total (508 pass,
  0 fail, 2 skipped); `npm run check` 254 modules; `provenance:check` PASS (unchanged closure); `readiness:check`
  PASS; `citations:check` 21/21 PASS; `verify:exchange-parity` 22/22 PASS; `scan-claims.mjs` 0 findings;
  `check-authoring-isolation.mjs` 43/43 PASS; `audit:settlement-intake` PASS; `verify:release` 31/31 PASS
  (6 explicit NOT-RUN gates, 182 allowlisted files); `git diff --check` clean; Python `py_compile` PASS.
- Observed live headless Chromium (`155.0.8059.12`, offline loopback `127.0.0.1`): `browser-smoke-measurement.cjs`
  4/4 PASS, `verify:browser-exchange` PASS (WebGL + `--disable-webgl`, 0 external requests), and dedicated
  desktop (`1280×720`) + mobile (`390×844`) `#gpu-studies-section` verification PASS (`0px` overflow, `0`
  CTM-projected clipped SVG text nodes, exact scenario `/13` invariance, `0` errors/external requests).
- Wave 5 & Wave 6 (`v0.26.0-dev`, merged to `main` via PR #5 `82b0a00` & PR #6 `ae4a4a7`, deployed live to Pages run `52020378164`):
- Wave 5 (`c8a6a09`, PR #5) resolved all 35 findings (10 High, 13 Medium, 12 Low) from the 11-lens `/review-team` audit:
  - Static server path traversal & security headers (`scripts/serve.mjs`), deploy-scoped Pages permissions + SHA-pinned Node-24-compatible actions + job timeouts (`.github/workflows/pages-allowlist.yml`, `.github/workflows/measurement-checks.yml`), settlement intake realpath/depth/size guards (`scripts/audit-settlement-run.mjs`), WebGL fallback/disposal/lifecycle hardening, accessibility semantics, and CI/release hardening.
- Wave 6 (`v0.26.0-dev` on `wave/v0.26-new-features-2026-12-26`) implemented and verified all 5 planned features:
  1. Interactive Parameter-Space Tradeoff Explorer (`src/tradeoff-explorer.js`, `src/tradeoff-explorer-ui.js`: `9×7` nozzle-shear + `9×7` Krogh-oxygen SVG heatmaps).
  2. 3D Construct Layer Scrub & Cut-Plane Readout (`src/layer-cut-readout.js`, `src/layer-cut-readout-ui.js`, `src/scene.js`).
  3. Interactive 13-Node Research Program DAG & Searchable 94-Entry Evidence Ledger (`src/research-program-graph{,-ui}.js`, `src/evidence-ledger{,-ui}.js`).
  4. Synthetic Scenario Preset Gallery & Keyboard Shortcuts `<dialog>` (`src/scenario-presets{,-ui}.js`, `src/shortcuts-drawer-ui.js`).
  5. Expanded 21-invariant Citation Metadata Gate (`scripts/check-citation-ledger.mjs`, wired into `scripts/verify-release.mjs` across 9 catalogs, 62 sources, 94 claims, 59 unique DOIs).
- Observed gates (2026-12-26, `v0.26.0-dev`): `npm test` 500 total (498 pass, 0 fail, 2 skipped — sibling `base-editing` repo absent); `npm run check` 246 modules; `provenance:check` PASS (unchanged closure); `readiness:check` PASS; `verify:exchange-parity` 22/22 PASS; `scan-claims.mjs` 0 findings; `check-citation-ledger.mjs` 21/21 PASS; `check-authoring-isolation.mjs` 43/43 PASS; `audit:settlement-intake` PASS; `verify:release` 30/30 local checks PASS (6 explicit NOT-RUN gates, 173 allowlisted candidate files); `git diff --check` clean; `0` `node:*` imports in `src/`; `0` `innerHTML` in new `src/` modules.
- Observed live headless browsers (2026-12-26, offline loopback `127.0.0.1`, cached `playwright-core`): `browser-smoke-measurement.cjs` 4/4 PASS, `browser-exchange-regression.mjs` PASS (WebGL + `--disable-webgl`), all 6 `browser-verification-suite.js` parts PASS, plus Chromium/WebKit/Firefox `v0.26.0-dev` interactive verification (5 presets, `?` shortcuts `<dialog>`, 63+63 tradeoff cells, 13 DAG nodes, 94-entry ledger with `TP53` filter `94 -> 1`, 15-cycle WebGL soak with 0 leaks, 0 clipped/overlapping SVGs, `0px` mobile overflow, 0 page errors, 0 external requests).
- Wave 4 (`9acf22c..e0868a5`, PR #4) landed and merged:
  - Track 1: `'laboratory'`-scale 3D overlays remain visible; cut planes reapply after overlay updates; unsolved `box-oxygen-slice` and disabled `flow-network` surface real unavailable notices; `#filaments` stays accurate off-laboratory scale; resize preserves presentation framing; shared glass side untouched; `#view-label` unified; `!lab` disables `#magnify-construct` and all 5 `#presentation-*` controls with explicit copy.
  - Track 2: `dispose()`, listener cleanup, disposal guards, worker teardown, superseded Blob URL revocation, and mount-duplication prevention across UI controllers; `pagehide` teardown in `src/app.js`; full 3D-oxygen invalid-input revert in `src/analysis-ui.js`.
  - Track 3: per-card validation errors (no silent Card-2-only errors or premature optimistic status), checkbox-uncheck linked-input clearing on Card 6, Card 5 `#comparison-status`, implant-only/regraft-only Applications & organ-schedule Longevity Theory calculated results, `.excluded-lever` consistency, unknown `#hash` fallback to `studio` & descendant `#hash` card reveal.
  - Track 4: `#hardware-cost-chart`, `#nozzle-chart`, and `#vascular-cross-sections` capillary SVG + CSS fixed; verified zero viewBox clipping and zero text overlap via live Chromium `getBBox()` at 1280×720 and 390×844.
  - Track 5: `flow-resistance` removed from sweepable models; `#sweep-axis`/`#sweep-axis2` sync; integer & empty-string sweep validation; differing-`baseInputs` sweep comparisons allowed; Research Cockpit native runs shown at 0 hypotheses, split import/export generations, non-destructive `syncDrafts`, safe `id: null` foreign-run handling; `research-draft-ui` stale edit-baseline clearing + labels + `type="button"`; `periodic-write-back` `claimCount` (`4 -> 5`) enforced; `tissue-atlas` `relatedIds` validated; strict UTC date checks in `run-records`; deterministic `finishedAt = importedAt` in `slab-measurement`.
  - Track 6: `scan-claims.mjs` whole-file `index.html` allowlist removed & public `docs/*.md` scanned; `perfusion-pump` added to Blender isolation static/Python checks; real broken-fixture isolation tests; 4 omitted catalog validators + 29 non-browser/receipt exclusions in `verify-release.mjs`; `browser-roundtrip`, `browser-resource-matrix`, `browser-exchange-regression`, `browser-smoke-measurement` hardened; CI expanded + manual `.github/workflows/pages-allowlist.yml` added.
  - Track 7: `feat/m11-settlement-intake` folded with pure browser-safe `src/settlement-intake.js` and Node-only I/O + symlink/size guards in `scripts/audit-settlement-run.mjs`; docs synced; `assets/model-provenance.json` rebuilt for provenance-closure edits; `examples/settlement-006/owner-s3-worksheet.json` `src/genome-restore.js` `receipt_pin` updated (SHA-256 `98f70d3f4931b1e7cc6aa818d2a1973ce5844d903c19ce4ad144e94f6700bfc0`; `operations-contribution.json` & `scenario.json` unchanged).
- Observed gates (2026-12-13): `npm test` 475 total (473 pass, 0 fail, 2 skipped); `npm run check` 227 modules; `provenance:check` PASS; `readiness:check` PASS; `verify:exchange-parity` 22/22 PASS; `scan-claims.mjs` 0 findings across 147 files; `check-authoring-isolation.mjs` 43/43 PASS; `emit-settlement-003..007` + Python `settlement_operations`/`settlement_004..007_contract` + `audit:settlement-intake` PASS; `verify:release` all local checks PASS (6 explicit NOT-RUN gates, 162 candidate files); `git diff --check` clean.
- Observed live headless Chromium (cached `playwright-core`, Chromium `153.0.8010.12`): `browser-exchange-regression.mjs` PASS (WebGL + `--disable-webgl`), `browser-smoke-measurement.cjs` PASS (fit + fresh-page exchange, WebGL + `--disable-webgl`), all 6 `browser-verification-suite` parts PASS at 1280×720 & 390×844 (plus `--disable-webgl` blocked presentation & passing non-WebGL parts), rendered screenshot inspection confirming unobstructed `'laboratory'`-scale overlays + cut plane + flow updates & crisp SVGs, exact camera invariance on `[data-camera]` clicks in `'construct'` scale, staged 162-file allowlisted `_site/` with 0 failed requests, direct Track 1/3/4/5 & SVG `getBBox()` checks PASS (0 clipping, 0 overlap, `0px` overflow, 0 page errors), GLB-settled frame-synchronized `browser-resource-matrix.js` (`m1`, 12 rows) PASS, and live two-app `browser-roundtrip.js` (`export`, `desk`, `return`, `desk-controls`) against `regen-workbench/tests/browser_exchange_server.py` PASS.
- Standing not-run gates: live Blender 5.1.2 run (not installed in container), Firefox/WebKit/physical-device/a11y/owner visual review, independent citation/scientific & external claims review, live-provider credentials demo, owner release approval, and deployment.

## Prior working context (2026-11-26, publication reconciliation; retained as history)

- Repository: `/workspace/bioprinting-workbench`; branch `continuation/2026-11-04-versioning`;
  implementation base `feda2e34023ac4783c937267c6164d333cfe0862`; fetched publication base
  `31bf72627ab2f6bc2a78fa8876da6c5351e9ece1`. Unique work was reconciled in an isolated temporary
  worktree; the original dirty tree was preserved.
- Presentation browser verification now requires actual graphics scale/state diagnostics after every
  transition, pointer/keyboard activation, explicit cut-plane-off/motion-system states, scenario-byte
  invariance and no horizontal overflow. Absent/stale/contradictory diagnostics and WebGL-disabled
  false success are covered by focused regressions; the misleading rollback check is gone.
- Publication gates: focused 37/37; full 351/351 with 0 skipped; syntax 182 modules; provenance fresh;
  exchange parity 16/16; release 24 PASS / 6 NOT-RUN across 162 candidates; `git diff --check` clean.
  Fresh Chromium drafts checks passed 9/9 at desktop, mobile and with WebGL disabled. Presentation
  passed 9/9 at desktop/mobile and was correctly blocked with WebGL disabled; all runs had 0 page errors.
- Historical presentation-only gates: focused 14/14; full 349/349 with 0 skipped; syntax 181 modules;
  provenance fresh; exchange parity 16/16; release 24 PASS / 6 NOT-RUN across 162 candidates;
  `git diff --check` clean. Baseline focused was 4/4 and ten new tests failed before implementation.
- Actual `docs/browser-presentation-2026-11-16.json`: headless Chromium 155.0.8059.12 desktop
  1280×720 and mobile 390×844 each pass 9/9 with zero page errors, unchanged 2,955-byte scenarios
  and no overflow. WebGL-disabled 1280×720 is blocked with `webgl:false`, never passed. The prior
  `docs/browser-controls-2026-11-15.json` is preserved byte-for-byte.
- Implemented full local/imported draft editing, immutable validated baselines, explicit Save with
  creator/lineage/review preservation and no revision auto-increment, defensive cockpit edit
  handoff, bounded delegated listeners and fail-closed browser result aggregation. Save refuses
  same-ID baseline/current conflicts with a reload diagnostic; review retention is based on the
  actual target. Untouched list controls preserve padded, multiline and comma-containing arrays.
- Prior draft-editing final gates after review corrections: focused 18/18; full 339/339 with 0 skipped; syntax 181 modules; provenance
  fresh without rebuild; exchange parity 16/16; `git diff --check` clean; release verification 24
  PASS and 6 explicit NOT-RUN lines, 161 candidate files. Baseline was focused 8/8, full 329/329,
  syntax 180 modules, with no pre-existing failures observed.
- Actual drafts-only browser evidence is in `docs/browser-controls-2026-11-15.json`: desktop
  1280×720, mobile 390×844 and WebGL-disabled 1280×720 all pass 9/9 checks with zero page errors,
  exact 2,626-byte downloaded-bundle comparisons containing a real imported-title edit, preserved
  creator/lineage/revision and unreviewed metadata, unchanged canonical scenario bytes and no
  horizontal overflow. Headless Chromium 155.0.8059.12 only. Other browser parts are not claimed.
- No scenario/schema/evaluator/numerics/fixture/dependency changes; no provider/query execution,
  containers, installations or provenance rebuild. The historical implementation runs made no commit
  or push; the 2026-11-26 owner-authorized reconciliation was committed and fast-forward pushed to
  the continuation branch without a merge, tag or deployment.
- Remaining: convergence/exchange/provenance/exploration browser parts, non-Chromium/physical-device/accessibility/owner visual
  review, citation/scientific and external claims review, live Blender/providers, owner approval
  and deployment. Software results do not establish scientific, biological, clinical or safety
  validity.

## Historical working context (2026-11-03; retained, not current evidence)


Private agent working note — supersedes the full transcript for situational awareness.
Not a release artifact (root-level file; outside the release inventory walk).

## Status: B–G phases + verification close-out + magnified viewport COMPLETE and committed
- Workbench: 273 tests / 156 modules (184/121 at the Phase A baseline); `provenance:check`
  fresh; `verify:release` automated checks pass; evaluators + scenario /13 byte-identical.
- ResearchDesk: `test_bioprint_exchange.py` 11/11 (incl. cross-language golden digests,
  byte-identical map in both fixture dirs); `test_regen_desk.py` 30 run with the same 3
  pre-existing failures that reproduce at clean HEAD (not ours).
- Browser evidence (Playwright code runner, 60 s cap, halves of `scripts/browser-smoke-phases-cde.js`):
  c-d = 7/7 checks (scales + unknown label, overlay cap/legends, magnified inset, WebGL
  health, sweep completion ranges-only, sweep cancel zero rows + no scenario writes,
  keyboard equivalence); e = 3/3 (preview inert, XSS title inert after apply, export
  round-trip idempotent, cross-sections with quoted bands). 390 px clean; zero page errors.
- Resource matrix: `docs/resource-matrix-run-2026-11-03.json` — 60 rows, deterministic
  cold/warm series per fresh load; settled counts only, NOT a GPU-leak certificate.
- Committed 2026-11-03 on explicit owner instruction ("all of it") in both repos; no push,
  no deployment. `data/iris-*` in regen-workbench stayed untracked/untouched.

## Plan-audit verdict (prior model narrowed scope — confirmed, scope restored + executed)
- Archives: `docs/IMPLEMENTATION_PHASES_A_G_2026-11-03.md` (original),
  `docs/IMPLEMENTATION_PHASE_B_ONLY_2026-11-03.md` (narrowed),
  `docs/IMPLEMENTATION_PLAN_B_G_2026-11-03.md` (executed B–G plan).
- Owner rules kept (not censorship): hobby/AI-assist disclosures; no treatment /
  transplant-readiness / biological-validation claims; no secrets; evaluators untouched;
  scenario /13 round-trips, /14 rejected; Desk import never calls `Desk.submit()`.

## Where things live
- This cycle's plan: `implementation_plan.md` (checkpoints at top). Phase docs:
  `docs/{DOMAIN_MODELS,MULTISCALE_VIEWS,MODEL_EXPLORATION,RESEARCH_COCKPIT,RESEARCH_EXCHANGE}.md`.
- New this cycle: `src/{magnified-viewport,vascular-cross-sections}.js`,
  `scripts/browser-smoke-phases-cde.js`, `scripts/browser-resource-matrix.js`,
  `tests/fixtures/research-exchange/golden-digests.json` (+ byte copy in regen-workbench).
- Exchange contract: `regen-workbench/BIOPRINT_EXCHANGE.md` + `tools/bioprint_exchange.py`.

## Environment quirks (do not re-discover)
- `/usr/bin/python3` is stripped (no `json`/`unittest`) → use
  `/home/vscode/.local/bin/python3.12`. Shell transport mangles `!`/quoting → write scripts
  to `/tmp/*.py|*.mjs` via the editor, then run them.
- Playwright runner: 60 s per call; files must live under `/tmp/cline-playwright`; the
  runner wraps the file as an expression (strip the trailing `;`); `waitForFunction` rAF
  polling is unreliable in its background page → use interval polling helpers; runner
  `globalThis` does NOT persist across calls → pass state via page `localStorage`.
- Sweep axes accept 2..10 explicit values (validated); same-tick run+cancel makes abort
  tests deterministic. Quality/theme switches cost ~1.5–2 s each in headless (shadow
  recompiles) → matrix runs in 2-cycle bounded runs.
- Any edit inside the provenance closure → `npm run provenance:build`, re-run
  `provenance:check` + `verify:release`.

## Standing not-run gates (report honestly, never silently claim)
Owner visual review (evidence produced in docs/VISUAL_DESIGN.md) · citation/scientific
review · live-provider demo (needs owner credentials) · deployment.

## Next actions on owner request
Owner visual review session · citation/scientific review · live-provider demonstration only with
explicit owner credentials/opt-in · deployment only with explicit authorization.
