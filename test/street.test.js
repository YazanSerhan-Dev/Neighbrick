import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, cleanRelay, createSecret, fromInvite, joinStreet, keysFor, MAX_NEIGHBOURS, seal, toInvite, unseal } from '../lib/street.js';
import { STARTERS } from '../lib/outfit.js';
import { startFakeRelay } from './fake-relay.js';

const FAST = { tick: 10, settle: 30, between: 30, heartbeat: 100_000, refill: 5, retry: 50, limited: 100, reconnect: 5 };

async function until(check, what) {
  for (let i = 0; i < 300; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 10)); }
  assert.fail(`waited too long for: ${what}`);
}

async function onStreet(t, times = FAST) {
  const relay = await startFakeRelay();
  const secret = createSecret();
  const everyone = [];
  t.after(async () => { await Promise.all(everyone.map((p) => p.close())); relay.stop(); });
  const join = (more) => { const p = joinStreet({ secret, relay: relay.url, times, ...more }); everyone.push(p); return p; };
  return { relay, secret, join };
}

test('an invite survives being typed by hand, and mistakes are caught', () => {
  for (let i = 0; i < 200; i++) {
    const secret = createSecret(), invite = toInvite(secret);
    assert.deepEqual(fromInvite(invite), secret);
    assert.deepEqual(fromInvite(` ${invite.toLowerCase().replaceAll('0', 'o').replaceAll('1', 'l').replaceAll('-', ' ')}\n`), secret);
  }
  const invite = toInvite(createSecret());
  const wrong = invite.slice(0, 3) + (invite[3] === 'A' ? 'B' : 'A') + invite.slice(4);
  for (const bad of [wrong, invite.slice(1), '', 'hello', null, `${invite}A`, 'Z'.repeat(29)]) assert.equal(fromInvite(bad), null);
});

test('messages can only be read with the invite, and changed ones are refused', () => {
  const keys = keysFor(createSecret());
  const sealed = seal(keys, { mood: 'gaming', name: 'Sam' });
  assert.deepEqual(unseal(keys, sealed), { mood: 'gaming', name: 'Sam' });
  assert.equal(unseal(keysFor(createSecret()), sealed), null);
  const bytes = Buffer.from(sealed, 'base64');
  bytes[20] ^= 1;
  assert.equal(unseal(keys, bytes.toString('base64')), null);
  for (const junk of ['', 'hello', 'AAAA']) assert.equal(unseal(keys, junk), null);
  assert.equal(sealed.length, seal(keys, { mood: 'calm', name: '' }).length);
});

