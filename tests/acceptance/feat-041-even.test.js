// FEAT-041. Every picture stays for the same number of refreshes.
import { describe, it, expect } from 'vitest';
import { Cadence } from '../../js/cadence.js';

/** A screen and a machine. cost: how long a picture takes to draw at a moment, in ms. Gives the pictures shown: { at, dt, held }. */
function watch({ hz, want = 60, cost = () => 3, seconds = 20, jitter = 0, floor, c = new Cadence({ want }), from = 0 }) {
  const P = 1000 / hz, out = []; c.screen(P); if (floor !== undefined) c.floor = floor; let free = 0, last = null, seed = 7;
  for (let i = 1; i < seconds * hz; i++) {
    const t = from + i * P; if (t < free) continue; // the machine is still busy: this refresh passes by
    seed = (seed * 16807) % 2147483647; const dt = c.due(t + (seed / 2147483647 - .5) * 2 * jitter); if (!(dt > 0)) continue;
    out.push({ i, at: t, dt, rate: c.rate, held: last === null ? 0 : i - last }); last = i; free = t + cost((t - from) / 1000) - .01;
  }
  return { out, c, P };
}
const late = (list, from = 0) => list.filter(f => f.held && f.at >= from * 1000);
describe('REQ-125 the same number of refreshes', () => {
  it('REQ-125.a on every screen', () => { for (const hz of [60, 75, 90, 120, 144, 165, 240]) { const { out } = watch({ hz }), held = new Set(late(out, 1).map(f => f.held)); expect(held.size, `${hz}`).toBe(1); const rate = hz / [...held][0]; expect(rate, `${hz}`).toBeGreaterThanOrEqual(45); expect(rate, `${hz}`).toBeLessThanOrEqual(90); } });
  it('REQ-125.b whole refreshes, and no time lost', () => { for (const hz of [60, 144]) { const { out, P } = watch({ hz, jitter: 2, seconds: 60 }), L = out.slice(60); let sum = 0; for (const f of L) { const n = f.dt * 1000 / P; expect(Math.abs(n - Math.round(n)), `${hz}`).toBeLessThan(.06); sum += f.dt; } expect(Math.abs(sum - (L.at(-1).at - out[59].at) / 1000), `${hz}`).toBeLessThan(.05); } });
});
describe('REQ-126 a rate that can be met', () => {
  it('REQ-126.a slower and even', () => { let odd = 0; const { out } = watch({ hz: 144, want: 0, seconds: 30, cost: () => (odd++ % 2 ? 9 : 5) }), L = late(out, 6), n = {}; for (const f of L) n[f.held] = (n[f.held] || 0) + 1; expect(Math.max(...Object.values(n)) / L.length).toBeGreaterThan(.95); expect(+Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]).toBeGreaterThanOrEqual(2); });
  it('REQ-126.b faster again, and patient', () => {
    const { out } = watch({ hz: 120, want: 0, seconds: 90, cost: t => (t < 20 ? 12 : 3) }); expect(late(out, 80).every(f => f.held === 1)).toBe(true); expect(late(out, 10).filter(f => f.at < 19000).every(f => f.held === 2)).toBe(true);
    const slow = watch({ hz: 120, want: 0, seconds: 400, cost: () => 12 }).out, tries = []; for (let i = 1; i < slow.length; i++) if (slow[i].rate > 100 && slow[i - 1].rate < 100) tries.push(slow[i].at); expect(tries.length).toBeGreaterThan(2);
    const gaps = tries.slice(1).map((t, i) => t - tries[i]); expect(late(slow, 200).filter(f => f.held !== 2).length).toBeLessThan(60); for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });
});
it('EC-1 a long pause', () => { const { c, P } = watch({ hz: 60 }), t = 60000; const dt = c.due(t); expect(dt).toBeGreaterThan(0); expect(dt).toBeLessThanOrEqual(.1); for (let i = 1; i < 60; i++) expect(c.due(t + i * P)).toBeCloseTo(1 / 60, 3); });
it('EC-2 not below the floor', () => { const { out } = watch({ hz: 60, seconds: 30, cost: () => 20, floor: 45 }); expect(out[0].dt).toBeGreaterThan(0); const c = watch({ hz: 60, seconds: 30, cost: () => 20, floor: 45 }).c; expect(c.rate).toBeGreaterThanOrEqual(45); expect(watch({ hz: 60, seconds: 30, cost: () => 20, floor: 20 }).c.rate).toBeCloseTo(30, 0); });
