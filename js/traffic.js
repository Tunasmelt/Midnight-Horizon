// Traffic: car-following (IDM), polite lane changes with indicators, gentle collisions, instanced drawing.
import * as THREE from 'three';
import { between } from './motion.js';
import { shunt, weight } from './shunt.js';
import { impatient } from './city/temper.js';
import { trafficFor, LATER, SOON } from './quality.js';
import { CLASSICS, SHAPES } from './classics.js';
import { G, ROAD, BEND_GLSL, bend, depthMat, rng, lerp, clamp, damp, pathX, slopeX, slopeY, prog } from './core.js';
import { CRUSH_VERT, CRUSH_FRAG } from './car/crush.js';
import { shape, lie } from './city/wreck.js';
import { lampSpots, lampsOf } from './lamps.js';
const WHOLE = [0, 0, 0, 0],
  FOLD_V = CRUSH_VERT + 'attribute vec4 iH;uniform vec2 uHalfC;varying vec3 vCp;varying float vCk,vCs;',
  FOLD_M = 'vCp=position;vCk=crushAt(position,iH,uHalfC);vCs=1.-step(-.0005,iH.x);if(vCk>.002)transformed=crushBy(transformed,vCk,uHalfC);',
  FOLD_F = CRUSH_FRAG + 'uniform vec2 uHalfC;varying vec3 vCp;varying float vCk,vCs;';
