// Measures how even the movement looks: a steady 100 km/h, then a lane change, at several refresh rates.
//   node scripts/smoothness.mjs
import { openGame } from './browser.mjs';

const { page, close } = await openGame(480, 270);
console.log(await page.evaluate(() => {
  const g = __g, p = g.player, rows = [];
  g.traffic.max = 0;
  game.scene({ mode: 'journey', place: 'coast', view: 'chase', style: 'modern', s: 2650 });
  g.traffic.clear();
  for (const view of ['chase', 'cockpit']) for (const hz of [30, 60, 144, 165]) {
    p.hide(); game.view(view); p.place(2650, 4, 100 / 3.6); p.contact = g.trauma = 0; g.steps.left = 0;
    let s = null, yaw = 0, turn = 0, low = 1e9, high = 0, jolt = 0;
    for (let i = 0; i < hz * 3; i++) {
      const t = i / hz;
      g.script = t > 1 && t < 1.6 ? { thr: 0.3, steer: 1 } : { thr: 0.1 };
      g.tick(1 / hz, 1 / hz);
      const v = (p.s - s) * hz * 3.6, w = (g.cam.rotation.y - yaw) * hz;
      if (i > 5 && t < 1) { low = Math.min(low, v); high = Math.max(high, v); }
      if (i > 5) jolt = Math.max(jolt, Math.abs(w - turn) * hz);
      s = p.s; yaw = g.cam.rotation.y; turn = w;
    }
    rows.push(`${view.padEnd(8)} ${String(hz).padStart(3)} Hz   seen ${low.toFixed(1)} to ${high.toFixed(1)} km/h   sharpest camera turn ${jolt.toFixed(1)} rad/s2`);
  }
  p.hide(); g.script = null;
  return rows.join('\n');
}));
await close();
