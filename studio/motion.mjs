// How one person moves: where the feet stand, how the body follows, and what the hands do.
import { add, sub, mul, norm, lerp, rot, unrot, ry, euler, xf, on, then } from './geo.mjs';
import { SOFA, DOOR } from './home.mjs';
import { CDESK, CDOOR, CW } from './corner.mjs';
export const FPS = 24;
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); }, soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mixN = (a, b, t) => a + (b - a) * t, bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((t - a) / (b - a) * Math.PI) ** 2);
const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d; };
/** Someone's own space: where they are on the floor and which way they face. */
const root = (x, z, yaw) => ({ x, z, yaw }), frame = (r) => xf([r.x, 0, r.z], ry(r.yaw)), rootOf = (X) => root(X.t[0], X.t[2], Math.atan2(X.R[2][0], X.R[2][2]));
const world = (r, p) => on(frame(r), p), local = (r, p) => unrot(ry(r.yaw), sub(p, [r.x, 0, r.z]));

// ---------- poses, every number written out so that any two can be mixed
const hang = (s, pelvis, torso, swing = 0, bendBy = 0.32) => { const sh = add(pelvis, rot(euler(torso), [s * 0.165, 0.42, 0])), u = norm([s * 0.16, -Math.cos(swing), Math.sin(swing)]), b = swing + bendBy, f = norm([s * 0.05, -Math.cos(b), Math.sin(b)]); return { p: add(sh, add(mul(u, 0.275), mul(f, 0.25))), d: f, up: norm([s, 0.0, 0.15]), curl: 0.85, pole: [s * 0.35, 0, -1] }; };
const stand = ({ pelvis = [0, 0.925, 0], torso = [0.03, 0, 0], head = [0, 0, 0], swing = [0, 0], bendBy = [0.3, 0.3], feet, gaze = [0, 0, 1], smile = 0.5, brow = 0.3, blink = 0, mouth = 0 } = {}) => ({ pelvis, torso, head, gaze, smile, brow, blink, mouth, hem: -0.085, hands: [-1, 1].map((s, i) => hang(s, pelvis, torso, swing[i], bendBy[i])), feet: feet ?? [-1, 1].map((s) => ({ p: [s * 0.1, 0.08, 0], yaw: s * 0.12, pitch: 0, pole: [s * 0.12, 0.3, 1] })) });
const mixPose = (a, b, t) => { if (t <= 0) return a; if (t >= 1) return b; const m = (x, y) => (typeof x === 'number' ? mixN(x, y, t) : Array.isArray(x) ? x.map((v, i) => m(v, y[i])) : Object.fromEntries(Object.keys(x).map((k) => [k, m(x[k], y[k])]))); return m(a, b); };
/** The same pose seen from another place on the floor. */
const rebase = (pose, from, to) => { const R = (v) => unrot(ry(to.yaw), rot(ry(from.yaw), v)), P = (p) => local(to, world(from, p)), dy = from.yaw - to.yaw; return { ...pose, pelvis: P(pose.pelvis), torso: [pose.torso[0], pose.torso[1] + dy, pose.torso[2]], hands: pose.hands.map((h) => ({ ...h, p: P(h.p), d: R(h.d), up: R(h.up), pole: R(h.pole) })), feet: pose.feet.map((f) => ({ ...f, p: P(f.p), yaw: f.yaw + dy, pole: R(f.pole) })) }; };

