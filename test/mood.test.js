import test from 'node:test';
import assert from 'node:assert/strict';
import { createMoodTracker, publicView } from '../lib/mood.js';

const quiet = { cpu: 5, idleSeconds: 0, fullScreen: false, foregroundGpu: 0 };

test('one processor spike does not make it busy, steady work does', () => {
  const next = createMoodTracker();
  assert.equal(next(quiet), 'calm');
  assert.equal(next({ ...quiet, cpu: 100 }), 'calm');
  assert.equal(next({ ...quiet, cpu: 100 }), 'busy');
});

test('our own game is over when it is closed', () => {
  const next = createMoodTracker(), play = { cpu: 10, idleSeconds: 0, fullScreen: false, foregroundGpu: 5, room: 'arcade' };
  for (const at of [0, 2000, 4000]) next(play, at); assert.equal(next({ ...play, room: null }, 6000), 'gaming', 'it could still be a short look at something else');
  next.gameOver(); assert.equal(next({ ...play, room: null }, 8000), 'calm');
});

test('gaming needs steady graphics use, and survives a short alt-tab', () => {
  const next = createMoodTracker();
  const game = { ...quiet, cpu: 70, foregroundGpu: 90, fullScreen: true };
  assert.notEqual(next(game, 0), 'gaming');
  next(game, 2000);
  assert.equal(next(game, 4000), 'gaming');
  assert.equal(next(quiet, 14_000), 'gaming');
  assert.equal(next(quiet, 30_000), 'calm');
});

test('it sleeps when nobody is there, but not during a film or real work', () => {
  const away = { ...quiet, idleSeconds: 601 };
  assert.equal(createMoodTracker()(away), 'asleep');
  assert.equal(createMoodTracker()({ ...away, fullScreen: true }), 'calm');
  assert.equal(createMoodTracker()({ ...away, cpu: 90 }), 'busy');
});

test('a film is not a game, a game does not need a strong graphics card, and a launcher is neither', () => {
  const after = (reading) => { const next = createMoodTracker(); next(reading, 0); next(reading, 2000); return next(reading, 4000); }, strong = { ...quiet, foregroundGpu: 80, fullScreen: true };
  assert.equal(after(strong), 'gaming');
  for (const room of ['cinema', 'art', 'library']) assert.equal(after({ ...strong, room }), 'calm');
  assert.equal(after({ ...quiet, foregroundGpu: 3, room: 'arcade' }), 'gaming');
  assert.equal(after({ ...strong, room: 'arcade', launcher: true }), 'calm');
  assert.equal(after({ ...quiet, room: 'arcade', idleSeconds: 700 }), 'asleep', 'a forgotten game');
});

test('nobody falls asleep during a film in a window, unless it plays all night', () => {
  const film = { ...quiet, room: 'cinema', watching: true };
  assert.equal(createMoodTracker()({ ...film, idleSeconds: 2 * 3600 }), 'calm');
  assert.equal(createMoodTracker()({ ...film, idleSeconds: 4 * 3600 }), 'asleep');
  assert.equal(createMoodTracker()({ ...film, watching: false, idleSeconds: 2 * 3600 }), 'asleep');
});

test('works when the extra Windows readings are missing', () => {
  const next = createMoodTracker();
  assert.equal(next({ cpu: 5, idleSeconds: 0, fullScreen: false, foregroundGpu: null }), 'calm');
});

test('neighbours only ever see the mood, the floors, the parts and the colour', () => {
  const view = publicView({ mood: 'busy', floors: 9, cpu: 80, app: 'secret', hours: { gaming: 50 }, parts: { arcade: 2, hours: 50 }, color: 3 });
  assert.deepEqual(view, { mood: 'busy', floors: 9, parts: { arcade: 2, cafe: 0, workshop: 0, garden: 0 }, color: 3 });
  for (const color of [7, -1, 1.5, '3', null, undefined]) assert.equal(publicView({ mood: 'calm', floors: 5, color }).color, null);
});