export const TYPES = [
  ['t_sedan', 4, 1.8, 4.9],
  ['t_wagon', 3, 1.83, 4.95],
  ['t_modern', 4, 1.8, 4.6],
  ['t_hatch', 4, 1.79, 4],
  ['t_suv', 3, 1.95, 4.4],
  ['t_pickup', 2, 2, 5.1],
  ['t_compact', 3, 1.85, 3.95],
  ['t_luxe', 2, 1.95, 5],
  ['t_cab', 1.4, 2, 5],
  ['t_hauler', 2, 2.5, 6.4],
  ['t_police', 0.35, 1.8, 4.9],
  ['t_bus', 0.5, 2.7, 11.5],
  ['t_van', 1.6, 1.95, 5.2, 2.2],
  ['t_trail', 1.1, 1.8, 4.75, 2.05],
  ['t_drover', 1.1, 1.95, 5.25, 2],
  ['t_bantam', 0.9, 1.45, 3.35],
  ['t_touring', 0.7, 1.75, 4.55],
  ['t_muscle', 0.5, 1.9, 4.75],
  ['t_rally', 0.5, 1.7, 4],
  ['t_medic', 0.25, 1.9, 5.35, 2.35],
  ['t_rod', 0.12, 1.75, 4.1, 1.55],
  ['t_astral', 0.1, 1.95, 4.45, 1.3],
  ['t_concept', 0.04, 2, 4.6, 1.25],
  ...Object.values(CLASSICS).map(c => c.shape),
].map(([id, w, wd, ln, tall]) => ({ id, w, wd, ln, ...(tall && { tall }) }));
const PAINT = [
  [0.75, 0.75, 0.74],
  [0.05, 0.05, 0.06],
  [0.32, 0.33, 0.35],
  [0.55, 0.03, 0.03],
  [0.03, 0.09, 0.26],
  [0.6, 0.57, 0.48],
  [0.05, 0.17, 0.13],
  [0.62, 0.32, 0.05],
  [0.13, 0.25, 0.36],
  [0.35, 0.06, 0.1],
];
/** Where the back indicator of a car is: along and to the side. */
const blinks = (T, q) => [T.spots?.back?.[2] ?? -T.ln * 0.485, q * (T.spots?.back?.[0] ?? T.wd * 0.41)];
const body = c => ({ x: c.x, s: c.s, yaw: c.yaw || 0, len: c.T.ln, wid: c.T.wd, mass: weight(c.T.ln), vx: c.vx || 0, vs: c.v });
export class Traffic {
  constructor(scene, world) {
    this.scene = scene;
    this.w = world;
    this.R = rng(77);
    this.cars = [];
    /** Blows between two traffic cars since the last look. */
    this.crashes = [];
    this.density = 1;
    this.on = true;
    this.max = 46;
    this.group = new THREE.Group();
    scene.add(this.group);
  }
  async load(phone = false, few = false) {
    const ids = trafficFor(
        TYPES.map(T => T.id),
        phone,
      ).filter(id => !LATER.includes(id) && !SHAPES.includes(id)),
      all = TYPES.filter(T => ids.includes(T.id)),
      first = few ? all.filter(T => SOON.includes(T.id)) : all;
    this.types = [];
    const lod = await this.lists('lod');
    await Promise.all(
      first.map(async T => {
        prog.t++;
        await this.bring(T, lod);
        prog.n++;
        prog.cb && prog.cb(prog.n / prog.t);
      }),
    );
    this.types.sort((a, b) => TYPES.indexOf(a) - TYPES.indexOf(b));
    this.lights();
    // The usual cars that were left for later, police first.
    this.rest = () =>
      (this.resting =
        this.resting ||
        (async () => {
          for (const T of all.filter(T => !first.includes(T)).sort((a, b) => (b.id == 't_police') - (a.id == 't_police'))) {
            await this.bring(T, lod)
              .then(() => this.onType?.(T))
              .catch(() => {});
            await new Promise(r => setTimeout(r, 60));
          }
        })());
    return this;
  }
  lists(file) {
    return fetch(`assets/${file}.json`)
      .then(r => r.json())
      .then(table => ({ table, lists: Uint8Array.from(atob(table.lists), c => c.charCodeAt(0)).buffer }));
  }
  /** A car that was not part of the first load. Gives nothing when it cannot be had. */
  async more(id) {
    const T = TYPES.find(q => q.id === id);
    if (!T || this.types.includes(T)) return T || null;
    this.coming = this.coming || {};
    return (this.coming[id] =
      this.coming[id] ||
      (async () => {
        try {
          await this.bring(T, await (this.lod2 = this.lod2 || this.lists('lod-more')));
          this.onType?.(T);
          return T;
        } catch (e) {
          this.lod2 = null;
          delete this.coming[id];
          return null;
        }
      })());
  }
  async bring(T, { table, lists }) {
    const g = await this.w.L.loadAsync(`assets/${T.id}.glb`);
    const cap = T.id == 't_bus' ? 4 : 20;
    const ms = [];
    g.scene.traverse(o => {
      if (o.isMesh) ms.push(o);
    });
    const half = { uHalfC: { value: new THREE.Vector2(T.wd / 2, T.ln / 2) } };
    T.tall = T.tall || (T.id == 't_bus' ? 3 : T.id == 't_hauler' ? 2.6 : T.id == 't_suv' || T.id == 't_pickup' ? 1.75 : 1.45);
    T.mesh = ms.map(m => {
      const gl = m.material.name == 'glass';
      const ge = m.geometry;
      if (!gl) {
        const at = ge.getAttribute('position'),
          is = ge.getAttribute('color'),
          read = (a, n) => Array.from({ length: a.count * n }, (_, i) => a.getComponent(Math.floor(i / n), i % n));
        T.spots = lampSpots(read(at, 3), read(is, 4));
        if (T.id === 't_bus') T.spots.back = [0.8, 1.2, -5.62];
      }
      ge.setAttribute('aM', ge.getAttribute('color'));
      ge.deleteAttribute('color');
      const mat = gl
        ? bend(
            new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.72, envMapIntensity: 1.05 }),
            'ANCHOR',
            {
              key: 'tg',
              glass: true,
              uniforms: half,
              vpars: FOLD_V,
              vmain: FOLD_M,
              fpars: FOLD_F,
              color: 'if(vCk>.28)diffuseColor.a*=1.-.85*smoothstep(.28,.5,vCk);diffuseColor.rgb*=1.-vCs;',
            },
          )
        : bend(new THREE.MeshStandardMaterial({ map: m.material.map, roughness: 0.5, metalness: 0.1 }), 'ANCHOR', {
            key: T.id == 't_bus' ? 'tob' : 'to',
            car: true,
            uniforms: half,
            normal: 'if(vCk>.002)normal=normalize(normal+crushBump(vCp,vCk));',
            vpars: FOLD_V + 'attribute vec4 aM,iS;varying vec4 vM;flat varying vec4 vS;varying float vLY;',
            vmain: 'vM=aM;vS=iS;vLY=position.y;' + FOLD_M,
            fpars: FOLD_F + 'varying vec4 vM;flat varying vec4 vS;varying float vLY;float cP;',
            color:
              (T.id == 't_bus'
                ? '{float q=max(0.,diffuseColor.b-max(diffuseColor.r,diffuseColor.g));diffuseColor.rgb=mix(diffuseColor.rgb*.82,vec3(.2),smoothstep(.02,.12,q));}'
                : '') +
              `{cP=vM.r;float l=dot(diffuseColor.rgb,vec3(.33));vec3 pt=vColor.rgb*clamp(.55+l*1.1,.5,1.35);diffuseColor.rgb=mix(diffuseColor.rgb,pt,cP*vS.w);diffuseColor.rgb*=mix(.45,1.,smoothstep(.1,.55,vLY));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*.85*smoothstep(.5,.62,(1.-smoothstep(.2,1.3,vLY))*.42+crushN(vCp*1.7+vS.z*9.)*.6));if(vCk>.002||vCs>.5)diffuseColor.rgb=crushCol(diffuseColor.rgb,vCp,vCk,vCs);if(shedAt(vCp,vCk,uHalfC))discard;}`,
            rough: 'roughnessFactor=mix(.62,mix(.5,.36,uWet),cP);roughnessFactor=mix(roughnessFactor,.9,max(vCs,vCk*.6));metalnessFactor=cP*.25;',
            emissive: `{float on=max(smoothstep(.12,.3,uNight),step(.0018,uFog.x));on*=step(-.5,vS.x);vec3 e=vec3(0.);e+=vM.g*vec3(1.,.93,.78)*(.1+on*3.2);e+=vM.b*vec3(1.,.04,.02)*(on*.9+max(vS.x,0.)*3.);e+=vM.a*vec3(1.,.42,.02)*vS.y*4.;totalEmissiveRadiance+=e*(1.-smoothstep(.4,.6,vCk))*(1.-vCs);}`,
          });
      const make = (ge, cast) => {
        const im = new THREE.InstancedMesh(ge, mat, cap);
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
        ge.setAttribute('iH', (im.dm = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)));
        if (!gl) ge.setAttribute('iS', (im.st = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)));
        im.frustumCulled = false;
        im.castShadow = cast;
        im.receiveShadow = !gl;
        im.count = 0;
        im.customDepthMaterial = depthMat('ANCHOR');
        im.renderOrder = gl ? 2 : 0;
        this.group.add(im);
        return im;
      };
      if (gl) {
        T.glass = make(ge, false);
        return T.glass;
      }
      // the same car with fewer triangles, for further away: same points, shorter list. The far one casts a shadow only when it starts close enough to need one.
      const lighter = key => {
        const g = new THREE.BufferGeometry();
        for (const k in ge.attributes) g.setAttribute(k, ge.attributes[k]);
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(lists, table[T.id][key][0] * 2, table[T.id][key][1]), 1));
        return g;
      };
      const near = lighter('middleAt'),
        far = lighter('farAt');
      T.levels = [make(ge, true), make(near, true), make(far, false)];
      return T.levels[0];
    });
    this.types.push(T);
    return T;
  }
  lights() {
    // lamps, beams and contact shade as sprites
    const sp = (frag, blend, cap, cuts = 1) => {
      const g = new THREE.PlaneGeometry(1, 1, 1, cuts);
      const m = new THREE.InstancedMesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: G,
          transparent: true,
          depthWrite: false,
          blending: blend,
          side: THREE.DoubleSide,
          vertexShader: frag.v,
          fragmentShader: frag.f,
        }),
        cap,
      );
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
      return m;
    };
    this.glow = sp(
      {
        v: `${BEND_GLSL}uniform vec3 uCam;varying vec2 vU;varying vec3 vC;void main(){vec4 o=modelMatrix*instanceMatrix[3];o.y*=uFlip;o.xy+=bendOff(-o.z);vU=uv*2.-1.;float D=distance(o.xyz,uCam);vC=instanceColor*smoothstep(1400.,300.,D);vec4 v=viewMatrix*o;v.xyz*=1.-.5/max(length(v.xyz),1.);v.xy+=position.xy*length(instanceMatrix[0].xyz)*(1.+D*.004);gl_Position=projectionMatrix*v;}`,
        f: 'uniform float uLit;varying vec2 vU;varying vec3 vC;void main(){float r=length(vU);if(r>1.)discard;gl_FragColor=vec4(vC*uLit*(pow(1.-r,3.)*.45+exp(-r*r*50.)*1.4),1.);}',
      },
      THREE.AdditiveBlending,
      420,
    );
    this.glow.renderOrder = 6;
    this.shade = sp(
      {
        v: `${BEND_GLSL}varying vec2 vU;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);p.y*=uFlip;p.xy+=bendOff(-p.z);vU=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z-=.0004*gl_Position.w;}`,
        f: 'varying vec2 vU;void main(){vec2 q=abs(vU);float a=(1.-smoothstep(.45,1.,q.x))*(1.-smoothstep(.62,1.,q.y));gl_FragColor=vec4(0.,0.,0.,a*.62);}',
      },
      THREE.NormalBlending,
      88,
    );
    this.spray = sp(
      {
        v: `${BEND_GLSL}uniform vec3 uCam;varying vec2 vU;varying vec3 vC;void main(){vec4 o=modelMatrix*instanceMatrix[3];o.xy+=bendOff(-o.z);vU=uv*2.-1.;vC=instanceColor;float D=distance(o.xyz,uCam);vC.g*=smoothstep(1.5,9.,D);vec4 v=viewMatrix*o;v.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));gl_Position=projectionMatrix*v;}`,
        f: 'varying vec2 vU;varying vec3 vC;uniform sampler2D uNoise;uniform float uNight;uniform vec3 uSunCol;void main(){float r=length(vU);float n=texture2D(uNoise,vU*.11+vC.bb*3.).r+.4*texture2D(uNoise,vU*.33-vC.bb*2.).g;float a=smoothstep(1.,.15,r)*smoothstep(.35,.95,n)*vC.g;vec3 c=mix(vec3(.62,.66,.7),vec3(.12,.12,.15),uNight)+uSunCol*.06;gl_FragColor=vec4(c,a);}',
      },
      THREE.NormalBlending,
      240,
    );
    this.spray.renderOrder = 7;
    // Light that other cars lay on the road: a pair of headlights ahead, a round wash behind the brakes and around the police.
    const onRoad = `${BEND_GLSL}varying vec2 vU;varying vec3 vC;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);p.y*=uFlip;p.xy+=bendOff(-p.z);vU=uv*2.-1.;vC=instanceColor;gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z-=.0006*gl_Position.w;}`;
    this.pool = sp(
      {
        v: onRoad,
        f: 'uniform float uLit;varying vec2 vU;varying vec3 vC;void main(){float t=clamp(vU.y*.5+.5,0.,1.),w=.2+.55*t,x=vU.x;float a=exp(-pow((x-.24)/w,2.)*2.6)+exp(-pow((x+.24)/w,2.)*2.6);a*=smoothstep(0.,.14,t)*pow(1.-t,1.5)*smoothstep(1.,.7,abs(x));gl_FragColor=vec4(vC*uLit*a,1.);}',
      },
      THREE.AdditiveBlending,
      44,
      8,
    );
    this.wash = sp(
      {
        v: onRoad,
        f: 'uniform float uLit;varying vec2 vU;varying vec3 vC;void main(){float r=length(vU);if(r>1.)discard;gl_FragColor=vec4(vC*uLit*pow(1.-r,1.7),1.);}',
      },
      THREE.AdditiveBlending,
      60,
    );
    this.pool.renderOrder = this.wash.renderOrder = 1;
    this.beams();
    this.puffs = [];
  }
  /** Light standing in the air in front of headlights: thin on a clear night, thick in fog, rain and snow. */
  beams() {
    const g = new THREE.CylinderGeometry(0.09, 1.55, 17, 20, 6, true);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, -8.5);
    this.shine = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...G, uAir: (this.air = { value: 0 }) },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `${BEND_GLSL}uniform vec3 uCam;varying vec3 vN,vV,vW;varying float vT;varying vec3 vAx;void main(){vAx=mat3(instanceMatrix)*vec3(0.,0.,-1.);vT=-position.z/17.;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(instanceMatrix)*normal);p.xy+=bendOff(-p.z);vW=p.xyz;vV=uCam-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
        fragmentShader:
          'uniform float uAir,uTime,uS0,uLit;uniform sampler2D uNoise;varying vec3 vN,vV,vW;varying float vT;varying vec3 vAx;void main(){float f=abs(dot(normalize(vN),normalize(vV)));float n=texture2D(uNoise,vec2(vW.x*.05+uTime*.01,(vW.z-uS0)*.03+vW.y*.09)).r;float a=pow(clamp(f,0.,1.),1.6)*(.25+.75*smoothstep(.0,.5,length(cross(normalize(vV),normalize(vAx)))))*pow(clamp(1.-vT,0.,1.),1.7)*smoothstep(0.,.03,vT)*smoothstep(.02,.45,vW.y)*(.55+.9*n)*smoothstep(1.,5.,length(vV));gl_FragColor=vec4(vec3(1.,.93,.78)*a*uAir*uLit,1.);}',
      }),
      44,
    );
    this.shine.frustumCulled = false;
    this.shine.count = 0;
    this.shine.renderOrder = 6;
    this.group.add(this.shine);
  }
  /** Somebody sounds the horn: whoever is right ahead gets a move on, or out of the way. */
  honk(P) {
    let c = null;
    for (const q of this.cars)
      if (q.dir > 0 && !q.stall && !q.hurt?.dead && q.s > P.s && q.s - P.s < 45 && Math.abs(q.x - P.lat) < 2.2 && (!c || q.s < c.s)) c = q;
    if (c && !(c.hurry > 0)) {
      c.hurry = 6;
      c.cool = 0;
    }
  }
  clear() {
    this.cars.length = 0;
    this.puffs.length = 0;
  }
  pickType() {
    let t = this.R() * this.types.reduce((a, x) => a + x.w, 0);
    for (const x of this.types) if ((t -= x.w) < 0) return x;
    return this.types[0];
  }
  spawn(s, dir = 1, lane = null, o = {}) {
    const T = this.types.find(t => t.id == o.type) || this.pickType();
    const n = ROAD.n;
    const slow = T.wd > 2.3;
    const i = lane ?? (slow ? n - 1 - ((this.R() * Math.min(3, n)) | 0) : (this.R() * n) | 0);
    const base = (slow ? 21 : 27.5 - i * 0.9) + (this.R() - 0.5) * 3.4;
    const c = {
      s,
      dir,
      lane: clamp(i, 0, n - 1),
      T,
      x: ROAD.laneX(clamp(i, 0, n - 1)) * dir,
      v: base,
      vd: base,
      col: PAINT[(this.R() * PAINT.length) | 0],
      a: 0,
      blink: 0,
      bt: 0,
      brake: 0,
      yaw: 0,
      vx: 0,
      hit: 0,
      cool: 2 + this.R() * 14,
      seed: this.R(),
      ...o,
    };
    if (o.type) c.T = T;
    for (const q of this.cars) if (q.dir == dir && Math.abs(q.s - s) < (q.T.ln + T.ln) / 2 + 7 && Math.abs(q.x - c.x) < 2.6) return null;
    this.cars.push(c);
    return c;
  }
  populate(s0, full = true) {
    const want = Math.round(this.max * this.density);
    let tries = 0;
    while (this.cars.length < want && tries++ < want * 4) {
      const dir = this.R() < 0.62 ? 1 : -1;
      const s = s0 + (full ? this.R() * 980 - 170 : this.R() < 0.72 ? 620 + this.R() * 380 : -170 - this.R() * 50);
      if (full && dir > 0 && Math.abs(s - s0) < 34) continue;
      this.spawn(s, dir);
    }
  }
  /** where every car was before this step, so it can be drawn part of the way */
  remember() {
    for (const c of this.cars) {
      c.s0 = c.s;
      c.x0 = c.x;
      c.yaw0 = c.yaw;
    }
  }
  step(dt, P, route) {
    if (!this.on) return;
    const C = this.cars;
    const right = C.filter(c => c.dir > 0);
    if ((this.beat = (this.beat || 0) + dt) > 0.1) {
      impatient(C, this.beat, this.R);
      this.beat = 0;
    }
    for (const c of C) {
      if (c.dir < 0) {
        c.s -= c.v * dt;
        continue;
      }
      if (c.hurt?.dead) {
        const k = Math.exp(-dt * (c.hop > 0 ? 0.3 : 1.5));
        c.v *= k;
        c.vx = (c.vx || 0) * k;
        c.s += c.v * dt;
        c.x = clamp(c.x + c.vx * dt, ROAD.med + c.T.wd / 2, ROAD.half - c.T.wd / 2);
        c.spin = (c.spin || 0) * k;
        c.yaw += c.spin * dt * 3;
        c.brake = c.blink = 0;
        c.a = 0;
        c.hit = 0;
        continue;
      }
      // the nearest thing ahead in this lane, player included
      let gap = 1e9,
        vl = 0;
      const look = (s, x, v, ln, w) => {
        const d = s - c.s;
        if (d > 0 && d < 120 && Math.abs(x - c.x) < (w + c.T.wd) / 2 + 0.25) {
          const g = d - (ln + c.T.ln) / 2;
          if (g < gap) {
            gap = g;
            vl = v;
          }
        }
      };
      for (const q of right) if (q !== c) look(q.s, q.x, q.v, q.T.ln, q.T.wd);
      if (P) look(P.s, P.lat, P.v, P.len, P.wid);
      if (c.hurry > 0) c.hurry -= dt;
      const vd = c.vd * (c.stall ? 0 : c.hurry > 0 ? 1.22 : 1),
        s0 = 3 + c.v * 1.25 + (c.v * (c.v - vl)) / 7;
      let a = 1.6 * (1 - Math.pow(c.v / Math.max(vd, 0.1), 4) - (gap < 120 ? Math.pow(Math.max(s0, 2) / Math.max(gap, 0.6), 2) : 0));
      a = clamp(a, -7.5, 1.8);
      if (c.brakeCheck > 0) {
        c.brakeCheck -= dt;
        a = -6;
      }
      c.a = a;
      c.v = Math.max(0, c.v + a * dt);
      c.s += c.v * dt;
      c.brake = damp(c.brake, a < -1.1 ? 1 : 0, 9, dt);
      c.cool -= dt;
      const tx = ROAD.laneX(c.lane);
      if (c.cool < 0 && !c.stall && c.hit <= 0) {
        c.cool = 4 + this.R() * 12;
        const want = c.hurry > 0 || (gap < 38 && c.v < c.vd * 0.93);
        if (want || this.R() < 0.16) {
          for (const d of this.R() < 0.5 ? [-1, 1] : [1, -1]) {
            const l = c.lane + d;
            if (l < 0 || l >= ROAD.n) continue;
            const X = ROAD.laneX(l);
            const free =
              right.every(q => q === c || Math.abs(q.x - X) > 2.4 || q.s - c.s > c.T.ln + 16 || c.s - q.s > q.T.ln + 14) &&
              (!P || Math.abs(P.lat - X) > 2.7 || P.s - c.s > 26 || c.s - P.s > 34);
            if (free) {
              c.next = l;
              c.blink = d;
              c.bt = 1.5;
              break;
            }
          }
        }
      }
      if (c.bt > 0) {
        c.bt -= dt;
        if (c.bt <= 0 && c.next != null) {
          c.lane = c.next;
          c.next = null;
        }
      }
      if (c.hit > 0) {
        c.hit -= dt;
        c.x += c.vx * dt;
        c.vx *= Math.exp(-dt * 2.2);
        c.spin = (c.spin || 0) * Math.exp(-dt * 1.4);
      } else {
        const dx = tx - c.x;
        c.vx = damp(c.vx, clamp(dx * 0.75, -1.25, 1.25) * clamp(c.v / 8, 0, 1), 2.2, dt);
        c.x += c.vx * dt;
        if (c.blink && Math.abs(dx) < 0.2 && c.bt <= 0) c.blink = 0;
        c.spin = damp(c.spin || 0, 0, 2, dt);
      }
      const lo = ROAD.med + c.T.wd / 2 + 0.1,
        hi = ROAD.half - c.T.wd / 2 - 0.1;
      if (c.x < lo) {
        c.x = lo;
        c.vx = Math.abs(c.vx) * 0.3;
      }
      if (c.x > hi) {
        c.x = hi;
        c.vx = -Math.abs(c.vx) * 0.3;
      }
      c.yaw = damp(c.yaw, Math.atan2(c.vx, Math.max(c.v, 6)) + (c.spin || 0), 6, dt);
    }
    // Traffic never overlaps traffic. Who is pushed into somebody passes the blow on; who only comes too close makes room.
    right.sort((a, b) => a.s - b.s);
    for (let i = 0; i < right.length; i++)
      for (let j = i + 1; j < right.length && right[j].s - right[i].s < 13; j++) {
        const a = right[i],
          b = right[j];
        if ((a.hop || 0) > 1.2 || (b.hop || 0) > 1.2 || Math.abs(a.x - b.x) > 6) continue;
        const flung = a.hit > 0 || b.hit > 0 || a.hurt?.dead || b.hurt?.dead,
          hit = shunt(body(a), body(b));
        if (!hit) continue;
        a.x += hit.a.dx;
        a.s += hit.a.ds;
        b.x += hit.b.dx;
        b.s += hit.b.ds;
        if (!(hit.into > 0)) continue;
        if (!flung) {
          // The one behind lets the other go.
          a.v = Math.min(a.v, b.v);
          continue;
        }
        for (const [c, q] of [
          [a, hit.a],
          [b, hit.b],
        ]) {
          c.vx = (c.vx || 0) + q.vx;
          c.v = Math.max(0, c.v + q.vs);
          if (hit.into > 1.5 && !c.hurt?.dead) c.hit = Math.max(c.hit || 0, 0.6);
        }
        b.spin = clamp((b.spin || 0) + hit.turn, -1.2, 1.2);
        if (hit.into > 2.5) this.crashes.push({ a, b, into: hit.into, part: hit.part, on: hit.on, theirs: hit.theirs });
      }
    if (P) {
      this.cars = C.filter(c => c.keep || (c.s - P.s < 1080 && c.s - P.s > -270));
      this.populate(P.s, false);
    }
  }
  draw(s0, dt, opts) {
    const part = opts.part ?? 1,
      reach = (this.detail || 1) * (opts.zoom || 1),
      near = 26 * reach,
      middle = 80 * reach,
      used = {};
    for (const T of this.types) T.levels[2].castShadow = middle < 75;
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(0, 0, 0, 'YXZ'),
      P = new THREE.Vector3(),
      S = new THREE.Vector3(1, 1, 1),
      cnt = {};
    const wet = G.uWet.value,
      on = G.uNight.value > 0.18 || G.uFog.value.x > 0.0018;
    let gl = 0,
      sh = 0;
    const GA = this.glow.instanceColor.array;
    const addG = (x, y, z, sz, r, g, b) => {
      if (gl >= 420) return;
      M.makeScale(sz, sz, sz);
      M.setPosition(x, y, z);
      this.glow.setMatrixAt(gl, M);
      GA[gl * 3] = r;
      GA[gl * 3 + 1] = g;
      GA[gl * 3 + 2] = b;
      gl++;
    };
    const now = performance.now() / 1000,
      dry = 1 - 0.45 * wet;
    this.pool.n = this.wash.n = 0;
    const SQ = new THREE.Quaternion(),
      flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    if (this.on)
      for (const c of this.cars) {
        const T = c.T,
          n = cnt[T.id] || 0,
          own = !(c.friend || c.away),
          at = own ? between(c.s0, c.s, part) : c.s,
          cx = own ? between(c.x0, c.x, part) : c.x,
          z = -(at - s0);
        c.lift = damp(c.lift || 0, clamp(c.a || 0, -6, 2), 6, dt);
        if (n >= T.glass.instanceMatrix.count) continue;
        if (opts.see && !opts.see(cx, z, T.ln + 9)) {
          continue;
        }
        cnt[T.id] = n + 1;
        const hd = Math.atan(slopeX(at)),
          pt = Math.atan(slopeY(at));
        const bob = Math.sin(at * 0.3 + c.seed * 9) * 0.006;
        const roll = c.over || 0;
        E.set(
          (c.tip || 0) + pt * (c.dir > 0 ? 1 : -1) + (c.dir > 0 ? c.lift * 0.0055 : 0),
          (c.dir > 0 ? 0 : Math.PI) - hd - (own ? between(c.yaw0, c.yaw || 0, part) : c.yaw),
          (c.hurt ? 0 : c.dir > 0 ? 1 : 0) * (c.vx || 0) * 0.016 - roll,
        );
        Q.setFromEuler(E);
        const cy = (c.y || 0) + (c.hop || 0),
          tw = c.dir > 0 ? c.yaw || 0 : 0,
          wx = (a, b) => cx + a * Math.cos(tw) - b * Math.sin(tw),
          wz = (a, b) => z + a * Math.sin(tw) + b * Math.cos(tw);
        P.set(cx, ROAD.top + cy + Math.abs(bob), z);
        if (roll) {
          const f = lie(roll, T.wd, T.tall);
          P.set(wx(-f.x, 0), P.y + f.y, wz(-f.x, 0));
        }
        M.compose(P, Q, S);
        const D = Math.hypot(z, cx - (opts.x || 0)),
          lv = T.levels[D < near ? 0 : D < middle ? 1 : 2],
          i = used[lv.uuid] || 0;
        used[lv.uuid] = i + 1;
        T.glass.setMatrixAt(n, M);
        lv.setMatrixAt(i, M);
        lv.instanceColor.setXYZ(i, ...c.col);
        const hu = c.hurt ? shape(c.hurt) : WHOLE;
        lv.dm.setXYZW(i, ...hu);
        T.glass.dm.setXYZW(n, ...hu);
        const bl = c.blink || c.hazard ? (Math.sin(performance.now() * 0.011 + c.seed * 6) > 0 ? 1 : 0) : 0;
        lv.st.setXYZW(i, c.parked || c.hurt?.dead ? -1 : c.brake || 0, bl, c.seed, T.id == 't_cab' ? 0.15 : 1);
        if (sh < 80) {
          M.compose(P.set(cx, 0.035 + cy, z), tw ? SQ.setFromEuler(E.set(0, -tw, 0)).multiply(flat) : flat, S.set(T.wd * 1.35, T.ln * 1.14, 1));
          this.shade.setMatrixAt(sh++, M);
          S.set(1, 1, 1);
        }
        const far = Math.abs(z);
        if (far < 900) {
          const flip = c.dir > 0 ? 0 : Math.PI,
            co = Math.cos(tw + flip),
            si = Math.sin(tw + flip),
            ex = (opts.eye ?? opts.x ?? 0) - cx,
            ez = (opts.back ?? 6) - z,
            way = (ex * si - ez * co) / Math.max(1, Math.hypot(ex, ez)),
            big = T.id == 't_bus' ? 0.9 : T.id == 't_hauler' ? 0.65 : 0.68,
            { glows, pools } = lampsOf(c, {
              long: T.ln,
              wide: T.wd,
              spots: T.spots,
              high: 1.62,
              low: big,
              way,
              night: on || opts.tunnel ? 1 : 0,
              t: now,
              near: D < 150 && !!opts.beams,
            });
          const X = (a, q) => cx + a * si + q * co,
            Z = (a, q) => z - a * co + q * si;
          for (const [a, q, y, k, ...rgb] of glows) addG(X(a, q), y + cy, Z(a, q), k, ...rgb);
          for (const [a, q, l, w, ...rgb] of pools) {
            const m = rgb[3] ? this.wash : this.pool,
              i = m.n;
            if (i >= m.instanceMatrix.count || c.hop > 1) continue;
            M.compose(P.set(X(a, q), 0.05 + cy, Z(a, q)), SQ.setFromEuler(E.set(0, -(tw + flip), 0)).multiply(flat), S.set(w, l, 1));
            m.setMatrixAt(i, M);
            m.instanceColor.setXYZ(i, rgb[0] * dry, rgb[1] * dry, rgb[2] * dry);
            m.n++;
            S.set(1, 1, 1);
          }
          if (bl && c.dir > 0 && way < 0.5 && !c.hurt?.dead)
            for (const q of c.hazard ? [-1, 1] : [c.blink])
              addG(X(...blinks(T, q)), (T.spots?.back?.[1] ?? big) + cy, Z(...blinks(T, q)), 0.9, 0.8, 0.33, 0.02);
        }
        if (wet > 0.55 && far < 150 && !opts.tunnel && this.puffs.length < 150 && Math.random() < dt * (c.v * 0.42) * wet)
          this.puffs.push({
            s: c.s - c.dir * Math.cos(tw) * T.ln * 0.5,
            x: c.x - Math.sin(tw) * T.ln * 0.5 + (Math.random() - 0.5) * T.wd,
            y: 0.35,
            v: c.v * c.dir * 0.72 * Math.cos(tw),
            u: c.v * 0.72 * Math.sin(tw),
            t: 0,
            k: T.wd / 2,
          });
      }
    if (opts.player) {
      const p = opts.player;
      const turn = new THREE.Quaternion().setFromEuler(E.set(0, -p.yaw, 0)).multiply(flat),
        co = Math.cos(p.yaw),
        si = -Math.sin(p.yaw),
        gy = p.air ? 0 : p.y || 0;
      M.compose(P.set(p.lat, 0.04 + gy, 0), p.free ? turn : flat, S.set(p.wid * 1.4, p.len * 1.12, 1));
      this.shade.setMatrixAt(sh++, M);
      // and a tight one under each tyre
      for (const k in p.m.M.wheels) {
        const [x, , z] = p.m.M.wheels[k].c;
        M.compose(P.set(p.lat + x * co + z * si, 0.043 + gy, z * co - x * si), turn, S.set(p.id == 'hauler' && k[0] == 'R' ? 0.75 : 0.34, 0.62, 1));
        this.shade.setMatrixAt(sh++, M);
      }
      S.set(1, 1, 1);
    }
    for (const T of this.types)
      for (const m of [T.glass, ...T.levels]) {
        m.count = m === T.glass ? cnt[T.id] || 0 : used[m.uuid] || 0;
        m.visible = m.count > 0;
        if (!m.count) continue;
        m.instanceMatrix.needsUpdate = true;
        m.dm.needsUpdate = true;
        if (m.st) {
          m.instanceColor.needsUpdate = true;
          m.st.needsUpdate = true;
        }
      }
    if (opts.puff && wet > 0.55 && !opts.tunnel && Math.random() < dt * opts.puff.v * 0.6)
      this.puffs.push({
        s: s0 - 2.2 * Math.cos(opts.puff.free ? opts.puff.yaw : 0),
        x: opts.puff.lat - (opts.puff.free ? 2.2 * Math.sin(opts.puff.yaw) : 0) + (Math.random() - 0.5) * 1.5,
        y: 0.3,
        v: opts.puff.v * 0.7 * Math.cos(opts.puff.free ? opts.puff.yaw : 0),
        u: opts.puff.free ? opts.puff.v * 0.7 * Math.sin(opts.puff.yaw) : 0,
        t: 0,
        k: 0.8,
      });
    let k = 0;
    this.puffs = this.puffs.filter(p => (p.t += dt) < 1.15);
    for (const p of this.puffs) {
      p.s += p.v * dt;
      if (p.u) {
        p.x += p.u * dt;
        p.u *= Math.exp(-dt * 2.2);
      }
      p.v *= Math.exp(-dt * 2.2);
      if (p.chip !== undefined) {
        p.chip -= 9.8 * dt;
        p.y += p.chip * dt;
        if (p.y < 0.03) {
          p.t = 2;
          continue;
        }
      } else p.y += dt * 0.9;
      const z = p.chip !== undefined ? 1 : 1 + p.t * 3.4;
      M.makeScale(z * p.k * 1.3, z * p.k * (p.chip !== undefined ? 1.3 : 0.85), 1);
      M.setPosition(p.x, p.y + (p.chip !== undefined ? 0 : z * 0.2), -(p.s - s0));
      if (k < 240) {
        this.spray.setMatrixAt(k, M);
        this.spray.instanceColor.setXYZ(k, 0, (p.a ?? 0.3 * wet) * (1 - p.t / 1.15) * Math.min(1, p.t * 7), (p.x * 7.13 + p.k) % 1);
        k++;
      }
    }
    this.spray.count = k;
    this.spray.instanceMatrix.needsUpdate = true;
    this.spray.instanceColor.needsUpdate = true;
    // Light on the road behind while the player's car is in reverse.
    if (opts.player?.v < -0.15 && !opts.player.hurt?.dead) {
      const p = opts.player,
        co = Math.cos(p.yaw),
        si = Math.sin(p.yaw),
        a = -p.len * 0.49;
      if (this.wash.n < 60) {
        const l = a - 2;
        M.compose(P.set(p.lat + l * si, 0.05 + (p.y || 0), -l * co), SQ.setFromEuler(E.set(0, -p.yaw, 0)).multiply(flat), S.set(p.wid * 1.9, 5, 1));
        this.wash.setMatrixAt(this.wash.n, M);
        this.wash.instanceColor.setXYZ(this.wash.n++, 0.24 * dry, 0.24 * dry, 0.23 * dry);
        S.set(1, 1, 1);
      }
    }
    if (opts.player && opts.lit && opts.braking) {
      const p = opts.player,
        a = -p.len * 0.485 - 1.3;
      M.compose(
        P.set(p.lat + a * Math.sin(p.yaw), 0.05 + (p.y || 0), -a * Math.cos(p.yaw)),
        SQ.setFromEuler(E.set(0, -p.yaw, 0)).multiply(flat),
        S.set(p.wid * 1.8, 3.8, 1),
      );
      if (this.wash.n < 60) {
        this.wash.setMatrixAt(this.wash.n, M);
        this.wash.instanceColor.setXYZ(this.wash.n++, 0.075 * dry, 0.005, 0.003);
      }
      S.set(1, 1, 1);
    }
    for (const m of [this.pool, this.wash]) {
      m.count = m.n;
      m.visible = m.n > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
    this.glow.count = gl;
    this.glow.instanceMatrix.needsUpdate = true;
    this.glow.instanceColor.needsUpdate = true;
    // Beams: the player's two, and those of the nearest cars that face or pass us.
    let nb = 0;
    const thick = opts.beams ? (on ? 1 : 0) * clamp(0.007 + G.uFog.value.x * 48 + wet * 0.025 + G.uSnow.value * 0.02, 0, 0.22) : 0;
    this.air.value = thick;
    if (thick > 0) {
      const put = (x, y, z, yaw, w) => {
        for (const q of [-1, 1]) {
          if (nb >= 44) return;
          const co = Math.cos(yaw),
            si = Math.sin(yaw);
          M.compose(P.set(x + q * w * co, y, z + q * w * si), Q.setFromEuler(E.set(-0.018, -yaw, 0)), S.set(1, 1, 1));
          this.shine.setMatrixAt(nb++, M);
        }
      };
      const me = opts.lit;
      if (me) {
        const f = (me.len / 2) * 0.94;
        put(me.lat + Math.sin(me.yaw) * f, 0.66 + (me.y || 0), -Math.cos(me.yaw) * f, me.free ? me.yaw : Math.sin(me.yaw), me.wid * 0.36);
      }
      for (const c of this.cars.filter(
        c => Math.abs(c.s - s0) < 75 && Math.abs(c.x - (opts.x || 0)) < 75 && !(c.hurt && c.hurt.dead) && !c.over && !c.parked,
      )) {
        const yaw = (c.yaw || 0) + (c.dir < 0 ? Math.PI : 0),
          f = (c.T.ln / 2) * 0.96;
        put(c.x + Math.sin(yaw) * f, 0.68 + (c.y || 0) + (c.hop || 0), -(c.s - s0) - Math.cos(yaw) * f, yaw, c.T.wd * 0.36);
      }
    }
    this.shine.count = nb;
    this.shine.visible = nb > 0;
    if (nb) this.shine.instanceMatrix.needsUpdate = true;
    this.shadeN = sh;
    this.shade.count = sh;
    this.shade.instanceMatrix.needsUpdate = true;
  }
}
