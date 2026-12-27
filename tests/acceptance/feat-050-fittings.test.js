// FEAT-050. Side mirrors, wipers and the edge of the windscreen, measured on every player car.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { DRIVE } from '../../js/drive.js';
const fittings = await import('../../js/fittings.js').catch(() => ({}));

const { MIRRORS = {}, mirrorsOf = () => [], wipersOf = () => ({ blades: [] }), cleared = () => 0, edgeOf = () => 0 } = fittings;
const cars = Object.keys(DRIVE), M = JSON.parse(fs.readFileSync('assets/cars.json', 'utf8'));
const glass = id => { const { lo, hi } = M[id].windshield, h = Math.hypot(hi[1] - lo[1], (hi[2] - lo[2]) * 0.8), w = hi[0] - lo[0]; return { w, h, top: u => h * (1 - 0.12 * (2 * u / w) ** 2) }; };

describe('REQ-143 mirrors', () => {
  it('REQ-143.a two of a kind', () => { expect(Object.keys(MIRRORS).sort()).toEqual([...cars].sort()); for (const id of cars) { const [l, r] = mirrorsOf(id, M[id]); expect(l.kind, id).toBeTruthy(); expect(r.kind, id).toBe(l.kind); expect([l.w, l.h], id).toEqual([r.w, r.h]); expect(l.at[0], id).toBeCloseTo(-r.at[0], 3); expect(l.at.slice(1), id).toEqual(r.at.slice(1)); } });
  it('REQ-143.b in sight', () => {
    for (const id of cars) { const m = M[id], [l] = mirrorsOf(id, m), eye = [m.steer[0], m.steer[1] + 0.29, m.steer[2] + 0.5], big = Math.max(l.w, l.h);
      expect(big, id).toBeGreaterThanOrEqual(0.12); expect(big, id).toBeLessThanOrEqual(id === 'hauler' ? 0.4 : 0.26); expect(-l.at[0] + l.w / 2, id).toBeGreaterThan(m.dim[0] / 2 - 0.2); expect(-l.at[0] + l.w / 2, id).toBeLessThan(m.dim[0] / 2 + 0.12);
      const aside = Math.atan2(eye[0] - l.at[0], eye[2] - l.at[2]) * 180 / Math.PI; expect(aside, id).toBeGreaterThan(15); expect(aside, id).toBeLessThan(75); expect(eye[1] - l.at[1], id).toBeLessThan(0.45); expect(eye[1] - l.at[1], id).toBeGreaterThan(-0.1); }
  });
});
describe('REQ-144 wipers', () => {
  it('REQ-144.a long, and on the glass', () => {
    for (const id of cars) { const g = glass(id), W = wipersOf(g); expect(W.blades.length, id).toBeGreaterThan(0); const longest = Math.max(...W.blades.map(b => b.reach)); expect(longest >= g.h * 0.88 || longest >= g.w * 0.49, `${id} ${longest} of ${g.h} x ${g.w}`).toBe(true);
      for (const b of W.blades) for (let k = 0; k <= 40; k++) { const a = W.from + (W.to - W.from) * k / 40, u = b.at[0] + Math.cos(a) * b.reach, v = b.at[1] + Math.sin(a) * b.reach; expect(Math.abs(u), id).toBeLessThanOrEqual(g.w / 2 + 1e-6); expect(v, id).toBeLessThanOrEqual(g.top(u) + 1e-6); expect(v, id).toBeGreaterThanOrEqual(-0.03); } }
  });
  it('REQ-144.b two thirds in front of the driver', () => { for (const id of cars) { const g = glass(id), x = M[id].steer[0]; expect(cleared(wipersOf(g), g, x - 0.28, x + 0.28), id).toBeGreaterThan(0.66); } });
});
it('REQ-145.a one edge for all', () => { expect(edgeOf(0)).toBe(1); expect(edgeOf(0.01)).toBe(1); expect(edgeOf(0.08)).toBe(0); let last = 1; for (let d = 0; d < 0.1; d += 0.002) { expect(edgeOf(d)).toBeLessThanOrEqual(last); last = edgeOf(d); } });
it('EC-1 low glass', () => { const g = { w: 1.2, h: 0.24, top: () => 0.24 }, W = wipersOf(g); expect(W.blades.length).toBeGreaterThan(1); for (const b of W.blades) { expect(b.reach).toBeGreaterThan(0.18); expect(b.reach).toBeLessThanOrEqual(0.24); } });
