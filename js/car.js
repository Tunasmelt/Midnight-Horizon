// The player's car: driving model, collisions, working cockpit, and every camera.
import * as THREE from 'three';import {G,ROAD,bend,clamp,lerp,damp,sstep,mod,slopeX,slopeY,curvature,prog,rng,BEND_GLSL} from './core.js';import {LIGHT} from './light.js';import {CLASSIC_CARS} from './classics.js';import {newDrive,stepDrive,setupFor,axleTurn,wheelTurn} from './drive.js';import {presetSetup} from './presets.js';import {between,follow} from './motion.js';import {Glass} from './glass.js';import {steered,blur,rubber,pressing} from './wheels.js';import {Marks} from './marks.js';import {CRUSH_VERT,CRUSH_FRAG,CAKE_FRAG,HOOD_VERT} from './crush.js';import {newHurt,shape,sprung,ownLimp,gone} from './city/wreck.js';
/** Paint and glass as the light mix says. A burnt car stays dull. */
const glossy=(m,burnt)=>{for(const q of m.paint){q.clearcoatRoughness=LIGHT.coatRough;q.clearcoat=burnt?.05:Math.max(.01,LIGHT.coat);q.roughness=burnt?.95:LIGHT.paintRough}};
export const CARS={
 sedan:{name:'Meridian 80',kind:'Midsize sedan, 1984',mass:1.3,paint:[.36,.33,.27],trim:[1.75,1.45,1.15],eng:[4,46,.5],style:'classic',eye:[0,.285,.50],dash:'#ffb35c'},
 wagon:{name:'Overland Estate',kind:'Family wagon, 1983',mass:1.5,paint:[.03,.14,.17],trim:[1.5,1.3,1.1],eng:[6,40,.55],style:'classic',eye:[0,.285,.50],dash:'#9fe08a'},
 muscle:{name:'Carrow 429',kind:'Big-block coupe, 1971',mass:1.6,paint:[.45,.05,.02],trim:[1.35,1.25,1.2],eng:[8,34,.95],style:'classic',eye:[0,.31,.50],dash:'#ffe2b0'},
 touring:{name:'Kaido GT',kind:'Touring sedan, 1986',mass:1.2,paint:[.42,.015,.02],trim:[1.4,1.4,1.55],eng:[4,56,.6],style:'digital',eye:[0,.285,.47],dash:'#59e3c2'},
 compact:{name:'Pico 95',kind:'City runabout, 1995',mass:1,paint:[.02,.22,.26],trim:[1.5,1.5,1.55],eng:[4,60,.42],style:'classic',eye:[0,.27,.46],dash:'#ff9a4a'},
 cab:{name:'Checker Nightline',kind:'Retired taxi, 1962',mass:1.7,paint:null,trim:[1.6,1.3,1.05],eng:[6,36,.6],style:'classic',eye:[0,.29,.52],dash:'#ffd27a'},
 hauler:{name:'Lowland Boxer',kind:'Cab-over delivery truck, 1990',mass:3.2,paint:[.62,.6,.56],trim:[1.5,1.45,1.35],eng:[4,28,1],style:'classic',eye:[0,.33,.55],dash:'#ffb35c'},
 concept:{name:'Halcyon One',kind:'Centre-seat concept',mass:1.2,paint:[.30,.012,.02],trim:[1,1,1],eng:[0,90,.4],style:'modern',eye:[0,.225,.44],dash:'#ff9d3c'},
 bantam:{name:'Bantam 67',kind:'Tiny town car, 1967',mass:.75,paint:[.62,.04,.03],trim:[1.5,1.4,1.3],eng:[4,62,.4],style:'classic',eye:[0,.27,.46],dash:'#ffd27a'},
 rally:{name:'Corso A89',kind:'Rally hatchback, 1989',mass:1.15,paint:[.46,.45,.41],trim:[1.4,1.4,1.45],eng:[4,58,.75],style:'digital',eye:[0,.285,.47],dash:'#ff7a4a'},
 drover:{name:'Drover 85',kind:'Farm pickup, 1985',mass:2,paint:[.05,.13,.22],trim:[1.5,1.35,1.15],eng:[8,32,.8],style:'classic',eye:[0,.30,.50],dash:'#ffc36a'},
 trail:{name:'Mesa Long 4x4',kind:'Expedition 4x4, 1988',mass:2.1,paint:[.40,.36,.24],trim:[1.45,1.4,1.25],eng:[6,34,.7],style:'classic',eye:[0,.30,.50],dash:'#9fe08a'},
 van:{name:'Harbour Van',kind:'Panel van, 1995',mass:2.3,paint:[.36,.37,.37],trim:[1.5,1.5,1.45],eng:[4,36,.8],style:'classic',eye:[0,.31,.52],dash:'#ffb35c'},
 rod:{name:'Ember 33',kind:'Hot rod, 1933',mass:1.1,paint:[.02,.03,.035],trim:[1.4,1.15,1],eng:[8,40,1],style:'classic',eye:[0,.27,.46],dash:'#ffe2b0'},
 medic:{name:'Night Medic',kind:'Ambulance, 1995',mass:2.6,paint:null,trim:[1.5,1.5,1.5],eng:[8,34,.75],style:'digital',eye:[0,.31,.52],dash:'#59e3c2'},
 patrol:{name:'Riverside Patrol',kind:'Police sedan, 1988',mass:1.7,paint:null,trim:[1.45,1.4,1.35],eng:[8,42,.8],style:'digital',eye:[0,.285,.50],dash:'#6fb4ff'},
 astral:{name:'Astral P95',kind:'Prototype supercar, 1995',mass:1.25,paint:[.60,.20,.01],trim:[1.2,1.2,1.25],eng:[12,70,.9],style:'digital',eye:[0,.27,.46],dash:'#ff9d3c'}};
/** Everything that can be driven: these and the classic cars. */
export const GARAGE={...CARS,...CLASSIC_CARS};
export const PAINTS=[['Factory',null],['Bone',[.7,.66,.56]],['Ink',[.012,.014,.02]],['Oxblood',[.28,.012,.016]],['Petrol',[.012,.13,.16]],['Marigold',[.72,.33,.02]],['Moss',[.07,.13,.05]],['Fog',[.32,.36,.4]],['Rose',[.55,.16,.2]],['Midnight',[.012,.025,.11]]];
const RINGS=24;
/** cars with a wide mirror of their own, close under the roof: the live one takes its place */
const LOOSE=new Set(['drover','rod','trail','astral']);
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

