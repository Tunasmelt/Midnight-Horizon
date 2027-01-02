// FEAT-075: one song in five stems, made in code.
import { describe, it, expect } from 'vitest';
const mods = import.meta.glob('../../js/*.js');
const load = async name => (mods[`../../js/${name}.js`] ? mods[`../../js/${name}.js`]() : {});
const song = await load('song'), deck = await load('deck');
const all = () => Array.from({ length: song.SONG.steps }, (_, n) => song.notes(n));
const seconds = () => (song.SONG.steps * 60) / song.SONG.bpm / 4;

/** A pretend sound system: every gain remembers what it was told, every source what it plays through. */
function sound() {
  const made = [];
  const param = (value = 0) => {
    const p = { value, told: [] };
    for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) p[k] = (v, t) => p.told.push([k, v, t]);
    p.cancelScheduledValues = () => {};
    return p;
  };
  const node = kind => {
    const n = { kind, to: [], connect(q) { n.to.push(q); return q; }, disconnect() {}, start(t) { n.at = t; }, stop() {} };
    for (const k of ['gain', 'frequency', 'detune', 'Q', 'delayTime', 'playbackRate', 'pan']) n[k] = param(k === 'gain' ? 1 : 0);
    made.push(n);
    return n;
  };
  const c = { currentTime: 0, sampleRate: 8000, state: 'running' };
  for (const k of ['Gain', 'Oscillator', 'BiquadFilter', 'BufferSource', 'Delay', 'Convolver', 'DynamicsCompressor', 'StereoPanner']) c[`create${k}`] = () => node(k);
  c.createBuffer = (ch, n) => ({ getChannelData: () => new Float32Array(n) });
  c.createPeriodicWave = () => ({});
  return { c, made, out: node('out') };
}
const run = (d, c, time, want, vol = 1) => {
  const heard = [];
  for (const end = c.currentTime + time; c.currentTime < end; c.currentTime += 0.06) heard.push(...d.step(want, vol));
  return heard;
};

describe('REQ-225 one song in five stems', () => {
  it('REQ-225.a each stem plays, for at least three minutes', () => {
    expect(song.STEMS).toEqual(['drums', 'bass', 'chords', 'melody', 'voice']);
    const heard = new Set(all().flat().map(e => e.stem));
    for (const s of song.STEMS) expect(heard.has(s), s).toBe(true);
    expect(seconds()).toBeGreaterThanOrEqual(180);
  });
  it('REQ-225.b the same step gives the same notes, also the next time round', () => {
    for (const n of [0, 77, 400, song.SONG.steps - 1]) {
      expect(song.notes(n)).toEqual(song.notes(n));
      expect(song.notes(n + song.SONG.steps)).toEqual(song.notes(n));
    }
  });
  it('REQ-225.c every pitch is in the key', () => {
    const pitched = all().flat().filter(e => e.stem !== 'drums');
    expect(pitched.length).toBeGreaterThan(300);
    const key = new Set(song.SONG.key);
    expect(key.size).toBe(7);
    for (const e of pitched) expect(key.has(((e.midi % 12) + 12) % 12), `${e.stem} ${e.midi}`).toBe(true);
  });
  it('REQ-225.d four different sections, and all five stems in the last before the end', () => {
    const parts = song.SONG.sections;
    expect(new Set(parts.map(p => p.name)).size).toBeGreaterThanOrEqual(4);
    expect(parts.reduce((a, p) => a + p.bars, 0) * 16).toBe(song.SONG.steps);
    const last = parts.at(-2), from = parts.slice(0, -2).reduce((a, p) => a + p.bars, 0) * 16;
    const heard = new Set(Array.from({ length: last.bars * 16 }, (_, i) => song.notes(from + i)).flat().map(e => e.stem));
    expect([...heard].sort()).toEqual([...song.STEMS].sort());
  });
});

describe('REQ-226 any choice of stems', () => {
  it('REQ-226.a only the chosen stems are heard', () => {
    const { c, out } = sound(), d = new deck.Deck(c, out);
    const heard = run(d, c, 60, ['bass', 'chords']);
    expect(new Set(heard.map(e => e.stem))).toEqual(new Set(['bass', 'chords']));
    expect(d.levels.drums).toBe(0);
    expect(d.levels.bass).toBe(1);
  });
  it('REQ-226.b a stem comes and goes without a jump', () => {
    const { c, out } = sound(), d = new deck.Deck(c, out);
    run(d, c, 2, ['bass']);
    let was = d.levels.voice, from = 0, full = 0;
    for (let i = 0; i < 100; i++) {
      run(d, c, 0.06, ['bass', 'voice']);
      expect(Math.abs(d.levels.voice - was)).toBeLessThan(0.15);
      was = d.levels.voice;
      if (!from && was > 0) from = i;
      if (!full && was === 1) full = i;
    }
    expect((full - from) * 0.06).toBeGreaterThanOrEqual(0.5);
    for (let i = 0; i < 100; i++) {
      run(d, c, 0.06, ['bass']);
      expect(Math.abs(d.levels.voice - was)).toBeLessThan(0.15);
      was = d.levels.voice;
    }
    expect(was).toBe(0);
  });
  it('REQ-226.c a stem that joins later is in time', () => {
    const one = sound(), two = sound(), a = new deck.Deck(one.c, one.out), b = new deck.Deck(two.c, two.out);
    run(a, one.c, 40, ['chords']);
    run(b, two.c, 40, ['chords', 'drums']);
    const late = run(a, one.c, 20, ['chords', 'drums']), always = run(b, two.c, 20, ['chords', 'drums']);
    const beats = l => l.filter(e => e.stem === 'drums').map(e => [e.step, +e.time.toFixed(4)]);
    expect(beats(late).length).toBeGreaterThan(20);
    expect(beats(late).slice(-20)).toEqual(beats(always).slice(-20));
  });
});

describe('edge cases', () => {
  it('EC-1 no choice and unknown stems are silence', () => {
    const { c, out } = sound(), d = new deck.Deck(c, out);
    for (const want of [[], null, undefined, ['banjo'], 'x']) expect(run(d, c, 5, want)).toEqual([]);
  });
  it('EC-2 after a long pause it goes on from now', () => {
    const { c, out } = sound(), d = new deck.Deck(c, out);
    run(d, c, 5, ['drums', 'bass']);
    c.currentTime += 600;
    const heard = d.step(['drums', 'bass'], 1);
    expect(heard.length).toBeLessThan(20);
    for (const e of heard) expect(e.time).toBeGreaterThanOrEqual(c.currentTime);
  });
});
