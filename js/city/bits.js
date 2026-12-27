// What breaks off, what hangs in the air and what a blast leaves on the ground: panels, glass, planks, smoke, steam, water, sparks, fire. Four draws in all.
import * as THREE from 'three';
import { G, bend, depthMat, BEND_GLSL } from '../core.js';
import { ground } from './map.js';
import { at, SCRAPS, LASTS, HEAT_GLSL } from '../blast.js';
const R = Math.random, SOLID = 360, WHEELS = 48, AIR = 700, FLAT = 84, STAINS = 34, HOT = 100;
/** What a thing falls apart into: colours, sizes from and to (metres), how many. */
export const PARTS = {
  metal: { c: [[.32, .33, .35], [.12, .12, .13], [.5, .5, .5]], a: [.07, .04, .015], b: [.42, .2, .03], n: 7 }, glass: { c: [[.55, .7, .72], [.7, .8, .8]], a: [.02, .02, .01], b: [.09, .07, .02], n: 16 },
  wood: { c: [[.34, .2, .09], [.42, .27, .13], [.24, .14, .06]], a: [.25, .03, .06], b: [1.1, .06, .16], n: 9 }, paper: { c: [[.8, .78, .7], [.7, .7, .72]], a: [.16, .005, .2], b: [.3, .01, .4], n: 12 },
  fruit: { c: [[.8, .3, .04], [.6, .06, .04], [.35, .5, .06], [.85, .65, .08]], a: [.08, .08, .08], b: [.12, .12, .12], n: 22 }, card: { c: [[.45, .32, .18], [.5, .37, .22]], a: [.3, .02, .3], b: [.5, .3, .5], n: 5 },
  jelly: { c: [[.5, .012, .02], [.62, .03, .05], [.36, .006, .012]], a: [.05, .045, .05], b: [.17, .13, .17], n: 10 }, shoe: { c: [[.05, .04, .035], [.3, .13, .05], [.5, .5, .48]], a: [.1, .09, .28], b: [.11, .1, .3], n: 2 },
  blown: { c: [[.16, .2, .06], [.3, .2, .07], [.2, .12, .05], [.1, .16, .05]], a: [.07, .006, .05], b: [.2, .012, .13], n: 3 }, leaf: { c: [[.08, .2, .05], [.14, .28, .07], [.24, .13, .07]], a: [.06, .05, .06], b: [.22, .16, .22], n: 9 }, cloth: { c: [[.62, .14, .1], [.85, .82, .74]], a: [.5, .02, .4], b: [1.2, .03, .7], n: 3 },
};
/** What drifts: start and end size, seconds, how much it rises, how thick, colour, and light of its own. `hot`: burning gas, how far it has cooled at its start and end. */
const AIRS = {
  huff: { z: [.16, .62], life: .7, up: .5, a: .5, c: [.95, .93, .9] }, vent: { z: [.35, 2.6], life: 3.4, up: .75, a: .13, c: [.8, .84, .9] },
  steam: { z: [.3, 1.7], life: 1.5, up: 1.2, a: .2, c: [.85, .87, .9] }, dark: { z: [.35, 2.4], life: 2.3, up: 1.5, a: .42, c: [.07, .07, .075] }, fire: { z: [.75, .3], life: .62, up: 2.4, a: .9, c: [1, .32, .05], hot: [.16, .72] },
  ball: { z: [1.5, 5.4], life: 1.5, up: 2.9, a: 1, c: [1, .42, .08], hot: [.02, 1.02] }, jet: { z: [.15, .3], life: .13, up: 0, a: .95, c: [.4, .6, 1], hot: [.02, .5] }, core: { z: [1.2, 3.2], life: .5, up: 1.6, a: 1, c: [1, .8, .5], hot: [0, .4] },
  soot: { z: [1.8, 8], life: 5.6, up: 2.7, a: .85, c: [.05, .048, .05], quick: 1 }, trail: { z: [.22, .9], life: .9, up: .5, a: .4, c: [.06, .058, .06] },
  water: { z: [.2, 1.05], life: 1.45, up: 0, fall: 9.8, a: .8, c: [.75, .85, .92] }, dust: { z: [.3, 2.2], life: 1.1, up: .4, a: .26, c: [.5, .46, .4] }, spark: { z: [.05, .02], life: .5, up: 0, fall: 9, a: 1, c: [1, .62, .2], glow: 9 }, squall: { z: [1.6, 7], life: 1, up: .1, a: .16, c: [.5, .55, .57] }, mist: { z: [.6, 3], life: 1.6, up: .2, a: .14, c: [.8, .86, .92] },
};

