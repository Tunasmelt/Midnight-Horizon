// Cars that are earned by driving. Counts what the player has done and says which cars that opens. Pure numbers.
/** car: [what counts, how many, what to do, said to the player] */
export const EARNED = {
  trail: ['km', 30, 'Drive 30 km'],
  rod: ['smash', 150, 'Break 150 things Downtown'],
  medic: ['wreck', 12, 'Wreck 12 cars'],
  rally: ['win', 1, 'Win an event Downtown'],
  patrol: ['escape', 3, 'Lose the police 3 times'],
  astral: ['win', 6, 'Win 6 events Downtown'],
};
const KINDS = new Set(Object.values(EARNED).map(r => r[0]));
/** Saved counts can be old or damaged. */
export function cleanDeeds(saved) {
  const out = {};
  for (const k of KINDS) {
    const v = saved?.[k];
    out[k] = Number.isFinite(v) && v > 0 ? Math.min(v, 1e6) : 0;
  }
  return out;
}
/** Two tabs may both have counted: the higher number of each stays. Doing it again changes nothing. */
export function richer(deeds, saved) {
  const was = cleanDeeds(saved);
  for (const k of KINDS) deeds[k] = Math.max(deeds[k] || 0, was[k]);
  return deeds;
}
export const isOpen = (id, deeds, all = false) => all || !Object.hasOwn(EARNED, id) || deeds[EARNED[id][0]] >= EARNED[id][1];
/** Counts something and gives back the cars it has just opened. */
export function count(deeds, what, n = 1) {
  if (!KINDS.has(what) || !(n > 0)) return [];
  const had = Object.keys(EARNED).filter(id => isOpen(id, deeds));
  deeds[what] = (deeds[what] || 0) + n;
  return Object.keys(EARNED).filter(id => isOpen(id, deeds) && !had.includes(id));
}
/** What is still to do for a car, in words. Empty when it is open. */
export function toDo(id, deeds, all = false) {
  if (isOpen(id, deeds, all)) return '';
  const [what, need, say] = EARNED[id],
    so = Math.floor(deeds[what] || 0);
  return need > 1 ? `${say}. So far ${so}` : say;
}
