// Talking with each other in the living room. The sound goes straight from PC to PC and is encrypted on
// the way. The street carries only the few words that two PCs need to find each other.
import { readCard, writeCard } from '../lib/call.js';

const STUN = 'stun:stun.cloudflare.com:3478'; // tells a PC which address it has on the internet, and nothing else
const TIMES = {
  gather: 1500,     // how long to look for ways to reach this PC
  together: 300,    // calls within this time travel in one message
  patience: 12_000, // then a call has failed
  again: 10_000,    // after somebody hung up, or the line broke
  early: 20_000,    // a call can come before we know that the friend is there
  cross: 2000,      // two calls that meet on their way
  steady: 30_000,   // a line that held this long gets all its tries back
};
const TRIES = 3;
const LOUD = 0.012;     // louder than the noise that is left of a quiet room
const PAUSE = 400;      // people breathe between words
const HEAR = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };

/**
 * `send(calls)` hands calls to the street and says whether they went out. `changed()` is called when
 * something about the voices is different. Whoever comes in calls the friends who are there already. Of two who
 * see each other come in, the one with the smaller number calls, and also when a line broke.
 * The game has `lines` of its own next to the voice, for example { moves: { id: 1, ordered: false } }. Both sides
 * have to know them. `opened(friend, line)` and `heard(friend, line, text)` say what happens there.
 */
