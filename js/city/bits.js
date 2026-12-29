// What breaks off, what hangs in the air and what a blast leaves on the ground: panels, glass, planks, smoke, steam, water, sparks, fire. Four draws in all.
import * as THREE from 'three';
import { G, bend, depthMat, BEND_GLSL } from '../core.js';
import { ground } from './map.js';
import { at, SCRAPS, LASTS, HEAT_GLSL } from '../blast.js';
const R = Math.random,
  SOLID = 360,
  WHEELS = 48,
  AIR = 700,
  FLAT = 190,
  STAINS = 26,
  SPECKS = 96,
  DROPS = 260,
  HOT = 100;
/** What a thing falls apart into: colours, sizes from and to (metres), how many. */
export const PARTS = {
  metal: {
    c: [
      [0.32, 0.33, 0.35],
      [0.12, 0.12, 0.13],
      [0.5, 0.5, 0.5],
    ],
    a: [0.07, 0.04, 0.015],
    b: [0.42, 0.2, 0.03],
    n: 7,
  },
  glass: {
    c: [
      [0.55, 0.7, 0.72],
      [0.7, 0.8, 0.8],
    ],
    a: [0.02, 0.02, 0.01],
    b: [0.09, 0.07, 0.02],
    n: 16,
  },
  wood: {
    c: [
      [0.34, 0.2, 0.09],
      [0.42, 0.27, 0.13],
      [0.24, 0.14, 0.06],
    ],
    a: [0.25, 0.03, 0.06],
    b: [1.1, 0.06, 0.16],
    n: 9,
  },
  paper: {
    c: [
      [0.8, 0.78, 0.7],
      [0.7, 0.7, 0.72],
    ],
    a: [0.16, 0.005, 0.2],
    b: [0.3, 0.01, 0.4],
    n: 12,
  },
  fruit: {
    c: [
      [0.8, 0.3, 0.04],
      [0.6, 0.06, 0.04],
      [0.35, 0.5, 0.06],
      [0.85, 0.65, 0.08],
    ],
    a: [0.08, 0.08, 0.08],
    b: [0.12, 0.12, 0.12],
    n: 22,
  },
  card: {
    c: [
      [0.45, 0.32, 0.18],
      [0.5, 0.37, 0.22],
    ],
    a: [0.3, 0.02, 0.3],
    b: [0.5, 0.3, 0.5],
    n: 5,
  },
  shoe: {
    c: [
      [0.05, 0.04, 0.035],
      [0.3, 0.13, 0.05],
      [0.5, 0.5, 0.48],
    ],
    a: [0.1, 0.09, 0.28],
    b: [0.11, 0.1, 0.3],
    n: 2,
  },
  blown: {
    c: [
      [0.16, 0.2, 0.06],
      [0.3, 0.2, 0.07],
      [0.2, 0.12, 0.05],
      [0.1, 0.16, 0.05],
    ],
    a: [0.07, 0.006, 0.05],
    b: [0.2, 0.012, 0.13],
    n: 3,
  },
  leaf: {
    c: [
      [0.08, 0.2, 0.05],
      [0.14, 0.28, 0.07],
      [0.24, 0.13, 0.07],
    ],
    a: [0.06, 0.05, 0.06],
    b: [0.22, 0.16, 0.22],
    n: 9,
  },
  cloth: {
    c: [
      [0.62, 0.14, 0.1],
      [0.85, 0.82, 0.74],
    ],
    a: [0.5, 0.02, 0.4],
    b: [1.2, 0.03, 0.7],
    n: 3,
  },
};
/** What drifts: start and end size, seconds, how much it rises, how thick, colour, and light of its own. `hot`: burning gas, how far it has cooled at its start and end. */
const AIRS = {
  huff: { z: [0.16, 0.62], life: 0.7, up: 0.5, a: 0.5, c: [0.95, 0.93, 0.9] },
  vent: { z: [0.35, 2.6], life: 3.4, up: 0.75, a: 0.13, c: [0.8, 0.84, 0.9] },
  steam: { z: [0.3, 1.7], life: 1.5, up: 1.2, a: 0.2, c: [0.85, 0.87, 0.9] },
  dark: { z: [0.35, 2.4], life: 2.3, up: 1.5, a: 0.42, c: [0.07, 0.07, 0.075] },
  fire: { z: [0.75, 0.3], life: 0.62, up: 2.4, a: 0.9, c: [1, 0.32, 0.05], hot: [0.16, 0.72] },
  ball: { z: [1.5, 5.4], life: 1.5, up: 2.9, a: 1, c: [1, 0.42, 0.08], hot: [0.02, 1.02] },
  jet: { z: [0.15, 0.3], life: 0.13, up: 0, a: 0.95, c: [0.4, 0.6, 1], hot: [0.02, 0.5] },
  core: { z: [1.2, 3.2], life: 0.5, up: 1.6, a: 1, c: [1, 0.8, 0.5], hot: [0, 0.4] },
  soot: { z: [1.8, 8], life: 5.6, up: 2.7, a: 0.85, c: [0.05, 0.048, 0.05], quick: 1 },
  trail: { z: [0.22, 0.9], life: 0.9, up: 0.5, a: 0.4, c: [0.06, 0.058, 0.06] },
  water: { z: [0.2, 1.05], life: 1.45, up: 0, fall: 9.8, a: 0.8, c: [0.75, 0.85, 0.92] },
  gush: { z: [0.12, 0.7], life: 0.42, up: 0, fall: 4, a: 0.62, c: [0.15, 0.004, 0.006], quick: 1 },
  dust: { z: [0.3, 2.2], life: 1.1, up: 0.4, a: 0.26, c: [0.5, 0.46, 0.4] },
  spark: { z: [0.05, 0.02], life: 0.5, up: 0, fall: 9, a: 1, c: [1, 0.62, 0.2], glow: 9 },
  squall: { z: [1.6, 7], life: 1, up: 0.1, a: 0.16, c: [0.5, 0.55, 0.57] },
  mist: { z: [0.6, 3], life: 1.6, up: 0.2, a: 0.14, c: [0.8, 0.86, 0.92] },
};

