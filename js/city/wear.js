// How people in the street differ: their build, what is on their heads and what they carry. Pure numbers.
export const HATS = ['cap', 'beanie', 'brim'],
  BAGS = ['pack', 'shopper', 'satchel'];
const COLOURS = [
  [0.04, 0.04, 0.05],
  [0.28, 0.05, 0.05],
  [0.05, 0.08, 0.17],
  [0.36, 0.25, 0.08],
  [0.06, 0.13, 0.09],
  [0.34, 0.32, 0.28],
  [0.16, 0.08, 0.14],
  [0.17, 0.1, 0.06],
];
/** The joint of the body each thing hangs on, and where: metres beside the joint, for hats measured from the top of the head. */
export const HANGS = {
  cap: [5, 0, -0.105, 0.03],
  beanie: [5, 0, -0.1, 0.025],
  brim: [5, 0, -0.085, 0.03],
  pack: [3, 0, 0.02, -0.19],
  shopper: [9, 0, -0.06, 0],
  satchel: [1, -0.24, -0.04, 0.02],
};
const part = (tint, k) => {
  const v = Math.sin((tint + 0.013) * k) * 43758.5453;
  return v - Math.floor(v);
};
/** What somebody looks like, from the number they keep for life. */
export function wearOf(tint) {
  const a = part(tint, 127.1),
    b = part(tint, 311.7),
    c = part(tint, 74.7),
    d = part(tint, 269.5),
    e = part(tint, 183.3),
    f = part(tint, 419.2);
  return {
    tall: Math.round((0.87 + a * 0.22) * 100) / 100,
    wide: Math.round((0.88 + b * 0.27) * 100) / 100,
    hat: c < 0.42 ? HATS[Math.floor(c / 0.14)] : null,
    hatCol: COLOURS[Math.floor(e * COLOURS.length)],
    bag: d < 0.39 ? BAGS[Math.floor(d / 0.13)] : null,
    bagCol: COLOURS[Math.floor(f * COLOURS.length)],
  };
}
/** Where a joint is in one pose: twelve numbers from the table, mixed with those of the next frame. */
export function jointAt(data, joints, joint, a, b, k, out = []) {
  const p = (a * joints + joint) * 12,
    q = (b * joints + joint) * 12;
  for (let i = 0; i < 12; i++) out[i] = data[p + i] * (1 - k) + data[q + i] * k;
  return out;
}
