import test from 'node:test';
import assert from 'node:assert/strict';
import { isDone, RARE_IDS } from '../lib/rare.js';
import { change, CHOICES, cleanOutfit, needs, onlyEarned, readOutfit, SPECIAL, starter, STARTERS, surprise } from '../lib/outfit.js';
import { ACT_IDS, barsFor, cleanBest, cleanDoor, createLimit, createPing, createShared, doorFor, GAMES, hits, LONGEST, packMove, readAct, readMove, roomsFor } from '../lib/together.js';
import { HOW, MAKE, TITLES } from '../public/game/arcade.js';
import { bonesOf } from '../public/game/bones.js';
import { ACTS, faceOf, MOVE_IDS, MOVES, poseOf } from '../public/game/moves.js';

const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const A = 'a'.repeat(16), B = 'b'.repeat(16), C = 'c'.repeat(16);

test('every outfit is a short code, and anything else is not an outfit', () => {
  assert.equal(new Set(STARTERS).size, 7);
  for (const code of STARTERS) assert.equal(cleanOutfit(code), code);
  for (const bad of [null, undefined, 5, '', STARTERS[0].slice(1), `${STARTERS[0]}0`, STARTERS[0].replace(/^./, 'z'), STARTERS[0].replace(/^./, '<'), ['0'], {}]) assert.equal(cleanOutfit(bad), null);
  for (const c of CHOICES) for (let n = 0; n < (c.of ?? c.colors).length; n++) { const code = change(STARTERS[2], c.id, n); assert.equal(readOutfit(code)[c.id], (c.of ?? c.colors)[n]); }
  assert.equal(change(STARTERS[0], 'hat', 99), STARTERS[0]); // there is no such hat
  assert.equal(starter(-1), STARTERS[0]); assert.equal(starter(8), STARTERS[1]);
});

test('special clothes come off again unless you have earned them', () => {
  const done = (thing) => RARE_IDS.map((one) => (one === thing ? '9876543210'.split('').find((n) => isDone(RARE_IDS.map((o) => (o === thing ? n : '0')).join(''), thing)) : '0')).join('');
  for (const [id, things] of Object.entries(SPECIAL)) for (const [name, thing] of Object.entries(things)) {
    assert.equal(needs(id, name), thing); const n = CHOICES.find((c) => c.id === id).of.indexOf(name), code = change(STARTERS[0], id, n);
    assert.notEqual(readOutfit(onlyEarned(code, '00000'))[id], name); assert.notEqual(readOutfit(onlyEarned(code, ''))[id], name);
    const worn = RARE_IDS.filter((t) => readOutfit(onlyEarned(code, done(t)))[id] === name); assert.equal(worn.length, 1, `${name}: ${worn}`);
  }
  const random = dice(3); for (let i = 0; i < 200; i++) { const code = surprise(random); assert.equal(cleanOutfit(code), code); assert.equal(onlyEarned(code, ''), code); }
});

const here = { at: 123456.7, x: 1.23456, y: 0, z: 4.5, yaw: 3.14159, look: [0.1, -0.2], vx: 1, vz: -2, air: false, seat: -1, move: 2, moveT: 0.5, hold: -1 };
test('where somebody is survives the trip, and nonsense does not', () => {
  assert.deepEqual(readMove(packMove(here)), { ...here, at: 123457, x: 1.235, yaw: 3.14 });
  assert.ok(packMove({ ...here, x: -10.12345, z: -10.12345, yaw: -99.999, moveT: 99999.99 }).length < 120);
  const good = JSON.parse(packMove(here)); for (let i = 0; i < good.length; i++) for (const bad of ['1', null, 1e9, -1e9, {}, [1]]) { const m = [...good]; m[i] = bad; const read = readMove(JSON.stringify(m)); if (read) for (const [key, v] of Object.entries(read)) assert.ok(key === 'at' || typeof v === 'boolean' || [v].flat().every((n) => Number.isFinite(n) && Math.abs(n) <= 1e5), `${key} ${v}`); if (typeof bad !== 'number') assert.equal(read, null); }
  for (const bad of ['', '{}', '[]', 'x', null, 5, '['.repeat(500), JSON.stringify([...good, 1]), ' '.repeat(LONGEST) + packMove(here)]) assert.equal(readMove(bad), null);
});

