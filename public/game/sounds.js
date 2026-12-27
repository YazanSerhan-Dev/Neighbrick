// Every sound of the game, made from scratch. There are no recordings.
import { createMusic } from '../music.js';

export function createSounds() {
  let audio = null, main = null, record = null, music = null, noise = null, on = true, playing = false; const ear = { p: [0, 1.5, 0], yaw: 0 };

  function start() {
    if (audio) { audio.resume(); return; } audio = new AudioContext(); main = audio.createDynamicsCompressor(); const all = audio.createGain(); all.gain.value = 0.8; main.connect(all).connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    record = place([2.16, 0.8, 0.24], 1); music = createMusic({ audio, out: record.input }); if (playing) music.play(true);
  }
  /** How loud something is where you stand, and from which side it comes. */
  const heard = (p) => { const x = p[0] - ear.p[0], z = p[2] - ear.p[2], far = Math.hypot(x, p[1] - ear.p[1], z), side = far < 0.3 ? 0 : (z * Math.sin(ear.yaw) - x * Math.cos(ear.yaw)) / far; return { loud: 1 / (1 + (far / 2.4) ** 2), side: side * 0.75 }; };
  function place(p, much) { const gain = audio.createGain(), pan = audio.createStereoPanner(), h = heard(p); gain.gain.value = h.loud * much; pan.pan.value = h.side; gain.connect(pan).connect(main); return { input: gain, p, much, gain, pan }; }

  // Two kinds of sound are enough for everything: a tone, and noise through a filter
  const tone = (to, at, { from, end = from, time, type = 'sine', loud = 0.3, rise = 0.004 }) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + time); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(to); o.start(t); o.stop(t + time + 0.02); };
  const hiss = (to, at, { from, end = from, time, loud = 0.3, q = 1, type = 'bandpass', rise = 0.002 }) => { const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + at; s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(end, t + time); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + time); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.8); s.stop(t + time + 0.02); };
  const SOUNDS = {
    step: (o, k) => { hiss(o, 0, { from: 260 + 90 * Math.random(), end: 120, time: 0.09, loud: 0.34 * k, type: 'lowpass' }); hiss(o, 0.01, { from: 1500, time: 0.03, loud: 0.035 * k }); },
    land: (o) => { hiss(o, 0, { from: 300, end: 70, time: 0.16, loud: 0.7, type: 'lowpass' }); },
    slap: (o) => { hiss(o, 0, { from: 2300, end: 900, time: 0.075, loud: 1.5, q: 0.7 }); hiss(o, 0, { from: 5200, time: 0.03, loud: 0.7 }); tone(o, 0, { from: 210, end: 80, time: 0.1, loud: 0.6 }); },
    swish: (o) => hiss(o, 0, { from: 500, end: 1700, time: 0.17, loud: 0.17, q: 1.6, rise: 0.06 }),
    oof: (o) => { tone(o, 0.03, { from: 330, end: 120, time: 0.24, type: 'triangle', loud: 0.32, rise: 0.02 }); for (let i = 0; i < 4; i++) tone(o, 0.12 + i * 0.09, { from: 900 + (i % 2) * 260, time: 0.12, loud: 0.05 }); },
    thump: (o) => { hiss(o, 0, { from: 420, end: 90, time: 0.17, loud: 1, type: 'lowpass' }); hiss(o, 0, { from: 1400, time: 0.05, loud: 0.12 }); },
    take: (o) => hiss(o, 0, { from: 700, end: 1300, time: 0.09, loud: 0.16 }), pop: (o) => tone(o, 0, { from: 500 + Math.random() * 400, end: 900, time: 0.05, loud: 0.12 }),
    click: (o) => { hiss(o, 0, { from: 3200, time: 0.018, loud: 0.5 }); hiss(o, 0.035, { from: 2200, time: 0.014, loud: 0.3 }); }, sit: (o) => hiss(o, 0, { from: 380, end: 160, time: 0.22, loud: 0.4, type: 'lowpass', rise: 0.03 }),
    open: (o) => { hiss(o, 0, { from: 1900, time: 0.03, loud: 0.4 }); tone(o, 0.06, { from: 170, end: 240, time: 0.34, type: 'sawtooth', loud: 0.018, rise: 0.08 }); hiss(o, 0.05, { from: 480, end: 700, time: 0.36, loud: 0.05, q: 6, rise: 0.1 }); },
    shut: (o) => { hiss(o, 0.2, { from: 260, end: 70, time: 0.2, loud: 1, type: 'lowpass' }); hiss(o, 0.21, { from: 2100, time: 0.025, loud: 0.35 }); },
    knock: (o) => { for (const t of [0, 0.17, 0.34]) { hiss(o, t, { from: 420, end: 200, time: 0.07, loud: 1.3, q: 2 }); tone(o, t, { from: 190, end: 120, time: 0.07, loud: 0.4 }); } }, locked: (o) => { for (const t of [0, 0.09]) hiss(o, t, { from: 1100, end: 700, time: 0.04, loud: 0.5, q: 3 }); },
    bell: (o) => { for (const [t, f] of [[0, 659], [0.42, 523]]) for (const [k, l] of [[1, 0.3], [2.01, 0.1], [3.98, 0.04]]) tone(o, t, { from: f * k, time: 1.3 / k + 0.2, loud: l }); }, purr: (o) => { for (let i = 0; i < 34; i++) hiss(o, i * 0.045 + (i > 16 ? 0.12 : 0), { from: 150 + (i > 16 ? 30 : 0), time: 0.04, loud: 0.35, type: 'lowpass' }); tone(o, 0, { from: 560, end: 420, time: 0.35, type: 'triangle', loud: 0.07, rise: 0.1 }); },
    good: (o) => { tone(o, 0, { from: 660, time: 0.09, type: 'square', loud: 0.05 }); tone(o, 0.08, { from: 990, time: 0.14, type: 'square', loud: 0.05 }); }, blip: (o) => tone(o, 0, { from: 520, end: 620, time: 0.06, type: 'square', loud: 0.045 }), bad: (o) => tone(o, 0, { from: 320, end: 70, time: 0.55, type: 'square', loud: 0.06 }), best: (o) => [523, 659, 784, 1047].forEach((f, i) => tone(o, i * 0.11, { from: f, time: 0.2, type: 'square', loud: 0.05 })),
    note: (o) => { tone(o, 0, { from: 880, time: 0.12, loud: 0.08 }); tone(o, 0.09, { from: 1175, time: 0.18, loud: 0.08 }); },
  };
  return {
    start, /** Where you are, and which way you look. */ listen(p, yaw) { ear.p = p; ear.yaw = yaw; if (record) { const h = heard(record.p); record.gain.gain.setTargetAtTime(h.loud * record.much, audio.currentTime, 0.1); record.pan.pan.setTargetAtTime(h.side, audio.currentTime, 0.1); } },
    play(name, p = null, much = 1) { if (!audio || !on || audio.state !== 'running') return; const o = p ? place(p, 1).input : main; SOUNDS[name](o, much); },
    record(want) { playing = want; music?.play(want && on); }, set on(v) { on = v; music?.play(playing && on); }, get on() { return on; },
    heard, quiet() { audio?.suspend(); }, NAMES: Object.keys(SOUNDS),
  };
}
