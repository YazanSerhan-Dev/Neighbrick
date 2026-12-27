// Everything that is written or painted on the street: names over the doors, signs, and the wall of the skaters.
export const S = 1024;
const AT = { street: [0, 560, 1024, 130], free: [650, 0, 374, 250], cafe: [770, 256, 254, 120], arcade: [650, 256, 100, 300], wall: [0, 694, 1024, 326] };
/** Where a sign is on the picture, for quad(): left, bottom, right, top. `what` is a name from above, or the number of a plot. */
export const signAt = (what) => { const [x, y, w, h] = typeof what === 'number' ? [0, what * 80, 640, 78] : AT[what]; return [(x + 1) / S, (y + h - 1) / S, (x + w - 1) / S, (y + 1) / S]; };

const FONT = '"Segoe UI", sans-serif';
/** `names` has one name for every plot, or null. */
export function paintSigns(canvas, names) {
  canvas.width = canvas.height = S; const c = canvas.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; const fit = (text, x, y, w, size, weight = 700) => { let s = size; do c.font = `${weight} ${s}px ${FONT}`; while (c.measureText(text).width > w && (s -= 2) > 12); c.fillText(text, x, y); };
  names.forEach((name, i) => { const y = i * 80; c.fillStyle = '#2c3a35'; c.fillRect(0, y, 640, 78); c.strokeStyle = '#d9b46a'; c.lineWidth = 4; c.strokeRect(8, y + 8, 624, 62); c.fillStyle = '#f6e8c8'; if (name !== null) { c.save(); c.beginPath(); c.rect(12, y, 616, 78); c.clip(); fit(name || 'A neighbour', 320, y + 41, 580, 46); c.restore(); } });
  { const [x, y, w, h] = AT.street; c.fillStyle = '#5b3a24'; c.fillRect(x, y, w, h); c.strokeStyle = '#d9a441'; c.lineWidth = 8; c.strokeRect(x + 12, y + 12, w - 24, h - 24); c.fillStyle = '#f8ecd0'; c.save(); c.letterSpacing = '22px'; fit('NEIGHBRICK', x + w / 2 + 10, y + h / 2 + 4, w - 120, 84, 800); c.restore(); }
  { const [x, y, w, h] = AT.free; c.fillStyle = '#f4ead6'; c.fillRect(x, y, w, h); c.fillStyle = '#c4553b'; c.fillRect(x, y, w, 72); c.fillStyle = '#fff6e6'; fit('FREE', x + w / 2, y + 40, w - 40, 54, 800); c.fillStyle = '#4a3a34'; fit('A friend could', x + w / 2, y + 126, w - 40, 42, 600); fit('live here', x + w / 2, y + 180, w - 40, 42, 600); }
  { const [x, y, w, h] = AT.cafe; c.fillStyle = '#3b2a22'; c.fillRect(x, y, w, h); c.fillStyle = '#ffe3b0'; c.font = `italic 700 74px Georgia, serif`; c.fillText('Café', x + w / 2, y + h / 2 + 4); }
  { const [x, y, w, h] = AT.arcade; c.fillStyle = '#1a1226'; c.fillRect(x, y, w, h); c.fillStyle = '#ff6fb5'; [...'ARCADE'].forEach((l, i) => { c.fillStyle = i % 2 ? '#6fe3ff' : '#ff6fb5'; c.font = `800 46px ${FONT}`; c.fillText(l, x + w / 2, y + 30 + i * 48); }); }
  { // The wall behind the ramp
    const [x, y, w, h] = AT.wall; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#b9aca0'; c.fillRect(x, y, w, h); for (const [cx, cy, r, k] of [[150, 90, 150, '#3f8580'], [420, 260, 190, '#d08a3c'], [760, 60, 170, '#94657f'], [960, 250, 160, '#3f8580']]) { c.fillStyle = k; c.globalAlpha = 0.85; c.beginPath(); c.arc(x + cx, y + cy, r, 0, 7); c.fill(); } c.globalAlpha = 1;
    c.translate(x + w / 2, y + h / 2 + 10); c.rotate(-0.04); c.lineJoin = 'round'; c.font = `900 210px ${FONT}`; c.lineWidth = 40; c.strokeStyle = '#201628'; c.strokeText('BRICK', 0, 0); c.lineWidth = 16; c.strokeStyle = '#fff6e6'; c.strokeText('BRICK', 0, 0); const g = c.createLinearGradient(0, -90, 0, 90); g.addColorStop(0, '#ffd15c'); g.addColorStop(1, '#e2574c'); c.fillStyle = g; c.fillText('BRICK', 0, 0); c.restore(); }
  return canvas;
}
