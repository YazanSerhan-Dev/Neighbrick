import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLine, cleanSay, KEEP_LINES_MS, LONGEST_LINE, MOST_LINES, restoreLines, together } from '../lib/chat.js';
import { createSecret, joinStreet, keysFor, seal, unseal } from '../lib/street.js';
import { joined, readingTime, spread, stack } from '../public/bubbles.js';
import { noteFor } from '../public/talk.js';
import { chatNews } from '../public/words.js';
import { startFakeRelay } from './fake-relay.js';

const FAST = { tick: 10, settle: 30, between: 30, heartbeat: 100_000, refill: 5, retry: 50, limited: 100, reconnect: 5, pace: 20 };
const ME = { mood: 'calm', floors: 5 };

async function until(check, what) {
  for (let i = 0; i < 300; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 10)); }
  assert.fail(`waited too long for: ${what}`);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function onStreet(t) {
  const relay = await startFakeRelay(), secret = createSecret(), everyone = [];
  t.after(async () => { await Promise.all(everyone.map((p) => p.close())); relay.stop(); });
  const join = (name, more) => { const p = joinStreet({ secret, relay: relay.url, times: FAST, ...more }); everyone.push(p); if (name) p.show({ ...ME, name }); return p; };
  return { relay, secret, join, says: () => relay.log.map(({ body }) => unseal(keysFor(secret), body)).filter((m) => m.say) };
}
const texts = (p) => p.lines().map((l) => l.text);

test('a line keeps every language and emoji, but nothing that could turn the text around', () => {
  assert.equal(cleanLine('  hello \n\t there  '), 'hello there');
  for (const fine of ['مرحبا يا صديقي', 'かわいい', 'ça va? 👨‍👩‍👧 🏴󠁧󠁢󠁥󠁮󠁧󠁿', '<b>hi</b> & "you"', 'می‌خواهم']) assert.equal(cleanLine(fine), fine.normalize('NFC'));
  assert.equal(cleanLine('a\u202Eb\u2066c\u200Bd\u0000e\uFEFF\u061Cf'), 'abcdef');
  assert.equal(cleanLine('\uD83D'), '');
  assert.equal([...cleanLine('😀'.repeat(1000))].length, LONGEST_LINE);
  for (const nothing of ['', '   ', '\u200B', null, 5, {}, ['hi']]) assert.equal(cleanLine(nothing), '');
});

test('junk from outside is thrown away', () => {
  for (const junk of [null, 'hi', {}, [], [['a', 'b']], [[1]], [[0, 'hi']], [[1.5, 'hi']], [[1, '  ']], [null]]) assert.equal(cleanSay(junk), null);
  assert.deepEqual(cleanSay([[1, ' hi '], 'junk', [2, 5]]), [[1, 'hi']]);
  assert.equal(cleanSay(Array.from({ length: 50 }, (_, i) => [i + 1, 'hi'])).length, 10);
  assert.deepEqual(restoreLines('junk'), []);
  assert.deepEqual(restoreLines([null, {}, { from: 'a', n: 1, at: Date.now() - KEEP_LINES_MS - 1, text: 'old' }, { from: 'a', n: 2, at: Date.now(), text: '' }]), []);
  assert.equal(restoreLines(Array.from({ length: MOST_LINES + 50 }, (_, n) => ({ from: 'a', n, at: Date.now(), text: 'hi' }))).length, MOST_LINES);
});

test('even the longest lines stay small enough for the relay to pass on as a message', () => {
  const keys = keysFor(createSecret());
  for (const letter of ['a', '"', 'ق', '界', '😀', '\\']) {
    const lines = Array.from({ length: 12 }, (_, i) => ({ n: Date.now() + i, text: letter.repeat(LONGEST_LINE) })), batch = together(lines);
    assert.ok(batch.length >= 1 && batch.length <= 10);
    const sealed = seal(keys, { v: 1, id: 'a'.repeat(16), at: Date.now(), say: batch.map(({ n, text }) => [n, text]) });
    assert.ok(sealed.length <= 4096, `${letter}: ${sealed.length}`);
  }
  // Short ones can't be told apart from any other message
  assert.equal(seal(keys, { say: [[1, 'hi']] }).length, seal(keys, { mood: 'calm' }).length);
});

