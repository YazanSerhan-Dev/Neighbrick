// The three small games on the arcade machine. Each has the same simple shape: `step` moves it on by some
// time, `press` is a key, and `draw` paints it into 160 by 180 dots. No pictures, only boxes.
export const W = 160, H = 180;
const FLOORS = ['#e2574c', '#f0b440', '#7fc48a', '#5fa8e8', '#b58be0', '#f08a5a', '#4fc0b8'];
const box = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/** Stack floors on top of each other. What hangs over falls off. */
export function tower(random = Math.random) {
  const HIGH = 10, floors = [{ x: 50, w: 60 }]; let now, bits = [], up = 0, score = 0, over = false, perfect = 0, t = 0; const next = () => { const { w } = floors.at(-1), left = random() < 0.5; now = { x: left ? -w : W, w, go: (left ? 1 : -1) * (52 + Math.min(95, score * 3.2)) }; }; next();
  return {
    get score() { return score; }, get over() { return over; },
    step(dt) { t += dt; up += (Math.max(0, floors.length * HIGH - 70) - up) * Math.min(1, dt * 6); for (const b of bits) { b.v += 260 * dt; b.y += b.v * dt; } bits = bits.filter((b) => b.y < H + 40); perfect = Math.max(0, perfect - dt); if (over) return; now.x += now.go * dt; if (now.x < -12 && now.go < 0) now.go *= -1; if (now.x + now.w > W + 12 && now.go > 0) now.go *= -1; },
    press(key) {
      if (over || !['jump', 'up', 'down', 'left', 'right'].includes(key)) return null; const last = floors.at(-1), y = H - 14 - (floors.length + 1) * HIGH + up; let a = Math.max(last.x, now.x), b = Math.min(last.x + last.w, now.x + now.w);
      if (b - a < 1) { over = true; bits.push({ x: now.x, w: now.w, y, v: 0, c: FLOORS[floors.length % 7] }); return 'bad'; } const near = Math.abs(now.x - last.x) < 2.2; if (near) { a = last.x; b = last.x + last.w; perfect = 0.5; } else for (const [x, w] of [[now.x, a - now.x], [b, now.x + now.w - b]]) if (w > 0.5) bits.push({ x, w, y, v: 0, c: FLOORS[floors.length % 7] });
      floors.push({ x: a, w: b - a }); score += near ? 2 : 1; next(); return near ? 'good' : 'blip';
    },
    draw(x) {
      const g = x.createLinearGradient(0, 0, 0, H), k = clamp(up / 500, 0, 1); g.addColorStop(0, k > 0.5 ? '#0c1030' : '#24407e'); g.addColorStop(1, k > 0.5 ? '#33306a' : '#e79a76'); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) box(x, 'rgba(255,255,255,.7)', (i * 61) % W, ((i * 37) % 170 + up * 0.25) % H, 1, 1); for (let i = 0; i < 9; i++) box(x, 'rgba(22,24,62,.55)', i * 19 - 4, H - 40 - ((i * 29) % 34) + up * 0.5, 17, 200);
      box(x, '#3a3f58', 0, H - 14 + up, W, 40); floors.forEach((f, i) => { const y = H - 14 - (i + 1) * HIGH + up; if (y < -HIGH || y > H) return; box(x, FLOORS[i % 7], f.x, y, f.w, HIGH); box(x, 'rgba(255,255,255,.25)', f.x, y, f.w, 1); box(x, 'rgba(0,0,0,.22)', f.x, y + HIGH - 1, f.w, 1); for (let q = 4; q + 4 < f.w; q += 9) box(x, (i * 7 + q) % 4 ? '#ffe9a8' : '#4b5478', f.x + q, y + 3, 4, 4); });
      if (!over) box(x, FLOORS[floors.length % 7], now.x, H - 14 - (floors.length + 1) * HIGH + up, now.w, HIGH); for (const b of bits) box(x, b.c, b.x, b.y, b.w, HIGH); if (perfect > 0) { const f = floors.at(-1); x.strokeStyle = `rgba(255,255,255,${perfect * 2})`; x.strokeRect(f.x - 2.5, H - 14 - floors.length * HIGH + up - 2.5, f.w + 5, HIGH + 5); }
    },
  };
}

/** The old one: eat, get longer, don't bite yourself. */
export function snake(random = Math.random) {
  const N = 16, S = 10, TOP = 20; let body = [[7, 8], [6, 8], [5, 8]], way = [1, 0], turns = [], wait = 0, score = 0, over = false, food, t = 0; const place = () => { do food = [Math.floor(random() * N), Math.floor(random() * N)]; while (body.some(([a, b]) => a === food[0] && b === food[1])); }; place(); const WAYS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  return {
    get score() { return score; }, get over() { return over; },
    step(dt) { t += dt; if (over) return null; wait += dt; const each = Math.max(0.075, 0.16 - score * 0.0022); let said = null; while (wait >= each && !over) { wait -= each; const turn = turns.shift(); if (turn) way = turn; const head = [(body[0][0] + way[0] + N) % N, (body[0][1] + way[1] + N) % N], eats = head[0] === food[0] && head[1] === food[1]; if (body.slice(0, eats ? undefined : -1).some(([a, b]) => a === head[0] && b === head[1])) { over = true; return 'bad'; } body.unshift(head); if (eats) { score++; said = 'good'; place(); } else body.pop(); } return said; },
    press(key) { const w = WAYS[key]; if (!w || over) return null; const last = turns.at(-1) ?? way; if (w[0] === -last[0] && w[1] === -last[1]) return null; if (turns.length < 3 && (w[0] !== last[0] || w[1] !== last[1])) turns.push(w); return null; },
    draw(x) { box(x, '#17301f', 0, 0, W, H); for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) box(x, (a + b) % 2 ? '#21442b' : '#254c30', a * S, TOP + b * S, S, S); const p = 0.5 + 0.5 * Math.sin(t * 7); box(x, '#ffe28a', food[0] * S + 2 - p * 0.5, TOP + food[1] * S + 2 - p * 0.5, 6 + p, 6 + p); box(x, '#fff7dc', food[0] * S + 4, TOP + food[1] * S + 1, 3, 3); body.forEach(([a, b], i) => { box(x, over ? '#8b8f9c' : i ? (i % 2 ? '#e0563b' : '#f08a5a') : '#ffb27a', a * S + 0.5, TOP + b * S + 0.5, S - 1, S - 1); if (!i) { box(x, '#1b1420', a * S + 2, TOP + b * S + 3, 2, 2); box(x, '#1b1420', a * S + 6, TOP + b * S + 3, 2, 2); } }); },
  };
}

