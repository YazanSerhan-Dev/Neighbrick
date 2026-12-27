// The rare things, in every state they can be in: from the first piece to the finished thing.
// Each stands on the point X and is at most 16 cm wide and 29 cm high. The rules are in lib/rare.js.
import { add, mul, norm, rx, ry, rz, mm, xf, on, then, along, ell, cone, blend, noise } from './geo.mjs';
import { lastLook, RARE_IDS } from '../lib/rare.js';

const RED = '#b8372b', CREAM = '#f1e8d8', TAU = Math.PI * 2;
const ring = (g, X, r, thick, mat, o = {}) => g.tube(Array.from({ length: 49 }, (_, i) => [Math.cos(i / 48 * TAU) * r, 0, Math.sin(i / 48 * TAU) * r]), thick, mat, { X, caps: false, segs: 8, ...o });

function lighthouse(g, X, look) {
  // Rocks, then as much of the tower as there is
  const rock = blend([ell([0, 0.004, 0], [0.066, 0.026, 0.056]), ell([0.034, 0.01, 0.028], [0.034, 0.024, 0.026]), ell([-0.04, 0.008, 0.016], [0.03, 0.022, 0.03]), ell([0.006, 0.008, 0.042], [0.03, 0.016, 0.022])]);
  g.sdf((x, y, z) => Math.max(rock(x, y, z) + 0.004 * noise(x * 60, y * 60, z * 60), -y), [[-0.085, -0.002, -0.075], [0.085, 0.045, 0.085]], 0.0024, 'paint', { X, colorAt: (x, y, z) => { const k = 0.5 + 0.5 * noise(x * 40, y * 40, z * 40); return [0.12 + 0.08 * k, 0.12 + 0.08 * k, 0.15 + 0.09 * k]; } });
  const L = then(X, xf([0, 0.022, 0])), wide = (y) => 0.046 - y * 0.058, top = look > 1 ? 0.19 : 0.062;
  g.lathe(L, [[wide(0), 0], [wide(top), top], [0.0001, top]], 'paint', { color: CREAM });
  for (const y of [0.03, 0.1]) if (y < top) { const end = Math.min(top, y + 0.038); g.lathe(L, [[wide(y) + 0.0008, y], [wide(end) + 0.0008, end]], 'paint', { color: RED }); }
  if (look < 2) { // a stump, and what the sea has given back so far
    for (const [x, z, a, b, c, s] of [[0.056, 0.05, 1.45, 0.5, RED, 0.03], [-0.052, 0.054, 1.62, -0.7, CREAM, 0.026]]) g.lathe(then(X, xf([x, 0.026, z], mm(ry(b), rz(a)))), [[0.0001, -s / 2], [0.029, -s / 2], [0.0275, s / 2], [0.0001, s / 2]], 'paint', { color: c, segs: 28 });
    g.box(then(X, xf([0.004, 0.03, 0.072], mm(ry(0.3), rx(0.3)))), [0.014, 0.01, 0.008], 'paint', { color: CREAM, r: 0.002 });
    return;
  }
  g.box(then(L, xf([0, 0.02, wide(0.02)])), [0.009, 0.019, 0.004], 'walnut', { r: 0.002 }); for (const y of [0.083, 0.155]) g.box(then(L, xf([0, y, wide(y)])), [0.0045, 0.0065, 0.0025], 'black', { r: 0.001 });
  g.lathe(L, [[wide(0.19), 0.19], [0.048, 0.194], [0.048, 0.2], [0.0001, 0.2]], 'black'); ring(g, then(L, xf([0, 0.219, 0])), 0.045, 0.0014, 'black'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.tube([[Math.cos(a) * 0.045, 0.2, Math.sin(a) * 0.045], [Math.cos(a) * 0.045, 0.219, Math.sin(a) * 0.045]], 0.0011, 'black', { X: L, segs: 5 }); }
  g.lathe(L, [[0.0001, 0.202], [0.023, 0.202], [0.023, 0.238], [0.0001, 0.238]], look > 2 ? 'beacon' : 'plastic', { segs: 24, ...(look > 2 ? {} : { color: '#4a565e' }) }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; g.tube([[Math.cos(a) * 0.026, 0.2, Math.sin(a) * 0.026], [Math.cos(a) * 0.026, 0.24, Math.sin(a) * 0.026]], 0.0017, 'black', { X: L, segs: 6 }); }
  g.lathe(L, [[0.034, 0.238], [0.021, 0.256], [0.004, 0.265], [0.0001, 0.266]], 'paint', { color: RED }); g.ball(then(L, xf([0, 0.268, 0])), 0.0045, 'brass', { rings: 8, segs: 12 });
}

