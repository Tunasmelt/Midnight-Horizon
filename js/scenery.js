// Draws the landmarks of js/landmarks.js and what moves on them. Everything here is built from simple shapes in code.
import * as THREE from 'three';
import { G, ROAD, bend, depthMat, rng, BEND_GLSL } from './core.js';
import { landmarks, footing, moving } from './landmarks.js';
import { turned } from './footing.js';
import { STRAIT, cableAt } from './strait.js';

/** What a surface is, besides its colour: above zero it shines at night, that strongly. */
const WATER = -1,
  ROCK = -2,
  SCREEN = -4,
  WINDOWS = -5;
const STEEL = [0.16, 0.17, 0.19],
  CONC = [0.34, 0.33, 0.31],
  WHITE = [0.72, 0.72, 0.69],
  DARK = [0.05, 0.05, 0.06],
  WOOD = [0.23, 0.13, 0.07],
  ROOF = [0.16, 0.06, 0.04],
  RED = [0.5, 0.05, 0.03],
  WARM = [1, 0.62, 0.28],
  ICE = [0.72, 0.8, 0.9];

/** Collects shapes into one. x to the right, y up, s along the road. */
class Shape {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  put(g, c, k = 0) {
    const q = g.index ? g.toNonIndexed() : g;
    if (g.index) g.dispose();
    const P = q.getAttribute('position').array,
      N = q.getAttribute('normal').array;
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]);
      this.n.push(N[i], N[i + 1], N[i + 2]);
      this.c.push(c[0], c[1], c[2], k);
    }
    q.dispose();
    return this;
  }
  box(w, h, d, x, y, s, c, k, ry = 0, rx = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y + (rx || rz ? 0 : h / 2), -s);
    return this.put(g, c, k);
  }
  /** A round post or drum standing at y. */
  post(r0, r1, h, x, y, s, c, k, n = 10) {
    const g = new THREE.CylinderGeometry(r1, r0, h, n);
    g.translate(x, y + h / 2, -s);
    return this.put(g, c, k);
  }
  /** A bar from one point to another. */
  bar(a, b, w, c, k) {
    const A = new THREE.Vector3(a[0], a[1], -a[2]),
      B = new THREE.Vector3(b[0], b[1], -b[2]),
      L = A.distanceTo(B),
      g = new THREE.BoxGeometry(w, w, L);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return this.put(g, c, k);
  }
  /** Points [x, y, s] of a flat outline, pushed along to give it body. */
  roof(w, h, d, x, y, s, c, along = 'x', k = 0) {
    const a = along === 'x' ? d : w,
      l = along === 'x' ? w : d,
      o = new THREE.Shape([new THREE.Vector2(-a / 2, 0), new THREE.Vector2(a / 2, 0), new THREE.Vector2(0, h)]),
      g = new THREE.ExtrudeGeometry(o, { depth: l, bevelEnabled: false });
    g.translate(0, 0, -l / 2);
    if (along === 'x') g.rotateY(Math.PI / 2);
    g.translate(x, y, -s);
    return this.put(g, c, k);
  }
  /** A turned shape from [radius, height] points. */
  turned(points, x, y, s, c, k, n = 20) {
    const g = new THREE.LatheGeometry(
      points.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.001), h)),
      n,
    );
    g.computeVertexNormals();
    g.translate(x, y, -s);
    return this.put(g, c, k);
  }
  /** A rough bow of rock along a curve of [x, y, s, thickness]. */
  rock(points, c, seed = 1, n = 14) {
    const R = rng((seed * 977) | 0),
      v = points.map(q => new THREE.Vector3(q[0], q[1], -q[2])),
      rings = [],
      bumps = Array.from({ length: n }, () => 0.82 + R() * 0.4);
    v.forEach((q, i) => {
      const t = v[Math.min(i + 1, v.length - 1)]
          .clone()
          .sub(v[Math.max(i - 1, 0)])
          .normalize(),
        side = Math.abs(t.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1),
        a = side.clone().addScaledVector(t, -side.dot(t)).normalize(),
        b = new THREE.Vector3().crossVectors(t, a);
      rings.push(
        Array.from({ length: n }, (_, j) => {
          const w = (j / n) * Math.PI * 2,
            r = points[i][3] * bumps[j] * (0.88 + R() * 0.24);
          return q
            .clone()
            .addScaledVector(a, Math.cos(w) * r)
            .addScaledVector(b, Math.sin(w) * r * 0.86);
        }),
      );
    });
    const P = [];
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = rings[i][j],
          b = rings[i][(j + 1) % n],
          d = rings[i + 1][j],
          e = rings[i + 1][(j + 1) % n];
        for (const q of [a, d, b, b, d, e]) P.push(q.x, q.y, q.z);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return this.put(g, c, ROCK);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4));
    return g;
  }
}
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** side: which side of the road it was drawn for. Things that face the road turn round for the other one. */
const BUILD = {
  railway(m) {
    const H = ROAD.half;
    m.box(900, 1.3, 9, 0, 15, 0, STEEL);
    for (const s of [-4.3, 4.3]) m.box(900, 1.5, 0.35, 0, 16.3, s, [0.1, 0.13, 0.17]).box(900, 0.12, 0.12, 0, 15.5, s * 1.07, [0.25, 0.75, 1], 3);
    for (const s of [-1.6, 1.6]) m.box(900, 0.16, 0.12, 0, 16.3, s, [0.3, 0.3, 0.32]);
    for (const q of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const x = q * (H + 6 + i * 40);
        m.box(2.2, 13.6, 2.6, x, 0, 0, CONC).box(3.4, 1.4, 10, x, 13.6, 0, CONC);
      }
    }
    for (let x = -H; x <= H; x += 7.5)
      for (const s of [-4.3, 4.3]) {
        m.bar([x, 16.4, s], [x + 3.75, 20.2, s], 0.3, STEEL).bar([x + 3.75, 20.2, s], [x + 7.5, 16.4, s], 0.3, STEEL);
      }
    for (const s of [-4.3, 4.3]) m.box(2 * H + 6, 0.4, 0.4, 0, 20.1, s, STEEL);
  },
  screen(m) {
    m.box(27, 62, 26, 0, 0, 0, [0.14, 0.14, 0.19], WINDOWS).box(23, 35, 0.8, 0, 20, -13.5, DARK).box(21.6, 33.4, 0.3, 0, 20.8, -14, [1, 1, 1], SCREEN);
    for (const x of [-13.7, 13.7]) m.box(0.3, 62, 0.3, x, 0, -13.2, [1, 0.12, 0.5], 4);
    m.box(8, 5, 8, 0, 62, 0, STEEL).post(0.2, 0.1, 14, 0, 66, 0, STEEL, 0, 6);
  },
  skybridge(m) {
    const X = ROAD.half + 20;
    for (const q of [-1, 1]) {
      m.box(24, 84, 26, q * X, 0, 0, [0.15, 0.16, 0.22], WINDOWS).box(14, 16, 16, q * X, 84, 0, [0.13, 0.14, 0.2], WINDOWS);
      for (const s of [-13.2, 13.2]) m.box(0.35, 84, 0.35, q * (X - 12), 0, s, [0.2, 0.8, 1], 3.6);
    }
    m.box(2 * X - 22, 6, 8, 0, 42, 0, [0.12, 0.13, 0.18], WINDOWS)
      .box(2 * X - 22, 0.3, 8.4, 0, 41.7, 0, [0.4, 0.3, 1], 4)
      .box(2 * X - 22, 0.3, 8.4, 0, 48, 0, [0.4, 0.3, 1], 4);
    for (const x of [-20, 0, 20]) m.bar([x, 48, 0], [x * 2.2, 60, 0], 0.5, STEEL);
  },
  suspension(m) {
    const T = ROAD.half + 14,
      G0 = [0.27, 0.37, 0.35];
    m.box(420, 1.7, 15, 0, 24, 0, CONC);
    for (const s of [-7.2, 7.2]) m.box(420, 1.2, 0.3, 0, 25.7, s, G0).box(420, 0.14, 0.14, 0, 24.2, s * 1.05, WARM, 1.6);
    for (const q of [-1, 1]) {
      for (const s of [-8.4, 8.4]) m.box(3.4, 80, 3, q * T, 0, s, G0);
      for (const y of [20, 44, 62, 77]) m.box(2.4, 2.6, 17, q * T, y, 0, G0);
      m.box(1, 1, 1, q * T, 80, 0, [1, 0.08, 0.04], 9);
      for (let i = 1; i < 5; i++) m.box(3, 24, 9, q * (T + i * 38), 0, 0, CONC);
    }
    for (const s of [-8.4, 8.4]) {
      const mid = x => 30 + 49 * (x / T) ** 2;
      let was = null;
      for (let i = -12; i <= 12; i++) {
        const x = (i / 12) * T,
          at = [x, mid(x), s];
        if (was) m.bar(was, at, 0.5, G0);
        if (Math.abs(i) < 12) m.box(0.16, at[1] - 25.5, 0.16, x, 25.5, s, G0).box(0.4, 0.4, 0.4, x, at[1], s, WARM, 3);
        was = at;
      }
      for (const q of [-1, 1]) {
        was = [q * T, 79, s];
        for (let i = 1; i <= 8; i++) {
          const x = q * (T + (i / 8) * 150),
            y = 25 + 54 * (1 - i / 8) ** 1.5,
            at = [x, y, s];
          m.bar(was, at, 0.5, G0);
          if (i < 8) m.box(0.16, y - 25.5, 0.16, x, 25.5, s, G0);
          was = at;
        }
      }
    }
  },
  ship(m, side) {
    const R = rng(91),
      f = -side;
    m.box(118, 1, 212, 0, -0.95, 0, [0.02, 0.05, 0.06], WATER);
    for (const q of [-1, 1]) m.box(122, 1.6, 2.4, 0, -0.8, q * 106, CONC);
    m.box(10, 2.2, 212, f * 60, -0.8, 0, CONC).box(2.4, 1.6, 212, -f * 60, -0.8, 0, CONC);
    const top = new THREE.Shape(
        [
          [-15, -92],
          [15, -92],
          [15, 60],
          [10, 82],
          [0, 98],
          [-10, 82],
          [-15, 60],
        ].map(a => new THREE.Vector2(...a)),
      ),
      hull = (a, y, h, c) => {
        const g = new THREE.ExtrudeGeometry(top, { depth: h, bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        g.scale(a, 1, a > 1 ? 1.01 : 1);
        g.translate(f * 34, y, 0);
        m.put(g, c);
      };
    hull(0.97, -0.2, 3.2, [0.34, 0.05, 0.035]);
    hull(1, 3, 11, [0.035, 0.07, 0.12]);
    const C = [
      [0.5, 0.09, 0.05],
      [0.65, 0.24, 0.05],
      [0.12, 0.22, 0.3],
      [0.5, 0.5, 0.47],
      [0.1, 0.28, 0.2],
      [0.55, 0.4, 0.08],
    ];
    for (let s = -56; s <= 58; s += 13.6)
      for (let i = 0; i < 9; i++) {
        const n = 2 + ((R() * 4) | 0);
        for (let k = 0; k < n; k++) m.box(2.9, 2.6, 12.8, f * 34 + (i - 4) * 3.05, 14 + k * 2.65, s, C[(R() * 6) | 0]);
      }
    m.box(28, 24, 10, f * 34, 14, -77, WHITE, WINDOWS)
      .box(33, 3, 8, f * 34, 38, -77, WHITE)
      .box(32.6, 1.3, 0.3, f * 34, 39, -72.9, WARM, 2.6)
      .box(7, 10, 7, f * 34, 14, -88, [0.4, 0.16, 0.04])
      .post(0.3, 0.2, 12, f * 34, 41, -78, STEEL)
      .box(0.8, 0.8, 0.8, f * 34, 53, -78, [1, 0.1, 0.05], 9);
    // The crane that loads it, legs on the quay.
    const Y = [0.62, 0.24, 0.04];
    for (const s of [18, 34]) {
      for (const x of [f * 57, f * 72]) m.box(1.6, 44, 1.6, x, 1, s, Y);
      m.box(17, 1.8, 1.4, f * 64.5, 26, s, Y).box(17, 1.6, 1.4, f * 64.5, 43, s, Y);
    }
    for (const s of [23, 29]) m.box(96, 2.4, 1.2, f * 30, 45, s, Y);
    m.box(8, 5, 9, f * 66, 46, 26, [0.5, 0.5, 0.5])
      .bar([f * 60, 47, 26], [f * 60, 66, 26], 1.2, Y)
      .bar([f * 60, 66, 26], [-f * 14, 47, 26], 0.6, Y)
      .box(0.8, 0.8, 0.8, -f * 17, 48, 26, [1, 0.1, 0.05], 9);
    for (let s = -90; s <= 90; s += 36) m.post(0.3, 0.2, 22, f * 64, 1, s, STEEL, 0, 6).box(3, 0.5, 1.4, f * 64, 23, s, [1, 0.74, 0.42], 7);
  },
  gasholders(m) {
    for (const [s, up] of [
      [-40, 24],
      [0, 13],
      [40, 29],
    ]) {
      const G1 = [0.19, 0.27, 0.25];
      m.post(17, 17, up, 0, 0, s, [0.27, 0.31, 0.29], 0, 40).turned(
        [
          [17, 0],
          [12, 1.6],
          [0, 2.6],
        ],
        0,
        up,
        s,
        [0.23, 0.27, 0.25],
        0,
        40,
      );
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2,
          b = ((i + 1) / 14) * Math.PI * 2,
          X = 18.6;
        m.box(0.8, 38, 0.8, Math.cos(a) * X, 0, s + Math.sin(a) * X, G1);
        for (const y of [12.5, 25, 37.5]) m.bar([Math.cos(a) * X, y, s + Math.sin(a) * X], [Math.cos(b) * X, y, s + Math.sin(b) * X], 0.5, G1);
      }
    }
    m.box(0.9, 0.9, 0.9, 0, 38.4, 58.6, [1, 0.1, 0.05], 9).box(0.9, 0.9, 0.9, 0, 38.4, -58.6, [1, 0.1, 0.05], 9);
  },
  arch(m) {
    const W = ROAD.half + 24,
      c = [0.62, 0.27, 0.14];
    m.rock(
      curve(22, t => {
        const a = Math.PI * (1.06 - 1.12 * t),
          y = Math.sin(a);
        return [Math.cos(a) * W * 1.04, -9 + (y > 0 ? y ** 0.74 : y) * 47, 3 * Math.sin(t * 9), 8.5 + 9 * Math.abs(t - 0.5) ** 1.1 * 2.2];
      }),
      c,
      5,
      16,
    );
    for (const q of [-1, 1])
      m.rock(
        [
          [q * (W + 6), -8, 0, 21],
          [q * (W + 8), 8, 2, 18],
          [q * (W + 13), 22, 0, 11],
          [q * (W + 15), 31, 1, 3],
        ],
        c,
        7 + q,
        14,
      ).rock(
        [
          [q * (W + 34), -6, 8, 14],
          [q * (W + 35), 12, 8, 11],
          [q * (W + 36), 26, 8, 6],
          [q * (W + 36), 29, 8, 1],
        ],
        c,
        11 + q,
        12,
      );
  },
  petrol(m, side) {
    const f = -side;
    m.box(34, 0.3, 46, 0, -0.14, 0, [0.3, 0.28, 0.25]);
    for (const s of [-8, 8]) for (const x of [-4, 4]) m.box(0.5, 5.6, 0.5, f * 5 + x, 0, s, WHITE);
    m.box(13, 0.9, 25, f * 5, 5.6, 0, [0.6, 0.08, 0.04])
      .box(13.3, 0.3, 25.3, f * 5, 5.75, 0, [1, 0.55, 0.22], 2.4)
      .box(11, 0.1, 22, f * 5, 5.52, 0, [1, 0.86, 0.62], 5);
    for (const s of [-6, 0, 6])
      m.box(2, 0.25, 3.4, f * 5, 0.1, s, CONC)
        .box(0.8, 1.9, 1.2, f * 5, 0.3, s, [0.55, 0.5, 0.42])
        .box(0.84, 0.5, 0.9, f * 5, 1.4, s, [0.9, 0.95, 1], 2);
    m.box(9, 4.4, 17, -f * 10, 0, 2, [0.55, 0.48, 0.38])
      .box(0.2, 2.3, 13, -f * 5.4, 1, 2, WARM, 2.8)
      .box(10, 0.5, 18.4, -f * 10, 4.4, 2, [0.45, 0.07, 0.04])
      .box(3, 3, 3, -f * 12, 4.9, 6, STEEL)
      .post(2.4, 2.4, 6, -f * 12, 0, -14, [0.5, 0.5, 0.48], 0, 16)
      .post(0.3, 0.3, 11, f * 9, 0, -15, STEEL, 0, 8);
  },
  dishes(m, side) {
    for (let i = 0; i < 3; i++) {
      const x = side * (i - 1) * 7,
        s = (i - 1) * 52;
      m.post(4.4, 2.2, 13, x, -2, s, WHITE, 0, 14).post(5.4, 5.4, 1.5, x, -0.8, s, CONC, 0, 18).box(5, 3, 5, x, 10.6, s, WHITE);
    }
    m.box(12, 4, 8, side * 4, -0.4, 26, [0.5, 0.47, 0.42])
      .box(9, 1.2, 0.2, side * 4, 1.4, 21.9, WARM, 2.2)
      .box(0.6, 0.6, 0.6, 0, 26, 0, [1, 0.1, 0.05], 0);
  },
  lighthouse(m) {
    m.rock(
      [
        [2, -9, 0, 17],
        [0, -1, 1, 16],
        [0, 3.4, 0, 12],
        [0, 4.6, 0, 8],
      ],
      [0.36, 0.33, 0.3],
      21,
      16,
    );
    const H0 = 26;
    m.turned(
      [
        [4.3, 0],
        [3.7, 7],
        [3.2, 14],
        [2.9, 20],
        [2.8, H0],
      ],
      0,
      4,
      0,
      WHITE,
    );
    for (const [y, r] of [
      [7, 3.78],
      [16, 3.18],
    ])
      m.post(r + 0.06, r - 0.2, 4.6, 0, 4 + y, 0, RED, 0, 20);
    m.post(4.1, 4.1, 0.5, 0, 30, 0, DARK, 0, 20)
      .post(1.9, 1.9, 2.9, 0, 30.5, 0, [1, 0.86, 0.55], 7, 12)
      .turned(
        [
          [2.7, 0],
          [1.6, 1.4],
          [0, 2.4],
        ],
        0,
        33.4,
        0,
        RED,
      );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      m.box(0.1, 1.1, 0.1, Math.cos(a) * 3.9, 30.5, Math.sin(a) * 3.9, DARK);
    }
    m.box(9, 4, 7, -9, 3.8, 5, WHITE).roof(9.6, 3, 7.8, -9, 7.8, 5, RED).box(0.2, 1.3, 1.1, -13.6, 5, 4, WARM, 3).box(0.2, 1.3, 1.1, -13.6, 5, 6.5, WARM, 3);
  },
  pier(m) {
    m.box(142, 0.8, 13, -4, 5.4, 0, WOOD).box(52, 0.8, 46, 26, 5.4, 0, WOOD);
    for (let x = -72; x <= 64; x += 8) for (const s of [-5, 5]) m.post(0.4, 0.4, 11, x, -5, s, [0.13, 0.1, 0.08], 0, 6);
    for (const s of [-20, 20]) for (let x = 4; x <= 50; x += 9) m.post(0.4, 0.4, 11, x, -5, s, [0.13, 0.1, 0.08], 0, 6);
    for (const s of [-6.3, 6.3]) {
      m.box(74, 0.1, 0.1, -38, 7.2, s, WHITE);
      for (let x = -72; x < 0; x += 9) m.post(0.1, 0.1, 5, x, 6.2, s, WHITE, 0, 5).box(0.5, 0.5, 0.5, x, 11, s, WARM, 5);
    }
    for (const x of [22.5, 29.5]) for (const q of [-1, 1]) m.bar([x, 6, q * 10], [26 + (x - 26) * 0.5, 24, 0], 0.8, WHITE);
    m.box(5, 1, 1, 26, 23.5, 0, WHITE);
    const B = [
      [0.6, 0.1, 0.1],
      [0.1, 0.3, 0.5],
      [0.6, 0.42, 0.06],
      [0.12, 0.4, 0.28],
    ];
    for (let i = 0; i < 4; i++)
      m.box(8, 4, 6, 6 + i * 12, 6.2, 17, WHITE)
        .roof(8.8, 2.4, 7, 6 + i * 12, 10.2, 17, B[i])
        .box(6, 1.5, 0.2, 6 + i * 12, 7.6, 13.9, WARM, 3.2);
    m.turned(
      [
        [7, 0],
        [7, 4.6],
        [7.6, 4.8],
        [4, 7.4],
        [0, 9.4],
      ],
      42,
      6.2,
      -10,
      [0.55, 0.12, 0.12],
    ).post(6.4, 6.4, 1, 42, 9.6, -10, WARM, 2.4, 20);
  },
  seaarch(m) {
    const c = [0.44, 0.37, 0.29];
    m.rock(
      curve(16, t => {
        const a = Math.PI * (1.08 - 1.16 * t);
        return [Math.cos(a) * 25, -6 + Math.max(-0.2, Math.sin(a)) * 33, Math.cos(a) * 11, 6.5 + 8 * Math.abs(t - 0.5)];
      }),
      c,
      31,
      14,
    )
      .rock(
        [
          [-19, -8, -28, 15],
          [-20, 8, -30, 13],
          [-22, 20, -33, 8],
          [-23, 26, -34, 2],
        ],
        c,
        33,
        13,
      )
      .rock(
        [
          [22, -8, 36, 9],
          [22, 6, 37, 7],
          [23, 15, 38, 3],
          [23, 17, 38, 0.6],
        ],
        c,
        35,
        11,
      );
  },
  viaduct(m) {
    const S = [0.36, 0.35, 0.34],
      H = ROAD.half + 5;
    m.box(420, 2.2, 9, 0, 24.4, 0, S);
    for (const s of [-4.4, 4.4]) m.box(420, 1.2, 0.6, 0, 26.6, s, S).box(420, 0.5, 0.8, 0, 27.6, s, ICE);
    for (const q of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const x = q * (H + i * 26);
        m.box(5, 44, 8, x, -20, 0, S).box(6, 1.2, 9, x, 21, 0, S);
        for (let k = 0; k < 8; k++) {
          const a = ((k + 0.5) / 8) * Math.PI,
            X = x + q * 13 - Math.cos(a) * 10.5,
            Y = 14 + Math.sin(a) * 9.4;
          m.box(4.4, 1.6, 8, X, Y, 0, S, 0, 0, 0, a - Math.PI / 2 + 0.001);
        }
        for (const e of [-1, 1]) m.box(3.6, 5, 7.8, x + q * 13 + e * 10.4, 19.6, 0, S);
      }
    // One wide steel bow carries the line over the road.
    for (const s of [-4, 4]) {
      let was = null;
      for (let i = 0; i <= 16; i++) {
        const x = (i / 8 - 1) * H,
          at = [x, 24.6 + 17 * (1 - (x / H) ** 2), s];
        if (was) m.bar(was, at, 1, [0.36, 0.08, 0.05]);
        if (i % 2 === 0 && i && i < 16) m.box(0.35, at[1] - 25, 0.35, x, 25, s, [0.36, 0.08, 0.05]);
        was = at;
      }
    }
  },
  lift(m) {
    for (const s of [-66, -22, 22, 66])
      m.post(0.7, 0.45, 34, 0, -18, s, [0.3, 0.32, 0.34], 0, 8)
        .box(8, 0.5, 0.7, 0, 15.6, s, STEEL)
        .box(1, 0.7, 2.4, -3.1, 15, s, STEEL)
        .box(1, 0.7, 2.4, 3.1, 15, s, STEEL)
        .box(0.5, 0.5, 0.5, 0, 16.3, s, [1, 0.74, 0.42], 6);
    for (const x of [-3.1, 3.1]) m.box(0.12, 0.12, 176, x, 15.4, 0, DARK);
    m.box(13, 9, 14, 0, 8, 90, WOOD).roof(15, 5, 16, 0, 17, 90, ICE).box(9, 2, 0.3, 0, 11, 82.9, WARM, 2.8).box(11, 26, 12, 0, -18, 90, CONC);
  },
  lodge(m, side) {
    const f = -side;
    m.box(17, 14, 26, 0, -12, 0, CONC)
      .box(16, 7, 25, 0, 1.6, 0, WOOD)
      .roof(22, 8, 31, 0, 8.4, 0, ROOF, 's')
      .roof(22.4, 1.1, 31.4, 0, 15.6, 0, ICE, 's')
      .box(22, 0.5, 5, f * 0, 4.4, -14.6, WOOD);
    for (const [w, a, y] of [
      [0.2, 0, 2.2],
      [0.2, 0, 5.6],
    ])
      for (let i = 0; i < 6; i++) m.box(w, 1.7, 2, f * 8.1, y, -10 + i * 4, WARM, 3.4).box(2, 1.7, w, -5 + i * 2.05, y, -12.6, WARM, i % 2 ? 3.4 : 1.4);
    m.box(2.2, 8, 2.2, -5, 9, 6, CONC);
    for (const s of [-15, 15]) m.post(0.12, 0.12, 4, f * 11, 0, s, DARK, 0, 5).box(0.6, 0.7, 0.6, f * 11, 4, s, WARM, 6);
  },
  timberbridge(m) {
    const X = ROAD.half + 5;
    for (const q of [-1, 1]) {
      for (const s of [-2.6, 2.6]) for (const x of [0, 5]) m.box(0.7, 16, 0.7, q * (X + x), -3, s, WOOD);
      for (let i = 0; i < 4; i++)
        m.bar([q * X, i * 3, -2.6], [q * (X + 5), i * 3 + 3, -2.6], 0.3, WOOD).bar([q * (X + 5), i * 3, 2.6], [q * X, i * 3 + 3, 2.6], 0.3, WOOD);
      m.bar([q * (X + 24), -1, 0], [q * (X + 4), 12, 0], 2, WOOD);
    }
    m.box(2 * X + 12, 0.8, 6, 0, 11.6, 0, WOOD)
      .box(2 * X + 12, 0.5, 0.5, 0, 16, -2.8, WOOD)
      .box(2 * X + 12, 0.5, 0.5, 0, 16, 2.8, WOOD)
      .roof(2 * X + 15, 2.8, 8, 0, 16.4, 0, ROOF);
    for (const s of [-2.9, 2.9]) {
      m.box(2 * X + 12, 0.9, 0.2, 0, 12.4, s, WOOD);
      for (let x = -X; x < X; x += 5) m.bar([x, 12.4, s], [x + 5, 16.1, s], 0.26, WOOD).bar([x, 16.1, s], [x + 5, 12.4, s], 0.26, WOOD);
    }
    for (let x = -X + 5; x < X; x += 11.8) m.box(0.5, 0.6, 0.5, x, 15, 0, WARM, 7);
  },
  fort(m) {
    m.rock(
      [
        [4, -14, 0, 74],
        [2, 1, 2, 66],
        [0, 8, 0, 46],
        [0, 13, 0, 24],
      ],
      [0.34, 0.31, 0.26],
      41,
      18,
    );
    const W = [0.5, 0.47, 0.4];
    m.box(58, 15, 24, 0, 12, 0, W, WINDOWS)
      .box(60, 1.4, 26, 0, 27, 0, CONC)
      .box(20, 9, 18, -30, 9, 20, W, WINDOWS)
      .box(14, 21, 14, 26, 12, -18, W, WINDOWS)
      .box(15.4, 1.2, 15.4, 26, 33, -18, CONC);
    m.post(2.6, 1.9, 32, -8, 14, -24, WHITE, 0, 14)
      .post(2.5, 2.5, 2.6, -8, 46, -24, [1, 0.86, 0.55], 7, 12)
      .turned(
        [
          [2.9, 0],
          [0, 2.6],
        ],
        -8,
        48.6,
        -24,
        RED,
        0,
        12,
      );
    m.box(3, 1, 34, -58, 1.2, 0, WOOD).post(3.4, 3.4, 9, 40, 12, 14, STEEL, 0, 14);
  },
  freighter(m) {
    const top = new THREE.Shape(
        [
          [-13, -96],
          [13, -96],
          [14, 60],
          [9, 86],
          [0, 102],
          [-9, 86],
          [-14, 60],
        ].map(a => new THREE.Vector2(...a)),
      ),
      R = rng(57),
      hull = (a, y, h, c) => {
        const g = new THREE.ExtrudeGeometry(top, { depth: h, bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        g.scale(a, 1, 1);
        g.translate(0, y, 0);
        m.put(g, c);
      };
    hull(0.96, -1.5, 4, [0.36, 0.06, 0.04]);
    hull(1, 2.5, 10, [0.05, 0.13, 0.12]);
    const C = [
      [0.6, 0.12, 0.06],
      [0.12, 0.26, 0.34],
      [0.62, 0.5, 0.1],
      [0.5, 0.5, 0.48],
      [0.16, 0.34, 0.2],
    ];
    for (let s = -52; s <= 62; s += 13.4)
      for (let i = 0; i < 8; i++) {
        const n = 2 + ((R() * 4) | 0);
        for (let k = 0; k < n; k++) m.box(2.9, 2.6, 12.6, (i - 3.5) * 3.1, 12.5 + k * 2.65, s, C[(R() * 5) | 0]);
      }
    m.box(25, 23, 10, 0, 12.5, -76, WHITE, WINDOWS)
      .box(30, 2.6, 7, 0, 35.5, -76, WHITE)
      .box(29.6, 1.2, 0.3, 0, 36.4, -72.4, WARM, 2.6)
      .box(6, 9, 6, 0, 12.5, -88, [0.5, 0.12, 0.05])
      .box(0.8, 0.8, 0.8, 0, 46, -76, [1, 0.1, 0.05], 9)
      .post(0.25, 0.2, 8, 0, 38, -76, STEEL, 0, 6);
  },
  lake(m, side) {
    const g = new THREE.CircleGeometry(1, 40);
    g.rotateX(-Math.PI / 2);
    g.scale(64, 1, 76);
    m.put(g, [0.02, 0.05, 0.05], WATER);
    const f = -side;
    m.box(16, 0.3, 2.6, f * 40, 0.5, 12, WOOD);
    for (let i = 0; i < 5; i++) for (const s of [10.9, 13.1]) m.post(0.16, 0.16, 3, f * (33 + i * 3.6), -2, s, WOOD, 0, 5);
    m.box(10, 9, 8, f * 54, -5, 16, WOOD)
      .roof(12, 4, 10, f * 54, 4, 16, ROOF)
      .box(0.2, 1.4, 1.8, f * 48.9, 1.4, 14.4, WARM, 3.6)
      .box(0.2, 1.4, 1.8, f * 48.9, 1.4, 17.8, WARM, 3.6)
      .box(1.8, 1.4, 0.2, f * 54, 1.4, 11.9, WARM, 3)
      .post(0.14, 0.14, 3, f * 47, 0, 12, DARK, 0, 5)
      .box(0.5, 0.6, 0.5, f * 47, 3, 12, WARM, 6);
  },
  lookout(m) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([a * 5, -4, b * 5], [a * 2.8, 22, b * 2.8], 0.55, WOOD);
    for (let i = 0; i < 4; i++) {
      const r = 4.7 - i * 0.5,
        q = 4.2 - i * 0.5,
        y = i * 5.4;
      for (const e of [-1, 1])
        m.bar([-r, y, e * r], [q, y + 5.4, e * q], 0.28, WOOD)
          .bar([e * r, y, r], [e * q, y + 5.4, -q], 0.28, WOOD)
          .bar([-r, y, e * r], [r, y, e * r], 0.28, WOOD)
          .bar([e * r, y, -r], [e * r, y, r], 0.28, WOOD);
    }
    m.box(9, 0.5, 9, 0, 22, 0, WOOD).box(6.4, 3.4, 6.4, 0, 22.5, 0, WOOD);
    for (const e of [-1, 1])
      m.box(5.4, 1.5, 0.2, 0, 23.8, e * 3.25, WARM, 3.2)
        .box(0.2, 1.5, 5.4, e * 3.25, 23.8, 0, WARM, 3.2)
        .box(9, 0.12, 0.12, 0, 23.6, e * 4.4, WOOD)
        .box(0.12, 0.12, 9, e * 4.4, 23.6, 0, WOOD);
    m.turned(
      [
        [5.8, 0],
        [0, 3.4],
      ],
      0,
      25.9,
      0,
      ROOF,
      0,
      4,
    ).box(0.6, 0.6, 0.6, 0, 29.3, 0, [1, 0.1, 0.05], 7);
  },
};
/** The great bridge, along the road: two stepped towers, the main cables and their ropes, the lattice under the deck. In short pieces, because it follows the bends of the road. */
function greatBridge(m) {
  const { half, tower, high, drop } = STRAIT,
    H = ROAD.half,
    C = [0.56, 0.105, 0.045],
    C2 = [0.42, 0.075, 0.035],
    X = H + 3.4,
    water = -3.4 - drop,
    L = 15;
  for (const q of [-1, 1]) {
    for (let s = -half; s < half; s += L) {
      const a = cableAt(s),
        b = cableAt(s + L),
        x = q * X,
        e = q * (H + 2.7),
        i = Math.round((s + half) / L);
      m.bar([x, a, s], [x, b, s + L], 1, C);
      if (Math.abs(Math.abs(s) - tower) > 8 && a > 5) for (const d of [-0.3, 0.3]) m.box(0.13, a, 0.13, x + d, -0.6, s, C2);
      if (i % 2 === 0) m.box(0.5, 0.5, 0.5, x, a + 0.6, s, WARM, 5);
      // Edge of the deck, a railing, and the lattice below.
      m.box(3.2, 0.5, L, q * (H + 2.4), -0.5, s + L / 2, STEEL)
        .box(0.14, 0.12, L, q * (H + 4), 1.2, s + L / 2, C)
        .box(0.1, 0.08, L, q * (H + 4), 0.62, s + L / 2, C);
      for (const k of [0, L / 3, (L * 2) / 3]) m.box(0.14, 1.3, 0.14, q * (H + 4), 0, s + k, C);
      m.box(1, 1, L, e, -1.7, s + L / 2, C)
        .box(1, 1, L, e, -9.4, s + L / 2, C)
        .box(0.7, 7.4, 0.7, e, -9, s, C)
        .bar([e, i % 2 ? -1.2 : -8.9, s], [e, i % 2 ? -8.9 : -1.2, s + L], 0.6, C);
    }
    // Where it holds on to the land.
    for (const e of [-1, 1]) m.box(13, 70, 40, q * (H + 9.5), -67, e * (half + 14), CONC).box(7, 4, 26, q * (H + 9.5), 3, e * (half + 14), CONC);
  }
  for (let s = -half; s < half; s += L) m.box(2 * H + 5, 0.7, 0.7, 0, -9.3, s, C2);
  for (const t of [-tower, tower]) {
    for (const q of [-1, 1]) {
      // Each leg gets slimmer in four steps, with a groove down its face.
      const x = q * (H + 9.5);
      m.box(20, 15, 40, x, water - 10, t, CONC).box(12, -water + 4, 19, x, water, t, C);
      for (const [y, h, w, d] of [
        [0, 46, 11, 17],
        [46, 38, 9.6, 15],
        [84, 34, 8.2, 13],
        [118, high - 118, 6.8, 11],
      ]) {
        m.box(w, h, d, x, y, t, C).box(w + 0.8, 1.4, d + 0.8, x, y + h - 1.4, t, C2);
        for (const e of [-1, 1])
          m.box(w * 0.34, h - 5, 0.7, x, y + 1.5, t + (e * d) / 2, C2)
            .box(w * 0.12, h - 5, 0.5, x - w * 0.33, y + 1.5, t + (e * d) / 2, C2)
            .box(w * 0.12, h - 5, 0.5, x + w * 0.33, y + 1.5, t + (e * d) / 2, C2);
      }
      m.box(4, 3, 7, q * X, high - 3, t, C2)
        .post(0.35, 0.2, 7, x, high, t, STEEL, 0, 6)
        .box(1.3, 1.3, 1.3, x, high + 7, t, [1, 0.08, 0.04], 10);
      m.box(1.2, 1.2, 0.4, x, 52, t - 8.6, WARM, 4).box(1.2, 1.2, 0.4, x, 90, t - 7.6, WARM, 4);
    }
    // Portals over the road, stepped at the corners.
    for (const [y, h, d] of [
      [34, 9, 11],
      [74, 8, 10],
      [109, 7, 9],
      [high - 9, 7, 8],
    ]) {
      m.box(2 * H + 12, h, d, 0, y, t, C).box(2 * H + 12, 1.2, d + 1, 0, y + h - 1.2, t, C2);
      for (let k = -5; k <= 5; k++) m.box(0.7, h - 2.4, 0.5, (k * (2 * H)) / 11, y + 0.6, t - d / 2, C2);
      for (const q of [-1, 1])
        for (const [a, b] of [
          [7, 3],
          [3.6, 6],
        ])
          m.box(a, b, d - 1, q * (H + 4 - a / 2), y - b, t, C);
    }
    // Crossed braces between the legs under the deck.
    for (const [a, b] of [[-14, water + 4]])
      for (const e of [-5, 5]) m.bar([-H - 6, a, t + e], [H + 6, b, t + e], 3, C).bar([-H - 6, b, t + e], [H + 6, a, t + e], 3, C);
    m.box(2 * H + 8, 5, 12, 0, -15, t, C);
  }
}
const PARTS = {
  metro(m) {
    m.box(2.9, 3.4, 19, 0, 0.2, 0, [0.5, 0.52, 0.56])
      .box(3, 1.1, 17.6, 0, 1.8, 0, [0.75, 0.9, 1], 2.4)
      .box(3.02, 0.3, 19, 0, 0.9, 0, [0.9, 0.12, 0.4], 1.4)
      .box(2.2, 0.4, 15, 0, 3.6, 0, DARK);
  },
  redcar(m) {
    m.box(3, 3.3, 18.6, 0, 0.4, 0, [0.5, 0.05, 0.04]).box(3.06, 1.1, 16.6, 0, 1.9, 0, WARM, 2.6).box(3.1, 0.5, 18.8, 0, 3.6, 0, [0.7, 0.7, 0.7]);
  },
  lorry(m) {
    m.box(2.5, 2.8, 8, 0, 0.9, -1, [0.45, 0.45, 0.43])
      .box(2.4, 2.4, 2.4, 0, 0.6, 4.4, [0.4, 0.1, 0.06])
      .box(2, 0.3, 0.1, 0, 1, 5.65, [1, 0.95, 0.8], 5)
      .box(2.2, 0.3, 0.1, 0, 1, -5.05, [1, 0.06, 0.03], 3);
  },
  beacon(m) {
    m.box(1.1, 1.1, 1.1, 0, 0, 0, [1, 0.08, 0.04], 9);
  },
  hook(m) {
    m.box(3.4, 0.5, 12.6, 0, 3.2, 0, STEEL).box(2.9, 2.6, 12.8, 0, 0.4, 0, [0.65, 0.24, 0.05]);
    for (const s of [-5, 5]) m.box(0.12, 16, 0.12, 0, 3.6, s, DARK);
  },
  tug(m) {
    m.box(6, 2.2, 16, 0, 0, 0, [0.36, 0.06, 0.04])
      .box(4, 3.4, 5, 0, 2.2, 2, WHITE)
      .box(4.1, 0.9, 3.6, 0, 4, 2, WARM, 2.6)
      .post(0.8, 0.8, 3.4, 0, 2.2, -3, DARK)
      .box(0.4, 0.4, 0.4, 0, 7, 2, [0.8, 1, 0.9], 6);
  },
  dish(m) {
    const g = curve(9, t => [t * 12.6, t * t * 3.6]);
    m.turned(
      [
        ...g,
        ...g
          .slice()
          .reverse()
          .map(([r, h]) => [r, h - 0.35]),
      ],
      0,
      0,
      0,
      WHITE,
      0,
      28,
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283;
      m.bar([Math.cos(a) * 10, 2.4, Math.sin(a) * 10], [0, 9.4, 0], 0.25, STEEL);
    }
    m.post(1, 0.7, 1.4, 0, 8.7, 0, STEEL).post(2.2, 1.2, 2.4, 0, -2.6, 0, STEEL);
  },
  sign(m) {
    m.box(6, 2.6, 0.5, 0, -1.3, 0, [0.5, 0.06, 0.03])
      .box(5.4, 0.35, 0.6, 0, 0.7, 0, WARM, 6)
      .box(5.4, 0.35, 0.6, 0, -1, 0, WARM, 6)
      .box(3.8, 0.8, 0.6, 0, -0.35, 0, [0.4, 0.9, 1], 5);
  },
  wheel(m) {
    const R = 17.4,
      n = 24;
    for (const x of [-1.5, 1.5])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832;
        m.bar([x, Math.sin(a) * R, Math.cos(a) * R], [x, Math.sin(b) * R, Math.cos(b) * R], 0.34, WHITE).box(
          0.4,
          0.4,
          0.4,
          x * 1.15,
          Math.sin(a) * R,
          Math.cos(a) * R,
          i % 3 ? [1, 0.5, 0.2] : [1, 0.15, 0.45],
          6,
        );
        if (i % 2 === 0) m.bar([x * 0.6, 0, 0], [x, Math.sin(a) * R, Math.cos(a) * R], 0.14, WHITE);
      }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.2832;
      m.bar([-1.5, Math.sin(a) * R, Math.cos(a) * R], [1.5, Math.sin(a) * R, Math.cos(a) * R], 0.3, WHITE);
    }
    m.box(4, 1.6, 1.6, 0, -0.8, 0, STEEL);
  },
  gondola(m) {
    m.box(2, 1, 1.9, 0, -2.4, 0, [0.6, 0.12, 0.1])
      .box(2.1, 0.3, 2, 0, -0.5, 0, WHITE)
      .box(0.14, 1.7, 0.14, 0.8, -2, 0, STEEL)
      .box(0.14, 1.7, 0.14, -0.8, -2, 0, STEEL);
  },
  boat(m) {
    m.box(2.8, 1.3, 9, 0, -0.3, 0, WHITE)
      .box(2, 1, 3, 0, 1, -1.6, WOOD)
      .post(0.12, 0.08, 13, 0, 1, 0.6, WOOD, 0, 6)
      .bar([0, 1.8, 0.4], [0, 1.8, -4.2], 0.12, WOOD);
    const tri = pts => {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          pts.flatMap(([x, y, s]) => [x, y, -s]),
          3,
        ),
      );
      g.computeVertexNormals();
      m.put(g, [0.8, 0.79, 0.74]);
    };
    tri([
      [0, 2, 0.4],
      [0.5, 2.1, -4.1],
      [0, 13, 0.4],
    ]);
    tri([
      [0, 2, 0.8],
      [-0.3, 12, 0.7],
      [0, 1.6, 4.4],
    ]);
    m.box(0.3, 0.3, 0.3, 0, 14, 0.6, [0.9, 1, 0.9], 6);
  },
  cabin(m) {
    m.box(2, 2.1, 2.4, 0, -2.6, 0, [0.62, 0.1, 0.05]).box(2.06, 0.9, 2.46, 0, -1.6, 0, [0.9, 0.85, 0.7], 1.3).box(0.16, 2.6, 0.16, 0, -0.6, 0, STEEL);
  },
  bird(m) {
    for (const q of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.3, q * 1.1, 0.5, 0.12], 3));
      g.computeVertexNormals();
      m.put(g, [0.1, 0.1, 0.11]);
    }
  },
  puff(m) {
    m.put(new THREE.IcosahedronGeometry(1, 1), [0.55, 0.56, 0.6]);
  },
};
const CAP = { bird: 48, gondola: 24, cabin: 42, boat: 9, metro: 15, redcar: 12, lorry: 12, puff: 9 },
  CLEAR = { puff: 0.16 };

