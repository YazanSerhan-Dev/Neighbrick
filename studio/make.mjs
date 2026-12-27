// Makes everything in public/room from nothing: node studio/make.mjs
// It needs ffmpeg and a good graphics card, and takes about an hour. If it
// stops halfway, start it again: movements that are already in studio/work are not made twice.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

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
await Promise.all([node('static.mjs', 'home'), ...['', 'tower'].flatMap((t) => ['', 'dark'].map((d) => node('static.mjs', 'corner', ...[t, d].filter(Boolean))))]);
write('places-home.json', { set: 'home', rooms: [{ spp: 160, out: 'room-home' }] });
await render('places-home.json');
for (const tower of [true, false]) for (const dark of [false, true]) {
  const name = `places-${tower ? 'pc' : 'laptop'}${dark ? '-dark' : ''}.json`;
  write(name, { set: `corner${tower ? '-tower' : ''}${dark ? '-dark' : ''}`, rooms: [0, 1, 2, 3, 4, 5, 6].map((wall) => ({ spp: 600, wall, out: `walls/${tower ? 'pc' : 'laptop'}-${dark ? 'dark-' : ''}${wall}` })) });
  await render(name);
}
// The people, in three parts at the same time, because a part waits for the processor now and then
await node('check.mjs');
await node('rects.mjs');
await Promise.all(['people-1.json', 'people-2.json', 'people-3.json'].map(render));
await node('pack.mjs');
