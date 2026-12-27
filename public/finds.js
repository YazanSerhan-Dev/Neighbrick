// The museum: what the residents brought home from their trips. Every place has its own piece of
// wall with room for three finds. `r(x, y, w, h, color)` draws a rectangle with y going up.
import { PLACES } from '../lib/trips.js';

export const SLOT = 17;          // from one find to the next
const FIRST = 2, STAND = 5;      // where the first one stands, and how high
export const slotOf = (find) => { for (const place of Object.values(PLACES)) if (place.finds.includes(find)) return FIRST + SLOT * place.finds.indexOf(find); return FIRST; };

const CREAM = '#f6ead8', INK = '#2b2536', LAMP = '#ffd98a', METAL = '#8a8a98', DARK = '#4b4a5c', GLASS = 'rgb(190 225 235 / .28)', SHINE = 'rgb(255 255 255 / .5)';

// Small pictures, one letter per colour. A dot is empty.
const SHELL = [
  '....oooo.....', '..oopppcoo...', '.oppdddppco..', '.opdpccdppco.', 'opdpcddcdppo.', 'opdpcdpcdpco.', 'opdppccdppcoo', '.opddddpppcco', '..opppppcccco', '...ooooooooo.',
];
const OWL = ['.b.......b.', '.bb.....bb.', '.bbbbbbbbb.', 'bbwwwbwwwbb', 'bbwwwbwwwbb', 'bbwwwowwwbb', '.bbbbobbbb.', 'dbccccccccd', 'dcccccccccd', 'dcccccccccd', 'dcccccccccd', '.dcccccccd.', '..ddddddd..', '..oo...oo..'];
const GOAT = ['.h.......... ', 'hh..h........', '.hssh........', 'sssss........', 'ssess........', '.ssss....... ', '..ssssssssss.', '..sssssssssss', '..ssssssssss.', '..sssssssss..', '..ss.sd.ssd..', '..ss.sd.ssd..', '..sd.sd.ssd..'];
const MOON = ['...mmmm...', '.mmmmmmmm.', '.mmcmmmmm.', 'mmmmmmmmmm', 'mmmmmmmccm', 'mcmmmmmccm', 'mmmmmmmmmm', '.mmmccmmm.', '.mmmccmmm.', '...mmmm...'];

