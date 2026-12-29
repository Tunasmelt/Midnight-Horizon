// What a driver meets along the expressway: landmarks of each place, what moves on them, and the look of each place's own roadside.
// Where things stand is worked out from a seed, so it is the same on every visit. Drawn by js/scenery.js.
import { ROAD } from './core.js';
import { BIOMES, TUN, heightAt } from './world.js';
import { bridgeNear, openAt, sinkAt } from './strait.js';

/** kind: half its length along the road, how near its middle may come to the road's edge (null: it spans the road), its half width, clear height over the road. */
export const KINDS = {
  railway: { place: 'neon', long: 7, over: 15 },
  screen: { place: 'neon', long: 16, near: 30, wide: 14 },
  skybridge: { place: 'neon', long: 14, over: 42 },
  suspension: { place: 'harbour', long: 12, over: 24 },
  ship: { place: 'harbour', long: 105, near: 96, wide: 66 },
  gasholders: { place: 'harbour', long: 60, near: 52, wide: 28 },
  arch: { place: 'mesa', long: 18, over: 19 },
  petrol: { place: 'mesa', long: 24, near: 26, wide: 17 },
  dishes: { place: 'mesa', long: 78, near: 62, wide: 22 },
  lighthouse: { place: 'coast', long: 20, near: 64, wide: 18, side: 1 },
  pier: { place: 'coast', long: 34, near: 92, wide: 74, side: 1 },
  seaarch: { place: 'coast', long: 46, near: 120, wide: 34, side: 1 },
  fort: { place: 'coast', long: 72, near: 300, wide: 76, side: 1 },
  freighter: { place: 'coast', long: 104, near: 210, wide: 40, side: 1 },
  viaduct: { place: 'alpine', long: 9, over: 21 },
  lift: { place: 'alpine', long: 88, near: 46, wide: 12 },
  lodge: { place: 'alpine', long: 24, near: 34, wide: 18 },
  timberbridge: { place: 'forest', long: 7, over: 11 },
  lake: { place: 'forest', long: 74, near: 68, wide: 60 },
  lookout: { place: 'forest', long: 12, near: 24, wide: 9 },
};
/** One landmark for every stretch this long. */
export const SLOT = 640;
const hash = (a, b) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const of = {},
  OF = id => (of[id] ??= Object.keys(KINDS).filter(k => KINDS[k].place === id));

/** Metres from the middle of the nearest tunnel. */
const toTunnel = (route, s) => {
  if (route.seq.length < 2) return 1e9;
  const d = ((s % route.len) + route.len) % route.len;
  return Math.min(d, route.len - d);
};
/** The landmark of one stretch, or null when a tunnel leaves no room for it. */
export function landmarkIn(route, k, seed = 7) {
  let s = k * SLOT + 200 + hash(k, seed) * 220;
  const place = BIOMES[route.id(s)]?.id,
    list = place && OF(place);
  if (!list?.length) return null;
  // Each place shows all it has before it repeats itself.
  const n = list.length,
    round = Math.floor(k / n),
    i = ((k % n) + n) % n;
  let kind = list[(i + Math.floor(hash(round, seed + 1) * n)) % n],
    K = KINDS[kind];
  const room = TUN / 2 + K.long + 24;
  // Beside a tunnel mouth it moves on instead of cutting through.
  if (toTunnel(route, s) < room) {
    const d = ((s % route.len) + route.len) % route.len,
      mouth = d < route.len / 2 ? s - d : s - d + route.len;
    s = s < mouth ? mouth - room : mouth + room;
    if (toTunnel(route, s) < room - 1 || BIOMES[route.id(s)].id !== place) return null;
  }
  // Out on the strait only what belongs in deep water.
  const br = bridgeNear(route, s);
  if (br !== null && openAt(Math.abs(s - br) - 130) > 0 && kind !== 'freighter') {
    K = KINDS[(kind = 'fort')];
  }
  const side = K.side || (hash(k, seed + 2) < 0.5 ? -1 : 1),
    x = K.over ? 0 : side * (ROAD.half + K.near + hash(k, seed + 3) * 10);
  return { kind, place, k, s, side, x, seed: hash(k, seed + 4) };
}
/** Every landmark between two points of the road. */
export function landmarks(route, from, to, seed) {
  const out = [];
  for (let k = Math.floor(from / SLOT) - 1; k <= Math.floor(to / SLOT) + 1; k++) {
    const l = landmarkIn(route, k, seed);
    if (l && l.s >= from && l.s <= to) out.push(l);
  }
  return out;
}
/** Is this spot taken, so that no house or tree may stand there? */
export function taken(list, x, s, r = 0) {
  for (const l of list) {
    const K = KINDS[l.kind];
    if (Math.abs(s - l.s) > K.long + r) continue;
    if (K.over ? Math.abs(x) < ROAD.half + 34 : Math.abs(x - l.x) < K.wide + r) return true;
  }
  return false;
}
/** How high a landmark stands: on the ground, or at the water. */
export function footing(route, l) {
  if (KINDS[l.kind].over) return 0;
  if (l.place === 'coast') {
    const br = bridgeNear(route, l.s);
    return -3.4 - (br === null ? 0 : sinkAt(Math.abs(l.s - br)));
  }
  const K = KINDS[l.kind];
  let low = 1e9,
    sum = 0,
    n = 0;
  for (const a of [-1, 0, 1])
    for (const b of [-1, 0, 1]) {
      const h = heightAt(route, l.x + a * K.wide * 0.8, l.s + b * K.long * 0.8);
      low = Math.min(low, h);
      sum += h;
      n++;
    }
  return l.kind === 'lake' ? low + 0.3 : l.kind === 'ship' ? Math.max(0.12, sum / n + 0.4) : sum / n;
}