test('what you say reaches everyone, once and in order, and nobody can read it on the way', async (t) => {
  const { relay, secret, join, says } = await onStreet(t), heard = [];
  const a = join('Ada'), b = join('Bo', { onChat: (lines) => heard.push(...lines) }), c = join('Cy');
  await until(() => [a, b, c].every((p) => p.neighbours().length === 2), 'everyone to meet');
  assert.equal(a.say('  hello  '), true);
  assert.deepEqual(a.lines().map(({ from, text, waiting }) => [from, text, waiting]), [[null, 'hello', true]]);
  for (const text of ['one', 'two', 'three']) a.say(text);
  await until(() => texts(b).length === 4 && texts(c).length === 4, 'all lines');
  assert.deepEqual(texts(b), ['hello', 'one', 'two', 'three']);
  assert.deepEqual(heard.map(({ name, text, late }) => [name, text, late]), ['hello', 'one', 'two', 'three'].map((text) => ['Ada', text, false]));
  assert.ok(b.lines().every((l) => l.from === a.me && l.name === 'Ada' && l.unread && !l.waiting));
  await until(() => a.lines().every((l) => !l.waiting), 'everything to be sent');
  assert.equal(says().length, 2, 'what was typed quickly travels together');
  for (const { body } of relay.log) assert.doesNotMatch(body, /hello|Ada/);
  // The same message once more, for example after the connection was lost
  for (const { topic, body } of [...relay.log]) relay.replay(topic, body);
  relay.dropLines();
  await wait(100);
  assert.equal(texts(b).length, 4);
  assert.equal(keysFor(secret).topic, relay.log[0].topic);
  b.read();
  assert.ok(b.lines().every((l) => !l.unread));
  assert.equal(a.say('   '), false);
});

test('without a connection your words wait, and also survive a restart', async (t) => {
  const { relay, join } = await onStreet(t);
  const a = join('Ada'), b = join('Bo');
  await until(() => a.neighbours().length === 1 && b.neighbours().length === 1, 'both to meet');
  relay.refuse = 500;
  assert.equal(a.say('are you there?'), true);
  await wait(80);
  assert.deepEqual(a.lines().map((l) => l.waiting), [true]);
  const saved = JSON.parse(JSON.stringify(a.save()));
  await a.close();
  relay.refuse = 0;
  const again = join('Ada', { saved });
  assert.equal(again.me, a.me);
  await until(() => texts(b).length === 1, 'the line after the restart');
  await until(() => !again.lines()[0].waiting, 'it to be sent');
  assert.deepEqual(texts(b), ['are you there?']);
});

test('what was said while you were out is there when you come back', async (t) => {
  const { join } = await onStreet(t);
  const a = join('Ada'), b = join('Bo');
  await until(() => b.neighbours().length === 1 && a.neighbours().length === 1, 'both to meet');
  const saved = JSON.parse(JSON.stringify(b.save()));
  await b.close();
  a.say('see you tomorrow');
  await until(() => !a.lines()[0].waiting, 'it to be sent');
  const back = join('Bo', { saved });
  await until(() => back.lines().length === 1, 'the line');
  assert.deepEqual(back.lines().map(({ text, unread }) => [text, unread]), [['see you tomorrow', true]]);
});

test('the chat leaves enough messages for everything else, and says when it starts again', async (t) => {
  const { relay, join, says } = await onStreet(t);
  relay.left = 14; relay.resets = 60;
  const a = join('Ada'), b = join('Bo');
  await until(() => a.neighbours().length === 1 && b.neighbours().length === 1, 'both to meet');
  assert.ok(a.linesLeft.count <= 5, `${a.linesLeft.count} left`);
  let said = 0;
  while (said < 20 && a.say(`line ${said}`)) { said++; await until(() => !a.lines().at(-1).waiting, 'it to be sent'); }
  assert.ok(said >= 1 && said <= 5, `${said} sent`);
  assert.equal(says().length, said);
  assert.equal(a.linesLeft.count, 0);
  assert.ok(a.linesLeft.until > Date.now() && a.linesLeft.until <= Date.now() + 60_000);
  assert.ok(relay.left >= 7, 'some are left for moods and knocks');
  assert.equal(await a.visit(b.me, 'knock'), 'sent');
});

test('only people of the street can speak, and older versions are told apart', async (t) => {
  const { relay, secret, join } = await onStreet(t), keys = keysFor(secret), at = Date.now();
  const a = join('Ada');
  await until(() => a.status === 'online' && relay.log.length === 1, 'the start');
  const put = (message) => relay.replay(keys.topic, seal(keys, { v: 1, ...message }));
  put({ id: 'b'.repeat(16), at, say: [[1, 'I am a stranger']] });
  put({ id: 'c'.repeat(16), at, name: 'Old', mood: 'calm', floors: 3 });
  put({ id: a.me, at: at + 5, say: [[1, 'I am you']] });
  await until(() => a.neighbours().length === 1, 'the friend with the older version');
  assert.equal(a.neighbours()[0].talks, false);
  put({ id: 'c'.repeat(16), at: at + 1, say: [[7, 'hi'], [7.5, 'no']] });
  await until(() => a.lines().length === 1, 'the line');
  assert.deepEqual(a.lines().map(({ from, name, text }) => [from, name, text]), [['c'.repeat(16), 'Old', 'hi']]);
  put({ id: 'c'.repeat(16), at: at + 2, gone: true });
  await until(() => a.neighbours().length === 0, 'them to leave');
  assert.equal(a.lines()[0].name, 'Old', 'what they said stays readable');
});

