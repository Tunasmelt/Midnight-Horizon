// Breaking cars on the expressway, and what every crash has in common: panels that come off, wrecks that go up, the player's fresh car.
import { G, clamp, ROAD } from './core.js';
import { extras } from './purse.js';
import { Bits } from './city/bits.js';
import { Flock } from './city/flock.js';
import { Birds } from './city/birds.js';
import { tumble, throwUp, whole, newHurt, blow, toughness, smoke, gone, limp, fuse, shock, SOFT, FRAIL, ownBlow, gather, bash, BASH } from './city/wreck.js';
/** Seconds between a wreck and the fresh car. */
export const FRESH = 2.8;
const R = Math.random;
export const tough = T => toughness(T.ln > 9 ? 6 : T.ln > 6 ? 3.2 : 1.4);

/** Panels that have just come loose from a car fly off. c keeps what it has lost. */
export function shed(bits, c, { x, y = 0, s, yaw, len, wid, col, vx = 0, vs = 0 }, h) {
  const now = gone(h),
    had = c.lost || [];
  for (const n of now)
    if (!had.includes(n)) {
      const a = (n === 'tail' ? -0.47 : n === 'nose' ? 0.47 : 0.3) * len;
      bits.panel(n, x + Math.sin(yaw) * a, y + (n === 'bonnet' ? 1 : 0.5), s + Math.cos(yaw) * a, { vx, vs, col, wide: wid, yaw });
    }
  c.lost = now;
}
/** Smoke, steam and fire of one car. */
export function fume(bits, dt, x, y, s, yaw, len, h, v) {
  const kind = smoke(h);
  if (!kind) return;
  const f = len * 0.34,
    n = (kind === 'fire' ? 13 : kind === 'dark' ? 15 : 9) * (bits.few || 1);
  if (R() > dt * n) return;
  const o = { vx: Math.sin(yaw) * v * 0.45, vs: Math.cos(yaw) * v * 0.45, k: len > 7 ? 1.6 : 1 };
  x += Math.sin(yaw) * f;
  s += Math.cos(yaw) * f;
  bits.puff(kind === 'steam' ? 'steam' : 'dark', x, y + 0.95, s, o);
  if (kind === 'fire') bits.puff('fire', x, y + 0.75, s, { ...o, n: 2 });
}

