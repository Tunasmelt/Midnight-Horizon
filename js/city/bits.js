// What breaks off and what hangs in the air: panels, glass, planks, smoke, steam, water, sparks and fire. Two draws in all.
import * as THREE from 'three';
import { G, bend, depthMat } from '../core.js';
import { ground } from './map.js';
const R = Math.random, SOLID = 300, AIR = 420;
/** What a thing falls apart into: colours, sizes from and to (metres), how many. */
export const PARTS = {
  metal: { c: [[.32, .33, .35], [.12, .12, .13], [.5, .5, .5]], a: [.07, .04, .015], b: [.42, .2, .03], n: 7 }, glass: { c: [[.55, .7, .72], [.7, .8, .8]], a: [.02, .02, .01], b: [.09, .07, .02], n: 16 },
  wood: { c: [[.34, .2, .09], [.42, .27, .13], [.24, .14, .06]], a: [.25, .03, .06], b: [1.1, .06, .16], n: 9 }, paper: { c: [[.8, .78, .7], [.7, .7, .72]], a: [.16, .005, .2], b: [.3, .01, .4], n: 12 },
  fruit: { c: [[.8, .3, .04], [.6, .06, .04], [.35, .5, .06], [.85, .65, .08]], a: [.08, .08, .08], b: [.12, .12, .12], n: 22 }, card: { c: [[.45, .32, .18], [.5, .37, .22]], a: [.3, .02, .3], b: [.5, .3, .5], n: 5 },
  leaf: { c: [[.08, .2, .05], [.14, .28, .07], [.24, .13, .07]], a: [.06, .05, .06], b: [.22, .16, .22], n: 9 }, cloth: { c: [[.62, .14, .1], [.85, .82, .74]], a: [.5, .02, .4], b: [1.2, .03, .7], n: 3 },
};
/** What drifts: start and end size, seconds, how much it rises, how thick, colour, and light of its own. */
const AIRS = {
  steam: { z: [.3, 1.7], life: 1.5, up: 1.2, a: .2, c: [.85, .87, .9] }, dark: { z: [.35, 2.4], life: 2.3, up: 1.5, a: .42, c: [.07, .07, .075] }, fire: { z: [.55, .2], life: .5, up: 1.7, a: .85, c: [1, .32, .05], glow: 5 },
  water: { z: [.2, 1.05], life: 1.45, up: 0, fall: 9.8, a: .8, c: [.75, .85, .92] }, dust: { z: [.3, 2.2], life: 1.1, up: .4, a: .26, c: [.5, .46, .4] }, spark: { z: [.05, .02], life: .5, up: 0, fall: 9, a: 1, c: [1, .62, .2], glow: 9 }, mist: { z: [.6, 3], life: 1.6, up: .2, a: .14, c: [.8, .86, .92] },
};

