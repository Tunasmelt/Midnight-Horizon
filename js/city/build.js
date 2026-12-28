// What stands on the plots of the city: each plain block of the plan becomes a building with a form, walls and a roof of its own. Pure numbers.
import { district, rng, SIZE } from './map.js';
/** The forms everything is put together from, each one metre wide, high and deep before it is stretched. */
export const FORMS = ['box', 'eight', 'round', 'gable', 'dome'];
/** Walls from photographs, in the order of assets/town/walls.webp: metres from side to side and from top to bottom. */
export const WALLS = [
  ['dock', 25, 13.2],
  ['workshop', 8.6, 10.4],
  ['concrete', 13, 6.6],
  ['church', 7.5, 8],
  ['panels', 16.6, 6.2],
  ['slab', 16, 33],
  ['balcony', 22.6, 12.2],
  ['flats', 24, 12],
  ['estate', 29.5, 20.5],
  ['mill', 10.4, 11.8],
  ['depot', 13, 12.6],
  ['shed', 9.5, 5.6],
  ['garage', 6.5, 4.6],
  ['tall', 13, 50],
];
/** Looks: 0 to 7 are the painted fronts, 8 and up the photographs, below 0 plain stone, tiles, metal and copper. */
export const wall = name => 8 + WALLS.findIndex(w => w[0] === name);
export const STONE = -1,
  TILES = -2,
  METAL = -3;
const BRICK = [
    [1, 1, 1],
    [1.12, 1, 0.92],
    [0.86, 0.84, 0.84],
    [1.1, 1.06, 1],
  ],
  ROOFS = [
    [0.24, 0.1, 0.07],
    [0.12, 0.13, 0.15],
    [0.17, 0.12, 0.09],
    [0.09, 0.15, 0.14],
  ],
  COPPER = [0.16, 0.36, 0.31],
  PALE = [0.5, 0.47, 0.42],
  DARK = [0.1, 0.1, 0.11];

