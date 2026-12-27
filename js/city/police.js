// The police: they cruise round, come after somebody who breaks things in front of them, and give up when they lose sight of the car. Pure numbers.
import { tumble } from './wreck.js';
import { Rival } from './rival.js';
import { BLOCK, N, rng, ground, open } from './map.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), angle = a => Math.atan2(Math.sin(a), Math.cos(a));
/** How near a patrol car has to be to notice, how far away the car is lost, and for how long they keep looking. */
export const SEE = 80, LOSE = 150, LOOK = 7, CALM = 12, FAST = 31;

export class Cop extends Rival {
  constructor({ id, T, at, seed = 1 }) { super({ id, name: 'Police', T, col: [.75, .75, .74], skill: .5, at }); this.police = true; this.after = false; this.lost = 0; this.rest = 0; this.R = rng(seed); }
  /** What this car sees. bad: the player has just broken something. True when the chase begins, false when it ends, else null. */
  watch(dt, me, bad) {
    if (this.hurt?.dead) { const was = this.after; this.after = this.lights = false; return was ? false : null; }
    const d = Math.hypot(me.x - this.x, me.s - this.s); this.rest = Math.max(0, this.rest - dt);
    if (!this.after) {
      if (!this.rest && (bad && d < SEE || Math.abs(me.v) > FAST && d < SEE / 2)) { this.after = this.lights = true; this.lost = 0; this.goal = null; this.skill = 1.16; return true; }
      return null;
    }
    this.lost = d > LOSE ? this.lost + dt : Math.max(0, this.lost - dt * 2);
    // Whoever stops is left alone after a moment.
    this.stood = Math.abs(me.v) < 1.5 && d < 14 ? (this.stood || 0) + dt : 0;
    if (this.lost > LOOK || this.stood > 4) { this.stood = 0; this.after = this.lights = false; this.rest = CALM; this.goal = null; this.skill = .5; this.path = []; return false; }
    return null;
  }
  drive(dt, me, cars) {
    if (this.hurt?.dead) { this.step(dt, null, cars, false); return; }
    if (!this.after) { // round the blocks, no hurry
      if (!this.beat || Math.hypot(this.beat.x - this.x, this.beat.s - this.s) < 22) for (let k = 0; k < 30; k++) { const i = Math.floor(this.R() * (N + 1)), j = Math.floor(this.R() * (N + 1)); if (open(i, j, true) || open(i, j, false)) { this.beat = { x: i * BLOCK, s: j * BLOCK }; break; } }
      this.step(dt, this.beat, cars, true); return;
    }
    const lead = clamp(Math.hypot(me.x - this.x, me.s - this.s) / 30, 0, .8), tx = me.x + Math.sin(me.yaw) * me.v * lead, ts = me.s + Math.cos(me.yaw) * me.v * lead, dx = tx - this.x, ds = ts - this.s, d = Math.hypot(me.x - this.x, me.s - this.s);
    const same = Math.abs(me.x - this.x) < 9 || Math.abs(me.s - this.s) < 9;
    if (d < 45 && (same || d < 24) && this.hit <= 0) { // straight at it
      if (this.up !== undefined) tumble(this, dt);
      this.stuck = 0; this.goal = null; const turn = angle(Math.atan2(dx, ds) - this.yaw), want = Math.abs(turn) > 1 ? 8 : clamp(Math.abs(me.v) + 5 + d * .25, 7, 33), a = clamp((want - this.v) * 2, -9, 6);
      this.a = a; this.v = Math.max(0, this.v + a * dt); this.brake = a < -1.5 ? 1 : 0; this.yaw += clamp(turn * 3, -1.9, 1.9) * dt; this.move(dt); this.y = Math.max(0, ground(this.x, this.s)); return;
    }
    if (!this.aim || Math.hypot(this.aim.x - me.x, this.aim.s - me.s) > 30) this.aim = { x: me.x, s: me.s };
    this.step(dt, this.aim, cars, true);
  }
}
