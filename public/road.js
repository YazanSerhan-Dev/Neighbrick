// The residents on their trip: the van from the side, with a landscape for every place they can go.
// Everything is drawn from the van's place on the road: x to the right, y up from the asphalt.
import { drawResident } from './residents.js';

export const ROAD_VIEW = { width: 235, height: 190 }; // how much should fit on the screen, in drawing pixels
const SPEED = 46;
const VAN = 44;
const CREAM = '#f6ead8', INK = '#2b2536', LAMP = '#ffd98a', DARK = '#4b4a5c';

// Colours of the ground: verge, its edge, road, line on the road, soil in front, specks in the soil
const GROUND = {
  country: ['#7fa36c', '#94b87c', '#5c5d6e', '#e8d9b0', '#64875a', '#7fa36c'],
  sea: ['#e6cf9f', '#f2dfb6', '#6b6872', '#f0e2c8', '#d8bc88', '#c7a873'],
  forest: ['#56784f', '#6b9862', '#5a5352', '#c9b48a', '#46633f', '#6b9862'],
  mountains: ['#dfe6ef', '#f6f9fc', '#5f6474', '#e8d9b0', '#c5d0de', '#f6f9fc'],
  desert: ['#e0a86c', '#eebd84', '#7d6460', '#f0d9a8', '#cc9058', '#b87c48'],
  city: ['#7b7880', '#8f8c94', '#4f4d5a', '#a49f94', '#625f69', '#8a8790'],
  nowhere: ['#5b478a', '#7a62b4', '#2c2148', '#c9b4ff', '#46356f', '#7a62b4'],
};

