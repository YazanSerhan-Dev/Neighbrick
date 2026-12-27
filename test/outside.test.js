import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCHES, BLOCKS, LAMPS_AT, POSTS, RAMPS, TREES, fromRoad, frontOf, groundAt, isRoad, tiersOf } from '../lib/block.js';
import { MOST_ROOMS } from '../lib/house.js';
import { KINDS, MOST_CODE, RIDES, asSolid, bumps, codeOf, drive, forRides, readCode, seatAt, stepOff } from '../lib/ride.js';
import { floorAt, solidsOf, walk, whereIs } from '../lib/walk.js';
import { LOOKS, mixColor, rgb, skyAt } from '../public/colors.js';
import { buildingShape, cityShape, cottageShape, freeShape } from '../public/game/houses.js';
import { skyNow } from '../public/game/outside.js';
import { createTraffic } from '../public/game/traffic.js';

const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const everywhere = solidsOf(() => true), roads = forRides(everywhere), DT = 1 / 60;
const start = (x, z, yaw) => ({ x, z, yaw, y: groundAt(x, z), speed: 0, vy: 0, steer: 0, pitch: 0, ground: true });

test('nothing stands in the middle of the road, and every front door is on the pavement', () => {
  for (const p of [...TREES, ...LAMPS_AT, ...BENCHES, ...POSTS, ...RAMPS, ...BLOCKS]) assert.equal(isRoad(p.x, p.z), false, `${p.x} ${p.z}`);
  for (let i = 0; i < MOST_ROOMS; i++) { const f = frontOf(i); assert.ok(Math.abs(fromRoad(f.x, f.z)) < 7.5 && whereIs(f.x + Math.sin(f.yaw) * 0.5, f.z + Math.cos(f.yaw) * 0.5) === 'street', `door ${i}`); }
  for (const r of RIDES) assert.ok(!everywhere.some((t) => !t.ramp && t.high > 0.2 && t.low < 0.5 && Math.hypot(t.x - r.x, t.z - r.z) < 0.4), `ride at ${r.x} ${r.z}`);
});

test('you can walk all the way around the block', () => {
  const solids = solidsOf(() => false), me = { x: 0, y: 0, z: -2, vx: 0, vy: 0, vz: 0, ground: true, dizzy: 0 }, corners = [[37, -2.5], [46, -12], [46, -31], [36, -40.6], [-36, -40.6], [-46, -31], [-46, -12], [-36, -2.2], [0, -2]];
  for (const [x, z] of corners) { let n = 0, stuck = 0; for (; n < 1500 && Math.hypot(x - me.x, z - me.z) > 1; n++) { const a = Math.atan2(x - me.x, z - me.z) + (stuck > 0 ? 1.2 : 0), before = [me.x, me.z]; walk(me, { x: Math.sin(a), z: Math.cos(a), run: true }, DT, solids); stuck = Math.hypot(me.x - before[0], me.z - before[1]) < 0.02 ? 25 : stuck - 1; } assert.ok(n < 1500, `on the way to ${x} ${z}, at ${me.x.toFixed(1)} ${me.z.toFixed(1)}`); }
});

test('cars, bikes and skateboards drive, steer and stop', () => {
  for (const [kind, k] of Object.entries(KINDS)) {
    const q = start(-20, -7.5, Math.PI / 2); for (let n = 0; n < 240; n++) drive(q, kind, { go: 1, turn: 0 }, DT, roads); assert.ok(q.speed > k.top * 0.6 && q.speed <= k.top + 0.5, `${kind} ${q.speed}`); assert.ok(Math.abs(q.z + 7.5) < 0.1, kind);
    const yaw = q.yaw; for (let n = 0; n < 25; n++) drive(q, kind, { go: 0, turn: 1 }, DT, roads); assert.ok(q.yaw < yaw - 0.05, `${kind} turns right`);
    let n = 0; for (; n < 300 && Math.abs(q.speed) > 0.05; n++) drive(q, kind, { go: 0, turn: 0, brake: true }, DT, roads); assert.ok(n < 170, `${kind} stops`);
  }
});

