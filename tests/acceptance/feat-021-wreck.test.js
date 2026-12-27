// FEAT-021. Downtown taken apart, without graphics: damage, props, crowds, the full map, choices and police.
import { describe, it, expect } from 'vitest';
import * as wreck from '../../js/city/wreck.js';
import * as atlas from '../../js/city/atlas.js';
import { Cop } from '../../js/city/police.js';
import { buildCity, half, BLOCK, ground, WATER } from '../../js/city/map.js';
import { newDrive, setupFor } from '../../js/drive.js';
import { roam, newRoam } from '../../js/city/roam.js';
import { Streets } from '../../js/city/streets.js';
import { People } from '../../js/city/people.js';
import { touch } from '../../js/city/bump.js';
import { CHOICES } from '../../js/city/race.js';
import * as controls from '../../js/controls.js';

const DT = 1 / 120, city = buildCity(), KMH = 1 / 3.6, T = { id: 't_sedan', w: 1, wd: 1.8, ln: 4.9 };
const { newHurt, blow, toughness, throwUp, tumble } = wreck, own = m => ({ tough: toughness(m, true) });

describe('REQ-071 damage', () => {
  it('REQ-071.a from nothing to a wreck', () => {
    for (const mass of [1, 1.3, 1.7, 3.2]) {
      const soft = newHurt(); for (let i = 0; i < 50; i++) blow(soft, { into: 6 * KMH }, own(mass)); expect(soft.all, `${mass}`).toBe(0);
      const once = newHurt(); expect(blow(once, { into: 30 * KMH }, own(mass))).toBeGreaterThan(0); expect(once.dead).toBe(false); expect(once.all).toBeLessThan(.3);
    }
    const hard = newHurt(); for (let i = 0; i < 3; i++) blow(hard, { into: 70 * KMH }, own(1.3)); expect(hard.dead).toBe(true);
    // The player's own car takes twice as many.
    for (const mass of [1, 1.3, 1.7, 3.2]) { const mine = newHurt(); let n = 0; while (!mine.dead && n < 50) { wreck.ownBlow(mine, { type: 'wall', into: 70 * KMH }, own(mass)); n++; } expect(n, `${mass}`).toBe(6); }
  });
  it('ISS-002 three walls are not the end of the player\'s car', () => { for (const mass of [1, 1.3, 1.7, 3.2]) { const mine = newHurt(); for (let i = 0; i < 3; i++) wreck.ownBlow(mine, { type: 'wall', into: 70 * KMH }, own(mass)); expect(mine.dead, `${mass}`).toBe(false); expect(mine.all).toBeLessThan(.8); } });
  it('REQ-071.b dents where it was hit', () => {
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([side, along], i) => { const h = newHurt(); blow(h, { into: 14, side, along }, own(1.3)); expect(h.at.indexOf(Math.max(...h.at))).toBe(i); expect(Math.max(...h.at)).toBeGreaterThan(Math.min(...h.at) * 2); });
  });
  it('REQ-071.c wrecks stay, traffic gets past', () => {
    const s = new Streets([T]), a = s.make([5, 1], [5, 2], 40, { lane: 0 }), b = s.make([5, 1], [5, 2], 12, { lane: 0 }); a.hurt = newHurt(); blow(a.hurt, { into: 60 }); expect(a.hurt.dead).toBe(true); a.vx = a.vs = 0;
    s.cars = [a, b]; const at = [a.x, a.s]; let past = false;
    for (let i = 0; i < 120 * 60 && !past; i++) { s.step(DT); past = b.s > a.s + 6 || Math.abs(b.x - a.x) > 20; }
    expect(Math.hypot(a.x - at[0], a.s - at[1])).toBeLessThan(2.5); expect(past).toBe(true);
  });
  it('REQ-071.d dents only', () => { const h = newHurt(); for (let i = 0; i < 40; i++) blow(h, { into: 40 }, { tough: 1, end: false }); expect(h.dead).toBe(false); expect(Math.max(...h.at)).toBeGreaterThan(.8); });
});

