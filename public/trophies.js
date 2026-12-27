// The rare things that somebody has finished, as small pictures at their building: the lighthouse
// and the dragon on the roof, the others in front of the door.
import { isDone, RARE_IDS } from '../lib/rare.js';

// One letter per colour. A dot is empty.
const PICTURES = {
  // Tall enough to look over the chimney
  lighthouse: ['...r...', '..rrr..', '.klllk.', '.klllk.', 'kkkkkkk', ...Array.from('wwrrrrwwwwrrrrwww', (color) => `.${color.repeat(5)}.`)],
  arcade: ['ggggggg', 'gmmmmmg', 'ggggggg', 'gkskskg', 'gsssssg', 'gsksksg', 'ggggggg', 'grgcgcg', 'ggggggg', '.ggggg.', '.gkgkg.', '.ggggg.', '.ggggg.'],
  star: ['....x....', '..b.x.b..', '.b.xxx.b.', '.bxxxxxb.', '.b.xxx.b.', '..b.x.b..', '...bxb...', '....b....', '....b....', '..bbbbb..', '..ooooo..'],
  dragon: ['.h.h......', '.eee......', 'ekeee..p..', 'eeeee.ppp.', '..yee.ppp.', '..yeeepp.e', '..yeeee..e', '.eyeeeeeee', '.e.e..e...'],
  bell: ['ooooooooo', 'o...k...o', 'o..guu..o', 'o..guu..o', 'o.gguuu.o', 'o.gguuu.o', 'oggguuuuo', 'o...k...o', 'o.......o', 'oo.....oo'],
};
const COLORS = {
  r: '#c5402f', w: '#f1e8d8', k: '#2b2d3a', l: '#7f8a92', g: '#e0a93c', m: '#a8506c', s: '#3c4a5c', c: '#3fa7a0', b: '#c99a4e', x: '#a9b8e8',
  o: '#7a4d34', h: '#f0dfb4', e: '#3f9d63', y: '#e2c583', p: '#e0803c', u: '#3f73b8',
};

/** On the roof, and on the pavement in front of the building. The gifts, the trees and the lamps keep their places. */
function spotsFor(side, { half: r, top }) {
  const [arcade, star, bell] = side === 'left' ? [[-20, 27], [2, 27], [12, 27]] : side === 'right' ? [[27, 8], [27, 14], [27, 20]] : [[-16, 27], [27, -11], [7, 27]];
  return { lighthouse: [r - 7.5, r - 7.5, top + 16], dragon: [r - 2, -2, top + 1], arcade: [...arcade, 0], star: [...star, 0], bell: [...bell, 0] };
}

/** Draws those pixels of a picture that have one of these letters, or all. */
function draw(p, thing, [a, b, z], paint) {
  const rows = PICTURES[thing];
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    const color = letter === '.' ? null : paint(letter, x, y), d = (x - (row.length - 1) / 2) / 2;
    if (color) p.dot(a + d, b - d, z + rows.length - 1 - y, 1, 1, color);
  }));
}
/** How much higher a sign has to hang. */
export const aboveRoof = (house) => (isDone(house.rare, 'lighthouse') ? 8 : 0);
const finished = (house) => RARE_IDS.filter((thing) => isDone(house.rare, thing));

export function drawRare(p, house, roof) {
  const spots = spotsFor(house.side, roof);
  for (const thing of finished(house)) draw(p, thing, spots[thing], (letter) => COLORS[letter]);
}

/** What shines. These have a light of their own, so they stay on when the PC is off. */
export function lightRare(p, house, roof, { time, dark, still }) {
  const spots = spotsFor(house.side, roof), turn = still ? 0 : time / 1000;
  for (const thing of finished(house)) {
    const at = spots[thing];
    if (thing === 'star') draw(p, thing, at, (letter, x, y) => (letter === 'x' ? ['#ffffff', '#dfe8ff', '#c3d2ff'][(x + y + Math.floor(turn * 2)) % 3] : null));
    if (thing === 'arcade') draw(p, thing, at, (letter, x, y) => (letter === 'm' ? '#ff8fb8' : letter === 's' && (x + y + Math.floor(turn)) % 3 ? '#4fe0dc' : null));
    if (thing !== 'lighthouse') continue;
    draw(p, thing, at, (letter) => (letter === 'l' ? '#ffe9a8' : null));
    if (!dark) continue;
    // Two beams go round. Seen from the side they get longer and shorter
    const [a, b, z] = at, wide = Math.cos(turn * 0.9);
    for (const way of [-1, 1]) for (let i = 3; i < Math.abs(wide) * 30; i += 2) p.dot(a + way * Math.sign(wide) * i / 2, b - way * Math.sign(wide) * i / 2, z + PICTURES.lighthouse.length - 4 - Math.floor(i / 14), 2, 2 + 2 * Math.floor(i / 14), `rgb(255 233 168 / ${(0.42 * (1 - i / 32)).toFixed(2)})`);
  }
}
