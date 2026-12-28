// What the lamps of other cars show: how strongly a lamp is seen from where the camera is, the light it lays on the road, and the police lights. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  step = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** A corner bent this far has lost its lamp. */
export const BROKEN = 0.55;
/** Police lights at a moment: how bright the left (blue) and the right (red) one is. Two short flashes on one side, then two on the other. Each car keeps its own time. Never more than three flashes a second, because of people who react to them. */
export function siren(t, seed = 0) {
  const beat = (((t * 0.75 + seed * 7.3) % 1) + 1) % 1,
    side = beat < 0.5 ? 0 : 1,
    u = (beat % 0.5) / 0.5,
    flash = Math.max(step(0, 0.05, u) * (1 - step(0.28, 0.42, u)), step(0.5, 0.55, u) * (1 - step(0.8, 0.98, u)));
  return side ? [0, flash] : [flash, 0];
}
/** How much of a lamp reaches the eye. way: cosine between where the lamp points and where the eye is. Headlights are narrow, tail lights wide. */
export const seen = (way, narrow) => (narrow ? step(-0.02, 0.45, way) * (0.22 + 0.78 * clamp(way) ** 10) : step(-0.05, 0.35, way) * (0.45 + 0.55 * clamp(way)));

/**
 * Where a car's own lamps are: the middle of those on its right, in front and behind, as [side, height, along] in metres, or null.
 * pos: its points (x to the right, y up, -z forward); mask: four numbers for each point, the second for headlights, the third for tail lights, up to `most`.
 */
export function lampSpots(pos, mask, most = 1) {
  const find = (at, ahead) => {
    let n = 0,
      x = 0,
      y = 0,
      z = 0,
      end = 0;
    const each = f => {
      for (let i = 0; i < pos.length / 3; i++)
        if (mask[i * 4 + at] > most * 0.5 && pos[i * 3 + 2] * ahead < 0 && Math.abs(pos[i * 3]) > 0.12)
          f(Math.abs(pos[i * 3]), pos[i * 3 + 1], -pos[i * 3 + 2]);
    };
    // Lamps that reach round the corner are seen from behind: only their outer end counts.
    each((a, b, c) => (end = Math.max(end, c * ahead)));
    each((a, b, c) => {
      if (c * ahead < end - 0.22) return;
      n++;
      x += a;
      y += b;
      z += c;
    });
    return n ? [x / n, y / n, z / n] : null;
  };
  return { front: find(1, 1), back: find(2, -1) };
}
/**
 * The lamps of one car. long, wide, high: its size; way: cosine from its nose to the eye; night: 0 or 1; t: seconds.
 * glows: [along, side, height, size, r, g, b] as sprites; pools: [along, side, length, width, r, g, b, round] as light on the ground.
 * spots: where this model's own lamps are, from lampSpots; without them a guess.
 * along is forward from the middle of the car, side to the right.
 */
export function lampsOf(c, { long, wide, high = 1.5, low = 0.68, way, night, t, near = true, spots }) {
  const glows = [],
    pools = [],
    h = c.hurt,
    dead = h?.dead || !!c.over;
  if (dead) return { glows, pools };
  const ok = i => !(h && h.at[i] > BROKEN),
    lit = night && !c.parked,
    w = wide * 0.37,
    nose = long * 0.485,
    F = spots?.front || [w, low, nose],
    B = spots?.back || [w, low + 0.06, -nose],
    brake = clamp(c.brake || 0);
  if (lit) {
    const k = seen(way, true);
    for (const q of [-1, 1]) if (ok(q < 0 ? 0 : 1) && k > 0.02) glows.push([F[2], q * F[0], F[1], 1.15 + 0.75 * k, 0.8 * k, 0.74 * k, 0.62 * k]);
    const both = (ok(0) ? 0.5 : 0) + (ok(1) ? 0.5 : 0);
    if (near && both) pools.push([nose + 1 + 8, 0, 17, wide * 2.7, 0.17 * both, 0.155 * both, 0.125 * both, 0]);
  }
  const red = (lit ? 0.24 : 0) + brake * 0.62;
  if (red > 0.1) {
    const k = seen(-way, false) * red;
    for (const q of [-1, 1]) if (ok(q < 0 ? 2 : 3) && k > 0.02) glows.push([B[2], q * B[0], B[1], 0.8 + 0.35 * brake, k, k * 0.045, k * 0.025]);
    if (near && night) pools.push([-nose - 1.3, 0, 3.6, wide * 1.7, 0.1 * red, 0.006 * red, 0.003 * red, 1]);
  }
  if (c.police && c.lights) {
    const [a, b] = siren(t, c.seed || 0),
      dim = night ? 1 : 0.55;
    for (const [k, q, col] of [
      [a, -1, [0.05, 0.12, 1]],
      [b, 1, [1, 0.05, 0.03]],
    ])
      if (k > 0.02) {
        glows.push([0, q * wide * 0.24, high, 2.1, ...col.map(v => v * k * 1.5 * dim)]);
        if (near && night) pools.push([0, q * wide * 1.1, 8.5, 8.5, ...col.map(v => v * k * 0.15), 1]);
      }
  }
  return { glows, pools };
}
