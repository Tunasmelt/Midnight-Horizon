// FEAT-055. Sunset Run ends, rivals are solid, nobody waits for ever, brakes, indicators, the horn, angry drivers, and skill.
import { describe, it, expect } from 'vitest';
import { newRun, stepRun, STAGES } from '../../js/run.js';
import { pilot } from '../../js/pilot.js';
import { DRIVE, newDrive, stepDrive, setupFor } from '../../js/drive.js';
import { Streets, light } from '../../js/city/streets.js';
import { People } from '../../js/city/people.js';
import * as rival from '../../js/city/rival.js';
import * as race from '../../js/city/race.js';
import { touch } from '../../js/city/bump.js';
import { anger } from '../../js/city/temper.js';
import { defaults, cleanSettings } from '../../js/settings.js';
import { buildCity, rng, BLOCK, half } from '../../js/city/map.js';

const DT = 1 / 120, city = buildCity(), T = [{ id: 't_sedan', w: 4, wd: 1.8, ln: 4.9 }, { id: 't_bus', w: 1, wd: 2.7, ln: 11.5 }], CAR = T[0], { Rival, RIVALS } = rival, { Race, grid, COURSES } = race;
const box = c => ({ x: c.x, s: c.s, yaw: c.yaw, len: c.len ?? c.T.ln, wid: c.wid ?? c.T.wd });

describe('REQ-155 Sunset Run', () => {
  it('REQ-155.a five stages and an end', () => {
    expect(STAGES).toBe(5); const r = newRun({}), said = []; for (let k = 0; k < 7; k++) { for (let i = 0; i < 600; i++) stepRun(r, .1); const was = r.score, left = r.clock, n = stepRun(r, .1, true); if (n) said.push(n); if (n === 'made') { expect(left).toBeGreaterThan(1); expect(r.score - was).toBeGreaterThan(left); } }
    expect(said).toEqual(['stage', 'stage', 'stage', 'stage', 'made']); expect(r.stage).toBe(5); expect(r.made).toBe(true); expect(r.over).toBe(true); const score = r.score; stepRun(r, 1, true); expect(r.score).toBe(score);
    const slow = newRun({}); let end = null; for (let i = 0; i < 4000 && !end; i++) end = stepRun(slow, .1); expect(end).toBe('late'); expect(slow.over).toBe(true); expect(slow.made).toBe(false); expect(slow.clock).toBe(0);
  });
  it('REQ-155.b a calm driver makes it', () => { const r = newRun({}); let s = 0, end = null; for (let i = 0; i < 1e6 && !end; i++) { const k = Math.floor(s / 2900); s += 100 / 3.6 * .05; end = stepRun(r, .05, Math.floor(s / 2900) > k); if (end === 'stage') end = null; } expect(end).toBe('made'); });
});

const race_ = (kind, n, cars, skill = 1) => {
  const R = new Race(kind, n), at = grid(R.course, 6), all = RIVALS.map(([name, k, col], i) => { R.add(name); return new Rival({ id: name, name, T: CAR, col, skill: k * skill, at: at[i + 1] }); }), st = new Streets(T, 4); st.city = city; let inside = 0, blows = 0, longest = 0, t = 0; const now = new Map;
  for (; t < 420 && [...R.racers.values()].some(r => r.at === null); t += 1 / 60) {
    if (cars) { if (Math.round(t * 60) % 30 === 0) st.fill(all[0].x, all[0].s, 34, { clear: 0, far: 200 }); st.step(1 / 60, all.map(r => ({ ...box(r), v: r.v }))); }
    for (const r of all) { const near = R.open(r.id).map(g => R.gates[g]).sort((a, b) => Math.hypot(a.x - r.x, a.s - r.s) - Math.hypot(b.x - r.x, b.s - r.s))[0]; r.step(1 / 60, near, [...all, ...st.cars], R.going); }
    if (cars) blows += rival.clash(all, st.cars).length;
    for (const r of all) { const deep = Math.max(0, ...st.cars.filter(c => Math.abs(c.x - r.x) < 12 && Math.abs(c.s - r.s) < 12).map(c => touch(box(r), box(c))?.deep || 0)); now.set(r, deep > .35 ? (now.get(r) || 0) + 1 / 60 : 0); longest = Math.max(longest, now.get(r)); if (deep > .35) inside++; }
    R.step(1 / 60, all.map(r => ({ id: r.id, x: r.x, s: r.s })));
  }
  return { R, longest, blows, ends: [...R.racers.values()].map(r => r.at) };
};
describe('REQ-156 rivals and traffic', () => {
  it('REQ-156.a solid', () => {
    const a = race_('circuit', 0, true); expect(a.blows).toBeGreaterThan(3); expect(a.longest).toBeLessThan(.3);
    const r = new Rival({ id: 'a', name: 'a', T: CAR, col: [1, 1, 1], at: { x: 503, s: 100, yaw: 0 } }), q = { T: CAR, x: 503.4, s: 104, yaw: 0, v: 2, vx: 0, vs: 0, hit: 0, ox: 0, os: 0 }; r.v = 20; const [b] = rival.clash([r], [q]); expect(b.into).toBeGreaterThan(15); expect(r.v).toBeLessThan(14); expect(q.vs).toBeGreaterThan(8); expect(q.hit).toBeGreaterThan(0); expect(touch(box(r), box(q))?.deep || 0).toBeLessThan(.02);
  }, 60000);
  it('REQ-156.b they still finish', () => { for (const kind of ['checkpoint', 'circuit']) for (const n of [0, 2]) for (const at of race_(kind, n, true).ends) expect(at, `${kind} ${n}`).not.toBe(null); }, 120000);
});

