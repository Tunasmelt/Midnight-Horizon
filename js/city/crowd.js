// Draws the pedestrians. Five people, each drawn many times at once; the graphics card bends their joints from a small table of poses.
import * as THREE from 'three';
import { bend } from '../core.js';
const NEAR = 15;

export class Crowd {
  constructor(group) { this.group = group; this.people = []; }
  async load(max = 60) {
    this.max = max;
    const [meta, bin] = await Promise.all([fetch('assets/people.json').then(r => r.json()), fetch('assets/people.bin').then(r => r.arrayBuffer())]);
    this.clips = meta.clips;
    const take = (T, [at, n]) => new T(bin, at, n), TL = new THREE.TextureLoader();
    this.people = await Promise.all(meta.people.map(async p => {
      const map = await TL.loadAsync(`assets/p_${p.id}.webp`); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
      const raw = take(Int16Array, p.bones), half = new Uint16Array(raw.length); for (let i = 0; i < raw.length; i++) half[i] = THREE.DataUtils.toHalfFloat(raw[i] / 32767 * p.scale);
      const poses = new THREE.DataTexture(half, p.joints * 3, meta.frames, THREE.RGBAFormat, THREE.HalfFloatType); poses.needsUpdate = true;
      const own = { uPose: { value: poses } }, scale = p.scale.toFixed(4);
      const joints = `attribute vec4 aJ,aW;attribute vec4 iA;uniform sampler2D uPose;
        mat4 poseAt(float j,int f){int c=int(j+.5)*3;vec4 a=texelFetch(uPose,ivec2(c,f),0),b=texelFetch(uPose,ivec2(c+1,f),0),d=texelFetch(uPose,ivec2(c+2,f),0);return mat4(a.x,b.x,d.x,0.,a.y,b.y,d.y,0.,a.z,b.z,d.z,0.,a.w,b.w,d.w,1.);}
        mat4 posed(int f){return poseAt(aJ.x,f)*aW.x+poseAt(aJ.y,f)*aW.y+poseAt(aJ.z,f)*aW.z+poseAt(aJ.w,f)*aW.w;}
        mat4 pose(){return posed(int(iA.x+.5))*(1.-iA.z)+posed(int(iA.y+.5))*iA.z;}`;
      const move = `transformed=(pose()*vec4(position*${scale},1.)).xyz;`;
      const mat = bend(new THREE.MeshStandardMaterial({ map, roughness: .82, alphaTest: .4, side: THREE.DoubleSide }), 'ANCHOR', {
        key: 'person', uniforms: own, vpars: joints + 'attribute vec4 aC;varying vec4 vM;varying float vK;', vmain: move + 'vM=aC;vK=iA.w;', vnormal: 'objectNormal=mat3(pose())*normal;',
        fpars: 'varying vec4 vM;varying float vK;',
        // Everybody wears the same cut in their own colour.
        color: '{vec3 k=diffuseColor.rgb*vM.rgb;float l=dot(k,vec3(.3,.59,.11));vec3 h=.5+.5*cos(6.2831*(vK*3.7+vec3(0.,.33,.67)));vec3 dye=mix(vec3(dot(h,vec3(.33))),h,.34)*(.3+1.1*fract(vK*7.3));diffuseColor.rgb=mix(k,dye*(.16+l*2.1),vM.a*step(.2,vK));}',
      });
      const deep = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'ANCHOR', { key: 'dperson', noHook: true, uniforms: own, vpars: joints, vmain: move });
      const build = (list, cast) => {
        const g = new THREE.BufferGeometry(), put = (name, a, n, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, n, norm));
        put('position', take(Int16Array, p.p), 3, true); put('normal', take(Int8Array, p.n), 3, true); put('uv', take(Uint16Array, p.u), 2, true); put('aJ', take(Uint8Array, p.j), 4); put('aW', take(Uint8Array, p.w), 4, true); put('aC', take(Uint8Array, p.c), 4, true);
        g.setIndex(new THREE.BufferAttribute(take(Uint16Array, list), 1));
        const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', a);
        const m = new THREE.InstancedMesh(g, mat, max); m.customDepthMaterial = deep; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.anim = a; this.group.add(m); return m;
      };
      return { near: build(p.near, true), far: build(p.far, true), wee: build(p.far, false), low: p.low };
    }));
  }
  /** x0, s0: where the player is. list: from js/city/people.js. */
  draw(list, s0, eye) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), n = new Map();
    for (const p of list) {
      const who = this.people[p.look % this.people.length]; if (!who) continue;
      const d = Math.hypot(p.x - eye.x, -(p.s - s0) - eye.z), m = d < NEAR * (this.reach || 1) ? who.near : d < 34 ? who.far : who.wee, i = n.get(m) || 0; if (i >= this.max) continue; n.set(m, i + 1);
      const [from, count] = this.clips[p.clip], f = (((p.step % 1) + 1) % 1) * count, a = Math.floor(f);
      M.compose(P.set(p.x, .02 + p.y - who.low * p.tall, -(p.s - s0)), Q.setFromAxisAngle(Y, Math.PI - p.yaw), S.setScalar(p.tall)); m.setMatrixAt(i, M);
      m.anim.setXYZW(i, from + a, from + (a + 1) % count, f - a, p.tint);
    }
    for (const w of this.people) for (const m of [w.near, w.far, w.wee]) { m.count = n.get(m) || 0; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.anim.needsUpdate = true; } }
  }
  hide() { for (const w of this.people) w.near.visible = w.far.visible = w.wee.visible = false; }
}
