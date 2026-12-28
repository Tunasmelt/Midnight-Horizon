// The lag test: a short drive through Downtown, four times, each time with something else left out. What gets faster shows what is slow. Pure numbers and words.
export const STAGES = [
  { id: 'usual', name: 'As you play it' },
  { id: 'small', name: 'Half the picture size' },
  { id: 'empty', name: 'Empty streets' },
  { id: 'night', name: 'Night and rain' },
];
export const SECONDS = 6,
  SETTLE = 2;
/** A frame longer than this is a hidden tab, not a slow device. */
const AWAY = 500;
const middle = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))];
export function sum(frames) {
  const s = [...frames].sort((a, b) => a - b);
  if (!s.length) return null;
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  return { fps: Math.round(1000 / mean), usual: middle(s, 0.5), slow: middle(s, 0.95), stutters: s.filter(v => v > Math.max(34, middle(s, 0.5) * 2)).length };
}
export class Lag {
  constructor() {
    this.n = -1;
    this.left = 0;
    this.results = [];
    this.list = [];
  }
  get stage() {
    return STAGES[this.n];
  }
  /** One frame of so many milliseconds. Gives { type: 'stage', stage } or { type: 'end', results }. */
  frame(ms) {
    if (this.n >= STAGES.length) return null;
    if (this.n >= 0 && ms < AWAY) {
      this.left -= ms / 1000;
      if (this.left < SECONDS) this.list.push(ms);
    }
    if (this.n >= 0 && this.left > 0) return null;
    if (this.n >= 0) this.results.push({ ...STAGES[this.n], ...sum(this.list) });
    this.list = [];
    this.left = SECONDS + SETTLE;
    if (++this.n >= STAGES.length) return { type: 'end', results: this.results };
    return { type: 'stage', stage: STAGES[this.n], n: this.n + 1, of: STAGES.length };
  }
}
const LESS = { ultra: 'quality', quality: 'balanced', balanced: 'performance' };
/** What the numbers mean. mode: the graphics mode now; cap: the frame rate that is asked for, 0 for as many as possible. */
export function judge(results, { mode = 'balanced', cap = 0 } = {}) {
  const by = Object.fromEntries(results.map(r => [r.id, r])),
    { usual, small, empty, night } = by,
    goal = cap || 60,
    bad = Math.min(usual.fps, night.fps),
    picture = small.usual < usual.usual * 0.78,
    streets = empty.usual < usual.usual * 0.78,
    stutter = usual.stutters + night.stutters > 6;
  if (bad >= goal * 0.92) return { smooth: !stutter, why: stutter ? 'Fast enough, but it stutters now and then' : 'Smooth', do: '', mode: null, traffic: null };
  if (bad >= 28 && usual.fps >= 28 && goal > 30 && !LESS[mode])
    return { smooth: false, why: 'This device manages 30 but not 60', do: 'A steady 30 looks calmer than an uneven 45', mode: null, traffic: null, fps: 30 };
  if (streets && (!picture || empty.usual < small.usual))
    return { smooth: false, why: 'Cars and people cost the most', do: 'Less traffic helps', mode: null, traffic: 0.5 };
  if (LESS[mode])
    return {
      smooth: false,
      why: picture ? 'The size of the picture costs the most' : 'Everything together is too much',
      do: 'A lighter graphics mode helps',
      mode: LESS[mode],
      traffic: null,
    };
  return { smooth: false, why: 'This device is at its limit', do: 'A steady 30 and less traffic help', mode: null, traffic: 0.5, fps: 30 };
}
/** The result as text to send to somebody. */
export const report = (results, about) =>
  [
    about,
    ...results.map(r => `${r.name}: ${r.fps} a second, usually ${r.usual.toFixed(1)} ms, slow ones ${r.slow.toFixed(1)} ms, ${r.stutters} stutters`),
  ].join('\n');
/** How the car drives itself during the test: straight on in its lane, and never into anybody. gap: metres to the next car. */
export const straightOn = (me, lane, gap = 1e9) => ({
  steer: Math.min(0.5, Math.max(-0.5, -Math.atan2(Math.sin(me.yaw), Math.cos(me.yaw)) * 1.6 - (me.x - lane) * 0.12)),
  thr: gap > 9 + me.v && me.v < 14 ? 0.7 : 0,
  brk: gap < 5 + me.v * 0.9 ? 0.8 : 0,
  hand: false,
});
