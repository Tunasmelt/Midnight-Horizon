// The song of The Last Tape: every note of its five stems, worked out from the step alone. Pure numbers.
/** The five strands of the song. Each lies on a tape of its own. */
export const STEMS = ['drums', 'bass', 'chords', 'melody', 'voice'];
const BAR = 16,
  part = (name, bars, stems) => ({ name, bars, stems }),
  sections = [
    part('intro', 8, ['chords', 'melody']),
    part('verse', 16, ['drums', 'bass', 'chords', 'melody']),
    part('chorus', 8, STEMS),
    part('second verse', 12, STEMS),
    part('bridge', 8, ['bass', 'chords', 'melody', 'voice']),
    part('last chorus', 16, STEMS),
    part('outro', 4, ['bass', 'chords', 'melody']),
  ];
/** key: the seven notes of D minor, counted from C. */
export const SONG = {
  title: 'Leave the Tape Running',
  bpm: 86,
  key: [2, 4, 5, 7, 9, 10, 0],
  sections,
  steps: sections.reduce((a, p) => a + p.bars, 0) * BAR,
};
/** Chords as they are played: the bass note and what the keys hold above it. */
const Dm = [38, [53, 57, 60, 64]],
  Bb = [34, [50, 53, 57, 60]],
  F = [41, [52, 57, 60, 67]],
  C = [36, [52, 55, 62, 64]],
  Am = [33, [52, 55, 60, 64]],
  Gm = [31, [53, 58, 62, 65]],
  Csus = [36, [53, 55, 60, 62]];
const CHORDS = {
  intro: [Dm, Bb, F, C],
  verse: [Dm, Bb, F, C],
  'second verse': [Dm, Bb, F, C],
  chorus: [Bb, C, Am, Dm, Gm, Am, Bb, C],
  'last chorus': [Bb, C, Am, Dm, Gm, Am, Bb, C],
  bridge: [Gm, Bb, Dm, Csus],
  outro: [Bb, C, Dm, Dm],
};
/** Tunes, one list for each bar: step, length, note. */
const ANSWER = [
    [[6, 2, 69], [8, 2, 72], [10, 6, 74]],
    [[12, 2, 72], [14, 2, 69]],
    [[0, 6, 67], [8, 2, 65], [10, 2, 67], [12, 4, 69]],
    [[4, 2, 67], [6, 8, 64]],
    [[0, 3, 76], [3, 3, 74], [6, 6, 69]],
    [[8, 2, 70], [10, 2, 72], [12, 4, 74]],
    [[0, 2, 72], [2, 2, 74], [4, 6, 77], [12, 4, 76]],
    [[0, 3, 74], [3, 3, 72], [6, 8, 67]],
  ],
  HOOK = [
    [[0, 6, 74], [6, 2, 72], [8, 7, 70]],
    [[0, 6, 72], [6, 2, 70], [8, 7, 67]],
    [[0, 4, 69], [4, 4, 72], [8, 6, 76], [14, 2, 74]],
    [[0, 13, 74]],
    [[0, 6, 74], [6, 2, 72], [8, 7, 70]],
    [[0, 6, 72], [6, 2, 70], [8, 7, 69]],
    [[0, 4, 70], [4, 4, 72], [8, 8, 74]],
    [[0, 10, 76], [10, 5, 72]],
  ],
  HUM = [[[0, 14, 69]], [[0, 8, 70], [8, 7, 69]], [[0, 14, 67]], [[0, 6, 64], [6, 9, 67]]],
  HIGH = [[[0, 14, 70]], [[0, 14, 74]], [[0, 8, 77], [8, 7, 76]], [[0, 14, 72]]],
  LAST = [[[0, 4, 70], [4, 4, 72], [8, 8, 74]], [[0, 6, 72], [6, 9, 67]], [[0, 4, 69], [4, 12, 74]], []];

/** Which section a step lies in, and how many bars into it. */
export function sectionAt(step) {
  let bar = Math.floor(step / BAR);
  for (const p of sections) {
    if (bar < p.bars) return { ...p, bar };
    bar -= p.bars;
  }
  return null;
}
/** The first step of a section. */
export const startOf = name => sections.slice(0, sections.findIndex(p => p.name === name)).reduce((a, p) => a + p.bars, 0) * BAR;
/** The part in which all five stems sound: what an old car plays over and over. */
export const LOOP = [startOf('last chorus'), startOf('outro')];

/** A little push and pull, the same every time round. */
const sway = n => ((n * 7919) % 97) / 97;
const tune = (bars, bar, q, more) => (bars[bar % bars.length] || []).filter(e => e[0] === q).map(([, len, midi]) => ({ midi, len, ...more }));