const queue = (at, cars = 3) => { const st = new Streets([CAR], 5); st.R = rng(8); st.cars = []; for (let k = 0; k < cars; k++) st.cars.push(st.make([2, 1], [2, 2], at - 12 - k * 9, { T: CAR, lane: 0 })); const c = st.cars[0], [x, s] = c.road.at(at); return { st, me: { x, s, yaw: c.road.yaw(), v: 0, len: 4.9, wid: 1.8, player: true } }; };
describe('REQ-157 behind a player who has stopped', () => {
  it('REQ-157.a they go round', () => { const { st, me } = queue(48), all = [...st.cars]; for (let i = 0; i < 60 / DT; i++) st.step(DT, [me]); for (const c of all) expect(c.s > me.s + 5 || c.road.a[1] !== 1 || Math.hypot(c.x - me.x, c.s - me.s) > 12, `${c.x} ${c.s}`).toBe(true); });
  it('REQ-157.b not at a red light', () => { const { st, me } = queue(74), all = [...st.cars]; while (light(2, 2, true, st.time) !== 'red' || light(2, 2, true, st.time - .1) === 'red') st.time += .05; for (let i = 0; i < 10 / DT; i++) { st.step(DT, [me]); if (light(2, 2, true, st.time) !== 'red') break; for (const c of all) expect(c.s).toBeLessThan(me.s); }
    // Once it is green and the player still stands there, they do.
    for (let i = 0; i < 75 / DT; i++) st.step(DT, [me]); for (const c of all) expect(Math.hypot(c.x - me.x, c.s - me.s)).toBeGreaterThan(12); });
});

it('REQ-158.a grip counts once', () => {
  const stop = (car, grip) => { const d = newDrive(car, 100 / 3.6), setup = setupFor(car); let m = 0; for (let i = 0; i < 4000 && d.v > .05; i++) { stepDrive(d, { thr: 0, brk: 1, steer: 0, hand: false }, { grip, curve: 0, slope: 0, cruise: false }, setup, { steerHelp: 1, curveHelp: 1 }, DT); m += d.v * DT; } return m; };
  for (const car of Object.keys(DRIVE)) { const k = stop(car, .6) / stop(car, 1); expect(k, car).toBeGreaterThan(1.4); expect(k, car).toBeLessThan(1.8); }
});
it('REQ-159.a the indicator', () => {
  const laneX = l => 5 + l * 3.5; for (const side of [-1, 1]) {
    const p = { s: 0, lat: laneX(4), v: 25, len: 4.8, blink: 0 }, a = { lane: 4 }, wall = l => ({ s: 30, x: laneX(l), v: 12, dir: 1, T: CAR }), cars = [wall(4), wall(4 - side)]; let seen = 0;
    for (let i = 0; i < 900; i++) { pilot(p, a, cars, { top: 27, lanes: 9, laneX }); const dx = laneX(a.lane) - p.lat; if (Math.abs(dx) > 1) { seen++; expect(p.blink).toBe(side); expect(Math.sign(dx)).toBe(side); } p.lat += Math.sign(dx) * Math.min(Math.abs(dx), 1.2 * DT); for (const c of cars) c.s = 30; if (seen && Math.abs(dx) < .3) { pilot(p, a, [], { top: 27, lanes: 9, laneX }); expect(p.blink).toBe(0); break; } }
    expect(seen).toBeGreaterThan(50);
  }
});

