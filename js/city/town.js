// Downtown: puts the city's rules and its picture together and runs the events.
import * as THREE from 'three';
import { G, clamp, lerp, damp, flat } from '../core.js';
import { follow } from '../motion.js';
import { TYPES } from '../traffic.js';
import { BLOCK, SIZE, N, half, open, buildCity, near, ground, district, BROKEN, RIVER, BANK } from './map.js';
import { roam, newRoam, FREE } from './roam.js';
import { Streets } from './streets.js';
import { People } from './people.js';
import { Race, grid, EVENTS, COURSES, LAPS } from './race.js';
import { Rival, RIVALS } from './rival.js';
import { CityScene } from './scene.js';
import { Crowd } from './crowd.js';

/** Downtown as a place: the sky, lamps and colours it prefers. */
export const DOWNTOWN = { id: 'downtown', name: 'Downtown', sub: 'Lake on one side, trouble on the other', city: 1, night: 0, sky: 'day', weather: 'clear', lamp: [1.15, .78, .46], barrier: 0, P: [0, 40, 0, 900], Q: [0, 1, 0, 0], ground: [6, 6, 6], tint: [.6, .6, .6], grade: { sh: [.94, .98, 1.08], hi: [1.08, 1.02, .95], sat: 1.16, con: .28 } };
const HOURS = { cruise: 'day', blitz: 'golden', checkpoint: 'day', circuit: 'dusk' };
/** Which traffic model stands in for each player car when it is seen from outside. */
export const STANDIN = { sedan: 't_sedan', wagon: 't_wagon', muscle: 't_sedan', touring: 't_modern', compact: 't_compact', cab: 't_cab', hauler: 't_hauler', concept: 't_luxe' };
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
export const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export class Town {
  constructor(game) { this.g = game; this.on = false; this.event = 'cruise'; this.course = 0; this.friends = new Map(); }
  async load() {
    if (this.ready) return this.ready;
    return this.ready = (async () => {
      this.city = buildCity(); this.scene = new CityScene(this.g.world, this.city); this.scene.build(); this.crowd = new Crowd(this.scene.group); await this.crowd.load(this.g.phone ? 26 : 60);
      this.streets = new Streets(this.g.traffic.types || TYPES); this.people = new People(this.city); this.drawPlan();
    })().catch(e => { this.ready = null; throw e; });
  }
  /** The friends to draw and bump into: those heard of in the last few seconds. */
  get near() { const now = this.room?.now() ?? 0; return [...this.friends.values()].filter(f => f.T && now - f.at < 5000); }
  /** Brings in every friend of this event who is not here yet. */
  meet() {
    const R = this.race, room = this.room, slots = R.course && grid(R.course, 6), all = room.others(), begun = room.going;
    for (const f of all) {
      if (!R.racers.has(f.id)) R.add(f.id, f.name); if (this.friends.has(f.id)) continue;
      this.friends.set(f.id, f); f.T = this.type(STANDIN[f.car]); f.col = f.paint.map(v => clamp(+v || 0, 0, 1)); f.list.length = 0; f.at = room.now(); f.v = 0;
      if (slots && !begun) { const q = slots[room.place(f.id)] || slots[5]; Object.assign(f, { x: q.x, s: q.s, yaw: q.yaw, y: 0, tip: 0 }); } else f.at = -1e9;
    }
  }
  get amount() { const k = this.g.set.traffic ?? 1, p = this.g.phone ? .55 : 1; return { cars: this.room ? 0 : Math.round(30 * k * p), parked: this.room ? 0 : Math.round(10 * p), people: Math.round((this.g.phone ? 20 : 44) * Math.min(1.2, .4 + k * .6)) }; }

  /** Switches the world over. Nothing of the expressway is drawn while the city is on. */
  enter() {
    const g = this.g; if (this.on) return; this.on = true; flat(true); this.scene.show(true); g.world.away(true); g.traffic.clear(); g.player.free = true; g.player.y = g.player.tip = 0; this.r = newRoam();
  }
  leave() { if (!this.on) return; const g = this.g; this.on = false; this.wet = 0; flat(false); this.scene.show(false); this.crowd.hide(); g.world.away(false); g.player.free = false; g.player.y = g.player.tip = 0; g.traffic.clear(); g.traffic.cars = []; this.race = null; g.ui.town(null); }

  /** Puts the player's car somewhere, still and clean. */
  put(x, s, yaw, v = 0) { const p = this.g.player; p.place(s, 0, v); p.lat = x; p.yaw = yaw; p.y = p.tip = 0; p.set = v; p.d.yaw = 0; p.marks.lift(); this.r = newRoam(); this.r.y = ground(x, s); this.cam = null; this.g.camInit = true; }
  /** A quiet corner by the river for the menu. */
  pose() { this.enter(); this.race = new Race('cruise'); this.put(500 + 4.6, 636, 0, 0); this.settle(); }
  settle(clear = 26) { const p = this.g.player, n = this.amount; this.streets.cars = []; this.people.list = []; for (let k = 0; k < 6; k++) this.streets.fill(p.lat, p.s, n.cars, { clear, parked: n.parked }); for (let k = 0; k < 8; k++) this.people.fill(p.lat, p.s, n.people, { clear: 6, far: 120 }); this.refill = 0; }

  begin(event, course = this.course, stay = false) {
    this.enter(); const g = this.g; this.event = EVENTS[event] ? event : 'cruise'; this.course = course; const R = this.race = new Race(this.event, course), room = this.room;
    R.add('me', 'You'); this.rivals = []; this.friends = new Map(); this.given = 0;
    if (R.course) {
      const alone = !room && this.event !== 'blitz', slots = grid(R.course, 6), mine = room ? room.slot() : alone ? 5 : 0, at = slots[mine];
      this.put(at.x, at.s, at.yaw);
      if (alone) this.rivals = RIVALS.map(([name, skill, col], i) => { R.add(name); const T = this.type(['t_sedan', 't_compact', 't_hatch', 't_suv', 't_cab'][i]); return new Rival({ id: name, name, T, col, skill, at: slots[i] }); });
    } else if (!stay) this.put(room ? 503 + (room.slot() % 2) * -6 : 503, 240 - (room ? room.slot() * 8 : 0), 0);
    if (room) this.meet();
    this.wet = 0; if (!stay) this.settle(R.course ? 75 : 26); this.done = false; this.best = g.set.best?.[this.key()] ?? null; g.auto = null; this.tell = 0;
  }
  get hour() { return this.g.mode === 'menu' ? 'golden' : HOURS[this.event]; }
  key() { return `${this.event}-${(this.race?.course?.name || '').toLowerCase().replace(/\W+/g, '-')}`; }
  type(id) { const list = this.g.traffic.types; return list.find(t => t.id === id) || list.find(t => t.id === 't_sedan') || list[0]; }

  // ---------- one step of 1/120 s ----------
  step(dt, input, grip) {
    const g = this.g, p = g.player, R = this.race, d = p.d, menu = g.mode === 'menu', room = this.room, hold = menu || !R.going || this.done || !!room && !room.going;
    Object.assign(d, { car: p.id, v: p.v, held: 0 }); const at = { x: p.lat, s: p.s, yaw: p.yaw }, size = { len: p.len, wid: p.wid, mass: p.C.mass };
    const inp = hold ? { ...FREE, brk: menu || Math.abs(p.v) < .2 ? 0 : .8 } : input, friends = this.near, solid = [...this.streets.cars, ...(this.rivals || []), ...friends];
    const vx0 = p.v * Math.sin(p.yaw), vs0 = p.v * Math.cos(p.yaw);
    const hits = roam(d, at, this.r, inp, { grip, setup: p.setup, assists: { steerHelp: p.steerHelp, curveHelp: 1 }, city: this.city, cars: solid, size }, dt);
    p.odo += Math.hypot(at.x - p.lat, at.s - p.s);
    Object.assign(p, { lat: at.x, s: at.s, yaw: at.yaw, v: d.v, set: 0, steer: d.steer, thr: d.thr, brk: d.brk, gear: d.gear, rpm: d.rpm, y: this.r.y, tip: this.r.tip, a: damp(p.a, d.ax, 9, dt), vWorld: d.v });
    p.slip = damp(p.slip, Math.max(0, d.slip - 4) * .12 + (inp.hand && p.v > 6 ? 1 : 0), 8, dt); p.contact = Math.max(0, p.contact - dt * 4); p.scrape = 0;
    for (const h of hits) { if (p.contact < .1 || h.f > .4) p.emit(h.type === 'land' ? 'wall' : h.type, { f: h.f * (h.type === 'land' ? .6 : 1), side: 0 }); p.contact = 1; }
    const n = this.scene.knock(at, size, vx0, vs0); if (n) p.emit('car', { f: .12 + n * .04, side: 0, light: true });
    if (this.r.fell && !this.wet) { this.wet = .9; g.ui.toast('Splash. Back on the road in a moment.', 1.6); } if (this.wet) { this.wet -= dt; d.v = p.v *= .96; if (this.wet <= 0) { this.wet = 0; g.recover(); } }
    // Everyone else.
    const me = { x: p.lat, s: p.s, yaw: p.yaw, v: p.v, len: p.len, wid: p.wid }, others = [me, ...(this.rivals || []), ...friends];
    this.streets.step(dt, others);
    if (this.rivals?.length) { const block = [me, ...this.streets.cars, ...this.rivals]; for (const r of this.rivals) { const goal = this.nearest(r.id, r.x, r.s); if (goal && r.want !== goal.i) { r.want = goal.i; r.aim = { x: goal.x, s: goal.s }; } r.step(dt, goal ? r.aim : null, block, R.going); } this.part(this.rivals); }
    this.even = !this.even; if (this.even) this.people.step(dt * 2, [...others, ...this.streets.cars.filter(c => c.hit > 0 || Math.hypot(c.ox, c.os) > 1.5).map(c => ({ x: c.x, s: c.s, yaw: c.yaw, v: c.hit > 0 ? Math.hypot(c.vx, c.vs) : c.v, len: c.T.ln, wid: c.T.wd }))]);
    if ((this.refill -= dt) < 0) { this.refill = .4; const m = this.amount; this.streets.fill(p.lat, p.s, m.cars, { parked: m.parked }); this.people.fill(p.lat, p.s, m.people); }
    // In a room the event runs on real time, so pausing or a slow computer wins nothing.
    let gone = dt; if (room) { room.move({ x: p.lat, s: p.s, yaw: p.yaw, v: p.v, y: p.y, tip: p.tip, brake: p.brk > .1, blink: 0 }); if (!room.going) gone = 0; else { room.since ??= room.now(); const t = (room.now() - room.since) / 1000; gone = t - this.given; this.given = t; } }
    if (!menu && gone > 0) for (const e of R.step(gone, this.places())) this.news(e);
  }
  /** Rivals never drive through each other. */
  part(list) { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, ds = b.s - a.s, r = Math.hypot(dx, ds); if (r < 2.3 && r > .01) { const k = (2.3 - r) / 2 / r; a.x -= dx * k; a.s -= ds * k; b.x += dx * k; b.s += ds * k; } } }
  places() { const p = this.g.player, out = [{ id: 'me', x: p.lat, s: p.s }]; for (const r of this.rivals || []) out.push(r); for (const f of this.friends.values()) { const r = this.race.racers.get(f.id); if (r) { r.x = f.x; r.s = f.s; } } return out; }
  nearest(id, x, s) { let best = null, least = 1e9; for (const i of this.race.open(id)) { const q = this.race.gates[i], r = Math.hypot(q.x - x, q.s - s); if (r < least) { least = r; best = { i, x: q.x, s: q.s, r }; } } return best; }

  news(e) {
    const g = this.g, R = this.race, who = R.racers.get(e.id)?.name, mine = e.id === 'me', room = this.room;
    if (e.type === 'count') { g.ui.big(e.n); g.audio.chime(); } else if (e.type === 'go') { g.ui.big('Go'); g.audio.chime(2); }
    else if (e.type === 'gate' && mine) { g.audio.chime(); const left = R.goal - e.n; g.ui.toast(e.lap ? `Lap ${e.lap + 1} of ${LAPS}` : left === 1 ? 'Now the finish' : `Gate ${e.n} of ${R.goal}`, 1.4); room?.send({ t: 'gate', gate: e.gate, n: e.n }); }
    else if (e.type === 'finish') { if (mine) { room?.send({ t: 'finish', at: R.time }); this.finish(e.place); } else if (!this.done) g.ui.toast(`${who} finished ${ord(e.place)}`, 2); if (this.done && room) this.table(); }
    else if (e.type === 'late') this.finish(0);
  }
  finish(place) {
    const g = this.g, R = this.race; this.done = true; const t = R.racers.get('me').at, key = this.key(), old = g.set.best?.[key];
    if (t && (!old || t < old)) { (g.set.best || (g.set.best = {}))[key] = Math.round(t * 10) / 10; g.save(); }
    this.result = { place, time: t, record: t && (!old || t < old), old }; g.audio.chime(2); this.table();
  }
  table() { const R = this.race, { time, record, old } = this.result, place = time ? R.rank().findIndex(r => r.id === 'me') + 1 : 0; this.g.ui.finishTown({ title: !time ? 'The clock won this one' : this.event === 'blitz' ? 'Made it' : place === 1 ? 'First across' : `${ord(place)} across`, lead: `${EVENTS[this.event].name}: ${R.course.name}`, big: time ? clock(time) : '', note: this.room && !this.room.host ? `${this.room.boss} picks what comes next` : record && old ? `Your best so far, by ${(old - time).toFixed(1)} s` : record ? 'Your first time on the board' : old ? `Your best is ${clock(old)}` : 'Nothing lost. Another go?', list: R.racers.size > 1 ? R.rank().map((r, i) => [ord(i + 1), r.name, r.at ? clock(r.at) : 'on the way', r.id === 'me']) : [], wait: !!this.room && !this.room.host }); }

  /** A friend told us they finished. */
  friendIn(id, place) { if (this.done) this.table(); else this.g.ui.toast(`${this.friends.get(id)?.name || 'A friend'} finished ${ord(place)}`, 2); }

  /** The same event once more, or the next course. */
  again(step = 0) { const n = COURSES[this.event]?.length || 1; if (this.room) this.g.party.start(this.event, (((this.course + step) % n) + n) % n); else this.g.beginTown(this.event, this.course + step); }

  /** Back on the nearest open street, facing along it. */
  recover() {
    const p = this.g.player, x = p.lat, s = p.s; let best = null, least = 1e9;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const north of [true, false]) {
      if (!open(i, j, north) || north && j === RIVER) continue; const along = clamp(north ? s - j * BLOCK : x - i * BLOCK, 16, 84), px = north ? i * BLOCK : i * BLOCK + along, ps = north ? j * BLOCK + along : j * BLOCK, r = Math.hypot(px - x, ps - s);
      if (r < least) { least = r; const base = north ? 0 : Math.PI / 2, yaw = Math.cos(p.yaw - base) >= 0 ? base : base + Math.PI, side = half(north ? i : j) > 7 ? 5 : 2.9; best = { x: px + Math.cos(yaw) * side, s: ps - Math.sin(yaw) * side, yaw }; }
    }
    this.wet = 0; this.put(best.x, best.s, best.yaw); this.streets.cars = this.streets.cars.filter(c => Math.hypot(c.x - best.x, c.s - best.s) > 8);
  }

  // ---------- the picture ----------
  frame(dt) {
    const g = this.g, p = g.player, R = this.race, D = g.level.draw; if (this.level !== D) { this.level = D; this.scene.reach = D.view * 45; this.crowd.reach = Math.min(1.4, D.detail); this.scene.at = null; }
    this.scene.frame(dt, p.lat, p.s, this.streets.time);
    g.traffic.cars = [...this.streets.cars, ...(this.rivals || []), ...this.near];
    this.crowd.draw(this.people.list, p.s, g.cam.position);
    if ((this.lampT = (this.lampT || 0) - dt) < 0) { this.lampT = .25; p.lamp3 = this.city.lamps.filter(l => Math.abs(l.x - p.lat) < 40 && Math.abs(l.s - p.s) < 40).sort((a, b) => Math.hypot(a.x - p.lat, a.s - p.s) - Math.hypot(b.x - p.lat, b.s - p.s)).slice(0, 3); }
    const goals = g.mode === 'menu' || this.done ? [] : R.open('me').map(i => ({ ...R.gates[i], last: R.count('me') === R.goal - 1 })); this.scene.showGates(goals, p.s);
    if ((this.tell -= dt) < 0 && g.mode === 'town') { this.tell = .08; this.hud(); }
  }
  camera(dt) {
    const g = this.g, p = g.player, c = g.cam, v = g.vw, m = p.m, sp = Math.abs(p.v), L = g.look, F = this.cam || (this.cam = {}), first = g.camInit;
    const near2 = (k, to, time) => { const f = F[k] || (F[k] = { at: to, speed: 0 }); if (first) { f.at = to; f.speed = 0; } return follow(f, to, time, dt); };
    // The heading is followed the short way round.
    if (F.yaw === undefined || first) F.yaw = p.yaw; const turned = near2('swing', p.yaw, v === 'arcade' ? .24 : .34), y = p.y || 0, up = near2('up', y, .16);
    const sh = g.set.shake ? g.trauma * g.trauma : 0, t = g.time, nx = Math.sin(t * 37) * sh * .03, ny = Math.sin(t * 43 + 1) * sh * .03;
    const look = (px, py, pz, tx, ty, tz, roll = 0) => { c.position.set(px, py, pz); const dx = tx - px, dy = ty - py, dz = tz - pz; c.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) + ny, Math.atan2(-dx, -dz) + nx, roll); };
    let fov = 58;
    if (v === 'hood') { const W = m.M.windshield, hh = W.lo[1] + .36, dd = m.id === 'hauler' ? -W.lo[2] + .22 : -lerp(W.lo[2], W.hi[2], .45), f = [Math.sin(p.yaw), Math.cos(p.yaw)]; look(p.lat + f[0] * dd, y + hh + p.heave, -f[1] * dd, p.lat + f[0] * 30, y + hh - 1.4 + Math.sin(p.tip + p.pitch) * 28, -f[1] * 30, p.roll * .6); c.rotation.y += L.yaw; c.rotation.x += L.pitch; fov = 64 + sp * .15; }
    else if (v === 'menu') { const a = .75 + Math.sin(t * .05) * .1, D = m.M.len * (innerWidth < innerHeight ? 2.2 : 1.45), side = innerWidth > 820 ? .19 : 0; look(p.lat - Math.sin(a) * D, 1.05, -Math.cos(a) * D * .8, p.lat, .7, 0); c.rotateY(side); fov = 42; }
    else if (v === 'cine') { const a = t * .16, D = 8.5 + Math.sin(t * .11) * 2.5; look(p.lat + Math.sin(a) * D, y + 1.3 + (1 + Math.sin(t * .09)) * 1.7, Math.cos(a) * D, p.lat, y + .8, 0); fov = 46; }
    else {
      const ar = v === 'arcade', tall = m.M.dim[1]; let D = (ar ? m.M.len * .5 + 3.5 : m.M.len * .5 + 4.9) + sp * .02 + near2('pull', clamp(p.a * .075, -.5, .7), .5); const H = ar ? tall * 1.02 + .35 : tall + 1.15, back = turned - L.yaw, f = [Math.sin(back), Math.cos(back)];
      // Stay out of the houses: come closer when one is in the way.
      for (let r = 1.6; r < D; r += .5) { let hit = false; for (const o of near(this.city, p.lat - f[0] * r, p.s - f[1] * r, 1)) if (o.w && o.h > H && Math.abs(p.lat - f[0] * r - o.x) < o.w / 2 + .35 && Math.abs(p.s - f[1] * r - o.s) < o.d / 2 + .35) { hit = true; break; } if (hit) { D = Math.max(1.6, r - .5); break; } }
      if (F.D === undefined || first) F.D = D; F.D = D < F.D ? damp(F.D, D, 14, dt) : damp(F.D, D, 2.5, dt); D = F.D;
      const ahead = Math.abs(L.yaw) > .3 ? 0 : ar ? 16 : 9, e = near2('look', p.yaw, .2); look(p.lat - f[0] * D, up + H, f[1] * D, p.lat + Math.sin(e) * ahead, up + (ar ? H * .72 : 1.25), -Math.cos(e) * ahead); c.rotation.x += L.pitch * .6; c.rotation.z = near2('tilt', p.roll * .3, .3); fov = (ar ? 54 : 57) + sp * .3;
    }
    const asp = g.cv.clientWidth / Math.max(1, g.cv.clientHeight); if (asp < 1) fov = Math.min(88, fov * 1.3); c.fov = first ? fov : damp(c.fov, fov, 4, dt); c.aspect = asp || 1; g.camInit = false;
  }

  /** The plan of the city, drawn once from above: north is up. */
  drawPlan() {
    const c = this.plan = document.createElement('canvas'), K = this.K = .5, O = this.O = 260, S = (SIZE + O * 2) * K; c.width = c.height = S; const x = c.getContext('2d'), X = v => (v + O) * K, Y = v => (SIZE + O - v) * K, rect = (a, b, s0, s1, col) => { x.fillStyle = col; x.fillRect(X(a), Y(s1), (b - a) * K, (s1 - s0) * K); };
    rect(-O, SIZE + O, -O, SIZE + O, '#171d2e'); rect(1016, 1032, -O, SIZE + O, '#8d7b57'); rect(1032, SIZE + O, -O, SIZE + O, '#1f4a63'); rect(-O, SIZE + O, BANK[0], BANK[1], '#1f4a63'); rect(609, 791, 109, 291, '#24452f');
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (district(i, j) === 'plaza') rect(i * 100 + 12, i * 100 + 88, j * 100 + 12, j * 100 + 88, '#3a3c48');
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const north of [true, false]) if (open(i, j, north) || north && i === BROKEN && j === RIVER) { const w = half(north ? i : j) + 2; if (north) rect(i * 100 - w, i * 100 + w, j * 100 - w, j * 100 + 100 + w, '#7d859c'); else rect(i * 100 - w, i * 100 + 100 + w, j * 100 - w, j * 100 + w, '#7d859c'); }
    rect(BROKEN * 100 - 9, BROKEN * 100 + 9, 543, 557, '#1f4a63');
  }
  hud() {
    const g = this.g, p = g.player, R = this.race, goal = this.done ? null : this.nearest('me', p.lat, p.s), rank = R.racers.size > 1 ? R.rank().findIndex(r => r.id === 'me') + 1 : 0, n = R.count('me');
    const lines = this.event === 'cruise' ? { head: '', sub: '' } : { head: R.left !== null ? clock(R.left) : `${ord(rank)}`, sub: this.event === 'circuit' ? `Lap ${Math.min(LAPS, Math.floor(n / R.gates.length) + 1)} of ${LAPS}` : `Gate ${Math.min(n + 1, R.goal)} of ${R.goal}`, late: R.left !== null && R.left < 15 };
    g.ui.town({ ...lines, of: rank ? R.racers.size : 0, turn: goal ? angle(Math.atan2(goal.x - p.lat, goal.s - p.s) - p.yaw + g.look.yaw) : null, far: goal ? goal.r : 0, map: this });
  }
  /** Draws the little map with the player's heading up. */
  paint(x, W) {
    const p = this.g.player, K = this.K, O = this.O, z = W / 150, R = this.race; x.save(); x.clearRect(0, 0, W, W); x.beginPath(); x.arc(W / 2, W / 2, W / 2 - 1, 0, 7); x.clip(); x.fillStyle = '#101626'; x.fillRect(0, 0, W, W); x.translate(W / 2, W * .62); x.rotate(-p.yaw); x.scale(z, z);
    x.drawImage(this.plan, -(p.lat + O) * K, -(SIZE + O - p.s) * K);
    const dot = (px, ps, r, col) => { x.fillStyle = col; x.beginPath(); x.arc((px - p.lat) * K, (p.s - ps) * K, r, 0, 7); x.fill(); };
    if (!this.done) for (const i of R.open('me')) { let dx = (R.gates[i].x - p.lat) * K, dy = (p.s - R.gates[i].s) * K, r = Math.hypot(dx, dy); if (r > 66) { dx *= 66 / r; dy *= 66 / r; } x.fillStyle = R.count('me') === R.goal - 1 ? '#4dff9a' : '#ffb54a'; x.beginPath(); x.arc(dx, dy, 5.5, 0, 7); x.fill(); }
    for (const f of this.near) dot(f.x, f.s, 6, '#fff');
    for (const r of [...(this.rivals || []), ...this.near]) dot(r.x, r.s, 4, `rgb(${r.col.map(v => 90 + v * 200 | 0)})`);
    x.rotate(p.yaw); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 6); x.lineTo(0, 3); x.lineTo(-5, 6); x.fill(); x.restore();
  }
}
export { EVENTS, COURSES };
