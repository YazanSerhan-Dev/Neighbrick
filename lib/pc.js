import os from 'node:os';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createMoodTracker, isHere } from './mood.js';

const EVERY_MS = 2000;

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
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script],
    { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  child.on('error', () => onReading(null));
  child.on('exit', () => onReading(null));
  createInterface({ input: child.stdout }).on('line', (line) => {
    try { onReading(JSON.parse(line)); } catch { /* skip a broken line */ }
  });
  return () => child.kill();
}

export function watchPc(onUpdate) {
  const nextMood = createMoodTracker();
  let before = cpuTimes();
  let extra = null;
  let network = null;
  let receiving = null;
  let lastNetwork = null;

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

    const reading = {
      cpu,
      idleSeconds: extra?.idleSeconds ?? 0,
      fullScreen: extra?.fullScreen ?? false,
      foregroundGpu: extra?.foregroundGpu ?? null,
    };
    const mood = nextMood(reading);

    onUpdate({
      private: {
        cpu: Math.round(cpu),
        memory: Math.round(100 * (1 - os.freemem() / os.totalmem())),
        networkBytesPerSecond: network == null ? null : Math.round(network),
      },
      // What could be wrong with the PC. lib/events.js decides what to make of it.
      facts: {
        heat: extra?.heat, disks: extra?.disks, battery: extra?.battery ?? null, online: extra?.online ?? null,
        networkBytesPerSecond: network, receivedPerSecond: receiving, received: extra?.received ?? null,
      },
      mood,
      // Windows doesn't notice game controllers, so a game counts as someone being there
      here: isHere(reading) || mood === 'gaming',
      // Where a full-screen app is, so the building can step aside
      fullScreenOn: extra?.fullScreen ? extra.frontScreen ?? null : null,
    });
  }, EVERY_MS);

  return () => { clearInterval(timer); stopSensors(); };
}
