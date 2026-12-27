// FEAT-032. What the lamps of other cars show, without graphics.
import { describe, expect, it } from 'vitest';
import { lampsOf, siren } from '../../js/lamps.js';

const S = { long: 4.9, wide: 1.8, t: 0 }, lit = (c, o) => lampsOf({ brake: 0, ...c }, { ...S, way: 0, night: 1, ...o }), front = l => l.glows.filter(g => g[0] > 0), back = l => l.glows.filter(g => g[0] < -1), hurt = (...at) => ({ hurt: { at, all: .5, dead: false } });

describe('REQ-106 nothing glares', () => {
  it('REQ-106.a brightness has a ceiling', () => { for (let way = -1; way <= 1; way += .1) for (let t = 0; t < 2; t += .03) for (const night of [0, 1]) { for (const g of lit({ brake: 1 }, { way, t, night }).glows) expect(Math.max(...g.slice(4))).toBeLessThanOrEqual(1); for (const g of lit({ police: true, lights: true, seed: .4 }, { way, t, night }).glows) expect(Math.max(...g.slice(4))).toBeLessThanOrEqual(1.5); } });
});
describe('REQ-107 lamps point somewhere', () => {
  it('REQ-107.a front from the front, back from the back', () => { expect(front(lit({}, { way: 1 })).length).toBe(2); expect(back(lit({}, { way: 1 })).length).toBe(0); expect(front(lit({}, { way: -1 })).length).toBe(0); expect(back(lit({}, { way: -1 })).length).toBe(2); expect(front(lit({}, { way: 1 }))[0][4]).toBeGreaterThan((front(lit({}, { way: .4 }))[0]?.[4] ?? 0) * 2); });
  it('REQ-107.b broken, wrecked, parked, braking', () => {
    expect(front(lit(hurt(.9, 0, 0, 0), { way: 1 })).map(g => Math.sign(g[1]))).toEqual([1]); expect(back(lit(hurt(0, 0, 0, .9), { way: -1 })).map(g => Math.sign(g[1]))).toEqual([-1]);
    expect(lit({ hurt: { at: [0, 0, 0, 0], all: 1, dead: true }, brake: 1 }, { way: 1 })).toEqual({ glows: [], pools: [] }); expect(lit({ parked: true }, { way: 1 }).glows).toEqual([]); expect(lit({}, { way: -1, night: 0 }).glows).toEqual([]); expect(back(lit({ brake: 1 }, { way: -1, night: 0 })).length).toBe(2);
  });
  it('REQ-107.c light on the road', () => { const p = lit({ brake: 1 }).pools; expect(p.some(q => q[0] > 5 && !q[7])).toBe(true); expect(p.some(q => q[0] < -2 && q[4] > q[5] * 5)).toBe(true); expect(lit({ brake: 1 }, { near: false }).pools).toEqual([]); });
});
describe('REQ-108 police', () => {
  it('REQ-108.a in turn, and not too fast', () => { for (const seed of [0, .3, .9]) { let on = false, flashes = 0, blue = 0, red = 0; for (let t = 0; t < 10; t += .002) { const [a, b] = siren(t, seed); expect(Math.min(a, b)).toBe(0); blue += a; red += b; const now = Math.max(a, b) > .5; if (now && !on) flashes++; on = now; } expect(flashes).toBeLessThanOrEqual(31); expect(flashes).toBeGreaterThan(15); expect(blue).toBeGreaterThan(300); expect(red).toBeGreaterThan(300); } });
  it('REQ-108.b not in step', () => { let same = 0, n = 0; for (let t = 0; t < 10; t += .01) { n++; if ((siren(t, .13)[0] > .5) === (siren(t, .37)[0] > .5)) same++; } expect(same / n).toBeLessThan(.95); });
});
it('EC-1 upside down', () => expect(lit({ over: Math.PI, brake: 1, police: true, lights: true }, { way: 1 })).toEqual({ glows: [], pools: [] }));
