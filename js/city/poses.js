// More poses for the pedestrians, made from the ones they came with by turning arms and legs. Pure numbers.
// A pose is one matrix for each joint, three rows of four, exactly as in assets/people.bin.
const TAU = Math.PI * 2,
  IDLE = 36;
// Joints that move together, and the point each limb turns about (metres, feet at 0, facing +z, the person's own right at -x).
const LIMB = {
  hipR: [
    [8, 9, 10],
    [-0.1, 0.93, 0],
  ],
  kneeR: [
    [9, 10],
    [-0.11, 0.49, 0.01],
  ],
  hipL: [
    [16, 17, 18],
    [0.1, 0.93, 0],
  ],
  kneeL: [
    [17, 18],
    [0.11, 0.49, 0.01],
  ],
  armR: [
    [12, 13, 14],
    [-0.18, 1.47, 0.02],
  ],
  elbowR: [
    [13, 14],
    [-0.29, 1.14, 0],
  ],
  armL: [
    [20, 21, 22],
    [0.18, 1.47, 0.02],
  ],
  elbowL: [
    [21, 22],
    [0.29, 1.14, 0],
  ],
  head: [
    [5, 6, 7, 15],
    [0, 1.6, 0.06],
  ],
  chest: [
    [2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15, 19, 20, 21, 22],
    [0, 1.02, 0.04],
  ],
  all: [[...Array(23).keys()], [0, 0.95, 0]],
};
const AX = { x: 0, y: 1, z: 2 };
/** Turns one limb: every joint in it about its point, by an angle about x (forward), y or z. Points move along when a limb above has turned already. */
function turn(M, pts, name, axis, a) {
  const [joints] = LIMB[name],
    p = pts[name],
    c = Math.cos(a),
    s = Math.sin(a),
    i = (AX[axis] + 1) % 3,
    j = (AX[axis] + 2) % 3;
  const spin = v => {
    const u = v[i] - p[i],
      w = v[j] - p[j];
    v[i] = p[i] + u * c - w * s;
    v[j] = p[j] + u * s + w * c;
  };
  for (const q of joints)
    for (let k = 0; k < 4; k++) {
      const o = q * 12,
        v = [M[o + k], M[o + 4 + k], M[o + 8 + k]];
      if (k < 3) {
        const u = v[i],
          w = v[j];
        v[i] = u * c - w * s;
        v[j] = u * s + w * c;
      } else spin(v);
      M[o + k] = v[0];
      M[o + 4 + k] = v[1];
      M[o + 8 + k] = v[2];
    }
  for (const other in pts) if (other !== name && LIMB[other][0].every(q => joints.includes(q))) spin(pts[other]);
}
const lift = (M, dx, dy, dz) => {
  for (let o = 0; o < M.length; o += 12) {
    M[o + 3] += dx;
    M[o + 7] += dy;
    M[o + 11] += dz;
  }
};
/** name: how many frames, and what is done to an idle frame at time t from 0 to 1. */
export const POSES = {
  sit: [
    8,
    (T, t) => {
      T('hipR', 'x', -1.45);
      T('hipL', 'x', -1.45);
      T('kneeR', 'x', 1.4);
      T('kneeL', 'x', 1.4 + 0.1 * Math.sin(t * TAU));
      T('armR', 'x', -0.55);
      T('armL', 'x', -0.55);
      T('elbowR', 'x', -0.5);
      T('elbowL', 'x', -0.5);
      T('head', 'x', 0.08 * Math.sin(t * TAU));
      return [0, -0.44, 0];
    },
  ],
  call: [
    8,
    (T, t) => {
      T('armR', 'x', -0.75);
      T('armR', 'z', -0.1);
      T('elbowR', 'x', -2.05);
      T('elbowR', 'y', 0.55);
      T('head', 'z', 0.1);
      T('head', 'x', 0.06 * Math.sin(t * TAU));
      return [0, 0, 0];
    },
  ],
  fist: [
    8,
    (T, t) => {
      T('armR', 'x', -2.5 + 0.3 * Math.sin(t * TAU));
      T('elbowR', 'x', -0.9 + 0.5 * Math.sin(t * TAU + 0.6));
      T('chest', 'x', 0.1);
      return [0, 0, 0];
    },
  ],
  flail: [
    8,
    (T, t) => {
      const s = Math.sin(t * TAU),
        c = Math.cos(t * TAU);
      T('hipR', 'x', -0.5 + s * 1.1);
      T('hipL', 'x', -0.5 - s * 1.1);
      T('hipR', 'z', -0.35);
      T('hipL', 'z', 0.35);
      T('kneeR', 'x', 0.8 + c * 0.6);
      T('kneeL', 'x', 0.8 - c * 0.6);
      T('armR', 'z', -1.5 - c * 0.7);
      T('armL', 'z', 1.5 - c * 0.7);
      T('armR', 'x', s * 0.9);
      T('armL', 'x', -s * 0.9);
      T('elbowR', 'x', -0.6 - s * 0.5);
      T('elbowL', 'x', -0.6 + s * 0.5);
      return [0, 0, 0];
    },
  ],
  dance: [
    16,
    (T, t) => {
      const s = Math.sin(t * TAU),
        d = Math.sin(t * TAU * 2),
        k = 0.28 + 0.2 * Math.abs(d);
      T('hipR', 'x', -k);
      T('hipL', 'x', -k);
      T('kneeR', 'x', k * 1.9);
      T('kneeL', 'x', k * 1.9);
      T('chest', 'z', s * 0.22);
      T('chest', 'y', s * 0.3);
      T('armR', 'z', -2.1 + s * 0.6);
      T('armL', 'z', 2.1 + s * 0.6);
      T('elbowR', 'z', -0.6 * s - 0.5);
      T('elbowL', 'z', -0.6 * s + 0.5);
      T('head', 'z', -s * 0.18);
      return [s * 0.07, -0.1 * k * 2, 0];
    },
  ],
};
/** raw: matrices of all frames, one after the other, in metres. Gives them back with the new poses behind, and where each one starts: { data, clips: { sit: [from, count] } }. */
export function morePoses(raw, joints, frames) {
  const size = joints * 12,
    extra = Object.values(POSES).reduce((a, [n]) => a + n, 0),
    data = new Float32Array((frames + extra) * size),
    clips = {};
  data.set(raw.subarray(0, frames * size));
  let at = frames;
  for (const [name, [n, shape]] of Object.entries(POSES)) {
    clips[name] = [at, n];
    for (let i = 0; i < n; i++) {
      const from = (IDLE + Math.floor((i / n) * 28)) * size,
        M = Float32Array.from(raw.subarray(from, from + size)),
        pts = Object.fromEntries(Object.entries(LIMB).map(([k, [, p]]) => [k, [...p]]));
      lift(M, ...shape((l, a, by) => turn(M, pts, l, a, by), i / n));
      data.set(M, at++ * size);
    }
  }
  return { data, clips, frames: frames + extra };
}
/** A much coarser list of triangles for somebody far away: points that share a small box become one. */
export function thin(index, pos, scale, cell) {
  const first = new Map(),
    to = new Map(),
    key = i => {
      let q = to.get(i);
      if (q === undefined) {
        const k = [0, 1, 2].map(e => Math.round(((pos[i * 3 + e] / 32767) * scale) / (e === 1 ? cell * 1.5 : cell))).join();
        q = first.get(k);
        if (q === undefined) first.set(k, (q = i));
        to.set(i, q);
      }
      return q;
    },
    out = [],
    seen = new Set();
  for (let i = 0; i < index.length; i += 3) {
    const a = key(index[i]),
      b = key(index[i + 1]),
      c = key(index[i + 2]);
    if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((x, y) => x - y).join();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a, b, c);
  }
  return Uint16Array.from(out);
}
