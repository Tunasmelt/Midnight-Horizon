// Downtown: puts the city's rules and its picture together and runs the events.
import * as THREE from 'three';
import { G, clamp, lerp, damp, flat } from '../core.js';
import { follow } from '../motion.js';
import { slideOf } from '../presets.js';
import { TYPES } from '../traffic.js';
import { BLOCK, SIZE, N, half, open, buildCity, near, ground, RIVER, sort } from './map.js';
import { plan, ink, inkHills, onPlate, PLATE, INK, EDGE, WEST, SPAN, LOW } from './plan.js';
import { roam, newRoam, FREE } from './roam.js';
import { Streets } from './streets.js';
import { People } from './people.js';
import { Race, grid, EVENTS, COURSES, CHOICES, LAPS, SKILL } from './race.js';
import { Rival, RIVALS, clash, among } from './rival.js';
import { CityScene, GIVES } from './scene.js';
import { Bits } from './bits.js';
import { CALM, Cop, Raider } from './police.js';
import { Force, LEVELS } from './heat.js';
import { Heist, sideOf, other } from './heist.js';
import { Told, packCars, packHurt, readHurt, portion, okBroken, BEAT } from '../net/share.js';
import { CLASSIC_SHAPE } from '../classics.js';
import { blow, newHurt, whole, throwUp, toughness, fuse, shock, SOFT, FRAIL, ownBlow, ownLimp, gather, bash, BASH } from './wreck.js';
import { FRESH, tough as holds, shed, fume } from '../harm.js';
import { draw as drawAtlas, spot } from './atlas.js';
import { Crowd } from './crowd.js';
import { Living } from './living.js';
import { furnish } from './places.js';
import { pierce } from './hills.js';
import { plant } from './heights.js';
import { Work } from './work.js';
import { OldCars } from './oldcars.js';
import { Chopper, Strips, flats } from './air.js';
import { Heli } from './heli.js';
import { tuned, extras } from '../purse.js';
import { along, inBore, onHills, onRoad } from './hills.js';

/** Downtown as a place: the sky, lamps and colours it prefers. */
export const DOWNTOWN = {
  id: 'downtown',
  name: 'Downtown',
  sub: 'Lake on one side, trouble on the other',
  city: 1,
  night: 0,
  sky: 'day',
  weather: 'clear',
  lamp: [1.15, 0.78, 0.46],
  barrier: 0,
  P: [0, 40, 0, 900],
  Q: [0, 1, 0, 0],
  ground: [6, 6, 6],
  tint: [0.6, 0.6, 0.6],
  grade: { sh: [0.94, 0.98, 1.08], hi: [1.08, 1.02, 0.95], sat: 1.16, con: 0.28 },
};
const HOURS = { cruise: 'day', blitz: 'golden', checkpoint: 'day', circuit: 'dusk', robbers: 'golden' };
/** Which traffic model stands in for each player car when it is seen from outside. */
export const STANDIN = {
  sedan: 't_sedan',
  wagon: 't_wagon',
  muscle: 't_muscle',
  touring: 't_touring',
  compact: 't_compact',
  cab: 't_cab',
  hauler: 't_hauler',
  concept: 't_concept',
  bantam: 't_bantam',
  rally: 't_rally',
  drover: 't_drover',
  trail: 't_trail',
  van: 't_van',
  rod: 't_rod',
  medic: 't_medic',
  patrol: 't_police',
  astral: 't_astral',
};
const WEARS = { ...STANDIN, ...CLASSIC_SHAPE };
/** What stands in for a car that has not arrived yet. */
const MEANWHILE = {
  t_muscle: 't_sedan',
  t_touring: 't_sedan',
  t_concept: 't_luxe',
  t_bantam: 't_compact',
  t_rally: 't_hatch',
  t_drover: 't_pickup',
  t_trail: 't_suv',
  t_van: 't_suv',
  t_medic: 't_suv',
  t_rod: 't_compact',
  t_astral: 't_luxe',
  t_pony: 't_sedan',
  t_raijin: 't_sedan',
  t_hoshi: 't_hatch',
  t_elster: 't_hatch',
  t_marquise: 't_luxe',
};
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)),
  ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
