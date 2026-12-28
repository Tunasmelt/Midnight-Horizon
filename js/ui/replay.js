// Replay, photos and the result of the lag test. A part of the interface, added to it in js/ui/ui.js.
import { GRAPHICS } from '../quality.js';
import { STYLES } from '../post.js';
import { pressed } from '../touch.js';
import { $, el } from './dom.js';

export const Replay = Base =>
  class extends Base {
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
  };
