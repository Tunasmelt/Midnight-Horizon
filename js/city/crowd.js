// Draws the pedestrians. Five people, each drawn many times at once; the graphics card bends their joints from a small table of poses.
import * as THREE from 'three';
import { bend, depthMat } from '../core.js';
import { morePoses, thin } from './poses.js';
import { inPicture } from './view.js';
import { HANGS, jointAt } from './wear.js';
const NEAR = 15;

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
  async load(max = 60) {
    this.max = max;
    const [meta, bin] = await Promise.all([fetch('assets/people.json').then(r => r.json()), fetch('assets/people.bin').then(r => r.arrayBuffer())]);
    this.clips = meta.clips;
    const take = (T, [at, n]) => new T(bin, at, n),
      TL = new THREE.TextureLoader();
    this.people = await Promise.all(
      meta.people.map(async p => {
        const map = await TL.loadAsync(`assets/p_${p.id}.webp`);
        map.colorSpace = THREE.SRGBColorSpace;
        map.flipY = false;
        map.anisotropy = 4;
        const raw = take(Int16Array, p.bones),
          more = morePoses(
            Float32Array.from(raw, v => (v / 32767) * p.scale),
            p.joints,
            meta.frames,
          ),
          half = Uint16Array.from(more.data, v => THREE.DataUtils.toHalfFloat(v));
        Object.assign(this.clips, more.clips);
        const poses = new THREE.DataTexture(half, p.joints * 3, more.frames, THREE.RGBAFormat, THREE.HalfFloatType);
        poses.needsUpdate = true;
        const own = { uPose: { value: poses } },
          scale = p.scale.toFixed(4);
        const joints = `attribute vec4 aJ,aW;attribute vec4 iA;uniform sampler2D uPose;
        mat4 poseAt(float j,int f){int c=int(j+.5)*3;vec4 a=texelFetch(uPose,ivec2(c,f),0),b=texelFetch(uPose,ivec2(c+1,f),0),d=texelFetch(uPose,ivec2(c+2,f),0);return mat4(a.x,b.x,d.x,0.,a.y,b.y,d.y,0.,a.z,b.z,d.z,0.,a.w,b.w,d.w,1.);}
        mat4 posed(int f){return poseAt(aJ.x,f)*aW.x+poseAt(aJ.y,f)*aW.y+poseAt(aJ.z,f)*aW.z+poseAt(aJ.w,f)*aW.w;}
        mat4 pose(){return iA.z>0.?posed(int(iA.x+.5))*(1.-iA.z)+posed(int(iA.y+.5))*iA.z:posed(int(iA.x+.5));}`;
        const move = `transformed=(pose()*vec4(position*${scale},1.)).xyz;`;
        const mat = bend(new THREE.MeshStandardMaterial({ map, roughness: 0.82, alphaTest: 0.4, side: THREE.DoubleSide }), 'ANCHOR', {
          key: 'person',
          uniforms: own,
          vpars: joints + 'attribute vec4 aC;varying vec4 vM;varying float vK,vH;',
          vmain: move + `vM=aC;vK=iA.w;vH=position.y*${scale};`,
          vnormal: 'objectNormal=mat3(pose())*normal;',
          fpars: 'varying vec4 vM;varying float vK,vH;',
          // Everybody wears the same cut in their own colour.
          color:
            '{if(vK>1.5){float m=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.98,78.2)))*43758.5);if(m>.62*(3.-vK))discard;}vec3 k=diffuseColor.rgb*vM.rgb;float l=dot(k,vec3(.3,.59,.11));float legs=step(vH,.98)*step(.3,fract(vK*23.7));vec3 h=.5+.5*cos(6.2831*(vK*3.7+legs*fract(vK*17.9)+vec3(0.,.33,.67)));vec3 dye=mix(vec3(dot(h,vec3(.33))),h,mix(.3,.14,legs))*(.3+1.1*fract(vK*7.3+legs*(.25+.5*fract(vK*5.1))));diffuseColor.rgb=mix(k,dye*(.16+l*2.1),vM.a*step(.2,vK));if(vK>1.5)diffuseColor.rgb=mix(vec3(l),vec3(.62,.82,1.),.6);}',
          // A ghost shines by itself.
          emissive: 'if(vK>1.5)totalEmissiveRadiance+=diffuseColor.rgb*(.5+.9*uNight);',
        });
        const deep = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'ANCHOR', {
          key: 'dperson',
          noHook: true,
          uniforms: own,
          vpars: joints,
          vmain: move,
        });
        const build = (list, cast, fewer) => {
          const g = new THREE.BufferGeometry(),
            put = (name, a, n, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, n, norm));
          put('position', take(Int16Array, p.p), 3, true);
          put('normal', take(Int8Array, p.n), 3, true);
          put('uv', take(Uint16Array, p.u), 2, true);
          put('aJ', take(Uint8Array, p.j), 4);
          put('aW', take(Uint8Array, p.w), 4, true);
          put('aC', take(Uint8Array, p.c), 4, true);
          g.setIndex(new THREE.BufferAttribute(fewer || take(Uint16Array, list), 1));
          const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
          a.setUsage(THREE.DynamicDrawUsage);
          g.setAttribute('iA', a);
          const m = new THREE.InstancedMesh(g, mat, max);
          m.customDepthMaterial = deep;
          m.castShadow = cast;
          m.receiveShadow = true;
          m.frustumCulled = false;
          m.count = 0;
          m.anim = a;
          this.group.add(m);
          return m;
        };
        return {
          near: build(p.near, true),
          far: build(p.far, true),
          wee: build(p.far, false, thin(take(Uint16Array, p.far), take(Int16Array, p.p), p.scale, 0.062)),
          low: p.low,
          data: more.data,
          joints: p.joints,
        };
      }),
    );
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
  hang(kind, col, who, from, a, b, k) {
    const m = this.worn[kind],
      i = this.count.get(m) || 0;
    if (i >= this.max) return;
    this.count.set(m, i + 1);
    const [joint, x, y, z] = HANGS[kind],
      J = jointAt(who.data, who.joints, joint, from + a, from + b, k, this.J || (this.J = []));
    this.B.set(J[0], J[1], J[2], J[3], J[4], J[5], J[6], J[7], J[8], J[9], J[10], J[11], 0, 0, 0, 1)
      .multiply(this.At.makeTranslation(x, y, z))
      .premultiply(this.M);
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
  draw(list, s0, eye, souls = [], brollies = 0) {
    if (!this.brolly) {
      this.extras(this.max);
      this.worn = this.things(this.max);
      this.B = new THREE.Matrix4();
      this.At = new THREE.Matrix4();
    }
    const { M, Q, q, P, S, C, count: n } = this,
      Y = this.Y || (this.Y = new THREE.Vector3(0, 1, 0)),
      X = this.X || (this.X = new THREE.Vector3(1, 0, 0)),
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
        m = d < near ? who.near : d < 32 ? who.far : who.wee,
        i = n.get(m) || 0;
      if (i >= this.max) return;
      n.set(m, i + 1);
      const [from, frames] = this.clips[clip] || this.clips.idle,
        f = (((step % 1) + 1) % 1) * frames,
        a = Math.floor(f);
      Q.setFromAxisAngle(Y, Math.PI - p.yaw);
      P.set(p.x, 0.02 + h - who.low * p.tall, z);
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
      if (W && d < 34 && tint < 1.5) {
        const b = (a + 1) % frames;
        if (W.hat && !(brollies && (p.tint * 31.7) % 1 < brollies)) this.hang(W.hat, W.hatCol, who, from, a, b, f - a);
        if (W.bag) this.hang(W.bag, W.bagCol, who, from, a, b, f - a);
      }
      m.anim.setXYZW(i, from + a, from + ((a + 1) % frames), m === who.wee ? 0 : f - a, tint);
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
      M.setPosition(p.x - side + Math.sin(p.yaw) * 0.1, p.y + (p.act?.clip === 'sit' ? 1.52 : 1.98) * k, -(p.s - s0) - on * 0.2);
      this.brolly.setMatrixAt(up, M);
      const h = (p.tint * 17.3) % 1;
      this.brolly.instanceColor.setXYZ(
        up++,
        ...(h < 0.45 ? [0.035, 0.036, 0.04] : h < 0.6 ? [0.5, 0.05, 0.05] : h < 0.75 ? [0.05, 0.13, 0.4] : h < 0.88 ? [0.55, 0.42, 0.05] : [0.4, 0.42, 0.42]),
      );
    }
    for (const g of souls) {
      const t = g.t / 5,
        at = one(g, 2 + Math.min(0.98, t), 'fist', g.t * 0.35, g.y + g.t * 1.5);
      if (!at || rings >= 12) continue;
      M.makeRotationY(g.t);
      M.setPosition(g.x, g.y + g.t * 1.5 + 2.02 * g.tall, -(g.s - s0));
      this.halo.setMatrixAt(rings, M);
      this.halo.instanceColor.setXYZ(rings++, 2.6 * (1 - t), 2 * (1 - t), 0.7 * (1 - t));
    }
    for (const w of this.people)
      for (const m of [w.near, w.far, w.wee]) {
        m.count = n.get(m) || 0;
        m.visible = m.count > 0;
        if (m.count) {
          m.instanceMatrix.needsUpdate = true;
          m.anim.needsUpdate = true;
        }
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
    for (const w of this.people) w.near.visible = w.far.visible = w.wee.visible = false;
    if (this.brolly) {
      this.brolly.visible = this.halo.visible = false;
      for (const m of Object.values(this.worn)) m.visible = false;
    }
  }
}
