// Traffic cars in the city: they keep right, stop at lights, follow each other and turn at junctions. Pure numbers.
import { tumble } from './wreck.js';
import { touch } from './bump.js';
import { tempers, manner, lean, anger } from './temper.js';
import { BLOCK, N, half, lanes, neighbours, open, ground, rng, inside, RIVER } from './map.js';
import { HILLS, along, line, onHills } from './hills.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const CYCLE = 24,
  GREEN = 9.5,
  AMBER = 1.7;
/** The light a driver sees: 'green', 'amber' or 'red'. */
export function light(i, j, north, time) {
  const t = (((time + (i * 7 + j * 5)) % CYCLE) + CYCLE) % CYCLE,
    u = north ? t : (t + CYCLE / 2) % CYCLE;
  return u < GREEN ? 'green' : u < GREEN + AMBER ? 'amber' : 'red';
}
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const offset = (k, lane) => (lanes(k) > 1 ? 2 + lane * 3.2 : 2.9);
const stopAt = k => half(k) + 5.5;

/** One piece of driving: straight along a street, or a turn through a junction. */
export function straight(a, b, lane, off) {
  const north = a[0] === b[0],
    dir = north ? b[1] - a[1] : b[0] - a[0],
    k = north ? a[0] : a[1],
    o = (off ?? offset(k, lane)) * dir;
  const from = north ? half(a[1]) + 5.5 : half(a[0]) + 5.5,
    to = BLOCK - stopAt(north ? b[1] : b[0]);
  const at = t => {
    const r = (from + t) * dir;
    return north ? [a[0] * BLOCK + o, a[1] * BLOCK + r] : [a[0] * BLOCK + r, a[1] * BLOCK - o];
  };
  const yaw = north ? (dir > 0 ? 0 : Math.PI) : (dir * Math.PI) / 2;
  return { kind: 'road', a, b, lane, north, len: to - from, at, yaw: () => yaw };
}
/** The winding road over the hills, driven one way or the other: it leads from one street at the edge of the grid to another. */
function winding(up) {
  const { length } = line(),
    from = 5,
    len = length - from - 14.5,
    [a, b] = up ? HILLS.streets : [...HILLS.streets].reverse(),
    spot = t => along(up ? from + t : length - from - t);
  return {
    kind: 'road',
    hill: true,
    a: [0, a],
    b: [0, b],
    north: false,
    lane: 0,
    len,
    at: t => {
      const p = spot(t),
        o = up ? 2.7 : -2.7;
      return [p.x + Math.cos(p.yaw) * o, p.s - Math.sin(p.yaw) * o];
    },
    yaw: (t = len) => angle(spot(t).yaw + (up ? 0 : Math.PI)),
  };
}
export function bend(from, next) {
  const p = from.at(from.len),
    q = next.at(0),
    y0 = from.yaw(),
    y1 = next.yaw(0),
    turn = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0));
  if (Math.abs(turn) < 0.1) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return { kind: 'junction', b: from.b, turn: 0, len, at: t => [p[0] + ((q[0] - p[0]) * t) / len, p[1] + ((q[1] - p[1]) * t) / len], yaw: () => y0 };
  }
  const c = Math.abs(Math.cos(y0)) > 0.5 ? [p[0], q[1]] : [q[0], p[1]],
    n = 12,
    at = u => [0, 1].map(e => (1 - u) ** 2 * p[e] + 2 * u * (1 - u) * c[e] + u * u * q[e]);
  let len = 0;
  for (let i = 0; i < n; i++) {
    const a = at(i / n),
      b = at((i + 1) / n);
    len += Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  return {
    kind: 'junction',
    b: from.b,
    turn,
    len,
    at: t => at(clamp(t / len)),
    yaw: t => {
      const u = clamp(t / len),
        x = 2 * (1 - u) * (c[0] - p[0]) + 2 * u * (q[0] - c[0]),
        s = 2 * (1 - u) * (c[1] - p[1]) + 2 * u * (q[1] - c[1]);
      return Math.atan2(x, s);
    },
  };
}

