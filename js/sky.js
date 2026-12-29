// Sky, sun, haze and weather. Photographic skies; the haze is sampled from the same picture so the horizon always matches.
import * as THREE from 'three';
import { G, SKY_GLSL, tex, lerp, clamp, damp, sstep, rng } from './core.js';
import { LightClock } from './city/view.js';
import { skyOf, drift, moonOn, moonlight, stars, ahead, drawn } from './skyline.js';
// u = where the sun sits in the photo; az/el = where we want it in the world (degrees, 0 = dead ahead)
export const SKIES = {
  day: { t: 'day', u: 0.593, az: 58, el: 44, exp: 1.7, tint: [1, 1, 1.04], sun: [1, 0.95, 0.86], int: 3.3, night: 0, env: 1.1 },
  dawn: { t: 'dawn', u: 0.598, az: 28, el: 13, exp: 0.95, tint: [1, 0.99, 1.03], sun: [1, 0.8, 0.62], int: 2.0, night: 0.12, env: 1.2 },
  fire: { t: 'fire', u: 0.79, az: 24, el: 10, exp: 0.95, tint: [1.12, 0.93, 0.84], sun: [1, 0.56, 0.27], int: 2.9, night: 0.1, env: 1.05 },
  sunset: { t: 'sunset', u: 0.643, az: 21, el: 11, exp: 0.78, tint: [1.06, 0.93, 1.1], sun: [1, 0.6, 0.36], int: 2.1, night: 0.3, env: 1.15 },
  dusk: { t: 'dusk', u: 0.588, az: 16, el: 15, exp: 0.5, tint: [1.02, 0.9, 1.12], sun: [0.9, 0.62, 0.7], int: 0.6, night: 0.75, env: 1.2 },
  overcast: { t: 'overcast', u: 0.465, az: 40, el: 48, exp: 1.4, tint: [0.97, 1, 1.04], sun: [1, 0.95, 0.88], int: 1.5, night: 0.12, env: 1.15 },
  snow: { t: 'snow', u: 0.607, az: 35, el: 36, exp: 1.05, tint: [0.96, 1, 1.08], sun: [1, 0.97, 0.92], int: 1.2, night: 0.08, env: 1.2 },
  night: { t: 'night', u: 0.619, az: 200, el: 40, exp: 0.055, tint: [0.62, 0.82, 1.35], sun: [0.6, 0.74, 1], int: 0.22, night: 1, env: 1.3 },
  neon: { t: 'dusk', u: 0.588, az: 12, el: 20, exp: 0.115, tint: [0.72, 0.48, 1.3], sun: [0.6, 0.5, 1], int: 0.1, night: 1, env: 1.5 },
};
export const WEATHER = {
  clear: { name: 'Clear', rain: 0, snow: 0, fog: 0.00016, mist: 0.0, cloud: 0, wet: 0, cover: 0, grip: 1, wind: 0.1 },
  damp: { name: 'After rain', rain: 0, snow: 0, fog: 0.00034, mist: 0.006, cloud: 0.2, wet: 0.85, cover: 0, grip: 0.92, wind: 0.15 },
  mist: { name: 'Mist', rain: 0, snow: 0, fog: 0.0011, mist: 0.045, cloud: 0.8, wet: 0.4, cover: 0, grip: 0.95, wind: 0.05 },
  fog: { name: 'Thick fog', rain: 0, snow: 0, fog: 0.0034, mist: 0.12, cloud: 0.9, wet: 0.35, cover: 0, grip: 0.93, wind: 0.02 },
  drizzle: { name: 'Drizzle', rain: 0.3, snow: 0, fog: 0.0006, mist: 0.014, cloud: 0.8, wet: 0.75, cover: 0, grip: 0.88, wind: 0.2 },
  rain: { name: 'Rain', rain: 0.7, snow: 0, fog: 0.00075, mist: 0.02, cloud: 1, wet: 1, cover: 0, grip: 0.82, wind: 0.3 },
  storm: { name: 'Thunderstorm', rain: 1, snow: 0, fog: 0.0013, mist: 0.03, cloud: 1, wet: 1, cover: 0, grip: 0.74, wind: 0.9, storm: 1 },
  snow: { name: 'Snow', rain: 0, snow: 0.65, fog: 0.0009, mist: 0.02, cloud: 0.6, wet: 0.15, cover: 0.7, grip: 0.68, wind: 0.2 },
  blizzard: { name: 'Blizzard', rain: 0, snow: 1, fog: 0.003, mist: 0.07, cloud: 1, wet: 0.1, cover: 1, grip: 0.58, wind: 1 },
  dust: { name: 'Dust', rain: 0, snow: 0, fog: 0.0021, mist: 0.05, cloud: 0.2, wet: 0, cover: 0, grip: 0.9, wind: 0.8, dust: 1 },
  hurricane: { name: 'Hurricane', rain: 1, snow: 0, fog: 0.0019, mist: 0.045, cloud: 1, wet: 1, cover: 0, grip: 0.7, wind: 1.8, storm: 1, gale: 1 },
};
export const HOURS = {
  auto: 'As the place prefers',
  pass: 'Passes by itself',
  dawn: 'Morning',
  day: 'Midday',
  golden: 'Golden hour',
  dusk: 'Dusk',
  night: 'Night',
};
const V3 = a => new THREE.Vector3(...a);
/** Clouds that move, a moon with its phase, stars, and what only some places have. Laid over the picture of the sky. */
const LAYERS = `uniform vec4 uCl,uDrift,uMoon,uMoonB,uSkyX;uniform vec3 uGlowC,uSquall;uniform float uFine;
float fb(vec2 p){float n=texture2D(uNoise,p).r*.6+texture2D(uNoise,p*3.13+.37).r*.27;if(uFine>.5)n+=texture2D(uNoise,p*9.7+.71).r*.13;else n+=.065;return n;}
vec3 layers(vec3 d,vec3 c,float clear){
 float up=d.y,night=smoothstep(.75,1.,uNight);vec2 q=d.xz/(max(up,0.)+.13);
 float low=0.,hi=0.;vec3 amb=skyAt(normalize(vec3(d.x,.35,d.z)),6.);vec3 key=mix(uSunCol,vec3(.62,.74,1.)*uMoonB.y*.09,night);vec3 kd=mix(uSunDir,uMoon.xyz,night);
 if(up>-.01){
  // High cloud: thin, combed by the wind.
  if(uCl.y>.01){vec2 p=q*vec2(.055,.021)*uCl.z+uDrift.zw;p+=texture2D(uNoise,p*.7).r*.05;float n=fb(p);hi=smoothstep(.66-uCl.y*.24,.92-uCl.y*.16,n)*.62*smoothstep(.015,.2,up);}
  // Low cloud: rounded, lit from one side, dark below.
  if(uCl.x>.01){vec2 p=q*.052*uCl.z+uDrift.xy;float n=fb(p),t=mix(.72,.36,uCl.x);low=smoothstep(t,t+.13,n);
   if(low>.004){vec2 to=normalize(kd.xz+1e-4)*.012*uCl.z;float n2=fb(p+to),lit=clamp(.5+(n-n2)*5.5,0.,1.)*(1.-.55*smoothstep(t+.08,t+.34,n));float rim=pow(max(dot(d,kd),0.),10.);
    vec3 body=amb*mix(vec3(.62,.64,.72),vec3(1.16),lit)+key*(lit*.34+rim*.5*(1.-low*.6));body+=uGlowC*(.35+.65*(1.-up))*(1.2-lit*.5);c=mix(c,body,low*smoothstep(.0,.13,up)*.94);}}
  float open=(1.-low*.96)*clear;
  if(hi>.003){vec3 thin=amb*1.12+key*(.16+.5*pow(max(dot(d,kd),0.),6.))+uGlowC*.4;c=mix(c,thin,hi*open*.8);}
  if(uNight>.7){
   float away=open*(1.-hi*.7);
   // Stars in two sizes. Each keeps its own colour and trembles more the lower it stands.
   vec2 st=vec2(atan(d.x,d.z)*(up>.8?30.:92.),up*170.);for(int k=0;k<2;k++){vec2 id=floor(st);float s=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5),b=fract(s*917.);vec2 o=vec2(fract(s*57.),fract(s*131.))*.5+.25;float tw=1.-(.25+.45*(1.-up))*(.5+.5*sin(uTime*(1.5+b*3.)+s*90.));c+=step(k==0?.974:.9955,s)*smoothstep(k==0?.2:.15,.02,length(fract(st)-o))*tw*(k==0?.5:2.1)*uSkyX.w*away*smoothstep(.02,.24,up)*mix(vec3(.72,.86,1.2),vec3(1.2,.95,.7),b);st=st*.43+7.3;}
   // The Milky Way, leaning over the road.
   if(uSkyX.x>.01){vec3 ax=normalize(vec3(.83,.42,.36));float a=dot(d,ax);vec2 m=vec2(atan(dot(d,normalize(cross(ax,vec3(0.,1.,0.)))),dot(d,cross(ax,normalize(cross(ax,vec3(0.,1.,0.))))))*.32,a*.55);float n=fb(m),n2=fb(m*2.3+.4);float band=exp(-a*a*17.),core=exp(-a*a*90.);c+=uSkyX.x*away*uSkyX.w*smoothstep(.0,.22,up)*(band*(.35+n*1.1)*vec3(.060,.066,.092)+core*n*vec3(.13,.105,.088))*(1.-.82*smoothstep(.50,.66,n2)*core);}
   // Northern lights: curtains that fold and fade.
   if(uSkyX.y>.01&&uFine>.5){float s=d.x/(abs(d.z)+.35);vec3 al=vec3(0.);for(int k=0;k<3;k++){float f=float(k),w=texture2D(uNoise,vec2(s*.11+f*.31+uTime*.0021,uTime*.0032+f*.17)).r,foot=.10+f*.075+w*.24;float h=up-foot;float ray=texture2D(uNoise,vec2(s*(1.1+f*.4)+w*.6+uTime*.004,f*.3+uTime*.006)).r;float on=smoothstep(.38,.62,texture2D(uNoise,vec2(s*.07-uTime*.0026,f*.41+uTime*.0011)).r);al+=on*smoothstep(-.012,.022,h)*exp(-max(h,0.)*(5.+ray*7.))*(.12+ray*ray*2.6)*mix(vec3(.10,1.,.46),vec3(.55,.18,.95),clamp(h*3.6,0.,1.));}c+=al*uSkyX.y*away*.42*step(d.z,.35);}
   // The moon: a ball lit from the side its phase says, seas on its face, a ring in thin cloud.
   float md=dot(d,uMoon.xyz),rise=smoothstep(.72,.95,uNight);if(md>.9&&rise>.01){vec3 c0=c;vec3 mx=normalize(cross(vec3(0.,1.,0.),uMoon.xyz)),my=cross(uMoon.xyz,mx);vec2 m=vec2(dot(d,mx),dot(d,my))/uMoon.w;float r=length(m),disc=smoothstep(1.,.955,r);float z=sqrt(max(0.,1.-r*r));vec3 nn=vec3(m,z);float a=uMoonB.x;float shine=smoothstep(-.06,.16,dot(nn,vec3(sin(a),0.,-cos(a))));float sea=fb(m*.045+.21);
    float far=max(r-1.,0.);float veil=low*.9;c=mix(c,c*.25,disc*(1.-veil));c+=disc*(1.-veil)*(shine*(.42+1.15*smoothstep(.36,.62,sea))*vec3(1.,.97,.88)*.86+vec3(.010,.013,.02));c+=(1.-disc)*uMoonB.y*vec3(.62,.74,1.)*uHaloK*(exp(-far*1.1)*.16+exp(-far*.22)*.030)*(1.-veil*.55);c+=low*uMoonB.y*uHaloK*exp(-far*.35)*vec3(.5,.62,.9)*.22;c=mix(c0,c,rise);}
   // Searchlights under the clouds of a city.
   if(uSkyX.z>.01){for(int k=0;k<3;k++){float f=float(k),a=-.62+f*.55+.20*sin(uTime*(.09+f*.031)+f*2.1),x=atan(d.x,-d.z)-(-.75+f*.7);float off=x-(up)*tan(a)*1.05;float beam=exp(-pow(off/(.010+up*.050),2.))*step(d.z,0.);c+=uSkyX.z*beam*vec3(.62,.74,1.)*(.055+low*.22)*smoothstep(.0,.05,up)*exp(-up*1.3);}}
  }
 }
 // Weather on its way: a dark curtain below the clouds ahead.
 if(uSquall.x>.01){float w=smoothstep(.95,.25,abs(d.x)+.25*fb(vec2(d.x*.3,uTime*.002)))*step(d.z,0.);float fall=.75+.25*texture2D(uNoise,vec2(d.x*1.7+d.y*.35,d.y*.12+uTime*.012)).r;c=mix(c,amb*mix(vec3(.42,.46,.55),mix(vec3(.95),vec3(1.05,.68,.42),step(1.5,uSquall.y)),step(.5,uSquall.y)),uSquall.x*w*fall*smoothstep(.42,.05,up)*.85);}
 return c;}`;
