// Draws somebody's real screens on their desk in the room: as many as they have, standing the way
// they stand on their desk. What is on them is made up. It only shows what kind of thing is going on.

const DOT = 0.045;            // metres on the desk for one step of lib/desk.js, a bit more than real
const WIDEST = 1.42, HIGHEST = 0.98, DESK = 0.75, LIFT = 0.095;
const MUG = [-0.6, 0.2];
const BEND = 1.7;             // the screens stand on a circle with this radius, a little towards the chair

/** Where every screen stands on the desk, in metres. The middle of the desk is zero and `z` comes towards the chair. */
export function placeScreens({ screens, laptop }) {
  const on = laptop ? screens.slice(1) : screens, placed = [];
  if (on.length) {
    const left = Math.min(...on.map((s) => s[0])), right = Math.max(...on.map((s) => s[0] + s[2])), top = Math.min(...on.map((s) => s[1])), low = Math.max(...on.map((s) => s[1] + s[3]));
    const k = Math.min(DOT, (laptop ? 0.95 : WIDEST) / (right - left), HIGHEST / (low - top)), lift = laptop ? 0.2 : LIFT;
    for (const [x, y, w, h] of on) {
      // A wide set moves over a little, or the person would sit in front of the last screen
      const cx = (x + w / 2 - (left + right) / 2) * k - Math.max(0, (right - left) * k - 0.7) * 0.13, turn = cx / BEND;
      // What stands on another screen hangs on an arm instead of having a foot of its own
      const stands = !on.some((o) => o[1] >= y + h && o[0] < x + w && o[0] + o[2] > x);
      placed.push({ x: Math.sin(turn) * BEND, y: DESK + lift + (low - y - h / 2) * k, z: (laptop ? -0.27 : -0.17) + BEND * (1 - Math.cos(turn)), yaw: -turn * 0.55, tilt: 0, w: w * k - 0.008, h: h * k - 0.008, stands, at: screens.indexOf(on.find((o) => o[0] === x && o[1] === y)) });
    }
  }
  if (laptop) { const [, , w, h] = screens[0], width = 0.37, high = Math.min(0.27, width * h / w); placed.push({ x: 0, y: DESK + 0.018 + Math.cos(0.3) * high / 2, z: -0.075 - Math.sin(0.3) * high / 2, yaw: 0, tilt: -0.3, w: width, h: high, laptop: true, at: 0 }); }
  return placed;
}

const hull = (points) => {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const o = []; for (const q of list) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  return [...half(p), ...half([...p].reverse())];
};

