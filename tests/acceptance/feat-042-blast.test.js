// FEAT-042. A blast in stages, with pieces, smoke and a burnt patch.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { at, heat } from '../../js/blast.js';
import { Bits } from '../../js/city/bits.js';

const bits = () => new Bits(new THREE.Group, () => 0), run = (b, s) => { for (let i = 0; i < s * 60; i++) b.step(1 / 60); }, bright = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
describe('REQ-128 stages', () => {
  it('REQ-128.a flash, fireball, smoke', () => {
    const T = Array.from({ length: 800 }, (_, i) => i / 100), S = T.map(at), peak = T[S.reduce((b, s, i) => (s.fire > S[b].fire ? i : b), 0)];
    expect(S[0].flash).toBeGreaterThan(.5); expect(at(.2).flash).toBe(0); expect(peak).toBeGreaterThan(0); expect(peak).toBeLessThan(.4); expect(at(1.6).fire).toBe(0); expect(at(1).fire).toBeGreaterThan(0); expect(at(6).smoke).toBeGreaterThan(0); expect(at(6).high).toBeGreaterThan(at(3).high);
    for (let i = 1; i < S.length; i++) expect(S[i].ring).toBeGreaterThanOrEqual(S[i - 1].ring);
  });
  it('REQ-128.b it only cools', () => { let was = 1e9; for (let i = 0; i <= 100; i++) { const c = heat(i / 100); expect(c[0]).toBeGreaterThanOrEqual(c[1]); expect(c[1]).toBeGreaterThanOrEqual(c[2]); expect(bright(c)).toBeLessThanOrEqual(was + 1e-9); was = bright(c); } expect(heat(0)[2] / heat(0)[0]).toBeGreaterThan(.5); expect(heat(.5)[2] / heat(.5)[0]).toBeLessThan(.2); expect(bright(heat(1))).toBeLessThan(.05); });
});
describe('REQ-129 what is left', () => {
  it('REQ-129.a wheels, doors, sheets and a burnt patch', () => { const b = bits(); b.boom(3, 0, 40, [.5, .1, .1]); const kinds = b.solid.map(o => o.kind); for (const k of ['wheel', 'door', 'sheet']) expect(kinds, k).toContain(k); run(b, 30); expect(b.burnt).toHaveLength(1); expect(Math.hypot(b.burnt[0].x - 3, b.burnt[0].s - 40)).toBeLessThan(.5); b.clear(); expect(b.burnt).toHaveLength(0); });
  it('REQ-129.b never more than fits', () => { const b = bits(); for (let i = 0; i < 40; i++) b.boom(i * 3, 0, 40, [.5, .1, .1]); expect(b.burnt.length).toBeGreaterThan(5); expect(() => { run(b, 1); b.draw(0); }).not.toThrow(); for (const m of b.meshes) expect(m.count).toBeLessThanOrEqual(m.instanceMatrix.count); });
});
it('EC-1 half the pieces on a phone, every stage', () => { const a = bits(), b = bits(); b.few = .5; a.boom(0, 0, 0, [1, 1, 1]); b.boom(0, 0, 0, [1, 1, 1]); expect(b.solid.length).toBeLessThanOrEqual(a.solid.length * .65); const kinds = l => new Set(l.air.map(o => o.kind)); expect([...kinds(b)].sort()).toEqual([...kinds(a)].sort()); expect(b.burnt).toHaveLength(1); });
