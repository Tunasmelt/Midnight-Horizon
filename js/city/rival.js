// A rival: finds its way along the streets to its next gate and drives there, a little better or worse than the others.
import { tumble } from './wreck.js';
import { touch } from './bump.js';
import { BLOCK, half, junction, way, ground, neighbours } from './map.js';
import { HILLS, ROADWAY, along, line, onHills, onRoad } from './hills.js';
const EDGE = 2.4,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Rival {
  constructor({ id, name, T, col, skill = 0.9, at }) {
    Object.assign(this, {
      id,
      name,
      T,
      col,
      skill,
      dir: 1,
      keep: true,
      rival: true,
      v: 0,
      y: 0,
      tip: 0,
      hit: 0,
      vx: 0,
      vs: 0,
      a: 0,
      brake: 0,
      blink: 0,
      seed: skill,
      path: [],
      side: (((skill * 37) % 1) - 0.5) * 3,
      stuck: 0,
    });
    this.x = at.x;
    this.s = at.s;
    this.yaw = at.yaw;
  }
  get len() {
    return this.T.ln;
  }
  get wid() {
    return this.T.wd;
  }
  plan(goal) {
    const from = junction(this.x + Math.sin(this.yaw) * 30, this.s + Math.cos(this.yaw) * 30),
      to = junction(goal.x, goal.s);
    this.goal = goal;
    const start = neighbours(from).length ? from : junction(this.x, this.s),
      grid = (a, b) => (way(a, b) || [b]).map(([i, j]) => ({ x: i * BLOCK, s: j * BLOCK, i, j }));
    const here = onHills(this.x),
      there = onHills(goal.x);
    if (!here && !there) {
      this.path = grid(start, to);
      return;
    }
    // The road over the hills hangs between two streets: take the end that is nearer to both.
    const { length } = line(),
      climb = d => ({ ...along(d), to: d, hill: true }),
      at = here ? onRoad(this.x, this.s).d : 0,
      goes = there ? onRoad(goal.x, goal.s).d : 0;
    if (here && there) {
      this.path = [climb(goes)];
      return;
    }
    const [i, j] = here ? to : start,
      ends = HILLS.streets.map((k, n) => ({ k, d: n * length, cost: Math.abs((here ? at : goes) - n * length) + (i + Math.abs(j - k)) * BLOCK })),
      end = ends[0].cost < ends[1].cost ? ends[0] : ends[1];
    this.path = here ? [climb(end.d), ...grid([0, end.k], to)] : [...grid(start, [0, end.k]), climb(goes)];
  }
  step(dt, goal, cars, going) {
    // Wrecked: it lies there for a moment, then goes on in a fresh car.
    if (this.hurt?.dead) {
      tumble(this, dt);
      this.v = 0;
      this.out = (this.out ?? 3) - dt;
      const k = Math.exp(-dt * 2);
      this.x += this.vx * dt;
      this.s += this.vs * dt;
      this.vx *= k;
      this.vs *= k;
      this.hit = 0;
      this.move(dt);
      if (this.out <= 0 && !this.police) {
        this.out = undefined;
        this.hurt = null;
        this.up = undefined;
        this.hop = this.over = 0;
        this.yaw = this.path[0] ? Math.atan2(this.path[0].x - this.x, this.path[0].s - this.s) : this.yaw;
        this.goal = null;
      }
      return;
    }
    if (this.up !== undefined) tumble(this, dt);
    // Nose against something: back out first, wheels turned.
    if (this.backing > 0 && !(this.hit > 0)) {
      this.backing -= dt;
      this.stuck += dt * 0.4;
      this.v = Math.max(-4.5, this.v - 6 * dt);
      this.yaw += this.swing * 0.55 * dt;
      this.brake = 0;
      this.move(dt);
      if (this.backing <= 0) this.v = 0;
      return;
    }
    // Held up for three seconds, by a wall or by a car that keeps touching it: carry on from the next junction.
    if (going && goal) {
      this.stuck = this.v < 1.2 || this.hit > 0 ? this.stuck + dt : 0;
      if (!this.stuck) this.again = 3;
      // While somebody looks he keeps trying to get free by himself: a car that vanishes is no car.
      if (this.seen && this.stuck > this.again) {
        this.again = this.stuck + 2.6;
        this.tried = null;
      }
      if (this.stuck > 1.1 && !this.tried && !(this.hit > 0)) {
        this.tried = [this.x, this.s];
        this.backing = 1.2;
        this.swing = this.seed * 97 - Math.floor(this.seed * 97) < 0.5 ? -1 : 1;
      }
      // Once for each place: when that does not help, nothing but a fresh start does.
      if (this.tried && Math.hypot(this.x - this.tried[0], this.s - this.tried[1]) > 14) this.tried = null;
      if (this.stuck > (this.seen ? 14 : 3)) {
        this.tried = null;
        if (this.goal !== goal || !this.path.length) this.plan(goal);
        const [first, q] = this.path,
          far = first.hill ? onRoad(this.x, this.s).d : 0,
          p = first.hill ? along(far + Math.sign(first.to - far) * 9) : first;
        this.stuck = this.hit = 0;
        this.x = p.x;
        this.s = p.s;
        if (first.hill) this.yaw = p.yaw + (first.to < far ? Math.PI : 0);
        else if (q) {
          this.yaw = Math.atan2(q.x - p.x, q.s - p.s);
          this.path.shift();
        } else this.goal = null;
      }
    }
    if (this.hit > 0) {
      this.hit -= dt;
      this.x += this.vx * dt;
      this.s += this.vs * dt;
      const k = Math.exp(-dt * 2.2);
      this.vx *= k;
      this.vs *= k;
      this.yaw += (this.turning || 0) * dt;
      this.v = Math.max(0, this.vx * Math.sin(this.yaw) + this.vs * Math.cos(this.yaw));
      this.y = Math.max(0, ground(this.x, this.s));
      return;
    }
    if (!going || !goal) {
      this.v = Math.max(0, this.v - 7 * dt);
      this.move(dt);
      this.brake = 1;
      return;
    }
    if (this.goal !== goal) this.plan(goal);
    // Drop the junctions already reached.
    while (this.path.length > 1 && Math.hypot(this.path[0].x - this.x, this.path[0].s - this.s) < 14) this.path.shift();
    if (this.path.length > 1 && !this.path[0].hill) {
      const [a, b] = this.path,
        ab = [b.x - a.x, b.s - a.s],
        l = Math.hypot(...ab),
        t = ((this.x - a.x) * ab[0] + (this.s - a.s) * ab[1]) / l;
      const off = Math.abs((this.x - a.x) * ab[1] - (this.s - a.s) * ab[0]) / l;
      if (t > 6 && off < 8) this.path.shift();
    }
    const p = this.path[0],
      q = this.path[1],
      dx = p.x - this.x,
      ds = p.s - this.s,
      d = Math.hypot(dx, ds);
    // Aim at a point on the right half of the street, further ahead when fast.
    const lookAt = 9 + this.v * 0.55,
      u = [dx / (d || 1), ds / (d || 1)];
    let tx,
      ts,
      bends = 1e9;
    if (p.hill) {
      // Along the winding road, as far ahead as he looks.
      const now = onRoad(this.x, this.s).d,
        go = Math.sign(p.to - now) || 1,
        a = along(now + go * Math.min(lookAt, Math.abs(p.to - now) + 2)),
        c = Math.abs(angle(along(now + go * 34).yaw - along(now + go * 8).yaw)) / 26;
      tx = a.x;
      ts = a.s;
      u[0] = Math.sin(a.yaw) * go;
      u[1] = Math.cos(a.yaw) * go;
      bends = Math.sqrt((7.5 * this.skill) / Math.max(c, 1e-4));
    } else if (d > lookAt || !q) {
      const north = Math.abs(ds) >= Math.abs(dx); // along the middle of the street, not straight at the junction
      tx = north ? p.x : this.x + Math.sign(dx) * Math.min(lookAt, Math.abs(dx));
      ts = north ? this.s + Math.sign(ds) * Math.min(lookAt, Math.abs(ds)) : p.s;
      u[0] = north ? 0 : Math.sign(dx);
      u[1] = north ? Math.sign(ds) : 0;
    } else {
      const e = Math.hypot(q.x - p.x, q.s - p.s) || 1;
      tx = p.x + ((q.x - p.x) / e) * (lookAt - d);
      ts = p.s + ((q.s - p.s) / e) * (lookAt - d);
    }
    let lane = this.side; // round slower cars
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)];
    let slow = 1e9;
    for (const c of cars) {
      if (c === this) continue;
      const cx = c.x - this.x,
        cs = c.s - this.s,
        along = cx * f[0] + cs * f[1];
      if (along < 1 || along > 8 + this.v * 1.1) continue;
      const side = cx * f[1] - cs * f[0],
        w = ((c.T?.wd ?? c.wid) + this.wid) / 2 + 0.5;
      if (Math.abs(side) > w + 1.6) continue;
      lane += (side > 0 ? -1 : 1) * (w + 1.2 - Math.abs(side)) * clamp(18 / along, 0.4, 1.4);
      if (Math.abs(side) < w && along < 5 + this.v * 0.5) slow = Math.min(slow, Math.max(3, c.v * Math.cos(c.yaw - this.yaw) + along * 0.7));
    }
    const road = p.hill ? ROADWAY : Math.abs(u[0]) > Math.abs(u[1]) ? half(p.j) : half(p.i);
    lane = clamp(lane, -road + 1.6, road - 1.6);
    tx += u[1] * lane;
    ts -= u[0] * lane;
    const turn = angle(Math.atan2(tx - this.x, ts - this.s) - this.yaw),
      rate =
        Math.abs(turn) > 1.3
          ? Math.sign(turn) * 1.7
          : clamp((2 * Math.max(this.v, 3) * Math.sin(turn)) / Math.max(4, Math.hypot(tx - this.x, ts - this.s)), -1.7, 1.7);
    let want = Math.min(27 * this.skill, bends);
    if (q && !p.hill) {
      const bend = Math.abs(angle(Math.atan2(q.x - p.x, q.s - p.s) - Math.atan2(dx, ds)));
      if (bend > 0.4 && d > 1) want = Math.min(want, Math.sqrt(115 * this.skill + 2 * 7.5 * Math.max(0, d - 11)));
    }
    if (Math.abs(turn) > 0.6) want = Math.min(want, Math.abs(turn) > 1.8 ? 5 : 9);
    want = Math.min(want, slow);
    const a = clamp((want - this.v) * 2.2, -9, 5.4 * this.skill * (1 - (this.v / 34) ** 2));
    this.a = a;
    this.v = Math.max(0, this.v + a * dt);
    this.brake = a < -1.2 ? 1 : 0;
    this.yaw += rate * dt;
    this.move(dt);
  }
  move(dt) {
    this.x += Math.sin(this.yaw) * this.v * dt;
    this.s += Math.cos(this.yaw) * this.v * dt;
    if (this.x < -10) {
      // On the hills the barriers and the walls of the tunnels hold him.
      const r = onRoad(this.x, this.s);
      if (r.off > 6.6) {
        const p = along(r.d),
          k = 6.6 / r.off;
        this.x = p.x + (this.x - p.x) * k;
        this.s = p.s + (this.s - p.s) * k;
        this.v *= 1 - 1.2 * dt;
      }
      this.climbing = true;
      this.level(dt);
      return;
    }
    if (this.climbing) {
      this.climbing = false;
      this.tip = 0;
    }
    // Never further from the middle of a street than its houses: slides along them instead.
    const cx = Math.round(this.x / BLOCK) * BLOCK,
      cs = Math.round(this.s / BLOCK) * BLOCK,
      wx = half(cx / BLOCK) + EDGE,
      ws = half(cs / BLOCK) + EDGE,
      ex = Math.abs(this.x - cx) - wx,
      es = Math.abs(this.s - cs) - ws;
    if (ex > 0 && es > 0) {
      if (ex < es) this.x = cx + Math.sign(this.x - cx) * wx;
      else this.s = cs + Math.sign(this.s - cs) * ws;
      this.v *= 1 - 1.2 * dt;
    }
    this.y = Math.max(0, ground(this.x, this.s));
  }
  /** Stands as steep as the road. */
  level(dt) {
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.y = Math.max(0, ground(this.x, this.s));
    const up = Math.atan2(ground(this.x + f[0] * 1.4, this.s + f[1] * 1.4) - ground(this.x - f[0] * 1.4, this.s - f[1] * 1.4), 2.8);
    this.tip += (clamp(up, -0.4, 0.4) - this.tip) * Math.min(1, dt * 10);
  }
}
const box = c => ({ x: c.x, s: c.s, yaw: c.yaw, len: c.T.ln, wid: c.T.wd }),
  heavy = c => (c.T.ln > 9 ? 6 : c.T.ln > 6 ? 3.2 : 1.4);