test('two friends see each other, and only mood, floors, parts, colour, name, open rooms, finds, rare things and what the room needs are sent', async (t) => {
  const { relay, secret, join } = await onStreet(t);
  const a = join(), b = join();
  a.show({ mood: 'busy', floors: 11, name: 'Ada', cpu: 77, app: 'secret.exe', hours: { gaming: 40 }, parts: { arcade: 2, app: 'secret' }, color: 4, rooms: { library: 2, app: 'secret' }, room: 'library', music: true, finds: '300000', rare: '04020', trips: { trip: { to: 'sea' } }, person: 2, doing: 'lab', desk: { screens: [[0, 0, 20, 11], [20, 2, 5, 8]], laptop: false, tower: true, name: 'secret' }, shows: '62', away: 1, hang: true, stay: 'yes', voice: true, fit: STARTERS[3], door: 2, play: true, best: [9, 9, 9] });
  b.show({ mood: 'calm', floors: 6, name: '', hang: 'yes', voice: true });
  await until(() => a.neighbours().length === 1 && b.neighbours().length === 1, 'both to meet');
  const [ada] = b.neighbours();
  assert.deepEqual({ ...ada, id: 0 }, { id: 0, name: 'Ada', mood: 'busy', floors: 11, parts: { arcade: 2, cafe: 0, workshop: 0, garden: 0 }, color: 4, rooms: { library: 2, radio: 0, arcade: 0, band: 0, office: 0, lab: 0, cinema: 0, art: 0 }, finds: '300000', rare: '04020', person: 2, doing: 'lab', desk: { screens: [[0, 0, 20, 11], [20, 2, 5, 8]], laptop: false, tower: true }, shows: '62', away: false, hang: true, stay: false, voice: true, fit: STARTERS[3], door: 2, play: true, old: false, talks: true });
  assert.equal(ada.id, a.me);
  assert.equal(a.neighbours()[0].color, null);
  assert.deepEqual([a.neighbours()[0].hang, a.neighbours()[0].voice], [false, false]); // nobody can be heard from the desk
  // Somebody who doesn't share their desk, or has an older version
  assert.deepEqual([a.neighbours()[0].person, a.neighbours()[0].doing, a.neighbours()[0].desk, a.neighbours()[0].shows], [null, null, null, '']);
  assert.deepEqual([a.neighbours()[0].fit, a.neighbours()[0].door, a.neighbours()[0].play], [null, 0, false]);
  for (const { topic, body } of relay.log) {
    const message = unseal(keysFor(secret), body);
    assert.deepEqual(Object.keys(message).sort(), ['at', 'away', 'color', 'desk', 'doing', 'door', 'finds', 'fit', 'floors', 'hang', 'id', 'mood', 'name', 'parts', 'person', 'play', 'rare', 'rooms', 'shows', 'stay', 'talks', 'v', 'voice']);
    assert.deepEqual(Object.keys(message.parts).sort(), ['arcade', 'cafe', 'garden', 'workshop']);
    assert.deepEqual(Object.keys(message.rooms).sort(), ['arcade', 'art', 'band', 'cinema', 'lab', 'library', 'office', 'radio']);
    assert.doesNotMatch(topic + body, /busy|Ada|secret/);
    assert.doesNotMatch(JSON.stringify(message), /secret|music/);
  }
  // Nobody has rare things without saying so, or things that don't exist
  assert.equal(a.neighbours()[0].rare, '00000');
  a.show({ mood: 'gaming', floors: 11, name: 'Ada', rare: '99999' });
  await until(() => b.neighbours()[0].mood === 'gaming', 'the new mood');
  assert.equal(b.neighbours()[0].rare, '00000');
});

test('someone who arrives later sees who is already there', async (t) => {
  const { join } = await onStreet(t);
  const a = join();
  a.show({ mood: 'calm', floors: 9, name: 'Ada' });
  await until(() => a.save().lastAt > 0, 'the first message');
  const late = join();
  await until(() => late.neighbours()[0]?.name === 'Ada', 'the late arrival to see Ada');
});

test('closing goes dark, leaving disappears, and old messages change nothing', async (t) => {
  const { relay, secret, join } = await onStreet(t);
  const a = join(), b = join(), c = join();
  a.show({ mood: 'busy', floors: 5, name: 'Ada' });
  b.show({ mood: 'busy', floors: 5, name: 'Bo' });
  c.show({ mood: 'busy', floors: 5, name: 'Cy' });
  await until(() => c.neighbours().length === 2, 'everyone to meet');
  await a.close();
  await b.leave();
  await until(() => c.neighbours().length === 1 && c.neighbours()[0].mood === 'off', 'Ada dark and Bo gone');
  for (const { body } of [...relay.log]) relay.replay(keysFor(secret).topic, body);
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(c.neighbours().map((n) => [n.name, n.mood]), [['Ada', 'off']]);
});

test('silence means the PC is off', async (t) => {
  const { join } = await onStreet(t, { ...FAST, silent: 150 });
  const a = join(), b = join();
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  await until(() => b.neighbours()[0]?.mood === 'calm', 'Ada');
  await until(() => b.neighbours()[0]?.mood === 'off', 'Ada to go dark');
});

test('it finds its way back after the connection drops', async (t) => {
  const { relay, join } = await onStreet(t);
  const a = join(), b = join();
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  await until(() => b.neighbours().length === 1, 'Ada');
  relay.dropLines();
  a.show({ mood: 'busy', floors: 5, name: 'Ada' });
  await until(() => b.neighbours()[0].mood === 'busy' && b.status === 'online', 'news after the drop');
});

test('a street has room for a few friends, not a crowd', async (t) => {
  const { join } = await onStreet(t);
  const host = join();
  for (let i = 0; i < MAX_NEIGHBOURS + 2; i++) join().show({ mood: 'calm', floors: 5, name: `N${i}` });
  await until(() => host.full, 'the street to be full');
  assert.equal(host.neighbours().length, MAX_NEIGHBOURS);
});

