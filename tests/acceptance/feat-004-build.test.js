// FEAT-004. The folder for the public: everything the game needs, and nothing else.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from '../../scripts/build.mjs';

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mx-')), 'dist'), files = () => fs.existsSync(out) ? fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(out, path.join(e.parentPath, e.name)).split(path.sep).join('/')).sort() : [], read = f => fs.readFileSync(path.join(out, f), 'utf8');
beforeAll(async () => { await build(out); }, 60000);

describe('REQ-012 the folder', () => {
  it('REQ-012.a holds everything the game loads', () => {
    const have = new Set(files()); for (const f of ['index.html', 'style.css', 'sw.js', 'files.json', 'manifest.webmanifest', 'js/main.js', 'vendor/three.module.min.js']) expect(have.has(f), f).toBe(true);
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`])); for (const d of ['js', 'assets', 'vendor']) for (const f of walk(d)) expect(have.has(f), f).toBe(true);
    for (const f of Object.keys(JSON.parse(read('files.json')).files)) expect(have.has(f), f).toBe(true);
  });
  it('REQ-012.b holds nothing of the workshop', () => { const list = files(); expect(list.length).toBeGreaterThan(100); for (const f of list) expect(f).not.toMatch(/^(docs|tests|scripts|server|api|node_modules|\.)|package|\.mjs$|\.test\.|vercel\.json/); });
  it('REQ-012.c asks no other site for anything', () => {
    const page = read('index.html').replace(/<a\b[^>]*>/g, ''); for (const [, u] of page.matchAll(/\b(?:src|href|action|srcset)="([^"]*)"/g)) expect(u).not.toMatch(/^(https?:)?\/\//); for (const [, u] of read('style.css').matchAll(/(?:url\(|@import)\s*['"]?([^'")]+)/g)) expect(u).not.toMatch(/^(https?:)?\/\//);
  });
});
it('REQ-013.a the credits come along, and the page links to them', () => { expect(read('CREDITS.md').length).toBeGreaterThan(500); expect(read('index.html')).toMatch(/<a\b[^>]*href="CREDITS\.md"/); });
it('EC-1 twice is once', async () => { const print = () => files().map(f => `${f} ${fs.statSync(path.join(out, f)).size}`), first = print(); expect(first.length).toBeGreaterThan(100); fs.writeFileSync(path.join(out, 'js/old.js'), 'left over'); await build(out); expect(print()).toEqual(first); }, 60000);
