// Draws the buildings of the city from js/city/build.js: five forms, walls from photographs, lit windows and the shop floor.
import * as THREE from 'three';
import { bend, depthMat } from '../core.js';
import { Pool, SHOP_GLSL } from '../world.js';
import { WALLS, FORMS } from './build.js';

/** The photographs as layers: colour, and in the fourth channel how much of a spot is window. */
export async function wallPictures(few) {
  const im = await new THREE.ImageLoader().loadAsync('assets/town/walls.webp'),
    S = few ? 256 : 512,
    n = WALLS.length,
    c = document.createElement('canvas'),
    out = new Uint8Array(S * S * 4 * n);
  c.width = S * 2;
  c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  for (let l = 0; l < n; l++) {
    x.drawImage(im, 0, l * 512, 1024, 512, 0, 0, S * 2, S);
    const a = x.getImageData(0, 0, S * 2, S).data;
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const o = (l * S * S + (S - 1 - j) * S + i) * 4,
          p = (j * S * 2 + i) * 4;
        out[o] = a[p];
        out[o + 1] = a[p + 1];
        out[o + 2] = a[p + 2];
        out[o + 3] = a[p + S * 4];
      }
  }
  const t = new THREE.DataArrayTexture(out, S, S, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = few ? 2 : 8;
  t.needsUpdate = true;
  return t;
}
const forms = {
  box: () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  round: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 26).translate(0, 0.5, 0),
  dome: () => new THREE.SphereGeometry(0.5, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1),
  // A square with its corners cut off.
  eight: () => {
    const c = 0.29,
      s = new THREE.Shape(
        [
          [-0.5, -c],
          [-c, -0.5],
          [c, -0.5],
          [0.5, -c],
          [0.5, c],
          [c, 0.5],
          [-c, 0.5],
          [-0.5, c],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      );
    return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
  },
  // A roof with its ridge along x.
  gable: () => {
    const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
    return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
  },
};
const SIZES = `vec2[${WALLS.length}](${WALLS.map(([, w, h]) => `vec2(${w.toFixed(2)},${h.toFixed(2)})`).join(',')})`,
  // How wide a piece still is at its upper end.
  TAPER = 'transformed.xz*=mix(1.,iD.w,position.y);';
