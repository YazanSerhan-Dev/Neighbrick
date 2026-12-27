// Looks for a newer version on GitHub, downloads it and checks that it arrived undamaged.
// It is only installed when you say so, or the next time the app closes.
import { app } from 'electron';
import updater from 'electron-updater';

const FIRST_LOOK_MS = 60_000;
const LOOK_EVERY_MS = 6 * 60 * 60_000;

export function createUpdates({ onChange }) {
  const { autoUpdater } = updater;
  const possible = app.isPackaged && process.platform === 'win32';
  const state = { version: app.getVersion(), status: 'idle', next: null };
  let timers = [];

  const become = (status) => { state.status = status; onChange(); };
  autoUpdater.logger = null;
  autoUpdater.autoInstallOnAppQuit = true;
  // The updater would send a number that is unique to this PC. Nobody needs to know that.
  autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' };
  autoUpdater.on('update-available', () => become('downloading'));
  autoUpdater.on('update-not-available', () => become('newest'));
  autoUpdater.on('update-downloaded', ({ version }) => { state.next = version; become('ready'); });
  autoUpdater.on('error', (error) => { console.error('Could not update:', error.message); become('failed'); });

  function look() {
    if (!possible) return become('failed');
    if (['looking', 'downloading', 'ready'].includes(state.status)) return;
    become('looking');
    autoUpdater.checkForUpdates().catch(() => { /* the error event above has it */ });
  }

  return {
    state,
    look,
    /** Turns looking by itself on or off. */
    automatic(on) {
      for (const timer of timers) clearInterval(timer);
      timers = on && possible ? [setTimeout(look, FIRST_LOOK_MS), setInterval(look, LOOK_EVERY_MS)] : [];
    },
    /** Closes the app, installs quietly and starts the new version. */
    install: () => autoUpdater.quitAndInstall(true, true),
  };
}
