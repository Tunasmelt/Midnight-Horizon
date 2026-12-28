// The picture of bicycles, dogs and their leads, and how somebody sits on a saddle.
import * as THREE from 'three';
import { bend, depthMat } from '../core.js';
/** Saddle, pedals and handlebar of a bicycle, seen from the side: metres in front of its middle, metres up. */
const SEAT = [-0.24, 0.94],
  CRANK = [-0.02, 0.29],
  ARM = 0.165;
export const TURNS = 16;

/** Sixteen frames of somebody riding, made from how the joints hang when nobody moves. person: from assets/cast/people.json. Gives quaternions and the hips, as in the file. */
export function riding(person, up) {
  const { rest, offs, hip } = person,
    V = (x, y, z) => new THREE.Vector3(x, y, z),
    Q = r => new THREE.Quaternion(r[3], r[4], r[5], r[6]),
    X = V(1, 0, 0),
    q = [],
    hips = [],
    k = hip / (person.sex === 'f' ? 0.917 : 0.893),
    kid = j => up.findIndex(u => u === j),
    aim = (j, dir) => {
      const own = V(...offs[kid(j)])
        .applyQuaternion(Q(rest[j]))
        .normalize();
      return new THREE.Quaternion().setFromUnitVectors(own, dir.clone().normalize()).multiply(Q(rest[j]));
    },
    tip = (j, a) => new THREE.Quaternion().setFromAxisAngle(X, a).multiply(Q(rest[j]));
  for (let f = 0; f < TURNS; f++) {
    const a = (f / TURNS) * Math.PI * 2,
      out = Array(up.length);
    out[0] = tip(0, 0.3);
    for (const [j, t] of [
      [1, 0.42],
      [2, 0.52],
      [3, 0.56],
      [4, 0.22],
      [5, 0.12],
    ])
      out[j] = tip(j, t);
    const root = V(0, SEAT[1] + 0.02, SEAT[0]);
    for (const [first, side] of [
      [14, 1],
      [18, -1],
    ]) {
      const w = a + (side > 0 ? 0 : Math.PI),
        at = root.clone().add(V(...offs[first]).applyQuaternion(out[0])),
        foot = V(side * 0.1, CRANK[1] - Math.cos(w) * ARM + 0.11, CRANK[0] + Math.sin(w) * ARM - 0.05),
        l1 = Math.hypot(...offs[first + 1]),
        l2 = Math.hypot(...offs[first + 2]),
        way = foot.clone().sub(at),
        d = Math.min(way.length(), (l1 + l2) * 0.995),
        n = way.normalize(),
        bow = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))),
        // The knee goes forward.
        knee = n.clone().applyAxisAngle(X, -bow),
        shin = n.clone().multiplyScalar(d).sub(knee.clone().multiplyScalar(l1));
      out[first] = aim(first, knee);
      out[first + 1] = aim(first + 1, shin);
      out[first + 2] = tip(first + 2, 0.12 * Math.sin(w));
      out[first + 3] = tip(first + 3, 0.12 * Math.sin(w));
    }
    for (const [first, side] of [
      [6, 1],
      [10, -1],
    ]) {
      out[first] = tip(first, 0.5);
      out[first + 1] = aim(first + 1, V(side * 0.22, -0.72, 0.66));
      out[first + 2] = aim(first + 2, V(-side * 0.04, -0.34, 0.94));
      out[first + 3] = out[first + 2]
        .clone()
        .multiply(Q(rest[first + 2]).invert())
        .multiply(Q(rest[first + 3]));
    }
    for (const r of out) q.push(...[r.x, r.y, r.z, r.w].map(v => Math.round(v * 32767)));
    hips.push(...[root.x, root.y, root.z].map(v => Math.round((v / 2.2 / k) * 32767)));
  }
  return { q, hips };
}

