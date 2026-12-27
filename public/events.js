// Draws trouble with the PC at your own building. lib/events.js decides what counts as trouble.
// Same coordinates as building.js: "a" runs down-right, "b" runs down-left, "z" is up.

export const PARK_AT = -6;     // where the fire engine and the lorry stop on the left road
export const CRANE_ROOM = 46;  // how far the crane reaches above the roof
const WALL = 22, BARRIER_AT = -26;
const BURNING = [[6, 33], [14, 33], [6, 41], [14, 25]]; // windows beside the arcade sign: place on the wall, height
const HOSE = [2, 30, 6], FLAMES = [11, WALL, 36];

// a, b, z, what it is, and from which level it lies there. Back to front.
const RUBBISH = [
  [-19, 25, 0, 'dark', 2], [-10, 25, 0, 'dark', 1], [-1, 25, 0, 'green', 2], [-14, 25, 6, 'green', 2], [-5, 25, 6, 'dark', 2], [-9, 26, 12, 'dark', 2],
  [-16, 29, 0, 'green', 1], [-7, 29, 0, 'dark', 1], [2, 29, 0, 'dark', 2], [7, 29, 0, 'box', 2], [-1, 30, 0, 'box', 1],
];
// Light edge, bag, shaded side, dark rim, and the string it is tied with
const BAG = ['..b..b..', '...tt...', '..lbbs..', '.lbbbbs.', 'lbbbbbbs', 'lbbbbbss', 'obbbbsso', '.oooooo.'];
const BAGS = {
  dark: { l: '#74728f', b: '#45435a', s: '#34324a', o: '#211f2e', t: '#e2574c' },
  green: { l: '#8fb09a', b: '#587a68', s: '#43604f', o: '#283b34', t: '#e9c46a' },
};

// The crane's round trip: moment, place along the arm, and height (0 on the lorry, 1 on the roof, 2 up high)
const TRIP = [[0, 38, 0], [0.1, 38, 0], [0.35, 38, 2], [0.55, 6, 2], [0.66, 6, 1], [0.72, 6, 1], [0.8, 6, 2], [0.93, 38, 2], [1, 38, 0]];

/** Bodies of the vehicles. `put` draws a box from the back to the front of the vehicle. */
export const VEHICLES = {
  engine(put, c, time) {
    const red = [c('#d8483e'), c('#c23b34'), c('#962c2c')], white = [c('#f6ead8'), c('#f6ead8'), c('#cdb79f')], dark = [c('#2c2b38'), c('#2c2b38'), c('#24232f')];
    put(-11, 11, 0, 1, 0, dark);
    put(-11, 11, 1, 2, 0, red);
    put(-11, 11, 3, 1, 0, white);
    put(-11, 11, 4, 3, 0, red);
    put(4, 10, 7, 3, 0, [red[0], c('#a9cdd3'), c('#7fa6b3')]);
    put(-10, 3, 7, 1, 2, [c('#c9c7d2'), c('#a3a1b0'), c('#7d7b8c')]);
    const left = Math.floor(time / 450) % 2 === 0;
    put(6, 7, 10, 2, 0.5, left ? ['#7fc8ff', '#7fc8ff', '#4f9fe0'] : dark);
    put(8, 9, 10, 2, 0.5, left ? dark : ['#7fc8ff', '#7fc8ff', '#4f9fe0']);
  },
  van(put, c) {
    const dark = [c('#2c2b38'), c('#2c2b38'), c('#24232f')], cream = [c('#f6ead8'), c('#f6ead8'), c('#cdb79f')];
    put(-9, 9, 0, 1, 0, dark);
    put(-9, 9, 1, 3, 0, [c('#5fa8a0'), c('#5fa8a0'), c('#468d87')]);
    put(-9, 8, 4, 3, 0, [cream[0], c('#a9cdd3'), c('#7fa6b3')]);
    put(-9, 8, 7, 1, 0, cream);
    put(-7, -2, 8, 3, 1, [c('#d8a67c'), c('#b98560'), c('#93644a')]);
    put(-1, 4, 8, 4, 1.5, [c('#d9705a'), c('#b5503f'), c('#8f3a3c')]);
  },
  lorry(put, c) {
    const dark = [c('#2c2b38'), c('#2c2b38'), c('#24232f')], crate = [c('#d8a67c'), c('#b98560'), c('#93644a')];
    put(-11, 11, 0, 1, 0, dark);
    put(-11, 4, 1, 1, 0, [c('#8a8a98'), c('#6d6c7c'), c('#565566')]);
    put(-10, -5, 2, 5, 1, crate);
    put(-10, -6, 7, 4, 1.5, crate);
    put(5, 11, 1, 4, 0, [c('#5fa8a0'), c('#468d87'), c('#356d6c')]);
    put(5, 10, 5, 4, 0, [c('#5fa8a0'), c('#a9cdd3'), c('#7fa6b3')]);
  },
};

