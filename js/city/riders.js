// Cyclists at the edge of the street, dogs beside the people who walk them, and buses that stop for passengers. Pure numbers.
import { BLOCK, half, neighbours, ground, rng, open, RIVER, RAIL, N } from './map.js';
import { bend, light, straight } from './streets.js';
import { touch } from './bump.js';
import { oneOf, pick } from './folk.js';
import { wearOf } from './wear.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  angle = a => Math.atan2(Math.sin(a), Math.cos(a));
/** How far from the middle of a street somebody on a bicycle rides: between the cars and the kerb. */
export const edge = k => half(k) - (half(k) > 7 ? 2.45 : 1.1);
/** Metres for one round of the pedals. */
export const GEAR = 5.2;
const HARD = 4.2;

export class Riders {
  constructor(seed = 21) {
    this.R = rng(seed);
    this.list = [];
    this.down = [];
  }
  clear() {
    this.list = [];
    this.down = [];
  }
  next(road) {
    const { a, b } = road,
      list = neighbours(b).filter(n => !(n[0] === a[0] && n[1] === a[1])),
      to = list.length ? list[Math.floor(this.R() * list.length)] : a;
    return straight(b, to, 0, edge(b[0] === to[0] ? b[0] : b[1]));
  }
  make(a, b, t) {
    const road = straight(a, b, 0, edge(a[0] === b[0] ? a[0] : a[1])),
      tint = this.R(),
      own = wearOf(tint),
      // Nobody rides with a bag in the hand.
      wear = { ...own, bag: own.bag === 'shopper' ? null : own.bag },
      job = this.R();
    const c = {
      road,
      t: clamp(t, 0, road.len),
      v: 4,
      top: 4.4 + this.R() * 3,
      look: job < 0.25 ? oneOf('courier', this.R()) : job < 0.4 ? oneOf('runner', this.R()) : pick('shops', this.R(), this.R()),
      tint,
      wear,
      tall: wear.tall,
      clip: 'ride',
      step: this.R(),
      roll: 0,
      lean: 0,
      col: [
        [0.45, 0.04, 0.03],
        [0.03, 0.12, 0.3],
        [0.04, 0.2, 0.12],
        [0.6, 0.42, 0.04],
        [0.04, 0.04, 0.045],
        [0.5, 0.5, 0.48],
      ][Math.floor(this.R() * 6)],
      x: 0,
      s: 0,
      y: 0,
      yaw: 0,
      tip: 0,
      rider: true,
    };
    c.then = this.next(road);
    this.put(c);
    return c;
  }
  put(c) {
    [c.x, c.s] = c.road.at(c.t);
    c.yaw = c.road.yaw(c.t);
    c.y = Math.max(0, ground(c.x, c.s));
  }
  fill(x, s, want, { clear = 50, far = 150 } = {}) {
    this.list = this.list.filter(c => Math.hypot(c.x - x, c.s - s) < far + 20);
    for (let k = 0; this.list.length < want && k < 12; k++) {
      const a = [x, s].map(v => Math.round((v + (this.R() * 2 - 1) * far) / BLOCK)),
        near = a.every(v => v >= 0 && v <= N) ? neighbours(a) : [];
      if (!near.length) continue;
      const c = this.make(a, near[Math.floor(this.R() * near.length)], this.R() * 80),
        d = Math.hypot(c.x - x, c.s - s);
      if (d > clear && d < far) this.list.push(c);
    }
  }
  /** movers: every car that moves. safe: nobody can be hurt. Gives those who were knocked off: { c, vx, vs, by }. */
  step(dt, movers, time, safe = false) {
    const fell = [];
    for (const c of this.list) {
      const f = [Math.sin(c.yaw), Math.cos(c.yaw)];
      let want = c.top;
      const left = c.road.len - c.t;
      if (c.road.kind === 'road') {
        const turn = Math.abs(Math.sin(c.then.yaw(0) - c.road.yaw()));
        if (light(c.road.b[0], c.road.b[1], c.road.north, time) !== 'green' && left < 14) want = Math.min(want, left < 1 ? 0 : left * 0.55);
        if (turn > 0.5) want = Math.min(want, 2.6 + left * 0.4);
      } else if (c.road.turn) want = Math.min(want, 3.4);
      let hit = null;
      for (const q of movers) {
        const dx = q.x - c.x,
          ds = q.s - c.s;
        if (dx * dx + ds * ds > 400) continue;
        const ahead = dx * f[0] + ds * f[1],
          side = Math.abs(dx * f[1] - ds * f[0]);
        if (ahead > 0 && ahead < 5 + c.v + q.len / 2 && side < q.wid / 2 + 0.45) want = Math.min(want, Math.max(0, ahead - q.len / 2 - 1.6));
        const t = Math.hypot(dx, ds) < 9 && touch({ x: c.x, s: c.s, yaw: c.yaw, len: 1.7, wid: 0.5 }, q);
        if (!t) continue;
        const qv = [q.vx ?? Math.sin(q.yaw) * q.v, q.vs ?? Math.cos(q.yaw) * q.v],
          into = Math.hypot(qv[0] - f[0] * c.v, qv[1] - f[1] * c.v);
        if (into > HARD && Math.hypot(...qv) > 2.5 && !safe) {
          hit = { c, vx: qv[0], vs: qv[1], by: q };
          break;
        }
        c.v = Math.min(c.v, 0.5);
        c.off = (c.off || 0) + 0.02;
      }
      if (hit) {
        fell.push(hit);
        c.gone = true;
        const k = Math.hypot(hit.vx, hit.vs);
        this.down.push({
          x: c.x,
          s: c.s,
          y: c.y + 0.1,
          yaw: c.yaw,
          col: c.col,
          tall: c.tall,
          vx: hit.vx * 0.9,
          vs: hit.vs * 0.9,
          vy: 1.6 + k * 0.12,
          over: 0,
          spin: (this.R() < 0.5 ? -1 : 1) * (2 + k * 0.25),
          turn: (this.R() - 0.5) * k * 0.4,
          t: 0,
        });
        continue;
      }
      c.v += clamp(want - c.v, -5 * dt, 1.3 * dt);
      const go = c.v * dt,
        was = c.yaw;
      c.t += go;
      c.roll += go;
      c.step += c.v > 0.4 ? go / GEAR : 0;
      if (c.t >= c.road.len) {
        c.t -= c.road.len;
        if (c.road.kind === 'road') c.road = bend(c.road, c.then);
        else {
          c.road = c.then;
          c.then = this.next(c.road);
        }
      }
      this.put(c);
      c.lean += (clamp((angle(c.yaw - was) / dt) * c.v * 0.1, -0.35, 0.35) - c.lean) * Math.min(1, dt * 5);
      const n = [Math.sin(c.yaw), Math.cos(c.yaw)];
      c.tip = Math.atan2(ground(c.x + n[0], c.s + n[1]) - ground(c.x - n[0], c.s - n[1]), 2);
    }
    if (fell.length) this.list = this.list.filter(c => !c.gone);
    for (const b of this.down) {
      b.t += dt;
      if (b.rest) continue;
      b.vy -= 9.8 * dt;
      b.x += b.vx * dt;
      b.s += b.vs * dt;
      b.y += b.vy * dt;
      b.over = clamp(b.over + b.spin * dt, -Math.PI / 2, Math.PI / 2);
      b.yaw += b.turn * dt;
      const h = Math.max(-1.5, ground(b.x, b.s)) + 0.06;
      if (b.y < h) {
        b.y = h;
        b.vy = b.vy < -1.5 ? -b.vy * 0.3 : 0;
        const k = Math.exp(-dt * 3.2);
        b.vx *= k;
        b.vs *= k;
        b.turn *= k;
        if (Math.abs(b.over) > 1.5 && Math.hypot(b.vx, b.vs) < 0.2) b.rest = true;
      }
    }
    if (this.down.length > 8 || this.down[0]?.t > 60) this.down.shift();
    return fell;
  }
}

