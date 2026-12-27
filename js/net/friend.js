// A friend's car: hears where it was a moment ago, shows it a little in the past and always in motion. Pure numbers.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), angle = a => Math.atan2(Math.sin(a), Math.cos(a)), LIMIT = [[-500, 1800], [-500, 1800], [-1e4, 1e4], [-40, 90], [-30, 60], [-2, 2]];
const r = (v, k = 1000) => Math.round(v * k) / k;
/** What a player tells the others about their own car. */
export const pack = o => ['p', Math.round(o.t), r(o.x), r(o.s), r(o.yaw, 1e4), r(o.v, 100), r(o.y || 0), r(o.tip || 0), (o.brake ? 1 : 0) | (o.blink < 0 ? 2 : o.blink > 0 ? 4 : 0)];

export class Friend {
  constructor(o) { Object.assign(this, { x: 0, s: 0, yaw: 0, v: 0, y: 0, tip: 0, a: 0, brake: 0, blink: 0, hit: 0, vx: 0, vs: 0, dir: 1, keep: true, friend: true, solid: true, seed: .5, list: [], late: null, gap: 66, at: -1e9 }, o); }
  get len() { return this.T?.ln ?? 4.8; } get wid() { return this.T?.wd ?? 1.85; }
  hear(m, now) {
    if (!Array.isArray(m) || m.length !== 9 || m[0] !== 'p' || !m.slice(1).every(Number.isFinite)) return false;
    const L = this.list, last = L.at(-1), p = { t: m[1], v: LIMIT.map(([a, b], i) => clamp(m[i + 2], a, b)), f: m[8] };
    // The two clocks differ by a fixed amount: the quickest message so far tells it best. It may creep up, so a slower network is followed.
    const off = now - p.t; this.late = this.late === null || Math.abs(off - this.late) > 5000 ? off : Math.min(off, this.late + (off - this.late > 400 ? 15 : .35)); // far off: a clock was set, catch up soon
    this.at = now;
    if (last && p.t <= last.t) { if (last.t - p.t > 3000) L.length = 0; else return true; }
    if (last && L.length) this.gap += (clamp(p.t - last.t, 20, 250) - this.gap) * .1;
    L.push(p); if (L.length > 30) L.shift(); return true;
  }
  /** Moves the car to where it should be drawn now. */
  step(dt, now) {
    const L = this.list; if (!L.length) return; const wait = clamp(this.gap * 1.5 + 45, 90, 300), t = now - this.late - wait;
    while (L.length > 2 && L[1].t <= t) L.shift();
    const a = L[0], b = L[1]; let q;
    if (b && t >= a.t) {
      const k = clamp((t - a.t) / (b.t - a.t), 0, 1), far = Math.hypot(b.v[0] - a.v[0], b.v[1] - a.v[1]), put = far > 6 + (b.t - a.t) * .06;
      q = put ? (k < .5 ? a : b).v.slice() : a.v.map((v, i) => (i === 2 ? v + angle(b.v[2] - v) * k : v + (b.v[i] - v) * k)); if (t > b.t) this.ahead(q, b, t); this.a = (b.v[3] - a.v[3]) / Math.max(.02, (b.t - a.t) / 1000);
    } else { q = a.v.slice(); if (t > a.t) this.ahead(q, a, t); }
    [this.x, this.s, this.yaw, this.v, this.y, this.tip] = q; const f = (t > (b?.t ?? 1e18) ? b : a).f; this.brake = f & 1; this.blink = f & 2 ? -1 : f & 4 ? 1 : 0; this.hit = 0;
  }
  /** Nothing newer has come: roll on for a quarter of a second, then stand. */
  ahead(q, from, t) { const e = Math.min(.25, (t - from.t) / 1000); q[0] = from.v[0] + Math.sin(from.v[2]) * from.v[3] * e; q[1] = from.v[1] + Math.cos(from.v[2]) * from.v[3] * e; if (t - from.t > 1000) q[3] = 0; }
}
export const pace = () => 48;
