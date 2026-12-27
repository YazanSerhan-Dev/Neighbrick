// The living room. x goes right, y up, z towards the camera. All in metres.
import { add, mul, norm, mm, ry, rx, rz, euler, xf, on, then, along, rbox, blend, noise, rnd, I3 } from './geo.mjs';
import { cat } from './person.mjs';

export const W = 7.4, D = 4.7, HI = 3.0, WIN = { x: -0.05, w: 2.7, y0: 0.92, y1: 2.42 };
const at = (x, y, z, yaw = 0) => xf([x, y, z], ry(yaw));

export const LOOKS = {
  YOU: { skin: '#e0ae8b', hair: '#2c1d17', style: 'messy', top: '#d9a441', hood: true, loose: true, over: true, legs: '#3b4a63', shoes: '#b8453a', eyes: '#4a3020' },
  LEO: { skin: '#8a5a3c', hair: '#17110f', style: 'cap', hat: '#b9412f', top: '#33598f', loose: true, shirt: '#e8e2d6', legs: '#77705f', shoes: '#33343a', beard: true, eyes: '#2e1c12' },
  MIA: { skin: '#e3b494', hair: '#8f3f22', style: 'pony', top: '#3d8078', topMat: 'knit', loose: true, legs: '#2c2d3a', shoes: '#e6e0d4', glasses: true, lash: true, slim: true, chest: true, eyes: '#3f6b4a', lips: '#b5534e' },
  NORA: { skin: '#6b422c', hair: '#1d1310', style: 'afro', top: '#e8704a', short: true, legs: '#4d5f8c', wide: true, shoes: '#f0ebe0', phones: '#3fc7c0', lash: true, slim: true, chest: true, eyes: '#2a180f', lips: '#8f3a34' },
  SAM: { skin: '#d3a07a', hair: '#5a3a25', style: 'beanie', hat: '#6f8a45', top: '#ece3d2', stripes: '#a8483a', legs: '#4a6a93', shoes: '#4b3a30', eyes: '#4a6a7a' },
  ZOE: { skin: '#e4b594', hair: '#c4924e', style: 'long', top: '#7d6fb3', topMat: 'knit', loose: true, legs: '#454a59', socks: '#e8d8c0', lash: true, slim: true, chest: true, eyes: '#3f6f92', lips: '#c06560' },
  MAX: { skin: '#cf9d78', hair: '#231a18', style: 'short', top: '#b5677c', legs: '#4b4f5c', socks: '#d9d4c8', eyes: '#3a2418' },
};

// Where the big things stand
export const SOFA = at(1.12, 0, 2.05, -0.6), TV = at(-1.62, 0, 2.15, 0.98), CHAIR = at(2.62, 0, 3.02, -0.52), SIDEBOARD = at(2.52, 0, 0.27), EASEL = at(-1.62, 0, 0.64, 0.5), LAMP = [3.38, 0, 1.75], GLOBE = [0.35, 2.36, 2.0];

export const plantLeaf = (g, base, dir, L, w, color, droop = 0.5) => { const d = norm(dir), side = norm([d[2], 0, -d[0]].map((v) => v + 1e-4)), f = (u, v) => { const t = v, a = (u - 0.5) * 2, wd = w * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06) ** 0.8) * a, p = add(base, add(mul(d, L * t), [0, -droop * L * t * t, 0])); return add(p, add(mul(side, wd), [0, Math.abs(a) * w * 0.28 * Math.sin(Math.PI * t), 0])); }; g.sheet(f, 7, 10, 'leaf', { colorAt: (u) => Math.abs(u - 0.5) < 0.09 ? '#a9c47e' : color }); };
export const GREENS = ['#3f6b35', '#4d7d3c', '#5a8a45', '#34592f'];
export const book = (g, X, w, h, d, color) => g.box(then(X, xf([w / 2, h / 2, 0])), [w / 2 - 0.0008, h / 2, d / 2], 'paper', { color, r: 0.002 });
export const mug = (g, X, color, full = true) => { g.lathe(X, [[0.0001, 0], [0.034, 0], [0.04, 0.006], [0.041, 0.09], [0.038, 0.092], [0.0365, 0.088], [0.0355, 0.012], [0.0001, 0.01]], 'ceramic', { color }); const p = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + i / 14 * Math.PI; p.push([0.039 + Math.cos(a) * 0.026, 0.047 + Math.sin(a) * 0.028, 0]); } g.tube(p, 0.0052, 'ceramic', { X, color }); if (full) g.lathe(X, [[0.0001, 0.077], [0.0368, 0.077]], 'coffee'); };
export const frame = (g, X, w, h, tex, mat = 'walnut') => { for (const [x, y, a, b] of [[0, h / 2 + 0.012, w / 2 + 0.024, 0.012], [0, -h / 2 - 0.012, w / 2 + 0.024, 0.012], [w / 2 + 0.012, 0, 0.012, h / 2], [-w / 2 - 0.012, 0, 0.012, h / 2]]) g.box(then(X, xf([x, y, 0.014])), [a, b, 0.014], mat, { r: 0.003 }); g.picture(then(X, xf([0, 0, 0.012])), w, h, tex); g.picture; };

