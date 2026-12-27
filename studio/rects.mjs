// Where on the picture somebody is in every moment, so only that part has to be drawn and stored. Also writes the lists for the renderer.
import fs from 'node:fs';
import { NAMES, clipOf, framesOf, poseAt } from './motion.mjs';
import { LOOKS } from './home.mjs';
import { SETS } from './sets.mjs';
import { add, sub, rot, on, norm, cross, dot, euler, lerp, mul } from './geo.mjs';
export const lens = (set) => { const { W, H, cam } = SETS[set], fwd = norm(sub(cam.look, cam.pos)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd), tanX = Math.tan(cam.fov * Math.PI / 360); return (p, r = 0) => { const d = sub(p, cam.pos), k = W / 2 / tanX / dot(d, fwd); return [W / 2 + dot(d, right) * k, H / 2 - dot(d, up) * k, r * k]; }; };
if (process.argv[1].endsWith('rects.mjs')) {
  const rects = {}; let area = 0, count = 0;
  for (const c of NAMES) {
    const set = c.split('/')[0], { W, H } = SETS[set], px = lens(set), n = framesOf(c), boxes = [];
    for (let i = 0; i < n; i++) { const { pose, X } = poseAt(c, i), T = euler(pose.torso), P = pose.pelvis, at = (p) => add(P, rot(T, p)), pts = [[at([0, 0, 0]), 0.24], [at([0, 0.3, 0]), 0.26], [at([0, 0.67, 0.03]), 0.24], ...pose.hands.flatMap((h, k) => [[h.p, 0.17], [add(lerp(at([(k ? 1 : -1) * 0.165, 0.42, 0]), h.p, 0.5), mul(norm(h.pole), 0.16)), 0.12]]), ...pose.feet.map((f) => [f.p, 0.24])]; let b = [1e9, 1e9, -1e9, -1e9]; for (const [p, r] of pts) { const [x, y, q] = px(on(X, p), r); b = [Math.min(b[0], x - q), Math.min(b[1], y - q), Math.max(b[2], x + q), Math.max(b[3], y + q)]; } boxes.push([Math.max(0, b[0] - 44), Math.max(0, b[1] - 16), Math.min(W, b[2] + 44), Math.min(H, b[3] + 26)]); }
    const up2 = (v) => Math.ceil(v / 16) * 16, w = Math.min(Math.floor(W / 16) * 16, Math.max(48, up2(Math.max(...boxes.map((b) => b[2] - b[0]))))), h = Math.min(Math.ceil(H / 4) * 4, up2(Math.max(...boxes.map((b) => b[3] - b[1])))), fit = (v, max) => Math.round(Math.max(0, Math.min(max, v)) / 2) * 2;
    let at = boxes.map((b) => [fit((b[0] + b[2] - w) / 2, W - w), fit((b[1] + b[3] - h) / 2, H - h)]); if (clipOf(c).loop) { const m = [0, 1].map((k) => { const v = at.map((a) => a[k]).sort((x, y) => x - y); return fit((v[0] + v.at(-1)) / 2, 9999); }); at = at.map(() => m); }
    rects[c] = { w, h, at }; area += w * h * n; count += n; console.log(c.padEnd(20), n, `${w}x${h}`, at[0], at.at(-1));
  }
  fs.writeFileSync('rects.json', JSON.stringify(rects)); console.log(count, 'pictures', (area / count / 1000).toFixed(0), 'thousand dots each');
  const people = Object.keys(LOOKS), list = (set, who) => ({ set, wall: 3, spp: 56, envSpp: 40, out: 'clips', rects, jobs: who.flatMap((look) => NAMES.filter((c) => c.startsWith(`${set.split('-')[0]}/`)).map((clip) => ({ look, clip, frames: framesOf(clip) }))) });
  fs.writeFileSync('people-1.json', JSON.stringify(list('home', people.slice(0, 4)))); fs.writeFileSync('people-2.json', JSON.stringify(list('home', people.slice(4)))); fs.writeFileSync('people-3.json', JSON.stringify(list('corner-tower', people)));
}
