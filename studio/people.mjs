// Makes public/game/people.bin, all the clothes and faces for the game: node studio/people.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { weld, simplify } from './mesh.mjs'; import { plainMats } from './mats.mjs'; import { PIECES, Tailor, weightsOf } from './wardrobe.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; return [Math.round(x * 127), Math.round(y * 127)]; };
/** 28 bytes for a corner: where, what, whose colour, which way, colour, and up to four bones. */
function piece(name) {
  const [rule, make, error] = PIECES[name], g = new Tailor({ error }); make(g); const m = simplify(weld(g.done(), 5e-5), { error, tint: 0.003, crease: 0.035 }), n = m.M.length; if (!n) throw new Error(`${name} is empty`); if (n > 65535) throw new Error(`${name} is too big`);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.P[v * 3 + k]); hi[k] = Math.max(hi[k], m.P[v * 3 + k]); }
  const b = new ArrayBuffer(n * 28), d = new DataView(b);
  for (let v = 0; v < n; v++) { const o = v * 28, p = [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]]; for (let k = 0; k < 3; k++) d.setUint16(o + k * 2, Math.round((p[k] - lo[k]) / (hi[k] - lo[k] || 1) * 65535), true); d.setUint8(o + 6, m.M[v] & 255); d.setUint8(o + 7, m.M[v] >> 8); const [x, y] = oct(m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]); d.setInt8(o + 8, x); d.setInt8(o + 9, y); d.setUint32(o + 12, m.C[v], true);
    const w = weightsOf(rule, p); let rest = 255; w.forEach(([bone, much], i) => { const q = i === w.length - 1 ? rest : Math.min(rest, Math.round(much * 255)); rest -= q; d.setUint8(o + 16 + i, bone); d.setUint8(o + 20 + i, q); }); }
  return { name, v: new Uint8Array(b), i: Uint16Array.from(m.I), n, lo: lo.map((x) => +x.toFixed(5)), hi: hi.map((x) => +x.toFixed(5)) };
}
if (!isMainThread) parentPort.on('message', (name) => { try { parentPort.postMessage(piece(name)); } catch (e) { parentPort.postMessage({ name, error: e.stack }); } });
else {
  const names = Object.keys(PIECES), todo = [...names], done = new Map(), start = Date.now();
  await new Promise((ok, no) => { for (let w = 0; w < Math.min(10, os.availableParallelism()); w++) {
    const worker = new Worker(new URL(import.meta.url)), next = () => { const name = todo.shift(); if (name) worker.postMessage(name); else worker.terminate(); };
    worker.on('message', (p) => { if (p.error) no(new Error(`${p.name}: ${p.error}`)); done.set(p.name, p); if (done.size === names.length) ok(); next(); }); worker.on('error', no); next();
  } });
  const head = { mats: plainMats().map((m) => ({ ...m, tex: -1 })), meshes: {} }, parts = []; let size = 0; const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = size; parts.push(b); size += b.length; const rest = (4 - (size % 4)) % 4; if (rest) { parts.push(Buffer.alloc(rest)); size += rest; } return at; };
  for (const name of names) { const p = done.get(name); head.meshes[name] = { v: put(p.v), n: p.n, i: put(p.i), c: p.i.length, lo: p.lo, hi: p.hi }; }
  const json = Buffer.from(JSON.stringify(head)), first = Buffer.alloc(8 + json.length + (8 - (json.length % 8)) % 8, 32); first.writeUInt32LE(0x4b4c424e, 0); first.writeUInt32LE(first.length - 8, 4); json.copy(first, 8); fs.writeFileSync(path.join(here, '../public/game/people.bin'), Buffer.concat([first, ...parts]));
  console.log(names.map((n) => `${n} ${head.meshes[n].c / 3}`).join(', ')); console.log('people.bin', ((first.length + size) / 1048576).toFixed(2), 'MB', ((Date.now() - start) / 1000).toFixed(1), 's');
}