// ---------- 1. gaming on the sofa. Everything repeats after 4 s, and is the same at 0 and 2 s, so there are two moments to leave
const seats = [-0.42, 0.44].map((x) => rootOf(then(SOFA, xf([x, 0, 0.12]))));
function gaming(t) {
  const w = t / 2 * TAU, half = t % 4 >= 2, v = t % 2, e = half ? Math.sin(v / 2 * Math.PI) ** 2 : 0, steer = 0.045 * Math.sin(w) + (half ? 0.11 * e * Math.sin(w * 1) : 0), hop = half ? bump(v, 0.55, 1.35) : 0;
  const j = (k, p) => 0.0035 * Math.sin(w * k + p) - 0.0035 * Math.sin(p), torso = [0.42 + 0.012 * Math.sin(w) - 0.1 * hop, 0.04 + steer, -steer * 0.8], mid = [0 + steer * 0.35, 0.665 + 0.07 * hop, 0.43];
  return { pelvis: [0, 0.565, -0.02], torso, head: [-0.38 + 0.1 * hop + 0.02 * Math.sin(w * 2), 0.16 - steer * 0.9, 0.03 + steer * 0.9], gaze: [-0.25 + 0.12 * Math.sin(w) * (half ? 1 : 0.4), -0.03, 1], smile: 0.6 + 0.6 * hop, brow: 0.4 + 1.2 * hop, mouth: 0.75 * hop, blink: bump(v, half ? 0.2 : 0.9, half ? 0.42 : 1.12), hem: -0.055,
    hands: [-1, 1].map((s) => ({ p: add(mid, [s * 0.075, j(3, s) + s * steer * 0.25, j(4, s * 2)]), d: norm([-s * 0.35, 0.15, 0.6]), up: norm([s * 0.55, 0.75, -0.2]), curl: 1 + 0.12 * Math.sin(w * 5 + s) - 0.12 * Math.sin(s), pole: norm([s, -0.45, -0.2]) })),
    feet: [{ p: [-0.17, 0.08 + 0, 0.5], yaw: -0.2, pitch: 0, pole: [-0.25, 0.5, 1] }, { p: [0.17, 0.08 + 0.03 * Math.max(0, Math.sin(w * 2)) ** 2, 0.44], yaw: 0.22, pitch: 0.28 * Math.max(0, Math.sin(w * 2)) ** 2, pole: [0.25, 0.5, 1] }], pad: 1 };
}
// ---------- 2. coding at the desk
const chair = rootOf(then(CDESK, xf([0, 0, 0.68], ry(Math.PI))));
function coding(t) { // the hands are on the keyboard
  const w = t / 2 * TAU, half = t % 4 >= 2, v = t % 2, m = half ? soft(clamp(v / 0.45)) * soft(clamp((2 - v) / 0.45)) : 0, look = half ? soft(clamp(v / 0.4)) * soft(clamp((2 - v) / 0.4)) : 0, tap = (k, p) => 0.013 * Math.max(0, Math.sin(w * k + p)) - 0.013 * Math.max(0, Math.sin(p));
  const type = 1 - m; return { pelvis: [0, 0.58, -0.02], torso: [0.1 + 0.02 * Math.sin(w), 0.02 * Math.sin(w) - 0.06 * m, 0], head: [0.02 + 0.025 * Math.sin(w * 2), 0.28 - 0.42 * look, 0.02 + 0.03 * Math.sin(w)], gaze: [-0.25 + 0.2 * look, -0.08, 1], smile: 0.4, brow: 0.3 + 0.4 * look, mouth: 0, blink: bump(v, half ? 1.0 : 0.6, half ? 1.22 : 0.82), hem: -0.055,
    hands: [{ p: [-0.12 - 0.17 * m + 0.012 * type * Math.sin(w * 2), 0.81 + type * tap(7, 0) + 0.035 * Math.sin(m * Math.PI), 0.42 + 0.02 * m + 0.012 * m * Math.sin(w * 3)], d: norm([0.12 * type, -0.12, 1]), up: norm([0, 1, 0.1]), curl: 0.55 + 0.25 * type * Math.max(0, Math.sin(w * 6)), pole: norm([-0.6, -0.8, -0.35]) }, { p: [0.12 + 0.014 * Math.sin(w * 3), 0.81 + tap(6, 1), 0.4], d: norm([-0.12, -0.12, 1]), up: norm([0, 1, 0.1]), curl: 0.55 + 0.25 * (Math.max(0, Math.sin(w * 7 + 1)) - Math.max(0, Math.sin(1))), pole: norm([0.6, -0.8, -0.35]) }],
    feet: [{ p: [-0.11, 0.08, 0.34], yaw: -0.12, pitch: 0, pole: [-0.12, 0.3, 1] }, { p: [0.12, 0.1, 0.2], yaw: 0.12, pitch: 0.4, pole: [0.12, 0.3, 1] }], pad: 0 };
}
// ---------- 3. dancing by the record player, two beats a second
const floors = [root(1.58, 3.72, -0.14), root(-0.72, 3.74, 0.1)];
function dancing(t) {
  const w = t / 2 * TAU, half = t % 4 >= 2, v = t % 2, e = half ? soft(clamp(v / 0.4)) * soft(clamp((2 - v) / 0.4)) : 0, s1 = Math.sin(w), beat = Math.cos(w * 4), c2 = Math.sin(w * 2), pelvis = [0.075 * s1, 0.893 + 0.02 * beat, 0.01 * c2], torso = [0.05 + 0.03 * beat, 0.24 * s1, 0.11 * s1];
  const lift = [Math.max(0, s1) ** 1.5, Math.max(0, -s1) ** 1.5];
  const up = (s, k) => { const sh = add(pelvis, rot(euler(torso), [s * 0.165, 0.42, 0])); return { p: add(sh, [s * (0.17 + 0.05 * c2 * s), 0.3 + 0.1 * k + 0.05 * beat, 0.12]), d: norm([s * 0.15 + 0.25 * s1, 1, 0.1]), up: norm([s * 0.2, 0, -1]), curl: 0.55, pole: norm([s, -0.35, 0.1]) }; };
  const low = (s, k) => { const sh = add(pelvis, rot(euler(torso), [s * 0.165, 0.42, 0])); return { p: add(sh, [s * (0.05 + 0.07 * k), -0.2 + 0.13 * k + 0.02 * beat, 0.24]), d: norm([-s * 0.3, 0.9 + 0.3 * k, 0.45]), up: norm([s * 0.75, 0.2, -0.6]), curl: 1.15, pole: norm([s * 0.5, -1, -0.35]) }; };
  const mixH = (a, b, k) => ({ p: lerp(a.p, b.p, k), d: norm(lerp(a.d, b.d, k)), up: norm(lerp(a.up, b.up, k)), curl: mixN(a.curl, b.curl, k), pole: norm(lerp(a.pole, b.pole, k)) });
  return { pelvis, torso, head: [0.02 - 0.07 * beat, -0.12 * s1, -0.13 * s1], gaze: [0, 0, 1], smile: 1.15, brow: 0.7, mouth: 0.35 * e, blink: 0.9 - 0.9 * bump(v, 0.5, 1.5) * (half ? 1 : 0), hem: -0.085,
    hands: [mixH(low(-1, 0.5 + 0.5 * s1), up(-1, 0.5 + 0.5 * s1), e), mixH(low(1, 0.5 - 0.5 * s1), up(1, 0.5 - 0.5 * s1), e)], feet: [-1, 1].map((s, i) => ({ p: [s * 0.15, 0.08 + 0.075 * lift[i], 0.02 + 0.03 * lift[i]], yaw: s * 0.2, pitch: 0.75 * lift[i], pole: [s * 0.3, 0.3, 1] })), pad: 0 };
}

