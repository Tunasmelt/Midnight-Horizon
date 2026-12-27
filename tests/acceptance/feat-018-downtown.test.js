// FEAT-018. Downtown without graphics: the city, free driving, traffic, pedestrians and events.
import { describe, it, expect } from 'vitest';
import { DRIVE, newDrive, setupFor } from '../../js/drive.js';
import { N, BLOCK, half, open, way, buildCity, inside, ground } from '../../js/city/map.js';
import { touch } from '../../js/city/bump.js';
import { roam, newRoam } from '../../js/city/roam.js';
import { Streets, light } from '../../js/city/streets.js';
import { People } from '../../js/city/people.js';
import { Race, grid, COURSES, EVENTS } from '../../js/city/race.js';
import { Rival, RIVALS } from '../../js/city/rival.js';

const DT = 1 / 120, city = buildCity(), T = { id: 't_sedan', w: 4, wd: 1.8, ln: 4.9 }, HELP = { steerHelp: 1, curveHelp: 1 };
const seeded = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const car = (x, s, yaw, id = 'sedan', v = 0, where = city) => ({ d: newDrive(id, v), at: { x, s, yaw }, r: newRoam(), ctx: { grip: 1, setup: setupFor(id), assists: HELP, city: where, cars: [], size: { len: 4.9, wid: 1.8, mass: 1.3 } } });
const go = (c, input) => roam(c.d, c.at, c.r, { thr: 0, brk: 0, steer: 0, hand: false, ...input }, c.ctx, DT);
const spot = g => ({ x: g[0] * BLOCK, s: g[1] * BLOCK });

describe('REQ-059 the city', () => {
  it('REQ-059.a joined up and repeatable', () => {
    let joined = 0;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) if (way([0, 0], [i, j])?.length || i === 0 && j === 0) joined++;
    // One junction in the middle of the park has no streets.
    expect(joined).toBe((N + 1) ** 2 - 1);
    expect(JSON.stringify(buildCity(5).solids)).toBe(JSON.stringify(buildCity(5).solids));
    expect(city.houses?.length ?? 0).toBeGreaterThan(300);
  });
  it('REQ-059.b clear roads', () => {
    let pieces = 0;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const north of [true, false]) if (open(i, j, north)) {
      pieces++;
      for (let t = 0; t <= BLOCK; t += 2) for (const o of [-1, 0, 1]) { const k = north ? i : j, w = o * (half(k) - 0.4); expect(inside(city, north ? i * BLOCK + w : i * BLOCK + t, north ? j * BLOCK + t : j * BLOCK + w), `${i} ${j} ${north}`).toBe(false); }
    }
    expect(pieces).toBeGreaterThan(150);
  });
});

describe('REQ-060 driving', () => {
  it('REQ-060.a turns city corners', () => {
    for (const id of Object.keys(DRIVE)) {
      const c = car(0, 0, 0, id, 8.3, { index: new Map() }); let rate = 0;
      for (let i = 0; i < 300; i++) { c.d.v = 8.3; const was = c.at.yaw; go(c, { steer: 1 }); rate = (c.at.yaw - was) / DT; }
      expect(rate, id).toBeGreaterThan(0); expect(8.3 / rate, id).toBeLessThan(14);
    }
  });
  it('REQ-060.b never inside a wall', () => {
    const R = seeded(11), c = car(503, 250, 0.3, 'muscle', 10); let steer = 0, moved = 0;
    for (let i = 0; i < 120 * 120; i++) {
      if (i % 60 === 0) steer = R() * 2 - 1;
      const { x, s } = c.at; go(c, { thr: i % 1200 < 1050 ? 1 : 0, brk: i % 1200 < 1050 ? 0 : 1, steer }); moved += Math.hypot(c.at.x - x, c.at.s - s);
      if (c.r.fell) Object.assign(c, car(503, 450, 0, 'muscle', 5));
      if (!Number.isFinite(c.at.x + c.at.s + c.at.yaw + c.d.v + c.r.y) || inside(city, c.at.x, c.at.s, -0.15)) throw new Error(`step ${i}: ${JSON.stringify(c.at)}`);
    }
    expect(moved).toBeGreaterThan(400);
  });
  it('REQ-060.c the broken bridge', () => {
    const run = v => { const c = car(400, 470, 0, 'sedan', v); for (let i = 0; i < 120 * 25 && !c.r.fell && c.at.s < 610; i++) { if (!c.r.air) c.d.v = v; go(c, {}); } return c; };
    expect(run(22.3).at.s).toBeGreaterThan(605);
    const slow = run(7); expect(slow.r.fell).toBe(true); expect(slow.at.s).toBeLessThan(570);
  });
});

