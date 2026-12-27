// The clothes for the game, each as a piece of its own, on somebody who stands in REST from bones.js.
// Most pieces come out of person.mjs, so they look like in the films. Colours are chosen in the game: a corner
// has a fixed colour, and how much of the colour of its slot is added to it.
import { add, sub, mul, dot, norm, lerp, rot, mm, rx, ry, euler, xf, on, then, hex, noise, cone, ell, rbox, smin, blend, I3, rnd } from './geo.mjs';
import { LightGeo } from './lightgeo.mjs'; import { person } from './person.mjs'; import { REST, joints, TORSO, HEAD, UPPER, LOWER, HAND, THIGH, SHIN, FOOT } from '../public/game/bones.js';

export const SLOT = { none: 0, skin: 1, hair: 2, top: 3, top2: 4, legs: 5, shoes: 6, hat: 7, eyes: 8, extra: 9 };
const J = joints(REST), K = 1.13, HX = { t: J.headAt, R: I3 }, BLACK = '#000000', LIGHT = '#ffffff', clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const NAMES = { skin: 'skin', hair: 'hair', top: 'top', shirt: 'top2', legs: 'legs', shoes: 'shoes', socks: 'shoes', hat: 'hat', eyes: 'eyes', phones: 'hat' };

/** Writes down what is built instead of building it. */
const record = (look, pose) => { const calls = [], g = {}; for (const m of ['sdf', 'lathe', 'ball', 'tube', 'sheet', 'box', 'picture']) g[m] = (...a) => calls.push([m, a]); person(g, look, pose, xf()); return calls; };
const packed = (fixed, much) => { const [r, g, b] = fixed.map((v) => Math.round(Math.sqrt(clamp(v)) * 255)); return ((r | g << 8 | b << 16 | Math.round(clamp(much) * 255) << 24) >>> 0); };
const line = (c) => (typeof c === 'string' ? hex(c) : c);

/** Runs person() with black and with white for every slot, so it is clear how much of each corner is whose. */
function pieces(look, pose = REST) {
  const used = Object.keys(NAMES).filter((k) => look[k] !== undefined || ['skin', 'hair', 'top', 'legs', 'shoes'].includes(k)), dark = record({ ...look, ...Object.fromEntries(used.map((k) => [k, BLACK])) }, pose), lit = used.map((k) => [NAMES[k], record({ ...look, ...Object.fromEntries(used.map((q) => [q, q === k ? LIGHT : BLACK])) }, pose)]);
  return dark.map(([m, a], i) => {
    const o = a.at(-1), last = a.length - 1, others = lit.map(([slot, c]) => [slot, c[i][1][last]]); let slot = 'none', paint = null; if (!o || typeof o !== 'object' || Array.isArray(o)) return { m, a, slot };
    if (o.color) { const hit = others.find(([, q]) => q.color !== o.color); slot = hit?.[0] ?? 'none'; paint = { color: packed(hit ? [0, 0, 0] : line(o.color), hit ? 1 : 0) }; }
    else if (o.colorAt) { // which slot matters most, tried at many points
      const tries = m === 'sdf' ? Array.from({ length: 300 }, (_, n) => { const [lo, hi] = a[1]; return [...[0, 1, 2].map((k) => lo[k] + (hi[k] - lo[k]) * rnd(n, k, 3)), [0, 0, 1]]; }) : Array.from({ length: 40 }, (_, n) => [n / 39, 0, 0]);
      const sum = others.map(([name, q]) => [name, q, tries.reduce((s, t) => { const x = line(o.colorAt(...t)), y = line(q.colorAt(...t)); return s + Math.abs(y[0] - x[0]) + Math.abs(y[1] - x[1]) + Math.abs(y[2] - x[2]); }, 0)]).sort((x, y) => y[2] - x[2])[0];
      if (sum && sum[2] > 0.01) slot = sum[0]; paint = { colorAt: (...t) => { const x = line(o.colorAt(...t)); if (slot === 'none') return packed(x, 0); const y = line(sum[1].colorAt(...t)); return packed(x, (y[0] + y[1] + y[2] - x[0] - x[1] - x[2]) / 3); } };
    }
    return { m, a: [...a.slice(0, -1), { ...o, color: undefined, ...paint }], slot, color: typeof o.color === 'string' ? o.color : null, mat: a.find((v, k) => k && typeof v === 'string') };
  });
}

export class Tailor extends LightGeo {
  constructor(o) { super({ fine: 1.5, space: 9, ...o }); this.slot = 0; }
  id(mat) { return super.id(mat) + this.slot * 256; }
  tube(pts, radius, mat, o = {}) { super.tube(pts, radius, mat, { tiny: false, ...o }); }
  use(list) { for (const { m, a, slot } of list) { this.slot = SLOT[slot]; this[m](...a); } this.slot = 0; }
  /** Builds something in the colour of a slot. */
  in(slot, make) { this.slot = SLOT[slot]; make(packed([0, 0, 0], 1)); this.slot = 0; }
}

