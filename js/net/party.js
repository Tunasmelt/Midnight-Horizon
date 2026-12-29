// Rooms in the game: the room screen, starting events together, and the friends' names over their cars.
import { gateHolds, finishFault } from './judge.js';
import { BLOCK } from '../city/map.js';
import * as THREE from 'three';
import { Room, cleanCode } from './room.js';
import { peer } from './peer.js';
import { PAINTS, GARAGE } from '../car.js';
import { EVENTS, COURSES, LIVE } from '../city/race.js';
const $ = id => document.getElementById(id),
  el = (t, c, x) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (x != null) e.textContent = x;
    return e;
  };
const WHY = {
  none: 'No room has that code. Check the letters, or ask your friend if the room is still open.',
  full: 'That room is full. Six can drive together.',
  short: 'A room code has four letters.',
  slow: 'Too many tries from here. Wait ten minutes and try again.',
  busy: 'Too many rooms are open right now. Try again in a few minutes.',
  lost: 'Could not reach the room server.',
};

export class Party {
  constructor(game) {
    this.g = game;
    this.room = null;
    this.tags = new Map();
    this.v = new THREE.Vector3();
    this.note = '';
    $('partyBtn').onclick = () => this.show();
    $('rmMake').onclick = () => this.enter(r => r.make());
    $('rmJoin').onsubmit = e => {
      e.preventDefault();
      const code = $('rmCode').value;
      this.enter(r => r.join(code));
    };
    $('rmLeave').onclick = () => {
      if (this.room) this.leave();
      else this.g.ui.show('menu');
    };
    $('rmCar').onclick = () => this.g.ui.garage(true);
    $('rmStart').onclick = () => this.start($('rmEvent').value, +$('rmCourse').value || 0);
    $('rmName').value = this.name;
    $('rmName').onchange = () => {
      this.g.set.name = $('rmName').value.trim().slice(0, 14);
      this.g.save();
    };
    $('rmShare').onclick = () => this.share();
    for (const [id, E] of Object.entries(EVENTS)) {
      const o = el('option', 0, E.name);
      o.value = id;
      $('rmEvent').append(o);
    }
    $('rmEvent').value = 'checkpoint';
    $('rmEvent').onchange = () => this.courses();
    this.courses();
    addEventListener('pagehide', () => this.room?.leave());
    // A page in the background is not drawn, but its room still has to answer.
    setInterval(() => {
      if (document.hidden) this.room?.step(0.5);
    }, 500);
    const code = cleanCode(new URLSearchParams(location.search).get('room'));
    if (code.length === 4) {
      $('rmCode').value = code;
      this.asked = true;
    }
  }
  get name() {
    return typeof this.g.set.name === 'string' ? this.g.set.name : '';
  }
  get on() {
    return !!this.room;
  }
  courses() {
    const list = COURSES[$('rmEvent').value] || [];
    $('rmCourse').replaceChildren(
      ...list.map((c, i) => {
        const o = el('option', 0, c.name);
        o.value = i;
        return o;
      }),
    );
    $('rmCourseBox').hidden = !list.length;
    $('rmLine').textContent = EVENTS[$('rmEvent').value].room;
  }
  look() {
    const S = this.g.set;
    return { car: S.car, col: this.g.colourOf(S.car) || GARAGE[S.car].paint };
  }