// ---------- quiet moments. Like the others, they are the same at 0 and 2 s, and only the second half has something special in it
const thigh = (s, lift = 0) => ({ p: [s * 0.15, 0.665 + lift, 0.2], d: norm([-s * 0.12, -0.12, 1]), up: norm([s * 0.25, 1, 0.1]), curl: 0.45, pole: norm([s, -0.6, -0.5]) });
/** On the sofa, leaning back, watching TV. */
function watching(t) {
  const w = t / 2 * TAU, half = t % 4 >= 2, v = t % 2, laugh = half ? bump(v, 0.35, 1.75) : 0, shake = laugh * Math.sin(w * 7) * 0.012;
  return { pelvis: [0, 0.565, -0.05 + 0.02 * laugh], torso: [-0.1 + 0.012 * Math.sin(w) + 0.13 * laugh + shake, 0.05, 0.03], head: [0.06 - 0.1 * laugh + 0.015 * Math.sin(w * 2), 0.16, -0.04 + 0.05 * laugh], gaze: [-0.2, -0.02, 1], smile: 0.5 + 0.7 * laugh, brow: 0.3 + 0.8 * laugh, mouth: 0.85 * laugh, blink: Math.max(bump(v, half ? 0.1 : 0.9, half ? 0.3 : 1.12), 0.55 * laugh), hem: -0.055,
    hands: [thigh(-1, 0.004 * Math.sin(w)), { ...thigh(1), p: [0.13, 0.67 + 0.05 * laugh, 0.17 - 0.03 * laugh] }], feet: [{ p: [-0.16, 0.08, 0.52], yaw: -0.2, pitch: 0, pole: [-0.25, 0.5, 1] }, { p: [0.17, 0.08, 0.46], yaw: 0.22, pitch: 0, pole: [0.25, 0.5, 1] }], pad: 0 };
}
/** At the desk with a hand on the mouse. Now and then he looks over his shoulder. */
function browsing(t) {
  const w = t / 2 * TAU, half = t % 4 >= 2, v = t % 2, look = half ? soft(v / 0.5) * soft((2 - v) / 0.55) : 0, m = Math.sin(w * 2) * (1 - look);
  return { pelvis: [0, 0.58, -0.03], torso: [0.03 + 0.015 * Math.sin(w), 0.02 * Math.sin(w) + 0.34 * look, 0], head: [0.06 + 0.02 * Math.sin(w * 2) - 0.08 * look, -0.05 + 0.05 * Math.sin(w) + 0.98 * look, 0.02 - 0.06 * look], gaze: [0.12 * Math.sin(w) + 0.45 * look, -0.05, 1], smile: 0.45 + 0.6 * look, brow: 0.3 + 0.5 * look, mouth: 0, blink: bump(v, half ? 0.18 : 0.9, half ? 0.42 : 1.12), hem: -0.055,
    hands: [{ p: [-0.3 + 0.016 * m, 0.805, 0.42 + 0.012 * Math.sin(w * 3) * (1 - look)], d: norm([0.1, -0.1, 1]), up: norm([0, 1, 0.1]), curl: 0.42, pole: norm([-0.7, -0.75, -0.3]) }, thigh(1)], feet: [{ p: [-0.11, 0.08, 0.34], yaw: -0.12, pitch: 0, pole: [-0.12, 0.3, 1] }, { p: [0.12, 0.1, 0.2], yaw: 0.12, pitch: 0.4, pole: [0.12, 0.3, 1] }], pad: 0 };
}
/** Asleep with the head on the arms. */
function napping(t) {
  const w = t / 4 * TAU, b = Math.sin(w - Math.PI / 2) * 0.5 + 0.5;
  return { pelvis: [0, 0.58, -0.05], torso: [0.93 - 0.022 * b, 0, 0], head: [0.3, 0.75, 0.42], gaze: [0, 0, 1], smile: 0.5, brow: 0, mouth: 0, blink: 1, hem: -0.055, hands: [{ p: [0.13, 0.795, 0.5], d: norm([1, 0, 0.12]), up: norm([0, 1, 0]), curl: 0.5, pole: norm([-1, 0.1, 0.1]) }, { p: [-0.13, 0.815, 0.44], d: norm([-1, 0, 0.12]), up: norm([0, 1, 0]), curl: 0.5, pole: norm([1, 0.1, 0.1]) }], feet: browsing(0).feet, pad: 0 };
}
/** From one pose to another in the same chair. */
const change = (a, b, at, time, more) => ({ time, at: (t) => { const k = soft(t / time), p = mixPose(a, b, k); return { pose: more ? more(p, t / time) : p, at }; } });

