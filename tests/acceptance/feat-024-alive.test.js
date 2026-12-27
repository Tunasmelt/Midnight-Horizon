// FEAT-024. What friends in a room share: traffic, dents, broken things, and even movement.
import { describe, it, expect } from 'vitest';
import { Told, packCars, packHurt, readHurt, portion, okBroken, REACH, MANY } from '../../js/net/share.js';
import { Friend, pack, pace } from '../../js/net/friend.js';
import { Streets } from '../../js/city/streets.js';
import { newHurt, blow } from '../../js/city/wreck.js';

const TYPES = [{ id: 't_sedan', w: 4, wd: 1.8, ln: 4.9 }, { id: 't_bus', w: 1, wd: 2.7, ln: 11.5 }], DT = 1 / 120;
const street = () => { const s = new Streets(TYPES); for (let k = 0; k < 5; k++) s.fill(450, 400, 26, { clear: 0 }); return s; };

describe('REQ-084 the same traffic', () => {
  it('REQ-084.a a friend sees the cars where they are', () => {
    const s = street(), me = { x: 460, s: 410 }, told = new Told('a', TYPES), was = []; let off = 0, seen = 0;
    for (let i = 0; i < 120 * 20; i++) {
      s.step(DT); const now = i * DT * 1000; was.push(new Map(s.cars.map(c => [c.id, [c.x, c.s]]))); if (i % 13 === 0) expect(told.hear(JSON.parse(JSON.stringify(packCars(s.cars, me, TYPES, now + 7e5, s.time))), now + 40)).toBe(true);
      if (i % 2 === 0) told.step(DT * 2, now); if (i < 400) continue;
      for (const c of told.cars.values()) { let best = 1e9; for (let b = 12; b < 60; b += 3) { const q = was[i - b]?.get(c.n); if (q) best = Math.min(best, Math.hypot(q[0] - c.x, q[1] - c.s)); } if (best < 1e9) { off = Math.max(off, best); seen++; } }
    }
    expect(seen).toBeGreaterThan(3000); expect(off).toBeLessThan(.9); expect(told.clock).toBeCloseTo(s.time, 0);
  });
  it('REQ-084.b near friends divide the traffic instead of doubling it', () => { expect(portion(30, { x: 0, s: 0 }, [{ x: 20, s: 0 }, { x: 900, s: 900 }])).toBe(15); expect(portion(30, { x: 0, s: 0 }, [])).toBe(30); });
  it('REQ-084.c a car stays while a friend looks at it', () => {
    const s = street(), c = s.cars.find(q => !q.parked), f = { x: c.x + 10, s: c.s }; s.fill(c.x + 700, c.s, 26, { friends: [f] }); expect(s.cars).toContain(c); s.fill(c.x + 700, c.s, 26, {}); expect(s.cars).not.toContain(c);
  });
});

describe('REQ-085 the same damage', () => {
  it('REQ-085.a dents and wrecks of a friend', () => { const h = newHurt(); blow(h, { into: 18, side: 1, along: 1 }); const q = readHurt(JSON.parse(JSON.stringify(packHurt(h, 5)))); q.at.forEach((v, i) => expect(v).toBeCloseTo(h.at[i], 1)); expect(q.dead).toBe(false); blow(h, { into: 90 }); expect(readHurt(packHurt(h, 6)).dead).toBe(true); });
  it('REQ-085.b broken things by number', () => { expect(okBroken([[4, 10, -3], [9, 0, 0]], 10)).toBe(true); for (const bad of [[[10, 0, 0]], [[-1, 0, 0]], [[1.5, 0, 0]], [[1, 1e9, 0]], [[1, NaN, 0]], 'x', Array(200).fill([1, 0, 0])]) expect(okBroken(bad, 10)).toBe(false); });
});

describe('REQ-086 friends drive evenly', () => {
  const drive = (gap, jitter, loss) => {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, V = 20, yaw = t => .5 * Math.sin(t * 1.3), at = [[0, 0]]; for (let i = 1; i < 14000; i++) at.push([at[i - 1][0] + Math.sin(yaw(i / 1000)) * V / 1000, at[i - 1][1] + Math.cos(yaw(i / 1000)) * V / 1000]);
    const post = [], f = new Friend({}); for (let t = 0; t < 13; t += gap / 1000) { if (rnd() < loss) continue; const [x, s] = at[Math.floor(t * 1000)]; post.push({ a: t + .03 + rnd() * jitter / 1000, m: pack({ x, s, yaw: yaw(t), v: V, y: 0, tip: 0, t: t * 1000 + 5e6 }) }); } post.sort((a, b) => a.a - b.a);
    let last = null, ls = null, off = 0; const jerk = []; for (let t = 0; t < 12; t += 1 / 60) { while (post[0]?.a <= t) f.hear(post.shift().m, t * 1000); f.step(1 / 60, t * 1000); if (t < 2) { last = [f.x, f.s]; continue; } let best = 1e9; for (let d = 0; d < 450; d += 4) { const q = at[Math.max(0, Math.floor(t * 1000 - d))]; best = Math.min(best, Math.hypot(q[0] - f.x, q[1] - f.s)); } off = Math.max(off, best); const v = Math.hypot(f.x - last[0], f.s - last[1]) * 60; if (ls !== null) jerk.push(Math.abs(v - ls)); ls = v; last = [f.x, f.s]; }
    return { off, jerk: jerk.sort((a, b) => a - b)[Math.floor(jerk.length * .95)] };
  };
  it('REQ-086.a on a poor connection too', () => { for (const [g, j, l] of [[33, 30, 0], [48, 70, .05], [66, 120, .1]]) { const r = drive(g, j, l); expect(r.off, `${g}`).toBeLessThan(.5); expect(r.jerk, `${g}`).toBeLessThan(1.5); } });
  it('REQ-086.b often to those near by, seldom to those far away', () => { expect(pace(50)).toBeLessThan(40); expect(pace(900)).toBeGreaterThan(120); });
});

it('EC-1 nonsense from a friend changes nothing', () => {
  const t = new Told('a', TYPES), row = [1, 0, 1000, 1000, 0, 10, 0, 5]; expect(t.hear(['t', 0, 0, row], 0)).toBe(true); const n = t.cars.size;
  for (const bad of [null, [], ['t'], ['t', NaN, 0], ['t', 1, 0, [1]], ['t', 1, 0, [2, 99, 0, 0, 0, 0, 0, 0]], ['t', 1, 0, [2, 0, 1e9, 0, 0, 0, 0, 0]], ['t', 1, 0, [2, 0, 1, 1, 0, 0, 0, null]], ['t', 1, 0, ...Array(99).fill(row)]]) expect(t.hear(bad, 5)).toBe(false);
  expect(t.cars.size).toBe(n); for (const bad of [null, ['d'], ['d', 1, 2, 3], ['d', 1, 1, 1, 1, 1, 'x']]) expect(readHurt(bad)).toBe(null);
});
it('EC-2 a message stays small', () => { const many = Array.from({ length: 200 }, (_, i) => ({ id: i, T: TYPES[0], x: 500 + i % 20, s: 500, yaw: 1, v: 12, col: [.5, .5, .5], hurt: { at: [1, 1, 1, 1], all: .9, dead: false } })); const m = packCars(many, { x: 500, s: 500 }, TYPES, 1e9, 9999); expect(m.length).toBeLessThanOrEqual(MANY + 3); expect(JSON.stringify(m).length).toBeLessThan(2500); expect(REACH).toBeGreaterThan(150); });
