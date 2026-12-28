// Builds the cabin of a player car, its mirrors and its wipers from js/cabins.js and js/fittings.js, and keeps them working.
import * as THREE from 'three';
import { G, bend, clamp, lerp, damp } from '../core.js';
import { cabinOf, fit, dialsOf, clusterOf, keysOf, sweep, wheelRoom } from '../cabins.js';
import { mirrorsOf, wipersOf } from '../fittings.js';
import { Kit, sheet, rbox, pillow, lathe, tube, rounded, plate, sideSkin, doorOf, outline, points, partsOf } from './shapes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  FONT = 'Overpass,"Segoe UI",Arial,sans-serif',
  TAU = Math.PI * 2;
const css = (c, k = 1) => `rgb(${c.map(v => Math.round(255 * clamp(v * k) ** (1 / 2.2))).join()})`;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)),
  dim = (a, k) => a.map(v => v * k),
  tone = c => (c[0] + c[1] + c[2]) / 3;

/* ---------- materials, shared by every car ---------- */
/** Turns a height picture into the bumps a light needs. */
function bumps(n, height, strong) {
  const D = new Uint8Array(n * n * 4),
    at = (x, y) => height[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (at(x - 1, y) - at(x + 1, y)) * strong,
        b = (at(x, y - 1) - at(x, y + 1)) * strong,
        l = 1 / Math.hypot(a, b, 1),
        k = (y * n + x) * 4;
      D[k] = (a * l * 0.5 + 0.5) * 255;
      D[k + 1] = (b * l * 0.5 + 0.5) * 255;
      D[k + 2] = (l * 0.5 + 0.5) * 255;
      D[k + 3] = 255;
    }
  const t = new THREE.DataTexture(D, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
/** Leather: small cells with a crease between them. */
function hide(n = 256, cells = 26) {
  let s = 7;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    P = [...Array(cells * cells)].map(() => [R(), R(), R()]),
    H = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * cells,
        v = (y / n) * cells,
        i = Math.floor(u),
        j = Math.floor(v);
      let a = 9,
        b = 9,
        lift = 0;
      for (let q = -1; q <= 1; q++)
        for (let p = -1; p <= 1; p++) {
          const c = P[((j + q + cells) % cells) * cells + ((i + p + cells) % cells)],
            d = Math.hypot(i + p + c[0] - u, j + q + c[1] - v);
          if (d < a) {
            b = a;
            a = d;
            lift = c[2];
          } else if (d < b) b = d;
        }
      H[y * n + x] = Math.min(1, (b - a) * 3.2) * (0.7 + 0.3 * lift);
    }
  return bumps(n, H, 1.5);
}
const weave = (n = 128, k = 16) =>
  bumps(
    n,
    Float32Array.from({ length: n * n }, (_, i) => {
      const x = ((i % n) / n) * k,
        y = (Math.floor(i / n) / n) * k,
        over = (Math.floor(x) + Math.floor(y)) % 2;
      return over ? Math.sin((x % 1) * Math.PI) : Math.sin((y % 1) * Math.PI) * 0.75;
    }),
    1.5,
  );
const drawn = (w, h, f, repeat = true) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const TRIMS = {
  wood: ['#6b3d1d', '#3c1f0d', 0.32],
  walnut: ['#4b2a14', '#241207', 0.24],
  paint: null,
  dark: ['#1b1c1f', '#141518', 0.55],
  black: ['#0c0c0d', '#070708', 0.2],
  alu: ['#a9adb2', '#94989e', 0.35, 0.9],
  chrome: ['#c9ccd0', '#b5b9be', 0.16, 1],
  engine: ['#b5b8bd', '#8c9096', 0.25, 1],
  carbon: ['#17181a', '#26282c', 0.18],
};
function trimPicture(kind) {
  const [a, b] = TRIMS[kind] || TRIMS.dark;
  return drawn(512, 256, (x, w, h) => {
    x.fillStyle = a;
    x.fillRect(0, 0, w, h);
    let s = 3;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (/wood|walnut/.test(kind))
      for (let i = 0; i < 150; i++) {
        x.strokeStyle = R() < 0.7 ? b : '#8a5528';
        x.globalAlpha = 0.08 + R() * 0.3;
        x.lineWidth = 0.6 + R() * 2.6;
        const y = R() * h,
          k = 1 + Math.floor(R() * 2),
          p = R() * 6,
          m = 3 + R() * 12;
        for (const o of [-h, 0, h]) {
          x.beginPath();
          for (let q = 0; q <= w; q += 8) x.lineTo(q, y + o + Math.sin((q / w) * TAU * k + p) * m + Math.sin((q / w) * TAU * 3 + p * 2) * m * 0.3);
          x.stroke();
        }
      }
    else if (kind === 'carbon') {
      const c = 16;
      for (let j = 0; j < h / c; j++)
        for (let i = 0; i < w / c; i++) {
          const up = (i + j) % 4 < 2,
            g = x.createLinearGradient(i * c, j * c, up ? i * c + c : i * c, up ? j * c : j * c + c);
          g.addColorStop(0, '#101113');
          g.addColorStop(0.5, up ? '#34373c' : '#24262a');
          g.addColorStop(1, '#0e0f10');
          x.fillStyle = g;
          x.fillRect(i * c, j * c, c, c);
        }
    } else if (kind === 'engine') {
      const c = 32;
      for (let j = 0; j < h / c; j++)
        for (let i = 0; i < w / c; i++)
          for (let r = c * 0.72; r > 1; r -= 1.4) {
            x.strokeStyle = r % 2.8 < 1.4 ? '#d3d6da' : '#7f848a';
            x.lineWidth = 0.8;
            x.globalAlpha = 0.5;
            x.beginPath();
            x.arc(i * c + c / 2, j * c + c / 2, r, 0, TAU);
            x.stroke();
          }
    } else
      for (let i = 0; i < 500; i++) {
        x.strokeStyle = R() < 0.5 ? b : a;
        x.globalAlpha = 0.25;
        x.lineWidth = 1;
        const y = R() * h;
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(w, y);
        x.stroke();
      }
    x.globalAlpha = 1;
  });
}
let SHOP = null;
function shop() {
  if (SHOP) return SHOP;
  const inner = (o, key, more = {}) =>
      bend(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), 'FLIPY', {
        key: 'room' + key,
        noHook: true,
        fill: 2.6,
        room: true,
        ...more,
      }),
    grain = hide(),
    cloth = weave(),
    k = (t, s) => {
      t = t.clone();
      t.repeat.set(s, s);
      t.needsUpdate = true;
      return t;
    };
  SHOP = {
    pad: inner({ normalMap: k(grain, 1), normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.62 }, 'pad'),
    hard: inner({ normalMap: k(grain, 2.2), normalScale: new THREE.Vector2(0.22, 0.22), roughness: 0.55 }, 'pad'),
    cloth: inner({ normalMap: k(cloth, 2.6), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.95 }, 'pad'),
    metal: inner({ metalness: 1, roughness: 0.2 }, 'metal', { fill: 1.6 }),
    gloss: inner({ roughness: 0.16 }, 'metal'),
    plain: inner({ roughness: 0.8 }, 'metal'),
    shell: bend(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45 }), 'FLIPY', { key: 'fit', noHook: true }),
    chrome: bend(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.14, metalness: 1 }), 'FLIPY', {
      key: 'fit',
      noHook: true,
    }),
    trims: {},
  };
  return SHOP;
}
function trimOf(kind) {
  const S = shop();
  if (S.trims[kind]) return S.trims[kind];
  const [, , rough, metal = 0] = TRIMS[kind] || TRIMS.dark;
  return (S.trims[kind] = bend(
    new THREE.MeshStandardMaterial({ map: trimPicture(kind), vertexColors: true, side: THREE.DoubleSide, roughness: rough, metalness: metal }),
    'FLIPY',
    { key: 'roomtrim', noHook: true, fill: 2.4, room: true },
  ));
}

/* ---------- printed faces ---------- */
const SCALES = {
  speed: u => (u === 'mph' ? [0, 140, 20, 'MPH'] : [0, 240, 20, 'km/h']),
  rev: () => [0, 8, 1, 'r/min ×1000'],
  fuel: () => [0, 1, 0.5, 'FUEL'],
  temp: () => [0, 1, 0.5, 'TEMP'],
  oil: () => [0, 1, 0.5, 'OIL'],
  volt: () => [0, 1, 0.5, 'VOLT'],
  clock: () => [0, 12, 1, ''],
};
const ENDS = { fuel: ['E', 'F'], temp: ['C', 'H'], oil: ['L', 'H'], volt: ['8', '16'] };
/** Where each face lies on the picture: [x, y, size] in pixels of 1024. */
const CELLS = {
  speed: [0, 0, 512],
  rev: [512, 0, 512],
  fuel: [0, 512, 256],
  temp: [256, 512, 256],
  oil: [512, 512, 256],
  volt: [768, 512, 256],
  clock: [0, 768, 256],
};
function face(x, kind, unit, ink, pale) {
  const [X, Y, S] = CELLS[kind],
    c = S / 2,
    [lo, hi, step, label] = SCALES[kind](unit),
    big = S > 300,
    g = x.createRadialGradient(c, c * 0.9, S * 0.05, c, c, S * 0.5);
  x.save();
  x.translate(X, Y);
  g.addColorStop(0, pale ? '#a89d84' : '#17191c');
  g.addColorStop(1, pale ? '#8f846c' : '#090a0b');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  x.translate(c, c);
  const at = v => sweep(v, lo, hi),
    dark = pale ? '#0d0a07' : ink,
    R = S * 0.5,
    line = (a, r0, r1, w, col) => {
      x.strokeStyle = col;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(Math.cos(a) * r0 * R, -Math.sin(a) * r0 * R);
      x.lineTo(Math.cos(a) * r1 * R, -Math.sin(a) * r1 * R);
      x.stroke();
    };
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  if (kind === 'clock') {
    for (let i = 0; i < 60; i++) line((i / 60) * TAU, i % 5 ? 0.86 : 0.76, 0.92, i % 5 ? 2 : 5, dark);
    x.fillStyle = dark;
    x.font = `600 ${S * 0.13}px ${FONT}`;
    for (const [t, a] of [
      ['12', 0.25],
      ['3', 0],
      ['6', -0.25],
      ['9', 0.5],
    ])
      x.fillText(t, Math.cos(a * TAU) * R * 0.58, -Math.sin(a * TAU) * R * 0.58);
    x.restore();
    return;
  }
  x.strokeStyle = dark;
  x.lineWidth = S * 0.006;
  x.beginPath();
  x.arc(0, 0, R * 0.92, -at(lo), -at(hi));
  x.stroke();
  const red = kind === 'rev' ? [6.2, 8] : kind === 'temp' ? [0.85, 1] : kind === 'fuel' ? [0, 0.12] : null;
  if (red) {
    x.strokeStyle = '#d2301c';
    x.lineWidth = S * 0.03;
    x.beginPath();
    x.arc(0, 0, R * 0.885, -at(red[0]), -at(red[1]));
    x.stroke();
  }
  const fine = kind === 'speed' ? 4 : kind === 'rev' ? 5 : 4;
  for (let i = 0; i <= Math.round((hi - lo) / step) * fine; i++) {
    const v = lo + (i * step) / fine,
      main = i % fine === 0,
      half = i % fine === fine / 2;
    line(at(v), main ? 0.77 : half ? 0.82 : 0.86, 0.92, S * (main ? 0.012 : 0.006), dark);
    if (main && big) {
      x.fillStyle = dark;
      x.font = `600 ${S * (hi > 99 ? 0.066 : 0.09)}px ${FONT}`;
      const a = at(v);
      x.fillText(String(Math.round(v)), Math.cos(a) * R * 0.63, -Math.sin(a) * R * 0.63 + S * 0.006);
    }
  }
  x.fillStyle = dark;
  if (ENDS[kind]) {
    x.font = `700 ${S * 0.13}px ${FONT}`;
    for (const [t, v] of [
      [ENDS[kind][0], lo],
      [ENDS[kind][1], hi],
    ]) {
      const a = at(v);
      x.fillText(t, Math.cos(a) * R * 0.55, -Math.sin(a) * R * 0.5);
    }
  }
  x.globalAlpha = 0.75;
  x.font = `500 ${S * (big ? 0.042 : 0.095)}px ${FONT}`;
  x.fillText(label, 0, R * (big ? 0.36 : 0.62));
  x.globalAlpha = 1;
  x.restore();
}
/** Seven bars for one figure: no fonts, so a new speed never makes the browser look one up while driving. */
const BARS = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
function figure(x, n, X, Y, w, h, on, off) {
  const t = w * 0.17,
    s = [
      [t, 0, w - 2 * t, t],
      [0, t * 0.7, t, h / 2 - t],
      [w - t, t * 0.7, t, h / 2 - t],
      [t, h / 2 - t / 2, w - 2 * t, t],
      [0, h / 2 + t * 0.3, t, h / 2 - t],
      [w - t, h / 2 + t * 0.3, t, h / 2 - t],
      [t, h - t, w - 2 * t, t],
    ];
  s.forEach(([a, b, c, d], i) => {
    const lit = n !== null && BARS[n][i] === '1';
    if (!lit && !off) return;
    x.fillStyle = lit ? on : off;
    const k = (h - b) * 0.12;
    x.beginPath();
    x.moveTo(X + a + k, Y + b);
    x.lineTo(X + a + c + k, Y + b);
    x.lineTo(X + a + c + k - d * 0.12, Y + b + d);
    x.lineTo(X + a + k - d * 0.12, Y + b + d);
    x.fill();
  });
}

