// How a car breaks: four corners that crumple, and an end when it has had enough. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Below this many metres a second a bump leaves nothing behind. */
export const SOFT = 2.5;
/** Corners in this order: front left, front right, back left, back right. */
const CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
export const newHurt = () => ({ at: [0, 0, 0, 0], all: 0, dead: false });
/** How much a car takes. A traffic car folds sooner than the player's. */
export const toughness = (mass, player) => (player ? Math.min(1.36, .9 + .3 * mass) : .5 + .1 * mass);

/**
 * One blow. into: closing speed in m/s; side and along: where on the car, -1 to 1 (right and front are plus);
 * share: how much of the blow this car takes (1 is a wall). Gives what it cost, and marks the car dead when it is finished.
 */
export function blow(h, { into, side = 0, along = 1, share = 1 }, { tough = 1, end = true } = {}) {
  if (h.dead || !(into > SOFT)) return 0;
  const cost = ((into - SOFT) / 30) ** 1.35 * share / tough;
  CORNERS.forEach(([x, z], i) => { const near = clamp(1.15 - Math.hypot((x - side) * .5, (z - along) * .6)); h.at[i] = clamp(h.at[i] + cost * near * 1.7); });
  h.all = clamp(h.all + cost); if (!end) { h.all = Math.min(h.all, .92); h.safe = true; } else if (h.all >= 1) h.dead = true;
  return cost;
}
/** What a car gives off: nothing, steam, dark smoke, or fire. */
export const smoke = h => (h.dead ? 'fire' : h.all > .74 ? 'dark' : h.all > .42 ? 'steam' : '');
/** Four numbers for the graphics card. A burnt-out car is told by a minus in front of the first. */
export const shape = h => (h.dead ? [-(h.at[0] + .001), h.at[1], h.at[2], h.at[3]] : h.at);

/** A car thrown into the air: hop is how high, over how far it has rolled. True while it moves. */
export function throwUp(c, into, side) { if (into < 11) return false; c.up = Math.min(6.5, (into - 8) * .3); c.over ??= 0; c.overV = clamp((Math.abs(side) < .2 ? .2 * (side < 0 ? -1 : 1) : side) * into * .32, -7, 7); c.hop ??= 0; return true; }
export function tumble(c, dt) {
  if (c.up === undefined) return false;
  c.up -= 9.8 * dt; c.hop += c.up * dt; c.over += c.overV * dt;
  if (c.hop > 0) return true;
  c.hop = 0; if (c.up < -2.6) { c.up *= -.28; c.overV *= .7; return true; }
  // On the ground it falls onto its wheels, its side or its roof, whichever is nearest.
  // With dents only it always finds its wheels again.
  const part = c.hurt?.safe ? Math.PI * 2 : Math.PI / 2, turns = Math.round(c.over / part) * part, off = turns - c.over; c.overV = 0; c.over += off * Math.min(1, dt * 7);
  if (Math.abs(off) < .01) { c.over = turns; c.up = undefined; if (Math.cos(turns) > .9) c.over = 0; else c.hurt && (c.hurt.dead = true, c.hurt.all = 1); return false; }
  return true;
}
/** Where to draw a car that lies on its side or roof: how far its foot moves sideways and up. */
export function lie(over, wide, tall) { const c = Math.cos(over), s = Math.sin(over); return { x: s * tall / 2, y: Math.abs(c) * tall / 2 + Math.abs(s) * wide / 2 - c * tall / 2 }; }