describe('REQ-061 traffic', () => {
  const streets = () => { const s = new Streets([T, { id: 't_bus', w: 1, wd: 2.7, ln: 11.5 }]); for (let k = 0; k < 4; k++) s.fill(450, 400, 34, { clear: 0 }); return s; };
  it('REQ-061.a stops at red', () => {
    const s = streets(); let crossed = 0;
    for (let i = 0; i < 120 * 60; i++) {
      const before = s.cars.map(c => c.road); s.step(DT);
      s.cars.forEach((c, k) => { if (before[k]?.kind === 'road' && c.road !== before[k]) { crossed++; expect(light(before[k].b[0], before[k].b[1], before[k].north, s.time)).not.toBe('red'); } });
    }
    expect(crossed).toBeGreaterThan(40);
  });
  it('REQ-061.b keeps flowing', () => {
    const s = streets(); let worst = 0;
    for (let i = 0; i < 120 * 120; i++) { s.step(DT); if (i % 120 === 0) { s.fill(450, 400, 34); for (const a of s.cars) for (const b of s.cars) if (a.id < b.id && touch({ x: a.x, s: a.s, yaw: a.yaw, len: a.T.ln * .8, wid: a.T.wd * .8 }, { x: b.x, s: b.s, yaw: b.yaw, len: b.T.ln * .8, wid: b.T.wd * .8 })) worst++; } }
    expect(s.cars.length).toBeGreaterThan(20);
    expect(s.cars.filter(c => c.v > 1).length).toBeGreaterThan(s.cars.length / 2);
    expect(worst).toBeLessThanOrEqual(2);
  });
});

describe('REQ-062 pedestrians', () => {
  const crowd = (x, s, far = 90) => { const p = new People(city); for (let k = 0; k < 12; k++) p.fill(x, s, 40, { clear: 0, far }); return p; };
  it('REQ-062.a nobody is hit', () => {
    const p = crowd(450, 250); let hits = 0, dodged = 0; expect(p.list.length).toBeGreaterThan(30);
    for (let k = 0; k < 16; k++) {
      const yaw = k % 4 * Math.PI / 2 + (k > 8 ? .4 : 0), who = p.list[k * 2 % p.list.length], c = { x: who.x - Math.sin(yaw) * 40, s: who.s - Math.cos(yaw) * 40, yaw, v: 22.3, len: 4.9, wid: 1.8 };
      for (let i = 0; i < 120 * 4; i++) { c.x += Math.sin(yaw) * 22.3 * DT; c.s += Math.cos(yaw) * 22.3 * DT; p.step(DT, [c]); for (const q of p.list) { if (q.dodge > 0) dodged++; if (touch({ x: q.x, s: q.s, yaw: 0, len: .5, wid: .5 }, c)) hits++; } }
    }
    expect(dodged).toBeGreaterThan(0); expect(hits).toBe(0);
  });
  it('REQ-062.b keep to the pavement', () => {
    const p = crowd(250, 350); let onRoad = 0; expect(p.list.length).toBeGreaterThan(20);
    for (let i = 0; i < 120 * 40; i++) { p.step(DT, []); if (i % 60 === 0) for (const q of p.list) { const a = Math.round(q.x / BLOCK), b = Math.round(q.s / BLOCK); if (Math.abs(q.x - a * BLOCK) < half(a) - .2 || Math.abs(q.s - b * BLOCK) < half(b) - .2) onRoad++; } }
    expect(onRoad).toBe(0);
  });
});

