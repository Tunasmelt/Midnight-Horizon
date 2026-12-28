// The picture of Downtown: ground, water, buildings, small things, lights and gates.
import * as THREE from 'three';
import { TALL, WIDE, GATE_VERTEX, GATE_FRAGMENT } from './gate.js';
import { G, bend, depthMat, BEND_GLSL, SKY_GLSL, rng, lerp } from '../core.js';
import { WET_POST } from '../world.js';
import { BLOCK, N, SIZE, half, open, district, ground, RAMPS, BRIDGES, BROKEN, GAP, BANK, WATER, WALK, RAIL, RIVER } from './map.js';
import { light } from './streets.js';
import { heights } from './heights.js';
import { Lots } from './lots.js';
import { finer } from './things.js';
import { HILLS } from './hills.js';
import { Portions } from './view.js';
import { build } from './build.js';
import { wallPictures, wallPools } from './walls.js';

const KINDS = ['homes', 'shops', 'mid', 'tower', 'works', 'park', 'plaza', 'lot', 'river'];
/** The plan as a tiny picture the ground can look things up in. */
function plan() {
  const w = N + 1,
    a = new Uint8Array(w * w * 4);
  for (let j = 0; j < w; j++)
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      a[o] = i < N && j < N ? KINDS.indexOf(district(i, j)) * 16 : 32;
      a[o + 1] = open(i, j, true) || (i === BROKEN && j === RIVER) ? 255 : 0;
      a[o + 2] = open(i, j, false) ? 255 : 0;
      a[o + 3] = 255;
    }
  const t = new THREE.DataTexture(a, w, w, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
const box = (w, h, d, x = 0, y = 0, z = 0, c = [0.5, 0.5, 0.5], round = 0) => {
  const g = (round ? new THREE.CylinderGeometry(w / 2, d / 2, h, 10) : new THREE.BoxGeometry(w, h, d)).toNonIndexed();
  g.translate(x, y + h / 2, z);
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count,
    k = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.set(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return g;
};
function join(list) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const n = list.reduce((a, q) => a + q.getAttribute(k).array.length, 0),
      out = new Float32Array(n);
    let o = 0;
    for (const q of list) {
      out.set(q.getAttribute(k).array, o);
      o += q.getAttribute(k).array.length;
    }
    g.setAttribute(k, new THREE.BufferAttribute(out, 3));
  }
  return g;
}
const steel = [0.3, 0.31, 0.33],
  dark = [0.08, 0.08, 0.09],
  red = [0.55, 0.05, 0.04],
  blue = [0.05, 0.12, 0.32],
  green = [0.06, 0.2, 0.12],
  wood = [0.3, 0.17, 0.08],
  pale = [0.62, 0.6, 0.55];
