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

  const wheels = await page.evaluate(async () => {
    const bad = [];
    for (const car of ['sedan', 'wagon', 'muscle', 'touring', 'compact', 'cab', 'hauler', 'concept']) {
      await __g.car(car);
      for (const [name, w] of Object.entries(__g.player.m.wheels)) {
        // A square wheel is as long as it is tall; a turned one is shorter and wider.
        let wide = 0, tall = 0, long = 0;
        for (const part of w.sp.children) {
          part.geometry.computeBoundingBox();
          const b = part.geometry.boundingBox;
          wide = Math.max(wide, b.max.x - b.min.x); tall = Math.max(tall, b.max.y - b.min.y); long = Math.max(long, b.max.z - b.min.z);
        }
        if (Math.abs(long / tall - 1) > 0.02 || wide > tall * 0.65 || Math.abs(tall / 2 / w.r - 1) > 0.03) bad.push(`${car} ${name}: ${wide.toFixed(2)} x ${tall.toFixed(2)} x ${long.toFixed(2)}`);
      }
    }
    await __g.car('sedan');
    return bad;
  });
  for (const w of wheels) console.log(`FAIL  wheel not square: ${w}`);
  console.log(`wheels square: ${wheels.length ? 'no' : 'all 8 cars'}`);
  failed += wheels.length;

  // Things that only go wrong once the parts are wired together.
  const wiring = await page.evaluate(() => {
    const g = __g, p = g.player, bad = [], ok = (name, v) => { if (!v) bad.push(name); };
    const quiet = () => { g.traffic.max = 0; g.traffic.clear(); };
    game.scene({ mode: 'journey', place: 'coast', view: 'chase', style: 'modern', s: 2650 }); quiet();
    p.v = 30; game.advance(0.4, { brk: 1 }); game.frame(1 / 30); for (let i = 0; i < 8; i++) { g.script = { brk: 1 }; game.frame(1 / 30); } g.script = null;
    ok('nose dips under braking', p.pitch < -0.005);
    const blown = [], horn = g.audio.horn; g.audio.horn = on => blown.push(on);
    const pads = navigator.getGamepads, pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad]; pad.buttons[1].pressed = true; g.pad(); g.pause(true); pad.buttons[1].pressed = false; g.pad(); g.pause(false); g.pad();
    ok('horn stops after a pause', blown.includes(true) && blown.at(-1) === false);
    navigator.getGamepads = pads; g.audio.horn = horn;
    const unit = g.set.unit; g.control('unit'); g.useDriving(); ok('speed unit button lasts', p.unit !== unit && g.set.unit === p.unit); g.control('unit');
    g.pause(true);
    for (const [tab, id] of [['trip', 'sLanes'], ['screen', 'sHudSize'], ['controls', 'sRumble'], ['drive', 'sHelp']]) {
      g.ui.settings(true, tab); const s = document.getElementById(id); s.value = (+s.min + +s.max) / 2; s.focus(); const from = +s.value;
      g.ui.steerFocus({ code: 'ArrowRight' }); const up = +s.value; g.ui.steerFocus({ code: 'ArrowLeft' }); g.ui.steerFocus({ code: 'ArrowLeft' });
      ok(`${id} moves both ways by keyboard`, up > from && +s.value < from);
    }
    const quality = g.set.quality; g.set.quality = 'auto'; g.setTier(3); g.crawl = 0;
    g.watchSpeed(2); ok('one long frame changes nothing', g.tier === 3); for (let i = 0; i < 12; i++) g.watchSpeed(0.7); ok('a crawling machine gets less to draw', g.tier === 1);
    g.set.quality = 'high'; g.watchSpeed(0.7); ok('chosen quality applies at any speed', g.tier === 3); g.set.quality = quality;
    g.ui.settings(true, 'setup'); const own = p.setup.power, power = g.ui.sliders.power.i; power.value = 200; power.dispatchEvent(new Event('input'));
    ok('setup slider changes the car', p.setup.power === 200);
    document.getElementById('suReset').click(); ok('reset brings the car back', p.setup.power === own);
    g.ui.settings(false); g.pause(false);
    g.set.car = 'roadster'; g.checkSettings(); ok('an unknown saved car becomes the sedan', g.set.car === 'sedan');
    return bad;
  });
  for (const w of wiring) console.log(`FAIL  ${w}`);
  console.log(`wiring: ${wiring.length ? `${wiring.length} failed` : 'all good'}`);
  failed += wiring.length;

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