const merge = list => {
  const P = [],
    N = [],
    C = [];
  for (const [g, c] of list) {
    const q = g.index ? g.toNonIndexed() : g,
      n = q.getAttribute('position').count;
    P.push(...q.getAttribute('position').array);
    N.push(...q.getAttribute('normal').array);
    for (let i = 0; i < n; i++) C.push(...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
};
const tube = (a, b, r, r2 = r, n = 8) => {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b),
    g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  return g.translate(...A.lerp(B, 0.5).toArray());
};
/** A smooth lump. */
const lump = (x, y, z, w, h, d, tilt = 0) => new THREE.SphereGeometry(1, 9, 7).scale(w, h, d).rotateX(tilt).translate(x, y, z);

const WHITE = [1, 1, 1],
  BLACK = [0.03, 0.03, 0.033],
  STEEL = [0.45, 0.46, 0.48];
export class Beasts {
  constructor(group, most = 40) {
    this.group = group;
    this.most = most;
    // White parts take the colour of each one, the others keep their own.
    const mat = key =>
        bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), 'ANCHOR', {
          key,
        }),
      make = (g, n, key = 'beast') => {
        const m = new THREE.InstancedMesh(g, this.mat || (this.mat = mat(key)), n);
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
        m.customDepthMaterial = this.deep || (this.deep = depthMat('ANCHOR'));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        m.count = 0;
        group.add(m);
        return m;
      };
    // Forward is +z here, as with people. The frame, bar, saddle and forks.
    const back = [0, 0.34, -0.54],
      front = [0, 0.34, 0.54],
      head = [0, 0.82, 0.37],
      seat = [0, SEAT[1] - 0.05, SEAT[0]],
      low = [0, CRANK[1], CRANK[0]];
    const kit = [];
    for (const [a, b, r] of [
      [low, [0, 0.72, 0.4], 0.02],
      [low, seat, 0.017],
      [[0, 0.8, -0.2], [0, 0.8, 0.37], 0.016],
      [[0, 0.8, -0.2], back, 0.011],
      [low, back, 0.011],
      [[0, 0.93, 0.33], [0, 0.7, 0.41], 0.02],
      [[0, 0.7, 0.41], front, 0.014],
    ])
      kit.push([tube(a, b, r), WHITE]);
    kit.push(
      [tube(head, [0, 1.02, 0.31], 0.012), STEEL],
      [tube([-0.25, 1.03, 0.3], [0.25, 1.03, 0.3], 0.012), STEEL],
      [tube([-0.28, 1.03, 0.3], [-0.17, 1.03, 0.3], 0.018), BLACK],
      [tube([0.17, 1.03, 0.3], [0.28, 1.03, 0.3], 0.018), BLACK],
      [lump(0, SEAT[1] - 0.02, SEAT[0] - 0.02, 0.075, 0.03, 0.13), BLACK],
      [new THREE.TorusGeometry(0.085, 0.012, 4, 12).rotateY(Math.PI / 2).translate(0.04, CRANK[1], CRANK[0]), STEEL],
      [lump(0, 0.9, 0.44, 0.03, 0.03, 0.035), [0.9, 0.9, 0.8]],
      [lump(0, 0.74, -0.3, 0.02, 0.025, 0.02), [0.6, 0.02, 0.02]],
    );
    const ring = [
      [new THREE.TorusGeometry(0.325, 0.019, 5, 20).rotateY(Math.PI / 2), BLACK],
      [new THREE.TorusGeometry(0.3, 0.009, 3, 20).rotateY(Math.PI / 2), STEEL],
    ];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI;
      ring.push([tube([0, Math.cos(a) * 0.3, Math.sin(a) * 0.3], [0, -Math.cos(a) * 0.3, -Math.sin(a) * 0.3], 0.0025, 0.0025, 3), STEEL]);
    }
    this.frames = make(merge(kit), most);
    this.wheels = make(merge(ring), most * 2);
    this.cranks = make(
      merge([
        [tube([0.06, 0, 0], [0.06, -ARM, 0], 0.009), STEEL],
        [tube([-0.06, 0, 0], [-0.06, ARM, 0], 0.009), STEEL],
        [new THREE.BoxGeometry(0.09, 0.02, 0.06).translate(0.11, -ARM, 0), BLACK],
        [new THREE.BoxGeometry(0.09, 0.02, 0.06).translate(-0.11, ARM, 0), BLACK],
      ]),
      most,
    );
    // A dog of middle size: chest, loin, neck, head with a muzzle, ears; tail and legs move by themselves.
    const D = [
      [lump(0, 0.47, 0.13, 0.115, 0.145, 0.19), WHITE],
      [lump(0, 0.49, -0.1, 0.095, 0.115, 0.2), WHITE],
      [lump(0, 0.48, -0.25, 0.1, 0.12, 0.12), WHITE],
      [lump(0, 0.42, 0.22, 0.07, 0.09, 0.08), [1.35, 1.3, 1.2]],
      [tube([0, 0.53, 0.2], [0, 0.72, 0.35], 0.085, 0.062, 12), WHITE],
      [tube([0, 0.6, 0.255], [0, 0.635, 0.285], 0.085, 0.08, 12), [0.55, 0.03, 0.03]],
      [lump(0, 0.75, 0.39, 0.075, 0.072, 0.095), WHITE],
      [lump(0, 0.725, 0.5, 0.042, 0.038, 0.08), [1.25, 1.2, 1.1]],
      [lump(0, 0.74, 0.575, 0.018, 0.015, 0.015), BLACK],
      ...[-1, 1].flatMap(q => [
        [lump(q * 0.075, 0.72, 0.37, 0.018, 0.075, 0.045, 0.2), [0.5, 0.45, 0.4]],
        [lump(q * 0.043, 0.775, 0.462, 0.012, 0.012, 0.01), BLACK],
      ]),
    ];
    this.dogs = make(merge(D), most);
    this.legs = make(
      merge([
        [tube([0, 0, 0], [0, -0.2, -0.015], 0.045, 0.03, 8).translate(0, 0, 0), WHITE],
        [tube([0, -0.2, -0.015], [0, -0.38, 0.01], 0.026, 0.021, 8), WHITE],
        [lump(0, -0.395, 0.03, 0.028, 0.02, 0.045), [1.2, 1.15, 1.05]],
      ]),
      most * 4,
    );
    this.tails = make(
      merge([
        [tube([0, 0, 0], [0, 0.13, -0.17], 0.026, 0.018, 8), WHITE],
        [tube([0, 0.13, -0.17], [0, 0.27, -0.2], 0.018, 0.008, 8), [1.2, 1.15, 1.05]],
      ]),
      most,
    );
    this.leads = make(merge([[new THREE.BoxGeometry(0.012, 0.012, 1), [0.25, 0.02, 0.02]]]), most);
    // Too thin for a shadow worth drawing.
    this.cranks.castShadow = this.tails.castShadow = this.leads.castShadow = false;
    this.M = new THREE.Matrix4();
    this.T = new THREE.Matrix4();
    this.B = new THREE.Matrix4();
    this.E = new THREE.Euler();
    this.Q = new THREE.Quaternion();
    this.P = new THREE.Vector3();
    this.S = new THREE.Vector3();
  }
  /** riders and down: from js/city/riders.js; people: those who may have a dog. */
  draw(riders, down, people, s0, eye) {
    const { M, T, B, E, Q, P, S, most } = this,
      n = { frames: 0, wheels: 0, cranks: 0, dogs: 0, legs: 0, tails: 0, leads: 0 },
      put = (k, X, c) => {
        const m = this[k];
        if (n[k] >= m.instanceMatrix.count) return;
        m.setMatrixAt(n[k], X);
        m.instanceColor.setXYZ(n[k]++, ...(c || WHITE));
      },
      far = (x, s) => Math.hypot(x - eye.x, -(s - s0) - eye.z);
    const bike = (q, roll, over, turn) => {
      const k = q.tall || 1;
      M.compose(P.set(q.x, (q.y || 0) + 0.02, -(q.s - s0)), Q.setFromEuler(E.set(-(q.tip || 0), Math.PI - q.yaw, over, 'YXZ')), S.setScalar(k));
      put('frames', M, q.col);
      for (const z of [-0.54, 0.54])
        put(
          'wheels',
          T.makeRotationX(roll / 0.34)
            .setPosition(0, 0.34, z)
            .premultiply(M),
        );
      put('cranks', T.makeRotationX(turn).setPosition(0, CRANK[1], CRANK[0]).premultiply(M));
    };
    for (const c of riders) if (n.frames < most && far(c.x, c.s) < 110) bike(c, c.roll, c.lean, -c.step * Math.PI * 2);
    for (const b of down) if (n.frames < most) bike(b, b.t, b.over, 0.4);
    for (const p of people) {
      const d = p.dog;
      if (!d || n.dogs >= most || far(d.x, d.s) > 75) continue;
      const w = d.step * Math.PI * 2,
        run = Math.min(1, d.v / 1.2) * (d.v > 4 ? 0.95 : 0.55),
        sit = d.sit;
      Q.setFromEuler(E.set(-sit * 0.62, Math.PI - d.yaw, 0, 'YXZ'));
      M.compose(P.set(d.x, d.y + 0.02 + Math.abs(Math.sin(w)) * 0.025 * run - sit * 0.055, -(d.s - s0)), Q, S.setScalar(d.big));
      put('dogs', M, d.col);
      for (const [x, z, o, hind] of [
        [0.065, 0.17, 0, 0],
        [-0.065, 0.17, 0.5, 0],
        [0.06, -0.24, 0.5, 1],
        [-0.06, -0.24, 0, 1],
      ]) {
        const a = Math.sin(w + o * Math.PI * 2) * run + sit * (hind ? -1.05 : 0.62);
        put('legs', T.makeRotationX(a).setPosition(x, 0.42, z).premultiply(M), d.col);
      }
      put(
        'tails',
        T.makeRotationFromEuler(E.set(sit * 0.5, Math.sin(d.wag * 2.6) * 0.5, 0, 'YXZ'))
          .setPosition(0, 0.52, -0.33)
          .premultiply(M),
        d.col,
      );
      if (!d.free) {
        // From the owner's hand to the collar.
        const side = p.tint < 0.5 ? 1 : -1,
          a = P.set(p.x + Math.cos(p.yaw) * side * 0.24, (p.y || 0) + 0.86 * (p.tall || 1), -(p.s - Math.sin(p.yaw) * side * 0.24 - s0)).clone(),
          b = new THREE.Vector3(d.x + Math.sin(d.yaw) * 0.27 * d.big, d.y + 0.62 * d.big, -(d.s + Math.cos(d.yaw) * 0.27 * d.big - s0)),
          l = a.distanceTo(b);
        B.lookAt(a, b, this.up || (this.up = new THREE.Vector3(0, 1, 0)));
        Q.setFromRotationMatrix(B);
        M.compose(a.lerp(b, 0.5), Q, S.set(1, 1, l));
        put('leads', M);
      }
    }
    for (const k in n) {
      const m = this[k];
      m.count = n[k];
      m.visible = n[k] > 0;
      if (n[k]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
  hide() {
    for (const k of ['frames', 'wheels', 'cranks', 'dogs', 'legs', 'tails', 'leads']) this[k].visible = false;
  }
}
