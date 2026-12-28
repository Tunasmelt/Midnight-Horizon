// The picture of the places one can drive into: petrol station, car wash, paint shop and drive-through.
import * as THREE from 'three';
import { G, bend, depthMat } from '../core.js';
import { SITES, STANDS, onPlot, PLOT } from './places.js';

const LOOKS = {
  fuel: { band: [0.85, 0.2, 0.04], wall: [0.6, 0.58, 0.53], ink: '#fff4e2', back: '#d8421a', say: 'Petrol, tyres, NOS' },
  wash: { band: [0.05, 0.38, 0.62], wall: [0.62, 0.68, 0.7], ink: '#ffffff', back: '#1484b8', say: 'Drive through' },
  paint: { band: [0.36, 0.12, 0.5], wall: [0.42, 0.4, 0.43], ink: '#fff', back: '#6a2c94', say: 'Resprays, no questions' },
  diner: { band: [0.62, 0.05, 0.06], wall: [0.74, 0.72, 0.66], ink: '#fff2c4', back: '#a3121b', say: 'Drive-through' },
};
const WARM = [1.5, 1.12, 0.62],
  STEEL = [0.5, 0.51, 0.53],
  DARK = [0.07, 0.07, 0.08];

export class Lots {
  /** tools: the scene's box and join. */
  constructor(scene, { box, join }) {
    this.scene = scene;
    this.spin = 0;
    const solid = [],
      light = [],
      glass = [],
      signs = [];
    for (const p of SITES) {
      const L = LOOKS[p.kind];
      // Colours are given as one sees them and mixed darker, like everything else in the city. A box from u0 to u1, v0 to v1, standing at height y.
      const at = (list, [u0, u1], [v0, v1], y, h, bright, round = 0) => {
          const c = list === solid ? bright.map(q => q ** 1.7 * 0.72) : bright;
          const q = onPlot(p, (u0 + u1) / 2, (v0 + v1) / 2);
          const g = round ? new THREE.CylinderGeometry((u1 - u0) / 2, (u1 - u0) / 2, h, 20).toNonIndexed() : null;
          if (g) {
            g.deleteAttribute('uv');
            const n = g.getAttribute('position').count;
            g.setAttribute(
              'color',
              new THREE.BufferAttribute(
                new Float32Array(n * 3).map((_, i) => c[i % 3]),
                3,
              ),
            );
            list.push(g.translate(q.x, y + h / 2, -q.s));
          } else list.push(box(u1 - u0, h, v1 - v0, q.x, y, -q.s, c));
        },
        sign = (u, v, y, w, h, faces, text = p.name, small = L.say) => signs.push({ ...onPlot(p, u, v), y, w, h, faces, text, small, L });
      at(solid, [-0.5, 31.5], [-PLOT + 0.4, PLOT - 0.4], -0.02, 0.055, p.kind === 'diner' ? [0.19, 0.19, 0.2] : [0.27, 0.265, 0.255]);
      // The kerb is dropped where cars come in, and the plot has a low edge.
      for (const q of [-1, 1]) at(solid, [0, 31], [q * PLOT - 0.25, q * PLOT + 0.25], 0, 0.35, [0.45, 0.44, 0.42]);
      const shop = STANDS[p.kind].find(b => b.what === 'shop'),
        roof = STANDS[p.kind].find(b => b.what === 'roof');
      if (p.kind !== 'diner') {
        at(solid, shop.u, shop.v, 0, shop.h, L.wall);
        at(solid, [shop.u[0] - 0.25, shop.u[1] + 0.2], [shop.v[0] - 0.2, shop.v[1] + 0.2], shop.h, 0.5, L.band);
        at(solid, [shop.u[0] - 0.12, shop.u[0]], shop.v, 0, 0.5, DARK);
        // Its front: panes with light behind, bars between them, a door.
        const n = Math.max(2, Math.round((shop.v[1] - shop.v[0]) / 2.6)),
          w = (shop.v[1] - shop.v[0] - 0.8) / n;
        for (let i = 0; i < n; i++) {
          const v = shop.v[0] + 0.4 + i * w;
          at(glass, [shop.u[0] - 0.06, shop.u[0]], [v + 0.09, v + w - 0.09], i === n >> 1 ? 0.1 : 0.65, i === n >> 1 ? 2.9 : 2.35, WARM);
          at(solid, [shop.u[0] - 0.16, shop.u[0]], [v - 0.07, v + 0.07], 0, 3.2, STEEL);
        }
        at(solid, [shop.u[0] - 1.3, shop.u[0]], [shop.v[0] + 0.3, shop.v[1] - 0.3], 3.2, 0.14, L.band);
      }
      if (p.kind === 'fuel') {
        at(solid, roof.u, roof.v, roof.y, roof.h, [0.72, 0.7, 0.66]);
        at(solid, [roof.u[0] - 0.12, roof.u[1] + 0.12], [roof.v[0] - 0.12, roof.v[1] + 0.12], roof.y + 0.28, 0.42, L.band);
        at(light, [roof.u[0] - 0.14, roof.u[1] + 0.14], [roof.v[0] - 0.14, roof.v[1] + 0.14], roof.y + 0.16, 0.07, [3, 1.7, 0.7]);
        for (const u of [6, 11, 16]) for (const v of [-6, 0, 6]) at(light, [u - 0.6, u + 0.6], [v - 0.6, v + 0.6], roof.y - 0.04, 0.05, [3.2, 2.9, 2.3]);
        for (const b of STANDS.fuel.filter(q => q.what === 'pump')) {
          const u = (b.u[0] + b.u[1]) / 2,
            v = (b.v[0] + b.v[1]) / 2;
          at(solid, [u - 0.75, u + 0.75], [v - 1.7, v + 1.7], 0, 0.16, [0.5, 0.49, 0.46]);
          at(solid, [u - 0.38, u + 0.38], [v - 0.55, v + 0.55], 0.16, 1.55, [0.8, 0.78, 0.73]);
          at(solid, [u - 0.4, u + 0.4], [v - 0.58, v + 0.58], 1.5, 0.32, L.band);
          at(solid, [u - 0.42, u + 0.42], [v - 0.4, v + 0.4], 0.72, 0.28, DARK);
          for (const q of [-1, 1]) {
            at(light, [u + q * 0.39 - 0.02, u + q * 0.39 + 0.02], [v - 0.3, v + 0.3], 1.12, 0.26, [0.5, 1.5, 1.1]);
            // The hose hangs in a loop from the top.
            const c = onPlot(p, u + q * 0.42, v + 0.5),
              hose = new THREE.TorusGeometry(0.42, 0.028, 6, 16, Math.PI)
                .toNonIndexed()
                .rotateZ(Math.PI)
                .rotateY(Math.PI / 2)
                .scale(1, 1.5, 0.75)
                .translate(c.x, 1.35, -c.s);
            hose.deleteAttribute('uv');
            hose.setAttribute('color', new THREE.BufferAttribute(new Float32Array(hose.getAttribute('position').count * 3).fill(0.03), 3));
            solid.push(hose);
          }
          at(solid, [u - 0.16, u + 0.16], [v + 1.1, v + 1.42], 0, roof.y, STEEL, 1);
        }
        at(solid, [21, 21.9], [-13, -9], 0, 0.9, [0.75, 0.75, 0.72]);
        for (let i = 0; i < 4; i++) at(solid, [20.4, 21], [12 + i * 0.7, 12.5 + i * 0.7], 0, 0.8, [L.band, [0.1, 0.3, 0.2], [0.8, 0.6, 0.1], STEEL][i], 1);
        sign(roof.u[0] - 0.2, 0, roof.y + 1.55, 6.4, 1.5, 'street');
      }
      if (p.kind === 'wash') {
        const [a, b] = STANDS.wash;
        for (const w of [a, b]) {
          at(solid, w.u, w.v, 0, 1.3, L.wall);
          at(solid, w.u, w.v, 3.7, 0.7, L.wall);
          for (let u = w.u[0]; u <= w.u[1] + 0.1; u += 3) at(solid, [u - 0.18, u + 0.18], [w.v[0] - 0.05, w.v[1] + 0.05], 0, 4.4, STEEL);
          at(glass, w.u, [(w.v[0] + w.v[1]) / 2 - 0.03, (w.v[0] + w.v[1]) / 2 + 0.03], 1.3, 2.4, [0.3, 0.75, 1.05]);
        }
        at(solid, roof.u, roof.v, roof.y, roof.h, [0.7, 0.72, 0.73]);
        for (const u of [roof.u[0] - 0.15, roof.u[1] - 0.1]) at(solid, [u, u + 0.25], [roof.v[0] - 0.1, roof.v[1] + 0.1], 3.55, 1.7, L.band);
        for (let u = 7; u < 28; u += 4) at(light, [u, u + 2], [-0.12, 0.12], roof.y - 0.08, 0.07, [1.5, 2.6, 3.4]);
        for (const q of [-1, 1]) at(light, [roof.u[0] - 0.2, roof.u[0] - 0.12], [q * 3.1 - 0.1, q * 3.1 + 0.1], 0.6, 2.9, [0.4, 2, 3]);
        // Rails on the floor that show the way in.
        for (const q of [-1, 1]) at(solid, [1, 5], [q * 1.9 - 0.08, q * 1.9 + 0.08], 0, 0.14, [0.8, 0.6, 0.08]);
        sign(roof.u[0] - 0.3, 0, roof.y + 1.3, 6.6, 1.5, 'street');
      }
      // The long walls are seen from the street too: a dark foot, two stripes and the name.
      if (p.kind === 'paint' || p.kind === 'wash')
        for (const b of STANDS[p.kind].filter(q => q.what === 'wall')) {
          const q = b.v[0] < 0 ? -1 : 1,
            out = q < 0 ? b.v[0] : b.v[1],
            strip = (y, h, c, far = 0.05) => at(solid, b.u, [Math.min(out, out + q * far), Math.max(out, out + q * far)], y, h, c);
          if (p.kind === 'paint') {
            strip(0, 0.7, DARK);
            strip(1.5, 0.5, L.band);
            strip(2.15, 0.16, [0.85, 0.6, 0.05]);
          }
          sign((b.u[0] + b.u[1]) / 2, out + q * 0.27, p.kind === 'paint' ? 3.6 : 4.95, 5.4, p.kind === 'paint' ? 1.9 : 1.5, 'along');
        }
      if (p.kind === 'paint') {
        for (const b of STANDS.paint.filter(q => q.what === 'wall' || q.what === 'back')) at(solid, b.u, b.v, 0, b.h, L.wall);
        at(solid, roof.u, roof.v, roof.y, roof.h, [0.3, 0.29, 0.31]);
        at(solid, [8.8, 9.05], [-6, 6], 4.1, 1.7, L.band);
        // White boards and a pale floor, lit by the tubes: a room to see a colour in.
        for (const q of [-1, 1]) at(light, [9.4, 26.9], [q * 4.76 - 0.02, q * 4.76 + 0.02], 0.1, 4.6, [0.62, 0.61, 0.66]);
        at(light, [26.94, 26.98], [-4.7, 4.7], 0.1, 4.6, [0.62, 0.61, 0.66]);
        at(light, [9.4, 26.9], [-4.7, 4.7], 0.04, 0.02, [0.34, 0.34, 0.36]);
        at(light, [9.4, 26.9], [-4.7, 4.7], roof.y - 0.05, 0.02, [0.5, 0.49, 0.53]);
        // The door, rolled up.
        at(solid, [9.1, 9.7], [-4.8, 4.8], 4.3, 0.6, STEEL, 0);
        for (let u = 11; u < 26; u += 5) for (const v of [-3, 3]) at(light, [u, u + 3], [v - 0.1, v + 0.1], 4.86, 0.08, [3, 2.9, 3.1]);
        const tins = [
          [0.7, 0.08, 0.05],
          [0.05, 0.25, 0.6],
          [0.85, 0.6, 0.05],
          [0.08, 0.45, 0.2],
          [0.6, 0.1, 0.45],
          [0.75, 0.74, 0.7],
        ];
        for (let i = 0; i < 12; i++) at(solid, [12 + i * 0.95, 12.5 + i * 0.95], [4.2, 4.7], 0, 0.55 + (i % 3) * 0.5, tins[(i * 5) % 6], 1);
        for (let i = 0; i < 6; i++) at(solid, [26.1, 26.2], [-4.2 + i * 1.4, -3 + i * 1.4], 1.2, 2.2, tins[i]);
        sign(8.6, 0, roof.y + 1.4, 7, 1.5, 'street');
      }
      if (p.kind === 'diner') {
        const [u0, u1] = shop.u,
          [v0, v1] = shop.v,
          mid = (u0 + u1) / 2;
        // Round ends, a steel skirt and a red belt.
        for (const [y, h, c, o] of [
          [0, 1, STEEL, 0],
          [1, 0.22, L.band, 0.06],
          [3, 1.2, L.wall, 0],
          [3.35, 0.3, L.band, 0.08],
        ]) {
          at(solid, [u0 - o, u1 + o], [v0 + 3, v1 - 3], y, h, c);
          at(solid, [u0 + 3, u1 - 3], [v0 - o, v1 + o], y, h, c);
          for (const cu of [u0 + 3, u1 - 3]) for (const cv of [v0 + 3, v1 - 3]) at(solid, [cu - 3 - o, cu + 3 + o], [cv, cv], y, h, c, 1);
        }
        at(glass, [u0 + 0.1, u1 - 0.1], [v0 + 3, v1 - 3], 1.22, 1.78, WARM);
        at(glass, [u0 + 3, u1 - 3], [v0 + 0.1, v1 - 0.1], 1.22, 1.78, WARM);
        for (const cu of [u0 + 3, u1 - 3]) for (const cv of [v0 + 3, v1 - 3]) at(glass, [cu - 2.9, cu + 2.9], [cv, cv], 1.22, 1.78, WARM, 1);
        for (let v = v0 + 3; v <= v1 - 2.9; v += 2) for (const u of [u0, u1]) at(solid, [u - 0.06, u + 0.06], [v - 0.06, v + 0.06], 1.2, 1.8, STEEL);
        at(solid, roof.u, roof.v, roof.y, 0.28, [0.7, 0.68, 0.64]);
        at(light, [roof.u[0] - 0.06, roof.u[1] + 0.06], [roof.v[0] - 0.06, roof.v[1] + 0.06], roof.y + 0.06, 0.09, [3.2, 0.5, 0.75]);
        at(solid, roof.u, roof.v, roof.y + 0.28, 0.25, L.band);
        // The window where bags are handed out, and the board with the menu before it.
        at(glass, [mid - 1.1, mid + 1.1], [v0 - 0.12, v0 - 0.04], 1.15, 1.5, [2.2, 1.6, 0.8]);
        at(solid, [mid - 1.4, mid + 1.4], [v0 - 0.55, v0], 1.02, 0.1, STEEL);
        for (const u of [roof.u[0] + 0.4, roof.u[1] - 0.4]) at(solid, [u - 0.12, u + 0.12], [-10.3, -10.06], 0, roof.y, STEEL, 1);
        at(solid, [2.6, 2.8], [-14.4, -11.8], 0.9, 2, DARK);
        at(light, [2.55, 2.6], [-14.2, -12], 1.05, 1.7, [0.85, 0.7, 0.42]);
        // A pie with a bite out of it turns on the roof.
        const c = onPlot(p, mid, 1);
        this.pies = this.pies || [];
        this.pies.push(c);
        sign(roof.u[0] - 0.15, 0, roof.y + 1.35, 7, 1.6, 'street');
      }
      // A tall sign at the pavement, to be read along the street.
      at(solid, [0.9, 1.2], [-15.3, -15], 0, 6.2, STEEL, 1);
      at(solid, [-0.75, 2.85], [-15.33, -14.97], 5.9, 2.3, DARK);
      sign(1.05, -15.15, 7.05, 3.4, 2.1, 'along');
    }
    const add = (g, m, cast) => {
      const q = new THREE.Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      q.frustumCulled = false;
      return scene.add(q);
    };
    add(join(solid), scene.paint, true);
    add(
      join(light),
      bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'FLIPY', {
        key: 'lotlight',
        emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(.25+.5*uNight);diffuseColor.rgb=min(diffuseColor.rgb*.3,vec3(.8));',
      }),
      false,
    );
    add(
      join(glass),
      bend(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.12, metalness: 0, envMapIntensity: 1 }), 'FLIPY', {
        key: 'lotglass',
        color: 'vec3 pane=vColor.rgb;',
        emissive:
          // Behind a shop's window: shelves full of things, a wall and a row of lamps. A car wash has plain blue panes.
          '{float a=vSP.x+vSP.z+uS0,y=vSP.y,far=length(vSP);vec3 c;if(pane.b>pane.r){c=pane*(.5+.18*sin(a*.8));}else{vec2 k=vec2(a*3.2,(y-.2)*2.4),i=floor(k),f=fract(k);float h=fract(sin(dot(i,vec2(12.9,78.2)))*437.5),t=smoothstep(.06,.1,f.x)*smoothstep(.94,.9,f.x)*step(f.y,.35+.45*fract(h*7.3))*step(.18,h);vec3 g=mix(vec3(.75,.2,.12),mix(vec3(.15,.42,.5),vec3(.85,.65,.25),step(.66,fract(h*3.7))),step(.33,fract(h*3.7)));c=mix(vec3(.34,.27,.19),g*.8,t);c=mix(c,vec3(.12,.09,.06),smoothstep(.9,.97,f.y));c=mix(c,vec3(.5,.42,.3),step(2.05,y));c+=vec3(1.1,.9,.6)*smoothstep(.12,.0,abs(y-2.62))*step(.3,fract(a*.42));c*=mix(1.,.8,smoothstep(20.,60.,far));}totalEmissiveRadiance+=c*(.3+.75*uNight);diffuseColor.rgb=vec3(.05,.06,.07);}',
      }),
      false,
    );
    this.boards(signs);
    this.brushes();
    this.pie();
  }
  /** All lettering on one picture. */
  boards(list) {
    const c = document.createElement('canvas'),
      x = c.getContext('2d'),
      kinds = [...new Set(list.map(q => `${q.text}|${q.faces}`))];
    c.width = 512;
    c.height = 160 * kinds.length;
    kinds.forEach((k, i) => {
      const q = list.find(o => `${o.text}|${o.faces}` === k),
        y = i * 160,
        tall = q.faces === 'along';
      x.fillStyle = q.L.back;
      x.fillRect(0, y, 512, 160);
      x.fillStyle = 'rgba(255,255,255,.14)';
      x.fillRect(0, y, 512, 12);
      x.fillRect(0, y + 148, 512, 12);
      x.fillStyle = q.L.ink;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = `800 ${tall ? 92 : 104}px Overpass, sans-serif`;
      x.fillText(q.text, 256, y + (tall ? 64 : 86), 470);
      if (tall) {
        x.font = '600 40px Overpass, sans-serif';
        x.fillText(q.small, 256, y + 124, 470);
      }
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const P = [],
      U = [];
    for (const q of list) {
      const i = kinds.indexOf(`${q.text}|${q.faces}`),
        v0 = 1 - (i + 1) / kinds.length,
        v1 = 1 - i / kinds.length;
      // Readable from both sides: two boards, back to back.
      for (const w of q.faces === 'along' ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2]) {
        const g = new THREE.PlaneGeometry(q.w, q.h).toNonIndexed().translate(0, 0, 0.2).rotateY(w).translate(q.x, q.y, -q.s),
          uv = g.getAttribute('uv').array;
        P.push(...g.getAttribute('position').array);
        for (let k = 0; k < uv.length; k += 2) U.push(uv[k], v0 + (v1 - v0) * uv[k + 1]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      bend(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), 'FLIPY', {
        key: 'lotsign',
        emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(.12+1.15*uNight);',
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
    document.fonts?.load('800 90px Overpass').then(() => (t.needsUpdate = true));
  }
  /** The car wash's brushes: two rows that stand, and one that lies across. */
  brushes() {
    const n = 220,
      P = [],
      C = [];
    // Bristles: thin leaves standing out from a pole, blue and white.
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        y = (i / n) * 2.9 + 0.35,
        r = 0.78,
        w = 0.075,
        d = [Math.cos(a), Math.sin(a)],
        o = [-d[1] * w, d[0] * w];
      const v = (k, q, h) => P.push(d[0] * k + o[0] * q, y + h, d[1] * k + o[1] * q);
      v(0.1, -1, 0);
      v(r, -1, 0.1);
      v(r, 1, -0.08);
      v(0.1, -1, 0);
      v(r, 1, -0.08);
      v(0.1, 1, -0.02);
      const c = i % 3 ? [0.05, 0.3, 0.62] : [0.75, 0.8, 0.82];
      for (let k = 0; k < 6; k++) C.push(...c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    this.spots = SITES.filter(p => p.kind === 'wash').flatMap(p => [
      ...[9, 15, 21].flatMap(u => [-1, 1].map(q => ({ p, u, v: q * 2.72, q }))),
      { p, u: 12, v: -1.7, lying: true, q: 1 },
    ]);
    const m = (this.rollers = new THREE.InstancedMesh(
      g,
      bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), 'ANCHOR', { key: 'thing' }),
      this.spots.length,
    ));
    m.customDepthMaterial = depthMat('ANCHOR');
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.scene.add(m);
  }
  pie() {
    const top = new THREE.CylinderGeometry(1.5, 1.5, 0.42, 30, 1, false, 0.5, Math.PI * 2 - 0.95).toNonIndexed().rotateX(Math.PI / 2),
      n = top.getAttribute('position').count,
      col = new Float32Array(n * 3),
      p = top.getAttribute('position');
    for (let i = 0; i < n; i++) col.set(Math.hypot(p.getX(i), p.getY(i)) > 1.3 ? [0.5, 0.26, 0.08] : [0.85, 0.68, 0.3], i * 3);
    top.setAttribute('color', new THREE.BufferAttribute(col, 3));
    top.deleteAttribute('uv');
    const m = (this.moon = new THREE.InstancedMesh(
      top,
      bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), 'ANCHOR', {
        key: 'pie',
        emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(.1+1.3*uNight);',
      }),
      this.pies.length,
    ));
    m.frustumCulled = false;
    m.castShadow = true;
    m.customDepthMaterial = depthMat('ANCHOR');
    this.scene.add(m);
  }
  /** busy: the car wash somebody is in now. */
  frame(dt, busy, x = 0, s = 0) {
    this.on = (this.on || 0) + ((busy ? 1 : 0.12) - (this.on || 0)) * Math.min(1, dt * 2);
    this.spin += dt * this.on * 9;
    const M = this.M || (this.M = new THREE.Matrix4()),
      Q = this.Q || (this.Q = new THREE.Quaternion()),
      E = this.E || (this.E = new THREE.Euler()),
      one = this.one || (this.one = new THREE.Vector3(1, 1, 1)),
      P = this.P || (this.P = new THREE.Vector3());
    let n = 0;
    this.spots.forEach((b, i) => {
      const q = onPlot(b.p, b.u, b.v);
      if (Math.hypot(q.x - x, q.s - s) > 130) return;
      if (b.lying)
        M.compose(
          P.set(q.x, 3.35, -q.s),
          Q.setFromEuler(E.set(-Math.PI / 2, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.spin)),
          one,
        );
      else M.compose(P.set(q.x, 0, -q.s), Q.setFromEuler(E.set(0, this.spin * b.q + i, 0)), one);
      this.rollers.setMatrixAt(n++, M);
    });
    this.rollers.count = n;
    this.rollers.visible = n > 0;
    n = 0;
    this.rollers.instanceMatrix.needsUpdate = true;
    this.pies.forEach((q, i) => {
      if (Math.hypot(q.x - x, q.s - s) > 260) return;
      M.compose(P.set(q.x, 7.4, -q.s), Q.setFromEuler(E.set(0, G.uTime.value * 0.5 + i, 0.12)), one);
      this.moon.setMatrixAt(n++, M);
    });
    this.moon.count = n;
    this.moon.visible = n > 0;
    this.moon.instanceMatrix.needsUpdate = true;
  }
}
