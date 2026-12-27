// What the audit of rooms found, kept from coming back.
import { describe, it, expect } from 'vitest';
import { Rooms } from '../../server/rooms.js';
import { Room } from '../../js/net/room.js';
import { Race } from '../../js/city/race.js';

/** Rooms on one or two copies of the server, with links that can be cut one by one. */
function world({ links = true, copies = 1 } = {}) {
  const w = { t: 1000, queue: [], up: true, players: [], pick: () => 0 }, later = f => w.queue.push({ at: w.t + 20, f }), ends = new Map();
  w.servers = Array.from({ length: copies }, () => new Rooms({ now: () => w.t }));
  w.player = name => {
    const p = { name, heard: [], off: false, sockets: new Set() };
    const socket = () => { const q = { dead: false }; p.sockets.add(q); let line; const end = () => { if (q.dead) return; q.dead = true; p.sockets.delete(q); line?.close(); later(() => q.onclose?.({})); }; q.kill = end;
      later(() => { if (q.dead) return; if (!w.up || p.off) return end(); line = w.servers[w.pick(p)].open({ send: m => later(() => !q.dead && !p.off && q.onmessage?.({ data: m })), close: end }); q.onopen?.({}); }); q.send = m => later(() => !q.dead && line?.hear(m)); q.close = end; return q; };
    const peer = (mine, theirs, on) => { if (!links) return null; const e = { open: false, on, signal() {}, send(m) { const o = ends.get(`${theirs}>${mine}`); if (e.open && o?.open) later(() => o.open && o.on.message(m)); }, close() { if (!e.open) return; e.open = false; const o = ends.get(`${theirs}>${mine}`); if (o?.open) { o.open = false; later(() => o.on.down()); } } };
      ends.set(`${mine}>${theirs}`, e); const o = ends.get(`${theirs}>${mine}`); if (o && !o.gone) later(() => { if (o.gone || e.gone) return; e.open = o.open = true; e.on.up(); o.on.up(); }); return e; };
    p.room = new Room({ socket, peer, now: () => w.t, name, car: 'sedan', col: [.5, .5, .5], hear: (type, d) => p.heard.push({ type, d }) }); p.got = t => p.heard.filter(h => h.type === t);
    p.drop = () => { for (const q of [...p.sockets]) q.kill(); }; w.players.push(p); return p;
  };
  /** The tab is gone: nothing more is said, its links die a little later. */
  w.kill = (p, wait) => { p.off = p.dead = true; for (const q of [...p.sockets]) q.kill(); const id = p.room.id; w.queue.push({ at: w.t + wait, f: () => { for (const [k, e] of ends) if (k.startsWith(id + '>') || k.endsWith('>' + id)) { const was = e.open; e.open = false; if (k.startsWith(id + '>')) e.gone = true; else if (was) e.on.down(); } } }); };
  w.run = ms => { for (let k = 0; k < ms; k += 10) { w.t += 10; const due = w.queue.filter(q => q.at <= w.t); w.queue = w.queue.filter(q => q.at > w.t); for (const q of due) q.f(); if (w.t % 100 === 0) w.servers.forEach(s => s.sweep()); for (const p of w.players) if (!p.dead) p.room.step(.01); } };
  w.meet = (...names) => { const all = names.map(w.player); all[0].room.make(); w.run(300); for (const p of all.slice(1)) { p.room.join(all[0].room.code); w.run(300); } w.run(500); return all; };
  return w;
}
const hosts = all => all.map(p => p.room.people[0]?.name);

