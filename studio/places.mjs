// The living room and the rooms for the game: the same furniture as in the films, but with all its walls.
// The street outside is made by the game itself, in public/game/street.js. `seen` is what the game shows. `closed` only keeps the light in while it is worked out.
import { add, mul, mm, rx, ry, rz, xf, on, then, ell, blend, noise, rnd, I3 } from './geo.mjs';
import * as home from './home.mjs'; import * as corner from './corner.mjs'; import { rare } from './rare.mjs'; import { RIDES } from './rides.mjs';
import { ARCADE, BEANBAG, BENCH, BOOKS, CLOSET, DOOR, HOME, ROOM, WALL, WARDROBE } from '../lib/house.js';
const at = (x, y, z, yaw = 0) => xf([x, y, z], ry(yaw)), spot = ({ x, z, yaw = 0 }, y = 0) => at(x, y, z, yaw), big = (X, k) => ({ t: X.t, R: X.R.map((axis) => mul(axis, k)) });
const { frame, book, WIN } = home, W2 = HOME.w / 2, F = HOME.d;

const skirt = (g, x0, x1, z, side, high = 0.07) => { if (x1 - x0 > 0.05) g.box(at((x0 + x1) / 2, high, z + side * 0.012), [(x1 - x0) / 2, high, 0.012], 'trim', { r: 0.005 }); };
/** The frame around a way through a wall. */
function casing(g, x, z, w, h, deep = WALL / 2 + 0.02) {
  for (const s of [-1, 1]) g.box(at(x + s * (w / 2 + 0.03), h / 2 + 0.02, z), [0.035, h / 2 + 0.02, deep], 'trim', { r: 0.006 });
  g.box(at(x, h + 0.03, z), [w / 2 + 0.065, 0.035, deep], 'trim', { r: 0.006 });
}
/** Somewhere to hang your clothes, with a mirror on its door. It faces z. */
function wardrobe(g, X, w, h, deep) {
  const put = (x, y, z, a, b, c, mat, o) => g.box(then(X, xf([x, y, z])), [a, b, c], mat, { r: 0.004, ...o });
  put(0, h / 2 + 0.03, -0.01, w, h / 2 - 0.03, deep - 0.02, 'walnut', { r: 0.008 }); put(0, 0.03, -0.02, w - 0.03, 0.03, deep - 0.05, 'black'); put(0, h + 0.012, 0, w + 0.02, 0.014, deep + 0.01, 'walnut');
  for (const s of [-1, 1]) { put(s * w / 2, h / 2 + 0.03, deep - 0.012, w / 2 - 0.012, h / 2 - 0.06, 0.012, 'oak'); g.ball(then(X, xf([s * 0.04, h * 0.5, deep + 0.022])), 0.014, 'brass', { rings: 8, segs: 12 }); }
  put(-w / 2, h * 0.53, deep + 0.004, w / 2 - 0.075, h * 0.39, 0.006, 'brass'); put(-w / 2, h * 0.53, deep + 0.0085, w / 2 - 0.09, h * 0.39 - 0.015, 0.004, 'mirror', { r: 0.001 });
}

