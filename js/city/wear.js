// How people in the street differ: their build, what is on their heads and what they carry. Pure numbers.
export const HATS = ['cap', 'beanie', 'brim'], BAGS = ['pack', 'shopper', 'satchel'];
const COLOURS = [[.04, .04, .05], [.28, .05, .05], [.05, .08, .17], [.36, .25, .08], [.06, .13, .09], [.34, .32, .28], [.16, .08, .14], [.17, .1, .06]];
/** The joint of the body each thing hangs on, and where it is while somebody stands with the feet at 0 (metres, facing +z). */
export const HANGS = { cap: [5, 0, 1.755, .045], beanie: [5, 0, 1.76, .04], brim: [5, 0, 1.78, .045], pack: [3, 0, 1.3, -.2], shopper: [22, .33, .64, 0], satchel: [2, -.25, 1, .02] };
const part = (tint, k) => { const v = Math.sin((tint + .013) * k) * 43758.5453; return v - Math.floor(v); };
/** What somebody looks like, from the number they keep for life. */
export function wearOf(tint) {
  const a = part(tint, 127.1), b = part(tint, 311.7), c = part(tint, 74.7), d = part(tint, 269.5), e = part(tint, 183.3), f = part(tint, 419.2);
  return {
    tall: Math.round((.87 + a * .22) * 100) / 100, wide: Math.round((.88 + b * .27) * 100) / 100,
    hat: c < .42 ? HATS[Math.floor(c / .14)] : null, hatCol: COLOURS[Math.floor(e * COLOURS.length)],
    bag: d < .39 ? BAGS[Math.floor(d / .13)] : null, bagCol: COLOURS[Math.floor(f * COLOURS.length)],
  };
}
/** Where a joint is in one pose: twelve numbers from the table, mixed with those of the next frame. */
export function jointAt(data, joints, joint, a, b, k, out = []) {
  const p = (a * joints + joint) * 12, q = (b * joints + joint) * 12;
  for (let i = 0; i < 12; i++) out[i] = data[p + i] * (1 - k) + data[q + i] * k;
  return out;
}
