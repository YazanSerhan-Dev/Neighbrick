// One person in the game: what they do goes in, and what the renderer needs comes out.
import { bonesOf } from './bones.js';
import { faceOf, mixPose, poseOf } from './moves.js';
import { clamp, place, standing, times } from './maths.js';

export function createBody(seed = 0) {
  const bones = new Float32Array(14 * 12); let last = null, from = null, blend = 1, was = '', fast = 0, way = [0, 1], phase = seed % 1, t = seed * 7.3, fall = 0;
  const body = {
    look: null, face: 'calm', hands: ['hand0', 'hand1'], bones, joints: null, model: null, speed: 0,
    /** `s` says where they are and what they do, `onStep` is called whenever a foot comes down. */
    step(dt, s, onStep) {
      t += dt; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), tall = body.look.tall, speed = Math.hypot(s.vx, s.vz), go = 1 - Math.exp(-dt * 12); fast += (speed / tall - fast) * go; body.speed = fast; if (speed > 0.15) { const x = (s.vx * c - s.vz * n) / speed, z = (s.vx * n + s.vz * c) / speed; way = [way[0] + (x - way[0]) * go, way[1] + (z - way[1]) * go]; }
      const run = clamp((fast - 2.4) / 1.8), rate = fast * (0.6 - 0.18 * run) / (2 * (0.36 + 0.14 * run) * 1.05 * clamp(fast / 1.6, 0.35, 1)) * 0.92, before = phase; if (fast > 0.12) phase += dt * rate; if (!s.air && !s.seat && fast > 0.5 && Math.floor(phase * 2) !== Math.floor(before * 2)) onStep?.(run); fall += ((s.vy ?? 0) - fall) * go;
      const q = { t, seed, fast, way, phase: ((phase % 1) + 1) % 1, look: s.look, tall, air: s.air, fall, seat: s.seat, ride: s.ride, move: s.move, moveT: s.moveT ?? 0, act: s.act, actT: s.actT ?? 0, hold: s.hold, talking: s.talking }, mode = `${s.seat} ${s.move} ${s.air} ${s.hold} ${s.act === 'hurt'}`;
      if (mode !== was) { was = mode; from = last; blend = from ? 0 : 1; } blend = Math.min(1, blend + dt / 0.2); let pose = poseOf(q); if (blend < 1) pose = mixPose(from, pose, blend * blend * (3 - 2 * blend)); last = pose;
      body.joints = bonesOf(pose, body.look.wide, bones).joints; body.model = s.on ? times(s.on, standing(0, 0, 0, 0, tall)) : standing(s.x, s.y, s.z, s.yaw, tall); body.face = s.asleep ? 'blink' : faceOf(q); const shut = s.act === 'throw' || s.hold || ['dance', 'cheer', 'floss'].includes(s.move); const grip = s.seat === 'drive' || s.seat === 'pedal'; body.hands = [shut || grip || s.act === 'knock' ? 'fist0' : 'hand0', grip || ['dance', 'cheer', 'floss'].includes(s.move) ? 'fist1' : 'hand1'];
    },
    /** A point of the body in the house: 'head', or where something in the right hand is. */
    at: (what) => place(body.model, what === 'head' ? body.joints.headAt : body.joints.arms[0].wr.map((v, k) => v + body.joints.arms[0].d[k] * 0.13)),
  };
  return body;
}
