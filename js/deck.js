// The tape deck: plays the song (js/song.js) through Web Audio, all stems on one clock and each with a level of its own.
import { SONG, STEMS, chosen, fade, notes } from './song.js';
const hz = m => 440 * 2 ** ((m - 69) / 12),
  AHEAD = 0.35,
  STEP = 60 / SONG.bpm / 4;
/** How loud each stem is in the mix when it is all the way in. */
const MIX = { drums: 0.8, bass: 0.9, chords: 0.78, melody: 0.9, voice: 0.9 };
/** What makes a vowel: the middle of each band, how narrow it is, how loud. */
const VOWELS = {
  ah: [[760, 7, 1], [1180, 9, 0.62], [2700, 11, 0.24], [3500, 12, 0.1]],
  oh: [[480, 7, 1], [880, 9, 0.5], [2600, 11, 0.14], [3400, 12, 0.06]],
  oo: [[340, 7, 1], [740, 9, 0.3], [2500, 11, 0.06], [3300, 12, 0.03]],
};

export class Deck {
  /** out: where the music goes. space: an echo to send a little into, if there is one. */
  constructor(c, out, space = null) {
    this.c = c;
    this.levels = Object.fromEntries(STEMS.map(s => [s, 0]));
    this.master = this.gain(0, out);
    this.stems = {};
    this.wet = {};
    for (const s of STEMS) {
      this.stems[s] = this.gain(0, this.master);
      if (space) {
        this.wet[s] = this.gain({ drums: 0.05, bass: 0, chords: 0.16, melody: 0.24, voice: 0.3 }[s], space);
        this.stems[s].connect(this.wet[s]);
      }
    }
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate),
      d = n.getChannelData(0);
    for (let i = 0, a = 7; i < d.length; i++) {
      a = (a * 16807) % 2147483647;
      d[i] = (a / 2147483647) * 2 - 1;
    }
    this.hiss = n;
    this.at = 0;
    this.loop = null;
  }
  gain(v, to) {
    const g = this.c.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }
  /** Puts the tape at a step. loop: [from, to] to play only that part, over and over. */
  wind(step = 0, loop = null) {
    this.at = step;
    this.loop = loop;
    this.next = 0;
    this.sung = null;
  }
  /** Called often. want: the stems to hear; vol: how loud the deck is. Gives what it has just put down to play. */
  step(want, vol = 1) {
    const now = this.c.currentTime,
      on = chosen(want),
      heard = [];
    fade(this.levels, on, Math.min(0.1, now - (this.was ?? now)));
    this.was = now;
    this.master.gain.setTargetAtTime(vol, now, 0.08);
    for (const s of STEMS) this.stems[s].gain.setTargetAtTime(this.levels[s] ** 1.5 * MIX[s], now, 0.04);
    if (!on.length && STEMS.every(s => !this.levels[s])) {
      this.next = 0;
      return heard;
    }
    // After a pause the song goes on from where it was.
    if (!(this.next > now - 0.02)) this.next = now + 0.05;
    while (this.next < now + AHEAD) {
      for (const e of notes(this.at))
        if (on.includes(e.stem)) {
          const time = this.next + e.late * STEP;
          this.play(e, time);
          heard.push({ ...e, step: this.at, time });
        }
      this.next += STEP;
      this.at = this.loop && this.at + 1 >= this.loop[1] ? this.loop[0] : (this.at + 1) % SONG.steps;
    }
    return heard;
  }
  play(e, t) {
    const to = this.stems[e.stem],
      d = (e.len || 1) * STEP;
    if (e.stem === 'drums') this.drum(e.kind, t, e.vel, to);
    else if (e.kind === 'bass') this.bass(hz(e.midi), t, d, e.vel, to);
    else if (e.kind === 'keys') this.keys(hz(e.midi), t, d, e.vel, to);
    else if (e.kind === 'pad') this.pad(hz(e.midi), t, d, e.vel, to);
    else if (e.kind === 'lead') this.lead(hz(e.midi), t, d, e.vel, to);
    else this.sing(e, t, d, to);
  }
  // ---------- instruments ----------
  /** Up in a seconds, then falling away over d. */
  env(t, a, d, v, to) {
    const g = this.gain(0, to);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  osc(type, f, t, d, to, det = 0) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = det;
    o.connect(to);
    o.start(t);
    o.stop(t + d + 0.05);
    return o;
  }
  filter(type, f, q, to) {
    const n = this.c.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    n.connect(to);
    return n;
  }
  noise(t, d, to) {
    const s = this.c.createBufferSource();
    s.buffer = this.hiss;
    s.start(t, (t * 7.3) % 0.5, d + 0.05);
    s.connect(to);
  }
  drum(kind, t, v, to) {
    if (kind === 'kick') {
      const o = this.osc('sine', 118, t, 0.3, this.env(t, 0.003, 0.28, v * 0.85, to));
      o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
      this.noise(t, 0.02, this.filter('lowpass', 1400, 0.5, this.env(t, 0.001, 0.02, v * 0.18, to)));
    } else if (kind === 'snare') {
      this.noise(t, 0.2, this.filter('bandpass', 1900, 0.6, this.env(t, 0.001, 0.17, v * 0.62, to)));
      const o = this.osc('triangle', 210, t, 0.12, this.env(t, 0.001, 0.1, v * 0.26, to));
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    } else {
      const [f, d, k] = { hat: [7800, 0.045, 0.16], open: [7200, 0.26, 0.15], crash: [5200, 1.5, 0.16] }[kind];
      this.noise(t, Math.min(d, 0.9), this.filter('highpass', f, 0.6, this.env(t, 0.001, d, v * k, to)));
    }
  }
  bass(f, t, d, v, to) {
    const g = this.env(t, 0.012, d * 1.15, v * 0.46, to),
      low = this.filter('lowpass', 620, 0.8, g);
    low.frequency.setValueAtTime(900, t);
    low.frequency.exponentialRampToValueAtTime(320, t + 0.22);
    this.osc('triangle', f, t, d * 1.2, low);
    this.osc('sawtooth', f, t, d * 1.2, this.gain(0.22, low));
  }
  /** An electric piano: a soft body, and a bell that is gone at once. */
  keys(f, t, d, v, to) {
    const long = d + 0.5,
      g = this.env(t, 0.008, long, v * 0.13, to),
      o = this.osc('sine', f, t, long, g),
      bell = this.env(t, 0.002, 0.35, f * 1.1 * v, o.frequency);
    this.osc('sine', f * 2, t, long, bell);
    this.osc('sine', f, t, long, this.gain(0.5, g), 7);
    this.osc('sine', f * 7, t, 0.12, this.env(t, 0.001, 0.07, v * 0.012, to));
  }
  pad(f, t, d, v, to) {
    const g = this.gain(0, to),
      low = this.filter('lowpass', 900, 0.4, g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v * 0.034, t + d * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + d * 1.12);
    for (const det of [-8, 7]) this.osc('sawtooth', f, t, d * 1.12, low, det);
  }
  /** A glassy lead with a slow shake in it. */
  lead(f, t, d, v, to) {
    const long = Math.max(0.35, d) + 0.35,
      g = this.env(t, 0.006, long, v * 0.3, to),
      low = this.filter('lowpass', Math.min(5200, f * 5), 0.5, g),
      o = this.osc('triangle', f, t, long, low);
    this.osc('sine', f * 2, t, 0.5, this.env(t, 0.002, 0.3, v * 0.07, to));
    this.osc('sine', 5.1, t, long, this.gain(f * 0.005, o.frequency));
  }
  /** Somebody singing without words: a buzz that slides from note to note, shaped by the mouth. */
  sing({ midi, vel, vowel }, t, d, to) {
    const f = hz(midi),
      last = this.sung,
      tied = last && Math.abs(t - last.end) < STEP * 0.6,
      from = tied ? hz(last.midi) : f * 0.965,
      g = this.gain(0, to);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * 0.8, t + (tied ? 0.045 : 0.1));
    g.gain.setValueAtTime(vel * 0.8, t + Math.max(0.11, d - 0.07));
    g.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.2, d + 0.06));
    const throat = this.c.createGain();
    for (const [at, q, k] of VOWELS[vowel] || VOWELS.ah) {
      const band = this.filter('bandpass', at, q, this.gain(k, g));
      throat.connect(band);
    }
    for (const det of [-6, 5]) {
      const o = this.osc('sawtooth', from, t, d + 0.08, this.gain(0.5, throat), det);
      o.frequency.exponentialRampToValueAtTime(f, t + (tied ? 0.07 : 0.12));
      // The shake comes late in a note, as with a real singer.
      const shake = this.gain(0, o.frequency);
      shake.gain.setValueAtTime(0, t);
      shake.gain.setValueAtTime(0, t + 0.28);
      shake.gain.linearRampToValueAtTime(f * 0.009, t + 0.7);
      this.osc('sine', 5.4, t, d + 0.08, shake);
    }
    this.noise(t, Math.min(0.9, d), this.gain(0.05, throat));
    this.sung = { midi, end: t + d };
  }
}
