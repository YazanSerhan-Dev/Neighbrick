import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCalls, cleanCard, packCalls, readCard, writeCard } from '../lib/call.js';
import { isHere } from '../lib/mood.js';
import { createSecret, joinStreet, keysFor, unseal } from '../lib/street.js';
import { isWithUs, signFor, voiceNote } from '../public/mic.js';
import { createActor, createWalkway } from '../public/stage.js';
import { createVoice } from '../public/voice.js';
import { startFakeRelay } from './fake-relay.js';

const PRINT = Array.from({ length: 32 }, (_, i) => (i * 7 + 16).toString(16).padStart(2, '0').toUpperCase()).join(':');
const sdpOf = (u, ways = ['192.168.0.7 50000 typ host', '203.0.113.9 50000 typ srflx raddr 0.0.0.0 rport 0']) => ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111 63', ...ways.map((w, i) => `a=candidate:${i + 1} 1 udp 2122260223 ${w} generation 0`), 'a=candidate:9 1 tcp 1518280447 192.168.0.7 9 typ host tcptype active', `a=ice-ufrag:${u}`, 'a=ice-pwd:abcdefghijklmnopqrstuvwx', `a=fingerprint:sha-256 ${PRINT}`, 'a=setup:actpass', ''].join('\r\n');
const card = (u = 'abcd') => readCard(sdpOf(u)), until = async (check, what, ms = 3000) => { const end = Date.now() + ms; while (!check()) { if (Date.now() > end) assert.fail(`waited too long for: ${what}`); await new Promise((r) => setTimeout(r, 5)); } };
const id = (n) => String(n).padStart(16, '0');

test('a card keeps only what two PCs need to find each other', () => {
  const mine = card();
  assert.deepEqual(mine.c, ['s 203.0.113.9 50000', 'h 192.168.0.7 50000']);
  const text = writeCard(mine, 'offer');
  assert.deepEqual(readCard(text), mine, 'the other side reads the same');
  assert.match(text, new RegExp(`fingerprint:sha-256 ${PRINT}`));
  assert.match(text, /setup:actpass/); assert.match(writeCard(mine, 'answer'), /setup:active/);
  assert.equal(readCard(sdpOf('abcd', [])), null, 'nobody can reach a PC without an address');
  assert.equal(readCard(sdpOf('abcd', ['some-name.local 5000 typ host'])), null);
});

test('nonsense in a call never gets to the browser', () => {
  const good = card(), wrong = { u: ['ab', 'a'.repeat(17), 'ab\r\na=x', 5, undefined], p: ['short', 'x'.repeat(33), `${'x'.repeat(22)}\n`], f: ['', 'AAAA', `${'A'.repeat(43)}\n=`, null], c: [[], null, 'h 1.2.3.4 5', ['h 1.2.3.4'], ['x 1.2.3.4 5'], ['h 1.2.3.4 0'], ['h 1.2.3.4 70000'], ['h 1.2.3.400 5'], ['h 1.2.3.4 5 6'], ['h 1.2.3.4 5\r\na=x'], ['h example.com 5'], ['h 127.0.0.1 5'], ['h 0.0.0.0 5'], ['h 255.255.255.255 5'], ['h 224.0.0.1 5'], ['h ::1 5'], ['h ff02::1 5'], ['h ::: 5'], ['h 1:2:3 5'], [5]] };
  assert.ok(cleanCard(good));
  for (const [key, values] of Object.entries(wrong)) for (const value of values) assert.equal(cleanCard({ ...good, [key]: value }), null, `${key}: ${JSON.stringify(value)}`);
  assert.ok(cleanCard({ ...good, c: ['s 2001:db8::7 5000', 'h fd00:1:2:3:4:5:6:7 5000'] }));
  assert.equal(cleanCard({ ...good, c: Array(50).fill('h 10.0.0.1 5') }).c.length, 6);

  const calls = [{ id: id(1), kind: 'offer', card: good }, { id: id(2), kind: 'answer', card: card('efgh'), re: 'wxyz' }], packed = JSON.parse(JSON.stringify(packCalls(calls)));
  assert.deepEqual(cleanCalls(packed), calls);
  const spoil = (change) => { const copy = structuredClone(packed); change(copy); return cleanCalls(copy); };
  for (const change of [(p) => { p.to = []; }, (p) => { p.to = 'x'; }, (p) => { p.f = 'x'; }, (p) => { p.to[0][0] = 'me'; }, (p) => { p.to[0][1] = 2; }, (p) => { p.to[0][1] = '__proto__'; }, (p) => { p.to[0].push('abcd'); }, (p) => { p.to[1].pop(); }, (p) => { p.to[1] = null; }, (p) => { p.to = Array(7).fill(p.to[0]); }]) assert.equal(spoil(change), null, String(change));
  for (const bad of [null, 5, 'x', [], {}]) assert.equal(cleanCalls(bad), null);
  assert.equal(cleanCalls(packCalls([])), null);
});

