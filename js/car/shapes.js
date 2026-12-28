// Shapes for the cabin and the fittings: soft boxes, lofts, pillows, seams, gathered into one mesh per material.
import * as THREE from 'three';
const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A surface from a function of two shares, nu by nv pieces. */
export function sheet(nu, nv, f, { flip = false } = {}) {
  const p = [],
    i = [],
    uv = [];
  for (let b = 0; b <= nv; b++)
    for (let a = 0; a <= nu; a++) {
      p.push(...f(a / nu, b / nv));
      uv.push(a / nu, b / nv);
    }
  for (let b = 0; b < nv; b++)
    for (let a = 0; a < nu; a++) {
      const k = b * (nu + 1) + a,
        l = k + nu + 1;
      flip ? i.push(k, l, k + 1, k + 1, l, l + 1) : i.push(k, k + 1, l, k + 1, l + 1, l);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(i);
  g.computeVertexNormals();
  return g;
}
/** A box with round edges. n: pieces along each round. */
export function rbox(w, h, d, r = 0.006, n = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const s = n * 2 + 1,
    g = new THREE.BoxGeometry(1, 1, 1, s, s, s),
    P = g.getAttribute('position'),
    N = g.getAttribute('normal'),
    q = V(),
    half = [w / 2 - r, h / 2 - r, d / 2 - r];
  // The middle piece of every side is the flat part; the outer ones carry the round.
  const at = (v, H) => {
    const k = Math.round((v + 0.5) * s),
      t = k <= n ? k / n - 1 : (k - n - 1) / n;
    return k <= n ? [-H, t] : [H, t];
  };
  for (let i = 0; i < P.count; i++) {
    const c = [P.getX(i), P.getY(i), P.getZ(i)].map((v, k) => at(v, half[k]));
    q.set(...c.map(([, t]) => Math.tan((t * Math.PI) / 4))).normalize();
    P.setXYZ(i, c[0][0] + q.x * r, c[1][0] + q.y * r, c[2][0] + q.z * r);
    N.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}
/** A soft closed shape: 2 is an egg, high values are nearly a box. push(x, y, z) moves the skin outward, metres. */
export function pillow(w, h, d, { e = 4.5, nu = 40, nv = 24, push } = {}) {
  const c = (a, k) => Math.sign(a) * Math.abs(a) ** k,
    k = 2 / e,
    g = sheet(
      nu,
      nv,
      (a, b) => {
        const th = a * Math.PI * 2,
          ph = (b - 0.5) * Math.PI,
          x = c(Math.cos(ph), k) * c(Math.cos(th), k),
          z = c(Math.cos(ph), k) * c(Math.sin(th), k),
          y = c(Math.sin(ph), k),
          o = push ? push(x, y, z) : 0,
          l = Math.hypot(x, y, z) || 1;
        return [(x * w) / 2 + (x / l) * o, (y * h) / 2 + (y / l) * o, (z * d) / 2 + (z / l) * o];
      },
      { flip: true },
    );
  // Where the skin meets itself both sides share one direction.
  const N = g.getAttribute('normal');
  for (let b = 0; b <= nv; b++) {
    const i = b * (nu + 1),
      j = i + nu,
      n = V(N.getX(i) + N.getX(j), N.getY(i) + N.getY(j), N.getZ(i) + N.getZ(j)).normalize();
    N.setXYZ(i, n.x, n.y, n.z);
    N.setXYZ(j, n.x, n.y, n.z);
  }
  return g;
}
/** A round body from its outline: [radius, height] pairs, standing along z. */
export const lathe = (pts, n = 40) =>
  new THREE.LatheGeometry(
    pts.map(([r, h]) => new THREE.Vector2(Math.max(r, 1e-5), h)),
    n,
  ).rotateX(Math.PI / 2);
/** A tube through points, optionally closed. */
export function tube(pts, r, { n = 24, sides = 10, closed = false } = {}) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      pts.map(p => V(...p)),
      closed,
      'centripetal',
    ),
    n,
    r,
    sides,
    closed,
  );
}
/** Points along a bent line whose corners are rounded: [a, b, radius] each. */
export function rounded(pts, n = 5) {
  const out = [[pts[0][0], pts[0][1]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1],
      [x, y, r = 0.01] = pts[i],
      [qx, qy] = pts[i + 1],
      a = Math.hypot(px - x, py - y) || 1,
      b = Math.hypot(qx - x, qy - y) || 1,
      k = Math.min(r, a * 0.49, b * 0.49),
      A = [x + ((px - x) / a) * k, y + ((py - y) / a) * k],
      B = [x + ((qx - x) / b) * k, y + ((qy - y) / b) * k];
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        u = 1 - t;
      out.push([u * u * A[0] + 2 * u * t * x + t * t * B[0], u * u * A[1] + 2 * u * t * y + t * t * B[1]]);
    }
  }
  out.push([pts.at(-1)[0], pts.at(-1)[1]]);
  return out;
}
/** A flat plate with round corners, facing +z. uv runs over the plate. */
export function plate(w, h, r, n = 8) {
  const s = new THREE.Shape(),
    x = w / 2,
    y = h / 2;
  r = Math.min(r, x, y);
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ShapeGeometry(s, n),
    P = g.getAttribute('position'),
    U = g.getAttribute('uv');
  for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h + 0.5);
  return g;
}