// ---------- getting up and sitting down
const plant = (t, a, b, from, to, high = 0.07) => { const k = soft((t - a) / (b - a)); return { ...mixPose(from, to, k), p: add(lerp(from.p, to.p, k), [0, high * Math.sin(k * Math.PI), 0]) }; };
const UP = 1.4, sofaOuts = seats.map((s) => { const p = world(s, [0, 0, 0.47]); return root(p[0], p[2], s.yaw); });
const sofaUp = (i) => (t) => {
  const a = watching(0), st = rebase(stand({ torso: [0.03, 0, 0], smile: 0.55 }), sofaOuts[i], seats[i]), k = ease((t - 0.4) / 0.85), lean = Math.sin(clamp((t - 0.12) / 1.05) * Math.PI) * 0.5;
  const pelvis = [0, mixN(a.pelvis[1], 0.925, ease((t - 0.52) / 0.75)), mixN(a.pelvis[2], 0.47, ease((t - 0.22) / 0.9))], torso = [mixN(a.torso[0], 0.03, k) + lean, mixN(0.05, 0, k), mixN(0.03, 0, k)], free = soft((t - 0.6) / 0.5), side = stand({ pelvis, torso, swing: [0.25 * (1 - k), 0.25 * (1 - k)] }), knee = (s) => ({ ...thigh(s), p: [s * 0.16, 0.655, 0.34] });
  return { pose: { ...st, pelvis, torso, head: lerp(a.head, [0, 0, 0], k), gaze: lerp(a.gaze, [0, 0, 1], k), smile: 0.55, brow: 0.4, blink: bump(t, 0.35, 0.6), mouth: 0, hem: mixN(-0.055, -0.085, k), hands: [0, 1].map((n) => mixPose(mixPose(a.hands[n], knee(n ? 1 : -1), soft(t / 0.42)), side.hands[n], free)), feet: [plant(t, 0.72, 1.06, a.feet[0], st.feet[0], 0.03), plant(t, 1.0, 1.34, a.feet[1], st.feet[1], 0.03)], pad: 0 }, at: seats[i] };
};
const DOWN = 1.35, beside = world(chair, [-0.43, 0, 0.02]), deskOut = root(beside[0], beside[2], chair.yaw);
/** From standing next to the chair to sitting at the desk. */
function deskDown(t) {
  const b = browsing(0), a = rebase(stand({ torso: [0.03, 0, 0], smile: 0.45 }), deskOut, chair), k = ease((t - 0.3) / 0.9), slide = ease((t - 0.1) / 0.85), pelvis = [mixN(-0.43, 0, slide), mixN(0.925, 0.58, ease((t - 0.45) / 0.8)), mixN(0.02, -0.03, slide) - 0.05 * Math.sin(k * Math.PI)], torso = [mixN(0.03, b.torso[0], k) + 0.4 * Math.sin(clamp((t - 0.25) / 0.95) * Math.PI), 0, 0.05 * Math.sin(k * Math.PI)], side = stand({ pelvis, torso, swing: [0.35 * k, 0.35 * k], bendBy: [0.3 + 0.7 * k, 0.3 + 0.7 * k] });
  return { pose: { ...b, pelvis, torso, head: lerp([0, 0, 0], b.head, k), gaze: lerp([0, -0.1, 1], b.gaze, k), smile: 0.45, brow: 0.3, blink: bump(t, 0.5, 0.75), mouth: 0, hem: mixN(-0.085, -0.055, k), hands: [0, 1].map((i) => mixPose(side.hands[i], b.hands[i], soft((t - 0.7) / 0.6))), feet: [plant(t, 0.4, 0.85, a.feet[0], b.feet[0], 0.06), plant(t, 0.02, 0.42, a.feet[1], { ...b.feet[1], p: [0.12, 0.08, 0.24], pitch: 0 }, 0.07)].map((f, i) => (i ? mixPose(f, b.feet[1], soft((t - 0.95) / 0.35)) : f)), pad: 0 }, at: chair };
}