/* ---------- the cabin ---------- */
/** The mesh without the triangles whose middle, or with `all` whose every corner, lies where `drop` says. */
const cutBy = (q, drop, all) => {
  const P = points(q.geometry),
    I = q.geometry.index.array,
    out = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3,
      b = I[t + 1] * 3,
      c = I[t + 2] * 3;
    if (
      all
        ? ![a, b, c].every(k => drop(P[k], P[k + 1], P[k + 2]))
        : !drop((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)
    )
      out.push(I[t], I[t + 1], I[t + 2]);
  }
  const g = new THREE.BufferGeometry();
  for (const k in q.geometry.attributes) g.setAttribute(k, q.geometry.attributes[k]);
  g.setIndex(out);
  return g;
};

/** Parts of a model that can lie inside as well as outside. */
const LOOSE = /^(misc|int|trim|steer)/;

export class Cabin {
  constructor(player, m) {
    this.p = player;
    this.m = m;
    const { M, C, grp } = m,
      c = (this.c = cabinOf(m.id)),
      f = (this.f = fit(M, c, C.eye));
    void c;
    this.root = new THREE.Group();
    grp.add(this.root);
    this.moving = [];
    this.needles = [];
    // The door cards follow the car's own inner skin, or stand a hand's width inside the outer one where the model has none.
    const area = { z0: f.face - 0.06, z1: f.eye[2] + 0.36, y0: f.floor + 0.02, y1: M.windshield.lo[1] + 0.25, from: 0.34, far: true },
      wide = Math.min(M.int.hi[0], M.dim[0] / 2 - 0.08);
    this.doors = [-1, 1].map(s => {
      const A = sideSkin(m.int, s, area),
        B = sideSkin(
          m.ext.filter(q => /paint|misc/.test(q.name)),
          s,
          area,
        );
      for (let k = 0; k < A.D.length; k++) A.D[k] = Number.isFinite(B.D[k]) ? Math.max(A.D[k], B.D[k] - 0.13) : A.D[k];
      return doorOf(A, wide - 0.01, M.windshield.lo[1] - 0.03);
    });
    f.half = Math.max(f.half, ...this.doors.map(d => d.x(f.face, f.top - 0.1) + 0.02));
    // How far the body stands out from the door card at the window's lower edge.
    this.sill = this.doors.map((d, i) => {
      const s = i ? 1 : -1,
        L = [];
      for (const q of m.ext) {
        if (/glass|lens/.test(q.name)) continue;
        const P = q.geometry.getAttribute('position');
        for (let k = 0; k < P.count; k++) {
          const z = P.getZ(k),
            y = P.getY(k),
            x = P.getX(k) * s;
          if (z < f.face + 0.1 || z > f.eye[2] || x < 0.4) continue;
          const b = d.belt(z);
          if (y > b - 0.03 && y < b + 0.03) L.push(x - d.x(z, b - 0.03));
        }
      }
      L.sort((a, b) => a - b);
      return clamp((L[Math.floor(L.length * 0.6)] ?? 0.08) - 0.02, 0.045, 0.16);
    });
    this.strip();
    this.inside(false);
  }
  /** The parts themselves are made when somebody first sits down: leafing through the showroom stays quick. */
  furnish() {
    const { M } = this.m,
      f = this.f,
      S = shop();
    void M;
    const kit = new Kit(),
      low = f.floor,
      high = f.top;
    // Light comes in through the glass, so the footwell and whatever faces down is darker.
    kit.ao = (v, n) => clamp(0.42 + 0.58 * clamp((v.y - low) / (high - low)) + n.y * 0.1, 0.25, 1) * (v.y < high - 0.27 && v.z < f.face + 0.12 ? 0.55 : 1);
    this.dashboard(kit);
    this.cluster(kit);
    this.stack(kit);
    this.floor(kit);
    this.console(kit);
    this.seats(kit);
    this.doorCards(kit);
    const mats = { ...S, trim: this.trimMat, keys: this.keyMat, faces: this.faceMat, screen: this.screenMat, glass: this.coverMat };
    for (const q of kit.meshes(mats)) {
      if (q.name === 'keys') this.keys = q;
      if (q.name === 'glass') q.renderOrder = 2;
      q.castShadow = q.name === 'pad' || q.name === 'cloth';
      this.root.add(q);
    }
    this.column(this.room());
    this.made = true;
    this.m.up = this.keys;
  }
  /** How far the wheel has to stand off the dashboard, measured against what has just been built. */
  room() {
    const { f, m } = this;
    if (!m.tilt) return 0;
    const back = new THREE.Matrix4().compose(m.steer.position, m.tilt.quaternion, V(1, 1, 1)).invert(),
      v = V(0, 0, 0),
      P = [],
      take = q => {
        const g = points(q.geometry);
        for (let i = 0; i < g.length; i += 3) {
          v.set(g[i], g[i + 1], g[i + 2]).applyMatrix4(back);
          if (v.z < 0.12 && v.z > -0.12 && Math.hypot(v.x, v.y) > 0.05) P.push(v.x, v.y, v.z);
        }
      };
    for (const q of [...this.root.children.filter(q => q.isMesh), ...m.int.filter(q => q.visible)]) take(q);
    return wheelRoom(P, { r: f.wheel.r + 0.004, rim: 0.0155, eye: v.set(...f.eye).applyMatrix4(back).z });
  }
  /** The model's own coarse dashboard, wheel, front seats and door cards make room. From outside they stay. */
  strip() {
    const { m, f } = this,
      { M } = m,
      half = M.int.hi[0],
      zf = M.windshield.lo[2] - 0.12;
    const drop = (x, y, z) => {
      const a = Math.abs(x),
        d = this.doors[x < 0 ? 0 : 1],
        belt = d.belt(z);
      if (y < f.floor + 0.05 && z < f.eye[2] + 0.32 && a < half - 0.02) return true;
      if (
        z < f.wheel.z + 0.04 &&
        z > zf &&
        y <
          (a > f.half - 0.12
            ? f.top - (/marquise|bantam/.test(m.id) ? -0.03 : 0.06)
            : M.windshield.lo[1] + (z < f.face ? (m.id === 'hauler' ? 0.12 : 0.035) : 0.05)) &&
        a < half + 0.02
      )
        return true;
      if (
        z >= f.face &&
        z < f.eye[2] + 0.36 &&
        (y < belt || (z > f.eye[2] - 0.2 && y < f.eye[1] + 0.05)) &&
        a < d.x(z, Math.min(y, belt)) - (y > belt - 0.02 ? 0.17 : 0.05)
      )
        return true;
      return z > f.face - 0.08 && z < f.eye[2] + 0.36 && y < belt + 0.012 && a < d.x(z, y) + 0.05;
    };
    this.old = [...m.int, ...m.ext.filter(q => LOOSE.test(q.name))].map(q => ({ q, full: q.geometry, cut: cutBy(q, drop) }));
  }
  inside(on) {
    this.on = on;
    if (on && !this.made) this.furnish();
    this.root.visible = on;
    for (const o of this.old) o.q.geometry = on ? o.cut : o.full;
    if (this.m.un) this.m.un.visible = !on;
    if (this.rim) this.rim.visible = on;
    if (this.shroud) this.shroud.visible = on;
    for (const q of this.m.paint) if (q.userData.U.uRoom) q.userData.U.uRoom.value = on ? 1 : 0;
  }

  dashboard(kit) {
    const { f, c, m } = this,
      { top, face, half, floor } = f,
      gl = m.gl,
      trim = c.trim === 'paint' ? 'black' : c.trim,
      lip = 0.05;
    this.trimMat = trimOf(trim);
    this.trimTone = c.trim === 'paint' ? m.C.paint || [0.3, 0.3, 0.3] : null;
    // One moulded surface: it swells over the dials and in the middle, and draws back between.
    const P = f.panel,
      S = f.stack,
      ease = t => {
        t = clamp(t);
        return t * t * t * (t * (6 * t - 15) + 10);
      },
      swell = (x, c, w, soft) => ease(1 - (Math.abs(x - c) - w) / soft),
      over = x => swell(x, P.x, P.w / 2 - 0.02, 0.13),
      hole = x => swell(x, P.x, P.w / 2 + 0.004, 0.03),
      brow = x => swell(x, P.x, P.w / 2 - 0.02, 0.11),
      mid = x => swell(x, S.x, S.w / 2 + 0.004, 0.085),
      out = x => 1 - (1 - over(x)) * (1 - mid(x));
    const high = P.y + P.h / 2 + 0.03,
      front = x => gl.a + gl.b * gl.y0 + gl.c * x * x - 0.035,
      crown = x => top + 0.012 * (1 - (x / half) ** 2) + Math.max(0, high - top - 0.008) * over(x),
      bow = x => face + 0.03 * Math.abs(x / half) ** 4 + 0.036 * out(x),
      sill = P.y - P.h / 2 - 0.012;
    const across = (name, prof, color, nu = 132) => {
      const n = prof(0).length - 1;
      kit.add(
        name,
        sheet(nu, n, (a, b) => {
          const x = lerp(-half, half, a),
            [z, y] = prof(x)[Math.round(b * n)];
          return [x, y, z];
        }),
        { color },
      );
    };
    // The padded top runs from under the glass, over the brow and back under it. Over the dials the brow reaches out to shade them.
    across(
      'pad',
      x => {
        const z = bow(x),
          y = crown(x),
          k = hole(x),
          z0 = Math.min(front(x), z - 0.12),
          r = z + 0.03 * brow(x);
        return rounded(
          [
            [z0, Math.min(gl.y0 - 0.008, y + 0.012)],
            [lerp(z0, z, 0.4), lerp(gl.y0, y, 0.75), 0.09],
            [r - 0.02, y, 0.06],
            [r + 0.024, y - 0.018, 0.02],
            [r + 0.012, y - lerp(lip, 0.03, k) + 0.004, 0.012],
            [z - 0.014 - 0.03 * k, y - lerp(lip, 0.03, k) - 0.002],
          ],
          7,
        );
      },
      c.dash,
    );
    // Behind the dials the strip steps back out of sight.
    across(
      'trim',
      x => {
        const k = hole(x),
          z = bow(x) - 0.06 * k,
          y = crown(x) - lip;
        return rounded(
          [
            [z - 0.014, y],
            [z, y - 0.006, 0.006],
            [z + 0.003, y - 0.033, 0.03],
            [z, y - 0.06, 0.006],
            [z - 0.014, y - 0.066],
          ],
          4,
        );
      },
      this.trimTone || [1, 1, 1],
    );
    const y1 = lip + 0.066,
      base = Math.max(floor + 0.16, top - y1 - 0.2),
      slope = (this.slope = 0.16);
    across(
      'pad',
      x => {
        const k = hole(x),
          m_ = mid(x),
          z = bow(x),
          y = lerp(crown(x) - y1, Math.min(crown(x) - y1, sill), k),
          b = lerp(base, Math.max(floor + 0.13, top - y1 - S.h - 0.035), m_),
          run = (y - b) * slope;
        return rounded(
          [
            [z - 0.016 - 0.03 * k, y + 0.003],
            [z + 0.012, y - 0.008, 0.01],
            [lerp(z + 0.016, z + 0.012 + ((y - b) / 2 - 0.03) * slope, m_), (y + b) / 2 + 0.03, 0.07],
            [lerp(z - 0.035, z + 0.012 + run, m_), b, 0.07],
            [lerp(z - 0.17, z - 0.02, m_), b - 0.04],
          ],
          7,
        );
      },
      c.low,
    );
    // Stitching along the brow, a bright line under the strip.
    const row = (dy, dz) =>
        [...Array(121)].map((_, i) => {
          const x = lerp(-half + 0.02, half - 0.02, i / 120);
          return [x, crown(x) + dy, bow(x) + 0.03 * brow(x) + dz];
        }),
      thread = tone(c.dash) > 0.2 ? dim(c.dash, 0.45) : mix(c.dash, c.seat, 0.75).map(v => Math.max(v, 0.16));
    if (!/thin/.test(c.wheel)) kit.seam('plain', row(0.0004, -0.045), thread);
    this.bow = bow;
    this.crown = crown;
    // Vents at both ends, a glovebox, the car's name.
    const y = x => crown(x) - lip - 0.033,
      ends = Math.min(half - 0.085, ...this.doors.map(d => d.x(face + 0.06, top - 0.07) - 0.075));
    if (c.vents !== 'none') {
      this.vent(kit, ends, y(ends), bow(ends), c.vents);
      if (f.panel.x - f.panel.w / 2 > -ends + 0.085) this.vent(kit, -ends, y(ends), bow(ends), c.vents);
    }
    const g0 = f.stack.x + f.stack.w / 2 + 0.1,
      g1 = half - 0.06,
      gx = (g0 + g1) / 2,
      gw = g1 - g0,
      gy = crown(gx) - y1 - 0.062;
    if (gw > 0.2) {
      kit.add('plain', rbox(gw + 0.007, 0.099, 0.012, 0.012), { at: [gx, gy, bow(gx) + 0.008], turn: [-0.06, 0, 0], color: [0.006, 0.006, 0.006] });
      kit.add('pad', rbox(gw, 0.092, 0.018, 0.011), { at: [gx, gy, bow(gx) + 0.009], turn: [-0.06, 0, 0], color: c.low });
      kit.add('metal', rbox(0.055, 0.013, 0.012, 0.005), { at: [gx, gy + 0.03, bow(gx) + 0.021], color: [0.6, 0.61, 0.63] });
      kit.add(
        'metal',
        lathe(
          [
            [0, 0.004],
            [0.006, 0.004],
            [0.007, 0],
          ],
          20,
        ),
        { at: [gx + 0.045, gy + 0.03, bow(gx) + 0.019], color: [0.6, 0.61, 0.63] },
      );
    }
    // The car's name in metal script on the strip.
    const sx = Math.min(gx + gw * 0.12, ends - 0.16);
    this.name = [sx, y(sx), bow(sx) + 0.0052];
  }
  /** An air vent with slats that stand open. */
  vent(kit, x, y, z, kind, w = kind === 'slot' ? 0.13 : 0.088, h = kind === 'slot' ? 0.026 : 0.05) {
    const black = [0.02, 0.02, 0.021],
      dark = [0.004, 0.004, 0.004];
    if (kind === 'round') {
      const r = 0.029;
      kit.add(
        'metal',
        lathe(
          [
            [r - 0.003, 0],
            [r - 0.002, 0.007],
            [r + 0.001, 0.009],
            [r + 0.004, 0.006],
            [r + 0.005, -0.004],
          ],
          36,
        ),
        { at: [x, y, z], color: [0.75, 0.76, 0.78] },
      );
      kit.add('plain', new THREE.CircleGeometry(r, 32), { at: [x, y, z + 0.0006], color: dark });
      for (let i = -2; i <= 2; i++) {
        const d = i * 0.0105,
          l = 2 * Math.sqrt(Math.max(0, (r - 0.003) ** 2 - d * d));
        kit.add('hard', rbox(l, 0.0016, 0.012, 0.0007, 1), { at: [x, y + d, z + 0.003], turn: [0.35, 0, 0], color: black });
      }
      kit.add('hard', rbox(0.0022, r * 1.9, 0.004, 0.001, 1), { at: [x, y, z + 0.0085], color: black });
      kit.add(
        'hard',
        lathe(
          [
            [0, 0.012],
            [0.005, 0.0115],
            [0.006, 0.006],
          ],
          18,
        ),
        { at: [x, y, z], color: black },
      );
      return;
    }
    for (const [sx, sy, bw, bh] of [
      [0, h / 2 + 0.003, w + 0.012, 0.006],
      [0, -h / 2 - 0.003, w + 0.012, 0.006],
      [-w / 2 - 0.003, 0, 0.006, h],
      [w / 2 + 0.003, 0, 0.006, h],
    ])
      kit.add('hard', rbox(bw, bh, 0.012, 0.0022, 2), { at: [x + sx, y + sy, z + 0.003], color: dim(black, 1.5) });
    kit.add('plain', new THREE.PlaneGeometry(w, h), { at: [x, y, z + 0.0006], color: dark });
    const n = kind === 'slot' ? 2 : 4;
    for (let i = 0; i < n; i++)
      kit.add('hard', rbox(w, 0.0018, 0.013, 0.0008, 1), { at: [x, y - h / 2 + (h * (i + 0.5)) / n, z + 0.0045], turn: [0.38, 0, 0], color: dim(black, 1.7) });
    for (let i = 0; i < 5; i++)
      kit.add('plain', rbox(0.0014, h, 0.005, 0.0005, 1), { at: [x - w / 2 + (w * (i + 0.5)) / 5, y, z - 0.0015 + 0.003], color: black });
    kit.add('metal', rbox(0.01, 0.0055, 0.006, 0.002, 2), { at: [x, y, z + 0.012], color: [0.55, 0.56, 0.58] });
  }

