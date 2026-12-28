// Menus, HUD, the pull-up console and settings. Plain DOM over the canvas.
import { GRAPHICS } from './quality.js';
import { STAGES } from './run.js';
import { ROAD, clamp } from './core.js';
import { BIOMES } from './world.js';
import { STRAIT } from './strait.js';
import { HOURS, WEATHER } from './sky.js';
import { GARAGE, PAINTS } from './car.js';
import { toDo, isOpen } from './deeds.js';
import { PARTS, money, owns } from './purse.js';
import { STYLES } from './post.js';
import { MODES } from './main.js';
import { presetSetup } from './presets.js';
import { setupFor, SETUP, DRIVE, newDrive, stepDrive } from './drive.js';
import { ACTIONS, LAYOUTS, layoutOf, bindKey, keyName, dragSteer } from './controls.js';
import { PRESETS } from './presets.js';
import { LOOKS } from './showroom.js';
import { hudReading, distanceText } from './hud.js';
import { stops, Rest } from './menu.js';
import { layout, pressed, SIDES } from './touch.js';
import { EVENTS, CHOICES } from './city/race.js';
import { PAGES, PINS, pin, cleanPins } from './settings.js';
import { LIGHTS, MIXES, mixOf } from './light.js';
import { TECHS } from './tech.js';
/** A star, drawn so that it looks the same everywhere. */
const starIcon = () => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', 'M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8L3.500 9.800l5.900-.9z');
  s.append(p);
  return s;
};
const $ = id => document.getElementById(id),
  el = (t, c, h) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (h != null) e.textContent = h;
    return e;
  };
