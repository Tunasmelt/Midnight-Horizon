// FEAT-039. How much things shine and glow, as numbers.
import { describe, it, expect } from 'vitest';
import { LIGHTS, MIXES, CAP, cleanLight, mixOf, lightNow, capped } from '../../js/light.js';

const KEYS = ['paint', 'road', 'glow', 'sun', 'lamps', 'bright'];
/** What each slider stands for, in what the renderer is told. */
const SAYS = { paint: ['coat', 'carEnv', 'glass'], road: ['wet', 'world'], glow: ['bloom'], sun: ['halo', 'shafts'], lamps: ['lamps'], bright: ['exposure'] };
describe('REQ-121 calm by itself', () => {
  it('REQ-121.a under the limits', () => {
    const n = lightNow(MIXES.calm.values), g = lightNow(MIXES.glossy.values); expect(n.coat).toBeLessThanOrEqual(.4); expect(n.coatRough).toBeGreaterThanOrEqual(.28); expect(n.paintRough).toBeGreaterThanOrEqual(.5); expect(n.wet).toBeLessThanOrEqual(.45); expect(n.world).toBeLessThanOrEqual(.45); expect(n.bloom).toBeLessThanOrEqual(.5); expect(n.halo).toBeLessThanOrEqual(.5); expect(n.shafts).toBeLessThanOrEqual(.09);
    for (const k of ['coat', 'wet', 'world', 'bloom', 'halo', 'shafts']) expect(n[k], k).toBeLessThan(g[k] * .5);
  });
  it('REQ-121.b a cap on what is thrown back', () => { let was = -1; for (let v = 0; v < 60; v += .05) { const c = capped(v); expect(c).toBeGreaterThan(was); expect(c).toBeLessThanOrEqual(v + 1e-9); if (v < CAP) expect(c).toBeCloseTo(v, 9); else expect(capped(v * 2)).toBeLessThan(c * 2); was = c; } expect(capped(50)).toBeLessThan(CAP * 2); });
});
describe('REQ-122 in the player\'s hands', () => {
  it('REQ-122.a six sliders that only raise their own', () => {
    expect(Object.keys(LIGHTS)).toEqual(KEYS); const usual = MIXES.calm.values, base = lightNow(usual);
    for (const k of KEYS) { expect(LIGHTS[k].name.length).toBeGreaterThan(3); let was = null; for (let v = 0; v <= 1.0001; v += .1) { const n = lightNow({ ...usual, [k]: Math.min(1, v) }); for (const s of SAYS[k]) { expect(Number.isFinite(n[s]), s).toBe(true); if (was) expect(n[s], `${k} ${s}`).toBeGreaterThan(was[s]); } for (const o of KEYS) if (o !== k) for (const s of SAYS[o]) expect(n[s], `${k} leaves ${s}`).toBe(base[s]); was = n; } }
    const none = lightNow(Object.fromEntries(KEYS.map(k => [k, 0]))); for (const s of ['coat', 'wet', 'world', 'bloom', 'halo', 'shafts']) expect(none[s], s).toBeLessThanOrEqual(s === 'world' ? .02 : 1e-9);
  });
  it('REQ-122.b ready-made mixes', () => { expect(Object.keys(MIXES)).toEqual(['matt', 'calm', 'glossy']); for (const [id, m] of Object.entries(MIXES)) expect(mixOf(m.values)).toBe(id); expect(mixOf({ ...MIXES.calm.values, sun: .99 })).toBe('own'); expect(mixOf(cleanLight(undefined))).toBe('calm'); });
  it('REQ-122.c nonsense becomes usual', () => { const c = MIXES.calm.values; for (const bad of [null, 3, 'x', [], { paint: 'a', road: NaN, glow: null }]) expect(cleanLight(bad)).toEqual(c); expect(cleanLight({ paint: 7, sun: -2, lamps: .3, other: 1 })).toEqual({ ...c, paint: 1, sun: 0, lamps: .3 }); });
});
it('EC-1 still a sun, still a road', () => { const n = lightNow({ ...MIXES.calm.values, sun: 0, lamps: 0 }); expect(n.disc).toBeGreaterThan(.2); expect(n.lamps).toBeGreaterThanOrEqual(.4); expect(lightNow({ ...MIXES.calm.values, bright: 0 }).exposure).toBeGreaterThanOrEqual(.6); });