test('nonsense from someone who has the invite is ignored', async (t) => {
  const { relay, secret, join } = await onStreet(t);
  const a = join();
  await until(() => a.status === 'online', 'connection');
  const keys = keysFor(secret), ok = { v: 1, id: 'ab'.repeat(8), at: Date.now(), name: 'x', mood: 'calm', floors: 5 };
  for (const bad of [null, 5, [], { ...ok, floors: 9999 }, { ...ok, floors: 'x' }, { ...ok, mood: '<b>' }, { ...ok, id: '__proto__' }, { ...ok, at: 'now' }, { ...ok, v: 2 }]) relay.replay(keys.topic, seal(keys, bad));
  relay.replay(keys.topic, 'not encrypted at all');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(a.neighbours().length, 0);
  relay.replay(keys.topic, seal(keys, { ...ok, name: '\u202Eevil\u0000 name that is far too long to fit' }));
  await until(() => a.neighbours().length === 1, 'the valid one');
  assert.equal(a.neighbours()[0].name, 'evil name that is fa');
});

test('a fast-changing PC cannot use up the daily messages', async (t) => {
  const { relay, join } = await onStreet(t, { ...FAST, settle: 0, between: 0, refill: 1_000_000 });
  const a = join();
  for (let i = 0; i < 40; i++) { a.show({ mood: i % 2 ? 'busy' : 'calm', floors: 5, name: '' }); await new Promise((r) => setTimeout(r, 15)); }
  assert.ok(relay.log.length <= 15, `${relay.log.length} messages`);
});

test('it waits when the relay says there were too many messages', async (t) => {
  const { relay, join } = await onStreet(t);
  const a = join();
  await until(() => a.status === 'online', 'connection');
  relay.refuse = 429;
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  await until(() => a.status === 'limited', 'the limit to be noticed');
  relay.refuse = 0;
  await until(() => a.status === 'online' && relay.log.length === 1, 'recovery');
});

test('neighbours and identity are remembered between starts', async (t) => {
  const { join } = await onStreet(t);
  const a = join(), b = join();
  a.show({ mood: 'calm', floors: 7, name: 'Ada' });
  b.show({ mood: 'calm', floors: 5, name: 'Bo' });
  await until(() => a.neighbours().length === 1 && b.neighbours().length === 1, 'both to meet');
  const saved = JSON.parse(JSON.stringify(b.save()));
  await b.close();
  const again = join({ saved });
  assert.equal(again.neighbours()[0].name, 'Ada');
  again.show({ mood: 'busy', floors: 5, name: 'Bo' });
  await until(() => a.neighbours()[0].mood === 'busy', 'Bo to return');
  assert.equal(a.neighbours().length, 1);
});

test('a knock and a gift arrive once, and everyone on the street can see them', async (t) => {
  const { relay, secret, join } = await onStreet(t, { ...FAST, visit: 0 });
  const heard = [];
  const a = join(), b = join({ onVisit: (v) => heard.push(v) }), c = join();
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  b.show({ mood: 'calm', floors: 5, name: 'Bo' });
  c.show({ mood: 'calm', floors: 5, name: 'Cy' });
  await until(() => [a, b, c].every((p) => p.neighbours().length === 2), 'everyone to meet');
  const bo = a.neighbours().find((n) => n.name === 'Bo').id;
  assert.equal(await a.visit(bo, 'knock'), 'sent');
  assert.equal(await a.visit(bo, 'cake'), 'sent');
  await until(() => heard.length === 2 && c.visits().length === 2, 'both visits');
  assert.deepEqual(heard, [{ what: 'knock', name: 'Ada', late: false }, { what: 'cake', name: 'Ada', late: false }]);
  assert.deepEqual(b.visits().map((v) => [v.to, v.what]), [[null, 'knock'], [null, 'cake']]);
  assert.deepEqual(a.visits().map((v) => [v.from, v.to]), [[null, bo], [null, bo]]);
  assert.equal(new Set(c.visits().map((v) => v.key)).size, 2);
  for (const { body } of [...relay.log]) relay.replay(keysFor(secret).topic, body);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(heard.length, 2);
  assert.equal(await a.visit(bo, 'bomb'), 'failed');
  assert.equal(await a.visit('ab'.repeat(8), 'knock'), 'failed');
  await a.leave();
  await until(() => b.visits().length === 0, 'the visits of someone who left to disappear');
});

