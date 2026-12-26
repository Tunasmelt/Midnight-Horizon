// Takes pictures of the game, to look at. One word per setting, any order, commas for several:
//   node scripts/shots.mjs place=neon,coast view=chase,cockpit car=cab mode=performance,ultra do=turn
import fs from 'node:fs';
import { openGame } from './browser.mjs';

const o = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')).map(([k, v]) => [k, (v || '').split(',')]));
const { place = ['coast'], view = ['chase'], car = ['sedan'], mode = ['quality'], style = ['modern'], do: act = ['cruise'], weather = [''], hour = [''], out = ['shots'] } = o;
const DO = { cruise: { thr: 0.3 }, turn: { thr: 0.3, steer: 1 }, brake: { brk: 1 }, go: { thr: 1 } };
const { page, close } = await openGame();
fs.mkdirSync(out[0], { recursive: true });
for (const c of car) {
  await page.evaluate(id => __g.car(id), c);
  for (const p of place) for (const v of view) for (const m of mode) for (const st of style) for (const w of weather) for (const h of hour) for (const a of act) {
    const jpg = await page.evaluate((p, v, m, st, w, h, input) => {
      const g = __g;
      g.graphics(m);
      game.scene({ mode: 'journey', place: p, view: v, style: st, weather: w || undefined, hour: h || undefined, s: 2650 });
      for (let i = 0; i < 20; i++) game.frame(1 / 30);
      g.player.v = g.player.set = 28;
      g.script = input;
      for (let i = 0; i < 14; i++) game.frame(1 / 30);
      g.script = null;
      const view = document.getElementById('view'), copy = document.createElement('canvas');
      copy.width = innerWidth; copy.height = innerHeight;
      const x = copy.getContext('2d');
      x.imageSmoothingEnabled = view.style.imageRendering !== 'pixelated';
      x.drawImage(view, 0, 0, copy.width, copy.height);
      return copy.toDataURL('image/jpeg', 0.9);
    }, p, v, m, st, w, h, DO[a] || DO.cruise);
    const name = `${out[0]}/${[c, p, v, m, st, w, h, a].filter(Boolean).join('-')}.jpg`;
    fs.writeFileSync(name, Buffer.from(jpg.split(',')[1], 'base64'));
    console.log(name);
  }
}
await close();
