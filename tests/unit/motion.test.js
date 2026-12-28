import { describe, it, expect } from 'vitest';
import { EvenClock, follow, between } from '../../js/motion.js';
import { newDrive, setupFor, stepDrive, REVERSE } from '../../js/drive.js';

describe('EvenClock', () => {
  it('evens out frame times without drifting', () => {
    const clock = new EvenClock();
    let real = 0, shown = 0, worst = 0;
    for (let i = 0; i < 3000; i++) {
      const raw = 1 / 60 + (i % 2 ? 0.002 : -0.002);
      const out = clock.frame(raw);
      real += raw; shown += out;
      if (i > 200) worst = Math.max(worst, Math.abs(out * 60 - 1));
    }
    expect(worst).toBeLessThan(0.03);
    expect(Math.abs(real - shown)).toBeLessThan(0.02);
  });
  it('follows a change of refresh rate, and lets a hitch through', () => {
    const clock = new EvenClock();
    for (let i = 0; i < 100; i++) clock.frame(1 / 60);
    expect(clock.frame(0.08)).toBe(0.08);
    for (let i = 0; i < 200; i++) clock.frame(1 / 144);
    expect(clock.frame(1 / 144)).toBeCloseTo(1 / 144, 4);
  });
});

describe('EvenClock with a missed refresh', () => {
  it('does not run fast afterwards', () => {
    const clock = new EvenClock();
    for (let i = 0; i < 100; i++) clock.frame(1 / 60);
    clock.frame(2 / 60);
    for (let i = 0; i < 10; i++) expect(clock.frame(1 / 60) * 60).toBeCloseTo(1, 2);
  });
});

describe('body at rest', () => {
  it('stands level when parked with the wheels turned', () => {
    for (const car of ['sedan', 'cab', 'hauler']) {
      const d = newDrive(car, 12), road = { grip: 1, curve: 0, slope: 0 };
      for (let i = 0; i < 720; i++) stepDrive(d, { thr: 0, brk: i < 480 ? 1 : 0, steer: i < 480 ? 1 : 0, hand: false }, road, setupFor(car), {}, 1 / 120);
      expect(Math.abs(d.roll), car).toBeLessThan(0.003);
    }
  });
});

describe('follow', () => {
  it('arrives without overshoot, at any frame rate', () => {
    for (const hz of [30, 60, 144]) {
      const f = { at: 0, speed: 0 };
      for (let i = 0; i < hz; i++) expect(follow(f, 1, 0.3, 1 / hz)).toBeLessThanOrEqual(1);
      expect(f.at).toBeCloseTo(1, 1);
    }
  });
});

describe('between', () => {
  it('uses the new value when there is no old one', () => { expect(between(undefined, 7, 0.5)).toBe(7); });
});

describe('reverse', () => {
  it('stands still for a moment, then goes back while the brake is held, or at once when it is pressed again', () => {
    const d = newDrive('sedan', 10), road = { grip: 1, curve: 0, slope: -0.03 }, none = { thr: 0, steer: 0, hand: false };
    const hold = (brk, s) => { for (let i = 0; i < s * 120; i++) stepDrive(d, { ...none, brk, goBack: true }, road, setupFor('sedan'), {}, 1 / 120); };
    while (d.v > 0) hold(1, 1 / 120); hold(1, 0.3); expect(d.v).toBe(0); hold(1, 2); expect(d.v).toBeLessThan(-3); hold(1, 9); expect(d.v).toBeLessThan(-9); expect(d.v).toBeGreaterThanOrEqual(-REVERSE.top);
    const e = newDrive('sedan', 10); Object.assign(d, e); while (d.v > 0) hold(1, 1 / 120); hold(0, 0.1); hold(1, 0.4); expect(d.v).toBeLessThan(-0.5);
  });
});
