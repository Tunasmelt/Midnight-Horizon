// FEAT-006. The parts of the interface that need no browser.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ACTIONS, defaultKeys, bindKey, loadKeys, actionFor, shapeStick } from '../../js/controls.js';
import { hudReading } from '../../js/hud.js';

const drive = { v: 27.78, gear: 4, rpm: 0.5, set: 27.78, unit: 'kmh', station: 'Lowlight', nextPlace: 'Red Mesa', nextDistance: 1840 };

describe('REQ-019 controls', () => {
  it('REQ-019.a uses the new key and forgets the old one', () => {
    const old = defaultKeys().view, keys = bindKey(defaultKeys(), 'view', 'KeyG');
    expect(old).toBeTruthy();
    expect(actionFor(keys, 'KeyG')).toBe('view');
    expect(actionFor(keys, old)).not.toBe('view');
  });
  it('REQ-019.b swaps when the key is taken', () => {
    const before = defaultKeys(), keys = bindKey(before, 'view', before.horn);
    expect(before.horn).toBeTruthy();
    expect(keys.view).toBe(before.horn);
    expect(keys.horn).toBe(before.view);
    expect(new Set(Object.values(keys)).size).toBe(Object.keys(ACTIONS).length);
    expect(Object.values(keys).every(Boolean)).toBe(true);
  });
  it('REQ-019.c resets every key', () => {
    const keys = bindKey(bindKey(defaultKeys(), 'view', 'KeyG'), 'horn', 'KeyJ');
    expect(keys.view).toBe('KeyG');
    expect(defaultKeys().view).not.toBe('KeyG');
    for (const a of Object.keys(ACTIONS)) expect(actionFor(defaultKeys(), defaultKeys()[a])).toBe(a);
  });
  it('REQ-019.d shapes the stick without a jump', () => {
    for (const curve of [1, 1.6, 2.5]) for (const dead of [0, 0.12, 0.3]) {
      expect(shapeStick(dead * 0.99, dead, curve)).toBe(0);
      expect(shapeStick(1, dead, curve)).toBe(1);
      expect(shapeStick(-1, dead, curve)).toBe(-1);
      let last = 0;
      for (let x = 0; x <= 1.0001; x += 0.01) { const y = shapeStick(Math.min(1, x), dead, curve); expect(y).toBeGreaterThanOrEqual(last); expect(y - last).toBeLessThan(0.05); last = y; }
    }
  });
});

describe('REQ-020 HUD', () => {
  it('REQ-020.a gives everything a driver needs', () => {
    expect(hudReading(drive, 'full')).toMatchObject({ speed: 100, unit: 'km/h', gear: '4', rpm: 0.5, held: 100, station: 'Lowlight', next: 'Red Mesa', distance: '1.8 km' });
    expect(hudReading({ ...drive, unit: 'mph' }, 'full')).toMatchObject({ speed: 62, unit: 'mph', held: 62, distance: '1.1 mi' });
  });
  it('REQ-020.b shows only the speed when minimal, and nothing when off', () => {
    expect(hudReading(drive, 'minimal')).toEqual({ speed: 100, unit: 'km/h' });
    expect(hudReading(drive, 'off')).toBeNull();
  });
});

describe('REQ-022 logo', () => {
  it('REQ-022.a is a self-contained vector file with a title', () => {
    const file = new URL('../../assets/logo.svg', import.meta.url);
    expect(fs.existsSync(file)).toBe(true);
    const svg = fs.readFileSync(file, 'utf8');
    expect(svg).toMatch(/<title>[^<]*Midnight Express[^<]*<\/title>/);
    expect(svg).toMatch(/<path/);
    expect(svg).not.toMatch(/<text|font-family|<image|@import|(href|url\()\s*=?\s*["']?(https?:|data:)/);
  });
});

describe('edge cases', () => {
  it('EC-1 loads what it can from damaged controls', () => {
    const keys = loadKeys({ view: 'KeyG', nonsense: 'KeyZ', horn: 7 });
    expect(keys).toEqual({ ...defaultKeys(), view: 'KeyG' });
    for (const bad of [null, 'x', 3, []]) expect(loadKeys(bad)).toEqual(defaultKeys());
    expect(Object.keys(keys).length).toBeGreaterThan(10);
  });
  it('EC-2 keeps Escape for pausing', () => {
    expect(bindKey(defaultKeys(), 'view', 'Escape')).toEqual(defaultKeys());
    expect(defaultKeys().view).toBeTruthy();
    expect(actionFor(bindKey(defaultKeys(), 'view', 'Escape'), 'Escape')).toBe('pause');
  });
});
