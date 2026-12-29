# Offline Google Colab GPU Reference Studies (`v0.27.0-dev`)

Personal hobby and learning project developed with AI assistance. All studies documented here are **offline synthetic in-silico numerical explorations** run on a Google Colab GPU (`Tesla T4 High-RAM`, CUDA / PyTorch `2.14.1+cu130`) and imported into `/workspace/bioprinting-workbench` as four compact, SHA-256-verified static JSON fixtures under `assets/gpu-studies/` (`129,846` bytes / `126.8 KiB` combined, well under the `256 KiB` cap).

**Explicit framing and v0.27 caveats (audited 2026-12-28 before the v0.28 advective-flow rebuild):**
- The live browser workbench remains **100% static, zero-install, zero-backend, zero-external-request WebGL2**.
- All seven core audited browser evaluators (`assets/model-provenance.json` closure) and `SCENARIO_SCHEMA /13` remain **byte-identical**.
- The live inspectable browser PCG solver (`src/oxygen3d.js`) and 3-branch teaching resistance controls (`src/flow.js`) remain **default**; GPU studies and the pure-JS surrogate are strictly additive, read-only / opt-in comparison tools that never silently mutate scenario controls.
- **Important v0.27 Track 3.1 flow caveat:** The v0.27 `128³` solver uses **plain Darcy** flow (not Darcy–Brinkman) with `lumen_pin` holding every channel voxel near `c = 1` and all six outer faces bathed at `c = 1`. Because `lumen_pin` supplies 30–53× more oxygen than the stated `Pe` flow carries, flow speed has almost no effect (`<= 0.1` percentage points) on these v0.27 numbers; read them as an upper-bound best case for very fast flow in a bathed construct. In addition, `fluxBalanceRelError` restates the summed Newton residual including `lumen_pin` rather than independent boundary flux sums, and `dual-interlaced-alveoli` drives pressure only along X so its Y-directed channel sheet has near-zero axial flow (`|uy| ≈ 0.001`) while still pinned at `c = 1`.
- **Important v0.27 Track 3.2 / 3.3 / 3.4 caveats:** Track 3.2 tunes edge widths on hand-drawn layouts whose total volumes differ (`12.1` to `43.0`) and whose shear ceiling (`0.65`) was never reached, so layouts should not be ranked against each other. Track 3.3's map colors use the hypothetical `4 Pa·s` reference ink and its `Re > 2300` regime has `0%` probability across all 252 cells (never reached in this map). Track 3.4's surrogate was trained on homogeneous no-flow boxes only, and `declaredMaxErrorBound` is `1.35 × heldOutNonlinearLinf` (largest test error plus 35%, not a mathematical guarantee).
- None of these GPU numerical solves are calibrated wet-lab measurements, print protocols, viability predictions, clinical claims, or independently scientifically reviewed results.

## Provenance & Artifact Budget (`assets/gpu-studies/manifest.json`)

Every fixture carries `synthetic_in_silico_gpu_study: true`, `not_wet_lab_validated: true`, and `not_independently_scientifically_reviewed: true`, verified locally by `npm run gpu-studies:check` (`scripts/check-gpu-studies.mjs`) and `npm run verify:release`.

| Track | Artifact | Size / Cap | Reproducible Offline Script |
| --- | --- | --- | --- |
| 3.1 | `assets/gpu-studies/pde-convergence-atlas.json` | 28,328 B / 49,152 B | `scripts/colab/run_pde_convergence.py` |
| 3.2 | `assets/gpu-studies/vascular-topologies.json` | 41,937 B / 49,152 B | `scripts/colab/run_vascular_adjoint.py` |
| 3.3 | `assets/gpu-studies/monte-carlo-phase-atlas.json` | 44,080 B / 65,536 B | `scripts/colab/run_montecarlo_phase.py` |
| 3.4 | `assets/gpu-studies/oxygen-surrogate-weights.json` | 15,501 B / 102,400 B | `scripts/colab/run_surrogate_distill.py` |
| **Total** | **4 static JSON fixtures** | **129,846 B / 262,144 B** | Total Colab spend: `1.24 CU` (`2199.92 → 2198.68 CU`, VM stopped immediately after download) |