export function createEventScene({ noise, inThisLight: c, reducedMotion }) {
  let now = {};
  let crane = 0; // 0 is folded away, 1 is up

  /** The lights go out twice, briefly, and then stay on for a while. */
  const flickers = (time) => { const t = time % 4600; return Boolean(now.battery) && !reducedMotion && (t < 260 || (t > 620 && t < 1000)); };

  function flame(p, a, z, step) {
    for (let i = -1; i < 5; i++) {
      const h = 3 + Math.floor(noise(a, z, i, step) * 7) - (i < 0 || i > 3 ? 2 : 0);
      p.left(WALL + 1, a + i, z, 1, h, '#e2574c');
      p.left(WALL + 1, a + i, z, 1, Math.ceil(h * 0.65), '#ff8a3c');
      if (i >= 0 && i < 4) p.left(WALL + 1, a + i, z, 1, Math.ceil(h * 0.35), '#ffe08a');
    }
  }

  function hookAt(time, top) {
    const t = reducedMotion ? 0.45 : (time / 10_000) % 1;
    const i = TRIP.findIndex(([at], n) => t >= at && t <= TRIP[n + 1][0]);
    const [p, q] = [TRIP[i], TRIP[i + 1]], along = (t - p[0]) / (q[0] - p[0]);
    const height = (level) => [7, top, top + CRANE_ROOM - 18][level];
    return { t, b: p[1] + (q[1] - p[1]) * along, z: Math.round(height(p[2]) + (height(q[2]) - height(p[2])) * along) };
  }

  return {
    get now() { return now; },
    set(list) { now = Object.fromEntries(list.map((event) => [event.kind, event])); },
    flickers,
    step(dt) {
      const goal = now.delivery && !now.heat ? 1 : 0;
      crane = reducedMotion ? goal : Math.max(0, Math.min(1, crane + Math.sign(goal - crane) * dt / 2.5));
    },

    /** The crane's mast stands behind the building, so it is drawn first. */
    behind(p, top) {
      if (!crane) return;
      const h = Math.round((top + CRANE_ROOM) * crane);
      p.box(-11, -7, -33, -29, 0, h, c('#f0c95a'), c('#e0b040'), c('#b5862e'));
      for (let z = 3; z < h; z += 6) { p.left(-29, -11, z, 4, 2, c('#8f6a28')); p.right(-7, -33, z, 4, 2, c('#74541f')); }
    },

    rubbish(p) {
      if (!now.space) return;
      for (const [a, b, z, what, level] of RUBBISH) {
        if (level > now.space.level) continue;
        if (what === 'box') { p.box(a - 3, a + 3, b - 2, b + 2, z, 4, c('#d0a274'), c('#b98a5e'), c('#8f6847')); p.left(b + 2, a - 1, z, 2, 4, c('#e3c9a0')); continue; }
        BAG.forEach((row, y) => [...row].forEach((letter, x) => {
          if (letter !== '.') p.dot(a + (x - 3.5) / 2, b - (x - 3.5) / 2, z + BAG.length - 1 - y, 1, 1, c(BAGS[what][letter]));
        }));
      }
    },

    /** Flames, or the marks they leave, and flies around the rubbish. */
    onTheWall(p, time) {
      if (now.heat) {
        const burning = now.heat.level > 1, step = reducedMotion ? 0 : Math.floor(time / 110);
        if (burning) p.left(WALL + 1, 1, 22, 21, 36, `rgb(255 138 60 / ${0.13 + 0.05 * noise(step >> 1, 5)})`);
        for (const [a, z] of BURNING) {
          for (let i = -1; i < 5; i++) p.left(WALL, a + i, z + 5, 1, 2 + Math.floor(noise(a, i, 77) * 6), 'rgb(24 16 26 / .6)');
          p.left(WALL, a, z, 4, 5, burning ? '#ffb35a' : c('#2a2030'));
          if (burning) flame(p, a, z, step);
        }
      }
      if (now.space?.level > 1 && !reducedMotion) for (let i = 0; i < 4; i++) {
        const t = time / 700 + i * 1.7;
        p.dot(-10 + Math.sin(t * 1.3 + i) * 8, 28, 15 + Math.cos(t * 1.9) * 4, 1, 1, c('#2c2b38'));
      }
    },

    water(p, time) {
      if (now.heat?.level !== 2 || reducedMotion) return;
      for (let i = 0; i < 26; i++) {
        const t = (i / 26 + time / 900) % 1, at = (n) => HOSE[n] + (FLAMES[n] - HOSE[n]) * t;
        p.dot(at(0) + noise(i, 1) - 0.5, at(1), at(2) + Math.sin(t * Math.PI) * 13, t > 0.6 ? 2 : 1, t > 0.6 ? 2 : 1, i % 3 ? '#a9d8ee' : '#e6f6fb');
      }
      for (let i = 0; i < 6; i++) p.dot(6 + noise(i, Math.floor(time / 120)) * 12, WALL + 1, 30 + noise(i, Math.floor(time / 120), 2) * 12, 1, 1, '#e6f6fb');
    },

    barriers(p, time) {
      if (!now.offline) return;
      const at = BARRIER_AT, light = reducedMotion || Math.floor(time / 700) % 2 === 0;
      for (const side of [0, 1]) {
        const draw = side ? p.left : p.right;
        if (side) p.box(35, 49, at - 1, at, 4, 4, c('#f6ead8'), c('#f6ead8'), c('#cdb79f')); else p.box(at - 1, at, 35, 49, 4, 4, c('#f6ead8'), c('#cdb79f'), c('#f6ead8'));
        for (const from of [35, 41, 47]) draw(at, from, 4, from === 47 ? 2 : 3, 4, c('#e2574c'));
        for (const leg of [36, 47]) draw(at, leg, 0, 1, 4, c('#4b4a5c'));
        for (const lamp of [37, 47]) { const [a, b] = side ? [lamp, at] : [at, lamp]; p.dot(a, b, 8, 2, 2, (lamp === 37) === light ? '#ffb13c' : c('#8a5a2c')); }
      }
    },

    /** The crane's arm, high above everything else. */
    above(p, time, top, loading) {
      if (!crane) return;
      const h = Math.round((top + CRANE_ROOM) * crane), yellow = [c('#f0c95a'), c('#e0b040'), c('#b5862e')];
      p.box(-11, -7, -44, -38, h - 10, 6, c('#8a8a98'), c('#6d6c7c'), c('#565566'));
      p.box(-10, -8, -44, 42, h - 4, 2, ...yellow);
      for (let b = -40; b < 42; b += 5) p.right(-8, b, h - 4, 2, 2, c('#74541f'));
      p.box(-11, -7, -28, -23, h - 11, 6, yellow[0], c('#a9cdd3'), c('#7fa6b3'));
      p.box(-10, -8, -32, -30, h - 2, 9, ...yellow);
      for (let i = 0; i <= 24; i++) { p.dot(-9, -31 + i * 2.4, h + 7 - i * 0.36, 1, 1, c('#4b4a5c')); if (i < 9) p.dot(-9, -31 - i * 1.2, h + 7 - i, 1, 1, c('#4b4a5c')); }
      if (crane < 1) return;
      const { t, b, z } = hookAt(time, top), carrying = loading && t < 0.7, resting = loading && t >= 0.7 && t < 0.97;
      const crate = (at, up) => p.box(-12, -6, at - 3, at + 3, up, 6, c('#d8a67c'), c('#b98560'), c('#93644a'));
      if (resting) crate(6, top);
      const hook = Math.max(z, 7);
      p.box(-10, -8, Math.round(b) - 1, Math.round(b) + 1, h - 6, 2, c('#4b4a5c'), c('#4b4a5c'), c('#343648'));
      p.dot(-9, Math.round(b), hook + 6, 1, Math.max(1, h - 12 - hook), c('#343648'));
      if (carrying) crate(Math.round(b), hook); else p.dot(-9, Math.round(b), hook + 4, 3, 2, c('#343648'));
    },

    /**
     * Where you can point at each event: left, right, top and bottom, seen from the middle of your plot.
     * With a sixth number, top and bottom follow the left road at that distance from the building.
     */
    places(parkedAt) {
      const list = [];
      if (now.offline) list.push(['offline', BARRIER_AT - 49, BARRIER_AT - 34, -6, 13], ['offline', 34 - BARRIER_AT, 49 - BARRIER_AT, -6, 13]);
      if (now.heat) list.push(['heat', -18, -2, -44, -6]);
      if (parkedAt !== null) list.push([now.heat ? 'heat' : 'delivery', parkedAt - 53, parkedAt - 23, -12, 5, 38]);
      if (now.space) list.push(['space', -50, -18, now.space.level > 1 ? -21 : -11, 4, 27]);
      return list.filter(([kind]) => now[kind]);
    },
  };
}
