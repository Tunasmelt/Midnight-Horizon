// What the menu decides: which scene to show, and where a drive can start. No graphics here.

/** The places on the route line, in driving order. A place the player has fixed is the only stop. */
export const stops = (seq, fixed) => (fixed >= 0 ? [fixed] : [...seq]);

/** How far along the route a drive begins: just past the tunnel that leads into the chosen stop. */
export function startAt(stop, { count, len, tunnel, choose = true }) {
  const k = choose && Number.isInteger(stop) && stop >= 0 && stop < count ? stop : 0;
  return k * len + tunnel / 2 + 90;
}

const REST = 0.32;

/** Building a scene takes a moment, so it waits until the player has stopped on a choice. */
export class Rest {
  constructor() {
    this.shown = null;
    this.id = null;
    this.t = 0;
  }
  /** Call every frame with the present choice. Gives its id once, when its scene should be shown. */
  look(id, dt) {
    if (id !== this.id) {
      this.id = id;
      this.t = 0;
    }
    if (id === this.shown) return null;
    this.t += dt;
    if (this.t < REST) return null;
    this.shown = id;
    return id;
  }
}