/** A ball, a board and a wall of bricks. A new wall comes when the last one is gone. */
export function bricks(random = Math.random) {
  let pad = W / 2, move = 0, ball, wall = [], level = 0, score = 0, lives = 3, over = false, stuck = true, sparks = []; const WIDE = 28; const build = () => { level++; wall = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) if (level % 2 || (r + c) % 3) wall.push({ x: 4 + c * 19, y: 30 + r * 9, c: FLOORS[r % 7] }); }; const serve = () => { stuck = true; ball = { x: pad, y: H - 20, vx: (random() < 0.5 ? -1 : 1) * 46, vy: -92 - level * 9 }; }; build(); serve();
  return {
    get score() { return score; }, get over() { return over; },
    hold(way) { move = way; },
    step(dt) {
      let said = null; for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; } sparks = sparks.filter((s) => s.t > 0); if (over) return null; pad = clamp(pad + move * 165 * dt, WIDE / 2, W - WIDE / 2); if (stuck) { ball.x = pad; return null; }
      for (let n = 0; n < 4; n++) { const d = dt / 4; ball.x += ball.vx * d; if (ball.x < 2 || ball.x > W - 2) { ball.x = clamp(ball.x, 2, W - 2); ball.vx *= -1; } let hit = wall.findIndex((b) => ball.x > b.x - 2 && ball.x < b.x + 20 && ball.y > b.y - 2 && ball.y < b.y + 10); if (hit >= 0) { ball.vx *= -1; ball.x += ball.vx * d; } else { ball.y += ball.vy * d; hit = wall.findIndex((b) => ball.x > b.x - 2 && ball.x < b.x + 20 && ball.y > b.y - 2 && ball.y < b.y + 10); if (hit >= 0) { ball.vy *= -1; ball.y += ball.vy * d; } }
        if (hit >= 0) { const [b] = wall.splice(hit, 1); score++; said = 'blip'; for (let i = 0; i < 6; i++) sparks.push({ x: b.x + 9, y: b.y + 4, vx: (random() - 0.5) * 120, vy: (random() - 0.7) * 90, t: 0.35, c: b.c }); if (!wall.length) { build(); serve(); return 'good'; } }
        if (ball.y < 22) { ball.y = 22; ball.vy = Math.abs(ball.vy); } if (ball.vy > 0 && ball.y > H - 17 && ball.y < H - 9 && Math.abs(ball.x - pad) < WIDE / 2 + 3) { const k = (ball.x - pad) / (WIDE / 2 + 3), v = Math.min(210, Math.hypot(ball.vx, ball.vy) * 1.015); ball.vx = v * Math.sin(k * 1.05); ball.vy = -v * Math.cos(k * 1.05); said ??= 'blip'; }
        if (ball.y > H + 4) { if (--lives <= 0) over = true; else serve(); return 'bad'; } } return said;
    },
    press(key) { if (['jump', 'up'].includes(key) && stuck && !over) { stuck = false; return 'blip'; } return null; },
    draw(x) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1440'); g.addColorStop(1, '#46265e'); x.fillStyle = g; x.fillRect(0, 0, W, H); box(x, 'rgba(255,255,255,.12)', 0, 19, W, 1); for (const b of wall) { box(x, b.c, b.x, b.y, 18, 8); box(x, 'rgba(255,255,255,.35)', b.x, b.y, 18, 1); box(x, 'rgba(0,0,0,.25)', b.x, b.y + 7, 18, 1); } for (const s of sparks) box(x, s.c, s.x, s.y, 2, 2); box(x, '#ffe9c8', pad - WIDE / 2, H - 13, WIDE, 4); box(x, '#e0563b', pad - WIDE / 2, H - 13, 4, 4); box(x, '#e0563b', pad + WIDE / 2 - 4, H - 13, 4, 4); if (!over) box(x, '#fff', ball.x - 2, ball.y - 2, 4, 4); for (let i = 0; i < lives; i++) box(x, '#ff6b7a', W - 8 - i * 8, 7, 5, 5); },
  };
}

export const MAKE = { tower, snake, bricks };
export const TITLES = { tower: 'Tower', snake: 'Snake', bricks: 'Bricks' };
export const HOW = { tower: 'Space drops the floor', snake: 'Arrow keys turn', bricks: 'Arrow keys move, Space starts' };
