// Places one can drive into: petrol station, car wash, paint shop and drive-through. Where they stand, what gives way for them, and where a car is out of sight. Pure numbers.
import { BLOCK, half, WALK, district, RAIL, N } from './map.js';
/** k: the street it opens to, side: 1 east of it, -1 west of it, at: metres north. All of them lie on streets that run north, in front of an alley. */
export const SITES = [
  { kind: 'fuel', name: 'Halo Fuel', k: 5, side: 1, at: 150 },
  { kind: 'fuel', name: 'Halo Fuel', k: 8, side: 1, at: 850 },
  { kind: 'wash', name: 'Bubble Bay', k: 4, side: -1, at: 350 },
  { kind: 'wash', name: 'Bubble Bay', k: 7, side: -1, at: 650 },
  { kind: 'paint', name: 'Fresh Coat', k: 1, side: -1, at: 650 },
  { kind: 'paint', name: 'Fresh Coat', k: 9, side: 1, at: 350 },
  { kind: 'diner', name: 'Moonpie', k: 2, side: 1, at: 450 },
  { kind: 'diner', name: 'Moonpie', k: 9, side: -1, at: 850 },
];
export const SIGNS = { fuel: ['F', '#ff7a4a'], wash: ['W', '#4ac8ff'], paint: ['P', '#c98aff'], diner: ['D', '#ffd84a'] };
/** Half the width of a plot along the street, and how deep it goes. */
export const PLOT = 17,
  DEEP = 32;
const front = p => p.k * BLOCK + p.side * (half(p.k) + WALK);
/** From a plot's own measures (u: metres in from the pavement, v: metres north of its middle) to the city. */
export const onPlot = (p, u, v = 0) => ({ x: front(p) + p.side * u, s: p.at + v });
export const toPlot = (p, x, s) => ({ u: (x - front(p)) * p.side, v: s - p.at });
/** Boxes that stand on each plot: from u0 to u1 and v0 to v1, how high, and from what height for a roof. */
export const STANDS = {
  fuel: [
    { u: [22, 31], v: [-15, 11], h: 4.6, what: 'shop' },
    { u: [6.4, 7.6], v: [-6.4, -4.4], h: 1.7, what: 'pump' },
    { u: [6.4, 7.6], v: [4.4, 6.4], h: 1.7, what: 'pump' },
    { u: [14.4, 15.6], v: [-6.4, -4.4], h: 1.7, what: 'pump' },
    { u: [14.4, 15.6], v: [4.4, 6.4], h: 1.7, what: 'pump' },
    { u: [2, 20], v: [-9, 9], h: 0.9, y: 5, what: 'roof' },
  ],
  wash: [
    { u: [5, 29], v: [-4.2, -3.4], h: 4.4, what: 'wall' },
    { u: [5, 29], v: [3.4, 4.2], h: 4.4, what: 'wall' },
    { u: [5, 29], v: [-4.6, 4.6], h: 0.7, y: 4.4, what: 'roof' },
    { u: [8, 20], v: [8, 15], h: 4, what: 'shop' },
  ],
  paint: [
    { u: [9, 27], v: [-5.6, -4.8], h: 5, what: 'wall' },
    { u: [9, 27], v: [4.8, 5.6], h: 5, what: 'wall' },
    { u: [26.2, 27], v: [-4.8, 4.8], h: 5, what: 'back' },
    { u: [9, 27], v: [-6, 6], h: 0.7, y: 5, what: 'roof' },
    { u: [9, 27], v: [6, 15], h: 4.4, what: 'shop' },
  ],
  diner: [
    { u: [8, 20], v: [-7, 7], h: 4.2, what: 'shop' },
    { u: [7, 21], v: [-10.6, 9], h: 0.5, y: 4.2, what: 'roof' },
  ],
};
/** Where a car has to stand still, and within how many metres. */
export const BAYS = { fuel: { u: 11, v: 0, r: 9 }, wash: { u: 17, v: 0, r: 10, through: 1 }, paint: { u: 18, v: 0, r: 5 }, diner: { u: 14, v: -9.4, r: 5 } };
export const spotOf = p => ({ ...onPlot(p, BAYS[p.kind].u, BAYS[p.kind].v), r: BAYS[p.kind].r });
/** The place whose bay a spot lies in. */
export const placeAt = (x, s) => {
  for (const p of SITES) {
    const { u, v } = toPlot(p, x, s),
      B = BAYS[p.kind];
    if (u < 0 || u > DEEP || Math.abs(v) > PLOT) continue;
    if (Math.abs(u - B.u) < B.r && Math.abs(v - B.v) < (p.kind === 'fuel' ? 9 : p.kind === 'diner' ? 3.2 : 4)) return p;
  }
  return null;
};
/** Is there a roof over a spot: of a place, or of the railway? */
export const roofed = (x, s) => {
  if (Math.abs(x - RAIL * BLOCK) < 9 && s > -40 && s < N * BLOCK + 40) return true;
  for (const p of SITES) {
    const { u, v } = toPlot(p, x, s);
    if (STANDS[p.kind].some(b => b.y && u > b.u[0] && u < b.u[1] && v > b.v[0] && v < b.v[1])) return true;
  }
  return false;
};
/** Is a spot in one of the alleys that cut the blocks in two? */
export function alley(x, s) {
  const i = Math.floor(x / BLOCK),
    j = Math.floor(s / BLOCK);
  if (i < 0 || j < 0 || i >= N || j >= N) return false;
  const d = district(i, j);
  if (['river', 'park', 'plaza', 'lot'].includes(d)) return false;
  const [x0, x1, s0, s1] = [i * BLOCK + half(i) + WALK, (i + 1) * BLOCK - half(i + 1) - WALK, j * BLOCK + half(j) + WALK, (j + 1) * BLOCK - half(j + 1) - WALK];
  if (x < x0 || x > x1 || s < s0 || s > s1) return false;
  const cut = (d === 'tower' ? 8 : 7) / 2;
  return (i + j) % 2 === 0 ? Math.abs(x - (x0 + x1) / 2) < cut : Math.abs(s - (s0 + s1) / 2) < cut;
}
/** What hides a car there: 'alley', 'roof' or nothing. */
export const cover = (x, s) => (alley(x, s) ? 'alley' : roofed(x, s) ? 'roof' : '');

