// What makes Downtown feel alive, put together: who is out, tempers one can see and hear, what happens to those who are run over, birds, steam from below.
import { G, damp, rng } from '../core.js';
import { BLOCK, N, RIVER, district, ground, inside, half } from './map.js';
import { People } from './people.js';
import { Flock } from './flock.js';
import { outNow } from './life.js';
import { anger } from './temper.js';
import { light } from './streets.js';
import { Birds } from './birds.js';
const R = Math.random,
  SOUL = 5;

export class Living {
  constructor(town) {
    this.t = town;
    this.souls = [];
    this.folk = [];
    this.umbrellas = 0;
    this.out = 1;
    const foot = (x, s) => Math.max(0, ground(x, s)) + 0.02;
    // Pigeons settle on pavements and squares, never inside a house.
    this.flocks = Array.from({ length: town.g.phone ? 2 : 4 }, (_, i) => {
      const f = new Flock(rng(31 + i), foot);
      f.next = (x, s) => this.perch(x, s, 14, 60) || [x, s];
      return f;
    });
    this.birds = new Birds(town.scene.group, 80);
  }
  /** What holds for people and drivers now. */
  rules() {
    const T = this.t,
      P = T.people;
    P.rule = T.g.set.people || 'gore';
    P.alive = T.streets.moody = true;
    P.light = light;
    P.time = T.streets.time;
  }
  clear() {
    this.rules();
    this.t.people.things.empty();
    this.souls.length = 0;
    this.folk = [];
    for (const f of this.flocks) f.list = [];
    this.t.people.events.length = 0;
  }
  /** A free spot on a pavement between lo and hi metres away. */
  perch(x, s, lo, hi) {
    for (let k = 0; k < 24; k++) {
      const i = Math.floor((x + (R() - 0.5) * hi * 2) / BLOCK),
        j = Math.floor((s + (R() - 0.5) * hi * 2) / BLOCK);
      if (i < 0 || j < 0 || i >= N || j >= N || district(i, j) === 'river') continue;
      const w = People.walk(i, j),
        [a, b] = People.at(w, R() * w.round),
        d = Math.hypot(a - x, b - s);
      if (d > lo && d < hi && !inside(this.t.city, a, b, 0.4)) return [a, b];
    }
    return null;
  }
  /** How many are out now. */
  get share() {
    const w = this.t.g.sky.w,
      o = outNow({ night: G.uNight.value, rain: w.rain, snow: w.snow, wind: w.wind });
    this.umbrellas = o.umbrellas;
    return o.share;
  }
  /** Once for every step of the people, with everything that moves on the streets. */
  step(dt, me, movers) {
    const T = this.t,
      P = T.people,
      cars = T.streets.cars;
    // Drivers brake for whoever is on the road.
    this.folk = P.list.filter(p => p.cross || p.fall).map(p => ({ x: p.x, s: p.s, yaw: 0, v: 0, len: 0.7, wid: 0.7, folk: true }));
    for (const e of P.events.splice(0)) this.happened(e, me);
    for (const c of cars) if (c.mood?.mad > 0) this.fume(c, dt, me);
    for (const f of this.flocks) {
      if (!f.list.length || (!f.up && Math.hypot(f.x - me.x, f.s - me.s) > 120)) {
        const at = this.perch(me.x, me.s, f.list.length ? 50 : 25, 95);
        if (at) f.land(...at, 6 + Math.floor(R() * 12));
      }
      f.scare = 9 + Math.min(14, Math.abs(me.v) * 0.5);
      f.step(dt, movers);
    }
    for (const g of this.souls) g.t += dt;
    if (this.souls[0]?.t > SOUL) this.souls.shift();
  }
  /** Steam from the roof, and the horn. */
  fume(c, dt, me) {
    const T = this.t,
      d = Math.hypot(c.x - me.x, c.s - me.s);
    if (c.mood.new) {
      c.mood.new = false;
      c.honk = 0.2;
    }
    if (d > 90) return;
    if (R() < dt * 7 * T.bits.few)
      for (const q of [-1, 1]) {
        const a = Math.cos(c.yaw) * q,
          b = -Math.sin(c.yaw) * q;
        T.bits.puff('huff', c.x + a * 0.5, (c.T.tall || 1.4) + 0.1, c.s + b * 0.5, {
          vx: a * 1.6 + Math.sin(c.yaw) * c.v * 0.6,
          vs: b * 1.6 + Math.cos(c.yaw) * c.v * 0.6,
          vy: 0.6,
        });
      }
    if ((c.honk = (c.honk ?? 1) - dt) < 0) {
      c.honk = 1.6 + R() * 4.5;
      if (d < 60) this.say('honk', c.x, c.s, me, c.seed);
    }
  }
  say(kind, x, s, me, seed = R()) {
    this.t.g.player.emit('life', { kind, seed, at: [x - me.x, s - me.s] });
  }
  /** Something happened to somebody. */
  happened(e, me) {
    const T = this.t,
      B = T.bits,
      p = T.g.player,
      mine = !!e.by?.player;
    if (e.type === 'hit') {
      this.say('yelp', e.x, e.s, me, e.p.tint);
      this.say('thump', e.x, e.s, me);
      if (mine) {
        T.wanted('person');
        p.v *= 0.97;
        p.d.v = p.v;
        T.g.trauma = Math.max(T.g.trauma || 0, 0.22);
        if (e.gore && T.g.set.people === 'gore') if (!(p.gore > 0.05)) p.goreAt = R();
        p.gore = Math.min(0.8, (p.gore || 0) + 0.25 + e.v * 0.02);
      }
      if (e.gore) {
        B.bleed(e.x, e.y + 1.05, e.s, { vx: e.vx * 0.8, vs: e.vs * 0.8, n: 26, lift: 2.6 });
        B.burst('shoe', e.x, e.y + 0.2, e.s, { vx: e.vx * 0.12, vs: e.vs * 0.12, n: 2, lift: 6 });
        B.stain(e.x, e.s, 0.55);
      } else B.puff('dust', e.x, e.y + 0.3, e.s, { n: 3 });
      if (R() < 0.5) T.people.gawk(e.x, e.s, 5);
    } else if (e.type === 'thud') {
      this.say('thump', e.x, e.s, me);
      if (e.gore) {
        B.stain(e.x, e.s, 0.7 + R() * 0.4);
        B.bleed(e.x, e.y + 0.15, e.s, { vx: e.vx * 0.5, vs: e.vs * 0.5, n: 10, lift: 1.4 });
      } else B.puff('dust', e.x, e.y + 0.2, e.s, { n: 2 });
    } else if (e.type === 'wall' && e.gore) B.bleed(e.x, e.y + 1.1, e.s, { vx: -e.vx * 0.15, vs: -e.vs * 0.15, n: 16, lift: 1.5 });
    else if (e.type === 'pop') {
      this.say('pop', e.x, e.s, me);
      B.bleed(e.x, e.y + 0.5, e.s, { vx: e.vx * 0.4, vs: e.vs * 0.4, n: 60, lift: 4.6, wide: 0.6 });
      B.stain(e.x, e.s, 1.5);
      this.souls.push({ x: e.x, y: e.y, s: e.s, yaw: e.p.yaw + Math.PI, look: e.p.look, tall: e.p.tall, tint: e.p.tint, t: 0 });
      if (this.souls.length > 12) this.souls.shift();
    }
  }
  /** Once a picture. */
  frame(dt, p) {
    this.birds.draw(this.flocks, p.s);
    if (!(dt > 0)) return;
    const B = this.t.bits,
      w = this.t.g.sky.w,
      cold = Math.max(G.uNight.value * 0.7, w.snow, w.rain * 0.5);
    // Steam rises from under the crossings on cold and wet evenings.
    if (cold > 0.15) {
      const i = Math.round(p.lat / BLOCK),
        j = Math.round(p.s / BLOCK);
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++)
          if ((a * 7 + b * 13) % 3 === 0 && a >= 0 && b >= 0 && a <= N && b <= N && b !== RIVER && R() < dt * 5 * cold * B.few)
            B.puff('vent', a * BLOCK + half(a) - 2.4, 0.1, b * BLOCK - half(b) + 2.4, { vx: w.wind * 0.8, k: 0.8 + R() * 0.7 });
    }
    p.gore = damp(p.gore || 0, 0, p.wip?.active ? 0.55 : 0.035, dt);
    if (p.gore < 0.01) p.gore = 0;
  }
  /** The player drove into a traffic car: that driver takes it badly. */
  bumped(q, into) {
    if (into > 2.5 && !q.rival && !q.police && !q.away && !q.solid && !q.parked && !q.hurt?.dead) anger(q, R, 'hit');
  }
}
