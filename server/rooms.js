// Who is in which room. Passes messages on between friends and stores nothing.
// Works on plain lines { send(text), close() }, so it needs no network to be tested.
import crypto from 'node:crypto';
export const MOST = 6, ROOMS = 200, SIZE = 12000, PACE = 90, AWAY = 15000, QUIET = 90000;
/** What one address may do in ten minutes: wrong codes, rooms made, and lines open at once. */
export const WINDOW = 600000, WRONG = 12, MADE = 20, LINES = 40;
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);
export const cleanName = v => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() || 'Friend';
const cleanCar = v => (typeof v === 'string' && /^[a-z0-9_]{1,16}$/.test(v) ? v : 'sedan');
const cleanCol = v => (Array.isArray(v) && v.length === 3 ? v.map(q => num(q, 0, 1)) : [.5, .5, .5]);
const cleanId = v => (typeof v === 'string' && /^[a-z0-9]{8,40}$/.test(v) ? v : null);

export class Rooms {
  constructor({ now = Date.now, random = () => crypto.randomInt(2 ** 40) / 2 ** 40, secret = process.env.ROOM_SECRET || '' } = {}) { this.now = now; this.secret = secret; this.random = random; this.rooms = new Map(); this.lines = new Set(); this.books = new Map(); this.seat = 0; }
  word(n, from) { let w = ''; for (let i = 0; i < n; i++) w += from[Math.floor(this.random() * from.length)]; return w; }

  /** A new connection. Gives back where to put what it says. */
  open(out, who = '') {
    const book = this.book(who); if (book) { if (book.lines >= LINES) { try { out.close(); } catch { /* already closed */ } return { hear() {}, close() {} }; } book.lines++; }
    const line = { out, book, room: null, me: null, heard: this.now(), from: this.now(), n: 0 }; this.lines.add(line);
    return { hear: text => this.hear(line, text), close: () => this.lost(line) };
  }
  /** What an address has done lately. Kept in memory only, and forgotten after ten minutes. */
  book(who) {
    if (!who) return null; const t = this.now(); let b = this.books.get(who);
    if (!b) this.books.set(who, b = { from: t, wrong: new Set(), made: 0, lines: 0 }); else if (t - b.from > WINDOW) Object.assign(b, { from: t, wrong: new Set(), made: 0 });
    return b;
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
    if (line.book && ++line.book.made > MADE) { this.tell(line, { t: 'no', why: 'slow' }); return; }
    let code; do code = this.word(4, LETTERS); while (this.rooms.has(code)); this.enter(line, this.fresh(code), m);
  }
  fresh(code) { const room = { code, people: new Map() }; this.rooms.set(code, room); return room; }
  join(line, m) {
    if (line.room) return; const code = typeof m.code === 'string' && /^[A-Z]{4}$/.test(m.code) ? m.code : null; let room = code && this.rooms.get(code);
    const known = room && cleanId(m.id) && room.people.get(m.id)?.key === m.key;
    if (line.book && !known && line.book.wrong.size >= WRONG && !line.book.wrong.has(code)) { this.tell(line, { t: 'no', why: 'slow' }); return; }
    // Someone returning may bring the room back: this copy of the server may never have seen it.
    if (!room && code && m.back === 'open' && cleanId(m.id) && cleanId(m.key) && this.rooms.size < ROOMS && !(line.book && ++line.book.made > MADE)) room = this.fresh(code);
    if (!room && !cleanId(m.id)) line.book?.wrong.add(code);
    if (!room) { this.tell(line, { t: 'no', why: 'none' }); return; }
    const old = cleanId(m.id) && room.people.get(m.id); if (old && old.key !== m.key) m = { ...m, id: null };
    if (!(old && old.key === m.key) && room.people.size >= MOST) { this.tell(line, { t: 'no', why: 'full' }); return; }
    this.enter(line, room, m);
  }
  enter(line, room, m) {
    let p = cleanId(m.id) && room.people.get(m.id);
    if (p) { const was = p.line; p.line = line; p.away = 0; if (was && was !== line) { was.room = was.me = null; was.out.close(); } }
    else { p = { id: cleanId(m.id) && cleanId(m.key) ? m.id : this.word(12, 'abcdefghijkmnpqrstuvwxyz23456789'), key: cleanId(m.key) || this.word(24, 'abcdefghijkmnpqrstuvwxyz23456789'), line, away: 0, seat: this.place(m, room.code) }; room.people.set(p.id, p); }
    p.name = cleanName(m.name); p.car = cleanCar(m.car); p.col = cleanCol(m.col); line.room = room; line.me = p;
    this.tell(line, { t: 'in', id: p.id, key: p.key, code: room.code, seat: p.seat, ...(this.secret && { seal: this.seal(p.id, p.key, room.code, p.seat) }) }); this.people(room);
  }
  /** Who came first is the host. The number goes home with the player, so every copy of the server puts them in the same order. */
  place(m, code) { const t = this.now(); if (this.secret && !this.sealed(m, code)) m = {}; if (cleanId(m.id) && Number.isFinite(m.seat) && m.seat > 0 && m.seat <= t) return m.seat; return this.seat = Math.max(t, this.seat + 1); }
  /** Proof that a seat was given out by this game's server and not made up. Needs ROOM_SECRET, the same on every copy of the server; without it seats are taken on trust. */
  seal(id, key, code, seat) { return crypto.createHmac('sha256', this.secret).update([id, key, code, seat].join('|')).digest('hex').slice(0, 32); }
  sealed(m, code) { return typeof m.seal === 'string' && /^[0-9a-f]{32}$/.test(m.seal) && crypto.timingSafeEqual(Buffer.from(m.seal), Buffer.from(this.seal(m.id, m.key, code, m.seat))); }
  order(room) { return [...room.people.values()].sort((a, b) => a.seat - b.seat || (a.id < b.id ? -1 : 1)); }
  host(room) { return this.order(room)[0]; }
  people(room) { const list = this.order(room).map(({ id, name, car, col, seat }) => ({ id, name, car, col, seat })); for (const p of room.people.values()) if (p.line) this.tell(p.line, { t: 'people', people: list }); }
  drop(room, p) { room.people.delete(p.id); if (!room.people.size) this.rooms.delete(room.code); else this.people(room); }
  leave(line) { const { room, me } = line; line.room = line.me = null; if (room && me?.line === line) this.drop(room, me); }
  /** A connection that broke keeps its place for a while. */
  lost(line) { if (this.lines.delete(line) && line.book) line.book.lines--; const { me } = line; if (me && me.line === line) { me.line = null; me.away = this.now(); } line.room = line.me = null; }
  /** Call it now and then: lets go of players who did not come back and of quiet lines. */
  sweep() {
    const t = this.now(); for (const room of [...this.rooms.values()]) for (const p of [...room.people.values()]) if (!p.line && t - p.away > AWAY) this.drop(room, p);
    for (const [who, b] of this.books) if (!b.lines && t - b.from > WINDOW) this.books.delete(who);
    for (const line of [...this.lines]) if (t - line.heard > QUIET) { this.lost(line); line.out.close(); }
  }
}
