// FEAT-059. Heat, duties and a shared last sight.
import { describe, it, expect } from 'vitest';
import * as heat from '../../js/city/heat.js';
import { Cop } from '../../js/city/police.js';
import { Rival } from '../../js/city/rival.js';

const T = { id: 't_police', wd: 1.8, ln: 4.9 }, DT = 1 / 60, me = { x: 504, s: 660, yaw: 0, v: 20, len: 4.9, wid: 1.8 };
const cars = at => at.map(([x, s], i) => new Cop({ id: `c${i}`, T, at: { x, s, yaw: 0 }, seed: i + 1 }));
const force = n => { const f = new heat.Force(); f.add('wreck', true); while (f.level < n) f.add('wreck'); return f; };
const SPOTS = [[504, 630], [404, 650], [604, 700], [504, 800], [404, 800], [604, 560], [304, 700]];

describe('REQ-175 heat', () => {
  it('REQ-175.a up to five, and only when somebody knows', () => { const f = new heat.Force(); for (const w of ['thing', 'car', 'wreck', 'person', 'police', 'nonsense']) f.add(w); expect(f.level).toBe(0); f.add('car', true); expect(f.level).toBe(1); let was = 1; const seen = new Set([1]); for (let i = 0; i < 60; i++) { f.add('car'); expect(f.level).toBeGreaterThanOrEqual(was); expect(f.level - was).toBeLessThanOrEqual(1); was = f.level; seen.add(was); } expect([...seen]).toEqual([1, 2, 3, 4, 5]); });
  it('REQ-175.b it cools', () => { const f = force(3), c = cars([[104, 100], [204, 100], [304, 100], [104, 200]]); let t = 0; for (; t < 90 && f.heat > 0; t += DT) f.step(DT, me, c); expect(f.level).toBe(0); expect(t).toBeGreaterThan(8); expect(t).toBeLessThan(60); expect(c.every(q => !q.order)).toBe(true); });
});
describe('REQ-176 together', () => {
  it('REQ-176.a a duty each', () => { let was = 0; for (let n = 1; n <= 5; n++) { const f = force(n), c = cars(SPOTS); c[0].after = true; f.step(DT, me, c); const team = c.filter(q => q.order); expect(team.length).toBeGreaterThanOrEqual(Math.max(was, n)); was = team.length; expect(team.every(q => q.after && q.lights)).toBe(true); const jobs = team.map(q => q.duty); expect(jobs.filter(j => j === 'chase').length).toBeGreaterThan(0); if (n < 5) expect(new Set(jobs).size).toBe(jobs.length); if (n > 1) { const a = team.find(q => q.duty === 'ahead').order; expect(a.s).toBeGreaterThan(me.s); expect(Math.abs(a.x - me.x)).toBeLessThan(10); } if (n > 3) { const l = team.find(q => q.duty === 'left').order, r = team.find(q => q.duty === 'right').order; expect(l.x).toBeLessThan(me.x - 50); expect(r.x).toBeGreaterThan(me.x + 50); } } });
  it('REQ-176.b what one sees all know', () => {
    const f = force(3), c = cars([[504, 640], [204, 200], [804, 900]]); c[0].after = true; f.step(DT, me, c); expect(f.seen).toBe(true); expect(c[1].order).toBeTruthy(); expect(c[2].order).toBeTruthy();
    const gone = { ...me, x: 104, s: 104 }; c[0].s = 700; c[1].x = 804; for (let t = 0; t < 7; t += DT) f.step(DT, gone, c); expect(f.seen).toBe(false); const o = c.filter(q => q.order).map(q => q.order); expect(o.length).toBeGreaterThan(1); expect(o.every(q => q.role === 'search')).toBe(true); for (const q of o) { expect(Math.hypot(q.x - 504, q.s - 700)).toBeLessThan(330); expect(Math.hypot(q.x - gone.x, q.s - gone.s)).toBeGreaterThan(200); } expect(new Set(o.map(q => `${q.x},${q.s}`)).size).toBeGreaterThan(1);
  });
  it('EC-1 a wreck hands its duty on', () => { const f = force(2), c = cars(SPOTS.slice(0, 3)); c[0].after = true; f.step(DT, me, c); const chaser = c.find(q => q.duty === 'chase'); chaser.hurt = { at: [1, 1, 1, 1], all: 1, dead: true }; f.step(DT, me, c); expect(chaser.order).toBe(null); expect(c.some(q => q !== chaser && q.duty === 'chase' && q.order)).toBe(true); });
  it('EC-2 he turns round', () => { const f = force(2), c = cars(SPOTS); c[0].after = true; f.step(DT, me, c); const a = c.find(q => q.duty === 'ahead').order.s; f.step(DT, { ...me, yaw: Math.PI }, c); const b = c.find(q => q.duty === 'ahead').order.s; expect(a).toBeGreaterThan(me.s); expect(b).toBeLessThan(me.s); });
});
it('REQ-177.a back out first', () => { const r = new Rival({ id: 'r', name: 'r', T, col: [1, 1, 1], at: { x: 503, s: 330, yaw: 0 }, skill: .9 }), goal = { x: 500, s: 700 }; let back = 0, jump = 0; for (let t = 0; t < 2.6; t += DT) { const [x, s] = [r.x, r.s]; if (!(r.v < 0) && s > 331) { r.v = 0; r.s = 331; } r.step(DT, goal, [], true); if (r.v < -1) back += DT; jump = Math.max(jump, Math.hypot(r.x - x, r.s - s)); if (back && !(r.v < 0)) break; } expect(back).toBeGreaterThan(.3); expect(jump).toBeLessThan(3); expect(r.s).toBeLessThan(330.5); });
