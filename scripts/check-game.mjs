// Opens the real game in Chrome, runs its edge-case tests, and draws every place from every view.
// Uses your installed Chrome. Set CHROME_PATH if it isn't found.
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const { server, url } = await serve();
const where = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'];
if (process.env.CHROME_NO_SANDBOX) args.push('--no-sandbox');
let failed = 0;
let browser;
try {
  browser = await puppeteer.launch({ ...where, headless: true, args, protocolTimeout: 600000, defaultViewport: { width: 480, height: 270 } });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${url}index.html?test=1`);
  await page.waitForFunction('document.body.dataset.ui === "menu"', { timeout: 180000 });

  const tests = await page.evaluate(() => { game.scene({ mode: 'journey', place: 'coast', view: 'chase', style: 'modern', s: 2650 }); game.frame(1 / 30); return __g.dbg.tests(); });
  for (const t of tests.filter(t => !t.ok)) console.log(`FAIL  ${t.name}${t.info ? ` (${t.info})` : ''}`);
  const passed = tests.filter(t => t.ok).length;
  console.log(`edge cases: ${passed}/${tests.length}`);
  failed += tests.length - passed;

  const drawn = await page.evaluate(() => {
    let n = 0;
    for (const place of ['neon', 'harbour', 'mesa', 'coast', 'alpine', 'forest'])
      for (const view of ['cockpit', 'hood', 'chase', 'arcade', 'cine']) { game.scene({ mode: 'journey', place, view, style: 'modern', s: 2650 }); game.advance(0.5); game.frame(1 / 30); n++; }
    return { n, errors: game.state().errors };
  });
  errors.push(...drawn.errors);
  console.log(`scenes drawn: ${drawn.n}, errors: ${errors.length}`);
  for (const e of errors) console.log(`ERROR ${e}`);
  failed += errors.length;
} catch (e) {
  console.error(`could not finish: ${e.message}`);
  failed++;
} finally {
  await browser?.close();
  server.close();
}
process.exitCode = failed ? 1 : 0;