// ---------- taking a person apart
const fist = (curl) => ({ ...REST, hands: REST.hands.map((h) => ({ ...h, curl })) });
const FACE = (o) => ({ ...REST, gaze: [0, 0, 1], smile: 0.5, brow: 0.35, blink: 0, mouth: 0, ...o });
const plain = { skin: '#aaaaaa', hair: '#555555', style: 'none', top: '#777777', legs: '#444444', shoes: '#333333', eyes: '#4a3020' };
const isHead = (p, i, all) => i > all.findIndex((q) => q.mat === 'skin' && q.m === 'sdf' && q.a[2] === 0.0029) - 1;
const cache = new Map(), take = (look, pose) => { const key = JSON.stringify([look, pose]); if (!cache.has(key)) cache.set(key, pieces({ ...plain, ...look }, pose)); return cache.get(key); };
const legsAt = (all) => all.findIndex((p) => p.m === 'sdf' && p.slot === 'legs');
const topOf = (look) => (g) => { const all = take(look); g.use(all.slice(0, legsAt(all))); };
const handOf = (i, curl) => (g) => { const all = take({}, fist(curl)).filter((p) => p.mat === 'skin' && p.a[2] === 0.0032); g.use([all[i]]); };
/** The face, without lashes and brows. `lids` says whether the eyes are open. */
const faceOf = (o) => (g) => { const all = take({}, FACE(o)), head = all.filter(isHead); g.use(head.filter((p) => !(p.mat === 'hair' && p.m === 'tube' && (p.slot === 'hair' || (!o.eyes && p.color !== null))))); };
const lidsOf = (lash) => (g) => { const all = take(lash ? { lash } : {}, FACE({})).filter(isHead); g.use(all.filter((p) => p.mat === 'hair' && p.m === 'tube' && p.slot !== 'hair')); };
const browsOf = (lash, brow) => (g) => { const all = take(lash ? { lash } : {}, FACE({ brow })).filter(isHead); g.use(all.filter((p) => p.mat === 'hair' && p.m === 'tube' && p.slot === 'hair')); };
/** What comes after the brows: hair, hats, glasses. */
const afterBrows = (look) => { const all = take(look, FACE({})); let i = 0; all.forEach((p, k) => { if (p.mat === 'hair' && p.m === 'tube' && p.slot === 'hair') i = k; }); return all.slice(i + 1); };
const hairOf = (style) => (g) => g.use(afterBrows({ style }));
const hatOf = (look) => (g) => g.use(afterBrows(look).filter((p) => p.mat !== 'hair'));

// ---------- new pieces
const S3 = (p) => mul(p, K), hc = (a, b, ra, rb, k) => cone(S3(a), S3(b), ra * K, rb * K, k * K), he = (p, r, k, R) => ell(S3(p), S3(r), R, k * K), headSpot = (p, R) => then(HX, xf(S3(p), R));
const strands = (x, y, z) => noise(x * 120, y * 14, z * 45) + 0.6 * noise(x * 45 + 9, y * 9, z * 22), shine = (x, y, z) => packed([0, 0, 0], 0.72 + 0.36 * noise(x * 95, y * 16, z * 40));
const hairCut = (front, back) => (x, y, z) => { const Y = y / K, Z = z / K, l = Z > 0.02 ? front - (0.09 - Z) * 0.35 : Z > -0.03 ? back + 0.035 + (Z + 0.03) / 0.05 * (front - 0.0245 - back - 0.035) : back + Math.max(0, (Z + 0.08) / 0.05) * 0.035; return (l - Y) * 0.7 * K; };
const shell = (grow) => he([0, 0.029, -0.014], [0.0835 + grow, 0.0985 + grow, 0.099 + grow], 0.02);
const hair = (f, lo, hi, amount = 0.0024, cell = 0.0034) => (g) => g.in('hair', () => g.sdf((x, y, z) => f(x, y, z) + amount * strands(x, y, z), [S3(lo), S3(hi)], cell, 'hair', { X: HX, colorAt: shine }));
const minOf = (...f) => (x, y, z) => Math.min(...f.map((q) => q(x, y, z))), maxOf = (...f) => (x, y, z) => Math.max(...f.map((q) => q(x, y, z)));
const buzz = maxOf(shell(0.0035).f, hairCut(0.066, -0.05));
const curls = (() => { const list = [shell(0.006)]; for (let i = 0; i < 90; i++) { const y = 1 - (i + 0.5) / 90 * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; list.push(he([Math.cos(a) * r * 0.092, 0.029 + y * 0.106, -0.014 + Math.sin(a) * r * 0.106], [0.0205, 0.019, 0.0205], 0.004)); } const f = blend(list), k = hairCut(0.056, -0.062); return (x, y, z) => Math.max(f(x, y, z), k(x, y, z) - 0.006); })();
const bob = (() => { const f = blend([shell(0.014), ...[-1, 1].flatMap((s) => [hc([s * 0.012, 0.118, 0.04], [s * 0.074, 0.045, 0.06], 0.018, 0.018, 0.02), hc([s * 0.076, 0.05, 0.045], [s * 0.09, -0.075, 0.04], 0.024, 0.031, 0.03), hc([s * 0.08, 0.0, -0.03], [s * 0.078, -0.085, -0.03], 0.036, 0.034, 0.03)]), hc([0, 0, -0.07], [0, -0.085, -0.068], 0.055, 0.044, 0.04)]), hole = he([0, -0.045, 0.08], [0.066, 0.112, 0.074], 0.01); return (x, y, z) => Math.max(f(x, y, z), -hole.f(x, y, z), (-0.112 * K - y) * 0.9); })();
const bun = (() => { const f = blend([shell(0.009), hc([-0.02, 0.1, 0.055], [0.055, 0.045, 0.078], 0.014, 0.008, 0.018), hc([-0.03, 0.1, 0.05], [-0.066, 0.03, 0.062], 0.013, 0.007, 0.018)]), k = hairCut(0.064, -0.05), ball = blend([he([0, 0.15, -0.05], [0.047, 0.042, 0.047], 0.01), hc([0, 0.115, -0.045], [0, 0.135, -0.05], 0.028, 0.028, 0.012)]); return (x, y, z) => Math.min(Math.max(f(x, y, z), k(x, y, z)), ball(x, y, z) + 0.003 * Math.sin((x + z + y * 0.6) * 220)); })();
const mohawk = (() => { const list = []; for (let i = 0; i < 9; i++) { const a = -1.15 + i * 0.36, r = 0.112; list.push(hc([0, 0.029 + Math.cos(a) * (r - 0.02), -0.014 - Math.sin(a) * (r - 0.015)], [0, 0.029 + Math.cos(a) * (r + 0.062 - Math.abs(i - 3.5) * 0.006), -0.014 - Math.sin(a) * (r + 0.05)], 0.022, 0.006, 0.014)); } const f = blend(list); return (x, y, z) => f(x * 1.15, y, z); })();
const beard = (() => { const f = blend([he([0, -0.045, 0.018], [0.0735, 0.076, 0.0765], 0.02), hc([0, -0.095, 0.05], [0, -0.108, 0.048], 0.027, 0.02, 0.03), hc([-0.078, 0.0, 0.0], [-0.068, -0.05, 0.02], 0.012, 0.018, 0.02), hc([0.078, 0.0, 0.0], [0.068, -0.05, 0.02], 0.012, 0.018, 0.02)]), hole = he([0, -0.062, 0.1], [0.027, 0.0155, 0.03], 0.01); return (x, y, z) => { const X = Math.abs(x) / K, Y = y / K, Z = z / K, top = X > 0.056 ? 0.004 : -0.042 + X * 0.2 + (X > 0.04 ? (X - 0.04) * 1.6 : 0); return Math.max(f(x, y, z), (Y - top) * 0.8 * K, -hole.f(x, y, z), (-0.035 - Z) * K, (0.0 - Z - 0.02 + (Y + 0.02) * 0.3) * 0.6); }; })();
const moustache = blend([hc([0, -0.0475, 0.0985], [-0.0165, -0.0485, 0.0955], 0.0062, 0.0062, 0.004), hc([-0.0165, -0.0485, 0.0955], [-0.036, -0.0555, 0.081], 0.0062, 0.0022, 0.004), hc([0, -0.0475, 0.0985], [0.0165, -0.0485, 0.0955], 0.0062, 0.0062, 0.004), hc([0.0165, -0.0485, 0.0955], [0.036, -0.0555, 0.081], 0.0062, 0.0022, 0.004)]);