export const HERE = 18;
export const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export class Town {
  constructor(game) {
    this.g = game;
    this.on = false;
    this.event = 'cruise';
    this.course = 0;
    this.friends = new Map();
    this.cops = [];
    this.mark = null;
    this.out = 0;
    this.bad = false;
    this.force = new Force();
    this.work = new Work(this);
    this.oldCars = new OldCars(this);
    this.strips = new Strips();
    this.told = new Map();
    this.away = [];
    this.snapped = [];
  }
  async load() {
    if (this.ready) return this.ready;
    return (this.ready = (async () => {
      this.city = furnish(pierce(buildCity()));
      plant(this.city, this.g.phone);
      sort(this.city);
      this.scene = new CityScene(this.g.world, this.city);
      this.scene.build();
      await this.scene.walls(this.g.phone);
      this.crowd = new Crowd(this.scene.group);
      await this.crowd.load(this.g.phone ? 34 : 80, this.g.phone);
      this.bits = this.scene.bits = new Bits(this.scene.group);
      this.bits.few = this.g.phone ? 0.5 : 1;
      const types = this.g.traffic.types || TYPES;
      this.streets = new Streets(types.filter(t => t.id !== 't_police'));
      this.g.traffic.onType = T => {
        this.models_ = null;
        for (const told of this.told.values()) told.types = this.models;
        if (T.id !== 't_police') this.streets.types.push(T);
      };
      this.streets.city = this.city;
      this.streets.hills = true;
      this.people = new People(this.city);
      this.living = new Living(this);
      this.air = new Chopper(this.city);
      this.heli = new Heli(this.scene);
      this.drawPlan();
    })().catch(e => {
      this.ready = null;
      throw e;
    }));
  }
  /** The friends to draw and bump into: those heard of in the last few seconds. */
  get near() {
    const now = this.room?.now() ?? 0;
    return [...this.friends.values()].filter(f => f.T && now - f.at < 5000);
  }
  /** Brings in every friend of this event who is not here yet. */
  meet() {
    const R = this.race,
      room = this.room,
      slots = R.course && grid(R.course, 6),
      all = room.others(),
      begun = room.going;
    for (const f of all) {
      if (!R.racers.has(f.id)) R.add(f.id, f.name, R.sides && sideOf(Math.max(0, room.place(f.id)), room.run()));
      if (this.friends.has(f.id)) continue;
      this.friends.set(f.id, f);
      this.wears(f);
      f.col = f.paint.map(v => clamp(+v || 0, 0, 1));
      f.list.length = 0;
      f.at = room.now();
      f.v = 0;
      if (slots && !begun) {
        const q = slots[room.place(f.id)] || slots[5];
        Object.assign(f, { x: q.x, s: q.s, yaw: q.yaw, y: 0, tip: 0 });
      } else f.at = -1e9;
    }
  }
  get amount() {
    if (this.quiet) return { cars: 0, parked: 0, people: 0, cops: 0 };
    const k = this.g.set.traffic ?? 1,
      p = this.g.phone ? 0.55 : 1,
      me = { x: this.g.player.lat, s: this.g.player.s },
      part = n => (this.room ? portion(n, me, this.near) : n);
    return {
      cars: part(Math.round(30 * k * p)),
      parked: part(Math.round(10 * p)),
      people: Math.round((this.g.phone ? 46 : 120) * Math.min(1.2, 0.4 + k * 0.6) * (this.living?.share ?? 1)),
      cops: this.event === 'robbers' || this.g.set.police === 'off' ? 0 : part(this.g.phone || this.room ? 2 : 3),
    };
  }

  /** Switches the world over. Nothing of the expressway is drawn while the city is on. */
  enter() {
    const g = this.g;
    if (this.on) return;
    this.on = true;
    flat(true);
    this.scene.show(true);
    g.world.away(true);
    g.traffic.clear();
    g.player.free = true;
    g.player.y = g.player.tip = 0;
    this.r = newRoam();
  }
  leave() {
    if (!this.on) return;
    const g = this.g;
    this.cops = [];
    this.out = 0;
    g.player.mend();
    g.audio.siren(0);
    g.audio.rotor(0);
    this.heli.hide();
    this.work.clear();
    this.oldCars.clear();
    this.on = false;
    this.wet = 0;
    flat(false);
    this.scene.show(false);
    this.crowd.hide();
    this.living.beasts.hide();
    g.world.away(false);
    g.player.free = false;
    g.player.y = g.player.tip = 0;
    g.traffic.clear();
    g.traffic.cars = [];
    this.race = null;
    g.ui.town(null);
  }

  /** Puts the player's car somewhere, still and clean. */
  put(x, s, yaw, v = 0) {
    const p = this.g.player;
    p.place(s, 0, v);
    p.lat = x;
    p.yaw = yaw;
    p.y = p.tip = 0;
    p.set = v;
    p.d.yaw = 0;
    p.marks.lift();
    this.out = 0;
    p.mend();
    this.r = newRoam();
    this.r.y = ground(x, s);
    this.cam = null;
    this.g.camInit = true;
  }
  /** Below ground: no rain, lamps on. */
  get within() {
    return inBore(this.g.player.lat, this.g.player.s);
  }
  /** A quiet corner by the river for the menu. */
  pose() {
    this.enter();
    this.race = new Race('cruise');
    this.put(500 + 4.6, 636, 0, 0);
    this.settle();
  }
  settle(clear = 26) {
    const p = this.g.player,
      n = this.amount;
    this.oldCars.clear();
    this.streets.cars = [];
    this.living.clear();
    this.work.clear();
    this.air.calm();
    this.strips.clear();
    this.cops = [];
    this.people.list = [];
    for (let k = 0; k < 6; k++) this.streets.fill(p.lat, p.s, n.cars, { clear, parked: n.parked });
    for (let k = 0; k < 8; k++) this.people.fill(p.lat, p.s, n.people, { clear: 6, far: 100 });
    if (n.people > 0) this.people.staff(p.lat, p.s, 70, 5);
    this.refill = 0;
  }

  begin(event, course = this.course, stay = false) {
    this.enter();
    const g = this.g;
    this.event = EVENTS[event] ? event : 'cruise';
    this.course = course;
    const room = this.room,
      heist = this.event === 'robbers',
      R = (this.race = heist ? new Heist(course, { lead: !room || room.host }) : new Race(this.event, course)),
      mySide = !heist ? null : room ? sideOf(room.slot(), room.run()) : g.set.side === 'cops' ? 'cops' : 'robbers';
    R.add('me', 'You', mySide);
    this.told = new Map();
    this.away = [];
    this.snapped = [];
    this.beat = this.goldT = 0;
    this.hurtT = 0;
    this.rivals = [];
    this.cops = [];
    this.chased = false;
    this.force?.calm();
    if (!stay) {
      this.mark = null;
      this.scene.tidy();
    }
    this.friends = new Map();
    this.given = 0;
    if (R.course) {
      const alone = !room && this.event !== 'blitz',
        good = SKILL[g.set.skill] ?? 1,
        slots = grid(R.course, 6),
        mine = room ? room.slot() : alone ? 5 : 0,
        at = slots[mine];
      this.put(at.x, at.s, at.yaw);
      if (alone && heist)
        this.rivals = RIVALS.map(([name, skill, col], i) => {
          const side = i < 2 ? mySide : other(mySide),
            cop = side === 'cops';
          R.add(name, name, side);
          const T = cop ? this.type('t_police') : this.type(['t_muscle', 't_rally', 't_hatch', 't_suv', 't_modern'][i]);
          return Object.assign(new Raider({ id: name, name, T, col: cop ? [0.75, 0.75, 0.74] : col, skill: skill * good, at: slots[i] }), {
            lights: cop,
            team: side,
          });
        });
      else if (alone)
        this.rivals = RIVALS.map(([name, skill, col], i) => {
          R.add(name);
          const T = this.type(['t_muscle', 't_rally', 't_bantam', 't_suv', 't_cab'][i]);
          return new Rival({ id: name, name, T, col, skill: skill * good, at: slots[i] });
        });
    } else if (!stay) this.put(room ? 503 + (room.slot() % 2) * -6 : 503, 240 - (room ? room.slot() * 8 : 0), 0);
    if (room) this.meet();
    if (stay) g.player.mend();
    this.wet = 0;
    if (!stay) this.settle(R.course ? 75 : 26);
    this.done = false;
    this.best = g.set.best?.[this.key()] ?? null;
    g.auto = null;
    this.tell = 0;
  }
  get hour() {
    return this.g.mode === 'menu' ? 'golden' : HOURS[this.event];
  }
  key() {
    return `${this.event}-${(this.race?.course?.name || '').toLowerCase().replace(/\W+/g, '-')}`;
  }
  type(id) {
    const list = this.g.traffic.types;
    return list.find(t => t.id === id) || list.find(t => t.id === MEANWHILE[id]) || list.find(t => t.id === 't_sedan') || list[0];
  }
  /** Gives a friend the shape of the car they drive, as soon as it is here. */
  wears(f) {
    const id = WEARS[f.car];
    f.T = this.type(id);
    if (f.T.id !== id)
      this.g.traffic.more?.(id).then(T => {
        if (T && WEARS[f.car] === id) f.T = T;
      });
  }

  // ---------- one step of 1/120 s ----------
  step(dt, input, grip) {
    const g = this.g,
      p = g.player,
      R = this.race,
      d = p.d,
      menu = g.mode === 'menu',
      room = this.room,
      hold = menu || !R.going || this.done || this.out > 0 || (!!room && !room.going);
    Object.assign(d, { car: p.id, v: p.v, held: 0 });
    const at = { x: p.lat, s: p.s, yaw: p.yaw },
      size = { len: p.len, wid: p.wid, mass: p.C.mass };
    const inp = hold ? { ...FREE, brk: menu || Math.abs(p.v) < 0.2 ? 0 : 0.8 } : { ...input },
      friends = this.near,
      solid = [...this.streets.cars, ...(this.rivals || []), ...this.cops, ...this.away, ...friends];
    const vx0 = p.v * Math.sin(p.yaw),
      vs0 = p.v * Math.cos(p.yaw);
    const parts = this.work.parts;
    let bad = p.hurt.all > 0 ? ownLimp(p.hurt) : null;
    if (p.flat?.length) {
      const f = flats(p.flat);
      grip *= f.grip;
      bad = { power: (bad?.power ?? 1) * f.power, top: (bad?.top ?? 1) * f.top, pull: (bad?.pull ?? 0) + f.pull };
    }
    const setup = parts.length ? tuned(p.setup, parts) : p.setup,
      more = extras(parts);
    size.mass *= more.shove;
    if (bad && p.v > 3 && !hold) inp.steer = clamp(inp.steer + bad.pull, -1, 1);
    const hits = roam(
      d,
      at,
      this.r,
      inp,
      {
        grip,
        setup: bad ? { ...setup, power: setup.power * bad.power, top: setup.top * bad.top } : setup,
        assists: { steerHelp: p.steerHelp, curveHelp: 1, ...slideOf(p.preset, p.steerHelp) },
        city: this.city,
        cars: solid,
        size,
        wind: p.wind || 0,
      },
      dt,
    );
    p.odo += Math.hypot(at.x - p.lat, at.s - p.s);
    Object.assign(p, {
      lat: at.x,
      s: at.s,
      yaw: at.yaw,
      v: d.v,
      set: 0,
      steer: d.steer,
      thr: d.thr,
      brk: d.brk,
      gear: d.gear,
      rpm: d.rpm,
      y: this.r.y,
      tip: this.r.tip,
      a: damp(p.a, d.ax, 9, dt),
      vWorld: d.v,
    });
    p.slip = damp(p.slip, Math.max(0, d.slip - 4) * 0.12 + (inp.hand && p.v > 6 ? 1 : 0), 8, dt);
    p.contact = Math.max(0, p.contact - dt * 4);
    p.scrape = 0;
    for (const h of hits) {
      if (p.contact < 0.1 || h.f > 0.4) p.emit(h.type === 'land' ? 'wall' : h.type, { f: h.f * (h.type === 'land' ? 0.6 : 1), side: 0 });
      p.contact = 1;
    }
    gather(p.hurt, dt);
    this.harm(hits);
    this.smash(this.scene.knock(at, size, vx0, vs0), vx0, vs0);
    if ((this.out > 0 || this.wet > 0) && R.gold) for (const e of R.lose('me')) this.news(e);
    if (this.out > 0 && (this.out -= dt) <= 0) {
      this.out = 0;
      g.recover();
    }
    if (this.r.fell && !this.wet) {
      this.wet = 0.9;
      g.ui.toast('Splash. Back on the road in a moment.', 1.6);
    }
    if (this.wet) {
      this.wet -= dt;
      d.v = p.v *= 0.96;
      if (this.wet <= 0) {
        this.wet = 0;
        g.recover();
      }
    }
    // Everyone else.
    const me = { x: p.lat, s: p.s, y: p.y || 0, yaw: p.yaw, v: p.v, len: p.len, wid: p.wid, player: true },
      others = [
        me,
        ...(this.rivals || []),
        ...this.cops,
        ...this.away.map(c => ({ x: c.x, s: c.s, yaw: c.yaw, v: c.v, len: c.T.ln, wid: c.T.wd, hurt: c.hurt })),
        ...friends,
      ];
    this.streets.step(dt, this.living.folk.length ? [...others, ...this.living.folk] : others);
    this.chain();
    this.fuses(dt);
    if (!menu) {
      this.work.step(dt, me);
      this.oldCars.step(dt, me);
      this.overhead(dt, me);
      this.patrol(dt, me);
    }
    if (this.rivals?.length && R.gold) this.raid(dt, me);
    else if (this.rivals?.length) {
      const block = [me, ...this.streets.cars, ...this.rivals, ...this.cops];
      for (const r of this.rivals) {
        const goal = this.nearest(r.id, r.x, r.s);
        if (goal && r.want !== goal.i) {
          r.want = goal.i;
          r.aim = { x: goal.x, s: goal.s };
        }
        r.step(dt, goal ? r.aim : null, block, R.going);
      }
    }
    this.jostle(me);
    this.even = !this.even;
    if (this.even) {
      const movers = [
        ...others,
        ...this.streets.cars
          .filter(c => c.hit > 0 || c.hurt?.dead || c.mood?.mad > 0 || Math.abs(c.ox) + Math.abs(c.os) > 1.5)
          .map(c => {
            const flung = c.hit > 0 || c.hurt?.dead;
            return { x: c.x, s: c.s, yaw: c.yaw, v: flung ? Math.hypot(c.vx, c.vs) : c.v, ...(flung && { vx: c.vx, vs: c.vs }), len: c.T.ln, wid: c.T.wd };
          }),
      ];
      this.living.rules();
      this.people.step(dt * 2, movers);
      this.living.step(dt * 2, me, movers);
    }
    if ((this.refill -= dt) < 0) {
      this.refill = 0.4;
      const m = this.amount;
      this.streets.fill(p.lat, p.s, m.cars, { parked: m.parked, friends, others: this.away });
      this.people.fill(p.lat, p.s, m.people, { clear: 45, far: 105 });
      if (m.people > 0) this.people.staff(p.lat, p.s);
    }
    // In a room the event runs on real time, so pausing or a slow computer wins nothing.
    let gone = dt;
    if (room) {
      room.move({ x: p.lat, s: p.s, yaw: p.yaw, v: p.v, y: p.y, tip: p.tip, brake: p.brk > 0.1, blink: 0 });
      if (!room.going) gone = 0;
      else {
        room.since ??= room.now();
        const t = (room.now() - room.since) / 1000;
        gone = t - this.given;
        this.given = t;
      }
    }
    if (R.gold && room) R.lead = room.host;
    if (!menu && gone > 0) for (const e of R.step(gone, this.places())) this.news(e);
    if (room) this.share(dt, friends);
  }
  /** Rivals, police and traffic are solid for each other, all of them. */
  jostle(me) {
    const rivals = this.rivals || [],
      cops = this.cops,
      cars = this.streets.cars;
    for (const r of [...rivals, ...cops]) r.seen = Math.hypot(r.x - me.x, r.s - me.s) < 95;
    for (const { r, q, into, nx, ns } of [...among(rivals), ...among(cops), ...clash(rivals, cops), ...clash([...rivals, ...cops], cars)]) {
      if (!(into > 5)) continue;
      const on = (c, k) => ({
        side: clamp(k * (nx * Math.cos(c.yaw) - ns * Math.sin(c.yaw)) * 1.3, -1, 1),
        along: clamp(k * (nx * Math.sin(c.yaw) + ns * Math.cos(c.yaw)) * 1.3, -1, 1),
      });
      this.dentCar(q, into * 0.6, on(q, 1), 1);
      if (q.rival || q.police) this.dentCar(r, into * 0.4, on(r, -1), 1);
      this.g.player.emit('break', { kind: 'metal', f: clamp(into / 20) * clamp(1 - Math.hypot(q.x - me.x, q.s - me.s) / 80), at: [q.x - me.x, q.s - me.s] });
    }
  }
  /** The player sounds the horn. */
  honk() {
    const p = this.g.player;
    this.streets.honk({ x: p.lat, s: p.s, yaw: p.yaw });
    this.people.honk(p.lat, p.s, p.yaw);
  }
  /** Both sides of Cops and Robbers, as far as the game drives them. */
  raid(dt, me) {
    const R = this.race,
      block = [me, ...this.streets.cars, ...this.rivals, ...this.cops],
      all = [{ ...me, id: 'me' }, ...this.rivals],
      by = all.find(q => q.id === R.by);
    for (const r of this.rivals) {
      if (r.hurt?.dead) for (const e of R.lose(r.id)) this.news(e);
      const goal = R.gates[R.open(r.id)[0]] || null,
        mine = by && R.sides.get(by.id) === r.team;
      let prey = null,
        hold = 0;
      if (by && by !== r)
        prey = mine
          ? all
              .filter(q => R.sides.get(q.id) !== r.team && !q.hurt?.dead && !(q.id === 'me' && this.out))
              .sort((a, b) => Math.hypot(a.x - by.x, a.s - by.s) - Math.hypot(b.x - by.x, b.s - by.s))[0]
          : by.id === 'me' && this.out
            ? null
            : by;
      if (!by && r.team === 'cops' && R.home) hold = 26;
      r.drive(dt, goal, prey, block, R.going && !this.done, hold);
    }
  }

  // ---------- what friends in a room see together ----------
  /** All traffic models by number, the same on every device. A phone that left some out shows another one. */
  get models() {
    return this.models_ || (this.models_ = TYPES.map(T => this.type(T.id)));
  }
  /** Tells every friend about the cars near them that this game drives, about this car's dents, and about what broke. */
  share(dt, friends) {
    const room = this.room,
      t = room.now(),
      p = this.g.player;
    if ((this.beat -= dt * 1000) <= 0) {
      this.beat = BEAT;
      const mine = [...this.streets.cars, ...this.cops];
      this.turn = (this.turn || 0) + 1;
      for (const f of friends) {
        const m = packCars(mine, f, TYPES, t, this.streets.time);
        if ((m.length > 3 || f.had) && (room.linked(f.id) || this.turn % 3 === 0)) room.whisper(f.id, m);
        f.had = m.length > 3;
      }
    }
    if ((this.hurtT -= dt) <= 0) {
      const now = JSON.stringify(packHurt(p.hurt, 0)),
        fresh = now !== this.wound;
      this.hurtT = fresh ? 0.15 : 1.2;
      this.wound = now;
      for (const f of friends) if (fresh || p.hurt.all > 0 || f.sound !== true) room.whisper(f.id, packHurt(p.hurt, t));
    }
    if (this.snapped.length && (this.snapT = (this.snapT || 0) - dt) <= 0) {
      this.snapT = 0.12;
      room.send({ t: 'broke', list: this.snapped.splice(0, 50) }, true);
    }
    if (this.race.gold && this.race.lead && (this.goldT -= dt) <= 0) this.sayGold();
  }
  sayGold() {
    this.goldT = 1.5;
    const m = this.race.say();
    this.room?.send({ ...m, by: m.by === 'me' ? this.room.id : m.by }, true);
  }
  /** Once a frame: moves the cars that friends drive to where they are now. */
  hearOut(dt) {
    this.away = [];
    if (!this.room) return;
    const now = this.room.now();
    for (const [id, T] of this.told) {
      if (!this.friends.has(id)) {
        this.told.delete(id);
        continue;
      }
      T.step(dt, now, ground);
      this.away.push(...T.cars.values());
    }
    // Everyone sees the same traffic lights: the host's.
    const boss = this.told.get(this.room.lead);
    if (boss?.clock != null && !this.room.host) {
      const off = boss.clock + 0.2 - this.streets.time;
      if (Math.abs(off) > 1.5) this.streets.time += off;
      else this.streets.time += off * Math.min(1, dt);
      boss.clock += dt;
    }
  }
  /** Something a friend's game said. Only what makes sense is believed. */
  wire(from, m) {
    const f = this.friends.get(from);
    if (!f || !this.room) return;
    if (m[0] === 't') {
      if (!this.told.has(from)) this.told.set(from, new Told(from, this.models));
      this.told.get(from).hear(m, this.room.now());
      return;
    }
    const h = readHurt(m);
    if (!h) return;
    const was = f.hurt;
    f.hurt = h.all > 0 ? h : null;
    if (h.dead && !was?.dead) {
      this.bits.burst('metal', f.x, 0.8, f.s, { n: 14, col: f.col, wide: 1.6, lift: 5 });
      this.bits.puff('fire', f.x, 0.8, f.s, { n: 8, k: 1.5 });
      if (this.race.gold) for (const e of this.race.lose(from)) this.news(e);
    }
  }
  /** A friend drove into a car this game keeps. */
  struck(from, d) {
    if (d.to !== this.room?.id) return;
    const f = this.friends.get(from),
      c = [...this.streets.cars, ...this.cops].find(q => (q.n ?? q.id) === d.car);
    if (!f || !c || Math.hypot(c.x - f.x, c.s - f.s) > 45) return;
    Object.assign(c, { vx: d.vx, vs: d.vs, hit: 0.7, turning: d.turn, blink: 0 });
    if (d.into > 5) c.hazard = true;
    this.dentCar(c, d.into, { side: d.side, along: d.along }, 1, null, true);
  }
  broke(list) {
    if (!okBroken(list, this.city.props.length)) return;
    for (const [no, vx, vs] of list) {
      const q = this.scene.breakAt(no, vx, vs);
      if (q && Math.hypot(vx, vs) > 3 && Math.hypot(q.x - this.g.player.lat, q.s - this.g.player.s) < 90) this.litter(q, vx, vs);
    }
  }
  /** Someone has just come in: tell them what already lies in the street. */
  brief() {
    const all = this.scene.broken();
    for (let i = 0; i < Math.min(300, all.length); i += 50) this.room.send({ t: 'broke', list: all.slice(i, i + 50).map(no => [no, 0, 0]) }, true);
  }
  // ---------- things break ----------
  /** The player's own blows, and what they did to whoever was hit. */
  harm(hits) {
    const p = this.g.player,
      D = this.g.set.damage,
      tough = toughness(p.C.mass, true) * extras(this.work.parts).tough;
    for (const h of hits) {
      if (h.type === 'post') {
        const q = this.scene.fell(h.o, h.vx, h.vs);
        if (q) this.g.earn?.('smash');
        if (q && this.room) this.snapped.push([q.no, Math.round(h.vx), Math.round(h.vs)]);
        this.bits.burst('metal', h.o.x, 0.6, h.o.s, { vx: h.vx * 0.5, vs: h.vs * 0.5, n: 5 });
        this.sparks(h.o.x, 0.4, h.o.s, h.vx * 0.4, h.vs * 0.4, 7);
        p.emit('break', { kind: 'metal', f: 0.6 });
        this.wanted('thing');
      }
      if (h.type === 'car') {
        if (h.into > 3 && !h.q.rival) this.wanted(h.q.police ? 'police' : 'car');
        this.living.bumped(h.q, h.into);
        this.dentCar(h.q, h.into, h.theirs, 2 * (1 - h.part), h);
      }
      if (!(h.into > SOFT) || !h.on) continue;
      if (D === 'off') {
        const [x, s] = this.at(p.lat, p.s, p.yaw, p.len, p.wid, h.on);
        this.sparks(x, 0.4, s, 0, 0, 3 + h.into * 0.6);
        continue;
      }
      const had = p.hurt.all,
        cost = ownBlow(p.hurt, { type: h.type, into: h.into, ...h.on, share: h.type === 'car' ? 2 * h.part : 1 }, { tough, end: D !== 'looks' });
      if (!cost) continue;
      p.dent();
      const [x, s] = this.at(p.lat, p.s, p.yaw, p.len, p.wid, h.on);
      if (cost > 0.05) {
        this.bits.burst('metal', x, (p.y || 0) + 0.5, s, {
          n: 2 + cost * 14,
          col: this.paintOf(p),
          vx: p.v * Math.sin(p.yaw) * 0.4,
          vs: p.v * Math.cos(p.yaw) * 0.4,
        });
        this.sparks(x, 0.4, s, 0, 0, 5 + cost * 20);
      }
      if (D !== 'looks')
        shed(
          this.bits,
          p,
          { x: p.lat, y: p.y || 0, s: p.s, yaw: p.yaw, len: p.len, wid: p.wid, col: this.paintOf(p), vx: Math.sin(p.yaw) * p.v, vs: Math.cos(p.yaw) * p.v },
          p.hurt,
        );
      if ((had < 0.25 && p.hurt.all >= 0.25) || cost > 0.3) this.crack(x, s, 1);
      if (p.hurt.dead) {
        this.out = FRESH;
        this.crack(p.lat, p.s, 1.4);
        this.blast({ x: p.lat, y: p.y || 0, s: p.s, col: this.paintOf(p) }, 1);
        this.g.ui.toast('Wrecked', FRESH, 'A fresh car is on its way');
      }
    }
  }
  paintOf(p) {
    return p.paintC || p.C.paint || [0.6, 0.45, 0.05];
  }
  /** Where on the street a blow landed. */
  at(x, s, yaw, len, wid, on) {
    const a = (on.along * len) / 2,
      b = (on.side * wid) / 2;
    return [x + Math.sin(yaw) * a + Math.cos(yaw) * b, s + Math.cos(yaw) * a - Math.sin(yaw) * b];
  }
  sparks(x, y, s, vx, vs, n) {
    for (let i = 0; i < n * (this.bits.few || 1); i++)
      this.bits.puff('spark', x, y, s, { vx: vx + (Math.random() - 0.5) * 7, vs: vs + (Math.random() - 0.5) * 7, vy: 1 + Math.random() * 4 });
  }
  crack(x, s, f) {
    this.bits.burst('glass', x, 1, s, { wide: 1, lift: 2 });
    this.g.player.emit('break', { kind: 'glass', f });
  }
  /** Any car but the player's: dents, a pause to get over it, the air, or the end. */
  dentCar(q, into, on, share, h, byPlayer = !!h) {
    if (q.away) {
      if (into > 1)
        this.room?.send(
          { t: 'hit', to: q.from, car: q.n, vx: q.vx, vs: q.vs, turn: q.turning || 0, into: Math.min(80, into), side: on.side, along: on.along },
          true,
        );
      if (into > SOFT) {
        const [x, s] = this.at(q.x, q.s, q.yaw, q.T.ln, q.T.wd, on);
        this.sparks(x, 0.5, s, 0, 0, 5);
      }
      return;
    }
    const D = this.g.set.damage;
    if (q.solid || !(into > SOFT)) return;
    if (D === 'off') {
      // Nothing breaks, but the blow is as hard as ever: sparks, and a car that is hit hard leaves the ground.
      if (!q.hurt?.dead) q.hurt = whole();
      if (q.T.ln < 7) throwUp(q, into * Math.min(1.2, share), on.side * -1);
      const [x, s] = this.at(q.x, q.s, q.yaw, q.T.ln, q.T.wd, on);
      this.sparks(x, 0.5, s, (q.vx || 0) * 0.4, (q.vs || 0) * 0.4, 3 + into * 0.6);
      if (byPlayer && !q.rival && !q.police && !q.parked) q.shock = Math.max(q.shock || 0, 1.2 + into * 0.12);
      return;
    }
    const p = this.g.player,
      had = q.hurt?.dead;
    q.hurt ??= newHurt();
    const cost = blow(q.hurt, { into, ...on, share }, { tough: holds(q.T) * (byPlayer && !q.rival ? FRAIL : 1), end: D !== 'looks' }),
      near = Math.max(0, 1 - Math.hypot(q.x - p.lat, q.s - p.s) / 90);
    // What the player drives into goes up at once when he is fast, and with the second hit when he is slow.
    const end = byPlayer && !had && D !== 'looks' ? bash(q.hurt, into, this.streets.time) : '';
    if (q.T.ln < 7 && throwUp(q, into * Math.min(1.2, share), on.side * -1)) {
      if (!had) q.y ??= 0;
    }
    if (!cost && !had) return;
    const [x, s] = this.at(q.x, q.s, q.yaw, q.T.ln, q.T.wd, on);
    if (cost > 0.04) {
      this.bits.burst('metal', x, 0.6, s, { n: 2 + cost * 12, col: q.col, vx: (q.vx || 0) * 0.4, vs: (q.vs || 0) * 0.4 });
      this.sparks(x, 0.5, s, 0, 0, 3 + cost * 12);
      if (cost > 0.16) {
        this.bits.burst('glass', x, 1, s, { n: 10 });
        if (near > 0.2) p.emit('break', { kind: 'glass', f: near * 0.7 });
      }
    }
    if (D !== 'looks')
      shed(
        this.bits,
        q,
        { x: q.x, y: (q.y || 0) + (q.hop || 0), s: q.s, yaw: q.yaw, len: q.T.ln, wid: q.T.wd, col: q.col, vx: (q.vx || 0) * 0.8, vs: (q.vs || 0) * 0.8 },
        q.hurt,
      );
    if (q.hurt.dead && !had) {
      q.fuse = end ? BASH.fuse : fuse((q.n ?? q.id ?? 0).length ? q.seed * 97 : (q.n ?? q.id));
      if (!q.police && !q.rival && !q.parked) this.people.out(q.x + Math.cos(q.yaw) * -1.6, q.s + Math.sin(q.yaw) * 1.6, q.yaw);
      this.people.scare(q.x, q.s);
      this.people.gawk(q.x, q.s);
      this.bits.burst('metal', q.x, 0.8, q.s, { n: 14, col: q.col, wide: 1.6, lift: 5, big: 1.25, vx: (q.vx || 0) * 0.5, vs: (q.vs || 0) * 0.5 });
      this.bits.puff('fire', q.x, 0.8, q.s, { n: 8, k: 1.5 });
      if (near > 0.1) p.emit('break', { kind: 'wreck', f: near, at: [q.x - this.g.player.lat, q.s - this.g.player.s] });
      if (h) this.g.earn?.('wreck');
      if (h) this.wanted(q.police ? 'police' : 'wreck');
    } else if (cost > 0.1 && !q.rival) q.shock = Math.max(q.shock || 0, 3 + Math.random() * 4);
  }
  /** A wreck goes up, and takes along what stands close. */
  blast(c, big = 1) {
    const p = this.g.player,
      near = clamp(1.15 - Math.hypot(c.x - p.lat, c.s - p.s) / 150);
    this.bits.boom(c.x, c.y || 0, c.s, c.col);
    this.people.scare(c.x, c.s, 20);
    if (near > 0) p.emit('break', { kind: 'boom', f: near, at: [c.x - this.g.player.lat, c.s - this.g.player.s] });
    for (const b of shock(
      c.x,
      c.s,
      [...this.streets.cars, ...this.cops, ...(this.rivals || [])].filter(q => q !== c),
      big,
    )) {
      Object.assign(b.q, { vx: (b.q.vx || 0) + b.vx, vs: (b.q.vs || 0) + b.vs, hit: 0.8, turning: (Math.random() - 0.5) * 2 * b.k });
      this.dentCar(b.q, b.into, b.on, 0.8);
    }
    if (c.x !== p.lat)
      for (const b of shock(c.x, c.s, [{ x: p.lat, s: p.s, yaw: p.yaw }], big)) {
        const f = Math.sin(p.yaw) * b.vx + Math.cos(p.yaw) * b.vs;
        p.d.v = p.v = p.v + f * 0.6;
        p.d.vy += (Math.cos(p.yaw) * b.vx - Math.sin(p.yaw) * b.vs) * 0.5;
        this.g.trauma = Math.max(this.g.trauma || 0, b.k);
        this.harm([{ type: 'blast', into: b.into * 0.8, on: b.on }]);
      }
    const list = [];
    for (const q of this.scene.close(c.x, c.s, 5)) {
      const dx = q.x - c.x,
        ds = q.s - c.s,
        d = Math.hypot(dx, ds) || 1,
        k = 11 * (1 - d / 7);
      this.scene.toss(q, (dx / d) * k, (ds / d) * k);
      list.push(q);
      if (this.room) this.snapped.push([q.no, Math.round((dx / d) * k), Math.round((ds / d) * k)]);
    }
    for (const q of list) this.litter(q, 0, 0);
  }
  /** Burning wrecks burn down to the end of their fuse. Those of friends go up here too, but only push what this game drives. */
  fuses(dt) {
    for (const c of [...this.streets.cars, ...this.cops, ...(this.rivals || []), ...this.away]) {
      if (!c.hurt?.dead) {
        c.burst = false;
        continue;
      }
      if (c.burst) continue;
      c.fuse ??= fuse(typeof c.id === 'number' ? c.id : (c.n ?? c.seed * 97));
      if ((c.fuse -= dt) <= 0) {
        c.burst = true;
        c.fuse = undefined;
        this.blast(c);
      }
    }
  }
  /** Traffic that was thrown into other traffic. */
  chain() {
    for (const { a, b, into, nx, ns } of this.streets.crashes.splice(0)) {
      const way = (c, x, s) => ({
        side: clamp((x * Math.cos(c.yaw) - s * Math.sin(c.yaw)) * 1.3, -1, 1),
        along: clamp((x * Math.sin(c.yaw) + s * Math.cos(c.yaw)) * 1.3, -1, 1),
      });
      this.dentCar(a, into, nx === undefined ? { side: 0, along: 1 } : way(a, -nx, -ns), 1);
      if (b) this.dentCar(b, into, way(b, nx, ns), 1);
      const f = Math.max(0, 1 - Math.hypot(a.x - this.g.player.lat, a.s - this.g.player.s) / 80) * clamp(into / 14);
      if (f > 0.08) this.g.player.emit('break', { kind: 'metal', f });
    }
  }
  /** Small things that were driven into. */
  smash(list, vx, vs) {
    if (!list.length) return;
    this.g.earn?.('smash', list.length);
    const p = this.g.player;
    let drag = 0;
    for (const t of list) {
      const G = GIVES[t.kind] || {};
      drag += G.drag || 0;
      this.litter(t, vx, vs);
      if (this.room) this.snapped.push([t.no, Math.round(vx), Math.round(vs)]);
      const k = G.water ? 'water' : (G.parts || [G.spill || 'metal'])[0];
      p.emit('break', { kind: { paper: 'soft', leaf: 'soft', cloth: 'soft', card: 'soft' }[k] || k, f: 0.35 + (G.drag || 0) * 0.2 });
    }
    p.d.v = p.v *= 1 - Math.min(0.3, (drag * 0.022) / Math.max(0.8, p.C.mass));
    p.emit('car', { f: Math.min(0.4, 0.08 + drag * 0.07), side: 0, light: drag < 1.5 });
    if (drag > 1.2) this.wanted('thing');
  }
  /** What spills out of a thing that broke. */
  litter(t, vx, vs) {
    const G = GIVES[t.kind] || {},
      o = { vx: vx * 0.55, vs: vs * 0.55 };
    for (const k of t.fly?.still ? G.parts || [] : []) this.bits.burst(k, t.x, 0.5, t.s, { ...o, n: undefined, wide: 1, big: 1 });
    if (G.spill) this.bits.burst(G.spill, t.x, 0.6, t.s, { ...o, n: G.bits });
    if (G.water) this.scene.jets.push({ x: t.x, s: t.s, t: 0 });
  }
  /** The player did something the police do not like. */
  wanted(what) {
    this.bad = true;
    if (this.force.heat > 0 && !(this.cool > 0)) {
      this.cool = what === 'thing' ? 0.6 : 0.35;
      this.force.add(what);
    }
  }
  /** They are looking for somebody else now: nobody follows any more. */
  forget() {
    if (this.chased) this.g.earn?.('escape');
    this.chased = false;
    this.force.calm();
    this.air.calm();
    for (const c of this.cops) Object.assign(c, { after: false, lights: false, rest: CALM, skill: 0.5, goal: null, order: null, duty: null });
  }
  /** Everybody with a siren comes after the player. */
  call() {
    this.chased = true;
    this.nextCop = 0;
  }
  /** The helicopter and the spikes. In a room every player would see others, so there are none. */
  overhead(dt, me) {
    const p = this.g.player,
      level = this.chased && !this.room && !this.done ? this.force.level : 0,
      said = this.air.step(dt, me, level, this.force.last);
    me.spotted = this.air.sees && this.chased;
    if (said === 'comes') this.g.ui.toast('A helicopter', 2.4, 'It cannot see below a roof, in an alley or in a tunnel');
    for (const c of this.cops) {
      if (!c.order?.hold) c.threw = false;
      if (level) this.strips.lay(c, me, level);
    }
    const hit = this.strips.step(dt, me);
    if (!hit.length) return;
    p.flat = p.flat || [];
    for (const i of hit)
      if (!p.flat.includes(i)) {
        p.flat.push(i);
        p.emit('break', { kind: 'glass', f: 0.5 });
        p.emit('life', { kind: 'thump', seed: 0.5, at: [0, 0] });
        this.bits.puff('dust', me.x, 0.3, me.s, { n: 2 });
        if (p.flat.length === 1) this.g.ui.toast('Spikes', 2.6, 'A petrol station or the paint shop changes tyres');
      }
  }
  /** Patrol cars come and go like traffic, a little way off. More are sent out when the heat rises. */
  patrol(dt, me) {
    this.cool = Math.max(0, (this.cool || 0) - dt);
    const base = this.amount.cops,
      want = base ? base + Math.min(LEVELS[this.force.level].extra, this.g.phone || this.room ? 1 : 3) : 0,
      T = this.type('t_police');
    if (T?.id !== 't_police') return;
    // No police, no chase.
    if (!base) this.force.calm();
    this.cops = this.cops.filter(c => Math.hypot(c.x - me.x, c.s - me.s) < (c.hurt?.dead ? 140 : c.after ? 600 : 330));
    while (this.cops.length > want) this.cops.pop();
    if (this.cops.length < want && (this.nextCop = (this.nextCop ?? 0) - dt) < 0) {
      this.nextCop = this.force.level > 2 ? 0.8 : 1.5;
      for (let k = 0; k < 12; k++) {
        const i = Math.floor(Math.random() * (N + 1)),
          j = Math.floor(Math.random() * (N + 1)),
          x = i * BLOCK,
          s = j * BLOCK,
          r = Math.hypot(x - me.x, s - me.s);
        if (r < 105 || r > 260 || !open(i, j, true) || j === RIVER) continue;
        const c = { x: x + 3, s: s + 30 };
        if ([...this.streets.cars, ...(this.rivals || [])].some(q => Math.hypot(q.x - c.x, q.s - c.s) < 9)) continue;
        this.cops.push(
          Object.assign(new Cop({ id: `cop${(this.nCop = (this.nCop || 0) + 1)}`, T, at: { ...c, yaw: 0 }, seed: this.nCop }), { n: 5e8 + this.nCop }),
        );
        break;
      }
    }
    const block = [me, ...this.streets.cars, ...(this.rivals || []), ...this.cops, ...this.away],
      ready = this.race.going && !this.done && !this.out;
    // They talk to each other: what one sees all know, and everybody gets a place of their own.
    const was = this.force.level;
    if (ready) this.force.step(dt, me, this.cops);
    if (this.force.level > was && was > 0)
      this.g.ui.toast(
        `Heat ${this.force.level}`,
        1.8,
        ['', '', 'A second car joins in', 'They try to cut you off', 'They block the road', 'Every car they have'][this.force.level],
      );
    for (const c of this.cops) {
      const n = ready ? c.watch(dt, me, this.bad) : null;
      if (n && !this.force.heat) this.force.add('wreck', true);
      // Whoever stops and waits is let go, by all of them. A wrecked police car ends nothing: others are on their way.
      // One car that falls behind ends nothing either, as long as others know where he is.
      if (n === false && !c.hurt?.dead) {
        const gave = c.why === 'stood';
        if (gave || !this.cops.some(q => q !== c && q.after && !q.hurt?.dead)) this.force.calm();
        if (gave) this.work.caught();
      }
      if (n && !this.chased) {
        this.chased = true;
        this.g.ui.toast('Police behind you', 2.4, 'Get out of sight and they give up');
      }
      c.drive(dt, me, block);
      if (c.hop > 0 || c.up !== undefined) c.over ??= 0;
    }
    if (this.chased && !this.force.heat)
      for (const c of this.cops) if (c.after) Object.assign(c, { after: false, lights: false, rest: CALM, skill: 0.5, goal: null, order: null, duty: null });
    if (this.chased && !this.force.heat && !this.cops.some(c => c.after)) {
      this.chased = false;
      this.force.calm();
      if (ready) {
        const lost = Math.abs(me.v) >= 1.5;
        this.g.ui.toast(lost ? 'You lost them' : 'They let you go', 2);
        if (lost) this.g.earn?.('escape');
      }
    }
    this.bad = false;
    const near = Math.min(
      1e3,
      ...[...this.cops.filter(c => c.after), ...this.away.filter(c => c.lights), ...(this.rivals || []).filter(r => r.lights && r.v > 6)].map(c =>
        Math.hypot(c.x - me.x, c.s - me.s),
      ),
    );
    this.g.audio.siren(near < 260 && !this.g.paused ? clamp(1 - near / 260) : 0);
  }
  /** Smoke, steam, fire and water, for as long as there is something to see. */
  fumes(dt) {
    const p = this.g.player,
      B = this.bits,
      few = B.few || 1,
      from = (x, y, s, yaw, len, h, v) => fume(B, dt, x, y, s, yaw, len, h, v);
    from(p.lat, p.y || 0, p.s, p.yaw, p.len, p.hurt, p.v, 0);
    for (const c of [...this.streets.cars, ...(this.rivals || []), ...this.cops, ...this.away, ...this.near])
      if (c.hurt && Math.abs(c.x - p.lat) < 130 && Math.abs(c.s - p.s) < 130)
        from(c.x, (c.y || 0) + (c.hop || 0), c.s, c.yaw, c.T.ln, c.hurt, c.hurt.dead ? 0 : c.v, 1);
    for (const j of this.scene.jets) {
      j.t += dt;
      const k = clamp((22 - j.t) / 4);
      if (Math.random() < dt * 60 * few) B.puff('water', j.x, 0.3, j.s, { vy: 9.5 * k, k: 1.2 });
      if (Math.random() < dt * 9 * few) B.puff('mist', j.x, 1.5, j.s, { k: k });
    }
    this.scene.jets = this.scene.jets.filter(j => j.t < 22);
    B.step(dt);
  }
  // ---------- the big map ----------
  /** Puts the marker somewhere, or takes it away. */
  aim(at) {
    this.mark = at ? spot(at) : null;
  }
  nudge([dx, dy]) {
    const m = this.mark || { x: this.g.player.lat, s: this.g.player.s };
    for (const far of [50, 100, 200]) {
      this.aim({ x: clamp(Math.round(m.x / 50) * 50 + dx * far, 0, SIZE), s: clamp(Math.round(m.s / 50) * 50 - dy * far, 0, SIZE) });
      const n = this.mark;
      if (n && (dx ? (n.x - m.x) * dx > 20 : (m.s - n.s) * dy > 20)) return;
    }
    this.mark = spot(m);
  }
  /** Sets the car down at the marker. Only while cruising alone. */
  get may() {
    return this.event === 'cruise' && !this.room && !!this.mark && !this.out;
  }
  jump() {
    if (!this.may) return false;
    const p = this.g.player;
    this.put(this.mark.x, this.mark.s, p.yaw);
    this.recover();
    this.mark = null;
    this.settle(20);
    this.cops = [];
    this.chased = false;
    this.force.calm();
    this.scene.at = null;
    return true;
  }
  atlas(c, w, h) {
    const p = this.g.player,
      R = this.race;
    return drawAtlas(c, w, h, {
      plan: this.flat,
      spots: this.done ? [] : [...this.spots, ...(R.gold ? [] : this.work.pins)],
      me: { x: p.lat, s: p.s, yaw: p.yaw },
      gates: this.done || R.gold ? [] : R.open('me').map(i => ({ ...R.gates[i], last: R.count('me') === R.goal - 1 })),
      mark: this.mark,
      rivals: this.rivals || [],
      friends: this.near,
      police: [...this.cops, ...this.away.filter(c => c.police)].filter(c => !c.hurt?.dead),
    });
  }

  /** Rivals never drive through each other. */
  part(list) {
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i],
          b = list[j],
          dx = b.x - a.x,
          ds = b.s - a.s,
          r = Math.hypot(dx, ds);
        if (r < 2.3 && r > 0.01) {
          const k = (2.3 - r) / 2 / r;
          a.x -= dx * k;
          a.s -= ds * k;
          b.x += dx * k;
          b.s += ds * k;
        }
      }
  }
  places() {
    const p = this.g.player,
      gold = !!this.race.gold,
      out = [{ id: 'me', x: p.lat, s: p.s, v: p.v, yaw: p.yaw, len: p.len }];
    for (const r of this.rivals || []) out.push(r);
    for (const f of this.friends.values()) {
      const r = this.race.racers.get(f.id);
      if (!r) continue;
      r.x = f.x;
      r.s = f.s;
      if (gold) out.push(f);
    }
    return out;
  }
  nearest(id, x, s) {
    let best = null,
      least = 1e9;
    for (const i of this.race.open(id)) {
      const q = this.race.gates[i],
        r = Math.hypot(q.x - x, q.s - s);
      if (r < least) {
        least = r;
        best = { i, x: q.x, s: q.s, r };
      }
    }
    return best;
  }

  news(e) {
    const g = this.g,
      R = this.race,
      who = R.racers.get(e.id)?.name,
      mine = e.id === 'me',
      room = this.room;
    if (R.gold && this.goldNews(e)) return;
    if (e.type === 'count') {
      g.ui.big(e.n);
      g.audio.chime();
    } else if (e.type === 'go') {
      g.ui.big('Go');
      g.audio.chime(2);
    } else if (e.type === 'gate' && mine) {
      g.audio.chime();
      const left = R.goal - e.n;
      g.ui.toast(e.lap ? `Lap ${e.lap + 1} of ${LAPS}` : left === 1 ? 'Now the finish' : `Gate ${e.n} of ${R.goal}`, 1.4);
      room?.send({ t: 'gate', gate: e.gate, n: e.n });
    } else if (e.type === 'finish') {
      if (mine) {
        room?.send({ t: 'finish', at: R.time });
        this.finish(e.place);
      } else if (!this.done) g.ui.toast(`${who} finished ${ord(e.place)}`, 2);
      if (this.done && room) this.table();
    } else if (e.type === 'late') this.finish(0);
  }
  /** What happens to the gold. True when that was the news. */
  goldNews(e) {
    const g = this.g,
      R = this.race,
      mine = e.id === 'me',
      side = R.sides.get('me'),
      who = mine ? 'You' : R.racers.get(e.id)?.name || 'Someone',
      ours = R.sides.get(e.id) === side,
      name = { cops: 'Cops', robbers: 'Robbers' };
    if (e.type === 'take') {
      g.audio.chime(mine ? 2 : 1);
      g.ui.toast(
        mine ? 'You have the gold' : ours ? `${who} has the gold` : `${who} took the gold`,
        3,
        mine ? (side === 'cops' ? 'Back to the bank with it' : 'Get it to the hideout') : ours ? 'Keep the others off' : 'Ram them until they lose it',
      );
    } else if (e.type === 'drop') g.ui.toast(mine ? 'You lost the gold' : `${who} lost the gold`, 2.4);
    else if (e.type === 'score') {
      g.audio.chime(2);
      g.ui.toast(`${name[e.side]} score`, 3, `Robbers ${R.score.robbers}, cops ${R.score.cops}`);
    } else if (e.type === 'end') this.finishGold(e.side);
    else return false;
    if (this.room && R.lead) this.sayGold();
    return true;
  }
  finishGold(won) {
    const g = this.g,
      R = this.race,
      side = R.sides.get('me'),
      me = won === side;
    this.done = true;
    g.audio.siren(0);
    g.audio.chime(2);
    this.result = { won: me, side, event: 'robbers' };
    g.earn?.('robbers', { side, won: me });
    const list = R.rank().map(r => [r.side === 'cops' ? 'Cop' : 'Robber', r.name, String(R.score[r.side]), r.id === 'me']);
    g.ui.finishTown({
      title:
        won === null
          ? 'Nobody blinked'
          : me
            ? side === 'cops'
              ? 'The gold is safe'
              : 'You got away with it'
            : side === 'cops'
              ? 'They got away'
              : 'Back in the vault',
      lead: `${EVENTS.robbers.name}: ${R.course.name}`,
      big: `${R.score[side]} : ${R.score[other(side)]}`,
      note: this.room
        ? this.room.host
          ? 'Play again and the sides change over'
          : `${this.room.boss} picks what comes next`
        : `You were ${side === 'cops' ? 'a cop' : 'a robber'}`,
      list,
      wait: !!this.room && !this.room.host,
    });
  }
  finish(place) {
    const g = this.g,
      R = this.race;
    g.grow?.('finish');
    if (place === 1) g.earn?.('win');
    this.done = true;
    for (const c of this.cops) c.after = c.lights = false;
    this.force.calm();
    this.chased = false;
    g.audio.siren(0);
    const t = R.racers.get('me').at,
      key = this.key(),
      old = g.set.best?.[key];
    if (t && (!old || t < old)) {
      (g.set.best || (g.set.best = {}))[key] = Math.round(t * 10) / 10;
      g.save();
    }
    this.result = { place, time: t, record: t && (!old || t < old), old };
    g.audio.chime(2);
    this.table();
  }
  table() {
    const R = this.race,
      { time, record, old } = this.result,
      place = time ? R.rank().findIndex(r => r.id === 'me') + 1 : 0;
    this.g.ui.finishTown({
      title: !time ? 'The clock won this one' : this.event === 'blitz' ? 'Made it' : place === 1 ? 'First across' : `${ord(place)} across`,
      lead: `${EVENTS[this.event].name}: ${R.course.name}`,
      big: time ? clock(time) : '',
      note:
        this.room && !this.room.host
          ? `${this.room.boss} picks what comes next`
          : record && old
            ? `Your best so far, by ${(old - time).toFixed(1)} s`
            : record
              ? 'Your first time on the board'
              : old
                ? `Your best is ${clock(old)}`
                : 'Nothing lost. Another go?',
      list: R.racers.size > 1 ? R.rank().map((r, i) => [ord(i + 1), r.name, r.at ? clock(r.at) : 'on the way', r.id === 'me']) : [],
      wait: !!this.room && !this.room.host,
    });
  }

  /** A friend told us they finished. */
  friendIn(id, place) {
    if (this.done) this.table();
    else this.g.ui.toast(`${this.friends.get(id)?.name || 'A friend'} finished ${ord(place)}`, 2);
  }

  /** The same event once more, or the next course. */
  again(step = 0) {
    const n = COURSES[this.event]?.length || 1;
    if (this.room) this.g.party.start(this.event, (((this.course + step) % n) + n) % n);
    else this.g.beginTown(this.event, this.course + step);
  }

  /** Back on the nearest open street, facing along it. */
  recover() {
    const p = this.g.player,
      x = p.lat,
      s = p.s;
    if (onHills(x)) {
      const r = onRoad(x, s),
        q = along(clamp(r.d, 6, 1e9)),
        back = Math.cos(p.yaw - q.yaw) < 0 ? Math.PI : 0,
        yaw = q.yaw + back;
      this.wet = 0;
      this.put(q.x + Math.cos(yaw) * 2.7, q.s - Math.sin(yaw) * 2.7, yaw);
      this.streets.cars = this.streets.cars.filter(c => Math.hypot(c.x - q.x, c.s - q.s) > 9);
      return;
    }
    let best = null,
      least = 1e9;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= N; j++)
        for (const north of [true, false]) {
          if (!open(i, j, north) || (north && j === RIVER)) continue;
          const along = clamp(north ? s - j * BLOCK : x - i * BLOCK, 16, 84),
            px = north ? i * BLOCK : i * BLOCK + along,
            ps = north ? j * BLOCK + along : j * BLOCK,
            r = Math.hypot(px - x, ps - s);
          if (r < least) {
            least = r;
            const base = north ? 0 : Math.PI / 2,
              yaw = Math.cos(p.yaw - base) >= 0 ? base : base + Math.PI,
              side = half(north ? i : j) > 7 ? 5 : 2.9;
            best = { x: px + Math.cos(yaw) * side, s: ps - Math.sin(yaw) * side, yaw };
          }
        }
    // In an event this puts the car back on the street, not back in the shop.
    const was = p.hurt;
    this.wet = 0;
    this.put(best.x, best.s, best.yaw);
    if (this.race?.course && !was.dead) {
      p.hurt = was;
      p.dent();
    }
    this.streets.cars = this.streets.cars.filter(c => Math.hypot(c.x - best.x, c.s - best.s) > 8);
  }

  // ---------- the picture ----------
  frame(dt) {
    const g = this.g,
      p = g.player,
      R = this.race,
      D = g.level.draw;
    if (this.level !== D) {
      this.level = D;
      this.scene.reach = D.view * 45;
      this.crowd.reach = Math.min(1.4, D.detail);
      this.scene.at = null;
    }
    this.scene.frame(dt, p.lat, p.s, this.streets.time);
    g.traffic.cars = [...this.streets.cars, ...(this.rivals || []), ...this.cops, ...this.away, ...this.near];
    if (dt > 0) this.fumes(dt);
    this.bits.draw(p.s);
    const c = g.cam,
      e = c.matrixWorld.elements,
      eye = {
        x: c.position.x,
        z: c.position.z,
        yaw: Math.atan2(-e[8], e[10]),
        down: Math.asin(clamp(e[9], -1, 1)),
        half: Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect),
        back: g.vw === 'cockpit',
      };
    this.living.frame(dt, p);
    this.heli.draw(dt, this.air, this.strips.list, p.s);
    {
      const far = this.air.here ? Math.hypot(this.air.x - p.lat, this.air.s - p.s, this.air.y) : 1e9;
      g.audio.rotor(g.paused || g.mode === 'menu' ? 0 : clamp(1 - far / 340));
    }
    this.crowd.draw(
      this.work.fares.length ? [...this.work.fares, ...this.people.list] : this.people.list,
      p.s,
      g.camInit ? { ...eye, yaw: NaN } : eye,
      this.living.souls,
      this.living.umbrellas,
      this.living.riders.list,
    );
    if ((this.lampT = (this.lampT || 0) - dt) < 0) {
      this.lampT = 0.25;
      p.lamp3 = this.city.lamps
        .filter(l => !l.down && Math.abs(l.x - p.lat) < 40 && Math.abs(l.s - p.s) < 40)
        .sort((a, b) => Math.hypot(a.x - p.lat, a.s - p.s) - Math.hypot(b.x - p.lat, b.s - p.s))
        .slice(0, 3);
    }
    const goals =
      g.mode === 'menu' || this.done || (R.gold && R.by === 'me' && !R.going)
        ? []
        : R.open('me').map(i => ({ ...R.gates[i], last: R.count('me') === R.goal - 1 }));
    this.scene.showGates(goals.length ? goals : this.work.rings.filter(q => Math.abs(q.x - p.lat) + Math.abs(q.s - p.s) < 420), p.s);
    if ((this.tell -= dt) < 0 && g.mode === 'town') {
      this.tell = g.phone ? 0.12 : 0.08;
      this.hud();
    }
  }
  camera(dt) {
    const g = this.g,
      p = g.player,
      c = g.cam,
      v = g.vw,
      m = p.m,
      sp = Math.abs(p.v),
      L = g.look,
      F = this.cam || (this.cam = {}),
      first = g.camInit;
    const near2 = (k, to, time) => {
      const f = F[k] || (F[k] = { at: to, speed: 0 });
      if (first) {
        f.at = to;
        f.speed = 0;
      }
      return follow(f, to, time, dt);
    };
    // The heading is followed the short way round.
    if (F.yaw === undefined || first) F.yaw = p.yaw;
    const turned = near2('swing', p.yaw, v === 'arcade' ? 0.24 : 0.34),
      y = p.y || 0,
      up = near2('up', y, 0.16);
    const sh = g.set.shake ? g.trauma * g.trauma : 0,
      t = g.time,
      nx = Math.sin(t * 37) * sh * 0.03,
      ny = Math.sin(t * 43 + 1) * sh * 0.03;
    const look = (px, py, pz, tx, ty, tz, roll = 0) => {
      c.position.set(px, py, pz);
      const dx = tx - px,
        dy = ty - py,
        dz = tz - pz;
      c.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) + ny, Math.atan2(-dx, -dz) + nx, roll);
    };
    let fov = 58;
    if (v === 'hood') {
      const W = m.M.windshield,
        hh = W.lo[1] + 0.36,
        dd = m.id === 'hauler' ? -W.lo[2] + 0.22 : -lerp(W.lo[2], W.hi[2], 0.45),
        f = [Math.sin(p.yaw), Math.cos(p.yaw)];
      look(p.lat + f[0] * dd, y + hh + p.heave, -f[1] * dd, p.lat + f[0] * 30, y + hh - 1.4 + Math.sin(p.tip + p.pitch) * 28, -f[1] * 30, p.roll * 0.6);
      c.rotation.y += L.yaw;
      c.rotation.x += L.pitch;
      fov = 64 + sp * 0.15;
    } else if (v === 'menu') {
      const a = 0.75 + Math.sin(t * 0.05) * 0.1,
        D = m.M.len * (innerWidth < innerHeight ? 2.2 : 1.45),
        side = innerWidth > 820 ? 0.19 : 0;
      look(p.lat - Math.sin(a) * D, 1.05, -Math.cos(a) * D * 0.8, p.lat, 0.7, 0);
      c.rotateY(side);
      fov = 42;
    } else if (v === 'cine') {
      const a = t * 0.16,
        D = 8.5 + Math.sin(t * 0.11) * 2.5;
      look(p.lat + Math.sin(a) * D, y + 1.3 + (1 + Math.sin(t * 0.09)) * 1.7, Math.cos(a) * D, p.lat, y + 0.8, 0);
      fov = 46;
    } else {
      const ar = v === 'arcade',
        tall = m.M.dim[1];
      let D = (ar ? m.M.len * 0.5 + 3.5 : m.M.len * 0.5 + 4.9) + sp * 0.02 + near2('pull', clamp(p.a * 0.075, -0.5, 0.7) + g.tank.on * 0.9, 0.5);
      const H = ar ? tall * 1.02 + 0.35 : tall + 1.15,
        back = turned - L.yaw,
        f = [Math.sin(back), Math.cos(back)];
      // Stay out of the houses: come closer when one is in the way.
      for (let r = 1.6; r < D; r += 0.5) {
        let hit = false;
        for (const o of near(this.city, p.lat - f[0] * r, p.s - f[1] * r, 1))
          if (o.w && o.h > H && Math.abs(p.lat - f[0] * r - o.x) < o.w / 2 + 0.35 && Math.abs(p.s - f[1] * r - o.s) < o.d / 2 + 0.35) {
            hit = true;
            break;
          }
        if (hit) {
          D = Math.max(1.6, r - 0.5);
          break;
        }
      }
      if (F.D === undefined || first) F.D = D;
      F.D = D < F.D ? damp(F.D, D, 14, dt) : damp(F.D, D, 2.5, dt);
      D = F.D;
      const ahead = Math.abs(L.yaw) > 0.3 ? 0 : ar ? 16 : 9,
        e = near2('look', p.yaw, 0.2);
      look(p.lat - f[0] * D, up + H, f[1] * D, p.lat + Math.sin(e) * ahead, up + (ar ? H * 0.72 : 1.25), -Math.cos(e) * ahead);
      c.rotation.x += L.pitch * 0.6;
      c.rotation.z = near2('tilt', p.roll * 0.3, 0.3);
      fov = (ar ? 54 : 57) + sp * 0.3 + near2('rush', g.tank.on * 11, 0.5);
    }
    const asp = g.cv.clientWidth / Math.max(1, g.cv.clientHeight);
    if (asp < 1) fov = Math.min(88, fov * 1.3);
    c.fov = first ? fov : damp(c.fov, fov, 4, dt);
    c.aspect = asp || 1;
    g.camInit = false;
  }

  /** The plan of the city, drawn once from above: north is up. */
  drawPlan() {
    this.flat = plan(this.city);
    const K = (this.K = this.g.phone ? 1 : 1.5),
      S = Math.round((SIZE + EDGE * 2) * K),
      c = (this.plan = document.createElement('canvas'));
    c.width = S + WEST * K;
    c.height = S;
    ink(c.getContext('2d'), this.flat, (x, s) => [(x + EDGE + WEST) * K, (SIZE + EDGE - s) * K], K);
    inkHills(c.getContext('2d'), (x, s) => [(x + EDGE + WEST) * K, (SIZE + EDGE - s) * K], K);
  }
  hud() {
    const g = this.g,
      p = g.player,
      R = this.race,
      goal = this.done ? null : this.nearest('me', p.lat, p.s) || this.work.goal(p) || this.toMark(),
      rank = R.racers.size > 1 && (R.course || this.event !== 'cruise') ? R.rank().findIndex(r => r.id === 'me') + 1 : 0,
      n = R.count('me');
    const lines =
      this.event === 'cruise'
        ? this.work.lines || { head: '', sub: '' }
        : R.gold
          ? { head: clock(R.left), sub: `Robbers ${R.score.robbers}, cops ${R.score.cops}`, late: R.left < 20 }
          : {
              head: R.left !== null ? clock(R.left) : `${ord(rank)}`,
              sub:
                this.event === 'circuit'
                  ? `Lap ${Math.min(LAPS, Math.floor(n / R.gates.length) + 1)} of ${LAPS}`
                  : `Gate ${Math.min(n + 1, R.goal)} of ${R.goal}`,
              late: R.left !== null && R.left < 15,
            };
    g.ui.town({
      ...lines,
      of: rank && !R.gold ? R.racers.size : 0,
      turn: goal ? angle(Math.atan2(goal.x - p.lat, goal.s - p.s) - p.yaw + g.look.yaw) : null,
      far: goal ? goal.r : 0,
      map: this,
      hurt: g.set.damage === 'off' ? 0 : p.hurt.all,
      chased: this.chased,
      heat: this.chased ? this.force.level : 0,
      hidden: this.chased && !this.force.seen && this.force.dark > 1.5,
      cash: this.work.cash,
    });
  }
  toMark() {
    const m = this.mark,
      p = this.g.player;
    if (!m) return null;
    const r = Math.hypot(m.x - p.lat, m.s - p.s);
    if (r < HERE) {
      this.mark = null;
      this.g.ui.toast('You are there', 2);
      return null;
    }
    return { x: m.x, s: m.s, r };
  }
  /** Bank, hideout and gold, for both maps. */
  get spots() {
    const R = this.race;
    return R?.gold
      ? [
          { ...R.bank, col: '#5aa2ff', sign: 'B' },
          { ...R.hide, col: '#ff8a3a', sign: 'H' },
          { x: R.gold.x, s: R.gold.s, col: '#ffd84a', sign: 'G' },
        ]
      : [];
  }
  /** Draws the corner map with the player's heading up. */
  paint(x) {
    const p = this.g.player,
      me = { x: p.lat, s: p.s, yaw: p.yaw },
      K = this.K,
      { w: W, h: H, r: round } = PLATE,
      z = H / SPAN / K,
      R = this.race,
      u = H / 300;
    x.save();
    x.clearRect(0, 0, W, H);
    x.beginPath();
    x.roundRect(1, 1, W - 2, H - 2, round);
    x.clip();
    x.fillStyle = INK.land;
    x.fillRect(0, 0, W, H);
    x.translate(W / 2, H * LOW);
    x.save();
    x.rotate(-p.yaw);
    x.scale(z, z);
    x.drawImage(this.plan, -(p.lat + EDGE + WEST) * K, -(SIZE + EDGE - p.s) * K);
    x.restore();
    const dot = (at, r, col, ring, rim) => {
      const q = onPlate(me, at, (rim ?? r + 3) * u);
      if (q.out && rim === undefined) return null;
      x.beginPath();
      x.arc(q.x, q.y, r * u * (q.out ? 0.85 : 1), 0, 7);
      x.fillStyle = col;
      x.fill();
      if (ring) {
        x.lineWidth = 2.5 * u;
        x.strokeStyle = ring;
        x.stroke();
      }
      return q;
    };
    // Where the police last saw him, while they have lost him.
    if (this.chased && !this.force.seen && this.force.last) {
      const q = onPlate(me, this.force.last, 13 * u);
      x.beginPath();
      x.arc(q.x, q.y, q.out ? 9 * u : 46 * u, 0, 7);
      x.fillStyle = 'rgba(90,140,255,.28)';
      x.fill();
    }
    if (this.done) {
      /* nothing to reach */
    } else if (R.gold)
      for (const q of this.spots) {
        const at = dot(q, 11, q.col, '#0a0e1a', 14);
        x.fillStyle = '#0a0e1a';
        x.font = `800 ${14 * u}px Overpass, sans-serif`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(q.sign, at.x, at.y + u);
      }
    else {
      // Places and work near by, and the next stop of a job wherever it is.
      for (const q of this.work.pins) {
        const at = dot(q, q.sign ? 9 : 11, q.col, '#0a0e1a', q.rim ? 14 : undefined);
        if (!at || !q.sign) continue;
        x.fillStyle = '#0a0e1a';
        x.font = `800 ${12 * u}px Overpass, sans-serif`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(q.sign, at.x, at.y + u);
      }
      for (const i of R.open('me')) dot(R.gates[i], 10, R.count('me') === R.goal - 1 ? '#4dff9a' : '#ffb54a', '#0a0e1a', 13);
    }
    if (this.mark) dot(this.mark, 9, '#ffb54a', '#fff', 13);
    for (const c of [...this.cops, ...this.away.filter(c => c.police)]) if (!c.hurt?.dead) dot(c, 7, c.after || c.lights ? '#ff4a3a' : '#5aa2ff', '#0a0e1a');
    const side = r => (R.sides ? (R.sides.get(r.id) === 'cops' ? '#5aa2ff' : '#ff8a3a') : `rgb(${r.col.map(v => (90 + v * 200) | 0)})`);
    for (const r of this.rivals || []) if (!r.hurt?.dead) dot(r, 8, side(r), '#0a0e1a');
    for (const f of this.near) dot(f, 9, side(f), '#fff', 12);
    {
      const q = onPlate(me, { x: p.lat, s: p.s + 1e5 }, 13 * u);
      x.fillStyle = '#f4efe2';
      x.strokeStyle = 'rgba(10,14,26,.9)';
      x.lineWidth = 4 * u;
      x.font = `800 ${17 * u}px Overpass, sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.strokeText('N', q.x, q.y);
      x.fillText('N', q.x, q.y);
    }
    x.fillStyle = '#fff';
    x.strokeStyle = '#0a0e1a';
    x.lineWidth = 3 * u;
    x.beginPath();
    x.moveTo(0, -13 * u);
    x.lineTo(9 * u, 11 * u);
    x.lineTo(0, 6 * u);
    x.lineTo(-9 * u, 11 * u);
    x.closePath();
    x.stroke();
    x.fill();
    x.restore();
  }
}
export { EVENTS, COURSES, CHOICES };
