import { describe, it, expect } from 'vitest';
import { defaultKeys, bindKey, actionFor, loadKeys, keyName } from '../../js/controls.js';
import { hudReading, distanceText } from '../../js/hud.js';

describe('controls', () => {
  it('drives with the arrow keys too, until one is given away', () => {
    expect(actionFor(defaultKeys(), 'ArrowUp')).toBe('go');
    expect(actionFor(bindKey(defaultKeys(), 'horn', 'ArrowUp'), 'ArrowUp')).toBe('horn');
  });
  it('gives back the same keys after saving, swaps included', () => {
    const keys = bindKey(bindKey(defaultKeys(), 'view', 'KeyH'), 'go', 'KeyS');
    expect(loadKeys(JSON.parse(JSON.stringify(keys)))).toEqual(keys);
  });
  it('names keys the way a keyboard does', () => { expect(['KeyA', 'Digit4', 'BracketLeft', 'F2'].map(keyName)).toEqual(['A', '4', '[', 'F2']); });
});

describe('HUD reading', () => {
  const d = { v: 0, gear: 1, rpm: 0.1, set: 0, unit: 'kmh' };
  it('shows reverse and neutral', () => { expect(hudReading({ ...d, v: -2 }).gear).toBe('R'); expect(hudReading(d).gear).toBe('N'); expect(hudReading({ ...d, thr: true }).gear).toBe('1'); });
  it('leaves out what does not apply', () => { expect(hudReading(d)).toMatchObject({ held: null, next: null, distance: null, station: null }); });
  it('switches to metres when close', () => { expect(distanceText(248, 'kmh')).toBe('250 m'); expect(distanceText(1840, 'kmh')).toBe('1.8 km'); });
});
