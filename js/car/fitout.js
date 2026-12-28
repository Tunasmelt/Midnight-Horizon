// The parts one can see on a car: wing, roof lamps and the light below it. Measured from each car's own shape.
import * as THREE from 'three';
import { G, bend } from '../core.js';
/** How high the bodywork stands over the middle of the car at some length, and the roof's highest spot. */
export function profile(ext) {
  const high = new Map(),
    v = new THREE.Vector3();
  let roof = { y: 0, z: 0 };
  for (const e of ext) {
    if (e.name && !/paint|glass|body/.test(e.name) && ext.some(q => q.name === 'paint')) continue;
    const p = e.geometry?.getAttribute('position');
    if (!p) continue;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (Math.abs(v.x) > 0.45) continue;
      const k = Math.round(v.z * 5);
      high.set(k, Math.max(high.get(k) ?? 0, v.y));
      if (v.y > roof.y) roof = { y: v.y, z: v.z };
    }
  }
  return { roof, at: z => high.get(Math.round(z * 5)) ?? high.get(Math.round(z * 5) - 1) ?? high.get(Math.round(z * 5) + 1) ?? 0 };
}
const paintIt = (col, o = {}) =>
  bend(new THREE.MeshStandardMaterial({ color: new THREE.Color(...col), roughness: 0.45, metalness: 0.2, ...o }), 'FLIPY', { key: 'c', noHook: true });
function build(m) {
  const S = profile(m.ext),
    { len, dim } = m.M,
    wide = Math.min(dim[0], 2.3),
    dark = paintIt([0.02, 0.02, 0.022]),
    P = {};
  {
    // A bent blade on two feet, over the end of the boot or of the roof.
    const g = new THREE.Group(),
      z = len / 2 - 0.3,
      y = Math.max(0.6, S.at(z), S.at(z - 0.2)),
      up = y > 1.25 ? 0.1 : 0.24,
      w = wide * 0.8,
      s = new THREE.Shape();
    s.moveTo(-0.17, 0);
    s.quadraticCurveTo(-0.05, 0.055, 0.17, 0.045);
    s.lineTo(0.17, 0.02);
    s.quadraticCurveTo(-0.03, 0.02, -0.17, -0.015);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0), dark);
    blade.position.set(0, y + up, z);
    g.add(blade);
    for (const q of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.03, up + 0.12, 0.16).translate(0, (up - 0.1) / 2, 0), dark),
        end = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.38), dark);
      foot.position.set(q * w * 0.33, y, z);
      end.position.set((q * w) / 2, y + up + 0.02, z);
      g.add(foot, end);
    }
    P.wing = g;
  }
  {
    const g = new THREE.Group(),
      front = m.M.windshield?.hi[2] ?? S.roof.z,
      z = front + 0.28,
      y = Math.max(S.at(z), S.roof.y - 0.12);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, wide * 0.62, 10).rotateZ(Math.PI / 2), dark);
    bar.position.set(0, y + 0.06, z);
    g.add(bar);
    P.bulbs = paintIt([1, 0.93, 0.75], { emissive: new THREE.Color(1, 0.85, 0.55), emissiveIntensity: 0 });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * wide * 0.17,
        shell = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.09, 18).rotateX(-Math.PI / 2), dark),
        face = new THREE.Mesh(new THREE.CircleGeometry(0.073, 18).rotateY(Math.PI), P.bulbs);
      shell.position.set(x, y + 0.13, z);
      face.position.set(x, y + 0.13, z - 0.047);
      g.add(shell, face);
    }
    P.lamps = g;
  }
  {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uNight: G.uNight, uTime: G.uTime },
      vertexShader: 'varying vec2 vQ;void main(){vQ=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float uNight,uTime;varying vec2 vQ;void main(){vec2 q=max(abs(vQ)-vec2(.5,.68),0.)/vec2(.5,.32);float a=pow(max(0.,1.-length(q)),2.2);gl_FragColor=vec4(mix(vec3(.05,.35,1.),vec3(.55,.05,1.),.5+.5*sin(uTime*.6+vQ.y*1.6))*a*(.12+.75*uNight),1.);}',
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(wide * 1.9, len * 1.4).rotateX(-Math.PI / 2), mat);
    q.position.y = 0.05;
    q.renderOrder = 4;
    P.glow = q;
  }
  for (const k of ['wing', 'lamps', 'glow']) m.grp.add(P[k]);
  return P;
}
/** Shows the parts in `on` and hides the others. */
export function fitOut(m, on) {
  if (!m.kit && !on.some(k => ['wing', 'lamps', 'glow'].includes(k))) {
    for (const q of m.paint) if (q.userData.U.uStripe) q.userData.U.uStripe.value = on.includes('stripes') ? 1 : 0;
    return;
  }
  m.kit ||= build(m);
  for (const k of ['wing', 'lamps', 'glow']) m.kit[k].visible = on.includes(k);
  for (const q of m.paint) if (q.userData.U.uStripe) q.userData.U.uStripe.value = on.includes('stripes') ? 1 : 0;
}
/** The roof lamps go with the headlights. */
export const lampsOn = (m, on) => {
  if (m.kit) m.kit.bulbs.emissiveIntensity = on ? 3.2 : 0;
};
