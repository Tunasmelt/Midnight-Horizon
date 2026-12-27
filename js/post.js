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
  // Draws fewer points than the screen has and makes up the rest: twelve neighbours, weighed along the edge that runs through the spot, then a touch of sharpening. Works on the finished colours, so bright lamps do not ring.
  this.crisp=M(`uniform sampler2D t;uniform vec2 uIn;uniform float uTime,uGrain,uKeen;
   float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}vec3 at(vec2 q){return textureLod(t,(q+.5)/uIn,0.).rgb;}
   void main(){vec2 p=vU*uIn-.5,f=floor(p),r=p-f;
    vec3 c[12];c[0]=at(f+vec2(0.,-1.));c[1]=at(f+vec2(1.,-1.));c[2]=at(f+vec2(-1.,0.));c[3]=at(f);c[4]=at(f+vec2(1.,0.));c[5]=at(f+vec2(2.,0.));c[6]=at(f+vec2(-1.,1.));c[7]=at(f+vec2(0.,1.));c[8]=at(f+vec2(1.,1.));c[9]=at(f+vec2(2.,1.));c[10]=at(f+vec2(0.,2.));c[11]=at(f+vec2(1.,2.));
    float l[12];for(int i=0;i<12;i++)l[i]=lum(c[i]);
    vec4 b=vec4((1.-r.x)*(1.-r.y),r.x*(1.-r.y),(1.-r.x)*r.y,r.x*r.y);
    vec2 g=b.x*vec2(l[4]-l[2],l[7]-l[0])+b.y*vec2(l[5]-l[3],l[8]-l[1])+b.z*vec2(l[8]-l[6],l[10]-l[3])+b.w*vec2(l[9]-l[7],l[11]-l[4]);
    float e=length(g),k=smoothstep(.03,.22,e);vec2 d=e>1e-4?g/e:vec2(1.,0.),s=vec2(1.+.35*k,1.-.38*k);
    vec3 a=vec3(0.),lo=min(min(c[3],c[4]),min(c[7],c[8])),hi=max(max(c[3],c[4]),max(c[7],c[8]));float w=0.;
    vec2 o[12]=vec2[12](vec2(0.,-1.),vec2(1.,-1.),vec2(-1.,0.),vec2(0.),vec2(1.,0.),vec2(2.,0.),vec2(-1.,1.),vec2(0.,1.),vec2(1.),vec2(2.,1.),vec2(0.,2.),vec2(1.,2.));
    for(int i=0;i<12;i++){vec2 q=o[i]-r;q=vec2(dot(q,d),dot(q,vec2(-d.y,d.x)))*s;float x=min(dot(q,q),4.),m=.4*x-1.,n=.25*x-1.;float z=(1.5625*m*m-.5625)*n*n;a+=c[i]*z;w+=z;}
    a=clamp(a/w,lo,hi);vec3 mid=(c[3]+c[4]+c[7]+c[8])*.25;float room=min(lum(lo),1.-lum(hi));a=clamp(a+(a-mid)*uKeen*sqrt(clamp(room/max(lum(hi),.02),0.,1.)),0.,1.);
    a+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.98,78.23)))*43758.5)-.5)*uGrain;gl_FragColor=vec4(a,1.);}`,{t:{value:null},uIn:{value:new THREE.Vector2},uTime:G.uTime,uGrain:{value:.018},uKeen:{value:.38}});
  // The camera's work: corners and gaps darken, and what moves past smears along its way. Both read how far away every point is.
  const back=`uniform highp sampler2D d;uniform vec2 uNF,uTan;float far_(vec2 u){float z=textureLod(d,u,0.).r;return z>.999999?1e5:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}vec3 at_(vec2 u){float z=far_(u);return vec3((u*2.-1.)*uTan*z,-z);}`;
  this.D={d:{value:null},uNF:{value:new THREE.Vector2(.3,3600)},uTan:{value:new THREE.Vector2(1,1)}};
  this.shade=M(`${back}uniform vec2 p;vec2 mid(vec2 u){return(floor(u/p+.25)+.5)*p;}void main(){vec2 m=mid(vU);vec3 o=at_(m);if(-o.z>140.){gl_FragColor=vec4(1.);return;}
   vec3 a=at_(m+vec2(p.x,0.))-o,b=o-at_(m-vec2(p.x,0.)),e=at_(m+vec2(0.,p.y))-o,f=o-at_(m-vec2(0.,p.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));
   float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,s=0.,R=1.2,q=clamp(R/(-o.z*uTan.y*2.),.003,.16);
   for(int i=0;i<12;i++){float t=(float(i)+.5)/12.,w=g+float(i)*2.3999632;vec2 u=mid(m+vec2(cos(w)*uTan.y/uTan.x,sin(w))*q*sqrt(t));if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;vec3 v=at_(u)-o;float l=dot(v,v);s+=max(0.,dot(v,n)/sqrt(l+1e-4)-.12-.0009*-o.z)*smoothstep(R*R*2.2,R*R*.15,l);}
   gl_FragColor=vec4(vec3(mix(clamp(1.-s/12.*2.9,0.,1.),1.,smoothstep(70.,140.,-o.z))),1.);}`,{...this.D,p:{value:new THREE.Vector2}});
  this.lens=M(`${back}uniform sampler2D t,s;uniform vec2 p;uniform mat4 uWorld_,uWas;uniform vec3 uMove;uniform float uSmear,uShade,uHaze;uniform int uN,uC;uniform vec4 uCa[9],uCb[9];
   // Inside one of the cars? The first is the player's own: it moves with the camera, so it stays sharp.
   int who(vec3 w){for(int i=0;i<uC;i++){vec2 q=w.xz-uCa[i].xy;vec2 r=vec2(q.x*uCa[i].w+q.y*uCa[i].z,q.y*uCa[i].w-q.x*uCa[i].z);if(abs(r.x)<uCb[i].x&&abs(r.y)<uCb[i].y&&w.y>.09+(i==0?uMove.y:0.)&&w.y<3.4+(i==0?uMove.y:0.))return i;}return -1;}
   vec3 world(vec2 u){return(uWorld_*vec4(at_(u),1.)).xyz;}
   void main(){vec3 c=textureLod(t,vU,0.).rgb;float z=far_(vU);
    if(uSmear>0.){vec3 w=world(vU);int k=who(w);vec2 v=vec2(0.);
     if(k!=0){vec3 b=w+vec3(uMove.x,0.,uMove.z);if(k>0)b-=vec3(uCb[k].z,0.,uCb[k].w);vec4 o=uWas*vec4(b,1.);if(o.w>.05)v=(vU-(o.xy/o.w*.5+.5))*uSmear;}
     float l=length(v*vec2(uTan.x/uTan.y,1.));v*=min(1.,.055/max(l,1e-5));
     if(l>.0012){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5,n=1.;for(int i=0;i<uN;i++){vec2 u=vU+v*((float(i)+.5+j)/float(uN)-.5);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;float e=far_(u);if(e<z*.8&&who(world(u))>=0)continue;c+=min(textureLod(t,u,0.).rgb,vec3(12.));n+=1.;}c/=n;}}
    if(uShade>0.){float a=0.,n=0.;for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec2 u=vU+(vec2(x,y)-.5)*p;float k=exp(-abs(far_(u)-z)*3./max(1.,z*.06));a+=texture2D(s,u).r*k;n+=k;}a=n>.01?a/n:1.;c*=mix(1.,a,uShade*exp(-z*uHaze)*(1.-smoothstep(1.2,3.,max(c.r,max(c.g,c.b)))));}
    gl_FragColor=vec4(c,1.);}`,{...this.D,t:{value:null},s:{value:null},p:{value:new THREE.Vector2},uWorld_:{value:new THREE.Matrix4},uWas:{value:new THREE.Matrix4},uMove:{value:new THREE.Vector3},uSmear:{value:0},uShade:{value:0},uHaze:{value:0},uN:{value:9},uC:{value:0},uCa:{value:Array.from({length:9},()=>new THREE.Vector4)},uCb:{value:Array.from({length:9},()=>new THREE.Vector4)}});
  this.style='soft';this.scale=1;this.sup=1}
 rt(w,h,o={}){return new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o})}
 size(W,H,dpr){const S=STYLES[this.style],aa=Math.min(S.aa,this.smooth??4);let h=S.h?Math.min(S.h,H*dpr):H*dpr*this.scale,w=Math.round(h*W/H);h=Math.round(h);w=Math.max(16,w);h=Math.max(16,h);if(this.w===w&&this.h===h&&this.aa===aa)return false;for(const k of['A','B','C','S','F'])if(this[k]){this[k].depthTexture?.dispose();this[k].dispose();this[k]=null}(this.bl||[]).forEach(x=>x.dispose());(this.bu||[]).forEach(x=>x.dispose());this.w=w;this.h=h;this.aa=aa;
  this.A=this.rt(w,h,{samples:aa,depthBuffer:true,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,depthTexture:Object.assign(new THREE.DepthTexture(w,h),{type:THREE.UnsignedIntType})});this.B=this.rt(w,h,{samples:aa,depthBuffer:true});this.bl=[];this.bu=[];let a=w>>1,b=h>>1;for(let i=0;i<6;i++){this.bl.push(this.rt(Math.max(2,a),Math.max(2,b),{depthBuffer:false}));this.bu.push(this.rt(Math.max(2,a),Math.max(2,b),{depthBuffer:false}));a>>=1;b>>=1}
  const f=S.h?THREE.NearestFilter:THREE.LinearFilter;return true}
 pass(m,to){this.q.material=m;this.r.setRenderTarget(to);this.r.render(this.sc,this.cam)}
 blit(from,to){this.copy.uniforms.t.value=from.texture;this.pass(this.copy,to)}
 /** Runs the camera's work on what was just drawn into A, and gives the picture to go on with. o: { cam, was, move, smear, taps, shade, haze, cars }. */
 optics(o){
  if(!o.smear&&!o.shade)return this.A;const L=this.lens.uniforms,c=o.cam,q=this.D;this.C=this.C||this.rt(this.w,this.h,{depthBuffer:false});const ac=this.r.autoClear;this.r.autoClear=false;
  q.d.value=this.A.depthTexture;q.uNF.value.set(c.near,c.far);const y=Math.tan(c.fov*Math.PI/360);q.uTan.value.set(y*c.aspect,y);
  if(o.shade){const w=this.w>>1,h=this.h>>1;this.S=this.S||this.rt(w,h,{depthBuffer:false,type:THREE.UnsignedByteType});this.shade.uniforms.p.value.set(1/this.w,1/this.h);this.pass(this.shade,this.S);L.s.value=this.S.texture;L.p.value.set(1/w,1/h)}
  L.t.value=this.A.texture;L.uShade.value=o.shade?.85:0;L.uHaze.value=o.haze;L.uSmear.value=o.smear;L.uN.value=o.taps||1;L.uWorld_.value.copy(c.matrixWorld);L.uWas.value.copy(o.was);L.uMove.value.copy(o.move);L.uC.value=o.cars.length;
  o.cars.forEach((k,i)=>{L.uCa.value[i].set(k.x,k.z,k.sin,k.cos);L.uCb.value[i].set(k.wide,k.long,k.mx,k.mz)});this.pass(this.lens,this.C);this.r.autoClear=ac;return this.C}
 render(src,look,dt){const r=this.r,S=STYLES[this.style],U=this.U;const ac=r.autoClear;r.autoClear=false;const bl=this.bl;
  if(look.bloom>0){this.bright.uniforms.t.value=src.texture;this.bright.uniforms.p.value.set(.5/this.w,.5/this.h);this.pass(this.bright,bl[0]);for(let i=1;i<6;i++){this.down.uniforms.t.value=bl[i-1].texture;this.down.uniforms.p.value.set(1/bl[i-1].width,1/bl[i-1].height);this.pass(this.down,bl[i])}let last=bl[5];for(let i=4;i>=0;i--){this.up.uniforms.t.value=last.texture;this.up.uniforms.b.value=bl[i].texture;this.up.uniforms.p.value.set(1/last.width,1/last.height);this.pass(this.up,this.bu[i]);last=this.bu[i]}U.b.value=last.texture}
  U.t.value=src.texture;U.uBloom.value=look.bloom*.42;U.uRes.value.set(this.w,this.h);U.uGrade.value=look.grade;U.uSh.value.fromArray(look.sh);U.uHi.value.fromArray(look.hi);U.uSat.value=look.sat*(S.sat||1);U.uCon.value=look.con;U.uExp.value=look.exp;U.uAces.value=look.aces;U.uFade.value=look.fade;U.uSunS.value.copy(look.sun);U.uQ.value=S.q;U.uDi.value=S.dither;U.uScan.value=S.scan||0;U.uVig.value=.55;if(!this.up2){U.uGrain.value=.018;this.pass(this.fin,null)}else{this.F=this.F||this.rt(this.w,this.h,{depthBuffer:false,type:THREE.UnsignedByteType});U.uGrain.value=0;this.pass(this.fin,this.F);const C=this.crisp.uniforms;C.t.value=this.F.texture;C.uIn.value.set(this.w,this.h);C.uKeen.value=this.aa?.38:.12;this.pass(this.crisp,null)}r.autoClear=ac}
}
