// Sky, sun, haze and weather. Photographic skies; the haze is sampled from the same picture so the horizon always matches.
import * as THREE from 'three';import {G,SKY_GLSL,tex,lerp,clamp,damp,sstep,rng} from './core.js';
// u = where the sun sits in the photo; az/el = where we want it in the world (degrees, 0 = dead ahead)
export const SKIES={
 day:{t:'day',u:.593,az:58,el:44,exp:1.7,tint:[1,1,1.04],sun:[1,.95,.86],int:3.3,night:0,env:1.1},
 dawn:{t:'dawn',u:.598,az:28,el:13,exp:.95,tint:[1,.99,1.03],sun:[1,.8,.62],int:2.0,night:.12,env:1.2},
 fire:{t:'fire',u:.790,az:24,el:10,exp:.95,tint:[1.12,.93,.84],sun:[1,.56,.27],int:2.9,night:.1,env:1.05},
 sunset:{t:'sunset',u:.643,az:21,el:11,exp:.78,tint:[1.06,.93,1.1],sun:[1,.6,.36],int:2.1,night:.3,env:1.15},
 dusk:{t:'dusk',u:.588,az:16,el:15,exp:.5,tint:[1.02,.9,1.12],sun:[.9,.62,.7],int:.6,night:.75,env:1.2},
 overcast:{t:'overcast',u:.465,az:40,el:48,exp:1.4,tint:[.97,1,1.04],sun:[1,.95,.88],int:1.5,night:.12,env:1.15},
 snow:{t:'snow',u:.607,az:35,el:36,exp:1.05,tint:[.96,1,1.08],sun:[1,.97,.92],int:1.2,night:.08,env:1.2},
 night:{t:'night',u:.619,az:200,el:40,exp:.055,tint:[.62,.82,1.35],sun:[.6,.74,1],int:.22,night:1,env:1.3},
 neon:{t:'dusk',u:.588,az:12,el:20,exp:.115,tint:[.72,.48,1.3],sun:[.6,.5,1],int:.10,night:1,env:1.5}};
export const WEATHER={
 clear:{name:'Clear',rain:0,snow:0,fog:.00016,mist:.0,cloud:0,wet:0,cover:0,grip:1,wind:.1},
 damp:{name:'After rain',rain:0,snow:0,fog:.00034,mist:.006,cloud:.2,wet:.85,cover:0,grip:.92,wind:.15},
 mist:{name:'Mist',rain:0,snow:0,fog:.0011,mist:.045,cloud:.8,wet:.4,cover:0,grip:.95,wind:.05},
 fog:{name:'Thick fog',rain:0,snow:0,fog:.0034,mist:.12,cloud:.9,wet:.35,cover:0,grip:.93,wind:.02},
 drizzle:{name:'Drizzle',rain:.3,snow:0,fog:.0006,mist:.014,cloud:.8,wet:.75,cover:0,grip:.88,wind:.2},
 rain:{name:'Rain',rain:.7,snow:0,fog:.00075,mist:.02,cloud:1,wet:1,cover:0,grip:.82,wind:.3},
 storm:{name:'Thunderstorm',rain:1,snow:0,fog:.0013,mist:.03,cloud:1,wet:1,cover:0,grip:.74,wind:.9,storm:1},
 snow:{name:'Snow',rain:0,snow:.65,fog:.0009,mist:.02,cloud:.6,wet:.15,cover:.7,grip:.68,wind:.2},
 blizzard:{name:'Blizzard',rain:0,snow:1,fog:.003,mist:.07,cloud:1,wet:.1,cover:1,grip:.58,wind:1},
 dust:{name:'Dust',rain:0,snow:0,fog:.0021,mist:.05,cloud:.2,wet:0,cover:0,grip:.9,wind:.8,dust:1}};
