// The picture of the hills: land, the winding road, barriers, tunnels, woods and lamps.
import * as THREE from 'three';
import { bend, rng } from '../core.js';
import { BORE, HILLS, LOOKOUT, ROADWAY, along, barriers, crown, land, line, offRoad, onRoad, rise } from './hills.js';

const TUNNELS = HILLS.streets.map(k => k * 100),
  CITY = -14;
/** The arch of a tunnel, from one foot over the top to the other. */
const arch = (n = 14, wide = BORE, high = 7.6, foot = 3) => [
  [-wide, 0],
  ...Array.from({ length: n + 1 }, (_, i) => [-Math.cos((i / n) * Math.PI) * wide, foot + Math.sin((i / n) * Math.PI) * (high - foot)]),
  [wide, 0],
];

/** Trees, lamps and benches: added to the city's own lists before they are drawn. */
export function plant(city, few = false) {
  const R = rng(41),
    n = few ? 420 : 900;
  for (let k = 0; k < n; k++) {
    const x = HILLS.x0 + 9 + R() * (HILLS.x1 - HILLS.x0 - 13),
      s = HILLS.s0 + 9 + R() * (HILLS.s1 - HILLS.s0 - 18),
      off = offRoad(x, s),
      edge = Math.min(x - HILLS.x0, s - HILLS.s0, HILLS.s1 - s) < 34;
    if (off < 10 || Math.hypot(x - LOOKOUT.x, s - LOOKOUT.s) < 22 || (!edge && R() < 0.35)) continue;
    if (x > HILLS.mouth - 4 && TUNNELS.some(c => Math.abs(s - c) < 12)) continue;
    // Nothing tall between the lookout and the city.
    if (Math.abs(s - LOOKOUT.s) < 75 && x > LOOKOUT.x && x < LOOKOUT.x + 110) continue;
    const g = 0.7 + R() * 0.35,
      y = rise(x, s),
      t = { x, s, y, cell: [1, 2, 2, 9, 1][Math.floor(R() * 5)], h: 7 + R() * 7, turn: R() < 0.5 ? 1 : -1, tint: [g * 0.92, g, g * 0.8] };
    city.trees.push(t);
    if (off < 34) {
      t.post = { x, s, r: 0.3, snap: 11, cost: 0.45 };
      city.posts.push(t.post);
      city.props.push({ kind: 'tree', x, s, yaw: 0, post: t.post, of: t });
    }
  }
  const { length } = line();
  for (let d = 130, k = 0; d < length - 120; d += 46, k++) {
    const p = along(d),
      q = k % 2 ? 1 : -1,
      x = p.x + Math.cos(p.yaw) * q * 6.7,
      s = p.s - Math.sin(p.yaw) * q * 6.7,
      yaw = p.yaw - (q * Math.PI) / 2,
      l = { x, s, y: rise(x, s), side: q, north: true, dir: [Math.sin(yaw), Math.cos(yaw)], post: { x, s, r: 0.2, snap: 6 } };
    if (onRoad(x, s).off < 6.2) continue;
    city.lamps.push(l);
    city.posts.push(l.post);
    city.props.push({ kind: 'lamp', x, s, y: l.y, yaw, post: l.post, of: l });
  }
  for (const [dx, ds, kind, yaw] of [
    [9, -9, 'bench', -1.7],
    [11, 0, 'bench', -1.57],
    [9, 9, 'bench', -1.4],
    [6, 13, 'bin', 0],
    [4, -14, 'sign', 0],
  ])
    city.props.push({ kind, x: LOOKOUT.x + dx, s: LOOKOUT.s + ds, y: rise(LOOKOUT.x + dx, LOOKOUT.s + ds), yaw });
}

