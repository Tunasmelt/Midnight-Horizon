// The settings: pages, the player’s own set, presets, car setup, keys, light. A part of the interface, added to it in js/ui/ui.js.
import { BIOMES } from '../world.js';
import { GRAPHICS } from '../quality.js';
import { STRAIT } from '../strait.js';
import { HOURS, WEATHER } from '../sky.js';
import { GARAGE } from '../car.js';
import { STYLES } from '../post.js';
import { MODES } from '../modes.js';
import { presetSetup, PRESETS } from '../presets.js';
import { setupFor, SETUP, DRIVE, newDrive, stepDrive } from '../drive.js';
import { ACTIONS, LAYOUTS, layoutOf, bindKey, keyName } from '../controls.js';
import { pressed, SIDES } from '../touch.js';
import { PAGES, PINS, pin, cleanPins, findSettings } from '../settings.js';
import { LIGHTS, MIXES, mixOf } from '../light.js';
import { TECHS } from '../tech.js';
import { $, el, starIcon, slider } from './dom.js';

export const Settings = Base =>
  class extends Base {
    settings(on, tab) {
      if (on) {
        this.from = this.g.garage ? 'garage' : this.g.mode == 'menu' ? 'menu' : 'pause';
        this.sync();
      }
      this.waiting = null;
      this.show(on ? 'settings' : this.from || 'menu');
      // Only what is on the screen can be scrolled, so the page is turned after it is shown.
      if (on) this.tab(tab || this.at);
      if (!on) this.carText();
    }
    settingsOpen() {
      return !$('settings').hidden;
    }
    /** Every control of the settings, and what it changes. */
    buildSettings() {
      const g = this.g;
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
    }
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
      $('setFind').oninput = e => this.find(e.target.value);
      this.tab('mine');
    }
    page(id) {
      return id == 'mine' ? $('mine') : $('tab-' + id);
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
      $('setFind').value = '';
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
          if ($('setFind').value) {
            // Found by a word: it stays where it is.
          } else if (this.at == 'mine') {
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
    gather(on = true, found = null) {
      if (!this.pins) return;
      for (const { box, home } of Object.values(this.pins)) if (home.nextSibling !== box) home.after(box);
      const L = found || (on && this.g.set?.pins) || [];
      for (const k of L) $('setBox').append(this.pins[k].box);
      $('setEmpty').hidden = !on || !!found || L.length > 0;
      $('setUsual').hidden = !!found;
      $('setSay').textContent = !found
        ? 'The settings you use most. The star beside any setting puts it here or takes it out.'
        : L.length
          ? 'Found, from every page'
          : 'No setting goes by that word. Try “lag”, “sound” or “weather”.';
    }
    /** Settings from every page that answer to a word, shown where the player's own set is. */
    find(words) {
      const L = findSettings(words);
      if (!L) return this.tab(this.at);
      this.gather(true, L);
      for (const [k] of this.tabs) {
        this.page(k).hidden = k != 'mine';
        $('go-tab-' + k).setAttribute('aria-selected', false);
      }
    }
    pinText() {
      for (const [k, { b }] of Object.entries(this.pins || {})) {
        const on = !!this.g.set?.pins?.includes(k);
        b.setAttribute('aria-pressed', on);
        b.title = on ? 'Take out of My set' : 'Put into My set';
        b.setAttribute('aria-label', `${PINS[k]}: ${on ? 'take out of' : 'put into'} My set`);
      }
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
          small:
            ' That is the small graphics chip. If this computer has a stronger card, give the browser “High performance” in the system’s graphics settings.',
        }[m.weak] || '');
    }
    /** The same preset buttons in the settings, the showroom and the pause menu. */
    buildPresets() {
      for (const box of document.querySelectorAll('[data-presets]'))
        for (const [id, p] of Object.entries(PRESETS)) {
          const b = el('button', 0, p.name);
          b.dataset.preset = id;
          b.title = p.note;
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
      $('presetNote').textContent = PRESETS[now]?.note || 'Your own mix of the settings below';
    }
    buildSetup() {
      const g = this.g;
      this.sliders = {};
      for (const [k, s] of Object.entries(SETUP)) {
        const { l, i, o } = slider(s);
        Object.assign(i, { min: s.min, max: s.max, step: s.step });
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
        b.title = l.note;
        b.onclick = () => {
          this.waiting = null;
          this.g.set.keys = { ...l.keys };
          this.g.save();
          this.keyText();
        };
        $('layouts').append(b);
      }
    }
    keyText(note) {
      if (!this.keyBtns || !this.g.set) return;
      const keys = this.g.set.keys,
        lay = layoutOf(keys);
      for (const b of $('layouts').children) b.setAttribute('aria-pressed', b.dataset.layout == lay);
      $('layoutNote').textContent = LAYOUTS[lay]?.note || 'Your own keys';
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
        b.title = m.note;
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
        const { l, i, o } = slider(L);
        i.id = 'light-' + k;
        Object.assign(i, { min: 0, max: 1, step: 0.05 });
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
        const l = el('label', 'row'),
          c = el('span', 'ctl'),
          i = el('input');
        i.type = 'checkbox';
        i.id = 'fx-' + k;
        i.onchange = () => {
          g.technique(k, i.checked);
          g.save();
          this.lightText();
        };
        c.append(i);
        l.append(el('b', 0, TECHS[k].name), c);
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
    lightText() {
      const g = this.g,
        v = g.set?.light;
      if (!this.lights || !v) return;
      const mix = mixOf(v);
      for (const b of $('mixes').children) b.setAttribute('aria-pressed', b.dataset.mix == mix);
      $('mixLine').textContent = MIXES[mix]?.note || 'Your own mix of the sliders below';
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
    resetText() {
      for (const b of document.querySelectorAll('[data-reset]'))
        b.textContent = this.undo ? 'Undo that' : `Put ${PAGES[b.dataset.reset].name} back to the usual`;
    }
  };
