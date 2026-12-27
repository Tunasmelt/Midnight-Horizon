// What builds up on the windscreen in each place, and what clears it. No graphics here: the shader in car.js draws it.
export const MARKS = ['dust', 'salt', 'grime', 'pollen', 'bugs', 'mist', 'frost', 'snow'];

// 0 is none, 1 is as much as the glass ever carries.
const PLACE = {
  neon: { grime: 0.6, mist: 0.3 },
  harbour: { grime: 0.9, salt: 0.2 },
  mesa: { dust: 0.85, bugs: 0.55 },
  coast: { salt: 0.8, bugs: 0.3 },
  alpine: { frost: 0.6, snow: 0.35 },
  forest: { pollen: 0.75, mist: 0.6 },
};
const WEATHER = {
  dust: { dust: 0.9 },
  mist: { mist: 0.35 },
  fog: { mist: 0.65 },
  damp: { mist: 0.12 },
  drizzle: { mist: 0.2 },
  rain: { mist: 0.3 },
  storm: { mist: 0.4 },
  hurricane: { mist: 0.45 },
  snow: { frost: 0.65, snow: 0.7 },
  blizzard: { frost: 0.95, snow: 1 },
};
const WASHED = ['dust', 'salt', 'pollen', 'bugs'];
const WET = { drizzle: 0.4, rain: 0.1, storm: 0.05, hurricane: 0 };
/** Seconds in which the glass follows when the weather or the place changes. */
const FRESH = 10;
// The share of the view each mark hides in the middle of the glass, at its worst.
const HIDES = { dust: 0.1, salt: 0.05, grime: 0.05, pollen: 0.03, bugs: 0.02, mist: 0.03, frost: 0.03, snow: 0.02 };

const none = () => Object.fromEntries(MARKS.map(k => [k, 0]));
const has = (o, k) => (Object.hasOwn(o, k) ? o[k] : {});

/** The marks a place and its weather lead to, if nothing clears them. */
export function glassFor(place, weather) {
  const to = none(),
    a = has(PLACE, place),
    b = has(WEATHER, weather);
  for (const k of MARKS) to[k] = Math.max(a[k] || 0, b[k] || 0);
  if (Object.hasOwn(WET, weather)) for (const k of WASHED) to[k] *= WET[weather];
  return to;
}

const toward = (now, to, seconds, dt) => to + (now - to) * Math.exp(-dt / seconds);

export class Glass {
  constructor() {
    this.to = none();
    this.all = none();
    this.swept = none();
    this.fresh = 0;
  }
  go(place, weather) {
    const to = glassFor(place, weather);
    if (MARKS.some(k => to[k] !== this.to[k])) this.fresh = FRESH;
    this.to = to;
  }
  /** Straight to how it looks after a while on this road, with an old wiper arc in it. */
  snap() {
    this.fresh = 0;
    for (const k of MARKS) {
      this.all[k] = this.to[k];
      this.swept[k] = this.to[k] * (k === 'mist' || k === 'frost' ? 1 : 0.4);
    }
  }
  step(dt, { rain = 0, wipers = false, defog = false }) {
    const quick = this.fresh > 0;
    this.fresh = Math.max(0, this.fresh - dt);
    for (const k of MARKS) {
      const inside = k === 'mist' || k === 'frost';
      let to = this.to[k],
        time = quick ? 2.5 : 14;
      if (rain > 0.02 && WASHED.includes(k)) {
        to = 0;
        time = Math.min(time, 9 / rain);
      }
      if (defog && inside) {
        to = 0;
        time = Math.min(time, 5);
      }
      this.all[k] = toward(this.all[k], to, time, dt);
      // Mist and frost sit on the inside or freeze back at once, so the wipers only help a little.
      if (wipers) this.swept[k] = toward(this.swept[k], this.all[k] * (inside ? 0.6 : 0.06), 0.9, dt);
      else {
        // Dirt builds up slowly where the blades have been, but washes off there as fast as anywhere.
        const back = this.all[k] * (inside ? 1 : 0.6);
        this.swept[k] = toward(this.swept[k], back, time * (inside || quick || back < this.swept[k] ? 1 : 4), dt);
      }
      this.swept[k] = Math.min(this.swept[k], this.all[k]);
    }
  }
  /** The share of the view that still comes through the middle of the glass. */
  middle() {
    return 1 - MARKS.reduce((n, k) => n + HIDES[k] * this.swept[k], 0);
  }
}
