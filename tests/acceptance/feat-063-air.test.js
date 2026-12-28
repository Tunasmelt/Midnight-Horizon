// FEAT-063. A helicopter and spikes at high heat.
import { describe, it, expect } from 'vitest';
import { buildCity } from '../../js/city/map.js';
import { CALLS, Chopper, SPIKES, Strips, flats, roofs } from '../../js/city/air.js';
import { Force } from '../../js/city/heat.js';
const DT = 1 / 60, city = buildCity(), go = (H, me, level, sec, each) => { const out = []; for (let t = 0; t < sec; t += DT) { me.x += Math.sin(me.yaw) * me.v * DT; me.s += Math.cos(me.yaw) * me.v * DT; const n = H.step(DT, me, level, { x: me.x, s: me.s }); if (n) out.push(n); each?.(); } return out; };
describe('REQ-189 the helicopter', () => {
  it('REQ-189.a comes at heat five, finds the car, keeps its light on it and flies home when the heat is low', () => {
    const H = new Chopper(city), me = { x: 503, s: 100, yaw: 0, v: 0 }; expect(go(H, me, CALLS - 1, 3)).toEqual([]); expect(H.here).toBe(false); expect(go(H, me, CALLS, 25)).toEqual(['comes']); expect(H.sees).toBe(true);
    me.v = 24; let seen = 0, n = 0; go(H, me, CALLS, 14, () => { n++; seen += H.sees; }); expect(seen / n).toBeGreaterThan(.9); me.v = 0; expect(go(H, me, 1, 20)).toEqual(['leaves']); expect(H.here).toBe(false);
  });
  it('REQ-189.b does not see into an alley, below a roof or into a tunnel, and what it sees the cars know', () => {
    const H = new Chopper(city), me = { x: 503, s: 100, yaw: 0, v: 0 }; go(H, me, CALLS, 25); me.cover = 'roof'; go(H, me, CALLS, 1); expect(H.sees).toBe(false);
    const F = new Force(); F.heat = 5; F.step(DT, { ...me, spotted: true }, []); expect(F.seen).toBe(true); F.step(DT, { ...me, spotted: false }, []); expect(F.seen).toBe(false);
  });
  it('REQ-189.c flies over every roof on its way', () => { const H = new Chopper(city), me = { x: 503, s: 610, yaw: 0, v: 16 }; go(H, me, CALLS, 12); let low = 1e9; go(H, me, CALLS, 12, () => { low = Math.min(low, H.y - roofs(city, H.x, H.s, 1)); }); expect(low).toBeGreaterThan(3); });
});
describe('REQ-190 spikes', () => {
  const block = () => ({ x: 500, s: 300, v: 0, order: { hold: true } }), me = o => ({ x: 503, s: 250, yaw: 0, v: 20, y: 0, ...o });
  it('REQ-190.a a car that blocks the road at heat four throws one, across the way', () => { const S = new Strips(); expect(S.lay(block(), me(), SPIKES - 1)).toBe(null); const q = S.lay(block(), me(), SPIKES); expect(q.s).toBeLessThan(300); expect(Math.abs(Math.sin(q.yaw))).toBeCloseTo(1); const c = block(); S.lay(c, me(), SPIKES); expect(S.lay(c, me(), SPIKES)).toBe(null); });
  it('REQ-190.b driving over it takes the tyres, at any speed; going round it or jumping over it does not', () => {
    const run = o => { const S = new Strips(), c = block(), m = me(o); S.lay(c, me(), SPIKES); const got = new Set(); for (let k = 0; k < 6e3 && m.s < 320; k++) { m.s += m.v / 120; for (const i of S.step(1 / 120, m)) got.add(i); } return got.size; };
    for (const v of [3, 20, 60]) expect(run({ v, x: 501 }), `${v}`).toBe(4); expect(run({ x: 508 })).toBe(0); expect(run({ x: 501, y: 1 })).toBe(0);
  });
  it('REQ-190.c each flat tyre costs some pull, speed and grip, and one side pulls', () => { expect(flats([])).toEqual({ power: 1, top: 1, grip: 1, pull: 0 }); const a = flats([1]), b = flats([0, 1, 2, 3]); expect(a.top).toBeLessThan(1); expect(b.top).toBeLessThan(a.top); expect(b.top).toBeGreaterThan(.3); expect(a.pull).toBeGreaterThan(0); expect(flats([0]).pull).toBeLessThan(0); expect(b.pull).toBe(0); });
});
it('EC-1 the chase ends while the helicopter is on its way: it turns round', () => { const H = new Chopper(city), me = { x: 503, s: 100, yaw: 0, v: 0 }; go(H, me, CALLS, 2); expect(go(H, me, 0, 40)).toEqual(['leaves']); expect(H.here).toBe(false); H.calm(); expect(H.sees).toBe(false); });
it('EC-2 strips do not lie there for ever', () => { const S = new Strips(), c = { x: 500, s: 300, v: 0, order: { hold: true } }; S.lay(c, { x: 503, s: 250 }, SPIKES); for (let t = 0; t < 40; t += .1) S.step(.1, { x: 503, s: 250, yaw: 0, v: 0 }); expect(S.list.length).toBe(0); });