const FAST = { tick: 10, settle: 10, between: 10, visit: 0, heartbeat: 100_000, refill: 5, retry: 50, limited: 100, reconnect: 5 };
test('a call reaches only the friend it is for, and nothing on the way can read it', async (t) => {
  const relay = await startFakeRelay(), secret = createSecret(), heard = { a: [], b: [], c: [] };
  const people = Object.fromEntries(['a', 'b', 'c'].map((name) => [name, joinStreet({ secret, relay: relay.url, times: FAST, onCall: (call) => heard[name].push(call) })]));
  t.after(async () => { await Promise.all(Object.values(people).map((p) => p.close())); relay.stop(); });
  const { a, b, c } = people;
  assert.equal(await a.call([{ id: b.me, kind: 'offer', card: card() }]), false, 'nobody knows us yet');
  for (const p of Object.values(people)) p.show({ mood: 'calm', floors: 7, parts: {}, hang: true, voice: true });
  await until(() => Object.values(people).every((p) => p.neighbours().length === 2), 'everybody to meet');
  assert.ok(a.neighbours().every((n) => n.voice));
  assert.equal(await a.call([{ id: b.me, kind: 'offer', card: card() }, { id: id(9), kind: 'offer', card: card() }]), true);
  await until(() => heard.b.length === 1, 'the call');
  assert.deepEqual(heard.b[0], { from: a.me, kind: 'offer', card: card(), re: undefined });
  assert.equal(await b.call([{ id: a.me, kind: 'answer', card: card('efgh'), re: 'abcd' }]), true);
  await until(() => heard.a.length === 1, 'the answer');
  assert.equal(heard.a[0].re, 'abcd'); assert.equal(heard.c.length, 0);
  assert.equal(await a.call([{ id: b.me, kind: 'offer', card: { ...card(), c: ['h 127.0.0.1 5'] } }]), false);
  for (const bad of [null, [], [{}], 'x', [null]]) assert.equal(await a.call(bad), false);
  const last = relay.log.map(({ body }) => body); assert.ok(last.every((body) => !body.includes('203.0.113.9')));
  assert.ok(last.some((body) => unseal(keysFor(secret), body).call), 'with the invite it can be read');
  // Whoever has no voice, or went back to the desk, isn't on the line
  c.show({ mood: 'calm', floors: 7, parts: {}, hang: false, voice: true });
  await until(() => a.neighbours().find((n) => n.id === c.me).voice === false, 'c to go back');
  // Calling again and again must not use up the messages of the day
  let went = 0; for (let i = 0; i < 60; i++) if (await a.call([{ id: b.me, kind: 'offer', card: card() }])) went++;
  assert.ok(went <= 24, `${went} calls went out`);
});

test('six calls at once still fit in one message', () => {
  const ways = ['203.0.113.119 50000', '2001:db8:1111:2222:3333:4444:5555:6666 50000', '192.168.100.117 50000', 'fd00:1111:2222:3333:4444:5555:6666:7777 50000'].map((w, i) => `${w} typ ${i < 2 ? 'srflx' : 'host'}`);
  const packed = packCalls(Array.from({ length: 6 }, (_, i) => ({ id: id(i), kind: 'answer', card: readCard(sdpOf('abcd', ways)), re: 'efgh' })));
  assert.ok(cleanCalls(JSON.parse(JSON.stringify(packed))));
  assert.ok(JSON.stringify({ v: 1, id: id(1), at: Date.now(), call: packed }).length <= 2560);
});

