import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanParts, COLORS, createLife, exampleHours, FIRST_FLOORS, grown, MAX_FLOORS, untilNextFloor, withoutHidden } from '../lib/life.js';
import { openLife } from '../desktop/life-file.js';
import { LOOKS } from '../public/building.js';
import { COLOR_NAMES, growthNews, visitLine, visitNews } from '../public/words.js';

const HOUR = 3_600_000;
const none = { here: 0, calm: 0, busy: 0, gaming: 0, late: 0 };
/** Readings every two seconds, like the real app. */
function live(life, hours, reading, hour = 12, start = 0) {
  for (let t = 0; t <= hours * HOUR; t += 2000) life.add(reading, start + t, hour);
  return start + hours * HOUR;
}

test('it grows with time spent at the PC: one floor in the first hour, the top after about a year', () => {
  assert.equal(grown(none).floors, FIRST_FLOORS);
  assert.equal(grown({ ...none, here: 0.99 }).floors, FIRST_FLOORS);
  assert.equal(grown({ ...none, here: 1 }).floors, FIRST_FLOORS + 1);
  const month = grown({ ...none, here: 90 }).floors;
  assert.ok(month >= 12 && month <= 15, `${month} floors after a month`);
  assert.ok(grown({ ...none, here: 990 }).floors < MAX_FLOORS);
  assert.equal(grown({ ...none, here: 1000 }).floors, MAX_FLOORS);
  assert.equal(grown({ ...none, here: 50_000 }).floors, MAX_FLOORS);
});

test('the time until the next floor is right, and ends at the top', () => {
  for (const here of [0, 1, 5, 40, 300, 999]) {
    const wait = untilNextFloor({ ...none, here }), now = grown({ ...none, here }).floors;
    assert.ok(wait > 0);
    assert.equal(grown({ ...none, here: here + wait }).floors, now + 1);
    assert.equal(grown({ ...none, here: here + wait * 0.99 }).floors, now);
  }
  assert.equal(untilNextFloor({ ...none, here: 1000 }), null);
});

test('parts grow from what the PC is used for', () => {
  assert.deepEqual(grown({ ...none, gaming: 3, late: 2.9, busy: 30, calm: 119 }).parts, { arcade: 1, cafe: 0, workshop: 2, garden: 1 });
  assert.deepEqual(grown(exampleHours(52)).parts, { arcade: 2, cafe: 2, workshop: 2, garden: 2 });
});

test('hours are counted by mood, hour and whether someone is there', () => {
  const life = createLife();
  let t = live(life, 1, { mood: 'calm', here: true });
  t = live(life, 1, { mood: 'gaming', here: true }, 2, t);
  t = live(life, 1, { mood: 'busy', here: false }, 3, t);
  live(life, 1, { mood: 'asleep', here: false }, 3, t);
  const rounded = Object.fromEntries(Object.entries(life.hours).map(([k, v]) => [k, Math.round(v * 100) / 100]));
  assert.deepEqual(rounded, { here: 2, calm: 1, busy: 1, gaming: 1, late: 1 });
});

test('a sleeping PC and a changed clock add nothing', () => {
  const life = createLife();
  life.add({ mood: 'calm', here: true }, 0, 12);
  life.add({ mood: 'calm', here: true }, 9 * HOUR, 12);
  life.add({ mood: 'calm', here: true }, 2 * HOUR, 12);
  assert.equal(life.hours.here, 0);
});

test('nonsense in a saved life or in parts counts as nothing', () => {
  assert.deepEqual(createLife({ hours: { here: 'x', calm: -5, busy: Infinity, gaming: null, late: 2 }, since: '<b>' }).hours, { ...none, late: 2 });
  assert.deepEqual(cleanParts({ arcade: 3, cafe: 1.5, workshop: '2', garden: 2, other: 1 }), { arcade: 0, cafe: 0, workshop: 0, garden: 2 });
  assert.deepEqual(cleanParts(null), { arcade: 0, cafe: 0, workshop: 0, garden: 0 });
  assert.deepEqual(withoutHidden({ arcade: 2, garden: 1 }, ['arcade']), { arcade: 0, cafe: 0, workshop: 0, garden: 1 });
});

test('it is remembered between starts, and a broken file is kept aside', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'life-')), file = join(folder, 'life.json');
  t.after(() => rmSync(folder, { recursive: true }));
  const first = openLife(file);
  live(first, 2, { mood: 'calm', here: true });
  first.keep();
  const second = openLife(file);
  assert.equal(second.hours.here, first.hours.here);
  assert.equal(second.since, first.since);
  assert.deepEqual(readdirSync(folder), ['life.json']);

  t.mock.method(console, 'error', () => {});
  writeFileSync(file, '{"hours": {"here": 12');
  const third = openLife(file);
  assert.equal(third.hours.here, 0);
  live(third, 0.1, { mood: 'calm', here: true });
  third.keep();
  const kept = readdirSync(folder).find((name) => name.includes('unreadable'));
  assert.equal(readFileSync(join(folder, kept), 'utf8'), '{"hours": {"here": 12');
});

test('every colour can be drawn and has a name', () => {
  assert.deepEqual([LOOKS.length, new Set(COLOR_NAMES).size], [COLORS, COLORS]);
});

test('news and visits are put into words', () => {
  const before = grown(none);
  assert.deepEqual(growthNews(before, before), []);
  assert.deepEqual(growthNews(before, grown({ ...none, here: 3, gaming: 3 })), ['An arcade opened', 'A new floor! Now 6']);
  assert.equal(visitNews({ what: 'knock', name: 'Ada', late: true }), 'Ada knocked while you were out');
  assert.equal(visitNews({ what: 'cake', name: '', late: false }), 'A neighbour left you a cake');
  assert.equal(visitLine({ from: null, to: 'x', what: 'knock' }, () => 'Bo'), 'You knocked on Bo’s door');
  assert.equal(visitLine({ from: 'x', to: null, what: 'flowers' }, () => 'Bo'), 'Bo left you flowers');
});