/** Small things that fly when a car meets them. */
export const THINGS = {
  meter: () => join([box(0.07, 1, 0.07, 0, 0, 0, steel, 1), box(0.2, 0.34, 0.16, 0, 1, 0, [0.22, 0.24, 0.27])]),
  bin: () => join([box(0.62, 0.9, 0.54, 0, 0, 0, green, 1), box(0.68, 0.1, 0.68, 0, 0.9, 0, dark, 1)]),
  mail: () =>
    join([
      box(0.54, 0.9, 0.5, 0, 0.22, 0, blue),
      box(0.56, 0.18, 0.4, 0, 1.12, 0, blue),
      box(0.1, 0.24, 0.1, -0.2, 0, 0.16, dark),
      box(0.1, 0.24, 0.1, 0.2, 0, 0.16, dark),
      box(0.1, 0.24, 0.1, 0, 0, -0.18, dark),
    ]),
  hydrant: () => join([box(0.26, 0.56, 0.3, 0, 0, 0, red, 1), box(0.2, 0.16, 0.26, 0, 0.56, 0, red, 1), box(0.5, 0.13, 0.13, 0, 0.34, 0, red)]),
  papers: () =>
    join([
      box(0.5, 0.72, 0.44, 0, 0.3, 0, [0.75, 0.5, 0.05]),
      box(0.4, 0.3, 0.02, 0, 0.62, 0.23, dark),
      box(0.06, 0.3, 0.06, -0.18, 0, 0, dark),
      box(0.06, 0.3, 0.06, 0.18, 0, 0, dark),
    ]),
  cone: () =>
    join([
      box(0.42, 0.04, 0.42, 0, 0, 0, dark),
      box(0.05, 0.62, 0.3, 0, 0.04, 0, [0.95, 0.28, 0.04], 1),
      box(0.13, 0.13, 0.19, 0, 0.3, 0, [0.9, 0.9, 0.88], 1),
    ]),
  booth: () =>
    join([
      box(0.95, 0.12, 0.95, 0, 0, 0, red),
      box(0.95, 0.2, 0.95, 0, 2.2, 0, red),
      ...[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([a, b]) => box(0.1, 2.1, 0.1, a * 0.42, 0.1, b * 0.42, red)),
      box(0.8, 1.9, 0.03, 0, 0.2, -0.42, [0.2, 0.28, 0.32]),
      box(0.3, 0.5, 0.16, 0, 1.1, -0.3, dark),
    ]),
  bench: () =>
    join([
      box(1.7, 0.07, 0.46, 0, 0.44, 0, wood),
      box(1.7, 0.42, 0.06, 0, 0.56, -0.24, wood),
      box(0.07, 0.44, 0.42, -0.7, 0, 0, dark),
      box(0.07, 0.44, 0.42, 0.7, 0, 0, dark),
    ]),
  table: () =>
    join([
      box(0.9, 0.05, 0.9, 0, 0.72, 0, pale, 1),
      box(0.07, 0.72, 0.07, 0, 0, 0, dark, 1),
      box(1.9, 0.06, 1.9, 0, 2.25, 0, [0.7, 0.16, 0.1], 1),
      box(0.05, 1.6, 0.05, 0, 0.72, 0, pale, 1),
      box(0.4, 0.44, 0.4, 0.8, 0, 0, dark),
      box(0.4, 0.44, 0.4, -0.8, 0, 0, dark),
    ]),
  // The arm of a lamp and the face of a signal look along -z.
  lamp: () =>
    join([
      box(0.24, 0.5, 0.24, 0, 0, 0, dark, 1),
      box(0.13, 6.6, 0.13, 0, 0, 0, [0.13, 0.14, 0.15], 1),
      box(0.1, 0.1, 1.75, 0, 6.5, -0.8, [0.13, 0.14, 0.15]),
      box(0.34, 0.13, 0.62, 0, 6.42, -1.55, [0.2, 0.21, 0.22]),
    ]),
  signal: () =>
    join([
      box(0.26, 0.4, 0.26, 0, 0, 0, dark, 1),
      box(0.14, 4.3, 0.14, 0, 0, 0, [0.12, 0.13, 0.13], 1),
      box(0.34, 1.15, 0.32, 0, 3.1, 0, [0.05, 0.05, 0.05]),
      box(0.5, 1.35, 0.03, 0, 3, 0.02, [0.07, 0.07, 0.07]),
    ]),
  bollard: () => join([box(0.17, 0.78, 0.17, 0, 0, 0, [0.2, 0.21, 0.23], 1), box(0.18, 0.1, 0.18, 0, 0.58, 0, [0.86, 0.84, 0.78], 1)]),
  planter: () =>
    join([
      box(1, 0.46, 0.5, 0, 0, 0, [0.42, 0.36, 0.31]),
      box(0.88, 0.34, 0.4, 0, 0.42, 0, [0.1, 0.22, 0.07]),
      box(0.42, 0.34, 0.3, -0.2, 0.68, 0.02, [0.13, 0.28, 0.08]),
      box(0.3, 0.24, 0.26, 0.24, 0.7, -0.02, [0.55, 0.16, 0.24]),
    ]),
  bike: () =>
    join([
      box(0.04, 0.62, 0.62, 0, 0.02, -0.52, dark),
      box(0.05, 0.34, 0.34, 0, 0.16, -0.52, [0.5, 0.5, 0.5]),
      box(0.04, 0.62, 0.62, 0, 0.02, 0.52, dark),
      box(0.05, 0.34, 0.34, 0, 0.16, 0.52, [0.5, 0.5, 0.5]),
      box(0.05, 0.06, 1, 0, 0.62, 0, [0.12, 0.32, 0.42]),
      box(0.05, 0.5, 0.06, 0, 0.3, 0.12, [0.12, 0.32, 0.42]),
      box(0.12, 0.07, 0.26, 0, 0.84, 0.18, dark),
      box(0.5, 0.05, 0.05, 0, 0.98, -0.42, steel),
    ]),
  bag: () =>
    join([
      box(0.62, 0.5, 0.56, 0, 0, 0, [0.035, 0.037, 0.04], 1),
      box(0.3, 0.22, 0.3, 0.04, 0.44, 0.02, [0.045, 0.047, 0.05], 1),
      box(0.5, 0.38, 0.46, 0.5, 0, 0.16, [0.04, 0.045, 0.05], 1),
    ]),
  sign: () =>
    join([
      box(0.06, 2.5, 0.06, 0, 0, 0, steel, 1),
      box(0.62, 0.62, 0.03, 0, 1.95, -0.04, [0.62, 0.05, 0.04]),
      box(0.46, 0.12, 0.035, 0, 2.2, -0.045, [0.86, 0.84, 0.8]),
    ]),
  cart: () =>
    join([
      box(1.7, 0.75, 0.85, 0, 0.34, 0, [0.62, 0.6, 0.56]),
      box(1.74, 0.1, 0.9, 0, 0.72, 0, [0.75, 0.5, 0.06]),
      box(0.06, 1.5, 0.06, 0.1, 1.05, 0, pale),
      box(1.9, 0.1, 1.9, 0.1, 2.45, 0, [0.72, 0.2, 0.08], 1),
      box(1.1, 0.16, 1.1, 0.1, 2.53, 0, [0.86, 0.82, 0.7], 1),
      box(0.1, 0.5, 0.5, -0.6, 0, -0.42, dark),
      box(0.1, 0.5, 0.5, 0.6, 0, -0.42, dark),
      box(0.4, 0.3, 0.4, -0.5, 1.08, 0, steel),
    ]),
  barrel: () =>
    join([
      box(0.58, 0.88, 0.58, 0, 0, 0, [0.88, 0.3, 0.05], 1),
      box(0.6, 0.15, 0.6, 0, 0.24, 0, [0.86, 0.85, 0.8], 1),
      box(0.6, 0.15, 0.6, 0, 0.56, 0, [0.86, 0.85, 0.8], 1),
    ]),
  pallet: () =>
    join([
      box(1.2, 0.14, 1, 0, 0, 0, wood),
      box(1.1, 0.3, 0.9, 0, 0.14, 0, [0.44, 0.35, 0.24]),
      box(1.2, 0.12, 1, 0, 0.44, 0, wood),
      box(1, 0.4, 0.8, 0.04, 0.56, 0, [0.5, 0.4, 0.27]),
    ]),
  board: () =>
    join([
      box(0.62, 0.95, 0.05, 0, 0.02, -0.16, [0.07, 0.08, 0.07]),
      box(0.62, 0.95, 0.05, 0, 0.02, 0.16, [0.07, 0.08, 0.07]),
      box(0.7, 0.07, 0.4, 0, 0.95, 0, wood),
      box(0.44, 0.1, 0.055, 0, 0.66, -0.17, [0.85, 0.8, 0.6]),
      box(0.34, 0.06, 0.055, 0, 0.46, -0.17, [0.75, 0.5, 0.3]),
    ]),
  stall: () =>
    join([
      box(2.4, 0.78, 0.9, 0, 0, 0, wood),
      box(2.5, 0.08, 1, 0, 0.78, 0, [0.4, 0.27, 0.14]),
      box(0.7, 0.2, 0.7, -0.78, 0.84, -0.05, [0.78, 0.28, 0.05]),
      box(0.7, 0.2, 0.7, 0, 0.84, -0.05, [0.35, 0.48, 0.08]),
      box(0.7, 0.2, 0.7, 0.78, 0.84, -0.05, [0.62, 0.07, 0.05]),
      box(0.07, 2.2, 0.07, -1.15, 0, 0.4, pale),
      box(0.07, 2.2, 0.07, 1.15, 0, 0.4, pale),
      box(2.7, 0.1, 1.5, 0, 2.2, -0.1, [0.12, 0.32, 0.22]),
      box(2.7, 0.22, 0.06, 0, 2.04, -0.84, [0.86, 0.82, 0.72]),
    ]),
  kiosk: () =>
    join([
      box(1.9, 2.3, 0.95, 0, 0, 0, [0.1, 0.24, 0.2]),
      box(2.15, 0.16, 1.25, 0, 2.3, 0, [0.07, 0.16, 0.14]),
      box(1.5, 1, 0.05, 0, 0.95, -0.48, [0.62, 0.55, 0.42]),
      box(0.4, 0.5, 0.06, -0.45, 1.2, -0.5, [0.7, 0.15, 0.12]),
      box(0.4, 0.5, 0.06, 0.05, 1.2, -0.5, [0.15, 0.3, 0.55]),
      box(1.7, 0.1, 0.4, 0, 0.84, -0.6, wood),
    ]),
  boxes: () =>
    join([
      box(0.7, 0.5, 0.55, 0, 0, 0, [0.46, 0.33, 0.19]),
      box(0.5, 0.4, 0.45, 0.55, 0, 0.1, [0.5, 0.37, 0.22]),
      box(0.55, 0.42, 0.5, 0.06, 0.5, 0.02, [0.43, 0.31, 0.18]),
      box(0.72, 0.03, 0.1, 0, 0.49, 0, [0.7, 0.62, 0.45]),
    ]),
  shelter: () =>
    join([
      box(3.4, 0.1, 1.5, 0, 2.4, 0, [0.16, 0.18, 0.2]),
      box(0.09, 2.4, 0.09, -1.6, 0, 0.62, steel),
      box(0.09, 2.4, 0.09, 1.6, 0, 0.62, steel),
      box(0.09, 2.4, 0.09, -1.6, 0, -0.62, steel),
      box(3.1, 1.8, 0.03, 0, 0.35, 0.64, [0.3, 0.42, 0.46]),
      box(0.03, 1.8, 1.1, -1.62, 0.35, 0, [0.3, 0.42, 0.46]),
      box(1.9, 0.07, 0.4, 0.2, 0.46, 0.36, wood),
      box(0.9, 1.7, 0.08, 1.1, 0.4, 0.6, [0.7, 0.42, 0.1]),
    ]),
  barrier: () =>
    join([
      box(1.9, 0.24, 0.06, 0, 0.74, 0, [0.9, 0.88, 0.82]),
      box(1.9, 0.24, 0.06, 0, 0.36, 0, [0.9, 0.88, 0.82]),
      ...[-0.7, -0.1, 0.5].map(x => box(0.3, 0.245, 0.065, x, 0.74, 0, [0.9, 0.25, 0.04])),
      box(0.07, 1, 0.5, -0.8, 0, 0, dark),
      box(0.07, 1, 0.5, 0.8, 0, 0, dark),
      box(0.16, 0.16, 0.1, 0.8, 1, 0, [1, 0.6, 0.05]),
    ]),
  fence: () =>
    join(
      [-0.99, -0.66, -0.33, 0, 0.33, 0.66, 0.99]
        .map(x => box(0.13, 0.95 + (Math.abs(x) < 0.1 ? 0.06 : 0), 0.035, x, 0.05, 0, [0.72, 0.69, 0.62]))
        .concat([box(2.25, 0.08, 0.04, 0, 0.28, 0.03, [0.62, 0.59, 0.53]), box(2.25, 0.08, 0.04, 0, 0.72, 0.03, [0.62, 0.59, 0.53])]),
    ),
  crate: () => join([box(0.9, 0.7, 0.9, 0, 0, 0, wood), box(0.94, 0.1, 0.94, 0, 0.3, 0, [0.22, 0.12, 0.05])]),
};

