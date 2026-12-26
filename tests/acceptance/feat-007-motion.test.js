// FEAT-007. Even motion, smooth turns and weight, without a browser.
import { describe, it, expect } from 'vitest';
import { Stepper, between } from '../../js/motion.js';
import { DRIVE, setupFor, newDrive, stepDrive } from '../../js/drive.js';

const DT = 1 / 120, idle = { thr: 0, brk: 0, steer: 0, hand: false }, road = { grip: 1, curve: 0, slope: 0 }, HELP = { steerHelp: 1, curveHelp: 1 };
const V = 100 / 3.6;
const noise = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function trace(car, input, seconds, assists = HELP, v = V) {
  const d = newDrive(car, v), setup = setupFor(car), out = [];
  for (let i = 0; i < seconds * 120; i++) {
    stepDrive(d, { ...idle, ...input(i * DT, d) }, road, setup, assists, DT);
    out.push({ ...d });
  }
  return out;
}

describe('REQ-023 even movement', () => {
  it('REQ-023.a looks like a steady 100 km/h at every refresh rate', () => {
    for (const hz of [60, 75, 120, 144, 165]) {
      const stepper = new Stepper(), rnd = noise(11);
      let before = 0, now = 0, seen = null;
      for (let i = 0; i < 600; i++) {
        const dt = 1 / hz * (1 + (rnd() - 0.5) * 0.06);
        const k = stepper.advance(dt, step => { before = now; now += V * step; });
        const at = between(before, now, k);
        if (i > 5) expect(Math.abs((at - seen) / dt / V - 1), `${hz} Hz, frame ${i}`).toBeLessThan(0.03);
        seen = at;
      }
      expect(now).toBeGreaterThan(100);
    }
  });
  it('REQ-023.b draws between the last two steps', () => {
    expect(between(10, 12, 0)).toBe(10);
    expect(between(10, 12, 0.25)).toBeCloseTo(10.5);
    expect(between(10, 12, 1)).toBe(12);
    const stepper = new Stepper(), rnd = noise(5);
    for (let i = 0; i < 500; i++) {
      const k = stepper.advance(rnd() * 0.03, () => {});
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
    }
  });
});

describe('REQ-024 smooth turns', () => {
  const swerve = trace('sedan', t => ({ thr: 0.3, steer: t < 0.6 ? 1 : 0 }), 3);
  it('REQ-024.a never jolts sideways', () => {
    let most = 0;
    for (let i = 1; i < swerve.length; i++) most = Math.max(most, Math.abs(swerve[i].ay - swerve[i - 1].ay) / DT);
    expect(most).toBeLessThan(160);
    expect(Math.max(...swerve.map(d => Math.abs(d.ay)))).toBeGreaterThan(5);
  });
  it('REQ-024.b does not saw at the front wheels', () => {
    let turns = 0, way = 0;
    for (let i = 1; i < swerve.length; i++) {
      const move = swerve[i].wheel - swerve[i - 1].wheel;
      if (Math.abs(move) < 1e-4) continue;
      if (way && Math.sign(move) !== way) turns++;
      way = Math.sign(move);
    }
    expect(turns).toBeLessThanOrEqual(2);
  });
});

describe('REQ-025 weight', () => {
  it('REQ-025.a dips under braking and settles', () => {
    const run = trace('sedan', () => ({ brk: 1 }), 8);
    const stop = run.findIndex(d => d.v <= 0.05);
    expect(stop).toBeGreaterThan(0);
    expect(Math.min(...run.slice(0, stop).map(d => d.pitch))).toBeLessThan(-0.012);
    for (const d of run.slice(stop + 180)) expect(Math.abs(d.pitch)).toBeLessThan(0.0015);
    let bounces = 0;
    const after = run.slice(stop).map(d => d.pitch);
    for (let i = 1; i < after.length - 1; i++) if (after[i] > 0.0015 && after[i] >= after[i - 1] && after[i] > after[i + 1]) bounces++;
    expect(bounces).toBeLessThanOrEqual(1);
  });
  it('REQ-025.b leans away from the turn, and the cab more than the touring car', () => {
    // The same sideways push for every car: the heading asked for is the same and small.
    const lean = car => { const d = trace(car, t => ({ aim: 0.06 * Math.sin(t * 2.2) }), 4); return Math.max(...d.map(x => Math.abs(x.roll))); };
    expect(lean('cab')).toBeGreaterThanOrEqual(1.5 * lean('touring'));
    for (const car of Object.keys(DRIVE)) {
      const d = trace(car, () => ({ steer: 1 }), 0.5).at(-1);
      expect(d.ay, car).toBeGreaterThan(1);
      expect(d.roll, car).toBeGreaterThan(0.003);
    }
  });
  it('REQ-025.c turns tighter off the throttle than on it', () => {
    const raw = { steerHelp: 0, curveHelp: 1 };
    const turned = input => trace('muscle', t => ({ steer: 0.35, ...input }), 0.8, raw, 24).at(-1).yaw;
    expect(turned({ brk: 0.35 })).toBeGreaterThan(turned({ thr: 1 }) * 1.03);
  });
});

describe('edge cases', () => {
  it('EC-1 appears at a new spot at once', () => { expect(between(100, 5000, 0.4)).toBe(5000); expect(between(100, 40, 0.4)).toBe(40); });
  it('EC-2 covers the right distance in a 100 ms frame', () => {
    const stepper = new Stepper();
    let before = 0, now = 0, k = 0;
    for (let i = 0; i < 20; i++) k = stepper.advance(0.1, step => { before = now; now += V * step; });
    expect(between(before, now, k)).toBeCloseTo(V * (2 - DT), 1);
  });
});
