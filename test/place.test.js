import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsFor, cleanSize, defaultSpot, ROOM, roomBounds, sameScreen, windowSize } from '../desktop/place.js';
import { sizeFor } from '../public/building.js';

const main = { x: 0, y: 0, width: 2560, height: 1392 };
const size = { left: 188, right: 188, height: 500 };

test('starts in the bottom right corner, standing on the taskbar', () => {
  const b = boundsFor(defaultSpot(main, size), size, main);
  assert.equal(b.y + b.height, 1392);
  assert.equal(b.x + b.width, 2560 - 16);
});

test('growing taller keeps the foot in the same place', () => {
  const spot = { x: 800, bottom: 1000 };
  const before = boundsFor(spot, size, main);
  const after = boundsFor(spot, { ...size, height: 700 }, main);
  assert.equal(before.x, after.x);
  assert.equal(before.y + before.height, after.y + after.height);
});

test('cannot get lost outside a screen, also left of the main one', () => {
  const left = { x: -1440, y: -557, width: 1440, height: 2560 };
  const b = boundsFor({ x: -9000, bottom: 9000 }, size, left);
  assert.deepEqual([b.x, b.y + b.height], [-1440, 2003]);
});

test('a building taller than the screen still stands on the ground', () => {
  const b = boundsFor({ x: 300, bottom: 600 }, { left: 188, right: 188, height: 900 }, { x: 0, y: 0, width: 800, height: 600 });
  assert.equal(b.y + b.height, 600);
});

test('sizes move in steps, stay within limits and survive a broken settings file', () => {
  assert.equal(cleanSize(2.3), 2.25);
  assert.equal(cleanSize(0), 0.5);
  assert.equal(cleanSize(99), 4);
  for (const broken of [undefined, null, NaN, 'big', {}]) assert.equal(cleanSize(broken), 2);
  assert.deepEqual(windowSize({ left: 94, right: 94, height: 200 }, 1.5), { left: 141, right: 141, height: 300 });
});

test('resizing keeps the foot in the same place', () => {
  const spot = { x: 900, bottom: 1100 };
  for (const size of [0.5, 1.25, 4]) {
    const b = boundsFor(spot, windowSize({ left: 94, right: 94, height: 200 }, size), main);
    assert.equal(b.y + b.height, 1100);
    assert.ok(Math.abs(b.x + b.width / 2 - 900) <= 1);
  }
});

test('only a full-screen app on the same screen counts', () => {
  const a = { x: 0, y: 0, width: 2560, height: 1440 };
  assert.equal(sameScreen(a, { ...a }), true);
  assert.equal(sameScreen(a, { x: 2560, y: 232, width: 600, height: 1024 }), false);
  assert.equal(sameScreen(null, a), false);
});

test('your building stays put when neighbours arrive', () => {
  const spot = { x: 1200, bottom: 1000 };
  const alone = sizeFor(9), street = sizeFor(9, [{ floors: 20 }, { floors: 5 }, { floors: 5 }]);
  const a = boundsFor(spot, windowSize(alone, 2), main), b = boundsFor(spot, windowSize(street, 2), main);
  assert.equal(a.x + alone.left * 2, b.x + street.left * 2);
  assert.equal(a.y + a.height, b.y + b.height);
  assert.ok(street.left > street.right && street.height > alone.height);
});

test('at the edge of a screen the whole street still fits', () => {
  const size = windowSize(sizeFor(9, [{ floors: 5 }, { floors: 5 }]), 2);
  const b = boundsFor(defaultSpot(main, size), size, main);
  assert.ok(b.x >= 0 && b.x + b.width <= 2560);
});

test('the room stays on the screen, whatever its shape and wherever it was', () => {
  const small = { x: -1366, y: 200, width: 1366, height: 728 }, tall = { x: -1440, y: -557, width: 1440, height: 2512 };
  for (const area of [main, small, tall]) for (const shape of [0.75, 0.82, 0.96]) for (const spot of [null, { x: -9000, bottom: 9000, width: 5000 }, { x: 0, bottom: 0, width: 10 }, { x: area.x + 50, bottom: area.y + 700, width: 600 }]) {
    const b = roomBounds(spot, shape, area);
    assert.ok(b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width && b.y + b.height <= area.y + area.height + 1, JSON.stringify([area, shape, spot, b]));
    assert.ok(b.width >= ROOM.min && Math.abs(b.height - b.width * shape) <= 1);
  }
  // More people make the house higher. Its foot stays where it was
  const spot = { x: 300, bottom: 1300, width: 900 }, low = roomBounds(spot, 0.8, main), high = roomBounds(spot, 0.95, main);
  assert.equal(low.y + low.height, high.y + high.height);
  assert.equal(low.x, high.x);
});