// ---------- walking along a line on the floor
function curve(pts) { const P = [pts[0], ...pts, pts.at(-1)], out = []; for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 40; k++) { const t = k / 40, [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]]; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } out.push(pts.at(-1)); const L = [0]; for (let i = 1; i < out.length; i++) L.push(L[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])); return { length: L.at(-1), at: (s) => { s = clamp(s, 0, L.at(-1)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1), a = out[i - 1], b = out[i]; return { x: mixN(a[0], b[0], k), z: mixN(a[1], b[1], k), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } }; }
function walk(from, to, via) {
  const c = curve([[from.x, from.z], ...via, [to.x, to.z]]), STEP = 0.54, T = 0.47, n = Math.max(3, Math.round(c.length / STEP + 0.6)), time = n * T + 0.18, speedUp = 0.45, v = c.length / (time - speedUp), S = (t) => { t = clamp(t, 0, time); return t < speedUp ? v * t * t / 2 / speedUp : t > time - speedUp ? c.length - v * (time - t) ** 2 / 2 / speedUp : v * (t - speedUp / 2); };
  // The body turns towards the line at the start, and to where it has to look at the end. A smoothed line keeps corners soft
  const dir = (t) => { let x = 0, z = 0; for (let i = -4; i <= 6; i++) { const y = c.at(S(t + i * 0.05)).yaw; x += Math.sin(y); z += Math.cos(y); } return Math.atan2(x, z); }, big = (a, b) => Math.min(1.1, 0.45 + Math.abs(turnTo(a, b) - a) * 0.28);
  const d0 = big(from.yaw, dir(0.5)), d1 = big(to.yaw, dir(time - 0.5)), yaw = (t) => { const m = dir(t), a = turnTo(m, from.yaw), b = turnTo(m, to.yaw); return m + (a - m) * (1 - soft(t / d0)) + (b - m) * soft((t - time + d1) / d1); };
  const right = turnTo(from.yaw, dir(0.5)) - from.yaw < 0 ? 0 : 1; // the foot on the inside of the turn goes first
  const spot = (r, s) => ({ p: world(r, [s * 0.085, 0.08, 0]), yaw: r.yaw + s * 0.1 }), start = [-1, 1].map((s) => ({ p: world(from, [s * 0.1, 0.08, 0]), yaw: from.yaw + s * 0.12 })), end = [-1, 1].map((s) => ({ p: world(to, [s * 0.1, 0.08, 0]), yaw: to.yaw + s * 0.12 }));
  const falls = [[{ t: -9, ...start[0] }], [{ t: -9, ...start[1] }]]; for (let k = 0; k <= n; k++) { const i = (k + right) % 2, land = 0.36 + k * T; if (k >= n - 1) falls[i].push({ t: Math.min(land, time - 0.02), ...end[i] }); else { const mid = land + 0.55 * T, r = { ...c.at(S(mid)), yaw: yaw(mid) }; falls[i].push({ t: land, ...spot(r, i ? 1 : -1) }); } }
  const foot = (i, t, r) => { const f = falls[i]; let k = 0; while (k < f.length - 1 && t >= f[k + 1].t) k++; const a = f[k], b = f[k + 1], s = i ? 1 : -1, SW = 0.8 * T; let p = a.p, y = a.yaw, pitch = 0, lift = 0; if (b) { const off = b.t - SW, q = (t - off) / SW; b.yaw = turnTo(a.yaw, b.yaw); const far = clamp(Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) / 0.8); if (q <= 0) pitch = 0.62 * far * soft((t - off + 0.42 * T) / (0.42 * T)); else { const e = soft(q) * 0.65 + q * 0.35; p = lerp(a.p, b.p, e); y = mixN(a.yaw, b.yaw, soft(q)); pitch = far * (q < 0.55 ? mixN(0.62, -0.05, soft(q / 0.55)) + 0.18 * Math.sin(q / 0.55 * Math.PI) : mixN(-0.05, -0.26, soft((q - 0.55) / 0.45))); lift = (0.045 + 0.045 * far) * Math.sin(q * Math.PI) ** 1.3; } } if (k > 0 && t - a.t < 0.13 && !(b && t > b.t - SW)) pitch += -0.26 * clamp(Math.hypot(a.p[0] - f[k - 1].p[0], a.p[2] - f[k - 1].p[2]) / 0.8) * (1 - soft((t - a.t) / 0.13)); const raise = pitch > 0 ? Math.sin(pitch) * 0.11 : Math.sin(-pitch) * 0.035, on2 = local(r, [p[0], 0.08 + lift + raise, p[2]]); return { p: on2, yaw: y - r.yaw, pitch, pole: [s * 0.1, 0.25, 1] }; };
  return { time, at: (t) => { t = clamp(t, 0, time); const g = c.at(S(t)), r = { x: g.x, z: g.z, yaw: yaw(t) }, moving = soft(t / 0.35) * soft((time - t) / 0.4), ph = ((t - 0.36) / T + right) * Math.PI, sway = Math.sin(ph + Math.PI * 0.5 - 0.6), pelvis = [-0.018 * sway * moving, 0.925 - moving * (0.022 + 0.016 * Math.cos(2 * ph + 0.3)), 0.012 * moving], arm = 0.42 * Math.cos(ph + 0.5) * moving, ahead = turnTo(r.yaw, yaw(Math.min(time, t + 0.35))) - r.yaw;
    const torso = [0.03 + 0.035 * moving, 0.09 * Math.cos(ph + 0.5) * moving, -0.02 * sway * moving]; return { pose: { ...stand({ pelvis, torso, head: [0.0, clamp(ahead * 0.9, -0.6, 0.6) - torso[1], 0], swing: [-arm, arm], bendBy: [0.3 + Math.max(0, -arm) * 0.7, 0.3 + Math.max(0, arm) * 0.7], smile: 0.55, blink: bump(t, 1.1, 1.32), feet: [foot(0, t, r), foot(1, t, r)] }), pad: 0 }, at: r }; } };
}
const GROOVE = 0.7, flip = (f, T) => (t) => f(T - t), still = () => ({ ...stand(), pad: 0 });
const parts = (list) => { const total = list.reduce((s, p) => s + p.time, 0); return { time: total, at: (t) => { for (const p of list) { if (t < p.time || p === list.at(-1)) return p.at(Math.min(t, p.time)); t -= p.time; } } }; };
const doorX = (DOOR.x0 + DOOR.x1) / 2, inside = root(doorX, -0.75, 0), outside = { ...inside, yaw: Math.PI }, hub = root(-0.44, 1.74, 0.3), away = root(CW / 2 + 0.72, CDOOR.z, Math.PI / 2), back = { ...away, yaw: -Math.PI / 2 };
const entry = [[doorX, 0.1], [-2.55, 0.86], [-1.9, 1.16], [-1.3, 1.16]], toSeat = [[[0.08, 2.18]], [[0.02, 2.4], [0.42, 2.86], [0.82, 3.0]]], toFloor = [[[0.02, 2.4], [0.44, 3.02], [1.0, 3.52]], [[0.04, 2.36], [0.32, 2.92], [0.24, 3.4], [-0.2, 3.7]]], flipped = (p) => [...p].reverse();
const danceIn = (i) => ({ time: GROOVE, at: (t) => ({ pose: mixPose(still(), dancing(4 - GROOVE + t), soft(t / GROOVE)), at: floors[i] }) }), danceOut = (i) => ({ time: GROOVE, at: (t) => ({ pose: mixPose(dancing(t), still(), soft(t / GROOVE)), at: floors[i] }) });
const sitUp = (i) => ({ time: UP, at: sofaUp(i) }), sitDown = (i) => ({ time: UP, at: flip(sofaUp(i), UP) }), pick = (p, q) => ({ ...p, pad: soft((q - 0.2) / 0.45) }), put = (p, q) => ({ ...p, pad: 1 - soft((q - 0.35) / 0.45) }), arm = (p, q) => ({ ...p, hands: p.hands.map((h) => ({ ...h, p: add(h.p, [0, 0.07 * Math.sin(q * Math.PI), 0]) })) });
/** Something that goes on for as long as you like: a plain half, and one with something special in it. */
const loop = (name, f, at, special = true) => ({ [name]: { time: 2, loop: true, at: (t) => ({ pose: f(t), at }) }, ...(special ? { [`${name}!`]: { time: 2, loop: true, at: (t) => ({ pose: f(2 + t), at }) } } : {}) });
/** Every place somebody can be in, and every way from one to the next. "a>b" goes from a to b. */
export const CLIPS = {
  corner: {
    ...loop('desk', browsing, chair), ...loop('type', coding, chair), nap: { time: 4, loop: true, at: (t) => ({ pose: napping(t), at: chair }) },
    'desk>type': change(browsing(0), coding(0), chair, 0.6, arm), 'type>desk': change(coding(0), browsing(0), chair, 0.6, arm), 'desk>nap': change(browsing(0), napping(0), chair, 1.5), 'nap>desk': change(napping(0), browsing(0), chair, 1.1),
    'out>desk': parts([walk(back, deskOut, [[1.05, 1.25], [0.62, 1.02]]), { time: DOWN, at: deskDown }]), 'desk>out': parts([{ time: DOWN, at: flip(deskDown, DOWN) }, walk(deskOut, away, [[0.62, 1.02], [1.05, 1.25]])]),
  },
  home: {
    'door>hub': walk(inside, hub, entry), 'hub>door': walk(hub, outside, flipped(entry)),
    ...Object.assign({}, ...[0, 1].map((i) => ({
      ...loop(`sofa${i}`, watching, seats[i]), ...loop(`game${i}`, gaming, seats[i]), ...loop(`dance${i}`, dancing, floors[i]),
      [`sofa${i}>game${i}`]: change(watching(0), gaming(0), seats[i], 0.8, pick), [`game${i}>sofa${i}`]: change(gaming(0), watching(0), seats[i], 0.8, put),
      [`hub>sofa${i}`]: parts([walk(hub, sofaOuts[i], toSeat[i]), sitDown(i)]), [`sofa${i}>hub`]: parts([sitUp(i), walk(sofaOuts[i], hub, flipped(toSeat[i]))]),
      [`hub>dance${i}`]: parts([walk(hub, floors[i], toFloor[i]), danceIn(i)]), [`dance${i}>hub`]: parts([danceOut(i), walk(floors[i], hub, flipped(toFloor[i]))]),
    }))),
  },
};
export const NAMES = Object.entries(CLIPS).flatMap(([set, list]) => Object.keys(list).map((n) => `${set}/${n}`));
export const clipOf = (name) => { const [set, n] = name.split('/'); return CLIPS[set][n]; };
export const framesOf = (name) => Math.round(clipOf(name).time * FPS);
export const poseAt = (name, i) => { const { pose, at } = clipOf(name).at(i / FPS); return { pose, X: frame(at) }; };