export class Bits {
  /** foot: how high the ground is at a spot. */
  constructor(group, foot = ground) {
    this.solid = []; this.air = []; this.blasts = []; this.burnt = []; this.stains = []; this.foot = foot;
    const m = this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bend(new THREE.MeshStandardMaterial({ roughness: .55, metalness: .1 }), 'ANCHOR', { key: 'bit' }), SOLID); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SOLID * 3), 3); m.customDepthMaterial = depthMat('ANCHOR'); m.castShadow = m.receiveShadow = true;
    const w = this.w = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, .5, 1, 14).rotateZ(Math.PI / 2), m.material, WHEELS); w.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WHEELS * 3), 3); w.customDepthMaterial = m.customDepthMaterial; w.castShadow = w.receiveShadow = true;
    // Jelly is round, and a shoe is a shoe.
    const more = (geo, n) => { const q = new THREE.InstancedMesh(geo, m.material, n); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); q.customDepthMaterial = m.customDepthMaterial; q.castShadow = q.receiveShadow = true; return q; };
    const ball = (sx, sy, sz, x, y, z) => new THREE.IcosahedronGeometry(.5, 2).scale(sx, sy, sz).translate(x, y, z), shoe = [ball(.92, .62, 1, 0, -.14, 0), ball(.74, 1, .5, 0, .06, -.24)], P = shoe.map(q => q.getAttribute('position').array), N = shoe.map(q => q.getAttribute('normal').array), J = (a, b) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return new THREE.BufferAttribute(o, 3); }, sg = new THREE.BufferGeometry(); sg.setAttribute('position', J(...P)); sg.setAttribute('normal', J(...N));
    { const p = sg.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) < -.4) p.setY(i, -.42); } this.j = more(new THREE.IcosahedronGeometry(.62, 2), 220); this.h = more(sg, 40);
    const g = new THREE.PlaneGeometry(1, 1); this.iA = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 4), 4); g.setAttribute('iA', this.iA);
    const p = this.p = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: BEND_GLSL + 'attribute vec4 iA;varying vec2 vU;varying vec3 vC;varying vec4 vA;uniform vec3 uCam;void main(){vec4 o=modelMatrix*instanceMatrix[3];o.xy+=bendOff(-o.z);vU=uv*2.-1.;vC=instanceColor;vA=iA;vA.x*=smoothstep(.6,2.6,distance(o.xyz,uCam));vec4 v=viewMatrix*o;v.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec2 vU;varying vec3 vC;varying vec4 vA;uniform sampler2D uNoise;uniform float uNight,uLampOn;uniform vec3 uSunCol,uLampCol,uSun;${HEAT_GLSL}
