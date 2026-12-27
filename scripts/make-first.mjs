// Makes the small first pictures in assets/first from the full ones, and the list of modules in index.html.
//   node scripts/make-first.mjs          both
//   node scripts/make-first.mjs modules  the list only
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Every module the page needs, in the order it is met. */
export function modules(from = 'js/main.js') {
  const seen = new Set, go = f => { if (seen.has(f)) return; seen.add(f); for (const [, q] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/(?:from|import)\s*['"]([^'"\n]+)['"]/g)) { if (q === 'three') go('vendor/three.module.min.js'); else if (q.startsWith('.')) go(path.posix.join(path.posix.dirname(f), q)); } };
  go(from); return [...seen];
}
export const block = () => `<!-- modules: node scripts/make-first.mjs modules -->\n${modules().map(f => `<link rel="modulepreload" href="${f}">`).join('\n')}\n<!-- end of modules -->`;
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const page = path.join(root, 'index.html'), html = fs.readFileSync(page, 'utf8'); fs.writeFileSync(page, html.replace(/<!-- modules:[\s\S]*?<!-- end of modules -->/, block));
  if (process.argv[2] !== 'modules') {
    const { default: puppeteer } = await import('puppeteer-core'), where = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }, browser = await puppeteer.launch({ ...where, headless: true, args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox'] : [] }), tab = await browser.newPage();
    fs.mkdirSync(path.join(root, 'assets/first'), { recursive: true });
    for (const f of fs.readdirSync(path.join(root, 'assets')).filter(f => /^(sky_|ground_|road_|fac_|trees|conc_n).*\.webp$/.test(f))) {
      const small = await tab.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width / 4; c.height = im.height / 4; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .72).split(',')[1]; }, `data:image/webp;base64,${fs.readFileSync(path.join(root, 'assets', f)).toString('base64')}`);
      fs.writeFileSync(path.join(root, 'assets/first', f), Buffer.from(small, 'base64'));
    }
    await browser.close();
  }
}
