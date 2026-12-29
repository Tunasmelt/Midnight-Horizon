// The player's car: driving model, collisions, working cockpit, and every camera.
import * as THREE from 'three';
import { shunt, weight } from './shunt.js';
import { G, ROAD, bend, clamp, lerp, damp, sstep, mod, slopeX, slopeY, curvature, prog, rng, BEND_GLSL } from './core.js';
import { LIGHT } from './light.js';
import { CLASSIC_CARS } from './classics.js';
import { newDrive, stepDrive, setupFor, axleTurn, wheelTurn } from './drive.js';
import { presetSetup, slideOf } from './presets.js';
import { between, follow } from './motion.js';
import { Glass } from './glass.js';
import { Cabin, drawScreen, drawKeys, hangMirrors, hangWipers, layWipers, glassUniforms } from './car/cockpit.js';
import { steered, blur, rubber, pressing } from './wheels.js';
import { Marks } from './marks.js';
import { CRUSH_VERT, CRUSH_FRAG, CAKE_FRAG, HOOD_VERT } from './car/crush.js';
import { newHurt, shape, sprung, ownLimp, gone } from './city/wreck.js';
import { fitOut } from './car/fitout.js';
import { tuned, extras } from './purse.js';
/** Paint and glass as the light mix says. A burnt car stays dull. */
const glossy = (m, burnt) => {
  for (const q of m.paint) {
    q.clearcoatRoughness = LIGHT.coatRough;
    q.clearcoat = burnt ? 0.05 : Math.max(0.01, LIGHT.coat);
    q.roughness = burnt ? 0.95 : LIGHT.paintRough;
    if (!burnt && m.finish) Object.assign(q, m.finish(LIGHT));
    else q.metalness = 0.2;
  }
};
export const CARS = {
  sedan: {
    name: 'Meridian 80',
    kind: 'Midsize sedan, 1984',
    mass: 1.3,
    paint: [0.36, 0.33, 0.27],
    trim: [1.75, 1.45, 1.15],
    eng: [4, 46, 0.5],
    style: 'classic',
    eye: [0, 0.285, 0.5],
    dash: '#ffb35c',
  },
  wagon: {
    name: 'Overland Estate',
    kind: 'Family wagon, 1983',
    mass: 1.5,
    paint: [0.03, 0.14, 0.17],
    trim: [1.5, 1.3, 1.1],
    eng: [6, 40, 0.55],
    style: 'classic',
    eye: [0, 0.285, 0.5],
    dash: '#9fe08a',
  },
  muscle: {
    name: 'Carrow 429',
    kind: 'Big-block coupe, 1971',
    mass: 1.6,
    paint: [0.45, 0.05, 0.02],
    trim: [1.35, 1.25, 1.2],
    eng: [8, 34, 0.95],
    style: 'classic',
    eye: [0, 0.31, 0.5],
    dash: '#ffe2b0',
  },
  touring: {
    name: 'Kaido GT',
    kind: 'Touring sedan, 1986',
    mass: 1.2,
    paint: [0.42, 0.015, 0.02],
    trim: [1.4, 1.4, 1.55],
    eng: [4, 56, 0.6],
    style: 'digital',
    eye: [0, 0.285, 0.47],
    dash: '#59e3c2',
  },
  compact: {
    name: 'Pico 95',
    kind: 'City runabout, 1995',
    mass: 1,
    paint: [0.02, 0.22, 0.26],
    trim: [1.5, 1.5, 1.55],
    eng: [4, 60, 0.42],
    style: 'classic',
    eye: [0, 0.27, 0.46],
    dash: '#ff9a4a',
  },
  cab: {
    name: 'Checker Nightline',
    kind: 'Retired taxi, 1962',
    mass: 1.7,
    paint: null,
    trim: [1.6, 1.3, 1.05],
    eng: [6, 36, 0.6],
    style: 'classic',
    eye: [0, 0.29, 0.52],
    dash: '#ffd27a',
  },
  hauler: {
    name: 'Lowland Boxer',
    kind: 'Cab-over delivery truck, 1990',
    mass: 3.2,
    paint: [0.62, 0.6, 0.56],
    trim: [1.5, 1.45, 1.35],
    eng: [4, 28, 1],
    style: 'classic',
    eye: [0, 0.33, 0.55],
    dash: '#ffb35c',
  },
  concept: {
    name: 'Halcyon One',
    kind: 'Centre-seat concept',
    mass: 1.2,
    paint: [0.3, 0.012, 0.02],
    trim: [1, 1, 1],
    eng: [0, 90, 0.4],
    style: 'modern',
    eye: [0, 0.225, 0.44],
    dash: '#ff9d3c',
  },
  bantam: {
    name: 'Bantam 67',
    kind: 'Tiny town car, 1967',
    mass: 0.75,
    paint: [0.62, 0.04, 0.03],
    trim: [1.5, 1.4, 1.3],
    eng: [4, 62, 0.4],
    style: 'classic',
    eye: [0, 0.27, 0.46],
    dash: '#ffd27a',
  },
  rally: {
    name: 'Corso A89',
    kind: 'Rally hatchback, 1989',
    mass: 1.15,
    paint: [0.46, 0.45, 0.41],
    trim: [1.4, 1.4, 1.45],
    eng: [4, 58, 0.75],
    style: 'digital',
    eye: [0, 0.285, 0.47],
    dash: '#ff7a4a',
  },
  drover: {
    name: 'Drover 85',
    kind: 'Farm pickup, 1985',
    mass: 2,
    paint: [0.05, 0.13, 0.22],
    trim: [1.5, 1.35, 1.15],
    eng: [8, 32, 0.8],
    style: 'classic',
    eye: [0, 0.3, 0.5],
    dash: '#ffc36a',
  },
  trail: {
    name: 'Mesa Long 4x4',
    kind: 'Expedition 4x4, 1988',
    mass: 2.1,
    paint: [0.4, 0.36, 0.24],
    trim: [1.45, 1.4, 1.25],
    eng: [6, 34, 0.7],
    style: 'classic',
    eye: [0, 0.3, 0.5],
    dash: '#9fe08a',
  },
  van: {
    name: 'Harbour Van',
    kind: 'Panel van, 1995',
    mass: 2.3,
    paint: [0.36, 0.37, 0.37],
    trim: [1.5, 1.5, 1.45],
    eng: [4, 36, 0.8],
    style: 'classic',
    eye: [0, 0.31, 0.52],
    dash: '#ffb35c',
  },
  rod: {
    name: 'Ember 33',
    kind: 'Hot rod, 1933',
    mass: 1.1,
    paint: [0.02, 0.03, 0.035],
    trim: [1.4, 1.15, 1],
    eng: [8, 40, 1],
    style: 'classic',
    eye: [0, 0.27, 0.46],
    dash: '#ffe2b0',
  },
  medic: {
    name: 'Night Medic',
    kind: 'Ambulance, 1995',
    mass: 2.6,
    paint: null,
    trim: [1.5, 1.5, 1.5],
    eng: [8, 34, 0.75],
    style: 'digital',
    eye: [0, 0.31, 0.52],
    dash: '#59e3c2',
  },
  patrol: {
    name: 'Riverside Patrol',
    kind: 'Police sedan, 1988',
    mass: 1.7,
    paint: null,
    trim: [1.45, 1.4, 1.35],
    eng: [8, 42, 0.8],
    style: 'digital',
    eye: [0, 0.285, 0.5],
    dash: '#6fb4ff',
  },
  astral: {
    name: 'Astral P95',
    kind: 'Prototype supercar, 1995',
    mass: 1.25,
    paint: [0.6, 0.2, 0.01],
    trim: [1.2, 1.2, 1.25],
    eng: [12, 70, 0.9],
    style: 'digital',
    eye: [0, 0.27, 0.46],
    dash: '#ff9d3c',
  },
};
/** Everything that can be driven: these and the classic cars. */
export const GARAGE = { ...CARS, ...CLASSIC_CARS };
export const PAINTS = [
  ['Factory', null],
  ['Bone', [0.7, 0.66, 0.56]],
  ['Ink', [0.012, 0.014, 0.02]],
  ['Oxblood', [0.28, 0.012, 0.016]],
  ['Petrol', [0.012, 0.13, 0.16]],
  ['Marigold', [0.72, 0.33, 0.02]],
  ['Moss', [0.07, 0.13, 0.05]],
  ['Fog', [0.32, 0.36, 0.4]],
  ['Rose', [0.55, 0.16, 0.2]],
  ['Midnight', [0.012, 0.025, 0.11]],
];
const RINGS = 24;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** what is drawn part-way between two steps: on the car, and on its driving model */
const SEEN = ['s', 'lat', 'yaw', 'v', 'a', 'steer', 'rpm', 'y', 'tip'],
  SEEN_D = ['wheel', 'pitch', 'roll', 'heave', 'ay'];
