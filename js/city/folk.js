// Who walks about in the city: the cast, where each of them is at home, and how fast each movement goes round. Pure numbers.
/** In the order of assets/cast/people.json. */
export const CAST = [
  ...Array(13).fill('walker'),
  ...Array(4).fill('office'),
  'cook',
  'builder',
  'builder',
  'courier',
  'doctor',
  'officer',
  'officer',
  'runner',
  'runner',
];
/** How often each kind is met in a kind of block. Cooks and builders have places of their own, but some are on their way there. */
const MIX = {
  tower: { walker: 5, office: 9, courier: 1.2, doctor: 0.4, officer: 0.8, runner: 0.4, cook: 0.3, builder: 0.4 },
  mid: { walker: 8, office: 4, courier: 1, doctor: 0.8, officer: 0.6, runner: 0.6, cook: 0.4, builder: 0.6 },
  shops: { walker: 10, office: 2, courier: 1.2, doctor: 0.4, officer: 0.7, runner: 0.5, cook: 0.7, builder: 0.5 },
  homes: { walker: 10, office: 1, courier: 1, doctor: 0.4, officer: 0.3, runner: 1.6, cook: 0.2, builder: 0.8 },
  works: { walker: 3, office: 0.4, courier: 1.5, doctor: 0, officer: 0.3, runner: 0.2, cook: 0, builder: 8 },
  park: { walker: 9, office: 1.5, courier: 0.2, doctor: 0.4, officer: 0.6, runner: 5, cook: 0.3, builder: 0.1 },
};
const OF = Object.fromEntries([...new Set(CAST)].map(k => [k, CAST.flatMap((c, i) => (c === k ? [i] : []))]));
/** Somebody of one kind. */
export const oneOf = (kind, r) => OF[kind][Math.floor(r * OF[kind].length) % OF[kind].length];
/** Somebody for a kind of block. a and b: two numbers from 0 to 1. */
export function pick(block, a, b) {
  const mix = MIX[block] || MIX.shops;
  let t = a * Object.values(mix).reduce((n, v) => n + v, 0);
  for (const kind in mix) if ((t -= mix[kind]) < 0) return oneOf(kind, b);
  return 0;
}
/** One round of a movement: metres for those that go somewhere, seconds for the rest. */
export const ROUND = {
  walk: 1.33,
  stroll: 1.2,
  stride: 1.58,
  swagger: 1.25,
  jog: 2.5,
  sprint: 3.6,
  idle: 4.4,
  look: 4.6,
  wait: 4.4,
  sit: 4.4,
  sitlook: 4.4,
  call: 4.4,
  text: 4.4,
  dance: 4.4,
  dance2: 4.4,
  talk: 4.4,
  talk2: 4.4,
  fist: 4.4,
  listen: 3.2,
  laugh: 4.4,
  clap: 2.2,
  cheer: 3,
  wave: 3.4,
  photo: 4.4,
  drink: 4.4,
  papers: 4.4,
  cower: 4.4,
  work: 4.4,
  news: 4.4,
  flail: 0.42,
};
export const GOES = new Set(['walk', 'stroll', 'stride', 'swagger', 'jog', 'sprint']);
/** What two or three people who stand together do: one talks, the others listen or laugh, and they take turns. */
export const chat = (seed, now, n) => {
  const turn = Math.floor(now / 5.5 + seed * 7),
    speaks = turn % n;
  return i => (i === speaks ? (turn % 3 ? 'talk' : 'talk2') : (turn * 7 + i) % 5 === 0 ? 'laugh' : 'listen');
};
/** How somebody walks, from the number they keep for life. */
export const gait = (kind, tint) =>
  kind === 'office' || kind === 'courier'
    ? 'stride'
    : kind === 'officer'
      ? 'stroll'
      : ['walk', 'walk', 'stroll', 'swagger', 'walk'][Math.floor(((tint * 91.7) % 1) * 5)];
