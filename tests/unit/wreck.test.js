// Smaller promises behind FEAT-021.
import { describe, it, expect } from 'vitest';
import { newHurt, blow, smoke, shape, lie } from '../../js/city/wreck.js';
import { buildCity } from '../../js/city/map.js';
import { Rival } from '../../js/city/rival.js';
import { Streets } from '../../js/city/streets.js';

const T = { id: 't_sedan', w: 1, wd: 1.8, ln: 4.9 }, city = buildCity();
describe('damage', () => {
  it('smokes more the worse it gets', () => { const h = newHurt(); expect(smoke(h)).toBe(''); h.all = .5; expect(smoke(h)).toBe('steam'); h.all = .8; expect(smoke(h)).toBe('dark'); h.dead = true; expect(smoke(h)).toBe('fire'); });
  it('tells the graphics card who is burnt out, even without a dent in front', () => { const h = newHurt(); expect(shape(h)[0]).toBe(0); h.dead = true; expect(shape(h)[0]).toBeLessThan(0); });
  it('never puts a rolled car below the road', () => { for (let a = 0; a < 6.3; a += .1) expect(lie(a, 1.8, 1.45).y).toBeGreaterThan(-1e-9 + Math.min(0, Math.cos(a) * -1.45)); expect(lie(0, 1.8, 1.45).y).toBeCloseTo(0); expect(lie(Math.PI, 1.8, 1.45).y).toBeCloseTo(1.45); });
});
it('a wrecked rival goes on in a fresh car', () => {
  const r = new Rival({ id: 'a', name: 'A', T, col: [0, 0, 0], at: { x: 503, s: 210, yaw: 0 } }), goal = { x: 500, s: 700 }; r.hurt = newHurt(); blow(r.hurt, { into: 90 }); expect(r.hurt.dead).toBe(true);
  for (let i = 0; i < 120 * 12; i++) r.step(1 / 120, goal, [], true); expect(r.hurt).toBe(null); expect(r.s).toBeGreaterThan(300);
});
it('a thrown car is stopped by a house, and passes its blow on', () => {
  const s = new Streets([T]); s.city = city; const a = s.make([5, 2], [5, 3], 10), b = s.make([5, 2], [5, 3], 50); s.cars = [a, b]; Object.assign(a, { vx: 30, vs: 0, hit: .7 });
  let wall = false; for (let i = 0; i < 120; i++) { a.hit = .5; s.step(1 / 120); wall ||= s.crashes.splice(0).some(c => c.a === a && !c.b); } expect(wall).toBe(true); expect(a.x).toBeLessThan(515);
  Object.assign(a, { x: b.x, s: b.s - 5.6, vx: 0, vs: 24, hit: .7 }); let both = false; for (let i = 0; i < 60; i++) { s.step(1 / 120); both ||= s.crashes.splice(0).some(c => c.a === a && c.b === b); } expect(both).toBe(true); expect(b.hit > 0 || b.oy !== 0).toBe(true);
});
