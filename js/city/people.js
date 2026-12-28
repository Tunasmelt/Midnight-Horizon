// People in the city: they stroll round the blocks, stand about, and always get out of the way. Pure numbers.
import { BLOCK, N, half, district, inside, rng, ground, open } from './map.js';
import { touch } from './bump.js';
import { SPOTS, Things, seatOf } from './life.js';
import { wearOf } from './wear.js';
import { CAST, GOES, ROUND, chat, gait, oneOf, pick } from './folk.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  KNOCK = 4,
  MESSY = 6.5;
/** How far the middle of each thing on the pavement keeps people away, besides their own width. */
const ROOM = {
  bench: 0.6,
  table: 0.75,
  stall: 1,
  kiosk: 0.85,
  shelter: 0.5,
  booth: 0.5,
  cart: 0.75,
  planter: 0.45,
  bike: 0.45,
  board: 0.35,
  boxes: 0.45,
  pallet: 0.55,
  crate: 0.45,
  barrel: 0.32,
  bag: 0.3,
  bin: 0.3,
  mail: 0.3,
  hydrant: 0.22,
  papers: 0.3,
  meter: 0.12,
  bollard: 0.15,
  sign: 0.1,
  cone: 0.2,
  barrier: 0.5,
  signal: 0.16,
  tree: 0.25,
  pillar: 0.5,
  fence: 0.2,
};
/** People's own half width, how much room two of them want, and how far from the middle of the pavement they may walk: towards the houses and towards the road. */
const SELF = 0.26,
  APART = 0.58,
  INNER = -1.15,
  OUTER = 1.7;
const NONE = [];
/** Goes some metres on foot, or does something for a moment. Every movement has its own length, so feet stay where they are put. */
const go = (p, clip, metres) => {
    p.clip = clip;
    p.step += metres / ROUND[clip];
  },
  stay = (p, clip, dt) => {
    if (p.clip !== clip) p.step = p.tint;
    p.clip = clip;
    p.step += dt / ROUND[clip];
  };
class Solid {
  constructor(props) {
    this.map = new Map();
    for (const p of props) {
      const r = ROOM[p.kind];
      if (!r) continue;
      const k = Math.floor(p.x / 6) * 1e4 + Math.floor(p.s / 6);
      (this.map.get(k) || this.map.set(k, []).get(k)).push({ p, r });
    }
  }
  each(x, s, f) {
    const a = Math.floor(x / 6),
      b = Math.floor(s / 6);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++) for (const q of this.map.get(i * 1e4 + j) || NONE) if (!q.p.fly && !q.p.post?.down) f(q.p, q.r);
  }
}