  cluster(kit) {
    const { f, c, m, p } = this,
      P = f.panel,
      K = clusterOf(c),
      z = P.z + 0.004,
      T = new THREE.Matrix4().compose(V(P.x, P.y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-f.tilt, 0, 0)), V(1, 1, 1)),
      add = (n, g, o = {}) => kit.add(n, g, { ...o, m: T });
    this.ink = m.C.dash;
    this.pale = /cab|bantam/.test(m.id);
    this.panelAt = T;
    // The hood over the dials: one arch, a wide brow, or a tunnel for each dial.
    const black = [0.012, 0.012, 0.013],
      deep = 0.05,
      shell = (cx, cy, w, h, r, out, name = 'pad', color = c.dash) => {
        const ring = (k, grow) => {
          const s = new THREE.Shape(),
            W = w / 2 + grow,
            H = h / 2 + grow,
            R = Math.min(r + grow, W, H),
            pts = [];
          void s;
          const corner = (x, y, a) => {
            for (let i = 0; i <= 8; i++) {
              const t = a + ((i / 8) * Math.PI) / 2;
              pts.push([cx + x + Math.cos(t) * R, cy + y + Math.sin(t) * R, k]);
            }
          };
          corner(W - R, H - R, 0);
          corner(-W + R, H - R, Math.PI / 2);
          corner(-W + R, -H + R, Math.PI);
          corner(W - R, -H + R, Math.PI * 1.5);
          pts.push(pts[0]);
          return pts;
        };
        // Inside wall, rolled lip, outside wall. The lower lip stands back so the wheel does not hide the dials.
        const L = [
            [-0.012, 0],
            [out * 0.5, 0.001],
            [out - 0.004, 0.002],
            [out, 0.006],
            [out - 0.002, 0.011],
            [out - 0.012, 0.0145],
            [-0.02, 0.0155],
            [-deep, 0.004],
          ].map(([k, g]) => ring(k, g)),
          n = L[0].length - 1;
        add(
          name,
          sheet(n, L.length - 1, (a, b) => {
            const q = L[Math.round(b * (L.length - 1))][Math.round(a * n)],
              down = clamp((cy - q[1]) / (h / 2));
            return [q[0], q[1], q[2] > 0 ? q[2] * (1 - 0.72 * down) : q[2]];
          }),
          { color },
        );
      };
    const dials = dialsOf(c);
    if (c.hood === 'pods' && !K.flat) {
      for (const d of dials.filter(d => d.r > 0.04)) shell(d.x, d.y, d.r * 2.02, d.r * 2.02, d.r, 0.03, 'hard', black);
      shell(0, 0, P.w + 0.012, P.h + 0.008, 0.045, 0.012, 'hard', black);
    } else shell(0, 0, P.w + 0.016, P.h + 0.012, c.hood === 'arch' ? 0.055 : 0.035, 0.022, 'hard', black);
    add('hard', plate(P.w + 0.03, P.h + 0.026, c.hood === 'arch' ? 0.06 : 0.04), { at: [0, 0, -0.011], color: black });
    if (K.flat) {
      this.screenMat = bend(new THREE.MeshBasicMaterial({ map: p.gc.t, toneMapped: false }), 'FLIPY', {
        key: 'scr',
        noHook: true,
        uniforms: p.scrU,
        fpars: 'uniform float uScr;',
        color: 'diffuseColor.rgb*=uScr;',
      });
      add('screen', plate(P.w - 0.012, P.h - 0.014, 0.01), { at: [0, 0, -0.006], uv: 'own' });
      add('gloss', rbox(P.w + 0.004, 0.0035, 0.008, 0.0015, 1), { at: [0, P.h / 2 - 0.005, -0.006], color: black });
    }
    const paper = document.createElement('canvas');
    paper.width = paper.height = 1024;
    this.paper = paper;
    this.paperT = new THREE.CanvasTexture(paper);
    this.paperT.colorSpace = THREE.SRGBColorSpace;
    this.paperT.anisotropy = 16;
    this.glow = { value: 0 };
    this.faceMat = bend(new THREE.MeshStandardMaterial({ map: this.paperT, roughness: 0.75 }), 'FLIPY', {
      key: 'roomface',
      noHook: true,
      fill: 3.2,
      uniforms: { uGlowF: this.glow },
      fpars: 'uniform float uGlowF;',
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*uGlowF;',
    });
    this.coverMat = bend(new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.08, transparent: true, opacity: 0.07, depthWrite: false }), 'FLIPY', {
      key: 'roomcover',
      noHook: true,
    });
    this.needleMat = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'FLIPY', {
      key: 'roomneedle',
      noHook: true,
      fill: 3.4,
      uniforms: { uGlowF: this.glow },
      fpars: 'uniform float uGlowF;',
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(.35+uGlowF);',
    });
    if (!K.flat)
      for (const d of dials) {
        const [X, Y, S] = CELLS[d.kind],
          uv = (v, a, b) => [(X + 2 + a * (S - 4)) / 1024, 1 - (Y + 2 + (1 - b) * (S - 4)) / 1024],
          r = d.r,
          ring = /muscle|cab|bantam|rod|pony|hoshi|marquise|sedan|wagon/.test(m.id);
        add('faces', new THREE.CircleGeometry(r * 0.94, 48), { at: [d.x, d.y, -0.0075], uv });
        add(
          'plain',
          lathe(
            [
              [r * 0.945, -0.008],
              [r * 0.955, 0.004],
            ],
            48,
          ),
          { at: [d.x, d.y, 0], color: black },
        );
        add(
          ring ? 'metal' : 'gloss',
          lathe(
            [
              [r * 0.93, 0.002],
              [r * 0.945, 0.0055],
              [r * 0.975, 0.0068],
              [r, 0.0045],
              [r * 1.005, -0.004],
            ],
            56,
          ),
          { at: [d.x, d.y, 0], color: ring ? [0.8, 0.81, 0.83] : [0.03, 0.03, 0.032] },
        );
        add('glass', new THREE.CircleGeometry(r * 0.94, 32), { at: [d.x, d.y, 0.003] });
        // The needle stands clear of its face and throws a shadow on it.
        const k = new Kit(),
          red = this.pale ? [0.55, 0.05, 0.02] : [0.95, 0.16, 0.03],
          hand = (l, w, z) => {
            k.add(
              'n',
              sheet(1, 1, (a, b) => [lerp(-r * 0.16, l, a), (b - 0.5) * lerp(w, w * 0.35, a), z]),
              { color: red },
            );
          };
        if (d.kind === 'clock') {
          hand(r * 0.68, r * 0.05, 0.002);
        } else hand(r * 0.8, r * 0.055, 0.002);
        k.add(
          'n',
          lathe(
            [
              [0, 0.0052],
              [r * 0.1, 0.005],
              [r * 0.13, 0.0035],
              [r * 0.13, 0],
            ],
            24,
          ),
          { color: [0.015, 0.015, 0.016] },
        );
        const q = k.meshes({ n: this.needleMat })[0],
          pin = new THREE.Group();
        pin.applyMatrix4(T);
        q.position.set(d.x, d.y, -0.006);
        q.castShadow = false;
        pin.add(q);
        this.root.add(pin);
        this.needles.push({ q, kind: d.kind, at: 0 });
      }
    // Tell-tales sit in a small window between the dials.
    this.tells = ['left', 'high', 'belt', 'right'].map((id, i) => {
      const q = new THREE.Mesh(
        new THREE.CircleGeometry(0.0034, 16),
        bend(new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }), 'FLIPY', { key: 'roomtell', noHook: true }),
      );
      q.position.set((i - 1.5) * 0.016, P.h / 2 - 0.0085, -0.004);
      const g = new THREE.Group();
      g.applyMatrix4(T);
      g.add(q);
      this.root.add(g);
      return { id, m: q.material };
    });
    if (/pods|five/.test(c.cluster)) this.tells.forEach((t, i) => 0);
  }

  stack(kit) {
    const { f, c, p } = this,
      S = f.stack,
      x = S.x,
      top = this.crown(x) - 0.05,
      h2 = S.h / 2,
      y = top - 0.066 - 0.016 - h2,
      z = this.bow(x) + 0.0165 + (h2 + 0.012) * this.slope,
      T = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan(this.slope), 0, 0)), V(1, 1, 1)),
      add = (n, g, o = {}) => kit.add(n, g, { ...o, m: T });
    this.stackAt = T;
    if (c.vents !== 'none') {
      const v = c.vents === 'slot' ? 0.082 : S.w / 2 - 0.018;
      for (const s of [-1, 1])
        this.vent(kit, x + s * (c.vents === 'round' ? 0.04 : S.w * 0.25), top - 0.033, this.bow(x) + 0.002, c.vents, v, c.vents === 'slot' ? 0.024 : 0.044);
    }
    // Only the radio has a dark front of its own; knobs and switches sit in the padding.
    add('gloss', rbox(S.w * 0.98, S.h * 0.285, 0.007, 0.0034, 4), { at: [0, S.h * (0.5 - 0.147), -0.0051], color: [0.014, 0.014, 0.015] });
    // Every key is a cap of its own. Its print comes from one picture, which also tells a click what was hit.
    this.keyMat = bend(
      new THREE.MeshStandardMaterial({ map: p.uc.t, emissiveMap: p.uc.t, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
      'FLIPY',
      { key: 'roomkeys', noHook: true, fill: 2.6 },
    );
    const W = S.w,
      H = S.h,
      spot = (u, v) => [(u - 0.5) * W, (0.5 - v) * H],
      uv = (k, inset) => (v, a, b) => [k.x + k.w * (inset + a * (1 - 2 * inset)), 1 - (k.y + k.h * (1 - (inset + b * (1 - 2 * inset))))],
      knobs = {};
    for (const k of keysOf()) {
      if (k.knob) {
        const n = knobs[k.knob] || (knobs[k.knob] = { x0: 1, x1: 0, y: k.y, h: k.h });
        n.x0 = Math.min(n.x0, k.x);
        n.x1 = Math.max(n.x1, k.x + k.w);
        continue;
      }
      const w = k.w * W - 0.002,
        h = k.h * H - 0.002,
        [a, b] = spot(k.x + k.w / 2, k.y + k.h / 2);
      add('hard', rbox(w, h, 0.007, 0.0022, 2), { at: [a, b, 0.0005], color: [0.03, 0.03, 0.032] });
      add('keys', plate(w - 0.0016, h - 0.0016, 0.0016, 4), { at: [a, b, 0.00415], uv: uv(k, 0.04) });
    }
    const R = { x: 0.23, y: 0.045, w: 0.54, h: 0.13 },
      [a, b] = spot(R.x + R.w / 2, R.y + R.h / 2);
    add('keys', plate(R.w * W, R.h * H, 0.002, 4), { at: [a, b, -0.0008], uv: uv(R, 0) });
    for (const [dx, dy, w, h] of [
      [0, 1, R.w * W + 0.006, 0.003],
      [0, -1, R.w * W + 0.006, 0.003],
      [-1, 0, 0.003, R.h * H],
      [1, 0, 0.003, R.h * H],
    ])
      add('gloss', rbox(w, h, 0.005, 0.0012, 1), { at: [a + dx * ((R.w * W) / 2 + 0.0015), b + dy * ((R.h * H) / 2 + 0.0015), 0], color: [0.02, 0.02, 0.022] });
    const turn = (n, id) => {
      const [cx, cy] = spot((n.x0 + n.x1) / 2, n.y + n.h / 2),
        r = Math.min((n.x1 - n.x0) * W, n.h * H) / 2;
      if (id !== 'tune' && id !== 'vol')
        add(
          'gloss',
          lathe(
            [
              [r * 1.02, -0.001],
              [r * 1.05, 0.0006],
              [r * 1.09, 0.0002],
              [r * 1.1, -0.006],
            ],
            44,
          ),
          { at: [cx, cy, 0], color: [0.05, 0.05, 0.052] },
        );
      add('keys', new THREE.CircleGeometry(r * 1.02, 40), {
        at: [cx, cy, -0.001],
        uv: (v, s, t) => [lerp((n.x0 + n.x1) / 2 - r / W, (n.x0 + n.x1) / 2 + r / W, s), 1 - lerp(n.y + n.h / 2 + r / H, n.y + n.h / 2 - r / H, t)],
      });
      const k = new Kit(),
        q = r * 0.62;
      k.add(
        'gloss',
        lathe(
          [
            [q * 1.04, 0],
            [q, 0.004],
            [q * 0.94, 0.0135],
            [q * 0.86, 0.0155],
            [0, 0.016],
          ],
          36,
        ),
        { color: [0.035, 0.035, 0.037] },
      );
      for (let i = 0; i < 24; i++)
        k.add('gloss', rbox(0.0011, 0.0011, 0.0105, 0.0004, 1), {
          at: [Math.cos((i / 24) * TAU) * q * 0.985, Math.sin((i / 24) * TAU) * q * 0.985, 0.0075],
          color: [0.06, 0.06, 0.063],
        });
      k.add(
        'metal',
        lathe(
          [
            [q * 0.88, 0.0152],
            [q * 0.8, 0.0164],
            [q * 0.74, 0.0158],
          ],
          36,
        ),
        { color: [0.7, 0.71, 0.73] },
      );
      k.add('plain', rbox(0.0014, q * 0.6, 0.001, 0.0004, 1), { at: [0, q * 0.55, 0.0166], color: [0.9, 0.9, 0.9] });
      const g = new THREE.Group();
      g.applyMatrix4(T);
      const spin = new THREE.Group();
      spin.position.set(cx, cy, 0);
      for (const o of k.meshes(shop())) spin.add(o);
      g.add(spin);
      this.root.add(g);
      this.moving.push({ id, spin });
    };
    for (const id in knobs) turn(knobs[id], id);
    turn({ x0: 0.815, x1: 0.965, y: 0.075, h: 0.13 }, 'tune');
  }

  floor(kit) {
    const { f, c, m } = this,
      half = Math.max(...this.doors.map(d => d.x(f.wheel.z, f.floor + 0.05))) + 0.03,
      back = f.eye[2] + 0.34,
      z0 = f.face - 0.3,
      toe = f.face - 0.16,
      rug = mix(dim(c.low, 0.35), [0.03, 0.03, 0.03], 0.5);
    kit.add(
      'cloth',
      sheet(
        20,
        24,
        (a, b) => {
          const x = lerp(-half, half, a),
            t = b,
            z = t < 0.35 ? lerp(z0, toe, t / 0.35) : lerp(toe, back, (t - 0.35) / 0.65);
          return [x, f.floor + 0.012 + (t < 0.35 ? (1 - t / 0.35) * 0.2 : 0), z];
        },
        { flip: true },
      ),
      { color: rug },
    );
    kit.add(
      'cloth',
      sheet(6, 4, (a, b) => [lerp(-half, half, a), lerp(f.floor + 0.2, f.top - 0.05, b), z0]),
      { color: dim(rug, 0.6) },
    );
    // Side walls close the footwell in front of the doors.
    const tyre = m.M.wheels.FL,
      room = tyre.c[2] + tyre.r > f.face - 0.3 ? Math.abs(tyre.c[0]) - 0.17 : 9;
    for (const s of [-1, 1]) {
      const d = this.doors[s < 0 ? 0 : 1];
      kit.add(
        'pad',
        sheet(6, 8, (a, b) => {
          const z = lerp(z0 - 0.02, f.face + 0.07, a),
            y = lerp(f.floor - 0.03, f.top - 0.03, b),
            wall = d.x(z, y) + 0.004;
          return [s * lerp(Math.min(wall - 0.03, room), wall, a ** 1.5), y, z];
        }),
        { color: dim(c.low, 0.5) },
      );
    }
    const mats = m.id === 'concept' ? [0] : [-1, 1];
    for (const s of mats)
      kit.add('plain', rbox(0.34, 0.012, 0.4, 0.006), { at: [s * Math.abs(f.eye[0]), f.floor + 0.02, f.wheel.z + 0.1], color: [0.02, 0.02, 0.021] });
    // Clutch, brake, throttle.
    const own = /stick|gate/.test(c.shift),
      P = [...(own ? [[-0.1, 0.055, 0.06]] : []), [own ? 0 : -0.03, own ? 0.055 : 0.1, 0.06], [0.1, 0.045, 0.11]];
    for (const [dx, w, h] of P) {
      const x = f.wheel.x + dx,
        y = f.floor + 0.15,
        z = f.face - 0.06;
      kit.add('plain', rbox(w, h, 0.012, 0.005), { at: [x, y, z], turn: [-0.5, 0, 0], color: [0.03, 0.03, 0.031] });
      for (let i = 0; i < 4; i++)
        kit.add('metal', rbox(w * 0.8, 0.003, 0.003, 0.001, 1), {
          at: [x, y + (i - 1.5) * h * 0.19, z + 0.008 - (i - 1.5) * h * 0.1],
          color: [0.5, 0.5, 0.52],
        });
      kit.add(
        'metal',
        tube(
          [
            [x, y, z - 0.004],
            [x, y + 0.08, z - 0.05],
            [x, y + 0.2, z - 0.06],
          ],
          0.006,
          { n: 10, sides: 8 },
        ),
        { color: [0.12, 0.12, 0.125] },
      );
    }
  }

  console(kit) {
    const { f, c, m } = this,
      S = f.stack,
      kind = c.shift,
      x = S.x,
      w = 0.16;
    if (kind === 'none' || kind === 'column') {
      if (kind === 'column') this.lever = 'column';
      return;
    }
    const seat = Math.max(f.floor + 0.12, f.eye[1] - 0.68),
      y1 = Math.max(f.floor + 0.14, Math.min(seat + 0.02, f.top - 0.3)),
      z0 = f.face + 0.03,
      head = this.crown(x) - 0.116 - S.h - 0.03,
      soft = t => {
        t = clamp(t);
        return t * t * (3 - 2 * t);
      },
      z1 = f.eye[2] + 0.1,
      zs = Math.min(f.wheel.z + 0.14, z0 + 0.36),
      over = (y, t) => {
        const W = lerp(S.w + 0.05, w, soft(t * 4)) / 2;
        return rounded(
          [
            [-W - 0.03, f.floor],
            [-W, y, 0.035],
            [W, y, 0.035],
            [W + 0.03, f.floor],
          ],
          7,
        );
      },
      rise = t => lerp(Math.max(head, y1), y1, soft(t * 4.5)) + 0.05 * soft((t - 0.6) * 5),
      n = over(1, 1).length - 1;
    kit.add(
      'pad',
      sheet(
        n,
        40,
        (a, b) => {
          const [q, y] = over(rise(b), b)[Math.round(a * n)];
          return [x + q, y, lerp(z0, z1, b)];
        },
        { flip: true },
      ),
      { color: c.low },
    );
    kit.add('pad', rbox(w - 0.012, 0.045, 0.2, 0.02, 5), { at: [x, rise(1) + 0.012, z1 - 0.11], color: c.seat });
    const e = w / 2 - 0.016;
    for (const s of [-1, 1])
      kit.seam(
        'plain',
        [
          [x + s * e, rise(1) + 0.0338, z1 - 0.2],
          [x + s * e, rise(1) + 0.0338, z1 - 0.02],
        ],
        mix(c.seat, [0.5, 0.5, 0.5], 0.5),
      );
    kit.add('trim', rbox(w - 0.03, 0.006, 0.2, 0.003), { at: [x, y1 + 0.002, zs], color: this.trimTone || [1, 1, 1] });
    // Something to put a coin in, and the handbrake.
    kit.add('plain', rbox(0.085, 0.008, 0.06, 0.004), { at: [x, y1 + 0.004, zs + 0.155], color: [0.008, 0.008, 0.008] });
    kit.add(
      'metal',
      tube(
        [
          [x + 0.045, y1 + 0.02, zs + 0.24],
          [x + 0.045, y1 + 0.045, zs + 0.14],
          [x + 0.045, y1 + 0.062, zs + 0.07],
        ],
        0.0085,
        { n: 14 },
      ),
      { color: [0.1, 0.1, 0.105] },
    );
    kit.add(
      'pad',
      tube(
        [
          [x + 0.045, y1 + 0.043, zs + 0.15],
          [x + 0.045, y1 + 0.066, zs + 0.055],
        ],
        0.0125,
        { n: 8 },
      ),
      { color: c.dash },
    );
    kit.add('metal', pillow(0.017, 0.017, 0.017, { e: 2, nu: 14, nv: 8 }), { at: [x + 0.045, y1 + 0.068, zs + 0.047], color: [0.75, 0.76, 0.78] });
    const y = y1 + 0.005,
      lean = new THREE.Matrix4().compose(V(x, y, zs - 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0, -0.04)), V(1, 1, 1)),
      up = (n, g, o = {}) => kit.add(n, g, { ...o, m: lean }),
      stand = o => ({ turn: [-Math.PI / 2, 0, 0], ...o });
    if (kind === 'stick') {
      up(
        'pad',
        lathe(
          [
            [0.042, 0],
            [0.04, 0.006],
            [0.031, 0.014],
            [0.033, 0.02],
            [0.024, 0.03],
            [0.026, 0.036],
            [0.017, 0.048],
            [0.018, 0.053],
            [0.009, 0.066],
          ],
          28,
        ),
        stand({ color: c.dash }),
      );
      up(
        'metal',
        lathe(
          [
            [0.0045, 0.05],
            [0.0045, 0.105],
          ],
          14,
        ),
        stand({ color: [0.7, 0.71, 0.73] }),
      );
      up('gloss', pillow(0.042, 0.05, 0.042, { e: 2.4, nu: 28, nv: 18 }), {
        at: [0, 0.125, 0],
        color: c.trim === 'wood' || c.wheel === 'wood3' ? [0.2, 0.075, 0.025] : [0.02, 0.02, 0.021],
      });
      up(
        'metal',
        lathe(
          [
            [0.012, 0.0005],
            [0.0125, 0.0015],
            [0, 0.002],
          ],
          24,
        ),
        { at: [0, 0.1485, 0], turn: [-Math.PI / 2, 0, 0], color: [0.75, 0.76, 0.78] },
      );
    } else if (kind === 'gate') {
      up('metal', rbox(0.095, 0.005, 0.115, 0.004), { at: [0, 0.001, 0], color: [0.72, 0.73, 0.75] });
      for (const dx of [-0.026, 0, 0.026]) up('plain', rbox(0.009, 0.002, 0.082, 0.001, 1), { at: [dx, 0.0032, 0], color: [0.004, 0.004, 0.004] });
      up('plain', rbox(0.06, 0.002, 0.009, 0.001, 1), { at: [0, 0.0032, 0], color: [0.004, 0.004, 0.004] });
      up(
        'metal',
        lathe(
          [
            [0.0052, 0],
            [0.0048, 0.1],
          ],
          16,
        ),
        stand({ color: [0.78, 0.79, 0.81] }),
      );
      up(m.id === 'muscle' ? 'gloss' : 'metal', pillow(0.045, 0.045, 0.045, { e: 2, nu: 28, nv: 18 }), {
        at: [0, 0.115, 0],
        color: m.id === 'muscle' ? [0.55, 0.52, 0.45] : [0.75, 0.76, 0.78],
      });
    } else {
      up('gloss', rbox(0.075, 0.006, 0.15, 0.004), { at: [0, 0.002, 0.02], color: [0.012, 0.012, 0.013] });
      up('metal', rbox(0.006, 0.002, 0.105, 0.001, 1), { at: [0.012, 0.0055, 0.02], color: [0.55, 0.56, 0.58] });
      up('metal', rbox(0.016, 0.075, 0.01, 0.004), { at: [0.012, 0.04, 0], color: [0.75, 0.76, 0.78] });
      up('gloss', rbox(0.062, 0.022, 0.026, 0.01, 4), { at: [0, 0.085, 0], color: [0.02, 0.02, 0.021] });
    }
  }

  seats(kit) {
    const { f, c, m } = this,
      y = Math.max(f.floor + 0.1, f.eye[1] - 0.68),
      z = f.eye[2],
      fabric = c.chair === 'cloth' ? 'cloth' : 'pad',
      bench = c.chair === 'bench',
      side = Math.abs(f.eye[0]),
      w = bench ? (this.f.half - 0.04) * 2 : Math.min(0.49, (f.half - 0.02) * 2 - side * 2 + 0.04, m.id === 'concept' ? 0.5 : side * 2 - 0.13),
      shade = dim(c.seat, 0.62),
      piping = tone(c.seat) > 0.2 ? dim(c.seat, 0.5) : mix(c.seat, [0.5, 0.48, 0.45], 0.35);
    const rows = bench ? 16 : c.chair === 'pleat' ? 9 : 5,
      groove = (v, n) => -0.0075 * Math.exp(-60 * (((((v * n + 0.5) % 1) + 1) % 1) - 0.5) ** 2);
    for (const s of bench ? [0] : m.id === 'concept' ? [0] : [-1, 1]) {
      const x = s * side,
        part = (g, o) => kit.add(fabric, g, o),
        wings = bench ? 0 : c.chair === 'sport' ? 0.055 : 0.03,
        core = w - wings * 2.2;
      const back = new THREE.Matrix4().compose(V(x, y + 0.02, z + 0.05), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, 0, 0)), V(1, 1, 1));
      part(
        pillow(core, 0.16, 0.5, {
          e: 4,
          nu: 64,
          nv: 20,
          push: (a, b, d) => (b > 0.3 && Math.abs(d) < 0.9 ? groove(a / 2, rows) : 0) + (b > 0 ? -0.012 * (1 - d * d) * (1 - a * a) : 0),
        }),
        { at: [x, y - 0.045, z - 0.19], turn: [0.1, 0, 0], color: c.seat },
      );
      part(
        pillow(core, 0.6, 0.15, {
          e: 4.2,
          nu: 64,
          nv: 22,
          push: (a, b, d) => (Math.abs(b) < 0.9 ? groove(a / 2, rows) : 0) + (d < 0 ? 0.012 * (1 - b * b) : 0),
        }),
        { m: back, at: [0, 0.27, 0.05], color: c.seat },
      );
      if (wings)
        for (const q of [-1, 1]) {
          part(pillow(wings * 2.1, 0.17, 0.5, { e: 3.4, nu: 20, nv: 14 }), {
            at: [x + q * (w / 2 - wings), y - 0.035, z - 0.19],
            turn: [0.1, 0, 0],
            color: shade,
          });
          part(pillow(wings * 2.1, 0.52, 0.18, { e: 3.4, nu: 20, nv: 16 }), {
            m: back,
            at: [q * (w / 2 - wings), 0.25, 0.03],
            turn: [0, q * 0.25, 0],
            color: shade,
          });
          kit.seam(
            'plain',
            [...Array(12)].map((_, i) => {
              const t = i / 11,
                a = -0.41 + t * 0.44;
              return [x + q * (core / 2 - 0.004), y + 0.028 - a * 0.1 - 0.019, z + a];
            }),
            piping,
          );
        }
      if (!/thin/.test(c.wheel))
        for (const q of bench ? [-1, 1] : [0]) {
          const X = q * side;
          kit.add(fabric, pillow(0.25, 0.16, 0.085, { e: 4, nu: 36, nv: 20 }), { m: back, at: [X, 0.655, 0.045], color: c.seat });
          for (const d of [-0.05, 0.05])
            kit.add('metal', new THREE.CylinderGeometry(0.005, 0.005, 0.1, 10), { m: back, at: [X + d, 0.57, 0.05], color: [0.7, 0.71, 0.73] });
        }
    }
    for (const s of bench ? [-1, 1] : m.id === 'concept' ? [] : [-1, 1]) {
      const x = s * Math.min(side * 0.42, 0.13);
      if (!bench) {
        kit.add('gloss', rbox(0.028, 0.06, 0.018, 0.005), {
          at: [f.stack.x * 0 + s * (side - w / 2 - 0.012), y - 0.005, z - 0.02],
          turn: [-0.3, 0, 0],
          color: [0.02, 0.02, 0.021],
        });
        kit.add('gloss', rbox(0.018, 0.012, 0.004, 0.002, 1), {
          at: [s * (side - w / 2 - 0.012), y + 0.018, z - 0.018],
          turn: [-0.9, 0, 0],
          color: [0.45, 0.02, 0.01],
        });
      }
      void x;
    }
  }

  doorCards(kit) {
    const { f, c, m } = this,
      z0 = f.face - 0.02,
      z1 = f.eye[2] + 0.3,
      low = f.floor + 0.03,
      fabric = c.chair === 'cloth' ? 'cloth' : 'pad';
    this.doors.forEach((d, i) => {
      const s = i ? 1 : -1,
        X = (z, y, out = 0) => s * (d.x(z, y) - out),
        skin = (name, a0, a1, b0, b1, thick, color, nu = 24, nv = 12, relief) => {
          // A panel that follows the door, raised, with rolled edges.
          const E = [0, 0.02, 0.06],
            us = [...E, ...Array.from({ length: nu }, (_, k) => 0.06 + (0.88 * (k + 1)) / (nu + 1)), 0.94, 0.98, 1],
            vs = [...E.map(v => v * 1.6), ...Array.from({ length: nv }, (_, k) => 0.1 + (0.8 * (k + 1)) / (nv + 1)), 0.904, 0.968, 1];
          const lift = t => {
            const e = Math.min(t, 1 - t);
            return e <= 0 ? 0 : e < 0.025 ? 0.7 : 1;
          };
          kit.add(
            name,
            sheet(
              us.length - 1,
              vs.length - 1,
              (a, b) => {
                const u = us[Math.round(a * (us.length - 1))],
                  v = vs[Math.round(b * (vs.length - 1))],
                  z = lerp(a0, a1, u),
                  y = typeof b1 === 'function' ? lerp(b0, b1(z), v) : lerp(b0, b1, v);
                return [X(z, y, thick * Math.min(lift(u), lift(v / 1.0)) + (relief ? relief(u, v) : 0)), y, z];
              },
              { flip: s > 0 },
            ),
            { color },
          );
        };
      const belt = z => d.belt(z),
        mid = belt((z0 + z1) / 2),
        h = mid - low;
      skin('pad', z0, z1, low, z => belt(z) - 0.012, 0.004, c.door, 30, 16);
      // The rolled top reaches out to the glass, so no paint shows inside.
      const roll = rounded(
          [
            [0.012, -0.05],
            [0.018, -0.012, 0.014],
            [0.004, 0.006, 0.016],
            [-0.075, 0.004],
          ],
          6,
        ),
        n = roll.length - 1;
      kit.add(
        'pad',
        sheet(
          40,
          n,
          (a, b) => {
            const z = lerp(z0 - 0.02, z1, a),
              [q, y] = roll[Math.round(b * n)],
              e = clamp((z - f.face - 0.01) / 0.2),
              t = lerp(Math.min(belt(z), this.crown(f.half) - 0.012), belt(z), e * e * (3 - 2 * e)),
              o = q < -0.02 ? -this.sill[i] : q;
            return [X(z, t - 0.03, o), t + y, z];
          },
          { flip: s > 0 },
        ),
        { color: c.dash },
      );
      const za = f.wheel.z + 0.0,
        zb = z1 - 0.06,
        ya = mid - 0.075,
        yb = mid - h * 0.52;
      if (h < 0.18) return;
      skin(
        fabric,
        za,
        zb,
        yb,
        ya,
        0.008,
        c.seat,
        40,
        8,
        c.chair === 'pleat' || c.chair === 'bench'
          ? (u, v) => (v > 0.12 && v < 0.88 && u > 0.05 && u < 0.95 ? -0.003 * Math.exp(-50 * (((u * 16) % 1) - 0.5) ** 2) : 0)
          : null,
      );
      const line = (y, out, a = za, b = zb) =>
        [...Array(20)].map((_, k) => {
          const z = lerp(a, b, k / 19);
          return [X(z, y, out), y, z];
        });
      kit.add('metal', tube(line(ya + 0.012, 0.006), 0.0022, { n: 30, sides: 6 }), { color: [0.7, 0.71, 0.73] });
      if (c.chair !== 'bench') kit.seam('plain', line(yb - 0.014, 0.0046), mix(c.door, [0.55, 0.52, 0.48], 0.45));
      // Armrest with a grip, a lever, and a crank or window switches.
      const zr = f.eye[2] - 0.2,
        yr = mid - h * 0.52 + 0.005,
        out = X(zr, yr),
        arm = (g, dx, dy, dz, name, color, turn) => kit.add(name, g, { at: [X(zr + dz, yr + dy) - s * dx, yr + dy, zr + dz], turn: turn || [0, 0, 0], color });
      void out;
      arm(pillow(0.075, 0.055, 0.32, { e: 3, nu: 30, nv: 18 }), 0.026, 0, 0, 'pad', c.dash);
      if (/thin|wood3/.test(c.wheel) || /pleat|bench/.test(c.chair)) {
        arm(
          lathe(
            [
              [0, 0.012],
              [0.014, 0.011],
              [0.018, 0.004],
              [0.019, 0],
            ],
            24,
          ),
          0.006,
          -0.05,
          -0.24,
          'metal',
          [0.75, 0.76, 0.78],
          [0, (-s * Math.PI) / 2, 0],
        );
        arm(rbox(0.011, 0.012, 0.085, 0.005), 0.02, -0.062, -0.205, 'metal', [0.75, 0.76, 0.78], [0.35, 0, 0]);
        arm(pillow(0.034, 0.02, 0.02, { e: 2.4, nu: 18, nv: 10 }), 0.038, -0.077, -0.167, 'gloss', [0.02, 0.02, 0.021]);
      } else {
        arm(rbox(0.045, 0.006, 0.09, 0.003), 0.03, 0.026, -0.08, 'gloss', [0.014, 0.014, 0.015]);
        for (const k of [-1, 1]) arm(rbox(0.016, 0.006, 0.026, 0.0025), 0.03, 0.031, -0.08 + k * 0.02, 'hard', [0.05, 0.05, 0.053], [0.16 * k, 0, 0]);
      }
      const zh = f.wheel.z + 0.11,
        yh = mid - 0.105;
      kit.add('plain', rbox(0.006, 0.036, 0.1, 0.003), { at: [X(zh, yh, 0.009), yh, zh], color: [0.008, 0.008, 0.008] });
      kit.add('metal', rbox(0.007, 0.014, 0.075, 0.0035), {
        at: [X(zh, yh, 0.017), yh + 0.003, zh - 0.006],
        turn: [0, s * 0.09, 0],
        color: [0.75, 0.76, 0.78],
      });
      // A loudspeaker low down in front.
      const zs = f.wheel.z + 0.06,
        ys = low + Math.min(0.13, h * 0.3),
        r = Math.min(0.07, h * 0.2);
      if (h > 0.3) {
        const o = { turn: [0, (-s * Math.PI) / 2, 0] };
        kit.add(
          'hard',
          lathe(
            [
              [r + 0.008, 0],
              [r + 0.006, 0.008],
              [r, 0.009],
              [r - 0.003, 0.004],
            ],
            36,
          ),
          { ...o, at: [X(zs, ys, 0.011), ys, zs], color: [0.03, 0.03, 0.032] },
        );
        kit.add('plain', new THREE.CircleGeometry(r, 28), { ...o, at: [X(zs, ys, 0.0135), ys, zs], color: [0.006, 0.006, 0.006] });
        for (let q = 1; q < 6; q++)
          kit.add('hard', new THREE.TorusGeometry((r * q) / 6, 0.0012, 5, 32), { ...o, at: [X(zs, ys, 0.0155), ys, zs], color: [0.05, 0.05, 0.053] });
      }
    });
  }

  /** Steering wheel, column, stalks. The wheel turns with the model's own hub. */
  column(by) {
    const { f, c, m } = this,
      r = f.wheel.r,
      K = new Kit(),
      kind = c.wheel,
      wood = kind === 'wood3',
      thin = kind === 'thin',
      tubeR = thin ? 0.0095 : kind === 'sport' ? 0.0155 : wood ? 0.0125 : 0.0145,
      black = tone(c.dash) > 0.2 ? [0.05, 0.035, 0.025] : [0.022, 0.022, 0.023],
      shiny = [0.74, 0.75, 0.77],
      ivory = [0.55, 0.5, 0.4];
    const flat = kind === 'flat' ? 0.3 : kind === 'sport' ? 0.1 : 0,
      path = t => {
        const a = t * TAU,
          y = Math.sin(a) * r;
        return [Math.cos(a) * r, y < 0 ? y * (1 - flat * (y / r) ** 2) : y, 0];
      },
      rimPts = [...Array(64)].map((_, i) => path(i / 64));
    K.add(wood ? 'gloss' : thin ? 'gloss' : 'pad', tube(rimPts, tubeR, { n: 96, sides: 14, closed: true }), {
      color: wood ? [0.13, 0.055, 0.022] : thin ? ivory : black,
    });
    if (wood)
      for (let i = 0; i < 24; i++) {
        const [x, y] = path((i + 0.5) / 24),
          k = 1 - (tubeR / r) * 0.2;
        K.add('metal', pillow(0.0045, 0.0045, 0.004, { e: 2, nu: 10, nv: 6 }), { at: [x * k, y * k, tubeR * 0.96], color: shiny });
      }
    else if (!thin) {
      K.seam(
        'plain',
        [...Array(97)].map((_, i) => {
          const [x, y] = path(i / 96),
            k = 1 - (tubeR * 0.98) / r;
          return [x * k, y * k, tubeR * 0.2];
        }),
        kind === 'sport' ? [0.45, 0.03, 0.02] : [0.13, 0.13, 0.13],
        { gap: 0.008 },
      );
      for (const a of [0.08, 0.42])
        K.add('pad', pillow(0.03, 0.05, 0.034, { e: 2.6, nu: 18, nv: 12 }), { at: [...path(a).map(v => v * 0.985)], turn: [0, 0, a * TAU], color: black });
    }
    const spoke = (a, w0, w1, z0, name, color, holes) => {
      const l = r - 0.02,
        g = sheet(
          16,
          10,
          (u, v) => {
            const q = lerp(0.02, r * 0.985, u),
              w = lerp(w0, w1, u),
              t = v * TAU,
              th = 0.0055,
              dz = -0.022 * (1 - u) ** 1.5 + z0;
            return [q, (Math.cos(t) * w) / 2, Math.sin(t) * th + dz];
          },
          { flip: true },
        );
      void l;
      K.add(name, g, { turn: [0, 0, a], color });
      if (holes)
        for (const q of [0.42, 0.57, 0.71])
          for (const s of [1, -1])
            K.add('plain', new THREE.CircleGeometry(lerp(w0, w1, q) * 0.23, 20), {
              m: new THREE.Matrix4().makeRotationZ(a),
              at: [r * q, 0, -0.022 * (1 - q) ** 1.5 + z0 + s * 0.0058],
              turn: [0, s > 0 ? 0 : Math.PI, 0],
              color: [0.004, 0.004, 0.004],
            });
    };
    if (kind === 'two') {
      for (const a of [-0.16, Math.PI + 0.16]) spoke(a, 0.075, 0.03, 0, 'pad', black);
      K.add('pad', pillow(0.2, 0.085, 0.036, { e: 3.4, nu: 44, nv: 20 }), { at: [0, -0.004, -0.0125], color: black });
    } else if (kind === 'four') {
      for (const a of [0.06, Math.PI - 0.06, -0.95, Math.PI + 0.95]) spoke(a, 0.036, 0.024, 0, 'pad', black);
      K.add('pad', pillow(0.155, 0.115, 0.038, { e: 3.2, nu: 44, nv: 22 }), { at: [0, -0.01, -0.0135], color: black });
    } else if (thin) {
      for (const a of [0.03, Math.PI - 0.03]) spoke(a, 0.02, 0.013, 0, 'gloss', ivory);
      K.add(
        'metal',
        tube(
          [...Array(26)].map((_, i) => {
            const a = Math.PI * 1.05 + (i / 25) * Math.PI * 0.9;
            return [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, -0.006];
          }),
          0.003,
          { n: 40, sides: 8 },
        ),
        { color: shiny },
      );
      spoke(-Math.PI / 2, 0.018, 0.012, 0, 'gloss', ivory);
      K.add(
        'metal',
        lathe(
          [
            [0.036, -0.02],
            [0.034, -0.006],
            [0.026, 0.001],
            [0, 0.003],
          ],
          36,
        ),
        { color: shiny },
      );
    } else if (kind === 'flat') {
      for (const a of [0.12, Math.PI - 0.12]) spoke(a, 0.05, 0.028, 0, 'pad', black);
      K.add('pad', pillow(0.14, 0.085, 0.034, { e: 3, nu: 40, nv: 20 }), { at: [0, 0, -0.0115], color: black });
      K.add(
        'metal',
        tube(
          [...Array(15)].map((_, i) => {
            const a = 0.35 + (i / 14) * (Math.PI - 0.7);
            return [Math.cos(a) * r * 0.995, Math.sin(a) * r * 0.995, tubeR * 0.98];
          }),
          0.0016,
          { n: 30, sides: 6 },
        ),
        { color: [0.9, 0.35, 0.08] },
      );
    } else {
      const metal = wood || kind === 'sport';
      for (const a of [0.12, Math.PI - 0.12, -Math.PI / 2])
        spoke(a, metal ? 0.034 : 0.044, metal ? 0.022 : 0.028, 0, metal ? 'metal' : 'pad', metal ? [0.68, 0.69, 0.71] : black, wood);
      K.add(
        metal ? 'gloss' : 'pad',
        lathe(
          [
            [0.046, -0.026],
            [0.045, -0.008],
            [0.038, 0.001],
            [0.02, 0.0045],
            [0, 0.005],
          ],
          40,
        ),
        { color: black },
      );
      K.add(
        'metal',
        lathe(
          [
            [0.047, -0.012],
            [0.0485, -0.009],
            [0.047, -0.006],
          ],
          40,
        ),
        { color: shiny },
      );
    }
    // The badge in the middle: a road that runs to the horizon.
    const badge = drawn(
      128,
      128,
      (x, w) => {
        x.clearRect(0, 0, w, w);
        x.fillStyle = '#0d1013';
        x.beginPath();
        x.arc(64, 64, 62, 0, TAU);
        x.fill();
        x.fillStyle = '#ffb54a';
        x.beginPath();
        x.arc(64, 56, 26, Math.PI, 0);
        x.fill();
        x.fillStyle = '#d9dcdf';
        x.beginPath();
        x.moveTo(60, 60);
        x.lineTo(68, 60);
        x.lineTo(98, 104);
        x.lineTo(30, 104);
        x.fill();
        x.fillStyle = '#0d1013';
        for (const [a, b, h] of [
          [63, 66, 6],
          [62.5, 76, 9],
          [62, 90, 12],
        ])
          x.fillRect(a, b, 128 - a * 2, h);
        x.strokeStyle = '#c4c8cc';
        x.lineWidth = 5;
        x.beginPath();
        x.arc(64, 64, 59, 0, TAU);
        x.stroke();
      },
      false,
    );
    this.badge = bend(new THREE.MeshStandardMaterial({ map: badge, transparent: true, roughness: 0.3 }), 'FLIPY', {
      key: 'roombadge',
      noHook: true,
      fill: 2.6,
    });
    this.rim = new THREE.Group();
    for (const q of K.meshes(shop())) this.rim.add(q);
    const b = new THREE.Mesh(new THREE.CircleGeometry(thin ? 0.02 : 0.017, 28), this.badge);
    b.position.z = kind === 'two' || kind === 'four' ? 0.0066 : 0.0068;
    this.rim.add(b);
    m.spin?.add(this.rim);
    if (m.spin) m.spin.position.z = by;
    // Shroud, stalks and key stay still.
    const Q = new Kit(),
      far = Math.max(0.06, f.wheel.z - f.face + 0.03) + by,
      end = (a, l, side) => {
        Q.add(
          'hard',
          tube(
            [
              [side * 0.03, 0.008, -0.06],
              [side * 0.075, 0.012, -0.062],
              [side * l, 0.02, -0.056],
            ],
            0.0055,
            { n: 12 },
          ),
          { color: [0.02, 0.02, 0.021] },
        );
        Q.add('hard', pillow(0.034, 0.016, 0.013, { e: 3, nu: 18, nv: 10 }), {
          at: [side * (l + 0.004), 0.0205, -0.0555],
          turn: [0, 0, side * 0.1],
          color: [0.03, 0.03, 0.032],
        });
        Q.add('plain', rbox(0.004, 0.0165, 0.0135, 0.001, 1), { at: [side * (l - 0.008), 0.0195, -0.0555], color: [0.16, 0.16, 0.16] });
      };
    Q.add(thin ? 'gloss' : 'hard', pillow(0.082, 0.076, far + 0.05, { e: 5, nu: 30, nv: 18 }), {
      at: [0, -0.008, -0.05 - far / 2],
      color: thin ? ivory : black,
    });
    end(0, 0.15, -1);
    end(0, 0.15, 1);
    if (c.shift === 'column') {
      Q.add(
        'metal',
        tube(
          [
            [0.03, 0.025, -0.075],
            [0.1, 0.045, -0.066],
            [0.205, 0.075, -0.03],
          ],
          0.0048,
          { n: 16 },
        ),
        { color: shiny },
      );
      Q.add('gloss', pillow(0.03, 0.022, 0.022, { e: 2.3, nu: 20, nv: 12 }), { at: [0.212, 0.077, -0.027], turn: [0, 0, 0.3], color: thin ? ivory : black });
    }
    this.shroud = new THREE.Group();
    for (const q of Q.meshes(shop())) this.shroud.add(q);
    this.shroud.position.z = by;
    m.tilt?.add(this.shroud);
    // The name on the strip.
    const word = drawn(
        512,
        128,
        (x, w, h) => {
          x.clearRect(0, 0, w, h);
          x.font = `italic 600 86px ${FONT}`;
          x.textBaseline = 'middle';
          x.fillStyle = '#e8eaec';
          x.shadowColor = 'rgba(0,0,0,.8)';
          x.shadowBlur = 3;
          x.shadowOffsetY = 3;
          x.fillText(c.script, 10, 68, 490);
        },
        false,
      ),
      sign = new THREE.Mesh(
        new THREE.PlaneGeometry(0.12, 0.03),
        bend(new THREE.MeshStandardMaterial({ map: word, transparent: true, metalness: 0.7, roughness: 0.3 }), 'FLIPY', {
          key: 'roombadge',
          noHook: true,
          fill: 2.6,
        }),
      );
    sign.position.set(...this.name);
    if (f.half - f.stack.x > 0.42) this.root.add(sign);
  }

  /** Printed faces again when the unit changes. */
  print(unit) {
    if (this.unit === unit) return;
    this.unit = unit;
    const x = this.paper.getContext('2d');
    for (const k of new Set(this.needles.map(n => n.kind))) face(x, k, unit, '#e9ecef', this.pale);
    this.paperT.needsUpdate = true;
  }
  /** Needles, knobs and lamps, every picture. */
  update(dt, st, p, dark) {
    if (!this.on) return;
    this.print(p.unit);
    this.glow.value = 0.06 + dark * 0.85;
    const speed = Math.abs(p.v) * (p.unit === 'mph' ? 2.23694 : 3.6),
      told = /(\d+):(\d+)/.exec(st.clock || ''),
      hour = told ? +told[1] + told[2] / 60 : 10.2;
    const now = { speed, rev: p.rpm * 7.2, fuel: 0.72, temp: 0.48 + 0.03 * Math.sin(p.s * 0.001), oil: 0.35 + p.rpm * 0.3, volt: 0.62 };
    for (const n of this.needles) {
      if (n.kind === 'clock') {
        n.q.rotation.z = Math.PI / 2 - (hour / 12) * TAU;
        continue;
      }
      const [lo, hi] = SCALES[n.kind](p.unit);
      n.q.rotation.z = n.at = n.q.userData.set ? damp(n.at, sweep(now[n.kind], lo, hi), 14, dt) : sweep(now[n.kind], lo, hi);
      n.q.userData.set = true;
    }
    const to = {
      temp: 2.2 - ((p.cab.temp - 16) / 14) * 4.4,
      fan: 2.2 - (p.cab.fan / 4) * 4.4,
      vol: 0.8 - (st.radio?.vol ?? 0.6) * 2,
      mode: { face: 1.2, feet: 0, glass: -1.2 }[p.cab.mode] ?? 0,
      tune: st.radio?.dial ?? 0,
    };
    for (const k of this.moving) k.spin.rotation.z = damp(k.spin.rotation.z, to[k.id] ?? 0, 12, dt);
    const lit = { left: p.blOn && (p.blink < 0 || p.hazard), right: p.blOn && (p.blink > 0 || p.hazard), high: p.lit, belt: p.cruise && p.v > 5 },
      ink = { left: [0.1, 1.6, 0.3], right: [0.1, 1.6, 0.3], high: [0.15, 0.5, 1.8], belt: [1.4, 0.7, 0.1] };
    for (const t of this.tells) lit[t.id] ? t.m.color.setRGB(...ink[t.id]) : t.m.color.setRGB(0.02, 0.02, 0.022);
  }
}

