// What the police send at high heat: a helicopter with a searchlight, and spikes across the road. Pure numbers.
import { near } from './map.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  angle = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Heat that brings the helicopter, and heat below which it flies home; heat that brings the spikes. */
export const CALLS = 5,
  HOME = 3,
  SPIKES = 4;
/** Half the width of the light on the ground, how fast the helicopter flies, and how high over the street and over a roof. */
export const BEAM = 9,
  FLIES = 46,
  UP = 36,
  OVER = 14;
/** The highest roof near a spot. */
export const roofs = (city, x, s, r = 7) => {
  let h = 0;
  for (const o of near(city, x, s, r))
    if (o.w && o.h < 190 && o.w < 60 && Math.abs(o.x - x) < o.w / 2 + r && Math.abs(o.s - s) < o.d / 2 + r) h = Math.max(h, o.h);
  return h;
};
export class Chopper {
  constructor(city) {
    this.city = city;
    this.state = 'away';
    this.x = this.s = this.y = this.yaw = this.vx = this.vs = this.lean = 0;
    this.beam = { x: 0, s: 0 };
    this.sees = false;
    this.time = 0;
  }
  get here() {
    return this.state !== 'away';
  }
  calm() {
    this.state = 'away';
    this.sees = false;
  }
  /** One step. me: the player with `cover`; last: where the police last saw him. Gives 'comes' or 'leaves' when that happens. */
  step(dt, me, level, last) {
    let news = null;
    if (this.state === 'away') {
      if (level < CALLS) return null;
      this.state = 'on';
      this.x = me.x - Math.sin(me.yaw) * 330;
      this.s = me.s - Math.cos(me.yaw) * 330;
      this.y = 90;
      this.vx = this.vs = 0;
      this.yaw = me.yaw;
      this.beam = { x: this.x, s: this.s };
      news = 'comes';
    }
    if (this.state === 'on' && level < HOME) {
      this.state = 'home';
      this.sees = false;
      news = 'leaves';
    }
    this.time += dt;
    const on = this.state === 'on',
      goal = this.sees || !last ? me : last,
      // Ahead of him, over the street he is in, where he sees it.
      to = on
        ? { x: goal.x + Math.sin(me.yaw) * 26 + Math.sin(this.time * 0.3) * 5, s: goal.s + Math.cos(me.yaw) * 26 + Math.cos(this.time * 0.23) * 5 }
        : { x: this.x + Math.sin(this.yaw) * 90, s: this.s + Math.cos(this.yaw) * 90 },
      dx = to.x - this.x,
      ds = to.s - this.s,
      d = Math.hypot(dx, ds) || 1,
      want = Math.min(FLIES, d * 0.9);
    this.vx += clamp((dx / d) * want - this.vx, -13 * dt, 13 * dt);
    this.vs += clamp((ds / d) * want - this.vs, -13 * dt, 13 * dt);
    this.x += this.vx * dt;
    this.s += this.vs * dt;
    const v = Math.hypot(this.vx, this.vs);
    // High enough for every roof it will be over in a moment.
    const foot = Math.max(0, me.y || 0),
      need = on ? Math.max(foot + UP, ...[0, 0.6, 1.3, 2.1].map(t => roofs(this.city, this.x + this.vx * t, this.s + this.vs * t) + OVER)) : 120;
    this.y += clamp((need - this.y) * 1.4, -9, 34) * dt;
    if (v > 3) this.yaw += clamp(angle(Math.atan2(this.vx, this.vs) - this.yaw), -1, 1) * dt * 1.4;
    this.lean += (clamp(v / FLIES) * 0.24 - this.lean) * Math.min(1, dt * 1.5);
    if (!on) {
      if (Math.hypot(this.x - me.x, this.s - me.s) > 420) this.state = 'away';
      return news;
    }
    // The light swings after the car while it is seen, and searches around the last place otherwise.
    const r = this.sees ? 0 : 16 + 9 * Math.sin(this.time * 0.7),
      bx = goal.x + Math.sin(this.time * 1.1) * r,
      bs = goal.s + Math.cos(this.time * 0.9) * r,
      gap = Math.hypot(bx - this.beam.x, bs - this.beam.s),
      go = Math.min(gap, (this.sees ? Math.max(30, Math.abs(me.v) * 1.15) : 24) * dt);
    if (gap > 0) {
      this.beam.x += ((bx - this.beam.x) / gap) * go;
      this.beam.s += ((bs - this.beam.s) / gap) * go;
    }
    this.sees = !me.cover && Math.hypot(this.beam.x - me.x, this.beam.s - me.s) < BEAM + 3 && Math.hypot(this.x - me.x, this.s - me.s) < 130;
    return news;
  }
}

/** Half the length of a strip of spikes, seconds it lies there. */
export const STRIP = 4.6,
  LIES = 32;
export class Strips {
  constructor() {
    this.list = [];
  }
  /** A police car that blocks the road throws one out towards the player: across his way, some metres before the car. */
  lay(c, me, level) {
    if (level < SPIKES || c.hurt?.dead || !c.order?.hold || c.v > 1.5 || c.threw) return null;
    const dx = me.x - c.x,
      ds = me.s - c.s,
      d = Math.hypot(dx, ds);
    if (d > 130 || d < 26) return null;
    const north = Math.abs(ds) > Math.abs(dx),
      q = { x: c.x + (north ? 0 : Math.sign(dx) * 7), s: c.s + (north ? Math.sign(ds) * 7 : 0), yaw: north ? Math.PI / 2 : 0, t: 0 };
    c.threw = true;
    this.list.push(q);
    return q;
  }
  /** Which tyres went over a strip since the last step: 0 to 3, front left, front right, back left, back right. */
  step(dt, me) {
    const out = [];
    for (const q of this.list) q.t += dt;
    this.list = this.list.filter(q => q.t < LIES && Math.hypot(q.x - me.x, q.s - me.s) < 260);
    const f = [Math.sin(me.yaw), Math.cos(me.yaw)],
      go = me.v * dt;
    for (const q of this.list) {
      if (Math.abs(q.x - me.x) + Math.abs(q.s - me.s) > 12 || (me.y || 0) > 0.4) continue;
      const e = [Math.sin(q.yaw), Math.cos(q.yaw)];
      [
        [1.35, -0.72],
        [1.35, 0.72],
        [-1.35, -0.72],
        [-1.35, 0.72],
      ].forEach(([a, b], i) => {
        const x = me.x + f[0] * a + f[1] * b - q.x,
          s = me.s + f[1] * a - f[0] * b - q.s,
          across = x * e[1] - s * e[0],
          was = across - (f[0] * e[1] - f[1] * e[0]) * go;
        if (Math.abs(x * e[0] + s * e[1]) < STRIP && (Math.abs(across) < 0.25 || across * was < 0)) out.push(i);
      });
    }
    return out;
  }
  clear() {
    this.list = [];
  }
}
/** What flat tyres do: less pull, a lower top speed, less grip, and a pull to the side that has more of them. */
export function flats(list) {
  const n = list.length,
    side = list.reduce((a, i) => a + (i % 2 ? 1 : -1), 0);
  return { power: 1 - 0.09 * n, top: 1 - 0.13 * n, grip: 1 - 0.07 * n, pull: side * 0.05 };
}
