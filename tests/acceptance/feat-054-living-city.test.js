// FEAT-054. Tempers, people with things to do, and people who can be run over.
import { describe, it, expect } from 'vitest';
import { buildCity, rng, half, BLOCK, N } from '../../js/city/map.js';
import { Streets, light } from '../../js/city/streets.js';
import { People } from '../../js/city/people.js';
import { CHOICES } from '../../js/city/race.js';
const none = () => ({}), { tempers = none, anger = none, impatient = none } = await import('../../js/city/temper.js').catch(none), { outNow = none } = await import('../../js/city/life.js').catch(none), { Flock = class { list = []; step() {} } } = await import('../../js/city/flock.js').catch(none);
const T = [{ id: 't_sedan', w: 1, wd: 1.8, ln: 4.9 }], city = buildCity(), fresh = () => { for (const p of city.props) p.fly = null; };
const traffic = seed => { const st = new Streets(T, seed); st.city = city; for (let k = 0; k < 8; k++) st.fill(450, 350, 30, { clear: 0, far: 230 }); return st; };
const crowd = (rule, x = 450, s = 250, n = 100, far = 100) => { fresh(); const p = new People(city); Object.assign(p, { rule, alive: true, light }); for (let k = 0; k < 60; k++) p.fill(x, s, n, { clear: 0, far }); return p; };
const onRoad = p => { const i = Math.round(p.x / BLOCK), j = Math.round(p.s / BLOCK); return Math.abs(p.x - i * BLOCK) < half(i) - .4 || Math.abs(p.s - j * BLOCK) < half(j) - .4; };