export class Streets {
  /** types: [{ id, w, wd, ln }] as in js/traffic.js. */
  constructor(types, seed = 3) {
    this.types = types;
    this.R = rng(seed);
    this.cars = [];
    this.time = 0;
    this.count = 0;
    this.crashes = [];
    this.city = null;
    this.moody = false;
    this.hills = false;
    /** Bus stops, and what happened at them since the last look. */
    this.stops = null;
    this.calls = [];
  }
  pick() {
    let t = this.R() * this.types.reduce((a, x) => a + x.w, 0);
    for (const x of this.types) if ((t -= x.w) < 0) return x;
    return this.types[0];
  }
  next(road, bus = false) {
    const { a, b } = road;
    if (this.hills && !b[0] && !road.hill && HILLS.streets.includes(b[1]) && this.R() < 0.34) return winding(b[1] === HILLS.streets[0]);
    const list = neighbours(b).filter(n => road.hill || !(n[0] === a[0] && n[1] === a[1])),
      to = list.length ? list[Math.floor(this.R() * list.length)] : a;
    const k = b[0] === to[0] ? b[0] : b[1];
    return straight(b, to, bus ? lanes(k) - 1 : Math.floor(this.R() * lanes(k)));
  }
  make(a, b, t, o = {}) {
    const k = a[0] === b[0] ? a[0] : a[1],
      T = o.T || this.pick(),
      bus = T.id === 't_bus',
      road = straight(a, b, o.lane ?? (bus ? lanes(k) - 1 : Math.floor(this.R() * lanes(k))));
    const c = {
      T,
      id: ++this.count,
      dir: 1,
      road,
      t: clamp(t, 0, road.len),
      v: 8,
      top: 9.5 + this.R() * 4,
      ox: 0,
      os: 0,
      x: 0,
      s: 0,
      y: 0,
      tip: 0,
      yaw: 0,
      vx: 0,
      vs: 0,
      spin: 0,
      hit: 0,
      a: 0,
      brake: 0,
      blink: 0,
      seed: this.R(),
      wait: 0,
      col:
        o.col ||
        [
          [0.75, 0.75, 0.74],
          [0.05, 0.05, 0.06],
          [0.32, 0.33, 0.35],
          [0.55, 0.03, 0.03],
          [0.03, 0.09, 0.26],
          [0.6, 0.57, 0.48],
          [0.05, 0.17, 0.13],
          [0.62, 0.32, 0.05],
          [0.13, 0.25, 0.36],
        ][Math.floor(this.R() * 9)],
    };
    c.then = this.next(road, bus);
    this.put(c);
    return c;
  }
  /** Keeps about `want` cars around a spot: none closer than `clear` when they appear, none further than `far`. */
  fill(x, s, want, { clear = 75, far = 230, parked = 0, friends = [], others = [] } = {}) {
    // A car near a friend stays, even when this player has driven off: the friend is looking at it.
    const seen = c => friends.some(f => Math.hypot(c.x - f.x, c.s - f.s) < 165);
    this.others = others;
    this.cars = this.cars.filter(c => c.keep || ((Math.hypot(c.x - x, c.s - s) < far + 25 || seen(c)) && !(c.wait > 14 && Math.hypot(c.x - x, c.s - s) > 60)));
    let moving = 0,
      still = 0;
    for (const c of this.cars) if (!c.keep && Math.hypot(c.x - x, c.s - s) < far + 25) c.parked ? still++ : moving++;
    if (moving > want) {
      const far1 = this.cars
          .filter(c => !c.keep && !c.parked && !(friends.length && seen(c)))
          .sort((a, b) => Math.hypot(b.x - x, b.s - s) - Math.hypot(a.x - x, a.s - s)),
        out = new Set(far1.slice(0, Math.ceil((moving - want) * (want ? 0.34 : 1))));
      this.cars = this.cars.filter(c => !out.has(c));
      moving -= out.size;
    }
    // Up on the hills there is one road, and a few cars on it.
    if (this.hills && onHills(x))
      for (let tries = 0; moving < Math.min(want, 9) && tries < 6; tries++) {
        const c = this.make([0, 2], [0, 3], 0),
          up = this.R() < 0.5;
        c.road = winding(up);
        c.t = this.R() * c.road.len;
        c.then = this.next(c.road);
        this.put(c);
        const d = Math.hypot(c.x - x, c.s - s);
        if (d < clear || d > far || this.crowded(c, 6)) continue;
        this.cars.push(c);
        moving++;
      }
    for (let tries = 0; moving < want && tries < 24; tries++) {
      const a = [Math.floor(this.R() * (N + 1)), Math.floor(this.R() * (N + 1))],
        list = neighbours(a);
      if (!list.length) continue;
      const mx = a[0] * BLOCK,
        ms = a[1] * BLOCK;
      if (Math.hypot(mx - x, ms - s) > far + 40) continue;
      const c = this.make(a, list[Math.floor(this.R() * list.length)], this.R() * 70),
        d = Math.hypot(c.x - x, c.s - s);
      if (d < clear || d > far || this.crowded(c, 3) || friends.some(f => Math.hypot(c.x - f.x, c.s - f.s) < Math.min(60, clear))) continue;
      this.cars.push(c);
      moving++;
    }
    for (let tries = 0; still < parked && tries < 16; tries++) {
      const wide = [0, 5, 8, 10],
        k = wide[Math.floor(this.R() * 4)],
        j = Math.floor(this.R() * N),
        north = this.R() < 0.5,
        side = this.R() < 0.5 ? -1 : 1,
        r = 20 + this.R() * 60;
      if (j === RIVER || !open(north ? k : j, north ? j : k, north)) continue;
      const T = this.pick();
      if (T.wd > 2.1) continue;
      const c = {
        ...this.make([5, 0], [5, 1], 0, { T }),
        parked: true,
        v: 0,
        x: north ? k * BLOCK + side * 7.8 : j * BLOCK + r,
        s: north ? j * BLOCK + r : k * BLOCK + side * 7.8,
        yaw: north ? (side > 0 ? 0 : Math.PI) : side > 0 ? -Math.PI / 2 : Math.PI / 2,
      };
      const d = Math.hypot(c.x - x, c.s - s);
      if (d < clear || d > far || this.crowded(c, 1.2)) continue;
      this.cars.push(c);
      still++;
    }
  }
  crowded(c, room) {
    return [...this.cars, ...(this.others || [])].some(q => q !== c && Math.hypot(q.x - c.x, q.s - c.s) < (q.T.ln + c.T.ln) / 2 + room);
  }
  put(c) {
    const [x, s] = c.road.at(c.t);
    c.x = x + c.ox;
    c.s = s + c.os;
    c.yaw = c.road.yaw(c.t) + c.spin;
    c.y = Math.max(0, ground(c.x, c.s));
    if (c.road.hill) {
      const f = [Math.sin(c.yaw), Math.cos(c.yaw)];
      c.tip = c.x < HILLS.mouth ? Math.atan2(ground(c.x + f[0] * 1.5, c.s + f[1] * 1.5) - ground(c.x - f[0] * 1.5, c.s - f[1] * 1.5), 3) : 0;
    } else if (c.tip) c.tip = 0;
  }

