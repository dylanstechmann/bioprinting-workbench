# Offline Google Colab GPU Reference Studies (`v0.28.0-dev` & `v0.29.0-dev`)

Personal hobby and learning project developed with AI assistance. All studies documented here are **offline synthetic in-silico numerical explorations** run on a Google Colab GPU (`Tesla T4`, CUDA `13.0`, PyTorch `2.14.1+cu130`) and imported into `/workspace/bioprinting-workbench` as four manifest-pinned core JSON fixtures under `assets/gpu-studies/` (`196,953` bytes / `192.3 KiB` combined, under the `262,144`-byte / `256 KiB` cap) plus one dedicated v0.29 outside-tool `SimVascular/svVascularize` benchmark fixture (`32,954` bytes, under its `49,152`-byte cap).

**Explicit framing and boundaries:**
- The live browser workbench remains **100% static, zero-install, zero-backend, zero-external-request WebGL2**.
- All seven core audited browser evaluators (`assets/model-provenance.json` closure) and `SCENARIO_SCHEMA /13` remain **byte-identical**.
- The live inspectable browser PCG solver (`src/oxygen3d.js`) and 3-branch teaching resistance controls (`src/flow.js`) remain **default**; GPU studies and the pure-JS no-flow surrogate are strictly additive, read-only / opt-in comparison tools that never silently mutate scenario controls.
- None of these offline GPU numerical solves are calibrated wet-lab measurements, print protocols, viability predictions, clinical claims, or independently scientifically reviewed results.

## Provenance & Artifact Budget (`assets/gpu-studies/manifest.json`)

Every fixture carries `synthetic_in_silico_gpu_study: true`, `not_wet_lab_validated: true`, and `not_independently_scientifically_reviewed: true`, verified locally by `npm run gpu-studies:check` (`scripts/check-gpu-studies.mjs`, 7/7 checks including the v0.29 external `svVascularize` SHA-256 gate) and `npm run verify:release`.

| Track | Artifact | Schema | Size / Cap | Reproducible Offline Script |
| --- | --- | --- | --- | --- |
| 3.1 | `assets/gpu-studies/pde-convergence-atlas.json` | `/2` | 95,571 B / 102,400 B | `scripts/colab/run_pde_convergence.py` |
| 3.2 | `assets/gpu-studies/vascular-topologies.json` | `/2` | 37,924 B / 65,536 B | `scripts/colab/run_vascular_adjoint.py` |
| 3.3 | `assets/gpu-studies/monte-carlo-phase-atlas.json` | `/2` | 47,957 B / 65,536 B | `scripts/colab/run_montecarlo_phase.py` |
| 3.4 | `assets/gpu-studies/oxygen-surrogate-weights.json` | `/1` | 15,501 B / 102,400 B | `scripts/colab/run_surrogate_distill.py` (retained from v0.27) |
| **Total** | **4 static JSON fixtures** | — | **196,953 B / 262,144 B** (`192.3 KiB`) | v0.28 Colab spend: **`8.33 CU`** (`2,189.53 → 2,181.20 CU` on shared external T4 VM; `bioprint-v028` stopped immediately after downloads while preserving sibling session `regen-w2-docking`) |

---

## Primary Literature Parameters (7 Opened NIH PMC Sources)

Physical dimensions, oxygen diffusivity, uptake rates, Michaelis–Menten half-saturation, medium viscosity, hydrogel Darcy permeability, and physiological wall-shear caps for Track 3.1 and Track 3.2 come from seven opened primary NIH PMC articles (`scripts/colab/perfusion_specs.py`):

