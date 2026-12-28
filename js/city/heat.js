// The police as one force: how badly they want the player, who of them does what, and where they look once he is out of sight. Pure numbers.
import { BLOCK, N, open } from './map.js';
import { HILLS, onHills } from './hills.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Points for what the player does. A heat level is a whole point, five at most. */
export const PRICE = { thing: 0.12, car: 0.3, person: 0.6, wreck: 0.75, police: 0.7 };
export const MOST = 5;
/** For each level: how many cars come after the player, how many more are sent out, and how fast they drive. */
export const LEVELS = [
  { after: 0, extra: 0, skill: 0.5 },
  { after: 1, extra: 0, skill: 1.1 },
  { after: 2, extra: 0, skill: 1.16 },
  { after: 3, extra: 1, skill: 1.2 },
  { after: 4, extra: 2, skill: 1.25 },
  { after: 6, extra: 3, skill: 1.3 },
];
/** Within this many metres a car sees the player along a street, and across the houses only close by. */
const SIGHT = 160,
  CLOSE = 42;
/** For this long they guess where he went from the way he was going. */
const GUESS = 4;
/** Seconds without a sight of the player before the heat falls, and how much of it goes in a second. */
const COLD = 5,
  FALL = 0.16;
const DUTY = ['chase', 'ahead', 'left', 'right', 'block', 'chase'];

export class Force {
  constructor() {
    this.calm();
  }
  calm() {
    this.heat = 0;
    this.dark = 0;
    this.seen = false;
    this.last = null;
  }
  get level() {
    return this.heat > 0 ? clamp(Math.floor(this.heat), 1, MOST) : 0;
  }
  /** The player did something. Only what the police see, or a chase that is on already, counts. */
  add(what, known) {
    const k = PRICE[what] || 0;
    if (!(k > 0) || (!known && !(this.heat > 0))) return this.heat;
    this.heat = clamp(Math.max(this.heat, 1 - k) + k, 0, MOST + 0.9);
    return this.heat;
  }
  /** Can a car at c see the player? */
  static sees(c, me) {
    const dx = Math.abs(me.x - c.x),
      ds = Math.abs(me.s - c.s),
      d = Math.hypot(dx, ds);
    // An alley or a roof hides whoever is not right in front of them.
    if (me.cover && d > (me.cover === 'alley' ? 24 : 15)) return false;
    if (onHills(me.x) && onHills(c.x)) return !c.hurt?.dead && d < SIGHT * 0.7;
    return !c.hurt?.dead && (d < CLOSE || (d < SIGHT && Math.min(dx, ds) < 11));
  }
  /**
   * Once a step while somebody is after the player. cars: the police cars. Every car that belongs to the chase gets an order:
   * { role, x, s, hold }: chase him, wait ahead of him, come down the next street on the left or right, or block the road; or search.
   */
  step(dt, me, cars) {
    const able = cars.filter(c => !c.hurt?.dead);
    if (!this.heat) {
      for (const c of cars) c.order = null;
      return this;
    }
    this.seen = !!me.spotted || able.some(c => c.after && Force.sees(c, me));
    if (this.seen || !this.last) {
      this.dark = 0;
      this.last = { x: me.x, s: me.s, yaw: me.yaw, v: me.v };
    } else {
      this.dark += dt;
      if (this.dark < GUESS) {
        const { yaw, v } = this.last;
        this.last.x = clamp(this.last.x + Math.sin(yaw) * v * dt, onHills(this.last.x) ? HILLS.x0 : 0, N * BLOCK);
        this.last.s = clamp(this.last.s + Math.cos(yaw) * v * dt, 0, N * BLOCK);
      }
      // Whoever waits in a hiding place is forgotten sooner than somebody who drives about.
      const hid = me.cover && Math.abs(me.v) < 3;
      if (this.dark > (hid ? 2 : COLD)) this.heat = Math.max(0, this.heat - FALL * (hid ? 3 : 1) * dt);
      if (this.heat < 1) this.heat = 0;
    }
    if (!this.heat) return this.step(dt, me, cars);
    const at = this.last,
      L = LEVELS[this.level],
      near = [...able].sort((a, b) => Math.hypot(a.x - at.x, a.s - at.s) - Math.hypot(b.x - at.x, b.s - at.s)),
      team = near.slice(0, L.after);
    for (const c of cars) if (!team.includes(c)) c.order = null;
    // Which way he goes along the streets, and the junctions in front of him.
    const north = Math.abs(Math.cos(at.yaw)) >= Math.abs(Math.sin(at.yaw)),
      way = Math.sign((north ? Math.cos(at.yaw) : Math.sin(at.yaw)) * (at.v < -1 ? -1 : 1)) || 1,
      lane = Math.round((north ? at.x : at.s) / BLOCK),
      next = Math.floor(((north ? at.s : at.x) * way) / BLOCK) * way + way,
      spot = (side, on) => {
        const a = clamp(lane + side, 0, N),
          b = clamp(next + on * way, 0, N),
          [i, j] = north ? [a, b] : [b, a];
        return open(i, j, true) || open(i, j, false) ? { x: i * BLOCK, s: j * BLOCK } : { x: at.x, s: at.s };
      };
    // Each keeps its duty as long as it can, so they do not swap places all the time.
    const free = DUTY.slice(0, team.length);
    for (const c of team) {
      const k = free.indexOf(c.duty);
      if (k >= 0) free.splice(k, 1);
      else c.duty = null;
    }
    if (team.length && !team.some(c => c.duty === 'chase')) {
      if (team[0].duty) free.push(team[0].duty);
      team[0].duty = 'chase';
      free.splice(free.indexOf('chase'), 1);
    }
    team.forEach((c, n) => {
      c.duty ??= free.shift() || 'chase';
      c.after = c.lights = true;
      c.skill = L.skill;
      c.lost = 0;
      if (onHills(at.x)) {
        c.order = { role: 'chase', x: at.x, s: at.s };
        return;
      }
      if (!this.seen && this.dark > GUESS) {
        // Out of sight: they spread out over the streets around the place where he was last seen.
        const a = n * 2.4 + Math.floor(this.dark / 7) * 1.3,
          r = Math.min(2, 0.6 + this.dark / 12) * BLOCK;
        const i = clamp(Math.round((at.x + Math.sin(a) * r) / BLOCK), 0, N),
          j = clamp(Math.round((at.s + Math.cos(a) * r) / BLOCK), 0, N);
        c.order = { role: 'search', x: i * BLOCK, s: j * BLOCK };
        return;
      }
      const role = c.duty,
        to =
          role === 'ahead'
            ? spot(0, 0)
            : role === 'block'
              ? spot(0, 1)
              : role === 'left'
                ? spot(-way * (north ? 1 : -1), 0)
                : role === 'right'
                  ? spot(way * (north ? 1 : -1), 0)
                  : at;
      c.order = { role, x: to.x, s: to.s, hold: role === 'block' || (role === 'ahead' && this.level > 2), yaw: north ? Math.PI / 2 : 0 };
    });
    return this;
  }
}
