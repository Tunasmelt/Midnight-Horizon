// What the audit of Downtown found, kept from coming back.
import { describe, it, expect } from 'vitest';
import { buildCity, inside, ground, BANK, BROKEN } from '../../js/city/map.js';
import { Race, grid, COURSES } from '../../js/city/race.js';
import { Rival, RIVALS } from '../../js/city/rival.js';
import { Streets } from '../../js/city/streets.js';

const T = { id: 't_sedan', w: 4, wd: 1.8, ln: 4.9 }, city = buildCity();
const near = (race, r) => race.open(r.id).map(g => race.gates[g]).sort((a, b) => Math.hypot(a.x - r.x, a.s - r.s) - Math.hypot(b.x - r.x, b.s - r.s))[0];
const field = (kind, n) => { const race = new Race(kind, n), at = grid(race.course, 6), all = RIVALS.map(([name, skill, col], i) => { race.add(name); return new Rival({ id: name, name, T, col, skill, at: at[i] }); }); race.wait = 0; return { race, all }; };

describe('rivals', () => {
  it('stay on the streets and bridges', () => {
    let wall = 0, water = 0, all_ = 0;
    for (const kind of ['checkpoint', 'circuit']) for (let n = 0; n < COURSES[kind].length; n++) {
      const { race, all } = field(kind, n);
      for (let t = 0; t < 150; t += 1 / 60) { for (const r of all) { r.step(1 / 60, near(race, r), all, true); all_++; if (inside(city, r.x, r.s, 0)) wall++; if (r.s > BANK[0] + 3 && r.s < BANK[1] - 3 && Math.abs(r.x - Math.round(r.x / 100) * 100) > 10) water++; } race.step(1 / 60, all); }
    }
    expect(water).toBe(0); expect(wall / all_).toBeLessThan(.001);
  }, 60000);
  it('get away from a car they keep touching', () => {
    const { race, all } = field('circuit', 3), r = all[0]; let gates = 0;
    for (let t = 0; t < 60; t += 1 / 60) { r.hit = .5; r.vx = r.vs = 0; r.step(1 / 60, near(race, r), [r], true); gates += race.step(1 / 60, [r]).filter(e => e.type === 'gate').length; }
    expect(gates).toBeGreaterThan(1);
  });
});
describe('events', () => {
  it('counts 3, 2, 1, go', () => { const r = new Race('circuit', 0), said = []; for (let t = 0; t < 4; t += .01) said.push(...r.step(.01, [])); expect(said.map(e => (e.type === 'go' ? 'go' : e.n))).toEqual([3, 2, 1, 'go']); });
});
describe('traffic', () => {
  it('thins out when less is wanted', () => { const S = new Streets([T], 3); for (let k = 0; k < 10; k++) S.fill(500, 300, 20, { clear: 10 }); expect(S.cars.length).toBeGreaterThan(12); for (let k = 0; k < 4; k++) S.fill(500, 300, 0, { clear: 10 }); expect(S.cars.filter(c => !c.parked)).toHaveLength(0); });
});
