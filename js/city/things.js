// The shapes of small street things with round parts: bins, mail boxes, hydrants, booths, stalls, carts, kiosks and more. Each stands with its front to -z.
import * as THREE from 'three';
const ink = (g, c) => {
    const q = g.index ? g.toNonIndexed() : g;
    q.deleteAttribute('uv');
    q.setAttribute(
      'color',
      new THREE.BufferAttribute(
        new Float32Array(q.getAttribute('position').count * 3).map((_, i) => c[i % 3]),
        3,
      ),
    );
    return q;
  },
  /** Turned on a lathe: points as [radius, height]. */
  pot = (points, c, n = 14, x = 0, z = 0) =>
    ink(
      new THREE.LatheGeometry(
        points.map(p => new THREE.Vector2(...p)),
        n,
      ).translate(x, 0, z),
      c,
    ),
  rod = (a, b, r, c, n = 7) => {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    return ink(g.translate(...A.lerp(B, 0.5).toArray()), c);
  },
  /** A box with rounded upright edges. */
  slab = (w, h, d, r, x, y, z, c) => {
    const s = new THREE.Shape(),
      [a, b] = [w / 2, d / 2];
    s.moveTo(-a + r, -b);
    s.lineTo(a - r, -b);
    s.absarc(a - r, -b + r, r, -Math.PI / 2, 0);
    s.lineTo(a, b - r);
    s.absarc(a - r, b - r, r, 0, Math.PI / 2);
    s.lineTo(-a + r, b);
    s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-a, -b + r);
    s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
    return ink(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: r < 0.03 ? 1 : 3 }).rotateX(-Math.PI / 2).translate(x, y, z), c);
  },
  ball = (r, x, y, z, c, h = 1, n = 9) => ink(new THREE.SphereGeometry(r, n, Math.max(5, n - 3)).scale(1, h, 1).translate(x, y, z), c),
  /** Cloth over a frame, in stripes, that hangs a little between its edges: out to -z. */
  awning = (w, deep, high, low, x, z, a, b, n = 6) => {
    const P = [],
      C = [];
    for (let i = 0; i < n; i++) {
      const x0 = x - w / 2 + (w * i) / n,
        x1 = x0 + w / n,
        c = i % 2 ? b : a;
      const row = [
        [0, high],
        [-deep * 0.5, (high + low) / 2 + 0.05],
        [-deep, low],
        [-deep - 0.02, low - 0.2],
      ];
      for (let k = 0; k < 3; k++) {
        const [z0, y0] = row[k],
          [z1, y1] = row[k + 1],
          cut = k === 2 ? 0.07 : 0;
        P.push(x0, y0, z + z0, x1, y0, z + z0, x1, y1 + cut, z + z1, x0, y0, z + z0, x1, y1 + cut, z + z1, x0, y1 + cut, z + z1);
        if (cut) P.push(x0, y1 + cut, z + z1, x1, y1 + cut, z + z1, (x0 + x1) / 2, y1, z + z1);
        for (let q = 0; q < (cut ? 9 : 6); q++) C.push(...c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    return g;
  };
const steel = [0.27, 0.28, 0.3],
  dark = [0.035, 0.036, 0.04],
  red = [0.42, 0.03, 0.025],
  blue = [0.025, 0.07, 0.24],
  green = [0.025, 0.1, 0.055],
  wood = [0.22, 0.12, 0.05],
  pale = [0.45, 0.43, 0.38],
  cream = [0.62, 0.58, 0.47],
  glass = [0.13, 0.19, 0.21];

/** Replaces the plain shapes of the same names. join: puts a list together. */
export const finer = join => ({
  bin: () => {
    // A round litter bin of steel bars with a domed lid.
    const g = [
      pot(
        [
          [0.02, 0.02],
          [0.25, 0.02],
          [0.27, 0.12],
          [0.25, 0.84],
          [0.22, 0.84],
        ],
        dark,
        12,
      ),
    ];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.push(rod([Math.cos(a) * 0.27, 0.06, Math.sin(a) * 0.27], [Math.cos(a) * 0.3, 0.86, Math.sin(a) * 0.3], 0.014, green, 4));
    }
    g.push(
      pot(
        [
          [0.31, 0.84],
          [0.33, 0.87],
          [0.31, 0.9],
          [0.27, 0.9],
        ],
        green,
        14,
      ),
      pot(
        [
          [0.33, 1.02],
          [0.32, 1.06],
          [0.2, 1.17],
          [0, 1.2],
        ],
        green,
        14,
      ),
    );
    for (const a of [0.8, 2.4, 3.9, 5.5])
      g.push(rod([Math.cos(a) * 0.29, 0.88, Math.sin(a) * 0.29], [Math.cos(a) * 0.29, 1.04, Math.sin(a) * 0.29], 0.013, green, 4));
    return join(g);
  },
  mail: () => {
    // Round on top, on four short feet, with a flap in front.
    const s = new THREE.Shape();
    s.moveTo(-0.27, 0.2);
    s.lineTo(0.27, 0.2);
    s.lineTo(0.27, 1.02);
    s.absarc(0, 1.02, 0.27, 0, Math.PI);
    s.lineTo(-0.27, 0.2);
    const g = [
      ink(
        new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 7 })
          .rotateY(Math.PI / 2)
          .translate(-0.25, 0, 0),
        blue,
      ),
    ];
    for (const [x, z] of [
      [-0.19, -0.19],
      [0.19, -0.19],
      [-0.19, 0.19],
      [0.19, 0.19],
    ])
      g.push(rod([x, 0, z], [x, 0.22, z], 0.028, dark, 6));
    g.push(slab(0.4, 0.05, 0.05, 0.02, 0, 0.98, -0.28, steel), slab(0.34, 0.3, 0.012, 0.004, 0, 0.55, -0.285, [0.5, 0.5, 0.5]));
    return join(g);
  },
  hydrant: () =>
    join([
      pot(
        [
          [0.17, 0],
          [0.17, 0.05],
          [0.115, 0.07],
          [0.115, 0.44],
          [0.15, 0.46],
          [0.15, 0.5],
          [0.12, 0.52],
          [0.1, 0.6],
          [0.05, 0.66],
          [0.035, 0.67],
          [0.035, 0.72],
          [0, 0.72],
        ],
        red,
        14,
      ),
      ...[
        [-1, 0],
        [1, 0],
        [0, -1],
      ].flatMap(([x, z]) => [
        rod([x * 0.1, 0.36, z * 0.1], [x * 0.19, 0.36, z * 0.19], z ? 0.075 : 0.055, red, 10),
        rod([x * 0.19, 0.36, z * 0.19], [x * 0.225, 0.36, z * 0.225], z ? 0.06 : 0.042, [0.6, 0.55, 0.4], 6),
      ]),
    ]),
  papers: () =>
    join([
      slab(0.5, 0.78, 0.42, 0.05, 0, 0.28, 0, [0.52, 0.3, 0.02]),
      slab(0.38, 0.32, 0.02, 0.008, 0, 0.62, -0.21, glass),
      slab(0.3, 0.1, 0.02, 0.008, 0, 0.42, -0.21, cream),
      slab(0.2, 0.16, 0.12, 0.03, 0, 1.06, 0.05, dark),
      ...[
        [-0.18, -0.14],
        [0.18, -0.14],
        [-0.18, 0.14],
        [0.18, 0.14],
      ].map(([x, z]) => rod([x, 0, z], [x, 0.3, z], 0.02, dark, 5)),
    ]),
  meter: () =>
    join([
      rod([0, 0, 0], [0, 1.02, 0], 0.03, steel, 8),
      pot(
        [
          [0.055, 0],
          [0.05, 0.05],
          [0.03, 0.08],
        ],
        steel,
        9,
      ),
      slab(0.17, 0.24, 0.12, 0.05, 0, 1, 0, [0.12, 0.13, 0.15]),
      ink(
        new THREE.CylinderGeometry(0.085, 0.085, 0.12, 14, 1, false, 0, Math.PI)
          .rotateZ(Math.PI / 2)
          .rotateY(Math.PI / 2)
          .translate(0, 1.24, 0),
        [0.12, 0.13, 0.15],
      ),
      slab(0.11, 0.08, 0.01, 0.004, 0, 1.18, -0.062, [0.35, 0.42, 0.36]),
    ]),
  booth: () => {
    // Four corner posts, glazing bars, a crown on the roof and the telephone inside.
    const g = [
      slab(0.98, 0.12, 0.98, 0.05, 0, 0, 0, dark),
      slab(0.98, 0.22, 0.98, 0.05, 0, 2.12, 0, red),
      slab(0.86, 0.1, 0.86, 0.12, 0, 2.34, 0, red),
      pot(
        [
          [0.42, 2.44],
          [0.3, 2.5],
          [0, 2.54],
        ],
        red,
        12,
      ),
    ];
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      g.push(slab(0.1, 2.02, 0.1, 0.03, x * 0.43, 0.11, z * 0.43, red));
    for (const [x, z, turn] of [
      [0, 0.44, 0],
      [0.44, 0, 1],
      [-0.44, 0, 1],
    ]) {
      const w = turn ? [0.02, 0.78] : [0.78, 0.02];
      g.push(slab(w[0], 1.62, w[1], 0.005, x, 0.5, z, glass), slab(turn ? 0.05 : 0.78, 0.4, turn ? 0.78 : 0.05, 0.01, x, 0.12, z, red));
      for (const y of [0.9, 1.28, 1.66]) g.push(slab(turn ? 0.04 : 0.78, 0.03, turn ? 0.78 : 0.04, 0.01, x, y, z, red));
      g.push(slab(0.04, 1.62, 0.04, 0.01, x, 0.5, z, red));
    }
    g.push(
      slab(0.62, 0.13, 0.012, 0.004, 0, 2.17, -0.494, cream),
      slab(0.34, 0.5, 0.14, 0.04, 0, 1.05, 0.33, dark),
      slab(0.05, 0.24, 0.06, 0.02, -0.1, 1.2, 0.23, [0.1, 0.1, 0.11]),
      rod([-0.1, 1.22, 0.22], [-0.02, 0.86, 0.24], 0.009, steel, 5),
      slab(0.55, 0.03, 0.2, 0.02, 0, 0.98, 0.3, steel),
    );
    return join(g);
  },
  bench: () => {
    const g = [];
    for (let k = 0; k < 4; k++) g.push(slab(1.75, 0.035, 0.095, 0.015, 0, 0.44, -0.18 + k * 0.115, wood));
    for (let k = 0; k < 3; k++) g.push(slab(1.75, 0.085, 0.03, 0.012, 0, 0.58 + k * 0.115, 0.235 + k * 0.035, wood));
    // Iron ends with an arm rest.
    for (const x of [-0.72, 0.72])
      g.push(
        rod([x, 0, -0.2], [x, 0.44, -0.17], 0.02, dark),
        rod([x, 0, 0.26], [x, 0.44, 0.2], 0.02, dark),
        rod([x, 0.42, 0.2], [x, 0.92, 0.33], 0.02, dark),
        rod([x, 0.42, -0.2], [x, 0.42, 0.22], 0.018, dark),
        rod([x, 0.44, -0.17], [x, 0.66, -0.14], 0.016, dark),
        rod([x, 0.66, -0.16], [x, 0.68, 0.26], 0.02, dark),
      );
    return join(g).rotateY(Math.PI);
  },
  bollard: () =>
    join([
      pot(
        [
          [0.1, 0],
          [0.1, 0.06],
          [0.075, 0.09],
          [0.075, 0.66],
          [0.09, 0.68],
          [0.09, 0.72],
          [0.06, 0.78],
          [0, 0.82],
        ],
        [0.06, 0.065, 0.075],
        12,
      ),
      pot(
        [
          [0.08, 0.54],
          [0.08, 0.62],
        ],
        [0.6, 0.58, 0.52],
        12,
      ),
    ]),
  planter: () => {
    const g = [
      slab(1, 0.42, 0.5, 0.06, 0, 0.04, 0, [0.2, 0.165, 0.135]),
      slab(1.06, 0.08, 0.56, 0.07, 0, 0.42, 0, [0.25, 0.21, 0.17]),
      slab(0.9, 0.03, 0.4, 0.05, 0, 0.5, 0, [0.05, 0.035, 0.025]),
    ];
    const leaf = [
        [0.045, 0.12, 0.03],
        [0.07, 0.17, 0.035],
        [0.035, 0.09, 0.03],
      ],
      bloom = [
        [0.5, 0.05, 0.13],
        [0.6, 0.36, 0.03],
        [0.5, 0.45, 0.5],
      ];
    for (let k = 0; k < 9; k++)
      g.push(ball(0.13 + ((k * 7) % 5) * 0.012, -0.38 + k * 0.095, 0.58 + ((k * 3) % 4) * 0.035, ((k % 3) - 1) * 0.1, leaf[k % 3], 0.95, 7));
    for (let k = 0; k < 9; k++) g.push(ball(0.042, -0.39 + ((k * 0.37) % 0.8), 0.71 + ((k * 5) % 3) * 0.035, (((k * 2) % 5) - 2) * 0.07, bloom[k % 3], 0.8, 6));
    return join(g);
  },
  bag: () =>
    join([
      pot(
        [
          [0.05, 0],
          [0.27, 0.03],
          [0.31, 0.16],
          [0.27, 0.34],
          [0.13, 0.46],
          [0.04, 0.5],
          [0.07, 0.56],
          [0.02, 0.58],
        ],
        [0.02, 0.021, 0.023],
        9,
      ),
      pot(
        [
          [0.05, 0],
          [0.22, 0.03],
          [0.25, 0.13],
          [0.2, 0.28],
          [0.08, 0.36],
          [0.03, 0.39],
          [0.06, 0.44],
        ],
        [0.026, 0.028, 0.031],
        8,
        0.46,
        0.12,
      ),
    ]),
  cart: () => {
    // A hot-dog cart: steel box with a counter, spoked wheels, a striped umbrella, a bun on its front.
    const g = [
      slab(1.5, 0.62, 0.74, 0.06, 0, 0.42, 0, [0.42, 0.43, 0.44]),
      slab(1.6, 0.05, 0.86, 0.06, 0, 1.04, 0, steel),
      slab(1.52, 0.16, 0.76, 0.06, 0, 0.72, 0, [0.5, 0.08, 0.03]),
    ];
    for (const x of [-0.45, 0.45])
      for (const z of [-0.42, 0.42]) {
        g.push(ink(new THREE.TorusGeometry(0.27, 0.024, 6, 18).translate(x, 0.29, z), dark));
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI;
          g.push(rod([x + Math.cos(a) * 0.26, 0.29 + Math.sin(a) * 0.26, z], [x - Math.cos(a) * 0.26, 0.29 - Math.sin(a) * 0.26, z], 0.009, steel, 4));
        }
      }
    for (const [x, c] of [
      [-0.42, steel],
      [-0.1, steel],
    ])
      g.push(
        pot(
          [
            [0.15, 1.09],
            [0.15, 1.16],
            [0.12, 1.2],
            [0, 1.22],
          ],
          c,
          12,
          x,
          0.05,
        ),
      );
    for (let k = 0; k < 3; k++)
      g.push(
        pot(
          [
            [0.035, 1.09],
            [0.035, 1.24],
            [0.012, 1.3],
          ],
          [
            [0.6, 0.03, 0.02],
            [0.7, 0.45, 0.02],
            [0.5, 0.5, 0.45],
          ][k],
          8,
          0.56,
          -0.2 + k * 0.16,
        ),
      );
    g.push(
      rod([0.22, 1.05, 0], [0.22, 2.5, 0], 0.022, pale),
      rod([-0.78, 0.95, -0.25], [-1.02, 1.02, -0.25], 0.018, dark),
      rod([-0.78, 0.95, 0.25], [-1.02, 1.02, 0.25], 0.018, dark),
      rod([-1.02, 1.02, -0.27], [-1.02, 1.02, 0.27], 0.02, dark),
    );
    for (let k = 0; k < 10; k++) {
      const c = new THREE.ConeGeometry(1.05, 0.42, 1, 1, true, (k / 10) * Math.PI * 2, Math.PI / 5).translate(0.22, 2.42, 0);
      g.push(ink(c, k % 2 ? cream : [0.5, 0.05, 0.03]));
    }
    g.push(
      ink(new THREE.CapsuleGeometry(0.07, 0.34, 3, 9).rotateZ(Math.PI / 2).translate(0, 0.58, -0.4), [0.5, 0.27, 0.08]),
      ink(new THREE.CapsuleGeometry(0.04, 0.42, 3, 8).rotateZ(Math.PI / 2).translate(0, 0.62, -0.44), [0.4, 0.08, 0.03]),
    );
    return join(g);
  },
  stall: () => {
    // A market stall: slanted crates of fruit below a striped awning.
    const g = [slab(2.4, 0.5, 0.75, 0.03, 0, 0.06, 0.1, wood)];
    for (const x of [-1.16, 1.16]) for (const z of [-0.5, 0.5]) g.push(rod([x, 0, z], [x, z < 0 ? 1.92 : 2.3, z], 0.028, pale, 6));
    const fruit = [
      [0.6, 0.05, 0.03],
      [0.7, 0.3, 0.02],
      [0.2, 0.34, 0.04],
      [0.72, 0.52, 0.04],
    ];
    for (let c = 0; c < 4; c++) {
      const x = -0.87 + c * 0.58,
        tray = slab(0.54, 0.14, 0.72, 0.01, 0, 0, 0, [0.3, 0.18, 0.08]);
      g.push(tray.rotateX(-0.42).translate(x, 0.66, -0.05));
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 4; j++)
          g.push(
            ink(
              new THREE.SphereGeometry(0.076, 7, 4).translate(x - 0.16 + i * 0.16, 0.84 + ((i + j) % 2) * 0.015 + (j - 1.5) * 0.064, -0.05 + (j - 1.5) * 0.15),
              fruit[c],
            ),
          );
    }
    g.push(
      slab(0.5, 0.24, 0.02, 0.005, -0.87, 1.12, 0.46, dark),
      slab(0.2, 0.2, 0.2, 0.03, 0.95, 1.05, 0.42, steel),
      pot(
        [
          [0.02, 1.26],
          [0.13, 1.28],
          [0.15, 1.32],
        ],
        steel,
        10,
        0.95,
        0.42,
      ),
    );
    g.push(awning(2.55, 1.35, 2.36, 1.94, 0, 0.58, [0.03, 0.2, 0.11], cream, 9));
    return join(g);
  },
  kiosk: () => {
    const g = [
      slab(1.95, 0.92, 0.95, 0.12, 0, 0, 0, [0.03, 0.12, 0.095]),
      slab(1.95, 1.4, 0.1, 0.04, 0, 0.92, 0.42, [0.03, 0.12, 0.095]),
      slab(2.2, 0.14, 1.25, 0.16, 0, 2.3, -0.04, [0.02, 0.075, 0.06]),
      slab(1.5, 0.2, 0.8, 0.14, 0, 2.44, 0, [0.03, 0.12, 0.095]),
      slab(2.02, 0.05, 0.42, 0.05, 0, 0.9, -0.42, wood),
    ];
    for (const x of [-0.9, 0.9]) g.push(slab(0.12, 1.4, 0.85, 0.04, x, 0.92, 0, [0.03, 0.12, 0.095]));
    // Racks of magazines, and piles of papers on the counter.
    const ink_ = [
      [0.5, 0.06, 0.05],
      [0.06, 0.16, 0.42],
      [0.6, 0.42, 0.04],
      [0.5, 0.48, 0.42],
      [0.08, 0.3, 0.16],
      [0.42, 0.1, 0.35],
    ];
    for (let r = 0; r < 3; r++)
      for (let k = 0; k < 7; k++) g.push(slab(0.19, 0.26, 0.02, 0.005, -0.72 + k * 0.24, 1.18 + r * 0.33, 0.33 - r * 0.02, ink_[(k * 3 + r * 2) % 6]));
    for (let k = 0; k < 4; k++) g.push(slab(0.32, 0.08 + (k % 3) * 0.04, 0.24, 0.01, -0.66 + k * 0.44, 0.95, -0.42, k % 2 ? cream : [0.5, 0.5, 0.48]));
    g.push(awning(2, 0.62, 2.28, 2.06, 0, -0.5, [0.5, 0.05, 0.03], cream, 8), slab(1.2, 0.2, 0.03, 0.01, 0, 2.45, -0.41, cream));
    return join(g);
  },
  table: () => {
    // A café table with two chairs and an umbrella.
    const g = [
      pot(
        [
          [0.24, 0],
          [0.22, 0.03],
          [0.03, 0.05],
          [0.03, 0.7],
          [0.42, 0.71],
          [0.43, 0.735],
          [0, 0.74],
        ],
        pale,
        16,
      ),
      rod([0, 0.7, 0], [0, 2.3, 0], 0.022, pale),
    ];
    for (let k = 0; k < 8; k++)
      g.push(ink(new THREE.ConeGeometry(1.1, 0.42, 1, 1, true, (k / 8) * Math.PI * 2, Math.PI / 4).translate(0, 2.22, 0), k % 2 ? cream : [0.45, 0.07, 0.04]));
    for (const q of [-1, 1]) {
      const x = q * 0.72;
      g.push(
        pot(
          [
            [0, 0.45],
            [0.19, 0.45],
            [0.19, 0.48],
            [0, 0.48],
          ],
          dark,
          12,
          x,
        ),
      );
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        g.push(rod([x + a * 0.17, 0, b * 0.17], [x + a * 0.13, 0.46, b * 0.13], 0.011, dark, 5));
      g.push(
        ink(new THREE.TorusGeometry(0.17, 0.013, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(x + q * 0.15, 0.72, 0), dark),
        rod([x + q * 0.15, 0.47, -0.17], [x + q * 0.15, 0.73, -0.17], 0.012, dark, 5),
        rod([x + q * 0.15, 0.47, 0.17], [x + q * 0.15, 0.73, 0.17], 0.012, dark, 5),
      );
    }
    g.push(
      pot(
        [
          [0.035, 0.74],
          [0.045, 0.81],
          [0.04, 0.81],
          [0.03, 0.76],
        ],
        cream,
        9,
        0.15,
        0.1,
      ),
      pot(
        [
          [0.035, 0.74],
          [0.045, 0.81],
          [0.04, 0.81],
          [0.03, 0.76],
        ],
        cream,
        9,
        -0.17,
        -0.08,
      ),
    );
    return join(g);
  },
  barrel: () => {
    const o = [0.6, 0.15, 0.015],
      w = [0.62, 0.61, 0.56];
    return join([
      pot(
        [
          [0.31, 0],
          [0.32, 0.05],
          [0.28, 0.07],
          [0.27, 0.24],
        ],
        o,
        14,
      ),
      pot(
        [
          [0.27, 0.24],
          [0.265, 0.38],
        ],
        w,
        14,
      ),
      pot(
        [
          [0.265, 0.38],
          [0.255, 0.54],
        ],
        o,
        14,
      ),
      pot(
        [
          [0.255, 0.54],
          [0.25, 0.68],
        ],
        w,
        14,
      ),
      pot(
        [
          [0.25, 0.68],
          [0.24, 0.84],
          [0.2, 0.88],
          [0, 0.9],
        ],
        o,
        14,
      ),
      rod([-0.1, 0.88, 0], [-0.1, 0.96, 0], 0.012, o, 5),
      rod([0.1, 0.88, 0], [0.1, 0.96, 0], 0.012, o, 5),
      rod([-0.1, 0.96, 0], [0.1, 0.96, 0], 0.014, o, 5),
    ]);
  },
  cone: () =>
    join([
      slab(0.4, 0.035, 0.4, 0.05, 0, 0, 0, dark),
      pot(
        [
          [0.15, 0.035],
          [0.115, 0.23],
        ],
        [0.62, 0.13, 0.015],
        12,
      ),
      pot(
        [
          [0.115, 0.23],
          [0.085, 0.4],
        ],
        [0.62, 0.61, 0.57],
        12,
      ),
      pot(
        [
          [0.085, 0.4],
          [0.03, 0.7],
          [0, 0.71],
        ],
        [0.62, 0.13, 0.015],
        12,
      ),
    ]),
});