test('a car never gets into a house, off the street or under the ground', () => {
  for (const kind of Object.keys(KINDS)) { const random = dice(kind.length * 31), q = start(0, -7.5, 1); let want = {}, hits = 0; for (let n = 0; n < 9000; n++) { if (n % 30 === 0) want = { go: random() < 0.8 ? 1 : -1, turn: random() * 2 - 1, brake: random() < 0.1, hop: random() < 0.2 }; const crash = drive(q, kind, want, random() < 0.05 ? 0.1 : DT, roads); if (crash > 1) hits++; assert.ok([q.x, q.y, q.z, q.yaw, q.speed, q.pitch].every(Number.isFinite) && q.y > -0.5 && q.y < 5, `${kind} ${n}`); assert.ok(whereIs(q.x, q.z) === 'street' && fromRoad(q.x, q.z) < 7.6, `${kind} ${n} at ${q.x} ${q.z}`); } assert.ok(hits > 3, kind); }
});

test('a skateboard goes up a ramp, and flies when it is fast', () => {
  const q = start(-23, -18.6, -Math.PI / 2); let top = 0, flew = false; q.speed = 6; for (let n = 0; n < 200; n++) { drive(q, 'board', { go: 1, turn: 0 }, DT, roads); top = Math.max(top, q.y); flew ||= q.ground === false; } assert.ok(top > 0.55 && flew, `${top} ${flew}`); assert.ok(floorAt(everywhere, q.x, q.z, q.y) <= q.y + 1e-6);
});

test('every seat has its own number, and you can get off everywhere', () => {
  const codes = new Set([codeOf('board')]); RIDES.forEach((r, i) => KINDS[r.kind].seats.forEach((s, k) => { const c = codeOf(i, k); codes.add(c); assert.ok(c <= MOST_CODE); const back = readCode(c); assert.deepEqual([back.ride, back.seat, back.kind], [i, k, s.kind]); })); assert.equal(codes.size, 1 + RIDES.reduce((n, r) => n + KINDS[r.kind].seats.length, 0)); assert.equal(readCode(codeOf('board')).ride, 'board');
  for (const bad of [-1, 1.5, MOST_CODE + 1, NaN, 'x', null, undefined, codeOf(2, 3)]) assert.equal(readCode(bad), null, String(bad));
  const random = dice(4); for (let n = 0; n < 300; n++) { const kind = random() < 0.5 ? 'car' : 'bike', q = start((random() - 0.5) * 70, -7.5 + (random() - 0.5) * 6, random() * 6.28), seat = KINDS[kind].seats[Math.floor(random() * KINDS[kind].seats.length)], at = stepOff(q, kind, seat, everywhere, () => true); assert.ok(Math.hypot(at.x - q.x, at.z - q.z) < 3 && Number.isFinite(seatAt(q, seat).x)); const me = { ...at, y: Math.max(0, groundAt(at.x, at.z)), vx: 0, vy: 0, vz: 0, ground: true, dizzy: 0 }; for (let i = 0; i < 20; i++) walk(me, {}, DT, [...everywhere, asSolid(kind, q)]); assert.ok(Math.hypot(me.x - at.x, me.z - at.z) < 1.2, `pushed ${Math.hypot(me.x - at.x, me.z - at.z)}`); }
});

test('a car only knocks somebody over when it drives into them', () => {
  const q = { x: 0, y: 0, z: 0, yaw: 0, speed: 8 }; assert.ok(bumps(q, 'car', { x: 0.2, y: 0, z: 1.8 })[1] > 0.5); assert.equal(bumps(q, 'car', { x: 0.2, y: 0, z: 4 }), null); assert.equal(bumps({ ...q, speed: 1 }, 'car', { x: 0.2, y: 0, z: 1.8 }), null); assert.equal(bumps(q, 'car', { x: 0.2, y: 0, z: -1.9 }), null, 'behind it'); assert.ok(bumps({ ...q, speed: -4 }, 'car', { x: 0, y: 0, z: -1.9 })[1] < 0); assert.equal(bumps(q, 'car', { x: 0, y: 1.5, z: 1 }), null, 'high above it');
});

