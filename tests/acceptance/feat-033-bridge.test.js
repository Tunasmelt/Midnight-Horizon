// FEAT-033. The great bridge, without graphics: where it stands, what lies under it, and what keeps clear.
import { describe, expect, it } from 'vitest';
import { STRAIT, bridgeNear, cableAt, openAt } from '../../js/strait.js';
import { Route, BIOMES, TUN, CH, heightAt, buildChunk } from '../../js/world.js';
import { ROAD } from '../../js/core.js';
import { KINDS, landmarks } from '../../js/landmarks.js';

const way = new Route([0, 1, 2, 3, 4, 5], 5200, 7), COAST = BIOMES.findIndex(b => b.id === 'coast'), mid = (COAST + .5) * way.len, H = ROAD.half;
describe('REQ-109 across the strait', () => {
  it('REQ-109.a one for every crossing', () => {
    for (let k = 0; k < 12; k++) { const s = (k + .5) * way.len, br = bridgeNear(way, s); if (way.biome(k) === COAST) { expect(br).toBe(s); expect(way.len / 2 - STRAIT.half).toBeGreaterThan(TUN); } else expect(br === null || Math.abs(br - s) > STRAIT.half * 2).toBe(true); }
    const own = new Route([COAST], 1e9, 7, 3200); expect(bridgeNear(own, 100)).toBe(1600); expect(bridgeNear(own, 5000)).toBe(4800); expect(STRAIT.name).not.toMatch(/golden|gate/i);
  });
  it('REQ-109.b water below, road above', () => { for (const x of [-1, 1]) for (const d of [0, 300, -600]) expect(heightAt(way, x * (H + 6), mid + d)).toBeLessThan(-40); for (const d of [0, 400, 900]) expect(Math.abs(heightAt(way, 5, mid + d))).toBeLessThan(.2); expect(heightAt(way, H + 6, mid + STRAIT.half + 700)).toBeGreaterThan(-10); });
  it('REQ-109.c the cables', () => { let low = 1e9; for (let u = -STRAIT.half; u <= STRAIT.half; u += 3) low = Math.min(low, cableAt(u)); expect(low).toBeGreaterThan(2); expect(cableAt(STRAIT.tower)).toBeGreaterThan(cableAt(0) + 100); expect(cableAt(-200)).toBeCloseTo(cableAt(200)); });
});
it('REQ-110.a room around it', () => {
  let bare = 0, dressed = 0; const count = s => { const k = buildChunk(way, Math.floor(s / CH), 7); let n = 0; for (const key of ['bld', 'tree', 'rock1', 'rock2', 'cliff']) for (let i = 0; i < (k[key]?.length || 0); i += 16) if (Math.abs(k[key][i]) > H + 5) n++; return n; };
  for (let d = -480; d <= 480; d += CH) bare += count(mid + d); for (let d = 1200; d <= 2000; d += CH) dressed += count(mid + d); expect(bare).toBe(0); expect(dressed).toBeGreaterThan(10);
  for (const l of landmarks(way, mid - 600, mid + 600)) if (openAt(Math.abs(l.s - mid)) > 0) expect(['fort', 'freighter']).toContain(l.kind); expect(KINDS.fort.place).toBe('coast');
});
it('EC-1 no coast, no bridge', () => { const r = new Route([0, 2], 5200, 7); for (let s = 0; s < 30000; s += 700) expect(bridgeNear(r, s)).toBe(null); });
