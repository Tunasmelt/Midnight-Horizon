// FEAT-014. Landmarks, a roadside of its own and life in every place.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ROAD } from '../../js/core.js';
import { BIOMES, Route, TUN, buildChunk, CH } from '../../js/world.js';
import { KINDS, SLOT, landmarks, landmarkIn, moving, ROADSIDE, taken } from '../../js/landmarks.js';
import { Marks, filling } from '../../js/marks.js';

const all = new Route([0, 1, 2, 3, 4, 5]), alone = i => new Route([i], 1e9), CRUISE = 27.8;

describe('REQ-047 landmarks', () => {
  it('REQ-047.a at least three a place, one in view every 40 seconds', () => {
    BIOMES.forEach((b, i) => {
      expect(Object.values(KINDS).filter(k => k.place === b.id).length, b.id).toBeGreaterThanOrEqual(3); const list = landmarks(alone(i), 0, 60000, 7); expect(new Set(list.map(l => l.kind)).size, b.id).toBeGreaterThanOrEqual(3); expect(list.every(l => l.place === b.id)).toBe(true);
      for (let j = 1; j < list.length; j++) expect(list[j].s - list[j - 1].s, b.id).toBeLessThan(40 * CRUISE);
    });
    const trip = landmarks(all, 0, 6 * 5200, 7); expect(new Set(trip.map(l => l.place)).size).toBe(6); expect(trip.length).toBeGreaterThan(30);
  });
  it('REQ-047.b always in the same spot, and never on the road', () => {
    expect(landmarks(all, 0, 40000, 7)).toEqual(landmarks(all, 0, 40000, 7)); expect(landmarks(all, 9000, 12000, 7)).toEqual(landmarks(all, 0, 40000, 7).filter(l => l.s >= 9000 && l.s <= 12000));
    for (let seed = 1; seed < 9; seed++) for (const l of landmarks(all, 0, 60000, seed)) { const K = KINDS[l.kind]; if (K.over) expect(K.over, l.kind).toBeGreaterThan(8); else expect(Math.abs(l.x) - K.wide, l.kind).toBeGreaterThan(ROAD.half + 3); }
    // Houses and trees keep clear of them.
    const r = alone(0), l = landmarks(r, 0, 30000, 7).find(l => l.kind === 'screen'); for (let c = Math.floor((l.s - 40) / CH); c <= Math.floor((l.s + 40) / CH); c++) { const o = buildChunk(r, c, 7); for (const k of ['bld', 'tree']) for (let i = 0; i < (o[k]?.length || 0); i += 16) expect(taken([l], o[k][i], o[k][i + 2])).toBe(false); }
  });
});

it('REQ-048.a no two places share a lamp, a rail, a surface or a sign', () => { for (const what of [r => [r.lamp.gap, r.lamp.high, r.lamp.shape, ...r.lamp.post], r => [...r.rail, r.wood], r => [...r.road, r.joints, r.edge], r => r.sign]) expect(new Set(BIOMES.map(b => JSON.stringify(what(ROADSIDE[b.id])))).size).toBe(6); expect(new Set(BIOMES.map(b => ROADSIDE[b.id].lamp.shape)).size).toBeGreaterThanOrEqual(4); });

it('REQ-049.a something moves in every place, and keeps off the road', () => {
  const lives = new Set();
  for (const [kind, K] of Object.entries(KINDS)) for (const side of K.side ? [K.side] : [-1, 1]) for (const seed of [.1, .8]) {
    const l = { kind, place: K.place, s: 0, side, seed, x: K.over ? 0 : side * (ROAD.half + K.near) }, a = moving(l, 10), b = moving(l, 11); if (JSON.stringify(a) !== JSON.stringify(b)) lives.add(K.place);
    for (let t = 0; t < 400; t += 3.7) for (const q of moving(l, t)) { for (const v of [q.x, q.y, q.s, q.ry, q.rx, q.rz, q.k]) expect(Number.isFinite(v)).toBe(true); if (Math.abs(l.x + q.x) < ROAD.half + 2) expect(q.y, `${kind}, ${q.part}`).toBeGreaterThan(9.5); }
  }
  expect([...lives].sort()).toEqual(BIOMES.map(b => b.id).sort());
});

it('REQ-050.a snow fills a track, and faster the harder it snows', () => {
  const lay = fall => { const m = new Marks(new THREE.Scene()); for (let i = 0; i < 20; i++) m.update(1 / 60, i, { FL: { s: i, x: 5, a: .8, w: .2 } }, 1, fall); const at = m.own.uFill.value, fresh = m.left(at); let gone = 0; while (m.left(at) > 0 && gone < 900) { m.update(.1, 20, {}, 1, fall); gone += .1; } return { fresh, gone }; };
  const hard = lay(1), light = lay(.3), none = lay(0); for (const q of [hard, light, none]) expect(q.fresh).toBe(1); expect(hard.gone).toBeLessThan(30); expect(light.gone).toBeGreaterThan(hard.gone * 1.8); expect(none.gone).toBeGreaterThan(light.gone * 2); expect(filling(.65)).toBeGreaterThan(filling(0));
});

it('EC-1 beside a tunnel mouth it moves on', () => { let moved = 0; for (let seed = 1; seed < 30; seed++) for (let k = 0; k < 60; k++) { const l = landmarkIn(all, k, seed); if (!l) continue; const d = ((l.s % all.len) + all.len) % all.len, gap = Math.min(d, all.len - d); expect(gap).toBeGreaterThanOrEqual(TUN / 2 + KINDS[l.kind].long + 20); if (l.s < k * SLOT + 200 || l.s > k * SLOT + 420) moved++; } expect(moved).toBeGreaterThan(5); });