export class UI {
  constructor(g) {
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
    const step = d => this.stepCar(d);
    $('suPrev').onclick = () => step(-1);
    $('suNext').onclick = () => step(1);
    $('cPrev').onclick = () => step(-1);
    $('cNext').onclick = () => step(1);
    for (const [id, c] of Object.entries(GARAGE)) {
      const b = el('button', 0, c.name);
      b.dataset.car = id;
      b.onclick = () => {
        g.room.pick(id);
        this.newCar();
      };
      $('cars').append(b);
    }
    for (const [id, [name]] of Object.entries(LOOKS)) {
      const b = el('button', 0, name);
      b.dataset.look = id;
      b.onclick = () => {
        g.room.show(id);
        this.lookText(id);
      };
      $('looks').append(b);
    }
    $('cLights').onclick = () => {
      g.room.lamps = !g.room.lamps;
      $('cLights').setAttribute('aria-pressed', g.room.lamps);
    };
    $('gGo').onclick = async () => {
      await this.garage(false);
      if (g.mode == 'menu') g.begin('journey');
      else g.pause(false);
    };
    PAINTS.forEach(([n, c], i) => {
      const b = el('button', 'sw');
      b.title = n;
      b.setAttribute('aria-label', 'Paint: ' + n);
      b.style.background = c ? `rgb(${c.map(v => Math.round(255 * Math.pow(v, 1 / 2.2))).join()})` : 'conic-gradient(#8a7a58,#1c5a62,#8c1d14,#8a7a58)';
      b.onclick = () => {
        if (g.garage) {
          g.set.paint = i;
          g.room.repaint();
          g.save();
        } else g.paint(i);
        this.carText();
      };
      $('paints').append(b);
    });
    const sel = (id, opts, get, put) => {
      const s = $(id);
      for (const [v, n] of opts) {
        const o = el('option', 0, n);
        o.value = v;
        s.append(o);
      }
      s.value = get();
      s.onchange = () => {
        put(s.value);
        g.save();
      };
      (this.sels || (this.sels = [])).push([s, get]);
    };
    sel(
      'sPlace',
      [['route', 'Travel through all of them'], ...BIOMES.map(b => [b.id, b.name]), ['bridge', STRAIT.name]],
      () => g.set?.place || 'route',
      v => {
        g.set.place = v;
        this.move();
      },
    );
    sel(
      'sHour',
      Object.entries(HOURS),
      () => g.set?.hour || 'auto',
      v => {
        g.set.hour = v;
        g.force = null;
        g.applyPlace(false);
        g.sky.time = Math.min(g.sky.time, 3);
      },
    );
    sel(
      'sWeather',
      [['auto', 'As the place prefers'], ...Object.entries(WEATHER).map(([k, w]) => [k, w.name])],
      () => g.set?.weather || 'auto',
      v => {
        g.set.weather = v;
        g.force = null;
        g.applyPlace(false);
      },
    );
    sel(
      'sStyle',
      [['auto', 'Matched to the mode'], ...Object.entries(STYLES).map(([k, s]) => [k, s.name + '. ' + s.note])],
      () => g.set?.style || 'auto',
      v => {
        g.set.style = v;
        g.styleSet(v == 'auto' ? MODES[g.mode == 'menu' ? g.scene_ : g.mode]?.style || 'soft' : v);
      },
    );
    sel(
      'sQuality',
      [['auto', 'Automatic. Keeps it smooth'], ...Object.entries(GRAPHICS).map(([k, q]) => [k, q.name + '. ' + q.note])],
      () => g.set?.quality || 'auto',
      v => g.graphics(v),
    );
    sel(
      'sFps',
      [
        ['0', 'As fast as the screen'],
        ['60', '60 a second'],
        ['30', '30 a second. Cooler and quieter'],
      ],
      () => String(g.set?.fps || 0),
      v => g.frameRate(+v),
    );
    sel(
      'sGauge',
      [
        ['auto', 'Matched to the car'],
        ['classic', 'Analogue dials'],
        ['digital', 'Eighties digital'],
        ['modern', 'Modern screen'],
      ],
      () => g.set?.gauge || 'auto',
      v => {
        g.set.gauge = g.player.gauge = v;
      },
    );
    sel(
      'sUnit',
      [
        ['kmh', 'km/h'],
        ['mph', 'mph'],
      ],
      () => g.set?.unit || 'kmh',
      v => {
        g.set.unit = g.player.unit = v;
        g.player.uDirty = true;
        this.setupText();
      },
    );
    const rng = (id, get, put, f, live) => {
      const s = $(id),
        o = $(id + 'V');
      const sh = () => (o.textContent = f(+s.value));
      s.oninput = () => {
        sh();
        if (live) put(+s.value);
      };
      s.onchange = () => {
        put(+s.value);
        g.save();
        sh();
      };
      (this.rngs || (this.rngs = [])).push(() => {
        s.value = get();
        sh();
      });
    };
    rng(
      'sLanes',
      () => g.set.lanes,
      v => g.lanes(v),
      v => v * 2 + ' lanes',
    );
    rng(
      'sTraffic',
      () => g.set.traffic,
      v => {
        g.set.traffic = v;
        g.traffic.density = v;
        if (v < 0.05) g.traffic.clear();
      },
      v => (v < 0.05 ? 'Empty road' : v < 0.7 ? 'Light' : v < 1.3 ? 'Normal' : 'Busy'),
    );
    rng(
      'sVol',
      () => g.set.vol,
      v => {
        g.set.vol = v;
        g.audio.vol = v;
      },
      v => Math.round(v * 100) + '%',
      true,
    );
    for (const [id, k] of [
      ['sEngineVol', 'engineVol'],
      ['sRoadVol', 'roadVol'],
      ['sFxVol', 'fxVol'],
    ])
      rng(
        id,
        () => g.set[k],
        v => {
          g.set[k] = v;
          g.levels();
        },
        v => (v < 0.03 ? 'Off' : Math.round(v * 100) + '%'),
        true,
      );
    rng(
      'sRadio',
      () => g.set.radio,
      v => g.radioLevel(v),
      v => (v < 0.03 ? 'Off' : Math.round(v * 100) + '%'),
      true,
    );
    const chk = (id, get, put) => {
      const s = $(id);
      s.onchange = () => {
        put(s.checked);
        g.save();
      };
      this.rngs.push(() => (s.checked = get()));
    };
    const mine = () => {
      g.set.preset = 'own';
      g.useDriving();
      this.presetText();
      this.setupText();
    };
    chk(
      'sAssist',
      () => g.set.assist,
      v => {
        g.set.assist = v;
        mine();
      },
    );
    rng(
      'sLook',
      () => g.set.look,
      v => {
        g.set.look = v;
      },
      v => Math.round(v * 100) + '%',
    );
    sel(
      'sTouch',
      [
        ['buttons', 'Arrow buttons'],
        ['drag', 'Slide a thumb'],
      ],
      () => g.set?.touch || 'buttons',
      v => {
        g.set.touch = v;
        g.set.touchChosen = true;
        this.placeTouch();
      },
    );
    sel(
      'sPedals',
      Object.entries(SIDES),
      () => g.set?.pedals || 'left',
      v => {
        g.set.pedals = v;
        this.placeTouch();
      },
    );
    chk(
      'sWide',
      () => g.set.wide,
      v => (g.set.wide = v),
    );
    chk(
      'sCruise',
      () => g.set.cruise,
      v => {
        g.set.cruise = v;
        g.player.cruise = v;
      },
    );
    chk(
      'sShake',
      () => g.set.shake,
      v => (g.set.shake = v),
    );
    sel(
      'sHud',
      [
        ['full', 'Everything'],
        ['minimal', 'Speed only'],
        ['off', 'Nothing'],
      ],
      () => g.set?.hud || 'full',
      v => {
        g.set.hud = v;
      },
    );
    const pct = v => (v < 0.03 ? 'Off' : Math.round(v * 100) + '%');
    rng(
      'sHelp',
      () => g.set.steerHelp,
      v => {
        g.set.steerHelp = v;
        mine();
      },
      pct,
    );
    rng(
      'sCurve',
      () => g.set.curveHelp,
      v => {
        g.set.curveHelp = v;
        mine();
      },
      pct,
    );
    rng(
      'sDead',
      () => g.set.dead,
      v => {
        g.set.dead = v;
      },
      pct,
    );
    rng(
      'sStick',
      () => g.set.stick,
      v => {
        g.set.stick = v;
      },
      v => (v < 1.15 ? 'Even' : v < 1.9 ? 'Gentle middle' : 'Very gentle middle'),
    );
    rng(
      'sRumble',
      () => g.set.rumble,
      v => {
        g.set.rumble = v;
      },
      pct,
    );
    rng(
      'sHudSize',
      () => g.set.hudSize,
      v => {
        g.set.hudSize = v;
      },
      v => Math.round(v * 100) + '%',
    );
    this.buildTabs();
    this.buildPresets();
    this.buildSetup();
    this.buildKeys();
    this.buildLight();
    // console drawer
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
    this.buildTouch();
    this.buildCity();
  }
  // ---------- Downtown: its choices and its big map ----------
  /** Rows of chips in the menu, the pause menu and the settings. All of them show the same choice. */
  buildCity() {
    const g = this.g;
    for (const box of document.querySelectorAll('[data-city]'))
      for (const k of box.dataset.city.split(' ')) {
        const C = CHOICES[k],
          row = el('div', 'chips');
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', C.name);
        row.append(el('span', 0, C.name));
        for (const [v, n] of Object.entries(C.list)) {
          const b = el('button', 0, n);
          b.dataset.pick = k + ' ' + v;
          b.onclick = () => {
            g.choose(k, v);
            this.cityText();
          };
          row.append(b);
        }
        box.append(row);
      }
    for (const b of document.querySelectorAll('[data-turn]')) {
      const k = b.dataset.turn,
        ids = Object.keys(CHOICES[k].list);
      b.onclick = () => {
        g.choose(k, ids[(ids.indexOf(g.set[k]) + 1) % ids.length]);
        this.cityText();
      };
    }
    const s = $('sheet'),
      at = e => {
        const b = s.getBoundingClientRect();
        return this.sheet?.from(e.clientX - b.left, e.clientY - b.top);
      };
    s.addEventListener('pointerdown', e => {
      e.preventDefault();
      const p = at(e);
      if (p) {
        g.town.aim(p);
        this.sheetText();
      }
    });
    $('sheetClose').onclick = () => this.atlas(false);
    $('sheetClear').onclick = () => {
      g.town.aim(null);
      this.sheetText();
    };
    $('sheetGo').onclick = () => {
      if (g.town.jump()) {
        this.atlas(false);
        g.fade = 0.8;
      }
    };
    $('pMap').onclick = () => {
      g.pause(false);
      this.atlas(true);
    };
  }
  cityText() {
    if (this.g.set.deeds) this.carText();
    for (const b of document.querySelectorAll('[data-turn]')) {
      const C = CHOICES[b.dataset.turn];
      b.textContent = `${C.name}: ${C.list[this.g.set[b.dataset.turn]]}`;
    }
    for (const b of document.querySelectorAll('[data-pick]')) {
      const [k, v] = b.dataset.pick.split(' ');
      b.setAttribute('aria-pressed', this.g.set[k] == v);
    }
  }
  atlasOpen() {
    return !$('atlas').hidden;
  }
  /** Alone, the city waits while you read the map. In a room it does not. */
  atlas(on = !this.atlasOpen()) {
    const g = this.g;
    if (on == this.atlasOpen() || (on && (g.mode != 'town' || g.over || g.paused))) return;
    if (on) {
      this.letGo();
      g.held = !g.town.room;
      if (g.held) g.pause(true);
      this.show('atlas');
      this.sheetText();
      $('sheet').focus({ preventScroll: true });
    } else {
      if (g.held) g.pause(false);
      else this.show(null);
      document.activeElement?.blur();
    }
  }
  sheetText() {
    const T = this.g.town,
      c = $('sheet'),
      b = c.getBoundingClientRect(),
      k = Math.min(devicePixelRatio || 1, 2),
      w = Math.round(b.width * k),
      h = Math.round(b.height * k);
    if (w < 20) return;
    if (c.width != w || c.height != h) {
      c.width = w;
      c.height = h;
    }
    const x = c.getContext('2d');
    x.setTransform(k, 0, 0, k, 0, 0);
    this.sheet = T.atlas(x, b.width, b.height);
    $('sheetGo').hidden = !T.may;
    $('sheetClear').hidden = !T.mark;
    $('sheetNote').textContent =
      T.mark && T.race?.course
        ? 'Your marker is on the corner map. The arrow keeps pointing to the next gate.'
        : T.mark
          ? 'The arrow at the top of the screen now points to your marker.'
          : this.g.fingers
            ? 'Tap anywhere to set a marker.'
            : 'Click anywhere to set a marker, or move it with the arrow keys.';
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
    if (d) $('goOnSub').textContent = `${GARAGE[d.car].name}, ${d.km.toFixed(1)} km in`;
    $('total').textContent = this.g.set.km >= 1 ? `${Math.round(this.g.set.km).toLocaleString()} km driven so far` : '';
  }
  /** the car being looked at: in the showroom, the one in the middle */
  get car() {
    return this.g.garage ? this.g.room.id : this.g.set.car;
  }
  /** What can be fitted to the car in the middle, and what is left to spend. */
  kitText() {
    const g = this.g,
      P = g.set.purse,
      car = this.car,
      shut = !isOpen(car, g.set.deeds, g.set.cars == 'all'),
      box = $('kit');
    if (!P) return;
    if (!box.children.length)
      for (const [id, p] of Object.entries(PARTS)) {
        const b = el('button');
        b.dataset.part = id;
        b.append(el('b', 0, p.name), el('span', 0, p.say), el('i'));
        b.onclick = () => {
          g.part(this.car, id);
          this.kitText();
        };
        box.append(b);
      }
    $('cCash').textContent = money(P.cash);
    for (const b of box.children) {
      const id = b.dataset.part,
        has = owns(P, car, id),
        on = has && P.cars[car][id];
      b.disabled = shut;
      b.setAttribute('aria-pressed', !!on);
      b.classList.toggle('dear', !has && P.cash < PARTS[id].price);
      b.lastChild.textContent = on ? 'On' : has ? 'Off' : money(PARTS[id].price);
    }
  }
  carText() {
    const g = this.g,
      C = GARAGE[this.car] || GARAGE.sedan;
    $('cName').textContent = C.name;
    const need = toDo(this.car, g.set.deeds, g.set.cars == 'all');
    $('cKind').textContent = need || C.kind;
    $('garage').classList.toggle('shut', !!need);
    $('gGo').disabled = !!need;
    for (const b of $('cars').children) b.classList.toggle('shut', !isOpen(b.dataset.car, g.set.deeds, g.set.cars == 'all'));
    $('ride').textContent = GARAGE[g.set.car].name;
    for (const b of $('cars').children) b.setAttribute('aria-pressed', b.dataset.car == this.car);
    $('cFacts').textContent = this.facts(this.car);
    const b = (id, v) => ($(id).style.width = clamp(v * 100, 6, 100) + '%');
    const S = presetSetup(setupFor(this.car, g.set.setups), g.set.preset);
    b('b1', S.top / 80);
    b('b2', Math.sqrt(S.power / 250));
    b('b3', (S.grip - 0.6) / 0.7);
    b('b4', (S.brakes - 5) / 8);
    this.kitText();
    [...$('paints').children].forEach((x, i) => x.setAttribute('aria-pressed', i == g.set.paint));
  }
  // ---------- touch ----------
  /** Fingers on the arrows and pedals are followed as they slide; the buttons along the top are pressed one by one. */
  buildTouch() {
    const g = this.g,
      box = $('touch');
    this.keysT = Object.fromEntries([...box.querySelectorAll('[data-touch-key]')].map(b => [b.dataset.touchKey, b]));
    this.fingers = new Map();
    const DRIVE = ['left', 'right', 'gas', 'brake', 'nos', 'drift'];
    const read = () => {
      const now = pressed(
        this.fingers.values(),
        Object.fromEntries(DRIVE.filter(k => g.set.touch != 'drag' || (k != 'left' && k != 'right')).map(k => [k, this.at_.boxes[k]])),
      );
      for (const k of DRIVE) {
        const on = now.includes(k);
        if (on && !g.touch[k] && g.set.rumble > 0) navigator.vibrate?.(8);
        g.touch[k] = on;
        this.keysT[k].toggleAttribute('data-on', on);
      }
    };
    this.readTouch = read;
    for (const k of DRIVE) {
      const b = this.keysT[k];
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        read();
      });
      b.addEventListener('pointermove', e => {
        if (!this.fingers.has(e.pointerId)) return;
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        read();
      });
      for (const q of ['pointerup', 'pointercancel', 'lostpointercapture'])
        b.addEventListener(q, e => {
          if (this.fingers.delete(e.pointerId)) read();
        });
    }
    const hold = (k, f) => {
      const b = this.keysT[k];
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        b.toggleAttribute('data-on', true);
        f(true);
      });
      for (const q of ['pointerup', 'pointercancel', 'lostpointercapture'])
        b.addEventListener(q, () => {
          b.toggleAttribute('data-on', false);
          f(false);
        });
    };
    hold('hand', v => {
      g.touch.hand = v;
    });
    hold('horn', v => {
      g.audio.start();
      g.horn(v);
    });
    const tap = {
      recover: () => g.recover(),
      radio: () => g.radio('next'),
      lights: () => g.once.lights(),
      map: () => g.once.map(),
      console: () => this.console(),
      view: () => g.cycleView(),
      pause: () => g.pause(),
    };
    for (const [k, f] of Object.entries(tap)) this.keysT[k].onclick = f;
    box.addEventListener('contextmenu', e => e.preventDefault());
    const pad = $('tPad'),
      knob = $('tKnob');
    let from = null;
    const push = e => {
        if (from == null) return;
        const v = dragSteer(e.clientX - from, 90);
        g.touch.steer = v;
        knob.style.transform = `translateX(${v * 70}px)`;
      },
      off = () => {
        from = null;
        g.touch.steer = 0;
        knob.style.transform = '';
      };
    this.padOff = off;
    pad.addEventListener('pointerdown', e => {
      e.preventDefault();
      from = e.clientX;
      pad.setPointerCapture(e.pointerId);
      push(e);
    });
    pad.addEventListener('pointermove', push);
    pad.addEventListener('pointerup', off);
    pad.addEventListener('pointercancel', off);
  }
  /** Puts every button in its place for this screen. */
  placeTouch() {
    const g = this.g;
    if (!this.keysT || !g.set) return;
    document.body.classList.toggle('fingers', !!g.fingers);
    document.body.dataset.touch = g.set.touch;
    this.letGo();
    const css = getComputedStyle(
        this.probe ||
          (this.probe = document.body.appendChild(
            Object.assign(el('i'), {
              style:
                'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)',
            }),
          )),
      ),
      n = k => parseFloat(css[k]) || 0;
    const L = (this.at_ = layout({
      w: innerWidth,
      h: innerHeight,
      pedals: g.set.pedals,
      safe: { t: n('paddingTop'), r: n('paddingRight'), b: n('paddingBottom'), l: n('paddingLeft') },
    }));
    const put = (e, b) => Object.assign(e.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    for (const [k, b] of Object.entries(L.boxes)) put(this.keysT[k], b);
    const a = L.boxes.left,
      b = L.boxes.right;
    const up = g.set.pedals == 'left' ? 0 : 20;
    put($('tPad'), { x: a.x, y: a.y - up, w: b.x + b.w - a.x, h: a.h + up });
    document.body.dataset.pedals = g.set.pedals;
    if (g.fingers) put($('speed'), L.speed);
    else $('speed').removeAttribute('style');
    document.body.style.setProperty('--under', L.under + 'px');
  }
  letGo() {
    if (!this.fingers) return;
    this.fingers.clear();
    this.padOff();
    for (const k in this.keysT) this.keysT[k].toggleAttribute('data-on', false);
    this.g.touch = {};
    this.g.audio.horn(false);
  }
  // ---------- settings: tabs, driving help, car setup, controls ----------
  buildTabs() {
    this.tabs = [['mine', 'My set'], ...Object.entries(PAGES).map(([id, p]) => [id, p.name]), ['credits', 'Credits']];
    for (const [id, name] of this.tabs) {
      const b = el('button', 0, name);
      b.id = 'go-tab-' + id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', this.page(id).id);
      b.onclick = () => this.tab(id);
      $('tabs').append(b);
      this.page(id).setAttribute('aria-labelledby', b.id);
    }
    this.buildPins();
    this.tab('mine');
  }
  page(id) {
    return id == 'mine' ? $('mine') : $('tab-' + id);
  }
  // ---------- the player's own set ----------
  /** A star on every setting. The set borrows the real controls from their pages, so there is never a second one that says something else. */
  buildPins() {
    this.pins = {};
    for (const box of $('settings').querySelectorAll('[data-pin]')) {
      const k = box.dataset.pin,
        home = document.createComment(k),
        b = el('button', 'pin');
      b.type = 'button';
      b.append(starIcon());
      b.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        const S = this.g.set;
        if (!S.pins.includes(k) && S.pins.length >= 12) {
          this.g.ui.toast('Twelve fit in My set', 2.4, 'Take one out first');
          return;
        }
        S.pins = pin(S.pins, k);
        this.g.save();
        if (this.at == 'mine') {
          this.gather();
          ($('setBox').querySelector('.pin') || $('go-tab-mine')).focus();
        }
        this.pinText();
      };
      box.before(home);
      box.prepend(b);
      this.pins[k] = { box, home, b };
    }
    $('setUsual').onclick = () => {
      this.g.set.pins = cleanPins(null);
      this.g.save();
      this.gather();
      this.pinText();
    };
  }
  /** Every control back to its page, and then those of the set into the set, when it is looked at. */
  gather(on = true) {
    if (!this.pins) return;
    for (const { box, home } of Object.values(this.pins)) if (home.nextSibling !== box) home.after(box);
    const L = (on && this.g.set?.pins) || [];
    for (const k of L) $('setBox').append(this.pins[k].box);
    $('setEmpty').hidden = !on || L.length > 0;
  }
  pinText() {
    for (const [k, { b }] of Object.entries(this.pins || {})) {
      const on = !!this.g.set?.pins?.includes(k);
      b.setAttribute('aria-pressed', on);
      b.title = on ? 'Take out of My set' : 'Put into My set';
      b.setAttribute('aria-label', `${PINS[k]}: ${on ? 'take out of' : 'put into'} My set`);
    }
  }

  tab(id) {
    const car = id == 'setup',
      music = id == 'music';
    if (car) $('moreDrive').open = true;
    if (music) {
      id = 'sound';
      $('moreSound').open = true;
    }
    if (car) id = 'drive';
    if (!this.tabs.some(t => t[0] == id)) id = 'mine';
    this.at = id;
    this.undo = null;
    this.resetText();
    this.waiting = null;
    this.gather(id == 'mine');
    this.pinText();
    this.machineText();
    for (const [k] of this.tabs) {
      this.page(k).hidden = k != id;
      $('go-tab-' + k).setAttribute('aria-selected', k == id);
    }
    $('settings').scrollTop = 0;
    const go = $('go-tab-' + id);
    $('tabs').scrollLeft = go.offsetLeft - $('tabs').offsetLeft - 60;
    if (car) $('carSetup').scrollIntoView();
    this.keyText();
  }
  nextTab(d) {
    if ($('settings').hidden) return;
    const i = this.tabs.findIndex(t => t[0] == this.at);
    this.tab(this.tabs[(i + d + this.tabs.length) % this.tabs.length][0]);
    $('go-tab-' + this.at).focus();
  }
  /** What the screen and the graphics card do. */
  machineText() {
    const g = this.g;
    if (!g.level || !g.machine) return;
    const m = g.machine(),
      each = m.hold > 1 ? `, each for ${m.hold} refreshes` : '';
    $('machine').textContent =
      `Screen: ${m.hz} refreshes a second. Drawing: up to ${m.rate} pictures a second${each}. Graphics: ${m.card || 'unknown'}.` +
      ({
        none: ' The browser draws without a graphics card, which is slow. Look for “hardware acceleration” in its settings.',
        small: ' That is the small graphics chip. If this computer has a stronger card, give the browser “High performance” in the system’s graphics settings.',
      }[m.weak] || '');
  }
  /** The same preset buttons in the settings, the showroom and the pause menu. */
  buildPresets() {
    for (const box of document.querySelectorAll('[data-presets]'))
      for (const [id, p] of Object.entries(PRESETS)) {
        const b = el('button', 0, p.name);
        b.dataset.preset = id;
        if (box.dataset.presets == 'full') b.append(el('small', 0, p.note));
        else b.title = p.note;
        b.onclick = () => {
          this.g.usePreset(id);
          this.sync();
        };
        box.append(b);
      }
  }
  presetText() {
    const now = this.g.set.preset;
    for (const b of document.querySelectorAll('[data-preset]')) b.setAttribute('aria-pressed', b.dataset.preset == now);
    $('presetNote').textContent = now == 'own' ? 'You are using your own mix.' : 'Change anything below and it becomes your own mix.';
  }
  buildSetup() {
    const g = this.g;
    this.sliders = {};
    for (const [k, s] of Object.entries(SETUP)) {
      const l = el('label', 0, s.name + ' '),
        o = el('output'),
        i = el('input'),
        e = el('span', 'ends');
      Object.assign(i, { type: 'range', min: s.min, max: s.max, step: s.step });
      e.append(el('span', 0, s.low), el('span', 0, s.high));
      l.append(o, i, e);
      $('suGrid').append(l);
      i.oninput = () => {
        const car = this.car,
          mine = g.set.setups[car] || (g.set.setups[car] = {});
        mine[k] = +i.value;
        if (Math.abs(mine[k] - DRIVE[car][k]) < s.step * 0.6) delete mine[k];
        if (!Object.keys(mine).length) delete g.set.setups[car];
        g.useDriving();
        this.setupText();
      };
      i.onchange = () => g.save();
      this.sliders[k] = { l, o, i, s };
    }
    $('suReset').onclick = () => {
      delete g.set.setups[this.car];
      g.useDriving();
      g.save();
      this.setupText();
    };
  }
  setupText() {
    const g = this.g;
    if (!this.sliders || !g.set) return;
    const car = this.car,
      now = setupFor(car, g.set.setups),
      own = DRIVE[car];
    for (const [k, { l, o, i, s }] of Object.entries(this.sliders)) {
      i.value = now[k];
      const d = now[k] - own[k];
      o.textContent =
        Math.abs(d) < s.step * 0.6
          ? 'Factory'
          : k == 'balance'
            ? d > 0
              ? 'More tail'
              : 'More nose'
            : (d > 0 ? '+' : '−') + Math.round((Math.abs(d) / own[k]) * 100) + '%';
      l.toggleAttribute('data-changed', Math.abs(d) >= s.step * 0.6);
    }
    $('suFacts').textContent = `${GARAGE[car].name}. ${this.facts(car)}`;
    $('suReset').disabled = !g.set.setups[car];
  }
  /** Drives the car on paper, so the numbers always match the setup. */
  facts(car) {
    const g = this.g,
      setup = presetSetup(setupFor(car, g.set.setups), g.set.preset),
      mph = g.set.unit == 'mph',
      k = mph ? 2.23694 : 3.6,
      goal = (mph ? 60 : 100) / k,
      dt = 1 / 60,
      none = { thr: 0, brk: 0, steer: 0, hand: false },
      road = { grip: 1, curve: 0, slope: 0 };
    let d = newDrive(car, 0),
      t = 0;
    while (d.v < goal && t < 60) {
      stepDrive(d, { ...none, thr: 1 }, road, setup, {}, dt);
      t += dt;
    }
    const up = t;
    d = newDrive(car, goal);
    for (t = 0; d.v > 0.1 && t < 30; t += dt) stepDrive(d, { ...none, brk: 1 }, road, setup, {}, dt);
    const stop = mph ? Math.round(d.s * 3.281) + ' ft' : Math.round(d.s) + ' m',
      drives = { Front: 'Front-wheel drive', Rear: 'Rear-wheel drive', All: 'All-wheel drive' }[DRIVE[car].drive];
    return `0 to ${mph ? '60 mph' : '100 km/h'} in ${up < 60 ? up.toFixed(1) + ' s' : 'over a minute'}. Stops in ${stop}. Top speed ${Math.round(setup.top * k)} ${mph ? 'mph' : 'km/h'}. ${drives}.`;
  }
  buildKeys() {
    const groups = {};
    this.keyBtns = {};
    for (const [id, [name, group]] of Object.entries(ACTIONS)) {
      const box = groups[group] || (groups[group] = el('section'));
      if (!box.children.length) box.append(el('h3', 0, group));
      const b = el('button', 0, name),
        k = el('kbd');
      b.append(k);
      b.disabled = id == 'pause';
      b.onclick = () => {
        this.waiting = id;
        this.keyText();
      };
      box.append(b);
      this.keyBtns[id] = { b, k };
    }
    $('keys').append(...Object.values(groups));
    for (const [id, l] of Object.entries(LAYOUTS)) {
      const b = el('button', 0, l.name);
      b.dataset.layout = id;
      b.append(el('small', 0, l.note));
      b.onclick = () => {
        this.waiting = null;
        this.g.set.keys = { ...l.keys };
        this.g.save();
        this.keyText();
      };
      $('layouts').append(b);
    }
  }
  /** The chosen place changed: go there. */
  move() {
    const g = this.g;
    if (g.garage && g.mode == 'menu') g.placeChanged = true;
    else if (g.mode == 'menu') (g.toMenu(), this.settings(true, 'world'));
    else if (g.mode != 'arcade' && g.mode != 'town') {
      const r = g.routeFor(g.mode);
      g.route = r;
      g.world.setRoute(r);
      g.traffic.clear();
      g.traffic.populate(g.player.s);
      g.biomeId = -1;
      g.applyPlace(true);
      g.fade = 1;
    }
  }
  // ---------- light, effects, and putting a page back ----------
  buildLight() {
    const g = this.g,
      box = $('settings');
    // While light is being changed, the menu steps aside so the change can be seen.
    const peek = (l, ms, mix) => {
      clearTimeout(this.peekT);
      for (const q of $('lightGrid').children) q.classList.toggle('now', q === l);
      box.classList.add('peek');
      box.classList.toggle('mix', !!mix);
      if (ms) this.peekT = setTimeout(() => box.classList.remove('peek'), ms);
    };
    for (const [id, m] of Object.entries(MIXES)) {
      const b = el('button', 0, m.name);
      b.dataset.mix = id;
      b.append(el('small', 0, m.note));
      b.onclick = () => {
        g.light({ ...m.values });
        g.save();
        this.lightText();
        peek(null, 1400, true);
      };
      $('mixes').append(b);
    }
    this.lights = {};
    for (const [k, L] of Object.entries(LIGHTS)) {
      const l = el('label', 0, L.name + ' '),
        o = el('output'),
        i = el('input'),
        e = el('span', 'ends');
      i.id = 'light-' + k;
      Object.assign(i, { type: 'range', min: 0, max: 1, step: 0.05 });
      e.append(el('span', 0, L.low), el('span', 0, L.high));
      l.append(o, i, e);
      $('lightGrid').append(l);
      this.lights[k] = { i, o };
      i.oninput = () => {
        g.light({ [k]: +i.value });
        this.lightText();
        peek(l, 1200);
      };
      i.onpointerdown = () => peek(l, 0);
      i.onpointerup = i.onpointercancel = () => peek(l, 350);
      i.onchange = () => g.save();
    }
    this.fx = {};
    for (const k of ['motionBlur', 'reflections', 'shafts', 'headBeams', 'shadows', 'occlusion', 'rayFog', 'grading']) {
      const l = el('label', 'ck'),
        i = el('input');
      i.type = 'checkbox';
      i.id = 'fx-' + k;
      i.onchange = () => {
        g.technique(k, i.checked);
        g.save();
        this.lightText();
      };
      l.append(i, TECHS[k].name);
      $('fx').append(l);
      this.fx[k] = i;
    }
    for (const b of document.querySelectorAll('[data-reset]'))
      b.onclick = () => {
        const p = b.dataset.reset;
        if (this.undo) {
          const was = this.undo;
          this.undo = null;
          g.usual(p, was);
        } else {
          const was = g.usual(p);
          if (PAGES[p].keys.some(k => JSON.stringify(was[k]) != JSON.stringify(g.set[k]))) this.undo = was;
          else {
            b.textContent = 'It is already the usual';
            return;
          }
        }
        this.waiting = null;
        this.sync();
        this.resetText();
      };
    this.resetText();
  }
  resetText() {
    for (const b of document.querySelectorAll('[data-reset]')) b.textContent = this.undo ? 'Undo that' : `Put ${PAGES[b.dataset.reset].name} back to the usual`;
  }
  lightText() {
    const g = this.g,
      v = g.set?.light;
    if (!this.lights || !v) return;
    const mix = mixOf(v);
    for (const b of $('mixes').children) b.setAttribute('aria-pressed', b.dataset.mix == mix);
    for (const [k, { i, o }] of Object.entries(this.lights)) {
      i.value = v[k];
      o.textContent = Math.round(v[k] * 100) + '%';
    }
    const off = [];
    for (const [k, i] of Object.entries(this.fx)) {
      i.disabled = g.costly(k);
      i.checked = !!g.tech[k];
      if (i.disabled) off.push(TECHS[k].name.toLowerCase());
    }
    $('fxNote').textContent = off.length ? `${g.level.name} goes without ${off.join(' and ')}.` : '';
  }
  keyText(note) {
    if (!this.keyBtns || !this.g.set) return;
    const keys = this.g.set.keys,
      lay = layoutOf(keys);
    for (const b of $('layouts').children) b.setAttribute('aria-pressed', b.dataset.layout == lay);
    for (const [id, { b, k }] of Object.entries(this.keyBtns)) {
      k.textContent = this.waiting == id ? 'Press a key' : keyName(keys[id] || '');
      b.classList.toggle('wait', this.waiting == id);
    }
    $('keyHelp').textContent = this.waiting
      ? `Press the new key for “${ACTIONS[this.waiting][0]}”, or Esc to leave it.`
      : note || 'Choose an action, then press its new key. Arrow keys also drive.';
    const show = [
      ['go', 'left', 'brake', 'right'],
      'hand',
      'nos',
      'view',
      'map',
      ['lookLeft', 'lookRight', 'lookBack'],
      'recover',
      'autodrive',
      'preset',
      'console',
      ['nextStation', 'prevStation'],
      'nextTrack',
      'lights',
      'horn',
      'photo',
    ];
    $('keyList').replaceChildren(
      ...show.flatMap(a => {
        const ids = [].concat(a),
          dt = el('dt'),
          name = { go: 'Drive and steer', lookLeft: 'Look around', nextStation: 'Change station' }[ids[0]] || ACTIONS[ids[0]][0];
        ids.forEach(i => dt.append(el('kbd', 0, keyName(keys[i] || '')), ' '));
        return [dt, el('dd', 0, name)];
      }),
    );
  }
  /** While a new key is awaited, the next key press belongs to it. */
  takeKey(e) {
    if (!this.waiting) return false;
    e.preventDefault();
    if (e.repeat) return true;
    const id = this.waiting,
      before = this.g.set.keys;
    this.waiting = null;
    if (e.code == 'Escape') {
      this.keyText();
      return true;
    }
    if (/^(Control|Alt|Meta|OS)/.test(e.code)) {
      this.waiting = id;
      $('keyHelp').textContent = 'Ctrl, Alt and the Windows or Command key belong to the browser. Press another key, or Esc.';
      return true;
    }
    const after = bindKey(before, id, e.code),
      other = Object.keys(ACTIONS).find(a => a != id && after[a] !== before[a]);
    this.g.set.keys = after;
    this.g.save();
    this.keyText(
      other
        ? `“${ACTIONS[id][0]}” is now ${keyName(after[id])}. “${ACTIONS[other][0]}” took ${keyName(after[other])}.`
        : `“${ACTIONS[id][0]}” is now ${keyName(after[id])}.`,
    );
    return true;
  }
  // ---------- moving through menus without a mouse ----------
  panel() {
    return ['settings', 'garage', 'atlas', 'pause', 'finish', 'party', 'menu'].map($).find(p => !p.hidden);
  }
  steerFocus(e) {
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code],
      p = this.panel();
    if (!dir || !p || (document.activeElement?.type == 'text' && dir[0])) return;
    if (document.activeElement === $('sheet')) {
      e.preventDefault?.();
      this.g.town.nudge(dir);
      this.sheetText();
      return;
    }
    const now = document.activeElement,
      slider = now && now.type == 'range',
      select = now && now.tagName == 'SELECT';
    if (dir[0] && (slider || select)) {
      e.preventDefault?.();
      if (slider) {
        const step = +now.step || 1;
        now.value = +now.value + dir[0] * Math.max(1, Math.round((now.max - now.min) / 20 / step)) * step;
        now.dispatchEvent(new Event('input'));
        now.dispatchEvent(new Event('change'));
      } else {
        now.selectedIndex = clamp(now.selectedIndex + dir[0], 0, now.options.length - 1);
        now.dispatchEvent(new Event('change'));
      }
      return;
    }
    e.preventDefault?.();
    const all = [...p.querySelectorAll('button:not(:disabled),select,input,a,summary')].filter(q => q.getClientRects().length),
      mid = q => {
        const b = q.getBoundingClientRect();
        return [dir[1] ? b.left : b.left + Math.min(b.width / 2, 120), b.top + b.height / 2];
      };
    if (!p.contains(now) || !all.includes(now)) {
      this.first(p, all)?.focus();
      return;
    }
    const [x, y] = mid(now);
    let best = null,
      least = 1e9;
    for (const q of all) {
      if (q == now) continue;
      const [a, b] = mid(q),
        along = (a - x) * dir[0] + (b - y) * dir[1],
        off = Math.abs((a - x) * dir[1]) + Math.abs((b - y) * dir[0]);
      if (along < 6) continue;
      const cost = along + off * (dir[1] ? 0.6 : 3);
      if (cost < least) {
        least = cost;
        best = q;
      }
    }
    if (best) {
      best.focus();
      best.scrollIntoView({ block: 'nearest' });
    }
  }
  /** Where the keys start: the choice already marked, or the main button. */
  first(p, all) {
    return all.find(q => q.matches('#modes [data-on]')) || all.find(q => q.matches('.main,.first')) || all[0];
  }
  press() {
    const p = this.panel(),
      q = document.activeElement;
    if (!p) return;
    if (!p.contains(q)) {
      this.first(
        p,
        [...p.querySelectorAll('button:not(:disabled)')].filter(b => b.getClientRects().length),
      )?.focus();
      return;
    }
    if (q === $('sheet')) {
      [$('sheetGo'), $('sheetClose')].find(b => !b.hidden).focus();
      return;
    }
    q.click();
  }
  /** Escape, Start or B: one step back, or pause while driving. */
  back(onlyBack) {
    const g = this.g;
    if (this.atlasOpen()) {
      this.atlas(false);
      return;
    }
    if (!$('film').hidden) {
      this.film(false);
      return;
    }
    if (!$('lag').hidden) {
      this.show('menu');
      return;
    }
    if (!$('party').hidden) {
      if (!g.party.on) this.show('menu');
    } else if (!$('settings').hidden) this.settings(false);
    else if (!$('garage').hidden) {
      if (g.room?.inside) {
        g.room.show('front');
        this.lookText('front');
      } else this.garage(false);
    } else if (g.mode != 'menu' && !g.over && !(onlyBack && !g.paused)) g.pause();
  }
  show(id) {
    for (const k of ['menu', 'garage', 'settings', 'pause', 'finish', 'party', 'atlas', 'film', 'lag']) $(k).hidden = k !== id;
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
  // ---------- the menu: what is looked at, its scene, and the route line ----------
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
    if (item == 'resume') stop = Math.max(0, seq.indexOf(g.routeFor(mode).id(d.s)));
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
  settingsOpen() {
    return !$('settings').hidden;
  }
  async garage(on) {
    const g = this.g;
    if (on) {
      this.back_ = g.mode == 'menu' ? (document.body.dataset.ui == 'party' ? 'party' : 'menu') : 'pause';
      this.carText();
      this.presetText();
      this.show('garage');
      $('gGo').textContent = g.mode == 'menu' ? 'Drive it' : 'Back to the road';
      this.lookText('front');
      await g.openGarage();
      this.carText();
    } else {
      if (this.closing) return;
      this.closing = true;
      try {
        await g.closeGarage();
      } catch {
        this.toast('That car did not load, so you keep the old one.', 4);
      } finally {
        this.closing = false;
      }
      this.show(this.back_ || 'menu');
      this.sync();
      if (this.back_ == 'party') g.party.text();
    }
  }
  /** Walks to the next car in the showroom, or swaps the car from the setup tab. */
  async stepCar(d) {
    const g = this.g,
      ids = Object.keys(GARAGE).filter(id => g.garage || isOpen(id, g.set.deeds, g.set.cars == 'all'));
    if (g.garage) {
      g.room.step(d);
      this.newCar();
      return;
    }
    if (this.busy) return;
    this.busy = true;
    try {
      await g.car(ids[(ids.indexOf(g.set.car) + d + ids.length) % ids.length]);
    } catch {
      this.toast('That car did not load. Try again.');
    } finally {
      this.busy = false;
    }
    this.carText();
    this.setupText();
  }
  newCar() {
    if ($('looks').querySelector('[data-look=inside]').getAttribute('aria-pressed') == 'true') this.lookText('front');
    this.carText();
    this.setupText();
    document.querySelector(`#cars [data-car=${this.car}]`).scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  lookText(id) {
    for (const b of $('looks').children) b.setAttribute('aria-pressed', b.dataset.look == id);
  }
  settings(on, tab) {
    if (on) {
      this.from = this.g.garage ? 'garage' : this.g.mode == 'menu' ? 'menu' : 'pause';
      this.sync();
      this.tab(tab || this.at);
    }
    this.waiting = null;
    this.show(on ? 'settings' : this.from || 'menu');
    if (!on) this.carText();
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
  pause(on) {
    this.letGo();
    const town = this.g.mode == 'town';
    $('pCity').hidden = $('pMap').hidden = !town;
    $('pJob').hidden = !town || !this.g.town.work.jobs.now;
    this.cityText();
    this.show(on ? 'pause' : null);
  }
  /** The result of an event in Downtown. */
  finishTown(o) {
    this.townText = true;
    const q = s => $('finish').querySelector(s);
    q('h2').textContent = o.title;
    q('.lead').textContent = o.lead;
    $('fScore').textContent = o.big;
    $('fRun').hidden = true;
    $('fNote').textContent = o.note || '';
    $('nextCourse').hidden = $('look').hidden = $('again').hidden = !!o.wait;
    $('home').textContent = this.g.town.room ? 'Back to the room' : 'Main menu';
    $('again').textContent = 'Again';
    $('fList').replaceChildren(
      ...o.list.map(([a, b, c, me]) => {
        const li = el('li');
        li.append(el('span', 0, a), el('span', 0, b), el('span', 0, c));
        li.toggleAttribute('data-me', me);
        return li;
      }),
    );
    this.g.over = true;
    this.letGo();
    this.show('finish');
  }
  big(t) {
    const e = $('big');
    if (t == 'Go') $('toast').classList.remove('on');
    e.textContent = t;
    e.classList.add('on');
    clearTimeout(this.bigT);
    this.bigT = setTimeout(() => e.classList.remove('on'), t == 'Go' ? 700 : 800);
  }
  /** What the city's HUD says, a few times a second. */
  town(o) {
    if (!o) return;
    $('tPos').textContent = o.head;
    $('tPos').classList.toggle('late', !!o.late);
    $('tOf').textContent = o.of ? `of ${o.of}` : '';
    $('tSub').textContent = o.sub;
    $('tCash').textContent = o.cash;
    const a = $('tGoal');
    a.classList.toggle('on', o.turn != null && this.g.set.hud != 'off');
    if (o.turn != null) {
      $('tArrow').style.transform = `rotate(${(o.turn * 57.3).toFixed(0)}deg)`;
      $('tFar').textContent = distanceText(o.far, this.g.player.unit);
    }
    const h = $('tHurt');
    h.classList.toggle('on', o.hurt > 0.02);
    h.firstChild.style.transform = `scaleX(${(1 - o.hurt).toFixed(3)})`;
    h.classList.toggle('worn', o.hurt > 0.66);
    const c = $('tCops');
    c.classList.toggle('on', !!o.chased);
    c.classList.toggle('lost', !!o.hidden);
    if (c.dataset.heat != o.heat) {
      c.dataset.heat = o.heat;
      c.setAttribute('aria-label', `Police, heat ${o.heat} of 5`);
      [...c.querySelectorAll('i')].forEach((e, i) => e.toggleAttribute('data-on', i < o.heat));
    }
    o.map.paint(this.mapX || (this.mapX = $('map').getContext('2d')));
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
  /** Replay and photos: the last seconds again, and a camera to walk round with. */
  film(on) {
    const g = this.g,
      F = g.film;
    if (on == F.on) return;
    if (on) {
      if (!F.open()) {
        this.toast(g.party.on ? 'Not in a room: the others drive on' : 'Not now', 2.4);
        return;
      }
      this.letGo();
      this.show('film');
      $('fmTime').max = F.reel.length.toFixed(2);
      this.filmText();
      $('fmPlay').focus({ preventScroll: true });
    } else {
      F.close();
      document.body.classList.remove('photo');
      g.paused = true;
      g.pause(true);
    }
  }
  filmText() {
    const F = this.g.film;
    $('fmPlay').textContent = F.playing ? 'Stop' : 'Replay';
    $('fmPlay').disabled = F.reel.length < 1;
    $('fmTime').value = F.t;
    $('fmLens').value = F.free.lens;
    $('fmTilt').value = F.free.tilt;
    $('fmAuto').setAttribute('aria-pressed', F.auto);
    for (const b of $('fmLook').children) b.setAttribute('aria-pressed', b.dataset.look == this.g.post.style);
  }
  buildFilm() {
    const g = this.g,
      F = g.film;
    $('pFilm').onclick = () => this.film(true);
    $('fmDone').onclick = () => this.film(false);
    $('fmPlay').onclick = () => {
      F.play();
      this.filmText();
    };
    $('fmAuto').onclick = () => {
      F.auto = !F.auto;
      this.filmText();
    };
    $('fmTime').oninput = e => {
      F.seek(+e.target.value);
      this.filmText();
    };
    $('fmLens').oninput = e => {
      F.auto = false;
      F.free.lens = +e.target.value;
    };
    $('fmTilt').oninput = e => {
      F.auto = false;
      F.free.tilt = +e.target.value;
    };
    for (const [id, s] of Object.entries(STYLES)) {
      const b = el('button', 0, s.name);
      b.dataset.look = id;
      b.onclick = () => {
        g.styleSet(id);
        this.filmText();
      };
      $('fmLook').append(b);
    }
    $('fmHide').onclick = () => document.body.classList.add('photo');
    $('fmSave').onclick = async () => {
      const name = await F.save();
      if (name) this.toast('Picture saved', 2, name);
    };
    $('lagGo').onclick = $('lagGo2').onclick = () => g.lagTest();
    $('lagDone').onclick = () => this.show('menu');
    $('lagCopy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(g.lagText);
        $('lagCopy').textContent = 'Copied';
      } catch {
        const r = document.createRange();
        r.selectNodeContents($('lagText'));
        getSelection().removeAllRanges();
        getSelection().addRange(r);
        $('lagMore').open = true;
      }
    };
  }
  /** What the lag test found. */
  lagResult(results, v, text) {
    $('lagWhy').textContent = v.why;
    $('lagDo').textContent = v.do;
    $('lagRows').replaceChildren(
      ...results.map(r => {
        const li = el('li');
        li.append(el('span', 0, r.name), el('b', 0, `${r.fps}`), el('span', 0, 'a second'));
        return li;
      }),
    );
    $('lagText').textContent = text;
    $('lagCopy').textContent = 'Copy the result';
    const help = v.mode || v.traffic !== null || v.fps;
    $('lagFix').hidden = !help;
    $('lagFix').textContent = [v.mode && `Use ${GRAPHICS[v.mode].name}`, v.traffic !== null && 'Less traffic', v.fps && `Steady ${v.fps}`]
      .filter(Boolean)
      .join(' and ');
    $('lagFix').onclick = () => {
      this.g.lagHelp(v);
      this.sync();
      $('lagFix').hidden = true;
      $('lagDo').textContent = 'Done. Run the test again to see what it brought';
    };
    this.show('lag');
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
