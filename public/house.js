// The house, cut open: a corner for everyone at the top, and the living room below. All sizes are in
// steps of a house that is 1200 wide, whatever the size of the window.

export const HOUSE = 1200;
const WALL = 14, BETWEEN = 10;

/** Where every corner and the living room are, for so many people. Some corners stay free for friends. */
export function houseFor(people, { corner, home }) {
  const across = people <= 3 ? 3 : 4, rows = people <= 4 ? 1 : 2;
  const inner = HOUSE - WALL * 2, w = (inner - BETWEEN * (across - 1)) / across, h = w * corner.h / corner.w;
  const corners = Array.from({ length: across * rows }, (_, i) => ({ x: WALL + (i % across) * (w + BETWEEN), y: WALL + Math.floor(i / across) * (h + BETWEEN), w, h, k: w / corner.w }));
  const top = WALL + rows * (h + BETWEEN), high = inner * home.h / home.w;
  return { corners, home: { x: WALL, y: top, w: inner, h: high, k: inner / home.w }, height: Math.round(top + high + WALL) };
}
