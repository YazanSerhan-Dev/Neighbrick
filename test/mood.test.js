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

test('neighbours only ever see the mood, the floors, the parts and the colour', () => {
  const view = publicView({ mood: 'busy', floors: 9, cpu: 80, app: 'secret', hours: { gaming: 50 }, parts: { arcade: 2, hours: 50 }, color: 3 });
  assert.deepEqual(view, { mood: 'busy', floors: 9, parts: { arcade: 2, cafe: 0, workshop: 0, garden: 0 }, color: 3 });
  for (const color of [7, -1, 1.5, '3', null, undefined]) assert.equal(publicView({ mood: 'calm', floors: 5, color }).color, null);
});
