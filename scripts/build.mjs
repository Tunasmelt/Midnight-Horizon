// Makes the folder for the public: the page and everything it loads, and nothing of the workshop. Any static host can serve it; rooms need this project's own server.
//   npm run build            into dist/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFiles } from '../server/files.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function build(out = path.join(root, 'dist')) {
  out = path.resolve(out);
  // Only ever empties a folder that an earlier build made.
  if (fs.existsSync(out) && fs.readdirSync(out).length) { if (!fs.existsSync(path.join(out, 'files.json'))) throw new Error(`${out} is not empty and was not made by this command`); fs.rmSync(out, { recursive: true }); }
  const list = listFiles(root);
  for (const f of [...Object.keys(list.files), 'sw.js']) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(out, f)); }
  fs.writeFileSync(path.join(out, 'files.json'), JSON.stringify(list)); return Object.keys(list.files).length + 2;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(`${build(process.argv[2] || undefined)} files in ${process.argv[2] || 'dist'}`);
