const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright-core');

async function disableWebGLOnPage(page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (['webgl', 'webgl2', 'experimental-webgl'].includes(type)) return null;
      return original.call(this, type, ...args);
    };
  });
}

async function checkFit(browser, url, disableWebGL) {
  const page = await browser.newPage();
  page.setDefaultTimeout(disableWebGL ? 15000 : 45000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    if (disableWebGL) await disableWebGLOnPage(page);
    await page.goto(url);
    await page.waitForFunction(() => window.bioprintingWorkbench?.diagnostics().analyses.oxygen3d?.converged);
    assert.equal(await page.locator('#webgl-error').isVisible(), disableWebGL);
    await page.locator('[data-workspace-target="models"]').first().click();
    const original = await page.evaluate(async () => {
      const { oxygen3DExample } = await import('/src/calibration3d.js');
      return oxygen3DExample();
    });
    const bytes = Buffer.from(original);
    await page.locator('#fit3d-file').setInputFiles({
      name: 'synthetic-example.json', mimeType: 'application/json', buffer: bytes,
    });
    await page.waitForFunction(() => !document.querySelector('#fit3d-apply').disabled);
    const fitText = await page.locator('#fit3d-result').textContent();
    assert.match(fitText, /95% fit CI/);
    assert.match(fitText, /physical Vmax=/);
    const apply = page.locator('#fit3d-apply');
    await apply.click();
    assert.equal(await apply.isDisabled(), true);
    const receipt = page.locator('#fit3d-provenance');
    const saved = await receipt.textContent();
    const { dataset, fitRun } = JSON.parse(saved);
    assert.equal(dataset.rawSha256, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(dataset.normalizedSha256, fitRun.datasetSha256);
    assert.equal(fitRun.applied, true);
    await apply.dispatchEvent('click');
    assert.equal(await receipt.textContent(), saved);
    assert.deepEqual(errors, []);
    console.log('Synthetic measurement import and application passed, WebGL ' + (disableWebGL ? 'unavailable' : 'active'));
  } finally {
    await page.close();
  }
}

async function checkExchange(browser, url, disableWebGL) {
  const { createBrowserVerificationSuite } = await import('./browser-verification-suite.js');
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }, acceptDownloads: true, serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(disableWebGL ? 15000 : 45000);
  try {
    if (disableWebGL) await disableWebGLOnPage(page);
    const report = await createBrowserVerificationSuite({ baseURL: url, part: 'exchange' })(page);
    assert.equal(report.status, 'pass', JSON.stringify(report.diagnostics));
    console.log('Synthetic research exchange passed on fresh page, WebGL ' + (disableWebGL ? 'unavailable' : 'active'));
  } finally {
    await context.close();
  }
}