export function createVoice({ send, changed, media, Connection = globalThis.RTCPeerConnection, Sound = globalThis.AudioContext, Speaker = globalThis.Audio, Stream = globalThis.MediaStream, stun = STUN, times, lines = {}, opened, heard }) {
  const t = { ...TIMES, ...times };
  const peers = new Map(); // id -> what we know about the line to that friend
  let me = null, certificate = null, sound = null;
  let track = null, own = null, wanted = false; // the microphone. `own` measures how loud it is
  let post = new Map(), postTimer = null;
  const early = new Map();

  // The sound ------------------------------------------------------------------

  /** Lets a voice through to the speakers, from the left or the right, and measures it. */
  function connectSound(stream, aloud) {
    sound ??= new Sound();
    const source = sound.createMediaStreamSource(stream), meter = sound.createAnalyser(), wave = new Float32Array(1024);
    meter.fftSize = 1024;
    source.connect(meter);
    let pan = null, volume = null, speaker = null;
    if (aloud) {
      pan = sound.createStereoPanner(); volume = sound.createGain(); meter.connect(pan).connect(volume).connect(sound.destination);
      speaker = new Speaker(); speaker.muted = true; speaker.srcObject = stream; // Chromium brings no sound unless something plays it
    }
    let loudAt = -Infinity;
    return {
      loud(now) { meter.getFloatTimeDomainData(wave); let sum = 0; for (const v of wave) sum += v * v; if (Math.sqrt(sum / wave.length) > LOUD) loudAt = now; return now - loudAt < PAUSE; },
      from(side, loud) { pan?.pan.setTargetAtTime(side, sound.currentTime, 0.2); volume?.gain.setTargetAtTime(loud, sound.currentTime, 0.2); },
      stop() { source.disconnect(); meter.disconnect(); pan?.disconnect(); volume?.disconnect(); if (speaker) speaker.srcObject = null; },
    };
  }

  // The lines ------------------------------------------------------------------

  const sayMic = (peer) => { if (peer.channel?.readyState === 'open') peer.channel.send(track ? 'mic on' : 'mic off'); };

  function cut(peer) {
    clearTimeout(peer.timer);
    const { pc } = peer;
    peer.voice?.stop();
    Object.assign(peer, { pc: null, channel: null, more: null, sender: null, voice: null, on: false, mic: false, call: null });
    pc?.close();
  }

  /** The line broke, or a call got no answer. Whoever calls tries again, the other one waits for it. */
  function lost(peer, pause = t.again) {
    if (peer.on && performance.now() - peer.since > t.steady) peer.tries = 0;
    cut(peer);
    if (peer.tries >= TRIES) peer.failed = true;
    else if (me < peer.id) peer.timer = setTimeout(() => call(peer), pause);
    else peer.timer = setTimeout(() => { peer.failed = true; changed(); }, (t.patience + pause) * TRIES);
    changed();
  }

  async function open(peer) {
    cut(peer);
    certificate ??= Connection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' });
    peer.left = false;
    const mine = peer.turn = {}, key = await certificate;
    if (peer.turn !== mine || peers.get(peer.id) !== peer) return null;
    const pc = peer.pc = new Connection({ iceServers: [{ urls: stun }], certificates: [key], bundlePolicy: 'max-bundle' }), here = () => peer.pc === pc;
    const channel = peer.channel = pc.createDataChannel('talk', { negotiated: true, id: 0 });
    channel.onopen = () => { if (here()) sayMic(peer); };
    channel.onmessage = ({ data }) => { if (here() && ['mic on', 'mic off'].includes(data)) { peer.mic = data === 'mic on'; changed(); } };
    channel.onclose = () => { if (here()) { peer.left = true; lost(peer); } }; // they hung up
    peer.more = Object.fromEntries(Object.entries(lines).map(([name, how]) => {
      const line = pc.createDataChannel(name, { negotiated: true, ...how });
      line.onopen = () => { if (here()) opened?.(peer.id, name); };
      line.onmessage = ({ data }) => { if (here() && typeof data === 'string') heard?.(peer.id, name, data); };
      return [name, line];
    }));
    pc.onconnectionstatechange = () => {
      if (!here()) return;
      if (pc.connectionState === 'failed') lost(peer, 0);
      if (pc.connectionState !== 'connected' || peer.on) return;
      clearTimeout(peer.timer);
      peer.on = true; peer.failed = false; peer.since = performance.now();
      peer.voice = connectSound(new Stream([peer.receiver.track]), true); peer.voice.from(peer.side, peer.loud);
      changed();
    };
    peer.timer = setTimeout(() => { if (here()) lost(peer, 0); }, t.patience + t.gather);
    return { pc, here };
  }

  /** Waits until this PC knows how it can be reached. From the internet is enough, the rest comes sooner. */
  const gathered = (pc) => new Promise((done) => {
    const timer = setTimeout(done, t.gather), finish = () => { clearTimeout(timer); done(); };
    if (pc.iceGatheringState === 'complete') return finish();
    pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') finish(); };
    pc.onicecandidate = ({ candidate }) => { if (candidate?.type === 'srflx') setTimeout(finish, 100); };
  });

  function plug(peer, transceiver) {
    transceiver.direction = 'sendrecv';
    peer.sender = transceiver.sender; peer.receiver = transceiver.receiver;
    peer.sender.replaceTrack(track);
  }

  async function call(peer) {
    peer.tries++;
    try {
      const line = await open(peer);
      if (!line) return;
      plug(peer, line.pc.addTransceiver('audio', { direction: 'sendrecv' }));
      await line.pc.setLocalDescription();
      await gathered(line.pc);
      const card = line.here() && readCard(line.pc.localDescription.sdp);
      if (!card) return;
      peer.call = card.u; peer.calledAt = performance.now();
      hand({ id: peer.id, kind: 'offer', card });
    } catch { /* the timer tries again */ }
  }

  async function answer(peer, card) {
    peer.failed = false;
    try {
      const line = await open(peer);
      if (!line) return;
      await line.pc.setRemoteDescription({ type: 'offer', sdp: writeCard(card, 'offer') });
      if (!line.here()) return;
      plug(peer, line.pc.getTransceivers()[0]);
      await line.pc.setLocalDescription();
      await gathered(line.pc);
      const mine = line.here() && readCard(line.pc.localDescription.sdp);
      if (mine) hand({ id: peer.id, kind: 'answer', card: mine, re: card.u });
    } catch { /* they call again */ }
  }

  function hand(call) {
    post.set(call.id, call);
    postTimer ??= setTimeout(async () => { const calls = [...post.values()]; post = new Map(); postTimer = null; if (calls.length) send(calls); }, t.together);
  }

  // The microphone ---------------------------------------------------------------

  function silence() {
    track?.stop(); own?.stop();
    track = own = null;
    for (const peer of peers.values()) { peer.sender?.replaceTrack(null); sayMic(peer); }
  }

  return {
    /** Who can hear you: `id` is you, or null when you aren't there, and `friends` are the others who are. */
    update(id, friends) {
      const comesIn = id !== me;
      if (comesIn) {
        for (const peer of peers.values()) cut(peer);
        peers.clear(); post.clear(); early.clear();
        if (track || wanted) { wanted = false; silence(); }
        me = id;
        if (me === null) { certificate = null; sound?.close(); sound = null; }
        changed();
      }
      if (me === null) return;
      for (const [other, peer] of peers) if (!friends.includes(other)) { peers.delete(other); post.delete(other); cut(peer); changed(); }
      for (const other of friends) {
        if (peers.has(other) || other === me) continue;
        const peer = { id: other, tries: 0, side: 0, loud: 1, on: false, mic: false, failed: false };
        peers.set(other, peer);
        const before = early.get(other); early.delete(other);
        if (before && performance.now() - before.at < t.early) answer(peer, before.card);
        else if (me < other || comesIn) call(peer);
        else peer.timer = setTimeout(() => { peer.failed = true; changed(); }, (t.patience + t.again) * TRIES);
        changed();
      }
    },
    /** A friend's PC wants to connect to this one, or answers. */
    hear({ from, kind, card, re }) {
      const peer = peers.get(from);
      if (me === null) return;
      if (!peer) { if (kind === 'offer') early.set(from, { card, at: performance.now() }); return; }
      if (kind === 'offer') {
        // Both called at the same time: the call of the smaller number counts, on both PCs
        if (me < from && peer.call && !post.has(from) && performance.now() - peer.calledAt < t.cross) return;
        post.delete(from); answer(peer, card);
      }
      else if (peer.call && re === peer.call && peer.pc?.signalingState === 'have-local-offer') { peer.call = null; peer.pc.setRemoteDescription({ type: 'answer', sdp: writeCard(card, 'answer') }).catch(() => lost(peer)); }
    },
    /** Turns the microphone on or off. Off means that Windows takes it away from the app. Gives back 'on', 'off' or what is wrong. */
    async mic(on) {
      wanted = on && me !== null;
      if (!wanted) { silence(); changed(); return 'off'; }
      if (track) return 'on';
      let fresh;
      try { fresh = await media.getUserMedia({ audio: HEAR, video: false }); } catch (error) {
        wanted = false;
        return { NotFoundError: 'none', NotReadableError: 'taken' }[error?.name] ?? 'refused';
      }
      const [found] = fresh.getAudioTracks();
      if (!wanted || track) { found.stop(); return track ? 'on' : 'off'; }
      track = found; own = connectSound(fresh, false);
      track.onended = () => { if (track === found) { wanted = false; silence(); changed(); } }; // somebody pulled the plug
      for (const peer of peers.values()) { peer.sender?.replaceTrack(track); sayMic(peer); }
      changed();
      return 'on';
    },
    get micOn() { return track !== null; },
    get there() { return me !== null; },
    /** From where a friend's voice comes: -1 is left, 1 is right. And how loud it is, from 0 to 1. */
    from(id, side, loud = 1) { const peer = peers.get(id); if (peer && Math.abs(peer.side - side) + Math.abs(peer.loud - loud) > 0.02) { Object.assign(peer, { side, loud }); peer.voice?.from(side, loud); } },
    /**
     * Says something on one of the game's lines, to one friend or to everybody. Whatever doesn't get through is lost.
     * On a line without an order only the newest thing matters, so nothing waits there behind older things.
     */
    tell(line, text, id = null) {
      for (const peer of id === null ? peers.values() : [peers.get(id)]) { const to = peer?.more?.[line]; if (to?.readyState === 'open' && to.bufferedAmount < (lines[line].ordered === false ? 400 : 60_000)) try { to.send(text); } catch { /* it closed just now */ } }
    },
    /** How it is with a friend: 'on', 'calling', 'failed' or 'left', or null when they can't hear you, and whether their microphone is on. */
    with(id) { const peer = peers.get(id); return { line: !peer ? null : peer.on ? 'on' : peer.failed ? 'failed' : peer.left ? 'left' : 'calling', mic: peer?.mic === true }; },
    /** Who is saying something right now. Null stands for you. */
    speaking(now = performance.now()) {
      const all = [...peers].filter(([, p]) => p.on && p.mic && p.voice.loud(now)).map(([id]) => id);
      if (own?.loud(now)) all.push(null);
      return all;
    },
  };
}
