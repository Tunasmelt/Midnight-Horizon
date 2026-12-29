// Two cars that touch on the expressway: how they part, how the blow is shared by weight, and where it lands. Pure numbers.
import { touch } from './city/bump.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** What a car of this length weighs, in tons. */
export const weight = long => (long > 9 ? 6 : long > 6 ? 3.2 : 1.4);
/** How much of a blow comes back: little when they nudge, more when they crash, so that nobody sticks to anybody. */
export const bounce = into => 0.12 + 0.26 * clamp((into - 1) / 9);
/**
 * a and b: { x, s, yaw, len, wid, mass, vx, vs }, x to the right and s along the road, speeds in m/s.
 * Null when they do not touch. Else for each how far it moves and what its speed gains, the closing speed `into` (0 when they part already),
 * the share `part` that a takes, where it lands on each (right and front are plus), and how far b is turned.
 */
export function shunt(a, b) {
  const c = touch(a, b);
  if (!c) return null;
  const part = b.mass / (a.mass + b.mass),
    into = Math.max(0, -((a.vx - b.vx) * c.nx + (a.vs - b.vs) * c.ns)),
    push = into * (1 + bounce(into)),
    // Whoever only pushes is not held back by it for long.
    mine = into < 1.5 ? part * 0.45 : part,
    dx = b.x - a.x,
    ds = b.s - a.s,
    flank = Math.abs(c.nx) > Math.abs(c.ns),
    on = flank ? { side: -Math.sign(c.nx), along: clamp(ds / (a.len / 2), -0.98, 0.98) } : { side: clamp(dx / (a.wid / 2), -1, 1), along: -Math.sign(c.ns) },
    theirs = flank
      ? { side: Math.sign(c.nx), along: clamp(-ds / (b.len / 2), -0.98, 0.98) }
      : { side: clamp(-dx / (b.wid / 2), -1, 1), along: Math.sign(c.ns) };
  return {
    a: { dx: c.nx * c.deep * part, ds: c.ns * c.deep * part, vx: c.nx * push * mine, vs: c.ns * push * mine },
    b: { dx: -c.nx * c.deep * (1 - part), ds: -c.ns * c.deep * (1 - part), vx: -c.nx * push * (1 - part), vs: -c.ns * push * (1 - part) },
    into,
    part,
    on,
    theirs,
    turn: clamp((dx * c.ns - ds * c.nx) * into * 0.014, -0.7, 0.7),
  };
}
