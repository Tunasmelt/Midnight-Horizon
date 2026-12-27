// FEAT-031. How much the player's own car can take, and how little a traffic car.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { newHurt, ownBlow, gather, ownLimp, limp, toughness, CALM } from '../../js/city/wreck.js';
import { Harm } from '../../js/harm.js';

const KMH = 1 / 3.6, own = m => ({ tough: toughness(m, true) }), DT = 1 / 120;
const until = (hit, m) => { const h = newHurt(); let n = 0; while (!h.dead && n < 200) { ownBlow(h, hit, own(m)); n++; } return n; };
const game = () => { const p = { lat: 5, s: 0, v: 25, yaw: 0, len: 4.9, wid: 1.8, C: { mass: 1.3, paint: [1, 1, 1] }, hurt: newHurt(), dent() {}, mend() { this.hurt = newHurt(); }, emit() {} }, g = { traffic: { group: new THREE.Group(), cars: [] }, town: { on: false }, set: { damage: 'full' }, player: p, ui: { toast() {} }, recover() {} }; g.harm = new Harm(g); return g; };

describe('REQ-104 the player\'s car', () => {
  it('REQ-104.a takes ordinary crashes', () => { for (const m of [1, 1.3, 1.7, 3.2]) { expect(until({ type: 'car', into: 70 * KMH, share: 1 }, m), `car ${m}`).toBeGreaterThanOrEqual(8); expect(until({ type: 'wall', into: 40 * KMH }, m), `wall ${m}`).toBeGreaterThanOrEqual(8); } });
  it('REQ-104.b no single blow is the end', () => { for (const type of ['car', 'wall', 'blast', 'post', 'land']) { const h = newHurt(); ownBlow(h, { type, into: 90 }, own(1)); expect(h.dead, type).toBe(false); expect(h.all).toBeLessThan(.4); } });
  it('REQ-104.c gathers itself, dents and all', () => {
    const h = newHurt(); for (let i = 0; i < 2; i++) ownBlow(h, { type: 'wall', into: 70 * KMH, side: 1 }, own(1.3)); const dents = [...h.at], worst = ownLimp(h); expect(worst.power).toBeLessThan(.9); for (let t = 0; t < CALM - .5; t += DT) gather(h, DT); expect(h.all).toBeGreaterThan(.6);
    for (let t = 0; t < 40; t += DT) gather(h, DT); expect(h.all).toBeLessThan(.05); expect(h.at).toEqual(dents); expect(ownLimp(h).power).toBeGreaterThan(.95); expect(Math.abs(ownLimp(h).pull)).toBeLessThan(.02); expect(limp(h).power).toBeLessThan(.9);
  });
});
it('REQ-105.a one good hit ends a traffic car', () => { const g = game(), c = { x: 5, s: 8, v: 5, vx: 0, dir: 1, seed: .3, col: [1, 0, 0], T: { id: 't', ln: 4.9, wd: 1.8 } }; g.traffic.cars.push(c); g.harm.hear({ q: c, part: .5, into: 70 * KMH, on: { side: 0, along: 1 }, theirs: { side: 0, along: -1 } }); expect(c.hurt.dead).toBe(true); expect(g.player.hurt.all).toBeLessThan(.2); });
it('EC-1 a wreck stays a wreck', () => { const h = newHurt(); while (!h.dead) ownBlow(h, { type: 'wall', into: 90 }, own(1.3)); for (let t = 0; t < 60; t += DT) gather(h, DT); expect(h.dead).toBe(true); expect(h.all).toBe(1); });
