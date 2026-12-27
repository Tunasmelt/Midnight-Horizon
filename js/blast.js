// A blast in stages: flash, fireball, ring of dust, smoke. Pure numbers; js/city/bits.js draws it.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const FLASH = 0.16,
  PEAK = 0.14,
  FIRE = 1.6,
  SMOKE = 9;
/** Seconds until nothing is left in the air. The burnt patch stays. */
export const LASTS = SMOKE;
/** How strong each part is, t seconds after a wreck goes up. ring: metres it has run out; high: metres the smoke has climbed. */
export function at(t) {
  const flash = t < FLASH ? 1 - t / FLASH : 0;
  const fire = t < PEAK ? 0.35 + (0.65 * t) / PEAK : t < FIRE ? (1 - (t - PEAK) / (FIRE - PEAK)) ** 1.4 : 0;
  return {
    flash,
    fire,
    ring: 15 * (1 - Math.exp(-t * 3)),
    smoke: clamp(t / 0.9) * clamp((SMOKE - t) / 4),
    high: 1.5 + 3.4 * t ** 0.75,
    light: flash * 3 + fire * 1.4,
  };
}
const RAMP = [
  [0, 3, 2.7, 2],
  [0.2, 2.7, 1.45, 0.4],
  [0.42, 1.7, 0.5, 0.06],
  [0.66, 0.42, 0.1, 0.035],
  [1, 0.03, 0.025, 0.022],
];
/** The colour of burning gas as it cools, from 0 (just lit) to 1 (soot). */
export function heat(k) {
  k = clamp(k);
  const i = Math.max(
      1,
      RAMP.findIndex(r => r[0] >= k),
    ),
    a = RAMP[i - 1],
    b = RAMP[i],
    u = (k - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * u);
}
const vec = r =>
  `vec3(${r
    .slice(1)
    .map(n => n.toFixed(3))
    .join()})`;
/** The same ramp for the graphics card. */
export const HEAT_GLSL = `vec3 heatOf(float k){k=clamp(k,0.,1.);${RAMP.slice(1)
  .map((b, i) => `if(k<=${b[0].toFixed(3)})return mix(${vec(RAMP[i])},${vec(b)},(k-${RAMP[i][0].toFixed(3)})/${(b[0] - RAMP[i][0]).toFixed(3)});`)
  .join('')}return ${vec(RAMP.at(-1))};}`;
/** What a car throws off when it goes up: kind, how many, size in metres, how hard it is thrown up and out. */
export const SCRAPS = [
  { kind: 'wheel', n: 3, size: [0.2, 0.6, 0.6], lift: [5, 11], out: [3, 10], c: [0.03, 0.03, 0.032] },
  { kind: 'door', n: 2, size: [0.07, 0.62, 1.05], lift: [4, 9], out: [4, 9], paint: true },
  { kind: 'sheet', n: 7, size: [0.55, 0.03, 0.42], lift: [4, 12], out: [2, 11], paint: true },
  { kind: 'rod', n: 6, size: [0.05, 0.05, 0.7], lift: [4, 12], out: [3, 12], c: [0.1, 0.1, 0.11] },
];
