// Downtown: a small lakeside city on a grid. Pure data from a seed: where streets, buildings, water and jumps are.
// x runs east and s runs north, in metres. A heading of 0 points north and grows clockwise.
import { rise, HILLS } from './hills.js';
export const BLOCK = 100,
  N = 10,
  SIZE = BLOCK * N,
  WALK = 4;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WIDE = new Set([0, 3, 5, 8, 10]);
/** Half the width of the roadway of street number k, the same in both directions. */
export const half = k => (WIDE.has(k) ? 9 : 6);
export const lanes = k => (WIDE.has(k) ? 2 : 1);
/** The river takes the row of blocks between s = 500 and 600. */
export const RIVER = 5,
  BANK = [512, 588],
  BRIDGES = [0, 2, 3, 5, 7, 8, 10],
  BROKEN = 4,
  GAP = [544, 556];
const PARK = { i0: 6, i1: 8, j0: 1, j1: 3 },
  SHORE = SIZE + half(N) + WALK,
  LAKE = SIZE + 46;
export const RAIL = 3;

/** Is the street piece from junction (i, j) to the next one north or east open to traffic? */
export function open(i, j, north) {
  if (i < 0 || j < 0 || i > N || j > N) return false;
  if (north) {
    if (j >= N) return false;
    if (j === RIVER) return BRIDGES.includes(i);
    return !(i > PARK.i0 && i < PARK.i1 && j >= PARK.j0 && j < PARK.j1);
  }
  if (i >= N) return false;
  return !(j > PARK.j0 && j < PARK.j1 && i >= PARK.i0 && i < PARK.i1);
}
export const neighbours = ([i, j]) =>
  [
    [i, j + 1, open(i, j, true)],
    [i + 1, j, open(i, j, false)],
    [i, j - 1, open(i, j - 1, true)],
    [i - 1, j, open(i - 1, j, false)],
  ]
    .filter(n => n[2])
    .map(([a, b]) => [a, b]);

/** Shortest way along the streets, as a list of junctions. */
export function way(from, to) {
  const key = ([i, j]) => i * 100 + j,
    back = new Map([[key(from), null]]);
  let edge = [from];
  while (edge.length) {
    const next = [];
    for (const at of edge) {
      if (at[0] === to[0] && at[1] === to[1]) {
        const path = [];
        for (let n = at; n; n = back.get(key(n))) path.unshift(n);
        return path;
      }
      // Straight on first, so ways don't zigzag.
      const was = back.get(key(at)),
        list = neighbours(at);
      if (was)
        list.sort(
          (a, b) => (b[0] - at[0] === at[0] - was[0] && b[1] - at[1] === at[1] - was[1]) - (a[0] - at[0] === at[0] - was[0] && a[1] - at[1] === at[1] - was[1]),
        );
      for (const n of list)
        if (!back.has(key(n))) {
          back.set(key(n), at);
          next.push(n);
        }
    }
    edge = next;
  }
  return null;
}
export const junction = (x, s) => [clamp(Math.round(x / BLOCK), 0, N), clamp(Math.round(s / BLOCK), 0, N)];

/** What fills each block. */
export function district(i, j) {
  if (j === RIVER) return 'river';
  if (i >= PARK.i0 && i < PARK.i1 && j >= PARK.j0 && j < PARK.j1) return 'park';
  if (i === 4 && j === 7) return 'plaza';
  if (i === 1 && j === 3) return 'lot';
  if (i <= 1 && (j === 4 || j === 6 || j === 7)) return 'works';
  if (j >= 6 && i >= 3 && i <= 7) return 'tower';
  if (i >= 8) return j === 2 || j === 8 ? 'shops' : 'mid';
  if (j <= 1 || i === 0) return 'homes';
  return 'shops';
}

