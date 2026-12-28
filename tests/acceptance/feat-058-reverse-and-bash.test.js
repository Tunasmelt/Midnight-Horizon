// FEAT-058. Reverse, the windscreen, one light for each lamp, and one or two hits.
import { describe, it, expect } from 'vitest';
import * as drive from '../../js/drive.js';
import { Glass, glassFor, MARKS } from '../../js/glass.js';
import * as sky from '../../js/settings.js';
import * as lamps from '../../js/lamps.js';
import * as wreck from '../../js/city/wreck.js';
import fs from 'node:fs';

const DT = 1 / 120, road = { grip: 1, curve: 0, slope: 0 }, none = { thr: 0, brk: 0, steer: 0, hand: false };
const go = (d, secs, inp, r = road, each) => { for (let i = 0; i < secs * 120; i++) { drive.stepDrive(d, { ...none, ...inp }, r, drive.setupFor('sedan'), {}, DT); each?.(d); } return d; };
const stand = r => { const d = drive.newDrive('sedan', 12); for (let i = 0; i < 1200 && d.v > 0; i++) go(d, DT, { brk: 1, goBack: true }, r); return d; };

describe('REQ-171 reverse', () => {
  it('REQ-171.a holding the brake', () => { const d = stand(); expect(d.v).toBe(0); go(d, .25, { brk: 1, goBack: true }); expect(d.v).toBe(0); go(d, .75, { brk: 1, goBack: true }); expect(d.v).toBeLessThan(-.5); go(d, 6, { brk: 1, goBack: true }); expect(d.v * 3.6).toBeLessThan(-30); });
  it('REQ-171.b only where the game asks for it', () => { const d = stand(); go(d, 4, { brk: 1 }); expect(d.v).toBe(0); go(d, 5, { brk: 1, goBack: true }); expect(d.v).toBeLessThan(-5); go(d, 3, { thr: 1 }); expect(d.v).toBeGreaterThan(1); });
  it('EC-1 on a slope', () => { for (const slope of [-.06, .06]) { const r = { ...road, slope }, d = stand(r); go(d, .2, { brk: 1, goBack: true }, r); expect(Math.abs(d.v)).toBeLessThan(.05); go(d, 4, { brk: 1, goBack: true }, r); expect(d.v).toBeLessThan(-2); } });
});
describe('REQ-172 the windscreen', () => {
  it('REQ-172.a every weather, and soon', () => {
    const all = [...fs.readFileSync('js/sky.js', 'utf8').matchAll(/^ {2}(\w+): \{ name: '[^']+', rain:/gm)].map(m => m[1]), plain = glassFor('nowhere', 'clear'); expect(all).toContain('hurricane'); expect(sky).toBeDefined();
    for (const w of all.filter(w => !['clear', 'cloudy', 'overcast'].includes(w))) expect(MARKS.some(k => glassFor('nowhere', w)[k] > plain[k]), w).toBe(true);
    const g = new Glass(); g.go('neon', 'blizzard'); g.snap(); expect(g.all.snow).toBeGreaterThan(.8); g.go('neon', 'clear'); for (let i = 0; i < 60 * 10; i++) g.step(1 / 60, {}); expect(g.all.snow).toBeLessThan(.05); expect(g.all.frost).toBeLessThan(.05); g.go('neon', 'blizzard'); for (let i = 0; i < 60 * 10; i++) g.step(1 / 60, {}); expect(g.all.snow).toBeGreaterThan(.9);
  });
});
/** Points and colours of the biggest mesh in a model file. */
function points(id) {
  const b = fs.readFileSync(`assets/${id}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()); if (JSON.stringify(j.extensionsRequired || []).match(/meshopt|draco/i)) return null;
  const at = 28 + n, out = []; for (const m of j.meshes) for (const p of m.primitives) if (p.attributes.COLOR_0 !== undefined) out.push([p.attributes.POSITION, p.attributes.COLOR_0].map(i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5126: ['readFloatLE', 4, 1], 5121: ['readUInt8', 1, 255], 5123: ['readUInt16LE', 2, 65535], 5122: ['readInt16LE', 2, 32767], 5120: ['readInt8', 1, 127] }[a.componentType], c = { VEC3: 3, VEC4: 4 }[a.type], s = v.byteStride || T[1] * c, r = []; for (let k = 0; k < a.count; k++) for (let q = 0; q < c; q++) r.push(b[T[0]](at + (v.byteOffset || 0) + (a.byteOffset || 0) + k * s + q * T[1]) / (a.normalized || T[1] === 4 ? (T[1] === 4 ? 1 : T[2]) : 1)); return r; }));
  return out;
}
describe('REQ-173 one light for each lamp', () => {
  it('REQ-173.a where the lamp is', () => {
    // A car whose lamps are not where one would guess: high, far apart, and round the corner.
    const pos = [], mask = [], add = (x, y, z, ...m) => { for (const q of [-1, 1]) { pos.push(q * x, y, z); mask.push(0, ...m, 0); } };
    add(.8, .9, -2, 1, 0); add(.7, .8, -2, 1, 0); add(.5, 1.3, 2.1, 0, 1); add(.6, 1.1, 2.1, 0, 1); add(.95, 1.2, 1.2, 0, 1); add(0, 0, 0, 0, 0);
    const s = lamps.lampSpots(pos, mask); s.front.forEach((v, i) => expect(v).toBeCloseTo([.75, .85, 2][i], 5)); s.back.forEach((v, i) => expect(v).toBeCloseTo([.55, 1.2, -2.1][i], 5));
    const S = { long: 4.9, wide: 1.8, t: 0, night: 1, spots: s }, back = lamps.lampsOf({ brake: 1 }, { ...S, way: -1 }).glows, front = lamps.lampsOf({}, { ...S, way: 1 }).glows; expect(back.map(g => g.slice(0, 3))).toEqual([[s.back[2], -s.back[0], s.back[1]], [s.back[2], s.back[0], s.back[1]]]); expect(front.map(g => Math.abs(g[1]))).toEqual([s.front[0], s.front[0]]);
    for (const id of ['t_sedan', 't_police', 't_pickup']) { const list = points(id); if (!list?.length) continue; for (const [p, m] of list) { const q = lamps.lampSpots(p, m); if (q.back) { expect(q.back[2]).toBeLessThan(-1); expect(q.back[1]).toBeGreaterThan(.3); } } }
  });
  it('EC-2 no lamp marked', () => { const s = lamps.lampSpots([1, 1, 1, -1, 1, 1], [0, 0, 0, 0, 0, 0, 0, 0]); expect(s).toEqual({ front: null, back: null }); const l = lamps.lampsOf({ brake: 1 }, { long: 4.9, wide: 1.8, t: 0, night: 1, way: -1, spots: s }); expect(l.glows).toHaveLength(2); expect(l.glows[0][0]).toBeLessThan(-2); });
});
describe('REQ-174 one hit or two', () => {
  it('REQ-174.a fast one, slow two', () => { const K = 1 / 3.6; for (const v of [70, 90, 160]) { const h = wreck.newHurt(); expect(wreck.bash(h, v * K + .01, 0)).toBe('blast'); expect(h.dead).toBe(true); } for (const v of [22, 40, 65]) { const h = wreck.newHurt(); wreck.blow(h, { into: v * K, share: 2 }, { tough: .2 }); expect(wreck.bash(h, v * K, 1)).toBe('bash'); expect(h.dead).toBe(false); expect(h.all).toBeLessThan(1); expect(wreck.bash(h, v * K, 4)).toBe('blast'); expect(h.dead).toBe(true); expect(h.all).toBe(1); } });
  it('REQ-174.b one bump is one hit', () => { const h = wreck.newHurt(); for (let t = 0; t < .5; t += .05) expect(wreck.bash(h, 10, t)).toBe('bash'); expect(h.dead).toBe(false); const g = wreck.newHurt(); for (let t = 0; t < 20; t++) expect(wreck.bash(g, 5, t)).toBe(''); expect(g.dead).toBe(false); });
});
