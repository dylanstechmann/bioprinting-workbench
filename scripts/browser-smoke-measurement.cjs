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
    assert.deepEqual(errors, []);
    console.log('Offline GPU studies panel smoke passed, WebGL ' + (disableWebGL ? 'unavailable' : 'active'));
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