| Source ID | Citation & PMCID / DOI | Exact Locator Used |
| --- | --- | --- |
| `skylar-scott-2019-swift` | Skylar-Scott MA et al., *Science Advances* 2019;5(9):eaaw2459 (`PMC6731072`, `10.1126/sciadv.aaw2459`) | Results Fig. 1B (~200M cells/mL), Fig. 3A–C & fig. S8–S9 (4.2×4.2 mm avascular control ~0.8 mm viable rim; 4 mm thick mold at `250 µL/min`), Fig. 4 & fig. S13 (single-channel `500 µL/min`, ~0.8 dyn/cm²). |
| `carroll-2021-agarose` | Carroll SF, Buckley CT, Kelly DJ, *Front Bioeng Biotechnol* 2021;9:591126 (`PMC8188180`, `10.3389/fbioe.2021.591126`) | Table 1 (`D_ag = 2.77×10⁻³ mm²/s`, 20–40M cells/mL, `C_surface = 185 µM` at 20% O₂; note Table 1 prints a unit typo `Km = 63 µmol/mm³` citing Heywood 2010) & Results Fig. 3B (day-0 `Qm`: BMSC `43.2 ± 6.2`, chondrocyte `18.1 ± 0.6 amol/cell/s`). |
| `magliaro-2019-collagen` | Magliaro C et al., *Front Bioeng Biotechnol* 2019;7:251 (`PMC6796794`, `10.3389/fbioe.2019.00251`) | Table 2 (1.25 mm HepG2 collagen constructs: 0.5–5M cells/mL, `D = 0.9–1.2×10⁻⁹ m²/s`, `Km = 4.1×10⁻³` to `2.8×10⁻² mol/m³`, `Vmax = 6.1×10⁻⁵` to `1.3×10⁻⁴ mol/m³/s`). |
| `wagner-2011-ocr` | Wagner BA, Venkataraman S, Buettner GR, *Free Radic Biol Med* 2011;51(3):700–712 (`PMC3147247`, `10.1016/j.freeradbiomed.2011.05.024`) | Table 1 & Table A1 (`192 µM` dissolved O₂ in 175 mM aqueous medium at 37 °C before 5% CO₂ dilution; cell-line OCR 4–45+ `amol/cell/s`). |
| `moreno-arotzena-2015-perm` | Moreno-Arotzena O et al., *Materials* 2015;8(4):1636–1651 (`PMC4538789`, `10.3390/ma8041636`) | Section 3.2 Permeability Quantification (Darcy permeability `K = 1.00×10⁻¹² m²` for collagen type I, `5.73×10⁻¹³ m²` for fibrin). |
| `shiwarski-2025-fresh` | Shiwarski DJ et al., *Science Advances* 2025;11(16):eadu5905 (`PMC12017336`, `10.1126/sciadv.adu5905`) | Results Fig. 1E (FRESH collagen lumens `750` down to `250 µm` ID) & Fig. 3 (37 °C medium viscosity `0.78 cP`; physiological wall shear `1–10 dyn/cm²` for large veins and small arteries). |
| `roux-2020-wss` | Roux E et al., *Front Physiol* 2020;11:861 (`PMC7396610`, `10.3389/fphys.2020.00861`) | Section *Shear Stress Patterns and Physiological Values* (arterial WSS `1–2 Pa = 10–20 dyn/cm²`; venous WSS `0.1–0.6 Pa = 1–6 dyn/cm²`). |

### Tissue Profiles (4.0 mm Cube, `C₀ = 0.185 mol/m³`, `µ = 0.78 mPa·s`)

| Profile ID | Cells & Gel | `Vmax` (`mol/m³/s`) | `D` (`m²/s`) | `Km` (`mol/m³`) | Dimensionless `Da` | Dimensionless `Km/C₀` |
| --- | --- | --- | --- | --- | --- | --- |
| `bmsc-agarose-40m` | Human BMSCs (`40M/mL`, 2% agarose, day 0) | `1.728×10⁻³` | `2.77×10⁻⁹` | `0.0062` | **`13.4881`** | **`0.03351`** |
| `chondrocyte-agarose-40m` | Chondrocytes (`40M/mL`, 2% agarose, day 0) | `7.24×10⁻⁴` | `2.77×10⁻⁹` | `0.0062` | **`5.6513`** | **`0.03351`** |
| `hepg2-collagen-5m` | HepG2 (`5M/mL`, collagen gel) | `1.30×10⁻⁴` | `9.00×10⁻¹⁰` | `0.0280` | **`3.1231`** | **`0.15135`** |

