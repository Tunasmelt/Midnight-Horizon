// Which refreshes of the screen get a new picture, and how far each one moves the game on. Pure numbers.
// Two refreshes, then three, then two looks like stutter although the average is right. So every picture stays equally long.
const WINDOW = 1.2,
  TRIAL = 0.5,
  FIRST_WAIT = 8,
  LONGEST_WAIT = 600,
  LATE = 0.1,
  LONGEST = 0.1;

/** How many refreshes a picture stays on a screen of `hz`, so the rate comes nearest to `want`. A little too slow is felt more than a little too fast. */
export function holdFor(hz, want) {
  if (!want) return 1;
  let best = 1,
    least = Infinity;
  for (let n = 1; n <= 10; n++) {
    const off = Math.log(hz / n / want),
      miss = off < 0 ? -off * 1.6 : off;
    if (miss < least - 1e-9) {
      least = miss;
      best = n;
    }
  }
  return best;
}

export class Cadence {
  /** want: pictures a second, 0 for as many as the screen shows. */
  constructor({ want = 0 } = {}) {
    this.want = want;
    this.period = 1000 / 60;
    this.floor = 25;
    this.slower = 0;
    this.wait = FIRST_WAIT;
    this.fresh();
  }
  fresh() {
    this.grid = null;
    this.gone = 0;
    this.gaps = [];
    this.before = null;
    this.trial = 0;
    this.count();
  }
  count() {
    this.shown = this.late = this.spent = 0;
  }
  /** The screen's own refresh time in ms, as measured. */
  screen(ms) {
    if (ms > 2 && ms < 60) {
      this.period = ms;
      this.fresh();
    }
  }
  ask(want) {
    this.want = want;
    this.slower = 0;
    this.wait = FIRST_WAIT;
    this.fresh();
  }
  get hz() {
    return 1000 / this.period;
  }
  /** Refreshes each picture stays at present. */
  get hold() {
    return holdFor(this.hz, this.want) + this.slower;
  }
  /** Pictures a second at present. */
  get rate() {
    return this.hz / this.hold;
  }

  /** Called at every refresh. Gives 0 for no new picture, otherwise the seconds it moves on. */
  due(now) {
    if (this.before !== null) this.learn(now - this.before);
    this.before = now;
    if (this.grid === null) {
      this.grid = now;
      this.gone = 0;
      return (this.hold * this.period) / 1000;
    }
    // The clock jitters, the screen does not: refreshes are counted on a grid that follows the clock slowly.
    const n = Math.max(0, Math.round((now - this.grid) / this.period)),
      off = now - this.grid - n * this.period;
    this.grid += n * this.period + off * 0.05;
    this.gone += n;
    if (this.gone < this.hold) return 0;
    const held = this.gone,
      dt = (held * this.period) / 1000;
    this.gone = 0;
    // A long pause is a hidden tab, not a slow machine.
    if (dt > LONGEST) {
      this.grid = now;
      this.count();
      return LONGEST;
    }
    this.judge(held > this.hold, dt);
    return dt;
  }
  /** The window may move to another screen. */
  learn(gap) {
    if (!(gap > 2 && gap < 60)) return;
    this.gaps.push(gap);
    if (this.gaps.length < 90) return;
    const L = this.gaps.sort((a, b) => a - b),
      low = L[9],
      mid = L[45],
      high = L[80],
      ratio = mid / this.period;
    this.gaps = [];
    // Slower than before counts only when it is steady and no whole number of the old refreshes.
    const slower = ratio > 1.15 && high - low < mid * 0.12 && Math.abs(ratio - Math.round(ratio)) > 0.1;
    if (ratio >= 0.85 && !slower) return;
    this.period = mid;
    this.slower = 0;
    this.grid = null;
    this.gone = 0;
    this.count();
  }
  judge(late, dt) {
    this.shown++;
    this.late += late;
    this.spent += dt;
    const bad = this.late / this.shown > LATE;
    if (this.trial > 0) {
      this.trial -= dt;
      if (this.shown >= 8 && bad) {
        this.slower++;
        this.wait = Math.min(LONGEST_WAIT, this.wait * 2);
        this.trial = 0;
        this.count();
      } else if (this.trial <= 0) this.count();
      return;
    }
    if (this.late > 2 && this.spent >= WINDOW && bad) {
      if (this.hz / (this.hold + 1) >= this.floor - 0.5) this.slower++;
      this.count();
    } else if (this.slower && this.spent >= this.wait) {
      this.slower--;
      this.trial = TRIAL;
      this.count();
    }
    // Single hitches do not add up.
    else if (!this.slower && this.spent >= WINDOW * 2) this.count();
  }
}
