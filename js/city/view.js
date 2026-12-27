// What needs drawing now, and work that can wait its turn. Pure numbers.
const NEAR = 13,
  WIDER = 0.16;
/** Is somebody at x, z worth drawing? eye: { x, z, yaw, half, down }: where the camera is, its angle to the east of north, half its field across, and how far it looks down. Whoever is close stays, because a shadow may reach into the picture. */
export function inPicture(eye, x, z, r = 0) {
  if (!(Number.isFinite(eye.yaw) && Number.isFinite(eye.half)) || Math.abs(eye.down || 0) > 0.9) return true;
  const dx = x - eye.x,
    dz = z - eye.z,
    d2 = dx * dx + dz * dz,
    near = NEAR + r;
  if (d2 < near * near) return true;
  const half = Math.min(3.1, eye.half + WIDER + Math.abs(eye.down || 0) * 0.5);
  if (half > 3) return true;
  // Compared as a cosine: no angles have to be worked out.
  return dx * Math.sin(eye.yaw) - dz * Math.cos(eye.yaw) + r > Math.cos(half) * Math.sqrt(d2);
}
const EVERY = 3,
  SEEN = 0.035;
/** Says when the light on paint has to be worked out again. now in seconds; values: numbers that stand for the light. */
export class LightClock {
  due(now, values, jump = false) {
    const same = !!this.was && this.was.length === values.length,
      off = same ? Math.max(...values.map((v, i) => Math.abs(v - this.was[i]) / Math.max(0.5, Math.abs(this.was[i])))) : 1;
    if (same && (jump ? off === 0 : off < SEEN || now - this.at < EVERY)) return false;
    this.was = [...values];
    this.at = now;
    return true;
  }
}
/** Work in portions, one for each picture. */
export class Portions {
  constructor() {
    this.jobs = new Map();
  }
  /** jobs: [name, what to do]. A name that is still waiting keeps its place and does the newer work. at once: everything now. */
  start(jobs, atOnce = false) {
    if (atOnce) {
      this.jobs.clear();
      for (const [, f] of jobs) f();
      return;
    }
    for (const [k, f] of jobs) this.jobs.set(k, f);
  }
  step(n = 1) {
    for (const [k, f] of this.jobs) {
      this.jobs.delete(k);
      f();
      if (--n <= 0) return;
    }
  }
  get busy() {
    return this.jobs.size > 0;
  }
}
