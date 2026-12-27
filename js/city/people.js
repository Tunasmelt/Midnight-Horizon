// People in the city: they stroll round the blocks, stand about, and always get out of the way. Pure numbers.
import { BLOCK, N, half, district, inside, rng, ground, open } from './map.js';
import { touch } from './bump.js';
import { SPOTS, Things, seatOf } from './life.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), LOOKS = 5, KNOCK = 4, MESSY = 6.5;

export class People {
  /** rule: 'safe' (they always get away), 'tumble' or 'gore'. alive: they use what stands in the street. light: the lights a driver sees. What happened to somebody is left in `events`. */
  constructor(city, seed = 9) { this.city = city; this.R = rng(seed); this.list = []; this.rule = 'safe'; this.alive = false; this.light = null; this.time = 0; this.events = []; }
  get things() { return this.things_ || (this.things_ = new Things(this.city.props)); }
  /** The walk round a block, in the middle of the pavement. */
  static walk(i, j) { const x0 = i * BLOCK + half(i) + 2.7, x1 = (i + 1) * BLOCK - half(i + 1) - 2.7, s0 = j * BLOCK + half(j) + 2.7, s1 = (j + 1) * BLOCK - half(j + 1) - 2.7; return { x0, x1, s0, s1, w: x1 - x0, d: s1 - s0, round: 2 * (x1 - x0 + s1 - s0) }; }
  static at(k, t) {
    t = ((t % k.round) + k.round) % k.round;
    if (t < k.w) return [k.x0 + t, k.s0, Math.PI / 2]; t -= k.w;
    if (t < k.d) return [k.x1, k.s0 + t, 0]; t -= k.d;
    if (t < k.w) return [k.x1 - t, k.s1, -Math.PI / 2]; t -= k.w;
    return [k.x0, k.s1 - t, Math.PI];
  }
  add(x, s, clear, far) {
    const R = this.R, i = Math.floor((x + (R() * 2 - 1) * far) / BLOCK), j = Math.floor((s + (R() * 2 - 1) * far) / BLOCK);
    if (i < 0 || j < 0 || i >= N || j >= N || district(i, j) === 'river') return false;
    const loop = People.walk(i, j), t = R() * loop.round, way = R() < .5 ? 1 : -1, [px, ps, yaw] = People.at(loop, t), d = Math.hypot(px - x, ps - s);
    if (d < clear || d > far) return false;
    // Most of them where the player can see them: along the street the car is in.
    if (Math.abs(px - x) > 17 && Math.abs(ps - s) > 17 && R() < .72) return false;
    const p = { loop, t, way, side: (R() - .5) * 1.4, x: px, s: ps, y: 0, yaw: yaw + (way < 0 ? Math.PI : 0), look: Math.floor(R() * LOOKS), tint: R(), tall: .94 + R() * .12, pace: 1.1 + R() * .6, idle: R() < .16 ? 1e9 : 0, step: R(), clip: 'walk', dodge: 0, hop: 0, vx: 0, vs: 0 };
    // Quiet streets have fewer people than busy ones.
    const kind = district(i, j); if ((kind === 'homes' || kind === 'works') && R() < .55) return false;
    this.place(p); this.list.push(p);
    // Many are out with somebody: beside each other when they walk, face to face when they stand.
    if (R() > .42 || this.list.length >= (this.want ?? 1e9)) return true;
    for (let k = R() < .3 ? 2 : 1; k > 0; k--) { const q = { ...p, side: p.idle ? p.side : p.side + (p.side > 0 ? -.85 : .85) * k, t: p.t + (p.idle ? way * .95 * k : (R() - .5) * .5), look: Math.floor(R() * LOOKS), tint: R(), tall: .94 + R() * .12, step: R() }; q.face = p.idle ? (k === 1 ? -1 : 1) : 0; if (p.idle) p.face = 1; q.side = clamp(q.side, -.8, .8); if (Math.abs(q.side - p.side) < .5 && !p.idle) q.t = p.t + way * 1.1 * k; this.place(q); this.list.push(q); }
    return true;
  }
  place(p) { const [x, s, yaw] = People.at(p.loop, p.t), h = yaw + (p.way < 0 ? Math.PI : 0); p.tx = x + Math.cos(yaw) * p.side; p.ts = s - Math.sin(yaw) * p.side; p.th = h; if (!p.dodge && !p.back) { p.x = p.tx; p.s = p.ts; p.yaw = h; } }
  fill(x, s, want, { clear = 45, far = 130 } = {}) {
    this.list = this.list.filter(p => Math.hypot(p.x - x, p.s - s) < far + 20 || this.leave(p));
    this.want = want; for (let k = 0; this.list.length < want && k < 60; k++) this.add(x, s, clear, far);
  }
  /** Everyone near a burning car runs from it. */
  scare(x, s, r = 17) { for (const p of this.list) { let dx = p.x - x, ds = p.s - s; if (Math.abs(dx) + Math.abs(ds) < .02) { dx = Math.sin(p.yaw) * .1; ds = Math.cos(p.yaw) * .1; } const d = Math.hypot(dx, ds); if (d > r || p.dodge > .3 || p.fall) continue; this.leave(p); p.idle = 0; p.vx = dx / d * 5.4; p.vs = ds / d * 5.4; p.dodge = 1 + (r - d) * .13; p.back = true; } }
  /** The driver of a wreck gets out and hurries to the pavement. */
  out(x, s, yaw) {
    const i = clamp(Math.floor(x / BLOCK), 0, N - 1), j = clamp(Math.floor(s / BLOCK), 0, N - 1); if (district(i, j) === 'river') return null; const loop = People.walk(i, j); let t = 0, least = 1e9;
    for (let q = 0; q < loop.round; q += 3) { const [px, ps] = People.at(loop, q), d = Math.hypot(px - x, ps - s); if (d < least) { least = d; t = q; } } if (least > 14) return null;
    const p = { loop, t, way: 1, side: 0, x, s, y: 0, yaw, look: Math.floor(this.R() * LOOKS), tint: this.R(), tall: 1, pace: 1.5, idle: 0, step: 0, clip: 'sprint', dodge: 0, hop: 0, vx: 0, vs: 0 }; this.place(p); const d = Math.hypot(p.tx - x, p.ts - s) || 1; Object.assign(p, { x, s, vx: (p.tx - x) / d * 5, vs: (p.ts - s) / d * 5, dodge: d / 5, back: true }); this.list.push(p); return p;
  }
  /** cars: { x, s, yaw, v, len, wid } for everything that could hit somebody. */
  step(dt, cars) {
    let gone = false;
    for (const p of this.list) {
      if (p.fall) { this.tumble(p, dt); gone ||= p.gone; continue; }
      // Where people can be run over, some freeze and some notice late.
      const nerve = this.rule === 'safe' ? 1 : p.tint * 57.31 % 1;
      let danger = null, soon = nerve < .3 ? 0 : nerve < .62 ? .3 : 1.5;
      for (const c of cars) {
        const dx = p.x - c.x, ds = p.s - c.s; if (dx * dx + ds * ds > 1600) continue;
        const dir = Math.sign(c.v) || 1, f = [Math.sin(c.yaw) * dir, Math.cos(c.yaw) * dir], along = dx * f[0] + ds * f[1], side = dx * f[1] - ds * f[0], v = Math.max(Math.abs(c.v), .1), time = (along - c.len / 2) / v;
        if (Math.abs(c.v) > 1.2 && along > -c.len / 2 && time < soon && Math.abs(side) < c.wid / 2 + 1.5 + along * .06) { soon = time; danger = { f, side, c }; }
      }
      if (danger && p.dodge <= 0) {
        this.leave(p); const { f, side } = danger; let q = Math.sign(side) || (p.tint < .5 ? 1 : -1);
        // Away from the car's line; the other way when a wall is there.
        const free = k => !inside(this.city, p.x + f[1] * k * 2.4, p.s - f[0] * k * 2.4, .3); if (!free(q) && free(-q)) q = -q;
        const fast = 4.2 + (soon < .7 ? 2.6 : 0); p.vx = f[1] * q * fast; p.vs = -f[0] * q * fast; p.dodge = .75; if (soon < .8) p.hop = Math.max(p.hop, .001);
      }
      if (p.dodge > 0) {
        p.dodge = Math.max(0, p.dodge - dt); const was = [p.x, p.s], v = Math.hypot(p.vx, p.vs); this.move(p, p.vx * dt, p.vs * dt);
        // Up against a wall: run along it instead of on the spot.
        if (v > 3 && Math.hypot(p.x - was[0], p.s - was[1]) < v * dt * .6) { const bx = Math.abs(p.x - was[0]) < Math.abs(p.vx * dt) * .5; if (bx) { p.vs = v * (p.vs < 0 ? -1 : 1); p.vx = 0; } else { p.vx = v * (p.vx < 0 ? -1 : 1); p.vs = 0; } }
        p.yaw = turnTo(p.yaw, Math.atan2(p.vx, p.vs), dt * 12); p.clip = 'sprint'; p.step += dt * 5 / 2.6; p.back = true;
      } else if (p.back) { // strolls back to its own path
        const dx = p.tx - p.x, ds = p.ts - p.s, d = Math.hypot(dx, ds); if (d < .15 || d > 9) { p.back = false; p.clip = 'walk'; if (d > 9) this.place(p); }
        else { const v = Math.min(1.9, d * 3 + .4); this.move(p, dx / d * v * dt, ds / d * v * dt); p.yaw = turnTo(p.yaw, Math.atan2(dx, ds), dt * 6); p.clip = 'walk'; p.step += v * dt / 1.25; }
      } else if (p.act && this.busy(p, dt)) { /* has something to do */ }
      else if (p.idle > 0) { p.idle -= dt; p.clip = 'idle'; p.step += dt / 3; if (!p.faced) { p.faced = true; p.yaw = p.th + (p.face ? (p.face > 0 ? 0 : Math.PI) : (p.tint < .5 ? 1 : -1) * Math.PI / 2); } }
      else { const t0 = p.t; p.t += p.way * p.pace * dt; const was = p.yaw; this.place(p); p.yaw = turnTo(was, p.th, dt * 5); p.clip = 'walk'; p.step += p.pace * dt / 1.25; if (this.alive) this.fancy(p, dt, t0); }
      if (p.hop > 0) { p.hop += dt * 2.2; if (p.hop >= 1) p.hop = 0; }
      // Whatever happens, nobody is ever inside a car.
      for (const c of cars) { if (Math.abs(p.x - c.x) > 9 || Math.abs(p.s - c.s) > 9) continue; for (let k = 0; k < 3; k++) { const t = touch({ x: p.x, s: p.s, yaw: 0, len: .7, wid: .7 }, c); if (!t) break; if (this.rule !== 'safe' && Math.abs(c.v) >= KNOCK) { this.hit(p, { vx: c.vx ?? Math.sin(c.yaw) * c.v, vs: c.vs ?? Math.cos(c.yaw) * c.v, by: c }); break; } this.leave(p); p.x += t.nx * (t.deep + .02); p.s += t.ns * (t.deep + .02); p.back = true; if (!p.hop) p.hop = .001; } }
      if (!p.fall) p.y = Math.max(0, ground(p.x, p.s)) + Math.sin(Math.PI * p.hop) * .55 + (p.act?.phase === 'at' ? p.act.high || 0 : 0);
    }
    if (gone) this.list = this.list.filter(p => !p.gone);
  }

