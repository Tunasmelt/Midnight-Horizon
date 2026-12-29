// Shared maths, seeded randomness, the road path, and the shader patch that bends a straight world along it.
import * as THREE from 'three';
import { CAP_GLSL } from './light.js';
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  sstep = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)),
  mod = (a, n) => ((a % n) + n) % n;
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (a, b = 0) => rng((a * 73856093) ^ (b * 19349663) ^ 0x5bd1e995)();

/* ---------- road profile (metres). Lanes are per side, so 9 gives an 18-lane expressway ---------- */
/** `top` is the height of the road surface. Everything with tyres stands on it. */
export const ROAD = {
  top: 0.02,
  n: 9,
  lane: 3.5,
  med: 1.6,
  inner: 1.4,
  outer: 3,
  get half() {
    return this.med + this.inner + this.n * this.lane + this.outer;
  },
  laneX(i) {
    return this.med + this.inner + this.lane * (i + 0.5);
  },
};

/* ---------- the path: gentle sine stack, longest curve radius first ---------- */
const TAU = Math.PI * 2;
export const PX = [
    [110, TAU / 3100, 0.4],
    [26, TAU / 1270, 1.9],
    [5, TAU / 610, 4.1],
  ],
  PY = [
    [12, TAU / 1900, 1],
    [2.6, TAU / 700, 3.2],
  ];
const stk = (P, s) => P.reduce((a, [A, k, p]) => a + A * Math.sin(k * s + p), 0),
  dst = (P, s) => P.reduce((a, [A, k, p]) => a + A * k * Math.cos(k * s + p), 0);
/** Downtown is flat and open: no bends, no hills. */
let bent = 1;
export const flat = on => {
  bent = on ? 0 : 1;
  G.uBend.value = bent;
  G.uTown.value = on ? 1 : 0;
};
export const pathX = s => bent * stk(PX, s),
  pathY = s => bent * stk(PY, s),
  slopeX = s => bent * dst(PX, s),
  slopeY = s => bent * dst(PY, s);
export const curvature = s => bent * PX.reduce((a, [A, k, p]) => a - A * k * k * Math.sin(k * s + p), 0);

/* ---------- tileable value-noise used by both the CPU (placement) and the GPU (terrain) ---------- */
export const NP = 256,
  LTILE = 4096;
