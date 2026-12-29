// The world: biomes as data, terrain, road, barriers, and rule-based scenery built from a seed.
import * as THREE from 'three';
import { drawShops } from './names.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { landmarks, taken, ROADSIDE } from './landmarks.js';
import { COLS, PAD, SEED, drawnGround, onPad, pads, under } from './footing.js';
import { STRAIT, bridgeNear, openAt, shoreAt } from './strait.js';
import { Scenery } from './scenery.js';
import { beachAt, GROUND_GLSL, WEAR_GLSL, SEA } from './ground.js';
import { G, ROAD, LTILE, bend, depthMat, noise, noiseArr, rng, hash, lerp, clamp, sstep, mod, tex, texArray, SKY_GLSL, BEND_GLSL } from './core.js';

/* Terrain numbers: P=[rolling height, start distance, ridge height, ridge start]  Q=[mesa height, mesa threshold, sea side(+1 right), base offset] */
export const BIOMES = [
  {
    id: 'neon',
    name: 'Neon Quarter',
    sub: 'Rain, signage, and somewhere to be',
    P: [1, 40, 0, 900],
    Q: [0, 1, 0, 0],
    ground: [6, 6, 6],
    tint: [0.42, 0.42, 0.5],
    night: 1,
    sky: 'neon',
    weather: 'rain',
    lamp: [0.62, 0.78, 1.25],
    barrier: 0,
    city: 1,
    grade: { sh: [0.86, 0.98, 1.16], hi: [1.1, 1.0, 1.02], sat: 1.22, con: 0.34 },
    wall: 1,
    shop: 1,
  },
  {
    id: 'harbour',
    name: 'Harbour Works',
    sub: 'Concrete, containers, wet slabs',
    P: [1.4, 60, 0, 900],
    Q: [0, 1, 0, 0],
    ground: [6, 6, 6],
    tint: [0.55, 0.52, 0.52],
    night: 0,
    sky: 'sunset',
    weather: 'damp',
    lamp: [1.2, 0.62, 0.28],
    barrier: 0,
    grade: { sh: [0.92, 0.95, 1.14], hi: [1.12, 1.0, 0.93], sat: 1.16, con: 0.38 },
    brutal: 1,
  },
  {
    id: 'mesa',
    name: 'Red Mesa',
    sub: 'Heat haze and long shadows',
    P: [7, 30, 10, 500],
    Q: [105, 0.565, 0, 0],
    ground: [0, 0, 5],
    tint: [1.45, 0.92, 0.6],
    night: 0,
    sky: 'fire',
    weather: 'clear',
    lamp: [1.2, 0.7, 0.35],
    barrier: 1,
    grade: { sh: [1.02, 0.93, 0.95], hi: [1.1, 1.0, 0.92], sat: 1.1, con: 0.3 },
  },
  {
    id: 'coast',
    name: 'Saltline Coast',
    sub: 'Windows down',
    P: [16, 34, 70, 260],
    Q: [0, 1, 1, 0],
    ground: [7, 1, 4],
    tint: [1.05, 1.05, 0.95],
    night: 0,
    sky: 'day',
    weather: 'clear',
    lamp: [1.1, 0.75, 0.42],
    barrier: 1,
    town: 1,
    grade: { sh: [0.95, 1.0, 1.08], hi: [1.08, 1.02, 0.94], sat: 1.2, con: 0.24 },
  },
  {
    id: 'alpine',
    name: 'Whitepass',
    sub: 'Snow falling straight down',
    P: [24, 26, 430, 190],
    Q: [0, 1, 0, 0],
    ground: [2, 2, 4],
    tint: [0.95, 0.98, 1.05],
    night: 0,
    sky: 'dawn',
    weather: 'snow',
    lamp: [1.15, 0.75, 0.42],
    barrier: 1,
    grade: { sh: [0.9, 0.98, 1.12], hi: [1.07, 1.0, 0.96], sat: 1.05, con: 0.26 },
  },
  {
    id: 'forest',
    name: 'Amberwood',
    sub: 'Low cloud in the pines',
    P: [20, 24, 150, 220],
    Q: [0, 1, 0, 0],
    ground: [3, 1, 4],
    tint: [0.95, 0.88, 0.72],
    night: 0,
    sky: 'overcast',
    weather: 'mist',
    lamp: [1.15, 0.7, 0.36],
    barrier: 1,
    grade: { sh: [0.95, 1.0, 1.02], hi: [1.08, 1.0, 0.9], sat: 1.1, con: 0.28 },
  },
];
export const biomeIndex = id => BIOMES.findIndex(b => b.id === id);

/** The wet road's mirror image. The ground must set rN and rPud. */
export const WET_POST = `if(uReflOn>.5){vec3 V=normalize(uCam-vWP);float fr=.03+.97*pow(1.-clamp(V.y,0.,1.),4.);vec2 su=gl_FragCoord.xy/uRes;su.x=1.-su.x;float D=length(vWP-uCam);vec2 j=rN.xy*vec2(-.05,.09)/(1.+D*.012);
     vec3 sharp=textureLod(uRefl,su+j,1.2).rgb;vec3 bl=vec3(0.);for(int i=0;i<5;i++){float k=float(i)-1.2;bl+=textureLod(uRefl,su+j*1.6+vec2(0.,k*.017),2.6+abs(k)*.5).rgb;}bl*=.2;
     float w=uWet*(1.-uSnow);// Tarmac is rough even when it is wet: only puddles come near a mirror, and no reflection is brighter than a lamp seen through rain.
     vec3 r=mix(bl*.62,mix(bl,sharp,.6),rPud);r/=1.+.45*max(r.r,max(r.g,r.b));float st=w*mix(.34,.72,rPud)*clamp(fr*2.1+.04,0.,1.)*uWetK*(1.-.55*smoothstep(50.,260.,D));outgoingLight=mix(outgoingLight,outgoingLight*.55+capped(r),st*uReflOn);}`;

/* ---------- the route: which biome is where, and tunnels hiding each change ---------- */
export const TUN = 340;
/** Metres behind a tunnel's mouth until daylight is gone. */
export const MOUTH = 52;
export class Route {
  constructor(seq, len = 5200, seed = 7, gap = 5200) {
    this.gap = gap;
    this.seq = seq;
    this.len = len;
    this.seed = seed;
  }
  seg(s) {
    return Math.floor(s / this.len);
  }
  biome(k) {
    return this.seq[mod(k, this.seq.length)];
  }
  /** a -> b blended by t, only inside the tunnel that straddles a segment boundary */
  at(s) {
    const k = this.seg(s),
      d = s - k * this.len,
      a = this.biome(k),
      n = this.biome(k + 1),
      p = this.biome(k - 1);
    if (this.seq.length < 2) return { a, b: a, t: 0, s0: s + 1e7 };
    if (d < TUN * 0.5) return { a: p, b: a, t: sstep(-40, 40, d), s0: k * this.len };
    return { a, b: n, t: sstep(-40, 40, d - this.len), s0: (k + 1) * this.len };
  }
  id(s) {
    const r = this.at(s);
    return r.t > 0.5 ? r.b : r.a;
  }
  tunnels(s) {
    if (this.seq.length < 2)
      return [
        [1e6, 1e6 + 1],
        [1e6, 1e6 + 1],
      ];
    const k = this.seg(s);
    const a = k * this.len,
      b = (k + 1) * this.len;
    return [
      [a - TUN / 2 - s, a + TUN / 2 - s],
      [b - TUN / 2 - s, b + TUN / 2 - s],
    ];
  }
  inTunnel(s) {
    if (this.seq.length < 2) return false;
    const d = mod(s + TUN / 2, this.len);
    return d < TUN;
  }
  /** How much the street lamps count near a tunnel: they stop some way before its mouth. */
  lamps(s) {
    if (this.seq.length < 2) return 1;
    const d = Math.abs(mod(s + this.len / 2, this.len) - this.len / 2);
    return sstep(TUN / 2 + 4, TUN / 2 + 46, d);
  }
  /** How much of the sky a tunnel hides here, 0 to 1: it closes over the first metres behind the mouth and opens over the last. */
  cover(s) {
    if (this.seq.length < 2) return 0;
    const d = Math.abs(mod(s + this.len / 2, this.len) - this.len / 2);
    return 1 - sstep(TUN / 2 - MOUTH, TUN / 2 + 4, d);
  }
  nearTunnel(s, m) {
    if (this.seq.length < 2) return false;
    const d = mod(s + TUN / 2 + m, this.len);
    return d < TUN + 2 * m;
  }
}

/* ---------- terrain height, mirrored in GLSL below ---------- */
function hB(b, x, s) {
  const { P, Q } = b,
    ax = Math.abs(x) - ROAD.half,
    sd = Math.sign(x);
  if (ax < 0) return -0.05;
  const n = noise(x / 512, s / 512),
    m = noise(x / 2048 + 0.37, s / 2048),
    r = 1 - Math.abs(2 * noise(x / 1024 + 0.71, s / 1024) - 1);
  let h = (n - 0.32) * P[0] * 2 * sstep(2, P[1] * 2.2, ax);
  h += Math.pow(r, 2.2) * P[2] * sstep(P[3] * 0.45, P[3] * 3.2, ax);
  if (Q[0] > 0) {
    const e = m + n * 0.05;
    let k = sstep(Q[1], Q[1] + 0.013, e);
    h += k * Q[0] * (0.8 + 0.2 * r) * sstep(60, 130, ax);
    h = lerp(h, Math.floor(h / 11) * 11 + Math.min(1, mod(h, 11) / 2.2) * 11, sstep(12, 30, h) * 0.75);
  }
  if (Q[2] * sd > 0) h = lerp(h * 0.35, beachAt(ax), sstep(5, 18, ax));
  return h * 1 - 0.12 + Q[3];
}
/** The land without level ground, tunnels or the strait. */
const bareAt = (route, x, s) => {
  const r = route.at(s);
  return r.t <= 0 ? hB(BIOMES[r.a], x, s) : r.t >= 1 ? hB(BIOMES[r.b], x, s) : lerp(hB(BIOMES[r.a], x, s), hB(BIOMES[r.b], x, s), r.t);
};
const padsOf = (route, from, to) => pads(route, from, to, (x, s) => bareAt(route, x, s));
export function heightAt(route, x, s) {
  const br = bridgeNear(route, s);
  let h = bareAt(route, x, s);
  if (Math.abs(x) > ROAD.half + 2) for (const p of padsOf(route, s, s)) h = lerp(h, p.y, onPad(p, x, s));
  if (route.seq.length > 1) {
    const d = Math.abs(mod(s + route.len / 2, route.len) - route.len / 2),
      ax = Math.abs(x) - ROAD.half;
    const k = 1 - sstep(TUN * 0.36, TUN * 0.5 - 2, d);
    // The hill begins behind the lining of the tunnel, which stands 1.6 m from the road.
    if (ax > 1.65) h = lerp(h, Math.max(h, 17 + noise(x / 300, s / 300) * 26 * sstep(0, 60, ax)), k * (1 - sstep(150, 420, ax)));
  }
  return br === null ? h : shoreAt(h, x, Math.abs(x) - ROAD.half, Math.abs(s - br));
}
const TERR_GLSL = `${GROUND_GLSL}
uniform sampler2D uNoise;uniform vec4 uPA,uQA,uPB,uQB;uniform float uTB,uHalf,uS0,uTunOn,uSegLen;uniform vec4 uBr,uPad[${PAD.max}];uniform float uPadY[${PAD.max}];
float nz(vec2 p){return textureLod(uNoise,p,0.).r;}
float hB(vec4 P,vec4 Q,float x,float s){float ax=abs(x)-uHalf;if(ax<0.)return -.05;
 float n=nz(vec2(x,s)/512.),m=nz(vec2(x,s)/2048.+vec2(.37,0.)),r=1.-abs(2.*nz(vec2(x,s)/1024.+vec2(.71,0.))-1.);
 float h=(n-.32)*P.x*2.*smoothstep(2.,P.y*2.2,ax);h+=pow(max(r,0.),2.2)*P.z*smoothstep(P.w*.45,P.w*3.2,ax);
 if(Q.x>0.){float e=m+n*.05;float k=smoothstep(Q.y,Q.y+.013,e);h+=k*Q.x*(.8+.2*r)*smoothstep(60.,130.,ax);h=mix(h,floor(h/11.)*11.+min(1.,mod(h,11.)/2.2)*11.,smoothstep(12.,30.,h)*.75);}
 if(Q.z*x>0.)h=mix(h*.35,beachAt(ax),smoothstep(5.,18.,ax));
 return h-.12+Q.w;}
float terrainY(vec2 xz){float rel=-xz.y,s=rel+uS0;float t=smoothstep(uTB-40.,uTB+40.,rel);float h=mix(hB(uPA,uQA,xz.x,s),hB(uPB,uQB,xz.x,s),t);
 {float v=smoothstep(2.,12.,abs(xz.x)-uHalf);if(v>0.)for(int i=0;i<${PAD.max};i++){vec4 q=uPad[i];if(q.z<=0.)break;vec2 o=max(abs(vec2(xz.x-q.x,rel-q.y))-q.zw,0.);h=mix(h,uPadY[i],v*(1.-smoothstep(0.,${PAD.out.toFixed(1)},length(o))));}}
 if(uTunOn>.5){float d=min(abs(rel-uTB),abs(rel-uTB+uSegLen));d=min(d,abs(rel-uTB-uSegLen));float ax=abs(xz.x)-uHalf;float k=1.-smoothstep(${(TUN * 0.36).toFixed(2)},${(TUN * 0.5 - 2).toFixed(2)},d);if(ax>1.65)h=mix(h,max(h,17.+nz(vec2(xz.x,s)/300.)*26.*smoothstep(0.,60.,ax)),k*(1.-smoothstep(150.,420.,ax)));}
 if(uBr.y>.5){float d=abs(rel-uBr.x),ax=abs(xz.x)-uHalf,sk=${STRAIT.drop.toFixed(1)}*(1.-smoothstep(uBr.y+20.,uBr.y+560.,d));if(xz.x>0.)h-=sk*smoothstep(10.,44.,ax);else h+=16.*(1.-smoothstep(uBr.y+30.,uBr.y+420.,d))*smoothstep(4.,40.,ax);if(ax>1.55)h=mix(h,-${STRAIT.bed.toFixed(1)},1.-smoothstep(uBr.y-14.,uBr.y+12.,d));}
 return h;}
`;
const vec = a => new THREE.Vector4(...a);
const TU = {
  uPA: { value: vec([0, 0, 0, 0]) },
  uQA: { value: vec([0, 0, 0, 0]) },
  uPB: { value: vec([0, 0, 0, 0]) },
  uQB: { value: vec([0, 0, 0, 0]) },
  uTB: { value: 1e6 },
  uTunOn: { value: 1 },
  uSegLen: { value: 1e6 },
  uLA: { value: new THREE.Vector3() },
  uLB: { value: new THREE.Vector3() },
  uTiA: { value: new THREE.Vector3() },
  uTiB: { value: new THREE.Vector3() },
  uBr: { value: new THREE.Vector4(0, 0, 0, 0) },
  uPad: { value: Array.from({ length: PAD.max }, () => new THREE.Vector4()) },
  uPadY: { value: new Array(PAD.max).fill(0) },
};

