// Draws the pedestrians. The whole cast lies in a few tables on the graphics card, so any mix of people takes one draw call for each level of detail.
import * as THREE from 'three';
import { bend, depthMat } from '../core.js';
import { inPicture } from './view.js';
import { HANGS } from './wear.js';
import { riding, TURNS } from './beasts.js';
const NEAR = 13,
  MIDDLE = 38,
  ACROSS = 15;
/** Which movement needs which thing in the hand; and for each thing how far it leans, its colour and how far in front of the hand it is. */
const HOLDS = { call: 'phone', text: 'phone', photo: 'phone', drink: 'cup', news: 'paper' },
  HELD = { phone: [-0.25, [0.02, 0.02, 0.025], 0.02], cup: [0, [0.55, 0.3, 0.14], 0.03], paper: [-0.35, [0.62, 0.6, 0.55], 0.14] };
/** Turns a point by a quaternion. */
const spin = ([x, y, z, w], [a, b, c]) => {
  const tx = 2 * (y * c - z * b),
    ty = 2 * (z * a - x * c),
    tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
};

export class Crowd {
  constructor(group) {
    this.group = group;
    this.people = [];
    this.souls = [];
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.q = new THREE.Quaternion();
    this.P = new THREE.Vector3();
    this.S = new THREE.Vector3();
    this.C = new THREE.Vector3();
    this.count = new Map();
  }
  async load(max = 60, few = false) {
    this.max = max;
    const [meta, bin, sheet] = await Promise.all([
      fetch('assets/cast/people.json').then(r => r.json()),
      fetch('assets/cast/people.bin').then(r => r.arrayBuffer()),
      new THREE.ImageLoader().loadAsync('assets/cast/people.webp'),
    ]);
    const take = ([at, n], T) => new T(bin, at, n);
    this.meta = meta;
    this.clips = meta.clips;
    this.turns = take(meta.q, Int16Array);
    this.hips = take(meta.hips, Int16Array);
    this.saddle(meta);
    // A phone gets every other person; whoever is missing is played by somebody of the same kind.
    const all = meta.people,
      kept = few ? all.filter((p, i) => all.findIndex(q => q.kind === p.kind) === i || i % 2 === 0) : all;
    this.people = all.map((p, i) => {
      if (kept.includes(p)) return p;
      const same = kept.filter(q => q.kind === p.kind);
      return same[i % same.length];
    });
    kept.forEach((p, slot) => (p.slot = slot));
    const own = { uPose: { value: this.poses(kept) }, ...this.bodies(kept, take), uSkin: { value: this.skins(sheet, all, kept) } };
    this.build(own);
  }
  /** Adds the frames of somebody on a bicycle behind those of each sex. */
  saddle(meta) {
    const Q = [],
      H = [],
      clips = { m: {}, f: {} },
      J = meta.joints * 4;
    let n = 0;
    for (const sex of ['m', 'f']) {
      const own = meta.clips[sex],
        list = Object.values(own),
        from = Math.min(...list.map(c => c[0])),
        to = Math.max(...list.map(c => c[0] + c[1])),
        ride = riding(
          meta.people.find(p => p.sex === sex),
          meta.up,
        );
      for (const k in own) clips[sex][k] = [own[k][0] - from + n, ...own[k].slice(1)];
      Q.push(this.turns.subarray(from * J, to * J), Int16Array.from(ride.q));
      H.push(this.hips.subarray(from * 3, to * 3), Int16Array.from(ride.hips));
      n += to - from;
      clips[sex].ride = [n, TURNS, 1, 0];
      n += TURNS;
    }
    const join = list => {
      const out = new Int16Array(list.reduce((a, b) => a + b.length, 0));
      let o = 0;
      for (const l of list) {
        out.set(l, o);
        o += l.length;
      }
      return out;
    };
    this.turns = join(Q);
    this.hips = join(H);
    this.clips = clips;
  }
  /** Where every joint of everybody is in every frame, worked out once: three points for each joint, fifteen people's frames side by side in a row. */
  poses(kept) {
    const { joints } = this.meta,
      H = THREE.DataUtils.toHalfFloat,
      spans = kept.map(p => this.span(p)),
      total = spans.reduce((n, [, c]) => n + c, 0),
      wide = joints * 3 * ACROSS,
      rows = Math.ceil(total / ACROSS),
      data = new Uint16Array(wide * rows * 4);
    let n = 0;
    kept.forEach((p, k) => {
      const [from, count] = spans[k];
      p.row = n - from;
      for (let f = from; f < from + count; f++, n++) {
        const M = this.stand(p, f);
        for (let j = 0; j < joints; j++)
          for (let e = 0; e < 12; e++) data[(Math.floor(n / ACROSS) * wide + (n % ACROSS) * joints * 3 + j * 3 + (e >> 2)) * 4 + (e & 3)] = H(M[j * 12 + e]);
      }
    });
    const t = new THREE.DataTexture(data, wide, rows, THREE.RGBAFormat, THREE.HalfFloatType);
    t.needsUpdate = true;
    return t;
  }
  /** The frames that belong to somebody: first and how many. */
  span(p) {
    const list = Object.values(this.clips[p.sex]),
      from = Math.min(...list.map(c => c[0]));
    return [from, Math.max(...list.map(c => c[0] + c[1])) - from];
  }
  /** Twelve numbers for each joint of somebody in one frame: from the body as it was modelled to how it stands now. */
  stand(p, f, out = this.now_ || (this.now_ = new Float32Array(this.meta.joints * 12))) {
    const { joints, up } = this.meta,
      T = this.turns,
      at = this.at_ || (this.at_ = new Float32Array(joints * 3)),
      k = p.hip / (p.sex === 'f' ? 0.917 : 0.893);
    for (let j = 0; j < joints; j++) {
      const o = (f * joints + j) * 4,
        x = T[o] / 32767,
        y = T[o + 1] / 32767,
        z = T[o + 2] / 32767,
        w = T[o + 3] / 32767;
      if (up[j] < 0) for (let e = 0; e < 3; e++) at[e] = (this.hips[f * 3 + e] / 32767) * 2.2 * k;
      else {
        const u = (f * joints + up[j]) * 4,
          v = spin([T[u] / 32767, T[u + 1] / 32767, T[u + 2] / 32767, T[u + 3] / 32767], p.offs[j]);
        for (let e = 0; e < 3; e++) at[j * 3 + e] = at[up[j] * 3 + e] + v[e];
      }
      // Turned back out of the pose it was modelled in, then into this one.
      const R = p.rest[j],
        a = [x, y, z, w],
        b = [-R[3], -R[4], -R[5], R[6]],
        q = [
          a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
          a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
          a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
          a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
        ],
        X = spin(q, [1, 0, 0]),
        Y = spin(q, [0, 1, 0]),
        Z = spin(q, [0, 0, 1]);
      for (let e = 0; e < 3; e++) {
        const i = j * 12 + e * 4;
        out[i] = X[e];
        out[i + 1] = Y[e];
        out[i + 2] = Z[e];
        out[i + 3] = at[j * 3 + e] - X[e] * R[0] - Y[e] * R[1] - Z[e] * R[2];
      }
    }
    return out;
  }
  /** All bodies in two tables, triangle after triangle, so one draw call shows any mix of people. */
  bodies(kept, take) {
    const { lods } = this.meta,
      each = (this.each = lods.reduce((a, b) => a + b, 0) * 3),
      W = 1536,
      rows = Math.ceil((each * kept.length) / W),
      A = new Uint16Array(W * rows * 4),
      B = new Uint16Array(W * rows * 4),
      C = new Uint8Array(W * rows * 4),
      H = THREE.DataUtils.toHalfFloat;
    kept.forEach((p, k) => {
      const P = take(p.p, Int16Array),
        N = take(p.n, Int8Array),
        U = take(p.u, Uint16Array),
        J = take(p.j, Uint8Array),
        G = take(p.w, Uint8Array);
      let start = k * each;
      lods.forEach((most, l) => {
        const I = take(p.i[l], Uint16Array);
        for (let q = 0; q < most * 3; q++) {
          const v = q < I.length ? I[q] : I[0],
            o = (start + q) * 4;
          for (let e = 0; e < 3; e++) {
            A[o + e] = H((P[v * 3 + e] / 32767) * 2.2);
            B[o + e] = H(N[v * 3 + e] / 127);
            C[o + e] = J[v * 3 + e];
          }
          A[o + 3] = H(U[v * 2] / 65535);
          B[o + 3] = H(U[v * 2 + 1] / 65535);
          // Two weights in one number; the third is what is left.
          C[o + 3] = Math.round(G[v * 2] / 17) * 16 + Math.round(G[v * 2 + 1] / 17);
        }
        start += most * 3;
      });
    });
    const make = (d, type, format, internal) => {
      const t = new THREE.DataTexture(d, W, rows, format, type);
      if (internal) t.internalFormat = internal;
      t.needsUpdate = true;
      return { value: t };
    };
    return {
      uBodyA: make(A, THREE.HalfFloatType, THREE.RGBAFormat),
      uBodyB: make(B, THREE.HalfFloatType, THREE.RGBAFormat),
      uBodyC: make(C, THREE.UnsignedByteType, THREE.RGBAIntegerFormat, 'RGBA8UI'),
    };
  }
  /** The pictures: one layer for each person. */
  skins(sheet, all, kept) {
    const S = kept.length < all.length ? 256 : 512,
      c = document.createElement('canvas'),
      data = new Uint8Array(S * S * 4 * kept.length);
    c.width = c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true });
    kept.forEach((p, k) => {
      x.clearRect(0, 0, S, S);
      x.drawImage(sheet, 0, all.indexOf(p) * 512, 512, 512, 0, 0, S, S);
      data.set(x.getImageData(0, 0, S, S).data, k * S * S * 4);
    });
    const t = new THREE.DataArrayTexture(data, S, S, kept.length);
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  build(own) {
    const { lods, joints } = this.meta,
      point = `ivec2 at=ivec2(gl_VertexID+int(iB.x+.5),0);at=ivec2(at.x%1536,at.x/1536);`,
      vpars = `attribute vec4 iA;attribute vec4 iB;uniform sampler2D uPose,uBodyA,uBodyB;uniform highp usampler2D uBodyC;varying vec4 vK;varying vec3 vT;
        mat4 poseAt(uint j,int f){ivec2 c=ivec2((f%${ACROSS})*${joints * 3}+int(j)*3,f/${ACROSS});vec4 a=texelFetch(uPose,c,0),b=texelFetch(uPose,c+ivec2(1,0),0),d=texelFetch(uPose,c+ivec2(2,0),0);return mat4(a.x,b.x,d.x,0.,a.y,b.y,d.y,0.,a.z,b.z,d.z,0.,a.w,b.w,d.w,1.);}
        mat4 posed(int f,uvec4 q,vec3 w){mat4 m=poseAt(q.x,f)*w.x;if(w.y>.03)m+=poseAt(q.y,f)*w.y;if(w.z>.03)m+=poseAt(q.z,f)*w.z;return m/m[3][3];}
        mat4 pose(ivec2 at){uvec4 q=texelFetch(uBodyC,at,0);vec3 w=vec3(float(q.w/16u),float(q.w%16u),0.)/15.;w.z=max(0.,1.-w.x-w.y);mat4 m=posed(int(iA.x+.5),q,w);return iA.z>0.?m*(1.-iA.z)+posed(int(iA.y+.5),q,w)*iA.z:m;}`,
      vmain = `{${point}vec4 a=texelFetch(uBodyA,at,0);transformed=(pose(at)*vec4(a.xyz,1.)).xyz;vT=vec3(a.w,texelFetch(uBodyB,at,0).w,iB.y);vK=vec4(iA.w,a.y,iB.z,0.);}`,
      hole = 'float hole=texture(uSkin,vT).a;if(hole<.3)discard;';
    const mat = bend(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), 'ANCHOR', {
      key: 'person',
      uniforms: own,
      vpars,
      vmain,
      vnormal: `{${point}objectNormal=mat3(pose(at))*texelFetch(uBodyB,at,0).xyz;}`,
      fpars: 'uniform mediump sampler2DArray uSkin;varying vec4 vK;varying vec3 vT;',
      // Clothes keep their folds and get another colour; skin, hair and uniforms stay as they are. A number over 1.5 is a ghost.
      color: `{vec4 k=texture(uSkin,vT);if(k.a<.3)discard;float t=vK.x;if(t>1.5){float m=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.98,78.2)))*43758.5);if(m>.62*(3.-t))discard;}
        float l=dot(k.rgb,vec3(.3,.59,.11)),legs=step(vK.y,.98),go=vK.z*smoothstep(.8,.95,k.a)*step(.35,fract(t*23.7+legs*.37));vec3 h=.5+.5*cos(6.2831*(t*3.7+legs*fract(t*17.9)+vec3(0.,.33,.67)));
        vec3 dye=mix(vec3(dot(h,vec3(.33))),h,mix(.34,.16,legs))*(.35+.95*fract(t*7.3+legs*(.25+.5*fract(t*5.1))));diffuseColor.rgb=mix(k.rgb,dye*(.03+l*2.),go);if(t>1.5)diffuseColor.rgb=mix(vec3(l),vec3(.62,.82,1.),.6);}`,
      emissive: 'if(vK.x>1.5)totalEmissiveRadiance+=diffuseColor.rgb*(.5+.9*uNight);',
    });
    const deep = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'ANCHOR', {
      key: 'dperson',
      noHook: true,
      uniforms: own,
      vpars,
      vmain,
      fpars: 'uniform mediump sampler2DArray uSkin;varying vec4 vK;varying vec3 vT;',
      color: `{${hole}}`,
    });
    let first = 0;
    this.levels = lods.map((most, l) => {
      const g = new THREE.BufferGeometry();
      // The numbers of the points are all that counts: where they are comes from the tables.
      g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(most * 9), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Uint8Array(most * 9), 3));
      const m = new THREE.InstancedMesh(g, mat, this.max);
      for (const name of ['iA', 'iB']) {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        m[name] = a;
      }
      m.customDepthMaterial = deep;
      m.castShadow = l < 2;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.first = first;
      first += most * 3;
      this.group.add(m);
      return m;
    });
  }
  /** Hats and bags, one drawing for each kind. */
  things(max) {
    const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z),
      dome = (r, h, deep = 1.12) => new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h, deep);
    const shapes = {
      cap: [dome(0.142, 0.84), box(0.17, 0.018, 0.13, 0, 0.012, 0.19)],
      beanie: [dome(0.138, 0.92, 1.08), new THREE.CylinderGeometry(0.143, 0.142, 0.05, 14, 1, true).scale(1, 1, 1.08)],
      brim: [new THREE.CylinderGeometry(0.115, 0.145, 0.13, 12).translate(0, 0.06, 0), new THREE.CylinderGeometry(0.25, 0.25, 0.015, 16)],
      pack: [box(0.29, 0.4, 0.15), box(0.2, 0.16, 0.05, 0, -0.07, -0.09), box(0.045, 0.34, 0.3, -0.11, 0.06, 0.15), box(0.045, 0.34, 0.3, 0.11, 0.06, 0.15)],
      shopper: [box(0.1, 0.3, 0.27), box(0.015, 0.16, 0.12, 0, 0.2, 0)],
      satchel: [box(0.09, 0.24, 0.3), box(0.03, 0.5, 0.03, 0.06, 0.34, 0)],
    };
    Object.assign(shapes, {
      phone: [box(0.072, 0.145, 0.012)],
      cup: [new THREE.CylinderGeometry(0.042, 0.032, 0.115, 10), new THREE.CylinderGeometry(0.045, 0.045, 0.012, 10).translate(0, 0.06, 0)],
      paper: [box(0.3, 0.36, 0.006, -0.15).rotateY(0.25), box(0.3, 0.36, 0.006, 0.15).rotateY(-0.25)],
    });
    const M = {};
    for (const [kind, parts] of Object.entries(shapes)) {
      const P = [],
        N = [];
      for (const g of parts) {
        const q = g.toNonIndexed();
        P.push(...q.getAttribute('position').array);
        N.push(...q.getAttribute('normal').array);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
      const m = (M[kind] = new THREE.InstancedMesh(
        g,
        this.felt || (this.felt = bend(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), 'ANCHOR', { key: 'wear' })),
        max,
      ));
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.customDepthMaterial = depthMat('ANCHOR');
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      this.group.add(m);
    }
    return M;
  }
  /** Hangs one thing on somebody who has just been placed with the matrix M. */
  hang(kind, col, who, frame) {
    const m = this.worn[kind],
      i = this.count.get(m) || 0;
    if (i >= this.max) return;
    this.count.set(m, i + 1);
    const [joint, x, y, z] = HANGS[kind],
      R = who.rest[joint],
      J = this.stand(who, frame),
      o = joint * 12,
      // Where it is on the body as it was modelled: a hat on top, everything else beside its joint.
      px = kind === 'shopper' ? R[0] : x,
      py = joint === 5 ? who.tall + y : R[1] + y,
      pz = R[2] + z;
    if (kind === 'shopper') {
      // A bag hangs straight down from the hand, however the arm is held.
      const at = r => J[o + r * 4] * px + J[o + r * 4 + 1] * py + J[o + r * 4 + 2] * pz + J[o + r * 4 + 3];
      this.B.makeTranslation(at(0), at(1) - 0.24, at(2)).premultiply(this.M);
    } else
      this.B.set(J[o], J[o + 1], J[o + 2], J[o + 3], J[o + 4], J[o + 5], J[o + 6], J[o + 7], J[o + 8], J[o + 9], J[o + 10], J[o + 11], 0, 0, 0, 1)
        .multiply(this.At.makeTranslation(px, py, pz))
        .premultiply(this.M);
    m.setMatrixAt(i, this.B);
    m.instanceColor.setXYZ(i, ...col);
  }
  /** Puts a thing into the hand that is held higher. */
  hold(kind, who, frame) {
    const m = this.worn[kind],
      i = this.count.get(m) || 0;
    if (i >= this.max) return;
    this.count.set(m, i + 1);
    const J = this.stand(who, frame),
      at = (j, e) => {
        const o = j * 12 + e * 4,
          R = who.rest[j];
        return J[o] * R[0] + J[o + 1] * R[1] + J[o + 2] * R[2] + J[o + 3];
      },
      hand = at(9, 1) > at(13, 1) ? 9 : 13,
      [tilt, col, ahead] = HELD[kind],
      x = kind === 'paper' ? (at(9, 0) + at(13, 0)) / 2 : at(hand, 0) + (at(hand, 0) - at(hand - 1, 0)) * 0.32,
      y = at(hand, 1) + (at(hand, 1) - at(hand - 1, 1)) * 0.32,
      z = at(hand, 2) + (at(hand, 2) - at(hand - 1, 2)) * 0.32 + ahead;
    this.B.makeRotationX(tilt).setPosition(x, y, z).premultiply(this.M);
    m.setMatrixAt(i, this.B);
    m.instanceColor.setXYZ(i, ...col);
  }
  /** What people hold: umbrellas in the rain. And the ring over a ghost. */
  extras(max) {
    const parts = [
        new THREE.ConeGeometry(0.62, 0.26, 9, 1, true).translate(0, 0.13, 0),
        new THREE.CylinderGeometry(0.011, 0.011, 0.95, 5).translate(0, -0.36, 0),
      ],
      n = parts.reduce((a, g) => a + g.toNonIndexed().getAttribute('position').count, 0),
      P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      C = new Float32Array(n * 3);
    let o = 0;
    for (const [i, g] of parts.entries()) {
      const q = g.toNonIndexed(),
        c = q.getAttribute('position').count;
      P.set(q.getAttribute('position').array, o * 3);
      N.set(q.getAttribute('normal').array, o * 3);
      C.fill(i ? 0.25 : 1, o * 3, (o + c) * 3);
      o += c;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const make = (geo, mat, k) => {
      const m = new THREE.InstancedMesh(geo, mat, k);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(k * 3), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      this.group.add(m);
      return m;
    };
    this.brolly = make(
      g,
      bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), 'ANCHOR', { key: 'brolly' }),
      max,
    );
    this.brolly.customDepthMaterial = depthMat('ANCHOR');
    this.brolly.castShadow = true;
    this.halo = make(
      new THREE.TorusGeometry(0.17, 0.022, 6, 18).rotateX(Math.PI / 2),
      bend(new THREE.MeshBasicMaterial({ color: 0xffffff }), 'ANCHOR', { key: 'halo', noHook: true }),
      12,
    );
  }
  /** list: from js/city/people.js. eye: the camera, { x, z, yaw, half, down }, with `back` when a mirror looks behind. souls: ghosts on their way up. brollies: how many of the people carry one, 0 to 1. */
  draw(list, s0, eye, souls = [], brollies = 0, riders = []) {
    if (!this.brolly) {
      this.extras(this.max);
      this.worn = this.things(this.max);
      this.B = new THREE.Matrix4();
      this.At = new THREE.Matrix4();
    }
    const { M, Q, q, P, S, C, count: n } = this,
      Y = this.Y || (this.Y = new THREE.Vector3(0, 1, 0)),
      X = this.X || (this.X = new THREE.Vector3(1, 0, 0)),
      Z = this.Z || (this.Z = new THREE.Vector3(0, 0, 1)),
      near = NEAR * (this.reach || 1);
    n.clear();
    let up = 0,
      rings = 0;
    const rear = eye.back ? { ...eye, yaw: eye.yaw + Math.PI, half: 0.3 } : null;
    const one = (p, tint, clip, step, h) => {
      const who = this.people[p.look % this.people.length];
      if (!who) return;
      const z = -(p.s - s0);
      if (!inPicture(eye, p.x, z) && !(rear && inPicture(rear, p.x, z))) return;
      const d = Math.hypot(p.x - eye.x, z - eye.z),
        m = this.levels[d < near ? 0 : d < MIDDLE ? 1 : 2],
        i = n.get(m) || 0;
      if (i >= this.max) return;
      n.set(m, i + 1);
      const own = this.clips[who.sex],
        [from, frames] = own[clip] || own.idle,
        f = (((step % 1) + 1) % 1) * frames,
        a = Math.floor(f);
      Q.setFromAxisAngle(Y, Math.PI - p.yaw);
      if (p.rider) Q.multiply(q.setFromAxisAngle(Z, p.lean)).multiply(q.setFromAxisAngle(X, -p.tip));
      P.set(p.x, 0.02 + h, z);
      // Somebody who tumbles turns about the middle of the body, not about the feet.
      const F = p.fall;
      if (F) {
        C.set(0, 0.92 * p.tall, 0).applyQuaternion(Q.multiply(q.setFromAxisAngle(X, F.turn)));
        const flat = Math.abs(Math.sin(F.turn));
        P.y += 0.92 * p.tall - flat * 0.74 - C.y;
        P.x -= C.x;
        P.z -= C.z;
      }
      const W = p.wear,
        wide = p.tall * (W?.wide ?? 1);
      M.compose(P, Q, S.set(wide, p.tall, wide));
      m.setMatrixAt(i, M);
      const b = (a + 1) % frames;
      if (W && d < 34 && tint < 1.5) {
        const frame = from + (f - a < 0.5 ? a : b);
        if (W.hat && who.hat && !(brollies && (p.tint * 31.7) % 1 < brollies)) this.hang(W.hat, W.hatCol, who, frame);
        if (HOLDS[clip] && d < 24) this.hold(HOLDS[clip], who, frame);
        if (W.bag && who.dye) this.hang(W.bag, W.bagCol, who, frame);
      }
      m.iA.setXYZW(i, who.row + from + a, who.row + from + b, m === this.levels[2] ? 0 : f - a, tint);
      m.iB.setXYZW(i, who.slot * this.each + m.first, who.slot, who.dye ? 1 : 0, 0);
      return P;
    };
    for (const p of list) {
      const at = one(p, p.tint, p.clip, p.step, p.y);
      if (!at || !brollies || p.fall || p.dodge > 0 || (p.tint * 31.7) % 1 > brollies || (p.act && p.act.clip === 'fist') || up >= this.max) continue;
      const k = p.tall,
        side = -Math.cos(p.yaw) * 0.16,
        on = Math.sin(p.yaw) * 0.16;
      M.makeRotationAxis(X, 0.1);
      M.scale(S.setScalar(k));
      M.setPosition(p.x - side + Math.sin(p.yaw) * 0.1, p.y + (/^sit/.test(p.clip) ? 1.56 : 1.98) * k, -(p.s - s0) - on * 0.2);
      this.brolly.setMatrixAt(up, M);
      const h = (p.tint * 17.3) % 1;
      this.brolly.instanceColor.setXYZ(
        up++,
        ...(h < 0.45 ? [0.035, 0.036, 0.04] : h < 0.6 ? [0.5, 0.05, 0.05] : h < 0.75 ? [0.05, 0.13, 0.4] : h < 0.88 ? [0.55, 0.42, 0.05] : [0.4, 0.42, 0.42]),
      );
    }
    for (const p of riders) one(p, p.tint, 'ride', p.step, p.y);
    for (const g of souls) {
      const t = g.t / 5,
        at = one(g, 2 + Math.min(0.98, t), 'fist', g.t * 0.35, g.y + g.t * 1.5);
      if (!at || rings >= 12) continue;
      M.makeRotationY(g.t);
      M.setPosition(g.x, g.y + g.t * 1.5 + 2.02 * g.tall, -(g.s - s0));
      this.halo.setMatrixAt(rings, M);
      this.halo.instanceColor.setXYZ(rings++, 2.6 * (1 - t), 2 * (1 - t), 0.7 * (1 - t));
    }
    for (const m of this.levels) {
      m.count = n.get(m) || 0;
      m.visible = m.count > 0;
      if (m.count) m.instanceMatrix.needsUpdate = m.iA.needsUpdate = m.iB.needsUpdate = true;
    }
    for (const m of Object.values(this.worn)) {
      m.count = n.get(m) || 0;
      m.visible = m.count > 0;
      if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
    for (const [m, k] of [
      [this.brolly, up],
      [this.halo, rings],
    ]) {
      m.count = k;
      m.visible = k > 0;
      if (k) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
  hide() {
    for (const m of this.levels || []) m.visible = false;
    if (this.brolly) {
      this.brolly.visible = this.halo.visible = false;
      for (const m of Object.values(this.worn)) m.visible = false;
    }
  }
}
