// The camera's side of the picture: how long things smear, what a graphics mode allows, and what sticks to a car. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Seconds the shutter stays open. The smear is the same length at any frame rate. */
export const SHUTTER = 1 / 70;
/** How much of the last frame's movement to smear. Nothing when time stands still or the camera has jumped. */
export function smear({ dt, moved, turned, amount = 1 }) {
  if (!(dt > 1e-4) || !(moved >= 0) || moved > 4 + dt * 90 || turned > 0.35 + dt * 4) return 0;
  return clamp(SHUTTER / dt, 0, 5) * clamp(amount);
}
/** Which of the costly effects run. The graphics mode sets the most, a technique that is switched off stays off, and the coarse pixel styles go without. */
export function effects(draw, tech, style) {
  const fine = style === 'modern' || style === 'soft';
  return {
    blur: fine && tech.motionBlur ? draw.blur || 0 : 0,
    shade: !!(fine && tech.occlusion && draw.shade),
    air: fine && tech.rayFog ? draw.air || 0 : 0,
    shine: !!tech.headBeams,
  };
}
/** How much lit fog there is to walk through: none on a clear night, or when nothing shines into it. x and y: the haze and the ground mist of the weather. */
export function litFog({ x = 0, y = 0, lamps = 0, head = 0, rain = 0 }) {
  const t = Math.min(0.085, x * 9 + y * 0.32 + rain * 0.006);
  return t < 0.009 || (lamps < 0.03 && head < 0.03) ? 0 : t;
}
/** Snow and dust on the bodywork, 0 to 1. Driving puts it on, rain and warmth take it off. */
export function cake(c, { snow = 0, wet = 0, rain = 0, dust = 0, v = 0, cover = false }, dt) {
  const go = clamp(Math.abs(v) / 22),
    on = cover ? 0 : snow * (0.004 + 0.016 * go),
    off = snow > 0.15 ? 0 : 0.012 + rain * 0.03;
  c.snow = clamp(c.snow + (on * (1 - c.snow) - off) * dt);
  c.dust = clamp(c.dust + (dust * go * 0.012 * (1 - c.dust) - (rain * 0.04 + wet * 0.004)) * dt);
  return c;
}
/** The other cars a smear has to follow, nearest first: { x, z, sin, cos, wide, long, mx, mz } with how far each moved since the last frame. */
export function movers(cars, me, dt, most = 8) {
  return cars
    .map(c => ({ c, x: c.x - me.x, s: c.s - me.s }))
    .filter(q => Math.hypot(q.x, q.s) < 70)
    .sort((a, b) => Math.hypot(a.x, a.s) - Math.hypot(b.x, b.s))
    .slice(0, most)
    .map(({ c, s }) => {
      const back = c.dir < 0,
        yaw = (c.yaw || 0) + (back ? Math.PI : 0);
      return {
        x: c.x,
        z: -s,
        sin: Math.sin(yaw),
        cos: Math.cos(yaw),
        wide: c.T.wd / 2 + 0.2,
        long: c.T.ln / 2 + 0.25,
        mx: Math.sin(yaw) * c.v * dt,
        mz: -Math.cos(yaw) * c.v * dt,
      };
    });
}
