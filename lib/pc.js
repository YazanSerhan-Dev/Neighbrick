import os from 'node:os';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createMoodTracker, isHere } from './mood.js';
import { cleanRoom } from './rooms.js';

const EVERY_MS = 2000;
const LINGER_MS = 5 * 60_000; // looking at the building is no reason to leave the room
const GLANCE_MS = 60_000;     // but after this long in an app that nobody knows, it isn't true any more

function cpuTimes() {
  let idle = 0;
  let total = 0;
  for (const { times } of os.cpus()) {
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
}

/** Windows only. Elsewhere the building still works, without gaming, sleep or traffic. */
function startWindowsSensors(onReading) {
  if (process.platform !== 'win32') return () => {};
  const script = fileURLToPath(new URL('./windows-sensors.ps1', import.meta.url));
  const child = spawn('powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-Own', String(process.pid)],
    { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  child.on('error', () => onReading(null));
  child.on('exit', () => onReading(null));
  createInterface({ input: child.stdout }).on('line', (line) => {
    try { onReading(JSON.parse(line)); } catch { /* skip a broken line */ }
  });
  return () => child.kill();
}

/**
 * `talk()` says how many seconds ago you said something to your friends, and whether they were just talking to
 * you. `ownGame()` says whether our own game is in front, or null when it isn't open.
 */
export function watchPc(onUpdate, talk = () => ({ spoke: Infinity, listening: false }), ownGame = () => null) {
  const nextMood = createMoodTracker();
  let before = cpuTimes();
  let extra = null;
  let network = null;
  let receiving = null;
  let lastNetwork = null;
  let lately = null, latelyAt = 0;
  let doing = null, doingAt = 0, ours = false;

  const stopSensors = startWindowsSensors((reading) => {
    extra = reading;
    const now = Date.now();
    if (reading?.networkBytes == null) {
      network = receiving = lastNetwork = null;
      return;
    }
    if (lastNetwork) {
      const seconds = (now - lastNetwork.at) / 1000;
      if (seconds > 0) {
        network = Math.max(0, reading.networkBytes - lastNetwork.bytes) / seconds;
        receiving = Math.max(0, reading.received - lastNetwork.received) / seconds;
      }
    }
    lastNetwork = { bytes: reading.networkBytes, received: reading.received, at: now };
  });

  const timer = setInterval(() => {
    const now = cpuTimes();
    const total = now.total - before.total;
    const cpu = total > 0 ? 100 * (1 - (now.idle - before.idle) / total) : 0;
    before = now;

    const { spoke, listening } = talk(), own = ownGame(), playing = own === true; // our own game is a game too, however little it asks of the graphics card
    // Of our own game we know when it is over. Other games may only be in the background for a moment
    if (own === null && ours) { ours = false; doing = lately = null; nextMood.gameOver(); }
    const reading = {
      cpu, listening,
      idleSeconds: Math.min(extra?.idleSeconds ?? 0, spoke), // whoever talks is there
      fullScreen: extra?.fullScreen ?? false,
      foregroundGpu: extra?.foregroundGpu ?? null,
      room: playing ? 'arcade' : cleanRoom(extra?.room), launcher: !playing && extra?.launcher === true, watching: !playing && extra?.watching === true,
    };
    const mood = nextMood(reading);
    // A game that isn't known by name still gives itself away
    const room = reading.room ?? (mood === 'gaming' && reading.foregroundGpu >= 25 ? 'arcade' : null);
    if (room) { lately = room; latelyAt = Date.now(); ours = playing; } else if (Date.now() - latelyAt > LINGER_MS) lately = null;
    // Looking through your games isn't playing
    if (room && !reading.launcher) { doing = room; doingAt = Date.now(); } else if (Date.now() - doingAt > (reading.launcher || extra?.other ? GLANCE_MS : LINGER_MS)) doing = null;

    onUpdate({
      private: {
        cpu: Math.round(cpu),
        memory: Math.round(100 * (1 - os.freemem() / os.totalmem())),
        networkBytesPerSecond: network == null ? null : Math.round(network),
      },
      sensed: extra !== null,
      // What could be wrong with the PC. lib/events.js decides what to make of it.
      facts: {
        heat: extra?.heat, disks: extra?.disks, battery: extra?.battery ?? null, online: extra?.online ?? null,
        networkBytesPerSecond: network, receivedPerSecond: receiving, received: extra?.received ?? null,
      },
      // Which room the app in front belongs to, and the last one that had a room
      room,
      lately,
      // What somebody is really doing, and the kind of app on every screen
      doing,
      screens: Array.isArray(extra?.screens) ? extra.screens : [],
      music: extra?.music === true,
      mood,
      // Windows doesn't notice game controllers, so a game counts as someone being there
      here: isHere(reading) || mood === 'gaming',
      // Where a full-screen app is, so the building can step aside
      fullScreenOn: extra?.fullScreen ? extra.frontScreen ?? null : null,
    });
  }, EVERY_MS);

  return () => { clearInterval(timer); stopSensors(); };
}
