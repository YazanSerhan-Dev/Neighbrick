import test from 'node:test';
import assert from 'node:assert/strict';
import * as house from '../lib/house.js';
import { fromRoad } from '../lib/block.js';
import { BODY, doorSpot, fly, lookFar, seatsOf, solidsOf, walk, whereIs } from '../lib/walk.js';
import * as home from '../studio/home.mjs';
import * as corner from '../studio/corner.mjs';

const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} and ${b}`);
/** A small random number maker, so a test that fails does so every time. */
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('the plan of the game and the studio put the furniture in the same places', () => {
  const same = (plan, X, what) => { close(plan.x, X.t[0], `${what} x`); close(plan.z, X.t[2], `${what} z`); close(Math.sin(plan.yaw), X.R[2][0], `${what} yaw`); close(Math.cos(plan.yaw), X.R[2][2], `${what} yaw`); };
  close(house.BIG_WINDOW.x1 - house.BIG_WINDOW.x0, home.WIN.w, 'window'); close((house.BIG_WINDOW.x0 + house.BIG_WINDOW.x1) / 2, home.WIN.x, 'window'); assert.deepEqual([house.BIG_WINDOW.y0, house.BIG_WINDOW.y1], [home.WIN.y0, home.WIN.y1]);
  same(house.SOFA, home.SOFA, 'sofa'); same(house.TV, home.TV, 'television'); same(house.ARMCHAIR, home.CHAIR, 'armchair'); same(house.DESK, corner.CDESK, 'desk');
  assert.deepEqual([house.HOME.w, house.HOME.h, house.ROOM.w, house.ROOM.h], [home.W, home.HI, corner.CW, corner.CH]);
  assert.ok(house.HOME.d > home.D && house.ROOM.d > corner.CD); // the game has the part behind the camera too
});

test('no two rooms are in the same place, and every door leads from the street into its room', () => {
  for (let i = 0; i < house.MOST_ROOMS; i++) {
    const at = house.roomSpot(i), middle = house.fromPart(at, 0, house.ROOM.d / 2), door = doorSpot(i), way = [Math.sin(door.yaw), Math.cos(door.yaw)];
    assert.equal(whereIs(middle.x, middle.z), i);
    assert.equal(whereIs(door.x + way[0] * 0.6, door.z + way[1] * 0.6), i);
    assert.equal(whereIs(door.x - way[0] * 0.6, door.z - way[1] * 0.6), 'street');
    for (let k = 0; k < i; k++) { const other = house.roomSpot(k); assert.ok(Math.abs(at.x - other.x) >= house.ROOM.w + house.WALL - 1e-9 || Math.abs(middle.z - house.fromPart(other, 0, house.ROOM.d / 2).z) >= house.ROOM.d, `${i} and ${k}`); }
  }
  assert.equal(whereIs(0, 3), 'home');
});

test('a closed door stops you, an open one does not', () => {
  for (const shut of [true, false]) for (let i = 0; i < house.MOST_ROOMS; i++) {
    const solids = solidsOf(() => !shut), door = doorSpot(i), way = [Math.sin(door.yaw), Math.cos(door.yaw)], me = { x: door.x - way[0] * 0.9, y: 0, z: door.z - way[1] * 0.9, vx: 0, vy: 0, vz: 0, ground: true, dizzy: 0 };
    for (let n = 0; n < 70; n++) walk(me, { x: way[0], z: way[1] }, 1 / 60, solids);
    assert.equal(whereIs(me.x, me.z), shut ? 'street' : i, `door ${i}`);
  }
});

test('whatever keys you press, you stay on the street, and never inside of a wall', () => {
  const random = dice(77), solids = solidsOf(() => true), me = { x: -0.6, y: 0, z: 5.2, vx: 0, vy: 0, vz: 0, ground: true, dizzy: 0 }; let want = {}, seen = new Set();
  for (let n = 0; n < 20_000; n++) {
    if (n % 25 === 0) { const a = random() * Math.PI * 2; want = { x: Math.sin(a), z: Math.cos(a), run: random() < 0.5, jump: random() < 0.3 }; }
    walk(me, want, random() < 0.05 ? 0.1 : 1 / 60, solids); seen.add(whereIs(me.x, me.z));
    assert.ok([me.x, me.y, me.z, me.vx, me.vy, me.vz].every(Number.isFinite) && me.y > -0.13 && me.y < 3.2, `step ${n}`);
    assert.ok(whereIs(me.x, me.z) !== 'street' || fromRoad(me.x, me.z) < 7.4, `step ${n} at ${me.x} ${me.z}`);
  }
  assert.ok(seen.has('home') && seen.has('street'), [...seen].join());
});

test('you can stand up from every seat', () => {
  const solids = solidsOf(() => true), seats = seatsOf();
  assert.equal(new Set(seats.map((s) => s.id)).size, seats.length);
  assert.ok(seats.length < 64); // the number of a seat has to fit into what friends are told
  for (const s of seats) {
    const side = s.side ?? 0, me = { x: s.x + Math.sin(s.yaw) * s.out * (side ? 0 : 1) + Math.cos(s.yaw) * s.out * side, y: 0, z: s.z + Math.cos(s.yaw) * s.out * (side ? 0 : 1) - Math.sin(s.yaw) * s.out * side, vx: 0, vy: 0, vz: 0, ground: true, dizzy: 0 }, from = { ...me };
    for (let n = 0; n < 30; n++) walk(me, {}, 1 / 60, solids);
    assert.ok(Math.hypot(me.x - from.x, me.z - from.z) < 0.5 && me.y < 0.05, `${s.id} pushed you ${Math.hypot(me.x - from.x, me.z - from.z).toFixed(2)} m, up to ${me.y.toFixed(2)}`);
    assert.equal(whereIs(me.x, me.z), s.room ?? 'home', s.id);
  }
});

test('a wall is in the way of eyes and pillows', () => {
  const shut = solidsOf(() => false), me = [house.FRONT_DOOR.x, 1.6, 2.2];
  assert.ok(lookFar(shut, me, [0, 0, -1], 9) < 2.3); assert.ok(lookFar(solidsOf(() => true), me, [0, 0, -1], 9) > 5, 'through the open door');
  assert.ok(lookFar(shut, [-9, 1.6, -4], [1, 0, 0], 9) > 5);
  const random = dice(5); for (let n = 0; n < 60; n++) { // thrown as hard as anybody can, in every direction
    const a = random() * Math.PI * 2, q = { p: [-0.6, 1.5, 4.2], v: [Math.sin(a) * 12, 2, Math.cos(a) * 12], still: false }; for (let i = 0; i < 700 && !q.still; i++) fly(q, 1 / 90, shut, { size: 0.1 });
    assert.ok(q.p[1] >= 0 && whereIs(q.p[0], q.p[2]) === 'home', q.p.join(' '));
  }
  assert.ok(BODY > 0.15);
});
