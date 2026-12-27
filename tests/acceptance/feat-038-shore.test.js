// FEAT-038. The beach, the wear of snow and the trees, as numbers.
import { describe, it, expect } from 'vitest';
import { SEA, beachAt, washAt, edgeAt, wear } from '../../js/ground.js';
import { BIOMES, Route, buildChunk, heightAt, biomeIndex } from '../../js/world.js';
import { ROAD } from '../../js/core.js';
import { STRAIT } from '../../js/strait.js';

const H = ROAD.half, coast = new Route([STRAIT.place], 1e9, 7, 20000);
describe('REQ-118 the beach', () => {
  it('REQ-118.a falls gently to the water', () => {
    let edge = null; for (let ax = 14; ax < 60; ax += .5) { if (edge === null && beachAt(ax) < SEA) edge = ax; expect(beachAt(ax) - beachAt(ax + .5), `${ax}`).toBeGreaterThanOrEqual(0); if (ax < 40) expect(beachAt(ax) - beachAt(ax + .5), `${ax}`).toBeLessThan(.12); } expect(edge).toBeGreaterThan(24); expect(edge).toBeLessThan(44); expect(beachAt(130)).toBeLessThan(-11);
    for (let s = 0; s < 3000; s += 170) expect(Math.abs(heightAt(coast, H + 32, s) - beachAt(32)), `${s}`).toBeLessThan(.5);
  });
  it('REQ-118.b waves run up and back', () => {
    const at = s => Array.from({ length: 600 }, (_, i) => edgeAt(s, i / 10)), a = at(0), b = at(130); for (const e of [...a, ...b]) { expect(e).toBeGreaterThan(14); expect(e).toBeLessThan(50); } expect(Math.max(...a) - Math.min(...a)).toBeGreaterThan(3); for (let i = 1; i < 600; i++) expect(Math.abs(a[i] - a[i - 1])).toBeLessThan(.6);
    expect(a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / 600).toBeGreaterThan(.5); for (let s = 0; s < 500; s += 5) expect(Math.abs(edgeAt(s, 7) - edgeAt(s + 1, 7))).toBeLessThan(.8); expect(washAt(3, 4)).toBeGreaterThanOrEqual(0);
  });
});
it('REQ-119.a lanes are worn unevenly', () => {
  const lane = l => Array.from({ length: 1000 }, (_, i) => wear(l, i * 2)), all = Array.from({ length: 9 }, (_, l) => lane(l)); all.forEach((w, l) => { expect(Math.min(...w), `lane ${l}`).toBeLessThan(.2); expect(Math.max(...w), `lane ${l}`).toBeGreaterThan(.75); for (let i = 1; i < w.length; i++) expect(Math.abs(w[i] - w[i - 1])).toBeLessThan(.06); for (const v of w) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } });
  for (let l = 1; l < 9; l++) expect(all[l].reduce((n, v, i) => n + Math.abs(v - all[l - 1][i]), 0) / 1000, `lanes ${l - 1} and ${l}`).toBeGreaterThan(.15);
});
it('REQ-120.a a wood along the road', () => { const r = new Route([biomeIndex('forest')], 1e9, 7); let n = 0; for (let c = 1; c < 21; c++) { const t = buildChunk(r, c, 7).tree; n += t.length / 16; for (let i = 0; i < t.length; i += 16) expect(Math.abs(t[i])).toBeGreaterThanOrEqual(H + 4); } expect(n / 20).toBeGreaterThanOrEqual(230); });
it('EC-1 the beach ends at the strait', () => { const mid = 10000; expect(beachAt(30)).toBeGreaterThan(-4.5); for (const d of [0, 300, -600]) expect(heightAt(coast, H + 30, mid + d)).toBeLessThan(-40); expect(BIOMES[STRAIT.place].id).toBe('coast'); });
