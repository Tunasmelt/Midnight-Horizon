import { describe, it, expect } from 'vitest';
import { GRAPHICS, Governor, Pacer } from '../../js/quality.js';

const run = (gov, ms, seconds) => { for (let t = 0; t < seconds * 1000; t += ms) gov.frame(ms); };

describe('Governor', () => {
  it('goes straight to a level that fits a very slow machine', () => {
    const gov = new Governor({});
    run(gov, 120, 1.2);
    expect(gov.level.id).toBe('lowest');
  });
  it('is content with 30 a second when that is what was asked for', () => {
    const gov = new Governor({ target: 30 }), id = gov.level.id;
    run(gov, 33.3, 30);
    expect(gov.level.id).toBe(id);
  });
  it('waits longer after each step up that did not work out', () => {
    const gov = new Governor({}), power = GRAPHICS.balanced.cost / 16;
    let ups = 0, cost = gov.level.cost;
    for (let t = 0; t < 600000;) {
      const ms = Math.max(16.7, gov.level.cost / power);
      gov.frame(ms); t += ms;
      if (gov.level.cost > cost) ups++;
      cost = gov.level.cost;
    }
    expect(ups).toBeLessThanOrEqual(5);
  });
});

describe('Pacer', () => {
  it('keeps every refresh at 60 on a 60 Hz screen, even when they arrive a little early', () => {
    const pacer = new Pacer(60);
    let shown = 0;
    for (let i = 0; i < 600; i++) if (pacer.due(i * 1000 / 60 + (i % 3) - 1)) shown++;
    expect(shown).toBeGreaterThanOrEqual(598);
  });
});
