// Engine, tyres, weather and effects come from sound files (assets/sfx, chosen by js/samples.js). Until they are here, or when they do not load, the same sounds are made in code.
// The radio plays its tracks (assets/radio, listed in tracks.json); a station whose tracks do not load plays a generated tune.
import { clamp, lerp, rng } from './core.js';
import { pickFile, layers, hearing, ducked, LEVELS, kindOf, NEEDED, LOOPS } from './samples.js';
import { Playlist, Shelf, nowPlaying, stationsWith } from './playlist.js';
import { Deck } from './deck.js';
import { LOOP, SONG, STEMS } from './song.js';
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
/** the tune each station makes up when its tracks can't load, and how loud its tracks and tune are */
const TUNES = {
  lowlight: {
    bpm: 74,
    kind: 'lofi',
    root: 50,
    prog: [
      [0, 3, 7, 10, 14],
      [5, 8, 12, 15],
      [-2, 2, 5, 9, 12],
      [3, 7, 10, 14],
    ],
    loud: 1,
  },
  chrome: {
    bpm: 92,
    kind: 'synth',
    root: 45,
    prog: [
      [0, 7, 12, 15],
      [-4, 3, 8, 12],
      [3, 10, 15, 19],
      [-2, 5, 10, 14],
    ],
    loud: 0.9,
  },
  salt: {
    bpm: 80,
    kind: 'desert',
    root: 52,
    prog: [
      [0, 7, 12, 16],
      [-2, 5, 10, 14],
      [5, 12, 17, 21],
      [0, 7, 12, 16],
    ],
    loud: 1,
  },
  meridian: {
    bpm: 56,
    kind: 'ambient',
    root: 48,
    prog: [
      [0, 7, 14, 16, 21],
      [-3, 4, 12, 16, 19],
      [5, 12, 16, 21],
      [-5, 2, 11, 14, 19],
    ],
    loud: 1.5,
    gain: 1.05,
  },
  blue: {
    bpm: 104,
    kind: 'jazz',
    root: 46,
    prog: [
      [0, 4, 7, 11, 14],
      [-3, 1, 4, 7, 11],
      [2, 5, 9, 12, 16],
      [-5, -1, 2, 5, 9],
    ],
    loud: 2,
  },
};
/** Filled from assets/radio/tracks.json before the game starts. A station without tracks is left out. */
export const STATIONS = [];
const FIRST = [
  ['lowlight', '88.1', 'Lowlight', 'Dusty beats', 'Rain on the Bonnet'],
  ['chrome', '93.5', 'Chrome FM', 'Synth after dark', 'Neon Mile'],
  ['salt', '97.7', 'Salt & Sand', 'Slow desert guitar', 'Mesa Waltz'],
  ['meridian', '101.3', 'Meridian', 'Weather for the ears', 'Above the Cloud'],
  ['blue', '104.9', 'Blue Hour', 'Late trio', 'Closing Time'],
].map(([id, freq, name, tag, title]) => ({ id, freq, name, tag, tracks: [{ file: id, title }] }));
export async function loadStations() {
  let list = { stations: FIRST };
  try {
    const got = await fetch('assets/radio/tracks.json').then(r => r.json());
    if (stationsWith(got.stations).length) list = got;
  } catch {
    /* the first five stations still play */
  }
  STATIONS.splice(0, 99, ...stationsWith(list.stations).map(s => ({ ...(TUNES[s.id] || TUNES.lowlight), ...s })));
}
/** The song of the last tape as a station. It comes onto the dial at the end of the last drive. */
const TAPE = { id: 'lasttape', freq: '106.1', name: 'The Last Tape', tag: SONG.title, tracks: [], bpm: SONG.bpm, loud: 1, deck: true };
/** How loud the tape deck is beside the recorded stations. */
const DECK = 0.9;
export class Audio {
  constructor() {
    this.ok = false;
    this.vol = 0.8;
    this.rv = 0.7;
    this.on = true;
    this.st = 0;
    this.R = rng(31);
    this.level = 0;
    this.user = null;
    this.lists = new Map();
    this.levels = { ...LEVELS };
    this.files = new Map();
    this.book = null;
    this.loops = {};
    this.turned = 0;
    this.boomAt = -9;
  }
  /** Loudness of the engine, the road and weather, and the effects. */
  balance(l) {
    Object.assign(this.levels, l);
    if (!this.ok) return;
    const t = this.c.currentTime;
    for (const [k, b] of [
      ['engine', this.engBus],
      ['road', this.roadBus],
      ['effects', this.fxBus],
    ])
      b.gain.setTargetAtTime(this.levels[k] / LEVELS[k], t, 0.05);
  }
  /** picks the station by name, so a saved choice survives new stations */
  find(id) {
    const i = STATIONS.findIndex(s => s.id == id);
    if (i >= 0) this.st = i;
  }
  start() {
    if (this.ok) {
      this.c.state == 'suspended' && this.c.resume();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = (this.c = new A());
    this.ok = true;
    const g = (v, to) => {
      const n = c.createGain();
      n.gain.value = v;
      n.connect(to);
      return n;
    };
    const f = (t, fr, q, to) => {
      const n = c.createBiquadFilter();
      n.type = t;
      n.frequency.value = fr;
      n.Q.value = q;
      n.connect(to);
      return n;
    };
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10;
    lim.ratio.value = 6;
    lim.connect(c.destination);
    this.master = g(this.vol, lim);
    // Four groups with a level each. A blast pushes the others down for a moment.
    this.duck = g(1, this.master);
    this.engBus = g(this.levels.engine / LEVELS.engine, this.duck);
    this.roadBus = g(this.levels.road / LEVELS.road, this.duck);
    this.fxBus = g(this.levels.effects / LEVELS.effects, this.master);
    this.world = f('lowpass', 2200, 0.3, g(1.7, this.roadBus));
    this.motor = f('lowpass', 2200, 0.3, g(1.7, this.engBus));
    this.sfx = g(1.5, this.fxBus);
    // tunnel space
    const len = c.sampleRate * 2.4,
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (this.R() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.conv = c.createConvolver();
    this.conv.buffer = ir;
    this.send = g(0, this.conv);
    this.world.connect(this.send);
    this.motor.connect(this.send);
    this.conv.connect(this.master);
    this.nb = this.noise(4);
    const loop = () => {
      const s = c.createBufferSource();
      s.buffer = this.nb;
      s.loop = true;
      s.start(0, this.R() * 3);
      return s;
    };
    // engine: two detuned saws and a sub through a load-following filter
    this.eg = g(0, this.motor);
    this.ef = f('lowpass', 300, 1.1, this.eg);
    this.eo = [
      ['sawtooth', 1, 0.3],
      ['sawtooth', 1.006, 0.26],
      ['square', 0.5, 0.22],
      ['triangle', 2, 0.12],
    ].map(([t, m, v]) => {
      const o = c.createOscillator();
      o.type = t;
      o.start();
      o.connect(g(v, this.ef));
      return { o, m };
    });
    const eb = loop();
    this.en = g(0.05, this.ef);
    const ebf = f('bandpass', 160, 0.7, this.en);
    eb.connect(ebf);
    const lay = (t, fr, q, to = this.world) => {
      const G = g(0, to),
        F = f(t, fr, q, G);
      loop().connect(F);
      return { G, F };
    };
    this.wind = lay('bandpass', 420, 0.5);
    this.road = lay('lowpass', 170, 0.6);
    this.tyre = lay('bandpass', 950, 1.6);
    this.rainO = lay('highpass', 1900, 0.3);
    this.roof = lay('bandpass', 780, 0.6, this.sfx);
    this.air = lay('bandpass', 620, 0.5, this.sfx);
    this.scr = lay('bandpass', 1400, 0.9, this.sfx);
    // radio chain: small speakers in a dashboard
    this.rg = g(this.rv, this.duck);
    const hp = f('highpass', 95, 0.5, this.rg);
    this.rl = f('lowpass', 7600, 0.4, hp);
    this.bus = g(0.9, this.rl);
    const pr = f('peaking', 1700, 0.8, this.bus);
    pr.gain.value = 2.5;
    this.mix = g(1.9, pr);
    // What the radio itself plays. It steps back for a tape.
    this.dial = g(1, this.mix);
    this.rv_ = c.createConvolver();
    const il = c.sampleRate * 1.7,
      ib = c.createBuffer(2, il, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ib.getChannelData(ch);
      for (let i = 0; i < il; i++) d[i] = (this.R() * 2 - 1) * Math.pow(1 - i / il, 3.2);
    }
    this.rv_.buffer = ib;
    this.verb = g(0.5, this.rv_);
    this.rv_.connect(this.mix);
    this.dl = c.createDelay(1.5);
    this.dl.delayTime.value = 0.42;
    this.dfb = g(0.34, this.dl);
    this.dl.connect(this.dfb);
    this.dl.connect(this.mix);
    this.stat = g(0, this.bus);
    const sf = f('bandpass', 2600, 0.4, this.stat);
    loop().connect(sf);
    this.an = c.createAnalyser();
    this.an.fftSize = 256;
    this.bus.connect(this.an);
    this.ab = new Uint8Array(128);
    this.tune(this.st, true);
    this.timer = setInterval(() => this.sched(), 60);
    this.fetchAll();
  }
  noise(s) {
    const c = this.c,
      b = c.createBuffer(1, c.sampleRate * s, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = this.R() * 2 - 1;
    return b;
  }
  tune(i, quiet) {
    this.st = ((i % STATIONS.length) + STATIONS.length) % STATIONS.length;
    this.step = 0;
    if (!this.ok) return;
    const S = STATIONS[this.st];
    this.stopOwn();
    this.start_(S, quiet);
    const t = this.c.currentTime;
    this.next = t + (quiet ? 0.2 : 0.55);
    this.voices && this.voices.gain.setTargetAtTime(0, t, 0.03);
    const k = S.loud;
    const v = this.c.createGain();
    v.gain.value = k;
    v.connect(this.dial || this.mix);
    const s = this.c.createGain();
    s.gain.value = k;
    s.connect(this.verb);
    const d = this.c.createGain();
    d.gain.value = 1;
    d.connect(this.dl);
    this.voices = v;
    this.vS = s;
    this.vD = d;
    if (!quiet && this.on) {
      this.stat.gain.setValueAtTime(0.16, t);
      this.stat.gain.setTargetAtTime(0, t + 0.34, 0.05);
    }
  }
  /** Recorded music. Tuning in joins a track part-way, as on a real radio; after that each track runs into the next. */
  list(S) {
    let p = this.lists.get(S.id);
    if (!p) this.lists.set(S.id, (p = new Playlist(S.tracks)));
    return p;
  }
  start_(S, quiet) {
    if (S.deck) {
      this.tk = (this.tk || 0) + 1;
      clearTimeout(this.rto);
      if (this.src) this.fadeOut(this.src, 0.1);
      this.src = null;
      this.real = 'on';
      this.title = this.by = SONG.title;
      this.maker = '';
      this.changed = (this.changed || 0) + 1;
      return;
    }
    this.real = 'wait';
    clearTimeout(this.rto);
    this.rto = setTimeout(() => {
      if (this.real == 'wait') this.real = null;
    }, 12000);
    const p = this.list(S);
    p.revive();
    this.put(S, p.now && !quiet ? p.now : p.next(), { after: quiet ? 0.1 : 0.5, join: true });
  }
  /** A track, ready to play. The car's speakers carry nothing above 8 kHz or so, and unpacking at 24 kHz halves the memory of a four-minute track. */
  sound(file) {
    this.shelf =
      this.shelf ||
      new Shelf(async f => {
        const r = await fetch(`assets/radio/${f}.mp3`);
        if (!r.ok) throw new Error(`track ${r.status}`);
        const d = await r.arrayBuffer();
        if (!this.shelf.kept.has(f)) throw new Error('no longer wanted');
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (O)
          try {
            return await new O(2, 1, 24000).decodeAudioData(d.slice(0));
          } catch {
            /* an old browser that only knows its own rate */
          }
        return this.c.decodeAudioData(d);
      });
    return this.shelf.get(file);
  }
  fadeOut(o, time) {
    const t = this.c.currentTime;
    o.g.gain.cancelScheduledValues(t);
    o.g.gain.setTargetAtTime(0, t, time / 3);
    o.s.stop(t + time * 1.6);
  }
  put(S, track, { after = 0, join = false, fade = 0.35 } = {}) {
    const id = (this.tk = (this.tk || 0) + 1),
      c = this.c,
      asked = c.currentTime,
      old = this.src;
    if (old && (join || !track)) {
      this.fadeOut(old, 0.1);
      this.src = null;
    }
    if (!track) {
      this.real = null;
      return;
    }
    this.coming = nowPlaying(track);
    // Someone looking for a station passes many: wait a moment before loading.
    const pause = join && after > 0.1 ? new Promise(f => setTimeout(f, 280)) : Promise.resolve();
    pause
      .then(() => id == this.tk && this.sound(track.file))
      .then(b => {
        if (!b) return;
        if (id != this.tk || this.user) return;
        const at = Math.max(c.currentTime, asked + after),
          s = c.createBufferSource(),
          g = c.createGain(),
          from = join && b.duration > 40 ? (c.currentTime * 7 + S.bpm) % (b.duration * 0.6) : 0;
        s.buffer = b;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(S.gain || 0.62, at + fade);
        s.connect(g);
        g.connect(this.dial || this.mix);
        s.start(at, from);
        if (!join && old) this.fadeOut(old, 2.4);
        this.src = { s, g, end: at + b.duration - from, S };
        this.real = 'on';
        this.title = track.title;
        this.by = nowPlaying(track);
        this.maker = track.by || '';
        this.changed = (this.changed || 0) + 1;
      })
      .catch(() => {
        if (id == this.tk) {
          const p = this.list(S);
          if (p.now === track) this.put(S, p.failed(), { join });
          this.later(S);
        }
      });
  }
  /** Half a minute after a track failed, all of them may be tried again. */
  later(S) {
    clearTimeout(this.lto);
    this.lto = setTimeout(() => {
      this.list(S).revive();
      if (STATIONS[this.st] === S && !this.real && !this.user && this.on) this.start_(S, true);
    }, 30000);
  }
  /** The track after this one. It may have been fetched ahead already. */
  coming_(S) {
    const o = this.src,
      t = o && o.S === S && o.then;
    if (o) o.then = null;
    return t || this.list(S).next();
  }
  /** the next track on this station, now */
  nextTrack() {
    if (this.user) {
      this.user.guest ? this.user.next?.() : this.playOwn(1);
      return;
    }
    if (!this.ok) return;
    const S = STATIONS[this.st];
    if (S.deck) {
      this.deck?.wind(0);
      return;
    }
    if (this.src) this.src.next = true;
    this.put(S, this.coming_(S), { fade: 0.6 });
  }
  /** the player's own files, one after the other */
  files(list) {
    this.playList(
      [...list].map(f => ({ title: f.name.replace(/\.[^.]+$/, ''), file: f })),
      'Your files',
    );
  }
  /** Tracks that are not on a station: [{ title, by, url or file, page }]. */
  playList(tracks, name) {
    if (!tracks.length) return;
    if (!this.ok) this.start();
    if (!this.ok) return;
    this.hush();
    this.own = tracks;
    this.ownName = name || 'Your music';
    this.ownAt = -1;
    this.lost = 0;
    this.on = true;
    this.rg.gain.setTargetAtTime(this.rv, this.c.currentTime, 0.05);
    this.playOwn(1);
  }
  /** The station makes room. */
  hush() {
    this.stopOwn();
    this.tk = (this.tk || 0) + 1;
    if (this.src) {
      this.fadeOut(this.src, 0.1);
      this.src = null;
    }
    this.voices && this.voices.gain.setTargetAtTime(0, this.c.currentTime, 0.03);
  }
  /** Something else plays the music: the radio is silent and only passes on what is asked. */
  guest(name, { next, power } = {}) {
    if (!this.ok) this.start();
    if (!this.ok) return;
    this.hush();
    this.on = true;
    this.guestNow = '';
    this.user = {
      guest: name,
      src: '',
      next,
      play() {
        power?.(true);
      },
      pause() {
        power?.(false);
      },
    };
  }
  playOwn(d, plain) {
    this.stopOwn(true);
    const n = this.own.length,
      q = this.own[(this.ownAt = (this.ownAt + d + n) % n)],
      a = new window.Audio();
    this.user = a;
    this.userName = q.title.slice(0, 40);
    this.userBy = q.by || '';
    this.userPage = q.page || '';
    // Music from elsewhere only goes through the car's speakers when its server allows it. Otherwise it plays as it is.
    if (!plain && !q.plain) {
      if (q.url) a.crossOrigin = 'anonymous';
      this.c.createMediaElementSource(a).connect(this.dial || this.mix);
    } else a.volume = clamp(this.vol * this.rv);
    a.onplaying = () => {
      this.lost = 0;
    };
    a.onended = () => {
      if (this.user === a) this.playOwn(1);
    };
    a.onerror = () => {
      if (this.user !== a) return;
      if (q.url && !q.plain) {
        q.plain = true;
        this.playOwn(0);
        return;
      }
      if (++this.lost < Math.min(n, 6)) this.playOwn(1);
      else {
        this.stopOwn();
        this.onLost?.();
        this.tune(this.st);
      }
    };
    a.src = q.file ? URL.createObjectURL(q.file) : q.url;
    a.play().catch(() => {});
  }
  stopOwn(keep) {
    if (!this.user) return;
    const u = this.user;
    this.user = null;
    if (!u.guest) {
      u.onerror = u.onended = null;
      u.pause();
      if (u.src.startsWith('blob:')) URL.revokeObjectURL(u.src);
      u.removeAttribute('src');
      u.load();
    }
    if (!keep) this.own = null;
  }
  get info() {
    const S = STATIONS[this.st];
    if (this.user) {
      const G = this.user.guest;
      return {
        on: this.on,
        freq: 'MINE',
        name: G || this.ownName,
        now: G ? this.guestNow || 'In its own player' : this.userName,
        by: G ? this.guestNow || 'In its own player' : this.userName + (this.userBy ? `, ${this.userBy}` : ''),
        maker: G ? '' : this.userBy,
        page: G ? '' : this.userPage,
        level: G ? 0.3 : this.level,
      };
    }
    return {
      on: this.on,
      freq: S.freq,
      name: S.name,
      now: (this.real == 'on' && this.title) || S.tag,
      by: (this.real == 'on' && this.by) || S.tag,
      maker: (this.real == 'on' && this.maker) || '',
      level: this.level,
      tag: S.tag,
    };
  }
  radio(id) {
    if (id == 'power') this.on = !this.on;
    else if (id == 'next') this.tune(this.st + 1);
    else if (id == 'prev') this.tune(this.st - 1);
    else if (id == 'track') this.nextTrack();
    else if (id == 'vol+') this.rv = clamp(this.rv + 0.1, 0, 1.2);
    else if (id == 'vol-') this.rv = clamp(this.rv - 0.1, 0, 1.2);
    if (this.ok) {
      this.rg.gain.setTargetAtTime(this.on ? this.rv : 0, this.c.currentTime, 0.05);
      if (this.user) {
        if (this.user.volume !== undefined) this.user.volume = this.own?.[this.ownAt]?.plain ? clamp(this.vol * this.rv) : 1;
        if (id == 'power') this.on ? this.user.play() : this.user.pause();
      }
    }
  }
  // ---- the tape deck ----
  /** Plays stems of the song over the radio, which steps back by as much. want: { stems, vol, chorus }, chorus for only the part that has them all; null for none. */
  tape(want) {
    this.taped = want;
  }
  /** Puts the song on the dial, between its neighbours. */
  airTape() {
    if (STATIONS.some(s => s.id === TAPE.id)) return;
    const after = STATIONS.findIndex(s => +s.freq > +TAPE.freq),
      at = after < 0 ? STATIONS.length : after;
    STATIONS.splice(at, 0, TAPE);
    if (at <= this.st) this.st++;
  }
  runTape() {
    const over = this.taped,
      want = over || (!this.user && this.on && STATIONS[this.st]?.deck ? { stems: STEMS } : null);
    if (!want && !this.deck) return;
    this.deck ||= new Deck(this.c, this.mix, this.rv_);
    const vol = want?.vol ?? 1,
      part = want ? (want.chorus ? 'chorus' : 'song') : this.tapePart;
    if (part !== this.tapePart) {
      this.tapePart = part;
      if (part === 'chorus') this.deck.wind(LOOP[0], LOOP);
      else this.deck.wind(0);
    }
    if (want) this.tapeVol = vol;
    this.dial.gain.setTargetAtTime(over ? 1 - vol : 1, this.c.currentTime, 0.1);
    this.deck.step(want?.stems, this.tapeVol * DECK);
  }
  // ---- instruments ----
  env(t, a, d, v, to) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(to);
    return g;
  }
  osc(type, fr, t, dur, to, det = 0) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.value = fr;
    o.detune.value = det;
    o.connect(to);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }
  keys(m, t, d, v) {
    const g = this.env(t, 0.008, d, v, this.voices);
    g.connect(this.vS);
    const fr = mtof(m);
    this.osc('sine', fr, t, d, g);
    const g2 = this.env(t, 0.004, 0.35, v * 0.35, this.voices);
    this.osc('sine', fr * 4, t, 0.4, g2);
    const g3 = this.env(t, 0.01, d * 0.7, v * 0.3, g);
    this.osc('triangle', fr * 2, t, d, g3, 4);
  }
  pad(m, t, d, v, cut = 900) {
    const c = this.c,
      g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + d * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + d * 1.15);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cut * 0.6, t);
    f.frequency.linearRampToValueAtTime(cut * 1.5, t + d * 0.5);
    f.frequency.linearRampToValueAtTime(cut * 0.6, t + d);
    f.connect(g);
    g.connect(this.voices);
    g.connect(this.vS);
    for (const q of [-7, 6]) this.osc('sawtooth', mtof(m), t, d * 1.15, f, q);
  }
  bass(m, t, d, v, type = 'triangle') {
    const g = this.env(t, 0.012, d, v, this.voices);
    const f = this.c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = type == 'sawtooth' ? 420 : 700;
    f.connect(g);
    this.osc(type, mtof(m), t, d, f);
  }
  pluck(m, t, v, d = 1.6) {
    const c = this.c,
      fr = mtof(m),
      n = Math.max(2, Math.round(c.sampleRate / fr)),
      L = Math.floor(c.sampleRate * d),
      b = c.createBuffer(1, L, c.sampleRate),
      o = b.getChannelData(0);
    const ln = new Float32Array(n);
    let p = 0;
    for (let i = 0; i < n; i++) {
      p = 0.55 * p + 0.45 * (this.R() * 2 - 1);
      ln[i] = p * 2;
    }
    for (let i = 0; i < L; i++) {
      const j = i % n;
      o[i] = ln[j];
      ln[j] = 0.4985 * (ln[j] + ln[(j + 1) % n]);
    }
    const s = c.createBufferSource();
    s.buffer = b;
    const g = this.env(t, 0.002, d, v, this.voices);
    g.connect(this.vS);
    g.connect(this.vD);
    s.connect(g);
    s.start(t);
  }
  kick(t, v) {
    const g = this.env(t, 0.002, 0.26, v, this.voices);
    const o = this.osc('sine', 120, t, 0.28, g);
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
  }
  hit(t, v, fr, q, d, type = 'bandpass', to = this.voices) {
    const s = this.c.createBufferSource();
    s.buffer = this.nb;
    const f = this.c.createBiquadFilter();
    f.type = type;
    f.frequency.value = fr;
    f.Q.value = q;
    const g = this.env(t, 0.001, d, v, to);
    s.connect(f);
    f.connect(g);
    s.start(t, this.R() * 3, d + 0.1);
  }
  sched() {
    if (!this.ok || this.c.state != 'running') return;
    const c = this.c;
    this.an.getByteTimeDomainData(this.ab);
    let m = 0;
    for (const x of this.ab) m = Math.max(m, Math.abs(x - 128));
    this.level = lerp(this.level, this.on ? m / 90 : 0, 0.4);
    // Fetch the next track before this one ends, and lay one over the other.
    const o = this.src;
    if (o && !this.user && !o.next && !o.then && this.on && c.currentTime > o.end - 25) {
      o.then = this.list(o.S).next();
      if (o.then) this.sound(o.then.file).catch(() => {});
    }
    if (o && !this.user && !o.next && c.currentTime > o.end - 2.6) {
      o.next = true;
      this.put(o.S, this.coming_(o.S), { fade: 1.6 });
    }
    this.runTape();
    if (!this.on || this.user || this.real) return;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.35) {
      const S = STATIONS[this.st],
        b = 60 / S.bpm / 4;
      this.play(S, this.step, this.next, b);
      this.step++;
      this.next += b;
    }
  }
  play(S, n, t, b) {
    const R = this.R,
      bar = n >> 4,
      q = n & 15,
      sec = (bar >> 3) % 4,
      ch = S.prog[bar % S.prog.length],
      r = S.root,
      sw = n & 1 ? b * 0.17 : 0;
    const scale = [0, 3, 5, 7, 10, 12, 15, 17];
    if (S.kind == 'lofi') {
      const T = t + sw;
      if (q == 0 || (q == 7 && bar % 2) || (q == 10 && sec)) this.kick(T, 0.5);
      if (q == 4 || q == 12) this.hit(T + 0.012, 0.17, 1700, 0.8, 0.16);
      if (q % 2 == 0 && sec != 0) this.hit(T, 0.035 + R() * 0.02, 7600, 0.7, 0.045, 'highpass');
      if (q == 0 || (q == 6 && R() < 0.35)) ch.forEach((m, i) => this.keys(r + m, T + i * 0.012, b * 14, 0.052));
      if (q % 8 == 0 || (q == 10 && R() < 0.5)) this.bass(r + ch[0] - 12 + (q == 10 ? 7 : 0), T, b * 6, 0.24);
      if (sec > 0 && q % 2 == 0 && R() < 0.2) this.keys(r + 12 + scale[(R() * 8) | 0], T, b * 6, 0.045);
      if (R() < 0.35) this.hit(t + R() * b, 0.012, 3000 + R() * 3000, 3, 0.01);
    } else if (S.kind == 'synth') {
      if (q % 4 == 0 && sec) this.kick(t, 0.46);
      if ((q == 4 || q == 12) && sec > 0) {
        this.hit(t, 0.2, 1900, 0.6, 0.22);
        this.hit(t, 0.09, 900, 0.5, 0.4, 'bandpass', this.vS);
      }
      if (q % 4 == 2 && sec > 0) this.hit(t, 0.05, 8800, 0.6, 0.06, 'highpass');
      if (q % 2 == 0) this.bass(r + ch[0] - 12 + (q == 14 ? 12 : 0), t, b * 1.7, 0.17, 'sawtooth');
      if (q == 0) ch.forEach(m => this.pad(r + m + 12, t, b * 16, 0.018, 1100));
      if (sec != 0 || q % 4 == 0) {
        const m = ch[(n * 3) % ch.length] + (n % 8 > 3 ? 12 : 0);
        const g = this.env(t, 0.004, 0.2, 0.034, this.voices);
        g.connect(this.vD);
        this.osc('square', mtof(r + 12 + m), t, 0.22, g);
      }
      if (sec >= 2 && q % 4 == 0 && R() < 0.5) {
        const g = this.env(t, 0.05, b * 5, 0.045, this.voices);
        g.connect(this.vD);
        g.connect(this.vS);
        this.osc('sawtooth', mtof(r + 24 + scale[(R() * 6) | 0]), t, b * 5, g, 5);
      }
    } else if (S.kind == 'desert') {
      const pat = [0, 2, 1, 3, 2, 1, 3, 2];
      if (q % 2 == 0) this.pluck(r + ch[pat[q >> 1] % ch.length], t + R() * 0.008, 0.2, 2);
      if (q == 0) this.bass(r + ch[0] - 12, t, b * 13, 0.2);
      if (sec > 0 && (q == 0 || q == 10)) this.kick(t, 0.22);
      if (sec > 0 && q == 8) this.hit(t, 0.05, 2400, 0.9, 0.11);
      if (sec > 1 && q % 4 == 0 && R() < 0.45) {
        const m = r + 12 + [0, 2, 4, 7, 9, 12][(R() * 6) | 0];
        const g = this.env(t, 0.06, b * 8, 0.045, this.voices);
        g.connect(this.vS);
        g.connect(this.vD);
        const o = this.osc('triangle', mtof(m), t, b * 8, g);
        o.frequency.setValueAtTime(mtof(m - 1), t);
        o.frequency.linearRampToValueAtTime(mtof(m), t + 0.12);
      }
    } else if (S.kind == 'ambient') {
      if (q == 0) ch.forEach((m, i) => this.pad(r + m + (i > 2 ? 0 : 12), t, b * 17, 0.026, 640));
      if (q % 4 == 0 && R() < 0.32) {
        const m = r + 24 + [0, 2, 4, 7, 9, 14][(R() * 6) | 0];
        const g = this.env(t, 0.01, 3, 0.035, this.voices);
        g.connect(this.vS);
        g.connect(this.vD);
        this.osc('sine', mtof(m), t, 3, g);
      }
      if (q == 0 && bar % 2 == 0) this.bass(r + ch[0] - 12, t, b * 26, 0.13, 'sine');
    } else {
      const T = t + (q % 4 == 2 ? b * 0.6 : 0);
      if (q % 4 == 0) {
        const w = [0, 1, 2, 3][q >> 2];
        this.bass(r - 12 + [ch[0], ch[1], ch[2], ch[0] + (R() < 0.5 ? -1 : 1)][w], t, b * 3.6, 0.25);
      }
      if (q % 4 == 0 || q % 8 == 6) this.hit(T, 0.04, 6800, 1.2, 0.16, 'highpass');
      if (q == 4 || q == 12) this.hit(t, 0.028, 2500, 0.5, 0.1);
      if ((q == 0 && R() < 0.7) || (q == 6 && R() < 0.6) || (q == 10 && R() < 0.35))
        ch.slice(1).forEach((m, i) => this.keys(r + m + 12, T + i * 0.004, b * (3 + R() * 5), 0.036));
      if (sec > 0 && q % 2 == 0 && R() < 0.42) this.keys(r + 24 + [0, 2, 3, 4, 7, 9, 11, 12][(R() * 8) | 0], T, b * 3, 0.05);
    }
  }
  // ---- world ----
  update(dt, p, st) {
    if (!this.ok) return;
    const t = this.c.currentTime,
      S = (a, v, k = 0.08) => a.setTargetAtTime(v, t, k),
      sp = Math.abs(p.v),
      inside = st.view == 'cockpit',
      e = p.C.eng;
    S(this.master.gain, st.paused ? 0.0 : this.vol, 0.1);
    S(this.world.frequency, this.book ? (inside ? 2600 : 14000) : inside ? 1250 : st.view == 'hood' ? 5200 : 3800, 0.25);
    const since = t - this.boomAt;
    // On the page of the tapes one hears them alone, without the car.
    if (!!st.alone !== !!this.alone) {
      this.alone = !!st.alone;
      if (!this.alone) this.balance({});
    }
    if (this.alone) for (const b of [this.engBus, this.roadBus]) S(b.gain, 0);
    S(this.duck.gain, since < 4 ? ducked(since) : 1, 0.04);
    this.look = st.look || 0;
    S(this.send.gain, 0.42 * (st.cover ?? +!!st.inTun), 0.3);
    const real = this.engine(p, inside, S);
    if (real) {
      S(this.eg.gain, 0, 0.1);
      S(this.motor.frequency, (inside ? 1500 : 4200) + p.rpm * (inside ? 1400 : 5200) + p.thr * (inside ? 1500 : 6000), 0.08);
    } else if ((S(this.motor.frequency, inside ? 1250 : 3800, 0.25), e[0] == 0)) {
      this.eo.forEach(({ o }, i) => S(o.frequency, (160 + sp * 21) * [1, 1.5, 0.25, 2.01][i], 0.05));
      S(this.ef.frequency, 700 + sp * 26);
      S(this.eg.gain, 0.012 + 0.03 * clamp(sp / 30) + p.thr * 0.02);
      S(this.en.gain, 0);
    } else {
      const rp = 700 + p.rpm * 5200,
        f = (((rp / 60) * e[0]) / 2) * 0.5;
      this.eo.forEach(({ o, m }) => S(o.frequency, f * m * (1 + Math.sin(t * 23) * 0.004), 0.04));
      S(this.ef.frequency, 170 + p.rpm * 620 + p.thr * 620, 0.07);
      S(this.eg.gain, (0.05 + 0.05 * p.rpm + p.thr * 0.075) * e[2] * (inside ? 1 : 1.5), 0.06);
      S(this.en.gain, 0.05 + p.thr * 0.12);
    }
    const w = sp / 30;
    if (this.ready('road')) {
      this.around(p, st, S, sp, inside);
    } else {
      S(this.wind.G.gain, Math.min(0.22, w * w * 0.075) * (inside ? 0.75 : 1.2) + st.wind * 0.035);
      S(this.wind.F.frequency, 300 + sp * 13);
      S(this.road.G.gain, clamp(w) * 0.22);
      S(this.road.F.frequency, 110 + sp * 3.4);
      S(this.tyre.G.gain, clamp(p.slip * 0.055, 0, 0.16) * (st.snow > 0.4 ? 0.35 : 1) + clamp(st.wet * sp * 0.0011, 0, 0.04));
      S(this.tyre.F.frequency, st.wet > 0.5 ? 2400 : 950 + p.slip * 60);
      const r = st.rain * (1 - (st.cover ?? +!!st.inTun));
      S(this.rainO.G.gain, r * 0.055);
      S(this.roof.G.gain, inside ? r * 0.085 : 0);
      S(this.air.G.gain, inside ? p.cab.fan * 0.0065 + (p.cab.defog ? 0.02 : 0) : 0);
      S(this.scr.G.gain, p.scrape ? clamp(sp / 25) * 0.11 : 0, 0.03);
      S(this.scr.F.frequency, 900 + sp * 30);
    }
    S(this.rl.frequency, inside ? (this.real || this.user ? 13000 : 7600) : st.view == 'cine' ? 9000 : 2600, 0.2);
    S(this.rg.gain, this.on ? this.rv * (inside ? 1 : st.view == 'cine' ? 1 : 0.62) : 0, 0.1);
    if (p.blOn !== this.lb) {
      this.lb = p.blOn;
      if ((p.blink || p.hazard) && !this.shot('tick', { gain: 0.32, speed: p.blOn ? 1.1 : 0.92 }))
        this.hit(t, 0.05, p.blOn ? 2100 : 1500, 6, 0.02, 'bandpass', this.sfx);
    }
    const j = Math.floor(p.s / 16);
    if (j !== this.lj) {
      this.lj = j;
      if (sp > 5 && inside && this.ready('seam')) {
        const k = 0.22 * clamp(sp / 28);
        this.shot('seam', { gain: k });
        this.shot('seam', { gain: k * 0.8, at: 3 / Math.max(sp, 5) });
      } else if (sp > 5 && inside) {
        this.hit(t, 0.05 * clamp(sp / 28), 85, 1, 0.07, 'lowpass', this.sfx);
        this.hit(t + 3 / Math.max(sp, 5), 0.04 * clamp(sp / 28), 80, 1, 0.07, 'lowpass', this.sfx);
      }
    }
  }
  /** People and tempers in Downtown: yelps, thumps, a pop, a small harp, impatient horns. at: metres to the right and ahead. seed: whose voice. */
  life({ kind, seed = 0.5, at = [0, 1] }) {
    const c = this.c,
      t = c.currentTime + 0.005,
      turn = this.look || 0,
      dx = at[0] * Math.cos(turn) - at[1] * Math.sin(turn),
      ds = at[0] * Math.sin(turn) + at[1] * Math.cos(turn),
      h = hearing(dx, ds);
    if (h.gain < 0.01 || (this.lifeN || 0) > 7) return;
    this.lifeN = (this.lifeN || 0) + 1;
    setTimeout(() => this.lifeN--, 700);
    const out = c.createGain();
    out.gain.value = Math.min(1, h.gain * 1.2);
    let end = out;
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = h.pan * 0.8;
      out.connect(p);
      end = p;
    }
    end.connect(this.sfx);
    const tone = (type, f0, f1, at0, long, v, to = out) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t + at0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + at0 + long);
      g.gain.setValueAtTime(0.0001, t + at0);
      g.gain.linearRampToValueAtTime(v, t + at0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at0 + long);
      o.connect(g);
      g.connect(to);
      o.start(t + at0);
      o.stop(t + at0 + long + 0.02);
      return o;
    };
    if (kind == 'yelp') {
      // a cartoon voice: a buzz through the two bands of an open mouth, up, then away
      const f = 230 + seed * 330,
        long = 0.42 + seed * 0.4,
        mix = c.createGain();
      mix.gain.value = 1;
      for (const [fr, q, v] of [
        [720 + seed * 260, 5, 1.1],
        [1250 + seed * 420, 7, 0.7],
        [2700, 6, 0.25],
      ]) {
        const b = c.createBiquadFilter(),
          g = c.createGain();
        b.type = 'bandpass';
        b.frequency.value = fr;
        b.Q.value = q;
        g.gain.value = v;
        mix.connect(b);
        b.connect(g);
        g.connect(out);
      }
      const o = tone('sawtooth', f, f * 0.62, 0, long, 0.5, mix);
      o.frequency.cancelScheduledValues(t);
      o.frequency.setValueAtTime(f * 0.8, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.9, t + long * 0.3);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + long);
      const l = c.createOscillator(),
        d = c.createGain();
      l.frequency.value = 17 + seed * 9;
      d.gain.value = f * 0.09;
      l.connect(d);
      d.connect(o.frequency);
      l.start(t);
      l.stop(t + long);
    } else if (kind == 'thump') {
      tone('sine', 150, 48, 0, 0.16, 0.75);
      this.hit(t, 0.35, 300, 0.7, 0.09, 'lowpass', out);
    } else if (kind == 'pop') {
      tone('sine', 520, 90, 0, 0.13, 0.7);
      this.hit(t, 0.7, 900, 0.6, 0.12, 'lowpass', out);
      for (let i = 0; i < 7; i++) tone('sine', 260 + Math.random() * 700, 120 + Math.random() * 200, 0.04 + Math.random() * 0.3, 0.07, 0.22);
      [0, 4, 7, 12].forEach((m, i) => tone('sine', mtof(84 + m), mtof(84 + m), 0.75 + i * 0.11, 0.8, 0.07));
    } else if (kind == 'honk') {
      const f = 300 + seed * 170,
        n = seed > 0.6 ? 1 : 2;
      for (let i = 0; i < n; i++) for (const k of [1, 1.26]) tone('square', f * k, f * k * 0.995, i * 0.2, n > 1 ? 0.15 : 0.55, 0.09);
    }
  }
  event(e) {
    if (e.type == 'life') {
      if (this.ok) this.life(e);
      return;
    }
    if (!this.ok || this.heard(e)) return;
    const t = this.c.currentTime,
      X = this.sfx;
    if (e.type == 'wall' || e.type == 'car') {
      const f = e.f;
      this.hit(t, 0.2 + f * 0.5, 240, 0.7, 0.18 + f * 0.2, 'lowpass', X);
      this.hit(t, 0.05 + f * 0.3, 1900, 1, 0.09 + f * 0.15, 'bandpass', X);
      if (f > 0.45) this.hit(t + 0.04, 0.16 * f, 5200, 2, 0.35, 'bandpass', X);
    } else if (e.type == 'break') this.breaks(e);
    else if (e.type == 'wiper') {
      this.hit(t + 0.05, 0.028, 1300, 1.2, 0.34, 'bandpass', X);
      this.hit(t + 0.66, 0.022, 1100, 1.2, 0.32, 'bandpass', X);
    } else if (e.type == 'click') this.hit(t, 0.09, 2600, 5, 0.014, 'bandpass', X);
  }
  // ---- sound files ----
  /** Fetches them once the player has made a sound possible. The car's own engine and the crashes come first. */
  async fetchAll() {
    if (this.fetching) return;
    this.fetching = true;
    try {
      const book = (await fetch('assets/sfx/list.json').then(r => r.json())).sounds,
        first = n => (n.startsWith(`engine.${this.kind ?? 4}.`) ? 0 : /^(road|crash|metal|squeal|wind|nos)/.test(n) ? 1 : n.startsWith('engine') ? 3 : 2);
      this.book = book;
      for (const n of [...NEEDED].sort((a, b) => first(a) - first(b))) await Promise.all((book[n] || []).map(f => this.fetchOne(f)));
    } catch (e) {
      console.warn('Sound files:', e.message);
      if (!this.files.size) this.book = null;
    }
  }
  async fetchOne(f) {
    try {
      const r = await fetch(`assets/sfx/${f.file}.mp3`);
      if (r.ok) this.files.set(f.file, await this.c.decodeAudioData(await r.arrayBuffer()));
    } catch {
      /* this one stays the way it was before */
    }
  }
  ready(name) {
    const L = this.book?.[name];
    return !!L && L.some(f => this.files.has(f.file));
  }
  /** A sound that goes on for good, made once. Silent until somebody turns it up. */
  loop(name, to) {
    const was = this.loops[name];
    if (was) return was;
    const f = this.book[name].find(q => this.files.has(q.file)),
      s = this.c.createBufferSource(),
      g = this.c.createGain();
    s.buffer = this.files.get(f.file);
    s.loop = true;
    if (f.loop) {
      s.loopStart = f.loop[0];
      s.loopEnd = f.loop[1];
    }
    g.gain.value = 0;
    s.connect(g);
    g.connect(to);
    s.start(0, (f.loop?.[0] || 0) + Math.random() * 0.8);
    return (this.loops[name] = { s, g });
  }
  /** One sound, once. dx and ds: metres to the right and ahead of the ear. False when its file is not here. */
  shot(name, { gain = 1, at = 0, speed = 1, dx = 0, ds = 0, dull = 0, to = this.fxBus } = {}) {
    if (!this.ok || !this.ready(name)) return false;
    const f = pickFile(
        name,
        this.book[name].filter(q => this.files.has(q.file)),
      ),
      h = hearing(dx, ds),
      far = dx || ds;
    if (far && h.gain < 0.004) return true;
    const c = this.c,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = this.files.get(f.file);
    s.playbackRate.value = f.speed * speed;
    g.gain.value = gain * (far ? h.gain : 1);
    let end = g;
    if (far || dull) {
      const q = c.createBiquadFilter();
      q.type = 'lowpass';
      q.frequency.value = dull || h.dull;
      end.connect(q);
      end = q;
      if (far && c.createStereoPanner) {
        const p = c.createStereoPanner();
        p.pan.value = h.pan * 0.8;
        end.connect(p);
        end = p;
      }
    }
    s.connect(g);
    end.connect(to);
    s.start(c.currentTime + at);
    return true;
  }
  /** The engine from its layers. False while its files are not here. */
  engine(p, inside, S) {
    const e = p.C.eng,
      kind = (this.kind = kindOf(e[0]));
    if (![0, 1, 2, 3].every(i => this.ready(`engine.${kind}.${i}`))) return false;
    const now = layers(e, p.rpm, p.thr),
      dead = p.hurt?.dead,
      still = Math.abs(p.v) < 0.5 && e[0] === 0,
      loud = dead || still ? 0 : (e[2] * 0.55 + 0.35) * (0.42 + 0.3 * p.rpm + 0.5 * p.thr) * (inside ? 0.62 : 0.8) * (e[0] === 0 ? 0.45 : 1);
    for (const n of new Set([...now.map(l => l.name), ...Object.keys(this.loops).filter(n => n.startsWith('engine.'))])) {
      const l = now.find(q => q.name === n),
        o = this.loop(n, this.motor);
      S(o.g.gain, l ? l.gain * loud : 0, 0.045);
      if (l) S(o.s.playbackRate, l.speed * (1 + Math.sin(this.c.currentTime * 19) * 0.002), 0.045);
    }
    return true;
  }
  /** Road, wind, tyres, rain and what else goes on around the car. */
  around(p, st, S, sp, inside) {
    const w = clamp(sp / 45),
      L = (n, v, to = this.world, k = 0.1, speed) => {
        if (!this.ready(n) || (v < 0.002 && !this.loops[n])) return;
        const o = this.loop(n, to);
        S(o.g.gain, v, k);
        if (speed) S(o.s.playbackRate, speed, 0.1);
      },
      rain = st.rain * (1 - (st.cover ?? +!!st.inTun)),
      gale = Math.abs(st.gust || 0),
      slip = clamp((p.slip - 0.35) * 0.75),
      dry = 1 - clamp(st.wet * 0.8 + (st.snow > 0.3 ? 1 : 0));
    if (!this.old) {
      this.old = true;
      for (const q of [this.wind, this.road, this.tyre, this.rainO, this.roof, this.scr]) S(q.G.gain, 0, 0.2);
    }
    L('road', 0.85 * w ** 0.8 * (st.snow > 0.4 ? 0.6 : 1), this.world, 0.1, 0.7 + w * 0.6);
    L('wind', 0.95 * w * w * (inside ? 0.7 : 1.1) + (st.wind > 1 ? 0 : st.wind * 0.16), this.world, 0.2, 0.75 + w * 0.6);
    L('gale', st.wind > 1.2 ? ((inside ? 0.32 : 0.45) + gale * 0.45) * (1 - (st.cover ?? +!!st.inTun)) : 0, this.world, 0.35, 0.92 + gale * 0.16);
    L('squeal', p.free && st.air ? 0 : slip * dry * 0.75, this.world, 0.05, 0.82 + clamp(sp / 40) * 0.3);
    L('spray', clamp(st.wet * sp * 0.022, 0, 0.6), this.world, 0.15, 0.8 + w * 0.4);
    L('rain', rain * (inside ? 0.4 : 0.75), this.roadBus, 0.3);
    L('roof', inside ? rain * 0.85 : 0, this.roadBus, 0.3);
    L('scrape', p.scrape ? clamp(sp / 22) * 0.8 : 0, this.fxBus, 0.03, 0.8 + w * 0.5);
    L('fire', p.hurt?.dead ? 0.7 : clamp(st.fire || 0), this.fxBus, 0.25);
    S(this.air.G.gain, inside ? p.cab.fan * 0.0065 + (p.cab.defog ? 0.02 : 0) : 0);
  }
  nos(on) {
    if (!this.ok) return;
    const t = this.c.currentTime;
    if (!this.ready('nos')) {
      if (on) this.hit(t, 0.3, 2600, 0.5, 0.5, 'highpass', this.sfx);
      return;
    }
    this.loop('nos', this.engBus).g.gain.setTargetAtTime(on ? 0.5 : 0, t, on ? 0.05 : 0.09);
    this.shot(on ? 'nos.on' : 'nos.off', { gain: on ? 0.65 : 0.5 });
  }
  /** Plays what a happening sounds like. False when it has no files. */
  heard(e) {
    const f = clamp(e.f ?? 1),
      R = () => (Math.random() - 0.5) * 3;
    if (!this.ready('crash.hard')) return false;
    const turn = this.look || 0,
      at = e.at ? { dx: e.at[0] * Math.cos(turn) - e.at[1] * Math.sin(turn), ds: e.at[0] * Math.sin(turn) + e.at[1] * Math.cos(turn) } : {};
    if (e.type == 'wall' || e.type == 'car')
      return f > 0.42
        ? this.shot('crash.hard', { gain: 0.45 + f * 0.6, ...(e.side && { dx: e.side * 3, ds: 1 }) })
        : this.shot('crash.soft', { gain: 0.5 + f * 1.2, ...(e.side && { dx: e.side * 3, ds: 1 }) });
    if (e.type == 'wiper') {
      this.shot('wiper', { gain: 0.35, at: 0.03 });
      return this.shot('wiper', { gain: 0.28, at: 0.66, speed: 1.1 });
    }
    if (e.type != 'break') return e.type == 'click' && this.shot('tick', { gain: 0.5, speed: 1.2 });
    const t = this.c.currentTime,
      k = e.kind;
    if (k != 'boom' && this.lastB > t - 0.05) return true;
    this.lastB = t;
    if (k == 'boom') {
      const d = e.at ? Math.hypot(...e.at) : (1 - f) * 150;
      if (d < 60) this.boomAt = t;
      if (d > 95) return this.shot('boom.far', { gain: clamp(1.2 - d / 220, 0.15, 0.9), at: d / 340 });
      return this.shot('boom', { gain: 0.55 + 0.65 * f, ...(d > 6 && { dx: at.dx / 3, ds: at.ds / 3 }) });
    }
    return this.shot({ wreck: 'wreck', glass: 'glass', wood: 'wood', water: 'splash', soft: 'soft', fruit: 'soft' }[k] || 'metal', {
      gain: (k == 'wreck' ? 0.95 : 0.75) * (0.3 + 0.7 * f),
      ...(e.at ? at : { dx: R(), ds: 2 }),
    });
  }
  /** Things breaking, and the police. */
  breaks({ kind, f }) {
    const t = this.c.currentTime,
      X = this.sfx,
      R = this.R,
      tick = (n, span, fr, q, d, v) => {
        for (let i = 0; i < n; i++) this.hit(t + R() * span, v * f * (0.4 + R() * 0.6), fr * (0.6 + R() * 0.9), q, d, 'bandpass', X);
      };
    if (this.lastB > t - 0.035 && kind != 'boom') return;
    this.lastB = t;
    if (kind == 'boom') {
      this.hit(t, 1.25 * f, 70, 0.5, 1.5, 'lowpass', X);
      this.hit(t, 0.8 * f, 420, 0.5, 0.55, 'lowpass', X);
      this.hit(t + 0.02, 0.3 * f, 2400, 0.4, 0.3, 'highpass', X);
      this.hit(t + 0.18, 0.5 * f, 120, 0.4, 2.6, 'lowpass', X);
      tick(14, 1.4, 1900, 5, 0.1, 0.22);
      return;
    }
    if (kind == 'glass') {
      this.hit(t, 0.22 * f, 5200, 0.6, 0.16, 'highpass', X);
      tick(12, 0.42, 5600, 9, 0.05, 0.22);
    } else if (kind == 'wood') {
      this.hit(t, 0.4 * f, 320, 1.4, 0.09, 'bandpass', X);
      tick(6, 0.2, 780, 5, 0.05, 0.34);
    } else if (kind == 'water') {
      this.hit(t, 0.4 * f, 900, 0.5, 0.12, 'bandpass', X);
      this.hit(t + 0.05, 0.16 * f, 2600, 0.3, 2.6, 'highpass', X);
    } else if (kind == 'soft' || kind == 'fruit') {
      this.hit(t, 0.3 * f, 420, 0.8, 0.1, 'lowpass', X);
      tick(5, 0.25, 1500, 1.5, 0.05, 0.1);
    } else if (kind == 'wreck') {
      this.hit(t, 0.95 * f, 130, 0.5, 0.7, 'lowpass', X);
      this.hit(t, 0.45 * f, 900, 0.5, 0.4, 'bandpass', X);
      tick(16, 0.9, 2400, 6, 0.09, 0.3);
      this.hit(t + 0.35, 0.2 * f, 3800, 0.4, 1.7, 'highpass', X);
    } else {
      this.hit(t, 0.4 * f, 520, 2.5, 0.12, 'bandpass', X);
      for (const m of [1, 1.52, 2.31]) {
        const g = this.env(t, 0.002, 0.35, 0.05 * f, X);
        this.osc('triangle', 410 * m * (0.9 + R() * 0.2), t, 0.4, g);
      }
      tick(4, 0.3, 2600, 8, 0.05, 0.16);
    }
  }
  siren(v) {
    if (!this.ok) return;
    const t = this.c.currentTime;
    if (this.ready('siren')) {
      if (this.si) {
        this.si.gain.setTargetAtTime(0, t, 0.1);
        this.sv = 0;
      }
      if (v || this.loops.siren) this.loop('siren', this.roadBus).g.gain.setTargetAtTime(v * v * 0.5, t, 0.12);
      return;
    }
    if (!this.si) {
      if (!v) return;
      const o = this.c.createOscillator(),
        l = this.c.createOscillator(),
        d = this.c.createGain(),
        f = this.c.createBiquadFilter(),
        g = this.c.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 940;
      l.frequency.value = 0.42;
      d.gain.value = 330;
      l.connect(d);
      d.connect(o.frequency);
      f.type = 'bandpass';
      f.frequency.value = 1100;
      f.Q.value = 0.8;
      g.gain.value = 0;
      o.connect(f);
      f.connect(g);
      g.connect(this.world);
      o.start();
      l.start();
      this.si = g;
    }
    if (Math.abs(v - (this.sv || 0)) < 0.01) return;
    this.sv = v;
    this.si.gain.setTargetAtTime(v * v * 0.2, t, 0.12);
  }
  /** The helicopter overhead: blades that beat the air, eleven times a second. v: 0 to 1 by nearness. */
  rotor(v) {
    if (!this.ok || (!v && !this.ro)) return;
    const c = this.c,
      t = c.currentTime;
    if (!this.ro) {
      const n = c.createBufferSource(),
        b = c.createBuffer(1, c.sampleRate, c.sampleRate),
        d = b.getChannelData(0),
        f = c.createBiquadFilter(),
        g = c.createGain();
      // One second holds eleven beats, each a soft thud with a hiss behind it.
      for (let i = 0; i < d.length; i++) {
        const u = ((i / d.length) * 11) % 1,
          e = Math.exp(-u * 7) * Math.min(1, u * 30);
        d[i] = (Math.random() * 2 - 1) * (0.16 + 0.84 * e) * 0.6 + Math.sin(u * 6.283 * 2.2) * e * 0.5;
      }
      n.buffer = b;
      n.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 620;
      g.gain.value = 0;
      n.connect(f);
      f.connect(g);
      g.connect(this.roadBus);
      n.start();
      this.ro = { g, f };
    }
    this.ro.g.gain.setTargetAtTime(v * v * 0.75, t, 0.2);
    this.ro.f.frequency.setTargetAtTime(260 + 900 * v, t, 0.2);
  }
  thunder(d) {
    if (!this.ok || this.shot('thunder', { at: d, gain: clamp(1 - d * 0.17, 0.25, 0.9), dull: clamp(9000 - d * 1500, 900, 9000) })) return;
    const t = this.c.currentTime + d,
      v = clamp(0.75 - d * 0.15, 0.14, 0.7);
    this.hit(t, v * 0.4, 900, 0.4, 0.5, 'lowpass', this.world);
    this.hit(t + 0.06, v, 120, 0.4, 3.2, 'lowpass', this.sfx);
    this.hit(t + 0.7, v * 0.5, 80, 0.4, 3.4, 'lowpass', this.sfx);
  }
  horn(on) {
    if (!this.ok) return;
    if (this.ready('horn')) {
      if (on || this.loops.horn) this.loop('horn', this.fxBus).g.gain.setTargetAtTime(on ? 0.34 : 0, this.c.currentTime, 0.012);
      if (!this.hn) return;
    }
    if (on && !this.hn) {
      const g = this.c.createGain();
      g.gain.value = 0.1;
      g.connect(this.sfx);
      this.hn = [392, 494].map(f => {
        const o = this.c.createOscillator();
        o.type = 'square';
        o.frequency.value = f;
        const l = this.c.createBiquadFilter();
        l.type = 'lowpass';
        l.frequency.value = 1700;
        o.connect(l);
        l.connect(g);
        o.start();
        return o;
      });
    } else if (!on && this.hn) {
      this.hn.forEach(o => o.stop());
      this.hn = null;
    }
  }
  chime(k = 1) {
    if (!this.ok) return;
    const t = this.c.currentTime;
    [0, 4, 7].forEach((m, i) => {
      const g = this.env(t + i * 0.09, 0.005, 0.7, 0.08, this.sfx);
      this.osc('sine', mtof(72 + m + (k > 1 ? 5 : 0)), t + i * 0.09, 0.7, g);
    });
  }
}