/** Ramps to jump from: middle, heading, length, width, height at the lip. */
export const RAMPS = [
  { x: 700, s: 160, yaw: 0, len: 11, w: 7, h: 1.7 },
  { x: 740, s: 245, yaw: Math.PI, len: 10, w: 7, h: 1.5 },
  { x: 150, s: 338, yaw: Math.PI / 2, len: 10, w: 8, h: 1.6 },
  { x: 1019, s: 300, yaw: 0, len: 10, w: 6, h: 1.4 },
];
const DECK = (s, x, i) => Math.abs(x - i * BLOCK) < half(i) + WALK - 0.4 && s > BANK[0] - 4 && s < BANK[1] + 4;
export const WATER = -2.6;
/** Height of the ground. Bridges hump, the broken one is a jump, and water is a hole. */
export function ground(x, s) {
  if (x < HILLS.x1) return rise(x, s);
  for (const r of RAMPS) {
    const dx = x - r.x,
      ds = s - r.s;
    if (Math.abs(dx) + Math.abs(ds) > 20) continue;
    const along = dx * Math.sin(r.yaw) + ds * Math.cos(r.yaw),
      side = dx * Math.cos(r.yaw) - ds * Math.sin(r.yaw);
    if (Math.abs(along) <= r.len / 2 && Math.abs(side) <= r.w / 2) return (along / r.len + 0.5) * r.h;
  }
  if (x > LAKE + 6) return WATER;
  if (s <= BANK[0] - 4 || s >= BANK[1] + 4) return x > SHORE ? -0.5 * clamp((x - SHORE - 8) / 30) : 0;
  const t = (s - BANK[0] + 4) / (BANK[1] - BANK[0] + 8);
  for (const i of BRIDGES) if (DECK(s, x, i)) return 2.4 * Math.sin(Math.PI * t) ** 2;
  if (DECK(s, x, BROKEN)) {
    if (s > GAP[0] && s < GAP[1]) return WATER;
    const up = s <= GAP[0] ? (s - BANK[0] + 4) / (GAP[0] - BANK[0] + 4) : (BANK[1] + 4 - s) / (BANK[1] + 4 - GAP[1]);
    return 3.6 * up * up * (1.5 - 0.5 * up);
  }
  return s > BANK[0] && s < BANK[1] ? WATER : 0;
}

