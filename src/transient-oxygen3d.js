// Time-dependent (transient) 3D dimensionless box oxygen solver matching the finite-volume
// stencil in src/oxygen3d.js at steady state. Pure browser ESM (zero Node APIs).
// Teaching and numerical parity verification only; not wet-lab or clinical validation.
import { finite } from './validation.js';
import { buildBoxOperator, solveOxygen3D, validateOxygen3DSettings } from './oxygen3d.js';
import { solvePCG } from './numerics.js';

export const TRANSIENT_OXYGEN_3D_SCHEMA = 'bioprinting-workbench/transient-oxygen-3d/1';

/** Implicit 3D transient dimensionless box solver matching src/oxygen3d.js stencil exactly.
 * At large totalTimeDimless, the final field converges to solveOxygen3D within <= 1e-6. */
export function solveTransientOxygenBox3D({
  demand,
  resolution = 9,
  boundaryMode = 'all-faces',
  totalTimeDimless = 2.5,
  numSteps = 120,
  theta = 1.0,
} = {}) {
  const settings = validateOxygen3DSettings({
    model: 'steady-3d-box-constant-consumption',
    demand,
    resolution,
    boundaryMode,
  });
  const T = finite(totalTimeDimless, 1e-5, 1e4, 'totalTimeDimless');
  if (!Number.isInteger(numSteps) || numSteps < 1 || numSteps > 5000) {
    throw new RangeError('numSteps must be an integer in [1, 5000]');
  }
  const th = finite(theta, 0.5, 1.0, 'theta');

  const op = buildBoxOperator(settings);
  const size = op.n ** 3;
  const dt = T / numSteps;
  const twoWeight = 2 / (op.h * op.h);

  // Constant RHS term: b_bc - demand, where b_bc[i] = boundaryCount[i] * (2/h^2)
  const steadyRhs = new Float64Array(size);
  let maxDiag = 0;
  for (let i = 0; i < size; i++) {
    steadyRhs[i] = op.boundaryCount[i] * twoWeight - settings.demand;
    if (op.diagonal[i] > maxDiag) maxDiag = op.diagonal[i];
  }

  // Step operator M = (1/dt) I + theta * A (strictly SPD); use Backward-Euler half-steps
  // when Crank-Nicolson's dt * maxDiag exceeds the damping threshold to prevent high-mode ringing.
  const stiffCnStep = th < 1.0 && dt * maxDiag > 4.0;
  const stepDiag = new Float64Array(size);
  const c = new Float64Array(size).fill(1);
  const ac = new Float64Array(size);
  const incRhs = new Float64Array(size);
  const tmp = new Float64Array(size);

  const centerIdx = (size - 1) >> 1;
  const timesDimless = [0];
  const centerHistory = [1];

  let activeInvDt = 1 / dt;
  let activeTh = th;
  const configureStep = (dtStep, thetaStep) => {
    activeInvDt = 1 / dtStep;
    activeTh = thetaStep;
    for (let i = 0; i < size; i++) stepDiag[i] = activeInvDt + activeTh * op.diagonal[i];
  };
  const applyStepM = (x, out) => {
    op.apply(x, tmp);
    for (let i = 0; i < size; i++) out[i] = activeInvDt * x[i] + activeTh * tmp[i];
  };

  let allConverged = true;
  let totalPcgIterations = 0;
  let maxDeltaLastStep = 0;

  const advanceSubstep = (dtStep, thetaStep) => {
    configureStep(dtStep, thetaStep);
    // Increment form: M * dc = steadyRhs - A * c
    op.apply(c, ac);
    for (let i = 0; i < size; i++) incRhs[i] = steadyRhs[i] - ac[i];

    const solved = solvePCG({
      apply: applyStepM,
      diagonal: stepDiag,
      rhs: incRhs,
      tolerance: 1e-10,
      maxIterations: 2000,
    });
    allConverged &&= solved.converged;
    totalPcgIterations += solved.iterations;
    let stepMaxDelta = 0;
    for (let i = 0; i < size; i++) {
      const dc = solved.values[i];
      c[i] += dc;
      if (Math.abs(dc) > stepMaxDelta) stepMaxDelta = Math.abs(dc);
    }
    return { converged: solved.converged, stepMaxDelta };
  };

  for (let step = 1; step <= numSteps; step++) {
    let stepOk = true;
    let stepMaxDelta = 0;
    if (stiffCnStep || (th < 1.0 && step <= 2)) {
      const s1 = advanceSubstep(0.5 * dt, 1.0);
      stepOk = s1.converged;
      stepMaxDelta = s1.stepMaxDelta;
      if (stepOk) {
        const s2 = advanceSubstep(0.5 * dt, 1.0);
        stepOk = s2.converged;
        if (s2.stepMaxDelta > stepMaxDelta) stepMaxDelta = s2.stepMaxDelta;
      }
    } else {
      const s = advanceSubstep(dt, th);
      stepOk = s.converged;
      stepMaxDelta = s.stepMaxDelta;
    }
    if (step === numSteps) maxDeltaLastStep = stepMaxDelta;
    timesDimless.push(step * dt);
    centerHistory.push(c[centerIdx]);
    if (!stepOk) break;
  }

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < size; i++) {
    if (c[i] < min) min = c[i];
    if (c[i] > max) max = c[i];
  }

  return {
    schema: TRANSIENT_OXYGEN_3D_SCHEMA,
    settings,
    theta: th,
    totalTimeDimless: T,
    numSteps,
    timesDimless,
    centerHistory,
    values: c,
    center: c[centerIdx],
    min,
    max,
    converged: allConverged,
    totalPcgIterations,
    maxDeltaLastStep,
    units: 'dimensionless',
  };
}

/** Shared parity comparison between a transient 3D box run and its steady solveOxygen3D() reference. */
export function compareTransientBoxToSteady(transient, steady) {
  if (!transient?.values || !steady?.values || transient.values.length !== steady.values.length) {
    throw new RangeError('Transient and steady 3D oxygen fields must have matching lengths');
  }
  let maxSteadyDiff = 0;
  for (let i = 0; i < transient.values.length; i++) {
    const diff = Math.abs(transient.values[i] - steady.values[i]);
    if (diff > maxSteadyDiff) maxSteadyDiff = diff;
  }
  return {
    ...transient,
    steadyCenter: steady.center,
    steadyConverged: Boolean(steady.converged),
    centerDiff: Math.abs(transient.center - steady.center),
    maxSteadyDiff,
  };
}

/** Shared worker + non-Worker fallback runner for transient 3D box vs. steady PCG parity. */
export function runTransientBoxParityCheck(payload, basis = null) {
  const transient = solveTransientOxygenBox3D(payload);
  const steady = basis ? solveOxygen3D(transient.settings, basis) : solveOxygen3D(transient.settings);
  return compareTransientBoxToSteady(transient, steady);
}