export const house = {
  BIG: 4,
  seen(g) {
    // Floors and ceilings
    g.space = 0.075; g.box(at(0, -0.05, F / 2), [W2 + 0.05, 0.05, F / 2 + 0.05], 'floor', { r: 0.0005 }); g.space = 0.15;
    g.box(at(0, HOME.h + 0.05, F / 2), [W2 + 0.05, 0.05, F / 2 + 0.05], 'ceiling', { r: 0.0005 }); g.space = 0.11;
    // The living room's walls
    const { x, w, y0, y1 } = WIN, l = x - w / 2, r = x + w / 2, { x0, x1, h: dh } = home.DOOR;
    g.wall(0, 1, [-W2, W2, 0, HOME.h], [[x0, x1, 0, dh], [l, r, y0 - 0.002, y1]], 0.18, 'wall');
    for (const s of [-1, 1]) g.box(at(s * (W2 + 0.05), HOME.h / 2, F / 2), [0.05, HOME.h / 2, F / 2 + 0.05], 'wall', { r: 0.0005 });
    g.wall(F, -1, [-W2, W2, 0, HOME.h], [], WALL / 2, 'wall');
    // Skirting, wooden panels, a rail and a cornice, all the way round
    const parts = [[-W2, x0 - 0.075, 0, 1], [x1 + 0.075, W2, 0, 1], [-W2, W2, F, -1]];
    for (const [a, b, z, side] of parts) { const m = (a + b) / 2, q = (b - a) / 2; g.box(at(m, 0.07, z + side * 0.012), [q, 0.07, 0.012], 'trim', { r: 0.005 }); g.box(at(m, 0.82, z + side * 0.014), [q, 0.022, 0.016], 'trim', { r: 0.005 }); g.box(at(m, 0.48, z + side * 0.003), [q, 0.34, 0.003], 'trim', { r: 0.001 });
      const n = Math.max(1, Math.round(q * 2 / 0.76)), step = q * 2 / n; for (let i = 0; i < n; i++) for (const [dx, y, c, d] of [[0, 0.75, step / 2 - 0.07, 0.011], [0, 0.21, step / 2 - 0.07, 0.011], [-step / 2 + 0.08, 0.48, 0.011, 0.28], [step / 2 - 0.08, 0.48, 0.011, 0.28]]) g.box(at(a + step * (i + 0.5) + dx, y, z + side * 0.012), [Math.max(0.01, c), d, 0.009], 'trim', { r: 0.005 }); }
    for (const s of [-1, 1]) { const X = at(s * W2, 0, F / 2, -s * Math.PI / 2), q = F / 2; for (const [y, z, h, d] of [[0.07, 0.012, 0.07, 0.012], [0.82, 0.014, 0.022, 0.016], [0.48, 0.003, 0.34, 0.003]]) g.box(then(X, xf([0, y, z])), [q, h, d], 'trim', { r: 0.004 });
      for (let i = 0; i < 8; i++) { const m = -q + (i + 0.5) * q / 4; for (const [dx, y, c, d] of [[0, 0.75, 0.315, 0.011], [0, 0.21, 0.315, 0.011], [-0.31, 0.48, 0.011, 0.28], [0.31, 0.48, 0.011, 0.28]]) g.box(then(X, xf([m + dx, y, 0.012])), [c, d, 0.009], 'trim', { r: 0.005 }); } g.box(then(X, xf([0, HOME.h - 0.05, 0.03])), [q, 0.05, 0.03], 'trim', { r: 0.012 }); }
    for (const [z, s] of [[0, 1], [F, -1]]) g.box(at(0, HOME.h - 0.05, z + s * 0.03), [W2, 0.05, 0.03], 'trim', { r: 0.012 });
    casing(g, (x0 + x1) / 2, -0.06, x1 - x0, dh, 0.09); // for the front door, which the game hangs in
    const coarse = g.error; for (const n of ['window', 'lights', 'tv', 'easel', 'sideboard', 'plants', 'things']) { g.error = n === 'window' ? 0.0026 : coarse; home.PARTS[n](g); } g.error = 0.0034; home.PARTS.sofa(g); home.PARTS.armchair(g); g.error = coarse;
    shelf(g);
    // The front of the room, which the films never show
    books(g, spot(BOOKS)); frame(g, at(-0.62, 1.86, F, Math.PI), 0.72, 0.5, 'photo', 'walnut'); arcade(g, spot(ARCADE)); wardrobe(g, spot(WARDROBE), 0.64, 2.05, 0.28); bench(g, spot(BENCH)); frame(g, at(-2.55, 1.62, F, Math.PI), 0.9, 0.62, 'painting', 'oak'); frame(g, at(1.05, 1.6, F, Math.PI), 0.42, 0.56, 'poster', 'walnut'); frame(g, at(W2, 1.6, 4.5, -Math.PI / 2), 0.7, 0.48, 'poster2', 'oak');
  },
  closed(g) { const { x0, x1, h } = home.DOOR; g.box(at((x0 + x1) / 2, h / 2, -0.12), [(x1 - x0) / 2, h / 2, 0.02], 'paint', { color: '#4d6a55', r: 0.0005 }); },
  lights() {
    const L = home.lights(); // globe, lamp, tv, window, then the bulbs. The lamp behind the front door is only for the films
    return [{ ...L[0], group: 0 }, { ...L[1], group: 1 }, { ...L[2], group: 2 }, { ...L[4], group: 3 }, ...L.slice(5).map((l) => ({ ...l, group: 0 }))];
  },
  /** Where people can be, so that the game knows how light falls on them. */
  probes: { from: [-3.45, 0.35, 0.3], step: [0.53, 0.75, 0.51], count: [14, 4, 12] },
};