function gridGeo(xs, zs) {
  const p = new Float32Array(xs.length * zs.length * 3),
    I = [];
  let o = 0;
  for (const z of zs)
    for (const x of xs) {
      p[o++] = x;
      p[o++] = 0;
      p[o++] = z;
    }
  const w = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      if (xs[i] * xs[i + 1] < 0) continue;
      const a = j * w + i;
      I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const n = new Float32Array(p.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setIndex(I);
  return g;
}
const rows = (a, b, st) => {
  const o = [];
  for (let z = a; z < b; z += st) o.push(z);
  return o;
};
const ZN = [...rows(-256, 640, 8), ...rows(640, 1600, 16), ...rows(1600, 3400, 64)].map(d => -d);

/* ---------- instanced pieces ---------- */
export class Pool {
  constructor(geo, mat, cap, { data = 0, depth = null, cast = false, recv = true } = {}) {
    this.m = new THREE.InstancedMesh(geo, mat, cap);
    this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    this.m.frustumCulled = false;
    this.cap = cap;
    this.m.castShadow = cast;
    this.m.receiveShadow = recv;
    if (depth) this.m.customDepthMaterial = depth;
    if (data) {
      this.d = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      this.m.geometry.setAttribute('iD', this.d);
    }
    this.m.count = 0;
  }
  fill(chunks, key, base, keep = 1) {
    let n = 0;
    const M = this.m.instanceMatrix.array,
      C = this.m.instanceColor.array,
      D = this.d && this.d.array;
    for (const c of chunks) {
      const L = c[key];
      if (!L) continue;
      for (let i = 0; i < L.length && n < this.cap; i += 16) {
        if (keep < 1 && L[i + 12] > keep) continue;
        const cs = Math.cos(L[i + 6]),
          sn = Math.sin(L[i + 6]),
          o = n * 16;
        M[o] = cs * L[i + 3];
        M[o + 1] = 0;
        M[o + 2] = -sn * L[i + 3];
        M[o + 3] = 0;
        M[o + 4] = 0;
        M[o + 5] = L[i + 4];
        M[o + 6] = 0;
        M[o + 7] = 0;
        M[o + 8] = sn * L[i + 5];
        M[o + 9] = 0;
        M[o + 10] = cs * L[i + 5];
        M[o + 11] = 0;
        M[o + 12] = L[i];
        M[o + 13] = L[i + 1];
        M[o + 14] = -(L[i + 2] - base);
        M[o + 15] = 1;
        C[n * 3] = L[i + 7];
        C[n * 3 + 1] = L[i + 8];
        C[n * 3 + 2] = L[i + 9];
        if (D) {
          D[n * 4] = L[i + 10];
          D[n * 4 + 1] = L[i + 11];
          D[n * 4 + 2] = L[i + 12];
          D[n * 4 + 3] = L[i + 13];
        }
        n++;
      }
    }
    this.m.count = n;
    this.m.instanceMatrix.needsUpdate = true;
    this.m.instanceColor.needsUpdate = true;
    if (this.d) this.d.needsUpdate = true;
    this.full = n >= this.cap;
  }
}
const boxGeo = (seg = 1) => {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, seg);
  g.translate(0, 0.5, 0);
  return g;
};

/* ---------- sign lettering: invented names only ---------- */
const NEON = [
    'NOODLES',
    'KARAOKE',
    'ARCADE',
    '24H BATHS',
    'RADIO',
    'PHARMACY',
    'TEA ROOM',
    'HOTEL LUX',
    'RECORDS',
    'DINER',
    'LAUNDRY',
    'CINEMA',
    'SAUNA',
    'PAWN',
    'BILLIARDS',
    'OYSTERS',
  ],
  NC = ['#ff3d8b', '#35e6ff', '#ffb12e', '#a55bff', '#ff5a3c', '#58ffb0', '#ff77d0', '#7fb4ff'];
function neonAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 1024, 1024);
  NEON.forEach((t, i) => {
    const X = (i % 8) * 128,
      Y = ((i / 8) | 0) * 384,
      col = NC[i % NC.length];
    x.fillStyle = '#07060b';
    x.fillRect(X + 6, Y + 6, 116, 372);
    x.strokeStyle = col;
    x.lineWidth = 5;
    x.strokeRect(X + 13, Y + 13, 102, 358);
    x.fillStyle = i % 3 == 0 ? '#fff4ea' : col;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const ls = [...t];
    const h = Math.min(52, 340 / ls.length);
    x.font = `700 ${h * 0.98}px "Arial Narrow",Arial,sans-serif`;
    ls.forEach((l, k) => x.fillText(l, X + 64, Y + 192 + (k - (ls.length - 1) / 2) * h));
  });
  const H = ['LOWLIGHT 88.1', 'MERIDIAN AIR', 'NIGHT MARKET', 'SLOW DOWN, LOOK UP', 'VESPER COLA', 'ORBITAL FERRY'];
  H.forEach((t, i) => {
    const X = (i % 2) * 512,
      Y = 768 + ((i / 2) | 0) * 85,
      g = x.createLinearGradient(X, Y, X + 512, Y + 85);
    g.addColorStop(0, NC[i]);
    g.addColorStop(1, NC[(i + 3) % 8]);
    x.fillStyle = g;
    x.fillRect(X + 3, Y + 3, 506, 79);
    x.fillStyle = '#0b0714';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '800 44px Arial,sans-serif';
    x.fillText(t, X + 256, Y + 45, 480);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function shopAtlas() {
  const t = new THREE.CanvasTexture(drawShops(document.createElement('canvas')));
  t.flipY = false;
  t.anisotropy = 8;
  document.fonts
    ?.load?.('800 40px Overpass')
    .then(() => {
      drawShops(t.image);
      t.needsUpdate = true;
    })
    .catch(() => {});
  return t;
}
function gantryTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.draw = names => {
    const x = c.getContext('2d');
    for (let i = 0; i < 4; i++) {
      const X = (i % 2) * 512,
        Y = ((i / 2) | 0) * 256;
      x.fillStyle = '#0d4a38';
      x.fillRect(X, Y, 512, 256);
      x.strokeStyle = '#e9f3ec';
      x.lineWidth = 7;
      x.strokeRect(X + 12, Y + 12, 488, 232);
      x.fillStyle = '#f2f8f3';
      x.textBaseline = 'middle';
      x.textAlign = 'left';
      x.font = '600 50px "Segoe UI",Arial,sans-serif';
      const n = names[i % names.length];
      x.fillText(n.a, X + 36, Y + 82, 330);
      x.fillText(n.b, X + 36, Y + 164, 330);
      x.textAlign = 'right';
      x.fillText(n.ka, X + 478, Y + 82);
      x.fillText(n.kb, X + 478, Y + 164);
    }
    t.needsUpdate = true;
  };
  return t;
}

/* ---------- chunk generation: plain data from a seed, drawn later ---------- */
export const CH = 160;
/** Numbers for each piece in a chunk. */
const STRIDE = 16;
function buildChunk(route, ci, seed) {
  const R = rng(((ci + 50000) * 7919) ^ (seed * 104729)),
    s0 = ci * CH,
    o = {};
  const H = ROAD.half;
  const near = landmarks(route, s0 - 280, s0 + CH + 280, seed),
    free = (x, s, r) => !near.length || !taken(near, x, s, r);
  const br = bridgeNear(route, s0 + CH / 2),
    over = s => br !== null && openAt(Math.abs(s - br)) > 0.02;
  const add = (k, x, y, s, sx, sy, sz, ry = 0, c = [1, 1, 1], d = [0, 0, 0, 0]) => {
    if (Math.abs(x) > H + 5 && over(s)) return;
    if (near.length && Math.abs(x) > H + 5 && taken(near, x, s, k == 'sign' || k == 'bill' ? 17 : k == 'tree' ? 1 : Math.min(26, Math.max(sx, sz) / 2))) return;
    (o[k] || (o[k] = [])).push(x, y, s, sx, sy, sz, ry, c[0], c[1], c[2], d[0], d[1], d[2], d[3], 0, 0);
  };
  const kit = (x, y, s, sx, sy, sz, c, em = 0, mt = 0, ry = 0) => add('kit', x, y, s, sx, sy, sz, ry, c, [em, mt, R(), 0]);
  const bi = route.id(s0 + CH / 2),
    B = BIOMES[bi],
    exact = (x, s) => heightAt(route, x, s),
    h = (x, s) => drawnGround(exact, x, s);
  const conc = [0.5, 0.49, 0.48],
    steel = [0.2, 0.21, 0.23],
    dark = [0.09, 0.09, 0.1];
  // street lamps on both edges and the median: fixed rhythm so the light sweep has a beat
  const LP = ROADSIDE[B.id].lamp,
    gap = LP.gap,
    hi = LP.high,
    pc = LP.post,
    w = LP.shape == 'mast' ? 0.42 : LP.shape == 'curved' ? 0.18 : 0.22;
  for (let s = Math.ceil(s0 / gap) * gap; s < s0 + CH; s += gap) {
    if (route.nearTunnel(s, 14)) continue;
    for (const sd of [-1, 1]) {
      const x = sd * (H + 1.1),
        e = x - sd * (LP.arm - 0.4);
      kit(x, 0, s, w, hi, w, pc);
      if (LP.shape == 'mast') {
        kit(x - sd * 1.2, hi - 0.2, s, 3.4, 0.2, 3.4, pc);
        for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) kit(x - sd * 1.2 + a, hi - 0.35, s + b, 0.7, 0.16, 0.7, [1, 1, 1], 6);
      } else if (LP.shape == 'curved') {
        kit(x - sd * LP.arm * 0.2, hi - 0.1, s, LP.arm * 0.45, 0.12, 0.14, pc);
        kit(x - sd * LP.arm * 0.62, hi + 0.18, s, LP.arm * 0.5, 0.12, 0.14, pc);
        kit(e, hi - 0.04, s, 0.5, 0.24, 0.5, [1, 1, 1], 6);
      } else {
        kit(x - sd * (LP.arm / 2 - 0.1), hi - 0.1, s, LP.arm, 0.14, 0.16, pc);
        kit(e, hi - 0.2, s, 1.1, 0.12, 0.36, [1, 1, 1], 6);
      }
      add('glow', e, hi - 0.25, s, 5, 5, 1, 0, [1, 1, 1], [1, 0, 0, 0]);
      add('cone', e, 0, s, 1, hi / 10.2, 1);
    }
    kit(0, 0, s, w + 0.08, hi + 0.4, w + 0.08, pc);
    kit(0, hi + 0.3, s, 5.2, 0.14, 0.16, pc);
    for (const sd of [-1, 1]) {
      kit(sd * 2.3, hi + 0.2, s, 1.1, 0.12, 0.36, [1, 1, 1], 6);
      add('glow', sd * 2.3, hi + 0.15, s, 5, 5, 1, 0, [1, 1, 1], [1, 0, 0, 0]);
    }
  }
  // Poles that show the edge of the road when snow has buried it.
  if (B.id == 'alpine')
    for (let s = Math.ceil(s0 / 24) * 24; s < s0 + CH; s += 24)
      if (!route.inTunnel(s))
        for (const sd of [-1, 1]) {
          kit(sd * (H + 0.7), 0, s, 0.09, 2.6, 0.09, [0.7, 0.1, 0.04]);
          kit(sd * (H + 0.7), 1.9, s, 0.11, 0.35, 0.11, [0.8, 0.8, 0.78]);
        }
  // guard-rail posts
  if (B.barrier)
    for (let s = Math.ceil(s0 / 4) * 4; s < s0 + CH; s += 4)
      if (!route.inTunnel(s))
        for (const sd of [-1, 1])
          kit(
            sd * (H + 0.28),
            0,
            s,
            ROADSIDE[B.id].wood ? 0.2 : 0.12,
            ROADSIDE[B.id].wood ? 0.86 : 0.72,
            0.18,
            ROADSIDE[B.id].rail.map(v => v * 0.7),
          );
  // direction gantry
  if (hash(ci, 31) < 0.13 && !route.nearTunnel(s0 + 80, 120) && free(0, s0 + 80, 70) && !over(s0 + 80)) {
    const s = s0 + 80;
    for (const x of [-H - 2, 0, H + 2]) kit(x, 0, s, 0.6, 8.6, 0.6, steel);
    kit(0, 8.2, s, 2 * H + 5, 0.34, 0.34, steel);
    kit(0, 9.6, s, 2 * H + 5, 0.34, 0.34, steel);
    for (const x of [H * 0.33, H * 0.74]) add('gsign', x, 6.6, s - 0.5, 9.6, 4.6, 1, 0, ROADSIDE[B.id].sign, [(R() * 4) | 0, 0, 0, 0]);
    for (const x of [-H * 0.33, -H * 0.74]) kit(x, 6.6, s, 9.6, 4.6, 0.12, [0.25, 0.26, 0.27]);
  }
  // overpass
  const op =
    (B.city || B.brutal || B.town) &&
    hash(ci, 77) < (B.town ? 0.07 : 0.17) &&
    !route.nearTunnel(s0 + 110, 90) &&
    free(0, s0 + 112, 90) &&
    !over(s0 + 20) &&
    !over(s0 + 190);
  if (op) {
    const s = s0 + 112,
      w = B.brutal ? 20 : 13,
      y = 7.4;
    kit(0, y, s, 2 * H + 150, 1.5, w, conc, 0, 1);
    kit(0, y + 1.5, s - w / 2 + 0.3, 2 * H + 150, 1.1, 0.4, conc, 0, 1);
    kit(0, y + 1.5, s + w / 2 - 0.3, 2 * H + 150, 1.1, 0.4, conc, 0, 1);
    for (const x of [-H - 3, 0, H + 3]) for (const q of [-w * 0.3, w * 0.3]) kit(x, 0, s + q, x ? 1.6 : 1.1, y, 1.6, conc, 0, 1);
    if (B.city) kit(0, y + 0.35, s - w / 2 - 0.06, 2 * H + 150, 0.12, 0.1, NCOL(R), 5);
  }
  const lay = (n, f) => {
    for (let i = 0; i < n; i++) {
      const sd = R() < 0.5 ? -1 : 1,
        s = s0 + R() * CH;
      f(sd, s);
    }
  };
  const inTun = s => route.nearTunnel(s, 30);
  if (B.city || B.brutal || B.town) structures();
  function bld(x, s, w, hh, d, lay_, lit, tint, y = 0) {
    add('bld', x, y, s, w, hh, d, 0, tint, [lay_, lit, R(), 1]);
  }
  function structures() {
    if (B.city) {
      for (const sd of [-1, 1]) {
        let s = s0 + R() * 5;
        while (s < s0 + CH - 6) {
          const d = 16 + R() * 18,
            w = 20 + R() * 12,
            t = Math.pow(R(), 2.4),
            hh = 16 + R() * 26 + t * 70,
            x = sd * (H + 15 + w / 2 + R() * 3),
            L = [0, 1, 2, 3, 5, 4][(R() * 6) | 0],
            lit = 0.5 + R() * 0.9,
            g = 0.55 + R() * 0.5,
            tt = [g, g, g * 1.08];
          if (!inTun(s + d / 2)) {
            const c = s + d / 2;
            bld(x, c, w, hh, d, L, lit, tt);
            if (hh > 34) {
              bld(x + sd * 3, c, w * 0.62, hh * (0.25 + R() * 0.4), d * 0.62, L, lit, tt, hh);
            }
            for (let k = 0; k < 3; k++)
              kit(x + (R() - 0.5) * w * 0.7, hh, s + d * (0.2 + R() * 0.6), 2 + R() * 2.5, 1.2 + R() * 2, 2 + R() * 2, [0.16, 0.16, 0.18]);
            if (R() < 0.85) {
              const n = 1 + ((R() * 2.4) | 0);
              for (let k = 0; k < n; k++) {
                const fx = x - sd * (w / 2 + 0.9),
                  sh = 9 + R() * 11;
                add(
                  'sign',
                  fx,
                  5 + R() * Math.max(4, hh * 0.5 - sh),
                  s + d * (0.15 + (0.7 * (k + R() * 0.5)) / n),
                  ((1.7 * sh) / 9) * 1.3,
                  sh,
                  0.25,
                  0,
                  [1, 1, 1],
                  [(R() * 16) | 0, R() < 0.12 ? 1 : 0, R(), 0],
                );
              }
            }
            if (R() < 0.16 && hh < 44) add('bill', x - sd * w * 0.3, hh + 1.2, c, 15, 6, 1, -sd * 0.5, [1, 1, 1], [(R() * 6) | 0, 0, R(), 0]);
            if (R() < 0.45) kit(x - sd * (w / 2 + 0.12), 0, s + 0.3, 0.18, hh, 0.18, NCOL(R), 4.5);
            if (R() < 0.35) kit(x, hh + 0.1, s + 0.1, w, 0.22, 0.22, NCOL(R), 4.5);
            if (hh > 60) add('glow', x, hh * 1.4, c, 3, 3, 1, 0, [4, 0.2, 0.12], [0, 1, R(), 0]);
          }
          s += d + 1.5 + (R() < 0.12 ? 12 : 0);
        }
        for (let k = 0; k < 4; k++) {
          const w = 26 + R() * 22,
            hh = 40 + R() * 90 + Math.pow(R(), 3) * 90,
            s = s0 + R() * CH;
          if (!inTun(s) && !inTun(s + 30)) {
            const x = sd * (H + 80 + R() * 130);
            bld(x, s, w, hh, 24 + R() * 20, [0, 1, 2, 3][(R() * 4) | 0], 0.5 + R(), [0.6, 0.6, 0.68]);
            if (R() < 0.4) kit(x - sd * (w / 2 + 0.2), 6, s, 0.4, hh - 6, 0.4, NCOL(R), 3.5);
            if (hh > 95) add('glow', x, hh + 3, s, 6, 6, 1, 0, [4, 0.2, 0.12], [0, 1, R(), 0]);
          }
        }
        if (R() < 0.75) {
          const w = 44 + R() * 40,
            hh = 170 + R() * 210,
            x = sd * (330 + R() * 520),
            s = s0 + R() * CH;
          bld(x, s, w, hh, 50, [1, 2, 2][(R() * 3) | 0], 0.7 + R() * 0.6, [0.62, 0.58, 0.72]);
          bld(x, s, w * 0.6, hh * 0.22, 34, 2, 1, [0.62, 0.58, 0.72], hh);
          add('glow', x, hh * 1.24, s, 11, 11, 1, 0, [4, 0.2, 0.12], [0, 1, R(), 0]);
        }
      }
    }
    if (B.brutal) {
      for (const sd of [-1, 1]) {
        for (let s = Math.ceil(s0 / 40) * 40; s < s0 + CH; s += 40) {
          if (inTun(s)) continue;
          const x = sd * (H + 10.5);
          kit(x, 0, s, 7.5, 13.5, 9, [0.17, 0.165, 0.17], 0, 1);
          kit(x, 13.5, s, 9.5, 0.9, 10.6, [0.13, 0.13, 0.135], 0, 1);
          const cols = [
            [0.52, 0.09, 0.055],
            [0.72, 0.25, 0.05],
            [0.5, 0.1, 0.07],
            [0.66, 0.2, 0.05],
            [0.16, 0.22, 0.27],
          ];
          const c = sd < 0 ? cols[R() < 0.8 ? 0 : 4] : cols[R() < 0.75 ? 1 : 3];
          const n = 2 + ((R() * 2) | 0);
          for (let k = 0; k < n; k++)
            for (let q = 0; q < 2; q++)
              add('cont', sd * (H + 9.5 + (R() - 0.5) * 0.5), k * 2.75, s + 13.2 + q * 13.6, 3.2, 2.7, 13, 0, R() < 0.84 ? c : cols[(R() * 5) | 0], [
                0,
                0,
                R(),
                0,
              ]);
          if (R() < 0.5)
            for (let k = 0; k < 2 + R() * 3; k++)
              add('cont', sd * (H + 24 + R() * 3), k * 2.75, s + 16 + R() * 10, 3.2, 2.7, 13, 0, cols[(R() * 5) | 0], [0, 0, R(), 0]);
        }
        let s = s0;
        while (s < s0 + CH - 20) {
          const d = 26 + R() * 26,
            w = 24 + R() * 26,
            hh = 22 + R() * 46,
            x = sd * (H + 48 + w / 2 + R() * 24),
            L = 6 + ((R() * 2) | 0);
          if (!inTun(s + d / 2)) {
            const c = s + d / 2,
              g = 0.62 + R() * 0.3,
              t = [g, g * 0.98, g * 0.97];
            bld(x, c, w, hh, d, L, 0.8, t);
            bld(x - sd * w * 0.18, c, w * 0.66, hh * 0.3, d * 1.22, L, 0.8, t, hh * 0.52);
            kit(x + sd * w * 0.3, 0, s + 2, 5, hh * 1.28, 5, [0.42, 0.41, 0.41], 0, 1);
          }
          s += d + 10 + R() * 26;
        }
        for (let k = 0; k < 3; k++) {
          const w = 30 + R() * 44,
            hh = 70 + Math.pow(R(), 2) * 200,
            x = sd * (170 + R() * 640),
            s = s0 + R() * CH;
          bld(x, s, w, hh, 30 + R() * 30, [7, 6, 1, 0, 7][(R() * 5) | 0], 0.9, [0.66, 0.6, 0.68]);
        }
      }
      if (hash(ci, 5) < 0.4 && !inTun(s0 + 80)) {
        const sd = hash(ci, 6) < 0.5 ? -1 : 1,
          x = sd * (H + 34),
          s = s0 + 80,
          y = [0.62, 0.24, 0.06];
        for (const a of [-9, 9]) for (const b of [-8, 8]) kit(x + a, 0, s + b, 1.3, 34, 1.3, y);
        kit(x, 33, s - 8, 20, 1.6, 1.4, y);
        kit(x, 33, s + 8, 20, 1.6, 1.4, y);
        kit(x - sd * 10, 35, s, 78, 2, 2.4, y);
        kit(x, 35, s, 2.6, 17, 2.6, y);
        kit(x - sd * 20, 30, s, 3, 5, 3, [0.7, 0.7, 0.7]);
        add('glow', x - sd * 48, 37, s, 4, 4, 1, 0, [4, 0.3, 0.15], [0, 1, R(), 0]);
      }
    }
    if (B.town) {
      let s = s0 + R() * 14;
      while (s < s0 + CH - 10) {
        const d = 9 + R() * 8,
          w = 10 + R() * 8,
          hh = 5 + R() * 8,
          x = -(H + 22 + w / 2 + R() * 26);
        if (R() < 0.52 && !inTun(s)) {
          const y = h(x, s + d / 2) - 1.5;
          bld(
            x,
            s + d / 2,
            w,
            hh + 1.5,
            d,
            4 + ((R() * 2) | 0),
            0.8,
            [
              [1.35, 1.3, 1.22],
              [1.4, 1.12, 0.9],
              [1.3, 1.24, 1.05],
              [1.05, 1.22, 1.28],
            ][(R() * 4) | 0],
            y,
          );
          kit(x, y + hh + 1.5, s + d / 2, w + 0.8, 0.4, d + 0.8, [0.55, 0.2, 0.12]);
        }
        s += d + 7 + R() * 34;
      }
    }
  }
  // vegetation: [atlas cell, count per chunk, height min/max, nearest, furthest]
  const veg = {
    neon: [[3, 3, 6, 8, 6, 9]],
    harbour: [[9, 4, 1.4, 2.6, 5, 30]],
    mesa: [
      [7, 20, 3.2, 6.4, 5, 190],
      [8, 14, 3.4, 7, 6, 200],
      [9, 34, 0.8, 2.1, 3, 150],
    ],
    coast: [
      [5, 5, 8, 11, 5, 30],
      [6, 7, 11, 16, 5, 22],
      [9, 22, 1, 2.4, 3, 70],
      [3, 12, 5, 8, 20, 200],
    ],
    alpine: [
      [0, 95, 8, 19, 9, 330],
      [1, 60, 7, 17, 9, 330],
    ],
    forest: [
      [2, 84, 11, 20, 7, 300],
      [0, 48, 12, 22, 9, 300],
      [4, 58, 7, 12, 6, 170],
      [3, 26, 6, 12, 5.4, 120],
      [9, 40, 1, 2.2, 4.2, 44],
    ],
  }[B.id];
  for (const [cell, n, a, b, near, far] of veg)
    lay(n, (sd, s) => {
      if (B.id == 'coast' && sd > 0 && cell != 6 && cell != 9) sd = -1;
      let q = Math.pow(R(), 1.7),
        x = sd * (H + near + q * (far - near));
      if (B.id == 'coast' && sd > 0) x = H + 4 + R() * 8;
      if (inTun(s) && Math.abs(x) < H + 40) return;
      // Nothing grows on a wall: the ground may rise by no more than a man's height within three steps.
      const y = h(x, s);
      if (Math.abs(h(x - 2, s) - h(x + 2, s)) + Math.abs(h(x, s - 2) - h(x, s + 2)) > 6) return;
      if (y < -1 || (B.id == 'mesa' && y > 26)) return;
      const hh = a + R() * (b - a),
        g = 0.78 + R() * 0.34;
      add('tree', x, y - 0.12, s, hh, hh, 1, 0, B.id == 'alpine' ? [g * 1.05, g * 1.08, g * 1.12] : [g, g, g * 0.96], [cell, R() < 0.5 ? 1 : -1, R(), 0]);
    });
  if (B.id == 'coast')
    for (let s = Math.ceil(s0 / 24) * 24; s < s0 + CH; s += 24)
      if (!inTun(s)) {
        const hh = 12 + hash(s, 3) * 4;
        add('tree', H + 6, h(H + 6, s) - 0.1, s, hh, hh, 1, 0, [1, 1, 1], [6, hash(s) < 0.5 ? 1 : -1, 0, 0]);
      }
  const rk = {
    mesa: [16, 0.7, 3.2, [1.35, 0.72, 0.44]],
    alpine: [9, 0.8, 3, [0.72, 0.76, 0.84]],
    coast: [7, 0.6, 2, [0.9, 0.82, 0.7]],
    forest: [7, 0.6, 2, [0.55, 0.55, 0.5]],
  }[B.id];
  if (rk)
    lay(rk[0], (sd, s) => {
      const x = sd * (H + 5 + Math.pow(R(), 1.5) * 110);
      const y = h(x, s);
      if (y < -3 || y > 14 || inTun(s)) return;
      const k = rk[1] + Math.pow(R(), 2) * (rk[2] - rk[1]);
      add(R() < 0.5 ? 'rock1' : 'rock2', x, y - k * 0.15, s, k, k * (0.8 + R() * 0.5), k, R() * 6.28, rk[3]);
    });
  if (B.id == 'mesa' && hash(ci, 9) < 0.5 && !inTun(s0 + 80)) {
    const sd = hash(ci, 8) < 0.5 ? -1 : 1,
      x = sd * (H + 24 + R() * 30);
    add('cliff', x, h(x, s0 + 80) - 1, s0 + 80, 1.6, 1.8, 1.5, sd > 0 ? -1.57 : 1.57, [1.5, 0.76, 0.46]);
  }
  // power line poles in open country
  if (!B.city && !B.brutal)
    for (let s = Math.ceil(s0 / 60) * 60; s < s0 + CH; s += 60)
      if (!inTun(s)) {
        const x = -(H + 17),
          y = h(x, s);
        kit(x, y - 1, s, 0.32, 12, 0.32, [0.2, 0.14, 0.1]);
        kit(x, y + 9.6, s, 2.8, 0.2, 0.2, [0.2, 0.14, 0.1]);
      }
  settle(o, exact, H);
  return o;
}
/** Houses, containers and posts beside the road reach down to the lowest ground below them. What would hang over a cliff is left out. */
function settle(o, high, H) {
  for (const k of ['bld', 'cont', 'kit', 'rock1', 'rock2']) {
    const a = o[k];
    if (!a) continue;
    const keep = [];
    for (let i = 0; i < a.length; i += STRIDE) {
      const q = a.slice(i, i + STRIDE),
        [x, y, s, sx, , sz] = q,
        stone = k[0] === 'r';
      if (Math.abs(x) - sx / 2 > H + 4 && (k === 'cont' || stone || y < 1.2)) {
        const { low, top } = under(high, x, s, stone ? sx * 0.7 : sx, stone ? sz * 0.7 : sz);
        if (top - low > 9) continue;
        if (stone) q[1] = low - q[4] * 0.12;
        else if (k === 'cont') q[1] = y + (low + top) / 2 + 0.06;
        else if (y > low - 0.25) {
          q[4] += y - (low - 0.25);
          q[1] = low - 0.25;
        }
      }
      keep.push(...q);
    }
    o[k] = keep;
  }
}
const NCOL = R =>
  [
    [1, 0.12, 0.42],
    [0.1, 0.8, 1],
    [1, 0.5, 0.1],
    [0.5, 0.2, 1],
  ][(R() * 4) | 0];

