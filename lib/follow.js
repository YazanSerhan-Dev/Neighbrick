// Where a friend is right now, moving smoothly, although their messages come late, uneven or not at all.
// We look a little into the past, so there is nearly always a next place to walk to. How far depends on the line.
const REMEMBER = 4000;      // milliseconds of messages that say how even the line is
const MOST_BEHIND = 500;    // never look further back than this, however bad the line is
const MOST_AHEAD = 0.15;    // seconds that somebody goes on walking when no news comes
const JUMP = 2.5;           // metres. Nobody walks that far between two messages, so they went through the menu or sat down

const mix = (a, b, k) => a + (b - a) * k;
const turn = (a, b) => ((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

/** `clear(from, to)` says how much of the way is free, from 0 to 1, when we have to guess. */
export function createFollower({ clear = () => 1 } = {}) {
  let path = [], gaps = [], clock = null, off = [0, 0, 0], heard = -Infinity, before = null;

  /** The place at a time of their clock. */
  function sample(at) {
    let i = path.length - 1; while (i > 0 && path[i].at > at) i--;
    const a = path[i], b = path[i + 1];
    if (!b || at <= a.at) {
      const late = Math.max(0, at - a.at) / 1000, ahead = b || a.seat >= 0 ? 0 : MOST_AHEAD * (1 - Math.exp(-late / MOST_AHEAD));
      let to = [a.x + a.vx * ahead, a.y, a.z + a.vz * ahead];
      if (ahead > 0 && (a.vx || a.vz)) { const k = clear([a.x, a.y, a.z], to); to = [mix(a.x, to[0], k), a.y, mix(a.z, to[2], k)]; }
      const still = Math.exp(-Math.max(0, late - 0.1) * 8); // nobody runs on the spot
      return { ...a, x: to[0], y: to[1], z: to[2], vx: a.vx * still, vz: a.vz * still, vy: 0, moveT: a.moveT + late };
    }
    const k = (at - a.at) / (b.at - a.at), far = Math.hypot(b.x - a.x, b.z - a.z) > JUMP + Math.hypot(a.vx, a.vz) * (b.at - a.at) / 600; // a car gets further
    if (far) return { ...a, vy: 0, moveT: a.moveT + (at - a.at) / 1000 };
    return {
      ...a, x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: a.yaw + turn(a.yaw, b.yaw) * k,
      look: [mix(a.look[0], b.look[0], k), mix(a.look[1], b.look[1], k)], vx: mix(a.vx, b.vx, k), vz: mix(a.vz, b.vz, k),
      vy: (b.y - a.y) / Math.max(0.02, (b.at - a.at) / 1000), moveT: a.moveT + (at - a.at) / 1000,
    };
  }

  /** How far behind their clock we have to look, so that nearly every message is here in time. */
  function behind() {
    const sorted = gaps.map((g) => g.gap).sort((a, b) => a - b), most = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.96))];
    const steps = path.slice(-12).map((m, i, all) => (i ? m.at - all[i - 1].at : 0)).slice(1).sort((a, b) => a - b), step = Math.min(200, steps[Math.floor(steps.length * 0.75)] ?? 60);
    return Math.min(most + step + 12, sorted[0] + MOST_BEHIND);
  }

  function forget() { path = []; gaps = []; clock = null; off = [0, 0, 0]; heard = -Infinity; before = null; }

  return {
    /** A new line to them: their clock may have started again. */
    forget,
    /** What they said about where they are. `now` is our own clock in milliseconds. */
    hear(m, now) {
      if (path.length && m.at < path.at(-1).at - REMEMBER) forget(); // they started again
      heard = now;
      gaps.push({ at: now, gap: now - m.at }); while (gaps.length > 1 && (gaps[0].at < now - REMEMBER || gaps.length > 240)) gaps.shift();
      const last = path.at(-1); if (last && m.at === last.at) return;
      const was = clock !== null && path.length ? sample(clock) : null;
      let i = path.length; while (i > 0 && path[i - 1].at > m.at) i--; // a message can overtake another one
      if (i > 0 && path[i - 1].at === m.at) return;
      path.splice(i, 0, m); if (path.length > 90) path.shift();
      if (!was) return;
      // What we showed was a guess. Go on from there and walk over to the right place, instead of jumping
      const is = sample(clock), d = [was.x - is.x, was.y - is.y, was.z - is.z];
      off = off.map((v, k) => v + d[k]); if (Math.hypot(...off) > JUMP) off = [0, 0, 0];
    },
    get heard() { return heard; },
    /** The time on their clock that we show right now. */
    get time() { return clock; },
    /** The newest place we know of, without any smoothing. */
    get newest() { return path.at(-1) ?? null; },
    /** How many milliseconds ago it was, what we show. */
    get delay() { return clock === null || !gaps.length ? 0 : before - clock - Math.min(...gaps.map((g) => g.gap)); },
    /** Where to draw them at this moment. */
    at(now) {
      if (!path.length) return null; const want = now - behind(), dt = before === null ? 0 : Math.max(0, now - before); before = now;
      // Time runs a little faster or slower for them, until we are as far behind as we want to be. Nobody sees that
      if (clock === null || Math.abs(want - clock - dt) > 1200) { clock = want; off = [0, 0, 0]; } else clock += dt * (1 + Math.max(-0.2, Math.min(0.25, (want - clock - dt) / 500)));
      while (path.length > 3 && path[2].at <= clock) path.shift();
      const p = sample(clock), k = Math.exp(-dt * 0.009); off = off.map((v) => (Math.abs(v) < 1e-4 ? 0 : v * k));
      return { ...p, x: p.x + off[0], y: p.y + off[1], z: p.z + off[2] };
    },
  };
}
