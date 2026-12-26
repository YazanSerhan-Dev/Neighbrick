// Turns raw numbers from the PC into a mood and a building height.

export const MAX_FLOORS = 34;
const HOLD_MS = 20_000;
const ASLEEP_AFTER_SECONDS = 10 * 60;

export const MOODS = ['calm', 'busy', 'gaming', 'asleep'];

/** Taller the longer the PC stays on: quick growth at first, then slower. */
export function floorsFor(uptimeSeconds) {
  const days = Math.max(0, uptimeSeconds) / 86_400;
  return Math.min(MAX_FLOORS, 5 + Math.floor(4 * Math.sqrt(days)));
}

export function looksLikeGaming({ foregroundGpu, fullScreen }) {
  if (foregroundGpu == null) return false;
  return foregroundGpu >= 50 || (fullScreen === true && foregroundGpu >= 25);
}

/** Remembers recent readings so one short spike doesn't change the mood. */
export function createMoodTracker() {
  let cpu = null;
  let gamingReadings = 0;
  let gamingUntil = 0;
  let busy = false;

  return function next(reading, now = Date.now()) {
    cpu = cpu == null ? reading.cpu : cpu * 0.6 + reading.cpu * 0.4;

    gamingReadings = looksLikeGaming(reading) ? gamingReadings + 1 : 0;
    if (gamingReadings >= 3) gamingUntil = now + HOLD_MS;

    // Different limits for starting and stopping, so it doesn't flip back and forth
    busy = cpu >= (busy ? 35 : 50);

    if (now < gamingUntil) return 'gaming';
    if (busy) return 'busy';
    if (reading.idleSeconds >= ASLEEP_AFTER_SECONDS && !reading.fullScreen) return 'asleep';
    return 'calm';
  };
}

/** The only things a neighbour would ever see. Nothing else may be added here lightly. */
export function publicView({ mood, floors }) {
  return { mood, floors };
}