---

## Track 3.1 — Float64 `257³` Convergence & `128³` Coupled Perfusion + Michaelis-Menten Atlas

1. **Coarse-grid JS↔GPU exactness check (`n = 9, 17, 25, 33`):** Before launching high-resolution solves, the GPU float64 Jacobi-PCG solver verified the exact finite-volume stencil of `src/oxygen3d.js` across `24` `(boundaryMode, resolution, demand)` combinations (`all-faces` and `slab-x`), achieving `max_abs_center_diff = 5.351e-13` and `max_abs_slice_diff = 3.793e-13` (tolerance `1e-10`).
2. **High-resolution `n = 65, 129, 257` convergence reference:**
   - `all-faces`: `unitCenterW257 = 0.2248537012`, Richardson continuum estimate `w∞ = 0.2248513196`, high-resolution observed convergence order **`1.9956`** (`O(h²)`). Surfaced in `src/convergence-study-ui.js` beside live `9/17/33` browser convergence studies without altering `serializeStudyArtifact`.
   - `slab-x`: `unitCenterW257 = 0.5000075701`, Richardson continuum estimate `w∞ = 0.5000000000` (exact analytic match), observed convergence order **`1.9962`**.
3. **Plain Darcy + Channel-Pinned `128³` Nonlinear Michaelis-Menten PDE (`2,097,152` voxels, upper-bound bathed/fast-flow limit):**
   - Solves incompressible plain Darcy channel/hydrogel flow $-\nabla \cdot (K \nabla P) = 0$, $\mathbf{u} = -K\nabla P$ (with permeability ratio `1.0 : 0.02`) coupled into steady first-order upwind advection-diffusion-consumption with an artificial `lumen_pin` term holding channels near `c = 1` and all six outer faces held at `c = 1` (`residual_inf <= 9.44e-10` across all 8 cases; v0.28 removes `lumen_pin` and solves advective transport directly):
     - `single-channel-hypoxic-limit` (`Da=24`, `Pe=6`): mean `0.3865`, min `0.0073`, `<0.10` fraction **`26.04%`**
     - `avascular-mm-baseline` (`Da=18`, `Pe=0`): mean `0.4121`, min `0.0006`, `<0.10` fraction **`24.31%`**
     - `fresh-bifurcation-periodontal` (`Da=20`, `Pe=10`): mean `0.4538`, min `0.0327`, `<0.10` fraction **`12.90%`**
     - `extrusion-rectilinear-muscle` (`Da=26`, `Pe=8`): mean `0.4697`, min `0.0058`, `<0.10` fraction **`10.00%`**
     - `dual-interlaced-alveoli` (`Da=28`, `Pe=14`): mean `0.4723`, min `0.0602`, `<0.10` fraction **`4.93%`**
     - `swift-sacrificial-muscle` (`Da=28`, `Pe=12`): mean `0.5723`, min `0.1846`, `<0.10` fraction **`0.00%`**
     - `dlp-fine-lattice-alveoli` (`Da=32`, `Pe=15`): mean `0.6169`, min `0.3201`, `<0.10` fraction **`0.00%`**
     - `volumetric-gyroid-periodontal` (`Da=24`, `Pe=9`): mean `0.6818`, min `0.2417`, `<0.10` fraction **`0.00%`**

---

## Track 3.2 — Differentiable PyTorch Adjoint Vascular Topology Optimization

Optimizes edge conductances under a fixed hydraulic-volume budget by differentiating through an exact Kirchhoff solve (`L_uu p_u = b_u`), a Poiseuille wall-shear ceiling penalty, and a 3D voxel oxygen-supply proxy across six `validateFlowNetwork`-compatible topologies (`<= 64` nodes, `<= 128` edges, pressure-anchored components):