export const DOOR = { x0: -3.3, x1: -2.45, h: 2.05 };
/** A way out: a frame, and a piece of hallway with a lamp behind it. X is on the floor in the middle, facing the room. */
export function doorway(g, X, w, h) {
  for (const s of [-1, 1]) g.box(then(X, xf([s * (w / 2 + 0.035), h / 2 + 0.03, -0.08])), [0.035, h / 2 + 0.03, 0.115], 'trim', { r: 0.008 }); g.box(then(X, xf([0, h + 0.035, -0.08])), [w / 2 + 0.07, 0.035, 0.115], 'trim', { r: 0.008 });
  g.box(then(X, xf([0, -0.05, -1.0])), [w / 2 + 0.5, 0.0499, 0.85], 'floor', { r: 0.001 }); g.box(then(X, xf([0, 1.25, -1.75])), [w / 2 + 0.5, 1.3, 0.04], 'hall', { r: 0.001 }); g.box(then(X, xf([0, 2.42, -1.0])), [w / 2 + 0.5, 0.04, 0.82], 'ceiling', { r: 0.001 }); for (const s of [-1, 1]) g.box(then(X, xf([s * (w / 2 + 0.46), 1.25, -1.0])), [0.04, 1.3, 0.8], 'hall', { r: 0.001 });
  g.box(then(X, xf([0, 0.07, -1.7])), [w / 2 + 0.5, 0.07, 0.012], 'trim', { r: 0.004 }); g.ball(then(X, xf(HALL)), 0.07, 'globe');
}
export const HALL = [0.2, 2.2, -0.9];
export const hallLamp = (X) => ({ kind: 0, p: on(X, HALL), r: 0.071, e: [30, 19, 10.5], area: Math.PI * 0.071 * 0.071 * 4 });
/** The face of a clock. The app draws the hands, so it tells the real time. */
function clock(g, X) { g.lathe({ t: on(X, [0, 0, 0.002]), R: mm(X.R, rx(Math.PI / 2)) }, [[0.158, 0], [0.16, 0.03], [0.148, 0.034], [0.146, 0.018], [0.0001, 0.018]], 'walnut', { segs: 56 }); g.lathe({ t: on(X, [0, 0, 0.0205]), R: mm(X.R, rx(Math.PI / 2)) }, [[0.146, 0], [0.0001, 0.0001]], 'paper', { color: '#f4ead6', segs: 56 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, k = i % 3 ? 0.007 : 0.014; g.box(then(X, xf([Math.sin(a) * 0.122, Math.cos(a) * 0.122, 0.0215], rz(-a))), [0.0028, k, 0.0008], 'paper', { color: '#4a3a30', r: 0.0005 }); } }
function coats(g) { const X = at(-3.54, 1.62, 0.0); g.box(then(X, xf([0, 0, 0.012])), [0.13, 0.04, 0.012], 'oak', { r: 0.004 }); for (const [x, c, l] of [[-0.07, '#4d6a55', 0.62], [0.06, '#8d4a3c', 0.5]]) { g.tube([[x, 0, 0.02], [x, -0.005, 0.06], [x, 0.02, 0.07]], 0.006, 'brass', { X }); g.sheet((u, v) => { const a = (u - 0.5) * 2.6, r = 0.03 + 0.085 * Math.min(1, v * 2.2) ** 0.6 + 0.008 * Math.sin(u * 19) * v; return [x + Math.sin(a) * r, 0.0 - v * l, 0.03 + Math.cos(a) * r * 0.75]; }, 40, 30, 'velvet', { X, color: c }); } }

export const PARTS = {
  shell(g) {
    g.box(at(0, -0.05, D / 2 + 1), [W / 2 + 0.2, 0.05, D / 2 + 1.2], 'floor', { r: 0.001 });
    g.box(at(0, HI + 0.05, D / 2 + 1), [W / 2 + 0.2, 0.05, D / 2 + 1.2], 'ceiling', { r: 0.001 });
    for (const s of [-1, 1]) g.box(at(s * (W / 2 + 0.05), HI / 2, D / 2 + 1), [0.05, HI / 2, D / 2 + 1.2], 'wall', { r: 0.001 });
    const l = WIN.x - WIN.w / 2, r = WIN.x + WIN.w / 2;
    const { x0, x1, h: dh } = DOOR; for (const [a, b, y0, y1] of [[-W / 2, x0, 0, HI], [x1, l, 0, HI], [x0, x1, dh, HI]]) g.box(at((a + b) / 2, (y0 + y1) / 2, -0.09), [(b - a) / 2, (y1 - y0) / 2, 0.09], 'wall', { r: 0.0005 });
    doorway(g, xf([(x0 + x1) / 2, 0, 0]), x1 - x0, dh); g.box(at((W / 2 + r) / 2, HI / 2, -0.09), [(W / 2 - r) / 2, HI / 2, 0.09], 'wall', { r: 0.0005 });
    g.box(at(WIN.x, WIN.y0 / 2, -0.09), [WIN.w / 2, WIN.y0 / 2, 0.09], 'wall', { r: 0.0005 }); g.box(at(WIN.x, (HI + WIN.y1) / 2, -0.09), [WIN.w / 2, (HI - WIN.y1) / 2, 0.09], 'wall', { r: 0.0005 });
    // Skirting, wooden panels, a rail and a cornice
    for (const [a, b] of [[-W / 2, DOOR.x0 - 0.075], [DOOR.x1 + 0.075, W / 2]]) { const m = (a + b) / 2, q = (b - a) / 2; g.box(at(m, 0.07, 0.012), [q, 0.07, 0.012], 'trim', { r: 0.006 }); g.box(at(m, 0.82, 0.014), [q, 0.022, 0.016], 'trim', { r: 0.008 }); g.box(at(m, 0.47, 0.004), [q, 0.34, 0.004], 'trim'); } g.box(at(0, HI - 0.05, 0.03), [W / 2, 0.05, 0.03], 'trim', { r: 0.02 }); g.box(at(0, HI - 0.12, 0.012), [W / 2, 0.02, 0.012], 'trim', { r: 0.008 });
    
    for (let x = -1.9; x < 3.5; x += 0.76) { for (const [a, b, c, d] of [[0, 0.75, 0.31, 0.011], [0, 0.21, 0.31, 0.011], [-0.3, 0.48, 0.011, 0.28], [0.3, 0.48, 0.011, 0.28]]) g.box(at(x + a, b, 0.012), [c, d, 0.009], 'trim', { r: 0.006 }); }
    for (const s of [-1, 1]) { const X = xf([s * (W / 2 - 0.012), 0, D / 2 + 0.5]); g.box(then(X, xf([0, 0.07, 0])), [0.012, 0.07, D / 2 + 0.6], 'trim', { r: 0.006 }); g.box(then(X, xf([0, 0.82, 0])), [0.016, 0.022, D / 2 + 0.6], 'trim', { r: 0.008 }); g.box(then(X, xf([0.008, 0.47, 0])), [0.006, 0.34, D / 2 + 0.6], 'trim'); for (let z = -2.6; z < 2.8; z += 0.76) for (const [a, b, c, d] of [[0, 0.75, 0.31, 0.011], [0, 0.21, 0.31, 0.011], [-0.3, 0.48, 0.011, 0.28], [0.3, 0.48, 0.011, 0.28]]) g.box(then(X, xf([0, b, z + a])), [0.012, d, c], 'trim', { r: 0.006 }); g.box(xf([s * (W / 2 - 0.03), HI - 0.05, D / 2 + 0.5]), [0.03, 0.05, D / 2 + 0.6], 'trim', { r: 0.02 }); }
  },
  window(g) {
    const { x, w, y0, y1 } = WIN, h = y1 - y0, cy = (y0 + y1) / 2;
    for (const [a, b, c, d] of [[0, h / 2 + 0.05, w / 2 + 0.1, 0.05], [w / 2 + 0.05, 0, 0.05, h / 2], [-w / 2 - 0.05, 0, 0.05, h / 2]]) g.box(at(x + a, cy + b, 0.02), [c, d, 0.02], 'trim', { r: 0.008 });
    g.box(at(x, y0 - 0.02, 0.06), [w / 2 + 0.14, 0.02, 0.1], 'trim', { r: 0.01 });
    for (const [a, b, c, d] of [[0, h / 2 - 0.025, w / 2, 0.025], [0, -h / 2 + 0.03, w / 2, 0.03], [w / 2 - 0.025, 0, 0.025, h / 2], [-w / 2 + 0.025, 0, 0.025, h / 2], [-w / 6, 0, 0.022, h / 2], [w / 6, 0, 0.022, h / 2], [0, 0.32, w / 2, 0.013]]) g.box(at(x + a, cy + b, -0.08), [c, d, 0.028], 'trim', { r: 0.006 });
    g.box(at(x, cy, -0.085), [w / 2, h / 2, 0.002], 'glass', { r: 0.0005 });
    g.picture(at(x - 0.02, 1.62, -3.6), 4.7, 2.7, 'city');
    // Curtains
    g.tube([[x - w / 2 - 0.62, 2.66, 0.13], [x + w / 2 + 0.62, 2.66, 0.13]], 0.014, 'brass'); for (const s of [-1, 1]) g.ball(at(x + s * (w / 2 + 0.64), 2.66, 0.13), 0.032, 'brass');
    for (const s of [-1, 1]) { const x0 = x + s * (w / 2 + 0.55), wide = 0.5, f = (u, v) => { const y = 2.66 - v * 2.6, tie = Math.exp(-(((y - 1.12) / 0.33) ** 2)), ww = wide * (1 - 0.5 * tie), a = u * 15 * Math.PI, amp = 0.034 * (0.45 + 0.75 * Math.min(1, v * 3)) * (1 - 0.45 * tie); return [x0 - s * (u * ww - 0.02) + 0.01 * Math.sin(v * 9 + u * 5), y, 0.13 + Math.sin(a + 0.35 * Math.sin(v * 5)) * amp + 0.012 * noise(u * 6, v * 5, 2 + s)]; };
      g.sheet(f, 240, 60, 'velvet', { color: '#a35c44' }); const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 2 * Math.PI; p.push([x0 - s * (0.12 + Math.cos(a) * 0.15), 1.12 + Math.cos(a) * s * 0.02, 0.13 + Math.sin(a) * 0.055]); } g.tube(p, 0.013, 'cloth', { color: '#d9a853', caps: false });
      for (let i = 0; i < 9; i++) { const q = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * Math.PI; q.push([x0 - s * i * 0.058, 2.655 + Math.cos(a) * 0.024, 0.13 + Math.sin(a) * 0.024]); } g.tube(q, 0.0035, 'brass', { caps: false, segs: 6 }); } }
    // On the sill
    const pot = at(x + 1.06, y0, 0.06); g.lathe(pot, [[0.0001, 0], [0.045, 0], [0.058, 0.1], [0.062, 0.1], [0.062, 0.115], [0.05, 0.115], [0.048, 0.1], [0.0001, 0.098]], 'ceramic', { color: '#d8cbb5' }); for (let i = 0; i < 16; i++) { const a = i * 2.4; plantLeaf(g, on(pot, [Math.cos(a) * 0.015, 0.1, Math.sin(a) * 0.015]), [Math.cos(a) * 0.5, 1.1 - (i % 4) * 0.2, Math.sin(a) * 0.5], 0.15 + (i % 3) * 0.04, 0.02, GREENS[i % 4], 0.35); }
    let bx = x + 0.42; [['#a8483a', 0.028, 0.2], ['#e3d6bd', 0.02, 0.185], ['#33506b', 0.034, 0.215], ['#c9963f', 0.024, 0.19]].forEach(([c, bw, bh]) => { book(g, at(bx, y0, 0.05), bw, bh, 0.13, c); bx += bw; });
  },
  lights(g) {
    // The paper globe
    g.ball(xf(GLOBE), 0.205, 'globe', { rings: 32, segs: 48 }); g.tube([[GLOBE[0], GLOBE[1] + 0.2, GLOBE[2]], [GLOBE[0], HI, GLOBE[2]]], 0.004, 'black'); g.lathe(at(GLOBE[0], HI - 0.03, GLOBE[2]), [[0.0001, 0], [0.05, 0], [0.055, 0.03]], 'brass');
    // Little bulbs under the ceiling
    const line = []; for (let i = 0; i <= 160; i++) { const x = -3.62 + i / 160 * 7.24, k = (i / 160 * 5) % 1; line.push([x, 2.86 - 0.2 * Math.sin(k * Math.PI) , 0.16]); }
    g.tube(line, 0.004, 'black', { segs: 6 }); for (let i = 4; i < 160; i += 8) { const p = line[i]; g.lathe(xf(add(p, [0, -0.028, 0])), [[0.01, 0], [0.011, 0.024], [0.0001, 0.026]], 'black', { segs: 12 }); g.lathe(xf(add(p, [0, -0.072, 0])), [[0.0001, 0], [0.012, 0.004], [0.019, 0.018], [0.016, 0.034], [0.009, 0.046]], 'bulb', { segs: 16 }); }
    // Standing lamp
    const X = xf(LAMP); g.lathe(X, [[0.0001, 0.022], [0.15, 0.02], [0.155, 0.01], [0.15, 0]].reverse(), 'brass'); g.tube([[0, 0.02, 0], [0, 1.52, 0]], 0.011, 'brass', { X }); g.lathe(X, [[0.235, 1.38], [0.16, 1.7]], 'shade', { segs: 64 }); g.ball(then(X, xf([0, 1.53, 0])), 0.04, 'globe');
    for (const [r, y] of [[0.235, 1.38], [0.16, 1.7]]) { const p = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * 2 * Math.PI; p.push([Math.cos(a) * r, y, Math.sin(a) * r]); } g.tube(p, 0.0045, 'cloth', { X, color: '#d9bc8a', caps: false, segs: 6 }); }
  },
  sofa(g) {
    const c = '#b0623f', wr = (x, y, z) => 0.004 * noise(x * 9, y * 9, z * 9) + 0.0018 * noise(x * 26, y * 26, z * 26), put = (prims, box, o = {}) => { const f = blend(prims); g.sdf((x, y, z) => f(x, y, z) + wr(x, y, z), box, 0.0105, o.mat ?? 'velvet', { X: SOFA, color: o.color ?? c }); };
    put([rbox([0, 0.23, 0], [0.96, 0.09, 0.43], 0.03)], [[-1.02, 0.1, -0.5], [1.02, 0.36, 0.5]]);
    put([rbox([0, 0.52, -0.37], [0.98, 0.31, 0.09], 0.07, rx(-0.1))], [[-1.06, 0.12, -0.6], [1.06, 0.95, -0.2]]);
    for (const s of [-1, 1]) { put([rbox([s * 1.0, 0.37, 0], [0.105, 0.235, 0.45], 0.075)], [[s * 1.0 - 0.15, 0.08, -0.52], [s * 1.0 + 0.15, 0.66, 0.52]]); put([rbox([s * 0.445, 0.385, 0.05], [0.437, 0.075, 0.41], 0.055, I3, 0.01, 0.028)], [[s * 0.445 - 0.5, 0.26, -0.42], [s * 0.445 + 0.5, 0.52, 0.52]]); put([rbox([s * 0.445, 0.66, -0.235], [0.425, 0.21, 0.085], 0.075, mm(rx(-0.2), I3), 0.01)], [[s * 0.445 - 0.5, 0.38, -0.46], [s * 0.445 + 0.5, 0.95, 0.0]]); for (const z of [-0.36, 0.36]) g.lathe(then(SOFA, xf([s * 0.93, 0, z])), [[0.0001, 0], [0.016, 0], [0.026, 0.145]], 'walnut', { segs: 20 }); }
    const pil = (X, col, h) => { const f = (x, y, z) => { const b = 0.062 * Math.sqrt(Math.max(0, 1 - (x / h) ** 2)) * Math.sqrt(Math.max(0, 1 - (y / h) ** 2)); return Math.max((Math.abs(z) - 0.008 - b) * 0.55, Math.abs(x) - h + 0.02 * (1 - (y / h) ** 2), Math.abs(y) - h + 0.02 * (1 - (x / h) ** 2)) + 0.003 * noise(x * 16, y * 16, z * 16); }; g.sdf(f, [[-h - 0.03, -h - 0.03, -0.1], [h + 0.03, h + 0.03, 0.1]], 0.008, 'knit', { X: then(SOFA, X), color: col }); };
    pil(xf([-0.8, 0.66, 0.03], euler([-0.32, 0.45, 0.12])), '#e2d3b4', 0.2); pil(xf([0.8, 0.66, 0.02], euler([-0.35, -0.4, -0.14])), '#2f6f73', 0.2);
    // A blanket over the arm
    g.sheet((u, v) => { const a = (v - 0.5) * 1.15, r = 0.125, x = Math.abs(a) < 0.2 ? Math.sin(a / 0.2 * Math.PI / 2) * r : Math.sign(a) * r, y = Math.abs(a) < 0.2 ? 0.612 + Math.cos(a / 0.2 * Math.PI / 2) * 0.02 : 0.612 - (Math.abs(a) - 0.2) * (a < 0 ? 0.42 : 1); return [1.0 + x + 0.006 * Math.sin(u * 22) * Math.min(1, Math.abs(a) * 3), y, 0.02 + (u - 0.5) * 0.42 + 0.01 * Math.sin(v * 8)]; }, 60, 60, 'knit', { X: SOFA, colorAt: (u, v) => (Math.floor(v * 22) % 5 === 0 ? '#c98a3a' : Math.floor(u * 14) % 7 === 0 ? '#e7d9bd' : '#efe4cd') });
  },
  armchair(g) {
    const c = '#d8b06a', wr = (x, y, z) => 0.003 * noise(x * 11, y * 11, z * 11) + 0.0025 * noise(x * 70, y * 70, z * 70), put = (prims, box) => { const f = blend(prims); g.sdf((x, y, z) => f(x, y, z) + wr(x, y, z), box, 0.0095, 'velvet', { X: CHAIR, color: c }); };
    put([rbox([0, 0.24, 0], [0.4, 0.1, 0.4], 0.06), rbox([0, 0.6, -0.33], [0.38, 0.36, 0.085], 0.08, rx(-0.16), 0.06), rbox([-0.4, 0.4, 0.0], [0.085, 0.2, 0.38], 0.08, I3, 0.06), rbox([0.4, 0.4, 0.0], [0.085, 0.2, 0.38], 0.08, I3, 0.06)], [[-0.56, 0.08, -0.62], [0.56, 1.06, 0.5]]);
    put([rbox([0, 0.39, 0.05], [0.31, 0.07, 0.36], 0.055, I3, 0.01, 0.03)], [[-0.4, 0.26, -0.38], [0.4, 0.54, 0.48]]);
    for (const x of [-0.33, 0.33]) for (const z of [-0.32, 0.32]) g.lathe(then(CHAIR, xf([x, 0, z], rz(x * -0.35))), [[0.0001, 0], [0.012, 0], [0.021, 0.17]], 'walnut', { segs: 18 });
  },
  tv(g) {
    const X = TV; g.box(then(X, xf([0, 0.3, 0])), [0.78, 0.13, 0.2], 'walnut', { r: 0.008 }); for (const x of [-0.68, 0.68]) for (const z of [-0.14, 0.14]) g.lathe(then(X, xf([x, 0, z])), [[0.0001, 0], [0.011, 0], [0.018, 0.17]], 'brass', { segs: 16 });
    for (const x of [-0.39, 0.39]) { g.box(then(X, xf([x, 0.3, 0.201])), [0.375, 0.115, 0.006], 'oak', { r: 0.003 }); g.ball(then(X, xf([x * 0.12, 0.3, 0.214])), 0.011, 'brass', { rings: 10, segs: 16 }); }
    g.box(then(X, xf([0, 0.86, 0.0])), [0.66, 0.375, 0.014], 'black', { r: 0.008 }); g.picture(then(X, xf([0, 0.862, 0.0146])), 1.3, 0.731, 'tv'); g.box(then(X, xf([0, 0.46, 0])), [0.03, 0.04, 0.012], 'black'); g.box(then(X, xf([0, 0.436, 0.02])), [0.2, 0.006, 0.09], 'black', { r: 0.004 });
    g.box(then(X, xf([0.47, 0.452, 0.04])), [0.11, 0.022, 0.08], 'plastic', { r: 0.012, color: '#e9e9ec' }); g.box(then(X, xf([0.47, 0.452, 0.121])), [0.03, 0.002, 0.001], 'led'); g.box(then(X, xf([-0.5, 0.462, 0.03])), [0.09, 0.032, 0.06], 'black', { r: 0.01 });
    // Low table with things on it
    const T = at(-0.42, 0, 3.05, -0.35); g.lathe(T, [[0.0001, 0.36], [0.4, 0.36], [0.408, 0.368], [0.408, 0.384], [0.4, 0.392], [0.0001, 0.392]], 'oak', { segs: 72 }); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.4; g.tube([[Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32]], (t) => 0.02 - t * 0.008, 'walnut', { X: T }); }
    const B = then(T, xf([-0.04, 0.392, -0.12])); g.lathe(B, [[0.0001, 0], [0.05, 0], [0.1, 0.045], [0.118, 0.075], [0.112, 0.077], [0.094, 0.048], [0.045, 0.012], [0.0001, 0.01]], 'ceramic', { color: '#3f7f84', segs: 48 }); for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(rnd(i, 1)) * 0.092; g.ball(then(B, xf([Math.cos(a) * r, 0.055 + rnd(i, 2) * 0.05 * (1.3 - r / 0.092), Math.sin(a) * r])), 0.011 + rnd(i, 3) * 0.006, 'paper', { color: ['#f7e7bd', '#f3d98f', '#fff4d8'][i % 3], rings: 6, segs: 8 }); }
    mug(g, then(T, xf([0.2, 0.392, 0.1], ry(0.5))), '#d9a441'); mug(g, then(T, xf([0.27, 0.392, -0.1], ry(-0.7))), '#33598f'); book(g, then(T, xf([-0.3, 0.392, 0.14], mm(ry(0.4), rz(-Math.PI / 2)))), 0.02, 0.2, 0.15, '#7a3b52'); book(g, then(T, xf([-0.29, 0.413, 0.15], mm(ry(0.62), rz(-Math.PI / 2)))), 0.016, 0.18, 0.13, '#e8dcc2');
    g.sheet((u, v) => { const x = (u - 0.5) * 3.5, z = (v - 0.5) * 2.3; return on(at(-0.12, 0.0165, 2.78, -0.12), [x, 0.003 * noise(x * 3, 1, z * 3), -z]); }, 60, 40, 'rug', { uv: true }); g.box(at(-0.12, 0.0045, 2.78, -0.12), [1.75, 0.0055, 1.15], 'cloth', { color: '#8f7a62' });
    for (const s of [-1, 1]) for (let i = 0; i < 74; i++) { const z = -1.14 + i / 73 * 2.28, X2 = at(-0.12, 0, 2.78, -0.12); g.tube([[s * 1.75, 0.008, z], [s * (1.79 + rnd(i) * 0.02), 0.005, z + (rnd(i, 2) - 0.5) * 0.03]], 0.0035, 'cloth', { X: X2, color: '#efe3cb', segs: 5 }); }
  },
  easel(g) {
    const X = then(EASEL, xf([0, 0, 0], rx(-0.13))); for (const s of [-1, 1]) g.tube([[s * 0.04, 1.86, -0.02], [s * 0.3, 0.02, 0.06]], 0.014, 'oak', { X, segs: 8 }); g.tube([[0, 1.8, -0.03], [0, 0.02, -0.62]], 0.014, 'oak', { X, segs: 8 }); g.box(then(X, xf([0, 0.93, 0.045])), [0.33, 0.014, 0.035], 'oak'); g.box(then(X, xf([0, 1.66, 0.02])), [0.05, 0.02, 0.03], 'oak');
    g.box(then(X, xf([0, 1.29, 0.04])), [0.4, 0.34, 0.012], 'paper', { color: '#f3ecdc', r: 0.003 }); g.picture(then(X, xf([0, 1.29, 0.0526])), 0.8, 0.68, 'painting'); for (const [x, c] of [[-0.2, '#c8553d'], [-0.14, '#e3b04b'], [0.18, '#2f6f73']]) g.tube([[x, 0.952, 0.06], [x + 0.05, 0.952, 0.062]], 0.009, 'plastic', { X, color: c });
  },
  sideboard(g) {
    const X = SIDEBOARD; g.box(then(X, xf([0, 0.42, 0])), [0.78, 0.27, 0.22], 'walnut', { r: 0.008 }); g.box(then(X, xf([0, 0.42, 0.02])), [0.75, 0.24, 0.205], 'black'); for (const x of [-0.7, 0.7]) for (const z of [-0.15, 0.15]) g.lathe(then(X, xf([x, 0, z])), [[0.0001, 0], [0.012, 0], [0.02, 0.16]], 'brass', { segs: 14 });
    g.box(then(X, xf([0.2, 0.42, 0.21])), [0.012, 0.25, 0.016], 'walnut'); for (const x of [0.485]) { g.box(then(X, xf([x, 0.42, 0.215])), [0.265, 0.235, 0.01], 'oak', { r: 0.003 }); g.ball(then(X, xf([x - 0.21, 0.42, 0.235])), 0.012, 'brass', { rings: 10, segs: 14 }); }
    let x = -0.735; for (let i = 0; x < 0.17; i++) { const w = 0.006 + rnd(i, 4) * 0.011; g.box(then(X, xf([x + w / 2, 0.36 + rnd(i, 5) * 0.004, 0.07 + rnd(i, 6) * 0.03], rz(-0.02 - rnd(i, 3) * 0.03))), [w / 2 - 0.0007, 0.155, 0.15], 'paper', { color: ['#b8452f', '#e2d3b0', '#2f5f63', '#1f2430', '#d79b3a', '#6f4f86', '#efe7d6', '#3f6b45', '#c97d8a', '#23313f'][Math.floor(rnd(i, 7) * 10)], r: 0.001 }); x += w; }
    // Record player
    const R = then(X, xf([-0.36, 0.69, 0.0])); g.box(then(R, xf([0, 0.045, 0])), [0.22, 0.04, 0.17], 'oak', { r: 0.008 }); g.lathe(then(R, xf([-0.035, 0.085, 0])), [[0.0001, 0], [0.142, 0], [0.144, 0.006], [0.142, 0.014], [0.0001, 0.014]], 'steel', { segs: 64 }); g.lathe(then(R, xf([-0.035, 0.1, 0])), [[0.0001, 0], [0.14, 0], [0.14, 0.003]], 'black', { segs: 64 }); g.sheet((u, v) => on(then(R, xf([-0.035, 0.1035, 0])), [Math.cos(-u * 6.2832) * v * 0.139, 0, Math.sin(-u * 6.2832) * v * 0.139]), 64, 24, 'black', { colorAt: (u, v) => v < 0.34 ? '#e08a3a' : '#ffffff' });
    g.tube([[0.16, 0.13, -0.1], [0.15, 0.135, 0.02], [0.075, 0.125, 0.075]], 0.0055, 'steel', { X: R }); g.lathe(then(R, xf([0.16, 0.085, -0.1])), [[0.024, 0], [0.024, 0.03], [0.014, 0.05], [0.0001, 0.05]], 'steel', { segs: 24 });
    // Speakers, a plant and a picture of the record that is on
    for (const sx of [0.12, 0.62]) { const S = then(X, xf([sx, 0.69, 0.0])); g.box(then(S, xf([0, 0.17, 0])), [0.1, 0.17, 0.1], 'walnut', { r: 0.008 }); g.box(then(S, xf([0, 0.17, 0.1])), [0.09, 0.16, 0.003], 'black'); for (const [y, r] of [[0.115, 0.066], [0.255, 0.03]]) g.lathe(then(S, { t: [0, y, 0.103], R: along([0, 0, 1]) }), [[r * 1.12, 0], [r * 1.1, 0.006], [r, 0.004], [r * 0.45, -0.012 + 0.012], [r * 0.4, 0.004], [0.0001, 0.009]], 'rubber', { color: '#2f2f35', segs: 40 }); }
    g.box(then(X, xf([0.37, 0.83, -0.06], rx(-0.16))), [0.14, 0.14, 0.004], 'paper', { color: '#efe7d6', r: 0.001 }); g.picture(then(X, xf([0.37, 0.83, -0.0555], rx(-0.16))), 0.276, 0.276, 'record');
  },
  shelf(g) {
    // The rare things, each on its own small stand
    const X = at(2.56, 1.93, 0.0), n = 5; g.box(then(X, xf([0, 0, 0.14])), [0.84, 0.016, 0.14], 'oak', { r: 0.005 }); for (const s of [-0.62, 0.62]) { g.tube([[s, -0.016, 0.02], [s, -0.17, 0.02]], 0.008, 'brass', { X }); g.tube([[s, -0.022, 0.24], [s, -0.16, 0.02]], 0.007, 'brass', { X }); }
    const spot = (i) => then(X, xf([-0.66 + i * 0.33, 0.016, 0.145])); for (let i = 0; i < n; i++) g.lathe(spot(i), [[0.0001, 0], [0.075, 0], [0.077, 0.004], [0.075, 0.018], [0.07, 0.022], [0.0001, 0.022]], 'walnut', { segs: 40 });
    const L = then(spot(0), xf([0, 0.022, 0])); g.lathe(L, [[0.045, 0], [0.034, 0.2]], 'paint', { segs: 40, colorAt: () => '#f1e8d8' }); for (const y of [0.035, 0.11]) g.lathe(L, [[0.0452 - y * 0.052, y], [0.0457 - (y + 0.04) * 0.056, y + 0.04]], 'paint', { color: '#b8372b' }); g.lathe(L, [[0.034, 0.2], [0.048, 0.203], [0.048, 0.21], [0.0001, 0.21]], 'black'); g.lathe(L, [[0.0001, 0.212], [0.02, 0.212], [0.02, 0.252], [0.0001, 0.252]], 'beacon', { segs: 24 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.tube([[Math.cos(a) * 0.029, 0.21, Math.sin(a) * 0.029], [Math.cos(a) * 0.029, 0.257, Math.sin(a) * 0.029]], 0.0018, 'black', { X: L, segs: 6 }); } g.lathe(L, [[0.036, 0.256], [0.022, 0.278], [0.004, 0.288], [0.0001, 0.3]], 'paint', { color: '#b8372b' });
    const A = then(spot(1), xf([0, 0.022, 0], ry(-0.28))); g.box(then(A, xf([0, 0.065, 0])), [0.05, 0.065, 0.045], 'gold', { r: 0.005 }); g.box(then(A, xf([0, 0.185, -0.012])), [0.05, 0.062, 0.033], 'gold', { r: 0.005 }); g.box(then(A, xf([0, 0.258, 0.004])), [0.05, 0.016, 0.046], 'gold', { r: 0.004 }); g.box(then(A, xf([0, 0.133, 0.026], rx(0.3))), [0.05, 0.006, 0.03], 'gold', { r: 0.003 }); g.box(then(A, xf([0, 0.188, 0.0215])), [0.038, 0.04, 0.002], 'black'); g.box(then(A, xf([0, 0.19, 0.0242])), [0.012, 0.012, 0.0006], 'led'); g.tube([[-0.02, 0.138, 0.028], [-0.022, 0.162, 0.03]], 0.0022, 'steel', { X: A }); g.ball(then(A, xf([-0.022, 0.164, 0.03])), 0.007, 'plastic', { color: '#c8372b', rings: 8, segs: 12 }); 
    const E = then(spot(2), xf([0, 0.022, 0])); g.lathe(E, [[0.03, 0], [0.045, 0.02], [0.05, 0.026], [0.044, 0.026], [0.03, 0.012]], 'brass'); g.sdf((x, y, z) => { const t = (y - 0.095) / 0.088, r = 0.0605 * Math.sqrt(Math.max(1e-4, 1 - t * t)) * (1 - 0.16 * t), a = Math.atan2(x, z), row = Math.floor((y + 0.0) / 0.0135), fy = (y / 0.0135) - row, fa = ((a / 6.2832 * 14 + (row % 2) * 0.5) % 1 + 1) % 1 - 0.5; const d = Math.max(Math.hypot(x, z) - r, Math.abs(t) * 0.088 - 0.088) * 0.7; return d - 0.0035 * Math.max(0, 1 - fa * fa * 3.4 - (fy) * 0.9); }, [[-0.075, 0, -0.075], [0.075, 0.195, 0.075]], 0.0021, 'ceramic', { X: E, colorAt: (x, y, z) => { const k = 0.5 + 0.5 * noise(x * 30, y * 30, z * 30); return [0.02 + 0.03 * k, 0.17 + 0.16 * k, 0.12 + 0.1 * k]; } });
    // Two empty stands under glass: not found yet
    for (const i of [3, 4]) { const G = then(spot(i), xf([0, 0.022, 0])); g.lathe(G, [[0.062, 0], [0.062, 0.15], [0.055, 0.185], [0.036, 0.208], [0.0001, 0.216]], 'glass', { segs: 48 }); g.ball(then(G, xf([0, 0.224, 0])), 0.008, 'brass', { rings: 8, segs: 12 }); g.lathe(G, [[0.026, 0], [0.028, 0.006], [0.02, 0.01], [0.0001, 0.01]], 'brass', { segs: 24 }); }
    frame(g, at(1.78, 1.47, 0), 0.0001, 0.0001, 'poster'); frame(g, at(3.12, 1.46, 0), 0.36, 0.5, 'poster'); frame(g, at(2.0, 1.46, 0), 0.3, 0.4, 'poster2'); frame(g, at(2.56, 1.42, 0), 0.42, 0.3, 'photo', 'oak');
  },
  plants(g) {
    const pot = (X, r, h, c) => g.lathe(X, [[0.0001, 0], [r * 0.72, 0], [r * 0.78, 0.01], [r, h], [r * 0.97, h + 0.008], [r * 0.9, h], [r * 0.86, h - 0.05], [0.0001, h - 0.05]], 'ceramic', { color: c, segs: 56 });
    const big = at(-2.42, 0, 3.42); void big; const A = at(1.62, 0, 0.42); pot(A, 0.15, 0.27, '#e6dcc8'); for (let i = 0; i < 26; i++) { const a = i * 2.4 + 0.3, up = 0.55 + 0.55 * (i % 7) / 6, r = 0.12 + 0.2 * rnd(i, 9), top = [Math.cos(a) * r, 0.24 + up * 0.85, Math.sin(a) * r * 0.8]; g.tube([[Math.cos(a) * 0.03, 0.22, Math.sin(a) * 0.03], [Math.cos(a) * r * 0.45, 0.24 + up * 0.5, Math.sin(a) * r * 0.4], top], 0.0045, 'leaf', { X: A, color: '#5a7a3f', segs: 6 }); plantLeaf(g, on(A, top), [Math.cos(a), 0.45, Math.sin(a) * 0.8], 0.24 + rnd(i, 5) * 0.08, 0.075, GREENS[i % 4], 0.75); }
    const F = at(-3.02, 0, 2.95); pot(F, 0.17, 0.3, '#bf6b4d'); for (let i = 0; i < 24; i++) { const a = i * 2.4, tall = 0.42 + 0.5 * rnd(i, 11), lean = 0.08 + 0.14 * rnd(i, 12); g.sheet((u, v) => { const w = 0.034 * (1 - v ** 3) * (0.7 + v * 0.5), b = a + 1.57, x = Math.cos(a) * (0.05 + lean * v * v) + Math.cos(b) * (u - 0.5) * 2 * w, z = Math.sin(a) * (0.05 + lean * v * v) + Math.sin(b) * (u - 0.5) * 2 * w; return on(F, [x + 0.012 * Math.sin(v * 6 + i), 0.25 + tall * v, z]); }, 5, 16, 'leaf', { colorAt: (u, v) => (Math.abs(u - 0.5) > 0.4 ? '#c9c06a' : (v * 13 + (i % 3)) % 1 < 0.4 ? '#3a6238' : '#55804a') }); }
    // A hanging one near the window
    const Hh = [1.92, 2.42, 0.42]; void Hh; const H = at(-1.95, 0, 0.0); void H; const G = at(1.72, 2.18, 1.0); void G;
  },
  things(g) {
    cat(g, at(WIN.x + 0.755, WIN.y0, 0.05, 0.12)); clock(g, at((DOOR.x0 + DOOR.x1) / 2, 2.38, 0)); coats(g); },
  // ---------- everyone

};

