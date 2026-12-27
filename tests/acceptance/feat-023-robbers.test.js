// FEAT-023. Cops and Robbers without graphics: the gold, both sides, and the same gold for everyone in a room.
import { describe, it, expect } from 'vitest';
import { Heist, GOAL, LONG, sideOf } from '../../js/city/heist.js';
import { EVENTS, COURSES, grid } from '../../js/city/race.js';
import { Raider } from '../../js/city/police.js';
import { Room } from '../../js/net/room.js';
import { WATER, ground, buildCity, inside } from '../../js/city/map.js';

const DT = 1 / 60, T = { id: 't', wd: 1.8, ln: 4.9 };
const car = (id, at, v = 0, yaw = 0) => ({ id, x: at.x, s: at.s, v, yaw, len: 4.8 });
const far = { x: 5, s: 995 };
function match(o) { const H = new Heist(0, o); H.add('rob', 'rob', 'robbers'); H.add('cop', 'cop', 'cops'); for (let i = 0; i < 240; i++) H.step(DT, []); return H; }
const run = (H, sec, ...cars) => { const news = []; for (let i = 0; i < sec / DT; i++) news.push(...H.step(DT, cars)); return news; };

describe('REQ-081 gold', () => {
  it('REQ-081.a taken by whoever drives to it, but not by a cop at the bank', () => {
    const H = match(); expect(run(H, 1, car('cop', H.bank), car('rob', far))).toEqual([]);
    expect(run(H, 1, car('cop', far), car('rob', H.bank)).map(n => n.type)).toEqual(['take']); expect(H.by).toBe('rob');
  });
  it('REQ-081.b shaken loose by a hard hit from the other side only', () => {
    const H = match(), mid = { x: 300, s: 450 }; run(H, 1, car('rob', H.bank)); H.add('pal', 'pal', 'robbers'); run(H, 6, car('rob', mid));
    const at = { x: mid.x, s: mid.s - 5 }; expect(run(H, .1, car('rob', mid), car('pal', at, 20))).toEqual([]); expect(run(H, .1, car('rob', mid), car('cop', at, 2))).toEqual([]);
    expect(run(H, .1, car('rob', mid), car('cop', at, 15)).map(n => n.type)).toEqual(['drop']); expect(H.by).toBe(null);
    expect(run(H, 1, car('rob', mid))).toEqual([]); expect(run(H, 1, car('cop', mid)).map(n => n.type)).toEqual(['take']);
  });
  it('REQ-081.c points at each side’s own end, and an end', () => {
    const H = match(); for (let k = 0; k < GOAL; k++) { run(H, 4, car('rob', H.bank)); const n = run(H, .1, car('rob', H.hide)); expect(n[0]).toMatchObject({ type: 'score', side: 'robbers' }); } expect(H.over).toBe(true); expect(H.winner).toBe('robbers');
    const C = match(), mid = { x: 300, s: 450 }; run(C, 1, car('rob', C.bank)); run(C, 6, car('rob', mid)); C.lose('rob'); run(C, 1.5, car('cop', mid)); expect(run(C, .1, car('cop', C.bank))[0]).toMatchObject({ type: 'score', side: 'cops' });
    const L = match(); expect(run(L, LONG + 1).at(-1)).toMatchObject({ type: 'end', side: null });
  });
});

it('REQ-082.a the game’s own drivers play it out', () => {
  let points = 0;
  for (let c = 0; c < COURSES.robbers.length; c++) {
    const H = new Heist(c), all = grid(H.course, 6).map((at, i) => { const team = i % 2 ? 'cops' : 'robbers'; H.add(`r${i}`, `r${i}`, team); return Object.assign(new Raider({ id: `r${i}`, name: `r${i}`, T, col: [0, 0, 0], skill: .9 - .01 * i, at }), { team }); });
    for (let t = 0; t < LONG + 5 && !H.over; t += DT) { const by = all.find(q => q.id === H.by); for (const r of all) { const prey = by && by !== r ? (by.team === r.team ? all.find(q => q.team !== r.team) : by) : null; r.drive(DT, H.gates[H.open(r.id)[0]], prey, all, H.going, !by && r.team === 'cops' && H.home ? 26 : 0); } H.step(DT, all); }
    expect(H.over).toBe(true); points += H.score.cops + H.score.robbers;
  }
  expect(points).toBeGreaterThan(3);
}, 60000);

describe('REQ-083 in a room', () => {
  it('REQ-083.a everyone has the same gold, also when the host changes', () => {
    const A = match(), B = match({ lead: false }), told = []; const both = (sec, ...cars) => { for (let i = 0; i < sec / DT; i++) { const n = A.step(DT, cars); B.step(DT, cars); if (n.length) told.push(...B.hear(A.say())); } };
    both(1, car('rob', A.bank)); expect(B.by).toBe('rob'); both(6, car('rob', { x: 300, s: 450 })); both(.1, car('rob', { x: 300, s: 450 }), car('cop', { x: 300, s: 445 }, 15)); expect(B.by).toBe(null); expect([B.gold.x, B.gold.s]).toEqual([A.gold.x, A.gold.s]);
    B.lead = true; run(B, 1.5, car('cop', { x: 300, s: 450 })); expect(B.by).toBe('cop'); run(B, .1, car('cop', B.bank)); expect(B.score.cops).toBe(1); expect(told.map(n => n.type)).toEqual(['take', 'drop']);
  });
  it('REQ-083.b sides are even and change over', () => { for (const run of [1, 2]) { const s = [0, 1, 2, 3, 4, 5].map(k => sideOf(k, run)); expect(s.filter(q => q === 'cops')).toHaveLength(3); } expect(sideOf(0, 1)).not.toBe(sideOf(0, 2));
    const room = new Room({}); Object.defineProperty(room, 'host', { value: true }); Object.defineProperty(room, 'people', { value: [{ id: 'a' }, { id: 'b' }] }); room.tellStart = () => {}; expect(room.start('robbers', 1)).toBe(true); expect(room.run).toMatchObject({ event: 'robbers', course: 1, order: ['a', 'b'] });
  });
});

it('EC-1 the gold never lies in the water or in a house', () => {
  const city = buildCity(); for (let x = -20; x < 1080; x += 23) for (let s = -20; s < 1030; s += 29) { const H = match(); H.by = 'rob'; H.gold.x = x; H.gold.s = s; H.lose('rob'); expect(ground(H.gold.x, H.gold.s)).toBeGreaterThan(WATER); expect(inside(city, H.gold.x, H.gold.s)).toBe(false); }
  expect(EVENTS.robbers).toBeTruthy();
});