/** Everything that stands in the city. Boxes: x, s = middle, w east-west, d north-south, h height, y foot. */
export function buildCity(seed = 5) {
  const R = rng(seed),
    houses = [],
    parts = [],
    trees = [],
    signs = [],
    lamps = [],
    posts = [],
    solids = [],
    props = [],
    signals = [];
  const solid = (x, s, w, d, h = 9) => solids.push({ x, s, w, d, h });
  const house = (x, s, w, d, h, look, tint, lit = 0.7, y = 0) => {
    houses.push({ x, s, w, d, h, look, tint, lit, y, seed: R() });
    if (!y) solid(x, s, w, d, h);
  };
  const part = (x, y, s, w, h, d, c, glow = 0, rough = 0) => {
    const p = { x, y, s, w, h, d, c, glow, rough, seed: R() };
    parts.push(p);
    return p;
  };
  const tree = (x, s, cell, h, stiff = true) => {
    const g = 0.85 + R() * 0.35,
      fall = cell === 2 && R() < 0.3;
    trees.push({
      x,
      s,
      cell,
      h,
      turn: R() < 0.5 ? 1 : -1,
      tint: fall ? [g * 1.9, g * 0.95, g * 0.45] : cell === 2 ? [g * 1.05, g * 1.2, g * 0.8] : [g, g, g * 0.96],
    });
    const t = trees.at(-1);
    if (stiff) {
      t.post = { x, s, r: 0.28, snap: h > 11 ? 13 : 9, cost: h > 11 ? 0.55 : 0.34 };
      posts.push(t.post);
    }
  };
  const prop = (kind, x, s, yaw = 0) => props.push({ kind, x, s, yaw });
  const NEON = [
      [1, 0.12, 0.42],
      [0.1, 0.8, 1],
      [1, 0.5, 0.1],
      [0.5, 0.2, 1],
    ],
    pick = a => a[Math.floor(R() * a.length)],
    grey = (g, w = 0) => [g + w, g, g - w];

  const row = (kind, x0, x1, s0, s1, face) => {
    // a strip of houses along x or s, looking at `face`
    const along = x1 - x0 >= s1 - s0,
      a0 = along ? x0 : s0,
      a1 = along ? x1 : s1,
      deep = along ? s1 - s0 : x1 - x0;
    for (let a = a0; a < a1 - 5;) {
      const homes = kind === 'homes',
        works = kind === 'works';
      let w = homes ? 9 + R() * 4 : works ? 24 + R() * 20 : kind === 'tower' ? 26 + R() * 22 : 13 + R() * 13;
      if (a1 - a - w < 8) w = a1 - a;
      const d = homes ? Math.min(deep, 14 + R() * 4) : deep * (works ? 0.86 : 1),
        setBack = homes ? 3.5 : 0;
      const h = homes ? 8 + R() * 5 : works ? 9 + R() * 9 : kind === 'tower' ? 48 + R() ** 1.6 * 130 : kind === 'mid' ? 22 + R() * 34 : 11 + R() * 16;
      const mid = a + w / 2,
        edge = face > 0 ? (along ? s1 : x1) - setBack - d / 2 : (along ? s0 : x0) + setBack + d / 2;
      const x = along ? mid : edge,
        s = along ? edge : mid,
        W = (along ? w : d) - (homes ? 0.6 : 0.2),
        D = (along ? d : w) - (homes ? 0.6 : 0.2);
      const look = homes
        ? 4 + Math.floor(R() * 2)
        : works
          ? 6 + Math.floor(R() * 2)
          : kind === 'tower'
            ? Math.floor(R() * 4)
            : kind === 'mid'
              ? pick([0, 1, 3])
              : 4 + Math.floor(R() * 2);
      const tint =
        homes || kind === 'shops'
          ? pick([
              [1.25, 0.86, 0.7],
              [1.1, 1.02, 0.9],
              [0.95, 0.72, 0.62],
              [1.3, 1.15, 0.95],
              [0.85, 0.9, 0.95],
            ])
          : grey(0.75 + R() * 0.35);
      house(x, s, W, D, h, look, tint, 0.5 + R() * 0.8);
      if (homes || kind === 'shops') part(x, h, s, W + 0.7, 0.5, D + 0.7, homes ? [0.34, 0.15, 0.1] : [0.4, 0.38, 0.35]).roof = true;
      else if (kind === 'tower' && R() < 0.7) house(x, s, W * 0.66, D * 0.66, h * (0.2 + R() * 0.3), look, tint, 0.8, h);
      for (let k = 0; k < 2; k++)
        if (!homes) part(x + (R() - 0.5) * W * 0.6, h, s + (R() - 0.5) * D * 0.6, 2 + R() * 2, 1.2 + R() * 1.6, 2 + R() * 2, [0.2, 0.2, 0.22]).roof = true;
      const out = ((along ? D : W) / 2) * face;
      if (kind === 'shops' || kind === 'mid') {
        // awning and a sign
        const c = pick([
          [0.6, 0.12, 0.08],
          [0.08, 0.3, 0.26],
          [0.75, 0.5, 0.12],
          [0.12, 0.2, 0.42],
        ]);
        if (along) part(x, 3, s + out + face * 0.8, W * 0.86, 0.22, 1.6, c);
        else part(x + out + face * 0.8, 3, s, 1.6, 0.22, D * 0.86, c);
        if (R() < 0.6)
          signs.push({
            x: along ? x + (R() - 0.5) * W * 0.6 : x + out + face * 1.1,
            y: 4.4,
            s: along ? s + out + face * 1.1 : s + (R() - 0.5) * D * 0.6,
            w: along ? 0.25 : 1.6,
            h: 6 + R() * 2,
            turn: along ? Math.PI / 2 : 0,
            cell: Math.floor(R() * 16),
          });
        if (R() < 0.3) {
          const n = pick(NEON);
          if (along) part(x, 3.4, s + out + face * 0.1, W * 0.9, 0.16, 0.16, n, 4.5);
          else part(x + out + face * 0.1, 3.4, s, 0.16, 0.16, D * 0.9, n, 4.5);
        }
      }
      if (homes) {
        const f = ((along ? D : W) / 2) * face;
        for (let q = 0; q < 3; q++)
          along
            ? part(x + W * 0.2, 0, s + f + face * (0.3 + q * 0.45), 2, 0.9 - q * 0.3, 0.5, [0.5, 0.48, 0.45])
            : part(x + f + face * (0.3 + q * 0.45), 0, s + D * 0.2, 0.5, 0.9 - q * 0.3, 2, [0.5, 0.48, 0.45]);
      }
      a += w + (homes ? 0.2 : R() < 0.15 && !works ? 0 : works ? 6 : 0.2);
    }
  };
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const kind = district(i, j),
        x0 = i * BLOCK + half(i) + WALK,
        x1 = (i + 1) * BLOCK - half(i + 1) - WALK,
        s0 = j * BLOCK + half(j) + WALK,
        s1 = (j + 1) * BLOCK - half(j + 1) - WALK;
      if (kind === 'river') continue;
      if (kind === 'park') {
        for (let k = 0; k < 26; k++) {
          const x = i * BLOCK + 14 + R() * 72,
            s = j * BLOCK + 14 + R() * 72;
          if (Math.abs(x - 700) > 7 && Math.abs(s - 200) > 7 && !RAMPS.some(r => Math.hypot(r.x - x, r.s - s) < 26))
            tree(x, s, pick([2, 2, 2, 1, 9]), 7 + R() * 8);
        }
        for (let k = 0; k < 5; k++) prop('bench', i * BLOCK + 20 + R() * 60, j * BLOCK + (i % 2 ? 82 : 9.5) + 3, 0);
        continue;
      }
      if (kind === 'plaza') {
        // a fountain and benches
        const cx = (x0 + x1) / 2,
          cs = (s0 + s1) / 2;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          part(cx + Math.cos(a) * 6.5, 0, cs + Math.sin(a) * 6.5, 5, 0.8, 5, [0.55, 0.53, 0.5], 0, 1);
        }
        part(cx, 0, cs, 2, 4.2, 2, [0.5, 0.48, 0.46], 0, 1);
        part(cx, 4.2, cs, 4.6, 0.4, 4.6, [0.5, 0.48, 0.46], 0, 1);
        solid(cx, cs, 15, 15, 1);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          tree(cx + Math.cos(a) * 30, cs + Math.sin(a) * 30, 2, 7 + R() * 2);
          if (k % 2) prop('bench', cx + Math.cos(a) * 14, cs + Math.sin(a) * 14, -a);
        }
        for (let k = 0; k < 14; k++) prop('table', cx + (R() - 0.5) * 60, cs + (R() < 0.5 ? -1 : 1) * (22 + R() * 10));
        continue;
      }
      if (kind === 'lot') {
        for (let k = 0; k < 24; k++) prop('cone', x0 + 6 + R() * (x1 - x0 - 12), s0 + 4 + R() * (s1 - s0 - 8));
        for (const [x, s] of [
          [x0 + 3, s0 + 3],
          [x1 - 3, s1 - 3],
          [x0 + 3, s1 - 3],
        ]) {
          part(x, 0, s, 4, 5, 4, [0.4, 0.4, 0.39], 0, 1);
          solid(x, s, 4, 4, 5);
        }
        continue;
      }
      // An alley cuts each block in two. Good for shortcuts.
      const north = (i + j) % 2 === 0,
        cut = kind === 'tower' ? 8 : 7,
        mx = (x0 + x1) / 2,
        ms = (s0 + s1) / 2;
      if (north) {
        row(kind, x0, mx - cut / 2, s0, s1, -1);
        row(kind, mx + cut / 2, x1, s0, s1, 1);
      } else {
        row(kind, x0, x1, s0, ms - cut / 2, -1);
        row(kind, x0, x1, ms + cut / 2, s1, 1);
      }
      for (let k = 0; k < 4; k++) {
        const t = 0.2 + R() * 0.6,
          o = (R() < 0.5 ? -1 : 1) * (cut / 2 - 1.2);
        prop(R() < 0.5 ? 'bin' : 'crate', north ? mx + o : x0 + t * (x1 - x0), north ? s0 + t * (s1 - s0) : ms + o);
      }
      if (kind === 'homes')
        for (let k = 0; k < 6; k++) {
          const o = k < 3 ? 1 : -1,
            t = 0.15 + (k % 3) * 0.35;
          tree(
            north ? (o > 0 ? x1 - 1.4 : x0 + 1.4) : x0 + t * (x1 - x0),
            north ? s0 + t * (s1 - s0) : o > 0 ? s1 - 1.4 : s0 + 1.4,
            pick([2, 9, 2]),
            4 + R() * 4,
            false,
          );
        }
    }
  // A ring of houses closes the city off on three sides, so no street runs into nothing.
  for (let k = -1; k <= N; k++) {
    const a = k * BLOCK + 2,
      b = a + BLOCK - 4;
    if (k !== RIVER) row('mid', -half(0) - WALK - 30, -half(0) - WALK, a, b, 1);
    row(k < 3 ? 'homes' : 'shops', a, b, -half(0) - WALK - 24, -half(0) - WALK, 1);
    row('tower', a, b, SIZE + half(N) + WALK, SIZE + half(N) + WALK + 36, -1);
  }
  solid(-half(0) - WALK - 20, SIZE / 2, 39.8, SIZE * 1.4);
  solid(SIZE / 2, -half(0) - WALK - 20, SIZE * 1.5, 39.8);
  solid(SIZE / 2, SIZE + half(N) + WALK + 20, SIZE * 1.5, 39.8);
  // River walls and bridge railings.
  const rail = [0.55, 0.54, 0.52],
    cross = [...BRIDGES, BROKEN].sort((a, b) => a - b),
    deck = i => half(i) + WALK;
  let from = -60;
  for (const i of [...cross, null]) {
    const to = i === null ? LAKE + 30 : i * BLOCK - deck(i);
    if (to > from)
      for (const s of BANK) {
        part((from + to) / 2, 0, s + (s < 550 ? -0.3 : 0.3), to - from, 1, 0.5, rail, 0, 1);
        solid((from + to) / 2, s, to - from, 1.2, 1);
        part((from + to) / 2, WATER - 1, s + (s < 550 ? 0.1 : -0.1), to - from, -WATER + 1, 0.4, [0.4, 0.39, 0.37], 0, 1);
      }
    if (i !== null) from = i * BLOCK + deck(i);
  }
  for (const i of cross)
    for (const side of [-1, 1]) {
      const x = i * BLOCK + side * (deck(i) - 0.3);
      solid(x, 550, 0.5, BANK[1] - BANK[0] + 6, 5);
      for (let s = BANK[0] - 3; s <= BANK[1] + 3; s += 3) {
        const y = ground(x - side * 0.6, s);
        if (y > WATER) part(x, y - 0.3, s, 0.22, 1.35, 0.3, rail);
      }
    }
  solid(LAKE + 20, SIZE / 2, 30, SIZE * 1.6, 1);
  // The elevated railway: pillars along the kerb, a deck above the avenue.
  const pillars = [];
  const rx = RAIL * BLOCK,
    rust = [0.3, 0.17, 0.12],
    iron = [0.2, 0.22, 0.21];
  for (let s = 14; s < SIZE; s += 18) {
    const j = s % BLOCK;
    if ((s > BANK[0] - 6 && s < BANK[1] + 6) || j < 13 || j > 87) continue;
    for (const q of [-1, 1]) {
      const p = part(rx + q * 9.5, 0, s, 0.55, 7.2, 0.55, iron);
      p.post = { x: rx + q * 9.5, s, r: 0.42, snap: 14, cost: 0.6 };
      posts.push(p.post);
      pillars.push(p);
    }
    part(rx, 6.5, s, 19.6, 0.7, 0.6, rust);
  }
  for (let s = -40; s < SIZE + 40; s += 40) {
    for (const q of [-1, 1]) {
      part(rx + q * 4.4, 7.2, s + 20, 0.5, 0.8, 40, rust);
      part(rx + q * 5.6, 8, s + 20, 0.12, 1, 40, iron);
    }
    part(rx, 7.6, s + 20, 9.4, 0.25, 40, [0.23, 0.2, 0.17]);
  }
  // Street lamps, trees, small things and traffic lights along every open piece of street.
  const Q = rng(seed + 100),
    facing = (side, north) => (north ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : side > 0 ? Math.PI : 0),
    taken = (x, s, r = 1.1) => {
      for (let k = props.length - 1; k >= 0 && k > props.length - 90; k--) if (Math.abs(props[k].x - x) < r && Math.abs(props[k].s - s) < r) return true;
      return trees.some(t => Math.abs(t.x - x) < r && Math.abs(t.s - s) < r);
    };
  const along = (k, j, north) => {
    const hw = half(k),
      a0 = j * BLOCK + half(j) + WALK + 1,
      a1 = (j + 1) * BLOCK - half(j + 1) - WALK - 1,
      put = (side, a, off) => (north ? [k * BLOCK + side * (hw + off), a] : [a, k * BLOCK + side * (hw + off)]);
    const river = north && j === RIVER;
    for (const side of [-1, 1]) {
      for (const f of [0.14, 0.5, 0.86]) {
        const [x, s] = put(side, j * BLOCK + f * BLOCK, 0.7),
          y = ground(x, s);
        if (y <= WATER || (north && k === BROKEN && j === RIVER)) continue;
        const l = { x, s, y: Math.max(0, y), side, north, post: null };
        lamps.push(l);
        if (!river) {
          l.post = { x, s, r: 0.2, snap: 6 };
          posts.push(l.post);
        }
        props.push({ kind: 'lamp', x, s, y: l.y, yaw: facing(side, north), post: l.post, of: l });
      }
      if (river) continue;
      const b = north ? district(side > 0 ? k : k - 1, j) : district(j, side > 0 ? k : k - 1),
        leafy = b === 'homes' || b === 'park' || b === 'mid' || (k === N && side > 0);
      for (let a = a0 + 6; a < a1 - 4; a += 9 + R() * 9) {
        const f = (a - j * BLOCK) / BLOCK;
        if ([0.14, 0.5, 0.86].some(q => Math.abs(q - f) < 0.03)) continue;
        const [x, s] = put(side, a, 0.9 + R() * 0.3);
        if (k === RAIL && north && R() < 0.7) continue;
        if (leafy && R() < 0.5) tree(x, s, pick(k === N ? [5, 6] : [2]), 6 + R() * 3.5);
        else if (R() < 0.62) prop(pick(['meter', 'meter', 'bin', 'mail', 'hydrant', 'papers', 'cone', 'booth']), x, s, facing(side, north));
      }
      // More to knock over, from its own dice, so the rest of the city stays as it was. At the kerb and along the house fronts.
      const busy = b === 'shops' || b === 'mid' || b === 'tower' || b === 'plaza',
        kerb = busy
          ? ['bollard', 'bollard', 'planter', 'bike', 'bag', 'meter', 'sign', 'cart', 'barrel']
          : b === 'homes'
            ? ['bag', 'bag', 'mail', 'planter', 'bike', 'sign', 'hydrant']
            : b === 'park'
              ? ['bench', 'planter', 'bin', 'sign', 'bike']
              : ['barrel', 'barrel', 'pallet', 'crate', 'sign', 'bag', 'cone'];
      const front = busy
        ? ['board', 'planter', 'stall', 'table', 'bag', 'board', 'kiosk', 'boxes']
        : b === 'works'
          ? ['pallet', 'barrel', 'boxes', 'crate']
          : b === 'homes'
            ? ['bag', 'planter', 'bin']
            : [];
      for (let a = a0 + 3 + Q() * 3; a < a1 - 2; a += 3.6 + Q() * 4.4) {
        const f = (a - j * BLOCK) / BLOCK;
        if ([0.14, 0.5, 0.86].some(q => Math.abs(q - f) < 0.022) || (k === RAIL && north)) continue;
        const wall = Q() < 0.42,
          list = wall ? front : kerb,
          kind = list[Math.floor(Q() * list.length)];
        if (!kind || taken(...put(side, a, wall ? 3.35 : 1))) continue;
        const [x, s] = put(side, a, wall ? 3.35 : 0.95 + Q() * 0.25);
        prop(kind, x, s, facing(side, north) + (kind === 'bag' || kind === 'boxes' || kind === 'pallet' ? Q() * 3 : 0));
        if (kind === 'bollard')
          for (let q = 1; q < 4; q++) {
            const [bx, bs] = put(side, a + q * 1.3, 1);
            if (!taken(bx, bs, 0.7)) prop('bollard', bx, bs, 0);
          }
      }
      if (half(k) > 7 && !(k === RAIL && north) && Q() < 0.34) {
        const [x, s] = put(side, a0 + 22 + Q() * 8, 1.25);
        if (!taken(x, s, 2)) prop('shelter', x, s, facing(side, north));
      }
      // Road works in the parking lane of a wide street.
      if (half(k) > 7 && !(k === RAIL && north) && Q() < 0.2) {
        const from = a0 + 12 + Q() * 20;
        for (let q = 0; q < 9; q++) {
          const [x, s] = put(side, from + q * 2.6, -1.5 - (q % 2) * 0.5);
          prop(q % 4 === 0 ? 'barrier' : q % 3 ? 'cone' : 'barrel', x, s, north ? (q % 4 ? 0 : Math.PI / 2) : 0);
        }
      }
      // Garden fences.
      if (b === 'homes' && Q() < 0.75)
        for (let a = a0 + 3; a < a1 - 3; a += 2.3)
          if (Q() < 0.86) {
            const [x, s] = put(side, a, 4.15);
            prop('fence', x, s, facing(side, north));
          }
    }
  };
  for (let k = 0; k <= N; k++)
    for (let j = 0; j < N; j++) {
      if (open(k, j, true) || k === BROKEN) along(k, j, true);
      if (open(j, k, false)) along(k, j, false);
    }
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= N; j++)
      for (const [dx, ds, yaw] of [
        [1, 1, 0],
        [-1, -1, Math.PI],
        [1, -1, Math.PI / 2],
        [-1, 1, -Math.PI / 2],
      ]) {
        const x = i * BLOCK + dx * (half(i) + 0.8),
          s = j * BLOCK + ds * (half(j) + 0.8);
        const post = { x, s, r: 0.16, snap: 5 },
          q = { i, j, x, s, yaw, north: Math.abs(Math.cos(yaw)) > 0.5, post };
        signals.push(q);
        posts.push(post);
        props.push({ kind: 'signal', x, s, yaw, post, of: q });
      }
  // Trees and pillars give way too. They come last, so every other prop keeps its number.
  for (const t of trees) if (t.post) props.push({ kind: 'tree', x: t.x, s: t.s, yaw: 0, post: t.post, of: t });
  for (const p of pillars) props.push({ kind: 'pillar', x: p.x, s: p.s, yaw: 0, post: p.post, of: p });
  return { houses, parts, trees, signs, lamps, posts, solids, props, signals, index: index(solids, posts) };
}