// A browser that is made up: connections find each other by the names on their cards
function world() {
  const open = new Map(), live = new Set(), mics = { open: 0, fail: null, slow: 0 }; let count = 0;
  class Channel { readyState = 'connecting'; send(data) { const { other } = this; setTimeout(() => other?.readyState === 'open' && other.onmessage?.({ data })); } close() { if (this.readyState === 'closed') return; this.readyState = 'closed'; const { other } = this; this.other = null; if (other) setTimeout(() => { if (other.readyState !== 'closed') { other.readyState = 'closed'; other.onclose?.(); } }); } }
  class Connection {
    static async generateCertificate() { return {}; }
    connectionState = 'new'; iceGatheringState = 'complete'; signalingState = 'stable'; lines = [];
    constructor() { this.u = `u${String(++count).padStart(4, '0')}`; open.set(this.u, this); live.add(this); }
    createDataChannel() { return (this.channel = new Channel()); }
    addTransceiver() { const line = { sender: { track: null, replaceTrack(track) { this.track = track; } }, receiver: { track: { of: this } } }; this.lines.push(line); return line; }
    getTransceivers() { return this.lines; }
    async setLocalDescription() { this.localDescription = { sdp: sdpOf(this.u) }; if (this.signalingState === 'stable') this.signalingState = 'have-local-offer'; else { this.signalingState = 'stable'; } }
    async setRemoteDescription({ type, sdp }) {
      const other = open.get(readCard(sdp).u); this.other = other;
      if (type === 'offer') { this.signalingState = 'have-remote-offer'; this.addTransceiver(); return; }
      this.signalingState = 'stable'; other.other = this;
      setTimeout(() => { if (blocked.on || !live.has(this) || !live.has(other)) return; [this.channel.other, other.channel.other] = [other.channel, this.channel]; for (const c of [this, other]) { c.connectionState = 'connected'; c.onconnectionstatechange?.(); c.channel.readyState = 'open'; c.channel.onopen?.(); } });
    }
    breaks() { this.connectionState = 'failed'; this.onconnectionstatechange?.(); }
    close() { this.connectionState = 'closed'; live.delete(this); this.channel?.close(); }
  }
  class Sound { currentTime = 0; destination = {}; createMediaStreamSource(stream) { const node = () => ({ connect: (n) => n, disconnect() {} }); return Object.assign(node(), { connect: (m) => { m.stream = stream; return m; } }); } createAnalyser() { return { connect: (n) => n, disconnect() {}, getFloatTimeDomainData(wave) { const track = this.stream.tracks?.[0] ?? this.stream.getAudioTracks()[0]; wave.fill(track.loud || track.of?.other?.lines[0].sender.track?.loud ? 0.2 : 0); } }; } createGain() { return { gain: { setTargetAtTime() {} }, connect: (n) => n, disconnect() {} }; } createStereoPanner() { return { pan: { setTargetAtTime() {} }, connect: (n) => n, disconnect() {} }; } close() {} }
  const blocked = { on: false };
  const media = { async getUserMedia({ audio, video }) { assert.ok(audio && !video); if (mics.slow) await new Promise((r) => setTimeout(r, mics.slow)); if (mics.fail) throw Object.assign(new Error(), { name: mics.fail }); mics.open++; const track = { loud: true, stop() { if (!this.over) { this.over = true; this.loud = false; mics.open--; } } }; mics.last = track; return { getAudioTracks: () => [track] }; } };
  const voices = new Map(); let sent = 0, lose = false;
  const add = (me, times = {}) => { const voice = createVoice({ media, Connection, Sound, Speaker: class {}, Stream: class { constructor(tracks) { this.tracks = tracks; } }, changed() {}, times: { gather: 20, together: 5, patience: 80, again: 30, steady: 10_000, cross: 40, ...times }, send: async (calls) => { sent++; if (lose) return false; for (const c of calls) setTimeout(() => voices.get(c.id)?.hear({ from: me, ...structuredClone(c) })); return true; } }); voices.set(me, voice); return voice; };
  return { add, voices, mics, live, blocked, get sent() { return sent; }, lose(on) { lose = on; } };
}