/** Lights that every point in the room asks for directly. kind 0: ball, 1: flat. */
export const BIG = 5;
export function lights() {
  const quad = (X, w, h, e) => ({ kind: 1, p: X.t, u: mul(X.R[0], w / 2), v: mul(X.R[1], h / 2), n: X.R[2], area: w * h, e }), ball = (p, r, e) => ({ kind: 0, p, r, e, area: Math.PI * r * r * 4 });
  const L = [ball(GLOBE, 0.206, [23, 15.4, 8.9]), ball(add(LAMP, [0, 1.53, 0]), 0.041, [420, 250, 118])];
  L.push(quad(then(TV, xf([0, 0.862, 0.016])), 1.3, 0.731, [1.0, 1.25, 1.9]), hallLamp(xf([(DOOR.x0 + DOOR.x1) / 2, 0, 0])));
  L.push(quad(at(WIN.x, (WIN.y0 + WIN.y1) / 2, -0.03), WIN.w - 0.1, WIN.y1 - WIN.y0 - 0.1, [1.9, 1.5, 2.7]));
  for (let i = 4; i < 160; i += 8) { const x = -3.62 + i / 160 * 7.24, k = (i / 160 * 5) % 1; L.push(ball([x, 2.86 - 0.2 * Math.sin(k * Math.PI) - 0.05, 0.16], 0.02, [60, 32, 12])); }
  return L;
}
