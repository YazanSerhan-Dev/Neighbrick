// A cabinet with a place for every rare thing in every state, for the pictures in the details window.
// One column for each thing, and the finished ones at the bottom.
import { xf, ry } from './geo.mjs';
import { HOW_MANY, MOST_LOOKS, rare } from './rare.mjs';
const at = (x, y, z, yaw = 0) => xf([x, y, z], ry(yaw));
const W = 0.24, H = 0.32, D = 0.24, wide = W * HOW_MANY, high = H * MOST_LOOKS;
export const CELLS = [HOW_MANY, MOST_LOOKS];
export const camera = { pos: [0, high / 2, 9], look: [0, high / 2, 0], fov: 2 * Math.atan(wide / 2 / (9 - D)) * 180 / Math.PI };
export const PARTS = {
  cabinet(g) {
    g.box(at(0, high / 2, -0.01), [wide / 2, high / 2, 0.01], 'corner', { r: 0.001 });
    for (let i = 0; i <= HOW_MANY; i++) g.box(at(-wide / 2 + i * W, high / 2, D / 2), [0.006, high / 2, D / 2], 'walnut', { r: 0.002 });
    for (let j = 0; j <= MOST_LOOKS; j++) g.box(at(0, j * H, D / 2), [wide / 2, 0.006, D / 2], 'walnut', { r: 0.002 });
  },
  things(g) { for (let i = 0; i < HOW_MANY; i++) for (let j = 0; j < MOST_LOOKS; j++) rare(g, at(-wide / 2 + (i + 0.5) * W, high - (j + 1) * H + 0.006, 0.12), i, j + 1); },
};
export const BIG = 4;
export function lights() {
  const quad = (x, y, z, w, h, e) => { const l = Math.hypot(x, y - high / 2, z), n = [-x / l, (high / 2 - y) / l, -z / l], u = [n[2], 0, -n[0]].map((v) => v / Math.hypot(n[0], n[2])), v = [n[1] * u[2], n[2] * u[0] - n[0] * u[2], -n[1] * u[0]]; return { kind: 1, p: [x, y, z], u: u.map((k) => k * w / 2), v: v.map((k) => k * h / 2), n, area: w * h, e }; };
  return [quad(-1.7, high + 0.7, 3.2, 1.6, 1.6, [15, 10.8, 7]), quad(1.9, high / 2, 3.4, 1, 2, [3.2, 3.6, 5.4]), quad(0, high / 2, 7, 1.5, 1.5, [5, 4.4, 4]), quad(-1.5, 0.2, 4, 1, 1, [2.4, 2, 2]), quad(0.4, high + 1.4, 3, 1, 1, [5, 4.4, 4])];
}