/** One pool for each form, and one for the small boxes that only show near by. */
export function wallPools(world, pictures) {
  const uniforms = { uFD: { value: world.fd }, uFE: { value: world.fe }, uShops: { value: world.shops }, uWalls: { value: pictures } },
    make = round =>
      bend(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'ANCHOR', {
        key: round ? 'wallr' : 'wall',
        uniforms,
        vpars: 'attribute vec4 iD;flat varying vec4 vD;flat varying vec3 vLN;varying vec3 vL,vRn;flat varying float vWide;flat varying vec3 vSc;',
        vmain: `${TAPER}{vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*sc;vRn=normal;vLN=normalize(normal/sc);vD=iD;vWide=(sc.x+sc.z)*.5;vSc=sc;}`,
        vnormal: 'if(abs(normal.y)<.5){objectNormal.y+=.5*(1.-iD.w);objectNormal=normalize(objectNormal);}',
        fpars:
          'uniform highp sampler2DArray uFD,uFE,uWalls;uniform sampler2D uShops;flat varying vec4 vD;flat varying vec3 vLN;varying vec3 vL,vRn;flat varying float vWide;flat varying vec3 vSc;vec3 bE;float bR;',
        color: `{float L=floor(vD.x+.5),roof=step(.5,vRn.y);bE=vec3(0.);bR=.8;vec3 a;
          // Metres along the wall, counted from its middle to the right.
          float u=${round ? 'atan(vL.z,vL.x)*.5*vWide' : 'dot(vL,normalize(vec3(vLN.z,0.,-vLN.x)+vec3(0.,0.,1e-5)))'};float seed=fract(vD.z);
          if(L<-.5){float n=texture2D(uNoise,vec2(u,vL.y)/13.+seed).r;a=vec3(.62+.6*n);if(L<-1.5&&L>-2.5){float r=vL.y/.34;a*=.72+.4*smoothstep(.0,.35,fract(r))*(.8+.35*fract(sin(floor(r)*17.+floor(u/.42+mod(floor(r),2.)*.5)*41.)*431.));}else if(L<-2.5){a*=.82+.26*smoothstep(.2,.5,abs(fract(u/.62)-.5));bR=.5;}if(vD.y>2.)bE=vColor.rgb*vD.y*uNight;a*=vColor.rgb;}
          else{float base=mix(.55,1.,smoothstep(0.,9.,vL.y));
            if(L<7.5){float sz=L<.5?34.:L<1.5?100.:L<2.5?104.:L<3.5?52.:L<5.5?20.:L<6.5?21.:27.;vec2 uv=vec2(u,vL.y)/sz;uv.x+=floor(seed*16.)/(L<3.5?16.:6.);uv.y+=floor(seed*7.)*(L<3.5?.0:.1667);a=texture(uFD,vec3(uv,L)).rgb;vec3 e=texture(uFE,vec3(uv,L)).rgb;bE=e*e*vD.y*(uNight*2.1+.16*(1.-uNight));}
            else{int k=int(L)-8;vec2 z=${SIZES}[k];
              // Whole pictures only, a little wider or narrower, so that no window is cut at a corner.
              float wide=${round ? 'vWide*3.1416' : 'abs(vLN.x)>abs(vLN.z)?vSc.z:vSc.x'};float times=max(1.,floor(wide/z.x+.5));vec2 uv=vec2(u/wide*times+.5*times,(vL.y-(uTown>.5&&vL.y>5.35?5.35:0.))/z.y);
              vec4 t=texture(uWalls,vec3(uv,float(k)));a=t.rgb*1.08;vec2 cell=floor(vec2(u/wide*times*z.x/2.2,vL.y/3.));float on=step(.52,fract(sin(dot(cell,vec2(12.9,78.2))+seed*91.)*437.5));vec3 warm=mix(vec3(1.,.66,.34),vec3(.80,.90,1.),step(.8,fract(on+cell.x*.37+seed*7.)));
              bE=t.a*on*warm*(.16+.5*dot(t.rgb,vec3(.33)))*uNight*vD.y;a*=1.-.35*t.a*uNight;bR=mix(.88,.16,t.a);}
            a=mix(a,vec3(.12)*(.8+.4*texture2D(uNoise,vL.xz/17.+seed).r),roof);bE*=1.-roof;if(L<7.5)bR=mix(.8,.4,smoothstep(.16,.05,dot(a,vec3(.33)))*(1.-roof));a*=vColor.rgb*base;
            ${
              round
                ? ''
                : `if(vD.z<1.5){${SHOP_GLSL}
            }`
            }}
          diffuseColor.rgb=a*(1.-.25*uWet);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*smoothstep(.35,.7,vRn.y));}`,
        rough: 'roughnessFactor=bR;',
        emissive: 'totalEmissiveRadiance+=bE;',
      }),
    deep = depthMat('ANCHOR', { key: 'wall', vpars: 'attribute vec4 iD;', vmain: TAPER }),
    flat = make(false),
    curved = make(true),
    pools = {};
  for (const f of FORMS)
    pools[`f_${f}`] = new Pool(forms[f](), f === 'round' || f === 'dome' ? curved : flat, { box: 3600, eight: 160, round: 640, gable: 330, dome: 80 }[f], {
      data: 1,
      depth: deep,
      cast: true,
    });
  pools.f_fine = new Pool(forms.box(), flat, 5200, { data: 1, depth: deep, cast: false });
  pools.f_tank = new Pool(new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0), curved, 620, { data: 1, depth: deep, cast: true });
  return pools;
}