/** Those with many round parts are only drawn that way near the car: further off the plain shape does. */
export const PLAIN = Object.fromEntries(['booth', 'table', 'planter', 'cart', 'stall', 'kiosk', 'bin', 'bollard'].map(k => [k, THINGS[k]]));
const ROUND = 50;
Object.assign(THINGS, finer(join));

/** What gives way: how much speed it costs, and what it goes to pieces as. Things without `parts` fly off whole. */
export const GIVES = {
  meter: { drag: 0.4, spill: 'metal', bits: 3 },
  bin: { drag: 0.6, spill: 'paper', bits: 7 },
  mail: { drag: 1, spill: 'paper', bits: 14 },
  hydrant: { drag: 1.2, water: 1 },
  papers: { drag: 0.5, spill: 'paper', bits: 9 },
  cone: { drag: 0.1 },
  bollard: { drag: 0.5 },
  planter: { drag: 0.8, parts: ['leaf', 'wood'] },
  bike: { drag: 0.5, spill: 'metal', bits: 4 },
  bag: { drag: 0.2, parts: ['paper', 'cloth', 'leaf'] },
  sign: { drag: 0.4 },
  cart: { drag: 1.8, parts: ['metal', 'cloth', 'fruit'], n: 1.2 },
  barrel: { drag: 0.4 },
  pallet: { drag: 1, parts: ['wood', 'card'] },
  board: { drag: 0.2, spill: 'wood', bits: 3 },
  stall: { drag: 1.5, parts: ['wood', 'fruit', 'cloth'], n: 1.3 },
  kiosk: { drag: 2.6, parts: ['wood', 'paper', 'glass'], n: 1.6 },
  boxes: { drag: 0.3, parts: ['card', 'paper'] },
  shelter: { drag: 2.4, parts: ['glass', 'metal', 'wood'], n: 2 },
  barrier: { drag: 0.4, spill: 'wood', bits: 3 },
  fence: { drag: 0.25, parts: ['wood'], n: 0.7 },
  booth: { drag: 2, parts: ['glass', 'metal'], n: 1.6 },
  bench: { drag: 0.9, parts: ['wood', 'metal'] },
  table: { drag: 0.5, spill: 'cloth', bits: 1 },
  crate: { drag: 0.5, parts: ['wood', 'fruit'] },
};
/** Too small to be missed further off. */
const TINY = new Set(['bollard', 'bag', 'bike', 'fence', 'cone', 'board', 'boxes', 'meter', 'hydrant']);
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);

export class CityScene {
  constructor(world, city) {
    this.w = world;
    this.city = city;
    this.jets = [];
    this.work = new Portions();
    this.group = new THREE.Group();
    this.group.visible = false;
    world.scene.add(this.group);
    this.moving = [];
    this.loose = [];
    this.at = null;
  }
  /** Fetches the pictures of the walls and makes the pools the buildings are drawn from. */
  async walls(few) {
    this.pools = wallPools(this.w, await wallPictures(few));
    for (const k in this.pools) this.group.add(this.pools[k].m);
    this.fine = few ? 8 : 20;
  }
  build() {
    this.floor();
    this.water();
    this.things();
    this.lights();
    this.train();
    this.marks();
    this.cells();
  }

