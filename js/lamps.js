// What the lamps of other cars show: how strongly a lamp is seen from where the camera is, the light it lays on the road, and the police lights. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A corner bent this far has lost its lamp. */
export const BROKEN = .55;
/** Police lights at a moment: how bright the left (blue) and the right (red) one is. Two short flashes on one side, then two on the other. Each car keeps its own time. Never more than three flashes a second, because of people who react to them. */
export function siren(t, seed = 0) {
  const beat = ((t * .75 + seed * 7.3) % 1 + 1) % 1, side = beat < .5 ? 0 : 1, u = (beat % .5) / .5, flash = Math.max(step(0, .05, u) * (1 - step(.28, .42, u)), step(.5, .55, u) * (1 - step(.8, .98, u)));
  return side ? [0, flash] : [flash, 0];
}
/** How much of a lamp reaches the eye. way: cosine between where the lamp points and where the eye is. Headlights are narrow, tail lights wide. */
export const seen = (way, narrow) => (narrow ? step(-.02, .45, way) * (.22 + .78 * clamp(way) ** 10) : step(-.05, .35, way) * (.45 + .55 * clamp(way)));

/**
 * The lamps of one car. long, wide, high: its size; way: cosine from its nose to the eye; night: 0 or 1; t: seconds.
 * glows: [along, side, height, size, r, g, b] as sprites; pools: [along, side, length, width, r, g, b, round] as light on the ground.
 * along is forward from the middle of the car, side to the right.
 */
export function lampsOf(c, { long, wide, high = 1.5, low = .68, way, night, t, near = true }) {
  const glows = [], pools = [], h = c.hurt, dead = h?.dead || !!c.over; if (dead) return { glows, pools };
  const ok = i => !(h && h.at[i] > BROKEN), lit = night && !c.parked, w = wide * .37, nose = long * .485, brake = clamp(c.brake || 0);
  if (lit) {
    const k = seen(way, true); for (const q of [-1, 1]) if (ok(q < 0 ? 0 : 1) && k > .02) glows.push([nose, q * w, low, 1.15 + .75 * k, .8 * k, .74 * k, .62 * k]);
    const both = (ok(0) ? .5 : 0) + (ok(1) ? .5 : 0); if (near && both) pools.push([nose + 1 + 8, 0, 17, wide * 2.7, .17 * both, .155 * both, .125 * both, 0]);
  }
  const red = (lit ? .24 : 0) + brake * .62; if (red > .1) {
    const k = seen(-way, false) * red; for (const q of [-1, 1]) if (ok(q < 0 ? 2 : 3) && k > .02) glows.push([-nose, q * w, low + .06, .8 + .35 * brake, k, k * .045, k * .025]);
    if (near && night) pools.push([-nose - 1.3, 0, 3.6, wide * 1.7, .1 * red, .006 * red, .003 * red, 1]);
  }
  if (c.police && c.lights) {
    const [a, b] = siren(t, c.seed || 0), dim = night ? 1 : .55; for (const [k, q, col] of [[a, -1, [.05, .12, 1]], [b, 1, [1, .05, .03]]]) if (k > .02) {
      glows.push([0, q * wide * .24, high, 2.1, ...col.map(v => v * k * 1.5 * dim)]);
      if (near && night) pools.push([0, q * wide * 1.1, 8.5, 8.5, ...col.map(v => v * k * .15), 1]);
    }
  }
  return { glows, pools };
}
