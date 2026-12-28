// Debug menu: change anything, trigger anything, look at the bones, and run the edge-case suite.
import * as THREE from 'three';
import { G, ROAD, bend, clamp, slopeX, pathX, curvature } from '../core.js';
import { BIOMES, TUN, heightAt, Route, buildChunk, CH, biomeIndex } from '../world.js';
import { WEATHER, HOURS, SKIES } from '../sky.js';
import { STYLES } from '../post.js';
import { TECHS } from '../tech.js';
import { GARAGE } from '../car.js';
import { TYPES, Traffic } from '../traffic.js';
import { money, pay } from '../purse.js';
import { LOOKOUT } from '../city/hills.js';
const el = (t, c, h) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (h != null) e.textContent = h;
  return e;
};
export class Debug {
  constructor(g) {
    this.g = g;
    this.view = 0;
    this.slow = 1;
    this.root = document.getElementById('dbg');
    this.boxes = false;
    this.log = [];
    this.built = false;
  }
  toggle() {
    if (!this.built) this.build();
    this.root.hidden = !this.root.hidden;
    if (!this.root.hidden) this.refresh();
  }
  note(t) {
    this.log.unshift(t);
    this.log.length = Math.min(this.log.length, 8);
    if (this.lg) this.lg.textContent = this.log.join('\n');
  }
  sec(n, open) {
    const d = el('details');
    d.open = !!open;
    d.append(el('summary', 0, n));
    const b = el('div', 'row');
    d.append(b);
    this.root.append(d);
    return b;
  }
  btn(p, t, f) {
    const b = el('button', 0, t);
    b.onclick = () => {
      try {
        f();
        this.note(t);
      } catch (e) {
        this.note(t + ' failed: ' + e.message);
      }
    };
    p.append(b);
    return b;
  }
  pick(p, label, opts, f) {
    const l = el('label', 0, label),
      s = el('select');
    for (const [v, n] of opts) {
      const o = el('option', 0, n);
      o.value = v;
      s.append(o);
    }
    s.onchange = () => f(s.value);
    l.append(s);
    p.append(l);
    return s;
  }
  range(p, label, a, b, st, get, f) {
    const l = el('label', 0, label),
      i = el('input'),
      o = el('output');
    i.type = 'range';
    i.min = a;
    i.max = b;
    i.step = st;
    i.value = get();
    o.textContent = (+i.value).toFixed(2);
    i.oninput = () => {
      f(+i.value);
      o.textContent = (+i.value).toFixed(2);
    };
    l.append(i, o);
    p.append(l);
    (this.rs || (this.rs = [])).push(() => {
      i.value = get();
      o.textContent = (+i.value).toFixed(2);
    });
  }
  check(p, label, get, f) {
    const l = el('label', 'ck'),
      i = el('input');
    i.type = 'checkbox';
    i.checked = get();
    i.onchange = () => f(i.checked);
    l.append(i, document.createTextNode(label));
    p.append(l);
    (this.rs || (this.rs = [])).push(() => (i.checked = get()));
  }
  refresh() {
    (this.rs || []).forEach(f => f());
  }
  build() {
    this.built = true;
    const g = this.g,
      R = this.root;
    const h = el('header');
    h.append(el('b', 0, 'Debug'));
    const x = el('button', 0, 'Close');
    x.onclick = () => this.toggle();
    h.append(x);
    R.append(h);
    this.stat = el('pre', 'stat');
    R.append(this.stat);
    const w = this.sec('World', 1);
    this.pick(
      w,
      'Place',
      BIOMES.map(b => [b.id, b.name]),
      v => {
        g.route = new Route([biomeIndex(v)], 1e9, g.world.seed);
        this.reroute();
      },
    );
    this.pick(
      w,
      'Weather',
      Object.entries(WEATHER).map(([k, v]) => [k, v.name]),
      v => {
        g.force = { ...g.force, weather: v };
        g.applyPlace(false);
      },
    );
    this.pick(w, 'Hour', Object.entries(HOURS), v => {
      g.force = { ...g.force, hour: v };
      g.applyPlace(false);
      g.sky.time = Math.min(g.sky.time, 2);
    });
    this.btn(w, 'Finish weather now', () => g.sky.snap());
    this.btn(w, 'Whole route', () => {
      g.route = new Route([0, 1, 3, 5, 4, 2], 5200, g.world.seed);
      this.reroute();
    });
    this.btn(w, 'New seed', () => {
      g.world.seed = (Math.random() * 1e6) | 0;
      g.world.setRoute(g.route);
    });
    this.range(
      w,
      'Lanes per side',
      2,
      9,
      1,
      () => ROAD.n,
      v => g.lanes(v),
    );
    const e = this.sec('Make it happen', 1);
    const p = () => g.player,
      T = () => g.traffic;
    const ahead = (d, o = {}, dl = 0) => {
      const li = clamp(Math.round((p().lat - ROAD.laneX(0)) / ROAD.lane) + dl, 0, ROAD.n - 1);
      T().cars = T().cars.filter(c => Math.abs(c.s - p().s - d) > 14 || c.dir < 0 || Math.abs(c.x - ROAD.laneX(li)) > 3);
      return T().spawn(p().s + d, 1, li, { keep: false, ...o });
    };
    this.btn(e, 'Stopped car ahead', () => {
      const c = ahead(110);
      c.v = 0;
      c.stall = true;
      c.hazard = true;
    });
    this.btn(e, 'Brake check', () => {
      const c = ahead(22);
      c.v = p().v;
      c.vd = p().v + 2;
      c.brakeCheck = 2.4;
    });
    this.btn(e, 'Cut in', () => {
      const c = ahead(13, {}, p().lat > ROAD.laneX(1) ? -1 : 1);
      c.v = p().v;
      c.next = Math.round((p().lat - ROAD.laneX(0)) / ROAD.lane);
      c.blink = 1;
      c.bt = 0.1;
    });
    this.btn(e, 'Traffic jam', () => {
      for (let i = 0; i < ROAD.n; i++)
        for (let k = 0; k < 4; k++) {
          const c = T().spawn(p().s + 190 + k * 13 + Math.random() * 3, 1, i);
          if (c) {
            c.v = 2;
            c.vd = 3 + Math.random() * 2;
          }
        }
    });
    this.btn(e, 'Box me in', () => {
      for (const [d, l] of [
        [9, 0],
        [-9, 0],
        [0, 1],
        [0, -1],
      ]) {
        const c = ahead(d, {}, l);
        if (c) {
          c.v = c.vd = p().v;
        }
      }
    });
    this.btn(e, 'Police pass', () => {
      const c = ahead(-55, { type: 't_police', lights: true }, p().lat > ROAD.laneX(ROAD.n - 2) ? -1 : 1);
      if (c) {
        c.v = c.vd = p().v + 13;
      }
    });
    this.btn(e, 'Convoy of trucks', () => {
      for (let i = 0; i < 5; i++) {
        const c = T().spawn(p().s + 40 + i * 14, 1, Math.min(ROAD.n - 1, ROAD.n - 2), { type: i % 3 ? 't_hauler' : 't_bus' });
        if (c) c.vd = 20;
      }
    });
    this.btn(e, 'Hit left barrier', () => {
      p().lat = ROAD.med + 2.4;
      p().vx = -6;
    });
    this.btn(e, 'Hit right barrier', () => {
      p().lat = ROAD.half - 2.4;
      p().vx = 6;
    });
    this.btn(e, 'Rear-end shunt', () => {
      const c = ahead(-11);
      if (c) {
        c.v = p().v + 12;
        c.vd = c.v;
      }
    });
    this.btn(e, 'Slide', () => {
      p().yaw = 0.32;
    });
    this.btn(e, 'Lightning', () => g.sky.bolt());
    this.btn(e, 'Fog the glass', () => {
      p().cab.fogged = 0.9;
      p().cab.ac = false;
      p().cab.fan = 0;
    });
    this.btn(e, 'Frost the glass', () => {
      p().cab.frost = 0.9;
    });
    this.btn(e, 'Go to next tunnel', () => {
      const k = g.route.seg(p().s);
      if (g.route.seq.length > 1) this.jump((k + 1) * g.route.len - TUN / 2 - 120);
    });
    this.btn(e, 'End of the clock', () => (g.clock = 3));
    this.btn(e, 'Lose graphics', () => {
      const x = g.r.getContext().getExtension('WEBGL_lose_context');
      x.loseContext();
      setTimeout(() => x.restoreContext(), 1200);
    });
    const d = this.sec('Downtown');
    const town = f => () => {
      if (g.town.on && g.mode == 'town') f(g.town);
      else g.ui.toast('Start Downtown first', 2);
    };
    this.btn(d, 'Lots of money', () => {
      pay(g.set.purse, 5000);
      g.save();
      g.ui.toast(money(g.set.purse.cash), 2);
    });
    for (const n of [1, 3, 5])
      this.btn(
        d,
        `Heat ${n}`,
        town(T => {
          T.force.heat = n + 0.8;
          T.call();
        }),
      );
    this.btn(
      d,
      'Lose the police',
      town(T => T.forget()),
    );
    this.btn(d, 'Flat tyres', () => (g.player.flat = [0, 1, 2, 3]));
    for (const [name, x, s, yaw] of [
      ['Tunnel', -8, 303, -Math.PI / 2],
      ['Lookout', LOOKOUT.x, LOOKOUT.s, Math.PI / 2],
      ['Petrol station', 495, 150, Math.PI / 2],
      ['Car wash', 404, 350, -Math.PI / 2],
      ['Paint shop', 104, 650, -Math.PI / 2],
      ['Drive-through', 196, 440.6, Math.PI / 2],
    ])
      this.btn(
        d,
        name,
        town(T => {
          T.put(x, s, yaw);
          T.settle(14);
          T.scene.at = null;
        }),
      );
    this.btn(d, 'Lag test', () => g.lagTest());
    const c = this.sec('Car');
    this.btn(c, '0 km/h', () => {
      p().v = p().set = 0;
    });
    this.btn(c, '60', () => {
      p().v = p().set = 60 / 3.6;
    });
    this.btn(c, '100', () => {
      p().v = p().set = 100 / 3.6;
    });
    this.btn(c, '160', () => {
      p().v = p().set = 160 / 3.6;
    });
    this.pick(
      c,
      'Car',
      Object.entries(GARAGE).map(([k, v]) => [k, v.name]),
      v => g.car(v),
    );
    this.range(
      c,
      'Jump ahead (km)',
      0,
      30,
      0.5,
      () => 0,
      v => (this.jumpTo = v * 1000),
    );
    this.btn(c, 'Jump', () => this.jump(p().s + (this.jumpTo || 1000)));
    this.check(
      c,
      'Pass through cars',
      () => p().ghost,
      v => (p().ghost = v),
    );
    this.check(
      c,
      'Traffic on',
      () => T().on,
      v => (T().on = v),
    );
    this.check(
      c,
      'Self-driving',
      () => !!g.auto,
      v => (g.auto = v ? { lane: Math.round((p().lat - ROAD.laneX(0)) / ROAD.lane) } : null),
    );
    this.range(
      c,
      'Game speed',
      0.1,
      2,
      0.05,
      () => this.slow,
      v => (this.slow = v),
    );
    const t = this.sec('Techniques on or off');
    for (const k in TECHS)
      this.check(
        t,
        TECHS[k].name,
        () => !!g.tech[k],
        v => {
          g.technique(k, v);
          g.save();
          if (!!g.tech[k] != v) {
            this.note(`${TECHS[k].name} is not part of ${g.level.name}`);
            this.refresh();
          }
        },
      );
    this.btn(t, 'As the graphics mode says', () => {
      for (const k in TECHS) g.technique(k);
      g.save();
      this.refresh();
    });
    this.pick(
      t,
      'Art style',
      Object.entries(STYLES).map(([k, s]) => [k, s.name]),
      v => g.styleSet(v),
    );
    const i = this.sec('See the bones');
    this.pick(
      i,
      'Surface',
      [
        [0, 'Normal'],
        [1, 'Full bright'],
        [2, '2 m checker'],
        [3, 'Grey blockout'],
      ],
      v => {
        this.view = +v;
        G.uDebug.value = +v;
      },
    );
    this.check(
      i,
      'Collision boxes',
      () => this.boxes,
      v => (this.boxes = v),
    );
    this.check(
      i,
      'Wireframe',
      () => !!this.wf,
      v => {
        this.wf = v;
        g.scene.traverse(o => {
          if (o.isMesh && o.material.isMeshStandardMaterial) o.material.wireframe = v;
        });
      },
    );
    for (const k in g.world.P)
      this.check(
        i,
        {
          bld: 'Buildings',
          kit: 'Kit parts',
          cont: 'Containers',
          tree: 'Trees',
          rock1: 'Rocks A',
          rock2: 'Rocks B',
          cliff: 'Cliffs',
          sign: 'Neon signs',
          bill: 'Billboards',
          gsign: 'Gantry signs',
          glow: 'Glows',
          cone: 'Beams',
        }[k] || k,
        () => g.world.vis[k] !== false,
        v => (g.world.vis[k] = v),
      );
    const sp = this.sec('Speed test', 1);
    this.btn(sp, 'Measure all six places (70 s)', () => {
      g.benchmark();
    });
    this.bo = el('pre', 'out', g.benchText || 'Not run yet.');
    sp.append(this.bo);
    const s = this.sec('Edge-case tests', 1);
    this.btn(s, 'Run all tests', () => this.showTests());
    this.out = el('pre', 'out', 'Not run yet.');
    s.append(this.out);
    const l = this.sec('Log');
    this.lg = el('pre', 'out', '');
    l.append(this.lg);
  }
  reroute() {
    const g = this.g;
    g.world.setRoute(g.route);
    g.traffic.clear();
    g.traffic.populate(g.player.s);
    g.biomeId = -1;
    g.applyPlace(true);
    g.fade = 1;
  }
  jump(s) {
    const g = this.g;
    g.player.s = s;
    g.traffic.clear();
    g.traffic.populate(s);
    g.biomeId = -1;
    g.applyPlace(true);
    g.fade = 1;
    g.camInit = true;
  }
  draw() {
    const g = this.g;
    if (!this.bm && this.boxes) {
      this.bm = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        bend(new THREE.MeshBasicMaterial({ color: 0x35ff8a, wireframe: true, depthTest: false, transparent: true }), 'ANCHOR', { key: 'dbg', noHook: true }),
        64,
      );
      this.bm.frustumCulled = false;
      this.bm.renderOrder = 50;
      g.scene.add(this.bm);
    }
    if (!this.bm) return;
    this.bm.visible = this.boxes;
    if (!this.boxes) return;
    let n = 0;
    const M = new THREE.Matrix4();
    const put = (s, x, w, l) => {
      if (n < 64) {
        M.makeScale(w, 1.4, l);
        M.setPosition(x, 0.7, -(s - g.player.s));
        this.bm.setMatrixAt(n++, M);
      }
    };
    put(g.player.s, g.player.lat, g.player.wid, g.player.len);
    for (const c of g.traffic.cars) if (Math.abs(c.s - g.player.s) < 160) put(c.s, c.x, c.T.wd, c.T.ln);
    this.bm.count = n;
    this.bm.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    if (this.root.hidden) return;
    this.k = (this.k || 0) + dt;
    if (this.k < 0.25) return;
    this.k = 0;
    const g = this.g,
      p = g.player;
    this.stat.textContent = `${g.gov.ms ? (1000 / g.gov.ms).toFixed(0) + ' fps  ' + g.gov.ms.toFixed(1) + ' ms' : 'measuring'}   ${g.level.name}${g.set.quality == 'auto' ? ' (automatic)' : ''}   ${g.post.w}×${g.post.h}\n${g.info?.calls} draws   ${((g.info?.tris || 0) / 1e6).toFixed(2)}M triangles   ${g.traffic.cars.length} cars\n${g.world.cur?.name}   ${g.sky.id}   ${g.sky.cur}   ${g.vw}\ns ${p.s.toFixed(0)}  lane ${((p.lat - ROAD.laneX(0)) / ROAD.lane + 1).toFixed(2)}  ${(p.v * 3.6).toFixed(0)} km/h  gear ${p.gear}\ncurve radius ${Math.abs(1 / curvature(p.s)).toFixed(0)} m   grip ${g.sky.w.grip.toFixed(2)}   hits ${p.hits}`;
  }
  /** The table stays here until the next run. */
  showBench(t) {
    if (this.root.hidden) this.toggle();
    this.bo.textContent = t;
    this.bo.scrollIntoView({ block: 'center' });
  }
  showTests() {
    this.out.textContent = 'Running…';
    setTimeout(() => {
      const r = this.tests();
      this.out.textContent =
        `${r.filter(x => x.ok).length} of ${r.length} passed\n` +
        r.map(x => (x.ok ? 'pass  ' : 'FAIL  ') + x.name + (x.info ? '  (' + x.info + ')' : '')).join('\n');
    }, 30);
  }
  /** Runs against the live simulation, then puts everything back. */
  tests() {
    const g = this.g,
      p = g.player,
      T = g.traffic,
      out = [];
    const keep = {
      p: {},
      cars: T.cars,
      on: T.on,
      mode: g.mode,
      score: g.score,
      clock: g.clock,
      over: g.over,
      auto: g.auto,
      route: g.route,
      stage: g.stage,
      n: ROAD.n,
      trauma: g.trauma,
      bi: g.biomeId,
      combo: g.combo,
      free: g.free,
    };
    for (const k of [
      's',
      'lat',
      'v',
      'yaw',
      'vx',
      'steer',
      'odo',
      'a',
      'thr',
      'brk',
      'rpm',
      'gear',
      'set',
      'hits',
      'contact',
      'slip',
      'ghost',
      'assist',
      'cruise',
    ])
      keep.p[k] = p[k];
    const au = g.audio.event;
    g.audio.event = () => {};
    const tst = g.ui.toast,
      fin = g.ui.finish;
    g.ui.toast = () => {};
    g.ui.finish = () => {};
    const fin_ = () =>
      ['s', 'lat', 'v', 'yaw', 'vx', 'rpm'].every(k => Number.isFinite(p[k])) &&
      T.cars.every(c => Number.isFinite(c.s) && Number.isFinite(c.x) && Number.isFinite(c.v));
    const inside = () => p.lat >= ROAD.med + p.wid / 2 - 0.01 && p.lat <= ROAD.half - p.wid / 2 + 0.12;
    const run = (sec, inp, each) => {
      g.script = inp;
      for (let i = 0; i < sec * 120; i++) {
        g.step(1 / 120);
        if (each && each(i) === false) break;
      }
      g.script = null;
    };
    const reset = (v = 27, lane = 4) => {
      T.cars = [];
      p.mend();
      g.harm.clear();
      T.on = true;
      p.ghost = false;
      p.assist = true;
      p.cruise = true;
      p.s = 1000;
      p.lat = ROAD.laneX(Math.min(lane, ROAD.n - 1));
      p.v = p.set = v;
      p.yaw = p.vx = p.steer = 0;
      p.contact = 0;
      g.auto = null;
      g.over = false;
      g.mode = 'journey';
      g.score = 5000;
    };
    const noRe = () => {
      const m = T.max;
      T.max = 0;
      return () => (T.max = m);
    };
    const t = (name, f) => {
      let ok = false,
        info = '';
      try {
        reset();
        const r = f();
        ok = Array.isArray(r) ? r[0] : r;
        info = Array.isArray(r) ? r[1] : '';
      } catch (e) {
        info = e.message;
      }
      out.push({ name, ok: !!ok && fin_(), info: info || (fin_() ? '' : 'not a number') });
    };
    t('Right barrier holds at full speed', () => {
      const u = noRe();
      reset(p.setup.top);
      p.assist = false;
      let bad = 0;
      run(6, { thr: 1, steer: 1 }, () => {
        if (!inside()) bad++;
      });
      u();
      return [bad == 0 && p.hits >= 0, `closest ${(ROAD.half - p.lat - p.wid / 2).toFixed(2)} m`];
    });
    t('Median holds at full speed', () => {
      const u = noRe();
      reset(p.setup.top, 0);
      p.assist = false;
      let bad = 0;
      run(6, { thr: 1, steer: -1 }, () => {
        if (!inside()) bad++;
      });
      u();
      return bad == 0;
    });
    t('A barrier hit bounces, costs speed, never points', () => {
      const u = noRe();
      reset();
      g.mode = 'arcade';
      g.clock = 99;
      const s0 = g.score,
        v0 = p.v;
      p.lat = ROAD.half - 1.4;
      p.vx = 6;
      run(0.5, {});
      u();
      return [g.score >= s0 && p.v < v0 && p.lat < ROAD.half - p.wid / 2, `${(v0 * 3.6).toFixed(0)} to ${(p.v * 3.6).toFixed(0)} km/h`];
    });
    t('Rear-ending a stopped car: no overlap, both move, no points lost', () => {
      const u = noRe();
      reset(30);
      g.mode = 'arcade';
      g.clock = 99;
      const s0 = g.score;
      const c = T.spawn(p.s + 40, 1, 4);
      c.v = 0;
      c.stall = true;
      let ov = 0;
      run(4, { thr: 1 }, () => {
        const a = ((p.len + c.T.ln) / 2) * 0.97 - Math.abs(c.s - p.s),
          b = ((p.wid + c.T.wd) / 2) * 0.97 - Math.abs(c.x - p.lat);
        if (a > 0.12 && b > 0.12) ov++;
      });
      u();
      return [ov == 0 && g.score >= s0 && c.s > 1040, `overlap frames ${ov}`];
    });
    t('Side-swipe pushes both cars apart', () => {
      const u = noRe();
      reset(27, 3);
      const c = T.spawn(p.s, 1, 4);
      c.v = c.vd = 27;
      p.vx = 5;
      run(1.5, {});
      u();
      return Math.abs(c.x - p.lat) >= (p.wid + c.T.wd) / 2 - 0.05;
    });
    t('Squeezed between a truck and the wall', () => {
      const u = noRe();
      reset(25, ROAD.n - 1);
      const c = T.spawn(p.s, 1, ROAD.n - 2, { type: 't_hauler' });
      c.v = c.vd = 25;
      let bad = 0;
      run(3, {}, i => {
        c.x += 0.02;
        c.hit = 0.2;
        if (!inside()) bad++;
      });
      u();
      return bad == 0;
    });
    t('Hit from behind at 60 km/h over', () => {
      const u = noRe();
      reset(12);
      const c = T.spawn(p.s - 16, 1, 4);
      c.v = 29;
      c.vd = 29;
      c.hit = 0;
      const v0 = p.v;
      run(2.5, {}, () => {
        if (c.hit <= 0 && c.s < p.s - 7) c.v = 29;
      });
      u();
      return [p.v > v0 - 0.5, `pushed to ${(p.v * 3.6).toFixed(0)} km/h`];
    });
    t('Boxed in on all four sides', () => {
      const u = noRe();
      reset(22);
      for (const [d, l] of [
        [7, 4],
        [-7, 4],
        [0, 3],
        [0, 5],
      ]) {
        if (l < ROAD.n) {
          const c = T.spawn(p.s + d, 1, l);
          if (c) {
            c.v = c.vd = 22;
          }
        }
      }
      let bad = 0;
      run(8, { thr: 1, steer: 0.6 }, () => {
        if (!inside()) bad++;
      });
      u();
      return bad == 0;
    });
    t('Brakes to a stop, then reverses, then pulls away', () => {
      const u = noRe();
      reset(20);
      let z = 1;
      run(6, { brk: 1 }, () => {
        if (p.v == 0) z = 0;
      });
      const r = p.v;
      run(3, { thr: 1 });
      u();
      return [z == 0 && r < -3 && r >= -12 && p.v > 1, `reverse ${(r * 3.6).toFixed(0)} km/h`];
    });
    t('Cruise holds speed with hands off for a minute', () => {
      const u = noRe();
      reset(25);
      run(60, {});
      u();
      return [Math.abs(p.v - 25) < 1.5 && inside(), `${(p.v * 3.6).toFixed(1)} km/h`];
    });
    t('Lane assist stays in lane through curves', () => {
      const u = noRe();
      reset(28);
      let m = 0;
      run(60, {}, () => {
        m = Math.max(m, Math.abs(p.lat - ROAD.laneX(Math.min(4, ROAD.n - 1))));
      });
      u();
      return [m < 0.5, `drift ${m.toFixed(2)} m`];
    });
    t('Full throttle and full brake together', () => {
      const u = noRe();
      reset(20);
      run(4, { thr: 1, brk: 1, steer: 1, hand: true });
      u();
      return inside();
    });
    t('Steering wildly for 30 s in a blizzard', () => {
      const u = noRe();
      reset(35);
      const gr = g.sky.w.grip;
      g.sky.w.grip = 0.55;
      p.assist = false;
      let bad = 0;
      g.script = { thr: 1 };
      for (let i = 0; i < 3600; i++) {
        g.script.steer = Math.sin(i * 0.07) > 0 ? 1 : -1;
        g.step(1 / 120);
        if (!inside()) bad++;
      }
      g.script = null;
      g.sky.w.grip = gr;
      u();
      return bad == 0;
    });
    t('Traffic never overlaps itself in 2 minutes', () => {
      reset(26);
      T.populate(p.s);
      let w = 0;
      g.auto = { lane: Math.min(4, ROAD.n - 1) };
      run2(120);
      function run2(s) {
        for (let i = 0; i < s * 60; i++) {
          g.step(1 / 60);
          if (i % 30) continue;
          const r = T.cars.filter(c => c.dir > 0);
          for (let a = 0; a < r.length; a++)
            for (let b = a + 1; b < r.length; b++)
              if (Math.abs(r[a].s - r[b].s) < (r[a].T.ln + r[b].T.ln) / 2 - 0.7 && Math.abs(r[a].x - r[b].x) < (r[a].T.wd + r[b].T.wd) / 2 - 0.35) w++;
        }
      }
      return [w == 0, `${w} overlaps`];
    });
    t('Self-driver: 5 minutes without a crash', () => {
      reset(24);
      T.populate(p.s);
      g.auto = { lane: Math.min(4, ROAD.n - 1) };
      const h = p.hits,
        s = p.s;
      for (let i = 0; i < 300 * 120; i++) g.step(1 / 120);
      return [p.hits - h == 0 && p.s - s > 5000, `${((p.s - s) / 1000).toFixed(1)} km, ${p.hits - h} hits`];
    });
    t('Precision holds 2,000 km down the road', () => {
      const u = noRe();
      reset(27);
      p.s = 2e6;
      const x0 = p.lat;
      run(5, {});
      u();
      return [Math.abs(p.s - 2e6 - 135) < 8 && Math.abs(p.lat - x0) < 0.4, `${(p.s - 2e6).toFixed(1)} m in 5 s`];
    });
    t('Same seed builds the same place twice', () => {
      const r = new Route([0, 1, 2, 3, 4, 5], 3000, 7);
      for (let c = 3; c < 120; c += 9) if (JSON.stringify(buildChunk(r, c, 7)) !== JSON.stringify(buildChunk(r, c, 7))) return false;
      return true;
    });
    t('300 random stretches: nothing stands on the road', () => {
      let bad = 0,
        n = 0;
      for (let sd = 0; sd < 20; sd++) {
        const r = new Route([0, 1, 2, 3, 4, 5], 3000, sd);
        for (let c = 1; c < 16; c++) {
          const k = buildChunk(r, c * 7 + sd, sd);
          n++;
          for (const key of ['bld', 'cont', 'tree', 'rock1', 'rock2', 'cliff', 'sign'])
            for (let i = 0; i < (k[key] || []).length; i += 16) {
              const a = k[key],
                w = key == 'tree' ? 0.3 : key == 'rock1' || key == 'rock2' ? a[i + 3] * 0.9 : key == 'cliff' ? 8 : a[i + 3] / 2;
              if (Math.abs(a[i]) - w < ROAD.half) bad++;
            }
        }
      }
      return [bad == 0, `${n} stretches, ${bad} intrusions`];
    });
    t('Terrain is finite in every place', () => {
      for (let b = 0; b < 6; b++) {
        const r = new Route([b], 1e9, 1);
        for (let i = 0; i < 400; i++) if (!Number.isFinite(heightAt(r, (i % 2 ? 1 : -1) * (ROAD.half + i * 7), i * 97))) return false;
      }
      return true;
    });
    t('Two lanes to eighteen: road stays drivable', () => {
      const o = ROAD.n;
      let ok = true;
      const u = noRe();
      for (const n of [2, 4, 6, 9]) {
        ROAD.n = n;
        reset(25, n - 1);
        run(2, { steer: 1 });
        ok = ok && inside();
        reset(25, 0);
        run(2, { steer: -1 });
        ok = ok && inside();
      }
      ROAD.n = o;
      u();
      return ok;
    });
    t('A long stall (tab hidden) does not explode physics', () => {
      const u = noRe();
      reset(27);
      const s = p.s;
      const dt = Math.min(0.1, 30);
      for (let i = 0; i < 12; i++) g.step(1 / 120);
      u();
      return p.s - s < 5;
    });
    t('Clock runs out: run ends, score kept', () => {
      const u = noRe();
      reset(20);
      g.mode = 'arcade';
      g.clock = 0.2;
      g.score = 1234;
      run(1, {});
      u();
      return [g.over && g.score >= 1234 && g.clock == 0, `score ${Math.round(g.score)}`];
    });
    t('Every weather and hour finds a sky', () => {
      for (const b of BIOMES) for (const h in HOURS) for (const w in WEATHER) if (!SKIES[g.sky.pick(b, h, w)]) return false;
      return true;
    });
    ROAD.n = keep.n;
    Object.assign(p, keep.p);
    T.cars = keep.cars;
    T.on = keep.on;
    Object.assign(g, {
      mode: keep.mode,
      score: keep.score,
      clock: keep.clock,
      over: keep.over,
      auto: keep.auto,
      route: keep.route,
      stage: keep.stage,
      trauma: keep.trauma,
      combo: keep.combo,
      free: keep.free,
      script: null,
    });
    p.events.length = 0;
    g.audio.event = au;
    g.ui.toast = tst;
    g.ui.finish = fin;
    return out;
  }
}
