// Static server for the game, with its rooms. `npm start`, then open the printed address.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFiles } from '../server/files.mjs';
import { attach } from '../server/attach.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const served = /^(index\.html|sw\.js|style\.css|CREDITS\.md|manifest\.webmanifest|js\/|assets\/|vendor\/)/;

export function serve(port = 0) {
  const server = http.createServer((req, res) => {
    let name;
    try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html'; } catch { res.writeHead(400).end(); return; }
    if (name === 'files.json') { res.writeHead(200, { 'content-type': types['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(listFiles(root))); return; }
    const file = path.resolve(root, name);
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (!served.test(rel) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  attach(server); // rooms for friends
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}/` })); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve(Number(process.env.PORT) || 8080);
  console.log(`Midnight Express: ${url}`);
}
