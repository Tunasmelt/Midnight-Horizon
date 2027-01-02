// Moving through the menus without a mouse. A part of the interface, added to it in js/ui/ui.js.
import { clamp } from '../core.js';
import { $ } from './dom.js';

export const Focus = Base =>
  class extends Base {
    panel() {
      return ['settings', 'garage', 'career', 'tapes', 'atlas', 'pause', 'finish', 'party', 'menu'].map($).find(p => !p.hidden);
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
      if (!$('career').hidden) {
        this.career(false);
        return;
      }
      if (!$('tapes').hidden) {
        this.tapes(false);
        return;
      }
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
  };
