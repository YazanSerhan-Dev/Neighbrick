// Renders without ever showing a window. The shapes are made on some of the processor's cores, the light on the graphics card.
const { app, BrowserWindow, ipcMain } = require('electron'), path = require('path'), { Worker } = require('worker_threads'), url = require('url');
const CFG = process.argv.at(-1); app.setPath('userData', path.join(__dirname, 'work', `profile-${CFG.replace('.json', '')}`)); app.commandLine.appendSwitch('force_high_performance_gpu');
const free = [], queue = [], wait = new Map(); let id = 0;
const pump = () => { while (free.length && queue.length) free.pop().postMessage(queue.shift()); };
app.whenReady().then(() => {
  for (let i = 0; i < 12; i++) { const w = new Worker(url.pathToFileURL(path.join(__dirname, 'maker.mjs'))); w.on('message', (m) => { free.push(w); wait.get(m.id)(m); wait.delete(m.id); pump(); }); w.on('error', (e) => { console.log('worker', e.stack); app.exit(3); }); free.push(w); }
  ipcMain.handle('make', (_e, clip, i, look) => new Promise((ok) => { const n = ++id; wait.set(n, ok); queue.push({ id: n, clip, i, look }); pump(); })); ipcMain.on('done', () => app.exit(0));
  const w = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false, backgroundThrottling: false } }); w.webContents.on('console-message', (e) => console.log(e.message)); w.webContents.on('render-process-gone', (_e, d) => { console.log('gone', d.reason); app.exit(4); }); w.loadFile('render.html', { query: { cfg: CFG } });
});