/** Finds everything solid again after something was added or taken away. */
export const sort = city => {
  city.index = index(city.solids, city.posts);
  return city;
};
const CELL = 25,
  cellKey = (a, b) => (a + 40) * 1000 + b + 40;
function index(solids, posts) {
  const map = new Map(),
    put = (o, x0, x1, s0, s1) => {
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++)
        for (let b = Math.floor(s0 / CELL); b <= Math.floor(s1 / CELL); b++) {
          const k = cellKey(a, b);
          (map.get(k) || map.set(k, []).get(k)).push(o);
        }
    };
  for (const o of solids) {
    const w = o.yaw ? Math.hypot(o.w, o.d) / 2 : o.w / 2,
      d = o.yaw ? w : o.d / 2;
    put(o, o.x - w, o.x + w, o.s - d, o.s + d);
  }
  for (const o of posts) put(o, o.x - 1, o.x + 1, o.s - 1, o.s + 1);
  return map;
}
/** The solid things near a spot. */
export function near(city, x, s, reach = 5) {
  const out = new Set();
  for (let a = Math.floor((x - reach) / CELL); a <= Math.floor((x + reach) / CELL); a++)
    for (let b = Math.floor((s - reach) / CELL); b <= Math.floor((s + reach) / CELL); b++) for (const o of city.index.get(cellKey(a, b)) || []) out.add(o);
  return out;
}
export const inside = (city, x, s, grow = 0) => {
  for (const o of near(city, x, s, grow + 1)) {
    if (!o.w) continue;
    const c = o.yaw ? Math.cos(o.yaw) : 1,
      n = o.yaw ? Math.sin(o.yaw) : 0,
      dx = x - o.x,
      ds = s - o.s;
    if (Math.abs(dx * c - ds * n) < o.w / 2 + grow && Math.abs(dx * n + ds * c) < o.d / 2 + grow) return true;
  }
  return false;
};
