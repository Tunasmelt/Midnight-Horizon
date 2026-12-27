// Lists every file of the game with a print of its contents, for sw.js. Vercel runs this before each release; `npm start` asks for it live.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const TOP = ['index.html', 'style.css', 'manifest.webmanifest', 'CREDITS.md'], DIRS = ['js', 'assets', 'vendor'], known = new Map();
const print = data => crypto.createHash('sha256').update(data).digest('hex').slice(0, 16);
export function listFiles(root) {
  const files = {};
  const add = name => { const full = path.join(root, name), s = fs.statSync(full), key = `${full} ${s.mtimeMs} ${s.size}`; if (!known.has(key)) known.set(key, print(fs.readFileSync(full))); files[name] = known.get(key); };
  const walk = dir => { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const name = `${dir}/${e.name}`; if (e.isDirectory()) walk(name); else if (e.isFile()) add(name); } };
  for (const f of TOP) if (fs.existsSync(path.join(root, f))) add(f); for (const d of DIRS) walk(d);
  // The page's own rules travel with the list, because sw.js hands out the page without asking the server.
  const page = {}; try { for (const h of JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers) if (h.source === '/(.*)') for (const { key, value } of h.headers) page[key.toLowerCase()] = value; } catch { /* no rules to pass on */ }
  return { version: print(JSON.stringify([files, page])), files, page };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), list = listFiles(root); fs.writeFileSync(path.join(root, 'files.json'), JSON.stringify(list)); console.log(`${Object.keys(list.files).length} files, version ${list.version}`);
}
