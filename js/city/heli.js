// The picture of the police helicopter, its searchlight, and the spikes on the road.
import * as THREE from 'three';
import { G, bend, depthMat } from '../core.js';
import { ground } from './map.js';
import { BEAM, STRIP } from './air.js';
/** A body put together from rings: [z, height of the middle, half width, half height]. */
function hull(rings, n = 20) {
  const P = [],
    I = [];
  for (const [z, y, w, h] of rings)
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      // A little squarer than an egg.
      const q = 1 / (Math.abs(c) ** 2.6 + Math.abs(s) ** 2.6) ** (1 / 2.6);
      P.push(c * q * w, y + s * q * h, z);
    }
  for (let r = 0; r < rings.length - 1; r++)
    for (let k = 0; k < n; k++) {
      const a = r * (n + 1) + k,
        b = a + n + 1;
      I.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
export class Heli {
  constructor(scene) {
    this.scene = scene;
    const mat = (o, key = 'hel') => bend(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), 'FLIPY', { key }),
      navy = mat({ color: 0x0b1a33, roughness: 0.35, metalness: 0.3 }),
      white = mat({ color: 0x8d9296, roughness: 0.4 }),
      dark = mat({ color: 0x0a0a0b, roughness: 0.6 }),
      glass = mat({ color: 0x060a0e, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.6 }),
      g = (this.body = new THREE.Group()),
      put = (geo, m, x = 0, y = 0, z = 0) => {
        const q = new THREE.Mesh(geo, m);
        q.position.set(x, y, z);
        q.frustumCulled = false;
        g.add(q);
        return q;
      },
      rod = (a, b, r, m) => {
        const A = new THREE.Vector3(...a),
          B = new THREE.Vector3(...b),
          q = put(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m);
        q.position.copy(A).lerp(B, 0.5);
        q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
      };
    // The nose looks along -z.
    put(
      hull([
        [-2.75, 0.9, 0.03, 0.03],
        [-2.6, 0.92, 0.42, 0.34],
        [-2.1, 1.02, 0.74, 0.62],
        [-1.4, 1.14, 0.9, 0.84],
        [-0.7, 1.22, 0.95, 0.95],
      ]),
      glass,
    );
    put(
      hull([
        [-1.02, 1.2, 0.94, 0.93],
        [-0.4, 1.22, 0.98, 0.98],
        [0.6, 1.24, 0.97, 0.96],
        [1.5, 1.36, 0.72, 0.72],
        [2.2, 1.52, 0.4, 0.42],
        [2.6, 1.6, 0.27, 0.27],
      ]),
      navy,
    );
    put(
      hull([
        [2.4, 1.58, 0.29, 0.29],
        [4, 1.72, 0.19, 0.2],
        [6.1, 1.88, 0.11, 0.12],
        [6.2, 1.88, 0.02, 0.02],
      ]),
      white,
    );
    put(
      hull([
        [-0.6, 2.2, 0.3, 0.12],
        [0, 2.3, 0.5, 0.27],
        [1, 2.28, 0.46, 0.27],
        [1.7, 2.1, 0.2, 0.1],
      ]),
      white,
    );
    put(
      hull([
        [-0.9, 0.62, 0.99, 0.09],
        [0.9, 0.66, 0.99, 0.09],
      ]),
      white,
    );
    const fin = new THREE.Shape(
      [
        [5.7, 1.5],
        [6.25, 1.35],
        [6.75, 2.95],
        [6.35, 3],
        [5.75, 1.98],
      ].map(p => new THREE.Vector2(...p)),
    );
    put(new THREE.ExtrudeGeometry(fin, { depth: 0.06, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.03, 0, 0), navy);
    put(new THREE.BoxGeometry(1.9, 0.05, 0.42), white, 0, 1.85, 5.1);
    for (const q of [-1, 1]) {
      rod([q * 1.02, 0.03, -1.9], [q * 1.02, 0.03, 1.5], 0.045, dark);
      rod([q * 1.02, 0.03, -1.9], [q * 0.98, 0.2, -2.25], 0.045, dark);
      for (const z of [-0.9, 0.8]) rod([q * 1.02, 0.03, z], [q * 0.5, 0.52, z], 0.038, dark);
    }
    rod([0, 2.4, 0.2], [0, 2.95, 0.2], 0.07, dark);
    const disc = r => new THREE.MeshBasicMaterial({ color: 0x0a0b0d, transparent: true, opacity: r, depthWrite: false, side: THREE.DoubleSide });
    this.rotor = new THREE.Group();
    this.rotor.position.set(0, 2.95, 0.2);
    this.rotor.add(new THREE.Mesh(new THREE.CircleGeometry(5.1, 40).rotateX(-Math.PI / 2), disc(0.13)));
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 5).translate(0, 0, 2.55), disc(0.5));
      b.rotation.y = (k * Math.PI) / 2;
      this.rotor.add(b);
    }
    g.add(this.rotor);
    this.tail = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24).rotateY(Math.PI / 2), disc(0.3));
    this.tail.position.set(0.16, 2.1, 6.2);
    g.add(this.tail);
    this.lights = [
      [0.95, 0.55, 0.2, 0xff2010],
      [-0.95, 0.55, 0.2, 0x1040ff],
      [0, 3.05, 6.5, 0xffffff],
    ].map(([x, y, z, c]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: c }));
      m.position.set(x, y, z);
      g.add(m);
      return m;
    });
    g.visible = false;
    scene.group.add(g);
    // The cone of light, and where it falls.
    const cone = new THREE.CylinderGeometry(0.02, 1, 1, 32, 1, true).translate(0, -0.5, 0);
    this.cone = new THREE.Mesh(
      cone,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uNight: G.uNight },
        vertexShader:
          'varying float vL;varying vec3 vN,vV;void main(){vL=-position.y;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*vec3(position.x,0.,position.z);vV=-p.xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader:
          'uniform float uNight;varying float vL;varying vec3 vN,vV;void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6);gl_FragColor=vec4(vec3(.75,.85,1.)*e*(1.-vL*.72)*(.02+.075*uNight),1.);}',
      }),
    );
    this.pool = new THREE.Mesh(
      new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uNight: G.uNight },
        vertexShader: 'varying vec2 vQ;void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform float uNight;varying vec2 vQ;void main(){float r=length(vQ),a=smoothstep(1.,.72,r)*(.7+.3*smoothstep(.2,.8,r));gl_FragColor=vec4(vec3(.8,.88,1.)*a*(.05+.3*uNight),1.);}',
      }),
    );
    for (const m of [this.cone, this.pool]) {
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 8;
      scene.group.add(m);
    }
    // One strip: a chain of small steel thorns.
    const thorn = [];
    for (let i = 0; i < 46; i++)
      for (const a of [0, 2.1, 4.2])
        thorn.push(
          new THREE.ConeGeometry(0.018, 0.15, 4)
            .rotateX(0.5)
            .rotateY(a + i)
            .translate(((i % 3) - 1) * 0.09, 0.07, (i / 45 - 0.5) * STRIP * 2),
        );
    thorn.push(new THREE.BoxGeometry(0.34, 0.02, STRIP * 2).translate(0, 0.01, 0));
    const P = [],
      N = [];
    for (const t of thorn) {
      const q = t.toNonIndexed();
      P.push(...q.getAttribute('position').array);
      N.push(...q.getAttribute('normal').array);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    this.strips = new THREE.InstancedMesh(
      sg,
      bend(new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.3, metalness: 0.8 }), 'ANCHOR', { key: 'strip' }),
      8,
    );
    this.strips.customDepthMaterial = depthMat('ANCHOR');
    this.strips.frustumCulled = false;
    this.strips.count = 0;
    scene.group.add(this.strips);
  }
  draw(dt, H, strips, s0) {
    const on = H.here,
      g = this.body;
    g.visible = this.cone.visible = this.pool.visible = on;
    if (on) {
      g.position.set(H.x, H.y, -(H.s - s0));
      g.rotation.set(-H.lean, -H.yaw, 0, 'YXZ');
      this.rotor.rotation.y += dt * 31;
      const t = G.uTime.value;
      this.lights[0].visible = (t * 2.4) % 1 < 0.5;
      this.lights[1].visible = !this.lights[0].visible;
      this.lights[2].visible = (t * 1.1) % 1 < 0.12;
      const lit = H.state === 'on',
        foot = Math.max(0, ground(H.beam.x, H.beam.s));
      this.cone.visible = this.pool.visible = lit;
      const from = this.from || (this.from = new THREE.Vector3()),
        to = this.to || (this.to = new THREE.Vector3());
      from.set(H.x + Math.sin(H.yaw) * 1.7, H.y + 0.45, -(H.s + Math.cos(H.yaw) * 1.7 - s0));
      to.set(H.beam.x, foot, -(H.beam.s - s0));
      const l = from.distanceTo(to);
      this.cone.position.copy(from);
      this.cone.scale.set(BEAM, l, BEAM);
      this.cone.quaternion.setFromUnitVectors(this.down || (this.down = new THREE.Vector3(0, -1, 0)), to.clone().sub(from).normalize());
      this.pool.position.set(to.x, foot + 0.1, to.z);
      this.pool.scale.set(BEAM, 1, BEAM);
    }
    const M = this.M || (this.M = new THREE.Matrix4()),
      m = this.strips;
    m.count = Math.min(8, strips.length);
    for (let i = 0; i < m.count; i++) {
      const q = strips[i];
      M.makeRotationY(-q.yaw).setPosition(q.x, Math.max(0, ground(q.x, q.s)) + 0.02, -(q.s - s0));
      m.setMatrixAt(i, M);
    }
    m.visible = m.count > 0;
    m.instanceMatrix.needsUpdate = true;
  }
  hide() {
    this.body.visible = this.cone.visible = this.pool.visible = this.strips.visible = false;
  }
}