export function createRoad({ noise, mix, rgb, css, reducedMotion }) {
  let scroll = 0;                 // how far they have driven while you watched
  let W = 1, H = 1, x0 = 0, y0 = 0, ctx = null, sky = null, time = 0;
  let tones = new Map(), tonesFor = null;

  const at = (x, y, w, h, color) => {
    const high = Math.max(1, Math.round(h)), left = Math.round(x), bottom = Math.round(y);
    if (left > W - x0 || left + w < -x0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x0 + left, y0 - bottom - high, Math.max(1, Math.round(w)), high);
  };
  /** A colour at this time of day. Things that are far away fade into the sky. */
  function tone(hex, far = 0) {
    if (tonesFor !== sky) { tones = new Map(); tonesFor = sky; }
    const key = hex + far;
    if (!tones.has(key)) tones.set(key, css(mix(mix(rgb(hex), mix(sky.middle, sky.horizon, 0.5), far), sky.shade, sky.shadeAmount * 0.8)));
    return tones.get(key);
  }
  /** The fire lights up whoever is near it. */
  const byTheFire = (hex) => css(mix(rgb(hex), sky.shade, sky.shadeAmount * 0.35));
  const night = () => sky.night > 0.35;
  const lamp = (alpha) => `rgb(255 211 107 / ${alpha})`;

  /** A soft line that goes up and down between 0 and 1. */
  function wave(x, long, seed) {
    const i = Math.floor(x / long), f = x / long - i, k = f * f * (3 - 2 * f);
    return noise(seed, i) * (1 - k) + noise(seed, i + 1) * k;
  }
  /** Fills the ground up to `height(x)`, column by column. Neighbouring columns of the same height are drawn as one. */
  function land(speed, height, color, edge) {
    const shift = scroll * speed;
    let from = -x0, last = null;
    for (let x = -x0; x <= W - x0; x++) {
      const h = x === W - x0 ? null : Math.round(height(x + Math.floor(shift)));
      if (h === last) continue;
      if (last !== null && last > 0) { at(from, 0, x - from, last, color); if (edge) at(from, last - 1, x - from, 1, edge); }
      from = x; last = h;
    }
  }
  /** Puts something along the road every so often. `draw(x, n)` gets its place and its number. */
  function along(speed, gap, seed, margin, draw) {
    const shift = Math.floor(scroll * speed);
    for (let n = Math.floor((shift - x0 - margin) / gap) - 1; n * gap - shift < W - x0 + margin; n++) draw(Math.round(n * gap + noise(seed, n) * gap * 0.55 - shift), n);
  }
  const drift = (every, seed, width) => ((time / every + noise(seed) * width) % (width + 60)) - 30;

  // Things that stand in the landscapes ----------------------------------------

  const tree = (x, y, s, far, dark = '#4f7a58', light = '#6b9862') => { at(x - 1, y, 2, 5 + s, tone('#5f4038', far)); at(x - 5 - s / 2, y + 4 + s, 10 + s, 7, tone(dark, far)); at(x - 4 - s / 2, y + 8 + s, 8 + s, 6 + s / 2, tone(light, far)); at(x - 3, y + 12 + s, 4, 2, tone('#8db573', far)); };
  const fir = (x, y, s, far, snow) => { at(x - 1, y, 2, 4, tone('#5f4038', far)); for (let i = 0; i < 4; i++) { const w = (4 - i) * (3 + s / 2); at(x - w / 2, y + 3 + i * (3 + s / 3), w, 3 + s / 3, tone(i % 2 ? '#4b6f62' : '#3f6156', far)); if (snow) at(x - w / 2, y + 5 + s / 3 + i * (3 + s / 3), w * 0.7, 1, tone('#f6f9fc', far)); } };
  /** Leaves: a heap with an uneven edge, lighter on top. */
  function leaves(x, y, w, h, hex, far, n) {
    for (let row = 0; row < h; row += 2) {
      const side = Math.abs(row / h * 2 - 0.9), inset = side * side * w * 0.22 + noise(n, row, 111) * 4, end = side * side * w * 0.22 + noise(n, row, 112) * 4;
      at(x + inset, y + row, w - inset - end, 2, tone(hex, far));
      if (row > h * 0.45) for (let i = 0; i < 3; i++) at(x + inset + 2 + noise(n, row, i, 113) * (w - inset - end - 7), y + row, 4, 1, 'rgb(210 240 160 / .13)');
    }
  }
  /** Light that gets weaker towards its edge. */
  function glow(x, y, size, alpha, color = '255 190 90') {
    for (const part of [1, 0.72, 0.45]) for (let row = -size * part * 0.6; row < size * part * 0.6; row += 2) if (y + row >= -2) { const w = Math.sqrt(1 - (row / (size * part * 0.6)) ** 2) * size * part; at(x - w, y + row, w * 2, 2, `rgb(${color} / ${alpha})`); }
  }
  const bird = (x, y, n) => { const up = Math.floor(time / 260 + n) % 2; at(x - 2, y + up, 2, 1, tone('#3a3448')); at(x, y, 1, 1, tone('#3a3448')); at(x + 1, y + up, 2, 1, tone('#3a3448')); };
  const window = (x, y, w, h, lit, far = 0) => at(x, y, w, h, lit && night() ? LAMP : tone('#33405c', far));

  const LANDSCAPES = {
    country() {
      land(0.05, (x) => 34 + wave(x, 60, 1) * 26, tone('#7f9f8a', 0.55));
      land(0.12, (x) => 22 + wave(x, 44, 2) * 22, tone('#6f9464', 0.3), tone('#86aa76', 0.3));
      along(0.12, 58, 3, 20, (x, n) => { const y = 18 + wave(x + Math.floor(scroll * 0.12), 44, 2) * 22; if (noise(n, 4) > 0.55) { at(x, y - 2, 11, 8, tone('#e8d2b0', 0.2)); at(x - 1, y + 6, 13, 3, tone('#b5614c', 0.2)); at(x + 1, y + 9, 9, 2, tone('#b5614c', 0.2)); window(x + 2, y + 1, 2, 3, true, 0.2); window(x + 7, y + 1, 2, 3, noise(n, 5) > 0.4, 0.2); } else tree(x, y - 3, 1, 0.25); });
      land(0.35, (x) => 9 + wave(x, 50, 6) * 9, tone('#7fa36c', 0.1), tone('#9cc084', 0.1));
      along(0.35, 34, 7, 14, (x, n) => { if (noise(n, 8) > 0.35) tree(x, 7, Math.floor(noise(n, 9) * 5), 0.05); });
      along(1, 78, 0, 90, (_x, n) => { const x = n * 78 - Math.floor(scroll); at(x, 0, 2, 46, tone('#5f4a42')); at(x - 5, 40, 12, 1, tone('#5f4a42')); for (let i = 0; i < 78; i += 2) { const sag = Math.round(((i / 39 - 1) ** 2 - 1) * 6); at(x - 5 + i, 41 + sag, 2, 1, tone('#4b4a5c', 0.2)); at(x + 6 + i, 41 + sag, 2, 1, tone('#4b4a5c', 0.2)); } });
    },
    sea() {
      land(0.03, (x) => 40 + Math.max(0, wave(x, 46, 11) - 0.55) * 60, tone('#7f8fa0', 0.5));
      at(-x0, 0, W, 46, tone('#4f8fb0', 0.28)); at(-x0, 45, W, 1, tone('#bfe0e6', 0.2));
      for (let i = 0; i < 46; i++) { const y = 12 + noise(i, 12) * 32, t = Math.floor(time / 700 + noise(i, 13) * 6); if (noise(i, t) > 0.4) at(((noise(i, 14, t >> 2) * W - scroll * 0.06 * (1 + noise(i, 15))) % W + W) % W - x0, y, 3 + (44 - y) * 0.12, 1, tone(i % 3 ? '#7fb8cf' : '#cfe8ee', 0.1)); }
      for (const n of [0, 1]) { const x = ((drift(210, n + 20, W) - scroll * 0.05) % (W + 60) + W + 60) % (W + 60) - x0 - 30, y = 37 - n * 7, s = 1 + n; at(x - 6 * s, y, 13 * s, 2 * s, tone('#7a4640', 0.15)); at(x, y + 2 * s, 1, 11 * s, tone('#7a4640', 0.15)); for (let i = 0; i < 9 * s; i++) at(x + 1, y + 3 * s + i, Math.max(1, 6 * s - i * 0.65), 1, tone(n ? '#d9705a' : CREAM, 0.1)); at(x - 4 * s, y + 3 * s, 3 * s, 6 * s, tone('#e8dcc8', 0.1)); }
      const swash = Math.round(Math.sin(time / 1500) * 2);
      land(0.45, (x) => 13 + swash + wave(x, 30, 16) * 4, tone('#e8f4f4', 0.1)); land(0.45, (x) => 11 + swash + wave(x, 30, 16) * 4, tone('#c7a873')); land(0.45, (x) => 9 + wave(x, 30, 16) * 4, tone('#e6cf9f'));
      along(0.45, 62, 17, 24, (x, n) => { const kind = noise(n, 18), color = ['#d9705a', '#5fa8a0', '#e9c46a', '#5f86b8'][Math.floor(noise(n, 19) * 4)];
        if (kind > 0.45) { at(x, 6, 12, 13, tone(CREAM)); for (let i = 0; i < 12; i += 4) at(x + i, 6, 2, 13, tone(color)); for (let i = 0; i < 4; i++) at(x - 1 + i, 19 + i, 14 - i * 2, 1, tone(color)); at(x + 4, 6, 4, 8, tone('#4a2f38')); }
        else { at(x + 5, 6, 1, 14, tone('#a5724f')); at(x, 17, 11, 3, tone(color)); at(x + 2, 20, 7, 2, tone(color)); at(x + 4, 17, 3, 5, tone(CREAM)); at(x + 8, 6, 8, 1, tone(CREAM)); at(x + 14, 7, 3, 2, tone(CREAM)); } });
      along(0.8, 19, 21, 8, (x, n) => { for (let i = 0; i < 4; i++) at(x + i * 2, 1, 1, 3 + noise(n, i, 22) * 5, tone(i % 2 ? '#8fa36a' : '#a9b87c')); });
      if (!night()) for (const n of [0, 1, 2]) bird(drift(38 + n * 9, n + 24, W) - x0, 74 + n * 13 + Math.sin(time / 900 + n) * 4, n * 3);
    },
    forest() {
      land(0.05, (x) => 74 + wave(x, 30, 31) * 26 + (x & 3), tone('#5f8068', 0.45));
      land(0.12, (x) => 56 + wave(x, 24, 32) * 24 + (x & 2) * 1.5, tone('#4b6f57', 0.28));
      along(0.25, 17, 33, 12, (x, n) => { at(x, 0, 4, 96, tone('#4f423f', 0.18)); at(x, 0, 1, 96, tone('#6d5a4c', 0.18)); if (n % 3 === 0) at(x + 4, 30 + noise(n, 34) * 30, 7, 2, tone('#4f423f', 0.18)); });
      land(0.25, (x) => 12 + wave(x, 20, 35) * 8, tone('#4a6b4c', 0.12));
      along(0.25, 12, 36, 16, (x, n) => { const y = 78 + noise(n, 37) * 20; leaves(x - 10, y, 26, 13, ['#46684b', '#527a52', '#5f8a56'][((n % 3) + 3) % 3], 0.12, n); });
      along(0.55, 47, 38, 26, (x, n) => { at(x, 0, 8, 130, tone('#4a3a36')); at(x, 0, 2, 130, tone('#6d584a')); at(x + 6, 0, 2, 130, tone('#3a2d2c')); at(x - 3, 0, 14, 3, tone('#4a3a36')); if (noise(n, 39) > 0.5) { at(x + 2, 34, 3, 5, tone('#2b2126')); if (night() || Math.floor(time / 2600 + n) % 3) { at(x + 2, 36, 1, 1, '#ffe08a'); at(x + 4, 36, 1, 1, '#ffe08a'); } } });
      along(0.55, 23, 40, 30, (x, n) => leaves(x - 14, 98 + noise(n, 41) * 28, 38, 22, ['#5f8a52', '#6b9862', '#4f7a58'][((n % 3) + 3) % 3], 0, n));
      land(0.8, (x) => 4 + wave(x, 14, 42) * 5, tone('#56784f'), tone('#6b9862'));
      along(0.8, 21, 43, 10, (x, n) => { if (noise(n, 44) > 0.6) { at(x + 1, 3, 2, 4, tone(CREAM)); at(x - 1, 7, 6, 3, tone('#d9584f')); at(x, 8, 1, 1, tone(CREAM)); at(x + 3, 8, 1, 1, tone(CREAM)); } else for (let i = -2; i <= 2; i++) at(x + i * 2, 3, 1, 9 - Math.abs(i) * 2, tone('#7fab66')); });
      if (night()) for (let i = 0; i < 16; i++) { const on = Math.sin(time / 600 + i * 2.1); if (on > 0) at(((noise(i, 45) * W + Math.sin(time / 1700 + i) * 9 - scroll * 0.5) % W + W) % W - x0, 9 + noise(i, 46) * 46 + Math.cos(time / 1300 + i) * 4, 1, 1, `rgb(220 255 140 / ${on})`); }
      else for (let i = 0; i < 5; i++) for (let y = 0; y < 100; y += 4) at(((i * 71 - scroll * 0.12) % (W + 60) + W + 60) % (W + 60) - x0 - 30 + y * 0.35, y + 8, 9, 4, 'rgb(255 240 190 / .07)');
    },
    mountains() {
      const peaks = (speed, gap, seed, tall, far, rock, dark) => along(speed, gap, seed, 90, (x, n) => {
        const high = tall * (0.6 + noise(n, seed, 1) * 0.5);
        for (let y = 0; y < high; y += 2) { const w = (high - y) * 0.72 + noise(n, y, seed) * 3; at(x - w, y, w * 2, 2, tone(rock, far)); at(x + w * 0.1, y, w * 0.9, 2, tone(dark, far)); if (y > high * 0.52 && y < high * 0.64 && noise(n, y, 3) > 0.35) at(x - w * (0.1 + noise(n, y, 4) * 0.8), y, 3 + noise(n, y, 7) * w * 0.5, 2, tone('#f6f9fc', far * 0.7));
          if (y >= high * 0.64) { at(x - w, y, w * 1.1, 2, tone('#f6f9fc', far * 0.7)); at(x + w * 0.1, y, w * 0.6, 2, tone('#c9d5e4', far * 0.7)); } }
      });
      peaks(0.04, 78, 51, 124, 0.5, '#8590aa', '#717c98'); peaks(0.1, 96, 52, 86, 0.28, '#75809a', '#616c86');
      land(0.2, (x) => 20 + wave(x, 40, 53) * 16, tone('#c9d5e4', 0.15), tone('#f6f9fc', 0.1));
      along(0.2, 14, 54, 12, (x, n) => { if (noise(n, 55) > 0.3) fir(x, 16 + wave(x + Math.floor(scroll * 0.2), 40, 53) * 14, 1, 0.18, true); });
      land(0.45, (x) => 7 + wave(x, 34, 56) * 9, tone('#dfe6ef'), tone('#ffffff'));
      along(0.45, 40, 57, 18, (x, n) => fir(x, 6, 3 + Math.floor(noise(n, 58) * 5), 0, true));
      along(1, 39, 0, 20, (_x, n) => { const x = n * 39 - Math.floor(scroll); at(x, 0, 2, 9, tone(CREAM)); at(x, 6, 2, 2, tone('#d9584f')); });
    },
    desert() {
      land(0.04, (x) => { const w = wave(x, 26, 61); return w > 0.5 ? 34 + Math.floor(w * 5) * 9 : 20; }, tone('#b8764a', 0.42));
      land(0.04, (x) => { const w = wave(x, 26, 61); return w > 0.62 ? 26 + Math.floor(w * 5) * 5 : 20; }, tone('#a5653f', 0.42));
      land(0.14, (x) => 18 + wave(x, 54, 62) * 24, tone('#e0a86c', 0.2), tone('#f4cb92', 0.2)); land(0.3, (x) => 8 + wave(x, 60, 63) * 17, tone('#d99a62', 0.05), tone('#f0bf84', 0.05));
      along(0.3, 52, 64, 26, (x, n) => { const y = 7 + wave(x + Math.floor(scroll * 0.3), 60, 63) * 14, kind = noise(n, 65);
        if (kind > 0.42) { const h = 14 + Math.floor(noise(n, 66) * 10); at(x, y, 4, h, tone('#5f8a52')); at(x, y, 1, h, tone('#7fab66')); at(x - 5, y + 6, 5, 2, tone('#5f8a52')); at(x - 5, y + 6, 2, 7, tone('#5f8a52')); at(x + 4, y + 9, 4, 2, tone('#5f8a52')); at(x + 7, y + 9, 2, 6, tone('#5f8a52')); if (kind > 0.8) at(x + 1, y + h, 2, 2, tone('#e58aa8')); }
        else if (kind > 0.24) { at(x, y, 9, 6, tone(CREAM)); at(x + 1, y + 6, 7, 1, tone(CREAM)); at(x + 2, y + 2, 2, 2, tone(INK)); at(x + 6, y + 2, 2, 2, tone(INK)); at(x - 3, y + 6, 3, 1, tone('#d8c8ac')); at(x - 4, y + 7, 2, 3, tone('#d8c8ac')); at(x + 9, y + 6, 3, 1, tone('#d8c8ac')); at(x + 11, y + 7, 2, 3, tone('#d8c8ac')); }
        else { at(x, y, 13, 7, tone('#a5653f')); at(x + 2, y + 7, 8, 4, tone('#b8764a')); } });
      along(1, 33, 67, 8, (x, n) => at(x, 0, 3 + noise(n, 68) * 4, 2, tone('#b8764a')));
      if (!reducedMotion) for (let i = 0; i < 7; i++) at(drift(16, i + 70, W) - x0, 4 + noise(i, 71) * 26, 9, 1, 'rgb(255 226 180 / .22)');
    },
    city() {
      const towers = (speed, gap, seed, tall, far, color, dark) => along(speed, gap, seed, 26, (x, n) => {
        const h = tall * (0.45 + noise(n, seed, 1) * 0.65), w = gap * (0.62 + noise(n, seed, 2) * 0.3);
        at(x, 0, w, h, tone(color, far)); at(x + w * 0.7, 0, w * 0.3, h, tone(dark, far));
        for (let i = 0; i < w; i += 3) at(x + i, h, 3, noise(n, i, seed) * 11, tone(color, far));
        for (let y = 8; y < h - 4; y += 7) for (let i = 2; i < w - 3; i += 5) { if (noise(n, y, i, seed) > 0.32) at(x + i, y, 2, 4, tone('#38324a', far * 0.8)); }
        if (noise(n, seed, 4) > 0.4) for (let y = 0; y < h * 0.8; y += 2) at(x + noise(n, y, 5) * 4, y, 2 + noise(n, y, 6) * 3, 2, tone(y % 4 ? '#5f8a52' : '#4f7a58', far * 0.7));
      });
      towers(0.04, 26, 81, 116, 0.52, '#6c6072', '#5a5064'); towers(0.13, 36, 82, 82, 0.26, '#776a76', '#5f5466');
      land(0.35, (x) => 6 + wave(x, 13, 83) * 10, tone('#6a6470', 0.06));
      along(0.35, 66, 84, 34, (x, n) => { const kind = noise(n, 85);
        if (kind > 0.55) { at(x, 6, 30, 26, tone('#8d6f66')); at(x + 24, 6, 6, 26, tone('#735750')); for (let i = 0; i < 30; i += 3) at(x + i, 32, 3, noise(n, i, 86) * 9, tone('#8d6f66')); for (const i of [4, 14]) at(x + i, 15, 6, 9, tone('#2f2a3c')); at(x, 22, 9, 3, tone('#5f8a52')); at(x + 1, 6, 3, 16, tone('#5f8a52')); at(x + 20, 26, 8, 4, tone('#6b9862')); }
        else { at(x, 4, 2, 34, tone('#4b4a5c')); at(x, 36, 9, 2, tone('#4b4a5c')); at(x + 8, 33, 3, 3, tone('#4b4a5c')); if (night() && Math.floor(time / 170) % 9 > 2) at(x + 8, 33, 3, 1, LAMP); at(x + 14, 4, 17, 5, tone('#8f4f48')); at(x + 17, 9, 10, 4, tone('#8f4f48')); at(x + 19, 9, 3, 3, tone('#38324a')); at(x + 16, 9, 14, 1, tone('#6b9862')); } });
      along(1, 27, 87, 8, (x, n) => { at(x, 0, 4 + noise(n, 88) * 5, 2 + noise(n, 89) * 2, tone('#8a8790')); if (n % 2) for (let i = 0; i < 3; i++) at(x + 9 + i * 2, 0, 1, 3 + noise(n, i, 90) * 5, tone('#7fab66')); });
      for (const n of [0, 1, 2, 3]) bird(drift(52 + n * 7, n + 91, W) - x0, 104 + n * 9 + Math.sin(time / 1100 + n * 2) * 5, n * 2);
    },
    nowhere() {
      ctx.fillStyle = 'rgb(66 34 110 / .55)'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) at(noise(i, 101) * W - x0, 20 + noise(i, 102) * (y0 - 20), 1, 1, `rgb(235 220 255 / ${0.3 + 0.6 * Math.abs(Math.sin(time / 1600 + i))})`);
      for (const [x, y, s, c] of [[-70, 128, 13, '#f3d6e6'], [64, 146, 7, '#bfe8e0']]) for (let row = -s; row <= s; row++) { const w = Math.sqrt(s * s - row * row); at(x - w, y + row, w * 2, 1, c); }
      along(0.05, 84, 103, 50, (x, n) => { const y = 62 + noise(n, 104) * 46 + Math.sin(time / 2600 + n) * 3, w = 26 + noise(n, 105) * 20; for (let i = 0; i < 9; i++) at(x - w / 2 + i * w / 20, y - i * 2, w - i * w / 10, 2, tone('#5d4a78', 0.1)); at(x - w / 2, y + 2, w, 3, tone('#6f9464')); if (n % 2) tree(x - 4, y + 4, 1, 0); else { at(x - 5, y + 5, 11, 9, tone('#b5614c')); at(x - 6, y + 14, 13, 2, tone('#ecd3ae')); at(x - 3, y + 8, 2, 3, LAMP); at(x + 2, y + 8, 2, 3, LAMP); } });
      land(0.18, (x) => 14 + wave(x, 48, 106) * 18, tone('#4a3a78', 0.05), tone('#8a6fe0', 0.05));
      along(0.4, 70, 107, 40, (x, n) => { const kind = Math.floor(noise(n, 108) * 3);
        if (kind === 0) for (let i = 0; i < 9; i++) { at(x + i * 4, 6 + i * 4, 6, 2, tone('#c9b4ff')); at(x + i * 4, 4 + i * 4, 6, 2, tone('#8a6fe0')); }
        else if (kind === 1) { at(x, 5, 14, 25, tone('#6d4738')); at(x + 1, 5, 12, 24, tone('#e9c46a')); at(x + 2, 5, 10, 23, 'rgb(255 244 200)'); at(x + 2, 5, 4, 23, tone('#5fa8a0')); at(x - 5, 2, 24, 3, 'rgb(255 236 170 / .35)'); }
        else { const y = 26 + Math.sin(time / 1500 + n) * 4; at(x, y, 15, 9, tone('#5f86b8')); at(x + 15, y + 2, 3, 5, tone('#5f86b8')); at(x + 17, y, 2, 9, tone('#5f86b8')); at(x + 3, y + 5, 2, 2, CREAM); at(x + 3, y + 5, 1, 1, INK); at(x + 5, y + 9, 5, 3, tone('#7fa6d0')); } }); // a fish, far from any water
      land(0.7, (x) => (Math.floor(x / 9) % 2 ? 4 : 7), tone('#6a53a4'), tone('#a98ff0'));
    },
  };

  /** Clouds by day, now and then a shooting star at night. */
  function heaven() {
    if (sky.night < 0.6) for (let i = 0; i < 5; i++) {
      const far = i % 2, x = ((noise(i, 181) * (W + 120) + time / (far ? 900 : 520) - scroll * 0.02) % (W + 120) + W + 120) % (W + 120) - x0 - 60, y = 150 + noise(i, 182) * Math.max(10, y0 - 185), w = 26 + noise(i, 183) * 24, c = `rgb(255 246 236 / ${(far ? 0.34 : 0.5) * (1 - sky.night)})`;
      at(x, y, w, 4, c); at(x + w * 0.16, y + 4, w * 0.6, 3, c); at(x + w * 0.34, y + 7, w * 0.3, 3, c); at(x - w * 0.12, y - 2, w * 0.8, 2, c);
    }
    const t = time % 23_000 / 700;
    if (sky.night > 0.6 && t < 1 && !reducedMotion) for (let i = 0; i < 12; i++) at(-60 + noise(Math.floor(time / 23_000), 184) * 120 + (t * 60 - i) * 1.4, y0 - 34 - (t * 60 - i) * 0.6, 2, 1, `rgb(255 250 230 / ${(1 - i / 12) * (1 - t)})`);
  }

  /** Falls or floats in front of everything. */
  function weather(place) {
    if (reducedMotion) return;
    if (place === 'mountains') for (let i = 0; i < 46; i++) at(((noise(i, 121) * W + Math.sin(time / 900 + i) * 6 - scroll * 0.9) % W + W) % W - x0, (1 - ((time / 5200 * (0.7 + noise(i, 122) * 0.6) + noise(i, 123)) % 1)) * (y0 + 30) - 30, i % 4 ? 1 : 2, i % 4 ? 1 : 2, 'rgb(255 255 255 / .8)');
    if (place === 'nowhere') for (let i = 0; i < 16; i++) at(noise(i, 124) * W - x0 - scroll % 7, ((time / 9000 + noise(i, 125)) % 1) * 120, 2, 2, 'rgb(201 180 255 / .5)');
  }

  // What stands at the end of each trip ----------------------------------------

  const SIGHTS = {
    sea(x) {
      at(x - 14, 8, 34, 7, tone('#7d7b8c')); at(x - 9, 14, 24, 4, tone('#8f8d9c'));
      for (let y = 0; y < 52; y++) { const w = 15 - y * 0.12; at(x + 3 - w / 2, 18 + y, w, 1, tone(Math.floor(y / 9) % 2 ? '#d9584f' : CREAM)); at(x + 3 + w / 4, 18 + y, w / 4, 1, 'rgb(40 24 50 / .14)'); }
      at(x - 5, 70, 17, 2, tone('#4b4a5c')); at(x - 2, 72, 11, 8, night() ? '#fff0b8' : tone('#a9cdd3')); at(x - 3, 80, 13, 2, tone('#b5403f')); at(x, 82, 7, 3, tone('#b5403f')); at(x + 1, 24, 4, 6, tone('#4a2f38'));
      if (night()) { const turn = Math.cos(time / 1900); for (let i = 6; i < 120; i += 3) at(x + 3 + Math.sign(turn) * i * Math.abs(turn), 75 - i * 0.05 - i * 0.05, 3, 2 + i * 0.11, `rgb(255 240 184 / ${0.32 * (1 - i / 120)})`); }
    },
    forest(x) {
      for (let y = 0; y < 108; y += 2) { const w = 30 + Math.max(0, 16 - y) * 1.1 + Math.max(0, y - 84) * 0.8; at(x - w / 2, y, w, 2, tone('#5b4a42')); at(x - w / 2, y, 5, 2, tone('#7a6353')); at(x + w / 2 - 7, y, 7, 2, tone('#43352f')); }
      for (let i = 0; i < 15; i++) leaves(x - 56 + noise(i, 131) * 78, 96 + noise(i, 132) * 32, 36, 22, ['#4f7a58', '#5f8a52', '#6b9862'][i % 3], 0, i);
      at(x - 6, 4, 11, 16, tone('#6d4738')); at(x - 5, 4, 9, 15, tone('#b5503f')); at(x + 2, 11, 1, 2, LAMP);
      for (const [a, b] of [[-9, 34], [4, 48], [-7, 66]]) { at(x + a - 1, b - 1, 8, 9, tone('#8a5f45')); at(x + a, b, 6, 7, LAMP); at(x + a + 3, b, 1, 7, tone('#8a5f45')); }
      at(x + 15, 58, 15, 2, tone('#8a5f45')); at(x + 28, 58, 1, 8, tone('#8a5f45')); at(x + 15, 65, 15, 1, tone('#8a5f45'));
    },
    mountains(x) {
      at(x - 26, 8, 56, 7, tone('#dfe6ef')); at(x - 18, 14, 38, 17, tone('#8a5f45')); for (let y = 16; y < 31; y += 4) at(x - 18, y, 38, 1, tone('#6d4738'));
      for (let i = 0; i < 12; i++) at(x - 24 + i * 1.8, 30 + i * 1.4, 50 - i * 3.6, 2, tone('#f6f9fc')); at(x - 24, 29, 50, 2, tone('#6d4738'));
      window(x - 12, 19, 7, 7, true); window(x + 9, 19, 7, 7, true); at(x - 1, 14, 7, 12, tone('#b5503f')); at(x + 10, 40, 5, 10, tone('#7d7b8c')); at(x + 9, 50, 7, 2, tone('#f6f9fc'));
      for (let i = 0; i < 5; i++) { const t = (time / 4200 + i / 5) % 1; at(x + 11 + Math.sin(i + time / 1300) * 2 + t * 9, 52 + t * 26, 3 + t * 4, 3 + t * 4, `rgb(235 235 242 / ${0.6 * (1 - t)})`); }
      at(x - 34, 8, 1, 34, tone('#5f4038')); const flap = Math.floor(time / 240) % 2; at(x - 33, 34 + flap, 6, 6, tone('#d9584f')); at(x - 27, 35 - flap, 5, 5, tone('#d9584f'));
    },
    desert(x) {
      // Somebody very large lies under the sand
      for (let i = 0; i < 6; i++) { const at0 = x - 18 + i * 9, h = [30, 40, 42, 36, 27, 16][i]; for (let y = 0; y < h; y++) at(at0 + Math.sin(y / h * 2.6) * 9, 6 + y, 4 - y / h * 1.6, 1, tone(CREAM)); at(at0 + 3, 6, 1, h * 0.7, tone('#cdb79f')); }
      at(x - 47, 6, 27, 19, tone(CREAM)); at(x - 44, 25, 21, 4, tone(CREAM)); at(x - 55, 6, 11, 11, tone('#e8dcc8')); at(x - 39, 14, 7, 7, tone('#4a3238')); at(x - 53, 12, 3, 3, tone('#4a3238')); at(x - 23, 6, 3, 19, tone('#cdb79f'));
      for (let i = 0; i < 6; i++) at(x - 54 + i * 3, 4, 2, 4, tone('#fff6e6'));
      land(0, (at0) => 4 + wave(at0, 22, 133) * 3, tone('#e0a86c'), tone('#eebd84'));
    },
    city(x) {
      for (let y = 0; y < 104; y += 2) { const lean = y * 0.16; at(x - 16 + lean, y, 34, 2, tone('#6a5f70')); at(x + 9 + lean, y, 9, 2, tone('#544a5c')); }
      for (let i = 0; i < 34; i += 3) at(x + i, 104, 3, noise(i, 141) * 16, tone('#6a5f70'));
      for (let y = 8; y < 98; y += 9) for (let i = 0; i < 4; i++) if (noise(y, i, 142) > 0.25) at(x - 12 + i * 6 + y * 0.16, y, 4, 5, tone('#332d42'));
      at(x + 6 + 71 * 0.16, 71, 4, 5, '#ffd98a'); // someone still lives there
      for (let y = 0; y < 74; y += 2) at(x - 17 + y * 0.16 + noise(y, 143) * 3, y, 4 + noise(y, 144) * 5, 2, tone(y % 4 ? '#5f8a52' : '#6b9862'));
      at(x - 40, 0, 2, 26, tone('#3a3448')); at(x - 43, 22, 8, 18, tone('#2b2536')); const on = Math.floor(time / 1500) % 4; ['#5fdc7c', '#ffc34d', '#ff5a4a', '#c37dff'].forEach((c, n) => at(x - 41, 24 + n * 4, 4, 3, on === n ? c : tone('#463c50')));
    },
    nowhere(x) {
      // A building, hanging upside down from nothing
      const y = 30 + Math.sin(time / 2400) * 3;
      at(x - 17, y + 40, 38, 4, tone('#6f9464')); for (let i = 0; i < 7; i++) at(x - 15 + i * 2.4, y + 44 + i * 2, 34 - i * 4.8, 2, tone('#7a5246'));
      at(x - 13, y + 10, 30, 30, tone('#b5614c')); at(x + 8, y + 10, 9, 30, tone('#8b4544')); at(x - 15, y + 8, 34, 3, tone('#ecd3ae')); at(x - 9, y - 1, 5, 9, tone('#8b4544')); at(x + 6, y + 1, 8, 7, tone('#a5724f'));
      for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) at(x - 10 + i * 7, y + 13 + row * 7, 4, 4, noise(row, i, Math.floor(time / 5000)) < 0.6 ? LAMP : tone('#33405c'));
      for (let i = 0; i < 4; i++) { const t = (time / 3600 + i / 4) % 1; at(x - 7 + Math.sin(i * 2 + time / 900) * 2, y - 2 - t * 22, 2 + t * 3, 2 + t * 3, `rgb(232 222 218 / ${0.5 * (1 - t)})`); } // even the smoke falls
    },
  };

  // The van and the camp -------------------------------------------------------

  function van(x, y, facing, driving, seats) {
    const jolt = driving && !reducedMotion && noise(Math.floor(time / 90), 151) > 0.8 ? 1 : 0, f = (dx, dy, w, h, color) => at(facing > 0 ? x + dx : x - dx - w, y + dy + jolt, w, h, color);
    f(-23, -1 - jolt, 46, 2, 'rgb(20 14 36 / .28)');
    f(-22, 3, 44, 9, tone('#5fa8a0')); f(-22, 3, 44, 2, tone('#468d87')); f(-22, 12, 41, 9, tone(CREAM)); f(-21, 21, 37, 2, tone('#e8dcc8')); f(-22, 11, 44, 1, tone('#ecd3ae')); f(19, 12, 2, 3, tone(CREAM));
    for (const dx of [-19, -8]) f(dx, 13, 9, 7, night() ? LAMP : tone('#a9cdd3')); f(5, 13, 13, 7, tone('#a9cdd3')); f(11, 12, 1, 9, tone(CREAM)); f(4, 3, 1, 17, tone('#468d87')); f(6, 9, 2, 1, tone(CREAM));
    if (seats) for (const [n, who] of seats.entries()) { const dx = n ? 7 : 13; f(dx, 13, 3, 4, tone(who.skin)); f(dx, 16, 3, 2, tone(who.hair)); f(dx - 1, 13, 1, 4, tone(who.hair)); }
    f(-18, 23, 11, 5, tone('#a5724f')); f(-15, 23, 1, 5, tone('#6d4738')); f(-6, 23, 9, 7, tone('#b5503f')); f(-3, 30, 3, 1, tone(DARK)); f(4, 23, 8, 4, tone('#5f86b8')); f(-19, 23, 33, 1, tone(DARK));
    f(20, 5, 2, 3, '#fff0b8'); f(-22, 5, 1, 3, '#ff5a4a'); f(21, 2, 2, 1, tone('#c9c7d2')); f(-23, 2, 2, 1, tone('#c9c7d2'));
    if (night() && driving) for (let i = 0; i < 40; i += 4) f(22 + i, 4 - i * 0.12, 4, 3 + i * 0.12, lamp(0.34 * (1 - i / 40)));
    const turn = driving && !reducedMotion ? Math.floor(time / 60) % 4 : 0;
    for (const dx of [-15, 9]) { f(dx, -1 - jolt, 7, 7, tone('#24232f')); f(dx + 1, -2 - jolt, 5, 9, tone('#24232f')); f(dx + 2, 1 - jolt, 3, 3, tone('#c9c7d2')); f(dx + [2, 4, 4, 2][turn], [3, 3, 1, 1][turn] - jolt, 1, 1, tone(DARK)); }
    if (driving && !reducedMotion) for (let i = 0; i < 4; i++) { const t = (time / 800 + i / 4) % 1; f(-26 - t * 16, 2 + t * 6, 2 + t * 3, 2 + t * 3, `rgb(225 218 222 / ${0.45 * (1 - t)})`); }
  }

  /** What the two of them do while they are there: the same round, over and over. */
  function camp(who, place) {
    const fire = 44, dark = night(), burn = Math.floor(time / 110);
    // The tent
    for (let i = 0; i < 17; i++) { at(66 + i * 0.8, 1 + i, 30 - i * 1.6, 1, tone('#e9a03c')); at(66 + i * 0.8 + (30 - i * 1.6) * 0.62, 1 + i, (30 - i * 1.6) * 0.38, 1, tone('#c47f2c')); }
    for (let i = 0; i < 11; i++) at(74 + i * 0.45, 1 + i, Math.max(1, 9 - i * 0.85), 1, dark ? '#ffe3a0' : tone('#5e3a22'));
    if (dark) glow(fire, 6, 34 + noise(burn >> 1, 161) * 3, 0.1);
    at(fire - 5, 0, 11, 2, tone('#5f4038')); at(fire - 3, 2, 7, 1, tone('#7a4e3a'));
    for (let i = -3; i <= 3; i++) { const h = (dark ? 5 : 3) + noise(i, burn) * 6 - Math.abs(i) * 1.6; if (h > 0) { at(fire + i, 2, 1, h, '#e2574c'); at(fire + i, 2, 1, h * 0.65, '#ff8a3c'); at(fire + i, 2, 1, h * 0.35, '#ffe08a'); } }
    if (!reducedMotion) for (let i = 0; i < 3; i++) { const t = (time / 2300 + i / 3) % 1; at(fire + Math.sin(i * 3 + time / 500) * 3, 9 + t * 26, 1, 1, `rgb(255 180 90 / ${1 - t})`); }
    const round = [ // from when, where to, what to do there
      dark ? [[0, 31, 'sit', 1]] : [[0, 31, 'sit', 1], [9, 31, null, 1], [13, 2, null, -1], [19, 2, 'spy', -1], [27, 31, null, 1], [32, 31, 'sit', 1]],
      dark ? [[0, 58, 'sit', -1]] : [[0, 58, 'paint', -1], [12, 58, null, -1], [17, 92, null, 1], [22, 92, 'dance', 1], [27, 58, null, -1], [32, 58, 'paint', -1]],
    ];
    who.forEach((person, n) => {
      const plan = round[n], t = reducedMotion ? 0 : time / 1000 % 32, i = plan.findLastIndex(([from]) => t >= from), [from, x, act, facing] = plan[i], next = plan[i + 1];
      const going = act === null && next ? (t - from) / (next[0] - from) : 0, there = x + (going ? (next[1] - x) * going : 0);
      const walks = going > 0 && next[1] !== x;
      drawResident((a, b, w, h, c) => at(a, b, w, h, c.startsWith('#') ? byTheFire(c) : c), { ...person, act, walking: walks, facing: walks ? Math.sign(next[1] - x) : facing }, there, place === 'nowhere' ? 1 + Math.abs(Math.sin(time / 700 + n)) * 3 : 0, time);
    });
  }

  return {
    /** `trip` says where they are: { around, part, to }, and `who` the two people who went. */
    draw(context, left, bottom, width, height, light, now, dt, { around, part, to }, who) {
      [ctx, x0, y0, W, H, sky, time] = [context, left, bottom, width, height, light, reducedMotion ? 4000 : now];
      const there = part === 'there', facing = part === 'returning' ? -1 : 1;
      if (there) scroll = 0; else if (!reducedMotion) scroll += facing * dt * SPEED;
      const [verge, edge, road, line, soil, specks] = GROUND[around].map((color) => tone(color));
      if (around !== 'nowhere') heaven();
      LANDSCAPES[around]();
      if (there) SIGHTS[to](-58);
      const wide = there ? 9 : 5;
      at(-x0, -wide, W, wide + 2, verge); at(-x0, 1, W, 1, edge);
      at(-x0, -wide - 15, W, 15, road);
      for (let x = -((scroll % 22 + 22) % 22) - 22 * Math.ceil(x0 / 22); x < W - x0; x += 22) at(x, -wide - 8, 11, 1, line);
      at(-x0, y0 - H, W, H - y0 - wide - 15, soil);
      along(1.35, 9, 171, 6, (x, n) => { const down = noise(n, 172); at(x, -wide - 18 - down * Math.max(4, H - y0 - 26), 3 + down * 3, 1, specks); if (n % 4 === 0) for (let i = 0; i < 3; i++) at(x + i * 2, -wide - 16, 1, 3 + noise(n, i) * 3, specks); });
      if (there) { van(4, -4, 1, false, null); camp(who, to); } else van(0, -wide - 9, facing, true, who);
      weather(around);
    },
    /** Is the van, or their camp, at this point? */
    at: (x, y, there) => (there ? x > -22 && x < 100 && y > -10 && y < 30 : Math.abs(x) < VAN / 2 + 2 && y > -20 && y < 20),
  };
}
