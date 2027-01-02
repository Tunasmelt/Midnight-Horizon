// The old cars of The Last Tape as they stand in the street: heard from afar, found by stopping beside them. What they are is in js/tape.js.
import { CLASSICS } from '../classics.js';
import { DULL, HEAR, OLD, loud, nearest, worn } from '../tape.js';
import { toRead } from '../tale.js';
/** How near and how slow one has to be, and for how long, to find an old car. */
const STAND = { r: 7.5, v: 1.6, t: 0.6 };

export class OldCars {
  constructor(town) {
    this.t = town;
    this.car = null;
    this.held = 0;
    this.said = null;
    this.heard = false;
  }
  get tapes() {
    return this.t.g.set?.tapes;
  }
  /** Takes the car off the street and its tape off the radio. */
  clear() {
    const streets = this.t.streets;
    if (this.car && streets) streets.cars = streets.cars.filter(c => c !== this.car);
    this.car = null;
    this.held = 0;
    if (this.heard) this.t.g.audio.tape(null);
    this.heard = false;
  }
  step(dt, me) {
    const near = this.t.work.open && this.tapes && nearest(this.tapes, me.x, me.s);
    if (!near || near.d > HEAR * 3) {
      this.clear();
      return;
    }
    if (this.car?.old !== near.id) {
      this.clear();
      this.said = null;
    }
    this.stand(near.id);
    this.hear(near);
    this.held = near.d < STAND.r && Math.abs(me.v) < STAND.v && !(this.t.out > 0) ? this.held + dt : 0;
    if (this.held >= STAND.t) this.find(near.id);
  }
  /** Keeps the car where it stands, whatever drove into it. */
  stand(id) {
    const { streets, g } = this.t,
      { x, s, yaw } = OLD[id],
      shape = CLASSICS[id].shape[0],
      T = this.t.type(shape);
    if (T.id !== shape) g.traffic.more?.(shape);
    this.car ??= { ...streets.make([5, 0], [5, 1], 0, { T, col: DULL }), old: id, parked: true, keep: true, solid: true };
    Object.assign(this.car, { T, x, s, yaw, y: 0, v: 0, vx: 0, vs: 0, spin: 0, hit: 0, hop: 0, over: 0, up: undefined, hurt: { at: worn(0).dents, all: 0.2, dead: false } });
    if (streets.cars.includes(this.car)) return;
    streets.cars = streets.cars.filter(c => Math.hypot(c.x - x, c.s - s) > 7);
    streets.cars.push(this.car);
  }
  hear({ id, d }) {
    const { g } = this.t;
    if (d >= HEAR) {
      if (this.heard) g.audio.tape(null);
      this.heard = false;
      return;
    }
    g.audio.tape({ stems: [OLD[id].stem], vol: loud(d), chorus: true });
    this.heard = true;
    if (this.said === id || d > HEAR * 0.75) return;
    this.said = id;
    g.ui.toast('Music from a parked car', 3.4, 'It is close. Stop beside it');
  }
  find(id) {
    const g = this.t.g;
    this.tapes.cars[id] = 0;
    this.clear();
    g.fade = 0.8;
    g.audio.chime(2);
    const { title, text } = toRead(this.tapes).find(q => q.id === id);
    g.ui.toast(`You found a tape: ${title.toLowerCase()}`, 9, text);
    g.ui.tapesText?.();
    g.save();
  }
  /** Puts the marker of the map where an old car stands. */
  point(id) {
    this.t.aim({ x: OLD[id].x, s: OLD[id].s });
  }
}
