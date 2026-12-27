// What the sky holds above each place, hour by hour: clouds, moon, stars and the light they give. Pure numbers; js/sky.js draws them.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  smooth = t => t * t * (3 - 2 * t);
/** For each place: how far the sky is turned, its cast, low and high cloud, how wide the clouds are, where the moon stands
 *  (degrees, 0 is dead ahead) and how big it looks, town light, and what only this place has. */
export const OWN = {
  neon: { turn: 0, cast: [1, 0.96, 1.06], low: 0.62, high: 0.1, wide: 1.25, moon: [-27, 23, 1], town: 1, beams: 1 },
  harbour: { turn: 17, cast: [1.06, 0.99, 0.92], low: 0.24, high: 0.62, wide: 0.8, moon: [21, 19, 1.05], town: 0.55 },
  mesa: { turn: -6, cast: [1.07, 0.98, 0.9], low: 0.1, high: 0.36, wide: 0.55, moon: [-15, 13, 1.9], town: 0.04, milky: 1 },
  coast: { turn: 26, cast: [0.97, 1.01, 1.05], low: 0.42, high: 0.22, wide: 1.05, moon: [31, 15, 1.3], town: 0.16 },
  alpine: { turn: -24, cast: [0.95, 1, 1.09], low: 0.3, high: 0.44, wide: 1.45, moon: [-34, 27, 1], town: 0.03, north: 1 },
  forest: { turn: 8, cast: [1.03, 1, 0.91], low: 0.52, high: 0.32, wide: 0.95, moon: [17, 21, 1.15], town: 0.08 },
  town: { turn: 38, cast: [1.02, 0.99, 1], low: 0.36, high: 0.3, wide: 1.1, moon: [-22, 24, 1], town: 0.9, beams: 0.6 },
};
/** How much of a place's cloud belongs to an hour. The pictures of grey skies need none on top. */
const HOUR = {
  day: [0.75, 0.9],
  dawn: [0.9, 1.05],
  fire: [0.7, 1.1],
  sunset: [0.55, 1],
  dusk: [0.95, 1],
  overcast: [0.35, 0],
  snow: [0.35, 0.2],
  night: [0.8, 0.8],
  neon: [1, 0.8],
};
/** Everything about one sky: S is the picture and light of that hour as in js/sky.js. */
export function skyOf(place, kind, S) {
  const P = OWN[place] || OWN.town,
    H = HOUR[kind] || [1, 1],
    dark = S.night > 0.9;
  return {
    ...S,
    az: dark ? P.moon[0] : S.az + P.turn,
    el: dark ? P.moon[1] : S.el,
    turn: P.turn,
    tint: S.tint.map((v, i) => v * P.cast[i]),
    low: P.low * H[0],
    high: P.high * H[1],
    wide: P.wide,
    town: P.town,
    milky: P.milky || 0,
    north: P.north || 0,
    beams: P.beams || 0,
    moon: P.moon,
  };
}
/** Where the clouds have got to. The wind of the present weather pushes them; high cloud moves slower across the picture. */
export function drift(at, wind, dt) {
  const v = 0.0016 + 0.011 * clamp(wind, 0, 1.2),
    step = v * clamp(dt, 0, 0.1);
  at[0] += step;
  at[1] += step * 0.35;
  at[2] += step * 0.45;
  at[3] -= step * 0.12;
  for (let i = 0; i < 4; i++) at[i] -= Math.floor(at[i]);
  return at;
}
export const MONTH = 29.530588;
/** The moon on a day: phase 0 is new, 0.5 is full; lit is how much of its face shines. days counts from 1 January 1970. */
export function moonOn(days) {
  const phase = ((((days - 10962.6) / MONTH) % 1) + 1) % 1;
  return { phase, lit: 0.5 - 0.5 * Math.cos(phase * Math.PI * 2) };
}
/** How bright the ground is by moonlight, 0 to 1. Never quite dark: this is a drive, not a cave. */
export const moonlight = (lit, height, cloud = 0) => (0.34 + 0.66 * clamp(lit) * clamp(Math.sin((height * Math.PI) / 180) / 0.42)) * (1 - 0.55 * clamp(cloud));
/** How many stars get through. */
export const stars = ({ town = 0, cloud = 0, moon = 0, night = 1 }) =>
  clamp((night - 0.7) / 0.3) * (1 - 0.82 * clamp(town)) * (1 - clamp(cloud)) * (1 - 0.45 * clamp(moon));
/** A day that passes by itself. */
export const ROUND = [
    ['dawn', 0.16],
    ['day', 0.3],
    ['golden', 0.16],
    ['dusk', 0.1],
    ['night', 0.28],
  ],
  DAY = 48 * 60;
/** t: seconds driven. Gives the hour, the one after it, and how far it has gone over into that one (0 to 1). */
export function passing(t, length = DAY) {
  let at = (((t / length) % 1) + 1) % 1;
  for (let i = 0; i < ROUND.length; i++) {
    const [hour, part] = ROUND[i];
    if (at < part || i === ROUND.length - 1) {
      const k = clamp(at / part);
      return { hour, next: ROUND[(i + 1) % ROUND.length][0], mix: smooth(clamp((k - 0.35) / 0.65)) };
    }
    at -= part;
  }
}
/** Weather seen coming. s: metres to where it starts; gives how strongly its curtain shows ahead, 0 to 1. */
export const ahead = (s, amount) => clamp(amount) * smooth(clamp((2400 - s) / 1700)) * smooth(clamp(s / 260));
/** A plain sky for when a picture does not arrive: colours from the top down to the horizon, w by h, four bytes a point. */
export function drawn(night, warm = 0.3, w = 8, h = 64) {
  const top = night > 0.6 ? [20, 26, 52] : [70, 118, 190],
    low = night > 0.6 ? [58, 60, 92] : [205 + 40 * warm, 205 - 10 * warm, 214 - 90 * warm],
    out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = (y / (h - 1)) ** 1.6,
        i = ((h - 1 - y) * w + x) * 4;
      for (let c = 0; c < 3; c++) out[i + c] = clamp(lerp(top[c], low[c], t), 0, 255);
      out[i + 3] = 255;
    }
  return out;
}
