// How a car breaks: four corners that crumple, and an end when it has had enough. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Below this many metres a second a bump leaves nothing behind. */
export const SOFT = 2.5;
/** Corners in this order: front left, front right, back left, back right. */
const CORNERS = [
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
];
export const newHurt = () => ({ at: [0, 0, 0, 0], all: 0, dead: false });
/** How much a car takes. A traffic car folds sooner than the player's. */
/** How much of a blow goes into the life of the player's own car. What it does to the bodywork stays the same. */
const LIFE = { car: 0.3, blast: 0.25, post: 0.2, land: 0.4 };
/** The most one blow can cost the player, and how a car that is already worn hangs on: from this much on, every blow counts a third. */
export const MOST = 0.325,
  WORN = 0.6,
  HANGS = 1 / 3;
/** The same on the expressway, where nothing hangs on and three hard crashes are the end (REQ-091.a). */
const FAST = 0.345;
/** How much faster a traffic car ends when the player is the one who hits it. */
export const FRAIL = 0.62;
export const toughness = (mass, player) => (player ? Math.min(1.36, 0.9 + 0.3 * mass) : 0.5 + 0.1 * mass);

/**
 * One blow. into: closing speed in m/s; side and along: where on the car, -1 to 1 (right and front are plus);
 * share: how much of the blow this car takes (1 is a wall). Gives what it cost, and marks the car dead when it is finished.
 */
export function blow(h, { into, side = 0, along = 1, share = 1 }, { tough = 1, end = true, life = 1, most = 1 } = {}) {
  if (h.dead || !(into > SOFT)) return 0;
  const cost = (((into - SOFT) / 30) ** 1.35 * share) / tough;
  CORNERS.forEach(([x, z], i) => {
    const near = clamp(1.15 - Math.hypot((x - side) * 0.5, (z - along) * 0.6));
    h.at[i] = clamp(h.at[i] + cost * near * 1.7);
  });
  h.all = clamp(h.all + Math.min(most, cost * life));
  if (!end) {
    h.all = Math.min(h.all, 0.92);
    h.safe = true;
  } else if (h.all >= 1) h.dead = true;
  return cost;
}
/** A blow to the player's own car. type: what it hit. Walls count in full from 70 km/h up and far less below it; cars, lamps and blasts mostly bend metal. */
export function ownBlow(h, { type = 'wall', ...hit }, o = {}) {
  const { hangs = true, ...rest } = o,
    k = hangs && h.all > WORN ? HANGS : 1,
    cost = blow(h, hit, { ...rest, life: k * (LIFE[type] ?? clamp(((hit.into * 3.6) / 70) ** 2)), most: k * (hangs ? MOST : FAST) });
  if (cost) h.calm = 0;
  return cost;
}
/** Seconds without a crash before the player's car gathers itself, and how much comes back a second. The dents stay. */
export const CALM = 6,
  BACK = 0.035;
export function gather(h, dt) {
  if (h.dead || !(h.all > 0.02)) return;
  h.calm = (h.calm || 0) + dt;
  if (h.calm > CALM) h.all = Math.max(0.02, h.all - BACK * dt);
}
/** What a car gives off: nothing, steam, dark smoke, or fire. */
export const smoke = h => (h.dead ? 'fire' : h.all > 0.74 ? 'dark' : h.all > 0.42 ? 'steam' : '');
/** Four numbers for the graphics card. A burnt-out car is told by a minus in front of the first. */
export const shape = h => (h.dead ? [-(h.at[0] + 0.001), h.at[1], h.at[2], h.at[3]] : h.at);

/** A car thrown into the air: hop is how high, over how far it has rolled. True while it moves. */
export function throwUp(c, into, side) {
  if (into < 11) return false;
  c.up = Math.min(4.7, (into - 8) * 0.27);
  c.over ??= 0;
  c.overV = clamp((Math.abs(side) < 0.2 ? 0.2 * (side < 0 ? -1 : 1) : side) * into * 0.32, -7, 7);
  c.hop ??= 0;
  return true;
}
/** A car that takes no damage still flies and lands, always on its wheels. */
export const whole = () => ({ ...newHurt(), safe: true });
export function tumble(c, dt) {
  if (c.up === undefined) return false;
  c.up -= 9.8 * dt;
  c.hop += c.up * dt;
  c.over += c.overV * dt;
  if (c.hop > 0) return true;
  c.hop = 0;
  if (c.up < -2.6) {
    c.up *= -0.28;
    c.overV *= 0.7;
    return true;
  }
  // On the ground it falls onto its wheels, its side or its roof, whichever is nearest.
  // With dents only it always finds its wheels again.
  const part = c.hurt?.safe ? Math.PI * 2 : Math.PI / 2,
    turns = Math.round(c.over / part) * part,
    off = turns - c.over;
  c.overV = 0;
  c.over += off * Math.min(1, dt * 7);
  if (Math.abs(off) < 0.01) {
    c.over = turns;
    c.up = undefined;
    if (Math.cos(turns) > 0.9) c.over = 0;
    else c.hurt && ((c.hurt.dead = true), (c.hurt.all = 1));
    return false;
  }
  return true;
}
/** Where to draw a car that lies on its side or roof: how far its foot moves sideways and up. */
export function lie(over, wide, tall) {
  const c = Math.cos(over),
    s = Math.sin(over);
  return { x: (s * tall) / 2, y: (Math.abs(c) * tall) / 2 + (Math.abs(s) * wide) / 2 - (c * tall) / 2 };
}