// ---------- what moves ----------
const TAU = Math.PI * 2,
  wrap = (v, n) => ((v % n) + n) % n;
/** Moving parts at a moment: { part, x, y, s, ry, rx, rz, k }. Seen from the landmark: x to the right, y up, s along the road. t in seconds. */
export function moving(l, t) {
  const o = [],
    q = l.seed * 100,
    add = (part, x, y, s, more) => o.push({ part, x, y, s, ry: 0, rx: 0, rz: 0, k: 1, ...more });
  switch (l.kind) {
    case 'railway':
    case 'viaduct': {
      const high = l.kind === 'railway' ? 16.6 : 27,
        cars = l.kind === 'railway' ? 5 : 4,
        way = l.seed < 0.5 ? -1 : 1,
        x = (wrap((t + q) * (l.kind === 'railway' ? 24 : 13), 900) - 450) * way;
      for (let i = 0; i < cars; i++) add(l.kind === 'railway' ? 'metro' : 'redcar', x - way * i * 19.4, high, 0, { ry: Math.PI / 2 });
      break;
    }
    case 'suspension':
      for (let i = 0; i < 4; i++) add('lorry', wrap((t + q + i * 11) * 16, 380) - 190, 26.9, i % 2 ? 3 : -3, { ry: i % 2 ? Math.PI / 2 : -Math.PI / 2 });
      break;
    case 'skybridge':
      add('beacon', 0, 60 + 1.4 * Math.sin(t * 0.5), 0, { ry: t * 0.6 });
      break;
    case 'screen':
      add('beacon', 0, 66, 0, { ry: t * 0.8 });
      break;
    case 'ship': {
      const lift = Math.max(0, Math.sin(t * 0.16 + q)),
        run = Math.sin(t * 0.08 + q);
      add('hook', -l.side * (8 + 30 * run), 34 - 16 * lift, 26, {});
      add('tug', l.side * 14 + 8 * Math.sin(t * 0.021 + q), 0.1, wrap(t * 1.6 + q, 180) - 90, {});
      break;
    }
    case 'gasholders':
      add('beacon', 0, 46, 0, { ry: t * 0.7 });
      break;
    case 'arch':
      for (let i = 0; i < 5; i++)
        add('bird', 26 * Math.sin(t * 0.11 + i * 1.3 + q), 40 + 3 * Math.sin(t * 0.4 + i), 18 * Math.cos(t * 0.11 + i * 1.3 + q), {
          ry: -(t * 0.11 + i * 1.3 + q) - Math.PI / 2,
          rz: 0.3,
          k: 1.6,
          flap: t * 3 + i * 2,
        });
      break;
    case 'dishes':
      for (let i = 0; i < 3; i++)
        add('dish', l.side * (i - 1) * 7, 15, (i - 1) * 52, {
          ry: 0.5 * Math.sin(t * 0.02 + q) + (l.side > 0 ? 2.4 : -2.4),
          rx: -0.75 + 0.2 * Math.sin(t * 0.013 + q),
        });
      break;
    case 'petrol':
      add('sign', -l.side * 9, 12.6, -15, { ry: t * 0.55 });
      break;
    case 'lighthouse':
      add('beam', 0, 31.2, 0, { ry: t * 0.62 + q });
      for (let i = 0; i < 6; i++)
        add('bird', 20 * Math.sin(t * 0.2 + i + q), 22 + 4 * Math.sin(t * 0.3 + i * 2), 20 * Math.cos(t * 0.2 + i + q), {
          ry: -(t * 0.2 + i + q) - Math.PI / 2,
          rz: 0.35,
          flap: t * 5 + i * 2,
        });
      break;
    case 'pier':
      add('wheel', 26, 24, 0, { rx: t * 0.09 + q, ry: 0 });
      for (let i = 0; i < 12; i++) {
        const a = t * 0.09 + q + (i / 12) * TAU;
        add('gondola', 26, 24 + 17.4 * Math.sin(a), 17.4 * Math.cos(a), { rz: 0 });
      }
      add('boat', 60 + 14 * Math.sin(t * 0.017 + q), 0.2, wrap(t * 1.1 + q, 260) - 130, { rz: 0.05 * Math.sin(t * 0.8) });
      break;
    case 'seaarch':
      for (let i = 0; i < 3; i++)
        add('boat', 70 + i * 46, 0.15 * Math.sin(t * 0.9 + i), wrap(t * (1.2 + i * 0.35) + q + i * 90, 420) - 210, {
          rz: 0.06 * Math.sin(t * 0.7 + i),
          k: 1 + i * 0.25,
        });
      break;
    case 'fort':
      add('beam', -8, 47.3, -24, { ry: t * 0.5 + q });
      for (let i = 0; i < 4; i++)
        add('boat', -120 + i * 34 + 10 * Math.sin(t * 0.02 + i), 0.2, wrap(t * (1.4 + i * 0.3) + q + i * 80, 420) - 210, {
          rz: 0.06 * Math.sin(t * 0.7 + i),
          k: 1.1,
        });
      break;
    case 'freighter':
      add('beacon', 0, 47, -76, { ry: t });
      for (let i = 0; i < 6; i++)
        add('bird', 26 * Math.sin(t * 0.15 + i + q), 52 + 5 * Math.sin(t * 0.3 + i * 2), -60 + 26 * Math.cos(t * 0.15 + i + q), {
          ry: -(t * 0.15 + i + q) - Math.PI / 2,
          rz: 0.3,
          flap: t * 5 + i * 2,
        });
      break;
    case 'lift':
      for (let i = 0; i < 14; i++) {
        const u = wrap((t * 2.4) / 176 + i / 14 + q, 1),
          up = i % 2;
        add('cabin', up ? 3.1 : -3.1, 13.6, (up ? u : 1 - u) * 176 - 88, { rx: 0.04 * Math.sin(t * 1.1 + i) });
      }
      break;
    case 'lodge':
      for (let i = 0; i < 3; i++)
        add('puff', -5, 14 + wrap(t * 0.8 + i * 3 + q, 9), 6 + 0.5 * wrap(t * 0.8 + i * 3 + q, 9), { k: 1 + 0.28 * wrap(t * 0.8 + i * 3 + q, 9) });
      break;
    case 'timberbridge':
    case 'lookout':
    case 'lake': {
      const n = l.kind === 'lake' ? 9 : 6,
        high = l.kind === 'lake' ? 16 : 32;
      for (let i = 0; i < n; i++) {
        const a = t * 0.13 + q + i * 0.16;
        add('bird', 44 * Math.sin(a), high + 5 * Math.sin(t * 0.21 + i * 0.5), 60 * Math.cos(a), { ry: -a - Math.PI / 2, rz: 0.25, flap: t * 6 + i * 1.7 });
      }
      if (l.kind === 'lake') add('boat', 12 * Math.sin(t * 0.02 + q), 0.05, 18 * Math.cos(t * 0.017 + q), { ry: t * 0.02, k: 0.45 });
      break;
    }
  }
  return o;
}

