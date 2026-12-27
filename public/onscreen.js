// Made-up pictures for the screens in the room, one for every kind of app. Nothing here is ever a real screen.

const TAU = Math.PI * 2;
const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const box = (x, c, a, b, w, h, r = 0) => { x.fillStyle = c; x.beginPath(); if (r) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); x.fill(); };
const dot = (x, c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
const down = (x, h, ...colours) => { const g = x.createLinearGradient(0, 0, 0, h); colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c)); return g; };
const hills = (x, c, w, h, at, high, step, off) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 24; i++) x.lineTo(i / 24 * w, at - high * (0.5 + 0.5 * Math.sin(i / 24 * step + off))); x.lineTo(w, h); x.fill(); };

const PAPERS = [['#2a3f86', '#a75a86', '#f3a86b'], ['#123a52', '#2f7f86', '#bfe0b0'], ['#3b2560', '#8e4a8f', '#f0a3a0'], ['#0f2a4a', '#3b6ea8', '#bcd7ee'], ['#5a2436', '#c05a48', '#f6c27a'], ['#1d3b2f', '#4f8a5f', '#e2d58a'], ['#22264a', '#5a62a8', '#d5b8e6']];

const SHOW = {
  /** What a screen shows when nothing is going on there. */
  paper(x, w, h, _t, seed) {
    const p = PAPERS[seed % PAPERS.length]; x.fillStyle = down(x, h, ...p); x.fillRect(0, 0, w, h); dot(x, 'rgba(255,240,214,.92)', w * 0.72, h * 0.34, Math.min(w, h) * 0.085);
    hills(x, 'rgba(20,20,52,.35)', w, h, h * 0.74, h * 0.2, 7, seed); hills(x, 'rgba(16,14,42,.6)', w, h, h * 0.9, h * 0.18, 10, seed * 2 + 2);
    box(x, 'rgba(12,12,30,.72)', 0, h - 9, w, 9); const n = Math.min(6, Math.floor(w / 14)); for (let i = 0; i < n; i++) box(x, ['#f0b440', '#5fa8e8', '#e2574c', '#7fc48a', '#b58be0', '#f6ead8'][i], w / 2 + (i - n / 2) * 8 + 1, h - 7, 5.5, 5, 1.5);
  },
  lab(x, w, h, t) {
    box(x, '#1b1e2b', 0, 0, w, h); const wide = w > h; if (wide) { box(x, '#232738', 0, 0, w * 0.18, h); for (let i = 0; i < 9; i++) box(x, i === 2 ? '#8fa2e8' : '#555d7c', 5, 12 + i * 8, w * (0.06 + rnd(i) * 0.06), 3, 1); }
    box(x, '#2a2f45', wide ? w * 0.18 : 0, 0, w, 7); const l = (wide ? w * 0.18 : 0) + 8, rows = Math.floor((h - 14) / 6), at = Math.floor(t * 1.4), C = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#8a93b8', '#ffcb6b'];
    for (let i = 0; i < rows; i++) { const n = i + Math.floor(at / 3), dent = [0, 1, 2, 2, 1, 2, 3, 2, 1, 0][n % 10] * 6; let a = l + dent; const parts = 1 + Math.floor(rnd(n * 3) * 4), last = i === rows - 3; for (let k = 0; k < parts; k++) { const s = (6 + rnd(n * 7 + k) * 22) * (last && k === parts - 1 ? ((at % 3) + 1) / 3 : 1); if (a + s > w - 6) break; box(x, C[Math.floor(rnd(n * 5 + k * 3) * 6)], a, 12 + i * 6, s, 3, 1); a += s + 3; } if (last && at % 2) box(x, '#ffffff', a, 11 + i * 6, 1.6, 5); }
  },
  library(x, w, h, t) {
    box(x, '#f7f5f0', 0, 0, w, h); box(x, '#dfe3ea', 0, 0, w, 11); for (let i = 0; i < 3; i++) dot(x, ['#e2574c', '#f0b440', '#6fbf73'][i], 6 + i * 6, 5.5, 2); box(x, '#ffffff', 26, 2.5, w * 0.5, 6, 3);
    const y = -((t * 5) % 60), m = w * 0.1; x.save(); x.beginPath(); x.rect(0, 11, w, h - 11); x.clip(); for (let k = 0; k < 2 + h / 60; k++) { const o = 18 + y + k * 60; box(x, ['#e58a5a', '#5a9fb0', '#8f7fc8', '#7fb27a'][(k + Math.floor(t * 5 / 60)) % 4], m, o, w * 0.34, 34, 3); for (let i = 0; i < 5; i++) box(x, i ? '#b9bcc6' : '#3a3f55', m + w * 0.4, o + 2 + i * 7, w * (i ? 0.4 - rnd(i + k) * 0.12 : 0.3), i ? 3 : 4.5, 1.5); box(x, '#d9dbe2', m, o + 42, w * 0.8, 2.5, 1); } x.restore();
  },
  radio(x, w, h, t) {
    box(x, '#2b2f45', 0, 0, w, h); const side = w > h ? w * 0.26 : 0; box(x, '#23263a', 0, 0, side, h); for (let i = 0; side && i < 6; i++) { dot(x, ['#f0b440', '#e2574c', '#5fa8e8', '#7fc48a', '#b58be0', '#f08fb0'][i], 9, 12 + i * 13, 4); box(x, '#666d92', 17, 10 + i * 13, side - 24, 3.5, 1.5); }
    const n = Math.floor(t / 2.6); for (let i = 0; i < Math.floor((h - 14) / 15) + 1; i++) { const k = n - i, mine = rnd(k * 3) > 0.55, s = (w - side) * (0.3 + rnd(k) * 0.35), y = h - 25 - i * 15; box(x, mine ? '#6f86ff' : '#474d70', mine ? w - s - 7 : side + 7, y, s, 11, 5); box(x, 'rgba(255,255,255,.75)', (mine ? w - s - 7 : side + 7) + 6, y + 4, s - 12, 3, 1.5); } box(x, '#3a3f5c', side + 6, h - 10, w - side - 12, 7, 3.5);
  },
  arcade(x, w, h, t) {
    x.fillStyle = down(x, h, '#5cb6f0', '#c8ecff'); x.fillRect(0, 0, w, h); dot(x, '#fff3c4', w * 0.8, h * 0.2, h * 0.08); hills(x, '#8fb8d8', w, h, h * 0.66, h * 0.24, 9, t * 0.12); hills(x, '#6fbf73', w, h, h * 0.8, h * 0.14, 7, t * 0.5);
    box(x, '#4f9a55', 0, h * 0.82, w, h); for (let i = 0; i < 5; i++) { const a = ((i * 0.27 - t * 0.16) % 1.35 + 1.35) % 1.35 * w - w * 0.15; box(x, '#a5624a', a, h * 0.66, w * 0.07, h * 0.16, 2); box(x, '#c98050', a, h * 0.66, w * 0.07, h * 0.035, 2); }
    const up = Math.abs(Math.sin(t * 2.6)) * h * 0.2, a = w * 0.36, b = h * 0.82 - up, s = h * 0.062; box(x, '#d8453a', a - s, b - s * 2.6, s * 2, s * 2, s * 0.6); dot(x, '#e8b58d', a, b - s * 3.3, s * 0.95); box(x, '#3a2b52', a - s, b - s * 0.8, s * 0.8, s * 0.8); box(x, '#3a2b52', a + s * 0.2, b - s * 0.8, s * 0.8, s * 0.8);
    for (let i = 0; i < 4; i++) dot(x, i < 3 ? '#ff6b7a' : 'rgba(255,255,255,.55)', 10 + i * 9, 10, 3.4);
  },
  cinema(x, w, h, t) {
    const night = Math.floor(t / 9) % 2; x.fillStyle = night ? down(x, h, '#14173a', '#46356e', '#c56a5a') : down(x, h, '#33638a', '#e6b276', '#f3d6a0'); x.fillRect(0, 0, w, h); dot(x, 'rgba(255,236,200,.95)', w * (night ? 0.3 : 0.66), h * 0.42, h * 0.13); hills(x, night ? '#1a1a3c' : '#54506a', w, h, h * 0.78, h * 0.2, 8, night + t * 0.03); box(x, night ? '#0e0e22' : '#2c2638', 0, h * 0.76, w, h);
    const a = w * (0.3 + ((t % 9) / 9) * 0.3); for (const o of [0, h * 0.12]) { box(x, '#0b0a16', a + o, h * 0.6 + o * 0.2, h * 0.07, h * 0.2, h * 0.03); dot(x, '#0b0a16', a + o + h * 0.035, h * 0.57 + o * 0.2, h * 0.04); } box(x, '#000', 0, 0, w, h * 0.09); box(x, '#000', 0, h * 0.91, w, h * 0.09); box(x, 'rgba(255,255,255,.35)', w * 0.06, h * 0.945, w * 0.88, 2); box(x, '#e2574c', w * 0.06, h * 0.945, w * 0.88 * ((t % 120) / 120), 2);
  },
  band(x, w, h, t) {
    x.fillStyle = down(x, h, '#3b2560', '#171028'); x.fillRect(0, 0, w, h); const s = Math.min(w, h) * 0.42, a = w > h ? w * 0.08 : (w - s) / 2, b = w > h ? (h - s) / 2 - 4 : h * 0.12; box(x, '#f0b440', a, b, s, s, 4); dot(x, '#e2574c', a + s / 2, b + s / 2, s * 0.33); dot(x, '#f6ead8', a + s / 2 + Math.cos(t * 2) * s * 0.2, b + s / 2 + Math.sin(t * 2) * s * 0.2, s * 0.05); dot(x, '#2a1c40', a + s / 2, b + s / 2, s * 0.09);
    const l = w > h ? a + s + w * 0.07 : w * 0.12, r = w * 0.92, y = w > h ? h * 0.62 : h * 0.86; if (w > h) { box(x, '#ffffff', l, h * 0.26, (r - l) * 0.7, 5, 2); box(x, '#a18fc8', l, h * 0.38, (r - l) * 0.45, 3.5, 1.5); } const n = Math.max(6, Math.floor((r - l) / 7)); for (let i = 0; i < n; i++) { const v = h * 0.2 * (0.25 + 0.75 * Math.abs(Math.sin(t * (3 + rnd(i) * 3) + i * 1.7))); box(x, i % 2 ? '#c792ea' : '#f08fb0', l + i * (r - l) / n, y - v, (r - l) / n - 2, v, 1.5); } box(x, 'rgba(255,255,255,.25)', w * 0.08, h - 9, w * 0.84, 2.5, 1); box(x, '#fff', w * 0.08, h - 9, w * 0.84 * ((t % 60) / 60), 2.5, 1);
  },
  office(x, w, h, t) {
    box(x, '#d5d9e2', 0, 0, w, h); box(x, '#3b6fc0', 0, 0, w, 9); const p = Math.min(w * 0.62, h * 1.0), l = (w - p) / 2; box(x, 'rgba(30,40,70,.18)', l + 2, 17, p, h, 1); box(x, '#ffffff', l, 15, p, h, 1); box(x, '#33405e', l + p * 0.12, 24, p * 0.45, 5, 1);
    const at = Math.floor(t * 1.2), rows = Math.floor((h - 36) / 6), full = Math.min(rows, 3 + Math.floor(at / 4) % Math.max(1, rows)); for (let i = 0; i < full; i++) if (i % 6 !== 5) box(x, '#9aa3b8', l + p * 0.12, 35 + i * 6, p * 0.76 * (i === full - 1 ? ((at % 4) + 1) / 4 : i % 6 === 4 ? 0.5 : 0.9 + rnd(i) * 0.1), 2.8, 1);
  },
  art(x, w, h, t) {
    box(x, '#2b2d36', 0, 0, w, h); box(x, '#3a3d49', 0, 0, 11, h); for (let i = 0; i < 7; i++) box(x, i === 3 ? '#f0b440' : '#8b90a3', 3, 10 + i * 9, 5, 5, 1.5); const l = 20, r = w - 8, y = 9, b = h - 9; x.fillStyle = down(x, h, '#f5c98a', '#e88a78', '#5a5a9a'); x.fillRect(l, y, r - l, b - y); x.save(); x.beginPath(); x.rect(l, y, r - l, b - y); x.clip(); dot(x, '#fff0cf', w * 0.6, h * 0.36, h * 0.12);
    hills(x, '#4a4680', w, h, h * 0.76, h * 0.2, 8, 1); hills(x, '#2f2d5a', w, h, h * 0.92, h * 0.16, 11, 3); const k = (t * 0.35) % 1; x.strokeStyle = '#ffe28a'; x.lineWidth = 3.5; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 20 * k; i++) x.lineTo(l + 12 + i / 20 * (r - l - 30), h * 0.6 + Math.sin(i * 0.55) * h * 0.1); x.stroke(); dot(x, '#ffffff', l + 12 + k * (r - l - 30), h * 0.6 + Math.sin(20 * k * 0.55) * h * 0.1, 2.6); x.restore();
  },
};

/** Draws one screen into a canvas. `doing` is a room from lib/rooms.js, or anything else for an empty desktop. */
export function paintScreen(canvas, doing, t, seed) {
  const x = canvas.getContext('2d'); x.save(); x.scale(canvas.scale ?? 1, canvas.scale ?? 1);
  const w = canvas.width / (canvas.scale ?? 1), h = canvas.height / (canvas.scale ?? 1);
  (Object.hasOwn(SHOW, doing ?? '') ? SHOW[doing] : SHOW.paper)(x, w, h, t, seed); x.restore();
}
export const KINDS = Object.keys(SHOW);
