// FEAT-035. Doing a thing twice does it once.
import { expect, it, vi } from 'vitest';
import { Party } from '../../js/net/party.js';
import { cleanDeeds, richer } from '../../js/deeds.js';

it('REQ-115.a start is pressed twice', () => { const clock = vi.spyOn(performance, 'now').mockReturnValue(5000); try { const start = vi.fn(), p = Object.assign(Object.create(Party.prototype), { room: { host: true, start } }); p.start('blitz', 0); clock.mockReturnValue(5150); p.start('blitz', 0); expect(start).toHaveBeenCalledTimes(1); clock.mockReturnValue(9000); p.start('blitz', 1); expect(start).toHaveBeenCalledTimes(2); } finally { clock.mockRestore(); } });
it('REQ-115.b two tabs', () => { const a = cleanDeeds({ km: 12, smash: 3 }), saved = { km: 5, smash: 40, win: 1 }; richer(a, saved); expect(a).toMatchObject({ km: 12, smash: 40, win: 1 }); const once = JSON.stringify(a); richer(a, saved); richer(a, JSON.parse(once)); expect(JSON.stringify(a)).toBe(once); });
it('EC-1 damaged numbers', () => { const a = cleanDeeds({ km: 12 }); for (const bad of [null, 7, 'x', { km: 'much', smash: -4, win: Infinity }]) richer(a, bad); expect(a).toEqual(cleanDeeds({ km: 12 })); });