export class Player {
  constructor(world, traffic) {
    this.w = world;
    this.t = traffic;
    this.scene = new THREE.Scene();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);
    this.models = {};
    Object.assign(this, {
      dryT: 99,
      s: 0,
      lat: 0,
      v: 0,
      yaw: 0,
      vx: 0,
      steer: 0,
      len: 4.9,
      wid: 1.8,
      odo: 0,
      a: 0,
      thr: 0,
      brk: 0,
      rpm: 0.2,
      gear: 1,
      assist: true,
      cruise: true,
      ghost: false,
      steerHelp: 1,
      curveHelp: 0.85,
      setups: {},
      hits: 0,
      y: 0,
      tip: 0,
      free: false,
      contact: 0,
      slip: 0,
      trauma: 0,
      vWorld: 0,
      set: 0,
    });
    this.pitch = 0;
    this.roll = 0;
    this.heave = 0;
    this.events = [];
    this.hurt = newHurt();
    this.hurtU = { value: new THREE.Vector4(0, 0, 0, 0) };
    this.cake = { snow: 0, dust: 0 };
    this.cakeU = { value: new THREE.Vector2() };
    this.liftU = { value: 0 };
    this.lost = [];
    // light rig for the car only: sun with its own tight shadow map, passing street lamps, dash glow
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -3.6;
    c.right = c.top = 3.6;
    c.near = 1;
    c.far = 30;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.012;
    this.root.add(this.sun, this.sun.target);
    this.lamps = [0, 1, 2].map(() => {
      const l = new THREE.PointLight(0xffffff, 0, 60, 1.6);
      this.root.add(l);
      return l;
    });
    this.dashL = new THREE.PointLight(0xffaa66, 0, 1.6, 1.8);
    this.body.add(this.dashL);
    this.fill = new THREE.HemisphereLight(0xffffff, 0x222222, 0.05);
    this.scene.add(this.fill);
    this.gc = this.canvas(1024, 384);
    this.uc = this.canvas(768, 848);
    this.scrU = { uScr: { value: 1 } };
    this.glass = new Glass();
    this.marks = new Marks(world.scene);
    world.onRoute = () => this.marks.clear();
    this.effects = { blur: 1, marks: 1 };
    this.wip = { mode: 4, tau: 99, prev: 99, sw: 1.2, T: 99, active: false };
    this.cab = { temp: 21, fan: 2, ac: true, mode: 'face', defog: false, fogged: 0, frost: 0, inT: 18 };
    this.unit = 'kmh';
    this.gauge = 'auto';
    this.lights = 'auto';
    this.hazard = false;
    this.blink = 0;
    this.dome = false;
  }
  canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { c, x: c.getContext('2d'), t, w, h };
  }
  /** Bodywork that can fold. Everything on the outside of the car uses it; the cabin does not. */
  folds(mat, key, half, o = {}) {
    return bend(mat, 'FLIPY', {
      ...o,
      glass: key == 'g',
      key: key + 'x',
      noHook: true,
      uniforms: {
        ...o.uniforms,
        uHood: { value: o.hood || new THREE.Vector4(0, 0, 0, 0) },
        uLift: this.liftU,
        uHurt: this.hurtU,
        uCake: this.cakeU,
        uHalfC: { value: half },
      },
      vpars: CRUSH_VERT + HOOD_VERT + 'uniform vec4 uHurt;uniform vec2 uHalfC;varying vec3 vCp;varying float vCk,vCs;',
      vmain:
        'vCp=position;vHood=0.;vCk=crushAt(position,uHurt,uHalfC);vCs=1.-step(-.0005,uHurt.x);if(vCk>.002)transformed=crushBy(transformed,vCk,uHalfC);if(uLift>.001){vHood=hoodAt(position,uHalfC);if(vHood>0.)transformed=hoodBy(transformed,min(uLift,1.)*.5*vHood);}',
      fpars:
        (o.fpars || '') + CRUSH_FRAG + CAKE_FRAG + 'varying float vHood;uniform float uLift;uniform vec2 uCake,uHalfC;varying vec3 vCp;varying float vCk,vCs;',
      color:
        'if(uLift>1.5&&vHood>.6)discard;if(shedAt(vCp,vCk,uHalfC))discard;' +
        (o.color || '') +
        (key == 'g'
          ? 'if(vCk>.3)diffuseColor.a*=1.-.8*smoothstep(.3,.55,vCk);'
          : 'if(vCk>.002||vCs>.5)diffuseColor.rgb=crushCol(diffuseColor.rgb,vCp,vCk,vCs);') +
        'float ck=0.;if(uCake.x+uCake.y>.01){vec2 q=cakeOn(vCp,uCake,uHalfC);ck=max(q.x,q.y*.6);diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.34,.22,.13),q.y),vec3(.78,.82,.88),q.x);' +
        (key == 'g' ? 'diffuseColor.a=mix(diffuseColor.a,1.,ck);' : '') +
        '}',
      rough: 'roughnessFactor=mix(roughnessFactor,.92,ck);metalnessFactor*=1.-ck;',
      // A lamp mirrored in paint or glass shines, but it does not burn a hole in the picture.
      post:
        key == 'paint' || key == 'g'
          ? '{float m=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(m>.9)outgoingLight*=(.9+(m-.9)/(1.+(m-.9)*1.4))/m;}'
          : undefined,
      normal: 'if(vCk>.002)normal=normalize(normal+crushBump(vCp,vCk));',
      emissive: 'totalEmissiveRadiance*=(1.-.7*ck)*(1.-smoothstep(.4,.6,vCk))*(1.-vCs);',
    });
  }
  /** Shows the damage on the car, or a clean car. */
  dent() {
    const h = this.clean ? newHurt() : this.hurt;
    if (this.clean) this.cakeU.value.set(0, 0);
    this.hurtU.value.set(...shape(h));
    this.open = this.clean ? 0 : sprung(h);
    this.off = !this.clean && gone(h).includes('bonnet');
    if (h.all == 0) this.lost = [];
    this.wsU && (this.wsU.uCrack.value = h.dead ? 1 : clamp((Math.max(h.at[0], h.at[1]) - 0.25) * 1.35));
    if (this.m && !!this.m.burnt != h.dead) {
      this.m.burnt = h.dead;
      glossy(this.m, h.dead);
    }
  }
  /** The light mix on this car's paint and glass. */
  gloss() {
    for (const m of Object.values(this.models)) glossy(m, !!m.burnt);
  }
  mend() {
    this.hurt = newHurt();
    this.flat = [];
    this.dent();
  }
  async load(id) {
    if (this.models[id]) return this.models[id];
    prog.t++;
    const [g, meta] = await Promise.all([this.w.L.loadAsync(`assets/${id}.glb`), this.meta || (this.meta = fetch('assets/cars.json').then(r => r.json()))]);
    prog.n++;
    prog.cb && prog.cb(prog.n / prog.t);
    return (this.models[id] = this.assemble(id, g.scene, meta[id]));
  }
  assemble(id, sc, M) {
    const C = GARAGE[id],
      grp = new THREE.Group();
    const mdl = { id, M, C, grp, under: new THREE.Group(), wheels: {}, paint: [], tail: [], head: [], blink: [], glass: [], int: [], ext: [] };
    const ms = [],
      half = new THREE.Vector2(M.dim[0] / 2, M.len / 2);
    const W = M.windshield,
      nose = W && W.lo[2] + M.len / 2,
      hood = W && id != 'rod' && nose > 0.95 && M.dim[1] < 1.75 ? new THREE.Vector4(W.lo[2] + 0.06, W.lo[1] - 0.02, W.lo[1] - 0.26, M.dim[0] * 0.36) : null;
    // Under the bonnet: a dark engine, out of sight until it opens.
    if (hood) {
      const e = new THREE.Mesh(
        new THREE.BoxGeometry(M.dim[0] * 0.6, 0.26, nose * 0.5),
        bend(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.8, metalness: 0.4 }), 'FLIPY', { key: 'engine', noHook: true }),
      );
      e.position.set(0, W.lo[1] - 0.44, W.lo[2] - nose * 0.24);
      grp.add(e);
      mdl.engine = e;
    }
    sc.traverse(o => {
      if (o.isMesh) ms.push(o);
    });
    for (const m of ms) {
      let n = m;
      while (n && !(n.userData && n.userData.name) && !/¦/.test(n.name)) n = n.parent;
      const name = (n && (n.userData.name || n.name)) || m.name,
        role = name.split('¦')[0];
      const src = m.material;
      let mat;
      m.updateWorldMatrix(true, false);
      const base = () =>
        new THREE.MeshStandardMaterial({
          map: src.map,
          normalMap: src.normalMap,
          color: src.color,
          roughness: src.roughnessMap ? 1 : Math.max(0.25, src.roughness),
          metalness: src.metalnessMap ? 0.8 : Math.min(0.6, src.metalness),
          roughnessMap: src.roughnessMap,
          metalnessMap: src.metalnessMap,
          side: THREE.DoubleSide,
          emissive: src.emissive,
          emissiveMap: src.emissiveMap,
          emissiveIntensity: 0.6,
        });
      if (role == 'paint') {
        mat = new THREE.MeshPhysicalMaterial({
          map: src.map,
          color: 0xffffff,
          roughness: LIGHT.paintRough,
          metalness: 0.2,
          clearcoat: Math.max(0.01, LIGHT.coat),
          clearcoatRoughness: LIGHT.coatRough,
          side: THREE.DoubleSide,
        });
        const k = this.meanLum(src.map);
        const U = {
          uPt: { value: new THREE.Vector4(0.5, 0.5, 0.5, 1) },
          uMean: { value: k },
          uRoom: { value: 0 },
          uStripe: { value: 0 },
          uStripeC: { value: new THREE.Vector4(0, 0, 0, 0) },
          uFin: { value: new THREE.Vector2(0, 0) },
          uPane: { value: new THREE.Vector4(...(W ? [W.lo[2], W.lo[1], W.hi[1], M.dim[0] / 2] : [-9, 9, 9, 9])) },
        };
        mat.userData.U = U;
        this.folds(mat, 'paint', half, {
          hood,
          uniforms: U,
          fpars: 'uniform vec4 uPt,uPane;uniform float uMean,uRoom,uStripe;uniform vec4 uStripeC;uniform vec2 uFin;',
          color:
            '{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 c=uPt.rgb*clamp(l/uMean,.35,1.7);diffuseColor.rgb=mix(diffuseColor.rgb,c,uPt.a);if(uStripe>.5){float q=abs(abs(vCp.x)-.21),f=fwidth(vCp.x)+.002,k=1.-smoothstep(.115-f,.115+f,q);diffuseColor.rgb=mix(diffuseColor.rgb,uStripeC.a>.5?uStripeC.rgb:dot(uPt.rgb,vec3(.33))>.3?vec3(.025):vec3(.72,.7,.64),k);}if(uFin.x>.5){vec3 pv=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));float pf=pow(1.-abs(dot(pv,normalize(vViewPosition))),1.6);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb.brg*.8+vec3(.09,.07,.12),pf*.75);}if(uRoom>.5&&vCp.z>uPane.x+.03&&vCp.y>uPane.y-.08&&abs(vCp.x)<uPane.w-.02)diffuseColor.rgb=vec3(.03,.03,.032);}',
        });
        mdl.paint.push(mat);
      } else if (role == 'windshield') {
        mdl.ws = m;
        mat = null;
      } else if (role == 'glass' || role == 'lens') {
        mat = new THREE.MeshPhysicalMaterial({
          color: 0x11161a,
          roughness: 0.12,
          metalness: 0,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.folds(mat, 'g', half);
        mdl.glass.push(mat);
      } else if (/^wheel_/.test(role)) mat = this.wheelMaterial(base());
      else {
        mat = base();
        if (role == 'int' || role == 'steer') {
          mat.color.setRGB(C.trim[0] * src.color.r, C.trim[1] * src.color.g, C.trim[2] * src.color.b);
          mat.roughness = Math.max(0.75, mat.roughness);
        }
        if (role == 'head' || role == 'tail' || role == 'blink') {
          mat.emissive.set(role == 'head' ? 0xfff0d0 : role == 'tail' ? 0xff1408 : 0xff7a08);
          mat.emissiveMap = src.map;
          mat.emissiveIntensity = 0;
          mdl[role].push(mat);
        }
        if (role == 'int' || role == 'steer') bend(mat, 'FLIPY', { key: 'cab', noHook: true, fill: 2.2 });
        else this.folds(mat, 'c', half);
      }
      const mesh = new THREE.Mesh(m.geometry, mat || new THREE.MeshBasicMaterial());
      mesh.name = role;
      mesh.castShadow = role != 'glass' && role != 'windshield' && role != 'lens';
      mesh.receiveShadow = mesh.castShadow;
      if (role == 'windshield') mdl.wsMesh = mesh;
      if (/^wheel_/.test(role)) {
        const k = role.slice(6);
        let w = mdl.wheels[k];
        if (!w) {
          w = mdl.wheels[k] = { g: new THREE.Group(), sp: new THREE.Group() };
          w.g.position.fromArray(M.wheels[k].c);
          w.r = M.wheels[k].r;
          w.g.add(w.sp);
          mdl.under.add(w.g);
        }
        w.sp.add(mesh);
      } else if (role == 'steer') {
        if (!mdl.steer) {
          mdl.steer = new THREE.Group();
          mdl.steer.position.fromArray(M.steer);
          mdl.tilt = new THREE.Group();
          const tl = Math.atan2(M.steerS[2] - 0.03, M.steerS[1]);
          mdl.tilt.rotation.x = -tl;
          mdl.spin = new THREE.Group();
          const un = new THREE.Group();
          un.rotation.x = tl;
          mdl.steer.add(mdl.tilt);
          mdl.tilt.add(mdl.spin);
          mdl.spin.add(un);
          mdl.un = un;
          grp.add(mdl.steer);
        }
        mdl.un.add(mesh);
      } else {
        grp.add(mesh);
        if (role == 'int') mdl.int.push(mesh);
        else mdl.ext.push(mesh);
      }
    }
    this.squareWheels(mdl);
    if (id == 'concept') this.fitTyres(mdl);
    this.runTogether(mdl);
    this.fitGlass(mdl);
    this.cockpit(mdl);
    // stand-in that drops the car's shadow onto the world
    mdl.shadow = new THREE.Group();
    const sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    for (const e of mdl.ext)
      if (e.castShadow) {
        const q = new THREE.Mesh(e.geometry, sm);
        q.castShadow = true;
        q.frustumCulled = false;
        mdl.shadow.add(q);
      }
    {
      const L = M.len,
        W = Math.min(M.dim[0], 2.3) * 0.82,
        y = (M.wheels.FL ? M.wheels.FL.c[1] : 0.3) * (id == 'hauler' ? 2 : 0.95);
      const g = new THREE.BoxGeometry(W * 0.9, 0.03, (M.wheels.FL ? M.wheels.RL.c[2] - M.wheels.FL.c[2] : L * 0.6) * 0.74);
      g.translate(0, y, 0);
      const a = new THREE.Mesh(g, sm);
      a.castShadow = true;
      a.frustumCulled = false;
      mdl.shadow.add(a);
      const b = new THREE.Mesh(g, bend(new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 1 }), 'FLIPY', { key: 'c', noHook: true }));
      b.castShadow = true;
      if (id != 'concept') grp.add(b);
    }
    mdl.shadow.add(this.wheelShadow(mdl, sm));
    if (id == 'concept') this.tailBar(mdl);
    this.recolor(mdl, null);
    return mdl;
  }
  /** the concept has no visible rear lamps, so lay a light bar and a dark diffuser over its tail, shaped to the bodywork */
  tailBar(m) {
    const bin = (y0, x0) => {
      let z = 0;
      for (const q of m.ext) {
        if (q.name != 'paint') continue;
        const P = q.geometry.getAttribute('position');
        for (let i = 0; i < P.count; i++)
          if (P.getZ(i) > 1.5 && Math.abs(P.getY(i) - y0) < 0.06 && Math.abs(Math.abs(P.getX(i)) - x0) < 0.12) z = Math.max(z, P.getZ(i));
      }
      return z;
    };
    const strip = (y0, y1, X, o, mat) => {
      const N = 24,
        p = [],
        I = [];
      for (let i = 0; i <= N; i++) {
        const x = lerp(-X, X, i / N);
        for (const y of [y0, y1]) p.push(x, y, this.tz(bin, y, Math.abs(x)) + o);
      }
      for (let i = 0; i < N; i++) {
        const a = i * 2;
        I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
      g.setIndex(I);
      g.computeVertexNormals();
      const q = new THREE.Mesh(g, bend(mat, 'FLIPY', { key: 'c', noHook: true }));
      q.receiveShadow = true;
      m.grp.add(q);
      return q;
    };
    const blk = () => new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide });
    strip(0.75, 0.835, 1.02, 0.012, blk());
    strip(0.24, 0.5, 0.98, 0.016, blk());
    const lm = new THREE.MeshStandardMaterial({ color: 0x5a0606, roughness: 0.25, emissive: 0xff1408, emissiveIntensity: 0, side: THREE.DoubleSide });
    m.tail.push(lm);
    strip(0.775, 0.81, 0.98, 0.018, lm);
  }
  tz(bin, y, x) {
    const a = Math.floor(x / 0.2) * 0.2,
      c = this._tz || (this._tz = {});
    const f = (yy, xx) => c[yy + '|' + xx.toFixed(1)] ?? (c[yy + '|' + xx.toFixed(1)] = bin(yy, xx));
    return lerp(f(y, a), f(y, a + 0.2), (x - a) / 0.2);
  }
  /** the concept's tyres came as part of the body, with a flat spot. Drop them and fit round ones that turn with the rims. */
  fitTyres(mdl) {
    const spots = Object.values(mdl.M.wheels).map(w => w.c);
    for (const q of mdl.ext.filter(q => q.name == 'misc')) {
      const P = q.geometry.getAttribute('position');
      let near = 0;
      for (let i = 0; i < P.count; i++) if (spots.some(c => Math.abs(P.getX(i) - c[0]) < 0.32 && Math.hypot(P.getY(i) - c[1], P.getZ(i) - c[2]) < 0.46)) near++;
      if (near / P.count > 0.97) {
        mdl.grp.remove(q);
        mdl.ext.splice(mdl.ext.indexOf(q), 1);
      }
    }
    const rubber = bend(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.86 }), 'FLIPY', { key: 'c', noHook: true });
    for (const k in mdl.wheels) {
      const w = mdl.wheels[k],
        rim = w.r,
        r = mdl.M.wheels[k].c[1],
        half = k[0] == 'F' ? 0.125 : 0.15;
      const side = [
        [rim * 0.97, half * 0.86],
        [rim * 1.03, half * 0.98],
        [lerp(rim, r, 0.55), half * 1.05],
        [r * 0.975, half * 0.95],
        [r * 0.997, half * 0.78],
        [r, half * 0.5],
        [r, half * 0.16],
        [r * 0.986, half * 0.13],
      ];
      const profile = [
        ...side,
        ...side
          .slice()
          .reverse()
          .map(([a, x]) => [a, -x]),
      ].map(([a, x]) => new THREE.Vector2(a, x));
      const g = new THREE.LatheGeometry(profile, 56);
      g.rotateZ(Math.PI / 2);
      const q = new THREE.Mesh(g, rubber);
      q.material.side = THREE.DoubleSide;
      q.castShadow = q.receiveShadow = true;
      w.sp.add(q);
      w.r = r;
    }
  }
  /** A wheel's own colours when it stands, and the rings they run together into when it spins. */
  wheelMaterial(mat) {
    const U = {
      uRing: { value: Array.from({ length: RINGS }, () => V(0.05, 0.05, 0.05)) },
      uBlur: { value: 0 },
      uTyre: { value: 1 },
      uRim: { value: new THREE.Vector4(0, 0, 0, 0) },
    };
    mat.userData.U = U;
    return (
      bend(mat, 'FLIPY', {
        key: 'wheel',
        noHook: true,
        uniforms: U,
        vpars: 'varying vec3 vAt;',
        vmain: 'vAt=position;',
        fpars: `varying vec3 vAt;uniform vec3 uRing[${RINGS}];uniform float uBlur,uTyre;uniform vec4 uRim;`,
        color: `if(uBlur>0.){float q=clamp(length(vAt.yz)/uTyre*${RINGS}.-.5,0.,${RINGS - 1}.);int i=int(q);diffuseColor.rgb=mix(diffuseColor.rgb,mix(uRing[i],uRing[min(i+1,${RINGS - 1})],q-float(i)),uBlur);}if(uRim.a>.5){float rr=length(vAt.yz)/uTyre,l=dot(diffuseColor.rgb,vec3(.33)),k=smoothstep(.76,.7,rr)*smoothstep(.012,.05,l);diffuseColor.rgb=mix(diffuseColor.rgb,uRim.rgb*clamp(.35+l*2.2,.4,1.5),k);}`,
      }) || mat
    );
  }
  /** Looks at each wheel from outside and averages its colour round every ring from hub to tread. */
  runTogether(mdl) {
    const R = rng(11),
      lin = v => Math.pow(v / 255, 2.2),
      read = t => {
        if (!t?.image) return null;
        if (t.userData.seen) return t.userData.seen;
        try {
          const c = document.createElement('canvas');
          c.width = c.height = 256;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(t.image, 0, 0, 256, 256);
          return (t.userData.seen = x.getImageData(0, 0, 256, 256).data);
        } catch (e) {
          return null;
        }
      };
    for (const k in mdl.wheels) {
      const w = mdl.wheels[k],
        out = Math.sign(mdl.M.wheels[k].c[0]),
        SPOKES = 40,
        seen = new Float32Array(RINGS * SPOKES).fill(-9),
        rgb = new Float32Array(RINGS * SPOKES * 3);
      for (const q of w.sp.children) {
        const g = q.geometry,
          P = g.getAttribute('position'),
          T = g.getAttribute('uv'),
          I = g.index,
          n = I ? I.count : P.count,
          m = q.material,
          px = read(m.map),
          at = i => (I ? I.getX(i) : i);
        for (let i = 0; i < n; i += 3) {
          const v = [at(i), at(i + 1), at(i + 2)],
            Y = v.map(j => P.getY(j)),
            Z = v.map(j => P.getZ(j)),
            X = v.map(j => P.getX(j) * out);
          const area = Math.abs((Y[1] - Y[0]) * (Z[2] - Z[0]) - (Y[2] - Y[0]) * (Z[1] - Z[0])) / 2;
          for (let t = Math.min(80, 2 + (area / (w.r * w.r)) * 2600) | 0; t > 0; t--) {
            let a = R(),
              b = R();
            if (a + b > 1) {
              a = 1 - a;
              b = 1 - b;
            }
            const f = [1 - a - b, a, b],
              mixed = A => A[0] * f[0] + A[1] * f[1] + A[2] * f[2],
              y = mixed(Y),
              z = mixed(Z),
              x = mixed(X);
            const ring = Math.min(RINGS - 1, ((Math.hypot(y, z) / w.r) * RINGS) | 0),
              c = ring * SPOKES + Math.min(SPOKES - 1, (((Math.atan2(z, y) / Math.PI + 1) / 2) * SPOKES) | 0);
            if (x <= seen[c]) continue;
            seen[c] = x;
            let col = [1, 1, 1];
            if (px && T) {
              const wrap = u => ((u % 1) + 1) % 1,
                o = (((wrap(mixed(v.map(j => T.getY(j)))) * 255) | 0) * 256 + ((wrap(mixed(v.map(j => T.getX(j)))) * 255) | 0)) * 4;
              col = [lin(px[o]), lin(px[o + 1]), lin(px[o + 2])];
            }
            rgb.set([col[0] * m.color.r, col[1] * m.color.g, col[2] * m.color.b], c * 3);
          }
        }
      }
      const ring = [];
      for (let r = 0; r < RINGS; r++) {
        const s = V();
        let n = 0;
        for (let c = r * SPOKES; c < (r + 1) * SPOKES; c++)
          if (seen[c] > -9) {
            s.x += rgb[c * 3];
            s.y += rgb[c * 3 + 1];
            s.z += rgb[c * 3 + 2];
            n++;
          }
        ring.push(n ? s.divideScalar(n) : ring[r - 1] || V(0.05, 0.05, 0.05));
      }
      w.look = [];
      for (const q of w.sp.children) {
        const U = q.material.userData.U;
        if (U) {
          U.uRing.value = ring;
          U.uTyre.value = w.r;
          w.look.push(U);
        }
      }
      // Open spokes let you see through, so a thin disc closes the gaps once they run together.
      if (mdl.id == 'concept') {
        let far = 0,
          rim = 0;
        for (const q of w.sp.children)
          if (q.geometry.type != 'LatheGeometry') {
            q.geometry.computeBoundingBox();
            const B = q.geometry.boundingBox;
            far = Math.max(far, out > 0 ? B.max.x : -B.min.x);
            rim = Math.max(rim, B.max.y);
          }
        const mat = this.wheelMaterial(
            new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
          ),
          U = mat.userData.U;
        U.uRing.value = ring.map((c, i) => (i < 3 ? ring[4] : c).clone().multiplyScalar(0.13).addScalar(0.006));
        U.uTyre.value = w.r;
        U.uBlur.value = 1;
        const g = new THREE.CircleGeometry(rim * 0.985, 40);
        g.rotateY(Math.PI / 2);
        g.translate(out * (far + 0.002), 0, 0);
        w.disc = new THREE.Mesh(g, mat);
        w.disc.visible = false;
        w.disc.renderOrder = 2;
        w.g.add(w.disc);
      }
    }
  }
  /** Round stand-ins, so the tyres have a shadow where they stand. */
  wheelShadow(mdl, mat) {
    const all = [];
    for (const k in mdl.wheels) {
      const c = mdl.M.wheels[k].c,
        r = mdl.wheels[k].r,
        g = new THREE.CylinderGeometry(r * 0.98, r * 0.98, mdl.id == 'hauler' && k[0] == 'R' ? 0.44 : 0.19, 18).toNonIndexed();
      g.rotateZ(Math.PI / 2);
      g.translate(...c);
      all.push(...g.getAttribute('position').array);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
    const q = new THREE.Mesh(g, mat);
    q.castShadow = true;
    q.frustumCulled = false;
    return q;
  }
  /** some front wheels were modelled already steered; square them up or they wobble as they roll. Calipers don't spin. */
  squareWheels(mdl) {
    for (const k in mdl.wheels) {
      const w = mdl.wheels[k],
        parts = [...w.sp.children],
        all = [];
      for (const q of parts) {
        const P = q.geometry.getAttribute('position');
        for (let i = 0; i < P.count; i++) all.push(P.getX(i), P.getY(i), P.getZ(i));
      }
      // The tyre's own outside decides how high the wheel sits, so none hovers or sinks.
      if (mdl.id != 'concept') {
        let r = 0;
        for (let i = 0; i < all.length; i += 3) r = Math.max(r, Math.hypot(all[i + 1], all[i + 2]));
        w.r = r;
        w.g.position.y = r;
      }
      const by = k[0] == 'F' ? axleTurn(all) : 0;
      for (const q of parts) {
        if (Math.abs(by) > 0.005) q.geometry.rotateY(by);
        q.geometry.computeBoundingBox();
        const c = q.geometry.boundingBox.getCenter(new THREE.Vector3());
        if (Math.hypot(c.y, c.z) > w.r * 0.15) w.g.add(q);
      }
    }
  }
  meanLum(t) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(t.image, 0, 0, 32, 32);
      const d = x.getImageData(0, 0, 32, 32).data;
      const l = [];
      for (let i = 0; i < d.length; i += 4) l.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
      l.sort((a, b) => a - b);
      return Math.max(0.006, Math.pow(l[512] / 255, 2.2));
    } catch (e) {
      return 0.5;
    }
  }
  recolor(m, p) {
    const c = p || m.C.paint;
    if (m.mirrorPaint) {
      const k = c || [0.45, 0.45, 0.45];
      m.mirrorPaint.color.setRGB(...k);
      for (const q of m.flanks || []) q.color.setRGB(...k);
    }
    for (const q of m.paint) q.userData.U.uPt.value.set(...(c || [0.5, 0.5, 0.5]), c ? 1 : 0);
    if (this.parts) fitOut(m, this.parts(m.id), this.looks?.(m.id), c);
    glossy(m, !!m.burnt);
  }
  /** fit z = a + b*y + c*x^2 to the windscreen so wipers and drops can live on its surface */
  fitGlass(m) {
    const p = m.wsMesh.geometry.getAttribute('position');
    const W = m.M.windshield;
    const roofy = m.id == 'concept';
    let S = [...Array(3)].map(() => [0, 0, 0, 0]);
    let hiY = W.hi[1],
      loY = W.lo[1];
    if (roofy) {
      hiY = 1.1;
    }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (y > hiY) continue;
      const r = [1, y, x * x];
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) S[a][b] += r[a] * r[b];
        S[a][3] += r[a] * z;
      }
    }
    for (let i = 0; i < 3; i++) {
      let q = i;
      for (let j = i; j < 3; j++) if (Math.abs(S[j][i]) > Math.abs(S[q][i])) q = j;
      [S[i], S[q]] = [S[q], S[i]];
      const d = S[i][i] || 1e-6;
      for (let k = i; k < 4; k++) S[i][k] /= d;
      for (let j = 0; j < 3; j++)
        if (j != i) {
          const f = S[j][i];
          for (let k = i; k < 4; k++) S[j][k] -= f * S[i][k];
        }
    }
    const [a, b, c] = S.map(r => r[3]);
    const sl = Math.hypot(1, b);
    m.gl = {
      a,
      b,
      c,
      y0: loY,
      y1: hiY,
      sl,
      h: (hiY - loY) * sl,
      w: W.hi[0] - W.lo[0],
      at: (u, v, o = 0) => {
        const y = loY + v / sl;
        return V(u, y + ((o * Math.abs(b)) / sl) * 0.6, a + b * y + c * u * u - o);
      },
    };
  }
  /** The cabin, the mirrors, the wipers and the windscreen, all made to this car's measure. */
  cockpit(m) {
    this.mirM = this.mirM || bend(new THREE.MeshBasicMaterial({ color: 0xd8dde0, toneMapped: false }), 'FLIPY', { key: 'mir', noHook: true });
    hangWipers(m);
    const r = (m.room = new Cabin(this, m));
    hangMirrors(this, m, r);
    m.ck = r.root;
    m.eye = V(...r.f.eye);
    this.wsU = this.wsU || {
      uCrack: { value: 0 },
      uGore: { value: new THREE.Vector2() },
      uWorld: { value: null },
      uRs: { value: new THREE.Vector2(1, 1) },
      uT: { value: 0 },
      uRainG: { value: 0 },
      uTau: { value: new THREE.Vector4(99, 99, 1.2, 0) },
      uCond: { value: new THREE.Vector3(0, 0, 0) },
      uSpd: { value: 0 },
      uSkyC: { value: new THREE.Vector3() },
      uTech1: { value: 1 },
      uTech2: { value: 1 },
      uMa: { value: new THREE.Vector4() },
      uMb: { value: new THREE.Vector4() },
      uSa: { value: new THREE.Vector4() },
      uSb: { value: new THREE.Vector4() },
      uSunV: { value: new THREE.Vector3(0, 1, 0) },
    };
    m.wsIn = new THREE.ShaderMaterial({
      uniforms: { ...this.wsU, ...glassUniforms(m) },
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP,vN,vV;void main(){vP=position;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vV=-p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: WS_FRAG,
    });
    m.wsOut = new THREE.MeshPhysicalMaterial({ color: 0x0c1014, roughness: 0.03, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide });
    // Seen from outside the glass carries what the driver sees on it: drops, snow, blood, and cracks after a crash.
    bend(m.wsOut, 'FLIPY', {
      key: 'ws',
      noHook: true,
      glass: true,
      uniforms: { ...this.wsU, ...glassUniforms(m) },
      vpars: 'varying vec3 vGp;',
      vmain: 'vGp=position;',
      fpars: WS_OUT,
      color: '{vec4 k=glassSeen(vec2(vGp.x,(vGp.y-uGl.x)*uGl.y));diffuseColor.rgb=mix(diffuseColor.rgb,k.rgb,k.a);diffuseColor.a=max(diffuseColor.a,k.a*.96);}',
    });
  }
  async use(id, paint = null) {
    const m = await this.load(id);
    this.marks.lift();
    if (this.m) {
      for (const q of this.m.tail) q.emissive.setHex(0xff1408);
      this.isBack = false;
      this.body.remove(this.m.grp);
      this.chassis.remove(this.m.under);
      this.w.scene.remove(this.m.shadow);
    }
    this.m = m;
    if (this.id != id) this.hurt = newHurt();
    this.id = id;
    this.body.add(m.grp);
    this.chassis.add(m.under);
    this.w.scene.add(m.shadow);
    this.C = m.C;
    this.d = newDrive(id, this.v || 0);
    this.was = null;
    this.useSetup();
    this.len = m.M.len;
    this.wid = m.M.dim[0] > 2.1 && id != 'hauler' ? 2 : m.M.dim[0] * 0.94;
    this.recolor(m, paint);
    this.paintC = paint;
    this.uDirty = true;
    this.dirty = 3;
    this.setView(this.view || 'cockpit');
    this.dent();
    return m;
  }
  setView(v) {
    this.view = v;
    this.uDirty = true;
    this.t0 = 1;
    const m = this.m;
    if (!m) return;
    const inside = v == 'cockpit';
    m.wsMesh.material = inside ? m.wsIn : m.wsOut;
    m.wsMesh.renderOrder = inside ? -5 : 3;
    for (const g of m.glass) {
      g.opacity = inside ? 0.13 : 0.5;
    }
    m.room.inside(inside);
    m.grp.visible = true;
    layWipers(m, 0, inside);
  }
  place(s, lane, v = 24) {
    this.s = s;
    this.lat = ROAD.laneX(clamp(lane, 0, ROAD.n - 1));
    this.v = v;
    this.set = v;
    this.yaw = this.vx = this.steer = 0;
    this.a = 0;
    this.d = newDrive(this.id || 'sedan', v);
    this.was = null;
  }
  /** Remember where everything was before a step, draw between then and now, then put the real numbers back. */
  remember() {
    const w = this.was || (this.was = {});
    for (const k of SEEN) w[k] = this[k];
    for (const k of SEEN_D) w['d_' + k] = this.d[k];
  }
  show(part) {
    if (this.real || !this.was) return;
    const w = this.was,
      R = (this.real = {}),
      moved = Math.abs(this.s - w.s) > 5 || Math.abs(this.lat - w.lat) > 3;
    if (moved) part = 1;
    for (const k of SEEN) {
      R[k] = this[k];
      this[k] = between(w[k], this[k], part);
    }
    for (const k of SEEN_D) {
      R['d_' + k] = this.d[k];
      this.d[k] = between(w['d_' + k], this.d[k], part);
    }
  }
  hide() {
    const R = this.real;
    if (!R) return;
    this.real = null;
    for (const k of SEEN) this[k] = R[k];
    for (const k of SEEN_D) this.d[k] = R['d_' + k];
  }
  useSetup() {
    this.setup = presetSetup(setupFor(this.id, this.setups), this.preset);
  }
  emit(type, o) {
    this.events.push({ type, ...o });
  }
  /** one fixed step */
  step(dt, inp, grip, route) {
    const C = this.C,
      d = this.d;
    // The game and its tests move the car directly, so the model starts each step from the car's own numbers.
    Object.assign(d, { car: this.id, s: this.s, lat: this.lat, v: this.v, yaw: this.yaw, held: this.set });
    const lane = clamp(Math.round((this.lat - ROAD.laneX(0)) / ROAD.lane), 0, ROAD.n - 1);
    let aim = inp.aim;
    if (aim === undefined && this.assist && this.v > 6 && !inp.hand) aim = clamp(((ROAD.laneX(lane) - this.lat) * 0.9) / Math.max(this.v, 8), -0.07, 0.07);
    // Lane assist follows the road by itself; otherwise curve help decides how much the road turns the car for you.
    const free = aim !== undefined && Math.abs(inp.steer) < 0.04;
    const bad = this.hurt.all > 0 ? ownLimp(this.hurt) : null,
      setup = this.kit?.length ? tuned(this.setup, this.kit) : this.setup;
    if (bad && this.v > 3 && aim === undefined) inp = { ...inp, steer: clamp(inp.steer + bad.pull, -1, 1) };
    stepDrive(
      d,
      { ...inp, aim },
      { grip, curve: curvature(this.s), slope: slopeY(this.s), cruise: this.cruise, side: this.wind || 0 },
      bad ? { ...setup, power: setup.power * bad.power, top: setup.top * bad.top } : setup,
      { steerHelp: this.steerHelp, curveHelp: free ? 1 : this.curveHelp, ...slideOf(this.preset, this.steerHelp) },
      dt,
    );
    Object.assign(this, { s: d.s, lat: d.lat, v: d.v, yaw: d.yaw, set: d.held, steer: d.steer, thr: d.thr, brk: d.brk, gear: d.gear, rpm: d.rpm });
    this.a = damp(this.a, d.ax, 9, dt);
    this.slip = damp(
      this.slip,
      Math.max(0, d.slip - 4) * 0.12 + (inp.hand && this.v > 9 ? 1 : 0) + (d.brk > 0.8 && this.v > 12 ? (1.05 - grip) * 2 : 0),
      8,
      dt,
    );
    const vx = d.v * Math.sin(d.yaw) + d.vy * Math.cos(d.yaw) + this.vx;
    this.lat += this.vx * dt;
    this.vx *= Math.exp(-dt * 3.2);
    this.vx0 = this.vx;
    this.odo += Math.abs(d.v) * dt;
    this.contact = Math.max(0, this.contact - dt * 4);
    // cars first, barriers last, so nothing is ever pushed through a wall
    if (!this.ghost && this.t.on)
      for (let k = 0; k < 2; k++)
        for (const c of this.t.cars) if (c.dir > 0 && Math.abs(c.s - this.s) < 14 && Math.abs(c.x - this.lat) < 9) this.meet(c, vx, k === 0);
    const lo = ROAD.med + 0.05 + this.wid / 2 + Math.abs(Math.sin(this.yaw)) * this.len * 0.32,
      hi = ROAD.half + 0.05 - this.wid / 2 - Math.abs(Math.sin(this.yaw)) * this.len * 0.32;
    if (!this.ghost || 1) {
      const L = this.lat < lo ? -1 : this.lat > hi ? 1 : 0;
      if (L) {
        const vn = (vx + this.vx - this.vx0) * L;
        this.lat = L < 0 ? lo : hi;
        if (vn > 0) {
          const f = clamp(vn / 7);
          if (vn > 0.5) this.emit('wall', { f, side: L, into: vn, on: { side: L, along: 0.7 } });
          this.vx = -L * vn * 0.32;
          this.yaw *= -0.22;
          d.rate = 0;
          d.vy = 0;
          this.v *= 1 - clamp(vn * 0.022, 0, 0.3);
          this.set = Math.min(this.set, Math.max(this.v, 0));
        }
        this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 2.1 * dt);
        this.contact = 1;
        this.scrape = L;
      } else this.scrape = 0;
    }
    this.vWorld = this.v;
  }
  /** Two cars in the same place: they part, share the blow by weight, and bounce a little. first: tell others about it. */
  meet(c, vx, first) {
    if ((c.hop || 0) > 1.2) return;
    const hit = shunt(
      {
        x: this.lat,
        s: this.s,
        yaw: this.yaw,
        len: this.len,
        wid: this.wid,
        mass: this.C.mass * (this.kit ? extras(this.kit).shove : 1),
        vx: vx + this.vx - this.vx0,
        vs: this.v,
      },
      { x: c.x, s: c.s, yaw: c.yaw || 0, len: c.T.ln, wid: c.T.wd, mass: weight(c.T.ln), vx: c.vx || 0, vs: c.v },
    );
    if (!hit) return;
    const { a, b, into, part, on, theirs, turn } = hit,
      d = this.d;
    this.lat += a.dx;
    this.s += a.ds;
    c.x += b.dx;
    c.s += b.ds;
    if (into > 0) {
      this.vx += a.vx;
      this.v += a.vs;
      this.set = Math.max(0, Math.min(this.set, this.v));
      c.vx = (c.vx || 0) + b.vx;
      c.v = Math.max(0, c.v + b.vs);
      if (Math.abs(on.along) < 1) {
        this.yaw *= 0.6;
        d.rate *= 0.3;
      }
      if (into > 0.6) {
        c.hit = Math.max(c.hit || 0, clamp(0.35 + into * 0.05, 0.4, 1.5));
        c.spin = clamp((c.spin || 0) + turn, -1.2, 1.2);
        c.blink = c.bt = 0;
        c.next = null;
        c.hazard = into > 5 || c.hazard;
        // Whoever is pushed from behind gets out of the way.
        if (on.along === 1) {
          c.hurry = Math.max(c.hurry || 0, 4);
          c.cool = 0;
        }
        if (first && (into > 2 || this.contact < 0.1))
          this.emit('car', {
            f: clamp(into / (Math.abs(on.along) < 1 ? 5 : 14) + 0.1),
            side: Math.abs(on.along) < 1 ? on.side : 0,
            into,
            q: c,
            part,
            on,
            theirs,
          });
      }
    }
    this.contact = 1;
  }
  visual(dt, time, st) {
    const m = this.m,
      C = this.C;
    if (!m) return;
    this.liftU.value = this.off ? 2 : (this.open || 0) * (1 + 0.1 * Math.sin(time * 8.3) * clamp(Math.abs(this.v) / 18));
    const hd = Math.atan(slopeX(this.s)),
      pt = Math.atan(slopeY(this.s)) + this.tip;
    this.root.position.set(this.lat, ROAD.top + this.y, 0);
    this.root.rotation.set(0, 0, 0);
    this.body.rotation.order = 'YXZ';
    this.head = -hd - this.yaw;
    // The body rides on its springs in js/drive.js. A stationary engine shivers a little.
    const sp = Math.abs(this.v),
      D = this.d;
    this.pitch = D.pitch;
    this.roll = D.roll;
    this.heave = D.heave + Math.sin(time * 31) * 0.0004 * (sp < 1 ? 1 : 0);
    this.body.position.set(0, this.heave, 0);
    this.body.rotation.set(pt + this.pitch, this.head, this.roll);
    this.chassis.rotation.order = 'YXZ';
    this.chassis.rotation.set(pt, this.head, 0);
    m.shadow.position.set(this.lat, ROAD.top + this.y, 0);
    m.shadow.rotation.order = 'YXZ';
    m.shadow.rotation.set(pt, this.head, 0);
    // A lowered body sits closer to its wheels, seen from outside.
    m.grp.position.y = this.view === 'ext' ? -(m.drop || 0) : 0;
    // wheels stand on the road, not on the body, so they stay upright while the body leans
    const W = m.M.wheels,
      turned = steered(D.wheel, W.RR.c[2] - W.FR.c[2], W.FR.c[0] - W.FL.c[0]),
      tracks = {},
      snow = (st.snow || 0) * (1 - st.cover),
      wet = (st.wet || 0) * (1 - st.cover);
    // On the road's own straight map only the yaw counts: the bend of the road is added when it is drawn.
    const co = Math.cos(this.yaw),
      si = -Math.sin(this.yaw);
    for (const k in m.wheels) {
      const w = m.wheels[k],
        front = k[0] == 'F',
        tread = front ? D.treadF : D.treadR;
      w.turn = ((w.turn || 0) - wheelTurn(tread, w.r, dt)) % (Math.PI * 2);
      w.g.rotation.y = front ? -turned[k[1]] : 0;
      w.g.rotation.z = this.hurt.dead ? { FL: 0.22, RR: -0.13 }[k] || 0 : 0;
      w.sp.rotation.x = w.turn;
      const run = this.effects.blur ? blur(tread, w.r) : 0;
      for (const U of w.look) U.uBlur.value = run;
      if (w.disc) {
        w.disc.visible = run > 0.02;
        w.disc.material.opacity = run * 0.93;
      }
      const [x, , z] = W[k].c,
        press = this.effects.marks && !(this.free && st.air) ? rubber({ v: this.v, tread, slip: front ? 0 : D.slip, snow, wet }) : 0,
        a = (w.mark = dt > 0 ? pressing(w.mark || 0, press, dt) : w.mark || 0);
      const t = (tracks[k] = { x: this.lat + x * co + z * si, s: this.s - (z * co - x * si), a, w: m.id == 'hauler' && !front ? 0.42 : 0.17, y: this.y });
      // Loose snow flies off every wheel.
      if (
        dt > 0 &&
        snow > 0.3 &&
        Math.abs(this.v) > 4 &&
        !st.air &&
        this.t.puffs.length < 230 &&
        Math.random() < dt * snow * Math.min(34, 8 + Math.abs(this.v) * 1.1)
      ) {
        const out = Math.sign(x);
        this.t.puffs.push({
          s: t.s,
          x: t.x,
          y: 0.1 + (this.y || 0),
          v: this.v * (0.35 + Math.random() * 0.3) * co,
          u: -this.v * 0.4 * si + out * co * (0.6 + Math.random() * 2),
          t: 0,
          k: 0.05 + Math.random() * 0.09,
          a: 0.95,
          chip: 1.4 + Math.random() * (1.4 + Math.abs(this.v) * 0.07),
        });
      }
      if (dt > 0 && a > 0.3 && snow < 0.05 && wet < 0.4 && this.t.puffs.length < 140 && Math.random() < dt * a * 24)
        this.t.puffs.push({ s: t.s, x: t.x + (Math.random() - 0.5) * 0.2, y: 0.12, v: this.v * 0.3, t: 0, k: 0.5, a: 0.3 * a });
    }
    if (!this.effects.marks) {
      if (this.marks.until) this.marks.clear();
    } else if (dt > 0) this.marks.update(dt, this.s, tracks, snow, st.snowF || 0);
    if (m.spin) m.spin.rotation.z = damp(m.spin.rotation.z, -this.steer * (m.id == 'concept' ? 1.3 : 2.1) - curvature(this.s) * sp * 3.2, 9, dt);
    // lamps
    const auto = G.uNight.value > 0.17 || G.uFog.value.x > 0.0014 || st.cover > 0.2;
    this.lit = this.lights == 'on' || (this.lights == 'auto' && auto);
    // Lamps come up as fast as a filament glows, not between two pictures.
    const lit = (this.glows = damp(this.glows ?? +this.lit, +this.lit, 9, dt));
    this.hands = follow(this.handsF || (this.handsF = { at: 0, speed: 0 }), this.steer, 0.22, dt);
    G.uHead.value.set(
      this.lat,
      lit * 1.5 * (this.hurt.dead ? 0 : 1 - 0.6 * clamp((this.hurt.at[0] + this.hurt.at[1]) * 0.9 - 0.3)),
      (this.free ? this.yaw : Math.sin(this.yaw)) - this.hands * 0.03,
    );
    for (const q of m.head) q.emissiveIntensity = lit * 7;
    const br = (this.brk > 0.06 && this.v > -0.2) || st.hand;
    // In reverse the lamps at the back shine white.
    const back = this.v < -0.15 && !st.hand;
    if (back !== this.isBack) {
      this.isBack = back;
      for (const q of m.tail) q.emissive.setHex(back ? 0xfff2e2 : 0xff1408);
    }
    for (const q of m.tail) q.emissiveIntensity = back ? 3.2 : lit * 1.4 + (br ? 6 : 0);
    const bl = (this.blink || this.hazard) && Math.sin(time * 9) > 0;
    for (const q of m.blink) q.emissiveIntensity = bl ? 4 : 0.0;
    this.braking = br;
    this.blOn = bl;
    // passing light: the three nearest lamps are real lights, so shadows sweep across the cabin
    const gap = G.uLampGap.value,
      near = Math.round(this.s / gap);
    const lc = G.uLampCol.value,
      on = G.uLampOn.value * (1 - st.cover);
    if (st.cover > 0 && !this.free) {
      this.lamps.forEach((l, i) => {
        const row = (Math.round(this.s / 12) + i - 1) * 12;
        l.position.set((i - 1) * 0.0 + (ROAD.half * 0.5 - this.lat) * 0.55, 7.5, -(row - this.s));
        l.color.setRGB(1, 0.74, 0.44);
        l.intensity = 26 * st.cover;
      });
    } else if (this.free)
      this.lamps.forEach((l, i) => {
        const k = this.lamp3?.[i];
        l.intensity = k ? on * 70 * LIGHT.lamps : 0;
        if (k) {
          l.position.set(k.x - this.lat, 6.2 - this.y, -(k.s - this.s));
          l.color.setRGB(lc.x, lc.y, lc.z);
        }
      });
    else
      this.lamps.forEach((l, i) => {
        const sx = this.lat < ROAD.half * 0.45 ? 2.3 : ROAD.half - 2.5;
        l.position.set(sx - this.lat, 9.6, -((near + i - 1) * gap - this.s));
        l.color.setRGB(lc.x, lc.y, lc.z);
        l.intensity = on * LIGHT.lamps * 150 * (st.near ?? 1);
      });
    const S = st.sky.sun;
    this.sun.color.copy(S.color);
    this.sun.intensity = S.intensity * (1 - st.cover);
    const d = G.uSunDir.value;
    this.sun.position.set(d.x * 14, d.y * 14 + 1, d.z * 14);
    this.sun.target.position.set(0, 0.7, 0);
    this.dashL.position.set(m.M.steer[0], m.M.steer[1] + 0.12, m.M.steer[2] + 0.12);
    this.dashL.color.set(C.dash);
    const dk = clamp(G.uNight.value * 1.3 + 0.6 * st.cover);
    this.dashL.intensity = (this.dome ? 0.55 : 0) + dk * 0.2;
    if (this.dome) {
      this.dashL.color.set(0xffe0b0);
      this.dashL.position.set(0, m.gl.y1 - 0.05, m.M.steer[2] + 0.5);
    }
    this.fill.intensity = lerp(0.3 + 0.43 * (1 - G.uNight.value), 0.24, st.cover);
    this.scrU.uScr.value = lerp(0.62, 1.15, dk);
    // cabin air: glass mists up in the wet or cold unless the climate control deals with it
    const cb = this.cab,
      out = st.wet > 0.3 ? 12 : st.snow > 0.2 ? -4 : 23;
    cb.inT = damp(cb.inT, cb.fan ? cb.temp : out + 4, 0.035 * (1 + cb.fan), dt);
    const tend = clamp(st.wet * 0.55 + st.snow * 0.8 - (cb.ac ? 0.55 : 0) - cb.fan * 0.11 - (cb.defog ? 1.2 : 0));
    cb.fogged = damp(cb.fogged, tend * 0.8, cb.defog ? 0.5 : 0.09, dt);
    cb.frost = damp(cb.frost, st.snow > 0.3 && cb.inT < 9 ? 0.7 : 0, 0.08, dt);
    this.wipe(dt, st);
    this.t0 = (this.t0 || 0) + dt;
    this.t1 = (this.t1 || 0) + dt;
    if (this.view == 'cockpit' || this.showing) {
      m.room.update(dt, st, this, dk);
      if (this.t0 >= 1 / 30 - 0.002) {
        this.t0 = 0;
        if (m.room.screenMat) drawScreen(this, st);
      }
    }
    if (this.uDirty || this.t1 > 1 / 8) {
      this.t1 = 0;
      if (this.view == 'cockpit' || this.uDirty) drawKeys(this, st);
      this.uDirty = false;
    }
  }
  wipe(dt, st) {
    const w = this.wip,
      m = this.m,
      modes = [0, [1.25, 4.2], [1.3, 1.3], [0.78, 0.78]];
    let mode = w.mode == 4 ? (st.rain > 0.75 ? 3 : st.rain > 0.32 || this.gore > 0.12 ? 2 : st.rain > 0.04 || st.snowF > 0.3 ? 1 : 0) : w.mode;
    w.eff = mode;
    w.tau += dt;
    const cfg = modes[mode];
    if (w.active && w.tau >= w.sw) w.active = false;
    if (cfg && !w.active && w.tau >= cfg[1]) {
      w.prev = Math.min(w.tau, 60);
      w.tau = 0;
      w.sw = cfg[0];
      w.active = true;
      this.emit('wiper', {});
    }
    layWipers(m, w.active ? 0.5 - 0.5 * Math.cos((Math.PI * 2 * w.tau) / w.sw) : 0, this.view == 'cockpit');
    const U = this.wsU;
    U.uT.value = (U.uT.value + dt) % 3600;
    U.uTau.value.set(w.tau, w.prev, w.sw, w.active ? 1 : 0);
    U.uRainG.value = Math.max(st.rain, st.snowF * 0.55) * (1 - st.cover);
    this.dryT = Math.max(st.rain, st.snowF) < 0.03 ? this.dryT + dt : 0;
    U.uCond.value.set(this.cab.fogged, this.cab.frost, this.dryT);
    U.uSpd.value = this.v;
    U.uGore.value.set(this.gore || 0, this.goreAt || 0);
    const G_ = this.glass;
    G_.step(dt, { rain: st.rain * (1 - st.cover), wipers: w.active, defog: this.cab.defog && this.cab.fan > 0 });
    const a = G_.all,
      b = G_.swept;
    U.uMa.value.set(a.dust, a.salt, a.grime, a.pollen);
    U.uMb.value.set(a.bugs, a.mist, a.frost, a.snow);
    U.uSa.value.set(b.dust, b.salt, b.grime, b.pollen);
    U.uSb.value.set(b.bugs, b.mist, b.frost, b.snow);
    this.glassOutside(m, a);
  }
  /** From outside, dirty glass is paler and duller. Without marks it is showroom clean. */
  glassOutside(m, a) {
    const o = m.wsOut;
    if (!o) return;
    const on = a && this.wsU.uTech2.value,
      d = on ? a.dust * 0.5 + a.salt * 0.12 + a.pollen * 0.12 : 0,
      w = on ? a.frost * 0.35 + a.snow * 0.35 : 0;
    o.color.setRGB(0.004 + d * 0.3 + w * 0.5, 0.005 + d * 0.19 + w * 0.55, 0.007 + d * 0.1 + w * 0.62);
    o.roughness = 0.03 + Math.min(0.5, (d + w) * 0.7 + (on ? a.grime * 0.08 : 0));
    o.opacity = 0.58 + Math.min(0.3, (d + w) * 0.45);
  }
  speedText() {
    const k = this.unit == 'mph' ? 2.23694 : 3.6;
    return Math.round(Math.abs(this.v) * k);
  }
  control(id) {
    const b = this.cab;
    const f = {
      'temp-': () => (b.temp = clamp(b.temp - 1, 16, 30)),
      'temp+': () => (b.temp = clamp(b.temp + 1, 16, 30)),
      'fan-': () => (b.fan = clamp(b.fan - 1, 0, 4)),
      'fan+': () => (b.fan = clamp(b.fan + 1, 0, 4)),
      ac: () => (b.ac = !b.ac),
      mode: () => (b.mode = { face: 'feet', feet: 'glass', glass: 'face' }[b.mode]),
      defog: () => {
        b.defog = !b.defog;
        if (b.defog && !b.fan) b.fan = 1;
      },
      lights: () => (this.lights = { auto: 'on', on: 'off', off: 'auto' }[this.lights]),
      hazard: () => (this.hazard = !this.hazard),
      dome: () => (this.dome = !this.dome),
      unit: () => (this.unit = this.unit == 'mph' ? 'kmh' : 'mph'),
    };
    if (/^wip\d/.test(id)) this.wip.mode = +id[3];
    else if (f[id]) f[id]();
    else return false;
    this.uDirty = true;
    this.emit('click', {});
    return true;
  }
  /** ray from the camera to the centre stack; returns the button under the pointer */
  hit(ndc, cam) {
    if (this.view != 'cockpit' || !this.m) return null;
    const r = new THREE.Raycaster();
    r.setFromCamera(ndc, cam);
    const h = r.intersectObject(this.m.up, false)[0];
    if (!h || !this.zones) return null;
    const u = h.uv.x,
      v = 1 - h.uv.y;
    const z = this.zones.find(z => u >= z[0] && u <= z[0] + z[2] && v >= z[1] && v <= z[1] + z[3]);
    return z ? z[4] : null;
  }
}

