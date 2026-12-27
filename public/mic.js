// The microphone button, and everything the room shows about voices: who can hear you, who has the
// microphone on and who is talking right now.
import { createVoice } from './voice.js';

const $ = (id) => document.getElementById(id);
const NOTE_MS = 12_000, LOOK_MS = 100, TELL_MS = 20_000;
const WIDE = 0.5; // how far to the side a voice comes from, at the edge of the living room
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const nameOf = (who) => who.name || 'A neighbour';

/** Up from the desk and really there, so they can talk. */
export const isWithUs = ({ hang, away, mood }) => hang === true && !away && !['asleep', 'off'].includes(mood);

const WRONG = {
  none: 'No microphone found. Plug one in and try again.',
  taken: 'Another app is holding on to the microphone. Close it and try again.',
  refused: 'Windows doesn’t let the app use the microphone. Look in the Windows settings under Privacy & security, Microphone.',
};

/** What you should know about the voices. `deaf` are the friends who are there but can't hear you. */
export function voiceNote({ wrong, micOn, failed, deaf }) {
  if (wrong) return WRONG[wrong];
  if (failed.length) return `No voice with ${list(failed)}. Your internet connections can’t reach each other.`;
  if (micOn && deaf.length) return `${list(deaf)} can’t hear you yet. Voice isn’t turned on there.`;
  return '';
}

/** Which small picture belongs next to a name. Null when you aren't on the line yourself. */
export function signFor({ there, own, micOn, line, mic }) {
  if (!there || line === 'left') return null;
  if (own) return micOn ? 'on' : 'off';
  return { on: mic ? 'on' : 'off', calling: 'calling' }[line] ?? 'deaf';
}

export function createMic() {
  const button = $('mic'), ask = $('voice-ask'), note = $('voice-note');
  let data = null, residents = new Map(), wrong = null, turnOn = false, said = '', noteTimer = null, looking = null;
  const told = { me: -Infinity, friend: -Infinity };
  const voice = createVoice({ media: navigator.mediaDevices, send: (calls) => window.pc.call(calls), changed: refresh });

  function refresh() {
    if (!data) return;
    const { micOn, there } = voice, others = data.neighbours.filter(isWithUs);
    button.classList.toggle('on', micOn);
    button.setAttribute('aria-pressed', String(micOn));
    button.title = micOn ? 'Turn your microphone off' : 'Talk to the others';
    button.setAttribute('aria-label', button.title);
    button.querySelector('use').setAttribute('href', micOn ? '#mic-on' : '#mic-off');
    window.pc.micIs(micOn);
    for (const r of residents.values()) {
      const { own } = r.who, sign = isWithUs(r.who) ? signFor({ there, own, micOn, ...(own ? {} : voice.with(r.who.id)) }) : null, icon = r.head.querySelector('svg');
      icon.toggleAttribute('hidden', sign === null);
      if (sign) icon.firstChild.setAttribute('href', { on: '#mic-on', deaf: '#deaf' }[sign] ?? '#mic-off');
      r.head.classList.toggle('calling', sign === 'calling');
      r.head.classList.toggle('muted', sign === 'off' || sign === 'deaf');
      if (sign !== 'on') quiet(r);
    }
    const lines = there ? others.map((who) => ({ who, ...voice.with(who.id) })) : [], failed = lines.filter((l) => l.line === 'failed').map((l) => nameOf(l.who));
    tell(voiceNote({ wrong, micOn, failed, deaf: lines.filter((l) => l.line === null).map((l) => nameOf(l.who)) }));
    if (there && !looking) looking = setInterval(look, LOOK_MS); else if (!there && looking) { clearInterval(looking); looking = null; for (const r of residents.values()) { quiet(r); r.player?.actor.speak(null); } }
  }

  /** A note goes away by itself, and doesn't come back until there is something else to say. */
  function tell(text) {
    if (text === said) return;
    said = text; clearTimeout(noteTimer);
    note.textContent = text; note.hidden = !text;
    if (text) noteTimer = setTimeout(() => { note.hidden = true; if (wrong) { wrong = null; said = ''; } }, NOTE_MS);
  }

  /** The name above the head lights up, or the one in the corner while they are still on their way. */
  const light = (r, talks) => { r.head.classList.toggle('talks', talks); r.tag.classList.toggle('talks', talks && r.head.hidden); };
  const quiet = (r) => light(r, false);

  /** Who is talking? Their name lights up, and they move their mouth. */
  function look() {
    const now = performance.now(), loud = voice.speaking(now);
    for (const r of residents.values()) {
      const { own, id } = r.who, onLine = isWithUs(r.who) && (own || voice.with(id).line === 'on'), talks = onLine && loud.includes(own ? null : id);
      light(r, talks);
      r.player?.actor.speak(onLine ? talks : null);
    }
    for (const [who, talks] of [['me', loud.includes(null)], ['friend', loud.some((id) => id !== null)]]) if (talks && now - told[who] > TELL_MS) { told[who] = now; window.pc.talking(who); }
  }

  async function turn(on) {
    wrong = null;
    const answer = await voice.mic(on);
    if (answer in WRONG) { wrong = answer; said = ''; }
    refresh();
  }

  button.addEventListener('click', () => {
    if (data.me.voice) turn(!voice.micOn); else { ask.hidden = !ask.hidden; }
  });
  $('voice-yes').addEventListener('click', () => { ask.hidden = true; turnOn = true; window.pc.useVoice(true); });
  $('voice-no').addEventListener('click', () => { ask.hidden = true; });
  window.pc.onCall((call) => voice.hear(call));
  window.pc.onQuiet(() => turn(false));

  return {
    show(next, all) {
      data = next; residents = all;
      const me = data.me.voice && data.me.id && isWithUs(data.me) ? data.me.id : null;
      button.hidden = !isWithUs(data.me) || data.neighbours.length === 0;
      if (button.hidden || data.me.voice) ask.hidden = true;
      if (button.hidden) turnOn = false;
      voice.update(me, data.neighbours.filter((n) => n.voice && isWithUs(n)).map((n) => n.id));
      if (turnOn && me) { turnOn = false; turn(true); }
      refresh();
    },
    /** Voices come from where people are. `at` goes from 0 to 1 across the living room. */
    from(id, at) { voice.from(id, (at * 2 - 1) * WIDE); },
    get asks() { return !ask.hidden; },
  };
}
