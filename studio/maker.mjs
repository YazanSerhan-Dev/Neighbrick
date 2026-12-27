// Turns one moment of a movement into triangles. Runs on several cores.
import { parentPort } from 'node:worker_threads';
import os from 'node:os';
import { Geo, add, sub, mul, dot, cross, norm, lerp, rot, rx, xf, on, then, euler, blend, rbox, cone } from './geo.mjs';
import { person } from './person.mjs';
import { LOOKS } from './home.mjs';
import { poseAt } from './motion.mjs';
import { sortBoxes } from './bvh.mjs';
export function make(clip, i, look = 'YOU') {
  const g = new Geo({ coarse: 1.42, moving: true }), { pose, X } = poseAt(clip, i), out = person(g, LOOKS[look], pose, X);
  if (pose.pad > 0) { const m = lerp(pose.hands[0].p, pose.hands[1].p, 0.5), T = euler(pose.torso), k = 1 - pose.pad, at = add(lerp(add(m, [0, 0.035, 0.085]), add(pose.pelvis, rot(T, [0, 0.14, -0.02])), k), [0, 0, 0]), P = then(X, xf(at, rx(-0.3)));
    const f = blend([rbox([0, 0, 0], [0.05, 0.017, 0.032], 0.016), cone([-0.05, 0, 0.005], [-0.066, -0.004, 0.05], 0.021, 0.015, 0.02), cone([0.05, 0, 0.005], [0.066, -0.004, 0.05], 0.021, 0.015, 0.02)]); g.sdf(f, [[-0.1, -0.04, -0.05], [0.1, 0.04, 0.08]], 0.0032, 'plastic', { X: P, color: '#f1f0ee' }); for (const x of [-0.026, 0.026]) g.lathe(then(P, xf([x, 0.015, 0.012])), [[0.006, 0], [0.006, 0.008], [0.0095, 0.01], [0.0095, 0.013], [0.0001, 0.013]], 'rubber', { color: '#33343a', segs: 16 }); g.box(then(P, xf([0, 0.0175, -0.012])), [0.012, 0.0012, 0.003], 'led'); }
  const T = euler(pose.torso), belly = add(pose.pelvis, rot(T, [0, 0.2, 0]));
  if (pose.phone > 0) { // in the palm, with its screen to the face. It comes out of a pocket
    const h = pose.hands[pose.held], k = pose.phone, palm = add(h.p, add(mul(norm(h.d), 0.092), mul(norm(h.up), -0.03))), face = add(pose.pelvis, rot(T, [0, 0.62, 0.05]));
    const n = norm(sub(face, palm)), up = norm(sub(norm(h.d), mul(n, dot(norm(h.d), n)))), side = cross(up, n), P = then(X, { t: lerp(belly, palm, k), R: [side, up, n] });
    g.box(P, [0.036, 0.074, 0.0042], 'plastic', { r: 0.004, color: '#2b2d35' }); g.box(then(P, xf([-0.02, 0.055, -0.0052])), [0.011, 0.013, 0.0016], 'plastic', { r: 0.0012, color: '#15161a' });
  }
  if (pose.lap > 0) { // on the knees. Closed it fits behind the arms, and it opens on the way
    const k = pose.lap, at = lerp(belly, add(pose.pelvis, pose.lapAt), k), P = then(X, xf(at, rx((1 - k) * 1.5 + 0.09 * k))), hinge = then(P, xf([0, 0.008, 0.094], rx(-Math.PI / 2 + 1.92 * k * k)));
    g.box(P, [0.142, 0.0075, 0.096], 'plastic', { r: 0.005, color: '#b7bac2' }); g.box(then(P, xf([0, 0.0082, -0.012])), [0.122, 0.0008, 0.045], 'plastic', { color: '#30323a' });
    g.box(then(hinge, xf([0, 0.096, 0])), [0.142, 0.096, 0.0042], 'plastic', { r: 0.004, color: '#b7bac2' }); g.box(then(hinge, xf([0, 0.096, -0.0046])), [0.134, 0.088, 0.0006], 'plastic', { color: '#101218' }); g.lathe(then(hinge, xf([0, 0.1, 0.0042], rx(Math.PI / 2))), [[0.0001, 0.0006], [0.013, 0.0006], [0.013, 0]], 'plastic', { color: '#8d919c', segs: 24 });
  }
  const r = sortBoxes(g.done()), a = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; void a; for (let k = 0; k < 3; k++) { lo[k] = r.nodes[k]; hi[k] = r.nodes[4 + k]; }
  return { A: r.A, S: r.S, nodes: r.nodes, lo, hi, head: out.head, feet: X.t };
}
if (parentPort) { try { os.setPriority(10); } catch { /* fine */ } parentPort.on('message', ({ id, clip, i, look }) => { try { const m = make(clip, i, look); parentPort.postMessage({ id, ...m }, [m.A.buffer, m.S.buffer, m.nodes.buffer]); } catch (e) { parentPort.postMessage({ id, error: e.stack }); } }); }
