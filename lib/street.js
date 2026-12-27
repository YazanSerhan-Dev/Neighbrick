// Lets a few friends see each other's buildings.
//
// Everyone on a street shares one secret, the invite. From it we make a secret channel
// name and a key. Messages are encrypted with that key before they leave this PC, so the
// relay that passes them on can't read them.
import crypto from 'node:crypto';
import { cleanCalls, packCalls } from './call.js';
import { cleanSay, cleanLine, KEEP_LINES_MS, MOST_LINES, restoreLines, together } from './chat.js';
import { cleanDesk, cleanPerson, cleanShows } from './desk.js';
import { cleanOutfit } from './outfit.js';
import { cleanDoor, VERSION } from './together.js';
import { cleanColor, cleanParts, MAX_FLOORS } from './life.js';
import { MOODS } from './mood.js';
import { cleanRare } from './rare.js';
import { cleanRoom, cleanRooms } from './rooms.js';
import { cleanFinds } from './trips.js';

export const MAX_NEIGHBOURS = 6;
export const VISITS = ['knock', 'flowers', 'cake', 'lantern'];
export const DEFAULT_RELAY = 'https://ntfy.sh';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, they are easy to misread
const MINUTE = 60_000;
const TIMES = {
  tick: 5000,
  settle: 10_000,          // a mood must last this long before friends hear about it
  between: 30_000,         // never send more often than this
  chores: 2 * MINUTE,      // and less often when only what you are doing has changed
  screens: 8 * MINUTE,     // or what is on your other screens
  heartbeat: 15 * MINUTE,  // say "still here" at least this often
  silent: 35 * MINUTE,     // no word for this long means their PC is off
  forget: 7 * 24 * 60 * MINUTE,
  remember: 24 * 60 * MINUTE, // how long a knock or a gift stays
  visit: 5000,                // never two knocks or gifts faster than this
  over: 2500,                 // nor coming over, going back or playing
  // ntfy.sh allows 250 messages a day. This stays below that.
  refill: 7 * MINUTE,
  callRefill: 3 * MINUTE,
  retry: MINUTE,
  limited: 10 * MINUTE,
  pace: 2000,              // what you type within this time travels together
  quiet: 2 * MINUTE,       // the relay says something every 45 seconds, or the line is dead
  reconnect: 3000,
};
const MOST_SAVED_SENDS = 15;
const MOST_SAVED_CALLS = 24; // coming over to six people who talk takes about seven
const CALL_IS_OLD = 30_000;
const KEPT_BACK = 4;       // sends that are saved for moods, knocks and gifts
const MOST_VISITS = 30;
const KEPT_FOR_DAY = 60;     // messages of the day that coming over and going back leave for everything else
const KEPT_FOR_NEWS = 8;   // messages of the day that the chat leaves for moods, knocks and gifts
const MOST_WAITING = 30;
const RELAY_KEEPS = 12 * 60; // minutes that ntfy.sh holds on to messages
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);

const checkOf = (secret) => crypto.createHash('sha256').update('street check').update(secret).digest().subarray(0, 2);

export const createSecret = () => crypto.randomBytes(16);

export function toInvite(secret) {
  let bits = 0n;
  for (const byte of Buffer.concat([secret, checkOf(secret)])) bits = (bits << 8n) | BigInt(byte);
  let text = '';
  for (let i = 0; i < 29; i++) { text = ALPHABET[Number(bits & 31n)] + text; bits >>= 5n; }
  return text.match(/.{1,5}/g).join('-');
}

/** Gives back the secret, or null if the invite has a mistake in it. */
export function fromInvite(invite) {
  const text = String(invite).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (text.length !== 29) return null;
  let bits = 0n;
  for (const letter of text) {
    const value = ALPHABET.indexOf(letter);
    if (value < 0) return null;
    bits = (bits << 5n) | BigInt(value);
  }
  if (bits >> 144n) return null;
  const bytes = Buffer.from(bits.toString(16).padStart(36, '0'), 'hex');
  const secret = bytes.subarray(0, 16);
  return checkOf(secret).equals(bytes.subarray(16)) ? Buffer.from(secret) : null;
}