test('everybody hears everybody, and the microphone is off until you turn it on', async () => {
  const w = world(), ids = [1, 2, 3, 4].map(id), all = ids.map((me) => w.add(me)), meet = () => all.forEach((v, i) => v.update(ids[i], ids.filter((o) => o !== ids[i])));
  meet();
  const lines = () => all.flatMap((v, i) => ids.filter((o) => o !== ids[i]).map((o) => v.with(o).line));
  await until(() => lines().every((l) => l === 'on'), 'twelve lines');
  assert.equal(w.live.size, 12, 'one connection for every two people');
  assert.equal(w.mics.open, 0); assert.ok(all.every((v) => !v.micOn && v.speaking().length === 0));
  assert.equal(await all[0].mic(true), 'on'); assert.equal(w.mics.open, 1);
  await until(() => all.slice(1).every((v) => v.with(ids[0]).mic), 'the others to know');
  assert.deepEqual(all[1].speaking(), [ids[0]]); assert.deepEqual(all[0].speaking(), [null]);
  assert.equal(await all[0].mic(true), 'on'); assert.equal(w.mics.open, 1, 'one is enough');
  await all[0].mic(false); assert.equal(w.mics.open, 0, 'off is really off');
  await until(() => all.slice(1).every((v) => !v.with(ids[0]).mic), 'the others to know that too');
  // Somebody goes back to the desk with the microphone on
  await all[2].mic(true); all[2].update(null, []);
  assert.equal(w.mics.open, 0); assert.equal(all[2].micOn, false); assert.equal(all[2].there, false);
  await until(() => all[0].with(ids[2]).line === 'left', 'them to be gone');
  assert.equal(await all[2].mic(true), 'off', 'no microphone at the desk');
  for (const i of [0, 1, 3]) all[i].update(ids[i], ids.filter((o) => o !== ids[i] && o !== ids[2]));
  assert.equal(w.live.size, 6);
  meet(); await until(() => lines().every((l) => l === 'on'), 'them to be back');
  all.forEach((v) => v.update(null, [])); assert.equal(w.live.size, 0);
});

test('a broken line comes back, and one that can’t work gives up', async () => {
  const w = world(), [a, b] = [id(1), id(2)], one = w.add(a), two = w.add(b);
  const both = () => { one.update(a, [b]); two.update(b, [a]); }, on = () => one.with(b).line === 'on' && two.with(a).line === 'on';
  both(); await until(on, 'the line');
  await one.mic(true); for (const c of [...w.live]) c.breaks();
  await until(() => !on(), 'the break'); await until(on, 'the line to come back');
  await until(() => two.with(a).mic, 'the microphone to be on as before'); assert.deepEqual(two.speaking(), [a]);
  w.blocked.on = true; for (const c of [...w.live]) c.breaks();
  await until(() => one.with(b).line === 'failed' && two.with(a).line === 'failed', 'both to give up');
  const { sent } = w; await new Promise((r) => setTimeout(r, 300)); assert.equal(w.sent, sent, 'no more messages after that');
  // They leave and come back at another time
  w.blocked.on = false; one.update(a, []); two.update(b, []); both(); await until(on, 'a new try');
  one.update(null, []); w.lose(true); one.update(a, [b]);
  await until(() => one.with(b).line === 'failed', 'calls that never arrive'); one.update(null, []); two.update(null, []); assert.equal(w.mics.open, 0);
});

test('an answer from the wrong side, a call from a stranger or an answer to an old offer changes nothing', async () => {
  const w = world(), [a, b] = [id(1), id(2)], one = w.add(a), two = w.add(b);
  one.update(a, [b]); two.update(b, [a]); await until(() => one.with(b).line === 'on', 'the line'); const { live } = w, size = live.size, before = [...live];
  one.hear({ from: id(3), kind: 'offer', card: card('zzzz') }); two.hear({ from: a, kind: 'answer', card: card('zzzz'), re: 'abcd' }); one.hear({ from: b, kind: 'answer', card: card('zzzz'), re: 'old1' });
  await new Promise((r) => setTimeout(r, 60)); assert.deepEqual([...live], before); assert.equal(live.size, size); one.update(null, []); two.update(null, []);
});

test('a call that comes before its owner is known still counts', async () => {
  const w = world(), [a, b] = [id(1), id(2)], one = w.add(a), two = w.add(b);
  two.update(b, []); one.update(a, [b]); await until(() => w.sent === 1, 'the call'); await new Promise((r) => setTimeout(r, 15));
  two.update(b, [a]); await until(() => one.with(b).line === 'on' && two.with(a).line === 'on', 'the line');
  assert.equal(w.sent, 2, 'one call and one answer are enough'); one.update(null, []); two.update(null, []);
});

test('the microphone says what is wrong, and never stays on by accident', async () => {
  const w = world(), a = id(1), v = w.add(a); v.update(a, []);
  for (const [name, answer] of [['NotFoundError', 'none'], ['NotReadableError', 'taken'], ['NotAllowedError', 'refused'], ['Strange', 'refused']]) { w.mics.fail = name; assert.equal(await v.mic(true), answer); assert.equal(v.micOn, false); }
  w.mics.fail = null; w.mics.slow = 30;
  // Turned off, or gone, before Windows gave the microphone
  let asked = v.mic(true); await v.mic(false); assert.equal(await asked, 'off'); assert.equal(w.mics.open, 0);
  asked = v.mic(true); v.update(null, []); assert.equal(await asked, 'off'); assert.equal(w.mics.open, 0);
  v.update(a, []); assert.deepEqual(await Promise.all([v.mic(true), v.mic(true)]), ['on', 'on']); assert.equal(w.mics.open, 1, 'two quick clicks open one microphone');
  w.mics.last.onended?.(); await until(() => !v.micOn || w.mics.open === 1, 'the plug'); v.update(null, []); assert.equal(w.mics.open, 0);
});

