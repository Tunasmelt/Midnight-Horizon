// Where things stand along the expressway: level ground under every landmark, and the ground as it is drawn. Pure numbers.
import { ROAD, clamp, pathX, pathY, slopeX, slopeY } from './core.js';
import { KINDS, SLOT, landmarkIn } from './landmarks.js';
/** The seed all scenery along the expressway grows from. */
export const SEED = 7;
/** Landmarks on land that need level ground. The others span the road or stand in the water. */
export const LEVEL = new Set(['screen', 'gasholders', 'ship', 'petrol', 'dishes', 'lift', 'lodge', 'lake', 'lookout']);
/** How far level ground reaches past a landmark, and over how many metres it runs out into the land. */
export const PAD = { past: 10, out: 34, max: 7 };
const ease = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** The level ground of one stretch: { x, s, wide, long, y }, or null. bare gives the height of the land without it. */
function padOf(route, k, bare) {
  const all = (route.pads ??= new Map());
  if (all.has(k)) return all.get(k);
  const l = landmarkIn(route, k, SEED);
  let p = null;
  if (l && LEVEL.has(l.kind)) {
    const K = KINDS[l.kind];
    let sum = 0;
    for (const a of [-0.6, 0, 0.6]) for (const b of [-0.6, 0, 0.6]) sum += bare(l.x + a * K.wide, l.s + b * K.long);
    p = { x: l.x, s: l.s, wide: K.wide + PAD.past, long: K.long + PAD.past, y: l.kind === 'lake' ? 0.15 : clamp(sum / 9, 0.1, 7) };
  }
  if (all.size > 400) all.clear();
  all.set(k, p);
  return p;
}
/** Every piece of level ground between two points of the road. */
export function pads(route, from, to, bare) {
  const out = [];
  for (let k = Math.floor(from / SLOT) - 1; k <= Math.floor(to / SLOT) + 1; k++) {
    const p = padOf(route, k, bare);
    if (p && p.s + p.long + PAD.out > from && p.s - p.long - PAD.out < to) out.push(p);
  }
  return out;
}
/** How much of the ground at x and s belongs to a pad, 0 to 1. The verge beside the road stays as it is. */
export function onPad(p, x, s) {
  const dx = Math.max(0, Math.abs(x - p.x) - p.wide),
    ds = Math.max(0, Math.abs(s - p.s) - p.long);
  return (1 - ease(0, PAD.out, Math.hypot(dx, ds))) * ease(2, 12, Math.abs(x) - ROAD.half);
}

/** Metres from the road's edge at which the drawn ground has its corners, and how far apart they are along the road. */
export const COLS = [0, 1.5, 1.6, 4, 8, 13, 19, 26, 34, 44, 56, 70, 86, 104, 126, 150, 180, 214, 252, 296, 350, 420, 510, 630, 790, 1000, 1300, 1700, 2300];
export const ROW = 8;
/** The height of the ground as it is drawn: straight between its corners. high(x, s) is the exact height. */
export function drawnGround(high, x, s) {
  const ax = Math.abs(x) - ROAD.half,
    q = Math.sign(x);
  if (ax <= 0) return high(x, s);
  let i = 0;
  while (i < COLS.length - 2 && COLS[i + 1] < ax) i++;
  const u = clamp((ax - COLS[i]) / (COLS[i + 1] - COLS[i])),
    k = Math.floor(s / ROW) * ROW,
    v = (s - k) / ROW,
    at = (j, z) => high(q * (ROAD.half + COLS[j]), z),
    a = at(i, k),
    d = at(i + 1, k + ROW),
    // Each square is two triangles; the line between them runs from the far left corner to the near right one, seen from the road's middle on the right side.
    b = at(i + 1, k),
    c = at(i, k + ROW),
    cut = q > 0 ? u + v <= 1 : u >= v;
  if (q > 0) return cut ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  return cut ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
}
/** The lowest and highest ground under a box that stands upright on the bending, climbing road at x and s. */
export function under(high, x, s, wide, long) {
  let low = 1e9,
    top = -1e9;
  for (const a of [-0.5, 0.5])
    for (const b of [-0.5, 0.5]) {
      const z = s + b * long,
        g = drawnGround(high, x + a * wide + pathX(s) - pathX(z), z) + pathY(z) - pathY(s);
      low = Math.min(low, g);
      top = Math.max(top, g);
    }
  return { low, top };
}
/** How a landmark is turned to follow the road: to the side and up. What spans the road stays square to it. */
export const turned = l => (KINDS[l.kind].over ? { yaw: 0, tip: 0 } : { yaw: -Math.atan(slopeX(l.s)), tip: Math.atan(slopeY(l.s)) });
