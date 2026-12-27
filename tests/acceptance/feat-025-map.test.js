// FEAT-025. Both maps against the city itself.
import { describe, it, expect } from 'vitest';
import { plan, shown, onRound, SPAN, LOW } from '../../js/city/plan.js';
import { buildCity, ground, WATER, inside, open, half, BLOCK, N, RAMPS } from '../../js/city/map.js';

const city = buildCity(), list = plan(city), house = (x, s) => city.houses.some(h => !h.y && Math.abs(x - h.x) < h.w / 2 && Math.abs(s - h.s) < h.d / 2);
const street = (x, s) => { const i = Math.round(x / BLOCK), j = Math.round(s / BLOCK), a = Math.floor(s / BLOCK), b = Math.floor(x / BLOCK); return i >= 0 && i <= N && s >= 0 && s < 1000 && Math.abs(x - i * BLOCK) < half(i) && open(i, a, true) || j >= 0 && j <= N && x >= 0 && x < 1000 && Math.abs(s - j * BLOCK) < half(j) && open(b, j, false); };

describe('REQ-087 the map is the city', () => {
  it('REQ-087.a ten thousand spots', () => {
    let seed = 5, wrong = []; const R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, kinds = new Set();
    for (let k = 0; k < 10000; k++) {
      const x = R() * 1090 - 20, s = R() * 1040 - 20; if (RAMPS.some(r => Math.hypot(r.x - x, r.s - s) < 9)) continue; const now = shown(list, x, s), wet = ground(x, s) <= WATER; kinds.add(now);
      const true_ = wet ? 'water' : street(x, s) ? 'street' : house(x, s) ? 'house' : ''; if (true_ ? now !== true_ : ['water', 'street', 'house'].includes(now)) wrong.push([Math.round(x), Math.round(s), now, true_]);
    }
    // Half a metre at an edge is less than a pixel.
    expect(wrong.length, JSON.stringify(wrong.slice(0, 6))).toBeLessThan(25); expect(kinds.size).toBeGreaterThan(7);
  });
  it('REQ-087.b the corner map turns and measures right', () => {
    const me = { x: 500, s: 500, yaw: .7 }, R = 150;
    for (let a = 0; a < 6.28; a += .3) { const q = onRound(me, { x: 500 + Math.sin(a) * 40, s: 500 + Math.cos(a) * 40 }, R); expect(Math.hypot(q.x, q.y)).toBeCloseTo(40 * 2 * R / SPAN, 3); expect(Math.sin(Math.atan2(q.x, -q.y) - (a - .7))).toBeCloseTo(0, 5); }
    const up = onRound(me, { x: 500 + Math.sin(.7) * 30, s: 500 + Math.cos(.7) * 30 }, R); expect(up.x).toBeCloseTo(0, 5); expect(up.y).toBeLessThan(0);
  });
  it('REQ-087.c what is too far away sits on the rim, in its true direction', () => {
    const me = { x: 200, s: 300, yaw: 2 }, R = 150; for (let a = 0; a < 6.28; a += .2) { const q = onRound(me, { x: 200 + Math.sin(a) * 700, s: 300 + Math.cos(a) * 700 }, R, 8); expect(q.out).toBe(true); expect(Math.hypot(q.x, q.y + (LOW - .5) * 2 * R)).toBeCloseTo(R - 8, 3); expect(Math.sin(Math.atan2(q.x, -q.y) - (a - 2))).toBeCloseTo(0, 5); }
  });
});
it('EC-1 the player’s own spot', () => { const q = onRound({ x: 1, s: 2, yaw: 3 }, { x: 1, s: 2 }, 150); expect([Math.abs(q.x), Math.abs(q.y)]).toEqual([0, 0]); expect(inside(city, 500, 500)).toBe(false); });
