// The showroom: the player's cars on a polished floor. The car turns, the camera and the lights stay put, so light slides over the paint.
import * as THREE from 'three';
import { bend, G, clamp, lerp } from '../core.js';
import { Carousel, Orbit } from '../carousel.js';
import { follow } from '../motion.js';
import { layWipers, drawKeys, drawScreen } from './cockpit.js';

const ROOM = 10,
  GAP = 5.6;
/** yaw is where the camera stands: 0 is behind the car. */
export const LOOKS = {
  front: ['Front', Math.PI - 0.62, 0.15, 0.66],
  side: ['Side', Math.PI / 2, 0.07, 0.62],
  back: ['Back', 0.6, 0.17, 0.66],
  top: ['Above', Math.PI - 0.8, 0.6, 0.8],
  inside: ['Inside'],
};

export class Showroom {
  constructor(game, ids, paintOf) {
    Object.assign(this, { game, ids, paintOf, cars: new Map(), waiting: new Set(), inside: false, lamps: true });
    this.walk = new Carousel(ids.length, 0);
    this.orbit = new Orbit({ length: 5, width: 2, height: 1.5, room: ROOM });
    this.head = { yaw: 0, pitch: 0, y: { at: 0, speed: 0 }, p: { at: 0, speed: 0 } };
    this.look = { sh: [0.97, 0.98, 1.05], hi: [1.03, 1, 0.97], sat: 1.08, con: 0.3, exp: 1, bloom: 0.55, grade: 1, aces: 1, fade: 0, sun: new THREE.Vector4() };
  }
  build() {
    const sc = (this.scene = new THREE.Scene());
    this.cam = new THREE.PerspectiveCamera(34, 1, 0.05, 80);
    this.cam.rotation.order = 'YXZ';
    const lit = (r, g, b) =>
      bend(new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide }), 'FLIPY', { key: 'lit', noHook: true });
    const tube = (w, h, d, x, y, z, m) => {
      const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      q.position.set(x, y, z);
      return q;
    };
    const warm = lit(2.6, 2.2, 1.7),
      cool = lit(0.85, 1.15, 1.75),
      amber = lit(2.2, 0.95, 0.2);
    const lights = new THREE.Group();
    for (const x of [-4.2, -1.4, 1.4, 4.2]) lights.add(tube(0.16, 0.05, 9, x, 4.6, -1, warm));
    for (let i = -6; i <= 6; i++) lights.add(tube(0.07, 3.4, 0.07, i * 2.3, 1.9, -9.6, i % 3 ? cool : amber));
    lights.add(tube(40, 0.05, 0.05, 0, 0.09, -9.5, amber));
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(60, 8, 0.2),
      bend(new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.85 }), 'FLIPY', { key: 'c', noHook: true }),
    );
    wall.position.set(0, 4, -9.9);
    sc.add(lights, wall);
    sc.background = new THREE.Color(0.006, 0.007, 0.01);

    this.reflections();
    this.lights();
    this.ground();
  }
  /** Also needed again after the graphics card resets. */
  reflections() {
    const sc = this.scene,
      tube = (w, h, d, x, y, z, m) => {
        const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
        q.position.set(x, y, z);
        return q;
      };
    // What the paint reflects: a dark room with long soft boxes, seen by the paint only.
    const studio = new THREE.Scene(),
      flat = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide });
    studio.add(
      new THREE.Mesh(new THREE.BoxGeometry(24, 10, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.035, 0.04, 0.05), side: THREE.BackSide })),
    );
    for (const x of [-4.2, -1.4, 1.4, 4.2]) studio.add(tube(0.9, 0.05, 12, x, 4.4, -1, flat(7, 6.1, 5.1)));
    studio.add(
      tube(0.1, 3.2, 9, -10, 1.6, 0, flat(1.6, 2.1, 3)),
      tube(0.1, 3.2, 9, 10, 1.6, 0, flat(2.6, 1.7, 0.9)),
      tube(16, 0.6, 0.1, 0, 1.1, -11, flat(2.6, 1.3, 0.4)),
      tube(24, 0.02, 24, 0, -0.6, 0, flat(0.02, 0.02, 0.024)),
    );
    this.env = this.game.sky.pm.fromScene(studio, 0.015, 0.1, 60);
    sc.environment = this.env.texture;
    sc.environmentIntensity = 0.8;
  }
  lights() {
    const sc = this.scene;

    const key = (this.key = new THREE.SpotLight(0xfff1dc, 170, 26, 0.62, 0.7, 1.7));
    key.position.set(2.4, 8.5, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    const rim = new THREE.SpotLight(0x9fc2ff, 120, 24, 0.7, 0.9, 1.7);
    rim.position.set(-5, 5, -7);
    sc.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xbfcfe6, 0x1a1512, 0.22));
  }
  ground() {
    const sc = this.scene;
    // Polished floor: a mirror picture of the room, sharper close by and fading towards the walls.
    this.floorU = { uMir: { value: null }, uSz: { value: new THREE.Vector2(1, 1) } };
    const blob = document.createElement('canvas');
    blob.width = blob.height = 128;
    const x2 = blob.getContext('2d');
    x2.filter = 'blur(9px)';
    x2.fillRect(24, 18, 80, 92);
    this.blob = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blob), transparent: true, depthWrite: false, opacity: 0.92, color: 0 });
    const floor = (this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 40),
      bend(new THREE.MeshStandardMaterial({ color: 0x1a1c21, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.25 }), 'FLIPY', {
        key: 'floor',
        noHook: true,
        uniforms: this.floorU,
        vpars: 'varying vec3 vF;',
        vmain: 'vF=(modelMatrix*vec4(position,1.)).xyz;',
        fpars: 'uniform sampler2D uMir;uniform vec2 uSz;varying vec3 vF;',
        color: '{vec2 q=abs(fract(vF.xz/2.4)-.5)*2.4;float seam=smoothstep(1.186,1.196,max(q.x,q.y));diffuseColor.rgb*=1.-.55*seam;}',
        post: '{vec2 su=gl_FragCoord.xy/uSz;su.x=1.-su.x;float far=length(vF.xz)*.18;vec3 r=vec3(0.);for(int i=0;i<5;i++){float k=float(i)-2.;r+=textureLod(uMir,su+vec2(0.,k*.004*(1.+far)),1.2+far*1.4+abs(k)*.5).rgb;}r*=.2;vec3 V=normalize(cameraPosition-vF);float fr=.10+.75*pow(1.-clamp(V.y,0.,1.),3.);outgoingLight+=capped(r)*fr*uShineK;}',
      }),
    ));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    sc.add(floor);
  }

  async open(id) {
    if (!this.scene) this.build();
    this.walk.jump(this.ids.indexOf(id));
    this.inside = false;
    this.orbit.y.at = this.orbit.yaw = Math.PI - 1.25;
    this.show('front');
    await this.fetch(id);
    if (this.game.garage) this.around();
  }
  /** The neighbours load quietly, so the next step is ready. */
  async around() {
    for (const d of [1, -1, 2, -2]) await this.fetch(this.ids[(this.walk.index + d + this.ids.length) % this.ids.length]);
  }
  async fetch(id) {
    if (this.cars.has(id) || this.waiting.has(id)) return;
    this.waiting.add(id);
    try {
      const m = await this.game.player.load(id),
        stand = new THREE.Group();
      this.cars.set(id, { id, m, stand });
      this.scene.add(stand);
      if (this.game.garage) this.dress(id);
    } catch (e) {
      if (id === this.id && this.game.garage) this.game.ui.toast('That car did not load. Pick another, or try it again.', 4);
      this.game.dbg.note(`Car ${id}: ${e.message || e}`);
    } finally {
      this.waiting.delete(id);
    }
  }
  /** Put the car's own parts on its stand, as they look from outside. */
  dress(id) {
    const c = this.cars.get(id);
    if (!c) return;
    const { m, stand } = c;
    if (!c.shade) {
      c.shade = new THREE.Mesh(new THREE.PlaneGeometry(m.M.dim[0] * 1.42, m.M.len * 1.2), this.blob);
      c.shade.rotation.x = -Math.PI / 2;
      c.shade.position.y = 0.004;
      c.shade.renderOrder = 1;
      // Some models stand a little above the ground; set the tyres down.
      c.low = Math.min(...Object.values(m.wheels).map(w => w.g.position.y - w.r)) + m.under.position.y;
      stand.add(c.shade);
    }
    stand.add(m.grp, m.under);
    m.grp.visible = true;
    m.room.inside(false);
    layWipers(m, 0, false);
    m.wsMesh.material = m.wsOut;
    m.wsMesh.renderOrder = 3;
    this.game.player.glassOutside(m, null);
    for (const g of m.glass) g.opacity = 0.5;
    for (const k in m.wheels) {
      const w = m.wheels[k];
      w.g.rotation.y = 0;
      for (const U of w.look) U.uBlur.value = 0;
      if (w.disc) w.disc.visible = false;
    }
    this.game.player.recolor(m, this.paintOf(id));
  }
  dressAll() {
    for (const id of this.cars.keys()) this.dress(id);
  }
  repaint() {
    for (const { id, m } of this.cars.values()) this.game.player.recolor(m, this.paintOf(id));
  }
  get id() {
    return this.ids[this.walk.index];
  }
  step(d) {
    this.inside = false;
    this.walk.go(d);
    this.chosen();
  }
  pick(id) {
    this.inside = false;
    this.walk.goTo(this.ids.indexOf(id));
    this.chosen();
  }
  chosen() {
    this.fetch(this.id).then(() => this.around());
    const c = this.cars.get(this.id);
    if (c) this.fit(c);
  }
  fit({ m }) {
    this.orbit.fit({ length: m.M.len, width: Math.min(m.M.dim[0], 2.8), height: m.M.dim[1] });
  }
  show(name) {
    if (name === 'inside') {
      this.inside = true;
      this.head.yaw = this.head.pitch = 0;
      return;
    }
    this.inside = false;
    const [, yaw, pitch, near] = LOOKS[name];
    this.orbit.look(yaw, pitch, near);
  }
  drag(dx, dy) {
    if (this.inside) {
      this.head.yaw = clamp(this.head.yaw + dx * 0.004, -2.4, 2.4);
      this.head.pitch = clamp(this.head.pitch + dy * 0.003, -0.6, 0.6);
    } else this.orbit.drag(dx, dy);
  }
  zoom(k) {
    if (!this.inside) this.orbit.zoom(k);
  }

  update(dt) {
    this.walk.update(dt);
    const now = this.cars.get(this.id);
    if (now) this.fit(now);
    this.orbit.update(dt);
    const inn = this.inn || (this.inn = { at: 0, speed: 0 });
    follow(inn, this.inside && now ? 1 : 0, 0.5, dt);
    this.ids.forEach((id, i) => {
      const c = this.cars.get(id);
      if (!c) return;
      const o = this.walk.offset(i),
        side = Math.min(1, Math.abs(o));
      c.stand.visible = Math.abs(o) < (this.game.oldShown ? 0.5 : 1.7) && (inn.at < 0.25 || Math.abs(o) < 0.5);
      c.stand.position.set(o * GAP, -(c.low || 0), -Math.abs(o) * 2.6);
      if (c.shade) c.shade.position.y = 0.004 + (c.low || 0);
      // Neighbours wait at an angle; the middle one follows the player's hand.
      const turn = -this.orbit.y.at,
        rest = -(Math.PI - 0.75) + (o > 0 ? 0.35 : -0.35) * side;
      c.stand.rotation.y = lerp(turn, turn + Math.atan2(Math.sin(rest - turn), Math.cos(rest - turn)), side);
      const on = this.lamps && Math.abs(o) < 0.5;
      for (const q of c.m.head) q.emissiveIntensity = on ? 5 : 0;
      for (const q of c.m.tail) q.emissiveIntensity = on ? 1.6 : 0;
      for (const q of c.m.blink) q.emissiveIntensity = 0;
    });
    for (const c of this.cars.values()) {
      const on = c === now && inn.at > 0.03;
      if (c.m.room.on !== on && this.game.garage) {
        c.m.room.inside(on);
        layWipers(c.m, 0, on);
      }
    }
    // Dials and keys as they look with the engine off.
    if (now && inn.at > 0.03) {
      const p = this.game.player,
        q = Object.assign(Object.create(p), { m: now.m, C: now.m.C, id: now.id, v: 0, rpm: 0 }),
        st = this.game.st || {};
      now.m.room.update(dt, st, q, 0.3);
      if (this.seen !== now.id) {
        this.seen = now.id;
        drawKeys(q, st);
      }
      if (now.m.room.screenMat) drawScreen(q, st);
    } else this.seen = null;
    if (now?.shade) this.scene.environmentIntensity = lerp(0.8, 1.15, inn.at);
    this.aim(inn.at, now, dt);
  }
  aim(inn, now, dt) {
    const c = this.cam,
      [x, y, z] = this.orbit.eye(),
      W = innerWidth,
      H = innerHeight,
      wide = W > 820,
      tall = now ? now.m.M.dim[1] : 1.4;
    c.aspect = W / H;
    const mid = tall * 0.42;
    const far = Math.hypot(x, z) * clamp(tall / 1.75, 1, 1.32) * (wide ? 1 : clamp(1.5 / c.aspect, 1, 1.9));
    c.position.set(0, y, far);
    c.rotation.set(Math.atan2(mid - y, far), 0, 0);
    c.fov = 40;
    if (inn > 0.001 && now) {
      const h = this.head;
      follow(h.y, h.yaw, 0.25, dt);
      follow(h.p, h.pitch, 0.25, dt);
      now.stand.updateMatrixWorld(true);
      const e = now.m.eye.clone();
      now.stand.localToWorld(e);
      const k = inn * inn * (3 - 2 * inn),
        yaw = now.stand.rotation.y + h.y.at;
      c.position.lerp(e, k);
      c.rotation.set(lerp(c.rotation.x, h.p.at - 0.1, k), lerp(0, Math.atan2(Math.sin(yaw), Math.cos(yaw)), k), 0);
      c.fov = lerp(40, 66, k);
    }
    // Keep the car clear of the panel.
    if (wide) c.setViewOffset(W, H, -W * 0.15 * (1 - inn), 0, W, H);
    else c.setViewOffset(W, H, 0, H * 0.17 * (1 - inn), W, H);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  draw(dt) {
    const { r, post, rrt } = this.game,
      c = this.cam,
      flip = G.uFlip.value,
      wet = G.uWet.value;
    G.uWet.value = 0;
    this.floorU.uMir.value = rrt.texture;
    this.floorU.uSz.value.set(post.w, post.h);
    r.shadowMap.enabled = true;
    const e = c.projectionMatrix.elements,
      mirror = () => {
        for (const i of [0, 4, 8, 12]) e[i] *= -1;
        c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      };
    if (this.key.shadow.map) {
      this.floor.visible = false;
      this.blob.visible = false;
      G.uFlip.value = -1;
      mirror();
      r.shadowMap.needsUpdate = false;
      r.setRenderTarget(rrt);
      r.autoClear = true;
      r.render(this.scene, c);
      mirror();
      G.uFlip.value = 1;
      this.floor.visible = true;
      this.blob.visible = true;
    }
    r.shadowMap.needsUpdate = true;
    post.A.texture.generateMipmaps = true;
    r.setRenderTarget(post.A);
    r.autoClear = true;
    r.render(this.scene, c);
    this.game.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    this.look.fade = clamp(this.game.fade);
    post.render(post.A, this.look, dt);
    G.uFlip.value = flip;
    G.uWet.value = wet;
  }
}