test('a gift left while the PC was off is waiting, and is not announced twice', async (t) => {
  const { join } = await onStreet(t, { ...FAST, visit: 0 });
  const a = join(), b = join();
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  b.show({ mood: 'calm', floors: 5, name: 'Bo' });
  await until(() => a.neighbours().length === 1 && b.neighbours().length === 1, 'both to meet');
  const saved = JSON.parse(JSON.stringify(b.save()));
  await b.close();
  await until(() => a.neighbours()[0].mood === 'off', 'Bo to go dark');
  assert.equal(await a.visit(a.neighbours()[0].id, 'flowers'), 'sent');
  const heard = [];
  const back = join({ saved, onVisit: (v) => heard.push(v) });
  await until(() => heard.length === 1 && back.visits().length === 1, 'the flowers');
  const later = JSON.parse(JSON.stringify(back.save()));
  await back.close();
  const again = join({ saved: later, onVisit: (v) => heard.push(v) });
  await until(() => again.status === 'online', 'connection');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(heard.length, 1);
  assert.equal(again.visits().length, 1);
});

test('nobody can knock without end, and old visits are forgotten', async (t) => {
  const { join } = await onStreet(t, { ...FAST, visit: 60_000, remember: 120 });
  const a = join(), b = join();
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  b.show({ mood: 'calm', floors: 5, name: 'Bo' });
  await until(() => a.neighbours().length === 1 && b.neighbours().length === 1, 'both to meet');
  const { id } = a.neighbours()[0];
  assert.equal(await a.visit(id, 'knock'), 'sent');
  assert.equal(await a.visit(id, 'knock'), 'wait');
  await until(() => a.visits().length === 0 && b.visits().length === 0, 'the knock to be forgotten');
});

test('visits from strangers and made-up ones are ignored', async (t) => {
  const { relay, secret, join } = await onStreet(t);
  const heard = [];
  const a = join({ onVisit: (v) => heard.push(v) });
  a.show({ mood: 'calm', floors: 5, name: 'Ada' });
  await until(() => a.status === 'online' && relay.log.length === 1, 'connection');
  const keys = keysFor(secret), me = a.save().me, id = 'cd'.repeat(8);
  let at = Date.now();
  const say = (more) => relay.replay(keys.topic, seal(keys, { v: 1, id, at: at++, ...more }));
  say({ to: me, what: 'knock' });
  say({ name: 'x', mood: 'calm', floors: 5 });
  say({ to: me, what: 'constructor' });
  say({ to: 'nobody', what: 'knock' });
  say({ to: 'ef'.repeat(8), what: 'knock' });
  say({ to: id, what: 'knock' });
  await until(() => a.neighbours().length === 1, 'the new neighbour');
  await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual([heard.length, a.visits().length], [0, 0]);
  say({ to: me, what: 'knock' });
  await until(() => heard.length === 1, 'a real knock');
});

test('a friend whose game is too old is there, but does not play with you', async (t) => {
  const { relay, secret, join } = await onStreet(t), a = join(); a.show({ mood: 'calm', floors: 5, name: 'Ada', play: true }); await until(() => a.status === 'online' && relay.log.length === 1, 'connection');
  const keys = keysFor(secret), all = [['1a', true, [false, true]], ['2b', 1, [false, false]], ['3c', unseal(keys, relay.log[0].body).play, [true, false]], ['4d', 99, [false, false]]]; all.forEach(([id, play], i) => relay.replay(keys.topic, seal(keys, { v: 1, id: id.repeat(8), at: Date.now() + i, name: id, mood: 'calm', floors: 5, play })));
  await until(() => a.neighbours().length === 4, 'all four'); for (const [id, , want] of all) { const n = a.neighbours().find((q) => q.name === id); assert.deepEqual([n.play, n.old], want, id); }
});

test('names and relay addresses are cleaned', () => {
  assert.equal(cleanName('  Zoë   👩‍🚀 '), 'Zoë 👩🚀');
  assert.equal(cleanName(undefined), '');
  assert.equal(cleanRelay('http://example.com'), 'https://ntfy.sh');
  assert.equal(cleanRelay('https://relay.example/path'), 'https://relay.example');
});