/** One paint for all of it: the fourth number of a point's colour says whether it shines, or is water, rock, windows or a screen. */
function paint(key, more = {}, how = 'ANCHOR') {
  return bend(new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide, ...more }), how, {
    key,
    vpars: 'attribute vec4 aC;varying vec4 vK;varying vec3 vL,vNo;',
    vmain: 'vK=aC;vL=position;vNo=normal;',
    fpars: 'varying vec4 vK;varying vec3 vL,vNo;vec3 kE;float kR;vec3 kN;',
    color: `{vec3 k=vK.rgb;kE=vec3(0.);kR=.78;kN=vec3(0.);float h=vK.a;float n=texture2D(uNoise,vec2(vL.x+vL.z,vL.y)/24.).r;
      if(h>.01){kE=k*h*.55*max(uNight,.05);k*=.6;}
      else if(h>-.5){k*=.72+.56*n;k=mix(k,vec3(.8,.84,.9),uSnow*smoothstep(.55,.9,vNo.y)*.9);}
      else if(h>-1.5){kR=.06;vec2 q=vWP.xz+vec2(0.,-uS0);float a=texture2D(uNoise,q/19.+uTime*.012).r,b=texture2D(uNoise,q/11.-uTime*.017).r;kN=vec3(a-.5,0.,b-.5)*.34;k*=.5+a;}
      else if(h>-2.5){float st=fract(vL.y/6.3+n*.7+.3*texture2D(uNoise,vL.xz/70.).r);k*=(.62+.42*smoothstep(.05,.55,st))*(.7+.6*texture2D(uNoise,vec2(vL.x-vL.z,vL.y*2.)/13.).r);k=mix(k,vec3(.8,.84,.9),uSnow*smoothstep(.4,.8,vNo.y));kR=.95;}
      else if(h>-4.5){vec2 u=vec2(vL.x/21.6+.5,(vL.y-20.8)/33.4);vec2 c=floor(u*vec2(54.,84.));vec2 d=(c+.5)/vec2(54.,84.);float t=uTime*.07,e=floor(t),f=smoothstep(.86,1.,fract(t));vec3 A=.5+.5*cos(6.283*(vec3(0.,.33,.62)+e*.21+d.y*.45+.18*sin(d.x*5.+uTime*.5))),B=.5+.5*cos(6.283*(vec3(0.,.33,.62)+(e+1.)*.21+d.x*.5));float w=smoothstep(.02,.0,abs(d.y-.5-.22*sin(d.x*7.+uTime*.7+e))-.05);vec3 g=mix(mix(A*.35,vec3(1.,.95,.9),w),B*.5,f);g*=.72+.28*step(.16,fract(u.x*54.))*step(.16,fract(u.y*84.));kE=g*(uNight*1.7+.22);k=vec3(.02);}
      else {vec2 u=vec2(abs(vNo.x)>.5?vL.z:vL.x,vL.y)/vec2(2.3,3.3);vec2 c=floor(u),f=fract(u);float up=step(.5,abs(vNo.y));float w=step(.16,f.x)*step(f.x,.84)*step(.24,f.y)*step(f.y,.8)*(1.-up);float r=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5);float on=step(.52,r);k=mix(k*(.75+.5*n),vec3(.03,.035,.045),w);kR=mix(.7,.18,w);kE=w*on*mix(vec3(1.,.68,.36),vec3(.62,.8,1.),step(.86,r))*(.4+r)*uNight*.5;}
      diffuseColor.rgb=k*(1.-.25*uWet);}`,
    rough: 'roughnessFactor=kR;',
    normal: 'normal=normalize(normal+(viewMatrix*vec4(kN,0.)).xyz);',
    emissive: 'totalEmissiveRadiance+=kE;',
  });
}
const BEAM = {
  vertexShader: `${BEND_GLSL}varying vec2 vB;varying vec3 vN,vV;uniform vec3 uCam;void main(){vB=vec2(length(position)/260.,0.);vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(instanceMatrix)*normal);p.y*=uFlip;p.xy+=bendOff(-(modelMatrix*instanceMatrix[3]).z);vV=normalize(uCam-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:
    'varying vec2 vB;varying vec3 vN,vV;uniform float uNight;uniform vec4 uFog;void main(){float e=pow(abs(dot(normalize(vN),vV)),1.6);gl_FragColor=vec4(vec3(1.,.9,.68)*e*pow(1.-min(vB.x,1.),1.7)*(.16+uFog.y*3.)*smoothstep(.3,.8,uNight),1.);}',
};

export class Scenery {
  constructor(group) {
    this.group = new THREE.Group();
    group.add(this.group);
    this.kinds = {};
    this.parts = {};
    this.list = [];
    this.on = true;
    this.M = new THREE.Matrix4();
    this.B = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.E = new THREE.Euler(0, 0, 0, 'YXZ');
    this.P = new THREE.Vector3();
    this.S = new THREE.Vector3();
    this.mat = paint('lm');
    this.deep = depthMat('ANCHOR');
  }
  /** Shapes are made the first time they come into view. */
  mesh(geo, mat, cap, shadow) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    m.customDepthMaterial = this.deep;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(m);
    return m;
  }
  kind(id) {
    if (!this.kinds[id]) {
      const [k, side] = id.split('|'),
        s = new Shape();
      BUILD[k](s, +side);
      this.kinds[id] = this.mesh(s.done(), this.mat, 3, true);
    }
    return this.kinds[id];
  }
  part(id) {
    if (this.parts[id]) return this.parts[id];
    if (id === 'beam') {
      const g = new THREE.CylinderGeometry(0.5, 13, 260, 14, 1, true);
      g.translate(0, -130, 0);
      g.rotateX(Math.PI / 2);
      const h = g.clone();
      h.rotateY(Math.PI);
      const s = new Shape();
      s.put(g, WHITE).put(h, WHITE);
      const m = this.mesh(
        s.done(),
        new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...BEAM }),
        3,
        false,
      );
      m.renderOrder = 5;
      return (this.parts[id] = m);
    }
    const s = new Shape();
    PARTS[id](s);
    const clear = CLEAR[id];
    if (clear) this.haze = this.haze || paint('lmh', { transparent: true, opacity: clear, depthWrite: false });
    return (this.parts[id] = this.mesh(s.done(), clear ? this.haze : this.mat, CAP[id] || 6, !clear && id !== 'bird'));
  }
  /** The great bridge. ahead: metres to its middle, or null when it is out of sight. */
  span(ahead) {
    if (ahead === null) {
      if (this.great) this.great.visible = false;
      return;
    }
    if (!this.great) {
      const s = new Shape();
      greatBridge(s);
      const m = (this.great = new THREE.Mesh(s.done(), paint('lmb', { envMapIntensity: 0.62 }, 'BEND')));
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.customDepthMaterial = depthMat('BEND');
      this.group.add(m);
    }
    this.great.visible = true;
    this.great.position.z = -ahead;
  }
  /** Which landmarks can be seen from here. */
  see(route, s, seed) {
    this.list = landmarks(route, s - 460, s + (this.reach || 2300), seed).map(l => ({ ...l, y: footing(route, l), ...turned(l) }));
  }
  frame(s, t) {
    const n = {};
    for (const k in this.kinds) this.kinds[k].count = 0;
    for (const k in this.parts) this.parts[k].count = 0;
    this.group.visible = this.on;
    if (!this.on) return;
    const put = (base, m, x, y, z, ry, rx, rz, k, flat) => {
      if (m.count >= m.instanceMatrix.count) return;
      this.E.set(rx, ry, rz);
      this.M.compose(this.P.set(x, y, z), this.Q.setFromEuler(this.E), this.S.set(k, k * (flat ?? 1), k)).premultiply(base);
      m.setMatrixAt(m.count++, this.M);
      m.instanceMatrix.needsUpdate = true;
    };
    for (const l of this.list) {
      // It stands along the road where it is, and what moves on it is carried with it.
      this.E.set(l.tip, l.yaw, 0);
      const base = this.B.compose(this.P.set(l.x, l.y, -(l.s - s)), this.Q.setFromEuler(this.E), this.S.set(1, 1, 1)).clone(),
        kind = this.kind(`${l.kind}|${l.side}`);
      if (kind.count < kind.instanceMatrix.count) {
        kind.setMatrixAt(kind.count++, base);
        kind.instanceMatrix.needsUpdate = true;
      }
      if (Math.abs(l.s - s) < 1700)
        for (const q of moving(l, t))
          put(base, this.part(q.part), q.x, q.y, -q.s, q.ry, q.rx, q.rz, q.k, q.flap === undefined ? 1 : Math.sin(q.flap) * 1.1 + 0.25);
    }
  }
  dispose() {
    for (const m of [...Object.values(this.kinds), ...Object.values(this.parts), ...(this.great ? [this.great] : [])]) {
      m.geometry.dispose();
      m.dispose?.();
    }
    this.group.removeFromParent();
  }
}
