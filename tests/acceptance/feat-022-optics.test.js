// FEAT-022. The camera's work and what sticks to the car, without graphics.
import { describe, it, expect } from 'vitest';
import { smear, effects, cake, movers } from '../../js/optics.js';
import { GRAPHICS } from '../../js/quality.js';

const TECH = { motionBlur: 1, occlusion: 1, headBeams: 1 };
describe('REQ-077 smear', () => {
  it('REQ-077.a the same at any frame rate', () => {
    const long = (fps, v) => { const dt = 1 / fps, moved = v * dt; return smear({ dt, moved, turned: 0 }) * moved; };
    for (const v of [10, 28, 60]) { const at60 = long(60, v); expect(at60).toBeGreaterThan(.05); for (const fps of [30, 48, 144]) expect(Math.abs(long(fps, v) / at60 - 1), `${fps} ${v}`).toBeLessThan(.02); }
    expect(long(60, 60)).toBeGreaterThan(long(60, 10));
    expect(smear({ dt: 0, moved: 0, turned: 0 })).toBe(0); expect(smear({ dt: 1 / 60, moved: 40, turned: 0 })).toBe(0); expect(smear({ dt: 1 / 60, moved: .4, turned: 2 })).toBe(0); expect(smear({ dt: 1 / 60, moved: .4, turned: 0, amount: 0 })).toBe(0);
  });
  it('REQ-077.b cars that keep pace', () => {
    const T = { wd: 1.8, ln: 4.9 }, cars = Array.from({ length: 20 }, (_, i) => ({ T, x: 3, s: 100 + i * 5, v: 28, dir: 1, yaw: 0 })), list = movers([...cars].reverse(), { x: 0, s: 100 }, 1 / 60);
    expect(list.length).toBe(8); expect(list[0].z).toBeCloseTo(0); expect(list[0].mz).toBeCloseTo(-28 / 60); expect(list[0].mx).toBeCloseTo(0); expect(list[0].wide).toBeGreaterThan(.9); expect(list[0].long).toBeGreaterThan(2.45);
    const [across] = movers([{ T, x: 3, s: 100, v: 10, dir: 1, yaw: Math.PI / 2 }], { x: 0, s: 100 }, .1); expect(across.mx).toBeCloseTo(1); expect(across.mz).toBeCloseTo(0);
    const [toward] = movers([{ T, x: -8, s: 120, v: 30, dir: -1, yaw: 0 }], { x: 0, s: 100 }, .1); expect(toward.mz).toBeCloseTo(3);
  });
});
it('REQ-078.a modes and switches', () => {
  const run = (m, t = TECH, s = 'modern') => effects(GRAPHICS[m].draw, t, s);
  expect(run('performance')).toMatchObject({ blur: 0, shade: false }); expect(run('balanced').blur).toBeGreaterThan(0); expect(run('quality').blur).toBeGreaterThan(run('balanced').blur); expect(run('quality').shade).toBe(true); expect(run('ultra').blur).toBeGreaterThanOrEqual(run('quality').blur);
  for (const m of Object.keys(GRAPHICS)) { expect(run(m, { ...TECH, motionBlur: 0 }).blur).toBe(0); expect(run(m, { ...TECH, occlusion: 0 }).shade).toBe(false); expect(run(m, { ...TECH, headBeams: 0 }).shine).toBe(false); expect(run(m, TECH, 'sixteen')).toMatchObject({ blur: 0, shade: false }); }
});
it('REQ-080.a snow on the car', () => {
  const drive = (c, o, sec) => { for (let i = 0; i < sec * 30; i++) cake(c, o, 1 / 30); return c; }, c = drive({ snow: 0, dust: 0 }, { snow: 1, v: 25 }, 90);
  expect(c.snow).toBeGreaterThan(.5); expect(c.snow).toBeLessThanOrEqual(1); expect(drive({ snow: 0, dust: 0 }, { snow: 1, v: 0, cover: true }, 300).snow).toBe(0); expect(drive({ ...c }, { rain: 1, v: 20 }, 60).snow).toBe(0);
  expect(drive({ snow: 0, dust: 0 }, { dust: 1, v: 25 }, 90).dust).toBeGreaterThan(.4); expect(drive({ snow: 0, dust: .8 }, { rain: 1, wet: 1, v: 20 }, 60).dust).toBe(0);
});
it('EC-1 damaged numbers', () => { for (const bad of [NaN, Infinity, undefined, -1]) { expect(smear({ dt: bad, moved: .4, turned: 0 })).toBe(0); expect(smear({ dt: 1 / 60, moved: bad, turned: 0 })).toBe(0); } });
