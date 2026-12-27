// Makes public/game/world.bin, the rooms that you can walk in and what you can ride: node studio/world.mjs
// First it builds the places, then a hidden window works out the light on the graphics card, then all of it is
// packed as small as possible. With "quick" there is less light to count, "pack" only does the last step.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { LightGeo } from './lightgeo.mjs'; import { weld, simplify } from './mesh.mjs'; import { sortBoxes } from './bvh.mjs'; import { plainMats, packMats, TEX } from './mats.mjs'; import { house, den, PROPS } from './places.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), work = path.join(here, 'work/world'), out = path.join(here, '../public/game'); fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(out, { recursive: true });
const PLACES = { house, den }, MATS = plainMats(), PICTURES = ['poster', 'poster2', 'painting', 'photo', 'record', 'rug', 'city', 'sign'], GLOW = { shade: 1, tv: 2, city: 3, sign: 3 }, WALL = '#cfcac0', bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const lum = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722, SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], quick = process.argv.includes('quick'), build = !process.argv.includes('pack');
const probesOf = ({ probes: { from, step, count } }) => { const list = []; for (let z = 0; z < count[2]; z++) for (let y = 0; y < count[1]; y++) for (let x = 0; x < count[0]; x++) list.push([from[0] + x * step[0], from[1] + y * step[1], from[2] + z * step[2]]); return list; };

const meshes = {};
for (const [name, place] of Object.entries(PLACES)) {
  const dir = path.join(work, name), save = (n, a) => fs.writeFileSync(path.join(dir, n), bytes(a)); fs.mkdirSync(dir, { recursive: true }); const g = new LightGeo(); place.seen(g); const mesh = meshes[name] = weld(g.done()); if (!build) continue;
  place.closed(g); const r = sortBoxes(g.done()), L = place.lights(), { BIG } = place, lf = new Float32Array(L.length * 20), lu = new Uint32Array(lf.buffer); save('tri.bin', r.A); save('sha.bin', r.S); save('bvh.bin', r.nodes); save('mat.bin', packMats({ corner: WALL }));
  const pow = L.map((l, i) => { const v = (l.e[0] * 0.3 + l.e[1] * 0.6 + l.e[2] * 0.1) * l.area + 0.02; return i < BIG ? v ** 0.5 : v; }), sums = [pow.slice(0, BIG).reduce((a, b) => a + b), pow.slice(BIG).reduce((a, b) => a + b, 0)]; let cdf = 0;
  L.forEach((l, i) => { const q = i * 20, sum = sums[i < BIG ? 0 : 1]; if (i === BIG) cdf = 0; cdf += pow[i] / sum; lf.set(l.p, q); lu[q + 3] = l.kind; lf.set(l.u ?? [0, 0, 0], q + 4); lf[q + 7] = i === L.length - 1 || i === BIG - 1 ? 1.1 : cdf; lf.set(l.v ?? [0, 0, 0], q + 8); lf[q + 11] = pow[i] / sum; lf.set(l.e, q + 12); lf[q + 15] = l.area; lf.set(l.n ?? [0, 0, 0], q + 16); lf[q + 19] = l.r ?? 0; }); save('light.bin', lf);
  // Every corner of the mesh, then the points in the air, looking six ways
  const n = mesh.M.length, air = probesOf(place), pts = new Float32Array((n + air.length * 6) * 8);
  for (let i = 0; i < n; i++) { pts.set(mesh.P.subarray(i * 3, i * 3 + 3), i * 8); pts.set(mesh.N.subarray(i * 3, i * 3 + 3), i * 8 + 4); pts[i * 8 + 7] = MATS[mesh.M[i]].kind === 8 ? 1 : 0; }
  air.forEach((p, i) => SIDES.forEach((s, k) => { const o = (n + i * 6 + k) * 8; pts.set(p, o); pts.set(s, o + 4); })); save('points.bin', pts); console.log(name, g.n, 'triangles', n, 'corners', air.length, 'places in the air');
}
if (build) {
  fs.writeFileSync(path.join(work, 'bake.json'), JSON.stringify({ spp: quick ? 256 : 4096, tex: TEX, pictures: PICTURES, places: Object.entries(PLACES).map(([name, p]) => ({ name, big: p.BIG, groups: p.lights().map((l) => l.group), glow: MATS.map((m) => GLOW[m.name] ?? 0) })) }));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; await new Promise((ok, no) => spawn(createRequire(import.meta.url)('electron'), [path.join(here, 'bake.cjs')], { env, stdio: 'inherit' }).on('close', (c) => (c ? no(new Error(`the light stopped with ${c}`)) : ok())));
}

