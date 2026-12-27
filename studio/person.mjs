// One person: a pose says where hands and feet are, the joints in between follow from that.
import { add, sub, mul, dot, cross, len, norm, lerp, rot, unrot, mm, euler, xf, on, then, along, hex, noise, cone, ell, smin, blend, bounds, I3, rnd } from './geo.mjs';
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function bend(from, to, l1, l2, pole) {
  let d = sub(to, from), L = len(d); const most = (l1 + l2) * 0.998; if (L > most) { d = mul(d, most / L); L = most; to = add(from, d); }
  const u = norm(d), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = norm(sub(pole, mul(u, dot(pole, u))));
  return [add(from, add(mul(u, a), mul(p, h))), to];
}

export function person(geo, look, pose, X) {
  const T = euler(pose.torso), P = pose.pelvis, at = (p) => add(P, rot(T, p)), H = mm(T, euler(pose.head)), neck = at([0, 0.475, -0.005]);
  const headAt = add(neck, add(rot(T, [0, 0.034, 0.008]), rot(H, [0, 0.128, 0.02]))), HX = { t: headAt, R: H }, K = 1.13;
  const w = look.slim ? 0.92 : 1;
  const arms = [0, 1].map((i) => { const s = i ? 1 : -1, sh = at([s * 0.165 * w, 0.42, 0]), h = pose.hands[i]; const [el, wr] = bend(sh, h.p, 0.275, 0.25, h.pole ?? [s * 0.6, -0.8, -0.35]); return { s, sh, el, wr, d: norm(h.d ?? sub(wr, el)), up: h.up ?? [0, 1, 0], curl: h.curl ?? 0.5 }; });
  const legs = [0, 1].map((i) => { const s = i ? 1 : -1, hip = at([s * 0.085, -0.03, 0]), f = pose.feet[i]; const [kn, an] = bend(hip, f.p, 0.43, 0.42, f.pole ?? [s * 0.12, 0.3, 1]); return { s, hip, kn, an, R: euler([f.pitch ?? 0, f.yaw ?? s * 0.12, 0]) }; });
  const put = (f, box, cell, mat, o) => geo.sdf(f, box, cell, mat, { X, ...o });
  const skin = hex(look.skin), red = [0.62, 0.14, 0.1];

  // ---- top
  const fold = (amount, scale) => (x, y, z) => amount * (noise(x * scale, y * scale * 1.7, z * scale) + 0.5 * noise(x * scale * 2.1 + 7, y * scale * 3, z * scale * 2.1));
  const flat = 0.7, tr = (p) => { const q = unrot(T, sub(p, P)); return q; };
  const trunk = blend([cone([0, -0.06, 0], [0, 0.12, 0], (look.over ? 0.203 : 0.172) * w, (look.over ? 0.158 : 0.142) * w), cone([0, 0.12, 0], [0, 0.31, 0], 0.14 * w, 0.158 * w, 0.06), cone([-0.09 * w, 0.385, 0], [0.09 * w, 0.385, 0], 0.088, 0.088, 0.09), cone([0, 0.42, 0], [0, 0.5, 0], 0.078, 0.064, 0.05), ...(look.chest ? [ell([-0.062, 0.29, 0.1], [0.065, 0.062, 0.075], I3, 0.06), ell([0.062, 0.29, 0.1], [0.065, 0.062, 0.075], I3, 0.06)] : [])]);
  const sleeve = arms.map((a) => ({ up: cone(a.sh, a.el, 0.063, 0.052, 0.05), low: cone(a.el, look.short ? lerp(a.sh, a.el, 0.75) : lerp(a.el, a.wr, 0.93), 0.052, look.loose ? 0.045 : 0.037, 0.03) }));
  const amp = look.loose ? 0.0055 : 0.0035, low = pose.hem ?? (pose.sits ? -0.055 : -0.085), hem = look.over ? low : -0.055 * (1 - Math.max(0, Math.min(1, (-0.055 - low) / 0.03)));
  const dist = (p, x, y, z) => Math.hypot(x - p[0], y - p[1], z - p[2]);
  const fF = (x, y, z, q) => { let n = noise(q[0] * 13, q[1] * 22, q[2] * 13) + 0.5 * noise(q[0] * 27 + 7, q[1] * 39, q[2] * 27), w = Math.max(0, Math.min(1, (Math.abs(q[0]) - 0.13) / 0.07)); if (w > 0) { const a = arms[q[0] > 0 ? 1 : 0], e = dist(a.el, x, y, z), k = dist(a.wr, x, y, z); n = n * (1 - w) + w * (noise(e * 34, 3, k * 9) + 0.5 * noise(e * 60, 9, k * 20)); } return amp * n; };
  const top = (x, y, z) => {
    const q = tr([x, y, z]); let d = trunk(q[0], q[1], q[2] / flat) * 0.82;
    d = Math.max(d, hem - q[1]); d = Math.max(d, q[1] - 0.503 - q[2] * -0.3); d = Math.max(d, 0.044 - Math.hypot(q[0], q[2] / 0.95) - Math.max(0, 0.47 - q[1]) * 3);
    for (const a of sleeve) { let e = look.short ? a.up.f(x, y, z) : smin(a.up.f(x, y, z), a.low.f(x, y, z), 0.03); if (look.short) { const i = sleeve.indexOf(a), A = arms[i], u = norm(sub(A.el, A.sh)); e = Math.max(e, dot(sub([x, y, z], A.sh), u) - 0.17); } d = smin(d, e, 0.045); }
    if (look.hood) d = smin(d, blend([ell([0, 0.47, -0.095], [0.115, 0.085, 0.062]), cone([-0.092, 0.485, -0.045], [-0.042, 0.445, 0.085], 0.034, 0.024, 0.03), cone([0.092, 0.485, -0.045], [0.042, 0.445, 0.085], 0.034, 0.024, 0.03)])(...q), 0.02);
    if (look.over) d += 0.005 * Math.exp(-(((q[1] - hem - 0.045) / 0.007) ** 2)) + 0.004 * Math.max(0, Math.min(1, (hem + 0.045 - q[1]) / 0.02));
    return d + fF(x, y, z, q);
  };
  const up = Math.max(0, Math.min(1, (-0.055 - low) / 0.03)), cutR = look.over ? 0.186 + 0.1 * up : 0.158 * w + 0.12 * up;
  const topC = hex(look.top), topC2 = look.stripes && hex(look.stripes);
  const joints = [...arms.flatMap((a) => [a.sh, a.el, a.wr])];
  put(top, bounds([at([0, -0.08, 0]), at([0, 0.5, 0]), at([0.2, 0.2, 0]), at([-0.2, 0.2, 0]), at([0, 0.2, 0.12]), at([0, 0.2, -0.12]), ...joints], 0.09), 0.0062, look.topMat ?? 'cloth', { colorAt: topC2 ? (x, y, z) => { const q = tr([x, y, z]); let v = q[1]; for (const a of arms) if (Math.abs(q[0]) > 0.17 * w || len(sub([x, y, z], lerp(a.sh, a.el, 0.6))) < 0.12 || len(sub([x, y, z], lerp(a.el, a.wr, 0.5))) < 0.15) if (Math.sign(q[0]) === a.s) v = 0.42 - dot(sub([x, y, z], a.sh), norm(sub(a.wr, a.sh))); return ((v + 1) / 0.062) % 1 < 0.32 ? topC2 : topC; } : () => topC });
  if (!look.hood) { const p = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * 2 * Math.PI, z = Math.sin(a) * 0.063; p.push(at([Math.cos(a) * 0.066, 0.492 + z * -0.42, z + 0.002])); } geo.tube(p, 0.0115, look.topMat ?? 'cloth', { X, color: look.shirt ?? look.top, caps: false, segs: 12 }); }

  // ---- trousers and shoes
  const legF = legs.map((l) => blend([cone(l.hip, l.kn, 0.092, 0.066, 0.05), cone(l.kn, lerp(l.kn, l.an, 0.94), 0.064, look.wide ? 0.062 : 0.05, 0.05)]));
  const hips = blend(look.over ? [ell([0, -0.02, -0.014], [0.14 * w, 0.095, 0.09])] : [ell([0, -0.02, -0.014], [0.148 * w, 0.1, 0.1]), cone([0, 0.0, 0], [0, 0.03, 0], 0.112 * w, 0.108 * w, 0.04)]);
  const fL = (x, y, z) => { const a = dist(legs[0].kn, x, y, z), b = dist(legs[1].kn, x, y, z), i = a < b ? 0 : 1, k = Math.min(a, b), an = dist(legs[i].an, x, y, z); return 0.0042 * (noise(k * 26, i * 5, an * 8) + 0.5 * noise(k * 50, i * 5 + 2, an * 17)) * Math.min(1, Math.abs(a - b) * 12); };
  put((x, y, z) => { let d = hips(...tr([x, y, z])) * 0.9; const s = smin(legF[0](x, y, z), legF[1](x, y, z), 0.008); d = smin(d, s, 0.055); if (cutR > 0.05) { const q = tr([x, y, z]); d = Math.max(d, Math.min(q[1] - hem - (look.over ? 0.018 : 0.01), cutR - Math.hypot(q[0], q[2] / 0.7))); } return d + fL(x, y, z); }, bounds([at([0.1, 0.08, 0]), at([-0.1, 0.08, 0]), at([0, 0, -0.1]), ...legs.flatMap((l) => [l.hip, l.kn, l.an])], 0.11), 0.0066, look.legMat ?? 'denim', { color: look.legs });
  for (const l of legs) {
    const SX = then(X, { t: add(l.an, rot(l.R, [0, -0.08, 0])), R: l.R });
    const upper = blend([cone([0, 0.05, -0.03], [0, 0.045, 0.06], 0.043, 0.04), cone([0, 0.042, 0.06], [0, 0.035, 0.135], 0.042, 0.036, 0.03), cone([0, 0.06, -0.02], [0, 0.1, -0.022], 0.043, 0.041, 0.03)]);
    if (look.socks) { geo.sdf((x, y, z) => Math.max(upper(x, y, z) + 0.004, -y + 0.004), [[-0.06, -0.005, -0.09], [0.06, 0.16, 0.19]], 0.005, 'knit', { X: SX, color: look.socks }); continue; }
    geo.sdf((x, y, z) => Math.max(upper(x, y, z), 0.022 - y, y - 0.108 + z * 0.12), [[-0.06, 0, -0.09], [0.06, 0.15, 0.19]], 0.0045, 'rubber', { X: SX, color: look.shoes });
    geo.sdf((x, y, z) => { const h = Math.max(0, Math.min(1, (z + 0.032) / 0.168)), d = Math.hypot(x, z + 0.032 - 0.168 * h) - 0.047 + 0.005 * h; return Math.max(d, Math.abs(y - 0.014) - 0.014) - 0.002; }, [[-0.065, -0.006, -0.1], [0.065, 0.04, 0.2]], 0.0045, 'rubber', { X: SX, color: '#efe9de' });
    geo.lathe(then(X, { t: lerp(l.kn, l.an, 0.93), R: along(sub(l.an, l.kn)) }), [[0.052, -0.016], [0.056, -0.012], [0.056, 0.014], [0.05, 0.016]], look.legMat ?? 'denim', { color: look.legs });
    for (let i = 0; i < 4; i++) geo.tube([[-0.02, 0.083 - i * 0.004, 0.035 + i * 0.019], [0, 0.087 - i * 0.004, 0.037 + i * 0.019], [0.02, 0.083 - i * 0.004, 0.035 + i * 0.019]], 0.0024, 'cloth', { X: SX, color: '#f4efe6', segs: 6 });
  }

  // ---- hands and lower arms
  for (const a of arms) {
    const d = a.d, n = norm(sub(a.up, mul(d, dot(a.up, d)))), side = mul(cross(d, n), a.s === 1 ? -1 : 1), c = a.curl, w0 = a.wr, prims = look.short ? [cone(lerp(a.sh, a.el, 0.35), a.el, 0.046, 0.039, 0.02), cone(a.el, lerp(a.el, a.wr, 0.35), 0.039, 0.038, 0.03), cone(lerp(a.el, a.wr, 0.35), w0, 0.038, 0.024, 0.03)] : [cone(lerp(a.el, a.wr, 0.7), w0, 0.031, 0.025, 0.02)];
    prims.push(ell(add(w0, add(mul(d, 0.046), mul(n, -0.002))), [0.038, 0.046, 0.0165], [side, d, n], 0.022));
    const pts = [w0, lerp(a.el, a.wr, 0.6)];
    for (let i = 0; i < 4; i++) {
      const L = [0.85, 1, 0.95, 0.75][i], b = add(w0, add(mul(d, 0.082), mul(side, (1.5 - i) * -0.0185))), turn = (g) => add(mul(d, Math.cos(g)), mul(n, -Math.sin(g)));
      const p1 = add(b, mul(turn(c * 0.6), 0.034 * L)), p2 = add(p1, mul(turn(c * 1.7), 0.026 * L)), p3 = add(p2, mul(turn(c * 2.5), 0.018 * L));
      prims.push(cone(b, p1, 0.0098, 0.0092, 0.008), cone(p1, p2, 0.0092, 0.0085, 0.004), cone(p2, p3, 0.0085, 0.0075, 0.004)); pts.push(p1, p3);
    }
    const t0 = add(w0, add(mul(d, 0.022), mul(side, -0.024))), t1 = add(t0, add(mul(d, 0.026), add(mul(side, -0.024), mul(n, -0.012)))), t2 = add(t1, add(mul(d, 0.026), add(mul(side, -0.004), mul(n, -0.01 * c))));
    prims.push(cone(t0, t1, 0.014, 0.011, 0.016), cone(t1, t2, 0.0108, 0.0085, 0.005)); pts.push(t2);
    if (look.short) pts.push(a.el, lerp(a.sh, a.el, 0.3));
    const far = blend(prims);
    put(far, bounds(pts, 0.045), 0.0032, 'skin', { colorAt: (x, y, z) => mixc(skin, red, 0.1 * Math.max(0, Math.min(1, (dot(sub([x, y, z], w0), d) - 0.07) / 0.06))) });
  }

  // ---- head. Everything here is measured from the middle of the skull.
  const headX = then(X, { t: HX.t, R: H }), S = (p) => mul(p, K), c = (a, b, ra, rb, k) => cone(S(a), S(b), ra * K, rb * K, k * K), e = (p, r, k, R) => ell(S(p), S(r), R, k * K);
  const blink = pose.blink ?? 0, eye = 0.0305, ey = 0.0, ez = 0.0735, er = 0.0172, shut = pose.eyes === 'shut', happy = pose.eyes === 'happy', smile = pose.smile ?? 0.4, open = pose.mouth ?? 0;
  const face = blend([e([0, 0.026, -0.012], [0.0815, 0.096, 0.097], 0.01), e([0, -0.04, 0.016], [0.0665, 0.073, 0.071], 0.045), c([0, -0.092, 0.05], [0, -0.1, 0.047], 0.022, 0.018, 0.035), e([-0.037, -0.032, 0.052], [0.03, 0.028, 0.03], 0.03), e([0.037, -0.032, 0.052], [0.03, 0.028, 0.03], 0.03),
    c([0, 0.006, 0.083], [0, -0.027, 0.101], 0.007, 0.0115, 0.014), e([-0.0095, -0.031, 0.093], [0.0075, 0.0065, 0.009], 0.007), e([0.0095, -0.031, 0.093], [0.0075, 0.0065, 0.009], 0.007), e([-0.081, -0.012, -0.012], [0.011, 0.029, 0.018], 0.01, euler([0, -0.35, 0])), e([0.081, -0.012, -0.012], [0.011, 0.029, 0.018], 0.01, euler([0, 0.35, 0])),
    c([0, -0.085, -0.02], [0, -0.16, -0.026], 0.046, 0.047, 0.03), c([-0.045, 0.024, 0.073], [-0.016, 0.022, 0.082], 0.008, 0.008, 0.016), c([0.045, 0.024, 0.073], [0.016, 0.022, 0.082], 0.008, 0.008, 0.016)]);
  const my = -0.063, mw = 0.0215 + smile * 0.0105, lipU = [], lipL = [];
  for (let i = 0; i < 6; i++) { const q = (t) => { const u = t / 3 - 1; return [u * mw, my - smile * 0.003 + smile * 0.0165 * u * u, 0.0875 - 0.0035 * u * u]; }; const a = q(i), b = q(i + 1), th = (t) => (0.0043 - 0.0011 * Math.min(1, smile)) * (1 - 0.6 * Math.abs(t / 3 - 1)); lipU.push(c(add(a, [0, 0.0025 + open * 0.004, 0]), add(b, [0, 0.0025 + open * 0.004, 0]), th(i), th(i + 1), 0.003)); lipL.push(c(add(a, [0, -0.0035 - open * 0.014 * (1 - (i / 3 - 1) ** 2), 0]), add(b, [0, -0.0035 - open * 0.014 * (1 - ((i + 1) / 3 - 1) ** 2), 0]), th(i) * 1.15, th(i + 1) * 1.15, 0.003)); }
  const lips = blend([...lipU, ...lipL]), socket = [-1, 1].map((s) => e([s * eye, ey, ez + 0.022], [0.021, 0.015, 0.017], 0.01)), ball = [-1, 1].map((s) => S([s * eye, ey, ez]));
  const lidTop = (shut || happy ? -0.02 : 0.0105 - 0.0215 * blink) * K, lidLow = (shut ? -0.0105 : happy ? -0.004 : -0.0105) * K;
  const mouth = open ? e([0, my - 0.003 - open * 0.005, 0.088], [mw * 0.86, 0.003 + open * 0.0085, 0.018], 0.003) : null;
  const headF = (x, y, z) => {
    let d = face(x, y, z); for (const s of socket) d = -smin(-d, s.f(x, y, z), s.k);
    for (const b of ball) { const r = Math.hypot(x - b[0], y - b[1], z - b[2]), up = Math.max(r - er * 1.09 * K, b[1] + lidTop + (x - b[0]) ** 2 * -24 * (1 - blink * 1.5) - y), low = Math.max(r - er * 1.06 * K, y - b[1] - lidLow); d = smin(d, Math.min(up, low), 0.004 * K); }
    d = smin(d, lips(x, y, z), 0.0035 * K); if (mouth) d = Math.max(d, -mouth.f(x, y, z)); return d;
  };
  const blush = [-1, 1].map((s) => S([s * 0.044, -0.03, 0.07]));
  geo.sdf(headF, [S([-0.11, -0.17, -0.13]), S([0.11, 0.14, 0.125])], 0.0029, 'skin', { X: headX, colorAt: (x, y, z) => {
    let q = skin; for (const b of blush) q = mixc(q, red, 0.2 * Math.exp(-(((x - b[0]) ** 2 + (y - b[1]) ** 2 + (z - b[2]) ** 2) / (0.02 * K) ** 2))); q = mixc(q, red, 0.16 * Math.exp(-((x ** 2 + (y + 0.03 * K) ** 2 + (z - 0.105 * K) ** 2) / (0.014 * K) ** 2)));
    if (mouth && mouth.f(x, y, z) < 0.0012 && z > 0.05) return [0.09, 0.012, 0.014]; const l = lips(x, y, z); if (l < 0.0016) q = mixc(q, look.lips ? hex(look.lips) : red, look.lips ? 0.75 : 0.3);
    if (look.beard) { const j = Math.max(0, Math.min(1, (-0.043 * K - y) / 0.02 + (Math.abs(x) - 0.03) * 12)); if (y < -0.02 * K && z > -0.02 && l > 0.002) q = mixc(q, hex(look.hair), 0.55 * Math.min(1, j)); }
    return q; } });
  if (mouth && open > 0.4) geo.tube([-3, -2, -1, 0, 1, 2, 3].map((t) => S([t / 3 * mw * 0.72, my + 0.001 + open * 0.002 + smile * 0.0125 * (t / 3) ** 2 - smile * 0.003, 0.0825 - 0.004 * (t / 3) ** 2])), 0.0036 * K, 'eye', { X: headX, color: '#f4efe8' });
  if (!shut && !happy) ball.forEach((b, i) => { const g = norm(pose.gaze ?? [0, 0, 1]); const iris = hex(look.eyes ?? '#5a3a22').map((v) => Math.sqrt(v)); void iris; geo.ball(then(headX, { t: b, R: along(g) }), er * K, 'eye', { rings: 60, segs: 40, colorAt: (t) => { const ang = (1 - t) * 180; return ang < 13 ? '#0a0808' : ang < 27 ? (look.eyes ?? '#5a3a22') : ang < 30 ? '#2a1c14' : '#f3eee8'; } }); });
  else for (const b of ball) geo.tube([-3, -2, -1, 0, 1, 2, 3].map((t) => { const u = t / 3, x = u * 0.0155 * K, y = (happy ? 0.001 + 0.0035 * (1 - u * u) : -0.0065 - 0.003 * (1 - u * u)) * K, r = er * 1.1 * K; return [b[0] + x, b[1] + y, b[2] + Math.sqrt(Math.max(0, r * r - x * x - y * y))]; }), 0.0015 * K, 'hair', { X: headX, color: '#1c1210', segs: 6 });
  if (!shut && !happy) for (const b of ball) geo.tube([-4, -3, -2, -1, 0, 1, 2, 3, 4].map((t) => { const u = t / 4, x = u * 0.0158 * K, y = lidTop - x * x * 24 * (1 - blink * 1.5) - 0.0002, r = er * 1.115 * K; return [b[0] + x, b[1] + y, b[2] + Math.sqrt(Math.max(1e-6, r * r - x * x - y * y))]; }), look.lash ? 0.0021 * K : 0.0013 * K, 'hair', { X: headX, color: '#1c1210', segs: 6 });
  const brow = pose.brow ?? 0; for (const s of [-1, 1]) geo.tube([0, 1, 2, 3, 4].map((t) => S([s * (0.0145 + t * 0.0085), 0.031 + brow * 0.004 + Math.sin(t / 4 * 2.6) * 0.0055 - t * 0.0004, 0.0885 - t * t * 0.0011])), (t) => (look.lash ? 0.0024 : 0.0033) * K * (1 - 0.55 * t), 'hair', { X: headX, color: look.brow ?? look.hair, segs: 8 });
  hairOf(geo, look, headX, { K, S, c, e });
  return { head: on(X, add(headAt, rot(H, [0, 0.16, 0]))), headX, joints: { arms, legs }, chest: then(X, { t: at([0, 0.25, 0]), R: T }), hands: arms.map((a) => on(X, add(a.wr, mul(a.d, 0.07)))) };
}

