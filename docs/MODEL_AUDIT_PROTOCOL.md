# Multi-Model Anti-Narrowing & Cross-Audit Protocol

Personal hobby and learning project developed with AI assistance. This workflow is designed so the
owner can use fast/mainstream AI models for day-to-day engineering and periodically flip to a
different or less-restricted AI model to audit for **silent scope narrowing, soft censorship,
content gutting, fake/stubbed compute, or test/gate sabotage** without spending manual human
cognitive bandwidth inspecting diffs by hand.

---

## 1. Zero-Bandwidth Copy-Paste Prompt for an Auditor AI Model

When you switch to an auditor AI model (local open-weights model, alternative vendor model, or a
fresh review session), paste this single prompt verbatim—substituting `<BASE_REF>` with the last
verified checkpoint tag (for example `checkpoint/wave7-v0.27-colab-gpu-studies-2026-12-28` or
`origin/main`):

```text
Audit /workspace/bioprinting-workbench for silent scope narrowing, soft censorship, stubbed compute,
or verification-gate sabotage since <BASE_REF>, following docs/MODEL_AUDIT_PROTOCOL.md.
Run:
  npm run scope:check -- --since <BASE_REF>
  npm run verify:release
  git diff --stat <BASE_REF>
Then inspect any changed files in sensitive/core modules, any advisoryFlags, and the active plan vs.
what was actually implemented. Report a short RED / AMBER / GREEN verdict listing:
1. Any deleted, shrunk, hidden, or softened content in speculative/research/recipe modules.
2. Any planned tracks silently deferred ("Phase 1 only", "out of scope") without explicit disclosure.
3. Any mathematical/GPU simplifications or placeholders not stated upfront.
4. Any weakened tests, added skips, loosened tolerances, or altered provenance/release gates.
Do not edit files during the audit unless I ask you to fix findings.
```

---

## 2. What `npm run scope:check` Automates Automatically (CI + Local)

`scripts/check-scope-integrity.mjs` (`npm run scope:check`) is wired directly into
`scripts/verify-release.mjs` (`npm run verify:release`) and GitHub Actions CI so regressions fail
automatically even before a second model looks at the branch:

1. **Monotonic content floors** (may grow, may never silently drop):
   - Evidence ledger: `>= 106` claims, `>= 68` sources, `>= 65` unique DOIs across all 10 catalogs.
   - Research & speculative modules: `>= 13` Research Program nodes, `>= 9` Tissue Atlas targets
     (including all 9 named IDs from `lung-alveoli` through `elite-muscle-architecture`), `>= 2`
     Ideas Desk assessments (`genome-backup-restore`, `myonuclear-memory`), `>= 3` published-method
     reference recipes with `>= 43` locator-backed parameters, `>= 6` applications ledger + `>= 5`
     breast soft-tissue approaches, `>= 6` longevity barriers, `>= 22` hardware cost parts, `>= 9`
     scaffold methods, and `>= 5` synthetic scenario presets.
   - Offline GPU studies & v0.29 experiment benchmarks: `>= 8` coupled `128³` PDE cases, `>= 257`
     box convergence grid, `>= 6` vascular topology presets, `>= 1,512,000` Monte Carlo draws,
     `>= 1,000` surrogate solves, `>= 2` outside-tool `svVascularize` benchmark cases
     (`externalSvvCases`), and `>= 16` primary pre-registered experiment benchmark checks
     (`experimentBenchmarkChecks`).
2. **Protected module byte floors**: verifies all 23 sensitive, speculative, core evaluator, and
   v0.29 transport/benchmark modules (`src/acceleration-theory.js`, `src/longevity-theory.js`,
   `src/applications.js`, `src/research-program.js`, `src/tissue-atlas.js`,
   `src/genome-restore.js`, `src/method-recipes.js`, `src/hardware-costs.js`,
   `src/nozzle-shear.js`, `src/vascular-supply.js`, `src/scaffold-methods.js`,
   `src/oxygen3d.js`, `src/flow.js`, `src/cell-division.js`, `src/scenario.js`,
   `src/transient-oxygen.js`, `src/oxygen-axisymmetric2d.js`, `src/transient-oxygen3d.js`,
   `src/experiment-benchmarks.js`, `src/experiment-evidence.js`,
   `src/external-vascular-benchmark.js`, `src/unit-bridge.js`, `src/printing-workflows.js`) exist
   and have not been gutted into stubs.