/** Makes room in a finished city and puts the places' walls there. Doing it again changes nothing. */
export function furnish(city) {
  if (city.places) return city;
  city.places = SITES;
  const onIt = (x, s, w = 0, d = 0, wide = 0) =>
    SITES.some(p => {
      const { u, v } = toPlot(p, x, s);
      return u > -w / 2 - wide && u < DEEP + w / 2 && Math.abs(v) < PLOT + d / 2;
    });
  const out = new Set(),
    keep = (list, f) => {
      const left = list.filter(o => !f(o));
      list.splice(0, list.length, ...left);
    };
  keep(city.houses, h => onIt(h.x, h.s, h.w, h.d));
  keep(city.solids, h => h.w < 60 && h.d < 60 && onIt(h.x, h.s, h.w, h.d));
  // What stood on the pavement in front goes too, all but the signals and the street lamps beside the way in.
  const inWay = p => SITES.some(q => Math.abs(p.s - q.at) < 7 && Math.abs(toPlot(q, p.x, p.s).u) < WALK + 0.4);
  keep(
    city.props,
    p =>
      (p.kind !== 'lamp' || inWay(p)) &&
      p.kind !== 'signal' &&
      p.kind !== 'pillar' &&
      onIt(p.x, p.s, 0, 0, WALK + 0.4) &&
      (p.post && out.add(p.post), p.of && out.add(p.of), true),
  );
  keep(city.lamps, l => out.has(l));
  keep(city.trees, t => out.has(t) || onIt(t.x, t.s, 0, 0, WALK + 0.4));
  keep(city.posts, o => out.has(o));
  keep(city.parts, p => !p.post && p.w < 60 && p.d < 60 && p.y < 7 && onIt(p.x, p.s, 0, 0, 2.2));
  keep(city.parts, p => p.roof && onIt(p.x, p.s, p.w, p.d));
  keep(city.signs, g => onIt(g.x, g.s, 0, 0, 2.2));
  for (const p of SITES)
    for (const b of STANDS[p.kind])
      if (!b.y) {
        const a = onPlot(p, (b.u[0] + b.u[1]) / 2, (b.v[0] + b.v[1]) / 2);
        city.solids.push({ x: a.x, s: a.s, w: b.u[1] - b.u[0], d: b.v[1] - b.v[0], h: b.h, place: p });
      }
  return city;
}