/** Is somebody out with a dog? Every ninth walker, always the same ones. */
export const walks = p => p.kind === 'walker' && (p.tint * 91.7) % 1 < 0.11;
const COATS = [
  [0.32, 0.17, 0.07],
  [0.06, 0.05, 0.045],
  [0.55, 0.4, 0.22],
  [0.62, 0.58, 0.5],
  [0.2, 0.11, 0.06],
];
/** The dog beside p: keeps a little ahead at the end of its lead, sits when its owner stands, and always gets out of the way of a car. */
export function heel(p, dt, movers = []) {
  const side = p.tint < 0.5 ? 1 : -1,
    f = [Math.sin(p.yaw), Math.cos(p.yaw)],
    home = { x: p.x + f[0] * 0.75 + f[1] * side * 0.62, s: p.s + f[1] * 0.75 - f[0] * side * 0.62 };
  const D = (p.dog ||= {
    ...home,
    yaw: p.yaw,
    v: 0,
    step: p.tint,
    sit: 0,
    big: 0.8 + ((p.tint * 37) % 1) * 0.5,
    col: COATS[Math.floor(((p.tint * 53) % 1) * COATS.length)],
    wag: 0,
  });
  if (Math.hypot(D.x - p.x, D.s - p.s) > 14) Object.assign(D, home, { v: 0 });
  let tx = home.x,
    ts = home.s,
    fast = 1.5 + (p.pace || 1.2);
  D.free = !!p.fall;
  // The lead lies on the ground: it runs a few steps and waits.
  if (p.fall) {
    D.far ||= [D.x + f[1] * side * 6, D.s - f[0] * side * 6];
    [tx, ts] = D.far;
    fast = 6;
  } else D.far = null;
  for (const q of movers) {
    const dx = D.x - q.x,
      ds = D.s - q.s,
      v = Math.hypot(q.vx ?? 0, q.vs ?? 0) || Math.abs(q.v);
    if (dx * dx + ds * ds > 200 || v < 1.5) continue;
    const g = [Math.sin(q.yaw) * Math.sign(q.v || 1), Math.cos(q.yaw) * Math.sign(q.v || 1)],
      along = dx * g[0] + ds * g[1],
      off = dx * g[1] - ds * g[0];
    if (along < -q.len / 2 - 0.5 || along > q.len / 2 + v * 0.9 || Math.abs(off) > q.wid / 2 + 1.1) continue;
    const to = Math.sign(off) || side;
    tx = D.x + g[1] * to * 4;
    ts = D.s - g[0] * to * 4;
    fast = 9;
    // Quicker than any car: never under one.
    const need = q.wid / 2 + 0.45;
    if (along < q.len / 2 + 0.6 && Math.abs(off) < need) {
      D.x += g[1] * to * (need - Math.abs(off));
      D.s -= g[0] * to * (need - Math.abs(off));
    }
  }
  const dx = tx - D.x,
    ds = ts - D.s,
    d = Math.hypot(dx, ds),
    want = d > 0.12 ? Math.min(fast, d * 3) : 0;
  D.v += (want - D.v) * Math.min(1, dt * 7);
  if (d > 0.02) {
    D.x += (dx / d) * Math.min(d, D.v * dt);
    D.s += (ds / d) * Math.min(d, D.v * dt);
  }
  if (D.v > 0.25) D.yaw += angle(Math.atan2(dx, ds) - D.yaw) * Math.min(1, dt * 7);
  D.step += (D.v * dt) / (0.62 * D.big);
  D.sit += ((D.v < 0.15 && !p.fall ? 1 : 0) - D.sit) * Math.min(1, dt * 3);
  D.wag += dt * (4 + D.v * 3);
  D.y = Math.max(0, ground(D.x, D.s));
  return D;
}

/** Where buses stop: beside the shelters. key: 'i,j>i,j' of the piece of street, t: metres along it. */
export function busStops(props) {
  const out = new Map();
  for (const p of props) {
    if (p.kind !== 'shelter') continue;
    const north = Math.abs(Math.sin(p.yaw)) > 0.5,
      k = Math.round((north ? p.x : p.s) / BLOCK),
      j = Math.floor((north ? p.s : p.x) / BLOCK),
      side = Math.sign((north ? p.x : p.s) - k * BLOCK);
    if (j < 0 || j >= N || (north && (j === RIVER || k === RAIL)) || !open(north ? k : j, north ? j : k, north)) continue;
    // Whoever drives with the shelter at his right hand.
    const up = north ? side > 0 : side < 0,
      a = north ? [k, up ? j : j + 1] : [up ? j : j + 1, k],
      b = north ? [k, up ? j + 1 : j] : [up ? j + 1 : j, k],
      road = straight(a, b, 1),
      [x0, s0] = road.at(0),
      t = Math.abs(north ? p.s - s0 : p.x - x0);
    if (t > 14 && t < road.len - 12) out.set(`${a}>${b}`, { t, x: p.x, s: p.s, prop: p });
  }
  return out;
}
