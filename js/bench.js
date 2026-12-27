// The benchmark run: the same drive through all six places every time, and what its frame times add up to. Pure numbers.
/** Seconds measured in each place, and how long the picture may settle before that. */
export const SECONDS = 10,
  SETTLE = 1.5;
/** A frame longer than this is a hidden tab, not a slow machine. */
const AWAY = 500;
const at = (place, weather, hour) => Object.freeze({ place, weather, hour, seed: 7, car: 'sedan', view: 'chase', s: 2650, v: 24 });
/** Each place in its heaviest usual look. */
export const PLAN = [
  at('neon', 'rain', 'night'),
  at('harbour', 'damp', 'golden'),
  at('mesa', 'clear', 'day'),
  at('coast', 'clear', 'day'),
  at('alpine', 'snow', 'day'),
  at('forest', 'mist', 'golden'),
];

/** budget: the longest a frame may take, in milliseconds. */
export function summary(times, budget) {
  const all = times.filter(t => t > 0 && t <= AWAY).sort((a, b) => a - b),
    n = all.length,
    away = times.filter(t => t > AWAY).length;
  if (!n) return { frames: 0, away, fps: 0, median: 0, low: 0, budget, verdict: 'no data' };
  const rate = list => (1000 * list.length) / list.reduce((a, b) => a + b, 0),
    median = n % 2 ? all[n >> 1] : (all[n / 2 - 1] + all[n / 2]) / 2;
  return {
    frames: n,
    away,
    fps: rate(all),
    median,
    low: rate(all.slice(-Math.max(1, Math.round(n / 100)))),
    budget,
    verdict: median <= budget ? 'within budget' : 'over budget',
  };
}

export class Bench {
  constructor(budget = 16.7) {
    this.budget = budget;
    this.i = -1;
    this.results = [];
    this.counting = false;
    this.over = false;
  }
  get scene() {
    return PLAN[Math.min(PLAN.length - 1, Math.max(0, this.i))];
  }
  /** One frame's time. Gives back what to do now: show the next scene, or stop. */
  frame(ms) {
    if (this.over) return [];
    if (this.i < 0) return this.next();
    if (!this.counting) {
      this.wait -= Math.min(ms, 100) / 1000;
      if (this.wait <= 0) {
        this.counting = true;
        this.times = [];
        this.spent = this.lost = 0;
      }
      return [];
    }
    this.times.push(ms);
    if (ms <= AWAY) this.spent += ms / 1000;
    else this.lost += ms / 1000;
    // A machine that never gets a frame out in half a second would stay here for ever.
    if (this.spent < SECONDS - 1e-6 && this.lost < SECONDS * 2) return [];
    this.results.push({ place: this.scene.place, ...summary(this.times, this.budget) });
    this.counting = false;
    return this.next();
  }
  next() {
    this.i++;
    this.wait = SETTLE;
    if (this.i < PLAN.length) return [{ type: 'scene', scene: this.scene, n: this.i + 1, of: PLAN.length }];
    this.over = true;
    return [{ type: 'end', results: this.results }];
  }
}
/** The results as a small table in plain text. */
export function table(results, names = {}) {
  const row = (...c) => c.map((v, i) => (i ? String(v).padStart(9) : String(v).padEnd(17))).join('');
  return [
    row('Place', 'Average', 'Slowest', 'Typical'),
    row('', 'fps', '1 %, fps', 'ms'),
    ...results.map(
      r => row(names[r.place] || r.place, r.fps.toFixed(0), r.low.toFixed(0), r.median.toFixed(1)) + (r.verdict === 'within budget' ? '' : `  ${r.verdict}`),
    ),
  ].join('\n');
}
