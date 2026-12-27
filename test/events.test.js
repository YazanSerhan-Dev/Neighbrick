import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvents, EXAMPLE_EVENTS, fullness } from '../lib/events.js';
import { publicView } from '../lib/mood.js';
import { deliveredNews, describeEvent, EVENT_ADVICE, EVENT_NAMES, eventNews, sizeOf } from '../public/words.js';

const GB = 2 ** 30;
const FINE = { heat: { graphics: 60, graphicsSlowed: false, processorSlowed: false }, disks: [{ name: 'C', free: 300 * GB, size: 930 * GB }], battery: null, online: true, networkBytesPerSecond: 1000, receivedPerSecond: 900, received: 0 };

/** A PC that is read every two seconds. Gives what is going on after each stretch of time. */
function pc() {
  const events = createEvents();
  let now = 1e12, received = 5 * GB, last = null;
  return {
    run(seconds, change = {}, left = {}) {
      const delivered = [];
      for (let t = 0; t < seconds; t += 2) {
        now += 2000;
        const facts = { ...FINE, ...change };
        received += (facts.receivedPerSecond ?? 0) * 2;
        last = events.next({ ...facts, received }, left, now);
        if (last.delivered !== null) delivered.push(last.delivered);
      }
      return { kinds: last.events.map((e) => e.kind), events: last.events, delivered, levels: last.levels };
    },
  };
}

test('a healthy PC has no events, also when readings are missing', () => {
  const p = pc();
  assert.deepEqual(p.run(120).kinds, []);
  assert.deepEqual(p.run(120, { heat: undefined, disks: undefined, battery: null, online: null, networkBytesPerSecond: null, receivedPerSecond: null }).kinds, []);
  assert.deepEqual(p.run(60, { heat: { graphics: null, graphicsSlowed: false, processorSlowed: false } }).kinds, []);
});

test('a hot graphics card burns, and the fire engine stays for ten minutes', () => {
  const p = pc(), hot = (graphics) => ({ heat: { graphics, graphicsSlowed: false, processorSlowed: false } });
  assert.deepEqual(p.run(10, hot(90)).kinds, [], 'a short peak is no fire');
  p.run(4);
  assert.deepEqual(p.run(30, hot(88)).events, [{ kind: 'heat', level: 2, part: 'graphics', degrees: 88 }]);
  assert.equal(p.run(30, hot(82)).events[0].level, 2, 'still warm, so still burning');
  assert.deepEqual(p.run(20, hot(null)).events, [{ kind: 'heat', level: 1, part: 'graphics', degrees: 88 }]);
  assert.equal(p.run(9 * 60).kinds.length, 1);
  assert.deepEqual(p.run(90).kinds, []);
});

test('Windows slowing down the processor because of heat is a fire too', () => {
  const p = pc();
  assert.deepEqual(p.run(30, { heat: { graphics: null, graphicsSlowed: false, processorSlowed: true } }).events, [{ kind: 'heat', level: 2, part: 'processor', degrees: null }]);
});

test('disks count as full by share and by what is left', () => {
  assert.equal(fullness({ free: 388 * GB, size: 930 * GB }), 0);
  assert.equal(fullness({ free: 40 * GB, size: 476 * GB }), 1);
  assert.equal(fullness({ free: 10 * GB, size: 476 * GB }), 2);
  assert.equal(fullness({ free: 300 * GB, size: 4000 * GB }), 0, 'a big disk with 300 GB left is fine');
  assert.equal(fullness({ free: 0.1 * GB, size: 0.5 * GB }), 0, 'small recovery disks do not count');
  assert.equal(fullness({ free: NaN, size: 476 * GB }), 0);
  assert.equal(fullness({ free: 50 * GB, size: 476 * GB }), 0);
  assert.equal(fullness({ free: 50 * GB, size: 476 * GB }, 1), 1, 'no flipping back and forth at the edge');
});

test('the worst disk shows, and one you left alone comes back only when it gets worse', () => {
  const p = pc(), disks = (c, d) => ({ disks: [{ name: 'C', free: c * GB, size: 476 * GB }, { name: 'D', free: d * GB, size: 476 * GB }] });
  assert.equal(p.run(4, disks(40, 9)).events[0].disk, 'D');
  assert.equal(p.run(4, disks(40, 9), { D: 2 }).events[0].disk, 'C');
  assert.deepEqual(p.run(4, disks(40, 300), { C: 1 }).kinds, []);
  assert.equal(p.run(4, disks(8, 300), { C: 1 }).events[0].level, 2);
  assert.deepEqual(p.run(4, disks(200, 300)).levels, { C: 0, D: 0 });
});

test('a low battery matters only when it is not plugged in', () => {
  const p = pc(), at = (percent, plugged = false) => p.run(2, { battery: { percent, plugged } }).events;
  assert.deepEqual(at(50), []);
  assert.deepEqual(at(18), [{ kind: 'battery', level: 1, percent: 18 }]);
  assert.equal(at(9)[0].level, 2);
  assert.deepEqual(at(9, true), []);
});

test('the road closes without internet, but not when data still comes in', () => {
  const p = pc();
  assert.deepEqual(p.run(10, { online: false }).kinds, []);
  assert.deepEqual(p.run(10, { online: false }).kinds, ['offline']);
  assert.deepEqual(p.run(2).kinds, []);
  assert.deepEqual(p.run(60, { online: false, networkBytesPerSecond: 200_000 }).kinds, []);
});

test('a long download brings a crane, a video does not', () => {
  const p = pc(), at = (mb) => ({ receivedPerSecond: mb * 1e6, networkBytesPerSecond: mb * 1e6 });
  for (let i = 0; i < 30; i++) { assert.deepEqual(p.run(4, at(9)).kinds, []); assert.deepEqual(p.run(6, at(0)).kinds, []); }
  const busy = p.run(120, at(20));
  assert.deepEqual(busy.kinds, ['delivery']);
  assert.ok(Math.abs(busy.events[0].bytes - 120 * 20e6) < 50e6, `${busy.events[0].bytes}`);
  assert.deepEqual(p.run(10, at(0)).kinds, ['delivery'], 'a short pause is still the same delivery');
  const end = p.run(30, at(0));
  assert.deepEqual(end.kinds, []);
  assert.equal(end.delivered.length, 1);
  assert.ok(end.delivered[0] >= 120 * 20e6);
  assert.deepEqual(p.run(60, at(0)).delivered, [], 'it is announced once');
});

test('every event has words, and neighbours never hear of one', () => {
  for (const [kind, event] of Object.entries(EXAMPLE_EVENTS)) {
    assert.equal(event.kind, kind);
    assert.ok(EVENT_NAMES[kind] && EVENT_ADVICE[kind]);
    for (const level of [1, 2]) {
      const { who, what } = describeEvent({ ...event, level });
      assert.ok(who && what);
      assert.doesNotMatch(who + what + eventNews({ ...event, level }), /undefined|null|NaN/);
    }
  }
  assert.doesNotMatch(describeEvent({ kind: 'heat', level: 1, part: 'processor', degrees: null }).what, /null/);
  assert.equal(sizeOf(388.4 * GB), '388 GB');
  assert.equal(sizeOf(9 * GB), '9 GB');
  assert.equal(sizeOf(300 * 2 ** 20), '300 MB');
  assert.equal(deliveredNews(14 * GB), 'Delivery done: 14 GB came in');
  assert.deepEqual(Object.keys(publicView({ mood: 'calm', floors: 5, parts: {}, color: 0, events: Object.values(EXAMPLE_EVENTS) })), ['mood', 'floors', 'parts', 'color']);
});