describe('REQ-160 the horn', () => {
  const onRoad = q => { const i = Math.round(q.x / BLOCK), j = Math.round(q.s / BLOCK); return Math.abs(q.x - i * BLOCK) < half(i) || Math.abs(q.s - j * BLOCK) < half(j); };
  const cross = loud => { const p = new People(city); p.rule = 'tumble'; p.alive = true; p.light = light; for (let k = 0; k < 20; k++) p.fill(450, 250, 90, { clear: 0, far: 100 }); let who = null, t = 0; const times = [], stay = []; for (let i = 0; i < 60 * 400 && times.length < 12; i++) { t += 1 / 60; p.time = t; p.step(1 / 60, []); if (!who) { who = p.list.find(q => q.cross && q.act.at > q.act.kerb && q.act.at < q.act.kerb + 2 && !(q.heard > 0)); if (!who) continue; who.from = t; const calm = p.list.filter(q => !q.cross && !q.act && !onRoad(q)); if (loud) { p.honk(who.x, who.s - 12, 0); for (let k = 0; k < 30; k++) { p.time = t += 1 / 60; p.step(1 / 60, []); } stay.push(...calm.map(q => q.cross ? false : onRoad(q))); } } else if (!who.cross) { times.push(t - who.from); who.heard = 1; who = null; } } return { mean: times.reduce((a, b) => a + b, 0) / times.length, n: times.length, stay }; };
  it('REQ-160.a people', () => { const a = cross(false), b = cross(true); expect(Math.min(a.n, b.n)).toBeGreaterThan(5); expect(b.mean).toBeLessThan(a.mean * .75); expect(b.stay.length).toBeGreaterThan(20); expect(b.stay.some(Boolean)).toBe(false); });
  it('REQ-160.b drivers', () => {
    const go = loud => { const st = new Streets([CAR], 5), c = st.make([2, 1], [2, 2], 5, { T: CAR, lane: 0 }); st.cars = [c]; c.top = 7; while (light(2, 2, true, st.time) !== 'green' || light(2, 2, true, st.time - .1) === 'green') st.time += .05; const s0 = c.s; if (loud) st.honk({ x: c.x, s: c.s - 9, yaw: c.yaw }); for (let i = 0; i < 4 / DT; i++) st.step(DT); return c.s - s0; }; expect(go(true)).toBeGreaterThan(go(false) + 2);
    const { st } = queue(80, 1), c = st.cars[0]; while (light(2, 2, true, st.time) !== 'red' || light(2, 2, true, st.time - .1) === 'red') st.time += .05; const road = c.road; while (light(2, 2, true, st.time) === 'red') { st.honk({ x: c.x, s: c.s - 8, yaw: c.yaw }); st.step(DT); expect(c.road).toBe(road); }
  });
});

it('REQ-161.a an angry driver does not brake', () => {
  const near = mad => { const st = new Streets([CAR], 5); st.R = () => .99; const c = st.make([2, 1], [2, 2], 5, { T: CAR, lane: 0 }); st.cars = [c]; while (light(2, 2, true, st.time) !== 'green' || light(2, 2, true, st.time - .1) === 'green') st.time += .05; const [x, s] = c.road.at(35), who = { x, s, yaw: 0, v: 0, len: .7, wid: .7, folk: true }; if (mad) { c.mood = { mad: 60, calm: 0 }; } for (let i = 0; i < 7 / DT; i++) st.step(DT, [who]); return s - c.s; };
  expect(anger({}, rng(1))).toBe(true); expect(near(false)).toBeGreaterThan(2); expect(near(true)).toBeLessThan(-2);
});
it('REQ-162.a skill', () => {
  expect(Object.keys(race.CHOICES.skill.list).sort()).toEqual(['easy', 'hard', 'usual']); expect(defaults().skill).toBe('usual'); const time = k => { const e = race_('circuit', 0, false, race.SKILL[k]).ends; return e.reduce((a, b) => a + b, 0) / e.length; }, [easy, usual, hard] = ['easy', 'usual', 'hard'].map(time);
  expect(easy).toBeGreaterThan(usual * 1.1); expect(hard).toBeLessThan(usual * .96);
}, 60000);

it('EC-1 the last tunnel as the clock runs out', () => { const r = newRun({}); r.stage = 5; r.clock = .05; expect(stepRun(r, .1, true)).toBe('made'); expect(r.left).toBe(0); expect(r.over).toBe(true); });
it('EC-2 stopped in the middle of a junction', () => { const st = new Streets([CAR], 5); st.R = rng(8); st.cars = [0, 1].map(k => st.make([2, 1], [2, 2], 40 - k * 10, { T: CAR, lane: 0 })); const all = [...st.cars], me = { x: 2 * BLOCK + 2.9, s: 2 * BLOCK, yaw: 0, v: 0, len: 4.9, wid: 1.8, player: true }; for (let i = 0; i < 90 / DT; i++) st.step(DT, [me]); for (const c of all) expect(Math.hypot(c.x - me.x, c.s - me.s)).toBeGreaterThan(12); });
it('EC-3 a horn held down', () => { const st = new Streets([CAR], 5), c = st.make([2, 1], [2, 2], 20, { T: CAR, lane: 0 }); st.cars = [c]; const me = { x: c.x, s: c.s - 9, yaw: c.yaw }; expect(st.honk(me)).toBe(c); expect(st.honk(me)).toBe(null); });
it('EC-4 an unknown skill', () => { for (const v of ['toString', 5, null]) expect(cleanSettings({ skill: v }, { car: ['sedan'] }).skill).toBe('usual'); expect(cleanSettings({ skill: 'hard' }, { car: ['sedan'] }).skill).toBe('hard'); });
