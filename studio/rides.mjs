// What people ride on the street: a small open car, a bike with a seat on the back, and a skateboard. They look
// along z and stand on the point zero. What gets the colour of its owner is in a shape of its own, and so is
// everything that turns. The numbers fit to the seats in lib/ride.js.
import { blend, ell, I3, rbox, rx, ry, rz, smin, then, xf } from './geo.mjs';

const at = (x, y, z, R = I3) => xf([x, y, z], R), both = [-1, 1], WHEELS = [[0.66, 1.15], [-0.66, 1.15], [0.66, -1.15], [-0.66, -1.15]];
const ring = (r, n = 40) => Array.from({ length: n + 1 }, (_, i) => [0, Math.sin(i / n * Math.PI * 2) * r, Math.cos(i / n * Math.PI * 2) * r]);

/** The body of the car: a soft loaf with round wings, and a hole for the people. */
const hull = blend([rbox([0, 0.5, 0], [0.735, 0.27, 1.74], 0.24), rbox([0, 0.7, -0.62], [0.69, 0.2, 1.06], 0.17, I3, 0.12), rbox([0, 0.68, 0.98], [0.6, 0.17, 0.66], 0.16, I3, 0.14), ...WHEELS.map(([x, z]) => ell([x * 0.93, 0.44, z], [0.19, 0.33, 0.5], I3, 0.12))]);
const hole = rbox([0, 1.02, -0.5], [0.585, 0.62, 0.98], 0.14).f, arch = (x, y, z) => Math.min(...WHEELS.map(([a, c]) => Math.max(Math.hypot(y - 0.3, z - c) - 0.355, 0.46 - x * Math.sign(a))));
const body = (x, y, z) => { const d = -smin(-hull(x, y, z), hole(x, y, z), 0.05), e = -smin(-d, arch(x, y, z), 0.03); return Math.max(e, 0.17 - y); };