/** A door that hangs on the side of X and is `w` wide. */
function leaf(g, X, w, h, color, both = false) {
  const m = w / 2; g.box(then(X, xf([m, h / 2, 0])), [m - 0.004, h / 2 - 0.004, 0.02], 'paint', { color, r: 0.003 });
  for (const s of both ? [-1, 1] : [1]) { for (const [y, b] of [[h * 0.74, h * 0.18], [h * 0.3, h * 0.2]]) for (const [dx, dy, a, c] of [[0, b, m - 0.13, 0.012], [0, -b, m - 0.13, 0.012], [-(m - 0.13), 0, 0.012, b], [m - 0.13, 0, 0.012, b]]) g.box(then(X, xf([m + dx, y + dy, s * 0.022])), [a, c, 0.006], 'paint', { color, r: 0.004 }); g.ball(then(X, xf([w - 0.07, h * 0.49, s * 0.055])), 0.026, 'brass', { rings: 10, segs: 16 }); g.lathe({ t: on(X, [w - 0.07, h * 0.49, s * 0.02]), R: mm(X.R, rx(s * Math.PI / 2)) }, [[0.03, 0], [0.028, 0.006], [0.011, 0.01], [0.011, 0.03]], 'brass', { segs: 16 }); }
}
/** The shelf in the living room, without the glass. What stands on it depends on who lives here. */
function shelf(g) { const glass = g.lathe, ball = g.ball; g.lathe = function (X, p, mat, o) { if (mat !== 'glass') glass.call(this, X, p, mat, o); }; g.ball = function (X, r, mat, o) { if (mat !== 'brass') ball.call(this, X, r, mat, o); }; home.PARTS.shelf(g, 0); g.lathe = glass; g.ball = ball; }
/** A real one, six times as big as the rare thing. Its screen is drawn by the game. */
function arcade(g, X) { const { fine, space } = g; const { tube, ball, lathe } = g; g.fine = 5; g.space = 0.012; g.tube = g.ball = g.lathe = () => {}; rare(g, big(then(X, at(0, 0, 0, 0.3)), 6.3), 1, 3); Object.assign(g, { fine, space, tube, ball, lathe });
  // At this size it needs a shorter stick, or it hides a corner of the screen, and flat buttons
  g.tube([[-0.14, 0.872, 0.2], [-0.143, 0.938, 0.212]], 0.008, 'steel', { X }); g.ball(then(X, xf([-0.144, 0.95, 0.214])), 0.025, 'plastic', { color: '#d0392c', rings: 14, segs: 20 }); g.lathe(then(X, xf([-0.14, 0.876, 0.2], rx(0.3))), [[0.036, 0], [0.034, 0.006], [0.012, 0.009]], 'black', { segs: 24 });
  for (const [x, c] of [[0.04, '#3fa7a0'], [0.115, '#e3b04b'], [0.19, '#d0392c']]) { const B = then(X, xf([x, 0.876, 0.2], rx(0.3))); g.lathe(B, [[0.029, 0], [0.029, 0.007], [0.024, 0.009]], 'black', { segs: 24 }); g.lathe(B, [[0.0225, 0.006], [0.0225, 0.015], [0.019, 0.018], [0.0001, 0.0185]], 'plastic', { color: c, segs: 24 }); }
  g.box(then(X, xf([0, 1.663, 0.32])), [0.27, 0.072, 0.004], 'black', { r: 0.001 }); g.picture(then(X, xf([0, 1.663, 0.3245])), 0.53, 0.134, 'sign'); g.picture(then(X, xf([0, 1.197, 0.1505])), 0.44, 0.47, 'arcade'); for (const s of [-1, 1]) g.box(then(X, xf([s * 0.317, 0.95, 0.02])), [0.004, 0.85, 0.02], 'paint', { color: '#e3b04b', r: 0.002 }); }
