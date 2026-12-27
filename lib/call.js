// What two PCs have to know about each other before their voices can go straight from one to the other.
// Browsers describe that in a long text. Only the few parts that differ travel over the street, as a
// "card", and the other side writes the rest of the text itself. So a friend can never slip anything else in.

export const MOST_CALLS = 6; // as many as there are neighbours
const MOST_WAYS = 6;
const KINDS = ['offer', 'answer'];
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);
const isWord = (text, least, most) => typeof text === 'string' && text.length >= least && text.length <= most && /^[A-Za-z0-9+/]+$/.test(text);

/** An address that a home PC can have. Never one that stands for this PC itself, or for many at once. */
function isAddress(ip) {
  if (typeof ip !== 'string') return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    const parts = ip.split('.').map(Number);
    return parts.every((n) => n <= 255) && parts[0] !== 0 && parts[0] !== 127 && parts[0] < 224;
  }
  if (!/^[0-9a-f:]{3,39}$/i.test(ip) || /:::|::.*::/.test(ip) || /^(::1?|ff.*)$/i.test(ip)) return false;
  const groups = ip.split(':');
  return groups.every((g) => g.length <= 4) && (ip.includes('::') ? groups.length <= 8 : groups.length === 8);
}

/** A way to reach a PC: `h` inside the home, `s` from the internet, then the address and the port. */
function cleanWay(way) {
  const [kind, ip, port, more] = typeof way === 'string' ? way.split(' ') : [];
  return more === undefined && ['h', 's'].includes(kind) && isAddress(ip) && /^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535 ? way : null;
}

/** `u` and `p` are the name and password of one connection, `f` the fingerprint of the key that locks it, `c` the ways to get there. */
export function cleanCard(card) {
  if (!card || !isWord(card.u, 4, 16) || !isWord(card.p, 22, 32) || typeof card.f !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(card.f) || !Array.isArray(card.c)) return null;
  const c = card.c.slice(0, MOST_WAYS);
  return c.length && c.every(cleanWay) ? { u: card.u, p: card.p, f: card.f, c } : null;
}

const toColons = (f) => [...atob(f)].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');
const fromColons = (hex) => btoa(String.fromCharCode(...hex.split(':').map((h) => parseInt(h, 16))));

/** Takes the card out of the browser's own text. Null when there is no way to reach this PC. */
export function readCard(sdp) {
  const one = (what) => sdp.match(new RegExp(`^a=${what}:(\\S+)`, 'm'))?.[1], print = sdp.match(/^a=fingerprint:sha-256 ([0-9A-F:]{95})/mi)?.[1];
  const ways = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gmi)].map(([, ip, port, kind]) => `${kind[0].toLowerCase()} ${ip} ${port}`);
  // The ways from the internet first, so they are never the ones that don't fit
  return print ? cleanCard({ u: one('ice-ufrag'), p: one('ice-pwd'), f: fromColons(print), c: [...new Set(ways)].filter(cleanWay).sort((a, b) => (b[0] > a[0] ? 1 : b[0] < a[0] ? -1 : 0)) }) : null;
}

/** The text for the browser, from a clean card: one voice, and one line for "my microphone is on". */
export function writeCard({ u, p, f, c }, kind) {
  const same = [`a=ice-ufrag:${u}`, `a=ice-pwd:${p}`, `a=fingerprint:sha-256 ${toColons(f)}`, `a=setup:${kind === 'offer' ? 'actpass' : 'active'}`];
  const ways = c.map((way, i) => {
    const [where, ip, port] = way.split(' ');
    return `a=candidate:${i + 1} 1 udp ${(where === 'h' ? 2122260223 : 1686052607) - i * 256} ${ip} ${port} typ ${where === 'h' ? 'host' : 'srflx raddr 0.0.0.0 rport 9'}`;
  });
  return ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0 1', 'a=msid-semantic: WMS',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'c=IN IP4 0.0.0.0', 'a=rtcp:9 IN IP4 0.0.0.0', ...same, 'a=mid:0', 'a=sendrecv', 'a=rtcp-mux', 'a=rtpmap:111 opus/48000/2', 'a=fmtp:111 minptime=10;useinbandfec=1;usedtx=1', ...ways, 'a=end-of-candidates',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...same, 'a=mid:1', 'a=sctp-port:5000', 'a=max-message-size:1024', ''].join('\r\n');
}

/** Several calls in one message, because the relay counts messages. They all have the same fingerprint. */
export const packCalls = (calls) => ({ f: calls[0]?.card.f, to: calls.map(({ id, kind, card, re }) => [id, KINDS.indexOf(kind), card.u, card.p, card.c, ...(re ? [re] : [])]) });

/** Never trust what comes in. Gives back the calls, or null if anything about them is wrong. */
export function cleanCalls(call) {
  if (!call || !Array.isArray(call.to) || !call.to.length || call.to.length > MOST_CALLS) return null;
  const calls = call.to.map((one) => {
    if (!Array.isArray(one)) return null;
    const [id, kind, u, p, c, re] = one, card = cleanCard({ u, p, f: call.f, c });
    // An answer says which offer it belongs to
    return card && isId(id) && (kind === 0 || kind === 1) && (kind === 1 ? isWord(re, 4, 16) : re === undefined) ? { id, kind: KINDS[kind], card, ...(re ? { re } : {}) } : null;
  });
  return calls.every(Boolean) ? calls : null;
}
