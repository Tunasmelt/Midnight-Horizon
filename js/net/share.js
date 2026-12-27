// What friends in a room share besides their own car: the traffic and police around them, dents, and what lies broken in the street.
// Every traffic car is driven by one player's game, its keeper. The others are told where it is. Pure numbers.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  angle = a => Math.atan2(Math.sin(a), Math.cos(a)),
  int = (v, k) => Math.round(v * k),
  num = Number.isFinite;
/** How far from a friend a car still matters to them, how many are told at once, and how often. */
export const REACH = 200,
  MANY = 18,
  BEAT = 110,
  GONE = 900,
  LAG = 230;
const mix = c => c.reduce((a, v) => a * 64 + Math.round(clamp(v, 0, 1) ** 0.5 * 63), 0),
  unmix = n => [(n >> 12) & 63, (n >> 6) & 63, n & 63].map(v => (v / 63) ** 2);
const wound = h => (h ? [...h.at.map(v => int(clamp(v, 0, 1), 99)), int(clamp(h.all, 0, 1), 99) + (h.dead ? 100 : 0)] : []);
const heal = a => {
  if (a.length !== 5 || !a.every(num)) return null;
  return { at: a.slice(0, 4).map(v => clamp(v / 99, 0, 1)), all: a[4] >= 100 ? 1 : clamp(a[4] / 99, 0, 1), dead: a[4] >= 100 };
};

/** The cars a friend should know about. cars: this player's own; types: the list of traffic models, the same for all. */
export function packCars(cars, friend, types, t, clock) {
  const near = [];
  for (const c of cars) {
    if (c.away) continue;
    const d = Math.hypot(c.x - friend.x, c.s - friend.s);
    if (d < REACH) near.push([d, c]);
  }
  near.sort((a, b) => a[0] - b[0]);
  return [
    't',
    Math.round(t),
    int(clock, 100),
    ...near.slice(0, MANY).map(([, c]) => {
      const flags = (c.brake > 0.5 ? 1 : 0) | (c.blink < 0 ? 2 : c.blink > 0 ? 4 : 0) | (c.hazard ? 8 : 0) | (c.lights ? 16 : 0) | (c.parked ? 32 : 0),
        v = c.hit > 0 || c.hurt?.dead ? 0 : c.v;
      const row = [c.n ?? c.id, types.findIndex(T => T.id === c.T.id), int(c.x, 20), int(c.s, 20), int(angle(c.yaw), 200), int(v, 10), flags, mix(c.col)];
      if (c.hurt || c.over) row.push(int(c.hop || 0, 20), int(c.over || 0, 50), ...wound(c.hurt));
      return row;
    }),
  ];
}
const FIELDS = [
  [0, 1e9],
  [0, 60],
  [-4000, 26000],
  [-4000, 26000],
  [-700, 700],
  [0, 600],
  [0, 63],
  [0, 262143],
];

