// Work in the city: drive somebody, bring parcels round, get a crew away from the police. Pure numbers.
import { BLOCK, N, half, open, RIVER, RAIL } from './map.js';
import { SITES, spotOf } from './places.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const JOBS = {
  taxi: { name: 'Taxi', sign: 'T', col: '#ffd84a', ring: [1, 0.78, 0.2], base: 60, rate: 0.35, extra: 0.6, take: 'Somebody needs a ride' },
  delivery: {
    name: 'Delivery',
    sign: 'B',
    col: '#7ae0a0',
    ring: [0.35, 1, 0.55],
    base: 70,
    rate: 0.3,
    extra: 0.5,
    stops: 3,
    take: 'Three bags, while they are hot',
  },
  getaway: { name: 'Getaway', sign: 'G', col: '#ff6a5a', ring: [1, 0.3, 0.22], base: 450, rate: 0.35, extra: 0.4, take: 'Lose the police, then the hideout' },
};
/** How near the car has to stop, how slowly, and for how long. */
export const STOP = { r: 7.5, v: 1.6, t: 0.45 };
/** Metres along the streets between two spots, and the seconds that is worth. */
export const far = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.s - b.s);
export const fair = m => 14 + m / 11;

/** A spot at the kerb of an open street between lo and hi metres from somewhere. Never on a bridge or below the railway. */
export function kerb(R, at, lo, hi) {
  for (let k = 0; k < 90; k++) {
    const north = R() < 0.5,
      i = Math.floor(R() * (N + 1)),
      j = Math.floor(R() * N),
      side = R() < 0.5 ? -1 : 1,
      along = j * BLOCK + 28 + R() * 44;
    if (north ? !open(i, j, true) || j === RIVER || i === RAIL : !open(j, i, false)) continue;
    const x = i * BLOCK + side * (half(i) - 1.7),
      q = north ? { x, s: along, side, north } : { x: along, s: x, side, north };
    const d = far(q, at);
    if (d >= lo && d <= hi) return q;
  }
  return null;
}

export class Jobs {
  constructor(R = Math.random) {
    this.R = R;
    this.offers = [];
    this.now = null;
    this.still = 0;
    this.rest = 0;
  }
  /** Where work waits. Taxi fares and crews stand at the kerb near by, bags at the drive-throughs. */
  look(me, { police = true } = {}) {
    this.offers = this.offers.filter(o => o.kind === 'delivery' || (far(o, me) < 520 && (police || o.kind !== 'getaway')));
    for (const [kind, n] of [
      ['taxi', 2],
      ['getaway', police ? 1 : 0],
    ])
      while (this.offers.filter(o => o.kind === kind).length < n) {
        const q = kerb(this.R, me, 90, 420);
        if (!q || this.offers.some(o => far(o, q) < 40)) break;
        this.offers.push({ kind, ...q, look: this.R(), tint: this.R() });
      }
    if (!this.offers.some(o => o.kind === 'delivery'))
      for (const p of SITES) if (p.kind === 'diner') this.offers.push({ kind: 'delivery', ...spotOf(p), place: p });
    return this.offers;
  }
  /** The spots that matter now: what is on offer, or the next stop of the job. */
  get goals() {
    const J = this.now;
    if (!J) return this.offers;
    return J.stage === 'shake' ? [] : [J.stops[J.i]];
  }
  start(o) {
    const K = JOBS[o.kind],
      stops = [];
    let at = o;
    for (let k = 0; k < (K.stops || 1); k++) {
      const q = kerb(this.R, at, K.stops ? 130 : 300, K.stops ? 420 : 900) || kerb(this.R, at, 60, 2000);
      stops.push({ ...q, kind: o.kind });
      at = q;
    }
    const metres = stops.reduce((n, q, k) => n + far(q, k ? stops[k - 1] : o), 0);
    this.now = {
      kind: o.kind,
      from: o,
      stops,
      i: 0,
      stage: o.kind === 'getaway' ? 'shake' : 'drive',
      time: 0,
      par: fair(metres) + 4 * stops.length,
      metres,
      heat: 0,
    };
    this.offers = [];
    return this.now;
  }
  /** What a job is worth now. Quick work earns more; crashes and late arrivals take nothing away. */
  worth(J = this.now) {
    const K = JOBS[J.kind],
      base = K.base + J.metres * K.rate + (J.kind === 'getaway' ? J.heat * 90 : 0),
      quick = clamp((J.par * 1.5 - J.time) / (J.par * 0.75));
    return { base: Math.round(base), extra: Math.round(base * K.extra * quick) };
  }
  stop(why = 'left') {
    const J = this.now;
    if (!J) return [];
    this.now = null;
    this.rest = 3;
    return [{ type: 'off', kind: J.kind, why }];
  }
  /** One step. me: { x, s, v }; heat: the police's heat level; out: the car has just been wrecked. Gives what happened. */
  step(dt, me, { heat = 0, police = true, out = false } = {}) {
    const news = [];
    this.rest = Math.max(0, this.rest - dt);
    if (!this.now && (this.due = (this.due ?? 0) - dt) <= 0) {
      this.due = 1;
      this.look(me, { police });
    }
    const J = this.now;
    if (J && out) return this.stop('wrecked');
    if (J?.stage === 'shake') {
      J.time += dt;
      J.heat = Math.max(J.heat, heat);
      // The police have to have come before one can have lost them.
      if (J.heat && !heat) {
        J.stage = 'drive';
        J.time = 0;
        news.push({ type: 'lost', kind: J.kind });
      }
      return news;
    }
    if (J) J.time += dt;
    const at = this.goals.find(q => Math.hypot(q.x - me.x, q.s - me.s) < STOP.r);
    this.still = at && Math.abs(me.v) < STOP.v && !this.rest ? this.still + dt : 0;
    if (this.still < STOP.t) return news;
    this.still = 0;
    if (!J) {
      this.start(at);
      news.push({ type: 'take', kind: at.kind, at });
      return news;
    }
    J.i++;
    if (J.i < J.stops.length) news.push({ type: 'stop', kind: J.kind, at, left: J.stops.length - J.i });
    else {
      const { base, extra } = this.worth(J);
      news.push({ type: 'done', kind: J.kind, at, base, extra });
      this.now = null;
      this.rest = 2;
      this.due = 0;
    }
    return news;
  }
}