/** Everything that is drawn once. scene: the city's picture; box and join: its little tools. */
export function heights(scene, { box, join }) {
  const W = scene.w,
    add = (g, m, cast = false) => {
      const q = new THREE.Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      q.frustumCulled = false;
      (scene.uphill = scene.uphill || []).push({ q, cast });
      return scene.add(q);
    };
  // The land.
  {
    const { nx, ns, off, grid } = land(),
      P = new Float32Array(nx * ns * 3),
      O = new Float32Array(nx * ns),
      I = [];
    for (let b = 0; b < ns; b++)
      for (let a = 0; a < nx; a++) {
        const o = b * nx + a,
          x = HILLS.x0 + a * grid,
          s = HILLS.s0 + b * grid,
          deep = TUNNELS.some(c => Math.abs(s - c) < 11) && x > HILLS.mouth + 1;
        // Just below the road, so the two never fight for the same spot.
        P.set([x, deep ? Math.max(12, crown(x, s)) : crown(x, s) - (off[o] < 6.5 ? 0.5 : 0), -s], o * 3);
        O[o] = off[o];
      }
    for (let b = 0; b < ns - 1; b++)
      for (let a = 0; a < nx - 1; a++) {
        const x = HILLS.x0 + (a + 0.5) * grid,
          s = HILLS.s0 + (b + 0.5) * grid;
        if (x > HILLS.mouth && x < HILLS.mouth + grid && TUNNELS.some(c => Math.abs(s - c) < 11)) continue;
        const o = b * nx + a;
        I.push(o, o + 1, o + nx + 1, o, o + nx + 1, o + nx);
      }
    // The side towards the city ends in a bank of earth.
    const rim = P.length / 3,
      extra = [];
    for (let b = 0; b < ns; b++) {
      const o = b * nx + nx - 1;
      // Over a tunnel the bank ends above its arch, or a wall of rock would stand across the road.
      extra.push(P[o * 3] + 0.5, TUNNELS.some(c => Math.abs(-P[o * 3 + 2] - c) < 11) ? 8.4 : -4, P[o * 3 + 2]);
      if (b < ns - 1) I.push(o, rim + b, rim + b + 1, o, rim + b + 1, o + nx);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...P, ...extra], 3));
    g.setAttribute('off', new THREE.Float32BufferAttribute([...O, ...new Array(ns).fill(99)], 1));
    g.setIndex(I);
    g.computeVertexNormals();
    const mat = bend(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.5, side: THREE.DoubleSide }), 'FLIPY', {
      key: 'heights',
      uniforms: { uGD: { value: W.gd }, uTS: scene.uTS },
      vpars: 'attribute float off;varying float vOff;varying vec3 vUp;',
      vmain: 'vOff=off;vUp=normal;',
      fpars: 'uniform highp sampler2DArray uGD;uniform float uTS;varying float vOff;varying vec3 vUp;',
      color: `{vec2 P=vec2(vSP.x,-vSP.z+uTS);float n1=texture2D(uNoise,P/256.).r,n2=texture2D(uNoise,P/47.).g,n3=texture2D(uNoise,P/11.).r;
        vec3 gr=mix(texture(uGD,vec3(P/7.,1.)).rgb,texture(uGD,vec3(P/29.,1.)).rgb,.45);gr=gr*mix(vec3(.62,.8,.4),vec3(.95,.86,.45),smoothstep(.42,.62,n1*.6+n2*.4))*(.6+.75*n1);
        vec2 cu=abs(vUp.x)>abs(vUp.z)?vec2(P.y,vSP.y):vec2(P.x,vSP.y);vec3 rk=texture(uGD,vec3(cu/9.,4.)).rgb*.85;float st=1.-normalize(vUp).y;
        vec3 dirt=mix(texture(uGD,vec3(P/5.,4.)).rgb,vec3(.4,.34,.26),.5)*(.6+.5*n3);
        vec3 c=mix(gr,rk,smoothstep(.13,.24,st+n2*.05));c=mix(dirt,c,smoothstep(6.6,9.4,vOff+n3*2.4-1.2));
        float pad=length(P-vec2(${LOOKOUT.x}.,${LOOKOUT.s}.));c=mix(dirt*1.12,c,smoothstep(14.,18.,pad+n3*4.));c*=1.-.32*uWet;
        c=mix(c,vec3(.78,.82,.88)*(.86+.22*n3),uSnow*smoothstep(.3,.1,st)*smoothstep(.1,.5,n1+n3*.3));diffuseColor.rgb=c;}`,
    });
    add(g, mat, true);
  }
  // The road, from the last crossing through both tunnels.
  {
    const { list } = line(),
      P = [],
      N = [],
      U = [],
      I = [];
    list.forEach((p, i) => {
      const r = [Math.cos(p.yaw), -Math.sin(p.yaw)],
        within = p.x > HILLS.mouth && p.x < CITY,
        wide = within ? BORE + 0.1 : ROADWAY + 0.5;
      for (const q of [-1, -0.5, 0, 0.5, 1]) {
        P.push(p.x + r[0] * q * wide, p.h + 0.06, -(p.s + r[1] * q * wide));
        N.push(0, 1, 0);
        U.push(q * wide, i * 2, within ? 1 : 0);
      }
      if (i) for (let k = 0; k < 4; k++) I.push((i - 1) * 5 + k, i * 5 + k, i * 5 + k + 1, (i - 1) * 5 + k, i * 5 + k + 1, (i - 1) * 5 + k + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('lie', new THREE.Float32BufferAttribute(U, 3));
    g.setIndex(I);
    const m = add(
      g,
      bend(
        new THREE.MeshStandardMaterial({
          roughness: 0.9,
          envMapIntensity: 0.5,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        'FLIPY',
        {
          key: 'climb',
          uniforms: { uRD: { value: W.rd } },
          vpars: 'attribute vec3 lie;varying vec3 vLie;',
          vmain: 'vLie=lie;',
          fpars: 'uniform sampler2D uRD;varying vec3 vLie;',
          color: `{vec2 q=vLie.xy;float n1=texture2D(uNoise,q/61.).r,n3=texture2D(uNoise,q/9.).g,f=max(fwidth(q.x),.012);vec3 a=mix(texture2D(uRD,q/4.).rgb,texture2D(uRD,q/15.).rgb,.4);
          a=mix(vec3(dot(a,vec3(.33))),a,.35)*(.44+.3*n1);float ax=abs(q.x);a*=1.-.13*exp(-pow((ax-1.6)*1.6,2.))-.1*exp(-pow((ax-3.9)*1.6,2.));float wear=smoothstep(.12,.5,n3*.6+n1*.5);
          float side=1.-smoothstep(.06-f*.5,.06+f,abs(ax-5.2)),mid=1.-smoothstep(.055-f*.5,.055+f,abs(ax-.14));a=mix(a,vec3(.72),side*mix(.45,.9,wear));a=mix(a,vec3(.8,.52,.08),mid*mix(.45,.9,wear));
          a*=1.-.4*uWet*(1.-vLie.z);a=mix(a,vec3(.76,.8,.87),uSnow*(1.-vLie.z)*smoothstep(.35,.8,n1+n3*.35)*.8);diffuseColor.rgb=a;}`,
          rough: 'roughnessFactor=mix(.92,.42,uWet*(1.-vLie.z)*.8);',
          post: BORED('vLie.z'),
        },
      ),
    );
    m.renderOrder = 7;
  }
  // Barriers: a steel band on posts.
  {
    const steel = [0.27, 0.275, 0.285],
      parts = barriers().flatMap(b =>
        [
          box(0.07, 0.17, b.len + 0.1, 0, 0.62, 0, steel),
          box(0.05, 0.12, b.len + 0.1, 0.03 * b.side, 0.46, 0, [0.2, 0.205, 0.21]),
          box(0.12, 0.72, 0.12, 0.09 * b.side, 0, 0, [0.13, 0.13, 0.135]),
        ].map(g => g.rotateY(-b.yaw).translate(b.x, b.h, -b.s)),
      );
    add(join(parts), scene.paint, true);
  }
  // Tunnels: a lined tube between two faces of stone.
  const inner = bend(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), 'FLIPY', {
      key: 'bore',
      uniforms: { uTS: scene.uTS },
      fpars: 'uniform float uTS;',
      color: `{vec2 P=vec2(vSP.x,-vSP.z+uTS);float n=texture2D(uNoise,vec2(P.x/19.,vSP.y/7.+P.y/19.)).r;vec2 q=abs(fract(vec2(P.x/2.4,vSP.y/1.2))-.5);float seam=smoothstep(.47,.5,max(q.x,q.y));
        diffuseColor.rgb=mix(vec3(.5,.47,.42),vec3(.32,.42,.4),step(vSP.y,2.4))*(.65+.5*n)*(1.-.4*seam)*(1.-.35*smoothstep(.7,0.,vSP.y));}`,
      post: BORED('1.'),
    }),
    glow = bend(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 1.4) }), 'FLIPY', { key: 'c', noHook: true });
  const edge = arch(),
    stone = [0.17, 0.155, 0.135];
  for (const c of TUNNELS) {
    const P = [];
    for (let k = 0; k < edge.length - 1; k++) {
      const [s0, y0] = edge[k],
        [s1, y1] = edge[k + 1],
        [a, b] = [HILLS.mouth, CITY];
      P.push(a, y0, -(c + s0), b, y0, -(c + s0), b, y1, -(c + s1), a, y0, -(c + s0), b, y1, -(c + s1), a, y1, -(c + s1));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    add(g, inner, true);
    // Two rows of lamps below the roof.
    const lamps = [];
    for (let x = HILLS.mouth + 6; x < CITY - 3; x += 9) for (const q of [-1, 1]) lamps.push(box(1.9, 0.12, 0.3, x, 6.05, -(c + q * 4.4), [1, 1, 1]));
    add(join(lamps), glow);
    // The faces: an arch cut into a block, with a band above it.
    const s = new THREE.Shape(
      [
        [-11, 0],
        [11, 0],
        [11, 11],
        [-11, 11],
      ].map(p => new THREE.Vector2(...p)),
    );
    s.holes.push(new THREE.Path(arch(14, BORE + 0.14, 7.74, 3).map(p => new THREE.Vector2(...p))));
    const face = (x, deep) => {
      const e = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).toNonIndexed();
      e.deleteAttribute('uv');
      e.rotateY(Math.PI / 2).translate(x, 0, -c);
      const n = e.getAttribute('position').count,
        col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set(stone, i * 3);
      e.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return e;
    };
    const parts = [
      face(HILLS.mouth - 0.6, 7),
      face(CITY - 1.4, 1.6),
      box(0.7, 0.6, 22.6, HILLS.mouth - 0.8, 9.2, -c, [0.24, 0.225, 0.2]),
      box(0.7, 0.6, 22, CITY + 0.3, 9.2, -c, [0.24, 0.225, 0.2]),
      // A roof garden's floor between the houses.
      box(39, 2.4, 22, -33.5, 8.6, -c, [0.1, 0.1, 0.095]),
    ];
    add(join(parts), scene.paint, true);
  }
}
/** Inside a tunnel only its own lamps count. */
const BORED = k =>
  `{float in_=${k};float row=abs(fract((vSP.x+4.)/9.)-.5)*9.;vec3 l=vec3(1.,.78,.5)*(.34+.62*exp(-row*row*.09));outgoingLight=mix(outgoingLight,diffuseColor.rgb*l,in_*.93);}`;