function sunglasses(g) { g.use(afterBrows({ glasses: true })); for (const s of [-1, 1]) g.ball({ t: headSpot([s * 0.0325, -0.001, 0.0955]).t, R: mm(ry(s * 0.3), [mul([1, 0, 0], 1), mul([0, 1, 0], 0.86), mul([0, 0, 1], 0.16)]) }, 0.0245 * K, 'black', { rings: 10, segs: 18 }); }
function pixelGlasses(g) { const b = 0.0092 * K, rows = ['###############', '.#w#####.#w###.', '..#w###...#w##.'.slice(0, 15), '...###.....###.']; rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') g.box(headSpot([(x - 7) * 0.0092, 0.014 - y * 0.0092, 0.104]), [b / 2 + 0.0002, b / 2 + 0.0002, 0.003], c === 'w' ? 'white' : 'black', { r: 0.0004, color: packed(c === 'w' ? [1, 1, 1] : [0.02, 0.02, 0.025], 0) }); })); for (const s of [-1, 1]) g.box(headSpot([s * 0.082, 0.014, 0.05]), [0.0035, b / 2, 0.056 * K], 'black', { r: 0.0004, color: packed([0.02, 0.02, 0.025], 0) }); }
const white = packed([0.9, 0.87, 0.8], 0), gold = packed([1, 1, 1], 0), HAT = (p = [0, 0, 0], tilt = -0.1) => then(HX, xf(S3(add([0, 0.03, -0.014], p)), euler([tilt, 0, 0]))), k = (list) => list.map(([r, y]) => [r * K, y * K]);
function partyHat(g) { const X = HAT([0.012, 0.055, 0.0], -0.12); g.in('hat', (c) => g.lathe(X, k([[0.062, 0], [0.041, 0.055], [0.02, 0.11], [0.0005, 0.16]]), 'paper', { color: c, segs: 32 })); for (const [y, r] of [[0.028, 0.0525], [0.07, 0.0364], [0.108, 0.0215]]) g.lathe(X, k([[r + 0.0025, y - 0.006], [r - 0.002, y + 0.006]]), 'paper', { color: white, segs: 32 }); g.sdf((x, y, z) => Math.hypot(x, y, z) - 0.017 * K + 0.006 * noise(x * 200, y * 200, z * 200), [[-0.03, -0.03, -0.03], [0.03, 0.03, 0.03]], 0.003, 'knit', { X: then(X, xf([0, 0.162 * K, 0])), color: white }); }
function topHat(g) { const X = HAT([0, 0.047, 0], -0.1); g.in('hat', (c) => { g.lathe(X, k([[0.0001, 0.142], [0.088, 0.142], [0.0905, 0.139], [0.085, 0.08], [0.0835, 0.004], [0.09, 0.001], [0.13, 0.006], [0.137, 0.0035], [0.137, 0.0015], [0.13, 0.0005], [0.08, -0.004]]), 'velvet', { color: c, segs: 44 }); }); g.lathe(X, k([[0.0862, 0.008], [0.0872, 0.01], [0.0872, 0.034], [0.0862, 0.036]]), 'velvet', { color: packed([0.35, 0.03, 0.03], 0), segs: 44 }); }
function captain(g) {
  const X = HAT([0, 0.018, 0], -0.08); g.lathe(X, k([[0.0965, 0], [0.0985, 0.004], [0.1, 0.03], [0.0985, 0.034]]), 'cloth', { color: packed([0.02, 0.03, 0.07], 0), segs: 44 });
  g.sdf((x, y, z) => { const q = Math.hypot(x, z * 0.96), lift = 0.012 * (z > 0 ? z / (0.1 * K) : 0), e2 = Math.hypot(Math.max(0, q - 0.092 * K), (y - 0.052 * K - lift) * 0.9) - 0.026 * K; return Math.max(e2, 0.03 * K - y); }, [S3([-0.13, 0.02, -0.13]), S3([0.13, 0.1, 0.13])], 0.005, 'cloth', { X, color: white });
  g.sdf((x, y, z) => { const b = y + 0.004 + x * x * 2 + Math.max(0, z - 0.09 * K) * 0.35, plan = Math.max(Math.hypot(x / 0.088, (z - 0.07 * K) / 0.072) - K, -(z - 0.055 * K) / 0.08); return Math.max(plan * 0.07, Math.abs(b) - 0.003) * 0.8; }, [S3([-0.12, -0.06, 0.03]), S3([0.12, 0.04, 0.18])], 0.0036, 'rubber', { X, color: packed([0.012, 0.012, 0.016], 0) });
  const A = then(X, xf(S3([0, 0.042, 0.103]), rx(-0.12))); g.tube([[0, -0.013, 0], [0, 0.013, 0]], 0.0022, 'gold', { X: A, color: gold }); g.tube([[-0.007, 0.007, 0], [0.007, 0.007, 0]], 0.002, 'gold', { X: A, color: gold }); g.tube(Array.from({ length: 13 }, (_, i) => { const a = Math.PI + 0.25 + i / 12 * (Math.PI - 0.5); return [Math.cos(a) * 0.012, 0.0 + Math.sin(a) * 0.0125, 0]; }), 0.0022, 'gold', { X: A, color: gold }); g.tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * 6.283) * 0.0042, 0.0165 + Math.sin(i / 12 * 6.283) * 0.0042, 0]), 0.0019, 'gold', { X: A, color: gold, caps: false });
  g.tube(Array.from({ length: 21 }, (_, i) => { const a = 0.35 + i / 20 * (Math.PI - 0.7); return [Math.cos(a) * 0.101 * K, 0.008 * K, Math.sin(a) * 0.101 * K]; }), 0.003, 'gold', { X, color: gold });
}
function crown(g) {
  const X = HAT([0, 0.06, 0], -0.14), R = 0.083 * K, n = 7, at = (a, y, r = R) => [Math.sin(a) * r, y, Math.cos(a) * r]; g.sheet((u, v) => { const a = u * 6.2832, t = Math.abs(((u * n) % 1) - 0.5) * 2, h = 0.026 + 0.036 * (1 - t) ** 1.2; return at(a, v * h * K, R * (1 + 0.05 * v)); }, n * 10 + 1, 5, 'gold', { X, color: gold });
  for (const y of [0.002, 0.018]) g.tube(Array.from({ length: 41 }, (_, i) => at(i / 40 * 6.2832, y * K, R * 1.008)), 0.0028, 'gold', { X, color: gold, caps: false }); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832; g.ball(then(X, xf(at(a, 0.0655 * K, R * 1.05))), 0.0058, 'gold', { color: gold }); g.ball(then(X, xf(at(i / n * 6.2832, 0.0105 * K, R * 1.012))), 0.0062, 'ceramic', { color: packed(i % 2 ? [0.5, 0.01, 0.02] : [0.01, 0.12, 0.45], 0) }); }
}
function dragonHood(g) {
  const out = he([0, 0.02, -0.02], [0.112, 0.128, 0.128], 0.02), inside = he([0, 0.02, -0.018], [0.103, 0.119, 0.119], 0.02), hole = blend([he([0, 0.0, 0.1], [0.078, 0.088, 0.09], 0.02), he([0, -0.08, 0.09], [0.07, 0.07, 0.09], 0.05)]), low = hc([0, -0.06, -0.05], [0, -0.13, -0.055], 0.1, 0.085, 0.05);
  g.in('top', () => g.sdf((x, y, z) => Math.max(smin(out.f(x, y, z), low.f(x, y, z), 0.04), -Math.min(inside.f(x, y, z), low.f(x, y, z) + 0.011), -hole(x, y, z), (-0.15 * K - y)) + 0.0025 * noise(x * 22, y * 22, z * 22), [S3([-0.14, -0.17, -0.18]), S3([0.14, 0.17, 0.13])], 0.0045, 'cloth', { X: HX, colorAt: () => packed([0, 0, 0], 1) }));
  g.in('top2', (c) => { for (let i = 0; i < 5; i++) { const a = 0.55 - i * 0.55, y = 0.02 + Math.cos(a) * 0.124, z = -0.02 + Math.sin(a) * 0.124, s = [1, 1.25, 1.2, 1, 0.8][i]; g.sdf((x, yy, zz) => cone([0, -0.01, 0], [0, 0.034 * s, -0.006], 0.017 * s, 0.002).f(x * 1.7, yy, zz), [[-0.02, -0.03, -0.035], [0.02, 0.05, 0.035]], 0.004, 'cloth', { X: { t: headSpot([0, y, z]).t, R: rx(a - 0.0) }, color: c }); } for (const s of [-1, 1]) g.tube([[s * 0.062, 0.118, 0.012], [s * 0.078, 0.15, 0.0], [s * 0.083, 0.178, 0.012], [s * 0.078, 0.196, 0.032]].map(S3), (t) => 0.0145 * (1 - t * 0.86), 'cloth', { X: HX, color: c, segs: 10 }); });
  for (const s of [-1, 1]) { g.ball(headSpot([s * 0.052, 0.118, 0.056]), 0.021, 'ceramic', { color: packed([0.92, 0.9, 0.84], 0), rings: 10, segs: 16 }); g.ball(headSpot([s * 0.054, 0.12, 0.0705]), 0.0115, 'eye', { color: packed([0.01, 0.01, 0.012], 0), rings: 8, segs: 12 }); }
}
const body = (p, R) => ({ t: J.at(p), R: R ?? I3 });
function dragonBack(g) {
  g.in('top2', (c) => { for (let i = 0; i < 6; i++) { const s = [0.8, 1, 1.15, 1.15, 1, 0.85][i], y = 0.4 - i * 0.082, z = [-0.115, -0.128, -0.118, -0.106, -0.112, -0.135][i]; g.sdf((x, yy, zz) => cone([0, 0, 0.012], [0, 0.012, -0.036 * s], 0.02 * s, 0.002).f(x * 1.7, yy, zz), [[-0.02, -0.03, -0.05], [0.02, 0.035, 0.035]], 0.0042, 'cloth', { X: body([0, y, z]), color: c }); } });
  const pts = [[0, -0.03, -0.1], [0, -0.12, -0.21], [0.02, -0.26, -0.33], [0.06, -0.4, -0.43], [0.12, -0.5, -0.54], [0.17, -0.52, -0.66]], f = blend(pts.slice(1).map((p, i) => cone(pts[i], p, 0.075 - i * 0.0135, 0.075 - (i + 1) * 0.0135, 0.03))); g.in('top', () => g.sdf((x, y, z) => f(x, y, z) + 0.002 * noise(x * 24, y * 24, z * 24), [[-0.1, -0.6, -0.72], [0.24, 0.06, 0.0]], 0.007, 'cloth', { X: body([0, 0, 0]), colorAt: () => packed([0, 0, 0], 1) }));
  g.in('top2', (c) => pts.slice(1).forEach((p, i) => { const s = 0.95 - i * 0.13; g.sdf((x, y, z) => cone([0, 0, 0], [0, 0.04 * s, -0.01], 0.019 * s, 0.002).f(x * 1.7, y, z), [[-0.02, -0.03, -0.035], [0.02, 0.05, 0.03]], 0.0045, 'cloth', { X: body(add(p, [0, 0.058 - i * 0.011, 0.02]), rx(-0.5)), color: c }); }));
}
function bareArms(g) { g.in('skin', (c) => J.arms.forEach((a) => g.sdf(blend([cone(lerp(a.sh, a.el, 0.35), a.el, 0.046, 0.039, 0.02), cone(a.el, lerp(a.el, a.wr, 0.35), 0.039, 0.038, 0.03), cone(lerp(a.el, a.wr, 0.35), a.wr, 0.038, 0.025, 0.03)]), [[0, 1, 2].map((k2) => Math.min(a.sh[k2], a.wr[k2]) - 0.06), [0, 1, 2].map((k2) => Math.max(a.sh[k2], a.wr[k2]) + 0.06)], 0.0055, 'skin', { color: c }))); }
function bareLegs(g) { g.in('skin', (c) => J.legs.forEach((l) => g.sdf(blend([cone(lerp(l.hip, l.kn, 0.42), l.kn, 0.069, 0.053, 0.03), cone(l.kn, lerp(l.kn, l.an, 0.32), 0.051, 0.053, 0.03), cone(lerp(l.kn, l.an, 0.32), l.an, 0.053, 0.034, 0.04), ell(add(l.kn, [0, 0, 0.03]), [0.034, 0.04, 0.026], I3, 0.03)]), [[l.hip[0] - 0.12, 0.05, -0.12], [l.hip[0] + 0.12, 0.85, 0.24]], 0.0065, 'skin', { color: c }))); }
function shorts(g) {
  const legs = J.legs.map((l) => ({ ...l, u: norm(sub(l.kn, l.hip)), f: cone(l.hip, lerp(l.hip, l.kn, 0.9), 0.095, 0.092, 0.05) })), hips = blend([ell([0, -0.02, -0.014], [0.148, 0.1, 0.1]), cone([0, 0, 0], [0, 0.03, 0], 0.112, 0.108, 0.04)]), P = J.P;
  g.in('legs', (c) => g.sdf((x, y, z) => { let d = hips(x - P[0], y - P[1], z - P[2]) * 0.9, s = 1; for (const l of legs) { const t = dot(sub([x, y, z], l.hip), l.u); s = Math.min(s, Math.max(l.f.f(x, y, z), t - 0.27)); } d = smin(d, s, 0.05); return Math.max(d, y - P[1] + 0.045) + 0.004 * noise(x * 26, y * 14, z * 26); }, [[-0.26, 0.5, -0.18], [0.26, 0.95, 0.26]], 0.0066, 'denim', { color: c }));
}
function skirt(g) { g.in('legs', (c) => { const f = (grow) => (u, v) => { const a = u * 6.2832, r = 0.152 + 0.11 * v ** 0.7 + (0.0135 * Math.sin(a * 13) + 0.006 * Math.sin(a * 5 + 1)) * v + grow; return [Math.sin(a) * r, 0.915 - 0.335 * v, Math.cos(a) * r * (0.72 + 0.14 * v) - 0.005]; }; g.sheet(f(0), 105, 9, 'cloth', { color: c }); g.sheet(f(-0.004), 105, 9, 'cloth', { color: c }); }); }
function boots(g) {
  for (const l of J.legs) { const X = { t: add(l.an, rot(l.R, [0, -0.08, 0])), R: l.R }, f = blend([cone([0, 0.05, -0.03], [0, 0.047, 0.06], 0.046, 0.044), cone([0, 0.044, 0.06], [0, 0.038, 0.135], 0.046, 0.04, 0.03), cone([0, 0.06, -0.02], [0, 0.24, -0.03], 0.048, 0.06, 0.03)]);
    g.in('shoes', (c) => g.sdf((x, y, z) => Math.max(f(x, y, z), 0.022 - y, y - 0.232 + z * 0.1) + 0.0015 * noise(x * 30, y * 30, z * 30), [[-0.08, 0, -0.12], [0.08, 0.27, 0.2]], 0.0052, 'rubber', { X, color: c }));
    g.sdf((x, y, z) => { const h = clamp((z + 0.032) / 0.168), d = Math.hypot(x, z + 0.032 - 0.168 * h) - 0.05 + 0.005 * h; return Math.max(d, Math.abs(y - 0.015) - 0.015) - 0.002; }, [[-0.07, -0.006, -0.1], [0.07, 0.04, 0.21]], 0.005, 'rubber', { X, color: packed([0.022, 0.018, 0.015], 0) }); }
}
function backpack(g) {
  const f = (o, h, r, puff) => rbox(o, h, r, I3, 0.02, puff); g.in('extra', (c) => { const a = blend([f([0, 0.25, -0.185], [0.128, 0.165, 0.062], 0.05), f([0, 0.17, -0.25], [0.095, 0.075, 0.026], 0.024)]); g.sdf((x, y, z) => a(x, y, z) + 0.002 * noise(x * 25, y * 25, z * 25), [[-0.16, 0.05, -0.3], [0.16, 0.45, -0.1]], 0.0075, 'cloth', { X: body([0, 0, 0]), color: c }); g.tube([[0, 0.405, -0.16], [0, 0.445, -0.165], [0, 0.445, -0.2], [0, 0.405, -0.205]], 0.007, 'cloth', { X: body([0, 0, 0]), color: c }); });
  for (const s of [-1, 1]) g.tube([[s * 0.085, 0.4, -0.13], [s * 0.098, 0.468, -0.055], [s * 0.105, 0.475, 0.02], [s * 0.112, 0.4, 0.103], [s * 0.118, 0.29, 0.128], [s * 0.135, 0.17, 0.098], [s * 0.15, 0.1, 0.0], [s * 0.125, 0.09, -0.12]], 0.0125, 'cloth', { X: body([0, 0, 0]), color: packed([0.03, 0.03, 0.035], 0), segs: 8 }); g.tube([[-0.07, 0.232, -0.2785], [0.07, 0.232, -0.2785]], 0.003, 'steel', { X: body([0, 0, 0]), color: gold });
}
function scarf(g) { g.in('extra', (c) => { const ring = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.2832; ring.push([Math.cos(a) * 0.082, 0.492 - 0.026 * Math.sin(a) + 0.006 * Math.sin(a * 3), Math.sin(a) * 0.079]); } const f = blend([...ring.slice(1).map((p, i) => cone(ring[i], p, 0.034, 0.034, 0.012)), cone([0.04, 0.46, 0.105], [0.058, 0.36, 0.128], 0.03, 0.034, 0.02), cone([0.058, 0.36, 0.128], [0.066, 0.2, 0.126], 0.034, 0.036, 0.03)]); g.sdf((x, y, z) => f(x, y, z < 0.09 || y > 0.45 ? z : 0.12 + (z - 0.12) * 2.2) * 0.8 + 0.002 * Math.sin((x + y) * 190), [[-0.15, 0.13, -0.15], [0.15, 0.56, 0.18]], 0.006, 'knit', { X: body([0, 0, 0]), color: c }); }); }
function cape(g) {
  const at = (u, v, o = 0) => { const a = (u - 0.5) * 2, w = 0.155 + 0.13 * v + 0.012 * Math.sin(v * 5), fold = (0.018 * Math.sin(u * 28) + 0.01 * Math.sin(u * 13 + 1)) * (0.15 + v); return J.at([a * w, 0.462 - 0.95 * v - 0.02 * a * a * (1 - v), -0.062 - 0.075 * Math.min(1, v * 4) ** 0.6 - 0.085 * v + 0.075 * a * a * (1 - v * 0.55) + fold + o]); };
  for (const o of [0, -0.004]) g.sheet((u, v) => at(o ? 1 - u : u, v, o), 60, 22, 'velvet', { colorAt: (u, v) => packed([0.012 + 0.02 * v, 0.014 + 0.012 * v, 0.06 + 0.1 * v], 0) });
  for (let i = 0; i < 46; i++) { const u = 0.05 + 0.9 * rnd(i, 1), v = 0.08 + 0.88 * rnd(i, 2), r = 0.0026 + 0.0034 * rnd(i, 3) ** 3; g.ball({ t: at(u, v, -0.006), R: I3 }, r, 'starlight', { color: gold, rings: 3, segs: 6 }); }
  g.tube([-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map((s) => J.at([s * 0.125, 0.475 - 0.022 * (1 - s * s) * 2, -0.035 + 0.128 * (1 - s * s) ** 0.5])), 0.0065, 'gold', { color: gold }); g.ball(body([0, 0.425, 0.1]), 0.0145, 'gold', { color: gold });
}
function bell(g) { const ring = Array.from({ length: 29 }, (_, i) => { const a = i / 28 * 6.2832; return J.at([Math.cos(a) * 0.077, 0.497 - 0.034 * Math.sin(a), Math.sin(a) * 0.076]); }); g.tube(ring, 0.0115, 'velvet', { color: packed([0.45, 0.015, 0.02], 0), caps: false, segs: 10 }); const B = body([0, 0.408, 0.108]); g.lathe(B, [[0.0001, 0.046], [0.008, 0.046], [0.02, 0.038], [0.024, 0.018], [0.03, 0.002], [0.032, -0.002], [0.028, -0.003]], 'gold', { color: gold, segs: 28 }); g.ball(then(B, xf([0, -0.006, 0])), 0.0095, 'brass', { color: gold }); g.tube([[0, 0.05, 0], [0, 0.062, -0.006]], 0.004, 'gold', { X: B, color: gold }); }

// ---------- every piece: how it is made, and which bones move it
const shirts = { tee: { short: true }, shirt: {}, sweater: { topMat: 'knit', loose: true }, hoodie: { hood: true, loose: true, over: true } };
export const PIECES = {
  ...Object.fromEntries(Object.entries(shirts).flatMap(([name, look]) => [[`top-${name}`, ['top', topOf(look), 0.0019]], [`top-${name}-curvy`, ['top', topOf({ ...look, chest: true }), 0.0019]]])), 'top-dragon-back': ['chest', dragonBack, 0.0016],
  'legs-jeans': ['legs', (g) => g.use(take({}).filter((p) => p.slot === 'legs')), 0.0019], 'legs-wide': ['legs', (g) => g.use(take({ wide: true }).filter((p) => p.slot === 'legs')), 0.0019], 'legs-shorts': ['legs', shorts, 0.0018], 'legs-skirt': ['skirt', skirt, 0.0009], 'legs-bare': ['legs', bareLegs, 0.0014], 'arms-bare': ['top', bareArms, 0.0014],
  'shoes-sneakers': ['foot', (g) => { const all = take({}), i = legsAt(all); g.use(all.slice(i + 1, all.findIndex((p) => p.mat === 'skin')).filter((p) => p.slot !== 'legs')); }, 0.0008], 'shoes-boots': ['foot', boots, 0.0009], 'shoes-socks': ['foot', (g) => { const all = take({ socks: '#cccccc' }); g.use(all.filter((p) => p.slot === 'shoes')); }, 0.0008],
  ...Object.fromEntries([0, 1].flatMap((i) => [[`hand${i}`, ['hand', handOf(i, 0.4), 0.0009]], [`fist${i}`, ['hand', handOf(i, 1.3), 0.0009]]])),
  'face-calm': ['head', faceOf({}), 0.0008], 'face-blink': ['head', faceOf({ eyes: 'shut' }), 0.0008], 'face-talk': ['head', faceOf({ mouth: 0.45, smile: 0.5 }), 0.0008], 'face-laugh': ['head', faceOf({ eyes: 'happy', smile: 1.15, mouth: 0.85 }), 0.0008], 'face-ouch': ['head', faceOf({ eyes: 'shut', smile: -0.7, mouth: 0.95 }), 0.0008],
  lids: ['head', lidsOf(false), 0.0002], 'lids-long': ['head', lidsOf(true), 0.0002], brows: ['head', browsOf(false, 0.35), 0.0003], 'brows-long': ['head', browsOf(true, 0.35), 0.0003],
  'hair-buzz': ['head', hair(buzz, [-0.12, -0.08, -0.14], [0.12, 0.15, 0.12], 0.0008, 0.004), 0.0008], 'hair-short': ['head', hairOf('short'), 0.0015], 'hair-messy': ['head', hairOf('messy'), 0.0015], 'hair-pony': ['head', hairOf('pony'), 0.0015], 'hair-long': ['head', hairOf('long'), 0.0018], 'hair-afro': ['head', hairOf('afro'), 0.0026], 'hair-curls': ['head', hair(curls, [-0.14, -0.1, -0.16], [0.14, 0.18, 0.14], 0.0012, 0.004), 0.0018], 'hair-bob': ['head', hair(bob, [-0.14, -0.14, -0.15], [0.14, 0.17, 0.13], 0.0024, 0.0044), 0.001], 'hair-bun': ['head', hair(bun, [-0.12, -0.08, -0.15], [0.12, 0.21, 0.12], 0.0022, 0.0038), 0.0009], 'hair-mohawk': ['head', (g) => { hair(buzz, [-0.12, -0.08, -0.14], [0.12, 0.15, 0.12], 0.0004, 0.0045)(g); hair(mohawk, [-0.04, -0.12, -0.21], [0.04, 0.24, 0.16], 0.0024, 0.0036)(g); }, 0.0009],
  'beard-short': ['head', hair(beard, [-0.11, -0.15, -0.05], [0.11, 0.02, 0.12], 0.0014, 0.0034), 0.0008], 'beard-moustache': ['head', hair(moustache, [-0.05, -0.075, 0.06], [0.05, -0.03, 0.12], 0.0008, 0.0024), 0.0005],
  'glasses-round': ['head', (g) => g.use(afterBrows({ glasses: true })), 0.0003], 'glasses-sun': ['head', sunglasses, 0.0003], 'glasses-pixel': ['head', pixelGlasses, 0.0002],
  'hat-cap': ['head', hatOf({ style: 'cap', hat: '#888888' }), 0.0008], 'hat-beanie': ['head', hatOf({ style: 'beanie', hat: '#888888' }), 0.0016], 'hat-headphones': ['head', hatOf({ phones: '#888888' }), 0.0005], 'hat-party': ['head', partyHat, 0.0005], 'hat-tophat': ['head', topHat, 0.0005], 'hat-captain': ['head', captain, 0.0006], 'hat-crown': ['head', crown, 0.0004], 'hat-dragonhood': ['head', dragonHood, 0.0014],
  'extra-backpack': ['chest', backpack, 0.001], 'extra-scarf': ['chest', scarf, 0.001], 'extra-cape': ['cape', cape, 0.0008], 'extra-bell': ['chest', bell, 0.0005],
};

// ---------- which bones a corner belongs to
const trunk = blend([cone([0, -0.06, 0], [0, 0.12, 0], 0.172, 0.142), cone([0, 0.12, 0], [0, 0.31, 0], 0.14, 0.158, 0.06), cone([-0.09, 0.385, 0], [0.09, 0.385, 0], 0.088, 0.088, 0.09), cone([0, 0.42, 0], [0, 0.5, 0], 0.078, 0.064, 0.05)]), fromBody = (p) => sub(p, J.P);
const upTo = (list) => { const all = list.filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = all.reduce((s, [, w]) => s + w, 0); return all.map(([b, w]) => [b, w / sum]); };
const RULES = {
  head: (p) => { const y = (p[1] - J.headAt[1]) / K, z = (p[2] - J.headAt[2]) / K, w = y < -0.08 ? soft(-0.16, -0.095, y + (z > 0.02 ? 0.06 : 0)) : 1; return [[HEAD, w], [TORSO, 1 - w]]; },
  chest: () => [[TORSO, 1]], cape: (p) => { const y = J.P[1] - p[1], w = soft(-0.1, 0.5, y) * 0.55, right = soft(-0.12, 0.12, p[0]); return [[TORSO, 1 - w], [THIGH, w * (1 - right)], [THIGH + 1, w * right]]; },
  top: (p) => { const q = fromBody(p), i = p[0] > 0 ? 1 : 0, a = J.arms[i], up = cone(a.sh, a.el, 0.063, 0.052).f(...p), low = cone(a.el, a.wr, 0.052, 0.037).f(...p), d = trunk(q[0], q[1], q[2] / 0.7) * 0.82, arm = soft(-0.03, 0.05, d - Math.min(up, low)), fore = soft(-0.045, 0.045, dot(sub(p, a.el), norm(sub(a.wr, a.sh)))), thigh = soft(0.0, 0.12, -q[1]) * 0.45 * (1 - arm), right = soft(-0.09, 0.09, p[0]); return [[TORSO, 1 - arm - thigh], [UPPER + i, arm * (1 - fore)], [LOWER + i, arm * fore], [THIGH, thigh * (1 - right)], [THIGH + 1, thigh * right]]; },
  legs: (p) => { const i = p[0] > 0 ? 1 : 0, l = J.legs[i], u = norm(sub(l.kn, l.hip)), t = dot(sub(p, l.hip), u), thigh = soft(-0.05, 0.1, t + Math.abs(p[0] - J.P[0]) * 0.25), knee = soft(-0.05, 0.05, l.kn[1] - p[1]), other = i ? 0 : 1, mid = thigh * 0.5 * (1 - soft(0, 0.05, Math.abs(p[0]))) * (1 - soft(0.06, 0.2, t)); return [[TORSO, 1 - thigh], [THIGH + i, (thigh - mid) * (1 - knee)], [THIGH + other, mid], [SHIN + i, (thigh - mid) * knee]]; },
  skirt: (p) => { const t = soft(-0.01, 0.15, 0.9 - p[1]) * 0.98, right = soft(-0.11, 0.11, p[0]); return [[TORSO, 1 - t], [THIGH, t * (1 - right)], [THIGH + 1, t * right]]; },
  foot: (p) => { const i = p[0] > 0 ? 1 : 0, w = soft(0.09, 0.15, p[1]); return [[FOOT + i, 1 - w], [SHIN + i, w]]; },
  hand: (p) => { const i = p[0] > 0 ? 1 : 0, a = J.arms[i], w = soft(-0.03, 0.02, dot(sub(p, a.wr), a.d)); return [[HAND + i, w], [LOWER + i, 1 - w]]; },
};
export const weightsOf = (rule, p) => upTo(RULES[rule](p));