test('only things that can happen in the house are read, with nothing extra in them', () => {
  const fine = [{ k: 'hi', fit: STARTERS[1], best: [1, 2, 3] }, { k: 'set', key: 'tv', v: 3, n: 4, by: A }, { k: 'set', key: 'pillow2', v: B, n: 1, by: B }, { k: 'set', key: 'pillow0', v: [1, 1, 1, 0, 0, 0], n: 1, by: B }, ...ACT_IDS.map((a) => ({ k: 'act', a })), { k: 'slap', d: [0, 1] }, { k: 'corn', p: [1, 1, 1], v: [1, 2, 3], s: 5 }, { k: 'knock', room: 6 }, { k: 'sound', s: 'bell' }, { k: 'best', g: 1, n: 10 }, { k: 'ping', t: 5 }, { k: 'pong', t: 5 }];
  for (const m of fine) { assert.deepEqual(readAct(JSON.stringify({ ...m, extra: '<b>' })), m); assert.ok(JSON.stringify(m).length < LONGEST); }
  for (const bad of [{ k: 'hi', fit: 'no' }, { k: 'set', key: 'tv', v: 4, n: 1, by: A }, { k: 'set', key: 'door7', v: 1, n: 1, by: A }, { k: 'set', key: '__proto__', v: 1, n: 1, by: A }, { k: 'set', key: 'pillow4', v: A, n: 1, by: A }, { k: 'set', key: 'pillow0', v: [999, 0, 0, 0, 0, 0], n: 1, by: A }, { k: 'set', key: 'lamp', v: 1, n: 0, by: A }, { k: 'set', key: 'lamp', v: 1, n: 1, by: 'me' }, { k: 'act', a: 'fly' }, { k: 'slap', d: [9, 9] }, { k: 'slap', d: 'x' }, { k: 'corn', p: [1, 1, 99], v: [1, 1, 1], s: 1 }, { k: 'knock', room: -1 }, { k: 'sound', s: '../x' }, { k: 'best', g: 3, n: 1 }, { k: 'best', g: 0, n: 1e12 }, { k: 'ping', t: 'x' }, { k: 'constructor' }, { k: 'toString' }, { k: ['act'], a: 'slap' }, [], null, 'hi', 7]) assert.equal(readAct(JSON.stringify(bad)), null, JSON.stringify(bad));
  assert.equal(readAct('not json'), null); assert.equal(readAct(undefined), null);
});

test('all PCs agree about the lamps, whatever arrives first', () => {
  const random = dice(11);
  for (let round = 0; round < 60; round++) {
    const pcs = [A, B, C].map(createShared), said = []; for (let i = 0; i < 12; i++) { const who = Math.floor(random() * 3), key = ['lamp', 'tv', 'door1'][Math.floor(random() * 3)]; said.push([who, pcs[who].set(key, i)]); if (random() < 0.4) for (const [from, m] of said) pcs.forEach((pc, to) => { if (to !== from && random() < 0.5) pc.hear(m); }); }
    for (const pc of pcs) for (const [, m] of [...said].sort(() => random() - 0.5)) pc.hear(m);
    for (const key of ['lamp', 'tv', 'door1']) assert.equal(new Set(pcs.map((pc) => pc.get(key, 'none'))).size, 1, key);
    const late = createShared('d'.repeat(16)); for (const m of pcs[0].all()) late.hear(JSON.parse(JSON.stringify(m))); assert.equal(late.get('tv', 'none'), pcs[1].get('tv', 'none')); // somebody who comes in later
  }
});

test('a slap needs somebody in front of you, and not too far away', () => {
  const me = { x: 0, y: 0, z: 0 }, ahead = [0, 1];
  assert.equal(hits(me, ahead, { x: 0, y: 0, z: 1.2 }), true); assert.equal(hits(me, ahead, { x: 0, y: 0, z: 2.6 }), false); assert.equal(hits(me, ahead, { x: 0, y: 0, z: -1.2 }), false); assert.equal(hits(me, ahead, { x: 0, y: 1.6, z: 1 }), false);
});

test('doors do what their owner wants, and everybody has the same room on every PC', () => {
  assert.equal(cleanDoor(undefined), 0);
  assert.deepEqual([0, 1, 2].map((rule) => doorFor({ rule, owner: false, inside: false })), ['knock', 'open', 'closed']);
  for (const rule of [0, 1, 2]) { assert.equal(doorFor({ rule, owner: true, inside: false }), 'open'); assert.equal(doorFor({ rule, owner: false, inside: true }), 'open'); } // nobody is ever locked in
  assert.deepEqual([...roomsFor([C, A, B])], [...roomsFor([B, C, A])]);
  const many = Array.from({ length: 12 }, (_, i) => i.toString(16).padStart(16, '0')); assert.equal(roomsFor(many).size, 7);
});

