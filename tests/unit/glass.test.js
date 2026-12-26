import { describe, it, expect } from 'vitest';
import { Glass, MARKS } from '../../js/glass.js';

describe('the wiped part of the windscreen', () => {
  it('is never dirtier than the rest, wipers or not, through every change of place', () => {
    const g = new Glass(); g.go('mesa', 'clear'); g.snap();
    for (const [place, weather, rain] of [['harbour', 'damp', 0], ['coast', 'rain', 0.8], ['forest', 'mist', 0], ['alpine', 'blizzard', 0], ['mesa', 'dust', 0]]) {
      g.go(place, weather);
      for (let i = 0; i < 60 * 30; i++) { g.step(1 / 60, { rain }); for (const k of MARKS) expect(g.swept[k]).toBeLessThanOrEqual(g.all[k] + 1e-9); }
    }
  });
});
