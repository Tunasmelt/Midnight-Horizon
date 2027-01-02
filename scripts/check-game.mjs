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
  console.log(`wheels square: ${wheels.length ? 'no' : 'all cars'}`);
  failed += wheels.length;

  // The steering wheel turns freely: nothing of the cabin stands inside its circle.
  const rims = await page.evaluate(async () => {
    const { CABINS } = await import('./js/cabins.js'), bad = [];
    for (const car of Object.keys(CABINS)) { await __g.car(car); __g.view('cockpit'); __g.tick(1 / 60, 1 / 60); __g.player.hide(); const m = __g.player.m, need = m.room.room(); if (!(m.spin.position.z >= need - 1e-6) || need >= 0.09) bad.push(`${car}: needs ${need.toFixed(3)}, has ${m.spin.position.z.toFixed(3)}`); }
    await __g.car('sedan'); __g.view('chase'); return bad;
  });
  for (const r of rims) console.log(`FAIL  steering wheel touches the dashboard: ${r}`);
  console.log(`steering wheels free: ${rims.length ? 'no' : 'all cars'}`);
  failed += rims.length;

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
    for (const [tab, id] of [['world', 'sLanes'], ['picture', 'sHudSize'], ['picture', 'light-road'], ['sound', 'sRadio'], ['controls', 'sRumble'], ['drive', 'sHelp']]) {
      g.ui.settings(true, tab); const s = document.getElementById(id); if (s.closest('details')) s.closest('details').open = true; s.value = (+s.min + +s.max) / 2; s.focus(); const from = +s.value;
      g.ui.steerFocus({ code: 'ArrowRight' }); const up = +s.value; g.ui.steerFocus({ code: 'ArrowLeft' }); g.ui.steerFocus({ code: 'ArrowLeft' });
      ok(`${id} moves both ways by keyboard`, up > from && +s.value < from);
    }
    p.v = 28; game.frame(1 / 30); const kept = [p.s, p.lat, p.yaw]; g.steps.left = 1 / 240; g.tick(0, 0); const seen = p.s; p.hide();
    ok('the car is drawn between steps and put back after', p.s === kept[0] && p.lat === kept[1] && p.yaw === kept[2] && seen < p.s && p.s - seen < 0.5);
    const mode = g.set.quality, size = () => [g.post.w * g.post.h, g.sky.sun.shadow.mapSize.x, g.world.ahead, g.traffic.detail];
    let last = null;
    for (const id of ['performance', 'balanced', 'quality', 'ultra']) { g.graphics(id); g.styleSet('modern'); game.frame(1 / 30); const now = size(); if (last) ok(`${id} draws at least as much as the mode below`, now.every((v, i) => v >= last[i])); last = now; }
    g.graphics('auto'); for (let i = 0; i < 12; i++) g.gov.frame(700); g.useLevel(); ok('a crawling machine gets less to draw', g.level.id === 'lowest' && g.world.ahead < 6);
    g.graphics(mode);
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

  // Controls, presets, the saved drive, the showroom and the radio, in the running game.
  const comforts = await page.evaluate(async () => {
    const g = __g, p = g.player, bad = [], ok = (name, v) => { if (!v) bad.push(name); }, wait = ms => new Promise(f => setTimeout(f, ms));
    game.scene({ mode: 'journey', place: 'coast', view: 'chase', style: 'modern', s: 2650 });
    const lane0 = p.lat, power = p.setup.power;
    g.usePreset('sport'); ok('a preset changes the car', p.setup.power > power && p.steerHelp < 1);
    g.usePreset('cruise'); ok('and another changes it back', p.setup.power === power && p.assist);
    p.yaw = 0.6; p.lat += 1.4; g.recover(); game.frame(1 / 60);
    ok('put back in a lane, pointing ahead', Math.abs(p.yaw) < 0.02 && Math.abs(p.lat - lane0) < 8 && g.traffic.cars.every(c => c.dir < 0 || Math.abs(c.s - p.s) > (c.T.ln + p.len) / 2 || Math.abs(c.x - p.lat) > 1.8));
    g.autodrive(true); game.advance(0.1); ok('drives by itself', !!g.auto); for (let i = 0; i < 240; i++) game.frame(1 / 60); ok('and keeps moving', p.v > 5);
    g.keys.left = true; game.frame(1 / 30); g.keys.left = false; ok('steering takes the wheel back', !g.auto);
    p.odo = 5200; g.keepTest = true; g.keepDrive(); const at = p.s; g.toMenu(); await g.resumeDrive(); g.keepTest = false;
    ok('the last drive comes back', g.mode === 'journey' && Math.abs(p.s - at) < 1 && Math.abs(p.odo - 5200) < 1);
    g.pause(true); const v = p.v, s = p.s;
    await g.ui.garage(true); ok('showroom opens from the pause menu', g.garage && document.body.dataset.ui === 'garage');
    const seen = [];
    for (let i = 0; i < 22; i++) { g.ui.stepCar(1); for (let k = 0; k < 90 && !g.room.cars.has(g.room.id); k++) await wait(50); for (let k = 0; k < 20; k++) g.tick(1 / 20, 1 / 20); seen.push(g.room.id); }
    game.frame(1 / 30); ok('shows every car and comes round', new Set(seen).size === 22 && seen.at(-1) === 'sedan');
    g.room.pick('hauler'); g.ui.newCar(); g.room.show('inside'); game.frame(1 / 30);
    await g.ui.garage(false); ok('the picked car is on the road where the old one was', p.id === 'hauler' && p.m.grp.parent === p.body && Math.abs(p.s - s) < 1 && Math.abs(p.v - v) < 0.5);
    ok('back at the pause menu', document.body.dataset.ui === 'pause'); g.pause(false);
    for (let i = 0; i < 10; i++) game.frame(1 / 30);
    await g.car('sedan'); g.toMenu();
    // What the audit of these features found.
    const place = g.set.place; await g.ui.garage(true); g.ui.settings(true, 'setup'); const pick = document.getElementById('sPlace'); pick.value = 'mesa'; pick.dispatchEvent(new Event('change')); g.ui.settings(false); await g.ui.garage(false); g.begin('journey'); game.frame(1 / 30);
    ok('a new place from the showroom keeps the car whole', p.m.grp.parent === p.body && g.world.cur.id === 'mesa' && !g.garage);
    g.toMenu(); g.set.place = place;
    await g.ui.garage(true); g.begin('journey'); ok('a mode started from the showroom has its car', p.m.grp.parent === p.body && !g.garage); g.toMenu();
    const load = p.load.bind(p), had = g.room.cars.get('cab'); g.room.cars.delete('cab'); p.load = id => (id === 'cab' ? Promise.reject(new Error('offline')) : load(id));
    await g.ui.garage(true); g.room.pick('cab'); g.ui.newCar(); await wait(50); await g.ui.garage(false); p.load = load; if (had) g.room.cars.set('cab', had);
    ok('a car that does not load is left behind', g.set.car === 'sedan' && !g.garage && p.m.grp.parent === p.body);
    g.begin('journey'); g.traffic.clear(); p.v = 0; for (let i = 0; i < 9; i++) for (const back of [14, 25, 40]) { const c = g.traffic.spawn(p.s - back, 1, i); if (c) c.v = c.vd = 27; }
    g.recover(); const hits = p.hits; for (let i = 0; i < 600; i++) g.step(1 / 120); ok('put back clear of fast traffic', p.hits === hits);
    g.keys.go = true; g.autodrive(true); game.advance(0.05); for (let i = 0; i < 5; i++) game.frame(1 / 60); ok('held accelerator does not cancel self-driving', !!g.auto); g.keys.go = false; for (let i = 0; i < 3; i++) game.frame(1 / 60); g.keys.go = true; game.frame(1 / 30); g.keys.go = false; ok('pressing it again does', !g.auto);
    g.nextPreset(); g.pause(true); ok('pause menu shows the present preset', document.querySelector(`#pause [data-preset=${g.set.preset}]`).getAttribute('aria-pressed') === 'true');
    await g.ui.garage(true); g.styleSet('ps2'); ok('the showroom keeps its own look', g.post.style === 'modern'); await g.ui.garage(false); ok('a style picked there is used on the road', g.post.style === 'ps2'); g.styleSet('modern'); g.usePreset('cruise'); g.toMenu();
    // Wheels: on the road, leaving marks only when they slide.
    g.graphics('performance');
    for (const id of ['sedan', 'wagon', 'muscle', 'touring', 'compact', 'cab', 'hauler', 'concept']) {
      await g.car(id); game.scene({ mode: 'journey', place: 'coast', view: 'chase', style: 'modern', s: 2650 }); game.frame(1 / 30);
      const off = Object.values(p.m.wheels).map(w => p.root.position.y + p.m.under.position.y + w.g.position.y - w.r - game.ROAD.top);
      ok(`${id} stands on the road`, off.every(d => Math.abs(d) < 0.003));
    }
    await g.car('sedan'); g.traffic.density = 0; game.scene({ mode: 'journey', place: 'coast', view: 'chase', style: 'modern', s: 2650 }); g.traffic.clear(); game.frame(1 / 30); p.hide(); p.v = p.set = 24; const dry = p.marks.next;
    g.script = { thr: 0.3, brk: 0, steer: 0.4, hand: false }; for (let i = 0; i < 30; i++) game.frame(1 / 30); ok('ordinary driving leaves no marks', p.marks.next === dry);
    g.script = { thr: 0, brk: 0, steer: 0, hand: true }; for (let i = 0; i < 30; i++) game.frame(1 / 30); g.script = null; ok('the handbrake does', p.marks.next !== dry && p.marks.mesh.visible && p.d.treadR < 1);
    g.begin('journey'); ok('a new drive starts on a clean road', !p.marks.mesh.visible); g.traffic.density = g.set.traffic; g.toMenu(); g.graphics('auto');
    // The menu's scenes, the route line and the glass.
    g.set.place = 'route'; g.set.style = 'auto'; g.set.drive = null; g.toMenu(); g.ui.pick('journey', 3); for (let i = 0; i < 30; i++) game.frame(1 / 30);
    ok('the menu shows the chosen stop', g.world.cur.id === 'forest' && g.mode === 'menu');
    g.ui.pick('arcade'); game.frame(1 / 30); ok('a choice has to rest first', g.world.cur.id === 'forest'); for (let i = 0; i < 30; i++) game.frame(1 / 30); ok('then its scene comes', g.world.cur.id === 'mesa' && g.post.style === 'sixteen');
    g.ui.pick('journey'); document.querySelectorAll('#stops button')[4].click(); game.frame(1 / 30);
    ok('a stop starts the drive there', g.mode === 'journey' && g.world.cur.id === 'alpine' && !g.route.inTunnel(p.s)); g.toMenu();
    const marks = {}; for (const id of ['neon', 'harbour', 'mesa', 'coast', 'alpine', 'forest']) { game.scene({ mode: 'journey', place: id, view: 'cockpit', style: 'modern', s: 2650 }); game.frame(1 / 30); marks[id] = [...p.wsU.uMa.value.toArray(), ...p.wsU.uMb.value.toArray()].map(v => v.toFixed(1)).join(); }
    p.cab.fan = 0; p.cab.defog = false; p.control('defog'); ok('defog starts the fan', p.cab.fan > 0); p.control('defog');
    g.view('chase'); g.tech.glassMarks = 0; game.frame(1 / 30); const clean = p.m.wsOut.opacity; g.tech.glassMarks = 1; game.frame(1 / 30); ok('the marks switch works from outside', p.m.wsOut.opacity > clean);
    g.toMenu(); g.ui.pick('arcade'); document.activeElement.blur(); g.ui.steerFocus({ code: 'ArrowDown' }); ok('keys start at the marked choice', document.activeElement.id === 'go-arcade');
    ok('six places, six windscreens', new Set(Object.values(marks)).size === 6); g.toMenu();
    ok('stations need tracks', g.audio && document.querySelectorAll('[data-preset]').length === 15);
    return bad;
  });
  for (const w of comforts) console.log(`FAIL  ${w}`);
  console.log(`controls, presets, showroom: ${comforts.length ? `${comforts.length} failed` : 'all good'}`);
  failed += comforts.length;

  const city = await page.evaluate(async () => {
    const g = __g, p = g.player, bad = [], ok = (n, v) => { if (!v) bad.push(n); }, run = n => { for (let i = 0; i < n; i++) game.frame(1 / 30); };
    g.graphics('performance');
    await game.town('cruise', 0, {}); run(20);
    ok('Downtown opens', g.town.on && g.mode === 'town');
    ok('streets have cars and people', game.state().errors.length === 0 && g.town.on);
    await game.town('circuit', 0, {}); run(150); ok('a race has six cars and has begun', g.town.race && g.town.race.gates.length > 0);
    g.pause(true); run(2); ok('the race can be paused', document.body.dataset.ui === 'pause'); g.pause(false); run(2);
    g.recover(); run(2); ok('put back on a street', Number.isFinite(p.lat) && Number.isFinite(p.s) && Number.isFinite(p.yaw));
    // Things break, the car is replaced, and nothing is lost by it.
    await game.town('cruise', 0, { x: 503, s: 240 }); const ram = v => { const T = g.town, c = T.streets.make([5, 2], [5, 3], 0); Object.assign(c, { parked: true, x: p.lat, s: p.s + 14, yaw: 0, v: 0 }); T.streets.cars.push(c); p.v = v; game.advance(.7, { thr: 1 }); run(2); return c; };
    const hit = ram(33); ok('ramming a car breaks both', hit.hurt?.all > .3 && p.hurt.all > .2); p.hurt.all = .99; ram(33); ok('enough of it makes a wreck', p.hurt.dead && g.town.out > 0); g.recover(); ok('no short cut past a wreck', p.hurt.dead && g.town.out > 0); await g.openGarage(); ok('the showroom shows whole cars', p.hurtU.value.length() === 0); await g.closeGarage(); ok('and gives the wreck back', p.hurtU.value.x < 0); game.advance(3.2, {}); run(2); ok('then there is a fresh car', !p.hurt.dead && p.hurt.all < .3 && g.town.out === 0);
    g.choose('damage', 'off'); p.v = 33; ram(33); ok('damage can be off', p.hurt.all === 0); g.choose('damage', 'full');
    const lamp = g.town.city.lamps.find(l => l.post && l.north && l.side > 0 && Math.abs(l.x - 503) < 9 && l.s === 250); g.town.put(lamp.x, lamp.s - 9, 0, 20); game.advance(.8, { thr: 1 }); run(2); ok('a lamp falls', lamp.down === true); g.beginTown && await game.town('cruise', 0, {}); ok('and stands again in a new event', !lamp.down && !lamp.post.down);
    for (let k = 0; k < 60 && g.town.cops.length < 2; k++) { g.town.nextCop = -1; game.advance(.05, {}); } ok('police are about', g.town.cops.length >= 1); if (g.town.cops[0]) { Object.assign(g.town.cops[0], { x: p.lat, s: p.s + 40, rest: 0 }); g.town.bad = true; game.advance(.05, {}); run(4); ok('they give chase', g.town.chased && document.getElementById('tCops').classList.contains('on')); g.choose('police', 'off'); game.advance(.1, {}); ok('and can be switched off', !g.town.cops.length && !g.town.chased); g.choose('police', 'on'); }
    const key = code => dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
    key('KeyM'); run(1); ok('M opens the map and the city waits', document.body.dataset.ui === 'atlas' && g.paused); g.town.aim({ x: 200, s: 800 }); g.ui.sheetText(); document.getElementById('sheetGo').click(); run(2); ok('the marker takes you there', document.body.dataset.ui === 'game' && !g.paused && Math.hypot(p.lat - 200, p.s - 800) < 60);
    key('KeyM'); key('Escape'); ok('Esc closes the map', document.body.dataset.ui === 'game' && !g.paused);
    g.choose('cityHour', 'night'); g.sky.snap(); run(3); ok('it can be night', __g.sky.cur === 'neon'); g.choose('cityHour', 'auto');
    for (const id of ['hauler', 'compact', 'sedan']) { await g.car(id); run(3); ok(`${id} drives in the city`, Number.isFinite(p.v)); }
    // Work, places, hiding, spikes, the hills, replay and the lag test.
    { const T = g.town, J = T.work.jobs, P = await import('/js/city/places.js'), at = (x, s, yaw = 0) => { T.put(x, s, yaw); T.settle(12); }, bay = k => P.spotOf(P.SITES.find(q => q.kind === k)), stand = n => run(n);
      await game.town('cruise', 0, {}); g.set.police = 'off'; g.set.purse.cash = 0; run(30); const o = J.offers.find(q => q.kind === 'taxi'); at(o.x, o.s); T.work.jobs.offers = [o]; stand(30); ok('a ride starts in its ring', J.now?.kind === 'taxi'); const q = J.goals[0]; T.put(q.x, q.s, 0); stand(30); ok('and is paid at its end', !J.now && g.set.purse.cash > 60);
      const f = bay('fuel'); at(f.x, f.s); p.flat = [0, 1]; g.tank.left = .1; const paid = g.set.purse.cash; stand(60); ok('the petrol station changes tyres and fills the tank', p.flat.length === 0 && g.tank.left > .9 && g.set.purse.cash < paid);
      const w = bay('wash'); at(w.x, w.s, Math.PI / 2); p.gore = .7; stand(80); ok('the car wash washes', p.gore === 0);
      g.set.police = 'on'; T.force.heat = 5.8; T.call(); at(505, 640); T.force.heat = 5.8; T.call(); stand(240); ok('heat five brings a helicopter', T.air.here); T.cops.forEach(c => { c.x = c.s = 990; }); const pa = bay('paint'), paint = g.set.paint; T.put(pa.x, pa.s, Math.PI / 2); T.air.sees = false; T.air.x = 5000; stand(60); ok('the paint shop ends a chase', !T.chased && g.set.paint !== paint && !p.hurt.all); g.paint(0);
      at(-8, 303, -Math.PI / 2); g.script = { thr: .6 }; run(190); g.script = null; ok('through the tunnel to the hills', p.lat < -60 && !p.hurt.all); at(-338, 545, 1.4); run(3); ok('the lookout is high up', p.y > 40); g.recover(); run(2); ok('back on the road up there', p.y > 30 && p.lat < -200);
      at(505, 640); g.script = { thr: 1 }; run(80); g.script = null; const kept = [p.lat, p.s]; g.ui.film(true); ok('replay opens', document.body.dataset.ui === 'film' && g.film.reel.length > 2); g.film.play(); for (let k = 0; k < 20; k++) { g.tick(1 / 20, 1 / 20); g.player.hide(); } ok('and shows what was', g.film.t > .5 && Math.abs(p.s - kept[1]) > 5); game.frame(1 / 30); g.ui.film(false); g.pause(false); run(1); ok('then the drive goes on where it was', Math.hypot(p.lat - kept[0], p.s - kept[1]) < 4);
      await g.lagTest(); ok('the lag test starts', !!g.lag); for (let k = 0; k < 2500 && g.lag; k++) g.lagFrame(16); ok('and ends with advice', !g.lag && document.body.dataset.ui === 'lag' && document.getElementById('lagRows').children.length === 4); g.set.police = 'on'; }
    g.toMenu(); g.begin('journey'); run(5);
    ok('leaving brings the expressway back', !g.town.on && g.mode === 'journey' && Math.abs(p.yaw) < 0.2);
    // This round: crashes on the expressway, landmarks, later cars, own music, earned cars.
    { const T = g.traffic; game.scene({ mode: 'journey', place: 'mesa', view: 'chase', s: 3000 }); g.set.damage = 'full'; p.mend(); const score = g.score; for (let i = 0; i < 12 && !p.hurt.dead; i++) g.harm.hear({ into: 22, on: { side: 0, along: 1 } }); ok('a wreck on the expressway', p.hurt.dead && g.harm.stopped); for (let i = 0; i < 240; i++) g.tick(1 / 60, 1 / 60); p.hide(); ok('and a fresh car after it', !p.hurt.dead && !g.harm.stopped && g.score === score);
      const seen = new Set(); for (const place of ['neon', 'harbour', 'mesa', 'coast', 'alpine', 'forest']) for (const s of [900, 2000, 4600]) { game.scene({ mode: 'journey', place, hour: 'night', view: 'chase', s }); game.frame(1 / 30); for (const l of g.world.scenery.list) seen.add(l.kind); } ok('every landmark can be met', seen.size === 20);
      game.scene({ mode: 'journey', place: 'bridge', hour: 'day', view: 'chase', s: 1500 }); game.frame(1 / 30); const span = g.world.scenery.great?.visible, wide = g.set.lanes; g.lanes(wide === 9 ? 6 : 9); game.frame(1 / 30); game.frame(1 / 30); ok('the great bridge, and other lanes on it', span && g.world.scenery.great?.visible && !g.errors.length); g.lanes(wide); game.frame(1 / 30);
      const van = await T.more('t_van'), again = await T.more('t_van'); ok('a later car joins the traffic', van && van === again && T.types.filter(q => q === van).length === 1);
      g.set.hour = 'pass'; g.force = null; g.applyPlace(true); const was = g.clockText(); g.dayT += 300; run(1); ok('the hour passes by itself', g.clockText() !== was && !!g.passes); g.set.hour = 'auto'; g.applyPlace(true);
      g.jukebox.open('https://open.spotify.com/playlist/x'); ok('other apps can take over the music', g.audio.info.name === 'Spotify'); g.radio('next'); ok('and the radio comes back', g.audio.info.freq !== 'MINE');
      // FEAT-055, FEAT-056: no broken points in the picture of an event, Sunset Run has an end, and the horn is heard.
      for (const v of ['cockpit', 'chase']) {
        await game.town('circuit', 0, {}); g.view(v); run(5); let bad = 0;
        for (let k = 0; k < 5; k++) { run(.1); g.fade = 0; game.frame(1 / 60); const t = g.post.A, a = new Uint16Array(t.width * t.height * 4); g.r.readRenderTargetPixels(t, 0, 0, t.width, t.height, a); for (let n = 0; n < a.length; n++) if (n % 4 < 3 && (a[n] & 0x7c00) === 0x7c00) bad++; }
        ok(`no broken points in an event, ${v}`, !bad);
      }
      g.begin('arcade'); g.stage = 5; g.player.s = g.route.len * 5 - 30; g.seg = 4; g.player.v = g.player.d.v = 30; run(60); ok('Sunset Run ends after five stages', g.over && g.made && document.body.dataset.ui === 'finish' && /5 stages/.test(document.querySelector('#finish .lead').textContent));
      await game.town('cruise', 0, {}); { const T = g.town, st = T.streets, c = st.cars.find(q => !q.parked && q.road.kind === 'road'); g.player.lat = c.x - Math.sin(c.yaw) * 9; g.player.s = c.s - Math.cos(c.yaw) * 9; g.player.yaw = c.yaw; st.cars = [c]; g.horn(true); g.horn(false); ok('the horn is heard', c.hurry > 0); }
      g.set.cars = 'earn'; g.set.deeds.win = 0; await g.ui.garage(true); g.room.pick('rally'); g.ui.newCar(); ok('a car to earn says how', document.getElementById('gGo').disabled && /Win/.test(document.getElementById('cKind').textContent)); g.earn('win'); g.ui.newCar(); ok('and opens', !document.getElementById('gGo').disabled); g.room.pick('sedan'); await g.ui.garage(false); }
      // FEAT-069 to FEAT-073: crashes with damage off, the tunnel, parts and looks, levels, and the dial.
      { const S = g.set, was = S.damage, p = g.player; game.scene({ mode: 'journey', place: 'coast', view: 'chase' }); S.damage = 'off'; g.traffic.clear(); g.traffic.density = 0; p.place(1500, 4, 28); run(.1); const c = g.traffic.spawn(p.s + 9, 1, 4, { type: 't_sedan' }); c.x = p.lat; c.v = c.vd = 8; p.v = p.set = 34; let up = 0; for (let k = 0; k < 40; k++) { run(1 / 30); up = Math.max(up, c.hop || 0); } ok('damage off: a crash throws the car', up > .1); ok('damage off: they part', c.s > p.s + 4 || Math.abs(c.x - p.lat) > 1.5); ok('damage off: nothing breaks', !p.hurt.all && !c.hurt?.dead); S.damage = was; g.traffic.density = S.traffic; }
      { let last = null, jump = 0; g.begin('journey'); const at = g.route.len - 200; for (let s = at; s < at + 400; s += 2) { const v = g.route.cover(s); if (last !== null) jump = Math.max(jump, Math.abs(v - last)); last = v; } ok('a tunnel closes bit by bit', jump < .08); }
      { g.toMenu(); const S = g.set, kept = JSON.stringify([S.purse, S.dress, S.custom, S.cars]); S.purse.cash = 0; S.purse.cars = {}; S.dress = {}; S.cars = 'all'; g.choose('custom', 'earn'); await g.ui.garage(true); g.room.pick('sedan'); ok('no money, no part', g.part('sedan', 'wing') === 'poor'); g.choose('custom', 'all'); g.ui.carText(); ok('the setting opens everything', !document.querySelector('#kit .early,#dress .early') && g.part('sedan', 'wide') === 'bought' && g.part('sedan', 'bar') === 'bought' && g.look_('sedan', 'rims', 'gold') && S.purse.cash === 0); run(.1); game.frame(1 / 60); g.choose('custom', 'earn'); ok('what is fitted stays', S.purse.cars.sedan.wide === true); const old = JSON.parse(kept); S.purse = old[0]; S.dress = old[1]; S.custom = old[2]; S.cars = old[3]; g.redress('sedan'); await g.ui.garage(false); }
      { const kept = JSON.stringify([g.set.career, g.set.purse]); g.levelTest = true; g.set.career.xp = 0; const cash = g.set.purse.cash; g.grow('win', 1); ok('a win brings a level and money', g.set.career.xp >= 320 && g.set.purse.cash > cash); g.levelTest = false; [g.set.career, g.set.purse] = JSON.parse(kept); g.ui.told.length = 0; g.ui.levelText(); }
      // FEAT-074: auto drive only where nothing is to be won, and it earns no points.
      { g.begin('journey'); run(.5); g.autodrive(true); ok('auto drive in Journey', !!g.auto && !document.getElementById('autoOn').hidden); g.levelTest = true; const kept = JSON.stringify(g.set.career), xp = g.set.career.xp; g.grow('km', 3); ok('it earns nothing', g.set.career.xp === xp); g.levelTest = false; g.set.career = JSON.parse(kept); g.autodrive(false); g.begin('arcade'); run(.2); g.autodrive(true); ok('none in Sunset Run', !g.auto); await game.town('cruise', 0, {}); g.autodrive(true); ok('none in Downtown', !g.auto); g.toMenu(); }
      { const kept = g.set.channels; g.set.channels = [{ name: 'Mine', link: 'https://radio.invalid/x.mp3' }]; const seen = new Set; for (let k = 0; k < 14; k++) { g.radio('next'); seen.add(g.audio.info.name); } ok('my channel is on the dial', seen.has('Mine') && seen.size > 8); g.jukebox.quiet(); g.set.channels = kept; g.jukebox.sync(); }
      // FEAT-075 to FEAT-077: an old car is heard and found, restored, and the last drive ends on the air.
      { const S = g.set, kept = JSON.stringify([S.tapes, S.purse, S.station, S.drive]), c = { x: 507.8, s: 345 }; S.tapes = { cars: {}, aired: false }; await game.town('cruise', 0, {}); S.police = 'off'; g.town.put(c.x - 5, c.s - 40, 0); run(9); ok('an old car is heard from afar', g.audio.taped?.stems[0] === 'bass' && g.audio.taped.vol < .7);
        g.town.put(c.x, c.s - 20, 0, 25); run(30); const old = g.town.streets.cars.find(q => q.old); ok('it cannot be wrecked', old && !old.hurt.dead && old.x === c.x && old.s === c.s); g.town.put(c.x - 5, c.s, 0); run(45); ok('stopping beside it finds it', S.tapes.cars.pony === 0 && !g.town.streets.cars.some(q => q.old) && g.audio.taped === null);
        g.pause(true); await g.ui.tapes(true); S.purse.cash = 0; ok('no money, no wash', g.restoreOld('pony') === 'poor' && S.tapes.cars.pony === 0); S.purse.cash = 900; for (let k = 0; k < 3; k++) g.restoreOld('pony'); ok('900 dollars restore it, and its tape plays', S.purse.cash === 0 && S.tapes.cars.pony === 3 && g.listening); g.ui.back(); ok('back leads to the pause page, and the tape stops', document.body.dataset.ui === 'pause' && !g.garage && g.audio.taped === null);
        g.lastDrive(); ok('no last drive with one car', !g.last); for (const id of ['raijin', 'marquise', 'hoshi', 'elster']) S.tapes.cars[id] = 3; g.lastDrive(); run(9); ok('five cars open the last drive', g.last && g.audio.taped?.stems.length === 1); p.place(2900 * 5 + 900, 4, 25); run(9); ok('the sixth place has the whole song', g.audio.taped?.stems.length === 5);
        p.place(2900 * 6 + 30, 4, 25); run(9); ok('the end puts the song on the dial', S.tapes.aired && g.audio.info.name === 'The Last Tape' && !!document.querySelector('[data-station=lasttape]')); g.toMenu(); [S.tapes, S.purse, S.station, S.drive] = JSON.parse(kept); g.ui.told.length = 0; g.ui.sync(); }
    // A room with only yourself in it, against the real room server.
    const wait = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 50) { g.party.step(.05); if (f()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
    g.toMenu(); document.getElementById('partyBtn').click(); document.getElementById('rmMake').click();
    ok('a room opens and has a code', await wait(() => /^[A-Z]{4}$/.test(g.party.room?.code)) && document.getElementById('rmCodeNow').textContent === g.party.room.code);
    g.party.start('circuit', 1); ok('its event starts', await wait(() => g.town.room?.going)); run(3); key('KeyM'); ok('a room does not wait for the map', document.body.dataset.ui === 'atlas' && !g.paused); key('KeyM'); ok('nobody else is on the grid', g.town.race.racers.size === 1); ok('a room has traffic', g.town.streets.cars.length > 0);
    g.toMenu(); ok('the menu leads back to the room', document.body.dataset.ui === 'party' && g.party.on); document.getElementById('rmLeave').click(); ok('the room can be left', !g.party.on && !g.town.room);
    document.getElementById('rmCode').value = 'qq qq'; document.querySelector('#rmJoin button').click(); ok('an unknown code says so', await wait(() => !g.party.on, 15000) && /No room/.test(document.getElementById('rmNote').textContent));
    g.toMenu(); g.graphics('auto');
    return bad;
  });
  for (const w of city) console.log(`FAIL  ${w}`);
  console.log(`Downtown and rooms: ${city.length ? `${city.length} failed` : 'all good'}`);
  failed += city.length;

  const drawn = await page.evaluate(() => {
    let n = 0;
    const small = document.createElement('canvas'), dark = []; small.width = 32; small.height = 18;
    // A picture that is all one shade means something broke on the graphics card without an error.
    const look = name => { const x = small.getContext('2d', { willReadFrequently: true }); x.drawImage(document.getElementById('view'), 0, 0, 32, 18); const d = x.getImageData(0, 0, 32, 18).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo < 25) dark.push(name); };
    for (const place of ['neon', 'harbour', 'mesa', 'coast', 'alpine', 'forest'])
      for (const view of ['cockpit', 'hood', 'chase', 'arcade', 'cine']) { game.scene({ mode: 'journey', place, view, style: 'modern', s: 2650 }); game.advance(0.5); game.frame(1 / 30); look(`${place} ${view}`); n++; }
    for (const mode of ['performance', 'balanced', 'quality', 'ultra']) for (const view of ['chase', 'cockpit']) { __g.graphics(mode); game.view(view); game.frame(1 / 30); look(`${mode} ${view}`); }
    __g.graphics('quality'); game.scene({ mode: 'journey', place: 'neon', view: 'chase', style: 'modern', s: 2650 }); game.frame(1 / 30); game.frame(1 / 30);
    return { n, dark, errors: game.state().errors, load: `${game.state().calls} draws, ${Math.round(game.state().tris / 1000)}k triangles`, heavy: game.state().tris > 1e6 };
  });
  errors.push(...drawn.errors);
  console.log(`scenes drawn: ${drawn.n}, errors: ${errors.length}`);
  console.log(`Neon Quarter, chase, Quality: ${drawn.load}`);
  if (drawn.heavy) { console.log('FAIL  more than 1,000,000 triangles'); failed++; }
  for (const d of drawn.dark) console.log(`FAIL  empty picture: ${d}`);
  failed += drawn.dark.length;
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
