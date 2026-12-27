// FEAT-026. Heavier crashes, in Downtown and on the expressway.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { newHurt, blow, limp, gone, sprung, fuse, shock, SHOCK, SOFT } from '../../js/city/wreck.js';
import { roam, newRoam } from '../../js/city/roam.js';
import { newDrive, setupFor } from '../../js/drive.js';
import { buildCity } from '../../js/city/map.js';
import { People } from '../../js/city/people.js';
import { Harm, FRESH } from '../../js/harm.js';

const DT = 1 / 120, city = buildCity(), empty = { index: new Map() };
const car = (x, s, yaw, v, where) => ({ d: newDrive('sedan', v), at: { x, s, yaw }, r: newRoam(), ctx: { grip: 1, setup: setupFor('sedan'), assists: { steerHelp: 1, curveHelp: 1 }, city: where, cars: [], size: { len: 4.9, wid: 1.8, mass: 1.3 } } });
const go = c => roam(c.d, c.at, c.r, { thr: 0, brk: 0, steer: 0, hand: false }, c.ctx, DT);

describe('REQ-088 a damaged car drives like one', () => {
  it('REQ-088.a pulls to the bent side, loses power, and still gets home', () => {
    const h = newHurt(); expect(limp(h)).toMatchObject({ power: 1, top: 1, pull: 0 }); for (let i = 0; i < 3; i++) blow(h, { into: 14, side: 1, along: 1 }, { end: false }); const right = limp(h); expect(right.pull).toBeGreaterThan(0); expect(right.power).toBeLessThan(1);
    const l = newHurt(); for (let i = 0; i < 3; i++) blow(l, { into: 14, side: -1, along: 1 }, { end: false }); expect(limp(l).pull).toBeLessThan(0); for (let i = 0; i < 90; i++) blow(l, { into: 30, side: -1, along: 1 }, { end: false }); const left = limp(l); expect(left.power).toBeGreaterThan(.55); expect(left.top).toBeGreaterThan(.65); expect(Math.abs(left.pull)).toBeLessThan(.12);
  });
});

describe('REQ-089 things come off and go up', () => {
  it('REQ-089.a bumpers first, the bonnet last', () => { const h = newHurt(); let was = []; const order = []; for (let i = 0; i < 40 && !h.dead; i++) { blow(h, { into: 13, side: 0, along: 1 }); const now = gone(h); for (const n of now) if (!was.includes(n)) order.push(n); expect(was.every(n => now.includes(n))).toBe(true); was = now; } expect(order.slice(0, 2)).toEqual(['nose', 'bonnet']); expect(sprung(h)).toBe(1); expect(gone(newHurt())).toEqual([]); });
  it('REQ-089.b a wreck goes up after a few seconds, on every screen at the same one', () => { const all = Array.from({ length: 200 }, (_, i) => fuse(i)); expect(Math.min(...all)).toBeGreaterThan(3); expect(Math.max(...all)).toBeLessThan(7); expect(new Set(all.map(v => v.toFixed(1))).size).toBeGreaterThan(20); expect(fuse(41)).toBe(fuse(41)); });
  it('REQ-089.c pushes away whatever is near, less the further it is', () => {
    const near = { x: 3, s: 0, yaw: 0 }, mid = { x: 7, s: 0, yaw: 0 }, far = { x: SHOCK + 1, s: 0, yaw: 0 }, out = shock(0, 0, [near, mid, far]); expect(out.map(o => o.q)).toEqual([near, mid]); expect(out[0].vx).toBeGreaterThan(out[1].vx); expect(out[1].vx).toBeGreaterThan(0); expect(out[0].into).toBeGreaterThan(SOFT); expect(out[0].on.side).toBeLessThan(0);
  });
  it('REQ-089.d nobody is near when it does', () => { const p = new People(city); for (let k = 0; k < 14; k++) p.fill(450, 250, 90, { clear: 0, far: 90 }); const q = p.list[5], x = q.x, s = q.s; p.scare(x, s); for (let i = 0; i < 120 * 3; i++) { if (i % 60 === 0) p.scare(x, s); p.step(DT, []); } expect(p.list.filter(o => Math.hypot(o.x - x, o.s - s) < 4)).toEqual([]); });
});

