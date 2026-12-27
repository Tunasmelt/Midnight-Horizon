// NOS: a tank that gives a strong push for a few seconds and fills again. Pure numbers.
/** Seconds of push in a full tank, seconds to fill it, and how much must be back after it has run dry. */
const LASTS = 5,
  FILLS = 14,
  BACK = 0.1;
export const newTank = () => ({ left: 1, dry: false, on: 0 });
/** One step. want: the key is held. Gives the push for stepDrive: 1 or 0. */
export function burn(tank, { want, thr = 0, brk = 0, v = 0, dead = false }, dt) {
  const may = want && !dead && brk < 0.1 && v > -0.1 && (thr > 0.1 || v > 3);
  if (tank.dry && tank.left >= BACK) tank.dry = false;
  if (may && !tank.dry && tank.left > 0) {
    tank.left = Math.max(0, tank.left - dt / LASTS);
    if (!tank.left) tank.dry = true;
    return (tank.on = 1);
  }
  tank.left = Math.min(1, tank.left + dt / FILLS);
  return (tank.on = 0);
}
