// Packs the rendered movements and places into the files that the app plays.  node ../pack.mjs [quality, less is better] [people, like 0,1,2] [output folder]
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { NAMES, clipOf, framesOf, poseAt } from './motion.mjs'; import { SETS } from './sets.mjs'; import { lens } from './rects.mjs'; import * as home from './home.mjs'; import * as corner from './corner.mjs'; import { HOW_MANY, MOST_LOOKS } from './rare.mjs';
import { add, sub, rot, on, norm, cross, dot, euler, mm, then, xf } from './geo.mjs';
const { LOOKS, TV, DOOR } = home, { CDESK } = corner, FF = process.env.FFMPEG ?? 'ffmpeg', crf = process.argv[2] ?? '28', people = Object.keys(LOOKS), who = process.argv[3] ? process.argv[3].split(',').map(Number) : people.map((_p, i) => i), OUT = process.argv[4] ?? '../../public/room', rects = JSON.parse(fs.readFileSync('rects.json', 'utf8')), fileOf = (n) => n.replace('/', '_').replace('>', '-').replace('!', 'x');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync('coded', { recursive: true });
const run = (a) => new Promise((ok, no) => { const p = spawn(FF, ['-y', '-hide_banner', '-loglevel', 'error', ...a], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, SVT_LOG: '1' } }); p.on('error', no); p.on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())); });
const pool = async (list, n, f) => { const it = list[Symbol.iterator](); await Promise.all(Array.from({ length: n }, async () => { for (const v of it) await f(v); })); };
const tags = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709:range=tv'], codec = ['-c:v', 'libsvtav1', '-preset', '3', '-crf', crf, '-g', '9999', '-svtav1-params', 'tune=0:keyint=-1:lp=2', '-pix_fmt', 'yuv420p'];

// The people are filmed next to a computer. Its black side gives speckled shadows. Nobody sees them on black,
// but with a laptop there is only a bright wall in that place, so it gets the shadow of the wall beside it.
const SIDE = (() => { const px = lens('corner'), T = then(CDESK, xf([0.98, 0, -0.02])), p = [-0.105, 0.105].flatMap((x) => [0.005, 0.465].flatMap((y) => [-0.23, 0.23].map((z) => px(on(T, [x, y, z]))))), x = p.map((q) => q[0]), y = p.map((q) => q[1]); return { x0: Math.round(Math.min(...x)) - 2, x1: Math.round(Math.max(...x)) + 3, y0: Math.round(Math.max(...y)) - 38, y1: Math.round(Math.max(...y)) + 2 }; })();
function calm(raw, w, h, places) {
  const size = w * h * 2 * 3, ALMOST = 150;
  for (let n = 0; n * size < raw.length; n++) {
    const [ax, ay] = places[n] ?? places[0], half = raw.subarray(n * size + size / 2, (n + 1) * size), old = Buffer.from(half), at = (x, y) => (x < ax || y < ay || x >= ax + w || y >= ay + h ? -1 : old[((y - ay) * w + x - ax) * 3 + 1]);
    for (let y = SIDE.y0; y < SIDE.y1; y++) {
      let sum = 0, count = 0;
      for (let b = y - 4; b <= y + 4; b++) for (let a = SIDE.x1 + 3; a < SIDE.x1 + 20; a++) { const m = at(a, b); if (m >= 0 && m < ALMOST) { sum += m; count++; } }
      const wall = Math.round(count > 30 ? sum / count : 8);
      for (let x = SIDE.x0; x < SIDE.x1; x++) { const m = at(x, y); if (m < 0 || m >= ALMOST || [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((v) => v >= ALMOST)) continue; half.fill(wall, ((y - ay) * w + x - ax) * 3, ((y - ay) * w + x - ax) * 3 + 3); }
    }
  }
  return raw;
}
const pipe = (a, input) => new Promise((ok, no) => { const p = spawn(FF, ['-y', '-hide_banner', '-loglevel', 'error', ...a], { stdio: ['pipe', input ? 'inherit' : 'pipe', 'inherit'], env: { ...process.env, SVT_LOG: '1' } }), got = []; p.stdout?.on('data', (d) => got.push(d)); p.on('error', no); p.on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok(Buffer.concat(got)))); p.stdin.end(input); });

