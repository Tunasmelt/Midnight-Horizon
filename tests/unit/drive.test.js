import { describe, it, expect } from 'vitest';
import { DRIVE, SETUP, setupFor, newDrive, stepDrive } from '../../js/drive.js';

const none = { thr: 0, brk: 0, steer: 0, hand: false };
const road = { grip: 1, curve: 0, slope: 0 };
const run = (car, v, input, seconds, assists, world = road) => {
  const d = newDrive(car, v), setup = setupFor(car);
  for (let t = 0; t < seconds; t += 1 / 120) stepDrive(d, { ...none, ...input(t) }, world, setup, assists, 1 / 120);
  return d;
};

describe('driving model', () => {
  it('keeps every factory value inside its range', () => {
    for (const [car, own] of Object.entries(DRIVE)) for (const [k, s] of Object.entries(SETUP)) {
      expect(own[k], `${car} ${k}`).toBeGreaterThanOrEqual(s.min);
      expect(own[k], `${car} ${k}`).toBeLessThanOrEqual(s.max);
    }
  });
  it('steers left and right alike', () => {
    const l = run('touring', 25, () => ({ steer: -1 }), 0.5, {}), r = run('touring', 25, () => ({ steer: 1 }), 0.5, {});
    expect(l.lat).toBeCloseTo(-r.lat, 6);
  });
  it('holds its speed with hands off when asked to', () => {
    expect(run('sedan', 25, () => none, 60, {}, { ...road, cruise: true }).v).toBeCloseTo(25, 0);
    expect(run('sedan', 25, () => none, 20, {}).v).toBeLessThan(20);
  });
  it('stays put when stopped, even on a hill with the brake on', () => {
    expect(Math.abs(run('hauler', 0, () => none, 5, {}).s)).toBeLessThan(0.01);
  });
  it('holds still on any slope with the brake lightly on', () => {
    for (const slope of [-0.06, 0.06]) {
      const d = run('sedan', 5, () => ({ brk: 0.3 }), 20, {}, { ...road, slope });
      expect(d.v).toBe(0);
    }
  });
  it('stops with the handbrake in reverse', () => { expect(run('sedan', -5, () => ({ hand: true }), 3, {}).v).toBe(0); });
  it('recovers from a flick without help', () => {
    const d = run('muscle', 28, t => ({ steer: t < 0.15 ? 1 : 0 }), 2, { steerHelp: 0, curveHelp: 1 });
    expect(Math.abs(d.rate)).toBeLessThan(0.05);
  });
  it('follows a curve by itself only as far as curve help says', () => {
    const bend = { ...road, curve: 0.0005 }, on = run('sedan', 28, () => none, 2, { steerHelp: 0, curveHelp: 1 }, bend), off = run('sedan', 28, () => none, 2, { steerHelp: 0, curveHelp: 0 }, bend);
    expect(Math.abs(on.lat)).toBeLessThan(0.01);
    expect(off.lat).toBeLessThan(-0.3);
  });
});
