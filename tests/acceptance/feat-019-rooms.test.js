// FEAT-019. Rooms without a network: the real server and the real rooms, joined by pretend sockets and links.
import { describe, it, expect } from 'vitest';
import { Rooms } from '../../server/rooms.js';
import { Room, cleanCode } from '../../js/net/room.js';
import { Friend, pack } from '../../js/net/friend.js';
import { Race, grid } from '../../js/city/race.js';

/** A small world with its own clock. Messages arrive a little later, in order. */
function world({ links = true } = {}) {
  const w = { t: 1000, queue: [], serverUp: true, sockets: new Set(), players: [] }, later = f => w.queue.push({ at: w.t + 20, f });
  w.server = new Rooms({ now: () => w.t });
  const socket = () => {
    const q = { onopen: null, onmessage: null, onclose: null, dead: false }; w.sockets.add(q); let line;
    const end = () => { if (q.dead) return; q.dead = true; w.sockets.delete(q); line?.close(); later(() => q.onclose?.({})); };
    later(() => { if (q.dead) return; if (!w.serverUp) { end(); return; } line = w.server.open({ send: m => later(() => !q.dead && q.onmessage?.({ data: m })), close: end }); q.onopen?.({}); });
    q.send = m => later(() => { if (!q.dead) line?.hear(m); }); q.close = end; return q;
  };
  const ends = new Map();
  const peer = (mine, theirs, on) => {
    if (!links) return null;
    const e = { open: false, on, signal() {}, send(m) { const o = ends.get(`${theirs}>${mine}`); if (e.open && o?.open) later(() => o.open && o.on.message(m)); }, close() { if (!e.open) return; e.open = false; const o = ends.get(`${theirs}>${mine}`); if (o?.open) { o.open = false; later(() => o.on.down()); } } };
    ends.set(`${mine}>${theirs}`, e); const o = ends.get(`${theirs}>${mine}`);
    if (o) later(() => { e.open = o.open = true; e.on.up(); o.on.up(); }); return e;
  };
  w.player = name => { const p = { name, heard: [] }; p.room = new Room({ socket, peer, now: () => w.t, name, car: 'sedan', col: [.5, .5, .5], hear: (type, d) => p.heard.push({ type, d }) }); p.got = type => p.heard.filter(h => h.type === type); w.players.push(p); return p; };
  w.run = (ms, each) => { for (let k = 0; k < ms; k += 10) { w.t += 10; const due = w.queue.filter(q => q.at <= w.t); w.queue = w.queue.filter(q => q.at > w.t); for (const q of due) q.f(); if (w.t % 100 === 0) w.server.sweep(); for (const p of w.players) p.room.step(.01); each?.(w.t); } };
  w.cut = () => { w.serverUp = false; for (const q of [...w.sockets]) q.close(); };
  w.meet = (...names) => { const all = names.map(w.player); all[0].room.make(); w.run(300); for (const p of all.slice(1)) { p.room.join(all[0].room.code); w.run(300); } w.run(500); return all; };
  return w;
}
const names = p => p.room.people.map(q => q.name).sort();

describe('REQ-065 meeting', () => {
  it('REQ-065.a a code of four letters brings friends together', () => {
    const w = world(), [a, b] = w.meet('Ana', 'Ben');
    expect(a.room.code).toMatch(/^[A-Z]{4}$/); expect(b.room.code).toBe(a.room.code);
    expect(names(a)).toEqual(['Ana', 'Ben']); expect(names(b)).toEqual(['Ana', 'Ben']);
    expect(a.room.others().map(q => q.name)).toEqual(['Ben']);
  });
  it('REQ-065.b full rooms and unknown codes', () => {
    const w = world(), six = w.meet('A', 'B', 'C', 'D', 'E', 'F'); expect(names(six[0])).toHaveLength(6);
    const g = w.player('G'); g.room.join(six[0].room.code); w.run(20000); expect(g.got('no').at(-1)?.d).toBe('full'); expect(names(six[0])).toHaveLength(6);
    const h = w.player('H'); h.room.join('QQQQ' === six[0].room.code ? 'WWWW' : 'QQQQ'); w.run(20000); expect(h.got('no').at(-1)?.d).toBe('none');
  });
  it('REQ-065.c a new host, and no empty rooms', () => {
    const w = world(), [a, b, c] = w.meet('A', 'B', 'C'); expect([a, b, c].map(p => p.room.host)).toEqual([true, false, false]);
    a.room.leave(); w.run(500); expect([b, c].map(p => p.room.host)).toEqual([true, false]); expect(names(b)).toEqual(['B', 'C']);
    b.room.leave(); c.room.leave(); w.run(60000); expect(w.server.rooms.size).toBe(0);
  });
  it('REQ-065.d only the host starts', () => {
    const w = world(), [a, b] = w.meet('A', 'B');
    b.room.start('circuit', 1); w.run(500); expect(a.got('start')).toHaveLength(0); expect(b.got('start')).toHaveLength(0);
    b.room.send({ t: 'start', event: 'circuit', course: 1, order: [], run: 9 }); w.run(500); expect(a.got('start')).toHaveLength(0);
    a.room.start('circuit', 1); w.run(500); expect(b.got('start')).toHaveLength(1);
  });
});

