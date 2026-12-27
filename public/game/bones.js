// The skeleton. A pose says where hands and feet are, and the elbows and knees follow from that. The studio
// uses the same numbers to put the clothes on, so nothing is ever in the wrong place.
import { add, cross, dot, len, lerp, mul, norm, sub } from './maths.js';

// Three axes, column after column, like in studio/geo.mjs
const rot = (R, p) => [R[0][0] * p[0] + R[1][0] * p[1] + R[2][0] * p[2], R[0][1] * p[0] + R[1][1] * p[1] + R[2][1] * p[2], R[0][2] * p[0] + R[1][2] * p[1] + R[2][2] * p[2]];
const mm = (A, B) => B.map((c) => rot(A, c));
const ry = (a) => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]], rx = (a) => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]], rz = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
export const euler = ([pitch = 0, yaw = 0, roll = 0] = []) => mm(ry(yaw), mm(rx(pitch), rz(roll)));
export { rot };

export const TORSO = 0, HEAD = 1, UPPER = 2, LOWER = 4, HAND = 6, THIGH = 8, SHIN = 10, FOOT = 12, BONES = 14; // the left one, and the right one is one more
const ARM = [0.275, 0.25], LEG = [0.43, 0.42];

function bend(from, to, l1, l2, pole) {
  let d = sub(to, from), L = len(d); const most = (l1 + l2) * 0.998, least = Math.abs(l1 - l2) + 0.03; if (L > most) { d = mul(d, most / L); L = most; to = add(from, d); } else if (L < least) { d = mul(L > 1e-5 ? d : [0, -1, 0.001], least / Math.max(L, 1e-5)); L = least; to = add(from, d); }
  const u = norm(d), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = norm(sub(pole, mul(u, dot(pole, u))));
  return [add(from, add(mul(u, a), mul(p, h))), to, norm(cross(u, p))];
}

/** Standing with the arms a little to the side. This is how the clothes are made. */
export const REST = { pelvis: [0, 0.925, 0], torso: [0, 0, 0], head: [0, 0, 0], hands: [-1, 1].map((s) => ({ p: [s * 0.497, 0.949, 0.016], d: norm([s * 0.643, -0.766, 0.03]), up: norm([s * 0.766, 0.643, 0]), curl: 0.4, pole: [s * 0.25, -0.2, -1] })), feet: [-1, 1].map((s) => ({ p: [s * 0.1, 0.08, 0], yaw: s * 0.1, pitch: 0, pole: [s * 0.12, 0.3, 1] })) };

/** Where every joint is. `wide` is how broad the shoulders are. */
export function joints(pose, wide = 1) {
  const T = euler(pose.torso), P = pose.pelvis, at = (p) => add(P, rot(T, p)), H = mm(T, euler(pose.head)), headAt = add(at([0, 0.475, -0.005]), add(rot(T, [0, 0.034, 0.008]), rot(H, [0, 0.128, 0.02])));
  const arms = [0, 1].map((i) => { const s = i ? 1 : -1, sh = at([s * 0.165 * wide, 0.42, 0]), h = pose.hands[i], [el, wr, axis] = bend(sh, h.p, ARM[0], ARM[1], h.pole ?? [s * 0.6, -0.8, -0.35]); return { s, sh, el, wr, axis, d: norm(h.d ?? sub(wr, el)), up: h.up ?? [0, 1, 0] }; });
  const legs = [0, 1].map((i) => { const s = i ? 1 : -1, hip = at([s * 0.085, -0.03, 0]), f = pose.feet[i], [kn, an, axis] = bend(hip, f.p, LEG[0], LEG[1], f.pole ?? [s * 0.12, 0.3, 1]); return { s, hip, kn, an, axis, R: euler([f.pitch ?? 0, f.yaw ?? s * 0.12, 0]) }; });
  return { P, T, H, headAt, arms, legs, at };
}

const frame = (y, side) => { const x = norm(sub(side, mul(y, dot(side, y)))); return [x, y, cross(x, y)]; };
const frames = (j) => {
  const o = []; o[TORSO] = [j.T, j.P]; o[HEAD] = [j.H, j.headAt];
  j.arms.forEach((a, i) => { o[UPPER + i] = [frame(norm(sub(a.el, a.sh)), a.axis), a.sh]; o[LOWER + i] = [frame(norm(sub(a.wr, a.el)), a.axis), a.el]; const n = norm(sub(a.up, mul(a.d, dot(a.up, a.d)))); o[HAND + i] = [[cross(a.d, n), a.d, n], a.wr]; });
  j.legs.forEach((l, i) => { o[THIGH + i] = [frame(norm(sub(l.kn, l.hip)), l.axis), l.hip]; o[SHIN + i] = [frame(norm(sub(l.an, l.kn)), l.axis), l.kn]; o[FOOT + i] = [l.R, l.an]; });
  return o;
};
const START = frames(joints(REST));

/** The 14 bones as three rows of four numbers each, ready for the graphics card. They move the clothes from REST to the pose. */
export function bonesOf(pose, wide = 1, out = new Float32Array(BONES * 12)) {
  const j = joints(pose, wide), now = frames(j);
  for (let b = 0; b < BONES; b++) {
    const [R, t] = now[b], [Q, q] = START[b], k = b === TORSO ? wide : 1; // R * scale * Q turned back
    for (let r = 0; r < 3; r++) { let last = t[r]; for (let c = 0; c < 3; c++) { const v = R[0][r] * Q[0][c] * k + R[1][r] * Q[1][c] + R[2][r] * Q[2][c]; out[b * 12 + r * 4 + c] = v; last -= v * q[c]; } out[b * 12 + r * 4 + 3] = last; }
  }
  return { bones: out, joints: j };
}
export { add, cross, dot, len, lerp, mul, norm, sub };