---

## Track 3.1 — Float64 `257³` Box Convergence & `128³` Advective Perfusion + Michaelis–Menten Atlas

### 1. No-Flow Box Convergence (`n = 9..257`) & JS Parity
- **Coarse-grid JS↔GPU exactness (`n = 9, 17, 25, 33`):** Across `24` `(boundaryMode, resolution, demand)` checks (`all-faces` and `slab-x`), `maxAbsCenterDiff = 5.351e-13`, `maxAbsSliceDiff = 3.793e-13`, `maxAbsBalanceDiff = 5.784e-12` (tolerance `1e-10`).
- **High-resolution `n = 65, 129, 257` reference:**
  - `all-faces`: `unitCenterW257 = 0.2248537012`, Richardson continuum `w∞ = 0.2248513196`, observed order **`1.9956`** (`O(h²)`). Surfaced in `src/convergence-study-ui.js` beside live `9/17/33` browser studies without altering `serializeStudyArtifact`.
  - `slab-x`: `unitCenterW257 = 0.5000075701`, Richardson continuum `w∞ = 0.5000000000` (exact), observed order **`1.9962`**.

### 2. Advective Transport Model (No `lumen_pin`) & 7-Point Verification Battery
v0.28 removes the artificial v0.27 `lumen_pin` source completely. Oxygen enters solely at perfused channel inlets (`c = 1.0`, plus outer walls in `bathed` mode), convects along channels via 2nd-order Van Albada TVD-Upwind advection inside a mixed-precision defect-correction Newton solver (`float64` outer residual and boundary flux audit; `float32` inner BiCGSTAB + `O(log₂ n)` 3D XYZ Parallel Cyclic Reduction preconditioner), diffuses into watertight cell-laden gel (`K_gel = 0`), is consumed by Michaelis–Menten uptake `Da * c / (c + Km)`, and leaves convectively at channel outlets. Straight and dual-sheet (`X` + `Y`) channels use exact laminar Poiseuille profiles; branching (`fresh-bifurcation-channel`) and `volumetric-gyroid-network` solve 3D MAC incompressible Stokes flow (`div u / u_max <= 1.23e-6`).

| Verification Check | Observed Result | Gate / Threshold | Status |
| --- | --- | --- | --- |
| 1. `128³` 3D MAC Stokes vs. exact Hagen–Poiseuille (`r = 0.28`) | `Q_Stokes = 0.0012221` vs `Q_exact = 0.0012069` (`relErr = 1.261%`) | `<= 3.0%` | **PASS** |
| 2. `64³` Krogh axial drop (`single-central-channel`) | `Δc_num = 0.020903` vs `Δc_exact = 0.020962` (`relErr = 0.282%`, `fluxErr = 3.23e-13`) | `<= 5.0%` | **PASS** |
| 3. `64³` fast-flow limit vs. always-full lumen | `sealedDiff = 0.186 pp`, `bathedDiff = 0.000 pp` | `<= 1.0 pp` | **PASS** |
| 4. Independent boundary-flux conservation (pre-check + all 96 `128³` solves) | Pre-check `6.93e-13` / `1.19e-11`; sweep max across all 96 solves **`5.315e-9`** | `<= 1.0e-3` | **PASS** |
| 5. `48³` GPU vs. independent CPU NumPy reference (`cpu_perfusion_ref.py`) | `maxAbsFieldDiff = 4.441e-16` (`gpuHypoxic = cpuHypoxic = 54.58%`) | `<= 1.0e-6` | **PASS** |
| 6. `128³` vs. `192³`/`256³` grid refinement (`Q = 50 µL/min`) | `0.00–0.30 pp` on 7 layouts; `1.24 pp` on `volumetric-gyroid-network` (displayed in UI) | Reported in UI (`<= 1.24 pp`) | **PASS** |
| 7. Flow sensitivity exceeds grid error | Minimum layout max flow swing **`8.03 pp`** > max grid diff **`1.24 pp`** | `minSwing > maxGridErr` | **PASS** |
| Live JS `16³` perfused parity (`scripts/verify-perfused-small.mjs`, 6 anchors) | Re-solved live in pure JS inside `npm run gpu-studies:check` (`Q = 0, 10, 250 µL/min`, bathed & sealed) | `< 1e-8` | **PASS** |