  /** others: anything else on the road, { x, s, yaw, v, len, wid }. */
  step(dt, others = []) {
    this.time += dt;
    this.tick = (this.tick || 0) + 1;
    if (this.moody && this.tick % 12 === 0) tempers(this.cars, dt * 12, this.R);
    const me = this.moody ? others.find(o => o.player) : null;
    for (const c of this.cars) {
      if (c.keep) continue;
      if (c.hop > 0 || c.up !== undefined) tumble(c, dt);
      if (c.hurt?.dead) {
        this.wreck(c, dt);
        continue;
      }
      c.id % 6 === this.tick % 6 && (c.gap = this.ahead(c, others));
      if (c.hit > 0) {
        // knocked: slides on its own, then finds its lane again
        c.hit -= dt;
        this.slide(c, dt);
        const k = Math.exp(-dt * 2.4);
        c.vx *= k;
        c.vs *= k;
        c.spin += (c.turning || 0) * dt;
        c.turning = (c.turning || 0) * Math.exp(-dt * 3);
        if (c.parked) {
          c.yaw += (c.turning || 0) * dt;
          continue;
        }
        const [x, s] = c.road.at(c.t);
        c.ox = c.x - x;
        c.os = c.s - s;
        c.yaw = c.road.yaw(c.t) + c.spin;
        c.v = 0;
        c.y = Math.max(0, ground(c.x, c.s));
        continue;
      }
      if (c.parked) continue;
      if (c.shock > 0) {
        c.shock -= dt;
        c.v = 0;
        c.brake = 1;
        c.hazard = true;
        if (c.shock <= 0) c.hazard = false;
        continue;
      }
      const road = c.road,
        left = road.len - c.t,
        g = c.gap || { d: 1e9, v: 0 };
      if (c.hurry > 0) c.hurry -= dt;
      const how = manner(c);
      if (how.mad && c.mood.road !== road) {
        c.mood.road = road;
        c.mood.dare = this.R() < 0.4 ? road : null;
      }
      let want = c.top * how.top * (c.hurry > 0 ? 1.4 : 1);
      if (road.kind === 'junction' && road.turn) want = 6.2;
      let stop = 1e9;
      if (road.kind === 'road') {
        const sign = light(road.b[0], road.b[1], road.north, this.time);
        if ((sign === 'red' && !(how.mad && c.mood.dare === road)) || (sign === 'amber' && !how.mad && left > (c.v * c.v) / 7)) stop = left;
        if (left < 9 + c.v && stop > left && !this.clear(c)) stop = left;
        // A bus pulls up at its stop, lets people on and off, and goes on.
        const halt = this.stops && c.T.id === 't_bus' && c.served !== road ? this.stops.get(`${road.a}>${road.b}`) : null;
        if (halt && c.t < halt.t + 1.5) {
          const d = halt.t - c.t;
          if (d < 1.4 && c.v < 0.5) {
            if (!c.dwell) this.calls.push({ c, halt });
            c.dwell = (c.dwell || 0) + dt;
            if (c.dwell > 7) {
              c.dwell = 0;
              c.served = road;
            }
          }
          if (c.served !== road) stop = Math.min(stop, Math.max(0, d));
        }
        const turn = Math.sin(c.then.yaw(0) - road.yaw());
        c.blink = left < 32 ? (Math.abs(turn) > 0.5 ? Math.sign(turn) : 0) : 0;
        if (halt && c.served !== road && halt.t - c.t < 26) c.blink = 1;
        if (Math.abs(turn) > 0.5) want = Math.min(want, Math.sqrt(38 + Math.max(0, left) * 4));
        if (road.hill) want = Math.min(want, 5.6 / Math.sqrt(Math.max(0.02, Math.abs(angle(road.yaw(c.t + 24) - road.yaw(c.t + 4))))));
      }
      const close = (d, v) => {
        const s0 = 2.2 + c.v * 1.1 * how.close + (c.v * (c.v - v)) / 5;
        return (Math.max(s0, 1.5) / Math.max(d, 0.4)) ** 2;
      };
      let a = 2.2 * how.push * (1 - (c.v / want) ** 4 - Math.max(g.d < 60 ? close(g.d, g.v) : 0, stop < 50 ? close(stop + 1.2, 0) : 0));
      a = clamp(a, -8, 2.2 * how.push);
      c.a = a;
      c.v = Math.max(0, c.v + a * dt);
      c.brake += ((a < -0.9 || c.v < 0.3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9);
      c.wait = c.v < 0.3 && stop > 5 ? c.wait + dt : 0;
      c.t += c.v * dt;
      if (c.t >= road.len) {
        c.t -= road.len;
        if (road.kind === 'road') {
          c.from = road.yaw();
          c.fromB = road.b;
          c.road = bend(road, c.then);
        } else {
          c.road = c.then;
          c.then = this.next(c.road, c.T.id === 't_bus');
          c.from = undefined;
        }
      }
      const back = Math.min(1, dt * 0.8 * clamp(c.v / 3));
      // Held up behind a wreck for a while: goes round it on the left.
      if (c.pass > 0) c.pass -= c.v * dt;
      else if (c.gap?.dead && c.gap.d < 12 && c.v < 2) {
        if ((c.held = (c.held || 0) + dt) > 3) {
          c.pass = 26;
          c.held = 0;
        }
      } else if (c.v > 2) c.held = 0;
      const to = how.mad ? lean(c, me) : 0,
        wide = c.pass > 0 ? 3.4 : -to,
        y0 = c.road.yaw(c.t);
      c.ox -= (c.ox + Math.cos(y0) * wide) * (wide ? Math.min(1, dt * 1.4) : back);
      c.os -= (c.os - Math.sin(y0) * wide) * (wide ? Math.min(1, dt * 1.4) : back);
      c.spin -= c.spin * back * 1.6;
      this.put(c);
    }
    this.pile();
    if (this.moody) this.apart();
    // Two traffic cars never stand in each other.
    for (let i = this.tick % 3; i < this.cars.length; i += 3)
      for (const b of this.cars) {
        const a = this.cars[i];
        if (a === b || a.keep || b.keep || a.hurt?.dead || b.hurt?.dead) continue;
        const dx = b.x - a.x,
          ds = b.s - a.s,
          d = Math.hypot(dx, ds),
          need = Math.min(a.T.wd, b.T.wd) + 0.3;
        if (d < need && d > 0.01) {
          const p = (need - d) / 2;
          for (const [c, q] of [
            [a, -1],
            [b, 1],
          ])
            if (!c.parked) {
              c.ox += ((q * dx) / d) * p;
              c.os += ((q * ds) / d) * p;
            }
        }
      }
  }
  /** Slides a knocked car, and lets a house stop it. */
  slide(c, dt) {
    c.x += c.vx * dt;
    if (this.city && inside(this.city, c.x, c.s, c.T.wd / 2)) {
      c.x -= c.vx * dt;
      if (Math.abs(c.vx) > 4) this.crashes.push({ a: c, into: Math.abs(c.vx) });
      c.vx *= -0.3;
    }
    c.s += c.vs * dt;
    if (this.city && inside(this.city, c.x, c.s, c.T.wd / 2)) {
      c.s -= c.vs * dt;
      if (Math.abs(c.vs) > 4) this.crashes.push({ a: c, into: Math.abs(c.vs) });
      c.vs *= -0.3;
    }
  }
  /** Finished: it slides to a stop and stays where it is. */
  wreck(c, dt) {
    this.slide(c, dt);
    const k = Math.exp(-dt * (c.hop > 0 ? 0.3 : 2));
    c.vx *= k;
    c.vs *= k;
    c.yaw += (c.turning || 0) * dt;
    c.turning = (c.turning || 0) * k;
    c.v = 0;
    c.a = 0;
    c.brake = 0;
    c.blink = 0;
    c.hazard = false;
    c.hit = 0;
    c.y = Math.max(0, ground(c.x, c.s));
  }
  /** Cars that were thrown into others pass the blow on. What crashed is left in `crashes`. */
  pile() {
    for (const a of this.cars) {
      const fast = Math.hypot(a.vx, a.vs);
      if (!(a.hit > 0 || a.hurt?.dead) || fast < 3 || a.hop > 1.2) continue;
      for (const b of this.cars) {
        if (b === a || Math.abs(b.x - a.x) > 12 || Math.abs(b.s - a.s) > 12) continue;
        const c = touch({ x: a.x, s: a.s, yaw: a.yaw, len: a.T.ln, wid: a.T.wd }, { x: b.x, s: b.s, yaw: b.yaw, len: b.T.ln, wid: b.T.wd });
        if (!c) continue;
        const bx = b.hit > 0 || b.hurt?.dead ? b.vx : b.v * Math.sin(b.yaw),
          bs = b.hit > 0 || b.hurt?.dead ? b.vs : b.v * Math.cos(b.yaw),
          into = -((a.vx - bx) * c.nx + (a.vs - bs) * c.ns);
        a.x += c.nx * c.deep;
        a.s += c.ns * c.deep;
        if (into <= 0) continue;
        const heavy = b.T.ln / (a.T.ln + b.T.ln);
        a.vx += c.nx * into * 1.2 * heavy;
        a.vs += c.ns * into * 1.2 * heavy;
        b.vx = bx - c.nx * into * 1.2 * (1 - heavy);
        b.vs = bs - c.ns * into * 1.2 * (1 - heavy);
        b.hit = 0.7;
        b.turning = ((a.x - b.x) * -c.ns + (a.s - b.s) * c.nx) * into * 0.05;
        if (into > 2) this.crashes.push({ a, b, into, nx: c.nx, ns: c.ns });
      }
    }
  }
  /** Cars that drive as usual never stand inside one another: both give way a little, and the one behind waits. */
  apart() {
    const list = this.cars.filter(c => !c.keep && !(c.hit > 0) && !c.hurt?.dead && !(c.hop > 1.2));
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i],
          b = list[j];
        if ((a.parked && b.parked) || Math.abs(b.x - a.x) > 12 || Math.abs(b.s - a.s) > 12) continue;
        const c = touch({ x: a.x, s: a.s, yaw: a.yaw, len: a.T.ln, wid: a.T.wd }, { x: b.x, s: b.s, yaw: b.yaw, len: b.T.ln, wid: b.T.wd });
        if (!c || c.deep < 0.05) continue;
        const k = Math.min(0.12, c.deep * 0.5);
        for (const [q, way] of [
          [a, 1],
          [b, -1],
        ]) {
          if (q.parked) continue;
          q.ox += c.nx * k * way;
          q.os += c.ns * k * way;
          q.x += c.nx * k * way;
          q.s += c.ns * k * way;
          // Whoever has the other in front of him lets him go first.
          if ((c.nx * Math.sin(q.yaw) + c.ns * Math.cos(q.yaw)) * way < -0.5) q.v = Math.max(0, q.v - 0.6);
        }
      }
  }
  /** May this car enter the junction ahead of it? Not while somebody crosses its path, and turning left gives way. */
  clear(c) {
    const b = c.road.b,
      y = c.road.yaw(),
      mine = angle(c.then.yaw(0) - y),
      x0 = b[0] * BLOCK,
      s0 = b[1] * BLOCK;
    for (const q of this.cars) {
      if (q === c || q.keep || q.parked || q.hurt?.dead || Math.abs(q.x - x0) > 45 || Math.abs(q.s - s0) > 45) continue;
      const from = q.from ?? q.road.yaw(q.road.hill ? undefined : 0),
        facing = Math.cos(from - y);
      if (q.road.kind === 'junction' && q.road.b === q.fromB && q.road.b[0] === b[0] && q.road.b[1] === b[1]) {
        if (facing > 0.5) continue;
        if (facing < -0.5 && !mine && !q.road.turn) continue;
        return false;
      }
      if (mine < -0.5 && q.road.kind === 'road' && q.road.b[0] === b[0] && q.road.b[1] === b[1] && facing < -0.5 && q.v > 2 && q.road.len - q.t < 8 + q.v * 2.2)
        return false;
    }
    return true;
  }
  /** Somebody at x, s sounds the horn: a driver who dawdles right ahead gets a move on, now and then angrily. Nobody runs a red light for it. */
  honk(me) {
    const f = [Math.sin(me.yaw), Math.cos(me.yaw)];
    let c = null,
      least = 32;
    for (const q of this.cars) {
      if (q.parked || q.keep || q.hit > 0 || q.hurt?.dead) continue;
      const dx = q.x - me.x,
        ds = q.s - me.s,
        along = dx * f[0] + ds * f[1];
      if (along > 1 && along < least && Math.abs(dx * f[1] - ds * f[0]) < 2.4 && Math.cos(q.yaw - me.yaw) > 0.5) {
        least = along;
        c = q;
      }
    }
    if (!c || c.hurry > 0) return null;
    c.hurry = 6;
    if (c.shock > 0) c.shock = Math.min(c.shock, 0.5);
    if (this.moody && this.R() < 0.12) anger(c, this.R, 'held');
    return c;
  }
  /** Nobody can tell whether somebody who stands is parked or waiting, except by the light ahead. */
  waits(c) {
    return c.road.kind === 'road' && light(c.road.b[0], c.road.b[1], c.road.north, this.time) !== 'green';
  }
  /** Distance to the first thing in the way, and its speed. */
  ahead(c, others) {
    let d = 1e9,
      v = 0,
      dead = false;
    const f = [Math.sin(c.yaw), Math.cos(c.yaw)];
    const see = (x, s, yaw, qv, len, wid, polite, broken) => {
      const dx = x - c.x,
        ds = s - c.s,
        along = dx * f[0] + ds * f[1];
      if (along < 0.5 || along > 60) return;
      const side = Math.abs(dx * f[1] - ds * f[0]),
        face = Math.cos(yaw - c.yaw),
        across = Math.abs(Math.sin(yaw - c.yaw));
      if (side > (c.T.wd + wid) / 2 + 0.25 + across * len * 0.35) return;
      if (face < -0.6 && !polite) return;
      const g = along - (c.T.ln + len * Math.abs(face) + wid * across) / 2;
      if (g < d) {
        d = Math.max(0.1, g);
        v = Math.max(0, qv * face);
        dead = !!broken;
      }
    };
    for (const q of this.cars)
      if (q !== c && Math.abs(q.x - c.x) < 62 && Math.abs(q.s - c.s) < 62)
        see(q.x, q.s, q.yaw, q.v, q.T.ln, q.T.wd, !!q.hurt?.dead, q.hurt?.dead || q.parked || q.shock > 0);
    const mad = c.mood?.mad > 0;
    for (const q of others)
      if (!(mad && q.folk)) see(q.x, q.s, q.yaw, q.v, q.len, q.wid, true, q.hurt?.dead || (q.player && Math.abs(q.v) < 0.6 && !this.waits(c)));
    return { d, v, dead };
  }
}
