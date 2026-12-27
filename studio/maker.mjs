// Turns one moment of a movement into triangles. Runs on several cores.
import { parentPort } from 'node:worker_threads';
import os from 'node:os';
import { Geo, add, lerp, rot, rx, xf, on, then, euler, blend, rbox, cone } from './geo.mjs';
import { person } from './person.mjs';
import { LOOKS } from './home.mjs';
import { poseAt } from './motion.mjs';
import { sortBoxes } from './bvh.mjs';
export function make(clip, i, look = 'YOU') {
  const g = new Geo({ coarse: 1.42, moving: true }), { pose, X } = poseAt(clip, i), out = person(g, LOOKS[look], pose, X);
  if (pose.pad > 0) { const m = lerp(pose.hands[0].p, pose.hands[1].p, 0.5), T = euler(pose.torso), k = 1 - pose.pad, at = add(lerp(add(m, [0, 0.035, 0.085]), add(pose.pelvis, rot(T, [0, 0.14, -0.02])), k), [0, 0, 0]), P = then(X, xf(at, rx(-0.3)));
    const f = blend([rbox([0, 0, 0], [0.05, 0.017, 0.032], 0.016), cone([-0.05, 0, 0.005], [-0.066, -0.004, 0.05], 0.021, 0.015, 0.02), cone([0.05, 0, 0.005], [0.066, -0.004, 0.05], 0.021, 0.015, 0.02)]); g.sdf(f, [[-0.1, -0.04, -0.05], [0.1, 0.04, 0.08]], 0.0032, 'plastic', { X: P, color: '#f1f0ee' }); for (const x of [-0.026, 0.026]) g.lathe(then(P, xf([x, 0.015, 0.012])), [[0.006, 0], [0.006, 0.008], [0.0095, 0.01], [0.0095, 0.013], [0.0001, 0.013]], 'rubber', { color: '#33343a', segs: 16 }); g.box(then(P, xf([0, 0.0175, -0.012])), [0.012, 0.0012, 0.003], 'led'); }
  const r = sortBoxes(g.done()), a = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; void a; for (let k = 0; k < 3; k++) { lo[k] = r.nodes[k]; hi[k] = r.nodes[4 + k]; }
  return { A: r.A, S: r.S, nodes: r.nodes, lo, hi, head: out.head, feet: X.t };
}
if (parentPort) { try { os.setPriority(10); } catch { /* fine */ } parentPort.on('message', ({ id, clip, i, look }) => { try { const m = make(clip, i, look); parentPort.postMessage({ id, ...m }, [m.A.buffer, m.S.buffer, m.nodes.buffer]); } catch (e) { parentPort.postMessage({ id, error: e.stack }); } }); }