function hairOf(geo, look, X, { K, S, c, e }) {
  const col = hex(look.hair), dark = mixc(col, [0, 0, 0], 0.35), shade = (x, y, z) => mixc(dark, mixc(col, [1, 0.85, 0.6], 0.06), Math.max(0, Math.min(1, 0.5 + 0.75 * noise(x * 95, y * 16, z * 40))));
  const strands = (amount) => (x, y, z) => amount * (noise(x * 120, y * 14, z * 45) + 0.6 * noise(x * 45 + 9, y * 9, z * 22));
  // Skin shows below this line: over the forehead, round the ears, down to the neck
  const cut = (front, back) => (x, y, z) => { const Y = y / K, Z = z / K, line = Z > 0.02 ? front - (0.09 - Z) * 0.35 : Z > -0.03 ? back + 0.035 + (Z + 0.03) / 0.05 * (front - 0.0245 - back - 0.035) : back + Math.max(0, (Z + 0.08) / 0.05) * 0.035; return (line - Y) * 0.7 * K; };
  const make = (f, lo, hi, amount = 0.0024, cell = 0.0034) => { const s = strands(amount); geo.sdf((x, y, z) => f(x, y, z) + s(x, y, z), [S(lo), S(hi)], cell, 'hair', { X, colorAt: shade }); };
  const shell = (grow) => e([0, 0.029, -0.014], [0.0835 + grow, 0.0985 + grow, 0.099 + grow], 0.02);
  if (look.style === 'short') { const f = blend([shell(0.011), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => c([i * 0.02, 0.112, 0.0], [i * 0.022 + 0.014, 0.106 - Math.abs(i) * 0.005, 0.078 - Math.abs(i) * 0.006], 0.022, 0.012, 0.018))]), k = cut(0.063, -0.055); make((x, y, z) => Math.max(f(x, y, z), k(x, y, z)), [-0.12, -0.09, -0.14], [0.12, 0.17, 0.13], 0.0042); }
  if (look.style === 'messy') { const tufts = []; for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt(i / 34) * 0.078, x = Math.cos(a) * r, z = Math.sin(a) * r - 0.005, y = 0.03 + Math.sqrt(Math.max(0, 0.0105 - r * r)) ; tufts.push(c([x, y, z], [x * 1.3 + 0.012, y + 0.012 + rnd(i) * 0.01, z * 1.25 + 0.022], 0.022, 0.0105, 0.014)); } const f = blend([shell(0.013), ...tufts]), k = cut(0.057, -0.058); make((x, y, z) => Math.max(f(x, y, z), k(x, y, z)), [-0.13, -0.09, -0.15], [0.14, 0.19, 0.15], 0.003); }
  if (look.style === 'pony') { const f = blend([shell(0.009), c([-0.02, 0.1, 0.055], [0.055, 0.045, 0.078], 0.014, 0.008, 0.018), c([-0.03, 0.1, 0.05], [-0.066, 0.03, 0.062], 0.013, 0.007, 0.018)]), k = cut(0.064, -0.05); make((x, y, z) => Math.max(f(x, y, z), k(x, y, z)), [-0.12, -0.08, -0.15], [0.12, 0.17, 0.12]);
    make(blend([c([0, 0.075, -0.1], [0.004, 0.085, -0.142], 0.022, 0.024, 0.02), c([0.004, 0.085, -0.142], [0.012, 0.035, -0.182], 0.025, 0.034, 0.02), c([0.012, 0.035, -0.182], [0.016, -0.055, -0.178], 0.034, 0.03, 0.02), c([0.016, -0.055, -0.178], [0.006, -0.145, -0.15], 0.03, 0.007, 0.02), c([-0.004, 0.0, -0.18], [-0.012, -0.12, -0.17], 0.018, 0.005, 0.014)]), [-0.07, -0.18, -0.25], [0.08, 0.14, -0.07], 0.0045);
    geo.lathe(then(X, { t: S([0.002, 0.082, -0.126]), R: along([0, 0.25, -1]) }), [[0.023, -0.008], [0.031, -0.006], [0.033, 0], [0.031, 0.006], [0.023, 0.008]], 'cloth', { color: '#e3a04a' }); }
  if (look.style === 'long') { const f = blend([shell(0.013), ...[-1, 1].flatMap((s) => [c([s * 0.012, 0.118, 0.04], [s * 0.072, 0.045, 0.062], 0.018, 0.016, 0.02), c([s * 0.074, 0.05, 0.05], [s * 0.089, -0.06, 0.03], 0.02, 0.024, 0.024), c([s * 0.089, -0.06, 0.03], [s * 0.096, -0.15, 0.046], 0.026, 0.024, 0.024), c([s * 0.096, -0.15, 0.046], [s * 0.074, -0.235, 0.075], 0.024, 0.015, 0.02), c([s * 0.074, -0.235, 0.075], [s * 0.082, -0.3, 0.092], 0.015, 0.003, 0.02), c([s * 0.076, -0.12, 0.05], [s * 0.052, -0.25, 0.085], 0.014, 0.003, 0.012), c([s * 0.07, 0.02, -0.05], [s * 0.068, -0.2, -0.055], 0.045, 0.028, 0.03)]), c([0, 0.0, -0.075], [0, -0.21, -0.07], 0.058, 0.035, 0.04)]);
    const faceHole = e([0, -0.045, 0.075], [0.064, 0.112, 0.07], 0.01); make((x, y, z) => Math.max(f(x, y, z), -faceHole.f(x, y, z)), [-0.15, -0.33, -0.16], [0.15, 0.18, 0.15], 0.0052); }
  if (look.style === 'afro') { const f = blend([e([0, 0.062, -0.03], [0.148, 0.128, 0.132], 0.03), e([0, 0.0, -0.06], [0.125, 0.1, 0.095], 0.05)]), hole = e([0, -0.045, 0.085], [0.074, 0.118, 0.095], 0.01); geo.sdf((x, y, z) => Math.max(f(x, y, z), -hole.f(x, y, z)) + 0.006 * noise(x * 60, y * 60, z * 60) + 0.004 * noise(x * 130, y * 130, z * 130), [S([-0.18, -0.13, -0.19]), S([0.18, 0.22, 0.15])], 0.0034, 'hair', { X, colorAt: (x, y, z) => mixc(dark, col, 0.5 + 0.5 * noise(x * 90, y * 90, z * 90)) }); }
  if (look.style === 'beanie' || look.style === 'cap') { const f = shell(0.006).f, k = cut(0.05, -0.055), side = [-1, 1].map((s) => c([s * 0.083, 0.03, 0.015], [s * 0.081, -0.012, 0.02], 0.008, 0.005, 0.01)); make((x, y, z) => Math.min(Math.max(f(x, y, z), k(x, y, z), y - 0.05 * K), Math.min(side[0].f(x, y, z), side[1].f(x, y, z))), [-0.12, -0.09, -0.14], [0.12, 0.12, 0.12]); }
  const HAT = then(X, xf(S([0, 0.03, -0.014]), euler([look.style === 'cap' ? 0.02 : -0.16, 0, 0]))), hat = look.hat && hex(look.hat);
  if (look.style === 'beanie') { const dome = e([0, 0.022, -0.004], [0.094, 0.115, 0.108], 0.02), rib = (x, y, z) => 0.0018 * Math.sin(Math.atan2(x, z) * 46);
    geo.sdf((x, y, z) => Math.max(dome.f(x, y, z), 0.03 * K - y) + rib(x, y, z), [S([-0.13, 0, -0.14]), S([0.13, 0.17, 0.14])], 0.0036, 'knit', { X: HAT, color: look.hat });
    geo.sdf((x, y, z) => Math.max(Math.abs(e([0, 0.022, -0.004], [0.0985, 0.12, 0.1125], 0.02).f(x, y, z)) - 0.0045, Math.abs(y - 0.038 * K) - 0.021 * K) + rib(x, y, z) * 1.3, [S([-0.13, 0, -0.14]), S([0.13, 0.08, 0.14])], 0.0034, 'knit', { X: HAT, colorAt: () => mixc(hat, [1, 1, 1], 0.12) });
    const pom = [0, 0.15, -0.006]; geo.sdf((x, y, z) => Math.hypot(x - pom[0] * K, y - pom[1] * K, z - pom[2] * K) - 0.029 * K + 0.007 * noise(x * 170, y * 170, z * 170), [S([-0.05, 0.1, -0.05]), S([0.05, 0.2, 0.045])], 0.0032, 'knit', { X: HAT, color: '#f2ead9' }); }
  if (look.style === 'cap') { const dome = e([0, 0.014, 0], [0.0925, 0.103, 0.108], 0.02);
    geo.sdf((x, y, z) => { const d = Math.max(dome.f(x, y, z), 0.016 * K - y); return d + 0.0012 * Math.max(0, 1 - Math.abs(Math.sin(Math.atan2(x, z) * 3)) * 14); }, [S([-0.13, 0, -0.14]), S([0.13, 0.15, 0.14])], 0.0036, 'cloth', { X: HAT, color: look.hat });
    geo.sdf((x, y, z) => { const bend = y - 0.02 * K + x * x * 2.2 + Math.max(0, z - 0.09 * K) * 0.14; const plan = Math.max(Math.hypot(x / 0.082, (z - 0.085 * K) / 0.078) - 1 * K, -(z - 0.05 * K) / 0.08); return Math.max(plan * 0.07, Math.abs(bend) - 0.0032) * 0.8; }, [S([-0.12, -0.05, 0.03]), S([0.12, 0.06, 0.21])], 0.0034, 'cloth', { X: HAT, colorAt: () => mixc(hat, [0, 0, 0], 0.18) });
    geo.ball(then(HAT, xf(S([0, 0.117, 0]))), 0.0065, 'cloth', { color: look.hat, rings: 8, segs: 12 }); geo.box(then(HAT, xf(S([0, 0.062, 0.1015]), euler([-0.42, 0, 0]))), [0.022, 0.017, 0.0045], 'cloth', { color: '#f4ead8', r: 0.004 }); }
  if (look.glasses) { for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 2 * Math.PI; p.push(S([s * 0.032 + Math.cos(a) * 0.0245, -0.001 + Math.sin(a) * 0.0215, 0.1 - Math.abs(Math.cos(a) * 0.0245 + 0.032) ** 2 * 1.2])); } geo.tube(p, 0.0021 * K, 'black', { X, segs: 8, caps: false }); geo.tube([S([s * 0.056, 0.004, 0.092]), S([s * 0.078, 0.006, 0.06]), S([s * 0.089, 0.004, -0.004])], 0.0017 * K, 'black', { X, segs: 6 }); } geo.tube([S([-0.0085, 0.004, 0.1005]), S([0, 0.007, 0.104]), S([0.0085, 0.004, 0.1005])], 0.0018 * K, 'black', { X, segs: 6 }); }
  if (look.phones) { const big = look.style === 'afro' ? 0.04 : 0, arc = []; for (let i = 0; i <= 24; i++) { const a = -0.12 + i / 24 * (Math.PI + 0.24); arc.push(S([Math.cos(a) * (0.1 + big), 0.0 + Math.sin(a) * (0.135 + big * 1.3), -0.012])); } geo.tube(arc, 0.0085 * K, 'plastic', { X, color: '#2a2a30', segs: 10 });
    for (const s of [-1, 1]) { const Y = then(X, xf(S([s * (0.093 + big * 0.5), -0.008, -0.01]), along([s, 0, 0]))); geo.lathe(Y, [[0.0001, -0.022], [0.04, -0.022], [0.046, -0.014], [0.046, -0.002], [0.04, 0.002]].map(([r, y]) => [r * K, y * K]), 'cloth', { color: '#26262c' }); geo.lathe(Y, [[0.041, 0], [0.043, 0.012], [0.038, 0.022], [0.02, 0.025], [0.0001, 0.025]].map(([r, y]) => [r * K, y * K]), 'plastic', { color: look.phones }); } }
}

