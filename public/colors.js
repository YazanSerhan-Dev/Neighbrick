// Colours that the pixel buildings and the street in the game have in common, so that both show the same evening.

// Brick colours: lit wall, shaded wall, awning
export const LOOKS = [
  ['#b5614c', '#8b4544', '#3f8580'],
  ['#c9a26b', '#9c7653', '#b5503f'], ['#6f86a8', '#53648a', '#d08a3c'], ['#7f9a80', '#5c7568', '#b5503f'],
  ['#94657f', '#6f4a68', '#4f8f88'], ['#d3c2a5', '#a8957f', '#4f6aa0'], ['#757286', '#565368', '#c98f3d'],
];

// hour, sky top, sky middle, horizon, shade over the buildings, shade strength, night amount
const SKY = [
  [0, '#0b1330', '#18284f', '#3d4775', '#0b1440', 0.56, 1],
  [5, '#0f1a3d', '#2a3662', '#6b5a80', '#0f1640', 0.5, 0.9],
  [6.8, '#33497d', '#b07a8c', '#f4b78e', '#33265a', 0.28, 0.3],
  [9, '#4b8fc2', '#8cc2dc', '#e6ecd9', '#33265a', 0, 0],
  [16, '#4b8fc2', '#8cc2dc', '#efe6cb', '#33265a', 0, 0],
  [18.2, '#2b3769', '#a8566f', '#f29d60', '#2d1c4c', 0.34, 0.45],
  [20.5, '#0f1a3f', '#22315d', '#57507e', '#0b1440', 0.52, 0.95],
  [24, '#0b1330', '#18284f', '#3d4775', '#0b1440', 0.56, 1],
];

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mixColor = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);

/** The sky at an hour from 0 to 24. Colours are from 0 to 255. */
export function skyAt(hour) {
  const i = SKY.findIndex((s, n) => hour >= s[0] && hour <= SKY[n + 1][0]);
  const [p, q] = [SKY[i], SKY[i + 1]];
  const t = (hour - p[0]) / (q[0] - p[0]);
  const c = (n) => mixColor(rgb(p[n]), rgb(q[n]), t);
  return { top: c(1), middle: c(2), horizon: c(3), shade: c(4), shadeAmount: p[5] + (q[5] - p[5]) * t, night: p[6] + (q[6] - p[6]) * t };
}