export class Bits {
  /** foot: how high the ground is at a spot. */
  constructor(group, foot = ground) {
    this.solid = [];
    this.air = [];
    this.blasts = [];
    this.burnt = [];
    this.stains = [];
    this.specks = [];
    this.drops = [];
    this.tones = {};
    this.foot = foot;
    const m = (this.m = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      bend(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }), 'ANCHOR', { key: 'bit' }),
      SOLID,
    ));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SOLID * 3), 3);
    m.customDepthMaterial = depthMat('ANCHOR');
    m.castShadow = m.receiveShadow = true;
    const w = (this.w = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateZ(Math.PI / 2), m.material, WHEELS));
    w.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WHEELS * 3), 3);
    w.customDepthMaterial = m.customDepthMaterial;
    w.castShadow = w.receiveShadow = true;
    const more = (geo, n, mat = m.material) => {
      const q = new THREE.InstancedMesh(geo, mat, n);
      q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      q.customDepthMaterial = m.customDepthMaterial;
      q.castShadow = q.receiveShadow = true;
      return q;
    };
    const ball = (sx, sy, sz, x, y, z) => new THREE.IcosahedronGeometry(0.5, 2).scale(sx, sy, sz).translate(x, y, z),
      shoe = [ball(0.92, 0.62, 1, 0, -0.14, 0), ball(0.74, 1, 0.5, 0, 0.06, -0.24)],
      P = shoe.map(q => q.getAttribute('position').array),
      N = shoe.map(q => q.getAttribute('normal').array),
      J = (a, b) => {
        const o = new Float32Array(a.length + b.length);
        o.set(a);
        o.set(b, a.length);
        return new THREE.BufferAttribute(o, 3);
      },
      sg = new THREE.BufferGeometry();
    sg.setAttribute('position', J(...P));
    sg.setAttribute('normal', J(...N));
    {
      const p = sg.getAttribute('position');
      for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.4) p.setY(i, -0.42);
    }
    // A drop in flight: thick in front, thin behind.
    const tear = new THREE.IcosahedronGeometry(0.5, 1),
      T = tear.getAttribute('position');
    for (let i = 0; i < T.count; i++) {
      const k = 0.35 + 0.65 * (T.getZ(i) + 0.5);
      T.setXY(i, T.getX(i) * k, T.getY(i) * k);
    }
    this.j = more(tear, DROPS, bend(new THREE.MeshStandardMaterial({ roughness: 0.28 }), 'ANCHOR', { key: 'drop' }));
    this.h = more(sg, 40);
    const g = new THREE.PlaneGeometry(1, 1);
    this.iA = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 4), 4);
    g.setAttribute('iA', this.iA);
    const p = (this.p = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: G,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader:
          BEND_GLSL +
          'attribute vec4 iA;varying vec2 vU;varying vec3 vC;varying vec4 vA;uniform vec3 uCam;void main(){vec4 o=modelMatrix*instanceMatrix[3];o.xy+=bendOff(-o.z);vU=uv*2.-1.;vC=instanceColor;vA=iA;vA.x*=smoothstep(.6,2.6,distance(o.xyz,uCam));vec4 v=viewMatrix*o;v.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*v;}',
        fragmentShader: `varying vec2 vU;varying vec3 vC;varying vec4 vA;uniform sampler2D uNoise;uniform float uNight,uLampOn;uniform vec3 uSunCol,uLampCol,uSun;${HEAT_GLSL}
void main(){float r=length(vU);if(r>1.)discard;vec2 q=vU*.055+vec2(vA.z*3.1,vA.z*1.7);
 // Rolling clouds: noise that is pushed about by slower noise, and edges that are eaten away with age.
 vec2 roll=vec2(texture2D(uNoise,q*.6+vA.w*.03).r,texture2D(uNoise,q*.6-vA.w*.03+.4).g)-.5;float n=texture2D(uNoise,q+roll*.06).r*.68+texture2D(uNoise,q*2.3-roll*.1).g*.32;n=clamp((n-.5)*1.7+.5,0.,1.);
 float glow=min(vA.y,20.),puff=smoothstep(1.,.25,r+(.5-n)*.9)*smoothstep(1.,.75,r);
 if(vA.y>=${HOT}.){float k=vA.y-${HOT}.;float a=puff*smoothstep(1.05,.6,vA.w+(.5-n)*.7)*vA.x;if(a<.01)discard;float cool=k+(.5-n)*.8+r*.2;gl_FragColor=vec4(heatOf(cool)*mix(1.5,1.,uNight),a*smoothstep(1.25,.8,k+(.5-n)));return;}
 float a=glow>0.?smoothstep(1.,.1,r)*vA.x:puff*vA.x;if(a<.004)discard;
 // Smoke is lit like a ball: bright where it faces the sky, dark below.
 float up=.62+.5*(vU.y*.55+(n-.5)*1.3);vec3 l=(mix(vec3(.9),vec3(.13,.14,.18),uNight)+uSunCol*.05+uLampCol*uLampOn*.12)*up;gl_FragColor=vec4(vC*mix(l,vec3(1.),step(.01,glow))*(1.+glow),a);}`,
      }),
      AIR,
    ));
    p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 3), 3);
    p.renderOrder = 7;
    // On the ground: dust running outwards, the light of the fire, and what stays black. Colour is already multiplied by its cover, so light can be added in the same draw.
    const f = new THREE.PlaneGeometry(2, 2, 8, 8).rotateX(-Math.PI / 2);
    this.iG = new THREE.InstancedBufferAttribute(new Float32Array(FLAT * 4), 4);
    f.setAttribute('iG', this.iG);
    const e = (this.e = new THREE.InstancedMesh(
      f,
      new THREE.ShaderMaterial({
        uniforms: G,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader:
          BEND_GLSL +
          'attribute vec4 iG;varying vec2 vU;varying vec4 vG;void main(){vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);q.y*=uFlip;q.xy+=bendOff(-q.z);vU=position.xz;vG=iG;gl_Position=projectionMatrix*viewMatrix*q;gl_Position.z-=.0005*gl_Position.w;}',
        fragmentShader: `varying vec2 vU;varying vec4 vG;uniform sampler2D uNoise;uniform float uNight;void main(){float r=length(vU);if(r>1.)discard;float n=texture2D(uNoise,vU*.21+vG.z).r,m=texture2D(uNoise,vU*.6-vG.z).g;
 if(vG.x<.5){float a=smoothstep(1.,.25,r+(n-.5)*.9)*(.62+.38*m)*vG.y;gl_FragColor=vec4(vec3(.012,.011,.011)*a,a*.9);return;}
 if(vG.x<1.5){float a=smoothstep(.62,.86,r+(n-.5)*.16)*smoothstep(1.,.88,r+(n-.5)*.1)*vG.y*(.5+.7*m);vec3 c=mix(vec3(.52,.48,.43),vec3(.1,.1,.11),uNight);gl_FragColor=vec4(c*a,a);return;}
 if(vG.x>3.5){float a=smoothstep(1.,.72,r+(n-.5)*.7)*vG.y;if(a<.02)discard;gl_FragColor=vec4(vec3(.06,.002,.003)*mix(1.,.25,uNight)*a,a*.94);return;}
 if(vG.x>2.5){float w=atan(vU.y,vU.x),arm=texture2D(uNoise,vec2(w*.16+vG.z,vG.z*3.)).r,edge=.34+.62*smoothstep(.35,.8,arm)*(.6+.4*m),b=smoothstep(edge,edge-.07,r+(n-.5)*.2),dots=smoothstep(.70,.74,texture2D(uNoise,vU*1.7+vG.z*5.).r)*smoothstep(1.,.7,r)*step(.3,r);float a=max(b,dots)*vG.y;if(a<.02)discard;vec3 c=mix(vec3(.045,.001,.002),vec3(.115,.004,.006),smoothstep(.4,.75,m))*mix(1.,.22,uNight);c+=vec3(.5,.42,.42)*mix(1.,.3,uNight)*smoothstep(.09,.0,abs(r-edge*.55+(m-.5)*.5))*.07*b;gl_FragColor=vec4(c*a,a*.96);return;}
 gl_FragColor=vec4(vec3(1.,.42,.1)*pow(1.-r,2.2)*vG.y,0.);}`,
      }),
      FLAT,
    ));
    e.renderOrder = 1;
    this.meshes = [m, w, p, e, this.j, this.h];
    for (const q of this.meshes) {
      q.count = 0;
      q.frustumCulled = false;
      q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(q);
    }
  }
  clear() {
    this.solid.length = this.air.length = this.blasts.length = this.burnt.length = this.stains.length = this.specks.length = this.drops.length = 0;
  }
  /** A red splash on the ground, z metres across. Rain washes it away sooner. */
  stain(x, s, z) {
    this.stains.push({ x, y: Math.max(0, this.foot(x, s)), s, z: z * (0.8 + R() * 0.5), seed: R(), t: 0 });
    if (this.stains.length > STAINS) this.stains.shift();
  }
  /** Blood: a short mist, and drops that fly on the way the blow went and leave a mark where they land. */
  bleed(x, y, s, { vx = 0, vs = 0, n = 14, lift = 2.2, wide = 0.3 } = {}) {
    const few = this.few || 1,
      v = Math.hypot(vx, vs);
    this.puff('gush', x, y, s, { vx: vx * 0.35, vs: vs * 0.35, vy: lift * 0.35, n: Math.max(2, Math.round((n / 5) * few)), k: 0.8 + v * 0.02 });
    for (let i = Math.round(n * few); i > 0; i--) {
      const a = R() * 6.283,
        out = R() * R() * (1.4 + v * 0.16),
        k = 0.25 + R() * 0.95;
      this.drops.push({
        x: x + (R() - 0.5) * wide,
        y: y + (R() - 0.5) * wide,
        s: s + (R() - 0.5) * wide,
        vx: vx * k + Math.cos(a) * out,
        vy: lift * (R() * 1.3 - 0.15),
        vs: vs * k + Math.sin(a) * out,
        z: 0.012 + R() * R() * 0.034,
        t: 0,
      });
    }
    if (this.drops.length > DROPS) this.drops.splice(0, this.drops.length - DROPS);
  }
  /** Something goes to pieces at x, y, s while moving vx, vs. */
  burst(kind, x, y, s, { vx = 0, vs = 0, n, col, wide = 0.5, lift = 2.5, big = 1 } = {}) {
    const P = PARTS[kind];
    if (!P) return;
    n = Math.round((n ?? P.n) * (this.few || 1));
    for (let i = 0; i < n; i++) {
      const k = R(),
        size = P.a.map((a, j) => (a + (P.b[j] - a) * k * (0.6 + R() * 0.4)) * big),
        a = R() * 6.283,
        out = 0.5 + R() * 2.6;
      this.solid.push({
        kind,
        x: x + (R() - 0.5) * wide,
        y: y + R() * wide,
        s: s + (R() - 0.5) * wide,
        vx: vx * (0.5 + R() * 0.7) + Math.cos(a) * out,
        vy: lift * (0.4 + R()),
        vs: vs * (0.5 + R() * 0.7) + Math.sin(a) * out,
        size,
        c: col && R() < 0.65 ? col : P.c[i % P.c.length],
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)),
        w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(18),
        t: 0,
        flat: Math.min(...size) / 2,
      });
    }
    if (this.solid.length > SOLID) this.solid.splice(0, this.solid.length - SOLID);
  }
  /** A panel in one piece: a bumper or a bonnet, turning over as it goes. */
  panel(name, x, y, s, { vx = 0, vs = 0, col = [0.3, 0.3, 0.3], wide = 1.7, yaw = 0 } = {}) {
    const size = name === 'bonnet' ? [wide * 0.8, 0.045, 1.05] : [wide, 0.2, 0.16],
      c = name === 'bonnet' ? col : col.map((v, i) => v * 0.25 + [0.2, 0.2, 0.21][i]);
    this.solid.push({
      x,
      y,
      s,
      vx: vx * 0.75 + (R() - 0.5) * 3,
      vy: name === 'bonnet' ? 4.6 + R() * 2 : 2.4 + R(),
      vs: vs * 0.75 + (R() - 0.5) * 3,
      size,
      c,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -yaw, 0)),
      w: new THREE.Vector3((R() - 0.5) * 9, (R() - 0.5) * 5, (R() - 0.5) * 7),
      t: 0,
      flat: Math.min(...size) / 2,
    });
  }
  /** Something tall falls over. */
  beam(x, s, size, c, vx, vs) {
    const v = Math.hypot(vx, vs) || 1;
    this.solid.push({
      x,
      y: size[1] / 2 + 0.1,
      s,
      vx: vx * 0.35,
      vy: 1.2,
      vs: vs * 0.35,
      size,
      c,
      q: new THREE.Quaternion(),
      w: new THREE.Vector3(-vs / v, 0, -vx / v).multiplyScalar(1.7),
      t: 0,
      flat: size[0] / 2 + 0.05,
    });
  }
  /** A wreck goes up. */
  boom(x, y, s, col) {
    const h = this.foot(x, s);
    this.burnt.push({ x, y: h, s, z: 2.6 + R() * 0.8, seed: R(), t: 0 });
    if (this.burnt.length > FLAT / 3) this.burnt.shift();
    this.blasts.push({ x, y, s, t: 0, due: 0, seed: R() });
    if (this.blasts.length > 8) this.blasts.shift();
    this.puff('core', x, y + 0.9, s, { n: 6, k: 1.3 });
    for (let i = 0; i < 15; i++) {
      const a = R() * 6.283,
        o = R() * 4.6;
      this.puff('ball', x + Math.cos(a) * 0.5, y + 0.7 + R() * 0.8, s + Math.sin(a) * 0.5, { vx: Math.cos(a) * o, vs: Math.sin(a) * o, vy: R() * 2.6, k: 0.8 });
    }
    this.puff('soot', x, y + 1.6, s, { n: 9, k: 0.95, vy: 1.2 });
    for (let i = 0; i < 34; i++) this.puff('spark', x, y + 0.8, s, { vx: (R() - 0.5) * 26, vs: (R() - 0.5) * 26, vy: 4 + R() * 11, k: 1.5 });
    for (const P of SCRAPS)
      for (let i = 0, n = Math.max(1, Math.round(P.n * (this.few || 1))); i < n; i++) {
        const a = R() * 6.283,
          o = P.out[0] + R() * (P.out[1] - P.out[0]),
          k = P.kind === 'wheel' ? 1 : 0.7 + R() * 0.6,
          size = P.size.map(q => q * k);
        this.solid.push({
          kind: P.kind,
          x: x + Math.cos(a) * 0.8,
          y: y + 0.6 + R() * 0.6,
          s: s + Math.sin(a) * 0.8,
          vx: Math.cos(a) * o,
          vy: P.lift[0] + R() * (P.lift[1] - P.lift[0]),
          vs: Math.sin(a) * o,
          size,
          c: P.paint && col ? col.map(v => v * (0.25 + R() * 0.4) + 0.01) : P.c || [0.06, 0.06, 0.06],
          q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)),
          w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(22),
          t: 0,
          flat: Math.min(...size) / 2,
          hot: 0.7 + R(),
        });
      }
    this.burst('metal', x, y + 0.8, s, { n: 12, col, wide: 1.5, lift: 9, big: 1.2 });
    this.burst('glass', x, y + 1, s, { n: 10, lift: 6 });
    if (this.solid.length > SOLID) this.solid.splice(0, this.solid.length - SOLID);
  }
  puff(kind, x, y, s, { vx = 0, vy = 0, vs = 0, k = 1, n = 1, tone = null } = {}) {
    // Gas that burns in another colour shines by itself instead of going from white to red.
    const P = tone ? (this.tones[tone] ||= { ...AIRS[kind], hot: undefined, glow: 5, c: tone }) : AIRS[kind];
    if (!P || this.air.length > AIR - n) return;
    for (let i = 0; i < n; i++)
      this.air.push({
        P,
        kind,
        x: x + (R() - 0.5) * 0.3 * k,
        y,
        s: s + (R() - 0.5) * 0.3 * k,
        vx: vx + (R() - 0.5) * 0.7,
        vy: vy + P.up * (0.6 + R() * 0.8),
        vs: vs + (R() - 0.5) * 0.7,
        k: k * (0.75 + R() * 0.5),
        t: 0,
        seed: R(),
      });
  }
  step(dt) {
    const dq = new THREE.Quaternion(),
      ax = new THREE.Vector3();
    this.burnt = this.burnt.filter(b => (b.t += dt) < 70);
    {
      const k = 1 + G.uWet.value * 2.5;
      this.stains = this.stains.filter(b => (b.t += dt * k) < 60);
    }
    this.specks = this.specks.filter(b => (b.t += dt * (1 + G.uWet.value * 2.5)) < 45);
    this.drops = this.drops.filter(o => {
      o.t += dt;
      o.vy -= 9.8 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.s += o.vs * dt;
      const f = Math.max(-1.8, this.foot(o.x, o.s));
      if (o.y > f) return o.t < 4;
      const v = Math.hypot(o.vx, o.vs);
      if (f > -1)
        this.specks.push({ x: o.x, y: f, s: o.s, z: o.z * (3 + R() * 3), long: 1 + Math.min(3.5, v * 0.3), yaw: Math.atan2(o.vx, o.vs), seed: R(), t: 0 });
      if (this.specks.length > SPECKS) this.specks.shift();
      return false;
    });
    this.blasts = this.blasts.filter(b => {
      b.t += dt;
      b.due += dt * 5 * at(b.t).smoke * (b.t < LASTS - 4 ? 1 : 0) * (this.few || 1);
      while (b.due > 1) {
        b.due--;
        this.puff('soot', b.x + (R() - 0.5), b.y + 1.2, b.s + (R() - 0.5), { k: 0.55 + R() * 0.4, vy: 1 });
      }
      return b.t < LASTS;
    });
    this.solid = this.solid.filter(o => {
      o.t += dt;
      if (o.t > 26) return false;
      if (o.still) return true;
      o.vy -= 9.8 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.s += o.vs * dt;
      const f = Math.max(-1.8, this.foot(o.x, o.s)) + o.flat + 0.02;
      if (o.y < f) {
        o.y = f;
        o.vy = Math.abs(o.vy) > 1.2 ? -o.vy * 0.3 : 0;
        const k = Math.exp(-dt * 5);
        o.vx *= k;
        o.vs *= k;
        o.w.multiplyScalar(Math.exp(-dt * 9));
        if (!o.vy && Math.hypot(o.vx, o.vs) < 0.2) {
          o.still = true;
          const e = new THREE.Euler().setFromQuaternion(o.q, 'YXZ');
          const thin = o.size.indexOf(Math.min(...o.size));
          o.q.setFromEuler(
            thin === 1 ? new THREE.Euler(0, e.y, 0) : thin === 0 ? new THREE.Euler(0, e.y, Math.PI / 2, 'YXZ') : new THREE.Euler(Math.PI / 2, e.y, 0, 'YXZ'),
          );
        }
      }
      // Pieces of a blast drag smoke behind them for a moment.
      if (o.hot && o.t < o.hot && R() < dt * 26 * (this.few || 1)) this.puff(o.t < 0.35 ? 'fire' : 'trail', o.x, o.y, o.s, { k: 0.6 });
      const l = o.w.length();
      if (l > 0.01) o.q.premultiply(dq.setFromAxisAngle(ax.copy(o.w).divideScalar(l), l * dt));
      return true;
    });
    this.air = this.air.filter(o => {
      o.t += dt;
      if (o.t > o.P.life) return false;
      o.vy -= (o.P.fall || 0) * dt;
      if (!o.P.fall) {
        const k = Math.exp(-dt * 1.4);
        o.vx *= k;
        o.vs *= k;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.s += o.vs * dt;
      return o.y > -2.4;
    });
  }
  draw(s0) {
    const M = new THREE.Matrix4(),
      P = new THREE.Vector3(),
      S = new THREE.Vector3(),
      put = [0, 0, 0, 0, 0, 0],
      done = (q, n, ...more) => {
        q.count = n;
        q.visible = n > 0;
        if (n) for (const a of [q.instanceMatrix, ...more]) a.needsUpdate = true;
      };
    for (const o of this.solid) {
      const i = o.kind === 'wheel' ? 1 : o.kind === 'shoe' ? 5 : 0,
        q = this.meshes[i];
      if (put[i] >= q.instanceMatrix.count) continue;
      const end = o.t > 24 ? (26 - o.t) / 2 : 1;
      M.compose(P.set(o.x, o.y, -(o.s - s0)), o.q, S.set(...o.size).multiplyScalar(end));
      q.setMatrixAt(put[i], M);
      q.instanceColor.setXYZ(put[i]++, ...o.c);
    }
    const Z = this.Z || (this.Z = new THREE.Vector3(0, 0, 1)),
      V = new THREE.Vector3(),
      q4 = new THREE.Quaternion();
    for (const o of this.drops) {
      if (put[4] >= DROPS) break;
      V.set(o.vx, o.vy, -o.vs);
      const v = V.length() || 1;
      M.compose(P.set(o.x, o.y, -(o.s - s0)), q4.setFromUnitVectors(Z, V.divideScalar(v)), S.set(o.z, o.z, o.z * (1.3 + Math.min(6, v * 0.45))));
      this.j.setMatrixAt(put[4], M);
      this.j.instanceColor.setXYZ(put[4]++, 0.13, 0.003, 0.005);
    }
    done(this.m, put[0], this.m.instanceColor);
    for (const i of [1, 4, 5]) done(this.meshes[i], put[i], this.meshes[i].instanceColor);
    for (const o of this.air) {
      const u = o.t / o.P.life,
        H = o.P.hot,
        z = (o.P.z[0] + (o.P.z[1] - o.P.z[0]) * (H ? Math.sqrt(u) : u)) * o.k;
      M.makeScale(z, z, z);
      M.setPosition(o.x, o.y, -(o.s - s0));
      this.p.setMatrixAt(put[2], M);
      this.p.instanceColor.setXYZ(put[2], ...o.P.c);
      this.iA.setXYZW(
        put[2]++,
        o.P.a * Math.min(1, u * (H ? 20 : o.P.quick ? 14 : 8)) * (H ? 1 : (1 - u) ** 0.8),
        H ? HOT + H[0] + (H[1] - H[0]) * u : o.P.glow || 0,
        o.seed,
        u,
      );
    }
    done(this.p, put[2], this.p.instanceColor, this.iA);
    const lay = (kind, x, y, s, z, a, seed, long = 1, yaw = 0) => {
      if (put[3] >= FLAT || a < 0.01) return;
      if (yaw) M.makeRotationY(-yaw).scale(S.set(z, 1, z * long));
      else M.makeScale(z, 1, z);
      M.setPosition(x, y + 0.02 + kind * 0.01, -(s - s0));
      this.e.setMatrixAt(put[3], M);
      this.iG.setXYZW(put[3]++, kind, a, seed, 0);
    };
    for (const b of this.burnt) lay(0, b.x, b.y, b.s, b.z, Math.min(1, b.t * 4) * Math.min(1, (70 - b.t) / 12), b.seed);
    for (const b of this.specks) lay(4, b.x, b.y - 0.034, b.s, b.z, Math.min(1, (45 - b.t) / 8), b.seed, b.long, b.yaw || 0.001);
    for (const b of this.stains) lay(3, b.x, b.y - 0.02, b.s, b.z * Math.min(1, 0.5 + b.t * 6), Math.min(1, (60 - b.t) / 9), b.seed);
    for (const b of this.blasts) {
      const A = at(b.t);
      lay(1, b.x, b.y, b.s, 1 + A.ring, 0.5 * Math.max(0, 1 - b.t / 1.5), b.seed);
      lay(2, b.x, b.y, b.s, 13, A.light * 0.8, b.seed);
    }
    done(this.e, put[3], this.iG);
  }
}
