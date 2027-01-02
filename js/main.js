// Midnight Express: the game loop, modes, cameras and input. Test hooks live on window.game.
import * as THREE from 'three';
import { G, ROAD, clamp, lerp, damp, sstep, mod, rng, setOrigin, pathX, pathY, slopeX, slopeY, curvature, prog, start } from './core.js';
import { kept, keep } from './keep.js';
import { STRAIT, bridgeNear, openAt } from './strait.js';
import { clearSpot } from './drive.js';
import { PRESETS, cleanPreset } from './presets.js';
import { Showroom } from './car/showroom.js';
import { Stepper, follow } from './motion.js';
import { Cadence } from './cadence.js';
import { newTank, burn } from './nitro.js';
import { newRun, stepRun, EXTRA } from './run.js';
import { pilot } from './pilot.js';
import { gust, shove } from './gale.js';
import { DRIVE } from './drive.js';
import { SHAPES } from './classics.js';
import { GRAPHICS, Governor, cleanMode, LATER } from './quality.js';
import { startAt } from './menu.js';
import { smear, effects, cake, movers, litFog } from './optics.js';
import { techFor } from './tech.js';
import { cleanSettings, resetPage, PAGES } from './settings.js';
import { LIGHT, lightNow, cleanLight } from './light.js';
import { Bench, table } from './bench.js';
import { showStopped } from './stopped.js';
import { actionFor, shapeStick, LAYOUTS, ACTIONS } from './controls.js';
import { inPicture } from './city/view.js';
import { World, Route, BIOMES, biomeIndex, TUN, MOUTH } from './world.js';
import { Sky, WEATHER, HOURS, SKIES } from './sky.js';
import { Traffic, TYPES } from './traffic.js';
import { Player, GARAGE, PAINTS } from './car.js';
import { Post, STYLES } from './post.js';
import { Audio, STATIONS, loadStations } from './audio.js';
import { UI } from './ui/ui.js';
import { Harm } from './harm.js';
import { Jukebox } from './jukebox.js';
import { passing, DAY } from './skyline.js';
import { count, isOpen, richer } from './deeds.js';
import { Debug } from './ui/debug.js';
import { fitted, press, pay, money, extras, reached, owns, PARTS } from './purse.js';
import { DRESS, lookOf, wear, tone, light as lightOf } from './dress.js';
import { gain, further, levelOf, opens, bonus } from './level.js';
import { Film } from './film.js';
import { Lag, judge, report, straightOn } from './lag.js';
import { lampsOn } from './car/fitout.js';
import { Town, DOWNTOWN, EVENTS, CHOICES } from './city/town.js';
import { Party } from './net/party.js';
import { MODES, mayAuto } from './modes.js';
import { DULL, furtherTapes, nextStep, restore, stemsOf, worn } from './tape.js';
import { JOINS, LAST, finish, isOver, legAt, mayDrive, stemsAt, toRead } from './tale.js';
const $ = id => document.getElementById(id);
const VIEWS = ['cockpit', 'hood', 'chase', 'arcade', 'cine'];
class Game {
  async boot() {
    this.cv = $('view');
    const r = (this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.info.autoReset = false;
    r.setPixelRatio(1);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.3, 3600);
    this.cam.rotation.order = 'YXZ';
    this.mcam = new THREE.PerspectiveCamera(17, 3.4, 0.5, 900);
    this.mcam.rotation.order = 'YXZ';
    this.world = new World(this.scene);
    this.sky = new Sky(this.scene, r);
    this.sky.small = this.phone;
    this.traffic = new Traffic(this.scene, this.world);
    this.player = new Player(this.world, this.traffic);
    this.post = new Post(r);
    this.audio = new Audio();
    this.town = new Town(this);
    this.harm = new Harm(this);
    this.film = new Film(this);
    this.ui = new UI(this);
    this.dbg = new Debug(this);
    this.sky.onThunder = d => this.audio.thunder(d);
    // A screen worked by fingers, and a small one: a phone.
    const ask = new URLSearchParams(location.search);
    this.touch = {};
    this.fingers = matchMedia('(pointer:coarse)').matches || ask.has('fingers');
    this.phone = this.fingers && Math.min(screen.width, screen.height) <= 600;
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem('mx-settings') || 'null');
    } catch {
      /* damaged: start with the usual */
    }
    this.checkSettings(saved);
    ROAD.n = clamp(this.set.lanes | 0 || 9, 2, 9);
    this.audio.vol = this.set.vol;
    this.audio.rv = this.set.radio;
    this.levels();
    this.tech = {};
    this.keys = {};
    this.time = 0;
    this.steps = new Stepper();
    this.mode = 'menu';
    this.paused = false;
    this.gov = new Governor({ mode: this.set.quality, target: this.set.fps, phone: this.phone });
    this.cadence = new Cadence({ want: this.set.fps });
    this.tank = newTank();
    this.timeScreen();
    this.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 };
    this.auto = null;
    this.frame = 0;
    this.shot = { i: 0, t: 0 };
    this.score = 0;
    this.fade = 1;
    this.R = rng(99);
    this.unlocked = new Set();
    this.errors = [];
    this.fol = {};
    prog.cb = p => this.ui.progress(p); // Everything at once. Someone new gets the small pictures first; on a later visit the full ones are on the device.
    start.quick = !this.manual && !(await kept('assets/ground_n.webp'));
    this.world.reader();
    await Promise.all([
      loadStations().then(() => {
        if (this.set.tapes.aired) this.audio.airTape();
        this.audio.find(this.set.station);
      }),
      this.world.load(),
      this.sky.load(),
      this.traffic.load(this.phone, !this.manual),
      this.player.use(GARAGE[this.set.car] ? this.set.car : 'sedan', this.colourOf(GARAGE[this.set.car] ? this.set.car : 'sedan')),
    ]);
    this.useLevel();
    this.world.build();
    this.sky.onEnv = (t, m) => {
      this.player.scene.environment = t;
      this.player.scene.environmentIntensity = m;
    };
    this.mrt = new THREE.WebGLRenderTarget(512, 150, { type: THREE.HalfFloatType });
    this.player.mirM.map = this.mrt.texture;
    this.player.mirM.needsUpdate = true;
    this.player.t0 = 1;
    this.party = new Party(this);
    this.jukebox = new Jukebox(this);
    this.audio.onLost = () => this.jukebox.say('That music stopped answering. Back to the radio');
    this.bind();
    addEventListener('resize', () => {
      this.resize();
      this.ui.placeTouch();
    });
    addEventListener('pointerdown', e => {
      if (e.pointerType == 'touch' && !this.fingers) {
        this.fingers = true;
        this.ui.placeTouch();
      }
    });
    this.toMenu();
    this.resize();
    if (!this.manual) await this.firstPicture();
    this.last = performance.now();
    prog.cb = null;
    this.ui.ready();
    if (!this.manual) this.finish();
    if (this.party.asked) this.party.show();
    if (!this.manual) requestAnimationFrame(t => this.loop(t));
  }
  /** What was left for after the menu: full pictures, the other views, the rest of the traffic, and a copy of it all on the device. Nothing here holds up a player who drives off at once. */
  async finish() {
    const rest = this.traffic.rest(),
      breath = () => new Promise(r => setTimeout(r, 50));
    for (const full of start.late.splice(0)) {
      await full();
      await breath();
    }
    // The great bridge is big, so it is built here and not in the middle of a drive.
    this.world.scenery.span(0);
    this.world.scenery.span(null);
    await this.warmUp().catch(e => console.warn(e));
    await rest;
    keep();
    if (!this.phone)
      for (const id of [...LATER, ...SHAPES]) {
        await new Promise(r => setTimeout(r, 1500));
        await this.traffic.more(id);
      }
  }
  /** Saved settings can be old or damaged. js/settings.js makes them safe; this tells it what exists in the game, and gives the result to the car. */
  checkSettings(saved = this.set) {
    this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const known = typeof saved?.station == 'string' && !STATIONS.length ? [saved.station] : STATIONS.map(s => s.id);
    this.set = cleanSettings(saved, {
      still: this.still,
      car: Object.keys(GARAGE),
      paints: PAINTS.length,
      place: ['route', ...BIOMES.map(b => b.id), 'bridge'],
      hour: Object.keys(HOURS),
      weather: ['auto', ...Object.keys(WEATHER)],
      style: ['auto', ...Object.keys(STYLES)],
      station: known,
    });
    this.useDriving();
    this.light();
    // An old car that is being restored stands there bare, whatever the player's own one wears.
    this.player.parts = id => (this.oldShown ? [] : fitted(this.set.purse, id));
    this.player.looks = id => lookOf(this.oldShown ? null : this.set.dress, id);
  }
  /** Changes the light mix, in part or whole, and gives it to everything that draws. */
  light(v) {
    const S = this.set,
      n = Object.assign(LIGHT, lightNow((S.light = cleanLight({ ...S.light, ...v }))));
    G.uCarK.value = n.carEnv;
    G.uGlassK.value = n.glass;
    G.uWorldK.value = n.world;
    G.uWetK.value = n.wet;
    G.uHaloK.value = n.halo;
    G.uDiscK.value = n.disc;
    G.uLit.value = n.lamps;
    this.player.gloss();
  }
  levels() {
    const S = this.set;
    this.audio.balance({ engine: S.engineVol, road: S.roadVol, effects: S.fxVol });
  }
  radioLevel(v) {
    this.set.radio = v;
    this.audio.rv = v;
    if (this.audio.ok) this.audio.radio('');
  }
  /** Puts one page of the settings back to the usual, or back to `was`, and gives back what it was before. */
  usual(page, was) {
    const S = this.set,
      before = structuredClone(Object.fromEntries(PAGES[page].keys.map(k => [k, S[k]])));
    if (was) Object.assign(S, was);
    else resetPage(S, page, { still: this.still });
    if (page == 'drive') this.useDriving();
    if (page == 'sound') {
      this.audio.vol = S.vol;
      this.radioLevel(S.radio);
      this.levels();
    }
    if (page == 'picture') {
      this.light();
      this.frameRate(S.fps);
      this.graphics(S.quality);
      this.styleSet(S.style == 'auto' ? MODES[this.mode == 'menu' ? this.scene_ : this.mode]?.style || 'soft' : S.style);
      this.useDriving();
      this.player.uDirty = true;
    }
    if (page == 'world') {
      const n = S.lanes;
      S.lanes = ROAD.n;
      this.lanes(n);
      this.traffic.density = S.traffic;
      if (S.traffic < 0.05) this.traffic.clear();
      for (const k in CHOICES) this.choose(k, S[k]);
      this.force = null;
      if (before.place != S.place) this.ui.move();
      else this.applyPlace(false);
      if (!isOpen(S.car, S.deeds, S.cars == 'all') && !this.garage) this.car('sedan');
    }
    this.save();
    return before;
  }
  useDriving() {
    const p = this.player,
      S = this.set;
    Object.assign(p, {
      steerHelp: S.steerHelp,
      curveHelp: S.curveHelp,
      assist: S.assist,
      cruise: S.cruise,
      unit: S.unit,
      gauge: S.gauge,
      setups: S.setups,
      preset: S.preset,
    });
    if (p.id) p.useSetup();
  }
  /** Saving twice changes nothing, and a second tab does not wipe out what was earned in this one: the higher count stays. */
  save() {
    try {
      const was = JSON.parse(localStorage.getItem('mx-settings') || 'null'),
        S = this.set;
      if (was && S.deeds) richer(S.deeds, was.deeds);
      if (was && S.career) further(S.career, was.career);
      if (was && S.tapes) furtherTapes(S.tapes, was.tapes);
      localStorage.setItem('mx-settings', JSON.stringify(S));
    } catch (e) {}
  }
  // ---------- modes ----------
  routeFor(m, last = this.last) {
    if (last && m == 'journey') return new Route(LAST.seq, LAST.len, 7);
    if (this.set.place !== 'route' && m !== 'arcade') {
      if (this.set.place == 'bridge') return new Route([STRAIT.place], 1e9, 7, 3200);
      return new Route([biomeIndex(this.set.place)], 1e9, 7);
    }
    const M = MODES[m] || MODES.journey;
    return new Route(M.seq, M.len, 7);
  }
  /** On a phone the drive takes the whole screen, lying down, and the screen stays awake. */
  async wide() {
    if (!this.fingers || this.manual) return;
    try {
      this.awake = this.awake && !this.awake.released ? this.awake : await navigator.wakeLock?.request('screen');
    } catch {}
    if (!this.set.wide || !this.phone) return;
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    } catch {}
  }
  /** Back to the player's own station, after a mode that brought its own. */
  ownStation() {
    if (this.audio.info.freq != 'MINE' && STATIONS[this.audio.st]?.id != this.set.station) {
      this.audio.find(this.set.station);
      this.audio.tune(this.audio.st, true);
    }
  }
  /** Opens Downtown. The city is loaded the first time it is asked for. */
  async beginTown(event, course, stay) {
    const n = (this.asked = (this.asked || 0) + 1);
    this.wide();
    this.ownStation();
    this.audio.start();
    const wait = !this.town.city;
    if (wait) this.ui.toast('Opening the city', 9);
    try {
      await Promise.race([this.traffic.rest?.(), new Promise(r => setTimeout(r, 5000))]);
      await this.town.load();
    } catch (e) {
      this.fail(e);
      this.ui.toast('The city did not load. Try again.', 4);
      return false;
    }
    if (n != this.asked) return false;
    this.leaveRoom();
    this.endTape();
    this.auto = null;
    this.mode = 'town';
    this.paused = false;
    this.over = false;
    this.score = 0;
    this.combo = 0;
    this.route = new Route([0], 1e9, 7);
    const S = this.set,
      ids = Object.keys(EVENTS),
      id = ids.includes(event) ? event : ids[event] || 'cruise';
    if (Number.isInteger(course)) S.courses[id] = course;
    this.useDriving();
    this.town.begin(id, S.courses[id] || 0, stay && this.town.on);
    this.player.odo = 0;
    this.player.hazard = false;
    this.biomeId = null;
    this.styleSet(S.style == 'auto' ? MODES.town.style : S.style);
    this.view(this.vw && ['cockpit', 'hood', 'chase', 'arcade'].includes(this.vw) && this.wasTown ? this.vw : MODES.town.view);
    this.wasTown = true;
    this.applyPlace(true);
    this.fade = 1;
    this.save();
    this.ui.enter('town');
    return true;
  }
  begin(mode, stop = 0, last = false) {
    this.party.quit();
    if (mode == 'town') return this.beginTown(stop);
    this.town.leave();
    this.harm.clear();
    this.player.mend();
    this.wasTown = false;
    this.wide();
    this.leaveRoom();
    this.endTape();
    this.asked = (this.asked || 0) + 1;
    if (mode != 'trance') this.ownStation();
    this.last = last && mode == 'journey' && mayDrive(this.set.tapes);
    this.mode = mode;
    const M = MODES[mode];
    this.paused = false;
    newRun(this);
    this.combo = 0;
    this.auto = mode == 'trance' ? { lane: Math.min(4, ROAD.n - 1) } : null;
    this.route = this.routeFor(mode);
    this.world.setRoute(this.route);
    const s = startAt(stop, { count: this.route.seq.length, len: this.route.len, tunnel: TUN, choose: mode != 'arcade' });
    this.player.place(s, Math.min(ROAD.n - 1, mode == 'arcade' ? ROAD.n >> 1 : Math.max(0, ROAD.n - 4)), mode == 'journey' ? 20 : 24);
    this.player.odo = 0;
    this.counted = 0;
    this.seg = undefined;
    this.useDriving();
    this.player.hazard = false;
    this.traffic.clear();
    this.traffic.density = this.set.traffic;
    this.traffic.populate(s);
    this.biomeId = -1;
    this.styleSet(this.set.style == 'auto' ? M.style : this.set.style);
    this.view(M.view);
    this.applyPlace(true);
    this.audio.start();
    if (mode == 'trance') {
      this.audio.on = true;
      this.audio.find('meridian');
      this.audio.tune(this.audio.st, true);
    }
    this.fade = 1;
    this.ui.enter(mode);
    this.camInit = true;
  }
  toMenu() {
    this.tank = newTank();
    this.party.quit();
    const drove = this.mode == 'journey' || this.mode == 'trance';
    this.keepDrive();
    this.leaveRoom();
    this.endTape();
    this.asked = (this.asked || 0) + 1;
    this.wasTown = false;
    this.town.quit?.();
    this.mode = 'menu';
    this.over = false;
    this.paused = false;
    this.ui.menu(drove);
    if (this.party.on) this.party.show();
  }
  /** The menu's live scene: the car already driving in the place and the look of the mode being looked at. */
  menuScene(mode, place) {
    this.scene_ = mode;
    if (mode == 'town') {
      const n = this.asked;
      this.town
        .load()
        .then(() => {
          if (this.mode != 'menu' || n != this.asked || this.scene_ != 'town') return;
          this.auto = null;
          this.route = new Route([0], 1e9, 7);
          this.town.pose();
          this.biomeId = null;
          this.styleSet(this.set.style == 'auto' ? 'modern' : this.set.style);
          this.view('menu');
          this.applyPlace(true);
          this.fade = 1;
          this.camInit = true;
        })
        .catch(e => this.fail(e));
      return;
    }
    this.town.leave();
    this.auto = { lane: Math.min(5, ROAD.n - 1) };
    this.route = new Route([place], 1e9, 7);
    this.world.setRoute(this.route);
    this.player.place(TUN * 0.5 + 260, Math.min(5, ROAD.n - 1), 21);
    this.traffic.clear();
    this.traffic.density = 0.7;
    this.traffic.populate(this.player.s);
    this.biomeId = -1;
    this.styleSet(this.set.style == 'auto' ? MODES[mode].style : this.set.style);
    this.view('menu');
    this.applyPlace(true);
    this.fade = 1;
    this.camInit = true;
  }
  styleSet(s) {
    if (this.garage) {
      this.beforeStyle = STYLES[s] ? s : 'soft';
      return;
    }
    this.post.style = STYLES[s] ? s : 'soft';
    this.resize();
  }
  view(v) {
    this.vw = v;
    this.player.setView(v == 'cockpit' ? v : 'ext');
    this.camInit = true;
    this.shot.t = 0;
    this.ui.view(v);
  }
  cycleView() {
    const i = VIEWS.indexOf(this.vw);
    this.view(VIEWS[(i + 1) % VIEWS.length]);
    this.ui.toast({ cockpit: 'Driver’s seat', hood: 'Bonnet', chase: 'Chase', arcade: 'Low chase', cine: 'Film camera' }[this.vw]);
  }
  /** The place we are in. Downtown is not on the route. */
  placeId() {
    return this.town.on ? -2 : this.route.id(this.player.s);
  }
  /** The hour that passes by itself. */
  passHour(B, w, place) {
    this.dayT = this.dayT ?? DAY * 0.2;
    const P = passing(this.dayT);
    this.hourNow = P;
    this.passes = { B, w, place };
    this.sky.pass(this.sky.pick(B, P.hour, w), this.sky.pick(B, P.next, w), P.mix, place);
  }
  applyPlace(now) {
    this.passes = null;
    const id = this.placeId(),
      B = id == -2 ? DOWNTOWN : BIOMES[id];
    const changed = id !== this.biomeId;
    this.biomeId = id;
    const own = k => (id == -2 && this.set[k] != 'auto' ? this.set[k] : null);
    const w = this.force?.weather || own('cityWeather') || (this.set.weather == 'auto' ? B.weather : this.set.weather),
      h = this.force?.hour || own('cityHour') || (id == -2 && this.set.hour == 'auto' ? this.town.hour : this.set.hour);
    this.sky.setWeather(w);
    this.player.glass.go(id == -2 ? 'neon' : B.id, w);
    const k = this.sky.pick(B, h == 'pass' ? 'day' : h, w);
    if (h == 'pass') this.passHour(B, w, id == -2 ? 'town' : B.id, now);
    else
      this.sky.set(
        k,
        now ? 0.001 : this.route.inTunnel(this.player.s) ? clamp((TUN / 2 - MOUTH) / Math.max(this.player.v, 12), 1, 3) : 14,
        id == -2 ? 'town' : B.id,
      );
    if (now) {
      this.sky.snap();
      this.player.glass.snap();
      this.player.dryT = this.sky.w.wet > 0.5 ? 8 : 99;
    }
    G.uLampCol.value.fromArray(B.lamp);
    if (changed && !now) {
      this.ui.place(B);
    } else if (changed) this.ui.place(B);
  }
  async car(id) {
    const n = (this.carAsked = (this.carAsked || 0) + 1);
    await this.player.load(id);
    if (n != this.carAsked) return;
    this.set.car = id;
    await this.player.use(id, this.colourOf(id));
    this.camInit = true;
    this.save();
  }
  /** The colour of a car: its own, or the one from the shelf that all share. */
  colourOf(id) {
    const own = this.set.dress?.[id]?.colour;
    return own ? lightOf(own) : PAINTS[this.set.paint]?.[1];
  }
  /** All parts and looks are open and free: a choice in the settings. */
  get allOpen() {
    return this.set?.custom == 'all';
  }
  /** The level that opens parts and looks. */
  get rank() {
    return this.allOpen ? 99 : levelOf(this.set?.career?.xp).n;
  }
  /** Shows a car the way it is dressed now, wherever it stands. */
  redress(car) {
    const m = this.player.models[car];
    if (m) this.player.recolor(m, this.colourOf(car));
  }
  /** Another look for a car: a finish, wheels, windows, colours. */
  look_(car, group, key) {
    if (!wear(this.set.dress, car, group, key, this.rank)) {
      this.ui.toast(`Level ${DRESS[group].list[key].level}`, 2.2, `${DRESS[group].name}: ${DRESS[group].list[key].name.toLowerCase()} comes with it`);
      return false;
    }
    this.redress(car);
    this.save();
    return true;
  }
  colour(car, hex) {
    tone(this.set.dress, car, hex);
    this.redress(car);
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.save(), 600);
  }
  /** Buys a part for a car, or takes one that is owned off or puts it on. */
  part(car, id) {
    const S = this.set;
    if (!owns(S.purse, car, id) && !reached(id, this.rank)) {
      this.ui.toast(`Level ${PARTS[id].level}`, 2.4, `${PARTS[id].name} can be bought from then on. Settings can open them all now`);
      return 'level';
    }
    const said = press(S.purse, car, id, this.allOpen);
    this.redress(car);
    if (said == 'poor') this.ui.toast('Not enough money yet', 2.6, 'Taxi rides, deliveries and getaways in Downtown pay');
    else if (said == 'bought') {
      this.audio.start();
      this.audio.chime(2);
      this.ui.toast(PARTS[id].name, 2, PARTS[id].say);
    }
    if (said != 'poor') this.save();
    return said;
  }
  /** Another colour than now, picked by whoever holds the gun. */
  repaint() {
    this.paint((this.set.paint + 1 + Math.floor(Math.random() * (PAINTS.length - 1))) % PAINTS.length);
  }
  paint(i) {
    this.set.paint = i;
    // A colour from the shelf takes the place of one's own.
    tone(this.set.dress, this.player.id, '');
    this.player.recolor(this.player.m, this.colourOf(this.player.id));
    this.save();
  }
  lanes(n) {
    n = clamp(Math.round(n), 2, 9);
    if (n == ROAD.n) return;
    ROAD.n = n;
    this.set.lanes = n;
    this.world.build();
    if (this.town.on) {
      this.town.scene.at = null;
      this.save();
      return;
    }
    this.world.setRoute(this.route);
    this.player.lat = clamp(this.player.lat, ROAD.laneX(0), ROAD.laneX(n - 1));
    if (this.auto) this.auto.lane = Math.min(this.auto.lane, n - 1);
    this.traffic.clear();
    this.traffic.populate(this.player.s);
    this.save();
  }
  // ---------- presets, the last drive, being put back ----------
  usePreset(id) {
    const S = this.set,
      help = ['steerHelp', 'curveHelp', 'assist'];
    if (S.preset == 'own') S.mine = Object.fromEntries(help.map(k => [k, S[k]]));
    S.preset = cleanPreset(id);
    Object.assign(S, PRESETS[id]?.assists || S.mine || {});
    this.useDriving();
    this.ui.presetText();
    this.save();
  }
  /** Round the presets, and the player's own mix if there is one. */
  nextPreset() {
    const S = this.set,
      ids = [...Object.keys(PRESETS), ...(S.mine || S.preset == 'own' ? ['own'] : [])],
      id = ids[(ids.indexOf(S.preset) + 1) % ids.length];
    this.usePreset(id);
    this.ui.toast(PRESETS[id]?.name || 'Your own mix', 2.4, PRESETS[id]?.note || '');
  }
  /** Something worth a car was done. */
  earn(what, n) {
    const S = this.set;
    this.grow(what, n);
    for (const id of count(S.deeds, what, n)) {
      if (S.cars != 'all') this.ui.toast(`${GARAGE[id].name} is yours`, 4, 'It waits in the showroom');
    }
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.save(), 2000);
  }
  /** Points for what the player does, and what a new level brings. Nothing takes points away. */
  grow(what, n = 1) {
    const S = this.set;
    if (what == 'km' && this.auto) return;
    if (!S.career || (this.manual && !this.keepTest && !this.levelTest)) return;
    const got = gain(S.career, what, n);
    for (const g of got.met) {
      pay(S.purse, g.prize);
      this.ui.tell?.(`${g.say}: done`, `+${g.prize} points and ${money(g.prize)}`);
    }
    for (const l of got.ups) {
      pay(S.purse, bonus(l));
      const new_ = opens(l);
      this.audio.chime(2);
      this.ui.tell?.(`Level ${l}`, `${money(bonus(l))}${new_.length ? `. New in the showroom: ${new_.join(', ')}` : ''}`);
    }
    if (got.points) this.ui.levelText?.();
  }
  /** Parts of the car he drives, felt when he drives alone. */
  get kit() {
    return this.town.room || this.party.on ? [] : fitted(this.set.purse, this.player.id);
  }
  keepDrive() {
    const p = this.player;
    if (this.bench || (this.mode != 'journey' && this.mode != 'trance') || !p.m || (this.manual && !this.keepTest)) return;
    const far = Math.max(0, (p.odo - (this.counted || 0)) / 1000);
    this.set.km += far;
    this.counted = p.odo;
    this.earn('km', far);
    this.set.drive = {
      mode: this.mode,
      car: this.set.car,
      s: Math.max(0, p.s),
      lane: clamp(Math.round((p.lat - ROAD.laneX(0)) / ROAD.lane), 0, ROAD.n - 1),
      km: p.odo / 1000,
      ...(this.last && { last: true }),
    };
    this.save();
  }
  async resumeDrive() {
    const d = this.set.drive;
    if (!d) return;
    const n = (this.asked = (this.asked || 0) + 1);
    if (d.car != this.set.car)
      try {
        await this.car(d.car);
      } catch {
        this.ui.toast('That car did not load, so you have this one.', 4);
      }
    if (n != this.asked) return;
    this.begin(d.mode, 0, d.last);
    const p = this.player;
    p.place(d.s, Math.min(d.lane, ROAD.n - 1), 20);
    p.odo = d.km * 1000;
    this.counted = p.odo;
    this.traffic.clear();
    this.traffic.populate(d.s);
    this.biomeId = -1;
    this.applyPlace(true);
    this.camInit = true;
  }
  /** Middle of the nearest free lane, pointing ahead. */
  recover() {
    if (this.harm.stopped) return;
    if (this.town.on) {
      if (this.town.out > 0) return;
      this.town.recover();
      this.trauma = 0;
      this.fade = 0.55;
      return;
    }
    const p = this.player,
      spot = clearSpot(
        p.lat,
        p.s,
        p.len,
        Array.from({ length: ROAD.n }, (_, i) => ROAD.laneX(i)),
        this.traffic.cars.filter(c => c.dir > 0),
        clamp(p.v, 0, 28),
      );
    this.traffic.cars = this.traffic.cars.filter(c => !spot.move.includes(c));
    const v = clamp(p.v, 0, 28);
    p.place(p.s, 0, v);
    p.lat = spot.lat;
    p.marks.lift();
    p.contact = 0;
    this.trauma = 0;
    this.camInit = true;
    this.fade = 0.55;
  }
  /** May the car drive itself now? */
  get selfDrive() {
    return mayAuto(this.mode, this.town.on || this.party.on);
  }
  autodrive(on = !this.auto) {
    if (!this.selfDrive) {
      if (this.mode != 'menu')
        this.ui.toast('No auto drive here', 2.6, this.mode == 'town' ? 'Downtown is yours to drive' : 'It works in Journey and Drift Off');
      return;
    }
    if (on == !!this.auto) return;
    // What he drove himself up to here counts; what the car drives does not.
    this.keepDrive();
    this.auto = on ? { lane: clamp(Math.round((this.player.lat - ROAD.laneX(0)) / ROAD.lane), 0, ROAD.n - 1) } : null;
    this.free = 0;
    this.heldOn = on;
    this.ui.autoText?.();
    this.ui.toast(on ? 'Auto drive' : 'You have the wheel', 2, on ? 'Steer, brake or accelerate to take over' : '');
  }
  fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => this.ui.toast('Full screen is blocked here'));
  }
  // ---------- the benchmark run ----------
  /** Drives the same ten seconds in every place and measures them. Afterwards everything is as it was. */
  async benchmark() {
    if (this.bench || this.garage || this.party.on || this.town.on || this.mode == 'arcade') {
      this.ui.toast('Start this from the menu or a Journey', 3);
      return false;
    }
    this.keepDrive();
    const p = this.player,
      T = this.traffic;
    this.wasDoing = {
      mode: this.mode,
      vw: this.vw,
      s: p.s,
      lat: p.lat,
      v: p.v,
      odo: p.odo,
      counted: this.counted,
      hazard: p.hazard,
      hurt: p.hurt && structuredClone(p.hurt),
      hits: p.hits,
      route: this.route,
      auto: this.auto,
      force: this.force,
      density: T.density,
      style: this.post.style,
      car: this.set.car,
      free: this.free,
      paused: this.paused,
      fade: this.fade,
      on: this.audio.on,
    };
    this.bench = new Bench();
    this.paused = false;
    this.dbg.root.hidden = true;
    this.ui.show(null);
    if (p.id != 'sedan') await p.use('sedan', this.colourOf('sedan'));
    return true;
  }
  benchFrame(ms) {
    for (const n of this.bench.frame(ms))
      if (n.type == 'end') this.endBench(n.results);
      else {
        const S = n.scene,
          p = this.player;
        this.mode = 'trance';
        this.styleSet('modern');
        this.route = new Route([biomeIndex(S.place)], 1e9, S.seed);
        this.world.setRoute(this.route);
        p.mend();
        p.place(S.s, Math.min(4, ROAD.n - 1), S.v);
        this.auto = { lane: Math.min(4, ROAD.n - 1) };
        this.free = 0;
        this.traffic.clear();
        this.traffic.density = 1;
        this.traffic.populate(S.s);
        this.force = { weather: S.weather, hour: S.hour };
        this.view(S.view);
        this.biomeId = -1;
        this.applyPlace(true);
        this.fade = 0;
        this.camInit = true;
        this.ui.toast(`Speed test: ${this.world.cur?.name && BIOMES[biomeIndex(S.place)].name}`, 11, `${n.n} of ${n.of}. Pause stops it`);
      }
  }
  async endBench(results) {
    const W = this.wasDoing,
      p = this.player;
    if (!W) return;
    this.wasDoing = null;
    this.bench = null;
    this.ui.toast('', 0);
    if (p.id != W.car) await p.use(W.car, this.colourOf(W.car));
    this.force = W.force;
    this.traffic.density = W.density;
    if (W.mode == 'menu') {
      this.mode = 'menu';
      this.toMenu();
    } else {
      this.mode = W.mode;
      this.route = W.route;
      this.world.setRoute(this.route);
      p.place(W.s, 0, W.v);
      Object.assign(p, { lat: W.lat, odo: W.odo, hazard: W.hazard, hits: W.hits });
      if (W.hurt) {
        p.hurt = W.hurt;
        p.dent();
      }
      this.counted = W.counted;
      this.auto = W.auto;
      this.free = W.free;
      this.traffic.clear();
      this.traffic.populate(p.s);
      this.styleSet(W.style);
      this.view(W.vw);
      this.biomeId = -1;
      this.applyPlace(true);
      this.fade = 1;
      this.camInit = true;
      this.pause(true);
    }
    if (results) {
      this.benchText =
        `${this.level.name}${this.set.quality == 'auto' ? ' (automatic)' : ''}, ${this.post.w} by ${this.post.h} points\n` +
        table(results, Object.fromEntries(BIOMES.map(b => [b.id, b.name])));
      this.dbg.showBench(this.benchText);
    } else this.ui.toast('Speed test stopped', 2);
  }
  // ---------- the lag test ----------
  /** One tap: half a minute through Downtown, then what is slow and what helps. */
  async lagTest() {
    if (this.lag || this.bench || this.party.on || this.garage) return false;
    const was = { mode: this.mode, traffic: this.set.traffic };
    if (!(await this.beginTown('cruise', 0))) return false;
    this.lag = new Lag();
    this.lagWas = was;
    this.dbg.root.hidden = true;
    this.set.traffic = Math.max(1, was.traffic);
    return true;
  }
  lagFrame(ms) {
    const n = this.lag.frame(ms);
    if (!n) return;
    const T = this.town;
    this.useLevel();
    T.quiet = false;
    if (n.type == 'end') {
      this.lagEnd(n.results);
      return;
    }
    const id = n.stage.id;
    if (id == 'small') {
      this.level = { ...this.level, draw: { ...this.level.draw, pixels: this.level.draw.pixels * 0.5 } };
      this.rrW = 0;
      this.resize();
    }
    T.quiet = id == 'empty';
    this.force = id == 'night' ? { hour: 'night', weather: 'rain' } : { hour: 'day', weather: 'clear' };
    this.applyPlace(true);
    T.put(805.2, 618, 0, 12);
    T.settle(14);
    T.scene.at = null;
    this.ui.toast(n.stage.name, 9, `Lag test, ${n.n} of ${n.of}. Hands off, please. Pause stops it`);
  }
  /** The car drives itself: straight on, and it stops for whoever is ahead. */
  lagInput() {
    const p = this.player,
      gap = Math.min(1e9, ...this.town.streets.cars.filter(c => Math.abs(c.x - p.lat) < 2.4 && c.s > p.s).map(c => c.s - p.s - c.T.ln / 2 - p.len / 2));
    return straightOn({ x: p.lat, yaw: p.yaw, v: p.v }, 805.2, gap);
  }
  lagEnd(results) {
    const W = this.lagWas;
    this.lag = this.lagWas = null;
    this.town.quiet = false;
    this.set.traffic = W.traffic;
    this.useLevel();
    this.force = null;
    this.ui.toast('', 0);
    this.toMenu();
    if (!results) {
      this.ui.toast('Lag test stopped', 2);
      return;
    }
    const m = this.machine(),
      v = judge(results, { mode: this.level.id, cap: this.set.fps });
    this.lagText = report(
      results,
      `Midnight Express, ${this.level.name}${this.set.quality == 'auto' ? ' (automatic)' : ''}, ${this.post.w} by ${this.post.h} points, ${m.card}, ${m.hz} Hz`,
    );
    this.ui.lagResult(results, v, this.lagText);
  }
  /** Does what the lag test advises. */
  lagHelp(v) {
    if (v.mode) this.graphics(v.mode);
    if (v.traffic !== null) this.traffic.density = this.set.traffic = Math.min(this.set.traffic, v.traffic);
    if (v.fps) this.frameRate(v.fps);
    this.save();
  }
  // ---------- showroom ----------
  async openGarage(car = this.set.car) {
    this.room = this.room || new Showroom(this, Object.keys(GARAGE), id => (this.oldShown ? this.oldPaint(id) : this.colourOf(id)));
    if (!this.garage) {
      this.beforeStyle = this.post.style;
      this.styleSet('modern');
      this.garage = true;
    }
    this.player.clean = true;
    this.player.dent();
    this.fade = 1;
    await this.room.open(car);
    if (this.garage) this.room.dressAll();
  }
  /** The chosen car goes back on the road. One that never loaded leaves the player with the old car. */
  async closeGarage() {
    if (!this.garage) return;
    const id = this.room.cars.has(this.room.id) && isOpen(this.room.id, this.set.deeds, this.set.cars == 'all') ? this.room.id : this.player.id;
    this.carAsked = (this.carAsked || 0) + 1;
    try {
      await this.player.use(id, this.colourOf(id));
      this.set.car = id;
    } finally {
      this.leaveRoom();
    }
    this.fade = 0.8;
    this.save();
    if (this.placeChanged && this.mode == 'menu') this.toMenu();
    this.placeChanged = false;
  }
  // ---------- the last tape ----------
  /** Puts an old car on the floor of the showroom, as far restored as it is. */
  async showOld(id) {
    const first = !this.oldShown;
    this.oldShown = id;
    if (first) await this.openGarage(id);
    else {
      this.room.pick(id);
      await this.room.fetch(id);
    }
    if (this.oldShown) this.wearOld();
  }
  oldPaint(id) {
    const n = this.set.tapes.cars[id] ?? 0;
    return worn(n).dull ? DULL : null;
  }
  wearOld() {
    const w = worn(this.set.tapes.cars[this.oldShown] ?? 0);
    this.room.repaint();
    this.player.cakeU.value.set(0, w.dust);
    this.player.hurtU.value.set(...w.dents);
  }
  hideOld() {
    this.leaveRoom();
    this.fade = 0.8;
  }
  restoreOld(id) {
    const S = this.set,
      step = nextStep(S.tapes, id),
      said = restore(S.tapes, S.purse, id);
    if (!said) return said;
    if (said == 'poor') {
      this.ui.toast('Not enough money yet', 2.6, 'Taxi rides, deliveries and getaways in Downtown pay');
      return said;
    }
    this.fade = 0.7;
    if (this.garage) this.wearOld();
    this.audio.start();
    this.audio.chime(2);
    const done = !nextStep(S.tapes, id);
    this.ui.toast(
      done ? `${GARAGE[id].name}: its tape plays` : { wash: 'Clean', mend: 'Mended' }[step.id],
      3,
      mayDrive(S.tapes) ? 'That was the last one. One drive is left' : '',
    );
    if (done) this.listen(true);
    this.save();
    return said;
  }
  /** Plays the stems the player has, without the car. */
  listen(on) {
    if (!on && !this.listening) return;
    this.listening = on;
    if (!on) {
      this.audio.tape(null);
      return;
    }
    this.audio.start();
    if (!this.audio.on) this.audio.radio('power');
    this.audio.tape({ stems: stemsOf(this.set.tapes), chorus: true });
  }
  /** Goes Downtown and marks an old car on the map. */
  async lookFor(id) {
    if (this.mode == 'town' && this.town.work.open) {
      this.hideOld();
      this.pause(false);
    } else if (!(await this.beginTown('cruise', 0))) return;
    this.town.oldCars.point(id);
    this.ui.toast('Marked on the map', 3, 'Follow the arrow, and listen');
  }
  lastDrive() {
    if (!mayDrive(this.set.tapes)) return;
    this.begin('journey', 0, true);
    this.ui.toast('The last drive', 6, 'Six places, and one more tape in each');
  }
  /** Lets go of the tape of the last drive. */
  endTape() {
    if (this.last) this.audio.tape(null);
    if (this.last && this.audio.user?.guest == LAST.title) this.audio.tune(this.audio.st, true);
    this.last = false;
    this.lastLeg = this.lastOver = undefined;
  }
  /** The music of the last drive: one more stem in each place, and the song on the air at the end. */
  lastTape() {
    if (!this.last || this.mode != 'journey') return;
    const { audio, set } = this,
      s = this.player.s,
      mine = () => audio.user?.guest == LAST.title;
    this.lastOver ??= set.tapes.aired && isOver(s);
    if (this.lastOver) return;
    if (isOver(s)) {
      this.lastOver = true;
      const first = finish(set.tapes, s),
        heard = mine();
      audio.tape(null);
      audio.airTape();
      this.jukebox.fill();
      if (first || heard) {
        audio.find('lasttape');
        audio.tune(audio.st);
        audio.nextTrack();
        set.station = 'lasttape';
      }
      this.jukebox.sync();
      if (first) {
        const end = toRead(set.tapes).at(-1);
        this.ui.toast(end.title, 12, end.text);
      }
      this.keepDrive();
      this.save();
      return;
    }
    const leg = legAt(s);
    if (this.lastLeg === undefined) {
      this.jukebox.quiet();
      audio.guest(LAST.title);
      audio.guestNow = JOINS[leg];
      audio.tapePart = null;
    } else if (leg != this.lastLeg) {
      audio.guestNow = JOINS[leg];
      this.ui.tell(JOINS[leg], leg == LAST.seq.length - 1 ? 'The last place' : `${leg + 1} of 5 tapes`);
    }
    this.lastLeg = leg;
    // Who turns to another station has it. The tape comes back with the next last drive.
    audio.tape(mine() ? { stems: stemsAt(s) } : null);
  }
  /** Whatever ends the showroom, the player's car gets its body back. */
  leaveRoom() {
    if (!this.garage) return;
    const p = this.player,
      m = p.m;
    const old = this.oldShown;
    this.garage = false;
    this.oldShown = null;
    this.listen(false);
    p.clean = false;
    p.cakeU.value.set(0, 0);
    p.dent();
    if (old) p.recolor(m, p.paintC);
    p.body.add(m.grp);
    p.chassis.add(m.under);
    this.styleSet(this.beforeStyle);
    p.setView(this.vw == 'cockpit' ? 'cockpit' : 'ext');
    this.camInit = true;
  }
  // ---------- input ----------
  bind() {
    const K = this.keys,
      p = this.player,
      say = t => this.ui.toast(t);
    const wipers = ['Wipers off', 'Wipers intermittent', 'Wipers slow', 'Wipers fast', 'Wipers automatic'];
    this.once = {
      view: () => this.cycleView(),
      map: () => (this.mode == 'town' ? this.ui.atlas() : this.ui.toast('The map is for Downtown', 2, 'Out here the road goes one way')),
      nextStation: () => this.radio('next'),
      prevStation: () => this.radio('prev'),
      radio: () => this.radio('power'),
      louder: () => this.radio('vol+'),
      quieter: () => this.radio('vol-'),
      wipers: () => {
        p.wip.mode = (p.wip.mode + 1) % 5;
        p.uDirty = true;
        say(wipers[p.wip.mode]);
      },
      defog: () => {
        p.control('defog');
        say(p.cab.defog ? 'Defog on' : 'Defog off');
      },
      lights: () => {
        p.control('lights');
        say('Lights ' + p.lights);
      },
      hazard: () => p.control('hazard'),
      blinkLeft: () => {
        p.blink = p.blink < 0 ? 0 : -1;
      },
      blinkRight: () => {
        p.blink = p.blink > 0 ? 0 : 1;
      },
      console: () => this.ui.console(),
      photo: () => this.ui.film(true),
      modern: () => this.pickStyle('modern'),
      soft: () => this.pickStyle('soft'),
      ps2: () => this.pickStyle('ps2'),
      sixteen: () => this.pickStyle('sixteen'),
      horn: () => this.horn(true),
      nextTrack: () => this.radio('track'),
      recover: () => this.recover(),
      autodrive: () => this.autodrive(),
      preset: () => this.nextPreset(),
      fullscreen: () => this.fullscreen(),
    };
    addEventListener('keydown', e => {
      if (this.ui.takeKey(e)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const act = actionFor(this.set.keys, e.code),
        driving = this.mode != 'menu' && !this.paused && !this.over;
      if (act == 'pause') {
        if (!e.repeat) {
          e.preventDefault();
          this.ui.back();
        }
        return;
      }
      if ((act == 'debug' || (!act && e.code == 'Backquote')) && !e.repeat) {
        e.preventDefault();
        if (this.party.on) this.ui.toast('The debug menu stays shut in a room', 2.4);
        else this.dbg.toggle();
        return;
      }
      if (act == 'map' && !e.repeat && this.ui.atlasOpen()) {
        e.preventDefault();
        this.ui.atlas(false);
        return;
      }
      if (!driving || (this.ui.atlasOpen() && /^Arrow/.test(e.code))) {
        this.ui.steerFocus(e);
        return;
      }
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type)) return;
      if (!act) return;
      e.preventDefault();
      K[act] = true;
      if (!e.repeat && this.once[act]) this.once[act]();
    });
    addEventListener('keyup', e => {
      const act = actionFor(this.set.keys, e.code);
      if (act) K[act] = false;
      if (act == 'horn') this.horn(false);
    });
    const letGo = () => {
      for (const k in K) K[k] = false;
      this.ui.letGo();
    };
    addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.bench && this.mode != 'menu' && !this.paused && !this.over && !this.manual) this.pause(true);
    });
    const ndc = e => {
      const b = this.cv.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    };
    let drag = null;
    // in the showroom: drag turns the car, wheel or two fingers zoom, a click on a neighbour walks to it
    const fingers = new Map();
    let moved = 0,
      gapWas = 0;
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    this.cv.addEventListener('pointerdown', e => {
      if (!this.garage && !this.film.on) return;
      document.body.classList.remove('photo');
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      moved = 0;
      if (fingers.size == 2) gapWas = spread();
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener('pointermove', e => {
      const was = fingers.get(e.pointerId);
      const room = this.film.on ? this.film : this.room;
      if ((!this.garage && !this.film.on) || !was) return;
      const dx = e.clientX - was[0],
        dy = e.clientY - was[1];
      moved += Math.abs(dx) + Math.abs(dy);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size == 2) {
        const g = spread();
        if (gapWas > 0) room.zoom(gapWas / g);
        gapWas = g;
      } else room.drag(dx, dy);
    });
    const lift = e => {
      if (fingers.delete(e.pointerId) && this.garage && moved < 6 && e.type == 'pointerup' && !this.room.inside) {
        const x = e.clientX / innerWidth;
        if (x > 0.86) this.ui.stepCar(1);
        else if (x < 0.5 && x > 0.4) this.ui.stepCar(-1);
      }
    };
    this.cv.addEventListener('pointerup', lift);
    this.cv.addEventListener('pointercancel', lift);
    this.cv.addEventListener(
      'wheel',
      e => {
        if (this.garage || this.film.on) {
          e.preventDefault();
          (this.film.on ? this.film : this.room).zoom(Math.exp(e.deltaY * 0.001));
        }
      },
      { passive: false },
    );
    addEventListener('pagehide', () => {
      this.keepDrive();
      this.save();
    });
    this.cv.addEventListener('pointerdown', e => {
      if (this.garage || this.mode == 'menu' || this.paused) return;
      this.audio.start();
      const h = this.player.hit(ndc(e), this.camCar || this.cam);
      if (h) {
        this.control(h);
        return;
      }
      drag = [e.clientX, e.clientY];
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener('pointermove', e => {
      if (drag) {
        this.look.ty = clamp(this.look.ty - (e.clientX - drag[0]) * 0.0042 * this.set.look, -2.7, 2.7);
        this.look.tp = clamp(this.look.tp - (e.clientY - drag[1]) * 0.003, -0.7, 0.6);
        drag = [e.clientX, e.clientY];
        this.look.hold = 1.6;
      } else if (this.mode != 'menu' && !this.garage && this.vw == 'cockpit')
        this.cv.style.cursor = this.player.hit(ndc(e), this.camCar || this.cam) ? 'pointer' : 'default';
    });
    const up = () => {
      drag = null;
    };
    this.cv.addEventListener('pointerup', up);
    this.cv.addEventListener('pointercancel', up);
    this.touch = {};
    this.cv.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
      this.ui.toast('The graphics card reset. Restoring…', 9);
    });
    this.cv.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.sky.baked = null;
      if (this.room?.scene) this.room.reflections();
      this.post.w = 0;
      this.resize();
      this.sky.envT = 9;
    });
  }
  radio(id) {
    this.audio.start();
    // The dial runs through the stations and then through the player's own channels.
    const turned = id == 'next' || id == 'prev' ? this.jukebox.dial(id == 'next' ? 1 : -1) : '';
    if (!turned) this.audio.radio(id);
    else this.audio.on = true;
    if (turned && !this.jukebox.now) {
      this.set.station = STATIONS[this.audio.st].id;
      this.save();
    }
    this.player.uDirty = true;
    const i = this.audio.info;
    this.ui.toast(
      !i.on
        ? 'Radio off'
        : id.startsWith('vol')
          ? 'Radio volume ' + Math.round(this.audio.rv * 100)
          : turned || (i.freq == 'MINE' ? i.name : `${i.freq}  ${i.name}`),
      2,
      i.on && !id.startsWith('vol') && (!this.jukebox.now || i.name == turned || !turned)
        ? (id == 'track' && i.freq != 'MINE' && this.audio.coming) || i.now
        : '',
    );
  }
  control(id) {
    if (['power', 'next', 'prev', 'vol+', 'vol-'].includes(id)) {
      this.radio(id);
      if (id.startsWith('vol')) {
        this.set.radio = this.audio.rv;
        this.save();
      }
    } else this.player.control(id);
    if (id == 'unit') {
      this.set.unit = this.player.unit;
      this.save();
    }
    this.ui.syncConsole();
  }
  pickStyle(s) {
    this.styleSet(s);
    this.ui.toast(STYLES[s].name, 2, STYLES[s].note);
  }
  /** Something chosen for Downtown: takes hold at once. */
  choose(k, v) {
    this.set[k] = v;
    this.save();
    if (!this.town.on) {
      if (k == 'damage' && v == 'off' && !this.harm.out) this.player.mend();
      return;
    }
    if (k == 'cityHour' || k == 'cityWeather') {
      this.force = null;
      this.applyPlace(this.mode == 'menu');
      if (this.mode == 'menu') this.fade = 0.6;
      else this.sky.time = Math.min(this.sky.time, 3);
    } else if (k == 'damage' && v == 'off' && !this.town.out) this.player.mend();
  }
  /** The horn sounds, and whoever is right ahead hears it. */
  horn(on) {
    this.audio.horn(on);
    if (on && this.mode != 'menu' && !this.paused) this.town.on ? this.town.honk() : this.traffic.honk(this.player);
  }
  pause(on) {
    if (this.bench) {
      if (on !== false) this.endBench(null);
      return;
    }
    if (this.lag) {
      if (on !== false) this.lagEnd(null);
      return;
    }
    if (this.film.on) return;
    if (this.mode == 'menu') return;
    this.paused = on === undefined ? !this.paused : on;
    this.ui.pause(this.paused);
    this.audio.horn(false);
    for (const k in this.keys) this.keys[k] = false;
  }
  /** Buttons act once per press. Returns the pad's driving input. */
  pad() {
    const pad = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected);
    const blow = on => {
      if (on !== !!this.padHorn) {
        this.padHorn = on;
        this.horn(on);
      }
    };
    if (!pad) {
      blow(false);
      this.stick = null;
      return null;
    }
    const was = this.padWas || (this.padWas = {}),
      down = i => !!pad.buttons[i]?.pressed;
    const press = (i, f) => {
      const now = down(i);
      if (now && !was[i]) f();
      was[i] = now;
    };
    const driving = this.mode != 'menu' && !this.paused && !this.over;
    if (driving && !this.ui.atlasOpen()) {
      press(3, () => this.cycleView());
      press(4, () => this.radio('next'));
      was[5] = down(5);
      press(2, () => this.once.lights());
      press(12, () => this.once.wipers());
      press(13, () => this.once.defog());
      press(14, () => this.once.blinkLeft());
      press(15, () => this.once.blinkRight());
      press(8, () => (this.mode == 'town' ? this.ui.atlas() : this.nextPreset()));
      press(10, () => this.recover());
      // right stick looks around, and pressing it looks back
      const q = v => (Math.abs(v) < 0.18 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.18) / 0.82) ** 1.4),
        rx = q(pad.axes[2] || 0),
        ry = q(pad.axes[3] || 0);
      this.stick = down(11) ? { yaw: 2.75, pitch: 0 } : rx || ry ? { yaw: -rx * 1.9 * this.set.look, pitch: -ry * 0.5 * this.set.look } : null;
      blow(down(1));
      was[1] = down(1);
      was[0] = down(0);
    } else {
      this.stick = null;
      blow(false);
      if (this.garage && !this.ui.settingsOpen()) {
        const rx = pad.axes[2] || 0,
          ry = pad.axes[3] || 0;
        if (Math.abs(rx) + Math.abs(ry) > 0.2) this.room.drag(-rx * 9, ry * 9);
        const z = (pad.buttons[6]?.value || 0) - (pad.buttons[7]?.value || 0);
        if (Math.abs(z) > 0.1) this.room.zoom(Math.exp(z * 0.03));
        press(4, () => this.ui.stepCar(-1));
        press(5, () => this.ui.stepCar(1));
      }
      const x = pad.axes[0] || 0,
        y = pad.axes[1] || 0,
        dir =
          down(12) || y < -0.6 ? 'ArrowUp' : down(13) || y > 0.6 ? 'ArrowDown' : down(14) || x < -0.6 ? 'ArrowLeft' : down(15) || x > 0.6 ? 'ArrowRight' : null;
      const t = performance.now();
      if (dir && (dir != was.dir || t > was.next)) {
        this.ui.steerFocus({ code: dir });
        was.next = t + (dir == was.dir ? 120 : 380);
      }
      was.dir = dir;
      press(0, () => this.ui.press());
      press(8, () => this.ui.atlasOpen() && this.ui.atlas(false));
      press(1, () => this.ui.back(true));
      if (!this.garage || this.ui.settingsOpen()) {
        press(4, () => this.ui.nextTab(-1));
        press(5, () => this.ui.nextTab(1));
      }
    }
    press(9, () => this.ui.back());
    this.padNow = pad;
    return driving
      ? {
          steer: shapeStick(pad.axes[0] || 0, this.set.dead, this.set.stick),
          thr: pad.buttons[7]?.value || 0,
          brk: pad.buttons[6]?.value || 0,
          hand: down(0),
          nos: down(5),
        }
      : null;
  }
  rumble(f) {
    if (this.fingers && this.set.rumble > 0 && f > 0.02) navigator.vibrate?.(Math.round(20 + f * 90 * this.set.rumble));
    const q = this.padNow?.vibrationActuator;
    if (q && this.set.rumble > 0 && f > 0.02)
      q.playEffect?.('dual-rumble', {
        duration: 90 + f * 160,
        strongMagnitude: clamp(f * this.set.rumble),
        weakMagnitude: clamp(f * 0.6 * this.set.rumble),
      }).catch(() => {});
  }
  input() {
    if (this.bench) return this.pilot();
    if (this.lag) return this.lagInput();
    const k = this.keys,
      t = this.touch || {},
      gp = this.padIn;
    let thr = k.go || t.gas ? 1 : 0,
      brk = k.brake || t.brake ? 1 : 0,
      steer = (k.right || t.right ? 1 : 0) - (k.left || t.left ? 1 : 0),
      hand = !!(k.hand || t.hand || t.drift),
      nos = !!(k.nos || t.nos || gp?.nos);
    if (t.steer) steer = t.steer;
    if (gp) {
      if (gp.steer) steer = gp.steer;
      thr = Math.max(thr, gp.thr);
      brk = Math.max(brk, gp.brk);
      hand = hand || gp.hand;
    }
    if (this.script) {
      const q = this.script;
      thr = q.thr ?? 0;
      brk = q.brk ?? 0;
      steer = q.steer ?? 0;
      hand = !!q.hand;
      nos = !!q.nos;
    }
    let touched = thr > 0.1 || brk > 0.1 || Math.abs(steer) > 0.1 || hand || nos;
    // Pedals already held when the car takes over don't count until they are let go.
    if (this.heldOn) {
      if (touched) touched = false;
      else this.heldOn = false;
    }
    if (this.auto) {
      if (touched && this.mode == 'journey' && !this.script) {
        this.autodrive(false);
        return { thr, brk, steer, hand, nos };
      }
      if (touched && this.mode == 'trance') {
        this.free = 3;
      }
      this.free = Math.max(0, (this.free || 0) - 1 / 120);
      if (!this.free || this.mode == 'menu') return this.pilot();
    }
    return { thr, brk, steer, hand, nos };
  }
  /** the self-driver: keeps a lane, passes politely, brakes when it must */
  pilot() {
    return pilot(this.player, this.auto, this.traffic.cars, {
      top: this.mode == 'menu' ? 20 : 27 * clamp(this.sky.w.grip + 0.12, 0.7, 1),
      lanes: ROAD.n,
      laneX: l => ROAD.laneX(l),
    });
  }
  // ---------- simulation ----------
  step(dt) {
    const p = this.player;
    p.remember();
    this.traffic.remember();
    let inp = this.input();
    if (this.harm.stopped) inp = { thr: 0, brk: 0.25, steer: 0, hand: false };
    inp = {
      ...inp,
      goBack: true,
      boost: burn(
        this.tank,
        {
          want: inp.nos && this.mode != 'menu',
          thr: inp.thr,
          brk: inp.brk,
          v: p.v,
          dead: p.hurt.dead || this.harm.stopped || (this.town.on && this.town.out > 0),
        },
        dt,
      ),
    };
    // The big tank empties more slowly, and with twin pipes it fills up sooner.
    const kit = (p.kit = this.kit),
      more = extras(kit);
    if (this.tank.on) {
      if (more.lasts > 1) this.tank.left = Math.min(1, this.tank.left + dt / 15);
      if (this.mode != 'menu') this.grow('nitro', dt);
    } else if (more.fills > 1) this.tank.left = Math.min(1, this.tank.left + (dt / 14) * (more.fills - 1));
    this.inp = inp;
    const g = (this.gust = gust(this.time, this.sky.w.wind, this.town.on ? this.town.within : this.route.inTunnel(p.s)));
    p.wind = g ? shove(g, DRIVE[p.id]) : 0;
    if (this.town.on) this.town.step(dt, inp, this.sky.w.grip);
    else {
      p.step(dt, inp, this.sky.w.grip * (1 - 0.0 * G.uSnow.value), this.route);
      this.traffic.step(dt, p, this.route);
      this.harm.step(dt);
    }
    this.time += dt;
    for (const e of p.events.splice(0)) {
      this.harm.hear(e);
      this.audio.event(e);
      if (e.type == 'wall' || e.type == 'car') {
        if (!e.light) this.trauma = Math.min(1, (this.trauma || 0) + 0.12 + e.f * 0.55);
        p.hits++;
        this.rumble(0.25 + e.f * 0.75);
        if (this.mode == 'arcade') this.combo = 0;
        this.sparks && this.sparks(e);
      }
    }
    // Close past another car without touching it: points in every mode, and a chain of them in Sunset Run.
    if (!this.town.on && this.mode != 'menu' && !this.auto && !this.over)
      for (const c of this.traffic.cars) {
        if (c.dir < 0 || c.passed) continue;
        const d = p.s - c.s;
        if (d > c.T.ln * 0.5 && d < 9 && Math.abs(c.x - p.lat) < 3.1 && p.v > c.v + 2 && p.contact <= 0) {
          c.passed = true;
          this.grow('pass');
          if (this.mode != 'arcade') continue;
          this.combo = Math.min(9, (this.combo || 0) + 1);
          this.score += 50 * this.combo;
          this.ui.toast('Clean pass  +' + 50 * this.combo, 1.2);
        }
      }
    if (this.mode == 'arcade' && !this.over) {
      const k = this.route.seg(p.s),
        said = stepRun(this, this.harm.stopped ? 0 : dt, k > (this.seg ?? k));
      this.seg = k;
      if (said == 'stage' || said == 'made') this.grow('stage');
      if (said == 'stage') {
        this.audio.chime();
        this.ui.toast(`Stage ${this.stage}  +${EXTRA} s`);
      }
      this.score += Math.max(0, p.v) * dt * 0.6;
      if (said == 'made' || said == 'late') {
        if (said == 'made') this.audio.chime(2);
        this.auto = { lane: clamp(Math.round((p.lat - ROAD.laneX(0)) / ROAD.lane), 0, ROAD.n - 1) };
        this.ui.finish();
      }
    }
  }
  // ---------- cameras ----------
  camera(dt) {
    const p = this.player,
      c = this.cam,
      v = this.vw,
      m = p.m;
    const hd = Math.atan(slopeX(p.s)),
      pt = Math.atan(slopeY(p.s)),
      sp = Math.abs(p.v);
    const L = this.look;
    const k = this.keys;
    L.hold = Math.max(0, (L.hold || 0) - dt);
    let gy = 0;
    if (this.mode != 'menu' && !this.paused) {
      if (k.lookLeft) gy = 0.95;
      if (k.lookRight) gy = -0.95;
      if (k.lookBack) gy = 2.75;
      if (!gy && this.stick) {
        gy = this.stick.yaw;
        if (!L.hold) L.tp = this.stick.pitch;
      }
    }
    if (gy) L.g = gy;
    else L.g = 0;
    if (!L.hold) {
      L.ty = damp(L.ty, 0, 2.4, dt);
      L.tp = damp(L.tp, 0, 2.4, dt);
    }
    L.yaw = damp(L.yaw, L.ty + L.g, 7, dt);
    L.pitch = damp(L.pitch, L.tp, 7, dt);
    this.trauma = Math.max(0, (this.trauma || 0) - dt * 1.1);
    if (this.town.on && v != 'cockpit') {
      this.town.camera(dt);
      return;
    }
    const sh = this.set.shake ? this.trauma * this.trauma : 0,
      t = this.time;
    const F = this.fol,
      settle = (k, to, time) => {
        const f = F[k] || (F[k] = { at: to, speed: 0 });
        if (this.camInit) {
          f.at = to;
          f.speed = 0;
        }
        return follow(f, to, time, dt);
      };
    const nx = Math.sin(t * 37) * sh * 0.03 + Math.sin(t * 53) * sh * 0.02,
      ny = Math.sin(t * 43 + 1) * sh * 0.03;
    let fov = 60;
    const P = (d, x, y) => [p.lat + x + pathX(p.s + d) - pathX(p.s), y + pathY(p.s + d) - pathY(p.s), -d];
    const aim = (pos, tg, roll = 0) => {
      c.position.set(...pos);
      const dx = tg[0] - pos[0],
        dy = tg[1] - pos[1],
        dz = tg[2] - pos[2];
      c.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) + ny, Math.atan2(-dx, -dz) + nx, roll);
    };
    if (v == 'cockpit') {
      p.root.updateMatrixWorld(true);
      const e = m.eye.clone();
      e.z += clamp(-p.a * 0.006, -0.03, 0.03);
      e.x += clamp(-p.roll * 0.5, -0.02, 0.02);
      if (L.yaw > 0.5 && L.yaw < 1.4) e.x -= 0.06;
      p.body.localToWorld(e);
      c.position.copy(e);
      c.rotation.set(
        pt + p.tip + p.pitch * 0.35 - 0.075 + L.pitch + ny + (m.C.style == 'modern' ? 0.02 : 0),
        p.head + L.yaw + nx - (m.id == 'concept' ? 0 : 0.085) - (p.hands || 0) * 0.035 - curvature(p.s) * 18,
        p.roll * 0.55,
      );
      fov = 58 + sp * 0.1;
    } else if (v == 'hood') {
      const M = m.M;
      const W0 = M.windshield,
        hh = W0.lo[1] + (m.id == 'hauler' ? 0.35 : 0.36),
        dd = m.id == 'hauler' ? -W0.lo[2] + 0.22 : -lerp(W0.lo[2], W0.hi[2], 0.45);
      aim(P(dd, 0, hh + p.heave), P(40, Math.sin(p.yaw) * 30, hh - 1.6 + p.pitch * 16), p.roll * 0.6);
      c.rotation.y += L.yaw;
      c.rotation.x += L.pitch;
      fov = 62 + sp * 0.12;
    } else if (v == 'chase' || v == 'arcade') {
      const ar = v == 'arcade',
        tall = m.M.dim[1];
      const D = (ar ? m.M.len * 0.5 + 3.6 : m.M.len * 0.5 + 5.0) + sp * 0.018 + this.pullBack,
        H = ar ? tall * 1.02 + 0.3 : tall + 1.05; // the camera has weight too: it trails the car sideways, swings round behind it, and looks where it is heading
      this.pullBack = settle('pull', clamp(p.a * 0.075, -0.5, 0.7) + this.tank.on * 0.9, 0.5);
      const trail = settle('lat', p.lat, 0.16) - p.lat,
        swing = settle('swing', p.yaw, 0.42),
        look = settle('look', p.yaw, 0.24);
      const a = L.yaw;
      const ox = Math.sin(a) * D + (trail - Math.sin(swing) * D * 0.55) * Math.cos(a) * (ar ? 0.8 : 1),
        od = -Math.cos(a) * D;
      aim(P(od, ox, H), P(ar ? 30 : 14, Math.sin(look) * (ar ? 10 : 6) * (1 - Math.abs(a) / 3) + trail * 0.35, ar ? H * 0.98 + 0.0 : 1.35));
      if (Math.abs(a) > 0.05) {
        const T = P(0, 0, 1);
        aim(P(od, ox, H), T);
      }
      c.rotation.x += L.pitch * 0.6 + (ar ? -0.012 : 0);
      c.rotation.z = settle('tilt', p.roll * 0.3, 0.3);
      fov = (ar ? 50 : 54) + sp * 0.2 + settle('rush', clamp(p.a, 0, 8) * 0.45 + this.tank.on * 11, 0.5);
    } else if (v == 'menu') {
      const [turn, away, high] = { arcade: [0.16, 1.75, 1.5], trance: [1.18, 2.1, 1.25] }[this.scene_] || [0.62, 1.42, 0.95];
      const a = turn + Math.sin(t * 0.05) * 0.1,
        D = away * m.M.len * (innerWidth < innerHeight ? 1.5 : 1);
      const side = innerWidth > 820 ? 0.19 : 0;
      aim(P(-Math.cos(a) * D, -Math.sin(a) * D, high), P(0, 0, 0.5));
      c.rotateY(side);
      fov = 40;
    } else {
      const S = this.shot;
      S.t -= dt;
      if (S.t <= 0 || this.camInit) {
        const N = 7;
        S.i = S.t === undefined || (this.camInit && !S.n) ? 1 : (S.i + 1 + ((this.R() * 2) | 0)) % N;
        S.n = 1;
        S.t = 9 + this.R() * 6;
        S.s = p.s + (S.i == 0 ? 95 : 0);
        S.sd = p.lat > ROAD.half * 0.6 ? -1 : 1;
        S.a = 0;
        if (S.i == 0) {
          S.t = 8;
          S.x = ROAD.half - 0.9 - 0;
          S.lat0 = p.lat;
        }
      }
      S.a += dt;
      const q = S.a;
      if (S.i == 0) {
        const d = S.s - p.s;
        const x = S.x;
        c.position.set(x + pathX(S.s) - pathX(p.s), 1.15 + pathY(S.s) - pathY(p.s), -d);
        aim([c.position.x, c.position.y, c.position.z], P(1, 0, 0.8));
        fov = clamp(1300 / Math.max(24, Math.hypot(d, x - p.lat)), 11, 58);
        if (d < -75) S.t = 0;
      } else if (S.i == 1) {
        aim(P(-m.M.len * 0.5 - 6.2 + q * 0.1, 1.7 * S.sd, 1.45), P(20, 0, 1.5));
        fov = 44;
      } else if (S.i == 2) {
        aim(P(1.2 + Math.sin(q * 0.2) * 1.4, 4.4 * S.sd, 0.85), P(0.2, 0, 0.85));
        fov = 48;
      } else if (S.i == 3) {
        aim(P(8.5 - q * 0.12, 2.6 * S.sd, 1.0), P(0, 0, 0.8));
        fov = 38;
      } else if (S.i == 4) {
        aim(P(-34 + q * 0.8, -6 * S.sd, 17), P(46, 2, 0));
        fov = 46;
      } else if (S.i == 5) {
        aim(P(-m.M.len * 0.44, (m.M.dim[0] * 0.5 + 0.65) * S.sd, 0.52), P(14, 0.5 * S.sd, 0.85));
        fov = 56;
      } else {
        aim(P(12 + q * 0.35, -1.5 * S.sd, 5.4), P(-6, 0.6, 0.6));
        fov = 36;
      }
      c.rotation.z = Math.sin(t * 0.31) * 0.006;
    }
    const asp = this.cv.clientWidth / Math.max(1, this.cv.clientHeight);
    if (asp < 1) fov = Math.min(88, fov * 1.35);
    c.fov = this.camInit ? fov : damp(c.fov, fov, v == 'cine' && this.shot.i == 0 ? 30 : 4, dt);
    c.aspect = asp || 1;
    this.camInit = false;
  }
  // ---------- frame ----------
  resize() {
    const W = innerWidth,
      H = innerHeight;
    if (W < 2 || H < 2) return;
    const S = STYLES[this.post.style],
      D = this.level.draw,
      dpr = Math.min(devicePixelRatio || 1, D.sharp);
    this.post.smooth = D.smooth;
    this.post.scale = D.pixels;
    if (this.post.size(W, H, dpr) || this.rrW !== this.post.w) {
      const own = devicePixelRatio || 1,
        fine = Math.min(own, D.out),
        grow = !S.h && fine * H > this.post.h * 1.04;
      this.post.up2 = grow;
      const cw = grow ? Math.round(W * fine) : this.post.w,
        chh = grow ? Math.round(H * fine) : this.post.h;
      this.r.setSize(cw, chh, false);
      this.cv.style.imageRendering = S.h ? 'pixelated' : 'auto';
      this.rrW = this.post.w;
      const k = D.mirrored || 0.1;
      this.rrt && this.rrt.dispose();
      this.rrt = new THREE.WebGLRenderTarget(Math.max(8, (this.post.w * k) | 0), Math.max(8, (this.post.h * k) | 0), {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      G.uRefl.value = this.rrt.texture;
      G.uRes.value.set(this.post.w, this.post.h);
      this.player.wsU.uRs.value.set(this.post.w, this.post.h);
    }
  }
  loop(now) {
    requestAnimationFrame(t => this.loop(t));
    if (this.lost) return;
    const dt = this.cadence.due(now);
    if (!dt) return;
    const raw = (now - this.last) / 1000;
    this.last = now;
    if (this.bench) this.benchFrame(raw * 1000);
    else if (this.lag) this.lagFrame(raw * 1000);
    else {
      this.gov.frame(raw * 1000);
      if (this.gov.level !== this.level) this.useLevel();
    }
    try {
      this.tick(this.film.on ? (this.film.playing ? dt : 0) : this.paused ? 0 : dt * (this.dbg.slow || 1), dt);
      this.draw(dt);
    } catch (e) {
      this.fail(e);
    } finally {
      this.player.hide();
    }
  }
  fail(e) {
    const m = String((e && e.message) || e);
    if (!this.errors.includes(m)) {
      this.errors.push(m);
      console.error(e);
      this.dbg.note('Error: ' + m);
    }
  }
  tick(dt, real) {
    this.player.hide();
    this.party.step(real);
    if (!this.manual) this.padIn = this.pad();
    if (this.garage) {
      this.room.update(real);
      this.audio.update(dt, this.player, { ...this.st, paused: !this.listening, alone: this.listening });
      this.fade = Math.max(0, this.fade - real * 1.6);
      this.ui.update(real);
      this.dbg.update(real);
      return;
    }
    if (this.film.on) this.film.apply(dt);
    else {
      this.steps.advance(dt, h => this.step(h));
      this.keepT = (this.keepT || 0) + dt;
    }
    if (this.keepT > 6) {
      this.keepT = 0;
      this.keepDrive();
    }
    const p = this.player;
    if (!this.paused) {
      this.lastTape();
      const id = this.placeId();
      if (id !== this.biomeId || this.dirtyPlace) {
        this.dirtyPlace = false;
        this.applyPlace(false);
      }
      if (!this.town.on) {
        const b = bridgeNear(this.route, p.s),
          on = b !== null && openAt(Math.abs(p.s - b)) > 0.5;
        if (on && !this.onBridge) this.ui.place(STRAIT);
        this.onBridge = on;
      }
    }
    // From here to the end of the frame the car stands where it is seen: between its last two steps.
    p.show(this.film.on ? 1 : this.steps.part);
    const town = this.town.on;
    if (!this.film.on) this.film.record(dt);
    if (town) {
      this.world.cur = DOWNTOWN;
      G.uTun.value.set(1e6, 1e6 + 1, 1e6, 1e6 + 1);
      this.town.hearOut(real);
      this.town.frame(dt);
    } else this.world.update(p.s);
    this.harm.frame(dt);
    this.jet(dt);
    this.gale(dt);
    const inTun = town ? this.town.within : this.route.inTunnel(p.s);
    this.inTun = inTun;
    const cover = (this.cover = town ? damp(this.cover || 0, +inTun, 4, dt) : this.route.cover(p.s));
    if (this.passes) {
      if (this.mode != 'menu') this.dayT += dt;
      this.passHour(this.passes.B, this.passes.w, this.passes.place);
    }
    if (!town && this.set.weather == 'auto' && !this.force?.weather && this.route.seq.length > 1) {
      const r = this.route.at(p.s),
        next = (this.route.seg(p.s) + 1) * this.route.len;
      this.sky.expect(next - p.s, r.t ? null : BIOMES[this.route.biome(this.route.seg(p.s) + 1)].weather);
    } else this.sky.expect(9e9);
    this.sky.L.uFine.value = this.level.id == 'performance' ? 0 : 1;
    this.sky.on = !!this.tech.particles;
    this.sky.update(dt, p, this.cam, inTun, cover);
    G.uTime.value = (G.uTime.value + dt) % 3600;
    const B = this.world.cur;
    this.world.roadU.uSand.value = damp(this.world.roadU.uSand.value, B.id == 'mesa' ? 0.55 : 0, 0.6, dt);
    this.st = {
      inTun,
      cover,
      near: town ? 1 : this.route.lamps(p.s),
      rain: this.sky.w.rain,
      snowF: this.sky.w.snow,
      snow: this.sky.snowNow,
      wet: this.sky.wetNow,
      wind: this.sky.w.wind,
      view: this.vw == 'menu' ? 'ext' : this.vw,
      paused: this.paused || this.mode == 'menu',
      hand: this.inp?.hand,
      air: town && this.town.r.air,
      gust: this.gust || 0,
      look: p.yaw - (this.look.yaw || 0),
      sky: this.sky,
      radio: this.audio.info,
      place: B.name,
      clock: this.clockText(),
    };
    this.dim = cover;
    p.wsU.uTech2.value = this.tech.glassMarks ? 1 - 0.4 * this.dim : 0;
    p.effects.blur = this.tech.wheelBlur;
    p.effects.marks = this.tech.tyreMarks;
    G.uGlow.value = this.tech.snowGlow;
    cake(p.cake, { snow: this.st.snow, rain: this.st.rain, wet: this.st.wet, dust: p.glass.all.dust, v: p.v, cover: inTun }, dt);
    p.cakeU.value.set(p.cake.snow, p.cake.dust);
    setOrigin(p.s);
    if (town) G.uS0.value = p.s;
    p.visual(dt, this.time, this.st);
    if (p.m) lampsOn(p.m, p.lit && !p.hurt.dead);
    this.audio.update(dt, p, this.st);
    if (this.film.on) this.film.camera(this.cam, real);
    else this.camera(Math.max(dt, this.paused ? 0 : 0.0001));
    this.party.frame();
    this.fade = Math.max(0, this.fade - real * 1.1);
    this.ui.update(real);
    this.dbg.update(real);
  }
  /** Flames from the exhaust while NOS burns, and the shiver it sends through the car. */
  jet(dt) {
    const p = this.player,
      on = this.tank.on;
    if (on && !this.wasOn) this.audio.nos?.(true);
    if (!on && this.wasOn) this.audio.nos?.(false);
    this.wasOn = on;
    if (!on || !(dt > 0) || (p.view != 'ext' && this.vw != 'hood')) return;
    if (this.vw != 'menu') this.trauma = Math.max(this.trauma || 0, 0.2);
    const B = this.town.on ? this.town.bits : this.harm.bits,
      f = [Math.sin(p.yaw), Math.cos(p.yaw)],
      back = p.len / 2 + 0.05;
    if (!B) return;
    const look = lookOf(this.set.dress, p.id).flame,
      flame = look === 'blue' ? null : DRESS.flame.list[look].rgb,
      long = p.kit?.includes('pipes');
    this.jetDue = (this.jetDue || 0) + dt * 110 * (B.few || 1);
    while (this.jetDue > 1) {
      this.jetDue--;
      for (const side of [-1, 1]) {
        const w = side * p.wid * 0.27,
          t = Math.random();
        B.puff('jet', p.lat - f[0] * (back + t * 0.5) + f[1] * w, (p.y || 0) + 0.36, p.s - f[1] * (back + t * 0.5) - f[0] * w, {
          vx: p.v * f[0] * 0.9,
          vs: p.v * f[1] * 0.9,
          k: (0.8 + Math.random() * 0.4) * (long ? 1.45 : 1),
          tone: flame,
        });
      }
    }
  }
  /** What a hurricane does to everything else: trees lean, leaves, branches and spray fly past. */
  gale(dt) {
    const g = this.gust || 0,
      strong = this.sky.w.wind > 1.2 && !this.inTun;
    this.sky.gust = strong ? g || 0.05 : 0;
    G.uGale.value = damp(G.uGale.value, strong ? Math.sign(g || 1) * 0.5 + g : 0, 2, dt);
    if (!strong && Math.abs(G.uGale.value) < 0.01) G.uGale.value = 0;
    const p = this.player,
      B = this.town.on ? this.town.bits : this.harm.bits;
    if (!strong || !(dt > 0) || !B || !this.tech.particles) return;
    const s = Math.sign(g || 1),
      k = 0.35 + Math.abs(g),
      yaw = this.town.on ? p.yaw : 0,
      f = [Math.sin(yaw), Math.cos(yaw)],
      few = B.few || 1;
    const spot = () => {
      const d = 6 + Math.random() * 46 + Math.max(0, p.v) * 0.5;
      return [p.lat + f[0] * d - s * (Math.random() * 30 - 9), p.s + f[1] * d + (Math.random() - 0.5) * 14];
    };
    if (Math.random() < dt * 34 * k * few) {
      const [x, z] = spot();
      B.burst('blown', x, 0.6 + Math.random() * 3.4, z, { n: 2, wide: 2.4, lift: 3.4, vx: s * (9 + 15 * k) });
    }
    if (Math.random() < dt * 1.7 * k * few) {
      const [x, z] = spot();
      B.beam(x, z, [0.07, 0.8 + Math.random() * 1.3, 0.07], [0.16, 0.11, 0.07], s * (16 + 16 * k), 0);
    }
    if (Math.random() < dt * 70 * k * few) {
      const [x, z] = spot();
      B.puff('squall', x, 0.4 + Math.random() * 1.6, z, { vx: s * (11 + 15 * k), k: 1 + Math.random() });
    }
  }
  clockText() {
    if (this.passes) {
      const m = (((this.dayT / DAY) % 1) * 24 + 5.4) * 60;
      return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
    }
    const h = { dawn: 6.6, day: 12.5, fire: 18.7, sunset: 18.9, dusk: 19.8, overcast: 15, snow: 10, night: 23.6, neon: 22.4 }[this.sky.cur] || 12;
    const m = h * 60 + (this.player.odo / 1000) * 1.2;
    return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  }
  /** Draw as much as the graphics mode says. Called when the player picks one, or when automatic moves. */
  useLevel() {
    const L = (this.level = this.gov.level),
      D = L.draw,
      s = this.sky.sun.shadow,
      W = this.world;
    if (s.mapSize.x != D.shadow) {
      s.mapSize.set(D.shadow, D.shadow);
      if (s.map) {
        s.map.dispose();
        s.map = null;
      }
    }
    if (W.ahead != D.view || W.plants != D.plants) {
      W.ahead = D.view;
      W.plants = D.plants;
      W.last = null;
    }
    this.sky.rain.geometry.instanceCount = Math.round(2600 * D.rain);
    this.traffic.detail = D.detail;
    this.player.gaugeRate = D.gauges;
    this.tech = techFor(L.id, this.set.tech);
    this.rrW = 0;
    this.patient();
    this.resize();
  }
  /** Switches a technique by hand. undefined: as the graphics mode says. */
  technique(k, on) {
    if (on === undefined) delete this.set.tech[k];
    else this.set.tech[k] = !!on;
    this.tech = techFor(this.level.id, this.set.tech);
  }
  /** Too much for the present graphics mode, whatever the player chose. */
  costly(k) {
    return !techFor(this.level.id, { [k]: true })[k];
  }
  graphics(mode) {
    this.set.quality = cleanMode(mode);
    this.gov.set(this.set.quality);
    this.useLevel();
  }
  frameRate(rate) {
    this.set.fps = rate;
    this.gov.want(rate);
    this.cadence.ask(rate);
    this.patient();
  }
  /** While automatic graphics can still draw less, that comes before a slower rate. */
  patient() {
    this.cadence.floor = this.set.quality == 'auto' && this.level?.id != 'lowest' ? 0.75 * (this.set.fps || 60) : 25;
  }
  /** What the screen, the machine and the graphics card do, in words. */
  machine() {
    const C = this.cadence,
      gl = this.r.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info'),
      full = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || ''),
      card = (full.match(/ANGLE \([^,]*, (.*?)(?: \(0x| Direct3D| OpenGL|, )/)?.[1] || full).slice(0, 60);
    return {
      hz: Math.round(C.hz),
      rate: Math.round(C.rate),
      hold: C.hold,
      card,
      weak: /swiftshader|llvmpipe|basic render|softpipe/i.test(full)
        ? 'none'
        : /intel(?!.*arc)|uhd|iris|radeon\(tm\) graphics|vega \d+ graphics/i.test(full)
          ? 'small'
          : '',
    };
  }
  /** Shaders for what is on the screen. Off to the side where the browser can do that, so the page keeps answering. */
  prepare() {
    this.r.setRenderTarget(this.post.A);
    const p = this.r.compileAsync(this.scene, this.cam),
      q = this.r.compileAsync(this.player.scene, this.cam);
    this.r.setRenderTarget(null);
    return Promise.race([Promise.all([p, q]), new Promise(f => setTimeout(f, 4000))]);
  }
  /** The menu's own picture, and nothing more. */
  async firstPicture() {
    // The sky's light and the picture being drawn to both change the shaders, so they have to be in place first.
    this.tick(0, 0);
    await this.prepare();
    this.draw(0);
    this.player.hide();
  }
  /** Send the other shaders to the graphics card before driving off, so nothing stutters when first seen. */
  async warmUp() {
    const hidden = [];
    this.scene.traverse(o => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    let done;
    try {
      done = this.prepare();
    } finally {
      hidden.forEach(o => (o.visible = false));
    }
    await done;
    if (this.mode != 'menu' || this.garage || this.lost) return;
    for (const v of ['cockpit', 'cockpit', 'menu', 'menu']) {
      this.view(v);
      this.tick(0, 0);
      this.draw(0);
      this.player.hide();
    }
  }
  /** Times the screen while the game loads and there is little to draw. A busy moment only makes a refresh look longer, so trust the short ones. */
  timeScreen() {
    const t = [];
    const tick = now => {
      t.push(now);
      if (t.length < 40) {
        requestAnimationFrame(tick);
        return;
      }
      const d = t
        .slice(1)
        .map((v, i) => v - t[i])
        .filter(v => v > 3)
        .sort((a, b) => a - b);
      if (d.length) {
        this.gov.screen(d[d.length >> 2]);
        this.cadence.screen(d[d.length >> 1]);
      }
    };
    requestAnimationFrame(tick);
  }
  /** Motion blur and the soft dark in corners. Remembers where the camera was, in numbers that follow the car along the road. */
  lens(dt, FX) {
    const p = this.player,
      c = this.cam,
      S = this.seen || (this.seen = { m: new THREE.Matrix4(), at: new THREE.Vector3(), q: new THREE.Quaternion(), move: new THREE.Vector3() }),
      now = { s: p.s, x: pathX(p.s), y: pathY(p.s) },
      ds = S.s === undefined ? 1e6 : now.s - S.s,
      mv = S.move.set(S.s === undefined ? 0 : now.x - S.x, S.s === undefined ? 0 : now.y - S.y, -ds);
    const moved = Math.hypot(c.position.x + mv.x - S.at.x, c.position.z + mv.z - S.at.z),
      turned = 2 * Math.acos(Math.min(1, Math.abs(c.quaternion.dot(S.q)))),
      k = FX.blur && !this.paused ? smear({ dt, moved, turned, amount: 1 }) : 0;
    const ext = p.view == 'ext',
      me = {
        x: p.lat + (this.town.on ? 0 : 0),
        z: 0,
        sin: Math.sin(p.yaw),
        cos: Math.cos(p.yaw),
        wide: ext ? p.m.M.dim[0] / 2 + 0.12 : 0.01,
        long: ext ? p.len / 2 + 0.2 : 0.01,
        mx: 0,
        mz: 0,
      };
    const thick = FX.air
      ? (1 - (this.cover || 0)) * litFog({ x: G.uFog.value.x, y: G.uFog.value.y, lamps: G.uLampOn.value, head: G.uHead.value.y, rain: this.sky.w.rain })
      : 0;
    const out = this.post.optics({
      cam: c,
      air: thick ? FX.air : 0,
      thick,
      high: this.world.lampHigh,
      was: S.m,
      move: new THREE.Vector3(mv.x, ext ? p.y || 0 : 0, mv.z),
      smear: k,
      taps: FX.blur,
      shade: FX.shade,
      haze: G.uFog.value.x * 1.6 + 0.004,
      cars: k
        ? [me, ...movers(this.traffic.cars, { x: p.lat, s: p.s }, dt).map(q => ({ ...q, x: q.x + (this.town.on ? 0 : pathX(p.s - q.z) - pathX(p.s)) }))]
        : [],
    });
    if (dt > 0) {
      S.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      S.at.copy(c.position);
      S.q.copy(c.quaternion);
      Object.assign(S, now);
    }
    return out;
  }
  draw(dt) {
    if (this.garage) {
      this.r.info.reset();
      this.room.draw(dt);
      return;
    }
    const r = this.r,
      p = this.player,
      c = this.cam,
      W = this.world,
      po = this.post,
      T = this.tech;
    r.info.reset();
    this.frame++;
    const ext = p.view == 'ext',
      cock = p.view == 'cockpit';
    const eye = ext && this.vw != 'menu' ? { x: c.position.x, z: c.position.z, half: Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect) } : null;
    c.updateMatrixWorld();
    if (eye) {
      const e = c.matrixWorld.elements;
      eye.yaw = Math.atan2(-e[8], e[10]);
      eye.down = Math.asin(clamp(e[9], -1, 1));
    }
    this.traffic.draw(p.s, this.paused ? 0 : dt, {
      see: eye ? (x, z, far) => inPicture(eye, x, z, far) : null,
      tunnel: this.inTun,
      beams: !!T.headBeams && !(this.cover > 0.97),
      lit: p.lit && !p.hurt.dead ? p : null,
      puff: ext ? p : null,
      braking: p.braking,
      back: c.position.z,
      player: ext ? p : null,
      part: this.steps.part,
      x: p.lat,
      eye: c.position.x,
      zoom: Math.tan(Math.PI / 6) / Math.tan((c.fov * Math.PI) / 360),
    });
    this.dbg.draw && this.dbg.draw();
    W.uCone.value = T.beams
      ? T.rayFog && this.level.draw.air && (po.style == 'modern' || po.style == 'soft') && litFog({ x: G.uFog.value.x, y: G.uFog.value.y, lamps: 1 })
        ? 0.25
        : 1
      : 0;
    W.uCaus.value = T.caustics;
    G.uFogStr.value = 1;
    const fx = G.uFog.value.x,
      fy = G.uFog.value.y;
    if (!T.fog) {
      G.uFog.value.x = 0;
      G.uFog.value.y = 0;
    }
    const setCam = (cam, n, f) => {
      cam.near = n;
      cam.far = f;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    };
    setCam(c, ext ? 0.3 : 0.5, 3600);
    G.uCam.value.copy(c.position);
    G.uFlip.value = 1;
    r.shadowMap.enabled = !!T.shadows;
    const needShadow = T.shadows;
    p.sun.shadow.needsUpdate = true;
    // A weak moon throws no shadow worth its price: then the whole world is drawn once less.
    {
      const S = this.sky.sun.shadow,
        sun = this.sky.sun.intensity,
        weak = sun < 0.3,
        L = this.lastSun || (this.lastSun = { n: 9, step: new THREE.Matrix4() });
      S.intensity = clamp((sun - 0.3) * 4);
      // Downtown everything that casts a shadow stands still but the cars, so light graphics modes work the shadows out every second or third picture and slide the last ones along.
      const keep =
        !!S.map &&
        (weak ||
          (this.town.on && L.n < Math.round(1 / (this.level.draw.shades || 1)) - 1 && L.map === S.map && Math.abs(p.s - L.s) < 4 && L.size === S.mapSize.x));
      L.n = keep ? L.n + 1 : 0;
      S.autoUpdate = !keep;
      S.needsUpdate = !keep;
      if (keep && !weak) S.matrix.multiply(L.step.makeTranslation(0, 0, L.s - p.s));
      L.s = p.s;
      L.map = S.map;
      L.size = S.mapSize.x;
    }
    // 1. mirror image of the world below the road
    const shOK = !T.shadows || (this.sky.sun.shadow.map && (!ext || p.sun.shadow.map));
    const wantR = shOK && T.reflections && G.uWet.value * (1 - G.uSnow.value) > 0.04 && this.level.draw.mirrored > 0 && !(this.dbg.view > 0);
    G.uReflOn.value = wantR ? 1 : 0;
    const hideR = [
      this.traffic.shine,
      W.roadM,
      W.sea,
      W.low,
      W.P.cone.m,
      this.sky.rain,
      this.traffic.spray,
      this.traffic.shade,
      this.traffic.pool,
      this.traffic.wash,
      p.marks.mesh,
      W.terr,
      ...(this.town.on ? [this.town.scene.ground, ...this.town.scene.seas] : []),
    ];
    if (wantR && (this.town.on && this.level.draw.shades < 1 ? (this.wetTurn = !this.wetTurn) : true)) {
      if (this.town.on && this.level.draw.shades < 1)
        for (const k in this.town.scene.kinds)
          if (k != 'lamp' && k != 'signal') hideR.push(this.town.scene.kinds[k], ...(this.town.scene.round[k] ? [this.town.scene.round[k]] : []));
      const vs = hideR.map(m => m.visible);
      hideR.forEach(m => (m.visible = false));
      G.uFlip.value = -1;
      c.projectionMatrix.elements[0] *= -1;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      r.shadowMap.autoUpdate = false;
      r.setRenderTarget(this.rrt);
      r.autoClear = true;
      r.render(this.scene, c);
      if (ext) {
        r.autoClear = false;
        r.render(p.scene, c);
        r.autoClear = true;
      }
      G.uFlip.value = 1;
      hideR.forEach((m, i) => (m.visible = vs[i]));
      setCam(c, c.near, c.far);
    }
    // 2. rear-view mirror
    if (cock && shOK && (this.manual || (this.mirrorDue = (this.mirrorDue || 0) + this.level.draw.mirror) >= 1)) {
      this.mirrorDue = 0;
      const m = this.mcam;
      p.free
        ? m.position.set(p.lat - Math.sin(p.yaw) * 1.2, 1.28 + p.y + (p.id == 'hauler' ? 0.9 : 0), Math.cos(p.yaw) * 1.2)
        : m.position.set(p.lat + Math.sin(p.head) * 1, 1.28 + (p.id == 'hauler' ? 0.9 : 0), 1.2);
      m.rotation.set(-0.012, p.head + Math.PI, 0);
      setCam(m, 0.5, 900);
      G.uCam.value.copy(m.position);
      const a = G.uReflOn.value;
      G.uReflOn.value = 0;
      const f0 = G.uFog.value.x;
      G.uFog.value.x = Math.max(f0, 0.003);
      this.sky.rain.visible = false;
      r.setRenderTarget(this.mrt);
      r.render(this.scene, m);
      G.uFog.value.x = f0;
      G.uReflOn.value = a;
      G.uCam.value.copy(c.position);
    }
    // 3. the world. Its blurred copies are only looked at through the windscreen.
    // They must exist from the start, or the card treats the whole picture as unfinished and shows black.
    po.A.seen = (po.A.seen || 0) + 1;
    po.A.texture.generateMipmaps = cock || po.A.seen < 3;
    this.sky.rain.visible = this.sky.pU.uAmt.value > 0.01 && !!T.particles;
    r.shadowMap.needsUpdate = needShadow;
    r.setRenderTarget(po.A);
    r.setClearColor(0, 1);
    r.autoClear = true;
    r.render(this.scene, c);
    let src = po.A;
    const FX = effects(this.level.draw, T, po.style);
    if (this.phone && this.set.quality == 'auto') FX.blur = 0;
    // 4. the car: on top of the world, or around the driver
    const cc = (this.camCar = this.camCar || new THREE.PerspectiveCamera());
    if (ext) {
      r.autoClear = false;
      r.shadowMap.needsUpdate = needShadow;
      r.render(p.scene, c);
      r.autoClear = true;
      src = this.lens(dt, FX);
    } else if (cock) {
      const seen = this.lens(dt, FX);
      if (seen !== po.A) {
        r.autoClear = false;
        po.blit(seen, po.A);
        r.autoClear = true;
      }
      cc.copy(c);
      cc.rotation.order = 'YXZ';
      cc.rotation.copy(c.rotation);
      setCam(cc, 0.03, 30);
      p.wsU.uWorld.value = po.A.texture;
      p.wsU.uTech1.value = T.glassRain ? 1 : 0;
      p.wsU.uSunV.value.copy(G.uSunDir.value).transformDirection(cc.matrixWorldInverse.copy(cc.matrix.compose(cc.position, cc.quaternion, cc.scale)).invert());
      const h = G.uSunCol.value;
      p.wsU.uSkyC.value
        .set(h.x, h.y, h.z)
        .multiplyScalar(lerp(0.3, 0.02, this.dim || 0))
        .addScalar(0.02 * (1 - G.uNight.value) + G.uLampOn.value * 0.012);
      po.blit(po.A, po.B);
      r.autoClear = false;
      r.clearDepth();
      r.shadowMap.needsUpdate = needShadow;
      r.render(p.scene, cc);
      r.autoClear = true;
      src = po.B;
    }
    this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    // 5. finish
    const B = W.cur,
      g = B.grade,
      LK = (this.lk = this.lk || { sh: [1, 1, 1], hi: [1, 1, 1], sat: 1.1, con: 0.3, exp: 1, sun: new THREE.Vector4() });
    const k = this.camFirst ? 1 - Math.exp(-dt * 1.2) : 1;
    this.camFirst = true;
    for (let i = 0; i < 3; i++) {
      LK.sh[i] = lerp(LK.sh[i], g.sh[i], k);
      LK.hi[i] = lerp(LK.hi[i], g.hi[i], k);
    }
    LK.sat = lerp(LK.sat, g.sat, k);
    LK.con = lerp(LK.con, g.con, k);
    const eT = (1 + 0.5 * (this.cover || 0)) * lerp(1, 1.35, G.uNight.value);
    LK.exp = lerp(LK.exp, eT, this.manual ? 1 : 1 - Math.exp(-dt * 1.6));
    LK.bloom = T.bloom;
    LK.grade = T.grading;
    LK.aces = T.tonemap;
    LK.fade = this.fade > 0 ? sstep(0, 1, this.fade) : 0;
    const sd = G.uSunDir.value,
      sp = new THREE.Vector3(c.position.x + sd.x * 1000, c.position.y + sd.y * 1000, c.position.z + sd.z * 1000).project(c);
    const front = sd.dot(new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion)) > 0.1;
    const sx = sp.x * 0.5 + 0.5,
      sy = sp.y * 0.5 + 0.5,
      edge = clamp(1.35 - Math.max(Math.abs(sp.x), Math.abs(sp.y)), 0, 1);
    LK.sun.set(sx, sy, T.shafts && front ? (1 - (this.cover || 0)) * LIGHT.shafts * edge * clamp(this.sky.sun.intensity / 3) * (1 - G.uNight.value) : 0, 0);
    po.render(src, LK, dt);
    G.uFog.value.x = fx;
    G.uFog.value.y = fy;
  }
}
const g = (window.__g = new Game());
// ---------- hooks the playbook asks for: play it, look at it, compare it ----------
window.game = {
  g,
  GARAGE,
  BIOMES,
  STYLES,
  WEATHER,
  ROAD,
  state() {
    const p = g.player,
      near = g.traffic.cars
        .filter(c => c.dir > 0 && Math.abs(c.s - p.s) < 60)
        .map(c => ({ type: c.T.id, ds: +(c.s - p.s).toFixed(1), dx: +(c.x - p.lat).toFixed(2) }));
    return {
      mode: g.mode,
      view: g.vw,
      style: g.post.style,
      place: g.world.cur?.id,
      weather: g.sky.id,
      sky: g.sky.cur,
      s: p.s,
      lat: p.lat,
      speedKmh: p.v * 3.6,
      yaw: p.yaw,
      gear: p.gear,
      hits: p.hits,
      score: Math.round(g.score),
      clock: g.clock,
      near,
      frameMs: g.gov.ms || null,
      graphics: g.level.id,
      calls: g.info?.calls,
      tris: g.info?.tris,
      errors: g.errors,
    };
  },
  advance(sec, inp) {
    g.script = inp || null;
    const n = Math.round(sec * 120);
    for (let i = 0; i < n; i++) g.step(1 / 120);
    g.script = null;
    g.steps.left = 0;
    g.player.was = null;
    g.traffic.remember();
    return this.state();
  },
  frame(dt = 1 / 60) {
    try {
      g.tick(dt, dt);
      g.draw(dt);
    } finally {
      g.player.hide();
    }
  },
  set(o) {
    for (const k in o) g.technique(k, !!o[k]);
  },
  view(v) {
    g.view(typeof v == 'number' ? VIEWS[v] : v);
  },
  /** Downtown for tests: loads the city, then stands the car where it is asked. */
  async town(event = 'cruise', course = 0, o = {}) {
    await g.beginTown(event, course);
    if (o.view) g.view(o.view);
    g.force = { weather: o.weather, hour: o.hour };
    if (o.x != null) {
      g.town.put(o.x, o.s, o.yaw || 0, o.v || 0);
      g.town.settle();
    }
    g.biomeId = null;
    g.applyPlace(true);
    g.fade = 0;
    return g.town.on;
  },
  scene(o) {
    if (o.place) {
      g.set.place = o.place;
    }
    if (o.mode) g.begin(o.mode);
    g.force = { weather: o.weather, hour: o.hour };
    if (o.style) g.styleSet(o.style);
    if (o.view) g.view(o.view);
    if (o.s != null) {
      g.player.s = o.s;
      g.traffic.clear();
      g.traffic.populate(o.s);
    }
    g.biomeId = -1;
    g.applyPlace(true);
    g.fade = 0;
  },
};
if (new URLSearchParams(location.search).has('test')) g.manual = true;
g.boot().catch(e => {
  console.error(e);
  showStopped(e);
});
export { VIEWS };