const WS_OUT = `
varying vec3 vGp;uniform vec4 uGl,uMb,uSb;uniform vec2 uGore;uniform vec3 uBl[3];uniform vec2 uWr;uniform float uCrack,uRainG,uT;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float swept(vec2 p){float k=0.;for(int i=0;i<3;i++){vec2 q=p-uBl[i].xy;float R=length(q),L=uBl[i].z,a=atan(q.y,q.x);if(L<.01)continue;k=max(k,smoothstep(L,L*.98,R)*smoothstep(L*.11,L*.15,R)*smoothstep(uWr.x,uWr.x+.04,a)*smoothstep(uWr.y,uWr.y-.04,a));}return k;}
vec4 glassSeen(vec2 p){vec4 o=vec4(0.);float w=swept(p);
 if(uRainG>.02){vec2 g=p/.045,id=floor(g),f=fract(g)-.5;float h=h1(id+floor(uT*.35+h1(id)*9.));float d=length(f-vec2(h-.5,h1(id.yx)-.5)*.5);float a=step(h,uRainG*.75*(1.-.7*w))*smoothstep(.2,.1,d);o=mix(o,vec4(.42,.46,.5,1.),a*.55);}
 float ice=mix(uMb.z,uSb.z,w),snow=mix(uMb.w,uSb.w,w);if(ice+snow>.02){float n=vn(p*9.)*.6+vn(p*41.)*.4;float low=1.-smoothstep(0.,.35,p.y/max(uGl.w,.1));float a=clamp(ice*.5*smoothstep(.3,.9,n+.2)+snow*smoothstep(.55,.75,n+low*.55),0.,.95);o=mix(o,vec4(.72,.77,.82,1.),a);}
 if(uGore.x>.01){float n=vn(p*5.+uGore.y*31.)*.62+vn(p*17.+uGore.y*7.)*.3+vn(p*55.)*.12;float a=smoothstep(.0,.05,n-.95+uGore.x*.52);o=mix(o,vec4(.09,.002,.004,1.),a*.95);}
 if(uCrack>.02){float cr=0.;for(int i=0;i<3;i++){float fi=float(i),on=smoothstep(fi*.3,fi*.3+.2,uCrack);if(on<=0.)continue;vec2 c=i==0?vec2(.24*uGl.z,.62*uGl.w):i==1?vec2(-.3*uGl.z,.38*uGl.w):vec2(-.02*uGl.z,.8*uGl.w);vec2 q=p-c;float R=length(q),a=atan(q.y,q.x)/6.2832*11.+(vn(p*14.+fi*9.)-.5)*.9,id=floor(a+.5);float reach=(.10+.42*h1(vec2(id,fi)))*on,px=max(fwidth(p.x),fwidth(p.y)),th=max(.0024,px*.8);
  float d=abs(a-id)*.571*R;cr=max(cr,smoothstep(th,th*.2,d)*smoothstep(reach,reach*.8,R)*(.5+.5*h1(vec2(id,7.)))*min(1.,.004/th+.35));float rg=.028+.05*h1(vec2(floor(a),fi+2.));cr=max(cr,smoothstep(th,th*.2,min(abs(R-rg),abs(R-rg*2.4)))*step(R,reach)*.8);cr=max(cr,smoothstep(.03,.0,R)*(.4+.6*vn(p*380.)));}o=mix(o,vec4(.75,.8,.84,1.),cr*.85);}
 return o;}`;