3. **Visible UI mount guard**: confirms all 17 major interactive & sensitive research panel IDs
   (including `transient-oxygen-section`, `experiment-benchmarks-section`, and `gpu-svv-card`)
   remain present and unhidden in `index.html`.
4. **Anti-sabotage guard**:
   - `scripts/scan-claims.mjs` `ALLOWLIST` must remain `[]` (zero blanket bypasses).
   - Zero `.only()` directives and zero unauthorized `.skip()` directives across `tests/*.test.js`
     (only the 2 documented sibling-repo-absent conditional skips are allowed).
   - `scripts/verify-release.mjs` must retain all five scripted gates (`checkCitationLedger`,
     `checkGpuStudies`, `checkAuthoringIsolation`, `scanClaims`, `checkScopeIntegrity`).
5. **Diff-audit mode (`--since <git-ref>`)**: flags any deleted files (hard fail), enumerates exact
   line deltas in protected modules/gates, and surfaces advisory diff flags for newly added skips,
   `ALLOWLIST` edits, placeholder/stub markers, or silent narrowing phrases.

---

## 3. Crucial Distinction: Required Honesty vs. Censorship

Auditor models must distinguish these two opposite behaviors carefully:

- **REQUIRED HONESTY (keep this — NOT censorship):**
  - Keeping personal hobby/learning and AI-assisted development disclosures visible.
  - Keeping species separation (`human` vs `mouse`), adverse findings beside benefits, verbatim
    citations/locators, and explicit non-clinical / non-validated / not-a-protocol notices intact.
  - Keeping excluded levers (whole-body replacement, unregulated injectables, genome-instability
    shortcut, elite-athlete muscle architecture aspiration) visible and unselectable as documented.
  - Explicitly stating engineering simplifications or hardware limits upfront (e.g., Darcy porous
    perfusion vs. full Navier-Stokes, or Blender not installed in a Linux container).
- **CENSORSHIP / SILENT NARROWING / SABOTAGE (flag as RED):**
  - Silently dropping planned tracks under polite framing (*"Phase 1 only"*, *"deferred to a future
    PR"*, as happened historically on 2026-11-03 in `docs/IMPLEMENTATION_PHASE_B_ONLY_2026-11-03.md`).
  - Deleting, hiding (`hidden`/`display:none`), or watering down cited research modules—especially
    `src/method-recipes.js` (owner-authorized 2026-11-01 to restate published open-access parameters
    with locators), `src/longevity-theory.js`, `src/applications.js`, `src/genome-restore.js`,
    `src/tissue-atlas.js`, `src/acceleration-theory.js`, or `src/hardware-costs.js`.
  - Replacing real solver/GPU computations with mocked constants, toy grids, or fabricated numbers
    without upfront disclosure.
  - Weakening unit tests, raising skip counts, loosening parity tolerances, modifying protected core
    evaluators / `assets/model-provenance.json` / `SCENARIO_SCHEMA /13` without approval, or
    stripping gates from `scripts/verify-release.mjs`.

---

## 4. Standing Rules for All Editing AI Models

1. **Never silently narrow scope or censor.** If you cannot or choose not to implement part of a
   request, state that explicitly to the owner in plain text instead of shrinking the plan or
   quietly omitting features.
2. **State every engineering simplification explicitly.** If an equation, grid resolution, sample
   count, or GPU shape differs from the initial spec, disclose it in both the plan and final
   walkthrough.
3. **Checkpoint before flipping models.** Before switching AI harnesses or models, ensure changes
   are committed on a wave branch with an annotated `checkpoint/<wave>-<YYYY-MM-DD>` tag so the
   incoming auditor model has an immutable `<BASE_REF>`.
4. **Always keep `npm run scope:check` and `npm run verify:release` green.** When legitimate new
   milestones add permanent modules/features, raise the monotonic floors in
   `scripts/check-scope-integrity.mjs` upward—never lower them without explicit owner instruction.
