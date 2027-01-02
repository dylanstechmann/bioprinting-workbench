# Local candidate review and publication boundaries

Current development version: **0.29.0-dev** (v0.27.0-dev was merged to `main` via PR #7 `24ed66d`
and deployed via allowlisted GitHub Pages on 2026-12-28; v0.28 PR #8 label/caveat hygiene and
PR #9 advective-flow GPU studies are staged on wave branches, and v0.29 builds "Compare with Real
Experiments" on top). This personal learning project is AI-assisted; software verification is
agent-run and does not establish biological validation.

## Authorization

Implementation approval is not permission to commit, tag, push, create a release or deploy.
GitHub Pages is configured for **GitHub Actions allowlisted workflow** publication
(`build_type: workflow`, manual `workflow_dispatch` via `.github/workflows/pages-allowlist.yml`
on `main`), staging only the allowlisted `collectReleaseInventory()` web files rather than the
repository root. Recheck configuration immediately before any separately authorized publication.
Do not auto-publish or copy a repository wholesale.

No commit or deployment is performed by `npm run verify:release`. It runs local tests,
syntax, version consistency, evidence-contract, asset hashes and whitespace checks and
builds an allowlisted candidate inventory. Optional report:

```sh
cd /workspace/bioprinting-workbench
npm run verify:release -- --out /tmp/bioprint-release-verification.json
```

Do not call a candidate release approved because this command succeeds: browser checks,
source support, claims review, Blender isolation, owner authorization and deployment are
explicitly **not-run** by this script. `candidateCommit` is null for the uncommitted tree.
Inventory paths are project-relative. No `.git`, credentials, `.env`, tests, Python authoring
scripts or temporary reports should be published. Preserve project and vendored licenses.

## Before requesting release approval

1. Inspect guidance, sole-editor ownership, tracked **and untracked** source, binary hashes
   and exact candidate diff; preserve existing implementation and history.
2. Run `npm test`, `npm run check`, `npm run verify:release`, Python compilation without
   bytecode, citation resolution/support checks, claims review and `git diff --check`.
3. Run bounded browser smoke/failure cases, including Pages-style subpath, blocked asset,
   blocked worker, no WebGL, migration and the candidate's actual scenario download.
4. Inspect preview/layout, keep AI disclosure and evidence limitations. Record actual
   results and not-run cases in VERIFICATION.md. A HIGH disclosure false positive is a
   reviewed exception, never a clean scan or a reason to remove the disclosure.
5. Present version, staged-file proposal, known limitations and last-known-good revision.
   Ask for specific commit/push/publication authorization, not generic feature approval.

Only after authorization, finalize versions/notes and reviewed commit, verify Pages source
and publish within granted scope. Confirm deployed revision and live subpath worker,
five GLB assets, `assets/gpu-studies/*.json` (the four manifest-pinned studies plus
`svvascularize-benchmark.json`), `#transient-oxygen-section`, `#experiment-benchmarks-section`,
`#gpu-svv-card`, evidence panels, recipe cards, /13 download/restore and old-version migration. Reverting or
redeploying the recorded prior revision is also a publication action needing permission.
Never claim the published GitHub Pages site changed based on local tests alone.