const WS_FRAG = `
uniform sampler2D uWorld,uOut;uniform vec2 uRs,uWr;uniform vec3 uBl[3];uniform float uT,uRainG,uSpd,uTech1,uTall;uniform vec4 uTau,uGl,uBox;uniform vec3 uCond,uSkyC,uSunV;uniform vec4 uMa,uMb,uSa,uSb;uniform float uTech2,uCrack;uniform vec2 uGore;varying vec3 vP,vN,vV;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
// seconds since a blade last crossed this point
float since(vec2 p){float r=1e3;for(int i=0;i<3;i++){vec2 q=p-uBl[i].xy;float R=length(q),L=uBl[i].z;if(R>L||R<L*.12)continue;float a=atan(q.y,q.x);float k=(a-uWr.x)/(uWr.y-uWr.x);if(k<0.||k>1.)continue;float t=acos(1.-2.*k)/6.2831853;float a1=t*uTau.z,a2=(1.-t)*uTau.z;float s=1e3;s=uTau.x>a1?uTau.x-a1:uTau.x+uTau.y-a1;if(uTau.x>a2)s=min(s,uTau.x-a2);else s=min(s,uTau.x+uTau.y-a2);r=min(r,s);}return r;}
// 1 where a blade passes, 0 in the corners it never reaches; w is the ridge of dirt it pushes to its rim
vec2 arc(vec2 p){float k=0.,w=0.;for(int i=0;i<3;i++){vec2 q=p-uBl[i].xy;float R=length(q),L=uBl[i].z,a=atan(q.y,q.x);if(L<.01)continue;float on=smoothstep(uWr.x,uWr.x+.04,a)*smoothstep(uWr.y,uWr.y-.04,a);k=max(k,smoothstep(L,L*.98,R)*smoothstep(L*.11,L*.15,R)*on);w=max(w,smoothstep(.016,.0,abs(R-L*1.005))*on);}return vec2(k,w*(1.-k));}
void main(){vec2 p=vec2(vP.x,(vP.y-uGl.x)*uGl.y);vec2 su=gl_FragCoord.xy/uRs;float sn=since(p);vec2 n=vec2(0.);float cov=0.;float gli=0.;
 float rain=uRainG,dry=exp(-uCond.z*.2);
 if((rain>.01||dry>.05)&&uTech1>.5){float am=max(rain,.6*dry*step(rain,.05));
  for(int L=0;L<3;L++){float fl=float(L);float cs=L==0?.052:L==1?.026:.013;vec2 g=p/cs+fl*17.3;vec2 id=floor(g),f=fract(g)-.5;float h=h1(id+fl*3.1),h2=h1(id*1.7+9.2);float per=mix(2.2,6.5,h)/(.35+am);float ph=uT/per+h2;float age=fract(ph)*per;float hh=h1(id+floor(ph)*7.7);if(hh>(.12+.40*am))continue;if(age>sn)continue;
   vec2 c=(vec2(h1(id+floor(ph)),h1(id.yx+floor(ph)*1.3))-.5)*.55;float gr=smoothstep(0.,.12,age)*(1.-smoothstep(per*.75,per,age)*.6);
   if(L==0){float sl=smoothstep(.5,2.5,age)*step(.45,hh*1.6);c.y+=sl*.30*(uSpd>13.?1.:-1.)*sin(age*1.3+h*6.);}
   float r=(.14+.24*hh)*gr;vec2 d=(f-c)*vec2(1.,.86);float D=length(d);float m=smoothstep(r,r*.72,D);n+=d/max(r,.01)*m*(L==0?1.:.8);cov=max(cov,m);gli+=m*smoothstep(.55,.95,D/max(r,.01))*.5;}
  // running streaks: driven up the glass by airflow at speed, down it when slow
  float dir=uSpd>13.?1.:-1.;for(int L=0;L<2;L++){float w=L==0?.075:.046;float col=floor(p.x/w+float(L)*5.5);float h=h1(vec2(col,3.+float(L)));if(h>.22+.42*am)continue;float wob=(vn(vec2(p.y*26.,col*3.))-.5)*.34;float x=fract(p.x/w+float(L)*5.5)-.5-(h-.4)*.35-wob;float sp=(.05+.16*h)*(.4+clamp(uSpd/30.,0.,1.));float y=fract(p.y*dir*1.4-uT*sp*1.4+h*7.);float hd=(1.-y)*.714;float age=(1.-y)/(sp*1.4);if(age>sn)continue;float tr=smoothstep(.10*(y*.7+.12),.0,abs(x))*smoothstep(0.,.35,y);float beads=smoothstep(.3,.6,vn(vec2(col*9.,p.y*70.)));float m=tr*mix(beads,1.,smoothstep(.93,.99,y));n+=vec2(x*9.,.15)*m;cov=max(cov,m*.9);}
  float film=smoothstep(.0,.55,sn)*.35*am;n+=(vec2(vn(p*60.+uT*.4),vn(p*60.+40.-uT*.4))-.5)*film*.22;
  float sm=smoothstep(.25,.0,sn)*step(sn,.25)*am;n+=(vec2(vn(p*vec2(160.,12.)),0.)-.5)*sm*.25;}
 vec2 off=-n*vec2(.045,.075);vec3 c=textureLod(uWorld,su+off,cov*1.2).rgb;c*=1.+cov*.10;c+=textureLod(uWorld,vec2(su.x,.8)-n*.12,5.).rgb*gli*.35;
 vec2 e=vec2(abs(p.x)/(uGl.z*.5),p.y/uTall);float rim=texture2D(uOut,(p-uBox.xy)*uBox.zw).r*.2-.04;float edge=clamp(1.12-rim*7.5,0.,1.12);
 vec2 ar=arc(p);vec4 A=mix(uMa,uSa,ar.x)*uTech2,B=mix(uMb,uSb,ar.x)*uTech2;A*=1.+ar.y*.8;
 // what the place leaves on the glass, lit by the view behind it and glowing toward the sun
 vec3 amb=textureLod(uWorld,su,6.).rgb;float toSun=pow(max(dot(normalize(-vV),uSunV),0.),6.);vec3 lit=amb*.8+uSkyC*(.35+2.4*toSun);
 float low=1.-smoothstep(0.,.55,e.y),grain=vn(p*900.)*.55+vn(p*420.)*.3+vn(p*60.)*.15;
 if(A.z>.01){float st=vn(vec2(p.x*12.,p.y*110.));float g=A.z*(.45+.55*st)*(.55+.45*edge);c=mix(c,textureLod(uWorld,su+(vec2(st,vn(p*50.))-.5)*.012,3.6).rgb*1.04+lit*.05,g*.34);}
 if(A.x>.01){float d=A.x*(.45+.55*smoothstep(.40,.80,grain))*(.34+.6*low+.35*vn(p*7.)+.3*edge);c=mix(c,lit*vec3(1.05,.80,.56),clamp(d*.55,0.,.72));}
 if(A.y>.01){c=mix(c,lit*vec3(.96,1.,1.05),A.y*(.05+.10*smoothstep(.3,.8,vn(p*26.))+.08*edge));for(int L=0;L<2;L++){float cs=L==0?.022:.010;vec2 g=p/cs+float(L)*9.7,id=floor(g),f=fract(g)-.5;float h=h1(id+3.3);if(h>A.y*.55)continue;vec2 o=(vec2(h1(id*1.3),h1(id*2.1))-.5)*.4;float r=.13+.2*h1(id+7.),D=length((f-o)*vec2(1.,.8));c+=lit*smoothstep(r,r*.86,D)*(smoothstep(r*.2,r*.95,D)*.045+.02);}}
 if(A.w>.01){c=mix(c,lit*vec3(1.1,.92,.42),A.w*(.05+.5*smoothstep(.66,.86,vn(p*400.)))*(.4+.6*low+.3*edge)*.6);
  vec2 g=p/.05,id=floor(g),f=fract(g)-.5;float h=h1(id+5.1);if(h<A.w*(.05+.95*low*low)){float a=h1(id*3.7)*6.28;vec2 d=vec2(cos(a),sin(a)),q=f-(vec2(h1(id),h1(id.yx))-.5)*.3;float t=clamp(dot(q,d),-.3,.3);float n_=length(q-d*t);c=mix(c,vec3(.10,.055,.02)+lit*vec3(.42,.22,.08),smoothstep(.045,.02,n_)*.92);}}
 if(B.x>.01){vec2 g=p/.13+2.7,id=floor(g),f=fract(g)-.5;float h=h1(id+1.9);if(h<B.x*.42){vec2 q=f-(vec2(h1(id*1.9),h1(id*2.3))-.5)*.5;float r=.035+.05*h1(id+4.),D=length(q*vec2(1.,.7))+(vn(q*60.+id*5.)-.5)*.05;c=mix(c,vec3(.05,.045,.03)+lit*vec3(.5,.46,.24),smoothstep(r,r*.4,D)*.7);}}
 // mist and frost creep in from the edges
 float cx=max(uCond.x,B.y*.85),cy=max(uCond.y,B.z);
 float cd=cx*smoothstep(1.-cx*1.25,1.35-cx*.6,edge+.22*vn(p*9.));cd=clamp(cd,0.,.9);
 if(cd>.01){vec3 b=vec3(0.);for(int i=0;i<6;i++){float a=float(i)*1.047;b+=textureLod(uWorld,su+vec2(cos(a),sin(a))*.02,5.).rgb;}b/=6.;c=mix(c,b*.9+.02,cd);}
 float ice=1.-abs(2.*vn(p*vec2(70.,55.)+vn(p*30.)*2.)-1.);float fr=cy*smoothstep(.50,1.12,edge+.34*vn(p*13.)*ice+.16*vn(p*70.));if(fr>.01){vec3 b=textureLod(uWorld,su,6.).rgb;c=mix(c,b*.95+lit*(.18+.4*pow(ice,6.)),clamp(fr,0.,.92));}
 if(B.w>.01){float hh=B.w*(.065+.085*vn(vec2(p.x*8.,1.))+.03*vn(vec2(p.x*37.,4.))+.05*e.x*e.x);float s_=max(smoothstep(hh+.010,hh-.010,p.y+.012*vn(p*70.)),B.w*(1.-ar.x)*smoothstep(.62,.80,vn(p*19.)*.6+vn(p*60.)*.25+edge*.32));c=mix(c,(amb*1.15+uSkyC*.8)*(.82+.25*vn(p*90.)),s_*.95);}
 // Red splashes after somebody was run over. The wipers smear them, then take them away.
 if(uGore.x>.01){float w=since(p)<4.?.5:1.;float n=vn(p*5.+uGore.y*31.)*.62+vn(p*17.+uGore.y*7.)*.3+vn(p*55.)*.12;float run=vn(vec2(p.x*46.+uGore.y*9.,p.y*2.6))*.16;float a=smoothstep(.0,.05,n+run-1.02+uGore.x*w*.52);float th=smoothstep(.0,.16,n+run-1.02+uGore.x*w*.52);c=mix(c,mix(textureLod(uWorld,su,3.).rgb*vec3(.9,.05,.05),vec3(.16,.004,.008)+lit*vec3(.30,.012,.02),th),a*.94);}
 if(uCrack>.02){float cr=0.;for(int i=0;i<3;i++){float fi=float(i),on=smoothstep(fi*.3,fi*.3+.2,uCrack);if(on<=0.)continue;vec2 o=i==0?vec2(.24*uGl.z,.62*uGl.w):i==1?vec2(-.3*uGl.z,.38*uGl.w):vec2(-.02*uGl.z,.8*uGl.w);vec2 q=p-o;float R=length(q),a=atan(q.y,q.x)/6.2832*11.+(vn(p*14.+fi*9.)-.5)*.9,id=floor(a+.5);float reach=(.10+.42*h1(vec2(id,fi)))*on;
  float d=abs(a-id)*.571*R;cr=max(cr,smoothstep(.0022,.0004,d)*smoothstep(reach,reach*.8,R)*(.5+.5*h1(vec2(id,7.))));float rg=.028+.05*h1(vec2(floor(a),fi+2.));cr=max(cr,smoothstep(.0018,.0004,min(abs(R-rg),abs(R-rg*2.4)))*step(R,reach)*.8);cr=max(cr,smoothstep(.022,.0,R)*(.4+.6*vn(p*380.)));}
  c=mix(c,textureLod(uWorld,su+cr*.01,2.).rgb*1.1+lit*.55+.03,cr*.72);}
 vec3 N=normalize(vN),Vv=normalize(vV);float F=.02+.35*pow(1.-abs(dot(N,Vv)),5.);c+=uSkyC*F*.35;float dirt=vn(p*7.)*vn(p*31.);c+=uSkyC*dirt*.012;c*=.965;
 // The same finish on every car: a shaded band along the top, then the black edge that fades out.
 float band=smoothstep(uTall*.80,uTall*.99,p.y);c=mix(c,c*vec3(.30,.42,.48),band*.8);
 float ink=smoothstep(.019,.016,rim);ink=max(ink,.75*smoothstep(.034,.016,rim));c=mix(c,vec3(.006),ink);
 gl_FragColor=vec4(c,1.);}
`;
