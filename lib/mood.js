// Turns raw numbers from the PC into a mood.
import { cleanColor, cleanParts } from './life.js';

const HOLD_MS = 20_000;
const ASLEEP_AFTER_SECONDS = 10 * 60;
const FILM_SECONDS = 3 * 60 * 60; // nobody touches anything during a film, but after this long it plays for itself
const TALK_SECONDS = 60 * 60;     // or while they listen to friends in the living room

export const MOODS = ['calm', 'busy', 'gaming', 'asleep'];

/** Is someone at the PC? A film counts too, and friends who talk to them. */
export const isHere = ({ idleSeconds, fullScreen, watching, listening }) => idleSeconds < ASLEEP_AFTER_SECONDS || fullScreen === true || (watching === true && idleSeconds < FILM_SECONDS) || (listening === true && idleSeconds < TALK_SECONDS);

/** `room` is the kind of app in front, if it is known. A film or a drawing can use a lot of graphics power too. */
export function looksLikeGaming({ foregroundGpu, fullScreen, room, launcher, idleSeconds }) {
  if (room && (room !== 'arcade' || launcher)) return false;
  if (room === 'arcade' && idleSeconds < ASLEEP_AFTER_SECONDS) return true;
  if (foregroundGpu == null) return false;
  return foregroundGpu >= 50 || (fullScreen === true && foregroundGpu >= 25);
}

/** Remembers recent readings so one short spike doesn't change the mood. */
export function createMoodTracker() {
  let cpu = null;
  let gamingReadings = 0;
  let gamingUntil = 0;
  let busy = false;

  function next(reading, now = Date.now()) {
    cpu = cpu == null ? reading.cpu : cpu * 0.6 + reading.cpu * 0.4;

    gamingReadings = looksLikeGaming(reading) ? gamingReadings + 1 : 0;
    if (gamingReadings >= 3) gamingUntil = now + HOLD_MS;

    // Different limits for starting and stopping, so it doesn't flip back and forth
    busy = cpu >= (busy ? 35 : 50);

    if (now < gamingUntil) return 'gaming';
    if (busy) return 'busy';
    if (!isHere(reading)) return 'asleep';
    return 'calm';
  }
  /** The game is over for sure, so there is nothing to wait for. */
  next.gameOver = () => { gamingReadings = gamingUntil = 0; };
  return next;
}

/** The only things a neighbour would ever see. Nothing else may be added here lightly. */
export function publicView({ mood, floors, parts, color }) {
  return { mood, floors, parts: cleanParts(parts), color: cleanColor(color) };
}
