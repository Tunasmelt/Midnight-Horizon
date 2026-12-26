// FEAT-016. The eight cars measured side by side.
import { describe, it, expect } from 'vitest';
import { DRIVE, newDrive, stepDrive, setupFor } from '../../js/drive.js';
import { PRESETS, presetSetup } from '../../js/presets.js';

const DT = 1 / 120, none = { thr: 0, brk: 0, steer: 0, hand: false }, cars = Object.keys(DRIVE);
const go = (car, preset, v) => { const setup = presetSetup(setupFor(car), preset), help = PRESETS[preset].assists, d = newDrive(car, v); return { d, step: (input, grip = 1) => stepDrive(d, { ...none, ...input }, { grip, curve: 0, slope: 0, cruise: true }, setup, help, DT) }; };
function measure(car) {
  const a = go(car, 'cruise', 27.8), rates = []; let lane = 0, lean = 0;
  for (let t = 0; t < 2.2; t += DT) { a.step({ steer: 1 }); rates.push(Math.abs(a.d.rate)); lean = Math.max(lean, Math.abs(a.d.roll)); if (!lane && Math.abs(a.d.lat) > 3.5) lane = t; }
  const most = Math.max(...rates), turnIn = rates.findIndex(r => r > most * 0.9) * DT;
  const b = go(car, 'cruise', 27.8); while (b.d.v > 0.1) b.step({ brk: 1 });
  const c = go(car, 'cruise', 0); let up = 0; while (c.d.v < 27.8 && up < 60) { c.step({ thr: 1 }); up += DT; }
  return { turnIn, lean, lane, stop: b.d.s, up };
}
const M = Object.fromEntries(cars.map(c => [c, measure(c)]));
const rocking = car => { const { d, step } = go(car, 'cruise', 27.8); for (let t = 0; t < 0.8; t += DT) step({ steer: 1 }); let sum = 0; for (let t = 0; t < 3; t += DT) { step({}); if (t > 0.5) sum += Math.abs(d.roll) * DT; } return sum; };

describe('REQ-054 told apart by driving', () => {
  it('REQ-054.a turn in from the concept to the truck', () => {
    const order = ['concept', 'touring', 'compact', 'sedan', 'wagon', 'cab', 'hauler'];
    for (let i = 1; i < order.length; i++) expect(M[order[i]].turnIn, `${order[i]} after ${order[i - 1]}`).toBeGreaterThan(M[order[i - 1]].turnIn);
    expect(M.hauler.turnIn).toBeGreaterThanOrEqual(M.concept.turnIn * 2);
  });
  it('REQ-054.b no two drive alike', () => {
    for (const a of cars) for (const b of cars) if (a < b) {
      const gaps = Object.keys(M[a]).filter(k => Math.max(M[a][k], M[b][k]) / Math.min(M[a][k], M[b][k]) >= 1.1);
      expect(gaps.length, `${a} and ${b}`).toBeGreaterThanOrEqual(1);
      expect(Math.max(M[a].turnIn, M[b].turnIn) / Math.min(M[a].turnIn, M[b].turnIn) - 1 + gaps.length * 0.1, `${a} and ${b}`).toBeGreaterThan(0.12);
    }
  });
  it('REQ-054.c the driven end shows in a turn', () => {
    const turned = (car, thr) => { const { d, step } = go(car, 'balanced', 20); for (let t = 0; t < 1.2; t += DT) step({ steer: 1, thr }); return Math.abs(d.rate * d.v); };
    expect(turned('compact', 1) / turned('compact', 0)).toBeLessThan(0.93);
    expect(turned('muscle', 1) / turned('muscle', 0)).toBeGreaterThan(0.97);
  });
  it('REQ-054.d rocks like the car it is', () => {
    expect(rocking('cab')).toBeGreaterThan(rocking('touring') * 1.6);
    expect(rocking('concept')).toBeLessThan(rocking('touring') * 0.8);
  });
});

describe('REQ-055 calm and easy', () => {
  it('REQ-055.a comes back to straight', () => {
    for (const preset of Object.keys(PRESETS).filter(p => PRESETS[p].assists.steerHelp > 0.5)) for (const car of cars) {
      const { d, step } = go(car, preset, 27.8); for (let t = 0; t < 0.8; t += DT) step({ steer: 1 });
      const from = Math.abs(d.yaw), way = Math.sign(d.yaw); let past = 0; for (let t = 0; t < 4; t += DT) { step({}); past = Math.max(past, -d.yaw * way); }
      expect(past / from, `${car} in ${preset}`).toBeLessThan(0.15); expect(Math.abs(d.yaw), `${car} in ${preset}`).toBeLessThan(0.02);
    }
    expect(M.hauler.turnIn).toBeGreaterThan(0.3);
  });
  it('REQ-055.b does not saw at the wheel', () => {
    for (const car of cars) {
      const { d, step } = go(car, 'cruise', 27.8); for (let t = 0; t < 0.8; t += DT) step({ steer: 1 });
      let was = d.wheel, way = 0, turns = 0; for (let t = 0; t < 3; t += DT) { step({}); const m = d.wheel - was; if (Math.abs(m) > 2e-5) { if (way && Math.sign(m) !== way) turns++; way = Math.sign(m); } was = d.wheel; }
      expect(turns, car).toBeLessThanOrEqual(3);
    }
    expect(M.concept.turnIn).toBeLessThan(0.18);
  });
});

describe('edge cases', () => {
  it('EC-1 holds a lane change on snow at speed', () => {
    for (const car of cars) {
      const { d, step } = go(car, 'cruise', 45); let most = 0;
      for (const [steer, time] of [[1, 0.8], [-1, 0.8], [0, 3]]) for (let t = 0; t < time; t += DT) { step({ steer }, 0.6); most = Math.max(most, d.slip); }
      expect(most, car).toBeLessThan(14); expect(Math.abs(d.yaw), car).toBeLessThan(0.03);
    }
    expect(M.cab.turnIn).toBeGreaterThan(M.sedan.turnIn * 1.25);
  });
});
