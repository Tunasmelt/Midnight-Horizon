// The picture of Downtown: ground, water, buildings, small things, lights and gates.
import * as THREE from 'three';
import { G, bend, depthMat, BEND_GLSL, SKY_GLSL, rng, lerp } from '../core.js';
import { WET_POST } from '../world.js';
import { BLOCK, N, SIZE, half, open, district, ground, RAMPS, BRIDGES, BROKEN, GAP, BANK, WATER, WALK, RAIL, RIVER } from './map.js';
import { light } from './streets.js';

const KINDS = ['homes', 'shops', 'mid', 'tower', 'works', 'park', 'plaza', 'lot', 'river'];
/** The plan as a tiny picture the ground can look things up in. */
function plan() {
  const w = N + 1, a = new Uint8Array(w * w * 4);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4; a[o] = i < N && j < N ? KINDS.indexOf(district(i, j)) * 16 : 32; a[o + 1] = open(i, j, true) || i === BROKEN && j === RIVER ? 255 : 0; a[o + 2] = open(i, j, false) ? 255 : 0; a[o + 3] = 255; }
  const t = new THREE.DataTexture(a, w, w, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
const box = (w, h, d, x = 0, y = 0, z = 0, c = [.5, .5, .5], round = 0) => {
  const g = (round ? new THREE.CylinderGeometry(w / 2, d / 2, h, 10) : new THREE.BoxGeometry(w, h, d)).toNonIndexed(); g.translate(x, y + h / 2, z); g.deleteAttribute('uv');
  const n = g.getAttribute('position').count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g;
};
function join(list) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = list.reduce((a, q) => a + q.getAttribute(k).array.length, 0), out = new Float32Array(n); let o = 0; for (const q of list) { out.set(q.getAttribute(k).array, o); o += q.getAttribute(k).array.length; } g.setAttribute(k, new THREE.BufferAttribute(out, 3)); } return g; }
const steel = [.3, .31, .33], dark = [.08, .08, .09], red = [.55, .05, .04], blue = [.05, .12, .32], green = [.06, .2, .12], wood = [.3, .17, .08], pale = [.62, .6, .55];
/** Small things that fly when a car meets them. */
export const THINGS = {
  meter: () => join([box(.07, 1, .07, 0, 0, 0, steel, 1), box(.2, .34, .16, 0, 1, 0, [.22, .24, .27])]),
  bin: () => join([box(.62, .9, .54, 0, 0, 0, green, 1), box(.68, .1, .68, 0, .9, 0, dark, 1)]),
  mail: () => join([box(.54, .9, .5, 0, .22, 0, blue), box(.56, .18, .4, 0, 1.12, 0, blue), box(.1, .24, .1, -.2, 0, .16, dark), box(.1, .24, .1, .2, 0, .16, dark), box(.1, .24, .1, 0, 0, -.18, dark)]),
  hydrant: () => join([box(.26, .56, .3, 0, 0, 0, red, 1), box(.2, .16, .26, 0, .56, 0, red, 1), box(.5, .13, .13, 0, .34, 0, red)]),
  papers: () => join([box(.5, .72, .44, 0, .3, 0, [.75, .5, .05]), box(.4, .3, .02, 0, .62, .23, dark), box(.06, .3, .06, -.18, 0, 0, dark), box(.06, .3, .06, .18, 0, 0, dark)]),
  cone: () => join([box(.42, .04, .42, 0, 0, 0, dark), box(.05, .62, .3, 0, .04, 0, [.95, .28, .04], 1), box(.13, .13, .19, 0, .3, 0, [.9, .9, .88], 1)]),
  booth: () => join([box(.95, .12, .95, 0, 0, 0, red), box(.95, .2, .95, 0, 2.2, 0, red), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(.1, 2.1, .1, a * .42, .1, b * .42, red)), box(.8, 1.9, .03, 0, .2, -.42, [.2, .28, .32]), box(.3, .5, .16, 0, 1.1, -.3, dark)]),
  bench: () => join([box(1.7, .07, .46, 0, .44, 0, wood), box(1.7, .42, .06, 0, .56, -.24, wood), box(.07, .44, .42, -.7, 0, 0, dark), box(.07, .44, .42, .7, 0, 0, dark)]),
  table: () => join([box(.9, .05, .9, 0, .72, 0, pale, 1), box(.07, .72, .07, 0, 0, 0, dark, 1), box(1.9, .06, 1.9, 0, 2.25, 0, [.7, .16, .1], 1), box(.05, 1.6, .05, 0, .72, 0, pale, 1), box(.4, .44, .4, .8, 0, 0, dark), box(.4, .44, .4, -.8, 0, 0, dark)]),
  crate: () => join([box(.9, .7, .9, 0, 0, 0, wood), box(.94, .1, .94, 0, .3, 0, [.22, .12, .05])]),
};