describe('REQ-150 tempers', () => {
  it('REQ-150.a comes and goes', () => {
    const R = rng(4), cars = Array.from({ length: 30 }, (_, id) => ({ id, v: 9 })), since = new Map, cooled = new Map; let ever = 0;
    for (let t = 0; t < 600; t += .1) { tempers(cars, .1, R); const mad = cars.filter(c => c.mood?.mad > 0); expect(mad.length).toBeLessThanOrEqual(6); for (const c of cars) if (c.mood?.mad > 0) { if (!since.has(c)) { since.set(c, t); ever++; if (cooled.has(c)) expect(t - cooled.get(c)).toBeGreaterThan(39.8); } expect(t - since.get(c)).toBeLessThan(30.2); } else if (since.has(c)) { since.delete(c); cooled.set(c, t); } }
    expect(ever).toBeGreaterThan(4);
  });
  it('REQ-150.b faster and closer, or exactly as before', () => {
    const run = (moody, mad) => { const st = new Streets(T, 5); st.city = city; st.moody = moody; st.R = () => .999; const c = st.make([5, 1], [5, 2], 0, { T: T[0], lane: 0 }); c.top = 10; st.cars = [c]; if (mad) c.mood = { mad: 20, calm: 0 }; let far = 0; for (let i = 0; i < 120 * 5; i++) { const a = [c.x, c.s]; st.step(1 / 120); far += Math.hypot(c.x - a[0], c.s - a[1]); } return far; };
    expect(run(true, false)).toBe(run(false, false)); expect(run(true, true)).toBeGreaterThan(run(false, false) * 1.12);
    const gap = mad => { const st = new Streets(T, 5); st.moody = true; st.R = () => .999; const c = st.make([5, 1], [5, 2], 0, { T: T[0], lane: 0 }); c.top = 14; st.cars = [c]; const p = { x: c.x, s: c.s + 22, yaw: 0, v: 6, len: 4.5, wid: 1.8 }; if (mad) c.mood = { mad: 25, calm: 0 }; for (let i = 0; i < 120 * 7; i++) { p.s += 6 / 120; st.step(1 / 120, [p]); if (c.road.kind !== 'road') break; } return p.s - c.s - 4.7; };
    expect(gap(true)).toBeLessThan(gap(false) - .8);
  });
  it('REQ-150.c hit by the player', () => {
    const c = { id: 1, v: 5, mood: { mad: 0, calm: 30 } }; anger(c, rng(1), 'hit'); expect(c.mood.mad).toBeGreaterThan(5); expect(c.mood.why).toBe('hit');
    const st = new Streets(T, 5); st.moody = true; st.R = () => .999; const q = st.make([5, 1], [5, 2], 10, { T: T[0], lane: 1 }); st.cars = [q]; anger(q, rng(1), 'hit'); const me = { x: q.x - 3.2, s: q.s + 3, yaw: 0, v: q.v, len: 4.5, wid: 1.8, player: true }, from = Math.abs(me.x - q.x); let least = from;
    for (let i = 0; i < 240; i++) { me.s += q.v / 120; st.step(1 / 120, [me]); least = Math.min(least, Math.abs(me.x - q.x)); } expect(least).toBeLessThan(from - .7);
  });
});
describe('REQ-151 things to do', () => {
  const kinds = new Set, clips = new Set, acts = new Set; let twice = 0, broken = 0, wrong = 0, crossed = 0, stuck = 0, walkedOn = 0;
  const p = crowd('tumble'); let time = 0; const sat = new Set, breakOne = city.props.filter(q => q.kind === 'bench'); for (const q of breakOne.slice(0, breakOne.length / 2)) q.fly = { t: 0, still: true };
  for (let i = 0; i < 30 * 240; i++) {
    const dt = 1 / 30; time += dt; p.time = time; if (i % 12 === 0) p.fill(450, 250, 100, { clear: 0, far: 100 }); if (i === 3000) p.gawk?.(450 + half(4) + 4, 250); p.step(dt, []); const seats = new Set;
    for (const q of p.list) { clips.add(q.clip); if (q.act) acts.add(q.act.type); if (q.act?.phase === 'at' && q.act.prop) { kinds.add(q.act.prop.kind); sat.add(q); const k = `${q.act.prop.no ?? q.act.prop.x + ',' + q.act.prop.s} ${q.act.seat}`; if (seats.has(k)) twice++; seats.add(k); if (q.act.prop.fly) broken++; } else if (sat.has(q) && !q.act) walkedOn++;
      if (q.cross) { crossed++; if (light(q.cross.i, q.cross.j, q.cross.north, time) !== 'red') wrong++; } else if (!q.dodge && !q.back && onRoad(q) && !q.act) stuck++; }
  }
  fresh();
  it('REQ-151.a props in use', () => { expect(kinds.size, [...kinds].join()).toBeGreaterThanOrEqual(5); expect(twice).toBe(0); expect(broken).toBe(0); for (const c of ['sit', 'call']) expect(clips.has(c), c).toBe(true); });
  it('REQ-151.b and on they go', () => { expect(walkedOn).toBeGreaterThan(100); for (const a of ['jog', 'dance', 'gawk']) expect(acts.has(a), a).toBe(true); });
  it('REQ-151.c across at red', () => { expect(crossed).toBeGreaterThan(200); expect(wrong).toBe(0); expect(stuck).toBe(0); });
});
const drive = (p, v, runs = 14) => { const hits = []; for (let k = 0; k < runs; k++) { const yaw = k % 4 * Math.PI / 2, who = p.list[k * 7 % p.list.length], c = { x: who.x - Math.sin(yaw) * 40, s: who.s - Math.cos(yaw) * 40, yaw, v, len: 4.9, wid: 1.8 }; for (let i = 0; i < 60 * Math.min(8, 80 / v); i++) { c.x += Math.sin(yaw) * v / 60; c.s += Math.cos(yaw) * v / 60; p.step(1 / 60, [c]); hits.push(...p.events.splice(0).filter(e => e.type === 'hit').map(e => e.p)); } } return hits; };
describe('REQ-152 run over', () => {
  it('REQ-152.a some, once', () => { const h = drive(crowd('tumble'), 22.3, 6); expect(h.length).toBeGreaterThan(3); expect(drive(crowd('gore'), 1.3, 4).length).toBe(0); });
  it('REQ-152.b up again, or gone', () => {
    const a = crowd('tumble'), h = [...new Set(drive(a, 22.3, 6))]; for (let i = 0; i < 60 * 15; i++) a.step(1 / 60, []); for (const q of h) { expect(a.list.includes(q)).toBe(true); expect(q.fall).toBeFalsy(); expect(q.y).toBeLessThan(1); }
    const b = crowd('gore'), g = [...new Set(drive(b, 22.3, 6))]; expect(g.length).toBeGreaterThan(3); for (let i = 0; i < 60 * 20; i++) b.step(1 / 60, []); expect(b.list.filter(q => g.includes(q)).length).toBe(0); for (let k = 0; k < 40; k++) b.fill(450, 250, 100, { clear: 0, far: 100 }); expect(b.list.length).toBeGreaterThanOrEqual(95);
  });
  it('REQ-152.c nobody', () => { const p = crowd('safe'); expect(drive(p, 22.3, 6).length).toBe(0); for (let i = 0; i < 60 * 40; i++) { p.time = i / 60; p.step(1 / 60, []); if (i > 600) for (const q of p.list) if (!q.act) expect(onRoad(q)).toBe(false); } expect(Object.keys(CHOICES.people.list).sort()).toEqual(['gore', 'safe', 'tumble']); });
});
describe('REQ-153 hour and weather', () => {
  it('REQ-153.a who is out', () => { const day = outNow({ night: 0, rain: 0, snow: 0, wind: 0 }), rain = outNow({ night: 0, rain: 1, snow: 0, wind: .3 }), night = outNow({ night: 1, rain: 0, snow: 0, wind: 0 }), storm = outNow({ night: 0, rain: 1, snow: 0, wind: 2.5 }); expect(day.share).toBe(1); expect(day.umbrellas).toBe(0); expect(night.share).toBeLessThan(.85); expect(rain.share).toBeLessThan(.9); expect(rain.umbrellas).toBeGreaterThan(.5); expect(storm.share).toBeLessThan(rain.share); expect(storm.share).toBeGreaterThan(.15); });
  it('REQ-153.b birds', () => {
    const f = new Flock(rng(2), () => 0); f.land(100, 100, 14); for (let i = 0; i < 300; i++) f.step(1 / 60, []); expect(f.list.length).toBe(14); expect(f.list.every(b => b.y < .05)).toBe(true); const was = f.list.map(b => [b.x, b.s]);
    for (let i = 0; i < 90; i++) f.step(1 / 60, [{ x: 100, s: 85 + i * .1, v: 6 }]); expect(f.list.filter(b => b.y > .5).length).toBeGreaterThan(10); for (let i = 0; i < 60 * 40; i++) f.step(1 / 60, []); expect(f.list.every(b => b.y < .05)).toBe(true); expect(Math.hypot(f.list[0].x - was[0][0], f.list[0].s - was[0][1])).toBeGreaterThan(8);
  });
});
it('REQ-154.a impatient on the expressway', () => {
  const R = rng(3), cars = Array.from({ length: 40 }, (_, i) => ({ id: i, dir: i % 3 ? 1 : -1, v: 26, vd: 26, cool: 8, T: T[0] })), since = new Map; let ever = 0;
  for (let t = 0; t < 900; t += .1) { impatient(cars, .1, R); const m = cars.filter(c => c.rush > 0); expect(m.length).toBeLessThanOrEqual(2); for (const c of cars) if (c.rush > 0) { expect(c.dir).toBe(1); expect(c.vd).toBeGreaterThan(30); if (!since.has(c)) { since.set(c, t); ever++; } expect(t - since.get(c)).toBeLessThan(30.2); } else { since.delete(c); expect(c.vd).toBeCloseTo(26, 6); } }
  expect(ever).toBeGreaterThan(3);
});
it('EC-1 a hit that changes nothing', () => { const p = crowd('gore'), q = p.list[0], was = JSON.stringify([q.x, q.s, q.fall]); p.hit(q, { vx: NaN, vs: 3 }); expect(JSON.stringify([q.x, q.s, q.fall])).toBe(was); p.hit(q, { vx: 20, vs: 0 }); const n = p.events.length; p.hit(q, { vx: 20, vs: 0 }); expect(p.events.length).toBe(n); });
it('EC-2 switched in mid-air', () => { const p = crowd('tumble'), q = p.list[0]; p.hit(q, { vx: 15, vs: 0 }); for (let i = 0; i < 10; i++) p.step(1 / 60, []); p.rule = 'safe'; for (let i = 0; i < 900; i++) p.step(1 / 60, []); expect(q.fall).toBeFalsy(); expect(Number.isFinite(q.x + q.s + q.y)).toBe(true); });