/** mirror glass measured on the models: |x| from, |x| to, y from, y to, z */
const SIDE={wagon:[.70,.915,.875,1.005,-.405],muscle:[.865,1.02,.88,1.005,-.255],cab:[.87,1.01,1.06,1.18,-.575],hauler:[1.185,1.385,1.455,1.835,-2.275],concept:[.40,.56,.83,.905,-.80]};
/** what is drawn part-way between two steps: on the car, and on its driving model */
const SEEN=['s','lat','yaw','v','a','steer','rpm','y','tip'],SEEN_D=['wheel','pitch','roll','heave','ay'];
export class Player{
 constructor(world,traffic){this.w=world;this.t=traffic;this.scene=new THREE.Scene;this.root=new THREE.Group;this.scene.add(this.root);this.body=new THREE.Group;this.root.add(this.body);this.chassis=new THREE.Group;this.root.add(this.chassis);this.models={};
  Object.assign(this,{dryT:99,s:0,lat:0,v:0,yaw:0,vx:0,steer:0,len:4.9,wid:1.8,odo:0,a:0,thr:0,brk:0,rpm:.2,gear:1,assist:true,cruise:true,ghost:false,steerHelp:1,curveHelp:.85,setups:{},hits:0,y:0,tip:0,free:false,contact:0,slip:0,trauma:0,vWorld:0,set:0});
  this.pitch=0;this.roll=0;this.heave=0;this.events=[];this.hurt=newHurt();this.hurtU={value:new THREE.Vector4(0,0,0,0)};this.cake={snow:0,dust:0};this.cakeU={value:new THREE.Vector2};this.liftU={value:0};this.lost=[];
  // light rig for the car only: sun with its own tight shadow map, passing street lamps, dash glow
  this.sun=new THREE.DirectionalLight(0xffffff,2);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);const c=this.sun.shadow.camera;c.left=c.bottom=-3.6;c.right=c.top=3.6;c.near=1;c.far=30;this.sun.shadow.bias=-.0008;this.sun.shadow.normalBias=.012;this.root.add(this.sun,this.sun.target);
  this.lamps=[0,1,2].map(()=>{const l=new THREE.PointLight(0xffffff,0,60,1.6);this.root.add(l);return l});this.dashL=new THREE.PointLight(0xffaa66,0,1.6,1.8);this.body.add(this.dashL);this.fill=new THREE.HemisphereLight(0xffffff,0x222222,.05);this.scene.add(this.fill);
  this.gc=this.canvas(1024,384);this.uc=this.canvas(768,576);
  this.glass=new Glass;this.marks=new Marks(world.scene);world.onRoute=()=>this.marks.clear();this.effects={blur:1,marks:1};this.wip={mode:4,tau:99,prev:99,sw:1.2,T:99,active:false};this.cab={temp:21,fan:2,ac:true,mode:'face',defog:false,fogged:0,frost:0,inT:18};this.unit='kmh';this.gauge='auto';this.lights='auto';this.hazard=false;this.blink=0;this.dome=false}
 canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return{c,x:c.getContext('2d'),t,w,h}}
 /** Bodywork that can fold. Everything on the outside of the car uses it; the cabin does not. */
 folds(mat,key,half,o={}){return bend(mat,'FLIPY',{...o,glass:key=='g',key:key+'x',noHook:true,uniforms:{...o.uniforms,uHood:{value:o.hood||new THREE.Vector4(0,0,0,0)},uLift:this.liftU,uHurt:this.hurtU,uCake:this.cakeU,uHalfC:{value:half}},
  vpars:CRUSH_VERT+HOOD_VERT+'uniform vec4 uHurt;uniform vec2 uHalfC;varying vec3 vCp;varying float vCk,vCs;',vmain:'vCp=position;vHood=0.;vCk=crushAt(position,uHurt,uHalfC);vCs=1.-step(-.0005,uHurt.x);if(vCk>.002)transformed=crushBy(transformed,vCk,uHalfC);if(uLift>.001){vHood=hoodAt(position,uHalfC);if(vHood>0.)transformed=hoodBy(transformed,min(uLift,1.)*.5*vHood);}',
  fpars:(o.fpars||'')+CRUSH_FRAG+CAKE_FRAG+'varying float vHood;uniform float uLift;uniform vec2 uCake,uHalfC;varying vec3 vCp;varying float vCk,vCs;',color:'if(uLift>1.5&&vHood>.6)discard;if(shedAt(vCp,vCk,uHalfC))discard;'+(o.color||'')+(key=='g'?'if(vCk>.3)diffuseColor.a*=1.-.8*smoothstep(.3,.55,vCk);':'if(vCk>.002||vCs>.5)diffuseColor.rgb=crushCol(diffuseColor.rgb,vCp,vCk,vCs);')+'float ck=0.;if(uCake.x+uCake.y>.01){vec2 q=cakeOn(vCp,uCake,uHalfC);ck=max(q.x,q.y*.6);diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.34,.22,.13),q.y),vec3(.78,.82,.88),q.x);'+(key=='g'?'diffuseColor.a=mix(diffuseColor.a,1.,ck);':'')+'}',rough:'roughnessFactor=mix(roughnessFactor,.92,ck);metalnessFactor*=1.-ck;',
  // A lamp mirrored in paint or glass shines, but it does not burn a hole in the picture.
  post:key=='paint'||key=='g'?'{float m=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(m>.9)outgoingLight*=(.9+(m-.9)/(1.+(m-.9)*1.4))/m;}':undefined,
  normal:'if(vCk>.002)normal=normalize(normal+crushBump(vCp,vCk));',emissive:'totalEmissiveRadiance*=(1.-.7*ck)*(1.-smoothstep(.4,.6,vCk))*(1.-vCs);'})}
 /** Shows the damage on the car, or a clean car. */
 dent(){const h=this.clean?newHurt():this.hurt;if(this.clean)this.cakeU.value.set(0,0);this.hurtU.value.set(...shape(h));this.open=this.clean?0:sprung(h);this.off=!this.clean&&gone(h).includes('bonnet');if(h.all==0)this.lost=[];this.wsU&&(this.wsU.uCrack.value=h.dead?1:clamp((Math.max(h.at[0],h.at[1])-.25)*1.35));if(this.m&&!!this.m.burnt!=h.dead){this.m.burnt=h.dead;for(const q of this.m.paint){q.clearcoat=h.dead?.05:Math.max(.01,LIGHT.coat);q.roughness=h.dead?.95:LIGHT.paintRough}}}
 /** The light mix on this car's paint and glass. */
 gloss(){for(const m of Object.values(this.models))glossy(m,!!m.burnt)}
 mend(){this.hurt=newHurt();this.dent()}
 async load(id){if(this.models[id])return this.models[id];prog.t++;const [g,meta]=await Promise.all([this.w.L.loadAsync(`assets/${id}.glb`),this.meta||(this.meta=fetch('assets/cars.json').then(r=>r.json()))]);prog.n++;prog.cb&&prog.cb(prog.n/prog.t);return this.models[id]=this.assemble(id,g.scene,meta[id])}
 assemble(id,sc,M){const C=GARAGE[id],grp=new THREE.Group;const mdl={id,M,C,grp,under:new THREE.Group,wheels:{},paint:[],tail:[],head:[],blink:[],glass:[],int:[],ext:[]};const ms=[],half=new THREE.Vector2(M.dim[0]/2,M.len/2);const W=M.windshield,nose=W&&W.lo[2]+M.len/2,hood=W&&nose>.95&&M.dim[1]<1.75?new THREE.Vector4(W.lo[2]+.06,W.lo[1]-.02,W.lo[1]-.26,M.dim[0]*.36):null;
  // Under the bonnet: a dark engine, out of sight until it opens.
  if(hood){const e=new THREE.Mesh(new THREE.BoxGeometry(M.dim[0]*.6,.26,nose*.5),bend(new THREE.MeshStandardMaterial({color:0x0b0b0c,roughness:.8,metalness:.4}),'FLIPY',{key:'engine',noHook:true}));e.position.set(0,W.lo[1]-.44,W.lo[2]-nose*.24);grp.add(e);mdl.engine=e}
  sc.traverse(o=>{if(o.isMesh)ms.push(o)});
  for(const m of ms){let n=m;while(n&&!(n.userData&&n.userData.name)&&!/¦/.test(n.name))n=n.parent;const name=(n&&(n.userData.name||n.name))||m.name,role=name.split('¦')[0];const src=m.material;let mat;m.updateWorldMatrix(true,false);
   const base=()=>new THREE.MeshStandardMaterial({map:src.map,normalMap:src.normalMap,color:src.color,roughness:src.roughnessMap?1:Math.max(.25,src.roughness),metalness:src.metalnessMap?.8:Math.min(.6,src.metalness),roughnessMap:src.roughnessMap,metalnessMap:src.metalnessMap,side:THREE.DoubleSide,emissive:src.emissive,emissiveMap:src.emissiveMap,emissiveIntensity:.6});
   if(role=='paint'){mat=new THREE.MeshPhysicalMaterial({map:src.map,color:0xffffff,roughness:LIGHT.paintRough,metalness:.2,clearcoat:Math.max(.01,LIGHT.coat),clearcoatRoughness:LIGHT.coatRough,side:THREE.DoubleSide});const k=this.meanLum(src.map);const U={uPt:{value:new THREE.Vector4(.5,.5,.5,1)},uMean:{value:k}};mat.userData.U=U;this.folds(mat,'paint',half,{hood,uniforms:U,fpars:'uniform vec4 uPt;uniform float uMean;',color:'{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 c=uPt.rgb*clamp(l/uMean,.35,1.7);diffuseColor.rgb=mix(diffuseColor.rgb,c,uPt.a);}'});mdl.paint.push(mat)}
   else if(role=='windshield'){mdl.ws=m;mat=null}
   else if(role=='glass'||role=='lens'){mat=new THREE.MeshPhysicalMaterial({color:0x11161a,roughness:.12,metalness:0,transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false});this.folds(mat,'g',half);mdl.glass.push(mat)}
   else if(/^wheel_/.test(role))mat=this.wheelMaterial(base());
   else{mat=base();if(role=='int'||role=='steer'){mat.color.setRGB(C.trim[0]*src.color.r,C.trim[1]*src.color.g,C.trim[2]*src.color.b);mat.roughness=Math.max(.75,mat.roughness)}
    if(role=='head'||role=='tail'||role=='blink'){mat.emissive.set(role=='head'?0xfff0d0:role=='tail'?0xff1408:0xff7a08);mat.emissiveMap=src.map;mat.emissiveIntensity=0;mdl[role].push(mat)}if(role=='int'||role=='steer')bend(mat,'FLIPY',{key:'cab',noHook:true,fill:2.2});else this.folds(mat,'c',half)}
   const mesh=new THREE.Mesh(m.geometry,mat||new THREE.MeshBasicMaterial);mesh.name=role;mesh.castShadow=role!='glass'&&role!='windshield'&&role!='lens';mesh.receiveShadow=mesh.castShadow;if(role=='windshield')mdl.wsMesh=mesh;
   if(/^wheel_/.test(role)){const k=role.slice(6);let w=mdl.wheels[k];if(!w){w=mdl.wheels[k]={g:new THREE.Group,sp:new THREE.Group};w.g.position.fromArray(M.wheels[k].c);w.r=M.wheels[k].r;w.g.add(w.sp);mdl.under.add(w.g)}w.sp.add(mesh)}
   else if(role=='steer'){if(!mdl.steer){mdl.steer=new THREE.Group;mdl.steer.position.fromArray(M.steer);mdl.tilt=new THREE.Group;const tl=Math.atan2(M.steerS[2]-.03,M.steerS[1]);mdl.tilt.rotation.x=-tl;mdl.spin=new THREE.Group;const un=new THREE.Group;un.rotation.x=tl;mdl.steer.add(mdl.tilt);mdl.tilt.add(mdl.spin);mdl.spin.add(un);mdl.un=un;grp.add(mdl.steer)}mdl.un.add(mesh)}
   else{grp.add(mesh);if(role=='int')mdl.int.push(mesh);else mdl.ext.push(mesh)}}
  this.squareWheels(mdl);if(id=='concept')this.fitTyres(mdl);this.runTogether(mdl);this.fitGlass(mdl);this.cockpit(mdl);
  // stand-in that drops the car's shadow onto the world
  mdl.shadow=new THREE.Group;const sm=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});for(const e of mdl.ext)if(e.castShadow){const q=new THREE.Mesh(e.geometry,sm);q.castShadow=true;q.frustumCulled=false;mdl.shadow.add(q)}
  {const L=M.len,W=Math.min(M.dim[0],2.3)*.82,y=(M.wheels.FL?M.wheels.FL.c[1]:.3)*(id=='hauler'?2:.95);const g=new THREE.BoxGeometry(W*.9,.03,(M.wheels.FL?M.wheels.RL.c[2]-M.wheels.FL.c[2]:L*.6)*.74);g.translate(0,y,0);const a=new THREE.Mesh(g,sm);a.castShadow=true;a.frustumCulled=false;mdl.shadow.add(a);const b=new THREE.Mesh(g,bend(new THREE.MeshStandardMaterial({color:0x060606,roughness:1}),'FLIPY',{key:'c',noHook:true}));b.castShadow=true;if(id!='concept')grp.add(b)}
  mdl.shadow.add(this.wheelShadow(mdl,sm));
  if(id=='concept')this.tailBar(mdl);
  this.recolor(mdl,null);return mdl}
 /** the concept has no visible rear lamps, so lay a light bar and a dark diffuser over its tail, shaped to the bodywork */
 tailBar(m){const bin=(y0,x0)=>{let z=0;for(const q of m.ext){if(q.name!='paint')continue;const P=q.geometry.getAttribute('position');for(let i=0;i<P.count;i++)if(P.getZ(i)>1.5&&Math.abs(P.getY(i)-y0)<.06&&Math.abs(Math.abs(P.getX(i))-x0)<.12)z=Math.max(z,P.getZ(i))}return z};
  const strip=(y0,y1,X,o,mat)=>{const N=24,p=[],I=[];for(let i=0;i<=N;i++){const x=lerp(-X,X,i/N);for(const y of[y0,y1])p.push(x,y,this.tz(bin,y,Math.abs(x))+o)}for(let i=0;i<N;i++){const a=i*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(I);g.computeVertexNormals();const q=new THREE.Mesh(g,bend(mat,'FLIPY',{key:'c',noHook:true}));q.receiveShadow=true;m.grp.add(q);return q};
  const blk=()=>new THREE.MeshStandardMaterial({color:0x08090b,roughness:.35,metalness:.2,side:THREE.DoubleSide});strip(.75,.835,1.02,.012,blk());strip(.24,.50,.98,.016,blk());
  const lm=new THREE.MeshStandardMaterial({color:0x5a0606,roughness:.25,emissive:0xff1408,emissiveIntensity:0,side:THREE.DoubleSide});m.tail.push(lm);strip(.775,.81,.98,.018,lm)}
 tz(bin,y,x){const a=Math.floor(x/.2)*.2,c=this._tz||(this._tz={});const f=(yy,xx)=>c[yy+'|'+xx.toFixed(1)]??(c[yy+'|'+xx.toFixed(1)]=bin(yy,xx));return lerp(f(y,a),f(y,a+.2),(x-a)/.2)}
 /** the concept's tyres came as part of the body, with a flat spot. Drop them and fit round ones that turn with the rims. */
 fitTyres(mdl){
  const spots=Object.values(mdl.M.wheels).map(w=>w.c);
  for(const q of mdl.ext.filter(q=>q.name=='misc')){
   const P=q.geometry.getAttribute('position');
   let near=0;
   for(let i=0;i<P.count;i++)if(spots.some(c=>Math.abs(P.getX(i)-c[0])<.32&&Math.hypot(P.getY(i)-c[1],P.getZ(i)-c[2])<.46))near++;
   if(near/P.count>.97){mdl.grp.remove(q);mdl.ext.splice(mdl.ext.indexOf(q),1)}
  }
  const rubber=bend(new THREE.MeshStandardMaterial({color:0x0b0b0c,roughness:.86}),'FLIPY',{key:'c',noHook:true});
  for(const k in mdl.wheels){
   const w=mdl.wheels[k],rim=w.r,r=mdl.M.wheels[k].c[1],half=k[0]=='F'?.125:.15;
   const side=[[rim*.97,half*.86],[rim*1.03,half*.98],[lerp(rim,r,.55),half*1.05],[r*.975,half*.95],[r*.997,half*.78],[r,half*.5],[r,half*.16],[r*.986,half*.13]];
   const profile=[...side,...side.slice().reverse().map(([a,x])=>[a,-x])].map(([a,x])=>new THREE.Vector2(a,x));
   const g=new THREE.LatheGeometry(profile,56);g.rotateZ(Math.PI/2);
   const q=new THREE.Mesh(g,rubber);q.material.side=THREE.DoubleSide;q.castShadow=q.receiveShadow=true;w.sp.add(q);w.r=r;
  }}
 /** A wheel's own colours when it stands, and the rings they run together into when it spins. */
 wheelMaterial(mat){const U={uRing:{value:Array.from({length:RINGS},()=>V(.05,.05,.05))},uBlur:{value:0},uTyre:{value:1}};mat.userData.U=U;
  return bend(mat,'FLIPY',{key:'wheel',noHook:true,uniforms:U,vpars:'varying vec3 vAt;',vmain:'vAt=position;',fpars:`varying vec3 vAt;uniform vec3 uRing[${RINGS}];uniform float uBlur,uTyre;`,color:`if(uBlur>0.){float q=clamp(length(vAt.yz)/uTyre*${RINGS}.-.5,0.,${RINGS-1}.);int i=int(q);diffuseColor.rgb=mix(diffuseColor.rgb,mix(uRing[i],uRing[min(i+1,${RINGS-1})],q-float(i)),uBlur);}`})||mat}
 /** Looks at each wheel from outside and averages its colour round every ring from hub to tread. */
 runTogether(mdl){
  const R=rng(11),lin=v=>Math.pow(v/255,2.2),read=t=>{if(!t?.image)return null;if(t.userData.seen)return t.userData.seen;try{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(t.image,0,0,256,256);return t.userData.seen=x.getImageData(0,0,256,256).data}catch(e){return null}};
  for(const k in mdl.wheels){
   const w=mdl.wheels[k],out=Math.sign(mdl.M.wheels[k].c[0]),SPOKES=40,seen=new Float32Array(RINGS*SPOKES).fill(-9),rgb=new Float32Array(RINGS*SPOKES*3);
   for(const q of w.sp.children){
    const g=q.geometry,P=g.getAttribute('position'),T=g.getAttribute('uv'),I=g.index,n=I?I.count:P.count,m=q.material,px=read(m.map),at=i=>I?I.getX(i):i;
    for(let i=0;i<n;i+=3){
     const v=[at(i),at(i+1),at(i+2)],Y=v.map(j=>P.getY(j)),Z=v.map(j=>P.getZ(j)),X=v.map(j=>P.getX(j)*out);
     const area=Math.abs((Y[1]-Y[0])*(Z[2]-Z[0])-(Y[2]-Y[0])*(Z[1]-Z[0]))/2;
     for(let t=Math.min(80,2+area/(w.r*w.r)*2600)|0;t>0;t--){
      let a=R(),b=R();if(a+b>1){a=1-a;b=1-b}const f=[1-a-b,a,b],mixed=A=>A[0]*f[0]+A[1]*f[1]+A[2]*f[2],y=mixed(Y),z=mixed(Z),x=mixed(X);
      const ring=Math.min(RINGS-1,Math.hypot(y,z)/w.r*RINGS|0),c=ring*SPOKES+Math.min(SPOKES-1,(Math.atan2(z,y)/Math.PI+1)/2*SPOKES|0);
      if(x<=seen[c])continue;seen[c]=x;
      let col=[1,1,1];if(px&&T){const wrap=u=>((u%1)+1)%1,o=((wrap(mixed(v.map(j=>T.getY(j))))*255|0)*256+(wrap(mixed(v.map(j=>T.getX(j))))*255|0))*4;col=[lin(px[o]),lin(px[o+1]),lin(px[o+2])]}
      rgb.set([col[0]*m.color.r,col[1]*m.color.g,col[2]*m.color.b],c*3)}}}
   const ring=[];for(let r=0;r<RINGS;r++){const s=V();let n=0;for(let c=r*SPOKES;c<(r+1)*SPOKES;c++)if(seen[c]>-9){s.x+=rgb[c*3];s.y+=rgb[c*3+1];s.z+=rgb[c*3+2];n++}ring.push(n?s.divideScalar(n):ring[r-1]||V(.05,.05,.05))}
   w.look=[];for(const q of w.sp.children){const U=q.material.userData.U;if(U){U.uRing.value=ring;U.uTyre.value=w.r;w.look.push(U)}}
   // Open spokes let you see through, so a thin disc closes the gaps once they run together.
   if(mdl.id=='concept'){let far=0,rim=0;for(const q of w.sp.children)if(q.geometry.type!='LatheGeometry'){q.geometry.computeBoundingBox();const B=q.geometry.boundingBox;far=Math.max(far,out>0?B.max.x:-B.min.x);rim=Math.max(rim,B.max.y)}
    const mat=this.wheelMaterial(new THREE.MeshStandardMaterial({roughness:.9,metalness:0,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide})),U=mat.userData.U;U.uRing.value=ring.map((c,i)=>(i<3?ring[4]:c).clone().multiplyScalar(.13).addScalar(.006));U.uTyre.value=w.r;U.uBlur.value=1;
    const g=new THREE.CircleGeometry(rim*.985,40);g.rotateY(Math.PI/2);g.translate(out*(far+.002),0,0);w.disc=new THREE.Mesh(g,mat);w.disc.visible=false;w.disc.renderOrder=2;w.g.add(w.disc)}
  }}
 /** Round stand-ins, so the tyres have a shadow where they stand. */
 wheelShadow(mdl,mat){const all=[];for(const k in mdl.wheels){const c=mdl.M.wheels[k].c,r=mdl.wheels[k].r,g=new THREE.CylinderGeometry(r*.98,r*.98,mdl.id=='hauler'&&k[0]=='R'?.44:.19,18).toNonIndexed();g.rotateZ(Math.PI/2);g.translate(...c);all.push(...g.getAttribute('position').array)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(all,3));const q=new THREE.Mesh(g,mat);q.castShadow=true;q.frustumCulled=false;return q}
 /** some front wheels were modelled already steered; square them up or they wobble as they roll. Calipers don't spin. */
 squareWheels(mdl){
  for(const k in mdl.wheels){
   const w=mdl.wheels[k],parts=[...w.sp.children],all=[];
   for(const q of parts){const P=q.geometry.getAttribute('position');for(let i=0;i<P.count;i++)all.push(P.getX(i),P.getY(i),P.getZ(i))}
   // The tyre's own outside decides how high the wheel sits, so none hovers or sinks.
   if(mdl.id!='concept'){let r=0;for(let i=0;i<all.length;i+=3)r=Math.max(r,Math.hypot(all[i+1],all[i+2]));w.r=r;w.g.position.y=r}
   const by=k[0]=='F'?axleTurn(all):0;
   for(const q of parts){
    if(Math.abs(by)>.005)q.geometry.rotateY(by);
    q.geometry.computeBoundingBox();
    const c=q.geometry.boundingBox.getCenter(new THREE.Vector3);
    if(Math.hypot(c.y,c.z)>w.r*.15)w.g.add(q);
   }
  }}
 meanLum(t){try{const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(t.image,0,0,32,32);const d=x.getImageData(0,0,32,32).data;const l=[];for(let i=0;i<d.length;i+=4)l.push(.3*d[i]+.59*d[i+1]+.11*d[i+2]);l.sort((a,b)=>a-b);return Math.max(.006,Math.pow(l[512]/255,2.2))}catch(e){return .5}}
 recolor(m,p){const c=p||m.C.paint;for(const q of m.paint)q.userData.U.uPt.value.set(...(c||[.5,.5,.5]),c?1:0)}
 /** fit z = a + b*y + c*x^2 to the windscreen so wipers and drops can live on its surface */
 fitGlass(m){const p=m.wsMesh.geometry.getAttribute('position');const W=m.M.windshield;const roofy=m.id=='concept';let S=[...Array(3)].map(()=>[0,0,0,0]);let hiY=W.hi[1],loY=W.lo[1];if(roofy){hiY=1.10}for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y>hiY)continue;const r=[1,y,x*x];for(let a=0;a<3;a++){for(let b=0;b<3;b++)S[a][b]+=r[a]*r[b];S[a][3]+=r[a]*z}}for(let i=0;i<3;i++){let q=i;for(let j=i;j<3;j++)if(Math.abs(S[j][i])>Math.abs(S[q][i]))q=j;[S[i],S[q]]=[S[q],S[i]];const d=S[i][i]||1e-6;for(let k=i;k<4;k++)S[i][k]/=d;for(let j=0;j<3;j++)if(j!=i){const f=S[j][i];for(let k=i;k<4;k++)S[j][k]-=f*S[i][k]}}
  const [a,b,c]=S.map(r=>r[3]);const sl=Math.hypot(1,b);m.gl={a,b,c,y0:loY,y1:hiY,sl,h:(hiY-loY)*sl,w:W.hi[0]-W.lo[0],at:(u,v,o=0)=>{const y=loY+v/sl;return V(u,y+o*Math.abs(b)/sl*.6,a+b*y+c*u*u-o)}};}
 cockpit(m){const {M,C,grp}=m,D=M.dash,st=M.steer,big=m.id=='hauler'?1.25:1,con=m.id=='concept';const ck=m.ck=new THREE.Group;grp.add(ck);const trim=bend(new THREE.MeshStandardMaterial({color:new THREE.Color(.035,.034,.036),roughness:.8}),'FLIPY',{key:'cab',noHook:true,fill:2.2}),alu=bend(new THREE.MeshStandardMaterial({color:0x8b8d8f,roughness:.35,metalness:.9}),'FLIPY',{key:'c',noHook:true});m.trim=trim;
  const box=(w,h,d,x,y,z,mt=trim,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d,2,2,2);const q=new THREE.Mesh(g,mt);q.position.set(x,y,z);q.rotation.x=rx;q.castShadow=q.receiveShadow=true;ck.add(q);return q};
  if(con){m.steer.scale.setScalar(.86);m.steer.position.y-=.022}const top=con?st[1]+.197:D.hi[1],face=con?st[2]-.16:Math.min(D.hi[2],st[2]-.125*big);
  // instrument binnacle
  const gw=.33*big,gh=.124*big,gx=st[0],gy=top-gh*.5-(con?-.02:.012),gz=face+.016,rx=-.2;const gm=new THREE.MeshBasicMaterial({map:this.gc.t,toneMapped:false});m.gMat=gm;bend(gm,'FLIPY',{key:'scr',noHook:true,uniforms:this.scrU||(this.scrU={uScr:{value:1}}),fpars:'uniform float uScr;',color:'diffuseColor.rgb*=uScr;'});
  const gp=new THREE.Mesh(new THREE.PlaneGeometry(gw,gh),gm);gp.position.set(gx,gy,gz);gp.rotation.x=rx;ck.add(gp);m.gp=gp;box(gw+.03,gh+.026,.03,gx,gy,gz-.018,trim,rx);box(gw+.05,.014,.10,gx,gy+gh*.5+.014,gz+.018,trim,-.08);box(.012,gh*.9,.07,gx-gw/2-.014,gy,gz+.012,trim,rx);box(.012,gh*.9,.07,gx+gw/2+.014,gy,gz+.012,trim,rx);
  // centre stack: radio, climate, wipers
  const uw=.205*big,uh=uw*.75,ux=con?.33:clamp(st[0]+.37*big,-.02,.1),uy=con?top-.13:top-uh*.5-.03,uz=(con?face+.10:face+.026);const um=new THREE.MeshBasicMaterial({map:this.uc.t,toneMapped:false});bend(um,'FLIPY',{key:'scr',noHook:true,uniforms:this.scrU,fpars:'uniform float uScr;',color:'diffuseColor.rgb*=uScr;'});const up=new THREE.Mesh(new THREE.PlaneGeometry(uw,uh),um);up.position.set(ux,uy,uz);up.rotation.set(-.16,-.22,0,'YXZ');ck.add(up);m.up=up;const ub=box(uw+.026,uh+.024,.05,ux,uy,uz-.028);ub.rotation.set(-.16,-.22,0,'YXZ');
  // mirrors: one live rear view shared by all three
  const mg=(w,h,off,sc)=>{const g=new THREE.PlaneGeometry(w,h);const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++){uv.setXY(i,off+(1-uv.getX(i))*sc,.5+(uv.getY(i)-.5)*Math.min(1,sc*1.35*(h/w)*3.2))}return g};this.mirM=this.mirM||bend(new THREE.MeshBasicMaterial({color:0xd8dde0,toneMapped:false}),'FLIPY',{key:'mir',noHook:true});
  if(!con)for(const q of m.int){const P=q.geometry.getAttribute('position'),I=q.geometry.index.array,L=m.gl,zt=M.windshield.hi[2],out=[];const wide=LOOSE.has(m.id),inb=i=>Math.abs(P.getX(i))<(wide?.21:.17)*big&&P.getY(i)<L.y1+(m.id=='cab'?.07:wide?(m.id=='trail'?.045:.024):-.012)&&P.getY(i)>L.y1-.21*big&&P.getZ(i)>zt-.16*big&&P.getZ(i)<zt+.34*big;for(let i=0;i<I.length;i+=3)if(!(inb(I[i])&&inb(I[i+1])&&inb(I[i+2])))out.push(I[i],I[i+1],I[i+2]);if(out.length<I.length)q.geometry.setIndex(out)}
  const gl=m.gl,mx=con?0:-.045*big,hw=con?.105:.225*big,hh=con?.026:.06*big,ey=st[1]+C.eye[1],ez=st[2]+C.eye[2];let mz=Math.min(M.windshield.hi[2]+.05*big,ez-.4),my=gl.y1-.082*big;if(con){mz=-.56;my=1.028}else for(let i=0;i<30&&(my-ey)/(ez-mz)>.25;i++){mz-=.02;my=Math.min(gl.y1-.082*big,(mz-.03-gl.a)/gl.b-hh/2-.02)}const face_=(q,x,y)=>{q.rotation.order='YXZ';q.rotation.y=Math.atan2(st[0]-x,.62)*.5;q.rotation.x=.08};
  if(!con||1){const h=box(hw+(con?.008:.018),hh+(con?.008:.018),.022,mx,my,mz-.013);face_(h,mx,my);const p=new THREE.Mesh(mg(hw,hh,0,1),this.mirM);p.position.set(mx,my,mz);face_(p,mx,my);p.position.z+=.002;ck.add(p);m.mir=p;box(.012,.05,.012,mx,my+.045,mz-.02);if(m.id=='cab')box(.56,.008,.17,-.05,gl.y1+.014,M.windshield.hi[2]+.05,trim,-.345)}
  const sd=(L,s)=>{const F=SIDE[m.id];const wS=F?{lo:[s<0?-F[1]:F[0],F[2],0],hi:[s<0?-F[0]:F[1],F[3],F[4]]}:M['side'+(s<0?'L':'R')]||this.findMirror(m,s)||{lo:[s*.9-.11,top-.09,st[2]-.36],hi:[s*.9+.11,top+.04,st[2]-.2]};const c=wS.lo.map((v,i)=>(v+wS.hi[i])/2),w=(wS.hi[0]-wS.lo[0])*(F?.92:.70),h=(wS.hi[1]-wS.lo[1])*(F?.9:.74);const fr=new THREE.Mesh(new THREE.BoxGeometry(w+.022,h+.02,.02),trim);fr.position.set(c[0]+s*.012,c[1],wS.hi[2]-.008);fr.rotation.y=-s*.16;grp.add(fr);const p=new THREE.Mesh(mg(w,h,s<0?.02:.55,.42),this.mirM);p.position.set(c[0]+s*.012,c[1],wS.hi[2]+.004);p.rotation.y=-s*.16;grp.add(p)};sd('L',-1);sd('R',1);
  // wipers built on the fitted glass
  m.wp=[0,1].map(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9*4*3),3));const I=[];for(let i=0;i<8;i++){const a=i*4;for(let k=0;k<4;k++){const b=(k+1)%4;I.push(a+k,a+4+k,a+b,a+b,a+4+k,a+4+b)}}g.setIndex(I);const q=new THREE.Mesh(g,bend(new THREE.MeshStandardMaterial({color:0x08090a,roughness:.6,side:THREE.DoubleSide}),'FLIPY',{key:'c',noHook:true}));q.frustumCulled=false;grp.add(q);return q});
  m.piv=[[-gl.w*.30,.012],[gl.w*.10,.012]];m.wl=Math.min(gl.h*.93,gl.w*.43);
  // the windscreen itself
  this.wsU=this.wsU||{uCrack:{value:0},uWorld:{value:null},uRs:{value:new THREE.Vector2(1,1)},uT:{value:0},uRainG:{value:0},uTau:{value:new THREE.Vector4(99,99,1.2,0)},uCond:{value:new THREE.Vector3(0,0,0)},uSpd:{value:0},uSkyC:{value:new THREE.Vector3},uTech1:{value:1},uTech2:{value:1},uMa:{value:new THREE.Vector4},uMb:{value:new THREE.Vector4},uSa:{value:new THREE.Vector4},uSb:{value:new THREE.Vector4},uSunV:{value:new THREE.Vector3(0,1,0)}};
  const U={...this.wsU,uGl:{value:new THREE.Vector4(gl.y0,gl.sl,gl.w,gl.h)},uPv:{value:new THREE.Vector4(...m.piv[0],...m.piv[1])},uWl:{value:m.wl}};
  m.wsIn=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,vertexShader:'varying vec3 vP,vN,vV;void main(){vP=position;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vV=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:WS_FRAG});
  m.wsOut=new THREE.MeshPhysicalMaterial({color:0x0c1014,roughness:.03,transparent:true,opacity:.58,depthWrite:false,side:THREE.DoubleSide});bend(m.wsOut,'FLIPY',{key:'g',noHook:true,glass:true});
  // exhaust, hot-spots for clicking
  m.eye=V(st[0]+C.eye[0],st[1]+C.eye[1],st[2]+C.eye[2]);if(m.eye.y>gl.y1-.02)m.eye.y=gl.y1-.02}
 findMirror(m,s){const X=m.M.dim[0]/2-.17,lo=[9,9,9],hi=[-9,-9,-9];let n=0;for(const q of m.ext){const P=q.geometry.getAttribute('position');for(let i=0;i<P.count;i++){const x=P.getX(i)*s,y=P.getY(i),z=P.getZ(i);if(x>X&&y>m.gl.y0-.1&&y<m.gl.y1&&z>-1.3&&z<.25){n++;const v=[P.getX(i),y,z];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k])}}}}return n>6&&hi[2]-lo[2]<.5?{lo,hi}:null}
 async use(id,paint=null){const m=await this.load(id);this.marks.lift();if(this.m){this.body.remove(this.m.grp);this.chassis.remove(this.m.under);this.w.scene.remove(this.m.shadow)}this.m=m;if(this.id!=id)this.hurt=newHurt();this.id=id;this.body.add(m.grp);this.chassis.add(m.under);this.w.scene.add(m.shadow);this.C=m.C;this.d=newDrive(id,this.v||0);this.was=null;this.useSetup();this.len=m.M.len;this.wid=m.M.dim[0]>2.1&&id!='hauler'?2:m.M.dim[0]*.94;this.recolor(m,paint);this.paintC=paint;this.uDirty=true;this.dirty=3;this.setView(this.view||'cockpit');this.dent();return m}
 setView(v){this.view=v;this.uDirty=true;this.t0=1;const m=this.m;if(!m)return;const inside=v=='cockpit';m.wsMesh.material=inside?m.wsIn:m.wsOut;m.wsMesh.renderOrder=inside?-5:3;for(const g of m.glass){g.opacity=inside?.13:.5}m.ck.visible=true;m.grp.visible=true}
 place(s,lane,v=24){this.s=s;this.lat=ROAD.laneX(clamp(lane,0,ROAD.n-1));this.v=v;this.set=v;this.yaw=this.vx=this.steer=0;this.a=0;this.d=newDrive(this.id||'sedan',v);this.was=null}
 /** Remember where everything was before a step, draw between then and now, then put the real numbers back. */
 remember(){const w=this.was||(this.was={});for(const k of SEEN)w[k]=this[k];for(const k of SEEN_D)w['d_'+k]=this.d[k]}
 show(part){
  if(this.real||!this.was)return;
  const w=this.was,R=this.real={},moved=Math.abs(this.s-w.s)>5||Math.abs(this.lat-w.lat)>3;
  if(moved)part=1;
  for(const k of SEEN){R[k]=this[k];this[k]=between(w[k],this[k],part)}
  for(const k of SEEN_D){R['d_'+k]=this.d[k];this.d[k]=between(w['d_'+k],this.d[k],part)}
 }
 hide(){const R=this.real;if(!R)return;this.real=null;for(const k of SEEN)this[k]=R[k];for(const k of SEEN_D)this.d[k]=R['d_'+k]}
 useSetup(){this.setup=presetSetup(setupFor(this.id,this.setups),this.preset)}
 emit(type,o){this.events.push({type,...o})}
 /** one fixed step */
 step(dt,inp,grip,route){
  const C=this.C,d=this.d;
  // The game and its tests move the car directly, so the model starts each step from the car's own numbers.
  Object.assign(d,{car:this.id,s:this.s,lat:this.lat,v:this.v,yaw:this.yaw,held:this.set});
  const lane=clamp(Math.round((this.lat-ROAD.laneX(0))/ROAD.lane),0,ROAD.n-1);
  let aim=inp.aim;
  if(aim===undefined&&this.assist&&this.v>6&&!inp.hand)aim=clamp((ROAD.laneX(lane)-this.lat)*.9/Math.max(this.v,8),-.07,.07);
  // Lane assist follows the road by itself; otherwise curve help decides how much the road turns the car for you.
  const free=aim!==undefined&&Math.abs(inp.steer)<.04;
  const bad=this.hurt.all>0?ownLimp(this.hurt):null;if(bad&&this.v>3&&aim===undefined)inp={...inp,steer:clamp(inp.steer+bad.pull,-1,1)};
  stepDrive(d,{...inp,aim},{grip,curve:curvature(this.s),slope:slopeY(this.s),cruise:this.cruise,side:this.wind||0},bad?{...this.setup,power:this.setup.power*bad.power,top:this.setup.top*bad.top}:this.setup,{steerHelp:this.steerHelp,curveHelp:free?1:this.curveHelp},dt);
  Object.assign(this,{s:d.s,lat:d.lat,v:d.v,yaw:d.yaw,set:d.held,steer:d.steer,thr:d.thr,brk:d.brk,gear:d.gear,rpm:d.rpm});
  this.a=damp(this.a,d.ax,9,dt);
  this.slip=damp(this.slip,Math.max(0,d.slip-4)*.12+(inp.hand&&this.v>9?1:0)+(d.brk>.8&&this.v>12?(1.05-grip)*2:0),8,dt);
  const vx=d.v*Math.sin(d.yaw)+d.vy*Math.cos(d.yaw)+this.vx;this.lat+=this.vx*dt;this.vx*=Math.exp(-dt*3.2);this.odo+=Math.abs(d.v)*dt;
  this.contact=Math.max(0,this.contact-dt*4);
  // cars first, barriers last, so nothing is ever pushed through a wall
  if(!this.ghost&&this.t.on)for(let k=0;k<2;k++)for(const c of this.t.cars){if(c.dir<0)continue;const ds=c.s-this.s,dx=c.x-this.lat;const ps=(this.len+c.T.ln)/2*.985-Math.abs(ds),px=(this.wid+c.T.wd)/2-Math.abs(dx);if(ps<=0||px<=0)continue;const mA=C.mass,mB=c.T.id=='t_bus'?6:c.T.id=='t_hauler'?3.2:1.4,tot=mA+mB;
    if(px<ps*.9){const n=Math.sign(dx)||1;this.lat-=n*px*(mB/tot);c.x+=n*px*(mA/tot);const rv=(vx-(c.vx||0))*n;if(rv>0){const j=rv*1.15;this.vx-=n*j*(mB/tot);c.vx=(c.vx||0)+n*j*(mA/tot);c.hit=Math.max(c.hit,.7);c.spin=(c.spin||0)+n*j*.012;c.blink=0;c.next=null;c.bt=0;this.yaw*=.6;d.rate*=.3;if(k==0&&this.contact<.1)this.emit('car',{f:clamp(rv/4+.15),side:n,into:rv,q:c,part:mB/tot,on:{side:n,along:clamp(ds/(this.len/2),-1,1)},theirs:{side:-n,along:clamp(-ds/(c.T.ln/2),-1,1)}});this.contact=1}else if(k==0&&this.contact<.05){this.contact=1}}
    else{const n=Math.sign(ds)||1;this.s-=n*ps*(mB/tot);c.s+=n*ps*(mA/tot);const rv=(this.v-c.v)*n;if(rv>0){const e=1.18,j=rv*e;this.v-=n*j*(mB/tot);c.v=Math.max(0,c.v+n*j*(mA/tot));this.set=Math.max(0,Math.min(this.set,this.v));c.hit=.9;c.spin=(c.spin||0)+(dx>0?1:-1)*rv*.008;c.vx=(c.vx||0)+(dx>0?1:-1)*rv*.05;c.hazard=rv>5||c.hazard;if(k==0)this.emit('car',{f:clamp(rv/14+.1),side:0,into:rv,q:c,part:mB/tot,on:{side:clamp(dx/(this.wid/2),-1,1),along:n},theirs:{side:clamp(-dx/(c.T.wd/2),-1,1),along:-n}});this.contact=1}}}
  const lo=ROAD.med+.05+this.wid/2+Math.abs(Math.sin(this.yaw))*this.len*.32,hi=ROAD.half+.05-this.wid/2-Math.abs(Math.sin(this.yaw))*this.len*.32;
  if(!this.ghost||1){const L=this.lat<lo?-1:this.lat>hi?1:0;if(L){const vn=vx*L;this.lat=L<0?lo:hi;if(vn>0){const f=clamp(vn/7);if(vn>.5)this.emit('wall',{f,side:L,into:vn,on:{side:L,along:.7}});this.vx=-L*vn*.32;this.yaw*=-.22;d.rate=0;d.vy=0;this.v*=1-clamp(vn*.022,0,.3);this.set=Math.min(this.set,Math.max(this.v,0))}this.v-=Math.sign(this.v)*Math.min(Math.abs(this.v),2.1*dt);this.contact=1;this.scrape=L}else this.scrape=0}
  this.vWorld=this.v}
 visual(dt,time,st){const m=this.m,C=this.C;if(!m)return;this.liftU.value=this.off?2:(this.open||0)*(1+.1*Math.sin(time*8.3)*clamp(Math.abs(this.v)/18));const hd=Math.atan(slopeX(this.s)),pt=Math.atan(slopeY(this.s))+this.tip;this.root.position.set(this.lat,ROAD.top+this.y,0);this.root.rotation.set(0,0,0);this.body.rotation.order='YXZ';this.head=-hd-this.yaw;
  // The body rides on its springs in js/drive.js. A stationary engine shivers a little.
  const sp=Math.abs(this.v),D=this.d;this.pitch=D.pitch;this.roll=D.roll;this.heave=D.heave+Math.sin(time*31)*.0004*(sp<1?1:0);
  this.body.position.set(0,this.heave,0);this.body.rotation.set(pt+this.pitch,this.head,this.roll);this.chassis.rotation.order='YXZ';this.chassis.rotation.set(pt,this.head,0);
  m.shadow.position.set(this.lat,ROAD.top+this.y,0);m.shadow.rotation.order='YXZ';m.shadow.rotation.set(pt,this.head,0);
  // wheels stand on the road, not on the body, so they stay upright while the body leans
  const W=m.M.wheels,turned=steered(D.wheel,W.RR.c[2]-W.FR.c[2],W.FR.c[0]-W.FL.c[0]),tracks={},snow=st.inTun?0:st.snow||0,wet=st.inTun?0:st.wet||0;
  // On the road's own straight map only the yaw counts: the bend of the road is added when it is drawn.
  const co=Math.cos(this.yaw),si=-Math.sin(this.yaw);
  for(const k in m.wheels){const w=m.wheels[k],front=k[0]=='F',tread=front?D.treadF:D.treadR;
   w.turn=((w.turn||0)-wheelTurn(tread,w.r,dt))%(Math.PI*2);w.g.rotation.y=front?-turned[k[1]]:0;w.g.rotation.z=this.hurt.dead?({FL:.22,RR:-.13}[k]||0):0;w.sp.rotation.x=w.turn;
   const run=this.effects.blur?blur(tread,w.r):0;for(const U of w.look)U.uBlur.value=run;if(w.disc){w.disc.visible=run>.02;w.disc.material.opacity=run*.93}
   const [x,,z]=W[k].c,press=this.effects.marks&&!(this.free&&st.air)?rubber({v:this.v,tread,slip:front?0:D.slip,snow,wet}):0,a=w.mark=dt>0?pressing(w.mark||0,press,dt):w.mark||0;
   const t=tracks[k]={x:this.lat+x*co+z*si,s:this.s-(z*co-x*si),a,w:m.id=='hauler'&&!front?.42:.17,y:this.y};
   // Loose snow flies off every wheel.
   if(dt>0&&snow>.3&&Math.abs(this.v)>4&&!st.air&&this.t.puffs.length<230&&Math.random()<dt*snow*Math.min(34,8+Math.abs(this.v)*1.1)){const out=Math.sign(x);this.t.puffs.push({s:t.s,x:t.x,y:.1+(this.y||0),v:this.v*(.35+Math.random()*.3)*co,u:-this.v*.4*si+out*co*(.6+Math.random()*2),t:0,k:.05+Math.random()*.09,a:.95,chip:1.4+Math.random()*(1.4+Math.abs(this.v)*.07)})}
   if(dt>0&&a>.3&&snow<.05&&wet<.4&&this.t.puffs.length<140&&Math.random()<dt*a*24)this.t.puffs.push({s:t.s,x:t.x+(Math.random()-.5)*.2,y:.12,v:this.v*.3,t:0,k:.5,a:.3*a})}
  if(!this.effects.marks){if(this.marks.until)this.marks.clear()}else if(dt>0)this.marks.update(dt,this.s,tracks,snow,st.snowF||0);
  if(m.spin)m.spin.rotation.z=damp(m.spin.rotation.z,-this.steer*(m.id=='concept'?1.3:2.1)-curvature(this.s)*sp*3.2,9,dt);
  // lamps
  const auto=G.uNight.value>.17||G.uFog.value.x>.0014||st.inTun;this.lit=this.lights=='on'||(this.lights=='auto'&&auto);const lit=this.lit?1:0;this.hands=follow(this.handsF||(this.handsF={at:0,speed:0}),this.steer,.22,dt);G.uHead.value.set(this.lat,lit*1.5*(this.hurt.dead?0:1-.6*clamp((this.hurt.at[0]+this.hurt.at[1])*.9-.3)),(this.free?this.yaw:Math.sin(this.yaw))-this.hands*.03);for(const q of m.head)q.emissiveIntensity=lit*7;const br=this.brk>.06&&this.v>-.2||st.hand;for(const q of m.tail)q.emissiveIntensity=lit*1.4+(br?6:0);const bl=(this.blink||this.hazard)&&Math.sin(time*9)>0;for(const q of m.blink)q.emissiveIntensity=bl?4:.0;this.braking=br;this.blOn=bl;
  // passing light: the three nearest lamps are real lights, so shadows sweep across the cabin
  const gap=G.uLampGap.value,near=Math.round(this.s/gap);const lc=G.uLampCol.value,on=G.uLampOn.value*(st.inTun?0:1);if(st.inTun){this.lamps.forEach((l,i)=>{const row=(Math.round(this.s/12)+i-1)*12;l.position.set((i-1)*.0+(ROAD.half*.5-this.lat)*.55,7.5,-(row-this.s));l.color.setRGB(1,.74,.44);l.intensity=26})}else if(this.free)this.lamps.forEach((l,i)=>{const k=this.lamp3?.[i];l.intensity=k?on*70*LIGHT.lamps:0;if(k){l.position.set(k.x-this.lat,6.2-this.y,-(k.s-this.s));l.color.setRGB(lc.x,lc.y,lc.z)}});else this.lamps.forEach((l,i)=>{const sx=this.lat<ROAD.half*.45?2.3:ROAD.half-2.5;l.position.set(sx-this.lat,9.6,-((near+i-1)*gap-this.s));l.color.setRGB(lc.x,lc.y,lc.z);l.intensity=on*LIGHT.lamps*150*(st.nearTun?0:1)});
  const S=st.sky.sun;this.sun.color.copy(S.color);this.sun.intensity=st.inTun?0:S.intensity;const d=G.uSunDir.value;this.sun.position.set(d.x*14,d.y*14+1,d.z*14);this.sun.target.position.set(0,.7,0);
  this.dashL.position.set(m.M.steer[0],m.M.steer[1]+.12,m.M.steer[2]+.12);this.dashL.color.set(C.dash);const dk=clamp(G.uNight.value*1.3+(st.inTun?.6:0));this.dashL.intensity=(this.dome?.55:0)+dk*.13;if(this.dome){this.dashL.color.set(0xffe0b0);this.dashL.position.set(0,m.gl.y1-.05,m.M.steer[2]+.5)}
  this.fill.intensity=st.inTun?.16:.13+.6*(1-G.uNight.value);this.scrU.uScr.value=lerp(.62,1.15,dk);
  // cabin air: glass mists up in the wet or cold unless the climate control deals with it
  const cb=this.cab,out=st.wet>.3?12:st.snow>.2?-4:23;cb.inT=damp(cb.inT,cb.fan?cb.temp:out+4,.035*(1+cb.fan),dt);const tend=clamp((st.wet*.55+st.snow*.8)-(cb.ac?.55:0)-cb.fan*.11-(cb.defog?1.2:0));cb.fogged=damp(cb.fogged,tend*.8,cb.defog?.5:.09,dt);cb.frost=damp(cb.frost,st.snow>.3&&cb.inT<9?.7:0,.08,dt);
  this.wipe(dt,st);this.t0=(this.t0||0)+dt;this.t1=(this.t1||0)+dt;if(this.t0>=1/(this.gaugeRate||60)-.002){this.t0=0;if(this.view=='cockpit'||!this.gaugeDrawn)this.drawGauges(st);this.gaugeDrawn=true}if(this.uDirty||this.t1>1/8){this.t1=0;if(this.view=='cockpit'||this.uDirty)this.drawUnit(st);this.uDirty=false}}
 wipe(dt,st){const w=this.wip,m=this.m,modes=[0,[1.25,4.2],[1.3,1.3],[.78,.78]];let mode=w.mode==4?(st.rain>.75?3:st.rain>.32?2:st.rain>.04||st.snowF>.3?1:0):w.mode;w.eff=mode;w.tau+=dt;const cfg=modes[mode];if(w.active&&w.tau>=w.sw)w.active=false;if(cfg&&!w.active&&w.tau>=cfg[1]){w.prev=Math.min(w.tau,60);w.tau=0;w.sw=cfg[0];w.active=true;this.emit('wiper',{})}
  const k=w.active?.5-.5*Math.cos(Math.PI*2*w.tau/w.sw):0;const gl=m.gl;const P=[];m.wp.forEach((q,i)=>{const [px,py]=m.piv[i];const th=lerp(-.1,1.72,k);const dx=Math.cos(th),dy=Math.sin(th);const a=q.geometry.getAttribute('position').array;let o=0;for(let j=0;j<9;j++){const r=m.wl*j/8,u=px+dx*r,v=py+dy*r,w2=j<3?.004:.0075;const nx=-dy,ny=dx;for(const [e,f] of [[-1,.010],[1,.010],[1,.022],[-1,.022]]){const p=gl.at(u+nx*e*w2,v+ny*e*w2,this.view=='cockpit'?-f*.8:f);a[o++]=p.x;a[o++]=p.y;a[o++]=p.z}}q.geometry.getAttribute('position').needsUpdate=true;q.geometry.computeVertexNormals()});
  const U=this.wsU;U.uT.value=(U.uT.value+dt)%3600;U.uTau.value.set(w.tau,w.prev,w.sw,w.active?1:0);U.uRainG.value=st.inTun?0:Math.max(st.rain,st.snowF*.55);this.dryT=Math.max(st.rain,st.snowF)<.03?this.dryT+dt:0;U.uCond.value.set(this.cab.fogged,this.cab.frost,this.dryT);U.uSpd.value=this.v;
  const G_=this.glass;G_.step(dt,{rain:st.inTun?0:st.rain,wipers:w.active,defog:this.cab.defog&&this.cab.fan>0});const a=G_.all,b=G_.swept;U.uMa.value.set(a.dust,a.salt,a.grime,a.pollen);U.uMb.value.set(a.bugs,a.mist,a.frost,a.snow);U.uSa.value.set(b.dust,b.salt,b.grime,b.pollen);U.uSb.value.set(b.bugs,b.mist,b.frost,b.snow);this.glassOutside(m,a)}
 /** From outside, dirty glass is paler and duller. Without marks it is showroom clean. */
 glassOutside(m,a){const o=m.wsOut;if(!o)return;const on=a&&this.wsU.uTech2.value,d=on?a.dust*.5+a.salt*.12+a.pollen*.12:0,w=on?a.frost*.35+a.snow*.35:0;o.color.setRGB(.004+d*.30+w*.5,.005+d*.19+w*.55,.007+d*.10+w*.62);o.roughness=.03+Math.min(.5,(d+w)*.7+(on?a.grime*.08:0));o.opacity=.58+Math.min(.3,(d+w)*.45)}
 speedText(){const k=this.unit=='mph'?2.23694:3.6;return Math.round(Math.abs(this.v)*k)}
 gaugeStyle(){return this.gauge=='auto'?this.C.style:this.gauge}
 dialFace(x,F,col,A,cx,cy,r,lo,hi,_,step,lab,red){
  const g=x.createRadialGradient(cx,cy,r*.2,cx,cy,r);g.addColorStop(0,'#15171a');g.addColorStop(1,'#0a0b0d');x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.lineWidth=5;x.strokeStyle='#7b7f84';x.stroke();
  if(red){x.strokeStyle='#d8341f';x.lineWidth=9;x.beginPath();x.arc(cx,cy,r*.9,A(red,lo,hi),Math.PI*2.22);x.stroke()}
  for(let v=lo;v<=hi;v+=step/2){const a=A(v,lo,hi),big=Math.abs(v/step-Math.round(v/step))<.01;x.strokeStyle=col;x.lineWidth=big?5:2.5;x.beginPath();x.moveTo(cx+Math.cos(a)*r*(big?.80:.86),cy+Math.sin(a)*r*(big?.80:.86));x.lineTo(cx+Math.cos(a)*r*.93,cy+Math.sin(a)*r*.93);x.stroke();if(big){x.fillStyle=col;x.font=`600 ${r*(v>99?.135:.17)}px `+F;x.textAlign='center';x.fillText(Math.round(v),cx+Math.cos(a)*r*.62,cy+Math.sin(a)*r*.62)}}
  x.textAlign='center';x.fillStyle='rgba(255,255,255,.55)';x.font=`500 ${r*.13}px `+F;x.fillText(lab,cx,cy+r*.36)}
 drawGauges(st){const {x,w,h,t}=this.gc,col=this.C.dash,style=this.gaugeStyle();const sp=this.speedText(),mx=this.unit=='mph'?140:220;x.setTransform(1,0,0,1,0,0);x.textBaseline='middle';
  const F='"Segoe UI","Helvetica Neue",Arial,sans-serif';const tell=(X,Y,on,c,s)=>{x.fillStyle=on?c:'rgba(255,255,255,.07)';x.font='700 26px '+F;x.textAlign='center';x.fillText(s,X,Y)};
  if(style=='classic'){
   const real=Math.abs(this.v)*(this.unit=='mph'?2.23694:3.6);
   const dials=[[270,196,176,0,mx,real,20,this.unit=='mph'?'MPH':'km/h'],[754,196,176,0,7,this.rpm*7.2,1,'x1000 r/min',5.8],[512,122,78,0,1,.72,.5,'FUEL'],[512,292,78,0,1,.48+.03*Math.sin(this.s*.001),.5,'TEMP']];
   const A=(v,lo,hi)=>lerp(Math.PI*.78,Math.PI*2.22,clamp((v-lo)/(hi-lo),0,1.03));
   // the faces never change, so they are painted once and only the needles are redrawn
   const key=col+this.unit;if(this.faceKey!=key){this.faceKey=key;const f=this.faceC||(this.faceC=document.createElement('canvas'));f.width=w;f.height=h;const q=f.getContext('2d');q.textBaseline='middle';q.fillStyle='#07080a';q.fillRect(0,0,w,h);for(const D of dials)this.dialFace(q,F,col,A,...D);q.fillStyle='#050607';q.fillRect(206,306,128,34)}
   x.drawImage(this.faceC,0,0);
   for(const [cx,cy,r,lo,hi,val] of dials){const a=A(val,lo,hi);x.strokeStyle='#ff4a22';x.lineWidth=8;x.lineCap='round';x.beginPath();x.moveTo(cx-Math.cos(a)*r*.16,cy-Math.sin(a)*r*.16);x.lineTo(cx+Math.cos(a)*r*.84,cy+Math.sin(a)*r*.84);x.stroke();x.fillStyle='#1c1e22';x.beginPath();x.arc(cx,cy,r*.13,0,7);x.fill()}
   x.fillStyle='#dfe3e6';x.font='600 26px ui-monospace,Consolas,monospace';x.textAlign='center';x.fillText(String(Math.floor(48211+this.odo/1000)).padStart(6,'0'),270,324)}
  else if(style=='digital'){x.fillStyle='#030606';x.fillRect(0,0,w,h);x.fillStyle=col;x.textAlign='right';x.font='700 italic 230px ui-monospace,Consolas,monospace';x.globalAlpha=.07;x.fillText('888',520,190);x.globalAlpha=1;x.fillText(sp,520,190);x.font='700 34px '+F;x.textAlign='left';x.fillText(this.unit=='mph'?'MPH':'km/h',540,260);const n=26;for(let i=0;i<n;i++){const on=i/n<this.rpm;x.fillStyle=on?(i>20?'#ff4530':col):'rgba(120,200,190,.10)';const hh=20+i*3.4;x.fillRect(560+i*17,150-hh,12,hh)}x.fillStyle=col;x.font='600 28px '+F;x.fillText('G'+(this.v<-.2?'R':this.gear),560,190);x.fillText(this.cab.inT.toFixed(0)+'°C',640,190);x.fillText('TRIP '+(this.odo/1000).toFixed(1),760,190);x.fillStyle='rgba(120,200,190,.15)';x.fillRect(700,250,250,16);x.fillStyle=col;x.fillRect(700,250,180,16);x.fillText('F',960,258)}
  else{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0a0c12');g.addColorStop(1,'#040508');x.fillStyle=g;x.fillRect(0,0,w,h);x.strokeStyle='rgba(255,255,255,.10)';x.lineWidth=16;x.beginPath();x.arc(512,300,230,Math.PI*1.03,Math.PI*1.97);x.stroke();x.strokeStyle=col;x.beginPath();x.arc(512,300,230,Math.PI*1.03,Math.PI*(1.03+.94*clamp(sp/mx)));x.stroke();x.fillStyle='#f6f3ee';x.textAlign='center';x.font='300 170px '+F;x.fillText(sp,512,225);x.font='400 32px '+F;x.fillStyle='rgba(255,255,255,.6)';x.fillText(this.unit=='mph'?'mph':'km/h',512,330);x.textAlign='left';x.font='400 30px '+F;x.fillText(st.place||'',40,60,280);x.textAlign='right';x.fillText((this.odo/1000).toFixed(1)+' km',984,60);x.fillText(st.clock||'',984,330);x.textAlign='left';x.fillText(this.cab.inT.toFixed(0)+'° inside',40,330)}
  const L=this.blOn&&(this.blink<0||this.hazard),R=this.blOn&&(this.blink>0||this.hazard);tell(400,28,L,'#46ff6e','◀');tell(624,28,R,'#46ff6e','▶');tell(462,28,this.lit,'#5db4ff','●');tell(562,28,this.cruise&&this.v>5,'#46ff6e','SET');t.needsUpdate=true}
 drawUnit(st){const {x,w,h,t}=this.uc,c=this.C.dash,F='"Segoe UI",Arial,sans-serif';const rad=st.radio||{};x.fillStyle='#08090b';x.fillRect(0,0,w,h);x.textBaseline='middle';const Z=this.zones=[];const btn=(X,Y,W,H,s,on,id)=>{x.fillStyle=on?c:'#1a1c20';x.fillRect(X,Y,W,H);x.strokeStyle='#2c2f35';x.lineWidth=2;x.strokeRect(X,Y,W,H);x.fillStyle=on?'#0a0a0a':'#cfd3d6';x.font='600 25px '+F;x.textAlign='center';x.fillText(s,X+W/2,Y+H/2+1,W-10);Z.push([X/w,Y/h,W/w,H/h,id])};
  x.fillStyle='#050504';x.fillRect(120,20,528,140);x.strokeStyle='#33363c';x.strokeRect(120,20,528,140);x.fillStyle=c;x.textAlign='left';x.font='700 58px ui-monospace,Consolas,monospace';x.fillText(rad.on?(rad.freq||'--.-'):'OFF',140,66);x.font='600 27px '+F;x.fillText(rad.on?rad.name:'Radio',340,54,290);x.globalAlpha=.7;x.font='500 23px '+F;x.fillText(rad.on?(rad.now||''):'press power',340,82,290);if(rad.on&&rad.maker){x.font='500 18px '+F;x.fillText(rad.maker,340,106,290)}x.globalAlpha=1;for(let i=0;i<24;i++){const l=rad.on?(.15+.85*Math.abs(Math.sin(i*1.7+this.s*.09)*(rad.level||.4))):.05;x.fillRect(140+i*20,146-l*30,14,l*30)}
  btn(120,178,96,56,'PWR',rad.on,'power');btn(228,178,96,56,'◀',0,'prev');btn(336,178,96,56,'▶',0,'next');btn(444,178,96,56,'VOL−',0,'vol-');btn(552,178,96,56,'VOL+',0,'vol+');
  const b=this.cab;x.fillStyle='#0d0f12';x.fillRect(20,256,728,142);x.fillStyle=c;x.font='700 54px ui-monospace,Consolas,monospace';x.textAlign='center';x.fillText(b.temp+'°',384,304);x.font='600 22px '+F;x.fillText('FAN '+'▮'.repeat(b.fan)+'▯'.repeat(4-b.fan),384,358);btn(36,272,110,52,'COOL',0,'temp-');btn(36,334,110,52,'WARM',0,'temp+');btn(158,272,110,52,'FAN−',0,'fan-');btn(158,334,110,52,'FAN+',0,'fan+');btn(500,272,110,52,'A/C',b.ac,'ac');btn(500,334,110,52,b.mode.toUpperCase(),0,'mode');btn(622,272,110,114,'DEFOG',b.defog,'defog');
  const W=['OFF','INT','LOW','HIGH','AUTO'];x.fillStyle='#cfd3d6';x.font='600 23px '+F;x.textAlign='left';x.fillText('WIPERS',24,440);W.forEach((s,i)=>btn(130+i*124,414,114,52,s,this.wip.mode==i,'wip'+i));btn(20,492,172,60,'LIGHTS '+this.lights.toUpperCase(),this.lit,'lights');btn(204,492,172,60,'HAZARD',this.hazard,'hazard');btn(388,492,172,60,'CABIN',this.dome,'dome');btn(572,492,172,60,this.unit=='mph'?'MPH':'KM/H',0,'unit');t.needsUpdate=true}
 control(id){const b=this.cab;const f={'temp-':()=>b.temp=clamp(b.temp-1,16,30),'temp+':()=>b.temp=clamp(b.temp+1,16,30),'fan-':()=>b.fan=clamp(b.fan-1,0,4),'fan+':()=>b.fan=clamp(b.fan+1,0,4),ac:()=>b.ac=!b.ac,mode:()=>b.mode={face:'feet',feet:'glass',glass:'face'}[b.mode],defog:()=>{b.defog=!b.defog;if(b.defog&&!b.fan)b.fan=1},lights:()=>this.lights={auto:'on',on:'off',off:'auto'}[this.lights],hazard:()=>this.hazard=!this.hazard,dome:()=>this.dome=!this.dome,unit:()=>this.unit=this.unit=='mph'?'kmh':'mph'};if(/^wip\d/.test(id))this.wip.mode=+id[3];else if(f[id])f[id]();else return false;this.uDirty=true;this.emit('click',{});return true}
 /** ray from the camera to the centre stack; returns the button under the pointer */
 hit(ndc,cam){if(this.view!='cockpit'||!this.m)return null;const r=new THREE.Raycaster();r.setFromCamera(ndc,cam);const h=r.intersectObject(this.m.up,false)[0];if(!h||!this.zones)return null;const u=h.uv.x,v=1-h.uv.y;const z=this.zones.find(z=>u>=z[0]&&u<=z[0]+z[2]&&v>=z[1]&&v<=z[1]+z[3]);return z?z[4]:null}
}

