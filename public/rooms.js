// What stands in each room. `r(x, y, w, h, color)` draws a rectangle, seen from the room's
// lower left corner, with y going up from the floor. A room is one, two or three units wide,
// and every unit brings new furniture. `still` never changes, `moving` is drawn every time.

export const UNIT = 54;    // width of one unit
export const HIGH = 31;    // from the floor to the ceiling

const WOOD = '#a5724f', DARK_WOOD = '#6d4738', LIGHT_WOOD = '#c99a6b', INK = '#2b2536', CREAM = '#f6ead8', METAL = '#8a8a98', DARK = '#4b4a5c';
const RED = '#d9705a', TEAL = '#5fa8a0', YELLOW = '#e9c46a', PURPLE = '#8a7fc0', GREEN = '#6b9862', PINK = '#ff4f9a', CYAN = '#4fe0dc', LAMP = '#ffd98a';
const BOOKS = [RED, TEAL, YELLOW, PURPLE, CREAM, GREEN, '#b5503f', '#5f86b8'];

// Wall, a pattern on it, floor, edge of the floor
export const WALLS = {
  library: ['#6a5560', '#735d68', '#8a5f45', '#a5724f'], radio: ['#3f4a66', '#4a5674', '#4b4a5c', '#66647a'],
  arcade: ['#33264a', '#3b2d56', '#221a38', '#4a3a6a'], band: ['#6b4640', '#754e47', '#54383a', '#8a5f45'],
  office: ['#b9b29f', '#c2bcaa', '#7f7c7a', '#96938f'], lab: ['#42606a', '#4b6b75', '#5f7075', '#7d9095'],
  cinema: ['#4a2432', '#542b3a', '#331a28', '#5f3042'], art: ['#cdb89a', '#d5c2a6', '#8f7156', '#b08d6a'],
  lobby: ['#c9a882', '#d2b28d', '#8b5a4c', '#ecd3ae'], attic: ['#7c6a86', '#857390', '#7a543f', '#a5724f'],
  museum: ['#c4a289', '#c4a289', '#6d4738', '#e9c46a'],
  boiler: ['#4d4350', '#574c5a', '#3a333f', '#5b5262'], empty: ['#7d6f70', '#887a7a', '#7a6250', '#957a63'],
};

