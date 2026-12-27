// How wheels look: steering angles, blur, and when a tyre leaves a mark. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const MOST = 0.5;

/**
 * The drawn angle of the left and right front wheel. The inner one follows a tighter circle, so it turns further.
 * Small angles are drawn a little larger than they are, or a lane change would show nothing.
 */
export function steered(wheel, base, track) {
  const middle = MOST * Math.tanh((wheel * 1.35) / MOST);
  if (Math.abs(middle) < 1e-6) return { L: 0, R: 0 };
  const way = Math.sign(middle),
    circle = base / Math.tan(Math.abs(middle));
  const inner = way * Math.atan(base / (circle - track / 2)),
    outer = way * Math.atan(base / (circle + track / 2));
  return way > 0 ? { L: outer, R: inner } : { L: inner, R: outer };
}

/** The strength a mark is drawn with: it takes hold at once and lets go within a few metres, so a tyre that grips and slips in turn leaves one line. */
export function pressing(was, want, dt) {
  return want > was ? was + (want - was) * (1 - Math.exp(-40 * dt)) : Math.max(want, was - 4.2 * dt);
}

/** How far a turning wheel has run together to the eye, 0 to 1. */
export function blur(tread, radius) {
  const t = clamp((Math.abs(tread) / radius - 14) / 56);
  return t * t * (3 - 2 * t);
}

/**
 * How strongly a tyre marks the road, 0 to 1.
 * tread: speed of the tyre's surface. slip: degrees between where the wheel points and where it goes.
 */
export function rubber({ v, tread, slip, snow = 0, wet = 0 }) {
  const moving = clamp(Math.max(Math.abs(v), Math.abs(tread)) / 3);
  if (moving <= 0) return 0;
  const slides = clamp((Math.abs(tread - v) - 1.5) / 6) + clamp((Math.abs(slip) - 7) / 14);
  const dry = clamp(slides) * (1 - 0.75 * clamp(wet)) * (1 - clamp(snow * 1.5));
  return clamp(Math.max(dry, snow * 0.8)) * moving;
}
