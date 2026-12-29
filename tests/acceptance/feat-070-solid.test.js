// FEAT-070. Every car is solid for every other, also with damage off, and a getaway can be won.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { touch } from '../../js/city/bump.js';
import * as R from '../../js/city/rival.js';
import { Cop } from '../../js/city/police.js';
import { newHurt } from '../../js/city/wreck.js';
import { Harm } from '../../js/harm.js';
import { Jobs } from '../../js/city/jobs.js';
import { Work } from '../../js/city/work.js';
const js = import.meta.glob('../../js/*.js'), X = (await js['../../js/shunt.js']?.()) ?? {}, T = { id: 't', ln: 4.6, wd: 1.8 };
const car = (x, s, vs, more) => ({ x, s, yaw: 0, len: 4.6, wid: 1.8, mass: 1.4, vx: 0, vs, ...more }), after = (a, h) => ({ ...a, x: a.x + h.dx, s: a.s + h.ds, vx: a.vx + h.vx, vs: a.vs + h.vs });
describe('REQ-212 cars are solid', () => {
  it('REQ-212.a after one blow two cars part instead of sticking together', () => { for (const fast of [21, 25, 35, 55]) { const a = car(0, 0, fast), b = car(.3, 4.2, 20), h = X.shunt(a, b), A = after(a, h.a), B = after(b, h.b); expect(h.into).toBeCloseTo(fast - 20, 5); if (h.into > 1.5) expect(B.vs - A.vs).toBeGreaterThan(0); expect(touch(A, B)?.deep || 0).toBeLessThan(.02); expect(X.shunt(A, B)?.into || 0).toBeLessThan(.6); } });
  it('REQ-212.b the heavy one hardly moves, the light one does', () => { const h = X.shunt(car(0, 0, 30), car(0, 4.3, 20, { mass: X.weight(12) })); expect(Math.abs(h.a.vs)).toBeGreaterThan(3 * Math.abs(h.b.vs)); });
  it('REQ-212.c rivals and police cannot stand inside each other', () => { const a = new R.Rival({ id: 'a', name: 'A', T, col: [1, 1, 1], at: { x: 200, s: 220, yaw: 0 } }), b = new R.Rival({ id: 'b', name: 'B', T, col: [1, 1, 1], at: { x: 200.5, s: 223, yaw: 0 } }), cop = new Cop({ id: 'c', T, at: { x: 201, s: 226, yaw: 0 } }), all = [a, b, cop]; a.v = 20; for (let k = 0; k < 12; k++) R.among(all); const box = c => ({ x: c.x, s: c.s, yaw: c.yaw, len: 4.6, wid: 1.8 }); for (const [p, q] of [[a, b], [b, cop], [a, cop]]) expect(touch(box(p), box(q))?.deep || 0).toBeLessThan(.05); });
});
it('REQ-213.a with damage off a crash still throws cars and sparks, and nothing breaks', () => {
  const p = { lat: 5, s: 0, v: 25, yaw: 0, len: 4.9, wid: 1.8, C: { mass: 1.3, paint: [1, 1, 1] }, hurt: newHurt(), dent() {}, mend() {}, emit() {} }, c = { x: 5, s: 5, v: 10, vx: 0, dir: 1, seed: .3, col: [1, 0, 0], T }, g = { traffic: { group: new THREE.Group(), cars: [c] }, town: { on: false }, set: { damage: 'off' }, player: p, ui: { toast() {} }, recover() {} }; g.harm = new Harm(g); let sparks = 0; const puff = g.harm.bits.puff.bind(g.harm.bits); g.harm.bits.puff = (k, ...r) => { if (k === 'spark') sparks++; return puff(k, ...r); };
  for (let i = 0; i < 5; i++) g.harm.hear({ into: 19, on: { side: 0, along: 1 }, q: c, part: .5, theirs: { side: 0, along: -1 } });
  expect(sparks).toBeGreaterThan(5); expect(c.up !== undefined || c.hop > 0).toBe(true); expect(c.hurt?.dead || false).toBe(false); expect(p.hurt.all).toBe(0);
});
describe('REQ-214 a getaway can be won', () => {
  const chase = (me, sec) => { const c = new Cop({ id: 'c', T, at: { x: 200, s: 220, yaw: 0 } }); c.after = c.lights = true; let end = null; for (let t = 0; t < sec && end === null; t += 1 / 60) if (c.watch(1 / 60, me, false) === false) end = c.why ?? 'over'; return end; };
  it('REQ-214.a a police car says whether it lost him or has him', () => { expect(chase({ x: 900, s: 900, v: 30 }, 30)).toBe('lost'); expect(chase({ x: 205, s: 222, v: 0 }, 30)).toBe('stood'); });
  it('REQ-214.b with a crew on board standing still for a moment is not the end', () => { expect(chase({ x: 205, s: 222, v: 0, nerve: 9 }, 6)).toBe(null); expect(chase({ x: 205, s: 222, v: 0, nerve: 9 }, 12)).toBe('stood'); });
  it('REQ-214.c the crew has time to get in', () => { const caught = time => { const jobs = new Jobs(() => .5), said = []; jobs.now = { kind: 'getaway', stage: 'shake', time, stops: [{ x: 0, s: 0 }], i: 0 }; Work.prototype.caught.call({ jobs, news: e => said.push(e.why) }); return said; }; expect(caught(3)).toEqual([]); expect(caught(20)).toEqual(['caught']); });
});
it('EC-1 a mere push costs whoever pushes little', () => { const h = X.shunt(car(0, 0, 21), car(0, 4.5, 20)); expect(Math.abs(h.a.vs)).toBeLessThan(.4); });
it('EC-2 cars that do not touch leave each other alone', () => { expect(X.shunt(car(0, 0, 30), car(0, 9, 20))).toBe(null); expect(X.shunt(car(0, 0, 30), car(3, 0, 20))).toBe(null); });