/** Gathers parts by material. Parts without a picture get their grain from where they are. */
export class Kit {
  constructor() {
    this.by = {};
  }
  /** o: at, turn (Euler), scale, m (Matrix4 applied last), color, uv 'own' to keep the shape's own, ao (x, y, z) → 0..1 */
  add(name, g, o = {}) {
    const M = new THREE.Matrix4().compose(
      V(...(o.at || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.turn || [0, 0, 0]), 'YXZ')),
      V(...(o.scale || [1, 1, 1])),
    );
    if (o.m) M.premultiply(o.m);
    const N3 = new THREE.Matrix3().getNormalMatrix(M),
      B = this.by[name] || (this.by[name] = { p: [], n: [], uv: [], c: [], i: [] }),
      P = g.getAttribute('position'),
      N = g.getAttribute('normal'),
      U = g.getAttribute('uv'),
      base = B.p.length / 3,
      v = V(),
      n = V(),
      col = o.color || [1, 1, 1],
      mirrored = M.determinant() < 0;
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(M);
      n.fromBufferAttribute(N, k).applyMatrix3(N3).normalize();
      B.p.push(v.x, v.y, v.z);
      B.n.push(n.x, n.y, n.z);
      const a = this.ao ? this.ao(v, n) : 1;
      B.c.push(col[0] * a, col[1] * a, col[2] * a);
      if (o.uv === 'own' && U) B.uv.push(U.getX(k), U.getY(k));
      else if (o.uv) B.uv.push(...o.uv(v, U ? U.getX(k) : 0, U ? U.getY(k) : 0));
      else {
        const x = Math.abs(n.x),
          y = Math.abs(n.y),
          z = Math.abs(n.z);
        x > y && x > z ? B.uv.push(v.z * 8, v.y * 8) : y > z ? B.uv.push(v.x * 8, v.z * 8) : B.uv.push(v.x * 8, v.y * 8);
      }
    }
    const I = g.index ? g.index.array : [...Array(P.count).keys()];
    for (let k = 0; k < I.length; k += 3)
      mirrored ? B.i.push(base + I[k], base + I[k + 2], base + I[k + 1]) : B.i.push(base + I[k], base + I[k + 1], base + I[k + 2]);
    g.dispose();
    return this;
  }
  /** A row of stitches along points. */
  seam(name, pts, color, { gap = 0.0095, long = 0.0058, r = 0.00085 } = {}) {
    let left = 0;
    const a = V(),
      b = V(),
      d = V(),
      q = new THREE.Quaternion(),
      up = V(0, 1, 0);
    for (let i = 0; i < pts.length - 1; i++) {
      a.set(...pts[i]);
      b.set(...pts[i + 1]);
      const len = a.distanceTo(b);
      d.copy(b).sub(a).normalize();
      q.setFromUnitVectors(up, d);
      let s = left;
      for (; s < len; s += gap) {
        const c = a.clone().addScaledVector(d, s);
        this.add(name, new THREE.CylinderGeometry(r, r, long, 4, 1, true), { m: new THREE.Matrix4().compose(c, q, V(1, 1, 1)), color });
      }
      left = s - len;
    }
    return this;
  }
  meshes(mats) {
    return Object.entries(this.by).map(([k, B]) => {
      const g = new THREE.BufferGeometry();
      for (const [n, a, s] of [
        ['position', B.p, 3],
        ['normal', B.n, 3],
        ['uv', B.uv, 2],
        ['color', B.c, 3],
      ])
        g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      g.setIndex(B.i);
      const m = new THREE.Mesh(g, mats[k]);
      m.name = k;
      m.castShadow = m.receiveShadow = true;
      return m;
    });
  }
}

