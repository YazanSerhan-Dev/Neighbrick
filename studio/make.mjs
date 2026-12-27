// Makes everything in public/room from nothing: node studio/make.mjs
// Only the places, in a few minutes, and with the people as they are: node studio/make.mjs places
// It needs ffmpeg and a good graphics card, and takes about an hour. If it
// stops halfway, start it again: movements that are already in studio/work are not made twice.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { MOST_LOOKS } from './rare.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), work = path.join(here, 'work'), electron = createRequire(import.meta.url)('electron');
fs.mkdirSync(path.join(work, 'walls'), { recursive: true });
const run = (program, ...args) => new Promise((ok, no) => {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(program, args, { cwd: work, env, stdio: 'inherit' }).on('error', no).on('close', (code) => (code ? no(new Error(`${args.join(' ')} stopped with ${code}`)) : ok()));
});
const node = (file, ...args) => run(process.execPath, path.join(here, file), ...args);
const render = (list) => run(electron, path.join(here, 'render.cjs'), list);
const write = (file, list) => fs.writeFileSync(path.join(work, file), JSON.stringify(list));

// The empty places. The corner is there with a computer and without, with the lights on and off, in all colours
const looks = Array.from({ length: MOST_LOOKS }, (_, i) => String(i + 1)), walls = [0, 1, 2, 3, 4, 5, 6];
await Promise.all([node('static.mjs', 'home'), node('static.mjs', 'home', String(MOST_LOOKS)), node('static.mjs', 'cabinet'), ...['', 'tower'].flatMap((t) => ['', 'dark'].map((d) => node('static.mjs', 'corner', ...[t, d].filter(Boolean))))]);
write('places-home.json', { set: 'home', rooms: [{ spp: 160, out: 'room-home' }] });
await render('places-home.json');
// The same places with the rare things in them. The app shows only the parts of these that somebody has
write('places-home-rare.json', { set: `home-${MOST_LOOKS}`, rooms: [{ spp: 160, out: 'room-home-rare' }] });
await render('places-home-rare.json');
write('places-cabinet.json', { set: 'cabinet', rooms: [{ spp: 500, wall: 2, out: 'cabinet' }] });
await render('places-cabinet.json');
await Promise.all(looks.flatMap((look) => ['', 'dark'].map((d) => node('static.mjs', 'corner', ...[d, look].filter(Boolean)))));
for (const look of looks) for (const dark of [false, true]) {
  const name = `places-rare${dark ? '-dark' : ''}-${look}.json`;
  write(name, { set: `corner${dark ? '-dark' : ''}-${look}`, rooms: walls.map((wall) => ({ spp: 400, wall, out: `walls/rare-${dark ? 'dark-' : ''}${wall}-${look}` })) });
  await render(name);
}
for (const tower of [true, false]) for (const dark of [false, true]) {
  const name = `places-${tower ? 'pc' : 'laptop'}${dark ? '-dark' : ''}.json`;
  write(name, { set: `corner${tower ? '-tower' : ''}${dark ? '-dark' : ''}`, rooms: walls.map((wall) => ({ spp: 600, wall, out: `walls/${tower ? 'pc' : 'laptop'}-${dark ? 'dark-' : ''}${wall}` })) });
  await render(name);
}
// The people, in three parts at the same time, because a part waits for the processor now and then
if (!process.argv.includes('places')) {
  await node('check.mjs');
  await node('rects.mjs');
  await Promise.all(['people-1.json', 'people-2.json', 'people-3.json'].map(render));
}
await node('pack.mjs');