### 3. Avascular `128³` Controls (No Channels, 4.0 mm Cube)
- **`avascular-bmsc-40m`** (`Da = 13.4881`): bathed starved (`c < 0.10`) = **`27.77%`** (mean `0.4073`), sealed = **`100.00%`** (`0.0000`).
- **`avascular-chondrocyte-40m`** (`Da = 5.6513`): bathed starved = **`4.61%`** (mean `0.6017`), sealed = **`100.00%`** (`0.0000`).
- **`avascular-hepg2-5m`** (`Da = 3.1231`): bathed starved = **`0.00%`** (mean `0.7946`, min `0.4420`), sealed = **`100.00%`** (`0.0000`).

### 4. Coupled `128³` Starved-Fraction (`c < 0.10`) vs. Flow Sweep (8 Layouts × 6 Flows × 2 Outer BCs)

| Layout (`profile`, `solver`, `lumen %`) | Outer BC | `0` µL/min | `2` µL/min | `10` µL/min | `50` µL/min | `250` µL/min | `1000` µL/min | Always-Full Ref | Flow Swing | Grid Diff (`128³` vs Finest) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `swift-sacrificial-3x3` (`BMSC`, Poiseuille, `5.08%`) | Bathed / Sealed | `24.49%` / `99.10%` | `22.78%` / `97.23%` | `8.74%` / `85.78%` | `0.00%` / `52.98%` | `0.00%` / `43.89%` | `0.00%` / `40.81%` | `0.00%` / `37.32%` | `24.49` / `58.29 pp` | `0.00` / `0.15 pp` (`256³`) |
| `dlp-fine-lattice-4x4` (`BMSC`, Poiseuille, `5.35%`) | Bathed / Sealed | `24.40%` / `98.30%` | `22.94%` / `95.44%` | `6.92%` / `81.50%` | `0.00%` / `45.51%` | `0.00%` / `37.87%` | `0.00%` / `34.92%` | `0.00%` / `32.37%` | `24.40` / `63.38 pp` | `0.00` / `0.08 pp` (`192³`) |
| `extrusion-rectilinear-2x2` (`BMSC`, Poiseuille, `3.81%`) | Bathed / Sealed | `25.41%` / `99.41%` | `22.69%` / `97.83%` | `12.50%` / `90.47%` | `7.50%` / `80.94%` | `5.09%` / `75.61%` | `4.06%` / `72.67%` | `3.13%` / `69.36%` | `21.35` / `26.74 pp` | `0.00` / `0.04 pp` (`192³`) |
| `fresh-bifurcation-channel` (`BMSC`, 3D Stokes, `1.62%`) | Bathed / Sealed | `26.86%` / `99.86%` | `24.68%` / `97.97%` | `19.23%` / `93.37%` | `16.34%` / `90.34%` | `14.88%` / `88.54%` | `14.35%` / `87.82%` | `14.14%` / `87.49%` | `12.51` / `12.04 pp` | `0.30` / `0.25 pp` (`256³`) |
| `volumetric-gyroid-network` (`BMSC`, 3D Stokes, `18.34%`) | Bathed / Sealed | `22.92%` / `96.34%` | `21.51%` / `93.98%` | `10.66%` / `81.52%` | `0.00%` / `38.93%` | `0.00%` / `14.13%` | `0.00%` / `8.41%` | `0.00%` / `1.08%` | `22.92` / `87.93 pp` | `0.00` / `1.24 pp` (`192³`) |
| `dual-interlaced-sheets` (`BMSC`, Poiseuille XY, `3.88%`) | Bathed / Sealed | `25.49%` / `99.25%` | `23.21%` / `97.28%` | `5.94%` / `87.64%` | `0.00%` / `68.65%` | `0.00%` / `62.79%` | `0.00%` / `60.33%` | `0.00%` / `57.61%` | `25.49` / `38.92 pp` | `0.00` / `0.11 pp` (`192³`) |
| `single-central-channel` (`BMSC`, Poiseuille, `1.56%`) | Bathed / Sealed | `26.90%` / `99.78%` | `24.78%` / `98.06%` | `22.00%` / `95.06%` | `20.49%` / `93.33%` | `19.59%` / `92.30%` | `19.09%` / `91.75%` | `18.60%` / `91.17%` | `7.81` / `8.03 pp` | `0.03` / `0.02 pp` (`192³`) |
| `swift-sacrificial-3x3-hepg2-5m` (`HepG2 5M`, Poiseuille, `5.08%`) | Bathed / Sealed | `0.00%` / `89.85%` | `0.00%` / `7.77%` | `0.00%` / `0.00%` | `0.00%` / `0.00%` | `0.00%` / `0.00%` | `0.00%` / `0.00%` | `0.00%` / `0.00%` | `0.00` / `89.85 pp` | `0.00` / `0.00 pp` (`192³`) |

