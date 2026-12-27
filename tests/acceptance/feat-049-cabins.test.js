// FEAT-049. A cabin of its own for every player car, measured before anything is drawn.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { DRIVE } from '../../js/drive.js';
const cabins = await import('../../js/cabins.js').catch(() => ({}));

const { CABINS = {}, cabinOf = () => ({}), fit = () => ({}), dialsOf = () => [], sweep = () => 0, keysOf = () => [] } = cabins;
const cars = Object.keys(DRIVE), M = JSON.parse(fs.readFileSync('assets/cars.json', 'utf8')), at = id => fit(M[id], cabinOf(id));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

describe('REQ-141 a cabin that fits', () => {
  it('REQ-141.a one for each car, none alike', () => { expect(Object.keys(CABINS).sort()).toEqual([...cars].sort()); for (const a of cars) for (const b of cars) if (a < b) expect(same(CABINS[a], CABINS[b]), `${a} ${b}`).toBe(false); });
  it('REQ-141.b under the glass, in front of the wheel, inside the doors', () => {
    for (const id of cars) { const f = at(id), m = M[id]; expect(f.top, id).toBeLessThan(m.windshield.lo[1] + 0.09); expect(f.face, id).toBeLessThan(m.steer[2] - 0.08); expect(f.face, id).toBeGreaterThan(m.windshield.lo[2]); expect(f.half, id).toBeLessThanOrEqual(m.dim[0] / 2); expect(f.half, id).toBeGreaterThan(0.45); }
  });
  it('REQ-141.c read through the wheel', () => {
    for (const id of cars) {
      const f = at(id), { eye, wheel, panel } = f;
      for (const d of dialsOf(cabinOf(id), f).filter(d => d.kind === 'speed' || d.kind === 'rev')) {
        // Where the line from the eye to the dial's middle crosses the wheel, measured from its hub.
        const k = (wheel.z - eye[2]) / (panel.z - eye[2]), up = eye[1] + (panel.y + d.y - eye[1]) * k - wheel.y;
        expect(up, `${id} ${d.kind}`).toBeGreaterThan(0.035); expect(up, `${id} ${d.kind}`).toBeLessThan(wheel.r * 0.93);
      }
      expect(dialsOf(cabinOf(id), f).length, id).toBeGreaterThan(3);
    }
  });
});
describe('REQ-142 parts that work', () => {
  it('REQ-142.a dials inside the panel, none covered', () => {
    for (const id of cars) { const f = at(id), L = dialsOf(cabinOf(id), f); for (const k of ['speed', 'rev', 'fuel', 'temp']) expect(L.some(d => d.kind === k), `${id} ${k}`).toBe(true);
      for (const [i, a] of L.entries()) { expect(Math.abs(a.x) + a.r, `${id} ${a.kind}`).toBeLessThanOrEqual(f.panel.w / 2 + 1e-6); expect(Math.abs(a.y) + a.r, `${id} ${a.kind}`).toBeLessThanOrEqual(f.panel.h / 2 + 1e-6); for (const b of L.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y), `${id} ${a.kind} ${b.kind}`).toBeGreaterThanOrEqual((a.r + b.r) * 0.98); } }
  });
  it('REQ-142.b needles', () => { const a = [-5, 0, 10, 60, 110, 220, 400].map(v => sweep(v, 0, 220)); expect(a[0]).toBe(a[1]); expect(a[5]).toBe(a[6]); for (let i = 2; i < 6; i++) expect(Math.sign(a[i] - a[i - 1])).toBe(Math.sign(a[5] - a[1])); expect(Math.abs(a[5] - a[1])).toBeGreaterThan(3.5); expect(Number.isFinite(sweep(NaN, 0, 1))).toBe(true); });
  it('REQ-142.c every control in reach', () => {
    const K = keysOf(), ids = K.map(k => k.id); for (const id of ['power', 'prev', 'next', 'vol-', 'vol+', 'temp-', 'temp+', 'fan-', 'fan+', 'ac', 'mode', 'defog', 'lights', 'hazard', 'dome', 'unit', 'wip0', 'wip1', 'wip2', 'wip3', 'wip4']) expect(ids, id).toContain(id);
    for (const [i, a] of K.entries()) { expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1 && a.y + a.h <= 1, a.id).toBe(true); for (const b of K.slice(i + 1)) expect(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6, `${a.id} ${b.id}`).toBe(true); }
  });
});
it('EC-1 a car without a row', () => { const c = cabinOf('nothing'); expect(c.dash).toBeTruthy(); expect(dialsOf(c, fit(M.sedan, c)).length).toBeGreaterThan(3); });
