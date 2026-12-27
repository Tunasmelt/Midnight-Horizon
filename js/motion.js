// Even movement on screen. The driving model moves in fixed steps, but a screen refreshes whenever it likes,
// so the picture is drawn part of the way between the last two steps.
export const STEP = 1 / 120;
const MOST = 24;

/** Counts the steps a frame needs, and says how far the frame falls between the last two of them (0 to 1). */
export class Stepper {
  constructor() {
    this.left = 0;
  }
  advance(dt, step) {
    this.left += dt;
    let n = 0;
    while (this.left >= STEP && n < MOST) {
      step(STEP);
      this.left -= STEP;
      n++;
    }
    if (this.left > STEP) this.left = 0;
    return this.part;
  }
  get part() {
    return Math.min(1, Math.max(0, this.left / STEP));
  }
}

/** The value to draw. Further apart than `jump` means it was moved to a new spot, so there is nothing in between. */
export function between(before, now, part, jump = 5) {
  return Math.abs(now - before) <= jump ? before + (now - before) * part : now;
}

/**
 * Frame times arrive a little early or late although the screen refreshes evenly.
 * This gives back the even time, and pays any difference back slowly so the clock never drifts.
 */
export class EvenClock {
  constructor() {
    this.usual = 0;
    this.owed = 0;
    this.odd = 0;
  }
  frame(raw) {
    if (!this.usual || Math.abs(raw - this.usual) > this.usual * 0.35) {
      // One odd frame is a missed refresh. Several in a row are a new refresh rate.
      if (!this.usual || ++this.odd >= 4) {
        this.usual = raw;
        this.odd = 0;
      }
      this.owed = 0;
      return raw;
    }
    this.odd = 0;
    this.usual += (raw - this.usual) * 0.05;
    this.owed += raw - this.usual;
    const back = this.owed * 0.1;
    this.owed -= back;
    return this.usual + back;
  }
}

/** A follower with weight: it speeds up, slows down and arrives without overshoot. `time` is about how long it lags. */
export function follow(f, to, time, dt) {
  if (dt <= 0) return f.at;
  const w = 2 / time,
    e = Math.exp(-w * dt),
    gap = f.at - to,
    push = (f.speed + w * gap) * dt;
  f.speed = (f.speed - w * push) * e;
  f.at = to + (gap + push) * e;
  return f.at;
}
