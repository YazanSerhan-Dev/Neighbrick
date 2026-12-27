// Starts bake.js without ever showing a window
const { app, BrowserWindow, ipcMain } = require('electron'), path = require('path');
app.setPath('userData', path.join(__dirname, 'work', 'profile-bake')); app.commandLine.appendSwitch('force_high_performance_gpu');
app.whenReady().then(() => {
  ipcMain.on('done', () => app.exit(0)); ipcMain.on('failed', () => app.exit(5));
  const w = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false, backgroundThrottling: false } }); w.webContents.on('console-message', (e) => console.log(e.message)); w.webContents.on('render-process-gone', (_e, d) => { console.log('gone', d.reason); app.exit(4); }); w.loadFile('bake.html');
});