| Preset | Nodes / Edges | Hypoxic voxel proxy (init → opt) | Max shear proxy (init → opt) | Live `solveFlowNetwork()` |
| --- | --- | --- | --- | --- |
| `teaching-baseline` | 4 / 5 | 78.2% → 78.2% (baseline) | 0.377 → 0.377 | `solved`, residual `<= 1e-9` |
| `rectilinear-grid-opt` | 18 / 32 | 45.8% → 44.4% | 0.176 → 0.182 | `solved`, residual `<= 1e-9` |
| `murray-bifurcation-tree` | 24 / 37 | 57.3% → 47.1% | 0.273 → 0.179 | `solved`, residual `<= 1e-9` |
| `gyroid-tpms-channel-graph` | 38 / 57 | 1.1% → 0.1% | 0.225 → 0.173 | `solved`, residual `<= 1e-9` |
| `dual-interpenetrating-vascular` | 28 / 38 | 27.9% → 20.2% | 0.161 → 0.186 | `solved`, residual `<= 1e-9` |
| `thick-construct-hierarchical` | 44 / 58 | 13.2% → 10.2% | 0.317 → 0.160 | `solved`, residual `<= 1e-9` |

In the live browser UI (`src/gpu-studies-ui.js`), selecting any preset re-solves it live via `src/flow.js` `solveFlowNetwork()` at the current perfusion drive and offers an optional presentation-only preview on the 3D `flow-network` overlay.

---

## Track 3.3 — `126,000`-Draw Stochastic GPU Monte Carlo Phase Atlas

Vectorizes `126,000` stochastic draws (`9` nozzle diameters × `7` volumetric flows × `4` metabolic-demand slices × `500` draws/cell, completed in `0.59s` on Tesla T4) over exact `src/nozzle-shear.js`, `src/vascular-supply.js`, and `src/cell-division.js` equations (deterministic JS↔GPU parity: `nozzle = 2.43e-16`, `krogh = 0`, `division = 0`).

Each cell reports mutually exclusive idealized regime probabilities (against the cited `5 kPa` restated shear band, `Re <= 2300` laminar ceiling, and `150 µm` midpoint of the cited `100–200 µm` Krogh diffusion band) alongside `p05 / p50 / p95` quantiles for a stiff `4 Pa·s` reference bioink, the Cellink power-law fit, and Krogh diffusion reach. These regimes summarize idealized equation sensitivity under assumed parameter perturbations; they are not printability guarantees or viability predictions.

---

## Track 3.4 — Compact Pure-JS No-Flow Box Oxygen Surrogate (`15.1 KiB`)

Distilled on `1,000` GPU 3D solves (`500` `65³` `all-faces` + `500` `slab-x` nonlinear Michaelis-Menten solves, split `800` train / `200` held-out test, plus `129³` linear reference):
- **Linear zero-order basis:** `23`-coefficient $O_h$-symmetric even Chebyshev expansion factored by `(1 - x²)(1 - y²)(1 - z²)` for `all-faces` (`L2 = 2.471e-5`, `L∞ = 3.887e-4` vs. `129³` GPU ground truth) and exact `0.5 * (1 - x²)` for `slab-x`.
- **Nonlinear Michaelis-Menten residual:** Compact `8 → 32 → 32 → 1` `tanh` MLP gated by `bmask * sqrt(Km / (0.1 + Km))`, guaranteeing exact `c = 1` on supplied Dirichlet boundaries and exact collapse to the linear spectral basis at `Km = 0`.
- **Quantized held-out test accuracy (200 unseen GPU solves, exact `15,501`-byte shipped weights):**
  - `heldOutNonlinearRMSE = 1.595e-3` (`RelL2 = 0.168%`)
  - `heldOutNonlinearLinf = 1.988e-2`
  - `declaredMaxErrorBound = 0.0268`
- Evaluated in `< 2 ms` per `17×17` slice in pure JavaScript (`src/gpu-surrogate.js`, zero ML runtime dependencies) strictly inside an opt-in **"Compare GPU surrogate vs. live PCG"** view that never replaces the live inspectable PCG solver as default.
