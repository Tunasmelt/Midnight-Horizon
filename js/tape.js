// Five old cars round the city, each with a tape: where they stand, how well one hears them, and what it takes to restore them. Pure numbers and words.
import { STEMS } from './song.js';
const EAST = Math.PI / 2;
/** By the name of the classic car. Each holds one stem of the song (js/song.js) and stands at a kerb Downtown. */
export const OLD = {
  raijin: { stem: 'drums', x: 792.2, s: 745, yaw: Math.PI, clue: 'North of the river, where the towers end. Somebody drums in a parked car, and nobody is in it.' },
  pony: { stem: 'bass', x: 507.8, s: 345, yaw: 0, clue: 'On the wide street through the middle, south of the river. You feel it in the door before you hear it.' },
  marquise: { stem: 'chords', x: 1007.8, s: 165, yaw: 0, clue: 'Down by the lake, in the south-east corner. It has the best view in town and no driver.' },
  hoshi: { stem: 'melody', x: 7.8, s: 745, yaw: 0, clue: 'The far north-west, where the works stop and the hills begin. A tune nobody can place.' },
  elster: { stem: 'voice', x: 345, s: 7.8, yaw: -EAST, clue: 'The southern edge of town, among the quiet houses. The neighbours say it sings.' },
};
/** From how far one hears a tape, and from how near it is all one hears. In metres. */
export const HEAR = 90,
  NEAR = 9;
/** How loud a tape is from this far, 0 to 1. */
export const loud = d => Math.min(1, Math.max(0, (HEAR - d) / (HEAR - NEAR))) ** 1.6;
/** What an old car needs, in this order. */
export const RESTORE = [
  { id: 'wash', name: 'Wash it', price: 80, say: 'Years of dust' },
  { id: 'mend', name: 'Mend it', price: 320, say: 'Dents and a tired engine' },
  { id: 'paint', name: 'Paint it', price: 500, say: 'The colour it came in' },
];
const isTable = v => !!v && typeof v === 'object' && !Array.isArray(v),
  ALL = RESTORE.length;
/** What is known of the tapes. cars: how many steps each found car has had; aired: the last drive was finished. */
export function cleanTapes(saved) {
  const out = { cars: {}, aired: false },
    cars = isTable(saved) && isTable(saved.cars) ? saved.cars : {};
  for (const id in OLD) if (Number.isInteger(cars[id]) && cars[id] >= 0 && cars[id] <= ALL) out.cars[id] = cars[id];
  out.aired = saved?.aired === true && whole(out);
  return out;
}
/** Two open tabs: whatever is further stays. */
export function furtherTapes(tapes, other) {
  const o = cleanTapes(other);
  for (const id in o.cars) tapes.cars[id] = Math.max(tapes.cars[id] ?? 0, o.cars[id]);
  tapes.aired ||= o.aired;
  return tapes;
}
export const isFound = (tapes, id) => tapes.cars[id] !== undefined;
/** The step an old car waits for, or null. */
export const nextStep = (tapes, id) => (isFound(tapes, id) ? RESTORE[tapes.cars[id]] || null : null);
/** One step further, for its price. Gives the step that was done, 'poor' when the money does not reach, or '' when there is nothing to do. */
export function restore(tapes, purse, id) {
  const step = nextStep(tapes, id);
  if (!step) return '';
  if (purse.cash < step.price) return 'poor';
  purse.cash -= step.price;
  tapes.cars[id]++;
  return step.id;
}
/** The stems that are the player's. */
export const stemsOf = tapes => STEMS.filter(s => Object.entries(OLD).some(([id, c]) => c.stem === s && tapes.cars[id] === ALL));
export const whole = tapes => stemsOf(tapes).length === STEMS.length;
/** What time has done to a car that has had n steps: dust on it, dents in it, a dull colour. */
export const worn = n => ({ dust: n < 1 ? 1 : 0, dents: n < 2 ? [0.34, 0.16, 0.22, 0.3] : [0, 0, 0, 0], dull: n < 3 });
/** The colour that is left after all these years. */
export const DULL = [0.19, 0.17, 0.145];
/** The nearest old car that nobody has found yet: { id, d }, or null. */
export function nearest(tapes, x, s) {
  let best = null;
  for (const [id, c] of Object.entries(OLD)) {
    const d = Math.hypot(c.x - x, c.s - s);
    if (!isFound(tapes, id) && (!best || d < best.d)) best = { id, d };
  }
  return best;
}