export const HOURS={auto:'As the place prefers',dawn:'Morning',day:'Midday',golden:'Golden hour',dusk:'Dusk',night:'Night'};
const V3=a=>new THREE.Vector3(...a);
export class Sky{
 constructor(scene,renderer){this.scene=scene;this.r=renderer;this.tx={};this.cur=null;this.mix=1;this.w={...WEATHER.clear};this.target=WEATHER.clear;this.wetNow=0;this.snowNow=0;this.flash=0;this.nextBolt=6;this.onThunder=null;this.R=rng(5);
  const mat=new THREE.ShaderMaterial({uniforms:G,side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;uniform float uFlip;void main(){vD=position;vec4 p=viewMatrix*vec4(vec3(position.x,position.y*uFlip,position.z)*2000.+cameraPosition,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.99999;}',
   fragmentShader:`${SKY_GLSL}varying vec3 vD;uniform float uNight,uTime;uniform sampler2D uNoise;void main(){vec3 d=normalize(vD);vec3 c=skyAt(d,0.);float h=smoothstep(.0,clamp(.05+uFog.x*110.+uFog.y*2.,.05,.9),d.y);c=mix(hazeCol(d),c,h);
    float g=max(dot(d,uSunDir),0.);float clear=1.-clamp(uFog.x*260.,0.,1.);c+=uSunCol*(pow(g,2600.)*26.+pow(g,220.)*.8+pow(g,18.)*.10)*clear*step(-.02,d.y);
    vec2 st=vec2(atan(d.x,d.z)*90.,d.y*170.);vec2 id=floor(st);float s=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5);float tw=.6+.4*sin(uTime*2.+s*90.);c+=step(.9965,s)*smoothstep(.45,.1,length(fract(st)-.5))*tw*max(uNight-.8,0.)*4.*clear*smoothstep(.08,.4,d.y)*vec3(.8,.9,1.);
    gl_FragColor=vec4(c,1.);}`});
  this.dome=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),mat);this.dome.frustumCulled=false;this.dome.renderOrder=-10;scene.add(this.dome);
  this.sun=new THREE.DirectionalLight(0xffffff,2);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);const c=this.sun.shadow.camera;c.left=-62;c.right=62;c.top=62;c.bottom=-62;c.near=1;c.far=420;this.sun.shadow.bias=-.0006;this.sun.shadow.normalBias=.06;scene.add(this.sun,this.sun.target);
  this.hemi=new THREE.HemisphereLight(0xffffff,0x444444,.2);scene.add(this.hemi);
  this.pm=new THREE.PMREMGenerator(renderer);this.envScene=new THREE.Scene;const em=new THREE.ShaderMaterial({uniforms:{...G,uGround:this.uGround={value:V3([.1,.1,.1])}},side:THREE.BackSide,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*50.,1.);}',fragmentShader:`${SKY_GLSL}varying vec3 vD;uniform vec3 uGround;uniform float uNight;void main(){vec3 d=normalize(vD);vec3 c=d.y>0.?mix(hazeCol(d),skyAt(d,1.5),smoothstep(0.,.25,d.y)):mix(hazeCol(d),uGround,smoothstep(0.,-.12,d.y));float g=max(dot(d,uSunDir),0.);c+=uSunCol*pow(g,320.)*7.;c+=uNight*vec3(1.,.55,.25)*.35*smoothstep(.06,.0,abs(abs(d.x)-.55)*step(.2,d.y))*step(abs(fract(d.z*4.)-.5),.2);gl_FragColor=vec4(c,1.);}`});this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(1,32,24),em));this.envT=9;
  this.particles()}
 async load(){for(const k of ['day','dawn','fire','sunset','dusk','overcast','snow','night']){const t=await tex(`sky_${k}.webp`);t.wrapT=THREE.ClampToEdgeWrapping;this.tx[k]=t}}
 pick(biome,hour,weather){const w=WEATHER[weather];let k=hour==='auto'?biome.sky:hour==='golden'?(biome.id==='mesa'?'fire':'sunset'):hour==='night'?(biome.city?'neon':'night'):hour;if(biome.city&&hour==='dusk')k='neon';if(w.cloud>.75&&(k==='day'||k==='dawn'))k=w.snow?'snow':'overcast';if(w.cloud>.95&&k==='fire'&&w.rain)k='overcast';return k}
 set(k,time=14){if(this.cur===k)return;const S=SKIES[k];if(this.cur===null){this.apply('A',k);this.apply('B',k);this.mix=0;this.cur=k;this.from=k;this.time=0;return}
  if(this.time>0&&this.mix>.5||this.mix>=1)this.apply('A',this.cur);else if(this.mix>0&&this.mix<=.5){} else this.apply('A',this.cur);this.from=this.cur;this.cur=k;this.apply('B',k);this.mix=0;this.time=Math.max(time,.01)}
 apply(ab,k){const S=SKIES[k];G['uSky'+ab].value=this.tx[S.t];G['uSkyRot'+ab].value=S.u-.5-S.az/360;G['uSkyCol'+ab].value.set(...S.tint).multiplyScalar(S.exp)}
 snap(){if(this.time>0){this.mix=1;this.time=.001}this.w={...this.w,...this.target};this.wetNow=this.target.wet;this.snowNow=this.target.cover;this.envT=9}
 setWeather(id){this.id=id;this.target=WEATHER[id]}
 bolt(){this.flash=1;this.bt=0;const d=.4+this.R()*3;this.onThunder&&this.onThunder(d)}
 particles(){const N=2600,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const a=new Float32Array(N*4);for(let i=0;i<N*4;i++)a[i]=this.R();g.setAttribute('iR',new THREE.InstancedBufferAttribute(a,4));g.instanceCount=N;this.pU={uVel:{value:new THREE.Vector3(0,-9,0)},uOff:{value:new THREE.Vector3},uAmt:{value:0},uKind:{value:0},uLight:{value:V3([1,1,1])},uFore:{value:new THREE.Vector2(0,-1)},uProj:{value:1}};
  this.rain=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...G,...this.pU},vertexShader:`attribute vec4 iR;uniform vec2 uFore;uniform vec3 uCam,uVel,uOff;uniform float uAmt,uKind,uTime,uProj;varying vec2 vU;varying float vA;void main(){vec3 B=vec3(34.,17.,46.);vec3 p=iR.xyz*B+uOff*(.85+.3*iR.w);if(uKind>.5){p.x+=sin(uTime*(.7+iR.w)+iR.x*40.)*.7;p.z+=cos(uTime*(.6+iR.w)+iR.y*40.)*.5;}p=mod(p,B)-B*.5;p.xz+=uFore*15.;p+=uCam;float keep=step(iR.w,uAmt);vec3 v=normalize(uVel);
    vec4 c=viewMatrix*vec4(p,1.);float D=-c.z;vec4 o;if(uKind<.5){vec4 t=viewMatrix*vec4(p-uVel*.021,1.);vec2 dir=normalize(t.xy/-min(t.z,-.2)-c.xy/-min(c.z,-.2)+vec2(1e-4));vec4 q=mix(c,t,position.y);q.xy+=vec2(-dir.y,dir.x)*position.x*(.0035+D*.00055);o=q;}else{float sz=(.012+.022*iR.w)+D*.0009;o=c+vec4(position.x*sz,(position.y*2.-1.)*sz,0.,0.);}
    vU=vec2(position.x,position.y*2.-1.);vA=keep*smoothstep(.8,2.6,D)*smoothstep(38.,20.,D);gl_Position=projectionMatrix*o;if(vA<=.001)gl_Position=vec4(2.);}`,
   fragmentShader:'varying vec2 vU;varying float vA;uniform float uKind;uniform vec3 uLight;void main(){float a=uKind<.5?(1.-abs(vU.x))*(1.-abs(vU.y))*.34:smoothstep(1.,.3,length(vU))*.85;gl_FragColor=vec4(uLight,a*vA);}'}));this.rain.frustumCulled=false;this.rain.renderOrder=8;this.scene.add(this.rain)}
 update(dt,car,cam,inTun){const w=this.w,t=this.target,k=1-Math.exp(-dt*.35);for(const q of ['rain','snow','fog','mist','cloud','grip','wind'])w[q]=lerp(w[q],t[q],k);w.dust=lerp(w.dust||0,t.dust||0,k);w.storm=t.storm;
  this.wetNow+=(t.wet-this.wetNow)*(1-Math.exp(-dt*(t.wet>this.wetNow?.25:.07)));this.snowNow+=(t.cover-this.snowNow)*(1-Math.exp(-dt*(t.cover>this.snowNow?.09:.14)));
  if(this.time>0&&this.mix<1){this.mix=Math.min(1,this.mix+dt/this.time);if(this.mix>=1){this.apply('A',this.cur);this.mix=0;this.time=0;this.from=this.cur;this.envT=9}}G.uSkyMix.value=this.mix;
  const A=SKIES[this.from||this.cur],B=SKIES[this.cur],m=this.time>0?this.mix:1,L=q=>lerp(A[q],B[q],m);const el=L('el')*Math.PI/180,az=L('az')*Math.PI/180;G.uSunDir.value.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
  const cover=1-.88*Math.min(1,w.cloud*1.05)*(1),int=L('int')*cover;const sc=[0,1,2].map(i=>lerp(A.sun[i],B.sun[i],m));this.night=L('night');G.uNight.value=clamp(this.night+(w.cloud>.8?.12:0));G.uSunCol.value.set(...sc).multiplyScalar(int*.5);
  if(t.storm&&!inTun){this.nextBolt-=dt;if(this.nextBolt<0){this.bolt();this.nextBolt=5+this.R()*13}}if(this.flash>0){this.bt+=dt;const b=this.bt;this.flash=b<.08?1:b<.14?.15:b<.24?.75:Math.max(0,.75-(b-.24)*2.4)}G.uFlash.value=this.flash*(inTun?0:1);
  const dark=lerp(1,.62,Math.max(0,w.cloud-.4)/.6);G.uFogTint.value.set(1,1,1).multiplyScalar(dark);if(w.dust>.01)G.uFogTint.value.lerp(new THREE.Vector3(1.35,.86,.5),w.dust*.8);
  G.uFog.value.set(w.fog*(1+2.2*G.uTown.value*Math.min(1,w.fog/.0034)),w.mist,0,0);G.uWet.value=this.wetNow;G.uSnow.value=this.snowNow;G.uRain.value=inTun?0:w.rain;
  const lamps=clamp((G.uNight.value-.22)*2.2+Math.max(0,w.fog-.0018)*300);G.uLampOn.value=damp(G.uLampOn.value,lamps,1.5,dt);
  const d=G.uSunDir.value;this.sun.color.setRGB(...sc);this.sun.intensity=int*(inTun?.02:1)+this.flash*2;const tg=this.sun.target.position;const texel=124/this.sun.shadow.mapSize.x*4;car.free?tg.set(Math.round((car.lat+Math.sin(car.yaw)*26)/texel)*texel,0,Math.round((-Math.cos(car.yaw)*26+car.s)/texel)*texel-car.s):tg.set(Math.round(car.lat/texel)*texel,0,-30);this.sun.position.copy(tg).addScaledVector(d,190);this.hemi.intensity=.05+.25*G.uFlash.value;
  this.envT+=dt;if(this.envT>((this.time>0||Math.abs(w.cloud-t.cloud)>.05)?1.1:8)){this.envT=0;this.bakeEnv(L('env')*dark)}
  const spd=car.vWorld||0;this.pU.uKind.value=w.snow>w.rain?1:0;const snow=this.pU.uKind.value;const fall=snow?-1.7:-10.5,vz=spd*(snow?.75:1);const hy=car.free?car.yaw:0;this.pU.uFore.value.set(Math.sin(hy),-Math.cos(hy));this.pU.uVel.value.set(w.wind*(snow?3.5:4)-Math.sin(hy)*vz,fall,Math.cos(hy)*vz);const o=this.pU.uOff.value;o.addScaledVector(this.pU.uVel.value,dt);o.x%=3400;o.y%=1700;o.z%=4600;this.pU.uAmt.value=inTun?0:Math.max(w.rain,w.snow);this.rain.visible=this.pU.uAmt.value>.01&&this.on!==false;
  const a=.10+.5*(1-G.uNight.value)+G.uLampOn.value*.12+this.flash*.6;this.pU.uLight.value.setRGB?0:this.pU.uLight.value.set(a*.95,a,a*1.08)}
 bakeEnv(mul){const n=G.uNight.value,c=this.sun.color,i=this.sun.intensity;
  // the light on cars and glass only needs working out again when the sky has changed
  const sky=[this.cur,this.from,this.mix.toFixed(2),n.toFixed(2),i.toFixed(1),mul.toFixed(2),G.uFog.value.x.toFixed(4)].join();if(sky===this.baked)return;this.baked=sky;
  this.uGround.value.set(.09,.085,.08).multiplyScalar(.25+i*.6);const rt=this.pm.fromScene(this.envScene,.02,.1,100);if(this.envRT)this.envRT.dispose();this.envRT=rt;this.scene.environment=rt.texture;this.scene.environmentIntensity=mul;this.envTex=rt.texture;this.envMul=mul;this.onEnv&&this.onEnv(rt.texture,mul)}
}