describe('REQ-072 props', () => {
  it('REQ-072.a many, and out of the lanes', () => {
    expect(city.props.length).toBeGreaterThanOrEqual(6000); expect(new Set(city.props.map(p => p.kind)).size).toBeGreaterThanOrEqual(20);
    const bad = city.props.filter(p => { if (p.s > 505 && p.s < 595) return false; const i = Math.round(p.x / BLOCK), j = Math.round(p.s / BLOCK), clear = k => half(k) - (half(k) > 7 ? 2.6 : 0); if (i === 7 && j === 2) return false; return Math.abs(p.x - i * BLOCK) < clear(i) || Math.abs(p.s - j * BLOCK) < clear(j); });
    expect(bad.map(p => `${p.kind} ${p.x.toFixed(1)} ${p.s.toFixed(1)}`)).toEqual([]);
  });
  it('REQ-072.b lamps snap', () => {
    const run = v => { const l = city.lamps.find(q => q.post && q.north && q.side > 0 && q.x === 5 * BLOCK + half(5) + .7 && q.s === 250); l.post.down = false; const c = { d: newDrive('sedan', v), at: { x: l.x, s: l.s - 6, yaw: 0 }, r: newRoam() }; let snapped = false;
      for (let i = 0; i < 120 * 3; i++) { if (!snapped) c.d.v = v; const hits = roam(c.d, c.at, c.r, { thr: 0, brk: 0, steer: 0, hand: false }, { grip: 1, setup: setupFor('sedan'), assists: { steerHelp: 1, curveHelp: 1 }, city, cars: [], size: { len: 4.9, wid: 1.8, mass: 1.3 } }, DT); if (hits.some(h => h.type === 'post')) snapped = true; }
      const out = { snapped, down: !!l.post.down, on: c.at.s - l.s, v: c.d.v }; l.post.down = false; return out; };
    const fast = run(50 * KMH), slow = run(6 * KMH);
    expect(fast.snapped && fast.down).toBe(true); expect(fast.on).toBeGreaterThan(5); expect(slow.snapped || slow.down).toBe(false); expect(slow.on).toBeLessThan(0);
  });
});

it('REQ-073.a a hundred people, nobody hit', () => {
  const p = new People(city); for (let k = 0; k < 60; k++) p.fill(450, 250, 100, { clear: 0, far: 110 }); expect(p.list.length).toBeGreaterThanOrEqual(100);
  const pairs = p.list.filter(a => p.list.some(b => b !== a && Math.hypot(a.x - b.x, a.s - b.s) < 2)).length; expect(pairs).toBeGreaterThan(25); let hits = 0;
  for (let k = 0; k < 14; k++) { const yaw = k % 4 * Math.PI / 2 + (k > 7 ? .3 : 0), who = p.list[k * 7 % p.list.length], c = { x: who.x - Math.sin(yaw) * 40, s: who.s - Math.cos(yaw) * 40, yaw, v: 22.3, len: 4.9, wid: 1.8 };
    for (let i = 0; i < 400; i++) { c.x += Math.sin(yaw) * 22.3 * DT; c.s += Math.cos(yaw) * 22.3 * DT; p.step(DT, [c]); for (const q of p.list) if (touch({ x: q.x, s: q.s, yaw: 0, len: .5, wid: .5 }, c)) hits++; } }
  expect(hits).toBe(0);
});

describe('REQ-074 the full map', () => {
  it('REQ-074.a taps and markers', () => {
    for (const [w, h] of [[320, 300], [390, 600], [600, 340], [1000, 660], [2400, 1300]]) { const S = atlas.sheet(w, h);
      for (const [x, s] of [[0, 0], [1000, 1000], [500, 250], [730, 90]]) { const [px, py] = S.to(x, s), b = S.from(px, py); expect(px >= 0 && px <= w && py >= 0 && py <= h, `${w} ${x}`).toBe(true); expect(Math.hypot(b.x - x, b.s - s)).toBeLessThan(.01); }
      expect(S.to(0, 1000)[1]).toBeLessThan(S.to(0, 0)[1]); }
    for (let x = 0; x <= 1000; x += 13) for (let s = 0; s <= 1000; s += 11) { const m = atlas.spot({ x, s }); expect(ground(m.x, m.s), `${x} ${s}`).toBeGreaterThan(WATER); }
    expect(atlas.spot({ x: -300, s: 4 })).toBe(null); expect(atlas.spot({ x: NaN, s: 4 })).toBe(null);
  });
  it('REQ-074.b its own key', () => {
    const { ACTIONS, LAYOUTS, loadKeys, mapKey, layoutOf } = controls; expect(ACTIONS.map).toBeTruthy();
    for (const l of Object.values(LAYOUTS)) expect(Object.keys(ACTIONS).filter(a => l.keys[a] === l.keys.map)).toEqual(['map']);
    for (const id of Object.keys(LAYOUTS)) { const { map, ...before } = { ...LAYOUTS[id].keys, radio: 'KeyM' }; const now = loadKeys(mapKey(before)); expect(now.map).toBe('KeyM'); expect(layoutOf(now), id).toBe(id); expect(new Set(Object.values(now)).size).toBe(Object.keys(now).length); }
    const mine = { ...LAYOUTS.modern.keys, radio: 'KeyU' }; delete mine.map; expect(loadKeys(mapKey(mine)).radio).toBe('KeyU');
    for (const bad of [null, 'x', 3, []]) expect(loadKeys(mapKey(bad))).toEqual(loadKeys(null));
  });
});