/** Rivals and traffic cars are solid for each other: both are moved apart, and a blow slows one and pushes the other. Gives back the blows. */
export function clash(rivals, cars) {
  const blows = [];
  for (const r of rivals)
    for (const q of cars) {
      if (Math.abs(q.x - r.x) > 12 || Math.abs(q.s - r.s) > 12 || r.hop > 1.2 || q.hop > 1.2) continue;
      const c = touch(box(r), box(q));
      if (!c) continue;
      const part = heavy(q) / (heavy(q) + heavy(r)),
        move = (o, k) => {
          if (o.road && !o.parked && !(o.hit > 0) && !o.hurt?.dead) {
            o.ox += c.nx * k;
            o.os += c.ns * k;
          }
          o.x += c.nx * k;
          o.s += c.ns * k;
        };
      move(r, c.deep * part);
      move(q, -c.deep * (1 - part));
      const speed = o => (o.hit > 0 || o.hurt?.dead ? [o.vx, o.vs] : [o.v * Math.sin(o.yaw), o.v * Math.cos(o.yaw)]),
        a = speed(r),
        b = speed(q),
        into = -((a[0] - b[0]) * c.nx + (a[1] - b[1]) * c.ns);
      if (into <= 0) continue;
      const push = into * 1.15;
      a[0] += c.nx * push * part;
      a[1] += c.ns * push * part;
      if (r.hit > 0 || r.hurt?.dead) [r.vx, r.vs] = a;
      else r.v = Math.max(0, a[0] * Math.sin(r.yaw) + a[1] * Math.cos(r.yaw));
      if (into > 1.5) {
        q.vx = b[0] - c.nx * push * (1 - part);
        q.vs = b[1] - c.ns * push * (1 - part);
        q.hit = Math.max(q.hit || 0, 0.5);
        q.turning = clamp(((r.x - q.x) * -c.ns + (r.s - q.s) * c.nx) * into * 0.05, -2, 2);
        q.blink = 0;
      }
      blows.push({ r, q, into, nx: c.nx, ns: c.ns });
    }
  return blows;
}
/** All cars of one kind among themselves, for instance the rivals of a race: solid, each pair once. */
export function among(list) {
  const blows = [];
  for (let i = 0; i < list.length; i++) blows.push(...clash([list[i]], list.slice(i + 1)));
  return blows;
}
export const RIVALS = [
  ['Marlowe', 0.97, [0.62, 0.32, 0.05]],
  ['Ines', 0.93, [0.03, 0.2, 0.5]],
  ['Otto', 0.88, [0.5, 0.02, 0.05]],
  ['Priya', 0.9, [0.05, 0.3, 0.16]],
  ['Dex', 0.84, [0.7, 0.68, 0.6]],
];
