// How a car is dressed: finish, wheels, glass, stripes, the light below it, the flames, and a colour of one's own. For each car by itself. Pure words and numbers.
const o = (name, level, rgb) => ({ name, level, ...(rgb && { rgb }) });
/** needs: the part without which one sees nothing of it. The first of each list is how the car comes. */
export const DRESS = {
  finish: { name: 'Finish', list: { gloss: o('Gloss', 1), matt: o('Matt', 3), pearl: o('Pearl', 7), metal: o('Metal', 10) } },
  rims: {
    name: 'Wheels',
    list: {
      own: o('As made', 1),
      silver: o('Silver', 1, [0.62, 0.64, 0.67]),
      black: o('Black', 2, [0.02, 0.02, 0.023]),
      white: o('White', 4, [0.82, 0.82, 0.8]),
      paint: o('Car colour', 5),
      bronze: o('Bronze', 6, [0.34, 0.17, 0.06]),
      gold: o('Gold', 9, [0.72, 0.46, 0.1]),
    },
  },
  tint: { name: 'Windows', list: { clear: o('Clear', 1), smoke: o('Smoke', 2), dark: o('Dark', 5) } },
  stripes: {
    name: 'Stripes',
    needs: 'stripes',
    list: {
      auto: o('To match', 1),
      white: o('White', 1, [0.8, 0.79, 0.75]),
      black: o('Black', 1, [0.02, 0.02, 0.022]),
      red: o('Red', 3, [0.55, 0.02, 0.02]),
      blue: o('Blue', 3, [0.02, 0.09, 0.42]),
      gold: o('Gold', 8, [0.66, 0.42, 0.09]),
    },
  },
  glow: {
    name: 'Underglow',
    needs: 'glow',
    list: {
      wave: o('Wave', 1),
      blue: o('Blue', 1, [0.05, 0.3, 1]),
      red: o('Red', 2, [1, 0.05, 0.05]),
      green: o('Green', 3, [0.08, 1, 0.25]),
      amber: o('Amber', 4, [1, 0.45, 0.04]),
      pink: o('Pink', 6, [1, 0.1, 0.55]),
      white: o('White', 8, [0.75, 0.8, 0.9]),
    },
  },
  flame: {
    name: 'NOS flame',
    list: {
      blue: o('Blue', 1, [0.4, 0.6, 1]),
      orange: o('Orange', 2, [1, 0.5, 0.12]),
      green: o('Green', 5, [0.3, 1, 0.4]),
      pink: o('Pink', 8, [1, 0.3, 0.8]),
    },
  },
};
const isTable = v => !!v && typeof v === 'object' && !Array.isArray(v);
const COLOUR = /^#[\da-f]{6}$/i;
/** Saved looks can be old or damaged. */
export function cleanDress(saved) {
  const out = {};
  for (const [id, v] of Object.entries(isTable(saved) ? saved : {})) {
    if (!/^[a-z]{2,12}$/.test(id) || !isTable(v)) continue;
    const kept = {};
    for (const k in DRESS) if (typeof v[k] === 'string' && Object.hasOwn(DRESS[k].list, v[k])) kept[k] = v[k];
    if (typeof v.colour === 'string' && COLOUR.test(v.colour)) kept.colour = v.colour.toLowerCase();
    if (Object.keys(kept).length) out[id] = kept;
  }
  return out;
}
/** Everything about one car's looks, the usual filled in. */
export const lookOf = (dress, id) => {
  const v = dress?.[id] || {};
  return { ...Object.fromEntries(Object.keys(DRESS).map(k => [k, v[k] || Object.keys(DRESS[k].list)[0]])), colour: v.colour || '' };
};
/** Chooses one look. Gives false when the level does not reach. */
export function wear(dress, id, group, key, level = 99) {
  const q = DRESS[group]?.list[key];
  if (!q || q.level > level) return false;
  (dress[id] ||= {})[group] = key;
  return true;
}
export function tone(dress, id, colour) {
  if (colour && !COLOUR.test(colour)) return false;
  const v = (dress[id] ||= {});
  if (colour) v.colour = colour.toLowerCase();
  else delete v.colour;
  return true;
}
/** '#rrggbb' as light, the way the paint reckons. */
export const light = hex => [1, 3, 5].map(i => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2 * 1e4) / 1e4);
