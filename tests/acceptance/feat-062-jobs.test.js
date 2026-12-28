// FEAT-062. Jobs, money, parts, places to use, and losing the police in a hiding place.
import { describe, it, expect } from 'vitest';
import { buildCity, sort, inside, rng, district, near } from '../../js/city/map.js';
import { cleanPurse, pay, charge, press, fitted, tuned, PARTS } from '../../js/purse.js';
import { Jobs, JOBS, STOP, kerb } from '../../js/city/jobs.js';
import { SITES, STANDS, alley, cover, furnish, onPlot, placeAt, spotOf } from '../../js/city/places.js';
import { Force } from '../../js/city/heat.js';
import { KEPT, cleanSettings } from '../../js/settings.js';
import { newRoam, roam, FREE } from '../../js/city/roam.js';
import { newDrive, setupFor } from '../../js/drive.js';
const DT = 1 / 60, city = sort(furnish(buildCity())), stand = q => ({ x: q.x, s: q.s, v: 0 }), wait = (J, me, sec, o) => { const out = []; for (let t = 0; t < sec; t += DT) out.push(...J.step(DT, me, o)); return out; };
const taken = (kind, seed = 4) => { const J = new Jobs(rng(seed)), me = { x: 500, s: 300, v: 0 }; J.look(me); const o = J.offers.find(q => q.kind === kind); const news = wait(J, stand(o), 1); return { J, o, news }; };

