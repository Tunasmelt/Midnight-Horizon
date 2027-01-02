// The page of The Last Tape: the old cars, what each still needs, the story so far and the last drive. A part of the interface, added to it in js/ui/ui.js.
import { GARAGE } from '../car.js';
import { money } from '../purse.js';
import { OLD, RESTORE, isFound, nextStep, stemsOf } from '../tape.js';
import { mayDrive, toRead } from '../tale.js';
import { $, el } from './dom.js';
const big = s => s[0].toUpperCase() + s.slice(1);

export const Tapes = Base =>
  class extends Base {
    buildTapes() {
      const g = this.g;
      $('tapesBtn').onclick = $('pTapes').onclick = () => this.tapes(true);
      $('tpDone').onclick = () => this.tapes(false);
      $('tpHear').onclick = () => {
        g.listen(!g.listening);
        this.tapesText();
      };
      $('tpDrive').onclick = () => g.lastDrive();
    }
    /** Opens the page over the showroom, with a found car in it, or closes it. */
    async tapes(on) {
      const g = this.g;
      if (!on) {
        g.hideOld();
        this.show(this.tapesFrom || 'menu');
        this.sync();
        return;
      }
      const T = g.set.tapes,
        found = Object.keys(OLD).filter(id => isFound(T, id));
      this.tapesFrom = document.body.dataset.ui === 'menu' ? 'menu' : 'pause';
      this.oldCar = found.includes(this.oldCar) ? this.oldCar : found.find(id => nextStep(T, id)) || found[0];
      this.tapesText();
      // Who has found nothing yet reads what it is about.
      $('tpStory').open = !found.length;
      this.show('tapes');
      if (this.oldCar) await g.showOld(this.oldCar);
    }
    tapesText() {
      const S = this.g.set,
        T = S?.tapes;
      if (!T) return;
      const have = stemsOf(T),
        found = Object.keys(T.cars).length;
      $('tapesBtn').lastElementChild.textContent = found ? `${found} of 5` : '';
      $('tpSay').textContent = `${found} of 5 cars found. ${have.length} of 5 tapes play. ${money(S.purse.cash)} to spend`;
      const at = document.activeElement?.dataset.old;
      $('tpCars').replaceChildren(...Object.keys(OLD).map(id => (isFound(T, id) ? this.oldRow(id) : this.clueRow(id))));
      if (at) $('tpCars').querySelector(`[data-old="${at}"]`)?.focus();
      $('tpRead').replaceChildren(...toRead(T).flatMap(q => [el('h3', 0, q.title), el('p', 0, q.text)]));
      $('tpHear').disabled = !have.length;
      $('tpHear').textContent = this.g.listening ? 'Stop' : 'Listen';
      $('tpHear').setAttribute('aria-pressed', !!this.g.listening);
      $('tpDrive').disabled = !mayDrive(T);
      $('tpDrive').textContent = T.aired ? 'Drive it again' : mayDrive(T) ? 'The last drive' : 'Restore all five';
    }
    clueRow(id) {
      const li = el('li'),
        b = el('button', 0, 'Show on map');
      b.dataset.old = `clue ${id}`;
      b.setAttribute('aria-label', `Show on map: ${OLD[id].clue}`);
      b.onclick = () => this.g.lookFor(id);
      li.append(el('b', 0, 'Not found yet'), b, el('span', 0, OLD[id].clue));
      return li;
    }
    oldRow(id) {
      const g = this.g,
        n = g.set.tapes.cars[id],
        step = nextStep(g.set.tapes, id),
        li = el('li'),
        name = el('button', 'name', GARAGE[id].name);
      name.dataset.old = `name ${id}`;
      name.setAttribute('aria-pressed', this.oldCar === id);
      name.onclick = () => this.lookAt(id);
      li.append(name);
      if (step) {
        const b = el('button', 0, `${step.name}, ${money(step.price)}`);
        b.dataset.old = `step ${id}`;
        b.classList.toggle('dear', g.set.purse.cash < step.price);
        b.onclick = async () => {
          if (this.oldCar !== id) await this.lookAt(id);
          g.restoreOld(id);
          this.tapesText();
        };
        li.append(b);
      }
      li.append(el('span', 0, step ? `${big(OLD[id].stem)}. ${n} of ${RESTORE.length} done. ${step.say}` : `${big(OLD[id].stem)}. Restored, its tape plays`));
      return li;
    }
    async lookAt(id) {
      this.oldCar = id;
      this.tapesText();
      await this.g.showOld(id);
    }
  };
