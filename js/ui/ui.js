// The interface: menu, HUD, console and what is on the screen. Plain DOM over the canvas. Each other screen has its own file beside this one.
import { STAGES } from '../run.js';
import { clamp } from '../core.js';
import { BIOMES } from '../world.js';
import { GARAGE } from '../car.js';
import { MODES } from '../modes.js';
import { keyName } from '../controls.js';
import { hudReading } from '../hud.js';
import { stops, Rest } from '../menu.js';
import { pressed } from '../touch.js';
import { EVENTS } from '../city/race.js';
import { $, el } from './dom.js';
import { Settings } from './settings.js';
import { Garage } from './garage.js';
import { Fingers } from './fingers.js';
import { City } from './city.js';
import { Replay } from './replay.js';
import { Focus } from './focus.js';
import { Career } from './career.js';
import { Tapes } from './tapes.js';

export class UI extends Tapes(Career(Settings(Garage(Fingers(City(Replay(Focus(class {})))))))) {
  constructor(g) {
    super();
    this.g = g;
    this.tw = 0;
    this.pl = 0;
    this.build();
  }
  progress(p) {
    if (!$('bar')) return;
    $('bar').style.transform = `scaleX(${p})`;
    $('pct').textContent = Math.round(p * 100) + '%';
  }
  ready() {
    $('load').classList.add('gone');
    setTimeout(() => $('load').remove(), 900);
  }
  build() {
    const g = this.g;
    const md = $('modes');
    for (const [id, m] of Object.entries(MODES)) {
      const b = el('button');
      b.id = 'go-' + id;
      b.dataset.item = id;
      b.append(el('b', 0, m.name), el('span', 0, m.line));
      b.onclick = () => g.begin(id, this.item == id ? this.stop : 0);
      md.append(b);
    }
    this.rest = new Rest();
    for (const b of md.children) {
      b.addEventListener('focus', () => this.pick(b.dataset.item));
      b.addEventListener('pointerenter', e => {
        if (e.pointerType != 'mouse') return;
        clearTimeout(this.over);
        this.over = setTimeout(() => {
          this.pick(b.dataset.item);
          if ($('modes').contains(document.activeElement)) b.focus({ preventScroll: true });
        }, 130);
      });
      b.addEventListener('pointerleave', () => clearTimeout(this.over));
    }
    this.buildFilm();
    $('garageBtn').onclick = () => this.garage(true);
    $('setBtn').onclick = () => this.settings(true);
    $('setBtn2').onclick = () => this.settings(true);
    $('setupBtn').onclick = () => this.settings(true, 'setup');
    $('keysBtn').onclick = () => this.settings(true, 'controls');
    $('gSetup').onclick = () => this.settings(true, 'setup');
    $('gBack').onclick = () => this.garage(false);
    $('sBack').onclick = () => this.settings(false);
    $('resume').onclick = () => g.pause(false);
    $('quit').onclick = () => g.toMenu();
    $('goOn').onclick = () => g.resumeDrive();
    $('pCar').onclick = () => this.garage(true);
    $('pJob').onclick = () => {
      g.pause(false);
      g.town.work.give();
    };
    $('pAuto').onclick = () => {
      g.pause(false);
      g.autodrive();
    };
    $('autoOn').onclick = () => {
      g.autodrive(false);
      $('autoOn').blur();
    };
    $('pRoad').onclick = () => {
      g.pause(false);
      g.recover();
    };
    $('fullBtn').onclick = () => g.fullscreen();
    $('again').onclick = () => (g.mode == 'town' ? g.town.again() : g.begin('arcade'));
    $('nextCourse').onclick = () => g.town.again(1);
    $('look').onclick = () => (g.town.room ? g.party.start('cruise', 0) : g.beginTown('cruise', 0, true));
    $('home').onclick = () => g.toMenu();
    $('dbgBtn').onclick = () => {
      g.dbg.toggle();
    };
    this.buildShowroom();
    this.buildCareer();
    this.buildTapes();
    this.buildSettings();
    this.buildConsole();
    this.buildTouch();
    this.buildCity();
  }
  /** The panel for radio, climate, wipers and lights. */
  buildConsole() {
    const g = this.g;
    const C = $('ctl');
    const grp = (n, items) => {
      const d = el('fieldset');
      d.append(el('legend', 0, n));
      for (const [id, t] of items) {
        const b = el('button', 0, t);
        b.dataset.c = id;
        b.onclick = () => g.control(id);
        d.append(b);
      }
      C.append(d);
      return d;
    };
    const rd = grp('Radio', [
      ['power', 'Power'],
      ['prev', 'Previous station'],
      ['next', 'Next station'],
      ['track', 'Next track'],
      ['vol-', 'Quieter'],
      ['vol+', 'Louder'],
    ]);
    const now = el('output');
    now.id = 'now';
    rd.append(now);
    const f = el('label', 'file', 'Play your own music');
    const fi = el('input');
    fi.type = 'file';
    fi.accept = 'audio/*';
    fi.multiple = true;
    fi.id = 'ownTrack';
    fi.onchange = () => {
      g.jukebox.files(fi.files);
      this.syncConsole();
    };
    f.append(fi);
    rd.append(f);
    const mo = el('button', 0, 'Playlists and links');
    mo.onclick = () => {
      if (!g.paused) g.pause(true);
      this.settings(true, 'music');
    };
    rd.append(mo);
    const cl = grp('Climate', [
      ['temp-', 'Cooler'],
      ['temp+', 'Warmer'],
      ['fan-', 'Fan down'],
      ['fan+', 'Fan up'],
      ['ac', 'A/C'],
      ['mode', 'Airflow'],
      ['defog', 'Defog'],
    ]);
    const ct = el('output');
    ct.id = 'cab';
    cl.append(ct);
    grp('Wipers', [
      ['wip0', 'Off'],
      ['wip1', 'Intermittent'],
      ['wip2', 'Slow'],
      ['wip3', 'Fast'],
      ['wip4', 'Automatic'],
    ]);
    grp('Lights and dials', [
      ['lights', 'Headlights'],
      ['hazard', 'Hazards'],
      ['dome', 'Cabin light'],
      ['unit', 'km/h or mph'],
    ]);
  }
  sync() {
    this.sels.forEach(([s, get]) => (s.value = get()));
    this.rngs.forEach(f => f());
    this.carText();
    this.presetText();
    this.setupText();
    this.keyText();
    this.cityText();
    this.lightText();
    this.placeTouch();
    const d = this.g.set.drive;
    $('goOn').hidden = !d;
    if (d) $('goOnSub').textContent = `${d.last ? 'The last drive, ' : ''}${GARAGE[d.car].name}, ${d.km.toFixed(1)} km in`;
    this.levelText();
    this.tapesText();
    $('total').textContent = this.g.set.km >= 1 ? `${Math.round(this.g.set.km).toLocaleString()} km driven so far` : '';
  }
  show(id) {
    for (const k of ['menu', 'garage', 'settings', 'pause', 'finish', 'party', 'atlas', 'film', 'lag', 'career', 'tapes']) $(k).hidden = k !== id;
    document.body.dataset.ui = id || 'game';
  }
  /** Back from a drive, the choice is to keep going. */
  menu(drove) {
    this.sync();
    const d = this.g.set.drive,
      last = d && (drove || !this.item || this.item == 'resume') ? 'resume' : this.item || 'journey';
    this.item = null;
    this.pick(last);
    this.showScene();
    this.show('menu');
    $('hud').dataset.mode = 'menu';
    $('drawer').classList.remove('open');
  }
  pick(item, stop = 0) {
    const g = this.g,
      d = g.set.drive;
    if (item == 'resume' && !d) item = 'journey';
    if (item == this.item && stop == this.stop) return;
    this.item = item;
    const mode = (this.look = item == 'resume' ? d.mode : item);
    const fixed = g.set.place == 'route' || mode == 'arcade' ? -1 : BIOMES.findIndex(b => b.id == (g.set.place == 'bridge' ? 'coast' : g.set.place)),
      city = mode == 'town',
      seq = (this.seq = city ? Object.keys(EVENTS) : stops(MODES[mode].seq, fixed)),
      spot = k => (city ? { name: EVENTS[k].name, sub: EVENTS[k].line } : BIOMES[k]);
    if (item == 'resume') stop = Math.max(0, seq.indexOf(g.routeFor(mode, d.last).id(d.s)));
    if (!(stop >= 0 && stop < seq.length)) stop = 0;
    this.stop = stop;
    const line = item + seq,
      fresh = line != this.line;
    this.line = line;
    for (const b of $('modes').children) b.toggleAttribute('data-on', b.dataset.item == item);
    $('about').textContent = item == 'resume' ? $('goOnSub').textContent : MODES[mode].line;
    const free = mode != 'arcade' && item != 'resume' && seq.length > 1,
      B = spot(seq[stop]);
    $('lineNote').textContent =
      item == 'resume'
        ? `You are in ${B.name}`
        : mode == 'arcade'
          ? 'Always from the first stage'
          : city
            ? B.sub
            : free
              ? `Start in ${B.name}. ${B.sub}`
              : `Only ${B.name}, as chosen in Settings`;
    if (fresh)
      $('stops').replaceChildren(
        ...seq.map((k, i) => {
          const li = el('li'),
            b = el('button', 0, spot(k).name);
          b.disabled = !free;
          b.onclick = () => g.begin(mode, i);
          b.onfocus = () => this.pick(item, i);
          b.onpointerenter = e => {
            if (free && e.pointerType == 'mouse') this.pick(item, i);
          };
          li.append(b);
          return li;
        }),
      );
    [...$('stops').children].forEach((li, i) => li.toggleAttribute('data-on', i == stop));
    $('cityOpts').hidden = !city;
    $('sideBtn').hidden = !city || seq[stop] != 'robbers';
    $('skillBtn').hidden = !city || !['checkpoint', 'circuit', 'robbers'].includes(seq[stop]);
  }
  sceneId() {
    return this.look == 'town' ? 'town' : `${this.look} ${this.seq[this.stop]}`;
  }
  showScene() {
    this.rest.shown = this.sceneId();
    this.g.menuScene(this.look, this.seq[this.stop]);
  }
  enter(m) {
    const g = this.g;
    this.show(null);
    $('place').classList.remove('on');
    this.pl = 0;
    $('hud').dataset.mode = m;
    const tc = this.g.fingers;
    this.tips = {
      journey: tc
        ? g.set.pedals == 'left'
          ? 'Rest your thumb between Go and an arrow to do both. Drag the view to look around.'
          : 'Arrows steer, the other thumb goes and brakes. Drag the view to look around.'
        : (k =>
            `${k('go')} and ${k('brake')} to drive, ${k('left')} and ${k('right')} to steer. ${k('nos')} is NOS, ${k('recover')} puts you back on the road, ${k('autodrive')} lets the car drive.`)(
            a => keyName(this.g.set.keys[a]),
          ),
      arcade: 'Reach each tunnel before the clock runs out. Nothing here takes points away.',
      town:
        g.town.event == 'cruise' || !g.town.race
          ? tc
            ? 'Go anywhere. Stop in a ring on the road to start a job.'
            : `Go anywhere. ${keyName(g.set.keys.map)} opens the map, ${keyName(g.set.keys.hand)} is the handbrake, ${keyName(g.set.keys.nos)} is NOS, ${keyName(g.set.keys.recover)} puts you back on a street. Stop in a ring to start a job.`
          : `${g.town.race.course.name}. ${EVENTS[g.town.event].line}`,
      trance: 'Sit back. Touch the wheel at any time to take over.',
    }[m];
    this.toast(this.tips, 6);
    document.activeElement && document.activeElement.blur();
  }
  /** Shows whether the car drives itself, and offers it only where that is allowed. */
  autoText() {
    const g = this.g,
      can = g.selfDrive,
      on = can && !!g.auto && !g.free,
      say = [can, on, !!g.auto, g.mode, g.set.keys.autodrive].join();
    if (say === this.autoWas) return;
    this.autoWas = say;
    $('autoOn').hidden = !on || g.mode == 'trance';
    $('autoOn').lastElementChild.textContent = `${keyName(g.set.keys.autodrive)} or steer to take over`;
    $('pAuto').hidden = !can;
    $('pAuto').textContent = g.auto ? 'Take the wheel' : 'Auto drive';
    $('pAuto').setAttribute('aria-pressed', !!g.auto);
    const b = this.keysT?.map;
    if (!b) return;
    const town = g.mode == 'town';
    b.setAttribute('aria-label', town ? 'Map' : 'Auto drive');
    b.toggleAttribute('data-auto', !town);
    b.toggleAttribute('data-lit', on);
    b.toggleAttribute('data-shut', !town && !can);
  }
  pause(on) {
    this.letGo();
    const town = this.g.mode == 'town';
    $('pCity').hidden = $('pMap').hidden = !town;
    $('pJob').hidden = !town || !this.g.town.work.jobs.now;
    this.cityText();
    this.autoText();
    this.show(on ? 'pause' : null);
  }
  big(t) {
    const e = $('big');
    if (t == 'Go') $('toast').classList.remove('on');
    e.textContent = t;
    e.classList.add('on');
    clearTimeout(this.bigT);
    this.bigT = setTimeout(() => e.classList.remove('on'), t == 'Go' ? 700 : 800);
  }
  finish() {
    const q = s => $('finish').querySelector(s);
    const g = this.g;
    q('h2').textContent = g.made ? 'You reached the sunset' : 'That’s the sunset';
    q('.lead').textContent = g.made ? `All ${STAGES} stages, with ${Math.ceil(g.left)} seconds to spare.` : 'The clock ran out, the road did not.';
    $('fRun').hidden = false;
    $('fNote').textContent = '';
    $('fList').replaceChildren();
    $('nextCourse').hidden = $('look').hidden = true;
    $('home').textContent = 'Main menu';
    $('again').hidden = false;
    $('again').textContent = 'Drive it again';
    $('fScore').textContent = Math.round(this.g.score).toLocaleString();
    $('fStage').textContent = this.g.stage;
    $('fDist').textContent = (this.g.player.odo / 1000).toFixed(1) + ' km';
    this.show('finish');
  }
  view(v) {
    document.body.dataset.view = v;
  }
  place(B) {
    if (this.g.mode == 'menu' || (this.g.mode == 'town' && this.g.town.event != 'cruise')) {
      $('place').classList.remove('on');
      this.pl = 0;
      return;
    }
    $('pName').textContent = B.name;
    $('pSub').textContent = B.sub;
    $('place').classList.add('on');
    this.pl = 5;
  }
  toast(t, s = 2, sub = '') {
    const e = $('toast');
    e.textContent = t;
    if (sub) e.append(el('small', 0, sub));
    e.classList.add('on');
    this.tw = s;
  }
  console() {
    const d = $('drawer');
    d.classList.toggle('open');
    this.syncConsole();
  }
  syncConsole() {
    const g = this.g,
      p = g.player,
      i = g.audio.info;
    $('now').textContent = i.on ? `${i.freq} ${i.name}: ${i.by || i.now}` : 'Off';
    $('cab').textContent = `${p.cab.temp}° set, ${Math.round(p.cab.inT)}° inside, fan ${p.cab.fan}, ${p.cab.mode}`;
    const on = { power: i.on, ac: p.cab.ac, defog: p.cab.defog, hazard: p.hazard, dome: p.dome, lights: p.lit };
    for (const b of $('ctl').querySelectorAll('button')) {
      const c = b.dataset.c;
      b.setAttribute('aria-pressed', /^wip/.test(c) ? p.wip.mode == +c[3] : !!on[c]);
    }
  }
  update(dt) {
    const g = this.g,
      p = g.player;
    if (g.mode == 'menu' && !$('menu').hidden && this.rest.look(this.sceneId(), dt)) this.showScene();
    if ((this.tw -= dt) < 0) $('toast').classList.remove('on');
    this.tellNext(dt);
    if ((this.pl -= dt) < 0) $('place').classList.remove('on');
    this.k = (this.k || 0) + dt;
    if (this.k < 0.1) return;
    this.k = 0;
    if (this.atlasOpen()) this.sheetText();
    if (g.film.on) this.filmText();
    if ($('drawer').classList.contains('open')) this.syncConsole();
    if (g.mode == 'arcade') {
      $('aScore').textContent = String(Math.round(g.score)).padStart(6, '0');
      $('aTime').textContent = Math.ceil(g.clock);
      $('aTime').classList.toggle('low', g.clock < 15);
      $('aStage').textContent = `${g.stage}/${STAGES}`;
    }
    this.drawHud();
  }
  drawHud() {
    const g = this.g,
      p = g.player,
      h = $('hud'),
      route = g.route,
      info = g.audio.info,
      k = route.seg(p.s);
    this.autoText();
    const travels = route.seq.length > 1,
      read = hudReading(
        {
          v: p.v,
          thr: p.thr > 0.05,
          gear: p.gear,
          rpm: p.rpm,
          set: p.cruise ? p.set : 0,
          unit: p.unit,
          station: info.on ? info.name : null,
          nextPlace: travels ? BIOMES[route.biome(k + 1)].name : null,
          nextDistance: travels ? (k + 1) * route.len - p.s : 0,
        },
        g.set.hud,
      );
    h.dataset.level = g.set.hud;
    h.style.setProperty('--k', g.set.hudSize);
    if (!read) return;
    $('spd').textContent = read.speed;
    $('spdU').textContent = read.unit;
    if (g.set.hud != 'full') return;
    $('gear').textContent = read.gear;
    $('held').textContent = read.held && p.thr < 0.05 && p.brk < 0.05 ? `Holding ${read.held}` : '';
    $('rev').style.strokeDasharray = `${(clamp(read.rpm) * 100).toFixed(1)} 200`;
    $('speed').classList.toggle('hot', read.rpm > 0.86);
    $('nos').style.strokeDasharray = `${(g.tank.left * 100).toFixed(1)} 200`;
    $('speed').classList.toggle('dry', g.tank.dry);
    $('speed').classList.toggle('blast', !!g.tank.on);
    if (this.keysT?.brake) {
      const back = Math.abs(g.player.v) < 0.3 || g.player.v < 0;
      if (back !== this.backs) this.keysT.brake.toggleAttribute('data-back', (this.backs = back));
    }
    if (this.keysT?.nos) this.keysT.nos.style.setProperty('--left', g.tank.left.toFixed(2));
    $('indL').classList.toggle('on', !!p.blOn && (p.blink < 0 || p.hazard));
    $('indR').classList.toggle('on', !!p.blOn && (p.blink > 0 || p.hazard));
    $('trip').classList.toggle('on', !!read.next);
    if (read.next) {
      $('tripNext').textContent = read.next;
      $('tripDist').textContent = read.distance;
      $('tripCar').style.left = clamp((p.s - k * route.len) / route.len) * 100 + '%';
    }
    const song = info.on ? info.freq + info.name + info.now : '';
    if (song != this.song) {
      this.song = song;
      this.songT = info.on ? 6 : 0;
      $('rName').textContent = `${info.freq} ${info.name}`;
      $('rSong').textContent = info.by || info.now;
    }
    this.songT -= 0.1;
    $('radioNow').classList.toggle('on', this.songT > 0);
  }
}