export class CityScene {
  constructor(world, city) { this.w = world; this.city = city; this.group = new THREE.Group(); this.group.visible = false; world.scene.add(this.group); this.moving = []; this.loose = []; this.at = null; }
  build() { this.floor(); this.water(); this.things(); this.lights(); this.train(); this.marks(); this.cells(); }

  floor() {
    const p = [], quad = (x0, x1, s0, s1, nx = 1, ns = 1, f = null) => { for (let a = 0; a < nx; a++) for (let b = 0; b < ns; b++) { const X = [lerp(x0, x1, a / nx), lerp(x0, x1, (a + 1) / nx)], S = [lerp(s0, s1, b / ns), lerp(s0, s1, (b + 1) / ns)], v = (x, s) => p.push(x, f ? f(x, s) : 0, -s); v(X[0], S[0]); v(X[1], S[0]); v(X[1], S[1]); v(X[0], S[0]); v(X[1], S[1]); v(X[0], S[1]); } };
    const edge = SIZE + half(N) + WALK;
    for (const [s0, s1] of [[-60, BANK[0] - 4], [BANK[1] + 4, SIZE + 60]]) { quad(-60, edge, s0, s1, 10, 6); quad(edge, SIZE + 60, s0, s1, 8, 2, (x, s) => x > SIZE + 52 ? -3.2 : ground(x, s)); }
    for (const [s0, s1] of [[BANK[0] - 4, BANK[0]], [BANK[1], BANK[1] + 4]]) { let from = -60; for (const i of [...BRIDGES, BROKEN].sort((a, b) => a - b).concat(null)) { const to = i === null ? SIZE + 50 : i * BLOCK - half(i) - WALK; if (to > from) quad(from, to, s0, s1); if (i !== null) from = i * BLOCK + half(i) + WALK; } }
    // Decks follow the height the wheels feel.
    const decks = [], rails = [], deck = (i, s0, s1, n) => { const w = half(i) + WALK, y = s => Math.max(-2, ground(i * BLOCK, Math.min(Math.max(s, s0 + .02), s1 - .02))); for (let k = 0; k < n; k++) { const a = lerp(s0, s1, k / n), b = lerp(s0, s1, (k + 1) / n), X = [i * BLOCK - w, i * BLOCK + w]; decks.push(X[0], y(a), -a, X[1], y(a), -a, X[1], y(b), -b, X[0], y(a), -a, X[1], y(b), -b, X[0], y(b), -b);
      // Railings and edges slope with the deck.
      for (const e of [-1, 1]) { const x = i * BLOCK + e * (w - .3), strip = (xa, ya, xb, yb, c) => { rails.push([xa, y(a) + ya, -a, xb, y(a) + yb, -a, xb, y(b) + yb, -b, xa, y(a) + ya, -a, xb, y(b) + yb, -b, xa, y(b) + ya, -b], c); }; for (const h of [.55, 1]) { strip(x - .1, h, x - .1, h + .13, [.5, .49, .47]); strip(x + .1, h, x + .1, h + .13, [.5, .49, .47]); strip(x - .1, h + .13, x + .1, h + .13, [.6, .59, .57]); } strip(x + e * .3, 0, x + e * .3, -1.5, [.3, .29, .28]); strip(x - .3, -1.5, x + .3, -1.5, [.2, .2, .2]); } } };
    for (const i of BRIDGES) deck(i, BANK[0] - 4, BANK[1] + 4, 24); deck(BROKEN, BANK[0] - 4, GAP[0], 12); deck(BROKEN, GAP[1], BANK[1] + 4, 12);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...decks], 3)); g.computeVertexNormals(); { const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    const W = this.w, own = { uRD: { value: W.rd }, uRN: { value: W.rn }, uCD: { value: W.cd }, uGD: { value: W.gd }, uPlan: { value: plan() }, uTS: this.uTS = { value: 0 } };
    const mat = bend(new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, envMapIntensity: .55, side: THREE.DoubleSide }), 'FLIPY', { key: 'cityfloor', uniforms: own,
      fpars: `uniform sampler2D uRD,uRN,uCD,uRefl,uPlan;uniform highp sampler2DArray uGD;uniform float uReflOn,uTS;uniform vec2 uRes;float rR,rPud;vec3 rN;
        float hw(float k){return k==0.||k==3.||k==5.||k==8.||k==10.?9.:6.;}
        float ln(float d,float w,float f){return 1.-smoothstep(w-f,w+f,abs(d));}
        vec4 pl(vec2 k){return texelFetch(uPlan,ivec2(clamp(k,0.,10.)),0);}
        // paint of one street: a = across from its middle, b = along, to the nearest junction centre; c = half width of the crossing street
        float paint(float a,float b,float w,float c,float f,out float yel){float e=b-c;yel=0.;if(e<0.)return 0.;float m=0.;float ab=abs(a);
          if(e>1.2&&e<3.8){m=step(.5,fract(a/1.1))*step(ab,w-.5);return m;}
          if(e<4.6)return 0.;
          m=max(m,ln(e-5.1,.22,f)*step(ab,w-.4)*step(0.,a));
          if(w>7.){yel=max(ln(ab-.16,.055,f),0.);float dash=step(fract(b/6.),.45);m=max(m,ln(ab-3.6,.06,f)*dash);m=max(m,ln(ab-6.75,.05,f)*step(9.,e));}else{yel=ln(a,.06,f)*step(fract(b/5.),.5);}
          return m;}`,
      color: `{float s=-vSP.z+uTS;vec2 P=vec2(vSP.x,s);float dist=length(vWP-uCam);vec2 k=floor(P/100.+.5),d=P-k*100.,cell=floor(P/100.);vec2 w=vec2(hw(k.x),hw(k.y));vec2 ad=abs(d);
        float ns=pl(vec2(k.x,cell.y)).g*step(ad.x,w.x)*step(0.,P.y)*step(P.y,1000.),ew=pl(vec2(cell.x,k.y)).b*step(ad.y,w.y)*step(0.,P.x)*step(P.x,1000.);
        float jn=step(ad.x,w.x)*step(ad.y,w.y);float road=max(max(ns,ew),jn);if(k==vec2(7.,2.))road=0.;
        float n1=texture2D(uNoise,P/256.).r,n2=texture2D(uNoise,P/vec2(48.,52.)).g,n3=texture2D(uNoise,P/14.).r,f=max(max(fwidth(vSP.x),fwidth(vSP.z)),.012);
        vec2 uv=P/4.;vec3 a=mix(texture2D(uRD,uv).rgb,texture2D(uRD,uv*.25+.31).rgb,.4);vec3 nr=texture2D(uRN,uv).rgb;a=mix(vec3(dot(a,vec3(.33))),a,.35)*.6;a*=.74+.5*n1;
        float patchy=step(.8,fract(sin(dot(floor(P/vec2(5.,9.)),vec2(12.9,78.2)))*437.));a*=1.-.14*patchy;
        float kind=floor(pl(cell).r*255./16.+.5);
        // pavement: slabs, a kerb, and the edge toward the houses
        vec2 sl=abs(fract(P/1.6)-.5);float gap=smoothstep(.5-f*.9-.012,.5,max(sl.x,sl.y));vec3 walk=texture2D(uCD,P/5.).rgb;walk=mix(vec3(dot(walk,vec3(.33))),walk,.4)*1.25*(.75+.4*n1);walk*=1.-.45*gap;walk*=.9+.2*fract(sin(dot(floor(P/1.6),vec2(3.1,17.7)))*91.);
        vec2 over=vec2(ad.x-w.x,ad.y-w.y);float kerb=1e3;if(pl(vec2(k.x,cell.y)).g>.5)kerb=min(kerb,over.x>0.?over.x:1e3);if(pl(vec2(cell.x,k.y)).b>.5)kerb=min(kerb,over.y>0.?over.y:1e3);
        float cb=smoothstep(.34+f,.3,kerb);walk=mix(walk,vec3(.5,.49,.46),cb*.8);walk*=1.-.5*smoothstep(.06+f,.02,abs(kerb-.33));
        vec3 b=walk;float side=step(4.,kerb);
        if(kind<.5||(kind>4.5&&kind<5.5)){vec3 gr=mix(texture(uGD,vec3(P/7.,1.)).rgb,texture(uGD,vec3(P/23.,1.)).rgb,.4)*vec3(.62,.78,.42)*(.7+.6*n1);float path=0.;if(kind>4.5){float q=min(min(abs(P.x-700.),abs(P.y-200.)),abs(length(P-vec2(700.,200.))-34.));path=smoothstep(3.2+n3,2.6,q);}b=mix(walk,mix(gr,vec3(.42,.35,.26)*(.7+.5*n3),path),kind>4.5?max(side,path):side);}
        else if(kind>5.5&&kind<6.5){vec2 q=abs(fract(P/3.)-.5);b=walk*mix(vec3(1.05,.95,.85),vec3(.8,.72,.66),step(.25,abs(fract(floor(P.x/3.)*.5+floor(P.y/3.)*.5)-.25)));}
        else if(kind>6.5&&kind<7.5){float ls=ln(abs(fract(P.x/3.)-.5)*3.-1.5,.06,f)*step(abs(abs(P.y-350.)-22.),2.6);b=mix(walk,a*1.1+ls*.5,side);}
        else if(kind<8.)b=mix(walk,a*.86,side);
        if(P.x>1012.&&P.x<1100.){float q=smoothstep(1012.,1022.,P.x+n2*5.);b=mix(walk,vec3(.72,.6,.42)*(.72+.4*n1+.2*n3),q);}
        float y1=0.,y2=0.,m1=0.,m2=0.;if(ns>.5&&jn<.5){float t=d.y<0.?-d.x:d.x;m1=paint(d.y<0.?d.x:-d.x,ad.y,w.x,w.y,f,y1);}if(ew>.5&&jn<.5)m2=paint(d.x<0.?-d.y:d.y,ad.x,w.y,w.x,f,y2);
        float wear=smoothstep(.15,.6,n3*.6+n2*.6);float mk=max(m1,m2)*mix(.5,.92,wear),yy=max(y1,y2)*mix(.55,.95,wear);
        vec3 r=mix(a,vec3(.82,.82,.78)*.85,clamp(mk,0.,1.));r=mix(r,vec3(.86,.58,.1)*.85,clamp(yy,0.,1.));
        float gut=smoothstep(1.,.0,min(ns>.5?w.x-ad.x:9.,ew>.5?w.y-ad.y:9.))*(1.-jn);r*=1.-.3*gut;
        vec3 c=mix(b,r,road);
        float pud=smoothstep(.5,.6,n1*.62+n2*.42+.14*gut);rPud=pud*smoothstep(.35,.9,uWet)*mix(.55,1.,road);c*=1.-.42*uWet;c=mix(c,c*.72,rPud);
        float sn=uSnow*smoothstep(.25,.75,n1+n3*.25+.35*(1.-road)-.1);c=mix(c,vec3(.76,.8,.87)*(.85+.25*n3),clamp(sn*1.1,0.,.97));
        rR=mix(mix(.92,.72,road*nr.r*.3),.36,uWet*.75);rR=mix(rR,.05,rPud);rR=mix(rR,.85,sn);rN=vec3((nr.gb*2.-1.)*(1.-rPud)*.5*road/(1.+dist*.03),1.);
        diffuseColor.rgb=c;}`,
      rough: 'roughnessFactor=rR;', normal: 'normal=normalize(normal+(viewMatrix*vec4(rN.x,0.,-rN.y,0.)).xyz*.5);', post: WET_POST });
    const m = this.ground = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.position.y = .02; this.add(m);
    const wedge = join(RAMPS.map(r => { const v = [], L = r.len / 2, W2 = r.w / 2, P = [[-W2, 0, L], [W2, 0, L], [W2, r.h, -L], [-W2, r.h, -L], [-W2, 0, -L], [W2, 0, -L]], f = (...q) => q.forEach(i => v.push(...P[i])); f(0, 1, 2, 0, 2, 3); f(3, 2, 5, 3, 5, 4); f(0, 3, 4); f(1, 5, 2); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); const c = new Float32Array(v.length); for (let i = 0; i < v.length / 3; i++) c.set(i < 6 && Math.floor(v[i * 3 + 2] / 2) % 2 ? [.7, .42, .06] : [.34, .24, .14], i * 3); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.rotateY(-r.yaw); q.translate(r.x, .02, -r.s); return q; }));
    const rg = new THREE.BufferGeometry(); { const v = [], c = []; for (let k = 0; k < rails.length; k += 2) { v.push(...rails[k]); for (let q = 0; q < 6; q++) c.push(...rails[k + 1]); } rg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); rg.computeVertexNormals(); }
    const wm = new THREE.Mesh(wedge, this.paint = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }), 'FLIPY', { key: 'citypaint' })); wm.castShadow = wm.receiveShadow = true; wm.frustumCulled = false; this.add(wm); const rm = new THREE.Mesh(rg, this.paint); rm.castShadow = rm.receiveShadow = true; rm.frustumCulled = false; this.add(rm);
  }
  /** Things that stay put in the city move with the player's `s`, like everything else in the game. */
  add(m) { this.group.add(m); this.moving.push(m); return m; }

  water() {
    const mat = new THREE.ShaderMaterial({ uniforms: { ...G, uTS: this.uTS }, vertexShader: `${BEND_GLSL}varying vec3 vSP,vWP;void main(){vec4 p=modelMatrix*vec4(position,1.);vSP=p.xyz;p.y*=uFlip;vWP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `${SKY_GLSL}uniform sampler2D uNoise;uniform float uTime,uTS,uNight,uLampOn;uniform vec3 uCam,uLampCol;varying vec3 vSP,vWP;
        #define W(q) (texture2D(uNoise,(q)/64.+vec2(uTime*.006,uTime*.004)).r+.5*texture2D(uNoise,(q)/32.-vec2(uTime*.009,.0)).g+.25*texture2D(uNoise,(q)/16.+vec2(.0,uTime*.013)).r)
        void main(){vec2 p=vec2(vSP.x,-vSP.z+uTS);float D=length(vWP-uCam);float h=W(p),hx=W(p+vec2(.5,0.)),hy=W(p+vec2(0.,.5));vec3 n=normalize(vec3((h-hx)*2.,1.,(hy-h)*2.)/vec3(1.+D*.004,1.,1.+D*.004));vec3 V=normalize(uCam-vWP);float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);vec3 r=reflect(-V,n);r.y=abs(r.y);
        vec3 deep=vec3(.03,.13,.14)*(dot(uSunCol,vec3(.25))+dot(skyAt(vec3(0.,1.,0.),6.),vec3(.4)));vec3 c=mix(deep,skyAt(r,2.5),fr);c+=uSunCol*pow(max(dot(r,uSunDir),0.),260.)*4.;c+=uLampCol*uLampOn*.05*smoothstep(.75,1.,h);
        vec3 v=vWP-uCam;float fo=1.-exp(-pow(D*(uFog.x+uFog.y*.02),1.25));c=mix(c,hazeCol(normalize(v)),clamp(fo,0.,1.));gl_FragColor=vec4(c,1.);}` });
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const put = (x0, x1, s0, s1) => { const m = new THREE.Mesh(g, mat); m.scale.set(x1 - x0, 1, s1 - s0); m.position.set((x0 + x1) / 2, -1.7, 0); m.home = (s0 + s1) / 2; m.frustumCulled = false; this.add(m); return m; };
    this.seas = [put(-400, SIZE + 40, BANK[0] - 1, BANK[1] + 1), put(SIZE + 36, 4200, -2200, 3200)];
  }

  things() {
    this.kinds = {}; const list = this.city.props, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const mat = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .05 }), 'ANCHOR', { key: 'thing' }), deep = depthMat('ANCHOR');
    for (const kind in THINGS) {
      const mine = list.filter(p => p.kind === kind), m = new THREE.InstancedMesh(THINGS[kind](), mat, Math.max(1, mine.length)); m.count = mine.length; m.customDepthMaterial = deep; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      mine.forEach((p, i) => { p.i = i; p.m = m; p.home = M.compose(new THREE.Vector3(p.x, .02, -p.s), Q.setFromAxisAngle(Y, -p.yaw), one).clone(); m.setMatrixAt(i, p.home); }); m.list = mine; this.kinds[kind] = m; this.add(m);
    }
    this.near = new Map(); for (const p of list) { const k = `${Math.floor(p.x / 20)},${Math.floor(p.s / 20)}`; (this.near.get(k) || this.near.set(k, []).get(k)).push(p); }
  }
  /** Small things the car has just driven into take off. Gives how many. */
  knock(at, size, vx, vs) {
    let n = 0; const a = Math.floor(at.x / 20), b = Math.floor(at.s / 20), f = [Math.sin(at.yaw), Math.cos(at.yaw)], v = Math.hypot(vx, vs);
    if (v < 1) return 0;
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const p of this.near.get(`${i},${j}`) || []) {
      if (p.fly || p.i < 0) continue; const dx = p.x - at.x, ds = p.s - at.s; if (Math.abs(dx * f[0] + ds * f[1]) > size.len / 2 + .3 || Math.abs(dx * f[1] - ds * f[0]) > size.wid / 2 + .3) continue;
      const R = Math.random, side = (dx * f[1] - ds * f[0]) * 1.4; p.fly = { x: p.x, y: .02, s: p.s, vx: vx * (.9 + R() * .5) + f[1] * side, vy: 1.5 + v * (.12 + R() * .16), vs: vs * (.9 + R() * .5) - f[0] * side, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -p.yaw), w: new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(2 + v * .5), t: 0 }; this.loose.push(p); n++;
    }
    return n;
  }
  fly(dt, x, s) {
    const M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), dq = new THREE.Quaternion(), touched = new Set();
    this.loose = this.loose.filter(p => {
      const o = p.fly; o.t += dt; touched.add(p.m);
      if (o.t > 14 && Math.hypot(p.x - x, p.s - s) > 70) { p.fly = null; if (p.i >= 0) p.m.setMatrixAt(p.i, p.home); return false; }
      if (o.still) return true;
      o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.s += o.vs * dt; const h = Math.max(-1.6, ground(o.x, o.s)) + .12;
      if (o.y < h) { o.y = h; o.vy = Math.abs(o.vy) > 1 ? -o.vy * .35 : 0; const k = Math.exp(-dt * 60 * .06); o.vx *= k; o.vs *= k; o.w.multiplyScalar(k); if (Math.hypot(o.vx, o.vs, o.vy) < .25) o.still = true; }
      const l = o.w.length(); if (l > .01) o.q.premultiply(dq.setFromAxisAngle(o.w.clone().divideScalar(l), l * dt)).normalize();
      M.compose(new THREE.Vector3(o.x, o.y, -o.s), o.q, one); (o.M || (o.M = new THREE.Matrix4())).copy(M); if (p.i >= 0) p.m.setMatrixAt(p.i, M); return true;
    });
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
  }
  tidy() { for (const p of this.loose) p.fly = null; this.loose = []; this.at = null; }

  lights() { const g = new THREE.BoxGeometry(.2, .2, .06), m = this.bulbs = new THREE.InstancedMesh(g, bend(new THREE.MeshBasicMaterial({ color: 0xffffff }), 'ANCHOR', { key: 'bulb', noHook: true }), 260); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(780), 3); m.frustumCulled = false; this.add(m); }
  showLights(x, s, time) {
    const m = this.bulbs, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let n = 0;
    for (const q of this.city.signals) { if (Math.abs(q.x - x) > 170 || Math.abs(q.s - s) > 170) continue; const now = light(q.i, q.j, q.north, time);
      for (const [k, c, y] of [['red', [5, .25, .1], 3.98], ['amber', [4.5, 1.9, .1], 3.66], ['green', [.3, 4, 1.2], 3.34]]) { if (n >= 260) break; const on = k === now; M.compose(new THREE.Vector3(q.x - Math.sin(q.yaw) * .19, y, -(q.s - Math.cos(q.yaw) * .19)), Q.setFromAxisAngle(Y, -q.yaw), one); m.setMatrixAt(n, M); m.instanceColor.setXYZ(n++, ...(on ? c : c.map(v => v * .02))); } }
    m.count = n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  train() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#8b9094'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#2c4a63'; x.fillRect(0, 44, 256, 8); for (let i = 0; i < 9; i++) { x.fillStyle = '#ffe9b8'; x.fillRect(12 + i * 27, 12, 18, 20); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.BoxGeometry(2.8, 3.1, 14.4); g.translate(0, 1.7, 0); const m = this.cars = new THREE.InstancedMesh(g, bend(new THREE.MeshStandardMaterial({ map: t, roughness: .4, metalness: .4 }), 'ANCHOR', { key: 'train', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*step(.55,diffuseColor.r)*uNight*1.6;' }), 8); m.customDepthMaterial = depthMat('ANCHOR'); m.castShadow = true; m.frustumCulled = false; this.add(m);
  }
  run(time) { const M = new THREE.Matrix4(); for (let k = 0; k < 8; k++) { const down = k > 3, a = ((time * 13 + (down ? 640 : 0) - (k % 4) * 15) % 1500 + 1500) % 1500 - 250; M.makeTranslation(RAIL * BLOCK + (down ? -2.2 : 2.2), 7.9, -(down ? SIZE - a : a)); this.cars.setMatrixAt(k, M); } this.cars.instanceMatrix.needsUpdate = true; }

  marks() {
    this.gates = Array.from({ length: 8 }, () => {
      const own = { uC: { value: new THREE.Color(1, .6, .15) }, uTime: G.uTime, uK: { value: 1 } }, m = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 46, 40, 1, true).translate(0, 23, 0), new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vY;varying vec2 vU;void main(){vY=position.y;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uTime,uK;varying float vY;varying vec2 vU;void main(){float a=pow(1.-vY/46.,2.4)*.34+smoothstep(1.4,.0,abs(vY-1.))*.5;a*=.75+.25*sin(vU.x*75.4+uTime*3.);a+=smoothstep(.93,1.,sin(vY*.7-uTime*4.))*.10*(1.-vY/46.);gl_FragColor=vec4(uC*a*uK*1.6,1.);}' }));
      m.own = own; m.frustumCulled = false; m.visible = false; m.renderOrder = 6; this.group.add(m); return m;
    });
  }
  /** gates: [{ x, s, last }] that may be taken now. */
  showGates(gates, s) { this.gates.forEach((m, i) => { const g = gates[i]; m.visible = !!g; if (g) { m.position.set(g.x, 0, -(g.s - s)); m.own.uC.value.setRGB(...(g.last ? [.25, 1, .55] : [1, .6, .15])); m.own.uK.value = lerp(1, .55, 1 - G.uNight.value); } }); }

  /** Sorts everything the shared pools draw into 100 m squares. */
  cells() {
    const map = new Map(), put = (key, x, y, s, a, b, c, ry, col, d) => { const k = Math.floor(x / 100) * 1000 + Math.floor(s / 100); let q = map.get(k); if (!q) map.set(k, q = { cx: Math.floor(x / 100) * 100 + 50, cs: Math.floor(s / 100) * 100 + 50 }); (q[key] || (q[key] = [])).push(x, y, s, a, b, c, ry, ...col, ...d, 0, 0); }, C = this.city, R = rng(77);
    for (const h of C.houses) put('bld', h.x, h.y, h.s, h.w, h.h, h.d, 0, h.tint, [h.look, h.lit, h.seed, 1]);
    for (let k = 0; k < 150; k++) { const a = R() * Math.PI * 2, r = 1050 + R() * 900, x = 500 + Math.cos(a) * r, s = 500 + Math.sin(a) * r; if (x > 960) continue; const g = .55 + R() * .2; put('bld', x, 0, s, 40 + R() * 50, 30 + R() ** 2 * 150 * (s > 700 ? 1.4 : .6), 40 + R() * 40, 0, [g, g, g * 1.08], [Math.floor(R() * 4), .7, R(), 1]); }
    for (const p of C.parts) put('kit', p.x, p.y, p.s, p.w, p.h, p.d, 0, p.c, [p.glow, p.rough, p.seed, 0]);
    for (const t of C.trees) put('tree', t.x, -.1, t.s, t.h, t.h, 1, 0, t.tint, [t.cell, t.turn, 0, 0]);
    for (const g of C.signs) put('sign', g.x, g.y, g.s, 1.4, g.h, .25, g.turn, [1, 1, 1], [g.cell, 0, g.cell / 16, 0]);
    const steel2 = [.13, .14, .15]; for (const l of C.lamps) { const ox = l.north ? -l.side : 0, os = l.north ? 0 : -l.side; put('kit', l.x, l.y, l.s, .15, 6.6, .15, 0, steel2, [0, 0, 0, 0]); put('kit', l.x + ox * .8, l.y + 6.5, l.s + os * .8, l.north ? 1.7 : .1, .1, l.north ? .1 : 1.7, 0, steel2, [0, 0, 0, 0]); put('kit', l.x + ox * 1.6, l.y + 6.36, l.s + os * 1.6, .5, .12, .5, 0, [1, 1, 1], [6, 0, 0, 0]); put('glow', l.x + ox * 1.6, l.y + 6.3, l.s + os * 1.6, 3.4, 3.4, 1, 0, [1, 1, 1], [1, 0, 0, 0]); put('cone', l.x + ox * 1.6, l.y, l.s + os * 1.6, .62, .64, .62, 0, [1, 1, 1], [0, 0, 0, 0]); }
    this.map = [...map.values()];
  }
  /** Only the small things nearby are drawn. Ones that were knocked over keep lying where they are. */
  gather(x, s) {
    const far = (this.reach || 450) * .42; for (const kind in this.kinds) { const m = this.kinds[kind]; let n = 0; for (const p of m.list) if (p.fly || Math.abs(p.x - x) < far && Math.abs(p.s - s) < far) { p.i = n; m.setMatrixAt(n++, p.fly?.M || p.home); } else p.i = -1; m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
  /** Nearest squares first, so whatever does not fit in a pool is far away. */
  fill(x, s) { const far = q => Math.hypot(q.cx - x, q.cs - s), list = [...this.map].sort((a, b) => far(a) - far(b)), P = this.w.P; for (const key in P) P[key].fill(key === 'bld' ? list : list.filter(q => far(q) < (this.reach || 450)), key, 0, key === 'tree' ? this.w.plants ?? 1 : 1); this.gather(x, s); this.at = { x, s }; }

  show(on) { this.group.visible = on; this.at = null; if (!on) this.tidy(); }
  frame(dt, x, s, time) {
    if (!this.at || Math.hypot(x - this.at.x, s - this.at.s) > 45) this.fill(x, s);
    this.uTS.value = s; for (const m of this.moving) m.position.z = s - (m.home || 0);
    for (const k in this.w.P) { const m = this.w.P[k].m; m.position.z = s; m.visible = this.w.vis[k] !== false; }
    this.showLights(x, s, time); this.run(time); this.fly(dt, x, s);
  }
}