function arcade(g, X, look) {
  // Wood, then paint, then gold
  const A = then(X, xf([0, 0, 0], ry(-0.3))), at = (x, y, z, R) => then(A, xf([x, y, z], R)), [mat, o] = [['oak', {}], ['oak', {}], ['paint', { color: '#33457c' }], ['gold', {}]][look - 1], box = (T, h, r = 0.004) => g.box(T, h, mat, { r, ...o });
  if (look === 1) { // the lowest part, with a loose board and some tools
    for (const s of [-1, 1]) box(at(s * 0.048, 0.055, 0), [0.004, 0.055, 0.045], 0.002); box(at(0, 0.055, -0.041), [0.046, 0.055, 0.004], 0.002); box(at(0, 0.03, 0.04), [0.046, 0.03, 0.004], 0.002); box(at(0, 0.006, 0), [0.046, 0.006, 0.04], 0.002); box(at(0.012, 0.108, -0.004, rz(0.12)), [0.052, 0.003, 0.018], 0.001);
    g.tube([[-0.05, 0.005, 0.066], [-0.012, 0.005, 0.072]], 0.0045, 'plastic', { X: A, color: RED }); g.tube([[-0.012, 0.005, 0.072], [0.03, 0.004, 0.078]], 0.0016, 'steel', { X: A }); return;
  }
  box(at(0, 0.065, 0), [0.05, 0.065, 0.045], 0.005); box(at(0, 0.189, -0.012), [0.05, 0.064, 0.033], 0.005); box(at(0, 0.264, 0.004), [0.05, 0.017, 0.046]); box(at(0, 0.134, 0.026, rx(0.3)), [0.05, 0.006, 0.03], 0.003); g.box(at(0, 0.19, 0.0215), [0.039, 0.041, 0.002], 'black');
  if (look === 2) { g.tube([[-0.01, 0.16, 0.024], [0.004, 0.176, 0.034], [0.0, 0.196, 0.026], [0.014, 0.206, 0.03]], 0.0013, 'plastic', { X: A, color: RED, segs: 6 }); g.tube([[0.012, 0.162, 0.024], [0.018, 0.18, 0.036], [0.022, 0.19, 0.025]], 0.0013, 'plastic', { X: A, color: '#e3b04b', segs: 6 }); return; }
  g.tube([[-0.022, 0.14, 0.03], [-0.024, 0.163, 0.031]], 0.0022, 'steel', { X: A }); g.ball(at(-0.024, 0.166, 0.031), 0.0072, 'plastic', { color: '#d0392c', rings: 10, segs: 14 }); for (const [x, c] of [[0.006, '#3fa7a0'], [0.02, '#e3b04b'], [0.034, '#d0392c']]) g.lathe(at(x, 0.139, 0.032, rx(0.3)), [[0.0052, 0], [0.0052, 0.005], [0.0001, 0.006]], 'plastic', { color: c, segs: 14 });
  g.box(at(0, 0.264, 0.0505), [0.042, 0.011, 0.0008], look > 3 ? 'marquee' : 'black'); for (const x of [-0.016, 0.016]) g.box(at(x, 0.075, 0.0455), [0.008, 0.013, 0.001], 'black');
  if (look > 3) ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'].forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') g.box(at((x - 5) * 0.0056, 0.212 - y * 0.0056, 0.0238), [0.0028, 0.0028, 0.0005], 'led'); }));
}