/** The flat screens of the newer cars. Only drawn again when a figure on them changes. */
export function drawScreen(p, st) {
  const { x, w, h, t } = p.gc,
    c = p.C.dash,
    vfd = p.m.room.c.cluster === 'vfd',
    sp = p.speedText(),
    rpm = Math.round(clamp(p.rpm) * 40),
    km = (p.odo / 1000).toFixed(1),
    key = [p.id, sp, rpm, km, p.gear, p.unit, p.v < -0.2, st.place, Math.round(p.cab.inT)].join();
  if (p.gc.key === key) return;
  p.gc.key = key;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#030506';
  x.fillRect(0, 0, w, h);
  x.textBaseline = 'middle';
  const ghost = 'rgba(140,200,200,.055)',
    digits = (n, X, Y, W, H, places) => {
      const s = String(Math.min(999, n)).padStart(places, ' ');
      for (let i = 0; i < places; i++) figure(x, s[i] === ' ' ? null : +s[i], X + i * W * 1.24, Y, W, H, c, ghost);
    };
  if (vfd) {
    digits(sp, 70, 90, 104, 190, 3);
    x.fillStyle = c;
    x.font = `700 30px ${FONT}`;
    x.textAlign = 'left';
    x.fillText(p.unit === 'mph' ? 'MPH' : 'km/h', 70, 322);
    for (let i = 0; i < 40; i++) {
      const on = i < rpm,
        H = 24 + i * 2.6;
      x.fillStyle = on ? (i > 33 ? '#ff4a30' : c) : ghost;
      x.fillRect(470 + i * 8.6, 200 - H, 6, H);
    }
    x.fillStyle = c;
    x.font = `600 21px ${FONT}`;
    for (let i = 0; i <= 8; i++) x.fillText(String(i), 468 + i * 42, 222);
    x.fillText('x1000 r/min', 470, 252);
    digits(p.v < -0.2 ? 0 : p.gear, 474, 280, 34, 62, 1);
    x.fillText(p.v < -0.2 ? 'REVERSE' : 'GEAR', 530, 312);
    for (const [i, [n, v]] of [
      ['FUEL', 0.72],
      ['TEMP', 0.48],
    ].entries()) {
      const Y = 96 + i * 120;
      x.fillStyle = c;
      x.fillText(n, 868, Y - 34);
      for (let q = 0; q < 10; q++) {
        x.fillStyle = q < v * 10 ? c : ghost;
        x.fillRect(868 + q * 12, Y - 14, 8, 30);
      }
    }
    x.fillStyle = c;
    x.font = `600 24px ${FONT}`;
    x.fillText(`TRIP ${km}`, 700, 312);
    x.fillText(`${Math.round(p.cab.inT)}°C`, 868, 312);
  } else {
    const mx = p.unit === 'mph' ? 160 : 260,
      a0 = Math.PI * 0.8,
      a1 = Math.PI * 2.2,
      arc = (r, k, W, col) => {
        x.strokeStyle = col;
        x.lineWidth = W;
        x.beginPath();
        x.arc(512, 205, r, a0, lerp(a0, a1, k));
        x.stroke();
      };
    arc(168, 1, 14, 'rgba(255,255,255,.08)');
    arc(168, clamp(sp / mx), 14, c);
    arc(146, 1, 3, 'rgba(255,255,255,.16)');
    arc(146, rpm / 40, 5, '#e9ecef');
    x.fillStyle = '#f4f1ea';
    x.textAlign = 'center';
    x.font = `300 122px ${FONT}`;
    x.fillText(String(sp), 512, 206);
    x.font = `400 26px ${FONT}`;
    x.fillStyle = 'rgba(255,255,255,.62)';
    x.fillText(p.unit === 'mph' ? 'mph' : 'km/h', 512, 280);
    x.textAlign = 'left';
    x.font = `500 28px ${FONT}`;
    x.fillText(st.place || '', 40, 60, 260);
    x.fillText(`${Math.round(p.cab.inT)}° inside`, 40, 330);
    x.textAlign = 'right';
    x.fillText(`${km} km`, 984, 60);
    x.fillText(st.clock || '', 984, 330);
    for (const [i, [n, v]] of [
      ['Charge', 0.72],
      ['Motor', 0.48],
    ].entries()) {
      const Y = 150 + i * 80;
      x.textAlign = 'right';
      x.fillText(n, 984, Y);
      x.fillStyle = 'rgba(255,255,255,.1)';
      x.fillRect(824, Y + 22, 160, 6);
      x.fillStyle = c;
      x.fillRect(824, Y + 22, 160 * v, 6);
      x.fillStyle = 'rgba(255,255,255,.62)';
    }
  }
  t.needsUpdate = true;
}