function bench(g, X) {
  g.box(then(X, xf([0, 0.41, 0])), [0.7, 0.022, 0.2], 'oak', { r: 0.008 }); for (const s of [-1, 1]) for (const z of [-0.14, 0.14]) g.tube([[s * 0.6, 0.4, z], [s * 0.64, 0, z * 1.2]], 0.015, 'black', { X }); g.box(then(X, xf([0, 0.445, 0])), [0.66, 0.022, 0.185], 'knit', { color: '#8a5a6a', r: 0.02 });
  for (const [x, c] of [[-0.42, '#b8453a'], [0.3, '#4b5a78']]) for (const s of [-1, 1]) g.box(then(X, xf([x + s * 0.055, 0.045, 0.02])), [0.04, 0.045, 0.11], 'rubber', { color: c, r: 0.03 });
}
/** At the wall across from the big window: books, a plant and a box with things that nobody has sorted yet. */
function books(g, X) {
  const put = (x, y, z, a, b, c, mat, o) => g.box(then(X, xf([x, y, z])), [a, b, c], mat, { r: 0.003, ...o }), COLORS = ['#b8452f', '#e2d3b0', '#2f5f63', '#33506b', '#d79b3a', '#6f4f86', '#efe7d6', '#3f6b45', '#c97d8a', '#8a5a6a'];
  for (const s of [-1, 1]) put(s * 0.8, 0.55, 0, 0.016, 0.55, 0.16, 'oak'); put(0, 0.55, -0.15, 0.79, 0.53, 0.008, 'walnut'); for (const y of [0.05, 0.4, 0.74]) put(0, y, 0, 0.785, 0.013, 0.155, 'oak'); put(0, 1.095, 0, 0.83, 0.017, 0.172, 'oak'); put(0, 0.02, -0.01, 0.77, 0.02, 0.13, 'black');
  let n = 0; for (const [y, gaps] of [[0.063, [[-0.76, -0.1], [0.32, 0.76]]], [0.413, [[-0.76, 0.05], [0.4, 0.76]]], [0.753, [[-0.4, 0.76]]]]) for (const [from, to] of gaps) { let x = from; while (x < to - 0.05) { const w = 0.018 + rnd(n, 61) * 0.026, h = 0.2 + rnd(n, 62) * 0.08; book(g, then(X, xf([x, y, 0.02 + rnd(n, 63) * 0.03])), w, h, 0.19, COLORS[Math.floor(rnd(n, 64) * COLORS.length)]); x += w + (rnd(n, 65) > 0.93 ? 0.04 : 0.001); n++; } }
  for (const [x, y, w, c] of [[0.11, 0.063, 0.17, '#c9963f'], [0.22, 0.413, 0.14, '#4d6a55']]) g.box(then(X, xf([x, y + 0.11, 0.02])), [w, 0.11, 0.11], 'knit', { color: c, r: 0.018 }); g.ball(then(X, xf([-0.6, 0.853, 0.03])), 0.1, 'ceramic', { color: '#3f7f84' });
  const T = then(X, xf([0.56, 1.112, 0])); g.lathe(T, [[0.0001, 0], [0.06, 0], [0.085, 0.13], [0.078, 0.133], [0.07, 0.11], [0.0001, 0.11]], 'ceramic', { color: '#d9a441', segs: 32 }); for (let i = 0; i < 26; i++) { const k = i * 2.4; home.plantLeaf(g, on(T, [0, 0.12, 0]), [Math.cos(k), 0.75 - (i % 5) * 0.2, Math.sin(k) * 0.55], 0.17 + rnd(i, 66) * 0.13, 0.022, home.GREENS[i % 4], 1.1); }
  for (let i = 0; i < 3; i++) book(g, then(X, xf([-0.62, 1.112 + i * 0.03, 0.02], rz(-Math.PI / 2))), 0.028, 0.2 - i * 0.02, 0.15, COLORS[(i * 3) % 10]);
}