test('bubbles stay in the picture, next to who speaks, and never cover each other', () => {
  const crosses = (a, b) => a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 500; i++) {
    const list = Array.from({ length: 1 + Math.floor(random() * 4) }, (_, id) => ({ id, x: 40 + random() * 1100, y: 600 + random() * 60, w: 50 + random() * 250, h: 30 + random() * 70, from: 0, to: 1200, at: id }));
    const at = spread(list), all = list.map((b) => ({ ...b, ...at.get(b.id) }));
    for (const b of all) {
      assert.ok(b.left >= 0 && b.left + b.w <= 1200);
      if (b.tail !== null) assert.ok(Math.abs(b.left + b.tail - b.x) < 1, 'the tail points at the head');
    }
    for (const a of all) for (const b of all) if (a !== b) assert.ok(!crosses(a, b), JSON.stringify(all));
  }
  // The two on the sofa both keep their tail
  const sofa = spread([{ id: 'a', x: 704, y: 560, w: 260, h: 60, from: 0, to: 1200, at: 1 }, { id: 'b', x: 839, y: 565, w: 260, h: 60, from: 0, to: 1200, at: 2 }]);
  assert.ok([...sofa.values()].every((b) => b.tail !== null));
  // In a corner it stays in the corner
  const corner = spread([{ id: 'a', x: 145, y: 90, w: 270, h: 60, from: 14, to: 300, at: 1 }]).get('a');
  assert.ok(corner.left >= 14 && corner.left + 270 <= 300);
});

test('long lines stay longer, and short ones that follow each other share a bubble', () => {
  assert.ok(readingTime('hi') < readingTime('hi'.repeat(50)) && readingTime('x'.repeat(5000)) <= 16_000);
  assert.equal(joined(undefined, 'hi'), 'hi');
  assert.equal(joined('hi', 'there'), 'hi\nthere');
  assert.equal(joined('a\nb\nc', 'd'), 'd');
  assert.equal(joined('x'.repeat(100), 'and more than fits'), 'and more than fits');
});

test('the notes and signs say what matters', () => {
  const now = Date.now(), plain = { left: null, cannot: [], lines: [] }, line = { waiting: true, at: now - 20_000 };
  assert.deepEqual(noteFor(plain), { now: false, text: '' });
  assert.match(noteFor({ ...plain, left: { count: 0, until: now + 60_000 } }).text, /^That was the last message/);
  assert.equal(noteFor({ ...plain, left: { count: 0, until: now - 1 } }).text, '');
  assert.match(noteFor({ ...plain, left: { count: 1, until: now + 60_000 } }).text, /^1 more message until/);
  assert.equal(noteFor({ ...plain, left: { count: 80, until: now + 60_000 } }).text, '');
  assert.match(noteFor({ ...plain, lines: [line] }).text, /keeps trying/);
  assert.deepEqual(noteFor({ ...plain, lines: [{ ...line, at: now }] }).text, '');
  assert.match(noteFor({ ...plain, cannot: ['Leo', 'Mia', 'Sam'] }).text, /^Leo, Mia and Sam can’t/);
  assert.equal(chatNews({ name: 'Leo', text: 'hi', late: false }), 'Leo: hi');
  assert.equal(chatNews({ name: '', text: 'hi', late: true }), 'A neighbour wrote in the room while you were out');
  assert.ok([...chatNews({ name: 'Leo', text: '😀'.repeat(300), late: false })].length <= 95);
});

test('names make room for each other', () => {
  const name = (id, x, y, lift = 0) => ({ id, x, y, w: 40, h: 20, lift });
  assert.deepEqual([...stack([name('a', 100, 300), name('b', 200, 300)]).values()], [0, 0]);
  // Whoever is in front stays, however many there are
  const three = stack([name('back', 110, 290), name('front', 100, 300), name('middle', 105, 295)]);
  assert.deepEqual(['front', 'middle', 'back'].map((id) => three.get(id)), [0, 18, 36]);
  // Seven people anywhere: nobody's name is covered, and nobody's goes down
  let seed = 7; const random = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let round = 0; round < 500; round++) {
    const all = Array.from({ length: 7 }, (_, i) => name(i, random(260), 200 + random(120), random(30))), lifts = stack(all);
    for (const a of all) {
      assert.ok(lifts.get(a.id) >= 0);
      for (const b of all) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 40 || Math.abs(a.y - lifts.get(a.id) - b.y + lifts.get(b.id)) >= 20, 'two names cover each other');
    }
  }
  // Two who both bob up and down don't take turns
  let lift = { a: 0, b: 0 }; const up = new Set();
  for (let i = 0; i < 100; i++) {
    const at = stack([name('a', 100, 300 + 6 * Math.sin(i / 3), lift.a), name('b', 110, 300 - 6 * Math.sin(i / 3), lift.b)]); lift = { a: at.get('a'), b: at.get('b') };
    if (i > 5) up.add(lift.a > lift.b ? 'a' : 'b');
  }
  assert.equal(up.size, 1);
});
