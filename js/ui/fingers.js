// Touch: arrows, pedals and the buttons along the top. A part of the interface, added to it in js/ui/ui.js.
import { DRIVE } from '../drive.js';
import { dragSteer } from '../controls.js';
import { layout, pressed } from '../touch.js';
import { $, el } from './dom.js';

export const Fingers = Base =>
  class extends Base {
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
        map: () => (g.mode == 'town' ? g.once.map() : g.autodrive()),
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
  };