  enter(how) {
    if (this.room) return;
    this.g.set.name = $('rmName').value.trim().slice(0, 14);
    this.g.save();
    this.note = 'Looking for the room';
    const { car, col } = this.look();
    const room = (this.room = new Room({
      socket: () => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`),
      peer,
      now: () => performance.now(),
      name: this.name || 'Friend',
      car,
      col,
      hear: (type, d) => {
        if (this.room === room) this.heard(type, d);
      },
    }));
    this.wears = JSON.stringify([car, col]);
    try {
      how(room);
    } catch {
      this.room = null;
      this.note = `Rooms work at ${LIVE}.`;
    }
    this.text();
  }
  leave() {
    const r = this.room;
    this.room = null;
    if (!r) return;
    r.leave();
    this.old = r;
    this.note = '';
    this.quit();
    this.text();
  }
  /** Out of the race, but still in the room. */
  quit() {
    const T = this.g.town;
    T.room = null;
    T.friends = new Map();
    this.label([]);
  }
  heard(type, d) {
    const g = this.g,
      T = g.town,
      ui = g.ui;
    if (type === 'no') {
      this.room = null;
      this.note = d === 'lost' && !location.host.includes('localhost') && !location.host.endsWith('vercel.app') ? `Rooms work at ${LIVE}.` : WHY[d] || WHY.lost;
      this.quit();
    } else if (type === 'in') {
      this.note = '';
    } else if (type === 'left') {
      T.friends.delete(d.id);
      if (T.room && T.race) {
        T.race.drop(d.id);
        if (T.done) T.table();
      }
      ui.toast(`${d.name} left`, 2.5);
    } else if (type === 'start') {
      this.begin(d);
      return;
    } else if (type === 'people') {
      if (T.room && T.on && T.race && g.mode === 'town') T.meet();
    } else if (type === 'order') {
      if (T.room && T.on && T.race) {
        T.meet();
        if (this.room.host) setTimeout(() => T.room && T.on && T.brief(), 2500);
      }
    } else if (type === 'waiting') this.note = 'They are racing. You are in the next one.';
    else if (type === 'go') {
      if (T.room) {
        T.room.going = true;
        T.room.since ??= performance.now();
        if (T.on && T.race && g.mode === 'town') ui.toast(`${T.race.course ? T.race.course.name + '. ' : ''}${EVENTS[T.event].room}`, 6);
      }
    } else if (type === 'wire') {
      if (T.room && T.on && T.city) T.wire(d.from, d.m);
      return;
    } else if (type === 'hit') {
      if (T.room && T.on) T.struck(d.from, d);
      return;
    } else if (type === 'broke') {
      if (T.room && T.on && T.city) T.broke(d.list);
      return;
    } else if (type === 'gold') {
      if (T.room && T.on && T.race?.gold) for (const e of T.race.hear({ ...d, by: d.by === this.room.id ? 'me' : d.by })) T.news(e);
      return;
    } else if (type === 'gate') {
      if (gateHolds(T.race, this.judge(d.from), d.from, d, performance.now())) T.race?.tell(d.from, d);
      else this.foul(d.from, 'left out a gate');
    } else if (type === 'finish') {
      const R = T.race,
        why =
          R && finishFault(R, this.judge(d.from), d.from, d.at, performance.now(), R.course && { x: R.course.start[0] * BLOCK, s: R.course.start[1] * BLOCK });
      if (why) {
        this.foul(d.from, why);
        return;
      }
      const place = T.room && R?.end(d.from, d.at);
      if (place) T.friendIn(d.from, place);
    }
    this.text();
  }
  judge(id) {
    return this.room?.friends.get(id)?.judge;
  }
  /** A friend's own game says something that this one did not see happen. It does not count here, and the player is told once per race. */
  foul(id, why) {
    const f = this.room?.friends.get(id),
      run = this.room?.run?.run;
    if (!f || f.warned === run) return;
    f.warned = run;
    this.g.ui.toast(`${f.name} ${why}`, 4, 'That does not count here');
  }
  /** Pressing twice starts one race, not two. */
  start(event, course) {
    const t = performance.now();
    if (!this.room?.host || t - (this.begun ?? -1e9) < 1200) return;
    this.begun = t;
    this.room.start(event, course);
  }
  async begin({ event, course, order }) {
    const g = this.g,
      room = this.room;
    this.note = '';
    const hold = {
      going: false,
      now: () => performance.now(),
      slot: () => room.slot(),
      place: id => room.run.order.indexOf(id),
      run: () => room.run?.run || 0,
      id: room.id,
      linked: id => room.linked(id),
      whisper: (id, m) => room.whisper(id, m),
      send: (m, once) => room.send(m, once),
      move: o => room.move(o),
      others: () =>
        room.run
          ? room.run.order
              .filter(i => i !== room.id)
              .map(i => room.friends.get(i))
              .filter(Boolean)
          : [],
    };
    Object.defineProperty(hold, 'lead', { get: () => room.people[0]?.id });
    Object.defineProperty(hold, 'host', { get: () => room.host });
    Object.defineProperty(hold, 'boss', { get: () => room.people[0]?.name || 'the host' });
    if (g.garage) {
      try {
        await g.closeGarage();
      } catch {
        g.ui.toast('That car did not load, so you keep the old one.', 4);
      }
      this.wear();
    }
    if (this.room !== room) return;
    g.town.room = hold;
    const ok = await g.beginTown(event, course);
    if (this.room !== room || g.town.room !== hold) return;
    if (!ok) {
      this.quit();
      return;
    }
    if (order.length > 1 && event !== 'cruise') g.ui.toast('Waiting for everyone', 12);
    room.ready();
  }
  /** Tells the friends when the car or its paint has changed. */
  wear() {
    const { car, col } = this.look(),
      now = JSON.stringify([car, col]);
    if (now === this.wears || !this.room) return;
    this.wears = now;
    Object.assign(this.room, { car, col });
    this.room.toServer({ t: 'car', car, col });
  }
  step(dt) {
    this.old?.step(dt);
    if (this.old && !this.old.closing.length) this.old = null;
    if (!this.room) return;
    this.room.step(dt);
    if ((this.tick = (this.tick || 0) - dt) < 0) {
      this.tick = 1;
      if (!this.g.garage) this.wear();
      if (this.room && this.room.state !== this.shown) this.text();
    }
  }

  // ---------- the screen ----------
  show() {
    this.g.ui.show('party');
    this.text();
  }
  text() {
    const r = this.room,
      inn = !!r?.id,
      S = (this.shown = r?.state);
    $('rmFind').hidden = !!r;
    $('rmIn').hidden = !inn;
    $('rmLeave').textContent = inn ? 'Leave the room' : r ? 'Stop looking' : 'Back';
    $('rmNote').textContent = S === 'back' ? 'The connection dropped. Coming back.' : this.note;
    $('rmLead').textContent = inn
      ? 'Read this code to your friends, or send them the link.'
      : 'Up to six of you in Downtown, each on your own device. No sign-up.';
    if (!inn) return;
    $('rmCodeNow').textContent = r.code;
    $('rmPeople').replaceChildren(
      ...r.people.map((p, i) => {
        const li = el('li'),
          dot = el('i'),
          mine = p.id === r.id;
        dot.style.background = `rgb(${p.col.map(v => Math.round(255 * Math.min(1, Math.max(0, +v || 0)) ** (1 / 2.2))).join()})`;
        li.append(dot, el('b', 0, p.name + (mine ? ' (you)' : '')), el('span', 0, GARAGE[p.car]?.name || ''), el('em', 0, i === 0 ? 'Host' : ''));
        return li;
      }),
    );
    $('rmPick').hidden = !r.host;
    $('rmStart').textContent = r.people.length > 1 ? 'Start' : 'Start alone';
    if (!r.host && !this.note)
      $('rmNote').textContent = S === 'back' ? $('rmNote').textContent : `${r.people[0]?.name || 'The host'} picks the event and starts it.`;
  }
  async share() {
    const url = `${location.origin}${location.pathname}?room=${this.room.code}`;
    try {
      if (navigator.share && matchMedia('(pointer:coarse)').matches)
        await navigator.share({ title: 'Midnight Express', text: `Race me. Room ${this.room.code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        this.note = 'Link copied';
        this.text();
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        this.note = url;
        this.text();
      }
    }
  }
  /** Names over the cars. Call it when the camera stands. */
  frame() {
    const g = this.g,
      T = g.town;
    if (!T.room || !T.on || g.mode !== 'town' || g.set.hud === 'off' || g.over) {
      if (this.tags.size) this.label([]);
      return;
    }
    const p = g.player,
      c = g.cam;
    c.updateMatrixWorld();
    const W = g.cv.clientWidth,
      H = g.cv.clientHeight,
      list = [];
    for (const f of T.near) {
      const d = Math.hypot(f.x - p.lat, f.s - p.s);
      if (d > 260) continue;
      this.v.set(f.x, f.y + 2.3 + d * 0.012, -(f.s - p.s)).project(c);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.05 || Math.abs(this.v.y) > 1.05) continue;
      list.push({
        id: f.id,
        name: f.name,
        side: T.race.sides?.get(f.id),
        x: ((this.v.x + 1) / 2) * W,
        y: ((1 - this.v.y) / 2) * H,
        o: d < 180 ? 1 : (260 - d) / 80,
      });
    }
    this.label(list);
  }
  label(list) {
    const keep = new Set(list.map(l => l.id));
    for (const [id, e] of this.tags)
      if (!keep.has(id)) {
        e.remove();
        this.tags.delete(id);
      }
    for (const l of list) {
      let e = this.tags.get(l.id);
      if (!e) {
        e = el('span');
        $('tags').append(e);
        this.tags.set(l.id, e);
      }
      if (e.textContent !== l.name) e.textContent = l.name;
      e.dataset.side = l.side || '';
      e.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-100%)`;
      e.style.opacity = l.o.toFixed(2);
    }
  }
}