  floor() {
    const p = [],
      quad = (x0, x1, s0, s1, nx = 1, ns = 1, f = null) => {
        for (let a = 0; a < nx; a++)
          for (let b = 0; b < ns; b++) {
            const X = [lerp(x0, x1, a / nx), lerp(x0, x1, (a + 1) / nx)],
              S = [lerp(s0, s1, b / ns), lerp(s0, s1, (b + 1) / ns)],
              v = (x, s) => p.push(x, f ? f(x, s) : 0, -s);
            v(X[0], S[0]);
            v(X[1], S[0]);
            v(X[1], S[1]);
            v(X[0], S[0]);
            v(X[1], S[1]);
            v(X[0], S[1]);
          }
      };
    const edge = SIZE + half(N) + WALK;
    for (const [s0, s1] of [
      [-60, BANK[0] - 4],
      [BANK[1] + 4, SIZE + 60],
    ]) {
      quad(-60, edge, s0, s1, 10, 6);
      quad(edge, SIZE + 60, s0, s1, 8, 2, (x, s) => (x > SIZE + 52 ? -3.2 : ground(x, s)));
    }
    for (const [s0, s1] of [
      [BANK[0] - 4, BANK[0]],
      [BANK[1], BANK[1] + 4],
    ]) {
      let from = -60;
      for (const i of [...BRIDGES, BROKEN].sort((a, b) => a - b).concat(null)) {
        const to = i === null ? SIZE + 50 : i * BLOCK - half(i) - WALK;
        if (to > from) quad(from, to, s0, s1);
        if (i !== null) from = i * BLOCK + half(i) + WALK;
      }
    }
    // Decks follow the height the wheels feel.
    const decks = [],
      rails = [],
      deck = (i, s0, s1, n) => {
        const w = half(i) + WALK,
          y = s => Math.max(-2, ground(i * BLOCK, Math.min(Math.max(s, s0 + 0.02), s1 - 0.02)));
        for (let k = 0; k < n; k++) {
          const a = lerp(s0, s1, k / n),
            b = lerp(s0, s1, (k + 1) / n),
            X = [i * BLOCK - w, i * BLOCK + w];
          decks.push(X[0], y(a), -a, X[1], y(a), -a, X[1], y(b), -b, X[0], y(a), -a, X[1], y(b), -b, X[0], y(b), -b);
          // Railings and edges slope with the deck.
          for (const e of [-1, 1]) {
            const x = i * BLOCK + e * (w - 0.3),
              strip = (xa, ya, xb, yb, c) => {
                rails.push([xa, y(a) + ya, -a, xb, y(a) + yb, -a, xb, y(b) + yb, -b, xa, y(a) + ya, -a, xb, y(b) + yb, -b, xa, y(b) + ya, -b], c);
              };
            for (const h of [0.55, 1]) {
              strip(x - 0.1, h, x - 0.1, h + 0.13, [0.5, 0.49, 0.47]);
              strip(x + 0.1, h, x + 0.1, h + 0.13, [0.5, 0.49, 0.47]);
              strip(x - 0.1, h + 0.13, x + 0.1, h + 0.13, [0.6, 0.59, 0.57]);
            }
            strip(x + e * 0.3, 0, x + e * 0.3, -1.5, [0.3, 0.29, 0.28]);
            strip(x - 0.3, -1.5, x + 0.3, -1.5, [0.2, 0.2, 0.2]);
          }
        }
      };
    for (const i of BRIDGES) deck(i, BANK[0] - 4, BANK[1] + 4, 24);
    deck(BROKEN, BANK[0] - 4, GAP[0], 12);
    deck(BROKEN, GAP[1], BANK[1] + 4, 12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...decks], 3));
    g.computeVertexNormals();
    {
      const n = g.getAttribute('normal');
      for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    }
    const W = this.w,
      own = {
        uRD: { value: W.rd },
        uRN: { value: W.rn },
        uCD: { value: W.cd },
        uGD: { value: W.gd },
        uPlan: { value: plan() },
        uTS: (this.uTS = { value: 0 }),
      };
    const mat = bend(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide }), 'FLIPY', {
      key: 'cityfloor',
      uniforms: own,
      fpars: `uniform sampler2D uRD,uRN,uCD,uRefl,uPlan;uniform highp sampler2DArray uGD;uniform float uReflOn,uTS,uWetK;uniform vec2 uRes;float rR,rPud;vec3 rN;
        float hw(float k){return k==0.||k==3.||k==5.||k==8.||k==10.?9.:6.;}
        float ln(float d,float w,float f){return 1.-smoothstep(w-f,w+f,abs(d));}
        vec4 pl(vec2 k){return texelFetch(uPlan,ivec2(clamp(k,0.,10.)),0);}
        // paint of one street: a = across from its middle, b = along, to the nearest junction centre; c = half width of the crossing street
        float paint(float a,float b,float w,float c,float f,out float yel){float e=b-c;yel=0.;if(e<0.)return 0.;float m=0.;float ab=abs(a);
          if(e>1.2&&e<3.8){m=step(.5,fract(a/1.1))*step(ab,w-.5);return m;}
          if(e<4.6)return 0.;
          m=max(m,ln(e-5.1,.22,f)*step(ab,w-.4)*step(0.,a));
          if(w>7.){yel=max(ln(ab-.16,.055,f),0.);float dash=step(fract(b/6.),.45);m=max(m,ln(ab-3.6,.06,f)*dash);m=max(m,ln(ab-6.75,.05,f)*step(9.,e));}else{yel=ln(a,.06,f)*step(fract(b/5.),.5);}
          return m;}`,
      color: `{float s=-vSP.z+uTS;vec2 P=vec2(vSP.x,s);float dist=length(vWP-uCam);vec2 k=floor(P/100.+.5),d=P-k*100.,cell=floor(P/100.);vec2 w=vec2(hw(k.x),hw(k.y));vec2 ad=abs(d);
        float ns=pl(vec2(k.x,cell.y)).g*step(ad.x,w.x)*step(0.,P.y)*step(P.y,1000.),ew=pl(vec2(cell.x,k.y)).b*step(ad.y,w.y)*step(0.,P.x)*step(P.x,1000.);
        float jn=step(ad.x,w.x)*step(ad.y,w.y);float road=max(max(ns,ew),jn);if(k==vec2(7.,2.))road=0.;
        float n1=texture2D(uNoise,P/256.).r,n2=texture2D(uNoise,P/vec2(48.,52.)).g,n3=texture2D(uNoise,P/14.).r,f=max(max(fwidth(vSP.x),fwidth(vSP.z)),.012);
        vec2 uv=P/4.;vec3 a=mix(texture2D(uRD,uv).rgb,texture2D(uRD,uv*.25+.31).rgb,.4);vec3 nr=texture2D(uRN,uv).rgb;a=mix(vec3(dot(a,vec3(.33))),a,.35)*.6;a*=.74+.5*n1;
        float patchy=step(.8,fract(sin(dot(floor(P/vec2(5.,9.)),vec2(12.9,78.2)))*437.));a*=1.-.14*patchy;
        float kind=floor(pl(cell).r*255./16.+.5);
        // pavement: slabs, a kerb, and the edge toward the houses
        vec2 sl=abs(fract(P/1.6)-.5);float gap=smoothstep(.5-f*.9-.012,.5,max(sl.x,sl.y));vec3 walk=texture2D(uCD,P/5.).rgb;walk=mix(vec3(dot(walk,vec3(.33))),walk,.4)*1.25*(.75+.4*n1);walk*=1.-.45*gap;walk*=.9+.2*fract(sin(dot(floor(P/1.6),vec2(3.1,17.7)))*91.);
        vec2 over=vec2(ad.x-w.x,ad.y-w.y);float kerb=1e3;if(pl(vec2(k.x,cell.y)).g>.5)kerb=min(kerb,over.x>0.?over.x:1e3);if(pl(vec2(cell.x,k.y)).b>.5)kerb=min(kerb,over.y>0.?over.y:1e3);
        float cb=smoothstep(.34+f,.3,kerb);walk=mix(walk,vec3(.5,.49,.46),cb*.8);walk*=1.-.5*smoothstep(.06+f,.02,abs(kerb-.33));
        vec3 b=walk;float side=step(4.,kerb);
        if(kind<.5||(kind>4.5&&kind<5.5)){vec3 gr=mix(texture(uGD,vec3(P/7.,1.)).rgb,texture(uGD,vec3(P/23.,1.)).rgb,.4)*vec3(.62,.78,.42)*(.7+.6*n1);float path=0.;if(kind>4.5){float q=min(min(abs(P.x-700.),abs(P.y-200.)),abs(length(P-vec2(700.,200.))-34.));path=smoothstep(3.2+n3,2.6,q);}b=mix(walk,mix(gr,vec3(.42,.35,.26)*(.7+.5*n3),path),kind>4.5?max(side,path):side);}
        else if(kind>5.5&&kind<6.5){vec2 q=abs(fract(P/3.)-.5);b=walk*mix(vec3(1.05,.95,.85),vec3(.8,.72,.66),step(.25,abs(fract(floor(P.x/3.)*.5+floor(P.y/3.)*.5)-.25)));}
        else if(kind>6.5&&kind<7.5){float ls=ln(abs(fract(P.x/3.)-.5)*3.-1.5,.06,f)*step(abs(abs(P.y-350.)-22.),2.6);b=mix(walk,a*1.1+ls*.5,side);}
        else if(kind<8.)b=mix(walk,a*.86,side);
        if(P.x>1012.&&P.x<1100.){float q=smoothstep(1012.,1022.,P.x+n2*5.);b=mix(walk,vec3(.72,.6,.42)*(.72+.4*n1+.2*n3),q);}
        float y1=0.,y2=0.,m1=0.,m2=0.;if(ns>.5&&jn<.5){float t=d.y<0.?-d.x:d.x;m1=paint(d.y<0.?d.x:-d.x,ad.y,w.x,w.y,f,y1);}if(ew>.5&&jn<.5)m2=paint(d.x<0.?-d.y:d.y,ad.x,w.y,w.x,f,y2);
        float wear=smoothstep(.15,.6,n3*.6+n2*.6);float mk=max(m1,m2)*mix(.5,.92,wear),yy=max(y1,y2)*mix(.55,.95,wear);
        vec3 r=mix(a,vec3(.82,.82,.78)*.85,clamp(mk,0.,1.));r=mix(r,vec3(.86,.58,.1)*.85,clamp(yy,0.,1.));
        float gut=smoothstep(1.,.0,min(ns>.5?w.x-ad.x:9.,ew>.5?w.y-ad.y:9.))*(1.-jn);r*=1.-.3*gut;
        vec3 c=mix(b,r,road);
        float pud=smoothstep(.46,.68,n1*.62+n2*.42+.14*gut);rPud=pud*smoothstep(.35,.9,uWet)*mix(.3,1.,road)*(1.-.75*smoothstep(35.,170.,dist));c*=1.-.42*uWet;c=mix(c,c*.72,rPud);
        float sn=uSnow*smoothstep(.25,.75,n1+n3*.25+.35*(1.-road)-.1);c=mix(c,vec3(.76,.8,.87)*(.85+.25*n3),clamp(sn*1.1,0.,.97));
        rR=mix(mix(.92,.72,road*nr.r*.3),.5,uWet*.75);rR=mix(rR,.24,rPud);rR=mix(rR,.85,sn);rN=vec3((nr.gb*2.-1.)*(1.-rPud)*.5*road/(1.+dist*.03),1.);
        diffuseColor.rgb=c;}`,
      rough: 'roughnessFactor=rR;',
      normal: 'normal=normalize(normal+(viewMatrix*vec4(rN.x,0.,-rN.y,0.)).xyz*.5);',
      post: WET_POST,
    });
    const m = (this.ground = new THREE.Mesh(g, mat));
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.position.y = 0.02;
    m.renderOrder = 6;
    this.add(m);
    const wedge = join(
      RAMPS.map(r => {
        const v = [],
          L = r.len / 2,
          W2 = r.w / 2,
          P = [
            [-W2, 0, L],
            [W2, 0, L],
            [W2, r.h, -L],
            [-W2, r.h, -L],
            [-W2, 0, -L],
            [W2, 0, -L],
          ],
          f = (...q) => q.forEach(i => v.push(...P[i]));
        f(0, 1, 2, 0, 2, 3);
        f(3, 2, 5, 3, 5, 4);
        f(0, 3, 4);
        f(1, 5, 2);
        const q = new THREE.BufferGeometry();
        q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        q.computeVertexNormals();
        const c = new Float32Array(v.length);
        for (let i = 0; i < v.length / 3; i++) c.set(i < 6 && Math.floor(v[i * 3 + 2] / 2) % 2 ? [0.7, 0.42, 0.06] : [0.34, 0.24, 0.14], i * 3);
        q.setAttribute('color', new THREE.BufferAttribute(c, 3));
        q.rotateY(-r.yaw);
        q.translate(r.x, 0.02, -r.s);
        return q;
      }),
    );
    const rg = new THREE.BufferGeometry();
    {
      const v = [],
        c = [];
      for (let k = 0; k < rails.length; k += 2) {
        v.push(...rails[k]);
        for (let q = 0; q < 6; q++) c.push(...rails[k + 1]);
      }
      rg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      rg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      rg.computeVertexNormals();
    }
    const wm = new THREE.Mesh(
      wedge,
      (this.paint = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), 'FLIPY', { key: 'citypaint' })),
    );
    wm.castShadow = wm.receiveShadow = true;
    wm.frustumCulled = false;
    this.add(wm);
    const rm = new THREE.Mesh(rg, this.paint);
    rm.castShadow = rm.receiveShadow = true;
    rm.frustumCulled = false;
    this.add(rm);
    if (this.city.hills) heights(this, { box, join });
    if (this.city.places) this.lots = new Lots(this, { box, join });
  }
  /** Things that stay put in the city move with the player's `s`, like everything else in the game. */
  add(m) {
    this.group.add(m);
    this.moving.push(m);
    return m;
  }

  water() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, uTS: this.uTS },
      vertexShader: `${BEND_GLSL}varying vec3 vSP,vWP;void main(){vec4 p=modelMatrix*vec4(position,1.);vSP=p.xyz;p.y*=uFlip;vWP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `${SKY_GLSL}uniform sampler2D uNoise;uniform float uTime,uTS,uNight,uLampOn,uWorldK;uniform vec3 uCam,uLampCol;varying vec3 vSP,vWP;
        #define W(q) (texture2D(uNoise,(q)/64.+vec2(uTime*.006,uTime*.004)).r+.5*texture2D(uNoise,(q)/32.-vec2(uTime*.009,.0)).g+.25*texture2D(uNoise,(q)/16.+vec2(.0,uTime*.013)).r)
        void main(){vec2 p=vec2(vSP.x,-vSP.z+uTS);float D=length(vWP-uCam);float h=W(p),hx=W(p+vec2(.5,0.)),hy=W(p+vec2(0.,.5));vec3 n=normalize(vec3((h-hx)*2.,1.,(hy-h)*2.)/vec3(1.+D*.03,1.,1.+D*.03));vec3 V=normalize(uCam-vWP);float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);vec3 r=reflect(-V,n);r.y=abs(r.y);
        vec3 deep=vec3(.03,.13,.14)*(dot(uSunCol,vec3(.25))+dot(skyAt(vec3(0.,1.,0.),6.),vec3(.4)));vec3 c=mix(deep,skyAt(r,2.5),fr);c+=min(uSunCol*pow(max(dot(r,uSunDir),0.),260.)*3.,vec3(1.5))*uWorldK;c+=uLampCol*uLampOn*.05*smoothstep(.75,1.,h);
        vec3 v=vWP-uCam;float fo=1.-exp(-pow(D*(uFog.x+uFog.y*.02),1.25));c=mix(c,hazeCol(normalize(v)),clamp(fo,0.,1.));gl_FragColor=vec4(c,1.);}`,
    });
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    const put = (x0, x1, s0, s1) => {
      const m = new THREE.Mesh(g, mat);
      m.scale.set(x1 - x0, 1, s1 - s0);
      m.position.set((x0 + x1) / 2, -1.7, 0);
      m.home = (s0 + s1) / 2;
      m.frustumCulled = false;
      m.renderOrder = 7;
      this.add(m);
      return m;
    };
    this.seas = [put(-400, SIZE + 40, BANK[0] - 1, BANK[1] + 1), put(SIZE + 36, 4200, -2200, 3200)];
  }

  things() {
    this.kinds = {};
    this.round = {};
    this.city.props.forEach((p, no) => {
      p.no = no;
    });
    const list = this.city.props,
      M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      one = new THREE.Vector3(1, 1, 1);
    const mat = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }), 'ANCHOR', { key: 'thing' }),
      deep = depthMat('ANCHOR');
    for (const kind in THINGS) {
      const mine = list.filter(p => p.kind === kind),
        m = new THREE.InstancedMesh((PLAIN[kind] || THINGS[kind])(), mat, Math.max(1, mine.length));
      m.count = mine.length;
      m.customDepthMaterial = deep;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      mine.forEach((p, i) => {
        p.i = i;
        p.m = m;
        if (p.of) p.of.prop = p;
        p.home = M.compose(new THREE.Vector3(p.x, 0.02 + (p.y || 0), -p.s), Q.setFromAxisAngle(Y, -p.yaw), one).clone();
        m.setMatrixAt(i, p.home);
      });
      m.list = mine;
      this.kinds[kind] = m;
      this.add(m);
      if (PLAIN[kind]) {
        const f = (this.round[kind] = new THREE.InstancedMesh(THINGS[kind](), mat, Math.max(1, mine.length)));
        f.count = 0;
        f.customDepthMaterial = deep;
        f.castShadow = f.receiveShadow = true;
        f.frustumCulled = f.visible = false;
        this.add(f);
      }
    }
    this.near = new Map();
    for (const p of list) {
      const k = `${Math.floor(p.x / 20)},${Math.floor(p.s / 20)}`;
      (this.near.get(k) || this.near.set(k, []).get(k)).push(p);
    }
  }
  /** Small things the car has just driven into take off or go to pieces. Gives the list of them. */
  knock(at, size, vx, vs) {
    const out = [];
    const a = Math.floor(at.x / 20),
      b = Math.floor(at.s / 20),
      f = [Math.sin(at.yaw), Math.cos(at.yaw)],
      v = Math.hypot(vx, vs);
    if (v < 1) return out;
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        for (const p of this.near.get(`${i},${j}`) || []) {
          if (p.fly || p.i < 0 || p.of) continue;
          const dx = p.x - at.x,
            ds = p.s - at.s;
          if (Math.abs(dx * f[0] + ds * f[1]) > size.len / 2 + 0.3 || Math.abs(dx * f[1] - ds * f[0]) > size.wid / 2 + 0.3) continue;
          this.toss(p, vx, vs, (dx * f[1] - ds * f[0]) * 1.4, f);
          out.push(p);
        }
    return out;
  }
  /** Small things within r metres that still stand. */
  close(x, s, r) {
    const out = [],
      a = Math.floor(x / 20),
      b = Math.floor(s / 20);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        for (const p of this.near.get(`${i},${j}`) || []) if (!p.fly && !p.of && p.i >= 0 && Math.hypot(p.x - x, p.s - s) < r) out.push(p);
    return out;
  }
  /** One small thing takes off, or goes to pieces. */
  toss(p, vx, vs, side = 0, f = [0, 0]) {
    const R = Math.random,
      v = Math.hypot(vx, vs);
    {
      p.fly = {
        x: p.x,
        y: 0.02,
        s: p.s,
        vx: vx * (0.9 + R() * 0.5) + f[1] * side,
        vy: 1.5 + v * (0.12 + R() * 0.16),
        vs: vs * (0.9 + R() * 0.5) - f[0] * side,
        q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -p.yaw),
        w: new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(2 + v * 0.5),
        t: 0,
      };
      if (v > 4 && GIVES[p.kind]?.parts) {
        p.fly.still = true;
        p.fly.M = NONE.clone();
        p.m.setMatrixAt(p.i, NONE);
        p.m.instanceMatrix.needsUpdate = true;
      }
      this.loose.push(p);
    }
    return p;
  }
  /** A friend broke this. Without speed it has been lying there for a while. */
  breakAt(no, vx, vs) {
    const p = this.city.props[no];
    if (!p || p.fly) return null;
    const lying = Math.hypot(vx, vs) < 0.5;
    if (p.kind === 'tree' || p.kind === 'pillar') {
      this.topple(p, vx || 1, vs || 1);
      if (lying && p.fly.tree) p.fly.tree = 1.4;
      return p;
    }
    if (p.i === undefined || p.i < 0) return null;
    if (p.of) {
      if (!p.post) return null;
      p.post.down = true;
      this.fell(p.post, vx || 0.5, vs || 0.3);
      if (lying && p.fly) p.fly.fell = 1.5;
      return p;
    }
    this.toss(p, lying ? 5 : vx, lying ? 0 : vs, 0);
    if (lying && !p.fly.still) {
      p.fly.x += (no % 5) - 2;
      p.fly.s += (no % 3) - 1;
      p.fly.vy = 0;
      p.fly.vx = p.fly.vs = 0;
    }
    return p;
  }
  /** Numbers of everything that is broken now. */
  broken() {
    return this.loose.map(p => p.no);
  }
  /** A lamp or a signal falls over, away from the car, and goes dark. */
  fell(post, vx, vs) {
    const p = post.prop || (post.prop = this.city.props.find(q => q.post === post));
    if (!p || p.fly) return null;
    if (p.kind === 'tree' || p.kind === 'pillar') return this.topple(p, vx, vs);
    const v = Math.hypot(vx, vs) || 1;
    p.fly = {
      fell: 0,
      spin: 0.6 + v * 0.04,
      axis: new THREE.Vector3(-vs / v, 0, -vx / v).normalize(),
      base: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -p.yaw),
      x: p.x + vx * 0.05,
      y: 0.1 + (p.y || 0),
      s: p.s + vs * 0.05,
      t: 0,
    };
    this.loose.push(p);
    p.of.down = true;
    this.dark(p.of, true);
    return p;
  }
  /** A tree goes down, or a pillar of the railway is knocked out from under it. */
  topple(p, vx, vs) {
    p.of.down = true;
    p.post.down = true;
    this.loose.push(p);
    if (p.kind === 'pillar') {
      p.fly = { t: 0, still: true };
      this.dark(p.of, true);
      this.bits?.beam(p.x, p.s, [0.55, 7, 0.55], [0.07, 0.08, 0.075], vx, vs);
    } else p.fly = { t: 0, still: true, tree: 0.02, spin: 0.5, way: vx * Math.cos(this.eye || 0) - vs * Math.sin(this.eye || 0) >= 0 ? 1 : -1 };
    return p;
  }
  /** Switches the light of one lamp off or on, by taking its glow out of the shared pools. */
  dark(l, off) {
    for (const r of l.lit || []) for (let i = 0; i < 3; i++) r.list[r.at + 3 + i] = off ? 0 : r.size[i];
    if (l.lit) this.stale = true;
  }
  fly(dt, x, s) {
    const M = new THREE.Matrix4(),
      one = new THREE.Vector3(1, 1, 1),
      dq = new THREE.Quaternion(),
      touched = new Set();
    this.loose = this.loose.filter(p => {
      const o = p.fly;
      o.t += dt;
      touched.add(p.m);
      if (o.t > 30 && Math.hypot(p.x - x, p.s - s) > 130) {
        this.mend(p);
        if (p.kind === 'pillar') this.stale = true;
        if (p.m && p.i >= 0) p.m.setMatrixAt(p.i, p.home);
        return false;
      }
      if (o.tree && o.tree < 1.5) {
        o.spin += 3.4 * Math.sin(o.tree + 0.1) * dt;
        o.tree = Math.min(1.5, o.tree + o.spin * dt);
        const r = p.of.lit?.[0];
        if (r) {
          r.list[r.at + 13] = o.tree * o.way;
          this.trees = true;
        }
      }
      if (o.still) return true;
      if (o.fell !== undefined) {
        o.spin += 3.2 * Math.sin(o.fell + 0.12) * dt;
        o.fell += o.spin * dt;
        if (o.fell > 1.52) {
          o.fell = 1.52;
          if (o.spin > 0.8) {
            o.spin *= -0.22;
            o.fell = 1.51;
          } else o.still = true;
        }
        (o.M || (o.M = new THREE.Matrix4())).compose(new THREE.Vector3(o.x, o.y, -o.s), dq.setFromAxisAngle(o.axis, o.fell).clone().multiply(o.base), one);
        if (p.i >= 0) p.m.setMatrixAt(p.i, o.M);
        return true;
      }
      o.vy -= 9.8 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.s += o.vs * dt;
      const h = Math.max(-1.6, ground(o.x, o.s)) + 0.12;
      if (o.y < h) {
        o.y = h;
        o.vy = Math.abs(o.vy) > 1 ? -o.vy * 0.35 : 0;
        const k = Math.exp(-dt * 60 * 0.06);
        o.vx *= k;
        o.vs *= k;
        o.w.multiplyScalar(k);
        if (Math.hypot(o.vx, o.vs, o.vy) < 0.25) o.still = true;
      }
      const l = o.w.length();
      if (l > 0.01) o.q.premultiply(dq.setFromAxisAngle(o.w.clone().divideScalar(l), l * dt)).normalize();
      M.compose(new THREE.Vector3(o.x, o.y, -o.s), o.q, one);
      (o.M || (o.M = new THREE.Matrix4())).copy(M);
      if (p.i >= 0) p.m.setMatrixAt(p.i, M);
      return true;
    });
    for (const m of touched) if (m) m.instanceMatrix.needsUpdate = true;
    if (this.trees) {
      this.trees = false;
      this.w.P.tree.fill(this.shownCells || [], 'tree', 0, this.w.plants ?? 1);
    }
  }
  /** Puts one thing back the way it was. */
  mend(p) {
    p.fly = null;
    if (p.of) {
      p.of.down = false;
      if (p.post) p.post.down = false;
      this.dark(p.of, false);
      if (p.kind === 'tree' && p.of.lit) p.of.lit[0].list[p.of.lit[0].at + 13] = 0;
    }
  }
  tidy() {
    for (const p of this.loose) this.mend(p);
    this.loose = [];
    this.jets.length = 0;
    this.at = null;
    this.bits?.clear();
  }

  lights() {
    const g = new THREE.BoxGeometry(0.2, 0.2, 0.06),
      m = (this.bulbs = new THREE.InstancedMesh(g, bend(new THREE.MeshBasicMaterial({ color: 0xffffff }), 'ANCHOR', { key: 'bulb', noHook: true }), 260));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(780), 3);
    m.frustumCulled = false;
    this.add(m);
  }
  showLights(x, s, time) {
    const m = this.bulbs,
      M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      one = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (const q of this.city.signals) {
      if (Math.abs(q.x - x) > 170 || Math.abs(q.s - s) > 170 || q.down) continue;
      const now = light(q.i, q.j, q.north, time);
      for (const [k, c, y] of [
        ['red', [5, 0.25, 0.1], 3.98],
        ['amber', [4.5, 1.9, 0.1], 3.66],
        ['green', [0.3, 4, 1.2], 3.34],
      ]) {
        if (n >= 260) break;
        const on = k === now;
        M.compose(new THREE.Vector3(q.x - Math.sin(q.yaw) * 0.19, y, -(q.s - Math.cos(q.yaw) * 0.19)), Q.setFromAxisAngle(Y, -q.yaw), one);
        m.setMatrixAt(n, M);
        m.instanceColor.setXYZ(n++, ...(on ? c : c.map(v => v * 0.02)));
      }
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  train() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#8b9094';
    x.fillRect(0, 0, 256, 64);
    x.fillStyle = '#2c4a63';
    x.fillRect(0, 44, 256, 8);
    for (let i = 0; i < 9; i++) {
      x.fillStyle = '#ffe9b8';
      x.fillRect(12 + i * 27, 12, 18, 20);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.BoxGeometry(2.8, 3.1, 14.4);
    g.translate(0, 1.7, 0);
    const m = (this.cars = new THREE.InstancedMesh(
      g,
      bend(new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.4 }), 'ANCHOR', {
        key: 'train',
        emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*step(.55,diffuseColor.r)*uNight*1.6;',
      }),
      8,
    ));
    m.customDepthMaterial = depthMat('ANCHOR');
    m.castShadow = true;
    m.frustumCulled = false;
    this.add(m);
  }
  run(time) {
    const M = new THREE.Matrix4();
    for (let k = 0; k < 8; k++) {
      const down = k > 3,
        a = ((((time * 13 + (down ? 640 : 0) - (k % 4) * 15) % 1500) + 1500) % 1500) - 250;
      M.makeTranslation(RAIL * BLOCK + (down ? -2.2 : 2.2), 7.9, -(down ? SIZE - a : a));
      this.cars.setMatrixAt(k, M);
    }
    this.cars.instanceMatrix.needsUpdate = true;
  }

  marks() {
    this.gates = Array.from({ length: 8 }, () => {
      const own = { uC: { value: new THREE.Color(1, 0.6, 0.15) }, uTime: G.uTime, uK: { value: 1 } },
        m = new THREE.Mesh(
          new THREE.CylinderGeometry(WIDE, WIDE, TALL, 40, 1, true).translate(0, TALL / 2, 0),
          new THREE.ShaderMaterial({
            uniforms: own,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            vertexShader: GATE_VERTEX,
            fragmentShader: GATE_FRAGMENT,
          }),
        );
      m.own = own;
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 6;
      this.group.add(m);
      return m;
    });
  }
  /** gates: [{ x, s, last }] that may be taken now. */
  showGates(gates, s) {
    this.gates.forEach((m, i) => {
      const g = gates[i];
      m.visible = !!g;
      if (g) {
        // Work has a small, low ring; a gate is a tall column.
        const k = g.r ? g.r / WIDE : 1;
        m.scale.set(k, g.r ? 0.2 : 1, k);
        m.position.set(g.x, Math.max(0, ground(g.x, g.s)), -(g.s - s));
        m.own.uC.value.setRGB(...(g.col || (g.last ? [0.25, 1, 0.55] : [1, 0.6, 0.15])));
        m.own.uK.value = lerp(1, 0.55, 1 - G.uNight.value);
      }
    });
  }

  /** Sorts everything the shared pools draw into 100 m squares. */
  cells() {
    const map = new Map(),
      put = (key, x, y, s, a, b, c, ry, col, d) => {
        const k = Math.floor(x / 100) * 1000 + Math.floor(s / 100);
        let q = map.get(k);
        if (!q) map.set(k, (q = { cx: Math.floor(x / 100) * 100 + 50, cs: Math.floor(s / 100) * 100 + 50 }));
        (q[key] || (q[key] = [])).push(x, y, s, a, b, c, ry, ...col, ...d, 0, 0);
        return { list: q[key], at: q[key].length - 16, size: [a, b, c] };
      },
      C = this.city,
      R = rng(77);
    for (const h of build(C)) {
      // Small things on roofs and walls only show near by. A number above one: no shops on the ground floor.
      const fine = h.form === 'box' && h.look < 0 && Math.min(h.w, h.d) < 6 && Math.max(h.w, h.d) < 14;
      put(fine ? 'f_fine' : h.form === 'round' && h.w < 6.7 ? 'f_tank' : `f_${h.form}`, h.x, h.y, h.s, h.w, h.h, h.d, h.yaw, h.tint, [
        h.look,
        h.lit,
        h.seed * 0.98 + (h.home || h.street === false ? 2 : 0),
        h.top,
      ]);
    }
    for (let k = 0; k < 150; k++) {
      const a = R() * Math.PI * 2,
        r = 1050 + R() * 900,
        x = 500 + Math.cos(a) * r,
        s = 500 + Math.sin(a) * r;
      if (x > 960) continue;
      const g = 0.55 + R() * 0.2,
        r2 = [R(), R(), R(), R(), R()];
      if (this.city.hills && x < HILLS.x1 && x > HILLS.x0 - 40 && s > HILLS.s0 - 40 && s < HILLS.s1 + 40) continue;
      put(
        'bld',
        x,
        0,
        s,
        40 + r2[0] * 50,
        30 + r2[1] ** 2 * 150 * (s > 700 ? 1.4 : 0.6),
        40 + r2[2] * 40,
        0,
        [g, g, g * 1.08],
        [Math.floor(r2[3] * 4), 0.7, r2[4], 1],
      );
    }
    for (const p of C.parts) {
      // The roofs of the plan give way to those of the buildings.
      if (p.roof) continue;
      const r = put('kit', p.x, p.y, p.s, p.w, p.h, p.d, 0, p.c, [p.glow, p.rough, p.seed, 0]);
      if (p.post) p.lit = [r];
    }
    for (const t of C.trees) {
      const r = put('tree', t.x, (t.y || 0) - 0.1, t.s, t.h, t.h, 1, 0, t.tint, [t.cell, t.turn, 0, 0]);
      if (t.post) t.lit = [r];
    }
    for (const g of C.signs) put('sign', g.x, g.y, g.s, 1.4, g.h, 0.25, g.turn, [1, 1, 1], [g.cell, 0, g.cell / 16, 0]);
    for (const l of C.lamps) {
      const [ox, os] = l.dir || (l.north ? [-l.side, 0] : [0, -l.side]);
      l.lit = [
        put('kit', l.x + ox * 1.6, l.y + 6.36, l.s + os * 1.6, 0.5, 0.12, 0.5, 0, [1, 1, 1], [6, 0, 0, 0]),
        put('glow', l.x + ox * 1.6, l.y + 6.3, l.s + os * 1.6, 3.4, 3.4, 1, 0, [1, 1, 1], [1, 0, 0, 0]),
        put('cone', l.x + ox * 1.6, l.y, l.s + os * 1.6, 0.62, 0.64, 0.62, 0, [1, 1, 1], [0, 0, 0, 0]),
      ];
    }
    this.map = [...map.values()];
  }
  /** Only the small things nearby are drawn. Ones that were knocked over keep lying where they are. */
  gather(kind, x, s) {
    const near = (this.reach || 450) * 0.34;
    {
      const far = near * (kind === 'lamp' ? 1.6 : kind === 'signal' ? 1.4 : TINY.has(kind) ? 0.6 : 1),
        m = this.kinds[kind],
        f = this.round[kind],
        n = [0, 0];
      for (const p of m.list) {
        const d = Math.max(Math.abs(p.x - x), Math.abs(p.s - s));
        if (p.fly || d < far) {
          const k = f && d < ROUND ? 1 : 0;
          p.m = k ? f : m;
          p.i = n[k];
          p.m.setMatrixAt(n[k]++, p.fly?.M || p.home);
        } else p.i = -1;
      }
      for (const [q, k] of [
        [m, 0],
        [f, 1],
      ]) {
        if (!q) continue;
        q.count = n[k];
        q.visible = n[k] > 0;
        q.instanceMatrix.needsUpdate = true;
      }
    }
  }
  /** Nearest squares first, so whatever does not fit in a pool is far away. */
  fill(x, s, atOnce = true) {
    const far = q => Math.hypot(q.cx - x, q.cs - s),
      list = [...this.map].sort((a, b) => far(a) - far(b)),
      P = { ...this.w.P, ...this.pools },
      shown = (this.shownCells = list.filter(q => far(q) < (this.reach || 450)));
    this.at = { x, s };
    this.stale = false;
    // One pool at a time: each is right by itself, and what is drawn meanwhile reaches far enough.
    this.work.start(
      [
        ...Object.keys(P).map(key => [
          key,
          () =>
            P[key].fill(
              ['bld', 'f_box', 'f_eight', 'f_round', 'f_dome'].includes(key) ? list : key === 'f_fine' ? shown.slice(0, this.fine || 24) : shown,
              key,
              0,
              key === 'tree' ? (this.w.plants ?? 1) : 1,
            ),
        ]),
        ...Object.keys(this.kinds).map(kind => [`thing ${kind}`, () => this.gather(kind, x, s)]),
      ],
      atOnce,
    );
  }

  show(on) {
    this.group.visible = on;
    this.at = null;
    if (!on) this.tidy();
  }
  frame(dt, x, s, time) {
    const off = this.at ? Math.hypot(x - this.at.x, s - this.at.s) : 1e9;
    if (!this.seen || Math.hypot(x - this.seen.x, s - this.seen.s) > 14) {
      this.seen = { x, s };
      for (const kind in this.round) this.gather(kind, x, s);
    }
    if (off > 160) this.fill(x, s);
    else if (off > 45 || (this.stale && !this.work.busy)) this.fill(x, s, false);
    this.work.step(2);
    this.uTS.value = s;
    for (const m of this.moving) m.position.z = s - (m.home || 0);
    for (const k in this.pools) this.pools[k].m.position.z = s;
    for (const k in this.w.P) {
      const m = this.w.P[k].m;
      m.position.z = s;
      m.visible = this.w.vis[k] !== false;
    }
    if ((this.lampDue = (this.lampDue || 0) - dt) <= 0 || off > 160) {
      this.lampDue = 0.12;
      this.showLights(x, s, time);
    }
    this.run(time);
    this.lots?.frame(dt, this.washing, x, s);
    // From the middle of the city only the land of the hills shows over the roofs.
    this.uphill?.forEach(({ q, cast }, i) => {
      q.visible = !i || x < 330;
      q.castShadow = cast && x < 130;
    });
    this.fly(dt, x, s);
  }
}
