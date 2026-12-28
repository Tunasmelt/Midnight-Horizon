// Downtown: its choices, its big map, its HUD and results. A part of the interface, added to it in js/ui/ui.js.
import { distanceText } from '../hud.js';
import { pressed } from '../touch.js';
import { CHOICES } from '../city/race.js';
import { $, el } from './dom.js';

export const City = Base =>
  class extends Base {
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
  };
