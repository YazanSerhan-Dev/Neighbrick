// A small looping chiptune, made from scratch in the browser.
const BASS = [45, 45, 57, 45, 41, 41, 53, 41, 48, 48, 60, 48, 43, 43, 55, 43];
const LEAD = [69, 72, 76, 72, 69, 72, 77, 72, 67, 72, 76, 79, 67, 71, 74, 71];
const STEP = 60 / 112 / 2;

/** The game gives it a sound card and a place of its own, everybody else gets the speakers. */
export function createMusic({ audio = null, out = null } = {}) {
  let volume = null, timer = null, nextAt = 0, step = 0;

  function note(midi, at, length, type, loudness) {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(loudness, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(volume);
    osc.start(at);
    osc.stop(at + length);
  }

  function schedule() {
    // After a pause, continue from now instead of rushing through missed notes
    nextAt = Math.max(nextAt, audio.currentTime + 0.05);
    while (nextAt < audio.currentTime + 1.5) {
      const i = step % 16;
      note(BASS[i], nextAt, STEP * 0.9, 'triangle', 0.5);
      if (i % 2 === 0 || step % 32 > 15) note(LEAD[i], nextAt, STEP * 0.7, 'square', 0.09);
      nextAt += STEP;
      step++;
    }
  }

  return {
    /** Must first be called from a click, because browsers block sound before that. */
    unlock() {
      audio ??= new AudioContext();
      audio.resume();
    },
    play(on) {
      if (!audio || on === (timer !== null)) return;
      if (on) {
        volume = audio.createGain();
        volume.gain.value = 0.18;
        volume.connect(out ?? audio.destination);
        nextAt = 0;
        schedule();
        timer = setInterval(schedule, 400);
      } else {
        clearInterval(timer);
        timer = null;
        volume.gain.setTargetAtTime(0, audio.currentTime, 0.1);
      }
    },
  };
}
