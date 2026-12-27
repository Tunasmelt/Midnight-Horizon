// FEAT-051. Slides in Raw and Drift: they happen on demand and they end.
import { describe, it, expect } from 'vitest';
import { DRIVE, setupFor, newDrive, stepDrive } from '../../js/drive.js';
import * as presets from '../../js/presets.js';

const DT = 1 / 120, DEG = 180 / Math.PI, cars = Object.keys(DRIVE), { PRESETS, presetSetup } = presets;
const slideOf = (id, help) => presets.slideOf?.(id, help) ?? {};
/** Drives with input f(t). `city` turns freely, as Downtown does; otherwise the heading counts from the road. */
function drive(car, id, f, seconds, { v = 60 / 3.6, grip = 1, city = true, help } = {}) {
  const d = newDrive(car, v), assists = { ...(PRESETS[id]?.assists ?? { steerHelp: help, curveHelp: 1 }), ...(city ? { curveHelp: 1 } : {}), ...slideOf(id, help) }, setup = presetSetup(setupFor(car), id), out = [];
  let turned = 0;
  for (let i = 0; i < seconds * 120; i++) {
    if (city) d.yaw = 0;
    stepDrive(d, { thr: 0, brk: 0, steer: 0, hand: false, ...f(i * DT) }, { grip, curve: 0, slope: 0 }, setup, assists, DT);
    turned += d.yaw; out.push({ t: i * DT, turned: Math.abs(city ? turned : d.yaw) * DEG, rate: Math.abs(d.rate), lat: Math.abs(d.lat), slip: Math.abs(Math.atan2(d.vy, Math.max(d.v, 1))) * DEG });
  }
  return out;
}
const flick = t => ({ steer: t < 1 ? 1 : 0, hand: t > 0.15 && t < 0.65, thr: t > 0.65 ? 1 : 0 });
const last = (o, f) => o.filter(f).at(-1)?.t ?? 0;

describe('REQ-146 slides end', () => {
  for (const id of ['raw', 'drift']) for (const grip of [1, 0.7]) it(`REQ-146.a handbrake, ${id}, grip ${grip}`, () => {
    for (const car of cars) { const o = drive(car, id, flick, 4, { grip }); expect(o.at(-1).turned, car).toBeLessThan(150); expect(last(o, x => x.rate > 0.08), car).toBeLessThan(2); }
  });
  for (const id of ['raw', 'drift']) it(`REQ-146.b expressway, ${id}`, () => {
    for (const car of cars) { const o = drive(car, id, t => ({ steer: t < 1 ? 1 : 0, thr: 0.6 }), 5, { v: 30, city: false }); expect(o.at(-1).lat, car).toBeLessThan(20); expect(last(o, x => x.turned > 3), car).toBeLessThan(3); }
  });
  it('REQ-146.c Drift holds a slide', () => {
    for (const car of ['sedan', 'muscle', 'astral', 'pony', 'elster']) {
      const held = id => { const o = drive(car, id, () => ({ steer: 1, thr: 1 }), 4).filter(x => x.t > 1.5).map(x => x.slip); return [Math.min(...o), Math.max(...o)]; };
      const [lo, hi] = held('drift'); expect(lo, car).toBeGreaterThan(15); expect(hi, car).toBeLessThan(32); expect(held('raw')[1], car).toBeLessThan(lo);
    }
  });
  it('REQ-146.d the calm presets are untouched', () => { expect(presets.slideOf).toBeTypeOf('function'); for (const id of ['cruise', 'balanced', 'sport']) expect(slideOf(id, PRESETS[id].assists.steerHelp)).toEqual({}); });
});
describe('edge cases', () => {
  it('EC-1 the player\'s own mix', () => { expect(slideOf('own', 0.2).catch).toBeGreaterThan(0.5); expect(slideOf('own', 1).catch).toBe(0); for (const car of cars) expect(drive(car, 'own', flick, 4, { help: 0.2 }).at(-1).turned, car).toBeLessThan(150); });
  it('EC-2 snow', () => { expect(presets.slideOf).toBeTypeOf('function'); for (const car of cars) for (const id of ['raw', 'drift']) expect(last(drive(car, id, flick, 5, { grip: 0.55 }), x => x.rate > 0.08), car).toBeLessThan(2.6); });
});