/** Damage on the expressway. Downtown has its own rules in js/city/town.js. */
export class Harm {
  constructor(game) {
    this.g = game;
    this.bits = new Bits(game.traffic.group, () => ROAD.top);
    this.bits.few = game.phone ? 0.5 : 1;
    this.out = 0;
    this.birds = new Birds(game.traffic.group, 24);
    this.flock = new Flock(R);
    this.wait = 6;
  }
  /** What the wrecked player may still do: nothing. */
  get stopped() {
    return this.out > 0;
  }
  clear() {
    this.out = 0;
    this.bits.clear();
    this.flock.list = [];
    this.wait = 6;
  }
  /** Now and then birds sit on the road ahead, and leave in good time. Not in a tunnel, at night or in a storm. */
  flight(dt, p) {
    const f = this.flock,
      w = this.g.sky.w;
    if (f.list.length && (f.s < p.s - 60 || f.s > p.s + 700)) {
      f.list = [];
      this.wait = 25 + R() * 50;
    }
    if (!f.list.length) {
      if ((this.wait -= dt) < 0) {
        this.wait = 9;
        const s = p.s + 330;
        if (G.uNight.value < 0.6 && w.wind < 1.2 && w.rain < 0.5 && !this.g.route.inTunnel(s))
          f.land(ROAD.med + 2 + R() * (ROAD.half - ROAD.med - 4), s, 7 + Math.floor(R() * 9));
      }
      return;
    }
    f.scare = 14 + Math.abs(p.v) * 1.7;
    f.step(dt, [{ x: p.lat, s: p.s, v: p.v }]);
  }
  /** One of the player car's own collisions. */
  hear(e) {
    const g = this.g,
      p = g.player,
      D = g.set.damage;
    if (g.town.on || !(e.into > 0) || p.ghost) return;
    const col = p.paintC || p.C.paint || [0.6, 0.45, 0.05],
      full = D !== 'looks';
    if (e.q) this.other(e.q, e.into, e.theirs, 2 * (1 - e.part), true);
    if (this.out || !(e.into > SOFT)) return;
    if (D === 'off') {
      this.scratch(p.lat + (e.on.side * p.wid) / 2, p.s + (e.on.along * p.len) / 2, e.into, p.v);
      return;
    }
    const cost = ownBlow(
      p.hurt,
      { type: e.q ? 'car' : e.type === 'blast' ? 'blast' : 'wall', into: e.into, ...e.on, share: e.q ? 2 * e.part : 1 },
      { tough: toughness(p.C.mass, true) * (p.kit ? extras(p.kit).tough : 1), end: full, hangs: false },
    );
    if (!cost) return;
    p.dent();
    const x = p.lat + (e.on.side * p.wid) / 2,
      s = p.s + (e.on.along * p.len) / 2;
    this.bits.burst('metal', x, 0.5, s, { n: 2 + cost * 14, col, vs: p.v * 0.7 });
    for (let i = 0; i < 5 + cost * 20; i++) this.bits.puff('spark', x, 0.4, s, { vx: (R() - 0.5) * 7, vs: p.v * 0.8 + (R() - 0.5) * 7, vy: 1 + R() * 4 });
    if (cost > 0.08) p.emit('break', { kind: 'metal', f: clamp(cost * 3) });
    if (full) shed(this.bits, p, { x: p.lat, s: p.s, yaw: p.yaw, len: p.len, wid: p.wid, col, vs: p.v * 0.8 }, p.hurt);
    if (p.hurt.dead) {
      this.out = FRESH;
      this.bits.boom(p.lat, 0, p.s, col);
      this.blast(p.lat, p.s, null);
      p.emit('break', { kind: 'boom', f: 1 });
      g.trauma = 1;
      g.ui.toast('Wrecked', FRESH, 'A fresh car is on its way');
    }
  }
  /** A blow that leaves nothing behind still throws sparks. */
  scratch(x, s, into, v) {
    for (let i = 0; i < 3 + into * 0.9; i++) this.bits.puff('spark', x, 0.45, s, { vx: (R() - 0.5) * 7, vs: v * 0.8 + (R() - 0.5) * 7, vy: 1 + R() * 3.5 });
  }
  other(c, into, on, share, byMe) {
    const D = this.g.set.damage,
      p = this.g.player;
    if (!(into > SOFT) || !c.T) return;
    if (D === 'off') {
      if (!c.hurt?.dead) c.hurt = whole();
      if (c.T.ln < 7) throwUp(c, into, on.side * -1);
      this.scratch(c.x + (on.side * c.T.wd) / 2, c.s + (on.along * c.T.ln) / 2, into, c.v);
      return;
    }
    const had = c.hurt?.dead;
    c.hurt ??= newHurt();
    const cost = blow(c.hurt, { into, ...on, share }, { tough: tough(c.T) * (byMe ? FRAIL : 1), end: D !== 'looks' });
    if (!cost) return;
    const end = byMe && !had && D !== 'looks' ? bash(c.hurt, into, this.time || 0) : '';
    if (c.T.ln < 7) throwUp(c, into, on.side * -1);
    const x = c.x + (on.side * c.T.wd) / 2,
      s = c.s + (on.along * c.T.ln) / 2;
    this.bits.burst('metal', x, 0.5, s, { n: 2 + cost * 12, col: c.col, vs: c.v * 0.7 });
    if (cost > 0.16) this.bits.burst('glass', x, 1, s, { n: 9, vs: c.v * 0.7 });
    if (D !== 'looks') shed(this.bits, c, { x: c.x, s: c.s, yaw: c.yaw || 0, len: c.T.ln, wid: c.T.wd, col: c.col, vs: c.v * 0.8 }, c.hurt);
    if (c.hurt.dead && !had) {
      c.fuse = end ? BASH.fuse : fuse(c.seed * 97);
      c.hazard = false;
      if (Math.abs(c.s - p.s) < 90) p.emit('break', { kind: 'wreck', f: 0.8, at: [c.x - p.lat, c.s - p.s] });
      if (byMe) this.g.earn?.('wreck');
    }
  }
  blast(x, s, self) {
    const p = this.g.player;
    for (const b of shock(
      x,
      s,
      this.g.traffic.cars.filter(c => c !== self && c.dir > 0),
    )) {
      const c = b.q;
      c.vx = (c.vx || 0) + b.vx;
      c.v = Math.max(0, c.v + b.vs);
      c.hit = 0.9;
      this.other(c, b.into, b.on, 0.8);
    }
    if (self)
      for (const b of shock(x, s, [{ x: p.lat, s: p.s, yaw: p.yaw }])) {
        p.vx += b.vx * 0.7;
        this.hear({ type: 'blast', into: b.into * 0.8, on: b.on });
        this.g.trauma = Math.max(this.g.trauma || 0, b.k);
      }
  }
  step(dt) {
    if (this.g.town.on) return;
    const g = this.g,
      p = g.player;
    this.time = (this.time || 0) + dt;
    gather(p.hurt, dt);
    if (this.out > 0) {
      p.v *= Math.exp(-dt * 1.6);
      p.set = p.v;
      if ((this.out -= dt) <= 0) {
        this.out = 0;
        p.mend();
        g.recover();
      }
    }
    // Cars that were thrown into others hurt those too.
    for (const { a, b, into, on, theirs, part } of g.traffic.crashes?.splice(0) || []) {
      this.other(a, into, on, 2 * part);
      this.other(b, into, theirs, 2 * (1 - part));
    }
    for (const c of g.traffic.cars) {
      if (c.up !== undefined) tumble(c, dt);
      if (!c.hurt?.dead || c.burst) continue;
      c.fuse ??= fuse(c.seed * 97);
      if ((c.fuse -= dt) <= 0) {
        c.burst = true;
        if (Math.abs(c.s - p.s) < 260) {
          this.bits.boom(c.x, 0, c.s, c.col);
          p.emit('break', { kind: 'boom', f: clamp(1.1 - Math.abs(c.s - p.s) / 160, 0.1, 1), at: [c.x - p.lat, c.s - p.s] });
        }
        this.blast(c.x, c.s, c);
      }
    }
  }
  frame(dt) {
    if (this.g.town.on) {
      this.bits.m.visible = this.bits.p.visible = this.birds.m.visible = false;
      return;
    }
    const p = this.g.player,
      B = this.bits;
    if (dt > 0) {
      fume(B, dt, p.lat, 0, p.s, p.yaw, p.len, p.hurt, p.v);
      for (const c of this.g.traffic.cars)
        if (c.hurt && Math.abs(c.s - p.s) < 160) fume(B, dt, c.x, c.hop || 0, c.s, c.yaw || 0, c.T.ln, c.hurt, c.hurt.dead ? 0 : c.v);
      B.step(dt);
      this.flight(dt, p);
    }
    B.draw(p.s);
    this.birds.draw([this.flock], p.s, ROAD.top);
  }
}
export { limp };
