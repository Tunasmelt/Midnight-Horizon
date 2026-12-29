// The police: they cruise round, come after somebody who breaks things in front of them, and give up when they lose sight of the car. Pure numbers.
import { tumble } from './wreck.js';
import { Rival } from './rival.js';
import { BLOCK, N, rng, ground, open } from './map.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  angle = a => Math.atan2(Math.sin(a), Math.cos(a));
/** How near a patrol car has to be to notice, how far away the car is lost, and for how long they keep looking. */
export const SEE = 80,
  LOSE = 150,
  LOOK = 7,
  CALM = 12,
  FAST = 31;

/** Drives straight at somebody near by. True while it is close enough for that. */
export function ram(c, dt, me, far = 45) {
  const d = Math.hypot(me.x - c.x, me.s - c.s),
    same = Math.abs(me.x - c.x) < 9 || Math.abs(me.s - c.s) < 9;
  if (!(d < far && (same || d < 24) && c.hit <= 0)) return false;
  const lead = clamp(d / 30, 0, 0.8),
    dx = me.x + Math.sin(me.yaw) * me.v * lead - c.x,
    ds = me.s + Math.cos(me.yaw) * me.v * lead - c.s;
  if (c.up !== undefined) tumble(c, dt);
  c.stuck = 0;
  c.goal = null;
  const turn = angle(Math.atan2(dx, ds) - c.yaw),
    want = Math.abs(turn) > 1 ? 8 : clamp(Math.abs(me.v) + 5 + d * 0.25, 7, 33),
    a = clamp((want - c.v) * 2, -9, 6);
  c.a = a;
  c.v = Math.max(0, c.v + a * dt);
  c.brake = a < -1.5 ? 1 : 0;
  c.yaw += clamp(turn * 3, -1.9, 1.9) * dt;
  c.move(dt);
  c.y = Math.max(0, ground(c.x, c.s));
  return true;
}

/** One of the two sides in Cops and Robbers, driven by the game. */
export class Raider extends Rival {
  /** goal: where to; prey: somebody to ram on the way, or null; hold: stop short of the goal and wait there. */
  drive(dt, goal, prey, cars, going, hold = 0) {
    if (this.hurt?.dead) {
      this.step(dt, null, cars, going);
      return;
    }
    if (going && prey && ram(this, dt, prey)) return;
    const to = prey || goal;
    if (!to || (hold && Math.hypot(to.x - this.x, to.s - this.s) < hold)) {
      this.step(dt, null, cars, false);
      this.stuck = 0;
      return;
    }
    // Gold often lies between two junctions: the last bit goes straight to it.
    if (going && !prey && !hold && ram(this, dt, { x: to.x, s: to.s, yaw: 0, v: 0 }, 64)) return;
    if (!this.aim || Math.hypot(this.aim.x - to.x, this.aim.s - to.s) > 24) this.aim = { x: to.x, s: to.s };
    this.step(dt, this.aim, cars, going);
  }
}

export class Cop extends Rival {
  constructor({ id, T, at, seed = 1 }) {
    super({ id, name: 'Police', T, col: [0.75, 0.75, 0.74], skill: 0.5, at });
    this.police = true;
    this.after = false;
    this.lost = 0;
    this.rest = 0;
    this.R = rng(seed);
  }
  /** What this car sees. bad: the player has just broken something. True when the chase begins, false when it ends, else null. */
  watch(dt, me, bad) {
    if (this.hurt?.dead) {
      const was = this.after;
      this.after = this.lights = false;
      return was ? false : null;
    }
    const d = Math.hypot(me.x - this.x, me.s - this.s);
    this.rest = Math.max(0, this.rest - dt);
    if (!this.after) {
      if (!this.rest && ((bad && d < SEE) || (Math.abs(me.v) > FAST && d < SEE / 2))) {
        this.after = this.lights = true;
        this.lost = 0;
        this.goal = null;
        this.skill = 1.16;
        return true;
      }
      return null;
    }
    this.lost = d > LOSE ? this.lost + dt : Math.max(0, this.lost - dt * 2);
    // Whoever stops is left alone after a moment.
    this.stood = Math.abs(me.v) < 1.5 && d < 14 ? (this.stood || 0) + dt : 0;
    if (this.lost > LOOK || this.stood > (me.nerve || 4)) {
      // 'lost': out of its sight; 'stood': he has stopped and waits for them.
      this.why = this.lost > LOOK ? 'lost' : 'stood';
      this.stood = 0;
      this.after = this.lights = false;
      this.rest = CALM;
      this.goal = null;
      this.skill = 0.5;
      this.path = [];
      return false;
    }
    return null;
  }
  /** Along the streets to a place that may move. */
  follow(dt, to, cars) {
    if (!this.aim || Math.hypot(this.aim.x - to.x, this.aim.s - to.s) > 24) this.aim = { x: to.x, s: to.s };
    this.step(dt, this.aim, cars, true);
  }
  drive(dt, me, cars) {
    if (this.hurt?.dead) {
      this.step(dt, null, cars, false);
      return;
    }
    if (!this.after) {
      // round the blocks, no hurry
      if (!this.beat || Math.hypot(this.beat.x - this.x, this.beat.s - this.s) < 22)
        for (let k = 0; k < 30; k++) {
          const i = Math.floor(this.R() * (N + 1)),
            j = Math.floor(this.R() * (N + 1));
          if (open(i, j, true) || open(i, j, false)) {
            this.beat = { x: i * BLOCK, s: j * BLOCK };
            break;
          }
        }
      this.step(dt, this.beat, cars, true);
      return;
    }
    const o = this.order,
      d = Math.hypot(me.x - this.x, me.s - this.s);
    if (o) {
      const f = [Math.sin(me.yaw), Math.cos(me.yaw)],
        // Next to him: one on each side, one in front, the rest behind.
        side = { left: -3.1, right: 3.1 }[o.role] || 0,
        on = o.role === 'ahead' ? 7 : side ? 2.5 : 0;
      if (o.role === 'search') {
        this.follow(dt, o, cars);
        return;
      }
      if (o.role === 'chase' || d < 34) {
        if (ram(this, dt, { ...me, x: me.x + f[1] * side + f[0] * on, s: me.s - f[0] * side + f[1] * on }, o.role === 'chase' ? 60 : 45)) return;
      } else if (o.hold && Math.hypot(o.x - this.x, o.s - this.s) < 13 && d > 20) {
        // A road block: across the street, and wait.
        this.v = Math.max(0, this.v - 9 * dt);
        this.brake = 1;
        this.stuck = 0;
        const turn = angle(o.yaw - this.yaw),
          t = Math.abs(turn) > Math.PI / 2 ? angle(turn - Math.PI) : turn;
        this.yaw += clamp(t * 3, -1.6, 1.6) * dt * clamp(this.v / 3, 0.25, 1);
        this.move(dt);
        return;
      }
      this.follow(dt, o.role === 'chase' ? me : o, cars);
      return;
    }
    if (ram(this, dt, me)) return;
    if (!this.aim || Math.hypot(this.aim.x - me.x, this.aim.s - me.s) > 30) this.aim = { x: me.x, s: me.s };
    this.step(dt, this.aim, cars, true);
  }
}
