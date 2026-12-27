// Writes the Content-Security-Policy into vercel.json: what the page may load and run. The two small scripts inside index.html are named by their print, so nothing else can run.
//   node scripts/make-rules.mjs     after changing a script inside index.html
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function rules(html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')) {
  const own = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
  return [
    "default-src 'self'", `script-src 'self' ${own.join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
    // The player's own music may come from any address, so sound and lists of songs may too. Nothing from there is ever run.
    "media-src 'self' blob: https:", "connect-src 'self' blob: https: wss:", 'frame-src https://www.youtube-nocookie.com', "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'",
  ].join('; ');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.join(root, 'vercel.json'), v = JSON.parse(fs.readFileSync(file, 'utf8')); v.headers[0].headers.find(h => h.key === 'Content-Security-Policy').value = rules(); fs.writeFileSync(file, `${JSON.stringify(v, null, 2)}\n`);
}