export function createRooms(noise) {
  const pick = (list, ...key) => list[Math.floor(noise(...key) * list.length)];

  function books(r, x, y, w, h, seed) {
    r(x, y, w, h, DARK_WOOD);
    for (let row = y + 1; row + 6 <= y + h; row += 7) {
      r(x + 1, row, w - 2, 6, '#3a2830');
      for (let i = x + 1, n = 0; i < x + w - 1; n++) {
        const wide = Math.min(noise(seed, row, n) > 0.65 ? 2 : 1, x + w - 1 - i);
        if (noise(seed, row, n, 4) > 0.12) r(i, row, wide, 3 + Math.floor(noise(seed, row, n, 2) * 3), pick(BOOKS, seed, row, n, 3));
        i += wide;
      }
    }
  }
  const frame = (r, x, y, w, h, inside, edge = LIGHT_WOOD) => { r(x, y, w, h, edge); r(x + 1, y + 1, w - 2, h - 2, inside); };
  const plant = (r, x, y = 0) => { r(x, y, 5, 4, '#b5614c'); r(x + 1, y + 4, 3, 3, '#4f7a58'); r(x - 1, y + 6, 3, 5, GREEN); r(x + 3, y + 5, 3, 5, '#5f8a52'); r(x + 1, y + 8, 3, 6, '#7fab66'); };
  const table = (r, x, w, h, top = WOOD, leg = DARK_WOOD) => { r(x + 1, 0, 2, h, leg); r(x + w - 3, 0, 2, h, leg); r(x, h, w, 2, top); };
  const stool = (r, x, color = RED) => { r(x + 1, 0, 1, 4, DARK); r(x + 3, 0, 1, 4, DARK); r(x, 4, 5, 2, color); };
  const monitor = (r, x, y, w, h) => { r(x + (w >> 1) - 1, y, 2, 2, DARK); r(x, y + 2, w, h, INK); };
  const sofa = (r, x, w, color, dark) => { r(x, 2, w, 5, dark); r(x + 2, 4, w - 4, 3, color); r(x + 1, 7, w - 2, 4, color); r(x, 2, 2, 7, color); r(x + w - 2, 2, 2, 7, color); r(x + 1, 0, 2, 2, DARK_WOOD); r(x + w - 3, 0, 2, 2, DARK_WOOD); };
  const lamp = (r, x, on) => { r(x + 2, 0, 1, 17, DARK); r(x + 1, 0, 3, 1, DARK); r(x, 17, 5, 4, on ? LAMP : '#c4a289'); };
  const cabinet = (r, x, color) => { r(x, 0, 10, 19, color); r(x + 1, 19, 8, 2, INK); r(x + 1, 9, 8, 8, INK); r(x, 7, 10, 2, CREAM); r(x + 2, 9, 1, 1, RED); r(x + 5, 9, 1, 1, YELLOW); r(x + 2, 2, 6, 3, INK); };
  const speaker = (r, x, y, h = 14) => { r(x, y, 9, h, INK); r(x + 2, y + 2, 5, 5, DARK); r(x + 3, y + 3, 3, 3, METAL); r(x + 3, y + h - 5, 3, 3, DARK); };

  /** Little lights that go on and off by themselves. */
  const blink = (time, speed, ...key) => noise(...key, Math.floor(time / speed)) > 0.45;
  const glow = (r, x, y, w, h, color) => r(x, y, w, h, color);

  const still = {
    library(r, units) {
      books(r, 2, 0, 19, 29, 1);
      r(24, 0, 24, 1, '#b5503f'); r(26, 0, 20, 1, '#c9685a');
      r(29, 1, 12, 5, '#3f6d68'); r(29, 6, 3, 5, '#3f6d68'); r(31, 6, 8, 8, TEAL); r(39, 1, 3, 8, '#3f6d68'); r(31, 4, 8, 2, '#7cc0b8');
      frame(r, 26, 18, 10, 9, '#8fb8c4'); r(27, 19, 8, 3, GREEN);
      if (units > 1) {
        books(r, 56, 0, 24, 29, 2);
        r(74, 0, 1, 27, LIGHT_WOOD); r(79, 0, 1, 27, LIGHT_WOOD); for (let y = 3; y < 27; y += 4) r(75, y, 4, 1, LIGHT_WOOD);
        table(r, 86, 18, 9); r(100, 11, 1, 2, DARK); r(98, 13, 5, 5, '#5f86b8'); r(99, 14, 2, 2, GREEN); r(88, 11, 6, 1, CREAM); r(88, 12, 5, 1, RED);
      }
      if (units > 2) {
        r(112, 0, 26, 19, '#8b7e7b'); r(110, 19, 30, 2, '#c9b9a4'); r(116, 0, 18, 13, INK);
        frame(r, 119, 22, 12, 8, '#a8566f', YELLOW); r(120, 23, 10, 3, '#3f4a66');
        books(r, 143, 0, 16, 29, 3);
      }
    },
    radio(r, units) {
      for (let x = 0; x < units * UNIT - 4; x += 6) for (let y = 14; y < 30; y += 6) r(x + 1 + (y % 4 ? 3 : 0), y, 2, 2, '#353f58');
      table(r, 5, 32, 9, '#66647a', DARK); r(7, 11, 18, 3, INK); for (let x = 8; x < 25; x += 3) r(x, 12, 1, 2, METAL);
      r(34, 11, 1, 8, METAL); r(29, 18, 6, 1, METAL); r(28, 15, 3, 4, INK);
      stool(r, 14, TEAL); r(41, 0, 9, 14, DARK_WOOD); for (let y = 1; y < 13; y += 6) for (let x = 42; x < 49; x++) r(x, y, 1, 5, pick(BOOKS, x, y, 9));
      r(41, 14, 9, 2, INK); r(43, 16, 5, 1, METAL);
      if (units > 1) { sofa(r, 57, 26, PURPLE, '#5d538a'); speaker(r, 88, 0, 20); for (const [x, y] of [[59, 17], [67, 20], [75, 17]]) { r(x, y, 6, 6, INK); r(x + 2, y + 2, 2, 2, pick(BOOKS, x, 1)); } }
      if (units > 2) {
        r(109, 0, 24, 25, '#66647a'); r(111, 2, 20, 21, '#2f4358'); r(120, 2, 1, 9, METAL); r(118, 11, 5, 7, METAL); r(119, 12, 3, 5, '#c9c7d2');
        r(146, 0, 2, 14, METAL); r(143, 0, 8, 1, METAL); for (let i = 0; i < 5; i++) r(140 + i, 14 + i * 2, 3, 3, '#c9c7d2'); r(147, 17, 4, 1, METAL); r(150, 18, 2, 2, RED);
      }
    },
    arcade(r, units) {
      cabinet(r, 3, '#b5503f'); cabinet(r, 16, '#3f8580'); cabinet(r, 29, '#6f5fb0'); stool(r, 43, YELLOW);
      if (units > 1) {
        cabinet(r, 57, '#c98f3d'); r(71, 0, 2, 7, METAL); r(86, 0, 2, 7, METAL); r(69, 7, 21, 4, '#b5503f'); r(69, 11, 21, 1, CREAM); r(86, 11, 4, 12, '#b5503f'); r(87, 14, 2, 7, INK);
        cabinet(r, 95, '#94657f');
      }
      if (units > 2) {
        r(108, 0, 32, 2, INK);
        r(144, 0, 14, 8, PINK); r(144, 8, 14, 15, '#2f2a4a'); r(143, 23, 16, 4, PINK); for (const [x, c] of [[146, YELLOW], [149, TEAL], [152, RED], [155, PURPLE]]) r(x, 8, 2, 3, c);
      }
    },
    band(r, units) {
      r(6, 0, 11, 9, CREAM); r(5, 1, 13, 7, RED); r(7, 2, 9, 6, CREAM); r(3, 9, 6, 4, TEAL); r(14, 9, 6, 4, TEAL); r(1, 0, 1, 16, METAL); r(0, 16, 6, 1, YELLOW); r(21, 0, 1, 17, METAL); r(17, 17, 7, 1, YELLOW);
      r(28, 0, 11, 11, INK); r(29, 1, 9, 7, DARK); r(29, 9, 7, 1, YELLOW);
      r(44, 2, 5, 6, RED); r(43, 2, 7, 3, RED); r(46, 8, 1, 11, LIGHT_WOOD); r(45, 19, 3, 3, DARK_WOOD); r(45, 0, 1, 2, DARK);
      if (units > 1) {
        r(58, 0, 25, 16, '#3a2830'); r(57, 8, 27, 3, '#2b1f28'); r(59, 11, 23, 2, CREAM); for (let x = 61; x < 81; x += 3) r(x, 12, 1, 1, INK); r(60, 16, 21, 1, DARK_WOOD); r(66, 17, 8, 4, CREAM);
        r(94, 0, 1, 14, METAL); r(92, 0, 5, 1, METAL); r(93, 14, 3, 3, INK);
      }
      if (units > 2) { speaker(r, 109, 0, 18); speaker(r, 149, 0, 18); r(120, 0, 27, 3, DARK_WOOD); r(133, 26, 1, 5, METAL); }
    },
    office(r, units) {
      table(r, 4, 24, 9, LIGHT_WOOD); monitor(r, 13, 11, 11, 8); r(6, 11, 5, 1, CREAM); r(6, 12, 4, 1, RED); r(14, 0, 1, 4, DARK); r(11, 4, 7, 2, TEAL); r(9, 6, 2, 7, TEAL);
      r(35, 0, 11, 16, METAL); for (let y = 1; y < 16; y += 5) { r(36, y, 9, 4, '#a3a1b0'); r(39, y + 2, 3, 1, DARK); } plant(r, 38, 16);
      r(7, 22, 7, 7, CREAM); r(10, 25, 1, 3, INK); r(10, 25, 2, 1, INK);
      if (units > 1) {
        frame(r, 57, 13, 25, 15, CREAM, METAL); for (const [i, h] of [3, 5, 4, 8, 10].entries()) r(60 + i * 4, 15, 3, h, [TEAL, RED, YELLOW, TEAL, RED][i]);
        table(r, 60, 20, 8, LIGHT_WOOD); r(63, 10, 6, 2, CREAM); r(72, 10, 4, 1, YELLOW);
        r(92, 0, 8, 12, CREAM); r(93, 12, 6, 8, '#a9d8ee'); r(94, 6, 1, 2, RED); r(97, 6, 1, 2, '#5f86b8');
      }
      if (units > 2) { table(r, 111, 34, 9, DARK_WOOD, INK); for (const x of [115, 126, 137]) { r(x, 4, 6, 2, RED); r(x, 6, 6, 1, '#b5503f'); r(x + 2, 0, 1, 4, DARK); } r(118, 11, 5, 1, CREAM); r(131, 11, 5, 1, CREAM); plant(r, 151); }
    },
    lab(r, units) {
      table(r, 3, 30, 9, '#c9c7d2', DARK); monitor(r, 5, 11, 11, 8); monitor(r, 18, 11, 12, 10); stool(r, 14, CYAN);
      r(38, 0, 12, 27, INK); for (let y = 2; y < 26; y += 4) r(39, y, 10, 3, DARK);
      if (units > 1) {
        table(r, 57, 24, 9, METAL, DARK); r(59, 11, 4, 5, '#a9d8ee'); r(60, 16, 2, 3, '#a9d8ee'); r(59, 11, 4, 2, PINK); r(66, 11, 3, 7, '#a9d8ee'); r(66, 11, 3, 4, GREEN); r(72, 11, 6, 3, '#a9d8ee'); r(72, 11, 6, 2, YELLOW);
        r(90, 0, 9, 4, YELLOW); r(93, 4, 3, 9, METAL);
      }
      if (units > 2) {
        r(112, 0, 22, 2, DARK); r(119, 3, 8, 17, CREAM); r(120, 20, 6, 4, RED); r(121, 24, 4, 2, RED); r(122, 26, 2, 2, RED); r(121, 12, 4, 4, '#5f86b8'); r(116, 2, 3, 7, RED); r(127, 2, 3, 7, RED); r(111, 0, 2, 24, METAL); for (let y = 4; y < 24; y += 5) r(113, y, 5, 1, METAL);
        r(143, 0, 12, 4, DARK); r(147, 4, 4, 13, '#c98f3d'); for (let y = 5; y < 17; y += 2) r(147, y, 4, 1, '#8f6847'); r(145, 17, 8, 5, METAL);
      }
    },
    cinema(r, units) {
      const w = units * UNIT - 2, wide = Math.min(w - 10, 112), x = 5;
      r(x - 1, 12, wide + 2, 17, INK); r(x, 13, wide, 15, '#c9c7d2');
      r(0, 11, 4, 20, '#8f3a3c'); r(1, 11, 1, 20, '#b84a48'); r(x + wide + 1, 11, 4, 20, '#8f3a3c'); r(x + wide + 2, 11, 1, 20, '#b84a48');
      if (units > 2) { r(133, 0, 20, 10, '#b84a48'); for (let i = 134; i < 153; i += 4) r(i, 0, 2, 9, CREAM); r(135, 10, 12, 10, '#a9cdd3'); r(135, 10, 12, 4, YELLOW); r(134, 20, 14, 2, '#b84a48'); }
    },
    art(r, units) {
      r(8, 0, 1, 17, WOOD); r(19, 0, 1, 17, WOOD); r(6, 8, 16, 1, DARK_WOOD); frame(r, 7, 9, 14, 12, CREAM, WOOD); r(9, 11, 10, 4, TEAL); r(12, 14, 4, 4, YELLOW);
      for (const [x, c] of [[26, RED], [31, YELLOW], [36, '#5f86b8']]) { r(x, 0, 4, 4, METAL); r(x, 3, 4, 1, c); r(x + 1, 1, 1, 2, c); }
      frame(r, 26, 17, 9, 11, '#a8566f'); r(28, 20, 5, 4, '#f29d60'); frame(r, 39, 15, 11, 8, '#22315d'); r(45, 19, 2, 2, YELLOW);
      if (units > 1) {
        r(60, 0, 10, 6, CREAM); r(59, 6, 12, 1, '#c9b9a4'); r(63, 7, 5, 6, '#e8dcc8'); r(62, 11, 7, 3, '#e8dcc8'); r(64, 14, 3, 4, '#e8dcc8'); r(64, 7, 1, 5, '#c9b9a4');
        table(r, 78, 22, 9); r(80, 11, 3, 4, TEAL); r(80, 15, 1, 3, RED); r(82, 15, 1, 2, YELLOW); r(87, 11, 9, 1, CREAM); r(88, 12, 2, 1, RED); r(92, 12, 2, 1, PURPLE);
      }
      if (units > 2) {
        frame(r, 108, 3, 40, 26, '#8cc2dc', DARK_WOOD); r(109, 4, 38, 7, GREEN); r(109, 11, 14, 5, '#5f8a52'); r(135, 20, 6, 5, YELLOW); r(118, 9, 8, 9, '#b5614c'); r(120, 18, 4, 2, DARK_WOOD); r(120, 11, 1, 2, LAMP); r(123, 14, 1, 2, LAMP);
        r(131, 4, 16, 24, CREAM); r(150, 0, 1, 25, WOOD); r(156, 0, 1, 25, WOOD); for (let y = 4; y < 25; y += 4) r(151, y, 5, 1, WOOD);
      }
    },
    lobby(r) {
      for (let x = 0; x < 160; x += 8) r(x, 0, 4, 1, '#c9685a');
      r(4, 0, 30, 9, DARK_WOOD); r(3, 9, 32, 2, LIGHT_WOOD); r(6, 2, 26, 5, WOOD); r(8, 11, 4, 2, YELLOW); r(9, 13, 2, 1, YELLOW); r(26, 11, 5, 1, CREAM);
      r(8, 17, 22, 11, DARK_WOOD); for (let x = 9; x < 29; x += 4) for (const y of [18, 23]) { r(x, y, 3, 4, '#c9a26b'); r(x + 1, y + 2, 1, 1, INK); }
      plant(r, 42); sofa(r, 54, 26, '#4f6aa0', '#3b5080'); frame(r, 60, 16, 14, 11, '#8cc2dc', YELLOW); r(61, 17, 12, 3, GREEN); r(65, 19, 4, 5, '#b5614c');
      r(88, 0, 9, 4, '#b5503f'); r(89, 3, 7, 1, '#7a4640');
      r(108, 20, 9, 9, CREAM); r(109, 21, 7, 7, '#e8dcc8'); r(112, 24, 1, 3, INK); r(112, 24, 3, 1, INK); plant(r, 122);
    },
    attic(r) {
      const colors = [RED, TEAL, YELLOW, PURPLE, GREEN, '#5f86b8', '#d28aa8', '#e8dcc8', '#b5503f', '#7fa85f'];
      for (let i = 0; i < 5; i++) {
        const x = 3 + i * 32;
        r(x, 0, 2, 24, DARK_WOOD); r(x + 25, 0, 2, 24, DARK_WOOD);
        for (const [y, n] of [[3, i], [14, i + 5]]) { r(x, y, 27, 2, WOOD); r(x + 2, y + 2, 23, 2, CREAM); r(x + 9, y + 2, 16, 3, colors[n]); r(x + 2, y + 3, 5, 2, '#fff6e6'); }
      }
    },
    boiler(r, units, from) {
      const w = units * UNIT - 2;
      r(0, 26, w, 2, '#b98a5e'); r(0, 27, w, 1, '#d8a67c');
      if (from === 0) { r(10, 0, 24, 20, '#7d7b8c'); r(12, 20, 20, 2, '#a3a1b0'); r(12, 1, 2, 18, '#a3a1b0'); r(15, 3, 14, 8, INK); r(19, 14, 6, 5, CREAM); r(22, 15, 1, 3, RED); r(20, 22, 4, 4, '#b98a5e'); r(38, 0, 11, 6, '#3a333f'); r(40, 4, 7, 3, '#2b2536'); }
      const x = (from === 0 ? 1 : 0) * UNIT;
      if (w > x + 40) { for (const at of [4, 19]) { r(x + at, 0, 13, 15, CREAM); r(x + at + 2, 3, 9, 9, METAL); r(x + at + 4, 5, 5, 5, '#5f86b8'); r(x + at + 1, 13, 3, 1, RED); } r(x + 36, 0, 10, 6, LIGHT_WOOD); r(x + 37, 6, 8, 2, CREAM); }
      const y = x + UNIT;
      if (w > y + 40) { r(y + 4, 0, 36, 25, DARK_WOOD); for (const up of [1, 9, 17]) { r(y + 5, up, 34, 7, '#3a2830'); for (let i = 0; i < 6; i++) if (noise(up, i, 61) > 0.25) { const c = pick([RED, YELLOW, GREEN, PURPLE, '#c98f3d'], up, i, 62); r(y + 6 + i * 5 + (i > 4 ? 1 : 0), up, 4, 4, c); r(y + 6 + i * 5 + (i > 4 ? 1 : 0), up + 4, 4, 1, CREAM); } } }
    },
    empty(r, units, from) {
      const w = units * UNIT - 2;
      for (let i = 0; i < w / 3; i++) r(Math.floor(noise(i, from, 81) * (w - 5)), 2 + Math.floor(noise(i, from, 82) * 26), 4, 1, i % 2 ? '#6d6162' : '#948686');
      r(8, 0, 1, 24, LIGHT_WOOD); r(15, 0, 1, 24, LIGHT_WOOD); for (let y = 3; y < 24; y += 4) r(9, y, 6, 1, LIGHT_WOOD);
      r(23, 0, 6, 5, METAL); r(23, 4, 6, 1, TEAL); r(33, 0, 13, 8, '#c99a6b'); r(39, 0, 2, 8, '#e3c9a0'); r(36, 8, 9, 6, '#b98a5e'); r(40, 8, 1, 6, '#e3c9a0');
      for (let u = 1; u < units; u++) { const x = u * UNIT; r(x + 4, 0, 30, 2, LIGHT_WOOD); r(x + 6, 2, 30, 2, '#b98a5e'); r(x + 4, 4, 28, 2, LIGHT_WOOD); r(x + 41, 0, 7, 10, '#a99a8c'); r(x + 42, 10, 5, 1, '#c9b9a4'); }
    },
  };

  /** `on` is true in the room you are using right now. `heat` is how hard the processor works, from 0 to 1. */
  const moving = {
    library(r, units, time, on) {
      lamp(r, 44, on);
      if (on) glow(r, 40, 8, 12, 13, 'rgb(255 217 138 / .14)');
      if (units > 1) { r(95, 11, 1, 5, YELLOW); r(92, 16, 6, 2, on ? '#8fe08a' : '#4f7a58'); if (on) glow(r, 90, 11, 9, 5, 'rgb(170 240 150 / .22)'); }
      if (units > 2) for (let i = 0; i < 12; i++) { const h = 3 + Math.floor(noise(i, Math.floor(time / 130)) * 6); r(119 + i, 0, 1, h, RED); r(119 + i, 0, 1, h * 0.6, '#ff8a3c'); r(119 + i, 0, 1, h * 0.3, '#ffe08a'); }
    },
    radio(r, units, time, on) {
      r(12, 21, 18, 7, on ? '#e2574c' : '#5a3a42');
      const letters = ['1110111', '1010101', '1010101', '1010101', '1110101']; // ON
      letters.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '1') r(17 + x, 26 - y, 1, 1, on ? CREAM : '#7d5a62'); }));
      for (let i = 0; i < 6; i++) { const h = on ? 1 + Math.floor(noise(i, Math.floor(time / 110)) * 5) : 1; r(8 + i * 3, 14, 2, h, h > 4 ? RED : h > 2 ? YELLOW : GREEN); }
      if (units > 2 && on) for (let i = 0; i < 3; i++) { const t = (time / 900 + i / 3) % 1; r(153 + t * 5, 18 - t * 5, 1, 4 + t * 10, `rgb(111 227 225 / ${1 - t})`); }
    },
    arcade(r, units, time, on) {
      const w = units * UNIT - 2, screens = [CYAN, PINK, '#a993ff', YELLOW];
      const cabinets = [4, 17, 30, ...(units > 1 ? [58, 96] : [])];
      cabinets.forEach((x, n) => {
        const step = Math.floor(time / (on ? 240 : 1100));
        r(x, 9, 8, 8, '#1b1a33');
        r(x + Math.floor(noise(n, step) * 6), 10, 2, 1, CREAM);
        for (let i = 0; i < 3; i++) r(x + 1 + Math.floor(noise(n, i, step >> 2) * 6), 13 + i, 2, 1, screens[(n + i) % 4]);
      });
      for (let x = 0; x < w; x += 6) r(x, 29, Math.min(6, w - x), 1, (x / 6 + (on ? Math.floor(time / 350) : 0)) % 2 ? PINK : CYAN);
      if (units > 1) for (let i = 0; i < 6; i++) r(71 + i * 3, 11, 1, 1, blink(time, 300, i, 3) ? YELLOW : RED);
      if (units > 2) {
        for (let i = 0; i < 8; i++) r(108 + i * 4, 0, 4, 2, [PINK, CYAN, '#a993ff', YELLOW][(i + Math.floor(time / 400) * (on ? 3 : 0)) % 4]);
        const at = 146 + Math.round((Math.sin(time / 1400) + 1) * 4); r(at + 1, 17, 1, 6, METAL); r(at, 15, 3, 2, CREAM);
      }
    },
    band(r, units, time, on) {
      if (units > 2) {
        r(130, 20, 7, 6, '#c9c7d2'); for (let i = 0; i < 10; i++) r(130 + Math.floor(noise(i, 5) * 7), 20 + Math.floor(noise(i, 6) * 6), 1, 1, on && blink(time, 260, i) ? CREAM : METAL);
        if (on) for (let i = 0; i < 9; i++) { const step = Math.floor(time / 500); r(110 + Math.floor(noise(i, step, 1) * 46), 4 + Math.floor(noise(i, step, 2) * 22), 2, 2, `rgb(${['255 79 154', '79 224 220', '255 211 107'][i % 3]} / .5)`); }
      }
      if (!on) return;
      for (let i = 0; i < 2 + units; i++) { // notes float up
        const t = (time / 2600 + i * 0.37) % 1, x = 12 + i * 31 % (units * UNIT - 20) + Math.sin(time / 300 + i) * 2, y = 14 + t * 14, c = `rgb(255 224 138 / ${1 - t})`;
        r(x, y, 2, 2, c); r(x + 1, y + 2, 1, 3, c); r(x + 2, y + 4, 2, 1, c);
      }
    },
    office(r, units, time, on) {
      r(14, 14, 9, 6, on ? '#d7ecf2' : '#3f4a66');
      if (on) for (let i = 0; i < 4; i++) r(15, 18 - i, 2 + Math.floor(noise(i, Math.floor(time / 1300)) * 6), 0.99, '#5f86b8');
      if (units > 1 && Math.floor(time / 1400) % 4 === 0) r(95, 13 + Math.floor(time / 200) % 7, 1, 1, CREAM);
    },
    lab(r, units, time, on) {
      const step = Math.floor(time / 260);
      r(6, 14, 9, 6, '#14202a'); r(19, 14, 10, 8, '#14202a');
      for (let i = 0; i < 5; i++) if (on || i < 2) r(7, 18 - i, 2 + Math.floor(noise(i, on ? step >> 2 : 0) * 5), 1, '#7be08a');
      for (let i = 0; i < 7; i++) if (on || i < 3) r(20 + (i % 3), 20 - i, 2 + Math.floor(noise(i, on ? step >> 1 : 0, 2) * 5), 1, [CYAN, '#a993ff', YELLOW][i % 3]);
      for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) r(41 + x * 3, 3 + y * 4, 1, 1, blink(time, on ? 300 : 1500, x, y) ? ['#7be08a', YELLOW, CYAN][x] : '#33323f');
      if (units > 1) {
        const swing = on ? Math.sin(time / 700) : 0.6, x = 94 - Math.round(swing * 6), y = 20 + Math.round(Math.cos(time / 700) * (on ? 2 : 0));
        for (let i = 0; i <= 6; i++) r(94 + (x - 94) * i / 6, 13 + (y - 13) * i / 6, 2, 2, YELLOW);
        r(x - 2, y - 3, 1, 3, METAL); r(x + 3, y - 3, 1, 3, METAL); r(x - 2, y, 6, 1, METAL);
        for (let i = 0; i < 3; i++) { const t = (time / 1500 + i / 3) % 1; if (on) r(60 + i * 7, 17 + t * 9, 1, 1, `rgb(246 234 216 / ${1 - t})`); }
      }
      if (units > 2 && on && step % 3) { let x = 149, y = 22; for (let i = 0; i < 6; i++) { r(x, y, 1, 1, '#bff6ff'); x += Math.round(noise(i, step) * 4 - 2); y += 1; } }
    },
    cinema(r, units, time, on) {
      const wide = Math.min(units * UNIT - 12, 112), x = 5, scene = Math.floor(time / 4200) % 3, t = (time % 4200) / 4200;
      if (on) {
        const sky = ['#f29d60', '#22315d', '#8cc2dc'][scene];
        r(x, 13, wide, 15, sky);
        if (scene === 0) { r(x + wide * 0.6, 17, 8, 8, '#ffe08a'); r(x, 13, wide, 5, '#a8566f'); r(x + 4 + t * (wide - 14), 18, 6, 2, INK); r(x + 6 + t * (wide - 14), 20, 1, 4, INK); }
        if (scene === 1) { for (let i = 0; i < 12; i++) r(x + Math.floor(noise(i, 31) * (wide - 1)), 16 + Math.floor(noise(i, 32) * 11), 1, 1, CREAM); const at = x + 2 + t * (wide - 14); r(at, 20, 8, 3, '#c9c7d2'); r(at + 2, 23, 4, 2, CYAN); r(at - 2, 21, 2, 1, '#ff8a3c'); }
        if (scene === 2) { r(x, 13, wide, 3, GREEN); const at = x + wide - 8 - t * (wide - 14); r(at, 16, 6, 5, RED); r(at + 1, 21, 4, 3, '#f0c8a0'); r(at + (Math.floor(time / 160) % 2 ? 0 : 3), 15, 2, 1, INK); }
        glow(r, 0, 0, units * UNIT - 2, 12, `rgb(200 215 255 / ${0.12 + 0.05 * noise(Math.floor(time / 180))})`);
      }
    },
    art(r, units, time, on) {
      if (units > 2 && on) { const t = Math.floor(time / 900) % 16; r(131, 28 - t - 1, 16, t + 1, '#8cc2dc'); }
      if (on) r(12 + Math.floor(time / 700) % 5, 16, 2, 1, RED);
    },
    lobby(r, _units, time, on, _heat, night) {
      r(66, 28, 1, 3, DARK); r(62, 26, 9, 2, on ? LAMP : '#c4a289'); // a lamp over the sofa
      r(138, 0, 18, 24, DARK_WOOD); r(140, 0, 7, 21, night > 0.5 ? '#22315d' : '#a9cdd3'); r(148, 0, 7, 21, night > 0.5 ? '#22315d' : '#a9cdd3'); r(145, 9, 1, 4, YELLOW); r(149, 9, 1, 4, YELLOW);
    },
    attic() {},
    boiler(r, _units, time, _on, heat, _night, from) {
      if (from !== 0) return;
      for (let i = 0; i < 12; i++) { const h = 1 + Math.floor(noise(i, Math.floor(time / 140)) * (2 + heat * 6)); r(16 + i, 3, 1, h, '#ff8a3c'); r(16 + i, 3, 1, Math.ceil(h / 2), '#ffe08a'); }
      if (heat > 0.5) glow(r, 8, 0, 28, 14, 'rgb(255 138 60 / .15)');
    },
    empty(r) { r(26, 25, 1, 6, DARK); r(25, 22, 3, 3, LAMP); },
  };

  /** The rows of seats in the cinema hide the legs of whoever sits there. */
  const inFront = {
    cinema(r, units) { for (let x = 6; x < Math.min(units * UNIT - 12, 118); x += 9) { r(x, 0, 7, 6, '#b84a48'); r(x, 5, 7, 1, '#d9705a'); r(x + 7, 0, 1, 4, INK); } },
    band(r, units) { if (units > 2) r(120, 0, 27, 3, DARK_WOOD); },
  };

  return { still, moving, inFront };
}
