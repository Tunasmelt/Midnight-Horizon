// The parts one can see on a car: wing, roof lamps and the light below it. Measured from each car's own shape.
import * as THREE from 'three';
import { G, bend } from '../core.js';
import { DRESS } from '../dress.js';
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
  // The lower edge at both ends: how low it hangs, and how far out it stands there.
  const ends = [-1, 1].map(q => {
    let far = -9,
      low = 9;
    const all = [];
    for (const e of ext) {
      const p = e.geometry?.getAttribute('position');
      if (!p) continue;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        if (Math.abs(v.x) < 0.75) {
          all.push(v.y, v.z * q);
          far = Math.max(far, v.z * q);
        }
      }
    }
    for (let i = 0; i < all.length; i += 2) if (all[i + 1] > far - 0.3) low = Math.min(low, all[i]);
    let out = -9;
    for (let i = 0; i < all.length; i += 2) if (all[i] < low + 0.14) out = Math.max(out, all[i + 1]);
    return { low, z: out * q };
  });
  // The part of the roof one can put something on.
  let from = roof.z,
    to = roof.z;
  for (const [k, y] of high)
    if (y > roof.y - 0.09) {
      from = Math.min(from, k / 5);
      to = Math.max(to, k / 5);
    }
  return {
    roof,
    flat: [from, to],
    front: ends[0],
    back: ends[1],
    at: z => high.get(Math.round(z * 5)) ?? high.get(Math.round(z * 5) - 1) ?? high.get(Math.round(z * 5) + 1) ?? 0,
  };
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
      uniforms: { uNight: G.uNight, uTime: G.uTime, uTone: { value: new THREE.Vector4(0, 0, 0, 0) } },
      vertexShader: 'varying vec2 vQ;void main(){vQ=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float uNight,uTime;uniform vec4 uTone;varying vec2 vQ;void main(){vec2 q=max(abs(vQ)-vec2(.5,.68),0.)/vec2(.5,.32);float a=pow(max(0.,1.-length(q)),2.2);gl_FragColor=vec4((uTone.a>.5?uTone.rgb:mix(vec3(.05,.35,1.),vec3(.55,.05,1.),.5+.5*sin(uTime*.6+vQ.y*1.6)))*a*(.12+.75*uNight),1.);}',
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(wide * 1.9, len * 1.4).rotateX(-Math.PI / 2), mat);
    q.position.y = 0.05;
    q.renderOrder = 4;
    P.glow = q;
  }
  const metal = paintIt([0.42, 0.43, 0.45], { roughness: 0.28, metalness: 0.9 }),
    box = (w, h, d, x, y, z, mat, to) => {
      const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      q.position.set(x, y, z);
      to.add(q);
      return q;
    },
    tube = (points, r, mat, to) => {
      const q = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            points.map(p => new THREE.Vector3(...p)),
            false,
            'catmullrom',
            0.12,
          ),
          24,
          r,
          8,
        ),
        mat,
      );
      to.add(q);
      return q;
    },
    F = m.M.wheels.FL || { c: [-0.7, 0.32, -1.3], r: 0.32 },
    nose = -len / 2;
  {
    // A thin blade along the bottom of the nose, its ends turned up.
    const g = new THREE.Group(),
      s = new THREE.Shape(),
      w = wide * 0.46,
      y = Math.max(0.1, S.front.low);
    s.moveTo(-w, 0.34);
    s.quadraticCurveTo(-w, -0.06, -w * 0.72, -0.1);
    s.quadraticCurveTo(0, -0.2, w * 0.72, -0.1);
    s.quadraticCurveTo(w, -0.06, w, 0.34);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2), dark);
    blade.position.set(0, y + 0.015, S.front.z + 0.12);
    g.add(blade);
    for (const q of [-1, 1]) box(0.022, 0.09, 0.26, q * w, y + 0.03, S.front.z + 0.28, dark, g);
    P.splitter = g;
  }
  {
    const g = new THREE.Group(),
      y = Math.max(0.16, S.back.low + 0.01),
      z = S.back.z;
    for (const q of [-1, 1])
      for (const e of [-0.055, 0.055]) {
        const out = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.26, 16, 1, true).rotateX(Math.PI / 2), metal),
          hole = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), dark);
        out.material.side = THREE.DoubleSide;
        out.position.set(q * wide * 0.28 + e, y, z - 0.07);
        hole.position.set(q * wide * 0.28 + e, y, z + 0.02);
        g.add(out, hole);
      }
    P.pipes = g;
  }
  {
    // Two bars across the roof, and a case strapped on.
    const g = new THREE.Group(),
      room = Math.max(0.5, S.flat[1] - S.flat[0]),
      apart = Math.min(0.78, room * 0.66),
      from = (S.flat[0] + S.flat[1]) / 2 - apart / 2,
      top = z => Math.max(S.at(z), S.roof.y - 0.14),
      w = wide * 0.66;
    for (const z of [from, from + apart]) {
      box(w, 0.03, 0.05, 0, top(z) + 0.09, z, metal, g);
      for (const q of [-1, 1]) box(0.05, 0.12, 0.07, q * w * 0.46, top(z) + 0.03, z, dark, g);
    }
    const y = Math.max(top(from), top(from + apart)) + 0.11;
    box(w * 0.62, 0.2, apart * 0.95, 0, y + 0.1, from + apart / 2, paintIt([0.19, 0.1, 0.045], { roughness: 0.75, metalness: 0 }), g);
    for (const q of [-1, 1]) box(0.05, 0.215, apart * 0.97, q * w * 0.19, y + 0.1, from + apart / 2, dark, g);
    P.rack = g;
  }
  {
    // A box on the bonnet with a mouth to the front.
    const g = new THREE.Group(),
      glassAt = m.M.windshield?.lo[2] ?? nose + 1.2,
      z = nose + (glassAt - nose) * 0.56,
      y = S.at(z),
      s = new THREE.Shape(),
      d = Math.min(0.62, (glassAt - nose) * 0.5);
    s.moveTo(-d / 2, 0.115);
    s.quadraticCurveTo(0, 0.125, d / 2, 0.01);
    s.lineTo(d / 2, -0.08);
    s.lineTo(-d / 2, -0.08);
    const hump = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.17, 0, 0), dark);
    hump.position.set(0, y, z);
    g.add(hump);
    box(0.28, 0.062, 0.012, 0, y + 0.062, z - d / 2 - 0.004, paintIt([0.003, 0.003, 0.003], { roughness: 1, metalness: 0 }), g);
    for (const q of [-0.075, 0.075]) box(0.01, 0.062, 0.02, q, y + 0.062, z - d / 2 - 0.01, metal, g);
    P.scoop = g;
  }
  {
    const g = new THREE.Group(),
      z = nose - 0.1,
      lo = Math.max(0.24, F.c[1] - 0.04),
      hi = Math.min(lo + 0.52, Math.max(lo + 0.32, S.at(nose + 0.35))),
      w = wide * 0.3;
    tube(
      [
        [-w, lo, z + 0.12],
        [-w, lo + 0.08, z],
        [-w * 0.92, hi - 0.05, z],
        [-w * 0.7, hi, z],
        [w * 0.7, hi, z],
        [w * 0.92, hi - 0.05, z],
        [w, lo + 0.08, z],
        [w, lo, z + 0.12],
      ],
      0.034,
      metal,
      g,
    );
    for (const y of [lo + 0.12, (lo + hi) / 2 + 0.05]) box(w * 1.9, 0.045, 0.045, 0, y, z, metal, g);
    for (const q of [-1, 1]) box(0.05, 0.06, 0.26, q * w * 0.8, lo + 0.1, z + 0.13, dark, g);
    P.bar = g;
  }
  {
    // A lip round each wheel arch.
    const g = new THREE.Group();
    for (const k in m.M.wheels) {
      const { c, r } = m.M.wheels[k],
        q = Math.sign(c[0]),
        lip = new THREE.Mesh(new THREE.TorusGeometry(r * 1.17, 0.036, 8, 26, Math.PI * 0.98).rotateY(Math.PI / 2), dark);
      lip.scale.x = 2.1;
      lip.position.set(q * (wide / 2 + 0.012), c[1] + 0.02, c[2]);
      g.add(lip);
    }
    P.wide = g;
  }
  for (const k of SHAPES) {
    P[k].traverse(q => q.isMesh && k !== 'glow' && (q.castShadow = true));
    m.grp.add(P[k]);
  }
  return P;
}
/** Everything a kit has a shape for. */
const SHAPES = ['wing', 'lamps', 'glow', 'splitter', 'pipes', 'rack', 'scoop', 'bar', 'wide'];
/** What each finish makes of the paint, given the light mix. */
const FINISH = {
  gloss: null,
  matt: () => ({ clearcoat: 0.01, roughness: 0.82, metalness: 0.05 }),
  pearl: L => ({ clearcoat: Math.max(0.5, L.coat), roughness: 0.42, metalness: 0.35 }),
  metal: () => ({ clearcoat: 0.12, roughness: 0.3, metalness: 0.85 }),
};
const TINT = { clear: [0.42, 0x11161a], smoke: [0.64, 0x0a0d10], dark: [0.84, 0x050608] };
/** Shows the parts in `on` and hides the others, and dresses the car. look: from lookOf in js/dress.js; col: the paint. */
export function fitOut(m, on, look = null, col = null) {
  if (!m.kit && on.some(k => SHAPES.includes(k))) m.kit = build(m);
  if (m.kit) for (const k of SHAPES) m.kit[k].visible = on.includes(k);
  m.drop = on.includes('low') ? 0.055 : 0;
  // Wide wheels stand further out.
  for (const k in m.wheels) {
    const w = m.wheels[k],
      x = m.M.wheels[k].c[0];
    w.g.position.x = x + (on.includes('wide') ? Math.sign(x) * 0.045 : 0);
    w.g.scale.x = on.includes('wide') ? 1.22 : 1;
  }
  const L = look || {},
    rgb = (g, k) => DRESS[g].list[k]?.rgb;
  m.finish = FINISH[L.finish] || null;
  const line = rgb('stripes', L.stripes);
  for (const q of m.paint) {
    const U = q.userData.U;
    if (!U.uStripe) continue;
    U.uStripe.value = on.includes('stripes') ? 1 : 0;
    U.uStripeC?.value.set(...(line || [0, 0, 0]), line ? 1 : 0);
    U.uFin?.value.set(L.finish === 'pearl' ? 1 : 0, 0);
  }
  const rim = L.rims === 'paint' ? col || [0.4, 0.4, 0.4] : rgb('rims', L.rims);
  for (const w of Object.values(m.wheels)) for (const U of w.look || []) U.uRim?.value.set(...(rim || [0, 0, 0]), rim ? 1 : 0);
  const [thick, dark] = TINT[L.tint] || TINT.clear;
  for (const g of m.glass) {
    g.opacity = thick;
    g.color.setHex(dark);
  }
  if (m.kit) {
    const c = rgb('glow', L.glow);
    m.kit.glow.material.uniforms.uTone.value.set(...(c || [0, 0, 0]), c ? 1 : 0);
  }
}
/** The roof lamps go with the headlights. */
export const lampsOn = (m, on) => {
  if (m.kit) m.kit.bulbs.emissiveIntensity = on ? 3.2 : 0;
};
