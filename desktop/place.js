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