  // ---------- things to do ----------
  /** Gives up whatever they were doing. */
  leave(p) { const a = p.act; if (!a) return false; if (a.prop) this.things.free(a.prop, a.seat); if (a.type !== 'jog') p.back = true; p.act = null; p.cross = null; return false; }
  /** Now and then somebody strolling along finds something to do. t0: where on their walk they were before this step. */
  fancy(p, dt, t0) {
    const R = this.R; if (this.light && this.rule !== 'safe' && this.corner(p, t0)) return; const u = R() / dt;
    if (u < .16) { const q = this.things.near(p.x, p.s, 4.6, R); if (!q) return; const [prop, seat] = q, S = SPOTS[prop.kind]; this.things.take(prop, seat); p.act = { type: S.act, phase: 'go', prop, seat, ...seatOf(prop, seat), clip: S.clip, high: S.high || 0, t: S.secs[0] + R() * (S.secs[1] - S.secs[0]), late: 9 }; }
    else if (u < .166) p.act = { type: 'jog', phase: 'on', t: 18 + R() * 25 }; else if (u < .169) p.act = { type: 'dance', phase: 'at', x: p.x, s: p.s, yaw: p.yaw + 1.5, clip: 'dance', t: 6 + R() * 9 }; else if (u < .176) p.act = { type: 'phone', phase: 'at', x: p.x, s: p.s, yaw: p.yaw + (R() - .5) * 2, clip: 'call', t: 6 + R() * 10 };
  }
  /** There is something to see at x, s: those nearby stop and stare, some hold up a phone. */
  gawk(x, s, most = 9) { for (const p of this.list) { if (most <= 0) return; const d = Math.hypot(p.x - x, p.s - s); if (d > 34 || d < 6 || p.act || p.fall || p.dodge > 0 || p.back) continue; most--; p.act = { type: 'gawk', phase: 'at', x: p.x, s: p.s, yaw: Math.atan2(x - p.x, s - p.s), clip: p.tint > .5 ? 'call' : 'idle', t: 9 + this.R() * 14 }; } }
  /** At a corner of the block: maybe over the street, to the next one. */
  corner(p, t0) {
    const k = p.loop, r = k.round, a = ((t0 % r) + r) % r, b = ((p.t % r) + r) % r; if (Math.abs(a - b) > r / 2) { /* past the start of the walk */ }
    const C = [0, k.w, k.w + k.d, k.w * 2 + k.d], n = C.findIndex(c => (c === 0 ? Math.abs(a - b) > r / 2 : (a - c) * (b - c) <= 0 && Math.abs(a - b) < 9)); if (n < 0 || this.R() > .5) return false;
    // Corner 0 is south-west, then south-east, north-east, north-west.
    const i = Math.floor(k.x0 / BLOCK), j = Math.floor(k.s0 / BLOCK), east = n === 1 || n === 2, north = n > 1, side = this.R() < .5, I = i + east, J = j + north, to = side ? [i + (east ? 1 : -1), j] : [i, j + (north ? 1 : -1)];
    if (to[0] < 0 || to[1] < 0 || to[0] >= N || to[1] >= N || district(...to) === 'river' || !open(I, side ? j : i, side) && !open(side ? I : i, side ? Math.max(0, J - 1) : J, side)) return false;
    const L = People.walk(...to), m = side ? [1, 0, 3, 2][n] : [3, 2, 1, 0][n], T = [0, L.w, L.w + L.d, L.w * 2 + L.d][m], w = side ? half(I) : half(J), from = [east ? k.x1 : k.x0, north ? k.s1 : k.s0], end = People.at(L, T + .001), off = clamp(p.side, -.8, .8) * .8, dir = side ? (east ? 1 : -1) : (north ? 1 : -1);
    p.act = { type: 'cross', phase: 'go', from, end, off, side, dir, i: I, j: J, loop: L, T, long: Math.abs(side ? end[0] - from[0] : end[1] - from[1]), kerb: 2.2, wide: w * 2 + 1, at: 0, late: 24, fast: 2.3 }; p.back = false; return true;
  }
  /** One step of whatever they are doing. False when it is over. */
  busy(p, dt) {
    const a = p.act; if (a.prop?.fly) { this.leave(p); p.hop = .001; return false; }
    if (a.type === 'jog') { if ((a.t -= dt) <= 0) { p.act = null; return false; } const was = p.yaw; p.t += p.way * 2.9 * dt; this.place(p); p.yaw = turnTo(was, p.th, dt * 5); p.clip = 'sprint'; p.step += dt * 2.9 / 2.6; return true; }
    if (a.type === 'cross') {
      const set = () => { p.x = a.side ? a.from[0] + a.dir * a.at : a.from[0] + a.off; p.s = a.side ? a.from[1] + a.off : a.from[1] + a.dir * a.at; }, walk = v => { a.at += v * dt; p.clip = v > 1.8 ? 'sprint' : 'walk'; p.step += v * dt / (v > 1.8 ? 2.6 : 1.25); }, yaw = a.side ? a.dir * Math.PI / 2 : a.dir > 0 ? 0 : Math.PI;
      p.yaw = turnTo(p.yaw, yaw, dt * 6);
      if (a.phase === 'go') { // comes to the kerb, waits for the lights there
        const x0 = p.x, s0 = p.s; if (a.at < a.kerb) walk(1.4); set(); const d = Math.hypot(p.x - x0, p.s - s0), v = 2.4 * dt; if (d > v) { p.x = x0 + (p.x - x0) / d * v; p.s = s0 + (p.s - s0) / d * v; return true; }
        if (a.at < a.kerb) return true; p.clip = 'idle'; p.step += dt / 3; const need = a.wide / a.fast + .4; if (this.light(a.i, a.j, a.side, this.time) === 'red' && this.light(a.i, a.j, a.side, this.time + need) === 'red') { a.phase = 'over'; p.cross = { i: a.i, j: a.j, north: a.side }; } else if ((a.late -= dt) <= 0) this.leave(p); return true;
      }
      walk(p.cross ? a.fast : 1.4); set(); if (p.cross && a.at > a.kerb + a.wide) p.cross = null;
      if (a.at >= a.long) { p.loop = a.loop; p.t = a.T; p.way = this.R() < .5 ? 1 : -1; p.act = null; p.cross = null; p.side = 0; p.back = true; const [x, s, y] = People.at(p.loop, p.t); p.tx = x; p.ts = s; p.th = y; }
      return true;
    }
    if (a.phase === 'go') { const dx = a.x - p.x, ds = a.s - p.s, d = Math.hypot(dx, ds); if (d < .12) { a.phase = 'at'; p.x = a.x; p.s = a.s; return true; } if ((a.late -= dt) <= 0) { this.leave(p); return false; } const v = Math.min(1.35, d * 4 + .2); this.move(p, dx / d * v * dt, ds / d * v * dt); p.yaw = turnTo(p.yaw, Math.atan2(dx, ds), dt * 6); p.clip = 'walk'; p.step += v * dt / 1.25; return true; }
    p.yaw = turnTo(p.yaw, a.yaw, dt * 7); p.clip = a.clip; p.step += dt / (a.clip === 'dance' ? 1.1 : a.clip === 'fist' ? .7 : 3); if ((a.t -= dt) <= 0) { this.leave(p); return false; } return true;
  }

