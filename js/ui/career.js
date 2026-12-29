// The page about the player: level, goals, what comes next, cars still to earn. A part of the interface, added to it in js/ui/ui.js.
import { GARAGE } from '../car.js';
import { EARNED, isOpen } from '../deeds.js';
import { GOALS, MAX, WORTH, ahead, levelOf } from '../level.js';
import { money } from '../purse.js';
import { $, el } from './dom.js';
const some = v => (v < 10 && v % 1 ? v.toFixed(1) : Math.floor(v).toLocaleString('en-US')),
  bar = (part, name) => {
    const t = el('div', 'bar'),
      i = el('i');
    t.setAttribute('role', 'progressbar');
    t.setAttribute('aria-label', name);
    t.setAttribute('aria-valuenow', Math.round(part * 100));
    i.style.width = `${Math.max(1.5, Math.min(1, part) * 100)}%`;
    t.append(i);
    return t;
  };
const PAYS = [
  ['win', 'Win an event Downtown'],
  ['job', 'Finish a job'],
  ['stage', 'Reach a stage in Sunset Run'],
  ['escape', 'Lose the police'],
  ['finish', 'Finish an event'],
  ['km', 'Drive a kilometre yourself'],
  ['wreck', 'Wreck a car'],
  ['pass', 'Pass a car cleanly'],
];

export const Career = Base =>
  class extends Base {
    buildCareer() {
      $('careerBtn').onclick = $('pLevel').onclick = () => this.career(true);
      $('crDone').onclick = () => this.career(false);
      this.told = [];
      this.levelText();
    }
    career(on) {
      if (on) {
        this.cameFrom = document.body.dataset.ui === 'menu' ? 'menu' : 'pause';
        this.careerText();
        this.show('career');
      } else this.show(this.cameFrom || 'menu');
    }
    /** The line on the menu and the pause page. */
    levelText() {
      const C = this.g.set?.career;
      if (!C) return;
      const L = levelOf(C.xp),
        near = [...C.goals].sort((a, b) => b.so / b.need - a.so / a.need)[0];
      $('careerBtn').replaceChildren(el('b', 0, `Level ${L.n}`), el('em', 0, near ? GOALS[near.id].say(near.need) : ''), bar(L.part, 'Way to the next level'));
      $('pLevel').textContent = `Level ${L.n} and goals`;
      if (!$('career').hidden) this.careerText();
    }
    careerText() {
      const S = this.g.set,
        C = S.career,
        L = levelOf(C.xp),
        next = ahead(L.n);
      $('crTop').replaceChildren(
        el('h2', 0, `Level ${L.n}`),
        bar(L.part, 'Way to the next level'),
        el('p', 0, L.n >= MAX ? 'As far as it goes' : `${some(L.into)} of ${some(L.need)} points. ${money(S.purse.cash)} to spend`),
        ...(next ? [el('p', 'soft', `Level ${next.n} opens ${next.what.join(', ')}`)] : []),
      );
      $('crGoals').replaceChildren(
        ...C.goals.map(g => {
          const li = el('li');
          li.append(el('b', 0, GOALS[g.id].say(g.need)), el('span', 0, `${some(g.so)} of ${some(g.need)}`), bar(g.so / g.need, GOALS[g.id].say(g.need)));
          return li;
        }),
      );
      $('crPays').replaceChildren(...PAYS.flatMap(([k, say]) => [el('dt', 0, say), el('dd', 0, `+${WORTH[k]}`)]));
      const all = S.cars === 'all',
        cars = Object.entries(EARNED).filter(([id]) => !isOpen(id, S.deeds, all));
      $('crCarsHead').hidden = !cars.length;
      $('crCars').replaceChildren(
        ...cars.map(([id, [what, need, say]]) => {
          const li = el('li'),
            so = Math.min(need, S.deeds[what] || 0);
          li.append(el('b', 0, GARAGE[id].name), el('span', 0, `${say}: ${some(so)}`), bar(so / need, GARAGE[id].name));
          return li;
        }),
      );
    }
    /** Good news waits its turn instead of pushing the last one away. */
    tell(title, sub = '') {
      this.told.push([title, sub]);
    }
    tellNext(dt) {
      if (!this.told?.length || document.body.dataset.ui !== 'game') return;
      this.quietFor = this.tw > 0 ? 0.35 : (this.quietFor ?? 0) - dt;
      if (this.quietFor > 0) return;
      const [t, sub] = this.told.shift();
      this.toast(t, 3.6, sub);
    }
  };