function drums(name, bar, bars, q, n) {
  const out = [],
    big = /chorus/.test(name),
    fill = bar % 8 === 7 && q >= 12;
  const on = (kind, vel, late = 0) => out.push({ stem: 'drums', kind, vel, len: 1, late });
  if (q === 0 || (q === 7 && bar % 2) || q === 10 || (big && q === 3 && bar % 4 === 2)) on('kick', q === 0 ? 1 : 0.8);
  if (q === 4 || q === 12) on('snare', 0.9, 0.09);
  if (q === 15 && bar % 2) on('snare', 0.16);
  if (fill && q > 12) on('snare', 0.25 + (q - 12) * 0.14);
  if (q % 2 === 0 || (big && q % 4 === 3)) on('hat', (q % 4 === 2 ? 0.62 : 0.4) + sway(n) * 0.16);
  if (big && q === 14 && bar % 4 === 3) on('open', 0.5);
  if (bar === 0 && q === 0 && bars > 4) on('crash', 0.5);
  return out;
}
function bass(name, root, next, bar, q) {
  const on = (midi, len, vel) => [{ stem: 'bass', kind: 'bass', midi, len, vel }];
  if (name === 'outro' && bar > 2) return [];
  if (name === 'bridge' || name === 'outro') return q === 0 ? on(root, 15, 0.9) : [];
  if (q === 0) return on(root, 6, 1);
  if (q === 7) return on(root, 2, 0.66);
  if (q === 10) return on(root + 12, 3, 0.8);
  // The last one leads on: a step of the key below the root that follows.
  if (q === 14) return on(SONG.key.includes((next - 2) % 12) ? next - 2 : next - 1, 2, 0.7);
  return [];
}
function chords(name, [root, held], bar, q) {
  const out = [],
    press = (len, vel) => held.forEach((midi, i) => out.push({ stem: 'chords', kind: 'keys', midi, len, vel, late: i * 0.05 }));
  if (q === 0) {
    press(name === 'bridge' ? 15 : 9, 0.9);
    out.push({ stem: 'chords', kind: 'keys', midi: root + 12, len: 12, vel: 0.7 });
  }
  if (q === 10 && name !== 'bridge' && name !== 'outro') press(5, 0.6);
  if (/chorus|bridge/.test(name) && q === 0) for (const midi of held) out.push({ stem: 'chords', kind: 'pad', midi: midi + 12, len: 16, vel: 0.5 });
  return out;
}
function melody(name, held, bar, q) {
  const lead = { stem: 'melody', kind: 'lead' };
  if (name === 'intro') return tune(ANSWER, bar, q, { ...lead, vel: 0.8 });
  if (name === 'verse') return tune(ANSWER, bar, q, { ...lead, vel: bar < 8 ? 0.8 : 0.95 });
  if (name === 'second verse') return bar % 4 > 1 ? tune(ANSWER, bar, q, { ...lead, vel: 0.7 }) : [];
  if (name === 'outro') return tune(LAST, bar, q, { ...lead, vel: 0.9 });
  // Under the voice the melody breaks up the chords.
  if (q % 2 || (name === 'bridge' && q % 4)) return [];
  return [{ ...lead, midi: held[[0, 2, 3, 1, 3, 2, 1, 2][q >> 1]] + 12, len: 2, vel: 0.42 + (q % 8 === 0) * 0.14 }];
}
function voice(name, bar, q) {
  const sing = { stem: 'voice', kind: 'sing' };
  if (/chorus/.test(name)) return tune(HOOK, bar, q, { ...sing, vowel: 'ah', vel: 0.95 });
  if (name === 'bridge') return tune(HIGH, bar, q, { ...sing, vowel: 'oh', vel: 0.8 });
  return tune(HUM, bar, q, { ...sing, vowel: 'oo', vel: 0.6 });
}
/** What begins at one step of the song: stem, kind, midi, len in steps, vel, and late, how far behind the step in steps. */
export function notes(step) {
  const n = ((step % SONG.steps) + SONG.steps) % SONG.steps,
    { name, bar, bars, stems } = sectionAt(n),
    q = n % BAR,
    line = CHORDS[name],
    now = line[bar % line.length],
    swing = q % 2 ? 0.16 : 0,
    out = [];
  if (stems.includes('drums')) out.push(...drums(name, bar, bars, q, n));
  if (stems.includes('bass')) out.push(...bass(name, now[0], line[(bar + 1) % line.length][0], bar, q));
  if (stems.includes('chords')) out.push(...chords(name, now, bar, q));
  if (stems.includes('melody')) out.push(...melody(name, now[1], bar, q));
  if (stems.includes('voice')) out.push(...voice(name, bar, q));
  return out.map(e => ({ ...e, late: (e.late || 0) + swing }));
}
/** The chosen stems, without what does not exist. */
export const chosen = want => (Array.isArray(want) ? STEMS.filter(s => want.includes(s)) : []);
/** Seconds a stem takes to come in or go out. */
export const FADE = 0.9;
/** Moves the level of each stem towards the choice. */
export function fade(levels, want, dt) {
  const by = Math.max(0, dt) / FADE;
  for (const s of STEMS) levels[s] = want.includes(s) ? Math.min(1, levels[s] + by) : Math.max(0, levels[s] - by);
  return levels;
}
