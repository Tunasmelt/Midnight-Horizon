// Walking along a ring of cars, and moving round one of them. Numbers only, so it can be tested without graphics.
import { follow } from './motion.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;

export class Carousel {
  constructor(count, index = 0) {
    this.count = count;
    this.turns = index;
    this.place = { at: index, speed: 0 };
  }
  get index() {
    return mod(this.turns, this.count);
  }
  go(d) {
    this.turns += d;
  }
  goTo(i) {
    let d = mod(i - this.index, this.count);
    if (d > this.count / 2) d -= this.count;
    this.go(d);
  }
  jump(i) {
    this.turns = i;
    this.place = { at: i, speed: 0 };
  }
  update(dt) {
    follow(this.place, this.turns, 0.42, dt);
  }
  /** How many places car i stands to the right of the middle, the short way round the ring. */
  offset(i) {
    const d = mod(i - this.place.at, this.count);
    return d > this.count / 2 ? d - this.count : d;
  }
}

/** A camera on a string: it circles the car, keeps out of it, stays above the floor and inside the room. */
export class Orbit {
  constructor({ length, width, height, room }) {
    this.yaw = 0.7;
    this.pitch = 0.2;
    this.near = 0.42;
    this.room = room;
    this.y = { at: 0.7, speed: 0 };
    this.p = { at: 0.2, speed: 0 };
    this.n = { at: 0.42, speed: 0 };
    this.fit({ length, width, height });
  }
  /** The nearest and furthest the camera may come, for this car. */
  fit({ length, width, height }) {
    this.height = height;
    this.closest = Math.hypot(length / 2, width / 2) + 0.55;
    this.furthest = this.room - 0.4;
  }
  drag(dx, dy) {
    this.yaw -= dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.0035, 0.02, 0.62);
  }
  /** Above 1 steps back, below 1 comes closer. */
  zoom(k) {
    this.near = clamp((this.near + 0.25) * k - 0.25, 0, 1);
  }
  look(yaw, pitch, near = this.near) {
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.pitch = pitch;
    this.near = near;
  }
  update(dt) {
    follow(this.y, this.yaw, 0.28, dt);
    follow(this.p, this.pitch, 0.28, dt);
    follow(this.n, this.near, 0.3, dt);
  }
  eye() {
    const d = this.closest + (this.furthest - this.closest) * clamp(this.n.at, 0, 1),
      p = clamp(this.p.at, 0.02, 0.62);
    const flat = Math.max(this.closest, d * Math.cos(p));
    return [Math.sin(this.y.at) * flat, 0.5 + Math.sin(p) * d, Math.cos(this.y.at) * flat];
  }
}
