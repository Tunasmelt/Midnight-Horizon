// FEAT-034. The judge, the page's rules, and a room server that is sent nonsense.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Judge, gateHolds, finishFault, shortest, FASTEST } from '../../js/net/judge.js';
import { Race } from '../../js/city/race.js';
import { Room, FLOOD } from '../../js/net/room.js';
import { Rooms } from '../../server/rooms.js';
import { listFiles } from '../../server/files.mjs';
import { rules } from '../../scripts/make-rules.mjs';

const race = () => { const r = new Race('blitz', 0); r.add('me', 'You'); r.add('f', 'Friend'); r.time = 60; return r; };
/** Drives a friend in a straight line toward a gate and past it. miss: how far to the side; gap: a hole in the connection, in seconds. */
const drive = (g, { miss = 0, v = 25, gap = 0 } = {}) => { const j = new Judge; let now = 0; for (let t = 0; t <= 8; t += .066) { now = t * 1000; if (gap && t > 8 - gap) continue; j.see(g.x + miss, g.s + (t - 7) * v, now + 5e5, now + 40); } return { j, now: now + 40 }; };

describe('REQ-111 fair', () => {
  it('REQ-111.a only gates that were passed', () => { const r = race(), g = r.gates[0], d = { gate: 0, n: 1 }; const a = drive(g, { miss: 6 }), b = drive(g, { miss: 160 }); expect(gateHolds(r, a.j, 'f', d, a.now)).toBe(true); expect(gateHolds(r, b.j, 'f', d, b.now)).toBe(false); });
  it('REQ-111.b impossible driving, not bad luck', () => {
    const j = new Judge; let now = 0; for (let i = 0; i < 300; i++) { now += 66; j.see(i % 40 < 20 ? 0 : 900, i, now, now); } expect(j.foul).toBe(true);
    const k = new Judge; now = 0; for (let round = 0; round < 12; round++) for (let i = 0; i < 1200; i++) { now += 66; k.see(round * 700, i * 1.6, now, now); } expect(k.foul).toBe(false);
    const fast = new Judge; for (let i = 0; i < 900; i++) fast.see(0, i * 3, i * 66 * 1.5, i * 66); expect(fast.foul).toBe(true);
  });
  it('REQ-111.c no finish before its time', () => { const r = race(), start = { x: 0, s: 0 }, least = shortest(r.gates, Math.round(r.goal / r.gates.length), start); expect(least).toBeGreaterThan(3); expect(least * FASTEST).toBeGreaterThan(300); r.time = least * .5; expect(finishFault(r, null, 'f', least * .5, 0, start)).not.toBe(''); r.time = least * 3; expect(finishFault(r, null, 'f', least * 3, 0, start)).toBe(''); });
  it('REQ-111.d a bad connection is not a foul', () => { const r = race(), g = r.gates[0], a = drive(g, { miss: 160, gap: 3 }); expect(a.j.passed(g, a.now)).toBe(null); expect(gateHolds(r, a.j, 'f', { gate: 0, n: 1 }, a.now)).toBe(true); expect(gateHolds(r, undefined, 'f', { gate: 0, n: 1 }, 0)).toBe(true); });
});
it('REQ-112.a the rules fit the page', () => {
  const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8')), all = v.headers.find(h => h.source === '/(.*)').headers, get = k => all.find(h => h.key === k)?.value, csp = get('Content-Security-Policy'); expect(csp).toBe(rules()); const script = csp.split('; ').find(p => p.startsWith('script-src')); expect(script).not.toMatch(/unsafe|https:|\*/); expect(csp).toContain("object-src 'none'"); expect(csp).toContain("frame-ancestors 'self'"); expect(get('X-Frame-Options')).toBe('SAMEORIGIN');
  expect(rules('<script>let a=1</script>')).not.toBe(rules('<script>let a=2</script>')); expect(listFiles(process.cwd()).page['content-security-policy']).toBe(csp); expect(fs.readFileSync('sw.js', 'utf8')).toMatch(/list\.page/);
});
describe('REQ-113 bad messages', () => {
  const open = s => { const got = []; return { got, line: s.open({ send: m => got.push(JSON.parse(m)), close() {} }, '') }; }, said = (c, t) => c.got.filter(m => m.t === t).at(-1);
  const meet = secret => { const s = new Rooms({ now: () => 1e6, secret }), a = open(s), b = open(s); a.line.hear('{"t":"make","name":"A"}'); const { code } = said(a, 'in'); b.line.hear(JSON.stringify({ t: 'join', code, name: 'B', id: 'abcdefghijkm', key: 'abcdefghijkmnpqrstuvwxyz', seat: 5, seal: '0'.repeat(32) })); return { s, a, b, first: said(a, 'people').people[0].name }; };
  it('REQ-113.a a made-up seat', () => { expect(meet('open sesame').first).toBe('A'); expect(meet('').first).toBe('B'); });
  it('REQ-113.b a flood', () => { let t = 0, heard = 0; const r = new Room({ socket: () => ({}), peer: () => ({}), now: () => t, name: 'A', car: 'sedan', col: [0, 0, 0], hear: type => { if (type === 'horn') heard++; } }); r.friends.set('x', { hear: () => true }); for (let k = 1; k <= 5000; k++) r.from('x', { t: 'horn', k }); expect(heard).toBe(FLOOD); t = 1500; r.from('x', { t: 'horn', k: 6000 }); expect(heard).toBe(FLOOD + 1); });
  it('EC-1 an odd seal', () => { const s = new Rooms({ now: () => 1e6, secret: 'x' }), a = open(s); a.line.hear('{"t":"make"}'); const { code } = said(a, 'in'); for (const seal of ['é'.repeat(32), '😀'.repeat(16), 7, null, {}, 'g'.repeat(32)]) { const b = open(s); expect(() => b.line.hear(JSON.stringify({ t: 'join', code, id: 'abcdefghijkm', key: 'abcdefghijkmnpqrstuvwxyz', seat: 5, seal }))).not.toThrow(); expect(said(a, 'people').people[0].seat).toBe(1e6); b.line.hear('{"t":"bye"}'); } });
});
