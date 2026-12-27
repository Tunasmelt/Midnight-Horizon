import { describe, expect, it } from 'vitest';
import { read, readList } from '../../js/music.js';

describe('names of tracks behind a link', () => {
  it('keeps a name with a broken code in it instead of failing', () => {
    expect(read('https://radio.example/100%.mp3')).toMatchObject({ kind: 'stream', title: '100%' });
    expect(readList('https://radio.example/50%off.mp3')).toEqual([{ url: 'https://radio.example/50%off.mp3', title: '50%off' }]);
  });
  it('falls back to the address of the station', () => { expect(read('https://radio.example/').title).toBe('radio.example'); });
});