/** Who works at what, and where they stand: metres to its right and in front of it. */
const JOBS = {
  stall: { kind: 'cook', clip: 'work', at: [0, -0.95] },
  cart: { kind: 'cook', clip: 'work', at: [0, -1.05] },
  barrier: { kind: 'builder', clip: 'work', at: [0, 1.1], some: 0.5 },
  crate: { kind: 'builder', clip: 'papers', at: [0.9, 0.3], some: 0.35 },
};
export class People {
  /** rule: 'safe' (they always get away), 'tumble' or 'gore'. alive: they use what stands in the street. light: the lights a driver sees. What happened to somebody is left in `events`. */
  constructor(city, seed = 9) {
    this.city = city;
    this.R = rng(seed);
    this.list = [];
    this.rule = 'safe';
    this.alive = false;
    this.light = null;
    this.time = 0;
    this.events = [];
  }
  get solid() {
    return this.solid_ || (this.solid_ = new Solid(this.city.props));
  }
  get things() {
    return this.things_ || (this.things_ = new Things(this.city.props));
  }
  /** The walk round a block, in the middle of the pavement. */
  static walk(i, j) {
    const x0 = i * BLOCK + half(i) + 2.7,
      x1 = (i + 1) * BLOCK - half(i + 1) - 2.7,
      s0 = j * BLOCK + half(j) + 2.7,
      s1 = (j + 1) * BLOCK - half(j + 1) - 2.7;
    return { x0, x1, s0, s1, w: x1 - x0, d: s1 - s0, round: 2 * (x1 - x0 + s1 - s0) };
  }
  static at(k, t) {
    t = ((t % k.round) + k.round) % k.round;
    if (t < k.w) return [k.x0 + t, k.s0, Math.PI / 2];
    t -= k.w;
    if (t < k.d) return [k.x1, k.s0 + t, 0];
    t -= k.d;
    if (t < k.w) return [k.x1 - t, k.s1, -Math.PI / 2];
    t -= k.w;
    return [k.x0, k.s1 - t, Math.PI];
  }
  add(x, s, clear, far) {
    const R = this.R,
      i = Math.floor((x + (R() * 2 - 1) * far) / BLOCK),
      j = Math.floor((s + (R() * 2 - 1) * far) / BLOCK);
    if (i < 0 || j < 0 || i >= N || j >= N || district(i, j) === 'river') return false;
    const loop = People.walk(i, j),
      t = R() * loop.round,
      way = R() < 0.5 ? 1 : -1,
      [px, ps, yaw] = People.at(loop, t),
      d = Math.hypot(px - x, ps - s);
    if (d < clear || d > far) return false;
    // Most of them where the player can see them: along the street the car is in.
    if (Math.abs(px - x) > 17 && Math.abs(ps - s) > 17 && R() < 0.72) return false;
    const p = {
      loop,
      t,
      way,
      side: (R() - 0.5) * 1.4,
      x: px,
      s: ps,
      y: 0,
      yaw: yaw + (way < 0 ? Math.PI : 0),
      look: pick(district(i, j), R(), R()),
      tint: R(),
      tall: 1,
      pace: 1.1 + R() * 0.6,
      idle: R() < 0.16 ? 1e9 : 0,
      step: R(),
      clip: 'walk',
      dodge: 0,
      hop: 0,
      vx: 0,
      vs: 0,
    };
    // Quiet streets have fewer people than busy ones.
    const kind = district(i, j);
    if ((kind === 'homes' || kind === 'works') && R() < 0.55) return false;
    this.dress(p);
    p.lane = this.free(p);
    this.place(p);
    if (this.tight(p)) return false;
    this.list.push(p);
    // Many are out with somebody: beside each other when they walk, face to face when they stand.
    if (CAST[p.look] === 'runner' || R() > 0.42 || this.list.length >= (this.want ?? 1e9)) return true;
    const more = R() < 0.3 ? 2 : 1,
      group = p.idle ? { n: 1, seed: R() } : null;
    if (group) Object.assign(p, { group, place: 0 });
    for (let k = more; k > 0; k--) {
      const q = {
        ...p,
        side: p.idle ? p.side : p.side + (p.side > 0 ? -0.85 : 0.85) * k,
        t: p.t + (p.idle ? way * 0.95 * k : (R() - 0.5) * 0.5),
        look: CAST[p.look] === 'walker' ? pick(district(i, j), R(), R()) : oneOf(CAST[p.look], R()),
        tint: R(),
        step: R(),
      };
      // Two who are out together never look the same.
      if (q.look === p.look) q.look = CAST.findIndex((c, n) => n !== p.look && c === (p.kind || 'walker'));
      if (q.look < 0) q.look = 0;
      this.dress(q);
      q.face = p.idle ? (k === 1 ? -1 : 1) : 0;
      if (p.idle) p.face = 1;
      q.side = clamp(q.side, -0.8, 0.8);
      if (Math.abs(q.side - p.side) < 0.5 && !p.idle) q.t = p.t + way * 1.1 * k;
      q.lane = q.side;
      this.place(q);
      if (this.tight(q)) continue;
      if (group) q.place = group.n++;
      this.list.push(q);
    }
    return true;
  }
  /** Somebody who comes from elsewhere, out of a car or a bus: walks to the nearest pavement and on from there. */
  join(x, s, who = {}) {
    const i = clamp(Math.floor(x / BLOCK), 0, N - 1),
      j = clamp(Math.floor(s / BLOCK), 0, N - 1);
    let best = null;
    for (let a = Math.max(0, i - 1); a <= Math.min(N - 1, i + 1); a++)
      for (let b = Math.max(0, j - 1); b <= Math.min(N - 1, j + 1); b++) {
        if (district(a, b) === 'river') continue;
        const loop = People.walk(a, b);
        for (let t = 0; t < loop.round; t += 3) {
          const [px, ps] = People.at(loop, t),
            d = Math.hypot(px - x, ps - s);
          if (!best || d < best.d) best = { d, loop, t };
        }
      }
    if (!best || best.d > 24) return null;
    const p = {
      loop: best.loop,
      t: best.t,
      way: this.R() < 0.5 ? 1 : -1,
      side: (this.R() - 0.5) * 1.4,
      x,
      s,
      y: 0,
      yaw: 0,
      look: pick('shops', this.R(), this.R()),
      tint: this.R(),
      pace: 1.2 + this.R() * 0.5,
      idle: 0,
      step: this.R(),
      clip: 'walk',
      dodge: 0,
      hop: 0,
      vx: 0,
      vs: 0,
      back: true,
      ...who,
    };
    this.dress(p);
    this.place(p);
    p.yaw = Math.atan2(p.tx - x, p.ts - s);
    this.list.push(p);
    return p;
  }
  place(p) {
    const [x, s, yaw] = People.at(p.loop, p.t),
      h = yaw + (p.way < 0 ? Math.PI : 0);
    const side = p.lane ?? p.side;
    p.tx = x + Math.cos(yaw) * side;
    p.ts = s - Math.sin(yaw) * side;
    p.th = h;
    if (!p.dodge && !p.back) {
      p.x = p.tx;
      p.s = p.ts;
      p.yaw = h;
    }
  }
  dress(p) {
    p.kind = CAST[p.look];
    p.walk = gait(p.kind, p.tint);
    p.wear = wearOf(p.tint);
    p.tall = p.wear.tall;
  }
  /** Would somebody stand in another person or in a thing there? */
  tight(p) {
    let full = false;
    this.solid.each(p.x, p.s, (q, room) => {
      full ||= Math.hypot(q.x - p.x, q.s - p.s) < room + 0.1;
    });
    return full || this.list.some(q => Math.abs(q.x - p.x) < APART && Math.abs(q.s - p.s) < APART && Math.hypot(q.x - p.x, q.s - p.s) < APART);
  }
  /** How far beside the middle of the pavement somebody should walk now, to pass everything just ahead. The road is on the plus side. */
  free(p, ahead = 1.9) {
    const [x, s, yaw] = People.at(p.loop, p.t),
      f = [Math.sin(yaw) * p.way, Math.cos(yaw) * p.way],
      r = [Math.cos(yaw), -Math.sin(yaw)],
      own = clamp(p.side, INNER, OUTER),
      full = [],
      now = p.lane ?? own;
    const see = (ox, os, room, far) => {
      const dx = ox - x,
        ds = os - s,
        along = dx * f[0] + ds * f[1];
      if (along < -room || along > far + room) return;
      const side = dx * r[0] + ds * r[1];
      if (side > INNER - room && side < OUTER + room) full.push([side, room]);
    };
    this.solid.each(x, s, (q, room) => see(q.x, q.s, room + SELF, ahead));
    for (const q of this.list)
      if (q !== p && !q.fall && !q.gone && Math.abs(q.x - x) < 4 && Math.abs(q.s - s) < 4)
        see(q.x, q.s, APART, q.act || q.idle || q.way !== p.way ? ahead : 0.5);
    if (!full.length) return own;
    const cost = c => {
      let n = Math.abs(c - own) * 0.5 + Math.abs(c - now);
      for (const [side, room] of full) {
        const into = room - Math.abs(c - side);
        if (into > 0.005) n += 4 + into * 12;
      }
      return n;
    };
    let best = own,
      least = cost(own);
    for (const [side, room] of full)
      for (const c of [side - room, side + room]) {
        if (c < INNER || c > OUTER) continue;
        const n = cost(c);
        if (n < least) {
          least = n;
          best = c;
        }
      }
    return best;
  }
  /** The way to go when somebody heads straight for a spot and something stands in between: along its edge. */
  around(p, ux, us, own) {
    const past = (ox, os, room) => {
      const dx = p.x - ox,
        ds = p.s - os,
        d = Math.hypot(dx, ds);
      if (d > room || d < 0.01) return;
      const nx = dx / d,
        ns = ds / d,
        into = ux * nx + us * ns;
      if (into >= 0) return;
      const turn = ux * -ns + us * nx >= 0 ? 1 : -1,
        k = Math.min(1, (room - d) * 4);
      ux = -ns * turn + nx * k;
      us = nx * turn + ns * k;
      const l = Math.hypot(ux, us) || 1;
      ux /= l;
      us /= l;
    };
    this.solid.each(p.x, p.s, (q, room) => {
      if (q !== own) past(q.x, q.s, room + 0.12);
    });
    for (const q of this.list) if (q !== p && !q.fall && Math.abs(q.x - p.x) < 1 && Math.abs(q.s - p.s) < 1) past(q.x, q.s, 0.52);
    return [ux, us];
  }
  /** Two who still come too close step apart, if they are free to. */
  part() {
    const L = this.list,
      loose = p => !p.fall && !p.cross && p.dodge <= 0 && !(p.act && (p.act.prop || p.act.type === 'cross'));
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      const { x, s } = p;
      for (let j = i + 1; j < L.length; j++) {
        const q = L[j],
          dx = q.x - x;
        if (dx > 0.5 || dx < -0.5) continue;
        const ds = q.s - s;
        if (ds > 0.5 || ds < -0.5) continue;
        const d = Math.hypot(dx, ds);
        if (d > 0.5) continue;
        const a = loose(p),
          b = loose(q);
        if (!a && !b) continue;
        const k = ((0.5 - d) * 0.6) / (a && b ? 2 : 1),
          nx = d > 0.01 ? dx / d : 1,
          ns = d > 0.01 ? ds / d : 0;
        if (a) this.shove(p, -nx * k, -ns * k);
        if (b) this.shove(q, nx * k, ns * k);
      }
    }
  }
  shove(p, dx, ds) {
    if (p.act?.x !== undefined) {
      this.move(p, dx, ds);
      p.act.x = p.x;
      p.act.s = p.s;
      return;
    }
    const yaw = People.at(p.loop, p.t)[2];
    p.lane = clamp((p.lane ?? p.side) + dx * Math.cos(yaw) - ds * Math.sin(yaw), INNER, OUTER);
    if (p.idle > 0) p.side = p.lane;
    p.t += dx * Math.sin(yaw) + ds * Math.cos(yaw);
    if (!p.back) this.place(p);
  }
  fill(x, s, want, { clear = 45, far = 130 } = {}) {
    this.list = this.list.filter(p => Math.hypot(p.x - x, p.s - s) < far + 20 || this.leave(p));
    this.want = want;
    for (let k = 0; this.list.length < want && k < 60; k++) this.add(x, s, clear, far);
  }
  /** Everyone near a burning car runs from it. */
  scare(x, s, r = 17) {
    for (const p of this.list) {
      let dx = p.x - x,
        ds = p.s - s;
      if (Math.abs(dx) + Math.abs(ds) < 0.02) {
        dx = Math.sin(p.yaw) * 0.1;
        ds = Math.cos(p.yaw) * 0.1;
      }
      const d = Math.hypot(dx, ds);
      if (d > r || p.dodge > 0.3 || p.fall) continue;
      this.leave(p);
      p.idle = 0;
      p.vx = (dx / d) * 5.4;
      p.vs = (ds / d) * 5.4;
      p.dodge = 1 + (r - d) * 0.13;
      p.wary = 2 + p.tint * 4;
      p.from = [x, s];
      p.back = true;
    }
  }
  /** The driver of a wreck gets out and hurries to the pavement. */
  out(x, s, yaw) {
    const i = clamp(Math.floor(x / BLOCK), 0, N - 1),
      j = clamp(Math.floor(s / BLOCK), 0, N - 1);
    if (district(i, j) === 'river') return null;
    const loop = People.walk(i, j);
    let t = 0,
      least = 1e9;
    for (let q = 0; q < loop.round; q += 3) {
      const [px, ps] = People.at(loop, q),
        d = Math.hypot(px - x, ps - s);
      if (d < least) {
        least = d;
        t = q;
      }
    }
    if (least > 14) return null;
    const p = {
      loop,
      t,
      way: 1,
      side: 0,
      x,
      s,
      y: 0,
      yaw,
      look: pick('shops', this.R(), this.R()),
      tint: this.R(),
      tall: 1,
      pace: 1.5,
      lane: 0,
      idle: 0,
      step: 0,
      clip: 'sprint',
      dodge: 0,
      hop: 0,
      vx: 0,
      vs: 0,
    };
    this.place(p);
    const d = Math.hypot(p.tx - x, p.ts - s) || 1;
    Object.assign(p, { x, s, vx: ((p.tx - x) / d) * 5, vs: ((p.ts - s) / d) * 5, dodge: d / 5, back: true });
    this.dress(p);
    this.list.push(p);
    return p;
  }
  /** cars: { x, s, yaw, v, len, wid } for everything that could hit somebody. */
  step(dt, cars) {
    this.now = (this.now || 0) + dt;
    let gone = false;
    for (const p of this.list) {
      if (p.fall) {
        this.tumble(p, dt);
        gone ||= p.gone;
        continue;
      }
      // Where people can be run over, some freeze and some notice late.
      const nerve = this.rule === 'safe' ? 1 : (p.tint * 57.31) % 1;
      let danger = null,
        soon = nerve < 0.3 ? 0 : nerve < 0.62 ? 0.3 : this.rule === 'safe' ? 1.5 : 0.85;
      const [near, wider] = this.rule === 'safe' ? [1.5, 0.06] : [0.6, 0.012];
      for (const c of cars) {
        const dx = p.x - c.x,
          ds = p.s - c.s;
        if (dx * dx + ds * ds > 1600) continue;
        const dir = Math.sign(c.v) || 1,
          f = [Math.sin(c.yaw) * dir, Math.cos(c.yaw) * dir],
          along = dx * f[0] + ds * f[1],
          side = dx * f[1] - ds * f[0],
          v = Math.max(Math.abs(c.v), 0.1),
          time = (along - c.len / 2) / v;
        if (Math.abs(c.v) > 1.2 && along > -c.len / 2 && time < soon && Math.abs(side) < c.wid / 2 + near + along * wider) {
          soon = time;
          danger = { f, side, c };
        }
      }
      if (danger && p.dodge <= 0) {
        this.leave(p);
        const { f, side } = danger;
        let q = Math.sign(side) || (p.tint < 0.5 ? 1 : -1);
        // Away from the car's line; the other way when a wall is there.
        const free = k => !inside(this.city, p.x + f[1] * k * 2.4, p.s - f[0] * k * 2.4, 0.3);
        if (!free(q) && free(-q)) q = -q;
        const fast = 4.2 + (soon < 0.7 ? 2.6 : 0);
        p.vx = f[1] * q * fast;
        p.vs = -f[0] * q * fast;
        p.dodge = 0.75;
        if (soon < 0.8) p.hop = Math.max(p.hop, 0.001);
      }
      if (p.dodge > 0) {
        p.dodge = Math.max(0, p.dodge - dt);
        const was = [p.x, p.s],
          v = Math.hypot(p.vx, p.vs);
        this.move(p, p.vx * dt, p.vs * dt);
        // Up against a wall: run along it instead of on the spot.
        if (v > 3 && Math.hypot(p.x - was[0], p.s - was[1]) < v * dt * 0.6) {
          const bx = Math.abs(p.x - was[0]) < Math.abs(p.vx * dt) * 0.5;
          if (bx) {
            p.vs = v * (p.vs < 0 ? -1 : 1);
            p.vx = 0;
          } else {
            p.vx = v * (p.vx < 0 ? -1 : 1);
            p.vs = 0;
          }
        }
        p.yaw = turnTo(p.yaw, Math.atan2(p.vx, p.vs), dt * 12);
        go(p, v > 3 ? 'sprint' : 'jog', Math.max(2, v) * dt);
        p.back = true;
      } else if (p.wary > 0 && p.back) {
        // Far enough: they turn round and look, or duck, before they dare to go back.
        p.wary -= dt;
        p.yaw = turnTo(p.yaw, Math.atan2(p.from[0] - p.x, p.from[1] - p.s), dt * 6);
        stay(p, p.tint < 0.35 ? 'cower' : p.tint < 0.7 ? 'look' : 'photo', dt);
      } else if (p.back) {
        // strolls back to its own path
        const dx = p.tx - p.x,
          ds = p.ts - p.s,
          d = Math.hypot(dx, ds);
        if (d < 0.15 || d > 9) {
          p.back = false;
          p.late = 0;
          p.clip = p.walk || 'walk';
          if (d > 9) this.place(p);
        } else {
          const v = Math.min(1.9, d * 3 + 0.4),
            w = (p.late = (p.late || 0) + dt) < 12 ? this.around(p, dx / d, ds / d) : [dx / d, ds / d];
          this.move(p, w[0] * v * dt, w[1] * v * dt);
          p.yaw = turnTo(p.yaw, Math.atan2(dx, ds), dt * 6);
          go(p, p.walk || 'walk', v * dt);
        }
      } else if (p.act && this.busy(p, dt)) {
        /* has something to do */
      } else if (p.idle > 0) {
        p.idle -= dt;
        stay(p, p.group?.n > 1 ? chat(p.group.seed, this.now, p.group.n)(p.place) : p.tint < 0.35 ? 'text' : p.tint < 0.7 ? 'look' : 'idle', dt);
        if (!p.faced) {
          p.faced = true;
          p.yaw = p.th + (p.face ? (p.face > 0 ? 0 : Math.PI) : ((p.tint < 0.5 ? 1 : -1) * Math.PI) / 2);
        }
      } else {
        const t0 = p.t;
        this.steer(p, dt);
        p.t += p.way * p.pace * dt;
        const was = p.yaw;
        this.place(p);
        p.yaw = turnTo(was, p.th, dt * 5);
        go(p, p.walk || 'walk', p.pace * dt);
        if (this.alive) this.fancy(p, dt, t0);
      }
      if (p.hop > 0) {
        p.hop += dt * 2.2;
        if (p.hop >= 1) p.hop = 0;
      }
      // Whatever happens, nobody is ever inside a car.
      for (const c of cars) {
        if (Math.abs(p.x - c.x) > 9 || Math.abs(p.s - c.s) > 9) continue;
        for (let k = 0; k < 3; k++) {
          const t = touch({ x: p.x, s: p.s, yaw: 0, len: 0.7, wid: 0.7 }, c);
          if (!t) break;
          if (this.rule !== 'safe' && Math.abs(c.v) >= KNOCK) {
            this.hit(p, { vx: c.vx ?? Math.sin(c.yaw) * c.v, vs: c.vs ?? Math.cos(c.yaw) * c.v, by: c });
            break;
          }
          this.leave(p);
          p.x += t.nx * (t.deep + 0.02);
          p.s += t.ns * (t.deep + 0.02);
          p.back = true;
          if (!p.hop) p.hop = 0.001;
        }
      }
      // The ground is looked up again after every hand's width.
      if (!(Math.abs(p.x - p.gx) + Math.abs(p.s - p.gs) < 0.1)) {
        p.gx = p.x;
        p.gs = p.s;
        p.foot = Math.max(0, ground(p.x, p.s));
      }
      if (!p.fall) p.y = p.foot + (p.hop ? Math.sin(Math.PI * p.hop) * 0.55 : 0) + (p.act?.phase === 'at' ? p.act.high || 0 : 0);
    }
    // Every other step is often enough to step apart.
    if ((this.odd = !this.odd)) this.part();
    if (gone) this.list = this.list.filter(p => !p.gone);
  }

  /** Walks a little more to one side when something is in the way. */
  steer(p, dt) {
    if ((p.look_ = (p.look_ ?? p.tint * 0.18) - dt) < 0) {
      p.look_ = 0.18;
      p.to = this.free(p, p.act?.type === 'jog' ? 3.6 : 1.9);
    }
    const to = p.to ?? p.side,
      now = p.lane ?? p.side;
    p.lane = now + clamp(to - now, -1.3 * dt, 1.3 * dt);
  }

  // ---------- things to do ----------
  /** Gives up whatever they were doing. */
  leave(p) {
    const a = p.act;
    if (!a) return false;
    if (a.prop) this.things.free(a.prop, a.seat);
    if (a.type !== 'jog') p.back = true;
    p.act = null;
    p.cross = null;
    return false;
  }
  /** Now and then somebody strolling along finds something to do. t0: where on their walk they were before this step. */
  fancy(p, dt, t0) {
    const R = this.R;
    if (this.light && this.rule !== 'safe' && this.corner(p, t0)) return;
    if (p.kind === 'runner') {
      p.act = { type: 'jog', phase: 'on', t: 60 + R() * 60 };
      return;
    }
    const u = R() / dt;
    if (u < 0.16) {
      const q = this.things.near(p.x, p.s, 4.6, R);
      if (!q) return;
      const [prop, seat] = q,
        S = SPOTS[prop.kind];
      this.things.take(prop, seat);
      p.act = {
        type: S.act,
        phase: 'go',
        prop,
        seat,
        ...seatOf(prop, seat),
        clip: S.clips ? S.clips[Math.floor(R() * S.clips.length)] : S.clip,
        high: S.high || 0,
        t: S.secs[0] + R() * (S.secs[1] - S.secs[0]),
        late: 9,
      };
    } else if (u < 0.166) p.act = { type: 'jog', phase: 'on', t: 18 + R() * 25 };
    else if (u < 0.1672) this.show(p);
    else if (u < 0.184) {
      const [type, clip] = [
        ['phone', 'call'],
        ['phone', 'text'],
        ['photo', 'photo'],
        ['drink', 'drink'],
        ['wave', 'wave'],
      ][Math.floor(R() * 5)];
      p.act = { type, phase: 'at', x: p.x, s: p.s, yaw: p.yaw + (R() - 0.5) * 2, clip, t: type === 'wave' ? 3.4 : 6 + R() * 10 };
    }
  }
  /** Somebody dances in the street, and whoever is near comes to watch and claps along. */
  show(p) {
    const R = this.R,
      t = 14 + R() * 12;
    p.act = { type: 'dance', phase: 'at', x: p.x, s: p.s, yaw: p.yaw + 1.5, clip: R() < 0.5 ? 'dance' : 'dance2', t };
    let most = 4;
    for (const q of this.list) {
      const d = Math.hypot(q.x - p.x, q.s - p.s);
      if (most <= 0 || q === p || d > 9 || q.act || q.idle || q.fall || q.back || q.dodge > 0) continue;
      most--;
      const a = Math.atan2(q.x - p.x, q.s - p.s) + (R() - 0.5) * 0.5,
        x = p.x + Math.sin(a) * 2,
        s = p.s + Math.cos(a) * 2;
      let full = false;
      this.solid.each(x, s, (o, room) => (full ||= Math.hypot(o.x - x, o.s - s) < room + 0.2));
      if (
        full ||
        inside(this.city, x, s, 0.4) ||
        this.list.some(o => (o.act?.type === 'watch' && Math.hypot(o.act.x - x, o.act.s - s) < 0.7) || (o !== q && Math.hypot(o.x - x, o.s - s) < 0.6))
      )
        continue;
      q.act = { type: 'watch', phase: 'go', x, s, yaw: a + Math.PI, clip: ['clap', 'cheer', 'photo', 'clap'][most % 4], t: t - 1 - R() * 3, late: 8 };
    }
  }
  /** Those who work here: a cook behind each stall, builders at the road works. */
  staff(x, s, r = 70, clear = 30) {
    for (const prop of this.city.props) {
      const job = JOBS[prop.kind];
      if (!job || prop.fly || prop.x > x + r || prop.x < x - r || prop.s > s + r || prop.s < s - r || Math.hypot(prop.x - x, prop.s - s) < clear) continue;
      if (prop.worker && this.list.includes(prop.worker)) continue;
      if (job.some && Math.abs(Math.sin(prop.x * 12.9 + prop.s * 78.2)) > job.some) continue;
      const c = Math.cos(prop.yaw),
        n = Math.sin(prop.yaw),
        [a, b] = job.at,
        px = prop.x + a * c + b * n,
        ps = prop.s - a * n + b * c,
        i = Math.floor(px / BLOCK),
        j = Math.floor(ps / BLOCK);
      if (inside(this.city, px, ps, 0.3) || i < 0 || j < 0 || i >= N || j >= N || district(i, j) === 'river') continue;
      const R = this.R,
        yaw = Math.atan2(prop.x - px, prop.s - ps),
        p = {
          loop: People.walk(i, j),
          t: 0,
          way: 1,
          side: 0,
          x: px,
          s: ps,
          y: 0,
          yaw,
          look: oneOf(job.kind, R()),
          tint: R(),
          tall: 1,
          pace: 1.3,
          lane: 0,
          idle: 0,
          step: R(),
          clip: job.clip,
          dodge: 0,
          hop: 0,
          vx: 0,
          vs: 0,
        };
      this.dress(p);
      this.near(p);
      p.act = { type: 'job', phase: 'at', x: px, s: ps, yaw, clip: job.clip, t: 1e9 };
      prop.worker = p;
      this.list.push(p);
    }
  }
  /** Puts somebody's own walk where it is nearest to them. */
  near(p) {
    let least = 1e9;
    for (let q = 0; q < p.loop.round; q += 3) {
      const [x, s, yaw] = People.at(p.loop, q),
        d = Math.hypot(x - p.x, s - p.s);
      if (d < least) {
        least = d;
        Object.assign(p, { t: q, tx: x, ts: s, th: yaw });
      }
    }
  }
  /** There is something to see at x, s: those nearby stop and stare, some hold up a phone. */
  gawk(x, s, most = 9) {
    for (const p of this.list) {
      if (most <= 0) return;
      const d = Math.hypot(p.x - x, p.s - s);
      if (d > 34 || d < 6 || p.act || p.fall || p.dodge > 0 || p.back) continue;
      most--;
      p.act = {
        type: 'gawk',
        phase: 'at',
        x: p.x,
        s: p.s,
        yaw: Math.atan2(x - p.x, s - p.s),
        clip: p.tint > 0.6 ? 'photo' : p.tint > 0.3 ? 'look' : 'call',
        t: 9 + this.R() * 14,
      };
    }
  }
  /** At a corner of the block: maybe over the street, to the next one. */
  corner(p, t0) {
    const k = p.loop,
      r = k.round,
      a = ((t0 % r) + r) % r,
      b = ((p.t % r) + r) % r;
    if (Math.abs(a - b) > r / 2) {
      /* past the start of the walk */
    }
    const C = [0, k.w, k.w + k.d, k.w * 2 + k.d],
      n = C.findIndex(c => (c === 0 ? Math.abs(a - b) > r / 2 : (a - c) * (b - c) <= 0 && Math.abs(a - b) < 9));
    if (n < 0 || this.R() > 0.5) return false;
    // Corner 0 is south-west, then south-east, north-east, north-west.
    const i = Math.floor(k.x0 / BLOCK),
      j = Math.floor(k.s0 / BLOCK),
      east = n === 1 || n === 2,
      north = n > 1,
      side = this.R() < 0.5,
      I = i + east,
      J = j + north,
      to = side ? [i + (east ? 1 : -1), j] : [i, j + (north ? 1 : -1)];
    if (
      to[0] < 0 ||
      to[1] < 0 ||
      to[0] >= N ||
      to[1] >= N ||
      district(...to) === 'river' ||
      (!open(I, side ? j : i, side) && !open(side ? I : i, side ? Math.max(0, J - 1) : J, side))
    )
      return false;
    const L = People.walk(...to),
      m = side ? [1, 0, 3, 2][n] : [3, 2, 1, 0][n],
      T = [0, L.w, L.w + L.d, L.w * 2 + L.d][m],
      w = side ? half(I) : half(J),
      from = [east ? k.x1 : k.x0, north ? k.s1 : k.s0],
      end = People.at(L, T + 0.001),
      want = clamp(p.side, -0.8, 0.8) * 0.8,
      dir = side ? (east ? 1 : -1) : north ? 1 : -1;
    // Everybody waits at the kerb in a place of their own.
    const near = this.list
        .filter(
          q =>
            q !== p &&
            q.act?.type === 'cross' &&
            Math.hypot(q.x - p.x, q.s - p.s) < 9 &&
            q.act.side === side &&
            Math.abs(q.act.from[0] - from[0]) + Math.abs(q.act.from[1] - from[1]) < 1,
        )
        .map(q => q.act.off),
      off = [0, 0.62, -0.62, 1.24, -1.24]
        .map(o => want + o)
        .filter(o => Math.abs(o) < 1.5 && near.every(q => Math.abs(q - o) > 0.55))
        .sort((u, v) => Math.abs(u - want) - Math.abs(v - want))[0];
    if (off === undefined) return false;
    p.act = {
      type: 'cross',
      phase: 'go',
      from,
      end,
      off,
      side,
      dir,
      i: I,
      j: J,
      loop: L,
      T,
      long: Math.abs(side ? end[0] - from[0] : end[1] - from[1]),
      kerb: 2.2,
      wide: w * 2 + 1,
      at: 0,
      late: 24,
      fast: 2.3,
    };
    p.back = false;
    return true;
  }
  /** Somebody at x, s who looks along yaw sounds the horn. Whoever is on the road ahead runs; those near by on the pavement look up. */
  honk(x, s, yaw) {
    const f = [Math.sin(yaw), Math.cos(yaw)];
    let most = 4;
    for (const p of this.list) {
      const dx = p.x - x,
        ds = p.s - s,
        along = dx * f[0] + ds * f[1],
        side = Math.abs(dx * f[1] - ds * f[0]);
      if (p.fall || along < -2 || along > 34 || side > 13 || p.heard > this.now) continue;
      if (p.cross) {
        p.heard = this.now + 2;
        p.act.fast = 4.4;
      } else if (most > 0 && !p.act && !p.back && p.dodge <= 0 && Math.hypot(dx, ds) < 18) {
        most--;
        p.heard = this.now + 2;
        p.act = { type: 'look', phase: 'at', x: p.x, s: p.s, yaw: Math.atan2(-dx, -ds), clip: 'look', t: 1.2 + p.tint };
      }
    }
  }
  /** One step of whatever they are doing. False when it is over. */
  busy(p, dt) {
    const a = p.act;
    if (a.prop?.fly) {
      this.leave(p);
      p.hop = 0.001;
      return false;
    }
    if (a.type === 'jog') {
      if ((a.t -= dt) <= 0) {
        p.act = null;
        return false;
      }
      const was = p.yaw;
      this.steer(p, dt * 2);
      p.t += p.way * 2.9 * dt;
      this.place(p);
      p.yaw = turnTo(was, p.th, dt * 5);
      go(p, 'jog', dt * 2.9);
      return true;
    }
    if (a.type === 'cross') {
      const set = () => {
          p.x = a.side ? a.from[0] + a.dir * a.at : a.from[0] + a.off;
          p.s = a.side ? a.from[1] + a.off : a.from[1] + a.dir * a.at;
        },
        walk = v => {
          a.at += v * dt;
          go(p, v > 3.4 ? 'sprint' : v > 1.8 ? 'jog' : p.walk || 'walk', v * dt);
        },
        yaw = a.side ? (a.dir * Math.PI) / 2 : a.dir > 0 ? 0 : Math.PI;
      p.yaw = turnTo(p.yaw, yaw, dt * 6);
      if (a.phase === 'go') {
        // comes to the kerb, waits for the lights there
        const x0 = p.x,
          s0 = p.s;
        if (a.at < a.kerb) walk(1.4);
        set();
        const d = Math.hypot(p.x - x0, p.s - s0),
          v = 2.4 * dt;
        if (d > v) {
          p.x = x0 + ((p.x - x0) / d) * v;
          p.s = s0 + ((p.s - s0) / d) * v;
          return true;
        }
        if (a.at < a.kerb) return true;
        stay(p, p.tint < 0.3 ? 'text' : p.tint < 0.75 ? 'wait' : 'look', dt);
        const need = a.wide / a.fast + 0.4;
        if (this.light(a.i, a.j, a.side, this.time) === 'red' && this.light(a.i, a.j, a.side, this.time + need) === 'red') {
          a.phase = 'over';
          p.cross = { i: a.i, j: a.j, north: a.side };
        } else if ((a.late -= dt) <= 0) this.leave(p);
        return true;
      }
      walk(p.cross ? a.fast : 1.4);
      set();
      if (p.cross && a.at > a.kerb + a.wide) p.cross = null;
      if (a.at >= a.long) {
        p.loop = a.loop;
        p.t = a.T;
        p.way = this.R() < 0.5 ? 1 : -1;
        p.act = null;
        p.cross = null;
        p.side = p.lane = a.off * 0.8;
        p.back = true;
        const [x, s, y] = People.at(p.loop, p.t);
        p.tx = x;
        p.ts = s;
        p.th = y;
      }
      return true;
    }
    if (a.phase === 'go') {
      const dx = a.x - p.x,
        ds = a.s - p.s,
        d = Math.hypot(dx, ds);
      if (d < 0.12) {
        a.phase = 'at';
        p.x = a.x;
        p.s = a.s;
        return true;
      }
      if ((a.late -= dt) <= 0) {
        this.leave(p);
        return false;
      }
      const v = Math.min(1.35, d * 4 + 0.2),
        w = d > 0.5 ? this.around(p, dx / d, ds / d, a.prop) : [dx / d, ds / d];
      this.move(p, w[0] * v * dt, w[1] * v * dt);
      p.yaw = turnTo(p.yaw, Math.atan2(dx, ds), dt * 6);
      go(p, p.walk || 'walk', v * dt);
      return true;
    }
    p.yaw = turnTo(p.yaw, a.yaw, dt * 7);
    if (GOES.has(a.clip)) a.clip = 'idle';
    stay(p, a.clip, dt);
    if ((a.t -= dt) <= 0) {
      this.leave(p);
      return false;
    }
    return true;
  }

  // ---------- run over ----------
  /** Somebody is hit by something that moves at vx, vs. */
  hit(p, { vx, vs, by }) {
    const v = Math.hypot(vx, vs);
    if (p.fall || p.gone || !Number.isFinite(v)) return;
    this.leave(p);
    const R = this.R,
      gore = this.rule === 'gore' && v > MESSY;
    p.fall = {
      phase: 'air',
      t: 0,
      vx: vx * (0.95 + R() * 0.25) + (R() - 0.5) * 2,
      vs: vs * (0.95 + R() * 0.25) + (R() - 0.5) * 2,
      vy: Math.min(8.5, 2.2 + v * 0.24),
      h: 0.1,
      turn: 0,
      spin: (R() < 0.5 ? -1 : 1) * (3 + Math.min(9, v * 0.45)),
      gore,
      bounced: 0,
      hard: v,
    };
    p.dodge = p.hop = 0;
    p.idle = 0;
    p.cross = null;
    p.clip = 'flail';
    p.yaw = Math.atan2(vx, vs);
    this.events.push({ type: 'hit', p, x: p.x, y: p.y, s: p.s, vx, vs, v, gore, by });
  }
  tumble(p, dt) {
    const f = p.fall;
    f.t += dt;
    const foot = Math.max(-1.6, ground(p.x, p.s)),
      tell = type => this.events.push({ type, p, x: p.x, y: foot, s: p.s, vx: f.vx, vs: f.vs, v: f.hard, gore: f.gore });
    if (f.phase === 'air') {
      f.vy -= 9.8 * dt;
      f.h += f.vy * dt;
      const x = p.x,
        s = p.s;
      this.move(p, f.vx * dt, f.vs * dt);
      if (Math.hypot(p.x - x, p.s - s) < Math.hypot(f.vx, f.vs) * dt * 0.5) {
        if (Math.hypot(f.vx, f.vs) > 5) tell('wall');
        f.vx *= -0.25;
        f.vs *= -0.25;
      }
      f.turn += f.spin * dt;
      p.step += dt * 2.4;
      p.clip = 'flail';
      if (f.h <= 0) {
        f.h = 0;
        f.bounced++;
        tell('thud');
        if (f.gore && (f.hard > 17 || f.bounced > 1)) {
          tell('pop');
          p.gone = true;
          p.fall = null;
          return;
        }
        if (f.vy < -2.4 && f.bounced < 4) {
          f.vy *= -0.42;
          f.vx *= 0.6;
          f.vs *= 0.6;
          f.spin *= 0.6;
        } else {
          f.phase = 'down';
          f.t = 0;
          f.lie = Math.cos(f.turn) >= 0 && Math.sin(f.turn) < 0 ? -Math.PI / 2 : Math.PI / 2;
        }
      }
    } else if (f.phase === 'down') {
      const k = Math.exp(-dt * 5);
      f.vx *= k;
      f.vs *= k;
      this.move(p, f.vx * dt, f.vs * dt);
      f.turn += Math.atan2(Math.sin(f.lie - f.turn), Math.cos(f.lie - f.turn)) * Math.min(1, dt * 14);
      if (f.gore && f.t > 1.1) {
        tell('pop');
        p.gone = true;
        p.fall = null;
        return;
      }
      if (f.t > 2.4) {
        f.phase = 'up';
        f.t = 0;
        f.turn = f.lie;
      }
    } else {
      stay(p, 'idle', dt);
      f.turn = f.lie * (1 - clamp(f.t / 0.7));
      if (f.t > 0.7) {
        p.fall = null;
        p.y = Math.max(0, foot);
        p.act = { type: 'angry', phase: 'at', x: p.x, s: p.s, yaw: p.yaw + Math.PI, clip: 'fist', t: 4 };
        return;
      }
    }
    p.y = foot + f.h;
  }
  move(p, dx, ds) {
    if (!inside(this.city, p.x + dx, p.s, 0.25)) p.x += dx;
    if (!inside(this.city, p.x, p.s + ds, 0.25)) p.s += ds;
  }
}
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * clamp(k);
