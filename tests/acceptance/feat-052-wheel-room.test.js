// FEAT-052. The steering wheel turns freely.
import { describe, it, expect } from 'vitest';
const { wheelRoom = () => NaN } = await import('../../js/cabins.js');
const ring = (r, z, n = 24) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r, z]).flat(), at = { r: .19, rim: .0155, eye: .5 };
const after = (pts, by) => { let top = -9; for (let i = 0; i < pts.length; i += 3) if (Math.hypot(pts[i], pts[i + 1]) < at.r + at.rim) top = Math.max(top, pts[i + 2] - by); return top; };

describe('REQ-147 room for the wheel', () => {
  it('REQ-147.a clear of the hood, and left alone when free', () => {
    for (const z of [-.02, -.005, 0, .012, .025]) for (const r of [.1, .17, .2]) { const p = ring(r, z), by = wheelRoom(p, at); expect(by, `${z} ${r}`).toBeGreaterThan(0); expect(after(p, by)).toBeLessThanOrEqual(-at.rim - .01 + 1e-9); }
    expect(wheelRoom(ring(.17, -.06), at)).toBe(0); expect(wheelRoom(ring(.26, .05), at)).toBe(0);
  });
  it('REQ-147.b never far, never in the face', () => {
    expect(wheelRoom(ring(.17, .3), at)).toBeLessThanOrEqual(.09); expect(wheelRoom(ring(.17, .05), { ...at, eye: .28 })).toBeLessThanOrEqual(.03 + 1e-9); expect(wheelRoom(ring(.17, .05), { ...at, eye: .2 })).toBe(0);
  });
});
it('EC-1 nothing, or nonsense', () => { expect(wheelRoom([], at)).toBe(0); expect(wheelRoom([NaN, 0, 1, .1, NaN, .02, .1, .1, NaN], at)).toBe(0); });
