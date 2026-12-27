// FEAT-036. What the player reads when the game cannot start.
import { describe, it, expect } from 'vitest';
import { whyStopped } from '../../js/stopped.js';

const RAW = /error|webgl|context|undefined|null|\[object|exception/i;
describe('REQ-116 plain words', () => {
  it('REQ-116.a no 3D', () => { for (const e of [new Error('Error creating WebGL context.'), new Error('THREE.WebGLRenderer: A WebGL context could not be created. Reason: disabled'), 'WebGL2 not supported']) { const t = whyStopped(e); expect(t).toMatch(/3D/); expect(t).toMatch(/hardware acceleration|graphics acceleration/i); expect(t).toMatch(/Chrome|Edge|Firefox/); expect(t).not.toMatch(RAW); } });
  it('REQ-116.b a file that did not arrive', () => { for (const e of [new Error('Could not load ground_d.webp'), new TypeError('Failed to fetch'), new TypeError('NetworkError when attempting to fetch resource.'), new Error('Load failed')]) { const t = whyStopped(e); expect(t).toMatch(/connection/i); expect(t).toMatch(/try again/i); expect(t).not.toMatch(RAW); } });
});
it('EC-1 an error without words', () => { for (const e of [undefined, null, {}, new Error(''), '']) { const t = whyStopped(e); expect(t.length).toBeGreaterThan(20); expect(t).toMatch(/\.$/); expect(t).not.toMatch(RAW); } });