test('what the room says about voices', () => {
  const quiet = { wrong: null, micOn: false, failed: [], deaf: [] };
  assert.equal(voiceNote(quiet), ''); assert.equal(voiceNote({ ...quiet, deaf: ['Mia'] }), '', 'only matters when you talk');
  assert.match(voiceNote({ ...quiet, micOn: true, deaf: ['Mia', 'Leo'] }), /^Mia and Leo can’t hear you yet/);
  assert.match(voiceNote({ ...quiet, failed: ['Sam'] }), /No voice with Sam/); assert.match(voiceNote({ ...quiet, wrong: 'none', failed: ['Sam'] }), /No microphone/);
  assert.equal(signFor({ there: false, own: true, micOn: false }), null);
  assert.deepEqual([[true, true], [true, false]].map(([own, micOn]) => signFor({ there: true, own, micOn })), ['on', 'off']);
  assert.deepEqual([['on', true], ['on', false], ['calling', false], ['failed', false], [null, false], ['left', false]].map(([line, mic]) => signFor({ there: true, line, mic })), ['on', 'off', 'calling', 'deaf', 'deaf', null]);
  assert.deepEqual([{ hang: true, mood: 'calm' }, { hang: true, mood: 'gaming' }, { hang: true, away: true, mood: 'calm' }, { hang: true, mood: 'asleep' }, { hang: true, mood: 'off' }, { mood: 'calm' }].map(isWithUs), [true, true, false, false, false, false]);
});

test('people move their mouth when there is a voice, and listening counts as being there', () => {
  const clips = Object.fromEntries(['home/chair', 'home/chair!', 'home/chairPhone', 'home/chairPhone!', 'home/dance0', 'home/dance0!'].map((n) => [n, { n: 2 }]));
  const seen = (spot, speaks) => { const actor = createActor('x', clips, createWalkway(), () => 0.1); actor.go({ place: 'home', spot }, true); actor.speak(speaks); return new Set(Array.from({ length: 60 }, () => actor.next().clip)); };
  assert.deepEqual([...seen('chair', true)], ['home/chair!']); assert.deepEqual([...seen('chairPhone', false)], ['home/chairPhone']);
  assert.equal(seen('chair', null).size, 2); assert.equal(seen('dance0', false).size, 2, 'whoever dances, dances');
  assert.equal(isHere({ idleSeconds: 1200 }), false); assert.equal(isHere({ idleSeconds: 1200, listening: true }), true); assert.equal(isHere({ idleSeconds: 4000, listening: true }), false);
});

test('whoever comes back at once is heard at once, whichever number they have', async () => {
  for (const [stays, returns] of [[id(1), id(2)], [id(2), id(1)]]) {
    const w = world(), slow = { patience: 5000, again: 5000, cross: 1000 }, one = w.add(stays, slow), two = w.add(returns, slow), on = () => one.with(returns).line === 'on' && two.with(stays).line === 'on';
    one.update(stays, [returns]); two.update(returns, [stays]); await until(on, 'the line');
    // The game closes and opens again, before the street could say so
    two.update(null, []); await until(() => one.with(returns).line === 'left', 'them to be gone'); two.update(returns, [stays]);
    const since = performance.now(); await until(on, 'the line to be back'); assert.ok(performance.now() - since < 1000); assert.equal(w.live.size, 2);
    one.update(null, []); two.update(null, []);
  }
});

test('two calls that meet on their way become one line', async () => {
  const w = world(), [a, b] = [id(1), id(2)], slow = { patience: 5000, again: 5000, cross: 1000 }, one = w.add(a, slow), two = w.add(b, slow);
  one.update(a, [b]); two.update(b, [a]); await until(() => one.with(b).line === 'on' && two.with(a).line === 'on', 'the line');
  await new Promise((r) => setTimeout(r, 50)); assert.equal(w.live.size, 2); assert.ok(w.sent <= 3, `${w.sent} messages`); one.update(null, []); two.update(null, []);
});