*Honest physical reading on HepG2 5M:* At Magliaro 2019's `5M cells/mL` uptake (`Da = 3.1231`), outer-bath diffusion alone keeps the entire 4 mm cube above `0.10 C₀` (`0.00%` starved in bathed mode at every flow, though mean O₂ still rises `0.8125 → 0.9446`). In sealed bioreactor housing, however, zero flow starves **`89.85%`** of the construct, dropping to **`7.77%`** at `2 µL/min` and **`0.00%`** by `10 µL/min`.

### 5. Hydrogel Permeability & Inertial Sensitivity Checks
- **Measured collagen permeability (`Moreno-Arotzena 2015`, `K = 1.00×10⁻¹² m²`, `swift-sacrificial-3x3`, `128³`, `Q = 50 µL/min`):** Permeability contrast `K_lumen / K_gel = 3,612.5×` (`K_gel / K_lumen = 2.77×10⁻⁴`) produces **`0.515%`** interstitial gel leakage flow, shifting sealed-wall starved fraction by **`-4.76 pp`** (`52.98% → 48.23%`) and bathed starved fraction by **`0.00 pp`** (`0.00% → 0.00%`).
- **Steady Navier–Stokes inertial check (`fresh-bifurcation-channel`, `Re = 12`, `64³`, `Q = 250 µL/min`):** Picard fixed-point iteration (`finalRelDelta = 1.17×10⁻⁴`) yields `velocityL2DiffVsStokes = 2.45%` and pressure-drop ratio `ΔP_NS / ΔP_Stokes = 1.0499` (`+4.99%` inertial bend loss), while oxygen starved-fraction deltas remain **`-0.01 pp`** bathed (`15.08% → 15.07%`) and **`0.00 pp`** sealed (`88.56% → 88.56%`).

---

## Track 3.2 — Fair Equal-Volume, Equal-Flow Pruned Vascular Topologies

All six candidate networks occupy the exact same **4.0 mm cube**, are projected onto the exact same total lumen volume (**`3.20 mm³ = 5.0%`**), carry the exact same total flow (**`250 µL/min`**, SWIFT 2019 Fig. 3C), and enforce a physical **`10.0 dyn/cm²` (`1.0 Pa`)** physiological wall-shear ceiling (Roux 2020 `PMC7396610`; Shiwarski 2025 `PMC12017336`). The generator accepts solutions within a small **`+0.05 dyn/cm²`** numerical tolerance of that ceiling; the highest final preset is `murray-bifurcation-tree` at **`10.016 dyn/cm²`**, shown as `10.02` in the table rather than rounded below the cap. Prunable networks drop low-flow redundant edges before Stage-2 fine-tuning, and every exported network (`<= 64` nodes, `<= 128` edges) is scored on a **`64³` 3D MAC Stokes + 2nd-order TVD advective Michaelis–Menten PDE** (`bmsc-agarose-40m`, `Q = 250 µL/min`, no `lumen_pin`) and re-solved live in-browser via `src/flow.js` `solveFlowNetwork()`:

| Preset | Nodes / Edges (init → final) | Pruned Edges | Max Wall Shear (`dyn/cm²`, cap `10.0`) | `ΔP` (`Pa`) / Power (`µW`) | `64³` Advective PDE Starved (`Bathed` / `Sealed`) | Kirchhoff Residual |
| --- | --- | --- | --- | --- | --- | --- |
| `teaching-baseline` (unoptimized) | `4N / 5E` → `4N / 5E` | `0` | `1.51` → `1.51` | `2.67` / `0.0111` | `18.83%` / `91.70%` | `1.78e-15` |
| `dense-grid-pruned-topology` | `38N / 93E` → `34N / 52E` | **`41`** | `6.56` → **`9.98`** | `66.83` / `0.2785` | **`0.90%` / `50.22%`** | `5.69e-16` |
| `gyroid-tpms-channel-graph` | `38N / 57E` → `24N / 29E` | **`28`** | `3.56` → **`8.90`** | `31.40` / `0.1308` | **`0.00%` / `59.54%`** | `2.58e-15` |
| `dual-interpenetrating-vascular` | `28N / 38E` → `28N / 38E` | `0` | `1.46` → `7.57` | `26.63` / `0.1110` | `0.22%` / `73.15%` | `3.39e-15` |
| `murray-bifurcation-tree` | `24N / 37E` → `24N / 37E` | `0` | `6.12` → `10.02` | `30.73` / `0.1281` | `0.96%` / `77.33%` | `9.44e-16` |
| `rectilinear-grid-opt` | `18N / 32E` → `18N / 32E` | `0` | `1.85` → `9.96` | `33.75` / `0.1406` | `7.38%` / `78.75%` | `5.97e-15` |

At identical construct volume (`3.20 mm³`) and flow (`250 µL/min`), pruning the dense 3D lattice (`93 → 52` edges) cuts sealed-wall starvation by **`41.5 pp`** relative to the parallel baseline (`91.70% → 50.22%`) while staying below the `10.0 dyn/cm²` wall-shear cap; pruning the gyroid graph (`57 → 29` edges) eliminates bathed hypoxia (`0.00%`) at half the pressure drop (`31.40 Pa`).

---

## Track 3.3 — `1,512,000`-Draw Per-Ink Pressure-Driven GPU Monte Carlo Atlas

Vectorizes **`1,512,000`** classified evaluations (`3.12s` on Tesla T4; `9` nozzle diameters `100–600 µm` × `7` dispensing pressures `10–550 kPa` across a `12.7 mm` cylindrical tip × `2` inks × `4` starting cell densities × `3` O₂ starvation thresholds, `1,000` draws/cell) over exact `src/nozzle-shear.js`, `src/vascular-supply.js`, and `src/cell-division.js` equations (deterministic JS↔GPU parity including pressure roundtrip: `nozzle = 4.99e-15`, `krogh = 0`, `division = 0`):

- **Separate per-ink maps (no mixed-ink coloring):**
  - **`cited-cellink-fit`** (Gomez-Blanco 2023 Eq. I power-law fit, `K = 87.906 Pa·sⁿ`, `n = 0.208` at 37 °C, `PMC10261129`): **`0/63`** cells exceed the `5 kPa` restated shear band, while **`32/63`** cells exceed the `Re > 2300` laminar ceiling at high pressures and wide tips where the strong shear-thinning power law extrapolates far beyond its fitted shear-rate window.
  - **`hypothetical-4pas`** (hypothetical `4.0 Pa·s ± 20%` Newtonian reference): **`4/63`** cells exceed `5 kPa` wall shear (high pressure + wide tips) while **`0/63`** cells exceed `Re > 2300` (`Re << 1` throughout).
- **Density × starvation-threshold Krogh reach:** Covers `5M` (`HepG2` collagen, median reach `~759–1,176 µm`), `20M` (`BMSC` agarose), `40M` (`BMSC` agarose, `~459–614 µm`), and `100M cells/mL` (hypothetical dense scaling, `~220–351 µm`) across `5%`, `10%`, and `20%` of `C₀` cutoffs.
- **Explicitly unmodeled factors:** Crosslink delay (no primary quantitative model sourced), conical nozzle contraction & entrance stress history, and yield stress / wall slip.