// ---- one file per person: how long every picture is, then all pictures one after another
await pool(who.flatMap((i) => NAMES.map((n) => [people[i], n])), 9, async ([p, n]) => { const from = `clips/${p}/${fileOf(n)}.mkv`, to = `coded/${p}_${fileOf(n)}_${crf}.ivf`; if (fs.existsSync(to) && fs.statSync(to).mtimeMs > fs.statSync(from).mtimeMs) return; const r = rects[n], raw = n.startsWith('corner') ? calm(await pipe(['-i', from, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), r.w, r.h, r.at) : null; await (raw ? pipe(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${r.w}x${r.h * 2}`, '-r', '24', '-i', '-', ...tags, ...codec, '-an', '-f', 'ivf', `${to}.part`], raw) : run(['-i', from, ...tags, ...codec, '-an', '-f', 'ivf', `${to}.part`])); fs.renameSync(`${to}.part`, to); });
for (const i of who) {
  const index = {}, data = []; for (const n of NAMES) { const b = fs.readFileSync(`coded/${people[i]}_${fileOf(n)}_${crf}.ivf`), sizes = []; for (let o = 32; o < b.length;) { const s = b.readUInt32LE(o); sizes.push(s); data.push(b.subarray(o + 12, o + 12 + s)); o += 12 + s; } if (sizes.length !== framesOf(n)) throw new Error(`${people[i]} ${n} has ${sizes.length} pictures instead of ${framesOf(n)}`); index[n] = sizes; }
  const head = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); fs.writeFileSync(path.join(OUT, `person-${i}.bin`), Buffer.concat([size, head, ...data])); console.log(people[i], (fs.statSync(path.join(OUT, `person-${i}.bin`)).size / 1048576).toFixed(2), 'MB');
}

// ---- the empty places
const still = (from, to) => run(['-i', from, '-c:v', 'libwebp', '-quality', '92', '-pix_fmt', 'yuv420p', path.join(OUT, to)]);
await pool([['room-home.png', 'home.webp'], ...['pc', 'laptop'].flatMap((k) => ['', 'dark-'].flatMap((d) => [0, 1, 2, 3, 4, 5, 6].map((c) => [`walls/${k}-${d}${c}.png`, `${k}-${d}${c}.webp`])))], 8, ([a, b]) => still(a, b));

// ---- the rare things: the part of the shelf with things on it, one row for every state they can be in
/** That part of the picture, and where one thing ends and the next begins. */
function shelfOf(set, { shelfSpot }) {
  const px = lens(set), middle = (i) => px(on(shelfSpot(i), [0, 0, 0.02]))[0], step = middle(1) - middle(0), edges = Array.from({ length: HOW_MANY + 1 }, (_, i) => Math.round(middle(0) + (i - 0.5) * step)), y = [px(on(shelfSpot(0), [0, 0.3, 0]))[1], px(on(shelfSpot(0), [0, -0.012, 0.09]))[1]];
  const x0 = Math.floor(edges[0] / 2) * 2, y0 = Math.floor(y[0] / 2) * 2, w = Math.ceil((edges.at(-1) - x0) / 2) * 2, h = Math.ceil((y[1] - y0) / 2) * 2; return { x: x0, y: y0, w, h, edges: edges.map((e) => e - x0) };
}
const shelves = { home: shelfOf('home', home), corner: shelfOf('corner', corner) };
/** Only what differs from the empty shelf is kept, or everything would bring along the light of the things beside it. */
async function rows(set, empty, full, to) {
  const { W } = SETS[set], { x, y, w, h } = shelves[set], base = fs.readFileSync(`${empty}.rgb`), out = Buffer.alloc(w * h * full.length * 4);
  full.forEach((name, row) => { const now = fs.readFileSync(`${name}.rgb`); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((row * h + j) * w + i) * 4, p = ((y + j) * W + x + i) * 3; let d = 0; for (let k = 0; k < 3; k++) { out[o + k] = now[p + k]; d = Math.max(d, Math.abs(now[p + k] - base[p + k])); } const t = Math.max(0, Math.min(1, (d - 9) / 14)); out[o + 3] = Math.round(255 * t * t * (3 - 2 * t)); } });
  await pipe(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h * full.length}`, '-i', '-', '-c:v', 'libwebp', '-quality', '92', '-pix_fmt', 'yuva420p', path.join(OUT, to)], out);
}
await pool([['home', 'room-home', ['room-home-rare'], 'rare-home.webp'], ...['', 'dark-'].flatMap((d) => [0, 1, 2, 3, 4, 5, 6].map((c) => ['corner', `walls/laptop-${d}${c}`, Array.from({ length: MOST_LOOKS }, (_, i) => `walls/rare-${d}${c}-${i + 1}`), `rare-${d}${c}.webp`]))], 8, (args) => rows(...args)); await still('cabinet.png', 'rare.webp');

// ---- where everything is
/** Turns a point on a thing into a point on the picture: three rows of four numbers. */
function table(set, X) { const { W, H, cam } = SETS[set], f = norm(sub(cam.look, cam.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), k = W / 2 / Math.tan(cam.fov * Math.PI / 360), o = sub(on(X, [0, 0, 0]), cam.pos), ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => sub(on(X, a), on(X, [0, 0, 0]))), row = (v) => [...ax.map((a) => dot(a, v)), dot(o, v)], F = row(f); return [...row(r).map((v, i) => v * k + F[i] * W / 2), ...row(u).map((v, i) => -v * k + F[i] * H / 2), ...F].map((v) => +v.toFixed(4)); }
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, clips = {}, heads = {};
for (const n of NAMES) { const set = n.split('/')[0], px = lens(set); heads[n] = Array.from({ length: framesOf(n) }, (_, i) => { const { pose, X } = poseAt(n, i), T = euler(pose.torso), H2 = mm(T, euler(pose.head)), p = add(add(pose.pelvis, rot(T, [0, 0.509, 0.003])), rot(H2, [0, 0.128, 0.02])); return px(add(on(X, p), [0, 0.2, 0])); }); if (clipOf(n).loop) { const m = [0, 1].map((k) => (k ? Math.min(...heads[n].map((h) => h[1])) : heads[n].reduce((s, h) => s + h[0], 0) / heads[n].length)); heads[n] = [m]; } }
// A name follows its head slowly, so that it doesn't shake. While somebody sits it doesn't move at all
for (const n of NAMES) if (n.endsWith('!')) heads[n] = heads[n.slice(0, -1)] = [[heads[n][0][0], Math.min(heads[n][0][1], heads[n.slice(0, -1)][0][1])]];
for (const n of NAMES) if (!clipOf(n).loop) { const [set, way] = n.split('/'), [a, b] = way.split('>'), h = heads[n], N = h.length, s = heads[`${set}/${a}`]?.[0] ?? h[0], e = heads[`${set}/${b}`]?.[0] ?? h.at(-1); heads[n] = h.map((_p, i) => { let x = 0, y = 0, c = 0; for (let k = -5; k <= 5; k++) { const q = h[Math.max(0, Math.min(N - 1, i + k))]; x += q[0]; y += q[1]; c++; } const u = [x / c, y / c], f = 1 - smooth(i / Math.min(14, N / 2)), g = smooth((i - N + 1 + Math.min(14, N / 2)) / Math.min(14, N / 2)); return [0, 1].map((k) => u[k] + (s[k] - u[k]) * f + (e[k] - u[k]) * g); }); }
const one = (list) => (list.every((v) => JSON.stringify(v) === JSON.stringify(list[0])) ? [list[0]] : list);
for (const n of NAMES) { const r = rects[n], home = n.startsWith('home'); clips[n] = { n: framesOf(n), w: r.w, h: r.h, loop: !!clipOf(n).loop, at: one(r.at), ...(home ? { z: one(Array.from({ length: framesOf(n) }, (_, i) => +on(poseAt(n, i).X, poseAt(n, i).pose.pelvis)[2].toFixed(2))), head: heads[n].map((p) => p.map((v) => +v.toFixed(1))) } : {}) }; }
fs.writeFileSync(path.join(OUT, 'room.json'), JSON.stringify({ codec: 'av01.0.04M.08', fps: 24, home: { w: SETS.home.W, h: SETS.home.H, tv: table('home', then(TV, xf([0, 0.862, 0.0165]))), tvSize: [1.3, 0.731], shelf: shelves.home, clock: table('home', xf([(DOOR.x0 + DOOR.x1) / 2, 2.38, 0.024])) }, corner: { w: SETS.corner.W, h: SETS.corner.H, desk: table('corner', CDESK), shelf: shelves.corner }, clips }));
const total = fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0); console.log(fs.readdirSync(OUT).length, 'files', (total / 1048576).toFixed(1), 'MB, room.json', (fs.statSync(path.join(OUT, 'room.json')).size / 1024).toFixed(0), 'KB');