describe('REQ-066 friends in motion', () => {
  it('REQ-066.a smooth under uneven delays', () => {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const f = new Friend({ id: 'b', name: 'B' }), V = 20, R = 60, path = t => ({ x: R * Math.cos(t * V / R), s: R * Math.sin(t * V / R), yaw: -t * V / R, v: V, y: 0, tip: 0 });
    const post = []; for (let i = 0; i < 300; i++) { const t = i / 15; post.push({ at: t + .04 + rnd() * .07, m: pack({ ...path(t), t: t * 1000 + 5e6 }) }); }
    post.sort((p, q) => p.at - q.at); let last = null, worst = 0, jump = 0;
    for (let t = 0; t < 19; t += 1 / 60) {
      while (post[0]?.at <= t) expect(f.hear(post.shift().m, t * 1000)).toBe(true);
      f.step(1 / 60, t * 1000); if (t < 1.5) { last = null; continue; }
      worst = Math.max(worst, Math.abs(Math.hypot(f.x, f.s) - R)); if (last) jump = Math.max(jump, Math.hypot(f.x - last[0], f.s - last[1])); last = [f.x, f.s];
      const true_ = path(t); expect(Math.hypot(f.x - true_.x, f.s - true_.s), 'far behind').toBeLessThan(V * .35);
    }
    expect(worst).toBeLessThan(1.5); expect(jump).toBeGreaterThan(.1); expect(jump).toBeLessThan(V / 60 * 2.5);
  });
  it('REQ-066.b broken messages change nothing', () => {
    const f = new Friend({ id: 'b', name: 'B' }); expect(f.hear(pack({ x: 5, s: 6, yaw: 0, v: 0, y: 0, tip: 0, t: 0 }), 0)).toBe(true); f.step(.01, 500); const at = [f.x, f.s];
    for (const bad of [null, 'x', [], [1, 2], ['p', 1, null, 2, 3, 4, 5, 6], pack({ x: NaN, s: 0, yaw: 0, v: 0, y: 0, tip: 0, t: 9 }), pack({ x: Infinity, s: 0, yaw: 0, v: 0, y: 0, tip: 0, t: 9 })]) expect(f.hear(bad, 600)).toBe(false);
    f.step(.01, 700); expect([f.x, f.s]).toEqual(at);
    const w = world(), [a, b] = w.meet('A', 'B'), line = w.server.open({ send() {}, close() {} }), before = a.heard.length;
    for (const m of ['', '{', '[]', 'null', '7', JSON.stringify({ t: 'constructor' }), JSON.stringify({ t: 'join', code: 5 }), JSON.stringify({ t: '__proto__' }), 'x'.repeat(1e5)]) expect(() => line.hear(m)).not.toThrow();
    for (const m of [{ t: 'gate' }, { t: 'gate', gate: 'a', n: {} }, { t: 'finish', at: -4 }, { t: 'finish', at: 'soon' }, { t: 'nothing' }, { t: 'toString' }]) b.room.send(m); w.run(500);
    expect(a.heard.slice(before).filter(h => h.type !== 'people')).toEqual([]); expect(names(a)).toEqual(['A', 'B']);
    const c = w.player('  <b>Bobby</b> \u0000 with a very long name '); c.room.join(a.room.code); w.run(800); expect(names(a).every(n => n.length <= 14 && !/[\u0000-\u001f]/.test(n))).toBe(true);
  });
  it('REQ-066.c the race outlives the server', () => {
    const w = world(), [a, b] = w.meet('A', 'B'); a.room.start('checkpoint', 0); w.run(300); a.room.ready(); b.room.ready(); w.run(300); expect(b.got('go')).toHaveLength(1);
    w.cut(); let k = 0; w.run(20000, () => { if (k++ % 6 === 0) b.room.move({ x: k / 10, s: 100, yaw: 0, v: 10, y: 0, tip: 0 }); });
    const f = a.room.friends.get(b.room.id); expect(f).toBeTruthy(); f.step(.01, w.t); expect(f.x).toBeGreaterThan(k / 10 - 8);
    b.room.send({ t: 'gate', gate: 2, n: 1 }); w.run(200); expect(a.got('gate')).toHaveLength(1); expect(a.got('gate')[0].d).toMatchObject({ from: b.room.id, gate: 2, n: 1 }); expect(names(a)).toEqual(['A', 'B']);
  });
});