export const noiseArr = (() => {
  const r = rng(9177),
    out = new Float32Array(NP * NP);
  for (const [per, amp] of [
    [16, 0.5],
    [32, 0.27],
    [64, 0.15],
    [128, 0.08],
  ]) {
    const g = new Float32Array(per * per).map(() => r());
    for (let y = 0; y < NP; y++)
      for (let x = 0; x < NP; x++) {
        const fx = (x * per) / NP,
          fy = (y * per) / NP,
          ix = fx | 0,
          iy = fy | 0,
          tx = fx - ix,
          ty = fy - iy,
          sx = tx * tx * (3 - 2 * tx),
          sy = ty * ty * (3 - 2 * ty),
          q = (a, b) => g[(b % per) * per + (a % per)];
        out[y * NP + x] += amp * lerp(lerp(q(ix, iy), q(ix + 1, iy), sx), lerp(q(ix, iy + 1), q(ix + 1, iy + 1), sx), sy);
      }
  }
  return out;
})();
export function noise(u, v) {
  const x = mod(u, 1) * NP - 0.5,
    y = mod(v, 1) * NP - 0.5,
    ix = Math.floor(x),
    iy = Math.floor(y),
    tx = x - ix,
    ty = y - iy,
    q = (a, b) => noiseArr[mod(b, NP) * NP + mod(a, NP)];
  return lerp(lerp(q(ix, iy), q(ix + 1, iy), tx), lerp(q(ix, iy + 1), q(ix + 1, iy + 1), tx), ty);
}
const half = new Uint16Array(NP * NP * 4);
for (let i = 0; i < NP * NP; i++) {
  half[i * 4] = THREE.DataUtils.toHalfFloat(noiseArr[i]);
  half[i * 4 + 1] = THREE.DataUtils.toHalfFloat(noiseArr[(i * 7 + 4391) % (NP * NP)]);
  half[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
}
export const noiseTex = new THREE.DataTexture(half, NP, NP, THREE.RGBAFormat, THREE.HalfFloatType);
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.magFilter = noiseTex.minFilter = THREE.LinearFilter;
noiseTex.needsUpdate = true;

/* ---------- uniforms every world material shares ---------- */
const V = (...a) => new THREE[`Vector${a.length}`](...a);
export const G = {
  uPX: { value: V(0, 0, 0) },
  uPY: { value: V(0, 0) },
  uFlip: { value: 1 },
  uS0: { value: 0 },
  uTime: { value: 0 },
  uGale: { value: 0 },
  uCam: { value: V(0, 0, 0) },
  uSkyA: { value: null },
  uSkyB: { value: null },
  uSkyMix: { value: 0 },
  uSkyRotA: { value: 0 },
  uSkyRotB: { value: 0 },
  uSkyColA: { value: V(1, 1, 1) },
  uSkyColB: { value: V(1, 1, 1) },
  uSunDir: { value: V(0, 1, 0) },
  uSunCol: { value: V(1, 1, 1) },
  uFog: { value: V(0.0006, 0.02, 0, 0) },
  uFogTint: { value: V(1, 1, 1) },
  uGloom: { value: V(1, 1, 1) },
  uNight: { value: 0 },
  uLampOn: { value: 0 },
  uLampCol: { value: V(1, 0.62, 0.3) },
  uLampX: { value: 20 },
  uLampGap: { value: 48 },
  uTun: { value: V(1e6, 1e6 + 1, 1e6, 1e6 + 1) },
  uWet: { value: 0 },
  uSnow: { value: 0 },
  uFlash: { value: 0 },
  uNoise: { value: noiseTex },
  uHalf: { value: ROAD.half },
  uDebug: { value: 0 },
  uTech: { value: V(1, 1, 1, 1) },
  uRefl: { value: null },
  uReflOn: { value: 0 },
  uRes: { value: V(1, 1) },
  uBend: { value: 1 },
  uTown: { value: 0 },
  uRain: { value: 0 },
  uFogStr: { value: 1 },
  uHead: { value: V(0, 0, 0) },
  uGlow: { value: 1 },
  // The light mix: what cars and the world throw back, the wet mirror, the haze round the sun; and lamps, the sun's disc.
  uCarK: { value: 1 },
  uGlassK: { value: 1 },
  uWorldK: { value: 1 },
  uWetK: { value: 1 },
  uHaloK: { value: 1 },
  uLit: { value: 1 },
  uDiscK: { value: 1 },
};
export function setOrigin(s) {
  for (let i = 0; i < 3; i++) G.uPX.value.setComponent(i, mod(PX[i][1] * s + PX[i][2], TAU));
  for (let i = 0; i < 2; i++) G.uPY.value.setComponent(i, mod(PY[i][1] * s + PY[i][2], TAU));
  G.uS0.value = mod(s, LTILE);
}

const f = v => Number(v).toFixed(8);
export const BEND_GLSL = `
uniform vec3 uPX;uniform vec2 uPY;uniform float uFlip,uBend;
vec2 bendOff(float d){return uBend*vec2(${PX.map(([A, k], i) => `${f(A)}*(sin(${f(k)}*d+uPX.${'xyz'[i]})-sin(uPX.${'xyz'[i]}))`).join('+')},${PY.map(([A, k], i) => `${f(A)}*(sin(${f(k)}*d+uPY.${'xy'[i]})-sin(uPY.${'xy'[i]}))`).join('+')});}
`;
export const SKY_GLSL = `
uniform sampler2D uSkyA,uSkyB;uniform float uSkyMix,uSkyRotA,uSkyRotB,uFlash,uFogStr;uniform vec3 uSkyColA,uSkyColB,uSunDir,uSunCol,uFogTint,uGloom;uniform vec4 uFog;
vec3 skyTap(sampler2D t,vec3 d,float rot,vec3 col,float lod){vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5+rot,clamp(asin(clamp(d.y,-1.,1.))/1.5707963,.004,.995));return textureLod(t,uv,lod).rgb*col;}
vec3 skyAt(vec3 d,float lod){vec3 a=skyTap(uSkyA,d,uSkyRotA,uSkyColA,lod);if(uSkyMix>.001)a=mix(a,skyTap(uSkyB,d,uSkyRotB,uSkyColB,lod),uSkyMix);float wk=1.-smoothstep(.3,.75,a.b/max(a.g,1e-4));a.g=mix(a.g,min(a.g,a.r*.66),wk);a.b=mix(a.b,max(a.b,a.g*.42),wk);return a*uGloom+uFlash*vec3(.55,.6,.8)*(.35+.65*max(d.y,0.));}
vec3 hazeCol(vec3 d){vec3 h=normalize(vec3(d.x,.05,d.z));vec3 c=skyAt(h,5.5);c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.12)*uFogTint;float g=pow(max(dot(d,uSunDir),0.),6.);return c+uSunCol*g*.05*uFogStr;}
`;
export const HOOK_GLSL =
  SKY_GLSL +
  `
uniform float uTime,uNight,uLampOn,uLampX,uLampGap,uS0,uHalf,uDebug,uWet,uSnow,uRain,uTown,uGlow,uLit;uniform vec3 uLampCol,uCam,uHead;uniform vec4 uTun,uTech;uniform sampler2D uNoise;
varying vec3 vSP,vWP;
float tunIn(float s){return max(step(uTun.x,s)*step(s,uTun.y),step(uTun.z,s)*step(s,uTun.w));}
float tunSoft(float s){return max(smoothstep(uTun.x-2.,uTun.x+45.,s)*(1.-smoothstep(uTun.y-45.,uTun.y+2.,s)),smoothstep(uTun.z-2.,uTun.z+45.,s)*(1.-smoothstep(uTun.w-45.,uTun.w+2.,s)));}
// Downtown's lamps stand on both sides of every street of its grid.
float townLamp(float across,float along,float y){float d=abs(across-floor(across/100.+.5)*100.);float f=fract(along/100.)*100.;float q=min(abs(f-14.),min(abs(f-50.),abs(f-86.)));float e=max(abs(d-8.),0.);return 1./(q*q+e*e+y*y+30.);}
vec3 lampLight(vec3 p){float s=-p.z+uS0;if(uTown>.5){float y=max(6.4-p.y,1.);vec3 q=uLampCol*uLampOn*105.*(townLamp(p.x,s,y)+townLamp(s,p.x,y))*smoothstep(11.,5.,p.y)*smoothstep(-22.,-14.,p.x);return q/(1.+.55*max(0.,max(q.r,max(q.g,q.b))-.9));}float ds=abs(fract(s/uLampGap+.5)-.5)*uLampGap;float dx=min(abs(abs(p.x)-uLampX),abs(p.x)*1.15);float dy=max(9.5-p.y,1.);float q=ds*ds+dx*dx+dy*dy;return uLampCol*uLampOn*(150./(q+28.))*smoothstep(13.,6.,p.y);}
vec3 shadeHook(vec3 lit,vec3 alb,vec3 emi){
 float s=-vSP.z;float tIn=0.;if(abs(vSP.x)<uHalf+2.1&&vSP.y<11.)tIn=tunSoft(s);
 vec3 c=lit-emi;c*=1.-.93*tIn;
 c+=alb*lampLight(vSP)*uLit*(1.-tIn);
 if(tIn>0.){float row=abs(fract((s+uS0)/12.)-.5)*12.;c+=alb*tIn*vec3(1.,.78,.5)*(.42+.5*exp(-row*row*.12));}
 if(uHead.y>.01&&(s>1.||uTown>.5)){float s0=s;float hs=sin(uHead.z),hc=cos(uHead.z),hx=vSP.x-uHead.x,cx=hx*hc-s*hs;s=s*hc+hx*hs;float bw=.75+s*.16;float bm=exp(-pow((cx-.55)/bw,2.))+exp(-pow((cx+.55)/bw,2.));float k=smoothstep(2.7,10.,s)*(1.7*exp(-s/17.)+.2*exp(-s/60.))*smoothstep(2.1,.35,vSP.y-s*.012)*mix(1.,.5,smoothstep(.1,.6,vSP.y));c+=alb*vec3(1.,.93,.78)*min(bm*k,.6)*uHead.y*uLit*(1.-.72*uSnow)*step(1.,s);s=s0;}
 c+=emi;
 vec3 v=vWP-uCam;float dist=length(v);vec3 d=v/max(dist,.001);
 // Snow lets light through: it is blue in the shade and shines where you look toward the sun.
 if(uSnow*uGlow>.05){float sn=uSnow*smoothstep(.38,.62,min(alb.r,alb.g));if(sn>0.){float to=pow(max(dot(d,uSunDir),0.),3.);c+=alb*sn*(1.-tIn)*(uSunCol*vec3(1.05,.9,.82)*(.035+.16*to)+vec3(.012,.03,.07)*(1.-uNight*.8));}}
 float hy=max(vWP.y,0.);float dens=uFog.x+uFog.y*exp(-hy*.045)*.02;float fo=1.-exp(-pow(dist*dens,1.25));fo=clamp(fo,0.,1.)*(1.-tIn*.75);
 if(uDebug<.5||uDebug>4.5)c=mix(c,hazeCol(d),fo);
 if(uDebug>.5&&uDebug<1.5)c=alb*.9;            // fullbright
 else if(uDebug>1.5&&uDebug<2.5){vec2 k=floor(vec2(vSP.x,s+uS0)*.5);c=vec3(mix(.25,.75,mod(k.x+k.y+floor(vSP.y*.5),2.)));} // 2 m checker
 else if(uDebug>2.5&&uDebug<3.5)c=vec3(.55)*(.6+.4*clamp(lit/max(alb,.02),0.,1.));   // blockout
 return c;}
`;
const ch = THREE.ShaderChunk;
ch.project_vertex = `
#if defined(BEND)||defined(ANCHOR)||defined(FLIPY)
 vec4 bwp=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  bwp=instanceMatrix*bwp;
 #endif
 bwp=modelMatrix*bwp;
 #ifdef BILLBOARD
  bwp=bbPos();
 #endif
 #ifdef TERRAIN
  bwp.y+=terrainY(bwp.xz);
 #endif
 #ifdef HOOK
  vSP=bwp.xyz;
 #endif
 bwp.y*=uFlip;
 #ifdef BEND
  bwp.xy+=bendOff(-bwp.z);
 #endif
 #ifdef ANCHOR
  #ifdef USE_INSTANCING
   bwp.xy+=bendOff(-(modelMatrix*instanceMatrix[3]).z);
  #else
   bwp.xy+=bendOff(-modelMatrix[3].z);
  #endif
 #endif
 #ifdef HOOK
  vWP=vec3(bwp.x,bwp.y,bwp.z);
 #endif
 vec4 mvPosition=viewMatrix*bwp;gl_Position=projectionMatrix*mvPosition;
#else
${ch.project_vertex}
#endif`;
ch.worldpos_vertex = `
#if defined(BEND)||defined(ANCHOR)||defined(FLIPY)
 #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
 vec4 worldPosition=bwp;
 #endif
#else
${ch.worldpos_vertex}
#endif`;
ch.opaque_fragment = `
#ifdef HOOK
 outgoingLight=shadeHook(outgoingLight,diffuseColor.rgb,totalEmissiveRadiance);
#endif
${ch.opaque_fragment}`;
/** Bend a material along the road. mode: BEND (per vertex), ANCHOR (whole object moves rigidly), FLIPY (player car). opt.vert / opt.frag add code. */
export function bend(mat, mode = 'BEND', opt = {}) {
  mat.defines = { ...(mat.defines || {}), [mode]: 1, ...(opt.defines || {}) };
  if (!opt.noHook) mat.defines.HOOK = 1;
  const key = mode + (opt.key || '') + (opt.noHook ? 'n' : '');
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = sh => {
    for (const k in G) sh.uniforms[k] = G[k];
    sh.uniforms.uShineK = opt.glass ? G.uGlassK : opt.car || (opt.noHook && mode == 'FLIPY') ? G.uCarK : G.uWorldK;
    if (opt.uniforms) Object.assign(sh.uniforms, opt.uniforms);
    sh.vertexShader = sh.vertexShader.replace(
      '#include <common>',
      `#include <common>\n${BEND_GLSL}\n${opt.noHook ? '' : 'varying vec3 vSP,vWP;'}\n${opt.vpars || ''}`,
    );
    if (opt.vmain) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${opt.vmain}`);
    if (opt.vnormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${opt.vnormal}`);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <common>',
      `#include <common>\nuniform float uShineK;${CAP_GLSL}\n${opt.noHook ? '' : HOOK_GLSL}\n${opt.fpars || ''}`,
    );
    // Whatever a surface throws back is turned down by the light mix, and never flashes.
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>\n${opt.fill ? `reflectedLight.indirectDiffuse*=${opt.fill.toFixed(2)};` : ''}${opt.room ? `{float g=dot(reflectedLight.indirectDiffuse,vec3(.33));reflectedLight.indirectDiffuse=mix(vec3(g*1.04,g,g*.95)*diffuseColor.rgb/max(dot(diffuseColor.rgb,vec3(.33)),.001),reflectedLight.indirectDiffuse,.25);if(metalnessFactor<.5)reflectedLight.indirectSpecular=vec3(dot(reflectedLight.indirectSpecular,vec3(.33)))*vec3(.52,.5,.48);else reflectedLight.indirectSpecular=mix(vec3(dot(reflectedLight.indirectSpecular,vec3(.33)))*vec3(1.02,1.,.97),reflectedLight.indirectSpecular,.25);}` : ''}reflectedLight.directSpecular=capped(reflectedLight.directSpecular*uShineK);reflectedLight.indirectSpecular=capped(reflectedLight.indirectSpecular*uShineK);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect=capped(clearcoatSpecularDirect*uShineK);clearcoatSpecularIndirect=capped(clearcoatSpecularIndirect*uShineK);\n#endif`,
    );
    if (opt.color && /vColor/.test(opt.color)) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '');
    if (opt.color) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${opt.color}`);
    if (opt.rough) sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${opt.rough}`);
    if (opt.normal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opt.normal}`);
    if (opt.emissive) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${opt.emissive}`);
    if (opt.post) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `${opt.post}\n#include <opaque_fragment>`);
  };
  return mat;
}
export const depthMat = (mode = 'BEND', opt = {}) =>
  bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), mode, { ...opt, noHook: true, key: 'd' + (opt.key || '') });

