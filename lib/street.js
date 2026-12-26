// Lets a few friends see each other's buildings.
//
// Everyone on a street shares one secret, the invite. From it we make a secret channel
// name and a key. Messages are encrypted with that key before they leave this PC, so the
// relay that passes them on can't read them.
import crypto from 'node:crypto';
import { MAX_FLOORS, MOODS } from './mood.js';

export const MAX_NEIGHBOURS = 6;
export const DEFAULT_RELAY = 'https://ntfy.sh';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, they are easy to misread
const MINUTE = 60_000;
const TIMES = {
  tick: 5000,
  settle: 10_000,          // a mood must last this long before friends hear about it
  between: 30_000,         // never send more often than this
  heartbeat: 15 * MINUTE,  // say "still here" at least this often
  silent: 35 * MINUTE,     // no word for this long means their PC is off
  forget: 7 * 24 * 60 * MINUTE,
  // ntfy.sh allows 250 messages a day. This stays below that.
  refill: 7 * MINUTE,
  retry: MINUTE,
  limited: 10 * MINUTE,
  quiet: 2 * MINUTE,       // the relay says something every 45 seconds, or the line is dead
  reconnect: 3000,
};
const MOST_SAVED_SENDS = 15;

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
  // Always the same length, so the size gives nothing away either
  const padded = Buffer.concat([plain, Buffer.alloc(Math.max(0, 400 - plain.length), ' ')]);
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

/** Never trust what comes in, even from friends. */
function cleanMessage(m) {
  if (!m || typeof m !== 'object' || m.v !== 1) return null;
  if (typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || !Number.isSafeInteger(m.at)) return null;
  if (m.gone === true) return { id: m.id, at: m.at, gone: true };
  if (m.mood !== 'off' && !MOODS.includes(m.mood)) return null;
  if (!Number.isInteger(m.floors) || m.floors < 1 || m.floors > MAX_FLOORS) return null;
  return { id: m.id, at: m.at, name: cleanName(m.name), mood: m.mood, floors: m.floors };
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
 * `onChange` is called when the neighbours or the connection change.
 */
export function joinStreet({ secret, saved, relay = DEFAULT_RELAY, onChange, times }) {
  const t = { ...TIMES, ...times };
  const keys = keysFor(secret);
  const me = /^[0-9a-f]{16}$/.test(saved?.me) ? saved.me : crypto.randomBytes(8).toString('hex');
  const neighbours = new Map();
  const lastHeard = new Map(); // also remembers people who left, so old messages can't bring them back
  for (const n of Array.isArray(saved?.neighbours) ? saved.neighbours.slice(0, MAX_NEIGHBOURS) : []) {
    const clean = cleanMessage({ ...n, v: 1 });
    if (!clean || clean.gone || clean.id === me) continue;
    neighbours.set(clean.id, { ...clean, seen: Number(n.seen) || 0 });
    lastHeard.set(clean.id, clean.at);
  }

  let status = 'connecting';
  let full = false;
  let over = false;
  let lastAt = Number(saved?.lastAt) || 0;
  let wanted = null, wantedSince = 0;
  let sent = null, sentAt = 0;
  let sends = MOST_SAVED_SENDS, refilledAt = Date.now();
  let waitUntil = 0;
  let sending = false;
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
    if (lastHeard.size > 200) lastHeard.delete(lastHeard.keys().next().value);
    lastHeard.set(m.id, m.at);
    if (m.gone) { neighbours.delete(m.id); full = false; } else neighbours.set(m.id, { ...m, seen });
    changed();
  }

  async function listen() {
    while (!over) {
      line = new AbortController();
      let guard = null;
      const stillAlive = () => { clearTimeout(guard); guard = setTimeout(() => line.abort(), t.quiet); };
      try {
        stillAlive();
        const minutes = Math.ceil(t.silent / MINUTE) + 5;
        const response = await fetch(`${relay}/${keys.topic}/json?since=${minutes}m`, { signal: line.signal, redirect: 'error' });
        if (!response.ok) throw new Error(`relay answered ${response.status}`);
        let rest = '';
        const decoder = new TextDecoder();
        for await (const chunk of response.body) {
          stillAlive();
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
    return response.status;
  }

  async function tick() {
    const now = Date.now();
    const refills = Math.floor((now - refilledAt) / t.refill);
    if (refills > 0) { sends = Math.min(MOST_SAVED_SENDS, sends + refills); refilledAt += refills * t.refill; }

    let someoneChanged = false;
    for (const [id, n] of neighbours) {
      if (now - n.seen > t.forget) { neighbours.delete(id); full = false; someoneChanged = true; }
      else if (n.mood !== 'off' && now - n.seen > t.silent) { n.mood = 'off'; someoneChanged = true; }
    }
    if (someoneChanged) changed();

    if (!wanted || sending || sends < 1 || now < waitUntil) return;
    const isNew = JSON.stringify(wanted) !== JSON.stringify(sent);
    const due = sent === null || now - sentAt >= t.heartbeat
      || (isNew && now - wantedSince >= t.settle && now - sentAt >= t.between);
    if (!due) return;

    sending = true;
    const content = wanted;
    try {
      sends--;
      const code = await send(content);
      if (code >= 200 && code < 300) {
        sent = content;
        sentAt = Date.now();
        if (status === 'limited') setStatus('online');
      } else {
        waitUntil = Date.now() + (code === 429 ? t.limited : t.retry);
        if (code === 429) setStatus('limited');
      }
    } catch {
      waitUntil = Date.now() + t.retry;
    }
    sending = false;
  }

  const timer = setInterval(tick, t.tick);
  listen();

  async function finish(content) {
    if (over) return;
    over = true;
    clearInterval(timer);
    line?.abort();
    wakeUp?.();
    if (content) try { await send(content, AbortSignal.timeout(3000)); } catch { /* they will notice the silence */ }
  }

  return {
    /** What friends should see. Only a mood, a number of floors and a name can get through. */
    show({ mood, floors, name }) {
      const next = { name: cleanName(name), mood, floors };
      if (JSON.stringify(next) === JSON.stringify(wanted)) return;
      const first = wanted === null;
      wanted = next;
      wantedSince = Date.now();
      if (first) tick();
    },
    get status() { return status; },
    get full() { return full; },
    neighbours: () => [...neighbours.values()].map(({ id, name, mood, floors }) => ({ id, name, mood, floors })),
    save: () => ({ me, lastAt, neighbours: [...neighbours.values()] }),
    /** After the PC wakes up the old connection is dead, so make a new one right away. */
    reconnect() { failures = 0; line?.abort(); wakeUp?.(); },
    /** The app is closing: our building goes dark but stays on the street. */
    close: () => finish(sent && { ...sent, mood: 'off' }),
    /** Leave for good: our building disappears. */
    leave: () => finish(sent && { gone: true }),
  };
}
