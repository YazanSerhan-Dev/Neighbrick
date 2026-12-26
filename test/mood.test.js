import test from 'node:test';
import assert from 'node:assert/strict';
import { createMoodTracker, floorsFor, MAX_FLOORS, publicView } from '../lib/mood.js';

const quiet = { cpu: 5, idleSeconds: 0, fullScreen: false, foregroundGpu: 0 };

test('the building grows with uptime and then stops', () => {
  const day = 86_400;
  assert.equal(floorsFor(0), 5);
  assert.equal(floorsFor(day), 9);
  assert.ok(floorsFor(14 * day) > floorsFor(7 * day));
  assert.equal(floorsFor(10_000 * day), MAX_FLOORS);
});

test('one processor spike does not make it busy, steady work does', () => {
  const next = createMoodTracker();
  assert.equal(next(quiet), 'calm');
  assert.equal(next({ ...quiet, cpu: 100 }), 'calm');
  assert.equal(next({ ...quiet, cpu: 100 }), 'busy');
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

test('works when the extra Windows readings are missing', () => {
  const next = createMoodTracker();
  assert.equal(next({ cpu: 5, idleSeconds: 0, fullScreen: false, foregroundGpu: null }), 'calm');
});

test('neighbours only ever see the mood and the number of floors', () => {
  const view = publicView({ mood: 'busy', floors: 9, cpu: 80, app: 'secret' });
  assert.deepEqual(Object.keys(view).sort(), ['floors', 'mood']);
});