test('the time to a friend is the usual one, not the worst one, and nobody can flood you', () => {
  const ping = createPing(); assert.equal(ping.ms, null); for (const ms of [40, 41, 900, 42, 39]) ping.add(ms); assert.ok(ping.ms >= 39 && ping.ms <= 42);
  assert.deepEqual([null, 20, 100, 150, 300, 900].map(barsFor), [0, 5, 4, 3, 2, 1]);
  const many = createLimit(60); let through = 0; for (let i = 0; i < 500; i++) if (many(1000 + i)) through++; assert.equal(through, 60); assert.equal(many(5000), true);
  assert.deepEqual(cleanBest([5, -1, 'x']), [5, 0, 0]); assert.deepEqual(cleanBest(null), [0, 0, 0]);
});

test('the arcade games start, count and end, whatever keys you press', () => {
  assert.deepEqual(Object.keys(MAKE), GAMES); for (const id of GAMES) assert.ok(TITLES[id] && HOW[id]);
  const random = dice(9), KEYS = ['jump', 'up', 'down', 'left', 'right'], paper = new Proxy({}, { get: (_o, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  for (const id of GAMES) for (let round = 0; round < 12; round++) { const g = MAKE[id](random); let before = 0, over = false; for (let i = 0; i < 9000 && !over; i++) { if (random() < 0.12) g.press(KEYS[Math.floor(random() * 5)]); g.hold?.(Math.floor(random() * 3) - 1); g.step(1 / 60); assert.ok(Number.isInteger(g.score) && g.score >= before, id); before = g.score; over = g.over; } g.draw(paper); if (id === 'tower') assert.ok(over); else if (id === 'snake') for (let i = 0; i < 400_000 && !g.over; i++) { if (i % 11 === 0) g.press(g.score > 5 ? ['up', 'left', 'down', 'right'][(i / 11) % 4] : KEYS[1 + Math.floor(random() * 4)]); g.step(1 / 60); } else for (let i = 0; i < 60_000 && !g.over; i++) { g.hold(-1); if (i % 60 === 0) g.press('jump'); g.step(1 / 60); } assert.ok(g.over, id); }
});

test('no movement ever breaks a bone', () => {
  const base = { t: 1.3, look: [0.3, -0.2], fast: 0, way: [0, 1], phase: 0.3, air: false, fall: 0, seat: null, move: null, moveT: 0, act: null, actT: 0, hold: false, tall: 1 }, all = [base, { ...base, fast: 4.4 }, { ...base, fast: 2, way: [1, 0] }, { ...base, fast: 2, way: [0, -1] }, { ...base, air: true, fall: -3 }, { ...base, hold: true }];
  for (const seat of ['sofa', 'lounge', 'bench', 'desk', 'bean', 'arcade', 'floor']) for (const tall of [0.8, 1, 1.15]) all.push({ ...base, seat, tall });
  for (const move of MOVE_IDS) for (const moveT of [0, 0.2, 0.9, 7]) if (!MOVES[move].time || moveT < MOVES[move].time) all.push({ ...base, move, moveT }); for (const [act, { time }] of Object.entries(ACTS)) for (const k of [0, 0.3, 0.6, 0.99]) all.push({ ...base, act, actT: time * k });
  for (const q of all) for (const wide of [0.92, 1.05]) { const { bones, joints } = bonesOf(poseOf(q), wide, new Float32Array(14 * 12)), what = JSON.stringify(q); assert.ok([...bones].every(Number.isFinite), what); for (const a of joints.arms) assert.ok(Math.abs(Math.hypot(...a.el.map((v, i) => v - a.sh[i])) - 0.275) < 0.02, what); for (const l of joints.legs) assert.ok(Math.abs(Math.hypot(...l.kn.map((v, i) => v - l.hip[i])) - 0.43) < 0.02, what); assert.equal(typeof faceOf({ ...q, seed: 0.2 }), 'string'); }
});

test('people wave, slap and throw with their right hand', () => {
  const q = { t: 1, look: [0, 0], fast: 0, way: [0, 1], phase: 0, air: false, fall: 0, seat: null, move: null, moveT: 0, hold: false, tall: 1, act: null, actT: 0 }, hands = (more) => poseOf({ ...q, ...more }).hands.map((h) => h.p), rest = hands({});
  // They look along z, so their right side is where x is below zero
  for (const more of [{ act: 'use', actT: 0.2 }, { act: 'knock', actT: 0.3 }, { hold: true }, { move: 'wave', moveT: 0.6 }]) { const now = hands(more), far = [0, 1].map((i) => Math.hypot(...now[i].map((v, k) => v - rest[i][k]))); assert.ok(far[0] > 0.15 && far[0] > far[1] * 2, JSON.stringify([more, far])); assert.ok(rest[0][0] < 0); }
});