/** One room. Everybody's is the same, and the game paints the walls. */
export const den = {
  BIG: 4,
  seen(g) {
    const w = ROOM.w / 2, { d, h } = ROOM, { x, w: ww, y0, y1 } = corner.CWIN, l = x - ww / 2, r = x + ww / 2, d0 = DOOR.x - DOOR.w / 2, d1 = DOOR.x + DOOR.w / 2;
    g.space = 0.07; g.box(at(0, -0.05, d / 2), [w + 0.02, 0.05, d / 2 + 0.05], 'floor', { r: 0.0005 }); g.space = 0.12; g.box(at(0, h + 0.05, d / 2), [w + 0.05, 0.05, d / 2 + 0.05], 'ceiling', { r: 0.0005 }); g.space = 0.1;
    for (const s of [-1, 1]) g.box(at(s * (w + 0.05), h / 2, d / 2), [0.05, h / 2, d / 2 + 0.05], 'corner', { r: 0.0005 });
    g.wall(0, 1, [-w, w, 0, h], [[l, r, y0 - 0.002, y1]], 0.18, 'corner');
    g.wall(d, -1, [-w, w, 0, h], [[d0, d1, 0, DOOR.h]], WALL / 2, 'corner');
    skirt(g, -w, w, 0, 1, 0.06); skirt(g, -w, d0 - 0.065, d, -1, 0.06); skirt(g, d1 + 0.065, w, d, -1, 0.06); for (const s of [-1, 1]) { g.box(at(s * (w - 0.012), 0.06, d / 2), [0.012, 0.06, d / 2], 'trim', { r: 0.005 }); g.box(at(s * (w - 0.02), h - 0.04, d / 2), [0.02, 0.04, d / 2], 'trim', { r: 0.01 }); }
    for (const [z, s] of [[0, 1], [d, -1]]) g.box(at(0, h - 0.04, z + s * 0.02), [w, 0.04, 0.02], 'trim', { r: 0.01 }); casing(g, DOOR.x, d + 0.04, DOOR.w, DOOR.h, 0.06);
    for (const n of ['window', 'lights', 'desk', 'chair', 'shelf', 'things']) corner.PARTS[n](g, 0);
    wardrobe(g, spot(CLOSET), 0.54, 1.98, 0.26);
    const B = spot(BEANBAG), bag = blend([ell([0, 0.17, 0.03], [0.37, 0.18, 0.37]), ell([0, 0.36, -0.2], [0.27, 0.24, 0.17], rx(-0.35), 0.16), ell([0, 0.3, 0.1], [0.19, 0.07, 0.19], I3, 0.05)]), seat = ell([0, 0.42, 0.1], [0.2, 0.13, 0.2]);
    g.sdf((x2, y, z) => { const v = bag(x2, y, z), s = -seat.f(x2, y, z), k = Math.max(0.12 - Math.abs(v - s), 0) / 0.12; return Math.max(Math.max(v, s) + k * k * 0.03, 0.004 - y) + 0.006 * noise(x2 * 8, y * 8, z * 8); }, [[-0.45, -0.01, -0.45], [0.45, 0.68, 0.48]], 0.013, 'cloth', { X: B, color: '#7f5474', error: 0.004 });
    frame(g, at(-0.86, 1.5, d, Math.PI), 0.42, 0.56, 'poster2', 'oak');
  },
  closed(g) { g.box(at(DOOR.x, 1.1, ROOM.d + 0.12), [0.6, 1.2, 0.004], 'corner', { r: 0.0005 }); },
  lights() { const L = corner.lights(false), S = then(corner.CDESK, at(0, 1.08, -0.12)); return [{ ...L[0], group: 0 }, { ...L[1], group: 1 }, { kind: 1, p: S.t, u: mul(S.R[0], 0.5), v: mul(S.R[1], 0.24), n: S.R[2], area: 0.48, e: [1.5, 1.8, 2.6], group: 2 }, { ...L[3], group: 3 }, ...L.slice(4).map((l) => ({ ...l, group: 0 }))]; },
  probes: { from: [-1.15, 0.35, 0.3], step: [0.46, 0.7, 0.485], count: [6, 4, 8] },
};