  // ---------- run over ----------
  /** Somebody is hit by something that moves at vx, vs. */
  hit(p, { vx, vs, by }) {
    const v = Math.hypot(vx, vs); if (p.fall || p.gone || !Number.isFinite(v)) return; this.leave(p); const R = this.R, gore = this.rule === 'gore' && v > MESSY;
    p.fall = { phase: 'air', t: 0, vx: vx * (.95 + R() * .25) + (R() - .5) * 2, vs: vs * (.95 + R() * .25) + (R() - .5) * 2, vy: Math.min(8.5, 2.2 + v * .24), h: .1, turn: 0, spin: (R() < .5 ? -1 : 1) * (3 + Math.min(9, v * .45)), gore, bounced: 0, hard: v }; p.dodge = p.hop = 0; p.idle = 0; p.cross = null; p.clip = 'flail'; p.yaw = Math.atan2(vx, vs);
    this.events.push({ type: 'hit', p, x: p.x, y: p.y, s: p.s, vx, vs, v, gore, by });
  }
  tumble(p, dt) {
    const f = p.fall; f.t += dt; const foot = Math.max(-1.6, ground(p.x, p.s)), tell = type => this.events.push({ type, p, x: p.x, y: foot, s: p.s, vx: f.vx, vs: f.vs, v: f.hard, gore: f.gore });
    if (f.phase === 'air') {
      f.vy -= 9.8 * dt; f.h += f.vy * dt; const x = p.x, s = p.s; this.move(p, f.vx * dt, f.vs * dt); if (Math.hypot(p.x - x, p.s - s) < Math.hypot(f.vx, f.vs) * dt * .5) { if (Math.hypot(f.vx, f.vs) > 5) tell('wall'); f.vx *= -.25; f.vs *= -.25; }
      f.turn += f.spin * dt; p.step += dt * 2.4; p.clip = 'flail';
      if (f.h <= 0) { f.h = 0; f.bounced++; tell('thud'); if (f.gore && (f.hard > 17 || f.bounced > 1)) { tell('pop'); p.gone = true; p.fall = null; return; } if (f.vy < -2.4 && f.bounced < 4) { f.vy *= -.42; f.vx *= .6; f.vs *= .6; f.spin *= .6; } else { f.phase = 'down'; f.t = 0; f.lie = Math.cos(f.turn) >= 0 && Math.sin(f.turn) < 0 ? -Math.PI / 2 : Math.PI / 2; } }
    } else if (f.phase === 'down') {
      const k = Math.exp(-dt * 5); f.vx *= k; f.vs *= k; this.move(p, f.vx * dt, f.vs * dt); f.turn += Math.atan2(Math.sin(f.lie - f.turn), Math.cos(f.lie - f.turn)) * Math.min(1, dt * 14);
      if (f.gore && f.t > 1.1) { tell('pop'); p.gone = true; p.fall = null; return; } if (f.t > 2.4) { f.phase = 'up'; f.t = 0; f.turn = f.lie; }
    } else { p.clip = 'idle'; f.turn = f.lie * (1 - clamp(f.t / .7)); if (f.t > .7) { p.fall = null; p.y = Math.max(0, foot); p.act = { type: 'angry', phase: 'at', x: p.x, s: p.s, yaw: p.yaw + Math.PI, clip: 'fist', t: 2.2 }; return; } }
    p.y = foot + f.h;
  }
  move(p, dx, ds) { if (!inside(this.city, p.x + dx, p.s, .25)) p.x += dx; if (!inside(this.city, p.x, p.s + ds, .25)) p.s += ds; }
}
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * clamp(k);
