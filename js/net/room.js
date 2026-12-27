// A room as one player sees it: finds it, keeps it through a bad connection, and talks to the friends in it.
// The socket, the links and the clock are handed in, so this works in a test as it does in the game.
import { Friend, pack } from './friend.js';
export const cleanCode = t => (typeof t === 'string' ? t : '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const TRIES = 7, HOLD = 12000, EVENTS = ['cruise', 'blitz', 'checkpoint', 'circuit'], whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
/** Which messages from a friend are believed. */
const KINDS = new Map(Object.entries({
  gate: d => whole(d.gate, 0, 20) && whole(d.n, 1, 60), finish: d => Number.isFinite(d.at) && d.at > 0 && d.at < 7200, ready: d => whole(d.run, 0, 1e9), bye: () => true, horn: () => true,
  start: d => EVENTS.includes(d.event) && whole(d.course, 0, 20) && whole(d.run, 0, 1e9) && Array.isArray(d.order) && d.order.length > 0 && d.order.length <= 6 && d.order.every(i => typeof i === 'string' && i.length < 41), go: d => whole(d.run, 0, 1e9),
}));

export class Room {
  constructor({ socket, peer, now, name, car, col, hear }) {
    Object.assign(this, { socket, peer, now, name, car, col, hear: hear || (() => {}) }); this.id = this.key = null; this.code = ''; this.people = []; this.friends = new Map(); this.links = new Map(); this.seen = new Map(); this.n = 0; this.state = 'off'; this.run = null; this.moved = 0; this.away = new Map(); this.closing = [];
  }
  get host() { return !!this.id && this.people[0]?.id === this.id; }
  others() { return this.people.filter(p => p.id !== this.id); }
  slot() { return this.run ? this.run.order.indexOf(this.id) : this.people.findIndex(p => p.id === this.id); }
  me() { return { name: this.name, car: this.car, col: this.col }; }

  // ---------- the server ----------
  make() { if (this.state !== 'off') return; this.want = { t: 'make' }; this.tries = 0; this.dial(); }
  join(code) { if (this.state !== 'off') return; code = cleanCode(code); if (code.length < 4) { this.hear('no', 'short'); return; } this.want = { t: 'join', code }; this.tries = 0; this.dial(); }
  dial() {
    this.state = this.id ? 'back' : 'opening'; const q = this.line = this.socket(); this.up = false; this.dialled = this.now(); this.again = 0;
    q.onopen = () => { if (q !== this.line) return; this.up = true; this.pinged = this.now(); const back = this.id ? { t: 'join', code: this.code, id: this.id, key: this.key, back: this.tries > 3 ? 'open' : 'find' } : this.want; q.send(JSON.stringify({ ...back, ...this.me() })); };
    q.onmessage = e => { if (q === this.line) this.told(e.data); };
    q.onclose = () => { if (q === this.line) this.dropped(); };
  }
  /** The connection ended. Before the room is found it counts as a try, later it is only a matter of coming back. */
  dropped() { this.line = null; this.up = false; if (this.state === 'off') return; this.tries++; if (!this.id && this.tries >= TRIES) { this.fail('lost'); return; } this.state = this.id ? 'back' : 'opening'; this.again = this.now() + Math.min(4000, 250 * 1.6 ** this.tries); }
  hang() { const q = this.line; this.line = null; this.up = false; q?.close(); }
  fail(why) { this.hang(); this.state = 'off'; this.hear('no', why); }
  told(text) {
    let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'in') { this.id = m.id; this.key = m.key; this.code = m.code; this.state = 'in'; this.tries = 0; this.hear('in', this.code); }
    else if (m.t === 'people' && Array.isArray(m.people)) this.list(m.people);
    else if (m.t === 'from') this.from(m.from, m.d);
    else if (m.t === 'signal') this.links.get(m.from)?.signal(m.d);
    // Another copy of the server may hold the room, so a code that is not known here is asked for again.
    else if (m.t === 'no') { if (m.why === 'none' && ++this.tries < TRIES) { this.hang(); this.state = this.id ? 'back' : 'opening'; this.again = this.now() + 200 + 150 * this.tries; } else if (!this.id) this.fail(m.why); else { this.hang(); this.tries = Math.max(4, this.tries); this.again = this.now() + 1500; } }
  }
  list(people) {
    const ids = new Set(people.map(p => p.id)), kept = this.people.filter(p => p.id !== this.id && !ids.has(p.id) && this.links.get(p.id)?.open), was = this.people;
    // Keep the order everyone knows, so the host stays the host when the room is found again.
    const next = [...people, ...kept]; next.sort((a, b) => { const i = was.findIndex(p => p.id === a.id), j = was.findIndex(p => p.id === b.id); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    this.people = next.map(p => ({ id: String(p.id), name: String(p.name).slice(0, 14), car: String(p.car), col: Array.isArray(p.col) ? p.col : [.5, .5, .5] }));
    for (const p of was) if (p.id !== this.id && !this.people.some(q => q.id === p.id)) this.gone(p, true);
    for (const p of this.others()) { const f = this.friends.get(p.id); if (f) Object.assign(f, { name: p.name, car: p.car, paint: p.col }); else this.friends.set(p.id, new Friend({ id: p.id, name: p.name, car: p.car, paint: p.col })); if (!this.links.has(p.id)) this.reach(p.id); }
    this.hear('people', this.people);
    // A friend who comes while everyone is only driving around is let in at once.
    if (this.host && this.run?.event === 'cruise') { const late = this.others().filter(p => !this.run.order.includes(p.id)); if (late.length) { this.run.order = [...this.run.order, ...late.map(p => p.id)].slice(-6); this.tellStart(); } }
  }
  gone(p, listed) { this.links.get(p.id)?.close(); this.links.delete(p.id); this.friends.delete(p.id); if (!listed) { this.people = this.people.filter(q => q.id !== p.id); this.hear('people', this.people); } this.hear('left', { id: p.id, name: p.name }); }

  // ---------- the links ----------
  reach(id) {
    let link = null; const on = {
      up: () => { if (this.links.get(id) === link) this.away.delete(id); }, message: t => { let d; try { d = typeof t === 'string' ? JSON.parse(t) : t; } catch { return; } if (this.links.get(id) === link) this.from(id, d); },
      down: () => { if (this.links.get(id) !== link) return; this.links.delete(id); this.away.set(id, this.now()); }, signal: d => this.toServer({ t: 'to', to: id, d }),
    };
    link = this.peer?.(this.id, id, on); if (link) this.links.set(id, link);
  }
  toServer(m) { if (this.up && this.line) this.line.send(JSON.stringify(m)); }

  // ---------- talking ----------
  /** Says something every friend must hear, once: over the link and through the server, whichever comes first. */
  send(d) { const m = { ...d, k: ++this.n }, text = JSON.stringify(m); for (const l of this.links.values()) if (l.open) l.send(text, true); if (this.state === 'in') this.toServer({ t: 'all', d: m }); }
  from(id, d) {
    const f = this.friends.get(id); if (!f) return; if (Array.isArray(d)) { f.hear(d, this.now()); return; }
    if (!d || typeof d !== 'object' || typeof d.t !== 'string' || !KINDS.has(d.t) || !KINDS.get(d.t)(d) || !whole(d.k, 1, 1e9)) return;
    const seen = this.seen.get(id) || new Set; if (seen.has(d.k)) return; seen.add(d.k); if (seen.size > 400) seen.delete(seen.values().next().value); this.seen.set(id, seen);
    if ((d.t === 'start' || d.t === 'go') && this.people[0]?.id !== id) return;
    if (d.t === 'bye') { const p = this.people.find(q => q.id === id); if (p) this.gone(p); }
    else if (d.t === 'start') this.starting(d); else if (d.t === 'go') this.going(d.run); else if (d.t === 'ready') { if (this.run?.run === d.run) { this.run.ready.add(id); if (this.run.went && this.host) this.send({ t: 'go', run: d.run }); } }
    else this.hear(d.t, { ...d, from: id });
  }
  /** Tells the friends where this car is, as often as each connection can take. */
  move(o) {
    const t = this.now(); if (t - this.moved < 48) return; this.moved = t; const m = pack({ ...o, t }), text = JSON.stringify(m), far = []; this.turn = (this.turn || 0) + 1;
    for (const p of this.others()) { const l = this.links.get(p.id); if (l?.open) l.send(text, false); else far.push(p.id); }
    if (far.length && this.turn % 2 === 0) this.toServer({ t: 'all', to: far, d: m });
  }

  // ---------- events ----------
  start(event, course = 0) { if (!this.host || !EVENTS.includes(event)) return false; this.run = { event, course: Math.max(0, Math.min(20, course | 0)), order: this.people.map(p => p.id), run: (this.run?.run || 0) + 1 }; this.tellStart(); return true; }
  tellStart() { const { event, course, order, run } = this.run; this.send({ t: 'start', event, course, order, run }); this.starting({ event, course, order, run }); }
  starting({ event, course, order, run }) {
    const same = this.run?.run === run && this.run.ready; if (same) { this.run.order = order; this.hear('order', order); return; }
    if (!order.includes(this.id)) { this.hear('waiting', { event }); return; }
    this.run = { event, course, order, run, ready: new Set, from: this.now(), went: false }; this.hear('start', { event, course, order, run });
  }
  ready() { const R = this.run; if (!R?.ready) return; R.ready.add(this.id); this.send({ t: 'ready', run: R.run }); if (R.went) this.hear('go', { run: R.run }); }
  going(run) { const R = this.run; if (!R || R.run !== run || R.went) return; R.went = true; this.hear('go', { run }); }

  step(dt) {
    const t = this.now(); for (const f of this.friends.values()) f.step(dt, t);
    if (this.closing.length && t >= this.closing[0].at) this.closing.shift().end();
    if (this.state === 'off') return;
    if (!this.line && this.again && t >= this.again) this.dial();
    else if (this.line && !this.up && t - this.dialled > 8000) { this.hang(); this.dropped(); }
    if (this.up && t - this.pinged > 20000) { this.pinged = t; this.toServer({ t: 'ping' }); }
    for (const [id, at] of this.away) { const p = this.people.find(q => q.id === id); if (!p) this.away.delete(id); else if (t - at > 3000 && this.state === 'in' && !this.links.has(id)) { this.away.delete(id); this.reach(id); } else if (this.state !== 'in' && t - at > 25000) { this.away.delete(id); this.gone(p); } }
    const R = this.run; if (this.host && R?.ready && !R.went && (R.order.every(i => R.ready.has(i) || !this.people.some(p => p.id === i)) || t - R.from > HOLD)) { this.send({ t: 'go', run: R.run }); this.going(R.run); }
  }
  /** Says goodbye, and gives the word a moment to get out before the lines are closed. */
  leave() { if (this.state === 'off') return; this.send({ t: 'bye' }); this.toServer({ t: 'bye' }); this.state = 'off'; const links = [...this.links.values()], q = this.line; this.line = null; this.up = false; this.links.clear(); this.friends.clear(); this.people = []; this.id = this.key = null; this.code = ''; this.run = null; const end = () => { for (const l of links) l.close(); q?.close(); }; this.closing.push({ at: this.now() + 400, end }); }
}
