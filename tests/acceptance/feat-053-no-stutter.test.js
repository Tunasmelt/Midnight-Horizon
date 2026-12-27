// FEAT-053. Only what is seen, and costly work a little at a time.
import { describe, it, expect } from 'vitest';
const { inPicture = () => null, LightClock = class { due() {} }, Portions = class { start() {} step() {} } } = await import('../../js/city/view.js').catch(() => ({}));

describe('REQ-148 what can be seen', () => {
  it('REQ-148.a nobody in the picture is missing, half of the others are', () => {
    for (let a = 0; a < 6.28; a += .37) for (const half of [.5, .75, 1.1]) {
      const eye = { x: 40, z: -7, yaw: a, half, down: 0 }; let kept = 0, all = 0;
      for (let i = 0; i < 900; i++) { const b = i * 2.399, d = 3 + (i % 97), x = eye.x + Math.sin(b) * d, z = eye.z - Math.cos(b) * d, off = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), seen = inPicture(eye, x, z); all++; if (seen) kept++; if (off < half) expect(seen, `${a} ${b}`).toBe(true); }
      if (half < 1) expect(kept / all).toBeLessThan(.5);
    }
  });
});
describe('REQ-149 a little at a time', () => {
  it('REQ-149.a the light on paint', () => {
    const c = new LightClock; expect(c.due(0, [1, .5, 0])).toBe(true); for (let t = .1; t < 60; t += .1) expect(c.due(t, [1.001, .5, 0])).toBe(false);
    let n = 0; for (let t = 60; t < 90; t += 1 / 60) if (c.due(t, [1 + (t - 60) / 30, .5, 0])) n++; expect(n).toBeGreaterThan(2); expect(n).toBeLessThanOrEqual(11);
    c.due(100, [2, .5, 0]); expect(c.due(100.1, [.2, .5, 1], true)).toBe(true); expect(c.due(100.2, [.2, .5, 1], true)).toBe(false);
  });
  it('REQ-149.b one portion for each picture', () => {
    const done = [], p = new Portions, jobs = [...'abcdefgh'].map(k => [k, () => done.push(k)]); p.start(jobs); expect(done).toEqual([]); p.step(); expect(done).toEqual(['a']); p.step(); p.step(); expect(done.length).toBe(3);
    p.start(jobs); for (let i = 0; i < 20; i++) p.step(); expect(new Set(done).size).toBe(8); expect(done.length).toBe(11);
    // Asked again and again, everything still gets its turn.
    const often = []; for (let i = 0; i < 80; i++) { if (i % 3 === 0) p.start(jobs.map(([k]) => [k, () => often.push(k)])); p.step(); } expect(new Set(often).size).toBe(8);
  });
});
it('EC-1 straight down, or no angle', () => { for (const eye of [{ x: 0, z: 0, yaw: NaN, half: .6, down: 0 }, { x: 0, z: 0, yaw: 0, half: .6, down: 1.4 }, { x: 0, z: 0, yaw: 0, half: NaN, down: 0 }]) for (const z of [90, -90]) expect(inPicture(eye, 5, z)).toBe(true); });
it('EC-2 the other side of the city', () => { const done = [], p = new Portions; p.start([['a', () => done.push('a')], ['b', () => done.push('b')]], true); expect(done).toEqual(['a', 'b']); p.step(); expect(done.length).toBe(2); });