function star(g, X, look) {
  g.lathe(X, [[0.0001, 0], [0.066, 0], [0.068, 0.004], [0.068, 0.014], [0.062, 0.02], [0.03, 0.024], [0.012, 0.03], [0.008, 0.05], [0.007, 0.08], [0.0001, 0.082]], look > 2 ? 'brass' : 'walnut', { segs: 48 }); ring(g, then(X, xf([0, 0.018, 0])), 0.055, 0.0022, 'brass');
  const M = then(X, xf([0, 0.158, 0], mm(ry(0.5), rz(0.2)))), [glow, o] = look > 2 ? ['starlight', {}] : ['plastic', { color: '#93a6dc' }]; if (look === 1) g.tube([[0, 0.08, 0], [0, 0.12, 0]], 0.004, 'brass', { X });
  // A star with a point in every direction
  g.ball(M, 0.02, glow, { rings: 12, segs: 18, ...o }); const long = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], short = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
  for (const [list, w, l] of [[long, 0.0135, 0.05], [short, 0.0105, 0.034]]) for (const d of list) g.lathe(then(M, { t: [0, 0, 0], R: along(d) }), [[w, 0.008], [0.0001, l]], glow, { segs: 12, ...o });
  if (look === 1) { ring(g, then(X, xf([0.004, 0.062, 0.05], rx(1.25))), 0.058, 0.0032, 'brass'); return; }
  const turn = (a, b) => then(X, xf([0, 0.158, 0], mm(rz(a), rx(b)))); g.tube(Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + (i / 24 - 0.5) * 2.6; return [Math.cos(a) * 0.082, 0.158 + Math.sin(a) * 0.082, 0]; }), 0.0036, 'brass', { X });
  ring(g, turn(0.35, 0.3), 0.074, 0.003, 'brass'); if (look < 3) return;
  ring(g, turn(-0.9, 0.2), 0.066, 0.0026, 'gold'); ring(g, turn(1.35, 0.5), 0.07, 0.0026, 'steel');
  for (const [a, b, r, k, s] of [[0.35, 0.3, 0.074, 0.9, 0.008], [-0.9, 0.2, 0.066, 2.2, 0.0065], [1.35, 0.5, 0.07, 4.4, 0.006]]) g.ball(then(turn(a, b), xf([Math.cos(k) * r, 0, Math.sin(k) * r])), s, 'starlight', { rings: 10, segs: 14 });
}

