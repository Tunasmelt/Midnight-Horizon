// Makes the lighter versions of the traffic cars that are drawn further away: assets/lod.json, and assets/lod-more.json for the cars that load later.
// Each version reuses the car's own points and only lists fewer triangles, so it adds little to the download.
// Run again after changing a traffic model: node scripts/make-lods.mjs
import fs from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { LATER } from '../js/quality.js';
import { SHAPES } from '../js/classics.js';

const after = id => LATER.includes(id) || SHAPES.includes(id);

const dir = new URL('../assets/', import.meta.url);
const SHARE = { middle: 0.3, far: 0.09 };

function readModel(file) {
  const b = fs.readFileSync(new URL(file, dir)), n = b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const read = i => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const [Kind, bytes, scale] = { 5126: ['readFloatLE', 4, 1], 5125: ['readUInt32LE', 4, 1], 5123: ['readUInt16LE', 2, a.normalized ? 65535 : 1], 5122: ['readInt16LE', 2, a.normalized ? 32767 : 1], 5121: ['readUInt8', 1, a.normalized ? 255 : 1], 5120: ['readInt8', 1, a.normalized ? 127 : 1] }[a.componentType];
    const from = (v.byteOffset || 0) + (a.byteOffset || 0), step = v.byteStride || size * bytes, out = new Float64Array(a.count * size);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) out[k * size + c] = bin[Kind](from + k * step + c * bytes) / scale;
    return { out, size, count: a.count };
  };
  return doc.meshes.flatMap(m => m.primitives).map(p => ({ glass: doc.materials[p.material]?.name === 'glass', index: Uint32Array.from(read(p.indices).out), at: read(p.attributes.POSITION), normal: read(p.attributes.NORMAL), uv: read(p.attributes.TEXCOORD_0), parts: read(p.attributes.COLOR_0) }));
}

await MeshoptSimplifier.ready;
const later = {};
for (const [out, want] of [['lod-more.json', after], ['lod.json', id => !after(id)]]) {
const table = {}, lists = [];
let at = 0;
for (const file of fs.readdirSync(dir).filter(f => /^t_\w+\.glb$/.test(f) && want(f.slice(0, -4))).sort()) {
  const model = readModel(file), body = model.find(p => !p.glass), glass = model.filter(p => p.glass).reduce((n, p) => n + p.index.length / 3, 0);
  const points = Float32Array.from(body.at.out), n = body.at.count;
  // Paint, lamps and picture position matter too, or a door ends up painted like a tyre.
  const extra = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) extra[i * 9 + c] = body.normal.out[i * 3 + c];
    for (let c = 0; c < 2; c++) extra[i * 9 + 3 + c] = body.uv.out[i * 2 + c];
    for (let c = 0; c < 4; c++) extra[i * 9 + 5 + c] = body.parts.out[i * body.parts.size + c] || 0;
  }
  const row = { full: body.index.length / 3 + glass };
  for (const [name, share] of Object.entries(SHARE)) {
    const want = Math.floor(Math.min(9000, body.index.length / 3) * share) * 3;
    let [list] = MeshoptSimplifier.simplifyWithAttributes(body.index, points, 3, extra, 9, [0.4, 0.4, 0.4, 0.6, 0.6, 0.8, 1, 1, 1], null, want, 1, ['Permissive', 'Prune']);
    let how = 'shape';
    if (list.length > want * 1.15) { [list] = MeshoptSimplifier.simplifySloppy(body.index, points, 3, null, want, 1); how = 'sloppy'; }
    row[name] = list.length / 3 + glass;
    row[`${name}At`] = [at, list.length];
    at += list.length;
    lists.push(list);
    console.log(file, name, row[name], how);
  }
  table[file.slice(0, -4)] = row;
}
// The first list also counts the later cars, so one file tells how light every car gets.
if (out === 'lod.json') Object.assign(table, later); else for (const [id, { full, middle, far }] of Object.entries(table)) later[id] = { full, middle, far };
const all = new Uint16Array(at);
let k = 0;
for (const list of lists) for (const i of list) { if (i > 65535) throw new Error('too many points for a 16-bit list'); all[k++] = i; }
// Kept as text inside the table: some hosts won't serve a .bin file.
table.lists = Buffer.from(all.buffer).toString('base64');
fs.writeFileSync(new URL(out, dir), `${JSON.stringify(table, null, 1)}\n`);
console.log(`${out}: triangle lists ${(table.lists.length / 1024).toFixed(0)} KB`);
}