const plain = new WeakMap();
/** Every point as x, y, z in a row. Model files may keep them mixed with other numbers. */
export function points(g) {
  const A = g.getAttribute('position');
  let P = plain.get(A);
  if (!P) {
    P = new Float32Array(A.count * 3);
    for (let i = 0; i < A.count; i++) {
      P[i * 3] = A.getX(i);
      P[i * 3 + 1] = A.getY(i);
      P[i * 3 + 2] = A.getZ(i);
    }
    plain.set(A, P);
  }
  return P;
}
const islands = new WeakMap();
/** For every point, the box round the loose part it belongs to: x, y, z from and to. */
export function partsOf(g) {
  const A = g.getAttribute('position'),
    done = islands.get(A);
  if (done) return done;
  const P = points(g),
    I = g.index.array,
    n = A.count,
    up = Int32Array.from({ length: n }, (_, i) => i),
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    same = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`,
      j = same.get(k);
    if (j === undefined) same.set(k, i);
    else up[find(i)] = find(j);
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = find(I[t]);
    up[find(I[t + 1])] = a;
    up[find(I[t + 2])] = find(a);
  }
  const box = new Map(),
    out = Array(n);
  for (let i = 0; i < n; i++) {
    const r = find(i),
      b = box.get(r) || box.set(r, [9, 9, 9, -9, -9, -9]).get(r);
    for (let k = 0; k < 3; k++) {
      b[k] = Math.min(b[k], P[i * 3 + k]);
      b[k + 3] = Math.max(b[k + 3], P[i * 3 + k]);
    }
    out[i] = b;
  }
  islands.set(A, out);
  return out;
}
/** Skin of a car seen from inside, looking to one side: how far out it is, on a grid of z and y. Infinity where there is a hole. */
export function sideSkin(meshes, side, { z0, z1, y0, y1, nz = 48, ny = 32, from = 0.4, far = false }) {
  const D = new Float32Array(nz * ny).fill(far ? -Infinity : Infinity),
    dz = (z1 - z0) / nz,
    dy = (y1 - y0) / ny;
  for (const q of meshes) {
    const P = points(q.geometry),
      I = q.geometry.index.array;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3,
        b = I[t + 1] * 3,
        c = I[t + 2] * 3,
        ax = P[a] * side,
        bx = P[b] * side,
        cx = P[c] * side;
      if (Math.min(ax, bx, cx) < from) continue;
      const az = (P[a + 2] - z0) / dz,
        bz = (P[b + 2] - z0) / dz,
        cz = (P[c + 2] - z0) / dz,
        ay = (P[a + 1] - y0) / dy,
        by = (P[b + 1] - y0) / dy,
        cy = (P[c + 1] - y0) / dy,
        det = (bz - az) * (cy - ay) - (cz - az) * (by - ay);
      if (Math.abs(det) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil(Math.min(az, bz, cz) - 0.5)),
        i1 = Math.min(nz - 1, Math.floor(Math.max(az, bz, cz) - 0.5)),
        j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
        j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = i + 0.5 - az,
            y = j + 0.5 - ay,
            u = (x * (cy - ay) - (cz - az) * y) / det,
            v = ((bz - az) * y - x * (by - ay)) / det;
          if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
          const X = ax + (bx - ax) * u + (cx - ax) * v,
            k = j * nz + i;
          if (far ? X > D[k] : X < D[k]) D[k] = X;
        }
    }
  }
  return { D, nz, ny, z0, y0, dz, dy };
}
/** The door from that skin: x(z, y) of a smooth card just inside it, and belt(z), its upper edge. */
export function doorOf(S, fallback, high) {
  const { D, nz, ny, z0, y0, dz, dy } = S,
    tops = [];
  for (let i = 0; i < nz; i++) {
    let j = 0;
    while (j < ny && !Number.isFinite(D[j * nz + i])) j++;
    if (j > ny * 0.4) continue;
    let gap = 0,
      last = j;
    for (; j < ny; j++) {
      if (!Number.isFinite(D[j * nz + i])) {
        if (++gap > 1) break;
      } else {
        gap = 0;
        last = j;
      }
    }
    const y = y0 + (last + 1) * dy;
    if (y < high + 0.12 && y > high - 0.3) tops.push([z0 + (i + 0.5) * dz, y]);
  }
  tops.sort((a, b) => a[1] - b[1]);
  const mid = tops.length > 6 ? tops[Math.floor(tops.length * 0.4)][1] : high,
    near = tops.filter(t => Math.abs(t[1] - mid) < 0.05);
  let bz = 0;
  if (near.length > 6) {
    const mz = near.reduce((s, t) => s + t[0], 0) / near.length,
      my = near.reduce((s, t) => s + t[1], 0) / near.length;
    bz = clamp(near.reduce((s, t) => s + (t[0] - mz) * (t[1] - my), 0) / (near.reduce((s, t) => s + (t[0] - mz) ** 2, 0) || 1), -0.12, 0.12);
  }
  const zm = z0 + (nz * dz) / 2,
    belt = z => mid + bz * (z - zm);
  // A gently curved wall: x = a + b z + c z² + d y + e y², fitted twice; handles and pockets that stick out are left behind.
  const pts = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nz; i++) {
      const x = D[j * nz + i],
        z = z0 + (i + 0.5) * dz,
        y = y0 + (j + 0.5) * dy;
      if (Number.isFinite(x) && y < belt(z) - 0.02) pts.push([1, z - zm, (z - zm) ** 2, y - mid, (y - mid) ** 2, x]);
    }
  let co = [fallback, 0, 0, 0, 0];
  if (pts.length > 60) {
    let use = pts;
    for (let pass = 0; pass < 3; pass++) {
      const r = solve(use);
      if (!r) break;
      co = r;
      const err = p => p[5] - p.slice(0, 5).reduce((s, v, k) => s + v * r[k], 0),
        e = use.map(err).sort((a, b) => a - b),
        lo = e[Math.floor(e.length * 0.15)],
        hi = e[Math.floor(e.length * 0.9)];
      use = pts.filter(p => {
        const v = err(p);
        return v >= lo - 0.004 && v <= hi + 0.004;
      });
      if (use.length < 40) break;
    }
  }
  const wall = (z, y) => {
    const Z = clamp(z - zm, (-nz * dz) / 2, (nz * dz) / 2),
      Y = clamp(y - mid, -0.5, 0.05);
    return co[0] + co[1] * Z + co[2] * Z * Z + co[3] * Y + co[4] * Y * Y;
  };
  return { x: (z, y) => clamp(wall(z, y), fallback - 0.15, fallback + 0.2) - 0.014, belt };
}
function solve(P) {
  const n = 5,
    A = [...Array(n)].map(() => Array(n + 1).fill(0));
  for (const p of P)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] += p[i] * p[j];
      A[i][n] += p[i] * p[5];
    }
  for (let i = 0; i < n; i++) A[i][i] += 1e-4 * P.length * (i ? 0.01 : 0);
  for (let i = 0; i < n; i++) {
    let q = i;
    for (let j = i; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[q][i])) q = j;
    [A[i], A[q]] = [A[q], A[i]];
    if (Math.abs(A[i][i]) < 1e-12) return null;
    for (let j = 0; j < n; j++)
      if (j !== i) {
        const f = A[j][i] / A[i][i];
        for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k];
      }
  }
  return A.map((r, i) => r[n] / r[i]);
}

/** Outline of a windscreen laid flat: a picture whose brightness is the distance to the edge (black 4 cm outside, white 16 cm inside), and top(u). */
export function outline(ws, gl, W = 160, H = 80) {
  const P = ws.geometry.getAttribute('position'),
    I = ws.geometry.index.array,
    u = i => P.getX(i),
    v = i => (P.getY(i) - gl.y0) * gl.sl;
  let a = 9,
    b = -9,
    c = 9,
    d = -9;
  for (const i of new Set(I)) {
    if (P.getY(i) > gl.y1 + 0.002) continue;
    a = Math.min(a, u(i));
    b = Math.max(b, u(i));
    c = Math.min(c, v(i));
    d = Math.max(d, v(i));
  }
  const m = 0.02;
  a -= m;
  b += m;
  c -= m;
  d += m;
  const w = b - a,
    h = d - c,
    on = new Uint8Array(W * H);
  for (let t = 0; t < I.length; t += 3) {
    const [x0, x1, x2] = [0, 1, 2].map(k => ((u(I[t + k]) - a) / w) * W - 0.5),
      [y0, y1, y2] = [0, 1, 2].map(k => ((v(I[t + k]) - c) / h) * H - 0.5),
      det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(det) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.max(y0, y1, y2)); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.max(x0, x1, x2)); x++) {
        const s = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / det,
          r = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / det;
        if (s >= -1e-3 && r >= -1e-3 && s + r <= 1.001) on[y * W + x] = 1;
      }
  }
  // The edge itself: sides that belong to one triangle only. Distances to them are exact, so the picture can be small.
  const px = w / W,
    py = h / H,
    seen = new Map(),
    key = i => `${Math.round(P.getX(i) * 1000)},${Math.round(P.getY(i) * 1000)},${Math.round(P.getZ(i) * 1000)}`;
  for (let t = 0; t < I.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const p = I[t + k],
        q = I[t + ((k + 1) % 3)],
        A = key(p),
        B = key(q);
      if (A === B) continue;
      const id = A < B ? A + '|' + B : B + '|' + A,
        e = seen.get(id);
      if (e) e.n++;
      else seen.set(id, { n: 1, s: [u(p), v(p), u(q), v(q)] });
    }
  const rim = [...seen.values()].filter(e => e.n === 1).map(e => e.s),
    D = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const X = a + (x + 0.5) * px,
        Y = c + (y + 0.5) * py;
      let q = 9;
      for (const [x0, y0, x1, y1] of rim) {
        const dx = x1 - x0,
          dy = y1 - y0,
          k = clamp(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy || 1)),
          e = (x0 + dx * k - X) ** 2 + (y0 + dy * k - Y) ** 2;
        if (e < q) q = e;
      }
      q = Math.sqrt(q) * (on[y * W + x] ? 1 : -1);
      D.fill(clamp(Math.round(((q + 0.04) / 0.2) * 255), 0, 255), (y * W + x) * 4, (y * W + x) * 4 + 4);
    }
  const t = new THREE.DataTexture(D, W, H);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  const tops = [...Array(W)].map((_, x) => {
    let y = H - 1;
    while (y >= 0 && !on[y * W + x]) y--;
    return y < 0 ? 0 : c + (y + 1) * py;
  });
  const top = q => {
      const k = (q - a) / px - 0.5,
        i = clamp(Math.floor(k), 0, W - 2);
      return lerp(tops[i], tops[i + 1], clamp(k - i));
    },
    sides = tops.map((v, i) => [a + (i + 0.5) * px, v]).filter(([, v]) => v > 0.03);
  return { t, box: [a, c, 1 / w, 1 / h], top, w: 2 * Math.min(-sides[0][0], sides.at(-1)[0]), h: Math.max(...tops) };
}