test('a car stays where its driver left it, also when they just disappear', () => {
  const A = 'a'.repeat(16), B = 'b'.repeat(16), all = new Map(), told = [], friend = { who: { id: B }, pos: null }, my = { x: 0, y: 0, z: -2, vx: 0, vy: 0, vz: 0, yaw: 0, ground: true }, others = new Map([[B, friend]]);
  const t = createTraffic({ my, others, sounds: { play() {} }, myId: A, solids: everywhere, isPlaying: (o) => !!o.pos, get: (key) => all.get(key), set: (key, v) => { all.set(key, v); told.push([key, v]); t.hear(Number(key.at(-1)), v); }, hurt() {}, toast() {} }), car = t.rides[0], say = (v) => { all.set('ride0', v); t.hear(0, v); };
  const seat = KINDS.car.seats[0], go = (x) => { friend.pos = { ...{ x, y: -0.12, z: -7.5, yaw: Math.PI / 2, vx: 8, vz: 0, ride: codeOf(0, 0) } }; const at = seatAt({ x, y: 0, z: -7.5, yaw: Math.PI / 2 }, seat); friend.pos.x = at.x; friend.pos.z = at.z; t.follow(friend, DT, true); t.step(DT); };
  say(B); for (let x = 6; x < 14; x += 8 * DT) go(x); assert.ok(Math.abs(car.x - 14) < 0.3 && Math.abs(car.z + 7.5) < 0.01 && car.by === B);
  assert.equal(t.offers()[0].text, 'Get in'); t.getOn(0); assert.deepEqual([t.on.ride, t.on.seat], [0, 1]); assert.equal(readCode(t.code()).seat, 1); t.getOff(); assert.equal(told.length, 0, 'somebody who only rode along does not park it');
  say([15, -5, 1.5]); go(14.2); assert.deepEqual([car.x, car.z, car.by], [15, -5, null], 'messages from before it was parked are too late');
  say(B); for (let x = 15; x < 20; x += 8 * DT) go(x); friend.pos = null; for (let n = 0; n < 5 / DT; n++) t.step(DT); assert.equal(car.by, B, 'maybe they come back'); for (let n = 0; n < 2 / DT; n++) t.step(DT); assert.equal(car.by, null); assert.equal(told.length, 1); assert.ok(Math.abs(told[0][1][0] - 20) < 0.3);
  t.getOn(0); assert.equal(all.get('ride0'), A); say(B); assert.notEqual(t.on?.seat, 0, 'only one of two can drive');
});

const sound = (s, what) => { const f = new Float32Array(s.corners); assert.equal(s.corners.byteLength, s.n * 32, what); assert.ok(s.order.length > 0 && s.order.length % 3 === 0 && s.order.every((i) => i < s.n), what); for (let i = 0; i < s.n; i++) for (let k = 0; k < 3; k++) assert.ok(f[i * 8 + k] >= s.lo[k] - 1e-3 && f[i * 8 + k] <= s.hi[k] + 1e-3, what); };
test('buildings grow with their floors, whatever is in them', () => {
  let last = 0; for (const floors of [3, 7, 16, 40]) { const s = buildingShape(0, { color: 2, floors, parts: { arcade: 1, cafe: 2, workshop: 2, garden: 2 } }); sound(s, `${floors} floors`); assert.ok(s.hi[1] > last); last = s.hi[1]; const tiers = tiersOf(floors); assert.equal(tiers.reduce((n, t) => n + t.count, 0), floors); assert.ok(tiers.every((t, i) => !i || t.half < tiers[i - 1].half)); }
  LOOKS.forEach((_, color) => sound(buildingShape(color, { color, floors: 5, parts: {} }), `colour ${color}`)); sound(buildingShape(3, { color: null, floors: 5, parts: {} }), 'no colour');
  for (let i = 0; i < MOST_ROOMS; i++) sound(freeShape(i), `free ${i}`); sound(cityShape(), 'city'); const c = cottageShape({ x0: -1.4, x1: 1.3, y0: 0.92, y1: 2.42 }); sound(c, 'cottage'); assert.ok(c.smoke.length > 0);
});

test('the sun goes up in the morning and down in the evening', () => {
  for (let h = 0; h < 24; h += 0.25) { const s = skyNow(h), all = JSON.stringify(s); assert.ok(!all.includes('null') && s.night >= 0 && s.night <= 1, `${h}: ${all}`); }
  const noon = skyNow(12.5), night = skyNow(1), sum = (c) => c[0] + c[1] + c[2]; assert.ok(noon.night < 0.01 && night.night > 0.95); assert.ok(sum(noon.all) > sum(night.all) * 5); assert.ok(noon.to[1] > 0.4);
  let before = skyNow(0); for (let h = 0.02; h < 24.01; h += 0.02) { const s = skyNow(h % 24); assert.ok(Math.abs(s.night - before.night) < 0.08 && s.all.every((v, k) => Math.abs(v - before.all[k]) < 0.05) && s.c.every((v, k) => Math.abs(v - before.c[k]) < 0.3), `a jump at ${h}`); before = s; }
  for (const h of [0, 6, 12, 18, 23.9]) assert.ok(skyAt(h)); assert.deepEqual(rgb('#ff8000'), [255, 128, 0]); assert.deepEqual(mixColor([0, 0, 0], [10, 20, 30], 0.5), [5, 10, 15]);
});
