// FEAT-067. What a walk through the live game turned up.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { heights } from '../../js/city/heights.js';
import { HILLS } from '../../js/city/hills.js';
import { SIGNS } from '../../js/city/places.js';
import { JOBS } from '../../js/city/jobs.js';
const read = f => fs.readFileSync(f, 'utf8');
/** How many faces of the land a car would drive through, looking along a tunnel at every height and place across it. */
const land = () => {
  const seen = [], scene = { w: { P: {}, M: {} }, paint: new THREE.MeshBasicMaterial(), add: m => (seen.push(m), m) }, one = () => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); g.deleteAttribute('uv'); return g; };
  try { heights(scene, { box: one, join: l => l[0] || one() }); } catch (e) { if (!seen.length) throw e; }
  return seen[0].geometry;
};
const walls = () => {
  const out = [], g = land(), P = g.getAttribute('position'), I = g.index.array, v = [0, 1, 2].map(() => new THREE.Vector3()), at = new THREE.Vector3();
  expect(I.length).toBeGreaterThan(3000);
  for (const k of HILLS.streets) for (const y of [1, 3, 5, 6.5]) for (const q of [-5, -2, 0, 2, 5]) { const ray = new THREE.Ray(new THREE.Vector3(-16, y, -(k * 100 + q)), new THREE.Vector3(-1, 0, 0)); for (let t = 0; t < I.length; t += 3) { v.forEach((p, n) => p.fromBufferAttribute(P, I[t + n])); if (ray.intersectTriangle(v[0], v[1], v[2], false, at) && at.x > HILLS.mouth + 4) out.push([k, y, q, +at.x.toFixed(1)]); } }
  return out;
};
describe('REQ-201 the way through', () => {
  it('REQ-201.a no rock stands across a tunnel', () => { expect(walls()).toEqual([]); });
});
describe('REQ-202 nothing hides what one needs', () => {
  it('REQ-202.a the map explains every letter on it', () => { const list = read('index.html').match(/<section id="atlas"[\s\S]*?<\/section>/)[0]; for (const [sign, col] of [...Object.values(SIGNS), ...Object.values(JOBS).map(j => [j.sign, j.col])]) expect(list, sign).toContain(`<i style="background:${col}">${sign}</i>`); });
  it('REQ-202.b the console leaves the road in sight', () => { const rule = read('style.css').match(/^#drawer\{[^}]*\}/m)[0], a = rule.match(/background:rgba\(\d+,\d+,\d+,(0?\.\d+)\)/); expect(a, rule).toBeTruthy(); expect(+a[1]).toBeGreaterThan(.9); });
});
it('EC-1 the road runs open from one end of the bore to the other, and beside it the bank still reaches the ground', () => { const P = land().getAttribute('position'), foot = s => { let y = 99; for (let i = 0; i < P.count; i++) if (P.getX(i) > HILLS.x1 - 6 && Math.abs(-P.getZ(i) - s) < 4) y = Math.min(y, P.getY(i)); return y; }; expect(foot(500)).toBeLessThan(0); for (const k of HILLS.streets) expect(foot(k * 100)).toBeGreaterThan(7.6); });
