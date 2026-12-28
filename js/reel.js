// The last seconds of a drive, kept so they can be watched again. Pure numbers: what is kept, how long, and how it looks between two moments.
/** Seconds that are kept, and pictures of the street a second. */
export const KEEPS = 20,
  RATE = 15;
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k,
  TURNS = new Set(['yaw', 'over', 'steer_', 'roll']),
  /** What is taken over as it is instead of being mixed. */
  mix = (a, b, k, key) => (typeof a !== 'number' || typeof b !== 'number' ? a : TURNS.has(key) ? turn(a, b, k) : a + (b - a) * k);
/** Two moments of one thing, k of the way from the first to the second. Whatever has jumped does not slide across the city. */
export function between(a, b, k) {
  if (!b || Math.abs(b.x - a.x) + Math.abs(b.s - a.s) > 9) return a;
  const out = { ...a };
  for (const key in a) out[key] = mix(a[key], b[key], k, key);
  return out;
}
export class Reel {
  constructor(rate = RATE) {
    this.rate = rate;
    this.clear();
  }
  clear() {
    this.list = [];
    this.wait = 0;
    this.time = 0;
  }
  get length() {
    return this.list.length > 1 ? this.list.at(-1).t - this.list[0].t : 0;
  }
  /** Time has passed. take() describes this moment: { me, cars: Map, folk: Map, ... }; it is only asked for when one is due. */
  run(dt, take) {
    this.time += dt;
    if ((this.wait -= dt) > 0) return false;
    this.wait = Math.max(0, this.wait + 1 / this.rate);
    this.list.push({ t: this.time, ...take() });
    while (this.list[0].t < this.time - KEEPS) this.list.shift();
    return true;
  }
  /** What there was t seconds after the start of the reel: { me, cars, folk }. */
  at(t) {
    const L = this.list;
    if (!L.length) return null;
    const goal = L[0].t + Math.min(Math.max(t, 0), this.length);
    let lo = 0,
      hi = L.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (L[m].t <= goal) lo = m;
      else hi = m - 1;
    }
    const a = L[lo],
      b = L[lo + 1],
      k = b ? (goal - a.t) / (b.t - a.t || 1) : 0,
      both = key => {
        const out = [];
        for (const [id, q] of a[key]) out.push(b?.[key].has(id) ? between(q, b[key].get(id), k) : q);
        return out;
      };
    return { me: b ? between(a.me, b.me, k) : a.me, cars: both('cars'), folk: both('folk'), riders: both('riders'), time: goal };
  }
}
/** Which camera shows which moment: another one every few seconds, always the same for the same reel. */
export const SHOTS = ['low', 'side', 'crane', 'kerb', 'nose', 'orbit'];
export const shotAt = (t, seed = 0) => SHOTS[(Math.floor(t / 3.4) * 5 + seed) % SHOTS.length];
