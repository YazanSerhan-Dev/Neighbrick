// The only things the app's two windows are allowed to ask for.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pc', {
  onLive: (listener) => { ipcRenderer.on('live', (_event, data) => listener(data)); },
  onShown: (listener) => { ipcRenderer.on('shown', (_event, data) => listener(data)); },
  onSize: (listener) => { ipcRenderer.on('size', (_event, size) => listener(size)); },
  resize: (steps) => ipcRenderer.send('resize', steps),
  setSize: (size) => ipcRenderer.send('set-size', size),
  onStreet: (listener) => { ipcRenderer.on('street', (_event, street) => listener(street)); },
  startStreet: (name) => ipcRenderer.invoke('street-start', name),
  joinStreet: (invite, name) => ipcRenderer.invoke('street-join', invite, name),
  changeStreet: (change) => ipcRenderer.send('street-change', change),
  copyInvite: () => ipcRenderer.send('street-copy'),
  leaveStreet: () => ipcRenderer.send('street-leave'),
  visit: (id, what) => ipcRenderer.invoke('visit', id, what),
  showPart: (name, on) => ipcRenderer.send('show-part', name, on),
  openVisitMenu: (id) => ipcRenderer.send('open-visit-menu', id),
  newsRead: () => ipcRenderer.send('news-read'),
  preview: (data) => ipcRenderer.send('preview', data),
  solid: (on) => ipcRenderer.send('solid', on),
  drag: (phase) => ipcRenderer.send('drag', phase),
  openDetails: () => ipcRenderer.send('open-details'),
  openMenu: () => ipcRenderer.send('open-menu'),
});
