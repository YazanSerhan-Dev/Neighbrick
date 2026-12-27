// Works out where the building stands. A spot is the point on the ground right below it.
// The street reaches further to one side when there are neighbours, so sizes have a left and a right part.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const SIZES = { min: 0.5, normal: 2, max: 4, step: 0.25 };

/** Rounds to the nearest step and stays within the limits. Anything odd becomes the normal size. */
export function cleanSize(size) {
  if (typeof size !== 'number' || !Number.isFinite(size)) return SIZES.normal;
  return clamp(Math.round(size / SIZES.step) * SIZES.step, SIZES.min, SIZES.max);
}

/** The building's window in screen units. */
export function windowSize(drawing, size) {
  const left = Math.round(drawing.left * size), right = Math.round(drawing.right * size);
  return { left, right, height: Math.round(drawing.height * size) };
}

export function defaultSpot(area, size) {
  return { x: area.x + area.width - size.right - 16, bottom: area.y + area.height };
}

/** Keeps the whole width and the foot of the street on the screen. */
export function boundsFor(spot, size, area) {
  const x = clamp(spot.x, area.x + size.left, Math.max(area.x + size.left, area.x + area.width - size.right));
  const bottom = clamp(spot.bottom, area.y + Math.min(size.height, area.height), area.y + area.height);
  return { x: x - size.left, y: bottom - size.height, width: size.left + size.right, height: size.height };
}

export function sameScreen(a, b) {
  return Boolean(a && b) && ['x', 'y', 'width', 'height'].every((key) => Math.abs(a[key] - b[key]) <= 2);
}

export const ROOM = { min: 420, normal: 960 };

/** Where the room's window goes. `shape` is how high it is for its width. Without a `spot` it starts in the corner. */
export function roomBounds(spot, shape, area) {
  const width = Math.round(clamp(spot?.width ?? ROOM.normal, ROOM.min, Math.max(ROOM.min, Math.min(area.width, area.height / shape)))), height = Math.round(width * shape);
  // The foot stays where it is when the house gets higher
  const x = spot ? spot.x : area.x + area.width - width - 24, y = (spot ? spot.bottom : area.y + area.height - 24) - height;
  return { x: Math.round(clamp(x, area.x, Math.max(area.x, area.x + area.width - width))), y: Math.round(clamp(y, area.y, Math.max(area.y, area.y + area.height - height))), width, height };
}
