// Finds out what takes up space on a disk, when you ask for it. Nothing is saved or sent.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../lib/windows-space.ps1', import.meta.url));

/** Calls `onPlaces(places, done)` each time a place has been added up, biggest first. Returns a way to stop. */
export function measureDisk(disk, onPlaces) {
  const places = [];
  let stopped = false;
  const tell = (done) => { if (!stopped) onPlaces(places, done); };
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Disk', disk],
    { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  createInterface({ input: child.stdout }).on('line', (line) => {
    try { places.push(JSON.parse(line)); } catch { return; }
    places.sort((p, q) => q.bytes - p.bytes);
    tell(false);
  });
  child.on('error', () => tell(true));
  child.on('close', () => tell(true));
  return () => { stopped = true; child.kill(); };
}