/** The print on the keys, the radio's window and the rings round the knobs. */
export function drawKeys(p, st) {
  const { x, w, h, t } = p.uc,
    c = p.C.dash,
    b = p.cab,
    rad = st.radio || {},
    on = { power: rad.on, ac: b.ac, defog: b.defog, lights: p.lit, hazard: p.hazard && p.blOn, dome: p.dome };
  for (let i = 0; i < 5; i++) on['wip' + i] = p.wip.mode === i;
  // The words are only written again when something on the panel changed; in between just the little bars move.
  const X = 0.23 * w,
    Y = 0.045 * h,
    W = 0.54 * w,
    H = 0.13 * h,
    bars = () => {
      x.fillStyle = '#050605';
      x.fillRect(X, Y + H - 34, W, 34);
      x.fillStyle = c;
      for (let i = 0; i < 30; i++) {
        const l = rad.on ? 0.15 + 0.85 * Math.abs(Math.sin(i * 1.7 + p.s * 0.09) * (rad.level || 0.4)) : 0.06;
        x.fillRect(X + 14 + (i * (W - 28)) / 30, Y + H - 8 - l * 24, (W - 28) / 30 - 4, l * 24);
      }
      t.needsUpdate = true;
    };
  const key = [p.id, c, ...Object.values(on).map(Number), p.unit, p.lights, b.temp, b.fan, b.mode, rad.freq, rad.name, rad.now, rad.vol].join('|');
  if (p.uc.key === key) {
    if (rad.on) bars();
    return;
  }
  p.uc.key = key;
  const text = {
    power: 'POWER',
    prev: '◀◀',
    next: '▶▶',
    ac: 'A/C',
    defog: 'DEFROST',
    unit: p.unit === 'mph' ? 'MPH' : 'KM/H',
    lights: `LIGHTS ${p.lights.toUpperCase()}`,
    hazard: '',
    dome: 'CABIN',
    wip0: 'OFF',
    wip1: 'INT',
    wip2: 'LOW',
    wip3: 'HIGH',
    wip4: 'AUTO',
  };
  x.fillStyle = '#0b0c0d';
  x.fillRect(0, 0, w, h);
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  const Z = (p.zones = []);
  for (const k of keysOf()) {
    Z.push([k.x, k.y, k.w, k.h, k.id]);
    if (k.knob) continue;
    const X = k.x * w,
      Y = k.y * h,
      W = k.w * w,
      H = k.h * h,
      g = x.createLinearGradient(0, Y, 0, Y + H);
    g.addColorStop(0, '#33363a');
    g.addColorStop(0.2, '#24272a');
    g.addColorStop(1, '#191b1d');
    x.fillStyle = g;
    x.fillRect(X, Y, W, H);
    if (k.id === 'hazard') {
      x.strokeStyle = on.hazard ? '#ff5a40' : '#b3261a';
      x.lineWidth = 7;
      const q = H * 0.3;
      x.beginPath();
      x.moveTo(X + W / 2, Y + H * 0.5 - q);
      x.lineTo(X + W / 2 + q * 1.1, Y + H * 0.5 + q * 0.8);
      x.lineTo(X + W / 2 - q * 1.1, Y + H * 0.5 + q * 0.8);
      x.closePath();
      x.stroke();
    } else {
      x.fillStyle = on[k.id] ? '#fff' : '#c9cdd0';
      x.font = `700 ${Math.min(H * 0.42, 27)}px ${FONT}`;
      x.fillText(text[k.id], X + W / 2, Y + H * (on[k.id] === undefined ? 0.53 : 0.44), W * 0.86);
    }
    if (k.id in on && k.id !== 'hazard') {
      x.fillStyle = on[k.id] ? c : '#0d0e0f';
      x.fillRect(X + W * 0.34, Y + H * 0.78, W * 0.32, Math.max(4, H * 0.08));
    }
  }
  // Rings with their marks.
  const ring = (cx, cy, r, n, lit, a0 = 0.75, a1 = 2.25) => {
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * lerp(a0, a1, i / n);
        x.strokeStyle = i <= lit ? c : '#6d7276';
        x.lineWidth = 4;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * r * 0.76, cy + Math.sin(a) * r * 0.76);
        x.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
        x.stroke();
      }
    },
    say = (s, X, Y, size = 21, col = '#c9cdd0') => {
      x.fillStyle = col;
      x.font = `600 ${size}px ${FONT}`;
      x.fillText(s, X, Y);
    };
  ring(0.11 * w, 0.14 * h, 0.075 * w, 10, (rad.vol ?? 0.6) * 10);
  const ky = 0.46 * h;
  for (const [i, [n, lit, s]] of [
    [14, b.temp - 16, `${b.temp}°`],
    [4, b.fan, 'FAN'],
  ].entries()) {
    const X = (0.175 + i * 0.325) * w;
    ring(X, ky, 0.115 * w, n, lit);
    say(s, X, 0.578 * h, 24, i ? '#c9cdd0' : c);
  }
  {
    const X = 0.825 * w;
    for (const [s, a, id] of [
      ['FACE', -1.2, 'face'],
      ['FEET', 0, 'feet'],
      ['GLASS', 1.2, 'glass'],
    ])
      say(s, X + Math.sin(a) * 0.098 * w, ky - Math.cos(a) * 0.1 * w, 15, b.mode === id ? c : '#8d9296');
  }
  // The radio's window.
  x.fillStyle = '#050605';
  x.fillRect(X, Y, W, H);
  x.fillStyle = c;
  x.textAlign = 'left';
  x.font = `700 46px ${FONT}`;
  x.fillText(rad.on ? rad.freq || '--.-' : 'OFF', X + 14, Y + H * 0.36, W * 0.34);
  x.font = `600 24px ${FONT}`;
  x.fillText(rad.on ? rad.name || '' : 'Radio', X + W * 0.4, Y + H * 0.27, W * 0.57);
  x.globalAlpha = 0.75;
  x.font = `500 19px ${FONT}`;
  x.fillText(rad.on ? rad.now || '' : 'Press power', X + W * 0.4, Y + H * 0.52, W * 0.57);
  x.globalAlpha = 1;
  bars();
}