/** All buildings of a city as a list of pieces: { form, x, y, s, w, h, d, yaw, look, tint, lit, seed, top }. top: how wide it still is at its upper end, 1 is straight. style: the name of the building it belongs to. */
export function build(city, seed = 41) {
  const out = [],
    H = city.houses;
  for (let n = 0; n < H.length; n++) {
    const h = H[n];
    if (h.y) continue;
    const crown = H[n + 1]?.y ? H[n + 1] : null,
      R = rng(seed + n * 7919),
      pick = a => a[Math.floor(R() * a.length)],
      out0 = out.length,
      // width runs along x, depth along s
      put = (form, dx, y, ds, w, hh, d, look, tint, o = {}) =>
        out.push({ form, x: h.x + dx, y, s: h.s + ds, w, h: hh, d, yaw: 0, look, tint, lit: h.lit, seed: h.seed, top: 1, ...o }),
      { w, d } = h,
      small = Math.min(w, d),
      i = Math.floor(h.x / 100),
      j = Math.floor(h.s / 100),
      edge = h.x < 0 || h.s < 0 || h.x > SIZE || h.s > SIZE,
      kind = edge ? (h.h > 45 ? 'tower' : h.look > 5 ? 'works' : h.look > 3 ? (h.h < 13.1 ? 'homes' : 'shops') : 'mid') : district(i, j);
    let style = 'plain';
    const rim = (y, a, b, t, c, out_ = 0.35) => put('box', 0, y, 0, a + out_ * 2, t, b + out_ * 2, STONE, c),
      tank = (dx, y, ds) => {
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          put('box', dx + a * 0.9, y, ds + b * 0.9, 0.18, 2.2, 0.18, METAL, DARK);
        put('round', dx, y + 2.2, ds, 3, 3, 3, STONE, [0.26, 0.17, 0.1]);
        put('round', dx, y + 5.2, ds, 3.3, 1.1, 3.3, METAL, [0.2, 0.19, 0.18], { top: 0.05 });
      },
      hut = y => put('box', (R() - 0.5) * w * 0.5, y, (R() - 0.5) * d * 0.5, 3 + R() * 3, 2.4 + R() * 1.6, 3 + R() * 3, STONE, [0.3, 0.29, 0.28]),
      fans = (y, k) => {
        for (let q = 0; q < k; q++) put('box', (R() - 0.5) * w * 0.7, y, (R() - 0.5) * d * 0.7, 1.4 + R(), 1.1, 1.4 + R(), METAL, [0.32, 0.33, 0.34]);
      },
      mast = (y, tall) => {
        put('round', 0, y, 0, 0.7, tall, 0.7, METAL, [0.4, 0.4, 0.42], { top: 0.2 });
        put('box', 0, y + tall, 0, 0.35, 0.35, 0.35, STONE, [1, 0.1, 0.06], { lit: 6 });
      };

    if (kind === 'tower') {
      const tall = h.h + (crown ? crown.h : 0),
        glass = h.look,
        even = small / Math.max(w, d) > 0.62,
        base = Math.min(h.h * 0.3, 10 + R() * 7);
      style = pick(even ? ['round', 'eight', 'steps', 'taper', 'steps', 'eight', 'slab', 'twin'] : ['steps', 'slab', 'twin', 'steps', 'slab']);
      if (style === 'round') {
        put('box', 0, 0, 0, w, base, d, glass, h.tint);
        rim(base, w, d, 0.6, PALE);
        const r = small * 0.92;
        put('round', 0, base, 0, r, tall - base, r, glass, h.tint);
        put('round', 0, tall, 0, r * 1.05, 1.2, r * 1.05, STONE, PALE);
        put('round', 0, tall + 1.2, 0, r * 0.5, 5, r * 0.5, METAL, [0.3, 0.31, 0.33]);
        mast(tall + 6, 9 + R() * 9);
      } else if (style === 'eight') {
        put('box', 0, 0, 0, w, base, d, glass, h.tint);
        rim(base, w, d, 0.7, PALE);
        const a = w * 0.9,
          b = d * 0.9,
          up = tall * 0.72;
        put('eight', 0, base, 0, a, up - base, b, glass, h.tint);
        put('eight', 0, up, 0, a * 1.03, 0.9, b * 1.03, STONE, PALE);
        put('eight', 0, up + 0.9, 0, a * 0.74, tall - up, b * 0.74, glass, h.tint);
        put('eight', 0, tall + 0.9, 0, a * 0.74, 7 + R() * 9, b * 0.74, METAL, R() < 0.5 ? COPPER : DARK, { top: 0.08 });
      } else if (style === 'steps') {
        let y = 0,
          k = 1;
        const cuts = [0.34 + R() * 0.14, 0.62 + R() * 0.12, 0.84, 1];
        for (const c of cuts) {
          const to = tall * c;
          put('box', 0, y, 0, w * k, to - y, d * k, glass, h.tint);
          put('box', 0, to, 0, w * k + 0.7, 0.8, d * k + 0.7, STONE, PALE);
          y = to;
          k *= 0.8;
        }
        // Piers run up the front between the windows.
        const up = tall * cuts[0] - 5.6;
        for (const q of [-0.17, 0.17]) {
          put('box', q * w, 5.6, 0, 0.7, up, d + 0.6, STONE, PALE);
          put('box', 0, 5.6, q * d, w + 0.6, up, 0.7, STONE, PALE);
        }
        for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) put('box', a * (w - 0.7), 5.6, b * (d - 0.7), 1.3, up, 1.3, STONE, PALE);
        if (R() < 0.6) {
          put('box', 0, tall + 0.8, 0, w * k * 1.2, 9, d * k * 1.2, METAL, R() < 0.5 ? COPPER : [0.2, 0.2, 0.22], { top: 0.12 });
          mast(tall + 9, 8 + R() * 10);
        } else fans(tall + 0.8, 3);
      } else if (style === 'taper') {
        put('box', 0, 0, 0, w, base, d, glass, h.tint);
        put('box', 0, base, 0, w * 0.96, tall * 1.1 - base, d * 0.96, glass, h.tint, { top: 0.5 });
        put('box', 0, tall * 1.1, 0, w * 0.48, 1, d * 0.48, STONE, DARK);
        mast(tall * 1.1 + 1, 7 + R() * 8);
      } else if (style === 'twin') {
        const x = w >= d,
          long = x ? w : d;
        put('box', 0, 0, 0, w, base, d, glass, h.tint);
        rim(base, w, d, 0.6, PALE);
        for (const q of [-1, 1]) {
          const t = tall * (q < 0 ? 1 : 0.76 + R() * 0.2),
            a = x ? long * 0.4 : w * 0.86,
            b = x ? d * 0.86 : long * 0.4;
          put('box', x ? q * long * 0.27 : 0, base, x ? 0 : q * long * 0.27, a, t - base, b, glass, h.tint);
          put('box', x ? q * long * 0.27 : 0, t, x ? 0 : q * long * 0.27, a + 0.5, 1, b + 0.5, STONE, PALE);
        }
      } else {
        const L = wall(pick(['slab', 'tall', 'estate', 'flats'])),
          up = Math.min(tall, 74);
        put('box', 0, 0, 0, w, up, d, L, pick(BRICK));
        rim(up, w, d, 1.1, [0.42, 0.41, 0.4], 0.15);
        // Balconies up one side.
        const x = w >= d;
        for (let y = 9; y < up - 3; y += 3.05 * (up > 40 ? 2 : 1))
          for (const q of [-1, 1]) {
            if (x) put('box', w * 0.36 * q, y, d / 2 + 0.6, w * 0.16, 1, 1.2, STONE, PALE);
            else put('box', w / 2 + 0.6, y, d * 0.36 * q, 1.2, 1, d * 0.16, STONE, PALE);
          }
        hut(up + 1);
        fans(up + 1, 3);
        if (R() < 0.6) tank(w * 0.2, up + 1, -d * 0.2);
      }
    } else if (kind === 'homes') {
      style = pick(['gable', 'gable', 'hip', 'cross', 'flat']);
      const L = pick([4, 5, 4, 5, wall('panels')]),
        roof = pick(ROOFS),
        up = Math.min(h.h, style === 'flat' ? 13 : 9.6),
        x = w >= d,
        rise = 2.6 + small * 0.18;
      put('box', 0, 0, 0, w, up, d, L, h.tint);
      if (style === 'flat') {
        rim(up, w, d, 0.7, PALE);
        hut(up + 0.6);
      } else if (style === 'hip') put('box', 0, up, 0, w + 1.2, rise, d + 1.2, TILES, roof, { top: 0.25 });
      else {
        put('gable', 0, up, 0, (x ? w : d) + 1, rise, (x ? d : w) + 1, TILES, roof, { yaw: x ? 0 : Math.PI / 2 });
        if (style === 'cross') put('gable', 0, up, 0, (x ? d : w) + 1.6, rise * 0.9, small * 0.55, TILES, roof, { yaw: x ? Math.PI / 2 : 0 });
      }
      if (style !== 'flat') put('box', w * 0.28, up, -d * 0.2, 0.9, rise + 1.6, 0.9, STONE, [0.34, 0.17, 0.12]);
    } else if (kind === 'works') {
      style = pick(['saw', 'barrel', 'silo', 'chimney', 'saw']);
      const L = wall(pick(['workshop', 'depot', 'shed', 'mill', 'concrete'])),
        up = h.h,
        x = w >= d,
        long = x ? w : d,
        deep = x ? d : w;
      put('box', 0, 0, 0, w, up, d, L, pick(BRICK));
      rim(up - 0.4, w, d, 0.7, [0.35, 0.33, 0.31], 0.2);
      if (style === 'saw') {
        const k = Math.max(2, Math.round(long / 9)),
          one = long / k;
        for (let q = 0; q < k; q++) {
          const o = -long / 2 + one * (q + 0.5);
          put('gable', x ? o : 0, up, x ? 0 : o, deep, 3.2, one, METAL, [0.3, 0.32, 0.34], { yaw: x ? Math.PI / 2 : 0 });
        }
      } else if (style === 'barrel') {
        // Half a drum lies along the hall.
        put('dome', 0, up, 0, w, small * 0.26, d, METAL, [0.34, 0.36, 0.38]);
      } else if (style === 'silo') {
        fans(up, 4);
        for (const q of [-1, 0, 1]) {
          const at = q * 5.4;
          put('round', x ? at : 0, up * 0.6, x ? 0 : at, 5, up * 0.9 + 4, 5, METAL, [0.5, 0.5, 0.49]);
          put('dome', x ? at : 0, up * 1.5 + 4, x ? 0 : at, 5, 1.7, 5, METAL, [0.42, 0.42, 0.42]);
        }
      } else {
        fans(up, 5);
        put('round', w * 0.3, 0, d * 0.3, 3.4, up + 19, 3.4, wall('workshop'), [0.9, 0.85, 0.82], { top: 0.62, lit: 0 });
        put('round', w * 0.3, up + 18.4, d * 0.3, 2.5, 0.8, 2.5, STONE, DARK);
      }
    } else {
      // Shops and the middle-sized blocks behind them.
      const mid = kind === 'mid' || h.h > 24,
        photo = R() < 0.62,
        L = photo
          ? wall(pick(mid ? ['dock', 'mill', 'balcony', 'flats', 'estate', 'workshop'] : ['dock', 'mill', 'workshop', 'balcony', 'panels', 'concrete']))
          : h.look,
        tint = photo ? pick(BRICK) : h.tint,
        up = photo ? Math.min(h.h, 34) : h.h;
      style = pick(mid ? ['tank', 'mansard', 'corner', 'attic', 'tank', 'court'] : ['cornice', 'mansard', 'gable', 'corner', 'attic', 'cornice', 'front']);
      if (small < 9 && (style === 'corner' || style === 'court')) style = 'cornice';
      if (!edge && !mid && w > 13 && d > 16 && n % 53 === 7) style = 'church';
      if (style === 'church') {
        const x = w >= d,
          long = x ? w : d,
          deep = x ? d : w,
          C = wall('church'),
          t = Math.min(8, deep * 0.5);
        const nave = Math.min(13, deep * 0.7);
        put('box', 0, 0, 0, w, nave, d, C, [1, 1, 1], { street: false });
        put('gable', 0, nave, 0, long + 0.8, deep * 0.5, deep + 0.8, TILES, [0.13, 0.14, 0.16], { yaw: x ? 0 : Math.PI / 2 });
        const o = long / 2 - t / 2;
        put('box', x ? o : 0, 0, x ? 0 : o, t, 24, t, C, [1, 1, 1], { street: false });
        put('box', x ? o : 0, 24, x ? 0 : o, t + 0.6, 0.8, t + 0.6, STONE, PALE);
        put('eight', x ? o : 0, 24.8, x ? 0 : o, t * 0.92, 17, t * 0.92, TILES, COPPER, { top: 0.03 });
      } else {
        const C = pick([PALE, [0.36, 0.33, 0.3], [0.44, 0.3, 0.24], [0.28, 0.3, 0.31]]);
        put('box', 0, 0, 0, w, up, d, L, tint);
        // A course above the shops, and a cornice in two steps at the top.
        rim(5.1, w, d, 0.35, C, 0.22);
        if (up > 22) rim(5.1 + (up - 5.1) * 0.72, w, d, 0.3, C, 0.18);
        if (style !== 'gable') {
          rim(up - 0.9, w, d, 0.5, C, 0.3);
          rim(up - 0.4, w, d, 0.6, C, 0.6);
        }
        if (style === 'mansard') {
          put('box', 0, up + 0.2, 0, w - 0.2, 4.4, d - 0.2, TILES, pick(ROOFS), { top: 0.8 });
          const k = Math.max(2, Math.floor(w / 4.6)),
            m = Math.max(2, Math.floor(d / 4.6));
          for (let q = 0; q < k; q++) for (const e of [-1, 1]) put('box', (q + 0.5) * (w / k) - w / 2, up + 0.7, e * (d / 2 - 0.9), 1.5, 2.5, 1.7, STONE, C);
          for (let q = 0; q < m; q++) for (const e of [-1, 1]) put('box', e * (w / 2 - 0.9), up + 0.7, (q + 0.5) * (d / m) - d / 2, 1.7, 2.5, 1.5, STONE, C);
        } else if (style === 'gable') {
          const x = w < d;
          put('gable', 0, up, 0, (x ? d : w) + 0.7, small * 0.4, (x ? w : d) + 0.7, TILES, pick(ROOFS), { yaw: x ? Math.PI / 2 : 0 });
        } else if (style === 'corner') {
          // A round tower on the corner that looks at the street.
          const r = 6,
            cx = (R() < 0.5 ? -1 : 1) * (w / 2 - r * 0.42),
            cs = (R() < 0.5 ? -1 : 1) * (d / 2 - r * 0.42);
          put('round', cx, 5.4, cs, r, up - 2, r, L, tint);
          put('round', cx, up + 3.4, cs, r + 0.6, 0.5, r + 0.6, STONE, C);
          put(R() < 0.5 ? 'dome' : 'round', cx, up + 3.9, cs, r, 5, r, TILES, R() < 0.5 ? COPPER : pick(ROOFS), { top: 0.05 });
          hut(up);
        } else if (style === 'attic') {
          put('box', 0, up, 0, w * 0.74, 3.4, d * 0.74, L, tint);
          put('box', 0, up + 3.4, 0, w * 0.74 + 0.8, 0.4, d * 0.74 + 0.8, STONE, C);
          fans(up + 3.8, 2);
        } else if (style === 'court') {
          const x = w >= d;
          for (const q of [-1, 1]) put('box', x ? q * w * 0.36 : 0, up, x ? 0 : q * d * 0.36, x ? w * 0.26 : w * 0.96, 7, x ? d * 0.96 : d * 0.26, L, tint);
          tank(0, up, 0);
        } else if (style === 'front') {
          // A raised front with a sign board, as old shops have it.
          for (const e of [-1, 1]) {
            put('box', 0, up, e * (d / 2 - 0.2), w * 0.5, 2.2, 0.5, STONE, C);
            put('box', 0, up + 2.2, e * (d / 2 - 0.2), w * 0.28, 1.1, 0.5, STONE, C);
            put('box', e * (w / 2 - 0.2), up, 0, 0.5, 2.2, d * 0.5, STONE, C);
          }
          hut(up);
        } else {
          hut(up);
          fans(up, 3);
          if (style === 'tank' || R() < 0.3) tank(-w * 0.2, up, d * 0.2);
        }
        // Fire stairs down the side of the tall ones.
        if (mid && up > 16 && R() < 0.6) {
          const e = R() < 0.5 ? -1 : 1,
            x = R() < 0.5;
          for (let y = 7, q = 0; y < up - 2; y += 3.3, q++) {
            const turn = q % 2 ? 1 : -1;
            if (x) {
              put('box', e * (w / 2 + 0.55), y, 0, 1.1, 0.12, 5, METAL, DARK);
              put('box', e * (w / 2 + 1.05), y + 0.1, 0, 0.07, 1, 5, METAL, DARK);
              put('box', e * (w / 2 + 0.5), y + 0.1, turn * 1.1, 0.6, 3.1, 0.35, METAL, DARK);
            } else {
              put('box', 0, y, e * (d / 2 + 0.55), 5, 0.12, 1.1, METAL, DARK);
              put('box', 0, y + 0.1, e * (d / 2 + 1.05), 5, 1, 0.07, METAL, DARK);
              put('box', turn * 1.1, y + 0.1, e * (d / 2 + 0.5), 0.35, 3.1, 0.6, METAL, DARK);
            }
          }
        }
      }
    }
    for (let q = out0; q < out.length; q++) {
      out[q].style = `${kind} ${style}`;
      out[q].home = kind === 'homes';
      out[q].no = n;
      if (out[q].form === 'dome') out[q].top = 1;
    }
  }
  return out;
}