const EGG = { mid: 0.095, half: 0.088 };
const eggWide = (y) => { const t = (y - EGG.mid) / EGG.half; return 0.0605 * Math.sqrt(Math.max(1e-4, 1 - t * t)) * (1 - 0.16 * t); };
/** The shell with its scales. `cut` gives the height at which it is broken off, for every direction. */
function shell(g, X, cut = null) {
  const scale = (x, y, z) => { const a = Math.atan2(x, z), row = Math.floor(y / 0.0135), fy = y / 0.0135 - row, fa = ((a / TAU * 14 + (row % 2) * 0.5) % 1 + 1) % 1 - 0.5; return 0.0035 * Math.max(0, 1 - fa * fa * 3.4 - fy * 0.9); };
  g.sdf((x, y, z) => { const r = Math.hypot(x, z), d = Math.max(r - eggWide(y), Math.abs((y - EGG.mid) / EGG.half) * EGG.half - EGG.half) * 0.7 - scale(x, y, z); return cut ? Math.max(d, y - cut(Math.atan2(x, z)), eggWide(y) - 0.0075 - r) : d; }, [[-0.075, 0, -0.075], [0.075, 0.195, 0.075]], 0.0019, 'ceramic', { X, colorAt: (x, y, z) => { if (cut && Math.hypot(x, z) < eggWide(y) - 0.004) return [0.75, 0.66, 0.46]; const k = 0.5 + 0.5 * noise(x * 30, y * 30, z * 30); return [0.02 + 0.03 * k, 0.17 + 0.16 * k, 0.12 + 0.1 * k]; } });
}
function dragon(g, X, look) {
  g.lathe(X, [[0.03, 0], [0.047, 0.014], [0.053, 0.022], [0.047, 0.022], [0.03, 0.008]], 'brass'); if (look === 1) return shell(g, X);
  if (look === 2) { // something wants to get out
    shell(g, X); const line = (list) => g.tube(list.map(([a, y]) => { const r = eggWide(y) + 0.0022; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), 0.0021, 'ember', { X, segs: 6 });
    line([[-1.15, 0.112], [-0.8, 0.126], [-0.55, 0.108], [-0.22, 0.13], [0.05, 0.11], [0.3, 0.132], [0.62, 0.114], [0.95, 0.128]]); line([[-0.22, 0.13], [-0.32, 0.148], [-0.16, 0.16]]); line([[0.05, 0.11], [0.12, 0.092], [0.0, 0.076]]); line([[0.62, 0.114], [0.7, 0.098]]); return;
  }
  shell(g, X, (a) => 0.066 + 0.011 * (Math.abs(((a / TAU * 9) % 1 + 1) % 1 - 0.5) * 4 - 1));
  // A small dragon, looking out
  const D = then(X, xf([0, 0, 0], ry(0.32))), body = blend([ell([0, 0.07, 0], [0.04, 0.045, 0.036]), cone([0, 0.095, 0.004], [0, 0.142, 0.012], 0.024, 0.019, 0.02), ell([0, 0.165, 0.02], [0.034, 0.03, 0.033], undefined, 0.018), ell([0, 0.155, 0.047], [0.021, 0.0155, 0.022], undefined, 0.016), ell([0.024, 0.186, 0.022], [0.0125, 0.0125, 0.012], undefined, 0.008), ell([-0.024, 0.186, 0.022], [0.0125, 0.0125, 0.012], undefined, 0.008), cone([0.03, 0.095, 0.022], [0.036, 0.077, 0.05], 0.0095, 0.008, 0.01), cone([-0.03, 0.095, 0.022], [-0.036, 0.077, 0.05], 0.0095, 0.008, 0.01)]);
  g.sdf(body, [[-0.055, 0.03, -0.045], [0.055, 0.21, 0.08]], 0.002, 'plastic', { X: D, colorAt: (x, y, z) => (z > 0.016 && Math.abs(x) < 0.02 && y < 0.138 && y > 0.05 ? [0.78, 0.62, 0.3] : [0.05 + 0.02 * noise(x * 70, y * 70, z * 70), 0.33 + 0.07 * noise(x * 50, y * 50, z * 50), 0.16]) });
  for (const s of [-1, 1]) {
    g.ball(then(D, xf([s * 0.0215, 0.178, 0.0475])), 0.0098, 'eye', { color: '#17110f', rings: 12, segs: 18 }); g.ball(then(D, xf([s * 0.0235, 0.1825, 0.0562])), 0.0027, 'eye', { color: '#ffffff', rings: 8, segs: 10 }); g.ball(then(D, xf([s * 0.0075, 0.1605, 0.0675])), 0.0018, 'rubber', { color: '#1c3a26', rings: 6, segs: 8 });
    g.lathe(then(D, { t: [s * 0.017, 0.19, 0.0], R: along(norm([s * 0.35, 1, -0.5])) }), [[0.0072, 0], [0.004, 0.018], [0.0001, 0.032]], 'plastic', { color: '#f0dfb4', segs: 14 });
    // Wings: three fingers with skin between them
    const root = [s * 0.026, 0.108, -0.024], tips = [[s * 0.062, 0.196, -0.034], [s * 0.082, 0.158, -0.026], [s * 0.076, 0.116, -0.016]]; for (const tip of tips) g.tube([root, tip], (t) => 0.0034 - 0.0018 * t, 'plastic', { X: D, color: '#1f7a45', segs: 8 });
    for (const [a, b] of [[0, 1], [1, 2]]) g.sheet((u, v) => { const p = add(mul(tips[a], 1 - u), mul(tips[b], u)), dip = 1 - 0.24 * Math.sin(u * Math.PI); return on(D, add(root, mul(add(p, mul(root, -1)), v * dip))); }, 12, 10, 'plastic', { color: '#e0803c' });
  }
  for (let i = 0; i < 4; i++) g.lathe(then(D, { t: [0, 0.197 - i * 0.021, 0.004 - i * 0.0085], R: along(norm([0, 1, -0.9])) }), [[0.0058, 0], [0.0001, 0.0135]], 'plastic', { color: '#e0803c', segs: 10 });
}

const BELL = [[0.057, 0], [0.054, 0.006], [0.047, 0.018], [0.04, 0.036], [0.036, 0.06], [0.031, 0.078], [0.02, 0.09], [0.008, 0.095], [0.0001, 0.096]];
/** Half a bell, from the inside too. `from` says which half. */
function halfBell(g, X, from, mat, o = {}) {
  const at = (v) => { const k = Math.min(BELL.length - 1.0001, v * (BELL.length - 1)), i = Math.floor(k), f = k - i; return BELL[i].map((n, j) => n + (BELL[i + 1][j] - n) * f); };
  for (const inner of [0, 0.0055]) g.sheet((u, v) => { const [r, y] = at(v), a = from + u * Math.PI, w = Math.max(0.0001, r - inner); return on(X, [Math.cos(a) * w, Math.max(0, y - inner * (v > 0.5 ? 1 : 0)), Math.sin(a) * w]); }, 40, 40, mat, o);
  for (const a of [from, from + Math.PI]) g.sheet((u, v) => { const [r, y] = at(v), w = Math.max(0.0001, r - 0.0055 * u); return on(X, [Math.cos(a) * w, Math.max(0, y - (v > 0.5 ? 0.0055 * u : 0)), Math.sin(a) * w]); }, 2, 40, mat, o);
  g.tube(Array.from({ length: 25 }, (_, i) => { const a = from + i / 24 * Math.PI; return [Math.cos(a) * 0.0485, 0.017, Math.sin(a) * 0.0485]; }), 0.0016, mat, { X, segs: 6, ...o });
}
function bell(g, X, look) {
  if (look === 1) { // half of it on a cushion, with the place for the other half to be seen
    g.sdf(blend([ell([0, 0.014, 0], [0.066, 0.016, 0.05])]), [[-0.075, -0.004, -0.06], [0.075, 0.034, 0.06]], 0.003, 'velvet', { X, color: '#7a2f45' }); const B = then(X, xf([0.022, 0.03, 0], mm(ry(-0.5), rz(-0.1)))); halfBell(g, B, Math.PI / 2, 'gold'); g.lathe(then(B, xf([0, 0.095, 0])), [[0.007, 0], [0.005, 0.008], [0.0001, 0.01]], 'gold', { segs: 16 }); return;
  }
  for (const s of [-1, 1]) { g.box(then(X, xf([s * 0.07, 0.112, 0])), [0.007, 0.112, 0.009], 'walnut', { r: 0.003 }); g.box(then(X, xf([s * 0.07, 0.007, 0])), [0.0085, 0.007, 0.042], 'walnut', { r: 0.003 }); }
  g.box(then(X, xf([0, 0.226, 0])), [0.08, 0.008, 0.011], 'walnut', { r: 0.003 }); g.box(then(X, xf([0, 0.03, 0])), [0.064, 0.0045, 0.006], 'walnut', { r: 0.002 }); g.tube([[0, 0.196, 0], [0, 0.22, 0]], 0.0042, 'black', { X });
  const B = then(X, xf([0, 0.102, 0], mm(ry(0.12), rz(0.07)))); halfBell(g, B, Math.PI / 2, 'gold'); halfBell(g, B, -Math.PI / 2, 'ceramic', { color: '#3a6fb5' }); g.tube([[0, 0.05, 0], [0.002, 0.0, 0]], 0.0018, 'black', { X: B }); g.ball(then(B, xf([0.002, -0.004, 0])), 0.0095, 'brass', { rings: 12, segs: 16 });
}

const MAKE = { lighthouse, arcade, star, dragon, bell };
export const rare = (g, X, i, look) => { const thing = RARE_IDS[i]; MAKE[thing](g, X, Math.min(look, lastLook(thing))); };
export const HOW_MANY = RARE_IDS.length, MOST_LOOKS = Math.max(...RARE_IDS.map(lastLook));