/** Downtown, everything below this height is the street floor. high: above the ground, up: above the foot of this part of the building. The shader asks the same. */
export const STREET = 5.35;
/** The shop floor of a building, drawn over whatever wall is above it. Works on a, bE and bR; needs L, roof, vL, vLN and vD. */
export const SHOP_GLSL = `// Downtown has a street floor: shops with a door, a window and a name, now and then a shutter.
     if(uTown>.5&&vSP.y<${STREET}&&vL.y<${STREET}&&roof<.5){float u=abs(vLN.x)>.5?vL.z:vL.x,i=floor(u/5.6),f=fract(u/5.6),y=vL.y,r=fract(sin(i*12.98+vD.z*91.7+floor(vLN.x+.5)*3.+floor(vLN.z+.5)*7.)*43758.5),q=fract(r*57.31),z=fract(r*913.7),px=fwidth(u)+.01;
      vec3 fr=q<.35?vec3(.05,.055,.06):q<.65?vec3(.17,.085,.04):q<.85?vec3(.05,.11,.10):vec3(.33,.31,.28);vec3 ink=z<.2?vec3(.55,.06,.04):z<.4?vec3(.03,.20,.17):z<.6?vec3(.62,.36,.05):z<.8?vec3(.04,.08,.26):vec3(.45,.42,.36);bool lobby=L<3.5&&vD.z>.45;if(lobby){fr=mix(vec3(.10,.10,.11),vec3(.24,.23,.21),vD.z);ink=fr*1.25;r*=.85;q=.2;}
      float n=texture2D(uNoise,vec2(u,y)/9.+vD.z).r;a=fr*(.7+.6*n);bE=vec3(0.);bR=.6;float x=(f-.5)*5.6;float bay=step(abs(x),2.35);
      float pane=bay*step(.62,y)*step(y,3.3),door=bay*step(abs(x-(q<.5?1.5:-1.5)),.62)*step(.06,y)*step(y,2.75);
      float bars=max(1.-smoothstep(.03,.03+px,abs(fract(x/1.175+.5)-.5)*1.175),1.-smoothstep(.03,.03+px,abs(y-2.55)));
      float shut=step(.88,r);vec3 room=mix(vec3(1.,.70,.40),vec3(.78,.88,1.),step(.7,z))*(.35+.9*texture2D(uNoise,vec2(u*.31,y*.12+r)).r);float sh=step(y,2.3)*step(.4,fract(r*31.7))*(lobby?0.:1.);vec2 gd=vec2(floor(u*3.4),floor(y*1.7));float gr=fract(sin(dot(gd,vec2(12.9,78.2))+r*9.)*437.5);room*=mix(1.,(.3+.9*gr)*(.35+.65*step(.16,fract(y*1.7))),sh);room=mix(room,room*(.6+.8*vec3(gr,fract(gr*7.),fract(gr*13.))),sh*.7);room*=.65+.5*smoothstep(.6,3.1,y);
      float glass=max(pane,door)*(1.-bars*(1.-door))*(1.-shut);if(shut>.5&&pane+door>.5){a=vec3(.20,.21,.22)*(.55+.45*smoothstep(.1,.5,abs(fract(y*5.)-.5)));}
      if(glass>.5){float edge=door*(1.-smoothstep(.06,.06+px,.62-abs(x-(q<.5?1.5:-1.5))));a=mix(room*.13+.012,fr*.8,edge);bE=room*(1.-edge)*(uNight*.36+.035);bR=mix(.07,.6,edge);}
      float band=step(3.5,y)*step(y,4.55);if(band>.5){a=ink*(.75+.4*n);// Read from left to right on every side of the house.
      float right=abs(vLN.x)>.5?-sign(vLN.x):sign(vLN.z);vec2 nm=vec2(x*right/4.2+.5,(y-3.5)/1.05);float no=floor(fract(r*71.3+z)*32.);
      vec2 cell=vec2(mod(no,4.),floor(no/4.));float let=step(.01,nm.x)*step(nm.x,.99)*smoothstep(.32,.62,textureGrad(uShops,(cell+vec2(clamp(nm.x,.01,.99),1.-clamp(nm.y,.02,.98)))/vec2(4.,8.),vec2(dFdx(u)/16.8,dFdx(y)/8.4),vec2(dFdy(u)/16.8,dFdy(y)/8.4)).r);if(lobby)let*=step(.8,z);a=mix(a,vec3(.8,.77,.68),let);bE=let*mix(vec3(1.,.8,.5),ink*2.4+.1,.4)*uNight*.8;}
      if(y>4.75){a=mix(vec3(.36,.34,.31),vec3(.2,.19,.19),step(5.1,y))*(.75+.4*n);}a*=mix(.6,1.,smoothstep(0.,.9,y));}`;