void main(){float r=length(vU);if(r>1.)discard;vec2 q=vU*.055+vec2(vA.z*3.1,vA.z*1.7);
 // Rolling clouds: noise that is pushed about by slower noise, and edges that are eaten away with age.
 vec2 roll=vec2(texture2D(uNoise,q*.6+vA.w*.03).r,texture2D(uNoise,q*.6-vA.w*.03+.4).g)-.5;float n=texture2D(uNoise,q+roll*.06).r*.68+texture2D(uNoise,q*2.3-roll*.1).g*.32;n=clamp((n-.5)*1.7+.5,0.,1.);
 float glow=min(vA.y,20.),puff=smoothstep(1.,.25,r+(.5-n)*.9)*smoothstep(1.,.75,r);
 if(vA.y>=${HOT}.){float k=vA.y-${HOT}.;float a=puff*smoothstep(1.05,.6,vA.w+(.5-n)*.7)*vA.x;if(a<.01)discard;float cool=k+(.5-n)*.8+r*.2;gl_FragColor=vec4(heatOf(cool)*mix(1.5,1.,uNight),a*smoothstep(1.25,.8,k+(.5-n)));return;}
 float a=glow>0.?smoothstep(1.,.1,r)*vA.x:puff*vA.x;if(a<.004)discard;
 // Smoke is lit like a ball: bright where it faces the sky, dark below.
 float up=.62+.5*(vU.y*.55+(n-.5)*1.3);vec3 l=(mix(vec3(.9),vec3(.13,.14,.18),uNight)+uSunCol*.05+uLampCol*uLampOn*.12)*up;gl_FragColor=vec4(vC*mix(l,vec3(1.),step(.01,glow))*(1.+glow),a);}`,
    }), AIR);
    p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 3), 3); p.renderOrder = 7;
    // On the ground: dust running outwards, the light of the fire, and what stays black. Colour is already multiplied by its cover, so light can be added in the same draw.
    const f = new THREE.PlaneGeometry(2, 2, 8, 8).rotateX(-Math.PI / 2); this.iG = new THREE.InstancedBufferAttribute(new Float32Array(FLAT * 4), 4); f.setAttribute('iG', this.iG);
    const e = this.e = new THREE.InstancedMesh(f, new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: BEND_GLSL + 'attribute vec4 iG;varying vec2 vU;varying vec4 vG;void main(){vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);q.y*=uFlip;q.xy+=bendOff(-q.z);vU=position.xz;vG=iG;gl_Position=projectionMatrix*viewMatrix*q;gl_Position.z-=.0005*gl_Position.w;}',
      fragmentShader: `varying vec2 vU;varying vec4 vG;uniform sampler2D uNoise;uniform float uNight;void main(){float r=length(vU);if(r>1.)discard;float n=texture2D(uNoise,vU*.21+vG.z).r,m=texture2D(uNoise,vU*.6-vG.z).g;
 if(vG.x<.5){float a=smoothstep(1.,.25,r+(n-.5)*.9)*(.62+.38*m)*vG.y;gl_FragColor=vec4(vec3(.012,.011,.011)*a,a*.9);return;}
 if(vG.x<1.5){float a=smoothstep(.62,.86,r+(n-.5)*.16)*smoothstep(1.,.88,r+(n-.5)*.1)*vG.y*(.5+.7*m);vec3 c=mix(vec3(.52,.48,.43),vec3(.1,.1,.11),uNight);gl_FragColor=vec4(c*a,a);return;}
 if(vG.x>2.5){float w=atan(vU.y,vU.x),arm=texture2D(uNoise,vec2(w*.16+vG.z,vG.z*3.)).r,edge=.34+.62*smoothstep(.35,.8,arm)*(.6+.4*m),b=smoothstep(edge,edge-.07,r+(n-.5)*.2),dots=smoothstep(.70,.74,texture2D(uNoise,vU*1.7+vG.z*5.).r)*smoothstep(1.,.7,r)*step(.3,r);float a=max(b,dots)*vG.y;if(a<.02)discard;vec3 c=mix(vec3(.30,.008,.012),vec3(.52,.03,.04),smoothstep(.45,.75,m))*mix(1.,.22,uNight);c+=vec3(.5,.4,.4)*mix(1.,.3,uNight)*smoothstep(.09,.0,abs(r-edge*.55+(m-.5)*.5))*.16*b;gl_FragColor=vec4(c*a,a*.96);return;}
 gl_FragColor=vec4(vec3(1.,.42,.1)*pow(1.-r,2.2)*vG.y,0.);}` }), FLAT); e.renderOrder = 1;
    this.meshes = [m, w, p, e, this.j, this.h];
    for (const q of this.meshes) { q.count = 0; q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(q); }
  }
  clear() { this.solid.length = this.air.length = this.blasts.length = this.burnt.length = this.stains.length = 0; }
  /** A red splash on the ground, z metres across. Rain washes it away sooner. */
  stain(x, s, z) { this.stains.push({ x, y: Math.max(0, this.foot(x, s)), s, z: z * (.8 + R() * .5), seed: R(), t: 0 }); if (this.stains.length > STAINS) this.stains.shift(); }
  /** Something goes to pieces at x, y, s while moving vx, vs. */
  burst(kind, x, y, s, { vx = 0, vs = 0, n, col, wide = .5, lift = 2.5, big = 1 } = {}) {
    const P = PARTS[kind]; if (!P) return; n = Math.round((n ?? P.n) * (this.few || 1));
    for (let i = 0; i < n; i++) {
      const k = R(), size = P.a.map((a, j) => (a + (P.b[j] - a) * k * (.6 + R() * .4)) * big), a = R() * 6.283, out = .5 + R() * 2.6;
      this.solid.push({ kind, x: x + (R() - .5) * wide, y: y + R() * wide, s: s + (R() - .5) * wide, vx: vx * (.5 + R() * .7) + Math.cos(a) * out, vy: lift * (.4 + R()), vs: vs * (.5 + R() * .7) + Math.sin(a) * out, size, c: col && R() < .65 ? col : P.c[i % P.c.length], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), w: new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(18), t: 0, flat: Math.min(...size) / 2 });
    }
    if (this.solid.length > SOLID) this.solid.splice(0, this.solid.length - SOLID);
  }
  /** A panel in one piece: a bumper or a bonnet, turning over as it goes. */
  panel(name, x, y, s, { vx = 0, vs = 0, col = [.3, .3, .3], wide = 1.7, yaw = 0 } = {}) {
    const size = name === 'bonnet' ? [wide * .8, .045, 1.05] : [wide, .2, .16], c = name === 'bonnet' ? col : col.map((v, i) => v * .25 + [.2, .2, .21][i]);
    this.solid.push({ x, y, s, vx: vx * .75 + (R() - .5) * 3, vy: name === 'bonnet' ? 4.6 + R() * 2 : 2.4 + R(), vs: vs * .75 + (R() - .5) * 3, size, c, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -yaw, 0)), w: new THREE.Vector3((R() - .5) * 9, (R() - .5) * 5, (R() - .5) * 7), t: 0, flat: Math.min(...size) / 2 });
  }
  /** Something tall falls over. */
  beam(x, s, size, c, vx, vs) { const v = Math.hypot(vx, vs) || 1; this.solid.push({ x, y: size[1] / 2 + .1, s, vx: vx * .35, vy: 1.2, vs: vs * .35, size, c, q: new THREE.Quaternion(), w: new THREE.Vector3(-vs / v, 0, -vx / v).multiplyScalar(1.7), t: 0, flat: size[0] / 2 + .05 }); }
  /** A wreck goes up. */
  boom(x, y, s, col) {
    const h = this.foot(x, s); this.burnt.push({ x, y: h, s, z: 2.6 + R() * .8, seed: R(), t: 0 }); if (this.burnt.length > FLAT / 3) this.burnt.shift();
    this.blasts.push({ x, y, s, t: 0, due: 0, seed: R() }); if (this.blasts.length > 8) this.blasts.shift();
    this.puff('core', x, y + .9, s, { n: 6, k: 1.3 }); for (let i = 0; i < 15; i++) { const a = R() * 6.283, o = R() * 4.6; this.puff('ball', x + Math.cos(a) * .5, y + .7 + R() * .8, s + Math.sin(a) * .5, { vx: Math.cos(a) * o, vs: Math.sin(a) * o, vy: R() * 2.6, k: .8 }); }
    this.puff('soot', x, y + 1.6, s, { n: 9, k: .95, vy: 1.2 }); for (let i = 0; i < 34; i++) this.puff('spark', x, y + .8, s, { vx: (R() - .5) * 26, vs: (R() - .5) * 26, vy: 4 + R() * 11, k: 1.5 });
    for (const P of SCRAPS) for (let i = 0, n = Math.max(1, Math.round(P.n * (this.few || 1))); i < n; i++) {
      const a = R() * 6.283, o = P.out[0] + R() * (P.out[1] - P.out[0]), k = P.kind === 'wheel' ? 1 : .7 + R() * .6, size = P.size.map(q => q * k);
      this.solid.push({ kind: P.kind, x: x + Math.cos(a) * .8, y: y + .6 + R() * .6, s: s + Math.sin(a) * .8, vx: Math.cos(a) * o, vy: P.lift[0] + R() * (P.lift[1] - P.lift[0]), vs: Math.sin(a) * o, size, c: P.paint && col ? col.map(v => v * (.25 + R() * .4) + .01) : P.c || [.06, .06, .06], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), w: new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(22), t: 0, flat: Math.min(...size) / 2, hot: .7 + R() });
    }
    this.burst('metal', x, y + .8, s, { n: 12, col, wide: 1.5, lift: 9, big: 1.2 }); this.burst('glass', x, y + 1, s, { n: 10, lift: 6 }); if (this.solid.length > SOLID) this.solid.splice(0, this.solid.length - SOLID);
  }
  puff(kind, x, y, s, { vx = 0, vy = 0, vs = 0, k = 1, n = 1 } = {}) {
    const P = AIRS[kind]; if (!P || this.air.length > AIR - n) return;
    for (let i = 0; i < n; i++) this.air.push({ P, kind, x: x + (R() - .5) * .3 * k, y, s: s + (R() - .5) * .3 * k, vx: vx + (R() - .5) * .7, vy: vy + P.up * (.6 + R() * .8), vs: vs + (R() - .5) * .7, k: k * (.75 + R() * .5), t: 0, seed: R() });
  }
  step(dt) {
    const dq = new THREE.Quaternion(), ax = new THREE.Vector3();
    this.burnt = this.burnt.filter(b => (b.t += dt) < 70); { const k = 1 + G.uWet.value * 2.5; this.stains = this.stains.filter(b => (b.t += dt * k) < 60); }
    this.blasts = this.blasts.filter(b => { b.t += dt; b.due += dt * 5 * at(b.t).smoke * (b.t < LASTS - 4 ? 1 : 0) * (this.few || 1); while (b.due > 1) { b.due--; this.puff('soot', b.x + (R() - .5), b.y + 1.2, b.s + (R() - .5), { k: .55 + R() * .4, vy: 1 }); } return b.t < LASTS; });
    this.solid = this.solid.filter(o => {
      o.t += dt; if (o.t > 26) return false; if (o.still) return true;
      o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.s += o.vs * dt; const f = Math.max(-1.8, this.foot(o.x, o.s)) + o.flat + .02;
      if (o.y < f) { o.y = f; o.vy = Math.abs(o.vy) > 1.2 ? -o.vy * .3 : 0; const k = Math.exp(-dt * 5); o.vx *= k; o.vs *= k; o.w.multiplyScalar(Math.exp(-dt * 9)); if (!o.vy && Math.hypot(o.vx, o.vs) < .2) { o.still = true; const e = new THREE.Euler().setFromQuaternion(o.q, 'YXZ'); const thin = o.size.indexOf(Math.min(...o.size)); o.q.setFromEuler(thin === 1 ? new THREE.Euler(0, e.y, 0) : thin === 0 ? new THREE.Euler(0, e.y, Math.PI / 2, 'YXZ') : new THREE.Euler(Math.PI / 2, e.y, 0, 'YXZ')); } }
      // Pieces of a blast drag smoke behind them for a moment.
      if (o.hot && o.t < o.hot && R() < dt * 26 * (this.few || 1)) this.puff(o.t < .35 ? 'fire' : 'trail', o.x, o.y, o.s, { k: .6 });
      const l = o.w.length(); if (l > .01) o.q.premultiply(dq.setFromAxisAngle(ax.copy(o.w).divideScalar(l), l * dt)); return true;
    });
    this.air = this.air.filter(o => { o.t += dt; if (o.t > o.P.life) return false; o.vy -= (o.P.fall || 0) * dt; if (!o.P.fall) { const k = Math.exp(-dt * 1.4); o.vx *= k; o.vs *= k; } o.x += o.vx * dt; o.y += o.vy * dt; o.s += o.vs * dt; return o.y > -2.4; });
  }
  draw(s0) {
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), put = [0, 0, 0, 0, 0, 0], done = (q, n, ...more) => { q.count = n; q.visible = n > 0; if (n) for (const a of [q.instanceMatrix, ...more]) a.needsUpdate = true; };
    for (const o of this.solid) { const i = o.kind === 'wheel' ? 1 : o.kind === 'jelly' ? 4 : o.kind === 'shoe' ? 5 : 0, q = this.meshes[i]; if (put[i] >= q.instanceMatrix.count) continue; const end = o.t > 24 ? (26 - o.t) / 2 : 1; M.compose(P.set(o.x, o.y, -(o.s - s0)), o.q, S.set(...o.size).multiplyScalar(end)); q.setMatrixAt(put[i], M); q.instanceColor.setXYZ(put[i]++, ...o.c); }
    done(this.m, put[0], this.m.instanceColor); for (const i of [1, 4, 5]) done(this.meshes[i], put[i], this.meshes[i].instanceColor);
    for (const o of this.air) { const u = o.t / o.P.life, H = o.P.hot, z = (o.P.z[0] + (o.P.z[1] - o.P.z[0]) * (H ? Math.sqrt(u) : u)) * o.k; M.makeScale(z, z, z); M.setPosition(o.x, o.y, -(o.s - s0)); this.p.setMatrixAt(put[2], M); this.p.instanceColor.setXYZ(put[2], ...o.P.c); this.iA.setXYZW(put[2]++, o.P.a * Math.min(1, u * (H ? 20 : o.P.quick ? 14 : 8)) * (H ? 1 : (1 - u) ** .8), H ? HOT + H[0] + (H[1] - H[0]) * u : o.P.glow || 0, o.seed, u); }
    done(this.p, put[2], this.p.instanceColor, this.iA);
    const lay = (kind, x, y, s, z, a, seed) => { if (put[3] >= FLAT || a < .01) return; M.makeScale(z, 1, z); M.setPosition(x, y + .02 + kind * .01, -(s - s0)); this.e.setMatrixAt(put[3], M); this.iG.setXYZW(put[3]++, kind, a, seed, 0); };
    for (const b of this.burnt) lay(0, b.x, b.y, b.s, b.z, Math.min(1, b.t * 4) * Math.min(1, (70 - b.t) / 12), b.seed);
    for (const b of this.stains) lay(3, b.x, b.y - .02, b.s, b.z * Math.min(1, .5 + b.t * 6), Math.min(1, (60 - b.t) / 9), b.seed);
    for (const b of this.blasts) { const A = at(b.t); lay(1, b.x, b.y, b.s, 1 + A.ring, .5 * Math.max(0, 1 - b.t / 1.5), b.seed); lay(2, b.x, b.y, b.s, 13, A.light * .8, b.seed); }
    done(this.e, put[3], this.iG);
  }
}