export const RIDES = {
  carPaint(g) {
    g.sdf(body, [[-0.86, 0.12, -1.84], [0.86, 1.0, 1.84]], 0.026, 'paint', { error: 0.0022 });
    for (const s of both) g.tube([[s * 0.72, 0.93, 0.5], [s * 0.83, 0.95, 0.5]], 0.016, 'paint'); // mirrors
    for (const s of both) g.sdf(ell([s * 0.86, 0.985, 0.48], [0.075, 0.06, 0.05]).f, [[s * 0.86 - 0.1, 0.9, 0.4], [s * 0.86 + 0.1, 1.07, 0.56]], 0.014, 'paint', { error: 0.002 });
  },
  carRest(g) {
    // Inside: floor, seats, and what the driver sees
    g.box(at(0, 0.27, -0.5), [0.56, 0.02, 0.95], 'cloth', { color: '#3a3038', r: 0.004 });
    const seat = (x, y, z, w) => { g.sdf(blend([rbox([0, 0, 0.02], [w, 0.07, 0.22], 0.055), rbox([0, 0.27, -0.23], [w * 0.98, 0.27, 0.07], 0.06, rx(-0.2), 0.05)]), [[-w - 0.05, -0.1, -0.42], [w + 0.05, 0.58, 0.28]], 0.022, 'cloth', { X: at(x, y, z), color: '#ecdcc0', error: 0.003 }); }; for (const s of both) seat(s * 0.35, 0.41, -0.2, 0.2); seat(0, 0.47, -1.0, 0.52);
    g.box(at(0, 0.8, 0.41, rx(0.25)), [0.56, 0.085, 0.05], 'walnut', { r: 0.03 }); for (const x of [0.28, 0.42]) { const D = at(x, 0.825, 0.356, rx(0.25 + Math.PI / 2 + Math.PI)); g.lathe(D, [[0.0001, 0.002], [0.045, 0.002], [0.05, 0.012], [0.055, 0]], 'steel', { segs: 24 }); g.lathe(D, [[0.0001, 0.004], [0.044, 0.004]], 'paper', { color: '#f4ead6', segs: 20 }); }
    const S = at(0.35, 0.86, 0.26, rx(-0.95)); g.tube(Array.from({ length: 33 }, (_, i) => [Math.cos(i / 16 * Math.PI) * 0.165, 0, Math.sin(i / 16 * Math.PI) * 0.165]), 0.013, 'plastic', { X: S, color: '#f0e4cc' }); for (const a of [0.2, 2.94, 4.71]) g.tube([[0, 0, 0], [Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16]], 0.009, 'steel', { X: S }); g.ball(S, 0.034, 'plastic', { color: '#d0392c', rings: 10, segs: 16 }); g.tube([[0, 0, 0], [0, -0.22, 0]], 0.014, 'black', { X: S });
    // The frame of the front window
    g.tube([[-0.62, 0.86, 0.6], [-0.575, 1.12, 0.45], [-0.53, 1.25, 0.375], [-0.45, 1.285, 0.355], [0.45, 1.285, 0.355], [0.53, 1.25, 0.375], [0.575, 1.12, 0.45], [0.62, 0.86, 0.6]], 0.017, 'steel');
    g.tube([[-0.02, 1.27, 0.35], [-0.02, 1.225, 0.3]], 0.006, 'steel'); g.box(at(-0.02, 1.2, 0.29), [0.09, 0.028, 0.012], 'black', { r: 0.008 });
    // Lights, bumpers, a grille and number plates
    for (const s of both) { const H = at(s * 0.53, 0.63, 1.625, rx(Math.PI / 2 - 0.08)); g.lathe(H, [[0.0001, -0.05], [0.105, -0.05], [0.118, 0.03], [0.108, 0.05], [0.095, 0.045]], 'steel', { segs: 32 }); g.lathe(H, [[0.0001, 0.062], [0.05, 0.058], [0.095, 0.044]], 'beacon', { segs: 28 }); g.lathe(at(s * 0.55, 0.6, -1.735, rx(-Math.PI / 2)), [[0.0001, 0.035], [0.05, 0.03], [0.062, 0.01], [0.062, -0.02]], 'ember', { segs: 24 }); }
    for (const [z, k] of [[1.79, 1], [-1.8, -1]]) { g.tube([[-0.7, 0.36, z - k * 0.16], [-0.62, 0.36, z - k * 0.03], [-0.4, 0.36, z + k * 0.02], [0.4, 0.36, z + k * 0.02], [0.62, 0.36, z - k * 0.03], [0.7, 0.36, z - k * 0.16]], 0.036, 'steel'); g.box(at(0, 0.44, z + k * 0.02, ry(k > 0 ? 0 : Math.PI)), [0.17, 0.045, 0.006], 'paper', { color: '#f4ead6', r: 0.003 }); for (let i = 0; i < 5; i++) g.box(at(-0.105 + i * 0.052, 0.44, z + k * 0.028), [0.017, 0.026, 0.002], 'black', { r: 0.0005 }); }
    for (let i = 0; i < 4; i++) g.box(at(0, 0.56 + i * 0.038, 1.735 - i * 0.004), [0.27 - i * 0.012, 0.009, 0.02], 'steel', { r: 0.004 }); g.box(at(0, 0.62, 1.715), [0.27, 0.085, 0.02], 'black', { r: 0.008 });
    for (const s of both) { g.tube([[s * 0.755, 0.72, -0.05], [s * 0.77, 0.725, -0.1], [s * 0.755, 0.72, -0.19]], 0.011, 'steel'); g.box(at(s * 0.745, 0.3, 0), [0.016, 0.022, 0.74], 'steel', { r: 0.01 }); }
    g.sdf(blend([ell([0, 0.86, -1.36], [0.6, 0.075, 0.2])]), [[-0.64, 0.76, -1.6], [0.64, 0.96, -1.1]], 0.026, 'cloth', { color: '#ecdcc0', error: 0.003 }); // the roof, folded
    g.tube([[0.46, 0.8, -1.5], [0.46, 1.3, -1.62]], 0.004, 'steel', { tiny: false }); g.ball(at(0.46, 1.31, -1.622), 0.016, 'plastic', { color: '#d0392c', rings: 8, segs: 12 });
  },
  carGlass(g) { g.sheet((u, v) => { const w = 0.6 - 0.11 * v; return [(u - 0.5) * 2 * w, 0.875 + 0.4 * v, 0.59 - 0.235 * v]; }, 5, 4, 'glass'); },
  /** All wheels turn around x. */
  carWheel(g) {
    const X = at(0, 0, 0, rz(-Math.PI / 2)); g.lathe(X, [[0.2, -0.085], [0.27, -0.09], [0.297, -0.06], [0.3, 0], [0.297, 0.06], [0.27, 0.09], [0.2, 0.085]], 'rubber', { color: '#26262c', segs: 44 });
    for (const s of both) { const Y = then(X, xf([0, 0, 0], rx(s > 0 ? 0 : Math.PI))); g.lathe(Y, [[0.0001, 0.07], [0.055, 0.084], [0.07, 0.076], [0.085, 0.05], [0.16, 0.045], [0.195, 0.078], [0.21, 0.088]], 'steel', { segs: 36 }); g.lathe(Y, [[0.212, 0.0895], [0.245, 0.092]], 'paper', { color: '#f0e8d8', segs: 44 }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.ball(then(Y, xf([Math.cos(a) * 0.125, 0.045, Math.sin(a) * 0.125])), 0.014, 'black', { rings: 6, segs: 8 }); } }
  },
  bikePaint(g) {
    const t = (r, ...p) => g.tube(p, r, 'paint'); t(0.017, [0, 0.3, -0.05], [0, 0.83, -0.19]); t(0.019, [0, 0.3, -0.05], [0, 0.66, 0.385]); t(0.015, [0, 0.74, -0.165], [0, 0.79, 0.355]); t(0.022, [0, 0.64, 0.392], [0, 0.85, 0.342]);
    for (const s of both) { t(0.011, [s * 0.03, 0.3, -0.07], [s * 0.055, 0.34, -0.53]); t(0.009, [s * 0.02, 0.76, -0.175], [s * 0.055, 0.34, -0.53]); }
    g.sheet((u, v) => { const a = -0.35 + u * 2.6; return [(v - 0.5) * 0.062, 0.34 + Math.sin(a + 0.6) * 0.385, -0.53 - Math.cos(a + 0.6) * 0.385]; }, 18, 3, 'paint'); // the mudguard
  },
  bikeRest(g) {
    g.tube([[0, 0.8, -0.182], [0, 0.89, -0.206]], 0.012, 'steel'); g.sdf(blend([ell([0, 0.905, -0.25], [0.085, 0.03, 0.1]), ell([0, 0.91, -0.13], [0.03, 0.022, 0.1], I3, 0.06)]), [[-0.11, 0.85, -0.38], [0.11, 0.96, 0]], 0.011, 'rubber', { color: '#5a3a2c', error: 0.0015 });
    for (const s of both) { g.tube([[s * 0.08, 0.745, -0.3], [s * 0.08, 0.745, -0.88]], 0.007, 'steel'); g.tube([[s * 0.08, 0.745, -0.8], [s * 0.06, 0.34, -0.54]], 0.006, 'steel'); g.tube([[s * 0.055, 0.34, -0.53], [s * 0.2, 0.33, -0.53]], 0.012, 'steel'); } for (const z of [-0.36, -0.6, -0.86]) g.tube([[-0.08, 0.745, z], [0.08, 0.745, z]], 0.006, 'steel');
    g.box(at(0, 0.785, -0.62), [0.115, 0.03, 0.22], 'knit', { color: '#d9a441', r: 0.026 }); g.ball(at(0, 0.7, -0.915), 0.022, 'ember', { rings: 8, segs: 12 });
    g.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return [-0.045, 0.3 + Math.cos(a) * 0.075, -0.05 + Math.sin(a) * 0.075]; }).concat(Array.from({ length: 8 }, (_, i) => { const a = Math.PI + i / 7 * Math.PI; return [-0.045, 0.34 + Math.cos(a) * 0.035, -0.53 + Math.sin(a) * 0.035]; }), [[-0.045, 0.375, -0.05]]), 0.0045, 'black', { tiny: false });
  },
  /** The fork and the handlebar turn around the point where they stand on the frame. */
  bikeFork(g) {
    for (const s of both) { g.tube([[s * 0.045, -0.02, 0.015], [s * 0.05, -0.2, 0.06], [s * 0.052, -0.41, 0.16]], 0.011, 'steel'); g.tube([[0, 0.24, -0.05], [s * 0.12, 0.26, -0.03], [s * 0.24, 0.27, -0.08], [s * 0.29, 0.26, -0.19]], 0.0105, 'steel'); g.tube([[s * 0.255, 0.268, -0.1], [s * 0.293, 0.258, -0.2]], 0.017, 'rubber', { color: '#5a3a2c' }); }
    g.box(at(0, -0.015, 0.015), [0.055, 0.014, 0.02], 'steel', { r: 0.008 }); g.tube([[0, 0.05, -0.02], [0, 0.25, -0.05]], 0.012, 'steel'); g.ball(at(-0.1, 0.285, -0.035), 0.026, 'brass', { rings: 10, segs: 16 }); g.lathe(at(0, 0.12, 0.05, rx(Math.PI / 2)), [[0.0001, -0.03], [0.03, -0.02], [0.038, 0.03]], 'steel', { segs: 20 }); g.lathe(at(0, 0.12, 0.05, rx(Math.PI / 2)), [[0.0001, 0.034], [0.036, 0.028]], 'beacon', { segs: 18 });
    // A basket
    for (let i = 0; i < 4; i++) { const y = 0.05 + i * 0.06, w = 0.13 + i * 0.012, d = 0.085 + i * 0.01; g.tube([[-w, y, 0.2 - d], [w, y, 0.2 - d], [w, y, 0.2 + d], [-w, y, 0.2 + d], [-w, y, 0.2 - d]], 0.009, 'cloth', { color: '#b98a58' }); } for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, u = Math.max(-1, Math.min(1, Math.cos(a) * 1.35)), v = Math.max(-1, Math.min(1, Math.sin(a) * 1.35)); g.tube([[u * 0.13, 0.04, 0.2 + v * 0.085], [u * 0.166, 0.24, 0.2 + v * 0.115]], 0.006, 'cloth', { color: '#a57a4a' }); } g.box(at(0, 0.045, 0.2), [0.125, 0.006, 0.08], 'cloth', { color: '#a57a4a', r: 0.003 });
  },
  bikeWheel(g) {
    g.tube(ring(0.325, 44), 0.021, 'rubber', { color: '#26262c', caps: false }); g.tube(ring(0.3, 40), 0.011, 'steel', { caps: false }); g.tube([[-0.04, 0, 0], [0.04, 0, 0]], 0.017, 'steel'); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.tube([[i % 2 ? 0.025 : -0.025, 0, 0], [0, Math.sin(a) * 0.3, Math.cos(a) * 0.3]], 0.0024, 'steel', { tiny: false, segs: 4 }); }
  },
  /** One pedal is up at the start, the other one down. */
  bikeCrank(g) { g.lathe(at(-0.045, 0, 0, rz(-Math.PI / 2)), [[0.0001, 0.004], [0.075, 0.004], [0.078, 0], [0.075, -0.004], [0.0001, -0.004]], 'steel', { segs: 32 }); g.tube([[-0.06, 0, 0], [0.06, 0, 0]], 0.014, 'steel'); for (const s of both) { g.tube([[s * 0.07, 0, 0], [s * 0.075, s * 0.16, 0]], 0.0095, 'steel'); } },
  bikePedal(g) { g.box(at(0, 0, 0), [0.045, 0.011, 0.035], 'rubber', { color: '#26262c', r: 0.006 }); },
  boardPaint(g) { const f = (d) => (u, v) => { const z = (v - 0.5) * 0.8, k = Math.max(0, Math.abs(z) - 0.27), end = Math.max(0, Math.abs(z) - 0.3) / 0.1, w = 0.102 * Math.sqrt(Math.max(0.0004, 1 - end * end)), x = (u - 0.5) * 2; return [x * w, 0.098 + k * k * 2.6 + x * x * 0.007 + d, z]; }; g.sheet(f(-0.006), 7, 25, 'paint'); g.sheet((u, v) => { const t = f(-0.006)(u < 0.5 ? 0 : 1, v), h = u < 0.5 ? u * 2 : (1 - u) * 2; return [t[0], t[1] + h * 0.012, t[2]]; }, 3, 25, 'oak'); },
  boardRest(g) {
    g.sheet((u, v) => { const z = (v - 0.5) * 0.8, k = Math.max(0, Math.abs(z) - 0.27), end = Math.max(0, Math.abs(z) - 0.3) / 0.1, w = 0.102 * Math.sqrt(Math.max(0.0004, 1 - end * end)), x = (0.5 - u) * 2; return [x * w, 0.104 + k * k * 2.6 + x * x * 0.007, z]; }, 7, 25, 'cloth', { color: '#2b2b30' });
    for (const z of [-0.2, 0.2]) { g.box(at(0, 0.083, z), [0.026, 0.009, 0.036], 'steel', { r: 0.003 }); g.tube([[-0.075, 0.045, z], [0.075, 0.045, z]], 0.008, 'steel'); g.box(at(0, 0.06, z), [0.022, 0.016, 0.014], 'steel', { r: 0.006 }); for (const s of both) g.lathe(at(s * 0.078, 0.03, z, rz(-Math.PI / 2)), [[0.0001, -0.016], [0.024, -0.017], [0.03, -0.01], [0.03, 0.01], [0.024, 0.017], [0.0001, 0.016]], 'plastic', { color: '#f0e4cc', segs: 22 }); }
  },
};