test('friends see at once that you come over or go back, but not every nervous click', async (t) => {
  const { relay, secret, join } = await onStreet(t, { ...FAST, settle: 100_000, between: 100_000, over: 60 });
  const a = join(), b = join(), look = { mood: 'calm', floors: 7, name: 'Ada' }, here = () => b.neighbours().find((n) => n.id === a.me)?.hang;
  a.show(look);
  await until(() => here() === false, 'the first message');
  a.show({ ...look, hang: true });
  await until(() => here() === true, 'coming over');
  const before = relay.log.length;
  for (let i = 0; i < 9; i++) a.show({ ...look, hang: i % 2 === 1 });
  await until(() => here() === false, 'going back');
  assert.ok(relay.log.length - before <= 2, `${relay.log.length - before} messages`);
  // A new mood still has to last before friends hear about it
  a.show({ ...look, mood: 'busy' });
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(b.neighbours().find((n) => n.id === a.me).mood, 'calm');
  assert.ok(relay.log.every(({ body }) => typeof unseal(keysFor(secret), body).hang === 'boolean'));
});

test('switching between apps all day leaves messages for a new mood, and the biggest message has the usual length', async (t) => {
  const { relay, secret, join } = await onStreet(t, { ...FAST, chores: 20, refill: 100_000 });
  const a = join(), ROOMS = ['library', 'radio', 'lab', 'office'], look = { floors: 7, name: 'Ada', parts: {}, color: 1, rooms: {}, finds: '', person: 1, desk: null };
  const count = () => relay.log.length;
  a.show({ ...look, mood: 'calm', doing: 'art' });
  await until(() => count() === 1, 'the first message');
  for (let i = 0; i < 40; i++) { a.show({ ...look, mood: 'calm', doing: ROOMS[i % 4] }); await new Promise((r) => setTimeout(r, 60)); }
  const chores = count();
  assert.ok(chores > 5 && chores <= 11, `sent ${chores}`);
  a.show({ ...look, mood: 'gaming', doing: ROOMS[1] });
  await until(() => count() === chores + 1, 'the new mood');
  const keys = keysFor(secret), longest = { v: 1, id: 'ab'.repeat(8), at: Date.now(), name: '\u{1F3E0}'.repeat(20), mood: 'gaming', floors: 999, parts: { arcade: 2, cafe: 2, workshop: 2, garden: 2 }, color: 6, rooms: Object.fromEntries(['library', 'radio', 'arcade', 'band', 'office', 'lab', 'cinema', 'art'].map((r) => [r, 3])), finds: '777777', rare: '77777', person: 6, doing: 'library', desk: { screens: Array(6).fill([200, 200, 60, 60]), laptop: false, tower: false }, shows: '888888', away: false, hang: false, stay: false, voice: false, fit: STARTERS[3], door: 2, play: false, talks: true };
  assert.equal(seal(keys, longest).length, seal(keys, {}).length);
});

test('going in and out of the game many times never leaves friends with old news', async (t) => {
  // The clock that looks for news sleeps here, so only what is sent at once can arrive, and nothing is saved up again
  const { relay, join } = await onStreet(t, { ...FAST, tick: 100_000, settle: 100_000, between: 100_000, refill: 1_000_000, over: 15 });
  const a = join(), b = join(), look = { mood: 'calm', floors: 7, name: 'Ada' }, seen = () => b.neighbours().find((n) => n.id === a.me);
  a.show(look); await until(() => seen()?.play === false, 'the first message');
  for (let i = 0; i < 24; i++) { a.show({ ...look, hang: i % 2 === 0, play: i % 2 === 0 }); await until(() => seen().play === (i % 2 === 0), `change number ${i + 1}`); }
  // Out, in and out again, faster than messages may go: the last one counts
  const before = relay.log.length; a.show({ ...look, play: true }); a.show(look); a.show({ ...look, play: true, hang: true });
  await until(() => seen().play && seen().hang, 'the last one'); assert.ok(relay.log.length - before <= 2);
  a.show({ ...look, stay: true, doing: 'arcade' }); await until(() => seen().stay && seen().doing === 'arcade' && !seen().play, 'the way back to the desk');
});