export const streetFloor = (town, high, up) => town && high < STREET && up < STREET;
/* ---------- World ---------- */
export class World {
  /** Reads model files. Ready from the start, so cars need not wait for the ground. */
  reader() {
    const L = new GLTFLoader();
    L.register(p => {
      p.textureLoader = new THREE.TextureLoader();
      return { name: 'plain-images' };
    });
    return (this.L = L);
  }
  async load() {
    const late = true,
      L = this.L || this.reader();
    this.rocks = {};
    const [gd, gn, rd, rn, fd, fe, tr, cd, cn, cr] = await Promise.all([
      texArray('ground_d.webp', 8, { late }),
      texArray('ground_n.webp', 8, { srgb: false, late }),
      tex('road_d.webp', { late }),
      tex('road_n.webp', { srgb: false, late }),
      texArray('fac_d.webp', 8, { late }),
      texArray('fac_e.webp', 8, { late }),
      tex('trees.webp', { repeat: false, late }),
      tex('conc_d.webp'),
      tex('conc_n.webp', { srgb: false, late }),
      tex('corr_d.webp'),
      ...['rock1', 'rock2', 'cliff'].map(async n => {
        const g = await L.loadAsync(`assets/${n}.glb`);
        let m;
        g.scene.traverse(o => {
          if (o.isMesh) m = o;
        });
        m.updateWorldMatrix(true, false);
        const ge = m.geometry.clone();
        ge.applyMatrix4(m.matrixWorld);
        this.rocks[n] = { g: ge, m: m.material };
      }),
    ]);
    Object.assign(this, { gd, gn, rd, rn, fd, fe, tr, cd, cn, cr });
  }
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();
    this.group = new THREE.Group();
    scene.add(this.group);
    this.seed = SEED;
    this.base = 0;
    this.last = null;
    this.vis = {};
  }
  build() {
    const g = this.group;
    while (g.children.length) {
      const c = g.children.pop();
      c.geometry && c.geometry.dispose();
    }
    g.children.length = 0;
    G.uHalf.value = ROAD.half;
    G.uLampX.value = ROAD.half - 2.5;
    this.terrain();
    this.road();
    this.barriers();
    this.tunnel();
    this.water();
    this.pools();
    this.scenery?.dispose();
    this.scenery = new Scenery(g);
    this.scenery.on = this.vis.landmarks !== false;
    this.chunks.clear();
    this.last = null;
    if (this.gone) this.away(true);
  }
  terrain() {
    const H = ROAD.half,
      c = COLS;
    const xs = [...c.map(v => -(H + v)).reverse(), ...c.map(v => H + v)];
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.75 });
    const U = { ...TU, uGD: { value: this.gd }, uGN: { value: this.gn } };
    for (const k of ['uNoise', 'uS0', 'uHalf']) delete U[k];
    bend(mat, 'BEND', {
      key: 'terr',
      defines: { TERRAIN: 1 },
      uniforms: U,
      vpars: TERR_GLSL + 'varying vec3 vN2;',
      vnormal: `{vec3 q=(modelMatrix*vec4(position,1.)).xyz;float e=mix(2.5,16.,smoothstep(50.,320.,abs(q.x)-uHalf));float a=terrainY(q.xz+vec2(e,0.)),b=terrainY(q.xz-vec2(e,0.)),c=terrainY(q.xz+vec2(0.,e)),d=terrainY(q.xz-vec2(0.,e));objectNormal=normalize(vec3(b-a,2.*e,d-c));vN2=objectNormal;}`,
      fpars:
        'uniform highp sampler2DArray uGD,uGN;uniform vec3 uLA,uLB,uTiA,uTiB;uniform vec4 uBr,uQA,uQB;uniform float uTB;varying vec3 vN2;vec3 gN,gW;float gWet;' +
        GROUND_GLSL,
      color: `{if(uBr.y>.5&&vSP.y<-1.&&abs(vSP.x)<uHalf+3.9&&abs(-vSP.z-uBr.x)<uBr.y+13.)discard;float s=-vSP.z+uS0;vec2 uv=vec2(vSP.x,s)/8.;float t=smoothstep(uTB-40.,uTB+40.,-vSP.z);float nn=texture2D(uNoise,vec2(vSP.x,s)/256.).r,n2=texture2D(uNoise,vec2(vSP.x,s)/64.).g;
    float slope=1.-normalize(vN2).y;vec3 L=t<.5?uLA:uLB;vec3 T=mix(uTiA,uTiB,t);float far=smoothstep(60.,420.,length(vWP-uCam));
    vec3 a=mix(texture(uGD,vec3(uv,L.x)).rgb,texture(uGD,vec3(uv/4.,L.x)).rgb,.35+.5*far),b=mix(texture(uGD,vec3(uv,L.y)).rgb,texture(uGD,vec3(uv/4.,L.y)).rgb,.35+.5*far);
    // Rock is laid on from the side it faces, along the road or across it, so its texture is never pulled long.
    float side=step(.5,abs(vN2.x)/(abs(vN2.x)+abs(vN2.z)+1e-4)+(n2-.5)*.5);vec2 ca=vec2(vSP.x,vSP.y)/16.,cb=vec2(s,vSP.y)/16.,cu=mix(ca,cb,side),gx=mix(dFdx(ca),dFdx(cb),side),gy=mix(dFdy(ca),dFdy(cb),side),ux=dFdx(uv),uy=dFdy(uv);
    vec3 c=vec3(0.);if(slope>.05)c=mix(textureGrad(uGD,vec3(cu,L.z),gx,gy).rgb,textureGrad(uGD,vec3(cu/4.,L.z),gx/4.,gy/4.).rgb,.4);
    float m=smoothstep(.42,.6,nn+n2*.12);float k=smoothstep(.10,.24,slope+n2*.05);vec3 g=mix(a,b,m)*T*(.78+.5*nn);vec3 cl=c*mix(vec3(1.),T,.8);if(L.z<4.5)cl=mix(vec3(dot(cl,vec3(.33))),cl,.28)*1.15;
    if(L.z>4.5){float n3=texture2D(uNoise,vec2(s,vSP.x)/512.).g,y=vSP.y+nn*5.+n2*1.6;float st=fract(y/7.3),s2=fract(y/2.6+n3*3.);cl*=mix(1.,.74+.42*smoothstep(.05,.5,st),.45+.55*n3)*(.90+.16*smoothstep(.0,.35,s2));cl*=mix(vec3(1.),vec3(1.12,.94,.82),smoothstep(.45,.6,fract(y/23.)));}
    vec3 al=mix(g,cl,k);float sn=uSnow*smoothstep(.42,.12,slope+n2*.1);al=mix(al,vec3(.8,.84,.9)*(.86+.2*n2),clamp(sn*1.2,0.,1.));
    gN=mix(texture(uGN,vec3(uv,mix(L.x,L.y,step(.5,m)))).xyz,textureGrad(uGN,vec3(cu*2.,L.z),gx*2.,gy*2.).xyz,k)*2.-1.;gN.xy*=1.-far*.7;gW=mix(vec3(gN.x,0.,-gN.y),mix(vec3(1.,0.,0.),vec3(0.,0.,-1.),side)*gN.x+vec3(0.,gN.y,0.),k);gWet=0.;
    // The beach: sand, darker and shining where the last waves have been.
    {float ax=vSP.x-uHalf,sea=mix(uQA.z,uQB.z,t);if(uBr.y>.5)sea*=smoothstep(uBr.y+420.,uBr.y+620.,abs(-vSP.z-uBr.x));if(sea>.01&&ax>4.){float sd=sea*smoothstep(8.,14.,ax+n2*5.);vec3 sand=textureGrad(uGD,vec3(uv,0.),ux,uy).rgb;sand=mix(vec3(dot(sand,vec3(.33))),sand,.6)*vec3(1.5,1.28,1.)*(.8+.35*n2);float w=EDGE-max(washAt(s,uTime),max(washAt(s,uTime-1.4)*.97,washAt(s,uTime-2.8)*.9));gWet=sd*smoothstep(w-1.6,w+.3,ax);sand*=1.-.52*gWet;al=mix(al,sand,sd);gW*=1.-.85*gWet;}}
    float ed=smoothstep(uHalf+3.5,uHalf,abs(vSP.x));al*=1.-.25*ed;diffuseColor.rgb=al*(1.-.35*uWet);}`,
      rough: 'roughnessFactor=mix(mix(.96,.55,uWet*.7),.44,gWet);',
      normal: 'normal=normalize(normal+(viewMatrix*vec4(gW,0.)).xyz*.9);',
    });
    this.tGeo = gridGeo(xs, ZN);
    const m = new THREE.Mesh(this.tGeo, mat);
    m.frustumCulled = false;
    m.receiveShadow = true;
    this.terr = m;
    this.group.add(m);
  }
  road() {
    const H = ROAD.half;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 0.55 });
    this.roadU = {
      uRD: { value: this.rd },
      uRN: { value: this.rn },
      uLane: { value: new THREE.Vector4(ROAD.med, ROAD.inner, ROAD.n, ROAD.lane) },
      uSand: { value: 0 },
      uTone: { value: new THREE.Vector3(1, 1, 1) },
      uKerb: { value: new THREE.Vector3() },
    };
    bend(mat, 'BEND', {
      key: 'road',
      uniforms: this.roadU,
      fpars: `uniform sampler2D uRD,uRN,uRefl;uniform vec4 uLane;uniform float uSand,uReflOn,uWetK;uniform vec3 uTone,uKerb;uniform vec2 uRes;float rR,rPud,rMk;vec3 rN;${WEAR_GLSL}
   float ln(float d,float w,float f){return 1.-smoothstep(w-f,w+f,abs(d));}
   float ring(vec2 p,float t){vec2 c=floor(p);vec2 q=fract(p)-.5;vec2 h=fract(sin(vec2(dot(c,vec2(12.9,78.2)),dot(c,vec2(39.3,11.1))))*43758.5);float a=fract(t+h.x);float r=length(q-(h-.5)*.5);return sin((r-a*.45)*42.)*smoothstep(.07,.0,abs(r-a*.45))*(1.-a);}`,
      color: `{float s=-vSP.z+uS0,ax=abs(vSP.x);vec2 P=vec2(vSP.x,s);vec2 uv=P/4.;float dist=length(vWP-uCam);
    float n1=texture2D(uNoise,P/256.).r,n2=texture2D(uNoise,P/vec2(32.,128.)).g,n3=texture2D(uNoise,P/16.).r;
    vec3 a=mix(texture2D(uRD,uv).rgb,texture2D(uRD,uv*.25+.31).rgb,.4);vec3 nr=texture2D(uRN,uv).rgb;a=mix(vec3(dot(a,vec3(.33))),a,.35)*.62;a*=.72+.5*n1;a*=uTone;if(uKerb.x>.5){vec2 j=abs(fract(vec2((ax-uLane.x-uLane.y)/uLane.w,s/7.))-.5);float w=max(fwidth(s)/7.,.004);a*=1.-.42*smoothstep(.5-w*1.6-.004,.5,j.y)*step(0.,ax-uLane.x);a*=.93+.14*fract(sin(dot(floor(vec2((ax-3.)/uLane.w,s/7.)),vec2(12.9,78.2)))*437.);}
    float q=(ax-uLane.x-uLane.y)/uLane.w;float lf=fract(q);float inL=step(0.,q)*step(q,uLane.z);
    float track=(exp(-pow((lf-.26)*8.,2.))+exp(-pow((lf-.74)*8.,2.)))*inL;a*=1.-.16*track;a*=1.-.13*exp(-pow((lf-.5)*5.,2.))*inL; // worn wheel tracks, oil line
    float lane=floor(q);float ph=fract(sin(lane*91.7+floor(s/64.)*13.1)*437.);if(ph>.8&&inL>.5){float e=fract(s/64.);a*=mix(1.,.74,step(.12,e)*step(e,.12+ph*.5));} // resurfaced patches
    float cr=smoothstep(.012,.0,abs(fract(s/32.+n2*.004)-.5)-.0004);a*=1.-.35*cr*step(.35,n1);
    float f=max(fwidth(vSP.x),.012);float mk=0.;float ed=uLane.x+uLane.y;mk+=ln(ax-(ed-.12),.09,f);mk+=ln(ax-(ed+uLane.z*uLane.w+.12),.09,f);
    float dq=(lf>.5?lf-1.:lf)*uLane.w;float dash=step(fract(s/16.),.30);float isIn=step(.5,q)*step(q,uLane.z-.5);mk+=ln(dq,.075,f)*dash*isIn;
    if(q>uLane.z&&q<uLane.z+1.){mk+=0.;}
    float wear=smoothstep(.2,.55,n3*.6+n2*.6);mk=clamp(mk,0.,1.)*mix(.55,.95,wear);vec3 yel=mix(vec3(.82,.83,.8),vec3(.86,.6,.12),step(ax,ed)*.9);a=mix(a,yel*.8,mk);rMk=mk;
    float cat=ln(dq,.05,f*.5)*step(fract(s/16.+.31),.012)*isIn;a+=cat*vec3(1.2,1.,.7)*uNight*2.;
    float pud=smoothstep(.46,.68,n1*.62+n2*.42+.14*smoothstep(uHalf-4.,uHalf,ax)-.09*track);rPud=pud*smoothstep(.35,.9,uWet)*(1.-.75*smoothstep(35.,170.,dist));
    a*=1.-.46*uWet;a=mix(a,a*.72,rPud);
    float sn=0.;if(uSnow>.01){
     // Lanes are driven bare here and there, each at its own places; wind lays thin drifts slantwise over all of them.
     float wr=wearAt(lane+(vSP.x<0.?20.:0.),s)*inL,wob=(texture2D(uNoise,vec2(lane*.13+.07,s/256.)).r-.5)*.34,n4=texture2D(uNoise,vec2(vSP.x/22.+s/64.,s/128.)).r,n5=texture2D(uNoise,P/8.).g;
     float rut=exp(-pow((lf-.28+wob)*13.,2.))+exp(-pow((lf-.72+wob)*13.,2.));float bare=wr*(rut*(.55+.8*n3)+.30*wr*smoothstep(.42,.7,n4+n3*.2));bare+=.30*smoothstep(.6,.78,n4)*inL;bare*=1.-.75*smoothstep(uHalf-4.5,uHalf-1.,ax);
     float th=smoothstep(.16,.95,bare+(n5-.5)*.42);sn=uSnow*smoothstep(0.,.5,uSnow)*(1.-th*(.98-.3*uSnow));sn=clamp(sn*1.12,0.,.97);
     a*=1.-.22*uSnow*th;a=mix(a,vec3(.76,.8,.87)*(.80+.22*n3+.12*n4),sn);}
    if(uKerb.y>.5){float e=smoothstep(uHalf-5.5,uHalf-.2,ax),lf2=texture2D(uNoise,P/3.1).r*.6+texture2D(uNoise,P/1.3).r*.5;if(uKerb.y>1.5){float k=smoothstep(.60,.74,lf2+.34*e-.12)*step(.02,e);a=mix(a,mix(vec3(.36,.13,.03),vec3(.42,.27,.05),fract(lf2*9.)),k*.85*(1.-uSnow));}else a=mix(a,vec3(.52,.53,.55),.35*smoothstep(.45,.8,n1*.5+n3*.3+.4*e)*(1.-uWet));}
    float sa=uSand*smoothstep(.45,.8,n1+n3*.3+.55*smoothstep(uHalf-5.,uHalf,ax)-.2*track);a=mix(a,vec3(.55,.33,.18),sa*.75);
    rR=mix(mix(.9,.62,nr.r*.3),.5,uWet*.8);rR=mix(rR,.24,rPud);rR=mix(rR,.85,max(sn,sa));rR=mix(rR,rR*.8,mk);
    rN=vec3((nr.gb*2.-1.)*(1.-rPud)*.55/(1.+dist*.03),1.);
    if(uRain>.02&&dist<34.){float rr=ring(P*1.4,uTime*1.3)+ring(P*1.9+7.3,uTime*1.7);rN.xy+=vec2(rr,rr*.7)*.28*uRain*(.3+rPud)*smoothstep(34.,8.,dist);}
    diffuseColor.rgb=a;}`,
      rough: 'roughnessFactor=rR;',
      normal: 'normal=normalize(normal+(viewMatrix*vec4(rN.x,0.,-rN.y,0.)).xyz*.55);',
      post: WET_POST,
    });
    const xs = [];
    for (let i = -10; i <= 10; i++) xs.push(((H * i) / 10) * 1.0);
    xs[0] = -H - 1.7;
    xs[20] = H + 1.7;
    this.roadGeo = gridGeo(xs, ZN);
    const m = new THREE.Mesh(this.roadGeo, mat);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.position.y = 0.02;
    this.roadM = m;
    this.group.add(m);
  }
  strip(profile, mat, cast = true) {
    // extrude a 2D profile [x,y] along the road
    const n = profile.length,
      zs = ZN,
      p = [],
      uv = [],
      I = [];
    let L = [0];
    for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    for (let i = 0; i < n - 1; i++) {
      for (const z of zs)
        for (const k of [i, i + 1]) {
          p.push(profile[k][0], profile[k][1], z);
          uv.push(L[k], 0);
        }
    }
    const R = zs.length;
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < R - 1; j++) {
        const a = i * R * 2 + j * 2;
        I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.castShadow = cast;
    m.receiveShadow = true;
    if (cast) m.customDepthMaterial = this.dm;
    return m;
  }
  barriers() {
    this.dm = this.dm || depthMat('BEND');
    const H = ROAD.half;
    const U = { uCD: { value: this.cd }, uCN: { value: this.cn } };
    const conc = (key, extra = '') =>
      bend(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), 'BEND', {
        key,
        uniforms: U,
        fpars: 'uniform sampler2D uCD,uCN;',
        color: `{float s=-vSP.z+uS0;float hide=0.;${extra}vec3 a=texture2D(uCD,vec2(s,vSP.y+vSP.x*.3)/3.2).rgb;a=mix(vec3(dot(a,vec3(.33))),a,.5)*.82;float n=texture2D(uNoise,vec2(s/64.,vSP.y*.02)).r;a*=.7+.5*n;a*=mix(.55,1.,smoothstep(0.,.35,vSP.y));float j=abs(fract(s/8.)-.5)*8.;a*=1.-.6*smoothstep(3.97,3.99,j);
    float scuff=smoothstep(.62,.75,texture2D(uNoise,vec2(s/16.,.4)).g)*smoothstep(.12,.0,abs(vSP.y-.55));a=mix(a,vec3(.05),scuff*.5);float cat=step(.96,abs(fract(s/16.)-.5)*2.)*step(.8,vSP.y)*step(vSP.y,.95);a+=cat*vec3(1.6,.9,.2)*uNight;a=mix(a,vec3(.8,.84,.9),uSnow*smoothstep(.5,.95,vSP.y)*.8);diffuseColor.rgb=a*(1.-.3*uWet);}`,
      });
    const J = (x, s) => [
      [x - s * 0.62, 0],
      [x - s * 0.62, 0.08],
      [x - s * 0.4, 0.33],
      [x - s * 0.24, 1.05],
      [x + s * 0.24, 1.05],
      [x + s * 0.4, 0.33],
      [x + s * 0.62, 0.08],
      [x + s * 0.62, 0],
    ];
    this.median = this.strip(J(0, 1.35), conc('med'));
    this.group.add(this.median);
    this.sideC = [-1, 1].map(s => {
      const m = this.strip(J(s * (H + 0.35), 1), conc('side'));
      this.group.add(m);
      return m;
    });
    const rail = bend(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide, color: 0xa9adb0 }), 'BEND', {
      key: 'rail',
      uniforms: { uRail: (this.railU = { value: new THREE.Vector4(0.6, 0.6, 0.6, 0) }) },
      fpars: 'uniform vec4 uRail;',
      color:
        '{float s=-vSP.z+uS0;float n=texture2D(uNoise,vec2(s/32.,vSP.y*.3)).r;diffuseColor.rgb*=.6+.6*n;diffuseColor.rgb=uRail.rgb*(.62+.6*n)*mix(1.,.7+.5*texture2D(uNoise,vec2(s/2.7,vSP.y*9.)).r,uRail.w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.13,.06),smoothstep(.66,.8,n)*.5*(1.-uRail.w));float cat=step(.965,abs(fract(s/8.)-.5)*2.)*step(.52,vSP.y)*step(vSP.y,.66);diffuseColor.rgb+=cat*vec3(2.4,1.2,.2)*uNight;}',
    });
    const W = (x, s) => [
      [x, 0.4],
      [x - s * 0.07, 0.45],
      [x - s * 0.07, 0.52],
      [x, 0.585],
      [x - s * 0.07, 0.65],
      [x - s * 0.07, 0.72],
      [x, 0.77],
    ];
    this.sideR = [-1, 1].map(s => {
      const m = this.strip(W(s * (H + 0.2), s), rail);
      this.group.add(m);
      return m;
    });
    // city noise wall with a light line
    const wl = conc('wall');
    this.walls = [-1, 1].map(s => {
      const m = this.strip(
        [
          [s * (H + 3.2), 0],
          [s * (H + 3.2), 2.6],
          [s * (H + 3.5), 2.6],
          [s * (H + 3.5), 0],
        ],
        wl,
      );
      this.group.add(m);
      return m;
    });
  }
  tunnel() {
    const H = ROAD.half;
    const zs = [];
    for (let i = 0; i <= TUN; i += 10) zs.push(-(i - TUN / 2));
    const prof = [
      [-H - 1.6, 0],
      [-H - 1.6, 7.4],
      [-H + 1.6, 9.2],
      [H - 1.6, 9.2],
      [H + 1.6, 7.4],
      [H + 1.6, 0],
    ];
    const mk = () => {
      const p = [],
        I = [],
        uv = [];
      for (let i = 0; i < prof.length - 1; i++)
        for (const z of zs)
          for (const k of [i, i + 1]) {
            p.push(prof[k][0], prof[k][1], z);
            uv.push(0, 0);
          }
      const R = zs.length;
      for (let i = 0; i < prof.length - 1; i++)
        for (let j = 0; j < R - 1; j++) {
          const a = (i * R + j) * 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      // median wall
      const b = p.length / 3;
      for (const x of [-0.35, 0.35])
        for (const z of zs) {
          p.push(x, 0, z, x, 9.3, z);
          uv.push(0, 0, 0, 0);
        }
      for (let q = 0; q < 2; q++)
        for (let j = 0; j < R - 1; j++) {
          const a = b + (q * R + j) * 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    };
    const mat = bend(new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 'BEND', {
      key: 'tun',
      uniforms: { uCD: { value: this.cd } },
      fpars: 'uniform sampler2D uCD;float tE;',
      color: `{float s=-vSP.z+uS0;vec3 a=texture2D(uCD,vec2(s,vSP.y+abs(vSP.x))/4.).rgb;float tile=step(vSP.y,3.4);vec2 tq=abs(fract(vec2(s,vSP.y)/vec2(.6,.3))-.5);a=mix(a*.55,vec3(.62,.6,.54)*(1.-.35*step(.47,max(tq.x,tq.y))),tile*step(1.,abs(vSP.x)));a*=mix(.55,1.,smoothstep(0.,1.4,vSP.y));float band=step(3.4,vSP.y)*step(vSP.y,3.62);a=mix(a,vec3(.7,.28,.06),band);
     float row=abs(fract(s/12.)-.5)*12.;float lm=step(row,1.6)*step(9.1,vSP.y)*max(step(abs(abs(vSP.x)-uHalf*.5),.35),step(abs(abs(vSP.x)-uHalf*.86),.35));tE=lm;diffuseColor.rgb=a;}`,
      emissive: 'totalEmissiveRadiance+=tE*vec3(1.,.74,.42)*7.;',
    });
    this.tun = [0, 1].map(() => {
      const m = new THREE.Mesh(mk(), mat);
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    // portals
    const pm = bend(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 'ANCHOR', {
      key: 'portal',
      uniforms: { uCD: { value: this.cd } },
      fpars: 'uniform sampler2D uCD;',
      color: '{vec3 a=texture2D(uCD,vec2(vSP.x,vSP.y)/5.).rgb;float n=texture2D(uNoise,vSP.xy/40.).r;diffuseColor.rgb=a*(.45+.5*n)*(1.-.3*uWet);}',
    });
    const sh = new THREE.Shape();
    sh.moveTo(-H - 34, -3);
    sh.lineTo(H + 34, -3);
    sh.lineTo(H + 26, 17);
    sh.lineTo(H * 0.7, 21);
    sh.lineTo(-H * 0.7, 21);
    sh.lineTo(-H - 26, 17);
    const ho = new THREE.Path();
    ho.moveTo(-H - 1.6, -2.9);
    ho.lineTo(-H - 1.6, 7.4);
    ho.lineTo(-H + 1.6, 9.2);
    ho.lineTo(H - 1.6, 9.2);
    ho.lineTo(H + 1.6, 7.4);
    ho.lineTo(H + 1.6, -2.9);
    sh.holes.push(ho);
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 2.5, bevelEnabled: false });
    this.port = [0, 1, 2, 3].map(() => {
      const m = new THREE.Mesh(pg, pm);
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
  }
  water() {
    const make = low =>
      new THREE.ShaderMaterial({
        uniforms: { ...G, uBr: TU.uBr, uCaus: (this.uCaus = this.uCaus || { value: 1 }) },
        vertexShader: `${BEND_GLSL}${GROUND_GLSL}uniform vec4 uBr;uniform float uTime,uS0,uHalf;varying float vSink,vSwell;varying vec3 vSP,vWP;void main(){vec4 p=modelMatrix*vec4(position,1.);vSink=1.;vSwell=0.;${low ? '' : `vSink=uBr.y>.5?1.-smoothstep(uBr.y+20.,uBr.y+560.,abs(-p.z-uBr.x)):0.;p.y-=${STRAIT.drop.toFixed(1)}*vSink;if(vSink<.001){float ax=p.x-uHalf,s=-p.z+uS0;float c=pow(.5+.5*sin(washTurn(s,uTime)+(ax-EDGE)*.21),5.);vSwell=c*.42*smoothstep(EDGE-1.,EDGE+9.,ax)*(1.-smoothstep(EDGE+16.,EDGE+70.,ax));p.y+=vSwell;p.y=max(p.y,beachAt(ax)-.05);}`}vSP=p.xyz;p.y*=uFlip;p.xy+=bendOff(-p.z);vWP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
        fragmentShader:
          `${SKY_GLSL}${GROUND_GLSL}uniform sampler2D uNoise;uniform float uTime,uS0,uCaus,uWorldK;uniform vec3 uCam;uniform vec4 uBr;varying float vSink,vSwell;varying vec3 vSP,vWP;float rid(float v){return 1.-abs(2.*v-1.);}void main(){float s=-vSP.z+uS0;vec2 p=vec2(vSP.x,s);float D=length(vWP-uCam);vec2 e=vec2(.004,0.);
     #define W(q) (texture2D(uNoise,(q)/64.+vec2(uTime*.006,uTime*.004)).r+.5*texture2D(uNoise,(q)/32.-vec2(uTime*.009,.0)).g+.25*texture2D(uNoise,(q)/16.+vec2(.0,uTime*.013)).r)
     float h=W(p),hx=W(p+vec2(.5,0.)),hy=W(p+vec2(0.,.5));vec3 n=normalize(vec3((h-hx)*2.4,1.,(hy-h)*2.4)/vec3(1.+D*.045,1.,1.+D*.045));vec3 V=normalize(uCam-vWP);// Waves lean toward the eye, so far water mirrors the sky higher up and less of it than a flat pane would.
     float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);fr=mix(fr,min(fr,.42),smoothstep(60.,700.,D));vec3 r=reflect(-V,n);r.y=max(abs(r.y),.22*smoothstep(40.,500.,D));r=normalize(r);vec3 sk=skyAt(r,2.5);
     float off=vSP.x-(uHalf2);${low ? 'off=600.;' : 'if(uBr.y>.5)off+=600.*(1.-smoothstep(uBr.y-40.,uBr.y+30.,abs(-vSP.z-uBr.x)));'}float sh=smoothstep(20.,120.,off);vec3 deep=mix(vec3(.05,.24,.24),vec3(.012,.07,.12),sh)*(dot(uSunCol,vec3(.25))+dot(skyAt(vec3(0.,1.,0.),6.),vec3(.4)));vec3 c=mix(deep,sk,fr);float g=pow(max(dot(r,uSunDir),0.),260.);c+=min(uSunCol*g*2.6,vec3(1.5))*uWorldK*(1.-.8*smoothstep(90.,700.,D));
     ${
       low
         ? ''
         : `if(vSink<.001){float ax=off,edge=EDGE-washAt(s,uTime)+(h-.85)*1.6;if(ax<edge)discard;
      vec3 light=uSunCol*max(uSunDir.y,.05)*.62+skyAt(vec3(0.,1.,0.),6.)*.55;float dp=max(0.,vSP.y-beachAt(ax)+.12),turn=washTurn(s,uTime)+(ax-EDGE)*.21;
      // Shallow water: the sand shows through, with the light that the waves gather on it.
      vec2 q=p+(h-.8)*2.;float ca=rid(texture2D(uNoise,q/14.2+vec2(uTime*.011,-uTime*.007)).r)*rid(texture2D(uNoise,q/9.7+vec2(-uTime*.009,uTime*.013)).g);ca=pow(ca,4.)*4.2;
      vec3 sand=vec3(.33,.27,.18)*light*(1.+uCaus*ca*(1.-exp(-dp*3.))*exp(-dp*.5)*(1.-smoothstep(40.,190.,D))*min(1.6,dot(uSunCol,vec3(.4))));
      float thru=exp(-dp*vec3(1.05,.52,.46).x);vec3 body=mix(deep*1.1+vec3(.012,.085,.085)*light*.42,sand*exp(-dp*vec3(.9,.28,.24)),thru);c=mix(body,sk,fr*mix(.55,1.,smoothstep(0.,2.5,dp)));c+=min(uSunCol*pow(max(dot(r,uSunDir),0.),260.)*2.,vec3(1.2))*uWorldK*smoothstep(0.,1.,dp);
      // Breakers: white where a wave stands up, lace behind it, a thin line where the water ends.
      float up=pow(.5+.5*sin(turn),9.),zone=smoothstep(EDGE+30.,EDGE+7.,ax)*smoothstep(EDGE-1.,EDGE+3.,ax),n8=texture2D(uNoise,p/8.+vec2(0.,uTime*.02)).r,n9=texture2D(uNoise,p/3.1-vec2(uTime*.03,0.)).g;
      float gap_=texture2D(uNoise,vec2(ax/256.,s/64.+floor(turn/6.2831)*.37)).r;float roll=smoothstep(.34,.80,up*zone*(.55+1.5*smoothstep(.3,.62,gap_))+(n8-.5)*.9+(n9-.5)*.5),lace=smoothstep(.70,.86,rid(texture2D(uNoise,p/5.3+vec2(uTime*.012,0.)).r)*.72+n9*.42)*smoothstep(EDGE+13.,EDGE-1.,ax)*.6*(1.-smoothstep(60.,220.,D)*.6);
      float lip=smoothstep(1.5,.15,ax-edge)*(.55+.6*n9);float foam=clamp(max(roll,max(lace,lip)),0.,1.);foam*=mix(1.,.45+.75*smoothstep(.34,.60,texture2D(uNoise,p/2.3+vec2(uTime*.05,uTime*.02)).r*.6+n8*.45),.85);c=mix(c,vec3(.80,.86,.89)*light*(.66+.3*n9),foam*.88);}`
     }
     vec3 v=vWP-uCam;float fo=1.-exp(-pow(D*(uFog.x+uFog.y*.02),1.25));c=mix(c,hazeCol(normalize(v)),clamp(fo,0.,1.));gl_FragColor=vec4(c,1.);}`.replace(
            'uHalf2',
            ROAD.half.toFixed(2),
          ),
      });
    const xs = [];
    for (let x = 12; x < 84; x += x < 54 ? 2 : 5) xs.push(ROAD.half + x);
    for (let x = 90; x < 3200; x *= 1.35) xs.push(ROAD.half + x);
    this.sea = new THREE.Mesh(gridGeo(xs, ZN), make(false));
    this.sea.position.y = -3.4;
    this.sea.frustumCulled = false;
    this.group.add(this.sea);
    // The strait has water on the other side too, and under the bridge.
    const w = [];
    for (let x = 0; x < 3200; x = x ? x * 1.35 : 16) w.unshift(-x);
    w.push(ROAD.half + 12);
    this.low = new THREE.Mesh(gridGeo(w, ZN), make(true));
    this.low.position.y = -3.4 - STRAIT.drop;
    this.low.frustumCulled = false;
    this.low.visible = false;
    this.group.add(this.low);
  }
  pools() {
    const P = (this.P = {});
    const dm = this.dm;
    const add = (k, p) => {
      P[k] = p;
      this.group.add(p.m);
    };
    // buildings
    add(
      'bld',
      new Pool(
        boxGeo(),
        bend(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'ANCHOR', {
          key: 'bld',
          uniforms: { uFD: { value: this.fd }, uFE: { value: this.fe }, uShops: { value: (this.shops = shopAtlas()) } },
          vpars: 'attribute vec4 iD;flat varying vec4 vD;varying vec3 vL,vLN;',
          vmain: '{vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*sc;vLN=normal;vD=iD;}',
          fpars: 'uniform highp sampler2DArray uFD,uFE;uniform sampler2D uShops;flat varying vec4 vD;varying vec3 vL,vLN;vec3 bE;float bR;',
          color: `{float L=floor(vD.x+.5);float sz=L<.5?34.:L<1.5?100.:L<2.5?104.:L<3.5?52.:L<5.5?20.:L<6.5?21.:27.;vec2 uv=vec2(abs(vLN.x)>.5?vL.z:vL.x,vL.y)/sz;uv.x+=floor(vD.z*16.)/ (L<3.5?16.:6.);uv.y+=floor(vD.z*7.)*(L<3.5?.0:.1667);vec3 a=texture(uFD,vec3(uv,L)).rgb;vec3 e=texture(uFE,vec3(uv,L)).rgb;float base=mix(.55,1.,smoothstep(0.,9.,vL.y));
     float roof=step(.5,vLN.y);a=mix(a,vec3(.12),roof);e*=1.-roof;bE=e*e*vD.y*(uNight*2.1+.16*(1.-uNight));bR=mix(.8,.4,smoothstep(.16,.05,dot(a,vec3(.33)))*(1.-roof));
     a*=vColor.rgb*base;
     ${SHOP_GLSL}
     diffuseColor.rgb=a*(1.-.25*uWet);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*roof);}`,
          rough: 'roughnessFactor=bR;',
          emissive: 'totalEmissiveRadiance+=bE;',
        }),
        1500,
        { data: 1, depth: depthMat('ANCHOR'), cast: true },
      ),
    );
    // generic kit part: concrete / steel / light strips
    add(
      'kit',
      new Pool(
        boxGeo(),
        bend(new THREE.MeshStandardMaterial({ roughness: 0.65 }), 'ANCHOR', {
          key: 'kit',
          uniforms: { uCD: { value: this.cd } },
          vpars: 'attribute vec4 iD;flat varying vec4 vD;varying vec3 vL;',
          vmain: '{vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vD=iD;}',
          fpars: 'uniform sampler2D uCD;flat varying vec4 vD;varying vec3 vL;',
          color:
            '{vec3 k=vColor.rgb;if(vD.y>.5){vec3 a=texture2D(uCD,vec2(vL.x+vL.z,vL.y)/6.+vD.z).rgb;float n=texture2D(uNoise,vec2(vL.x+vL.z,vL.y)/50.+vD.z).r;k*=a*2.1*(.6+.7*n);k*=1.-.5*smoothstep(.55,.8,texture2D(uNoise,vec2((vL.x+vL.z)/7.,vL.y/90.)+vD.z).g);}diffuseColor.rgb=k*(1.-.25*uWet);}',
          emissive:
            '{float on=vD.x>5.5?uLampOn:uNight;vec3 ec=vD.x>5.5?uLampCol:vColor.rgb;float fl=vD.x>4.&&vD.x<5.6&&vD.z>.93?step(.25,fract(sin(floor(uTime*9.)*(3.+vD.z*7.))*437.)):1.;totalEmissiveRadiance+=ec*vD.x*on*fl*.8;}',
        }),
        5200,
        { data: 1, depth: depthMat('ANCHOR'), cast: true },
      ),
    );
    add(
      'cont',
      new Pool(
        boxGeo(),
        bend(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 }), 'ANCHOR', {
          key: 'cont',
          uniforms: { uCR: { value: this.cr } },
          vpars: 'attribute vec4 iD;flat varying vec4 vD;varying vec3 vL,vLN;',
          vmain: '{vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vLN=normal;vD=iD;}',
          fpars: 'uniform sampler2D uCR;flat varying vec4 vD;varying vec3 vL,vLN;float cR;',
          color:
            '{float u=abs(vLN.x)>.5?vL.z:vL.x;float rb=abs(fract(u/.36)-.5)*2.;float g=mix(.58,1.12,smoothstep(.25,.75,rb));vec3 t=texture2D(uCR,vec2(u,vL.y)/5.).rgb;float n=texture2D(uNoise,vec2(u,vL.y)/18.+vD.z).r;float fr=max(step(abs(vL.y-1.35),1.36)-step(abs(vL.y-1.35),1.2),0.);vec3 k=vColor.rgb*g*(.65+.6*n)*(.7+.6*dot(t,vec3(.4)));k=mix(k,vColor.rgb*.55,fr);float ru=smoothstep(.62,.78,n+.12*fr);k=mix(k,vec3(.16,.07,.035),ru*.7);cR=mix(.45,.9,ru);diffuseColor.rgb=k*(1.-.2*uWet);}',
          rough: 'roughnessFactor=cR;',
        }),
        900,
        { data: 1, depth: depthMat('ANCHOR'), cast: true },
      ),
    );
    // trees: camera-facing cutouts
    const q = new THREE.PlaneGeometry(1, 1);
    q.translate(0, 0.5, 0);
    const bb =
      'attribute vec4 iD;flat varying vec4 vD;vec4 bbPos(){vec4 o=modelMatrix*instanceMatrix[3];float h=length(instanceMatrix[1].xyz);vec2 f=normalize(vec2(uCamV.x-o.x,uCamV.z-o.z+.001));vec3 r=vec3(f.y,0.,-f.x);vec2 q=vec2(position.x*.8*iD.y,position.y);q=vec2(q.x*cos(iD.w)+q.y*sin(iD.w),q.y*cos(iD.w)-q.x*sin(iD.w));vec3 p=o.xyz+r*q.x*h+vec3(0.,max(q.y,0.)*h,0.);p.xz+=r.xz*sin(uTimeV*1.1+o.x+o.z*.3)*.012*h*position.y*position.y;if(uGaleV!=0.){float k=uGaleV*(.36+.1*sin(uTimeV*6.3+o.x*.7+o.z)+.05*sin(uTimeV*13.+o.z))*h*position.y*position.y;p.x+=k;p.y-=abs(k)*.3;}return vec4(p,1.);}';
    const tu = { uCamV: G.uCam, uTimeV: G.uTime, uGaleV: G.uGale, uTR: { value: this.tr } };
    const tcol = 'vec2 tuv=vec2((vD.x-floor(vD.x/5.)*5.+(.004+vU.x*.788))/5.,.5+vU.y*.499-(vD.x>4.5?.5:0.));';
    const tmat = bend(new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.42 }), 'ANCHOR', {
      key: 'tree',
      defines: { BILLBOARD: 1 },
      uniforms: tu,
      vpars: 'uniform vec3 uCamV;uniform float uTimeV,uGaleV;varying vec2 vU;' + bb,
      vmain: 'vU=uv;vD=iD;',
      vnormal: 'objectNormal=normalize(vec3(position.x*.9,.75+position.y*.4,.45));',
      fpars: 'uniform sampler2D uTR;varying vec2 vU;flat varying vec4 vD;float tL;',
      // A flat picture lit as the round thing it shows: its left faces left, its middle faces you, its top the sky.
      normal: '{vec2 b=vec2((vU.x-.5)*2.3*sign(vD.y),(vU.y-.42)*1.7);normal=normalize(vec3(b+(tL-.22)*vec2(.5,.9),.62));}',
      color: `{${tcol}vec4 t=texture2D(uTR,tuv);diffuseColor.a=t.a;tL=dot(t.rgb,vec3(.33));vec3 k=t.rgb*vColor.rgb;k*=mix(.42,1.12,smoothstep(0.,.7,vU.y))*1.12;float sn=uSnow*smoothstep(.35,.75,dot(t.rgb,vec3(.6,.9,.3))+vU.y*.12);k=mix(k,vec3(.78,.83,.9),clamp(sn,0.,.8));diffuseColor.rgb=k*(1.-.2*uWet);}`,
      emissive: '{float bk=pow(max(dot(normalize(vWP-uCam),uSunDir),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*bk*.35;}',
    });
    const td = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.42, side: THREE.DoubleSide }), 'ANCHOR', {
      key: 'treed',
      noHook: true,
      defines: { BILLBOARD: 1 },
      uniforms: tu,
      vpars: 'uniform vec3 uCamV;uniform float uTimeV,uGaleV;varying vec2 vU;' + bb,
      vmain: 'vU=uv;vD=iD;',
      fpars: 'uniform sampler2D uTR;varying vec2 vU;flat varying vec4 vD;',
      color: `{${tcol}diffuseColor.a=texture2D(uTR,tuv).a;}`,
    });
    add('tree', new Pool(q, tmat, 4200, { data: 1, depth: td, cast: true }));
    for (const k of ['rock1', 'rock2', 'cliff']) {
      const r = this.rocks[k];
      add(
        k,
        new Pool(
          r.g.clone(),
          bend(new THREE.MeshStandardMaterial({ map: r.m.map, normalMap: r.m.normalMap, roughness: 0.95 }), 'ANCHOR', {
            key: 'rock',
            vpars: 'varying vec3 vRN;',
            vmain: 'vRN=normalize(mat3(instanceMatrix)*normal);',
            fpars: 'varying vec3 vRN;',
            color:
              '{float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,.5)*1.3;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*smoothstep(.35,.75,vRN.y));}',
          }),
          k == 'cliff' ? 20 : 220,
          { depth: depthMat('ANCHOR'), cast: true },
        ),
      );
    }
    // neon signs + billboards + gantry signs
    this.neon = neonAtlas();
    this.gt = gantryTex();
    const sg = boxGeo();
    add(
      'sign',
      new Pool(
        sg.clone(),
        bend(new THREE.MeshStandardMaterial({ roughness: 0.5 }), 'ANCHOR', {
          key: 'sign',
          uniforms: { uNA: { value: this.neon } },
          vpars: 'attribute vec4 iD;flat varying vec4 vD;varying vec2 vU;varying vec3 vLN;',
          vmain: 'vU=uv;vD=iD;vLN=normal;',
          fpars: 'uniform sampler2D uNA;flat varying vec4 vD;varying vec2 vU;varying vec3 vLN;vec3 sE;',
          color:
            '{vec2 uv=vec2((mod(vD.x,8.)+vU.x)/8.,1.-(floor(vD.x/8.)*384.+(1.-vU.y)*384.)/1024.);vec3 t=texture2D(uNA,uv).rgb;float face=step(.5,abs(vLN.z));t=mix(t*0.+vec3(.02),t,face);float fl=vD.y>.5?mix(.2,1.,step(.35,fract(sin(floor(uTime*11.)*(1.7+vD.z))*921.3))):1.;sE=t*t*fl*(uNight*3.6+.12);diffuseColor.rgb=t*.25+.015;}',
          emissive: 'totalEmissiveRadiance+=sE;',
        }),
        420,
        { data: 1 },
      ),
    );
    add(
      'bill',
      new Pool(
        sg.clone(),
        bend(new THREE.MeshStandardMaterial({ roughness: 0.5 }), 'ANCHOR', {
          key: 'bill',
          uniforms: { uNA: { value: this.neon } },
          vpars: 'attribute vec4 iD;flat varying vec4 vD;varying vec2 vU;varying vec3 vLN;',
          vmain: 'vU=uv;vD=iD;vLN=normal;',
          fpars: 'uniform sampler2D uNA;flat varying vec4 vD;varying vec2 vU;varying vec3 vLN;vec3 sE;',
          color:
            '{vec2 uv=vec2((mod(vD.x,2.)+vU.x)*.5,1.-(768.+floor(vD.x/2.)*85.+(1.-vU.y)*85.)/1024.);vec3 t=texture2D(uNA,uv).rgb*step(.5,abs(vLN.z));sE=t*t*(uNight*2.2+.1);diffuseColor.rgb=t*.3+.02;}',
          emissive: 'totalEmissiveRadiance+=sE;',
        }),
        60,
        { data: 1 },
      ),
    );
    add(
      'gsign',
      new Pool(
        sg.clone(),
        bend(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'ANCHOR', {
          key: 'gsign',
          uniforms: { uNA: { value: this.gt } },
          vpars: 'attribute vec4 iD;flat varying vec4 vD;varying vec2 vU;varying vec3 vLN;',
          vmain: 'vU=uv;vD=iD;vLN=normal;',
          fpars: 'uniform sampler2D uNA;flat varying vec4 vD;varying vec2 vU;varying vec3 vLN;',
          color:
            '{vec2 uv=vec2((mod(vD.x,2.)+vU.x)*.5,1.-(floor(vD.x/2.)+1.-vU.y)*.5);vec3 t=texture2D(uNA,uv).rgb;t=mix(vColor.rgb,t,smoothstep(.25,.6,dot(t,vec3(.33))));diffuseColor.rgb=vLN.z>.5?t:vec3(.2);}',
          emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.4;',
        }),
        24,
        { data: 1 },
      ),
    );
    // glow sprites and lamp beams
    const gm = new THREE.ShaderMaterial({
      uniforms: G,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `${BEND_GLSL}attribute vec4 iD;uniform vec3 uCam;varying vec2 vU;varying vec3 vC;varying float vF;uniform float uTime,uNight,uLampOn;uniform vec3 uLampCol;void main(){vec4 o=modelMatrix*instanceMatrix[3];o.y*=uFlip;o.xy+=bendOff(-o.z);vU=uv*2.-1.;float sz=length(instanceMatrix[0].xyz);float D=distance(o.xyz,uCam);bool lamp=iD.x>.5;vC=lamp?uLampCol*uLampOn*.34:instanceColor*uNight*(iD.y>.5?smoothstep(.35,.5,abs(fract(uTime*.45+iD.z)-.5)):1.);vF=smoothstep(3.,16.,D)*smoothstep(1500.,500.,D);vec4 v=viewMatrix*o;v.xy+=(position.xy)*sz*(1.+D*.0016);gl_Position=projectionMatrix*v;}`,
      fragmentShader:
        'varying vec2 vU;varying vec3 vC;varying float vF;uniform float uLit;void main(){float r=length(vU);if(r>1.)discard;float a=pow(1.-r,3.)*.5+exp(-r*r*60.);gl_FragColor=vec4(vC*a*vF*uLit,1.);}',
    });
    add('glow', new Pool(new THREE.PlaneGeometry(1, 1), gm, 700, { data: 1, recv: false }));
    P.glow.m.renderOrder = 5;
    const cg = new THREE.CylinderGeometry(0.35, 4.6, 9.9, 20, 1, true);
    cg.translate(0, 4.95, 0);
    const cm = new THREE.ShaderMaterial({
      uniforms: { ...G, uCone: (this.uCone = { value: 1 }) },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `${BEND_GLSL}uniform vec3 uCam;varying vec3 vP,vN,vV;varying float vD;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);vP=vec3(p.x,position.y,p.z);p.y*=uFlip;p.xy+=bendOff(-(modelMatrix*instanceMatrix[3]).z);vN=normalize(normal);vV=normalize(uCam-p.xyz);vD=distance(uCam,p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader:
        'uniform float uLampOn,uTime,uCone,uLit;uniform vec3 uLampCol;uniform vec4 uFog;uniform sampler2D uNoise;varying vec3 vP,vN,vV;varying float vD;void main(){float e=pow(abs(dot(normalize(vN),vV)),2.2);float l=pow(clamp(vP.y/9.9,0.,1.),1.6);float n=.55+.9*texture2D(uNoise,vec2(vP.x*.02+uTime*.01,vP.y*.03-uTime*.012)).r;float a=e*l*n*smoothstep(2.,12.,vD)*smoothstep(240.,110.,vD);gl_FragColor=vec4(uLampCol*a*uLampOn*uLit*uCone*(.035+uFog.y*1.1),1.);}',
    });
    add('cone', new Pool(cg, cm, 90, { recv: false }));
    P.cone.m.renderOrder = 4;
  }
  setRoute(r) {
    this.route = r;
    this.onRoute?.();
    this.chunks.clear();
    this.last = null;
    const B = [...new Set(r.seq)].map(i => BIOMES[i].name.toUpperCase());
    const k = i => B[i % B.length];
    if (this.gt) this.gt.draw([0, 1, 2, 3].map(i => ({ a: k(i + 1), b: k(i + 2), ka: 4 + i * 3, kb: 19 + i * 11 })));
  }
  /** The expressway steps aside while Downtown is on, and comes back as it was. */
  away(on) {
    this.gone = on;
    for (const m of [this.terr, this.roadM, this.sea, this.low, this.median, ...this.sideC, ...this.sideR, ...this.walls, ...this.tun, ...this.port])
      m.visible = !on;
    this.last = null;
    this.dressed = null;
    if (this.scenery) this.scenery.group.visible = !on;
    if (on) {
      G.uLampGap.value = 48;
      for (const k in this.P) this.P[k].m.count = 0;
    }
  }
  /** Call every frame with the player's distance along the road. */
  update(s) {
    const r = this.route,
      ci = Math.floor(s / CH),
      A = r.at(s);
    const st = mod(s, LTILE);
    for (const m of [this.terr, this.roadM, this.sea, this.low, this.median, ...this.sideC, ...this.sideR, ...this.walls]) m.position.z = mod(s, 64);
    // biome uniforms: terrain blends between the segment we are in and the next boundary
    const k = r.seg(s),
      near = s - k * r.len < r.len * 0.5 && r.seq.length > 1;
    const a = BIOMES[near ? r.biome(k - 1) : r.biome(k)],
      b = BIOMES[near ? r.biome(k) : r.biome(k + 1)];
    TU.uPA.value.fromArray(a.P);
    TU.uQA.value.fromArray(a.Q);
    TU.uPB.value.fromArray(b.P);
    TU.uQB.value.fromArray(b.Q);
    TU.uTB.value = r.seq.length > 1 ? (near ? k * r.len : (k + 1) * r.len) - s : 1e6;
    TU.uTunOn.value = r.seq.length > 1 ? 1 : 0;
    TU.uSegLen.value = r.len;
    TU.uLA.value.fromArray(a.ground);
    TU.uLB.value.fromArray(b.ground);
    TU.uTiA.value.fromArray(a.tint);
    TU.uTiB.value.fromArray(b.tint);
    const flat = padsOf(r, s - 256, s + 3400).slice(0, PAD.max);
    TU.uPad.value.forEach((v, i) => {
      const p = flat[i];
      v.set(p ? p.x : 0, p ? p.s - s : 0, p ? p.wide : 0, p ? p.long : 0);
      TU.uPadY.value[i] = p ? p.y : 0;
    });
    const T = r.tunnels(s);
    G.uTun.value.set(T[0][0], T[0][1], T[1][0], T[1][1]);
    T.forEach(([p, q], i) => {
      const on = p < 1e5 && p < 3000 && q > -400;
      this.tun[i].visible = on;
      this.tun[i].position.z = -(p + q) / 2;
      this.port[i * 2].visible = this.port[i * 2 + 1].visible = on;
      this.port[i * 2].position.z = -p - 1;
      this.port[i * 2 + 1].position.z = -q - 1;
    });
    const cur = BIOMES[A.t > 0.5 ? A.b : A.a],
      seaOn = BIOMES[r.biome(k)].Q[2] || (r.seq.length > 1 && (near ? BIOMES[r.biome(k - 1)] : BIOMES[r.biome(k + 1)]).Q[2]);
    this.sea.visible = !!seaOn;
    const br = bridgeNear(r, s),
      spans = br !== null && Math.abs(br - s) < 3400 + STRAIT.half;
    this.low.visible = spans;
    TU.uBr.value.set(spans ? br - s : 0, spans ? STRAIT.half : 0, 0, 0);
    this.scenery.span(spans ? br - s : null);
    this.sideC.forEach(m => (m.visible = !cur.barrier));
    this.sideR.forEach(m => (m.visible = !!cur.barrier));
    this.walls.forEach(m => (m.visible = !!cur.wall));
    this.cur = cur;
    // The road changes its colour bit by bit, halfway through the tunnel.
    const from = ROADSIDE[BIOMES[A.a].id].road,
      to = ROADSIDE[BIOMES[A.b].id].road;
    this.roadU.uTone.value.set(...from.map((v, i) => lerp(v, to[i], A.t)));
    if (cur !== this.dressed) {
      this.dressed = cur;
      const Y = ROADSIDE[cur.id];
      this.roadU.uKerb.value.set(Y.joints, Y.edge, 0);
      this.railU.value.set(...Y.rail, Y.wood);
      G.uLampGap.value = Y.lamp.gap;
      G.uLampX.value = ROAD.half + 1.5 - Y.lamp.arm;
      this.lampHigh = Y.lamp.high - 0.2;
    }
    this.scenery.reach = (this.ahead || 10) * CH * 1.3;
    this.scenery.frame(s, G.uTime.value);
    if (ci !== this.last) {
      this.scenery.see(r, s, this.seed);
      this.last = ci;
      this.base = ci * CH;
      const want = [];
      const old = this.chunks;
      const nw = new Map();
      for (let c = ci - 2; c <= ci + (this.ahead || 10); c++) {
        const x = old.get(c) || buildChunk(r, c, this.seed);
        nw.set(c, x);
        want.push(x);
      }
      this.chunks = nw;
      for (const key in this.P) this.P[key].fill(want, key, this.base, key == 'tree' ? (this.plants ?? 1) : 1);
    }
    for (const key in this.P) {
      this.P[key].m.position.z = s - this.base;
      this.P[key].m.visible = this.vis[key] !== false;
    }
  }
  dispose() {}
}
export { buildChunk };
