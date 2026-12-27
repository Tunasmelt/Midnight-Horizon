// The sound files: which there must be, how an engine is put together from its layers, how loud and dull a sound is from afar. Pure numbers; js/audio.js plays them.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Engine speeds, in turns a minute, at which each kind of engine was recorded. */
const AT = [900, 1650, 3000, 5000],
  KINDS = [4, 6, 8, 12, 0];
const SHOTS = [
  'start',
  'crash.hard',
  'crash.soft',
  'metal',
  'glass',
  'wood',
  'soft',
  'splash',
  'wreck',
  'boom',
  'boom.far',
  'thunder',
  'nos.on',
  'nos.off',
  'tick',
  'wiper',
  'seam',
];
export const LOOPS = ['road', 'squeal', 'spray', 'scrape', 'wind', 'gale', 'rain', 'roof', 'nos', 'fire', 'horn', 'siren'];
/** Every sound the game asks for. */
export const NEEDED = [...KINDS.flatMap(k => AT.map((_, i) => `engine.${k}.${i}`)), ...LOOPS, ...SHOTS];
/** Which recorded engine a car uses, from its number of cylinders. */
export const kindOf = cylinders => (cylinders === 0 ? 0 : cylinders >= 12 ? 12 : KINDS.includes(cylinders) ? cylinders : 4);

const last = new Map();
/** One of the files of a sound, never the same one at the same speed twice in a row. */
export function pickFile(name, list, R = Math.random) {
  if (!list?.length) return null;
  const was = last.get(name) ?? -1,
    n = list.length,
    i = n > 1 ? (was + 1 + Math.floor(R() * (n - 1))) % n : 0;
  last.set(name, i);
  return { ...list[i], speed: 0.9 + R() * 0.2 };
}

/**
 * The layers of an engine at a moment. eng: [cylinders, note, loudness] of the car; rpm and thr: 0 to 1.
 * The two recordings next to the engine's speed are mixed so that together they stay equally loud.
 */
export function layers([cylinders, note = 46], rpm, thr = 0) {
  const own = clamp((note / 46) ** 0.2, 0.94, 1.07),
    turns = 700 + clamp(rpm) * 5200,
    kind = kindOf(cylinders);
  let i = 0;
  while (i < AT.length - 2 && turns > AT[i + 1]) i++;
  const u = clamp(Math.log(turns / AT[i]) / Math.log(AT[i + 1] / AT[i])),
    bend = (Math.PI / 2) * u;
  // Off the throttle the pitch sags a hair, as a real engine's does when it is pushed by the car.
  return [
    [i, Math.cos(bend)],
    [i + 1, Math.sin(bend)],
  ]
    .filter(l => l[1] > 0.001)
    .map(([k, gain]) => ({ name: `engine.${kind}.${k}`, gain, speed: (turns / AT[k]) * own * (0.995 + 0.005 * thr) }));
}

/** How a sound at dx metres to the right and ds metres ahead is heard: loudness 0 to 1, the highest tone left in Hz, and side -1 to 1. */
export function hearing(dx, ds) {
  const d = Math.hypot(dx, ds);
  return { gain: d > 500 ? 0 : (1 / (1 + (d / 14) ** 1.6)) * clamp((500 - d) / 150), dull: 17000 / (1 + d / 38), pan: clamp(dx / (d + 6), -1, 1) };
}
/** The usual balance between the groups. */
export const LEVELS = { engine: 0.85, road: 0.8, effects: 1, radio: 0.7 };
/** How much is left of everything else, t seconds after a blast. */
export const ducked = t => (t < 0.05 ? 0.42 : 1 - 0.58 * Math.exp(-(t - 0.05) * 2.2));