/* ---------- mirrors ---------- */
const crop = (g, off, wide, tall) => {
  const u = g.getAttribute('uv');
  for (let i = 0; i < u.count; i++) u.setXY(i, off + (1 - u.getX(i)) * wide, 0.5 + (u.getY(i) - 0.5) * tall);
  return g;
};
/** Takes the triangles away whose three corners all lie in the mirror's place. */
function hideIn(m, room, e, inside) {
  const P = points(e.geometry),
    cut = g => {
      const I = g.index.array,
        out = [];
      for (let t = 0; t < I.length; t += 3) if (!(inside(P, I[t]) && inside(P, I[t + 1]) && inside(P, I[t + 2]))) out.push(I[t], I[t + 1], I[t + 2]);
      if (out.length === I.length) return g;
      const n = new THREE.BufferGeometry();
      for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
      n.setIndex(out);
      return n;
    },
    o = room.old.find(o => o.q === e);
  if (o) {
    o.cut = cut(o.cut);
    o.full = cut(o.full);
  } else e.geometry = cut(e.geometry);
}
/** Takes something off the model for good, seen from inside and outside. */
function trimAway(m, room, drop, only = /./) {
  for (const e of m.ext) {
    if (!only.test(e.name)) continue;
    const o = room.old.find(o => o.q === e);
    if (o) {
      o.cut = cutBy({ geometry: o.cut }, drop);
      o.full = cutBy({ geometry: o.full }, drop);
    } else {
      const g = cutBy(e, drop);
      if (g.index.count < e.geometry.index.count) e.geometry = g;
    }
  }
}
/** Takes the model's mirrors off and hangs new ones; also the one inside. Returns them for the light mix. */
export function hangMirrors(p, m, room) {
  const { M, grp, id } = m,
    S = shop(),
    gl = m.gl,
    f = room.f,
    kit = new Kit(),
    faces = [];
  const paint = new THREE.MeshPhysicalMaterial({
    roughness: 0.4,
    metalness: 0.2,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  bend(paint, 'FLIPY', { key: 'fitpaint', noHook: true, car: true });
  m.mirrorPaint = paint;
  for (const q of mirrorsOf(id, M)) {
    const s = q.side,
      [x, y, z] = q.at,
      { w, h } = q,
      turn = -s * (s < 0 ? 0.3 : 0.42),
      T = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03, turn, 0, 'YXZ')), V(1, 1, 1)),
      color = q.skin === 'black' ? [0.018, 0.018, 0.019] : q.skin === 'chrome' ? [0.78, 0.79, 0.81] : [1, 1, 1],
      name = q.skin === 'black' ? 'shell' : q.skin === 'chrome' ? 'chrome' : 'paint',
      round = q.kind === 'round',
      r = round ? Math.min(w, h) / 2 : q.kind === 'aero' ? h * 0.42 : q.kind === 'tall' ? 0.028 : 0.022;
    if (q.cut) {
      const [x0, y0, y1, z0, z1] = q.cut;
      const e = 0.012,
        belt = room.doors[s < 0 ? 0 : 1].belt;
      for (const o of m.ext) {
        const own = partsOf(o.geometry);
        hideIn(m, room, o, (P, i) => {
          const [a, b, c, A, B, C] = own[i],
            near = s < 0 ? -A : a,
            far = s < 0 ? -a : A;
          if (near > x0 - e && far < 3 && b > y0 - e && B < y1 + e && c > z0 - e && C < z1 + e) return true;
          const x = P[i * 3] * s,
            y = P[i * 3 + 1],
            z = P[i * 3 + 2];
          return x > x0 && y > Math.max(y0, belt(z) - 0.015) && y < y1 && z > z0 && z < z1;
        });
      }
    }
    // The shell: from the rim of the glass forward, rounder and smaller, drawn to the outside on smooth ones.
    const edge = plate(w, h, r, 10),
      P = edge.getAttribute('position'),
      n = P.count;
    const outlinePts = [...Array(n)].map((_, i) => [P.getX(i), P.getY(i)]).filter((p, i, L) => !i || Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) > 1e-4);
    if (Math.hypot(outlinePts[0][0] - outlinePts.at(-1)[0], outlinePts[0][1] - outlinePts.at(-1)[1]) > 1e-4) outlinePts.push(outlinePts[0]);
    edge.dispose();
    const deep = q.kind === 'tall' ? 0.06 : q.kind === 'aero' ? 0.12 : 0.075,
      rings = [
        [0.0015, 1, 0],
        [0.004, 1.015, 0.0015],
        [0.003, 1.02, 0.006],
        [-0.006, 1.03, 0.008],
        [-deep * 0.35, 1, 0.006],
        [-deep * 0.7, 0.84, 0.002],
        [-deep * 0.92, 0.55, 0],
        [-deep, 0.2, 0],
        [-deep, 0, 0],
      ],
      N = outlinePts.length - 1;
    kit.add(
      name,
      sheet(
        N,
        rings.length - 1,
        (a, b) => {
          const [k, grow, more] = rings[Math.round(b * (rings.length - 1))],
            [px, py] = outlinePts[Math.round(a * N)],
            back = clamp(-k / deep);
          return [
            px * grow + Math.sign(px) * more * Math.min(1, Math.abs(px) / 0.01) + (q.kind === 'aero' ? -s * back * w * 0.12 : 0),
            py * grow + Math.sign(py) * more * Math.min(1, Math.abs(py) / 0.01),
            k,
          ];
        },
        { flip: true },
      ),
      { m: T, color },
    );
    // What holds it: a foot on the door, a stalk or two bars.
    const door = room.doors[s < 0 ? 0 : 1],
      reach = (Z, Y) => s * Math.max(door.x(Z, Math.min(Y, door.belt(Z) - 0.01)) + 0.045, q.cut ? q.cut[0] - 0.015 : 0),
      arm = q.kind === 'flag' || q.kind === 'aero' ? 'shell' : 'chrome',
      inner = [x - s * w * 0.42, y - h * 0.22, z - deep * 0.4],
      tint = arm === 'chrome' ? (q.skin === 'black' ? [0.05, 0.05, 0.052] : [0.78, 0.79, 0.81]) : [0.018, 0.018, 0.019];
    if (q.kind === 'tall')
      for (const k of [0.36, -0.36])
        kit.add(
          'chrome',
          tube(
            [
              [x, y + h * k, z - deep * 0.8],
              [x - s * 0.04, y + h * k - 0.01, z - deep],
              [reach(z - 0.03, y), y + h * k - 0.05, z - 0.03],
            ],
            0.0085,
            { n: 16 },
          ),
          { color: tint },
        );
    else if (round)
      kit.add(
        'chrome',
        tube(
          [
            [x, y - h * 0.1, z - deep * 0.6],
            [x - s * 0.012, y - h * 0.55, z - deep * 0.6],
            [(x + reach(z, y)) / 2, Math.min(y - h * 0.62, door.belt(z) + 0.01), z - 0.02],
            [reach(z, y) - s * 0.01, door.belt(z) - 0.035, z - 0.01],
          ],
          0.0065,
          { n: 24 },
        ),
        { color: tint },
      );
    else {
      const to = [reach(z - 0.03, y), Math.min(inner[1] - h * 0.1, door.belt(z - 0.03) + 0.0), z - 0.03];
      kit.add(
        name === 'paint' ? 'paint' : arm,
        sheet(
          20,
          10,
          (a, b) => {
            const t = a * TAU,
              k = lerp(1, 1.25, b);
            return [
              lerp(inner[0], to[0], b) + Math.cos(t) * 0.004,
              lerp(inner[1], to[1], b) + Math.sin(t) * h * 0.24 * k,
              lerp(inner[2], to[2], b) + Math.cos(t) * 0.03 * k,
            ];
          },
          { flip: s < 0 },
        ),
        { color: name === 'paint' ? [1, 1, 1] : tint },
      );
    }
    // The glass, and the car's own flank along its inner edge.
    const g = new THREE.Mesh(crop(plate(w * 0.955, h * 0.94, r * 0.92, 10), s < 0 ? 0.03 : 0.53, 0.44, Math.min(1, 0.44 * (h / w) * 3.4)), p.mirM);
    g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.0025).premultiply(T));
    grp.add(g);
    faces.push(g);
    const own = new THREE.Mesh(
      sheet(
        6,
        10,
        (a, b) => {
          const v = b - 0.5,
            in_ = -s * w * 0.4775,
            wide = w * lerp(0.17, 0.05, clamp(b * 1.5));
          return [in_ + s * a * wide * (b > 0.66 ? clamp((1 - b) / 0.34) ** 0.6 : 1), v * h * (round ? 0.62 : 0.86), 0.0034];
        },
        { flip: s > 0 },
      ),
      bend(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'FLIPY', { key: 'fitflank', noHook: true }),
    );
    own.applyMatrix4(T);
    grp.add(own);
    (m.flanks || (m.flanks = [])).push(own.material);
  }
  for (const q of kit.meshes({ shell: S.shell, chrome: S.chrome, paint })) grp.add(q);
  // The one inside: its foot sits on the glass or the header, and it faces the driver.
  const K = new Kit(),
    big = M.dim[1] > 2.6 ? 1.25 : 1,
    W = (id === 'bantam' || id === 'rod' ? 0.19 : 0.235) * big,
    H = 0.058 * big,
    x = id === 'concept' ? 0 : clamp(f.eye[0] + 0.3, -0.2, 0),
    top = Math.min(gl.y1, M.windshield.hi[1]) - 0.012,
    y = Math.min(top - 0.055 * big, f.eye[1] + 0.13),
    zg = gl.a + gl.b * (y + 0.02) + gl.c * x * x,
    z = Math.min(zg + 0.07, f.eye[2] - 0.34),
    T = new THREE.Matrix4().compose(
      V(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.07, Math.atan2(f.eye[0] - x, f.eye[2] - z) * 0.55, 0, 'YXZ')),
      V(1, 1, 1),
    ),
    black = [0.02, 0.02, 0.021];
  K.add('hard', pillow(W + 0.016, H + 0.014, 0.034, { e: 5, nu: 48, nv: 20 }), { m: T, at: [0, 0, -0.0165], color: black });
  const yt = Math.min(top + 0.03, y + 0.12),
    zt = gl.a + gl.b * Math.min(yt, gl.y1) + gl.c * x * x + 0.016;
  K.add(
    'hard',
    tube(
      [
        // Behind the glass until it is above the frame, however far the windscreen leans.
        [x, y + 0.005, z - 0.03],
        [x, y + H / 2 + 0.014, z - 0.034],
        [x, lerp(y + H / 2 + 0.014, yt, 0.6), lerp(z - 0.034, zt, 0.55)],
        [x, yt, zt],
      ],
      0.0065,
      { n: 14 },
    ),
    { color: black },
  );
  K.add('hard', pillow(0.05, 0.035, 0.018, { e: 3, nu: 20, nv: 12 }), { at: [x, yt, zt - 0.002], turn: [-0.5, 0, 0], color: black });
  const g = new THREE.Mesh(crop(plate(W, H, 0.014, 8), 0, 1, 0.86), p.mirM);
  g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.0025).premultiply(T));
  room.root.add(g);
  m.mir = g;
  for (const q of K.meshes(S)) room.root.add(q);
  // The model's own inside mirror hung in the way: it goes for good.
  for (const o of room.old) {
    const zt2 = M.windshield.hi[2],
      wide = /drover|rod|trail|astral/.test(id),
      drop = (a, b, d) =>
        id !== 'concept' &&
        Math.abs(a) < (wide ? 0.21 : 0.17) * big &&
        b < gl.y1 + (id === 'cab' ? 0.01 : wide ? (id === 'trail' ? 0.045 : 0.024) : -0.012) &&
        b > gl.y1 - 0.21 * big &&
        d > zt2 - 0.16 * big &&
        d < zt2 + 0.34 * big,
      q = { geometry: o.cut },
      r = { geometry: o.full };
    o.cut = cutBy(q, drop, true);
    o.full = cutBy(r, drop, true);
  }
  // The Hoshi's inner pillar trim stood free in the middle of the view: the body's own pillar is enough.
  if (id === 'hoshi')
    for (const o of room.old) {
      const strut = (a, b, d) => {
        const off = d - (gl.a + gl.b * b + gl.c * a * a);
        return Math.abs(a) > 0.3 && Math.abs(a) < 0.75 && b > gl.y0 + 0.02 && b < gl.y1 + 0.03 && off > 0.012 && off < 0.3;
      };
      if (!/^int/.test(o.q.name)) continue;
      o.cut = cutBy({ geometry: o.cut }, strut);
      o.full = cutBy({ geometry: o.full }, strut);
    }
  // The Raijin's windscreen is narrower than the hole it sits in: a black seal closes the slit beside it.
  if (id === 'raijin') {
    const [u0, v0, ku, kv] = m.rimOf.box,
      { data, width, height } = m.rimOf.t.image,
      J = new Kit(),
      edge = v => {
        const r = Math.min(height - 1, Math.max(0, Math.floor((v - v0) * kv * height)));
        let k = width - 1;
        while (k > 0 && data[(r * width + k) * 4] < 60) k--;
        return (k + 0.5) / width / ku + u0;
      },
      // A straight line down the glass, however coarse the picture of its outline is.
      mid = v0 + 0.5 / kv,
      lean = (edge(mid + 0.2) - edge(mid - 0.2)) / 0.4,
      line = v => edge(mid) + lean * (v - mid);
    for (const s of [-1, 1])
      J.add(
        'hard',
        sheet(
          3,
          14,
          (a, b) => {
            const y = lerp(gl.y0 + 0.03, gl.y1 - 0.01, b),
              x = s * (line((y - gl.y0) * gl.sl) + 0.004 + a * 0.045);
            return [x, y, gl.a + gl.b * y + gl.c * x * x + 0.006 + a * 0.03];
          },
          { flip: s < 0 },
        ),
        { color: black },
      );
    for (const q of J.meshes(S)) room.root.add(q);
  }
  // So do its own wipers: whatever lies on the glass away from its edge.
  const [u0, v0, ku, kv] = m.rimOf.box,
    D = m.rimOf.t.image;
  trimAway(
    m,
    room,
    (a, b, d) => {
      const u = (a - u0) * ku,
        v = ((b - gl.y0) * gl.sl - v0) * kv,
        off = d - (gl.a + gl.b * b + gl.c * a * a);
      if (u < 0 || v < 0 || u > 1 || v > 1 || off < -0.09 || off > 0.004 || (b - gl.y0) * gl.sl > m.rimOf.h * 0.6) return false;
      return D.data[(Math.min(D.height - 1, Math.floor(v * D.height)) * D.width + Math.min(D.width - 1, Math.floor(u * D.width))) * 4] > 85;
    },
    LOOSE,
  );
  room.inside(room.on);
}