it('REQ-075.a time and weather', () => {
  expect(Object.keys(CHOICES.cityHour.list)).toEqual(expect.arrayContaining(['auto', 'day', 'golden', 'night'])); expect(Object.keys(CHOICES.cityWeather.list)).toEqual(expect.arrayContaining(['auto', 'rain', 'fog', 'snow']));
  for (const C of Object.values(CHOICES)) { expect(C.name.length).toBeGreaterThan(2); expect(Object.hasOwn(C.list, 'toString')).toBe(false); }
});

describe('REQ-076 police', () => {
  const cop = () => new Cop({ id: 'c', T: { id: 't_police', wd: 1.8, ln: 4.9 }, at: { x: 503, s: 300, yaw: 0 }, seed: 4 }), still = { x: 503, s: 330, yaw: 0, v: 0, len: 4.9, wid: 1.8 };
  it('REQ-076.a only when something breaks near', () => {
    const c = cop(); for (let i = 0; i < 600; i++) expect(c.watch(DT, { ...still, v: 14 }, false)).toBe(null); expect(c.after).toBe(false);
    expect(c.watch(DT, { ...still, s: 700 }, true)).toBe(null); expect(c.after).toBe(false); expect(c.watch(DT, still, true)).toBe(true); expect(c.after).toBe(true);
  });
  it('REQ-076.b reach and lose', () => {
    const c = cop(), me = { ...still, x: 697, s: 130 }; c.after = true; c.watch(DT, { ...me, x: 520, s: 280 }, true); let near = 1e9;
    for (let i = 0; i < 120 * 40; i++) { c.drive(DT, me, []); near = Math.min(near, Math.hypot(c.x - me.x, c.s - me.s)); if (!Number.isFinite(c.x + c.s + c.yaw)) throw new Error('not a number'); }
    expect(near).toBeLessThan(7);
    let end = null; for (let i = 0; i < 120 * 20 && end === null; i++) end = c.watch(DT, { ...me, x: 100, s: 900 }, false); expect(end).toBe(false); expect(c.after).toBe(false);
  });
});

describe('edge cases', () => {
  it('EC-1 no harm to a wreck', () => { const h = newHurt(); blow(h, { into: 90 }); expect(h.dead).toBe(true); const was = JSON.stringify(h); expect(blow(h, { into: 90 })).toBe(0); expect(JSON.stringify(h)).toBe(was); const n = newHurt(); expect(blow(n, { into: NaN })).toBe(0); expect(n.all).toBe(0); });
  it('EC-2 comes to rest', () => {
    for (let k = 0; k < 40; k++) { const c = { hurt: newHurt() }; expect(throwUp(c, 12 + k * .6, k % 5 / 2.5 - 1)).toBe(true); let i = 0, high = 0; for (; i < 120 * 12 && tumble(c, DT); i++) high = Math.max(high, c.hop); expect(i).toBeLessThan(120 * 12); expect(high).toBeGreaterThan(.02); expect(c.hop).toBe(0); expect(Math.abs(Math.sin(2 * c.over))).toBeLessThan(.02); if (Math.cos(c.over) < .5) expect(c.hurt.dead).toBe(true); }
  });
});
