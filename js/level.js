// The player's level: what earns points, how many a level takes, what each level brings, and three goals to drive for. Nothing ever takes points away. Pure numbers and words.
import { PARTS } from './purse.js';
import { DRESS } from './dress.js';
export const MAX = 50;
/** Points for one of each. km counts part by part. */
export const WORTH = { km: 40, smash: 2, wreck: 12, pass: 8, job: 140, escape: 110, finish: 90, win: 320, stage: 120, nitro: 4 };
/** Points it takes to get from level n to the next one. Every level asks a little more. */
export const need = n => (n >= MAX ? Infinity : Math.round((220 + 95 * (n - 1) + 4 * (n - 1) ** 2) / 10) * 10);
/** Where so many points stand: { n, into, need, part }. */
export function levelOf(xp) {
  let n = 1,
    left = Math.max(0, xp || 0);
  while (n < MAX && left >= need(n)) left -= need(n++);
  return { n, into: Math.floor(left), need: need(n), part: n >= MAX ? 1 : left / need(n) };
}
/** Money that comes with reaching a level. */
export const bonus = n => 100 + 50 * n;
/** Goals: what counts, how many at level 1, and in what steps it grows. */
export const GOALS = {
  far: { what: 'km', need: 5, say: n => `Drive ${n} km` },
  clean: { what: 'pass', need: 10, say: n => `Pass ${n} cars cleanly, close and fast` },
  wild: { what: 'smash', need: 40, say: n => `Break ${n} things Downtown` },
  work: { what: 'job', need: 2, say: n => `Finish ${n} jobs Downtown` },
  hot: { what: 'escape', need: 1, say: n => (n > 1 ? `Lose the police ${n} times` : 'Lose the police') },
  race: { what: 'finish', need: 1, say: n => (n > 1 ? `Finish ${n} events Downtown` : 'Finish an event Downtown') },
  first: { what: 'win', need: 1, say: n => (n > 1 ? `Win ${n} events Downtown` : 'Win an event Downtown') },
  crash: { what: 'wreck', need: 6, say: n => `Wreck ${n} cars` },
  gates: { what: 'stage', need: 2, say: n => `Reach ${n} stages in Sunset Run` },
  blast: { what: 'nitro', need: 20, say: n => `Burn NOS for ${n} seconds` },
};
const ORDER = ['far', 'clean', 'work', 'wild', 'race', 'blast', 'hot', 'gates', 'crash', 'first'];
/** How many a goal asks for at a level. */
export const asks = (id, n) => Math.max(1, Math.round(GOALS[id].need * (1 + (n - 1) * 0.12)));
export const prize = n => 150 + 30 * n;
const fresh = (id, n) => ({ id, need: asks(id, n), so: 0 });
/** The next goal that is not on the list already. */
function next(C) {
  for (let k = 0; k < ORDER.length; k++) {
    const id = ORDER[(C.turn + k) % ORDER.length];
    if (C.goals.some(g => g.id === id)) continue;
    C.turn = (C.turn + k + 1) % ORDER.length;
    return fresh(id, levelOf(C.xp).n);
  }
  return null;
}
const isTable = o => !!o && typeof o === 'object' && !Array.isArray(o);
/** Saved points can be old or damaged. before: what an older version counted, { km, deeds }, so nobody starts from nothing. */
export function cleanCareer(saved, before = null) {
  const s = isTable(saved) ? saved : null,
    d = before?.deeds || {},
    old =
      (before?.km || 0) * WORTH.km + (d.win || 0) * WORTH.win + (d.escape || 0) * WORTH.escape + (d.wreck || 0) * WORTH.wreck + (d.smash || 0) * WORTH.smash,
    C = {
      xp: s && Number.isFinite(s.xp) && s.xp > 0 ? Math.min(s.xp, 1e7) : s ? 0 : Math.min(old, 6000),
      turn: Number.isInteger(s?.turn) && s.turn >= 0 ? s.turn % ORDER.length : 0,
      done: Number.isInteger(s?.done) && s.done >= 0 ? s.done : 0,
      goals: [],
    };
  for (const g of Array.isArray(s?.goals) ? s.goals : [])
    if (C.goals.length < 3 && GOALS[g?.id] && !C.goals.some(q => q.id === g.id) && g.need > 0 && g.need < 1e5)
      C.goals.push({ id: g.id, need: Math.round(g.need), so: Number.isFinite(g.so) && g.so > 0 ? Math.min(g.so, g.need) : 0 });
  while (C.goals.length < 3) C.goals.push(next(C));
  return C;
}
/** Two tabs may both have been played: whoever has more points stays. */
export const further = (C, saved) => {
  if (saved && Number.isFinite(saved.xp) && saved.xp > C.xp) Object.assign(C, cleanCareer(saved));
  return C;
};
/** Counts something the player did. Gives { points, ups: [levels reached], met: [goals reached] }. */
export function gain(C, what, n = 1) {
  const out = { points: 0, ups: [], met: [] };
  if (!Object.hasOwn(WORTH, what) || !(n > 0) || !Number.isFinite(n)) return out;
  const was = levelOf(C.xp).n;
  let plus = WORTH[what] * n;
  for (const g of C.goals) if (GOALS[g.id].what === what) g.so = Math.min(g.need, g.so + n);
  for (const g of C.goals.filter(g => g.so >= g.need)) {
    out.met.push({ id: g.id, say: GOALS[g.id].say(g.need), prize: prize(was) });
    plus += prize(was);
    C.done++;
    const at = C.goals.indexOf(g),
      now = next(C);
    if (now) C.goals[at] = now;
    else Object.assign(g, fresh(g.id, was));
  }
  C.xp = Math.min(1e7, C.xp + plus);
  out.points = plus;
  for (let l = was + 1; l <= levelOf(C.xp).n; l++) out.ups.push(l);
  return out;
}
/** What a level opens in the showroom, in words. */
export function opens(n) {
  const out = Object.values(PARTS)
    .filter(p => p.level === n)
    .map(p => p.name);
  for (const g of Object.values(DRESS)) for (const q of Object.values(g.list)) if (q.level === n) out.push(`${g.name}: ${q.name.toLowerCase()}`);
  return out;
}
/** The next level that opens something: { n, what } or null. */
export function ahead(n) {
  for (let l = n + 1; l <= MAX; l++) if (opens(l).length) return { n: l, what: opens(l) };
  return null;
}