const WS_FRAG=`
uniform sampler2D uWorld;uniform vec2 uRs;uniform float uT,uRainG,uSpd,uWl,uTech1;uniform vec4 uTau,uGl,uPv;uniform vec3 uCond,uSkyC,uSunV;uniform vec4 uMa,uMb,uSa,uSb;uniform float uTech2,uCrack;varying vec3 vP,vN,vV;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
// seconds since a blade last crossed this point
float since(vec2 p){float r=1e3;for(int i=0;i<2;i++){vec2 q=p-(i==0?uPv.xy:uPv.zw);float R=length(q);if(R>uWl||R<uWl*.06)continue;float a=atan(q.y,q.x);float k=(a+.1)/1.82;if(k<0.||k>1.)continue;float t=acos(1.-2.*k)/6.2831853;float a1=t*uTau.z,a2=(1.-t)*uTau.z;float s=1e3;s=uTau.x>a1?uTau.x-a1:uTau.x+uTau.y-a1;if(uTau.x>a2)s=min(s,uTau.x-a2);else s=min(s,uTau.x+uTau.y-a2);r=min(r,s);}return r;}
// 1 where a blade passes, 0 in the corners it never reaches; w is the ridge of dirt it pushes to its rim
vec2 arc(vec2 p){float k=0.,w=0.;for(int i=0;i<2;i++){vec2 q=p-(i==0?uPv.xy:uPv.zw);float R=length(q),a=atan(q.y,q.x);float on=smoothstep(-.1,-.06,a)*smoothstep(1.73,1.68,a);k=max(k,smoothstep(uWl,uWl*.98,R)*smoothstep(uWl*.05,uWl*.09,R)*on);w=max(w,smoothstep(.016,.0,abs(R-uWl*1.005))*on);}return vec2(k,w*(1.-k));}
void main(){vec2 p=vec2(vP.x,(vP.y-uGl.x)*uGl.y);vec2 su=gl_FragCoord.xy/uRs;float sn=since(p);vec2 n=vec2(0.);float cov=0.;float gli=0.;
 float rain=uRainG,dry=exp(-uCond.z*.09);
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
 vec2 e=vec2(abs(p.x)/(uGl.z*.5),p.y/uGl.w);float edge=max(e.x*e.x,max(1.-e.y*1.6,(e.y-.55)*1.6));
 vec2 ar=arc(p);vec4 A=mix(uMa,uSa,ar.x)*uTech2,B=mix(uMb,uSb,ar.x)*uTech2;A*=1.+ar.y*.8;
 // what the place leaves on the glass, lit by the view behind it and glowing toward the sun
 vec3 amb=textureLod(uWorld,su,6.).rgb;float toSun=pow(max(dot(normalize(-vV),uSunV),0.),6.);vec3 lit=amb*.8+uSkyC*(.35+2.4*toSun);
 float low=1.-smoothstep(0.,.55,e.y),grain=vn(p*900.)*.55+vn(p*420.)*.3+vn(p*60.)*.15;
 if(A.z>.01){float st=vn(vec2(p.x*12.,p.y*110.));float g=A.z*(.45+.55*st)*(.55+.45*edge);c=mix(c,textureLod(uWorld,su+(vec2(st,vn(p*50.))-.5)*.012,3.6).rgb*1.04+lit*.05,g*.34);}
 if(A.x>.01){float d=A.x*(.45+.55*smoothstep(.40,.80,grain))*(.34+.6*low+.35*vn(p*7.)+.3*edge);c=mix(c,lit*vec3(1.05,.80,.56),clamp(d*.55,0.,.72));}
 if(A.y>.01){c=mix(c,lit*vec3(.96,1.,1.05),A.y*(.05+.10*smoothstep(.3,.8,vn(p*26.))+.08*edge));for(int L=0;L<2;L++){float cs=L==0?.022:.010;vec2 g=p/cs+float(L)*9.7,id=floor(g),f=fract(g)-.5;float h=h1(id+3.3);if(h>A.y*.55)continue;vec2 o=(vec2(h1(id*1.3),h1(id*2.1))-.5)*.4;float r=.13+.2*h1(id+7.),D=length((f-o)*vec2(1.,.8));c+=lit*smoothstep(r,r*.86,D)*(smoothstep(r*.2,r*.95,D)*.17+.09);}}
 if(A.w>.01){c=mix(c,lit*vec3(1.1,.92,.42),A.w*(.05+.5*smoothstep(.66,.86,vn(p*400.)))*(.4+.6*low+.3*edge)*.6);
  vec2 g=p/.05,id=floor(g),f=fract(g)-.5;float h=h1(id+5.1);if(h<A.w*(.05+.95*low*low)){float a=h1(id*3.7)*6.28;vec2 d=vec2(cos(a),sin(a)),q=f-(vec2(h1(id),h1(id.yx))-.5)*.3;float t=clamp(dot(q,d),-.3,.3);float n_=length(q-d*t);c=mix(c,vec3(.10,.055,.02)+lit*vec3(.42,.22,.08),smoothstep(.045,.02,n_)*.92);}}
 if(B.x>.01){vec2 g=p/.13+2.7,id=floor(g),f=fract(g)-.5;float h=h1(id+1.9);if(h<B.x*.42){vec2 q=f-(vec2(h1(id*1.9),h1(id*2.3))-.5)*.5;float r=.035+.05*h1(id+4.),D=length(q*vec2(1.,.7))+(vn(q*60.+id*5.)-.5)*.05;c=mix(c,vec3(.05,.045,.03)+lit*vec3(.5,.46,.24),smoothstep(r,r*.4,D)*.7);}}
 // mist and frost creep in from the edges
 float cx=max(uCond.x,B.y*.85),cy=max(uCond.y,B.z);
 float cd=cx*smoothstep(1.-cx*1.25,1.35-cx*.6,edge+.22*vn(p*9.));cd=clamp(cd,0.,.9);
 if(cd>.01){vec3 b=vec3(0.);for(int i=0;i<6;i++){float a=float(i)*1.047;b+=textureLod(uWorld,su+vec2(cos(a),sin(a))*.02,5.).rgb;}b/=6.;c=mix(c,b*.9+.02,cd);}
 float ice=1.-abs(2.*vn(p*vec2(70.,55.)+vn(p*30.)*2.)-1.);float fr=cy*smoothstep(.50,1.12,edge+.34*vn(p*13.)*ice+.16*vn(p*70.));if(fr>.01){vec3 b=textureLod(uWorld,su,6.).rgb;c=mix(c,b*.95+lit*(.18+.4*pow(ice,6.)),clamp(fr,0.,.92));}
 if(B.w>.01){float hh=B.w*(.065+.085*vn(vec2(p.x*8.,1.))+.03*vn(vec2(p.x*37.,4.))+.05*e.x*e.x);float s_=max(smoothstep(hh+.010,hh-.010,p.y+.012*vn(p*70.)),B.w*(1.-ar.x)*smoothstep(.62,.80,vn(p*19.)*.6+vn(p*60.)*.25+edge*.32));c=mix(c,(amb*1.15+uSkyC*.8)*(.82+.25*vn(p*90.)),s_*.95);}
 if(uCrack>.02){float cr=0.;for(int i=0;i<3;i++){float fi=float(i),on=smoothstep(fi*.3,fi*.3+.2,uCrack);if(on<=0.)continue;vec2 o=i==0?vec2(.24*uGl.z,.62*uGl.w):i==1?vec2(-.3*uGl.z,.38*uGl.w):vec2(-.02*uGl.z,.8*uGl.w);vec2 q=p-o;float R=length(q),a=atan(q.y,q.x)/6.2832*11.+(vn(p*14.+fi*9.)-.5)*.9,id=floor(a+.5);float reach=(.10+.42*h1(vec2(id,fi)))*on;
  float d=abs(a-id)*.571*R;cr=max(cr,smoothstep(.0022,.0004,d)*smoothstep(reach,reach*.8,R)*(.5+.5*h1(vec2(id,7.))));float rg=.028+.05*h1(vec2(floor(a),fi+2.));cr=max(cr,smoothstep(.0018,.0004,min(abs(R-rg),abs(R-rg*2.4)))*step(R,reach)*.8);cr=max(cr,smoothstep(.022,.0,R)*(.4+.6*vn(p*380.)));}
  c=mix(c,textureLod(uWorld,su+cr*.01,2.).rgb*1.1+lit*.55+.03,cr*.72);}
 vec3 N=normalize(vN),Vv=normalize(vV);float F=.02+.35*pow(1.-abs(dot(N,Vv)),5.);c+=uSkyC*F*.35;float dirt=vn(p*7.)*vn(p*31.);c+=uSkyC*dirt*.012;c*=.965;
 gl_FragColor=vec4(c,1.);}
`;