/* ---------- loading ---------- */
export const prog = { n: 0, t: 0, cb: null };
const tick = () => {
  prog.n++;
  prog.cb && prog.cb(prog.n / prog.t);
};
const TL = new THREE.TextureLoader();
/** Small copies of the big pictures get the game going. The full ones follow: every texture that has one carries full(), and late holds those everybody needs. */
export const start = { quick: false, late: [] };
const swapFor = (t, get) => {
  let p = null;
  return () =>
    (p =
      p ||
      get()
        .then(async n => {
          await n.image?.decode?.().catch(() => {});
          t.dispose();
          t.source = n.source;
          t.needsUpdate = true;
        })
        .catch(() => {
          p = null;
        }));
};
const first = async (name, o, get) => {
  const small = await get(`first/${name}`, { ...o, late: false }).catch(() => null);
  if (!small) return get(name, { ...o, late: false });
  small.full = swapFor(small, () => get(name, { ...o, late: false }));
  if (o.late) start.late.push(small.full);
  return small;
};
export function tex(name, { srgb = true, repeat = true, aniso = 8, late } = {}) {
  if (late !== undefined && late !== false && start.quick) return first(name, { srgb, repeat, aniso, late: late === true }, tex);
  prog.t++;
  return new Promise((ok, no) =>
    TL.load(
      `assets/${name}`,
      t => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = aniso;
        tick();
        ok(t);
      },
      undefined,
      () => no(new Error('Could not load ' + name)),
    ),
  );
}
/** Turns a tall strip of n square tiles into a texture array. */
export async function texArray(name, n, { srgb = true, late } = {}) {
  if (late && start.quick) return first(name, { srgb, late: true }, (m, o) => texArray(m, n, o));
  prog.t++;
  const im = new Image();
  im.src = `assets/${name}`;
  await im.decode();
  const s = im.width,
    c = document.createElement('canvas');
  c.width = s;
  c.height = s * n;
  const x = c.getContext('2d', { willReadFrequently: true });
  // Each tile upside down, as the graphics card wants it.
  x.setTransform(1, 0, 0, -1, 0, 0);
  for (let l = 0; l < n; l++) x.drawImage(im, 0, l * s, s, s, 0, -(l + 1) * s, s, s);
  const out = new Uint8Array(x.getImageData(0, 0, s, s * n).data.buffer);
  const t = new THREE.DataArrayTexture(out, s, s, n);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  tick();
  return t;
}