export class Bits {
  constructor(group) {
    this.solid = []; this.air = [];
    const m = this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bend(new THREE.MeshStandardMaterial({ roughness: .55, metalness: .1 }), 'ANCHOR', { key: 'bit' }), SOLID); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SOLID * 3), 3); m.customDepthMaterial = depthMat('ANCHOR'); m.castShadow = m.receiveShadow = true;
    const g = new THREE.PlaneGeometry(1, 1); this.iA = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 4), 4); g.setAttribute('iA', this.iA);
    const p = this.p = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 iA;varying vec2 vU;varying vec3 vC;varying vec4 vA;uniform vec3 uCam;void main(){vec4 o=modelMatrix*instanceMatrix[3];vU=uv*2.-1.;vC=instanceColor;vA=iA;vA.x*=smoothstep(.6,2.6,distance(o.xyz,uCam));vec4 v=viewMatrix*o;v.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec2 vU;varying vec3 vC;varying vec4 vA;uniform sampler2D uNoise;uniform float uNight,uLampOn;uniform vec3 uSunCol,uLampCol;void main(){float r=length(vU),n=texture2D(uNoise,vU*.13+vA.z*3.).r+.45*texture2D(uNoise,vU*.37-vA.z*2.).g;float a=smoothstep(1.,.1,r)*mix(smoothstep(.3,.95,n),1.,min(1.,vA.y*.3))*vA.x;if(a<.004)discard;vec3 l=mix(vec3(.9),vec3(.13,.14,.18),uNight)+uSunCol*.05+uLampCol*uLampOn*.12;gl_FragColor=vec4(vC*mix(l,vec3(1.),step(.01,vA.y))*(1.+vA.y),a);}' }), AIR);
    p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 3), 3); p.renderOrder = 7;
    for (const q of [m, p]) { q.count = 0; q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(q); }
  }
  clear() { this.solid.length = this.air.length = 0; }
  /** Something goes to pieces at x, y, s while moving vx, vs. */
  burst(kind, x, y, s, { vx = 0, vs = 0, n, col, wide = .5, lift = 2.5, big = 1 } = {}) {
    const P = PARTS[kind]; if (!P) return; n = Math.round((n ?? P.n) * (this.few || 1));
    for (let i = 0; i < n; i++) {
      const k = R(), size = P.a.map((a, j) => (a + (P.b[j] - a) * k * (.6 + R() * .4)) * big), a = R() * 6.283, out = .5 + R() * 2.6;
      this.solid.push({ x: x + (R() - .5) * wide, y: y + R() * wide, s: s + (R() - .5) * wide, vx: vx * (.5 + R() * .7) + Math.cos(a) * out, vy: lift * (.4 + R()), vs: vs * (.5 + R() * .7) + Math.sin(a) * out, size, c: col && R() < .65 ? col : P.c[i % P.c.length], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), w: new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(18), t: 0, flat: Math.min(...size) / 2 });
    }
    if (this.solid.length > SOLID) this.solid.splice(0, this.solid.length - SOLID);
  }
  puff(kind, x, y, s, { vx = 0, vy = 0, vs = 0, k = 1, n = 1 } = {}) {
    const P = AIRS[kind]; if (!P || this.air.length > AIR - n) return;
    for (let i = 0; i < n; i++) this.air.push({ P, x: x + (R() - .5) * .3 * k, y, s: s + (R() - .5) * .3 * k, vx: vx + (R() - .5) * .7, vy: vy + P.up * (.6 + R() * .8), vs: vs + (R() - .5) * .7, k: k * (.75 + R() * .5), t: 0, seed: R() });
  }
  step(dt) {
    const dq = new THREE.Quaternion(), ax = new THREE.Vector3();
    this.solid = this.solid.filter(o => {
      o.t += dt; if (o.t > 26) return false; if (o.still) return true;
      o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.s += o.vs * dt; const f = Math.max(-1.8, ground(o.x, o.s)) + o.flat + .02;
      if (o.y < f) { o.y = f; o.vy = Math.abs(o.vy) > 1.2 ? -o.vy * .3 : 0; const k = Math.exp(-dt * 5); o.vx *= k; o.vs *= k; o.w.multiplyScalar(Math.exp(-dt * 9)); if (!o.vy && Math.hypot(o.vx, o.vs) < .2) { o.still = true; const e = new THREE.Euler().setFromQuaternion(o.q, 'YXZ'); const thin = o.size.indexOf(Math.min(...o.size)); o.q.setFromEuler(thin === 1 ? new THREE.Euler(0, e.y, 0) : thin === 0 ? new THREE.Euler(0, e.y, Math.PI / 2, 'YXZ') : new THREE.Euler(Math.PI / 2, e.y, 0, 'YXZ')); } }
      const l = o.w.length(); if (l > .01) o.q.premultiply(dq.setFromAxisAngle(ax.copy(o.w).divideScalar(l), l * dt)); return true;
    });
    this.air = this.air.filter(o => { o.t += dt; if (o.t > o.P.life) return false; o.vy -= (o.P.fall || 0) * dt; if (!o.P.fall) { const k = Math.exp(-dt * 1.4); o.vx *= k; o.vs *= k; } o.x += o.vx * dt; o.y += o.vy * dt; o.s += o.vs * dt; return o.y > -2.4; });
  }
  draw(s0) {
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(); let n = 0;
    for (const o of this.solid) { const end = o.t > 24 ? (26 - o.t) / 2 : 1; M.compose(P.set(o.x, o.y, -(o.s - s0)), o.q, S.set(...o.size).multiplyScalar(end)); this.m.setMatrixAt(n, M); this.m.instanceColor.setXYZ(n++, ...o.c); }
    this.m.count = n; this.m.visible = n > 0; if (n) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; } n = 0;
    for (const o of this.air) { const u = o.t / o.P.life, z = (o.P.z[0] + (o.P.z[1] - o.P.z[0]) * u) * o.k; M.makeScale(z, z, z); M.setPosition(o.x, o.y, -(o.s - s0)); this.p.setMatrixAt(n, M); this.p.instanceColor.setXYZ(n, ...o.P.c); this.iA.setXYZW(n++, o.P.a * Math.min(1, u * 8) * (1 - u) ** .8, o.P.glow || 0, o.seed, 0); }
    this.p.count = n; this.p.visible = n > 0; if (n) { this.p.instanceMatrix.needsUpdate = this.p.instanceColor.needsUpdate = this.iA.needsUpdate = true; }
  }
}