---

## Track 3.4 — Compact Pure-JS No-Flow Box Oxygen Surrogate (`15.1 KiB`, Retained from v0.27)

Distilled on `1,000` GPU 3D homogeneous no-flow box solves (`500` `65³` `all-faces` + `500` `slab-x` nonlinear Michaelis–Menten solves, split `800` train / `200` held-out test, plus `129³` linear reference):
- **Linear zero-order basis:** `23`-coefficient $O_h$-symmetric even Chebyshev expansion factored by `(1 - x²)(1 - y²)(1 - z²)` for `all-faces` (`L2 = 2.471e-5`, `L∞ = 3.887e-4` vs. `129³` GPU ground truth) and exact `0.5 * (1 - x²)` for `slab-x`.
- **Nonlinear Michaelis–Menten residual:** Compact `8 → 32 → 32 → 1` `tanh` MLP gated by `bmask * sqrt(Km / (0.1 + Km))`, preserving exact `c = 1` on supplied Dirichlet boundaries and exact collapse to the linear spectral basis at `Km = 0`.
- **Quantized held-out test accuracy (200 unseen GPU solves, exact `15,501`-byte shipped weights):** `heldOutNonlinearRMSE = 1.595e-3` (`RelL2 = 0.168%`), `heldOutNonlinearLinf = 1.988e-2`, heuristic `declaredMaxErrorBound = 0.0268` (`1.35×` max held-out error, not a mathematical proof). Evaluated in `< 2 ms` per `17×17` slice in pure JS (`src/gpu-surrogate.js`) strictly inside an opt-in **"Compare GPU surrogate vs. live PCG"** view that never replaces the live PCG solver as default.

---

## Outside-Tool Benchmark (`v0.29.0-dev`) — `SimVascular/svVascularize` (`svv 0.0.58`)

To benchmark the in-repo Track 3.2 channel graphs against an independent published vascular synthesis tool without altering `assets/gpu-studies/manifest.json` or Track 3.2's `<= 64` nodes / `<= 128` edges contract, `scripts/colab/run_svvascularize_benchmark.py` runs unmodified **`SimVascular/svVascularize` (`svv 0.0.58`)** (Sexton et al., *Science* 2025;388(6752):1198–1204, `doi:10.1126/science.adj6152`, `PMC12490288`) inside the exact same `4.0 mm` cube (`bmsc-agarose-40m`, `Q = 250 µL/min`, `10.0 dyn/cm²` cap) and exports `assets/gpu-studies/svvascularize-benchmark.json`.

