// How traffic drivers feel. Most are neutral; now and then one loses his temper, drives like it, and calms down again. Pure numbers.
const LONGEST = 28,
  CALM = 40,
  CHANCE = 0.0035,
  HELD = 6;
/** What makes a driver angry: 'mood' (just so), 'held' (stuck behind something), 'hit' (by the player). A blow angers anybody, the rest only those who have been calm long enough. */
export function anger(c, R, why = 'mood') {
  const m = c.mood || (c.mood = { mad: 0, calm: 0, why: null });
  if (m.mad > 0 || (why !== 'hit' && m.calm > 0)) return false;
  m.mad = 11 + R() * (LONGEST - 11);
  m.why = why;
  m.calm = 0;
  m.new = true;
  return true;
}
/** One step for all drivers. Never more than a fifth of them are angry at once, blows aside. */
export function tempers(cars, dt, R) {
  let mad = 0,
    n = 0;
  for (const c of cars) {
    if (c.parked || c.hurt?.dead) continue;
    n++;
    if (c.mood?.mad > 0) mad++;
  }
  const most = Math.floor(n / 5);
  for (const c of cars) {
    const m = c.mood;
    if (c.parked || c.hurt?.dead) {
      if (m) m.mad = 0;
      continue;
    }
    if (m?.mad > 0) {
      if ((m.mad -= dt) <= 0) {
        m.mad = 0;
        m.calm = CALM + R() * 40;
        m.why = null;
      }
      continue;
    }
    if (m?.calm > 0) {
      m.calm -= dt;
      continue;
    }
    if (mad < most && (R() < CHANCE * dt || (c.wait > HELD && R() < 0.02 * dt)) && anger(c, R, c.wait > HELD ? 'held' : 'mood')) mad++;
  }
}
const NEUTRAL = { mad: false, top: 1, close: 1, push: 1 },
  ANGRY = { mad: true, top: 1.5, close: 0.42, push: 1.55 };
/** How that changes the driving: top speed, distance kept, how hard he pulls away. */
export const manner = c => (c.mood?.mad > 0 ? ANGRY : NEUTRAL);
/** How far beside his lane an angry driver wants to be to get at the player's car, in metres to his right. 0 when it is not near. */
export function lean(c, me) {
  if (!me || !(c.mood?.mad > 0)) return 0;
  const dx = me.x - c.x,
    ds = me.s - c.s,
    f = [Math.sin(c.yaw), Math.cos(c.yaw)],
    along = dx * f[0] + ds * f[1],
    side = dx * f[1] - ds * f[0];
  if (Math.abs(along) > 13 || Math.abs(side) > 6.5) return 0;
  const now = (c.ox || 0) * f[1] - (c.os || 0) * f[0];
  return Math.max(-3.6, Math.min(3.6, now + side));
}
/** The expressway: at most a few impatient drivers, on the player's side of the road. `rush` is how long it still lasts. */
export function impatient(cars, dt, R, most = 2) {
  let n = 0;
  for (const c of cars) if (c.rush > 0) n++;
  for (const c of cars) {
    if (c.rush > 0) {
      c.cool = Math.min(c.cool ?? 0, 1.6);
      if ((c.rush -= dt) <= 0) {
        c.rush = 0;
        c.rested = CALM + R() * 60;
        c.vd = c.usual;
      }
      continue;
    }
    if (c.rested > 0) {
      c.rested -= dt;
      continue;
    }
    if (n < most && c.dir > 0 && !c.hurt?.dead && !c.stall && !(c.T?.wd > 2.3) && R() < 0.0016 * dt) {
      n++;
      c.usual = c.vd;
      c.vd *= 1.34;
      c.rush = 13 + R() * 15;
    }
  }
}