async function checkGpuStudies(browser, url, disableWebGL) {
  const page = await browser.newPage();
  page.setDefaultTimeout(disableWebGL ? 20000 : 60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    if (disableWebGL) await disableWebGLOnPage(page);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-workspace-target="models"]').first().click();
    await page.waitForFunction(() => {
      const text = document.querySelector('#gpu-studies-status')?.textContent || '';
      return text.includes('Loaded 4 verified offline GPU fixtures');
    });
    await page.selectOption('#gpu-pde-case', 'dlp-fine-lattice-4x4');
    await page.selectOption('#gpu-pde-outer-bc', 'sealed');
    await page.locator('#gpu-pde-flow').fill('5');
    await page.locator('#gpu-pde-flow').dispatchEvent('input');
    assert.match(await page.locator('#gpu-pde-metrics').textContent(), /128³/);
    assert.match(await page.locator('#gpu-pde-flow-value').textContent(), /1000 µL\/min/);
    await page.selectOption('#gpu-topo-select', 'dense-grid-pruned-topology');
    assert.match(await page.locator('#gpu-topo-metrics').textContent(), /solved/);
    await page.selectOption('#gpu-mc-ink', 'hypothetical-4pas');
    assert.equal(await page.locator('#gpu-mc-svg g[role="button"]').count(), 63);
    // External svVascularize 6-row table
    await page.waitForFunction(() => document.querySelectorAll('#gpu-svv-table tr').length === 6);
    assert.equal(await page.locator('#gpu-svv-table tr').count(), 6);
    // Unit bridge preset + apply-q (exact 1.59 on Carroll chondrocytes)
    await page.selectOption('#slab-unit-preset', 'carroll-2021-cc-20m');
    await page.locator('#slab-unit-apply-q').click();
    assert.equal(await page.locator('#demand').inputValue(), '1.59');
    // Dedicated-worker coarse 3D transient box parity check
    await page.locator('#transient-box3d-run').click();
    await page.waitForFunction(() => /\(worker,.*≤ 1e-6 PASS/.test(document.querySelector('#transient-box3d-status')?.textContent || ''));
    // Pre-registered 3-experiment benchmarks banner resolved off-loading
    await page.waitForFunction(() => /16 primary pre-registered checks: 11 hits, 5 misses/.test(document.querySelector('#experiment-benchmarks-banner')?.textContent || ''));
    // Verify native HTML constraint validity on all 3 slab unit inputs
    const unitValidity = await page.evaluate(() => ({
      L: document.querySelector('#slab-unit-L')?.checkValidity(),
      density: document.querySelector('#slab-unit-density')?.checkValidity(),
      ocr: document.querySelector('#slab-unit-ocr')?.checkValidity(),
    }));
    assert.deepEqual(unitValidity, { L: true, density: true, ocr: true });
    // Studio cell-laden printing workflow Stage 2 mid-print occupancy, 3D cell placement & preset reset
    await page.locator('[data-workspace-target="studio"]').first().click();
    await page.locator('#free-exploration').check();
    await page.selectOption('#printing-workflow', 'cell-laden');
    await page.locator('#timeline').evaluate(el => { el.value = '1.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await page.locator('#stage-title').textContent(), 'Cell-laden bioink deposition');
    assert.equal(await page.locator('#occupancy').textContent(), '30%');
    const diag = await page.evaluate(() => window.bioprintingWorkbench.diagnostics());
    assert.equal(diag.printingWorkflow, 'cell-laden');
    assert.equal(diag.experimentBenchmarks?.status, 'ready');
    assert.equal(diag.experimentBenchmarks?.mode, 'worker');
    assert.equal(diag.transientOxygen?.last3D?.mode, 'worker');
    assert.equal(diag.gpuStudies?.externalLoaded, true);
    if (!disableWebGL) {
      assert.equal(diag.graphics?.cellPlacementMode, 'embedded-along-filaments');
      assert.ok((diag.graphics?.visibleInstances?.constructCells ?? 0) > 0, 'cell-laden Stage 2 mid-print must render construct cells');
    }
    // Switching back to scaffold-first zeroes Stage 2 occupancy and exercises Stage 3 surface-and-outer-layers
    await page.selectOption('#printing-workflow', 'scaffold-first');
    assert.equal(await page.locator('#occupancy').textContent(), '0%');
    if (!disableWebGL) {
      const diagSf2 = await page.evaluate(() => window.bioprintingWorkbench.diagnostics());
      assert.equal(diagSf2.graphics?.visibleInstances?.constructCells, 0);
    }
    await page.locator('#timeline').evaluate(el => { el.value = '2.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    if (!disableWebGL) {
      const diagSf3 = await page.evaluate(() => window.bioprintingWorkbench.diagnostics());
      assert.equal(diagSf3.graphics?.cellPlacementMode, 'surface-and-outer-layers');
      assert.ok((diagSf3.graphics?.visibleInstances?.constructCells ?? 0) > 0);
    }
    // Applying a scenario preset restores session-local printingWorkflow to scaffold-first
    await page.selectOption('#printing-workflow', 'cell-laden');
    await page.locator('#preset-gallery-list button').first().click();
    const diagAfterPreset = await page.evaluate(() => window.bioprintingWorkbench.diagnostics());
    assert.equal(diagAfterPreset.printingWorkflow, 'scaffold-first');
    assert.deepEqual(errors, []);
    console.log('Offline GPU studies & v0.29 workflows smoke passed, WebGL ' + (disableWebGL ? 'unavailable' : 'active'));
  } finally {
    await page.close();
  }
}

async function launchBrowser() {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  if (process.env.CHROME) {
    return chromium.launch({ executablePath: process.env.CHROME, args });
  }
  try {
    return await chromium.launch({ channel: 'chrome', args });
  } catch {
    return chromium.launch({ args });
  }
}

async function main() {
  const { createStaticServer } = await import('./serve.mjs');
  const server = createStaticServer({ root: path.resolve(__dirname, '..') });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const browser = await launchBrowser();
    try {
      const url = 'http://127.0.0.1:' + server.address().port;
      await checkFit(browser, url, false);
      await checkFit(browser, url, true);
      await checkExchange(browser, url, false);
      await checkExchange(browser, url, true);
      await checkGpuStudies(browser, url, false);
      await checkGpuStudies(browser, url, true);
    } finally {
      await browser.close();
    }
  } finally {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
