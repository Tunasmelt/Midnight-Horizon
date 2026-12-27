// The referee. In a room every player's own game says when it passed a gate and when it finished, so each game checks what the others say against where it has seen them drive.
// It only calls a foul on strong evidence: a bad connection must never cost an honest friend a race. Pure numbers.
/** No car here goes faster, in metres a second. */
export const FASTEST = 115;
const SEEN = 45,
  HOLE = 1300,
  KEEP = 9000,
  STRIKES = 4,
  MINUTE = 60000;
const near = (a, b, g) => {
  const dx = b.x - a.x,
    ds = b.s - a.s,
    L = dx * dx + ds * ds,
    k = L ? Math.min(1, Math.max(0, ((g.x - a.x) * dx + (g.s - a.s) * ds) / L)) : 0;
  return Math.hypot(a.x + dx * k - g.x, a.s + ds * k - g.s);
};
/** The shortest time a course can take, in seconds. from: where the race starts. */
export const shortest = (gates, laps, from) => {
  let d = 0,
    at = from;
  for (let l = 0; l < laps; l++)
    for (const g of gates) {
      d += Math.max(0, Math.hypot(g.x - at.x, g.s - at.s) - 2 * 13);
      at = g;
    }
  return d / FASTEST;
};

export class Judge {
  constructor() {
    this.trail = [];
    this.strikes = [];
    this.cool = 0;
    this.clock = null;
  }
  /** Where the friend says to be. sent: their clock, now: this one, both in milliseconds. */
  see(x, s, sent, now) {
    const L = this.trail,
      a = L.at(-1);
    if (a && sent <= a.sent) return;
    const p = { x, s, sent, now };
    if (a) {
      // Too far for any car. Being put back on the road is a short hop, and one in a while is fine.
      const d = Math.hypot(x - a.x, s - a.s),
        dt = Math.max(sent - a.sent, 1) / 1000;
      if (d > FASTEST * dt + 60 && now > this.cool) {
        this.strike(now);
        this.cool = now + 1500;
      }
    }
    // A clock that runs ahead of real time moves its car faster than it should.
    const C = this.clock;
    if (!C || now - C.now > 20000 || sent < C.sent) this.clock = { sent, now };
    else if (now - C.now > 8000) {
      if ((sent - C.sent) / (now - C.now) > 1.12) this.strike(now);
      this.clock = { sent, now };
    }
    L.push(p);
    while (L.length > 2 && now - L[0].now > KEEP) L.shift();
  }
  /** Old strikes are forgotten: every new race puts all cars somewhere else, and that must not add up. */
  strike(now) {
    this.strikes = this.strikes.filter(t => now - t < MINUTE);
    this.strikes.push(now);
  }
  /** Driving that no car can do, again and again within a minute. */
  get foul() {
    const last = this.trail.at(-1)?.now ?? 0;
    return this.strikes.filter(t => last - t < MINUTE).length >= STRIKES;
  }
  /** Did this friend come past here just now? null: not seen well enough to say. */
  passed(g, now, back = 5000) {
    const L = this.trail.filter(p => now - p.now < back);
    if (L.length < 6 || now - L.at(-1).now > HOLE || now - L[0].now < back * 0.6) return null;
    let best = 1e9;
    for (let i = 1; i < L.length; i++) {
      if (L[i].now - L[i - 1].now > HOLE) return null;
      best = Math.min(best, near(L[i - 1], L[i], g));
    }
    return best < SEEN;
  }
}
/** May this gate count? race: js/city/race.js; judge: this friend's; d: { gate, n }. */
export function gateHolds(race, judge, id, d, now) {
  const g = race?.gates[d.gate];
  if (!g || !judge) return true;
  if (d.n <= race.count(id)) return true;
  return judge.passed(g, now) !== false && !judge.foul;
}
/** May this finish count? Says why not, or nothing. */
export function finishFault(race, judge, id, at, now, start) {
  if (!race?.gates.length) return '';
  if (judge?.foul) return 'drove faster than any car can';
  const laps = Math.round(race.goal / race.gates.length);
  if (race.kind !== 'checkpoint' && start && at < shortest(race.gates, laps, start)) return 'was there sooner than any car can be';
  if (race.going && race.time > 0 && Math.abs(at - race.time) > 20) return 'has a clock that is wrong';
  if (race.count(id) < race.goal - 1 && judge?.passed(race.gates.at(-1), now) === false) return 'left out gates';
  return '';
}
