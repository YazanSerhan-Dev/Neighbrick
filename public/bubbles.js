// Speech bubbles. This file only thinks about time and place, the bubbles themselves are in room.js.

const TAIL = 16, GAP = 6, EDGE = 6, NEXT = 3;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/**
 * Names of people who stand close to each other. The one in front keeps its place, the others go up.
 * `x` is the middle of a name, `y` its lower edge and `lift` how far up it already is, so that two
 * people who both move don't change places all the time. Gives back how far up each one goes.
 */
export function stack(names) {
  const placed = [], lifts = new Map();
  for (const n of [...names].sort((a, b) => b.y - b.lift - (a.y - a.lift))) {
    let { y } = n;
    for (const p of [...placed].sort((p, q) => q.y - p.y)) if (Math.abs(p.x - n.x) < (p.w + n.w) / 2 + NEXT && y - n.h < p.y + NEXT && p.y - p.h < y + NEXT) y = p.y - p.h - NEXT;
    placed.push({ ...n, y }); lifts.set(n.id, n.y - y);
  }
  return lifts;
}

/** How long a bubble stays: long enough to notice it and read it. */
export const readingTime = (text) => Math.min(16_000, 5000 + [...text].length * 70);

/** What somebody said last, together with what they said just before if that is short. */
export const joined = (before, text) => (before && [...before, ...text].length <= 110 && before.split('\n').length < 3 ? `${before}\n${text}` : text);

/**
 * Finds a place for every bubble, so that they don't cover each other. Each has the point `x`, `y` it
 * comes from, its size `w`, `h`, the space `from`..`to` it has to stay in and when it was said, `at`.
 * Gives back `left`, `top` and `tail`: where the point is, counted from the left, or null without one.
 */
export function spread(bubbles) {
  const list = bubbles.map((b) => {
    const least = b.from + EDGE, most = Math.max(least, b.to - EDGE - b.w);
    const low = clamp(b.x - b.w + TAIL, least, most), high = clamp(b.x - TAIL, least, most);
    return { ...b, low, high, left: clamp(b.x - b.w / 2, low, high), top: Math.max(EDGE, b.y - b.h) };
  }).sort((a, b) => a.x - b.x);
  // Less than a hundredth of a step is only rounding
  const over = (a, b) => (a.top + 0.01 < b.top + b.h + GAP && b.top + 0.01 < a.top + a.h + GAP ? Math.min(a.left + a.w, b.left + b.w) + GAP - Math.max(a.left, b.left) : 0);
  // First they move to the side, as far as they still belong to who said it
  for (let pass = 0; pass < 6; pass++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (over(a, b) <= 0) continue;
    const far = a.left + a.w + GAP - b.left;
    a.left = Math.max(a.low, a.left - far / 2);
    b.left = Math.min(b.high, Math.max(b.left, a.left + a.w + GAP));
    a.left = Math.min(a.left, Math.max(a.low, b.left - GAP - a.w));
  }
  // If that isn't enough, what was said earlier goes up
  const placed = [];
  for (const b of [...list].sort((p, q) => q.at - p.at)) {
    let moved = false;
    // From the lowest to the highest, so one look at each is enough
    for (const p of [...placed].sort((p, q) => q.top - p.top)) if (over(p, b) > 0.01) { b.top = p.top - GAP - b.h; moved = true; }
    b.tail = moved ? null : clamp(b.x - b.left, TAIL, Math.max(TAIL, b.w - TAIL));
    placed.push(b);
  }
  return new Map(placed.map(({ id, left, top, tail }) => [id, { left, top, tail }]));
}