/** A cat, asleep in a ring. */
export function cat(geo, X) {
  const o = hex('#c97a3a'), w = hex('#f3e4cf'), dk = hex('#8a4a1e');
  const f = blend([ell([0, 0.075, 0], [0.17, 0.085, 0.13]), ell([-0.1, 0.075, 0.035], [0.085, 0.075, 0.09], I3, 0.05), ell([0.1, 0.085, 0.02], [0.09, 0.085, 0.1], I3, 0.05), ell([0.075, 0.075, 0.115], [0.056, 0.05, 0.052], I3, 0.02), ell([0.07, 0.062, 0.158], [0.026, 0.02, 0.02], I3, 0.015),
    cone([0.043, 0.112, 0.105], [0.036, 0.142, 0.1], 0.018, 0.004, 0.01), cone([0.107, 0.11, 0.1], [0.12, 0.139, 0.095], 0.018, 0.004, 0.01), cone([-0.15, 0.035, -0.02], [-0.155, 0.03, 0.09], 0.03, 0.026, 0.02), cone([-0.155, 0.03, 0.09], [-0.06, 0.028, 0.158], 0.026, 0.024, 0.01), cone([-0.06, 0.028, 0.158], [0.02, 0.026, 0.165], 0.024, 0.014, 0.01), cone([0.14, 0.03, 0.06], [0.11, 0.025, 0.16], 0.028, 0.022, 0.02)]);
  geo.sdf((x, y, z) => f(x, y, z) + 0.0035 * noise(x * 90, y * 90, z * 90), [[-0.23, -0.01, -0.17], [0.23, 0.2, 0.23]], 0.0045, 'fur', { X, colorAt: (x, y, z) => { const s = Math.sin(x * 62 + noise(x * 12, y * 12, z * 12) * 2.4); let c = mixc(o, dk, Math.max(0, s) ** 2 * 0.75); if (z > 0.145 && x > 0.03 && y < 0.075) c = w; if (x < 0.02 && z > 0.13 && x > -0.03) c = w; return c; } });
  for (const x of [0.052, 0.094]) geo.tube([[-0.011, 0.002, -0.001], [0, -0.002, 0.003], [0.011, 0.002, -0.001]].map((p) => add([x, 0.083, 0.1645 - Math.abs(x - 0.073) * 0.35], p)), 0.0018, 'hair', { X, color: '#2a150a', segs: 6 });
  geo.ball(then(X, xf([0.071, 0.068, 0.178])), 0.0052, 'eye', { color: '#c4685a', rings: 8, segs: 12 });
}