export function createFinds(noise) {
  const picture = (r, rows, colors, x = 0, y = 0, flip = false) => rows.forEach((row, n) => [...row.trim()].forEach((letter, i) => {
    if (colors[letter]) r(x + (flip ? row.trim().length - 1 - i : i), y + rows.length - 1 - n, 1, 1, colors[letter]);
  }));
  const jar = (r, x, w, h) => { r(x, 0, w, h, GLASS); r(x, 0, 1, h, SHINE); r(x + w - 1, 0, 1, h, 'rgb(255 255 255 / .25)'); r(x + 2, 2, 1, h - 5, SHINE); r(x - 0, h, w, 2, METAL); };

  // Each find has 14 by 25 pixels. `sky` tells what time it is, `house` what goes on in the building.
  const FINDS = {
    shell(r, time) {
      picture(r, SHELL, { o: '#8f5a4c', p: '#f0b7a0', c: '#fbe3cf', d: '#d9806a' });
      for (let i = 0; i < 2; i++) { const t = (time / 3200 + i / 2) % 1, x = 7 + i * 3 + Math.sin(time / 400 + i * 2) * 1.5, c = `rgb(255 224 170 / ${1 - t})`; r(x, 11 + t * 9, 2, 1, c); r(x + 1, 12 + t * 9, 1, 3, c); }
    },
    bottle(r, time) {
      const flash = noise(Math.floor(time / 130), 4) > 0.9;
      r(2, 0, 10, 14, flash ? '#c9d8f0' : '#33456b'); r(3, 14, 8, 2, flash ? '#c9d8f0' : '#33456b');
      r(2, 0, 10, 2, '#25507a'); for (let i = 0; i < 10; i++) r(2 + i, 2, 1, 1 + Math.round(Math.sin(time / 260 + i) * 0.5 + 0.5), '#4f8fb0');
      r(3, 11, 8, 3, '#5d5a78'); r(4, 10, 3, 2, '#74728f'); r(7, 11, 4, 2, '#8a88a4');
      for (let i = 0; i < 5; i++) r(3 + i * 2, 3 + (9 - (time / 45 + i * 4) % 8), 1, 2, 'rgb(170 200 235 / .7)');
      if (flash) { r(7, 7, 1, 4, '#fff6b8'); r(6, 6, 2, 1, '#fff6b8'); r(6, 3, 1, 3, '#fff6b8'); }
      r(1, 0, 1, 14, SHINE); r(12, 0, 1, 14, 'rgb(255 255 255 / .25)'); r(5, 16, 4, 4, GLASS); r(5, 19, 4, 3, '#a5724f');
    },
    octopus(r, time) {
      r(1, 0, 12, 17, '#2f6d86'); r(1, 16, 12, 1, '#7fc0d0');
      const bob = Math.round(Math.sin(time / 900)), up = Math.floor(time / 330) % 8 < 4 ? Math.floor(time / 330) % 2 : 0;
      r(4, 7 + bob, 6, 6, '#e58a5c'); r(5, 13 + bob, 4, 1, '#e58a5c'); r(5, 8 + bob, 1, 2, INK); r(8, 8 + bob, 1, 2, INK); r(4, 12 + bob, 2, 1, '#f5b48c');
      for (let i = 0; i < 4; i++) { const sway = Math.round(Math.sin(time / 500 + i) * 0.8); r(4 + i * 1.7, 4 + bob, 1, 3, '#d0744a'); r(4 + i * 1.7 + sway, 1 + Math.max(0, bob), 1, 3, '#d0744a'); }
      r(10, 8 + bob, 1, 2, '#e58a5c'); r(11, 9 + bob + up, 1, 4, '#e58a5c'); // it waves
      const t = (time / 2100) % 1; r(3, 3 + t * 12, 1, 1, 'rgb(230 246 251 / .8)');
      r(0, 0, 1, 19, SHINE); r(13, 0, 1, 19, 'rgb(255 255 255 / .25)'); r(0, 18, 14, 1, GLASS); r(2, 6, 1, 8, SHINE);
    },
    mushrooms(r, time, { sky }) {
      r(0, 0, 14, 2, '#4d3a34'); r(1, 1, 12, 1, '#6b9862');
      for (const [x, h, w, n] of [[3, 7, 7, 0], [10, 12, 7, 1], [6, 4, 5, 2]]) {
        const pulse = 0.55 + 0.45 * Math.sin(time / 900 + n * 2), left = x - (w >> 1);
        r(left - 1, h - 1, w + 2, 6, `rgb(110 240 210 / ${(0.12 + sky.night * 0.14) * pulse})`);
        r(x, 1, 1, h, '#cfe8dc'); r(left, h, w, 2, '#3fae9c'); r(left + 1, h + 2, w - 2, 1, '#57c9b4');
        r(left + 1, h, 1, 1, pulse > 0.6 ? '#dffff4' : '#8fe6d4'); r(left + w - 2, h + 1, 1, 1, pulse > 0.6 ? '#dffff4' : '#8fe6d4');
      }
    },
    door(r, time) {
      const t = time % 9000, open = t < 2600 ? Math.min(1, t / 500, (2600 - t) / 500) : 0, wide = Math.round(open * 5);
      r(1, 0, 12, 23, '#6d4738'); r(2, 0, 10, 22, '#1b1a33');
      if (wide) { r(2, 0, 10, 22, '#2c2350'); for (let i = 0; i < 7; i++) r(3 + Math.floor(noise(i, 3) * 8), 2 + Math.floor(noise(i, 4) * 19), 1, 1, CREAM); r(0, 0, 14, 23, `rgb(190 160 255 / ${open * 0.14})`); }
      r(2, 0, 10 - wide, 22, '#5fa8a0'); r(3, 2, Math.max(1, 8 - wide * 1.3), 8, '#468d87'); r(3, 12, Math.max(1, 8 - wide * 1.3), 8, '#468d87'); r(10 - wide, 10, 1, 2, LAMP);
      if (t > 6500 && t < 7700 && Math.floor(t / 200) % 2) { r(13, 14, 1, 1, CREAM); r(13, 10, 1, 1, CREAM); r(0, 12, 1, 1, CREAM); } // someone knocks
    },
    owl(r, time) {
      const awake = Math.floor(time / 170) % 26 > 0, look = Math.floor(time / 2300) % 3 - 1, now = new Date();
      picture(r, OWL, { b: '#8a5f45', w: awake ? '#ffe08a' : '#8a5f45', o: '#e9a03c', d: '#6d4738', c: CREAM }, 1);
      if (awake) { r(4 + look, 9, 1, 2, INK); r(8 + look, 9, 1, 2, INK); } else { r(3, 9, 3, 1, INK); r(7, 9, 3, 1, INK); }
      // A clock on its belly, and it really is right
      const hand = (turn, long, color) => { for (let i = 0; i <= long; i++) r(6 + Math.sin(turn * 2 * Math.PI) * i, 4 + Math.cos(turn * 2 * Math.PI) * i * 0.8, 1, 1, color); };
      hand(now.getMinutes() / 60, 3, '#a5553c'); hand((now.getHours() % 12 + now.getMinutes() / 60) / 12, 2, INK);
    },
    cloud(r, time) {
      const y = 16 + Math.round(Math.sin(time / 1300) * 1.4), x = Math.round(Math.sin(time / 2100));
      for (let up = 0; up < y; up++) r(7 + Math.round(Math.sin(up / 5 + time / 900) + x * up / 16), up, 1, 1, '#c9685a');
      for (let i = 0; i < 6; i++) { const t = (time / 2400 + i * 0.21) % 1; r(2 + i * 2 + Math.sin(time / 500 + i) + x, y * (1 - t), 1, 1, `rgb(255 255 255 / ${1 - t * 0.7})`); }
      r(1 + x, y, 12, 4, '#dfe6ef'); r(3 + x, y + 4, 8, 2, '#f3f6fa'); r(5 + x, y + 6, 4, 1, '#f3f6fa'); r(0 + x, y + 1, 1, 2, '#dfe6ef'); r(1 + x, y, 12, 1, '#b3bfd0'); r(13 + x, y + 1, 1, 2, '#c8d2e0');
      r(5 + x, y + 2, 1, 1, INK); r(8 + x, y + 2, 1, 1, INK);
    },
    goat: (r) => { picture(r, GOAT, { h: '#66647a', s: '#a3a1b0', d: '#7d7b8c', e: INK }, 0, 0, new Date().getDate() % 2 === 0); r(1, 0, 12, 1, '#66647a'); },
    lights(r, time, { sky }) {
      const strong = 0.35 + sky.night * 0.65;
      r(1, 0, 12, 17, '#17233f');
      for (let i = 0; i < 12; i++) {
        const wave = Math.sin(time / 800 + i * 0.7) + Math.sin(time / 530 - i * 0.4), low = 5 + Math.round(wave * 1.5), high = 6 + Math.round(noise(i, Math.floor(time / 700)) * 3);
        r(1 + i, low, 1, high, `rgb(${i % 5 > 2 ? '150 120 255' : '80 235 170'} / ${strong * 0.75})`); r(1 + i, low, 1, 2, `rgb(200 255 225 / ${strong * 0.8})`);
      }
     
      jar(r, 0, 14, 17);
    },
    cactus(r, time, { house }) {
      const speed = house.music ? 210 : 760, step = Math.floor(time / speed) % 4, lean = [0, 1, 0, -1][step], hop = house.music && step % 2 ? 1 : 0;
      r(3, 0, 8, 5, '#b5614c'); r(2, 4, 10, 2, '#d08060');
      r(5, 6, 4, 6, '#5f8a52'); r(5 + lean, 11 + hop, 4, 8, '#5f8a52'); r(5, 6, 1, 6, '#7fab66'); r(5 + lean, 11 + hop, 1, 8, '#7fab66');
      const a = lean > 0 ? 4 : 1, b = lean < 0 ? 4 : 1;
      r(2 + lean, 11 + hop, 3, 2, '#5f8a52'); r(1 + lean, 11 + hop + (a > 1 ? 0 : -3), 2, 5, '#5f8a52'); r(9 + lean, 12 + hop, 3, 2, '#5f8a52'); r(11 + lean, 12 + hop + (b > 1 ? 0 : -3), 2, 5, '#5f8a52');
      r(6 + lean, 15 + hop, 1, 1, INK); r(8 + lean, 15 + hop, 1, 1, INK); r(6 + lean, 13 + hop, 3, 1, '#3f6340'); r(6 + lean, 19 + hop, 2, 2, '#e58aa8');
    },
    hourglass(r, time) {
      const t = (time / 26_000) % 1, up = Math.round(t * 7);
      r(1, 0, 12, 2, '#a5724f'); r(1, 20, 12, 2, '#a5724f'); r(2, 2, 1, 18, '#6d4738'); r(11, 2, 1, 18, '#6d4738');
      for (let i = 0; i < 9; i++) { const w = Math.max(1, 8 - Math.max(0, i - 2) * 1.2); r(7 - w / 2, 2 + i, w, 1, GLASS); r(7 - w / 2, 19 - i, w, 1, GLASS); }
      for (let i = 0; i < 7 - up; i++) { const w = Math.max(1, 7 - Math.max(0, i - 2) * 1.2); r(7 - w / 2, 2 + i, w, 1, '#e9c46a'); }
      for (let i = 0; i < up; i++) { const w = Math.max(1, 7 - Math.max(0, i - 2) * 1.2); r(7 - w / 2, 19 - i, w, 1, '#e9c46a'); }
      for (let i = 0; i < 4; i++) r(6.5, 4 + (time / 90 + i * 4) % 15, 1, 1, '#ffe08a'); // the sand goes up
    },
    star(r, time) {
      const y = 9 + Math.round(Math.sin(time / 1100) * 1.5), glow = 0.16 + 0.08 * Math.sin(time / 400);
      r(3, 0, 8, 2, '#3a333f'); r(5, 2, 4, 1, '#54404a');
      r(1, y - 2, 12, 8, `rgb(255 214 120 / ${glow})`); r(3, y - 4, 8, 12, `rgb(255 214 120 / ${glow})`);
      r(6, y - 3, 2, 10, '#ffd36b'); r(2, y + 1, 10, 2, '#ffd36b'); r(4, y - 1, 6, 6, '#ffd36b'); r(5, y, 4, 4, '#fff3c4'); r(5, y + 1, 1, 2, INK); r(8, y + 1, 1, 2, INK);
      for (let i = 0; i < 4; i++) { const t = (time / 1700 + i / 4) % 1; r(7 + Math.sin(i * 1.7 + time / 1500) * 6, y + 2 + Math.cos(i * 1.7 + time / 1500) * 6, 1, 1, `rgb(255 243 196 / ${1 - t})`); }
    },
    television(r, time) {
      const scene = Math.floor(time / 5200) % 3, k = Math.floor(time / 90);
      r(2, 0, 2, 2, '#4b3a42'); r(10, 0, 2, 2, '#4b3a42'); r(0, 2, 14, 12, '#8a5f45'); r(0, 13, 14, 1, '#a5724f');
      r(1, 3, 9, 9, ['#2f4a63', '#5a3a4a', '#34523f'][scene]); r(11, 9, 2, 2, CREAM); r(11, 6, 2, 1, INK); r(11, 4, 2, 1, INK);
      if (time % 5200 < 450) for (let i = 0; i < 26; i++) r(1 + Math.floor(noise(i, k) * 9), 3 + Math.floor(noise(i, k, 2) * 9), 1, 1, noise(i, k, 3) > 0.5 ? CREAM : DARK);
      else if (scene === 0) { r(1, 3, 9, 2, '#6f9464'); r(4, 5, 3, 5, '#d9a57c'); r(5, 7, 1, 1, LAMP); r(1 + Math.floor(time / 300) % 8, 10, 2, 1, CREAM); }
      else if (scene === 1) { r(2 + Math.floor(time / 250) % 6, 3, 2, 4, INK); r(2 + Math.floor(time / 250) % 6, 7, 2, 2, '#f0c8a0'); }
      else { r(3, 3, 5, 5, CREAM); r(4, 5, 1, 1, INK); r(6, 5, 1, 1, INK); r(4, 8 + Math.floor(time / 400) % 2, 3, 2, '#d9705a'); }
      r(4, 14, 1, 4, METAL); r(3, 18, 1, 4, METAL); r(9, 14, 1, 4, METAL); r(10, 18, 1, 5, METAL);
    },
    signal(r, time) {
      const on = Math.floor(time / 1500) % 5, lamps = [['#ff5a4a', '#5e2f33'], ['#ffc34d', '#5f4a2c'], ['#5fdc7c', '#2c5236'], ['#c37dff', '#46305f']];
      r(6, 0, 2, 5, METAL); r(3, 0, 8, 1, DARK); r(3, 4, 8, 20, INK); r(2, 23, 10, 1, DARK);
      lamps.forEach(([bright, dark], n) => { const y = 19 - n * 5, lit = on === n; if (lit) r(3, y - 1, 8, 6, 'rgb(255 255 255 / .1)'); r(5, y, 4, 4, lit ? bright : dark); if (lit) r(6, y + 2, 1, 1, CREAM); });
    },
    telephone(r, time) {
      const t = time % 7000, rings = t < 1700 && t % 850 < 600, shake = rings && Math.floor(time / 60) % 2 ? 1 : 0;
      r(1, 0, 12, 3, INK); r(2, 3, 10, 5, '#b5403f'); r(3, 8, 8, 2, '#b5403f'); r(5, 3, 4, 4, CREAM); r(6, 4, 2, 2, INK);
      r(1 + shake, 10 + shake, 12, 2, '#d9584f'); r(0 + shake, 8 + shake, 3, 3, '#d9584f'); r(11 + shake, 8 + shake, 3, 3, '#d9584f');
      if (rings) for (const [x, y] of [[1, 15], [6, 17], [11, 15]]) { r(x + 1, y, 1, 2, LAMP); r(x + (x < 6 ? 0 : x > 6 ? 2 : 1), y + 2, 1, 1, LAMP); }
    },
    model(r, time, { house }) {
      const [wall, shade, awning] = house.look, up = house.mood !== 'asleep' && house.mood !== 'off';
      r(0, 0, 14, 1, '#6f9464'); r(2, 1, 10, 3, '#e0c3a0'); r(3, 1, 4, 2, up ? '#f9cf7d' : '#33405c'); r(2, 4, 6, 1, awning); r(9, 1, 2, 3, '#7a4640');
      r(2, 5, 10, 7, wall); r(9, 5, 3, 7, shade); r(3, 12, 8, 6, wall); r(8, 12, 3, 6, shade); r(4, 18, 6, 4, wall); r(8, 18, 2, 4, shade);
      r(2, 11, 10, 1, '#ecd3ae'); r(3, 17, 8, 1, '#ecd3ae'); r(4, 22, 6, 1, '#ecd3ae'); r(5, 23, 1, 2, shade);
      for (const [x0, x1, y] of [[3, 10, 6], [3, 10, 9], [4, 9, 13], [4, 9, 15], [5, 8, 19]]) for (let x = x0; x <= x1; x += 2) r(x, y, 1, 1, up && noise(x, y, Math.floor(time / 9000)) < 0.6 ? LAMP : '#3f4a66');
    },
    hole(r, time) {
      const y = 11 + Math.round(Math.sin(time / 1700));
      for (let row = -9; row <= 9; row++) {
        const w = Math.round(Math.sqrt(81 - row * row) * 0.72);
        r(7 - w, y + row, w * 2 + 1, 1, row % 2 ? '#8a6fe0' : '#6f57c4');
        if (w > 1) r(7 - w + 1, y + row, w * 2 - 1, 1, '#0c0a1c');
      }
      for (let i = 0; i < 9; i++) { const t = (time / 5200 + i / 9) % 1, turn = i * 2.4 + t * 3; r(7 + Math.cos(turn) * 5 * (1 - t), y + Math.sin(turn) * 7 * (1 - t), 1, 1, `rgb(220 205 255 / ${0.3 + 0.7 * t})`); }
    },
    moon(r, time) {
      const y = 9 + Math.round(Math.sin(time / 1500) * 1.4), turn = time / 1900;
      r(3, 0, 8, 1, 'rgb(20 14 40 / .35)'); r(1, y, 12, 10, 'rgb(250 238 205 / .12)'); r(2, y - 1, 10, 12, 'rgb(250 238 205 / .12)');
      const star = () => r(7 + Math.cos(turn) * 7, y + 5 + Math.sin(turn) * 2, 1, 1, '#ffffff');
      if (Math.sin(turn) > 0) star();
      picture(r, MOON, { m: '#f3e6c0', c: '#cdbb8e' }, 2, y);
      r(4, y + 5, 2, 1, '#8f7d58'); r(8, y + 5, 2, 1, '#8f7d58'); r(6, y + 3, 2, 1, '#8f7d58'); // it sleeps
      if (Math.sin(turn) <= 0) star();
    },
  };

  /** The wall behind the finds shows where they come from. */
  const MURALS = {
    sea(r) { r(0, 0, 52, 31, '#9cc9d8'); r(0, 0, 52, 15, '#4f8fb0'); r(0, 15, 52, 1, '#bfe0e6'); for (let i = 0; i < 16; i++) r(noise(i, 1) * 47, 5 + noise(i, 2) * 9, 4, 1, i % 2 ? '#6fabc6' : '#3f7a9c'); r(6, 21, 6, 6, '#f6e3a8'); r(12, 15, 7, 1, '#7a4640'); r(15, 16, 1, 6, '#7a4640'); r(16, 17, 3, 4, CREAM); },
    forest(r) { r(0, 0, 52, 31, '#7f9c78'); for (let i = 0; i < 9; i++) { const x = i * 6 + noise(i, 3) * 3, w = 2 + Math.floor(noise(i, 4) * 2); r(x, 0, w, 31, i % 2 ? '#5b4a42' : '#6d584a'); } for (let i = 0; i < 26; i++) r(noise(i, 5) * 48, 20 + noise(i, 6) * 9, 6, 3, ['#4f7a58', '#5f8a52', '#6b9862'][i % 3]); r(0, 0, 52, 7, '#4a6b4c'); },
    mountains(r) { r(0, 0, 52, 31, '#b9cbdc'); for (const [at, high, color] of [[12, 25, '#7d8aa4'], [38, 28, '#8b98b0'], [25, 17, '#66738e']]) for (let y = 0; y < high; y++) { const w = (high - y) * 0.85; r(at - w, y, w * 2, 1, y > high * 0.66 ? '#f3f6fa' : color); } r(0, 0, 52, 6, '#dfe6ef'); },
    desert(r) { r(0, 0, 52, 31, '#f0c088'); r(39, 22, 6, 6, '#fbe6ae'); for (let x = 0; x < 52; x++) { r(x, 0, 1, 11 + Math.sin(x / 9) * 4, '#d99a62'); r(x, 0, 1, 7 + Math.sin(x / 6 + 2) * 2, '#c98652'); } r(36, 10, 6, 9, '#b8764a'); r(34, 10, 10, 3, '#b8764a'); },
    city(r) { r(0, 0, 52, 31, '#a48a94'); for (let i = 0; i < 9; i++) { const x = i * 6, h = 11 + Math.floor(noise(i, 7) * 15); r(x, 0, 5, h, i % 2 ? '#6c6072' : '#5a5064'); r(x + 1, h, 2, 2, i % 2 ? '#6c6072' : '#5a5064'); for (let y = 8; y < h - 2; y += 4) r(x + 1 + (y % 3), y, 1, 2, '#3f384c'); if (i % 3 === 0) r(x, h - 6, 2, 6, '#5f8a52'); } r(0, 0, 52, 6, '#4b4453'); },
    nowhere(r) { r(0, 0, 52, 31, '#3a2c5e'); for (let i = 0; i < 22; i++) r(noise(i, 8) * 51, noise(i, 9) * 30, 1, 1, i % 4 ? '#a99ad8' : CREAM); for (let i = 0; i < 7; i++) r(4 + i * 4, 6 + i * 2.6, 6, 1, '#8a6fe0'); r(35, 21, 13, 3, '#6f9464'); r(37, 18, 9, 3, '#5d4a78'); r(39, 16, 5, 2, '#5d4a78'); r(0, 0, 52, 6, '#2c2148'); },
  };

  return {
    wall(r, place) {
      // Nothing of the painting may stick out of its piece of wall
      MURALS[place]((x, y, w, h, color) => { const from = Math.max(0, x), to = Math.min(52, x + w); if (to > from) r(from, y, to - from, Math.min(h, 31 - y), color); });
      r(0, 29, 52, 2, '#c4a289'); r(0, 0, 1, 31, '#8a5f45'); r(51, 0, 1, 31, '#8a5f45');
    },
    /** The stands and what is on them. An empty one has a question mark. */
    stands(r, place, found, time, around) {
      PLACES[place].finds.forEach((find, n) => {
        const x = FIRST + SLOT * n;
        r(x, 0, 14, STAND - 1, '#e8dcc8'); r(x - 1, STAND - 1, 16, 1, CREAM); r(x + 5, 1, 4, 2, found.includes(find) ? '#e9c46a' : '#b3a698');
        if (found.includes(find)) FINDS[find]((dx, y, w, h, color) => r(x + dx, STAND + y, w, h, color), time, around);
        else { r(x + 5, 13, 4, 1, 'rgb(246 234 216 / .6)'); r(x + 8, 10, 1, 3, 'rgb(246 234 216 / .6)'); r(x + 6, 9, 2, 1, 'rgb(246 234 216 / .6)'); r(x + 6, 7, 1, 1, 'rgb(246 234 216 / .6)'); }
      });
    },
  };
}
