// Settled resource matrix (Phase A gap): 10 cycles x {lab,treedome} x {low,balanced,high}
// sampling renderer resource counts. Run five times via the code runner, parts 'm1'..'m5'
// (cycles 0-2, 2-4, 4-6, 6-8, 8-10; two cycles per run stay under the 60 s runner cap);
// select the part with localStorage 'bioprintSmokePart'. Settled = two identical
// consecutive frame-synchronized samples (after renderedFrames advances and async GLBs settle).
// Settled-cycle counts only, explicitly not a GPU-leak certificate and not an FPS or performance claim.
async page => {
  const started = Date.now();
  const waitFor = async (probe, message, timeoutMs = 30000, arg = undefined) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await page.evaluate(probe, arg)) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`timeout waiting for ${message}`);
  };
  await page.goto('http://127.0.0.1:8096/');
  const part = (await page.evaluate(() => localStorage.getItem('bioprintSmokePart'))) || 'm1';
  await page.evaluate(() => localStorage.removeItem('bioprintSmokePart'));
  await waitFor(() => Boolean(window.bioprintingWorkbench?.diagnostics().analyses.oxygen3d?.converged), 'oxygen3d convergence');
  await waitFor(() => {
    const eq = window.bioprintingWorkbench?.diagnostics().graphics?.equipment;
    return eq && Object.values(eq).every(item => item.status !== 'loading');
  }, 'equipment GLB settlement');
  await page.evaluate(() => document.querySelector('[data-workspace-target="studio"]').click());
  const sample = () => page.evaluate(() => {
    const g = window.bioprintingWorkbench.diagnostics().graphics;
    return { renderedFrames: g.renderedFrames, geometries: g.geometries, textures: g.textures, calls: g.calls };
  });
  const waitFrames = async (minDelta = 1, timeoutMs = 15000) => {
    const startFrame = (await sample()).renderedFrames;
    await waitFor(target => window.bioprintingWorkbench.diagnostics().graphics.renderedFrames >= target, `renderedFrames >= ${startFrame + minDelta}`, timeoutMs, startFrame + minDelta);
    return sample();
  };
  const partIndex = Number(part.replace('m', '')) || 1;
  const [first, last] = [(partIndex - 1) * 2, partIndex * 2];
  const rows = [];
  for (let cycle = first; cycle < last; cycle++) {
    for (const environment of ['lab', 'treedome']) {
      for (const quality of ['low', 'balanced', 'high']) {
        await page.evaluate(([env, qual]) => {
          const set = (id, value) => { const el = document.getElementById(id); el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
          set('environment', env);
          set('render-quality', qual);
        }, [environment, quality]);
        await waitFrames(2);
        let settled = null;
        for (let attempt = 0; attempt < 6 && !settled; attempt++) {
          const a = await waitFrames(1);
          const b = await waitFrames(1);
          const countsA = { geometries: a.geometries, textures: a.textures, calls: a.calls };
          const countsB = { geometries: b.geometries, textures: b.textures, calls: b.calls };
          if (JSON.stringify(countsA) === JSON.stringify(countsB)) settled = countsB;
        }
        if (!settled) throw new Error(`counts did not settle for cycle ${cycle} ${environment} ${quality}`);
        rows.push({ cycle, environment, quality, ...settled });
      }
    }
  }
  return { part, viewport: page.viewportSize(), rows, elapsedMs: Date.now() - started };
};
