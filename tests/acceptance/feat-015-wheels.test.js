// FEAT-015. What the wheels do, without graphics.
import { describe, it, expect } from 'vitest';
import { DRIVE, newDrive, stepDrive, setupFor } from '../../js/drive.js';
import { steered, blur, rubber } from '../../js/wheels.js';

const DT = 1 / 120, none = { thr: 0, brk: 0, steer: 0, hand: false }, help = { steerHelp: 1, curveHelp: 1 };
const road = (grip = 1) => ({ grip, curve: 0, slope: 0, cruise: true });
const run = (d, seconds, input, grip = 1, look = () => {}) => { for (let t = 0; t < seconds; t += DT) { stepDrive(d, { ...none, ...input }, road(grip), setupFor(d.car), help, DT); look(d); } return d; };
const tread = d => [d.treadF, d.treadR].map(v => (Number.isFinite(v) ? v : -99));

describe('REQ-051 what turns the wheels', () => {
  it('REQ-051.a handbrake stops the rear wheels only', () => {
    const d = run(newDrive('sedan', 25), 0.6, { hand: true }), [f, r] = tread(d);
    expect(d.v).toBeGreaterThan(12);
    expect(r).toBeLessThan(d.v * 0.1); expect(r).toBeGreaterThanOrEqual(0);
    expect(Math.abs(f / d.v - 1)).toBeLessThan(0.05);
  });
  it('REQ-051.b hard throttle spins the driven wheels', () => {
    let most = 0, other = 0;
    run(newDrive('muscle', 0), 1.5, { thr: 1 }, 1, d => { const [f, r] = tread(d); most = Math.max(most, r - d.v); other = Math.max(other, Math.abs(f - d.v)); });
    expect(most).toBeGreaterThan(2); expect(other).toBeLessThan(0.3);
  });
  it('REQ-051.c braking hard on snow drags the wheels', () => {
    let least = 1, back = 0;
    run(newDrive('sedan', 22), 1.2, { brk: 1 }, 0.6, d => { const [f, r] = tread(d); if (d.v > 5) least = Math.min(least, f / d.v); back = Math.min(back, f, r); });
    expect(least).toBeLessThan(0.7); expect(back).toBeGreaterThanOrEqual(0);
  });
  it('REQ-051.d steady driving rolls true', () => {
    for (const car of Object.keys(DRIVE)) { const d = run(newDrive(car, 25), 3, {}); for (const t of tread(d)) expect(Math.abs(t / d.v - 1), car).toBeLessThan(0.02); }
  });
});

describe('REQ-052 steered wheels', () => {
  it('REQ-052.a turns the inner wheel further, up to 36 degrees', () => {
    for (const car of Object.keys(DRIVE)) for (const w of [0.03, 0.1, 0.3, 0.6]) {
      const { L, R } = steered(w, DRIVE[car].base, 1.5);
      expect(R, car).toBeGreaterThan(L); expect(L).toBeGreaterThan(0); expect(R).toBeLessThan(36 * Math.PI / 180);
    }
  });
  it('REQ-052.b mirrors and never jumps', () => {
    expect(steered(0.2, 2.6, 1.5).R).toBeGreaterThan(0.1);
    expect(steered(0, 2.6, 1.5).R).toBeCloseTo(0, 9);
    let before = steered(-0.6, 2.6, 1.5);
    for (let w = -0.6; w <= 0.6; w += 0.01) {
      const now = steered(w, 2.6, 1.5), other = steered(-w, 2.6, 1.5);
      expect(now.L).toBeCloseTo(-other.R, 9);
      expect(now.L).toBeGreaterThanOrEqual(before.L - 1e-9); expect(now.L - before.L).toBeLessThan(0.03);
      before = now;
    }
  });
});

describe('REQ-053 how wheels look', () => {
  it('REQ-053.a blurs with speed', () => {
    expect(blur(1.5, 0.3)).toBe(0); expect(blur(28, 0.3)).toBe(1); expect(blur(-28, 0.3)).toBe(1);
    let was = 0;
    for (let v = 0; v < 40; v += 0.25) { const b = blur(v, 0.3); expect(b).toBeGreaterThanOrEqual(was); expect(b - was).toBeLessThan(0.08); was = b; }
  });
  it('REQ-053.b marks the road only when a tyre slides, or on snow', () => {
    const at = o => rubber({ v: 25, tread: 25, slip: 1, snow: 0, wet: 0, ...o });
    expect(at({})).toBe(0); expect(at({ slip: 4 })).toBe(0); expect(at({ v: 0, tread: 0 })).toBe(0);
    expect(at({ tread: 0 })).toBeGreaterThan(0.5); expect(at({ v: 6, tread: 14 })).toBeGreaterThan(0.5); expect(at({ slip: 16 })).toBeGreaterThan(0.4);
    expect(at({ snow: 0.7 })).toBeGreaterThan(0.2);
    expect(at({ tread: 0, wet: 1 })).toBeLessThan(at({ tread: 0 }));
  });
});

describe('edge cases', () => {
  it('EC-1 survives random driving', () => {
    let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const car of Object.keys(DRIVE)) {
      const d = newDrive(car, 20);
      for (let i = 0; i < 40; i++) run(d, 0.25, { thr: R() > 0.5 ? R() : 0, brk: R() > 0.6 ? R() : 0, steer: R() * 2 - 1, hand: R() > 0.8 }, R() > 0.5 ? 1 : 0.55, x => { for (const t of [x.treadF, x.treadR]) { expect(Number.isFinite(t)).toBe(true); expect(Math.abs(t)).toBeLessThan(140); } });
    }
  });
});
