// The great bridge on Saltline Coast: where it stands, and how the shore gives way to it. Pure numbers; js/world.js repeats the same shapes in its shaders.
// The road climbs a sea cliff, leaves the land, and crosses a strait on a suspension bridge.
const clamp = v => Math.min(1, Math.max(0, v)),
  ease = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  lerp = (a, b, t) => a + (b - a) * t;
/** half: from the middle to where the land begins; tower: from the middle to a tower; high: its top above the road; drop: how much lower the water lies than at the beach; bed: the sea floor. */
export const STRAIT = { place: 3, half: 780, tower: 450, high: 150, sag: 9, drop: 54, bed: 80, name: 'Halcyon Bridge', sub: 'A long way down on both sides' };
/** The middle of the nearest bridge, or null. Every crossing of Saltline Coast has one, halfway. */
export function bridgeNear(route, s) {
  if (route.seq.length < 2) return route.seq[0] === STRAIT.place ? (Math.floor(s / route.gap) + 0.5) * route.gap : null;
  const k = Math.floor(s / route.len);
  let best = null;
  for (let i = k - 1; i <= k + 1; i++)
    if (route.biome(i) === STRAIT.place) {
      const c = (i + 0.5) * route.len;
      if (best === null || Math.abs(c - s) < Math.abs(best - s)) best = c;
    }
  return best;
}
/** d: metres from the middle. One over the water, nothing on land. */
export const openAt = d => 1 - ease(STRAIT.half - 14, STRAIT.half + 12, d);
/** How far the sea lies below its height at the beach. */
export const sinkAt = d => STRAIT.drop * (1 - ease(STRAIT.half + 20, STRAIT.half + 560, d));
/** The height of the ground near the strait. h: without it; ax: metres from the road's edge. */
export function shoreAt(h, x, ax, d) {
  if (ax < 0) return h;
  if (x > 0) h -= sinkAt(d) * ease(10, 44, ax);
  else h += 16 * (1 - ease(STRAIT.half + 30, STRAIT.half + 420, d)) * ease(4, 40, ax);
  return ax > 1.55 ? lerp(h, -STRAIT.bed, openAt(d)) : h;
}
/** How high the main cable hangs above the road, u metres from the middle: a long bow between the towers, a short one down to each shore. */
export function cableAt(u) {
  const a = Math.abs(u),
    { tower, half, high, sag } = STRAIT;
  if (a <= tower) return sag + (high - 2 - sag) * (a / tower) ** 2;
  const t = clamp((a - tower) / (half - tower));
  return lerp(high - 2, 3, t) - 34 * t * (1 - t);
}