/** `m` is the 3 by 4 table that turns a point on the desk into a point on the picture. */
export function screenDrawer(m) {
  const px = (x, y, z) => { const w = m[8] * x + m[9] * y + m[10] * z + m[11]; return [(m[0] * x + m[1] * y + m[2] * z + m[3]) / w, (m[4] * x + m[5] * y + m[6] * z + m[7]) / w]; };
  const onScreen = (s) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), ct = Math.cos(s.tilt), st = Math.sin(s.tilt); return (u, v, d = 0) => { const y = v * ct - d * st, z = v * st + d * ct; return px(s.x + u * c + z * n, s.y + y, s.z - u * n + z * c); }; };
  const path = (x, points) => { x.beginPath(); points.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); };
  const round = (cx, cz, r, y = DESK + 0.001, squash = 1) => Array.from({ length: 28 }, (_, i) => px(cx + Math.cos(i / 28 * 6.2832) * r, y, cz + Math.sin(i / 28 * 6.2832) * r * squash));

  /** Lays a flat picture over a screen that is seen from the side, in narrow strips. */
  function lay(x, picture, f, w, h) {
    const n = 10, W = picture.width, H = picture.height; // every strip reaches a little under the next one, so there is no gap to see
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, p = f((a - 0.5) * w, h / 2), q = f((b - 0.5) * w, h / 2), r = f((a - 0.5) * w, -h / 2), s = f((b - 0.5) * w, -h / 2);
      x.save(); const e = i < n - 1 ? 1.5 : 0; path(x, [p, [q[0] + e, q[1] + e * (q[1] - p[1]) / (q[0] - p[0])], [s[0] + e, s[1] + e * (s[1] - r[1]) / (s[0] - r[0])], r]); x.clip();
      x.transform((q[0] - p[0]) / (W / n), (q[1] - p[1]) / (W / n), (r[0] - p[0]) / H, (r[1] - p[1]) / H, p[0], p[1]);
      const wide = Math.min(W / n * 1.6, W - a * W); x.drawImage(picture, a * W, 0, wide, H, 0, 0, wide, H * 1.02);
      x.restore();
    }
  }

  /** Draws the whole set. `pictureOf(i, w, h)` gives the picture for screen number i, or null when it is off. */
  function draw(x, desk, pictureOf, glow = 1) {
    const placed = placeScreens(desk).sort((a, b) => (a.y - b.y > 0.2 ? 1 : b.y - a.y > 0.2 ? -1 : b.x - a.x));
    // Feet and arms first: they are behind every screen, and behind the mug that stands on the desk
    const [mx, mz] = MUG; x.save(); x.beginPath(); x.rect(-99, -99, 2000, 2000);
    hull([...round(mx, mz, 0.05, DESK), ...round(mx, mz, 0.05, DESK + 0.1)]).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.clip('evenodd');
    for (const s of placed) {
      const low = s.y - s.h / 2;
      if (!s.laptop) { x.fillStyle = 'rgba(30,14,6,.10)'; for (const r of [0.19, 0.15, 0.12]) { path(x, round(s.x, s.z, Math.min(r, s.w * 0.5), undefined, 0.6)); if (s.stands) x.fill(); } }
      if (s.laptop) {
        path(x, hull([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].flatMap(([u, v]) => [px(u * s.w * 1.06, DESK + 0.001, -0.08 + v * 0.27), px(u * s.w * 1.04, DESK + 0.001, -0.08 + v * 0.26)]))); x.fillStyle = 'rgba(30,14,6,.25)'; x.fill();
        path(x, hull([-0.5, 0.5].flatMap((u) => [0, 1].flatMap((v) => [0.002, 0.018].map((y) => px(u * s.w, DESK + y, -0.075 + v * 0.235)))))); x.fillStyle = '#8f939c'; x.fill();
        path(x, [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([u, v]) => px(u * s.w, DESK + 0.018, -0.075 + v * 0.235))); x.fillStyle = '#c3c6cd'; x.fill();
        path(x, [[-0.45, 0.1], [0.45, 0.1], [0.45, 0.58], [-0.45, 0.58]].map(([u, v]) => px(u * s.w, DESK + 0.0185, -0.075 + v * 0.235))); x.fillStyle = '#33353d'; x.fill();
      } else if (s.stands) {
        path(x, hull([...round(s.x, s.z, Math.min(0.1, s.w * 0.36), DESK + 0.002, 0.75), ...round(s.x, s.z, Math.min(0.1, s.w * 0.36), DESK + 0.012, 0.75)])); x.fillStyle = '#1c1d23'; x.fill();
        path(x, round(s.x, s.z, Math.min(0.095, s.w * 0.34), DESK + 0.012, 0.75)); x.fillStyle = '#33353e'; x.fill();
        path(x, hull([-0.02, 0.02].flatMap((u) => [px(s.x + u, DESK + 0.012, s.z - 0.03), px(s.x + u, s.y, s.z - 0.03), px(s.x + u, DESK + 0.012, s.z - 0.045), px(s.x + u, s.y, s.z - 0.045)]))); x.fillStyle = '#23242b'; x.fill();
      } else { path(x, hull([-0.014, 0.014].flatMap((u) => [px(s.x + u, low - 0.3, s.z - 0.05), px(s.x + u, s.y, s.z - 0.05)]))); x.fillStyle = '#1c1d23'; x.fill(); }
    }
    x.restore();
    for (const s of placed) {
      const f = onScreen(s), corners = (g, d) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => f(u * (s.w / 2 - g), v * (s.h / 2 - g), d)), thick = s.laptop ? 0.008 : 0.026;
      path(x, hull([...corners(0, 0), ...corners(0, -thick)])); x.fillStyle = s.laptop ? '#9da1aa' : '#17181d'; x.fill();
      x.lineWidth = 0.6; x.strokeStyle = s.laptop ? '#d4d6dc' : '#4a4d59'; x.beginPath(); x.moveTo(...f(-s.w / 2, s.h / 2, -thick)); x.lineTo(...f(s.w / 2, s.h / 2, -thick)); x.stroke();
      path(x, corners(0, 0)); x.fillStyle = '#0c0d11'; x.fill();
      const edge = Math.min(0.009, s.w * 0.04), picture = pictureOf(s.at, s.w, s.h);
      if (picture) lay(x, picture, (u, v) => f(u, v), s.w - edge * 2, s.h - edge * 2);
      // The light of the room on the glass
      const [a, , c] = corners(edge, 0), shine = x.createLinearGradient(...a, ...c); shine.addColorStop(0, `rgba(255,236,205,${picture ? 0.1 : 0.16})`); shine.addColorStop(0.45, 'rgba(255,236,205,.02)'); shine.addColorStop(1, 'rgba(0,0,0,.12)'); path(x, corners(edge, 0)); x.fillStyle = shine; x.fill();
      if (picture && glow) { const [cx, cy] = f(0, 0), r = Math.hypot(a[0] - c[0], a[1] - c[1]) * 0.95, g = x.createRadialGradient(cx, cy, r * 0.25, cx, cy, r); g.addColorStop(0, `rgba(120,150,235,${0.11 * glow})`); g.addColorStop(1, 'rgba(120,150,235,0)'); x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); }
    }
  }
  return { draw, lay, px };
}