describe('REQ-067 racing together', () => {
  it('REQ-067.a same start for all, when all are ready', () => {
    const w = world(), all = w.meet('A', 'B', 'C'); all[0].room.start('circuit', 2); w.run(400);
    const starts = all.map(p => p.got('start').at(-1).d); expect(new Set(starts.map(d => JSON.stringify([d.event, d.course, d.order]))).size).toBe(1); expect(starts[0]).toMatchObject({ event: 'circuit', course: 2 });
    expect(all.map(p => p.room.slot()).sort()).toEqual([0, 1, 2]); const g = grid(new Race('circuit', 2).course, 6); expect(new Set(all.map(p => JSON.stringify(g[p.room.slot()]))).size).toBe(3);
    all[0].room.ready(); all[1].room.ready(); w.run(3000); expect(all.flatMap(p => p.got('go'))).toHaveLength(0);
    all[2].room.ready(); w.run(200); expect(all.map(p => p.got('go').length)).toEqual([1, 1, 1]);
  });
  it('REQ-067.b one ranking', () => {
    const w = world({ links: false }), all = w.meet('A', 'B', 'C'), ids = all.map(p => p.room.id); all[0].room.start('circuit', 0); w.run(300); all.forEach(p => p.room.ready()); w.run(300);
    const races = all.map(() => { const R = new Race('circuit', 0); ids.forEach(id => R.add(id)); R.wait = 0; return R; }), goal = races[0].goal;
    const say = (k, m) => { const R = races[k]; if (m.t === 'gate') R.tell(ids[k], m); else R.end(ids[k], m.at); all[k].room.send(m); };
    for (let n = 1; n < goal; n++) { for (const k of [2, 0, 1]) { if (k === 1 && n > goal - 3) continue; say(k, { t: 'gate', gate: (n - 1) % races[0].gates.length, n }); w.run(100); } }
    say(0, { t: 'finish', at: 88.5 }); say(2, { t: 'finish', at: 87.25 }); w.run(400);
    all.forEach((p, k) => { for (const h of p.heard) { if (h.type === 'gate') races[k].tell(h.d.from, h.d); if (h.type === 'finish') races[k].end(h.d.from, h.d.at); } });
    for (const R of races) expect(R.rank().map(r => r.id)).toEqual([ids[2], ids[0], ids[1]]);
  });
  it('REQ-067.c a friend who leaves', () => {
    const w = world(), [a, b, c] = w.meet('A', 'B', 'C'); a.room.start('checkpoint', 0); w.run(300); [a, b, c].forEach(p => p.room.ready()); w.run(300);
    const gone = b.room.id; b.room.leave(); w.run(1000); expect(a.got('left').map(h => h.d.id)).toEqual([gone]); expect(c.got('left').map(h => h.d.id)).toEqual([gone]); expect(a.room.friends.has(gone)).toBe(false);
    const R = new Race('checkpoint', 0); [a.room.id, gone, c.room.id].forEach(id => R.add(id)); R.wait = 0; R.drop(gone); R.gates.forEach((q, i) => R.tell(c.room.id, { gate: i, n: i + 1 })); R.end(c.room.id, 60); expect(R.rank().map(r => r.id)).toEqual([c.room.id, a.room.id]);
  });
});

describe('edge cases', () => {
  it('EC-1 codes as people type them', () => { expect(cleanCode(' ab-c d ')).toBe('ABCD'); expect(cleanCode('abcdef')).toBe('ABCD'); expect(cleanCode(null)).toBe(''); const w = world(), a = w.player('A'), b = w.player('B'); a.room.make(); w.run(300); b.room.join(' ' + a.room.code.toLowerCase().split('').join(' ')); w.run(600); expect(names(a)).toEqual(['A', 'B']); });
  it('EC-2 a dropped connection', () => {
    const w = world({ links: false }), [a, b] = w.meet('A', 'B'), id = b.room.id, code = a.room.code; w.cut(); w.run(1500); w.serverUp = true; w.run(9000);
    expect(b.room.id).toBe(id); expect(a.room.code).toBe(code); expect(names(a)).toEqual(['A', 'B']); expect(a.got('left')).toHaveLength(0); expect([a.room.host, b.room.host]).toEqual([true, false]);
    b.room.send({ t: 'gate', gate: 0, n: 1 }); w.run(300); expect(a.got('gate')).toHaveLength(1);
  });
  it('EC-3 nobody waits for ever', () => {
    const w = world(), [a, b] = w.meet('A', 'B'); a.room.start('blitz', 0); w.run(300); a.room.ready(); w.run(9000); expect(a.got('go')).toHaveLength(0); w.run(4000); expect(a.got('go')).toHaveLength(1); expect(b.got('go')).toHaveLength(1);
  });
});
