// Work, money and the places one drives into, as Downtown plays them: who waits where, what happens in a bay, what the screen says.
import { charge, extras, fitted, money, pay, PRICES } from '../purse.js';
import { JOBS, Jobs, STOP } from './jobs.js';
import { SIGNS, SITES, cover, placeAt, spotOf } from './places.js';
import { pick, oneOf } from './folk.js';
import { wearOf } from './wear.js';
import { ground } from './map.js';
const R = Math.random;
const SAYS = {
  taxi: { stop: '', done: ['Thanks. Keep the change', 'Right at the door', 'Smooth. Well, mostly'] },
  delivery: { stop: 'Still warm', done: ['That was the last bag'] },
  getaway: { stop: '', done: ['We were never here'] },
};
/** Seconds one has to stand in a bay before something happens. */
const WAIT = { fuel: 1.2, paint: 0.9, wash: 2.4 };

export class Work {
  constructor(town) {
    this.t = town;
    this.jobs = new Jobs();
    this.fares = [];
    this.bay = null;
    this.held = 0;
  }
  get purse() {
    return this.t.g.set.purse;
  }
  /** Jobs are for cruising alone: in an event or a room there is enough to do. */
  get open() {
    return this.t.event === 'cruise' && !this.t.room && this.t.g.mode === 'town';
  }
  clear() {
    this.jobs.now = null;
    this.jobs.offers = [];
    this.jobs.due = 0;
    this.fares = [];
    this.bay = null;
  }
  keep() {
    const g = this.t.g;
    clearTimeout(g.saveT);
    g.saveT = setTimeout(() => g.save(), 1200);
  }
  /** The police have him: whoever sat in the car is gone. */
  caught() {
    // The first seconds belong to the crew getting in.
    if (this.jobs.now?.kind === 'getaway' && this.jobs.now.stage === 'shake' && this.jobs.now.time > 12) for (const e of this.jobs.stop('caught')) this.news(e);
  }
  give() {
    for (const e of this.jobs.stop('left')) this.news(e);
  }
  step(dt, me) {
    const T = this.t,
      p = T.g.player;
    me.cover = cover(me.x, me.s);
    // With a crew on board he does not give up the moment they box him in.
    me.nerve = this.jobs.now?.stage === 'shake' ? 9 : 0;
    this.visit(dt, me, p);
    if (!this.open) {
      this.jobs.now = null;
      this.jobs.offers = [];
      this.wait(dt, me);
      return;
    }
    const heat = T.chased ? T.force.level : 0;
    for (const e of this.jobs.step(dt, me, { heat, police: T.g.set.police !== 'off', out: T.out > 0 })) this.news(e);
    if (this.jobs.now?.kind === 'getaway' && this.jobs.now.stage === 'shake' && !T.chased) this.jobs.now.idle = (this.jobs.now.idle || 0) + dt;
    this.wait(dt, me);
  }
  news(e) {
    const g = this.t.g,
      J = JOBS[e.kind],
      say = SAYS[e.kind];
    if (e.type === 'take') {
      g.audio.chime();
      g.ui.toast(J.name, 3.2, e.kind === 'taxi' ? 'Follow the arrow. Quick rides pay more' : J.take);
      if (e.kind === 'getaway') {
        this.t.force.add('wreck', true);
        this.t.force.heat = Math.max(this.t.force.heat, 2.4);
        this.t.call();
      }
      this.fares = this.fares.map(f => (f.of === e.at ? { ...f, of: null, into: true, left: 1.6 } : f)).filter(f => !f.of);
    } else if (e.type === 'stop') {
      g.audio.chime();
      g.ui.toast(`${e.left} to go`, 1.8, say.stop);
      this.step_out(e.at, 'courier');
    } else if (e.type === 'lost') g.ui.toast('You lost them', 3, 'Now to the hideout');
    else if (e.type === 'done') {
      if (e.kind === 'delivery') {
        const by = extras(this.parts).bags;
        e.base = Math.round(e.base * by);
        e.extra = Math.round(e.extra * by);
      }
      pay(this.purse, e.base + e.extra);
      g.grow?.('job');
      this.purse.jobs++;
      g.audio.chime(2);
      g.ui.toast(
        `+${money(e.base + e.extra)}`,
        3.4,
        e.extra ? `${say.done[Math.floor(R() * say.done.length)]}. ${money(e.extra)} for being quick` : say.done[0],
      );
      this.step_out(e.at, 'walker');
      this.keep();
    } else if (e.type === 'off')
      g.ui.toast(
        { left: 'Job dropped', caught: 'They have the crew', wrecked: 'The job is off' }[e.why],
        2.8,
        e.why === 'caught' ? 'Keep moving next time. An alley, a roof or a tunnel hides you' : 'It costs nothing. There is always more work',
      );
  }
  figure(q, kind, tint = R()) {
    const w = wearOf(tint);
    return {
      x: q.x,
      s: q.s,
      y: 0,
      yaw: 0,
      look: kind ? oneOf(kind, R()) : pick('shops', R(), R()),
      tint,
      wear: w,
      tall: w.tall,
      clip: 'idle',
      step: R(),
      extra: true,
    };
  }
  /** Somebody gets out beside the car and walks off. */
  step_out(q, kind) {
    const p = this.t.g.player,
      side = q.north === undefined ? 1 : Math.sign(q.north ? q.side * Math.cos(p.yaw) : -q.side * Math.sin(p.yaw)) || 1;
    this.t.people.join(p.lat + Math.cos(p.yaw) * 1.7 * side, p.s - Math.sin(p.yaw) * 1.7 * side, { look: oneOf(kind, R()) });
  }
  /** Those who wait at the kerb, get in or walk away. They step aside for a car that comes too close. */
  wait(dt, me) {
    for (const o of this.jobs.offers) {
      if (o.kind === 'delivery' || this.fares.some(f => f.of === o) || Math.hypot(o.x - me.x, o.s - me.s) > 160) continue;
      const k = 2.6,
        at = o.north ? { x: o.x + o.side * k, s: o.s } : { x: o.x, s: o.s + o.side * k };
      for (let n = 0; n < (o.kind === 'getaway' ? 2 : 1); n++) {
        const f = this.figure(
          { x: at.x + (o.north ? 0 : n * 0.8), s: at.s + (o.north ? n * 0.8 : 0) },
          o.kind === 'getaway' ? 'runner' : null,
          (o.tint + n * 0.37) % 1,
        );
        Object.assign(f, { of: o, home: { x: f.x, s: f.s }, clip: o.kind === 'getaway' ? 'look' : 'fist' });
        this.fares.push(f);
      }
    }
    for (const f of this.fares) {
      f.y = Math.max(0, ground(f.x, f.s));
      if (f.of) {
        f.step += dt / 2.4;
        f.yaw = Math.atan2(me.x - f.x, me.s - f.s);
        const d = Math.hypot(me.x - f.x, me.s - f.s);
        if (d < 2.6 && d > 0.01) {
          f.x -= ((me.x - f.x) / d) * (2.6 - d);
          f.s -= ((me.s - f.s) / d) * (2.6 - d);
        } else if (d > 7) {
          f.x += (f.home.x - f.x) * Math.min(1, dt);
          f.s += (f.home.s - f.s) * Math.min(1, dt);
        }
        continue;
      }
      f.left -= dt;
      f.clip = 'stride';
      f.step += dt / 0.9;
      const to = f.into === true ? me : f.into;
      if (to) f.go = Math.atan2(to.x - f.x, to.s - f.s);
      f.yaw = f.go;
      f.x += Math.sin(f.go) * dt * (f.into ? 2.2 : 1.7);
      f.s += Math.cos(f.go) * dt * (f.into ? 2.2 : 1.7);
      if (to && Math.hypot(to.x - f.x, to.s - f.s) < (f.into === true ? 1.3 : 0.5)) f.left = 0;
    }
    this.fares = this.fares.filter(f => (f.of ? this.jobs.offers.includes(f.of) : f.left > 0));
  }
  /** Standing in a bay: tyres and NOS, a wash, or another colour. */
  visit(dt, me, p) {
    const T = this.t,
      at = T.out > 0 || T.race?.gold ? null : placeAt(me.x, me.s);
    T.scene.washing = at?.kind === 'wash';
    if (at !== this.bay) {
      this.bay = at;
      this.held = 0;
      this.did = false;
    }
    if (!at || this.did || at.kind === 'diner') return;
    if (at.kind === 'wash') {
      if (Math.abs(me.v) < 9) this.held += dt;
      if (R() < dt * 26 * T.bits.few)
        T.bits.puff(R() < 0.6 ? 'mist' : 'water', me.x + (R() - 0.5) * 4, 0.6 + R() * 2.4, me.s + (R() - 0.5) * 3, { vy: R() * 1.5, k: 0.5 + R() * 0.4 });
    } else this.held = Math.abs(me.v) < STOP.v ? this.held + dt : 0;
    if (this.held < WAIT[at.kind]) return;
    this.did = true;
    const g = T.g;
    if (at.kind === 'wash') {
      p.gore = 0;
      Object.assign(p.cake, { snow: 0, dust: 0 });
      for (const k in p.glass.all) if (k === 'dust' || k === 'dirt') p.glass.all[k] = 0;
      this.pays(PRICES.wash, 'Clean', 'As if nothing had happened');
    } else if (at.kind === 'fuel') {
      const need = p.flat?.length || g.tank.left < 0.95 || p.hurt.all > 0.02;
      if (!need) {
        g.ui.toast('Nothing to do here', 2, 'Come back with a flat tyre or an empty NOS tank');
        return;
      }
      p.flat = [];
      g.tank.left = 1;
      g.tank.dry = false;
      if (p.hurt.all > 0) {
        p.hurt.at = p.hurt.at.map(v => v * 0.5);
        p.hurt.all *= 0.5;
        p.dent();
      }
      this.pays(PRICES.fuel, 'Good to go', 'Tyres, NOS and the worst dents');
    } else if (at.kind === 'paint') {
      if (T.chased && T.force.seen) {
        g.ui.toast('Not while they are watching', 2.4, 'Lose sight of them first');
        this.did = false;
        this.held = 0;
        return;
      }
      const was = T.chased;
      g.repaint();
      p.mend();
      p.gore = 0;
      g.fade = 1;
      T.forget();
      this.pays(PRICES.paint, 'Like new', was ? 'They are looking for another car now' : 'Another colour, no dents');
      if (this.jobs.now?.stage === 'shake') this.jobs.now.heat = Math.max(1, this.jobs.now.heat);
    }
  }
  pays(n, big, small) {
    const paid = charge(this.purse, n),
      g = this.t.g;
    g.audio.chime();
    g.ui.toast(big, 2.6, paid ? `${small}. ${money(paid)}` : `${small}. On the house`);
    this.keep();
  }
  /** Where the arrow points: the next stop of a job. */
  goal(me) {
    if (!this.open || !this.jobs.now) return null;
    const q = this.jobs.goals[0];
    return q ? { x: q.x, s: q.s, r: Math.hypot(q.x - me.lat, q.s - me.s) } : null;
  }
  /** What both maps show: places, work that waits, and the next stop. */
  get pins() {
    const list = SITES.map(p => ({ ...spotOf(p), sign: SIGNS[p.kind][0], col: SIGNS[p.kind][1] }));
    if (!this.open) return list;
    const J = this.jobs.now;
    for (const q of this.jobs.goals) list.push({ x: q.x, s: q.s, sign: J ? '' : JOBS[q.kind].sign, col: J ? '#4dff9a' : JOBS[q.kind].col, rim: !!J });
    return list;
  }
  /** Rings on the street. */
  get rings() {
    if (!this.open) return [];
    const J = this.jobs.now;
    return this.jobs.goals.map(q => ({ x: q.x, s: q.s, r: STOP.r * 0.62, col: J ? [0.25, 1, 0.55] : JOBS[q.kind].ring }));
  }
  /** What the top corner says. */
  get lines() {
    const J = this.open && this.jobs.now;
    if (!J) return null;
    const { base, extra } = this.jobs.worth(J),
      K = JOBS[J.kind];
    return J.stage === 'shake'
      ? { head: '', sub: this.t.force.seen ? 'They see you. Turn off, or hide' : 'Out of sight. Stay hidden' }
      : { head: money(base + extra), sub: J.stops.length > 1 ? `${K.name}: ${J.i + 1} of ${J.stops.length}` : K.name };
  }
  get cash() {
    return this.open ? money(this.purse.cash) : '';
  }
  get parts() {
    return this.t.room ? [] : fitted(this.purse, this.t.g.player.id);
  }
}
