// Cops and Robbers: one load of gold, two sides. Robbers take it from the bank to the hideout, cops bring it back. Pure numbers.
import { Race } from './race.js';
import { spot } from './atlas.js';
export const SIDES = ['robbers', 'cops'],
  GOAL = 3,
  LONG = 420;
/** How near the gold has to be, how hard a blow shakes it loose, how long the one who dropped it has to wait, and how long a new carrier is safe. */
export const GRAB = 7.5,
  SHAKE = 6,
  AGAIN = 2.6,
  HOME = 32,
  GRACE = 4.5;
const other = side => (side === 'cops' ? 'robbers' : 'cops');

export class Heist extends Race {
  /** lead: this copy decides what happens to the gold. In a room only the host's does; the others are told. */
  constructor(course = 0, { lead = true } = {}) {
    super('robbers', course);
    this.lead = lead;
    this.sides = new Map();
    this.score = { robbers: 0, cops: 0 };
    this.left = LONG;
    this.by = null;
    this.loose = 0;
    this.n = 0;
    this.winner = undefined;
    this.held = 0;
    const [bank, hide] = this.gates;
    this.bank = bank;
    this.hide = hide;
    this.gates = [bank, hide, { ...bank }];
    this.gold = this.gates[2];
    this.waits = new Map();
  }
  get goal() {
    return GOAL;
  }
  add(id, name = id, side = 'robbers') {
    const r = super.add(id, name);
    this.sides.set(id, side);
    r.side = side;
    return r;
  }
  drop(id) {
    if (this.by === id) this.fall();
    super.drop(id);
    this.sides.delete(id);
  }
  /** Is the gold still where it belongs? Cops can't take it from there. */
  get home() {
    return !this.by && Math.hypot(this.gold.x - this.bank.x, this.gold.s - this.bank.s) < HOME;
  }
  /** Where this racer should go now: the gold, or with it to their own end. A cop with nothing to do guards the bank. */
  open(id) {
    if (this.over || !this.racers.has(id)) return [];
    return [this.by === id ? (this.sides.get(id) === 'cops' ? 0 : 1) : 2];
  }
  count(id) {
    return this.score[this.sides.get(id)] || 0;
  }
  /** The gold lies in the street again. */
  fall() {
    const was = this.by,
      p = spot({ x: Math.min(999, Math.max(1, this.gold.x)), s: Math.min(999, Math.max(1, this.gold.s)) }) || this.bank;
    this.by = null;
    this.gold.x = p.x;
    this.gold.s = p.s;
    this.loose = 0.7;
    if (was) this.waits.set(was, AGAIN);
    this.n++;
    return { type: 'drop', id: was };
  }
  /** Whoever carries the gold has been wrecked, or fell into the river. */
  lose(id) {
    return this.lead && this.by === id ? [this.fall()] : [];
  }

  step(dt, places) {
    const news = [];
    if (this.over) return news;
    if (this.wait > 0) {
      const left = this.left;
      const said = super.step(dt, []);
      this.left = left;
      return said;
    }
    this.time += dt;
    this.left = Math.max(0, this.left - dt);
    this.loose -= dt;
    for (const [id, t] of this.waits) t > dt ? this.waits.set(id, t - dt) : this.waits.delete(id);
    const at = new Map();
    for (const p of places) {
      const r = this.racers.get(p.id);
      if (r) {
        r.x = p.x;
        r.s = p.s;
        at.set(p.id, p);
      }
    }
    const mine = this.by && at.get(this.by);
    if (mine) {
      this.gold.x = mine.x;
      this.gold.s = mine.s;
    }
    if (!this.lead) return news;
    if (!this.by) {
      let best = null,
        least = GRAB;
      const home = this.home;
      if (this.loose <= 0)
        for (const p of at.values()) {
          if (this.waits.has(p.id) || (home && this.sides.get(p.id) === 'cops')) continue;
          const d = Math.hypot(p.x - this.gold.x, p.s - this.gold.s);
          if (d < least) {
            least = d;
            best = p;
          }
        }
      if (best) {
        this.by = best.id;
        this.held = 0;
        this.n++;
        news.push({ type: 'take', id: best.id });
      }
    } else if (mine) {
      const side = this.sides.get(this.by),
        end = side === 'cops' ? this.bank : this.hide;
      if (Math.hypot(mine.x - end.x, mine.s - end.s) < 12) {
        this.score[side]++;
        const id = this.by;
        this.by = null;
        this.gold.x = this.bank.x;
        this.gold.s = this.bank.s;
        this.loose = 3;
        this.n++;
        news.push({ type: 'score', id, side });
        if (this.score[side] >= GOAL) news.push(this.end_());
        return news;
      }
      this.held += dt;
      if (this.held > GRACE)
        for (const p of at.values())
          if (this.sides.get(p.id) !== side) {
            const dx = p.x - mine.x,
              ds = p.s - mine.s,
              d = Math.hypot(dx, ds);
            if (d > ((p.len || 4.8) + (mine.len || 4.8)) / 2 + 0.8 || d < 0.01) continue;
            const V = q => [(q.v || 0) * Math.sin(q.yaw || 0), (q.v || 0) * Math.cos(q.yaw || 0)],
              a = V(p),
              b = V(mine),
              close = -((a[0] - b[0]) * dx + (a[1] - b[1]) * ds) / d;
            if (close > SHAKE) {
              news.push({ ...this.fall(), from: p.id });
              break;
            }
          }
    } else if (!this.racers.has(this.by)) news.push(this.fall());
    if (this.left <= 0) news.push(this.end_());
    return news;
  }
  end_() {
    this.over = true;
    this.n++;
    const { cops, robbers } = this.score;
    this.winner = cops === robbers ? null : cops > robbers ? 'cops' : 'robbers';
    return { type: 'end', side: this.winner };
  }
  /** Winners first, then by name, so everyone sees the same list. */
  rank() {
    const v = r => this.score[r.side];
    return [...this.racers.values()].sort((a, b) => v(b) - v(a) || (a.side < b.side ? 1 : a.side > b.side ? -1 : 0));
  }

  /** Everything the others have to know, in one message. */
  say() {
    return {
      t: 'gold',
      n: this.n,
      by: this.by,
      x: Math.round(this.gold.x * 10) / 10,
      s: Math.round(this.gold.s * 10) / 10,
      c: this.score.cops,
      r: this.score.robbers,
      left: Math.round(this.left * 10) / 10,
      over: this.over,
    };
  }
  /** What the host said. Gives back what that means as news. */
  hear(d) {
    if (this.lead || d.n < this.n || this.over) return [];
    const news = [],
      was = this.by,
      fresh = d.n > this.n;
    this.n = d.n;
    this.left = d.left;
    for (const [side, v] of [
      ['cops', d.c],
      ['robbers', d.r],
    ])
      if (v > this.score[side]) {
        this.score[side] = v;
        news.push({ type: 'score', side, id: was });
      }
    this.by = d.by && this.racers.has(d.by) ? d.by : null;
    if (!this.by) {
      this.gold.x = d.x;
      this.gold.s = d.s;
    }
    if (fresh && this.by && this.by !== was) news.push({ type: 'take', id: this.by });
    else if (fresh && was && !this.by && !news.length) news.push({ type: 'drop', id: was });
    if (d.over) news.push(this.end_());
    return news;
  }
}
/** Which side each player of a room is on: every second one, the other way round next time. */
export const sideOf = (place, run = 0) => SIDES[(place + run) % 2];
export { other };