describe('one host for everyone', () => {
  for (const links of [true, false]) it(`after the host was away for long, links ${links}`, () => {
    const w = world({ links }), [a, b] = w.meet('A', 'B'); a.off = true; a.drop(); w.run(17000); a.off = false; w.run(9000);
    expect(new Set(hosts([a, b])).size).toBe(1); const h = a.room.host ? a : b, o = h === a ? b : a; h.room.start('circuit', 0); w.run(500); expect(o.got('start')).toHaveLength(1);
  });
  it('after the server forgot everything', () => {
    for (let k = 0; k < 8; k++) { const w = world({ links: false }), [a, b] = w.meet('A', 'B'); w.up = false; a.drop(); b.drop(); w.servers[0] = new Rooms({ now: () => w.t }); w.run(700 + k * 330); w.up = true; w.run(12000); expect(hosts([a, b])).toEqual(['A', 'A']); a.room.start('blitz', 0); w.run(500); expect(b.got('start'), `timing ${k}`).toHaveLength(1); }
  });
  it('when the host’s tab is killed, whatever ends first', () => {
    for (const wait of [2000, 14000, 16000, 30000]) { const w = world(), [a, b, c] = w.meet('A', 'B', 'C'); w.kill(a, wait); w.run(50000); expect(hosts([b, c]), `links end after ${wait}`).toEqual(['B', 'B']); expect(b.room.people).toHaveLength(2); }
  });
  it('and a killed host does not hold up the start', () => { const w = world(), [a, b, c] = w.meet('A', 'B', 'C'); a.room.start('circuit', 0); w.run(300); w.kill(a, 16000); b.room.ready(); c.room.ready(); w.run(40000); expect(b.got('go')).toHaveLength(1); expect(c.got('go')).toHaveLength(1); });
  it('on two copies of the server, sooner or later', () => {
    const w = world({ copies: 2 }), [a, b] = w.meet('A', 'B'); w.pick = () => 1; w.servers[1].fresh(a.room.code); b.drop(); w.run(4000); let n = 0; w.pick = () => n++ % 2; const c = w.player('C'); c.room.join(a.room.code); w.run(60000);
    expect(hosts([a, b, c])).toEqual(['A', 'A', 'A']); expect(c.room.people).toHaveLength(3);
  });
});
describe('news', () => {
  it('sent or missed during a reconnect still arrives', () => {
    const w = world({ links: false }), [a, b, c] = w.meet('A', 'B', 'C'); b.drop(); w.run(30); b.room.send({ t: 'finish', at: 40 }); a.room.send({ t: 'gate', gate: 1, n: 1 }); w.run(6000);
    expect(a.got('finish')).toHaveLength(1); expect(c.got('finish')).toHaveLength(1); expect(b.got('gate')).toHaveLength(1);
    a.drop(); w.run(30); a.room.start('circuit', 1); w.run(6000); expect(b.got('start')).toHaveLength(1); expect(c.got('start')).toHaveLength(1);
  });
  it('an old start does not undo a new one', () => { const w = world(), [a, b] = w.meet('A', 'B'); a.room.start('blitz', 0); a.room.start('circuit', 2); w.run(1000); expect(b.room.run.event).toBe('circuit'); expect(a.room.run.event).toBe('circuit'); });
});
describe('who takes part', () => {
  it('cruise keeps its host and lets newcomers in', () => { const w = world(), all = w.meet('A', 'B', 'C', 'D', 'E', 'F'); all[0].room.start('cruise', 0); w.run(500); all.forEach(p => p.room.ready()); all[3].room.leave(); w.run(1500); const g = w.player('G'); g.room.join(all[0].room.code); w.run(2000); expect(all[0].room.slot()).toBeGreaterThanOrEqual(0); expect(g.got('start')).toHaveLength(1); expect(g.room.run.order).toContain(all[0].room.id); expect(g.room.run.order).toHaveLength(6); });
  it('never more than six', () => { const w = world(), all = w.meet('A', 'B', 'C', 'D', 'E', 'F'); all[5].off = true; all[5].drop(); w.run(17000); const g = w.player('G'); g.room.join(all[0].room.code); w.run(1500); all[0].room.start('circuit', 0); w.run(500); expect(all[1].got('start')).toHaveLength(1); expect(all[1].room.run.order.length).toBeLessThanOrEqual(6); });
});
describe('the clock', () => { it('time lost in the count is not won', () => { const r = new Race('circuit', 0); r.step(8, []); expect(r.time).toBeCloseTo(5, 3); const b = new Race('blitz', 0), left = b.left; b.step(8, []); expect(b.left).toBeCloseTo(left - 5, 3); }); });
describe('the server says enough', () => {
  const open = (s, who, got = []) => { const l = s.open({ send: m => got.push(JSON.parse(m)), close() { l.shut = true; } }, who); l.got = got; return l; };
  it('codes cannot be tried without end', () => {
    let t = 0; const s = new Rooms({ now: () => t }), h = open(s, 'x'); h.hear('{"t":"make"}'); const code = h.got[0].code; let tried = 0;
    for (let k = 0; k < 200; k++) { t += 100; const l = open(s, 'bad'); l.hear(JSON.stringify({ t: 'join', code: 'A' + String.fromCharCode(65 + k % 23) + String.fromCharCode(65 + (k / 23 | 0)) + 'Q' })); if (l.got[0]?.why === 'none') tried++; l.close(); } expect(tried).toBeLessThan(20);
    const again = open(s, 'bad'); again.hear(JSON.stringify({ t: 'join', code })); expect(again.got[0]).toEqual({ t: 'no', why: 'slow' }); const other = open(s, 'good'); other.hear(JSON.stringify({ t: 'join', code })); expect(other.got[0].t).toBe('in');
    t += 11 * 60000; s.sweep(); const later = open(s, 'bad'); later.hear(JSON.stringify({ t: 'join', code: 'ZZZZ' })); expect(later.got[0].why).toBe('none');
  });
  it('asking again for one code is one try', () => { const s = new Rooms({ now: () => 0 }); for (let k = 0; k < 30; k++) { const l = open(s, 'me'); l.hear('{"t":"join","code":"QQQQ"}'); expect(l.got[0].why).toBe('none'); l.close(); } });
  it('one address cannot take every room', () => { const s = new Rooms({ now: () => 0 }); for (let k = 0; k < 300; k++) open(s, 'bad').hear('{"t":"make"}'); expect(s.rooms.size).toBeLessThan(30); const g = open(s, 'good'); g.hear('{"t":"make"}'); expect(g.got[0].t).toBe('in'); });
});