/** Things that move or change. The game puts them where they belong. Each stands on the point zero. */
export const PROPS = {
  ...RIDES,
  door: (g) => leaf(g, at(-DOOR.w / 2, 0, 0), DOOR.w, DOOR.h, '#ffffff', true),
  tower: (g) => corner.PARTS.tower(g),
  pillow0: (g) => home.pillow(g, xf(), '#e2d3b4', 0.2), pillow1: (g) => home.pillow(g, xf(), '#2f6f73', 0.2), pillow2: (g) => home.pillow(g, xf(), '#c8623f', 0.19), pillow3: (g) => home.pillow(g, xf(), '#d9a441', 0.17),
  corn: (g) => g.sdf(blend([ell([0, 0, 0], [0.011, 0.01, 0.011]), ell([0.009, 0.005, 0.002], [0.008, 0.008, 0.008], I3, 0.004), ell([-0.007, 0.006, 0.005], [0.008, 0.007, 0.008], I3, 0.004), ell([0.001, 0.006, -0.008], [0.008, 0.008, 0.007], I3, 0.004)]), [[-0.022, -0.016, -0.022], [0.022, 0.02, 0.022]], 0.0024, 'paper', { color: '#f6e7b6', error: 0.0012 }),
  star: (g) => { for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, b = (i + 1) / 10 * Math.PI * 2, r = (k) => (k % 2 ? 0.45 : 1) * 0.05, p = [Math.sin(a) * r(i), Math.cos(a) * r(i), 0], q = [Math.sin(b) * r(i + 1), Math.cos(b) * r(i + 1), 0], m = [0, 0, s * 0.018]; g.sheet((u, v) => mm2(m, p, q, u, v), 2, 2, 'ember', {}); } },
  phone: (g) => { g.box(xf(), [0.036, 0.074, 0.0045], 'black', { r: 0.004 }); g.box(xf([0, 0, 0.0046]), [0.032, 0.069, 0.0005], 'led', { r: 0.0002 }); },
  pad: (g) => { const f = blend([ell([0, 0, 0], [0.055, 0.016, 0.03]), ell([-0.055, -0.005, 0.02], [0.025, 0.018, 0.038], ry(0.35), 0.02), ell([0.055, -0.005, 0.02], [0.025, 0.018, 0.038], ry(-0.35), 0.02)]); g.sdf(f, [[-0.1, -0.03, -0.045], [0.1, 0.025, 0.07]], 0.004, 'plastic', { color: '#ececf0' }); for (const [x, z, c] of [[-0.05, -0.004, '#33353d'], [0.026, 0.014, '#33353d'], [0.05, -0.008, '#d0392c'], [0.062, 0.004, '#3fa7a0']]) g.ball(xf([x, 0.016, z]), 0.0075, 'plastic', { color: c }); },
  laptop: (g) => { g.box(xf([0, 0.008, 0.115]), [0.17, 0.008, 0.115], 'alu', { r: 0.003 }); g.box(xf([0, 0.0165, 0.08]), [0.15, 0.0006, 0.055], 'black', { r: 0.0002 }); g.box(then(xf([0, 0.016, 0]), xf([0, 0.112, 0], I3)), [0.17, 0.112, 0.004], 'alu', { r: 0.002 }); },
};
const mm2 = (m, p, q, u, v) => { const a = add(mul(m, 1 - u), mul(p, u)), b = add(mul(m, 1 - u), mul(q, u)); return add(mul(a, 1 - v), mul(b, v)); };