describe('REQ-184 three kinds of work', () => {
  it('REQ-184.a each is offered near by, at the kerb, and starts when the car stands in its ring', () => {
    for (let seed = 1; seed < 12; seed++) {
      const J = new Jobs(rng(seed)), me = { x: 400 + seed * 20, s: 300, v: 0 }; J.look(me); expect(new Set(J.offers.map(o => o.kind))).toEqual(new Set(Object.keys(JOBS)));
      for (const o of J.offers) expect(inside(city, o.x, o.s, 1.2), `${o.kind} ${o.x} ${o.s}`).toBe(false);
      const o = J.offers.find(q => q.kind === 'taxi'); expect(wait(J, { ...stand(o), v: 9 }, 2)).toEqual([]); expect(J.now).toBe(null); expect(wait(J, stand(o), 1).map(e => e.type)).toEqual(['take']); expect(J.now.kind).toBe('taxi');
    }
  });
  it('REQ-184.b a ride has one stop, a delivery three, and each is paid at the last', () => {
    for (const [kind, n] of [['taxi', 1], ['delivery', 3]]) {
      const { J } = taken(kind); expect(J.now.stops.length).toBe(n); const said = []; for (let k = 0; k < n; k++) { const q = J.goals[0]; wait(J, { x: q.x + 30, s: q.s, v: 0 }, 1); said.push(...wait(J, stand(q), .6).map(e => e.type)); }
      expect(said).toEqual([...Array(n - 1).fill('stop'), 'done']); expect(J.now).toBe(null);
    }
  });
  it('REQ-184.c a getaway is won only after the police have come and have been lost', () => {
    const { J } = taken('getaway'), far = { x: 0, s: 0, v: 10 }; expect(J.now.stage).toBe('shake'); expect(J.goals).toEqual([]); wait(J, far, 2, { heat: 0 }); expect(J.now.stage).toBe('shake'); wait(J, far, 2, { heat: 3 }); expect(J.now.stage).toBe('shake');
    expect(wait(J, far, .1, { heat: 0 }).map(e => e.type)).toEqual(['lost']); const end = wait(J, stand(J.goals[0]), 1, { heat: 0 }); expect(end[0].type).toBe('done'); expect(end[0].base).toBeGreaterThan(450);
  });
});
describe('REQ-185 money is only earned or spent', () => {
  it('REQ-185.a being quick pays more, being late or hitting things takes nothing away', () => {
    const { J } = taken('taxi'), quick = J.worth(); J.now.time = 1e4; const late = J.worth(); expect(quick.extra).toBeGreaterThan(0); expect(late.extra).toBe(0); expect(late.base).toBe(quick.base);
    const again = taken('taxi').J, was = cleanPurse({ cash: 70 }); expect(wait(again, { x: 0, s: 0, v: 5 }, 1, { out: true })[0]).toMatchObject({ type: 'off', why: 'wrecked' }); expect(was.cash).toBe(70);
  });
  it('REQ-185.b it stays on the device, and damaged saves are made safe', () => {
    expect(KEPT).toContain('purse'); const S = cleanSettings({ purse: { cash: 1234.7, jobs: 3, cars: { sedan: { wing: true, engine: false, hack: true }, constructor: 5 } } }); expect(S.purse).toEqual({ cash: 1234, jobs: 3, cars: { sedan: { wing: true, engine: false } } });
    for (const bad of [null, 5, 'x', { cash: -4 }, { cash: NaN }, { cash: '99' }, { cars: [] }]) expect(cleanPurse(bad).cash).toBe(0);
  });
  it('REQ-185.c places take their price, or what there is', () => { const P = cleanPurse({ cash: 40 }); expect(charge(P, 30)).toBe(30); expect(charge(P, 30)).toBe(10); expect(charge(P, 30)).toBe(0); expect(P.cash).toBe(0); pay(P, -5); expect(P.cash).toBe(0); });
});
describe('REQ-186 parts for each car', () => {
  it('REQ-186.a bought once, then on and off for nothing, for that car alone', () => {
    const P = cleanPurse({ cash: 700 }); expect(press(P, 'sedan', 'wing')).toBe('bought'); expect(P.cash).toBe(700 - PARTS.wing.price); expect(press(P, 'sedan', 'wing')).toBe('off'); expect(fitted(P, 'sedan')).toEqual([]); expect(press(P, 'sedan', 'wing')).toBe('on'); expect(P.cash).toBe(700 - PARTS.wing.price); expect(fitted(P, 'cab')).toEqual([]); expect(press(P, 'cab', 'engine')).toBe('poor'); expect(press(P, 'cab', 'nothing')).toBe('');
  });
  it('REQ-186.b engine and tyres can be measured, the looks change nothing', () => { const s = setupFor('sedan'), t = tuned(s, ['engine', 'tyres']); expect(t.power).toBeGreaterThan(s.power); expect(t.top).toBeGreaterThan(s.top); expect(t.grip).toBeGreaterThan(s.grip); expect(tuned(s, ['wing', 'glow', 'stripes', 'lamps'])).toEqual(s); });
});
describe('REQ-187 places one can drive into', () => {
  it('REQ-187.a all four kinds stand twice, and a car can drive from the street into each bay', () => {
    expect(SITES.reduce((n, p) => ({ ...n, [p.kind]: (n[p.kind] || 0) + 1 }), {})).toEqual({ fuel: 2, wash: 2, paint: 2, diner: 2 });
    for (const p of SITES) {
      const q = spotOf(p), from = onPlot(p, -9, p.kind === 'diner' ? -9.4 : 0), at = { x: from.x, s: from.s, yaw: p.side * Math.PI / 2 }, d = newDrive('sedan', 5), r = newRoam(); let hit = 0, got = false; const S = setupFor('sedan');
      for (let t = 0; t < 9 && !got; t += 1 / 120) { hit += roam(d, at, r, { ...FREE, thr: d.v < 6 ? .4 : 0 }, { grip: 1, setup: S, assists: { steerHelp: 1, curveHelp: 1 }, city, cars: [], size: { len: 4.9, wid: 1.8, mass: 1.3 } }, 1 / 120).length; got = placeAt(at.x, at.s) === p && Math.hypot(at.x - q.x, at.s - q.s) < 3; }
      expect(hit, `${p.kind} ${p.k}`).toBe(0); expect(got, `${p.kind} ${p.k}`).toBe(true);
    }
  });
  it('REQ-187.b nothing of the old plot is left standing there', () => { expect(SITES.length).toBe(8); for (const p of SITES) for (const h of city.houses) for (const b of STANDS[p.kind]) { const q = onPlot(p, (b.u[0] + b.u[1]) / 2, (b.v[0] + b.v[1]) / 2); expect(Math.abs(h.x - q.x) < h.w / 2 && Math.abs(h.s - q.s) < h.d / 2).toBe(false); } });
});
describe('REQ-188 hiding', () => {
  const police = () => ({ x: 400, s: 300, T: { ln: 5, wd: 1.8 }, after: true }), chase = me => { const F = new Force(); F.heat = 3; F.step(DT, me, [police()]); return F; };
  it('REQ-188.a alleys, roofs and the railway hide a car; the open street does not', () => {
    let n = 0; for (let x = 4; x < 1000; x += 7) for (let s = 4; s < 1000; s += 7) if (alley(x, s)) { n++; expect(['river', 'park', 'plaza', 'lot']).not.toContain(district(Math.floor(x / 100), Math.floor(s / 100))); }
    expect(n).toBeGreaterThan(500); expect(cover(500, 340)).toBe(''); expect(cover(300, 240)).toBe('roof'); const w = SITES.find(p => p.kind === 'wash'), q = spotOf(w); expect(cover(q.x, q.s)).toBe('roof');
    // One can drive through them.
    let free = 0, all = 0; for (let x = 4; x < 1000; x += 9) for (let s = 4; s < 1000; s += 9) if (alley(x, s)) { all++; if (![...near(city, x, s, 1)].some(o => o.w && Math.abs(o.x - x) < o.w / 2 && Math.abs(o.s - s) < o.d / 2)) free++; } expect(free / all).toBeGreaterThan(.97);
  });
  it('REQ-188.b in a hiding place they see him only from close by, and forget him sooner', () => {
    const F = new Force(), me = { x: 400, s: 340, yaw: 0, v: 0 }; expect(Force.sees(police(), me)).toBe(true); expect(Force.sees(police(), { ...me, cover: 'alley' })).toBe(false); expect(Force.sees({ ...police(), s: 330 }, { ...me, cover: 'alley' })).toBe(true); void F;
    const far = cover => { const F = chase({ x: 402, s: 310, yaw: 0, v: 0 }), hid = { x: 900, s: 850, yaw: 0, v: 0, cover }; let t = 0; while (F.heat > 0 && t < 90) { F.step(DT, hid, [police()]); t += DT; } return t; }; expect(far('alley')).toBeLessThan(far('') * .5);
  });
});
it('EC-1 with the police switched off no crew waits', () => { const J = new Jobs(rng(3)); J.look({ x: 500, s: 300 }, { police: false }); expect(J.offers.some(o => o.kind === 'getaway')).toBe(false); });
it('EC-2 a job can be dropped, and costs nothing', () => { const { J } = taken('delivery'); expect(J.stop()[0]).toMatchObject({ type: 'off', why: 'left' }); expect(J.now).toBe(null); expect(J.stop()).toEqual([]); });
it('EC-3 furnishing the city twice changes nothing', () => { const n = city.solids.length; furnish(city); expect(city.solids.length).toBe(n); expect(kerb(rng(1), { x: 500, s: 500 }, 1e5, 2e5)).toBe(null); expect(STOP.v).toBeLessThan(3); });
