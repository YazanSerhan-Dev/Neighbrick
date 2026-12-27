import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanRare, createRare, isDone, lastLook, RARE, RARE_IDS } from '../lib/rare.js';
import { NO_FINDS } from '../lib/trips.js';
import { drawRare, lightRare } from '../public/trophies.js';
import { describePlace, describeShelf, howFar, RARE_NAMES, RARE_STEPS, rareNews } from '../public/words.js';

const room = JSON.parse(readFileSync(new URL('../public/room/room.json', import.meta.url), 'utf8'));
/** Width and height of a small WebP picture. */
function sizeOf(name) {
  const file = readFileSync(new URL(`../public/room/${name}.webp`, import.meta.url)), at = file.indexOf('VP8 ');
  assert.equal(file.toString('latin1', 0, 4), 'RIFF');
  return [file.readUInt16LE(at + 14) & 0x3fff, file.readUInt16LE(at + 16) & 0x3fff];
}

test('there is a picture of every rare thing in every state', () => {
  const rows = Math.max(...RARE_IDS.map(lastLook));
  for (const [shelf, inside] of [[room.home.shelf, room.home], [room.corner.shelf, room.corner]]) {
    assert.equal(shelf.edges.length, RARE_IDS.length + 1);
    assert.ok(shelf.edges.every((e, i) => i === 0 || e > shelf.edges[i - 1] + 20));
    assert.ok(shelf.edges[0] >= 0 && shelf.edges.at(-1) <= shelf.w && shelf.x + shelf.w <= inside.w && shelf.y >= 0 && shelf.y + shelf.h <= inside.h);
  }
  assert.deepEqual(sizeOf('rare-home'), [room.home.shelf.w, room.home.shelf.h]);
  for (let wall = 0; wall < 7; wall++) for (const dark of ['', 'dark-']) assert.deepEqual(sizeOf(`rare-${dark}${wall}`), [room.corner.shelf.w, room.corner.shelf.h * rows]);
  const [w, h] = sizeOf('rare');
  assert.ok(w % RARE_IDS.length === 0 && h % rows === 0);
});

test('there are words for every thing, every step and every state', () => {
  for (const thing of RARE_IDS) {
    assert.ok(RARE_NAMES[thing]);
    assert.equal(RARE_STEPS[thing].length, RARE[thing].steps.length);
    for (let look = 1; look <= lastLook(thing); look++) {
      assert.match(rareNews({ kind: 'rare', thing, look }), /^[A-Z].{10,70}$/);
      assert.doesNotMatch(describeShelf(RARE_IDS.map((one) => (one === thing ? look : 0)).join('')), /undefined/);
    }
    assert.match(rareNews({ kind: 'theirs', name: '', thing }), /^A neighbour/);
  }
  assert.equal(describeShelf('00000'), '');
  assert.equal(describeShelf('04100'), 'On the shelf: a golden arcade machine and the parts of a star machine');
  assert.equal(describeShelf('30030'), 'On the shelf: a lighthouse and a dragon');
  assert.equal(describePlace('bell', []), 'Twin bell: nobody here has it yet');
  assert.equal(describePlace('dragon', ['you', 'Leo', 'Mia']), 'Dragon: you, Leo and Mia');
  assert.equal(rareNews({ kind: 'ring', name: 'Leo' }), 'The twin bell rings: Leo is here');
});

test('how far you are is never rounded up to finished', () => {
  assert.equal(howFar('gaming', 99.99, 100, false), '99.9 of 100 hours');
  assert.equal(howFar('gaming', 12, 100, true), '12 of 100 hours. That’s all that counts for today');
  assert.equal(howFar('days', 29, 30, false), '29 of 30 days');
  assert.equal(howFar('find', 2, 3, false), '2 of 3');
});

test('at the building stand only finished things, and what shines moves only if it may', () => {
  const pen = () => { const dots = []; return { dots, dot: (...all) => dots.push(all) }; }, roof = { half: 14, top: 100 };
  for (const side of ['corner', 'left', 'right']) {
    const none = pen(), all = pen();
    drawRare(none, { rare: '23221', side }, roof);
    assert.equal(none.dots.length, 0);
    drawRare(all, { rare: '34332', side }, roof);
    assert.ok(all.dots.length > 250 && all.dots.every(([a, b, z, w, h, color]) => [a, b, z].every(Number.isFinite) && w === 1 && h === 1 && /^#[0-9a-f]{6}$/.test(color)));
    // Everything in front of the door stands on the pavement, not on the road
    assert.ok(all.dots.filter(([, , z]) => z < 20).every(([a, b]) => Math.max(a, b) < 34));
  }
  const at = (time, still) => { const p = pen(); lightRare(p, { rare: '34332', side: 'corner' }, roof, { time, dark: true, still }); return JSON.stringify(p.dots); };
  assert.notEqual(at(0, false), at(2500, false));
  assert.equal(at(0, true), at(2500, true));
});

test('the details window gets every step with how much it needs', () => {
  const rare = createRare(null);
  rare.step({ mood: 'calm', here: true, finds: NO_FINDS });
  const { code, things } = rare.view();
  assert.equal(cleanRare(code), code);
  for (const thing of RARE_IDS) {
    assert.equal(isDone(code, thing), false);
    assert.ok(things[thing].steps.every(({ have, most }) => have === 0 && most > 0));
  }
});
