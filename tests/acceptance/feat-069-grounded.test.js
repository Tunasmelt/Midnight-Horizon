// FEAT-069. Scenery stands on the ground that is drawn, and tunnels close over the car bit by bit.
import { describe, it, expect } from 'vitest';
import * as C from '../../js/core.js';
import { Route, heightAt, buildChunk, BIOMES } from '../../js/world.js';
import { landmarks, KINDS } from '../../js/landmarks.js';
const js = import.meta.glob('../../js/*.js'), foot = (await js['../../js/footing.js']?.()) ?? {}, H = C.ROAD.half, all = () => new Route([0, 1, 3, 5, 4, 2], 5200, 7);
const c = [0, 1.5, 1.6, 4, 8, 13, 19, 26, 34, 44, 56, 70, 86, 104, 126, 150, 180, 214, 252, 296, 350, 420, 510, 630, 790, 1000, 1300, 1700, 2300];
/** The ground between the corners that are drawn. */
const drawn = (r, x, s) => { const a = Math.abs(x) - H, q = Math.sign(x); if (a <= 0) return 0; let i = 0; while (c[i + 1] < a) i++; const u = (a - c[i]) / (c[i + 1] - c[i]), k = Math.floor(s / 8) * 8, v = (s - k) / 8, h = (j, z) => heightAt(r, q * (H + c[j]), z); return (1 - v) * ((1 - u) * h(i, k) + u * h(i + 1, k)) + v * ((1 - u) * h(i, k + 8) + u * h(i + 1, k + 8)); };
describe('REQ-210 scenery stands on the ground', () => {
  it('REQ-210.a no house and no container hangs in the air', () => {
    const r = all(); let n = 0, up = 0;
    for (let k = 3; k < 190; k += 4) { const o = buildChunk(r, k, 7); for (const kind of ['bld', 'cont']) for (let i = 0, a = o[kind] || []; i < a.length; i += 16) { const [x, y, s, sx, , sz] = a.slice(i, i + 6); if (Math.abs(x) < H + sx / 2 + 5 || y > 2) continue; let low = 1e9; for (const p of [-.5, .5]) for (const q of [-.5, .5]) { const z = s + q * sz; low = Math.min(low, drawn(r, x + p * sx + C.pathX(s) - C.pathX(z), z) + C.pathY(z) - C.pathY(s)); } n++; if (y - low > .6) up++; } }
    expect(n).toBeGreaterThan(300); expect(up / n).toBeLessThan(.02);
  }, 60000);
  it('REQ-210.b a landmark on land has level ground under it', () => {
    const r = all(), list = landmarks(r, 0, 31200, 7).filter(l => foot.LEVEL?.has(l.kind)); expect(list.length).toBeGreaterThan(5);
    for (const l of list) { const K = KINDS[l.kind], hs = []; for (const a of [-.9, 0, .9]) for (const b of [-.9, 0, .9]) if (Math.abs(l.x + a * K.wide) > H + 13) hs.push(heightAt(r, l.x + a * K.wide, l.s + b * K.long)); expect(Math.max(...hs) - Math.min(...hs), l.kind).toBeLessThan(.5); }
  });
  it('REQ-210.c landmarks follow the bend and the climb of the road; what spans the road stays square to it', () => { const kind = Object.keys(KINDS).find(k => !KINDS[k].over), over = Object.keys(KINDS).find(k => KINDS[k].over); for (const s of [900, 4100, 17000]) { expect(foot.turned({ kind, s }).yaw).toBeCloseTo(-Math.atan(C.slopeX(s)), 6); expect(foot.turned({ kind: over, s }).yaw).toBe(0); } });
});
describe('REQ-211 tunnels are smooth', () => {
  it('REQ-211.a daylight goes and comes back over many metres', () => { const r = all(), at = s => r.cover(s); expect(at(0)).toBe(1); expect(at(400)).toBe(0); let was = at(-260); for (let s = -260; s < 260; s++) { expect(Math.abs(at(s) - was)).toBeLessThan(.04); was = at(s); } });
  it('REQ-211.b the rock begins behind the lining, on both sides', () => { const r = all(); for (const q of [-1, 1]) { expect(heightAt(r, q * (H + 1.5), 0)).toBeLessThan(2); expect(heightAt(r, q * (H + 2.5), 0)).toBeGreaterThan(10); } });
});
it('EC-1 a drive that stays in one place has no tunnel', () => { const r = new Route([2], 5200, 7); for (const s of [0, 60, 2600]) { expect(r.cover(s)).toBe(0); expect(r.lamps(s)).toBe(1); } });
it('EC-2 level ground never lifts the verge beside the road', () => { const p = { x: H + 40, s: 500, wide: 60, long: 40, y: 5 }; expect(foot.onPad(p, H + 1.5, 500)).toBe(0); expect(foot.onPad(p, H + 40, 500)).toBe(1); expect(foot.onPad(p, H + 40, 700)).toBe(0); });
