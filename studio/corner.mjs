// Somebody's own corner of the house. Their screens are not in here: the app draws the ones they really have.
import { add, ry, rx, xf, on, then, ell, rbox, blend, rnd, I3 } from './geo.mjs';
import { HOW_MANY, rare } from './rare.mjs';
import { doorway, hallLamp, book, mug, frame, plantLeaf, GREENS } from './home.mjs';
const at = (x, y, z, yaw = 0) => xf([x, y, z], ry(yaw));
export const CW = 2.8, CD = 2.7, CH = 2.5, CWIN = { x: 0.72, w: 0.74, y0: 1.02, y1: 1.98 }, CDOOR = { z: 1.42, w: 0.8, h: 2.02 };
export const CDESK = at(-0.62, 0, 0.86, 0.96), CLOBE = [0.3, 2.2, 1.1], CDOORX = then(xf([CW / 2, 0, CDOOR.z]), xf([0, 0, 0], ry(-Math.PI / 2)));
export const camera = { pos: [0.55, 1.78, 8.3], look: [0.03, 1.13, 0.9], fov: 21.6 };
const LAMP2 = at(0.42, 0.662, 0.15), SHELF = at(-0.6, 1.86, 0);
/** Where the rare things stand. */
export const shelfSpot = (i) => then(SHELF, xf([-0.36 + i * 0.19, 0.014, 0.115]));