- **Artifact & Colab Compute Receipt:**
  - File: `assets/gpu-studies/svvascularize-benchmark.json`
  - Exact size: **`32,954` bytes** (`<= 49,152`-byte cap)
  - Exact SHA-256: `8d74d0c150c888f5f1ae845b62b34804042bb495dcdc514c2db9b19dc9cb9c8e` (pinned as Check #7 in `scripts/check-gpu-studies.mjs`)
  - Exact Colab CU spend: **`1.14 CU`** initial run (`4,169.78 → 4,168.64 CU`, session `bioprint-v029`) + **`~0.89 CU`** shared-VM delta for single-inlet/single-outlet stub boundary-fix regeneration (`4,167.35 → 4,166.46 CU`, session `bioprint-v029-fix` stopped cleanly while preserving shared VM; `~2.03 CU` total)
- **Transparent Raw vs. Equal-Volume Reporting & Boundary Isolation:** Unmodified `svVascularize` forests generate capillary-scale vessel radii with much smaller raw lumen volumes (`0.07405 mm³` and `0.12394 mm³`, raw wall shear `1,044.3` and `604.6 dyn/cm²` at `250 µL/min`). Both the raw unmodified geometry and the uniformly scaled equal-volume geometry (`3.2000 mm³ = 5.0%` matching Track 3.2) are stored in the fixture and surfaced in `#gpu-svv-card`. During rasterization onto the `64³`/`128³` PDE grids, `x = -2 mm` and `x = +2 mm` face voxels are restricted strictly to the arterial `inlet-stub` and venous `outlet-stub` segments so scaled interior branches cannot breach the inlet/outlet planes as spurious boundary ports.

### Fair Equal-Volume (`3.20 mm³`) / Equal-Flow (`250 µL/min`) Comparison: `svVascularize` vs. Track 3.2

| Network | Origin | Nodes / Edges | Raw Vol → Fair Vol (`mm³`) | Fair Max Shear (`dyn/cm²`, cap `10.0`) | Fair `ΔP` (`Pa`) | `64³` Starved (`Bathed` / `Sealed`) | `128³` Starved (`Bathed` / `Sealed`, `±grid pp`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `svv-forest-8-terminals` | `SimVascular/svv 0.0.58` | `178N / 184E` | `0.07405 → 3.2000` (`×6.5739`) | **`3.676`** (`≤ 10`) | `15.85` | `1.05%` / `67.50%` | `1.10%` / `67.78%` (`±0.05` / `±0.29 pp`) |
| `svv-forest-14-terminals` | `SimVascular/svv 0.0.58` | `310N / 322E` | `0.12394 → 3.2000` (`×5.0813`) | **`4.608`** (`≤ 10`) | `22.60` | `2.48%` / `53.73%` | `2.62%` / `55.11%` (`±0.14` / `±1.39 pp`) |
| `dense-grid-pruned-topology` | In-repo Track 3.2 | `34N / 52E` | `— → 3.20` | `9.98` (`≤ 10`) | `66.83` | `0.90%` / `50.22%` | — (`64³` only) |
| `gyroid-tpms-channel-graph` | In-repo Track 3.2 | `24N / 29E` | `— → 3.20` | `8.90` (`≤ 10`) | `31.40` | `0.00%` / `59.54%` | — (`64³` only) |
| `murray-bifurcation-tree` | In-repo Track 3.2 | `24N / 37E` | `— → 3.20` | `10.02` (tol) | `30.73` | `0.96%` / `77.33%` | — (`64³` only) |
| `teaching-baseline` | In-repo Track 3.2 | `4N / 5E` | `— → 3.20` | `1.51` (`≤ 10`) | `2.67` | `18.83%` / `91.70%` | — (`64³` only) |

*Synthetic in-silico comparison only:* Every `svVascularize` solve maintains independent boundary-flux conservation error `<= 7.71e-14` (`<= 1e-3` gate) and Stokes divergence `<= 2.38e-5`. Neither in-repo topologies nor `svVascularize` forests represent wet-lab validation, printable biocompatibility, or host-anastomosing vasculature.

### Reproducing `assets/gpu-studies/svvascularize-benchmark.json` Offline

```sh
pip install svv==0.0.58 pyvista vtk scipy torch numpy
PYTHONPATH=scripts/colab SVV_CHECKPOINT_DIR=/tmp/svv_ckpt \
  SVV_OUT=assets/gpu-studies/svvascularize-benchmark.json \
  python3 scripts/colab/run_svvascularize_benchmark.py
```

Clear `SVV_CHECKPOINT_DIR` (or set `SVV_FORCE_RERUN=1`) for a clean rebuild after modifying
geometry or solver logic; checkpoints also embed a script/parameter SHA-256 fingerprint.

`assets/gpu-studies/svvascularize-benchmark.json` is intentionally pinned **outside**
`assets/gpu-studies/manifest.json` (`EXTERNAL_SVV_SPEC` in `scripts/check-gpu-studies.mjs`,
so `node scripts/check-gpu-studies.mjs --write-manifest` leaves the 4-study `manifest.json` contract
untouched). After any authorized regeneration, update `EXTERNAL_SVV_SPEC.bytes` and
`EXTERNAL_SVV_SPEC.sha256` in `scripts/check-gpu-studies.mjs` and re-run
`npm run gpu-studies:check` and `npm run verify:release`.
