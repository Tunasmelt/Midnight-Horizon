// A friend's car: hears where it was a moment ago, shows it a little in the past and always in motion. Pure numbers.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  angle = a => Math.atan2(Math.sin(a), Math.cos(a)),
  LIMIT = [
    [-500, 1800],
    [-500, 1800],
    [-1e4, 1e4],
    [-40, 90],
    [-30, 60],
    [-2, 2],
  ];
const r = (v, k = 1000) => Math.round(v * k) / k;
/** What a player tells the others about their own car. */
export const pack = o => [
  'p',
  Math.round(o.t),
  r(o.x),
  r(o.s),
  r(o.yaw, 1e4),
  r(o.v, 100),
  r(o.y || 0),
  r(o.tip || 0),
  (o.brake ? 1 : 0) | (o.blink < 0 ? 2 : o.blink > 0 ? 4 : 0),
];
/** Milliseconds between two of those, by how far away the friend is. */
export const pace = far => (far < 160 ? 33 : far < 420 ? 66 : 140);

export class Friend {
  constructor(o) {
    Object.assign(
      this,
      {
        x: 0,
        s: 0,
        yaw: 0,
        v: 0,
        y: 0,
        tip: 0,
        a: 0,
        brake: 0,
        blink: 0,
        hit: 0,
        vx: 0,
        vs: 0,
        dir: 1,
        keep: true,
        friend: true,
        solid: true,
        seed: 0.5,
        list: [],
        late: null,
        gap: 40,
        shake: 12,
        at: -1e9,
        ex: 0,
        es: 0,
        ey: 0,
        hurt: null,
      },
      o,
    );
  }
  get len() {
    return this.T?.ln ?? 4.8;
  }
  get wid() {
    return this.T?.wd ?? 1.85;
  }
  hear(m, now) {
    if (!Array.isArray(m) || m.length !== 9 || m[0] !== 'p' || !m.slice(1).every(Number.isFinite)) return false;
    const L = this.list,
      last = L.at(-1),
      p = { t: m[1], v: LIMIT.map(([a, b], i) => clamp(m[i + 2], a, b)), f: m[8] };
    // The two clocks differ by a fixed amount: the quickest message so far tells it best. It may creep up, so a slower network is followed.
    const off = now - p.t;
    this.late = this.late === null || Math.abs(off - this.late) > 5000 ? off : Math.min(off, this.late + (off - this.late > 400 ? 15 : 0.25)); // far off: a clock was set, catch up soon
    // How unevenly they arrive decides how far in the past the car is shown.
    this.shake += (Math.min(250, off - this.late) - this.shake) * (off - this.late > this.shake ? 0.2 : 0.015);
    this.at = now;
    if (last && p.t <= last.t) {
      if (last.t - p.t > 3000) L.length = 0;
      else {
        const i = L.findIndex(q => q.t >= p.t);
        if (i > 0 && L[i].t > p.t) L.splice(i, 0, p);
        return true;
      }
    }
    if (last && L.length) this.gap += (clamp(p.t - last.t, 20, 250) - this.gap) * 0.1;
    L.push(p);
    if (L.length > 40) L.shift();
    return true;
  }
  /** Moves the car to where it should be drawn now. */
  step(dt, now) {
    const L = this.list;
    if (!L.length) return;
    const need = clamp(this.gap * 1.3 + this.shake * 1.5 + 18, 70, 320);
    this.wait = this.wait === undefined ? need : this.wait + clamp(need - this.wait, -dt * 60, dt * 120);
    const t = now - this.late - this.wait;
    while (L.length > 2 && L[1].t <= t) L.shift();
    const a = L[0],
      b = L[1];
    let q,
      jump = false;
    if (b && t >= a.t && t <= b.t) {
      const k = (t - a.t) / (b.t - a.t),
        far = Math.hypot(b.v[0] - a.v[0], b.v[1] - a.v[1]);
      jump = far > 6 + (b.t - a.t) * 0.06;
      q = jump ? (k < 0.5 ? a : b).v.slice() : this.curve(a, b, k);
      this.a = (b.v[3] - a.v[3]) / Math.max(0.02, (b.t - a.t) / 1000);
    } else {
      const from = t > a.t && b ? b : a;
      q = from.v.slice();
      if (t > from.t) this.ahead(q, from, t, b && a !== from ? a : null);
    }
    // Whatever a new message corrects is taken up over a moment, not at once.
    const n = this.near;
    if (n && !jump) {
      const x = n[0] - q[0],
        s = n[1] - q[1],
        y = angle(n[2] - q[2]),
        d = Math.hypot(x, s);
      if (d < 6 && (d > 0.04 || Math.abs(y) > 0.01)) {
        this.ex = x;
        this.es = s;
        this.ey = y;
      } else if (d >= 6) this.ex = this.es = this.ey = 0;
    } else this.ex = this.es = this.ey = 0;
    const m = Math.exp(-dt * 9);
    this.ex *= m;
    this.es *= m;
    this.ey *= m;
    this.x = q[0] + this.ex;
    this.s = q[1] + this.es;
    this.yaw = q[2] + this.ey;
    [this.v, this.y, this.tip] = q.slice(3);
    // Where it would be next time if nothing changes: the difference to that is what gets corrected.
    this.near = jump ? null : [this.x + Math.sin(q[2]) * q[3] * dt, this.s + Math.cos(q[2]) * q[3] * dt, this.yaw];
    const f = (t > (b?.t ?? 1e18) ? b : a).f;
    this.brake = f & 1;
    this.blink = f & 2 ? -1 : f & 4 ? 1 : 0;
    this.hit = 0;
  }
  /** Between two messages the car follows a curve that leaves and arrives in the direction it was driving, not a straight line. */
  curve(a, b, k) {
    const T = (b.t - a.t) / 1000,
      q = a.v.map((v, i) => (i === 2 ? v + angle(b.v[2] - v) * k : v + (b.v[i] - v) * k)),
      k2 = k * k,
      k3 = k2 * k,
      h = [2 * k3 - 3 * k2 + 1, k3 - 2 * k2 + k, 3 * k2 - 2 * k3, k3 - k2];
    [Math.sin, Math.cos].forEach((f, i) => {
      const va = f(a.v[2]) * a.v[3] * T,
        vb = f(b.v[2]) * b.v[3] * T,
        way = b.v[i] - a.v[i];
      if (Math.abs(va - way) + Math.abs(vb - way) < 1.2 + Math.abs(way) * 0.8) q[i] = h[0] * a.v[i] + h[1] * va + h[2] * b.v[i] + h[3] * vb;
    });
    return q;
  }
  /** Nothing newer has come: roll on along the same bend for a third of a second, then stand. */
  ahead(q, from, t, before) {
    const e = Math.min(0.34, (t - from.t) / 1000),
      turn = before ? clamp(angle(from.v[2] - before.v[2]) / Math.max(0.02, (from.t - before.t) / 1000), -1.6, 1.6) : 0,
      mid = from.v[2] + (turn * e) / 2;
    q[0] = from.v[0] + Math.sin(mid) * from.v[3] * e;
    q[1] = from.v[1] + Math.cos(mid) * from.v[3] * e;
    q[2] = from.v[2] + turn * e;
    if (t - from.t > 1000) q[3] = 0;
  }
}