export const PARTS = {
  shell(g) {
    g.box(at(0, -0.05, CD / 2), [CW / 2 + 0.1, 0.05, CD / 2 + 0.3], 'floor', { r: 0.001 }); g.box(at(0, CH + 0.05, CD / 2), [CW / 2 + 0.1, 0.05, CD / 2 + 0.3], 'ceiling', { r: 0.001 });
    g.box(at(-CW / 2 - 0.05, CH / 2, CD / 2), [0.05, CH / 2, CD / 2 + 0.3], 'corner', { r: 0.001 });
    const { z, w, h } = CDOOR, z0 = z - w / 2, z1 = z + w / 2, end = CD + 0.3; for (const [a, b, y0, y1] of [[-0.2, z0, 0, CH], [z1, end, 0, CH], [z0, z1, h, CH]]) g.box(at(CW / 2 + 0.06, (y0 + y1) / 2, (a + b) / 2), [0.06, (y1 - y0) / 2, (b - a) / 2], 'corner', { r: 0.0005 });
    doorway(g, CDOORX, w, h);
    const { x, w: ww, y0, y1 } = CWIN, l = x - ww / 2, r = x + ww / 2; for (const [a, b, c, d] of [[-CW / 2, l, 0, CH], [r, CW / 2, 0, CH], [l, r, 0, y0], [l, r, y1, CH]]) g.box(at((a + b) / 2, (c + d) / 2, -0.09), [(b - a) / 2, (d - c) / 2, 0.09], 'corner', { r: 0.0005 });
    g.box(at(0, 0.06, 0.012), [CW / 2, 0.06, 0.012], 'trim', { r: 0.006 }); g.box(at(0, CH - 0.04, 0.02), [CW / 2, 0.04, 0.02], 'trim', { r: 0.014 }); g.box(at(-CW / 2 + 0.012, 0.06, CD / 2), [0.012, 0.06, CD / 2 + 0.3], 'trim', { r: 0.006 }); g.box(at(-CW / 2 + 0.02, CH - 0.04, CD / 2), [0.02, 0.04, CD / 2 + 0.3], 'trim', { r: 0.014 });
    for (const [a, b] of [[0, z0 - 0.07], [z1 + 0.07, end]]) g.box(at(CW / 2 - 0.012, 0.06, (a + b) / 2), [0.012, 0.06, (b - a) / 2], 'trim', { r: 0.006 }); g.box(at(CW / 2 - 0.02, CH - 0.04, CD / 2), [0.02, 0.04, CD / 2 + 0.3], 'trim', { r: 0.014 });
  },
  window(g) {
    const { x, w, y0, y1 } = CWIN, h = y1 - y0, cy = (y0 + y1) / 2; for (const [a, b, c, d] of [[0, h / 2 + 0.035, w / 2 + 0.07, 0.035], [w / 2 + 0.035, 0, 0.035, h / 2], [-w / 2 - 0.035, 0, 0.035, h / 2]]) g.box(at(x + a, cy + b, 0.015), [c, d, 0.018], 'trim', { r: 0.006 }); g.box(at(x, y0 - 0.018, 0.05), [w / 2 + 0.1, 0.018, 0.09], 'trim', { r: 0.008 });
    for (const [a, b, c, d] of [[0, h / 2 - 0.02, w / 2, 0.02], [0, -h / 2 + 0.024, w / 2, 0.024], [w / 2 - 0.02, 0, 0.02, h / 2], [-w / 2 + 0.02, 0, 0.02, h / 2], [0, 0, 0.012, h / 2], [0, 0.14, w / 2, 0.011]]) g.box(at(x + a, cy + b, -0.08), [c, d, 0.022], 'trim', { r: 0.005 });
    if (g.live) g.outside(x - 0.35, 1.5, -2.2, 2.9, 1.65); else g.picture(at(x - 0.35, 1.5, -2.2), 2.9, 1.65, 'city');
    const pot = at(x - 0.22, y0, 0.05); g.lathe(pot, [[0.0001, 0], [0.04, 0], [0.052, 0.09], [0.056, 0.09], [0.056, 0.103], [0.045, 0.103], [0.0001, 0.09]], 'ceramic', { color: '#d9835f' }); for (let i = 0; i < 18; i++) { const a = i * 2.4; plantLeaf(g, on(pot, [Math.cos(a) * 0.012, 0.09, Math.sin(a) * 0.012]), [Math.cos(a) * 0.6, 1.05 - (i % 4) * 0.2, Math.sin(a) * 0.5], 0.13 + (i % 3) * 0.035, 0.02, GREENS[i % 4], 0.4); }
    book(g, at(x + 0.12, y0, 0.05), 0.026, 0.18, 0.12, '#33506b'); book(g, at(x + 0.146, y0, 0.05), 0.02, 0.165, 0.12, '#c9963f');
  },
  lights(g) {
    g.ball(xf(CLOBE), 0.125, 'globe', { rings: 28, segs: 44 }); g.tube([[CLOBE[0], CLOBE[1] + 0.12, CLOBE[2]], [CLOBE[0], CH, CLOBE[2]]], 0.0035, 'black');
    const X = LAMP2; g.lathe(X, [[0.0001, 0.016], [0.06, 0.014], [0.064, 0.008], [0.062, 0]].reverse(), 'brass'); g.tube([[0, 0.01, 0], [0, 0.3, 0]], 0.0055, 'brass', { X }); g.lathe(X, [[0.095, 0.27], [0.06, 0.39]], 'shade', { segs: 48 }); g.ball(then(X, xf([0, 0.33, 0])), 0.022, 'globe', { rings: 12, segs: 18 });
    const line = []; for (let i = 0; i <= 60; i++) { const x = -CW / 2 + 0.03 + i / 60 * (CW - 0.06), k = (i / 60 * 3) % 1; line.push([x, 2.36 - 0.13 * Math.sin(k * Math.PI), 0.06]); } g.tube(line, 0.0032, 'black', { segs: 6 }); for (let i = 5; i < 60; i += 10) g.lathe(xf(add(line[i], [0, -0.05, 0])), [[0.0001, 0], [0.01, 0.003], [0.016, 0.015], [0.013, 0.028], [0.007, 0.045]], 'bulb', { segs: 14 });
  },
  desk(g) {
    const X = CDESK; g.box(then(X, xf([0, 0.735, 0])), [0.76, 0.015, 0.34], 'oak', { r: 0.006 }); for (const x of [-0.7, 0.7]) for (const z of [-0.28, 0.28]) g.tube([[x * 0.98, 0.72, z], [x * 1.02, 0, z * 1.06]], 0.014, 'black', { X });
    g.box(then(X, xf([0, 0.76, 0.14])), [0.2, 0.009, 0.065], 'plastic', { color: '#d9d9de', r: 0.006 }); for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) g.box(then(X, xf([-0.18 + i * 0.03, 0.772, 0.095 + r * 0.03])), [0.0125, 0.004, 0.0125], 'plastic', { color: i === 12 && !r ? '#e07a4a' : '#f4f3f0', r: 0.002 });
    g.box(then(X, xf([0.1, 0.7515, 0.13])), [0.36, 0.0015, 0.13], 'cloth', { color: '#4a4f5e', r: 0.001 }); g.sdf(blend([ell([0, 0.012, 0], [0.028, 0.02, 0.048])]), [[-0.04, 0, -0.06], [0.04, 0.04, 0.06]], 0.003, 'plastic', { X: then(X, xf([0.31, 0.752, 0.14])), color: '#f1f0ed' }); mug(g, then(X, xf([-0.6, 0.75, 0.2], ry(2.4))), '#e7dcc6');
  },
  chair(g) {
    const C = then(CDESK, xf([0.0, 0, 0.7], ry(Math.PI))), f = blend([rbox([0, 0.45, 0], [0.235, 0.04, 0.225], 0.038, I3, 0.01, 0.012)]); g.sdf(f, [[-0.3, 0.38, -0.3], [0.3, 0.53, 0.3]], 0.0085, 'cloth', { X: C, color: '#565b68' }); const b = blend([rbox([0, 0.74, -0.275], [0.205, 0.17, 0.026], 0.026, rx(-0.1))]); g.sdf(b, [[-0.27, 0.5, -0.38], [0.27, 0.98, -0.16]], 0.0085, 'cloth', { X: C, color: '#565b68' });
    g.tube([[0, 0.42, 0], [0, 0.1, 0]], 0.024, 'steel', { X: C }); g.tube([[0, 0.42, -0.1], [0, 0.42, -0.27], [0, 0.6, -0.31]], 0.014, 'steel', { X: C }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; g.tube([[0, 0.11, 0], [Math.cos(a) * 0.27, 0.07, Math.sin(a) * 0.27]], (t) => 0.02 - 0.008 * t, 'black', { X: C }); g.ball(then(C, xf([Math.cos(a) * 0.27, 0.03, Math.sin(a) * 0.27])), 0.03, 'black', { rings: 10, segs: 14 }); }
  },
  /** A long shelf over the desk, for rare things. At first there are only some books and a plant on it. */
  shelf(g, look = 0) {
    const S = SHELF; g.box(then(S, xf([0, 0, 0.11])), [0.68, 0.014, 0.11], 'oak', { r: 0.005 }); for (const s of [-0.5, 0.36]) { g.tube([[s, -0.014, 0.02], [s, -0.14, 0.02]], 0.007, 'brass', { X: S }); g.tube([[s, -0.02, 0.19], [s, -0.13, 0.02]], 0.006, 'brass', { X: S }); }
    let bx = -0.66; for (let i = 0; i < 6; i++) { const w = 0.02 + rnd(i, 21) * 0.014; book(g, then(S, xf([bx, 0.014, 0.1])), w, 0.17 + rnd(i, 22) * 0.05, 0.13, ['#a8483a', '#e3d6bd', '#33506b', '#c9963f', '#3f6b45', '#6f4f86'][i]); bx += w; }
    const P = then(S, xf([0.6, 0.014, 0.1])); g.lathe(P, [[0.0001, 0], [0.036, 0], [0.045, 0.072], [0.04, 0.072], [0.0001, 0.063]], 'ceramic', { color: '#efe6d6' }); for (let i = 0; i < 20; i++) { const a = i * 2.4; plantLeaf(g, on(P, [0, 0.067, 0]), [Math.cos(a), 0.6 - (i % 4) * 0.2, Math.sin(a) * 0.7 + 0.25], 0.1 + rnd(i, 31) * 0.07, 0.016, GREENS[i % 4], 1.2); }
    if (look) for (let i = 0; i < HOW_MANY; i++) rare(g, shelfSpot(i), i, look);
  },
  things(g) {
    // A low bookcase under the window
    const B = at(0.74, 0, 0.17); for (const [x, y, a, b] of [[0, 0.65, 0.42, 0.011], [0, 0.071, 0.42, 0.011], [-0.409, 0.36, 0.011, 0.28], [0.409, 0.36, 0.011, 0.28], [0, 0.36, 0.4, 0.008]]) g.box(then(B, xf([x, y, 0])), [a, b, 0.16], 'walnut', { r: 0.004 }); g.box(then(B, xf([0, 0.36, -0.15])), [0.4, 0.28, 0.006], 'walnut'); for (const x of [-0.37, 0.37]) for (const z of [-0.11, 0.11]) g.lathe(then(B, xf([x, 0, z])), [[0.0001, 0], [0.011, 0], [0.017, 0.062]], 'brass', { segs: 12 });
    for (const y of [0.083, 0.369]) { let x = -0.385; for (let i = 0; x < (y < 0.2 ? 0.2 : 0.02); i++) { const w = 0.014 + rnd(i, y * 50) * 0.022, h = 0.17 + rnd(i, y * 70) * 0.06; book(g, then(B, xf([x, y, 0.045])), w, h, 0.17, ['#b8452f', '#e2d3b0', '#2f5f63', '#39415a', '#d79b3a', '#6f4f86', '#efe7d6', '#3f6b45', '#c97d8a'][Math.floor(rnd(i, y * 90) * 9)]); x += w; } }
    g.box(then(B, xf([0.23, 0.435, 0.03])), [0.12, 0.065, 0.1], 'cloth', { color: '#c98a5a', r: 0.02 }); g.ball(then(B, xf([0.31, 0.156, 0.05])), 0.072, 'ceramic', { color: '#d8cbb5' });
    frame(g, then(xf([-CW / 2, 1.5, 1.95]), xf([0, 0, 0], ry(Math.PI / 2))), 0.42, 0.56, 'poster', 'oak'); frame(g, at(-0.02, 1.52, 0), 0.24, 0.32, 'photo', 'walnut');
    // A round rug
    const R = at(0.12, 0.006, 1.55); g.lathe(R, [[0.86, 0], [0.86, 0.008], [0.0001, 0.009]], 'knit', { segs: 96, colorAt: () => '#e2d2b4' }); for (const [a, c] of [[0.8, '#a8543c'], [0.55, '#3f7274'], [0.3, '#c98f3f']]) g.lathe(R, [[a, 0.0095], [a - 0.05, 0.0098]], 'knit', { segs: 96, color: c });
    const F = at(1.12, 0, 0.62); g.lathe(F, [[0.0001, 0], [0.085, 0], [0.12, 0.22], [0.112, 0.225], [0.1, 0.18], [0.0001, 0.18]], 'ceramic', { color: '#c9765a', segs: 40 }); for (let i = 0; i < 18; i++) { const a = i * 2.4, tall = 0.34 + 0.38 * rnd(i, 41), lean = 0.06 + 0.1 * rnd(i, 42); g.sheet((u, v) => { const w = 0.026 * (1 - v ** 3) * (0.7 + v * 0.5), b = a + 1.57, x = Math.cos(a) * (0.035 + lean * v * v) + Math.cos(b) * (u - 0.5) * 2 * w, z = Math.sin(a) * (0.035 + lean * v * v) + Math.sin(b) * (u - 0.5) * 2 * w; return on(F, [x, 0.17 + tall * v, z]); }, 4, 12, 'leaf', { colorAt: (u, v) => (Math.abs(u - 0.5) > 0.4 ? '#c9c06a' : (v * 11 + (i % 3)) % 1 < 0.4 ? '#3a6238' : '#55804a') }); }
  },
  /** A computer in a case, for people whose PC isn't a laptop. */
  tower(g) {
    const T = then(CDESK, xf([0.98, 0, -0.02])); g.box(then(T, xf([0, 0.235, 0])), [0.105, 0.225, 0.22], 'black', { r: 0.008 }); g.box(then(T, xf([0, 0.235, 0.2205])), [0.09, 0.205, 0.002], 'rubber', { color: '#22242c' });
    for (const y of [0.11, 0.24, 0.37]) { const p = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832; p.push([Math.cos(a) * 0.052, y + Math.sin(a) * 0.052, 0.224]); } g.tube(p, 0.0042, 'fan', { X: T, caps: false, segs: 6 }); } g.box(then(T, xf([0.075, 0.445, 0.2215])), [0.006, 0.006, 0.001], 'led');
  },
};
export const BIG = 4;
export function lights(dark) {
  const ball = (p, r, e) => ({ kind: 0, p, r, e, area: Math.PI * r * r * 4 }), { x, w, y0, y1 } = CWIN, night = { kind: 1, p: [x, (y0 + y1) / 2, -0.03], u: [w / 2 - 0.04, 0, 0], v: [0, (y1 - y0) / 2 - 0.04, 0], n: [0, 0, 1], area: (w - 0.08) * (y1 - y0 - 0.08), e: dark ? [2.0, 1.9, 4.2] : [1.9, 1.5, 2.7] };
  if (dark) return [night, night, night, { ...night }, night];
  return [ball(CLOBE, 0.126, [27, 18, 10.4]), ball(on(LAMP2, [0, 0.33, 0]), 0.023, [260, 155, 74]), hallLamp(CDOORX), night, ...[5, 15, 25, 35, 45, 55].map((i) => ball([-CW / 2 + 0.03 + i / 60 * (CW - 0.06), 2.36 - 0.13 * Math.sin((i / 60 * 3) % 1 * Math.PI) - 0.035, 0.06], 0.017, [60, 32, 12]))];
}
