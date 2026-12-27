// Smaller promises behind FEAT-021.
import { describe, it, expect } from 'vitest';
import { newHurt, blow, smoke, shape, lie, throwUp, tumble, toughness } from '../../js/city/wreck.js';
import { buildCity } from '../../js/city/map.js';
import { Cop } from '../../js/city/police.js';
import { spot } from '../../js/city/atlas.js';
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

// What the review of FEAT-021 found, kept from coming back.
describe('review', () => {
  const pass = (s, b, sec) => { for (let i = 0; i < 120 * sec; i++) { s.step(1 / 120, s.extra || []); if (b.s > 292 || Math.abs(b.x - 500) > 20) return i / 120; } return null; };
  it('a wreck that died in a junction does not hold the cross street', () => {
    const s = new Streets([T]), b = s.make([5, 2], [5, 3], 20, { lane: 0 }), w = s.make([4, 3], [5, 3], 0), way = { ...w.road, kind: 'junction', b: [5, 3], turn: 0 }; Object.assign(w, { road: way, from: Math.PI / 2, fromB: way.b, x: 545, s: 297, vx: 0, vs: 0, hurt: { ...newHurt(), dead: true, all: 1 } }); s.cars = [w, b]; expect(pass(s, b, 60)).not.toBe(null);
  });
  it('traffic goes round a wrecked police car and a parked car in the lane', () => {
    for (const police of [true, false]) { const s = new Streets([T]), b = s.make([5, 2], [5, 3], 10, { lane: 0 }), at = { x: b.x, s: b.s + 25, yaw: 0, v: 0, hit: 0, vx: 0, vs: 0 }; s.cars = [b]; if (police) s.extra = [{ ...at, len: 4.9, wid: 1.8, hurt: { ...newHurt(), dead: true } }]; else s.cars.push(Object.assign(s.make([5, 2], [5, 3], 0), { ...at, parked: true })); expect(pass(s, b, 75), `${police}`).not.toBe(null); }
  });
  const cop = () => new Cop({ id: 'c', T: { id: 't_police', wd: 1.8, ln: 4.9 }, at: { x: 503, s: 300, yaw: 0 }, seed: 4 }), me = { x: 503, s: 330, yaw: 0, v: 0, len: 4.9, wid: 1.8 };
  it('a wrecked police car slides, rolls and comes to rest', () => { const c = cop(); c.hurt = { ...newHurt(), dead: true, all: 1 }; Object.assign(c, { vs: 12, vx: 0, hit: .7 }); throwUp(c, 24, 1); for (let i = 0; i < 1200; i++) c.drive(1 / 120, me, []); expect(c.s).toBeGreaterThan(302); expect(c.hop).toBe(0); expect(Math.abs(c.vs)).toBeLessThan(.1); expect(c.hit).toBeLessThanOrEqual(0); });
  it('a thrown police car never drives on its roof', () => { const c = cop(); c.after = true; c.hurt = newHurt(); throwUp(c, 24, 1); for (let i = 0; i < 900; i++) c.drive(1 / 120, me, []); expect(c.hop).toBe(0); expect(c.over === 0 || c.hurt.dead).toBe(true); });
  it('police leave a car alone that has stopped', () => { const c = cop(); c.watch(1 / 60, me, true); expect(c.after).toBe(true); let end = null; for (let i = 0; i < 60 * 12 && end === null; i++) { c.drive(1 / 60, me, []); end = c.watch(1 / 60, me, false); } expect(end).toBe(false); });
  it('three crashes at 70 km/h finish every player car', () => { for (const mass of [1, 1.7, 3.2]) { const h = newHurt(); for (let i = 0; i < 3; i++) blow(h, { into: 70 / 3.6 }, { tough: toughness(mass, true) }); expect(h.dead, `${mass}`).toBe(true); } });
  it('with dents only a thrown car lands on its wheels', () => { const c = { hurt: newHurt() }; blow(c.hurt, { into: 30 }, { end: false }); throwUp(c, 30, 1); for (let i = 0; i < 1200; i++) tumble(c, 1 / 120); expect(c.over).toBe(0); expect(c.hurt.dead).toBe(false); });
  it('a marker always stands in a street', () => { for (let x = 5; x < 1000; x += 37) for (let y = 5; y < 1000; y += 41) { const m = spot({ x, s: y }); expect(m.x % 100 === 0 || m.s % 100 === 0, `${x} ${y}`).toBe(true); } });
});