/** One friend's traffic as seen here. */
export class Told {
  constructor(from, types) {
    this.from = from;
    this.types = types;
    this.cars = new Map();
    this.late = null;
    this.clock = null;
  }
  /** m comes from packCars on the friend's computer. False when it makes no sense. */
  hear(m, now) {
    if (!Array.isArray(m) || m[0] !== 't' || !num(m[1]) || !num(m[2]) || m.length > MANY + 3) return false;
    const rows = m.slice(3);
    for (const r of rows)
      if (!Array.isArray(r) || ![8, 10, 15].includes(r.length) || !r.every(num) || FIELDS.some(([a, b], i) => r[i] < a || r[i] > b) || !this.types[r[1]])
        return false;
    const off = now - m[1];
    this.late = this.late === null || Math.abs(off - this.late) > 5000 ? off : Math.min(off, this.late + 0.6);
    if (this.last > m[1] && this.last - m[1] < 3000) return true;
    this.last = m[1];
    this.clock = m[2] / 100;
    for (const r of rows) {
      let c = this.cars.get(r[0]);
      const p = { t: m[1], x: r[2] / 20, s: r[3] / 20, yaw: r[4] / 200, v: r[5] / 10 };
      if (!c)
        this.cars.set(
          r[0],
          (c = {
            n: r[0],
            from: this.from,
            away: true,
            keep: true,
            dir: 1,
            list: [],
            a: 0,
            y: 0,
            tip: 0,
            hit: 0,
            vx: 0,
            vs: 0,
            hop: 0,
            over: 0,
            seed: (r[0] * 0.618) % 1,
            x: p.x,
            s: p.s,
            yaw: p.yaw,
            v: p.v,
          }),
        );
      c.T = this.types[r[1]];
      c.brake = r[6] & 1;
      c.blink = r[6] & 2 ? -1 : r[6] & 4 ? 1 : 0;
      c.hazard = !!(r[6] & 8);
      c.lights = !!(r[6] & 16);
      c.police = c.T.id === 't_police';
      c.parked = !!(r[6] & 32);
      c.col = unmix(r[7]);
      c.hop = (r[8] || 0) / 20;
      c.over = (r[9] || 0) / 50;
      c.hurt = r.length === 15 ? heal(r.slice(10)) : null;
      c.seen = now;
      const L = c.list,
        last = L.at(-1);
      if (last && Math.hypot(last.x - p.x, last.s - p.s) > 12 + (p.t - last.t) * 0.06) L.length = 0;
      L.push(p);
      if (L.length > 8) L.shift();
    }
    const here = new Set(rows.map(r => r[0]));
    for (const [n, c] of this.cars) if (!here.has(n) && now - c.seen > BEAT * 2.5) this.cars.delete(n);
    return true;
  }
  /** Moves them to where they should be drawn now, always in motion. foot: height of the ground. */
  step(dt, now, foot = () => 0) {
    const t = now - this.late - LAG;
    for (const [n, c] of this.cars) {
      if (now - c.seen > GONE) {
        this.cars.delete(n);
        continue;
      }
      const L = c.list;
      while (L.length > 2 && L[1].t <= t) L.shift();
      const a = L[0],
        b = L[1] || a,
        k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1.6) : 0,
        x = a.x + (b.x - a.x) * k,
        s = a.s + (b.s - a.s) * k,
        yaw = a.yaw + angle(b.yaw - a.yaw) * Math.min(k, 1);
      // A car this player has just hit slides at once, before its keeper has said so, and then finds its true place again.
      if (c.hit > 0) {
        c.hit -= dt;
        c.ox = (c.ox || 0) + c.vx * dt;
        c.os = (c.os || 0) + c.vs * dt;
        const q = Math.exp(-dt * 2.4);
        c.vx *= q;
        c.vs *= q;
      } else if (c.ox || c.os) {
        const q = Math.exp(-dt * 5);
        c.ox *= q;
        c.os *= q;
        if (Math.abs(c.ox) + Math.abs(c.os) < 0.01) c.ox = c.os = 0;
      }
      // A new message never makes a car jump: what is left over melts away.
      if (c.px !== undefined && c.hit <= 0) {
        const ex = c.px - x,
          es = c.ps - s;
        if (Math.hypot(ex, es) > 0.6 && Math.hypot(ex, es) < 7 && !c.fresh) {
          c.ex = ex;
          c.es = es;
        }
      }
      const q = Math.exp(-dt * 7);
      c.ex = (c.ex || 0) * q;
      c.es = (c.es || 0) * q;
      c.px = x + ((b.x - a.x) / Math.max(1, b.t - a.t)) * dt * 1000;
      c.ps = s + ((b.s - a.s) / Math.max(1, b.t - a.t)) * dt * 1000;
      c.x = x + (c.ox || 0) + c.ex;
      c.s = s + (c.os || 0) + c.es;
      c.yaw = yaw;
      c.v = a.v + (b.v - a.v) * Math.min(k, 1);
      c.y = Math.max(0, foot(c.x, c.s));
    }
  }
}

/** Dents of this player's own car, for the friends. */
export const packHurt = (h, t) => ['d', Math.round(t), ...wound(h)];
export const readHurt = m => (Array.isArray(m) && m.length === 7 && m[0] === 'd' && num(m[1]) ? heal(m.slice(2)) : null);
/** Fair shares: friends near each other divide the traffic instead of doubling it. */
export const portion = (want, me, friends) => Math.round(want / (1 + friends.filter(f => Math.hypot(f.x - me.x, f.s - me.s) < 170).length));
/** What a friend may say about broken things: [[number, vx, vs], ...] */
export const okBroken = (list, count) =>
  Array.isArray(list) &&
  list.length <= 60 &&
  list.every(
    q => Array.isArray(q) && q.length === 3 && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < count && q.slice(1).every(v => num(v) && Math.abs(v) < 90),
  );
