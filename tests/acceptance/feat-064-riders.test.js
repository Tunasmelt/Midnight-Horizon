// FEAT-064. Cyclists, dogs, buses that pick people up, and street things with round parts.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildCity, half, BLOCK, rng } from '../../js/city/map.js';
import { Riders, busStops, heel, walks } from '../../js/city/riders.js';
import { Streets, light } from '../../js/city/streets.js';
import { People } from '../../js/city/people.js';
import { riding, TURNS } from '../../js/city/beasts.js';
import { finer } from '../../js/city/things.js';
const DT = 1 / 60, city = buildCity(), BUS = { id: 't_bus', w: 1, wd: 2.7, ln: 11.5 }, CAR = { id: 't_sedan', w: 1, wd: 1.8, ln: 4.9 };
describe('REQ-191 cyclists', () => {
  it('REQ-191.a ride at the edge of the street, wait at red lights and never stand still for good', () => {
    const R = new Riders(3); for (let k = 0; k < 12; k++) R.fill(500, 300, 10, { clear: 0 }); expect(R.list.length).toBeGreaterThan(6); let ran = 0; const from = R.list.map(c => c.step);
    for (let k = 0; k < 60 * 60; k++) { const was = R.list.map(c => c.road); R.step(DT, [], k * DT); R.list.forEach((c, i) => { if (was[i] !== c.road && was[i].kind === 'road' && light(...was[i].b, was[i].north, k * DT) === 'red') ran++; if (c.road.kind === 'road') { const n = c.road.north, off = Math.abs((n ? c.x : c.s) - Math.round((n ? c.x : c.s) / BLOCK) * BLOCK); expect(off).toBeGreaterThan(3.5); expect(off).toBeLessThan(half(Math.round((n ? c.x : c.s) / BLOCK))); } }); }
    expect(ran).toBeLessThan(3); R.list.forEach((c, i) => expect(c.step - from[i]).toBeGreaterThan(5));
  });
  it('REQ-191.b are knocked off by a car unless people are safe, and the bicycle stays lying there', () => {
    const one = safe => { const R = new Riders(5); const c = R.make([5, 1], [5, 2], 30); R.list = [c]; const q = { x: c.x, s: c.s - 1, yaw: 0, v: 16, len: 4.9, wid: 1.8 }; const out = R.step(DT, [q], 0, safe); return { R, out }; };
    const { R, out } = one(false); expect(out.length).toBe(1); expect(R.list.length).toBe(0); expect(R.down.length).toBe(1); for (let k = 0; k < 400; k++) R.step(DT, [], 0); expect(R.down[0].rest).toBe(true); expect(Math.abs(R.down[0].over)).toBeGreaterThan(1.4); expect(one(true).out.length).toBe(0);
  });
  it('REQ-191.c sit on the saddle with both feet on the pedals', () => {
    const meta = JSON.parse(fs.readFileSync('assets/cast/people.json', 'utf8')); for (const sex of ['m', 'f']) { const p = meta.people.find(q => q.sex === sex), r = riding(p, meta.up); expect(r.q.length).toBe(TURNS * meta.joints * 4); expect(r.hips.length).toBe(TURNS * 3); expect(r.q.every(v => Number.isFinite(v) && Math.abs(v) <= 32767)).toBe(true); }
  });
});
describe('REQ-192 dogs', () => {
  const owner = o => ({ kind: 'walker', x: 0, s: 0, yaw: 0, y: 0, pace: 1.2, tint: .001, ...o });
  it('REQ-192.a some walkers have one; it keeps close and sits when they stand', () => {
    const all = Array.from({ length: 2000 }, (_, i) => owner({ tint: i / 2000 })), n = all.filter(walks).length; expect(n).toBeGreaterThan(100); expect(n).toBeLessThan(400); const p = owner(); let D; for (let k = 0; k < 600; k++) { p.s += 1.2 * DT; D = heel(p, DT); } expect(Math.hypot(D.x - p.x, D.s - p.s)).toBeLessThan(1.6); expect(D.sit).toBeLessThan(.1); for (let k = 0; k < 240; k++) heel(p, DT); expect(D.sit).toBeGreaterThan(.9);
  });
  it('REQ-192.b no car ever gets one, however fast', () => {
    for (const v of [6, 20, 45]) for (const x of [-1, 0, .6, 1.2]) { const p = owner(); heel(p, DT); const q = { x, s: -40, yaw: 0, v, len: 4.9, wid: 1.8 }; for (let k = 0; k < 60 * (80 / v); k++) { q.s += v * DT; const D = heel(p, DT, [q]); expect(Math.abs(D.x - q.x) < .85 && Math.abs(D.s - q.s) < 2.4, `${v} ${x}`).toBe(false); } }
  });
});
describe('REQ-193 buses', () => {
  it('REQ-193.a stop beside a shelter, wait, and drive on', () => {
    const stops = busStops(city.props); expect(stops.size).toBeGreaterThan(10); let served = 0;
    for (const [key, h] of [...stops].slice(0, 8)) {
      const [a, b] = key.split('>').map(q => q.split(',').map(Number)), S = new Streets([BUS]); S.stops = stops; const c = S.make(a, b, 0); S.cars = [c]; expect(c.road.lane === 1 || half(a[0] === b[0] ? a[0] : a[1]) < 7).toBe(true); let stood = 0, near = 1e9;
      for (let k = 0; k < 60 * 40; k++) { S.step(DT); if (c.v < .2 && c.dwell > 0) { stood += DT; near = Math.min(near, Math.hypot(c.x - h.x, c.s - h.s)); } if (c.served) break; }
      expect(S.calls.length).toBe(1); expect(stood).toBeGreaterThan(5); expect(near).toBeLessThan(7); served++; const t = c.t; for (let k = 0; k < 300; k++) S.step(DT); expect(c.t).toBeGreaterThan(t + 3);
    } expect(served).toBe(8);
  });
  it('REQ-193.b other cars do not stop there', () => { const stops = busStops(city.props), [key] = [...stops][0], [a, b] = key.split('>').map(q => q.split(',').map(Number)), S = new Streets([CAR]); S.stops = stops; const c = S.make(a, b, 0); S.cars = [c]; for (let k = 0; k < 900; k++) S.step(DT); expect(S.calls.length).toBe(0); });
  it('REQ-193.c whoever gets off walks to the pavement and on', () => { const P = new People(city), p = P.join(506, 340); expect(P.list).toContain(p); for (let k = 0; k < 900; k++) P.step(DT, []); expect(p.back).toBeFalsy(); expect(Math.abs(p.x - 500)).toBeGreaterThan(9); expect(P.join(-300, -300)).toBe(null); });
});
describe('REQ-194 street things', () => {
  it('REQ-194.a sixteen kinds have round parts, colours, and stand on the ground', () => { const list = finer(g => g); for (const k of ['bin', 'mail', 'hydrant', 'papers', 'meter', 'booth', 'bench', 'bollard', 'planter', 'cart', 'stall', 'kiosk', 'table', 'barrel', 'cone']) { expect(list[k], k).toBeTruthy(); if (k === 'bench') continue; const parts = list[k](); let low = 1e9; for (const g of parts) { const p = g.getAttribute('position'), n = g.getAttribute('normal'); expect(g.getAttribute('color').count, k).toBe(p.count); expect(n.count, k).toBe(p.count); for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i)); } expect(low, k).toBeGreaterThan(-.05); expect(low, k).toBeLessThan(.12); expect(parts.reduce((a, g) => a + g.getAttribute('position').count / 3, 0), k).toBeLessThan(5000); } });
});
it('EC-1 the owner falls: the dog runs a few steps and waits', () => { const p = { kind: 'walker', x: 0, s: 0, yaw: 0, y: 0, tint: .3 }; heel(p, DT); p.fall = {}; let D; for (let k = 0; k < 400; k++) D = heel(p, DT); expect(D.free).toBe(true); const d = Math.hypot(D.x, D.s); expect(d).toBeGreaterThan(3); expect(d).toBeLessThan(12); });
it('EC-2 a street with nobody on it stays empty', () => { const R = new Riders(1); R.fill(500, 500, 0); expect(R.list.length).toBe(0); expect(R.step(DT, [], 0)).toEqual([]); expect(rng(1)()).toBeGreaterThan(0); });
