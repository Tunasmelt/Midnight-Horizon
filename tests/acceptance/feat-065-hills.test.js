// FEAT-065. The Heights: a winding road, a climb and two tunnels.
import { describe, it, expect } from 'vitest';
import { buildCity, sort, inside, ground, near } from '../../js/city/map.js';
import { HILLS, LOOKOUT, ROADWAY, along, barriers, inBore, line, onRoad, pierce, rise } from '../../js/city/hills.js';
import { spot, sheet } from '../../js/city/atlas.js';
import { Streets } from '../../js/city/streets.js';
import { Rival } from '../../js/city/rival.js';
import { newRoam, roam, FREE } from '../../js/city/roam.js';
import { newDrive, setupFor } from '../../js/drive.js';
const city = sort(pierce(buildCity())), L = line(), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), CAR = { id: 't_sedan', w: 1, wd: 1.8, ln: 4.9 };
describe('REQ-195 the road', () => {
  it('REQ-195.a leaves the grid and comes back to it, through a tunnel each time, with bends that can be driven', () => {
    expect(along(0).x).toBeGreaterThan(-15); expect(along(1e9).x).toBeGreaterThan(-15); expect(L.length).toBeGreaterThan(1300); let least = 1e9, bends = 0, way = 0;
    for (let i = 4; i < L.list.length - 4; i++) { const t = turn(L.list[i + 4].yaw - L.list[i - 4].yaw); least = Math.min(least, 16 / Math.max(1e-6, Math.abs(t))); if (Math.abs(t) > .12 && Math.sign(t) !== way) { way = Math.sign(t); bends++; } } expect(least).toBeGreaterThan(22); expect(bends).toBeGreaterThan(5); for (const k of HILLS.streets) expect(inBore(-60, k * 100)).toBe(true);
  });
  it('REQ-195.b climbs at least 45 metres, never steeper than one in nine, and the wheels stand on it', () => {
    let high = 0; for (let d = 0; d < L.length; d += 1) { const p = along(d), q = along(d + 2); high = Math.max(high, p.h); expect(Math.abs(q.h - p.h) / 2).toBeLessThan(.111); for (const o of [-ROADWAY + 1, 0, ROADWAY - 1]) { const x = p.x + Math.cos(p.yaw) * o, s = p.s - Math.sin(p.yaw) * o; if (x < HILLS.x1) expect(Math.abs(ground(x, s) - p.h), `${d} ${o}`).toBeLessThan(.6); } } expect(high).toBeGreaterThan(45); expect(rise(LOOKOUT.x, LOOKOUT.s)).toBeGreaterThan(40);
  });
  it('REQ-195.c nothing stands on it', () => { expect(L.list.length).toBeGreaterThan(500); for (let d = 0; d < L.length; d += 1.5) { const p = along(d); expect(inside(city, p.x, p.s, 4), `${d} ${p.x} ${p.s}`).toBe(false); } });
});
describe('REQ-196 driving there', () => {
  it('REQ-196.a from one end to the other at 50 km/h without touching anything or leaving the ground', () => {
    const at = { x: -10, s: 300, yaw: -Math.PI / 2 }, d = newDrive('sedan', 12), r = newRoam(), S = setupFor('sedan'); let hit = 0, air = 0, t = 0;
    for (; t < 200 && onRoad(at.x, at.s).d < L.length - 6; t += 1 / 120) { const now = onRoad(at.x, at.s).d, a = along(now + 9), k = turn(Math.atan2(a.x - at.x, a.s - at.s) - at.yaw); hit += roam(d, at, r, { ...FREE, steer: Math.max(-1, Math.min(1, k * 2.2)), thr: d.v < 13.5 ? .7 : 0, brk: d.v > 14.5 ? .4 : 0 }, { grip: 1, setup: S, assists: { steerHelp: 1, curveHelp: 1 }, city, cars: [], size: { len: 4.9, wid: 1.8, mass: 1.3 } }, 1 / 120).length; air += r.air; }
    expect(t).toBeLessThan(170); expect(hit).toBe(0); expect(air).toBeLessThan(60); expect(at.s).toBeGreaterThan(780);
  });
  it('REQ-196.b barriers hold a car that leaves the road where the land falls away', () => { const B = barriers(); expect(B.length).toBeGreaterThan(80); for (const b of B) { expect(onRoad(b.x, b.s).off).toBeGreaterThan(6.5); expect([...near(city, b.x, b.s, 1)].some(o => o.yaw === b.yaw && o.x === b.x)).toBe(true); } expect(inside(city, -200, 160, 0) || inside(city, HILLS.x0 + 6, 500, 0)).toBe(true); });
  it('REQ-196.c traffic takes it, and police and rivals find their way over it', () => {
    const S = new Streets([CAR]); S.hills = true; for (let k = 0; k < 6; k++) S.fill(-250, 500, 8, { clear: 0 }); const up = S.cars.filter(c => c.road.hill); expect(up.length).toBeGreaterThan(3); const c = up[0], from = c.t; for (let k = 0; k < 600; k++) S.step(1 / 60); expect(c.t > from + 20 || !c.road.hill).toBe(true); if (c.road.hill) expect(onRoad(c.x, c.s).off).toBeLessThan(4);
    const goal = { x: along(L.length / 2).x, s: along(L.length / 2).s }, r = new Rival({ id: 'a', name: 'a', T: CAR, col: [1, 1, 1], skill: 1, at: { x: 203, s: 330, yaw: Math.PI } }); let t = 0; for (; t < 90 && Math.hypot(r.x - goal.x, r.s - goal.s) > 12; t += 1 / 60) r.step(1 / 60, goal, [], true); expect(t).toBeLessThan(80); expect(r.y).toBeGreaterThan(35);
    const home = { x: 400, s: 800 }; for (t = 0; t < 90 && Math.hypot(r.x - home.x, r.s - home.s) > 16; t += 1 / 60) r.step(1 / 60, home, [], true); expect(t).toBeLessThan(85); expect(r.y).toBe(0);
  });
});
it('REQ-197.a both maps reach that far, and a marker up there lands on the road', () => { const m = spot({ x: -240, s: 520 }); expect(onRoad(m.x, m.s).off).toBeLessThan(1.5); for (const [w, h] of [[320, 300], [390, 600], [1000, 660]]) { const [x, y] = sheet(w, h).to(HILLS.x0 + 4, 500); expect(x).toBeGreaterThan(0); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(h); } });
it('EC-1 the grid itself is as it was, and opening the ring twice changes nothing', () => { expect(HILLS.streets).toEqual([3, 8]); const n = city.solids.length; pierce(city); expect(city.solids.length).toBe(n); expect(ground(-13, 300)).toBe(0); expect(ground(-40, 300)).toBe(0); expect(ground(-90, 300)).toBe(0); });