export function keysFor(secret) {
  const make = (use, length) => Buffer.from(crypto.hkdfSync('sha256', secret, '', use, length));
  return { topic: `street${make('street channel', 16).toString('hex')}`, key: make('street key', 32) };
}

export function seal({ topic, key }, message) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(topic));
  const plain = Buffer.from(JSON.stringify(message));
  // Always the same length, or twice or four times that for a long chat, so the size gives almost nothing away
  const length = [768, 1280, 2560].find((size) => plain.length <= size) ?? plain.length;
  const padded = Buffer.concat([plain, Buffer.alloc(length - plain.length, ' ')]);
  return Buffer.concat([iv, cipher.update(padded), cipher.final(), cipher.getAuthTag()]).toString('base64');
}

export function unseal({ topic, key }, text) {
  try {
    const data = Buffer.from(text, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0, 12), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(topic));
    decipher.setAuthTag(data.subarray(-16));
    return JSON.parse(Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]).toString());
  } catch {
    return null;
  }
}

export function cleanName(name) {
  if (typeof name !== 'string') return '';
  // Leaves out invisible characters and ones that can flip the direction of the text
  return [...name.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 20).join('').trim();
}

/** For the room: who you are there, whether you are away, back at your desk or with the others and can hear them, and only if you share it, what kinds of apps you use and your screens. For the game: what you wear, your door, and whether you play together. Versions without a street outside say just `true` to that. */
const cleanRoomLife = ({ person, doing, desk, shows, away, hang, stay, voice, fit, door, play }) => ({ person: cleanPerson(person), doing: cleanRoom(doing), desk: cleanDesk(desk), shows: cleanShows(shows), away: away === true, hang: hang === true, stay: stay === true, voice: hang === true && voice === true, fit: cleanOutfit(fit), door: cleanDoor(door), play: play === VERSION || play === true ? play : false });

/** You got up from your desk, went back to it, or went to play. */
const isMove = (a, b) => ['hang', 'stay', 'voice', 'play'].some((what) => a[what] !== b[what]);

/** Never trust what comes in, even from friends. */
function cleanMessage(m) {
  if (!m || typeof m !== 'object' || m.v !== 1) return null;
  if (!isId(m.id) || !Number.isSafeInteger(m.at)) return null;
  if (m.gone === true) return { id: m.id, at: m.at, gone: true };
  if (m.what !== undefined) return VISITS.includes(m.what) && isId(m.to) && m.to !== m.id ? { id: m.id, at: m.at, what: m.what, to: m.to } : null;
  if (m.say !== undefined) { const say = cleanSay(m.say); return say && { id: m.id, at: m.at, say }; }
  if (m.call !== undefined) { const calls = cleanCalls(m.call); return calls && { id: m.id, at: m.at, calls }; }
  if (m.mood !== 'off' && !MOODS.includes(m.mood)) return null;
  if (!Number.isInteger(m.floors) || m.floors < 1 || m.floors > MAX_FLOORS) return null;
  return { id: m.id, at: m.at, name: cleanName(m.name), mood: m.mood, floors: m.floors, parts: cleanParts(m.parts), color: cleanColor(m.color), rooms: cleanRooms(m.rooms), finds: cleanFinds(m.finds), rare: cleanRare(m.rare), ...cleanRoomLife(m), talks: m.talks === true };
}

export function cleanRelay(address) {
  try {
    const url = new URL(address);
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) return url.origin;
  } catch { /* fall through */ }
  return DEFAULT_RELAY;
}

/**
 * Joins the street. `saved` is whatever `save()` returned last time.
 * `onChange` is called when the neighbours or the connection change, `onVisit` when
 * someone knocks on your door or leaves you something, `onChat` when they say something, and
 * `onCall` when their PC wants to connect to yours, or answers, so that you can hear each other.
 */
