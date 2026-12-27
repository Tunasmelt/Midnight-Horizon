// Who is in which room. Passes messages on between friends and stores nothing.
// Works on plain lines { send(text), close() }, so it needs no network to be tested.
export const MOST = 6, ROOMS = 200, SIZE = 12000, PACE = 90, AWAY = 15000, QUIET = 60000;
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);
export const cleanName = v => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() || 'Friend';
const cleanCar = v => (typeof v === 'string' && /^[a-z0-9_]{1,16}$/.test(v) ? v : 'sedan');
const cleanCol = v => (Array.isArray(v) && v.length === 3 ? v.map(q => num(q, 0, 1)) : [.5, .5, .5]);
const cleanId = v => (typeof v === 'string' && /^[a-z0-9]{8,40}$/.test(v) ? v : null);

export class Rooms {
  constructor({ now = Date.now, random = Math.random } = {}) { this.now = now; this.random = random; this.rooms = new Map(); this.lines = new Set(); }
  word(n, from) { let w = ''; for (let i = 0; i < n; i++) w += from[Math.floor(this.random() * from.length)]; return w; }

  /** A new connection. Gives back where to put what it says. */
  open(out) {
    const line = { out, room: null, me: null, heard: this.now(), from: this.now(), n: 0 }; this.lines.add(line);
    return { hear: text => this.hear(line, text), close: () => this.lost(line) };
  }
  tell(line, m) { try { line.out.send(JSON.stringify(m)); } catch { /* the line is gone, close() follows */ } }
  hear(line, text) {
    const t = this.now(); if (t - line.from > 1000) { line.from = t; line.n = 0; } if (++line.n > PACE) return;
    text = String(text); if (text.length > SIZE) return;
    let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    line.heard = t;
    if (m.t === 'ping') this.tell(line, { t: 'pong' });
    else if (m.t === 'make') this.make(line, m);
    else if (m.t === 'join') this.join(line, m);
    else if (!line.room) return;
    else if (m.t === 'bye') { this.leave(line); }
    else if (m.t === 'car') { line.me.car = cleanCar(m.car); line.me.col = cleanCol(m.col); this.people(line.room); }
    else if (m.t === 'all') { if (m.d && typeof m.d === 'object' && (m.d.t !== 'start' && m.d.t !== 'go' || this.host(line.room) === line.me)) this.pass(line, m.d, m.to); }
    else if (m.t === 'to') { if (m.d && typeof m.d === 'object') this.pass(line, m.d, [m.to], 'signal'); }
  }
  pass(line, d, to, t = 'from') { const only = Array.isArray(to) ? to : null; for (const p of line.room.people.values()) if (p !== line.me && p.line && (!only || only.includes(p.id))) this.tell(p.line, { t, from: line.me.id, d }); }

  make(line, m) {
    if (line.room) return; if (this.rooms.size >= ROOMS) { this.tell(line, { t: 'no', why: 'busy' }); return; }
    let code; do code = this.word(4, LETTERS); while (this.rooms.has(code)); this.enter(line, this.fresh(code), m);
  }
  fresh(code) { const room = { code, people: new Map() }; this.rooms.set(code, room); return room; }
  join(line, m) {
    if (line.room) return; const code = typeof m.code === 'string' && /^[A-Z]{4}$/.test(m.code) ? m.code : null; let room = code && this.rooms.get(code);
    // Someone returning may bring the room back: this copy of the server may never have seen it.
    if (!room && code && m.back === 'open' && cleanId(m.id) && cleanId(m.key) && this.rooms.size < ROOMS) room = this.fresh(code);
    if (!room) { this.tell(line, { t: 'no', why: 'none' }); return; }
    const old = cleanId(m.id) && room.people.get(m.id); if (old && old.key !== m.key) m = { ...m, id: null };
    if (!(old && old.key === m.key) && room.people.size >= MOST) { this.tell(line, { t: 'no', why: 'full' }); return; }
    this.enter(line, room, m);
  }
  enter(line, room, m) {
    let p = cleanId(m.id) && room.people.get(m.id);
    if (p) { const was = p.line; p.line = line; p.away = 0; if (was && was !== line) { was.room = was.me = null; was.out.close(); } }
    else { p = { id: cleanId(m.id) && cleanId(m.key) ? m.id : this.word(12, 'abcdefghijkmnpqrstuvwxyz23456789'), key: cleanId(m.key) || this.word(24, 'abcdefghijkmnpqrstuvwxyz23456789'), line, away: 0 }; room.people.set(p.id, p); }
    p.name = cleanName(m.name); p.car = cleanCar(m.car); p.col = cleanCol(m.col); line.room = room; line.me = p;
    this.tell(line, { t: 'in', id: p.id, key: p.key, code: room.code }); this.people(room);
  }
  host(room) { return room.people.values().next().value; }
  people(room) { const list = [...room.people.values()].map(({ id, name, car, col }) => ({ id, name, car, col })); for (const p of room.people.values()) if (p.line) this.tell(p.line, { t: 'people', people: list }); }
  drop(room, p) { room.people.delete(p.id); if (!room.people.size) this.rooms.delete(room.code); else this.people(room); }
  leave(line) { const { room, me } = line; line.room = line.me = null; if (room && me?.line === line) this.drop(room, me); }
  /** A connection that broke keeps its place for a while. */
  lost(line) { this.lines.delete(line); const { me } = line; if (me && me.line === line) { me.line = null; me.away = this.now(); } line.room = line.me = null; }
  /** Call it now and then: lets go of players who did not come back and of quiet lines. */
  sweep() {
    const t = this.now(); for (const room of [...this.rooms.values()]) for (const p of [...room.people.values()]) if (!p.line && t - p.away > AWAY) this.drop(room, p);
    for (const line of [...this.lines]) if (t - line.heard > QUIET) { this.lost(line); line.out.close(); }
  }
}