// ---------- the roadside ----------
/** lamp: metres between lamps, height, arm, post colour, heads. rail and post: colours of the barrier. road: tint, how light, joints of concrete, leaves or salt at the edge. sign: the field behind the letters. */
export const ROADSIDE = {
  neon: {
    lamp: { gap: 48, high: 10.2, arm: 4, post: [0.1, 0.11, 0.15], shape: 'double' },
    rail: [0.5, 0.5, 0.55],
    wood: 0,
    road: [0.74, 0.76, 0.84],
    joints: 0,
    edge: 0,
    sign: [0.02, 0.06, 0.24],
  },
  harbour: {
    lamp: { gap: 48, high: 13.5, arm: 2.6, post: [0.33, 0.33, 0.32], shape: 'mast' },
    rail: [0.62, 0.46, 0.1],
    wood: 0,
    road: [1.18, 1.16, 1.1],
    joints: 1,
    edge: 0,
    sign: [0.36, 0.17, 0.01],
  },
  mesa: {
    lamp: { gap: 96, high: 9, arm: 3.2, post: [0.22, 0.13, 0.07], shape: 'single' },
    rail: [0.42, 0.22, 0.12],
    wood: 1,
    road: [1.24, 1.08, 0.94],
    joints: 0,
    edge: 0,
    sign: [0.22, 0.07, 0.03],
  },
  coast: {
    lamp: { gap: 48, high: 9.6, arm: 3, post: [0.42, 0.44, 0.45], shape: 'curved' },
    rail: [0.6, 0.62, 0.63],
    wood: 0,
    road: [1.12, 1.12, 1.08],
    joints: 0,
    edge: 0,
    sign: [0.02, 0.2, 0.33],
  },
  alpine: {
    lamp: { gap: 48, high: 10.8, arm: 3.4, post: [0.3, 0.07, 0.05], shape: 'single' },
    rail: [0.6, 0.62, 0.66],
    wood: 0,
    road: [0.94, 0.97, 1.04],
    joints: 0,
    edge: 1,
    sign: [0.03, 0.16, 0.11],
  },
  forest: {
    lamp: { gap: 64, high: 8.4, arm: 2.4, post: [0.16, 0.1, 0.06], shape: 'curved' },
    rail: [0.27, 0.17, 0.09],
    wood: 1,
    road: [0.86, 0.85, 0.8],
    joints: 0,
    edge: 2,
    sign: [0.06, 0.14, 0.04],
  },
};
