// The showroom: cars, paint, parts. A part of the interface, added to it in js/ui/ui.js.
import { clamp } from '../core.js';
import { GARAGE, PAINTS } from '../car.js';
import { toDo, isOpen } from '../deeds.js';
import { PARTS, money, owns, tuned, reached, fitted } from '../purse.js';
import { DRESS, lookOf } from '../dress.js';
import { presetSetup } from '../presets.js';
import { setupFor } from '../drive.js';
import { LOOKS } from '../car/showroom.js';
import { pressed } from '../touch.js';
import { $, el } from './dom.js';

export const Garage = Base =>
  class extends Base {
    /** The buttons of the showroom: cars, looks, paints. */
    buildShowroom() {
      const g = this.g;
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
    }
    /** the car being looked at: in the showroom, the one in the middle */
    get car() {
      return this.g.garage ? this.g.room.id : this.g.set.car;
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
      const S = tuned(presetSetup(setupFor(this.car, g.set.setups), g.set.preset), fitted(g.set.purse, this.car));
      b('b1', S.top / 80);
      b('b2', Math.sqrt(S.power / 250));
      b('b3', (S.grip - 0.6) / 0.7);
      b('b4', (S.brakes - 5) / 8);
      this.kitText();
      this.dressText();
      [...$('paints').children].forEach((x, i) => x.setAttribute('aria-pressed', i == g.set.paint && !g.set.dress?.[this.car]?.colour));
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
            this.carText();
          };
          box.append(b);
        }
      $('cCash').textContent = money(P.cash);
      for (const b of box.children) {
        const id = b.dataset.part,
          has = owns(P, car, id),
          on = has && P.cars[car][id];
        const early = !has && !reached(id, g.rank);
        b.disabled = shut;
        b.classList.toggle('early', early);
        b.setAttribute('aria-pressed', !!on);
        b.classList.toggle('dear', !has && !g.allOpen && P.cash < PARTS[id].price);
        b.lastChild.textContent = on ? 'On' : has ? 'Off' : early ? `Level ${PARTS[id].level}` : g.allOpen ? 'Free' : money(PARTS[id].price);
      }
    }
    /** Finish, wheels, windows and colours of the car in the middle. */
    dressText() {
      const g = this.g,
        car = this.car,
        shut = !isOpen(car, g.set.deeds, g.set.cars == 'all'),
        look = lookOf(g.set.dress, car),
        on = fitted(g.set.purse, car),
        box = $('dress');
      if (!box.children.length) {
        const row = el('label', 'tone', 'Your own colour'),
          c = el('input');
        c.type = 'color';
        c.id = 'cColour';
        c.oninput = () => {
          g.colour(this.car, c.value);
          this.dressText();
        };
        row.append(c);
        box.append(row);
        for (const [id, G] of Object.entries(DRESS)) {
          const r = el('div', 'chips');
          r.dataset.dress = id;
          r.setAttribute('role', 'group');
          r.setAttribute('aria-label', G.name);
          r.append(el('span', 0, G.name));
          for (const [key, q] of Object.entries(G.list)) {
            const b = el('button', 0, q.name);
            b.dataset.key = key;
            if (q.rgb) {
              const dot = el('i', 'dot');
              dot.style.background = `rgb(${q.rgb.map(v => Math.round(255 * v ** (1 / 2.2))).join()})`;
              b.prepend(dot);
            }
            b.onclick = () => {
              g.look_(this.car, id, key);
              this.dressText();
            };
            r.append(b);
          }
          box.append(r);
        }
      }
      if (document.activeElement !== $('cColour')) $('cColour').value = look.colour || '#8a7a58';
      $('cColour').disabled = shut;
      for (const r of box.querySelectorAll('[data-dress]')) {
        const G = DRESS[r.dataset.dress];
        r.hidden = !!G.needs && !on.includes(G.needs);
        for (const b of r.querySelectorAll('button')) {
          const q = G.list[b.dataset.key];
          b.disabled = shut;
          b.setAttribute('aria-pressed', look[r.dataset.dress] === b.dataset.key);
          b.classList.toggle('early', q.level > g.rank);
          b.title = q.level > g.rank ? `Level ${q.level}` : '';
        }
      }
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
      if (this.g.oldShown) return;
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
  };