export function joinStreet({ secret, saved, relay = DEFAULT_RELAY, onChange, onVisit, onChat, onCall, times }) {
  const t = { ...TIMES, ...times };
  const keys = keysFor(secret);
  const me = isId(saved?.me) ? saved.me : crypto.randomBytes(8).toString('hex');
  const neighbours = new Map();
  const lastHeard = new Map(); // also remembers people who left, so old messages can't bring them back
  for (const [id, at] of Array.isArray(saved?.heard) ? saved.heard.slice(0, 200) : []) if (isId(id) && Number.isSafeInteger(at)) lastHeard.set(id, at);
  for (const n of Array.isArray(saved?.neighbours) ? saved.neighbours.slice(0, MAX_NEIGHBOURS) : []) {
    const clean = cleanMessage({ ...n, v: 1 });
    if (!clean?.mood || clean.id === me) continue;
    neighbours.set(clean.id, { ...clean, seen: Number(n.seen) || 0 });
    lastHeard.set(clean.id, Math.max(clean.at, lastHeard.get(clean.id) ?? 0));
  }
  const lives = (id) => id === me || neighbours.has(id);
  let visits = (Array.isArray(saved?.visits) ? saved.visits.slice(-MOST_VISITS) : [])
    .filter((v) => VISITS.includes(v?.what) && lives(v.from) && lives(v.to) && Number.isFinite(v.seen) && Number.isSafeInteger(v.at))
    .map(({ from, to, what, at, seen }) => ({ from, to, what, at, seen }));

  let lines = restoreLines(saved?.lines);

  let status = 'connecting';
  let full = false;
  let over = false;
  let lastAt = Number(saved?.lastAt) || 0;
  let wanted = null, wantedSince = 0;
  let sent = null, sentAt = 0;
  let sends = MOST_SAVED_SENDS, refilledAt = Date.now();
  let calls = MOST_SAVED_CALLS, callsRefilledAt = Date.now();
  let waitUntil = 0;
  let sending = false, soon = null;
  let lastSend = Promise.resolve();
  let visitedAt = 0;
  let spokeAt = 0, speaking = false, speakLater = null;
  const limits = {}; // what the relay says is left of our requests and messages
  let heardUntil = Number(saved?.heardUntil) || 0; // when the line was last alive
  let clockGap = 0; // relay's clock minus ours
  let line = null;
  let wakeUp = null;
  let failures = 0;

  const changed = () => { if (!over) onChange?.(); };
  function setStatus(next) { if (next !== status) { status = next; changed(); } }

  function hear(raw, seen) {
    const m = cleanMessage(raw);
    if (!m || m.id === me || m.at <= (lastHeard.get(m.id) ?? 0)) return;
    if (!neighbours.has(m.id) && !m.gone && neighbours.size >= MAX_NEIGHBOURS) {
      if (!full) { full = true; changed(); }
      return;
    }
    if (m.what && !(neighbours.has(m.id) && lives(m.to))) return;
    if ((m.say || m.calls) && !neighbours.has(m.id)) return;
    if (lastHeard.size > 200) lastHeard.delete(lastHeard.keys().next().value);
    lastHeard.set(m.id, m.at);
    if (m.calls) {
      const mine = Date.now() - seen < CALL_IS_OLD && m.calls.find((c) => c.id === me);
      if (mine && !over) onCall?.({ from: m.id, kind: mine.kind, card: mine.card, re: mine.re });
      return;
    }
    const late = Date.now() - seen > 2 * MINUTE;
    if (m.say) {
      const { name } = neighbours.get(m.id), news = m.say.filter(([n]) => !lines.some((l) => l.from === m.id && l.n === n)).map(([n, text]) => ({ from: m.id, n, name, text, at: seen, waiting: false, unread: true }));
      if (!news.length) return;
      addLines(news);
      if (!over) onChat?.(news.map(({ text }) => ({ name, text, late })));
    } else if (m.what) {
      addVisit({ from: m.id, to: m.to, what: m.what, at: m.at, seen });
      if (m.to === me && !over) onVisit?.({ what: m.what, name: neighbours.get(m.id).name, late });
    } else if (m.gone) moveOut(m.id);
    // An old message means that their PC has been off since then
    else neighbours.set(m.id, { ...m, seen, mood: Date.now() - seen > t.silent ? 'off' : m.mood });
    changed();
  }

  function readAll() { const some = lines.some((l) => l.unread); for (const line of lines) line.unread = false; return some; }
  function addLines(more) { lines = [...lines, ...more].slice(-MOST_LINES); }

  function addVisit(visit) { visits = [...visits, visit].slice(-MOST_VISITS); }

  function moveOut(id) {
    neighbours.delete(id);
    visits = visits.filter((v) => v.from !== id && v.to !== id);
    full = false;
  }

  async function listen() {
    while (!over) {
      line = new AbortController();
      let guard = null;
      const stillAlive = () => { clearTimeout(guard); guard = setTimeout(() => line.abort(), t.quiet); };
      try {
        stillAlive();
        // Ask for everything since we last listened, so knocks and gifts still arrive after a break
        const missed = Math.ceil((Date.now() - heardUntil) / MINUTE);
        const minutes = Math.min(RELAY_KEEPS, Math.max(missed, Math.ceil(t.silent / MINUTE)) + 5);
        const response = await fetch(`${relay}/${keys.topic}/json?since=${minutes}m`, { signal: line.signal, redirect: 'error' });
        if (!response.ok) throw new Error(`relay answered ${response.status}`);
        let rest = '';
        const decoder = new TextDecoder();
        for await (const chunk of response.body) {
          stillAlive();
          heardUntil = Date.now();
          rest += decoder.decode(chunk, { stream: true });
          const lines = rest.split('\n');
          rest = lines.pop();
          if (rest.length > 20_000) throw new Error('message too long');
          for (const text of lines) {
            let event = null;
            try { event = JSON.parse(text); } catch { continue; }
            const at = Number(event?.time) * 1000;
            if (event?.event === 'open' || event?.event === 'keepalive') {
              if (at) clockGap = at - Date.now();
              failures = 0;
              if (status !== 'limited') setStatus('online');
            } else if (event?.event === 'message' && typeof event.message === 'string') {
              hear(unseal(keys, event.message), Math.min(Date.now(), at - clockGap || Date.now()));
            }
          }
        }
      } catch { /* offline, asleep or refused: try again below */ }
      clearTimeout(guard);
      if (over) return;
      setStatus('offline');
      failures++;
      const pause = Math.min(5 * MINUTE, t.reconnect * 2 ** Math.min(failures, 8)) * (0.7 + Math.random() * 0.6);
      await new Promise((resolve) => { wakeUp = resolve; setTimeout(resolve, pause); });
    }
  }

  /** One message at a time, because friends ignore a message that arrives after a newer one. */
  function sendInTurn(content) {
    const result = lastSend.then(() => (over ? 0 : send(content)));
    lastSend = result.catch(() => {});
    return result;
  }

  async function send(content, signal) {
    lastAt = Math.max(Date.now(), lastAt + 1);
    const response = await fetch(`${relay}/${keys.topic}`, {
      method: 'POST',
      body: seal(keys, { v: 1, id: me, at: lastAt, ...content }),
      headers: { Firebase: 'no' }, // don't pass it on to Google's notification service
      redirect: 'error',
      signal: signal ?? AbortSignal.timeout(15_000),
    });
    await response.arrayBuffer();
    // ntfy says how many messages are left until the count starts again. Others in the same home share them.
    for (const [, what, left, seconds] of String(response.headers.get('ratelimit')).matchAll(/"(requests|messages)";r=(\d+);t=(\d+)/g)) limits[what] = { left: Number(left), until: Date.now() + Number(seconds) * 1000 };
    return response.status;
  }

  /** How many messages we can still spend today, after what we need for saying "still here". */
  function spare() {
    const { left, until } = limits.messages ?? {}, now = Date.now();
    return until > now ? left - Math.ceil((until - now) / t.heartbeat) : Infinity;
  }
  const linesLeft = () => Math.max(0, spare() - KEPT_FOR_NEWS);

  /** Sends what you said. If that doesn't work now, it stays in line and every tick tries again. */
  async function speak() {
    clearTimeout(speakLater);
    const now = Date.now(), waiting = lines.filter((l) => l.waiting);
    // Friends have to know who you are before they listen
    if (over || speaking || !waiting.length || sent === null || now < waitUntil || linesLeft() < 1) return;
    const pause = spokeAt + (limits.requests?.left < 10 ? 3 : 1) * t.pace - now;
    if (pause > 0) { speakLater = setTimeout(speak, pause); return; }
    speaking = true;
    spokeAt = now;
    const batch = together(waiting);
    try {
      const code = await sendInTurn({ say: batch.map(({ n, text }) => [n, text]) });
      if (code >= 200 && code < 300) for (const line of batch) line.waiting = false;
      else refused(code);
    } catch { waitUntil = Date.now() + t.reconnect; }
    speaking = false;
    changed();
    speak();
  }

  function refused(code) {
    waitUntil = Date.now() + (code === 429 ? t.limited : t.retry);
    if (code === 429) setStatus('limited');
  }

  async function tick() {
    const now = Date.now();
    const refills = Math.floor((now - refilledAt) / t.refill);
    if (refills > 0) { sends = Math.min(MOST_SAVED_SENDS, sends + refills); refilledAt += refills * t.refill; }

    let someoneChanged = false;
    for (const [id, n] of neighbours) {
      if (now - n.seen > t.forget) { moveOut(id); someoneChanged = true; }
      else if (n.mood !== 'off' && now - n.seen > t.silent) { n.mood = 'off'; someoneChanged = true; }
    }
    if (visits.some((v) => now - v.seen > t.remember)) { visits = visits.filter((v) => now - v.seen <= t.remember); someoneChanged = true; }
    if (lines.some((l) => now - l.at > KEEP_LINES_MS)) { lines = lines.filter((l) => now - l.at <= KEEP_LINES_MS); someoneChanged = true; }
    if (someoneChanged) changed();
    speak();

    if (!wanted || sending || now < waitUntil) return;
    // Friends should see at once that you get up and come over, go back, or go to play. That happens a few times
    // in a row, so it doesn't have to save up for it, as long as the relay has plenty of messages left
    const moves = sent !== null && isMove(wanted, sent) && spare() > (sends < 1 ? KEPT_FOR_DAY : 0), early = sentAt + t.over - now;
    if (moves && early > 0) { clearTimeout(soon); soon = setTimeout(tick, early); }
    if (sends < 1 && !moves) return;
    const isNew = JSON.stringify(wanted) !== JSON.stringify(sent);
    // Switching between apps all day must not use up the messages for everything else
    const onlyDoing = isNew && sent !== null && JSON.stringify({ ...wanted, doing: sent.doing, shows: sent.shows }) === JSON.stringify(sent), pause = !onlyDoing ? t.between : wanted.doing === sent.doing ? t.screens : t.chores;
    const due = sent === null || (moves && early <= 0) || now - sentAt >= t.heartbeat
      || (isNew && now - wantedSince >= t.settle && now - sentAt >= pause && !(onlyDoing && sends <= KEPT_BACK) && spare() > 0);
    if (!due) return;

    sending = true;
    const content = wanted;
    try {
      sends = Math.max(0, sends - 1);
      const code = await sendInTurn(content);
      if (code >= 200 && code < 300) {
        sent = content;
        sentAt = Date.now();
        if (status === 'limited') setStatus('online');
        speak();
      } else refused(code);
    } catch {
      waitUntil = Date.now() + t.retry;
    }
    sending = false;
    if (!over && wanted !== content) tick(); // you went on while it was on its way
  }

  const timer = setInterval(tick, t.tick);
  listen();

  async function finish(content) {
    if (over) return;
    over = true;
    clearInterval(timer);
    clearTimeout(soon);
    clearTimeout(speakLater);
    line?.abort();
    wakeUp?.();
    if (content) try { await send(content, AbortSignal.timeout(3000)); } catch { /* they will notice the silence */ }
  }

  return {
    /** What friends should see. Nothing but what is written here can get through, and that this version can chat. */
    show({ mood, floors, name, parts, color, rooms, finds, rare, play, ...room }) {
      const next = { name: cleanName(name), mood, floors, parts: cleanParts(parts), color: cleanColor(color), rooms: cleanRooms(rooms), finds: cleanFinds(finds), rare: cleanRare(rare), ...cleanRoomLife({ ...room, play: play === true && VERSION }), talks: true };
      if (JSON.stringify(next) === JSON.stringify(wanted)) return;
      const atOnce = wanted === null || isMove(wanted, next);
      wanted = next;
      wantedSince = Date.now();
      if (atOnce) tick();
    },
    /** Knock on a neighbour's door or leave a gift. Everyone on the street can see it. */
    async visit(to, what) {
      if (over || !VISITS.includes(what) || !neighbours.has(to)) return 'failed';
      const now = Date.now();
      if (sent === null || sends < 1 || spare() < 1 || now < waitUntil || now - visitedAt < t.visit) return 'wait';
      visitedAt = now;
      sends--;
      try {
        const code = await sendInTurn({ to, what });
        if (code < 200 || code >= 300) {
          if (code === 429) { waitUntil = Date.now() + t.limited; setStatus('limited'); }
          return 'failed';
        }
      } catch { return 'failed'; }
      if (neighbours.has(to)) addVisit({ from: me, to, what, at: lastAt, seen: Date.now() });
      changed();
      return 'sent';
    },
    /** Sends calls to neighbours, for talking. Gives back whether they went out. Moods and the chat come first. */
    async call(list) {
      const now = Date.now(), refills = Math.floor((now - callsRefilledAt) / t.callRefill);
      if (refills > 0) { calls = Math.min(MOST_SAVED_CALLS, calls + refills); callsRefilledAt += refills * t.callRefill; }
      const packed = packCalls((Array.isArray(list) ? list : []).filter((c) => neighbours.has(c?.id) && c.card));
      if (over || !cleanCalls(packed) || sent === null || now < waitUntil || calls < 1 || spare() <= KEPT_FOR_NEWS) return false;
      calls--;
      try {
        const code = await sendInTurn({ call: packed });
        if (code >= 200 && code < 300) return true;
        refused(code);
      } catch { /* the caller tries again */ }
      return false;
    },
    /** Say something to everyone in the room. It shows at once, and goes out as soon as it can. */
    say(text) {
      const clean = cleanLine(text);
      if (over || !clean || linesLeft() < 1 || lines.filter((l) => l.waiting).length >= MOST_WAITING) return false;
      const n = Math.max(Date.now(), (lines.findLast((l) => l.from === me)?.n ?? 0) + 1);
      readAll();
      addLines([{ from: me, n, name: '', text: clean, at: Date.now(), waiting: true, unread: false }]);
      changed();
      speak();
      return true;
    },
    /** What was said, oldest first. In `from`, null means you. */
    lines: () => lines.map(({ from, n, name, text, at, waiting, unread }) => ({ key: `${from} ${n}`, from: from === me ? null : from, name: neighbours.get(from)?.name ?? name, text, at, waiting, unread })),
    /** You have seen everything that was said. */
    read() { if (readAll()) changed(); },
    /** How many more times you can say something, and when the relay starts counting again. Null when there is no limit. */
    get linesLeft() { const left = linesLeft(); return left === Infinity ? null : { count: left, until: limits.messages.until }; },
    /** The random number that stands for you on this street. */
    me,
    get status() { return status; },
    get full() { return full; },
    neighbours: () => [...neighbours.values()].map(({ id, name, mood, floors, parts, color, rooms, finds, rare, person, doing, desk, shows, away, hang, stay, voice, fit, door, play, talks }) => ({ id, name, mood, floors, parts, color, rooms, finds, rare, person, doing, desk, shows, away, hang, stay, voice, fit, door, play: play === VERSION, old: play === true, talks })),
    /** Knocks and gifts of the last day, oldest first. In `from` and `to`, null means you. */
    visits: () => visits.map(({ from, to, what, at, seen }) => ({ key: `${from} ${at}`, from: from === me ? null : from, to: to === me ? null : to, what, at: seen })),
    save: () => ({ me, lastAt, heardUntil, neighbours: [...neighbours.values()], heard: [...lastHeard], visits, lines }),
    /** After the PC wakes up the old connection is dead, so make a new one right away. */
    reconnect() { failures = 0; line?.abort(); wakeUp?.(); },
    /** The app is closing: our building goes dark but stays on the street. */
    close: () => finish(sent && { ...sent, mood: 'off' }),
    /** Leave for good: our building disappears. */
    leave: () => finish(sent && { gone: true }),
  };
}
