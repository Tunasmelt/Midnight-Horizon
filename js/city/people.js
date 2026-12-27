// People in the city: they stroll round the blocks, stand about, and always get out of the way. Pure numbers.
import { BLOCK, N, half, district, inside, rng, ground } from './map.js';
import { touch } from './bump.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), LOOKS = 5;

export class People {
  constructor(city, seed = 9) { this.city = city; this.R = rng(seed); this.list = []; }
  /** The walk round a block, in the middle of the pavement. */
  static walk(i, j) { const x0 = i * BLOCK + half(i) + 2.7, x1 = (i + 1) * BLOCK - half(i + 1) - 2.7, s0 = j * BLOCK + half(j) + 2.7, s1 = (j + 1) * BLOCK - half(j + 1) - 2.7; return { x0, x1, s0, s1, w: x1 - x0, d: s1 - s0, round: 2 * (x1 - x0 + s1 - s0) }; }
  static at(k, t) {
    t = ((t % k.round) + k.round) % k.round;
    if (t < k.w) return [k.x0 + t, k.s0, Math.PI / 2]; t -= k.w;
    if (t < k.d) return [k.x1, k.s0 + t, 0]; t -= k.d;
    if (t < k.w) return [k.x1 - t, k.s1, -Math.PI / 2]; t -= k.w;
    return [k.x0, k.s1 - t, Math.PI];
  }
  add(x, s, clear, far) {
    const R = this.R, i = Math.floor((x + (R() * 2 - 1) * far) / BLOCK), j = Math.floor((s + (R() * 2 - 1) * far) / BLOCK);
    if (i < 0 || j < 0 || i >= N || j >= N || district(i, j) === 'river') return false;
    const loop = People.walk(i, j), t = R() * loop.round, way = R() < .5 ? 1 : -1, [px, ps, yaw] = People.at(loop, t), d = Math.hypot(px - x, ps - s);
    if (d < clear || d > far) return false;
    // Most of them where the player can see them: along the street the car is in.
    if (Math.abs(px - x) > 17 && Math.abs(ps - s) > 17 && R() < .72) return false;
    const p = { loop, t, way, side: (R() - .5) * 1.4, x: px, s: ps, y: 0, yaw: yaw + (way < 0 ? Math.PI : 0), look: Math.floor(R() * LOOKS), tint: R(), tall: .94 + R() * .12, pace: 1.1 + R() * .6, idle: R() < .16 ? 1e9 : 0, step: R(), clip: 'walk', dodge: 0, hop: 0, vx: 0, vs: 0 };
    // Quiet streets have fewer people than busy ones.
    const kind = district(i, j); if ((kind === 'homes' || kind === 'works') && R() < .55) return false;
    this.place(p); this.list.push(p);
    // Many are out with somebody: beside each other when they walk, face to face when they stand.
    if (R() > .42 || this.list.length >= (this.want ?? 1e9)) return true;
    for (let k = R() < .3 ? 2 : 1; k > 0; k--) { const q = { ...p, side: p.idle ? p.side : p.side + (p.side > 0 ? -.85 : .85) * k, t: p.t + (p.idle ? way * .95 * k : (R() - .5) * .5), look: Math.floor(R() * LOOKS), tint: R(), tall: .94 + R() * .12, step: R() }; q.face = p.idle ? (k === 1 ? -1 : 1) : 0; if (p.idle) p.face = 1; q.side = clamp(q.side, -.8, .8); if (Math.abs(q.side - p.side) < .5 && !p.idle) q.t = p.t + way * 1.1 * k; this.place(q); this.list.push(q); }
    return true;
  }
  place(p) { const [x, s, yaw] = People.at(p.loop, p.t), h = yaw + (p.way < 0 ? Math.PI : 0); p.tx = x + Math.cos(yaw) * p.side; p.ts = s - Math.sin(yaw) * p.side; p.th = h; if (!p.dodge && !p.back) { p.x = p.tx; p.s = p.ts; p.yaw = h; } }
  fill(x, s, want, { clear = 45, far = 130 } = {}) {
    this.list = this.list.filter(p => Math.hypot(p.x - x, p.s - s) < far + 20);
    this.want = want; for (let k = 0; this.list.length < want && k < 60; k++) this.add(x, s, clear, far);
  }
  /** Everyone near a burning car runs from it. */
  scare(x, s, r = 17) { for (const p of this.list) { let dx = p.x - x, ds = p.s - s; if (Math.abs(dx) + Math.abs(ds) < .02) { dx = Math.sin(p.yaw) * .1; ds = Math.cos(p.yaw) * .1; } const d = Math.hypot(dx, ds); if (d > r || p.dodge > .3) continue; p.idle = 0; p.vx = dx / d * 5.4; p.vs = ds / d * 5.4; p.dodge = 1 + (r - d) * .13; p.back = true; } }
  /** The driver of a wreck gets out and hurries to the pavement. */
  out(x, s, yaw) {
    const i = clamp(Math.floor(x / BLOCK), 0, N - 1), j = clamp(Math.floor(s / BLOCK), 0, N - 1); if (district(i, j) === 'river') return null; const loop = People.walk(i, j); let t = 0, least = 1e9;
    for (let q = 0; q < loop.round; q += 3) { const [px, ps] = People.at(loop, q), d = Math.hypot(px - x, ps - s); if (d < least) { least = d; t = q; } } if (least > 14) return null;
    const p = { loop, t, way: 1, side: 0, x, s, y: 0, yaw, look: Math.floor(this.R() * LOOKS), tint: this.R(), tall: 1, pace: 1.5, idle: 0, step: 0, clip: 'sprint', dodge: 0, hop: 0, vx: 0, vs: 0 }; this.place(p); const d = Math.hypot(p.tx - x, p.ts - s) || 1; Object.assign(p, { x, s, vx: (p.tx - x) / d * 5, vs: (p.ts - s) / d * 5, dodge: d / 5, back: true }); this.list.push(p); return p;
  }
  /** cars: { x, s, yaw, v, len, wid } for everything that could hit somebody. */
  step(dt, cars) {
    for (const p of this.list) {
      let danger = null, soon = 1.5;
      for (const c of cars) {
        const dx = p.x - c.x, ds = p.s - c.s; if (dx * dx + ds * ds > 1600) continue;
        const dir = Math.sign(c.v) || 1, f = [Math.sin(c.yaw) * dir, Math.cos(c.yaw) * dir], along = dx * f[0] + ds * f[1], side = dx * f[1] - ds * f[0], v = Math.max(Math.abs(c.v), .1), time = (along - c.len / 2) / v;
        if (Math.abs(c.v) > 1.2 && along > -c.len / 2 && time < soon && Math.abs(side) < c.wid / 2 + 1.5 + along * .06) { soon = time; danger = { f, side, c }; }
      }
      if (danger && p.dodge <= 0) {
        const { f, side } = danger; let q = Math.sign(side) || (p.tint < .5 ? 1 : -1);
        // Away from the car's line; the other way when a wall is there.
        const free = k => !inside(this.city, p.x + f[1] * k * 2.4, p.s - f[0] * k * 2.4, .3); if (!free(q) && free(-q)) q = -q;
        const fast = 4.2 + (soon < .7 ? 2.6 : 0); p.vx = f[1] * q * fast; p.vs = -f[0] * q * fast; p.dodge = .75; if (soon < .8) p.hop = Math.max(p.hop, .001);
      }
      if (p.dodge > 0) {
        p.dodge -= dt; const was = [p.x, p.s], v = Math.hypot(p.vx, p.vs); this.move(p, p.vx * dt, p.vs * dt);
        // Up against a wall: run along it instead of on the spot.
        if (v > 3 && Math.hypot(p.x - was[0], p.s - was[1]) < v * dt * .6) { const bx = Math.abs(p.x - was[0]) < Math.abs(p.vx * dt) * .5; if (bx) { p.vs = v * (p.vs < 0 ? -1 : 1); p.vx = 0; } else { p.vx = v * (p.vx < 0 ? -1 : 1); p.vs = 0; } }
        p.yaw = turnTo(p.yaw, Math.atan2(p.vx, p.vs), dt * 12); p.clip = 'sprint'; p.step += dt * 5 / 2.6; p.back = true;
      } else if (p.back) { // strolls back to its own path
        const dx = p.tx - p.x, ds = p.ts - p.s, d = Math.hypot(dx, ds); if (d < .15 || d > 9) { p.back = false; p.clip = 'walk'; if (d > 9) this.place(p); }
        else { const v = Math.min(1.9, d * 3 + .4); this.move(p, dx / d * v * dt, ds / d * v * dt); p.yaw = turnTo(p.yaw, Math.atan2(dx, ds), dt * 6); p.clip = 'walk'; p.step += v * dt / 1.25; }
      } else if (p.idle > 0) { p.idle -= dt; p.clip = 'idle'; p.step += dt / 3; if (!p.faced) { p.faced = true; p.yaw = p.th + (p.face ? (p.face > 0 ? 0 : Math.PI) : (p.tint < .5 ? 1 : -1) * Math.PI / 2); } }
      else { p.t += p.way * p.pace * dt; const was = p.yaw; this.place(p); p.yaw = turnTo(was, p.th, dt * 5); p.clip = 'walk'; p.step += p.pace * dt / 1.25; }
      if (p.hop > 0) { p.hop += dt * 2.2; if (p.hop >= 1) p.hop = 0; }
      // Whatever happens, nobody is ever inside a car.
      for (const c of cars) { if (Math.abs(p.x - c.x) > 9 || Math.abs(p.s - c.s) > 9) continue; for (let k = 0; k < 3; k++) { const t = touch({ x: p.x, s: p.s, yaw: 0, len: .7, wid: .7 }, c); if (!t) break; p.x += t.nx * (t.deep + .02); p.s += t.ns * (t.deep + .02); p.back = true; if (!p.hop) p.hop = .001; } }
      p.y = Math.max(0, ground(p.x, p.s)) + Math.sin(Math.PI * p.hop) * .55;
    }
  }
  move(p, dx, ds) { if (!inside(this.city, p.x + dx, p.s, .25)) p.x += dx; if (!inside(this.city, p.x, p.s + ds, .25)) p.s += ds; }
}
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * clamp(k);