it('REQ-090.a a hit off centre turns the car', () => {
  const spin = back => { const c = car(500, 300, 0, 14, empty), q = { x: 497.6, s: 300 + back, yaw: Math.PI / 2, v: 13, hit: 0, vx: 0, vs: 0, T: { id: 't', wd: 1.8, ln: 4.6 } }; c.ctx.cars = [q]; let most = 0; for (let i = 0; i < 60; i++) { go(c); if (Math.abs(c.d.rate) > Math.abs(most)) most = c.d.rate; } return most; };
  const tail = spin(-1.9), nose = spin(1.9); expect(Math.abs(tail)).toBeGreaterThan(.5); expect(Math.sign(tail)).toBe(-Math.sign(nose));
});

describe('REQ-091 the expressway too', () => {
  const game = damage => { const said = [], p = { lat: 5, s: 0, v: 25, yaw: 0, len: 4.9, wid: 1.8, C: { mass: 1.3, paint: [1, 1, 1] }, hurt: newHurt(), dent() {}, mend() { this.hurt = newHurt(); }, emit(t, o) { said.push(o.kind); } }, g = { traffic: { group: new THREE.Group(), cars: [] }, town: { on: false }, set: { damage }, player: p, ui: { toast() {} }, recover() { this.back = (this.back || 0) + 1; }, score: 500, clock: 90 }; g.harm = new Harm(g); g.said = said; return g; };
  const crash = { into: 19.4, on: { side: 0, along: 1 } };
  it('REQ-091.a three hard crashes, a wreck, and a fresh car', () => { const g = game('full'); for (let i = 0; i < 3; i++) g.harm.hear(crash); expect(g.player.hurt.dead).toBe(true); expect(g.harm.stopped).toBe(true); expect(g.said).toContain('boom'); for (let t = 0; t < FRESH + .1; t += DT) g.harm.step(DT); expect(g.harm.stopped).toBe(false); expect(g.player.hurt.all).toBe(0); expect(g.back).toBe(1); expect([g.score, g.clock]).toEqual([500, 90]); });
  it('REQ-091.b the switch holds here as well', () => { const g = game('looks'); for (let i = 0; i < 30; i++) g.harm.hear(crash); expect(g.player.hurt.dead).toBe(false); expect(g.player.hurt.all).toBeGreaterThan(.5); const o = game('off'); o.harm.hear(crash); expect(o.player.hurt.all).toBe(0); });
  it('REQ-091.c other cars break too', () => { const g = game('full'), c = { x: 5, s: 8, v: 10, vx: 0, dir: 1, seed: .3, col: [1, 0, 0], T: { id: 't', ln: 4.9, wd: 1.8 } }; g.traffic.cars.push(c); for (let i = 0; i < 4; i++) g.harm.hear({ ...crash, q: c, part: .5, theirs: { side: 0, along: -1 } }); expect(c.hurt.dead).toBe(true); for (let t = 0; t < 8; t += DT) g.harm.step(DT); expect(c.burst).toBe(true); });
});

it('REQ-092.a trees and pillars give way to speed only', () => {
  for (const kind of ['tree', 'pillar']) {
    const all = city.props.filter(p => p.kind === kind); expect(all.length, kind).toBeGreaterThan(40);
    const run = v => { const post = { ...all[7].post, down: false }, c = car(post.x, post.s - 6, 0, v, { index: new Map([[(Math.floor(post.x / 25) + 40) * 1000 + Math.floor(post.s / 25) + 40, [post]], [(Math.floor(post.x / 25) + 40) * 1000 + Math.floor((post.s - 6) / 25) + 40, [post]]]) }); for (let i = 0; i < 240; i++) go(c); return post.down; };
    expect(run(4), kind).toBe(false); expect(run(20), kind).toBe(true);
  }
});

it('EC-1 a blast on the very spot, or a wreck hit again', () => { expect(shock(1, 1, [{ x: 1, s: 1, yaw: 0 }])).toEqual([]); const h = newHurt(); blow(h, { into: 90 }); expect(limp(h).power).toBe(0); expect(gone(h)).toContain('bonnet'); });
