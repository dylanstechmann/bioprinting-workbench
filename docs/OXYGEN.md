# Independent oxygen references: mathematical models, not tissue validation

## Normalized 3D box

The added `src/oxygen3d.js` model is independent of the displayed scaffold, network
flow, cells and recipient. Domain [-1,1]^3, diffusivity 1, concentration 1 on either
all six faces or the x faces only (other faces no-flux). Constant consumption q is
a synthetic dimensionless input in [0,2], not a biological parameter range.

Solve `-laplacian(w)=1` with zero supplied-face values, then `c=1-q*w`.
The cell-centered finite-volume grid uses h=2/n and odd n=9,17,25,33;
neighbor coefficients are 1/h² and supplied-face diagonal contributions 2/h².
A diagonal-preconditioned conjugate-gradient solve reports the true residual,
iteration count, convergence, min/max and supplied boundary influx. Total demand
is 8q. Negative values are flagged, not clipped. The fixed heatmap scale is [0,1].

Worker jobs cache up to three unit-demand bases. Slices do not re-solve. Worker
failure leaves the analytical slab, graph and storyboard usable. Numerical checks
include zero demand, symmetry, boundary flux balance, analytical slab-x and a
manufactured smooth all-face solution. Refinement errors are in VERIFICATION.md.
Convergence means a discrete equation was solved, not tissue oxygen adequacy.

## Analytical 1D slab (unchanged)

This independent teaching model shows how diffusion and uniform consumption can create a
concentration gradient. It does not use the 3D scaffold geometry, channel control, flow,
population slider, biological measurements, or recipient context. No patient- or
animal-specific outcome, viability threshold, or transplant safety is calculated.

For a slab with normalized position `x ∈ [-1,1]`, unit concentration at both faces,
constant diffusivity and uniform zero-order consumption, the steady dimensionless
equation is `c''(x) = q`, `c(-1) = c(1) = 1`. Its closed-form solution is
`c(x) = 1 - q(1-x²)/2`; the center is `1-q/2`. The UI restricts synthetic demand `q`
to `[0,2]` so this simple solution remains nonnegative. This restriction is a mathematical
domain choice, not a physiological range. At q=2 the center reaches zero; it is not
an experimentally determined threshold. The constant-consumption assumption is not
valid at arbitrary concentrations. Real constructs may require concentration-dependent
consumption, heterogeneous cells, transient behavior, finite external transfer and
three-dimensional boundary conditions.

Verification: automated tests check symmetry, fixed boundaries, the zero-consumption
case, the analytic center, finite-difference curvature and integral boundary-flux balance.
Those checks verify this formula's implementation only. No data were fitted, no
independent tissue dataset was compared, and no physical calibration or biological
validation is claimed. The graph samples the equation at 41 points; changing sampling
resolution changes presentation rather than the analytical solution.

For research background on perfusable bioprinted human tissues, see Kolesky et al.
(2016), DOI 10.1073/pnas.1521342113. That publication is not the source of the chosen
dimensionless demand, boundary conditions, graph, or biological claims from this model.

## Additive `v0.29.0-dev` real-unit bridge, transient PDEs & pre-registered benchmarks

The additive v0.29 modules sit alongside `src/oxygen.js` and `src/oxygen3d.js` without
altering either audited core evaluator (`assets/model-provenance.json` stays byte-identical):

- **Unit bridge (`src/unit-bridge.js`, `src/unit-bridge-ui.js`):** Maps fixed physical scale
  presets (one hypothetical Krogh teaching default plus four primary-literature presets)
  between `(halfThicknessMm [mm], cellDensityPerMl [cells/mL], ocrAmolPerCellS [amol/cell/s], diffusivityM2PerS [m²/s], boundaryC0MolPerM3 [mol/m³])`
  and dimensionless demand `q = Vmax * L² / (D * C₀)`, computes equivalent `Vmax` ranges for
  calibrated `q` intervals, and provides hypothetical teaching-scale context beside Studio
  controls and Ohm's-law 3-branch network resistance readouts. Any manual edit to preset
  values downgrades `parameterOrigin` to `hypothetical-controls`.
- **0D/1D transient oxygen depletion (`src/transient-oxygen.js`, `src/transient-oxygen-ui.js`):**
  Provides analytical sealed-gel pre-perfusion time estimates (`computePrePerfusionWindow`)
  and an implicit Crank–Nicolson / Backward-Euler 1D PDE solver (`solveTransientOxygen1D`)
  covering `slab-1d-symmetric` (half-thickness `L`), `slab-1d-one-sided` (full thickness `H`,
  insulated bottom `z = 0`, Dirichlet top `z = H`), and `cylinder-1d-radial` (`r ∈ [0, R]`)
  under either Michaelis–Menten (`Km > 0`) or nonnegative clamped zero-order (`Km = 0`) uptake.
  Includes Rannacher two-half-step Backward-Euler startup when `theta < 1` with nonsmooth
  initial/boundary transients or nonzero uptake, a positivity-preserving two-half-step
  Backward-Euler fallback when a Crank–Nicolson RHS would go negative or exceed remaining
  oxygen in a single explicit half-step on stiff zero-order or Michaelis–Menten steps, and
  convergence/stiffness telemetry (`converged`, `maxNewtonResidual`,
  `unconvergedSteps`, `stiffFallbackSteps`).
- **2D axisymmetric recessed-disc steady solver (`src/oxygen-axisymmetric2d.js`):** Solves
  cylindrical `(r, z)` Michaelis–Menten reaction–diffusion on a recessed hydrogel disc
  resting on an acellular agarose bed (matching Carroll et al. 2021) using pre-scaled finite-
  volume conductances and Newton–PCG with Eisenstat–Walker inner tolerances and relative
  Newton stopping criterion `maxResidual <= tol * Cb` (default `tol = 1e-10`, configurable
  down to `1e-14`).
- **Coarse 3D transient box parity (`src/transient-oxygen3d.js`):** Solves transient
  zero-order 3D box depletion (`solveTransientOxygenBox3D`) and compares its long-time state
  against live `solveOxygen3D` via `compareTransientBoxToSteady`.
- **Dedicated worker jobs (`src/analysis-worker.js`, `src/analysis-client.js`):**
  - `'oxygen-transient-3d'`: runs `solveTransientOxygenBox3D` + `compareTransientBoxToSteady`
    on a dedicated disposable worker owned by `src/transient-oxygen-ui.js` (isolated from the
    main 3D oxygen/fit worker and basis cache), enforcing coarse safety caps
    (`resolution <= 17`, `numSteps <= 400`).
  - `'experiment-benchmarks'`: runs the pre-registered 3-experiment comparison suite
    (`src/experiment-benchmarks.js`) off the main thread in a dedicated disposable worker
    owned by `src/experiment-benchmarks-ui.js` on first visit to the Models workspace.
- **Pre-registered comparison methodology (`src/experiment-benchmarks.js`,
  `src/experiment-evidence.js`):** Evaluates 16 pre-registered primary checks across three
  open-access papers (SWIFT 2019 independent out-of-sample check, Carroll 2021 day-0 agarose
  discs plus separate naive-bathed ablation and `Km` sensitivity sweep anchored to Li et al.
  2014, and Magliaro 2019 CC-BY Fig. 3 pixel-digitized transient curves), displaying both
  hits (`11/16`) and misses (`5/16`) openly. These are idealized transport checks only, never
  wet-lab calibration, biological validation, or clinical readiness.
