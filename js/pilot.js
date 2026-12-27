// The self-driver: keeps a lane, passes politely, brakes when it must. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/**
 * p: the player car { s, lat, v, len, blink }; its indicator is set here. a: { lane, cd }, what the self-driver remembers.
 * cars: traffic { s, x, v, dir, T }. top: how fast it likes to go. lanes: how many there are. laneX: the middle of a lane.
 */
export function pilot(p, a, cars, { top, lanes, laneX }) {
  let gap = 1e9,
    ahead = 99;
  for (const c of cars) {
    if (c.dir < 0) continue;
    const d = c.s - p.s - (c.T.ln + p.len) / 2;
    if (d > -3 && d < gap && Math.abs(c.x - p.lat) < 2.3) {
      gap = d;
      ahead = c.v;
    }
  }
  const clear = l => l >= 0 && l < lanes && cars.every(c => c.dir < 0 || Math.abs(c.x - laneX(l)) > 2.7 || c.s - p.s > 42 || p.s - c.s > 24);
  a.cd = (a.cd || 0) - 1 / 120;
  if (gap < 45 && ahead < p.v + 0.5 && a.cd < 0) {
    const to = [a.lane - 1, a.lane + 1].find(clear);
    if (to !== undefined) {
      a.lane = to;
      a.cd = 5;
    }
  }
  // The indicator follows from where the car is going, so it cannot point the wrong way.
  const dx = laneX(a.lane) - p.lat;
  p.blink = Math.abs(dx) < 0.4 ? 0 : Math.abs(dx) > 1 ? Math.sign(dx) : p.blink;
  const want = Math.min(top, gap < 60 ? ahead + (gap - 14) * 0.18 : 99);
  return {
    thr: clamp((want - p.v) * 0.35),
    brk: clamp((p.v - want - 1.2) * 0.22),
    steer: 0,
    aim: clamp((dx * 0.75) / Math.max(p.v, 5), -0.075, 0.075),
    hand: false,
  };
}
