// Draws the birds of js/city/flock.js: one small body with two wings that beat on the graphics card.
import * as THREE from 'three';
import { bend } from '../core.js';
export class Birds {
  constructor(group, max = 60) {
    // Points of one bird, beak along -z: a round body, a head on a short neck, a tail, and two wings that fold against the body.
    const T = [], U = [], tri = (...q) => { T.push(...q); for (const v of q) U.push([Math.sign(v[0]) * .3, .95, 0]); }, ball = (r, sx, sy, sz, y, z, lean = 0) => { const p = new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz).rotateX(lean).translate(0, y, z), at = p.toNonIndexed().getAttribute('position'), c = [0, y, z]; for (let i = 0; i < at.count; i++) { const v = [at.getX(i), at.getY(i), at.getZ(i)]; T.push(v); const d = v.map((q, k) => (q - c[k]) / [sx, sy, sz][k]), l = Math.hypot(...d); U.push(d.map(q => q / l)); } };
    ball(.075, .85, .85, 1.5, .13, 0, .35); const neck = T.length; ball(.036, .8, 1.5, .85, .192, -.098, -.25); ball(.042, .95, 1, 1.05, .235, -.115); tri([-.012, .235, -.15], [.012, .235, -.15], [0, .222, -.195]); const head = T.length; tri([-.035, .1, .1], [.035, .1, .1], [0, .075, .24]);
    const body = T.length; for (const s of [-1, 1]) { tri([s * .05, .15, -.06], [s * .4, .15, .03], [s * .05, .15, .1]); tri([s * .05, .15, .1], [s * .4, .15, .03], [s * .24, .15, .11]); }
    const P = new Float32Array(T.length * 3), W = new Float32Array(T.length); T.forEach((v, i) => { P.set(v, i * 3); W[i] = i >= neck && i < head ? -1 : i < body ? 0 : 1 + Math.abs(v[0]); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 1)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(U.flat()), 3));
    this.f = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('iF', this.f);
    const m = this.m = new THREE.InstancedMesh(g, bend(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), 'ANCHOR', { key: 'bird', vpars: 'attribute float aW;attribute vec3 iF;varying float vD,aWf;', vmain: 'vD=iF.z;aWf=aW;if(aW>.5){float o=aW-1.05;if(iF.y>.5)transformed.y+=sin(iF.x)*o*.75;else transformed=vec3(sign(position.x)*(.068-o*.06),.15-o*.12,position.z*.7+o*.42);}if(iF.y<.5&&aW<-.5){float k=smoothstep(.15,.23,position.y);transformed.y-=iF.x*.17*k;transformed.z-=iF.x*.05*k;}', fpars: 'varying float vD,aWf;', color: 'diffuseColor.rgb=mix(vec3(.10,.11,.13),vec3(.36,.37,.39),vD)*(aWf>.5?.8:1.);' }), max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; m.count = 0; m.visible = false; group.add(m); this.max = max; this.M = new THREE.Matrix4(); this.S = new THREE.Vector3(1.35, 1.35, 1.35);
  }
  draw(flocks, s0, foot = 0) {
    let n = 0; const { M } = this; for (const f of flocks) for (const b of f.list) { if (n >= this.max) break; const z = -(b.s - s0); if (z * z > 22500) continue; M.makeRotationY(-b.yaw).scale(this.S); M.setPosition(b.x, b.y + foot, z); this.m.setMatrixAt(n, M); this.f.setXYZ(n++, b.fly ? b.flap * 6.28 % 6.28 : b.peck, b.fly ? 1 : 0, b.far * .4 % 1); }
    this.m.count = n; this.m.visible = n > 0; if (n) this.m.instanceMatrix.needsUpdate = this.f.needsUpdate = true;
  }
}
