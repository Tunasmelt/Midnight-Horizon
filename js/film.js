// Replay and photos: shows the reel with cameras of its own, or stops time and lets the player walk round with a camera.
import { clamp, damp } from './core.js';
import { Reel, shotAt } from './reel.js';
import { ground } from './city/map.js';
const SEEN = ['lat', 's', 'yaw', 'y', 'tip', 'v', 'steer', 'thr', 'brk', 'a', 'gear', 'rpm', 'slip', 'heave', 'roll', 'pitch', 'gore'];
const LENS = [18, 85];

export class Film {
  constructor(game) {
    this.g = game;
    this.reel = new Reel(game.phone ? 10 : undefined);
    this.on = false;
    this.playing = false;
    this.t = 0;
    this.auto = true;
    this.hurts = new WeakMap();
  }
  /** Damage as it was at a moment: a copy is only made when something changed. */
  hurt(h) {
    if (!h) return null;
    const was = this.hurts.get(h);
    if (was && was.all === h.all && was.dead === h.dead) return was;
    const now = { at: [...h.at], all: h.all, dead: h.dead };
    this.hurts.set(h, now);
    return now;
  }
  get may() {
    const g = this.g;
    return g.mode !== 'menu' && !g.party.on && !g.bench && !g.lag && !g.garage;
  }
  /** Called for every frame of play. */
  record(dt) {
    const g = this.g;
    if (!(dt > 0) || !this.may) return;
    this.reel.run(dt, () => {
      const p = g.player,
        me = { x: p.lat, hurt: this.hurt(p.hurt), blink: p.blink, nos: g.tank.on };
      for (const k of SEEN) me[k] = p[k] ?? 0;
      const cars = new Map(),
        folk = new Map(),
        riders = new Map();
      for (const c of g.traffic.cars)
        if (Math.abs(c.s - p.s) < 190 && Math.abs(c.x - p.lat) < 190)
          cars.set(c, {
            T: c.T,
            col: c.col,
            dir: c.dir ?? 1,
            seed: c.seed,
            x: c.x,
            s: c.s,
            y: c.y || 0,
            yaw: c.yaw || 0,
            tip: c.tip || 0,
            v: c.v,
            a: c.a || 0,
            vx: c.vx || 0,
            hop: c.hop || 0,
            over: c.over || 0,
            brake: c.brake || 0,
            blink: c.blink || 0,
            hazard: c.hazard,
            parked: c.parked,
            lights: c.lights,
            police: c.police,
            id: c.id,
            hurt: this.hurt(c.hurt),
          });
      if (g.town.on) {
        for (const q of g.town.people.list)
          if (Math.hypot(q.x - p.lat, q.s - p.s) < 70)
            folk.set(q, {
              x: q.x,
              s: q.s,
              y: q.y,
              yaw: q.yaw,
              look: q.look,
              tint: q.tint,
              tall: q.tall,
              wear: q.wear,
              clip: q.clip,
              step: q.step,
              fall: q.fall && { turn: q.fall.turn },
            });
        for (const c of g.town.living.riders.list) riders.set(c, { ...c });
      }
      return { me, cars, folk, riders };
    });
  }
  open() {
    const g = this.g,
      p = g.player;
    if (this.on || !this.may) return false;
    this.on = true;
    this.was = {
      me: Object.fromEntries(SEEN.map(k => [k, p[k]])),
      hurt: p.hurt,
      view: g.vw,
      fov: g.cam.fov,
      paused: g.paused,
      cars: g.traffic.cars,
      look: { ...g.look },
      fade: g.fade,
    };
    const T = g.town;
    if (T.on) this.was.town = { cars: T.streets.cars, rivals: T.rivals, cops: T.cops, away: T.away, people: T.people.list, riders: T.living.riders.list };
    g.paused = true;
    this.free = { yaw: p.yaw + 2.5, pitch: 0.16, far: 6.2, lens: 40, tilt: 0, up: 0.7 };
    this.t = this.reel.length;
    this.playing = false;
    this.auto = false;
    g.view('chase');
    this.lens = 40;
    return true;
  }
  close() {
    if (!this.on) return;
    const g = this.g,
      p = g.player,
      W = this.was;
    this.on = this.playing = false;
    Object.assign(p, W.me);
    p.hurt = W.hurt;
    p.dent();
    g.traffic.cars = W.cars;
    if (W.town) {
      const T = g.town;
      T.streets.cars = W.town.cars;
      T.rivals = W.town.rivals;
      T.cops = W.town.cops;
      T.away = W.town.away;
      T.people.list = W.town.people;
      T.living.riders.list = W.town.riders;
      T.scene.at = null;
    }
    p.was = null;
    g.view(W.view);
    g.camInit = true;
    g.town.cam = null;
    this.was = null;
  }
  play(on = !this.playing) {
    if (on && this.t > this.reel.length - 0.1) this.t = 0;
    this.playing = on && this.reel.length > 1;
    this.auto = this.playing || this.auto;
  }
  seek(t) {
    this.t = clamp(t, 0, this.reel.length);
    this.playing = false;
  }
  /** Puts everybody where they were. dt: seconds that pass in the film. */
  apply(dt) {
    const g = this.g,
      p = g.player;
    if (this.playing) {
      this.t += dt;
      if (this.t >= this.reel.length) {
        this.t = this.reel.length;
        this.playing = false;
      }
    }
    const S = this.reel.at(this.t);
    if (!S) return;
    for (const k of SEEN) p[k] = S.me[k];
    p.was = null;
    if (p.hurt !== S.me.hurt && S.me.hurt) {
      p.hurt = S.me.hurt;
      p.dent();
    }
    const cars = S.cars.map(c => ({ ...c, s0: c.s, x0: c.x, yaw0: c.yaw }));
    if (g.town.on) {
      const T = g.town;
      T.streets.cars = cars;
      T.rivals = [];
      T.cops = [];
      T.away = [];
      T.people.list = S.folk;
      T.living.riders.list = S.riders;
    } else g.traffic.cars = cars;
  }
  /** Drag, pinch or wheel. */
  drag(dx, dy) {
    this.auto = false;
    this.free.yaw += dx * 0.006;
    this.free.pitch = clamp(this.free.pitch + dy * 0.004, -0.12, 1.35);
  }
  zoom(k) {
    this.auto = false;
    this.free.far = clamp(this.free.far * k, 1.6, 40);
  }
  camera(c, dt) {
    const p = this.g.player,
      F = this.free,
      town = this.g.town.on,
      y = p.y || 0,
      at = [p.lat, y + F.up, 0],
      foot = (x, z) => (town ? Math.max(0, ground(x, p.s - z)) : 0.02) + 0.22;
    let [px, py, pz] = [0, 0, 0],
      lens = F.lens,
      tilt = F.tilt,
      up = F.up;
    const f = [Math.sin(p.yaw), Math.cos(p.yaw)],
      put = (along, side, high) => {
        px = p.lat + f[0] * along + f[1] * side;
        pz = -(f[1] * along - f[0] * side);
        py = y + high;
      };
    if (this.auto) {
      const shot = shotAt(this.t),
        u = (this.t % 3.4) / 3.4;
      if (shot !== this.shot) {
        this.shot = shot;
        // The cameras beside the road stand still and let the car go by.
        const S = this.reel.at(Math.min(this.reel.length, this.t + 1.5))?.me;
        if (S) {
          const g = [Math.sin(S.yaw), Math.cos(S.yaw)];
          this.post = { x: S.x + g[0] * 4 + g[1] * 5.2, s: S.s + g[1] * 4 - g[0] * 5.2 };
        }
      }
      up = 0.7;
      tilt = 0;
      if (shot === 'low') {
        put(-6.4, 1.6, 0.55);
        lens = 46;
      } else if (shot === 'side') {
        put(0.8 - u * 1.6, 5.6, 0.9);
        lens = 40;
      } else if (shot === 'crane') {
        put(-9 + u * 3, -4, 6.5 - u * 3);
        lens = 40;
      } else if (shot === 'nose') {
        put(6.6, -1.5, 0.7);
        lens = 44;
      } else if (shot === 'orbit') {
        const a = u * 2.4 + 0.6;
        put(Math.cos(a) * 6.6, Math.sin(a) * 6.6, 1.7);
        lens = 40;
      } else if (this.post) {
        px = this.post.x;
        pz = -(this.post.s - p.s);
        py = Math.max(foot(px, pz), y + 0.7);
        lens = clamp(70 - Math.hypot(px - p.lat, pz) * 1.6, 20, 62);
      }
    } else {
      const flat = Math.cos(F.pitch) * F.far;
      px = p.lat - Math.sin(F.yaw) * flat;
      pz = Math.cos(F.yaw) * flat;
      py = y + F.up + Math.sin(F.pitch) * F.far;
    }
    py = Math.max(py, foot(px, pz));
    c.position.set(px, py, pz);
    const dx = at[0] - px,
      dy = y + up - py,
      dz = -pz;
    c.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), tilt);
    this.lens = dt > 0 ? damp(this.lens, lens, 9, dt) : lens;
    c.fov = clamp(this.auto ? this.lens : lens, ...LENS);
    c.aspect = this.g.cv.clientWidth / Math.max(1, this.g.cv.clientHeight) || 1;
    if (c.aspect < 1) c.fov = Math.min(88, c.fov * 1.25);
  }
  /** The picture as it stands, as a file. */
  async save() {
    const g = this.g,
      style = g.fade;
    g.fade = 0;
    g.player.hide();
    g.tick(0, 0);
    g.draw(1 / 60);
    const blob = await new Promise(r => g.cv.toBlob(r, 'image/jpeg', 0.94));
    g.fade = style;
    if (!blob) return null;
    const name = `midnight-express-${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}.jpg`,
      file = new File([blob], name, { type: blob.type });
    if (g.fingers && navigator.canShare?.({ files: [file] }))
      try {
        await navigator.share({ files: [file] });
        return name;
      } catch (e) {
        if (e.name === 'AbortError') return null;
      }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    return name;
  }
}
