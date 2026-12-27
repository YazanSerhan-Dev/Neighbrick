// The people who live inside. The same number always gives the same people, so you can get to know them.

const SHIRTS = ['#d9705a', '#5fa8a0', '#e9c46a', '#8a7fc0', '#e8dcc8', '#7fa85f', '#d28aa8', '#5f86b8'];
const SKINS = ['#f0c8a0', '#d9a57c', '#a87452', '#7a5038'];
const HAIR = ['#3a2a2c', '#6b4630', '#c9a05c', '#2c2b38', '#a5553c'];

export function lookOf(noise, crew, i) {
  const pick = (list, key) => list[Math.floor(noise(crew, i, key) * list.length)];
  return { shirt: pick(SHIRTS, 1), skin: pick(SKINS, 2), hair: pick(HAIR, 3) };
}

/** Someone standing at x, y, seen from the side. `r` draws rectangles with y going up. */
export function drawResident(r, { i, shirt, skin, hair, facing, walking, act }, at, y0, time) {
  const x = Math.round(at) - 2, step = Math.floor(time / 140 + i * 3) % 2;
  const sits = act === 'watch' || act === 'sit', hop = (act === 'dance' || act === 'play') && Math.floor(time / 240 + i * 0.7) % 2 ? 1 : 0;
  const y = y0 + hop + (act === 'watch' ? 1 : act === 'sit' ? -1 : 0);
  if (act === 'sit') r(facing > 0 ? x + 1 : x - 1, y0, 4, 2, '#3a3448');
  else if (walking && step) { r(x, y, 1, 3, '#3a3448'); r(x + 3, y, 1, 3, '#3a3448'); } else r(x + 0.5, y, 3, 3, '#3a3448');
  r(x, y + 3, 4, 5, shirt);
  r(x, y + 8, 4, 4, skin);
  r(x, y + 11, 4, 2, hair);
  r(facing > 0 ? x : x + 3, y + 9, 1, 2, hair);
  const arm = facing > 0 ? x + 4 : x - 1;
  if (act === 'read') { r(x - 1, y + 5, 6, 3, '#b5503f'); r(x, y + 6, 4, 2, '#f6ead8'); }
  else if (act === 'talk') { r(x - 1, y + 9, 1, 3, '#2b2536'); r(x + 4, y + 9, 1, 3, '#2b2536'); r(x, y + 13, 4, 1, '#2b2536'); if (step) r(arm, y + 6, 1, 1, skin); }
  else if (act === 'dance' || act === 'play') { r(x - 1, y + (hop ? 7 : 5), 1, 2, skin); r(x + 4, y + (hop ? 5 : 7), 1, 2, skin); }
  else if (act === 'type') r(arm, y + 5 + (step ? 1 : 0), 1, 1, skin);
  else if (act === 'paint') { r(arm, y + 6 + (step ? 1 : 0), 1, 1, skin); r(arm + (facing > 0 ? 1 : -2), y + 7 + (step ? 1 : 0), 2, 1, '#a5724f'); }
  else if (act === 'spy') { r(facing > 0 ? x + 3 : x - 2, y + 9, 3, 1, '#2b2536'); r(facing > 0 ? x + 6 : x - 3, y + 9, 1, 1, '#c9c7d2'); r(arm, y + 7, 1, 2, skin); } // looking through a telescope
  else if (!sits) r(facing > 0 ? x : x + 3, y + 4, 1, 3, skin);
}