// ---------- packing
const parts = [], SCREENS = { tv: 100, arcade: 101 }, head = { mats: MATS.map((m) => ({ ...m, tex: SCREENS[m.name] ?? (m.tex === null ? -1 : PICTURES.indexOf(m.tex)) })), pictures: PICTURES.length, meshes: {}, air: {}, lamps: {} }; let size = 0;
const put = (a) => { const b = bytes(a), at = size; parts.push(b); size += b.length; const rest = (4 - (size % 4)) % 4; if (rest) { parts.push(Buffer.alloc(rest)); size += rest; } return at; };
const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; return [Math.round(x * 127), Math.round(y * 127)]; };
const MOST = 16, squeeze = (v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v) / MOST)) * 65535);
/** 28 bytes for a corner: where, what, which lamp it belongs to, which way, colour, light. */
function pack(name, m, keep, light, lampOf) {
  const at = new Int32Array(m.M.length).fill(-1), order = [], I = []; for (let t = 0; t < m.I.length; t += 3) { if (!keep(m, t)) continue; for (let k = 0; k < 3; k++) { const v = m.I[t + k]; if (at[v] < 0) { at[v] = order.length; order.push(v); } I.push(at[v]); } } if (!I.length) return;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of order) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.P[v * 3 + k]); hi[k] = Math.max(hi[k], m.P[v * 3 + k]); }
  const b = new ArrayBuffer(order.length * 28), d = new DataView(b);
  order.forEach((v, i) => { const o = i * 28; for (let k = 0; k < 3; k++) d.setUint16(o + k * 2, Math.round((m.P[v * 3 + k] - lo[k]) / (hi[k] - lo[k] || 1) * 65535), true); d.setUint8(o + 6, m.M[v]); d.setUint8(o + 7, lampOf?.(m, v) ?? 0); const [x, y] = oct(m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]); d.setInt8(o + 8, x); d.setInt8(o + 9, y); d.setUint32(o + 12, m.C[v], true); if (light) for (let k = 0; k < 6; k++) d.setUint16(o + 16 + k * 2, squeeze(light[v * 6 + k]), true); });
  const index = order.length > 65535 ? Uint32Array.from(I) : Uint16Array.from(I); head.meshes[name] = { v: put(new Uint8Array(b)), n: order.length, i: put(index), c: I.length, lo: lo.map((x) => +x.toFixed(4)), hi: hi.map((x) => +x.toFixed(4)) }; console.log(name, I.length / 3, 'triangles', order.length, 'corners');
}
for (const [name, place] of Object.entries(PLACES)) {
  const m = meshes[name], n = m.M.length, raw = fs.readFileSync(path.join(work, name, 'lit.bin')), lit = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), total = lit.length / 16, light = new Float32Array(total * 6), bad = new Uint8Array(total), hidden = new Uint8Array(n), tint = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < total; i++) { const c = lit[i * 16 + 3]; for (let k = 0; k < 3; k++) light[i * 6 + k] = lit[i * 16 + k] / c; for (let s = 1; s < 4; s++) { const o = i * 16 + s * 4; light[i * 6 + 2 + s] = lum(lit[o], lit[o + 1], lit[o + 2]) / c; if (lit[i * 16 + 7] < c * 0.1) for (let k = 0; k < 3; k++) tint[s - 1][k] += Math.min(3, lit[o + k] / c); } if (lit[i * 16 + 7] > c * 0.24) bad[i] = 1; if (i < n && lit[i * 16 + 7] > c * 0.97) hidden[i] = 1; }
  // Corners that are inside of something get the light of their neighbours, or there would be dark stains around them
  const near = Array.from({ length: n }, () => []); for (let t = 0; t < m.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.I[t + k], b = m.I[t + (k + 1) % 3]; near[a].push(b); near[b].push(a); }
  const fill = (count, near, base = 0) => { let left = 0; for (let round = 0; round < 60; round++) { const fixed = []; left = 0; for (let i = 0; i < count; i++) if (bad[base + i]) { const sum = [0, 0, 0, 0, 0, 0]; let c = 0; for (const j of near(i)) if (!bad[base + j]) { for (let k = 0; k < 6; k++) sum[k] += light[(base + j) * 6 + k]; c++; } if (c) fixed.push([base + i, sum.map((v) => v / c)]); else left++; } if (!fixed.length) break; for (const [i, v] of fixed) { light.set(v, i * 6); bad[i] = 0; } } return left; };
  // A little less noise: every corner looks at its neighbours on the same surface
  for (let round = 0; round < 2; round++) { const old = light.slice(0, n * 6); for (let i = 0; i < n; i++) { if (bad[i] || !near[i].length) continue; const sum = new Float64Array(6); let all = 0; for (const j of near[i]) { if (bad[j]) continue; const same = m.N[i * 3] * m.N[j * 3] + m.N[i * 3 + 1] * m.N[j * 3 + 1] + m.N[i * 3 + 2] * m.N[j * 3 + 2], a = old[i * 6], b = old[j * 6], w = same < 0.9 ? 0 : Math.max(0, 1 - Math.abs(a - b) / (0.12 * (a + b) + 0.004)); if (w <= 0) continue; for (let k = 0; k < 6; k++) sum[k] += old[j * 6 + k] * w; all += w; } if (all) for (let k = 0; k < 6; k++) light[i * 6 + k] = (old[i * 6 + k] * 1.5 + sum[k] / all * 1.5) / 3; } }
  const left = fill(n, (i) => near[i]);
  const { count, from, step } = place.probes, [X, Y, Z] = count; const beside = (i) => { const s = i % 6, p = (i - s) / 6, x = p % X, y = Math.floor(p / X) % Y, z = Math.floor(p / X / Y), o = []; for (const [a, b, c] of SIDES) { const u = x + a, v = y + b, w = z + c; if (u >= 0 && v >= 0 && w >= 0 && u < X && v < Y && w < Z) o.push(((w * Y + v) * X + u) * 6 + s); } return o; };
  // A place in the air is inside of something as soon as one of its sides is
  for (let p = 0; p < X * Y * Z; p++) if (SIDES.some((_, k) => bad[n + p * 6 + k])) for (let k = 0; k < 6; k++) bad[n + p * 6 + k] = 1; fill(X * Y * Z * 6, beside, n);
  const air = new Uint16Array(X * Y * Z * 36); for (let i = 0; i < air.length; i++) air[i] = squeeze(light[n * 6 + i]); head.air[name] = { at: put(air), count, from, step, tint: tint.map((t) => { const l = lum(...t) || 1; return t.map((v) => +(v / l).toFixed(3)); }) };
  // Fewer triangles where the light hardly changes. Lamps shine themselves, their light says nothing
  const A = new Float32Array(n * 5); for (let i = 0; i < n; i++) { if (MATS[m.M[i]].emi) continue; const l = light.subarray(i * 6, i * 6 + 6); A[i * 5] = Math.sqrt(lum(l[0], l[1], l[2])); A[i * 5 + 1] = Math.sqrt(l[3]) * 0.8; A[i * 5 + 2] = Math.sqrt(l[4]) * 0.8; A[i * 5 + 3] = Math.sqrt(l[5]) * 0.8; A[i * 5 + 4] = (l[0] - l[2]) / (l[0] + l[2] + 0.05) * 0.5; }
  // Small triangles that are inside of something are never seen
  const wide = (a, b) => Math.hypot(m.P[a * 3] - m.P[b * 3], m.P[a * 3 + 1] - m.P[b * 3 + 1], m.P[a * 3 + 2] - m.P[b * 3 + 2]), shown = []; for (let t = 0; t < m.I.length; t += 3) { const [a, b, c] = [m.I[t], m.I[t + 1], m.I[t + 2]], q = MATS[m.M[a]]; if (hidden[a] && hidden[b] && hidden[c] && !q.emi && q.tex === null && q.kind !== 7 && Math.max(wide(a, b), wide(b, c), wide(c, a)) < 0.05) continue; shown.push(a, b, c); }
  const s = simplify({ ...m, I: Uint32Array.from(shown) }, { error: 0.0016, tint: 0.02, A, k: 5, give: 0.013, stay: (q) => MATS[q].tex !== null || MATS[q].name === 'arcade' }), light2 = new Float32Array(s.M.length * 6); s.from.forEach((v, i) => light2.set(light.subarray(v * 6, v * 6 + 6), i * 6));
  const L = place.lights(); head.lamps[name] = L.map((l) => ({ p: l.p.map((v) => +v.toFixed(3)), r: +(l.r ?? Math.sqrt(l.area / Math.PI) * 0.6).toFixed(4), e: l.e.map((v) => +v.toFixed(3)), g: l.group, ...(l.kind === 1 ? { u: l.u.map((v) => +v.toFixed(4)), v: l.v.map((v) => +v.toFixed(4)) } : {}) }));
  const lampOf = (q, v) => { const mat = MATS[q.M[v]]; if (!mat.emi) return 0; if (GLOW[mat.name]) return GLOW[mat.name]; let best = 0, far = 0.35; for (const l of L) if (l.group) { const e = Math.hypot(q.P[v * 3] - l.p[0], q.P[v * 3 + 1] - l.p[1], q.P[v * 3 + 2] - l.p[2]); if (e < far) { far = e; best = l.group; } } return best; };
  const kind = (q, t) => MATS[q.M[q.I[t]]].kind === 7, city = (q, t) => MATS[q.M[q.I[t]]].name === 'city'; console.log(name, m.I.length / 3, '->', s.I.length / 3, 'triangles,', left, 'corners without light');
  // Outside of the living room is a real street, so there the picture of a city was only for the light
  if (name === 'house') pack('living', s, (q, t) => !kind(q, t) && !city(q, t), light2, lampOf); else pack(name, s, (q, t) => !kind(q, t), light2, lampOf); pack(`${name}Glass`, s, kind, light2);
}
for (const [name, make] of Object.entries(PROPS)) { const g = new LightGeo(); make(g); pack(name, simplify(weld(g.done()), { error: 0.0012 }), () => true); }
const json = Buffer.from(JSON.stringify(head)), start = Buffer.alloc(8 + json.length + (8 - (json.length % 8)) % 8, 32); start.writeUInt32LE(0x4b4c424e, 0); start.writeUInt32LE(start.length - 8, 4); json.copy(start, 8); fs.writeFileSync(path.join(out, 'world.bin'), Buffer.concat([start, ...parts])); fs.copyFileSync(path.join(work, 'pictures.webp'), path.join(out, 'pictures.webp')); console.log('world.bin', ((start.length + size) / 1048576).toFixed(2), 'MB');
