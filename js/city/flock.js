// Birds on the ground: they peck and hop, go up together when something comes too close, circle, and settle somewhere else. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export class Flock {
  /** R: random numbers. foot: how high the ground is. */
  constructor(R, foot = () => 0) {
    this.R = R;
    this.foot = foot;
    this.list = [];
    this.up = 0;
    this.scare = 11;
    this.x = this.s = 0;
  }
  land(x, s, n = 12) {
    const R = this.R;
    this.x = x;
    this.s = s;
    this.up = 0;
    this.list = Array.from({ length: n }, () => {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 3.4,
        b = {
          dx: Math.cos(a) * r,
          ds: Math.sin(a) * r,
          y: 0,
          yaw: R() * 6.283,
          t: R() * 6,
          hop: 0,
          peck: R(),
          pace: 0.8 + R() * 0.5,
          far: 1 + R() * 2.4,
          flap: R(),
        };
      b.x = x + b.dx;
      b.s = s + b.ds;
      return b;
    });
    return this;
  }
  /** movers: { x, s, v } of whatever could scare them. */
  step(dt, movers) {
    if (!this.list.length) return;
    const R = this.R;
    if (!this.up && movers.some(m => Math.abs(m.v ?? 1) > 1.5 && Math.hypot(m.x - this.x, m.s - this.s) < this.scare)) {
      const m = movers.find(q => Math.hypot(q.x - this.x, q.s - this.s) < this.scare),
        a = Math.atan2(this.x - m.x, this.s - m.s) + (R() - 0.5),
        d = 22 + R() * 16;
      this.up = 0.001;
      this.from = [this.x, this.s];
      this.to = this.next?.(this.x, this.s) || [this.x + Math.sin(a) * d, this.s + Math.cos(a) * d];
      this.long = 9 + R() * 5;
    }
    if (this.up) {
      this.up += dt;
      for (const b of this.list) {
        const v = clamp((this.up - b.far * 0.12) / (this.long - b.far * 0.24)),
          e = v * v * (3 - 2 * v),
          a = this.up * b.pace * 1.1 + b.t,
          out = Math.sin(v * Math.PI),
          x = this.from[0] + (this.to[0] - this.from[0]) * e + b.dx * (1 + out) + Math.cos(a) * out * 5 * b.far,
          s = this.from[1] + (this.to[1] - this.from[1]) * e + b.ds * (1 + out) + Math.sin(a) * out * 5 * b.far;
        if (Math.hypot(x - b.x, s - b.s) > 0.001) b.yaw = Math.atan2(x - b.x, s - b.s);
        b.x = x;
        b.s = s;
        const h = this.foot(x, s);
        b.y = h + Math.min(1, out * 1.6) * (3 + b.far * 2.6) * (v > 0 && v < 1 ? 1 : 0);
        b.flap += dt * (v > 0 && v < 1 ? 7 * b.pace : 0);
        b.fly = v > 0 && v < 1;
      }
      if (this.up > this.long + 1) {
        this.up = 0;
        [this.x, this.s] = this.to;
        for (const b of this.list) {
          b.fly = false;
          b.y = this.foot(b.x, b.s);
          b.dx = b.x - this.x;
          b.ds = b.s - this.s;
        }
      }
      return;
    }
    for (const b of this.list) {
      b.t += dt;
      b.fly = false;
      if (b.hop > 0) {
        b.hop -= dt;
        b.x += Math.sin(b.yaw) * dt * 0.5;
        b.s += Math.cos(b.yaw) * dt * 0.5;
      } else if (R() < dt * 0.7) {
        const home = Math.hypot(b.x - this.x, b.s - this.s) > 4;
        b.yaw = home ? Math.atan2(this.x - b.x, this.s - b.s) : b.yaw + (R() - 0.5) * 2.4;
        b.hop = 0.3 + R() * 0.5;
      }
      b.peck = Math.sin(b.t * 5 * b.pace) > 0.3 && b.hop <= 0 ? 1 : 0;
      b.y = this.foot(b.x, b.s);
    }
  }
}
