// FEAT-060. Buildings of many kinds, and the plate.
import { describe, it, expect } from 'vitest';
import { buildCity } from '../../js/city/map.js';
import * as b from '../../js/city/build.js';
import * as plan from '../../js/city/plan.js';

const city = buildCity(), all = b.build(city), by = new Map; for (const p of all) (by.get(p.no) || by.set(p.no, []).get(p.no)).push(p);
describe('REQ-178 buildings', () => {
  it('REQ-178.a styles and forms', () => { const n = {}; for (const l of by.values()) n[l[0].style] = (n[l[0].style] || 0) + 1; const total = by.size; expect(total).toBe(city.houses.filter(h => !h.y).length); expect(Object.keys(n).length).toBeGreaterThanOrEqual(15); for (const k in n) expect(n[k] / total, k).toBeLessThan(.2); expect(new Set(all.map(p => p.form))).toEqual(new Set(b.FORMS)); });
  it('REQ-178.b on its plot', () => { for (const [no, list] of by) { const h = city.houses[no]; for (const p of list) { for (const k of ['x', 'y', 's', 'w', 'h', 'd']) expect(Number.isFinite(p[k])).toBe(true); expect(Math.min(p.w, p.h, p.d)).toBeGreaterThan(0); if (p.y > 3) continue; const turned = Math.abs(Math.sin(p.yaw)) > .5, w = turned ? p.d : p.w, d = turned ? p.w : p.d; expect(Math.abs(p.x - h.x) + w / 2, p.style).toBeLessThanOrEqual(h.w / 2 + .3); expect(Math.abs(p.s - h.s) + d / 2, p.style).toBeLessThanOrEqual(h.d / 2 + .3); } const foot = list.find(p => p.y === 0 && p.form === 'box'); expect(foot.w).toBeCloseTo(h.w, 5); expect(foot.d).toBeCloseTo(h.d, 5); } });
  it('REQ-178.c walls from photographs', () => { expect(new Set(all.filter(p => p.look >= 8).map(p => p.look)).size).toBeGreaterThanOrEqual(10); for (const p of all) expect(p.look).toBeLessThan(8 + b.WALLS.length); });
  it('EC-1 a narrow plot', () => { const city = { houses: [5, 7, 8.5].map((w, i) => ({ x: 250 + i * 30, s: 350, w, d: 30, h: 30, look: 0, tint: [1, 1, 1], lit: .7, y: 0, seed: .3 })) }; for (let s = 0; s < 60; s++) for (const p of b.build(city, s)) { expect(p.style).not.toMatch(/corner|court/); expect(p.w).toBeGreaterThan(0); expect(p.d).toBeGreaterThan(0); } });
  it('EC-2 the same again', () => { expect(all.length).toBeGreaterThan(2000); expect(b.build(city)).toEqual(all); });
});
it('REQ-179.a the plate', () => {
  const { w, h } = plan.PLATE, me = { x: 500, s: 500, yaw: .8 }, k = h / plan.SPAN; expect(w).toBeGreaterThan(h);
  for (let a = 0; a < 6.28; a += .13) { const near = plan.onPlate(me, { x: 500 + Math.sin(a) * 40, s: 500 + Math.cos(a) * 40 }), far = plan.onPlate(me, { x: 500 + Math.sin(a) * 900, s: 500 + Math.cos(a) * 900 }, 9); expect(near.out).toBe(false); expect(Math.hypot(near.x, near.y)).toBeCloseTo(40 * k, 5); expect(far.out).toBe(true); expect(Math.sin(Math.atan2(far.y, far.x) - Math.atan2(near.y, near.x))).toBeCloseTo(0, 4); expect(Math.abs(far.x)).toBeLessThanOrEqual(w / 2 - 8.9); expect(Math.abs(far.y + (plan.LOW - .5) * h)).toBeLessThanOrEqual(h / 2 - 8.9); }
  const up = plan.onPlate(me, { x: 500 + Math.sin(.8) * 30, s: 500 + Math.cos(.8) * 30 }); expect(up.x).toBeCloseTo(0, 5); expect(up.y).toBeLessThan(0);
});