describe('REQ-063 events', () => {
  const started = (kind, n = 0) => { const r = new Race(kind, n); r.add('me'); r.add('you'); for (let i = 0; i < 400; i++) r.step(1 / 60, []); return r; };
  const visit = (r, id, g) => r.step(1 / 60, [{ id, ...spot(r.course.gates[g]) }]);
  it('REQ-063.a Blitz in order, against the clock', () => {
    const r = started('blitz'), last = r.course.gates.length - 1;
    expect(visit(r, 'me', 1)).toEqual([]); expect(r.count('me')).toBe(0);
    for (let g = 0; g < last; g++) visit(r, 'me', g);
    expect(visit(r, 'me', last).some(n => n.type === 'finish' && n.id === 'me')).toBe(true);
    const late = started('blitz'); let end = null; for (let i = 0; i < 60 * 200 && !end; i++) end = late.step(1 / 60, []).find(n => n.type === 'late'); expect(end).toBeTruthy(); expect(late.over).toBe(true);
  });
  it('REQ-063.b Checkpoint in any order, finish last', () => {
    const r = started('checkpoint'), last = r.course.gates.length - 1;
    expect(last).toBeGreaterThan(2); visit(r, 'me', last); expect(r.count('me')).toBe(0);
    for (let g = last - 1; g >= 0; g--) visit(r, 'me', g); expect(r.count('me')).toBe(last);
    expect(visit(r, 'me', last).some(n => n.type === 'finish')).toBe(true);
  });
  it('REQ-063.c Circuit laps and ranking', () => {
    const r = started('circuit'), n = r.course?.gates.length ?? 0; expect(n).toBeGreaterThan(3);
    visit(r, 'you', 0); expect(r.rank()[0].id).toBe('you');
    for (let lap = 0; lap < 3; lap++) for (let g = 0; g < n; g++) { expect(r.racers.get('me').at).toBe(null); visit(r, 'me', g); if (lap === 0 && g === 1) expect(r.rank()[0].id).toBe('me'); }
    expect(r.racers.get('me').at).toBeGreaterThan(0); expect(r.rank()[0].id).toBe('me');
  });
  it('REQ-063.d rivals finish', () => {
    let done = 0;
    for (const kind of ['checkpoint', 'circuit']) for (let n = 0; n < (COURSES[kind]?.length ?? 0); n++) {
      const race = new Race(kind, n), at = grid(race.course, 6), all = RIVALS.map(([name, skill, col], i) => { race.add(name); return new Rival({ id: name, name, T, col, skill, at: at[i + 1] }); });
      for (let t = 0; t < 320 && [...race.racers.values()].some(r => r.at === null); t += 1 / 60) {
        for (const r of all) { const near = race.open(r.id).map(g => race.gates[g]).sort((a, b) => Math.hypot(a.x - r.x, a.s - r.s) - Math.hypot(b.x - r.x, b.s - r.s))[0]; r.step(1 / 60, near, all, race.going); }
        race.step(1 / 60, all.map(r => ({ id: r.id, x: r.x, s: r.s })));
      }
      for (const r of race.racers.values()) { expect(r.at, `${kind} ${n} ${r.id}`).not.toBe(null); done++; }
    }
    expect(done).toBeGreaterThanOrEqual(30);
  }, 60000);
});

describe('edge cases', () => {
  it('EC-1 course numbers wrap round', () => {
    for (const kind of ['blitz', 'checkpoint', 'circuit']) for (const n of [-1, 4, 99]) expect(new Race(kind, n).course?.gates.length ?? 0).toBeGreaterThan(2);
    expect(new Race('nonsense').kind).toBe('cruise'); expect(Object.keys(EVENTS)).toHaveLength(5); for (const n of [-1, 4, 99]) expect(new Race('robbers', n).course.gates).toHaveLength(2);
  });
  it('ISS-001 Cops and Robbers can be chosen', () => { expect(EVENTS.robbers?.name).toBe('Cops and Robbers'); expect(COURSES.robbers).toHaveLength(4); });
  it('EC-2 against a wall', () => {
    const p = new People(city); for (let k = 0; k < 12; k++) p.fill(450, 250, 40, { clear: 0, far: 90 }); let hits = 0; expect(p.list.length).toBeGreaterThan(10);
    for (const who of p.list.slice(0, 12)) for (const side of [-1, 1]) {
      const c = { x: who.x - Math.sin(who.th) * 30, s: who.s - Math.cos(who.th) * 30, yaw: who.th + side * .08, v: 14, len: 6.4, wid: 2.5 };
      for (let i = 0; i < 480; i++) { c.x += Math.sin(c.yaw) * 14 * DT; c.s += Math.cos(c.yaw) * 14 * DT; p.step(DT, [c]); if (p.list.some(q => touch({ x: q.x, s: q.s, yaw: 0, len: .5, wid: .5 }, c))) hits++; }
    }
    expect(hits).toBe(0); expect(ground(0, 0)).toBe(0);
  });
});
