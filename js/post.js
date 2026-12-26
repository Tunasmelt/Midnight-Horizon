// Everything after the scene is drawn: bloom, sun shafts, film curve, colour grade, and the four art styles.
import * as THREE from 'three';import {G,clamp,lerp} from './core.js';
export const STYLES={
 modern:{name:'Modern',note:'Full resolution, film grade',h:0,q:0,dither:0,aa:4},
 soft:{name:'Soft pixel',note:'The house look: chunky but clean',h:540,q:40,dither:.6,aa:4},
 ps2:{name:'PS2 era',note:'448 lines, 5-bit colour, dither',h:400,q:31,dither:1,aa:0,scan:.10},
 sixteen:{name:'16-bit',note:'Arcade pixels, limited palette',h:232,q:13,dither:1,aa:0,sat:1.18}};
const VS='varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{
 constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc=new THREE.Scene;this.sc.add(this.q);const M=(f,u)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vU;'+f,uniforms:u,depthTest:false,depthWrite:false});
  this.copy=M('uniform sampler2D t;void main(){gl_FragColor=vec4(textureLod(t,vU,0.).rgb,1.);}',{t:{value:null}});
  this.bright=M('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=vec3(0.);float w=0.;for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){vec3 c=min(textureLod(t,vU+vec2(x,y)*p,0.).rgb,vec3(24.));float b=max(c.r,max(c.g,c.b));float k=smoothstep(.85,1.7,b);float q=1./(1.+b);s+=c*k*q;w+=q;}gl_FragColor=vec4(s/max(w,1e-4),1.);}',{t:{value:null},p:{value:new THREE.Vector2}});
  this.down=M('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=texture2D(t,vU).rgb*4.;s+=texture2D(t,vU+p).rgb+texture2D(t,vU-p).rgb+texture2D(t,vU+vec2(p.x,-p.y)).rgb+texture2D(t,vU+vec2(-p.x,p.y)).rgb;gl_FragColor=vec4(s/8.,1.);}',{t:{value:null},p:{value:new THREE.Vector2}});
  this.up=M('uniform sampler2D t,b;uniform vec2 p;uniform float k;void main(){vec3 s=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture2D(t,vU+vec2(x,y)*p).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(b,vU).rgb+s/16.*k,1.);}',{t:{value:null},b:{value:null},p:{value:new THREE.Vector2},k:{value:.9}});
  this.U={t:{value:null},b:{value:null},uRes:{value:new THREE.Vector2},uTime:G.uTime,uExp:{value:1},uBloom:{value:.5},uGrade:{value:1},uSh:{value:new THREE.Vector3(1,1,1)},uHi:{value:new THREE.Vector3(1,1,1)},uSat:{value:1.1},uCon:{value:.3},uQ:{value:0},uDi:{value:0},uScan:{value:0},uSunS:{value:new THREE.Vector4(0,0,0,0)},uSunCol:G.uSunCol,uVig:{value:.55},uFade:{value:0},uAces:{value:1},uGrain:{value:.018}};
  this.fin=M(`uniform sampler2D t,b;uniform vec2 uRes;uniform float uTime,uExp,uBloom,uGrade,uSat,uCon,uQ,uDi,uScan,uVig,uFade,uAces,uGrain;uniform vec3 uSh,uHi,uSunCol;uniform vec4 uSunS;
   vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   float bayer(vec2 a){ivec2 p=ivec2(mod(a,4.));int i=p.x+p.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.-.5;}
   void main(){vec2 px=(floor(vU*uRes)+.5)/uRes;vec3 c=textureLod(t,px,0.).rgb;c+=texture2D(b,px).rgb*uBloom;
    if(uSunS.z>.001){vec2 d=(uSunS.xy-px)/18.;vec2 q=px+d*(fract(sin(dot(floor(vU*uRes),vec2(12.98,78.23)))*43758.5)-.5);float w=1.,s=0.;vec3 a=vec3(0.);for(int i=0;i<18;i++){q+=d;a+=min(texture2D(b,q).rgb,vec3(3.))*w*smoothstep(uSunS.y-.16,uSunS.y-.04,q.y);s+=w;w*=.93;}c+=a/s*uSunS.z;}
    c*=uExp;vec3 g=uAces>.5?aces(c*.82):clamp(c,0.,1.);
    if(uGrade>.001){vec3 o=g;float l=dot(g,vec3(.2126,.7152,.0722));g=mix(vec3(l),g,uSat);g*=mix(uSh,uHi,smoothstep(.05,.7,l));vec3 s=g*g*(3.-2.*g);g=mix(g,s,uCon);g=mix(o,g,uGrade);}
    vec2 v=vU-.5;g*=1.-dot(v,v)*uVig;g=pow(max(g,0.),vec3(1./2.2));
    vec2 ip=floor(vU*uRes);if(uQ>.5){float d=bayer(ip)*uDi;g=floor(g*uQ+.5+d)/uQ;}else g+=(fract(sin(dot(ip+fract(uTime)*91.,vec2(12.98,78.23)))*43758.5)-.5)*uGrain;
    if(uScan>0.)g*=1.-uScan*step(.5,fract(ip.y*.5));g*=1.-uFade;gl_FragColor=vec4(g,1.);}`,this.U);
  this.style='soft';this.scale=1;this.sup=1}
 rt(w,h,o={}){return new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o})}
 size(W,H,dpr){const S=STYLES[this.style],aa=Math.min(S.aa,this.smooth??4);let h=S.h?Math.min(S.h,H*dpr):H*dpr*this.scale,w=Math.round(h*W/H);h=Math.round(h);w=Math.max(16,w);h=Math.max(16,h);if(this.w===w&&this.h===h&&this.aa===aa)return false;for(const k of['A','B'])if(this[k])this[k].dispose();(this.bl||[]).forEach(x=>x.dispose());(this.bu||[]).forEach(x=>x.dispose());this.w=w;this.h=h;this.aa=aa;
  this.A=this.rt(w,h,{samples:aa,depthBuffer:true,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});this.B=this.rt(w,h,{samples:aa,depthBuffer:true});this.bl=[];this.bu=[];let a=w>>1,b=h>>1;for(let i=0;i<6;i++){this.bl.push(this.rt(Math.max(2,a),Math.max(2,b),{depthBuffer:false}));this.bu.push(this.rt(Math.max(2,a),Math.max(2,b),{depthBuffer:false}));a>>=1;b>>=1}
  const f=S.h?THREE.NearestFilter:THREE.LinearFilter;return true}
 pass(m,to){this.q.material=m;this.r.setRenderTarget(to);this.r.render(this.sc,this.cam)}
 blit(from,to){this.copy.uniforms.t.value=from.texture;this.pass(this.copy,to)}
 render(src,look,dt){const r=this.r,S=STYLES[this.style],U=this.U;const ac=r.autoClear;r.autoClear=false;const bl=this.bl;
  if(look.bloom>0){this.bright.uniforms.t.value=src.texture;this.bright.uniforms.p.value.set(.5/this.w,.5/this.h);this.pass(this.bright,bl[0]);for(let i=1;i<6;i++){this.down.uniforms.t.value=bl[i-1].texture;this.down.uniforms.p.value.set(1/bl[i-1].width,1/bl[i-1].height);this.pass(this.down,bl[i])}let last=bl[5];for(let i=4;i>=0;i--){this.up.uniforms.t.value=last.texture;this.up.uniforms.b.value=bl[i].texture;this.up.uniforms.p.value.set(1/last.width,1/last.height);this.pass(this.up,this.bu[i]);last=this.bu[i]}U.b.value=last.texture}
  U.t.value=src.texture;U.uBloom.value=look.bloom*.42;U.uRes.value.set(this.w,this.h);U.uGrade.value=look.grade;U.uSh.value.fromArray(look.sh);U.uHi.value.fromArray(look.hi);U.uSat.value=look.sat*(S.sat||1);U.uCon.value=look.con;U.uExp.value=look.exp;U.uAces.value=look.aces;U.uFade.value=look.fade;U.uSunS.value.copy(look.sun);U.uQ.value=S.q;U.uDi.value=S.dither;U.uScan.value=S.scan||0;U.uVig.value=.55;this.pass(this.fin,null);r.autoClear=ac}
}
