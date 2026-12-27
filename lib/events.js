// Turns trouble with the PC into things that happen at your own building.
// None of this is ever sent to neighbours.

const GB = 2 ** 30;
const HOT_AT = 85, COOL_AT = 80;           // degrees, for the graphics card
const HOT_FOR_MS = 20_000, COOL_FOR_MS = 10_000;
const AFTER_FIRE_MS = 10 * 60_000;         // how long the fire engine stays
const OFFLINE_FOR_MS = 15_000;
const FAST = 1_500_000, SLOW = 750_000;    // bytes per second
const FAST_FOR_MS = 30_000, SLOW_FOR_MS = 20_000;

/** What the events look like, for trying them out. */
export const EXAMPLE_EVENTS = {
  heat: { kind: 'heat', level: 2, part: 'graphics', degrees: 88 },
  space: { kind: 'space', level: 2, disk: 'C', free: 9 * GB, size: 476 * GB },
  battery: { kind: 'battery', level: 2, percent: 9 },
  offline: { kind: 'offline', level: 1 },
  delivery: { kind: 'delivery', level: 1, bytes: 14 * GB },
};

/** 0 is fine, 1 is almost full, 2 is nearly nothing left. `was` keeps it from flipping back and forth. */
export function fullness({ free, size }, was = 0) {
  if (!(size >= 20 * GB) || !(free >= 0)) return 0; // small recovery disks are always full
  const share = free / size, slack = (level) => (was >= level ? 1.2 : 1);
  if (share < 0.15 && (share < 0.03 * slack(2) || free < 5 * GB * slack(2))) return 2;
  return share < 0.1 * slack(1) && free < 60 * GB * slack(1) ? 1 : 0;
}

/** True once something has been the case for a while without a break. */
function lasting(ms) {
  let since = null;
  return (is, now) => {
    if (!is) since = null; else since ??= now;
    return since !== null && now - since >= ms;
  };
}

export function createEvents() {
  const isHot = lasting(HOT_FOR_MS), isCool = lasting(COOL_FOR_MS), isOffline = lasting(OFFLINE_FOR_MS);
  const isFast = lasting(FAST_FOR_MS), isSlow = lasting(SLOW_FOR_MS);
  const levels = {};
  let fire = null, delivery = null, counted = null;

  function heat({ graphics = null, graphicsSlowed = false, processorSlowed = false } = {}, now) {
    const hot = graphics >= HOT_AT || graphicsSlowed || processorSlowed;
    if (isHot(hot, now) && fire?.level !== 2) fire = { kind: 'heat', level: 2, part: graphics >= HOT_AT || graphicsSlowed ? 'graphics' : 'processor', degrees: fire?.degrees ?? null };
    if (!fire) return null;
    if (fire.part === 'graphics' && graphics !== null) fire.degrees = Math.max(fire.degrees ?? 0, graphics);
    if (isCool(!hot && !(graphics >= COOL_AT), now) && fire.level === 2) { fire.level = 1; fire.until = now + AFTER_FIRE_MS; }
    if (fire.level === 1 && now >= fire.until) fire = null;
    return fire && { kind: fire.kind, level: fire.level, part: fire.part, degrees: fire.degrees };
  }

  /** The disk that needs it most, unless you said it can stay like that. */
  function space(disks, left) {
    let worst = null;
    for (const { name, free, size } of disks ?? []) {
      const level = levels[name] = fullness({ free, size }, levels[name]);
      if (level > (left[name] ?? 0) && (!worst || level > worst.level || (level === worst.level && free / size < worst.free / worst.size))) worst = { kind: 'space', level, disk: name, free, size };
    }
    return worst;
  }

  function battery(state) {
    if (!state || state.plugged || !(state.percent <= 20)) return null;
    return { kind: 'battery', level: state.percent <= 10 ? 2 : 1, percent: state.percent };
  }

  function download(speed, received, now) {
    if (speed == null || received == null) { delivery = counted = null; isFast(false, now); return null; }
    // The counter starts again when the PC changes to another network
    const more = counted === null ? 0 : Math.max(0, received - counted);
    counted = received;
    if (speed >= FAST || delivery) delivery = { bytes: (delivery?.bytes ?? 0) + more, big: delivery?.big ?? false };
    // Videos come in short bursts. Only something big keeps going without a break.
    if (isFast(speed >= FAST, now)) delivery.big = true;
    if (delivery && !delivery.big && speed < FAST) delivery = null;
    if (isSlow(speed < SLOW, now) && delivery) { const { bytes } = delivery; delivery = null; return { done: bytes }; }
    return delivery?.big ? { kind: 'delivery', level: 1, bytes: delivery.bytes } : null;
  }

  return {
    /**
     * `left` says which disks you want left alone, by name, and up to which level.
     * Gives what is happening now, and how much came in when a delivery has just ended.
     */
    next({ heat: warmth, disks, battery: power, online, networkBytesPerSecond, receivedPerSecond, received }, left = {}, now = Date.now()) {
      const incoming = download(receivedPerSecond, received, now);
      // Windows can be wrong about this, but traffic can't
      const offline = isOffline(online === false && !(networkBytesPerSecond > 20_000), now);
      const list = [heat(warmth, now), space(disks, left), battery(power), offline ? { kind: 'offline', level: 1 } : null, incoming?.kind ? incoming : null];
      return { events: list.filter(Boolean), delivered: incoming?.done ?? null, levels: { ...levels } };
    },
  };
}