/** What damage does to the way a car drives: it pulls towards the bent corner and the engine loses breath. It always still gets you home. */
export function limp(h) {
  if (h.dead) return { power: 0, top: 0.3, pull: 0, shake: 0 };
  const front = Math.max(h.at[0], h.at[1]),
    bent = h.at[1] - h.at[0] + (h.at[3] - h.at[2]) * 0.4,
    k = clamp((h.all - 0.25) / 0.6);
  return { power: 1 - 0.38 * clamp((front - 0.35) / 0.6), top: 1 - 0.28 * k, pull: clamp(bent, -1, 1) * 0.11 * clamp(Math.abs(bent) * 2 - 0.15), shake: k };
}
/** The same for the player's own car: a car that has gathered itself drives straight again, bent or not. */
export function ownLimp(h) {
  const l = limp(h),
    k = h.dead ? 1 : clamp(h.all / 0.4);
  return { power: 1 - (1 - l.power) * k, top: 1 - (1 - l.top) * k, pull: l.pull * k, shake: l.shake * k };
}
/** Bodywork that comes off when a corner has had enough: names of what is gone. */
export const FALLS = { nose: 0.5, tail: 0.5, bonnet: 0.84 };
export function gone(h) {
  const f = (h.at[0] + h.at[1]) / 2,
    b = Math.max(h.at[2], h.at[3]),
    out = [];
  if (Math.max(h.at[0], h.at[1]) > FALLS.nose) out.push('nose');
  if (b > FALLS.tail) out.push('tail');
  if (f > FALLS.bonnet || h.dead) out.push('bonnet');
  return out;
}
/** How far the bonnet has sprung open, 0 to 1. */
export const sprung = h => (h.dead ? 1 : clamp(((h.at[0] + h.at[1]) / 2 - 0.3) / 0.4));

/** When the player drives into another car: closing speed (m/s) that ends it at once, the least that counts, and how far apart two hits are (seconds). */
export const BASH = { fast: 19.4, least: 5.5, gap: 0.7, fuse: 0.12 };
/** One hit by the player on another car. 'blast' when it goes up now: at once at high speed, else with the second hit. 'bash' for the first one, which it always survives. */
export function bash(h, into, now) {
  if (!(into >= BASH.least)) return '';
  if (into < BASH.fast) {
    if (h.bashed === undefined || now - h.bashed < BASH.gap) {
      h.bashed ??= now;
      if (h.dead) h.dead = false;
      h.all = Math.min(h.all, 0.9);
      return 'bash';
    }
  }
  h.bashed = now;
  h.dead = true;
  h.all = 1;
  return 'blast';
}
/** Seconds until a burning wreck goes up. The same on every screen, from the car's own number. */
export const fuse = seed => 3.2 + ((seed * 0.618) % 1) * 3.6;
export const SHOCK = 10;
/** A wreck goes up: everybody near is thrown away from it. list: anything with x and s. Gives { q, into, vx, vs, on } for each. */
export function shock(x, s, list, power = 1) {
  const out = [];
  for (const q of list) {
    const dx = q.x - x,
      ds = q.s - s,
      d = Math.hypot(dx, ds);
    if (d < 0.3 || d > SHOCK) continue;
    const k = (1 - d / SHOCK) * power,
      nx = dx / d,
      ns = ds / d,
      yaw = q.yaw || 0;
    out.push({
      q,
      k,
      into: 13 * k,
      vx: nx * 9 * k,
      vs: ns * 9 * k,
      on: { side: clamp(-(nx * Math.cos(yaw) - ns * Math.sin(yaw)) * 1.3, -1, 1), along: clamp(-(nx * Math.sin(yaw) + ns * Math.cos(yaw)) * 1.3, -1, 1) },
    });
  }
  return out;
}
