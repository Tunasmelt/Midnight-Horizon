// FEAT-074. Auto drive: only where nothing is to be won, and it earns nothing.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as M from '../../js/modes.js';
const page = fs.readFileSync('index.html', 'utf8');
describe('REQ-224 the car can drive itself', () => {
  it('REQ-224.a in Journey and Drift Off, not in Sunset Run and not in Downtown', () => { expect(Object.keys(M.MODES).filter(k => M.mayAuto(k))).toEqual(['journey', 'trance']); });
  it('REQ-224.b never with friends', () => { for (const k in M.MODES) expect(M.mayAuto(k, true)).toBe(false); });
  it('REQ-224.c it can be switched on from the pause page and shows while it is on', () => { for (const id of ['pAuto', 'autoOn']) expect(page).toContain(`id="${id}"`); });
});
it('EC-1 an unknown mode has none', () => { for (const k of ['menu', '', undefined]) expect(M.mayAuto(k)).toBe(false); });