/* ---------- wipers ---------- */
/** One mesh per wiper, laid on the glass every time it moves. Points are kept as distance along the arm, across it, and off the glass. */
export function hangWipers(m) {
  const S = shop(),
    O = (m.rimOf = outline(m.wsMesh, m.gl)),
    W = (m.wipe = wipersOf({ w: O.w, h: O.h, top: O.top }));
  m.wp = W.blades.map(b => {
    const k = new Kit(),
      R = b.reach,
      box = (r0, r1, w0, w1, h0, h1, color, name = 'shell', n = 14) => {
        const g = rbox(1, 1, 1, 0.12, 2),
          P = g.getAttribute('position');
        g.dispose();
        void P;
        k.add(
          name,
          sheet(8, n, (a, t) => {
            const e = [
              [-1, 0],
              [-1, 1],
              [-0.7, 1],
              [0.7, 1],
              [1, 1],
              [1, 0],
              [0.7, 0],
              [-0.7, 0],
              [-1, 0],
            ][Math.round(a * 8)];
            return [lerp(r0, r1, t), (e[0] * lerp(w0, w1, t)) / 2, lerp(h0, h1, e[1])];
          }),
          { color, uv: v => [v.x, v.y] },
        );
      };
    const black = [0.012, 0.012, 0.013],
      r0 = R * 0.12,
      mid = (r0 + R) / 2;
    box(r0, R, 0.0045, 0.0045, 0.0005, 0.007, [0.006, 0.006, 0.006], 'shell', 30);
    box(r0 + 0.01, R - 0.01, 0.011, 0.011, 0.007, 0.0125, black, 'shell', 30);
    for (const q of [0.24, 0.76]) box(lerp(r0, R, q) - 0.045, lerp(r0, R, q) + 0.045, 0.013, 0.013, 0.0125, 0.0165, black);
    box(lerp(r0, R, 0.24), lerp(r0, R, 0.76), 0.012, 0.012, 0.0165, 0.021, black);
    box(mid - 0.022, mid + 0.022, 0.022, 0.022, 0.018, 0.026, black);
    box(-0.012, mid + 0.01, 0.022, 0.012, 0.022, 0.03, black);
    box(-0.02, 0.02, 0.034, 0.034, 0.012, 0.034, black, 'shell', 4);
    const q = k.meshes({ shell: S.shell })[0];
    q.frustumCulled = false;
    q.castShadow = false;
    q.userData.flat = q.geometry.getAttribute('position').array.slice();
    m.grp.add(q);
    return q;
  });
  m.wiperAt = null;
}
/** k: 0 parked, 1 at the far end. Seen from inside, the parts lie the other way round, rubber nearest the eye. */
export function layWipers(m, k, inside) {
  const key = `${k.toFixed(4)}${inside}`;
  if (m.wiperAt === key) return;
  m.wiperAt = key;
  const { gl, wipe: W } = m,
    a = lerp(W.from, W.to, k),
    c = Math.cos(a),
    s = Math.sin(a),
    n = Math.hypot(1, gl.b);
  m.wp.forEach((q, i) => {
    const [x, y] = W.blades[i].at,
      F = q.userData.flat,
      A = q.geometry.getAttribute('position'),
      P = A.array;
    for (let j = 0; j < F.length; j += 3) {
      const r = F[j],
        w = F[j + 1],
        o = inside ? -(0.036 - F[j + 2]) * 0.7 : F[j + 2] + 0.002,
        u = x + c * r - s * w,
        v = y + s * r + c * w,
        Y = gl.y0 + v / gl.sl;
      P[j] = u;
      P[j + 1] = Y + (o * Math.abs(gl.b)) / n;
      P[j + 2] = gl.a + gl.b * Y + gl.c * u * u - o / n;
    }
    A.needsUpdate = true;
    if (!q.userData.lit) {
      q.userData.lit = true;
      q.geometry.computeVertexNormals();
    }
  });
}
/** What the glass shader needs to know about blades and edge. */
export function glassUniforms(m) {
  const B = m.wipe.blades;
  return {
    uGl: { value: new THREE.Vector4(m.gl.y0, m.gl.sl, m.gl.w, m.gl.h) },
    uBl: { value: [0, 1, 2].map(i => (B[i] ? new THREE.Vector3(B[i].at[0], B[i].at[1], B[i].reach) : new THREE.Vector3(0, 0, 0))) },
    uWr: { value: new THREE.Vector2(m.wipe.from, m.wipe.to) },
    uOut: { value: m.rimOf.t },
    uBox: { value: new THREE.Vector4(...m.rimOf.box) },
    uTall: { value: m.rimOf.h },
  };
}
