// FEAT-044. Tyre marks: unbroken, and they stay until they fade.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Marks } from '../../js/marks.js';
import * as wheels from '../../js/wheels.js';

const DT = 1 / 60, marks = () => new Marks(new THREE.Scene), four = (s, x, a) => ({ FL: { s: s + 1.3, x: x - .8, a, w: .2 }, FR: { s: s + 1.3, x: x + .8, a, w: .2 }, RL: { s: s - 1.3, x: x - .8, a, w: .2 }, RR: { s: s - 1.3, x: x + .8, a, w: .2 } });
const pieces = m => { const P = m.pos.array, I = m.info.array, out = []; for (let q = 0; q < P.length / 12; q++) if ([0, 1, 2, 3].some(k => I[(q * 4 + k) * 3 + 1])) { const e = k => [(P[(q * 4 + k) * 3] + P[(q * 4 + k + 1) * 3]) / 2, m.from - (P[(q * 4 + k) * 3 + 2] + P[(q * 4 + k + 1) * 3 + 2]) / 2]; out.push({ a: e(0), b: e(2) }); } return out; };
const skid = (m, len, v, path = () => 0, a = () => 1) => { for (let d = 0; d <= len; d += v * DT) m.update(DT, 1000 + d, four(1000 + d, path(d), a(d)), 0); };
const covered = (list, x, s) => list.some(({ a, b }) => { const dx = b[0] - a[0], ds = b[1] - a[1], L = dx * dx + ds * ds || 1, k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (s - a[1]) * ds) / L)); return Math.hypot(a[0] + dx * k - x, a[1] + ds * k - s) < .06; });
describe('REQ-132 unbroken', () => {
  it('REQ-132.a 600 m on four tyres', () => { const m = marks(); skid(m, 600, 40); const L = pieces(m); for (const s of [1000.5, 1001.5, 1150, 1400, 1590]) for (const x of [-.8, .8]) expect(covered(L, x, s), `${x} ${s}`).toBe(true); });
  it('REQ-132.b no flicker, and an end', () => {
    expect(wheels.pressing).toBeTypeOf('function'); let a = 0, least = 1; for (let i = 0; i < 240; i++) { a = wheels.pressing(a, i % 12 < 6 ? .7 : 0, DT); if (i > 12) least = Math.min(least, a); } expect(least).toBeGreaterThan(.2);
    a = .8; let far = 0; while (a > .03 && far < 50) { a = wheels.pressing(a, 0, DT); far += 100 / 3.6 * DT; } expect(far).toBeLessThan(6); let up = 0; a = 0; while (a < .5 && up < 1) { a = wheels.pressing(a, .8, DT); up += DT; } expect(up).toBeLessThan(.08);
  });
  it('REQ-132.c fewer pieces when straight, no gap', () => { const S = marks(), C = marks(), bend = d => 12 * Math.sin(d / 18); skid(S, 120, 30); skid(C, 120, 30, bend); const s = pieces(S), c = pieces(C); expect(s.length).toBeGreaterThan(40); expect(s.length).toBeLessThan(c.length / 2); for (let d = 6; d < 112; d += .7) { expect(covered(s, .8, 1000 + d), `straight ${d}`).toBe(true); expect(covered(c, bend(d - 1.3) + .8, 1000 + d - 2.6 + 1.3 - 1.3 + 1.3) || covered(c, bend(d) + .8, 1000 + d + 1.3), `bent ${d}`).toBe(true); } });
});
it('EC-1 put back on the road', () => { const m = marks(); skid(m, 30, 30); const n = pieces(m).length; expect(n).toBeGreaterThan(8); m.lift(); m.update(DT, 1031, four(1031, 4, 1), 0); expect(pieces(m).every(({ a, b }) => Math.abs(a[0] - b[0]) < .5)).toBe(true); expect(wheels.pressing).toBeTypeOf('function'); });