export class Sky {
  /** A number for the name of a sky. */
  ids(k) {
    return k ? ((this.looks_ || (this.looks_ = new Map())).get(k) ?? (this.looks_.set(k, this.looks_.size + 1), this.looks_.size)) : 0;
  }
  constructor(scene, renderer) {
    this.scene = scene;
    this.r = renderer;
    this.tx = {};
    this.cur = null;
    this.mix = 1;
    this.w = { ...WEATHER.clear };
    this.target = WEATHER.clear;
    this.wetNow = 0;
    this.snowNow = 0;
    this.flash = 0;
    this.nextBolt = 6;
    this.onThunder = null;
    this.R = rng(5);
    this.L = {
      uCl: { value: new THREE.Vector4(0, 0, 1, 0) },
      uDrift: { value: new THREE.Vector4(0.1, 0.3, 0.6, 0.2) },
      uMoon: { value: new THREE.Vector4(0, 0.4, -0.9, 0.02) },
      uMoonB: { value: new THREE.Vector4(Math.PI, 0.5, 0, 0) },
      uSkyX: { value: new THREE.Vector4() },
      uGlowC: { value: new THREE.Vector3() },
      uSquall: { value: new THREE.Vector3() },
      uFine: { value: 1 },
    };
    this.at = [0.1, 0.3, 0.6, 0.2];
    this.place = 'town';
    this.looks = new Map();
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, ...this.L },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 vD;uniform float uFlip;void main(){vD=position;vec4 p=viewMatrix*vec4(vec3(position.x,position.y*uFlip,position.z)*2000.+cameraPosition,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.9999995;}',
      fragmentShader: `${SKY_GLSL}varying vec3 vD;uniform float uNight,uTime,uHaloK,uDiscK;uniform sampler2D uNoise;${LAYERS}void main(){vec3 d=normalize(vD);float clear=1.-clamp(uFog.x*260.,0.,1.);vec3 c=layers(d,skyAt(d,0.),clear);float h=smoothstep(.0,clamp(.05+uFog.x*110.+uFog.y*2.,.05,.9),d.y);c=mix(hazeCol(d),c,h);
    float g=max(dot(d,uSunDir),0.);float hid=1.-.8*smoothstep(.75,1.,uNight);c+=hid*uSunCol*(pow(g,2600.)*20.*uDiscK+(pow(g,220.)*.8+pow(g,18.)*.10)*uHaloK)*clear*step(-.02,d.y);
    gl_FragColor=vec4(c,1.);}`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
    this.dome.frustumCulled = false;
    /* Last: whatever stands in front of it has not to be painted twice. */ this.dome.renderOrder = 8;
    scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -62;
    c.right = 62;
    c.top = 62;
    c.bottom = -62;
    c.near = 1;
    c.far = 420;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.2);
    scene.add(this.hemi);
    this.pm = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    const em = new THREE.ShaderMaterial({
      uniforms: { ...G, uGround: (this.uGround = { value: V3([0.1, 0.1, 0.1]) }) },
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*50.,1.);}',
      fragmentShader: `${SKY_GLSL}varying vec3 vD;uniform vec3 uGround;uniform float uNight;void main(){vec3 d=normalize(vD);vec3 c=d.y>0.?mix(hazeCol(d),skyAt(d,1.5),smoothstep(0.,.25,d.y)):mix(hazeCol(d),uGround,smoothstep(0.,-.12,d.y));float g=max(dot(d,uSunDir),0.);c+=uSunCol*pow(g,320.)*4.;c+=uNight*vec3(1.,.55,.25)*.35*smoothstep(.06,.0,abs(abs(d.x)-.55)*step(.2,d.y))*step(abs(fract(d.z*4.)-.5),.2);gl_FragColor=vec4(c,1.);}`,
    });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), em));
    this.envT = 9;
    this.particles();
  }
  async load() {
    await Promise.all(
      ['day', 'dawn', 'fire', 'sunset', 'dusk', 'overcast', 'snow', 'night'].map(async k => {
        const t = await tex(`sky_${k}.webp`, { late: 'asked' }).catch(() => {
          const S = SKIES[k] || SKIES.day,
            q = new THREE.DataTexture(drawn(S.night, S.el < 16 ? 1 : 0.2), 8, 64);
          q.colorSpace = THREE.SRGBColorSpace;
          q.magFilter = q.minFilter = THREE.LinearFilter;
          q.wrapS = THREE.RepeatWrapping;
          q.needsUpdate = true;
          return q;
        });
        t.wrapT = THREE.ClampToEdgeWrapping;
        this.tx[k] = t;
      }),
    );
  }
  pick(biome, hour, weather) {
    if (hour === 'pass') hour = 'day';
    const w = WEATHER[weather];
    let k =
      hour === 'auto' ? biome.sky : hour === 'golden' ? (biome.id === 'mesa' ? 'fire' : 'sunset') : hour === 'night' ? (biome.city ? 'neon' : 'night') : hour;
    if (biome.city && hour === 'dusk') k = 'neon';
    if (w.cloud > 0.75 && (k === 'day' || k === 'dawn')) k = w.snow ? 'snow' : 'overcast';
    if (w.cloud > 0.95 && k === 'fire' && w.rain) k = 'overcast';
    return k;
  }
  /** One hour's sky as it is above one place. */
  look(k, place = this.place) {
    const id = k + '@' + place;
    if (!this.looks.has(id)) this.looks.set(id, skyOf(place, k, SKIES[k]));
    return this.looks.get(id);
  }
  set(k, time = 14, place = this.place) {
    if (this.cur === k && place === this.place) return;
    if (this.cur === null) {
      this.place = this.was = place;
      this.apply('A', k, place);
      this.apply('B', k, place);
      this.mix = 0;
      this.cur = k;
      this.from = k;
      this.time = 0;
      return;
    }
    if ((this.time > 0 && this.mix > 0.5) || this.mix >= 1) {
      this.apply('A', this.cur, this.place);
      this.from = this.cur;
      this.was = this.place;
    } else if (!(this.mix > 0 && this.mix <= 0.5)) {
      this.apply('A', this.cur, this.place);
      this.from = this.cur;
      this.was = this.place;
    }
    this.cur = k;
    this.place = place;
    this.apply('B', k, place);
    this.mix = 0;
    this.time = Math.max(time, 0.01);
  }
  /** A day that passes by itself: this far from one hour to the next. */
  pass(a, b, mix, place) {
    if (this.cur !== b || this.from !== a || this.place !== place || this.was !== place) {
      this.cur = b;
      this.from = a;
      this.place = this.was = place;
      this.apply('A', a, place);
      this.apply('B', b, place);
    }
    this.time = 1e9;
    this.mix = clamp(mix, 0, 0.9999);
  }
  apply(ab, k, place) {
    const S = this.look(k, place);
    this.tx[S.t].full?.();
    G['uSky' + ab].value = this.tx[S.t];
    G['uSkyRot' + ab].value = S.u - 0.5 - S.az / 360;
    G['uSkyCol' + ab].value.set(...S.tint).multiplyScalar(S.exp);
  }
  snap() {
    if (this.time > 0) {
      this.mix = 1;
      this.time = 0.001;
    }
    this.w = { ...this.w, dust: 0, gale: 0, ...this.target };
    this.wetNow = this.target.wet;
    this.snowNow = this.target.cover;
    this.envT = 9;
  }
  setWeather(id) {
    this.id = id;
    this.target = WEATHER[id];
  }
  bolt() {
    this.flash = 1;
    this.bt = 0;
    const d = 0.4 + this.R() * 3;
    this.onThunder && this.onThunder(d);
  }
  particles() {
    const N = 2600,
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) a[i] = this.R();
    g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = N;
    this.pU = {
      uVel: { value: new THREE.Vector3(0, -9, 0) },
      uOff: { value: new THREE.Vector3() },
      uAmt: { value: 0 },
      uKind: { value: 0 },
      uLight: { value: V3([1, 1, 1]) },
      uFore: { value: new THREE.Vector2(0, -1) },
      uProj: { value: 1 },
      uStorm: { value: 0 },
    };
    this.rain = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: { ...G, ...this.pU },
        vertexShader: `attribute vec4 iR;uniform vec2 uFore;uniform vec3 uCam,uVel,uOff;uniform float uAmt,uKind,uTime,uProj,uStorm;varying vec2 vU;varying float vA;void main(){vec3 B=vec3(34.,17.,46.);vec3 p=iR.xyz*B+uOff*(.85+.3*iR.w);if(uKind>.5){p.x+=sin(uTime*(.7+iR.w)+iR.x*40.)*.7;p.z+=cos(uTime*(.6+iR.w)+iR.y*40.)*.5;}p=mod(p,B)-B*.5;p.xz+=uFore*15.;p+=uCam;float keep=step(iR.w,uAmt);vec3 v=normalize(uVel);
    vec4 c=viewMatrix*vec4(p,1.);float D=-c.z;vec4 o;if(uKind<.5){vec4 t=viewMatrix*vec4(p-uVel*(.021+.016*uStorm),1.);vec2 dir=normalize(t.xy/-min(t.z,-.2)-c.xy/-min(c.z,-.2)+vec2(1e-4));vec4 q=mix(c,t,position.y);q.xy+=vec2(-dir.y,dir.x)*position.x*max(.0035+D*.00055,D*.00115)*(1.+.55*uStorm);o=q;}else{float sz=(.012+.022*iR.w)+D*.0009;o=c+vec4(position.x*sz,(position.y*2.-1.)*sz,0.,0.);}
    vU=vec2(position.x,position.y*2.-1.);vA=keep*smoothstep(.8,2.6,D)*smoothstep(38.,20.,D);gl_Position=projectionMatrix*o;if(vA<=.001)gl_Position=vec4(2.);}`,
        fragmentShader:
          'varying vec2 vU;varying float vA;uniform float uKind,uStorm;uniform vec3 uLight;void main(){float a=(1.+uStorm*.35)*(uKind<.5?(1.-abs(vU.x))*(1.-vU.y*vU.y)*.46:smoothstep(1.,.3,length(vU))*.85);gl_FragColor=vec4(uLight,a*vA);}',
      }),
    );
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 8;
    this.scene.add(this.rain);
  }
  update(dt, car, cam, inTun, roof = +inTun) {
    const w = this.w,
      t = this.target,
      k = 1 - Math.exp(-dt * 0.35);
    for (const q of ['rain', 'snow', 'fog', 'mist', 'cloud', 'grip', 'wind']) w[q] = lerp(w[q], t[q], k);
    w.dust = lerp(w.dust || 0, t.dust || 0, k);
    w.storm = t.storm;
    this.wetNow += (t.wet - this.wetNow) * (1 - Math.exp(-dt * (t.wet > this.wetNow ? 0.25 : 0.07)));
    this.snowNow += (t.cover - this.snowNow) * (1 - Math.exp(-dt * (t.cover > this.snowNow ? 0.09 : 0.14)));
    if (this.time > 0 && this.mix < 1) {
      this.mix = Math.min(1, this.mix + dt / this.time);
      if (this.mix >= 1) {
        this.apply('A', this.cur, this.place);
        this.mix = 0;
        this.time = 0;
        this.from = this.cur;
        this.was = this.place;
        this.envT = 9;
      }
    }
    G.uSkyMix.value = this.mix;
    const A = this.look(this.from || this.cur, this.was),
      B = this.look(this.cur),
      m = this.time > 0 ? this.mix : 1,
      L = q => lerp(A[q], B[q], m);
    this.above(dt, L, A, B, m, w, t);
    const el = (L('el') * Math.PI) / 180,
      az = (L('az') * Math.PI) / 180;
    G.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const cover = 1 - 0.88 * Math.min(1, w.cloud * 1.05) * 1,
      int = L('int') * cover * lerp(1, this.glowing * 1.9, clamp((L('night') - 0.75) * 4));
    const sc = [0, 1, 2].map(i => lerp(A.sun[i], B.sun[i], m));
    this.night = L('night');
    G.uNight.value = clamp(this.night + (w.cloud > 0.8 ? 0.12 : 0));
    G.uSunCol.value.set(...sc).multiplyScalar(int * 0.5);
    if (t.storm && !inTun) {
      this.nextBolt -= dt;
      if (this.nextBolt < 0) {
        this.bolt();
        this.nextBolt = 5 + this.R() * 13;
      }
    }
    if (this.flash > 0) {
      this.bt += dt;
      const b = this.bt;
      this.flash = b < 0.08 ? 1 : b < 0.14 ? 0.15 : b < 0.24 ? 0.75 : Math.max(0, 0.75 - (b - 0.24) * 2.4);
    }
    G.uFlash.value = this.flash * (1 - roof);
    const dark = lerp(1, 0.62, Math.max(0, w.cloud - 0.4) / 0.6);
    w.gale = lerp(w.gale || 0, t.gale || 0, k);
    G.uGloom.value.set(1 - 0.56 * w.gale, 1 - 0.46 * w.gale, 1 - 0.48 * w.gale);
    G.uFogTint.value.set(1, 1, 1).multiplyScalar(dark);
    this.pU.uStorm.value = w.gale;
    if (w.dust > 0.01) G.uFogTint.value.lerp(new THREE.Vector3(1.35, 0.86, 0.5), w.dust * 0.8);
    G.uFog.value.set(w.fog * (1 + 2.2 * G.uTown.value * Math.min(1, w.fog / 0.0034)), w.mist, 0, 0);
    G.uWet.value = this.wetNow;
    G.uSnow.value = this.snowNow;
    G.uRain.value = w.rain * (1 - roof);
    const lamps = clamp((G.uNight.value - 0.22) * 2.2 + Math.max(0, w.fog - 0.0018) * 300);
    G.uLampOn.value = damp(G.uLampOn.value, lamps, 1.5, dt);
    const d = G.uSunDir.value;
    this.sun.color.setRGB(...sc);
    this.sun.intensity = int * (G.uTown.value > 0.5 ? 1 - 0.98 * roof : 1) * (1 - 0.45 * (w.gale || 0)) + this.flash * 2;
    const tg = this.sun.target.position;
    const texel = (124 / this.sun.shadow.mapSize.x) * 4;
    car.free
      ? tg.set(Math.round((car.lat + Math.sin(car.yaw) * 26) / texel) * texel, 0, Math.round((-Math.cos(car.yaw) * 26 + car.s) / texel) * texel - car.s)
      : tg.set(Math.round(car.lat / texel) * texel, 0, -30);
    this.sun.position.copy(tg).addScaledVector(d, 190);
    this.hemi.intensity = 0.05 + 0.07 * clamp((this.night - 0.75) * 4) * this.glowing + 0.25 * G.uFlash.value;
    this.envT += dt;
    if (this.envT > 0.5) {
      const now = this.envT >= 9;
      this.envT = 0;
      this.bakeEnv(L('env') * dark, now);
    }
    const spd = car.vWorld || 0;
    this.pU.uKind.value = w.snow > w.rain ? 1 : 0;
    const snow = this.pU.uKind.value;
    const fall = snow ? -1.7 : -10.5,
      vz = spd * (snow ? 0.75 : 1);
    const hy = car.free ? car.yaw : 0;
    this.pU.uFore.value.set(Math.sin(hy), -Math.cos(hy));
    const push = w.wind * (snow ? 3.5 : 4) * (this.gust ? Math.sign(this.gust) * (0.8 + 1.5 * Math.abs(this.gust)) : 1);
    this.lean = damp(this.lean ?? push, push, 2.5, dt);
    this.pU.uVel.value.set(this.lean - Math.sin(hy) * vz, fall, Math.cos(hy) * vz);
    const o = this.pU.uOff.value;
    o.addScaledVector(this.pU.uVel.value, dt);
    o.x %= 3400;
    o.y %= 1700;
    o.z %= 4600;
    this.pU.uAmt.value = Math.max(w.rain, w.snow) * (1 - roof);
    this.rain.visible = this.pU.uAmt.value > 0.01 && this.on !== false;
    const a = 0.14 + 0.62 * (1 - G.uNight.value) + G.uLampOn.value * 0.12 + this.flash * 0.6;
    this.pU.uLight.value.setRGB ? 0 : this.pU.uLight.value.set(a * 0.95, a, a * 1.08);
  }
  /** Clouds, moon and stars for this moment. */
  above(dt, L, A, B, m, w, t) {
    const U = this.L,
      n = L('night');
    drift(this.at, w.wind, dt);
    U.uDrift.value.set(...this.at);
    // A grey picture of the sky is cloud enough. Rain and snow bring their own.
    const grey = clamp((w.cloud - 0.3) / 0.5),
      low = lerp(L('low'), Math.max(0.55, L('low')), grey) * (n > 0.7 ? 1 : 1 - 0.7 * grey),
      high = L('high') * (1 - grey);
    U.uCl.value.set(low, high, L('wide'), 0);
    const az = (lerp(A.moon[0], B.moon[0], m) * Math.PI) / 180,
      el = (lerp(A.moon[1], B.moon[1], m) * Math.PI) / 180,
      big = lerp(A.moon[2], B.moon[2], m);
    this.moon = this.moon || moonOn(Date.now() / 864e5);
    const M = this.moon;
    U.uMoon.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el), 0.0165 * big);
    this.glowing = moonlight(M.lit, (el * 180) / Math.PI, w.cloud);
    U.uMoonB.value.set(M.phase * Math.PI * 2, this.glowing * (1 - 0.6 * clamp(w.cloud)), 0, 0);
    const town = L('town');
    U.uSkyX.value.set(L('milky'), L('north'), L('beams') * (1 - 0.5 * w.rain), stars({ town, cloud: w.cloud * 0.9, moon: M.lit * 0.6, night: n }));
    const lamp = G.uLampCol.value;
    U.uGlowC.value
      .set(lamp.x * 0.5 + 0.32, lamp.y * 0.5 + 0.3, lamp.z * 0.5 + 0.36)
      .multiplyScalar(town * 0.085 * clamp((n - 0.5) * 2) * (this.neon = damp(this.neon ?? 0, this.cur == 'neon' ? 1 : 0.55, 0.5, dt)));
    const c = this.coming;
    U.uSquall.value.set(c ? ahead(c.s, c.amount) : 0, c ? c.kind : 0, 0);
  }
  /** Tells what weather waits further down the road: metres to it, and its name. */
  expect(s, id) {
    const W = id && WEATHER[id];
    this.coming = W && s < 2600 ? { s, amount: Math.max(W.rain, W.snow, W.dust ? 0.8 : 0), kind: W.dust ? 2 : W.snow ? 1 : 0 } : null;
  }
  bakeEnv(mul, jump) {
    const n = G.uNight.value,
      c = this.sun.color,
      i = this.sun.intensity;
    // the light on cars and glass only needs working out again when the sky has changed
    const hue = G.uFogTint.value,
      d = G.uSunDir.value,
      v = [
        n * 2,
        i,
        mul * 2,
        G.uFog.value.x * 160,
        c.r * 2,
        c.g * 2,
        c.b * 2,
        hue.x * 1.5,
        d.x,
        d.y * 2,
        d.z,
        this.mix < 1 ? this.mix * 1.2 : 0,
        this.ids(this.cur) + this.ids(this.from) * 40,
      ];
    if (this.baked === null) this.clock = new LightClock();
    this.baked = 1;
    if (!(this.clock || (this.clock = new LightClock())).due(performance.now() / 1000, v, jump)) return;
    this.uGround.value.set(0.09, 0.085, 0.08).multiplyScalar(0.25 + i * 0.6);
    const rt = this.pm.fromScene(this.envScene, 0.02, 0.1, 100, { size: this.small ? 128 : 256 });
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = mul;
    this.envTex = rt.texture;
    this.envMul = mul;
    this.onEnv && this.onEnv(rt.texture, mul);
  }
}
