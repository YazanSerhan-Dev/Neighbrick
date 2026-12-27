// The house for the game: the same furniture as in the films, but with all its walls, a hallway and a room
// for everyone. `seen` is what the game shows. `closed` only keeps the light in while it is worked out.
import { add, mul, mm, rx, ry, xf, on, then, ell, blend, noise, rnd, I3 } from './geo.mjs';
import * as home from './home.mjs'; import * as corner from './corner.mjs'; import { rare } from './rare.mjs';
import { ARCADE, ARCH, BEANBAG, BENCH, CLOSET, DOOR, HALL, HOME, ROOM, ROOMS_AT, WALL, WARDROBE } from '../lib/house.js';
const at = (x, y, z, yaw = 0) => xf([x, y, z], ry(yaw)), spot = ({ x, z, yaw = 0 }, y = 0) => at(x, y, z, yaw), big = (X, k) => ({ t: X.t, R: X.R.map((axis) => mul(axis, k)) });
const { frame, book, WIN } = home, W2 = HOME.w / 2, H2 = HALL.w / 2, F = HOME.d;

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
  BIG: 7,
  seen(g) {
    // Floors and ceilings
    g.space = 0.075; g.box(at(0, -0.05, F / 2), [W2 + 0.05, 0.05, F / 2 + 0.05], 'floor', { r: 0.0005 }); g.box(at(0, -0.05, (F + HALL.to) / 2 + 0.1), [H2 + 0.05, 0.05, (HALL.to - F) / 2 + 0.05], 'floor', { r: 0.0005 }); g.space = 0.15;
    g.box(at(0, HOME.h + 0.05, F / 2), [W2 + 0.05, 0.05, F / 2 + 0.05], 'ceiling', { r: 0.0005 }); g.box(at(0, HALL.h + 0.05, (HALL.from + HALL.to) / 2), [H2 + 0.05, 0.05, (HALL.to - HALL.from) / 2], 'ceiling', { r: 0.0005 }); g.space = 0.11;
    // The living room's walls
    const { x, w, y0, y1 } = WIN, l = x - w / 2, r = x + w / 2, { x0, x1, h: dh } = home.DOOR, a0 = ARCH.x - ARCH.w / 2, a1 = ARCH.x + ARCH.w / 2;
    g.wall(0, 1, [-W2, W2, 0, HOME.h], [[x0, x1, 0, dh], [l, r, y0 - 0.002, y1]], 0.18, 'wall');
    for (const s of [-1, 1]) g.box(at(s * (W2 + 0.05), HOME.h / 2, F / 2), [0.05, HOME.h / 2, F / 2 + 0.05], 'wall', { r: 0.0005 });
    g.wall(F, -1, [-W2, W2, 0, HOME.h], [[a0, a1, 0, ARCH.h]], WALL / 2, 'wall');
    // Skirting, wooden panels, a rail and a cornice, all the way round
    const parts = [[-W2, x0 - 0.075, 0, 1], [x1 + 0.075, W2, 0, 1], [-W2, a0 - 0.07, F, -1], [a1 + 0.07, W2, F, -1]];
    for (const [a, b, z, side] of parts) { const m = (a + b) / 2, q = (b - a) / 2; g.box(at(m, 0.07, z + side * 0.012), [q, 0.07, 0.012], 'trim', { r: 0.005 }); g.box(at(m, 0.82, z + side * 0.014), [q, 0.022, 0.016], 'trim', { r: 0.005 }); g.box(at(m, 0.48, z + side * 0.003), [q, 0.34, 0.003], 'trim', { r: 0.001 });
      const n = Math.max(1, Math.round(q * 2 / 0.76)), step = q * 2 / n; for (let i = 0; i < n; i++) for (const [dx, y, c, d] of [[0, 0.75, step / 2 - 0.07, 0.011], [0, 0.21, step / 2 - 0.07, 0.011], [-step / 2 + 0.08, 0.48, 0.011, 0.28], [step / 2 - 0.08, 0.48, 0.011, 0.28]]) g.box(at(a + step * (i + 0.5) + dx, y, z + side * 0.012), [Math.max(0.01, c), d, 0.009], 'trim', { r: 0.005 }); }
    for (const s of [-1, 1]) { const X = at(s * W2, 0, F / 2, -s * Math.PI / 2), q = F / 2; for (const [y, z, h, d] of [[0.07, 0.012, 0.07, 0.012], [0.82, 0.014, 0.022, 0.016], [0.48, 0.003, 0.34, 0.003]]) g.box(then(X, xf([0, y, z])), [q, h, d], 'trim', { r: 0.004 });
      for (let i = 0; i < 8; i++) { const m = -q + (i + 0.5) * q / 4; for (const [dx, y, c, d] of [[0, 0.75, 0.315, 0.011], [0, 0.21, 0.315, 0.011], [-0.31, 0.48, 0.011, 0.28], [0.31, 0.48, 0.011, 0.28]]) g.box(then(X, xf([m + dx, y, 0.012])), [c, d, 0.009], 'trim', { r: 0.005 }); } g.box(then(X, xf([0, HOME.h - 0.05, 0.03])), [q, 0.05, 0.03], 'trim', { r: 0.012 }); }
    for (const [z, s] of [[0, 1], [F, -1]]) g.box(at(0, HOME.h - 0.05, z + s * 0.03), [W2, 0.05, 0.03], 'trim', { r: 0.012 });
    // The front door is shut, and the way to the hallway is open
    casing(g, (x0 + x1) / 2, -0.06, x1 - x0, dh, 0.09); leaf(g, at(x0, 0, -0.07), x1 - x0, dh, '#4d6a55'); casing(g, ARCH.x, F + 0.1, ARCH.w, ARCH.h, 0.13);
    const coarse = g.error; for (const n of ['window', 'lights', 'tv', 'easel', 'sideboard', 'plants', 'things']) { g.error = n === 'window' ? 0.0026 : coarse; home.PARTS[n](g); } g.error = 0.0034; home.PARTS.sofa(g); home.PARTS.armchair(g); g.error = coarse;
    shelf(g);
    // The front of the room, which the films never show
    arcade(g, spot(ARCADE)); wardrobe(g, spot(WARDROBE), 0.64, 2.05, 0.28); bench(g, spot(BENCH)); frame(g, at(-2.55, 1.62, F, Math.PI), 0.9, 0.62, 'painting', 'oak'); frame(g, at(1.05, 1.6, F, Math.PI), 0.42, 0.56, 'poster', 'walnut'); frame(g, at(W2, 1.6, 4.5, -Math.PI / 2), 0.7, 0.48, 'photo', 'oak');
    hallway(g);
  },
  closed(g) {
    for (const z of [HALL.from - 0.02, HALL.to + 0.02]) g.box(at(0, 1.4, z + (z > HALL.to ? 0.12 : -0.12)), [H2 + 0.2, 1.5, 0.004], 'passage', { r: 0.0005 }); // behind the doors
  },
  lights() {
    const L = home.lights(), tint = [23, 17, 11.5], lamp = (x) => ({ kind: 0, p: [x, HALL.h - 0.22, 7.3], r: 0.1, e: tint, area: Math.PI * 0.04, group: 0 });
    // globe, lamp, tv, window, then the bulbs. The lamp in the old hallway behind the front door is gone
    return [{ ...L[0], group: 0 }, { ...L[1], group: 1 }, { ...L[2], group: 2 }, { ...L[4], group: 3 }, lamp(-4.6), lamp(0), lamp(4.6), ...L.slice(5).map((l) => ({ ...l, group: 0 }))];
  },
  /** Where people can be, so that the game knows how light falls on them. */
  probes: { from: [-7.4, 0.35, 0.3], step: [0.529, 0.75, 0.52], count: [29, 4, 16] },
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
/** Between all the rooms. */
function hallway(g) {
  const { from, to, h } = HALL, front = (list, z, side) => { let x = -H2; const doors = list.sort((a, b) => a[0] - b[0]); g.wall(z + side * 0.05, side, [-H2, H2, 0, h], doors.map(([m, w, dh]) => [m - w / 2, m + w / 2, 0, dh]), WALL / 2, 'passage'); for (const [m, w, dh, top] of doors) { skirt(g, x, m - w / 2 - 0.066, z + side * 0.05, side); if (top) casing(g, m, z + side * 0.01, w, dh, 0.06); x = m + w / 2; } skirt(g, x + 0.066, H2, z + side * 0.05, side); };
  const door = (r) => [r.turned ? r.x - DOOR.x : r.x + DOOR.x, DOOR.w, DOOR.h, true];
  front(ROOMS_AT.filter((r) => r.turned).map(door), to + 0.05, -1); front([[ARCH.x, ARCH.w, ARCH.h, false], ...ROOMS_AT.filter((r) => !r.turned).map(door)], from - 0.05, 1);
  for (const s of [-1, 1]) { g.box(at(s * (H2 + 0.05), h / 2, (from + to) / 2), [0.05, h / 2, (to - from) / 2 + 0.05], 'passage', { r: 0.0005 }); g.box(at(s * (H2 - 0.012), 0.07, (from + to) / 2), [0.012, 0.07, (to - from) / 2], 'trim', { r: 0.005 }); frame(g, at(s * H2, 1.5, 7.3, -s * Math.PI / 2), 0.62, 0.62, s < 0 ? 'poster2' : 'record', 'walnut');
    const X = at(s * 7.1, 0, 7.3); g.lathe(X, [[0.0001, 0], [0.11, 0], [0.15, 0.26], [0.142, 0.265], [0.13, 0.22], [0.0001, 0.22]], 'ceramic', { color: s < 0 ? '#3f7f84' : '#e6dcc8', segs: 40 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, tall = 0.4 + 0.4 * rnd(i, 51), lean = 0.08 + 0.14 * rnd(i, 52); g.sheet((u, v) => { const w = 0.03 * (1 - v ** 3) * (0.7 + v * 0.5), b = a + 1.57; return on(X, [Math.cos(a) * (0.05 + lean * v * v) + Math.cos(b) * (u - 0.5) * 2 * w, 0.21 + tall * v, Math.sin(a) * (0.05 + lean * v * v) + Math.sin(b) * (u - 0.5) * 2 * w]); }, 3, 7, 'leaf', { colorAt: (u, v) => ((v * 9 + (i % 3)) % 1 < 0.4 ? '#3a6238' : '#5a8a45') }); } }
  for (const x of [-4.6, 0, 4.6]) { g.ball(at(x, h - 0.22, 7.3), 0.1, 'globe', { rings: 14, segs: 24 }); g.tube([[x, h - 0.13, 7.3], [x, h, 7.3]], 0.004, 'black', { tiny: false }); }
  // A long rug, and pictures between the doors
  for (let i = 0; i < 7; i++) g.sheet((u, v) => [(i - 3.5 + u) * 1.8, 0.012, 7.3 + (0.5 - v) * 1.0], 12, 8, 'runner', { uv: true });
  for (const [x, z, yaw, w, t, tex, mat] of [[-1.98, to, Math.PI, 0.42, 0.56, 'poster', 'oak'], [1.02, to, Math.PI, 0.5, 0.36, 'photo', 'walnut'], [-2.55, from, 0, 0.6, 0.42, 'painting', 'walnut'], [1.9, from, 0, 0.42, 0.56, 'poster2', 'oak'], [4.05, to, Math.PI, 0.44, 0.58, 'poster2', 'walnut'], [-4.98, to, Math.PI, 0.5, 0.5, 'record', 'oak']]) frame(g, at(x, 1.52, z, yaw), w, t, tex, mat);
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
